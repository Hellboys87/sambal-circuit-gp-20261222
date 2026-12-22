// Sambal Circuit GP — race orchestration.
// Wires the circuit, physics, AI, items, rendering, audio and input
// into one race: countdown, three laps against seven rivals, live
// positions from unwrapped track progress, and a podium finish.
// Original Indonesian-inspired kart racing: batik kerbs, warung stalls,
// rice terraces, a volcano infield and a coffee-grove shortcut.

import {
  TRACK_LENGTH, crateRows, boostPads, gridSlot, seededRandom,
} from './track-circuit.js';
import {
  RACER_ROSTER, makeKart, placeKart, stepKart, collideKarts, kartSpeed,
} from './kart-physics.js';
import { assignDriverPersonalities, driveAiKart } from './ai-racers.js';
import { activateItem, updatePickups } from './items-pickups.js';
import { prerenderWorld, drawWorld } from './render-world.js';
import { drawHud } from './render-hud.js';
import { KartAudio } from './audio-synth.js';
import { InputControls } from './input-controls.js';
import { stageShot } from './shots-staging.js';

const VIEW_W = 1280;
const VIEW_H = 720;
const TOTAL_LAPS = 3;

const canvas = document.getElementById('game');
canvas.width = VIEW_W;
canvas.height = VIEW_H;
const ctx = canvas.getContext('2d');

const params = new URLSearchParams(location.search);
const seed = Number(params.get('seed') || 20261222);

const game = {
  state: 'countdown',
  frozen: false,
  time: 0,
  raceTime: 0,
  countdown: 3.4,
  lastCountBeep: 4,
  goFlash: 0,
  message: '',
  messageTimer: 0,
  bestLap: 0,
  lapStartedAt: 0,
  playerLapSeen: 1,
  karts: RACER_ROSTER.map((entry, i) => makeKart(entry, i)),
  crates: crateRows(),
  pads: boostPads(),
  shells: [],
  bananas: [],
  particles: [],
  confetti: [],
  finishOrder: [],
  standings: [],
  camera: { x: 770, y: 1535, zoom: 0.8 },
  audio: new KartAudio(),
  rng: seededRandom(seed),
  buttons: [],
  worldCanvas: null,
};
game.worldCanvas = prerenderWorld(game.pads);
assignDriverPersonalities(game.karts, game.rng);

game.burst = (x, y, color, count, speed) => {
  for (let i = 0; i < count; i++) {
    const a = game.rng() * Math.PI * 2;
    const v = speed * (0.3 + game.rng() * 0.9);
    game.particles.push({
      x, y,
      vx: Math.cos(a) * v, vy: Math.sin(a) * v,
      life: 0.45 + game.rng() * 0.55, maxLife: 1,
      size: 2.5 + game.rng() * 4, color,
    });
  }
};

game.flashMessage = (text) => {
  game.message = text;
  game.messageTimer = 2.4;
};

game.useItem = (kart) => activateItem(game, kart);

game.spawnConfetti = (x, y, count) => {
  const colors = ['#e63b2e', '#ffd23f', '#12b5a5', '#f25ca2', '#2e6fe6', '#7dff6a'];
  for (let i = 0; i < count; i++) {
    game.confetti.push({
      x: x + (game.rng() - 0.5) * 620,
      y: y - 190 + game.rng() * 330,
      vx: (game.rng() - 0.5) * 60,
      vy: 40 + game.rng() * 90,
      rot: game.rng() * Math.PI,
      vr: (game.rng() - 0.5) * 7,
      color: colors[Math.floor(game.rng() * colors.length)],
    });
  }
};

game.refreshStandings = () => {
  const finished = game.karts.filter((k) => k.finished)
    .sort((a, b) => a.finishTime - b.finishTime);
  const running = game.karts.filter((k) => !k.finished)
    .sort((a, b) => b.progress - a.progress);
  game.standings = [...finished, ...running];
  game.standings.forEach((kart, i) => { kart.position = i + 1; });
};

function resetRace() {
  game.state = 'countdown';
  game.frozen = false;
  game.raceTime = 0;
  game.countdown = 3.4;
  game.lastCountBeep = 4;
  game.goFlash = 0;
  game.bestLap = 0;
  game.lapStartedAt = 0;
  game.playerLapSeen = 1;
  game.shells = [];
  game.bananas = [];
  game.particles = [];
  game.confetti = [];
  game.finishOrder = [];
  game.crates = crateRows();
  // Player starts fifth — four rivals to hunt down, three behind.
  const slots = [4, 0, 1, 2, 3, 5, 6, 7];
  game.karts.forEach((kart, i) => {
    const slot = gridSlot(slots[i]);
    placeKart(kart, slot.x, slot.y, slot.angle, slot.s);
    kart.item = null;
    kart.finished = false;
    kart.finishTime = 0;
    kart.shieldTimer = 0;
    kart.invulnTimer = 0;
    kart.lap = 1;
  });
  assignDriverPersonalities(game.karts, game.rng);
  const player = game.karts[0];
  game.camera.x = player.x + 130;
  game.camera.y = player.y;
  game.camera.zoom = 0.8;
  game.refreshStandings();
  game.flashMessage('');
  game.messageTimer = 0;
}

const input = new InputControls(canvas, {
  onAnyGesture: () => game.audio.ensureStarted(),
  onItem: () => { if (game.state === 'racing') game.useItem(game.karts[0]); },
  onPause: () => togglePause(),
  onRestart: () => resetRace(),
  onMute: () => {
    const muted = game.audio.toggleMute();
    game.flashMessage(muted ? '🔇 SOUND OFF' : '🔊 SOUND ON');
  },
  onConfirm: () => {
    if (game.state === 'finished') resetRace();
  },
  onButton: (id) => {
    if (id === 'item' && game.state === 'racing') game.useItem(game.karts[0]);
    if (id === 'pause') togglePause();
    if (id === 'restart') resetRace();
    if (id === 'mute') {
      const muted = game.audio.toggleMute();
      game.flashMessage(muted ? '🔇 SOUND OFF' : '🔊 SOUND ON');
    }
  },
});

function togglePause() {
  if (game.state === 'racing') game.state = 'paused';
  else if (game.state === 'paused') game.state = 'racing';
}

function checkLapAndFinish() {
  const player = game.karts[0];
  if (player.lap > game.playerLapSeen && game.state === 'racing') {
    const lapTime = game.raceTime - game.lapStartedAt;
    if (lapTime > 8 && (!game.bestLap || lapTime < game.bestLap)) {
      game.bestLap = lapTime;
    }
    game.lapStartedAt = game.raceTime;
    game.playerLapSeen = player.lap;
    game.audio.lapChime(player.lap === TOTAL_LAPS);
    game.flashMessage(player.lap === TOTAL_LAPS
      ? '🏁 FINAL LAP!' : `LAP ${player.lap} — ${player.position}${ordinal(player.position)}`);
  }
  for (const kart of game.karts) {
    if (!kart.finished && kart.progress >= TRACK_LENGTH * TOTAL_LAPS) {
      kart.finished = true;
      kart.finishTime = game.raceTime;
      game.finishOrder.push(kart);
      if (kart.isPlayer) finishRace();
    }
  }
}

function ordinal(n) {
  return ['th', 'st', 'nd', 'rd'][n] || 'th';
}

function finishRace() {
  game.state = 'finished';
  // Rivals still running get projected times from their remaining gap,
  // so the results board is complete the moment you cross.
  const remaining = game.karts.filter((k) => !k.finished)
    .sort((a, b) => b.progress - a.progress);
  for (const kart of remaining) {
    const gap = TRACK_LENGTH * TOTAL_LAPS - kart.progress;
    kart.finished = true;
    kart.finishTime = game.raceTime + gap / 390;
    game.finishOrder.push(kart);
  }
  game.refreshStandings();
  const player = game.karts[0];
  game.spawnConfetti(player.x, player.y, player.position === 1 ? 190 : 70);
  game.audio.fanfare(player.position === 1);
}

function emitDrivingParticles(dt) {
  for (const kart of game.karts) {
    const speed = kartSpeed(kart);
    if (kart.drifting && speed > 200) {
      const color = kart.driftCharge > 0.55 ? '#7dff6a'
        : kart.driftCharge > 0.28 ? '#ffb02e' : '#7fe7ff';
      for (let i = 0; i < 3; i++) {
        game.particles.push({
          x: kart.x - Math.cos(kart.angle) * 24 + (game.rng() - 0.5) * 22,
          y: kart.y - Math.sin(kart.angle) * 24 + (game.rng() - 0.5) * 22,
          vx: -kart.vx * 0.25 + (game.rng() - 0.5) * 90,
          vy: -kart.vy * 0.25 + (game.rng() - 0.5) * 90,
          life: 0.4, maxLife: 0.4, size: 3 + game.rng() * 3, color,
        });
      }
    }
    if (kart.boostTimer > 0 && speed > 260) {
      game.particles.push({
        x: kart.x - Math.cos(kart.angle) * 38,
        y: kart.y - Math.sin(kart.angle) * 38,
        vx: -kart.vx * 0.4, vy: -kart.vy * 0.4,
        life: 0.32, maxLife: 0.32, size: 5 + game.rng() * 5,
        color: game.rng() < 0.5 ? '#ff8c2e' : '#ffd23f',
      });
    }
    if (kart.surface === 'grass' && speed > 120 && game.rng() < dt * 22) {
      game.particles.push({
        x: kart.x + (game.rng() - 0.5) * 26,
        y: kart.y + (game.rng() - 0.5) * 26,
        vx: -kart.vx * 0.2, vy: -kart.vy * 0.2 - 30,
        life: 0.55, maxLife: 0.55, size: 4 + game.rng() * 4, color: '#8a6a42',
      });
    }
  }
}

function update(dt) {
  game.time += dt;
  game.messageTimer = Math.max(0, game.messageTimer - dt);
  game.goFlash = Math.max(0, game.goFlash - dt * 0.8);

  if (game.state === 'countdown') {
    game.countdown -= dt;
    const beep = Math.ceil(game.countdown);
    if (beep < game.lastCountBeep && beep >= 1) {
      game.lastCountBeep = beep;
      game.audio.countdownBeep(false);
    }
    if (game.countdown <= 0) {
      game.state = 'racing';
      game.goFlash = 1.15;
      game.audio.countdownBeep(true);
      game.flashMessage('GO! 🌶');
    }
  }

  const live = game.state === 'racing' || game.state === 'finished';
  if (live && game.state === 'racing') game.raceTime += dt;

  if (game.state !== 'paused') {
    for (const kart of game.karts) {
      let controls;
      if (kart.isPlayer && game.state !== 'finished') {
        controls = input.playerInput(kart, game.camera, VIEW_W, VIEW_H);
      } else if (kart.isPlayer) {
        controls = { throttle: 0.6, brake: 0, steer: 0, drift: false };
        const ai = driveAiKart(kart, game, dt, game.rng);
        controls.steer = ai.steer;
        if (kart.restoreSkill) kart.restoreSkill();
      } else {
        controls = driveAiKart(kart, game, dt, game.rng);
      }
      const events = stepKart(kart, controls, dt, live);
      if (kart.restoreSkill) kart.restoreSkill();
      if (kart.isPlayer && events.includes('driftBoost')) {
        game.audio.boostWhoosh();
        game.flashMessage('DRIFT BOOST! 🔥');
      }
    }
    collideKarts(game.karts);
    if (game.state === 'racing') {
      updatePickups(game, dt, game.rng);
      checkLapAndFinish();
    }
    emitDrivingParticles(dt);
  }

  game.particles = game.particles.filter((p) => {
    p.life -= dt;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    return p.life > 0;
  });
  for (const piece of game.confetti) {
    piece.x += piece.vx * dt + Math.sin(game.time * 3 + piece.rot) * 26 * dt;
    piece.y += piece.vy * dt;
    piece.rot += piece.vr * dt;
    if (piece.y > game.karts[0].y + 320) piece.y = game.karts[0].y - 260;
  }
  game.refreshStandings();

  // Camera: follow the player with velocity lookahead, easing zoom out
  // a touch at boost speed so corners stay readable.
  if (!game.frozen) {
    const player = game.karts[0];
    const targetX = player.x + player.vx * 0.34;
    const targetY = player.y + player.vy * 0.34;
    const ease = 1 - Math.pow(0.0018, dt);
    game.camera.x += (targetX - game.camera.x) * ease;
    game.camera.y += (targetY - game.camera.y) * ease;
    const targetZoom = game.state === 'countdown' ? 0.8
      : 1.0 - Math.min(0.14, kartSpeed(player) / 4600);
    game.camera.zoom += (targetZoom - game.camera.zoom) * Math.min(1, dt * 2.2);
  }

  const player = game.karts[0];
  game.audio.updateEngine(kartSpeed(player), player.boostTimer > 0,
    game.state === 'racing');
}

function render() {
  ctx.fillStyle = '#3d6b2f';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  drawWorld(ctx, game, game.camera, VIEW_W, VIEW_H);
  drawHud(ctx, game, VIEW_W, VIEW_H, game.buttons);
  input.buttons = game.buttons;
}

// Debug/testing surface: live race state for automated checks.
window.SAMBAL = {
  get state() { return game.state; },
  get lap() { return game.karts[0].lap; },
  get pos() { return game.karts[0].position; },
  get speed() { return Math.round(kartSpeed(game.karts[0])); },
  get progress() { return Math.round(game.karts[0].progress); },
  get time() { return game.raceTime; },
  get item() { return game.karts[0].item; },
  game,
};

resetRace();
const shot = params.get('shot');
if (shot) stageShot(game, shot);

let lastTimestamp = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - lastTimestamp) / 1000);
  lastTimestamp = now;
  if (!game.frozen) update(dt);
  render();
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
