// Server-only publisher shared by the Node route and CLI. Imports never start work.
// Every invocation has its own token, clock, budget and report, including on warm servers.
const SITE = 'https://fintechbilinguals.amrelharony.com';
const API = 'https://api.linkedin.com';
const PROTOCOL = { 'X-Restli-Protocol-Version': '2.0.0', 'LinkedIn-Version': '202601' };
const MAX_IMAGE = 5 * 1024 * 1024;
const HOUR = 3_600_000;

export class LinkedInRunError extends Error {
  constructor(message, report) {
    super(message);
    this.name = 'LinkedInRunError';
    this.report = { ...report, ok: false };
  }
}

function publishTime(row) {
  return Date.parse(row.scheduled_at || row.created_at);
}

// Filter in PostgREST before its 1,000-row cap. A future schedule must win
// over a published flag, including while an editor is revising the article.
function dueFilter(columns, cutoff, now) {
  const start = new Date(cutoff).toISOString();
  return 'select=' + columns + '&linkedin_posted=eq.false' +
    '&or=(and(published.eq.true,scheduled_at.is.null,created_at.gte.' + start + '),' +
    'and(scheduled_at.gte.' + start + ',scheduled_at.lte.' + new Date(now).toISOString() + '))' +
    '&order=created_at.desc';
}

function httpsURL(value) {
  const url = new URL(value);
  if (url.protocol !== 'https:' || url.username || url.password || url.port) throw new Error('Invalid URL');
  return url;
}

// Optional images come from the app's storage, never an arbitrary outbound host.
// The read deadline stays active through the last byte, even without a Content-Length.
async function readImage(request, imageUrl, dbOrigin) {
  const url = httpsURL(imageUrl);
  if (url.origin !== dbOrigin || !url.pathname.startsWith('/storage/v1/object/public/')) return null;
  const response = await request(url.href);
  if (!response.ok || !response.body || !/^image\/(png|jpe?g|gif|webp|avif)(;|$)/i.test(response.headers.get('content-type') || '') ||
      Number(response.headers.get('content-length')) > MAX_IMAGE) {
    await response.body?.cancel();
    return null;
  }
  const reader = response.body.getReader();
  const chunks = [];
  let bytes = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    bytes += value.byteLength;
    if (bytes > MAX_IMAGE) {
      await reader.cancel();
      return null;
    }
    chunks.push(value);
  }
  return bytes ? Buffer.concat(chunks) : null;
}

export async function runLinkedIn(env, options) {
  const checkOnly = options?.checkOnly;
  const report = { ok: true, checkOnly: checkOnly !== false, dueThoughts: 0, dueArticles: 0,
    posted: 0, failed: 0, skipped: 0, uncertain: 0, refreshed: false };
  const fail = message => { throw new LinkedInRunError(message, report); };
  if (typeof checkOnly !== 'boolean') fail('Choose an explicit LinkedIn run mode.');
  const db = env.SUPABASE_URL || env.NEXT_PUBLIC_SUPABASE_URL;
  const key = env.SUPABASE_SERVICE_KEY || env.SUPABASE_SERVICE_ROLE_KEY;
  const author = env.LINKEDIN_PERSON_URN;
  const clientId = env.LINKEDIN_CLIENT_ID, clientSecret = env.LINKEDIN_CLIENT_SECRET;
  const refreshToken = env.LINKEDIN_REFRESH_TOKEN;
  let token = env.LINKEDIN_ACCESS_TOKEN;
  if (!db || !key || !token || !author) fail('Missing required environment variables');
  let origin;
  try { origin = httpsURL(db).origin; } catch { fail('Invalid database URL.'); }

  const now = Date.now();
  const age = Number(env.LINKEDIN_MAX_AGE_HOURS);
  const cutoff = now - (age > 0 ? Math.min(age, 72) : 48) * HOUR;
  const limit = Number(env.LINKEDIN_MAX_PER_RUN);
  let budget = Number.isSafeInteger(limit) && limit > 0 ? Math.min(limit, 5) : 5;
  const deadline = AbortSignal.timeout(45_000);
  const request = (url, init = {}) => fetch(url, {
    ...init, cache: 'no-store', redirect: 'error',
    signal: AbortSignal.any([deadline, AbortSignal.timeout(8_000)]),
  });
  const auth = () => ({ Authorization: 'Bearer ' + token });
  const liHeaders = () => ({ ...auth(), ...PROTOCOL, 'Content-Type': 'application/json' });
  const sbHeaders = { apikey: key, Authorization: 'Bearer ' + key, 'Content-Type': 'application/json' };

  async function checkIdentity() {
    const who = () => request(API + '/v2/userinfo', { headers: auth() });
    let res = await who();
    if (!checkOnly && res.status === 401 && clientId && clientSecret && refreshToken) {
      const refresh = await request('https://www.linkedin.com/oauth/v2/accessToken', {
        method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: new URLSearchParams({ grant_type: 'refresh_token', refresh_token: refreshToken,
          client_id: clientId, client_secret: clientSecret }).toString(),
      });
      if (!refresh.ok) fail('LinkedIn token refresh failed: ' + refresh.status);
      token = (await refresh.json()).access_token;
      if (typeof token !== 'string' || !token) fail('LinkedIn returned no access token.');
      report.refreshed = true;
      res = await who();
    }
    if (!res.ok) fail('LinkedIn token check failed: ' + res.status);
    const { sub } = await res.json();
    if (typeof sub !== 'string' || !sub || author !== 'urn:li:person:' + sub)
      fail('LinkedIn token belongs to a different account.');
  }

  async function due(table, fields) {
    const columns = checkOnly ? 'created_at,scheduled_at' : 'id,created_at,scheduled_at,published,' + fields;
    const res = await request(origin + '/rest/v1/' + table + '?' + dueFilter(columns, cutoff, now), { headers: sbHeaders });
    if (!res.ok) fail('LinkedIn queue read failed: ' + res.status);
    const rows = await res.json();
    return rows.filter(row => publishTime(row) >= cutoff && publishTime(row) <= now)
      .sort((a,b) => publishTime(b) - publishTime(a));
  }

  async function patch(table, id, data, claim = '') {
    const res = await request(origin + '/rest/v1/' + table + '?id=eq.' + encodeURIComponent(id) + claim, {
      method: 'PATCH', headers: { ...sbHeaders, Prefer: claim ? 'return=representation' : 'return=minimal' },
      body: JSON.stringify(data),
    });
    if (!res.ok) fail('LinkedIn queue update failed: ' + res.status);
    return !claim || (await res.json()).length === 1;
  }

  async function imageFor(url) {
    if (!url) return null;
    try {
      const bytes = await readImage(request, url, origin);
      if (!bytes) return null;
      const init = await request(API + '/rest/images?action=initializeUpload', {
        method: 'POST', headers: liHeaders(),
        body: JSON.stringify({ initializeUploadRequest: { owner: author } }),
      });
      if (!init.ok) return null;
      const { uploadUrl, image } = (await init.json()).value;
      const upload = httpsURL(uploadUrl);
      if (!upload.hostname.endsWith('.linkedin.com') || !upload.pathname.startsWith('/dms-uploads/') ||
          !image?.startsWith('urn:li:image:')) return null;
      const sent = await request(upload.href, {
        method: 'PUT', headers: { ...auth(), 'Content-Type': 'application/octet-stream' }, body: bytes,
      });
      return sent.ok ? image : null;
    } catch {
      // An unavailable thumbnail must not stop the text or article from being posted.
      return null;
    }
  }

  async function post(table, row) {
    const article = table === 'longform_articles';
    const source = article ? SITE + '/p/' + encodeURIComponent(row.slug) : null;
    const commentary = article
      ? (row.title + '\n\n' + (row.excerpt || '') + '\n\nRead more: ' + source).trim()
      : row.content;
    const data = {
      author, lifecycleState: 'PUBLISHED', visibility: 'PUBLIC', commentary,
      distribution: { feedDistribution: 'MAIN_FEED', targetEntities: [], thirdPartyDistributionChannels: [] },
    };
    const image = await imageFor(article ? row.cover_image : row.image_url);
    if (article) data.content = { article: { source, title: row.title || 'New Article', ...(image && { thumbnail: image }) } };
    else if (image) data.content = { media: { id: image } };

    // Compare both the queue flag and the original schedule at the final write.
    // Never post a draft or an item rescheduled since we read the queue.
    const predicate = row.scheduled_at
      ? '&scheduled_at=eq.' + encodeURIComponent(row.scheduled_at)
      : '&published=eq.true&scheduled_at=is.null';
    const claimed = await patch(table, row.id, {
      linkedin_posted: true,
      ...(article && !row.published && { published: true, created_at: row.scheduled_at }),
    }, '&linkedin_posted=eq.false' + predicate + '&select=id');
    if (!claimed) { report.skipped++; return; }

    let response;
    try {
      response = await request(API + '/rest/posts', {
        method: 'POST', headers: liHeaders(), body: JSON.stringify(data),
      });
    } catch {
      // A lost response may hide a successful post. Keep the claim for manual review.
      report.uncertain++;
      fail('Uncertain LinkedIn delivery.');
    }
    if (!response.ok) {
      if (response.status >= 400 && response.status < 500 && response.status !== 408) {
        // Only a definite rejection can be queued again.
        for (let attempt = 0; attempt < 3; attempt++) {
          try { await patch(table, row.id, { linkedin_posted: false }); break; }
          catch { if (attempt === 2) report.uncertain++; }
        }
      } else report.uncertain++;
      fail('LinkedIn publication failed.');
    }
    report.posted++;
    if (!article) await patch(table, row.id, { published: true });
    else if (row.scheduled_at && row.published) await patch(table, row.id, { published: true, created_at: row.scheduled_at });
  }

  try {
    await checkIdentity();
    const [thoughts, articles] = await Promise.all([
      due('microblog', 'content,image_url'),
      due('longform_articles', 'title,slug,excerpt,cover_image'),
    ]);
    report.dueThoughts = thoughts.length;
    report.dueArticles = articles.length;
    if (!checkOnly) {
      for (const [table, rows] of [['microblog', thoughts], ['longform_articles', articles]]) {
        const batch = rows.slice(0, budget);
        budget -= batch.length;
        for (const row of batch) {
          try { await post(table, row); }
          catch { report.failed++; }
        }
      }
      if (report.failed) fail(report.failed + ' item(s) failed to publish.');
    }
    return report;
  } catch (error) {
    if (error instanceof LinkedInRunError) throw error;
    // Do not expose titles, IDs, URLs, tokens, raw response bodies or network errors.
    fail('LinkedIn queue or identity check unavailable.');
  }
}
