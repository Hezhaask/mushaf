// The sheet of one ayah: meaning, tafsir, the reader's note, and "I stopped here".
import * as D from './data.js';
import { el } from './page.js';
import { notes, setNote, stopAt, kvGet, kvPut } from './store.js';
const { kd } = D, $ = id => document.getElementById(id);

/* ---------- sources ---------- */
// Bamoki: always from QuranEnc.com, unchanged and with its version, as its terms ask. Kept on the device after the first use.
const ENC = 'https://quranenc.com/api/v1/', KEY = 'kurdish_bamoki';
let version = null;
const latest = () => version ||= fetch(`${ENC}translations/list/ku`).then(r => r.json()).then(d => d.translations.find(t => t.key === KEY).version).catch(() => { version = null; return null; });
async function bamoki(s) {
  const kept = await kvGet('bamoki:' + s), now = await Promise.race([latest(), new Promise(r => setTimeout(r, kept ? 1500 : 8000, null))]);
  if (kept && (!now || kept.version === now)) return kept;
  try {
    const r = await fetch(`${ENC}translation/sura/${KEY}/${s}`);
    if (!r.ok) throw new Error('HTTP ' + r.status);
    const rows = (await r.json()).result;
    if (rows.length !== D.M.surahs[s - 1][2] || rows.some((x, i) => +x.sura !== s || +x.aya !== i + 1)) throw new Error('bamoki rows');
    const d = { version: now, rows: rows.map(x => [x.translation, x.footnotes]) };
    if (now) kvPut('bamoki:' + s, d);
    return d;
  } catch (e) { if (kept) return kept; throw e; }
}
const saadiFiles = new Map();
function saadi(s) {
  if (!saadiFiles.has(s)) {
    const p = fetch(new URL(`../data/saadi/${s}.json`, import.meta.url)).then(r => { if (!r.ok) throw new Error('HTTP ' + r.status); return r.json(); });
    p.catch(() => saadiFiles.delete(s)); saadiFiles.set(s, p);
  }
  return saadiFiles.get(s);
}

export function initAyah(app) {
  const { S } = app, dlg = $('dAyah'), box = $('yBody');
  let v = 0, tab = '', turn = 0, saveT = 0, dirty = false;
  const TABS = { bamoki: 'باموکی', saadi: 'السعدي', note: 'تێبینی' };
  const open = () => Object.keys(TABS).filter(t => t === 'note' || (t === 'bamoki' ? S.tBamoki : S.tSaadi));

  function fail(what, again) {
    const b = el('button', 'wide', 'دووبارە هەوڵبدەرەوە'); b.onclick = again;
    box.replaceChildren(el('p', '', `${what} بار نەبوو. ئینتەرنێتەکە بپشکنە.`), b);
  }
  async function draw() {
    const my = ++turn, [s, a] = D.ref(v), list = open();
    if (!list.includes(tab)) tab = list.includes(S.tFirst) ? S.tFirst : list[0];
    $('yTitle').textContent = D.nameOf(v);
    $('yPage').textContent = `جوزء ${kd(D.juzOf(v))} · لاپەڕە ${kd(D.startOf(v)[0])}`;
    $('yPrev').disabled = v === 1; $('yNext').disabled = v === D.AYAHS;
    $('yTabs').replaceChildren(...list.map(t => {
      const b = el('button', '', TABS[t] + (t === 'note' && notes[v] ? ' •' : ''));
      b.setAttribute('aria-pressed', t === tab);
      b.onclick = () => { flush(); tab = t; if (t !== 'note') { S.tFirst = t; app.save(); } draw(); };
      return b;
    }));
    $('yText').textContent = '';
    D.loadSearch().then(() => { if (my === turn) $('yText').textContent = D.verseText(v); }, () => {});
    box.scrollTop = 0; box.style.setProperty('--ts', S.tSize + 'px');
    if (tab === 'note') return drawNote();
    box.replaceChildren(el('p', '', 'بارکردن…'));
    try {
      if (tab === 'bamoki') {
        const d = await bamoki(s); if (my !== turn) return;
        const [t, f] = d.rows[a - 1], p = el('p', 'tf', t.trim()); p.lang = 'ckb';
        const src = el('p', 'note', 'وەرگێڕانی واتاکانی قورئان: محەمەد ساڵح باموکی' + (d.version ? `، وەشانی ${d.version}` : '') + '، سەرچاوە: ');
        const l = el('a', '', 'QuranEnc.com'); l.href = 'https://quranenc.com/ku/browse/kurdish_bamoki/' + s; l.target = '_blank'; l.rel = 'noopener'; src.append(l);
        box.replaceChildren(p, ...(f ? [el('p', 'tf small', f)] : []), src);
      } else {
        const g = (await saadi(s)).find(x => x[0] <= a && a <= x[1]); if (my !== turn) return;
        const out = [];
        if (g[1] > g[0]) out.push(el('p', 'note', `تەفسیری ئایەتەکانی ${kd(g[0])} تا ${kd(g[1])} پێکەوەیە.`));
        let here = null;
        for (const t of g[2].split(/\n\s*\n/)) {
          if (!t.trim()) continue;
          const p = el('p', 'tf'); p.lang = 'ar';
          // {12} and {12 - 14} at the start of a paragraph are the ayah numbers of the printed book.
          t.split(/(\{[\d\s،,ـ\-–]+\})/).forEach((x, i) => {
            if (!(i % 2)) return p.append(x);
            p.append(el('b', 'n', kd(x)));
            const n = x.match(/\d+/g).map(Number), range = n.length === 2 && /[ـ\-–]/.test(x);
            if (!here && (range ? n[0] <= a && a <= n[1] : n.includes(a))) here = p;
          });
          out.push(p);
        }
        out.push(el('p', 'note', 'تيسير الكريم الرحمن في تفسير كلام المنان، عبد الرحمن بن ناصر السعدي. دەقی ئەلکترۆنی: QUL (Tarteel).'));
        box.replaceChildren(...out);
        if (here && g[1] > g[0]) { here.classList.add('now'); box.scrollTop = Math.max(0, here.offsetTop - box.offsetTop - 8); }
      }
    } catch (e) { console.error(e); if (my === turn) fail(tab === 'bamoki' ? 'وەرگێڕانی باموکی' : 'تەفسیری السعدي', draw); }
  }

  function drawNote() {
    const t = el('textarea'), info = el('p', 'note'), n = notes[v], del = el('button', 'wide', 'سڕینەوەی تێبینی');
    t.id = 'yNote'; t.value = n ? n.x : ''; t.placeholder = 'تێبینیی خۆت لەسەر ئەم ئایەتە بنووسە…'; t.setAttribute('aria-label', 'تێبینی');
    const say = () => { info.textContent = notes[v] ? 'پاشەکەوت کرا: ' + D.when(notes[v].t) : 'تێبینییەکان خۆکار و تەنها لەسەر ئەم ئامێرە پاشەکەوت دەبن.'; del.hidden = !notes[v]; };
    t.oninput = () => { dirty = true; info.textContent = 'پاشەکەوتکردن…'; clearTimeout(saveT); saveT = setTimeout(() => { flush(); say(); }, 500); };
    let sure = 0;
    del.onclick = () => {
      if (!sure) { sure = 1; del.textContent = 'دڵنیایت؟ دووبارە دابگرە بۆ سڕینەوە'; setTimeout(() => { sure = 0; del.textContent = 'سڕینەوەی تێبینی'; }, 4000); return; }
      dirty = false; clearTimeout(saveT); setNote(v, ''); app.paintNotes(); draw();
    };
    say(); box.replaceChildren(t, info, del);
  }
  function flush() {
    clearTimeout(saveT);
    if (!dirty) return;
    dirty = false;
    if (!setNote(v, $('yNote').value)) app.toast('پاشەکەوت نەکرا: بیرگەی وێبگەڕ پڕە یان داخراوە');
    app.paintNotes();
  }
  function show(n, t) {
    flush(); v = n; if (t) tab = t; else if (!dlg.open) tab = S.tFirst;
    if (!dlg.open) { dlg.showModal(); dlg.focus(); }
    app.choose(v); draw();
  }
  dlg.addEventListener('close', () => { flush(); turn++; app.choose(0); });
  addEventListener('pagehide', flush);
  document.addEventListener('visibilitychange', () => { if (document.hidden) flush(); });
  $('yPrev').onclick = () => show(Math.max(1, v - 1)); $('yNext').onclick = () => show(Math.min(D.AYAHS, v + 1));
  $('yListen').onclick = () => { const x = v; dlg.close(); app.listen(x); };
  $('yStop').onclick = () => { stopAt(v, true); dlg.close(); app.toast(`شوێنی وەستانت پاشەکەوت کرا: ${D.nameOf(v)}`); };
  return { show };
}
