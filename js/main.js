{
const $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)];
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const lerp = (a, b, t) => a + (b - a) * t;
const seg = (p, a, b) => clamp((p - a) / (b - a));
const ease = t => t * t * (3 - 2 * t);
const rng = s => () => ((s = Math.imul(s ^ s >>> 15, 2246822519) + 0x9e3779b9 | 0) >>> 0) / 4294967296;
const root = document.documentElement;
/* If the film version breaks before it has started, fall back to the plain page. */
let started = false;
const usePlain = () => { if (started) return; started = true; try { if (!sessionStorage.getItem('plain')) { sessionStorage.setItem('plain', '1'); location.reload(); return; } } catch {} root.classList.remove('js'); root.classList.add('static'); };
addEventListener('error', e => { if (e.error && !/extension:/.test(e.filename || '')) usePlain(); });
const coarse = matchMedia('(pointer:coarse)').matches;
let plain = false; try { plain = !!sessionStorage.getItem('plain'); } catch {} /* set if the film version ever fails to start */
const film = !!(window.gsap && window.ScrollTrigger) && !plain && !matchMedia('(prefers-reduced-motion:reduce)').matches;
const isWide = () => innerWidth > 860;
const barH = () => $('#bar').offsetHeight;
root.classList.add(film ? 'js' : 'static');

/* Drawing jobs wait here and run once per frame, however many things asked for them. */
const jobs = new Set();
const later = job => film ? jobs.add(job) : job.paint();
if (film) gsap.ticker.add(() => { if (jobs.size) { const now = [...jobs]; jobs.clear(); now.forEach(j => j.paint()); } });

/* A canvas that knows its CSS size. draw(ctx, w, h) runs on every resize. */
function board(id, draw, sharp = 1.75) {
  const c = $(id), x = c.getContext('2d');
  const o = { c, x, w: 0, h: 0, d: 1, draw: () => later(o), paint() { if (o.w) { x.setTransform(o.d, 0, 0, o.d, 0, 0); x.clearRect(0, 0, o.w, o.h); draw(x, o.w, o.h); } } };
  const ro = new ResizeObserver(() => {
    const w = c.clientWidth, h = c.clientHeight, d = Math.min(coarse ? sharp : 2, devicePixelRatio || 1, Math.max(1, Math.sqrt(8e6 / (w * h || 1))));
    if (w === o.w && h === o.h) return;
    o.w = w; o.h = h; o.d = d; c.width = w * d; c.height = h * d; o.paint();
  });
  ro.observe(c);
  return o;
}

/* ---------- Opening: the name fills the screen by changing letter widths, like an anamorphic lens ---------- */
const nameEl = $('#name'), screenEl = $('#screen');
const lines = ['VANSH', 'GANGRADE'], stops = [50, 75, 100, 125, 150];
let adv = {}, cap = .7, wave = .16, letters = [];
function measure() {
  const t = document.createElement('span');
  t.style.cssText = 'position:absolute;visibility:hidden;font:800 200px Anybody,Impact,sans-serif;white-space:pre';
  document.body.append(t);
  for (const ch of new Set(lines.join('') + 'PROJECTS')) adv[ch] = stops.map(s => {
    t.style.fontVariationSettings = `"wdth" ${s}`; t.textContent = ch.repeat(10); return t.offsetWidth / 2000;
  });
  t.remove();
  const x = document.createElement('canvas').getContext('2d'); x.font = '800 200px Anybody,Impact,sans-serif';
  cap = x.measureText('H').actualBoundingBoxAscent / 200;
}
const width = (ch, w) => { const i = clamp((w - 50) / 25, 0, 3.999), k = i | 0; return lerp(adv[ch][k], adv[ch][k + 1], i - k); };
function buildName() {
  nameEl.textContent = '';
  letters = lines.map(l => [...l].map(ch => { const s = document.createElement('span'); s.textContent = ch; s.setAttribute('aria-hidden', 'true'); nameEl.append(s); return s; }));
}
const nameJob = { paint: layName }, setName = () => later(nameJob);
function put(s, k, v) { if (s['_' + k] !== v) { s['_' + k] = v; s.style[k] = v; } }
function layName() {
  if (!letters.length) return;
  const W = screenEl.clientWidth, H = screenEl.clientHeight, pad = W * .04, gap = H * .05;
  const foot = Math.max(46, H * .13), hh = (H - foot - gap * 2) / 2, fit = W - pad * 2;
  lines.forEach((l, r) => layLine(l, letters[r], hh, fit, pad, gap + r * (hh + gap) + hh, wave));
}
/* Sets one line of capitals to an exact height and width by widening and narrowing its letters around `at`. */
function layLine(l, els, hh, fit, x0, base, at) {
  const fs = hh / cap, n = l.length;
  const bump = [...l].map((_, i) => 62 * Math.exp(-(((i + .5) / n - at) ** 2) / .02));
  const sum = c => [...l].reduce((a, ch, i) => a + width(ch, clamp(c + bump[i], 50, 150)), 0) * fs;
  let lo = -20, hi = 150;
  for (let k = 0; k < 18; k++) { const m = (lo + hi) / 2; sum(m) > fit ? hi = m : lo = m; }
  const over = Math.min(1, fit / sum(lo)), track = Math.max(0, fit - sum(lo)) / (n - 1);
  let x = x0;
  [...l].forEach((ch, i) => {
    const w = clamp(lo + bump[i], 50, 150), s = els[i];
    put(s, 'fontSize', fs.toFixed(1) + 'px'); put(s, 'fontVariationSettings', `"wdth" ${w.toFixed(1)}`);
    put(s, 'transform', `translate(${x.toFixed(1)}px,${base.toFixed(1)}px) scaleX(${over.toFixed(4)}) translateY(-${ascent}em)`);
    x += width(ch, w) * fs * over + track;
  });
}
/* The Projects title card uses the same trick */
const pTitle = $('#ptitle'); let pWave = .5, pLetters = [];
const titleJob = { paint() { const h = pTitle.clientHeight; if (pLetters.length && h) layLine('PROJECTS', pLetters, h * .97, pTitle.clientWidth, 0, h * .985, pWave); } }, setTitle = () => later(titleJob);
function buildTitle() { pTitle.textContent = ''; pLetters = [...'PROJECTS'].map(ch => { const e = document.createElement('span'); e.textContent = ch; e.setAttribute('aria-hidden', 'true'); pTitle.append(e); return e; }); }
let ascent = .8;
function findBaseline() { /* distance from the top of a line-height:1 box to its baseline, in em */
  const d = document.createElement('div');
  d.style.cssText = 'position:absolute;visibility:hidden;font:800 200px/1 Anybody,Impact,sans-serif';
  d.innerHTML = 'H<i style="display:inline-block;width:1px;height:0"></i>';
  document.body.append(d); ascent = (d.lastChild.getBoundingClientRect().bottom - d.getBoundingClientRect().top) / 200; d.remove();
}

/* Audience: three rows of seat backs and heads, lit from the screen */
{
  const r = rng(11);
  $('#rows').innerHTML = [[26, .60, '#1c060b', '#7f3a45', .30], [18, .80, '#0f0306', '#a04b57', .24], [12, 1, '#040102', '#5c2029', .17]].map(([n, k, fill, rim, h], row) => {
    const w = 1600 / n; let s = '';
    for (let i = 0; i < n; i++) {
      const x = i * w + (row % 2) * w / 2, mid = x + w / 2;
      if (r() < .62) { const hr = w * (.2 + r() * .04), y = -hr * .55 + r() * 8; s += `<g fill="${fill}" stroke="${rim}" stroke-width="2"><path d="M${mid - w * .36} ${w * .6}q0-${w * .3} ${w * .36}-${w * .3}t${w * .36} ${w * .3}"/><ellipse cx="${mid}" cy="${y}" rx="${hr * .86}" ry="${hr}"/></g>`; }
      s += `<path d="M${x + w * .06} ${w * 3}V${w * .42}q0-${w * .2} ${w * .2}-${w * .2}h${w * .48}q${w * .2} 0 ${w * .2} ${w * .2}V${w * 3}z" fill="${fill}" stroke="${rim}" stroke-width="2.5"/>`;
    }
    return `<svg data-row="${row}" viewBox="0 0 1600 260" preserveAspectRatio="xMidYMin slice" style="height:calc(var(--vh)*${h * 100})">${s}</svg>`;
  }).join('');
}
const dust = (() => { const r = rng(5); return Array.from({ length: 90 }, () => [r(), r(), .4 + r() * 1.5, r() * 6.3, .3 + r()]); })();
let clock = 0;
const beam = board('#beam', (x, w, h) => {
  const s = screenEl.getBoundingClientRect(), o = beam.c.getBoundingClientRect(), l = s.left - o.left, t = s.top - o.top, r = l + s.width, b = t + s.height;
  if (r - l > w * .985) return;
  const ax = w / 2, ay = h * 1.12;
  const g = x.createLinearGradient(0, h, 0, t); g.addColorStop(0, 'rgba(225,235,235,.30)'); g.addColorStop(1, 'rgba(225,235,235,.03)');
  x.fillStyle = g; x.beginPath(); x.moveTo(ax - 6, ay); x.lineTo(l, b); x.lineTo(l, t); x.lineTo(r, t); x.lineTo(r, b); x.lineTo(ax + 6, ay); x.fill();
  x.fillStyle = '#fff';
  for (const [u, v, z, ph, sp] of dust) {
    const q = (v + clock * .012 * sp) % 1, y = lerp(b, h, q), half = lerp((r - l) / 2, 20, (y - b) / (ay - b));
    x.globalAlpha = .25 + .35 * Math.sin(clock * sp + ph) ** 2;
    x.beginPath(); x.arc(ax + (u * 2 - 1) * half, y, z, 0, 7); x.fill();
  }
  x.globalAlpha = 1;
});

/* ---------- Fire: a small working version of the router ---------- */
const N = 620, PEOPLE = 60;
const G = (() => {
  const nodes = [], edges = [], rooms = [], add = (x, y, o = {}) => nodes.push({ x, y, adj: [], ...o }) - 1;
  const link = (a, b) => { const len = Math.hypot(nodes[a].x - nodes[b].x, nodes[a].y - nodes[b].y), e = edges.push([a, b, len]) - 1; nodes[a].adj.push([b, len, e]); nodes[b].adj.push([a, len, e]); };
  const row = (y, xs) => { const m = {}; xs.forEach((x, i) => { m[x] = add(x, y); if (i) link(m[xs[i - 1]], m[x]); }); return m; };
  const A = row(235, [90, 155, 225, 360, 385, 500, 615, 640, 775, 845, 910]), B = row(465, [90, 145, 225, 360, 500, 640, 775, 855, 910]);
  for (const x of [90, 360, 640, 910]) link(A[x], B[x]);
  const room = (x0, y0, x1, y1, cx, doors) => { const cy = (y0 + y1) / 2, id = add(cx, cy, { room: rooms.length }); rooms.push({ x0, y0, x1, y1, id, doors: doors.map(([m, y]) => [cx, y]) }); doors.forEach(([m]) => link(id, m[cx])); };
  room(40, 30, 270, 205, 155, [[A, 205]]); room(270, 30, 500, 205, 385, [[A, 205]]); room(500, 30, 730, 205, 615, [[A, 205]]); room(730, 30, 960, 205, 845, [[A, 205]]);
  room(120, 265, 330, 435, 225, [[A, 265], [B, 435]]); room(390, 265, 610, 435, 500, [[A, 265], [B, 435]]); room(670, 265, 880, 435, 775, [[A, 265], [B, 435]]);
  room(40, 495, 250, 670, 145, [[B, 495]]); room(250, 495, 470, 670, 360, [[B, 495]]); room(530, 495, 750, 670, 640, [[B, 495]]); room(750, 495, 960, 670, 855, [[B, 495]]);
  const exits = [add(8, 235, { exit: 1 }), add(992, 465, { exit: 1 }), add(500, 700, { exit: 1 })];
  link(A[90], exits[0]); link(B[910], exits[1]); link(B[500], exits[2]);
  return { nodes, edges, rooms, exits };
})();
function dijkstra(from, cost) {
  const n = G.nodes.length, d = Array(n).fill(Infinity), prev = Array(n).fill(null), done = Array(n).fill(false); d[from] = 0;
  for (;;) {
    let u = -1; for (let i = 0; i < n; i++) if (!done[i] && d[i] < Infinity && (u < 0 || d[i] < d[u])) u = i;
    if (u < 0) return { d, prev };
    done[u] = true; if (G.nodes[u].exit) continue;
    for (const [v, len, e] of G.nodes[u].adj) { const c = d[u] + cost(u, v, len, e, d[u]); if (c < d[v]) { d[v] = c; prev[v] = [u, e]; } }
  }
}
function simulate(fireRoom) {
  const r = rng(77), SPEED = 3.1, ALARM = 90, E = G.edges.length;
  const reach = dijkstra(G.rooms[fireRoom].id, (u, v, len) => len / .95).d.map(v => v + 30);
  const pos = new Float32Array(N * PEOPLE * 2), loads = new Uint8Array(N * E), out = new Uint8Array(N), load = new Uint8Array(E);
  const ppl = Array.from({ length: PEOPLE }, (_, i) => {
    const m = G.rooms[i % G.rooms.length], n = G.nodes[m.id];
    return { at: m.id, x: lerp(m.x0 + 28, m.x1 - 28, r()), y: lerp(m.y0 + 28, m.y1 - 28, r()), wait: ALARM + r() * 45, off: (r() - .5) * 26, path: [], v: .85 + r() * .3 };
  });
  const free = p => { p.path.forEach(([, e]) => load[e]--); p.path = []; };
  for (let f = 0; f < N; f++) {
    ppl.forEach((p, i) => {
      if (!p.out && f >= p.wait) {
        if (!p.to) { /* at a node: plan again with what the sensors say now */
          free(p);
          const { d, prev } = dijkstra(p.at, (u, v, len, e, t) => len / SPEED * (1 + .07 * load[e]) + (reach[v] < f + (t % 5000) + len / SPEED + 25 ? 5000 : 0));
          let v = G.exits.reduce((a, b) => d[b] < d[a] ? b : a);
          while (v !== p.at) { p.path.unshift([v, prev[v][1]]); v = prev[v][0]; }
          p.path.forEach(([, e]) => load[e]++);
          p.to = p.path[0];
        }
        const n = G.nodes[p.to[0]], dx = n.x - p.x, dy = n.y - p.y, D = Math.hypot(dx, dy), s = SPEED * p.v / (1 + .012 * load[p.to[1]]);
        if (D <= s) { p.x = n.x; p.y = n.y; p.at = p.to[0]; load[p.to[1]]--; p.path.shift(); p.to = null; if (n.exit) p.out = true; }
        else { p.x += dx / D * s; p.y += dy / D * s; p.h = Math.abs(dx) > Math.abs(dy); }
      }
      const k = (f * PEOPLE + i) * 2, near = p.to ? 1 : 0;
      pos[k] = p.out ? -99 : p.x + (near && !p.h ? p.off * .5 : 0); pos[k + 1] = p.out ? -99 : p.y + (near && p.h ? p.off : 0);
    });
    loads.set(load, f * E); out[f] = ppl.filter(p => p.out).length;
  }
  return { pos, loads, out, reach, last: Math.min(N, out.indexOf(PEOPLE) + 40 || N) };
}
const fires = new Map(); let fireRoom = 5, sim, fireP = 0;
const ignite = i => { fireRoom = i; if (!fires.has(i)) fires.set(i, simulate(i)); sim = fires.get(i); };
ignite(5);
const planT = (w, h) => { const top = 34, s = Math.min(w / 1000, (h - top) / 712); return [s, (w - 1000 * s) / 2, top + (h - top - 712 * s) / 2]; };
const plan = board('#plan', (x, w, h) => {
  const [s, ox, oy] = planT(w, h), f = Math.min(sim.last - 1, Math.floor(fireP * sim.last)), E = G.edges.length;
  const px = Math.max(1, 1 / s);
  x.save(); x.translate(ox, oy); x.scale(s, s);
  x.fillStyle = '#6d120f'; x.fillRect(40, 30, 920, 640); x.fillRect(8, 205, 34, 60); x.fillRect(958, 435, 34, 60); x.fillRect(470, 660, 60, 44);
  G.rooms.forEach(m => { x.fillStyle = '#2e0304'; x.fillRect(m.x0, m.y0, m.x1 - m.x0, m.y1 - m.y0); });
  /* smoke, then heat, from the arrival time at each node */
  x.save(); x.beginPath(); x.rect(40, 30, 920, 640); x.clip();
  G.nodes.forEach((n, i) => {
    const t = f - sim.reach[i]; if (t < 0 || n.exit) return;
    const g = clamp(t / 150);
    if (n.room !== undefined) { const m = G.rooms[n.room]; x.save(); x.beginPath(); x.rect(m.x0, m.y0, m.x1 - m.x0, m.y1 - m.y0); x.clip(); x.fillStyle = '#ff5a2e'; x.globalAlpha = .92; x.beginPath(); x.arc(n.x, n.y, 150 * g, 0, 7); x.fill(); x.fillStyle = '#ffc58a'; x.beginPath(); x.arc(n.x, n.y, Math.max(0, 88 * g + 3 * Math.sin(f / 5) * g), 0, 7); x.fill(); x.restore(); }
  });
  /* corridors fill from whichever end the smoke reaches first */
  x.fillStyle = '#c93422';
  G.edges.forEach(([a, b, len]) => {
    const A = G.nodes[a], B = G.nodes[b]; if (A.room !== undefined || B.room !== undefined || A.exit || B.exit) return;
    for (const [i, p, q] of [[a, A, B], [b, B, A]]) {
      const run = Math.min(len, (f - sim.reach[i]) * .95); if (run <= 0) continue;
      const ex = p.x + (q.x - p.x) * run / len, ey = p.y + (q.y - p.y) * run / len, H = p.y === q.y;
      H ? x.fillRect(Math.min(p.x, ex), p.y - 30, Math.abs(ex - p.x) + .5, 60) : x.fillRect(p.x - 30, Math.min(p.y, ey), 60, Math.abs(ey - p.y) + .5);
    }
  });
  x.restore();
  /* walls */
  x.strokeStyle = '#ffd9c6'; x.lineWidth = 3.5 * Math.min(px, 1.6);
  G.rooms.forEach(m => { x.strokeRect(m.x0, m.y0, m.x1 - m.x0, m.y1 - m.y0); });
  x.beginPath(); [[40, 205, 40, 30], [40, 265, 40, 670], [960, 30, 960, 435], [960, 495, 960, 670]].forEach(([a, b, c, d]) => { x.moveTo(a, b); x.lineTo(c, d); }); x.stroke();
  G.rooms.forEach(m => m.doors.forEach(([dx, dy]) => { x.fillStyle = '#6d120f'; x.fillRect(dx - 19, dy - 5, 38, 10); }));
  /* live routes: thickness is how many people are planning to use that stretch */
  x.lineCap = 'round'; x.strokeStyle = '#fff';
  G.edges.forEach(([a, b], e) => { const l = sim.loads[f * E + e]; if (!l) return; const A = G.nodes[a], B = G.nodes[b]; x.globalAlpha = .55; x.lineWidth = Math.min(22, 4 + l * .8); x.beginPath(); x.moveTo(A.x, A.y); x.lineTo(B.x, B.y); x.stroke(); });
  x.globalAlpha = 1;
  const R = Math.max(6.5, 3.1 / s);
  x.fillStyle = '#fff'; x.strokeStyle = '#2e0304'; x.lineWidth = R * .4;
  for (let i = 0; i < PEOPLE; i++) { const k = (f * PEOPLE + i) * 2, X = sim.pos[k]; if (X < -50) continue; x.beginPath(); x.arc(X, sim.pos[k + 1], R, 0, 7); x.stroke(); x.fill(); }
  x.restore();
  x.fillStyle = '#ffe6d8'; x.font = `600 ${w < 520 ? 15 : 17}px Instrument,sans-serif`; x.textBaseline = 'top';
  x.textAlign = 'left'; x.fillText(f < 60 ? 'Quiet' : f < 90 ? 'Smoke detected' : sim.out[f] === PEOPLE ? 'Everyone is out' : 'Evacuating', ox + 40 * s, 6);
  x.textAlign = 'right'; x.fillText(s < .27 ? `${sim.out[f]}/${PEOPLE} out` : `${sim.out[f]} of ${PEOPLE} people out`, ox + 960 * s, 6);
});
const relight = i => { ignite(i); plan.draw(); };
$('#relight').onclick = () => relight([5, 3, 8, 1, 6, 10, 0, 9, 4, 2, 7][([5, 3, 8, 1, 6, 10, 0, 9, 4, 2, 7].indexOf(fireRoom) + 1) % 11]);
plan.c.onclick = e => { const b = plan.c.getBoundingClientRect(), [s, ox, oy] = planT(plan.w, plan.h), X = (e.clientX - b.left - ox) / s, Y = (e.clientY - b.top - oy) / s; const i = G.rooms.findIndex(m => X > m.x0 && X < m.x1 && Y > m.y0 && Y < m.y1); if (i >= 0) relight(i); };

/* ---------- Silver Screen: 4,000 dots, one per user, and a front row of 50 crew ---------- */
const seats = (() => { const r = rng(3), a = []; for (let i = 0; i < 40; i++) for (let j = 0; j < 100; j++) a.push([(j + .5) / 100 * 2 - 1, i / 39, r()]); return a; })();
let crowdP = 0, crewP = 0, spots = null;
const crowd = board('#crowd', (x, w, h) => {
  const H = h - barH(), small = w < 860, base = Math.max(1.1, w / 560);
  if (!spots || spots.w !== w || spots.h !== h) { /* seat positions only change with the screen size */
    const top = H * (small ? .43 : .31), deep = H * (small ? .43 : .53);
    const at = (u, v) => { const z = lerp(.62, 1.12, v ** 1.25); return [w / 2 + u * w * .56 * z, top + deep * (v ** 1.35) + (1 - u * u) * H * .085 * z, z * base]; };
    spots = { w, h, all: seats.map(([u, v, t]) => [...at(u, v), t]), crew: Array.from({ length: 50 }, (_, i) => at(((i + .5) / 50 * 2 - 1) * .8, 1.06)) };
  }
  x.fillStyle = '#8f9895'; x.beginPath();
  for (const [X, Y, z, t] of spots.all) {
    const g = clamp((crowdP * 1.12 - t) * 9); if (!g) continue; const R = z * g;
    if (R < 1.7) x.rect(X - R * .88, Y - R * .88, R * 1.76, R * 1.76); else { x.moveTo(X + R, Y); x.arc(X, Y, R, 0, 7); }
  }
  x.fill();
  if (crewP) { x.fillStyle = '#ff4d66'; x.beginPath(); spots.crew.forEach(([X, Y], i) => { const R = base * 1.9 * clamp(crewP * 3 - i / 25); if (R) { x.moveTo(X + R, Y); x.arc(X, Y, R, 0, 7); } }); x.fill(); }
});

/* ---------- Flight ---------- */
const seatX = n => n <= 4 ? 300 + n * 62 : 548 + (n - 4) * 41, seatY = { A: 70, B: 106, C: 174, D: 210 };
{
  const r = rng(21); let s = `<path d="M640 40L900-520H1010L900 40zM640 260L900 820H1010L900 260z" fill="#24489c"/><path d="M1480 60L1610-120H1670L1610 60zM1480 240L1610 420H1670L1610 240z" fill="#24489c"/>
  <path d="M40 150C70 60 190 22 330 22H1430C1540 22 1640 90 1690 150C1640 210 1540 278 1430 278H330C190 278 70 240 40 150z" fill="#eaf1ff"/><path d="M40 150C70 240 190 278 330 278H1430C1540 278 1640 210 1690 150C1600 215 1500 246 1400 246H330C210 246 90 215 40 150z" fill="#c3d3f3"/>
  <path d="M96 112Q130 84 168 74L176 104Q140 112 112 130zM96 188Q130 216 168 226L176 196Q140 188 112 170z" fill="#08205a"/><path d="M570 40V260" stroke="#9db7e8" stroke-width="5"/>`;
  for (let n = 1; n <= 24; n++) for (const c of 'ABCD') { const big = n <= 4, w = big ? 40 : 28, h = big ? 34 : 28, t = r() < .45 && n !== 14; s += `<rect id="s${n}${c}" x="${seatX(n) - w / 2}" y="${seatY[c] - h / 2}" width="${w}" height="${h}" rx="7" fill="${t ? '#aebfe4' : big ? '#1d4bb8' : '#3f78e6'}"/>`; }
  for (let n = 1; n <= 24; n++) s += `<text x="${seatX(n)}" y="145" text-anchor="middle" font-size="13" font-weight="600" fill="#08205a" font-family="Instrument,sans-serif">${n}</text>`;
  $('#plane').innerHTML = s;
  $('#sky').innerHTML = Array.from({ length: 26 }, () => `<i style="top:${36 + r() * 60}%;left:${r() * 170}%;width:${30 + r() * 170}px;opacity:${.25 + r() * .5}"></i>`).join('');
}
const planeEl = $('#plane'), W = { a: 0, b: 0, bTo: 0, px: 0 };
function wires() {
  const box = $('#air').getBoundingClientRect(), S = $('#s14C').getBoundingClientRect(), D = $('#s14D').getBoundingClientRect(), cx = box.width / 2;
  const pt = q => [q.left + q.width / 2 - box.left, q.top + q.height / 2 - box.top], a = pt(S), b = pt(D);
  const ay = $('#pa').offsetHeight, by = box.height - $('#pb').offsetHeight, to = [lerp(a[0], b[0], W.bTo), lerp(a[1], b[1], W.bTo)];
  const put = (id, d) => { $(id).setAttribute('d', d); $(id + '2').setAttribute('d', d); };
  put('#wa', W.a ? `M${cx - 60} ${ay}L${lerp(cx - 60, a[0], W.a)} ${lerp(ay, a[1], W.a)}` : 'M0 0');
  put('#wb', W.b ? `M${cx + 60} ${by}L${lerp(cx + 60, to[0], W.b)} ${lerp(by, to[1], W.b)}` : 'M0 0');
}
/* plane offset that puts row 14 in the middle of the view, plus px screen widths */
function placePlane() {
  const h = planeEl.clientHeight, w = h * 1700 / 300, v = $('#air').clientWidth;
  planeEl.style.width = w + 'px'; planeEl.style.transform = `translate(${v / 2 - seatX(14) / 1700 * w + W.px * (v / 2 + w * .62)}px,-50%)`;
  wires();
}

/* ---------- Internship: 560 sheets ---------- */
const sheets = (() => { const r = rng(9); return Array.from({ length: 560 }, (_, i) => ({ u: r(), v: r(), a: (r() - .5) * 2.6, d: r(), z: r(), l: r() })).sort((a, b) => a.z - b.z); })();
let pileP = 0, stamps = null;
const pile = board('#pile', (x, w, h) => {
  const cols = w / h > 1.1 ? 14 : 10, rows = 560 / cols, top = 26, cw = w / cols, ch = (h - top) / rows, S = Math.sqrt(w * h / 560), d = pile.d;
  if (!stamps || stamps.S !== S) { /* each kind of page is drawn once, then stamped */
    const pw = Math.ceil(S * 1.25 * d), ph = Math.ceil(S * 1.7 * d);
    stamps = { S, all: Array.from({ length: 10 }, (_, k) => {
      const c = document.createElement('canvas'), y = c.getContext('2d'); c.width = pw; c.height = ph;
      y.fillStyle = k < 5 ? '#f4f7ef' : '#dfe9df'; y.fillRect(0, 0, pw, ph); y.fillStyle = '#0b4a42'; y.fillRect(pw * .14, ph * .12, pw * .42, ph * .07);
      for (let j = 0; j < 6; j++) y.fillRect(pw * .14, ph * (.3 + j * .1), pw * (.5 + ((j * 7 + k) % 5) * .05), Math.max(1, ph * .025)); return c;
    }) };
  }
  const kinds = [[], [], []], bars = [], flying = [], m = Math.min(3, ch * .34); let n = 0;
  sheets.forEach((s, i) => {
    const c = i % cols, r = i / cols | 0, a = r / rows * .36 + s.d * .05, t = ease(seg(pileP, .16 + a, .3 + a)); if (pileP > .28 + a) n++;
    if (t < 1) { flying.push([s, i, c, r, t]); return; }
    const X = c * cw, Y = top + r * ch; kinds[c === 0 ? 0 : s.z > .5 ? 1 : 2].push([X, Y]); bars.push([X + cw * .14, Y + ch / 2 - m / 2, (cw - 2) * (.25 + s.l * .45)]);
  });
  ['#86e3c3', '#f4f7ef', '#dfe9df'].forEach((c, i) => { x.fillStyle = c; for (const [X, Y] of kinds[i]) x.fillRect(X + 1, Y + 1, cw - 2, ch - 2); }); x.fillStyle = '#0b4a42'; for (const [X, Y, l] of bars) x.fillRect(X, Y, l, m);
  for (const [s, i, c, r, t] of flying) {
    const sw = lerp(S * 1.25, cw - 2, t), sh = lerp(S * 1.7, ch - 2, t), px = w * (.5 + (s.u - .5) * .86), py = h * (.54 + (s.v - .5) * .8 * (.5 + .5 * Math.sin(Math.PI * s.u)));
    const X = lerp(px, c * cw + cw / 2, t), Y = lerp(py, top + r * ch + ch / 2, t) - Math.sin(Math.PI * t) * h * .1, q = s.a * (1 - t), co = Math.cos(q) * d, si = Math.sin(q) * d;
    x.setTransform(co, si, -si, co, X * d, Y * d);
    if (t < .55) x.drawImage(stamps.all[(s.z > .5 ? 0 : 5) + i % 5], -sw / 2, -sh / 2, sw, sh);
    else { x.fillStyle = s.z > .5 ? '#f4f7ef' : '#dfe9df'; x.fillRect(-sw / 2, -sh / 2, sw, sh); x.fillStyle = '#0b4a42'; x.fillRect(-sw * .36, -m / 2, sw * (.25 + s.l * .45) * (t - .55) / .45, m); }
  }
  x.setTransform(d, 0, 0, d, 0, 0); x.fillStyle = '#e2f6ee'; x.font = '600 17px Instrument,sans-serif'; x.textBaseline = 'top';
  if (n) x.fillText(`${n} of 560 read`, 0, 0);
}, 1.4);

/* ---------- CrypSwipe card, in two halves so it can be cut ---------- */
{
  const face = k => `<div class="${k}"><div class="face front ${k}"><strong>CrypSwipe</strong><svg viewBox="0 0 60 46"><rect width="60" height="46" rx="8" fill="#ffe3f1"/><path d="M0 15h20v16H0M60 15H40v16h20M20 0v46M40 0v46" fill="none" stroke="#360523" stroke-width="2.5"/></svg><span>Stake it, earn on it, spend it</span></div><div class="face back ${k}b"><p>Founded August 2025. Pitched to BGIIES, BITS Goa.</p></div></div>`;
  $('#card').innerHTML = face('ha') + face('hb');
  $$('#card>div').forEach(d => d.style.clipPath = 'none');
}

/* ---------- Deleted scenes: the photo viewer ---------- */
const shots = $$('#hang button'), view = $('#view'); let shot = 0, lenis = null;
if (!view.showModal) { view.showModal = () => view.setAttribute('open', ''); view.close = () => { view.removeAttribute('open'); view.dispatchEvent(new Event('close')); }; } /* older Safari */
view.addEventListener('close', () => lenis && lenis.start());
const show = i => {
  shot = (i + shots.length) % shots.length; const b = shots[shot], im = b.querySelector('.col');
  $('#big').src = im.getAttribute('src').replace('.jpg', '-l.jpg'); $('#big').alt = im.alt; $('#bigcap').textContent = b.querySelector('.cap').textContent;
};
shots.forEach((b, i) => b.addEventListener('click', () => { show(i); if (lenis) lenis.stop(); view.showModal(); }));
$('#prev').onclick = () => show(shot - 1); $('#next').onclick = () => show(shot + 1); $('#shut').onclick = () => view.close();
view.addEventListener('keydown', e => { const d = { ArrowLeft: -1, ArrowRight: 1 }[e.key]; if (d) { e.preventDefault(); show(shot + d); } });
view.addEventListener('click', e => { if (e.target === $('#big')) view.close(); });
for (const t of ['wheel', 'touchmove']) view.addEventListener(t, e => e.preventDefault(), { passive: false });

/* ---------- Copy email ---------- */
$('#copy').onclick = async e => {
  const b = e.currentTarget, t = $('#mail').textContent;
  try { await navigator.clipboard.writeText(t); b.textContent = 'Copied'; }
  catch { getSelection().selectAllChildren($('#mail')); b.textContent = 'Selected, press copy'; }
  setTimeout(() => b.textContent = 'Copy email', 2200);
};

/* ---------- Scroll ---------- */
const parts = $$('main>section');
function ready() { measure(); findBaseline(); buildName(); layName(); buildTitle(); titleJob.paint(); plan.draw(); pile.draw(); curtainUp(); }
/* Two frames later, so the busy start-up work is done and the curtains move smoothly. */
function curtainUp() { requestAnimationFrame(() => requestAnimationFrame(() => root.classList.remove('wait'))); }

if (!film) {
  fireP = .42; crowdP = crewP = 1; pileP = 1; W.a = W.b = W.bTo = 1;
  document.fonts.load('800 100px Anybody').catch(() => 0).then(() => { ready(); crowd.draw(); placePlane(); $('#s14C').setAttribute('fill', '#08205a'); });
  addEventListener('resize', () => { setName(); setTitle(); beam.draw(); placePlane(); });
} else {
  gsap.registerPlugin(ScrollTrigger); ScrollTrigger.config({ ignoreMobileResize: true });
  if (window.Lenis && !coarse) { /* turns a mouse wheel's steps into a glide; touch screens already glide */
    lenis = new Lenis({ autoRaf: false, lerp: .12 }); lenis.on('scroll', ScrollTrigger.update);
    gsap.ticker.add(t => lenis.raf(t * 1000)); gsap.ticker.lagSmoothing(0);
  }
  const V = () => innerHeight;
  /* A scene timeline runs 0 to 1. at = where the iris opens and closes (x%, y%). */
  const scene = (id, build, { open, close, tick } = {}) => {
    const el = $(id), st = el.querySelector('.stage'), k = 60 / (parseFloat(el.style.getPropertyValue('--len')) - 100);
    const at = (pt, i) => () => (typeof pt === 'function' ? pt() : pt)[i] + '%';
    const tl = gsap.timeline({ defaults: { ease: 'none' }, scrollTrigger: { trigger: el, start: 'top top', end: 'bottom bottom', scrub: coarse ? .35 : .2, invalidateOnRefresh: true } });
    /* While the iris is fully open the mask comes off, so nothing is clipped needlessly. */
    let full = null; tl.eventCallback('onUpdate', () => { const p = tl.progress(), f = p >= (open ? k : 0) && p <= (close ? 1 - k : 1); if (f !== full) st.classList.toggle('full', full = f); if (tick) tick(p); });
    gsap.set(st, { '--r': open ? 0 : 150, '--x': '50%', '--y': '50%' }); if (!open) st.classList.add('full');
    if (open) tl.fromTo(st, { '--r': 0, '--x': at(open, 0), '--y': at(open, 1) }, { '--r': 150, '--x': at(open, 0), '--y': at(open, 1), duration: k, ease: 'power2.in' }, 0);
    build(tl, k);
    if (close) tl.set(st, { '--x': at(close, 0), '--y': at(close, 1) }, 1 - k).fromTo(st, { '--r': 150 }, { '--r': 0, duration: k, ease: 'power2.out', immediateRender: false }, 1 - k);
    return tl;
  };
  const stepsAt = {};
  const steps = (tl, id, times) => { stepsAt[id.slice(1)] = times; const p = $$(`${id} .steps>*`); gsap.set(p.slice(1), { autoAlpha: 0, y: 18 }); times.forEach((t, i) => tl.to(p[i], { autoAlpha: 0, y: -18, duration: .022 }, t).to(p[i + 1], { autoAlpha: 1, y: 0, duration: .022 }, t + .022)); };
  const val = (tl, set, draw, a, b, from = 0, to = 1, e = 'none') => { const o = { v: from }; tl.to(o, { v: to, duration: b - a, ease: e, onUpdate() { set(o.v); draw(); } }, a); };

  const start = () => {
    ready();
    let scrollWave = .16, pointer = null;
    scene('#house', tl => {
      const s0 = { left: '50%', xPercent: -50 }; gsap.set('#screen', { ...s0, transform: 'none', x: 0 });
      tl.to('#screen', { top: 0, width: () => innerWidth, height: () => $('#house .stage').clientHeight - barH(), duration: .62, ease: 'power2.inOut', onUpdate() { setName(); beam.draw(); } }, .06)
        .to('.drape.l', { xPercent: -110, duration: .5, ease: 'power1.in' }, .06).to('.drape.r', { xPercent: 110, duration: .5, ease: 'power1.in' }, .06);
      $$('#rows svg').forEach((s, i) => tl.to(s, { yPercent: 130, scale: 1.5 + i * .35, duration: .4 - i * .06, ease: 'power2.in' }, .04));
      val(tl, v => scrollWave = v, setName, 0, .8, .16, .86);
      tl.fromTo('#cues', { autoAlpha: 1, y: 0 }, { autoAlpha: 0, y: 40, duration: .09, immediateRender: false }, .02);
    }, { close: [50, 45], tick() { wave = scrollWave; } });
    if (matchMedia('(hover:hover)').matches) screenEl.addEventListener('pointermove', e => { const b = screenEl.getBoundingClientRect(); gsap.to({ v: wave }, { v: (e.clientX - b.left) / b.width, duration: .5, ease: 'power2.out', overwrite: false, onUpdate() { if (pointer && pointer !== this) return this.kill(); pointer = this; wave = this.targets()[0].v; setName(); }, onStart() { pointer = this; } }); });
    let seen = true; const io = new IntersectionObserver(e => seen = e[0].isIntersecting); io.observe($('#house'));
    gsap.ticker.add((t, dt) => { if (seen && scrollY < V() * 1.1) { clock += Math.min(dt, 60) / 1000; beam.draw(); } });

    const say = $('#say'); const words = t => t.trim().split(/\s+/).map(w => `<span>${w}</span>`).join(' ');
    say.innerHTML = [...say.childNodes].map(n => n.nodeName === 'SMALL' ? `<small>${words(n.textContent)}</small>` : words(n.textContent)).join(' ');
    scene('#lead', (tl, k) => {
      gsap.set('#say span', { opacity: .22 });
      tl.fromTo('#say span', { opacity: .22 }, { opacity: 1, stagger: { amount: .24 }, duration: .05 }, k * .55)
        .fromTo('#lead figure', { rotate: -9, y: () => V() * .07 }, { rotate: 2, y: () => V() * -.025, duration: 1 }, 0).to({}, { duration: .01 }, .99);
    }, { open: () => isWide() ? [20, 45] : [28, 25], close: () => isWide() ? [20, 42] : [28, 22] });

    scene('#projects', (tl, k) => {
      val(tl, v => pWave = v, setTitle, 0, 1, -.1, 1.1);
      gsap.set('.plate li', { opacity: 0, y: 26 });
      tl.fromTo('.plate li', { opacity: 0, y: 26 }, { opacity: 1, y: 0, stagger: k * .16, duration: k * .3 }, k * .4);
    }, { open: [50, 40], close: [50, 40] });

    scene('#fire', (tl, k) => { val(tl, v => fireP = v, plan.draw, k * .5, .95); steps(tl, '#fire', [.27, .5, .78]); }, { open: () => isWide() ? [66, 47] : [50, 47], close: () => isWide() ? [66, 85] : [50, 60] });

    scene('#silver', (tl, k) => {
      const strip = $('#strip');
      tl.fromTo(strip, { x: () => innerWidth * .55 }, { x: () => -strip.scrollWidth - 20, duration: .68 }, .04);
      val(tl, v => crowdP = v, crowd.draw, .1, .76); val(tl, v => crewP = v, crowd.draw, .76, .86);
      tl.fromTo('#full', { autoAlpha: 0, scale: .82 }, { autoAlpha: 1, scale: 1, duration: .08, ease: 'power2.out' }, .71);
    }, { open: [50, 55], close: [50, 78] });

    scene('#flight', (tl, k) => {
      gsap.set('.pax span:not(:first-child)', { autoAlpha: 0 });
      const swap = (id, i, t) => tl.to(`${id} span:nth-child(${i})`, { autoAlpha: 0, duration: .01 }, t).to(`${id} span:nth-child(${i + 1})`, { autoAlpha: 1, duration: .01 }, t + .01);
      val(tl, v => W.px = v, placePlane, 0, .3, 1, 0, 'power2.out');
      tl.fromTo('#sky i', { x: 0 }, { x: () => -innerWidth * .8, duration: 1 }, 0)
        .fromTo('#pa', { autoAlpha: 0, y: -40 }, { autoAlpha: 1, y: 0, duration: .05 }, .26).fromTo('#pb', { autoAlpha: 0, y: 40 }, { autoAlpha: 1, y: 0, duration: .05 }, .26);
      val(tl, v => W.a = v, wires, .3, .36); val(tl, v => W.b = v, wires, .3, .36);
      swap('#pa', 1, .42); tl.to('#s14C', { attr: { fill: '#08205a' }, duration: .02 }, .5); swap('#pa', 2, .5);
      swap('#pb', 1, .58); val(tl, v => W.b = v, wires, .58, .61, 1, 0); tl.set(W, { bTo: 1 }, .625); val(tl, v => W.b = v, wires, .67, .71);
      swap('#pb', 2, .69); tl.to('#s14D', { attr: { fill: '#ff8d73' }, duration: .02 }, .71);
      steps(tl, '#flight', [.38, .56]);
    }, { open: [50, 62], close: () => isWide() ? [50, 62] : [50, 66] });

    scene('#intern', (tl, k) => { let still = null; val(tl, v => pileP = v, () => { const now = pileP < .16 ? 0 : pileP > .72 ? 1 : 2; if (now === 2 || now !== still) pile.draw(); still = now; }, k * .4, .9); steps(tl, '#intern', [.32, .66]); }, { open: () => isWide() ? [68, 50] : [50, 50], close: () => isWide() ? [68, 50] : [50, 50] });

    scene('#cryp', (tl, k) => {
      tl.fromTo('#card', { rotateY: -38, rotateX: 22, rotateZ: -8 }, { rotateY: 22, rotateX: 6, rotateZ: -4, duration: .34 }, 0)
        .to('#card', { rotateY: 180, rotateX: 0, rotateZ: 0, duration: .14, ease: 'power1.inOut' }, .34).to('#card', { rotateY: 360, rotateX: 4, duration: .13, ease: 'power1.inOut' }, .56)
        .to('#card>.ha', { x: '-9%', y: '6%', rotateZ: -9, duration: .12, ease: 'power2.out' }, .7).to('#card>.hb', { x: '9%', y: '-3%', rotateZ: 7, duration: .12, ease: 'power2.out' }, .7);
      steps(tl, '#cryp', [.36, .66]);
    }, { open: () => isWide() ? [68, 48] : [50, 46], close: () => isWide() ? [68, 48] : [50, 46] });

    scene('#cut', (tl, k) => {
      const hang = $('#hang'), items = $$('#hang li'), o = { x: 0 }, a = k * .5, b = 1 - k * 1.1; let mid = [], last = 0;
      const measure = () => { mid = items.map(l => l.offsetLeft + l.offsetWidth / 2); };
      const span = () => { measure(); return [innerWidth / 2 - mid[0], innerWidth / 2 - mid[mid.length - 1]]; };
      let loading = false; /* fetch photos a few screens before they slide in */
      const reds = items.map(l => l.querySelector('.red')), cols = items.map(l => l.querySelector('.col'));
      const swing = { v: 0 }, rest = gsap.delayedCall(.12, () => gsap.to(swing, { v: 0, duration: 1.6, ease: 'elastic.out(1,.3)', overwrite: true, onUpdate: sway }));
      const sway = () => hang.style.setProperty('--s', swing.v.toFixed(2));
      const draw = () => {
        const p = tl.progress(), W = innerWidth; hang.style.transform = `translate3d(${o.x}px,0,0)`;
        mid.forEach((m, i) => { const away = Math.abs(m + o.x - W / 2) > W * 1.1; if (away !== items[i].away) items[i].style.visibility = (items[i].away = away) ? 'hidden' : ''; if (loading && m + o.x < W * 3) reds[i].loading = cols[i].loading = 'eager'; const t = Math.min(1 - clamp((m + o.x - W * .55) / (W * .5)), i ? 1 : seg(p, k * .4, k)); if (away || items[i].t === t) return; items[i].t = t; reds[i].style.opacity = t > .95 ? 0 : seg(t, .1, .5); cols[i].style.opacity = seg(t, .45, .95); });
        const dx = o.x - last; last = o.x;
        if (Math.abs(dx) > .5) { gsap.to(swing, { v: clamp(dx * -.09, -6, 6), duration: .3, overwrite: true, onUpdate: sway }); rest.restart(true); }
      };
      tl.fromTo(o, { x: () => span()[0] }, { x: () => span()[1], duration: b - a, onUpdate: draw }, a);
      measure(); o.x = last = span()[0]; draw();
      ScrollTrigger.addEventListener('refresh', () => { measure(); draw(); });
      /* Tabbing to a print scrolls it to the middle. */
      items.forEach((l, i) => l.addEventListener('focusin', e => { if (!e.target.matches(':focus-visible')) return; const st = tl.scrollTrigger, f = a + (b - a) * (mid[i] - mid[0]) / (mid[mid.length - 1] - mid[0]); jump(st.start + (st.end - st.start) * f); }));
      const io = new IntersectionObserver(e => { if (e[0].isIntersecting) { loading = true; draw(); io.disconnect(); } }, { rootMargin: '250% 0px' }); io.observe($('#cut'));
    }, { open: [50, 52], close: [50, 52] });

    gsap.timeline({ defaults: { ease: 'none' }, scrollTrigger: { trigger: '#end', start: 'top 60%', end: 'bottom bottom', scrub: .5 } })
      .fromTo('#end .l', { xPercent: -100 }, { xPercent: 0, duration: .62, ease: 'power1.out' }, 0).fromTo('#end .r', { xPercent: 100 }, { xPercent: 0, duration: .62, ease: 'power1.out' }, 0)
      .fromTo('#spot', { opacity: 0 }, { opacity: 1, duration: .15 }, .55).fromTo('#bye', { autoAlpha: 0 }, { autoAlpha: 1, duration: .15 }, .62).to({}, { duration: .2 }, .8);

    chapters();
    addEventListener('resize', () => { setName(); setTitle(); beam.draw(); placePlane(); });
    ScrollTrigger.refresh();
    if (location.hash && $(location.hash)) go($(location.hash));
  };

  /* ---------- Scrub bar ---------- */
  const track = $('#track'), max = () => root.scrollHeight - innerHeight;
  const topOf = s => s.getBoundingClientRect().top + scrollY;
  const land = s => s.id === 'house' ? 0 : s.id === 'end' ? max() : topOf(s) + (s.classList.contains('scene') ? innerHeight * .62 : 0);
  const jump = top => lenis ? lenis.scrollTo(top, { immediate: true, force: true }) : scrollTo(0, top);
  const go = s => jump(land(s));
  /* One click plays the whole cut: the iris closes on the portrait, then opens on the photos. */
  const iris = $('#iris'); let cutting = false;
  iris.addEventListener('wheel', e => e.preventDefault(), { passive: false });
  const cutTo = (target, from) => {
    if (cutting) return; const resume = playing && !from; cutting = true; pause(); if (lenis) lenis.stop();
    const hole = { r: 0, x: 0, y: 0 }, paint = () => { iris.style.background = `radial-gradient(circle at ${hole.x}px ${hole.y}px, transparent ${Math.max(0, hole.r)}px, #000 ${Math.max(0, hole.r) + 1.5}px)`; };
    const far = () => Math.hypot(Math.max(hole.x, innerWidth - hole.x), Math.max(hole.y, innerHeight - hole.y)) + 4;
    const b = from ? from.getBoundingClientRect() : { left: 0, top: 0, width: innerWidth, height: innerHeight }; hole.x = b.left + b.width / 2; hole.y = b.top + b.height * .45; hole.r = far(); paint(); iris.hidden = false;
    const first = [...target.querySelectorAll('img')].slice(0, 8); first.forEach(i => i.loading = 'eager');
    const ready = Promise.race([Promise.all(first.map(i => i.decode ? i.decode().catch(() => 0) : 0)), new Promise(r => setTimeout(r, 1500))]);
    const face = Math.min(b.width, b.height) * .36;
    gsap.timeline({ onUpdate: paint, onComplete: () => ready.then(() => {
      if (lenis) lenis.start(); jump(land(target)); ScrollTrigger.update();
      ScrollTrigger.getAll().forEach(t => { const w = t.getTween && t.getTween(); if (w) w.progress(1); }); /* no catching up behind the black */
      hole.x = innerWidth / 2; hole.y = innerHeight * (isWide() ? .48 : .37); hole.r = 0; paint();
      target.tabIndex = -1; target.focus({ preventScroll: true });
      gsap.to(hole, { r: far(), duration: from ? 1.15 : .7, delay: from ? .15 : .03, ease: 'power2.in', onUpdate: paint, onComplete() { iris.hidden = true; cutting = false; if (resume) play(); } });
    }) }).to(hole, { r: from ? face : 0, duration: from ? .75 : .5, ease: 'power2.out' }).to(hole, { r: 0, duration: from ? .3 : .01, ease: 'power2.in' }, from ? '+=.18' : '>');
  };
  /* Autoplay: the film scrolls itself. It lingers where there is something to read, hurries through the cuts,
     and hands over as soon as the visitor scrolls, taps or presses a key. */
  const wordsIn = q => $$(q).reduce((n, e) => n + e.textContent.trim().split(/\s+/).length, 0), READ = 5.2, CRUISE = 1.05; /* words, and screens, per second */
  /* Beats: where a scene asks to be read, as [from, to, seconds] along its scroll. Longer text earns more seconds. */
  const beatsOf = s => {
    const id = s.id, k = innerHeight * .6 / (s.offsetHeight - innerHeight), out = [], add = (a, b, words, extra = .5) => out.push([a, b, words / READ + extra]);
    if (id === 'house') add(.5, .85, 0, 2);
    if (id === 'lead') add(k * .8, .8, wordsIn('#say,#say+p,#lead figcaption'));
    if (id === 'projects') add(k * .8, .82, wordsIn('.plate>p,.plate li a'));
    if (id === 'silver') {
      const strip = $('#strip'), W = innerWidth, far = W * .55 + strip.scrollWidth + 20;
      add(k * .8, .34, wordsIn('#silver h2,#silver .top .more>p'));
      $$('#strip li').forEach(li => { const p = .04 + .68 * (W * .55 + li.offsetLeft + li.offsetWidth / 2 - W / 2) / far, half = .68 * li.offsetWidth * .6 / far; out.push([p - half, p + half, li.textContent.trim().split(/\s+/).length / READ * .55]); });
      add(.77, 1 - k * .8, wordsIn('#full'));
    }
    if (id === 'cut') { const st = $$('#hang li'), mid = st.map(l => l.offsetLeft + l.offsetWidth / 2), a = k * .5, b = 1 - k * 1.1, at = i => a + (b - a) * (mid[i] - mid[0]) / (mid[mid.length - 1] - mid[0]);
      st.forEach((l, i) => { const p = at(i), half = (b - a) / st.length * .5; out.push([p - half, p + half, .45 + l.querySelector('.cap').textContent.trim().split(/\s+/).length / 9]); }); }
    if (stepsAt[id]) {
      const cuts = [k * .8, ...stepsAt[id], 1 - k * .8];
      $$(`#${id} .steps>*`).forEach((e, i) => add(cuts[i] + (i ? .03 : 0), cuts[i + 1], e.textContent.trim().split(/\s+/).length + (i ? 0 : wordsIn(`#${id} h2,#${id} .lede`)), id === 'flight' ? 1.5 : .5));
    }
    return out;
  };
  let beats = {}; const forget = () => beats = {}; ScrollTrigger.addEventListener('refresh', forget); addEventListener('resize', forget);
  let playing = false, py = 0, pv = 0, awake = null;
  const pace = y => { /* screens per second at this point: quick through the cuts, slow through the words */
    const s = parts.filter(q => topOf(q) <= y + 1).pop() || parts[0];
    if (!s.classList.contains('scene')) return s.id === 'credits' ? .2 : .42;
    const long = s.offsetHeight - innerHeight, p = (y - topOf(s)) / long; let slow = 1 / CRUISE;
    for (const [a, b, sec] of beats[s.id] ||= beatsOf(s)) { const u = (p - a) / (b - a); if (u <= 0 || u >= 1) continue; const e = Math.min(1, Math.min(u, 1 - u) * 4); slow += sec / ((b - a) * long / innerHeight * .75) * e * e * (3 - 2 * e); }
    return Math.max(.03, 1 / slow);
  };
  const label = () => { const t = playing ? 'Pause the film' : 'Play the film'; $('#auto').setAttribute('aria-label', t); $('#auto').title = t; root.classList.toggle('playing', playing); };
  function pause() { if (!playing) return; playing = false; label(); if (awake) { awake.release().catch(() => 0); awake = null; } }
  function play() {
    if (playing || cutting) return; if (scrollY >= max() - 4) jump(0);
    if (lenis) lenis.scrollTo(scrollY, { immediate: true, force: true }); py = scrollY; pv = 0; playing = true; label();
    if (navigator.wakeLock) navigator.wakeLock.request('screen').then(l => { if (playing) awake = l; else l.release(); }).catch(() => 0); /* keeps a phone from dimming */
  }
  gsap.ticker.add((t, dt) => {
    if (!playing) return; const step = Math.min(dt, 100) / 1000;
    const want = pace(py); pv += (want - pv) * Math.min(1, step * (want < pv ? 9 : 3)); py = Math.min(max(), py + pv * innerHeight * step); jump(py); if (py >= max()) pause();
  });
  /* The Next button and the arrow keys; if the film was playing, it carries on from there. */
  const here = () => Math.max(0, parts.filter(q => topOf(q) <= scrollY + 2).length - 1);
  const hop = n => { const t = parts[here() + n]; if (t) cutTo(t); };
  const ends = () => { const i = here(), n = parts[i + 1]; $('#skip').hidden = !n || (i === 0 && scrollY < innerHeight * .35); if (n) $('#skip').title = n.dataset.name; };
  $('#skip').onclick = () => hop(1); addEventListener('scroll', ends, { passive: true }); ends();
  $('#auto').onclick = () => playing ? pause() : play();
  addEventListener('wheel', pause, { passive: true });
  for (const ev of ['touchstart', 'pointerdown']) addEventListener(ev, e => { if (!e.target.closest('#keys,#skip')) pause(); }, { passive: true });
  addEventListener('keydown', e => {
    const n = { ArrowLeft: -1, ArrowRight: 1 }[e.key];
    if (n && !view.open && !view.hasAttribute('open') && !e.altKey && !e.metaKey && !e.ctrlKey) { e.preventDefault(); hop(n); return; }
    if (!playing || e.target.closest('#keys,#skip')) return; if (e.key === ' ') e.preventDefault(); if (!['Shift', 'Control', 'Alt', 'Meta'].includes(e.key)) pause();
  });

  /* The cue also works as a play button: it scrolls the opening for you, and stops if you take over. */
  $('#cue').onclick = e => {
    e.preventDefault(); const to = land($('#lead'));
    if (lenis) return lenis.scrollTo(to, { duration: 3.2, easing: t => t * t * (3 - 2 * t) });
    const o = { y: scrollY }, run = gsap.to(o, { y: to, duration: 3.2, ease: 'sine.inOut', onUpdate: () => scrollTo(0, o.y) });
    addEventListener('touchstart', () => run.kill(), { once: true, passive: true });
  };
  $$('.plate li a').forEach(a => a.addEventListener('click', e => { e.preventDefault(); cutTo($(a.hash), a); }));
  $('#photos').onclick = e => { e.preventDefault(); cutTo($('#cut'), $('#lead img')); };
  function chapters() {
    const links = parts.map(s => { const a = document.createElement('a'); a.href = '#' + s.id; a.textContent = a.title = s.dataset.name; a.draggable = false; track.append(a); return a; });
    let marks = [];
    const lay = () => { const m = max(); marks = parts.map(s => clamp(topOf(s) / m)); links.forEach((a, i) => { a.style.left = marks[i] * 100 + '%'; a.style.width = ((marks[i + 1] ?? 1) - marks[i]) * 100 + '%'; }); move(); };
    let cur = -1;
    const move = () => {
      const f = clamp(scrollY / max()), i = Math.max(0, marks.filter(m => f >= m - .0005).length - 1);
      $('#play').style.transform = `scaleX(${f})`; $('#head').style.transform = `translateX(${f * track.clientWidth}px)`;
      if (i !== cur) { cur = i; $('#now').textContent = parts[i].dataset.name; links.forEach((a, j) => { a.classList.toggle('on', j === i); j === i ? a.setAttribute('aria-current', 'true') : a.removeAttribute('aria-current'); }); }
    };
    ScrollTrigger.addEventListener('refresh', lay); addEventListener('scroll', move, { passive: true });
    let drag = false, moved = false, x0 = 0;
    const seek = e => { const b = track.getBoundingClientRect(); jump(clamp((e.clientX - b.left) / b.width) * max()); };
    track.addEventListener('pointerdown', e => { if (e.button) return; drag = true; moved = false; x0 = e.clientX; });
    addEventListener('pointermove', e => { if (drag && (moved || Math.abs(e.clientX - x0) > 4)) { moved = true; seek(e); } });
    for (const ev of ['pointerup', 'pointercancel']) addEventListener(ev, () => drag = false);
    /* A click on a scene jumps to it; a drag scrubs. */
    links.forEach((a, i) => a.addEventListener('click', e => { e.preventDefault(); if (moved) return; go(parts[i]); try { history.replaceState(null, '', a.hash); } catch {} }));
  }
  Promise.race([document.fonts.load('800 100px Anybody'), new Promise(r => setTimeout(r, 2500))]).catch(() => 0).then(start).then(() => { started = true; }).catch(e => { console.error(e); usePlain(); });
  document.fonts.ready.then(() => { plan.draw(); pile.draw(); });
}
if (!film) { /* plain links in the bar when motion is off */
  $('#track').innerHTML = ''; $('#track').style.cssText = 'display:flex;gap:18px;overflow-x:auto;align-items:center;cursor:auto;touch-action:auto';
  $('#now').remove(); parts.forEach(s => { const a = document.createElement('a'); a.href = '#' + s.id; a.textContent = s.dataset.name; a.style.cssText = 'position:static;height:auto;padding:12px 0;font-size:14px;overflow:visible'; $('#track').append(a); });
}
}
