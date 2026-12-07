// Rendering: the pitch and its markings, the goals with nets, the players,
// the ball with its shrinking shadow and motion trail, the scoreboard,
// the banners and the goal confetti. Everything is drawn on one canvas.

import { CONFIG, clockText, halfLabel } from './config.js';
import { PITCH, goalMouth, goalMouthTop, goalMouthBottom } from './world.js';
import { shadowRadius } from './ball.js';

const STRIPES = 12;

export function drawGame(ctx, game) {
  drawStands(ctx, game);
  drawPitch(ctx);
  drawGoals(ctx);
  drawPlayers(ctx, game);
  drawBall(ctx, game);
  drawScoreboard(ctx, game);
  drawHud(ctx, game);
  drawConfetti(ctx, game);
  drawBanners(ctx, game);
}

// The crowd: rows of little dots around the pitch that jump when excited.
export function drawStands(ctx, game) {
  ctx.fillStyle = '#14532d';
  ctx.fillRect(0, 0, CONFIG.canvasWidth, CONFIG.canvasHeight);
  const jump = game.crowdExcite > 0 ? Math.sin(performance.now() / 90) * 4 * game.crowdExcite : 0;
  const colours = ['#fca5a5', '#fde68a', '#bfdbfe', '#fbcfe8', '#bbf7d0', '#e2e8f0'];
  for (let row = 0; row < 2; row++) {
    for (let x = 70; x < 1210; x += 22) {
      const colourIndex = (Math.floor(x / 22) + row * 3) % colours.length;
      ctx.fillStyle = colours[colourIndex];
      ctx.beginPath();
      ctx.arc(x, 26 + row * 16 + (row === 0 ? jump : -jump), 4.5, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  // The scoreboard below carries the fixture line; the stands stay clean
  // so the clock never collides with any text up here.
}

// The green pitch with mowing stripes and white markings.
export function drawPitch(ctx) {
  const { left, top, right, bottom } = PITCH;
  const w = right - left;
  const h = bottom - top;
  for (let i = 0; i < STRIPES; i++) {
    ctx.fillStyle = i % 2 === 0 ? '#22a355' : '#1e9e4e';
    ctx.fillRect(left + (w / STRIPES) * i, top, w / STRIPES + 1, h);
  }
  ctx.strokeStyle = 'rgba(255,255,255,0.92)';
  ctx.lineWidth = 3;
  ctx.strokeRect(left, top, w, h);
  // Halfway line and centre circle.
  const cx = (left + right) / 2;
  const cy = (top + bottom) / 2;
  ctx.beginPath();
  ctx.moveTo(cx, top);
  ctx.lineTo(cx, bottom);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(cx, cy, 78, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = 'rgba(255,255,255,0.92)';
  ctx.beginPath();
  ctx.arc(cx, cy, 5, 0, Math.PI * 2);
  ctx.fill();
  // Penalty boxes, six-yard boxes, spots and corner arcs, both ends.
  for (const side of [left, right]) {
    const dir = side === left ? 1 : -1;
    ctx.strokeRect(side, cy - 150, 150 * dir, 300);
    ctx.strokeRect(side, cy - 78, 62 * dir, 156);
    ctx.beginPath();
    ctx.arc(side + 108 * dir, cy, 5, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(side, top, 18, side === left ? 0 : Math.PI / 2, side === left ? Math.PI / 2 : Math.PI);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(side, bottom, 18, side === left ? -Math.PI / 2 : Math.PI, side === left ? 0 : Math.PI * 1.5);
    ctx.stroke();
  }
}

// The goals: white posts, a net drawn as a grid, behind each goal line.
export function drawGoals(ctx) {
  const depth = CONFIG.goalDepth;
  for (const team of ['home', 'away']) {
    const mouth = goalMouth(team);
    const x0 = team === 'home' ? mouth.x : mouth.x - depth;
    const top = goalMouthTop(team);
    const bottom = goalMouthBottom(team);
    ctx.fillStyle = 'rgba(255,255,255,0.16)';
    ctx.fillRect(x0, top, depth, bottom - top);
    ctx.strokeStyle = 'rgba(255,255,255,0.55)';
    ctx.lineWidth = 1;
    for (let gx = x0; gx <= x0 + depth; gx += 8) {
      ctx.beginPath();
      ctx.moveTo(gx, top);
      ctx.lineTo(gx, bottom);
      ctx.stroke();
    }
    for (let gy = top; gy <= bottom; gy += 8) {
      ctx.beginPath();
      ctx.moveTo(x0, gy);
      ctx.lineTo(x0 + depth, gy);
      ctx.stroke();
    }
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 4;
    ctx.strokeRect(x0, top, depth, bottom - top);
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(mouth.x, top, CONFIG.goalPostRadius + 1, 0, Math.PI * 2);
    ctx.arc(mouth.x, bottom, CONFIG.goalPostRadius + 1, 0, Math.PI * 2);
    ctx.fill();
  }
}

// Every player: a kit-coloured disc, a number, a direction tick, a ring on
// the controlled player and a stamina bar under them.
export function drawPlayers(ctx, game) {
  for (const p of game.home.concat(game.away)) {
    const cfg = p.team === 'home' ? CONFIG.home : CONFIG.away;
    const kit = p.role === 'GK' ? cfg.keeperKit : cfg.kit;
    const diving = p.diveT > 0;
    const radius = diving ? 15 : 14;
    if (p.isControlled) {
      ctx.strokeStyle = '#facc15';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(p.x, p.y, radius + 7, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.fillStyle = 'rgba(0,0,0,0.28)';
    ctx.beginPath();
    ctx.ellipse(p.x, p.y + 12, 12, 5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = kit;
    ctx.beginPath();
    ctx.arc(p.x, p.y, radius, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = cfg.trim;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(p.x, p.y, radius, 0, Math.PI * 2);
    ctx.stroke();
    // Direction tick.
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(p.x, p.y);
    ctx.lineTo(p.x + p.facingX * (radius + 5), p.y + p.facingY * (radius + 5));
    ctx.stroke();
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 12px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(String(p.number), p.x, p.y + 0.5);
    if (p.isControlled) {
      drawStaminaBar(ctx, p);
    }
  }
}

function drawStaminaBar(ctx, p) {
  const w = 40;
  const h = 5;
  const x = p.x - w / 2;
  const y = p.y + 24;
  ctx.fillStyle = 'rgba(0,0,0,0.55)';
  ctx.fillRect(x - 1, y - 1, w + 2, h + 2);
  ctx.fillStyle = p.stamina > 30 ? '#4ade80' : '#f87171';
  ctx.fillRect(x, y, (w * p.stamina) / CONFIG.staminaMax, h);
}

// The ball: a white ball with dark patches, a motion trail while it flies,
// and a shadow that shrinks as it climbs.
export function drawBall(ctx, game) {
  const ball = game.ball;
  const shadow = shadowRadius(ball);
  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  ctx.beginPath();
  ctx.ellipse(ball.x, ball.y + 8, shadow, shadow * 0.45, 0, 0, Math.PI * 2);
  ctx.fill();
  const speed = Math.hypot(ball.vx, ball.vy);
  if (speed > 120) {
    for (let i = 0; i < ball.trail.length; i++) {
      const t = ball.trail[i];
      ctx.fillStyle = 'rgba(255,255,255,' + (0.05 + (i / ball.trail.length) * 0.25) + ')';
      ctx.beginPath();
      ctx.arc(t.x, t.y - ball.z * (i / ball.trail.length), ball.radius * (0.4 + (i / ball.trail.length) * 0.5), 0, Math.PI * 2);
      ctx.fill();
    }
  }
  const by = ball.y - ball.z;
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(ball.x, by, ball.radius, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#1e293b';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.arc(ball.x, by, ball.radius, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = '#1e293b';
  ctx.beginPath();
  ctx.arc(ball.x - 3, by - 3, 3.2, 0, Math.PI * 2);
  ctx.arc(ball.x + 4, by + 3, 2.6, 0, Math.PI * 2);
  ctx.arc(ball.x + 2, by - 5, 2.2, 0, Math.PI * 2);
  ctx.fill();
}

// The scoreboard strip at the top: score, clock and half, always visible.
export function drawScoreboard(ctx, game) {
  const cx = CONFIG.canvasWidth / 2;
  const top = 6;
  ctx.fillStyle = 'rgba(2,6,23,0.92)';
  roundRect(ctx, cx - 250, top, 500, 44, 8);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.25)';
  ctx.lineWidth = 1;
  roundRect(ctx, cx - 250, top, 500, 44, 8);
  ctx.stroke();
  ctx.font = 'bold 22px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#60a5fa';
  ctx.fillText(CONFIG.home.short, cx - 178, top + 23);
  ctx.fillStyle = '#f87171';
  ctx.fillText(CONFIG.away.short, cx + 178, top + 23);
  ctx.fillStyle = '#ffffff';
  ctx.fillText(game.score.home + '  -  ' + game.score.away, cx, top + 23);
  ctx.font = 'bold 17px system-ui, sans-serif';
  ctx.fillStyle = '#facc15';
  ctx.fillText(clockText(game.elapsed) + '  ·  ' + halfLabel(game.half), cx, top + 62);
  if (game.muted) {
    ctx.fillStyle = '#e2e8f0';
    ctx.font = '13px system-ui, sans-serif';
    ctx.textAlign = 'right';
    ctx.fillText('MUTED (M)', CONFIG.canvasWidth - 18, top + 22);
  }
}

// The shot-power bar while the player charges a shot, and the controls hint.
export function drawHud(ctx, game) {
  if (game.charging && game.shotPower > 0) {
    const p = game.controlled;
    const w = 64;
    const h = 8;
    const x = p.x - w / 2;
    const y = p.y - 34;
    ctx.fillStyle = 'rgba(0,0,0,0.6)';
    ctx.fillRect(x - 2, y - 2, w + 4, h + 4);
    const grad = ctx.createLinearGradient(x, y, x + w, y);
    grad.addColorStop(0, '#4ade80');
    grad.addColorStop(0.6, '#facc15');
    grad.addColorStop(1, '#ef4444');
    ctx.fillStyle = grad;
    ctx.fillRect(x, y, w * game.shotPower, h);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 12px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('SHOT', p.x, y - 6);
  }
  if (game.phase === 'play') {
    ctx.fillStyle = 'rgba(255,255,255,0.75)';
    ctx.font = '13px system-ui, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText('Move: WASD / Arrows · Pass: X · Shoot: hold Space · Sprint: Shift · Pause: P · Mute: M', 56, CONFIG.canvasHeight - 14);
  }
}

// Confetti particles that burst on a goal.
export function drawConfetti(ctx, game) {
  for (const c of game.confetti) {
    ctx.fillStyle = c.color;
    ctx.fillRect(c.x, c.y, c.size, c.size * 0.6);
  }
}

// Big centre banners: title, GOAL, half-time and full-time.
export function drawBanners(ctx, game) {
  if (game.phase === 'title') {
    overlay(ctx, 'rgba(2,6,23,0.72)');
    ctx.textAlign = 'center';
    ctx.fillStyle = '#facc15';
    ctx.font = 'bold 64px system-ui, sans-serif';
    ctx.fillText('KICKOFF CUP', CONFIG.canvasWidth / 2, 330);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 26px system-ui, sans-serif';
    ctx.fillText('AZURA FC  vs  CRIMSON FC', CONFIG.canvasWidth / 2, 384);
    ctx.font = '19px system-ui, sans-serif';
    ctx.fillStyle = '#e2e8f0';
    ctx.fillText('5-a-side · 2-minute match · first to the final whistle wins', CONFIG.canvasWidth / 2, 424);
    ctx.fillStyle = '#4ade80';
    ctx.font = 'bold 24px system-ui, sans-serif';
    ctx.fillText('Press ENTER to kick off', CONFIG.canvasWidth / 2, 486);
    ctx.fillStyle = '#cbd5e1';
    ctx.font = '16px system-ui, sans-serif';
    ctx.fillText('Move: WASD / Arrows   Pass: X   Shoot: hold Space   Sprint: Shift   Pause: P   Mute: M', CONFIG.canvasWidth / 2, 528);
    return;
  }
  if (game.phase === 'goal') {
    ctx.textAlign = 'center';
    ctx.fillStyle = '#facc15';
    ctx.font = 'bold 84px system-ui, sans-serif';
    ctx.fillText('GOAL!', CONFIG.canvasWidth / 2, 360);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 30px system-ui, sans-serif';
    const scorer = game.scorer === 'home' ? CONFIG.home.name : CONFIG.away.name;
    ctx.fillText(scorer + '  ' + game.score.home + ' - ' + game.score.away, CONFIG.canvasWidth / 2, 414);
    return;
  }
  if (game.phase === 'half') {
    overlay(ctx, 'rgba(2,6,23,0.55)');
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 52px system-ui, sans-serif';
    ctx.fillText('HALF TIME', CONFIG.canvasWidth / 2, 380);
    ctx.font = 'bold 26px system-ui, sans-serif';
    ctx.fillText(CONFIG.home.short + ' ' + game.score.home + ' - ' + game.score.away + ' ' + CONFIG.away.short, CONFIG.canvasWidth / 2, 428);
    return;
  }
  if (game.phase === 'end') {
    overlay(ctx, 'rgba(2,6,23,0.78)');
    ctx.textAlign = 'center';
    const winner = game.score.home > game.score.away ? CONFIG.home.name : game.score.away > game.score.home ? CONFIG.away.name : null;
    ctx.fillStyle = '#facc15';
    ctx.font = 'bold 56px system-ui, sans-serif';
    ctx.fillText('FULL TIME', CONFIG.canvasWidth / 2, 320);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 40px system-ui, sans-serif';
    ctx.fillText(CONFIG.home.short + ' ' + game.score.home + ' - ' + game.score.away + ' ' + CONFIG.away.short, CONFIG.canvasWidth / 2, 384);
    ctx.font = 'bold 28px system-ui, sans-serif';
    ctx.fillStyle = winner ? '#4ade80' : '#e2e8f0';
    ctx.fillText(winner ? winner + ' win the Kickoff Cup!' : 'A draw after a hard-fought cup tie!', CONFIG.canvasWidth / 2, 436);
    ctx.fillStyle = '#cbd5e1';
    ctx.font = '20px system-ui, sans-serif';
    ctx.fillText('Press R to play again', CONFIG.canvasWidth / 2, 492);
  }
}

function overlay(ctx, color) {
  ctx.fillStyle = color;
  ctx.fillRect(0, 0, CONFIG.canvasWidth, CONFIG.canvasHeight);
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
