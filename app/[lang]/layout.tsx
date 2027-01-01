import type { Metadata, Viewport } from 'next';
import { notFound } from 'next/navigation';
import { LOCALES, getDictionary, isLocale, localePath } from '../../lib/i18n';
import AccountLink from '../../components/AccountLink';
import { FooterClub, LangSwitch, NavLinks } from '../../components/SiteNav';
import { ACCOUNTS_OPEN } from '../../lib/supabase/config';
import { APP_URL } from '../../lib/seo';
import '../globals.css';

const SITE = 'https://www.astrologybird.com';

// Google Tag Manager loads from /consent.js, and only after the visitor says yes.
// It never loads on pages with account data, chat or sign-in, or with ids in the URL.
const CONSENT_CONFIG = `window.AB_CONSENT=${JSON.stringify({
  blockedPaths: ['/account', '/library', '/club', '/bird', '/login', '/constellation', '/unsubscribed', '/preview', '/auth', '/admin', '/reader', '/bookings'],
  allowedParams: ['welcome', 'canceled', 'lang', 'offer'],
})};`;

export const dynamicParams = false;
export function generateStaticParams() {
  return LOCALES.map((lang) => ({ lang }));
}

export async function generateMetadata({ params }: { params: Promise<{ lang: string }> }): Promise<Metadata> {
  const { lang } = await params;
  if (!isLocale(lang)) return {};
  const t = getDictionary(lang);
  return {
    metadataBase: new URL(APP_URL),
    title: t.meta.title,
    description: t.meta.description,
    icons: { icon: '/favicon.ico', apple: '/apple-touch-icon.png' },
    openGraph: { siteName: 'AstrologyBird', locale: lang === 'nl' ? 'nl_NL' : 'en_GB', images: [{ url: '/social-preview.jpg', width: 1200, height: 630, alt: 'AstrologyBird: Night owl questions.' }] },
    twitter: { card: 'summary_large_image', images: ['/social-preview.jpg'] },
  };
}

export const viewport: Viewport = { themeColor: '#0e1630' };

export default async function LangLayout({ children, params }: { children: React.ReactNode; params: Promise<{ lang: string }> }) {
  const { lang } = await params;
  if (!isLocale(lang)) notFound();
  const t = getDictionary(lang);
  return (
    <html lang={lang}>
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="" />
        <link
          rel="stylesheet"
          href="https://fonts.googleapis.com/css2?family=Cormorant+Garamond:wght@500;600&family=Inter:wght@400;500;600&family=Noto+Sans+Symbols&family=Noto+Sans+Symbols+2&display=swap"
        />
        <script dangerouslySetInnerHTML={{ __html: CONSENT_CONFIG }} />
        <script src="/consent.js" defer />
      </head>
      <body>
        <div className="sky" aria-hidden="true" />
        <div className="wrap">
          <header className="topbar">
            <a href={lang === 'nl' ? 'https://www.astrologybird.com/nl' : 'https://www.astrologybird.com'} aria-label={t.nav.home}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src="/logo.svg" alt="AstrologyBird" width={148} height={34} />
            </a>
            <NavLinks
              lang={lang}
              label={t.nav.label}
              menuLabel={t.nav.menu}
              closeLabel={t.nav.close}
              accounts={ACCOUNTS_OPEN}
              items={[
                { path: '/relationship', label: t.nav.relationship, hint: t.nav.relationshipHint },
                { path: '/', label: t.nav.chart, hint: t.nav.chartHint, signedInLabel: t.nav.myChart, signedInHint: t.nav.myChartHint },
                { path: 'card', label: t.nav.card, hint: t.nav.cardHint, href: `${SITE}/oracle` },
                ACCOUNTS_OPEN
                  ? { path: '/club', label: t.lounge.nav, hint: t.nav.clubHint }
                  : { path: 'club', label: t.lounge.nav, hint: t.nav.clubHint, href: `${SITE}/#club` },
                { path: '/readers', label: t.nav.readers, hint: t.nav.readersHint },
                { path: '/questions', label: t.nav.questions, hint: t.nav.questionsHint },
                { path: 'read-with-us', label: t.nav.becomeReader, hint: t.nav.becomeReaderHint, href: `${SITE}/read-with-us` },
              ]}
              extra={[
                { path: 'blog', label: t.nav.blog, href: `${SITE}/blog` },
              ]}
            />
            {ACCOUNTS_OPEN && <AccountLink lang={lang} t={t} />}
          </header>
          {children}
          <footer className="footer">
            <FooterClub lang={lang} text={t.footer.club} cta={t.footer.clubCta} href={ACCOUNTS_OPEN ? undefined : `${SITE}/#club`} />
            <LangSwitch lang={lang} label={t.nav.language} />
            <span>{t.footer.privacy}</span>
            <span className="footer-links">
              <a href={localePath(lang, '/terms')}>{t.footer.terms}</a>
              <a href={localePath(lang, '/cards')}>{t.cards.all}</a>
              <a href="/compatibility">{lang === 'nl' ? 'Matches per sterrenbeeld' : 'Sign compatibility'}</a>
              <a href="/venus">{lang === 'nl' ? 'Venus per teken' : 'Venus signs'}</a>
              <a href={localePath(lang, '/privacy')}>{t.footer.privacyPolicy}</a>
              <a href={`${localePath(lang, '/privacy')}?cookies=open`}>Cookies</a>
              <a href={lang === 'nl' ? 'https://www.astrologybird.com/nl' : 'https://www.astrologybird.com'}>{t.footer.back}</a>
            </span>
          </footer>
        </div>
      </body>
    </html>
  );
}
