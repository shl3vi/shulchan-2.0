// The splash animation as pure functions of time, so the phone and the design preview run the same motion.
// Every function is a worklet: Reanimated calls them on the UI thread each frame.
// At t = 0 every pose is the rest pose, which is exactly the static native splash image.

/** The splash stays at least this long, so the intro is seen even when the app is ready at once. */
export const MIN_SHOW_MS = 1700;
/** From the app being ready (and MIN_SHOW_MS passed) to the splash gone. */
export const EXIT_MS = 640;

export type Pose = {
  x: number;
  y: number;
  rotate: number; // degrees, clockwise
  scaleX: number;
  scaleY: number;
  opacity: number;
};

const REST: Pose = { x: 0, y: 0, rotate: 0, scaleX: 1, scaleY: 1, opacity: 1 };

function clamp01(v: number) {
  "worklet";
  return v < 0 ? 0 : v > 1 ? 1 : v;
}

function easeOutCubic(p: number) {
  "worklet";
  return 1 - Math.pow(1 - p, 3);
}

function easeOutBack(p: number) {
  "worklet";
  const c1 = 1.70158;
  const c3 = c1 + 1;
  return 1 + c3 * Math.pow(p - 1, 3) + c1 * Math.pow(p - 1, 2);
}

function easeInOut(p: number) {
  "worklet";
  return p < 0.5 ? 4 * p * p * p : 1 - Math.pow(-2 * p + 2, 3) / 2;
}

/** A video tile lifts and leans with a small overshoot, then keeps floating. */
function tile(t: number, delay: number, lift: number, tilt: number, phase: number): Pose {
  "worklet";
  const p = easeOutBack(clamp01((t - delay) / 700));
  const idle = Math.max(0, t - delay - 700);
  const ramp = clamp01(idle / 700);
  const w = (2 * Math.PI * idle) / 2800;
  const scale = 1 + 0.03 * p;
  return {
    x: 0,
    y: -lift * p + ramp * 3.5 * Math.sin(w + phase),
    rotate: tilt * p + ramp * 1.1 * Math.sin(w + phase + 1.3),
    scaleX: scale,
    scaleY: scale,
    opacity: 1,
  };
}

export function girlPose(t: number): Pose {
  "worklet";
  return tile(t, 60, 10, -3.5, 0);
}

export function boyPose(t: number): Pose {
  "worklet";
  return tile(t, 200, 8, 3, Math.PI);
}

/** One hop of the dice: up and back on a parabola with a little spin, then a squash on landing. */
function hop(local: number, dur: number, height: number, spin: number): Pose {
  "worklet";
  if (local < 0) return REST;
  if (local < dur) {
    const p = local / dur;
    return { ...REST, y: -height * 4 * p * (1 - p), rotate: spin * Math.sin(Math.PI * p) };
  }
  const q = (local - dur) / 180;
  if (q < 1) {
    const s = Math.sin(Math.PI * q);
    return { ...REST, scaleX: 1 + 0.06 * s, scaleY: 1 - 0.09 * s };
  }
  return REST;
}

export function dicePose(t: number): Pose {
  "worklet";
  const first = hop(t - 300, 600, 34, -14);
  if (t < 300 + 600 + 180) return first;
  // A smaller hop every 2.4 s while the app is still loading.
  const local = (t - 2300) % 2400;
  return t < 2300 ? REST : hop(local, 460, 14, 8);
}

export function titlePose(t: number): Pose {
  "worklet";
  const p = clamp01((t - 120) / 520);
  const s = 1 + 0.045 * Math.sin(Math.PI * p);
  return { ...REST, scaleX: s, scaleY: s };
}

/** The "live" dot on a tile sends out a ring every 1.5 s. Returns the ring's scale and opacity. */
export function ringPulse(t: number, start: number): { scale: number; opacity: number } {
  "worklet";
  if (t < start) return { scale: 1, opacity: 0 };
  const q = ((t - start) % 1500) / 1100;
  if (q >= 1) return { scale: 1, opacity: 0 };
  return { scale: 1 + 1.8 * easeOutCubic(q), opacity: 0.6 * (1 - q) };
}

/** How full the bar is while waiting: it eases toward 90% and never claims to be done. */
function waitingFill(t: number) {
  "worklet";
  return 0.9 * (1 - Math.exp(-Math.max(0, t - 250) / 850));
}

/** exitAt is the time the exit began, or a negative number while the app is still loading. */
export function barFill(t: number, exitAt: number) {
  "worklet";
  if (exitAt < 0 || t < exitAt) return waitingFill(t);
  const f0 = waitingFill(exitAt);
  return f0 + (1 - f0) * easeOutCubic(clamp01((t - exitAt) / 240));
}

export function barOpacity(t: number) {
  "worklet";
  return clamp01((t - 250) / 300);
}

export function captionPose(t: number): Pose {
  "worklet";
  const p = clamp01((t - 380) / 400);
  return { ...REST, y: 8 * (1 - easeOutCubic(p)), opacity: p };
}

/** The whole splash fades and grows a little, revealing the app under it. */
export function exitPose(t: number, exitAt: number): Pose {
  "worklet";
  if (exitAt < 0) return REST;
  const p = easeInOut(clamp01((t - exitAt - 220) / (EXIT_MS - 220)));
  const s = 1 + 0.05 * p;
  return { ...REST, scaleX: s, scaleY: s, opacity: 1 - p };
}
