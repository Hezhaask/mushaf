"""Build data/saadi/<surah>.json from spa5k/tafsir_api edition ar-tafsir-as-saadi (QUL resource 308).
Each entry: [first ayah, last ayah, text]. The text is copied unchanged.
Usage: python3 tools/build_saadi.py <tafsir_api checkout>
Edition ar-tafseer-al-saddi (QUL 24) is NOT used: it lacks 59 ayahs and in 2:239-3:129 and elsewhere its text belongs to other ayahs."""
import json, re, sys, pathlib
SRC = pathlib.Path(sys.argv[1]) / 'tafsir/ar-tafsir-as-saadi'
ROOT = pathlib.Path(__file__).resolve().parent.parent
counts = [s[2] for s in json.load(open(ROOT/'data/mushaf.json'))['surahs']]
groups = 0
for s, c in enumerate(counts, 1):
    rows = json.load(open(SRC/f'{s}.json', encoding='utf8')); rows = rows if isinstance(rows, list) else rows['ayahs']
    rows.sort(key=lambda r: r['ayah'])
    assert [(r['surah'], r['ayah']) for r in rows] == [(s, a) for a in range(1, c + 1)], s
    out = []
    for r in rows:
        assert r['text'].strip()
        if out and out[-1][2] == r['text']: out[-1][1] = r['ayah']
        else: out.append([r['ayah'], r['ayah'], r['text']])
    for a, b, t in out:                     # the text names its ayahs as {n} or {n - m}; they must fall in the group
        nums = [int(x) for m in re.findall(r'\{([\d\s،,ـ\-–]+)\}', t) for x in re.findall(r'\d+', m)]
        assert nums and any(a <= n <= b for n in nums), (s, a, b)
    groups += len(out)
    json.dump(out, open(ROOT/f'data/saadi/{s}.json', 'w', encoding='utf8'), ensure_ascii=False, separators=(',', ':'))
print('surahs', len(counts), 'groups', groups)
