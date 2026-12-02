# Environment variables

**None are needed yet.** Phases 1–2 run entirely in the browser with no backend.

Planned for Phase 5–6 (names may change):

| Variable | Used by | Purpose |
| --- | --- | --- |
| `VITE_FIREBASE_API_KEY`, `VITE_FIREBASE_AUTH_DOMAIN`, `VITE_FIREBASE_PROJECT_ID`, `VITE_FIREBASE_APP_ID` | web | Firebase client config |
| `VITE_MULTIPLAYER_URL` | web | Colyseus WebSocket endpoint |
| `FIREBASE_SERVICE_ACCOUNT` | server | Admin SDK for result validation (server only, never in the client) |
