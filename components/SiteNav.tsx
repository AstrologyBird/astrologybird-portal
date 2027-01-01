'use client';

import { useEffect, useState } from 'react';
import { usePathname } from 'next/navigation';
import { localePath, type Locale } from '../lib/i18n';
import { supabaseBrowser } from '../lib/supabase/browser';

/**
 * The page path without its locale prefix, so "/nl/relationship" and "/relationship" both give
 * "/relationship". On the server English pages are rewritten to /en, so strip that too.
 */
function basePath(pathname: string | null): string {
  const p = pathname ?? '/';
  const m = p.match(/^\/(nl|en)(\/.*)?$/);
  return m ? m[2] || '/' : p;
}

/** `path` is a portal page; `href` is a page on the main site (astrologybird.com). */
export type NavItem = {
  path: string; label: string; href?: string; hint?: string;
  /** Shown instead of label/hint once the visitor is logged in, e.g. "My birth chart". */
  signedInLabel?: string; signedInHint?: string;
};

/**
 * Main navigation: one "Menu" button on the right (desktop and phone) that opens a clear list. Each item has a
 * plain title and a short line saying what it is; `extra` links such as "Become a reader" sit at the bottom.
 */
export function NavLinks({ lang, items, extra = [], label, menuLabel, closeLabel, accounts = false }: {
  lang: Locale; items: NavItem[]; extra?: NavItem[]; label: string; menuLabel: string; closeLabel: string; accounts?: boolean;
}) {
  const current = basePath(usePathname());
  const [open, setOpen] = useState(false);
  const [signedIn, setSignedIn] = useState(false);
  useEffect(() => {
    if (!accounts) return;
    const sb = supabaseBrowser();
    sb.auth.getSession().then(({ data }) => setSignedIn(Boolean(data.session)));
    const { data: sub } = sb.auth.onAuthStateChange((_e, s) => setSignedIn(Boolean(s)));
    return () => sub.subscription.unsubscribe();
  }, [accounts]);
  useEffect(() => {
    if (!open) return;
    const esc = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false);
    const away = (e: MouseEvent) => {
      if (!(e.target as Element | null)?.closest?.('.menu-wrap')) setOpen(false);
    };
    document.addEventListener('keydown', esc);
    document.addEventListener('click', away);
    return () => { document.removeEventListener('keydown', esc); document.removeEventListener('click', away); };
  }, [open]);
  const link = (item: NavItem, cls: string) => {
    const active = !item.href && (item.path === '/' ? current === '/' : current === item.path || current.startsWith(`${item.path}/`));
    return (
      <a key={item.path} className={cls} href={item.href ?? localePath(lang, item.path)} aria-current={active ? 'page' : undefined}>
        <span className="mobile-link-title">{(signedIn && item.signedInLabel) || item.label}</span>
        {item.hint && <span className="mobile-link-hint">{(signedIn && item.signedInHint) || item.hint}</span>}
      </a>
    );
  };
  return (
    <div className="menu-wrap">
      <button type="button" className="menu-toggle" aria-expanded={open} aria-controls="mobile-menu" onClick={() => setOpen((o) => !o)}>
        <span className="menu-toggle-bars" aria-hidden="true"><i /><i /><i /></span>
        <span className="menu-toggle-text">{open ? closeLabel : menuLabel}</span>
      </button>
      {open && (
        <nav id="mobile-menu" className="mobile-menu" aria-label={label}>
          {items.map((i) => link(i, 'mobile-link'))}
          {extra.length > 0 && <div className="mobile-extra">{extra.map((i) => link(i, 'mobile-link mobile-link-small'))}</div>}
        </nav>
      )}
    </div>
  );
}

/** Language choice, kept apart from the navigation. Stays on the same page. */
export function LangSwitch({ lang, label }: { lang: Locale; label: string }) {
  const path = basePath(usePathname());
  return (
    <span className="lang" role="group" aria-label={label}>
      <a href={path.startsWith('/horoscoop') ? '/' : localePath('en', path)} hrefLang="en" aria-current={lang === 'en' ? 'true' : undefined}>English</a>
      <span aria-hidden="true">·</span>
      <a href={localePath('nl', path)} hrefLang="nl" aria-current={lang === 'nl' ? 'true' : undefined}>Nederlands</a>
    </span>
  );
}

/** Footer call to action for the club. Hidden where the visitor is already in or joining the club. */
export function FooterClub({ lang, text, cta, href }: { lang: Locale; text: string; cta: string; href?: string }) {
  const path = basePath(usePathname());
  if (['/club', '/membership', '/bird', '/login'].some((p) => path === p || path.startsWith(`${p}/`))) return null;
  return (
    <div className="footer-club">
      <span>{text}</span>
      <a className="btn btn-small" href={href ?? localePath(lang, '/club')}>{cta}</a>
    </div>
  );
}
