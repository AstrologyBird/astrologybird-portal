'use client';

import { useState } from 'react';
import { supabaseBrowser } from '../lib/supabase/browser';
import type { Dictionary, Locale } from '../lib/i18n';
import { localePath } from '../lib/i18n';

export default function LoginForm({ lang, t, linkError, next }: { lang: Locale; t: Dictionary; linkError: boolean; next: string | null }) {
  const [email, setEmail] = useState('');
  const [state, setState] = useState<'idle' | 'sending' | 'sent' | 'error'>('idle');
  const [resent, setResent] = useState(false);
  const a = t.acct;

  const send = async () => {
    const target = next && next.startsWith('/') && !next.startsWith('//') ? next : localePath(lang, '/account');
    const { error } = await supabaseBrowser().auth.signInWithOtp({
      email: email.trim(),
      options: { emailRedirectTo: `${window.location.origin}/auth/callback?next=${encodeURIComponent(target)}`, shouldCreateUser: true },
    });
    return !error;
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setState('sending');
    setState((await send()) ? 'sent' : 'error');
  };

  if (state === 'sent') {
    return (
      <div className="form card login-sent" role="status">
        <div className="login-sent-icon" aria-hidden="true">✉</div>
        <h2>{a.sentTitle}</h2>
        <p>{a.sentText.replace('{email}', email.trim())}</p>
        <p className="hint">{a.sentSpam}</p>
        <div className="login-sent-actions">
          <button type="button" className="btn btn-ghost btn-small" disabled={resent} onClick={async () => { if (await send()) setResent(true); }}>
            {resent ? `✓ ${a.resent}` : a.resend}
          </button>
          <button type="button" className="linklike" onClick={() => { setState('idle'); setResent(false); }}>{a.otherEmail}</button>
        </div>
      </div>
    );
  }

  return (
    <form className="form card" onSubmit={submit}>
      {linkError && state === 'idle' && <p className="error" role="alert">{a.linkError}</p>}
      <label>
        {a.email}
        <input type="email" required autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} />
      </label>
      <button className="btn" type="submit" disabled={state === 'sending'}>{state === 'sending' ? a.sending : a.sendLink}</button>
      {state === 'error' && <p className="error" role="alert">{a.sendError}</p>}
    </form>
  );
}
