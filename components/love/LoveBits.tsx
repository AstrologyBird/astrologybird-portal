import { jsonLd } from '../../lib/seo';

export function Schema({ data }: { data: object }) {
  return <script type="application/ld+json" dangerouslySetInnerHTML={jsonLd(data)} />;
}

export function Faq({ items, title = 'Questions people ask' }: { items: { q: string; a: string }[]; title?: string }) {
  return (
    <section className="love-faq">
      <h2>{title}</h2>
      {items.map((f) => (
        <details key={f.q}>
          <summary>{f.q}</summary>
          <p>{f.a}</p>
        </details>
      ))}
    </section>
  );
}

export function CompareCta({ text = 'Sun signs are the headline. The full story is in both charts: Moon, Venus, Mars and every aspect between you.' }: { text?: string }) {
  return (
    <aside className="card love-cta">
      <h3>See the two of you for real</h3>
      <p>{text}</p>
      <a className="btn" data-badge="Free" href="/relationship">Compare two charts</a>
    </aside>
  );
}

export function Crumbs({ items }: { items: { name: string; href?: string }[] }) {
  return (
    <nav className="deck-crumbs" aria-label="Breadcrumb">
      {items.map((c, i) => (
        <span key={c.name}>
          {i > 0 && <span aria-hidden="true"> / </span>}
          {c.href ? <a href={c.href}>{c.name}</a> : c.name}
        </span>
      ))}
    </nav>
  );
}
