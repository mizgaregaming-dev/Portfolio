import { useState } from 'react';

import { API } from '../lib/api.js';

const ENDPOINT = import.meta.env.VITE_CONTACT_ENDPOINT || (API ? `${API}/api/contact` : 'http://127.0.0.1:8000/api/contact');

export default function Contact({ profile, contact }) {
  const [status, setStatus] = useState({ text: '', state: '' });
  const [busy, setBusy] = useState(false);

  const mailto = (d) => {
    window.location.href = `mailto:${profile.email}?subject=${encodeURIComponent(d.subject)}&body=${encodeURIComponent(`${d.message}\n\n${d.name} (${d.email})`)}`;
  };

  const submit = async (e) => {
    e.preventDefault();
    const form = e.currentTarget;
    if (!form.checkValidity()) {
      form.reportValidity();
      setStatus({ text: 'Fill in every field, using a valid email address.', state: 'error' });
      return;
    }
    const data = Object.fromEntries(new FormData(form));
    setBusy(true); setStatus({ text: 'Sending...', state: '' });
    try {
      const res = await fetch(ENDPOINT, {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(data), signal: AbortSignal.timeout(25000),
      });
      const out = await res.json();
      if (!res.ok || out.status !== 'success') throw new Error(out.error || 'The mail server rejected the message.');
      form.reset();
      setStatus({ text: 'Message sent. I will reply soon.', state: 'success' });
    } catch (err) {
      if (err.name === 'TypeError' || err.name === 'TimeoutError') {
        setStatus({ text: 'The mail server is offline, so your email app is opening instead.', state: 'error' });
        mailto(data);
      } else setStatus({ text: `Message not sent: ${err.message}`, state: 'error' });
    } finally { setBusy(false); }
  };

  const Field = ({ id, label, type = 'text', area }) => (
    <div className="field">
      {area
        ? <textarea id={id} name={id} rows="3" placeholder=" " required />
        : <input id={id} name={id} type={type} placeholder=" " autoComplete={id === 'email' ? 'email' : id === 'name' ? 'name' : 'off'} required />}
      <label htmlFor={id}>{label}</label>
    </div>
  );

  return (
    <section className="contact sec--dark wrap" id="contact" data-shape="globe" data-dark aria-labelledby="contact-title">
      <div className="contact__inner">
        <div className="sec__head g reveal-rule"><h2 className="label" id="contact-title">Contact</h2></div>
        <div className="contact__top">
          <h3 className="contact__title">{contact.title}</h3>
          <div>
            <p className="contact__lead">{contact.lead}</p>
            <a className="contact__mail" href={`mailto:${profile.email}`} data-cursor-text="Write">{profile.email}</a>
          </div>
        </div>
        <div className="contact__grid g">
          <form className="form" noValidate onSubmit={submit}>
            <div className="form__row">
              <Field id="name" label="Name" />
              <Field id="email" label="Email" type="email" />
            </div>
            <Field id="subject" label="Subject" />
            <Field id="message" label="Message" area />
            <div className="form__footer">
              <button className="btn btn--red" type="submit" disabled={busy} data-magnetic>Send message</button>
              <p className="form__status" role="status" aria-live="polite" data-state={status.state}>{status.text}</p>
            </div>
          </form>
          <ul className="contact__links">
            {profile.links.map((l) => <li key={l.label}><a href={l.href} target="_blank" rel="noopener noreferrer">{l.label}</a></li>)}
            <li><a href={profile.resume} download>Resume</a></li>
          </ul>
        </div>
      </div>
    </section>
  );
}
