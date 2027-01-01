/* ---------- Baniantree account: the cloud save ----------
   Hill Ride keeps progress in the shared Baniantree account, like the other Baniantree games
   (2048 Universe, BOOST, the games site): Firestore bt_players/{uid} in the gopinath-apps project,
   with the progress blob (save.ts) in games['hill-ride'].save. No Cloud Functions, no rules of
   our own: the shared BANIANTREE ACCOUNT rules block allows exactly this document shape.

   - Every player starts as a guest (anonymous sign-in), the same player id online races use.
   - "Continue with Google" links the guest to Google, so the id (and race rating) stays.
     If that Google account already exists, we switch to it and merge this device's progress in.
   - Offline-first: the local profile is the working copy. Each change is pushed a moment later
     (pull, merge, write, in one transaction); failures retry with backoff, and again when the
     browser comes back online.
   - Inside games.baniantreee.com the site keeps the save (baniantree.ts) and this stays off. */
import type { AuthCredential, User } from 'firebase/auth';
import { fb, currentUser, usingEmulator, withTimeout } from './fb';
import { localSave, mergeIntoLocal, onLocalCommit, deviceId, setSession, sessionStore, type Account } from './profile';
import { SLUG, fitBlob, mergeBlob, parseBlob, type Blob } from './save';

export const COLLECTION = 'bt_players';

const google = (u: User) => u.providerData.find((p) => p.providerId === 'google.com');
const toAccount = (u: User): Account => ({
  uid: u.uid, guest: u.isAnonymous,
  name: u.isAnonymous ? null : u.displayName ?? google(u)?.displayName ?? null,
  email: u.isAnonymous ? null : u.email ?? google(u)?.email ?? null,
  photo: u.isAnonymous ? null : u.photoURL ?? google(u)?.photoURL ?? null,
});
const int = (n: unknown) => (typeof n === 'number' && Number.isFinite(n) && n >= 0 ? Math.floor(n) : 0);

// ---------------------------------------------------------------- sync
type Doc = { xp?: number; coins?: number; got?: string[]; seen?: string[]; games?: Record<string, Record<string, unknown>>; name?: string | null };
let lastPushed = '';
let inflight: Promise<boolean> | null = null;
let again = false;
let pushTimer: ReturnType<typeof setTimeout> | null = null;
let retryTimer: ReturnType<typeof setTimeout> | null = null;
let failures = 0;

/** 2 s, 4 s, 8 s … up to 5 minutes, with a little jitter. */
export const backoff = (n: number, rnd = Math.random()) => Math.min(300000, 2000 * 2 ** Math.max(0, n - 1)) * (0.85 + 0.3 * rnd);

/** The account document after merging our blob in; keeps every other game's data (the rules want the whole profile). */
export function nextDoc(d: Doc, blob: Blob, name: string | null, now: number): Record<string, unknown> {
  const mine = d.games?.[SLUG] ?? {};
  const game = {
    ...mine, save: JSON.stringify(blob),
    best: Math.max(int(mine.best), Math.floor(blob.best ? Math.max(0, ...Object.values(blob.best)) : 0)),
    plays: Math.max(int(mine.plays), blob.runs), updatedAt: now,
  };
  return {
    xp: int(d.xp), coins: int(d.coins),
    got: Array.isArray(d.got) ? d.got.slice(0, 200) : [], seen: Array.isArray(d.seen) ? d.seen.slice(0, 200) : [],
    games: { ...(d.games ?? {}), [SLUG]: game },
    name: name ? name.slice(0, 100) : typeof d.name === 'string' ? d.name.slice(0, 100) : null,
  };
}

/** Pull the account copy, merge it into this device, write the merged copy back. */
export function syncNow(): Promise<boolean> {
  if (inflight) { again = true; return inflight; }
  if (pushTimer) { clearTimeout(pushTimer); pushTimer = null; }
  if (retryTimer) { clearTimeout(retryTimer); retryTimer = null; }
  inflight = (async () => {
    setSession({ syncing: true });
    try {
      const { db, F, auth } = await withTimeout(fb(), 12000);
      const u = auth.currentUser ?? (await withTimeout(currentUser(), 12000));
      let remote: Partial<Blob> | null = null;
      let pushed = '';
      await withTimeout(F.runTransaction(db, async (tx) => {
        const ref = F.doc(db, COLLECTION, u.uid);
        const snap = await tx.get(ref);
        const d = (snap.exists() ? snap.data() : {}) as Doc;
        const saved = d.games?.[SLUG]?.save;
        remote = parseBlob(saved);
        const merged = remote ? mergeBlob(localSave(), remote, deviceId) : localSave();
        const blob = fitBlob(merged);
        pushed = JSON.stringify(blob);
        const next = nextDoc(d, blob, toAccount(auth.currentUser ?? u).name, Date.now());
        if (snap.exists() && saved === pushed && (d.name ?? null) === next.name) return; // nothing new either way
        tx.set(ref, { ...next, updatedAt: F.serverTimestamp() });
      }), 20000);
      const r = remote as Partial<Blob> | null;
      if (r) mergeIntoLocal((l) => mergeBlob(l, r, deviceId));
      lastPushed = pushed;
      failures = 0;
      setSession({ mode: 'cloud', syncing: false, syncedAt: Date.now(), error: null, account: toAccount(auth.currentUser ?? u) });
      // the game changed something while we were writing
      if (JSON.stringify(fitBlob(localSave())) !== lastPushed) schedulePush(500);
      return true;
    } catch (e) {
      failures++;
      const offline = !navigator.onLine || /offline|unavailable|network/i.test(String((e as { code?: string })?.code ?? (e as Error)?.message));
      const wait = backoff(failures);
      setSession({
        mode: 'local', syncing: false,
        error: offline ? 'Offline. Progress is saved on this device and syncs when you’re back online.' : 'Couldn’t reach your account. Progress is saved on this device; trying again soon.',
      });
      if (!usingEmulator) console.warn('Hill Ride: account sync failed', e);
      retryTimer = setTimeout(() => { retryTimer = null; void syncNow(); }, wait);
      return false;
    } finally {
      inflight = null;
      if (again) { again = false; schedulePush(300); }
    }
  })();
  return inflight;
}

function schedulePush(ms = 2500): void {
  if (!started || sessionStore.get().embedded) return;
  if (retryTimer) return; // the retry will carry this change
  if (pushTimer) clearTimeout(pushTimer);
  pushTimer = setTimeout(() => { pushTimer = null; if (JSON.stringify(fitBlob(localSave())) !== lastPushed) void syncNow(); }, ms);
}

// ---------------------------------------------------------------- start
let started = false;

/** True when the game runs inside games.baniantreee.com (the site then keeps the save). */
async function insideGamesSite(): Promise<boolean> {
  if (window.parent === window) return false;
  type Sdk = { ready(): Promise<{ embedded: boolean }> };
  const sdk = () => (window as unknown as { Baniantree?: Sdk }).Baniantree;
  if (!sdk()) await new Promise<void>((res) => { document.getElementById('btsdk')?.addEventListener('load', () => res()); setTimeout(res, 5000); });
  try { return !!sdk() && (await withTimeout(sdk()!.ready(), 5000)).embedded; } catch { return false; }
}

/** Starts the account (guest by default) and the sync. Call once at startup. */
export async function initAccount(): Promise<void> {
  if (started) return;
  if (await insideGamesSite()) return;
  started = true;
  setSession({ mode: 'connecting', error: null });
  onLocalCommit(() => schedulePush());
  window.addEventListener('online', () => { failures = 0; void syncNow(); });
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden' && pushTimer) { void syncNow(); } });
  try {
    const { auth, A } = await withTimeout(fb(), 12000);
    A.onAuthStateChanged(auth, (u) => {
      if (u) setSession({ account: toAccount(u) });
      else { setSession({ account: null }); void currentUser().catch(() => {}); } // signed out: a fresh guest starts
    });
  } catch { /* offline: syncNow below retries */ }
  void syncNow();
  if (usingEmulator) exposeForTests();
}

// ---------------------------------------------------------------- Google
/** The Android app's own Google sign-in (android-wrappers/shared/signin), when the game runs there. */
const GOOGLE_CLIENT_ID = '649205795156-up7svm7qan80v0ddbi079205287oj6dc.apps.googleusercontent.com';
type ShellAuth = { signIn(o: { clientId: string; auto?: boolean }): Promise<{ idToken: string | null }>; signOut(): Promise<void> };
const shellAuth = (): ShellAuth | null => {
  try {
    const C = (window as unknown as { Capacitor?: { isNativePlatform?: () => boolean; Plugins?: { BaniantreeSignIn?: ShellAuth } } }).Capacitor;
    return C?.isNativePlatform?.() ? C.Plugins?.BaniantreeSignIn ?? null : null;
  } catch { return null; }
};

export type GoogleResult = 'linked' | 'switched' | 'already' | 'cancel' | 'error';
let googleError: string | null = null;
export const lastGoogleError = () => googleError;

/**
 * Continue with Google. 'linked': this guest is now the Google account (same id, nothing moves).
 * 'switched': that Google account already existed; we switched to it and merged this device's
 * progress in. opts.credential: a ready Google credential (Android app, tests).
 */
export async function signInWithGoogle(opts: { credential?: AuthCredential } = {}): Promise<GoogleResult> {
  googleError = null;
  let h;
  try { h = await withTimeout(fb(), 12000); } catch { googleError = 'No connection. Check your internet and try again.'; return 'error'; }
  const { auth, A } = h;
  let cred: AuthCredential | null = opts.credential ?? null;
  let result: GoogleResult = 'linked';
  try {
    const user = await currentUser();
    if (!user.isAnonymous) return 'already';
    const shell = shellAuth();
    if (!cred && shell) {
      const { idToken } = await shell.signIn({ clientId: GOOGLE_CLIENT_ID });
      if (!idToken) return 'cancel';
      cred = A.GoogleAuthProvider.credential(idToken);
    }
    if (cred) await A.linkWithCredential(user, cred);
    else await A.linkWithPopup(user, new A.GoogleAuthProvider());
    await user.reload();
  } catch (e) {
    const code = (e as { code?: string })?.code ?? '';
    if (code === 'auth/credential-already-in-use' || code === 'auth/email-already-in-use') {
      const existing = A.GoogleAuthProvider.credentialFromError(e as never) ?? cred;
      if (!existing) { googleError = 'That Google account is already in use. Please try again.'; return 'error'; }
      try { await A.signInWithCredential(auth, existing); result = 'switched'; }
      catch { googleError = 'Google sign-in didn’t finish. Please try again.'; return 'error'; }
    } else if (/cancel|closed-by-user|popup-closed|12501/i.test(code + ((e as Error)?.message ?? ''))) {
      return 'cancel';
    } else {
      googleError = code === 'auth/popup-blocked' ? 'Your browser blocked the sign-in window. Allow pop-ups and try again.'
        : code === 'auth/unauthorized-domain' || code === 'auth/operation-not-allowed' ? 'Google sign-in isn’t switched on for this site yet. Your guest save keeps working.'
          : code === 'auth/network-request-failed' ? 'No connection. Check your internet and try again.'
            : 'Google sign-in didn’t finish. Please try again.';
      return 'error';
    }
  }
  if (auth.currentUser) setSession({ account: toAccount(auth.currentUser) });
  await syncNow(); // on a switch this merges this device's progress into the account
  return result;
}

/** Sign out of Google. A new guest starts; this device keeps its progress. */
export async function signOutGoogle(): Promise<void> {
  const { auth, A } = await fb();
  try { await shellAuth()?.signOut(); } catch { /* ignore */ }
  await A.signOut(auth);
  lastPushed = '';
  await currentUser();
  if (auth.currentUser) setSession({ account: toAccount(auth.currentUser) });
  await syncNow();
}

/** Emulator builds only (localhost + VITE_PVP_EMULATOR): lets the e2e test sign in with a fake Google token. */
function exposeForTests(): void {
  (window as unknown as Record<string, unknown>).__hillRideAccount = {
    syncNow,
    session: () => sessionStore.get(),
    async googleWithToken(claims: Record<string, unknown>) {
      const { A } = await fb();
      return signInWithGoogle({ credential: A.GoogleAuthProvider.credential(JSON.stringify(claims)) });
    },
    signOutGoogle,
  };
}
