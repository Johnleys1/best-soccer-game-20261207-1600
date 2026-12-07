// Kickoff Cup configuration: pitch size, team identity, match length and tuning.
// Every number the rest of the game reads lives here so a tweak is one edit.

export const CONFIG = {
  canvasWidth: 1280,
  canvasHeight: 800,

  // The pitch rectangle in canvas pixels. The scoreboard strip sits above it.
  pitch: { left: 56, top: 96, right: 1224, bottom: 764 },
  goalDepth: 30,
  goalHalfWidth: 64,
  goalPostRadius: 5,
  crossbarHeight: 30,

  // A full match lasts this many real seconds; the clock shows it as 90:00.
  matchSeconds: 120,
  halfSeconds: 60,

  // Movement and stamina.
  playerSpeed: 215,
  sprintMultiplier: 1.55,
  staminaMax: 100,
  staminaDrainPerSecond: 34,
  staminaRegenPerSecond: 22,
  staminaMinToSprint: 12,

  // Ball.
  ballRadius: 9,
  ballFrictionPerSecond: 0.9,
  ballStopSpeed: 6,
  passTravelSeconds: 0.45, // a touch slower so the pass visibly travels
  shotBaseSpeed: 540,
  shotExtraSpeed: 430,
  shotLift: 150,
  gravityPerSecond: 420,

  // Shooting and passing ranges.
  shootRange: 300,
  tackleRadius: 20,
  controlRadius: 22,
  passPickMinScore: 0,

  // Teams. Original names, original colours.
  home: {
    name: 'Azura FC',
    short: 'AZURA',
    kit: '#2563eb',
    trim: '#dbeafe',
    keeperKit: '#f59e0b',
    attackDirection: 1, // attacks the right-hand goal
  },
  away: {
    name: 'Crimson FC',
    short: 'CRIMSON',
    kit: '#dc2626',
    trim: '#fee2e2',
    keeperKit: '#16a34a',
    attackDirection: -1, // attacks the left-hand goal
  },

  // Presentation.
  goalBannerSeconds: 2.4,
  halfTimeSeconds: 3.2,
  kickInPauseSeconds: 0.9,
  confettiCount: 130,
};

// The match clock is shown as a 90-minute clock: real seconds map onto it.
export function clockText(elapsedSeconds) {
  const shown = (elapsedSeconds / CONFIG.matchSeconds) * 90;
  const minutes = Math.floor(shown);
  const seconds = Math.floor((shown - minutes) * 60);
  return String(minutes).padStart(2, '0') + ':' + String(seconds).padStart(2, '0');
}

export function halfLabel(half) {
  return half === 1 ? '1ST' : '2ND';
}
