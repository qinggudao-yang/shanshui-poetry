"""Verify M3 (5-tier typography, 10 desktop/mobile plates, reflow, rare-glyph coherence & release metrics)."""
import hashlib
import json
import os
import statistics
import subprocess
import sys
from pathlib import Path

from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[1]
PROOF = ROOT / "proof/m3"
DESKTOP = dict(width=1536, height=864)
MOBILE = dict(width=390, height=844)
THEME_ORDER = ["indigo", "dusk", "xuan", "ink", "celadon", "dunhuang", "qinglv", "lacquer"]


def select_theme(page, theme):
    steps = THEME_ORDER.index(theme) - THEME_ORDER.index(page.evaluate("T.id"))
    for _ in range(abs(steps)):
        page.keyboard.press("i" if steps > 0 else "Shift+i")
    assert page.evaluate("T.id") == theme


def wait_settled(page, wait_print=True):
    page.evaluate("document.fonts.ready")
    page.wait_for_function("!document.querySelector('#toast').classList.contains('visible')")
    if wait_print:
        page.wait_for_function(
            "() => { const id = topScene()?.a?.id; const p = id != null && prints.get(id); return p && (now - p.arrival) > 260; }"
        )
    page.wait_for_timeout(360)


def capture(page, name, *, wait_print=True, expected_size=(1536, 864, 1)):
    wait_settled(page, wait_print=wait_print)
    actual = page.evaluate("[innerWidth, innerHeight, devicePixelRatio]")
    assert tuple(actual) == expected_size, (actual, expected_size)
    out = PROOF / (name + ".jpg")
    page.screenshot(path=out, quality=100, full_page=False, scale="device")
    print(f"captured {name} -> {out}", flush=True)


def visit(page, title, author=None):
    page.keyboard.press("/")
    page.locator("#query").fill(title)
    page.keyboard.press("Enter")
    page.wait_for_function("s => topScene()?.a.n === s && topScene().entry?.progress === 1", arg=title)
    if author:
        assert page.evaluate("topScene().a.p.n") == author


def set_vertical(page, vertical):
    if page.evaluate("m0.preferences.pageVertical") != vertical:
        page.keyboard.press("v")
    page.wait_for_function("v => topScene()?.layout?.vertical === v", arg=vertical)


def set_verse_scale(page, target_scale):
    page.keyboard.press("u")
    page.locator('[data-pane="page"]').click()
    page.locator("#verseScale").wait_for()
    page.evaluate(
        """val => {
            const el = document.querySelector('#verseScale');
            el.value = String(val);
            el.dispatchEvent(new Event('input', { bubbles: true }));
        }""",
        target_scale,
    )
    page.wait_for_function("s => m0.preferences.verseScale === s", arg=target_scale)
    page.keyboard.press("Escape")
    page.locator("#studio").wait_for(state="hidden")


def exit_work(page):
    page.keyboard.press("Escape")
    page.wait_for_function("!mounted() && !deep.box && Math.abs(dest.z - cam.z) < 0.001")


def measure_map_frames(page):
    """Measure real desktop far-map pan & zoom frame intervals."""
    page.keyboard.press("g")
    page.wait_for_function("Math.abs(cam.z - minimumZoom) < 0.002 && Math.abs(dest.z - cam.z) < 0.001")
    page.wait_for_timeout(300)
    page.evaluate(
        """() => {
            window.__m3Frames = [];
            window.__m3Recording = true;
            let last = performance.now();
            function tick(t) {
                if (!window.__m3Recording) return;
                window.__m3Frames.push(t - last);
                last = t;
                requestAnimationFrame(tick);
            }
            requestAnimationFrame(tick);
        }"""
    )
    m = page.mouse
    m.move(768, 432)
    m.down()
    for step in range(1, 13):
        m.move(768 - step * 28, 432 - step * 10)
        page.wait_for_timeout(24)
    m.up()
    for _ in range(6):
        m.wheel(0, -140)
        page.wait_for_timeout(40)
    for _ in range(6):
        m.wheel(0, 140)
        page.wait_for_timeout(40)
    page.wait_for_timeout(260)
    samples, heap = page.evaluate(
        """() => {
            window.__m3Recording = false;
            const mem = performance.memory ? {
                usedMB: +(performance.memory.usedJSHeapSize / 1048576).toFixed(2),
                totalMB: +(performance.memory.totalJSHeapSize / 1048576).toFixed(2),
                limitMB: +(performance.memory.jsHeapSizeLimit / 1048576).toFixed(2),
            } : null;
            return [window.__m3Frames.slice(2), mem];
        }"""
    )
    samples = [float(x) for x in samples if x > 0]
    samples_sorted = sorted(samples)
    p95_idx = min(len(samples_sorted) - 1, int(len(samples_sorted) * 0.95))
    return dict(
        sampleFrames=len(samples),
        meanFrameMs=round(statistics.mean(samples), 2),
        medianFrameMs=round(statistics.median(samples), 2),
        p95FrameMs=round(samples_sorted[p95_idx], 2),
        maxFrameMs=round(max(samples), 2),
        jsHeap=heap,
    )


def main():
    PROOF.mkdir(parents=True, exist_ok=True)
    temp = ROOT / ".artifacts"
    temp.mkdir(exist_ok=True)
    os.environ.update(TMP=str(temp), TEMP=str(temp), TMPDIR=str(temp))

    subprocess.run([sys.executable, "tools/audit-fonts.py"], cwd=ROOT, check=True)
    subprocess.run([sys.executable, "build.py"], cwd=ROOT, check=True)
    subprocess.run([sys.executable, "build.py", "--test"], cwd=ROOT, check=True)

    errors = []
    metrics = {}

    with sync_playwright() as pw:
        browser = pw.chromium.launch(
            chromium_sandbox=True, headless=True,
            ignore_default_args=['--enable-unsafe-swiftshader'],
            args=['--enable-gpu', "--mute-audio", "--disable-extensions"]
        )
        print("Chromium", browser.version, flush=True)

        def open_page(file, viewport=DESKTOP, dpr=1):
            page = browser.new_page(viewport=viewport, device_scale_factor=dpr, reduced_motion="no-preference")
            page.set_default_timeout(25000)

            def error(message):
                errors.append((file, viewport, message))
                print(file, viewport, message, file=sys.stderr, flush=True)

            page.on("pageerror", lambda e: error(e.stack or str(e)))
            page.on("console", lambda m: error(m.text) if m.type == "error" else None)
            page.goto((ROOT / "dist" / file).as_uri())
            page.locator("#splash").wait_for(state="hidden")
            return page

        try:
            # 1. Verify release build stays sealed with zero globals leaked
            release = open_page("index.html", DESKTOP, 1)
            assert release.title() == "云深知处"
            assert release.evaluate("!('m0' in window) && !('topScene' in window) && !('checks' in window)")
            release.close()

            # 2. Desktop full matrix on pilot.html
            p = open_page("pilot.html", DESKTOP, 1)
            p.wait_for_function("window.checks?.tech && document.querySelector('#splash').hidden")
            assert p.evaluate("checks.tech") == "WebGL2"
            corpus = p.evaluate("[2,1,0].map(l => N.filter(a => a.l === l).length)")
            assert corpus == [181, 1189, 11042], corpus

            # Wait for non-song default map fonts (墨韵: brush / noto / kai) to patch into atlas
            p.wait_for_function(
                "() => m0.preferences.poetFont === 'brush' && m0.preferences.mapTitleFont === 'noto' && m0.preferences.mapLineFont === 'kai' && document.querySelector('#studio')?.getAttribute('aria-busy') !== 'true'"
            )
            p.wait_for_timeout(450)

            # Shot 07: Default far map under new 墨韵 pairing (xuan light shows fine ink strokes crisply)
            p.keyboard.press("g")
            p.wait_for_function("Math.abs(cam.z - minimumZoom) < 0.002 && now - birth > 1350")
            select_theme(p, "xuan")
            capture(p, "07-far-default-map", wait_print=False)
            p.keyboard.press("g")
            p.wait_for_function("Math.abs(cam.z - 1) < 0.01")

            # Shot 01: 《静夜思》桌面素宣
            select_theme(p, "xuan")
            visit(p, "静夜思", "李白")
            set_vertical(p, True)
            capture(p, "01-jingyesi-light")
            exit_work(p)

            # Shot 02: 《登高》桌面星汉
            select_theme(p, "indigo")
            visit(p, "登高", "杜甫")
            set_vertical(p, True)
            capture(p, "02-denggao-dark")
            exit_work(p)

            # Shot 03: 《念奴娇·赤壁怀古》桌面竖排素宣
            select_theme(p, "xuan")
            visit(p, "念奴娇·赤壁怀古", "苏轼")
            set_vertical(p, True)
            capture(p, "03-chibi-v-light")

            # Shot 04: 《念奴娇·赤壁怀古》桌面横排星汉
            select_theme(p, "indigo")
            set_vertical(p, False)
            capture(p, "04-chibi-h-dark")
            set_vertical(p, True)
            exit_work(p)

            # Shot 05: 《蜀道难》桌面竖排素宣 + orientation & scale anchor checks
            select_theme(p, "xuan")
            visit(p, "蜀道难", "李白")
            set_vertical(p, True)
            capture(p, "05-shudaonan-v-light")
            # Scroll mid-poem, check V orientation flip & scale round-trip retain reference line in view
            p.mouse.move(768, 432)
            p.mouse.wheel(0, 420)
            p.wait_for_function("topScene().offset > 100 && topScene().offset === topScene().target")
            ref_before = p.evaluate("topScene().reference")
            set_vertical(p, False)
            assert p.evaluate(
                "ref => m0.visibleCells(topScene().layout, topScene().offset).some(c => c.i === ref)", ref_before
            ), f"蜀道难 horizontal flip lost ref {ref_before}"
            set_vertical(p, True)
            assert p.evaluate(
                "ref => m0.visibleCells(topScene().layout, topScene().offset).some(c => c.i === ref)", ref_before
            ), f"蜀道难 vertical return lost ref {ref_before}"
            exit_work(p)

            # Shot 06: 《长安古意》桌面竖排 120% 大字号星汉 + 75/100/120/135 reflow check
            select_theme(p, "indigo")
            visit(p, "长安古意", "卢照邻")
            set_vertical(p, True)
            p.wait_for_timeout(390)
            p.mouse.move(768, 432)
            p.mouse.wheel(0, 320)
            p.wait_for_function("topScene().offset > 120 && topScene().offset === topScene().target")
            ref_cg = p.evaluate("topScene().reference")
            for sc in (75, 135, 120):
                set_verse_scale(p, sc)
                p.wait_for_function("topScene().offset === topScene().target")
                assert p.evaluate(
                    "ref => m0.visibleCells(topScene().layout, topScene().offset).some(c => c.i === ref)", ref_cg
                ), f"长安古意 scale {sc}% lost ref {ref_cg}"
            capture(p, "06-changanguyi-120-dark")
            set_verse_scale(p, 100)
            exit_work(p)

            # Verify rare-glyph whole-run fallback in Chrome (水调歌头 subtitle & 九歌·湘君)
            select_theme(p, "indigo")
            visit(p, "水调歌头·黄州快哉亭赠张偓佺", "苏轼")
            sub_face = p.evaluate("topScene().layout.heads.find(h => h.sub)?.face")
            assert sub_face == "kai", f"Expected whole subtitle fallback 'kai', got {sub_face}"
            exit_work(p)

            visit(p, "九歌·湘君", "屈原")
            line_face = p.evaluate("topScene().layout.runs.find(r => r.text.includes('邅'))?.face")
            assert line_face == "noto", f"Expected whole-line fallback 'noto' for 邅, got {line_face}"
            exit_work(p)

            # Shot 08: Studio Type tab (5 pairings + 15 glyphs grid) on 《登高》素宣
            select_theme(p, "xuan")
            visit(p, "登高", "杜甫")
            set_vertical(p, True)
            p.keyboard.press("u")
            p.locator('[data-pane="type"]').click()
            p.locator("#pairings button").first.wait_for()
            pairing_labels = p.locator("#pairings button").all_inner_texts()
            assert pairing_labels == ["墨韵", "刻本", "行书", "正楷", "重宋"], pairing_labels
            assert p.locator("#letterChoice button").count() == 15
            # Cycle through all 5 pairings and back to 墨韵 (index 0) to verify zero errors
            for idx in (1, 2, 3, 4, 0):
                p.locator("#pairings button").nth(idx).click()
                p.wait_for_timeout(160)
            p.wait_for_function("document.querySelector('#studio')?.getAttribute('aria-busy') !== 'true'")
            capture(p, "08-studio-type-tab")
            p.keyboard.press("Escape")
            p.locator("#studio").wait_for(state="hidden")
            exit_work(p)

            # Measure far-map pan & zoom frame metrics
            select_theme(p, "indigo")
            perf = measure_map_frames(p)
            p.close()

            # 3. Mobile 390x844 matrix (device_scale_factor=2 for sharp retina audit)
            m = open_page("pilot.html", MOBILE, 2)
            m.wait_for_function("window.checks?.tech && document.querySelector('#splash').hidden")
            select_theme(m, "xuan")
            visit(m, "静夜思", "李白")
            set_vertical(m, True)
            mobile_jys_ok = m.evaluate(
                """() => {
                    const f = topScene(), a = f.readArea;
                    return document.documentElement.scrollWidth <= innerWidth
                        && a.left >= -4 && a.right <= innerWidth + 4
                        && a.top >= -4 && a.bottom <= innerHeight + 4;
                }"""
            )
            assert mobile_jys_ok, "Mobile 静夜思 readArea overflowed viewport"
            capture(m, "09-mobile-jingyesi", expected_size=(390, 844, 2))
            exit_work(m)

            select_theme(m, "indigo")
            visit(m, "念奴娇·赤壁怀古", "苏轼")
            set_vertical(m, True)
            mobile_cb_ok = m.evaluate(
                """() => {
                    const f = topScene(), a = f.readArea;
                    return document.documentElement.scrollWidth <= innerWidth
                        && a.left >= -8 && a.right <= innerWidth + 8
                        && a.top >= -8 && a.bottom <= innerHeight + 8;
                }"""
            )
            assert mobile_cb_ok, "Mobile 赤壁怀古 readArea overflowed viewport"
            capture(m, "10-mobile-chibi", expected_size=(390, 844, 2))
            m.close()

            dist_index = ROOT / "dist/index.html"
            raw = dist_index.read_bytes()
            metrics = dict(
                chromeVersion=browser.version,
                corpus=dict(poets=corpus[0], poems=corpus[1], lines=corpus[2]),
                bundle=dict(
                    file="dist/index.html",
                    bytes=len(raw),
                    megabytes=round(len(raw) / 1048576, 2),
                    sha256=hashlib.sha256(raw).hexdigest(),
                ),
                pairings=pairing_labels,
                desktopViewport=DESKTOP,
                mobileViewport={**MOBILE, "dpr": 2},
                farMapPerf=perf,
                consoleErrors=len(errors),
            )
            (PROOF / "release-metrics.json").write_text(
                json.dumps(metrics, ensure_ascii=False, indent=2) + "\n", encoding="utf8"
            )
            print("RELEASE METRICS:", json.dumps(metrics, ensure_ascii=False), flush=True)
        finally:
            browser.close()

    assert not errors, errors
    print("All 10 M3 plates + rare-glyph coherence + desktop/mobile reflow + release metrics verified!")
    print("console.error=0 pageerror=0")


if __name__ == "__main__":
    main()
