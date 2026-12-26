"""Rebuild web-only font subsets from the pinned sources. Requires fonttools[woff]."""
import argparse
import hashlib
import json
from pathlib import Path

from fontTools import subset
from fontTools.ttLib import TTFont

ROOT = Path(__file__).resolve().parents[1]
SOURCES = {
    "fang": ("ZhuqueFangsong-Regular.ttf", "558c62730844fe54ba220146ed62f859d4e2880188d92d985f8921c6e3743bc4"),
    "hand": ("LongCang-Regular.ttf", "e5bf2c3f24ef2327c6f136d8f73e2f9dfdf44896fdbeb35a9515f44777bb91bc"),
    "brush": ("MaShanZheng-Regular.ttf", "6d2546bb189c732a8ca29af9e22457b152387d158aa459e4ac2ce1e51788b7fb"),
    "script": ("ZhiMangXing-Regular.ttf", "644e0cae9b40f0b10ab729a01bd32032e3973bac22be3dccae01bf6ae7fde969"),
    "verse": ("LXGWWenKai-Regular.ttf", "2d73eea94ad808999d90c0000c239a84a33b09d4bc6ab6c5b8bbf1eda8a7fc8b"),
}


def write_face(font, name, chars):
    options = subset.Options()
    options.layout_features = []
    options.name_IDs = [0, 5, 8, 9, 11, 13, 14]
    subsetter = subset.Subsetter(options=options)
    subsetter.populate(unicodes=chars)
    subsetter.subset(font)
    names = font["name"]
    family = "Shanshui " + name.title()
    for key, value in {1: family, 2: "Regular", 3: family + " 1.0", 4: family + " Regular",
                       6: family.replace(" ", "") + "-Regular"}.items():
        names.setName(value, key, 3, 1, 0x409)
    font.flavor = "woff2"
    target = ROOT/"src/poetry"/(name + ".woff2")
    font.save(target)
    assert set(TTFont(target).getBestCmap()) == chars
    print(name, len(chars), "characters,", target.stat().st_size, "bytes", flush=True)


def build(directory):
    books = json.loads((ROOT/"data/books.json").read_bytes())
    works = [work for group in books for _, poems, _ in group for work in poems]
    text = {ord(c) for _, lines, *_ in works for line in lines for c in line}
    titles = {ord(c) for title, *_ in works for c in title if c not in "· "}
    authors = {ord(c) for group in books for name, *_ in group for c in name}
    text |= titles | authors
    required = {
        "fang": text | set(map(ord, "朱雀仿宋")),
        "hand": text | set(map(ord, "龙藏")),
        "script": text | set(map(ord, "志莽行")),
        "brush": text | set(map(ord, "马善政")),
    }
    # Only uncovered code points are sent to the fifth face. Never convert
    # simplified characters or substitute another edition of a line.
    required["verse"] = set()
    for name, (filename, sha) in SOURCES.items():
        source = directory / filename
        if hashlib.sha256(source.read_bytes()).hexdigest() != sha:
            raise ValueError(f"Wrong source for {filename}")
        font = TTFont(source, recalcTimestamp=False)
        available = required[name].intersection(font.getBestCmap())
        missing = required[name] - available
        if name == "verse" and missing:
            raise ValueError("Missing characters: " + "".join(map(chr, sorted(missing))))
        required["verse"].update(missing)
        write_face(font, name, available)


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("directory", type=Path)
    build(parser.parse_args().directory)
