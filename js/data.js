// Mushaf data and fonts. Glyph codes are used exactly as they come from the
// source files; nothing here edits, normalises or re-orders displayed text.
const at = p => new URL('../' + p, import.meta.url);
export const kd = n => String(n).replace(/\d/g, d => '٠١٢٣٤٥٦٧٨٩'[d]);
export const N = 604, AYAHS = 6236;

export let M = null;                 // {surahs:[[arabic, latin, ayahs]], juz:[], hizb:[], pages:[]}
export const first = [0];            // first[s] = index (1..6236) of ayah s:1
const from = [], to = [];            // ayah index -> [page, line] where it starts and ends
const title = [];                    // surah -> [page, line] of its title

async function getJSON(path) {
  const r = await fetch(at(path));
  if (!r.ok) throw new Error('HTTP ' + r.status + ' ' + path);
  return r.json();
}

export async function loadMushaf() {
  const d = await getJSON('data/mushaf.json');
  if (d.pages.length !== N || d.surahs.length !== 114 || d.juz.length !== 30 || d.hizb.length !== 60) throw new Error('mushaf data');
  let v = 1;
  d.surahs.forEach((s, i) => { first[i + 1] = v; v += s[2]; });
  v = 1; let open = false;
  d.pages.forEach((p, i) => p.l.forEach((l, ln) => {
    if (typeof l === 'number') { title[l] = [i + 1, ln]; return; }
    if (l.length === 1) return;
    let k = 0;
    for (const e of l[1]) {
      if (!open) from[v] = [i + 1, ln];
      to[v++] = [i + 1, ln]; open = false; k = e + 1;
    }
    if (k < l[0].length && !open) { from[v] = [i + 1, ln]; open = true; }
  }));
  if (v !== AYAHS + 1) throw new Error('ayah count');
  M = d;
}

export const startOf = v => from[v], endOf = v => to[v], titleOf = s => title[s];
export const surahOf = v => { let s = 114; while (first[s] > v) s--; return s; };
export const ref = v => { const s = surahOf(v); return [s, v - first[s] + 1]; };
export const lastOf = p => p < N ? M.pages[p].v - 1 : AYAHS;                 // last ayah of a page
const part = (list, v) => { let i = list.length; while (list[i - 1] > v) i--; return i; };
export const juzOf = v => part(M.juz, v), hizbOf = v => part(M.hizb, v);
// Running header: the juz that begins on the page, otherwise the one that continues.
export const juzOfPage = p => juzOf(lastOf(p));
export const partRange = (list, i) => [list[i - 1], (list[i] || AYAHS + 1) - 1];
export const surahRange = s => [first[s], first[s] + M.surahs[s - 1][2] - 1];
// Where a passage begins on paper; a surah begins at its title.
export function placeOf(v) { const [s, a] = ref(v); return a === 1 ? title[s] : from[v]; }

const DAYS = ['یەکشەممە', 'دووشەممە', 'سێشەممە', 'چوارشەممە', 'پێنجشەممە', 'هەینی', 'شەممە'];
export function when(t) {
  const d = new Date(t), p = n => String(n).padStart(2, '0'), day = x => new Date(x.getFullYear(), x.getMonth(), x.getDate());
  const ago = Math.round((day(new Date()) - day(d)) / 864e5), name = ago === 0 ? 'ئەمڕۆ' : ago === 1 ? 'دوێنێ' : DAYS[d.getDay()];
  return kd(`${name} ${p(d.getDate())}/${p(d.getMonth() + 1)}/${d.getFullYear()}، ${p(d.getHours())}:${p(d.getMinutes())}`);
}
export const nameOf = v => { const [s, a] = ref(v); return `${M.surahs[s - 1][0]} ${kd(a)}`; };

/* ---------- fonts ---------- */
const KEEP = 5;                                     // each file is about 2 MB when decoded
const PINNED = new Set(['QCF4_QBSML', 'QCF4_Hafs_01']);
const fonts = new Map();
export const pageFont = n => 'QCF4_Hafs_' + String(M.pages[n - 1].f).padStart(2, '0');

export function loadFont(name) {
  const hit = fonts.get(name);
  if (hit) { fonts.delete(name); fonts.set(name, hit); return hit.promise; }
  const face = new FontFace(name, `url(${at('assets/fonts/' + name + (name === 'QCF4_QBSML' ? '' : '_W') + '.woff2')})`);
  const entry = { face };
  entry.promise = face.load().then(f => { document.fonts.add(f); return f; }).catch(e => { fonts.delete(name); throw e; });
  fonts.set(name, entry);
  return entry.promise;
}
export function trimFonts(inUse) {
  const free = [...fonts.keys()].filter(n => !PINNED.has(n) && !inUse.has(n));
  while (fonts.size > KEEP && free.length) {
    const n = free.shift();
    document.fonts.delete(fonts.get(n).face); fonts.delete(n);
  }
}

/* ---------- search ---------- */
let S = null, verses = null;
const MARKS = /[\u0610-\u061A\u0640\u064B-\u065F\u06D6-\u06ED\u08D3-\u08FF\u200C-\u200F]/g;
const digits = s => s.replace(/[٠-٩]/g, d => d.charCodeAt(0) - 0x660).replace(/[۰-۹]/g, d => d.charCodeAt(0) - 0x6F0);
// Search keys only. The displayed text is never changed.
export const plain = s => digits(s).replace(MARKS, '').replace(/\u0670/g, '').replace(/[ٱأإآ]/g, 'ا').replace(/[ىیي]/g, 'ي').replace(/ک/g, 'ك').replace(/[ةەھ]/g, 'ه').replace(/ؤ/g, 'و').replace(/ئ/g, 'ي').replace(/ء/g, '').replace(/\s+/g, ' ').trim().toLowerCase();
const spelled = s => plain(s.replace(/و\u0670/g, 'ا').replace(/ى\u0670/g, 'ى').replace(/\u0670/g, 'ا'));
const loose = s => plain(s.replace(/و\u0670/g, '').replace(/ى\u0670/g, 'ى')).replace(/ا/g, '');

export async function loadSearch() {
  if (S) return;
  const [t] = await Promise.all([getJSON('data/verses.json'), (async () => {
    const f = new FontFace('UthmanicHafs', `url(${at('assets/fonts/uthmanic_hafs_v22.ttf')})`);
    document.fonts.add(await f.load());
  })()]);
  if (t.length !== AYAHS) throw new Error('verses');
  verses = t;
  S = t.map(x => [plain(x), spelled(x), loose(x)]);
}
export const verseText = v => verses[v - 1];

export function findAyahs(q) {
  const a = plain(q);
  if (a.replace(/ /g, '').length < 2) return [];
  const hit = [], near = [], l = loose(q).replace(/ /g, '');
  const re = l.length > 2 ? new RegExp('(^| )' + [...l].map(c => c.replace(/[^\p{L}\p{N}]/u, '\\$&')).join(' ?')) : null;
  S.forEach((k, i) => {
    if (k[0].includes(a) || k[1].includes(a)) hit.push(i + 1);
    else if (re && re.test(k[2])) near.push(i + 1);
  });
  return hit.concat(near);
}
// Consonant skeleton, so that Kurdish spellings such as بەقەرە or ڕەحمان also find the surah.
const bones = s => plain(s).replace(/^ال/, '').replace(/[اويهەێۆ]/g, '').replace(/ڕ/g, 'ر').replace(/ڵ/g, 'ل').replace(/ڤ/g, 'ف').replace(/[صث]/g, 'س').replace(/ط/g, 'ت').replace(/[ذظض]/g, 'ز');
export function findSurahs(q) {
  const a = plain(q).replace(/^سوره(ت)? /, '');
  if (!a) return [];
  if (/^\d+$/.test(a)) return [];
  const bare = s => plain(s).replace(/^ال/, ''), b = bare(a), lat = s => s.toLowerCase().replace(/[^a-z]/g, '');
  const all = M.surahs.map((s, i) => i + 1), k = bones(q), kurdish = /[ەێۆڕڵڤ]/.test(q);
  const same = kurdish && k.length > 1 ? all.filter(i => bones(M.surahs[i - 1][0]) === k) : [];
  if (same.length) return same;
  return all.filter(i => {
    const [ar, en] = M.surahs[i - 1];
    return bare(ar).startsWith(b) || plain(ar).includes(a) || (/[a-z]/.test(a) && lat(en).includes(lat(a)));
  });
}
// "50" → page, "2:255" or "البقرة 255" → ayah
export function findPlaces(q) {
  const a = digits(q).trim(), out = [];
  let m;
  if (/^\d+$/.test(a)) { if (+a >= 1 && +a <= N) out.push({ page: +a }); if (+a >= 1 && +a <= 114) out.push({ surah: +a }); }
  else if ((m = a.match(/^(\d+)\s*[:：\/\-]\s*(\d+)$/))) { const s = +m[1], y = +m[2]; if (s >= 1 && s <= 114 && y >= 1 && y <= M.surahs[s - 1][2]) out.push({ ayah: first[s] + y - 1 }); }
  else if ((m = a.match(/^(.+?)\s+(\d+)$/))) {
    if (/^(لاپەڕە|لاپه‌ڕه|صفحة|page)$/i.test(m[1])) { if (+m[2] >= 1 && +m[2] <= N) out.push({ page: +m[2] }); }
    else for (const s of findSurahs(m[1])) if (+m[2] >= 1 && +m[2] <= M.surahs[s - 1][2]) out.push({ ayah: first[s] + +m[2] - 1 });
  }
  return out;
}
