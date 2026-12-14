// Om's character art: one image per pose, with anchor points measured in each image's pixels.
//   pelvis: the point the animation moves and rotates around
//   hand:   where the yo-yo string attaches
//   head:   top-centre of the head (speech bubble sits above it)
//   foot:   y of the shoe soles (or the lowest contact point)
export const SPRITES = {
  seated:  { src: 'img/seated.webp',  w: 599, h: 1024, pelvis: [330, 560], hand: [45, 600],  head: [335, 40],  foot: 1015 },
  release: { src: 'img/release.webp', w: 482, h: 1025, pelvis: [240, 560], hand: [45, 75],   head: [240, 130], foot: 1020 },
  glide:   { src: 'img/glide.webp',   w: 852, h: 899,  pelvis: [425, 545], hand: [38, 350],  head: [425, 20],  foot: 890 },
  tumble:  { src: 'img/tumble.webp',  w: 829, h: 1046, pelvis: [370, 555], hand: [55, 55],   head: [285, 140], foot: 1040 },
  brace:   { src: 'img/brace.webp',   w: 765, h: 950,  pelvis: [385, 525], hand: [55, 415],  head: [380, 20],  foot: 945 },
  landing: { src: 'img/landing.webp', w: 764, h: 892,  pelvis: [340, 585], hand: [735, 430], head: [330, 10],  foot: 835 },
};

// Typical head-to-shoe height of a standing pose, in image pixels. Used to size the figure on screen.
export const BODY_PX = 900;

export function preloadSprites() {
  return Promise.all(Object.values(SPRITES).map((s) => new Promise((res) => {
    const im = new Image();
    im.onload = im.onerror = () => res();
    im.src = s.src;
  })));
}
