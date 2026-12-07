// Deterministic screenshot scenes: ?shot=start / play / goal / end with a
// fixed seed, so every render of the same scene looks the same.
// The scenes freeze the simulation so the screenshot is reproducible.

import { CONFIG } from './config.js';
import { PITCH, kickoffSpots, spreadSpots } from './world.js';
import { resetBallToCentre } from './ball.js';
import { pickControlled } from './players.js';

export const SHOT_NAMES = ['start', 'play', 'goal', 'end'];

// A tiny seeded generator: the same seed always gives the same scene.
export function seededRandom(seed) {
  let s = seed >>> 0;
  return function next() {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

export function applyShotScene(game, name) {
  const rand = seededRandom(1);
  game.frozen = true;
  if (name === 'start') {
    setupKickoff(game);
    game.phase = 'title';
    game.phaseT = 0;
    game.elapsed = 0;
    game.half = 1;
    return;
  }
  if (name === 'play') {
    setupKickoff(game);
    game.phase = 'play';
    game.elapsed = 31.4; // 23:14 on the 90-minute clock
    game.half = 1;
    game.score.home = 1;
    game.score.away = 0;
    // Spread the players out and put the ball mid-pass, travelling.
    const spots = spreadSpots(10, 7);
    const players = game.home.concat(game.away);
    players.forEach((p, i) => {
      p.x = spots[i].x;
      p.y = spots[i].y;
      p.facingX = p.team === 'home' ? 1 : -1;
      p.facingY = 0;
    });
    game.ball.x = (PITCH.left + PITCH.right) / 2 + 90;
    game.ball.y = (PITCH.top + PITCH.bottom) / 2 - 60;
    game.ball.z = 0;
    game.ball.vx = 420;
    game.ball.vy = 90;
    game.ball.carrier = null;
    game.ball.passTarget = game.home[3];
    game.ball.lastTouch = 'home';
    game.ball.trail = [
      { x: game.ball.x - 90, y: game.ball.y - 18 },
      { x: game.ball.x - 60, y: game.ball.y - 12 },
      { x: game.ball.x - 30, y: game.ball.y - 6 },
    ];
    pickControlled(game);
    game.controlled.x = game.ball.x - 130;
    game.controlled.y = game.ball.y + 40;
    return;
  }
  if (name === 'goal') {
    setupKickoff(game);
    game.phase = 'goal';
    game.phaseT = 0.6;
    game.elapsed = 58.2; // 43:39, late in the first half
    game.half = 1;
    game.score.home = 2;
    game.score.away = 1;
    game.scorer = 'home';
    game.crowdExcite = 1;
    // The ball is in the back of the right-hand net.
    game.ball.x = PITCH.right + 12;
    game.ball.y = (PITCH.top + PITCH.bottom) / 2 + 8;
    game.ball.z = 0;
    game.ball.carrier = null;
    game.ball.vx = 0;
    game.ball.vy = 0;
    const colours = ['#facc15', '#4ade80', '#60a5fa', '#f87171', '#f472b6', '#ffffff'];
    game.confetti = [];
    for (let i = 0; i < 130; i++) {
      game.confetti.push({
        x: 240 + rand() * 800,
        y: 140 + rand() * 320,
        vx: (rand() - 0.5) * 60,
        vy: 20 + rand() * 70,
        size: 5 + rand() * 6,
        color: colours[Math.floor(rand() * colours.length)],
      });
    }
    return;
  }
  if (name === 'end') {
    setupKickoff(game);
    game.phase = 'end';
    game.elapsed = CONFIG.matchSeconds;
    game.half = 2;
    game.score.home = 3;
    game.score.away = 2;
    game.ball.x = (PITCH.left + PITCH.right) / 2;
    game.ball.y = (PITCH.top + PITCH.bottom) / 2;
    game.ball.carrier = null;
    return;
  }
}

// Both teams on their kickoff spots, ball on the centre spot.
export function setupKickoff(game) {
  const hs = kickoffSpots('home');
  const as = kickoffSpots('away');
  game.home.forEach((p, i) => {
    p.x = hs[i].x;
    p.y = hs[i].y;
    p.vx = 0;
    p.vy = 0;
    p.facingX = 1;
    p.facingY = 0;
    p.diveT = 0;
    p.stamina = CONFIG.staminaMax;
  });
  game.away.forEach((p, i) => {
    p.x = as[i].x;
    p.y = as[i].y;
    p.vx = 0;
    p.vy = 0;
    p.facingX = -1;
    p.facingY = 0;
    p.diveT = 0;
    p.stamina = CONFIG.staminaMax;
  });
  resetBallToCentre(game.ball);
  game.ball.carrier = game.home[3];
  game.ball.lastTouch = 'home';
  pickControlled(game);
  game.confetti = [];
  game.crowdExcite = 0;
  game.charging = false;
  game.shotPower = 0;
}
