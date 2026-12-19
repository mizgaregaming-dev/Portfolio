import { useEffect, useRef } from 'react';
import { gsap, reduceMotion } from '../lib/motion.js';

export default function About({ about }) {
  const root = useRef(null);
  const words = about.statement.split(/\s+/);

  useEffect(() => {
    const ctx = gsap.context(() => {
      if (reduceMotion()) return;
      gsap.fromTo('.statement .w', { opacity: 0.14 }, {
        opacity: 1, ease: 'none', stagger: 0.12,
        scrollTrigger: { trigger: '.statement', start: 'top 82%', end: 'bottom 58%', scrub: 0.4 },
      });
      gsap.fromTo('.about__frame', { clipPath: 'inset(100% 0% 0% 0%)' }, {
        clipPath: 'inset(0% 0% 0% 0%)', duration: 1.4, ease: 'power4.inOut',
        scrollTrigger: { trigger: '.about__photo', start: 'top 85%' },
      });
      gsap.fromTo('.about__frame img', { scale: 1.3, yPercent: -6 }, {
        scale: 1.02, yPercent: 6, ease: 'none',
        scrollTrigger: { trigger: '.about__photo', start: 'top bottom', end: 'bottom top', scrub: true },
      });
      gsap.from('.fact', {
        y: 40, opacity: 0, duration: 0.9, ease: 'power3.out', stagger: 0.1,
        scrollTrigger: { trigger: '.facts', start: 'top 85%' },
      });
    }, root);
    return () => ctx.revert();
  }, []);

  return (
    <section className="sec wrap about" id="about" data-shape="bulb" ref={root} aria-labelledby="about-title">
      <div className="sec__head g reveal-rule"><h2 className="label" id="about-title">About</h2></div>
      <div className="about__grid g">
        <p className="statement" aria-label={about.statement}>
          {words.map((w, i) => <span className="w" aria-hidden="true" key={i}>{w} </span>)}
        </p>
        <figure className="about__photo">
          <div className="about__frame"><img src="/img/about-back.webp" width="1200" height="1500" alt="Nimish Bagwale from behind, looking out at an evening sky" /></div>
          <figcaption>Looking ahead.</figcaption>
        </figure>
      </div>
      <ul className="facts">
        {about.facts.map((f) => (
          <li className="fact" key={f.title}>
            <h3>{f.title}</h3>
            <p>{f.text}</p>
          </li>
        ))}
      </ul>
    </section>
  );
}
