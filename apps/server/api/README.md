# apps/server/api (unused)

Cloud Functions for a server-checked economy (11 callables: ensureProfile, startRun, finishRun, buy*, claim*, importLocal, setPrefs).
They were never deployed: the shared Firebase project is on the free Spark plan, which can't run Cloud Functions.
Since 2027-01-01 the game saves to the shared Baniantree account instead and no longer calls these functions
(see ../../../docs/CLOUD_SAVE.md). The code is kept for reference; `npm run emulators:legacy-server` and
`npm run test:legacy-server` still run it on the emulators.
