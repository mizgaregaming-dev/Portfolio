import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { API as BUILD_API, withMedia } from '../lib/api.js';
import './admin.css';

/* A small content manager. The form is generated from the JSON itself, so a new section or
   field added to the content shows up here without any extra code. */

const TOKEN = 'nb-admin-token';
const API_KEY = 'nb-admin-api';
const get = (k) => { try { return localStorage.getItem(k) || sessionStorage.getItem(k) || ''; } catch { return ''; } };
const SECTION_NAMES = {
  profile: 'Profile and links', hero: 'Hero', about: 'About', ship: 'How I move fast', experience: 'Experience',
  projects: 'Projects', skills: 'Skills', education: 'Education and leadership', certificates: 'Certificates',
  alsoCompleted: 'Also completed', beyond: 'Beyond code', contact: 'Contact',
};
const LONG = /(statement|lead|summary|body|text|description|caption|note|alt)$/i;
const IMAGEY = /^(image|photo|picture|avatar|src|resume|cover)$/i;

const human = (k) => k.replace(/([a-z])([A-Z])/g, '$1 $2').replace(/[_-]/g, ' ').replace(/^./, (c) => c.toUpperCase());
const blank = (v) => (Array.isArray(v) ? [] : v && typeof v === 'object' ? Object.fromEntries(Object.entries(v).map(([k, x]) => [k, blank(x)])) : typeof v === 'number' ? 0 : typeof v === 'boolean' ? false : '');
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const itemTitle = (it, i) => (it && typeof it === 'object' ? it.title || it.name || it.label || it.company || it.role || it.degree || it.word || it.id : '') || `Item ${i + 1}`;
const clean = (d) => Object.fromEntries(Object.entries(d).filter(([k]) => !k.startsWith('_')));

/* ---------------------------------------------------------------- api */

function useApi(base, token, onAuthFail) {
  return useCallback(async (path, opts = {}) => {
    const headers = { ...(opts.headers || {}), ...(token ? { Authorization: `Bearer ${token}` } : {}) };
    if (opts.json !== undefined) { headers['Content-Type'] = 'application/json'; opts = { ...opts, body: JSON.stringify(opts.json) }; }
    let res;
    try { res = await fetch(base + path, { ...opts, headers }); } catch { throw new Error('Cannot reach the server. It may be waking up, try again in a minute.'); }
    if (res.status === 401 && token) { onAuthFail(); throw new Error('Please sign in again.'); }
    const data = res.headers.get('content-type')?.includes('json') ? await res.json() : null;
    if (!res.ok) throw new Error(data?.detail ? (typeof data.detail === 'string' ? data.detail : JSON.stringify(data.detail)) : `Request failed (${res.status})`);
    return data;
  }, [base, token, onAuthFail]);
}

/* ---------------------------------------------------------------- form pieces */

function Text({ label, value, onChange, long }) {
  const ta = useRef(null);
  useEffect(() => { if (ta.current) { ta.current.style.height = '0'; ta.current.style.height = ta.current.scrollHeight + 2 + 'px'; } }, [value, long]);
  return (
    <label className="f">
      <span className="f__label">{label}</span>
      {long ? <textarea ref={ta} rows={2} value={value} onChange={(e) => onChange(e.target.value)} /> : <input type="text" value={value} onChange={(e) => onChange(e.target.value)} />}
    </label>
  );
}

function ImageField({ label, value, onChange, ctx }) {
  const file = useRef(null);
  const [busy, setBusy] = useState(false);
  const isPdf = /\.pdf$|application\/pdf/i.test(value) || ctx.pdfUrls.has(value);
  const preview = withMedia(value, ctx.base);
  const pick = async (f) => {
    if (!f) return;
    setBusy(true);
    try { const info = await ctx.upload(f); onChange(info.url, info); } catch (e) { ctx.toast(e.message, true); } finally { setBusy(false); if (file.current) file.current.value = ''; }
  };
  return (
    <div className="f f--img">
      <span className="f__label">{label}</span>
      <div className="img">
        <div className="img__thumb">{value && !isPdf ? <img src={preview.startsWith('/') ? preview : preview} alt="" /> : <span>{isPdf ? 'PDF' : 'No file'}</span>}</div>
        <div className="img__side">
          <input type="text" value={value} onChange={(e) => onChange(e.target.value)} placeholder="/img/photo.webp or https://..." />
          <div className="row">
            <button type="button" className="btn" disabled={busy} onClick={() => file.current?.click()}>{busy ? 'Uploading…' : 'Upload new'}</button>
            <button type="button" className="btn btn--ghost" onClick={() => ctx.pickFromLibrary((url) => onChange(url))}>Choose from library</button>
            {value && <a className="btn btn--ghost" href={preview} target="_blank" rel="noreferrer">Open</a>}
          </div>
          <input ref={file} type="file" hidden accept="image/*,application/pdf" onChange={(e) => pick(e.target.files?.[0])} />
        </div>
      </div>
    </div>
  );
}

function Primitive({ k, value, onChange, ctx }) {
  const label = human(k);
  if (typeof value === 'boolean') return <label className="f f--check"><input type="checkbox" checked={value} onChange={(e) => onChange(e.target.checked)} /><span>{label}</span></label>;
  if (typeof value === 'number') return <label className="f"><span className="f__label">{label}</span><input type="number" step="any" value={value} onChange={(e) => onChange(e.target.value === '' ? 0 : Number(e.target.value))} /></label>;
  const s = value ?? '';
  if (IMAGEY.test(k) || /^\/(img|certs|resumes)\//.test(s) || s.startsWith('/api/media/')) return <ImageField label={label} value={s} onChange={onChange} ctx={ctx} />;
  return <Text label={label} value={s} onChange={onChange} long={LONG.test(k) || s.length > 90 || s.includes('\n')} />;
}

function Node({ k, value, onChange, ctx, depth = 0 }) {
  if (Array.isArray(value)) return <ListEditor k={k} value={value} onChange={onChange} ctx={ctx} depth={depth} />;
  if (value && typeof value === 'object') return <ObjectEditor k={k} value={value} onChange={onChange} ctx={ctx} depth={depth} />;
  return <Primitive k={k} value={value} onChange={onChange} ctx={ctx} />;
}

function ObjectEditor({ k, value, onChange, ctx, depth }) {
  const set = (key, v, info) => {
    const next = { ...value, [key]: v };
    if (info && IMAGEY.test(key)) { if ('w' in value && info.w) next.w = info.w; if ('h' in value && info.h) next.h = info.h; }
    onChange(next);
  };
  const body = Object.entries(value).map(([key, v]) => (
    typeof v === 'string' || typeof v === 'number' || typeof v === 'boolean'
      ? <Primitive key={key} k={key} value={v} onChange={(nv, info) => set(key, nv, info)} ctx={ctx} />
      : <Node key={key} k={key} value={v} onChange={(nv) => set(key, nv)} ctx={ctx} depth={depth + 1} />
  ));
  if (depth === 0) return <div className="obj">{body}</div>;
  return <fieldset className="set"><legend>{human(k)}</legend><div className="obj">{body}</div></fieldset>;
}

function ListEditor({ k, value, onChange, ctx, depth }) {
  const [open, setOpen] = useState(() => new Set());
  const simple = value.every((v) => typeof v !== 'object' || v === null);
  const sample = value.find((v) => v && typeof v === 'object') ?? '';
  const move = (i, d) => { const n = [...value]; const j = i + d; if (j < 0 || j >= n.length) return; [n[i], n[j]] = [n[j], n[i]]; onChange(n); };
  const toggle = (i) => setOpen((s) => { const n = new Set(s); n.has(i) ? n.delete(i) : n.add(i); return n; });
  const add = () => { onChange([...value, typeof sample === 'object' ? blank(sample) : '']); setOpen((s) => new Set(s).add(value.length)); };
  return (
    <fieldset className="set">
      <legend>{human(k)} <em>{value.length}</em></legend>
      {value.map((it, i) => (
        <div className="item" key={i}>
          <div className="item__bar">
            {simple ? null : <button type="button" className="item__title" onClick={() => toggle(i)} aria-expanded={open.has(i)}><span className={open.has(i) ? 'caret is-open' : 'caret'} />{itemTitle(it, i)}</button>}
            {simple && <input className="item__inline" type="text" value={it ?? ''} onChange={(e) => onChange(value.map((x, j) => (j === i ? e.target.value : x)))} />}
            <span className="item__tools">
              <button type="button" title="Move up" onClick={() => move(i, -1)} disabled={i === 0}>↑</button>
              <button type="button" title="Move down" onClick={() => move(i, 1)} disabled={i === value.length - 1}>↓</button>
              {!simple && <button type="button" title="Duplicate" onClick={() => { const n = [...value]; n.splice(i + 1, 0, JSON.parse(JSON.stringify(it))); onChange(n); }}>⧉</button>}
              <button type="button" title="Delete" className="danger" onClick={() => { if (window.confirm('Delete this item?')) onChange(value.filter((_, j) => j !== i)); }}>✕</button>
            </span>
          </div>
          {!simple && open.has(i) && <div className="item__body"><Node k={`${k}-${i}`} value={it} onChange={(nv) => onChange(value.map((x, j) => (j === i ? nv : x)))} ctx={ctx} depth={0} /></div>}
        </div>
      ))}
      <button type="button" className="btn btn--ghost add" onClick={add}>+ Add {human(k).toLowerCase().replace(/s$/, '')}</button>
    </fieldset>
  );
}

/* ---------------------------------------------------------------- panels */

function Library({ api, base, onPick, onClose, ctx }) {
  const [items, setItems] = useState(null);
  const file = useRef(null);
  const load = useCallback(() => api('/api/admin/media').then(setItems).catch((e) => ctx.toast(e.message, true)), [api, ctx]);
  useEffect(() => { load(); }, [load]);
  const up = async (f) => { if (!f) return; try { await ctx.upload(f); load(); } catch (e) { ctx.toast(e.message, true); } };
  return (
    <section className="panel">
      <header className="panel__head"><h2>Media library</h2><div className="row">
        <button className="btn" onClick={() => file.current?.click()}>Upload</button>
        {onClose && <button className="btn btn--ghost" onClick={onClose}>Close</button>}
      </div></header>
      <input ref={file} type="file" hidden accept="image/*,application/pdf" onChange={(e) => up(e.target.files?.[0])} />
      <p className="hint">Images are converted to WebP and resized to at most 2000 px. PDFs are kept as they are.</p>
      {!items ? <p className="hint">Loading…</p> : !items.length ? <p className="hint">Nothing uploaded yet.</p> : (
        <div className="grid">
          {items.map((m) => (
            <figure className="tile" key={m.id}>
              <button type="button" className="tile__img" onClick={() => onPick?.(m.url)} disabled={!onPick}>
                {m.mime === 'application/pdf' ? <span>PDF</span> : <img src={base + m.url} alt="" loading="lazy" />}
              </button>
              <figcaption><b>{m.filename}</b><small>{m.w ? `${m.w}×${m.h} · ` : ''}{Math.round(m.size / 1024)} KB</small>
                <span className="row"><button className="link" onClick={() => navigator.clipboard?.writeText(m.url).then(() => ctx.toast('Path copied'))}>Copy path</button>
                  <button className="link danger" onClick={async () => { if (window.confirm('Delete this file? Any place that uses it will show a broken image.')) { await api(`/api/admin/media/${m.id}`, { method: 'DELETE' }); load(); } }}>Delete</button></span>
              </figcaption>
            </figure>
          ))}
        </div>
      )}
    </section>
  );
}

function Inbox({ api, ctx }) {
  const [rows, setRows] = useState(null);
  const load = useCallback(() => api('/api/admin/messages').then(setRows).catch((e) => ctx.toast(e.message, true)), [api, ctx]);
  useEffect(() => { load(); }, [load]);
  return (
    <section className="panel">
      <header className="panel__head"><h2>Inbox</h2><button className="btn btn--ghost" onClick={load}>Refresh</button></header>
      {!rows ? <p className="hint">Loading…</p> : !rows.length ? <p className="hint">No messages yet. Everything sent from the contact form lands here, even when email is not set up.</p> : rows.map((m) => (
        <article className={`msg ${m.read ? '' : 'is-new'}`} key={m.id}>
          <header><b>{m.subject}</b><time>{new Date(m.createdAt).toLocaleString()}</time></header>
          <p className="msg__from">{m.name} · <a href={`mailto:${m.email}?subject=Re: ${encodeURIComponent(m.subject)}`}>{m.email}</a>{m.emailed ? ' · emailed to you' : ''}</p>
          <p className="msg__body">{m.message}</p>
          <div className="row">
            {!m.read && <button className="link" onClick={async () => { await api(`/api/admin/messages/${m.id}/read`, { method: 'POST' }); load(); }}>Mark as read</button>}
            <button className="link danger" onClick={async () => { if (window.confirm('Delete this message?')) { await api(`/api/admin/messages/${m.id}`, { method: 'DELETE' }); load(); } }}>Delete</button>
          </div>
        </article>
      ))}
    </section>
  );
}

function History({ api, ctx, onRestored }) {
  const [rows, setRows] = useState(null);
  const load = useCallback(() => api('/api/admin/revisions').then(setRows).catch((e) => ctx.toast(e.message, true)), [api, ctx]);
  useEffect(() => { load(); }, [load]);
  return (
    <section className="panel">
      <header className="panel__head"><h2>Version history</h2>
        <button className="btn btn--ghost danger" onClick={async () => { if (window.confirm('Replace everything with the default content that shipped with the site?')) { await api('/api/admin/reset', { method: 'POST' }); ctx.toast('Reset to default'); onRestored(); load(); } }}>Reset to default</button></header>
      <p className="hint">Every save keeps the version before it. Restoring one is itself saved, so you can always undo.</p>
      {!rows ? <p className="hint">Loading…</p> : !rows.length ? <p className="hint">No earlier versions yet.</p> : rows.map((r) => (
        <div className="rev" key={r.id}><span><b>{new Date(r.createdAt).toLocaleString()}</b><small>{r.note} · {Math.round(r.bytes / 1024)} KB</small></span>
          <button className="btn btn--ghost" onClick={async () => { if (window.confirm('Restore this version? Unsaved edits here will be lost.')) { await api(`/api/admin/revisions/${r.id}/restore`, { method: 'POST' }); ctx.toast('Version restored'); onRestored(); load(); } }}>Restore</button></div>
      ))}
    </section>
  );
}

function Raw({ data, onApply, ctx }) {
  const [text, setText] = useState(() => JSON.stringify(data, null, 2));
  const file = useRef(null);
  useEffect(() => { setText(JSON.stringify(data, null, 2)); }, [data]);
  const apply = (t = text) => { try { const v = JSON.parse(t); if (!v || typeof v !== 'object' || Array.isArray(v)) throw new Error('Must be a JSON object'); onApply(v); ctx.toast('Applied. Remember to save.'); } catch (e) { ctx.toast(`Not valid JSON: ${e.message}`, true); } };
  const download = () => { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' })); a.download = 'site.json'; a.click(); URL.revokeObjectURL(a.href); };
  return (
    <section className="panel">
      <header className="panel__head"><h2>Raw JSON</h2><div className="row">
        <button className="btn btn--ghost" onClick={download}>Download site.json</button>
        <button className="btn btn--ghost" onClick={() => file.current?.click()}>Import file</button>
        <button className="btn" onClick={() => apply()}>Apply</button></div></header>
      <p className="hint">Download this file and put it in <code>src/content/site.json</code> (and <code>backend/seed/site.json</code>) now and then, so the copy baked into the site stays up to date.</p>
      <input ref={file} type="file" hidden accept="application/json" onChange={async (e) => { const f = e.target.files?.[0]; if (f) { const t = await f.text(); setText(t); apply(t); } e.target.value = ''; }} />
      <textarea className="raw" spellCheck={false} value={text} onChange={(e) => setText(e.target.value)} />
    </section>
  );
}

/* ---------------------------------------------------------------- shell */

function Login({ base, setBase, onToken }) {
  const [pw, setPw] = useState('');
  const [code, setCode] = useState('');
  const [needCode, setNeedCode] = useState(false);
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  const secure = /^https:\/\//i.test(base) || /^http:\/\/(localhost|127\.0\.0\.1)(:|\/|$)/i.test(base);
  useEffect(() => {
    if (!base) return;
    fetch(base + '/api/admin/login-info').then((r) => r.json()).then((d) => setNeedCode(!!d.totp)).catch(() => {});
  }, [base]);
  const submit = async (e) => {
    e.preventDefault(); setBusy(true); setErr('');
    try {
      if (!secure) throw new Error('For safety the password is only sent to an https:// address.');
      const res = await fetch(base + '/api/admin/login', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ password: pw, code }) });
      const d = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(d.detail || 'Could not sign in.');
      onToken(d.token);
    } catch (e2) { setErr(e2.message === 'Failed to fetch' ? 'Cannot reach the server. If it is asleep, wait a minute and try again.' : e2.message); } finally { setBusy(false); }
  };
  return (
    <main className="login">
      <form onSubmit={submit}>
        <h1>Content editor</h1>
        <p className="hint">Nimish Bagwale · portfolio</p>
        {!BUILD_API && <label className="f"><span className="f__label">API address</span><input type="text" value={base} onChange={(e) => setBase(e.target.value.replace(/\/$/, ''))} placeholder="https://your-api.onrender.com" /></label>}
        <label className="f"><span className="f__label">Password</span><input type="password" autoFocus value={pw} onChange={(e) => setPw(e.target.value)} autoComplete="current-password" /></label>
        {needCode && <label className="f"><span className="f__label">Code from your authenticator app</span><input type="text" inputMode="numeric" autoComplete="one-time-code" maxLength={8} value={code} onChange={(e) => setCode(e.target.value)} /></label>}
        {err && <p className="err" role="alert">{err}</p>}
        <button className="btn btn--solid" disabled={busy || !pw || (needCode && code.length < 6)}>{busy ? 'Signing in…' : 'Sign in'}</button>
      </form>
    </main>
  );
}

export default function Admin() {
  const [base, setBase] = useState(() => BUILD_API || get(API_KEY));
  const [token, setToken] = useState(() => { try { return sessionStorage.getItem(TOKEN) || ''; } catch { return ''; } });
  const [saved, setSaved] = useState(null);
  const [draft, setDraft] = useState(null);
  const [tab, setTab] = useState('profile');
  const [toast, setToastState] = useState(null);
  const [lib, setLib] = useState(null);
  const [saving, setSaving] = useState(false);
  const [pdfUrls] = useState(() => new Set());

  useEffect(() => { document.title = 'Content editor'; const m = document.createElement('meta'); m.name = 'robots'; m.content = 'noindex'; document.head.appendChild(m); return () => m.remove(); }, []);
  useEffect(() => { try { if (!BUILD_API && base) localStorage.setItem(API_KEY, base); } catch { /* ignore */ } }, [base]);

  const clear = useCallback(() => { try { sessionStorage.removeItem(TOKEN); } catch { /* ignore */ } setToken(''); setSaved(null); setDraft(null); }, []);
  const signOut = clear;
  const api = useApi(base, token, clear);
  const logout = useCallback(async (everywhere = false) => {
    try { await api(everywhere ? '/api/admin/logout-everywhere' : '/api/admin/logout', { method: 'POST' }); } catch { /* the token is dropped below either way */ }
    clear();
  }, [api, clear]);

  /* sign out after 20 minutes without any activity */
  useEffect(() => {
    if (!token) return;
    let t; const arm = () => { clearTimeout(t); t = setTimeout(() => logout(false), 20 * 60 * 1000); };
    const ev = ['pointerdown', 'keydown', 'scroll'];
    ev.forEach((e) => window.addEventListener(e, arm, { passive: true })); arm();
    return () => { clearTimeout(t); ev.forEach((e) => window.removeEventListener(e, arm)); };
  }, [token, logout]);
  const flash = useCallback((msg, bad = false) => { setToastState({ msg, bad, id: Date.now() }); }, []);
  useEffect(() => { if (!toast) return; const t = setTimeout(() => setToastState(null), bad(toast) ? 6000 : 2600); return () => clearTimeout(t); }, [toast]);

  const load = useCallback(async () => {
    try { const d = clean(await api('/api/content')); setSaved(d); setDraft(d); } catch (e) { flash(e.message, true); }
  }, [api, flash]);
  useEffect(() => { if (token) load(); }, [token, load]);

  const dirty = useMemo(() => saved && draft && !same(saved, draft), [saved, draft]);
  useEffect(() => { const h = (e) => { if (dirty) { e.preventDefault(); e.returnValue = ''; } }; window.addEventListener('beforeunload', h); return () => window.removeEventListener('beforeunload', h); }, [dirty]);

  const save = useCallback(async () => {
    setSaving(true);
    try { await api('/api/admin/content', { method: 'PUT', json: draft }); setSaved(draft); flash('Saved. The live site updates within about 20 seconds.'); } catch (e) { flash(e.message, true); } finally { setSaving(false); }
  }, [api, draft, flash]);
  useEffect(() => { const h = (e) => { if ((e.ctrlKey || e.metaKey) && e.key === 's') { e.preventDefault(); if (dirty && !saving) save(); } }; window.addEventListener('keydown', h); return () => window.removeEventListener('keydown', h); }, [dirty, saving, save]);

  const upload = useCallback(async (file) => {
    const fd = new FormData(); fd.append('file', file);
    const info = await api('/api/admin/media', { method: 'POST', body: fd });
    if (info.mime === 'application/pdf') pdfUrls.add(info.url);
    flash('Uploaded');
    return info;
  }, [api, flash, pdfUrls]);

  const ctx = useMemo(() => ({ base, upload, toast: flash, pdfUrls, pickFromLibrary: (cb) => setLib(() => cb) }), [base, upload, flash, pdfUrls]);

  if (!token) return <Login base={base} setBase={setBase} onToken={(t) => { try { sessionStorage.setItem(TOKEN, t); } catch { /* ignore */ } setToken(t); }} />;

  const keys = draft ? Object.keys(draft) : [];
  const tabs = [...keys.map((k) => [k, SECTION_NAMES[k] || human(k)]), ['_media', 'Media library'], ['_inbox', 'Inbox'], ['_history', 'Version history'], ['_raw', 'Raw JSON']];

  return (
    <div className="shell">
      <header className="top">
        <b>Content editor</b>
        <span className={`state ${dirty ? 'is-dirty' : ''}`}>{dirty ? 'Unsaved changes' : 'All changes saved'}</span>
        <span className="grow" />
        <a className="btn btn--ghost" href="/" target="_blank" rel="noreferrer">View site</a>
        <button className="btn btn--ghost" disabled={!dirty} onClick={() => { if (window.confirm('Discard your unsaved edits?')) setDraft(saved); }}>Discard</button>
        <button className="btn btn--solid" disabled={!dirty || saving} onClick={save}>{saving ? 'Saving…' : 'Save'}</button>
        <button className="btn btn--ghost" title="Sign out" onClick={() => logout(false)}>Sign out</button>
        <button className="btn btn--ghost" title="Sign out every browser that is signed in" onClick={() => { if (window.confirm('Sign out everywhere, including other devices?')) logout(true); }}>Sign out everywhere</button>
      </header>
      <div className="body">
        <nav className="side" aria-label="Sections">
          {tabs.map(([k, name], i) => (
            <button key={k} className={`${tab === k ? 'is-on' : ''} ${k === '_media' ? 'gap' : ''}`} onClick={() => setTab(k)}>{name}</button>
          ))}
        </nav>
        <main className="main">
          {!draft ? <p className="hint">Loading content… the server may take up to a minute to wake up.</p> : tab === '_media' ? <Library api={api} base={base} ctx={ctx} />
            : tab === '_inbox' ? <Inbox api={api} ctx={ctx} />
            : tab === '_history' ? <History api={api} ctx={ctx} onRestored={load} />
            : tab === '_raw' ? <Raw data={draft} onApply={setDraft} ctx={ctx} />
            : draft[tab] === undefined ? null : (
              <section className="panel">
                <header className="panel__head"><h2>{SECTION_NAMES[tab] || human(tab)}</h2></header>
                <Node k={tab} value={draft[tab]} onChange={(v) => setDraft((d) => ({ ...d, [tab]: v }))} ctx={ctx} />
              </section>
            )}
        </main>
      </div>
      {lib && (
        <div className="modal" role="dialog" aria-modal="true" onClick={(e) => e.target === e.currentTarget && setLib(null)}>
          <div className="modal__box"><Library api={api} base={base} ctx={ctx} onClose={() => setLib(null)} onPick={(url) => { lib(url); setLib(null); }} /></div>
        </div>
      )}
      {toast && <div className={`toast ${toast.bad ? 'is-bad' : ''}`} role="status">{toast.msg}</div>}
    </div>
  );
}

function bad(t) { return t && t.bad; }
