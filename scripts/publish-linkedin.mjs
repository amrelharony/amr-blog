// publish-linkedin.js — Publish scheduled Supabase posts to LinkedIn
// Runs via GitHub Actions cron (.github/workflows/publish-linkedin.yml). The cron says
// hourly, but GitHub drops most of those ticks: Oct-Dec 2026 runs landed ~6h apart
// (median), with gaps up to 41h. MAX_AGE_HOURS must stay above the longest gap, because
// anything older is permanently skipped.
//
// Required env vars:
//   SUPABASE_URL, SUPABASE_SERVICE_KEY,
//   LINKEDIN_ACCESS_TOKEN, LINKEDIN_PERSON_URN
//   LINKEDIN_CLIENT_ID, LINKEDIN_CLIENT_SECRET, LINKEDIN_REFRESH_TOKEN (for auto-refresh)

import { realpathSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const SITE = 'https://fintechbilinguals.amrelharony.com';

const SB_URL = process.env.SUPABASE_URL;
const SB_KEY = process.env.SUPABASE_SERVICE_KEY;
const LI_TOKEN_VAR = { value: process.env.LINKEDIN_ACCESS_TOKEN };
const LI_PERSON = process.env.LINKEDIN_PERSON_URN;

// Safety guards (configurable): never auto-post items whose effective publish
// time is older than MAX_AGE_HOURS, and post at most MAX_PER_RUN items per run,
// so a first run / re-enable can't dump the whole back catalogue to LinkedIn.
// The window is what keeps the ~2,900 migrated articles (linkedin_posted = false, but
// with their original dates) off LinkedIn, so an env override can't widen it past
// MAX_AGE_LIMIT_HOURS.
const MAX_AGE_LIMIT_HOURS = 72;
const MAX_AGE_HOURS = Math.min(Number(process.env.LINKEDIN_MAX_AGE_HOURS) || 48, MAX_AGE_LIMIT_HOURS);
const MAX_PER_RUN = Number(process.env.LINKEDIN_MAX_PER_RUN) || 5;
let runBudget = MAX_PER_RUN;

// Report what would be posted, and whether the token works, without writing anything.
const DRY_RUN = process.env.LINKEDIN_DRY_RUN === 'true';

// Per-item failures are caught so one bad row can't abort the rest of the run — but
// they must still fail the process, or the hourly workflow reports success while
// nothing was posted (e.g. an expired access token 401s every single item).
let failures = 0;

function publishTime(row) {
  const t = row.scheduled_at || row.created_at;
  return t ? new Date(t).getTime() : NaN;
}

function withinWindow(row) {
  const ms = publishTime(row);
  return Number.isFinite(ms) && ms >= Date.now() - MAX_AGE_HOURS * 3600000;
}

// Unposted rows that are live (published, no schedule) or whose schedule has come due,
// and whose publish time is inside the window. A bare `published.eq.true` would also
// match a row with a still-FUTURE scheduled_at, posting it early.
// The window has to be part of the query: PostgREST returns at most 1000 rows, and the
// unposted back catalogue alone is larger than that, so filtering afterwards can miss
// new rows entirely.
function dueFilter(columns) {
  const now = new Date();
  const cutoff = new Date(now.getTime() - MAX_AGE_HOURS * 3600000).toISOString();
  return `select=${columns}&linkedin_posted=eq.false` +
    `&or=(and(published.eq.true,scheduled_at.is.null,created_at.gte.${cutoff}),` +
    `and(scheduled_at.gte.${cutoff},scheduled_at.lte.${now.toISOString()}))` +
    `&order=created_at.desc`;
}

// Newest first, capped by what is left of this run's budget. withinWindow() repeats the
// query's date check so that a mistake in the filter alone can't release old articles.
function takeBatch(rows, label) {
  const fresh = rows.filter(withinWindow).sort((a, b) => publishTime(b) - publishTime(a));
  const batch = fresh.slice(0, runBudget);
  runBudget -= batch.length;
  console.log(`Found ${rows.length} ${label}(s) due; ${fresh.length} within ${MAX_AGE_HOURS}h window; posting ${batch.length} (run budget left: ${runBudget})`);
  return batch;
}

const sbHeaders = {
  'apikey': SB_KEY,
  'Authorization': `Bearer ${SB_KEY}`,
  'Content-Type': 'application/json',
  'Accept': 'application/json',
  'Prefer': 'return=minimal'
};

async function sbQuery(table, filter) {
  const res = await fetch(`${SB_URL}/rest/v1/${table}?${filter}`, { headers: sbHeaders });
  if (!res.ok) throw new Error(`Supabase GET ${table}: ${res.status} ${await res.text()}`);
  return res.json();
}

async function sbUpdate(table, id, data) {
  const res = await fetch(`${SB_URL}/rest/v1/${table}?id=eq.${id}`, {
    method: 'PATCH',
    headers: { ...sbHeaders, 'Prefer': 'return=minimal' },
    body: JSON.stringify(data)
  });
  if (!res.ok) throw new Error(`Supabase PATCH ${table}/${id}: ${res.status} ${await res.text()}`);
}

// linkedin_posted is the only dedup guard, so it is set BEFORE posting: a crash or a
// failed write can then cost a post, but never repeat one. The linkedin_posted=eq.false
// filter makes this a compare-and-set, so of two overlapping runs only one gets the row.
async function claim(table, id) {
  const res = await fetch(`${SB_URL}/rest/v1/${table}?id=eq.${id}&linkedin_posted=eq.false&select=id`, {
    method: 'PATCH',
    headers: { ...sbHeaders, 'Prefer': 'return=representation' },
    body: JSON.stringify({ linkedin_posted: true })
  });
  if (!res.ok) throw new Error(`Supabase claim ${table}/${id}: ${res.status} ${await res.text()}`);
  return (await res.json()).length === 1;
}

async function releaseClaim(table, id) {
  let lastErr;
  for (let attempt = 0; attempt < 3; attempt++) {
    try {
      await sbUpdate(table, id, { linkedin_posted: false });
      return;
    } catch (e) {
      lastErr = e;
    }
  }
  throw lastErr;
}

// Claim the row, then post it. Returns false if another run already has it.
async function postOnce(table, id, post) {
  if (!(await claim(table, id))) {
    console.log(`  Already claimed by another run, skipping: ${id}`);
    return false;
  }
  try {
    await post();
  } catch (err) {
    // Only a definite rejection is safe to retry. After a timeout, dropped connection
    // or 5xx the post may exist, so the row stays claimed for a person to check.
    if (!err.rejected) {
      throw new Error(`${err.message} — it may or may not be on LinkedIn, so it will not be retried. ` +
        `If it is not there, set linkedin_posted = false on ${table}/${id}`);
    }
    try {
      await releaseClaim(table, id);
    } catch (e) {
      throw new Error(`${err.message} — not posted, and it could not be queued again (${e.message}). ` +
        `Set linkedin_posted = false on ${table}/${id} to retry`);
    }
    throw err;
  }
  return true;
}

// A 4xx means LinkedIn refused the post. 408 is a timeout, so the outcome is unknown.
function linkedInError(message, status) {
  const err = new Error(message);
  err.rejected = status >= 400 && status < 500 && status !== 408;
  return err;
}

async function refreshTokenIfNeeded() {
  const clientId = process.env.LINKEDIN_CLIENT_ID;
  const clientSecret = process.env.LINKEDIN_CLIENT_SECRET;
  const refreshToken = process.env.LINKEDIN_REFRESH_TOKEN;
  if (!clientId || !clientSecret || !refreshToken) return;

  const testRes = await fetch('https://api.linkedin.com/v2/userinfo', {
    headers: { 'Authorization': `Bearer ${LI_TOKEN_VAR.value}` }
  });

  if (testRes.status === 401) {
    console.log('Access token expired, refreshing...');
    const params = new URLSearchParams({
      grant_type: 'refresh_token',
      refresh_token: refreshToken,
      client_id: clientId,
      client_secret: clientSecret
    });
    const tokenRes = await fetch('https://www.linkedin.com/oauth/v2/accessToken', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: params.toString()
    });
    if (!tokenRes.ok) {
      const body = await tokenRes.text();
      throw new Error(`LinkedIn token refresh failed: ${tokenRes.status} ${body}`);
    }
    const tokenData = await tokenRes.json();
    LI_TOKEN_VAR.value = tokenData.access_token;
    console.log('Token refreshed successfully. Update LINKEDIN_ACCESS_TOKEN secret with the new token.');
    console.log('::warning::LinkedIn access token was refreshed. Update the LINKEDIN_ACCESS_TOKEN repository secret with the new token.');
  }
}

async function uploadImageToLinkedIn(imageUrl) {
  if (!imageUrl) return null;

  console.log(`  Downloading image: ${imageUrl}`);
  // Defense-in-depth SSRF/size guards (mirrors app/api/cover-proxy): the URL is
  // agent-supplied. redirect:manual stops a 3xx bounce to an internal host; the
  // AbortController bounds a slow host; the streamed cap stops an oversized/lying
  // body from OOM-ing the runner; content-type must be an image.
  const MAX_IMG_BYTES = 5 * 1024 * 1024;
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), 8000);
  let imgRes;
  try {
    imgRes = await fetch(imageUrl, { signal: ctrl.signal, redirect: 'manual' });
  } catch (e) {
    clearTimeout(timer);
    console.log(`  ✗ Image download failed: ${e.message}`);
    return null;
  }
  clearTimeout(timer);
  if (imgRes.type === 'opaqueredirect' || (imgRes.status >= 300 && imgRes.status < 400)) {
    console.log(`  ✗ Image redirect not allowed`);
    return null;
  }
  if (!imgRes.ok) {
    console.log(`  ✗ Image download failed: ${imgRes.status} ${imgRes.statusText}`);
    return null;
  }
  const ct = imgRes.headers.get('content-type') || '';
  if (!/^image\//i.test(ct)) {
    console.log(`  ✗ Not an image (content-type: ${ct || 'none'})`);
    return null;
  }
  if (parseInt(imgRes.headers.get('content-length') || '0', 10) > MAX_IMG_BYTES) {
    console.log(`  ✗ Image too large (>5MB)`);
    return null;
  }
  const reader = imgRes.body.getReader();
  const chunks = [];
  let total = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    total += value.byteLength;
    if (total > MAX_IMG_BYTES) {
      try { await reader.cancel(); } catch {}
      console.log(`  ✗ Image too large (>5MB)`);
      return null;
    }
    chunks.push(value);
  }
  const imgBuffer = Buffer.concat(chunks);
  console.log(`  ✓ Image downloaded: ${imgBuffer.length} bytes`);

  console.log(`  Initializing LinkedIn image upload (owner: ${LI_PERSON})...`);
  const initRes = await fetch('https://api.linkedin.com/rest/images?action=initializeUpload', {
    method: 'POST',
    headers: {
      'Authorization': `Bearer ${LI_TOKEN_VAR.value}`,
      'Content-Type': 'application/json',
      'X-Restli-Protocol-Version': '2.0.0',
      'LinkedIn-Version': '202601'
    },
    body: JSON.stringify({ initializeUploadRequest: { owner: LI_PERSON } })
  });
  if (!initRes.ok) {
    const errBody = await initRes.text();
    console.log(`  ✗ LinkedIn image init failed: ${initRes.status} ${errBody}`);
    return null;
  }
  const initData = await initRes.json();
  const { uploadUrl, image: imageUrn } = initData.value;
  console.log(`  ✓ Got upload URL, image URN: ${imageUrn}`);

  console.log(`  Uploading binary to LinkedIn...`);
  const uploadRes = await fetch(uploadUrl, {
    method: 'PUT',
    headers: {
      'Authorization': `Bearer ${LI_TOKEN_VAR.value}`,
      'Content-Type': 'application/octet-stream'
    },
    body: imgBuffer
  });
  if (!uploadRes.ok) {
    const errBody = await uploadRes.text();
    console.log(`  ✗ LinkedIn image upload failed: ${uploadRes.status} ${errBody}`);
    return null;
  }

  console.log(`  ✓ Uploaded image → ${imageUrn}`);
  return imageUrn;
}

async function postToLinkedIn(text, articleUrl, thumbnailUrn) {
  const body = {
    author: LI_PERSON,
    lifecycleState: 'PUBLISHED',
    visibility: 'PUBLIC',
    commentary: text,
    distribution: {
      feedDistribution: 'MAIN_FEED',
      targetEntities: [],
      thirdPartyDistributionChannels: []
    }
  };

  if (articleUrl) {
    body.content = {
      article: {
        source: articleUrl,
        title: text.split('\n')[0] || 'New Article'
      }
    };
    if (thumbnailUrn) body.content.article.thumbnail = thumbnailUrn;
  }

  console.log(`  Creating LinkedIn post (type: ${articleUrl ? 'article' : 'text'})...`);
  const res = await fetch('https://api.linkedin.com/rest/posts', {
    method: 'POST',
    headers: {
      'Authorization': `Bearer ${LI_TOKEN_VAR.value}`,
      'Content-Type': 'application/json',
      'X-Restli-Protocol-Version': '2.0.0',
      'LinkedIn-Version': '202601'
    },
    body: JSON.stringify(body)
  });

  if (!res.ok) {
    const errBody = await res.text();
    throw linkedInError(`LinkedIn POST failed: ${res.status} ${errBody}`, res.status);
  }

  const postId = res.headers.get('x-restli-id') || res.headers.get('x-linkedin-id') || '';
  console.log(`  ✓ LinkedIn post created: ${postId}`);
  return postId;
}

async function postToLinkedInWithImage(text, imageUrn) {
  const body = {
    author: LI_PERSON,
    lifecycleState: 'PUBLISHED',
    visibility: 'PUBLIC',
    commentary: text,
    distribution: {
      feedDistribution: 'MAIN_FEED',
      targetEntities: [],
      thirdPartyDistributionChannels: []
    },
    content: {
      media: { id: imageUrn }
    }
  };

  console.log(`  Creating LinkedIn post (type: image, urn: ${imageUrn})...`);
  const res = await fetch('https://api.linkedin.com/rest/posts', {
    method: 'POST',
    headers: {
      'Authorization': `Bearer ${LI_TOKEN_VAR.value}`,
      'Content-Type': 'application/json',
      'X-Restli-Protocol-Version': '2.0.0',
      'LinkedIn-Version': '202601'
    },
    body: JSON.stringify(body)
  });

  if (!res.ok) {
    const errBody = await res.text();
    throw linkedInError(`LinkedIn POST (image) failed: ${res.status} ${errBody}`, res.status);
  }

  const postId = res.headers.get('x-restli-id') || res.headers.get('x-linkedin-id') || '';
  console.log(`  ✓ LinkedIn image post created: ${postId}`);
  return postId;
}

async function publishThoughts() {
  const rows = await sbQuery('microblog',
    dueFilter('id,content,image_url,published,created_at,scheduled_at')
  );
  const batch = takeBatch(rows, 'thought');

  for (const row of batch) {
    try {
      console.log(`Publishing thought ${row.id}...`);

      const imageUrn = row.image_url ? await uploadImageToLinkedIn(row.image_url) : null;
      const posted = await postOnce('microblog', row.id, () =>
        imageUrn ? postToLinkedInWithImage(row.content, imageUrn) : postToLinkedIn(row.content)
      );
      if (!posted) continue;

      await sbUpdate('microblog', row.id, { published: true });
      console.log(`  Done: ${row.id}`);
    } catch (err) {
      failures++;
      console.error(`  Failed thought ${row.id}: ${err.message}`);
    }
  }
}

async function publishArticles() {
  const rows = await sbQuery('longform_articles',
    dueFilter('id,title,slug,excerpt,cover_image,published,scheduled_at,created_at')
  );
  const batch = takeBatch(rows, 'article');

  for (const row of batch) {
    try {
      console.log(`Publishing article "${row.title}" (${row.id})...`);
      console.log(`  cover_image: ${row.cover_image || '(none)'}`);

      if (!row.published) {
        await sbUpdate('longform_articles', row.id, { published: true, ...(row.scheduled_at ? { created_at: row.scheduled_at } : {}) });
        console.log(`  Set published=true for scheduled article`);
      }

      const url = `${SITE}/p/${encodeURIComponent(row.slug)}`;
      const text = `${row.title}\n\n${row.excerpt || ''}\n\nRead more: ${url}`.trim();

      let thumbnailUrn = null;
      if (row.cover_image) {
        thumbnailUrn = await uploadImageToLinkedIn(row.cover_image);
        if (!thumbnailUrn) console.log(`  Thumbnail upload failed, posting without image`);
      }
      const posted = await postOnce('longform_articles', row.id, () => postToLinkedIn(text, url, thumbnailUrn));
      if (!posted) continue;

      if (row.scheduled_at) {
        await sbUpdate('longform_articles', row.id, { published: true, created_at: row.scheduled_at });
      }
      console.log(`  Done: ${row.id}`);
    } catch (err) {
      failures++;
      console.error(`  Failed article ${row.id}: ${err.message}`);
    }
  }
}

// Only GET requests: two Supabase reads and LinkedIn's "who am I".
async function dryRun() {
  console.log('DRY RUN: nothing will be posted or changed.');
  for (const row of takeBatch(await sbQuery('microblog', dueFilter('id,created_at,scheduled_at')), 'thought')) {
    console.log(`  Would post thought ${row.id} (${row.scheduled_at || row.created_at})`);
  }
  for (const row of takeBatch(await sbQuery('longform_articles', dueFilter('id,title,created_at,scheduled_at')), 'article')) {
    console.log(`  Would post article "${row.title}" (${row.id}, ${row.scheduled_at || row.created_at})`);
  }
  const res = await fetch('https://api.linkedin.com/v2/userinfo', {
    headers: { 'Authorization': `Bearer ${LI_TOKEN_VAR.value}` }
  });
  if (!res.ok) throw new Error(`LinkedIn token check failed: ${res.status}`);
  const matches = LI_PERSON === `urn:li:person:${(await res.json()).sub}`;
  if (!matches) throw new Error('LinkedIn token works, but belongs to a different account than LINKEDIN_PERSON_URN');
  console.log('LinkedIn token works and matches LINKEDIN_PERSON_URN.');
}

export async function main() {
  if (!SB_URL || !SB_KEY || !LI_TOKEN_VAR.value || !LI_PERSON) {
    throw new Error('Missing required environment variables');
  }

  const ts = new Date().toISOString();
  console.log(`[${ts}] LinkedIn publish run starting...`);

  if (DRY_RUN) return dryRun();

  await refreshTokenIfNeeded();
  await publishThoughts();
  await publishArticles();

  console.log(`[${new Date().toISOString()}] Done.${failures ? ` ${failures} item(s) FAILED.` : ""}`);
  if (failures) {
    throw new Error(`${failures} item(s) failed to publish — see the per-item errors above`);
  }
}

// Run only when executed directly, so the tests can import main() without posting.
if (process.argv[1] && realpathSync(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main().catch(err => {
    console.error(`Fatal: ${err.message}`);
    process.exit(1);
  });
}
