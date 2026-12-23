// Settings and bookmarks in localStorage; the user's own background picture in IndexedDB.
// Everything stays on this device.
export const DEFAULTS = {
  mode: 'scroll', speed: 8, time: 60, stop: 'end', repeat: false, rFrom: 1, rTo: 10,
  view: 'auto', fit: 'page', zoom: 100, board: false,
  paper: 'cream', paperC: '#F3E9D2', ink: 'black', inkC: '#1F2A44', light: 100, frame: true, marks: true,
  desk: 'auto', deskC: '#C9C2AC', pattern: 'none', page: 1, bookmarks: [],
  reciter: 'husary', aStop: 'surah', aRep: 1, aLoop: false, low: false
};
const KEY = 'mushaf.v1';
export function load() {
  let s = {};
  try { s = JSON.parse(localStorage.getItem(KEY) || '{}'); } catch {}
  const out = { ...DEFAULTS, bookmarks: [] };
  for (const k in DEFAULTS) if (typeof s[k] === typeof DEFAULTS[k] && s[k] !== null) out[k] = s[k];
  if (typeof s.theme === 'string' && !s.paper) out.paper = s.theme;          // phase 1 key
  out.page = Math.min(604, Math.max(1, Math.round(out.page) || 1));
  out.bookmarks = (Array.isArray(out.bookmarks) ? out.bookmarks : []).filter(n => n >= 1 && n <= 604);
  return out;
}
export function save(s) { try { localStorage.setItem(KEY, JSON.stringify(s)); } catch {} }

function db(mode, fn) {
  return new Promise((ok, no) => {
    const r = indexedDB.open('mushaf', 1);
    r.onupgradeneeded = () => r.result.createObjectStore('kv');
    r.onerror = () => no(r.error);
    r.onsuccess = () => {
      const q = fn(r.result.transaction('kv', mode).objectStore('kv'));
      q.onsuccess = () => { ok(q.result); r.result.close(); };
      q.onerror = () => no(q.error);
    };
  });
}
export const getImage = async () => { try { return await db('readonly', s => s.get('bg')); } catch { return null; } };
export const dropImage = async () => { try { await db('readwrite', s => s.delete('bg')); } catch {} };
export async function putImage(file) {
  const img = await createImageBitmap(file);
  const k = Math.min(1, 1920 / Math.max(img.width, img.height));
  const c = document.createElement('canvas');
  c.width = Math.round(img.width * k); c.height = Math.round(img.height * k);
  c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
  const blob = await new Promise(r => c.toBlob(r, 'image/jpeg', .85));
  await db('readwrite', s => s.put(blob, 'bg'));
  return blob;
}
