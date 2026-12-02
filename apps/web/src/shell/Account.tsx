import { useState } from 'react';
import { useProfile, useSession, fmt } from './store';
import { auth, localSave } from '../game/profile';

/** Account sheet: local save, sign in / create account, guest play, link guest, import, sign out. */
export function Account({ onClose, notify }: { onClose: () => void; notify: (m: string) => void }) {
  const s = useSession();
  const p = useProfile();
  const [mode, setMode] = useState<'signin' | 'signup'>('signin');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const local = localSave();
  const hasLocal = local.coins > 0 || local.ownedVehicles.length > 1 || local.runs > 0;

  const act = async (fn: () => Promise<unknown>, done?: string) => {
    setBusy(true); setError(null);
    try { await fn(); if (done) notify(done); } catch (e) { setError((e as Error).message); }
    setBusy(false);
  };
  const submit = (e: React.FormEvent<HTMLFormElement>, kind: 'signin' | 'signup' | 'link') => {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    const email = String(f.get('email') ?? '').trim(), pw = String(f.get('password') ?? '');
    void act(() => (kind === 'signin' ? auth.signIn(email, pw) : kind === 'signup' ? auth.signUp(email, pw) : auth.link(email, pw)),
      kind === 'signin' ? 'Signed in' : kind === 'signup' ? 'Account created' : 'Email linked — your progress is safe');
  };
  const form = (kind: 'signin' | 'signup' | 'link', label: string) => (
    <form className="auth-form" onSubmit={(e) => submit(e, kind)}>
      <label>Email<input name="email" type="email" autoComplete="email" required inputMode="email" /></label>
      <label>Password<input name="password" type="password" autoComplete={kind === 'signin' ? 'current-password' : 'new-password'} minLength={6} required /></label>
      {error && <p className="form-error" role="alert">{error}</p>}
      <button className="btn primary wide" disabled={busy}>{busy ? 'Please wait…' : label}</button>
    </form>
  );

  return (
    <div className="sheet-backdrop" onClick={onClose}>
      <div className="sheet pcard" role="dialog" aria-modal="true" aria-labelledby="acc-title" onClick={(e) => e.stopPropagation()}>
        <div className="row-between"><h2 id="acc-title">Account</h2><button className="btn close" onClick={onClose} aria-label="Close">✕</button></div>

        {!s.cloudAvailable && (
          <p>Your progress is saved <b>on this device</b>. Cloud saves aren’t set up in this build of the game.</p>
        )}

        {s.cloudAvailable && s.mode === 'connecting' && <p className="muted">Connecting to your account…</p>}

        {s.cloudAvailable && s.mode === 'local' && (
          <>
            <p>Right now your progress is saved <b>only on this device</b>. Sign in to keep it safe in the cloud and play on any device.</p>
            <div className="seg tabs" role="tablist">
              <button role="tab" aria-selected={mode === 'signin'} onClick={() => { setMode('signin'); setError(null); }}>Sign in</button>
              <button role="tab" aria-selected={mode === 'signup'} onClick={() => { setMode('signup'); setError(null); }}>Create account</button>
            </div>
            {form(mode, mode === 'signin' ? 'Sign in' : 'Create account')}
            <button className="btn wide" disabled={busy} onClick={() => act(() => auth.guest(), 'Playing as guest')}>Play as guest (no email)</button>
            <p className="muted small">Guest progress is saved in the cloud, but you can only get it back on this device. Add an email later to keep it.</p>
          </>
        )}

        {s.mode === 'cloud' && s.account && (
          <>
            <p>Signed in {s.account.guest ? <>as a <b>guest</b></> : <>as <b>{s.account.email}</b></>}. Your progress, coins and purchases are saved in your account and checked by the server.</p>
            <p className="muted small">{p.runs} runs · {fmt(p.totalDistance)} m · {fmt(p.coins)} coins</p>
            {s.account.guest && (<><h3>Keep your progress</h3>{form('link', 'Add email & password')}</>)}
            {!p.importedLocal && hasLocal && (
              <div className="import-box">
                <b>Bring this device’s progress?</b>
                <span className="muted small">Found {fmt(local.coins)} coins, {local.ownedVehicles.length} vehicle{local.ownedVehicles.length === 1 ? '' : 's'} and {local.ownedWorlds.length} world{local.ownedWorlds.length === 1 ? '' : 's'} saved offline. You can do this once; very large saves are capped.</span>
                <button className="btn wide" disabled={busy} onClick={() => act(async () => { const r = await auth.importLocal(); if (!r.ok) throw new Error(r.reason); notify(r.message ?? 'Imported'); })}>Import once</button>
              </div>
            )}
            <button className="btn wide" disabled={busy} onClick={() => act(() => auth.signOut(), 'Signed out')}>
              Sign out{s.account.guest ? ' (guest progress can’t be recovered)' : ''}
            </button>
          </>
        )}
      </div>
    </div>
  );
}
