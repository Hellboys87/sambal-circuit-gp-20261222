// Sambal Circuit GP — kart bodies and driving physics.
// A kart is a heading plus a velocity vector. Grip kills sideways
// velocity; drifting (Shift while steering) loosens that grip, builds a
// charge, and pays it back as a mini-boost when released. Surfaces cap
// top speed, so cutting across grass is never free — only the dirt
// shortcut through the coffee grove is a legal gamble.

import {
  ROAD_HALF, TRACK_LENGTH, nearestOnTrack, shortcutProgress, angleDifference,
} from './track-circuit.js';

export const RACER_ROSTER = [
  { name: 'BARA', body: '#e63b2e', trim: '#ffd23f', helmet: '#fff3d6', player: true },
  { name: 'SINTA', body: '#12b5a5', trim: '#0b3d4a', helmet: '#ffe9a8' },
  { name: 'DIMAS', body: '#2e6fe6', trim: '#ffffff', helmet: '#ffd23f' },
  { name: 'AYU', body: '#f25ca2', trim: '#7a1e4f', helmet: '#ffffff' },
  { name: 'RIZKI', body: '#3fae4a', trim: '#123d1c', helmet: '#ffe9a8' },
  { name: 'PUTRI', body: '#8b46c7', trim: '#ffd23f', helmet: '#f6e8ff' },
  { name: 'FAJAR', body: '#f07f13', trim: '#5c2b00', helmet: '#ffffff' },
  { name: 'LARAS', body: '#f2c618', trim: '#7a4d00', helmet: '#2e6fe6' },
];

export function makeKart(rosterEntry, gridIndex) {
  return {
    name: rosterEntry.name,
    body: rosterEntry.body,
    trim: rosterEntry.trim,
    helmet: rosterEntry.helmet,
    isPlayer: !!rosterEntry.player,
    gridIndex,
    x: 0, y: 0, angle: 0,
    vx: 0, vy: 0,
    steerVisual: 0,
    drifting: false,
    driftCharge: 0,
    driftSide: 0,
    boostTimer: 0,
    boostKind: '',
    spinTimer: 0,
    spinAngle: 0,
    shieldTimer: 0,
    invulnTimer: 0,
    item: null,
    itemCooldown: 0,
    progress: 0,          // unwrapped metres along the lap, can be < 0 on grid
    trackS: 0,
    trackIndex: -1,
    lateral: 0,
    surface: 'road',
    finished: false,
    finishTime: 0,
    position: gridIndex + 1,
    lap: 1,
    skill: 0.9,
    laneOffset: 0,
    wobbleTimer: 0,
    wheelSpin: 0,
  };
}

export function placeKart(kart, x, y, angle, progress) {
  kart.x = x; kart.y = y; kart.angle = angle;
  kart.vx = 0; kart.vy = 0;
  kart.progress = progress;
  const near = nearestOnTrack(x, y, -1);
  kart.trackS = near.s;
  kart.trackIndex = near.index;
  kart.lateral = near.lateral;
  kart.spinTimer = 0;
  kart.boostTimer = 0;
  kart.drifting = false;
  kart.driftCharge = 0;
}

export function kartSpeed(kart) {
  return Math.hypot(kart.vx, kart.vy);
}

export function forwardSpeed(kart) {
  return kart.vx * Math.cos(kart.angle) + kart.vy * Math.sin(kart.angle);
}

// Which surface is under the kart right now? Road and kerb are full
// speed, the shortcut dirt is nearly so, everything else (grass, sand,
// terrace mud) bogs the kart down hard.
export function surfaceAt(kart) {
  const near = nearestOnTrack(kart.x, kart.y, kart.trackIndex);
  kart.trackIndex = near.index;
  kart.trackS = near.s;
  kart.lateral = near.lateral;
  if (near.dist <= ROAD_HALF + 14) return 'road';
  if (shortcutProgress(kart.x, kart.y) !== null) return 'dirt';
  return 'grass';
}

const TUNING = {
  playerTop: 452,
  aiTop: 374,
  boostTop: 648,
  dirtTop: 372,
  grassTop: 178,
  accel: 340,
  brake: 520,
  reverseTop: 120,
  grip: 9.5,
  driftGrip: 2.6,
};

// Advance one kart by dt under a control input {throttle, brake, steer,
// drift}. Returns events the caller may turn into sound/particles.
export function stepKart(kart, input, dt, raceLive) {
  const events = [];
  kart.surface = surfaceAt(kart);
  kart.invulnTimer = Math.max(0, kart.invulnTimer - dt);
  kart.shieldTimer = Math.max(0, kart.shieldTimer - dt);
  kart.itemCooldown = Math.max(0, kart.itemCooldown - dt);

  const speed = kartSpeed(kart);
  const fwd = forwardSpeed(kart);

  if (kart.spinTimer > 0) {
    // Exactly one full spin per hit: rotate through 2π over the timer,
    // scrubbing speed, then hand control back with brief invulnerability.
    kart.spinTimer -= dt;
    kart.spinAngle += dt * (Math.PI * 2 / 1.05);
    kart.vx *= Math.pow(0.12, dt);
    kart.vy *= Math.pow(0.12, dt);
    if (kart.spinTimer <= 0) {
      kart.spinAngle = 0;
      kart.invulnTimer = 1.4;
      events.push('spinEnd');
    }
  } else if (raceLive) {
    const boosting = kart.boostTimer > 0;
    if (boosting) kart.boostTimer -= dt;

    let top = kart.isPlayer ? TUNING.playerTop : TUNING.aiTop * kart.skill;
    if (boosting) top = TUNING.boostTop;
    else if (kart.surface === 'dirt') top = TUNING.dirtTop;
    else if (kart.surface === 'grass') top = TUNING.grassTop;

    // Steering authority grows with speed, then softens at the top end.
    const steerAuthority = 2.55 * Math.min(1, Math.abs(fwd) / 130) *
      (1 - 0.28 * Math.min(1, Math.abs(fwd) / TUNING.boostTop));
    const wantDrift = input.drift && Math.abs(input.steer) > 0.15 &&
      fwd > 210 && kart.surface !== 'grass';
    if (wantDrift && !kart.drifting) {
      kart.drifting = true;
      kart.driftSide = Math.sign(input.steer);
      kart.driftCharge = 0;
    }
    if (kart.drifting) {
      if (!input.drift || fwd < 120) {
        if (kart.driftCharge > 0.55) {
          kart.boostTimer = Math.max(kart.boostTimer, 0.55 + kart.driftCharge * 0.5);
          kart.boostKind = 'drift';
          events.push('driftBoost');
        }
        kart.drifting = false;
        kart.driftCharge = 0;
      } else {
        kart.driftCharge = Math.min(1.6, kart.driftCharge + dt);
        kart.angle += kart.driftSide * 1.55 * dt *
          (0.75 + 0.45 * Math.abs(input.steer));
      }
    }
    if (!kart.drifting) {
      kart.angle += input.steer * steerAuthority * dt * (fwd < 0 ? -1 : 1);
    }
    kart.steerVisual += ((input.steer * 0.5) - kart.steerVisual) * Math.min(1, dt * 12);

    const hx = Math.cos(kart.angle), hy = Math.sin(kart.angle);
    if (boosting) {
      kart.vx += hx * 620 * dt;
      kart.vy += hy * 620 * dt;
    } else if (input.throttle > 0) {
      const falloff = Math.max(0, 1 - fwd / (top * 1.12));
      kart.vx += hx * TUNING.accel * input.throttle * (0.35 + falloff) * dt;
      kart.vy += hy * TUNING.accel * input.throttle * (0.35 + falloff) * dt;
    }
    if (input.brake > 0) {
      if (fwd > 24) {
        kart.vx -= hx * TUNING.brake * input.brake * dt;
        kart.vy -= hy * TUNING.brake * input.brake * dt;
      } else if (fwd > -TUNING.reverseTop) {
        kart.vx -= hx * 210 * input.brake * dt;
        kart.vy -= hy * 210 * input.brake * dt;
      }
    }

    // Grip: bleed off velocity sideways to the nose. This is what makes
    // the kart feel planted normally and slidey while drifting.
    const gripRate = kart.drifting ? TUNING.driftGrip : TUNING.grip;
    const sideX = -hy, sideY = hx;
    const lateralVel = kart.vx * sideX + kart.vy * sideY;
    const bleed = lateralVel * Math.min(1, gripRate * dt);
    kart.vx -= sideX * bleed;
    kart.vy -= sideY * bleed;

    // Rolling drag + soft top-speed cap per surface.
    const drag = kart.surface === 'grass' ? 0.9 : 0.22;
    kart.vx *= Math.pow(1 - drag * 0.28, dt * 4);
    kart.vy *= Math.pow(1 - drag * 0.28, dt * 4);
    const nowSpeed = kartSpeed(kart);
    if (nowSpeed > top && !boosting) {
      const pull = Math.max(top, nowSpeed - 420 * dt) / nowSpeed;
      kart.vx *= pull; kart.vy *= pull;
    } else if (boosting && nowSpeed > TUNING.boostTop) {
      kart.vx *= TUNING.boostTop / nowSpeed;
      kart.vy *= TUNING.boostTop / nowSpeed;
    }
  } else {
    kart.vx *= Math.pow(0.05, dt);
    kart.vy *= Math.pow(0.05, dt);
  }

  kart.x += kart.vx * dt;
  kart.y += kart.vy * dt;
  kart.wheelSpin += forwardSpeed(kart) * dt * 0.09;
  updateProgress(kart);
  return events;
}

// Unwrapped race progress: fold the centreline position (or the shortcut
// mapping) into a continuous distance so laps and positions are honest.
// Per-frame deltas are clamped, which is the anti-cheat: teleporting or
// cutting across the infield cannot bank progress faster than driving.
export function updateProgress(kart) {
  const near = nearestOnTrack(kart.x, kart.y, kart.trackIndex);
  kart.trackIndex = near.index;
  kart.lateral = near.lateral;
  let s = near.s;
  if (near.dist > ROAD_HALF + 14) {
    const cut = shortcutProgress(kart.x, kart.y);
    if (cut !== null) s = cut;
  }
  kart.trackS = s;
  const lapBase = Math.floor(kart.progress / TRACK_LENGTH) * TRACK_LENGTH;
  let candidate = lapBase + s;
  if (candidate - kart.progress > TRACK_LENGTH / 2) candidate -= TRACK_LENGTH;
  if (kart.progress - candidate > TRACK_LENGTH / 2) candidate += TRACK_LENGTH;
  const delta = candidate - kart.progress;
  const maxStep = 26; // ~1560 px/s at 60fps, above any legal speed
  kart.progress += Math.max(-maxStep, Math.min(maxStep, delta));
  kart.lap = Math.max(1, Math.min(3, Math.floor(kart.progress / TRACK_LENGTH) + 1));
}

// Gentle kart-to-kart contact: push apart and trade a little momentum.
// No spin from mere touching — that is what items are for.
export function collideKarts(karts) {
  for (let i = 0; i < karts.length; i++) {
    for (let j = i + 1; j < karts.length; j++) {
      const a = karts[i], b = karts[j];
      const dx = b.x - a.x, dy = b.y - a.y;
      const d2 = dx * dx + dy * dy;
      const minDist = 40;
      if (d2 > minDist * minDist || d2 === 0) continue;
      const d = Math.sqrt(d2);
      const push = (minDist - d) / 2;
      const nx = dx / d, ny = dy / d;
      a.x -= nx * push; a.y -= ny * push;
      b.x += nx * push; b.y += ny * push;
      const rel = (b.vx - a.vx) * nx + (b.vy - a.vy) * ny;
      if (rel < 0) {
        const impulse = -rel * 0.42;
        a.vx -= nx * impulse; a.vy -= ny * impulse;
        b.vx += nx * impulse; b.vy += ny * impulse;
      }
    }
  }
}

export function headingError(kart, targetX, targetY) {
  return angleDifference(Math.atan2(targetY - kart.y, targetX - kart.x), kart.angle);
}
