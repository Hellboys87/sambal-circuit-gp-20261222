// Sambal Circuit GP — rival drivers.
// Each AI aims at a point ahead on the centreline, offset to its own
// lane, brakes when the road bends hard, and occasionally drifts or
// fires an item. Skill varies per racer; mild rubber-banding keeps the
// pack honest without ever making the leader unreachable — a clean
// player run with boosts wins.

import { TRACK_LENGTH, pointAt, angleDifference } from './track-circuit.js';
import { forwardSpeed, headingError } from './kart-physics.js';

export function assignDriverPersonalities(karts, rng) {
  const skills = [1.0, 0.965, 0.945, 0.93, 0.915, 0.90, 0.885, 0.87];
  karts.forEach((kart, i) => {
    kart.skill = skills[i] ?? 0.9;
    kart.laneOffset = (rng() * 2 - 1) * 38;
    kart.aggression = 0.35 + rng() * 0.6;
    kart.mistakeTimer = 4 + rng() * 9;
    kart.itemThinkTimer = 1 + rng() * 2.5;
  });
}

// How sharply does the road turn over the next stretch? AI brakes for
// hairpins and stays flat through sweepers.
function upcomingCurvature(kart) {
  const here = pointAt(kart.trackS + 40, 0).angle;
  const ahead = pointAt(kart.trackS + 300, 0).angle;
  return Math.abs(angleDifference(ahead, here));
}

export function driveAiKart(kart, game, dt, rng) {
  const input = { throttle: 1, brake: 0, steer: 0, drift: false };
  if (kart.finished) {
    input.throttle = 0.55; // victory lap cruise
  }
  const speed = Math.abs(forwardSpeed(kart));
  const lookAhead = 130 + speed * 0.55;

  // Lane wanders slowly; rivals also dodge a banana they can see.
  kart.laneOffset += Math.sin(game.time * 0.35 + kart.gridIndex * 2.1) * dt * 7;
  kart.laneOffset = Math.max(-58, Math.min(58, kart.laneOffset));
  let lane = kart.laneOffset;
  for (const peel of game.bananas) {
    const dx = peel.x - kart.x, dy = peel.y - kart.y;
    if (dx * dx + dy * dy < 150 * 150) lane += dx > 0 ? -34 : 34;
  }
  // One brave AI per race tries the coffee-grove shortcut on lap 2+.
  const wantsShortcut = kart.gridIndex === 3 && kart.lap >= 2 &&
    kart.trackS > TRACK_LENGTH * 0.34 && kart.trackS < TRACK_LENGTH * 0.44;
  const target = wantsShortcut
    ? { x: 1500, y: 720 }
    : pointAt(kart.trackS + lookAhead, lane);

  const error = headingError(kart, target.x, target.y);
  input.steer = Math.max(-1, Math.min(1, error * 2.1));

  const curve = upcomingCurvature(kart);
  const cornerSpeed = 402 - curve * 285;
  if (speed > cornerSpeed && Math.abs(error) > 0.32) {
    input.throttle = 0.25;
    input.brake = Math.min(1, (speed - cornerSpeed) / 160);
  }
  if (Math.abs(error) > 0.85 && speed > 300) input.drift = true;

  // Rubber-banding: far behind the player gets a nudge, far ahead eases
  // off. Bounded so it never feels like the race is rigged.
  const player = game.karts[0];
  const gap = kart.progress - player.progress;
  if (gap < -900) kart.skillBoost = 1.045;
  else if (gap > 1100) kart.skillBoost = 0.955;
  else kart.skillBoost = 1;
  const savedSkill = kart.skill;
  kart.skill = savedSkill * kart.skillBoost;
  kart.restoreSkill = () => { kart.skill = savedSkill; };

  // Human mistakes: a brief lift or a wide line every so often.
  kart.mistakeTimer -= dt;
  if (kart.mistakeTimer < 0) {
    kart.mistakeTimer = 6 + rng() * 11;
    kart.mistakeFor = 0.5 + rng() * 0.7;
  }
  if (kart.mistakeFor > 0) {
    kart.mistakeFor -= dt;
    input.throttle *= 0.45;
    input.steer *= 0.55;
  }

  // Item use: shells when someone is ahead, boost on straights, shield
  // and banana whenever held a while.
  kart.itemThinkTimer -= dt;
  if (kart.item && kart.itemThinkTimer <= 0 && game.state === 'racing') {
    kart.itemThinkTimer = 0.8 + rng() * 1.6;
    const rivalAhead = game.karts.some((other) =>
      other !== kart && other.progress > kart.progress &&
      other.progress - kart.progress < 520);
    if (kart.item === 'shell' && rivalAhead && rng() < kart.aggression) {
      game.useItem(kart);
    } else if (kart.item === 'chili' && curve < 0.55) {
      game.useItem(kart);
    } else if (kart.item === 'shield' || kart.item === 'banana') {
      if (rng() < 0.75) game.useItem(kart);
    }
  }
  return input;
}
