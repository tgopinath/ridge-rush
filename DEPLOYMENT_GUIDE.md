# Deployment guide

## 1. Web only, local mode (no backend)

```bash
npm --prefix apps/web install
npm run build                 # → apps/web/dist (static)
```

Any static host works. Vercel/Cloudflare Pages: root directory `apps/web`, build `npm run build`, output `dist`. Deploy the whole repo, since the app imports `shared/` and `assets/` from the repo root. No variables are needed: the cloud save uses the shared Baniantree account (docs/CLOUD_SAVE.md).

## 2. Legacy: server-checked economy (Cloud Functions, not used)

The game no longer uses this backend (docs/CLOUD_SAVE.md). Kept for reference; it needs the Blaze plan.

Requires Node 22+ and Java 21+. The repo keeps a private JDK in `.tools/jdk` (gitignored); `npm run emulators` uses it automatically if `JAVA_HOME` isn't set.

```bash
npm install                                   # root: firebase-tools
npm --prefix apps/server/api install
npm --prefix apps/web install
npm run emulators:legacy-server               # auth :9099, firestore :8080, functions :5001, UI :4000
npm run test:legacy-server                    # in another terminal: 16 end-to-end checks
```

## 3. Legacy: production Firebase for the Cloud Functions backend (not used)

1. Create a Firebase project (Blaze plan, which Cloud Functions need) and add a **Web app**.
2. Enable **Authentication → Sign-in method → Email/Password** and **Anonymous**.
3. Create a **Cloud Firestore** database (production mode).
4. In `.firebaserc`, replace `demo-ridge-rush` with your project id (or run `npx firebase use --add`).
5. Deploy the backend:
   ```bash
   npx firebase login
   npx firebase deploy --only firestore:rules,functions
   ```
6. Put the web app config into `apps/web/.env.local` (or your host's env settings). See ENVIRONMENT_VARIABLES.md.
7. Build and host the web app (section 1), or use Firebase Hosting: `npx firebase deploy --only hosting` (serves `apps/web/dist`).
8. Add your web domain under **Authentication → Settings → Authorized domains**.

## Android

Not built yet (Phase 8).
