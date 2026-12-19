import { useEffect } from 'react';
import { gsap, ScrollTrigger, getLenis, reduceMotion } from '../lib/motion.js';

/* Page-wide motion that is not tied to one component. */
export default function FX({ ready }) {
  useEffect(() => {
    if (!ready || reduceMotion()) return;
    const ctx = gsap.context(() => {
      /* hero drifts apart as you leave it */
      gsap.to('.hero__photo .boxed', { yPercent: -7, ease: 'none', scrollTrigger: { trigger: '.hero', start: 'top top', end: 'bottom top', scrub: true } });
      gsap.to('.hero__name', { yPercent: -14, ease: 'none', scrollTrigger: { trigger: '.hero', start: 'top top', end: 'bottom top', scrub: true } });

      /* dark sections open out from a rounded, inset panel */
      gsap.utils.toArray('.sec--dark').forEach((el) => {
        if (el.tagName === 'FOOTER') return;
        gsap.fromTo(el, { clipPath: 'inset(0% 4% 0% 4% round 3rem 3rem 0rem 0rem)' }, {
          clipPath: 'inset(0% 0% 0% 0% round 0rem 0rem 0rem 0rem)', ease: 'none',
          scrollTrigger: { trigger: el, start: 'top 98%', end: 'top 35%', scrub: true },
        });
      });

      /* grouped items rise in together */
      ['.rows > div', '.beyond__list li', '.contact__links li', '.acc__item'].forEach((sel) => {
        const els = gsap.utils.toArray(sel);
        if (!els.length) return;
        gsap.set(els, { opacity: 0, y: 34 });
        ScrollTrigger.batch(els, {
          start: 'top 90%', once: true,
          onEnter: (b) => gsap.to(b, { opacity: 1, y: 0, duration: 0.9, ease: 'power3.out', stagger: 0.09, overwrite: true }),
        });
      });

      /* big words slide in from the side */
      gsap.utils.toArray('.beyond__word').forEach((w, i) => {
        gsap.from(w, { xPercent: i % 2 ? 8 : -8, duration: 1.1, ease: 'power3.out', scrollTrigger: { trigger: w, start: 'top 92%' } });
      });

      /* contact headline */
      gsap.from('.contact__title', { yPercent: 25, opacity: 0, duration: 1.1, ease: 'power3.out', scrollTrigger: { trigger: '.contact', start: 'top 60%' } });
      gsap.from('.edu__num', { xPercent: -6, opacity: 0, duration: 1.1, ease: 'power3.out', scrollTrigger: { trigger: '.edu__grade', start: 'top 85%' } });
    });

    /* certificates lean into the scroll */
    const set = gsap.quickSetter ? null : null;
    const lean = () => {
      const l = getLenis();
      const v = l ? l.velocity : 0;
      const sk = gsap.utils.clamp(-5, 5, -v * 0.12);
      gsap.set('.certs.is-pinned .cert img', { skewX: sk, transformOrigin: '50% 50%' });
    };
    gsap.ticker.add(lean);
    const t = setTimeout(() => ScrollTrigger.refresh(), 300);
    return () => { clearTimeout(t); gsap.ticker.remove(lean); ctx.revert(); };
  }, [ready]);
  return null;
}
