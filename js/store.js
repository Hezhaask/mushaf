// Settings and bookmarks in localStorage; the user's own background picture in IndexedDB.
// Everything stays on this device.
export const DEFAULTS = {
  mode: 'scroll', speed: 8, time: 60, stop: 'end', repeat: false, rFrom: 1, rTo: 10,
  view: 'auto', fit: 'page', zoom: 100, board: false,
  paper: 'cream', paperC: '#F3E9D2', ink: 'black', inkC: '#1F2A44', light: 100, frame: true, marks: true,
  desk: 'auto', deskC: '#C9C2AC', pattern: 'none', page: 1, bookmarks: [],
  tap: true, tBamoki: true, tSaadi: true, tFirst: 'bamoki', tSize: 19,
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
export const kvGet = async k => { try { return await db('readonly', s => s.get(k)); } catch { return null; } };
export const kvPut = async (k, v) => { try { await db('readwrite', s => s.put(v, k)); } catch {} };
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

/* ---------- the reader's own notes, and the places where reading stopped ---------- */
const read = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) || d; } catch { return d; } };
const write = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); return true; } catch { return false; } };
const isAyah = v => Number.isInteger(+v) && +v >= 1 && +v <= 6236;

export const notes = read('mushaf.notes', {});               // {ayah: {x: text, t: time}}
export function setNote(v, text) {
  if (text.trim()) notes[v] = { x: text, t: Date.now() }; else delete notes[v];
  navigator.storage?.persist?.().catch(() => {});            // ask the browser not to clear this site's data
  return write('mushaf.notes', notes);
}

export let stops = read('mushaf.stops', []).filter(s => s && isAyah(s.v) && s.t);   // newest first: {v, t, id, m: marked by hand}
let sid = Date.now(), seen = Date.now();
// One automatic entry per sitting; a new sitting begins after half an hour away.
export function stopAt(v, byHand, samePage) {
  const now = Date.now();
  if (now - seen > 18e5) sid = now;
  seen = now;
  if (byHand) { stops = stops.filter(s => !(s.m && s.v === v)); stops.unshift({ v, t: now, id: sid, m: 1 }); }
  else {
    if (stops.some(s => s.m && s.id === sid && samePage(s.v))) return;   // the hand-made mark on this page is better
    stops = stops.filter(s => s.m || s.id !== sid);
    stops.unshift({ v, t: now, id: sid });
  }
  stops = stops.slice(0, 60);
  return write('mushaf.stops', stops);
}
export function dropStop(s) { stops = stops.filter(x => x !== s); write('mushaf.stops', stops); }

export const backup = S => JSON.stringify({ app: 'mushaf', version: 1, saved: new Date().toISOString(), notes, stops, bookmarks: S.bookmarks }, null, 1);
// Merge a backup file; for the same ayah the newer note stays.
export function restore(text, S) {
  const d = JSON.parse(text);
  if (d.app !== 'mushaf') throw new Error('not a backup');
  let n = 0;
  for (const [v, o] of Object.entries(d.notes || {})) if (isAyah(v) && o && typeof o.x === 'string' && !(notes[v] && notes[v].t >= o.t)) { notes[v] = { x: o.x, t: +o.t || Date.now() }; n++; }
  const key = s => s.v + ':' + s.t, have = new Set(stops.map(key));
  for (const s of d.stops || []) if (s && isAyah(s.v) && +s.t && !have.has(key(s))) stops.push({ v: +s.v, t: +s.t, id: +s.id || +s.t, ...(s.m ? { m: 1 } : {}) });
  stops.sort((a, b) => b.t - a.t); stops = stops.slice(0, 60);
  for (const p of d.bookmarks || []) if (Number.isInteger(p) && p >= 1 && p <= 604 && !S.bookmarks.includes(p)) S.bookmarks.push(p);
  write('mushaf.notes', notes); write('mushaf.stops', stops);
  return n;
}
