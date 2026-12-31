import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { isLocale } from '../../../lib/i18n';
import { supabaseAdmin } from '../../../lib/supabase/admin';
import { CRAFTS, LANGUAGES, PORTAL, readerByToken } from '../../../lib/readers';
import ReaderEditor from '../../../components/ReaderEditor';

// A reader's own profile, opened through the private link from their welcome e-mail.
export const dynamic = 'force-dynamic';
export const metadata: Metadata = { robots: { index: false, follow: false }, title: 'Your reader profile · AstrologyBird', referrer: 'no-referrer' };

export default async function ReaderEditPage({ params, searchParams }: { params: Promise<{ lang: string }>; searchParams: Promise<{ t?: string }> }) {
  const { lang } = await params;
  const { t } = await searchParams;
  if (!isLocale(lang)) notFound();
  const admin = supabaseAdmin();
  const found = admin ? await readerByToken(admin, t) : null;
  if (!found || !t) {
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
  return (
    <main>
      <ReaderEditor token={t} initial={found.reader} crafts={CRAFTS} languages={LANGUAGES} portal={PORTAL} />
    </main>
  );
}
