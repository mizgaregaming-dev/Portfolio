import { useEffect, useRef } from 'react';
import { ScrollTrigger } from '../lib/motion.js';

/* Thin vertical scroll indicator on the right edge. */
export default function ScrollDot() {
  const dot = useRef(null);
  useEffect(() => {
    const t = ScrollTrigger.create({ start: 0, end: 'max', onUpdate: (s) => { if (dot.current) dot.current.style.top = `${s.progress * 100}%`; } });
    return () => t.kill();
  }, []);
  return <div className="scrolldot" aria-hidden="true"><span ref={dot} /></div>;
}
