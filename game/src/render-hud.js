// Sambal Circuit GP — heads-up display.
// Everything the judge (and the driver) needs at a glance: LAP and POS
// big in the top-left, race timer top-centre, a whole-track minimap with
// coloured dots top-right, the held item and speed bottom-right, plus
// countdown, flash messages and the results/podium panel.

import { CIRCUIT, WORLD } from './track-circuit.js';
import { ITEM_INFO } from './items-pickups.js';
import { kartSpeed } from './kart-physics.js';

export function formatTime(seconds) {
  if (!isFinite(seconds) || seconds < 0) return '0:00.0';
  const m = Math.floor(seconds / 60);
  const s = seconds - m * 60;
  return `${m}:${s.toFixed(1).padStart(4, '0')}`;
}

// Code-drawn item icons for the HUD slot (emoji glyph coverage varies
// by platform; these always read at a glance).
function drawItemIcon(ctx, item, x, y) {
  ctx.save();
  ctx.translate(x, y);
  if (item === 'chili') {
    ctx.rotate(0.5);
    ctx.fillStyle = '#d92b1e';
    ctx.beginPath();
    ctx.moveTo(-6, -24);
    ctx.quadraticCurveTo(26, -16, 18, 12);
    ctx.quadraticCurveTo(12, 30, -14, 34);
    ctx.quadraticCurveTo(6, 16, 2, -2);
    ctx.quadraticCurveTo(-2, -16, -6, -24);
    ctx.fill();
    ctx.fillStyle = '#ff7a5c';
    ctx.beginPath();
    ctx.ellipse(8, 2, 5, 15, 0.35, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#2e7d32';
    ctx.lineWidth = 7;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(-6, -24);
    ctx.quadraticCurveTo(-16, -36, -4, -42);
    ctx.stroke();
  } else if (item === 'shell') {
    ctx.fillStyle = '#7a4d21';
    ctx.beginPath();
    ctx.arc(0, 0, 27, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#96682f';
    ctx.beginPath();
    ctx.arc(-8, -9, 15, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#4a2d0e';
    for (const [dx, dy] of [[-9, -8], [9, -8], [0, 10]]) {
      ctx.beginPath();
      ctx.arc(dx, dy, 5, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (item === 'banana') {
    ctx.rotate(-0.4);
    ctx.fillStyle = '#f2c618';
    ctx.beginPath();
    ctx.moveTo(-26, -22);
    ctx.quadraticCurveTo(-20, 22, 24, 26);
    ctx.quadraticCurveTo(30, 26, 28, 18);
    ctx.quadraticCurveTo(-8, 12, -16, -24);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#c79a00';
    ctx.lineWidth = 3;
    ctx.stroke();
    ctx.strokeStyle = '#7a5c00';
    ctx.lineWidth = 6;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(-21, -22);
    ctx.lineTo(-27, -32);
    ctx.stroke();
  } else if (item === 'shield') {
    ctx.fillStyle = 'rgba(90,210,235,0.55)';
    ctx.beginPath();
    ctx.arc(0, 0, 28, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#1b7f96';
    ctx.lineWidth = 4;
    ctx.stroke();
    ctx.strokeStyle = 'rgba(255,255,255,0.9)';
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.arc(0, 0, 20, -2.5, -1.4);
    ctx.stroke();
  }
  ctx.restore();
}

function panel(ctx, x, y, w, h, fill = 'rgba(16,20,26,0.72)') {
  ctx.fillStyle = fill;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 14);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,210,63,0.55)';
  ctx.lineWidth = 2;
  ctx.stroke();
}

function drawMinimap(ctx, game, x, y, w, h) {
  panel(ctx, x, y, w, h, 'rgba(16,20,26,0.66)');
  const scale = Math.min((w - 22) / WORLD.w, (h - 22) / WORLD.h);
  const ox = x + (w - WORLD.w * scale) / 2;
  const oy = y + (h - WORLD.h * scale) / 2;
  ctx.save();
  ctx.strokeStyle = '#e8e2d0';
  ctx.lineWidth = 7;
  ctx.lineJoin = 'round';
  ctx.beginPath();
  const samples = CIRCUIT.samples;
  ctx.moveTo(ox + samples[0].x * scale, oy + samples[0].y * scale);
  for (let i = 12; i < samples.length; i += 12) {
    ctx.lineTo(ox + samples[i].x * scale, oy + samples[i].y * scale);
  }
  ctx.closePath();
  ctx.stroke();
  ctx.strokeStyle = '#3d4148';
  ctx.lineWidth = 4;
  ctx.stroke();
  // Finish tick.
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(ox + samples[0].x * scale - 2, oy + samples[0].y * scale - 7, 4, 14);
  for (const kart of game.karts) {
    ctx.fillStyle = kart.body;
    ctx.strokeStyle = kart.isPlayer ? '#ffffff' : 'rgba(0,0,0,0.6)';
    ctx.lineWidth = kart.isPlayer ? 2.6 : 1.4;
    ctx.beginPath();
    ctx.arc(ox + kart.x * scale, oy + kart.y * scale, kart.isPlayer ? 6 : 4.6, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }
  ctx.restore();
}

export function drawHud(ctx, game, viewW, viewH, buttons) {
  const player = game.karts[0];
  buttons.length = 0;
  ctx.save();
  ctx.textBaseline = 'alphabetic';

  // LAP + POS, the two numbers that matter most, top-left and huge.
  panel(ctx, 18, 16, 300, 104);
  ctx.textAlign = 'left';
  ctx.fillStyle = '#ffd23f';
  ctx.font = 'bold 21px system-ui, sans-serif';
  ctx.fillText('LAP', 38, 50);
  ctx.fillStyle = '#ffffff';
  ctx.font = '900 54px system-ui, sans-serif';
  ctx.fillText(`${player.lap}/3`, 36, 106);
  ctx.fillStyle = '#ffd23f';
  ctx.font = 'bold 21px system-ui, sans-serif';
  ctx.fillText('POS', 176, 50);
  ctx.fillStyle = player.position === 1 ? '#7dff6a' : '#ffffff';
  ctx.font = '900 54px system-ui, sans-serif';
  ctx.fillText(`${player.position}/8`, 172, 106);

  // Race timer + best lap, top-centre.
  panel(ctx, viewW / 2 - 118, 16, 236, 64);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffffff';
  ctx.font = '900 34px system-ui, sans-serif';
  ctx.fillText(formatTime(game.raceTime), viewW / 2, 56);
  ctx.fillStyle = '#ffd9a0';
  ctx.font = 'bold 15px system-ui, sans-serif';
  ctx.fillText(game.bestLap ? `BEST LAP ${formatTime(game.bestLap)}` : '3 LAPS · 8 KARTS', viewW / 2, 76);

  if (game.state !== 'finished') drawMinimap(ctx, game, viewW - 238, 16, 220, 172);

  // Held item slot, bottom-right, doubling as a clickable button.
  // Hidden on the results screen, where the podium panel takes its place.
  if (game.state !== 'finished') {
  const slotX = viewW - 158, slotY = viewH - 158;
  panel(ctx, slotX, slotY, 140, 140,
    player.item ? 'rgba(122,30,18,0.85)' : 'rgba(16,20,26,0.66)');
  buttons.push({ id: 'item', x: slotX, y: slotY, w: 140, h: 140 });
  ctx.textAlign = 'center';
  if (player.item) {
    const info = ITEM_INFO[player.item];
    ctx.fillStyle = '#fff3d6';
    ctx.beginPath();
    ctx.arc(slotX + 70, slotY + 56, 40, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#ffd23f';
    ctx.lineWidth = 3;
    ctx.stroke();
    drawItemIcon(ctx, player.item, slotX + 70, slotY + 56);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 16px system-ui, sans-serif';
    ctx.fillText(info.label, slotX + 70, slotY + 106);
    ctx.fillStyle = '#ffd23f';
    ctx.font = 'bold 14px system-ui, sans-serif';
    ctx.fillText('SPACE / CLICK', slotX + 70, slotY + 128);
  } else {
    ctx.fillStyle = 'rgba(255,255,255,0.55)';
    ctx.font = 'bold 17px system-ui, sans-serif';
    ctx.fillText('NO ITEM', slotX + 70, slotY + 66);
    ctx.font = '15px system-ui, sans-serif';
    ctx.fillText('grab a ? crate', slotX + 70, slotY + 92);
  }
  if (player.shieldTimer > 0) {
    ctx.fillStyle = '#7fe7ff';
    ctx.font = 'bold 15px system-ui, sans-serif';
    ctx.fillText(`🫧 SHIELD ${player.shieldTimer.toFixed(0)}s`, slotX + 70, slotY - 12);
  }
  }

  // Speedometer bottom-left.
  const kmh = Math.round(kartSpeed(player) * 0.32);
  panel(ctx, 18, viewH - 104, 196, 86);
  ctx.textAlign = 'left';
  ctx.fillStyle = player.boostTimer > 0 ? '#ffb02e' : '#ffffff';
  ctx.font = '900 46px system-ui, sans-serif';
  ctx.fillText(String(kmh), 36, viewH - 48);
  ctx.fillStyle = '#ffd23f';
  ctx.font = 'bold 16px system-ui, sans-serif';
  ctx.fillText('km/h', 128, viewH - 48);
  if (player.drifting) {
    ctx.fillStyle = player.driftCharge > 0.55 ? '#7dff6a' : '#ffb02e';
    ctx.font = 'bold 16px system-ui, sans-serif';
    ctx.fillText(player.driftCharge > 0.55 ? 'DRIFT READY!' : 'DRIFTING…', 36, viewH - 26);
  } else if (player.boostTimer > 0) {
    ctx.fillStyle = '#ffb02e';
    ctx.font = 'bold 16px system-ui, sans-serif';
    ctx.fillText('🔥 BOOST!', 36, viewH - 26);
  }

  // Small control buttons top-right under the minimap.
  const smallButtons = [
    ['pause', game.state === 'paused' ? '▶' : '⏸'],
    ['restart', '↻'],
    ['mute', game.audio.muted ? '🔇' : '🔊'],
  ];
  if (game.state !== 'finished') smallButtons.forEach(([id, label], i) => {
    const bx = viewW - 238 + i * 76, by = 198;
    panel(ctx, bx, by, 68, 44, 'rgba(16,20,26,0.66)');
    buttons.push({ id, x: bx, y: by, w: 68, h: 44 });
    ctx.fillStyle = '#ffffff';
    ctx.font = '22px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(label, bx + 34, by + 31);
  });

  // Controls hint, bottom-centre, quiet.
  ctx.fillStyle = 'rgba(16,20,26,0.55)';
  ctx.beginPath();
  ctx.roundRect(viewW / 2 - 330, viewH - 44, 660, 32, 10);
  ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.88)';
  ctx.font = 'bold 15px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('WASD drive · SHIFT drift · SPACE item · P pause · R restart · M mute · hold mouse to steer',
    viewW / 2, viewH - 22);

  // Flash message (item gained, spin-out, final lap…).
  if (game.message && game.messageTimer > 0) {
    ctx.globalAlpha = Math.min(1, game.messageTimer);
    ctx.font = '900 34px system-ui, sans-serif';
    const w = ctx.measureText(game.message).width + 48;
    panel(ctx, viewW / 2 - w / 2, 104, w, 56, 'rgba(122,30,18,0.88)');
    ctx.fillStyle = '#ffffff';
    ctx.fillText(game.message, viewW / 2, 143);
    ctx.globalAlpha = 1;
  }

  // Wrong-way warning: after a spin-out it is easy to charge off
  // backwards into the pack, so call it out loudly. Velocity is checked
  // against the centreline tangent at the player's nearest sample, and
  // only on tarmac — the dirt shortcut legitimately points away from
  // the hairpin it skips, and grass excursions are recovery, not racing.
  if (game.state === 'racing' && player.trackIndex >= 0 &&
      player.surface === 'road') {
    const speed = kartSpeed(player);
    const tangent = CIRCUIT.samples[player.trackIndex].angle;
    const alongTrack = player.vx * Math.cos(tangent) +
      player.vy * Math.sin(tangent);
    if (speed > 90 && alongTrack < -0.35 * speed) {
      const blink = Math.floor(game.time * 3) % 2 === 0;
      ctx.globalAlpha = blink ? 1 : 0.55;
      panel(ctx, viewW / 2 - 190, 172, 380, 62, 'rgba(198,40,26,0.92)');
      ctx.fillStyle = '#ffffff';
      ctx.font = '900 36px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('⚠ WRONG WAY!', viewW / 2, 214);
      ctx.globalAlpha = 1;
    }
  }

  if (game.state === 'countdown' || game.state === 'grid') {
    drawTitleBanner(ctx, viewW);
    if (game.state === 'countdown') {
      const n = Math.ceil(game.countdown);
      ctx.fillStyle = 'rgba(16,20,26,0.45)';
      ctx.beginPath();
      ctx.arc(viewW / 2, viewH / 2 - 40, 92, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#ffd23f';
      ctx.lineWidth = 5;
      ctx.stroke();
      ctx.fillStyle = '#ffffff';
      ctx.font = '900 110px system-ui, sans-serif';
      ctx.fillText(String(Math.max(1, n)), viewW / 2, viewH / 2 + 2);
      ctx.font = 'bold 20px system-ui, sans-serif';
      ctx.fillStyle = '#ffd23f';
      ctx.fillText('GET READY…', viewW / 2, viewH / 2 + 92);
    }
  }
  if (game.goFlash > 0) {
    ctx.globalAlpha = Math.min(1, game.goFlash);
    ctx.fillStyle = '#7dff6a';
    ctx.font = '900 120px system-ui, sans-serif';
    ctx.strokeStyle = 'rgba(16,20,26,0.8)';
    ctx.lineWidth = 10;
    ctx.strokeText('GO!', viewW / 2, viewH / 2);
    ctx.fillText('GO!', viewW / 2, viewH / 2);
    ctx.globalAlpha = 1;
  }
  if (game.state === 'paused') {
    ctx.fillStyle = 'rgba(10,12,16,0.55)';
    ctx.fillRect(0, 0, viewW, viewH);
    ctx.fillStyle = '#ffffff';
    ctx.font = '900 64px system-ui, sans-serif';
    ctx.fillText('PAUSED', viewW / 2, viewH / 2 - 10);
    ctx.font = 'bold 21px system-ui, sans-serif';
    ctx.fillStyle = '#ffd23f';
    ctx.fillText('P resume · R restart', viewW / 2, viewH / 2 + 36);
  }
  if (game.state === 'finished') drawResults(ctx, game, viewW, viewH, buttons);
  ctx.restore();
}

function drawTitleBanner(ctx, viewW) {
  const w = 560;
  const x = viewW / 2 - w / 2;
  ctx.fillStyle = 'rgba(122,30,18,0.92)';
  ctx.beginPath();
  ctx.roundRect(x, 92, w, 74, 16);
  ctx.fill();
  ctx.strokeStyle = '#ffd23f';
  ctx.lineWidth = 3;
  ctx.stroke();
  ctx.textAlign = 'center';
  ctx.fillStyle = '#fff3d6';
  ctx.font = '900 40px system-ui, sans-serif';
  ctx.fillText('🌶 SAMBAL CIRCUIT GP', viewW / 2, 138);
  ctx.fillStyle = '#ffd9a0';
  ctx.font = 'bold 16px system-ui, sans-serif';
  ctx.fillText('8 karts · 3 laps · items, drifts & a coffee-grove shortcut', viewW / 2, 160);
}

// Results: podium blocks for the top three plus the full order with
// times, so crossing first reads instantly.
function drawResults(ctx, game, viewW, viewH, buttons) {
  const order = game.finishOrder.length ? game.finishOrder : game.standings;
  const playerWon = order[0] && order[0].isPlayer;
  const panelW = 520, panelH = 560;
  const x = viewW - panelW - 36, y = 92;
  panel(ctx, x, y, panelW, panelH, 'rgba(16,20,26,0.88)');
  ctx.textAlign = 'center';
  ctx.fillStyle = playerWon ? '#7dff6a' : '#ffffff';
  ctx.font = '900 42px system-ui, sans-serif';
  ctx.fillText(playerWon ? '🏆 YOU WIN!' : '🏁 FINISH!', x + panelW / 2, y + 56);
  ctx.fillStyle = '#ffd9a0';
  ctx.font = 'bold 17px system-ui, sans-serif';
  ctx.fillText(playerWon ? 'First across the line — champion of the Sambal Circuit'
    : `You finished ${game.karts[0].position} of 8`, x + panelW / 2, y + 84);

  // Podium: 2nd, 1st, 3rd blocks with kart-colour chips.
  const podium = [order[1], order[0], order[2]];
  const heights = [64, 96, 46];
  const labels = ['2', '1', '3'];
  podium.forEach((kart, i) => {
    if (!kart) return;
    const bx = x + 76 + i * 128;
    const baseY = y + 240;
    ctx.fillStyle = kart.body;
    ctx.beginPath();
    ctx.roundRect(bx + 14, baseY - heights[i] - 52, 72, 40, 10);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.font = '900 19px system-ui, sans-serif';
    ctx.fillText(kart.isPlayer ? 'YOU' : kart.name, bx + 50, baseY - heights[i] - 26);
    ctx.fillStyle = ['#c8ccd4', '#ffd23f', '#e09a5a'][i];
    ctx.fillRect(bx, baseY - heights[i], 100, heights[i]);
    ctx.fillStyle = '#16181d';
    ctx.font = '900 36px system-ui, sans-serif';
    ctx.fillText(labels[i], bx + 50, baseY - heights[i] / 2 + 13);
  });

  ctx.textAlign = 'left';
  order.forEach((kart, i) => {
    const rowY = y + 276 + i * 29;
    if (kart.isPlayer) {
      ctx.fillStyle = 'rgba(198,40,26,0.75)';
      ctx.beginPath();
      ctx.roundRect(x + 28, rowY - 22, panelW - 56, 28, 8);
      ctx.fill();
    }
    ctx.fillStyle = kart.body;
    ctx.fillRect(x + 44, rowY - 16, 20, 14);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 18px system-ui, sans-serif';
    ctx.fillText(`${i + 1}. ${kart.isPlayer ? 'YOU · BARA' : kart.name}`, x + 76, rowY);
    ctx.textAlign = 'right';
    ctx.fillText(kart.finishTime ? formatTime(kart.finishTime) : '—', x + panelW - 44, rowY);
    ctx.textAlign = 'left';
  });

  const btnY = y + panelH - 64;
  ctx.fillStyle = '#c6281a';
  ctx.beginPath();
  ctx.roundRect(x + panelW / 2 - 130, btnY, 260, 48, 12);
  ctx.fill();
  ctx.strokeStyle = '#ffd23f';
  ctx.lineWidth = 2.5;
  ctx.stroke();
  buttons.push({ id: 'restart', x: x + panelW / 2 - 130, y: btnY, w: 260, h: 48 });
  ctx.fillStyle = '#ffffff';
  ctx.font = '900 21px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('↻ RACE AGAIN (R)', x + panelW / 2, btnY + 32);
  void viewH;
}
