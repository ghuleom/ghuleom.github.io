// WebGL hero: a 3D service graph with requests (amber packets) routing along its edges.
// Loaded only when WebGL works and the visitor hasn't asked for reduced motion.

const THREE_URL = 'https://cdn.jsdelivr.net/npm/three@0.170.0/build/three.module.min.js';

export async function startNetwork(host, graph) {
  const THREE = await import(THREE_URL);

  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'low-power' });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.75));
  renderer.setClearColor(0x000000, 0);
  host.appendChild(renderer.domElement);

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(42, 1, 0.1, 100);
  camera.position.set(0, 0, 13);

  const world = new THREE.Group();
  scene.add(world);

  const { nodes, edges, adj, hubs } = graph;
  const V = nodes.map(([x, y, z]) => new THREE.Vector3(x, y, z));

  // Round sprite for points
  const dot = (() => {
    const c = document.createElement('canvas');
    c.width = c.height = 64;
    const g = c.getContext('2d');
    const grd = g.createRadialGradient(32, 32, 0, 32, 32, 32);
    grd.addColorStop(0, 'rgba(255,255,255,1)');
    grd.addColorStop(0.45, 'rgba(255,255,255,.95)');
    grd.addColorStop(0.55, 'rgba(255,255,255,.25)');
    grd.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = grd;
    g.fillRect(0, 0, 64, 64);
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    return t;
  })();

  // Edges
  const ePos = new Float32Array(edges.length * 6);
  edges.forEach(([a, b], i) => {
    ePos.set([V[a].x, V[a].y, V[a].z, V[b].x, V[b].y, V[b].z], i * 6);
  });
  const eGeo = new THREE.BufferGeometry();
  eGeo.setAttribute('position', new THREE.BufferAttribute(ePos, 3));
  world.add(new THREE.LineSegments(eGeo, new THREE.LineBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.26 })));

  // Nodes
  const nGeo = new THREE.BufferGeometry().setFromPoints(V);
  world.add(new THREE.Points(nGeo, new THREE.PointsMaterial({
    size: 0.16, map: dot, transparent: true, depthWrite: false, color: 0xffffff,
  })));

  // Service hubs: small wireframe octahedra that slowly spin
  const hubMat = new THREE.MeshBasicMaterial({ color: 0xffffff, wireframe: true, transparent: true, opacity: 0.8 });
  const hubMeshes = hubs.map((i, k) => {
    const m = new THREE.Mesh(new THREE.OctahedronGeometry(0.22 + (k % 3) * 0.05, 0), hubMat);
    m.position.copy(V[i]);
    world.add(m);
    return m;
  });

  // Requests: packets that hop from node to neighbouring node
  const P = 22;
  const pPos = new Float32Array(P * 3);
  const pGeo = new THREE.BufferGeometry();
  pGeo.setAttribute('position', new THREE.BufferAttribute(pPos, 3));
  world.add(new THREE.Points(pGeo, new THREE.PointsMaterial({
    size: 0.3, map: dot, transparent: true, depthWrite: false, color: 0xffb21e, blending: THREE.AdditiveBlending,
  })));
  const packets = Array.from({ length: P }, (_, i) => {
    const from = hubs[i % hubs.length];
    const to = adj[from][Math.floor(Math.random() * adj[from].length)];
    return { from, to, t: Math.random(), speed: 0.35 + Math.random() * 0.5 };
  });

  // Interaction state
  const pointer = { x: 0, y: 0, tx: 0, ty: 0 };
  const hero = host.closest('.hero');
  hero.addEventListener('pointermove', (e) => {
    const r = hero.getBoundingClientRect();
    pointer.tx = ((e.clientX - r.left) / r.width) * 2 - 1;
    pointer.ty = ((e.clientY - r.top) / r.height) * 2 - 1;
  });
  hero.addEventListener('pointerleave', () => { pointer.tx = 0; pointer.ty = 0; });

  function resize() {
    const w = host.clientWidth, h = host.clientHeight;
    if (!w || !h) return;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    // Keep the graph to the right on wide screens, centred behind text on narrow ones.
    world.position.x = w > 900 ? 3.2 : 0.5;
    camera.position.z = w > 900 ? 13 : 16;
    camera.updateProjectionMatrix();
  }
  const ro = new ResizeObserver(resize);
  ro.observe(host);
  resize();

  let running = true;
  let visible = true;
  const io = new IntersectionObserver(([e]) => { visible = e.isIntersecting; tick(); }, { threshold: 0 });
  io.observe(hero);
  document.addEventListener('visibilitychange', () => tick());

  const clock = new THREE.Clock();
  let raf = 0;
  function frame() {
    raf = 0;
    const dt = Math.min(clock.getDelta(), 0.05);
    const t = clock.elapsedTime;

    pointer.x += (pointer.tx - pointer.x) * 0.05;
    pointer.y += (pointer.ty - pointer.y) * 0.05;
    world.rotation.y = t * 0.06 + pointer.x * 0.35;
    world.rotation.x = -0.15 + pointer.y * 0.2;
    const sc = Math.min(window.scrollY / window.innerHeight, 1);
    world.position.y = sc * 2.2;
    camera.position.y = sc * -0.6;

    hubMeshes.forEach((m, i) => { m.rotation.x = t * (0.4 + i * 0.05); m.rotation.y = t * 0.6; });

    packets.forEach((p, i) => {
      p.t += dt * p.speed;
      if (p.t >= 1) {
        p.t -= 1;
        p.from = p.to;
        const n = adj[p.from];
        p.to = n[Math.floor(Math.random() * n.length)];
      }
      const a = V[p.from], b = V[p.to];
      pPos[i * 3] = a.x + (b.x - a.x) * p.t;
      pPos[i * 3 + 1] = a.y + (b.y - a.y) * p.t;
      pPos[i * 3 + 2] = a.z + (b.z - a.z) * p.t;
    });
    pGeo.attributes.position.needsUpdate = true;

    renderer.render(scene, camera);
    tick();
  }
  function tick() {
    const go = running && visible && !document.hidden;
    if (go && !raf) { clock.getDelta(); raf = requestAnimationFrame(frame); }
    if (!go && raf) { cancelAnimationFrame(raf); raf = 0; }
  }
  tick();
  host.classList.add('gl-ready');

  return () => { running = false; tick(); ro.disconnect(); io.disconnect(); renderer.dispose(); };
}
