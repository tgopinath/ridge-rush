# API documentation

There is **no server API yet**. The backend (Firebase Auth, Firestore, Cloud Functions, Colyseus) starts in Phase 5–6.

## Internal client interfaces (current)

- `shared/types/game.ts` — `VehicleStats`, `WorldConfig`, `HudState`, `RunResult`. The future server will validate run results against these shapes.
- `apps/web/src/game/bus.ts` — `bus` events emitted by the game: `toast(text, tone)`, `crash()`, `gameover(RunResult)`; `hud` object written every frame.
- `apps/web/src/game/input.ts` — `controls { gas, brake, nitro }`, written by keyboard and pedals, read once per physics step.

## Planned (not built)

Run submission will be server-validated: the client sends inputs/summary, Cloud Functions recompute rewards and reject impossible distances or coin totals. Client-sent balances are never trusted.
