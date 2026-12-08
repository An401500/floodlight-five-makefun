// Everything the eye sees: the floodlit ground, the striped pitch and its markings,
// the two teams, the ball in flight, the scoreboard, and the panels that frame the
// match — title, a goal, full time. Drawn fresh each frame from the match state.

import {
  AWAY,
  BALL_RADIUS,
  FLOODLIGHT,
  GOAL_DEPTH,
  GOAL_WIDTH,
  HOME,
  MATCH_SECONDS,
  PITCH,
  PLAYER_RADIUS,
  VIEW,
} from './config.js';
import { makeRandom } from './random.js';
import { allPlayers } from './teams.js';
import { STATE_FULLTIME, STATE_GOAL, STATE_PLAY, STATE_TITLE } from './match.js';

// The crowd is a fixed field of dots (seeded, so every frame and every screenshot
// agrees), each with its own bounce phase for when the ground erupts.
const crowd = (() => {
  const rng = makeRandom(20261207);
  const dots = [];
  const shades = ['#2b3a55', '#334155', '#475569', '#f59e0b', '#22d3ee', '#e2e8f0', '#64748b'];
  for (let i = 0; i < 2600; i += 1) {
    const x = rng.range(6, VIEW.width - 6);
    const y = rng.range(6, VIEW.height - 6);
    const inPitch = x > PITCH.x - 26 && x < PITCH.x + PITCH.width + 26 && y > PITCH.y - 26 && y < PITCH.y + PITCH.height + 26;
    if (inPitch) continue;
    dots.push({ x, y, r: rng.range(1.1, 2.3), phase: rng.range(0, Math.PI * 2), color: shades[rng.int(0, shades.length - 1)] });
  }
  return dots;
})();

const confetti = [];
export function burstConfetti(rng, count = 90) {
  const colors = [HOME.kit, AWAY.kit, '#f8fafc', '#fde68a', '#fda4af'];
  for (let i = 0; i < count; i += 1) {
    confetti.push({
      x: rng.range(PITCH.x, PITCH.x + PITCH.width),
      y: rng.range(PITCH.y - 30, PITCH.y + 90),
      vx: rng.range(-24, 24),
      vy: rng.range(26, 74),
      rot: rng.range(0, Math.PI),
      vr: rng.range(-3, 3),
      color: colors[rng.int(0, colors.length - 1)],
      life: rng.range(1.6, 3.2),
    });
  }
}

function stepConfetti(dt) {
  for (let i = confetti.length - 1; i >= 0; i -= 1) {
    const p = confetti[i];
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.rot += p.vr * dt;
    p.life -= dt;
    if (p.life <= 0 || p.y > PITCH.y + PITCH.height + 12) confetti.splice(i, 1);
  }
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

function drawGround(ctx, match, time) {
  ctx.fillStyle = '#0b1120';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  // The crowd, bouncing harder the hotter the match runs.
  const heat = match.crowdHeat;
  for (const dot of crowd) {
    const bounce = Math.max(0, Math.sin(time * (2 + heat * 5) + dot.phase)) * (1 + heat * 4.5);
    ctx.fillStyle = dot.color;
    ctx.beginPath();
    ctx.arc(dot.x, dot.y - bounce, dot.r, 0, Math.PI * 2);
    ctx.fill();
  }
  // Advertising boards around the pitch, all house brands.
  ctx.fillStyle = '#111c33';
  ctx.fillRect(PITCH.x - 24, PITCH.y - 24, PITCH.width + 48, 16);
  ctx.fillRect(PITCH.x - 24, PITCH.y + PITCH.height + 8, PITCH.width + 48, 16);
  ctx.fillStyle = '#7dd3fc';
  ctx.font = '700 10px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('FLOODLIGHT FIVE  ·  EMBER COLA  ·  TIDE BANK  ·  PIXEL BOOTS  ·  NIGHT LEAGUE', VIEW.width / 2, PITCH.y - 12);
  ctx.fillText('EST. TONIGHT  ·  FIVE A SIDE  ·  THREE MINUTES  ·  ONE GOLDEN GOAL', VIEW.width / 2, PITCH.y + PITCH.height + 20);
  // Floodlight glows from the four corners.
  for (const [gx, gy] of [[PITCH.x - 6, PITCH.y - 6], [PITCH.x + PITCH.width + 6, PITCH.y - 6], [PITCH.x - 6, PITCH.y + PITCH.height + 6], [PITCH.x + PITCH.width + 6, PITCH.y + PITCH.height + 6]]) {
    const glow = ctx.createRadialGradient(gx, gy, 10, gx, gy, 330);
    glow.addColorStop(0, FLOODLIGHT);
    glow.addColorStop(1, 'rgba(255, 244, 214, 0)');
    ctx.fillStyle = glow;
    ctx.fillRect(gx - 330, gy - 330, 660, 660);
  }
}

function drawPitch(ctx) {
  const { x, y, width, height } = PITCH;
  // Mowing stripes along the length.
  const stripes = 10;
  for (let i = 0; i < stripes; i += 1) {
    ctx.fillStyle = i % 2 === 0 ? '#2f9e44' : '#2b9340';
    ctx.fillRect(x + (width / stripes) * i, y, width / stripes + 1, height);
  }
  ctx.strokeStyle = 'rgba(248, 250, 252, 0.92)';
  ctx.lineWidth = 2.5;
  ctx.strokeRect(x, y, width, height);
  ctx.beginPath();
  ctx.moveTo(x + width / 2, y);
  ctx.lineTo(x + width / 2, y + height);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(x + width / 2, y + height / 2, 52, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = 'rgba(248, 250, 252, 0.92)';
  ctx.beginPath();
  ctx.arc(x + width / 2, y + height / 2, 3.5, 0, Math.PI * 2);
  ctx.fill();
  // Boxes at both ends, penalty spots and corner arcs.
  for (const side of [0, 1]) {
    const gx = side === 0 ? x : x + width;
    const dir = side === 0 ? 1 : -1;
    ctx.strokeRect(Math.min(gx, gx + dir * 108), y + height / 2 - 104, 108, 208);
    ctx.strokeRect(Math.min(gx, gx + dir * 44), y + height / 2 - 58, 44, 116);
    ctx.beginPath();
    ctx.arc(gx + dir * 76, y + height / 2, 3, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(gx, y, 12, dir > 0 ? 0 : Math.PI / 2, dir > 0 ? Math.PI / 2 : Math.PI);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(gx, y + height, 12, dir > 0 ? -Math.PI / 2 : Math.PI, dir > 0 ? 0 : Math.PI * 1.5);
    ctx.stroke();
  }
  drawGoal(ctx, x, y + height / 2, -1);
  drawGoal(ctx, x + width, y + height / 2, 1);
}

function drawGoal(ctx, lineX, midY, outward) {
  const top = midY - GOAL_WIDTH / 2;
  ctx.fillStyle = 'rgba(226, 232, 240, 0.28)';
  ctx.fillRect(Math.min(lineX, lineX + outward * GOAL_DEPTH), top, GOAL_DEPTH, GOAL_WIDTH);
  ctx.strokeStyle = '#f8fafc';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(lineX, top);
  ctx.lineTo(lineX + outward * GOAL_DEPTH, top);
  ctx.lineTo(lineX + outward * GOAL_DEPTH, top + GOAL_WIDTH);
  ctx.lineTo(lineX, top + GOAL_WIDTH);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(248, 250, 252, 0.35)';
  ctx.lineWidth = 1;
  for (let i = 1; i < 4; i += 1) {
    ctx.beginPath();
    ctx.moveTo(lineX + (outward * GOAL_DEPTH * i) / 4, top);
    ctx.lineTo(lineX + (outward * GOAL_DEPTH * i) / 4, top + GOAL_WIDTH);
    ctx.stroke();
  }
}

function drawPlayer(ctx, player, isControlled, time) {
  const bounce = player.celebrate > 0 ? Math.abs(Math.sin(time * 9 + player.index * 1.7)) * 5 : 0;
  const px = player.x;
  const py = player.y - bounce;
  ctx.fillStyle = 'rgba(0, 0, 0, 0.3)';
  ctx.beginPath();
  ctx.ellipse(player.x, player.y + PLAYER_RADIUS + 3, PLAYER_RADIUS * 0.95, 4, 0, 0, Math.PI * 2);
  ctx.fill();
  if (isControlled) {
    ctx.strokeStyle = '#fde047';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(px, py, PLAYER_RADIUS + 5, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = '#fde047';
    ctx.beginPath();
    ctx.moveTo(px, py - PLAYER_RADIUS - 15);
    ctx.lineTo(px - 5, py - PLAYER_RADIUS - 22);
    ctx.lineTo(px + 5, py - PLAYER_RADIUS - 22);
    ctx.closePath();
    ctx.fill();
  }
  // Shorts, then the shirt, then the head.
  ctx.fillStyle = player.team.shorts;
  ctx.beginPath();
  ctx.arc(px, py + 4, PLAYER_RADIUS - 1, 0, Math.PI);
  ctx.fill();
  ctx.fillStyle = player.team.kit;
  ctx.beginPath();
  ctx.arc(px, py, PLAYER_RADIUS, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = player.team.kitDark;
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.fillStyle = player.team.skin;
  ctx.beginPath();
  ctx.arc(px, py - 2, 5.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(15, 23, 42, 0.85)';
  ctx.font = '700 8.5px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(String(player.number), px, py + PLAYER_RADIUS - 1.5);
  if (player.celebrate > 0) {
    ctx.strokeStyle = player.team.skin;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(px - 8, py - 6);
    ctx.lineTo(px - 13, py - 15);
    ctx.moveTo(px + 8, py - 6);
    ctx.lineTo(px + 13, py - 15);
    ctx.stroke();
  }
}

function drawBall(ctx, ball) {
  const speed = Math.hypot(ball.vx, ball.vy);
  const lift = ball.z * 0.55;
  // A struck ball drags ghosts behind it, so a shot reads as a shot in a still frame.
  if (ball.owner === null && speed > 240) {
    const ux = ball.vx / speed;
    const uy = ball.vy / speed;
    for (let i = 3; i >= 1; i -= 1) {
      ctx.fillStyle = `rgba(248, 250, 252, ${0.1 * i})`;
      ctx.beginPath();
      ctx.arc(ball.x - ux * i * 13, ball.y - lift - uy * i * 13, BALL_RADIUS * (1 - i * 0.16), 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.fillStyle = 'rgba(0, 0, 0, 0.32)';
  ctx.beginPath();
  ctx.ellipse(ball.x, ball.y + 5, BALL_RADIUS * (1 + ball.z * 0.012), 3.6, 0, 0, Math.PI * 2);
  ctx.fill();
  const r = BALL_RADIUS * (1 + ball.z * 0.01);
  ctx.fillStyle = '#f8fafc';
  ctx.beginPath();
  ctx.arc(ball.x, ball.y - lift, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#0f172a';
  ctx.lineWidth = 1.2;
  ctx.stroke();
  ctx.fillStyle = '#0f172a';
  for (const [dx, dy] of [[0, 0], [-4.4, -3], [4.4, -3], [-3.4, 3.8], [3.4, 3.8]]) {
    ctx.beginPath();
    ctx.arc(ball.x + dx * (r / BALL_RADIUS), ball.y - lift + dy * (r / BALL_RADIUS), 1.7, 0, Math.PI * 2);
    ctx.fill();
  }
}

function formatClock(seconds) {
  const s = Math.max(0, Math.floor(seconds));
  return `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
}

function drawScoreboard(ctx, match) {
  const { home, away } = match.world.teams;
  const w = 342;
  const x = (VIEW.width - w) / 2;
  const y = 14;
  ctx.fillStyle = 'rgba(8, 13, 26, 0.88)';
  roundRect(ctx, x, y, w, 58, 10);
  ctx.fill();
  ctx.strokeStyle = 'rgba(125, 211, 252, 0.4)';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.textAlign = 'center';
  ctx.font = '800 21px system-ui, sans-serif';
  ctx.fillStyle = HOME.kit;
  ctx.fillText(HOME.short, x + 46, y + 30);
  ctx.fillStyle = AWAY.kit;
  ctx.fillText(AWAY.short, x + w - 46, y + 30);
  ctx.fillStyle = '#f8fafc';
  ctx.font = '800 25px system-ui, sans-serif';
  ctx.fillText(`${home.score} — ${away.score}`, x + w / 2, y + 31);
  // The clock lives under the score; it blushes in the last thirty seconds.
  ctx.font = '700 13px system-ui, sans-serif';
  ctx.fillStyle = match.clock >= MATCH_SECONDS - 30 && match.state === STATE_PLAY ? '#fda4af' : '#cbd5e1';
  ctx.fillText(formatClock(match.clock), x + w / 2, y + 50);
}

function drawMeters(ctx, match) {
  if (match.state !== STATE_PLAY || match.controlled === null) return;
  const me = match.controlled;
  // Stamina under the scoreboard.
  ctx.fillStyle = 'rgba(8, 13, 26, 0.7)';
  roundRect(ctx, VIEW.width / 2 - 70, 76, 140, 9, 4);
  ctx.fill();
  ctx.fillStyle = me.stamina > 0.3 ? '#4ade80' : '#f87171';
  roundRect(ctx, VIEW.width / 2 - 68, 78, 136 * me.stamina, 5, 3);
  ctx.fill();
  // The shot charge, over the controlled player's head.
  if (match.charging) {
    ctx.fillStyle = 'rgba(8, 13, 26, 0.75)';
    roundRect(ctx, me.x - 22, me.y - 40, 44, 8, 4);
    ctx.fill();
    ctx.fillStyle = match.charge > 0.8 ? '#ef4444' : '#facc15';
    roundRect(ctx, me.x - 20, me.y - 38, 40 * match.charge, 4.5, 2);
    ctx.fill();
  }
}

function panel(ctx, w, h) {
  ctx.fillStyle = 'rgba(5, 9, 20, 0.5)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  ctx.fillStyle = 'rgba(10, 17, 34, 0.94)';
  roundRect(ctx, (VIEW.width - w) / 2, (VIEW.height - h) / 2, w, h, 16);
  ctx.fill();
  ctx.strokeStyle = 'rgba(253, 224, 71, 0.55)';
  ctx.lineWidth = 2;
  ctx.stroke();
}

function drawTitle(ctx, match, time) {
  panel(ctx, 620, 300);
  const cx = VIEW.width / 2;
  const cy = VIEW.height / 2;
  ctx.textAlign = 'center';
  ctx.fillStyle = '#fde68a';
  ctx.font = '900 54px system-ui, sans-serif';
  ctx.shadowColor = 'rgba(245, 158, 11, 0.65)';
  ctx.shadowBlur = 22 + Math.sin(time * 2.2) * 5;
  ctx.fillText('FLOODLIGHT FIVE', cx, cy - 78);
  ctx.shadowBlur = 0;
  ctx.fillStyle = '#f8fafc';
  ctx.font = '600 17.5px system-ui, sans-serif';
  ctx.fillText('Five-a-side under the lights. Three minutes, two teams, one golden goal.', cx, cy - 42);
  ctx.font = '600 15.5px system-ui, sans-serif';
  ctx.fillStyle = HOME.kit;
  ctx.fillText('EMBERS', cx - 120, cy + 2);
  ctx.fillStyle = '#e2e8f0';
  ctx.fillText('vs', cx, cy + 2);
  ctx.fillStyle = AWAY.kit;
  ctx.fillText('TIDES', cx + 120, cy + 2);
  ctx.fillStyle = '#cbd5e1';
  ctx.font = '500 14.5px system-ui, sans-serif';
  ctx.fillText('Move  WASD / Arrows        Pass  J  or a quick click', cx, cy + 44);
  ctx.fillText('Shoot  hold Space / K  or hold the mouse — release to fire', cx, cy + 68);
  ctx.fillText('Sprint  Shift (watch the stamina bar)        Pause  P', cx, cy + 92);
  ctx.fillStyle = '#fde047';
  ctx.font = '800 17px system-ui, sans-serif';
  ctx.fillText('Press Enter or click to kick off', cx, cy + 128);
}

function drawGoalBanner(ctx, match) {
  const scorer = match.lastScorer;
  const color = scorer === HOME ? HOME.kit : AWAY.kit;
  const name = scorer === HOME ? 'EMBERS' : 'TIDES';
  const t = Math.min(1, (2.4 - match.stateTime) * 3);
  ctx.save();
  ctx.translate(VIEW.width / 2, 168);
  ctx.scale(0.6 + t * 0.4, 0.6 + t * 0.4);
  ctx.textAlign = 'center';
  ctx.fillStyle = color;
  ctx.font = '900 74px system-ui, sans-serif';
  ctx.shadowColor = 'rgba(0,0,0,0.55)';
  ctx.shadowBlur = 16;
  ctx.fillText('GOAL!', 0, 0);
  ctx.shadowBlur = 0;
  ctx.fillStyle = '#f8fafc';
  ctx.font = '800 21px system-ui, sans-serif';
  ctx.fillText(`${name} SCORE`, 0, 36);
  ctx.restore();
}

function drawFulltime(ctx, match) {
  panel(ctx, 560, 264);
  const { home, away } = match.world.teams;
  const cx = VIEW.width / 2;
  const cy = VIEW.height / 2;
  ctx.textAlign = 'center';
  ctx.fillStyle = '#f8fafc';
  ctx.font = '900 40px system-ui, sans-serif';
  ctx.fillText('FULL TIME', cx, cy - 66);
  ctx.font = '800 44px system-ui, sans-serif';
  ctx.fillStyle = HOME.kit;
  ctx.fillText(`EMB ${home.score}`, cx - 105, cy - 6);
  ctx.fillStyle = AWAY.kit;
  ctx.fillText(`${away.score} TID`, cx + 105, cy - 6);
  ctx.fillStyle = '#e2e8f0';
  ctx.font = '600 17px system-ui, sans-serif';
  const line = home.score > away.score ? 'The Embers take the night!' : away.score > home.score ? 'The Tides wash the Embers away.' : 'Honours even under the lights.';
  ctx.fillText(line, cx, cy + 34);
  ctx.fillStyle = '#fde047';
  ctx.font = '800 16px system-ui, sans-serif';
  ctx.fillText('Press Enter or click to play again', cx, cy + 76);
}

export function drawScene(ctx, match, dt, time) {
  stepConfetti(dt);
  drawGround(ctx, match, time);
  drawPitch(ctx);
  const players = [...allPlayers(match.world.teams)].sort((a, b) => a.y - b.y);
  for (const player of players) drawPlayer(ctx, player, player === match.controlled && match.state === STATE_PLAY, time);
  drawBall(ctx, match.world.ball);
  for (const p of confetti) {
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.rotate(p.rot);
    ctx.fillStyle = p.color;
    ctx.fillRect(-3.4, -2, 6.8, 4);
    ctx.restore();
  }
  drawScoreboard(ctx, match);
  drawMeters(ctx, match);
  if (match.state === STATE_TITLE) drawTitle(ctx, match, time);
  else if (match.state === STATE_GOAL) drawGoalBanner(ctx, match);
  else if (match.state === STATE_FULLTIME) drawFulltime(ctx, match);
  if (match.paused) {
    ctx.fillStyle = 'rgba(5, 9, 20, 0.5)';
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);
    ctx.fillStyle = '#f8fafc';
    ctx.font = '900 36px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('PAUSED', VIEW.width / 2, VIEW.height / 2);
  }
}
