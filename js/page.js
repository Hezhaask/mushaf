// Draws one mushaf page. Glyphs are inserted only after every font of the page
// has loaded, so a fallback font can never show wrong letters.
import { M, loadFont, pageFont, juzOfPage, kd } from './data.js';

const LINE = 16.3;      // width of a full line, in em
const FULL = 15;        // lines at least this wide are full lines; shorter ones are centred, as printed
export const LINE_H = 26.15 / 15;
// Top of a line inside its page, in em (same numbers as app.css)
export const lineY = (p, l) => p < 3 ? 6.3 + l * 2.3 : 2.6 + l * LINE_H;

export const el = (tag, cls, text) => {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text != null) e.textContent = text;
  return e;
};
const cp = c => String.fromCodePoint(c);

export function pageShell(n) {
  const p = el('article', 'page ' + (n % 2 ? 'odd' : 'even') + (n < 3 ? ' opening' : ''));
  p.dataset.page = n;
  p.setAttribute('aria-label', 'لاپەڕەی ' + kd(n));
  return p;
}
export const fontsFor = n => [...new Set(['QCF4_QBSML', 'QCF4_Hafs_01', pageFont(n)])];

export async function fillPage(p) {
  if (p.dataset.state) return;
  const n = +p.dataset.page;
  p.dataset.state = 'loading';
  p.replaceChildren(el('div', 'msg', 'بارکردن…'));
  try {
    p.fonts = fontsFor(n);
    await Promise.all(p.fonts.map(loadFont));
    if (!p.isConnected) return;
    draw(p, n);
    p.dataset.state = 'ready';
    p.dispatchEvent(new CustomEvent('pageready', { bubbles: true }));
  } catch (e) {
    console.error(e);
    p.dataset.state = 'error';
    const m = el('div', 'msg'), b = el('button', '', 'دووبارە هەوڵبدەرەوە');
    m.append(el('div', '', `فۆنتی لاپەڕەی ${kd(n)} بار نەبوو. بۆ پاراستنی دەقەکە بە فۆنتی تر پیشان نادرێت.`), b);
    b.onclick = ev => { ev.stopPropagation(); delete p.dataset.state; fillPage(p); };
    p.replaceChildren(m);
  }
}

function draw(p, n) {
  const d = M.pages[n - 1], font = pageFont(n);
  const top = el('div', 'top'), foot = el('div', 'foot'), frame = el('div', 'frame'), lines = el('div', 'lines');
  // The font has no small header glyph for surah 1, so its title glyph is used, scaled down.
  top.append(d.h ? el('span', '', cp(d.h)) : el('span', 'big', cp(0xF100)), el('span', '', cp(0xF1D8 + juzOfPage(n) - 1)));
  foot.append(el('span', '', kd(n)));
  let v = d.v;
  for (const l of d.l) {
    if (typeof l === 'number') {
      const t = el('div', 'title');
      t.append(el('span', '', cp(0xF100 + l - 1)));
      lines.append(t);
      continue;
    }
    const row = el('div', 'line');
    if (l.length === 1) {                          // basmala, always from the first font
      const s = el('span', '', l[0]); s.style.fontFamily = 'QCF4_Hafs_01'; row.append(s);
    } else {
      row.style.fontFamily = font;
      [...l[0]].forEach((c, i) => {
        const end = l[1].includes(i), s = el('span', end ? 'end' : l[2] && l[2].includes(i) ? 'rub' : '', c);
        s.dataset.v = v;
        if (end) v++;
        row.append(s);
      });
    }
    lines.append(row);
  }
  frame.append(lines);
  p.replaceChildren(top, frame, foot);
  align(p, lines);
}

// The font already sets each full line to almost the same width (about 16.1em).
// The small remainder is shared between the words so both margins are straight.
function align(p, lines) {
  const u = parseFloat(getComputedStyle(p).fontSize);
  const rows = [...lines.querySelectorAll('.line')];
  const w = rows.map(r => [...r.children].reduce((s, c) => s + c.getBoundingClientRect().width, 0) / u);
  rows.forEach((r, i) => {
    if (w[i] < FULL || r.children.length < 2) return;
    const gap = (LINE - w[i]) / (r.children.length - 1);
    r.style.setProperty('--gap', gap.toFixed(4) + 'em');
    r.classList.add('full');
  });
}
