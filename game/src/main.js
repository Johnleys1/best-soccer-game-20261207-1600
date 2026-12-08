// Monsoon Cup — game glue: state machine (menu, match, goal, penalties,
// full-time), kick-offs, player control (pass, shoot, switch, sprint),
// tournament progress, screenshot scenes and the headless self-test.

import {
  VIEW_W, VIEW_H, PITCH, FORMATION, TEAMS, DIFFICULTY, MATCH_SECONDS,
  mulberry32, clamp, dist,
} from './config.js';
import { Input } from './input.js';
import {
  makeBall, makePlayer, movePlayer, dribbleBall, kickBall, giveBall,
  releaseBall, stepBall, collectLooseBall, tryTackle,
} from './physics.js';
import { aiDrivePlayer } from './ai.js';
import {
  makeTournament, opponentTeam, resetStats, resetScore, beginPenalties,
  resolvePenaltyKick, finishMatch, finishPenalties, advanceToFinal,
} from './tournament.js';
import { SoundBank } from './audio.js';
import { makeRain, stepRain, draw } from './render.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');

export function newGame(seed = (Date.now() % 2147483647)) {
  const rng = mulberry32(seed);
  const G = {
    state: 'menu',
    tournament: makeTournament(),
    players: [],
    ball: makeBall(),
    timeLeft: MATCH_SECONDS,
    controlled: null,
    difficultyKey: 'normal',
    difficulty: DIFFICULTY.normal,
    rain: makeRain(rng),
    rng,
    input: new Input(),
    sounds: new SoundBank(),
    goalFlash: 0,
    goalText: '',
    goalTimer: 0,
    kickoffTeam: 'player',
    endKind: null,
    penaltyTimer: 0,
    penaltyPhase: null, // 'aim' | 'result' | 'keeper' — drives the shootout pacing
    autoPlay: false, // demo / self-test: the AI drives the human team too
    shotMode: null,
    lastTime: 0,
    prevBallOwner: null,
    prevBallSpeed: 0,
  };
  G.input.onFirstKey = () => G.sounds.ensure();
  setupTeams(G);
  return G;
}

function setupTeams(G) {
  const opp = opponentTeam(G.tournament);
  G.players = [];
  FORMATION.forEach((spot, i) => {
    const px = PITCH.x0 + spot.fx * (PITCH.x1 - PITCH.x0);
    const py = PITCH.y0 + spot.fy * (PITCH.y1 - PITCH.y0);
    G.players.push(makePlayer('player', spot.role, px, py, i + 1));
    const qx = PITCH.x1 - spot.fx * (PITCH.x1 - PITCH.x0);
    G.players.push(makePlayer('opp', spot.role, qx, py, i + 1));
  });
  G.controlled = G.players.find((p) => p.team === 'player' && p.role === 'FW');
  resetPositions(G);
}

function resetPositions(G) {
  for (const p of G.players) {
    const spot = FORMATION[p.num - 1];
    const attackRight = p.team === 'player';
    const fx = attackRight ? spot.fx : 1 - spot.fx;
    p.x = PITCH.x0 + fx * (PITCH.x1 - PITCH.x0);
    p.y = PITCH.y0 + spot.fy * (PITCH.y1 - PITCH.y0);
    p.vx = 0; p.vy = 0;
    p.stamina = 100; p.pressTimer = 0; p.kickCooldown = 0; p.passCooldown = 0;
  }
  G.ball.x = 480; G.ball.y = 322; G.ball.vx = 0; G.ball.vy = 0; G.ball.z = 0; G.ball.vz = 0;
}

export function startMatch(G) {
  resetStats(G.tournament);
  resetScore(G.tournament);
  G.tournament.penalties = null;
  setupTeams(G);
  G.timeLeft = MATCH_SECONDS;
  G.goalFlash = 0;
  G.state = 'playing';
  kickoff(G, 'player');
  G.sounds.ensure();
  G.sounds.whistle();
}

function kickoff(G, team) {
  resetPositions(G);
  const fw = G.players.find((p) => p.team === team && p.role === 'FW');
  giveBall(G.ball, fw);
  if (team === 'player') G.controlled = G.players.find((p) => p.team === 'player' && p.role === 'FW' && p.num === 4) || fw;
  G.kickoffTeam = team;
}

// --- Player control -----------------------------------------------------------
function bestPassTarget(G, holder) {
  const mates = G.players.filter((p) => p.team === 'player' && p !== holder && p.role !== 'GK');
  const foes = G.players.filter((p) => p.team === 'opp');
  let best = null, bestScore = -1e9;
  for (const m of mates) {
    const forward = m.x - holder.x;
    let nearestFoe = 1e9;
    for (const f of foes) nearestFoe = Math.min(nearestFoe, dist(f.x, f.y, m.x, m.y));
    const score = forward * 1.6 + Math.min(nearestFoe, 220) + G.rng() * 30;
    if (score > bestScore) { bestScore = score; best = m; }
  }
  return best;
}

function playerShoot(G, holder) {
  const dir = G.input.axis();
  const targetY = clamp(322 + dir.y * 130, 262, 382);
  kickBall(G.ball, holder, PITCH.x1, targetY, 650, 150 + G.rng() * 90, G.rng);
  G.tournament.stats.shots.player++;
  G.sounds.kick();
}

function playerPass(G, holder) {
  const target = bestPassTarget(G, holder);
  if (!target) return;
  kickBall(G.ball, holder, target.x + 24, target.y, 500, 0, G.rng);
  G.sounds.pass();
}

function switchPlayer(G) {
  const mates = G.players.filter((p) => p.team === 'player' && p.role !== 'GK');
  let best = null, bestD = 1e9;
  for (const m of mates) {
    if (m === G.controlled) continue;
    const d = dist(m.x, m.y, G.ball.x, G.ball.y);
    if (d < bestD) { bestD = d; best = m; }
  }
  if (best) G.controlled = best;
}

// --- Match update -------------------------------------------------------------
function updatePlaying(G, dt) {
  G.timeLeft -= dt;
  const ball = G.ball;

  // Possession stat.
  if (ball.owner) G.tournament.stats.possession[ball.owner.team === 'player' ? 'player' : 'opp'] += dt;

  // Human-controlled player (or the AI brain in demo / self-test).
  const me = G.controlled;
  if (G.autoPlay) {
    aiDrivePlayer(me, G, dt);
  } else if (me && ball.owner !== me) {
    const { x, y } = G.input.axis();
    movePlayer(me, x, y, dt, G.input.sprinting());
  } else if (me && ball.owner === me) {
    const { x, y } = G.input.axis();
    movePlayer(me, x, y, dt, G.input.sprinting());
    dribbleBall(ball, me, x, y);
    if (G.input.passPressed()) playerPass(G, me);
    else if (G.input.shootPressed()) playerShoot(G, me);
  }
  if (!G.autoPlay && G.input.switchPressed()) switchPlayer(G);

  // Everyone else plays with the AI brain (teammates make supporting runs,
  // opponents press, defend and pass; keepers track the ball).
  for (const p of G.players) {
    if (p === me) continue; // already driven above (human keys or demo brain)
    aiDrivePlayer(p, G, dt);
  }

  // Receiving a pass switches control to the receiver automatically.
  if (ball.owner && ball.owner.team === 'player' && ball.owner.role !== 'GK' && !G.autoPlay) {
    G.controlled = ball.owner;
  }

  // Tackles: anyone pressing the carrier can win it back.
  if (ball.owner) {
    for (const p of G.players) {
      if (p.team !== ball.owner.team && p.role !== 'GK') {
        const diff = G.difficulty;
        if (tryTackle(ball, ball.owner, p, dt, diff.tackle)) break;
      }
    }
  }

  const scored = stepBall(ball, dt);
  if (scored) { onGoal(G, scored); return; }
  collectLooseBall(ball, G.players, dt);

  // Kick sound when the ball is suddenly struck loose.
  const speed = Math.hypot(ball.vx, ball.vy);
  if (!ball.owner && G.prevBallOwner && speed > 300 && G.prevBallSpeed < 300) G.sounds.kick();
  G.prevBallOwner = ball.owner;
  G.prevBallSpeed = speed;

  if (G.timeLeft <= 0) {
    G.timeLeft = 0;
    endMatch(G);
  }
}

function onGoal(G, scorer) {
  const opp = opponentTeam(G.tournament);
  G.tournament.score[scorer]++;
  G.goalFlash = 1;
  G.goalText = scorer === 'player'
    ? `${TEAMS.player.name} scores! ${G.tournament.score.player} - ${G.tournament.score.opp}`
    : `${opp.name} scores. ${G.tournament.score.player} - ${G.tournament.score.opp}`;
  G.sounds.goalCheer();
  G.state = 'goal';
  G.goalTimer = 1.8;
  G.kickoffTeam = scorer === 'player' ? 'opp' : 'player'; // conceding team kicks off
  releaseBall(G.ball);
  G.ball.x = 480; G.ball.y = 322; G.ball.vx = 0; G.ball.vy = 0;
}

function endMatch(G) {
  const result = finishMatch(G.tournament);
  G.sounds.whistle(true);
  if (result === 'penalties') {
    beginPenalties(G.tournament);
    G.state = 'penalties';
    G.penaltyPhase = 'aim';
    G.penaltyTimer = 0;
    return;
  }
  G.endKind = result === 'won'
    ? (G.tournament.stage === 'final' ? 'champion' : 'won')
    : 'lost';
  G.state = 'end';
}

// --- Penalties update ---------------------------------------------------------
function updatePenalties(G, dt) {
  const p = G.tournament.penalties;
  const input = G.input;
  if (G.penaltyPhase === 'aim' && p.turn === 'playerKick') {
    if (input.wasPressed('ArrowLeft') || input.wasPressed('KeyA')) p.aim = Math.max(0, p.aim - 1);
    if (input.wasPressed('ArrowRight') || input.wasPressed('KeyD')) p.aim = Math.min(2, p.aim + 1);
    if (input.confirmPressed() || G.autoPlay) {
      // The keeper guesses: centre is guessed most often.
      const guess = [0, 1, 1, 1, 2][Math.floor(G.rng() * 5)];
      const done = resolvePenaltyKick(G.tournament, p.aim, guess, G.rng);
      G.sounds.goalCheer();
      G.penaltyPhase = 'result';
      G.penaltyTimer = 1.4;
      if (done) { endShootout(G); return; }
    }
  } else if (G.penaltyPhase === 'aim' && p.turn === 'oppKick') {
    if (input.wasPressed('ArrowLeft') || input.wasPressed('KeyA')) p.aim = Math.max(0, p.aim - 1);
    if (input.wasPressed('ArrowRight') || input.wasPressed('KeyD')) p.aim = Math.min(2, p.aim + 1);
    G.penaltyTimer += dt;
    if (input.confirmPressed() || G.penaltyTimer > 2.5 || G.autoPlay) {
      const shooterAim = Math.floor(G.rng() * 3);
      const done = resolvePenaltyKick(G.tournament, shooterAim, p.aim, G.rng);
      if (G.tournament.penalties.lastResult.startsWith('SAVED! You')) G.sounds.saveCheer();
      G.penaltyPhase = 'result';
      G.penaltyTimer = 1.4;
      if (done) { endShootout(G); return; }
    }
  } else if (G.penaltyPhase === 'result') {
    G.penaltyTimer -= dt;
    if (G.penaltyTimer <= 0) {
      G.penaltyPhase = 'aim';
      G.penaltyTimer = 0;
      p.aim = 1;
    }
  }
}

function endShootout(G) {
  const result = finishPenalties(G.tournament);
  G.endKind = result === 'won'
    ? (G.tournament.stage === 'final' ? 'champion' : 'won')
    : 'lost';
  G.state = 'end';
}

// --- Per-state update ---------------------------------------------------------
function update(G, dt) {
  stepRain(G.rain, dt);
  if (G.goalFlash > 0) G.goalFlash = Math.max(0, G.goalFlash - dt * 0.5);
  const input = G.input;

  if (G.state === 'menu') {
    if (input.wasPressed('ArrowLeft') || input.wasPressed('KeyA')) {
      G.difficultyKey = G.difficultyKey === 'normal' ? 'easy' : 'normal';
      G.difficulty = DIFFICULTY[G.difficultyKey];
    }
    if (input.wasPressed('ArrowRight') || input.wasPressed('KeyD')) {
      G.difficultyKey = G.difficultyKey === 'easy' ? 'normal' : 'easy';
      G.difficulty = DIFFICULTY[G.difficultyKey];
    }
    if (input.confirmPressed() || G.autoPlay) startMatch(G);
  } else if (G.state === 'playing') {
    updatePlaying(G, dt);
  } else if (G.state === 'goal') {
    G.goalTimer -= dt;
    if (G.goalTimer <= 0) {
      G.state = 'playing';
      kickoff(G, G.kickoffTeam);
    }
  } else if (G.state === 'penalties') {
    updatePenalties(G, dt);
  } else if (G.state === 'end') {
    if (input.wasPressed('KeyR')) {
      G.tournament = makeTournament();
      G.endKind = null;
      G.state = 'menu';
    } else if (input.confirmPressed() && G.endKind === 'won') {
      advanceToFinal(G.tournament);
      startMatch(G);
    }
  }
  input.endTick();
}

// --- Screenshot scenes & self-test --------------------------------------------
function runShotScene(G, scene) {
  if (scene === 'menu') { G.state = 'menu'; return; }
  if (scene === 'play') G.autoPlay = true;
  startMatch(G);
  if (scene === 'play') {
    // Simulate 14 seconds of real play so the shot shows a live match.
    for (let i = 0; i < 840; i++) updatePlaying(G, 1 / 60);
    G.state = 'playing';
    return;
  }
  if (scene === 'penalty') {
    G.tournament.score.player = 1; G.tournament.score.opp = 1;
    beginPenalties(G.tournament);
    G.tournament.penalties.scored.player = 2;
    G.tournament.penalties.scored.opp = 2;
    G.tournament.penalties.kicks.player = 3;
    G.tournament.penalties.kicks.opp = 2;
    G.tournament.penalties.round = 3;
    G.tournament.penalties.turn = 'playerKick';
    G.tournament.penalties.lastResult = 'Opponent scores the penalty.';
    G.state = 'penalties';
    G.penaltyPhase = 'aim';
    return;
  }
  if (scene === 'champion') {
    G.tournament.stage = 'final';
    G.tournament.opponentKey = 'final';
    setupTeams(G);
    G.tournament.score.player = 3; G.tournament.score.opp = 2;
    G.tournament.stats.shots.player = 9; G.tournament.stats.shots.opp = 7;
    G.tournament.stats.possession.player = 96; G.tournament.stats.possession.opp = 84;
    G.endKind = 'champion';
    G.state = 'end';
  }
}

function runAutotest() {
  const lines = [];
  const errors = [];
  window.addEventListener('error', (e) => errors.push(String(e.message)));
  try {
    const G = newGame(20261208);
    G.autoPlay = true;
    // Semi-final, fully simulated. Dispatch by state: playing ticks the
    // match, goal fast-forwards the banner, penalties resolve themselves.
    startMatch(G);
    let ticks = 0;
    while (G.state !== 'end' && ticks < 60000) {
      if (G.state === 'playing') updatePlaying(G, 1 / 60);
      else if (G.state === 'goal') { G.goalTimer = 0; update(G, 1 / 60); }
      else if (G.state === 'penalties') updatePenalties(G, 1 / 60);
      else update(G, 1 / 60);
      ticks++;
    }
    lines.push(`semi: state=${G.state} endKind=${G.endKind} score=${G.tournament.score.player}-${G.tournament.score.opp} ticks=${ticks}`);
    if (G.endKind === 'won') {
      advanceToFinal(G.tournament);
      startMatch(G);
      ticks = 0;
      while (G.state !== 'end' && ticks < 60000) {
        if (G.state === 'playing') updatePlaying(G, 1 / 60);
        else if (G.state === 'goal') { G.goalTimer = 0; update(G, 1 / 60); }
        else if (G.state === 'penalties') updatePenalties(G, 1 / 60);
        else update(G, 1 / 60);
        ticks++;
      }
      lines.push(`final: state=${G.state} endKind=${G.endKind} score=${G.tournament.score.player}-${G.tournament.score.opp} ticks=${ticks}`);
    }
    const ok = G.state === 'end' && ['champion', 'lost', 'won'].includes(G.endKind);
    lines.push(ok ? 'AUTOTEST OK' : 'AUTOTEST FAIL: match did not reach an end screen');
  } catch (e) {
    errors.push(String(e && e.stack || e));
    lines.push('AUTOTEST FAIL: exception');
  }
  if (errors.length) lines.push('ERRORS: ' + errors.join(' | '));
  const div = document.getElementById('autotest');
  if (div) div.textContent = lines.join('\n');
  document.title = lines.join(' | ');
}

// --- Boot ---------------------------------------------------------------------
const params = new URLSearchParams(location.search);
const G = newGame();
window.MonsoonCup = { game: G, startMatch, version: 'monsoon-cup-r3' };

// Mouse: the menu buttons are clickable (difficulty picks and Start).
canvas.addEventListener('click', (e) => {
  if (G.state !== 'menu') return;
  const r = canvas.getBoundingClientRect();
  const x = ((e.clientX - r.left) / r.width) * 960;
  const y = ((e.clientY - r.top) / r.height) * 600;
  if (y >= 352 && y <= 388) {
    if (x >= 380 && x <= 470) { G.difficultyKey = 'easy'; G.difficulty = DIFFICULTY.easy; }
    if (x >= 490 && x <= 580) { G.difficultyKey = 'normal'; G.difficulty = DIFFICULTY.normal; }
  }
  if (x >= 360 && x <= 600 && y >= 412 && y <= 460) startMatch(G);
});

if (params.has('autotest')) {
  runAutotest();
} else {
  const shot = params.get('shot');
  if (shot) runShotScene(G, shot);
  let last = performance.now();
  function frame(now) {
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    update(G, dt);
    draw(ctx, G, now / 1000);
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
}
