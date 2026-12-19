import { useEffect, useRef, useState } from 'react';
import { ScrollTrigger, scrollToTarget } from '../lib/motion.js';

const NAV = [
  ['about', 'About'], ['experience', 'Experience'], ['work', 'Projects'],
  ['skills', 'Skills'], ['education', 'Education'], ['certificates', 'Certificates'], ['contact', 'Contact'],
];

export default function Bar() {
  const [open, setOpen] = useState(false);
  const [current, setCurrent] = useState('');
  const [dark, setDark] = useState(false);
  const progress = useRef(null);

  useEffect(() => {
    const triggers = NAV.map(([id]) => ScrollTrigger.create({
      trigger: `#${id}`, start: 'top 40%', end: 'bottom 40%',
      onToggle: (self) => { if (self.isActive) setCurrent(id); else setCurrent((c) => (c === id ? '' : c)); },
    }));
    const darkEls = [...document.querySelectorAll('[data-dark]')];
    const check = () => {
      const on = darkEls.some((el) => { const r = el.getBoundingClientRect(); return r.top <= 28 && r.bottom >= 28; });
      setDark(on);
    };
    check();
    window.addEventListener('scroll', check, { passive: true });
    window.addEventListener('resize', check);
    const bar = ScrollTrigger.create({
      start: 0, end: 'max',
      onUpdate: (self) => { if (progress.current) progress.current.style.transform = `scaleX(${self.progress})`; },
    });
    return () => { [...triggers, bar].forEach((t) => t.kill()); window.removeEventListener('scroll', check); window.removeEventListener('resize', check); };
  }, []);

  useEffect(() => {
    document.documentElement.style.overflow = open ? 'hidden' : '';
    const esc = (e) => { if (e.key === 'Escape') setOpen(false); };
    document.addEventListener('keydown', esc);
    return () => document.removeEventListener('keydown', esc);
  }, [open]);

  const go = (e, id) => { e.preventDefault(); setOpen(false); scrollToTarget(`#${id}`); };

  return (
    <>
      <div className="progress" ref={progress} aria-hidden="true" />
      <header className={`bar ${dark ? 'is-dark' : ''} ${open ? 'is-menu' : ''}`}>
        <a className="bar__name" href="#home" onClick={(e) => go(e, 'home')}>Nimish Bagwale</a>
        <button className="bar__toggle" type="button" aria-expanded={open} aria-controls="menu" onClick={() => setOpen(!open)}>
          {open ? 'Close' : 'Menu'}
        </button>
        <nav className={`bar__nav ${open ? 'is-open' : ''}`} id="menu" aria-label="Sections">
          <ul>
            {NAV.map(([id, label]) => (
              <li key={id}>
                <a href={`#${id}`} aria-current={current === id ? 'true' : undefined} onClick={(e) => go(e, id)}>{label}</a>
              </li>
            ))}
          </ul>
        </nav>
      </header>
    </>
  );
}
