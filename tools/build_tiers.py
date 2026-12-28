"""Build the four-tier vocabulary shards used by web/difficulty.js.

Sources (local copies under .dsh/, never committed):
- ECDICT (MIT, https://github.com/skywind3000/ECDICT): exam tags zk/gk/cet4/cet6/ky,
  frequency rank (frq/bnc) and inflected forms from the exchange column.
- NAWL 1.2 (New Academic Word List, Browne/Culligan/Phillips, CC BY-SA 4.0,
  https://www.newgeneralservicelist.com/new-academic-word-list): academic headwords
  and their inflected forms. The derived academic flags in web/tiers/ are shared
  under the same CC BY-SA 4.0 terms; see web/tiers/README.md.

Tier mapping: 1 = zk/gk/cet4 (四级及以下) · 2 = cet6 · 3 = ky (考研) · 4 = 纲外.
Output: web/tiers/<letter>.js, each `(window.TIERS=window.TIERS||{}).a={...};`
with `words: {headword: [tier, rank, academic]}` and `forms: {form: lemma}`.
Run: python tools/build_tiers.py [path/to/ecdict.tgz] [path/to/nawl-dir]
"""
from pathlib import Path
import sys, csv, io, re, json, tarfile, string

base = Path(__file__).resolve().parent.parent
archive = Path(sys.argv[1]) if len(sys.argv) > 1 else base / '.dsh/ecdict.tgz'
nawl_dir = Path(sys.argv[2]) if len(sys.argv) > 2 else base / '.dsh/nawl'
out = base / 'web/tiers'
out.mkdir(parents=True, exist_ok=True)

EXAM_TIERS = (('zk', 1), ('gk', 1), ('cet4', 1), ('cet6', 2), ('ky', 3))
MAX_FREQ = 15000
WORD_RE = re.compile(r"[a-z][a-z'-]{0,29}\Z")


def classify(tags):
    """Return the lowest exam tier a tag set belongs to, or 4 (纲外)."""
    tiers = [t for tag, t in EXAM_TIERS if tag in tags]
    return min(tiers) if tiers else 4


# --- NAWL academic headwords + forms -------------------------------------------------
academic = set()
nawl_forms = {}   # inflected form -> NAWL headword
nawl_csv = nawl_dir / 'NAWL_12_lemmatized_for_research.csv'
if not nawl_csv.is_file():
    raise SystemExit('missing ' + str(nawl_csv))
for line in nawl_csv.read_text(encoding='latin-1').splitlines():
    forms = [w.strip().lower() for w in line.split(',') if w.strip()]
    if not forms:
        continue
    head = forms[0]
    if WORD_RE.fullmatch(head):
        academic.add(head)
    for f in forms:
        if WORD_RE.fullmatch(f):
            nawl_forms[f] = head
print('academic headwords', len(academic), 'academic forms', len(nawl_forms))

# --- ECDICT ---------------------------------------------------------------------------
words = {}   # headword -> [tier, rank, academic]
forms = {}   # form -> lemma
with tarfile.open(archive) as tar:
    reader = csv.DictReader(io.TextIOWrapper(tar.extractfile('package/assets/ecdict.csv'),
                                             encoding='utf-8-sig', newline=''))
    for row in reader:
        key = (row['word'] or '').lower().strip()
        if not WORD_RE.fullmatch(key):
            continue
        tags = set((row.get('tag') or '').split())
        tier = classify(tags)
        frq = row.get('frq') or ''
        bnc = row.get('bnc') or ''
        rank = min([int(x) for x in (frq, bnc) if x.isdigit() and int(x) > 0] or [0])
        if tier == 4 and not (0 < rank <= MAX_FREQ):
            # Outside the exam lists and not among the common headwords we keep.
            # It still resolves to tier 4 (out-of-list) by absence, unless a form maps to it.
            continue
        words[key] = [tier, rank, 1 if key in academic else 0]
        for item in (row.get('exchange') or '').split('/'):
            tag, _, val = item.partition(':')
            val = val.lower()
            if tag in ('p', 'd', 'i', '3', 'r', 't', 's') and val != key and WORD_RE.fullmatch(val):
                forms.setdefault(val, key)

# School answer keys: zk/gk/cet4/cet6/ky headwords may carry an irregular relation
# ("0:lemma") that points at a lemma outside the kept set; ignore missing lemmas.
forms = {f: l for f, l in forms.items() if l in words}
# Add NAWL headwords that ECDICT ranked outside MAX_FREQ so academic words resolve.
for w in academic:
    if w not in words:
        words[w] = [4, 0, 1]
    else:
        words[w][2] = 1
# NAWL inflected forms: flag known words, or map the form straight to its NAWL headword.
for f, head in nawl_forms.items():
    if f in words:
        words[f][2] = 1
    elif f not in forms:
        if head in words:
            forms[f] = head

for letter in string.ascii_lowercase:
    data = {
        'words': {k: v for k, v in words.items() if k.startswith(letter)},
        'forms': {k: v for k, v in forms.items() if k.startswith(letter)},
    }
    (out / (letter + '.js')).write_text(
        '(window.TIERS=window.TIERS||{}).' + letter + '=' +
        json.dumps(data, ensure_ascii=False, separators=(',', ':')) + ';\n', encoding='utf-8')

tier_count = {t: sum(1 for v in words.values() if v[0] == t) for t in (1, 2, 3, 4)}
acad_count = sum(1 for v in words.values() if v[2])
meta = {'headwords': len(words), 'forms': len(forms), 'tiers': tier_count,
        'academicHeadwords': acad_count, 'maxFrequencyRank': MAX_FREQ}
(out / 'info.js').write_text('(window.TIERS=window.TIERS||{}).meta=' +
                             json.dumps(meta, separators=(',', ':')) + ';\n', encoding='utf-8')
total = sum(p.stat().st_size for p in out.glob('*.js'))
print('meta', meta, 'bytes', total)
