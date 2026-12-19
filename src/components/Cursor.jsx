import { useEffect, useRef } from 'react';
import { reduceMotion } from '../lib/motion.js';

/* A red dot follows the pointer and grows into a label over elements with data-cursor-text. */
export default function Cursor() {
  const dot = useRef(null);
  const label = useRef(null);

  useEffect(() => {
    const fine = window.matchMedia('(hover: hover) and (pointer: fine)').matches;
    if (!fine || reduceMotion()) return;
    const el = dot.current;
    document.documentElement.classList.add('has-cursor');
    let x = 0, y = 0, cx = 0, cy = 0, started = false, raf = 0;
    const loop = () => {
      cx += (x - cx) * 0.22; cy += (y - cy) * 0.22;
      el.style.transform = `translate3d(${cx}px,${cy}px,0)`;
      raf = requestAnimationFrame(loop);
    };
    const move = (e) => {
      x = e.clientX; y = e.clientY;
      if (!started) { started = true; cx = x; cy = y; el.classList.add('is-on'); loop(); }
    };
    const over = (e) => {
      el.classList.toggle('on-red', !!e.target.closest('[data-red]'));
      const host = e.target.closest('[data-cursor-text]');
      if (host) { label.current.textContent = host.dataset.cursorText; el.classList.add('is-big'); }
      else el.classList.remove('is-big');
    };
    window.addEventListener('pointermove', move, { passive: true });
    document.addEventListener('pointerover', over);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('pointermove', move);
      document.removeEventListener('pointerover', over);
      document.documentElement.classList.remove('has-cursor');
    };
  }, []);

  return <div className="cursor" ref={dot} aria-hidden="true"><span ref={label} /></div>;
}
