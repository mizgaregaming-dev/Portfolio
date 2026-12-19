import { useEffect, useRef, useState } from 'react';
import { gsap, ScrollTrigger } from '../lib/motion.js';

export default function Certs({ certs, also }) {
  const root = useRef(null);
  const track = useRef(null);
  const dialog = useRef(null);
  const [open, setOpen] = useState(null);

  useEffect(() => {
    const mm = gsap.matchMedia();
    mm.add('(min-width: 56rem) and (prefers-reduced-motion: no-preference)', () => {
      const t = track.current;
      root.current.classList.add('is-pinned');
      const dist = () => Math.max(0, t.scrollWidth - window.innerWidth);
      const tween = gsap.to(t, {
        x: () => -dist(), ease: 'none',
        scrollTrigger: {
          trigger: root.current, start: 'top top', end: () => `+=${dist()}`,
          pin: true, scrub: 0.6, anticipatePin: 1, invalidateOnRefresh: true,
          onUpdate: (self) => root.current.style.setProperty('--p', self.progress.toFixed(3)),
        },
      });
      return () => { tween.kill(); root.current && root.current.classList.remove('is-pinned'); gsap.set(t, { clearProps: 'transform' }); };
    });
    return () => mm.revert();
  }, [certs.length]);

  useEffect(() => {
    const d = dialog.current;
    if (!d) return;
    if (open !== null && !d.open) d.showModal();
    if (open === null && d.open) d.close();
  }, [open]);

  useEffect(() => { const t = setTimeout(() => ScrollTrigger.refresh(), 600); window.addEventListener('load', () => ScrollTrigger.refresh()); return () => clearTimeout(t); }, []);

  const c = open !== null ? certs[open] : null;
  return (
    <>
      <section className="certs" id="certificates" data-shape="book" ref={root} aria-labelledby="certs-title">
        <div className="certs__stick">
          <div className="wrap"><div className="sec__head g reveal-rule"><h2 className="label" id="certs-title">Certificates</h2></div></div>
          <ul className="certs__track" ref={track}>
            {certs.map((x, i) => (
              <li key={x.title}>
                <button className="cert" type="button" data-cursor-text="View" onClick={() => setOpen(i)}>
                  <img src={x.image} width={x.w} height={x.h} alt={x.alt} draggable="false" />
                  <span className="cert__title">{x.title}</span>
                  <span className="cert__issuer">{x.issuer}</span>
                </button>
              </li>
            ))}
          </ul>
          <div className="certs__bar" aria-hidden="true"><span /></div>
        </div>
      </section>

      <section className="wrap also" aria-label="More certificates" data-shape="book">
        <dl className="rows">
          {also.map((a) => (
            <div key={a.title}><dt>{a.title}</dt><dd>{a.text}</dd></div>
          ))}
        </dl>
      </section>

      <dialog className="lightbox" ref={dialog} aria-label="Certificate preview" onClose={() => setOpen(null)} onClick={(e) => { if (e.target === dialog.current) setOpen(null); }}>
        {c && <figure><img src={c.image} alt={c.alt} /><figcaption>{c.title}. {c.issuer}</figcaption></figure>}
        <button className="lightbox__close" type="button" onClick={() => setOpen(null)} aria-label="Close preview">Close</button>
      </dialog>
    </>
  );
}
