import Link from 'next/link';
import { localePath, type Dictionary, type Locale } from '../lib/i18n';
import BirdMark from './BirdMark';

/** Two clearly different things in the club: live chat with people, or the Bird (AI). */
export default function ClubWays({ lang, t, active }: { lang: Locale; t: Dictionary; active?: 'chat' | 'bird' }) {
  const w = t.ways;
  const card = (key: 'chat' | 'bird', href: string, art: React.ReactNode) => {
    const c = w[key];
    const on = active === key;
    return (
      <div className={`way way-${key}${on ? ' way-on' : ''}`}>
        <div className="way-art">{art}</div>
        <div className="way-body">
          <span className={`way-tag way-tag-${key}`}>{c.tag}</span>
          <h2>{c.title}</h2>
          <p>{c.text}</p>
          {on ? <span className="way-here">{w.here}</span> : <Link className={key === 'bird' && active === 'bird' ? 'btn' : key === 'chat' && active !== 'bird' ? 'btn' : 'btn btn-ghost'} href={localePath(lang, href)}>{c.cta}</Link>}
        </div>
      </div>
    );
  };
  const people = (
    <svg className="way-people" viewBox="0 0 120 80" aria-hidden="true">
      <rect x="6" y="10" width="64" height="28" rx="14" fill="#1A2547" stroke="#F0D38A" strokeOpacity=".5" />
      <circle cx="24" cy="24" r="3" fill="#F6F0E4" /><circle cx="38" cy="24" r="3" fill="#F6F0E4" /><circle cx="52" cy="24" r="3" fill="#F6F0E4" />
      <rect x="48" y="44" width="66" height="28" rx="14" fill="#F0D38A" />
      <rect x="60" y="55" width="42" height="6" rx="3" fill="#0E1630" opacity=".6" />
    </svg>
  );
  return (
    <section className="ways">
      {card('chat', '/club?chat=1#chat', people)}
      {card('bird', '/bird', <BirdMark />)}
    </section>
  );
}
