import { makeGraph, graphSVG } from './graph.js';

const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
const finePointer = matchMedia('(hover: hover) and (pointer: fine)').matches;
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];

/* ---------- Hero network: SVG first, WebGL on top when available ---------- */
{
  const host = $('.hero-net');
  const graph = makeGraph();
  host.innerHTML = graphSVG(graph);

  const hasWebGL = (() => {
    try {
      const c = document.createElement('canvas');
      return !!(window.WebGLRenderingContext && (c.getContext('webgl2') || c.getContext('webgl')));
    } catch { return false; }
  })();

  if (hasWebGL && !reduce) {
    // Let the page paint first; the 3D layer is an enhancement.
    const load = () => import('./network.js')
      .then((m) => m.startNetwork(host, graph))
      .catch(() => { /* CDN blocked or WebGL failed: the SVG stays. */ });
    if ('requestIdleCallback' in window) requestIdleCallback(load, { timeout: 1200 });
    else setTimeout(load, 300);
  }
}

/* ---------- Load moment: the name settles its width while the API response streams in ---------- */
{
  const name = $('#hero-name');
  const code = $('#console-code');
  const status = $('#console-status');
  const raw = code.textContent;

  const esc = (s) => s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const highlight = (s) => esc(s)
    .replace(/(&quot;[^&]*?&quot;)(\s*:)/g, '<span class="k">$1</span>$2')
    .replace(/(:\s*|\[|,\s*)(&quot;[^&]*?&quot;)/g, '$1<span class="s">$2</span>')
    .replace(/(:\s*)(\d+)/g, '$1<span class="n">$2</span>');

  const wMin = () => (innerWidth < 600 ? 78 : 70);
  const wMax = () => (innerWidth < 600 ? 104 : 125);
  let w = 100, wTarget = 100;
  const setW = (v) => name.style.setProperty('--w', v.toFixed(1));

  if (reduce) {
    code.innerHTML = highlight(raw);
  } else {
    status.textContent = 'pending';
    status.classList.add('pending');
    code.innerHTML = '<span class="caret"></span>';
    w = 62; setW(w);
    const start = performance.now();
    const dur = 1500;
    const typeStep = (now) => {
      const k = Math.min((now - start - 250) / dur, 1);
      const n = Math.max(0, Math.round(raw.length * k));
      code.innerHTML = highlight(raw.slice(0, n)) + (k < 1 ? '<span class="caret"></span>' : '');
      if (k < 1) requestAnimationFrame(typeStep);
      else { status.textContent = '200 OK'; status.classList.remove('pending'); }
    };
    requestAnimationFrame(typeStep);

    // The name eases from condensed to normal, then follows the cursor across the hero.
    const hero = $('.hero');
    if (finePointer) {
      hero.addEventListener('pointermove', (e) => {
        const r = hero.getBoundingClientRect();
        const x = (e.clientX - r.left) / r.width;
        wTarget = wMin() + (wMax() - wMin()) * x;
      });
      hero.addEventListener('pointerleave', () => { wTarget = 100; });
    }
    const loop = () => {
      w += (wTarget - w) * 0.08;
      if (Math.abs(wTarget - w) > 0.05) setW(w);
      requestAnimationFrame(loop);
    };
    requestAnimationFrame(loop);
  }
}

/* ---------- Route rail: active section + packet that tracks scroll progress ---------- */
{
  const rail = $('.rail');
  const links = $$('[data-route]');
  const sections = links.map((a) => $(a.getAttribute('href')));
  const setActive = (id) => links.forEach((a) => a.setAttribute('aria-current', String(a.getAttribute('href') === `#${id}`)));

  const spy = new IntersectionObserver((entries) => {
    entries.forEach((e) => { if (e.isIntersecting) setActive(e.target.id); });
  }, { rootMargin: '-45% 0px -50% 0px' });
  sections.forEach((s) => s && spy.observe(s));

  let ticking = false;
  const onScroll = () => {
    if (ticking) return;
    ticking = true;
    requestAnimationFrame(() => {
      const max = document.documentElement.scrollHeight - innerHeight;
      rail.style.setProperty('--p', max > 0 ? (scrollY / max).toFixed(4) : 0);
      if (scrollY < innerHeight * 0.4) links.forEach((a) => a.setAttribute('aria-current', 'false'));
      ticking = false;
    });
  };
  addEventListener('scroll', onScroll, { passive: true });
  onScroll();
}

/* ---------- Layered parallax inside the hero ---------- */
if (!reduce) {
  const layers = $$('[data-depth]');
  let ticking = false;
  addEventListener('scroll', () => {
    if (ticking || scrollY > innerHeight * 1.2) return;
    ticking = true;
    requestAnimationFrame(() => {
      layers.forEach((l) => { l.style.transform = `translate3d(0, ${(scrollY * +l.dataset.depth).toFixed(1)}px, 0)`; });
      ticking = false;
    });
  }, { passive: true });
}

/* ---------- Skills: counts + search ---------- */
{
  const schema = $('#schema');
  const input = $('#skill-q');
  const out = $('#skill-out');
  const tables = $$('.tbl', schema);
  tables.forEach((t) => { $('h3', t).dataset.count = `${$$('li', t).length} rows`; });
  const norm = (s) => s.toLowerCase().replace(/[^a-z0-9+#]/g, '');

  input.addEventListener('input', () => {
    const q = norm(input.value);
    let hits = 0;
    tables.forEach((t) => {
      let any = false;
      $$('li', t).forEach((li) => {
        const hit = q.length > 0 && norm(li.textContent).includes(q);
        li.classList.toggle('hit', hit);
        if (hit) { any = true; hits++; }
      });
      t.classList.toggle('has-hit', any);
    });
    schema.classList.toggle('filtering', q.length > 0);
    out.textContent = !q ? '' : hits ? `${hits} match${hits > 1 ? 'es' : ''}` : 'Not on my list yet.';
  });
}

/* ---------- Project flows: draw in when they enter view, packet runs while visible ---------- */
{
  const flows = $$('.flow');
  flows.forEach((f) => {
    $$('li', f).forEach((li, i) => li.style.setProperty('--i', i));
    const pkt = document.createElement('span');
    pkt.className = 'pkt';
    pkt.setAttribute('aria-hidden', 'true');
    f.appendChild(pkt);
  });
  const measure = () => flows.forEach((f) => f.style.setProperty('--travel', `${Math.max(f.clientHeight - 36, 0)}px`));
  measure();
  const flowRO = new ResizeObserver(measure);
  flows.forEach((f) => flowRO.observe(f));

  const flowIO = new IntersectionObserver((entries) => {
    entries.forEach((e) => {
      if (e.isIntersecting) e.target.classList.add('on');
      e.target.classList.toggle('live', e.isIntersecting);
    });
  }, { threshold: 0.35 });
  flows.forEach((f) => flowIO.observe(f));
}

/* ---------- Copy email ---------- */
{
  const btn = $('#copy');
  const msg = $('#copy-msg');
  const mail = $('#mail').textContent.trim();
  let timer;
  btn.addEventListener('click', async () => {
    try {
      await navigator.clipboard.writeText(mail);
      btn.textContent = 'Copied';
      msg.textContent = 'Email copied to your clipboard.';
    } catch {
      msg.textContent = 'Copy is blocked here. Select the address to copy it.';
    }
    clearTimeout(timer);
    timer = setTimeout(() => { btn.textContent = 'Copy email'; msg.textContent = ''; }, 2600);
  });
}

/* ---------- Cursor follower + magnetic buttons (mouse and trackpad only) ---------- */
if (finePointer && !reduce) {
  const dot = $('.cursor');
  let x = -100, y = -100, cx = x, cy = y, shown = false;
  addEventListener('pointermove', (e) => {
    if (e.pointerType !== 'mouse') return;
    x = e.clientX; y = e.clientY;
    if (!shown) { cx = x; cy = y; dot.classList.add('on'); shown = true; }
    dot.classList.toggle('big', !!e.target.closest('a, button, input, label'));
  }, { passive: true });
  document.addEventListener('pointerleave', () => { dot.classList.remove('on'); shown = false; });
  const follow = () => {
    cx += (x - cx) * 0.22; cy += (y - cy) * 0.22;
    dot.style.transform = `translate3d(${cx.toFixed(1)}px, ${cy.toFixed(1)}px, 0)`;
    requestAnimationFrame(follow);
  };
  requestAnimationFrame(follow);

  $$('[data-magnetic]').forEach((el) => {
    el.addEventListener('pointermove', (e) => {
      const r = el.getBoundingClientRect();
      const dx = (e.clientX - (r.left + r.width / 2)) / r.width;
      const dy = (e.clientY - (r.top + r.height / 2)) / r.height;
      el.style.transform = `translate(${(dx * 10).toFixed(1)}px, ${(dy * 8).toFixed(1)}px)`;
    });
    el.addEventListener('pointerleave', () => { el.style.transform = ''; });
  });
}
