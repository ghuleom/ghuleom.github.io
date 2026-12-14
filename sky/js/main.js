import { Rig, POSES, blendPose, smooth, chairMarkup, toWorld } from './rig.js';
import { initGame } from './game.js';
import { sky } from './state.js';
import { initInteract } from './interact.js';

const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
const mix = (a, b, t) => a + (b - a) * t;
const NS = 'http://www.w3.org/2000/svg';
const reduceMQ = matchMedia('(prefers-reduced-motion: reduce)');
let motion = !reduceMQ.matches;

/* ---------------- Hero: chair (+ static figure when motion is off) ---------------- */
const heroSvg = $('#hero-svg');
const SEATED_FLOOR = Rig.footBottom(POSES.seated);
const VB = { x: -150, y: -215, w: 300, h: SEATED_FLOOR + 6 + 215 };
heroSvg.setAttribute('viewBox', `${VB.x} ${VB.y} ${VB.w} ${VB.h}`);
heroSvg.innerHTML = chairMarkup(SEATED_FLOOR);

function drawStaticFigures() {
  // Seated in the hero, with a hanging yo-yo
  const g = document.createElementNS(NS, 'g');
  g.setAttribute('class', 'static-figure');
  heroSvg.appendChild(g);
  const r = new Rig(g);
  r.set(POSES.seated); r.setRoot(0, 0, 0, 1);
  const [hx, hy] = Rig.handL(POSES.seated);
  g.insertAdjacentHTML('beforeend', `<line x1="${hx}" y1="${hy}" x2="${hx}" y2="${hy + 46}" stroke="#20232b" stroke-width="1.2"/>
    <circle cx="${hx}" cy="${hy + 52}" r="7" fill="#f2b84b" stroke="#121214" stroke-width="1.6"/>`);
  // Landed in the footer
  const ls = $('#landing-svg');
  const lg = document.createElementNS(NS, 'g');
  lg.setAttribute('class', 'static-figure');
  ls.appendChild(lg);
  const lr = new Rig(lg);
  lr.set(POSES.landing);
  const place = () => {
    const box = ls.getBoundingClientRect();
    const gr = $('#ground').getBoundingClientRect();
    const sc = Math.min(0.62, box.height / 330);
    lr.setRoot(gr.left - box.left, gr.top - box.top - Rig.footBottom(POSES.landing) * sc, 0, sc);
  };
  place();
  addEventListener('resize', place);
}
function clearStaticFigures() { $$('.static-figure').forEach((n) => n.remove()); }

/* ---------------- Falling character ---------------- */
const layer = $('#fall-layer');
const rig = new Rig($('#fall-rig'));
const wind = $('#wind');
const yoyo = $('#yoyo');
const yoyoString = $('#yoyo-string');
const yoyoHit = $('#yoyo-hit');
const footer = $('#contact');
const sections = { about: $('#about'), work: $('#work'), exp: $('#experience') };

let L = null; // layout snapshot
let cur = scrollY, prevTarget = scrollY, vel = 0, clock = 0, lastNow = 0;
let landedAt = 0, wasLanded = false;

function measure() {
  const H = innerHeight, W = document.documentElement.clientWidth;
  const sy = scrollY;
  const hr = heroSvg.getBoundingClientRect();
  const ppu = hr.height / VB.h;
  const px = hr.left + (0 - VB.x) * ppu;
  const py = hr.top + sy + (0 - VB.y) * ppu;
  const top = (el) => el.getBoundingClientRect().top + sy;
  const bottom = (el) => el.getBoundingClientRect().bottom + sy;
  const mobile = W < 700;
  const airH = mobile ? Math.min(124, H * 0.2) : Math.min(260, H * 0.34);
  const air = airH / 380;
  const g = $('#ground').getBoundingClientRect();
  const ground = { x: g.left + g.width / 2, y: g.top + sy };
  const maxScroll = Math.max(1, document.documentElement.scrollHeight - H);
  const landScale = mobile ? Math.min(0.46, (H * 0.26) / 330) : Math.min(0.62, (H * 0.34) / 330);
  const foot = Rig.footBottom(POSES.landing);
  const impact = Math.max(400, maxScroll - 24);
  const approachS = impact - Math.min(320, H * 0.45);
  const xr = (f) => W * f;

  const beats = [];
  const add = (s, x, y, sc, rot, pose) => {
    const prev = beats.length ? beats[beats.length - 1].s : -1;
    beats.push({ s: Math.max(prev + 1, s), x, y, sc, rot, pose });
  };
  add(0, px, py, ppu, 0, 'seated');
  add(70, px, py - 96, ppu, 0, 'seated');
  add(210, px + W * 0.05, Math.max(H * 0.42, py - 260), ppu * 0.8, -8, 'release');
  const aboutS = top(sections.about) - H * 0.4;
  add(aboutS, xr(mobile ? 0.84 : 0.8), H * (mobile ? 0.62 : 0.64), air * 1.2, -14, 'glide');
  const workS = top(sections.work) - H * 0.2;
  add(workS, xr(mobile ? 0.86 : 0.9), H * (mobile ? 0.3 : 0.26), air * 1.05, 12, 'tumble');
  const expS = top(sections.exp) - H * 0.15;
  add(mix(workS, expS, 0.55), xr(mobile ? 0.88 : 0.91), H * (mobile ? 0.3 : 0.2), air * 0.9, -6, 'brace');
  add(expS, xr(mobile ? 0.88 : 0.93), H * 0.5, air * 0.85, -10, 'glide');
  add(Math.min(bottom(sections.exp) - H * 0.6, approachS - 120), xr(mobile ? 0.86 : 0.93), H * 0.42, air * 0.9, 350, 'tumble');
  add(approachS, ground.x + 24, Math.min(H * 0.4, ground.y - approachS - foot * landScale - Math.min(220, H * 0.3)), landScale, 360, 'brace');

  L = { H, W, mobile, ppu, beats, ground, landScale, foot, impact, approachS: beats[beats.length - 1].s };
  cur = sy; prevTarget = sy;
  resetYoyo = true;
}

// Cubic Hermite through the beats (shared tangents), per channel.
function sample(beats, s) {
  if (s <= beats[0].s) return { ...beats[0], i: 0, t: 0 };
  const last = beats.length - 1;
  if (s >= beats[last].s) return { ...beats[last], i: last, t: 0 };
  let i = 0;
  while (beats[i + 1].s <= s) i++;
  const b0 = beats[i - 1] || beats[i], b1 = beats[i], b2 = beats[i + 1], b3 = beats[i + 2] || beats[i + 1];
  const len = b2.s - b1.s;
  const t = (s - b1.s) / len;
  const h = (k) => {
    const m1 = (b2[k] - b0[k]) / Math.max(1, b2.s - b0.s) * len;
    const m2 = (b3[k] - b1[k]) / Math.max(1, b3.s - b1.s) * len;
    const t2 = t * t, t3 = t2 * t;
    return (2 * t3 - 3 * t2 + 1) * b1[k] + (t3 - 2 * t2 + t) * m1 + (-2 * t3 + 3 * t2) * b2[k] + (t3 - t2) * m2;
  };
  return { x: h('x'), y: h('y'), sc: h('sc'), rot: h('rot'), i, t };
}

/* ---------------- Yo-yo physics (screen space, Verlet) ---------------- */
let resetYoyo = true;
const yo = { x: 0, y: 0, px: 0, py: 0, len: 0, spin: 0 };
let drag = null;

yoyoHit.addEventListener('pointerdown', (e) => {
  if (e.button !== 0) return;
  drag = { id: e.pointerId, x: e.clientX, y: e.clientY };
  yoyoHit.setPointerCapture(e.pointerId);
  e.preventDefault();
});
yoyoHit.addEventListener('pointermove', (e) => { if (drag && e.pointerId === drag.id) { drag.x = e.clientX; drag.y = e.clientY; } });
const endDrag = (e) => { if (drag && e.pointerId === drag.id) drag = null; };
yoyoHit.addEventListener('pointerup', endDrag);
yoyoHit.addEventListener('pointercancel', endDrag);
yoyoHit.addEventListener('lostpointercapture', endDrag);
const pluck = () => { yo.len *= 2.2; yo.py = yo.y - 26; yo.px = yo.x + 6; };
sky.pluck = pluck;
yoyoHit.addEventListener('click', (e) => {
  if (e.detail !== 0) return; // keyboard activation: throw it down
  pluck();
});

function stepYoyo(hand, rest, dt, airborne, v) {
  if (resetYoyo) { Object.assign(yo, { x: hand[0], y: hand[1] + rest, px: hand[0], py: hand[1] + rest, len: rest }); resetYoyo = false; }
  const maxLen = rest * 3;
  if (drag) {
    let dx = drag.x - hand[0], dy = drag.y - hand[1];
    const d = Math.hypot(dx, dy) || 1;
    if (d > maxLen) { dx *= maxLen / d; dy *= maxLen / d; }
    yo.px = yo.x; yo.py = yo.y;
    yo.x = hand[0] + dx; yo.y = hand[1] + dy;
    yo.len = Math.max(rest, Math.min(d, maxLen));
  } else {
    const damp = 0.985;
    const vx = (yo.x - yo.px) * damp, vy = (yo.y - yo.py) * damp;
    yo.px = yo.x; yo.py = yo.y;
    const g = 0.55 * dt * dt;
    const lift = airborne * (0.45 + Math.abs(v) * 1.1) * dt * dt;
    yo.x += vx + Math.sin(clock * 2.3) * airborne * 0.25;
    yo.y += vy + g - lift;
    yo.len += (rest - yo.len) * (1 - Math.pow(0.9, dt)); // rewind
    yo.len = Math.min(yo.len, maxLen);
  }
  const dx = yo.x - hand[0], dy = yo.y - hand[1];
  const d = Math.hypot(dx, dy);
  if (d > yo.len) { yo.x = hand[0] + dx / d * yo.len; yo.y = hand[1] + dy / d * yo.len; }
  yo.spin += (Math.hypot(yo.x - yo.px, yo.y - yo.py) * 6 + 2) * dt;
}

/* ---------------- Frame ---------------- */
const route = setupRoute();
const sweep = setupSweep();

function frame(now) {
  requestAnimationFrame(frame);
  if (document.hidden) { lastNow = 0; return; }
  const dt = lastNow ? clamp((now - lastNow) / 16.67, 0.5, 3) : 1;
  lastNow = now;
  clock += dt / 60;
  const target = scrollY;

  route.update(target);
  sweep.update();
  if (!motion || !L) return;

  vel = mix(vel, clamp((target - prevTarget) / (30 * dt), -1, 1), 0.2);
  prevTarget = target;
  cur = target < 110 ? target : cur + (target - cur) * (1 - Math.pow(0.82, dt));
  const s = cur;
  const { H, W, beats, ground, landScale, foot, impact, approachS } = L;

  let x, y, sc, rot, pose, approach = 0;
  if (s < approachS) {
    const p = sample(beats, s);
    ({ x, y, sc, rot } = p);
    const a = beats[p.i], b = beats[Math.min(p.i + 1, beats.length - 1)];
    pose = blendPose(POSES[a.pose], POSES[b.pose], smooth(clamp((p.t - 0.2) / 0.55)));
  } else {
    const a = beats[beats.length - 1];
    const u = clamp((s - approachS) / Math.max(1, impact - approachS));
    approach = smooth(u);
    const groundY = ground.y - s - foot * landScale;
    x = mix(a.x, ground.x, u); y = mix(a.y, groundY, u * u); sc = landScale; rot = 360;
    pose = blendPose(POSES.brace, POSES.landing, smooth(clamp((u - 0.6) / 0.4)));
  }

  const landed = s >= impact - 1 && target >= impact - 1;
  if (landed && !wasLanded) { landedAt = now; footer.classList.remove('landed'); void footer.offsetWidth; footer.classList.add('landed'); }
  if (!landed && wasLanded) footer.classList.remove('landed');
  wasLanded = landed;

  const air = smooth(clamp((s - 60) / 220)) * (1 - approach) * (landed ? 0 : 1);

  // Procedural life: flailing limbs, bob and tilt while airborne.
  const k = air * (0.55 + Math.abs(vel) * 0.9);
  const live = { ...pose };
  live.aL += Math.sin(clock * 3.1) * 9 * k + vel * 22 * air;
  live.aR += Math.sin(clock * 2.7 + 1) * 9 * k + vel * 18 * air;
  live.eL += Math.sin(clock * 4.2 + 2) * 12 * k;
  live.eR += Math.sin(clock * 3.6 + 0.4) * 12 * k;
  live.hL += Math.sin(clock * 2.2 + 0.5) * 6 * k;
  live.hR += Math.sin(clock * 2.5 + 2.1) * 6 * k;
  live.kL += Math.sin(clock * 3.3) * 9 * k;
  live.kR += Math.sin(clock * 3.0 + 1.3) * 9 * k;
  live.neck += Math.sin(clock * 1.7) * 4 * air;
  live.spine += vel * 6 * air;
  rot += Math.sin(clock * 0.9) * 3 * air - vel * 10 * air;
  y += Math.sin(clock * 1.3) * 6 * air + vel * Math.min(60, H * 0.08) * air;

  // Click reactions: a wave (seated or landed) and a flip (in the air).
  const waveT = (now - sky.waveAt) / 1800;
  if (waveT >= 0 && waveT < 1) {
    const w = Math.sin(Math.PI * Math.min(1, waveT * 1.4)) ** 0.6;
    live.aR = mix(live.aR, 158, w);
    live.eR = mix(live.eR, -20 + Math.sin(clock * 16) * 28, w);
    if (w > 0.3) live.mouth = 'grin';
    live.brow = mix(live.brow, -2, w);
  }
  const flipT = (now - sky.flipAt) / 760;
  if (flipT >= 0 && flipT < 1) {
    rot += 360 * smooth(flipT);
    live.kL -= 50 * Math.sin(Math.PI * flipT); live.kR -= 50 * Math.sin(Math.PI * flipT);
    live.hL += 30 * Math.sin(Math.PI * flipT); live.hR += 30 * Math.sin(Math.PI * flipT);
    live.mouth = 'open';
  }

  // Keep the airborne figure on screen.
  if (air > 0) {
    const half = 150 * sc, upper = 210 * sc, lower = 190 * sc;
    x = mix(x, clamp(x, half + 8, W - half - 8), air);
    y = mix(y, clamp(y, upper + 70, H - lower - 8), air);
  }

  // Landing squash, driven by time since touchdown.
  let sx = sc, sy = sc;
  if (landed) {
    const r = clamp((now - landedAt) / 520);
    const q = Math.sin(r * Math.PI) * (1 - r);
    sx = sc * (1 + 0.12 * q); sy = sc * (1 - 0.14 * q);
    y = ground.y - target - foot * sy;
    x = ground.x;
  }

  rig.set(live, air * (0.6 + Math.abs(vel) * 0.4));
  rig.setRoot(x, y, rot, sx, sy);
  const root = { x, y, rot, sx, sy };
  sky.head = toWorld(root, [0, -232]);
  sky.torso = toWorld(root, [0, -70]);
  sky.size = 380 * sc; sky.air = air; sky.inHero = target < 120; sky.landed = landed; sky.ready = true;

  // Wind streaks
  const gust = air * (0.2 + Math.abs(vel) * 0.8);
  wind.setAttribute('opacity', gust.toFixed(2));
  wind.setAttribute('transform', `translate(${x.toFixed(1)} ${(y - 40 * sc).toFixed(1)}) rotate(${(rot * 0.2).toFixed(1)}) scale(${sc.toFixed(3)})`);

  // Yo-yo
  const hand = toWorld(root, Rig.handL(live));
  const rest = 50 * sc;
  stepYoyo(hand, rest, dt, air, vel);
  yoyoString.setAttribute('x1', hand[0].toFixed(1)); yoyoString.setAttribute('y1', hand[1].toFixed(1));
  yoyoString.setAttribute('x2', yo.x.toFixed(1)); yoyoString.setAttribute('y2', yo.y.toFixed(1));
  const ys = clamp(sc * 1.1, 0.55, 1.4);
  yoyo.setAttribute('transform', `translate(${yo.x.toFixed(1)} ${yo.y.toFixed(1)}) rotate(${(yo.spin * 20 % 360).toFixed(1)}) scale(${ys.toFixed(2)})`);
  const playable = (target < 120 || landed) && yo.y > -30 && yo.y < H + 30;
  yoyoHit.hidden = !playable;
  if (playable) yoyoHit.style.transform = `translate(${yo.x.toFixed(1)}px, ${yo.y.toFixed(1)}px)`;
}

/* ---------------- About: statement sweep ---------------- */
function setupSweep() {
  const st = $('#statement');
  const text = st.textContent.trim();
  st.setAttribute('aria-label', text);
  const words = text.split(/\s+/);
  st.innerHTML = words.map((w, i) => `<span class="w" aria-hidden="true" data-i="${i}">${w}</span>`).join(' ');
  const spans = $$('.w', st);
  const flat = words.join(' ');
  const cues = $$('.sketch').map((el) => {
    const phrase = el.dataset.cue;
    const at = flat.indexOf(phrase);
    const idx = at < 0 ? words.length : flat.slice(0, at).split(/\s+/).filter(Boolean).length + phrase.split(/\s+/).length - 1;
    return { el, idx };
  });
  let lastN = -1;
  const set = (n) => {
    if (n === lastN) return; lastN = n;
    spans.forEach((sp, i) => { sp.classList.toggle('lit', i < n - 2); sp.classList.toggle('edge', i >= n - 2 && i < n); });
    cues.forEach((c) => c.el.classList.toggle('on', n > c.idx));
  };
  return {
    update() {
      if (!motion) { set(words.length + 3); return; }
      const r = st.getBoundingClientRect();
      const p = clamp((innerHeight * 0.82 - r.top) / (r.height + innerHeight * 0.3));
      set(Math.round(p * (words.length + 3)));
    },
  };
}

/* ---------------- Journey: flight route ---------------- */
function setupRoute() {
  const box = $('#route');
  const svg = $('.route-svg', box);
  const track = $('.route-track', box);
  const trace = $('.route-trace', box);
  const plane = $('.plane', box);
  const stops = $$('.stop', box);
  let total = 1, marks = [], lastP = -1, ready = false;

  function build() {
    const b = box.getBoundingClientRect();
    const pts = stops.map((s) => { const d = $('.dot', s).getBoundingClientRect(); return [d.left + d.width / 2 - b.left, d.top + d.height / 2 - b.top]; });
    if (!pts.length) return;
    const start = [pts[0][0] + (b.width > 700 ? 90 : 0), -40];
    const end = [pts[pts.length - 1][0] + (b.width > 700 ? -80 : 0), b.height + 30];
    const all = [start, ...pts, end];
    let d = `M${start[0]} ${start[1]}`;
    for (let i = 1; i < all.length; i++) {
      const [x0, y0] = all[i - 1], [x1, y1] = all[i];
      const dy = (y1 - y0) * 0.5;
      d += ` C${x0} ${y0 + dy} ${x1} ${y1 - dy} ${x1} ${y1}`;
    }
    svg.setAttribute('viewBox', `0 0 ${b.width} ${b.height}`);
    track.setAttribute('d', d); trace.setAttribute('d', d);
    total = trace.getTotalLength();
    // Fraction of the route at each stop
    marks = pts.map(([px, py]) => {
      let best = 0, bd = Infinity;
      for (let l = 0; l <= total; l += 6) { const q = trace.getPointAtLength(l); const dd = (q.x - px) ** 2 + (q.y - py) ** 2; if (dd < bd) { bd = dd; best = l; } }
      return best / total;
    });
    ready = true; lastP = -1;
  }

  return {
    build,
    update() {
      if (!ready) return;
      if (!motion) { stops.forEach((s) => s.classList.add('reached')); trace.style.strokeDasharray = ''; return; }
      const b = box.getBoundingClientRect();
      const p = clamp((innerHeight * 0.55 - b.top) / b.height);
      if (Math.abs(p - lastP) < 0.0005) return;
      lastP = p;
      const len = p * total;
      // The trace is dotted, so draw it as dots up to `len`, then one long gap.
      trace.style.strokeDasharray = dashUpTo(len);
      box.classList.toggle('flying', p > 0.001 && p < 0.999);
      const q = trace.getPointAtLength(len);
      const q2 = trace.getPointAtLength(Math.min(total, len + 4));
      const ang = Math.atan2(q2.y - q.y, q2.x - q.x) * 180 / Math.PI;
      plane.style.transform = `translate(${q.x}px, ${q.y}px) rotate(${ang}deg)`;
      stops.forEach((s, i) => s.classList.toggle('reached', p >= marks[i] - 0.01));
    },
  };
}
// A dotted line (2 on, 9 off) drawn only up to `len`.
function dashUpTo(len) {
  const n = Math.floor(len / 11);
  const rest = len - n * 11;
  return `${'2 9 '.repeat(n)}${Math.min(2, rest).toFixed(2)} 100000`;
}

/* ---------------- Headings reveal + nav state ---------------- */
const revealIO = new IntersectionObserver((es) => es.forEach((e) => { if (e.isIntersecting) { e.target.classList.add('seen'); revealIO.unobserve(e.target); } }), { rootMargin: '0px 0px -8% 0px' });
$$('.reveal').forEach((el) => revealIO.observe(el));
const navLinks = $$('.nav a[href^="#"]:not(.nav-home)');
const navIO = new IntersectionObserver((es) => es.forEach((e) => {
  if (!e.isIntersecting) return;
  navLinks.forEach((a) => a.setAttribute('aria-current', String(a.getAttribute('href') === '#' + e.target.id)));
}), { rootMargin: '-45% 0px -50% 0px' });
['about', 'work', 'experience', 'contact'].forEach((id) => navIO.observe(document.getElementById(id)));

/* ---------------- Postcards + dialog ---------------- */
const PROJECTS = {
  mediflow: {
    cat: 'Industry-mentored project', title: 'Mediflow',
    desc: 'A healthcare inventory platform for tracking stock, planning around expiry dates, monitoring compliance and managing suppliers. Built as a team, with Dr. Reddy\'s as industry mentor.',
    role: 'Built the KPI dashboards and visualizations, and worked on the backend, authentication, reporting and workflow management.',
    tech: ['KPI dashboards', 'Authentication', 'Reporting', 'Workflows'],
    links: [{ label: 'View code on GitHub', href: 'https://github.com/ghuleom/Mediflow' }],
  },
  signalcv: {
    cat: 'AI resume analyzer', title: 'SignalCV',
    desc: 'Analyzes a resume against a job description. It parses the PDF, extracts keywords, computes an ATS score and returns structured suggestions for improvement.',
    role: 'Implemented PDF parsing, keyword extraction, ATS scoring and improvement suggestions, and built the REST APIs that return the feedback.',
    tech: ['Local LLM (Ollama)', 'REST APIs', 'PDF parsing'],
    links: [{ label: 'View code on GitHub', href: 'https://github.com/ghuleom/signalcv-resume-analyzer' }],
  },
  vitaaura: {
    cat: 'AI wellness platform', title: 'VitaAura',
    desc: 'A team-built wellness platform focused on personalized assistance and workflow automation, with dashboard-based insights.',
    role: 'Worked on the API- and dashboard-based features that turn wellness data into insights.',
    tech: ['APIs', 'Dashboards', 'Insights'],
    links: [{ label: 'View code on GitHub', href: 'https://github.com/ghuleom/vitaaura' }],
  },
};
const dialog = $('#project-dialog');
let trigger = null, flight = null;
const flipFrom = (card) => {
  const a = dialog.getBoundingClientRect(), b = ($('.paper', card) || card).getBoundingClientRect();
  return `translate(${b.left + b.width / 2 - (a.left + a.width / 2)}px, ${b.top + b.height / 2 - (a.top + a.height / 2)}px) scale(${Math.min(b.width / a.width, b.height / a.height)})`;
};
function fillDialog(card) {
  const p = PROJECTS[card.dataset.project];
  trigger = card;
  $('#pd-cat').textContent = p.cat; $('#pd-title').textContent = p.title;
  $('#pd-desc').textContent = p.desc; $('#pd-role').textContent = p.role;
  $('#pd-tech').innerHTML = ''; p.tech.forEach((t) => { const li = document.createElement('li'); li.textContent = t; $('#pd-tech').appendChild(li); });
  $('#pd-links').innerHTML = ''; p.links.forEach((l) => { const a = document.createElement('a'); a.href = l.href; a.rel = 'noopener'; a.target = '_blank'; a.textContent = l.label; $('#pd-links').appendChild(a); });
  $('#pd-pic').innerHTML = $('.pic', card).innerHTML;
}
$$('.postcard').forEach((card) => card.addEventListener('click', () => {
  fillDialog(card);
  dialog.showModal();
  if (motion) flight = dialog.animate([{ transform: flipFrom(card), opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 440, easing: 'cubic-bezier(.2,.75,.2,1)' });
}));
// Previous / next project inside the open dialog (skips cards hidden by the filter).
function stepProject(dir) {
  const cards = $$('.postcard').filter((c) => !c.closest('li').classList.contains('dim'));
  if (!trigger || cards.length < 2) return;
  const next = cards[(cards.indexOf(trigger) + dir + cards.length) % cards.length];
  const pd = $('.pd');
  if (!motion) { fillDialog(next); return; }
  pd.classList.add('swap');
  setTimeout(() => { fillDialog(next); pd.classList.remove('swap'); }, 200);
}
$('#pd-prev').addEventListener('click', () => stepProject(-1));
$('#pd-next').addEventListener('click', () => stepProject(1));
dialog.addEventListener('keydown', (e) => {
  if (e.key === 'ArrowRight') { e.preventDefault(); stepProject(1); }
  if (e.key === 'ArrowLeft') { e.preventDefault(); stepProject(-1); }
});
function closeDialog() {
  if (!dialog.open || dialog.dataset.closing) return;
  if (!motion || !trigger) { dialog.close(); return; }
  dialog.dataset.closing = '1';
  flight?.cancel();
  flight = dialog.animate([{ transform: 'none', opacity: 1 }, { transform: flipFrom(trigger), opacity: 0 }], { duration: 280, easing: 'cubic-bezier(.4,0,.6,1)', fill: 'forwards' });
  flight.onfinish = () => dialog.close();
}
dialog.addEventListener('close', () => { flight?.cancel(); delete dialog.dataset.closing; trigger?.focus({ preventScroll: true }); });
dialog.addEventListener('cancel', (e) => { e.preventDefault(); closeDialog(); });
dialog.addEventListener('click', (e) => {
  if (e.target !== dialog) return;
  const r = dialog.getBoundingClientRect();
  if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) closeDialog();
});
$('#pd-close').addEventListener('click', closeDialog);

/* ---------------- Contact ---------------- */
$('#copy-mail').addEventListener('click', async () => {
  const msg = $('#copy-status');
  try { await navigator.clipboard.writeText('om.gghulework@gmail.com'); msg.textContent = 'Email copied.'; }
  catch { msg.textContent = 'Copy is blocked here. Select the address to copy it.'; }
  setTimeout(() => { msg.textContent = ''; }, 2600);
});
$('#to-top').addEventListener('click', (e) => {
  e.preventDefault();
  scrollTo({ top: 0, behavior: motion ? 'smooth' : 'auto' });
  $('#top').setAttribute('tabindex', '-1'); $('#top').focus({ preventScroll: true });
});
initGame();
initInteract();

/* ---------------- Parallax clouds ---------------- */
const parallax = $$('[data-parallax]');
addEventListener('scroll', () => {
  if (!motion) return;
  const d = $('.descent').getBoundingClientRect().top;
  parallax.forEach((el) => { el.style.transform = `translate3d(0, ${(d * +el.dataset.parallax).toFixed(1)}px, 0)`; });
}, { passive: true });

/* ---------------- Boot ---------------- */
function applyMotion() {
  motion = !reduceMQ.matches;
  sky.motion = motion;
  document.documentElement.classList.toggle('motion', motion);
  clearStaticFigures();
  if (!motion) { drawStaticFigures(); yoyoHit.hidden = true; }
  relayout();
}
let relayoutQueued = false;
function relayout() {
  if (relayoutQueued) return;
  relayoutQueued = true;
  requestAnimationFrame(() => { relayoutQueued = false; route.build(); if (motion) measure(); });
}
reduceMQ.addEventListener('change', applyMotion);
addEventListener('resize', relayout);
new ResizeObserver(relayout).observe(document.body);
document.fonts?.ready.then(relayout);
applyMotion();
requestAnimationFrame(frame);
