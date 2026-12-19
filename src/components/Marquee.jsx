import { useEffect, useRef } from 'react';
import { gsap, getLenis, reduceMotion } from '../lib/motion.js';

/* A band of big words that drifts sideways and speeds up with the scroll. */
export default function Marquee({ items }) {
  const track = useRef(null);

  useEffect(() => {
    if (reduceMotion()) return;
    const el = track.current;
    const half = () => el.scrollWidth / 2;
    let x = 0;
    const tick = () => {
      const v = getLenis() ? getLenis().velocity : 0;
      x -= 0.7 + Math.min(Math.abs(v) * 0.12, 14);
      if (-x >= half()) x += half();
      gsap.set(el, { x });
      gsap.set(el, { skewX: gsap.utils.clamp(-8, 8, -v * 0.25) });
    };
    gsap.ticker.add(tick);
    return () => gsap.ticker.remove(tick);
  }, []);

  const row = (k) => items.map((t, i) => (
    <span className="marquee__item" key={`${k}${i}`}>{t}<i aria-hidden="true" /></span>
  ));
  return (
    <div className="marquee" aria-label={items.join(', ')}>
      <div className="marquee__track" ref={track} aria-hidden="true">{row('a')}{row('b')}</div>
    </div>
  );
}
