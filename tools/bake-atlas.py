"""Bake the three 墨韵 tiers with the production glyph layout and engraver."""
import base64
import gzip
import hashlib
import json
import subprocess
import sys
from pathlib import Path

from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))
from build import atlas_key, atlas_tiers, read


def bake(page):
    # Keep the offline entry separate from the reader and its diagnostic hooks.
    bundle = subprocess.run(
        ["node", "-e", """require('esbuild').buildSync({
            entryPoints: ['src/press/bake.js'], bundle: true, format: 'iife',
            globalName: 'atlasBake', charset: 'utf8', target: 'es2022',
        })"""], cwd=ROOT, stdout=subprocess.PIPE, check=True)
    page.add_script_tag(content=bundle.stdout.decode("utf8"))
    fonts = {}
    for name in ("brush", "noto", "kai"):
        raw = (ROOT / f"src/poetry/{name}.woff2").read_bytes()
        fonts[name] = hashlib.sha256(raw).hexdigest()
        page.evaluate("""async ([name, encoded]) => {
            const font = new FontFace(name, Uint8Array.from(atob(encoded), c => c.charCodeAt(0)));
            document.fonts.add(await font.load());
        }""", ["Shanshui" + name.title(), base64.b64encode(raw).decode("ascii")])
    data = ROOT / "data"
    tiers = atlas_tiers(data)
    metrics = json.loads(read(data / "font-optics.json"))["result"]
    result = page.evaluate("input => atlasBake.bake(input)", {
        "tiers": tiers, "opticalHeight": {k: v["72"]["h"] for k, v in metrics.items()}})
    pixels = base64.b64decode(result.pop("pixels"), validate=True)
    if (len(gzip.decompress(pixels)) != result["width"] * result["height"] or
            result["glyphs"] != sum(map(len, tiers)) or
            [layer["id"] for layer in result["layers"]] != list(fonts)):
        raise ValueError("Unexpected atlas dimensions, glyph count or font order")
    meta = dict(name="墨韵", font_sha256=fonts, source=atlas_key(data), **result,
                sha256=hashlib.sha256(pixels).hexdigest())
    (data / "atlas.gz").write_bytes(pixels)
    (data / "atlas.json").write_text(json.dumps(meta, ensure_ascii=False, indent=2) + "\n", encoding="utf8")
    print(json.dumps(meta, ensure_ascii=False, indent=2))


if __name__ == "__main__":
    with sync_playwright() as pw:
        browser = pw.chromium.launch(headless=True, chromium_sandbox=True)
        try:
            bake(browser.new_page(viewport={"width": 1536, "height": 864}))
        finally:
            browser.close()
