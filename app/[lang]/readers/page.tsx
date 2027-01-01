import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { isLocale } from '../../../lib/i18n';
import { supabaseAdmin } from '../../../lib/supabase/admin';
import { waitingCount } from '../../../lib/questions';

// All live readers. In the menu, not indexed until bookings open.
export const dynamic = 'force-dynamic';
export const metadata: Metadata = { robots: { index: false }, title: 'Readers · AstrologyBird' };

export default async function ReadersPage({ params }: { params: Promise<{ lang: string }> }) {
  const { lang } = await params;
  if (!isLocale(lang)) notFound();
  const admin = supabaseAdmin();
  const { data } = admin
    ? await admin.from('readers').select('slug, display_name, tagline, photo_url, modalities, price_from_eur').eq('status', 'listed').order('reviewed_at', { ascending: true })
    : { data: [] };
  const rows = data ?? [];
  const waiting = admin ? await waitingCount(admin) : 0;
  return (
    <main>
      <section className="hero">
        <h1>Ask a reader.</h1>
        <p className="lead">Real people who read cards and charts. Booking isn't open yet.</p>
        <p style={{ marginTop: 16 }}><a className="btn btn-small" data-badge="Free" href="/questions">Ask them a question</a></p>
        {waiting > 0 && <p className="hint">{waiting === 1 ? '1 question is' : `${waiting} questions are`} waiting for an answer.</p>}
      </section>
      {rows.length === 0 ? <p className="lead" style={{ textAlign: 'center' }}>No readers listed yet.</p> : (
        <div className="reader-grid">
          {rows.map((r) => (
            <a key={r.slug} className="card reader-tile" href={`/readers/${r.slug}`}>
              {r.photo_url
                ? // eslint-disable-next-line @next/next/no-img-element
                  <img className="reader-photo" src={r.photo_url} alt="" width={96} height={96} />
                : <div className="reader-photo reader-photo-empty" aria-hidden="true">✦</div>}
              <div>
                <strong>{r.display_name}</strong>
                {r.tagline && <p className="hint">{r.tagline}</p>}
                <p className="hint">{(r.modalities as string[]).join(' · ')}{r.price_from_eur != null ? ` · from €${Number(r.price_from_eur).toFixed(0)}` : ''}</p>
              </div>
            </a>
          ))}
        </div>
      )}
    </main>
  );
}
