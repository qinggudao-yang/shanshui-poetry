"""Check the reader's run selection table against the shipped WOFF2 cmaps."""
import argparse
import json
from collections import Counter
from pathlib import Path

from fontTools.ttLib import TTFont

ROOT = Path(__file__).resolve().parents[1]
TABLE = ROOT / 'data/font-routes.json'
GROUPS = {'poets': [], 'titles': [], 'lines': []}
for volume in json.loads((ROOT / 'data/books.json').read_text('utf8')):
    for author, works, *_ in volume:
        GROUPS['poets'].append(author)
        for title, lines, *_ in works:
            GROUPS['titles'].append(title)
            GROUPS['lines'].extend(lines)
COUNTS = {key: len(rows) for key, rows in GROUPS.items()}
assert list(COUNTS.values()) == [181, 1189, 11042]
CHARS = set(''.join(''.join(rows) for rows in GROUPS.values()))
CHAINS = {'kxi': ['qiji', 'fang', 'noto'], 'qiji': ['kxi', 'fang', 'kai'],
          'huotype': ['fang', 'noto'], 'fang': ['noto'], 'verse': ['kai']}


def coverage(rows, missing):
    counts = Counter(''.join(rows))
    lost = sum(counts[ch] for ch in missing)
    return dict(total=counts.total(), missingOccurrences=lost, distinct=len(counts),
                coverage=round(1 - lost / counts.total(), 8),
                missing=''.join(sorted(missing.intersection(counts))),
                affected=sum(not missing.isdisjoint(row) for row in rows))


def audit(update):
    faces, routes = {}, {}
    for path in sorted((ROOT / 'src/poetry').rglob('*.woff2')):
        with TTFont(path) as font:
            cmap = {chr(code) for code, name in font.getBestCmap().items() if font.getGlyphID(name)}
        missing = CHARS - cmap
        key = path.stem
        faces[key] = dict(file=path.relative_to(ROOT).as_posix(), missing=''.join(sorted(missing)),
                          groups={group: coverage(rows, missing) for group, rows in GROUPS.items()})
        if key != 'verse' and missing - {'·'}:
            routes[key] = [''.join(sorted(missing - {'·'})), *CHAINS.get(key, ['kai'])]
    assert len(faces) == 15 and not faces['kai']['missing']
    for key, face in faces.items():
        chain = CHAINS.get(key, ['kai']) if face['missing'] else []
        face['fallback'] = {ch: 'drawn' if ch == '·' else next(
            candidate for candidate in chain if ch not in faces[candidate]['missing']) for ch in face['missing']}
        face['runOrder'] = [key, *chain]
        if chain:
            assert not faces[chain[-1]]['missing']
        print(key, len(face['missing']), face['groups']['lines']['affected'])
    faces['song'] = dict(file=None, coverage=None, status='device-dependent')
    output = ROOT / 'proof/m3/font-coverage.json'
    output.parent.mkdir(parents=True, exist_ok=True)
    output.write_text(json.dumps(dict(counts=COUNTS, distinct=len(CHARS), faces=faces),
                                 ensure_ascii=False, indent=2) + '\n', encoding='utf8')
    if update:
        TABLE.write_text(json.dumps(routes, ensure_ascii=False, indent=2) + '\n', encoding='utf8')
    assert json.loads(TABLE.read_text('utf8')) == routes, 'Refresh with --update'


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--update', action='store_true')
    audit(parser.parse_args().update)
