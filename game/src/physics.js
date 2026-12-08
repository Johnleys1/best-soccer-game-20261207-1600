// Monsoon Cup — ball and player physics: dribbling, kicking, bouncing,
// tackles and goal detection. No rendering here, only movement and rules.

import { PITCH, GOAL_MOUTH, PLAYER_R, BALL_R, clamp, dist } from './config.js';

export function makeBall() {
  return { x: 480, y: 322, vx: 0, vy: 0, z: 0, vz: 0, owner: null, lastTouch: null, looseTimer: 0 };
}

export function makePlayer(team, role, x, y, num) {
  return {
    team, role, num, x, y, vx: 0, vy: 0,
    homeX: x, homeY: y, stamina: 100, sprinting: false,
    pressTimer: 0, // how long this player has been pressing the ball carrier
    kickCooldown: 0, passCooldown: 0, hasBall: false,
  };
}

// Move a player by a direction vector for one tick, applying sprint and stamina.
export function movePlayer(p, dx, dy, dt, wantSprint) {
  const speed = p.role === 'GK' ? 150 : 168;
  const sprinting = wantSprint && p.stamina > 1 && (dx !== 0 || dy !== 0);
  const v = sprinting ? speed * 1.55 : speed;
  p.x = clamp(p.x + dx * v * dt, PITCH.x0 + PLAYER_R, PITCH.x1 - PLAYER_R);
  p.y = clamp(p.y + dy * v * dt, PITCH.y0 + PLAYER_R, PITCH.y1 - PLAYER_R);
  p.sprinting = sprinting;
  p.stamina = clamp(p.stamina + (sprinting ? -30 : 18) * dt, 0, 100);
  if (p.kickCooldown > 0) p.kickCooldown -= dt;
  if (p.passCooldown > 0) p.passCooldown -= dt;
}

// The ball rides at its owner's feet while dribbled.
export function dribbleBall(ball, owner, dx, dy) {
  const ox = dx !== 0 || dy !== 0 ? dx : (owner.team === 'player' ? 1 : -1);
  const oy = dx !== 0 || dy !== 0 ? dy : 0;
  ball.x = owner.x + ox * (PLAYER_R + BALL_R + 1);
  ball.y = owner.y + oy * (PLAYER_R + BALL_R + 1);
  ball.vx = 0; ball.vy = 0; ball.z = 0; ball.vz = 0;
}

// Kick the loose ball: pass (to a teammate's lead point) or shoot (at goal).
export function kickBall(ball, from, tx, ty, power, lift, rng) {
  const dx = tx - ball.x, dy = ty - ball.y;
  const d = Math.max(1, Math.hypot(dx, dy));
  const spread = (rng() - 0.5) * 14; // small human error, same for AI
  const nx = dx / d, ny = dy / d;
  ball.vx = (nx * power) - ny * spread;
  ball.vy = (ny * power) + nx * spread;
  ball.z = 0;
  ball.vz = lift;
  ball.owner = null;
  if (from) { from.hasBall = false; from.kickCooldown = 0.35; }
  ball.lastTouch = from ? from.team : null;
  ball.looseTimer = 0;
}

export function giveBall(ball, player) {
  if (ball.owner) ball.owner.hasBall = false;
  ball.owner = player;
  player.hasBall = true;
  ball.lastTouch = player.team;
  ball.vx = 0; ball.vy = 0; ball.z = 0; ball.vz = 0;
}

export function releaseBall(ball) {
  if (ball.owner) ball.owner.hasBall = false;
  ball.owner = null;
}

// Loose-ball physics: friction, wall bounces, rising/falling shots, goal check.
// Returns 'player' | 'opp' when a goal is scored, otherwise null.
export function stepBall(ball, dt, attackDir) {
  if (ball.owner) return null;
  ball.looseTimer += dt;
  ball.x += ball.vx * dt;
  ball.y += ball.vy * dt;
  // A shot rises: z is height, vz falls back under gravity.
  if (ball.z > 0 || ball.vz !== 0) {
    ball.z += ball.vz * dt;
    ball.vz -= 520 * dt;
    if (ball.z <= 0) { ball.z = 0; ball.vz = 0; }
  }
  const drag = Math.exp(-1.15 * dt);
  ball.vx *= drag; ball.vy *= drag;
  if (Math.hypot(ball.vx, ball.vy) < 6) { ball.vx = 0; ball.vy = 0; }

  const inMouth = ball.y > GOAL_MOUTH.y0 && ball.y < GOAL_MOUTH.y1;
  // Left line: the player's goal is on the left, the opponent's on the right.
  if (ball.x < PITCH.x0 + BALL_R) {
    if (inMouth && ball.z < 26) return 'opp';
    ball.x = PITCH.x0 + BALL_R; ball.vx = Math.abs(ball.vx) * 0.55;
  }
  if (ball.x > PITCH.x1 - BALL_R) {
    if (inMouth && ball.z < 26) return 'player';
    ball.x = PITCH.x1 - BALL_R; ball.vx = -Math.abs(ball.vx) * 0.55;
  }
  if (ball.y < PITCH.y0 + BALL_R) { ball.y = PITCH.y0 + BALL_R; ball.vy = Math.abs(ball.vy) * 0.55; }
  if (ball.y > PITCH.y1 - BALL_R) { ball.y = PITCH.y1 - BALL_R; ball.vy = -Math.abs(ball.vy) * 0.55; }
  return null;
}

// Whoever reaches a slow loose ball first takes it. Keepers collect inside the box.
export function collectLooseBall(ball, players, dt) {
  if (ball.owner) return null;
  const speed = Math.hypot(ball.vx, ball.vy);
  if (speed > 430 && ball.looseTimer < 0.25) return null;
  let best = null, bestD = 1e9;
  for (const p of players) {
    if (p.kickCooldown > 0) continue;
    const d = dist(p.x, p.y, ball.x, ball.y);
    const reach = p.role === 'GK' ? 26 : 19;
    if (d < reach && d < bestD) { best = p; bestD = d; }
  }
  if (best) { giveBall(ball, best); return best; }
  return null;
}

// A defender pressing the carrier for a while wins the ball back.
export function tryTackle(ball, carrier, presser, dt, tackleChance) {
  if (!ball.owner || ball.owner !== carrier) return false;
  if (dist(presser.x, presser.y, carrier.x, carrier.y) > PLAYER_R + 12) {
    presser.pressTimer = 0;
    return false;
  }
  presser.pressTimer += dt;
  if (presser.pressTimer > 0.45 && presser.kickCooldown <= 0) {
    presser.pressTimer = 0;
    // A standing tackle pops the ball loose in front of the presser.
    releaseBall(ball);
    const dx = presser.x - carrier.x, dy = presser.y - carrier.y;
    const d = Math.max(1, Math.hypot(dx, dy));
    ball.vx = (dx / d) * 190; ball.vy = (dy / d) * 190;
    ball.looseTimer = 0;
    presser.kickCooldown = 0.5;
    return true;
  }
  return false;
}

export { PITCH };
