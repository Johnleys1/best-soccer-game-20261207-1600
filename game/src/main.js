// Boot and the one loop: input is read every frame, the world advances in fixed
// 1/60 s steps (several in a slow frame, none in a fast one), and the renderer
// paints what is there. The game moves between four screens: title, play,
// paused and full time.
//
// ?seed=N fixes the match. ?shot=menu|play|goal|end (with &seed=N) stages that
// scene instead of running the loop, paints it twice and sets
// window.__shotReady for a screenshot.

import { DIFFICULTY, MATCH_LENGTHS, STEP } from './config.js';
import { createRandom } from './random.js';
import { createWorld, EVENT_FULLTIME, EVENT_GOAL, EVENT_KICK, EVENT_SHOT } from './world.js';
import { ACTION_CONFIRM, ACTION_MENU, ACTION_MUTE, ACTION_PASS, ACTION_PAUSE, ACTION_SHOOT, ACTION_SWITCH, createInput } from './input.js';
import { createAudio } from './audio.js';
import { createRenderer, SCREEN_OVER, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_TITLE } from './render.js';
import { stageShot } from './shots.js';
import { BEST_KEY } from './config.js';

/** The longest frame the loop catches up on; a longer stall (a hidden tab) is dropped, not replayed. */
const MAX_FRAME = 0.25;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const world = createWorld(createRandom(seed));
const renderer = createRenderer(canvas);
const audio = createAudio();

function readBestWin() {
  try {
    const raw = window.localStorage.getItem(BEST_KEY);
    if (!raw) return '';
    const saved = JSON.parse(raw);
    return `${saved.h}–${saved.a} vs Foxes (${saved.diff})`;
  } catch {
    return '';
  }
}

function saveBestWin(state) {
  if (state.score[0] <= state.score[1]) return;
  try {
    const raw = window.localStorage.getItem(BEST_KEY);
    const prev = raw ? JSON.parse(raw) : { h: 0, a: 0 };
    if (state.score[0] > prev.h) {
      window.localStorage.setItem(
        BEST_KEY,
        JSON.stringify({ h: state.score[0], a: state.score[1], diff: DIFFICULTY[state.difficulty].name }),
      );
    }
  } catch {
    // Storage can be off (private windows): the best win then lasts this visit only.
  }
}

function runShot(name) {
  const scene = stageShot(name, world);
  const ui = {
    difficultyName: DIFFICULTY[world.state.difficulty].name,
    difficultyLabel: DIFFICULTY[world.state.difficulty].label,
    lengthLabel: `${world.state.matchLength / 60} min match`,
    bestWin: readBestWin(),
  };
  let painted = 0;
  function paint() {
    renderer.draw(world.state, scene.screen, ui);
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else {
      window.__shotReady = true;
      document.title = 'SHOT-READY';
    }
  }
  requestAnimationFrame(paint);
}

function runGame() {
  const input = createInput(canvas);
  let screen = SCREEN_TITLE;
  let difficulty = 1;
  let lengthIndex = 1;
  let accumulator = 0;
  let last = performance.now();
  // Menu-only key presses (edges, not held keys): arrows cycle the selectors,
  // 1/2/3 jump straight to a difficulty.
  const menuPresses = [];
  window.addEventListener('keydown', (event) => {
    if (event.repeat) return;
    if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Digit1', 'Digit2', 'Digit3'].includes(event.code)) {
      menuPresses.push(event.code);
    }
  });

  // Screen readers (and anyone watching the page's text) hear the screen changes and each goal.
  function announce(message) {
    status.textContent = message;
  }

  function ui() {
    return {
      difficultyName: DIFFICULTY[difficulty].name,
      difficultyLabel: DIFFICULTY[difficulty].label,
      lengthLabel: `${MATCH_LENGTHS[lengthIndex] / 60} min match`,
      bestWin: readBestWin(),
    };
  }

  function startMatch() {
    world.reset(difficulty, lengthIndex);
    accumulator = 0;
    screen = SCREEN_PLAY;
    audio.unlock();
    audio.whistle(2);
    announce(`Kick off. Owls versus Foxes, ${DIFFICULTY[difficulty].name}, ${MATCH_LENGTHS[lengthIndex] / 60} minutes.`);
  }

  function endMatch() {
    screen = SCREEN_OVER;
    audio.whistle(3);
    const state = world.state;
    saveBestWin(state);
    announce(
      state.score[0] === state.score[1]
        ? `Full time. Draw, ${state.score[0]} all.`
        : `Full time. Owls ${state.score[0]}, Foxes ${state.score[1]}.`,
    );
  }

  function handleMenuClicks() {
    const buttons = renderer.menuButtons;
    for (const click of input.takeClicks()) {
      const point = renderer.toLogical(click.x, click.y);
      if (point.x >= buttons.start.x && point.x <= buttons.start.x + buttons.start.w && point.y >= buttons.start.y && point.y <= buttons.start.y + buttons.start.h) {
        audio.unlock();
        audio.click();
        startMatch();
        return;
      }
      if (point.x >= buttons.diffPrev.x && point.x <= buttons.diffPrev.x + buttons.diffPrev.w && point.y >= buttons.diffPrev.y && point.y <= buttons.diffPrev.y + buttons.diffPrev.h) {
        difficulty = (difficulty + DIFFICULTY.length - 1) % DIFFICULTY.length;
        audio.click();
      } else if (point.x >= buttons.diffNext.x && point.x <= buttons.diffNext.x + buttons.diffNext.w && point.y >= buttons.diffNext.y && point.y <= buttons.diffNext.y + buttons.diffNext.h) {
        difficulty = (difficulty + 1) % DIFFICULTY.length;
        audio.click();
      } else if (point.x >= buttons.lenPrev.x && point.x <= buttons.lenPrev.x + buttons.lenPrev.w && point.y >= buttons.lenPrev.y && point.y <= buttons.lenPrev.y + buttons.lenPrev.h) {
        lengthIndex = (lengthIndex + MATCH_LENGTHS.length - 1) % MATCH_LENGTHS.length;
        audio.click();
      } else if (point.x >= buttons.lenNext.x && point.x <= buttons.lenNext.x + buttons.lenNext.w && point.y >= buttons.lenNext.y && point.y <= buttons.lenNext.y + buttons.lenNext.h) {
        lengthIndex = (lengthIndex + 1) % MATCH_LENGTHS.length;
        audio.click();
      }
    }
  }

  function handleMenuKeys() {
    for (const code of menuPresses.splice(0, menuPresses.length)) {
      if (code === 'ArrowLeft') difficulty = (difficulty + DIFFICULTY.length - 1) % DIFFICULTY.length;
      else if (code === 'ArrowRight') difficulty = (difficulty + 1) % DIFFICULTY.length;
      else if (code === 'ArrowUp') lengthIndex = (lengthIndex + 1) % MATCH_LENGTHS.length;
      else if (code === 'ArrowDown') lengthIndex = (lengthIndex + MATCH_LENGTHS.length - 1) % MATCH_LENGTHS.length;
      else if (code === 'Digit1') difficulty = 0;
      else if (code === 'Digit2') difficulty = 1;
      else if (code === 'Digit3') difficulty = 2;
    }
  }

  function handleActions() {
    const actions = input.takeActions();
    if (actions & ACTION_MUTE) {
      const muted = audio.toggleMute();
      announce(muted ? 'Sound off.' : 'Sound on.');
    }
    if (screen === SCREEN_TITLE) {
      handleMenuKeys();
      handleMenuClicks();
      if (actions & ACTION_CONFIRM) startMatch();
    } else if (screen === SCREEN_PLAY) {
      if (actions & ACTION_PAUSE) {
        screen = SCREEN_PAUSED;
        announce('Paused.');
      }
    } else if (screen === SCREEN_PAUSED) {
      // P or ENTER resumes; B quits back to the title screen.
      if (actions & ACTION_MENU) {
        screen = SCREEN_TITLE;
        announce('Moonlit Derby. Press Enter or click Kick Off to start.');
      } else if (actions & (ACTION_PAUSE | ACTION_CONFIRM)) {
        screen = SCREEN_PLAY;
        announce('Playing.');
      }
    } else if (screen === SCREEN_OVER) {
      // ENTER plays again; P or ESC (both arrive as ACTION_PAUSE) goes to the menu.
      if (actions & ACTION_CONFIRM) startMatch();
      else if (actions & ACTION_PAUSE) screen = SCREEN_TITLE;
    }
    return actions;
  }

  function stepWorld(actions) {
    if (screen !== SCREEN_PLAY) return;
    const move = input.move();
    const control = {
      mx: move.x,
      my: move.y,
      sprint: input.sprintHeld(),
      pass: Boolean(actions & ACTION_PASS),
      shoot: Boolean(actions & ACTION_SHOOT),
      aimY: move.y,
      switch: Boolean(actions & ACTION_SWITCH),
    };
    const events = world.step(STEP, control, false);
    if (events & EVENT_KICK) audio.kick();
    if (events & EVENT_SHOT) audio.kick();
    if (events & EVENT_GOAL) {
      audio.cheer();
      const state = world.state;
      announce(`Goal! ${state.goalText}. Owls ${state.score[0]}, Foxes ${state.score[1]}.`);
    }
    if (events & EVENT_FULLTIME) endMatch();
  }

  function frame(now) {
    requestAnimationFrame(frame);
    accumulator += Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    const actions = handleActions();
    if (screen === SCREEN_TITLE) {
      // The title backdrop is a live match played by both AIs.
      world.state.attract = true;
      while (accumulator >= STEP) {
        world.step(STEP, null, true);
        accumulator -= STEP;
      }
      world.state.attract = false;
      // Keep the title's backdrop in play phase so the scoreboard ticks over.
      if (world.state.phase !== 'play') world.state.phase = 'play';
    } else if (screen === SCREEN_PLAY) {
      // One-shot presses count once per frame even when the loop catches up
      // over several steps: clear them after the first step runs.
      let once = actions;
      while (accumulator >= STEP && screen === SCREEN_PLAY) {
        stepWorld(once);
        once = 0;
        accumulator -= STEP;
      }
    } else {
      accumulator = 0;
    }
    renderer.draw(world.state, screen, ui());
  }

  // Leaving the tab pauses a running game rather than letting the clock run unseen.
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
    }
  });

  announce('Moonlit Derby. Press Enter or click Kick Off to start.');
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
