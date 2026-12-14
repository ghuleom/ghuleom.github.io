// "Bug run": a tiny endless runner in the footer. A mini Om jumps over bugs.
export function initGame() {
  const box = document.getElementById('game');
  const toggle = document.getElementById('game-toggle');
  const canvas = document.getElementById('game-canvas');
  const help = document.getElementById('game-help');
  const scoreEl = document.getElementById('score');
  const liveScore = document.getElementById('game-score');
  const ctx = canvas.getContext('2d');
  let W = 0, H = 0, dpr = 1, raf = 0, running = false, over = false;
  let best = 0;
  try { best = +localStorage.getItem('om-bugrun-best') || 0; } catch { /* storage unavailable */ }
  const S = { y: 0, vy: 0, t: 0, speed: 0, dist: 0, bugs: [], next: 0, legs: 0 };
  const GROUND = () => H - 22;

  function size() {
    dpr = Math.min(devicePixelRatio || 1, 2);
    W = canvas.clientWidth; H = canvas.clientHeight;
    canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  function reset() {
    Object.assign(S, { y: 0, vy: 0, t: 0, speed: 4.2, dist: 0, bugs: [], next: 60, legs: 0 });
    over = false;
    help.textContent = 'Press Space or tap to jump over bugs. Press Escape to close.';
  }

  function jump() {
    if (over) { reset(); return; }
    if (S.y === 0) S.vy = -9.4;
  }

  function step(dt) {
    S.t += dt;
    S.speed = Math.min(10, 4.2 + S.dist / 1400);
    S.dist += S.speed * dt;
    S.vy += 0.52 * dt;
    S.y = Math.min(0, S.y + S.vy * dt);
    if (S.y === 0) S.vy = 0;
    S.legs += S.speed * dt * 0.08;
    S.next -= S.speed * dt;
    if (S.next <= 0) {
      S.bugs.push({ x: W + 20, w: 22 + Math.random() * 10, fly: S.dist > 900 && Math.random() < 0.25 });
      S.next = 160 + Math.random() * 220 + S.speed * 10;
    }
    S.bugs.forEach((b) => { b.x -= S.speed * dt; });
    S.bugs = S.bugs.filter((b) => b.x > -40);
    // Collision (player box ~ 18x34 at x=46)
    const py = GROUND() + S.y;
    for (const b of S.bugs) {
      const by = b.fly ? GROUND() - 44 : GROUND() - 12;
      if (b.x < 60 && b.x + b.w > 40 && py > by - 2 && py - 34 < by + 12) {
        over = true;
        const score = Math.floor(S.dist / 10);
        if (score > best) { best = score; try { localStorage.setItem('om-bugrun-best', String(best)); } catch { /* ignore */ } }
        help.textContent = 'Bug caught you. Press Space or tap to run again.';
      }
    }
  }

  function draw() {
    ctx.clearRect(0, 0, W, H);
    const g = GROUND();
    ctx.strokeStyle = 'rgba(238,243,255,.5)'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(0, g + 1); ctx.lineTo(W, g + 1); ctx.stroke();
    ctx.fillStyle = 'rgba(238,243,255,.35)';
    for (let i = 0; i < W; i += 38) { const x = (i - (S.dist * 0.9) % 38 + 38) % (W + 38); ctx.fillRect(x, g + 8, 10, 2); }
    // Mini Om
    const x = 46, y = g + S.y;
    const swing = S.y === 0 ? Math.sin(S.legs * 6) * 5 : 3;
    ctx.fillStyle = '#1b1b1f';
    ctx.fillRect(x - 6 + swing * 0.4, y - 14, 6, 14); ctx.fillRect(x + 1 - swing * 0.4, y - 14, 6, 14);
    ctx.fillStyle = '#0b0b0c'; ctx.fillRect(x - 7 + swing * 0.4, y - 3, 8, 3); ctx.fillRect(x + 1 - swing * 0.4, y - 3, 8, 3);
    ctx.fillStyle = '#6d1c2b'; ctx.fillRect(x - 8, y - 30, 17, 17);
    ctx.fillStyle = '#f6f6f3'; ctx.fillRect(x - 1, y - 30, 4, 5);
    ctx.fillStyle = '#141416'; ctx.fillRect(x, y - 27, 2, 6);
    ctx.fillStyle = '#a36e52'; ctx.fillRect(x - 5, y - 41, 12, 11);
    ctx.fillStyle = '#17120f'; ctx.fillRect(x - 6, y - 44, 14, 5); ctx.fillRect(x - 6, y - 40, 3, 5); ctx.fillRect(x + 5, y - 40, 3, 5);
    // Bugs
    S.bugs.forEach((b) => {
      const by = b.fly ? g - 44 : g - 12;
      ctx.fillStyle = '#f2b84b'; ctx.strokeStyle = '#0b1226'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.ellipse(b.x + b.w / 2, by + 6, b.w / 2, 7, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(b.x + b.w / 2, by - 1); ctx.lineTo(b.x + b.w / 2, by + 13); ctx.stroke();
      const wig = Math.sin(S.t * 0.6 + b.x) * 2;
      ctx.beginPath();
      for (let i = 0; i < 3; i++) { const lx = b.x + 5 + i * (b.w - 10) / 2; ctx.moveTo(lx, by + 10); ctx.lineTo(lx - 3 + wig, by + 16); }
      ctx.moveTo(b.x + 2, by + 2); ctx.lineTo(b.x - 4, by - 4); ctx.stroke();
      if (b.fly) { ctx.fillStyle = 'rgba(238,243,255,.7)'; ctx.beginPath(); ctx.ellipse(b.x + b.w / 2, by - 4 + wig, 8, 4, 0, 0, Math.PI * 2); ctx.fill(); }
    });
    ctx.fillStyle = '#eef3ff'; ctx.font = '600 14px "Instrument Sans", sans-serif'; ctx.textAlign = 'right';
    ctx.fillText(`${Math.floor(S.dist / 10)}`, W - 12, 22);
    if (over) { ctx.textAlign = 'center'; ctx.font = '400 22px "Archivo Black", sans-serif'; ctx.fillText('Bug caught you', W / 2, H / 2 - 4); }
    liveScore.textContent = `Score ${Math.floor(S.dist / 10)}   Best ${best}`;
  }

  let last = 0;
  function loop(now) {
    raf = requestAnimationFrame(loop);
    const dt = last ? Math.min((now - last) / 16.67, 3) : 1;
    last = now;
    if (!over && !document.hidden) step(dt);
    draw();
  }

  function start() {
    box.showModal();
    toggle.setAttribute('aria-expanded', 'true');
    size(); reset(); running = true; last = 0;
    cancelAnimationFrame(raf);
    raf = requestAnimationFrame(loop);
    canvas.focus({ preventScroll: true });
  }
  function stop() { if (box.open) box.close(); }
  box.addEventListener('close', () => {
    running = false; cancelAnimationFrame(raf);
    toggle.setAttribute('aria-expanded', 'false');
    scoreEl.textContent = best ? `Best ${best}` : '';
    toggle.focus({ preventScroll: true });
  });
  box.addEventListener('click', (e) => { if (e.target === box) stop(); });
  document.getElementById('game-close').addEventListener('click', stop);

  canvas.tabIndex = 0;
  toggle.addEventListener('click', () => (running ? stop() : start()));
  canvas.addEventListener('pointerdown', (e) => { e.preventDefault(); jump(); });
  addEventListener('keydown', (e) => {
    if (!running) return;
    if ((e.code === 'Space' || e.key === 'ArrowUp') && document.activeElement !== document.getElementById('game-close')) {
      e.preventDefault(); jump();
    }
  });
  addEventListener('resize', () => { if (running) size(); });
  if (best) scoreEl.textContent = `Best ${best}`;
}
