// Moonlit Derby — every tuning number and colour in one place.
// The pitch is a fixed 1280x720 logical area; the renderer scales it to the
// window, so no rule below depends on the screen size.

export const STEP = 1 / 60;

export const FIELD = {
  width: 1280,
  height: 720,
  // The painted pitch, inside the stands.
  pitch: { x: 80, y: 110, width: 1120, height: 530 },
  goalDepth: 34,
  goalMouth: 150,
};

export const TEAMS = {
  home: { key: 'home', name: 'OWLS', full: 'Amber Owls', kit: '#f5b942', trim: '#7a4d00', shorts: '#2b2118' },
  away: { key: 'away', name: 'FOXES', full: 'Teal Foxes', kit: '#2dd4bf', trim: '#0b4f46', shorts: '#10201d' },
};

export const PLAYER = {
  radius: 13,
  walkSpeed: 235,
  sprintSpeed: 335,
  accel: 1500,
  staminaMax: 100,
  staminaDrain: 32,
  staminaRegen: 15,
  staminaRegenIdle: 26,
  // Seconds an opponent must stay glued to the carrier to poke the ball loose.
  stealTime: 0.42,
  // Seconds after a pass or a shot before the same player can collect again.
  collectCooldown: 0.25,
};

export const BALL = {
  radius: 9,
  friction: 0.55,
  stopSpeed: 14,
  passSpeed: 640,
  shootSpeed: 730,
  shootRise: 210,
  dribbleGap: 24,
  collectRadius: 24,
  maxSpeed: 980,
};

export const GOAL = {
  celebrateSeconds: 2.8,
  kickoffSeconds: 1.4,
};

/** Match lengths offered on the menu, in seconds. */
export const MATCH_LENGTHS = [60, 120, 180];

/** Difficulty: how fast and how sharp the Foxes are. */
export const DIFFICULTY = [
  { name: 'EASY', aiSpeed: 0.86, press: 1, reaction: 0.55, gkReach: 0.8, label: 'Easy — learn the ropes' },
  { name: 'NORMAL', aiSpeed: 1.0, press: 2, reaction: 0.4, gkReach: 1.0, label: 'Normal — a fair derby' },
  { name: 'HARD', aiSpeed: 1.12, press: 2, reaction: 0.28, gkReach: 1.18, label: 'Hard — the Foxes hunt' },
];

export const PALETTE = {
  night: '#070d1d',
  stand: '#0d1526',
  standEdge: '#1b2742',
  grassA: '#2f8f4e',
  grassB: '#2a8447',
  line: 'rgba(255,255,255,0.92)',
  lineSoft: 'rgba(255,255,255,0.55)',
  post: '#f8fafc',
  net: 'rgba(255,255,255,0.35)',
  ball: '#f8fafc',
  ballMark: '#1e293b',
  text: '#f1f5f9',
  muted: '#9fb0c8',
  gold: '#f5b942',
  panel: 'rgba(7,13,29,0.88)',
  panelEdge: '#334155',
  flood: '#fff7d6',
};

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';

/** Where the best win is kept between visits (this browser only). */
export const BEST_KEY = 'moonlit-derby.best-win';
