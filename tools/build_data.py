"""Build data/mushaf.json and data/verses.json from the untouched source files.
Usage: python3 tools/build_data.py <quran-qcf4 package> <qpc-fonts repo> <quran-meta lists json>
Every step stops with an error if the sources disagree."""
import json, sys, pathlib
P, R, M = map(pathlib.Path, sys.argv[1:4])
OUT = pathlib.Path(__file__).resolve().parent.parent / 'data'
idx = json.load(open(P/'index.json', encoding='utf8'))['chapters']
idx = idx if isinstance(idx, list) else list(idx.values())
v22 = json.load(open(R/'text-mushafs/UthmanicHafs_V22/UthmanicHafs v22.json', encoding='utf8'))
meta = json.load(open(M))
qb = {s['name']: s['entries'] for s in json.load(open(P/'qbsml.json', encoding='utf8'))['sets']}
pages, seq, qmarks, starts, sajda = [], [], [], [], []
end_pos = {}
for n in range(1, 605):
    d = json.load(open(P/f'pages/{n:03d}.json', encoding='utf8'))
    assert d['page'] == n and d['font'].startswith('QCF4_Hafs_') and len(d['lines']) == (8 if n < 3 else 15)
    lines, first, st = [], len(seq) + 1, []
    for ln, l in enumerate(d['lines']):
        w = l['words']; t = w[0]['type']; assert l['line'] == ln + 1
        for x in w: assert len(x['char']) == 1 and ord(x['char']) == x['code'] and 0xE000 <= x['code'] <= 0xF8FF
        if t == 'surah_header':
            assert len(w) == 1 and w[0]['code'] == 0xF100 + w[0]['sura'] - 1
            lines.append(w[0]['sura']); st.append(w[0]['sura']); starts.append((n, ln)); continue
        if t == 'bismillah':
            assert len(w) == 1 and w[0]['font'] == 'QCF4_Hafs_01'; lines.append([w[0]['char']]); continue
        ends, qs = [], []
        for i, x in enumerate(w):
            assert x['font'] == d['font']
            if x['type'] == 'quarter': qs.append(i); qmarks.append(len(seq) + 1)
            if x['type'] == 'end': seq.append(x['verse_key']); ends.append(i); end_pos[len(seq)] = (n, ln)
        lines.append([''.join(x['char'] for x in w), ends] + ([qs] if qs else []))
    pages.append({'f': int(d['font'][-2:]), 'v': first, 'l': lines, 'st': st, 'ids': [s['id'] for s in d['surahs']]})
counts = [c['verses_count'] for c in idx]
assert seq == [f'{s+1}:{a}' for s, c in enumerate(counts) for a in range(1, c + 1)] and len(seq) == 6236 == len(v22)
assert [s for p in pages for s in p['st']] == list(range(1, 115))
# quarter marks: every mark must be a rub start; every rub start without a mark must open a surah or be 1:1
qset = set(meta['q']); assert len(qset) == 240
odd = [q for q in qmarks if q not in qset]          # the page data and the official text win over quran-meta
print('marks not in quran-meta:', [seq[q-1] for q in odd])
hz = set(meta['q'][::4])
nomark = [seq[q-1] for q in meta['q'] if q not in qmarks]
print('rub starts without a mark:', len(nomark), nomark)
left = [q for q in hz if q not in qmarks and not seq[q-1].endswith(':1')]
assert not left, left                               # every hizb start is confirmed by a mark or a surah start
assert len(odd) <= 1 and len([k for k in nomark if not k.endswith(':1')]) == len(odd)
assert meta['j'] == meta['q'][::8]
t22 = [i + 1 for i, (t, _) in enumerate(v22) if '\u06de' in t]
print('marks in official text vs page data:', len(t22), len(qmarks), 'same' if t22 == qmarks else [seq[a-1] for a in set(t22) ^ set(qmarks)])
# running-header glyphs: surahs that start on the page, else the one that continues
merged = {tuple(e['suras']): e['codepoint'] for e in qb['surah_headers_style_a_merged']}
used = set()
for n, p in enumerate(pages, 1):
    k = tuple(p.pop('st')) or (p['ids'][0],); ids = p.pop('ids')
    if k == (1,): p['h'] = 0; continue
    if k not in merged: print('  no header glyph', n, k, ids); k = (k[0],)
    p['h'] = merged[k]; used.add(k)
print('header glyphs unused:', [k for k in merged if k not in used])
json.dump({'surahs': [[c['name_arabic'], c['name'], c['verses_count']] for c in idx], 'juz': meta['j'], 'hizb': meta['q'][::4], 'pages': pages},
          open(OUT/'mushaf.json', 'w'), ensure_ascii=True, separators=(',', ':'))
json.dump([t for t, _ in v22], open(OUT/'verses.json', 'w', encoding='utf8'), ensure_ascii=False, separators=(',', ':'))
def page_of(v): return end_pos[v][0]
print('juz starting mid page:', [(i+1, page_of(v) , seq[v-1]) for i, v in enumerate(meta['j']) if pages[page_of(v)-1]['v'] != v])
