import { useState } from 'react';
import type { FormEvent } from 'react';
import { X, Lock } from 'lucide-react';

interface Props { open: boolean; onClose: () => void; onLogin: (pw: string) => Promise<void> }

export function OwnerLogin({ open, onClose, onLogin }: Props) {
  const [pw, setPw] = useState(''); const [busy, setBusy] = useState(false); const [error, setError] = useState('');
  if (!open) return null;
  const submit = async (e: FormEvent) => {
    e.preventDefault(); setBusy(true); setError('');
    try { await onLogin(pw); setPw(''); onClose(); } catch (err: any) { setError(err?.message || 'Could not sign in.'); }
    finally { setBusy(false); }
  };
  return (
    <>
      <div className="scrim" onClick={onClose} />
      <form onSubmit={submit} className="panel panel-gold" role="dialog" aria-modal="true" aria-labelledby="ol-h"
        style={{ position: 'fixed', zIndex: 70, top: '50%', left: '50%', transform: 'translate(-50%,-50%)', width: 'min(420px, 92vw)', background: 'var(--panel-solid)' }}>
        <div className="row between" style={{ marginBottom: '1rem' }}>
          <h2 id="ol-h" className="display" style={{ fontSize: '1.9rem', margin: 0 }}><Lock size={20} style={{ display: 'inline', marginRight: 8 }} />Owner login</h2>
          <button type="button" className="icon-btn" onClick={onClose} aria-label="Close"><X size={16} /></button>
        </div>
        {error && <div className="alert alert-err" role="alert">{error}</div>}
        <div className="field">
          <label htmlFor="ol-pw">Password</label>
          <input id="ol-pw" className="input" type="password" autoComplete="current-password" value={pw} onChange={e => setPw(e.target.value)} autoFocus required />
        </div>
        <button className="btn btn-primary" style={{ width: '100%' }} disabled={busy || !pw}>{busy ? <span className="spin" /> : 'Sign in'}</button>
      </form>
    </>
  );
}
