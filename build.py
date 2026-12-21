"""Build one self-contained document, with no network or external runtime dependencies."""
import argparse
import base64
import hashlib
import json
from math import isfinite
from pathlib import Path

ROOT = Path(__file__).resolve().parent
MODULES = "catalog glyphs engravings water currents navigation landscape folio world controls ridge trail main".split()


def read(path):
    return path.read_text(encoding="utf-8-sig")


def validate(books, marks, layout):
    authors = [author for group in books for author in group]
    if not authors or len(layout) != 2 or any(len(view) != len(authors) for view in layout):
        raise ValueError("作者列表与横、竖屏坐标不匹配")
    count = 0
    for index, (name, poems, era) in enumerate(authors):
        n = 1
        if not name or not poems:
            raise ValueError("作者或篇目为空")
        for title, lines, *opts in poems:
            punct, ends = marks[count]
            cuts = opts[1] if len(opts) > 1 else 0
            if (not title or not lines or not all(isinstance(t, str) and t for t in lines)
                or len(lines) != len(punct) or not ends or ends[0] < 0
                or ends != sorted(set(ends)) or ends[-1] != len(lines)-1
                or (cuts and cuts-1 not in ends)
                or any(not 0 <= j < len(lines) for j in ((opts[0] or []) if opts else []))):
                raise ValueError(f"检查分句和标点 {name}《{title}》")
            count += 1
            n += len(lines)+1
        for view in layout:
            row = view[index]
            if (len(row) != n or len(row[0]) != 6
                or not all(len(v)>=4 and all(map(isfinite,v)) and v[2]>0 for v in row)):
                raise ValueError(f"请重新排版 {name}")
    if len(marks) != count:
        raise ValueError("诗数与断句记录数不一致")
    return len(authors), count


def atlas_key(data):
    source = (read(data/"books.json") + read(ROOT/"src/catalog.js")
              + read(ROOT/"src/glyphs.js"))
    return hashlib.sha256(source.encode()).hexdigest()


def cached_atlas(data):
    meta, pixels = data/"atlas.json", data/"atlas.gz"
    if not (meta.exists() and pixels.exists()):
        return b""
    cfg = json.loads(read(meta))
    if cfg["source"] != atlas_key(data):
        return b""
    raw = pixels.read_bytes()
    if hashlib.sha256(raw).hexdigest() != cfg["sha256"]:
        raise ValueError("字形图集校验失败")
    return base64.b64encode(raw)


def build(data=None, *, credits=None, atlas=None):
    data = data or ROOT/"data"
    inputs = [read(data/f"{key}.json") for key in ("books","breaks","layout")]
    authors, works = validate(*map(json.loads, inputs))
    source = ROOT/"src"
    code = "\n".join(read(source/(name+".js")) for name in MODULES)
    key = hashlib.sha256(inputs[0].encode()).hexdigest()[:12]
    if atlas is None:
        atlas = cached_atlas(data)
    if credits is None:
        credits = ("Sources: https://github.com/yht050511/gushiwen\n"
                   +read(ROOT/"licenses/gushiwen.txt")+"\n"+read(ROOT/"LICENSE")+"\n"+read(ROOT/"licenses/OFL.txt"))
    if '-->' in credits:
        raise ValueError("Invalid credit text")
    assets = [json.dumps(key), json.dumps(atlas.decode("ascii")), *inputs]
    for token, value in zip(["CATALOG","ALPHA","wordsBeyond","PUNCT","verseSlots"],assets):
        marker = "/*"+token+"*/"
        if code.count(marker) != 1:
            raise ValueError(marker)
        code = code.replace(marker, value.replace("<",r"\u003c"))
    html = read(source/"index.html").replace("/*TRAIL_STYLE*/",read(source/"trail.css"))
    html = html.replace("/*CREDITS*/",credits.strip()).replace("/*APP*/",code)
    print(f"{authors} 家　{works} 篇")
    return html.encode("utf-8")


if __name__ == "__main__":
    cli = argparse.ArgumentParser(description=__doc__)
    cli.add_argument("-o","--output",type=Path,default=ROOT/"dist/index.html")
    args = cli.parse_args()
    page = build()
    args.output.parent.mkdir(exist_ok=True,parents=True)
    args.output.write_bytes(page)
    print(args.output)
