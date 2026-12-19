import { useEffect, useRef } from 'react';
import { gsap, reduceMotion } from '../lib/motion.js';

/* Small illustrated objects (space, games, guitar, camera) that drift, sway and spin
   with the scroll. A back layer sits behind the content; a front layer carries the
   things that fly across the screen (rocket, comet) and a ball that rolls along the bottom. */

const S = { fill: 'none', stroke: 'var(--ink)', strokeWidth: 3, strokeLinejoin: 'round', strokeLinecap: 'round' };

const Saturn = () => (
  <svg viewBox="0 0 100 100"><g transform="rotate(-22 50 50)">
    <ellipse cx="50" cy="50" rx="46" ry="12" {...S} stroke="var(--red)" strokeWidth="5" />
    <circle cx="50" cy="50" r="22" {...S} fill="var(--sand)" />
    <path d="M30 42c14 4 26 4 40 0M29 56c14 4 28 4 42 0" {...S} strokeWidth="2" />
    <path d="M4 50A46 12 0 0 0 96 50" {...S} stroke="var(--red)" strokeWidth="5" />
  </g></svg>
);
const Moon = () => (
  <svg viewBox="0 0 100 100"><path d="M64 10A40 40 0 1 0 64 90A31 31 0 1 1 64 10Z" {...S} fill="var(--panel)" />
    <circle cx="34" cy="46" r="5" {...S} strokeWidth="2" /><circle cx="42" cy="68" r="3.5" {...S} strokeWidth="2" /></svg>
);
const Atom = () => (
  <svg viewBox="0 0 100 100"><g className="fl-spin">
    {[0, 60, 120].map((r) => <ellipse key={r} cx="50" cy="50" rx="42" ry="15" transform={`rotate(${r} 50 50)`} {...S} strokeWidth="2.5" />)}
    <circle cx="92" cy="50" r="4.5" fill="var(--ink)" /><circle cx="29" cy="14" r="4.5" fill="var(--red)" /><circle cx="29" cy="86" r="4.5" fill="var(--ink)" />
  </g><circle cx="50" cy="50" r="8" fill="var(--red)" stroke="var(--ink)" strokeWidth="3" /></svg>
);
const Satellite = () => (
  <svg viewBox="0 0 100 100"><g transform="rotate(-30 50 50)">
    <rect x="6" y="42" width="28" height="16" {...S} fill="var(--sea)" /><path d="M20 42v16M6 50h28" {...S} strokeWidth="1.5" />
    <rect x="66" y="42" width="28" height="16" {...S} fill="var(--sea)" /><path d="M80 42v16M66 50h28" {...S} strokeWidth="1.5" />
    <rect x="38" y="38" width="24" height="24" rx="3" {...S} fill="var(--sand)" />
    <path d="M50 38V24" {...S} /><circle cx="50" cy="21" r="4.5" {...S} fill="var(--red)" strokeWidth="2.5" />
  </g></svg>
);
const Controller = () => (
  <svg viewBox="0 0 100 100"><path d="M22 36Q22 26 34 26H66Q78 26 78 36L86 66Q89 78 78 78Q70 78 66 70H34Q30 78 22 78Q11 78 14 66Z" {...S} fill="var(--ink)" />
    <path d="M30 40h4v4h4v4h-4v4h-4v-4h-4v-4h4z" fill="var(--panel)" />
    <circle cx="68" cy="40" r="3.2" fill="var(--red)" /><circle cx="74.5" cy="46" r="3.2" fill="var(--sand)" />
    <circle cx="61.5" cy="46" r="3.2" fill="var(--sea)" /><circle cx="68" cy="52" r="3.2" fill="var(--forest)" />
    <circle cx="42" cy="58" r="4.5" fill="none" stroke="var(--panel)" strokeWidth="2" /><circle cx="58" cy="58" r="4.5" fill="none" stroke="var(--panel)" strokeWidth="2" /></svg>
);
const Dice = () => (
  <svg viewBox="0 0 100 100"><rect x="14" y="14" width="72" height="72" rx="14" {...S} fill="var(--panel)" />
    {[[32, 32], [68, 32], [50, 50], [32, 68], [68, 68]].map(([x, y], i) => <circle key={i} cx={x} cy={y} r="6" fill={i === 2 ? 'var(--red)' : 'var(--ink)'} />)}</svg>
);
const GRID = ['..x.....x..', '...x...x...', '..xxxxxxx..', '.xx.xxx.xx.', 'xxxxxxxxxxx', 'x.xxxxxxx.x', 'x.x.....x.x', '...xx.xx...'];
const Invader = () => (
  <svg viewBox="0 0 66 48" shapeRendering="crispEdges"><g className="fl-step">
    {GRID.flatMap((row, y) => [...row].map((c, x) => (c === 'x' ? <rect key={`${x}${y}`} x={x * 6} y={y * 6} width="6" height="6" fill="var(--forest)" /> : null)))}
  </g></svg>
);
const Pick = () => (
  <svg viewBox="0 0 100 100"><path d="M50 10C74 10 86 28 80 48C74 68 58 88 50 92C42 88 26 68 20 48C14 28 26 10 50 10Z" {...S} fill="var(--red)" /></svg>
);
const Guitar = () => (
  <svg viewBox="0 0 60 150"><rect x="24" y="2" width="12" height="18" rx="3" {...S} fill="var(--ink)" strokeWidth="2" />
    <path d="M30 50C44 50 46 64 40 72C55 76 55 114 30 116C5 114 5 76 20 72C14 64 16 50 30 50Z" {...S} fill="var(--sand)" strokeWidth="2.5" />
    <rect x="27" y="18" width="6" height="58" {...S} fill="var(--stone)" strokeWidth="2" />
    <circle cx="30" cy="92" r="8" fill="var(--ink)" /><rect x="22" y="104" width="16" height="4" rx="1" fill="var(--ink)" />
    <path d="M28 76v28M30 76v28M32 76v28" stroke="var(--panel)" strokeWidth="0.8" /></svg>
);
const Camera = () => (
  <svg viewBox="0 0 100 100"><path d="M12 34H30L36 24H64L70 34H88V78H12Z" {...S} fill="var(--ink)" />
    <circle cx="50" cy="56" r="17" {...S} fill="var(--panel)" /><circle cx="50" cy="56" r="9" fill="var(--sea)" stroke="var(--ink)" strokeWidth="2.5" />
    <rect x="72" y="40" width="9" height="6" fill="var(--red)" /></svg>
);
const Notes = () => (
  <svg viewBox="0 0 100 100"><path d="M36 74V24L78 14V64" {...S} /><path d="M36 38L78 28" {...S} strokeWidth="5" />
    <ellipse cx="28" cy="76" rx="11" ry="8" transform="rotate(-20 28 76)" fill="var(--ink)" /><ellipse cx="70" cy="66" rx="11" ry="8" transform="rotate(-20 70 66)" fill="var(--ink)" /></svg>
);
const Spark = () => (<svg viewBox="0 0 20 20"><path d="M10 0L12 8L20 10L12 12L10 20L8 12L0 10L8 8Z" fill="currentColor" /></svg>);
const Rocket = () => (
  <svg viewBox="0 0 60 110"><g className="fl-flame"><path d="M22 82Q30 112 38 82Z" fill="var(--red)" stroke="var(--ink)" strokeWidth="2.5" strokeLinejoin="round" /><path d="M26 82Q30 98 34 82Z" fill="var(--sand)" /></g>
    <path d="M16 62L4 86L18 78Z" {...S} fill="var(--red)" strokeWidth="2.5" /><path d="M44 62L56 86L42 78Z" {...S} fill="var(--red)" strokeWidth="2.5" />
    <path d="M30 4C46 20 48 44 44 78H16C12 44 14 20 30 4Z" {...S} fill="var(--panel)" />
    <circle cx="30" cy="38" r="8" {...S} fill="var(--sea)" strokeWidth="2.5" /><rect x="22" y="78" width="16" height="6" rx="2" {...S} fill="var(--ink)" strokeWidth="2" /></svg>
);
const Ball = () => (
  <svg viewBox="0 0 100 100"><circle cx="50" cy="50" r="46" {...S} fill="var(--stone)" />
    <circle cx="34" cy="36" r="9" {...S} strokeWidth="2" fill="var(--bg)" /><circle cx="66" cy="62" r="12" {...S} strokeWidth="2" fill="var(--bg)" /><circle cx="60" cy="26" r="5" {...S} strokeWidth="2" fill="var(--bg)" /><circle cx="30" cy="70" r="6" {...S} strokeWidth="2" fill="var(--bg)" /></svg>
);

/* k: scroll speed (1 = same as the page), off: start offset in viewports, amp/f: sideways sway, spin: deg per second, rs: deg per 1000px scrolled */
const BACK = [
  { C: Saturn, w: 150, x: 88, k: 0.16, off: 0.2, amp: 10, f: 0.3, spin: 0, rs: 4 },
  { C: Moon, w: 80, x: 5, k: 0.22, off: 0.7, amp: 8, f: 0.4, spin: 0, rs: -6 },
  { C: Atom, w: 96, x: 76, k: 0.3, off: 0.5, amp: 12, f: 0.5, spin: 0, rs: 0 },
  { C: Controller, w: 110, x: 3, k: 0.27, off: 0.05, amp: 14, f: 0.35, spin: 0, rs: 10, d: 1 },
  { C: Dice, w: 62, x: 93, k: 0.36, off: 0.35, amp: 6, f: 0.6, spin: 40, rs: 0, d: 1 },
  { C: Invader, w: 76, x: 14, k: 0.2, off: 0.85, amp: 24, f: 0.5, spin: 0, rs: 0 },
  { C: Pick, w: 44, x: 66, k: 0.4, off: 0.6, amp: 70, f: 0.55, spin: 55, rs: 0, d: 1 },
  { C: Guitar, w: 74, x: 95, k: 0.19, off: 0.9, amp: 8, f: 0.3, spin: 0, rs: 5, r0: 24 },
  { C: Camera, w: 82, x: 22, k: 0.33, off: 0.15, amp: 10, f: 0.45, spin: 0, rs: -5, d: 1 },
  { C: Notes, w: 66, x: 55, k: 0.42, off: 0.45, amp: 60, f: 0.5, spin: 0, rs: 6, d: 1 },
  { C: Satellite, w: 98, x: 36, k: 0.26, off: 0.8, amp: 20, f: 0.25, spin: 0, rs: 8, d: 1 },
];
const SPARKS = Array.from({ length: 12 }, (_, i) => ({ x: (i * 37 + 11) % 97, k: 0.1 + ((i * 13) % 17) / 60, off: (i * 0.29) % 1, w: 10 + ((i * 7) % 12), red: i % 4 === 0, ph: i }));

export default function Floaters({ ready }) {
  const back = useRef(null);
  const front = useRef(null);

  useEffect(() => {
    if (!ready || reduceMotion()) return;
    const small = window.matchMedia('(max-width: 48rem)').matches;
    const bEls = [...back.current.querySelectorAll('[data-fl]')];
    const sEls = [...back.current.querySelectorAll('[data-spark]')];
    const rocket = front.current.querySelector('.fl-rocket');
    const ball = front.current.querySelector('.fl-ball');
    const comet = front.current.querySelector('.fl-comet');
    const t0 = performance.now();
    let H = window.innerHeight, W = window.innerWidth;
    const resize = () => { H = window.innerHeight; W = window.innerWidth; };
    window.addEventListener('resize', resize);

    const tick = () => {
      const t = (performance.now() - t0) / 1000;
      const s = window.scrollY;
      const max = Math.max(1, document.documentElement.scrollHeight - H);
      bEls.forEach((el) => {
        const c = BACK[el.dataset.fl];
        const size = c.w * (small ? 0.62 : 1);
        const span = H + size * 2;
        const y = H + size - ((s * c.k + c.off * H) % span);
        const x = (c.x / 100) * W - size / 2 + Math.sin(t * c.f * 2 + c.off * 9) * c.amp;
        const r = (c.r0 || 0) + t * c.spin + (s / 1000) * c.rs + Math.sin(t * c.f) * 6;
        el.style.transform = `translate3d(${x}px,${y}px,0) rotate(${r}deg)`;
      });
      sEls.forEach((el) => {
        const c = SPARKS[el.dataset.spark];
        const span = H + 40;
        const y = H + 20 - ((s * c.k + c.off * H) % span);
        el.style.transform = `translate3d(${(c.x / 100) * W}px,${y}px,0) scale(${0.6 + 0.5 * Math.abs(Math.sin(t * 1.4 + c.ph))})`;
        el.style.opacity = 0.35 + 0.5 * Math.abs(Math.sin(t * 1.4 + c.ph));
      });
      /* rocket: one flight across the screen every few screens of scrolling */
      const q = (s / (H * 4.5)) % 1, u = q / 0.3;
      if (u >= 0 && u <= 1) {
        const px = -80 + u * (W + 160), py = H + 80 - u * (H + 160);
        rocket.style.opacity = 1;
        rocket.style.transform = `translate3d(${px}px,${py}px,0) rotate(${Math.atan2(-(H + 160), W + 160) * 180 / Math.PI + 90}deg)`;
      } else rocket.style.opacity = 0;
      /* ball rolls along the bottom as the page scrolls */
      const bs = small ? 44 : 64, bx = -bs + (s / max) * (W + bs * 2);
      ball.style.transform = `translate3d(${bx}px,${H - bs - 6}px,0) rotate(${(bx / (bs / 2)) * 57.3}deg)`;
    };
    gsap.ticker.add(tick);

    /* a comet crosses the top of the screen now and then */
    const fly = () => {
      const fromLeft = Math.random() > 0.5, y0 = H * (0.08 + Math.random() * 0.3);
      gsap.fromTo(comet, { x: fromLeft ? -240 : W + 240, y: y0, scaleX: fromLeft ? 1 : -1, opacity: 1 },
        { x: fromLeft ? W + 240 : -240, y: y0 + H * 0.28, duration: 1.5, ease: 'power1.in', onComplete: () => gsap.set(comet, { opacity: 0 }) });
      gsap.delayedCall(9 + Math.random() * 8, fly);
    };
    const first = gsap.delayedCall(4, fly);
    return () => { gsap.ticker.remove(tick); first.kill(); gsap.killTweensOf(comet); window.removeEventListener('resize', resize); };
  }, [ready]);

  return (
    <>
      <div className={`floaters ${ready ? 'is-on' : ''}`} ref={back} aria-hidden="true">
        {BACK.map((c, i) => <div className={`fl ${c.d ? 'fl--d' : ''}`} data-fl={i} key={i} style={{ width: c.w }}><c.C /></div>)}
        {SPARKS.map((c, i) => <div className="fl-spark" data-spark={i} key={i} style={{ width: c.w, color: c.red ? 'var(--red)' : 'var(--ink)' }}><Spark /></div>)}
      </div>
      <div className={`floaters floaters--front ${ready ? 'is-on' : ''}`} ref={front} aria-hidden="true">
        <div className="fl-rocket"><Rocket /></div>
        <div className="fl-ball"><Ball /></div>
        <div className="fl-comet"><i /></div>
      </div>
    </>
  );
}
