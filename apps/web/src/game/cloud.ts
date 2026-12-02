/**
 * Firebase connection (Auth + Firestore + Functions). Loaded lazily and only when the build has a
 * Firebase config (see ENVIRONMENT_VARIABLES.md); without it the game runs in local mode.
 * With VITE_FIREBASE_EMULATORS=true it talks to the local Emulator Suite instead of a real project.
 */
import type { User } from 'firebase/auth';
import type { DocumentData } from 'firebase/firestore';

const env = import.meta.env;
export const cloudConfigured = Boolean(env.VITE_FIREBASE_PROJECT_ID && env.VITE_FIREBASE_API_KEY);
export const usingEmulators = env.VITE_FIREBASE_EMULATORS === 'true';

export interface CloudDocs { users?: DocumentData; playerStats?: DocumentData; playerVehicles?: DocumentData; playerWorlds?: DocumentData; missions?: DocumentData }
export interface Account { uid: string; email: string | null; guest: boolean }

export interface Cloud {
  onAccount(cb: (a: Account | null) => void): () => void;
  watch(uid: string, cb: (docs: CloudDocs) => void): () => void;
  call<T = unknown>(name: string, data?: unknown): Promise<T>;
  signUp(email: string, password: string): Promise<void>;
  signIn(email: string, password: string): Promise<void>;
  signInGuest(): Promise<void>;
  linkEmail(email: string, password: string): Promise<void>;
  signOut(): Promise<void>;
}

let cloud: Promise<Cloud> | null = null;

export function getCloud(): Promise<Cloud> | null {
  if (!cloudConfigured) return null;
  cloud ??= (async () => {
    const [{ initializeApp }, A, F, Fn] = await Promise.all([
      import('firebase/app'), import('firebase/auth'), import('firebase/firestore'), import('firebase/functions'),
    ]);
    const app = initializeApp({
      apiKey: env.VITE_FIREBASE_API_KEY, authDomain: env.VITE_FIREBASE_AUTH_DOMAIN, projectId: env.VITE_FIREBASE_PROJECT_ID,
      appId: env.VITE_FIREBASE_APP_ID, storageBucket: env.VITE_FIREBASE_STORAGE_BUCKET,
    });
    const auth = A.getAuth(app);
    const db = F.getFirestore(app);
    const fns = Fn.getFunctions(app, env.VITE_FIREBASE_REGION || 'us-central1');
    if (usingEmulators) {
      const host = location.hostname;
      A.connectAuthEmulator(auth, `http://${host}:9099`, { disableWarnings: true });
      F.connectFirestoreEmulator(db, host, 8080);
      Fn.connectFunctionsEmulator(fns, host, 5001);
    }
    const toAccount = (u: User | null): Account | null => (u ? { uid: u.uid, email: u.email, guest: u.isAnonymous } : null);
    return {
      onAccount: (cb) => A.onAuthStateChanged(auth, (u) => cb(toAccount(u))),
      watch(uid, cb) {
        const docs: CloudDocs = {};
        const names = ['users', 'playerStats', 'playerVehicles', 'playerWorlds', 'missions'] as const;
        const offs = names.map((n) => F.onSnapshot(F.doc(db, n, uid), (snap) => { docs[n] = snap.data(); cb({ ...docs }); }, () => { /* not created yet / signed out */ }));
        return () => offs.forEach((o) => o());
      },
      async call<T>(name: string, data?: unknown) {
        try { return (await Fn.httpsCallable(fns, name)(data)).data as T; }
        catch (e) { throw new Error(friendly(e)); }
      },
      async signUp(email, password) { await wrap(() => A.createUserWithEmailAndPassword(auth, email, password)); },
      async signIn(email, password) { await wrap(() => A.signInWithEmailAndPassword(auth, email, password)); },
      async signInGuest() { await wrap(() => A.signInAnonymously(auth)); },
      async linkEmail(email, password) {
        if (!auth.currentUser) throw new Error('Not signed in.');
        await wrap(() => A.linkWithCredential(auth.currentUser!, A.EmailAuthProvider.credential(email, password)));
      },
      async signOut() { await A.signOut(auth); },
    } satisfies Cloud;
  })();
  return cloud;
}

async function wrap<T>(fn: () => Promise<T>): Promise<T> {
  try { return await fn(); } catch (e) { throw new Error(friendly(e)); }
}

function friendly(e: unknown): string {
  const code = (e as { code?: string })?.code ?? '';
  const msg = (e as { message?: string })?.message ?? 'Something went wrong.';
  const map: Record<string, string> = {
    'auth/invalid-email': 'That email address doesn’t look right.',
    'auth/missing-password': 'Enter a password.',
    'auth/weak-password': 'Use at least 6 characters for the password.',
    'auth/email-already-in-use': 'That email already has an account — sign in instead.',
    'auth/invalid-credential': 'Email or password is wrong.',
    'auth/wrong-password': 'Email or password is wrong.',
    'auth/user-not-found': 'No account with that email.',
    'auth/credential-already-in-use': 'That email belongs to another account.',
    'auth/network-request-failed': 'Can’t reach the server. Check your connection.',
    'auth/too-many-requests': 'Too many tries. Wait a minute and try again.',
    'functions/unavailable': 'Can’t reach the server. Check your connection.',
    'functions/internal': 'The server had a problem. Try again.',
  };
  if (map[code]) return map[code];
  if (code.startsWith('functions/')) return msg.replace(/^.*?: /, '');
  return msg;
}
