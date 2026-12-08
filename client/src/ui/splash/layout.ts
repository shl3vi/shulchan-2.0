// Where each splash layer sits, in dp, inside the 360 x 500 canvas that is centered on the screen.
// The Android window background (plugins/withSplashBackground.js) and the iOS launch screen draw
// assets/splash/static.png at the same size and center, so the animated splash starts on that exact frame.
// The numbers come from the art itself; ox/oy is each layer's turning point, relative to the layer.

export const CANVAS = { w: 360, h: 500 };
export const SPLASH_BG = "#070a14";

export const LAYERS = {
  girl: { x: 36.14, y: 125.51, w: 174.0, h: 162.75, ox: 89.16, oy: 81.2 },
  boy: { x: 157.13, y: 205.63, w: 159.25, h: 159.75, ox: 80.3, oy: 79.79 },
  dice: { x: 90.76, y: 293.88, w: 109.75, h: 86.75, ox: 54.88, oy: 80.75 },
  title: { x: 51.14, y: 12.78, w: 260.75, h: 46.0, ox: 130.38, oy: 23.0 },
} as const;

/** The "live" dot on each tile, relative to its tile layer. */
export const DOTS = {
  girl: { cx: 129.51, cy: 21.94, r: 5.38, color: "#f5f0e4", start: 450 },
  boy: { cx: 137.17, cy: 37.8, r: 5.47, color: "#f0a26d", start: 1200 },
} as const;

export const BAR = { x: 50.11, y: 452.4, w: 261.46, h: 16.16, inset: 3.37 };
export const CAPTION_Y = 486.82;
