// Local preview with sample people, for design work without signing in.
// Never available in production.
import type { Booking, BookingMessage, Offer } from '../../../../lib/bookings';
import { feeFor, feeLabel } from '../../../../lib/bookings';
import BookingView from '../../../../components/BookingView';
import BookForm from '../../../../components/BookForm';
import { PAYOUT_COUNTRIES } from '../../../../lib/reader-payouts';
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
import ChartLibrary from '../../../../components/ChartLibrary';
import { AskForm, QuestionList } from '../../../../components/QuestionsClient';
import type { FeedQuestion } from '../../../../lib/questions';
import { libraryText } from '../../../../lib/library-i18n';
import type { LibraryRow } from '../../../../lib/library';
import { famousRows } from '../../../../lib/famous';
import '../../../library.css';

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
      photo_url: null, modalities: ['Tarot', 'Astrology'], languages: ['EN', 'NL'], timezone: 'Europe/Amsterdam', booking_url: null,
      price_from_eur: 25, founding: true, bird_certified: false, status: 'draft', submitted_at: null, reviewed_at: null,
      payouts_ready: view === 'reader-public', country: 'NL', agreed_terms_at: null,
    };
    const offers: Offer[] = [
      { id: '11111111-1111-1111-1111-111111111111', reader_id: r.id, kind: 'live', title: 'You + them, on the table', description: 'Your synastry and three cards', minutes: 45, price_cents: 5500, active: true, position: 0, place: null },
      { id: '22222222-2222-2222-2222-222222222222', reader_id: r.id, kind: 'written', title: 'The late-night question', description: 'One question, answered in writing within 3 days', minutes: null, price_cents: 2500, active: true, position: 1, place: null },
      { id: '44444444-4444-4444-4444-444444444444', reader_id: r.id, kind: 'in_person', title: 'Cards on a real table', description: 'An hour with your chart and the deck', minutes: 60, price_cents: 7000, active: true, position: 2, place: 'Utrecht' },
    ];
    if (view === 'reader-public') return <main className="reader-page"><ReaderProfileView r={{ ...r, status: 'listed' }} offers={offers} bookable /></main>;
    return <main><ReaderEditor token="preview" initial={r} initialOffers={offers} crafts={CRAFTS} languages={LANGUAGES} countries={PAYOUT_COUNTRIES} portal="https://app.astrologybird.com" fee={feeLabel()} /></main>;
  }
  if (view === 'booking-reader' || view === 'booking-client' || view === 'book' || view === 'booking-inperson-reader' || view === 'booking-inperson-client') {
    if (view === 'book') return <main className="booking-page"><section className="hero"><div className="eyebrow">45 min · live video · €55</div><h1>You + them, on the table</h1><p className="lead">with Luna Vermeer</p></section><BookForm offerId="x" kind="live" readerFirst="Luna" price="€55" defaultName="Sam" /></main>;
    const b: Booking = {
      id: '33333333-3333-3333-3333-333333333333', reader_id: 'r', offer_id: null, client_id: '', client_name: 'Sam', kind: 'live', title: 'You + them, on the table', minutes: 45,
      price_cents: 5500, fee_cents: null, status: 'requested', question: 'He texted again after three months. Is this Venus retrograde or is he actually back?', preferred_times: 'Weekday evenings after 20:00',
      scheduled_at: null, reading: null, issue_note: null, payment_intent_id: null, charge_id: null, transfer_id: null, refund_id: null, video_room: null, place: null, meeting_address: null,
      requested_at: null, accepted_at: null, delivered_at: null, completed_at: null, created_at: '2027-01-01T12:00:00Z',
    };
    const msgs: BookingMessage[] = [{ id: 1, sender: 'client', body: 'Sunday works too if that’s easier!', created_at: '2027-01-01T12:05:00Z' }];
    const ip: Booking = { ...b, kind: 'in_person', title: 'Cards on a real table', minutes: 60, price_cents: 7000, place: 'Utrecht' };
    if (view === 'booking-inperson-reader') return <main className="booking-page"><BookingView role="reader" booking={ip} messages={msgs} otherName="Sam" k="x" fee={feeFor(7000)} /></main>;
    if (view === 'booking-inperson-client') return <main className="booking-page"><BookingView role="client" booking={{ ...ip, status: 'accepted', scheduled_at: '2027-01-05T19:30:00Z', meeting_address: 'Café De Zaak, Korte Minrebroederstraat 9, Utrecht' }} messages={msgs} otherName="Luna Vermeer" /></main>;
    return <main className="booking-page">{view === 'booking-reader'
      ? <BookingView role="reader" booking={b} messages={msgs} otherName="Sam" k="x" fee={feeFor(5500)} />
      : <BookingView role="client" booking={{ ...b, status: 'accepted', scheduled_at: '2027-01-05T19:30:00Z' }} messages={[...msgs, { id: 2, sender: 'system', body: 'Accepted. The session is on Tuesday 5 January 2027 at 20:30 CET.', created_at: '2027-01-01T13:00:00Z' }]} otherName="Luna Vermeer" />}</main>;
  }
  if (view === 'questions' || view === 'questions-reader') {
    const luna = { id: 'r1', slug: 'luna-vermeer', display_name: 'Luna Vermeer', photo_url: null, modalities: ['Astrology', 'Tarot'], bookable: false };
    const items: FeedQuestion[] = [
      { id: 3, topic: 'love', body: 'We broke up in October and he still watches every story I post. Is this over, or is something still open between us?', created_at: new Date(Date.now() - 3 * 3600_000).toISOString(), mine: false, answers: [] },
      { id: 2, topic: 'self', body: 'Saturn return started and everything feels heavy. What is it asking of me?', created_at: '2026-12-30T21:10:00Z', mine: false, answers: [
        { id: 9, created_at: '2026-12-31T09:00:00Z', reader: luna, body: 'Saturn returns feel like a wall, but they are more like a doorway with a high step. It asks what you built because it was expected, and what you build because it is yours. Look at the house Saturn sits in: that is where the clearing-out happens first.' },
      ] },
      { id: 1, topic: 'work', body: 'I got two job offers. One is safe, one scares me. Which one fits my chart?', created_at: '2026-12-29T19:00:00Z', mine: false, answers: [
        { id: 8, created_at: '2026-12-30T10:00:00Z', reader: { ...luna, id: 'r3', slug: 'mira', display_name: 'Mira Storm', modalities: ['Tarot'] }, body: 'I pulled the Eight of Pentacles and the Fool for you. The safe one builds skill, the scary one builds you. Ask which fear is about the job and which is about being seen.' },
      ] },
    ];
    const reader = view === 'questions-reader';
    const lng = lang as 'en' | 'nl';
    return (
      <main className="questions-page">
        <section className="hero"><h1>{lng === 'nl' ? 'Vraag het de readers.' : 'Ask the readers.'}</h1><p className="lead">{lng === 'nl' ? 'Echte readers antwoorden, gratis.' : 'Real readers answer, for free.'}</p></section>
        {reader
          ? <section className="q-reader"><strong>1 question is waiting for an answer.</strong><span>Your photo and profile show with every answer.</span></section>
          : <AskForm lang={lng} min={15} max={600} />}
        <QuestionList lang={lng} items={items} readerId={reader ? 'r2' : null} signedIn min={40} max={2000} profileBase="" />
        {!reader && <section className="q-join"><p><strong>Do you read cards or charts?</strong>1 person is waiting for an answer.</p><a className="btn btn-small" href="#">Become a reader</a></section>}
      </main>
    );
  }
  if (view === 'constellation') {
    const sky = await loadSky(PROFILE, PEOPLE, false, t.con.you);
    return <main><section className="hero"><div className="eyebrow">{t.con.eyebrow}</div><h1>{t.con.title}</h1><p className="lead">{t.con.lead}</p></section><ConstellationSky lang={lang} t={t} initial={sky!} /></main>;
  }
  if (view === 'membership' || view === 'member') {
    const row = view === 'member' ? { status: 'active' as const, plan: 'yearly' as const, current_period_end: '2027-12-03T12:00:00Z', stripe_customer_id: 'cus_preview' } : null;
    return <main><section className="hero"><div className="eyebrow">{t.mem.eyebrow}</div><h1>{t.mem.title}</h1><p className="lead">{t.mem.lead}</p></section><MembershipClient lang={lang} t={t} row={row} open welcome={false} /></main>;
  }
  if (view === 'library' || view === 'library-empty' || view === 'library-famous') {
    const l = libraryText(lang);
    const extra: Partial<LibraryRow>[] = [
      { kind: 'person', tags: ['client', '2027'], notes: 'Saturn return coming up. Wants to talk about leaving her job; look at the 10th house next time.', rodden: 'A', sun_sign: 'aquarius', moon_sign: 'leo', asc_sign: 'cancer' },
      { kind: 'person', tags: ['client'], notes: null, rodden: 'AA', sun_sign: 'scorpio', moon_sign: 'pisces', asc_sign: 'virgo' },
      { kind: 'person', tags: ['family'], notes: null, rodden: 'X', sun_sign: 'taurus', moon_sign: 'gemini', asc_sign: null },
      { kind: 'person', tags: ['client', 'twin flame'], notes: 'Came for synastry with Sam.', rodden: 'B', sun_sign: 'leo', moon_sign: 'capricorn', asc_sign: 'gemini' },
      { kind: 'person', tags: ['family'], notes: null, rodden: null, sun_sign: 'pisces', moon_sign: 'aries', asc_sign: 'taurus' },
    ];
    const rows: LibraryRow[] = view === 'library-empty' ? [] : [
      ...PEOPLE.map((p, i) => ({ ...p, ...extra[i], created_at: `2027-01-0${i + 1}T10:00:00Z`, collection: null, collection_key: null }) as LibraryRow),
      ...(view === 'library-famous' ? famousRows('preview', l.famousTag, new Set()).slice(0, 6).map((f, i) => ({ ...f, id: `f${i}`, created_at: '2027-01-07T10:00:00Z' }) as unknown as LibraryRow) : []),
      { id: 'e1', name: 'Shop opening', relation: null, birth_date: '2027-03-20', birth_time: '09:00', time_unknown: false, place_name: 'Haarlem, Netherlands', lat: 52.38, lon: 4.64, timezone: 'Europe/Amsterdam', kind: 'event', tags: ['client'], notes: null, rodden: 'AA', sun_sign: 'aries', moon_sign: 'virgo', asc_sign: 'taurus', created_at: '2027-01-06T10:00:00Z', collection: null, collection_key: null },
    ];
    return (
      <main>
        <section className="hero lib-hero"><div className="eyebrow">{l.eyebrow}</div><h1>{l.title}</h1><p className="lead">{l.lead}</p></section>
        <ChartLibrary lang={lang} t={t} l={l} userId="preview" initialRows={rows} max={5000} hasMe />
      </main>
    );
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
