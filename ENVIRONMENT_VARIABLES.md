# Environment variables

The web app needs **no variables**. Progress is saved on the device and in the player's Baniantree
account (Firebase project `gopinath-apps`; its public web config is built into `apps/web/src/game/fb.ts`).
See docs/CLOUD_SAVE.md.

Optional (web app, `apps/web/.env.local` or a Vite mode file):

| Variable | What it does |
| --- | --- |
| `VITE_PVP_EMULATOR` | `127.0.0.1` = use the local Emulator Suite from `firebase.pvp.json` for the account save and online races (honoured on localhost only). `apps/web/.env.pvp` sets it, with the ports below. |
| `VITE_PVP_AUTH_PORT`, `VITE_PVP_FS_PORT`, `VITE_PVP_DB_PORT` | Emulator ports (default 9477, 8477, 9478). |
| `VITE_PVP_OFF` | `true` = build without online races. |

The `VITE_FIREBASE_*` variables of the old Cloud Functions backend are no longer read by the game
(the server code in `apps/server/api` is kept but unused).
