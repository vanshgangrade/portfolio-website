/* Notes each visit for the log in api/log.js. The credits say so.
   Company links: any word after ?for= or ?utm_source= on the site, or after /vansh-gangrade-resume/, is recorded as the link used.
   Open the site once with ?me=1 to stop recording your own visits in that browser (?me=0 undoes it). */
(() => {
  const q = new URLSearchParams(location.search), path = location.pathname, resume = path.startsWith('/vansh-gangrade-resume'), photos = path.startsWith('/photos'), creatamax = path.startsWith('/projects/creatamax');
  const store = (s, k, v) => { try { return v === undefined ? s.getItem(k) : (s.setItem(k, v), v); } catch { return null; } };
  if (q.has('me')) store(localStorage, 'me', q.get('me') === '0' ? '' : '1');
  const word = v => (v || '').toLowerCase().replace(/[^a-z0-9-]/g, '').slice(0, 40);
  let link = word(q.get('for')) || word([q.get('utm_source'), q.get('utm_campaign')].filter(Boolean).join('-')) || (resume ? word(path.split('/')[2]) : '') || store(sessionStorage, 'link') || '';
  if (link) store(sessionStorage, 'link', link);
  let from = ''; try { from = new URL(document.referrer).host; } catch {} if (from === location.host) from = '';
  const note = window.note = (event, detail = '') => { if (store(localStorage, 'me')) return; try { navigator.sendBeacon('/api/log', new Blob([JSON.stringify({ event, detail, link, from })], { type: 'application/json' })); } catch {} };

  /* Return visits: a count and a date kept in the visitor's own browser. 30 minutes away makes it a new visit. */
  let again = '';
  if (!store(localStorage, 'me')) {
    const now = Date.now(), [n, last] = (store(localStorage, 'visits') || '0,0').split(',').map(Number), fresh = !(now - last < 18e5), count = (n || 0) + (fresh ? 1 : 0), days = Math.round((now - last) / 864e5);
    store(localStorage, 'visits', count + ',' + now);
    if (fresh && count > 1) again = `Visit ${count}, last here ${days < 1 ? 'today' : days === 1 ? 'yesterday' : days + ' days ago'}`;
  }
  note(resume ? 'Opened resume' : photos ? 'Opened photos' : creatamax ? 'Opened Creatamax' : 'Opened site', again);
  /* Links that open a new tab lose the company word, so it travels in the address. */
  const tag = () => { if (link) document.querySelectorAll('a[href="/vansh-gangrade-resume"]').forEach(a => a.href = '/vansh-gangrade-resume/' + link); if (link) document.querySelectorAll('a[href="/photos"]').forEach(a => a.href = '/photos?for=' + link); };
  document.readyState === 'loading' ? addEventListener('DOMContentLoaded', tag) : tag();
  const PARTS = creatamax ? '[data-name]' : 'main>section[data-name]';
  const where = el => { const s = el.closest(PARTS); return s ? `, in ${creatamax ? 'Creatamax ' : ''}${s.dataset.name}` : ''; };
  addEventListener('click', e => {
    const a = e.target.closest && e.target.closest('a[href],#copy,#relight'); if (!a) return;
    if (a.id === 'copy') return note('Clicked', 'Copy email'); if (a.id === 'relight') return note('Clicked', 'Set another room on fire');
    /* Creatamax contact buttons do nothing until the form is filled in, so only a real send counts. The message itself is never recorded. */
    if (creatamax && (a.id === 'wa' || a.id === 'em')) return setTimeout(() => { if (!e.defaultPrevented) note('Clicked', (a.id === 'wa' ? 'Send on WhatsApp' : 'Send by email') + where(a)); });
    if (a.protocol === 'tel:') return note('Clicked', 'Phone' + where(a));
    if (a.hasAttribute('download')) return note('Downloaded resume');
    if (a.protocol === 'mailto:') return note('Clicked', 'Email' + where(a)); if (a.host !== location.host) return note('Clicked', (a.host + a.pathname).replace(/\/$/, '') + where(a));
    if (a.pathname.endsWith('.pdf')) note('Clicked', a.pathname.slice(1) + where(a));
  }, true);

  const say = n => n < 60 ? n + 's' : `${Math.floor(n / 60)}m ${n % 60}s`;
  const leaving = f => { document.addEventListener('visibilitychange', () => { if (document.hidden) f(); }); addEventListener('pagehide', f); };
  let secs = 0, told = 0;

  /* Resume: how long it was on screen. Phones open the PDF itself, where nothing can be counted. */
  if (resume) {
    setInterval(() => { if (!document.hidden && document.querySelector('iframe')) secs++; }, 1000);
    leaving(() => { if (secs - told >= 2) { told = secs; note('Left resume', `Open for ${say(secs)}`); } });
    return;
  }

  /* Site: how far they got, how much of the page that is, and the seconds spent on each section.
     Time stops when the tab is hidden or nothing has moved for a minute. Totals carry on if they come back, so the last "Left" row of a visit is the full one. */
  const parts = [...document.querySelectorAll(PARTS)]; if (!parts.length) return;
  const spent = parts.map(() => 0); let far = 0, sent = -1, deep = 0, moved = Date.now();
  ['scroll', 'pointermove', 'pointerdown', 'keydown'].forEach(n => addEventListener(n, () => { moved = Date.now(); }, { passive: true }));
  const look = () => {
    const room = document.documentElement.scrollHeight - innerHeight; let at = 0;
    parts.forEach((s, i) => { if (s.getBoundingClientRect().top <= innerHeight / 2) at = i; });
    if (scrollY >= room - 4) at = parts.length - 1;
    far = Math.max(far, at); deep = Math.max(deep, Math.min(100, Math.round(scrollY / room * 100))); return at;
  };
  setInterval(() => { if (document.hidden || Date.now() - moved > 6e4) return; secs++; spent[look()]++; }, 1000);
  leaving(() => {
    if (secs < 2 || (far <= sent && secs - told < 5)) return; sent = far; told = secs;
    const on = parts.map((s, i) => spent[i] > 1 ? `${s.dataset.name} ${say(spent[i])}` : '').filter(Boolean), past = parts.filter((s, i) => i < far && spent[i] < 2).map(s => s.dataset.name);
    note(creatamax ? 'Left Creatamax' : 'Left', `Reached ${parts[far].dataset.name}, ${deep}% down, ${say(secs)}. Time: ${on.join(', ') || 'none'}.${past.length ? ' Skipped: ' + past.join(', ') + '.' : ''}`);
  });
})();
