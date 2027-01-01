'use client';

import { usePathname } from 'next/navigation';
import { localePath, type Locale } from '../lib/i18n';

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
export type NavItem = { path: string; label: string; href?: string };

/** Main navigation: the tools, with the current one marked. */
export function NavLinks({ lang, items, label }: { lang: Locale; items: NavItem[]; label: string }) {
  const current = basePath(usePathname());
  return (
    <nav className="mainnav" aria-label={label}>
      {items.map((item) => {
        const active = !item.href && (item.path === '/' ? current === '/' : current === item.path || current.startsWith(`${item.path}/`));
        return (
          <a key={item.path} className="navlink" href={item.href ?? localePath(lang, item.path)} aria-current={active ? 'page' : undefined}>
            {item.label}
          </a>
        );
      })}
    </nav>
  );
}

/** Language choice, kept apart from the navigation. Stays on the same page. */
export function LangSwitch({ lang, label }: { lang: Locale; label: string }) {
  const path = basePath(usePathname());
  return (
    <span className="lang" role="group" aria-label={label}>
      <a href={localePath('en', path)} hrefLang="en" aria-current={lang === 'en' ? 'true' : undefined}>English</a>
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
