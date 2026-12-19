import { useEffect, useRef } from 'react';
import { reduceMotion } from '../lib/motion.js';

/* One set of particles that morphs into a different, recognisable object for each section.
   Plain canvas, tiny perspective projection, pointer pushes particles away. */

const SHAPES = {
  globe: 'Satellite imagery',
  bulb: 'Ideas',
  chip: 'Models that run in the browser',
  bubble: 'LLM agents',
  eye: 'Computer vision',
  book: 'Always learning',
};

export default function Cloud() {
  const canvas = useRef(null);
  const caption = useRef(null);

  useEffect(() => {
    const cv = canvas.current;
    const ctx = cv.getContext('2d');
    const reduce = reduceMotion();
    const small = window.innerWidth < 760;
    const N = small ? 1800 : 4200;

    let seed = 11;
    const rand = () => {
      seed |= 0; seed = (seed + 0x6d2b79f5) | 0;
      let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
    const TAU = Math.PI * 2;
    const onSphere = (r) => { const th = rand() * TAU, z = rand() * 2 - 1, s = Math.sqrt(1 - z * z); return [r * s * Math.cos(th), r * z, r * s * Math.sin(th)]; };

    /* ---- shape generators (each fills N points, roughly within [-1.2, 1.2]) ---- */
    const make = {
      globe() {
        const pts = [];
        for (let i = 0; i < N; i++) {
          const k = rand();
          if (k < 0.16) { /* latitude rings */
            const lat = (((rand() * 5) | 0) - 2) * 0.33, r = Math.cos(lat * 1.2), a = rand() * TAU;
            pts.push([1.05 * r * Math.cos(a), 1.05 * Math.sin(lat * 1.2), 1.05 * r * Math.sin(a)]);
          } else if (k < 0.3) { /* meridians */
            const m = ((rand() * 6) | 0) * (Math.PI / 6), a = rand() * TAU;
            pts.push([1.05 * Math.cos(a) * Math.cos(m), 1.05 * Math.sin(a), 1.05 * Math.cos(a) * Math.sin(m)]);
          } else { const p = onSphere(1.05); pts.push(p); }
        }
        return pts;
      },
      bulb() {
        const pts = [];
        for (let i = 0; i < N; i++) {
          const k = rand();
          if (k < 0.66) { let p; do p = onSphere(0.8); while (p[1] < -0.45); pts.push([p[0], p[1] + 0.35, p[2]]); }
          else if (k < 0.82) { /* neck */ const a = rand() * TAU, y = -0.1 - rand() * 0.3, r = 0.42 - (y + 0.1) * -0.2; pts.push([r * Math.cos(a), y - 0.15, r * Math.sin(a)]); }
          else if (k < 0.93) { /* screw base rings */ const ring = (rand() * 3) | 0, a = rand() * TAU, r = 0.36; pts.push([r * Math.cos(a), -0.62 - ring * 0.14, r * Math.sin(a)]); }
          else { /* filament */ const t = rand(); const a = t * TAU * 3; pts.push([0.16 * Math.cos(a), 0.0 + t * 0.6, 0.16 * Math.sin(a)]); }
        }
        return pts;
      },
      chip() {
        const pts = [];
        for (let i = 0; i < N; i++) {
          const k = rand();
          if (k < 0.3) { pts.push([(rand() - 0.5) * 1.0, (rand() - 0.5) * 1.0, 0.1]); } /* die */
          else if (k < 0.55) { const e = (rand() * 4) | 0, t = (rand() - 0.5) * 1.5, s = 0.75; const p = [[t, s], [t, -s], [s, t], [-s, t]][e]; pts.push([p[0], p[1], (rand() - 0.5) * 0.14]); } /* plate edge */
          else if (k < 0.65) { pts.push([(rand() - 0.5) * 1.5, (rand() - 0.5) * 1.5, -0.07]); } /* plate back */
          else { /* pins */ const side = (rand() * 4) | 0, idx = ((rand() * 8) | 0) - 3.5, len = 0.1 + rand() * 0.3; const along = 0.2 * idx; const out = 0.75 + len; const p = [[along, out], [along, -out], [out, along], [-out, along]][side]; pts.push([p[0], p[1], 0]); }
        }
        return pts;
      },
      bubble() {
        const pts = [], W = 1.15, H = 0.72, R = 0.28;
        const inRR = (x, y, w, h, r) => { const dx = Math.max(Math.abs(x) - (w - r), 0), dy = Math.max(Math.abs(y) - (h - r), 0); return dx * dx + dy * dy <= r * r; };
        for (let i = 0; i < N; i++) {
          const k = rand();
          if (k < 0.7) { /* outline band */
            let x, y, g = 0;
            do { x = (rand() * 2 - 1) * W; y = (rand() * 2 - 1) * H; g++; } while ((!inRR(x, y, W, H, R) || inRR(x, y, W - 0.11, H - 0.11, R - 0.04)) && g < 60);
            pts.push([x, y + 0.15, (rand() - 0.5) * 0.16]);
          } else if (k < 0.8) { /* tail */
            const a = rand(), b = rand() * (1 - a); pts.push([-0.55 + a * 0.5 + b * 0.0, -0.57 - a * 0.1 - b * 0.55 + 0.15 + 0.0, (rand() - 0.5) * 0.14]);
          } else { /* typing dots */
            const d = (rand() * 3) | 0, a = rand() * TAU, r = 0.1 * Math.sqrt(rand()); pts.push([(d - 1) * 0.45 + r * Math.cos(a), 0.15 + r * Math.sin(a), (rand() - 0.5) * 0.1]);
          }
        }
        return pts;
      },
      eye() {
        const pts = [];
        for (let i = 0; i < N; i++) {
          const k = rand();
          if (k < 0.36) { const t = rand() * 2 - 1, up = rand() < 0.5 ? 1 : -1; pts.push([t * 1.25, up * 0.62 * (1 - t * t) * (up > 0 ? 1 : 0.8), (rand() - 0.5) * 0.12]); }
          else if (k < 0.7) { const a = rand() * TAU, r = 0.38 + rand() * 0.14; pts.push([r * Math.cos(a), r * Math.sin(a), 0.1 + (rand() - 0.5) * 0.06]); }
          else if (k < 0.88) { const a = rand() * TAU, r = 0.2 * Math.sqrt(rand()); pts.push([r * Math.cos(a), r * Math.sin(a), 0.16]); }
          else { const t = rand() * 2 - 1; pts.push([t * 1.25, 0.62 * (1 - t * t) * 1.0 + 0.12 + rand() * 0.18 * (1 - t * t), (rand() - 0.5) * 0.1]); } /* brow */
        }
        return pts;
      },
      book() {
        const pts = [];
        for (let i = 0; i < N; i++) {
          const side = rand() < 0.5 ? -1 : 1, k = rand();
          const x = rand() * 1.15, y = (rand() - 0.5) * 1.5, tilt = 0.28;
          if (k < 0.12) { pts.push([0, y, (rand() - 0.5) * 0.12]); } /* spine */
          else if (k < 0.4) { /* text lines */
            const line = ((rand() * 9) | 0) - 4; pts.push([side * (0.15 + x * 0.9), line * 0.15, 0.0 + Math.abs(x) * tilt * 0.0 + (1.15 - x) * 0.0 + 0.02 + (side * 0)]);
            pts[pts.length - 1][2] = x * tilt * 0.6;
          } else pts.push([side * (0.05 + x), y, x * tilt * 0.6 + (rand() - 0.5) * 0.02]);
        }
        return pts;
      },
    };
    const SHAPE_DATA = {};
    Object.keys(make).forEach((n) => { SHAPE_DATA[n] = make[n](); });

    /* ---- state ---- */
    const P = new Float32Array(N * 3), T = new Float32Array(N * 3), K = new Float32Array(N), warm = new Uint8Array(N);
    for (let i = 0; i < N; i++) {
      K[i] = 0.03 + rand() * 0.06; warm[i] = rand() < 0.09 ? 1 : 0;
      const p = onSphere(3 + rand() * 2);
      P[i * 3] = p[0]; P[i * 3 + 1] = p[1]; P[i * 3 + 2] = p[2];
    }
    let shape = '';
    const setShape = (name, snap) => {
      if (name === shape) return;
      shape = name;
      const d = SHAPE_DATA[name];
      for (let i = 0; i < N; i++) { T[i * 3] = d[i][0]; T[i * 3 + 1] = d[i][1]; T[i * 3 + 2] = d[i][2]; }
      if (snap) P.set(T);
    };

    let W = 0, H = 0, dpr = 1;
    const resize = () => {
      dpr = Math.min(window.devicePixelRatio || 1, 2); W = window.innerWidth; H = window.innerHeight;
      cv.width = W * dpr; cv.height = H * dpr; ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();
    window.addEventListener('resize', resize);

    const ptr = { x: -9999, y: -9999, nx: 0, ny: 0, sx: 0, sy: 0 };
    const onMove = (e) => { ptr.x = e.clientX; ptr.y = e.clientY; ptr.nx = (e.clientX / W - 0.5) * 2; ptr.ny = (e.clientY / H - 0.5) * 2; };
    window.addEventListener('pointermove', onMove, { passive: true });

    const view = { cx: 0.7, cy: 0.5, s: 0.2, a: 0.9 };
    let yaw = 0, raf = 0;
    const draw = (time) => {
      /* which section are we in? */
      const probe = H * 0.45;
      let sec = null;
      document.querySelectorAll('[data-shape]').forEach((s) => { if (s.getBoundingClientRect().top <= probe) sec = s; });
      if (sec) setShape(sec.dataset.shape, false);
      const hero = sec && sec.id === 'home';
      const wide = W > 900;
      let want;
      if (hero) {
        const ph = document.querySelector('[data-cloud-anchor]');
        const r = ph ? ph.getBoundingClientRect() : null;
        want = r && wide
          ? { cx: (r.left + r.width / 2) / W, cy: (r.top + r.height / 2) / H, s: (r.height * 0.3) / Math.min(W, H * 1.25), a: 0.85 }
          : { cx: 0.5, cy: 0.5, s: 0.26, a: 0.35 };
      } else {
        want = wide ? { cx: 0.84, cy: 0.52, s: 0.11, a: 0.55 } : { cx: 0.5, cy: 0.55, s: 0.2, a: 0.14 };
      }
      const g = reduce ? 1 : 0.06;
      view.cx += (want.cx - view.cx) * g; view.cy += (want.cy - view.cy) * g; view.s += (want.s - view.s) * g; view.a += (want.a - view.a) * g;

      const dark = !!(sec && sec.hasAttribute('data-dark'));
      ptr.sx += (ptr.nx - ptr.sx) * 0.05; ptr.sy += (ptr.ny - ptr.sy) * 0.05;
      yaw += reduce ? 0 : 0.012;
      const sway = shape === 'globe' ? yaw * 0.6 : Math.sin(yaw * 0.5) * 0.5;
      const ry = sway + ptr.sx * 0.45, rx = 0.12 + ptr.sy * 0.22;
      const cy = Math.cos(ry), sy = Math.sin(ry), cx = Math.cos(rx), sx = Math.sin(rx);
      ctx.clearRect(0, 0, W, H);
      const S = Math.min(W, H * 1.25) * view.s * 2.4;
      const ox = W * view.cx, oy = H * view.cy, cam = 3.6, R = 110, R2 = R * R;
      const base = dark ? '239,238,232' : '14,14,13';

      for (let i = 0; i < N; i++) {
        const j = i * 3, e = reduce ? 1 : K[i];
        P[j] += (T[j] - P[j]) * e; P[j + 1] += (T[j + 1] - P[j + 1]) * e; P[j + 2] += (T[j + 2] - P[j + 2]) * e;
        const x = P[j], y = P[j + 1], z = P[j + 2];
        const x1 = x * cy + z * sy, z1 = -x * sy + z * cy;
        const y1 = y * cx - z1 * sx, z2 = y * sx + z1 * cx;
        const f = cam / (cam + z2);
        let px = ox + x1 * S * f, py = oy - y1 * S * f;
        const dx = px - ptr.x, dy = py - ptr.y, d2 = dx * dx + dy * dy;
        if (d2 < R2) { const d = Math.sqrt(d2) || 1, push = (1 - d / R) ** 2 * 40; px += (dx / d) * push; py += (dy / d) * push; }
        const depth = Math.min(1, Math.max(0, (z2 + 1.4) / 2.8));
        const a = (0.95 - depth * 0.6) * view.a;
        if (a < 0.03) continue;
        const size = (1 + (1 - depth) * 1.5) * (small ? 0.9 : 1);
        ctx.fillStyle = warm[i] ? `rgba(232,40,30,${a})` : `rgba(${base},${a})`;
        ctx.fillRect(px - size / 2, py - size / 2, size, size);
      }
      if (!reduce) raf = requestAnimationFrame(draw);
    };
    setShape('globe', true);
    raf = requestAnimationFrame(draw);
    let sc;
    if (reduce) { sc = () => requestAnimationFrame(draw); window.addEventListener('scroll', sc, { passive: true }); }
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('resize', resize);
      window.removeEventListener('pointermove', onMove);
      if (sc) window.removeEventListener('scroll', sc);
    };
  }, []);

  return (
    <>
      <canvas className="cloud" ref={canvas} aria-hidden="true" />
    </>
  );
}
