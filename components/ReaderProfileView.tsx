import type { Reader } from '../lib/readers';

/** How a reader's profile looks to clients. Used on the public page and in the admin preview. */
export default function ReaderProfileView({ r, preview = false }: { r: Reader; preview?: boolean }) {
  const first = r.display_name.split(' ')[0];
  const booking = r.booking_url ? `${r.booking_url}${r.booking_url.includes('?') ? '&' : '?'}ref=astrologybird` : null;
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
        {r.price_from_eur != null && <div><dt>From</dt><dd>EUR {Number(r.price_from_eur).toFixed(0)}</dd></div>}
        {r.timezone && <div><dt>Time zone</dt><dd>{r.timezone}</dd></div>}
      </dl>
      {r.bio && <p className="reader-bio">{r.bio}</p>}
      {booking && (
        <div className="reader-book">
          {preview
            ? <span className="btn">Book with {first}</span>
            : <a className="btn" href={booking} target="_blank" rel="noopener">Book with {first}</a>}
          <p className="hint">You&rsquo;ll book on {first}&rsquo;s own website.</p>
        </div>
      )}
    </article>
  );
}
