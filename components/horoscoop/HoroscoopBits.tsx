import type { DaySky } from '../../lib/horoscoop/daily';
import { nlSignName } from '../../lib/horoscoop/signs';

/** Today's sky: Moon aspects, Moon ingress, new/full Moon, planets changing sign or direction. */
export function SkyToday({ day }: { day: DaySky }) {
  return (
    <section className="hz-sky">
      <h2>De lucht vandaag</h2>
      <p className="hz-sky-lead">{day.phase}. De maan staat in {nlSignName(day.moonSign)}: {day.moonMood}.</p>
      {day.events.length > 0 && (
        <ul>
          {day.events.map((e) => (
            <li key={`${e.time}${e.title}`}>
              <span className="hz-time">{e.time || 'vandaag'}</span>
              <span><strong>{e.title}</strong> {e.text}</span>
            </li>
          ))}
        </ul>
      )}
      {day.retrograde.length > 0 && (
        <p className="hz-retro">Retrograde: {day.retrograde.map((p) => ({ mercury: 'Mercurius', venus: 'Venus', mars: 'Mars', jupiter: 'Jupiter', saturn: 'Saturnus', uranus: 'Uranus', neptune: 'Neptunus', pluto: 'Pluto', sun: 'Zon' } as Record<string, string>)[p]).join(', ')}.</p>
      )}
    </section>
  );
}

export function ChartCta() {
  return (
    <aside className="card love-cta">
      <h3>Dit was je zonneteken</h3>
      <p>Je eigen horoscoop laat ook je maan, je ascendant en alle planeten zien. Met je geboortetijd en plaats.</p>
      <a className="btn" data-badge="Gratis" href="/nl">Bereken mijn horoscoop</a>
      <a className="love-more" href="/nl/relationship">Of kijk hoe jullie matchen</a>
    </aside>
  );
}

export const HOROSCOOP_FAQ = [
  { q: 'Waarop is deze horoscoop gebaseerd?', a: 'Op de echte stand van de planeten vandaag, berekend met de Swiss Ephemeris voor Nederlandse tijd. Per teken kijken we in welk huis de maan, Venus en Mars vandaag staan, gerekend vanaf jouw zonneteken.' },
  { q: 'Wanneer verandert de horoscoop?', a: 'Elke dag om middernacht. De maan gaat ongeveer elke tweeënhalve dag naar een nieuw teken. De tijden in "De lucht vandaag" zijn in Nederlandse tijd.' },
  { q: 'Welk sterrenbeeld ben ik?', a: 'Je sterrenbeeld is het teken waar de zon stond toen je geboren werd. Ben je geboren op de grens van twee tekens, dan hangt het af van het jaar en het tijdstip. Bereken je horoscoop om het zeker te weten.' },
  { q: 'Is mijn zonneteken genoeg?', a: 'Voor een dagelijkse horoscoop wel. Je eigen horoscoop zegt veel meer, omdat die ook je maan, je ascendant en de huizen van je geboortemoment gebruikt.' },
];
