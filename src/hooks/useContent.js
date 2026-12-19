import { useEffect, useState } from 'react';
import fallback from '../content/site.json';
import { API, sanitize, withMedia } from '../lib/api.js';

const KEY = 'nb-content-v1';

function cached() {
  try {
    const raw = JSON.parse(localStorage.getItem(KEY) || 'null');
    return raw && raw.profile ? { ...fallback, ...raw } : null;
  } catch { return null; }
}

/* The page always renders instantly from the copy baked into the build (or the last copy
   fetched from the API). If the API is configured it is asked for fresh content in the
   background, so a sleeping server never leaves the page empty. */
export function useContent() {
  const [content, setContent] = useState(() => sanitize(withMedia((API && cached()) || fallback)));

  useEffect(() => {
    if (!API) return;
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), 70000);
    fetch(`${API}/api/content`, { signal: ctrl.signal })
      .then((r) => (r.ok ? r.json() : Promise.reject(r.status)))
      .then((data) => {
        try { localStorage.setItem(KEY, JSON.stringify(data)); } catch { /* storage may be blocked */ }
        setContent((cur) => (cur._updatedAt && cur._updatedAt === data._updatedAt ? cur : sanitize(withMedia({ ...fallback, ...data }))));
      })
      .catch(() => {})
      .finally(() => clearTimeout(timer));
    return () => { clearTimeout(timer); ctrl.abort(); };
  }, []);

  return content;
}
