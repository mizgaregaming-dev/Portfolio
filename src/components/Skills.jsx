import { useEffect, useRef } from 'react';
import { gsap, reduceMotion } from '../lib/motion.js';

export default function Skills({ skills }) {
  const root = useRef(null);
  useEffect(() => {
    if (reduceMotion()) return;
    const ctx = gsap.context(() => {
      gsap.from('.legend__item', { y: 40, opacity: 0, duration: 0.9, ease: 'power3.out', stagger: 0.1, scrollTrigger: { trigger: '.legend', start: 'top 82%' } });
      gsap.from('.legend__bar', { scaleX: 0, transformOrigin: 'left', duration: 1.1, ease: 'power3.inOut', stagger: 0.1, scrollTrigger: { trigger: '.legend', start: 'top 82%' } });
    }, root);
    return () => ctx.revert();
  }, []);

  return (
    <section className="sec wrap" id="skills" data-shape="eye" ref={root} aria-labelledby="skills-title">
      <div className="sec__head g reveal-rule"><h2 className="label" id="skills-title">What I work with</h2></div>
      <div className="legend">
        {skills.map((s) => (
          <section className="legend__item" key={s.group}>
            <span className="legend__bar" style={{ background: s.color === 'red' ? 'var(--red)' : `var(--${s.color})` }} aria-hidden="true" />
            <h3>{s.group}</h3>
            <p>{s.items.join(', ')}</p>
          </section>
        ))}
      </div>
    </section>
  );
}
