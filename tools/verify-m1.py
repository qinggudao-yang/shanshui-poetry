"""Verify M1-B2 (Inkscape / Song ink-wash & Ujin night painting) in headless Chromium 1536x864."""
import os
import subprocess
import sys
from pathlib import Path

from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[1]
PROOF = ROOT / "proof/m1-b2"
SIZE = dict(width=1536, height=864)

SHOTS = [
    ("静夜思", "李白", False, "xuan", "corner", "01-jingyesi-h-light"),
    ("静夜思", "李白", True, "indigo", "corner", "02-jingyesi-v-dark"),
    ("登高", "杜甫", True, "xuan", "peaks", "03-denggao-v-light"),
    ("登高", "杜甫", True, "indigo", "peaks", "04-denggao-v-dark"),
    ("水调歌头·黄州快哉亭赠张偓佺", "苏轼", True, "indigo", "mist", "05-shuidiaogetou-v-dark"),
    ("女冠子·蕙花香也", "蒋捷", False, "xuan", "mist", "06-nuguanzi-h-light"),
    ("长安古意", "卢照邻", True, "xuan", "panoramic", "07-changanguyi-v-light"),
    ("长安古意", "卢照邻", True, "indigo", "panoramic", "08-changanguyi-v-dark"),
]


def capture(page, name):
    page.evaluate("document.fonts.ready")
    page.wait_for_function("!document.querySelector('#toast').classList.contains('visible')")
    page.wait_for_function(
        "() => { const id = topScene()?.a?.id; const p = id != null && prints.get(id); return p && (now - p.arrival) > 260; }"
    )
    page.wait_for_timeout(320)
    assert page.evaluate("[innerWidth,innerHeight,devicePixelRatio]") == [1536, 864, 1]
    out = PROOF / (name + ".jpg")
    page.screenshot(path=out, quality=100, full_page=False, scale="device")
    if name.startswith("03-"):
        page.screenshot(path=PROOF / "detail-denggao-ink.jpg", quality=100, scale="device",
                        clip=dict(x=0, y=157, width=642, height=669))
    if name.startswith("05-"):
        x, y = page.evaluate("""() => {
          const f = topScene(), pos = prints.get(f.a.id).lampPos;
          return [f.pose.x + f.pose.u * pos.x, f.pose.y + f.pose.u * pos.y];
        }""")
        assert 0 < x < 1536 and 0 < y < 790, (x, y)
        page.screenshot(path=PROOF / "detail-shuidiao-lantern.jpg", quality=100, scale="device",
                        clip=dict(x=max(0, round(x)-394), y=round(y)-344, width=582, height=480))
    print(f"captured {name} -> {out}", flush=True)


def select_theme(page, theme):
    order = ["indigo", "dusk", "xuan", "ink", "celadon", "dunhuang", "qinglv", "lacquer"]
    steps = order.index(theme) - order.index(page.evaluate("T.id"))
    for _ in range(abs(steps)):
        page.keyboard.press("i" if steps > 0 else "Shift+i")
    assert page.evaluate("T.id") == theme


def visit(page, title, author):
    page.keyboard.press("/")
    page.locator("#query").fill(title)
    page.keyboard.press("Enter")
    page.wait_for_function("s=>topScene()?.a.n===s && topScene().entry?.progress===1", arg=title)
    assert page.evaluate("topScene().a.p.n") == author


def exit_work(page):
    page.keyboard.press("Escape")
    page.wait_for_function("!mounted() && !deep.box && Math.abs(dest.z-cam.z)<.001")


def main():
    PROOF.mkdir(parents=True, exist_ok=True)
    temp = ROOT / ".artifacts"
    temp.mkdir(exist_ok=True)
    os.environ.update(TMP=str(temp), TEMP=str(temp), TMPDIR=str(temp))

    subprocess.run([sys.executable, "build.py"], cwd=ROOT, check=True)
    subprocess.run([sys.executable, "build.py", "--test"], cwd=ROOT, check=True)

    errors = []
    with sync_playwright() as pw:
        browser = pw.chromium.launch(
            chromium_sandbox=True, headless=True,
            ignore_default_args=['--enable-unsafe-swiftshader'],
            args=['--enable-gpu', "--mute-audio", "--disable-extensions"]
        )
        print("Chromium", browser.version, SIZE, flush=True)

        def open_page(file, fragment=""):
            page = browser.new_page(viewport=SIZE, device_scale_factor=1, reduced_motion="no-preference")
            page.set_default_timeout(20000)

            def error(message):
                errors.append((file, message))
                print(file, message, file=sys.stderr, flush=True)

            page.on("pageerror", lambda e: error(e.stack or str(e)))
            page.on("console", lambda m: error(m.text) if m.type == "error" else None)
            page.goto((ROOT / "dist" / file).as_uri() + fragment)
            page.locator("#splash").wait_for(state="hidden")
            return page

        try:
            release = open_page("index.html")
            assert release.title() == "云深知处"
            assert release.evaluate("!('m0' in window) && !('topScene' in window) && !('checks' in window)")
            release.close()

            pilot = open_page("pilot.html")
            pilot.wait_for_function("window.checks?.tech && document.querySelector('#splash').hidden")
            assert pilot.evaluate("checks.tech") == "WebGL2"
            assert pilot.evaluate("[2,1,0].map(l=>N.filter(a=>a.l===l).length)") == [181, 1189, 11042]

            for title, author, vertical, theme, expected_comp, name in SHOTS:
                select_theme(pilot, theme)
                visit(pilot, title, author)
                if pilot.evaluate("m0.preferences.pageVertical") != vertical:
                    pilot.keyboard.press("v")
                pilot.wait_for_function(
                    "v => topScene()?.layout?.vertical === v && !!topScene().layout.lines", arg=vertical
                )
                pilot.wait_for_function("!pressFailed && prints.has(topScene().a.id)")
                comp = pilot.evaluate("prints.get(topScene().a.id)?.composition")
                assert comp == expected_comp, f"{name}: expected {expected_comp}, got {comp}"
                assert pilot.evaluate(
                    """() => {
                      const {a, layout: p} = topScene();
                      return p.lines.map(r => r.text).join('') === a.k.map(c => c.n + c.end).join('')
                        && (!p.vertical || p.lines.every(r => r.indent === 0));
                    }"""
                )
                pilot.wait_for_function(
                    "v => prints.get(topScene().a.id)?.vertical === v && !pressFailed", arg=vertical
                )
                capture(pilot, name)
                if name.startswith("06-"):
                    assert pilot.evaluate("!prints.get(topScene().a.id).lampPos")
                if expected_comp == "panoramic":
                    count = pilot.evaluate("""() => {
                      const p = topScene().layout;
                      return p.lines.filter(row => row.cross * p.size < p.width).length;
                    }""")
                    assert count >= 18, count
                    pilot.mouse.move(740, 360)
                    pilot.mouse.wheel(0, 265)
                    pilot.wait_for_function("topScene().offset > 50")
                    pilot.mouse.wheel(0, -1000)
                    pilot.wait_for_function("topScene().offset === 0")
                    pilot.mouse.move(765, 840)
                    print(f"{name}: {count} columns, scroll round trip OK", flush=True)
                exit_work(pilot)

            # Verify #winter / F8 ember lands cleanly on the solitary lantern of 问刘十九
            select_theme(pilot, "indigo")
            pilot.mouse.move(765, 420)
            pilot.keyboard.press("F8")
            pilot.wait_for_function("m0.letter.run?.u > 0")
            pilot.wait_for_function("topScene()?.a.n === '问刘十九' && !!m0.letter.target", timeout=90000)
            pilot.wait_for_function("!m0.letter.landing && topScene()?.entry?.progress === 1")
            assert pilot.evaluate("topScene().a.p.n === '白居易' && Number.isFinite(m0.letter.target.x)")
            exit_work(pilot)
            pilot.close()
            print("All 8 M1-B2 screenshots + 2 details + F8 winter lantern verified!", flush=True)
        finally:
            browser.close()

    assert not errors, errors
    print("console.error=0 pageerror=0", flush=True)


if __name__ == "__main__":
    main()
