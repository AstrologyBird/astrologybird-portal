import type { Dictionary, Locale } from '../lib/i18n';
import { localePath } from '../lib/i18n';
import { ACCOUNTS_OPEN } from '../lib/supabase/config';

/** Small break between chart parts: the way into Night Owls. */
export default function ClubCta({ lang, t, waitlistUrl }: { lang: Locale; t: Dictionary; waitlistUrl: string }) {
  const c = t.clubCta;
  return (
    <aside className="card club-cta" aria-label={c.title}>
      <div className="club-cta-clock" aria-hidden="true">11:00<span>PM</span></div>
      <div className="club-cta-copy">
        <h3>{c.title}</h3>
        <p>{c.text}</p>
      </div>
      {ACCOUNTS_OPEN
        ? <a className="btn" data-badge={t.nav.clubBadge} href={localePath(lang, '/club')}>{c.cta}</a>
        : <a className="btn btn-ghost" href={waitlistUrl}>{c.ctaSoon}</a>}
    </aside>
  );
}
