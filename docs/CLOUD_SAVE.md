# Cloud save (Baniantree account)

Hill Ride saves progress in the shared **Baniantree account**, like 2048 Universe, BOOST and
games.baniantreee.com. No Cloud Functions and no Hill Ride rules are involved: the shared Firebase
project `gopinath-apps` is on the free Spark plan, and the account document stays inside the
shared `BANIANTREE ACCOUNT` rules block (tgopinath/baniantree-games, `firebase/bt.rules`).

## Where it lives

- Firestore `bt_players/{uid}`, field `games['hill-ride']`: `save` (the progress blob, a JSON string,
  at most 8 KB), `best` (longest run), `plays` (runs), `updatedAt` (ms).
- Every write keeps the rest of the document (other games, `xp`, `coins`, `got`, `seen`, `name`)
  because the rules want the whole profile on each write. `updatedAt` is the server time.
- The blob format is in `apps/web/src/game/save.ts`. Inside games.baniantreee.com the site keeps the
  same blob through the SDK (`baniantree.ts`), so the two stay compatible.

## Players

- Everyone starts as a **guest** (anonymous sign-in). It is the same Firebase app and player id as
  online races (`apps/web/src/game/fb.ts`), so the race rating belongs to the same player.
- **Continue with Google** links the guest: the id stays, nothing moves. If that Google account
  already exists, the game switches to it and merges this device's progress in. Android app: uses the
  shared native sign-in plugin (`BaniantreeSignIn`) when the wrapper has it, else the web popup.
- Sign out (Google only): a new guest starts; the device keeps its progress.

## Sync (offline-first)

The profile in `localStorage` is the working copy; the game never waits for the network. A moment after
each change, `account.ts` runs one transaction: read the account copy, merge it into the device, write the
merged copy. Failures (offline, timeouts) retry with backoff (2 s doubling to 5 min) and again as soon as the
browser is back online. The Account sheet shows the status (synced / syncing / offline) and has Sync now.

Merge rules (`mergeBlob` in `save.ts`, idempotent):

| Data | Rule |
| --- | --- |
| XP, runs, distance, flips, race wins, missions done, claimed goal steps | max |
| Best distance per world, upgrade level per part | max |
| Owned vehicles, worlds, cosmetics | union |
| Name, paint jobs, selected vehicle and world | last writer wins (`prefsAt`) |
| Coins, gems | per-device ledger of earned/spent, max per device, balance = sum (a purchase is never undone by another device's older balance) |
| Daily streak, today's missions | later day wins; same day merges |

A save from before accounts gets its ledger on load and goes into the account on the first sync (migration).
A blob without a ledger (older games-site saves) merges coins and gems by max, as before.

## Economy is client-side

The economy is now client-side, like the other Baniantree games: the device applies purchases and rewards and
nothing is checked by a server. The earlier server-checked design (11 Cloud Functions in `apps/server/api`,
`firebase/firestore.rules`, `tests/cloud.e2e.mjs`) was never deployed and the client no longer calls it. The
code stays in the repo, unused, in case the project moves to the Blaze plan
(`npm run emulators:legacy-server`, `npm run test:legacy-server`).

## Tests

- `npm test`: merge, ledger, migration, the 8 KB limit, the shared-document write, backoff (`save.test.ts`).
- `npm run test:e2e:account`: fetches the real BANIANTREE ACCOUNT block (git-ignored copy), splices it into
  the emulator rules with the HILL RIDE block, then runs `apps/web/e2e/account.e2e.mjs` (guest migration,
  rules refuse bad writes, Google link, offline purchase that syncs when back online, switch to an existing
  Google account with other games' data kept, a new device restoring progress) and the online races e2e.

## Before Google sign-in works live

`ridge-rush-seven.vercel.app` must be in Firebase Auth → Settings → Authorized domains of `gopinath-apps`
(it is not on the list yet). Guest saves work without it; until then the Google button says sign-in isn't
switched on for this site.
