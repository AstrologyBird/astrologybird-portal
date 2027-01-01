import { niceName } from '../../../lib/names';
import type { Metadata } from 'next';
import { notFound, redirect } from 'next/navigation';
import { getDictionary, isLocale, localePath } from '../../../lib/i18n';
import { supabaseServer } from '../../../lib/supabase/server';
import type { PersonRow, ProfileRow } from '../../../lib/people';
import AccountClient from '../../../components/AccountClient';
import { supabaseAdmin } from '../../../lib/supabase/admin';
import { STATUS_SHORT, money } from '../../../lib/bookings-shared';
import type { BookingStatus } from '../../../lib/bookings';

export const metadata: Metadata = { robots: { index: false } };
export const dynamic = 'force-dynamic';

export default async function AccountPage({ params }: { params: Promise<{ lang: string }> }) {
  const { lang } = await params;
  if (!isLocale(lang)) notFound();
  const t = getDictionary(lang);
  const supabase = await supabaseServer();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect(`${localePath(lang, '/login')}?next=${encodeURIComponent(localePath(lang, '/account'))}`);

  const [{ data: profile }, { data: people }] = await Promise.all([
    supabase.from('profiles').select('*').eq('id', user.id).maybeSingle(),
    supabase.from('people').select('*').order('created_at'),
  ]);
  // Readings booked with a reader (only the server can read bookings).
  const { data: bookings } = await (supabaseAdmin()?.from('bookings').select('id, title, price_cents, status, readers(display_name)')
    .eq('client_id', user.id).neq('status', 'pending_payment').order('created_at', { ascending: false }).limit(20) ?? Promise.resolve({ data: null }));

  return (
    <main>
      <section className="hero">
        <div className="eyebrow">{t.acct.myAccount}</div>
        <h1>{profile?.display_name ? t.acct.hi.replace('{name}', niceName(profile.display_name)) : t.acct.accountTitle}</h1>
        <p className="lead">{t.acct.signedInAs} {user.email}</p>
      </section>
      {bookings && bookings.length > 0 && (
        <section className="card reader-bookings">
          <h2>{lang === 'nl' ? 'Je readings' : 'Your readings'}</h2>
          <ul>
            {bookings.map((b) => (
              <li key={b.id as string}>
                <a href={`/bookings/${b.id}`}>{b.title as string}</a>
                <span className="hint"> · {((b.readers as unknown as { display_name: string } | null)?.display_name) ?? ''} · {money(b.price_cents as number)} · {STATUS_SHORT[b.status as BookingStatus]}</span>
              </li>
            ))}
          </ul>
        </section>
      )}
      <AccountClient
        lang={lang}
        t={t}
        userId={user.id}
        initialProfile={(profile as ProfileRow | null) ?? { id: user.id, display_name: null, locale: lang, birth_date: null, birth_time: null, time_unknown: false, place_name: null, lat: null, lon: null, timezone: null, house_system: 'placidus', digest_opt_in: false, digest_hour: 7 }}
        initialPeople={(people as PersonRow[] | null) ?? []}
      />
    </main>
  );
}
