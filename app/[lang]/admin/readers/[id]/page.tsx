import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { isLocale } from '../../../../../lib/i18n';
import { supabaseAdmin } from '../../../../../lib/supabase/admin';
import { READER_COLUMNS, adminKey, adminKeyOk, profileUrl, type Reader } from '../../../../../lib/readers';
import ReaderProfileView from '../../../../../components/ReaderProfileView';
import { OFFER_COLUMNS, adminBookingKey, type Offer } from '../../../../../lib/bookings';

// AstrologyBird's review page, opened from the review e-mail. The signed key in the link
// is the login. "all" lists every profile that waits for review.
export const dynamic = 'force-dynamic';
export const metadata: Metadata = { robots: { index: false, follow: false }, title: 'Reader review · AstrologyBird' };

const DONE: Record<string, string> = {
  approved: 'Approved. The profile is live and the reader got an e-mail.',
  declined: 'Marked as not a match. The reader got a kind e-mail.',
  paused: 'Taken offline. The reader was not e-mailed.',
  nooffers: 'This profile has no offers yet, so it can’t go live.',
};

export default async function ReviewPage({ params, searchParams }: {
  params: Promise<{ lang: string; id: string }>;
  searchParams: Promise<{ k?: string; done?: string }>;
}) {
  const { lang, id } = await params;
  const { k, done } = await searchParams;
  if (!isLocale(lang) || !adminKeyOk(id, k)) notFound();
  const admin = supabaseAdmin();
  if (!admin) return <main className="hero"><p className="lead">Supabase is not configured.</p></main>;

  if (id === 'all') {
    const { data } = await admin.from('readers').select(READER_COLUMNS).in('status', ['review', 'listed', 'paused', 'draft']).order('submitted_at', { ascending: false, nullsFirst: false });
    const rows = (data as Reader[] | null) ?? [];
    const group = (s: Reader['status']) => rows.filter((r) => r.status === s);
    const Section = ({ title, list }: { title: string; list: Reader[] }) => (
      <section className="card review-list">
        <h2>{title} <span className="hint">({list.length})</span></h2>
        {list.length === 0 ? <p className="hint">Nobody.</p> : (
          <ul>
            {list.map((r) => <li key={r.id}><a href={`/admin/readers/${r.id}?k=${adminKey(r.id)}`}>{r.display_name}</a>{r.tagline ? <span className="hint"> · {r.tagline}</span> : null}</li>)}
          </ul>
        )}
      </section>
    );
    return (
      <main className="review">
        <section className="hero"><div className="eyebrow">Readers</div><h1>Review</h1></section>
        <Section title="Waiting for your OK" list={group('review')} />
        <Section title="Live" list={group('listed')} />
        <Section title="Offline" list={group('paused')} />
        <Section title="Still setting up their profile" list={group('draft')} />
        <p className="hint" style={{ textAlign: 'center' }}><a href={`/admin/bookings/all?k=${adminBookingKey('all')}`}>Bookings, KOR counter and DAC7</a></p>
      </main>
    );
  }

  const { data } = await admin.from('readers').select(READER_COLUMNS).eq('id', id).maybeSingle();
  if (!data) notFound();
  const r = data as Reader;
  const { data: priv } = await admin.from('reader_private').select('email, application_id').eq('reader_id', id).maybeSingle();
  const { data: offers } = await admin.from('reader_offers').select(OFFER_COLUMNS).eq('reader_id', id).order('position');
  const { data: app } = priv?.application_id
    ? await admin.from('reader_applications').select('website, instagram, about, sample_reading_url, created_at').eq('id', priv.application_id).maybeSingle()
    : { data: null };

  const Btn = ({ action, label, ghost }: { action: string; label: string; ghost?: boolean }) => (
    <form method="post" action="/api/admin/readers">
      <input type="hidden" name="id" value={r.id} />
      <input type="hidden" name="k" value={k} />
      <input type="hidden" name="action" value={action} />
      <button className={ghost ? 'btn btn-ghost' : 'btn'} type="submit">{label}</button>
    </form>
  );
  const STATUS: Record<Reader['status'], string> = {
    draft: 'Still setting up their profile', review: 'Waiting for your OK', listed: 'Live', paused: 'Offline', declined: 'Not a match',
  };

  return (
    <main className="review">
      <section className="hero">
        <div className="eyebrow">Reader review · {STATUS[r.status]}</div>
        {done && DONE[done] && <p className="notice review-done">{DONE[done]}</p>}
        <div className="review-actions">
          {(r.status === 'review' || r.status === 'draft') && <><Btn action="approve" label="OK, make it live" /><Btn action="decline" label="Not a match" ghost /></>}
          {r.status === 'listed' && <><a className="btn" href={profileUrl(r.slug)} target="_blank" rel="noopener">See live profile</a><Btn action="pause" label="Take offline" ghost /></>}
          {r.status === 'paused' && <Btn action="relist" label="Put back online" />}
        </div>
      </section>
      <ReaderProfileView r={r} offers={(offers ?? []) as Offer[]} bookable={r.payouts_ready} preview />
      <p className="hint" style={{ textAlign: 'center' }}>Payouts {r.payouts_ready ? 'connected' : 'not connected yet (clients can’t book until they are)'} · Reader agreement {r.agreed_terms_at ? 'accepted' : 'not accepted'}</p>
      <section className="card review-app">
        <h3>From the application</h3>
        <dl className="reader-facts">
          <div><dt>E-mail</dt><dd>{priv?.email ?? '-'}</dd></div>
          {app?.website && <div><dt>Website</dt><dd>{app.website}</dd></div>}
          {app?.instagram && <div><dt>Instagram / TikTok</dt><dd>{app.instagram}</dd></div>}
          {app?.sample_reading_url && <div><dt>Sample reading</dt><dd>{/^https?:\/\//i.test(app.sample_reading_url) ? <a href={app.sample_reading_url} target="_blank" rel="noopener noreferrer">{app.sample_reading_url}</a> : app.sample_reading_url}</dd></div>}
        </dl>
        {app?.about && <p className="reader-bio">{app.about}</p>}
      </section>
      <p className="hint" style={{ textAlign: 'center' }}><a href={`/admin/readers/all?k=${adminKey('all')}`}>All readers</a></p>
    </main>
  );
}
