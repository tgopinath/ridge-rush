# Hill Ride

*Every hill has a new challenge.*

A 2D physics hill-climb driving game for web (and later Android). Drive an off-road jeep over endless seeded hills, keep the tank topped up, grab coins and gems, fire the nitro, and don't land on your head.

> **Name note:** the brief called the game "Hill Climb Racing Evolution". That's the name of an existing commercial game series, so this project uses its own name, art and branding. The genre and mechanics are fair game; the name isn't.

## Status

Phases 1–4 are playable in the browser: physics driving, pickups and HUD, original art, an animated driver, sound and music, plus a garage with 27 vehicles, upgrades, customisation and 4 worlds, and accounts with server-checked cloud saves, XP, daily rewards and missions (Firebase, tested on the emulators). See [DEVELOPMENT_STATUS.md](DEVELOPMENT_STATUS.md) for exactly what works and what doesn't exist yet.

## Events and custom tracks

- **Daily challenge**: one course a day for everyone (world, seed, rule and goal worked out from the date, offline), with a streak.
- **Weekly event**: a themed course for the week (Ramp Week, Moon Hop, Bumpy Roads, Glass Axles, Mountain Pass) with bronze, silver and gold distances.
- **Track editor** (Home → Draw your own course): drag control points to shape the ground (tap to add, drag to move, select + Delete to remove) with adjustable smoothing; pick a theme; tap the palette to place bronze/silver/gold coin rows, gems, rocks, ramps, bumps, checkpoints and the finish. Undo/redo, pinch or +/− to zoom, drag empty space to pan. **Test** drives it straight away and the pencil button (or Pause → Back to editor) returns with the undo history intact. Tracks save on the device as you go; the menu lists, opens, copies and deletes them.
- **Track check**: walls steeper than the starting jeep can climb, a missing or misplaced finish and items past the finish are flagged on the canvas and in the check list (limits calibrated with the dev test bot, see `DEFAULT_VEHICLE` in `apps/web/src/game/customTrack.ts`).
- **Share codes**: drawn tracks share as `HR2-…` codes or `?track=` links; the menu can also generate hills from the old sliders. Old slider codes (`1.48213.574310`) still load and drive exactly as before, and can be turned into an editable 1 km copy. Checkpoints respawn you there after a crash; crossing the finish ends the run with a time.
- Event runs keep their own bests (on this device) and don't bank coins, XP or world bests, so custom tracks can't be farmed. Inside games.baniantreee.com they award trophies.
- **Global ranks** (Ranks tab, `apps/web/src/game/leaderboard.ts`, `apps/web/src/shell/Ranks.tsx`): the shared Baniantree boards `hill-green-hills`, `hill-desert`, `hill-snow`, `hill-moon` (farthest run per world: today, this week, all time), `hill-daily` (today's daily course) and `hill-weekly` (this week's event), in metres, capped at 100 km. Boards are defined in the games site's `src/data/boards.json`. Custom tracks and editor test drives never post. Inside the games site scores go to the player's Baniantree account; on this site to a guest for the browser; offline the tab shows the device's best.
- **Worlds** (`shared/configs/worlds.ts`): 16, ordered by difficulty 1–10. Each asks for a minimum vehicle power (`shared/configs/power.ts`); events, tracks and races don't.
- **Languages** (`apps/web/src/i18n.ts`, `locales.ts`): 12, switched with the 🌐 button. Teams, the account sheet, the track editor and vehicle names are still English only.
- **Live races** (Race tab, `apps/web/src/game/pvp/live.ts`): up to four players at once, by room code or quick match, with a points ranking. Shown only when the Realtime Database rules are deployed (see [docs/ONLINE_RACES.md](docs/ONLINE_RACES.md)).
- **Online races** (Race tab, `apps/web/src/game/pvp/`): every world run is recorded as a compact ghost; a global top-50 run becomes your ghost on that course. *Find a rival* picks a real player's ghost near your level and you race it head to head to the 1,000 m flag with a live gap on the HUD; rated races move an Elo race rating. *Challenge a friend* shares a link to your ghost. No game server: Firestore in `gopinath-apps` (`hr_*` collections) with rules that check every rating change (see [docs/ONLINE_RACES.md](docs/ONLINE_RACES.md) for the data layout, the rules and their limits).
- **Racing teams** (Race tab → Team): up to 20 drivers, open or join by code, a team page, and a weekly team board (sum of each member's best 3 rated races). No chat. Team and race names are kid-safe (generated, or typed and checked against a block list).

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

Unit tests (track share codes, track validation, leaderboards, damage, ghosts, matchmaking, rating math, names): `npm test`. Online races: `npm run test:rules` (Firestore rules on the emulator) and `npm run test:e2e` (two players in Chrome against the emulators).

Controls

| Action | Keyboard | Touch |
| --- | --- | --- |
| Gas (in the air: tip nose up) | → / D / ↑ / W | green pedal, bottom-right |
| Brake / reverse (in the air: tip nose down) | ← / A / ↓ / S | red pedal, bottom-left |
| Nitro | Space / Shift / N | blue N₂O button |
| Pause | P / Esc / Android back | pause button, top-right |
| Restart | R | Restart / Retry |

Dev-only URL flags: `?debug` draws Matter.js collision shapes; `?nopause` stops auto-pause when the tab is hidden; `?lineup` (optionally `&world=snow`) parks all 27 vehicles side by side. In the dev console, `__runVeh(['bus','tank'], 'snow', 30)` runs scripted drive tests.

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
