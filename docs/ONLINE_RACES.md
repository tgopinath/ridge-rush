# Online races and racing teams

Async PvP with no game server: you race a real player's recorded run (a ghost) on the same course, and teams add up their members' best races each week. Data lives in Firestore in the shared `gopinath-apps` project, in `hr_*` collections, guarded by the HILL RIDE rules block (`firebase/pvp/hr.rules`).

## How it plays

- **Ghosts.** Every normal world run is recorded (`apps/web/src/game/pvp/ghost.ts`). When it makes a global top 50 on its world board (`hill-<world>`, today, this week or all time, checked through the Baniantree SDK) the run is uploaded as your ghost on that course, if it beats the ghost you already have there. Race runs also replace your ghost when they're better.
- **Race tab → Race.** Pick a course you own, tap *Find a rival*: matchmaking (`pvp/match.ts`) looks for ghosts whose race score is close to your level (your own ghost, else your best distance there), widening the band until it finds one, and prefers similar ratings. You drive your own vehicle; the rival is a see-through vehicle with their nickname, and the HUD shows the live gap in metres (and seconds when you're behind) plus a progress bar to the 1,000 m flag.
- **Result.** Farther wins; if both reach 1,000 m, the faster time wins; a tie goes to the ghost. Passing the point where the rival's run ended wins at once. A rated race changes your rating (Elo, K = 32, start 1000, 100–3000) and gives race points (a win is 100, 50–200 depending on the rival's rating; a loss up to 49 for how close you got). Races never earn coins, XP or world bests.
- **Friendly races.** Rematches, challenge links and a second race against the same ghost version don't change ratings or points.
- **Challenge a friend.** *Share my ghost* sends `…/?race=<world>.<player id>` (also usable as a code in the Race tab).
- **Names.** Race nicknames come only from a word generator (`pvp/names.ts`, e.g. "SwiftYak42"); no flags, countries or photos. Team names come from the generator or are typed and checked against a block list (the same list is in the rules).
- **Race tab → Team.** Create a team (open, or join by code) or join one: up to 20 drivers, one team at a time. The team page shows members, each one's best three race points this week and the join code (members only). The owner can remove members and open/close the team; an owner who leaves hands it to the longest-standing member. The weekly team board ranks teams by the sum of their members' best three rated races (Monday 00:00 UTC weeks). No chat.

## Data layout (all in the default database of `gopinath-apps`)

| Path | What | Who writes |
| --- | --- | --- |
| `hr_ghosts/w-<world>/g/<uid>` | `{fmt, ver, name, r, world, veh, score, d, t, n, data, at}`: one ghost per player per course. `data` is the encoded recording (≤ 40,000 chars, ≤ 6,000 samples) | owner |
| `hr_ratings/<uid>` | `{r, games, wins, day, dayN, last, name, at}` | owner, only together with a race receipt |
| `hr_races/<uid>~<track>~<opp>~<ver>` | race receipt `{uid, n, track, opp, ver, myR, oppR, myD, myT, myS, gS, won, dr, pts, wk, at}`; create-only | owner |
| `hr_players/<uid>` | `{team, name, at}`: the player's team (read: owner only) | owner |
| `hr_teams/<tid>` | `{name, key, open, owner, count, lj, at}` | via join/leave batches |
| `hr_teams/<tid>/m/<uid>` | member `{name, at, wk, b (best 3 this week), s, last}` | the member (owner may delete) |
| `hr_teams/<tid>/priv/code` | `{code}`, readable by members only | team creator |
| `hr_teams/<tid>/joins/<uid>` | `{code}` sent when joining a closed team; unreadable | the joiner |
| `hr_teamnames/<key>` | `{tid}`: claims a normalised team name | team creator |
| `hr_teamcodes/<code>` | `{tid}`: get only, never listed | team creator |
| `hr_tweek/<week>/t/<tid>` | weekly team board `{name, s, lu, lr, at}` | members, via race/leave batches |

Queries are single-field (`score` range in one course, `open == true`, `s` order in one week), so no composite indexes are needed.

**Ghost format v1** (`pvp/ghost.ts`): 10 samples a second of the chassis position (whole pixels from the start line) and angle (1/4096 turn), plus the pedals (gas, brake, nitro bits); zig-zag varint deltas, deflated with `CompressionStream` when the browser has it, base64url, prefixed `D` (deflated) or `R` (raw). About 1–2 KB for a 1 km run. **Playback is pose playback, not re-simulation:** Matter.js only repeats itself bit for bit on the same JS engine, and a ghost recorded in Chrome on Android must replay in Safari on iOS, where `Math.sin`/`cos` may round differently and the run would drift within seconds. Inputs are stored anyway (brake/nitro display, future checks).

## What the rules enforce (and what they can't)

Rules alone, no Cloud Functions:

- Only the owner writes their ghost, rating, player doc and their own membership; nobody else can, signed-out users can't write anything.
- Ghosts: allowed course, fields and types only, size caps (40,000 chars, 10–6,000 samples), the run must be physically possible (≤ 60 m/s average) and its score must match its distance/time, the rating on it must be the owner's real rating, the version goes up by one, at most one upload a minute.
- Ratings can't be edited directly (only the nickname). A rating change must come in the same commit as a new race receipt, and the receipt must: use the rival ghost's current version, rating and score, the player's current rating and race count, a physically possible own run whose score matches, `won` = own score > ghost score, the exact Elo change (floor/ceil of the formula), the exact race points and the current week. One rated race per rival ghost version, rated races at least 20 s apart, at most 40 a UTC day, ratings clamped to 100–3000. Receipts can't be changed or deleted.
- Teams: names unique after normalising and clean (block list); creating a team must create its first member, code and the creator's pointer together; joining adds exactly yourself, raises the count by exactly one, never past 20, needs the right code for a closed team; one team at a time; leaving or being removed (owner only) lowers the count by one and takes that member's points off this week's board; an owner who leaves must hand over to an existing member; only the owner opens/closes; names, owners and counts can't be edited otherwise; join codes are readable by members only and can't be listed.
- Team points: a member's best-three list can only change with a race receipt created in the same commit, must equal the old list with the new points inserted, and the weekly board total must change by exactly the member's change.

**Limits, without a server:** the client still reports its own run. A cheater can claim a better (but physically possible, ≤ 60 m/s) distance or time than they drove, and so win races they lost. Damage is bounded: +16 to +32 rating per race against equal or stronger rivals, at most 40 rated races a day, one per rival ghost version, 20 s apart, and the ghost they upload must also be plausible. Colluding accounts (alt accounts uploading weak ghosts to farm) are slowed by the same caps but not stopped. Fixing this properly needs a Cloud Function that replays or plausibility-checks the uploaded inputs/poses against the course (the data for that is already in the ghost). Also, the top-50 check before a ghost upload happens in the client (the SDK's guest/account id differs from the game's own anonymous id, so the rules can't cross-check `bt_scores`).

## Running it locally

```bash
npm install && npm --prefix apps/web install
npm test              # unit tests (ghost encode/decode + playback, matchmaking, rating math, names, rules merge)
npm run test:rules    # Firestore rules tests on the emulator (shared rules + this block; see scripts/splice-local.mjs)
npm run test:e2e      # two players in Chrome against the auth + Firestore emulators; SHOTS_DIR=… for screenshots
npm --prefix apps/web run dev:pvp   # play against the emulators (start them with: npx firebase emulators:start --config firebase.pvp.json --project demo-hill-ride)
```

Emulator ports (firebase.pvp.json): auth 9477, Firestore 8477. Java 21 is taken from `~/.local/jdk-21` if `JAVA_HOME` isn't set. The race code only talks to emulators on `localhost`/`127.0.0.1` builds with `VITE_PVP_EMULATOR` set (`apps/web/.env.pvp`); production builds use `gopinath-apps`. `VITE_PVP_OFF=true` builds without online races.

## Deploying (not done yet)

The rules for `gopinath-apps` are shared by many apps. Never deploy a single file by hand.

1. `npm run rules:merge` — reads the LIVE Firestore rules (Firebase CLI MCP, signed-in CLI), swaps in or adds only the HILL RIDE block before the shared `users`/catch-all rules, writes `firebase/pvp/firestore.rules` and `firebase/pvp/live-backup.rules`.
2. `npm run test:rules:merged` — runs the rules tests against that merged file.
3. `npm run deploy:rules` — refuses unless step 1 ran in the last 30 minutes and the merged file equals the live one outside the HILL RIDE block; then deploys Firestore rules only.
4. Deploy the web app (push to `main` auto-deploys Vercel). The Android app is a shell around the live site, so it needs no rebuild.
5. Anonymous sign-in is already used by the Baniantree SDK on `gopinath-apps`; nothing to enable.


## Live races

Up to four players on the road at once (`apps/web/src/game/pvp/live.ts`, `shell/Live.tsx`), in the Realtime Database of `gopinath-apps` under `hillRide`:

- `rooms/<code>`: host, world, players in slots `s0`–`s3`, `go` (start, server time), `live/<slot>` (pose, 8 a second), `fin/<slot>` (metres and ms), `win`, `next` (rematch room). Rooms can't be listed; a device removes the ones it opened after an hour.
- `open/<code>`: public rooms waiting for a player. Quick match joins one, or opens one and keeps looking.
- `rank/<uid>`: 25 points for a win, 5 for a race. The rules check each step against the room.

Every phone runs its own physics, so the rules can check that a result is possible (speed, time since the start, once only) but not that it was driven honestly.

If the server refuses to read `open` (rules not deployed) or there is no internet, the Live tab and the Live board are hidden. World boards the games site doesn't have yet are hidden the same way.

Rules: `firebase/pvp/live.block.json` is the source; `live.rules.json` wraps it for the emulator (keep them the same). `npm run test:rules` and `npm run test:e2e:live` test on emulators (firebase-tools 15 and Java 21). `npm run live:rules` shows the merge with the live file; add `-- --deploy` to publish.
