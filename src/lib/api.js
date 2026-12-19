/* Where the backend lives. VITE_API_URL at build time, or (admin only) a value saved in the browser. */
export const API = (import.meta.env.VITE_API_URL || '').replace(/\/$/, '');

/* Uploaded images are stored in content as /api/media/<id>; point them at the API host. */
export function withMedia(value, base = API) {
  if (typeof value === 'string') return value.startsWith('/api/media/') && base ? base + value : value;
  if (Array.isArray(value)) return value.map((v) => withMedia(v, base));
  if (value && typeof value === 'object') return Object.fromEntries(Object.entries(value).map(([k, v]) => [k, withMedia(v, base)]));
  return value;
}

const URL_KEYS = /^(href|url|link|image|src|photo|resume|cover)$/i;
const SAFE_URL = /^(https?:\/\/|mailto:|tel:|\/(?!\/)|#)/i;

/* Content is data, never code. Anything in a link or image field that is not http(s), mailto, tel
   or a path on this site is dropped, so a bad value (for example javascript:...) cannot run. */
export function sanitize(value, key = '') {
  if (typeof value === 'string') {
    if (key === 'email') return /^[^\s@<>"'?&]+@[^\s@<>"'?&]+\.[^\s@<>"'?&]+$/.test(value) ? value : '';
    return URL_KEYS.test(key) && value && !SAFE_URL.test(value.replace(/[\u0000-\u0020]/g, '')) ? '' : value;
  }
  if (Array.isArray(value)) return value.map((v) => sanitize(v, key));
  if (value && typeof value === 'object') return Object.fromEntries(Object.entries(value).map(([k, v]) => [k, sanitize(v, k)]));
  return value;
}
