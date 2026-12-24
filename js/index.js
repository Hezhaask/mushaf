// Index, search and bookmarks
import * as D from './data.js';
import { el } from './page.js';
import { notes, stops, dropStop } from './store.js';
const { kd } = D, $ = id => document.getElementById(id);

export function initIndex(app) {
  const { S } = app;
  let tab = 'surah', limit = 30;
  const go = where => { $('dIndex').close(); app.open(where); };
  const row = (n, name, side, where, cls) => {
    const b = el('button', 'row ' + (cls || ''));
    b.append(el('b', '', n), el('span', 'nm', name), el('span', 'sd', side));
    b.onclick = () => go(where);
    return b;
  };
  const name = s => D.M.surahs[s - 1][0];
  const where = v => { const [s, a] = D.ref(v); return `${name(s)} ${kd(a)}`; };
  const page = v => 'لاپەڕە ' + kd(D.placeOf(v)[0]);

  function lists() {
    const here = D.lastOf(app.page()), out = [];
    if (tab === 'surah') {
      const c = D.surahOf(here);
      D.M.surahs.forEach((s, i) => out.push(row(kd(i + 1), s[0], `${kd(s[2])} ئایەت · ${page(D.first[i + 1])}`, { ayah: D.first[i + 1] }, i + 1 === c && 'now')));
    } else if (tab === 'marks') {
      const n = app.page(), on = S.bookmarks.includes(n), b = el('button', 'wide', on ? `لابردنی نیشانەی لاپەڕە ${kd(n)}` : `نیشانەکردنی لاپەڕە ${kd(n)}`);
      b.onclick = () => { flip(n); draw(); };
      out.push(b);
      if (!S.bookmarks.length) out.push(el('p', '', 'هێشتا هیچ لاپەڕەیەکت نیشانە نەکردووە.'));
      for (const m of [...S.bookmarks].sort((a, c) => a - c)) {
        const w = el('div', 'pair'), x = el('button', 'del', '×');
        x.setAttribute('aria-label', 'لابردنی نیشانەی لاپەڕە ' + kd(m));
        x.onclick = () => { flip(m); draw(); };
        w.append(row(kd(m), name(D.surahOf(D.M.pages[m - 1].v)), 'جوزء ' + kd(D.juzOfPage(m)), { page: m }), x);
        out.push(w);
      }
    } else if (tab === 'stops') {
      if (!stops.length) out.push(el('p', '', 'هێشتا هیچ شوێنێک پاشەکەوت نەکراوە. شوێنی وەستانت خۆکار پاشەکەوت دەبێت، یان لەسەر ئایەتێک «لێرە وەستام» دابگرە.'));
      for (const s of stops) {
        const w = el('div', 'pair'), x = el('button', 'del', '×'), b = row(s.m ? '★' : '', D.nameOf(s.v), `${D.when(s.t)} · لاپەڕە ${kd(D.startOf(s.v)[0])}`, { ayah: s.v, highlight: true }, 'two');
        x.setAttribute('aria-label', 'سڕینەوەی ' + D.nameOf(s.v));
        x.onclick = () => { dropStop(s); draw(); };
        w.append(b, x); out.push(w);
      }
    } else if (tab === 'notes') {
      const all = Object.entries(notes).sort((a, b) => a[0] - b[0]);
      if (!all.length) out.push(el('p', '', 'هێشتا هیچ تێبینییەکت نەنووسیوە. کلیک لەسەر ئایەتێک بکە و «تێبینی» هەڵبژێرە.'));
      for (const [v, n] of all) {
        const b = el('button', 'ayah');
        b.append(el('b', '', D.nameOf(+v)), el('span', 'nx', n.x), el('span', 'sd', D.when(n.t)));
        b.onclick = () => { $('dIndex').close(); app.open({ ayah: +v }); app.sheet(+v, 'note'); };
        out.push(b);
      }
    } else {
      const list = D.M[tab], cur = tab === 'juz' ? D.juzOf(here) : D.hizbOf(here), t = tab === 'juz' ? 'جوزئی ' : 'حیزبی ';
      list.forEach((v, i) => out.push(row(kd(i + 1), t + kd(i + 1), `${where(v)} · ${page(v)}`, { ayah: v }, i + 1 === cur && 'now')));
    }
    return out;
  }
  const flip = n => { const i = S.bookmarks.indexOf(n); if (i < 0) S.bookmarks.push(n); else S.bookmarks.splice(i, 1); app.save(); app.ribbon(); };

  let turn = 0;
  async function results(q) {
    const my = ++turn, out = [];
    for (const p of D.findPlaces(q)) {
      if (p.page) out.push(row('', 'لاپەڕە ' + kd(p.page), 'بڕۆ', { page: p.page }));
      else if (p.surah) out.push(row(kd(p.surah), name(p.surah), page(D.first[p.surah]), { ayah: D.first[p.surah] }));
      else out.push(row('', where(p.ayah), page(p.ayah), { ayah: p.ayah, highlight: true }));
    }
    for (const s of D.findSurahs(q)) out.push(row(kd(s), name(s), page(D.first[s]), { ayah: D.first[s] }));
    $('list').replaceChildren(...out, el('p', '', 'گەڕان لە ئایەتەکاندا…'));
    try { await D.loadSearch(); } catch (e) {
      console.error(e);
      if (my === turn) $('list').replaceChildren(...out, el('p', '', 'دەقی گەڕان بار نەبوو. ئینتەرنێتەکە بپشکنە و دووبارە بنووسە.'));
      return;
    }
    if (my !== turn) return;
    const hits = /^[\d٠-٩۰-۹\s:]+$/.test(q) ? [] : D.findAyahs(q);
    if (hits.length) out.push(el('p', '', `${kd(hits.length)} ئایەت دۆزرایەوە`));
    for (const v of hits.slice(0, limit)) {
      const b = el('button', 'ayah');
      b.append(el('span', 'q', D.verseText(v)), el('span', 'sd', `${where(v)} · لاپەڕە ${kd(D.startOf(v)[0])}`));
      b.onclick = () => go({ ayah: v, highlight: true });
      out.push(b);
    }
    if (hits.length > limit) { const m = el('button', 'wide', 'ئەنجامی زیاتر'); m.onclick = () => { limit += 60; results(q); }; out.push(m); }
    if (!out.length) out.push(el('p', '', 'هیچ نەدۆزرایەوە. دەتوانیت ناوی سوورەت، وشەی ئایەت، ژمارەی لاپەڕە یان ٢:٢٥٥ بنووسیت.'));
    $('list').replaceChildren(...out);
  }
  function draw() {
    const q = $('q').value.trim();
    $('tabs').hidden = !!q;
    if (q) return results(q);
    turn++;
    for (const b of $('tabs').children) b.setAttribute('aria-pressed', b.dataset.tab === tab);
    $('list').replaceChildren(...lists());
    const now = $('list').querySelector('.now');
    $('list').scrollTop = now ? now.offsetTop - $('list').offsetTop - 120 : 0;
  }
  let t = 0;
  $('q').addEventListener('input', () => { limit = 30; clearTimeout(t); t = setTimeout(draw, 200); });
  $('findForm').addEventListener('submit', e => { e.preventDefault(); $('q').blur(); });
  for (const b of $('tabs').children) b.onclick = () => { tab = b.dataset.tab; draw(); };
  $('bIndex').onclick = () => { app.stop(); $('q').value = ''; $('dIndex').showModal(); $('dIndex').focus(); draw(); };
}
