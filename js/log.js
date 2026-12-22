/* Notes each visit for the log in api/log.js. The credits say so.
   Company links: any word after ?for= on the site, or after /vansh-gangrade-resume/, is recorded as the link used.
   Open the site once with ?me=1 to stop recording your own visits in that browser (?me=0 undoes it). */
(() => {
  const q = new URLSearchParams(location.search), path = location.pathname, resume = path.startsWith('/vansh-gangrade-resume'), photos = path.startsWith('/photos');
  const store = (s, k, v) => { try { return v === undefined ? s.getItem(k) : (s.setItem(k, v), v); } catch { return null; } };
  if (q.has('me')) store(localStorage, 'me', q.get('me') === '0' ? '' : '1');
  const word = v => (v || '').toLowerCase().replace(/[^a-z0-9-]/g, '').slice(0, 30);
  let link = word(q.get('for')) || (resume ? word(path.split('/')[2]) : '') || store(sessionStorage, 'link') || '';
  if (link) store(sessionStorage, 'link', link);
  let from = ''; try { from = new URL(document.referrer).host; } catch {} if (from === location.host) from = '';
  const note = window.note = (event, detail = '') => { if (store(localStorage, 'me')) return; try { navigator.sendBeacon('/api/log', new Blob([JSON.stringify({ event, detail, link, from })], { type: 'application/json' })); } catch {} };

  note(resume ? 'Opened resume' : photos ? 'Opened photos' : 'Opened site');
  /* Links that open a new tab lose the company word, so it travels in the address. */
  const tag = () => { if (link) document.querySelectorAll('a[href="/vansh-gangrade-resume"]').forEach(a => a.href = '/vansh-gangrade-resume/' + link); if (link) document.querySelectorAll('a[href="/photos"]').forEach(a => a.href = '/photos?for=' + link); };
  document.readyState === 'loading' ? addEventListener('DOMContentLoaded', tag) : tag();
  addEventListener('click', e => {
    const a = e.target.closest && e.target.closest('a[href],#copy,#relight,#auto2'); if (!a) return;
    if (a.id === 'copy') return note('Clicked', 'Copy email'); if (a.id === 'relight') return note('Clicked', 'Set another room on fire'); if (a.id === 'auto2') return note('Clicked', 'Play it for me');
    if (a.hasAttribute('download')) return note('Downloaded resume');
    if (a.protocol === 'mailto:') return note('Clicked', 'Email'); if (a.host !== location.host) return note('Clicked', (a.host + a.pathname).replace(/\/$/, ''));
    if (a.pathname.endsWith('.pdf')) note('Clicked', a.pathname.slice(1));
  }, true);

  /* How far they got, and for how long the page was in front of them. */
  const parts = [...document.querySelectorAll('main>section[data-name]')]; if (!parts.length) return;
  let far = 0, sent = -1, secs = 0;
  setInterval(() => { if (document.hidden) return; secs++; parts.forEach((s, i) => { if (i > far && s.getBoundingClientRect().top <= 2) far = i; }); if (scrollY + innerHeight >= document.documentElement.scrollHeight - 4) far = parts.length - 1; }, 1000);
  document.addEventListener('visibilitychange', () => { if (document.hidden && far > sent && secs > 1) { sent = far; note('Left', `Reached ${parts[far].dataset.name}, ${secs}s`); } });
})();
