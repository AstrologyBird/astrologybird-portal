'use client';

import { useEffect, useState } from 'react';
import { supabaseBrowser } from '../lib/supabase/browser';
import { localePath, type Dictionary, type Locale } from '../lib/i18n';

/** Header button: "My account" when signed in, otherwise the sign-up call to action. Only shown once accounts are open. */
export default function AccountLink({ lang, t }: { lang: Locale; t: Dictionary }) {
  const [signedIn, setSignedIn] = useState(false);
  useEffect(() => {
    const sb = supabaseBrowser();
    sb.auth.getSession().then(({ data }) => setSignedIn(Boolean(data.session)));
    const { data: sub } = sb.auth.onAuthStateChange((_e, session) => setSignedIn(Boolean(session)));
    return () => sub.subscription.unsubscribe();
  }, []);
  if (signedIn) return <a className="btn btn-small" href={localePath(lang, '/account')}>{t.acct.myAccount}</a>;
  return <a className="btn btn-small" data-badge={t.nav.freeBadge} href={localePath(lang, '/login')}>{t.nav.account}</a>;
}
