import base64
import json
import re
import sys
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))
from build import build, read, validate, cached_atlas, compile_edition


class TestBook(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.book, cls.marks, cls.layout = [
            json.loads(read(ROOT/"data"/(key+".json"))) for key in ("books","breaks","layout")
        ]

    def test_origins(self):
        authors, count = validate(self.book, self.marks, self.layout)
        self.assertEqual((authors, count, sum(len(row[0]) for row in self.marks)), (181, 1189, 11042))
        actual = [(author, title) for g in self.book for author, works, era in g
                  for title, *_ in works]
        records = read(ROOT/"data/sources.tsv").splitlines()[1:]
        self.assertEqual(count, len(records))
        self.assertEqual(actual, [tuple(r.split("\t")[:2]) for r in records])
        self.assertEqual(len({r.split("\t")[2] for r in records}), count)

    def test_bad_layout(self):
        with self.assertRaises(ValueError):
            validate(self.book, self.marks, [self.layout[0][:-1],self.layout[1]])

    def test_standalone(self):
        first = build()
        self.assertEqual(first, build())
        html = first.decode("utf-8")
        self.assertIn("<title>云深知处</title>", html)
        self.assertNotIn("雲深知處", html)
        for element in ("studio", "pinWork", "inkDesk", "returnToInk"):
            self.assertEqual(html.count(f'id="{element}"'), 1)
        for token in ("yun.zhengshi.1.", "yun.qingyang.1.", "poem/20803"):
            self.assertIn(token, html)
        blobs = re.findall(r"data:font/woff2;base64,([a-zA-Z0-9+/=]+)", html)
        self.assertEqual(len(blobs), 15)
        files = (ROOT/"src/poetry").rglob("*.woff2")
        self.assertTrue(all(base64.b64decode(b, validate=True).startswith(b"wOF2") for b in blobs))
        self.assertTrue({base64.b64decode(b) for b in blobs} == {f.read_bytes() for f in files})
        for font in json.loads(read(ROOT/"src/poetry/extra-fonts/manifest.json")):
            self.assertEqual(html.count("@font-face{font-family:"+font["family"]+";"), 1)
            self.assertIn(font["source"], html)
            self.assertIn(read(ROOT/"licenses"/font["license"]).strip(), html)
        for token in ("/*STUDIO_STYLE*/", "<!--STUDIO-->", "shanshui.poetry.v2.", "window.m0", "section-evidence"):
            self.assertNotIn(token, html)
        for label in ("Zhuque Fangsong", "Long Cang", "Ma Shan Zheng", "Zhi Mang Xing", "ZCOOL XiaoWei", "Noto Serif SC", "Liu Jian Mao Cao", "QIJi"):
            self.assertIn(label, html)
        self.assertIn("LXGW WenKai Regular v1.530", html)
        self.assertNotIn("/*VERSE_FONT*/", html)
        self.assertEqual(html.count("</script>"), 1)
        self.assertIn("Copyright (c) 2022 yht050511", html)
        self.assertNotIn("/*APP*/", html)
        self.assertNotIn("<script src=", html)
        self.assertTrue(cached_atlas(ROOT/"data"))
        edition = compile_edition(ROOT/"data", b"")
        self.assertFalse(edition["alpha"])
        metrics = json.loads(read(ROOT/"data/font-optics.json"))
        self.assertEqual(edition["opticalHeight"], {k: v["72"]["h"] for k,v in metrics["result"].items()})
        self.assertNotIn(metrics["browser"], html)
        lengths = {w["id"]: len(w["lines"]) for a in edition["books"] for w in a["works"]}
        for uid, cuts in json.loads(read(ROOT/"data/section-breaks.json")).items():
            self.assertEqual(cuts, sorted(set(cuts)))
            self.assertTrue(cuts and 0 < cuts[0] <= cuts[-1] < lengths[uid])
        self.assertNotIn('Object.getOwnPropertyDescriptors(diagnostics)', html)
        self.assertNotIn('document.write(', html)
        self.assertIn('SIL OPEN FONT LICENSE', html)
        folio = read(ROOT/"src/poetry/folio.js")
        # Check both writing directions. The reader's red annotation stays
        # static and separate from the dotted blanks used for recitation.
        marks = re.findall(r'if\s*\([^\n]*f\.markedUnit[^\n]*\)\s*\{?\s*vermilion\([^;]+;', folio)
        self.assertEqual(len(marks), 3)
        for call in marks:
            self.assertIn('!f.mask', call)
        mark = ''.join(marks) + read(ROOT/"src/poetry/marginalia.js").split('function vermilion(',1)[1].split('function hairline(',1)[0]
        for token in ["clock", "motion.", "printDot", "disc("]:
            self.assertNotIn(token, mark)


if __name__ == "__main__":
    unittest.main()
