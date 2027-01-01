import type { Reader } from '../lib/readers';
import type { Offer } from '../lib/bookings';

const price = (c: number) => `€${(c / 100).toFixed(c % 100 ? 2 : 0)}`;

/** How a reader's profile looks to clients. Used on the public page, the reader's editor and the admin preview. */
export default function ReaderProfileView({ r, offers = [], bookable = false, preview = false }: { r: Reader; offers?: Offer[]; bookable?: boolean; preview?: boolean }) {
  const first = r.display_name.split(' ')[0];
  return (
    <article className="card reader-profile">
      <div className="reader-head">
        {r.photo_url
          ? // eslint-disable-next-line @next/next/no-img-element
            <img className="reader-photo" src={r.photo_url} alt={r.display_name} width={160} height={160} />
          : <div className="reader-photo reader-photo-empty" aria-hidden="true">✦</div>}
        <div>
          <div className="reader-badges">
            {r.founding && <span className="ai-badge">Founding reader</span>}
            {r.bird_certified && <span className="ai-badge">Bird Certified</span>}
          </div>
          <h1 className="reader-name">{r.display_name}</h1>
          {r.tagline && <p className="lead reader-tagline">{r.tagline}</p>}
        </div>
      </div>
      <dl className="reader-facts">
        {r.modalities.length > 0 && <div><dt>Crafts</dt><dd>{r.modalities.join(' · ')}</dd></div>}
        {r.languages.length > 0 && <div><dt>Reads in</dt><dd>{r.languages.join(' · ')}</dd></div>}
        {r.timezone && <div><dt>Time zone</dt><dd>{r.timezone}</dd></div>}
      </dl>
      {r.bio && <p className="reader-bio">{r.bio}</p>}
      {offers.length > 0 && (
        <div className="offers">
          {offers.map((o) => (
            <div key={o.id} className="offer">
              <div>
                <div className="offer-title">{o.title}</div>
                <div className="hint">{o.kind === 'live' ? `${o.minutes} min · live video` : 'Written reading'}{o.description ? ` · ${o.description}` : ''}</div>
              </div>
              <div className="offer-buy">
                <span className="offer-price">{price(o.price_cents)}</span>
                {preview || !bookable
                  ? <span className={`btn btn-small${bookable ? '' : ' btn-ghost'}`} aria-disabled="true">{bookable ? 'Book' : 'Soon'}</span>
                  : <a className="btn btn-small" href={`/readers/${r.slug}/book?offer=${o.id}`}>Book</a>}
              </div>
            </div>
          ))}
          <p className="hint">You pay here. {first} only gets paid after your session, and if {first} can&rsquo;t take it, you get it all back.</p>
        </div>
      )}
    </article>
  );
}
