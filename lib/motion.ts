// Small animation toolkit: easing curves, a promise-based tween and the
// scramble-text helpers used by the loader and the 3D signs.

export type Ease = (t: number) => number;

/** CSS-style cubic-bezier(x1, y1, x2, y2) as an easing function. */
export function bezier(x1: number, y1: number, x2: number, y2: number): Ease {
  const cx = 3 * x1;
  const bx = 3 * (x2 - x1) - cx;
  const ax = 1 - cx - bx;
  const cy = 3 * y1;
  const by = 3 * (y2 - y1) - cy;
  const ay = 1 - cy - by;
  const sx = (t: number) => ((ax * t + bx) * t + cx) * t;
  const sy = (t: number) => ((ay * t + by) * t + cy) * t;
  return (x: number) => {
    if (x <= 0) return 0;
    if (x >= 1) return 1;
    let lo = 0;
    let hi = 1;
    let t = x;
    for (let i = 0; i < 24; i++) {
      const v = sx(t);
      if (Math.abs(v - x) < 1e-5) break;
      if (v < x) lo = t;
      else hi = t;
      t = (lo + hi) / 2;
    }
    return sy(t);
  };
}

export const ease = {
  linear: (t: number) => t,
  power2In: (t: number) => t * t,
  power2Out: (t: number) => 1 - (1 - t) * (1 - t),
  power2InOut: (t: number) => (t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2),
  /** loader wave, first leg */
  transition: bezier(0.5, 0, 0.275, 1),
  /** page transition, first leg */
  route: bezier(0.22, 0.28, 0.28, 1),
  /** second leg of both: fast start, long settle */
  settle: bezier(0.2, 1, 0.25, 1),
};

export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
export const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));

/** Cancellable tween. Resolves when finished or when `signal.stopped` turns true. */
export function tween(
  duration: number,
  fn: (p: number) => void,
  e: Ease = ease.linear,
  signal?: { stopped: boolean }
) {
  return new Promise<void>((resolve) => {
    const start = performance.now();
    const tick = (now: number) => {
      if (signal?.stopped) return resolve();
      const raw = Math.min(1, (now - start) / (duration * 1000));
      fn(e(raw));
      if (raw < 1) requestAnimationFrame(tick);
      else resolve();
    };
    requestAnimationFrame(tick);
  });
}

export const wait = (s: number, signal?: { stopped: boolean }) => tween(s, () => {}, ease.linear, signal);

/**
 * Two-leg curved wipe shared by the loader and the page transition.
 * Leg 1 drops the edges to 50 while the centre stays at 100; leg 2 starts
 * 0.65s later and pulls edges and centre to 0.
 */
export function wipeAt(t: number, first: Ease) {
  const LEG = 1.3;
  const OVERLAP = 0.65;
  if (t < OVERLAP) return { edge: lerp(100, 50, first(t / LEG)), control: 100 };
  const e0 = lerp(100, 50, first(OVERLAP / LEG));
  const p = ease.settle(Math.min(1, (t - OVERLAP) / LEG));
  return { edge: lerp(e0, 0, p), control: lerp(100, 0, p) };
}
export const WIPE_DURATION = 1.95;

/* ------------------------------------------------------------------ */
/* scramble text                                                       */
/* ------------------------------------------------------------------ */

const REVEAL_CHARS = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789";
export const OUT_CHARS = "upperAndLowerCase0123456789<>!?_#*+";

const isScramblable = (c: string) => !/[\s.,-]/u.test(c);

/**
 * Typewriter-style scramble reveal: characters appear left to right as
 * random glyphs and lock into place at staggered moments.
 */
export function scrambleReveal(text: string, lockAt = 0.62, spread = 0.34, keep = 0, typeEnd = 0.62) {
  const chars = Array.from(text);
  const lock = chars.map((c, i) => {
    if (!isScramblable(c)) return 0;
    if (i < keep) return 1;
    const s = 43758.5453 * Math.sin(12.9898 * (i + 1) + 78.233 * chars.length);
    return lockAt + (s - Math.floor(s)) * spread;
  });
  return (progress: number) => {
    const frame = Math.floor(48 * progress);
    const shown =
      progress <= 0 ? 0 : Math.min(chars.length, Math.max(1, Math.ceil((progress / typeEnd) * chars.length)));
    return chars
      .slice(0, shown)
      .map((c, i) => {
        if (!isScramblable(c) || progress >= lock[i]) return c;
        let h = Math.imul(i + 1, 0x45d9f3b) ^ Math.imul(frame + 1, 0x27d4eb2d) ^ Math.imul(chars.length, 0x165667b1);
        h ^= h >>> 16;
        h = Math.imul(h, 0x7feb352d);
        h ^= h >>> 15;
        let g = REVEAL_CHARS[(h >>> 0) % REVEAL_CHARS.length];
        if (g.toLowerCase() === c.toLowerCase()) g = REVEAL_CHARS[(REVEAL_CHARS.indexOf(g) + 1) % REVEAL_CHARS.length];
        return g;
      })
      .join("");
  };
}

/** Scramble a string away to nothing: shrinks from the right as random glyphs. */
export function scrambleOut(text: string, progress: number) {
  const n = Math.round(Array.from(text).length * (1 - progress));
  let out = "";
  for (let i = 0; i < n; i++) out += OUT_CHARS[(Math.random() * OUT_CHARS.length) | 0];
  return out;
}

/* label swap used on the 3D signs */

const SIGN_GLYPHS = "ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789#%&/<>-_[]{}";
const signGlyph = (seed: number) =>
  SIGN_GLYPHS[Math.abs(Math.floor(1e4 * Math.sin(999.13 * seed + 0.04 * performance.now()))) % SIGN_GLYPHS.length];

export const SIGN_CYCLE = 3.65;
const SIGN_SCRAMBLE = 1.25;
const K = 0.448;

/**
 * Text for a sign that alternates between labels: each label holds, then
 * scrambles for 1.25s and resolves left to right into the next one.
 */
export function signText(labels: string[], time: number, seedMul = 47, seedAdd = 9) {
  const L = Math.max(...labels.map((l) => l.length));
  const g = Math.floor(time / SIGN_CYCLE);
  const progress = Math.min((time % SIGN_CYCLE) / SIGN_SCRAMBLE, 1);
  const cur = labels[g % labels.length].padEnd(L, " ");
  const nextRaw = labels[(g + 1) % labels.length];
  const next = nextRaw.padEnd(L, " ");
  const nextLen = nextRaw.trimEnd().length;
  const scrambling = progress < 1;
  const seed = seedMul * g + seedAdd;
  const locked = Math.floor(
    L * (scrambling ? (progress <= K ? 0 : 1 - Math.pow(1 - (progress - K) / (1 - K), 3)) : 1)
  );
  const out: string[] = [];
  for (let t = 0; t < L; t++) {
    const n = next[t];
    const c = cur[t];
    if (t >= nextLen) out.push(" ");
    else if (!scrambling || t < locked) out.push(n);
    else if (progress < K) {
      const p = progress / K;
      const r = Math.abs(1e4 * Math.sin(127.1 * (seed + 19 * t + Math.floor(18 * performance.now())))) % 1;
      out.push(c === " " ? " " : r < 0.18 + 0.42 * p ? signGlyph(seed + 13 * t) : c);
    } else if (n === " " && c === " ") out.push(" ");
    else out.push(signGlyph(seed + 13 * t));
  }
  return out.join("").trimEnd();
}
