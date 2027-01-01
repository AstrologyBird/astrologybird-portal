import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { isLocale } from '../../../lib/i18n';
import { supabaseAdmin } from '../../../lib/supabase/admin';
import { CRAFTS, LANGUAGES, PORTAL, readerByToken } from '../../../lib/readers';
import { BOOKING_COLUMNS, OFFER_COLUMNS, eur, feeLabel, readerKey, sweep, type Booking, type Offer } from '../../../lib/bookings';
import { PAYOUT_COUNTRIES, refreshPayouts } from '../../../lib/reader-payouts';
import { STATUS_SHORT } from '../../../lib/bookings-shared';
import ReaderEditor from '../../../components/ReaderEditor';
import ReaderTaxForm from '../../../components/ReaderTaxForm';
import { waitingCount } from '../../../lib/questions';

// A reader's own profile and bookings, opened through the private link from their welcome e-mail.
export const dynamic = 'force-dynamic';
export const metadata: Metadata = { robots: { index: false, follow: false }, title: 'Your reader profile · AstrologyBird', referrer: 'no-referrer' };

export default async function ReaderEditPage({ params, searchParams }: { params: Promise<{ lang: string }>; searchParams: Promise<{ t?: string }> }) {
  const { lang } = await params;
  const { t } = await searchParams;
  if (!isLocale(lang)) notFound();
  const admin = supabaseAdmin();
  const found = admin ? await readerByToken(admin, t) : null;
  if (!admin || !found || !t) {
    return (
      <main>
        <section className="hero">
          <div className="eyebrow">Reader profile</div>
          <h1>This link doesn&rsquo;t work.</h1>
          <p className="lead">Use the newest link from your AstrologyBird e-mail. Lost it? Apply again with the same e-mail address and we send you a new one.</p>
          <p style={{ marginTop: 20 }}><a className="btn" href="https://www.astrologybird.com/read-with-us">Get a new link</a></p>
        </section>
      </main>
    );
  }
  const { data: acct } = await admin.from('readers').select('id, stripe_account_id, payouts_ready').eq('id', found.reader.id).single();
  const ready = acct ? await refreshPayouts(admin, acct) : false;
  await sweep(admin);
  const [{ data: offers }, { data: bookings }, { data: tax }] = await Promise.all([
    admin.from('reader_offers').select(OFFER_COLUMNS).eq('reader_id', found.reader.id).order('position'),
    admin.from('bookings').select(BOOKING_COLUMNS).eq('reader_id', found.reader.id).neq('status', 'pending_payment').order('created_at', { ascending: false }).limit(50),
    admin.from('reader_private').select('legal_name, address, birth_date, tin, tin_country, vat_id, business_number, iban, tax_saved_at').eq('reader_id', found.reader.id).single(),
  ]);
  const waiting = found.reader.status === 'listed' ? await waitingCount(admin) : 0;
  const v = (k: string) => ((tax as Record<string, string | null> | null)?.[k] ?? '');
  const list = (bookings ?? []) as Booking[];
  return (
    <main>
      {list.length > 0 && (
        <section className="card reader-bookings">
          <h2>Your bookings</h2>
          <ul>
            {list.map((b) => (
              <li key={b.id}>
                <a href={`/reader/booking/${b.id}?k=${readerKey(b.id)}`}>{b.client_name} · {b.title}</a>
                <span className="hint"> · {eur(b.price_cents)} · {STATUS_SHORT[b.status]}</span>
              </li>
            ))}
          </ul>
        </section>
      )}
      {found.reader.status === 'listed' && (
        <section className="card reader-bookings">
          <h2>{waiting > 0 ? `${waiting === 1 ? '1 question is' : `${waiting} questions are`} waiting for a reader` : 'Questions from clients'}</h2>
          <p className="hint" style={{ margin: '0 0 12px' }}>Answer for free. Your name, photo and profile show with every answer, so the person who asked can find you. Sign in with the e-mail address you applied with.</p>
          <a className="btn btn-small" href="/questions">Answer a question</a>
        </section>
      )}
      <section className="card reader-bookings">
        <h2>Your chart library</h2>
        <p className="hint" style={{ margin: '0 0 12px' }}>Keep your clients&rsquo; charts in one place: search, tags, notes, CSV import. Sign in with the e-mail address you applied with.</p>
        <a className="btn btn-small" href="/library">Open chart library</a>
      </section>
      <ReaderEditor
        token={t} initial={{ ...found.reader, payouts_ready: ready }} initialOffers={(offers ?? []) as Offer[]}
        crafts={CRAFTS} languages={LANGUAGES} countries={PAYOUT_COUNTRIES} portal={PORTAL} fee={feeLabel()}
      />
      <div className="reader-tax-wrap">
        <ReaderTaxForm
          token={t} saved={Boolean(tax?.tax_saved_at)} countries={PAYOUT_COUNTRIES}
          initial={{ legal_name: v('legal_name'), address: v('address'), birth_date: v('birth_date'), tin: v('tin'), tin_country: v('tin_country') || found.reader.country || 'NL', vat_id: v('vat_id'), business_number: v('business_number'), iban: v('iban') }}
        />
      </div>
    </main>
  );
}
