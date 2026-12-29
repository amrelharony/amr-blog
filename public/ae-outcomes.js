// Public aggregate events. No IDs, URLs, search terms, draft contents or field values.
(() => {
  'use strict';
  const hosts = new Map([
    ['amrelharony.com','profile'],
    ['bilingualexecutive.amrelharony.com','series'],
    ['fintechbilinguals.amrelharony.com','community']
  ]);
  const source = hosts.get(location.hostname);
  function allowed() {
    return !navigator.globalPrivacyControl && navigator.doNotTrack !== '1' &&
      window.doNotTrack !== '1' && !navigator.webdriver && !document.prerendering;
  }
  if (!source || location.protocol !== 'https:' || window.__aeOutcomes || !allowed()) return;
  window.__aeOutcomes = true;
  const external = new Map([
    ['adplist.org','adplist'], ['calendly.com','calendly'], ['www.amazon.com','amazon'],
    ['www.youtube.com','youtube'], ['youtu.be','youtube'], ['open.spotify.com','spotify'],
    ['www.linkedin.com','linkedin'], ['eg.linkedin.com','linkedin']
  ]);
  const paths = {
    profile: new Set(['books','speaking','speaker-kit','mentoring','ar','agentic-banking','agile-at-work-vol-2']),
    series: new Set(['the-bilingual-executive','amr-elharony']),
    community: new Set(['podcast','review-capacity','archive','category','series','p','tags','search','thoughts','reading-paths'])
  };
  const episodes = new Map([['ahmed-fakhry',6],['bishoy-sawiris',14],['mohamed-yusuf',19]]);
  const labels = /^(?:book-tool|review-capacity|speaker-email|episode-[1-9]\d{0,2}|pdf|epub|checklist|podcast|tool|standup|reading-path|book-1|book-2|chapter-(?:[1-9]|1[0-3])|topic-(?:banking|engineering|careers)|newsletter)$/;
  function page(url) {
    const owner = hosts.get(url.hostname);
    const parts = url.pathname.replace(/\/+$/, '').split('/');
    const name = parts[1];
    if (!owner) return null;
    if (!name) return 'home';
    if (owner === 'series' && name === 'human-ai' && parts.length === 2) {
      const n = Number(url.searchParams.get('chapter'));
      const view = url.searchParams.get('view');
      const suffix = view === 'tools' ? '-tool' : view === 'academy' ? '-study' : '';
      return (/^(?:[1-9]|1[0-3])$/.test(n) ? 'chapter-'+n : 'human-ai')+suffix;
    }
    if (owner === 'community') {
      if (url.pathname === '/ar/review-capacity') return 'ar-review';
      if (name === 'podcast' && parts.length === 3 && episodes.has(parts[2])) return 'episode-'+episodes.get(parts[2]);
      if (['p','series','archive','category','tags'].includes(name)) return name;
    }
    return parts.length === 2 && paths[owner].has(name) ? name : null;
  }
  function send(action,content,dest=source) {
    if (!allowed() || document.visibilityState !== 'visible') return;
    const route = page(new URL(location.href));
    if (!route) return;
    fetch('https://amrelharony.com/api/outcomes',{
      method:'POST', body:JSON.stringify([2,source,route,action,content,dest]),
      credentials:'omit', keepalive:true, referrerPolicy:'no-referrer', redirect:'error'
    }).catch(()=>{});
  }
  // Compare paths in memory only. An article-to-article navigation is a new
  // view, while replacing the URL to store scroll position is not.
  let lastView = '';
  function view() {
    if (!allowed() || document.visibilityState !== 'visible') return;
    const route = page(new URL(location.href));
    if (!route) { lastView = ''; return; }
    const key = location.pathname+'|'+route;
    if (lastView === key) return;
    lastView = key;
    send('view','surface');
  }
  if (window.navigation?.addEventListener) {
    window.navigation.addEventListener('currententrychange',view);
  } else {
    for (const method of ['pushState','replaceState']) {
      const original = history[method];
      history[method] = function(...args) {
        const result = original.apply(this,args);
        view();
        return result;
      };
    }
  }
  window.addEventListener('popstate',view);
  window.addEventListener('pageshow',event=>{ if(event.persisted) lastView=''; view(); });
  document.addEventListener('visibilitychange',view);
  view();
  const custom = new Set(['completed','started','saved','copied','result','selected','drafted','requested']);
  document.addEventListener('ae:outcome',e=>{
    const {action,content}=e.detail||{};
    if (custom.has(action) && typeof content==='string' && labels.test(content)) send(action,content);
  });
  document.addEventListener('click',e=>{
    const el=e.target.closest?.('a[href], [data-ae-action]');
    if (!el || !e.isTrusted || el.closest('[role=dialog],.amr-chat')) return;
    let url;
    try { url=new URL(el.href || location.href); } catch { return; }
    if (url.protocol==='mailto:' && el.closest('[data-invitation],#invite')) return send('email','speaker-email','email');
    if (url.protocol!=='https:') return;
    const dest=hosts.get(url.hostname)||external.get(url.hostname);
    if (!dest) return;
    // The chapter contents, footnotes and return-to-top links keep the
    // reader in the same document. A labelled exercise is still an intent.
    if (!el.dataset.aeAction && dest===source && url.pathname===location.pathname &&
        url.search===location.search) return;
    const target=page(url);
    let content=el.dataset.aeContent;
    if (!labels.test(content)) content=target||dest;
    let action;
    if (/\.(?:pdf|epub)$/i.test(url.pathname)) {
      content=url.pathname.toLowerCase().endsWith('.epub')?'epub':'pdf';
      action='file';
    } else if (dest==='amazon') action='store';
    else if (dest==='adplist'||dest==='calendly') action='schedule';
    else if (dest==='spotify'||dest==='youtube') action='play';
    else if (el.dataset.aeAction==='started' || (dest==='series' && target?.endsWith('-tool'))) action='started';
    else if (content.startsWith('chapter-')) action='chapter';
    else if (dest!==source || el.dataset.aeAction || (target && url.pathname!==location.pathname)) action='link';
    if (action) send(action,content,dest);
  },true);
})();
