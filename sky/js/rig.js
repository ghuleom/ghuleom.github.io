// Om's character: an articulated SVG figure (front view) with joints that can be posed,
// blended between poses and measured with forward kinematics.
// Units: the pelvis is the origin; a standing figure is about 380 units tall.

const C = {
  ink: '#121214',
  skin: '#a36e52', skinShade: '#86553e',
  hair: '#17120f', hairLite: '#3a2f29',
  sweater: '#6d1c2b', sweaterShade: '#531320', rib: '#5a1623',
  shirt: '#f6f6f3', shirtShade: '#d8dbe2',
  tie: '#141416',
  trouser: '#1b1b1f', trouserShade: '#0f0f12', crease: '#34343b',
  shoe: '#0b0b0c', shine: '#6a6a72',
  zip: '#c9ccd2',
};

const S = `stroke="${C.ink}" stroke-width="2.2" stroke-linejoin="round" stroke-linecap="round"`;

// Lengths (units)
const SHOULDER = [-44, -108];
const HIP = [-19, 2];
const UPPER_ARM = 60;
const THIGH = 80;
const SHIN = 78;
const HAND = [0, 72]; // in forearm space
const FOOT_BOTTOM = [0, 13]; // in foot space
const NECK = [0, -128];

function legMarkup(side) {
  return `
  <g data-j="hip${side}">
    <g data-j="thighArt${side}">
      <path fill="${C.trouser}" ${S} d="M-18 -8 L18 -8 C19 28 17 58 16 82 L-16 82 C-17 58 -19 28 -18 -8 Z"/>
      <path fill="${C.trouserShade}" d="M7 -6 L17 -6 C18 28 16 58 15 80 L8 80 C9 50 9 20 7 -6 Z"/>
    </g>
    <g data-j="knee${side}">
      <ellipse data-part="kneecap" cx="0" cy="-2" rx="17" ry="9" fill="${C.trouser}" stroke="${C.ink}" stroke-width="2.2"/>
      <path fill="${C.trouser}" ${S} d="M-16 -2 L16 -2 C18 28 20 56 22 80 L-22 80 C-20 56 -18 28 -16 -2 Z"/>
      <path fill="${C.trouserShade}" d="M8 0 L15 0 C17 28 19 56 21 78 L11 78 C11 52 10 26 8 0 Z"/>
      <path fill="none" stroke="${C.crease}" stroke-width="1.6" d="M-1 6 C-1 30 -2 54 -2 76"/>
      <g data-j="foot${side}">
        <path fill="${C.shoe}" ${S} d="M-13 -1 C-16 6 -12 13 0 13.5 C12 13 16 6 13 -1 Z"/>
        <path fill="none" stroke="${C.shine}" stroke-width="1.6" d="M-7 4 C-3 2 3 2 6 4"/>
      </g>
    </g>
  </g>`;
}

function armMarkup(side) {
  return `
  <g data-j="sh${side}">
    <path fill="${C.sweater}" ${S} d="M-13 -6 C-15 18 -13 42 -11 62 L11 62 C13 42 15 18 13 -6 C7 -13 -7 -13 -13 -6 Z"/>
    <path fill="${C.sweaterShade}" d="M4 -9 C10 -8 13 -5 13 -5 C14 18 13 42 11 60 L5 60 C7 40 7 14 4 -9 Z"/>
    <g data-j="el${side}">
      <g data-j="foreArt${side}">
        <path fill="${C.sweater}" ${S} d="M-11 -2 C-11 18 -10 36 -9 48 L9 48 C10 36 11 18 11 -2 Z"/>
        <path fill="${C.rib}" ${S} d="M-9.5 44 L9.5 44 L9 55 L-9 55 Z"/>
        <path fill="none" stroke="#3e0e17" stroke-width="1.1" d="M-5 45 V54 M-1 45 V54 M3 45 V54 M7 45 V54"/>
        <path fill="${C.shirt}" ${S} d="M-8.5 55 L8.5 55 L8 59 L-8 59 Z"/>
        <path fill="${C.skin}" ${S} d="M-7.5 58.5 C-9.5 65 -8.5 74 -2.5 76.5 C3 78 8.5 73 8.5 65 C8.5 61 7.8 59 7 58.5 Z"/>
        <path fill="none" stroke="${C.skinShade}" stroke-width="1.4" d="M-5 66 C-3 70 0 71 2 70"/>
      </g>
    </g>
  </g>`;
}

const HEAD = `
  <g data-j="head">
    <g data-part="flyaway" opacity="0">
      <path fill="${C.hair}" ${S} d="M-24 -52 C-30 -66 -24 -80 -12 -84 C-16 -76 -14 -68 -8 -62 C-14 -64 -20 -60 -24 -52 Z"/>
      <path fill="${C.hair}" ${S} d="M-6 -64 C-8 -76 -2 -86 8 -88 C4 -80 6 -72 10 -66 C4 -68 -2 -67 -6 -64 Z"/>
      <path fill="${C.hair}" ${S} d="M10 -64 C14 -74 22 -80 30 -78 C24 -72 24 -64 25 -54 C20 -60 15 -63 10 -64 Z"/>
    </g>
    <path fill="${C.hair}" ${S} d="M-26 -28 C-33 -52 -22 -76 0 -77 C22 -76 33 -52 26 -28 C24 -34 22 -39 19 -43 L-19 -43 C-22 -39 -24 -34 -26 -28 Z"/>
    <ellipse cx="-19.5" cy="-35" rx="4" ry="6" fill="${C.skin}" ${S}/>
    <ellipse cx="19.5" cy="-35" rx="4" ry="6" fill="${C.skin}" ${S}/>
    <path fill="${C.skin}" ${S} d="M-19 -40 C-20 -60 20 -60 19 -40 C19 -23 11 -8 0 -6 C-11 -8 -19 -23 -19 -40 Z"/>
    <path fill="${C.skinShade}" d="M8 -12 C13 -16 17 -24 18 -34 C18 -26 15 -16 8 -12 Z"/>
    <g data-part="brows" fill="none" stroke="${C.hair}" stroke-width="3" stroke-linecap="round">
      <path d="M-15 -44.5 Q-10 -47.5 -4 -45"/>
      <path d="M15 -44.5 Q10 -47.5 4 -45"/>
    </g>
    <g data-part="eyes">
      <path fill="#fff" stroke="${C.ink}" stroke-width="1.4" d="M-14 -38.5 Q-9.5 -42 -5 -38.5 Q-9.5 -36.5 -14 -38.5 Z"/>
      <path fill="#fff" stroke="${C.ink}" stroke-width="1.4" d="M14 -38.5 Q9.5 -42 5 -38.5 Q9.5 -36.5 14 -38.5 Z"/>
      <circle cx="-9.5" cy="-38.8" r="1.7" fill="#1c1410"/>
      <circle cx="9.5" cy="-38.8" r="1.7" fill="#1c1410"/>
      <path fill="none" stroke="${C.ink}" stroke-width="1.6" d="M-14.5 -39.6 Q-9.5 -43.2 -4.5 -39.6 M14.5 -39.6 Q9.5 -43.2 4.5 -39.6"/>
    </g>
    <path fill="none" stroke="${C.skinShade}" stroke-width="1.6" stroke-linecap="round" d="M0.5 -36 Q2.5 -30 -0.5 -26.5 Q1.5 -25.5 3.5 -26.8"/>
    <g data-part="mouth" data-m="neutral"><path fill="none" stroke="#5b2a22" stroke-width="2" stroke-linecap="round" d="M-5 -18.5 Q0 -17 5 -18.5"/></g>
    <g data-part="mouth" data-m="open" display="none"><ellipse cx="0" cy="-17" rx="4" ry="5" fill="#3a1410" stroke="${C.ink}" stroke-width="1.4"/><path d="M-2.6 -14.2 Q0 -16 2.6 -14.2 Q0 -12.6 -2.6 -14.2 Z" fill="#b5524b"/></g>
    <g data-part="mouth" data-m="grit" display="none"><path d="M-6.5 -19.5 Q0 -21 6.5 -19.5 L6 -15.5 Q0 -14 -6 -15.5 Z" fill="#fff" stroke="${C.ink}" stroke-width="1.4"/><path d="M-6 -17.5 H6" stroke="${C.ink}" stroke-width="0.9"/></g>
    <g data-part="mouth" data-m="grin" display="none"><path d="M-6.5 -19.5 Q0 -13 6.5 -19.5 Q0 -17.5 -6.5 -19.5 Z" fill="#fff" stroke="${C.ink}" stroke-width="1.4"/></g>
    <path fill="${C.hair}" ${S} d="M-21.5 -42 C-23 -58 -12 -67 0 -65 C12 -67 23 -58 21.5 -42 C18 -51 12 -54 6.5 -49.5 C5 -55 2.5 -58 0 -60 C-2.5 -58 -5 -55 -6.5 -49.5 C-12 -54 -18 -51 -21.5 -42 Z"/>
    <path fill="none" stroke="${C.hairLite}" stroke-width="1.3" stroke-linecap="round" d="M-14 -60 C-9 -63 -4 -63 -1 -60 M3 -61 C7 -63 12 -62 15 -58 M-18 -50 C-15 -55 -11 -56 -8 -54"/>
  </g>`;

const TORSO = `
  <path fill="${C.skin}" ${S} d="M-9 -142 L9 -142 L10 -116 L-10 -116 Z"/>
  <path fill="${C.sweater}" ${S} d="M-46 -111 C-51 -98 -50 -58 -44 -20 L-43 9 L43 9 L44 -20 C50 -58 51 -98 46 -111 C31 -122 -31 -122 -46 -111 Z"/>
  <path fill="${C.sweaterShade}" d="M30 -112 C38 -110 44 -108 46 -106 C49 -90 49 -58 43 -20 L42 6 L34 6 C38 -30 40 -70 30 -112 Z"/>
  <path fill="${C.rib}" ${S} d="M-43.5 -6 L43.5 -6 L43 10 L-43 10 Z"/>
  <path fill="none" stroke="#3e0e17" stroke-width="1.1" d="M-36 -4V8M-28 -4V8M-20 -4V8M-12 -4V8M-4 -4V8M4 -4V8M12 -4V8M20 -4V8M28 -4V8M36 -4V8"/>
  <path fill="${C.shirt}" ${S} d="M-11 -121 L11 -121 L0 -95 Z"/>
  <path fill="${C.tie}" ${S} d="M-3.4 -116 L3.4 -116 L2.4 -109.5 L-2.4 -109.5 Z M-2.6 -109.5 L2.6 -109.5 L4 -96 L0 -93 L-4 -96 Z"/>
  <path fill="${C.shirt}" ${S} d="M-11.5 -122 L-2.5 -112.5 L-12.5 -109.5 Z"/>
  <path fill="${C.shirt}" ${S} d="M11.5 -122 L2.5 -112.5 L12.5 -109.5 Z"/>
  <path fill="${C.sweater}" ${S} d="M-19 -129 C-21 -121 -15 -106 -1.5 -94 L-6 -94 C-18 -103 -27 -115 -27 -124 Z"/>
  <path fill="${C.sweater}" ${S} d="M19 -129 C21 -121 15 -106 1.5 -94 L6 -94 C18 -103 27 -115 27 -124 Z"/>
  <path fill="none" stroke="#3e0e17" stroke-width="1" d="M-22 -122 C-20 -114 -14 -105 -6 -98 M22 -122 C20 -114 14 -105 6 -98"/>
  <path fill="none" stroke="${C.zip}" stroke-width="2" d="M0 -94 V-80"/>
  <path fill="${C.zip}" stroke="${C.ink}" stroke-width="1" d="M-2 -86 H2 L2.5 -78 H-2.5 Z"/>`;

const PELVIS = `<path fill="${C.trouser}" ${S} d="M-39 -10 L39 -10 L37 14 L0 20 L-37 14 Z"/>`;

export function rigMarkup() {
  return `<g data-j="root">
    ${legMarkup('L')}
    <g transform="scale(-1 1)">${legMarkup('R')}</g>
    ${PELVIS}
    <g data-j="spine">
      ${TORSO}
      ${armMarkup('L')}
      <g transform="scale(-1 1)">${armMarkup('R')}</g>
      ${HEAD}
    </g>
  </g>`;
}

// Pose angles in degrees. Limb angles are "outward" for both sides (mirrored on the right).
// a = shoulder, e = elbow, h = hip, k = knee, t = thigh length (foreshortening), fa = forearm length.
const base = { spine: 0, neck: 0, aL: 12, eL: -6, aR: 12, eR: -6, hL: 6, kL: -6, hR: 6, kR: -6, tL: 1, tR: 1, faL: 1, faR: 1, mouth: 'neutral', brow: 0 };
export const POSES = {
  seated:  { ...base, aL: 34, eL: -34, aR: 24, eR: -40, faR: .8, hL: 26, kL: -34, hR: 24, kR: -31, tL: .42, tR: .42 },
  release: { ...base, spine: -4, aL: 152, eL: 22, aR: 140, eR: 26, hL: 10, kL: 12, hR: 16, kR: 28, mouth: 'open', brow: -3 },
  glide:   { ...base, spine: 3, neck: -4, aL: 102, eL: 18, aR: 96, eR: 22, hL: 24, kL: 6, hR: 18, kR: 16, mouth: 'open', brow: -2.5 },
  tumble:  { ...base, spine: 9, neck: 8, aL: 168, eL: 12, aR: 62, eR: 74, hL: 44, kL: -72, hR: 6, kR: 58, tL: .9, mouth: 'open', brow: -3 },
  brace:   { ...base, spine: -6, neck: -3, aL: 72, eL: 64, aR: 78, eR: 58, hL: 30, kL: -42, hR: 32, kR: -40, tL: .85, tR: .85, mouth: 'grit', brow: 1.5 },
  landing: { ...base, spine: 12, neck: -10, aL: 46, eL: -12, aR: 16, eR: 34, hL: 64, kL: -82, hR: 58, kR: -76, tL: .7, tR: .7, mouth: 'grin', brow: -1 },
};

export const smooth = (t) => t * t * (3 - 2 * t);
export function blendPose(a, b, t) {
  const out = {};
  for (const k in a) out[k] = typeof a[k] === 'number' ? a[k] + (b[k] - a[k]) * t : (t < 0.5 ? a[k] : b[k]);
  return out;
}

// --- tiny 2D affine helpers: m = [a, b, c, d, e, f]
const mul = (m, n) => [
  m[0] * n[0] + m[2] * n[1], m[1] * n[0] + m[3] * n[1],
  m[0] * n[2] + m[2] * n[3], m[1] * n[2] + m[3] * n[3],
  m[0] * n[4] + m[2] * n[5] + m[4], m[1] * n[4] + m[3] * n[5] + m[5],
];
const T = (x, y) => [1, 0, 0, 1, x, y];
const R = (deg) => { const r = deg * Math.PI / 180, c = Math.cos(r), s = Math.sin(r); return [c, s, -s, c, 0, 0]; };
const Sc = (x, y) => [x, 0, 0, y, 0, 0];
const apply = (m, [x, y]) => [m[0] * x + m[2] * y + m[4], m[1] * x + m[3] * y + m[5]];

export class Rig {
  constructor(group) {
    group.innerHTML = rigMarkup();
    this.g = group;
    this.j = {};
    group.querySelectorAll('[data-j]').forEach((el) => { this.j[el.dataset.j] = el; });
    this.mouths = [...group.querySelectorAll('[data-m]')];
    this.brows = group.querySelector('[data-part="brows"]');
    this.flyaway = group.querySelector('[data-part="flyaway"]');
    this.mouth = 'neutral';
    this.pose = { ...POSES.seated };
  }

  // Foot angles keep the shoes roughly level with the ground.
  static feet(p) { return { fL: -(p.hL + p.kL) * 0.8, fR: -(p.hR + p.kR) * 0.8 }; }

  set(p, wind = 0) {
    const j = this.j;
    this.pose = p;
    const { fL, fR } = Rig.feet(p);
    const tr = (el, s) => el.setAttribute('transform', s);
    for (const s of ['L', 'R']) {
      tr(j['hip' + s], `translate(${HIP[0]} ${HIP[1]}) rotate(${p['h' + s]})`);
      tr(j['thighArt' + s], `scale(1 ${p['t' + s]})`);
      tr(j['knee' + s], `translate(0 ${THIGH * p['t' + s]}) rotate(${p['k' + s]})`);
      tr(j['foot' + s], `translate(0 ${SHIN}) rotate(${s === 'L' ? fL : fR})`);
      tr(j['sh' + s], `translate(${SHOULDER[0]} ${SHOULDER[1]}) rotate(${p['a' + s]})`);
      tr(j['el' + s], `translate(0 ${UPPER_ARM}) rotate(${p['e' + s]})`);
      tr(j['foreArt' + s], `scale(1 ${p['fa' + s]})`);
    }
    tr(j.spine, `rotate(${p.spine})`);
    tr(j.head, `translate(${NECK[0]} ${NECK[1]}) rotate(${p.neck})`);
    this.brows.setAttribute('transform', `translate(0 ${p.brow})`);
    this.flyaway.setAttribute('opacity', wind.toFixed(2));
    if (p.mouth !== this.mouth) {
      this.mouth = p.mouth;
      this.mouths.forEach((m) => m.setAttribute('display', m.dataset.m === p.mouth ? 'inline' : 'none'));
    }
  }

  setRoot(x, y, rot, sx, sy = sx) {
    this.j.root.setAttribute('transform', `translate(${x.toFixed(2)} ${y.toFixed(2)}) rotate(${rot.toFixed(2)}) scale(${sx.toFixed(4)} ${sy.toFixed(4)})`);
  }

  // Forward kinematics, in pelvis space (root transform not applied).
  static handL(p) {
    let m = mul(R(p.spine), T(...SHOULDER));
    m = mul(m, R(p.aL)); m = mul(m, T(0, UPPER_ARM)); m = mul(m, R(p.eL)); m = mul(m, Sc(1, p.faL));
    return apply(m, HAND);
  }

  static footBottom(p) {
    const { fL, fR } = Rig.feet(p);
    const leg = (h, t, k, f, mirror) => {
      let m = mirror ? Sc(-1, 1) : [1, 0, 0, 1, 0, 0];
      m = mul(m, T(...HIP)); m = mul(m, R(h)); m = mul(m, T(0, THIGH * t)); m = mul(m, R(k)); m = mul(m, T(0, SHIN)); m = mul(m, R(f));
      return apply(m, FOOT_BOTTOM)[1];
    };
    return Math.max(leg(p.hL, p.tL, p.kL, fL, false), leg(p.hR, p.tR, p.kR, fR, true));
  }
}

export const toWorld = (root, pt) => {
  // root: {x, y, rot, sx, sy}
  const m = mul(mul(T(root.x, root.y), R(root.rot)), Sc(root.sx, root.sy));
  return apply(m, pt);
};

// The office chair, drawn in the same units with the pelvis on the seat.
export function chairMarkup(floor) {
  const caster = (x) => `<circle cx="${x}" cy="${floor - 6}" r="6" fill="#18181b" stroke="${C.ink}" stroke-width="2"/>`;
  const base = floor - 16;
  return `<g class="chair">
    <path fill="#1d1d21" ${S} d="M-64 -150 C-66 -178 66 -178 64 -150 L62 -6 L-62 -6 Z"/>
    <path fill="none" stroke="#38383f" stroke-width="2" d="M-40 -140 C-42 -100 -42 -50 -40 -14 M40 -140 C42 -100 42 -50 40 -14 M-20 -160 C-20 -110 -20 -50 -20 -14 M20 -160 C20 -110 20 -50 20 -14"/>
    <path fill="#2a2a30" d="M-50 -160 C-30 -170 30 -170 50 -160 C30 -164 -30 -164 -50 -160 Z"/>
    <rect x="-6" y="18" width="12" height="${base - 18}" fill="#2c2c32" stroke="${C.ink}" stroke-width="2"/>
    <path fill="#1d1d21" ${S} d="M-6 ${base - 6} L-98 ${base} L-98 ${base + 5} L0 ${base + 2} L98 ${base + 5} L98 ${base} L6 ${base - 6} Z"/>
    <path fill="#1d1d21" ${S} d="M-4 ${base - 4} L-52 ${base + 8} L-50 ${base + 12} L0 ${base + 4} L50 ${base + 12} L52 ${base + 8} L4 ${base - 4} Z"/>
    ${caster(-96)}${caster(-50)}${caster(50)}${caster(96)}
    <path fill="#232328" ${S} d="M-74 -12 C-76 -2 -74 20 -66 24 L66 24 C74 20 76 -2 74 -12 C40 -20 -40 -20 -74 -12 Z"/>
    <path fill="#1d1d21" ${S} d="M-84 -46 C-84 -54 -62 -54 -60 -46 L-60 -36 L-84 -36 Z M84 -46 C84 -54 62 -54 60 -46 L60 -36 L84 -36 Z"/>
    <path fill="#2c2c32" ${S} d="M-76 -36 H-68 V-6 H-76 Z M76 -36 H68 V-6 H76 Z"/>
  </g>`;
}
