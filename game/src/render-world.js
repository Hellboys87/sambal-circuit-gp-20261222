// Sambal Circuit GP — world rendering.
// The static scenery (grass, rice terraces, volcano, coffee grove,
// batik kerbs, asphalt, finish checker) is painted once onto an
// offscreen canvas; each frame blits the camera window and draws the
// moving parts: crates, peels, shells, particles, detailed top-down
// karts and the finish gantry. All art is code-drawn, no image assets.

import {
  CIRCUIT, WORLD, ROAD_HALF, KERB_HALF, SHORTCUT, pointAt,
  nearestOnTrack, seededRandom,
} from './track-circuit.js';

function traceCentreline(ctx) {
  const samples = CIRCUIT.samples;
  ctx.beginPath();
  ctx.moveTo(samples[0].x, samples[0].y);
  for (let i = 4; i < samples.length; i += 4) ctx.lineTo(samples[i].x, samples[i].y);
  ctx.closePath();
}

function strokeTrack(ctx, width, style, dash = null, dashOffset = 0) {
  ctx.save();
  ctx.lineWidth = width;
  ctx.strokeStyle = style;
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  if (dash) { ctx.setLineDash(dash); ctx.lineDashOffset = dashOffset; }
  traceCentreline(ctx);
  ctx.stroke();
  ctx.restore();
}

function drawTerraces(ctx, rng) {
  // Stepped rice terraces sweeping the south-west infield.
  const cx = 1050, cy = 1180;
  const greens = ['#7ec850', '#69b840', '#8fd45e', '#5da838', '#a5dd72'];
  for (let ring = 7; ring >= 1; ring--) {
    ctx.beginPath();
    ctx.ellipse(cx, cy, ring * 62, ring * 40, -0.35, 0, Math.PI * 2);
    ctx.fillStyle = greens[ring % greens.length];
    ctx.fill();
    ctx.strokeStyle = 'rgba(46,94,32,0.55)';
    ctx.lineWidth = 3;
    ctx.stroke();
  }
  ctx.fillStyle = 'rgba(140,210,235,0.75)';
  ctx.beginPath();
  ctx.ellipse(cx, cy, 52, 32, -0.35, 0, Math.PI * 2);
  ctx.fill();
  for (let i = 0; i < 260; i++) {
    const a = rng() * Math.PI * 2;
    const r = 60 + rng() * 360;
    const x = cx + Math.cos(a) * r;
    const y = cy + Math.sin(a) * r * 0.64;
    ctx.fillStyle = 'rgba(255,255,220,0.35)';
    ctx.fillRect(x, y, 3, 6);
  }
}

function drawVolcano(ctx, rng) {
  // The infield volcano the circuit wraps around, sunset-lit.
  const cx = 1520, cy = 1020;
  const layers = [
    [430, '#5d7a4a'], [360, '#6d5a48'], [290, '#7a5c42'],
    [215, '#8a6248'], [145, '#96684a'], [88, '#a8704e'],
  ];
  for (const [r, color] of layers) {
    ctx.beginPath();
    ctx.ellipse(cx, cy, r, r * 0.78, 0, 0, Math.PI * 2);
    ctx.fillStyle = color;
    ctx.fill();
  }
  // Lava crater with a glowing rim and a thin smoke plume.
  const glow = ctx.createRadialGradient(cx, cy, 4, cx, cy, 74);
  glow.addColorStop(0, '#ffe08a');
  glow.addColorStop(0.45, '#ff7a1a');
  glow.addColorStop(1, '#c63d12');
  ctx.beginPath();
  ctx.ellipse(cx, cy, 70, 52, 0, 0, Math.PI * 2);
  ctx.fillStyle = glow;
  ctx.fill();
  ctx.strokeStyle = '#5c2b16';
  ctx.lineWidth = 7;
  ctx.stroke();
  ctx.fillStyle = 'rgba(255,244,230,0.5)';
  for (let i = 0; i < 9; i++) {
    const t = i / 9;
    ctx.beginPath();
    ctx.ellipse(cx + t * 150 + Math.sin(t * 9) * 16, cy - 30 - t * 170,
      22 + t * 42, 14 + t * 26, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  // Lava rivulet down the south flank.
  ctx.strokeStyle = '#ff8c2e';
  ctx.lineWidth = 9;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(cx - 18, cy + 44);
  ctx.quadraticCurveTo(cx - 60, cy + 150, cx - 30, cy + 250);
  ctx.stroke();
  for (let i = 0; i < 90; i++) {
    const a = rng() * Math.PI * 2;
    const r = 300 + rng() * 150;
    drawTree(ctx, cx + Math.cos(a) * r, cy + Math.sin(a) * r * 0.78, 13 + rng() * 12, rng);
  }
}

function drawTree(ctx, x, y, size, rng) {
  ctx.fillStyle = 'rgba(30,60,25,0.35)';
  ctx.beginPath();
  ctx.ellipse(x + size * 0.3, y + size * 0.4, size, size * 0.7, 0, 0, Math.PI * 2);
  ctx.fill();
  const greens = ['#2e7d32', '#388e3c', '#43a047', '#1b5e20'];
  for (let i = 0; i < 4; i++) {
    ctx.fillStyle = greens[Math.floor(rng() * greens.length)];
    ctx.beginPath();
    ctx.arc(x + (rng() - 0.5) * size, y + (rng() - 0.5) * size * 0.7,
      size * (0.55 + rng() * 0.4), 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = 'rgba(255,220,150,0.5)';
  ctx.beginPath();
  ctx.arc(x - size * 0.25, y - size * 0.3, size * 0.32, 0, Math.PI * 2);
  ctx.fill();
}

function drawCoffeeGrove(ctx, rng) {
  // Rows of coffee bushes flanking the dirt shortcut, red cherries on.
  const [a, m, b] = SHORTCUT.points;
  for (let i = 0; i < 130; i++) {
    const t = rng();
    const bend = 2 * (1 - t) * t;
    const x = (1 - t) * (1 - t) * a.x + bend * m.x + t * t * b.x;
    const y = (1 - t) * (1 - t) * a.y + bend * m.y + t * t * b.y;
    const side = rng() < 0.5 ? -1 : 1;
    const off = 78 + rng() * 130;
    const bx = x + (rng() - 0.5) * 60;
    const by = y + side * off * 0.72;
    if (nearestOnTrack(bx, by, -1).dist < KERB_HALF + 26) continue;
    ctx.fillStyle = '#245c2a';
    ctx.beginPath();
    ctx.arc(bx, by, 15 + rng() * 9, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#2f7a36';
    ctx.beginPath();
    ctx.arc(bx - 4, by - 5, 10 + rng() * 6, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#d92b2b';
    for (let c = 0; c < 5; c++) {
      ctx.beginPath();
      ctx.arc(bx + (rng() - 0.5) * 20, by + (rng() - 0.5) * 16, 2.6, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

function drawVillage(ctx, rng) {
  // Warung stalls and joglo-roof houses along the start straight.
  const stalls = [
    [620, 1780, '#e63b2e'], [820, 1800, '#f2c618'], [1040, 1785, '#12b5a5'],
    [1260, 1805, '#f25ca2'], [1480, 1780, '#2e6fe6'],
  ];
  for (const [x, y, color] of stalls) {
    ctx.fillStyle = 'rgba(60,35,15,0.35)';
    ctx.fillRect(x - 52, y - 6, 112, 62);
    ctx.fillStyle = '#f7e8c8';
    ctx.fillRect(x - 56, y - 16, 112, 58);
    for (let stripe = 0; stripe < 6; stripe++) {
      ctx.fillStyle = stripe % 2 ? '#ffffff' : color;
      ctx.beginPath();
      ctx.moveTo(x - 64 + stripe * 22, y - 16);
      ctx.lineTo(x - 42 + stripe * 22, y - 16);
      ctx.lineTo(x - 52 + stripe * 22, y - 46);
      ctx.lineTo(x - 74 + stripe * 22, y - 46);
      ctx.closePath();
      ctx.fill();
    }
    ctx.fillStyle = '#7a4d21';
    ctx.fillRect(x - 40, y + 8, 80, 10);
    for (let jar = 0; jar < 5; jar++) {
      ctx.fillStyle = ['#e63b2e', '#f07f13', '#3fae4a', '#f2c618', '#8b46c7'][jar];
      ctx.beginPath();
      ctx.arc(x - 30 + jar * 15, y + 2, 5.5, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  const houses = [[420, 320], [2280, 560], [2350, 1420], [300, 980], [1980, 300]];
  for (const [x, y] of houses) {
    if (nearestOnTrack(x, y, -1).dist < KERB_HALF + 70) continue;
    ctx.fillStyle = 'rgba(60,35,15,0.35)';
    ctx.fillRect(x - 44, y - 30, 96, 78);
    ctx.fillStyle = '#f3e2bc';
    ctx.fillRect(x - 48, y - 38, 96, 78);
    ctx.fillStyle = '#8a4b2a';
    ctx.beginPath();
    ctx.moveTo(x - 62, y - 34);
    ctx.lineTo(x, y - 84);
    ctx.lineTo(x + 62, y - 34);
    ctx.lineTo(x + 34, y - 34);
    ctx.lineTo(x, y - 58);
    ctx.lineTo(x - 34, y - 34);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#5c3317';
    ctx.fillRect(x - 11, y - 6, 22, 44);
    ctx.fillStyle = '#ffd98a';
    ctx.fillRect(x - 36, y - 20, 16, 16);
    ctx.fillRect(x + 20, y - 20, 16, 16);
    void rng;
  }
}

function drawShortcutDirt(ctx) {
  const [a, m, b] = SHORTCUT.points;
  ctx.save();
  ctx.lineCap = 'round';
  ctx.strokeStyle = '#8a6a42';
  ctx.lineWidth = SHORTCUT.halfWidth * 2 + 18;
  ctx.beginPath();
  ctx.moveTo(a.x, a.y);
  ctx.quadraticCurveTo(m.x, m.y, b.x, b.y);
  ctx.stroke();
  ctx.strokeStyle = '#a67c4e';
  ctx.lineWidth = SHORTCUT.halfWidth * 2;
  ctx.stroke();
  ctx.strokeStyle = 'rgba(90,60,30,0.5)';
  ctx.lineWidth = 7;
  ctx.setLineDash([26, 34]);
  ctx.beginPath();
  ctx.moveTo(a.x, a.y);
  ctx.quadraticCurveTo(m.x, m.y, b.x, b.y);
  ctx.stroke();
  ctx.restore();
  // Hand-painted shortcut sign at the entry.
  ctx.save();
  ctx.translate(a.x + 70, a.y - 96);
  ctx.rotate(-0.12);
  ctx.fillStyle = '#5c3317';
  ctx.fillRect(-4, 0, 8, 44);
  ctx.fillStyle = '#f7e8c8';
  ctx.fillRect(-72, -34, 144, 38);
  ctx.strokeStyle = '#5c3317';
  ctx.lineWidth = 3;
  ctx.strokeRect(-72, -34, 144, 38);
  ctx.fillStyle = '#7a2d12';
  ctx.font = 'bold 19px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('☕ SHORTCUT →', 0, -9);
  ctx.restore();
}

function drawFinishChecker(ctx) {
  const p = pointAt(0, 0);
  ctx.save();
  ctx.translate(p.x, p.y);
  ctx.rotate(p.angle);
  const rows = 3, cols = 12, cell = (ROAD_HALF * 2) / cols;
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      ctx.fillStyle = (r + c) % 2 ? '#16181d' : '#ffffff';
      ctx.fillRect(-cell * 0.75 + r * cell * 0.5, -ROAD_HALF + c * cell, cell * 0.5, cell);
    }
  }
  ctx.restore();
}

function drawGridSlots(ctx) {
  ctx.save();
  ctx.strokeStyle = 'rgba(255,255,255,0.85)';
  ctx.lineWidth = 4;
  for (let slot = 0; slot < 8; slot++) {
    const row = Math.floor(slot / 2);
    const side = slot % 2 === 0 ? -42 : 42;
    const s = -70 - row * 86 - (slot % 2) * 26;
    const p = pointAt(s, side);
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.rotate(p.angle);
    ctx.strokeRect(-34, -24, 68, 48);
    ctx.restore();
  }
  ctx.restore();
}

export function prerenderWorld(pads) {
  const canvas = document.createElement('canvas');
  canvas.width = WORLD.w;
  canvas.height = WORLD.h;
  const ctx = canvas.getContext('2d');
  const rng = seededRandom(20261222);

  // Sunset-warm grass base with mowed patches.
  const grass = ctx.createLinearGradient(0, 0, WORLD.w, WORLD.h);
  grass.addColorStop(0, '#5da244');
  grass.addColorStop(0.55, '#4c9139');
  grass.addColorStop(1, '#6fae3e');
  ctx.fillStyle = grass;
  ctx.fillRect(0, 0, WORLD.w, WORLD.h);
  for (let i = 0; i < 220; i++) {
    ctx.fillStyle = rng() < 0.5 ? 'rgba(255,240,170,0.07)' : 'rgba(20,70,25,0.10)';
    ctx.beginPath();
    ctx.ellipse(rng() * WORLD.w, rng() * WORLD.h, 60 + rng() * 190, 34 + rng() * 90,
      rng() * Math.PI, 0, Math.PI * 2);
    ctx.fill();
  }
  // Sandy runoff aprons on the outside of the fast corners.
  for (const f of [0.16, 0.30, 0.58, 0.78]) {
    const p = pointAt(CIRCUIT.length * f, -150);
    ctx.fillStyle = '#e0c184';
    ctx.beginPath();
    ctx.ellipse(p.x, p.y, 190, 96, p.angle, 0, Math.PI * 2);
    ctx.fill();
  }

  drawTerraces(ctx, rng);
  drawVolcano(ctx, rng);
  drawShortcutDirt(ctx);

  // Track stack: soft shadow, batik kerb, asphalt, painted lines.
  strokeTrack(ctx, KERB_HALF * 2 + 26, 'rgba(28,66,26,0.45)');
  strokeTrack(ctx, KERB_HALF * 2, '#f3e2bc');
  strokeTrack(ctx, KERB_HALF * 2, '#c93a2e', [54, 54]);
  strokeTrack(ctx, KERB_HALF * 2 - 13, '#f2c618', [27, 81], 27);
  strokeTrack(ctx, ROAD_HALF * 2, '#3d4148');
  strokeTrack(ctx, ROAD_HALF * 2 - 26, '#454a53');
  strokeTrack(ctx, 5, 'rgba(255,255,255,0.9)', [0, 0]);
  // Edge lines: offset strokes via two thinner dashed rings reads as
  // painted edges once the asphalt covers the middle.
  ctx.save();
  ctx.globalCompositeOperation = 'source-over';
  ctx.restore();
  strokeTrack(ctx, 6, 'rgba(255,255,255,0.55)', [44, 40]);

  drawFinishChecker(ctx);
  drawGridSlots(ctx);

  // Boost pads painted on the asphalt: orange chevrons.
  for (const pad of pads) {
    ctx.save();
    ctx.translate(pad.x, pad.y);
    ctx.rotate(pad.angle);
    ctx.fillStyle = 'rgba(20,20,20,0.35)';
    ctx.fillRect(-34, -40, 72, 84);
    for (let i = 0; i < 3; i++) {
      ctx.fillStyle = ['#ffcf3f', '#ff8c2e', '#ff5a1a'][i];
      ctx.beginPath();
      const x = -26 + i * 22;
      ctx.moveTo(x, -34);
      ctx.lineTo(x + 20, 0);
      ctx.lineTo(x, 34);
      ctx.lineTo(x + 9, 0);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
  }

  drawCoffeeGrove(ctx, rng);
  drawVillage(ctx, rng);

  // Scattered palms and shade trees everywhere except on the road.
  let planted = 0;
  for (let tries = 0; tries < 900 && planted < 210; tries++) {
    const x = 60 + rng() * (WORLD.w - 120);
    const y = 60 + rng() * (WORLD.h - 120);
    if (nearestOnTrack(x, y, -1).dist < KERB_HALF + 44) continue;
    if (Math.hypot(x - 1520, y - 1020) < 470) continue;
    drawTree(ctx, x, y, 15 + rng() * 17, rng);
    planted++;
  }
  // Flowers and grass tufts for texture at driving zoom.
  for (let i = 0; i < 700; i++) {
    const x = rng() * WORLD.w, y = rng() * WORLD.h;
    ctx.fillStyle = ['#ffd23f', '#f25ca2', '#ffffff', '#ff8c2e'][Math.floor(rng() * 4)];
    ctx.beginPath();
    ctx.arc(x, y, 2.4, 0, Math.PI * 2);
    ctx.fill();
  }
  // Warm sunset wash, stronger toward the west.
  const wash = ctx.createLinearGradient(0, 0, WORLD.w, 0);
  wash.addColorStop(0, 'rgba(255,150,60,0.16)');
  wash.addColorStop(0.6, 'rgba(255,150,60,0.02)');
  wash.addColorStop(1, 'rgba(90,40,120,0.10)');
  ctx.fillStyle = wash;
  ctx.fillRect(0, 0, WORLD.w, WORLD.h);
  return canvas;
}

function roundedRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

// One detailed top-down kart: shadow, four wheels (fronts steer), nose,
// side pods, seat, helmet with visor, rear spoiler, exhausts and — when
// boosting — layered exhaust flames. Spin adds orbiting stars.
export function drawKart(ctx, kart, time) {
  ctx.save();
  ctx.translate(kart.x, kart.y);
  const drawAngle = kart.angle + (kart.spinTimer > 0 ? kart.spinAngle : 0);
  ctx.rotate(drawAngle);
  ctx.scale(1.12, 1.12);

  ctx.fillStyle = 'rgba(20,30,15,0.38)';
  ctx.beginPath();
  ctx.ellipse(4, 7, 34, 21, 0, 0, Math.PI * 2);
  ctx.fill();

  if (kart.boostTimer > 0) {
    const flicker = 0.8 + Math.sin(time * 46 + kart.gridIndex) * 0.25;
    for (const side of [-9, 9]) {
      const flame = ctx.createLinearGradient(-26, side, -26 - 62 * flicker, side);
      flame.addColorStop(0, '#fff3b0');
      flame.addColorStop(0.35, '#ffb02e');
      flame.addColorStop(0.75, '#ff5a1a');
      flame.addColorStop(1, 'rgba(230,59,46,0)');
      ctx.fillStyle = flame;
      ctx.beginPath();
      ctx.moveTo(-24, side - 7);
      ctx.lineTo(-26 - 62 * flicker, side);
      ctx.lineTo(-24, side + 7);
      ctx.closePath();
      ctx.fill();
    }
  }

  // Wheels.
  const wheel = (x, y, steer) => {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(steer);
    ctx.fillStyle = '#17191d';
    roundedRect(ctx, -11, -6, 22, 12, 5);
    ctx.fill();
    ctx.fillStyle = '#c8ccd4';
    ctx.beginPath();
    ctx.arc(0, 0, 4.4, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  };
  wheel(19, -19, kart.steerVisual);
  wheel(19, 19, kart.steerVisual);
  wheel(-19, -20, 0);
  wheel(-19, 20, 0);

  // Chassis and nose cone.
  ctx.fillStyle = kart.body;
  ctx.beginPath();
  ctx.moveTo(34, 0);
  ctx.quadraticCurveTo(30, -13, 12, -15);
  ctx.lineTo(-22, -16);
  ctx.quadraticCurveTo(-30, -16, -30, -8);
  ctx.lineTo(-30, 8);
  ctx.quadraticCurveTo(-30, 16, -22, 16);
  ctx.lineTo(12, 15);
  ctx.quadraticCurveTo(30, 13, 34, 0);
  ctx.fill();
  ctx.strokeStyle = 'rgba(0,0,0,0.35)';
  ctx.lineWidth = 2;
  ctx.stroke();
  // Racing stripe and side pods.
  ctx.fillStyle = kart.trim;
  ctx.fillRect(-26, -4, 54, 8);
  ctx.beginPath();
  ctx.ellipse(-2, -17, 15, 6, 0, 0, Math.PI * 2);
  ctx.ellipse(-2, 17, 15, 6, 0, 0, Math.PI * 2);
  ctx.fill();
  // Front wing.
  ctx.fillStyle = kart.trim;
  roundedRect(ctx, 24, -21, 11, 42, 4);
  ctx.fill();
  // Seat and driver torso.
  ctx.fillStyle = '#22252c';
  roundedRect(ctx, -20, -11, 24, 22, 7);
  ctx.fill();
  ctx.fillStyle = kart.body;
  ctx.beginPath();
  ctx.ellipse(-6, 0, 11, 10, 0, 0, Math.PI * 2);
  ctx.fill();
  // Arms to the wheel.
  ctx.strokeStyle = kart.body;
  ctx.lineWidth = 6;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(-2, -8); ctx.lineTo(9, -7);
  ctx.moveTo(-2, 8); ctx.lineTo(9, 7);
  ctx.stroke();
  ctx.strokeStyle = '#22252c';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.arc(11, 0, 7, -1.2, 1.2);
  ctx.stroke();
  // Helmet with visor and stripe.
  ctx.fillStyle = kart.helmet;
  ctx.beginPath();
  ctx.arc(-7, 0, 10.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(0,0,0,0.3)';
  ctx.lineWidth = 1.6;
  ctx.stroke();
  ctx.fillStyle = kart.body;
  ctx.fillRect(-17, -3, 20, 6);
  ctx.fillStyle = '#1c2b3a';
  ctx.beginPath();
  ctx.ellipse(-1, 0, 5.5, 7.5, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(160,220,255,0.8)';
  ctx.beginPath();
  ctx.ellipse(0.5, -2.5, 2.4, 3.4, 0, 0, Math.PI * 2);
  ctx.fill();
  // Rear spoiler on struts.
  ctx.fillStyle = '#22252c';
  ctx.fillRect(-32, -13, 5, 6);
  ctx.fillRect(-32, 7, 5, 6);
  ctx.fillStyle = kart.trim;
  roundedRect(ctx, -38, -23, 10, 46, 4);
  ctx.fill();
  ctx.strokeStyle = 'rgba(0,0,0,0.35)';
  ctx.stroke();
  // Exhaust pipes.
  ctx.fillStyle = '#9aa1ad';
  ctx.fillRect(-34, -12, 8, 6);
  ctx.fillRect(-34, 6, 8, 6);
  // Race number roundel.
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(17, 0, 8, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#16181d';
  ctx.font = 'bold 11px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(String(kart.gridIndex + 1), 17, 0.5);
  ctx.restore();

  // Shield bubble and spin stars live in world space, unrotated.
  if (kart.shieldTimer > 0) {
    ctx.save();
    ctx.translate(kart.x, kart.y);
    const pulse = 44 + Math.sin(time * 6 + kart.gridIndex) * 3;
    ctx.fillStyle = 'rgba(90,210,235,0.20)';
    ctx.beginPath();
    ctx.arc(0, 0, pulse, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(160,240,255,0.9)';
    ctx.lineWidth = 3;
    ctx.stroke();
    ctx.strokeStyle = 'rgba(255,255,255,0.75)';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(0, 0, pulse - 5, -2.4, -1.5);
    ctx.stroke();
    ctx.restore();
  }
  if (kart.spinTimer > 0) {
    ctx.save();
    ctx.translate(kart.x, kart.y - 30);
    ctx.fillStyle = '#ffd23f';
    ctx.font = 'bold 17px system-ui, sans-serif';
    ctx.textAlign = 'center';
    for (let i = 0; i < 3; i++) {
      const a = time * 7 + i * (Math.PI * 2 / 3);
      ctx.fillText('★', Math.cos(a) * 20, Math.sin(a) * 7);
    }
    ctx.restore();
  }
}

function drawCrate(ctx, crate, time) {
  if (crate.taken > 0) return;
  const bob = Math.sin(time * 3 + crate.bob) * 4;
  ctx.save();
  ctx.translate(crate.x, crate.y);
  ctx.fillStyle = 'rgba(20,30,15,0.35)';
  ctx.beginPath();
  ctx.ellipse(0, 20, 24, 9, 0, 0, Math.PI * 2);
  ctx.fill();
  const glow = ctx.createRadialGradient(0, bob, 4, 0, bob, 42);
  glow.addColorStop(0, 'rgba(255,230,150,0.85)');
  glow.addColorStop(1, 'rgba(255,180,60,0)');
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(0, bob, 42, 0, Math.PI * 2);
  ctx.fill();
  ctx.rotate(Math.sin(time * 2 + crate.bob) * 0.14);
  ctx.translate(0, bob);
  ctx.fillStyle = '#b5762e';
  roundedRect(ctx, -21, -21, 42, 42, 7);
  ctx.fill();
  ctx.strokeStyle = '#6e4312';
  ctx.lineWidth = 3;
  ctx.stroke();
  ctx.strokeStyle = 'rgba(110,67,18,0.8)';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(-21, -7); ctx.lineTo(21, -7);
  ctx.moveTo(-21, 7); ctx.lineTo(21, 7);
  ctx.stroke();
  ctx.fillStyle = '#e63b2e';
  ctx.beginPath();
  ctx.arc(0, 0, 14, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 2.5;
  ctx.stroke();
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 19px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('?', 0, 1);
  ctx.restore();
}

function drawGantry(ctx, time) {
  // Beam sits just past the line so the checkered strip stays visible.
  const p = pointAt(58, 0);
  ctx.save();
  ctx.translate(p.x, p.y);
  ctx.rotate(p.angle);
  // Posts either side of the road.
  for (const side of [-1, 1]) {
    ctx.fillStyle = 'rgba(20,30,15,0.35)';
    ctx.fillRect(-8, side * (ROAD_HALF + 26) - 6, 26, 26);
    ctx.fillStyle = '#37404d';
    ctx.fillRect(-11, side * (ROAD_HALF + 24) - 11, 22, 22);
    ctx.fillStyle = '#e63b2e';
    ctx.fillRect(-11, side * (ROAD_HALF + 24) - 11, 22, 7);
  }
  // Banner beam across the track with bunting.
  const half = ROAD_HALF + 24;
  ctx.fillStyle = '#7a1e12';
  ctx.fillRect(-16, -half, 32, half * 2);
  ctx.fillStyle = '#c93a2e';
  ctx.fillRect(-13, -half, 26, half * 2);
  ctx.strokeStyle = '#ffd23f';
  ctx.lineWidth = 3;
  ctx.strokeRect(-13, -half, 26, half * 2);
  ctx.save();
  ctx.rotate(Math.PI / 2);
  ctx.fillStyle = '#fff3d6';
  ctx.font = 'bold 21px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('🌶 SAMBAL CIRCUIT GP 🏁', 0, 1);
  ctx.restore();
  const flagColors = ['#e63b2e', '#f2c618', '#12b5a5', '#f25ca2', '#2e6fe6'];
  for (let i = 0; i < 14; i++) {
    const y = -half + 12 + i * ((half * 2 - 24) / 13);
    const sway = Math.sin(time * 4 + i) * 3;
    ctx.fillStyle = flagColors[i % flagColors.length];
    ctx.beginPath();
    ctx.moveTo(16, y);
    ctx.lineTo(16, y + 15);
    ctx.lineTo(34 + sway, y + 7.5);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();
}

export function drawWorld(ctx, game, camera, viewW, viewH) {
  ctx.save();
  ctx.translate(viewW / 2, viewH / 2);
  ctx.scale(camera.zoom, camera.zoom);
  ctx.translate(-camera.x, -camera.y);
  ctx.drawImage(game.worldCanvas, 0, 0);

  // Pulsing glow over boost pads so they read at speed.
  for (const pad of game.pads) {
    const pulse = 0.16 + 0.10 * Math.sin(game.time * 5 + pad.s * 0.01);
    ctx.fillStyle = `rgba(255,150,40,${pulse})`;
    ctx.beginPath();
    ctx.arc(pad.x, pad.y, 48, 0, Math.PI * 2);
    ctx.fill();
  }
  for (const crate of game.crates) drawCrate(ctx, crate, game.time);

  for (const peel of game.bananas) {
    ctx.save();
    ctx.translate(peel.x, peel.y);
    ctx.font = '30px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('🍌', 0, 0);
    ctx.restore();
  }
  for (const shell of game.shells) {
    ctx.save();
    ctx.translate(shell.x, shell.y);
    ctx.rotate(shell.angle + game.time * 9);
    ctx.fillStyle = 'rgba(20,30,15,0.35)';
    ctx.beginPath();
    ctx.ellipse(3, 6, 17, 11, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#7a4d21';
    ctx.beginPath();
    ctx.arc(0, 0, 16, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#96682f';
    ctx.beginPath();
    ctx.arc(-4, -5, 9, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#4a2d0e';
    for (const [dx, dy] of [[-5, -4], [5, -4], [0, 5]]) {
      ctx.beginPath();
      ctx.arc(dx, dy, 3, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  // Particles under karts, then karts sorted so the player draws last.
  for (const p of game.particles) {
    ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
    ctx.fillStyle = p.color;
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
  const drawOrder = [...game.karts].sort((a, b) => (a.isPlayer ? 1 : 0) - (b.isPlayer ? 1 : 0));
  for (const kart of drawOrder) drawKart(ctx, kart, game.time);

  // Name tags: player always, rivals when close enough to matter.
  ctx.font = 'bold 15px system-ui, sans-serif';
  ctx.textAlign = 'center';
  for (const kart of game.karts) {
    if (!kart.isPlayer && Math.hypot(kart.x - camera.x, kart.y - camera.y) > 760) continue;
    const label = kart.isPlayer ? '▼ YOU' : kart.name;
    const w = ctx.measureText(label).width + 14;
    ctx.fillStyle = kart.isPlayer ? 'rgba(198,40,26,0.88)' : 'rgba(18,22,28,0.62)';
    roundedRect(ctx, kart.x - w / 2, kart.y - 58, w, 21, 9);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.fillText(label, kart.x, kart.y - 43);
  }

  drawGantry(ctx, game.time);

  // Confetti rains over the finish straight when the player wins.
  for (const piece of game.confetti) {
    ctx.save();
    ctx.translate(piece.x, piece.y);
    ctx.rotate(piece.rot);
    ctx.fillStyle = piece.color;
    ctx.fillRect(-5, -3, 10, 6);
    ctx.restore();
  }
  ctx.restore();
}
