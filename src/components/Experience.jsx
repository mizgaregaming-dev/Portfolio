import { useState } from 'react';

export default function Experience({ items }) {
  const [open, setOpen] = useState(0);
  return (
    <section className="sec wrap" id="experience" data-shape="chip" aria-labelledby="exp-title">
      <div className="sec__head g reveal-rule"><h2 className="label" id="exp-title">Experience</h2></div>
      <div className="acc">
        {items.map((it, i) => (
          <article className={`acc__item ${open === i ? 'is-open' : ''}`} key={it.title + it.when}>
            <h3 className="acc__title">
              <button className="acc__head g" type="button" aria-expanded={open === i} aria-controls={`exp-${i}`} id={`exp-${i}-h`} onClick={() => setOpen(open === i ? -1 : i)}>
                <span className="acc__meta">{it.when}</span>
                <span className="acc__name">{it.title}<small>{it.org}</small></span>
                <span className="acc__icon" aria-hidden="true" />
              </button>
            </h3>
            <div className="acc__panel" id={`exp-${i}`} role="region" aria-labelledby={`exp-${i}-h`}>
              <div className="acc__inner">
                <div className="acc__body g">
                  <div className="acc__main">
                    <ul className="bullets">{it.bullets.map((b) => <li key={b}>{b}</li>)}</ul>
                    {it.chips.length > 0 && <ul className="chips" aria-label="Tech">{it.chips.map((c) => <li key={c}>{c}</li>)}</ul>}
                  </div>
                </div>
              </div>
            </div>
          </article>
        ))}
      </div>
    </section>
  );
}
