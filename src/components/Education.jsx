import { useEffect, useRef } from 'react';
import { gsap, reduceMotion } from '../lib/motion.js';

export default function Education({ edu }) {
  const root = useRef(null);
  const num = useRef(null);

  useEffect(() => {
    const ctx = gsap.context(() => {
      if (reduceMotion()) { num.current.textContent = edu.cgpa.toFixed(2); return; }
      const v = { n: 0 };
      num.current.textContent = (0).toFixed(2);
      gsap.to(v, { n: edu.cgpa, duration: 2, ease: 'power4.out', scrollTrigger: { trigger: '.edu__num', start: 'top 80%' }, onUpdate: () => { num.current.textContent = v.n.toFixed(2); } });
      gsap.fromTo('.tl__fill', { scaleY: 0 }, { scaleY: 1, ease: 'none', scrollTrigger: { trigger: '.tl', start: 'top 75%', end: 'bottom 60%', scrub: true } });
      gsap.from('.tl__item', { x: -24, opacity: 0, duration: 0.8, ease: 'power3.out', stagger: 0.15, scrollTrigger: { trigger: '.tl', start: 'top 80%' } });
      gsap.from('.edu__card', { y: 36, opacity: 0, duration: 0.9, ease: 'power3.out', stagger: 0.12, scrollTrigger: { trigger: '.edu__cards', start: 'top 85%' } });
    }, root);
    return () => ctx.revert();
  }, [edu.cgpa]);

  return (
    <section className="sec wrap" id="education" data-shape="book" ref={root} aria-labelledby="edu-title">
      <div className="sec__head g reveal-rule"><h2 className="label" id="edu-title">Education and leadership</h2></div>
      <div className="edu g">
        <div className="edu__grade">
          <p className="edu__num" aria-label={`CGPA ${edu.cgpa} out of 10`}><span ref={num}>{edu.cgpa.toFixed(2)}</span></p>
          <p className="edu__cap">CGPA out of 10<br />{edu.degree}<br />{edu.school}<br />{edu.when}</p>
        </div>
        <div className="edu__side">
          <div className="edu__cards">
            <article className="edu__card">
              <h3>Coursework</h3>
              <ul className="chips" aria-label="Coursework">{edu.coursework.map((c) => <li key={c}>{c}</li>)}</ul>
            </article>
            {edu.earlier.map((e) => (
              <article className="edu__card" key={e.title}>
                <p className="edu__when">{e.when}</p>
                <h3>{e.title}</h3>
                <p>{e.school}</p>
                <p className="edu__grade2">{e.grade}</p>
              </article>
            ))}
          </div>
          <h3 className="side-title">Leadership</h3>
          <div className="tl">
            <span className="tl__line" aria-hidden="true"><span className="tl__fill" /></span>
            <ol>
              {edu.leadership.map((l) => (
                <li className="tl__item" key={l.title}>
                  <span className="tl__when">{l.when}</span>
                  <span className="tl__title">{l.title}</span>
                </li>
              ))}
            </ol>
          </div>
        </div>
      </div>
    </section>
  );
}
