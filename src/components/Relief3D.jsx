import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';

/* The photo, lifted into 3D: a cut-out of the subject is displaced by a depth map
   and floats in front of the wall behind it. Moves with the cursor, drag to turn. */

const VERT = /* glsl */`
  uniform sampler2D uDepth; uniform float uAmp; varying vec2 vUv; varying float vD;
  void main(){
    vUv = uv;
    float d = texture2D(uDepth, uv).r;
    vD = d;
    vec3 p = position; p.z += d * uAmp;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
  }`;
const FRAG = /* glsl */`
  uniform sampler2D uMap, uDepth; uniform vec2 uTexel; uniform vec3 uLight; varying vec2 vUv; varying float vD;
  void main(){
    vec4 c = texture2D(uMap, vUv);
    float fade = smoothstep(0.0, 0.06, vUv.y);
    float al = smoothstep(0.45, 0.55, c.a) * fade;
    if (al < 0.02) discard;
    float dx = texture2D(uDepth, vUv + vec2(uTexel.x * 3.0, 0.0)).r - texture2D(uDepth, vUv - vec2(uTexel.x * 3.0, 0.0)).r;
    float dy = texture2D(uDepth, vUv + vec2(0.0, uTexel.y * 3.0)).r - texture2D(uDepth, vUv - vec2(0.0, uTexel.y * 3.0)).r;
    vec3 n = normalize(vec3(-dx * 5.0, -dy * 5.0, 1.0));
    float l = dot(n, normalize(uLight)) * 0.5 + 0.62;
    vec3 col = c.rgb * mix(0.9, 1.12, clamp(l, 0.0, 1.0));
    col += vec3(0.9, 0.12, 0.08) * pow(1.0 - clamp(n.z, 0.0, 1.0), 2.0) * 0.5;
    gl_FragColor = vec4(col, al);
  }`;

export default function Relief3D({ fallback = '/img/hero.webp' }) {
  const host = useRef(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    const el = host.current;
    let renderer;
    try { renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true }); } catch { setFailed(true); return; }
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    el.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(30, 1, 0.1, 20);
    camera.position.set(0, 0, 5.2);

    const rig = new THREE.Group(); rig.scale.setScalar(1.28); rig.position.y = -0.32; scene.add(rig);
    const loader = new THREE.TextureLoader();
    const load = (u, srgb) => { const t = loader.load(u); if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t; };

    const bgTex = load('/img/relief-bg.webp', true);
    const bg = new THREE.Mesh(new THREE.PlaneGeometry(4.2, 4.2), new THREE.MeshBasicMaterial({ map: bgTex }));
    bg.position.z = -0.55; rig.add(bg);

    const ring = new THREE.Mesh(new THREE.RingGeometry(0.82, 0.845, 96), new THREE.MeshBasicMaterial({ color: 0xe8281e, transparent: true, opacity: 0.9 }));
    ring.position.set(-0.08, 0.28, -0.3); rig.add(ring);
    const ring2 = new THREE.Mesh(new THREE.RingGeometry(1.0, 1.008, 96), new THREE.MeshBasicMaterial({ color: 0x0e0e0d, transparent: true, opacity: 0.5 }));
    ring2.position.set(-0.08, 0.28, -0.42); rig.add(ring2);

    const depthTex = load('/img/relief-depth.webp', false);
    const mat = new THREE.ShaderMaterial({
      vertexShader: VERT, fragmentShader: FRAG, transparent: true,
      uniforms: {
        uMap: { value: load('/img/subject.webp', true) }, uDepth: { value: depthTex }, uAmp: { value: 0.62 },
        uTexel: { value: new THREE.Vector2(1 / 1024, 1 / 1024) }, uLight: { value: new THREE.Vector3(-0.4, 0.5, 1) },
      },
    });
    const subject = new THREE.Mesh(new THREE.PlaneGeometry(2, 2, 220, 220), mat);
    subject.position.z = -0.1; rig.add(subject);

    const size = () => {
      const w = el.clientWidth, h = el.clientHeight || w;
      renderer.setSize(w, h, false);
      camera.aspect = w / h;
      camera.position.z = 5.2 * Math.max(1, 1 / camera.aspect * 1.0);
      camera.updateProjectionMatrix();
    };
    size();
    const ro = new ResizeObserver(size); ro.observe(el);

    const tgt = { x: 0, y: 0 }, cur = { x: 0, y: 0 }, drag = { on: false, x: 0, y: 0, rx: 0, ry: 0, vx: 0, vy: 0 };
    const onMove = (e) => {
      const r = el.getBoundingClientRect();
      if (drag.on) {
        const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
        drag.ry = THREE.MathUtils.clamp(drag.ry + dx * 0.006, -0.9, 0.9);
        drag.rx = THREE.MathUtils.clamp(drag.rx + dy * 0.004, -0.45, 0.45);
        drag.x = e.clientX; drag.y = e.clientY;
      } else {
        tgt.y = ((e.clientX - r.left) / r.width - 0.5) * 0.5;
        tgt.x = ((e.clientY - r.top) / r.height - 0.5) * 0.3;
      }
    };
    const down = (e) => { drag.on = true; drag.x = e.clientX; drag.y = e.clientY; el.classList.add('is-grabbing'); el.setPointerCapture?.(e.pointerId); };
    const up = () => { drag.on = false; el.classList.remove('is-grabbing'); };
    const leave = () => { tgt.x = 0; tgt.y = 0; };
    el.addEventListener('pointermove', onMove); el.addEventListener('pointerdown', down);
    el.addEventListener('pointerup', up); el.addEventListener('pointercancel', up); el.addEventListener('pointerleave', leave);

    let raf, visible = true, t0 = performance.now();
    const io = new IntersectionObserver(([en]) => { visible = en.isIntersecting; }, { threshold: 0.05 });
    io.observe(el);
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const tick = () => {
      raf = requestAnimationFrame(tick);
      if (!visible) return;
      const t = (performance.now() - t0) / 1000;
      if (!drag.on) { drag.rx *= 0.92; drag.ry *= 0.92; }
      const idleY = reduce ? 0 : Math.sin(t * 0.7) * 0.12, idleX = reduce ? 0 : Math.cos(t * 0.5) * 0.04;
      cur.x += (tgt.x + drag.rx + idleX - cur.x) * 0.08;
      cur.y += (tgt.y + drag.ry + idleY - cur.y) * 0.08;
      rig.rotation.x = cur.x; rig.rotation.y = cur.y;
      ring.rotation.z = t * 0.15;
      mat.uniforms.uLight.value.set(-0.4 + cur.y * 2, 0.5 - cur.x * 2, 1);
      renderer.render(scene, camera);
    };
    tick();

    return () => {
      cancelAnimationFrame(raf); ro.disconnect(); io.disconnect();
      el.removeEventListener('pointermove', onMove); el.removeEventListener('pointerdown', down);
      el.removeEventListener('pointerup', up); el.removeEventListener('pointercancel', up); el.removeEventListener('pointerleave', leave);
      scene.traverse((o) => { if (o.geometry) o.geometry.dispose(); if (o.material) o.material.dispose?.(); });
      [bgTex, depthTex, mat.uniforms.uMap.value].forEach((t) => t.dispose());
      renderer.dispose(); renderer.domElement.remove();
    };
  }, []);

  return (
    <div className="bust" role="img" aria-label="Interactive 3D portrait of Nimish Bagwale. Move the cursor or drag to turn it.">
      {failed ? <img src={fallback} alt="Nimish Bagwale" /> : <div className="bust__gl" ref={host} />}
      {!failed && <p className="bust__hint">Drag to turn me around</p>}
    </div>
  );
}
