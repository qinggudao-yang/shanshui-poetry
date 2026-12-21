import json
import sys
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))
from build import build, read, validate


class TestBook(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.book, cls.marks, cls.layout = [
            json.loads(read(ROOT/"data"/(key+".json"))) for key in ("books","breaks","layout")
        ]

    def test_origins(self):
        authors, count = validate(self.book, self.marks, self.layout)
        self.assertGreater(authors, 0)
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
        self.assertIn("<title>字里山河</title>", html)
        self.assertIn("字裡山河", html)
        self.assertEqual(html.count("</script>"), 1)
        self.assertIn("Copyright (c) 2022 yht050511", html)
        self.assertNotIn("/*APP*/", html)
        self.assertNotIn("<script src=", html)
        self.assertIn('const encoded="";', build(atlas=b'').decode('utf8'))
        self.assertIn('SIL OPEN FONT LICENSE', html)
        mark = html.split('function coupletMark(',1)[1].split('function drawFoldTabs(',1)[0]
        for token in ["clock", "printDot", "disc("]:
            self.assertNotIn(token, mark)


if __name__ == "__main__":
    unittest.main()
