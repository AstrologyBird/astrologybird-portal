'use client';

import { useEffect, useRef, useState } from 'react';
import { supabaseBrowser } from '../lib/supabase/browser';
import { localePath, type Dictionary, type Locale } from '../lib/i18n';
import { firstName } from '../lib/names';

type Me = { name: string } | null;

/**
 * Header: signed out shows a plain "Log in" button; signed in shows a round initial with the first name,
 * which opens a small menu (My account, Log out). The two states look clearly different, also on a phone.
 */
export default function AccountLink({ lang, t }: { lang: Locale; t: Dictionary }) {
  const [me, setMe] = useState<Me | undefined>(undefined);
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const sb = supabaseBrowser();
    const load = async (uid: string | undefined, email: string | undefined) => {
      if (!uid) return setMe(null);
      const { data } = await sb.from('profiles').select('display_name').eq('id', uid).maybeSingle();
      setMe({ name: firstName((data?.display_name as string | null) ?? null, email) });
    };
    sb.auth.getSession().then(({ data }) => load(data.session?.user.id, data.session?.user.email ?? undefined));
    const { data: sub } = sb.auth.onAuthStateChange((_e, s) => { load(s?.user.id, s?.user.email ?? undefined); });
    return () => sub.subscription.unsubscribe();
  }, []);

  useEffect(() => {
    if (!open) return;
    const close = (e: MouseEvent | KeyboardEvent) => {
      if (e instanceof KeyboardEvent ? e.key === 'Escape' : !box.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener('mousedown', close);
    document.addEventListener('keydown', close);
    return () => { document.removeEventListener('mousedown', close); document.removeEventListener('keydown', close); };
  }, [open]);

  if (me === undefined) return <span className="me-slot" aria-hidden="true" />;
  if (!me) return <a className="btn btn-small btn-ghost login-btn" href={localePath(lang, '/login')}>{t.nav.login}</a>;

  const initial = (me.name[0] || '✦').toUpperCase();
  return (
    <div className="me" ref={box}>
      <button type="button" className="me-btn" aria-haspopup="menu" aria-expanded={open} onClick={() => setOpen((o) => !o)}
        aria-label={t.nav.signedInAs.replace('{name}', me.name || t.acct.myAccount)}>
        <span className="me-dot" aria-hidden="true">{initial}</span>
        {me.name && <span className="me-name">{me.name}</span>}
        <span className="me-caret" aria-hidden="true">▾</span>
      </button>
      {open && (
        <div className="me-menu" role="menu">
          <a role="menuitem" href={localePath(lang, '/account')}>{t.acct.myAccount}</a>
          <form method="post" action={`/auth/signout?lang=${lang}`}>
            <button role="menuitem" type="submit">{t.nav.logout}</button>
          </form>
        </div>
      )}
    </div>
  );
}
