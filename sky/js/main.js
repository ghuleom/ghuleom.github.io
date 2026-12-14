import { SPRITES, BODY_PX, preloadSprites } from './sprites.js?v=20261215d';
import { initGame } from './game.js?v=20261215d';
import { sky } from './state.js?v=20261215d';
import { initInteract } from './interact.js?v=20261215d';

const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
const mix = (a, b, t) => a + (b - a) * t;
const smooth = (t) => t * t * (3 - 2 * t);
const NS = 'http://www.w3.org/2000/svg';
const reduceMQ = matchMedia('(prefers-reduced-motion: reduce)');
let motion = !reduceMQ.matches;

/* ---------------- Static figure in the footer (reduced motion) ---------------- */
const seat = $('#seat');
const landingImg = $('#landing-img');
function placeStatic() {
  if (motion) return;
  const box = $('#landing').getBoundingClientRect();
  const g = $('#ground').getBoundingClientRect();
  const sp = SPRITES.landing;
  const h = Math.min(260, box.height * 0.95);
  const k = h / sp.h;
  landingImg.style.height = `${h}px`;
  landingImg.style.left = `${g.left - box.left - sp.pelvis[0] * k}px`;
  landingImg.style.top = `${g.top - box.top - sp.foot * k}px`;
}

/* ---------------- Falling character (image sprites) ---------------- */
const rigGroup = $('#fall-rig');
// One <image> per pose, created up front, so switching poses never waits on an image swap.
const poseImgs = {};
for (const [name, sp] of Object.entries(SPRITES)) {
  const im = document.createElementNS(NS, 'image');
  im.setAttribute('preserveAspectRatio', 'none');
  im.setAttribute('href', sp.src);
  im.setAttribute('width', sp.w); im.setAttribute('height', sp.h);
  im.setAttribute('opacity', '0');
  rigGroup.appendChild(im);
  poseImgs[name] = im;
}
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
  const sr = seat.getBoundingClientRect();
  const S = SPRITES.seated;
  const ppx = sr.height / S.h;
  const px = sr.left + S.pelvis[0] * ppx;
  const py = sr.top + sy + S.pelvis[1] * ppx;
  const top = (el) => el.getBoundingClientRect().top + sy;
  const bottom = (el) => el.getBoundingClientRect().bottom + sy;
  const mobile = W < 700;
  const airH = mobile ? Math.min(160, H * 0.25) : Math.min(310, H * 0.38);
  const air = airH / BODY_PX;
  const g = $('#ground').getBoundingClientRect();
  const ground = { x: g.left + g.width / 2, y: g.top + sy };
  const maxScroll = Math.max(1, document.documentElement.scrollHeight - H);
  const landH = mobile ? Math.min(170, H * 0.24) : Math.min(290, H * 0.36);
  const landScale = landH / SPRITES.landing.h;
  const footOff = (SPRITES.landing.foot - SPRITES.landing.pelvis[1]) * landScale;
  const impact = Math.max(400, maxScroll - 24);
  const approachS = impact - Math.min(320, H * 0.45);
  const xr = (f) => W * f;

  const beats = [];
  const add = (s, x, y, sc, rot, pose, fade = [0.35, 0.65]) => {
    const prev = beats.length ? beats[beats.length - 1].s : -1;
    beats.push({ s: Math.max(prev + 1, s), x, y, sc, rot, pose, fade });
  };
  // Seated: locked to the chair while the page starts moving, then a quick swap to lift-off.
  add(0, px, py, ppx, 0, 'seated');
  add(60, px, py - 60, ppx, 0, 'seated', [0, 0.22]);
  add(230, px + W * 0.05, Math.max(H * 0.45, py - 300), ppx * 0.78, -6, 'release');
  const aboutS = top(sections.about) - H * 0.4;
  add(aboutS, xr(mobile ? 0.82 : 0.8), H * (mobile ? 0.6 : 0.62), air * 1.15, -12, 'glide');
  const workS = top(sections.work) - H * 0.2;
  add(workS, xr(mobile ? 0.84 : 0.88), H * (mobile ? 0.32 : 0.3), air, 10, 'tumble');
  const expS = top(sections.exp) - H * 0.15;
  add(mix(workS, expS, 0.55), xr(mobile ? 0.86 : 0.9), H * (mobile ? 0.3 : 0.24), air * 0.9, -5, 'brace');
  add(expS, xr(mobile ? 0.86 : 0.91), H * 0.5, air * 0.85, -8, 'glide');
  add(Math.min(bottom(sections.exp) - H * 0.6, approachS - 120), xr(mobile ? 0.84 : 0.9), H * 0.42, air * 0.9, 350, 'tumble');
  add(approachS, ground.x + 24, Math.min(H * 0.4, ground.y - approachS - footOff - Math.min(220, H * 0.3)), landScale, 360, 'brace');

  L = { H, W, mobile, beats, ground, landScale, footOff, impact, approachS: beats[beats.length - 1].s };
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

// Screen position of a point given in a sprite's pixels.
function toScreen(sp, pt, x, y, rot, sx, sy) {
  const dx = (pt[0] - sp.pelvis[0]) * sx, dy = (pt[1] - sp.pelvis[1]) * sy;
  const r = rot * Math.PI / 180, c = Math.cos(r), s = Math.sin(r);
  return [x + dx * c - dy * s, y + dx * s + dy * c];
}
function draw(weights, x, y, rot, sx, sy) {
  for (const [name, im] of Object.entries(poseImgs)) {
    const a = weights[name] || 0;
    if (a <= 0.001) { if (im.getAttribute('opacity') !== '0') im.setAttribute('opacity', '0'); continue; }
    const sp = SPRITES[name];
    im.setAttribute('transform', `translate(${x.toFixed(2)} ${y.toFixed(2)}) rotate(${rot.toFixed(2)}) scale(${sx.toFixed(4)} ${sy.toFixed(4)}) translate(${-sp.pelvis[0]} ${-sp.pelvis[1]})`);
    im.setAttribute('opacity', a.toFixed(3));
  }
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
  const { H, W, beats, ground, landScale, footOff, impact, approachS } = L;

  let x, y, sc, rot, poseA, poseB, mixB = 0, approach = 0;
  if (s < approachS) {
    const p = sample(beats, s);
    ({ x, y, sc, rot } = p);
    const a = beats[p.i], b = beats[Math.min(p.i + 1, beats.length - 1)];
    poseA = a.pose; poseB = b.pose;
    mixB = smooth(clamp((p.t - a.fade[0]) / (a.fade[1] - a.fade[0])));
  } else {
    const a = beats[beats.length - 1];
    const u = clamp((s - approachS) / Math.max(1, impact - approachS));
    approach = smooth(u);
    const groundY = ground.y - s - footOff;
    x = mix(a.x, ground.x, u); y = mix(a.y, groundY, u * u); sc = landScale; rot = 360;
    poseA = 'brace'; poseB = 'landing'; mixB = smooth(clamp((u - 0.75) / 0.25));
  }

  const landed = s >= impact - 1 && target >= impact - 1;
  if (landed && !wasLanded) { landedAt = now; footer.classList.remove('landed'); void footer.offsetWidth; footer.classList.add('landed'); }
  if (!landed && wasLanded) footer.classList.remove('landed');
  wasLanded = landed;

  const air = smooth(clamp((s - 60) / 220)) * (1 - approach) * (landed ? 0 : 1);

  // Life while airborne: sway, bob, lean into the scroll direction.
  rot += (Math.sin(clock * 1.1) * 4 + Math.sin(clock * 2.9) * 1.5) * air - vel * 12 * air;
  y += Math.sin(clock * 1.3) * 7 * air + vel * Math.min(60, H * 0.08) * air;
  let sx = sc * (1 - Math.abs(vel) * 0.03 * air), sy = sc * (1 + Math.abs(vel) * 0.05 * air);

  // Click reactions: a jump with arms out (seated or landed) and a flip (in the air).
  const jumpT = (now - sky.waveAt) / 1300;
  if (jumpT >= 0 && jumpT < 1) {
    const j = Math.sin(Math.PI * jumpT);
    const k = smooth(clamp(j * 1.8));
    poseA = mixB < 0.5 ? poseA : poseB; poseB = 'glide'; mixB = k;
    y -= j * 0.09 * BODY_PX * sc;
  }
  const flipT = (now - sky.flipAt) / 760;
  if (flipT >= 0 && flipT < 1) rot += 360 * smooth(flipT);

  // Keep the airborne figure on screen.
  const dom = SPRITES[mixB < 0.5 ? poseA : poseB];
  if (air > 0) {
    // Bounding box of the rotated sprite around its pelvis
    const r = rot * Math.PI / 180, c = Math.cos(r), sn = Math.sin(r);
    let minX = 0, maxX = 0, minY = 0, maxY = 0;
    for (const [cx, cy] of [[0, 0], [dom.w, 0], [0, dom.h], [dom.w, dom.h]]) {
      const dx = (cx - dom.pelvis[0]) * sx, dy = (cy - dom.pelvis[1]) * sy;
      const X = dx * c - dy * sn, Y = dx * sn + dy * c;
      minX = Math.min(minX, X); maxX = Math.max(maxX, X); minY = Math.min(minY, Y); maxY = Math.max(maxY, Y);
    }
    x = mix(x, clamp(x, -minX * 0.88 + 6, W - maxX * 0.88 - 6), air);
    y = mix(y, clamp(y, -minY * 0.9 + 56, H - maxY * 0.9 - 6), air);
  }

  // Landing squash, driven by time since touchdown.
  if (landed) {
    const r = clamp((now - landedAt) / 520);
    const q = Math.sin(r * Math.PI) * (1 - r);
    sx = sc * (1 + 0.08 * q); sy = sc * (1 - 0.1 * q);
    const lift = (jumpT >= 0 && jumpT < 1) ? Math.sin(Math.PI * jumpT) * 0.09 * BODY_PX * sc : 0;
    y = ground.y - target - (SPRITES.landing.foot - SPRITES.landing.pelvis[1]) * sy - lift;
    x = ground.x;
  }

  const weights = {};
  weights[poseA] = (weights[poseA] || 0) + (1 - mixB);
  weights[poseB] = (weights[poseB] || 0) + mixB;
  draw(weights, x, y, rot, sx, sy);

  const spA = SPRITES[poseA], spB = SPRITES[poseB];
  const lerpPt = (k) => { const a = toScreen(spA, spA[k], x, y, rot, sx, sy), b = toScreen(spB, spB[k], x, y, rot, sx, sy); return [mix(a[0], b[0], mixB), mix(a[1], b[1], mixB)]; };
  const head = lerpPt('head');
  sky.head = [head[0], head[1] - 14];
  sky.torso = toScreen(dom, [dom.pelvis[0], dom.pelvis[1] - 230], x, y, rot, sx, sy);
  sky.size = BODY_PX * sc; sky.air = air; sky.inHero = target < 120; sky.landed = landed; sky.ready = true;

  // Wind streaks
  const ws = sc * BODY_PX / 380;
  const gust = air * (0.2 + Math.abs(vel) * 0.8);
  wind.setAttribute('opacity', gust.toFixed(2));
  wind.setAttribute('transform', `translate(${x.toFixed(1)} ${(y - 120 * sc).toFixed(1)}) rotate(${(rot * 0.2).toFixed(1)}) scale(${ws.toFixed(3)})`);

  // Yo-yo, hanging from the current pose's hand
  const hand = lerpPt('hand');
  const rest = 120 * sc;
  stepYoyo(hand, rest, dt, air, vel);
  yoyoString.setAttribute('x1', hand[0].toFixed(1)); yoyoString.setAttribute('y1', hand[1].toFixed(1));
  yoyoString.setAttribute('x2', yo.x.toFixed(1)); yoyoString.setAttribute('y2', yo.y.toFixed(1));
  const ys = clamp(sc * 2.3, 0.55, 1.5);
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
  if (!motion) { yoyoHit.hidden = true; placeStatic(); }
  relayout();
}
let relayoutQueued = false;
function relayout() {
  if (relayoutQueued) return;
  relayoutQueued = true;
  requestAnimationFrame(() => { relayoutQueued = false; route.build(); if (motion) measure(); else placeStatic(); });
}
reduceMQ.addEventListener('change', applyMotion);
addEventListener('resize', relayout);
new ResizeObserver(relayout).observe(document.body);
document.fonts?.ready.then(relayout);
applyMotion();
preloadSprites().then(relayout);
seat.querySelectorAll('img').forEach((im) => im.addEventListener('load', relayout));
requestAnimationFrame(frame);
