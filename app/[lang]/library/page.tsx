import type { Metadata } from 'next';
import { notFound, redirect } from 'next/navigation';
import { getDictionary, isLocale, localePath } from '../../../lib/i18n';
import { supabaseServer } from '../../../lib/supabase/server';
import { LIBRARY_COLUMNS, type LibraryRow } from '../../../lib/library';
import { libraryText } from '../../../lib/library-i18n';
import ChartLibrary from '../../../components/ChartLibrary';
import '../../library.css';

// A reader's own chart file: every chart they keep, searchable, like desktop astrology software.
export const metadata: Metadata = { robots: { index: false, follow: false }, title: 'Chart library · AstrologyBird' };
export const dynamic = 'force-dynamic';

export default async function LibraryPage({ params }: { params: Promise<{ lang: string }> }) {
  const { lang } = await params;
  if (!isLocale(lang)) notFound();
  const t = getDictionary(lang);
  const l = libraryText(lang);
  const supabase = await supabaseServer();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect(`${localePath(lang, '/login')}?next=${encodeURIComponent(localePath(lang, '/library'))}`);

  const [{ data: rows }, { data: limit }, { data: profile }] = await Promise.all([
    supabase.from('people').select(LIBRARY_COLUMNS).order('created_at', { ascending: false }).limit(5000),
    supabase.rpc('my_people_limit'),
    supabase.from('profiles').select('birth_date').eq('id', user.id).maybeSingle(),
  ]);

  return (
    <main>
      <section className="hero lib-hero">
        <div className="eyebrow">{l.eyebrow}</div>
        <h1>{l.title}</h1>
        <p className="lead">{l.lead}</p>
      </section>
      <ChartLibrary
        lang={lang} t={t} l={l} userId={user.id}
        initialRows={(rows as LibraryRow[] | null) ?? []}
        max={typeof limit === 'number' ? limit : 50}
        hasMe={Boolean(profile?.birth_date)}
      />
    </main>
  );
}
