import * as D from './data.js';
import { el, pageShell, fillPage, fontsFor, lineY, LINE_H } from './page.js';
import { load, save as store, stops, stopAt, notes } from './store.js';
import { initIndex } from './index.js';
import { initSettings, applyLook } from './settings.js';
import { initAudio } from './audio.js';
import { initAyah } from './ayah.js';

const { kd, N } = D;
const $ = id => document.getElementById(id);
const root = document.documentElement, body = document.body;
const stage = $('stage'), track = $('track');
const PAGE_W = 19.4, PAGE_H = 31, PITCH = 31.7, PAD = .5;                         // em, same as app.css
const SPEEDS = [1, 2, 3, 4, 5, 6, 8, 10, 12, 15, 20, 25, 30, 40, 60];             // lines per minute
const TIMES = [5, 10, 15, 20, 30, 45, 60, 90, 120, 150, 180, 240, 300, 420, 600]; // seconds per page

const S = load();
if (!SPEEDS.includes(S.speed)) S.speed = 8;
if (!TIMES.includes(S.time)) S.time = 60;
let saveT = 0;
const save = () => { clearTimeout(saveT); saveT = setTimeout(() => store(S), 200); };
addEventListener('pagehide', () => store(S));

/* ---------- layout ---------- */
let u = 20, cur = S.page, anchor = 0, mark = 0, markT = 0;
const two = () => S.mode === 'turn' && (S.view === 'two' || (S.view === 'auto' && innerWidth > innerHeight * 1.2));
const leaf = n => !two() ? [n] : n % 2 ? [n, n + 1] : [n - 1, n];                 // odd page on the right

function measure() {
  const n = two() ? 2 : 1, W = innerWidth, H = innerHeight;
  const whole = Math.min(W / (PAGE_W * n), H / PAGE_H);
  u = S.fit === 'width' ? W / (PAGE_W * n) : S.fit === 'manual' ? whole * S.zoom / 100 : whole;
  root.style.setProperty('--u', u + 'px');
}
const pageTop = n => (PAD + (n - 1) * PITCH) * u;                                 // inside the scroll track
const yOf = ([p, l]) => pageTop(p) + lineY(p, l) * u;

function render(dir) {
  measure();
  body.classList.toggle('scroll', S.mode === 'scroll');
  body.classList.toggle('turn', S.mode === 'turn');
  track.style.transform = '';
  track.replaceChildren();
  if (S.mode === 'scroll') {
    track.style.height = pageTop(N) + PAGE_H * u + innerHeight / 2 + 'px';
    pos = Math.max(0, pageTop(cur) - PAD * u);
    stage.scrollLeft = 0; put(); refresh();
  } else {
    track.style.height = '';
    const s = el('div', 'spread' + (dir ? ' anim-' + dir : ''));
    for (const n of leaf(cur)) s.append(pageShell(n));
    track.append(s);
    s.childNodes.forEach(p => fillPage(p).then(trim));
    stage.scrollTo(0, 0);
    const next = Math.min(N, leaf(cur).at(-1) + 1);                                // get the next page ready
    setTimeout(() => D.loadFont(D.pageFont(next)).then(trim, () => {}), 600);
  }
  ribbon();
}

// Only pages near the screen exist in the document.
function refresh() {
  if (S.mode !== 'scroll') return;
  const H = innerHeight, y = stage.scrollTop, P = PITCH * u;
  const a = Math.max(1, Math.floor((y - H * .6) / P) + 1), b = Math.min(N, Math.floor((y + H * 1.8) / P) + 1);
  const have = new Map([...track.children].map(p => [+p.dataset.page, p]));
  for (const [n, p] of have) if (n < a || n > b) p.remove();
  for (let n = a; n <= b; n++) if (!have.has(n)) {
    const p = pageShell(n);
    p.style.top = `calc(var(--u)*${PAD + (n - 1) * PITCH})`;
    track.append(p); fillPage(p).then(trim); ribbon();
  }
  const c = Math.min(N, Math.max(1, Math.floor((y + H * .4) / P) + 1));
  if (c !== cur) { cur = S.page = c; active = true; save(); }
}
function trim() {
  const used = new Set();
  for (const p of track.querySelectorAll('.page')) for (const f of p.fonts || []) used.add(f);
  if (S.mode === 'turn') used.add(D.pageFont(Math.min(N, leaf(cur).at(-1) + 1)));
  D.trimFonts(used);
}
const ribbon = () => track.querySelectorAll('.page').forEach(p => p.classList.toggle('marked', S.bookmarks.includes(+p.dataset.page)));

/* ---------- where to stop ---------- */
// The passage to play, as [first ayah, last ayah], from the setting and the current place.
function passage() {
  const v = anchor || hereAyah();
  switch (S.stop) {
    case 'page': { const l = leaf(cur); return [D.M.pages[l[0] - 1].v, D.lastOf(l.at(-1))]; }
    case 'surah': return D.surahRange(D.surahOf(v));
    case 'hizb': return D.partRange(D.M.hizb, D.hizbOf(v));
    case 'juz': return D.partRange(D.M.juz, D.juzOf(v));
    case 'range': return [D.M.pages[Math.min(S.rFrom, S.rTo) - 1].v, D.lastOf(Math.max(S.rFrom, S.rTo))];
    default: return [1, D.AYAHS];
  }
}
function hereAyah() {                                   // first ayah that begins on the screen
  let v = D.M.pages[cur - 1].v;
  if (S.mode === 'scroll') while (v < D.lastOf(cur) && yOf(D.placeOf(v)) < stage.scrollTop - u) v++;
  return v;
}

/* ---------- movement ---------- */
let playing = false, last = 0, pos = 0, elapsed = 0, dwell = 0, raf = 0, lock = null, unit = [1, D.AYAHS];
let fromPlace = [1, 0], toPlace = [N, 14];

// Whole pixels go to scrollTop, the fraction to a transform, so slow speeds stay smooth.
function put() {
  const whole = Math.floor(pos);
  stage.scrollTop = whole;
  track.style.transform = playing ? `translate3d(0,${whole - pos}px,0)` : '';
}
const beginY = () => Math.max(0, (S.stop === 'page' || S.stop === 'range' || fromPlace[1] === 0 ? pageTop(fromPlace[0]) : yOf(fromPlace)) - PAD * u);
const endY = () => Math.min(yOf(toPlace) + LINE_H * u - innerHeight / 2, stage.scrollHeight - innerHeight); // last line at mid screen

function tick(now) {
  if (!playing) return;
  const dt = Math.min(now - last, 250) / 1000;           // time based; a hidden tab does not jump ahead
  last = now;
  if (S.mode === 'scroll') {
    if (dwell > 0) { dwell -= dt; if (dwell <= 0) pos = beginY(); }
    else {
      pos += dt * S.speed / 60 * LINE_H * u;
      const e = endY();
      if (pos >= e) {
        pos = e;
        if (!S.repeat) { put(); return stop(true); }
        dwell = 3;
      }
    }
    put(); refresh();
  } else {
    elapsed += dt;
    $('timer').firstElementChild.style.transform = `scaleX(${Math.min(elapsed / S.time, 1)})`;
    if (elapsed >= S.time) {
      elapsed = 0;
      if (leaf(cur).at(-1) < toPlace[0]) turnTo(leaf(cur).at(-1) + 1, 'next');
      else if (!S.repeat) return stop(true);
      else if (!leaf(cur).includes(fromPlace[0])) turnTo(fromPlace[0]);
    }
  }
  raf = requestAnimationFrame(tick);
}

function start() {
  if (playing) return;
  if (A) A.stop();
  unit = passage(); fromPlace = D.placeOf(unit[0]); toPlace = D.endOf(unit[1]);
  if (S.stop === 'page') fromPlace = [leaf(cur)[0], 0];
  if (S.mode === 'scroll') {
    pos = stage.scrollTop;
    const a = beginY(), e = endY();
    if (S.stop !== 'end' && e <= a) return toast('هەموو بەشەکە لەسەر شاشەکە دیارە؛ پێویست بە جووڵە ناکات');
    if (pos >= e - 1 || pos < a - innerHeight) pos = a;
  } else if (leaf(cur).at(-1) < fromPlace[0] || leaf(cur)[0] > toPlace[0]) turnTo(fromPlace[0]);
  playing = true; elapsed = 0; dwell = 0; last = performance.now();
  raf = requestAnimationFrame(tick);
  wake(true); ui(); show();
}
function stop(done) {
  if (!playing) return;
  playing = false; cancelAnimationFrame(raf); active = true; note();
  track.style.transform = '';
  wake(); ui(); show();
  if (done) toast('گەیشتە کۆتایی');
}
const toggle = () => A && A.on ? A.toggle() : playing ? stop() : start();
const manual = () => { hands = performance.now(); if (playing) { stop(); toast('وەستا'); } anchor = 0; };

function turnTo(n, dir) { if (n !== cur) active = true; cur = S.page = Math.min(N, Math.max(1, n)); elapsed = 0; save(); render(dir); }
function go(d) {                                         // one page or one spread
  const l = leaf(cur), n = d > 0 ? l.at(-1) + 1 : l[0] - (two() ? 2 : 1);
  if (n < 1 || n > N) return;
  anchor = 0; hands = performance.now(); turnTo(n, d > 0 ? 'next' : 'prev');
}
// Open a page, or the page of an ayah. A chosen ayah is marked for a few seconds.
function open({ page, ayah, highlight }) {
  stop();
  const place = ayah ? D.placeOf(ayah) : [page, 0];
  anchor = ayah || 0; mark = highlight ? ayah : 0;
  turnTo(place[0]);
  if (ayah && place[1] > 0) {
    const y = yOf(place) - PAD * u;
    if (S.mode === 'scroll') { pos = Math.max(0, highlight ? y - innerHeight * .25 : y); put(); refresh(); }
    else if (stage.scrollHeight > innerHeight) stage.scrollTop = lineY(...place) * u - innerHeight * .25;
  }
  paintMark(); show();
  if (A && A.on) A.jump(ayah || D.M.pages[page - 1].v);      // go on reciting from the chosen place
}
/* ---------- following the recitation ---------- */
let A = null, spoken = 0, hands = -1e9;                  // hands: when the reader last moved the page
function voice(v, frac = 0, basmala = false) {
  spoken = basmala ? 0 : v; paintVoice();
  if (v) follow(v, frac, basmala);
}
function follow(v, frac, basmala) {
  if (performance.now() - hands < 6000) return;           // let the reader look around for a moment
  const a = basmala ? D.placeOf(v) : D.startOf(v), b = D.endOf(v);
  if (S.mode === 'turn' && !leaf(cur).includes(a[0])) turnTo(a[0], a[0] > cur ? 'next' : 'prev');
  const line = a[1] + Math.floor(Math.min(.999, frac) * (b[1] - a[1] + 1));
  const H = innerHeight, y = S.mode === 'scroll' ? yOf([a[0], line]) : lineY(a[0], line) * u, top = stage.scrollTop;
  if (S.mode === 'turn' && stage.scrollHeight <= H + 2) return;
  if (y > top + H * .08 && y + LINE_H * u < top + H * .72) return;
  const goal = Math.max(0, y - H * .2), far = Math.abs(goal - top) > H * 1.5;
  if (Math.abs(goal - top) < 2) return;
  if (!far && follow.goal !== undefined && Math.abs(follow.goal - goal) < 2 && performance.now() - follow.t < 1200) return;
  follow.goal = goal; follow.t = performance.now();
  stage.scrollTo({ top: goal, behavior: far || matchMedia('(prefers-reduced-motion:reduce)').matches ? 'auto' : 'smooth' });
  refresh();
}
function paintVoice() {
  track.querySelectorAll('.rd').forEach(e => { if (+e.dataset.v !== spoken) e.classList.remove('rd'); });
  if (spoken) track.querySelectorAll(`[data-v="${spoken}"]`).forEach(e => e.classList.add('rd'));
}
track.addEventListener('pageready', paintVoice);

/* ---------- the ayah that is open in the sheet, and note marks ---------- */
let chosen = 0, B = null;
function paintNotes() {
  track.querySelectorAll('.sel').forEach(e => { if (+e.dataset.v !== chosen) e.classList.remove('sel'); });
  if (chosen) track.querySelectorAll(`[data-v="${chosen}"]`).forEach(e => e.classList.add('sel'));
  track.querySelectorAll('.end').forEach(e => e.classList.toggle('noted', !!notes[e.dataset.v]));
}
track.addEventListener('pageready', paintNotes);
function choose(v) {                                     // keep the ayah above the sheet when the page can scroll
  chosen = v; if (v) hands = performance.now();
  if (v) {
    const a = D.startOf(v);
    if (S.mode === 'turn' && !leaf(cur).includes(a[0])) turnTo(a[0], a[0] > cur ? 'next' : 'prev');
    const y = S.mode === 'scroll' ? yOf(a) : lineY(...a) * u, top = stage.scrollTop, H = innerHeight;
    if ((S.mode === 'scroll' || stage.scrollHeight > H + 2) && (y < top + 8 || y > top + H * .3)) { stage.scrollTop = Math.max(0, y - H * .06); refresh(); }
  }
  paintNotes();
}

/* ---------- where reading stopped ---------- */
let active = false;
const reading = () => spoken || anchor || hereAyah();
const note = () => { if (active && D.M) stopAt(reading(), false, v => leaf(cur).includes(D.startOf(v)[0])); };
setInterval(note, 10000);
setTimeout(() => { active = true; }, 20000);
document.addEventListener('visibilitychange', () => { if (document.hidden) note(); });
addEventListener('pagehide', note);
function resumeCard() {
  const s = stops[0], c = $('resume');
  if (!s) return;
  $('rWhere').textContent = `${D.nameOf(s.v)} · لاپەڕە ${kd(D.startOf(s.v)[0])}`;
  $('rWhen').textContent = D.when(s.t);
  c.hidden = false;
  const close = () => { c.hidden = true; };
  $('rGo').onclick = () => { close(); open({ ayah: s.v, highlight: true }); };
  $('rNo').onclick = close;
  setTimeout(close, 15000);
}

function paintMark() {
  track.querySelectorAll('.hl').forEach(e => e.classList.remove('hl'));
  if (!mark) return;
  const e = track.querySelectorAll(`[data-v="${mark}"]`);
  if (!e.length) return;
  e.forEach(x => x.classList.add('hl'));
  clearTimeout(markT); markT = setTimeout(() => { mark = 0; paintMark(); }, 6000);
}
track.addEventListener('pageready', paintMark);

const busy = () => playing || !!(A && A.on && !A.paused);
async function wake(on = busy()) {
  try {
    if (on) { if (navigator.wakeLock && !lock) { lock = await navigator.wakeLock.request('screen'); lock.onrelease = () => { lock = null; }; if (!busy()) lock.release(); } }
    else if (lock) await lock.release();
  } catch {}
}
document.addEventListener('visibilitychange', () => { if (!document.hidden && busy()) { last = performance.now(); wake(true); } });

/* ---------- controls ---------- */
let hideT = 0, toastT = 0;
function show() {
  body.classList.remove('quiet');
  clearTimeout(hideT);
  hideT = setTimeout(() => { if (!document.querySelector('dialog[open]')) body.classList.add('quiet'); }, 4000);
}
function toast(t) {
  $('toast').textContent = t; $('toast').classList.add('on');
  clearTimeout(toastT); toastT = setTimeout(() => $('toast').classList.remove('on'), 3500);
}
function ui() {
  const run = busy();
  $('bPlay').setAttribute('aria-pressed', run);
  $('bPlay').lastElementChild.textContent = run ? 'وەستان' : A && A.on ? 'بەردەوامبوون' : 'دەستپێکردن';
  $('playIcon').setAttribute('d', run ? 'M8 5v14M16 5v14' : 'M8 5l11 7-11 7z');
  $('speed').textContent = S.mode === 'scroll' ? `${kd(S.speed)} هێڵ لە خولەکێکدا` : `${kd(S.time)} چرکە بۆ هەر گۆڕینێک`;
  $('timer').hidden = !(playing && S.mode === 'turn');
  body.classList.toggle('board', S.board);
}
function step(d) {                                       // + is always faster
  const pick = (a, x, k) => a[Math.max(0, Math.min(a.length - 1, a.indexOf(x) + k))];
  if (S.mode === 'scroll') S.speed = pick(SPEEDS, S.speed, d); else S.time = pick(TIMES, S.time, -d);
  save(); ui(); show();
}
async function full() {
  try {
    if (document.fullscreenElement) await document.exitFullscreen();
    else if (root.requestFullscreen) await root.requestFullscreen();
    else throw 0;
  } catch { toast('ئەم وێبگەڕە پڕ شاشەی نییە. لە iPhone: دوگمەی Share، پاشان Add to Home Screen'); }
}
// After a tap or click the keyboard goes back to the page, so Space always means play or pause.
$('controls').addEventListener('click', e => { if (e.detail && !document.querySelector('dialog[open]')) stage.focus({ preventScroll: true }); });
$('bPlay').onclick = toggle;
$('faster').onclick = () => step(1);
$('slower').onclick = () => step(-1);
$('next').onclick = () => { stop(); go(1); show(); };
$('prev').onclick = () => { stop(); go(-1); show(); };
$('bFull').onclick = () => { full(); show(); };

for (const d of document.querySelectorAll('dialog')) {
  d.querySelector('.x').onclick = () => d.close();
  d.addEventListener('click', e => { if (e.target === d) d.close(); });
  d.addEventListener('close', () => { stage.focus({ preventScroll: true }); show(); });
}

/* ---------- touch, wheel, keys ---------- */
let down = null;
stage.addEventListener('pointerdown', e => { tapped = 0; down = { x: e.clientX, y: e.clientY, quiet: body.classList.contains('quiet') }; });
stage.addEventListener('pointermove', e => { if (down && playing && Math.hypot(e.clientX - down.x, e.clientY - down.y) > 8) manual(); });
stage.addEventListener('pointercancel', () => { manual(); down = null; });         // native scrolling took over
stage.addEventListener('pointerup', e => {
  if (!down) return;
  const dx = e.clientX - down.x, dy = e.clientY - down.y, q = down.quiet;
  down = null;
  if (S.mode === 'turn' && Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy) * 1.5) return go(dx > 0 ? 1 : -1);
  if (Math.hypot(dx, dy) < 8 && !e.target.closest('button')) {
    // At rest a tap on an ayah opens it. While the page moves or a reciter reads, the first tap brings the buttons.
    const v = S.tap && !(q && busy()) ? ayahAt(e) : 0;
    if (v) { tapped = v; return; }                       // opened by the click that follows, or that click would close it
    if (q) show(); else { clearTimeout(hideT); body.classList.add('quiet'); }
  }
});
let tapped = 0;
stage.addEventListener('click', () => { const v = tapped; tapped = 0; if (v) { stop(); B.show(v); } });
function ayahAt(e) {
  const hit = e.target.closest('[data-v]');
  if (hit) return +hit.dataset.v;
  const row = e.target.closest('.line');                 // between the words: the nearest one
  if (!row) return 0;
  let best = 0, far = 40;
  for (const s of row.querySelectorAll('[data-v]')) { const r = s.getBoundingClientRect(), d = Math.max(r.left - e.clientX, e.clientX - r.right, 0); if (d < far) { far = d; best = +s.dataset.v; } }
  return best;
}
// The page itself never zooms; the size is set in the settings.
for (const t of ['gesturestart', 'gesturechange', 'dblclick']) document.addEventListener(t, e => e.preventDefault(), { passive: false });
stage.addEventListener('wheel', manual, { passive: true });
stage.addEventListener('scroll', () => { if (!playing) refresh(); }, { passive: true });
addEventListener('pointermove', e => { if (e.pointerType === 'mouse' && (e.movementX || e.movementY)) show(); });
addEventListener('keydown', e => {
  if (document.querySelector('dialog[open]')) return;
  const k = e.key;
  if (k === ' ' && !e.target.closest('button')) { e.preventDefault(); toggle(); }
  else if (k === 'Escape' && A.on) A.stop();
  else if (k === '+' || k === '=') step(1);
  else if (k === '-') step(-1);
  else if (k === 'ArrowLeft' || k === 'PageDown') { e.preventDefault(); stop(); go(1); }
  else if (k === 'ArrowRight' || k === 'PageUp') { e.preventDefault(); stop(); go(-1); }
  else if (k === 'ArrowDown' || k === 'ArrowUp') manual();
  else if (k === 'Tab') show();
});
let rs = 0;
function relayout() {                                    // keep the same line in place
  const keep = S.mode === 'scroll' && track.style.height ? stage.scrollTop / u : -1, was = cur;
  cur = was; render();
  if (keep >= 0) { pos = keep * u; put(); refresh(); }
}
addEventListener('resize', () => { cancelAnimationFrame(rs); rs = requestAnimationFrame(relayout); });

/* ---------- start ---------- */
const app = { S, save, open, toast, stop, page: () => cur, relayout, render, ui, ribbon, leaf, show, voice, follow, wake: () => wake(), here: () => anchor || hereAyah(), choose, paintNotes, listen: v => A.jump(v), sheet: (v, t) => B.show(v, t), leafHas: v => leaf(cur).includes(D.startOf(v)[0]) };
async function boot() {
  applyLook(S);
  $('boot').hidden = false;
  try { await D.loadMushaf(); } catch (e) {
    console.error(e);
    $('boot').replaceChildren(el('p', '', 'داتای موسحەف بار نەبوو.'), Object.assign(el('button', '', 'دووبارە هەوڵبدەرەوە'), { onclick: boot }));
    return;
  }
  $('boot').hidden = true;
  initIndex(app); initSettings(app); A = initAudio(app); B = initAyah(app);
  render(); ui(); show(); resumeCard();
}
boot();
