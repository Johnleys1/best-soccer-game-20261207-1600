// The screenshot scenes behind ?shot=menu|play|goal|end. Each one plays the real
// rules forward from a fresh world, both sides driven by the game's own AI, so
// the frame is what a real match looks like and the same seed always gives the
// same frame.

import { STEP } from './config.js';
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './render.js';

const SAMPLE = STEP;

/** Step the world in auto mode until `done(state)` or `limitSeconds` pass. */
function simulate(world, limitSeconds, done) {
  let elapsed = 0;
  while (elapsed < limitSeconds) {
    world.step(SAMPLE, null, true);
    elapsed += SAMPLE;
    if (done && done(world.state)) break;
  }
}

/**
 * Set `world` to the named scene and return the screen to draw over it.
 * menu: the title over a match already in motion. play: a live mid-match
 * moment with the scoreboard running. goal: the celebration just after a goal.
 * end: the full-time screen of a finished match.
 */
export function stageShot(name, world) {
  if (name === 'end') {
    world.reset(1, 0);
    simulate(world, 200, (state) => state.phase === 'fulltime');
    return { screen: SCREEN_OVER };
  }
  if (name === 'goal') {
    world.reset(1, 1);
    simulate(world, 170, (state) => state.phase === 'goal');
    // Let the banner and confetti settle into the frame.
    simulate(world, 0.9, (state) => state.phase !== 'goal');
    return { screen: SCREEN_PLAY };
  }
  if (name === 'play') {
    world.reset(1, 1);
    simulate(world, 115, (state) => state.time > 30 && state.phase === 'play' && (state.score[0] + state.score[1] > 0 || state.time > 60));
    simulate(world, 10, (state) => state.phase === 'play');
    return { screen: SCREEN_PLAY };
  }
  world.reset(1, 1);
  world.state.attract = true;
  simulate(world, 6, null);
  world.state.attract = false;
  world.state.phase = 'play';
  return { screen: SCREEN_TITLE };
}
