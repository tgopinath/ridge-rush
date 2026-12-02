# Environment variables

The web app works with **no variables at all**: it runs in *local mode* and saves progress in the browser. Set the Firebase variables to turn on accounts and cloud saves.

Web app (`apps/web/.env.local`; copy `apps/web/.env.example`):

| Variable | Required for cloud | Where to find it |
| --- | --- | --- |
| `VITE_FIREBASE_API_KEY` | yes | Firebase console → Project settings → Your apps → Web app config (this key is public by design, not a secret) |
| `VITE_FIREBASE_AUTH_DOMAIN` | yes | same (`<project>.firebaseapp.com`) |
| `VITE_FIREBASE_PROJECT_ID` | yes | same |
| `VITE_FIREBASE_APP_ID` | yes | same |
| `VITE_FIREBASE_STORAGE_BUCKET` | no | same (not used yet) |
| `VITE_FIREBASE_REGION` | no | Cloud Functions region, default `us-central1` (must match `setGlobalOptions` in `apps/server/api/src/index.ts`) |
| `VITE_FIREBASE_EMULATORS` | no | `true` = use the local Emulator Suite instead of a real project |

`apps/web/.env.emulators` already holds demo values for the emulators (project `demo-ridge-rush`) and is used by `npm run dev:cloud`. It is not secret.

Cloud Functions need **no secrets**: they use the Admin SDK's built-in service identity when deployed and the emulator locally.

Server-only (never in the web app): none yet. Phase 6 (multiplayer server) will add `COLYSEUS_*` settings.
