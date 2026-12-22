# 🌶 Sambal Circuit GP

[![make.fun bounty](https://make.fun/badge/best-kart-racer-game-20261222-1600.svg)](https://make.fun/c/best-kart-racer-game-20261222-1600)
[![rank](https://make.fun/badge/best-kart-racer-game-20261222-1600/Hellboys87/sambal-circuit-gp-20261222/rank.svg)](https://github.com/Hellboys87/sambal-circuit-gp-20261222)
[![reward](https://make.fun/badge/best-kart-racer-game-20261222-1600/Hellboys87/sambal-circuit-gp-20261222/reward.svg)](https://make.fun/c/best-kart-racer-game-20261222-1600)

An original Indonesian-inspired kart racer for the browser. Eight karts —
you plus seven rivals with names, colours and driving personalities —
race three laps around a sunset circuit of batik kerbs, warung stalls,
rice terraces and a volcano infield. Grab item crates, drift for
mini-boosts, dodge banana peels, and gamble on the dirt shortcut through
the coffee grove. First across the checkered line takes the podium.

## How to play

- **WASD / arrow keys** — drive and steer
- **Shift** (while steering at speed) — drift; release for a mini-boost
- **Space / E** — use the held item (or click the item slot)
- **Mouse** — click HUD buttons; hold on the track to steer toward the
  pointer with auto-throttle
- **P** pause · **R** restart · **M** mute · **Enter** race again

Items, drawn by race position so trailing karts get comeback tools:

- 🌶 **Chili Boost** — two seconds of flame-trailing top speed
- 🥥 **Coconut Shell** — fires ahead, curves toward the nearest rival,
  spins them exactly once
- 🍌 **Banana Peel** — dropped behind you for whoever follows
- 🫧 **Shield** — a bubble that absorbs one hit

Off-track grass and sand bog you down; orange chevron pads boost you;
the signed coffee-grove shortcut is narrow dirt but genuinely faster.

## Run it

Static files, no build step, no network. Serve the `game/` folder with
any static server and open it in desktop Chrome:

```sh
cd game && python3 -m http.server 8080
# then open http://localhost:8080
```

Screenshot staging for the entry images: `?shot=grid|race|boost|finish`
arranges a real, deterministic game state (grid, mid-race pack, shortcut
boost, podium finish) and freezes it.

## Layout

- `game/index.html` — page shell and canvas
- `game/src/track-circuit.js` — spline circuit, progress, shortcut, grid
- `game/src/kart-physics.js` — grip/drift/boost/spin driving model
- `game/src/ai-racers.js` — rival drivers, rubber-banding, item use
- `game/src/items-pickups.js` — crates, chili, shell, peel, shield
- `game/src/render-world.js` — pre-rendered scenery, karts, gantry
- `game/src/render-hud.js` — lap/position, minimap, item slot, results
- `game/src/audio-synth.js` — WebAudio engine hum and jingles (no assets)
- `game/src/input-controls.js` — keyboard, mouse steer-assist, buttons
- `game/src/shots-staging.js` — deterministic screenshot states
- `game/src/main.js` — race orchestration and game loop
- `main.ts` + `vendor/makefun-game.ts` — make.fun hand-in / dossier
- `screenshots/` — four real renders of the game (cover first)

make.fun referral: 9xcq3bkm

MIT licensed — see `LICENSE`.
