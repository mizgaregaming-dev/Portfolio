import { useCallback, useEffect, useState } from 'react';
import { useContent } from './hooks/useContent.js';
import { gsap, initSmooth, lockScroll, ScrollTrigger, reduceMotion, getLenis } from './lib/motion.js';
import Intro from './components/Intro.jsx';
import Bar from './components/Bar.jsx';
import Cursor from './components/Cursor.jsx';
import Cloud from './components/Cloud.jsx';
import ScrollDot from './components/ScrollDot.jsx';
import Hero from './components/Hero.jsx';
import About from './components/About.jsx';
import Ship from './components/Ship.jsx';
import Experience from './components/Experience.jsx';
import Work from './components/Work.jsx';
import Skills from './components/Skills.jsx';
import Education from './components/Education.jsx';
import Certs from './components/Certs.jsx';
import Beyond from './components/Beyond.jsx';
import Contact from './components/Contact.jsx';
import Footer from './components/Footer.jsx';
import FX from './components/FX.jsx';

export default function App() {
  const c = useContent();
  const [ready, setReady] = useState(false);

  useEffect(() => {
    if ('scrollRestoration' in history) history.scrollRestoration = 'manual';
    const save = () => { try { sessionStorage.setItem('nb-scroll', String(window.scrollY)); } catch (e) { /* ignore */ } };
    window.addEventListener('pagehide', save);
    return () => window.removeEventListener('pagehide', save);
  }, []);

  useEffect(() => {
    initSmooth();
    lockScroll(true);
    const onLoad = () => ScrollTrigger.refresh();
    window.addEventListener('load', onLoad);
    return () => window.removeEventListener('load', onLoad);
  }, []);

  useEffect(() => {
    if (reduceMotion()) return;
    const ctx = gsap.context(() => {
      gsap.utils.toArray('.reveal-rule').forEach((el) => {
        gsap.fromTo(el, { '--rule': 0 }, { '--rule': 1, duration: 1.3, ease: 'power3.inOut', scrollTrigger: { trigger: el, start: 'top 92%' } });
      });
    });
    return () => ctx.revert();
  }, []);

  useEffect(() => {
    const main = document.getElementById('main');
    if (!main || !window.ResizeObserver) return;
    let t;
    const ro = new ResizeObserver(() => { clearTimeout(t); t = setTimeout(() => ScrollTrigger.refresh(), 250); });
    ro.observe(main);
    return () => { clearTimeout(t); ro.disconnect(); };
  }, []);

  const done = useCallback(() => {
    lockScroll(false);
    setReady(true);
    setTimeout(() => {
      ScrollTrigger.refresh();
      let y = 0;
      try { y = Number(sessionStorage.getItem('nb-scroll')) || 0; } catch (e) { /* ignore */ }
      if (y > 0) {
        const l = getLenis();
        if (l) l.scrollTo(y, { immediate: true }); else window.scrollTo(0, y);
        ScrollTrigger.refresh();
      }
    }, 700);
  }, []);

  /* magnetic buttons */
  useEffect(() => {
    const fine = window.matchMedia('(hover: hover) and (pointer: fine)').matches;
    if (!fine || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const move = (e) => {
      const el = e.target.closest('[data-magnetic]');
      if (!el) return;
      const r = el.getBoundingClientRect();
      el.style.translate = `${(e.clientX - (r.left + r.width / 2)) * 0.25}px ${(e.clientY - (r.top + r.height / 2)) * 0.25}px`;
    };
    const leave = (e) => { const el = e.target.closest && e.target.closest('[data-magnetic]'); if (el) el.style.translate = ''; };
    document.addEventListener('pointermove', move);
    document.addEventListener('pointerout', leave);
    return () => { document.removeEventListener('pointermove', move); document.removeEventListener('pointerout', leave); };
  }, []);

  return (
    <>
      <a className="skip-link" href="#main">Skip to content</a>
      <Intro boxes={c.hero.boxes} onDone={done} />
      <Cursor />
      <Cloud />
      <Bar />
      <ScrollDot />
      <FX ready={ready} />
      <main id="main">
        <Hero profile={c.profile} hero={c.hero} ready={ready} />
        <About about={c.about} />
        <Ship ship={c.ship} />
        <Experience items={c.experience} />
        <Work projects={c.projects} />
        <Skills skills={c.skills} />
        <Education edu={c.education} />
        <Certs certs={c.certificates} also={c.alsoCompleted} />
        <Beyond items={c.beyond} />
        <Contact profile={c.profile} contact={c.contact} />
      </main>
      <Footer profile={c.profile} />
    </>
  );
}
