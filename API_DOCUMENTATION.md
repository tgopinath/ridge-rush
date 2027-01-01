# API documentation

> **Not used by the game** since 2027-01-01: the cloud save moved to the shared Baniantree account (docs/CLOUD_SAVE.md). This page documents the legacy server code in `apps/server/api`.

The backend is **Firebase**: Auth (email/password + anonymous guest), Cloud Firestore (read-only for clients) and Cloud Functions callables (`apps/server/api/src/index.ts`). All functions need a signed-in user, run their changes in a Firestore transaction, and throw `failed-precondition` with a readable message when a request isn't allowed.

## Callable functions

| Function | Input | Returns | Server checks |
| --- | --- | --- | --- |
| `ensureProfile` | — | `{ created }` | Creates the 5 player docs on first call (idempotent); rolls missions over at UTC midnight |
| `importLocal` | `{ coins, gems, best, vehicles, worlds, upgrades }` | `{ full, coins, gems, vehicles, worlds }` | Once per account; total value capped at 60,000 coins (otherwise only coins up to the cap, nothing else); gems ≤ 50; bests ≤ 20,000 m |
| `setPrefs` | `{ name?, selectedVehicle?, selectedWorld? }` | `{ ok }` | Name cleaned to letters/numbers/space, ≤ 16; can only select owned items |
| `buyVehicle` | `{ id }` | `{ ok }` | Not owned yet; enough coins |
| `buyUpgrade` | `{ vehicleId, kind }` | `{ ok }` | Vehicle owned; level < 50; price from `shared/configs/upgrades.ts` |
| `equipCosmetic` | `{ vehicleId, slot, itemId }` | `{ ok }` | Vehicle owned; buys with coins/gems the first time |
| `buyWorld` | `{ id }` | `{ ok }` | Not owned; enough coins |
| `startRun` | `{ vehicleId, worldId }` | `{ runId }` | Vehicle and world owned; stores the server start time |
| `finishRun` | `{ runId, distance, coins, gems, flips, airTime }` | `{ accepted, reason?, xp, levelUp, best, newRecord, completed[] }` | Run belongs to caller and is still open (only once); `checkRun()` plausibility vs server-measured time; rejected runs grant nothing |
| `claimDaily` | — | `{ coins, gems, streak }` | Once per UTC day; streak resets after a missed day |
| `claimMission` | `{ index }` | `{ coins, xp, levelUp }` | Today's mission, finished, not yet claimed |

## Firestore data (one doc per player, keyed by uid)

| Collection | Contents | Client access |
| --- | --- | --- |
| `users/{uid}` | name, level, xp, coins, gems, selectedVehicle, selectedWorld, importedLocal | read own |
| `playerStats/{uid}` | runs, totalDistance, best per world, flips, airTime | read own |
| `playerVehicles/{uid}` | owned, upgrades, custom, cosmetics | read own |
| `playerWorlds/{uid}` | owned | read own |
| `missions/{uid}` | day, list, progress, claimed, daily streak | read own |
| `raceResults/{runId}` | uid, vehicle, world, status (started/finished/rejected), times, result, reason | read own |
| `gameEvents/{id}` | audit log of every purchase, reward, import and rejected run | none |

No client can write any document (`firebase/firestore.rules`). `friends`, `leaderboards` and `achievements` arrive with Phases 6–7.

## Anti-cheat: what is and isn't covered

- **Covered:** balances, ownership and prices live on the server; duplicate submits are refused; runs are checked against server-measured time (top average speed, air time ≤ time, flips vs air time, coins and gems per metre per world, including the distance-milestone bonus); malformed numbers are refused; another player's run can't be finished; everything is logged.
- **Not covered yet:** a client that reports *plausible* fake numbers (for example coins just under the cap) is accepted. Closing that gap means replaying recorded inputs on the server with a deterministic physics step, planned together with ghost racing (Phase 7).

## Shared rules

`shared/configs/progression.ts` holds XP per run, the level curve and level rewards, the daily reward table, mission generation and progress, and `checkRun`. The server is authoritative; the client uses the same functions in local mode.
