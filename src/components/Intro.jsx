import { useEffect, useRef, useState } from 'react';
import BoxedPhoto from './BoxedPhoto.jsx';
import { gsap, reduceMotion } from '../lib/motion.js';

/* A short code-made intro: the portrait is scanned, a counter runs to 100, then the
   curtain lifts and scrolling unlocks. Skippable, and shown once per session. */
export default function Intro({ boxes, onDone }) {
  const root = useRef(null);
  const countEl = useRef(null);
  const [gone, setGone] = useState(false);
  const tlRef = useRef(null);

  useEffect(() => {
    let seen = false;
    try { seen = sessionStorage.getItem('intro-seen') === '1'; } catch (e) { /* storage blocked */ }
    if (seen || reduceMotion()) { setGone(true); onDone(); return; }

    const count = { v: 0 };
    const tl = gsap.timeline({
      onComplete: () => {
        try { sessionStorage.setItem('intro-seen', '1'); } catch (e) { /* ignore */ }
        setGone(true);
      },
    });
    tlRef.current = tl;
    tl.to(count, { v: 100, duration: 3.1, ease: 'power2.inOut', onUpdate: () => { if (countEl.current) countEl.current.textContent = Math.round(count.v); } }, 0.2)
      .to('.intro__frame', { scale: 1.04, duration: 3.3, ease: 'none' }, 0)
      .add(() => onDone(), 3.1)
      .to(root.current, { yPercent: -100, duration: 1.1, ease: 'power4.inOut' }, 3.45);
    return () => tl.kill();
  }, [onDone]);

  const skip = () => {
    const tl = tlRef.current;
    if (!tl) return;
    tl.kill();
    onDone();
    gsap.to(root.current, { yPercent: -100, duration: 0.8, ease: 'power4.inOut', onComplete: () => {
      try { sessionStorage.setItem('intro-seen', '1'); } catch (e) { /* ignore */ }
      setGone(true);
    } });
  };

  if (gone) return null;
  return (
    <div className="intro" ref={root} role="status" aria-label="Loading portfolio">
      <div className="intro__frame">
        <BoxedPhoto boxes={boxes} active dim />
      </div>
      <p className="intro__count" aria-hidden="true"><span ref={countEl}>0</span></p>
      <p className="intro__label">Nimish Bagwale<br />AI/ML engineer</p>
      <button className="intro__skip" type="button" onClick={skip}>Skip</button>
    </div>
  );
}
