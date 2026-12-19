import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { reduceMotion } from '../lib/motion.js';

/* A stylised low-poly bust of me, built from primitives. It looks toward the pointer
   and can be dragged around. Falls back to the photo when WebGL is not available. */

const flat = (geo, color, opts = {}) => {
  const g = geo.index ? geo.toNonIndexed() : geo;
  g.computeVertexNormals();
  return new THREE.Mesh(g, new THREE.MeshStandardMaterial({ color, flatShading: true, roughness: opts.rough ?? 0.85, metalness: opts.metal ?? 0 }));
};

function buildBust() {
  const bust = new THREE.Group();
  const skin = 0x9b6341, skinDark = 0x8a5638, hairC = 0x15110e, beardC = 0x2b1d15;

  /* head: icosphere, bent into a head shape, coloured per face */
  const ico = new THREE.IcosahedronGeometry(1, 3);
  const pos = ico.attributes.position;
  let seed = 5; const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  const jit = new Map();
  for (let i = 0; i < pos.count; i++) {
    let x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i);
    const key = `${x.toFixed(3)},${y.toFixed(3)},${z.toFixed(3)}`;
    if (!jit.has(key)) jit.set(key, [(rnd() - 0.5) * 0.03, (rnd() - 0.5) * 0.03, (rnd() - 0.5) * 0.03]);
    const t = Math.min(1, Math.max(0, (y + 1) / 0.75)); /* 0 at chin, 1 above */
    const jaw = 0.58 + 0.42 * t;
    x = x * 0.86 * jaw; y = y * 1.1; z = z * (0.82 + 0.15 * t) * 0.98;
    if (y < -0.5) z += 0.08; /* chin forward */
    const j = jit.get(key);
    pos.setXYZ(i, x + j[0], y + j[1], z + j[2]);
  }
  const head = ico.toNonIndexed();
  head.computeVertexNormals();
  const hp = head.attributes.position, colors = new Float32Array(hp.count * 3), c = new THREE.Color();
  for (let f = 0; f < hp.count; f += 3) {
    const cy = (hp.getY(f) + hp.getY(f + 1) + hp.getY(f + 2)) / 3;
    const cz = (hp.getZ(f) + hp.getZ(f + 1) + hp.getZ(f + 2)) / 3;
    const cx = (hp.getX(f) + hp.getX(f + 1) + hp.getX(f + 2)) / 3;
    let col = skin;
    if (cy < -0.38 && cz > -0.3) col = beardC;                       /* beard */
    else if (cy < -0.2 && cy > -0.38 && cz > 0.5 && Math.abs(cx) < 0.33) col = beardC; /* moustache */
    else if (cy > 0.55 && cz < 0.4) col = hairC;
    c.set(col);
    for (let k = 0; k < 3; k++) { colors.set([c.r, c.g, c.b], (f + k) * 3); }
  }
  head.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  const headMesh = new THREE.Mesh(head, new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 0.85 }));
  const headGroup = new THREE.Group();
  headGroup.add(headMesh);

  /* hair: a cap sitting back, plus a quiff */
  const hair = flat(new THREE.IcosahedronGeometry(1.0, 2), hairC);
  hair.scale.set(0.93, 0.78, 1.02); hair.position.set(0, 0.42, -0.14);
  headGroup.add(hair);
  const quiff = flat(new THREE.IcosahedronGeometry(0.5, 1), hairC);
  quiff.scale.set(1.25, 0.6, 1.2); quiff.position.set(0.05, 1.06, 0.22); quiff.rotation.z = -0.15;
  headGroup.add(quiff);
  const curl = flat(new THREE.IcosahedronGeometry(0.3, 0), hairC);
  curl.position.set(-0.45, 1.0, 0.45); curl.scale.set(1, 0.7, 1);
  headGroup.add(curl);

  /* ears, nose, mouth, brows */
  [-1, 1].forEach((s) => {
    const ear = flat(new THREE.IcosahedronGeometry(0.2, 0), skinDark);
    ear.scale.set(0.5, 1, 0.8); ear.position.set(s * 0.84, 0.05, -0.05);
    headGroup.add(ear);
    const brow = flat(new THREE.BoxGeometry(0.34, 0.07, 0.07), hairC);
    brow.position.set(s * 0.33, 0.48, 0.8); brow.rotation.z = s * -0.12;
    headGroup.add(brow);
    const eye = flat(new THREE.IcosahedronGeometry(0.06, 0), 0x120d0a);
    eye.position.set(s * 0.33, 0.22, 0.83);
    headGroup.add(eye);
  });
  const nose = flat(new THREE.ConeGeometry(0.17, 0.42, 4), skinDark);
  nose.rotation.x = Math.PI / 2 - 0.25; nose.position.set(0, -0.02, 0.93);
  headGroup.add(nose);
  const mouth = flat(new THREE.BoxGeometry(0.34, 0.07, 0.07), 0x6a3a2b);
  mouth.position.set(0, -0.36, 0.84); mouth.rotation.z = 0.06;
  headGroup.add(mouth);

  /* glasses */
  const frameMat = new THREE.MeshStandardMaterial({ color: 0x41444a, metalness: 0.6, roughness: 0.4, flatShading: true });
  [-1, 1].forEach((s) => {
    const lens = new THREE.Mesh(new THREE.TorusGeometry(0.27, 0.03, 6, 4), frameMat);
    lens.rotation.z = Math.PI / 4; lens.position.set(s * 0.34, 0.21, 0.88);
    headGroup.add(lens);
    const temple = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.03, 0.8), frameMat);
    temple.position.set(s * 0.64, 0.24, 0.5); temple.rotation.y = s * -0.1;
    headGroup.add(temple);
  });
  const bridge = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.03, 0.03), frameMat);
  bridge.position.set(0, 0.26, 0.9); headGroup.add(bridge);

  headGroup.position.y = 0.55;
  bust.add(headGroup);

  /* neck + shoulders: black shirt, light blazer, V opening */
  const neck = flat(new THREE.CylinderGeometry(0.36, 0.42, 0.7, 7), skinDark);
  neck.position.y = -0.55; bust.add(neck);
  const torso = flat(new THREE.CylinderGeometry(1.25, 1.65, 1.5, 8, 1), 0xcfcfc7);
  torso.scale.set(1.0, 1, 0.62); torso.position.y = -1.55; bust.add(torso);
  const shirt = new THREE.Mesh(new THREE.ShapeGeometry(new THREE.Shape([new THREE.Vector2(-0.55, 0), new THREE.Vector2(0.55, 0), new THREE.Vector2(0, -1.25)])),
    new THREE.MeshStandardMaterial({ color: 0x0f0f10, flatShading: true, side: THREE.DoubleSide, roughness: 0.9 }));
  shirt.position.set(0, -0.84, 1.03); shirt.scale.set(1, 1, 1); bust.add(shirt);
  [-1, 1].forEach((s) => {
    const lapel = flat(new THREE.BoxGeometry(0.28, 1.3, 0.08), 0xe0e0d8);
    lapel.position.set(s * 0.62, -1.3, 1.02); lapel.rotation.z = s * -0.42;
    bust.add(lapel);
  });

  /* platform ring */
  const ring = new THREE.Mesh(new THREE.TorusGeometry(2.0, 0.025, 6, 64), new THREE.MeshBasicMaterial({ color: 0xe8281e }));
  ring.rotation.x = Math.PI / 2; ring.position.y = -2.25; bust.add(ring);
  const ring2 = ring.clone(); ring2.scale.setScalar(0.72); bust.add(ring2);

  return { bust, headGroup, ring };
}

export default function Bust3D() {
  const mount = useRef(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    const el = mount.current;
    let renderer;
    try {
      renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    } catch (e) { setFailed(true); return; }
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    el.appendChild(renderer.domElement);
    renderer.domElement.setAttribute('aria-hidden', 'true');

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(32, 1, 0.1, 50);
    camera.position.set(0, 0.35, 8.6);
    scene.add(new THREE.HemisphereLight(0xffffff, 0xb9b6ad, 1.25));
    const key = new THREE.DirectionalLight(0xfff1e0, 2.1); key.position.set(3, 4, 5); scene.add(key);
    const rim = new THREE.DirectionalLight(0xe8281e, 2.4); rim.position.set(-4, 2, -3); scene.add(rim);

    const { bust, headGroup } = buildBust();
    bust.position.y = -0.2;
    scene.add(bust);

    const resize = () => {
      const w = el.clientWidth, h = el.clientHeight;
      renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix();
    };
    resize();
    const ro = new ResizeObserver(resize); ro.observe(el);

    const reduce = reduceMotion();
    const st = { yaw: 0.35, vel: 0, drag: false, lx: 0, ptrX: 0, ptrY: 0, visible: true, t: 0 };
    const down = (e) => { st.drag = true; st.lx = e.clientX; st.vel = 0; el.setPointerCapture(e.pointerId); el.classList.add('is-grabbing'); };
    const move = (e) => { if (st.drag) { const dx = e.clientX - st.lx; st.lx = e.clientX; st.yaw += dx * 0.012; st.vel = dx * 0.012; } };
    const up = () => { st.drag = false; el.classList.remove('is-grabbing'); };
    el.addEventListener('pointerdown', down); el.addEventListener('pointermove', move);
    el.addEventListener('pointerup', up); el.addEventListener('pointercancel', up);
    const onWin = (e) => { st.ptrX = (e.clientX / window.innerWidth - 0.5) * 2; st.ptrY = (e.clientY / window.innerHeight - 0.5) * 2; };
    window.addEventListener('pointermove', onWin, { passive: true });

    const io = new IntersectionObserver(([e]) => { st.visible = e.isIntersecting; }, { threshold: 0.05 });
    io.observe(el);

    let raf = 0;
    const loop = () => {
      raf = requestAnimationFrame(loop);
      if (!st.visible) return;
      st.t += 0.016;
      if (!st.drag) { st.yaw += st.vel; st.vel *= 0.94; if (Math.abs(st.vel) < 0.0005) st.yaw += (0 - st.yaw) * 0.02; }
      bust.rotation.y += (st.yaw - bust.rotation.y) * 0.12;
      /* head follows the cursor */
      headGroup.rotation.y += ((st.ptrX * 0.5) - headGroup.rotation.y) * 0.07;
      headGroup.rotation.x += ((st.ptrY * 0.25) - headGroup.rotation.x) * 0.07;
      bust.position.y = -0.2 + (reduce ? 0 : Math.sin(st.t * 1.4) * 0.05);
      renderer.render(scene, camera);
    };
    loop();

    return () => {
      cancelAnimationFrame(raf); ro.disconnect(); io.disconnect();
      window.removeEventListener('pointermove', onWin);
      el.removeEventListener('pointerdown', down); el.removeEventListener('pointermove', move);
      el.removeEventListener('pointerup', up); el.removeEventListener('pointercancel', up);
      renderer.dispose(); el.removeChild(renderer.domElement);
    };
  }, []);

  return (
    <div className="bust" data-cursor-text="Drag" aria-label="Interactive 3D model of Nimish. Drag to turn it.">
      <div className="bust__gl" ref={mount} />
      {failed && <img src="/img/avatar.webp" alt="Nimish Bagwale" width="256" height="256" />}
      <p className="bust__hint" aria-hidden="true">Drag to turn me around</p>
    </div>
  );
}
