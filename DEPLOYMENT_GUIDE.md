# Deployment guide

## Web (works today)

```bash
npm --prefix apps/web install
npm run build             # outputs apps/web/dist (static files)
npm run preview           # serve the build locally to check it
```

`apps/web/dist` is a static site. Any static host works:

- **Vercel:** root directory `apps/web`, build command `npm run build`, output `dist`.
- **Cloudflare Pages:** same settings.

Nothing has been deployed yet.

## Android, Firebase, multiplayer server

Not built yet (Phases 5, 6 and 8). This guide will gain those sections when they exist.
