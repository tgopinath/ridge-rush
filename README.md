# Hill Ride

*Every hill has a new challenge.*

A 2D physics hill-climb driving game for web (and later Android). Drive an off-road jeep over endless seeded hills, keep the tank topped up, grab coins and gems, fire the nitro, and don't land on your head.

> **Name note:** the brief called the game "Hill Climb Racing Evolution". That's the name of an existing commercial game series, so this project uses its own name, art and branding. The genre and mechanics are fair game; the name isn't.

## Status

Phases 1–4 are playable in the browser: physics driving, pickups and HUD, original art, an animated driver, sound and music, plus a garage with 15 vehicles, upgrades, customisation and 4 worlds, and accounts with server-checked cloud saves, XP, daily rewards and missions (Firebase, tested on the emulators). See [DEVELOPMENT_STATUS.md](DEVELOPMENT_STATUS.md) for exactly what works and what doesn't exist yet.

## Events and custom tracks

- **Daily challenge**: one course a day for everyone (world, seed, rule and goal worked out from the date, offline), with a streak.
- **Weekly event**: a themed course for the week (Ramp Week, Moon Hop, Bumpy Roads, Fuel Crisis, Mountain Pass) with bronze, silver and gold distances.
- **Track builder**: pick a world and set rolling, hills, bumps, climbs, jumps and craters; share it as a short code or `?track=` link.
- Event runs keep their own bests (on this device) and don't bank coins, XP or world bests, so custom tracks can't be farmed. Inside games.baniantreee.com they award trophies.
- Not built: online PvP, global leaderboards, racing teams. They need a server with anti-cheat that doesn't exist yet.

## Run it

```bash
npm --prefix apps/web install
npm run dev          # http://localhost:5310
npm run build        # type-check + production build → apps/web/dist
```

Cloud saves locally (Firebase Emulator Suite, needs Java 21; see DEPLOYMENT_GUIDE.md):

```bash
npm install && npm --prefix apps/server/api install
npm run emulators    # terminal 1
npm run dev:cloud    # terminal 2 → http://localhost:5310 wired to the emulators
npm run test:cloud   # 16 end-to-end backend checks
```

Controls

| Action | Keyboard | Touch |
| --- | --- | --- |
| Gas (in the air: tip nose up) | → / D / ↑ / W | green pedal, bottom-right |
| Brake / reverse (in the air: tip nose down) | ← / A / ↓ / S | red pedal, bottom-left |
| Nitro | Space / Shift / N | blue N₂O button |
| Pause | P / Esc / Android back | pause button, top-right |
| Restart | R | Restart / Retry |

Dev-only URL flags: `?debug` draws Matter.js collision shapes; `?nopause` stops auto-pause when the tab is hidden; `?lineup` (optionally `&world=snow`) parks all 15 vehicles side by side. In the dev console, `__runVeh(['bus','tank'], 'snow', 30)` runs scripted drive tests.

## Stack

- **Phaser 3.90 + Matter.js** for rendering and physics, **TypeScript**, **Vite**.
- **React 19** runs the menus (Home, Garage, Worlds) in `src/shell/`. The in-race HUD is plain DOM over the canvas. Neither one runs inside the game loop: Phaser draws the art, and the menus show it as preview images.
- Physics runs at a fixed 60 Hz with an accumulator, so 120 Hz screens don't run the game at double speed.

## Layout

```
apps/web/            Vite app (game + HUD)
  src/game/          Phaser scenes, terrain, vehicle, driver, pickups, audio, settings, input, textures
  src/ui/            DOM HUD, pause and game-over screens
  src/shell/         React menus: Home, Garage, Worlds
  src/dev/           dev-only drive test bot
apps/server/         (empty) api / multiplayer / matchmaking / validation — Phase 5–6
apps/android/        (empty) Capacitor shell — Phase 8
shared/              types, constants and configs (vehicles, upgrades, cosmetics, worlds) used by client and later server
assets/audio/sfx/    CC0 sound clips (see ASSET_CREDITS.md)
firebase/ tests/ docs/
```
