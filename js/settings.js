import { DEFAULTS, getImage, putImage, dropImage, backup, restore } from './store.js';
import { kd } from './data.js';
const $ = id => document.getElementById(id), root = document.documentElement;
const PAPER = { cream: '#F8F6EF', white: '#FFFFFF', green: '#E6F0E2', blue: '#E4EDF6', dark: '#141915' };
const INK = { black: '#111111', brown: '#4A2C17', green: '#14532D', white: '#F4F1E8' };
const DESK = { cream: '#DDD9CB', white: '#E4E4E0', green: '#C6D6C2', blue: '#C3D0DE', dark: '#090C0A' };
let bgUrl = '';

const lum = h => { const c = [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16) / 255).map(v => v <= .03928 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4); return .2126 * c[0] + .7152 * c[1] + .0722 * c[2]; };
const contrast = (a, b) => { const x = lum(a), y = lum(b); return (Math.max(x, y) + .05) / (Math.min(x, y) + .05); };

export function applyLook(S) {
  const paper = PAPER[S.paper] || S.paperC, ink = INK[S.ink] || S.inkC, dark = lum(paper) < .18, st = root.style;
  st.setProperty('--paper', paper); st.setProperty('--ink', ink);
  st.setProperty('--desk', S.desk === 'custom' ? S.deskC : DESK[S.paper] || `color-mix(in srgb,${paper} 82%,#000)`);
  st.setProperty('--frame', dark ? '#5E9A75' : '#14532D'); st.setProperty('--orn', dark ? '#D9984A' : '#B45309');
  st.setProperty('--mark', S.marks ? dark ? '#7CC596' : '#1F6B43' : 'inherit');
  st.setProperty('--shade', (100 - S.light) / 100);
  root.classList.toggle('noframe', !S.frame);
  document.body.dataset.pattern = S.pattern;
  st.setProperty('--bg', S.pattern === 'image' && bgUrl ? `url("${bgUrl}")` : 'none');
  return contrast(paper, ink);
}

export function initSettings(app) {
  const { S } = app, form = $('form');
  const LAYOUT = new Set(['mode', 'view', 'fit', 'zoom']);
  function fill() {
    for (const i of form.elements) {
      if (!i.name) continue;
      if (i.type === 'radio') i.checked = S[i.name] === i.value;
      else if (i.type === 'checkbox') i.checked = S[i.name];
      else if (document.activeElement !== i) i.value = S[i.name];
    }
    $('zoomRow').hidden = S.fit !== 'manual';
    $('rangeRow').hidden = S.stop !== 'range';
    $('viewSet').hidden = S.mode !== 'turn';
    $('zoomOut').textContent = kd(S.zoom) + '٪'; $('lightOut').textContent = kd(S.light) + '٪'; $('tSizeOut').textContent = kd(S.tSize);
    $('paperC').hidden = S.paper !== 'custom'; $('inkC').hidden = S.ink !== 'custom'; $('deskC').hidden = S.desk !== 'custom';
    $('imgRow').hidden = S.pattern !== 'image'; $('imgDrop').hidden = !bgUrl;
    $('warn').hidden = applyLook(S) >= 4.5;
  }
  form.addEventListener('input', e => {
    const i = e.target;
    if (!i.name) return;
    if (i.type === 'checkbox') S[i.name] = i.checked;
    else if (i.type === 'number') { const n = Math.round(+i.value); if (!(n >= 1 && n <= 604)) return; S[i.name] = n; }
    else S[i.name] = i.type === 'range' ? +i.value : i.value;
    if (i.name === 'paper') { if (S.paper === 'dark' && S.ink === 'black') S.ink = 'white'; else if (S.paper !== 'dark' && S.paper !== 'custom' && S.ink === 'white') S.ink = 'black'; }
    app.save(); fill(); app.ui();
    if (i.name === 'mode') app.render(); else if (LAYOUT.has(i.name)) app.relayout();
  });
  form.addEventListener('submit', e => e.preventDefault());
  form.addEventListener('focusout', fill);
  const showImage = b => { if (bgUrl) URL.revokeObjectURL(bgUrl); bgUrl = b ? URL.createObjectURL(b) : ''; fill(); };
  $('img').addEventListener('change', async e => {
    const f = e.target.files[0]; e.target.value = '';
    if (!f) return;
    try { showImage(await putImage(f)); } catch (x) { console.error(x); app.toast('ئەم وێنەیە نەکرایەوە. JPG یان PNG تاقی بکەرەوە.'); }
  });
  $('bkSave').onclick = async () => {
    const d = new Date(), name = `mushaf-${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}.json`;
    const file = new File([backup(S)], name, { type: 'application/json' });
    if (matchMedia('(pointer:coarse)').matches && navigator.canShare?.({ files: [file] })) {
      try { await navigator.share({ files: [file] }); return; } catch (e) { if (e.name === 'AbortError') return; }
    }
    const a = document.createElement('a'); a.href = URL.createObjectURL(file); a.download = name; a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 60000);
  };
  $('bkLoad').addEventListener('change', async e => {
    const f = e.target.files[0]; e.target.value = '';
    if (!f) return;
    try { const n = restore(await f.text(), S); app.save(); app.ribbon(); app.paintNotes(); app.toast(`گەڕێنرایەوە: ${kd(n)} تێبینی`); }
    catch (x) { console.error(x); app.toast('ئەم فایلە کۆپیی ئەم ئەپە نییە'); }
  });
  $('imgDrop').onclick = async () => { await dropImage(); showImage(null); };
  $('reset').onclick = () => { const keep = { page: S.page, bookmarks: S.bookmarks }; Object.assign(S, DEFAULTS, keep); app.save(); fill(); app.ui(); app.render(); };
  $('bSet').onclick = () => { app.stop(); fill(); $('dSet').showModal(); $('dSet').focus(); };
  getImage().then(b => { if (b) showImage(b); });
}
