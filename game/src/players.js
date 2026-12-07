// The players: two 5-a-side teams, dribbling, passing, shooting, tackling,
// stamina, and the AI that presses, tracks back, shoots and dives in goal.

import { CONFIG } from './config.js';
import { PITCH, kickoffSpots, clampPlayerToPitch, goalMouth, ownGoalMouth, nearestInBoundsPoint } from './world.js';
import { kickBall } from './ball.js';

export function createPlayer(team, role, number, x, y) {
  return {
    team,
    role,
    number,
    x,
    y,
    vx: 0,
    vy: 0,
    homeX: x,
    homeY: y,
    facingX: team === 'home' ? 1 : -1,
    facingY: 0,
    stamina: CONFIG.staminaMax,
    sprinting: false,
    diveT: 0, // >0 while the goalkeeper is diving
    diveX: 0,
    diveY: 0,
    kickCooldown: 0,
    isControlled: false,
  };
}

export function createTeams() {
  const home = kickoffSpots('home').map((s) => createPlayer('home', s.role, s.number, s.x, s.y));
  const away = kickoffSpots('away').map((s) => createPlayer('away', s.role, s.number, s.x, s.y));
  return { home, away };
}

export function allPlayers(game) {
  return game.home.concat(game.away);
}

export function teamOf(game, team) {
  return team === 'home' ? game.home : game.away;
}

export function opponentsOf(game, team) {
  return team === 'home' ? game.away : game.home;
}

// The goalkeeper of a team.
export function goalkeeperOf(game, team) {
  return teamOf(game, team).find((p) => p.role === 'GK');
}

// Move a player toward a point at a given speed, facing the way it moves.
export function moveToward(player, tx, ty, speed, dt) {
  const dx = tx - player.x;
  const dy = ty - player.y;
  const dist = Math.hypot(dx, dy);
  if (dist < 2) {
    player.vx = 0;
    player.vy = 0;
    return true;
  }
  const step = Math.min(dist, speed * dt);
  player.x += (dx / dist) * step;
  player.y += (dy / dist) * step;
  player.facingX = dx / dist;
  player.facingY = dy / dist;
  player.vx = (dx / dist) * speed;
  player.vy = (dy / dist) * speed;
  const clamped = clampPlayerToPitch(player.x, player.y);
  player.x = clamped.x;
  player.y = clamped.y;
  return false;
}

// Pick the controlled player: the home outfield player nearest the ball.
export function pickControlled(game) {
  let best = null;
  let bestDist = Infinity;
  for (const p of game.home) {
    if (p.role === 'GK') continue;
    const d = Math.hypot(p.x - game.ball.x, p.y - game.ball.y);
    if (d < bestDist) {
      bestDist = d;
      best = p;
    }
  }
  if (!best) best = game.home[0];
  for (const p of game.home) p.isControlled = false;
  best.isControlled = true;
  game.controlled = best;
}

// The best pass target: the outfield teammate furthest forward with the
// clearest lane. The goalkeeper never takes a pass (a back-pass to the
// keeper invites exactly the mistake the AI would then make).
export function bestPassTarget(game, passer) {
  const mates = teamOf(game, passer.team).filter((p) => p !== passer && p.role !== 'GK');
  const dir = passer.team === 'home' ? 1 : -1;
  let best = null;
  let bestScore = -Infinity;
  for (const m of mates) {
    const forward = (m.x - passer.x) * dir;
    let openness = 0;
    for (const opp of opponentsOf(game, passer.team)) {
      openness += Math.hypot(m.x - opp.x, m.y - opp.y);
    }
    const dist = Math.hypot(m.x - passer.x, m.y - passer.y);
    const score = forward * 1.4 + openness * 0.35 - dist * 0.25;
    if (score > bestScore) {
      bestScore = score;
      best = m;
    }
  }
  return best;
}

// Pass to the best-placed teammate; the ball travels and lands at their feet.
export function passBall(game, passer) {
  const target = bestPassTarget(game, passer);
  if (!target) return false;
  const dx = target.x - game.ball.x;
  const dy = target.y - game.ball.y;
  const dist = Math.hypot(dx, dy) || 1;
  const speed = dist / CONFIG.passTravelSeconds;
  kickBall(game.ball, (dx / dist) * speed, (dy / dist) * speed, 0, passer.team);
  game.ball.passTarget = target;
  game.ball.shotBy = null;
  return true;
}

// Shoot at the opponent's goal. Power 0..1 sets speed and lift.
export function shootBall(game, shooter, power) {
  const mouth = goalMouth(shooter.team);
  const aimY = mouth.y + (shooter.facingY * 26 + (Math.random() - 0.5) * 22);
  const dx = mouth.x - game.ball.x;
  const dy = aimY - game.ball.y;
  const dist = Math.hypot(dx, dy) || 1;
  const speed = CONFIG.shotBaseSpeed + CONFIG.shotExtraSpeed * power;
  kickBall(game.ball, (dx / dist) * speed, (dy / dist) * speed, CONFIG.shotLift * power + 40, shooter.team);
  game.ball.shotBy = shooter.team;
  shooter.kickCooldown = 0.35;
}

// One frame of the controlled (human) player: move, sprint, pass, shoot.
export function updateControlled(game, input, dt) {
  const p = game.controlled;
  if (!p) return;
  const wantSprint = input.sprint && p.stamina > CONFIG.staminaMinToSprint && (input.moveX !== 0 || input.moveY !== 0);
  p.sprinting = wantSprint;
  if (wantSprint) {
    p.stamina = Math.max(0, p.stamina - CONFIG.staminaDrainPerSecond * dt);
  } else {
    p.stamina = Math.min(CONFIG.staminaMax, p.stamina + CONFIG.staminaRegenPerSecond * dt);
  }
  const speed = CONFIG.playerSpeed * (wantSprint ? CONFIG.sprintMultiplier : 1);
  p.x += input.moveX * speed * dt;
  p.y += input.moveY * speed * dt;
  if (input.moveX !== 0 || input.moveY !== 0) {
    p.facingX = input.moveX;
    p.facingY = input.moveY;
    p.vx = input.moveX * speed;
    p.vy = input.moveY * speed;
  } else {
    p.vx = 0;
    p.vy = 0;
  }
  const clamped = clampPlayerToPitch(p.x, p.y);
  p.x = clamped.x;
  p.y = clamped.y;
  p.kickCooldown = Math.max(0, p.kickCooldown - dt);

  const hasBall = game.ball.carrier === p;
  if (hasBall && p.kickCooldown <= 0) {
    if (input.pressed && (input.pressed.has('x') || input.pressed.has('k'))) {
      passBall(game, p);
      game.audioKick();
    }
  }
  // Shot charging is handled by main.js (it owns the power bar); here we
  // only track that the key is held so the bar can draw.
  game.charging = hasBall && input.shootHeld;
}

// One frame of AI for every player that is not the controlled one.
export function updateAi(game, dt) {
  const ball = game.ball;
  for (const p of allPlayers(game)) {
    if (p.isControlled) continue;
    p.kickCooldown = Math.max(0, p.kickCooldown - dt);
    if (p.role === 'GK') {
      updateGoalkeeper(game, p, dt);
      continue;
    }
    const hasBall = ball.carrier === p;
    if (hasBall) {
      updateCarrierAi(game, p, dt);
    } else if (ball.passTarget === p) {
      // A pass is coming to this player: move to meet the ball.
      moveToward(p, ball.x, ball.y, CONFIG.playerSpeed * 0.95, dt);
    } else if (ball.carrier && ball.carrier.team === p.team) {
      updateSupportAi(game, p, dt);
    } else {
      updateDefenceAi(game, p, dt);
    }
  }
}

// The carrier dribbles at goal, passes when pressed, shoots when close.
export function updateCarrierAi(game, p, dt) {
  const ball = game.ball;
  const mouth = goalMouth(p.team);
  const distToGoal = Math.hypot(mouth.x - p.x, mouth.y - p.y);
  const nearestOpp = nearestOpponent(game, p);
  const pressed = nearestOpp && Math.hypot(nearestOpp.x - p.x, nearestOpp.y - p.y) < 70;

  if (p.team === 'away' && distToGoal < CONFIG.shootRange && p.kickCooldown <= 0) {
    shootBall(game, p, 0.55 + Math.random() * 0.35);
    game.audioKick();
    return;
  }
  if (pressed && Math.random() < dt * 2.2) {
    if (passBall(game, p)) {
      game.audioKick();
      return;
    }
  }
  const speed = CONFIG.playerSpeed * 0.82;
  const ax = mouth.x - p.x;
  const ay = (mouth.y - p.y) * 0.55;
  const len = Math.hypot(ax, ay) || 1;
  moveToward(p, p.x + (ax / len) * 40, p.y + (ay / len) * 40, speed, dt);
  // Keep the dribble inside the pitch.
  const clamped = clampPlayerToPitch(p.x, p.y);
  p.x = clamped.x;
  p.y = clamped.y;
}

// Teammates of the carrier push up and offer a passing lane.
export function updateSupportAi(game, p, dt) {
  const ball = game.ball;
  const dir = p.team === 'home' ? 1 : -1;
  const tx = clamp(p.homeX + (ball.x - (PITCH.left + PITCH.right) / 2) * 0.45 + dir * 60, PITCH.left + 30, PITCH.right - 30);
  const ty = clamp(p.homeY + (ball.y - (PITCH.top + PITCH.bottom) / 2) * 0.3, PITCH.top + 30, PITCH.bottom - 30);
  moveToward(p, tx, ty, CONFIG.playerSpeed * 0.62, dt);
}

// Defenders press the carrier; the nearest chases, the rest track back.
export function updateDefenceAi(game, p, dt) {
  const ball = game.ball;
  const mates = teamOf(game, p.team);
  let nearest = null;
  let nearestDist = Infinity;
  for (const m of mates) {
    if (m.role === 'GK') continue;
    const d = Math.hypot(m.x - ball.x, m.y - ball.y);
    if (d < nearestDist) {
      nearestDist = d;
      nearest = m;
    }
  }
  if (nearest === p) {
    const speed = CONFIG.playerSpeed * (ball.carrier ? 0.98 : 0.85);
    moveToward(p, ball.x, ball.y, speed, dt);
  } else {
    const dir = p.team === 'home' ? 1 : -1;
    const tx = clamp(p.homeX + (ball.x - (PITCH.left + PITCH.right) / 2) * 0.4, PITCH.left + 30, PITCH.right - 30);
    const ty = clamp(p.homeY + (ball.y - (PITCH.top + PITCH.bottom) / 2) * 0.35, PITCH.top + 30, PITCH.bottom - 30);
    moveToward(p, tx, ty, CONFIG.playerSpeed * 0.7, dt);
  }
}

// The goalkeeper shuffles along the goal line, dives at shots, punts after a save.
export function updateGoalkeeper(game, p, dt) {
  const ball = game.ball;
  const mouth = ownGoalMouth(p.team);
  const standX = mouth.x + (p.team === 'home' ? -26 : 26);
  if (p.diveT > 0) {
    p.diveT -= dt;
    p.x += p.diveX * dt;
    p.y += p.diveY * dt;
    return;
  }
  const shotIncoming = ball.shotBy && ball.shotBy !== p.team && !ball.carrier;
  const ballNear = Math.abs(ball.x - mouth.x) < 260;
  if (shotIncoming && ballNear) {
    // Dive toward the ball's line.
    const dy = ball.y - p.y;
    p.diveT = 0.45;
    p.diveX = (mouth.x - p.x) * 2.2;
    p.diveY = Math.sign(dy || 1) * 300;
    return;
  }
  const targetY = clamp(ball.y, (PITCH.top + PITCH.bottom) / 2 - 90, (PITCH.top + PITCH.bottom) / 2 + 90);
  moveToward(p, standX, targetY, CONFIG.playerSpeed * 0.8, dt);
  // A save: the keeper smothers a slow ball and punts it upfield.
  if (!ball.carrier && ball.z < 12 && Math.hypot(ball.x - p.x, ball.y - p.y) < 24) {
    const dir = p.team === 'home' ? 1 : -1;
    kickBall(ball, dir * 420, (Math.random() - 0.5) * 260, 60, p.team);
    ball.shotBy = null;
    game.audioKick();
  }
}

// Tackles: a defender running into the carrier pokes the ball loose.
export function resolveTackles(game) {
  const ball = game.ball;
  if (!ball.carrier) return;
  const carrier = ball.carrier;
  for (const opp of opponentsOf(game, carrier.team)) {
    const d = Math.hypot(opp.x - carrier.x, opp.y - carrier.y);
    if (d < CONFIG.tackleRadius && opp.kickCooldown <= 0) {
      const oppSpeed = Math.hypot(opp.vx, opp.vy);
      const carrierSpeed = Math.hypot(carrier.vx, carrier.vy);
      if (oppSpeed > carrierSpeed * 0.9 || Math.random() < 0.35) {
        const angle = Math.atan2(carrier.y - opp.y, carrier.x - opp.x) + (Math.random() - 0.5) * 1.2;
        kickBall(ball, Math.cos(angle) * 260, Math.sin(angle) * 260, 0, opp.team);
        ball.shotBy = null;
        opp.kickCooldown = 0.5;
        game.audioKick();
        return;
      }
    }
  }
}

// Pickups: a loose ball close to a player becomes theirs.
export function resolvePickups(game) {
  const ball = game.ball;
  if (ball.carrier || ball.z > 14) return;
  if (ball.passTarget) {
    const t = ball.passTarget;
    if (Math.hypot(ball.x - t.x, ball.y - t.y) < 20 || Math.hypot(ball.vx, ball.vy) < 40) {
      ball.carrier = t;
      ball.passTarget = null;
      ball.lastTouch = t.team;
      if (t.team === 'home') pickControlled(game);
      return;
    }
    // The pass is still travelling: nobody else may take it, so the
    // passer cannot catch their own pass straight back.
    return;
  }
  let best = null;
  let bestDist = CONFIG.controlRadius + 8;
  for (const p of allPlayers(game)) {
    if (p.role === 'GK' && Math.hypot(ball.vx, ball.vy) > 320) continue;
    const d = Math.hypot(ball.x - p.x, ball.y - p.y);
    if (d < bestDist) {
      bestDist = d;
      best = p;
    }
  }
  if (best) {
    ball.carrier = best;
    ball.passTarget = null;
    ball.lastTouch = best.team;
    if (best.team === 'home') pickControlled(game);
  }
}

export function nearestOpponent(game, p) {
  let best = null;
  let bestDist = Infinity;
  for (const opp of opponentsOf(game, p.team)) {
    const d = Math.hypot(opp.x - p.x, opp.y - p.y);
    if (d < bestDist) {
      bestDist = d;
      best = opp;
    }
  }
  return best;
}

// After a kick-in, the ball goes to the nearest player of the team that
// did not touch it last, standing at the touch point.
export function giveKickIn(game, x, y) {
  const point = nearestInBoundsPoint(x, y);
  const team = game.ball.lastTouch === 'home' ? 'away' : 'home';
  let best = null;
  let bestDist = Infinity;
  for (const p of teamOf(game, team)) {
    const d = Math.hypot(p.x - point.x, p.y - point.y);
    if (d < bestDist) {
      bestDist = d;
      best = p;
    }
  }
  if (best) {
    best.x = point.x;
    best.y = point.y;
    game.ball.x = point.x;
    game.ball.y = point.y;
    game.ball.z = 0;
    game.ball.vx = 0;
    game.ball.vy = 0;
    game.ball.vz = 0;
    game.ball.carrier = best;
    game.ball.passTarget = null;
    game.ball.lastTouch = team;
    if (team === 'home') pickControlled(game);
  }
}

function clamp(v, lo, hi) {
  return Math.max(lo, Math.min(hi, v));
}
