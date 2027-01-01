// Local preview with sample people, for design work without signing in.
// Never available in production.
import { notFound } from 'next/navigation';
import { getDictionary, isLocale } from '../../../../lib/i18n';
import type { PersonRow, ProfileRow } from '../../../../lib/people';
import { loadSky } from '../../../../lib/constellation-server';
import ConstellationSky from '../../../../components/ConstellationSky';
import MembershipClient from '../../../../components/MembershipClient';
import AccountClient from '../../../../components/AccountClient';
import ClubChat from '../../../../components/ClubChat';
import ReaderEditor from '../../../../components/ReaderEditor';
import ReaderProfileView from '../../../../components/ReaderProfileView';
import { CRAFTS, LANGUAGES, type Reader } from '../../../../lib/readers';

export const dynamic = 'force-dynamic';

const PROFILE: ProfileRow = {
  id: 'preview', display_name: null, locale: 'en', birth_date: '1994-08-17', birth_time: '23:10', time_unknown: false,
  place_name: 'Amsterdam', lat: 52.37, lon: 4.9, timezone: 'Europe/Amsterdam', house_system: 'placidus', digest_opt_in: false, digest_hour: 7,
};
const person = (id: string, name: string, relation: string, birth_date: string, birth_time: string | null, place_name: string, lat: number, lon: number, timezone: string): PersonRow =>
  ({ id, name, relation, birth_date, birth_time, time_unknown: birth_time === null, place_name, lat, lon, timezone });
const PEOPLE: PersonRow[] = [
  person('p1', 'Sam', 'partner', '1992-02-03', '07:45', 'Utrecht', 52.09, 5.12, 'Europe/Amsterdam'),
  person('p2', 'Noor', 'best friend', '1995-11-21', '14:20', 'Rotterdam', 51.92, 4.48, 'Europe/Amsterdam'),
  person('p3', 'Mila', 'sister', '1998-05-09', null, 'Amsterdam', 52.37, 4.9, 'Europe/Amsterdam'),
  person('p4', 'Jules', 'ex', '1993-07-28', '02:05', 'Antwerp', 51.22, 4.4, 'Europe/Brussels'),
  person('p5', 'Robin', 'mother', '1966-03-14', '10:30', 'Groningen', 53.22, 6.57, 'Europe/Amsterdam'),
];

export default async function Preview({ params }: { params: Promise<{ lang: string; view: string }> }) {
  if (process.env.NODE_ENV === 'production') notFound();
  const { lang, view } = await params;
  if (!isLocale(lang)) notFound();
  const t = getDictionary(lang);

  if (view === 'reader' || view === 'reader-public') {
    const r: Reader = {
      id: '00000000-0000-0000-0000-000000000000', slug: 'luna-reads', display_name: 'Luna Vermeer', tagline: 'Tarot for the decisions you keep postponing',
      bio: 'I read for people who already know the answer but need to hear it out loud. Sessions are 45 minutes on video, cards on the table, no fortune telling.',
      photo_url: null, modalities: ['Tarot', 'Astrology'], languages: ['EN', 'NL'], timezone: 'Europe/Amsterdam', booking_url: 'https://example.com/book',
      price_from_eur: 45, founding: true, bird_certified: false, status: 'draft', submitted_at: null, reviewed_at: null,
    };
    if (view === 'reader-public') return <main className="reader-page"><ReaderProfileView r={{ ...r, status: 'listed' }} /></main>;
    return <main><ReaderEditor token="preview" initial={r} crafts={CRAFTS} languages={LANGUAGES} portal="https://app.astrologybird.com" /></main>;
  }
  if (view === 'constellation') {
    const sky = await loadSky(PROFILE, PEOPLE, false, t.con.you);
    return <main><section className="hero"><div className="eyebrow">{t.con.eyebrow}</div><h1>{t.con.title}</h1><p className="lead">{t.con.lead}</p></section><ConstellationSky lang={lang} t={t} initial={sky!} /></main>;
  }
  if (view === 'membership' || view === 'member') {
    const row = view === 'member' ? { status: 'active' as const, plan: 'yearly' as const, current_period_end: '2027-12-03T12:00:00Z', stripe_customer_id: 'cus_preview' } : null;
    return <main><section className="hero"><div className="eyebrow">{t.mem.eyebrow}</div><h1>{t.mem.title}</h1><p className="lead">{t.mem.lead}</p></section><MembershipClient lang={lang} t={t} row={row} open welcome={false} /></main>;
  }
  if (view === 'account') {
    return <main><section className="hero"><div className="eyebrow">{t.acct.myAccount}</div><h1>{t.acct.hi.replace('{name}', 'Luna')}</h1><p className="lead">{t.acct.signedInAs} luna@example.com</p></section><AccountClient lang={lang} t={t} userId="preview" initialProfile={{ ...PROFILE, display_name: 'Luna' }} initialPeople={PEOPLE} /></main>;
  }
  if (view === 'club') {
    // The chat polls /api/lounge; for a design preview, mock that in the browser.
    return <main><section className="hero club-hero"><div className="eyebrow">{t.lounge.eyebrow}</div><h1>{t.lounge.title}</h1><p className="lead">{t.lounge.lead}</p></section><ClubChat lang={lang} t={t} membershipOpen /></main>;
  }
  notFound();
}
