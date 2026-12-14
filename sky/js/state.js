// Shared state between the character animation (main.js) and the interactions (interact.js).
export const sky = {
  motion: true,
  ready: false,
  head: [0, 0],    // screen position above the character's head
  torso: [0, 0],   // screen position of the chest
  size: 0,         // on-screen character height in px
  air: 0,          // 0 seated/landed, 1 fully airborne
  inHero: true,
  landed: false,
  flipAt: -1e9,    // performance.now() of the last flip request
  waveAt: -1e9,    // performance.now() of the last wave request
  pluck: () => {},
};
