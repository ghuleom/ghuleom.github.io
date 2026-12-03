// Deterministic "service graph" shared by the WebGL scene and the static SVG fallback,
// so both versions of the hero show the same network.

function rng(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6D2B79F5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function makeGraph(count = 64, seed = 20271) {
  const r = rng(seed);
  const nodes = [];
  for (let i = 0; i < count; i++) {
    // Points on a flattened, slightly noisy ellipsoid shell.
    const u = r() * 2 - 1;
    const th = r() * Math.PI * 2;
    const k = Math.sqrt(1 - u * u);
    const rad = 0.75 + r() * 0.35;
    nodes.push([Math.cos(th) * k * 5.2 * rad, u * 3.1 * rad, Math.sin(th) * k * 3.2 * rad]);
  }
  const edges = [];
  const seen = new Set();
  const adj = nodes.map(() => []);
  nodes.forEach((a, i) => {
    const near = nodes
      .map((b, j) => [j, (a[0] - b[0]) ** 2 + (a[1] - b[1]) ** 2 + (a[2] - b[2]) ** 2])
      .filter(([j]) => j !== i)
      .sort((x, y) => x[1] - y[1])
      .slice(0, 3);
    for (const [j] of near) {
      const key = i < j ? `${i}-${j}` : `${j}-${i}`;
      if (seen.has(key)) continue;
      seen.add(key);
      edges.push([i, j]);
      adj[i].push(j);
      adj[j].push(i);
    }
  });
  // A few nodes act as "services": the most connected ones.
  const hubs = adj
    .map((list, i) => [i, list.length])
    .sort((a, b) => b[1] - a[1])
    .slice(0, 7)
    .map(([i]) => i);
  return { nodes, edges, adj, hubs };
}

// Static fallback: a flat projection of the same graph as inline SVG.
export function graphSVG(g) {
  const W = 1200, H = 800, cx = W * 0.64, cy = H * 0.42, s = 78;
  const p = g.nodes.map(([x, y, z]) => {
    const f = 1 / (1 + z * 0.06);
    return [cx + x * s * f, cy - y * s * f, f];
  });
  const lines = g.edges
    .map(([a, b]) => `<line x1="${p[a][0].toFixed(1)}" y1="${p[a][1].toFixed(1)}" x2="${p[b][0].toFixed(1)}" y2="${p[b][1].toFixed(1)}"/>`)
    .join('');
  const dots = p
    .map(([x, y, f], i) => {
      const hub = g.hubs.includes(i);
      return `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${(hub ? 5.5 : 2.6) * f}"${hub ? ' class="hub"' : ''}/>`;
    })
    .join('');
  return `<svg viewBox="0 0 ${W} ${H}" preserveAspectRatio="xMidYMid slice" focusable="false">
    <g stroke="rgba(255,255,255,.28)" stroke-width="1">${lines}</g>
    <g fill="rgba(255,255,255,.85)">${dots}</g>
    <style>.hub{fill:#FFB21E}</style></svg>`;
}
