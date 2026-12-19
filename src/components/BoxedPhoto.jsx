import { useEffect, useRef } from 'react';
import { gsap, reduceMotion } from '../lib/motion.js';

/* The portrait with AI-style detection boxes. When `active` turns true the boxes
   lock on one after another and their scores count up. */
export default function BoxedPhoto({ boxes, active, className = '', dim = false, alt = '', src = '/img/hero.webp', cut = false }) {
  const root = useRef(null);

  useEffect(() => {
    if (!active) return;
    const el = root.current;
    const items = el.querySelectorAll('.box');
    const scan = el.querySelector('.scan');
    const ctx = gsap.context(() => {
      if (reduceMotion()) {
        items.forEach((b, i) => { b.style.opacity = 1; b.querySelector('b').textContent = boxes[i].score.toFixed(2); });
        return;
      }
      const tl = gsap.timeline();
      tl.fromTo(scan, { yPercent: -100, opacity: 1 }, { yPercent: 100, duration: 1.4, ease: 'power2.inOut' }, 0)
        .to(scan, { opacity: 0, duration: 0.3 }, 1.3);
      items.forEach((b, i) => {
        const score = { v: 0.4 };
        const txt = b.querySelector('b');
        tl.fromTo(b, { opacity: 0, scale: 1.25 }, { opacity: 1, scale: 1, duration: 0.55, ease: 'power3.out' }, 0.5 + i * 0.35)
          .to(score, {
            v: boxes[i].score, duration: 0.9, ease: 'power2.out',
            onUpdate: () => { txt.textContent = score.v.toFixed(2); },
          }, 0.55 + i * 0.35);
      });
    }, el);
    return () => ctx.revert();
  }, [active, boxes]);

  return (
    <div className={`boxed ${cut ? 'boxed--cut' : ''} ${className}`} ref={root}>
      <img src={src} width="1600" height="1600" alt={alt} className={dim ? 'is-dim' : ''} />
      <span className="scan" aria-hidden="true" />
      {boxes.map((b, i) => (
        <div
          key={i}
          className="box"
          aria-hidden="true"
          style={{ left: `${b.x}%`, top: `${b.y}%`, width: `${b.w}%`, height: `${b.h}%` }}
        >
          <span className="box__tag">{b.label} <b>{b.score.toFixed(2)}</b></span>
        </div>
      ))}
    </div>
  );
}
