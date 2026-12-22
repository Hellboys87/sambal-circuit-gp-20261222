// Sambal Circuit GP — item crates and the four pickups.
// Crates sit in rows of three; what you draw depends on race position,
// so trailing karts get comeback tools (chili, shell) while the leader
// mostly finds bananas and shields to defend with. Every hit spins a
// kart exactly once, and a shield bubble eats one hit instead.

import { kartSpeed } from './kart-physics.js';

export const ITEM_INFO = {
  chili: { label: 'CHILI BOOST', icon: '🌶', color: '#e63b2e' },
  shell: { label: 'COCONUT SHELL', icon: '🥥', color: '#7a4d21' },
  banana: { label: 'BANANA PEEL', icon: '🍌', color: '#f2c618' },
  shield: { label: 'SHIELD', icon: '🫧', color: '#39c2d7' },
};

export function drawItemForPosition(position, rng) {
  const roll = rng();
  if (position <= 2) {
    if (roll < 0.42) return 'banana';
    if (roll < 0.78) return 'shield';
    if (roll < 0.92) return 'chili';
    return 'shell';
  }
  if (position <= 5) {
    if (roll < 0.34) return 'chili';
    if (roll < 0.62) return 'shell';
    if (roll < 0.82) return 'shield';
    return 'banana';
  }
  if (roll < 0.46) return 'chili';
  if (roll < 0.82) return 'shell';
  if (roll < 0.93) return 'shield';
  return 'banana';
}

// Fire whatever the kart is holding. Called for the player (Space/E or
// the on-screen button) and by AI drivers alike.
export function activateItem(game, kart) {
  if (!kart.item || kart.spinTimer > 0) return false;
  const item = kart.item;
  kart.item = null;
  if (item === 'chili') {
    kart.boostTimer = Math.max(kart.boostTimer, 2.3);
    kart.boostKind = 'chili';
    game.audio.boostWhoosh();
    game.burst(kart.x, kart.y, '#ff7a1a', 22, 190);
  } else if (item === 'shield') {
    kart.shieldTimer = 9;
    game.audio.shieldHum();
  } else if (item === 'banana') {
    const bx = kart.x - Math.cos(kart.angle) * 46;
    const by = kart.y - Math.sin(kart.angle) * 46;
    game.bananas.push({ x: bx, y: by, age: 0, owner: kart });
    game.audio.dropBlip();
  } else if (item === 'shell') {
    game.shells.push({
      x: kart.x + Math.cos(kart.angle) * 44,
      y: kart.y + Math.sin(kart.angle) * 44,
      angle: kart.angle,
      speed: Math.max(560, kartSpeed(kart) + 260),
      age: 0,
      owner: kart,
    });
    game.audio.shellLaunch();
  }
  return true;
}

// One hit = one spin, unless a shield absorbs it or the kart is still in
// its post-spin grace window. Returns what happened for sound/HUD.
export function applyHit(game, kart, sourceLabel) {
  if (kart.spinTimer > 0 || kart.invulnTimer > 0 || kart.finished) return 'ignored';
  if (kart.shieldTimer > 0) {
    kart.shieldTimer = 0;
    kart.invulnTimer = 1.2;
    game.burst(kart.x, kart.y, '#39c2d7', 18, 170);
    game.audio.shieldPop();
    if (kart.isPlayer) game.flashMessage('SHIELD SAVED YOU!');
    return 'shielded';
  }
  kart.spinTimer = 1.05;
  kart.spinAngle = 0;
  kart.boostTimer = 0;
  kart.drifting = false;
  kart.driftCharge = 0;
  game.burst(kart.x, kart.y, '#ffd23f', 20, 200);
  game.audio.spinWhistle();
  if (kart.isPlayer) game.flashMessage(sourceLabel + ' — SPIN OUT!');
  return 'spun';
}

export function updatePickups(game, dt, rng) {
  // Crates: respawn six seconds after being taken.
  for (const crate of game.crates) {
    if (crate.taken > 0) crate.taken = Math.max(0, crate.taken - dt);
  }
  for (const kart of game.karts) {
    if (kart.item || kart.finished || game.state !== 'racing') continue;
    for (const crate of game.crates) {
      if (crate.taken > 0) continue;
      const dx = crate.x - kart.x, dy = crate.y - kart.y;
      if (dx * dx + dy * dy < 46 * 46) {
        crate.taken = 6;
        kart.item = drawItemForPosition(kart.position, rng);
        game.burst(crate.x, crate.y, '#ffe9a8', 12, 130);
        if (kart.isPlayer) {
          game.audio.itemJingle();
          game.flashMessage(ITEM_INFO[kart.item].label + ' — SPACE TO USE');
        }
        break;
      }
    }
  }

  // Boost pads: a short, free shove along the kart's heading.
  for (const kart of game.karts) {
    if (kart.spinTimer > 0) continue;
    for (const pad of game.pads) {
      const dx = pad.x - kart.x, dy = pad.y - kart.y;
      if (dx * dx + dy * dy < 52 * 52 && kart.boostTimer < 0.35) {
        kart.boostTimer = 0.85;
        kart.boostKind = 'pad';
        if (kart.isPlayer) game.audio.boostWhoosh();
      }
    }
  }

  // Coconut shells fly ahead, curving gently toward the nearest kart in
  // front of them, and break on first contact (or after 4 seconds).
  game.shells = game.shells.filter((shell) => {
    shell.age += dt;
    let target = null, bestGap = Infinity;
    for (const kart of game.karts) {
      if (kart === shell.owner && shell.age < 0.6) continue;
      const dx = kart.x - shell.x, dy = kart.y - shell.y;
      const dist = Math.hypot(dx, dy);
      const ahead = dx * Math.cos(shell.angle) + dy * Math.sin(shell.angle);
      if (ahead > 0 && dist < 460 && dist < bestGap) {
        bestGap = dist; target = kart;
      }
    }
    if (target) {
      const want = Math.atan2(target.y - shell.y, target.x - shell.x);
      let diff = want - shell.angle;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      shell.angle += Math.max(-1.9 * dt, Math.min(1.9 * dt, diff));
    }
    shell.x += Math.cos(shell.angle) * shell.speed * dt;
    shell.y += Math.sin(shell.angle) * shell.speed * dt;
    if (shell.age > 4) return false;
    for (const kart of game.karts) {
      if (kart === shell.owner && shell.age < 0.6) continue;
      const dx = kart.x - shell.x, dy = kart.y - shell.y;
      if (dx * dx + dy * dy < 38 * 38) {
        applyHit(game, kart, 'COCONUT SHELL');
        return false;
      }
    }
    return true;
  });

  // Banana peels wait where they were dropped (brief grace for the owner).
  game.bananas = game.bananas.filter((peel) => {
    peel.age += dt;
    if (peel.age > 45) return false;
    for (const kart of game.karts) {
      if (kart === peel.owner && peel.age < 1.2) continue;
      const dx = kart.x - peel.x, dy = kart.y - peel.y;
      if (dx * dx + dy * dy < 34 * 34) {
        const result = applyHit(game, kart, 'BANANA PEEL');
        return result === 'ignored';
      }
    }
    return true;
  });
}
