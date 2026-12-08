// Monsoon Cup — shared constants, teams and difficulty.
// A rainy night 5-a-side soccer game under floodlights.

export const VIEW_W = 960;
export const VIEW_H = 600;
export const HUD_H = 52;

// The pitch rectangle (the stands and rain live outside it).
export const PITCH = { x0: 34, y0: 78, x1: 926, y1: 566 };
export const GOAL_MOUTH = { y0: 252, y1: 348 }; // goal mouth opening on each end line
export const GOAL_DEPTH = 18;

export const MATCH_SECONDS = 90; // one period, real seconds
export const PENALTY_ROUNDS = 5;

export const TEAMS = {
  player: { key: 'player', name: 'Jakarta Monsoon', short: 'JKT', color: '#19c8e8', trim: '#eafcff', dark: '#0a7d99' },
  semi: { key: 'semi', name: 'Bandung Storm', short: 'BDG', color: '#ff8c2e', trim: '#fff3e2', dark: '#a34d00' },
  final: { key: 'final', name: 'Surabaya Tide', short: 'SBY', color: '#a678ff', trim: '#f4edff', dark: '#5b2ea6' },
};

export const DIFFICULTY = {
  easy: { label: 'Mudah', aiSpeed: 138, aiReact: 0.55, aiPass: 0.45, keeper: 0.55, tackle: 0.35 },
  normal: { label: 'Normal', aiSpeed: 168, aiReact: 0.85, aiPass: 0.75, keeper: 0.8, tackle: 0.6 },
};

// Five-a-side shape: one keeper, two defenders, two forwards.
// Spots are fractions of the pitch; the away side mirrors them.
export const FORMATION = [
  { role: 'GK', fx: 0.04, fy: 0.50 },
  { role: 'DF', fx: 0.26, fy: 0.28 },
  { role: 'DF', fx: 0.26, fy: 0.72 },
  { role: 'FW', fx: 0.52, fy: 0.30 },
  { role: 'FW', fx: 0.52, fy: 0.70 },
];

export const PLAYER_R = 13;
export const BALL_R = 7;
export const BASE_SPEED = 168;
export const SPRINT_MULT = 1.55;
export const DRIBBLE_SPEED = 150;

// Deterministic random source so screenshots and self-tests repeat.
export function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function clamp(v, lo, hi) { return v < lo ? lo : v > hi ? hi : v; }
export function lerp(a, b, t) { return a + (b - a) * t; }
export function dist(ax, ay, bx, by) { return Math.hypot(ax - bx, ay - by); }
export function fmtClock(secondsLeft) {
  // Show the match clock as soccer minutes: 90 real seconds = a 90-minute match.
  const elapsed = MATCH_SECONDS - Math.max(0, secondsLeft);
  const m = Math.floor(elapsed);
  const s = Math.floor((elapsed - m) * 60);
  return String(m).padStart(2, '0') + ':' + String(s).padStart(2, '0');
}
