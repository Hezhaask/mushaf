// Recitation, ayah by ayah. Real recordings (Hafs) streamed from everyayah.com;
// nothing is synthesised and no ayah is ever skipped when a file fails.
import * as D from './data.js';
import { el } from './page.js';
const { kd } = D, $ = id => document.getElementById(id);
const BASE = 'https://everyayah.com/data/';

// key: [name, style, folder, smaller folder]
export const RECITERS = {
  husary: ['محمود خليل الحصري', 'مورەتتەل', 'Husary_128kbps', 'Husary_64kbps'],
  minshawi: ['محمد صديق المنشاوي', 'مورەتتەل', 'Minshawy_Murattal_128kbps'],
  abdulbasit: ['عبد الباسط عبد الصمد', 'مورەتتەل', 'Abdul_Basit_Murattal_192kbps', 'Abdul_Basit_Murattal_64kbps'],
  afasy: ['مشاري راشد العفاسي', 'مورەتتەل', 'Alafasy_128kbps', 'Alafasy_64kbps'],
  sudais: ['عبد الرحمن السديس', 'مورەتتەل', 'Abdurrahmaan_As-Sudais_192kbps', 'Abdurrahmaan_As-Sudais_64kbps'],
  shuraym: ['سعود الشريم', 'مورەتتەل', 'Saood_ash-Shuraym_128kbps', 'Saood_ash-Shuraym_64kbps'],
  maher: ['ماهر المعيقلي', 'مورەتتەل', 'MaherAlMuaiqly128kbps', 'Maher_AlMuaiqly_64kbps'],
  dussary: ['ياسر الدوسري', 'مورەتتەل', 'Yasser_Ad-Dussary_128kbps'],
  ghamdi: ['سعد الغامدي', 'مورەتتەل', 'Ghamadi_40kbps'],
  hudhaify: ['علي الحذيفي', 'مورەتتەل', 'Hudhaify_128kbps', 'Hudhaify_64kbps'],
  ayyoub: ['محمد أيوب', 'مورەتتەل', 'Muhammad_Ayyoub_128kbps', 'Muhammad_Ayyoub_64kbps'],
  ajamy: ['أحمد بن علي العجمي', 'مورەتتەل', 'ahmed_ibn_ali_al_ajamy_128kbps'],
  shaatree: ['أبو بكر الشاطري', 'مورەتتەل', 'Abu_Bakr_Ash-Shaatree_128kbps', 'Abu_Bakr_Ash-Shaatree_64kbps'],
  qatami: ['ناصر القطامي', 'مورەتتەل', 'Nasser_Alqatami_128kbps'],
  jibreel: ['محمد جبريل', 'مورەتتەل', 'Muhammad_Jibreel_128kbps', 'Muhammad_Jibreel_64kbps'],
  husaryT: ['محمود خليل الحصري', 'فێرکاری', 'Husary_Muallim_128kbps'],
  husaryM: ['محمود خليل الحصري', 'موجەووەد', 'Husary_128kbps_Mujawwad', 'Husary_Mujawwad_64kbps'],
  minshawiM: ['محمد صديق المنشاوي', 'موجەووەد', 'Minshawy_Mujawwad_192kbps', 'Minshawy_Mujawwad_64kbps'],
  abdulbasitM: ['عبد الباسط عبد الصمد', 'موجەووەد', 'Abdul_Basit_Mujawwad_128kbps']
};

export function initAudio(app) {
  const { S } = app;
  if (!RECITERS[S.reciter]) S.reciter = 'husary';
  const els = [new Audio(), new Audio()];
  let on = false, paused = false, loading = false, k = 0, item = null, from = 1, to = 1, rep = 1, tried = 0, unlocked = false;
  const cur = () => els[k];

  const place = v => { const [s, a] = D.ref(v); return `${D.M.surahs[s - 1][0]} ${kd(a)}`; };
  function url(it, alt) {
    const r = RECITERS[S.reciter], list = [r[2], r[3] || r[2]];
    if (S.low) list.reverse();
    const [s, a] = it.bas ? [1, 1] : D.ref(it.v), p = n => String(n).padStart(3, '0');
    return `${BASE}${list[alt ? 1 : 0]}/${p(s)}${p(a)}.mp3`;
  }
  // The basmala comes before every surah except al-Fatiha (where it is ayah 1) and at-Tawbah.
  const first = v => { const [s, a] = D.ref(v); return { v, bas: a === 1 && s !== 1 && s !== 9 }; };
  function after(it, r) {
    if (it.bas) return [{ v: it.v }, 1];
    if (r < S.aRep) return [{ v: it.v }, r + 1];
    if (it.v < to) return [first(it.v + 1), 1];
    return S.aLoop ? [first(from), 1] : null;
  }

  function silence() {                                   // iOS lets a player start later only if it was started by a tap
    const b = new Uint8Array(844), d = new DataView(b.buffer), w = (o, t) => [...t].forEach((c, i) => { b[o + i] = c.charCodeAt(0); });
    w(0, 'RIFF'); d.setUint32(4, 836, true); w(8, 'WAVEfmt '); d.setUint32(16, 16, true); d.setUint16(20, 1, true); d.setUint16(22, 1, true);
    d.setUint32(24, 8000, true); d.setUint32(28, 8000, true); d.setUint16(32, 1, true); d.setUint16(34, 8, true); w(36, 'data'); d.setUint32(40, 800, true); b.fill(128, 44);
    return URL.createObjectURL(new Blob([b], { type: 'audio/wav' }));
  }
  function play(it, r = 1) {
    const u = url(it);
    item = it; rep = r; tried = 0; loading = true; paused = false;
    if (els[1 - k].dataset.u === u) { cur().pause(); k = 1 - k; } else els[1 - k].pause();
    const e = cur();
    if (e.dataset.u !== u || e.error) { e.src = u; e.dataset.u = u; } else if (e.currentTime) e.currentTime = 0;
    go(e);
    app.voice(it.v, 0, it.bas); ui();
  }
  function go(e) {
    e.play().catch(x => {
      if (e !== cur() || !on) return;
      if (x.name === 'NotAllowedError') { paused = true; loading = false; ui(); app.toast('بۆ دەستپێکردنی دەنگ دوگمەی بەردەوامبوون دابگرە'); }
    });
  }
  els.forEach(e => {
    e.preload = 'auto';
    e.addEventListener('playing', () => {
      if (e !== cur() || !on) return;
      loading = false; ui();
      const n = after(item, rep), o = els[1 - k];        // fetch the next ayah early so there is no gap
      if (n && url(n[0]) !== e.dataset.u && o.dataset.u !== url(n[0])) { o.src = o.dataset.u = url(n[0]); o.load(); }
    });
    e.addEventListener('waiting', () => { if (e === cur() && on) { loading = true; ui(); } });
    e.addEventListener('timeupdate', () => { if (e === cur() && on && !paused && !item.bas && e.duration) app.follow(item.v, e.currentTime / e.duration); });
    e.addEventListener('ended', () => {
      if (e !== cur() || !on) return;
      const n = after(item, rep);
      if (n) play(...n); else { stop(); app.toast('خوێندنەوە تەواو بوو'); }
    });
    e.addEventListener('error', () => {
      if (e !== cur()) { delete e.dataset.u; return; }
      if (!on) return;
      if (!tried++ && url(item, true) !== e.dataset.u) { e.src = e.dataset.u = url(item, true); return go(e); }
      paused = true; loading = false; delete e.dataset.u; ui();
      app.toast(`دەنگی ${item.bas ? 'بەسمەلە' : place(item.v)} بار نەبوو. ئینتەرنێتەکە بپشکنە، پاشان «بەردەوامبوون» دابگرە.`);
    });
    e.addEventListener('pause', () => {                  // paused from outside, e.g. a phone call or the lock screen
      if (e === cur() && on && !paused && !e.ended && !loading) { paused = true; ui(); }
    });
  });

  function start(v, last) {
    app.stop();
    if (!unlocked) { unlocked = true; const o = els[1 - k]; o.src = silence(); o.play().then(() => { if (o !== cur()) o.pause(); }, () => {}); }
    on = true; from = v; to = Math.max(v, last);
    play(first(v)); app.wake(); app.show();
  }
  function stop() {
    if (!on) return;
    on = false; paused = loading = false; item = null;
    els.forEach(e => e.pause());
    app.voice(0); app.wake(); ui(); app.show();
  }
  function pause() { if (on && !paused) { paused = true; cur().pause(); app.wake(); ui(); app.show(); } }
  function resume() {
    if (!on || !paused) return;
    if (!cur().dataset.u) play(item, rep); else { paused = false; go(cur()); }
    app.voice(item.v, 0, item.bas); app.wake(); ui(); app.show();
  }
  function skip(d) {
    if (!on) return;
    const v = Math.min(D.AYAHS, Math.max(1, item.v + d));
    if (v > to) to = lastFor(v); if (v < from) from = v;
    play(first(v)); app.show();
  }
  function lastFor(v, toAyah) {
    switch (S.aStop) {
      case 'ayah': return toAyah || v;
      case 'page': return D.lastOf(D.startOf(v)[0]);
      case 'surah': return D.surahRange(D.surahOf(v))[1];
      case 'juz': return D.partRange(D.M.juz, D.juzOf(v))[1];
      default: return D.AYAHS;
    }
  }

  function ui() {
    document.body.classList.toggle('listening', on);
    $('audiobar').hidden = !on; $('speedbar').hidden = on;
    $('bListen').setAttribute('aria-pressed', on);
    if (on) {
      $('aNow').textContent = loading && !paused ? 'بارکردن…' : place(item.v) + (S.aRep > 1 && !item.bas ? ` (${kd(rep)}/${kd(S.aRep)})` : '');
      $('aWho').textContent = RECITERS[S.reciter][0];
      if ('mediaSession' in navigator) {
        try {
          navigator.mediaSession.metadata = new MediaMetadata({ title: place(item.v), artist: RECITERS[S.reciter][0], album: 'القرآن الكريم', artwork: [{ src: new URL('../assets/icons/icon-512.png', import.meta.url).href, sizes: '512x512', type: 'image/png' }] });
          navigator.mediaSession.playbackState = paused ? 'paused' : 'playing';
        } catch {}
      }
    }
    app.ui();
  }
  if ('mediaSession' in navigator) for (const [a, f] of [['play', resume], ['pause', pause], ['previoustrack', () => skip(-1)], ['nexttrack', () => skip(1)], ['stop', stop]]) { try { navigator.mediaSession.setActionHandler(a, f); } catch {} }

  /* ---------- dialog ---------- */
  const form = $('aForm');
  $('aSurah').append(...D.M.surahs.map((s, i) => { const o = el('option', '', `${kd(i + 1)}. ${s[0]}`); o.value = i + 1; return o; }));
  for (const style of ['مورەتتەل', 'فێرکاری', 'موجەووەد']) {
    const f = el('fieldset', 'who'); f.append(el('legend', '', style));
    for (const [id, r] of Object.entries(RECITERS)) if (r[1] === style) {
      const l = el('label'), i = el('input'), n = el('span', '', r[0]);
      i.type = 'radio'; i.name = 'reciter'; i.value = id; n.lang = 'ar'; l.append(i, n); f.append(l);
    }
    $('aWhoList').append(f);
  }
  const num = i => { const c = D.M.surahs[$('aSurah').value - 1][2], n = Math.min(c, Math.max(1, Math.round(+i.value) || 1)); i.max = c; i.value = n; return n; };
  function fill() {
    for (const i of form.elements) {
      if (i.type === 'radio') i.checked = String(S[i.name]) === i.value;
      else if (i.type === 'checkbox') i.checked = S[i.name];
    }
    $('aToRow').hidden = S.aStop !== 'ayah';
  }
  function openDialog() {
    const [s, a] = D.ref(on ? item.v : app.here());
    $('aSurah').value = s; $('aFrom').value = a; $('aTo').value = Math.min(a + 4, D.M.surahs[s - 1][2]); num($('aFrom')); num($('aTo'));
    fill(); $('dAudio').showModal(); $('dAudio').focus();
  }
  form.addEventListener('change', e => {
    const i = e.target;
    if (i.id === 'aSurah') { $('aFrom').value = 1; $('aTo').value = 9999; num($('aFrom')); num($('aTo')); return; }
    if (i.type === 'number') return num(i);
    S[i.name] = i.type === 'checkbox' ? i.checked : i.name === 'aRep' ? +i.value : i.value;
    app.save(); fill();
    if (on && (i.name === 'reciter' || i.name === 'low')) { const was = paused; play(item, rep); if (was) pause(); }
  });
  form.addEventListener('submit', e => {
    e.preventDefault();
    const s = +$('aSurah').value, v = D.first[s] + num($('aFrom')) - 1, t = D.first[s] + num($('aTo')) - 1;
    $('dAudio').close();
    start(v, lastFor(v, Math.max(v, t)));
  });
  $('bListen').onclick = openDialog; $('aLabel').onclick = openDialog;
  $('aNext').onclick = () => skip(1); $('aPrev').onclick = () => skip(-1); $('aStopB').onclick = stop;

  return { get on() { return on; }, get paused() { return paused; }, stop, skip, toggle: () => paused ? resume() : pause(), jump: v => start(v, lastFor(v)) };
}
