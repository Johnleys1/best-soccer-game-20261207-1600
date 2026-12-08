// The match itself, with no drawing and no browser in it: two 5-a-side teams, a
// ball with height and spin-free physics, dribbling, passing, shooting, steals,
// stamina, a goalkeeper that tracks the ball, a countdown clock and a full-time
// whistle. step() advances one fixed step and returns what happened as bit
// flags, so the caller can react without the world knowing about screens or
// sound. The human side is driven through `control`; the Foxes and the Owls'
// off-ball players are driven by decide().

import { BALL, DIFFICULTY, FIELD, GOAL, MATCH_LENGTHS, PLAYER, STEP } from './config.js';

export const EVENT_GOAL = 1;
export const EVENT_FULLTIME = 2;
export const EVENT_SHOT = 4;
export const EVENT_KICK = 8;
export const EVENT_STEAL = 16;
export const EVENT_SAVE = 32;

const GRAVITY = 520;
const GOAL_LINE_L = FIELD.pitch.x;
const GOAL_LINE_R = FIELD.pitch.x + FIELD.pitch.width;
const CENTRE_Y = FIELD.pitch.y + FIELD.pitch.height / 2;
const MOUTH_HALF = FIELD.goalMouth / 2;

/** Formation anchors as fractions of the pitch: the Owls attack right. */
const ANCHORS = [
  { role: 'GK', x: 0.04, y: 0.5, num: 1 },
  { role: 'DF', x: 0.22, y: 0.26, num: 2 },
  { role: 'DF', x: 0.22, y: 0.74, num: 3 },
  { role: 'MF', x: 0.42, y: 0.5, num: 4 },
  { role: 'FW', x: 0.62, y: 0.5, num: 5 },
];

const CONFETTI_COLORS = ['#f5b942', '#2dd4bf', '#f8fafc', '#f472b6', '#a78bfa'];

function clamp(value, min, max) {
  return value < min ? min : value > max ? max : value;
}

function dist(ax, ay, bx, by) {
  return Math.hypot(ax - bx, ay - by);
}

function makePlayer(team, anchor, index) {
  return {
    team,
    role: anchor.role,
    num: anchor.num,
    index,
    x: 0,
    y: 0,
    vx: 0,
    vy: 0,
    fx: team === 0 ? 1 : -1,
    fy: 0,
    stamina: PLAYER.staminaMax,
    sprinting: false,
    diving: false,
    aiTimer: 0,
    targetX: 0,
    targetY: 0,
    pressTimer: 0,
    collectCooldown: 0,
    gkHold: 0,
  };
}

export function createWorld(random) {
  const players = [];
  for (let team = 0; team < 2; team += 1) {
    for (let i = 0; i < 5; i += 1) players.push(makePlayer(team, ANCHORS[i], team * 5 + i));
  }
  const ball = { x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, owner: null };
  const state = {
    players,
    ball,
    score: [0, 0],
    clock: MATCH_LENGTHS[1],
    matchLength: MATCH_LENGTHS[1],
    difficulty: 1,
    phase: 'kickoff',
    phaseTimer: GOAL.kickoffSeconds,
    kickoffTeam: 0,
    controlled: 4,
    lastTouch: 0,
    shots: [0, 0],
    possession: [0, 0],
    excitement: 0,
    particles: [],
    goalText: '',
    attract: false,
    time: 0,
  };

  function anchorOf(player) {
    const a = ANCHORS[player.index % 5];
    const fx = player.team === 0 ? a.x : 1 - a.x;
    return {
      x: FIELD.pitch.x + fx * FIELD.pitch.width,
      y: FIELD.pitch.y + a.y * FIELD.pitch.height,
    };
  }

  function placeForKickoff(team) {
    for (const p of players) {
      const a = anchorOf(p);
      p.x = a.x;
      p.y = a.y;
      p.vx = 0;
      p.vy = 0;
      p.fx = p.team === 0 ? 1 : -1;
      p.fy = 0;
      p.pressTimer = 0;
      p.collectCooldown = 0;
      p.gkHold = 0;
      p.targetX = a.x;
      p.targetY = a.y;
    }
    // The kickoff team's forward starts on the ball at the centre spot.
    const kicker = players[team * 5 + 4];
    kicker.x = FIELD.pitch.x + FIELD.pitch.width / 2 - (team === 0 ? 30 : -30);
    kicker.y = CENTRE_Y;
    ball.x = FIELD.pitch.x + FIELD.pitch.width / 2;
    ball.y = CENTRE_Y;
    ball.z = 0;
    ball.vx = 0;
    ball.vy = 0;
    ball.vz = 0;
    ball.owner = kicker;
    state.lastTouch = team;
  }

  function reset(difficulty, lengthIndex) {
    state.difficulty = difficulty;
    state.matchLength = MATCH_LENGTHS[lengthIndex];
    state.clock = state.matchLength;
    state.score = [0, 0];
    state.shots = [0, 0];
    state.possession = [0, 0];
    state.excitement = 0;
    state.particles = [];
    state.goalText = '';
    state.kickoffTeam = 0;
    state.controlled = 4;
    placeForKickoff(0);
    state.phase = 'kickoff';
    state.phaseTimer = GOAL.kickoffSeconds;
  }

  function goalFor(team) {
    return team === 0 ? GOAL_LINE_R : GOAL_LINE_L;
  }

  function spawnConfetti(x, y) {
    for (let i = 0; i < 90 && state.particles.length < 180; i += 1) {
      state.particles.push({
        x,
        y,
        vx: (random() - 0.5) * 420,
        vy: -random() * 380 - 40,
        life: 1.4 + random() * 0.8,
        color: CONFETTI_COLORS[Math.floor(random() * CONFETTI_COLORS.length)],
      });
    }
  }

  function concedeGoal(scoringTeam) {
    state.score[scoringTeam] += 1;
    state.excitement = 1;
    state.goalText = scoringTeam === 0 ? 'GOAL! AMBER OWLS' : 'GOAL! TEAL FOXES';
    const gx = scoringTeam === 0 ? GOAL_LINE_R : GOAL_LINE_L;
    spawnConfetti(gx, CENTRE_Y);
    state.phase = 'goal';
    state.phaseTimer = GOAL.celebrateSeconds;
    state.kickoffTeam = 1 - scoringTeam;
    ball.owner = null;
    ball.vx = 0;
    ball.vy = 0;
    ball.vz = 0;
  }

  /** Best teammate to pass to: aligned with `dir`, open, and ahead of the passer. */
  function bestPassTarget(passer, dir) {
    let best = null;
    let bestScore = -Infinity;
    for (const mate of players) {
      if (mate.team !== passer.team || mate === passer) continue;
      const dx = mate.x - passer.x;
      const dy = mate.y - passer.y;
      const d = Math.hypot(dx, dy) || 1;
      const align = (dx * dir.x + dy * dir.y) / d;
      const ahead = mate.team === 0 ? dx : -dx;
      let open = 0;
      for (const opp of players) {
        if (opp.team !== passer.team) open += dist(mate.x, mate.y, opp.x, opp.y) < 70 ? -1 : 0;
      }
      const score = align * 2 + ahead / 400 + open * 0.6 - d / 900;
      if (score > bestScore) {
        bestScore = score;
        best = mate;
      }
    }
    return best;
  }

  function passBall(passer, dir) {
    const target = bestPassTarget(passer, dir);
    if (!target) return false;
    const dx = target.x - passer.x;
    const dy = target.y - passer.y;
    const d = Math.hypot(dx, dy) || 1;
    const lead = 0.32;
    const tx = target.x + target.vx * lead;
    const ty = target.y + target.vy * lead;
    const tdx = tx - passer.x;
    const tdy = ty - passer.y;
    const td = Math.hypot(tdx, tdy) || 1;
    ball.vx = (tdx / td) * BALL.passSpeed;
    ball.vy = (tdy / td) * BALL.passSpeed;
    ball.vz = 0;
    ball.x = passer.x + (dx / d) * (PLAYER.radius + BALL.radius + 2);
    ball.y = passer.y + (dy / d) * (PLAYER.radius + BALL.radius + 2);
    ball.owner = null;
    passer.collectCooldown = PLAYER.collectCooldown;
    state.lastTouch = passer.team;
    return true;
  }

  function shootBall(shooter, aimY, spread = 0) {
    const goalX = goalFor(shooter.team);
    const gy = CENTRE_Y + clamp(aimY, -1, 1) * (MOUTH_HALF - 14) + spread;
    const dx = goalX - shooter.x;
    const dy = gy - shooter.y;
    const d = Math.hypot(dx, dy) || 1;
    ball.vx = (dx / d) * BALL.shootSpeed;
    ball.vy = (dy / d) * BALL.shootSpeed;
    ball.vz = BALL.shootRise;
    ball.x = shooter.x + (dx / d) * (PLAYER.radius + BALL.radius + 2);
    ball.y = shooter.y + (dy / d) * (PLAYER.radius + BALL.radius + 2);
    ball.owner = null;
    shooter.collectCooldown = PLAYER.collectCooldown;
    state.shots[shooter.team] += 1;
    state.lastTouch = shooter.team;
    return true;
  }

  function movePlayer(p, tx, ty, sprint, dt) {
    const diff = DIFFICULTY[state.difficulty];
    const base = p.role === 'GK' ? PLAYER.walkSpeed * 0.95 : PLAYER.walkSpeed;
    let speed = base * (p.team === 1 ? diff.aiSpeed : 1);
    let accel = PLAYER.accel;
    if (p.diving) {
      // A goalkeeper throwing himself at a shot: a short, very fast burst.
      speed = 540;
      accel = 4200;
    }
    p.sprinting = false;
    if (sprint && p.stamina > 1) {
      speed = PLAYER.sprintSpeed * (p.team === 1 ? diff.aiSpeed : 1);
      p.sprinting = true;
      p.stamina = Math.max(0, p.stamina - PLAYER.staminaDrain * dt);
    } else {
      const moving = Math.hypot(tx - p.x, ty - p.y) > 4;
      p.stamina = Math.min(
        PLAYER.staminaMax,
        p.stamina + (moving ? PLAYER.staminaRegen : PLAYER.staminaRegenIdle) * dt,
      );
    }
    const dx = tx - p.x;
    const dy = ty - p.y;
    const d = Math.hypot(dx, dy);
    const wantX = d > 2 ? (dx / d) * speed : 0;
    const wantY = d > 2 ? (dy / d) * speed : 0;
    p.vx += clamp(wantX - p.vx, -accel * dt, accel * dt);
    p.vy += clamp(wantY - p.vy, -accel * dt, accel * dt);
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    if (Math.hypot(p.vx, p.vy) > 12) {
      const vl = Math.hypot(p.vx, p.vy);
      p.fx = p.vx / vl;
      p.fy = p.vy / vl;
    }
    // Players stay inside the pitch (goalkeepers may step into the goal mouth).
    const pad = PLAYER.radius;
    p.x = clamp(p.x, FIELD.pitch.x - (p.role === 'GK' ? FIELD.goalDepth : 0) + pad * 0.4, GOAL_LINE_R + (p.role === 'GK' ? FIELD.goalDepth : 0) - pad * 0.4);
    p.y = clamp(p.y, FIELD.pitch.y + pad, FIELD.pitch.y + FIELD.pitch.height - pad);
  }

  function nearestToBall(team, role) {
    let best = null;
    let bestD = Infinity;
    for (const p of players) {
      if (p.team !== team) continue;
      if (role && p.role !== role) continue;
      const d = dist(p.x, p.y, ball.x, ball.y);
      if (d < bestD) {
        bestD = d;
        best = p;
      }
    }
    return best;
  }

  /** What an AI player wants to do this step: target point, sprint, and acts. */
  function decide(p, dt) {
    const diff = DIFFICULTY[state.difficulty];
    p.aiTimer -= dt;
    const owner = ball.owner;
    const ourBall = owner !== null && owner.team === p.team;
    const theirBall = owner !== null && owner.team !== p.team;
    const anchor = anchorOf(p);
    // Drift the anchor with the ball so the shape follows play.
    const shiftX = (ball.x - (FIELD.pitch.x + FIELD.pitch.width / 2)) * 0.32;
    const shiftY = (ball.y - CENTRE_Y) * 0.22;
    let tx = anchor.x + shiftX * (p.role === 'GK' ? 0.15 : 1);
    let ty = anchor.y + shiftY * (p.role === 'GK' ? 0.15 : 1);
    let sprint = false;

    if (p.role === 'GK') {
      const gx = p.team === 0 ? GOAL_LINE_L + 26 : GOAL_LINE_R - 26;
      tx = gx;
      ty = CENTRE_Y + (ball.y - CENTRE_Y) * 0.55;
      p.diving = false;
      // A shot flying at our goal: cut across to where it will cross the line.
      if (owner === null) {
        const towardUs = p.team === 0 ? ball.vx < -120 : ball.vx > 120;
        if (towardUs) {
          const t = (gx - ball.x) / ball.vx;
          if (t > 0 && t < 1.4) {
            const predicted = ball.y + ball.vy * t;
            if (Math.abs(predicted - CENTRE_Y) < MOUTH_HALF + 40) {
              tx = gx;
              ty = clamp(predicted, CENTRE_Y - MOUTH_HALF, CENTRE_Y + MOUTH_HALF);
              sprint = true;
              p.diving = true;
            }
          }
        }
      }
      // Rush a loose ball that is close and rolling toward our goal.
      if (owner === null && dist(p.x, p.y, ball.x, ball.y) < 210) {
        tx = ball.x;
        ty = ball.y;
        sprint = true;
      }
      if (p.gkHold > 0) {
        tx = p.x;
        ty = p.y;
      }
    } else if (owner === p) {
      // Dribble at the goal; shoot when close, pass when pressed.
      const goalX = goalFor(p.team);
      const goalD = Math.abs(goalX - p.x);
      const pressed = players.some((o) => o.team !== p.team && dist(o.x, o.y, p.x, p.y) < 62);
      if (p.aiTimer <= 0) {
        if (goalD < 240 && Math.abs(p.y - CENTRE_Y) < 280 && random() < 0.75) {
          shootBall(p, (random() - 0.5) * 1.4, (random() - 0.5) * 70);
        } else if (pressed && random() < 0.8) {
          passBall(p, { x: p.fx, y: p.fy });
        }
        p.aiTimer = diff.reaction;
      }
      tx = goalX + (p.team === 0 ? -190 : 190);
      ty = CENTRE_Y + (p.y - CENTRE_Y) * 0.4;
      // Steer around the nearest opponent instead of running straight into them.
      const near = players
        .filter((o) => o.team !== p.team)
        .sort((a, b) => dist(a.x, a.y, p.x, p.y) - dist(b.x, b.y, p.x, p.y))[0];
      if (near && dist(near.x, near.y, p.x, p.y) < 90) {
        ty += p.y < near.y ? -70 : 70;
      }
      sprint = goalD > 320;
    } else if (ourBall) {
      // Support: the closest outfielder offers a lane, the rest hold the shape.
      const closest = nearestToBall(p.team, null);
      if (closest === p && p.role !== 'GK') {
        const carrier = owner;
        tx = carrier.x + (p.team === 0 ? 90 : -90);
        ty = carrier.y + (carrier.y < CENTRE_Y ? 90 : -90);
        sprint = dist(p.x, p.y, tx, ty) > 160;
      }
    } else if (theirBall) {
      // Press: the nearest outfielders hunt the carrier, the rest drop back.
      const carrier = owner;
      const hunters = players
        .filter((q) => q.team === p.team && q.role !== 'GK')
        .sort((a, b) => dist(a.x, a.y, carrier.x, carrier.y) - dist(b.x, b.y, carrier.x, carrier.y))
        .slice(0, diff.press);
      if (hunters.includes(p)) {
        tx = carrier.x;
        ty = carrier.y;
        sprint = true;
      } else {
        tx = anchor.x + shiftX * 0.5;
        ty = anchor.y + shiftY * 0.5;
      }
    } else {
      // Loose ball: the nearest of each side chases it.
      const chaser = nearestToBall(p.team, null);
      if (chaser === p) {
        tx = ball.x + ball.vx * 0.12;
        ty = ball.y + ball.vy * 0.12;
        sprint = true;
      }
    }
    movePlayer(p, tx, ty, sprint, dt);
  }

  function collectBall(p) {
    if (ball.owner !== null || p.collectCooldown > 0) return false;
    const speed = Math.hypot(ball.vx, ball.vy);
    const reach = p.role === 'GK' ? BALL.collectRadius + 26 : BALL.collectRadius;
    if (dist(p.x, p.y, ball.x, ball.y) > reach + BALL.radius) return false;
    if (speed > 470 && p.role !== 'GK') {
      // A driven shot is too hot to trap: it deflects off the defender.
      const dx = ball.x - p.x;
      const dy = ball.y - p.y;
      const d = Math.hypot(dx, dy) || 1;
      ball.vx = (dx / d) * 260 + -dy * 0.4;
      ball.vy = (dy / d) * 260 + dx * 0.4;
      ball.vz = 60;
      return false;
    }
    ball.owner = p;
    ball.vx = 0;
    ball.vy = 0;
    ball.vz = 0;
    state.lastTouch = p.team;
    if (p.role === 'GK') {
      p.gkHold = 0.9;
      return true;
    }
    if (p.team === 0 && ball.owner.team === 0) state.controlled = p.index;
    return true;
  }

  function updateBall(dt) {
    if (ball.owner !== null) {
      const o = ball.owner;
      ball.x = o.x + o.fx * BALL.dribbleGap;
      ball.y = o.y + o.fy * BALL.dribbleGap;
      ball.z = 0;
      // A dribbled ball never crosses the goal line on its own: the carrier has
      // to shoot or pass to score, so point-blank walk-ins are impossible.
      ball.x = clamp(ball.x, GOAL_LINE_L + BALL.radius, GOAL_LINE_R - BALL.radius);
      ball.y = clamp(ball.y, FIELD.pitch.y + BALL.radius, FIELD.pitch.y + FIELD.pitch.height - BALL.radius);
      return null;
    }
    ball.x += ball.vx * dt;
    ball.y += ball.vy * dt;
    if (ball.z > 0 || ball.vz !== 0) {
      ball.vz -= GRAVITY * dt;
      ball.z += ball.vz * dt;
      if (ball.z <= 0) {
        ball.z = 0;
        if (Math.abs(ball.vz) > 90) ball.vz = -ball.vz * 0.42;
        else ball.vz = 0;
      }
    }
    const drag = Math.max(0, 1 - BALL.friction * dt);
    ball.vx *= drag;
    ball.vy *= drag;
    const speed = Math.hypot(ball.vx, ball.vy);
    if (speed < BALL.stopSpeed && ball.z === 0) {
      ball.vx = 0;
      ball.vy = 0;
    }
    // Walls: the ball bounces everywhere except through an open goal mouth.
    const top = FIELD.pitch.y + BALL.radius;
    const bottom = FIELD.pitch.y + FIELD.pitch.height - BALL.radius;
    if (ball.y < top) {
      ball.y = top;
      ball.vy = Math.abs(ball.vy) * 0.6;
    } else if (ball.y > bottom) {
      ball.y = bottom;
      ball.vy = -Math.abs(ball.vy) * 0.6;
    }
    const inMouth = Math.abs(ball.y - CENTRE_Y) < MOUTH_HALF;
    if (ball.x < GOAL_LINE_L - FIELD.goalDepth) {
      ball.x = GOAL_LINE_L - FIELD.goalDepth;
      ball.vx = Math.abs(ball.vx) * 0.55;
    } else if (ball.x > GOAL_LINE_R + FIELD.goalDepth) {
      ball.x = GOAL_LINE_R + FIELD.goalDepth;
      ball.vx = -Math.abs(ball.vx) * 0.55;
    }
    // A goal is scored when the ball crosses the line inside the mouth; a ball
    // that kisses the post (the outer edge of the mouth) clangs back instead.
    if (ball.x <= GOAL_LINE_L && inMouth && ball.vx < 0) {
      if (Math.abs(ball.y - CENTRE_Y) > MOUTH_HALF - 8) {
        ball.x = GOAL_LINE_L + BALL.radius;
        ball.vx = Math.abs(ball.vx) * 0.5;
        ball.vy += (random() - 0.5) * 120;
        return null;
      }
      return 'away';
    }
    if (ball.x >= GOAL_LINE_R && inMouth && ball.vx > 0) {
      if (Math.abs(ball.y - CENTRE_Y) > MOUTH_HALF - 8) {
        ball.x = GOAL_LINE_R - BALL.radius;
        ball.vx = -Math.abs(ball.vx) * 0.5;
        ball.vy += (random() - 0.5) * 120;
        return null;
      }
      return 'home';
    }
    if (!inMouth) {
      if (ball.x < GOAL_LINE_L + BALL.radius && ball.vx < 0) {
        ball.x = GOAL_LINE_L + BALL.radius;
        ball.vx = Math.abs(ball.vx) * 0.6;
      } else if (ball.x > GOAL_LINE_R - BALL.radius && ball.vx > 0) {
        ball.x = GOAL_LINE_R - BALL.radius;
        ball.vx = -Math.abs(ball.vx) * 0.6;
      }
    }
    return null;
  }

  function updateParticles(dt) {
    for (const pt of state.particles) {
      pt.life -= dt;
      pt.vy += 500 * dt;
      pt.x += pt.vx * dt;
      pt.y += pt.vy * dt;
    }
    state.particles = state.particles.filter((pt) => pt.life > 0 && pt.y < FIELD.height);
  }

  /**
   * One fixed step. `control` drives the human player: {mx, my, sprint, pass,
   * shoot, aimY, switch}. With `auto` set, the human side is AI-driven too
   * (title backdrop and screenshot scenes). Returns EVENT_* flags.
   */
  function step(dt, control, auto) {
    let events = 0;
    state.time += dt;
    if (state.excitement > 0) state.excitement = Math.max(0, state.excitement - 0.22 * dt);
    updateParticles(dt);

    if (state.phase === 'goal') {
      state.phaseTimer -= dt;
      // Players jog back toward their spots while the crowd celebrates.
      for (const p of players) movePlayer(p, anchorOf(p).x, anchorOf(p).y, false, dt);
      if (state.phaseTimer <= 0) {
        if (state.clock <= 0 && !state.attract) {
          state.phase = 'fulltime';
          events |= EVENT_FULLTIME;
        } else {
          placeForKickoff(state.kickoffTeam);
          state.phase = 'kickoff';
          state.phaseTimer = GOAL.kickoffSeconds;
        }
      }
      return events;
    }

    if (state.phase === 'kickoff') {
      state.phaseTimer -= dt;
      if (state.phaseTimer <= 0) state.phase = 'play';
      return events;
    }

    if (state.phase !== 'play') return events;

    if (!state.attract) {
      state.clock = Math.max(0, state.clock - dt);
      state.possession[state.lastTouch] += dt;
      if (state.clock <= 0) {
        state.phase = 'fulltime';
        events |= EVENT_FULLTIME;
        return events;
      }
    }

    // --- human control ---
    const human = players[state.controlled];
    if (control && control.switch) {
      const near = nearestToBall(0, null);
      const outfield = players.filter((p) => p.team === 0 && p.role !== 'GK');
      const pick =
        near && near.team === 0 && near.role !== 'GK'
          ? near
          : outfield.sort((a, b) => dist(a.x, a.y, ball.x, ball.y) - dist(b.x, b.y, ball.x, ball.y))[0];
      if (pick) state.controlled = pick.index;
    }
    if (!auto && human) {
      const moving = control.mx !== 0 || control.my !== 0;
      const tx = human.x + control.mx * 60;
      const ty = human.y + control.my * 60;
      movePlayer(human, moving ? tx : human.x, moving ? ty : human.y, control.sprint, dt);
      if (moving) {
        human.fx = control.mx;
        human.fy = control.my;
      }
      if (ball.owner === human) {
        if (control.pass) {
          if (passBall(human, { x: control.mx || human.fx, y: control.my || human.fy })) events |= EVENT_KICK;
        } else if (control.shoot) {
          if (shootBall(human, control.aimY ?? 0)) events |= EVENT_SHOT;
        }
      }
    }

    // --- everyone else thinks ---
    for (const p of players) {
      if (p === human && !auto) continue;
      if (p.collectCooldown > 0) p.collectCooldown -= dt;
      if (p.gkHold > 0) {
        p.gkHold -= dt;
        if (p.gkHold <= 0 && ball.owner === p) {
          // The keeper rolls it out to the nearest defender.
          passBall(p, { x: p.team === 0 ? 1 : -1, y: 0 });
          events |= EVENT_KICK;
        }
      }
      decide(p, dt);
    }
    if (human && human.collectCooldown > 0) human.collectCooldown -= dt;

    // --- steals: an opponent glued to the carrier pokes it loose ---
    const carrier = ball.owner;
    if (carrier) {
      for (const opp of players) {
        if (opp.team === carrier.team) continue;
        if (dist(opp.x, opp.y, carrier.x, carrier.y) < 30) {
          carrier.pressTimer += dt;
          if (carrier.pressTimer >= PLAYER.stealTime) {
            carrier.pressTimer = 0;
            ball.owner = null;
            ball.vx = opp.fx * 300 + (random() - 0.5) * 160;
            ball.vy = opp.fy * 300 + (random() - 0.5) * 160;
            ball.vz = 40;
            ball.x = carrier.x + opp.fx * (PLAYER.radius + BALL.radius + 2);
            ball.y = carrier.y + opp.fy * (PLAYER.radius + BALL.radius + 2);
            state.lastTouch = opp.team;
            events |= EVENT_STEAL;
            break;
          }
        } else if (carrier.pressTimer > 0) {
          carrier.pressTimer = Math.max(0, carrier.pressTimer - dt * 2);
        }
      }
    }

    const scored = updateBall(dt);
    if (scored) {
      if (state.attract) {
        placeForKickoff(1 - (scored === 'home' ? 0 : 1));
        state.phase = 'kickoff';
        state.phaseTimer = GOAL.kickoffSeconds;
      } else {
        concedeGoal(scored === 'home' ? 0 : 1);
        events |= EVENT_GOAL;
      }
      return events;
    }

    // --- collections ---
    if (ball.owner === null) {
      const ordered = [...players].sort((a, b) => dist(a.x, a.y, ball.x, ball.y) - dist(b.x, b.y, ball.x, ball.y));
      for (const p of ordered) {
        if (collectBall(p)) {
          if (p.role === 'GK') events |= EVENT_SAVE;
          break;
        }
      }
    }

    return events;
  }

  function switchControl() {
    const near = nearestToBall(0, null);
    if (near && near.team === 0 && near.role !== 'GK') state.controlled = near.index;
  }

  reset(1, 1);
  return { state, reset, step, switchControl, placeForKickoff, concedeGoal };
}

export { STEP };
