import { useLayoutEffect, useRef, useState } from 'react';

export default function Work({ projects }) {
  const [active, setActive] = useState(0);
  const list = useRef(null);
  const tabs = useRef([]);

  useLayoutEffect(() => {
    const place = () => {
      const t = tabs.current[active], l = list.current;
      if (!t || !l) return;
      l.style.setProperty('--ty', `${t.offsetTop}px`);
      l.style.setProperty('--th', `${t.offsetHeight}px`);
      l.style.setProperty('--tx', `${t.offsetLeft}px`);
      l.style.setProperty('--tw', `${t.offsetWidth}px`);
    };
    place();
    window.addEventListener('resize', place);
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(place);
    return () => window.removeEventListener('resize', place);
  }, [active]);

  const onKey = (e) => {
    const k = { ArrowDown: 1, ArrowRight: 1, ArrowUp: -1, ArrowLeft: -1 }[e.key];
    if (k) { e.preventDefault(); const n = (active + k + projects.length) % projects.length; setActive(n); tabs.current[n]?.focus(); }
    else if (e.key === 'Home') { e.preventDefault(); setActive(0); tabs.current[0]?.focus(); }
    else if (e.key === 'End') { e.preventDefault(); setActive(projects.length - 1); tabs.current[projects.length - 1]?.focus(); }
  };

  const p = projects[active];
  return (
    <section className="sec sec--dark wrap work" id="work" data-shape="bubble" data-dark aria-labelledby="work-title">
      <div className="sec__head g reveal-rule"><h2 className="label" id="work-title">Selected projects</h2></div>
      <div className="tabs">
        <div className="tablist" role="tablist" aria-label="Projects" aria-orientation="vertical" ref={list} onKeyDown={onKey}>
          {projects.map((pr, i) => (
            <button key={pr.id} ref={(el) => (tabs.current[i] = el)} className="tab" role="tab" type="button"
              id={`tab-${pr.id}`} aria-controls={`panel-${pr.id}`} aria-selected={active === i} tabIndex={active === i ? 0 : -1}
              onClick={() => setActive(i)}>
              <span className="tab__name">{pr.name}</span>
              <span className="tab__kind">{pr.kind}</span>
            </button>
          ))}
        </div>
        <div className="tabpanels">
          <div className="tabpanel" key={p.id} role="tabpanel" id={`panel-${p.id}`} aria-labelledby={`tab-${p.id}`} tabIndex={0}>
            <h3 className="tabpanel__title">{p.name}</h3>
            <p>{p.summary}</p>
            <ol className="flow" aria-label="How it works">{p.flow.map((s) => <li key={s}>{s}</li>)}</ol>
            <ul className="bullets">{p.bullets.map((b) => <li key={b}>{b}</li>)}</ul>
            <ul className="chips" aria-label="Tech stack">{p.chips.map((c) => <li key={c}>{c}</li>)}</ul>
            {p.links.length > 0 && (
              <p className="links">{p.links.map((l) => <a className="link" key={l.href} href={l.href} target="_blank" rel="noopener noreferrer">{l.label}</a>)}</p>
            )}
          </div>
        </div>
      </div>
      <p className="more">More on <a className="link" href="https://github.com/nimishbagwale" target="_blank" rel="noopener noreferrer">GitHub</a>.</p>
    </section>
  );
}
