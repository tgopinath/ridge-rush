# Development status

_Last updated: 2026-12-02 (Phase 5)_

## Phase 1 — playable physics jeep ✅

| Feature | State | Where |
| --- | --- | --- |
| Compound chassis (body + low ballast + roll-cage block + head sensor) | Done | `apps/web/src/game/vehicle.ts` |
| Two independently rotating wheels, each on two damped springs (suspension) | Done | `vehicle.ts` |
| Engine torque, braking, reverse, friction-based traction | Done | `Jeep.drive` |
| Air control (gas = nose up, brake = nose down), throttle reaction torque | Done | `Jeep.drive` |
| Seeded, endless terrain: rolling hills, steeper climbs, bumps, jump lips; difficulty ramps over ~2 km | Done | `terrainHeight.ts` |
| Terrain chunks built/destroyed around the camera (static Matter segments + drawing + decorations) | Done | `terrain.ts` |
| Smooth camera with look-ahead and speed zoom-out | Done | `GameScene.updateCamera` |
| Keyboard + multitouch pedals | Done | `input.ts`, `ui/hud.ts` |
| Fixed-timestep physics (60 Hz) | Done | `GameScene.update` |

## Phase 2 — collectibles, HUD, flow ✅

| Feature | State |
| --- | --- |
| Bronze / silver / gold coins in trails (rarer, richer coins further out) | Done |
| Gems (rare) | Done |
| Fuel cans at growing intervals; fuel burns at idle and faster on throttle/nitro; low-fuel warning | Done |
| Nitro meter: fills from air time, flips and coins; drains while boosting; force along the chassis; exhaust flames | Done |
| Flip detection (front/back) and air-time bonuses | Done |
| Crash detection (driver's head touches the ground) → "Driver down" | Done |
| Out-of-fuel stall → "Out of fuel" | Done |
| HUD: fuel bar, coins, gems, distance + best, pause, brake, gas, nitro, RPM gauge, boost gauge, speed | Done — every value reads live game state |
| Pause (button, P/Esc, tab hidden, Android back), resume, restart | Done |
| Game over: distance, coins, gems, flips, air time, best, new-record badge, retry, share | Done |
| Best distance and lifetime coin/gem totals saved in localStorage | Done (cloud saves are Phase 5) |
| Phone layout: safe areas, 44px+ targets, no zoom, landscape-first, portrait works with a hint | Done |

### Verified (2026-12-02)

- `tsc --noEmit` and `vite build` pass.
- Automated drive tests in the browser (scripted controls, stepped at 60 Hz): jeep drives 1,000+ m, collects coins and fuel, stalls and ends on an empty tank; a forced roll-over ends with "Driver down"; restart rebuilds the run cleanly.
- Screens checked at 1024×768, 812×375 (phone landscape) and 375×812 (phone portrait).

### Known issues / not yet checked

- **Not tested on a real Android device or by a human player yet.** Physics feel (grip, suspension softness, air control) needs a hands-on tuning pass.
- Holding full gas up the steepest climbs can stand the jeep on its tail; that's intended difficulty for the starter jeep but may need softening.
- Coin economy is untuned (values make sense once upgrades exist in Phase 4).
- The JS bundle is ~1.25 MB (Phaser). Code-splitting is a Phase 8 task.

## Phase 3 — art, driver animation, particles, audio ✅ (needs a listening/feel pass)

| Feature | State | Where |
| --- | --- | --- |
| Redrawn jeep: shading, seat, bonnet scoop, stripe, bull bar, light glow, mud; new lugged wheel | Done | `textures.ts` |
| Driver rig: torso, arm on the steering wheel, head with 5 expressions (calm, gritted teeth uphill/boost, "whoa" in the air, happy on pickups/flips, dizzy on crash) | Done | `driver.ts` |
| Driver animation: lean on throttle/brake, breathing, idle glances, arm up when airborne, squash on landing, head lag, dizzy stars, cheer + wave on a new record | Done | `driver.ts` |
| Terrain: soil strata, stones, two-tone grass lip, grass tufts, wind-swayed trees/bushes/flowers | Done | `terrain.ts` |
| Sky: sun with glowing halo, bird flocks, clouds | Done | `BackgroundScene` |
| Particles: skid marks + skid dust, chassis-scrape sparks, crash smoke, gem ring flash, nitro speed lines (plus Phase 2's dust, exhaust, flames, sparkles) | Done | `GameScene` |
| Audio, synthesised: RPM-driven engine with throttle, skid, nitro, wind that rises with speed, birdsong, coin/gem/fuel, jump, low fuel, flip/record/game-over jingles, "drive" and "menu" music | Done | `audio.ts` |
| Audio, CC0 clips (OpenGameArt): crash, landings, clank, spring, UI click — each with a synth fallback | Done | `assets/audio/sfx` |
| Settings: music and effects volume + on/off, graphics Low/Medium/High (resolution cap, particle amount, plant density, sway, skid marks), saved locally | Done | `ui/hud.ts`, `settings.ts` |
| Audio unlocks on the first touch/key; pause switches to menu music and silences the engine; hidden tab suspends audio | Done | `main.ts` |

### Verified (2026-12-02)

- Type-check and production build pass; all 7 OGG clips decode in the WebKit test browser.
- 25 s and 75 s scripted runs: no errors; skid detection, jump, landing, pickups and all expressions except dizzy fire. A forced roll-over shows sparks, dizzy face and stars.
- Settings screen checked at 812×375; toggles and quality save and apply.

### Not verified

- **Nobody has listened to the audio yet.** Sound only plays after a real gesture, and the clips were chosen by file name, so engine tone, mix levels and clip choices need a listening pass.
- The new-record cheer is wired up but wasn't triggered in a test run.
- Graphics resolution changes apply on the next launch, not live.

## Phase 4 — garage, upgrades, vehicles, worlds ✅

| Feature | State | Where |
| --- | --- | --- |
| React menu shell (Home, Garage, Worlds) beside the Phaser game; left rail on landscape, bottom tabs on portrait phones | Done | `src/shell/` |
| Home: editable driver name, wallet, animated featured vehicle (real art, spinning wheels), selected world, PLAY, next-vehicle goal | Done | `Home.tsx` |
| 27 vehicles with their own physics and original art: jeep, monster truck, sports car, dirt bike, tractor, bus, tank (animated tracks), buggy, pickup, snowmobile (track + ski), rally car, fire truck, military, supercar, hover car (real thruster physics, no wheels), scooter, milk van, taxi, kulfi van, painted lorry, ambulance, digger, hot rod, dragster, moon rover, rocket car, Mountain King | Done | `shared/configs/vehicles.ts`, `vehicleArt.ts`, `vehicle.ts` |
| Upgrades: engine, suspension, tyres, fuel tank, turbo, 4WD, stability; 50 levels each (smaller steps after 10); price, level pips, next-level preview on the stat bars, upgrade animation | Done | `shared/configs/upgrades.ts`, `Garage.tsx` |
| Customisation: 14 paints, 5 skins, 5 stickers, 4 rims, 3 tyres, 5 helmets, 5 jackets; bought once and equipped per vehicle; cosmetic only | Done | `shared/configs/cosmetics.ts` |
| 4 worlds: Green Hills, Desert Dunes (sand grip 78%, bigger dunes), Snow Mountains (ice grip 42%, snowfall), Moon Mission (gravity 37%, craters, stars, Earth in the sky); unlock prices, best distance, progress to 3,000 m, coin multipliers | Done | `shared/configs/worlds.ts`, `Worlds.tsx` |
| Profile: wallet, ownership, upgrades, cosmetics, bests; Phase 1–3 save migrated | Done (local only) | `src/game/profile.ts` |
| Race flow: Play → race with the selected vehicle and world → game over banks coins → Retry / Garage; pause has Quit to menu; Android back goes Home from menus | Done | `main.tsx`, `ui/hud.ts` |

### Physics fixes found while testing Phase 4

- Engine push now ignores wheel size. Torque used to be applied as wheel spin, so small wheels (snowmobile) had almost no push and big wheels (monster truck) far too much.
- Surface grip works. Matter.js takes the lower of two friction values, so ice was the same for every tyre. Grip is now tyre traction × surface, with lower static friction, so ice, sand and tyre upgrades really change grip.
- Jump ramps are smooth humps now. The old sharp peak plus cliff beached long or low vehicles on their bellies.
- New rule: lying on the roof for 2 seconds counts as "Driver down" (tall cabs can keep the head sensor off the ground).
- The hover car's spring damping had the wrong sign and made it bounce higher and higher. It now hovers at about 29 px with a self-levelling gyro.

### Verified (2026-12-02)

- Type-check and production build pass; dev-only test hooks are not in the production bundle.
- Scripted 30 s drives (dev helper `__runVeh`): all 15 vehicles on Green Hills (465–756 m, no errors); spot checks on Desert, Snow and Moon. On snow the snowmobile beats the jeep (870 m vs 778 m) and the sports car struggles, as intended.
- In the browser: bought a vehicle, an upgrade and 5 cosmetics, unlocked Desert, raced it with the customised truck, banked coins, returned to the Garage. All coin sums checked.
- Menus checked at 1024×768, 812×375 and 375×812.

### Known issues / not verified

- **Progress is local and can be edited in the browser.** Server-side checks on purchases and rewards come with Phase 5 (Firebase).
- The vehicles' balance comes from the bot runs, not human play; prices and upgrade costs are a first pass.
- The scripted bot lifts off the gas on steep slopes, so it under-reports heavy vehicles (with the gas held, the tank climbs the snow hill fine).
- The menu doesn't show Missions, Leaderboard or Friends yet (Phases 5–6), so it has no buttons that do nothing.
- Daily rewards and the weekly tournament from the Home spec are not on Home yet (Phases 5 and 7).
- 8 of the 12 planned worlds are still to come (Phase 7); the Worlds screen says so.

## Phase 5 — accounts, cloud saves, missions, progression ✅

> **Changed 2027-01-01:** the Cloud Functions backend below was never deployed (the shared project is on the Spark plan). Accounts and cloud saves now use the shared Baniantree account (guest + Google, `bt_players`), and the economy is client-side; see docs/CLOUD_SAVE.md. The rows below describe the unused server code.

| Feature | State | Where |
| --- | --- | --- |
| Accounts: email + password sign up / sign in, guest (anonymous) play, link a guest to an email, sign out | Done | `src/game/cloud.ts`, `src/shell/Account.tsx` |
| Cloud saves: 5 Firestore docs per player, mirrored live into the UI | Done | `src/game/profile.ts` |
| Server-authoritative economy: 11 Cloud Functions; clients can read but never write their data | Done | `apps/server/api/src/index.ts`, `firebase/firestore.rules` |
| Run validation: server-timed start/finish, plausibility checks, one submit per run, audit log | Done | `checkRun` in `shared/configs/progression.ts` |
| One-time, capped import of offline progress after signing in | Done | `importLocal` |
| XP and levels (curve + level-up coins, gems every 5th level), level badge, XP bar | Done | `progression.ts`, Home, Missions |
| Daily reward: 7-day streak calendar, resets after a missed day, UTC days | Done | Missions tab |
| Daily missions: 3 per day per player, scaled to level, using owned worlds and vehicles; progress from runs; claim for coins + XP | Done | Missions tab |
| Game over shows XP, the save state (device / account / rejected / offline), level-up and mission toasts | Done | `ui/hud.ts` |
| Local mode keeps working with no backend, with the same XP, missions and daily rewards | Done | `profile.ts` |

### Verified (2026-12-02)

- `npm run test:cloud`: 16 end-to-end checks against the Firebase emulators (Auth, Firestore, Functions) all pass: profile creation; rules block wallet, ownership, run and log writes and reads of other players; can't buy without coins; can't race unowned items; honest run rewarded; double submit refused; impossible distance, inflated coins and garbage numbers rejected with no reward; another player can't finish your run; purchase, upgrade, paid cosmetic and selection; daily reward once per day; unfinished mission can't be claimed; import is capped and one-time.
- In the browser against the emulators: created an account in the Account sheet, claimed the daily reward, drove a real-time 391 m run → "+500 coins · +57 XP · saved to your account", bought an upgrade through the server, signed out back to the local save.
- In the browser in local mode: Phase 4 save migrated, daily claim, run gave a level-up and completed missions.
- Web build passes; Firebase is a separate lazy chunk only loaded when configured.

### Not verified / known limits

- **Not deployed to a real Firebase project** (none exists yet; see DEPLOYMENT_GUIDE.md §3). Everything above ran on the emulators.
- Anti-cheat bounds fake results but can't prove a run is real (see API_DOCUMENTATION.md). A server replay of inputs is planned with ghost racing.
- A guest who signs out can't recover that guest account (the UI warns about this).
- No password reset or social sign-in yet.
- If you're offline when a race starts, that race isn't saved, and the game over screen says so. Runs aren't queued to submit later.

## Update — Hill Ride (2026-12-02)

- **Renamed to Hill Ride** (title, manifest, menus, share text). Save keys and the repo name are unchanged, so existing progress carries over.
- **New look:** dark glass panels, Barlow / Barlow Condensed type, one amber accent, thin bars, line icons instead of emoji. Layouts and controls stay the same.
- **Refuel with coins:** a Refuel button appears below 40% fuel (key F). It costs 150, then 300, 450… within one race (max 10), paid from the wallet and server-checked (`buyFuel`) when signed in. With an empty tank, the race waits a few extra seconds if you can afford fuel.
- **Longer runs pay more:** every 100 m pays a growing bonus (+10 at 100 m, +20 at 200 m, …, times the world's coin multiplier). The server's coin limit allows for it.
- Verified: cloud e2e is now 17/17 (adds refuel pricing and the open-race check); in the browser, milestones paid +10/+20/+30/+40 by 400 m and a refuel cost 150 with the next priced at 300; new styles checked on desktop and phone landscape.

## Update: ghat road, no fuel, real damage (2026-12-30)

This replaces the fuel, refuel and HUD entries above.

- **No fuel:** the tank, cans, low-fuel warning, refuel button and the server's `buyFuel` are gone. The saved upgrade key `fuel` is now shown as Reinforcement, so levels carry over.
- **Damage** (`apps/web/src/game/damage.ts`): engine, axle and tyres wear from overheating, hard landings, wheelspin and hitting rocks or potholes above about 35 km/h. Nothing repairs during a run, and wear grows up to 2x by 2 km.
- **Breakdown or death:** a blown engine, or a wheel lost at low speed, ends the run as a breakdown. A wheel lost above about 60 km/h, a very hard landing, a head hit or lying upside down kills the driver.
- **Look:** mountain ghat road (stone wall, painted kerbs, milestones, slogan boards), Ghat Rickshaw starter, poster skies, truck-art menus, road-sign controls and a vehicle condition board.
- Old leaderboard distances were set with the fuel rules.

## Not started

| Phase | Scope |
| --- | --- |
| 6 | Colyseus multiplayer, matchmaking, friends, leaderboards |
| 7 | Remaining 11 worlds + world physics (ice, moon gravity, sand, mud), tournaments, ghosts, achievements |
| 8 | Test suite, Android (Capacitor) packaging, production deploys, admin dashboard |
