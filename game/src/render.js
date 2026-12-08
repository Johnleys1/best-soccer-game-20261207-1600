// Monsoon Cup — canvas rendering: the wet pitch under floodlights, rain,
// the crowd in the stands, the players and ball, the scoreboard, and every
// screen (menu, goal banner, penalties, full-time, champion).

import { VIEW_W, VIEW_H, HUD_H, PITCH, GOAL_MOUTH, GOAL_DEPTH, TEAMS, fmtClock, clamp } from './config.js';
import { possessionPct } from './tournament.js';

const RAIN_COUNT = 170;

export function makeRain(rng) {
  const drops = [];
  for (let i = 0; i < RAIN_COUNT; i++) {
    drops.push({ x: rng() * VIEW_W, y: rng() * VIEW_H, len: 9 + rng() * 12, speed: 520 + rng() * 260 });
  }
  return drops;
}

export function stepRain(drops, dt) {
  for (const d of drops) {
    d.y += d.speed * dt;
    d.x += d.speed * dt * 0.22;
    if (d.y > VIEW_H) { d.y = -20; d.x = Math.random() * VIEW_W; }
    if (d.x > VIEW_W) d.x = -10;
  }
}

function drawStands(ctx, G, t) {
  ctx.fillStyle = '#101a2e';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  // Crowd: rows of dots around the pitch, jumping when a goal just went in.
  const jump = G.goalFlash > 0 ? Math.sin(t * 18) * 5 : 0;
  for (let row = 0; row < 3; row++) {
    for (let x = 14; x < VIEW_W; x += 13) {
      const top = row < 3;
      const y = top ? 8 + row * 11 : VIEW_H - 8 - row * 11;
      const hue = (x * 7 + row * 53) % 360;
      ctx.fillStyle = `hsl(${hue} 55% ${38 + (row % 2) * 14}%)`;
      const j = (Math.floor(x / 13) + row) % 4 === 0 ? jump : 0;
      ctx.fillRect(x, y + j, 5, 6);
    }
  }
  // Floodlight glow in the corners.
  for (const [lx, ly] of [[40, 30], [VIEW_W - 40, 30], [40, VIEW_H - 30], [VIEW_W - 40, VIEW_H - 30]]) {
    const g = ctx.createRadialGradient(lx, ly, 4, lx, ly, 150);
    g.addColorStop(0, 'rgba(255,244,200,0.28)');
    g.addColorStop(1, 'rgba(255,244,200,0)');
    ctx.fillStyle = g;
    ctx.fillRect(lx - 150, ly - 150, 300, 300);
  }
}

function drawPitch(ctx, G) {
  const { x0, y0, x1, y1 } = PITCH;
  // Wet grass: mow stripes plus a glossy sheen under the lights.
  for (let i = 0; i < 10; i++) {
    ctx.fillStyle = i % 2 ? '#1d7a37' : '#228a3e';
    ctx.fillRect(x0 + (i * (x1 - x0)) / 10, y0, (x1 - x0) / 10 + 1, y1 - y0);
  }
  const sheen = ctx.createLinearGradient(x0, y0, x0, y1);
  sheen.addColorStop(0, 'rgba(190,225,255,0.10)');
  sheen.addColorStop(0.5, 'rgba(190,225,255,0.02)');
  sheen.addColorStop(1, 'rgba(190,225,255,0.09)');
  ctx.fillStyle = sheen;
  ctx.fillRect(x0, y0, x1 - x0, y1 - y0);
  // Puddle glints.
  ctx.fillStyle = 'rgba(200,230,255,0.10)';
  for (const [px, py, pw] of [[210, 180, 46], [560, 420, 60], [760, 150, 38], [380, 480, 52]]) {
    ctx.beginPath(); ctx.ellipse(px, py, pw, 7, 0, 0, Math.PI * 2); ctx.fill();
  }
  // Lines.
  ctx.strokeStyle = 'rgba(255,255,255,0.85)';
  ctx.lineWidth = 2;
  ctx.strokeRect(x0, y0, x1 - x0, y1 - y0);
  ctx.beginPath(); ctx.moveTo((x0 + x1) / 2, y0); ctx.lineTo((x0 + x1) / 2, y1); ctx.stroke();
  ctx.beginPath(); ctx.arc((x0 + x1) / 2, (y0 + y1) / 2, 52, 0, Math.PI * 2); ctx.stroke();
  ctx.beginPath(); ctx.arc((x0 + x1) / 2, (y0 + y1) / 2, 3, 0, Math.PI * 2); ctx.fillStyle = '#fff'; ctx.fill();
  // Boxes and penalty spots.
  for (const left of [true, false]) {
    const bx = left ? x0 : x1 - 110;
    ctx.strokeRect(bx, y0 + 88, 110, y1 - y0 - 176);
    const sx = left ? x0 + 76 : x1 - 76;
    ctx.beginPath(); ctx.arc(sx, (y0 + y1) / 2, 3, 0, Math.PI * 2); ctx.fill();
  }
  // Goals: white frames standing off each end line.
  for (const left of [true, false]) {
    const gx = left ? x0 - GOAL_DEPTH : x1;
    ctx.fillStyle = 'rgba(255,255,255,0.16)';
    ctx.fillRect(gx, GOAL_MOUTH.y0, GOAL_DEPTH, GOAL_MOUTH.y1 - GOAL_MOUTH.y0);
    ctx.strokeStyle = '#fff'; ctx.lineWidth = 3;
    ctx.strokeRect(gx, GOAL_MOUTH.y0, GOAL_DEPTH, GOAL_MOUTH.y1 - GOAL_MOUTH.y0);
    ctx.strokeStyle = 'rgba(255,255,255,0.5)'; ctx.lineWidth = 1;
    for (let gy = GOAL_MOUTH.y0 + 12; gy < GOAL_MOUTH.y1; gy += 12) {
      ctx.beginPath(); ctx.moveTo(gx, gy); ctx.lineTo(gx + GOAL_DEPTH, gy); ctx.stroke();
    }
  }
}

function drawPlayer(ctx, p, G, t) {
  const team = p.team === 'player' ? TEAMS.player : (G.tournament.opponentKey === 'final' ? TEAMS.final : TEAMS.semi);
  const bob = p.sprinting ? Math.sin(t * 22 + p.num * 3) * 1.5 : 0;
  // Shadow.
  ctx.fillStyle = 'rgba(0,0,0,0.30)';
  ctx.beginPath(); ctx.ellipse(p.x, p.y + 12, 12, 4, 0, 0, Math.PI * 2); ctx.fill();
  // Body: kit circle with trim ring and number.
  ctx.fillStyle = team.color;
  ctx.beginPath(); ctx.arc(p.x, p.y + bob, 13, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = team.trim; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.arc(p.x, p.y + bob, 13, 0, Math.PI * 2); ctx.stroke();
  ctx.fillStyle = '#06222e';
  ctx.font = 'bold 11px sans-serif';
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText(String(p.num), p.x, p.y + bob + 0.5);
  // Controlled player: ring + arrow.
  if (G.controlled === p) {
    ctx.strokeStyle = '#ffe14d'; ctx.lineWidth = 2.5;
    ctx.beginPath(); ctx.arc(p.x, p.y + bob, 18, 0, Math.PI * 2); ctx.stroke();
    ctx.fillStyle = '#ffe14d';
    ctx.beginPath();
    ctx.moveTo(p.x, p.y - 26 + bob); ctx.lineTo(p.x - 6, p.y - 18 + bob); ctx.lineTo(p.x + 6, p.y - 18 + bob);
    ctx.closePath(); ctx.fill();
  }
  // Stamina arc under the controlled player when sprinting or tired.
  if (G.controlled === p && (p.sprinting || p.stamina < 99)) {
    ctx.fillStyle = 'rgba(0,0,0,0.45)';
    ctx.fillRect(p.x - 16, p.y + 20, 32, 5);
    ctx.fillStyle = p.stamina > 35 ? '#7dff6a' : '#ff5a4d';
    ctx.fillRect(p.x - 15, p.y + 21, 30 * clamp(p.stamina / 100, 0, 1), 3);
  }
}

function drawBall(ctx, ball) {
  const lift = ball.z;
  // Motion trail so the ball still reads at speed.
  const speed = Math.hypot(ball.vx, ball.vy);
  if (speed > 120) {
    const nx = ball.vx / speed, ny = ball.vy / speed;
    for (let i = 1; i <= 3; i++) {
      ctx.fillStyle = `rgba(255,255,255,${0.20 - i * 0.05})`;
      ctx.beginPath();
      ctx.arc(ball.x - nx * i * 11, ball.y - ny * i * 11 - lift, 7 - i, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  ctx.beginPath(); ctx.ellipse(ball.x, ball.y + 6, 8 - Math.min(4, lift / 14), 3, 0, 0, Math.PI * 2); ctx.fill();
  const by = ball.y - lift;
  ctx.fillStyle = '#f8f8f8';
  ctx.beginPath(); ctx.arc(ball.x, by, 7, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = '#222'; ctx.lineWidth = 1;
  ctx.beginPath(); ctx.arc(ball.x, by, 7, 0, Math.PI * 2); ctx.stroke();
  ctx.fillStyle = '#222';
  ctx.beginPath(); ctx.arc(ball.x, by, 2.6, 0, Math.PI * 2); ctx.fill();
}

function drawRain(ctx, drops) {
  ctx.strokeStyle = 'rgba(200,220,255,0.35)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  for (const d of drops) {
    ctx.moveTo(d.x, d.y);
    ctx.lineTo(d.x - d.len * 0.22, d.y - d.len);
  }
  ctx.stroke();
}

function drawScoreboard(ctx, G) {
  const opp = G.tournament.opponentKey === 'final' ? TEAMS.final : TEAMS.semi;
  ctx.fillStyle = 'rgba(6,16,30,0.88)';
  ctx.fillRect(0, 0, VIEW_W, HUD_H);
  ctx.fillStyle = '#ffe14d';
  ctx.fillRect(0, HUD_H - 3, VIEW_W, 3);
  ctx.textBaseline = 'middle';
  // Stage + teams + score, centred.
  ctx.font = 'bold 13px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillStyle = '#9fd8ff';
  const stage = G.state === 'penalties' ? 'ADU PENALTI'
    : G.tournament.stage === 'semi' ? 'SEMI-FINAL' : 'FINAL';
  ctx.fillText(`MONSOON CUP  •  ${stage}`, VIEW_W / 2, 13);
  ctx.font = 'bold 20px sans-serif';
  ctx.fillStyle = TEAMS.player.color;
  ctx.textAlign = 'right';
  ctx.fillText(TEAMS.player.short, VIEW_W / 2 - 46, 34);
  ctx.fillStyle = '#fff';
  ctx.textAlign = 'center';
  ctx.fillText(`${G.tournament.score.player} - ${G.tournament.score.opp}`, VIEW_W / 2, 34);
  ctx.fillStyle = opp.color;
  ctx.textAlign = 'left';
  ctx.fillText(opp.short, VIEW_W / 2 + 46, 34);
  // Clock on the right, difficulty on the left.
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 18px monospace';
  ctx.textAlign = 'right';
  ctx.fillText(G.state === 'penalties' ? 'PEN' : fmtClock(G.timeLeft), VIEW_W - 16, 34);
  ctx.font = '12px sans-serif';
  ctx.textAlign = 'left';
  ctx.fillStyle = '#9fd8ff';
  ctx.fillText(G.difficulty.label + '  •  ' + (G.rain ? 'HUJAN' : ''), 16, 34);
}

function panel(ctx, x, y, w, h) {
  ctx.fillStyle = 'rgba(5,14,28,0.88)';
  ctx.fillRect(x, y, w, h);
  ctx.strokeStyle = '#ffe14d'; ctx.lineWidth = 2;
  ctx.strokeRect(x, y, w, h);
}

function drawMenu(ctx, G) {
  panel(ctx, 180, 90, 600, 420);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#7fc4ff';
  ctx.font = 'bold 15px sans-serif';
  ctx.fillText('HUJAN DERAS  •  LAMPU SOROT  •  5 LAWAN 5', 480, 128);
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 64px Georgia, serif';
  ctx.fillText('MONSOON CUP', 480, 196);
  ctx.fillStyle = '#ffe14d';
  ctx.font = 'bold 18px sans-serif';
  ctx.fillText(G.tournament.stage === 'final' ? 'FINAL — Surabaya Tide menanti' : 'SEMI-FINAL — kalahkan Bandung Storm', 480, 232);
  ctx.fillStyle = '#d7ecff';
  ctx.font = '15px sans-serif';
  ctx.fillText('Gerak: WASD / panah      Umpan: J      Tembak: K      Ganti pemain: L      Sprint: Shift', 480, 272);
  ctx.fillText('Menang semi-final untuk lolos ke final. Seri di waktu penuh? Adu penalti.', 480, 298);
  ctx.font = 'bold 15px sans-serif';
  ctx.fillStyle = '#fff';
  ctx.fillText('KESULITAN  (← → untuk memilih)', 480, 336);
  for (const [i, key] of ['easy', 'normal'].entries()) {
    const bx = 380 + i * 110, by = 352, bw = 90, bh = 36;
    const sel = G.difficultyKey === key;
    ctx.fillStyle = sel ? '#ffe14d' : 'rgba(255,255,255,0.12)';
    ctx.fillRect(bx, by, bw, bh);
    ctx.fillStyle = sel ? '#06222e' : '#fff';
    ctx.font = 'bold 15px sans-serif';
    ctx.fillText(key === 'easy' ? 'Mudah' : 'Normal', bx + bw / 2, by + 19);
  }
  ctx.fillStyle = '#19c8e8';
  ctx.fillRect(360, 412, 240, 48);
  ctx.fillStyle = '#06222e';
  ctx.font = 'bold 22px sans-serif';
  ctx.fillText('▶  MULAI  (Enter)', 480, 442);
  ctx.fillStyle = '#9fd8ff';
  ctx.font = '13px sans-serif';
  ctx.fillText('Skor, statistik tembakan dan penguasaan bola tampil di layar akhir.', 480, 488);
}

function drawGoalBanner(ctx, G) {
  ctx.fillStyle = 'rgba(5,14,28,0.72)';
  ctx.fillRect(0, 230, VIEW_W, 110);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffe14d';
  ctx.font = 'bold 54px Georgia, serif';
  ctx.fillText('GOOOL!', 480, 292);
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 19px sans-serif';
  ctx.fillText(G.goalText, 480, 322);
}

function drawPenalties(ctx, G) {
  const p = G.tournament.penalties;
  panel(ctx, 230, 120, 500, 330);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffe14d';
  ctx.font = 'bold 26px Georgia, serif';
  ctx.fillText('ADU PENALTI', 480, 158);
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 30px sans-serif';
  ctx.fillText(`${p.scored.player}  -  ${p.scored.opp}`, 480, 200);
  ctx.font = '14px sans-serif';
  ctx.fillStyle = '#9fd8ff';
  ctx.fillText(`Ronde ${Math.min(p.round, 5)}${p.suddenDeath ? ' — sudden death' : ''}  •  Tendangan: ${p.kicks.player + p.kicks.opp}`, 480, 226);
  if (p.lastResult) {
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 16px sans-serif';
    ctx.fillText(p.lastResult, 480, 256);
  }
  if (p.turn === 'playerKick') {
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 16px sans-serif';
    ctx.fillText('Giliranmu menendang — pilih arah (← →) lalu SPASI', 480, 292);
  } else {
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 16px sans-serif';
    ctx.fillText('Giliranmu jadi kiper — arah (← →) lalu SPASI untuk melompat', 480, 292);
  }
  // Aim / keeper zones.
  for (let i = 0; i < 3; i++) {
    const zx = 400 + i * 80, zy = 330, zw = 64, zh = 44;
    const active = p.aim === i;
    ctx.fillStyle = active ? '#ffe14d' : 'rgba(255,255,255,0.14)';
    ctx.fillRect(zx, zy, zw, zh);
    ctx.fillStyle = active ? '#06222e' : '#fff';
    ctx.font = 'bold 14px sans-serif';
    ctx.fillText(['KIRI', 'TENGAH', 'KANAN'][i], zx + zw / 2, zy + 26);
  }
  ctx.fillStyle = '#9fd8ff';
  ctx.font = '13px sans-serif';
  ctx.fillText('Kiper lawan menebak arahmu — tengah paling mudah ditebak, pojok paling sulit.', 480, 416);
}

function drawEndScreen(ctx, G) {
  const t = G.tournament;
  const opp = t.opponentKey === 'final' ? TEAMS.final : TEAMS.semi;
  const title = G.endKind === 'champion' ? 'JUARA MONSOON CUP!'
    : G.endKind === 'won' ? 'MENANG!'
    : G.endKind === 'lost' ? 'TURNAMEN BERAKHIR' : 'PERTANDINGAN SELESAI';
  panel(ctx, 190, 96, 580, 408);
  ctx.textAlign = 'center';
  ctx.fillStyle = G.endKind === 'lost' ? '#ff8c7a' : '#ffe14d';
  ctx.font = 'bold 40px Georgia, serif';
  ctx.fillText(title, 480, 152);
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 22px sans-serif';
  const stageName = t.stage === 'semi' ? 'Semi-final' : 'Final';
  ctx.fillText(`${stageName}: ${TEAMS.player.name} ${t.score.player} - ${t.score.opp} ${opp.name}`, 480, 196);
  if (t.penalties && t.penalties.winner) {
    ctx.font = '16px sans-serif';
    ctx.fillStyle = '#9fd8ff';
    ctx.fillText(`Adu penalti ${t.penalties.scored.player} - ${t.penalties.scored.opp}`, 480, 226);
  }
  // Statistics.
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 17px sans-serif';
  ctx.fillText('STATISTIK PERTANDINGAN', 480, 268);
  ctx.font = '16px sans-serif';
  ctx.textAlign = 'right';
  ctx.fillText(`${TEAMS.player.short} Tembakan: ${t.stats.shots.player}`, 470, 300);
  ctx.textAlign = 'left';
  ctx.fillText(`${opp.short} Tembakan: ${t.stats.shots.opp}`, 490, 300);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#9fd8ff';
  ctx.fillText(`Penguasaan bola — ${TEAMS.player.short} ${possessionPct(t)}%  :  ${100 - possessionPct(t)}% ${opp.short}`, 480, 330);
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 17px sans-serif';
  if (G.endKind === 'champion') {
    ctx.fillText('Kamu menjuarai Monsoon Cup di tengah hujan!', 480, 372);
    ctx.fillStyle = '#ffe14d';
    ctx.fillText('Tekan R untuk main lagi dari semi-final.', 480, 404);
  } else if (G.endKind === 'won') {
    ctx.fillText('Lolos ke FINAL melawan Surabaya Tide!', 480, 372);
    ctx.fillStyle = '#ffe14d';
    ctx.fillText('Tekan Enter untuk masuk final.', 480, 404);
  } else {
    ctx.fillText('Terima kasih sudah bermain di tengah hujan.', 480, 372);
    ctx.fillStyle = '#ffe14d';
    ctx.fillText('Tekan R untuk mengulang turnamen dari semi-final.', 480, 404);
  }
  ctx.fillStyle = '#9fd8ff';
  ctx.font = '13px sans-serif';
  ctx.fillText('Monsoon Cup — game sepak bola 5 lawan 5 di bawah hujan.', 480, 478);
}

export function draw(ctx, G, t) {
  drawStands(ctx, G, t);
  drawPitch(ctx, G);
  // Wet-pitch reflections of the players: a faint flipped copy.
  ctx.save();
  ctx.globalAlpha = 0.10;
  for (const p of G.players) {
    ctx.fillStyle = p.team === 'player' ? TEAMS.player.color : '#ff8c2e';
    ctx.beginPath(); ctx.ellipse(p.x, p.y + 24, 10, 4, 0, 0, Math.PI * 2); ctx.fill();
  }
  ctx.restore();
  for (const p of G.players) drawPlayer(ctx, p, G, t);
  drawBall(ctx, G.ball);
  drawRain(ctx, G.rain);
  drawScoreboard(ctx, G);
  // Controls hint during play.
  if (G.state === 'playing') {
    ctx.fillStyle = 'rgba(6,16,30,0.75)';
    ctx.fillRect(0, VIEW_H - 26, VIEW_W, 26);
    ctx.fillStyle = '#cfe8ff';
    ctx.font = '13px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('WASD gerak   •   J umpan   •   K tembak   •   L ganti pemain   •   Shift sprint (stamina di bawah pemain)', VIEW_W / 2, VIEW_H - 9);
  }
  if (G.state === 'goal') drawGoalBanner(ctx, G);
  if (G.state === 'menu') drawMenu(ctx, G);
  if (G.state === 'penalties') drawPenalties(ctx, G);
  if (G.state === 'end') drawEndScreen(ctx, G);
}
