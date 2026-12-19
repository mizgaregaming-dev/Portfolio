import { useEffect, useRef, useState } from 'react';
import { gsap, ScrollTrigger, reduceMotion, scrollToTarget } from '../lib/motion.js';

/* The page ends on a giant name, a live local clock and a back-to-top button. */
export default function Footer({ profile }) {
  const [days, setDays] = useState(0);
  const [shown, setShown] = useState(0);
  const foot = useRef(null);
  const mark = useRef(null);

  useEffect(() => {
    // Every day since the first day of college (19 Jul 2023) counts as experience.
    const calc = () => {
      const start = new Date(2023, 6, 19);
      const now = new Date();
      const a = Date.UTC(start.getFullYear(), start.getMonth(), start.getDate());
      const b = Date.UTC(now.getFullYear(), now.getMonth(), now.getDate());
      setDays(Math.floor((b - a) / 86400000) + 1);
    };
    calc();
    const t = setInterval(calc, 60000);
    return () => clearInterval(t);
  }, []);
  useEffect(() => {
    if (!days) return;
    if (reduceMotion()) { setShown(days); return; }
    const o = { v: 0 };
    const st = ScrollTrigger.create({
      trigger: foot.current, start: 'top 85%', once: true,
      onEnter: () => gsap.to(o, { v: days, duration: 2.2, ease: 'power3.out', onUpdate: () => setShown(Math.round(o.v)) }),
    });
    return () => st.kill();
  }, [days]);

  useEffect(() => {
    const el = mark.current;
    const fit = () => {
      el.style.fontSize = '100px';
      const w = el.scrollWidth;
      el.style.fontSize = `${(100 * el.parentElement.clientWidth) / w}px`;
    };
    fit();
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(fit);
    window.addEventListener('resize', fit);
    return () => window.removeEventListener('resize', fit);
  }, []);

  return (
    <footer className="foot sec--dark" data-dark data-shape="globe" ref={foot}>
      <div className="foot__row wrap">
        <p>&copy; {new Date().getFullYear()} {profile.name}</p>
        <button className="foot__top" type="button" onClick={() => scrollToTarget('#home')} aria-label="Back to top">Back to top</button>
      </div>
      <p className="foot__mark" aria-hidden="true"><span ref={mark}>{profile.name}</span></p>
      <p className="foot__clock"><b>{shown.toLocaleString('en-IN')}</b> days of learning and building</p>
    </footer>
  );
}
