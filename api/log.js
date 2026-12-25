/* Visitor log: takes a small note from js/log.js, adds place and network, and appends a row to a private Google Sheet.
   The Sheet's address lives in the SHEET_URL environment variable in Vercel. Without it, nothing is recorded.
   The credits on the site tell visitors about this. Keep the two in step.
   The film club's sites (silverscreenbitsgoa.com and films.) send their page visits here too, from public/visits.js in the ssc-website repo.
   Their footers say visits and IP addresses are logged, never names or votes, and that IPs are deleted after 30 days (the Sheet's nightly clean-up). */
const dns = require('dns').promises, { createHash } = require('crypto');

const EVENTS = ['Opened site', 'Opened photos', 'Opened resume', 'Downloaded resume', 'Clicked', 'Left', 'Left resume', 'Opened Creatamax', 'Left Creatamax'];
const BOT = /bot\b|crawl|spider|slurp|facebookexternalhit|headless|lighthouse|python|curl|wget/i; /* not "linkedin": its app opens links in its own browser */
const CLUB = { 'silverscreenbitsgoa.com': 'Silver Screen', 'www.silverscreenbitsgoa.com': 'Silver Screen', 'films.silverscreenbitsgoa.com': 'Film Diary' };
const CRYP = ['crypswipe.com', 'www.crypswipe.com'], CRYP_EVENTS = ['Opened CrypSwipe', 'Left CrypSwipe', 'Clicked']; /* from visits.js in the crypswipe repo; its footer tells visitors too */
const recent = new Map();

const clean = (v, n = 80) => String(v ?? '').replace(/[\u0000-\u001f]/g, ' ').trim().replace(/^[=+\-@]+/, '').slice(0, n); /* no spreadsheet formulas */
const head = (req, k) => { const v = req.headers[k]; try { return decodeURIComponent(v || ''); } catch { return v || ''; } };
const soon = (p, ms) => Promise.race([p, new Promise((_, no) => setTimeout(() => no(new Error('slow')), ms))]);
const txt = async name => (await soon(dns.resolveTxt(name), 1200))[0].join('');

/* Who runs the network: "AS55836 | IN | apnic | ... | RELIANCEJIO-IN Reliance Jio Infocomm Limited, IN" */
async function network(ip, asn) {
  try {
    if (!asn && /^\d+(\.\d+){3}$/.test(ip)) asn = (await txt(ip.split('.').reverse().join('.') + '.origin.asn.cymru.com')).split('|')[0].trim().split(' ')[0];
    asn = String(asn || '').replace(/\D/g, ''); if (!asn) return '';
    return (await txt(`AS${asn}.asn.cymru.com`)).split('|').pop().trim().replace(/, [A-Z]{2}$/, '');
  } catch { return asn ? 'AS' + asn : ''; }
}
function device(ua) {
  const kind = /iPad|Tablet/i.test(ua) || (/Android/i.test(ua) && !/Mobile/i.test(ua)) ? 'Tablet' : /Mobi|iPhone|Android/i.test(ua) ? 'Phone' : 'Computer';
  const os = /iPhone|iPad/.test(ua) ? 'iOS' : /Android/.test(ua) ? 'Android' : /Windows/.test(ua) ? 'Windows' : /Mac OS/.test(ua) ? 'Mac' : /Linux|CrOS/.test(ua) ? 'Linux' : '';
  const br = /Edg/.test(ua) ? 'Edge' : /OPR/.test(ua) ? 'Opera' : /Firefox|FxiOS/.test(ua) ? 'Firefox' : /Chrome|CriOS/.test(ua) ? 'Chrome' : /Safari/.test(ua) ? 'Safari' : '';
  return [kind, os, br].filter(Boolean).join(', ');
}

module.exports = async (req, res) => {
  const done = () => { res.statusCode = 204; res.end(); };
  try {
    const ua = req.headers['user-agent'] || '', host = req.headers.host;
    if (req.method !== 'POST' || !process.env.SHEET_URL || BOT.test(ua)) return done();
    let from = ''; try { from = new URL(req.headers.origin).host; } catch {}
    const club = Object.hasOwn(CLUB, from) ? CLUB[from] : ''; const cryp = CRYP.includes(from); if (from !== host && !club && !cryp) return done();
    const b = typeof req.body === 'string' ? JSON.parse(req.body) : Buffer.isBuffer(req.body) ? JSON.parse(req.body.toString()) : req.body;
    if (!b || !(club ? b.event === 'Page' && /^[a-z0-9]{6}$/.test(b.visit) : (cryp ? CRYP_EVENTS : EVENTS).includes(b.event))) return done();

    const ip = head(req, 'x-real-ip') || head(req, 'x-forwarded-for').split(',')[0].trim();
    const who = club ? b.visit : ip; /* the whole campus shares a few addresses, so there the limit is per visit */
    const now = Date.now(), hits = (recent.get(who) || []).filter(t => now - t < 60000);
    if (hits.length >= 40) return done();
    if (recent.size > 5000) recent.clear();
    recent.set(who, [...hits, now]);

    const code = head(req, 'x-vercel-ip-country'); let country = code;
    try { country = code && new Intl.DisplayNames(['en'], { type: 'region' }).of(code); } catch {}
    const day = new Date(now + 19800000).toISOString().slice(0, 10); /* India time */
    const row = {
      event: club || b.event, detail: clean(b.detail, 500), link: clean(b.link, 40), city: clean(head(req, 'x-vercel-ip-city')), country: clean(country),
      network: clean(await network(ip, head(req, 'x-vercel-ip-as-number'))), device: device(ua), from: clean(b.from),
      visitor: club ? b.visit : createHash('sha256').update([day, ip, ua, process.env.SHEET_URL].join('|')).digest('hex').slice(0, 5), ip: clean(ip, 45),
    };
    const sheet = process.env.SHEET_URL.trim().replace(/\/a\/macros\/[^/]+\//, '/macros/'); /* a college or work address asks for a sign-in; this form does not */
    /* A busy voting day can make the Sheet refuse a row. It answers "ok" when a row is in, so anything else is worth a second try. */
    let r, said = '';
    for (let i = 0; i < 2 && said !== 'ok'; i++) {
      if (i) await new Promise(z => setTimeout(z, 1500 + Math.random() * 2500));
      r = await soon(fetch(sheet, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(row) }), 10000); said = (await r.text()).trim();
    }
    if (said !== 'ok' || new URL(r.url).host === 'accounts.google.com') console.error('log failed: the Sheet answered', r.status, new URL(r.url).host);
  } catch (e) { console.error('log failed:', e.message); }
  done();
};
