/* ---------- Firebase for Hill Ride: the shared gopinath-apps project, loaded on first use ----------
   One Firebase app instance ("hill-ride-pvp") and one player id for everything online: the
   Baniantree account save (account.ts, bt_players) and online races and teams (pvp/net.ts, hr_*).
   The player is a guest (anonymous sign-in) until they choose Google, which links the same id.
   Local testing: VITE_PVP_EMULATOR=127.0.0.1 (honoured on localhost only) talks to the Emulator Suite
   from firebase.pvp.json (auth 9477, Firestore 8477, database 9478) under the demo project demo-hill-ride. */
import type { FirebaseApp } from 'firebase/app';
import type { Auth, User } from 'firebase/auth';
import type { Firestore } from 'firebase/firestore';

const env = import.meta.env;
const LOCAL = typeof location !== 'undefined' && /^(localhost|127\.0\.0\.1)$/.test(location.hostname);
export const EMU = LOCAL && typeof env.VITE_PVP_EMULATOR === 'string' && /^[a-z0-9.-]{1,64}$/i.test(env.VITE_PVP_EMULATOR) ? env.VITE_PVP_EMULATOR : null;
/** Public web config of gopinath-apps (same as games.baniantreee.com/sdk/baniantree.js). Not a secret. */
const CONFIG = {
  apiKey: 'AIzaSyAAfa2HyBS5G2Jduael4xCK-Dx2QNncWms',
  authDomain: 'gopinath-apps.firebaseapp.com',
  projectId: 'gopinath-apps',
  storageBucket: 'gopinath-apps.firebasestorage.app',
  messagingSenderId: '649205795156',
  appId: '1:649205795156:web:4c862128a89af5e98ae0c1',
};
export const APP_NAME = 'hill-ride-pvp';
export const usingEmulator = !!EMU;

export interface Fb { app: FirebaseApp; auth: Auth; db: Firestore; A: typeof import('firebase/auth'); F: typeof import('firebase/firestore') }

export function withTimeout<T>(p: Promise<T>, ms: number): Promise<T> {
  return new Promise((resolve, reject) => {
    const t = setTimeout(() => reject(new Error('offline')), ms);
    p.then((v) => { clearTimeout(t); resolve(v); }, (e) => { clearTimeout(t); reject(e); });
  });
}

let fbP: Promise<Fb> | null = null;
/** The Firebase handles (nobody is signed in yet at this point). */
export function fb(): Promise<Fb> {
  fbP ??= (async () => {
    const [{ initializeApp, getApps }, A, F] = await Promise.all([import('firebase/app'), import('firebase/auth'), import('firebase/firestore')]);
    const cfg = EMU ? { ...CONFIG, projectId: 'demo-hill-ride', apiKey: 'demo-key' } : CONFIG;
    const app = getApps().find((a) => a.name === APP_NAME) ?? initializeApp(cfg, APP_NAME);
    const auth = A.getAuth(app);
    const db = F.getFirestore(app);
    if (EMU && !auth.emulatorConfig) {
      A.connectAuthEmulator(auth, `http://${EMU}:${env.VITE_PVP_AUTH_PORT || 9477}`, { disableWarnings: true });
      F.connectFirestoreEmulator(db, EMU, Number(env.VITE_PVP_FS_PORT || 8477));
    }
    return { app, auth, db, A, F };
  })().catch((e) => { fbP = null; throw e; });
  return fbP;
}

let signingIn: Promise<User> | null = null;
/** The signed-in player, signing in as a guest when nobody is. */
export async function currentUser(): Promise<User> {
  const { auth, A } = await fb();
  await auth.authStateReady();
  if (auth.currentUser) return auth.currentUser;
  signingIn ??= A.signInAnonymously(auth).then((r) => r.user).finally(() => { signingIn = null; });
  return signingIn;
}
