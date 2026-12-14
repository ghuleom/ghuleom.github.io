// Scroll-driven effects, click reactions and small working features.
import { sky } from './state.js';

const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
const ease = (t) => 1 - Math.pow(1 - t, 3);
const smooth = (t) => t * t * (3 - 2 * t);
const finePointer = matchMedia('(hover: hover) and (pointer: fine)').matches;

/* ---------------- Toasts ---------------- */
export function toast(text) {
  const box = $('#toasts');
  const t = document.createElement('div');
  t.className = 'toast'; t.textContent = text;
  box.appendChild(t);
  setTimeout(() => t.remove(), 2700);
}

/* ---------------- Speech bubble ---------------- */
const LINES = {
  hero: ["Hi, I'm Om. Scroll down and I'll show you around.", 'Go on, drag the yo-yo.', 'Backend developer. Part-time skydiver.'],
  air: ['Wheee!', 'Is this production?', 'No parachute. Just REST.', 'Falling for clean APIs.', 'Still faster than a cold start.'],
  landed: ['Stuck the landing.', 'Thanks for dropping by. Say hi below.', 'Want to see that again? Press T.'],
};
const said = { hero: 0, air: 0, landed: 0 };
let bubbleUntil = 0;
function say(kind, text) {
  const b = $('#bubble');
  b.textContent = text || LINES[kind][said[kind]++ % LINES[kind].length];
  b.classList.add('on');
  bubbleUntil = performance.now() + 2600;
}

export function initInteract() {
  const H = () => innerHeight;
  const motion = () => sky.motion;

  /* ---------- Hero tip wording for touch screens ---------- */
  if (!finePointer) $('.hero-tip').textContent = 'Tip: tap me, or drag the yo-yo.';

  /* ---------- Hero letters ---------- */
  $$('.hero-name > span').forEach((word) => {
    word.innerHTML = [...word.textContent].map((c) => `<span class="ch">${c}</span>`).join('');
  });
  $$('.hero-name .ch').forEach((ch) => {
    const bounce = () => { ch.classList.remove('boing'); void ch.offsetWidth; ch.classList.add('boing'); };
    ch.addEventListener('click', bounce);
    if (finePointer) ch.addEventListener('pointerenter', bounce);
    ch.addEventListener('animationend', (e) => { if (e.animationName === 'boing') ch.classList.remove('boing'); });
  });
  const words = $$('.hero-name > span');
  const chair = () => $('#hero-svg .chair');

  /* ---------- Altimeter + progress ---------- */
  const alt = $('#altimeter');
  const altNum = $('#alt-num');
  const bar = $('.progress');
  const jumps = $$('[data-jump]', alt);
  const ids = ['about', 'work', 'experience', 'contact'];
  function placeMarkers() {
    const max = Math.max(1, document.documentElement.scrollHeight - H());
    jumps.forEach((b) => {
      const el = document.getElementById(b.dataset.jump);
      const at = clamp((el.getBoundingClientRect().top + scrollY - H() * 0.3) / max);
      b.style.setProperty('--at', at.toFixed(3));
    });
  }
  jumps.forEach((b) => b.addEventListener('click', () => {
    document.getElementById(b.dataset.jump).scrollIntoView({ behavior: motion() ? 'smooth' : 'auto' });
  }));
  addEventListener('resize', placeMarkers);
  new ResizeObserver(placeMarkers).observe(document.body);

  /* ---------- Sky: dusk tint, footer moon, stars ---------- */
  const skyBack = $('.sky-back');
  const descent = $('.descent');
  const footer = $('#contact');
  const moon = $('#moon');
  const stars = $('.footer .stars');

  /* ---------- About: chips, sketches ---------- */
  const chips = $$('.chip');
  const chipLis = chips.map((c) => c.parentElement);
  const seeds = chipLis.map((_, i) => ({ dx: ((i * 73) % 140) - 70, dy: 60 + ((i * 41) % 90), r: ((i * 29) % 30) - 15 }));
  chips.forEach((chip) => chip.addEventListener('click', () => {
    chips.forEach((c) => c.classList.remove('same', 'show'));
    chip.classList.remove('spin'); void chip.offsetWidth; chip.classList.add('spin', 'show');
    const same = chips.filter((c) => c.dataset.cat === chip.dataset.cat && c !== chip);
    same.forEach((c) => c.classList.add('same'));
    clearTimeout(chip._t);
    chip._t = setTimeout(() => { chip.classList.remove('show'); same.forEach((c) => c.classList.remove('same')); }, 2000);
  }));
  $$('.sketch').forEach((sk) => sk.addEventListener('click', () => {
    sk.classList.remove('wiggle'); void sk.offsetWidth; sk.classList.add('wiggle');
    const phrase = sk.dataset.cue.split(/\s+/);
    const ws = $$('#statement .w');
    for (let i = 0; i <= ws.length - phrase.length; i++) {
      if (phrase.every((p, k) => ws[i + k].textContent.replace(/[.,]/g, '') === p)) {
        phrase.forEach((_, k) => ws[i + k].classList.add('hl'));
        setTimeout(() => phrase.forEach((_, k) => ws[i + k].classList.remove('hl')), 2200);
        break;
      }
    }
  }));

  /* ---------- Work: filters, fly-in, tilt ---------- */
  const cards = $$('.postcards li');
  const filterBtns = $$('[data-filter]');
  filterBtns.forEach((btn) => btn.addEventListener('click', () => {
    const f = btn.dataset.filter;
    filterBtns.forEach((b) => b.setAttribute('aria-pressed', String(b === btn)));
    let n = 0;
    cards.forEach((li) => {
      const hit = f === 'all' || li.querySelector('.postcard').dataset.tags.split(' ').includes(f);
      li.classList.toggle('dim', !hit);
      if (hit) n++;
    });
    $('#filter-status').textContent = f === 'all' ? '' : `${n} of ${cards.length} projects`;
  }));
  if (finePointer) {
    $$('.postcard').forEach((card) => {
      const paper = $('.paper', card);
      card.addEventListener('pointermove', (e) => {
        if (!motion()) return;
        const r = card.getBoundingClientRect();
        const x = (e.clientX - r.left) / r.width, y = (e.clientY - r.top) / r.height;
        paper.style.transform = `rotateY(${((x - 0.5) * 16).toFixed(1)}deg) rotateX(${((0.5 - y) * 12).toFixed(1)}deg)`;
        paper.style.setProperty('--gx', `${(x * 100).toFixed(0)}%`);
        paper.style.setProperty('--gy', `${(y * 100).toFixed(0)}%`);
        paper.style.setProperty('--glare', '1');
      });
      card.addEventListener('pointerleave', () => { paper.style.transform = ''; paper.style.setProperty('--glare', '0'); });
    });
  }

  /* ---------- Journey: click a stop to fly there ---------- */
  $$('.stop').forEach((stop) => {
    const go = () => {
      const d = $('.dot', stop).getBoundingClientRect();
      scrollTo({ top: d.top + scrollY - H() * 0.55, behavior: motion() ? 'smooth' : 'auto' });
    };
    $('.dot', stop).addEventListener('click', go);
    $('.stop-card', stop).addEventListener('click', go);
  });

  /* ---------- Clouds pop, night sky shooting stars ---------- */
  let pops = 0;
  const interactive = 'a, button, input, textarea, select, label, summary, dialog, .postcard, .chip, .stop-card, canvas, .moon';
  function popCloud(cloud, x, y) {
    cloud.classList.add('popped');
    if (motion()) {
      for (let i = 0; i < 7; i++) {
        const c = document.createElement('i');
        c.className = 'cloudlet';
        const a = (i / 7) * Math.PI * 2 + Math.random() * 0.5;
        c.style.cssText = `left:${x}px;top:${y}px;--dx:${Math.cos(a) * (60 + Math.random() * 60)}px;--dy:${Math.sin(a) * (40 + Math.random() * 50)}px;width:${16 + Math.random() * 18}px;height:${16 + Math.random() * 18}px`;
        document.body.appendChild(c);
        setTimeout(() => c.remove(), 950);
      }
    }
    pops++;
    if (pops === 1) toast('Cloud popped. They grow back.');
    else if (pops % 5 === 0) toast(`${pops} clouds popped.`);
    setTimeout(() => { cloud.classList.remove('popped'); }, 6000);
  }
  function shootingStar(x, y) {
    const box = $('#shoots');
    const r = box.getBoundingClientRect();
    const s = document.createElement('i');
    s.className = 'shoot';
    s.style.cssText = `left:${x - r.left}px;top:${y - r.top}px;--a:${-20 - Math.random() * 20}deg`;
    box.appendChild(s);
    setTimeout(() => s.remove(), 1100);
  }
  document.addEventListener('click', (e) => {
    if (e.target.closest(interactive)) return;
    const stack = document.elementsFromPoint(e.clientX, e.clientY);
    const cloud = stack.find((el) => el.matches('.clouds-near span, .clouds-hero span') && !el.classList.contains('popped'));
    if (cloud) { popCloud(cloud, e.clientX, e.clientY); return; }
    if (footer.contains(e.target) || stack.some((el) => el.classList?.contains('night'))) {
      if (motion()) shootingStar(e.clientX, e.clientY); else toast('Make a wish.');
    }
  });
  moon.addEventListener('click', (e) => {
    toast('Good night from Pune.');
    if (motion()) [0, 180, 360].forEach((t, i) => setTimeout(() => shootingStar(e.clientX - 120 - i * 60, e.clientY + 30 + i * 30), t));
  });

  /* ---------- Character: click to wave or flip ---------- */
  const hit = $('#char-hit');
  const bubble = $('#bubble');
  const react = () => {
    const now = performance.now();
    if (!motion()) { const r = $('#hero-svg').getBoundingClientRect(); say('hero'); bubble.style.left = `${r.left + r.width / 2}px`; bubble.style.top = `${r.top + 10}px`; return; }
    if (sky.inHero || sky.landed) { sky.waveAt = now; say(sky.landed ? 'landed' : 'hero'); }
    else { sky.flipAt = now; say('air'); }
  };
  hit.addEventListener('click', react);
  $('#hero-svg').addEventListener('click', () => { if (!motion()) react(); });
  setTimeout(() => { if (scrollY < 40 && motion()) { sky.waveAt = performance.now(); say('hero'); } }, 1600);

  /* ---------- Contact form ---------- */
  const form = $('#note');
  const nameIn = $('#note-name'), msgIn = $('#note-msg'), err = $('#note-error');
  const compose = () => {
    const topic = form.querySelector('input[name="topic"]:checked').value;
    const name = nameIn.value.trim();
    const subject = `${topic}${name ? ` from ${name}` : ''}`;
    const body = `${msgIn.value.trim()}\n\n${name}`;
    return { subject, body };
  };
  const validate = () => {
    const bad = [];
    nameIn.setAttribute('aria-invalid', String(!nameIn.value.trim()));
    msgIn.setAttribute('aria-invalid', String(!msgIn.value.trim()));
    if (!nameIn.value.trim()) bad.push('your name');
    if (!msgIn.value.trim()) bad.push('a message');
    err.textContent = bad.length ? `Add ${bad.join(' and ')} first.` : '';
    if (bad.length) (nameIn.value.trim() ? msgIn : nameIn).focus();
    return !bad.length;
  };
  form.addEventListener('submit', (e) => {
    e.preventDefault();
    if (!validate()) return;
    const { subject, body } = compose();
    location.href = `mailto:om.gghulework@gmail.com?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
    toast('Opening your email app. If nothing opens, use Copy message.');
  });
  $('#note-copy').addEventListener('click', async () => {
    if (!validate()) return;
    const { subject, body } = compose();
    try { await navigator.clipboard.writeText(`To: om.gghulework@gmail.com\nSubject: ${subject}\n\n${body}`); toast('Message copied. Paste it into any email.'); }
    catch { toast('Copy is blocked here. Select the text instead.'); }
  });
  [nameIn, msgIn].forEach((el) => el.addEventListener('input', () => { if (el.getAttribute('aria-invalid') === 'true' && el.value.trim()) { el.setAttribute('aria-invalid', 'false'); err.textContent = ''; } }));

  /* ---------- Keyboard shortcuts ---------- */
  const keys = $('#keys');
  $('#keys-open').addEventListener('click', () => keys.showModal());
  $('#keys-close').addEventListener('click', () => keys.close());
  keys.addEventListener('click', (e) => { if (e.target === keys) keys.close(); });
  const order = ['top', 'about', 'work', 'experience', 'contact'];
  const go = (dir) => {
    const tops = order.map((id) => document.getElementById(id).getBoundingClientRect().top);
    let cur = 0;
    tops.forEach((t, i) => { if (t <= H() * 0.35) cur = i; });
    const next = clamp(cur + dir, 0, order.length - 1);
    document.getElementById(order[next]).scrollIntoView({ behavior: motion() ? 'smooth' : 'auto' });
  };
  addEventListener('keydown', (e) => {
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    if (e.target.closest('input, textarea, select, [contenteditable]') || document.querySelector('dialog[open]')) return;
    const k = e.key.toLowerCase();
    if (k === 'j') go(1);
    else if (k === 'k') go(-1);
    else if (k === 't') { scrollTo({ top: 0, behavior: motion() ? 'smooth' : 'auto' }); }
    else if (k === 'h') react();
    else if (k === 'y') { sky.pluck(); toast('Yo-yo thrown.'); }
    else if (k === 'c') $('#copy-mail').click();
    else if (k === 'g') { $('#contact').scrollIntoView({ behavior: motion() ? 'smooth' : 'auto' }); $('#game-toggle').click(); }
    else if (e.key === '?') keys.showModal();
    else return;
    e.preventDefault();
  });

  /* ---------- Per-frame: scroll effects, hit area, bubble ---------- */
  let lastY = -1;
  function tick(now) {
    requestAnimationFrame(tick);
    if (document.hidden) return;
    const y = scrollY, h = H();
    const max = Math.max(1, document.documentElement.scrollHeight - h);

    // Character hit area + bubble follow the character.
    if (motion() && sky.ready) {
      const gaming = document.documentElement.classList.contains('gaming') && innerWidth < 760;
      const visible = !gaming && sky.torso[1] > -50 && sky.torso[1] < h + 50;
      hit.hidden = !visible;
      if (visible) {
        const w = Math.max(44, sky.size * 0.36), ht = Math.max(56, sky.size * 0.62);
        hit.style.width = `${w}px`; hit.style.height = `${ht}px`;
        hit.style.transform = `translate(${(sky.torso[0] - w / 2).toFixed(1)}px, ${(sky.torso[1] - ht * 0.6).toFixed(1)}px)`;
      }
      if (bubble.classList.contains('on')) {
        bubble.style.left = `${clamp(sky.head[0], 120, innerWidth - 120).toFixed(1)}px`;
        bubble.style.top = `${Math.max(70, sky.head[1]).toFixed(1)}px`;
      }
    } else hit.hidden = true;
    if (bubble.classList.contains('on') && now > bubbleUntil) bubble.classList.remove('on');

    if (y === lastY) return;
    lastY = y;
    const p = y / max;

    // Progress + altimeter
    bar.style.setProperty('--p', p.toFixed(4));
    alt.style.setProperty('--p', p.toFixed(4));
    altNum.textContent = (Math.round((1 - p) * 12000 / 50) * 50).toLocaleString('en-US');
    const fTop = footer.getBoundingClientRect().top;
    alt.classList.toggle('night', fTop < h * 0.5);
    let current = null;
    ids.forEach((id) => { if (document.getElementById(id).getBoundingClientRect().top < h * 0.45) current = id; });
    jumps.forEach((b) => b.setAttribute('aria-current', String(b.dataset.jump === current)));

    if (!motion()) {
      chipLis.forEach((li) => { li.style.transform = ''; li.style.opacity = ''; });
      cards.forEach((li) => { li.style.transform = ''; });
      return;
    }

    // Hero: name splits apart, chair rolls away
    const hp = clamp(y / h);
    if (words.length === 2) {
      words[0].style.translate = `${(-hp * 14).toFixed(2)}vw 0`;
      words[1].style.translate = `${(hp * 14).toFixed(2)}vw 0`;
      $('.hero-name').style.opacity = (1 - hp * 0.85).toFixed(3);
    }
    const ch = chair();
    if (ch) {
      const cp = ease(clamp((y - 40) / (h * 0.8)));
      ch.setAttribute('transform', `translate(${(-cp * 170).toFixed(1)} 0) rotate(${(-cp * 4).toFixed(1)} 0 ${Math.round(cp * 100)})`);
    }

    // Sky goes from day to golden hour through the descent
    const dr = descent.getBoundingClientRect();
    const dp = clamp((h - dr.top) / (dr.height + h));
    skyBack.style.setProperty('--dusk', (smooth(clamp((dp - 0.45) / 0.5)) * 0.7).toFixed(3));

    // Footer: moon rises, stars come out
    const fp = clamp((h - fTop) / h);
    moon.style.setProperty('--moon', `${((1 - ease(fp)) * 160).toFixed(1)}px`);
    stars.style.setProperty('--stars', (0.15 + fp * 0.85).toFixed(3));

    // About: skill tags drift into place
    const tk = $('.toolkit').getBoundingClientRect();
    const kp = ease(clamp((h * 0.98 - tk.top) / (h * 0.42)));
    chipLis.forEach((li, i) => {
      const s = seeds[i], k = 1 - clamp(kp * 1.2 - i * 0.015);
      li.style.transform = `translate(${(s.dx * k).toFixed(1)}px, ${(s.dy * k).toFixed(1)}px) rotate(${(s.r * k).toFixed(1)}deg)`;
      li.style.opacity = (1 - k).toFixed(3);
    });

    // Work: postcards fly in from the sky and settle
    cards.forEach((li, i) => {
      const r = li.getBoundingClientRect();
      const k = 1 - ease(clamp((h * 1.02 - r.top) / (h * 0.5)));
      li.style.transform = `translateY(${(k * 200).toFixed(1)}px) rotate(${(k * (i - 1) * 18).toFixed(2)}deg)`;
    });
  }
  placeMarkers();
  requestAnimationFrame(tick);
}
