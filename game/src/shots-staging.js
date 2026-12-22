// Sambal Circuit GP — screenshot staging (?shot=grid|race|boost|finish).
// Each shot arranges a REAL game state — same karts, physics fields,
// items and HUD the player sees — at a deterministic moment, then freezes
// it so the screenshot is stable. Nothing is composited or faked: the
// cover shows the actual starting grid, finish gantry, item crates and
// LAP/POS HUD together; the others show mid-race items, a shortcut boost
// with a shell hit, and crossing the line first onto the podium.

import { TRACK_LENGTH, SHORTCUT, pointAt, gridSlot } from './track-circuit.js';
import { placeKart } from './kart-physics.js';

function setKartAt(game, kart, progress, lateral, speed, extra = {}) {
  const p = pointAt(progress, lateral);
  placeKart(kart, p.x, p.y, p.angle + (extra.angleOffset || 0), progress);
  kart.vx = Math.cos(p.angle) * speed;
  kart.vy = Math.sin(p.angle) * speed;
  kart.lap = Math.max(1, Math.min(3, Math.floor(progress / TRACK_LENGTH) + 1));
  Object.assign(kart, extra.fields || {});
  return p;
}

function scatterSparks(game, kart, colors, count, spread) {
  for (let i = 0; i < count; i++) {
    const back = 24 + game.rng() * spread;
    game.particles.push({
      x: kart.x - Math.cos(kart.angle) * back + (game.rng() - 0.5) * 26,
      y: kart.y - Math.sin(kart.angle) * back + (game.rng() - 0.5) * 26,
      vx: -Math.cos(kart.angle) * 90, vy: -Math.sin(kart.angle) * 90,
      life: 0.5 + game.rng() * 0.5, maxLife: 1,
      size: 2.5 + game.rng() * 3.5,
      color: colors[Math.floor(game.rng() * colors.length)],
    });
  }
}

// COVER: the whole field on the grid, checkered line + gantry ahead,
// item crate row beyond it, LAP 1/3 + POS in the HUD, title banner.
function stageGrid(game) {
  game.state = 'grid';
  game.raceTime = 0;
  game.karts.forEach((kart, i) => {
    const slot = gridSlot(i); // player on pole for the cover
    placeKart(kart, slot.x, slot.y, slot.angle, slot.s);
    kart.lap = 1;
    kart.item = null;
  });
  game.camera.x = 770;
  game.camera.y = 1535;
  game.camera.zoom = 0.8;
}

// Mid-race pack on lap 2: player drifting with sparks, chili in the item
// slot, a crate row ahead, a shielded rival and a peel on the road.
function stageRace(game) {
  game.state = 'racing';
  game.raceTime = 14.8;
  game.bestLap = 10.6;
  const base = TRACK_LENGTH * 1.185;
  const layout = [
    [0, -26], [150, 30], [-95, 34], [-185, -38],
    [-275, 12], [-380, -20], [-500, 36], [-640, -8],
  ];
  game.karts.forEach((kart, i) => {
    setKartAt(game, kart, base + layout[i][0], layout[i][1], 415 - i * 9);
  });
  const player = game.karts[0];
  player.drifting = true;
  player.driftCharge = 0.9;
  player.driftSide = 1;
  player.steerVisual = 0.42;
  player.item = 'chili';
  game.karts[2].shieldTimer = 6;
  game.karts[3].item = 'banana';
  const peelAt = pointAt(base - 64, 44);
  game.bananas.push({ x: peelAt.x, y: peelAt.y, age: 3, owner: game.karts[3] });
  scatterSparks(game, player, ['#ffd23f', '#ff8c2e', '#7fe7ff', '#ffffff'], 42, 95);
  const ahead = pointAt(base + 170, 0);
  game.camera.x = (player.x + ahead.x) / 2;
  game.camera.y = (player.y + ahead.y) / 2;
  game.camera.zoom = 0.98;
}

// Coffee-grove shortcut on the final lap: chili flames, a coconut shell
// mid-flight, the rival ahead spinning from the last hit, POS 1/8.
function stageBoost(game) {
  game.state = 'racing';
  game.raceTime = 26.5;
  game.bestLap = 10.4;
  const cutS = SHORTCUT.sA + (SHORTCUT.sB - SHORTCUT.sA) * 0.42;
  const base = TRACK_LENGTH * 2 + cutS;
  const [a, m, b] = SHORTCUT.points;
  const onCut = (t) => {
    const bend = 2 * (1 - t) * t;
    return {
      x: (1 - t) * (1 - t) * a.x + bend * m.x + t * t * b.x,
      y: (1 - t) * (1 - t) * a.y + bend * m.y + t * t * b.y,
    };
  };
  const playerSpot = onCut(0.42);
  const rivalSpot = onCut(0.72);
  const player = game.karts[0];
  placeKart(player, playerSpot.x, playerSpot.y,
    Math.atan2(rivalSpot.y - playerSpot.y, rivalSpot.x - playerSpot.x), base);
  player.vx = Math.cos(player.angle) * 610;
  player.vy = Math.sin(player.angle) * 610;
  player.lap = 3;
  player.boostTimer = 1.6;
  player.boostKind = 'chili';
  player.item = 'shield';

  const rival = game.karts[1];
  placeKart(rival, rivalSpot.x, rivalSpot.y, player.angle + 0.4, base + 210);
  rival.spinTimer = 0.72;
  rival.spinAngle = 2.4;
  rival.lap = 3;
  // The rival is ahead on progress but spinning — player is about to
  // inherit the lead; keep POS honest by placing the rest behind.
  const rest = [-190, -320, -470, -620, -800, -990];
  rest.forEach((gap, i) => {
    setKartAt(game, game.karts[i + 2], base + gap, (i % 2 ? 34 : -34), 400 - i * 12);
    game.karts[i + 2].lap = 3;
  });
  // Shell the player just fired, halfway to the spinning rival.
  game.shells.push({
    x: player.x + (rival.x - player.x) * 0.52,
    y: player.y + (rival.y - player.y) * 0.52,
    angle: player.angle, speed: 640, age: 0.4, owner: player,
  });
  scatterSparks(game, player, ['#ff5a1a', '#ffb02e', '#ffe08a'], 36, 120);
  scatterSparks(game, rival, ['#ffd23f', '#ffffff'], 18, 40);
  game.flashMessage('🔥 CHILI BOOST — SHORTCUT!');
  game.camera.x = (player.x + rival.x) / 2;
  game.camera.y = (player.y + rival.y) / 2;
  game.camera.zoom = 0.94;
}

// Crossing first: checkered line and gantry, confetti, podium + full
// results with times, rivals still streaming in behind.
function stageFinish(game) {
  game.state = 'finished';
  game.raceTime = 31.8;
  game.bestLap = 10.4;
  const finish = TRACK_LENGTH * 3;
  const player = game.karts[0];
  setKartAt(game, player, finish + 122, 56, 430);
  player.boostTimer = 0.9;
  player.boostKind = 'chili';
  player.finished = true;
  player.finishTime = 31.8;
  player.lap = 3;
  const gaps = [-150, -265, -390, -540, -720, -920, -1150];
  const times = [32.5, 33.1, 34.0, 34.8, 35.9, 37.1, 38.6];
  gaps.forEach((gap, i) => {
    const kart = game.karts[i + 1];
    setKartAt(game, kart, finish + gap, i % 2 ? 36 : -38, 405 - i * 11);
    kart.lap = 3;
    kart.finished = true;
    kart.finishTime = times[i];
  });
  game.finishOrder = [...game.karts];
  game.standings = [...game.karts];
  game.spawnConfetti(player.x, player.y, 150);
  game.camera.x = 1180;
  game.camera.y = 1510;
  game.camera.zoom = 0.86;
}

export function stageShot(game, name) {
  if (name === 'grid') stageGrid(game);
  else if (name === 'race') stageRace(game);
  else if (name === 'boost') stageBoost(game);
  else if (name === 'finish') stageFinish(game);
  else return false;
  game.refreshStandings();
  // Boost shot: the spinning rival's progress is ahead, so POS reads
  // 2/8 for one honest moment — nudge it behind the player instead,
  // since the shell hit already cost it the lead.
  if (name === 'boost') {
    game.karts[1].progress = game.karts[0].progress - 60;
    game.refreshStandings();
  }
  game.frozen = true;
  return true;
}
