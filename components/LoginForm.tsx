'use client';

import { useRef, useState } from 'react';
import { supabaseBrowser } from '../lib/supabase/browser';
import type { Dictionary, Locale } from '../lib/i18n';
import { localePath } from '../lib/i18n';

export default function LoginForm({ lang, t, linkError, next }: { lang: Locale; t: Dictionary; linkError: boolean; next: string | null }) {
  const [email, setEmail] = useState('');
  const [state, setState] = useState<'idle' | 'sending' | 'sent' | 'error'>('idle');
  const [resent, setResent] = useState(false);
  const [badEmail, setBadEmail] = useState(false);
  const [code, setCode] = useState('');
  const [codeState, setCodeState] = useState<'idle' | 'checking' | 'error'>('idle');
  const a = t.acct;
  const target = next && next.startsWith('/') && !next.startsWith('//') ? next : localePath(lang, '/account');

  // One request at a time: a second mail makes the link and code in the first one invalid.
  const busy = useRef(false);
  const send = async () => {
    if (busy.current) return true;
    busy.current = true;
    try {
    const { error } = await supabaseBrowser().auth.signInWithOtp({
      email: email.trim(),
      options: { emailRedirectTo: `${window.location.origin}/auth/callback?next=${encodeURIComponent(target)}`, shouldCreateUser: true },
    });
    // 429 = a mail was just sent; the last one is still good.
    return !error || error.status === 429;
    } finally { busy.current = false; }
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    // Browsers accept "name@gmail" as valid; Supabase cannot send to it.
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email.trim())) { setBadEmail(true); return; }
    setBadEmail(false);
    setState('sending');
    setState((await send()) ? 'sent' : 'error');
  };

  // The code from the mail signs in right here, whatever browser the mail app would open the link in.
  const verifyCode = async (e: React.FormEvent) => {
    e.preventDefault();
    setCodeState('checking');
    const { error } = await supabaseBrowser().auth.verifyOtp({ email: email.trim(), token: code.replace(/\D/g, ''), type: 'email' });
    if (error) return setCodeState('error');
    window.location.assign(target);
  };

  if (state === 'sent') {
    return (
      <div className="form card login-sent" role="status">
        <div className="login-sent-icon" aria-hidden="true">✉</div>
        <h2>{a.sentTitle}</h2>
        <p>{a.sentText.replace('{email}', email.trim())}</p>
        <form className="login-code" onSubmit={verifyCode}>
          <label htmlFor="login-code">{a.codeLabel}</label>
          <div className="login-code-row">
            <input id="login-code" inputMode="numeric" autoComplete="one-time-code" pattern="[0-9 ]{6,12}" maxLength={12} required
              value={code} onChange={(e) => { setCode(e.target.value); setCodeState('idle'); }} aria-invalid={codeState === 'error'} />
            <button className="btn" type="submit" disabled={codeState === 'checking'}>{codeState === 'checking' ? a.codeChecking : a.codeBtn}</button>
          </div>
          {codeState === 'error' && <p className="error" role="alert">{a.codeError}</p>}
        </form>
        <p className="hint">{a.sentSpam}</p>
        <div className="login-sent-actions">
          <button type="button" className="btn btn-ghost btn-small" disabled={resent} onClick={async () => { if (await send()) setResent(true); }}>
            {resent ? `✓ ${a.resent}` : a.resend}
          </button>
          <button type="button" className="linklike" onClick={() => { setState('idle'); setResent(false); setCode(''); setCodeState('idle'); }}>{a.otherEmail}</button>
        </div>
      </div>
    );
  }

  return (
    <form className="form card" onSubmit={submit}>
      {linkError && state === 'idle' && <p className="error" role="alert">{a.linkError}</p>}
      <label>
        {a.email}
        <input type="email" required autoComplete="email" value={email} aria-invalid={badEmail} onChange={(e) => { setEmail(e.target.value); setBadEmail(false); }} />
      </label>
      {badEmail && <p className="error" role="alert">{a.badEmail}</p>}
      <button className="btn" type="submit" disabled={state === 'sending'}>{state === 'sending' ? a.sending : a.sendLink}</button>
      {(state === 'error' || badEmail) && <p className="error" role="alert">{badEmail ? a.badEmail : a.sendError}</p>}
    </form>
  );
}
