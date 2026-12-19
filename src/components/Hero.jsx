import { useEffect, useRef } from 'react';
import BoxedPhoto from './BoxedPhoto.jsx';
import { gsap, reduceMotion, scrollToTarget } from '../lib/motion.js';

export default function Hero({ profile, hero, ready }) {
  const root = useRef(null);

  useEffect(() => {
    if (!ready) return;
    const ctx = gsap.context(() => {
      if (reduceMotion()) return;
      gsap.timeline({ defaults: { ease: 'power4.out' } })
        .from('.hero__name .char', { yPercent: 110, duration: 1.1, stagger: 0.045 }, 0)
        .from('.hero__status, .hero__headline, .hero__lead, .hero__actions', { opacity: 0, y: 24, duration: 0.9, stagger: 0.1 }, 0.5)
        .from('.hero__photo', { clipPath: 'inset(100% 0 0 0)', duration: 1.3, ease: 'power3.inOut' }, 0.1);
    }, root);
    return () => ctx.revert();
  }, [ready]);

  const chars = (word, offset = 0) => [...word].map((c, i) => <span className="char" key={i + offset}>{c}</span>);

  return (
    <section className="hero wrap" id="home" data-shape="globe" ref={root} aria-labelledby="hero-title">
      <div className="hero__grid g">
        <div className="hero__text">
          <p className="hero__status"><i className="dot" aria-hidden="true" />{profile.status}</p>
          <h1 className="hero__name" id="hero-title" aria-label={profile.name}>
            <span className="line" aria-hidden="true"><span className="line__in">{chars('Nimish')}</span></span>
            <span className="line" aria-hidden="true"><span className="line__in">{chars('Bagwale', 10)}<span className="char stop">.</span></span></span>
          </h1>
          <h2 className="hero__headline">{hero.headline}</h2>
          <p className="hero__lead">{hero.lead}</p>
          <p className="hero__actions">
            <a className="btn" href={profile.resume} download data-magnetic>Download resume</a>
            <a className="link" href="#work" onClick={(e) => { e.preventDefault(); scrollToTarget('#work'); }}>See my projects</a>
            <a className="link" href="#contact" onClick={(e) => { e.preventDefault(); scrollToTarget('#contact'); }}>Say hello</a>
          </p>
        </div>
        <figure className="hero__photo" data-cloud-anchor>
          <BoxedPhoto src="/img/hero-cut2.webp" cut boxes={hero.cutBoxes || hero.boxes} active={ready} alt="Nimish Bagwale in a light grey blazer and black shirt" />
        </figure>
      </div>
    </section>
  );
}
