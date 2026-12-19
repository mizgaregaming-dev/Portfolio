import { useEffect, useRef } from 'react';
import { gsap, ScrollTrigger, reduceMotion } from '../lib/motion.js';

const THEMES = ['ink', 'red', 'paper', 'ink'];

export default function Ship({ ship }) {
  const root = useRef(null);

  useEffect(() => {
    if (reduceMotion()) return;
    const ctx = gsap.context(() => {
      const cards = gsap.utils.toArray('.ship__card');
      cards.forEach((card, i) => {
        if (i > 0) {
          gsap.fromTo(card, { rotate: i % 2 ? 2.2 : -2.2, yPercent: 8 }, {
            rotate: 0, yPercent: 0, ease: 'none',
            scrollTrigger: { trigger: card, start: 'top bottom', end: 'top 55%', scrub: true },
          });
        }
        if (i === cards.length - 1) return;
        gsap.to(card, {
          scale: 0.93, ease: 'none',
          scrollTrigger: { trigger: cards[i + 1], start: 'top bottom', end: 'top 12%', scrub: true },
        });
      });
    }, root);
    return () => ctx.revert();
  }, []);

  return (
    <section className="sec wrap ship" id="ship" data-shape="bulb" ref={root} aria-labelledby="ship-title">
      <div className="sec__head g reveal-rule"><h2 className="label" id="ship-title">{ship.title}</h2></div>
      <div className="ship__stack">
        {ship.cards.map((c, i) => (
          <article className={`ship__card ship__card--${THEMES[i % THEMES.length]}`} key={c.title} style={{ top: `${5.5 + i * 1.1}rem` }}>
            <h3>{c.title}</h3>
            <p>{c.text}</p>
            <span className="ship__bar" aria-hidden="true" />
          </article>
        ))}
      </div>
    </section>
  );
}
