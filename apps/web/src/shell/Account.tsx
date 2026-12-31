import { useEffect, useState } from 'react';
import { useProfile, useSession, fmt } from './store';
import { lastGoogleError, signInWithGoogle, signOutGoogle, syncNow } from '../game/account';

/** "just now", "3 min ago", "2 h ago" */
function ago(t: number, now: number): string {
  const s = Math.max(0, Math.round((now - t) / 1000));
  return s < 45 ? 'just now' : s < 3600 ? `${Math.round(s / 60)} min ago` : `${Math.round(s / 3600)} h ago`;
}

/** Account sheet: where progress is saved, guest or Google, sync status. */
export function Account({ onClose, notify }: { onClose: () => void; notify: (m: string) => void }) {
  const s = useSession();
  const p = useProfile();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [now, setNow] = useState(Date.now());
  useEffect(() => { const id = setInterval(() => setNow(Date.now()), 15000); return () => clearInterval(id); }, []);

  const google = async () => {
    setBusy(true); setError(null);
    const r = await signInWithGoogle();
    setBusy(false);
    if (r === 'linked') notify('Signed in with Google. Your progress is safe');
    else if (r === 'switched') notify('Signed in. This device’s progress was added to your account');
    else if (r === 'error') setError(lastGoogleError());
  };
  const signOut = async () => {
    setBusy(true); setError(null);
    try { await signOutGoogle(); notify('Signed out. Progress stays on this device'); } catch { setError('Couldn’t sign out. Try again.'); }
    setBusy(false);
  };

  const status = s.embedded ? { cls: 'cloud', text: 'Saved to your Baniantree account on games.baniantreee.com' }
    : s.syncing ? { cls: 'connecting', text: 'Syncing…' }
      : s.mode === 'cloud' && s.syncedAt ? { cls: 'cloud', text: `Saved to your account · synced ${ago(s.syncedAt, now)}` }
        : s.mode === 'connecting' ? { cls: 'connecting', text: 'Connecting to your account…' }
          : { cls: 'local', text: s.error ?? 'Saved on this device' };
  const who = s.account && !s.account.guest ? s.account : null;

  return (
    <div className="sheet-backdrop" onClick={onClose}>
      <div className="sheet pcard" role="dialog" aria-modal="true" aria-labelledby="acc-title" onClick={(e) => e.stopPropagation()}>
        <div className="row-between"><h2 id="acc-title">Account</h2><button className="btn close" onClick={onClose} aria-label="Close">✕</button></div>

        <div className={`cloud-status ${status.cls}`} role="status" aria-live="polite" data-testid="cloud-status">
          <span className="cloud-dot" aria-hidden="true" />
          <span>{status.text}</span>
        </div>

        {!s.embedded && (
          <div className="acc-who">
            {who?.photo ? <img src={who.photo} alt="" width={40} height={40} referrerPolicy="no-referrer" /> : <span className="acc-avatar" aria-hidden="true">{who ? '🙂' : '👤'}</span>}
            <div>
              <b>{who ? who.name ?? who.email ?? 'Google account' : 'Guest'}</b>
              <span className="muted small">{who ? who.email ?? 'Google' : 'Baniantree account · this device'}</span>
            </div>
          </div>
        )}

        <p className="muted small">{p.runs} runs · {fmt(p.totalDistance)} m · {fmt(p.coins)} coins · {p.ownedVehicles.length} vehicle{p.ownedVehicles.length === 1 ? '' : 's'}</p>

        {!s.embedded && !who && (
          <>
            <p>You play as a <b>guest</b>: progress is kept on this device and in a guest account. Continue with Google to keep it if you change or reset your phone, and to play on other devices and games.baniantreee.com.</p>
            <button className="btn primary wide" disabled={busy} onClick={() => void google()}>{busy ? 'Please wait…' : 'Continue with Google'}</button>
          </>
        )}
        {!s.embedded && who && (
          <p>Your progress is saved in your <b>Baniantree account</b> and follows you to any device where you continue with Google.</p>
        )}
        {error && <p className="form-error" role="alert">{error}</p>}

        {!s.embedded && (
          <div className="acc-actions">
            <button className="btn wide" disabled={busy || s.syncing} onClick={() => void syncNow()}>Sync now</button>
            {who && <button className="btn wide" disabled={busy} onClick={() => void signOut()}>Sign out</button>}
          </div>
        )}
        <p className="muted small">Progress is saved on this device first, so you can play offline; it syncs when you’re online.</p>
      </div>
    </div>
  );
}
