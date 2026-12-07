// The pitch: geometry, markings, goals and the kickoff formations.
// Nothing here draws; render.js reads these numbers to paint the pitch.

import { CONFIG } from './config.js';

export const PITCH = CONFIG.pitch;

// The centre spot of the pitch, where every kickoff starts.
export function pitchCentre() {
  return {
    x: (PITCH.left + PITCH.right) / 2,
    y: (PITCH.top + PITCH.bottom) / 2,
  };
}

// Goal mouth centres, in canvas pixels. Home attacks right, away attacks left.
export function goalMouth(team) {
  const midY = (PITCH.top + PITCH.bottom) / 2;
  if (team === 'home') {
    return { x: PITCH.right, y: midY };
  }
  return { x: PITCH.left, y: midY };
}

// The goal each team defends.
export function ownGoalMouth(team) {
  return team === 'home' ? goalMouth('away') : goalMouth('home');
}

export function goalMouthTop(team) {
  return goalMouth(team).y - CONFIG.goalHalfWidth;
}

export function goalMouthBottom(team) {
  return goalMouth(team).y + CONFIG.goalHalfWidth;
}

// Kickoff formation spots for one team: goalkeeper, two defenders, two forwards.
// `attackingRight` flips the shape so each side starts on its own half.
export function kickoffSpots(team) {
  const w = PITCH.right - PITCH.left;
  const h = PITCH.bottom - PITCH.top;
  const cx = PITCH.left + w / 2;
  const cy = PITCH.top + h / 2;
  const dir = team === 'home' ? -1 : 1; // home lines up on the left half
  const base = [
    { role: 'GK', dx: -0.46, dy: 0.0 },
    { role: 'DF', dx: -0.30, dy: -0.24 },
    { role: 'DF', dx: -0.30, dy: 0.24 },
    { role: 'FW', dx: -0.13, dy: -0.14 },
    { role: 'FW', dx: -0.13, dy: 0.14 },
  ];
  return base.map((spot, i) => ({
    role: spot.role,
    number: i + 1,
    x: cx + dir * spot.dx * w,
    y: cy + spot.dy * h,
  }));
}

// Keep a player inside the pitch plus a small margin behind each goal line.
export function clampPlayerToPitch(x, y) {
  const margin = 14;
  return {
    x: Math.max(PITCH.left - margin, Math.min(PITCH.right + margin, x)),
    y: Math.max(PITCH.top, Math.min(PITCH.bottom, y)),
  };
}

// Where the ball left the field, for a kick-in: 'top', 'bottom', 'left' or 'right'.
export function outOfBoundsSide(ball) {
  if (ball.y < PITCH.top) return 'top';
  if (ball.y > PITCH.bottom) return 'bottom';
  if (ball.x < PITCH.left) return 'left';
  if (ball.x > PITCH.right) return 'right';
  return null;
}

// True when the ball is between the posts of `team`'s goal mouth.
export function betweenPosts(ball, team) {
  const y = ball.y;
  return y > goalMouthTop(team) && y < goalMouthBottom(team);
}

// The nearest in-bounds point to where the ball went out.
export function nearestInBoundsPoint(x, y) {
  return {
    x: Math.max(PITCH.left + 26, Math.min(PITCH.right - 26, x)),
    y: Math.max(PITCH.top + 26, Math.min(PITCH.bottom - 26, y)),
  };
}

// A deterministic shuffle-free spread used by the screenshot scenes.
export function spreadSpots(count, seed) {
  let s = seed >>> 0;
  const spots = [];
  for (let i = 0; i < count; i++) {
    s = (s * 1664525 + 1013904223) >>> 0;
    const fx = ((s >>> 8) % 1000) / 1000;
    s = (s * 1664525 + 1013904223) >>> 0;
    const fy = ((s >>> 8) % 1000) / 1000;
    spots.push({
      x: PITCH.left + 60 + fx * (PITCH.right - PITCH.left - 120),
      y: PITCH.top + 40 + fy * (PITCH.bottom - PITCH.top - 80),
    });
  }
  return spots;
}
