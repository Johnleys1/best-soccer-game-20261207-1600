// Monsoon Cup — opponent AI. The AI really plays: it dribbles up the pitch,
// PASSES to a better-placed teammate when pressed or when a lane opens,
// presses in pairs when defending, holds its shape off the ball, and the
// keeper tracks the ball and dives across the mouth on shots.

import { PITCH, GOAL_MOUTH, FORMATION, clamp, dist } from './config.js';
import { movePlayer, kickBall, dribbleBall } from './physics.js';

function goalTarget(team, ballY, attackRight) {
  // Aim inside the mouth, drifting with the ball's height on the pitch.
  const t = clamp((ballY - GOAL_MOUTH.y0) / (GOAL_MOUTH.y1 - GOAL_MOUTH.y0), 0, 1);
  const y = GOAL_MOUTH.y0 + 14 + t * (GOAL_MOUTH.y1 - GOAL_MOUTH.y0 - 28);
  return { x: attackRight ? PITCH.x1 : PITCH.x0, y };
}

// Pick the teammate the pass should go to: the one furthest up the pitch
// who is not tightly marked, preferring a forward lane.
function pickPassTarget(holder, mates, foes, rng) {
  let best = null, bestScore = -1e9;
  for (const m of mates) {
    if (m === holder || m.role === 'GK') continue;
    const forward = holder.team === 'opp' ? -(m.x - holder.x) : (m.x - holder.x);
    let nearestFoe = 1e9;
    for (const f of foes) nearestFoe = Math.min(nearestFoe, dist(f.x, f.y, m.x, m.y));
    const score = forward * 1.6 + Math.min(nearestFoe, 220) + rng() * 40;
    if (score > bestScore) { bestScore = score; best = m; }
  }
  return best;
}

function nearestTo(players, x, y) {
  let best = null, bestD = 1e9;
  for (const p of players) {
    const d = dist(p.x, p.y, x, y);
    if (d < bestD) { bestD = d; best = p; }
  }
  return best;
}

// Drive one AI-controlled player for a tick. `side` is 'player' when the
// demo/self-test drives the human team with the same brain.
export function aiDrivePlayer(p, G, dt) {
  const ball = G.ball;
  const mates = G.players.filter((q) => q.team === p.team);
  const foes = G.players.filter((q) => q.team !== p.team);
  const diff = G.difficulty;
  const attackRight = p.team === 'player'; // human team attacks right; AI attacks left
  const goalX = attackRight ? PITCH.x1 : PITCH.x0;
  const ownGoalX = attackRight ? PITCH.x0 : PITCH.x1;
  const rng = G.rng;

  // --- Keeper: stay on the line, shuffle with the ball, dive on fast shots.
  if (p.role === 'GK') {
    const guardX = ownGoalX + (attackRight ? 26 : -26);
    const wantY = clamp(ball.y, GOAL_MOUTH.y0 + 8, GOAL_MOUTH.y1 - 8);
    const ballSpeed = Math.hypot(ball.vx, ball.vy);
    const diving = !ball.owner && ballSpeed > 380 &&
      ((attackRight && ball.vx < 0 && ball.x < PITCH.x0 + 260) ||
       (!attackRight && ball.vx > 0 && ball.x > PITCH.x1 - 260));
    const speed = diving ? 1.6 : 1.0;
    const dx = clamp((guardX - p.x) / 40, -1, 1) * speed;
    const dy = clamp((wantY - p.y) / 40, -1, 1) * speed;
    movePlayer(p, dx, dy, dt, false);
    return;
  }

  // --- With the ball: dribble toward goal, pass when pressed or on schedule.
  if (ball.owner === p) {
    const nearestFoeD = Math.min(...foes.map((f) => dist(f.x, f.y, p.x, p.y)));
    p.passTimer = (p.passTimer ?? 1.2) - dt;
    const laneOpen = p.passTimer <= 0 || nearestFoeD < 46;
    if (laneOpen && p.passCooldown <= 0) {
      const target = pickPassTarget(p, mates, foes, rng);
      if (target && rng() < diff.aiPass) {
        const leadX = target.x + (attackRight ? 26 : -26);
        kickBall(ball, p, leadX, target.y, 500, 0, rng);
        p.passTimer = 1.4 + rng() * 1.2;
        return;
      }
      p.passTimer = 0.8 + rng() * 0.8;
    }
    // Shoot from range when the goal is close and the lane is clear.
    const goalD = Math.abs(goalX - p.x);
    if (goalD < 250 && Math.abs(p.y - 322) < 150 && p.kickCooldown <= 0 && rng() < 0.02) {
      const t = goalTarget(p.team, p.y, attackRight);
      kickBall(ball, p, t.x, t.y, 640, 150 + rng() * 90, rng);
      G.tournament.stats.shots[p.team === 'player' ? 'player' : 'opp']++;
      return;
    }
    // Dribble: toward goal, steering around the nearest defender.
    let dx = attackRight ? 1 : -1, dy = 0;
    const foe = nearestTo(foes, p.x, p.y);
    if (foe && dist(foe.x, foe.y, p.x, p.y) < 60) {
      dy = p.y < foe.y ? -0.9 : 0.9;
      if (Math.abs(p.y - 322) > 120) dy = p.y > 322 ? -0.9 : 0.9;
    } else {
      dy = clamp((322 - p.y) / 240, -0.5, 0.5);
    }
    movePlayer(p, dx, dy, dt, false);
    dribbleBall(ball, p, dx, dy);
    return;
  }

  // --- Our team has the ball: make runs into space.
  if (ball.owner && ball.owner.team === p.team) {
    const spot = supportSpot(p, ball, attackRight);
    const dx = clamp((spot.x - p.x) / 60, -1, 1);
    const dy = clamp((spot.y - p.y) / 60, -1, 1);
    movePlayer(p, dx * 0.7, dy * 0.7, dt, false);
    return;
  }

  // --- Defending: the two nearest press, the rest hold a compact shape.
  const ranked = [...mates].filter((q) => q.role !== 'GK')
    .sort((a, b) => dist(a.x, a.y, ball.x, ball.y) - dist(b.x, b.y, ball.x, ball.y));
  const pressing = ranked[0] === p || ranked[1] === p;
  if (pressing) {
    const dx = clamp((ball.x - p.x) / 50, -1, 1);
    const dy = clamp((ball.y - p.y) / 50, -1, 1);
    movePlayer(p, dx, dy, dt, dist(p.x, p.y, ball.x, ball.y) > 160);
  } else {
    const fx = FORMATION[p.num - 1].fx, fy = FORMATION[p.num - 1].fy;
    const shapeX = attackRight
      ? PITCH.x0 + (1 - fx) * (PITCH.x1 - PITCH.x0)
      : PITCH.x0 + fx * (PITCH.x1 - PITCH.x0);
    const shapeY = PITCH.y0 + fy * (PITCH.y1 - PITCH.y0);
    const pull = clamp((ball.x - 480) / 480, -1, 1) * 46;
    const dx = clamp((shapeX + pull - p.x) / 60, -1, 1);
    const dy = clamp((shapeY - p.y) / 60, -1, 1);
    movePlayer(p, dx * 0.6, dy * 0.6, dt, false);
  }
}

// Where a teammate without the ball should run: ahead of the ball, wide.
function supportSpot(p, ball, attackRight) {
  const dir = attackRight ? 1 : -1;
  const f = FORMATION[p.num - 1];
  return {
    x: clamp(ball.x + dir * (90 + f.fx * 130), PITCH.x0 + 30, PITCH.x1 - 30),
    y: clamp(f.fy < 0.5 ? ball.y - 110 : ball.y + 110, PITCH.y0 + 30, PITCH.y1 - 30),
  };
}
