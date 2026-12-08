// Everything the eye sees, and nothing else: the night pitch under four
// floodlights, the crowd in the stands, the players and the ball, the
// scoreboard and the clock, and the title, pause and full-time screens.
// The game world is a fixed 1280x720 logical area; draw() letterboxes it into
// whatever window the canvas has.

import { FIELD, FONT, MATCH_LENGTHS, PALETTE, TEAMS } from './config.js';
import { createRandom } from './random.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';

const LOGICAL_W = FIELD.width;
const LOGICAL_H = FIELD.height;
const PITCH = FIELD.pitch;
const CENTRE_X = PITCH.x + PITCH.width / 2;
const CENTRE_Y = PITCH.y + PITCH.height / 2;

/** Menu buttons in logical coordinates, for click hit-testing. */
const MENU = {
  diffPrev: { x: 330, y: 348, w: 44, h: 44 },
  diffNext: { x: 906, y: 348, w: 44, h: 44 },
  lenPrev: { x: 330, y: 418, w: 44, h: 44 },
  lenNext: { x: 906, y: 418, w: 44, h: 44 },
  start: { x: 490, y: 500, w: 300, h: 62 },
};

function formatClock(seconds) {
  const total = Math.max(0, Math.ceil(seconds));
  const m = Math.floor(total / 60);
  const s = total % 60;
  return `${m}:${s < 10 ? '0' : ''}${s}`;
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');
  const crowd = [];
  const crowdRandom = createRandom(20261207);
  // The stands ring the pitch: four banks of dots, each with its own bob phase.
  for (let i = 0; i < 420; i += 1) {
    const side = i % 4;
    let x;
    let y;
    if (side === 0) {
      x = 20 + crowdRandom() * (LOGICAL_W - 40);
      y = 18 + crowdRandom() * 62;
    } else if (side === 1) {
      x = 20 + crowdRandom() * (LOGICAL_W - 40);
      y = LOGICAL_H - 80 + crowdRandom() * 62;
    } else if (side === 2) {
      x = 12 + crowdRandom() * 44;
      y = 100 + crowdRandom() * (LOGICAL_H - 200);
    } else {
      x = LOGICAL_W - 56 + crowdRandom() * 44;
      y = 100 + crowdRandom() * (LOGICAL_H - 200);
    }
    crowd.push({
      x,
      y,
      phase: crowdRandom() * Math.PI * 2,
      color: crowdRandom() < 0.5 ? '#f5b942' : crowdRandom() < 0.75 ? '#2dd4bf' : '#e2e8f0',
      size: 2.2 + crowdRandom() * 2.4,
    });
  }

  function resize() {
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const w = Math.max(1, Math.floor(canvas.clientWidth * dpr));
    const h = Math.max(1, Math.floor(canvas.clientHeight * dpr));
    if (canvas.width !== w || canvas.height !== h) {
      canvas.width = w;
      canvas.height = h;
    }
  }

  function toLogical(clientX, clientY) {
    const rect = canvas.getBoundingClientRect();
    const scale = Math.min(rect.width / LOGICAL_W, rect.height / LOGICAL_H);
    const ox = (rect.width - LOGICAL_W * scale) / 2;
    const oy = (rect.height - LOGICAL_H * scale) / 2;
    return { x: (clientX - rect.left - ox) / scale, y: (clientY - rect.top - oy) / scale };
  }

  function beginFrame() {
    resize();
    const scale = Math.min(canvas.width / LOGICAL_W, canvas.height / LOGICAL_H);
    const ox = (canvas.width - LOGICAL_W * scale) / 2;
    const oy = (canvas.height - LOGICAL_H * scale) / 2;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = PALETTE.night;
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.setTransform(scale, 0, 0, scale, ox, oy);
    return scale;
  }

  function drawStands(time, excitement) {
    ctx.fillStyle = PALETTE.stand;
    ctx.fillRect(0, 0, LOGICAL_W, LOGICAL_H);
    ctx.strokeStyle = PALETTE.standEdge;
    ctx.lineWidth = 2;
    ctx.strokeRect(6, 6, LOGICAL_W - 12, LOGICAL_H - 12);
    for (const dot of crowd) {
      const jump = excitement * (3 + Math.abs(Math.sin(time * 9 + dot.phase)) * 7);
      ctx.fillStyle = dot.color;
      ctx.globalAlpha = 0.55 + excitement * 0.45;
      ctx.beginPath();
      ctx.arc(dot.x, dot.y - jump, dot.size, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  function drawFloodlights() {
    const towers = [
      { x: 56, y: 96 },
      { x: LOGICAL_W - 56, y: 96 },
      { x: 56, y: LOGICAL_H - 96 },
      { x: LOGICAL_W - 56, y: LOGICAL_H - 96 },
    ];
    for (const t of towers) {
      ctx.strokeStyle = '#475569';
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.moveTo(t.x, t.y + 26);
      ctx.lineTo(t.x, t.y);
      ctx.stroke();
      ctx.fillStyle = '#cbd5e1';
      ctx.fillRect(t.x - 14, t.y - 8, 28, 12);
      const glow = ctx.createRadialGradient(t.x, t.y, 4, t.x, t.y, 190);
      glow.addColorStop(0, 'rgba(255,247,214,0.5)');
      glow.addColorStop(1, 'rgba(255,247,214,0)');
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(t.x, t.y, 190, 0, Math.PI * 2);
      ctx.fill();
    }
    // Light pools over the pitch, stronger in the middle.
    const pool = ctx.createRadialGradient(CENTRE_X, CENTRE_Y, 60, CENTRE_X, CENTRE_Y, 720);
    pool.addColorStop(0, 'rgba(255,247,214,0.10)');
    pool.addColorStop(1, 'rgba(255,247,214,0)');
    ctx.fillStyle = pool;
    ctx.fillRect(PITCH.x - 40, PITCH.y - 40, PITCH.width + 80, PITCH.height + 80);
  }

  function drawPitch() {
    const stripes = 10;
    for (let i = 0; i < stripes; i += 1) {
      ctx.fillStyle = i % 2 === 0 ? PALETTE.grassA : PALETTE.grassB;
      ctx.fillRect(PITCH.x + (i * PITCH.width) / stripes, PITCH.y, PITCH.width / stripes, PITCH.height);
    }
    ctx.strokeStyle = PALETTE.line;
    ctx.lineWidth = 3;
    ctx.strokeRect(PITCH.x, PITCH.y, PITCH.width, PITCH.height);
    // Halfway line, centre circle and spot.
    ctx.beginPath();
    ctx.moveTo(CENTRE_X, PITCH.y);
    ctx.lineTo(CENTRE_X, PITCH.y + PITCH.height);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(CENTRE_X, CENTRE_Y, 78, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = PALETTE.line;
    ctx.beginPath();
    ctx.arc(CENTRE_X, CENTRE_Y, 4, 0, Math.PI * 2);
    ctx.fill();
    // Penalty boxes, goal areas and arcs, both ends.
    for (const side of [0, 1]) {
      const x0 = side === 0 ? PITCH.x : PITCH.x + PITCH.width;
      const dir = side === 0 ? 1 : -1;
      ctx.strokeRect(Math.min(x0, x0 + dir * 150), CENTRE_Y - 130, 150, 260);
      ctx.strokeRect(Math.min(x0, x0 + dir * 62), CENTRE_Y - 72, 62, 144);
      ctx.beginPath();
      ctx.arc(x0 + dir * 108, CENTRE_Y, 68, side === 0 ? -Math.PI / 3 : Math.PI - Math.PI / 3, side === 0 ? Math.PI / 3 : Math.PI + Math.PI / 3);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(x0 + dir * 108, CENTRE_Y, 4, 0, Math.PI * 2);
      ctx.fill();
    }
    // Corner arcs.
    ctx.lineWidth = 2;
    for (const [cx, cy, a0] of [
      [PITCH.x, PITCH.y, 0],
      [PITCH.x + PITCH.width, PITCH.y, Math.PI / 2],
      [PITCH.x + PITCH.width, PITCH.y + PITCH.height, Math.PI],
      [PITCH.x, PITCH.y + PITCH.height, -Math.PI / 2],
    ]) {
      ctx.beginPath();
      ctx.arc(cx, cy, 16, a0, a0 + Math.PI / 2);
      ctx.stroke();
    }
  }

  function drawGoals() {
    for (const side of [0, 1]) {
      const gx = side === 0 ? PITCH.x : PITCH.x + PITCH.width;
      const dir = side === 0 ? -1 : 1;
      const top = CENTRE_Y - FIELD.goalMouth / 2;
      const bottom = CENTRE_Y + FIELD.goalMouth / 2;
      // Net: a shallow box behind the line.
      ctx.fillStyle = 'rgba(255,255,255,0.06)';
      ctx.fillRect(Math.min(gx, gx + dir * FIELD.goalDepth), top, FIELD.goalDepth, FIELD.goalMouth);
      ctx.strokeStyle = PALETTE.net;
      ctx.lineWidth = 1;
      for (let i = 1; i < 6; i += 1) {
        ctx.beginPath();
        ctx.moveTo(gx + dir * ((i * FIELD.goalDepth) / 6), top);
        ctx.lineTo(gx + dir * ((i * FIELD.goalDepth) / 6), bottom);
        ctx.stroke();
      }
      for (let i = 1; i < 5; i += 1) {
        ctx.beginPath();
        ctx.moveTo(gx, top + (i * FIELD.goalMouth) / 5);
        ctx.lineTo(gx + dir * FIELD.goalDepth, top + (i * FIELD.goalMouth) / 5);
        ctx.stroke();
      }
      // Posts and crossbar.
      ctx.strokeStyle = PALETTE.post;
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.moveTo(gx, top);
      ctx.lineTo(gx + dir * FIELD.goalDepth, top);
      ctx.lineTo(gx + dir * FIELD.goalDepth, bottom);
      ctx.lineTo(gx, bottom);
      ctx.stroke();
      ctx.fillStyle = PALETTE.post;
      ctx.beginPath();
      ctx.arc(gx, top, 5, 0, Math.PI * 2);
      ctx.arc(gx, bottom, 5, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  function drawBall(ball) {
    const lift = ball.z * 0.9;
    const scale = 1 + ball.z / 320;
    // Shadow stays on the grass.
    ctx.fillStyle = 'rgba(0,0,0,0.35)';
    ctx.beginPath();
    ctx.ellipse(ball.x, ball.y + 4, 11 * scale, 4.5 * scale, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = PALETTE.ball;
    ctx.beginPath();
    ctx.arc(ball.x, ball.y - lift, 9 * scale, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(30,41,59,0.5)';
    ctx.lineWidth = 1;
    ctx.stroke();
    ctx.fillStyle = PALETTE.ballMark;
    ctx.beginPath();
    ctx.arc(ball.x, ball.y - lift, 3 * scale, 0, Math.PI * 2);
    ctx.fill();
    // Motion streak when it flies.
    const speed = Math.hypot(ball.vx, ball.vy);
    if (speed > 320) {
      ctx.strokeStyle = 'rgba(255,255,255,0.4)';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(ball.x, ball.y - lift);
      ctx.lineTo(ball.x - (ball.vx / speed) * 26, ball.y - lift - (ball.vy / speed) * 26);
      ctx.stroke();
    }
  }

  function drawPlayer(p, isControlled, isCarrier) {
    // Shadow.
    ctx.fillStyle = 'rgba(0,0,0,0.32)';
    ctx.beginPath();
    ctx.ellipse(p.x, p.y + 9, 13, 5, 0, 0, Math.PI * 2);
    ctx.fill();
    const team = p.team === 0 ? TEAMS.home : TEAMS.away;
    if (isControlled) {
      ctx.strokeStyle = '#fde68a';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(p.x, p.y, 20, 0, Math.PI * 2);
      ctx.stroke();
    }
    if (isCarrier) {
      ctx.strokeStyle = 'rgba(255,255,255,0.85)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(p.x, p.y, 16.5, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.fillStyle = team.kit;
    ctx.beginPath();
    ctx.arc(p.x, p.y, 13, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = team.trim;
    ctx.lineWidth = 2;
    ctx.stroke();
    // Facing tick.
    ctx.strokeStyle = team.trim;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(p.x, p.y);
    ctx.lineTo(p.x + p.fx * 10, p.y + p.fy * 10);
    ctx.stroke();
    // Number.
    ctx.fillStyle = '#0f172a';
    ctx.font = `bold 11px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(String(p.num), p.x, p.y + 0.5);
    if (isControlled) {
      ctx.fillStyle = '#fde68a';
      ctx.font = `bold 11px ${FONT}`;
      ctx.fillText('YOU', p.x, p.y - 28);
      // Stamina bar.
      ctx.fillStyle = 'rgba(0,0,0,0.55)';
      roundRect(ctx, p.x - 18, p.y + 20, 36, 5, 2.5);
      ctx.fill();
      ctx.fillStyle = p.stamina > 30 ? '#4ade80' : '#f87171';
      roundRect(ctx, p.x - 17, p.y + 21, 34 * (p.stamina / 100), 3, 1.5);
      ctx.fill();
    }
  }

  function drawConfetti(particles) {
    for (const pt of particles) {
      ctx.globalAlpha = Math.max(0, Math.min(1, pt.life));
      ctx.fillStyle = pt.color;
      ctx.fillRect(pt.x - 3, pt.y - 2, 6, 4);
    }
    ctx.globalAlpha = 1;
  }

  function drawScoreboard(state, difficultyName, lengthLabel) {
    const w = 430;
    const x = (LOGICAL_W - w) / 2;
    ctx.fillStyle = PALETTE.panel;
    roundRect(ctx, x, 10, w, 52, 10);
    ctx.fill();
    ctx.strokeStyle = PALETTE.panelEdge;
    ctx.lineWidth = 1.5;
    roundRect(ctx, x, 10, w, 52, 10);
    ctx.stroke();
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = TEAMS.home.kit;
    ctx.font = `bold 20px ${FONT}`;
    ctx.fillText('OWLS', x + 52, 30);
    ctx.fillStyle = TEAMS.away.kit;
    ctx.fillText('FOXES', x + w - 52, 30);
    ctx.fillStyle = PALETTE.text;
    ctx.font = `bold 26px ${FONT}`;
    ctx.fillText(`${state.score[0]}  –  ${state.score[1]}`, x + w / 2, 29);
    ctx.fillStyle = PALETTE.muted;
    ctx.font = `13px ${FONT}`;
    ctx.fillText(`${formatClock(state.clock)}  ·  ${difficultyName}  ·  ${lengthLabel}`, x + w / 2, 50);
  }

  function drawGoalBanner(state) {
    const pulse = 1 + Math.sin(state.time * 6) * 0.03;
    ctx.save();
    ctx.translate(CENTRE_X, 300);
    ctx.scale(pulse, pulse);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = `900 92px ${FONT}`;
    ctx.lineWidth = 10;
    ctx.strokeStyle = 'rgba(0,0,0,0.55)';
    ctx.strokeText('GOAL!', 0, 0);
    ctx.fillStyle = PALETTE.gold;
    ctx.fillText('GOAL!', 0, 0);
    ctx.font = `bold 24px ${FONT}`;
    ctx.fillStyle = PALETTE.text;
    ctx.fillText(state.goalText, 0, 62);
    ctx.restore();
  }

  function drawKickoffBanner() {
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = `bold 34px ${FONT}`;
    ctx.fillStyle = 'rgba(241,245,249,0.95)';
    ctx.fillText('KICK OFF', CENTRE_X, 300);
  }

  function drawVignette() {
    const g = ctx.createRadialGradient(CENTRE_X, CENTRE_Y, 320, CENTRE_X, CENTRE_Y, 760);
    g.addColorStop(0, 'rgba(0,0,0,0)');
    g.addColorStop(1, 'rgba(0,0,0,0.42)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, LOGICAL_W, LOGICAL_H);
  }

  function drawControlsHint() {
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = PALETTE.muted;
    ctx.font = `14px ${FONT}`;
    ctx.fillText('WASD / Arrows — move    SHIFT — sprint    SPACE — shoot    X — pass    Q — switch player    P — pause    M — mute', CENTRE_X, LOGICAL_H - 14);
  }

  function drawMenu(state, ui) {
    ctx.fillStyle = 'rgba(4,8,18,0.72)';
    ctx.fillRect(0, 0, LOGICAL_W, LOGICAL_H);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = PALETTE.gold;
    ctx.font = `900 76px ${FONT}`;
    ctx.fillText('MOONLIT DERBY', CENTRE_X, 150);
    ctx.fillStyle = PALETTE.text;
    ctx.font = `22px ${FONT}`;
    ctx.fillText('Five-a-side soccer under the floodlights — Owls vs Foxes', CENTRE_X, 200);
    ctx.fillStyle = PALETTE.muted;
    ctx.font = `15px ${FONT}`;
    ctx.fillText('First to the final whistle wins the night. Pass, sprint, shoot — and mind your stamina.', CENTRE_X, 228);

    // Difficulty row.
    ctx.fillStyle = PALETTE.text;
    ctx.font = `bold 16px ${FONT}`;
    ctx.textAlign = 'left';
    ctx.fillText('DIFFICULTY', 392, 370);
    drawArrowButton(MENU.diffPrev, '‹');
    drawArrowButton(MENU.diffNext, '›');
    ctx.textAlign = 'center';
    ctx.fillStyle = PALETTE.gold;
    ctx.font = `bold 22px ${FONT}`;
    ctx.fillText(ui.difficultyName, CENTRE_X, 370);
    ctx.fillStyle = PALETTE.muted;
    ctx.font = `14px ${FONT}`;
    ctx.fillText(ui.difficultyLabel, CENTRE_X, 394);

    // Length row.
    ctx.fillStyle = PALETTE.text;
    ctx.font = `bold 16px ${FONT}`;
    ctx.textAlign = 'left';
    ctx.fillText('MATCH LENGTH', 392, 440);
    drawArrowButton(MENU.lenPrev, '‹');
    drawArrowButton(MENU.lenNext, '›');
    ctx.textAlign = 'center';
    ctx.fillStyle = PALETTE.text;
    ctx.font = `bold 22px ${FONT}`;
    ctx.fillText(ui.lengthLabel, CENTRE_X, 440);

    // Start button.
    ctx.fillStyle = PALETTE.gold;
    roundRect(ctx, MENU.start.x, MENU.start.y, MENU.start.w, MENU.start.h, 12);
    ctx.fill();
    ctx.fillStyle = '#1c1005';
    ctx.font = `900 26px ${FONT}`;
    ctx.fillText('KICK OFF  ▶', CENTRE_X, MENU.start.y + MENU.start.h / 2 + 1);

    ctx.fillStyle = PALETTE.muted;
    ctx.font = `15px ${FONT}`;
    ctx.fillText('WASD / Arrows move · SHIFT sprint · SPACE shoot · X pass · Q switch player · P pause', CENTRE_X, 596);
    ctx.fillText('Click KICK OFF or press ENTER. Mouse works on the arrows too.', CENTRE_X, 620);
    if (ui.bestWin) {
      ctx.fillStyle = PALETTE.gold;
      ctx.font = `bold 15px ${FONT}`;
      ctx.fillText(`Best win so far: ${ui.bestWin}`, CENTRE_X, 656);
    }
  }

  function drawArrowButton(rect, glyph) {
    ctx.fillStyle = 'rgba(255,255,255,0.10)';
    roundRect(ctx, rect.x, rect.y, rect.w, rect.h, 8);
    ctx.fill();
    ctx.strokeStyle = PALETTE.panelEdge;
    ctx.lineWidth = 1.5;
    roundRect(ctx, rect.x, rect.y, rect.w, rect.h, 8);
    ctx.stroke();
    ctx.fillStyle = PALETTE.text;
    ctx.font = `bold 26px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(glyph, rect.x + rect.w / 2, rect.y + rect.h / 2 + 1);
  }

  function drawPaused() {
    ctx.fillStyle = 'rgba(4,8,18,0.7)';
    ctx.fillRect(0, 0, LOGICAL_W, LOGICAL_H);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = PALETTE.text;
    ctx.font = `900 64px ${FONT}`;
    ctx.fillText('PAUSED', CENTRE_X, 320);
    ctx.fillStyle = PALETTE.muted;
    ctx.font = `18px ${FONT}`;
    ctx.fillText('Press P or ENTER to resume · ESC back to the menu', CENTRE_X, 372);
  }

  function drawFullTime(state) {
    ctx.fillStyle = 'rgba(4,8,18,0.78)';
    ctx.fillRect(0, 0, LOGICAL_W, LOGICAL_H);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const homeWon = state.score[0] > state.score[1];
    const draw = state.score[0] === state.score[1];
    ctx.fillStyle = PALETTE.gold;
    ctx.font = `900 58px ${FONT}`;
    ctx.fillText('FULL TIME', CENTRE_X, 180);
    ctx.fillStyle = PALETTE.text;
    ctx.font = `bold 30px ${FONT}`;
    ctx.fillText(
      draw ? 'It ends all square under the lights.' : homeWon ? 'THE OWLS WIN THE NIGHT!' : 'THE FOXES TAKE THE DERBY.',
      CENTRE_X,
      240,
    );
    ctx.font = `900 84px ${FONT}`;
    ctx.fillStyle = TEAMS.home.kit;
    ctx.fillText(String(state.score[0]), CENTRE_X - 90, 330);
    ctx.fillStyle = PALETTE.text;
    ctx.fillText('–', CENTRE_X, 330);
    ctx.fillStyle = TEAMS.away.kit;
    ctx.fillText(String(state.score[1]), CENTRE_X + 90, 330);
    ctx.fillStyle = PALETTE.muted;
    ctx.font = `18px ${FONT}`;
    const totalPoss = state.possession[0] + state.possession[1];
    const homePoss = totalPoss > 0 ? Math.round((state.possession[0] / totalPoss) * 100) : 50;
    ctx.fillText(`Shots   Owls ${state.shots[0]}  ·  Foxes ${state.shots[1]}`, CENTRE_X, 420);
    ctx.fillText(`Possession   Owls ${homePoss}%  ·  Foxes ${100 - homePoss}%`, CENTRE_X, 452);
    ctx.fillStyle = PALETTE.text;
    ctx.font = `bold 20px ${FONT}`;
    ctx.fillText('ENTER — play again      ESC — back to menu', CENTRE_X, 520);
  }

  function draw(state, screen, ui) {
    beginFrame();
    const time = state.time;
    drawStands(time, state.excitement);
    drawPitch();
    drawGoals();
    // The controlled player and the ball carrier draw last-ish: players by y so
    // lower ones overlap upper ones.
    const ordered = [...state.players].sort((a, b) => a.y - b.y);
    for (const p of ordered) {
      drawPlayer(p, p.index === state.controlled && screen === SCREEN_PLAY, state.ball.owner === p);
    }
    drawBall(state.ball);
    drawConfetti(state.particles);
    drawFloodlights();
    drawVignette();
    drawScoreboard(state, ui.difficultyName, ui.lengthLabel);
    if (state.phase === 'goal') drawGoalBanner(state);
    else if (state.phase === 'kickoff' && screen === SCREEN_PLAY) drawKickoffBanner(state);
    if (screen === SCREEN_PLAY) drawControlsHint();
    if (screen === SCREEN_TITLE) drawMenu(state, ui);
    else if (screen === SCREEN_PAUSED) drawPaused();
    else if (screen === SCREEN_OVER) drawFullTime(state);
  }

  return { draw, toLogical, menuButtons: MENU };
}
