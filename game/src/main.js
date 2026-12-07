// Kickoff Cup: bootstrap, the main loop and the match state machine.
// Phases: title -> play -> goal -> play -> half -> play -> end.
// The loop also owns the shot-charge power bar and the match clock.

import { CONFIG } from './config.js';
import { createInput, bindKeyboard, wasPressed, endFrame } from './input.js';
import { createBall, updateBall } from './ball.js';
import {
  createTeams,
  pickControlled,
  updateControlled,
  updateAi,
  resolveTackles,
  resolvePickups,
  shootBall,
  giveKickIn,
} from './players.js';
import { createAudio, ensureAudio, toggleMute, playKick, playWhistle, playCheer, playPostPing } from './audio.js';
import { drawGame } from './render.js';
import { applyShotScene, setupKickoff, SHOT_NAMES } from './shots.js';

export function createGame() {
  const teams = createTeams();
  const game = {
    phase: 'title',
    phaseT: 0,
    elapsed: 0,
    half: 1,
    paused: false,
    score: { home: 0, away: 0 },
    scorer: null,
    ball: createBall(),
    home: teams.home,
    away: teams.away,
    controlled: null,
    confetti: [],
    crowdExcite: 0,
    charging: false,
    shotPower: 0,
    muted: false,
    frozen: false,
    audio: createAudio(),
    halfWhistled: false,
  };
  game.audioKick = () => playKick(game.audio);
  setupKickoff(game);
  return game;
}

// A goal bursts confetti across the pitch and fires the crowd up.
export function spawnConfetti(game) {
  const colours = ['#facc15', '#4ade80', '#60a5fa', '#f87171', '#f472b6', '#ffffff'];
  game.confetti = [];
  const cx = (game.ball.x + 640) / 2;
  for (let i = 0; i < CONFIG.confettiCount; i++) {
    game.confetti.push({
      x: cx + (Math.random() - 0.5) * 500,
      y: 120 + Math.random() * 260,
      vx: (Math.random() - 0.5) * 160,
      vy: 30 + Math.random() * 120,
      size: 5 + Math.random() * 6,
      color: colours[i % colours.length],
    });
  }
  game.crowdExcite = 1;
}

export function startMatch(game) {
  game.phase = 'play';
  game.phaseT = 0;
  game.elapsed = 0;
  game.half = 1;
  game.halfWhistled = false;
  game.score.home = 0;
  game.score.away = 0;
  setupKickoff(game);
  playWhistle(game.audio, 1);
}

export function kickoffAfterGoal(game, scorerTeam) {
  setupKickoff(game);
  // The team that conceded kicks off.
  const kickoffTeam = scorerTeam === 'home' ? game.away[3] : game.home[3];
  game.ball.carrier = kickoffTeam;
  game.ball.lastTouch = kickoffTeam.team;
  pickControlled(game);
  game.phase = 'play';
  game.phaseT = 0;
}

function updateConfetti(game, dt) {
  for (const c of game.confetti) {
    c.x += c.vx * dt;
    c.y += c.vy * dt;
    c.vy += 60 * dt;
  }
  game.confetti = game.confetti.filter((c) => c.y < 820);
  game.crowdExcite = Math.max(0, game.crowdExcite - dt * 0.35);
}

// One simulation step while the match is live.
function updatePlay(game, input, dt) {
  game.elapsed += dt;

  // Shot charging: hold Space to build power, release to shoot.
  const carrier = game.ball.carrier;
  if (carrier && carrier.team === 'home' && carrier.isControlled) {
    if (input.shootHeld) {
      game.charging = true;
      game.shotPower = Math.min(1, game.shotPower + dt / 0.8);
    } else if (game.charging && game.shotPower > 0.08) {
      shootBall(game, carrier, game.shotPower);
      playKick(game.audio);
      game.charging = false;
      game.shotPower = 0;
    } else {
      game.charging = false;
      game.shotPower = 0;
    }
  } else {
    game.charging = false;
    game.shotPower = 0;
  }

  updateControlled(game, input, dt);
  updateAi(game, dt);
  const result = updateBall(game.ball, dt);
  if (game.ball.hitPost) {
    game.ball.hitPost = false;
    playPostPing(game.audio);
  }
  resolveTackles(game);
  resolvePickups(game);

  if (result === 'goal-home' || result === 'goal-away') {
    const scorerTeam = result === 'goal-home' ? 'home' : 'away';
    game.score[scorerTeam] += 1;
    game.scorer = scorerTeam;
    game.phase = 'goal';
    game.phaseT = 0;
    spawnConfetti(game);
    playCheer(game.audio);
    playWhistle(game.audio, 1);
    return;
  }
  if (result === 'out') {
    giveKickIn(game, game.ball.x, game.ball.y);
    return;
  }

  // Half-time whistle at 45:00, full-time whistle at 90:00.
  if (!game.halfWhistled && game.elapsed >= CONFIG.halfSeconds) {
    game.halfWhistled = true;
    game.half = 2;
    game.phase = 'half';
    game.phaseT = 0;
    playWhistle(game.audio, 2);
    return;
  }
  if (game.elapsed >= CONFIG.matchSeconds) {
    game.elapsed = CONFIG.matchSeconds;
    game.phase = 'end';
    game.phaseT = 0;
    playWhistle(game.audio, 3);
  }
}

function updatePhase(game, input, dt) {
  game.phaseT += dt;
  if (game.phase === 'goal' && game.phaseT >= CONFIG.goalBannerSeconds) {
    kickoffAfterGoal(game, game.scorer);
    return;
  }
  if (game.phase === 'half' && game.phaseT >= CONFIG.halfTimeSeconds) {
    kickoffAfterGoal(game, game.scorer || 'away');
    return;
  }
  if (game.phase === 'play' && !game.paused) {
    updatePlay(game, input, dt);
  }
}

function handleActions(game, input) {
  if (wasPressed(input, 'm')) {
    game.muted = toggleMute(game.audio);
  }
  if (wasPressed(input, 'p') && (game.phase === 'play' || game.paused)) {
    game.paused = !game.paused;
  }
  if (game.phase === 'title' && wasPressed(input, 'enter')) {
    ensureAudio(game.audio);
    startMatch(game);
    return;
  }
  if (game.phase === 'end' && wasPressed(input, 'r')) {
    ensureAudio(game.audio);
    startMatch(game);
    return;
  }
  if (wasPressed(input, 'enter') || wasPressed(input, ' ') || wasPressed(input, 'x') || wasPressed(input, 'k')) {
    ensureAudio(game.audio);
  }
}

export function startGame(canvas) {
  const ctx = canvas.getContext('2d');
  const game = createGame();
  const input = createInput();
  bindKeyboard(input, () => ensureAudio(game.audio));

  // Screenshot scenes: ?shot=start|play|goal|end (seed is fixed at 1).
  const params = new URLSearchParams(window.location.search);
  const shot = params.get('shot');
  if (shot && SHOT_NAMES.includes(shot)) {
    applyShotScene(game, shot);
  }

  let last = performance.now();
  function frame(now) {
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    handleActions(game, input);
    if (!game.frozen) {
      updatePhase(game, input, dt);
      updateConfetti(game, dt);
    }
    drawGame(ctx, game);
    endFrame(input);
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
  // Exposed for debugging and automated play-tests; not used by the game.
  window.__game = game;
  return game;
}

// Boot when the page loads.
window.addEventListener('DOMContentLoaded', () => {
  const canvas = document.getElementById('game');
  if (canvas) startGame(canvas);
});
