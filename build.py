"""Build one self-contained document, using the local module bundler."""
import argparse
import re
import subprocess
import base64
import hashlib
import json
from html import escape
from math import isfinite
from pathlib import Path

ROOT = Path(__file__).resolve().parent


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


def atlas_tiers(data):
    """First occurrence order in the same author, title and line tiers as the renderer."""
    authors = sum(json.loads(read(data/"books.json")), [])
    works = [p for _, entries, _ in authors for p in entries]
    tiers = [[a[0] for a in authors], [w[0] for w in works], [s for w in works for s in w[1]]]
    return ["".join(dict.fromkeys("".join(t))) for t in tiers]


def atlas_key(data):
    source = "moyun-v1/6144/98-42-35/r1:" + json.dumps(atlas_tiers(data), ensure_ascii=False)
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


def assemble(books, marks, layout, sources, atlas):
    authors, count = validate(books, marks, layout)
    if len(sources) != count or len({r[2] for r in sources}) != count:
        raise ValueError("来源重复或缺失")
    records = []
    n = 0
    for name, entries, era in sum(books, []):
        group = dict(id="author/"+name, name=name, era=era, works=[])
        for title, lines, *opts in entries:
            author, work, source_id, _ = sources[n]
            if (author, work) != (name, title) or not source_id:
                raise ValueError(f"来源与篇目不符 {name}《{title}》")
            punct, ends = marks[n]
            group["works"].append(dict(id="poem/"+source_id, title=title, lines=lines,
                marks=punct, ends=ends, featured=opts[0] if opts else [], split=opts[1] if len(opts)>1 else 0))
            n += 1
        records.append(group)
    if len({r["id"] for r in records}) != authors:
        raise ValueError("作者标识重复")
    metrics = json.loads(read(ROOT/"data"/"font-optics.json"))["result"]
    # Only carry the reference em height for the map's rasterizer.
    optical_height = {key: values["72"]["h"] for key, values in metrics.items()}
    print(f"{authors} 家　{count} 篇　{sum(len(w['lines']) for r in records for w in r['works'])} 句")
    return dict(books=records, opticalHeight=optical_height, layout=layout, alpha=atlas.decode("ascii"))


def compile_edition(data, atlas):
    books, marks, layout = [json.loads(read(data/f"{k}.json")) for k in ("books","breaks","layout")]
    sources = [r.split("\t") for r in read(data/"sources.tsv").splitlines()[1:]]
    return assemble(books, marks, layout, sources, atlas)


def keyword_marks(books):
    marks = []
    for group in books:
        for _name, poems, _era in group:
            for _title, lines, *_opts in poems:
                marks.append([["。"] * len(lines), list(range(len(lines)))])
    return marks


def keyword_sources(books):
    rows, n = [], 1
    for group in books:
        for name, poems, _era in group:
            for title, _lines, *_opts in poems:
                rows.append([name, title, f"kw{n}", f"/keywords/{n}"])
                n += 1
    return rows


def keyword_layout(books):
    authors = [author for group in books for author in group]
    views = []
    for tall in (False, True):
        width, height = (1380, 2640) if tall else (2640, 1360)
        view = []
        for index, (_name, poems, _era) in enumerate(authors):
            col, row = index % 3, index // 3
            # The opening camera sits at the centre of one periodic cell.
            ox = width * 0.5 + (col - 1) * width * 0.28
            oy = height * 0.5 + (row - 0.5) * height * 0.42
            slots = [[round(ox, 2), round(oy, 2), 52, 0, round(ox - 120, 2), 140]]
            for work_index, (_title, lines, *_opts) in enumerate(poems):
                wx = ox + (work_index - 1) * 210
                wy = oy + 88
                slots.append([round(wx, 2), round(wy, 2), 22, 0])
                for line_index, _line in enumerate(lines):
                    slots.append([round(wx, 2), round(wy + 36 + line_index * 28, 2), 15, 0])
            view.append(slots)
        views.append(view)
    return views


def compile_keywords():
    books = json.loads(read(ROOT/"editions"/"keywords"/"books.json"))
    marks, layout = keyword_marks(books), keyword_layout(books)
    return compile_payload(books, marks, layout, keyword_sources(books), b"")


def compile_wenlun():
    import sys
    sys.path.insert(0, str(ROOT/"tools"))
    from wenlun import compile_wenlun as load
    books, marks, layout, sources, prose = load()
    compiled = compile_payload(books, marks, layout, sources, b"")
    works = [work for group in compiled["books"] for work in group["works"]]
    if len(works) != len(prose):
        raise ValueError("讲义正文与篇目数量不一致")
    for work, paragraphs in zip(works, prose):
        work["prose"] = paragraphs
    return compiled


def compile_payload(books, marks, layout, sources, atlas):
    return assemble(books, marks, layout, sources, atlas)


def build(data=None, *, credits=None, atlas=None, test=False, press=False, edition="poetry"):
    data = data or ROOT/"data"
    source = ROOT/"src"
    if edition == "keywords":
        compiled, atlas, copy_name = compile_keywords(), b"", "keywords"
    elif edition == "wenlun":
        compiled, atlas, copy_name = compile_wenlun(), b"", "wenlun"
    else:
        if atlas is None:
            atlas = cached_atlas(data)
        compiled, copy_name = compile_edition(data, atlas), "poetry"
    config = dict(edition=compiled, test=test or press, press=press, copy=copy_name)
    alpha = config["edition"].pop("alpha")
    bundle = json.loads(subprocess.run(
        ["node", "tools/bundle.mjs"], cwd=ROOT, check=True,
        input=json.dumps(config, ensure_ascii=False, separators=(",", ":")).encode("utf8"),
        stdout=subprocess.PIPE).stdout)
    fonts = {"fang": "Zhuque Fangsong v0.212", "hand": "Long Cang",
             "brush": "Ma Shan Zheng", "script": "Zhi Mang Xing", "verse": "LXGW WenKai Regular v1.530",
             "kai": "LXGW WenKai (poetry subset)", "wei": "ZCOOL XiaoWei",
             "noto": "Noto Serif SC Medium", "mao": "Liu Jian Mao Cao", "qiji": "QIJi",
             "zhen": "LXGW ZhenKai Slab GB v0.828", "heavy": "Noto Serif SC Black (900)"}
    extra = source/"poetry/extra-fonts"
    manifest = json.loads(read(extra/"manifest.json"))
    for item in manifest:
        if not all(re.fullmatch(r"[A-Za-z0-9_]+", item[k]) for k in ("id", "family")):
            raise ValueError("无效的字体标识")
    if credits is None:
        credits = ("Sources: https://github.com/yht050511/gushiwen\n"
                   +read(ROOT/"licenses/gushiwen.txt")+"\n"+read(ROOT/"LICENSE")+"\n"+read(ROOT/"licenses/OFL.txt")
                   + "".join(f"\nShanshui {name.title()} (web subset of {original})\n"
                             + read(ROOT/f"licenses/{name}-OFL.txt") for name, original in fonts.items()))
        for item in manifest:
            credits += f"\n{item['label']} · {item['source']}\n" + read(ROOT/"licenses"/item["license"])
    if '-->' in credits:
        raise ValueError("Invalid credit text")
    html = read(source/"index.html").replace("/*TRAIL_STYLE*/",read(source/"trail.css"))
    html = html.replace("/*CORNERS_STYLE*/", read(source/"corners.css"))
    html = html.replace("/*SLIPS_STYLE*/", read(source/"app/slips.css"))
    html = html.replace("/*STUDIO_STYLE*/", read(source/"press/studio.css"))
    html = html.replace("<!--STUDIO-->", read(source/"press/studio.html"))
    eager = {"ShanshuiBrush"}
    faces, lazy = [], []
    files = [("Shanshui" + name.title(), source/f"poetry/{name}.woff2") for name in fonts]
    files.extend((entry["family"], extra/entry["file"]) for entry in manifest)
    for family, path in files:
        raw = path.read_bytes()
        if not raw.startswith(b"wOF2"):
            raise ValueError(f"无效的字体 {family}")
        face = base64.b64encode(raw).decode("ascii")
        rule = ("@font-face{font-family:" + family
                + ";font-weight:400;font-display:" + ("block" if family in eager else "swap")
                + ";src:url(data:font/woff2;base64,"
                + face + ") format('woff2')}")
        group = faces if family in eager else lazy
        group.append(f'<style data-family="{family}">{rule}</style>')
    html = html.replace("<!--VERSE_FONTS-->", "\n".join(faces))
    html = html.replace("<!--LAZY_FONTS-->", "\n".join(lazy))
    html = html.replace("/*CREDITS*/", credits.strip()).replace("/*APP*/", bundle["code"])
    html = html.replace("<!--EDITION_DATA-->", escape(bundle["edition"], quote=False))
    html = html.replace("<!--ATLAS_DATA-->", alpha)
    if edition == "keywords":
        html = html.replace("<title>云深知处</title>", "<title>词间</title>")
        html = html.replace(">云深知处<", ">词间<")
        html = html.replace('aria-label="云深知处"', 'aria-label="词间"')
        html = html.replace(
            'aria-label="历代诗文选。用斜杠查找名家、篇名和诗句，问号打开偏好与快捷键。"',
            'aria-label="关键词地图。用斜杠查找主题、词条和短句，问号打开偏好与快捷键。"',
        )
    elif edition == "wenlun":
        html = html.replace("<title>云深知处</title>", "<title>古代文论</title>")
        html = html.replace(">云深知处<", ">古代文论<")
        html = html.replace('aria-label="云深知处"', 'aria-label="古代文论"')
        html = html.replace(
            'aria-label="历代诗文选。用斜杠查找名家、篇名和诗句，问号打开偏好与快捷键。"',
            'aria-label="古代文论讲义地图。用斜杠查找概念、篇目和原文，问号打开偏好与快捷键。"',
        )
    return html.encode("utf-8")


if __name__ == "__main__":
    cli = argparse.ArgumentParser(description=__doc__)
    cli.add_argument("-o","--output",type=Path)
    cli.add_argument("--test",action="store_true",help="Include browser test hooks")
    cli.add_argument("--edition", choices=("poetry", "keywords", "wenlun"), default="poetry")
    args = cli.parse_args()
    page = build(test=args.test, edition=args.edition)
    default_name = "pilot.html" if args.test else (
        "keywords.html" if args.edition == "keywords" else "wenlun.html" if args.edition == "wenlun" else "index.html"
    )
    output = args.output or ROOT/"dist"/default_name
    output.parent.mkdir(exist_ok=True,parents=True)
    output.write_bytes(page)
    if not args.test and args.output is None and args.edition == "poetry":
        (output.parent/"云深知处.html").write_bytes(page)
    print(output, len(page), hashlib.sha256(page).hexdigest())
