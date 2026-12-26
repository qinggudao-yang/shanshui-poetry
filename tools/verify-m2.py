"""Exercise M2 with real Chromium input. The eight plates are uncropped CSS-pixel captures."""
import os
import subprocess
import sys
from pathlib import Path

from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[1]
PROOF = ROOT / "proof/m2"
TEMP = ROOT / ".artifacts"
SIZE = dict(width=1536, height=864)
REST = "cam.x === dest.x && cam.y === dest.y && cam.z === dest.z"
POSITION = "[cam.x, cam.y, cam.z, dest.x, dest.y, dest.z, topScene()?.offset, topScene()?.target]"
READY = "topScene()?.entry?.progress === 1 && !!topScene().layout"


def capture(p, name, folder=PROOF):
    p.evaluate("document.fonts.ready")
    p.wait_for_function("!document.querySelector('#toast').classList.contains('visible')")
    p.wait_for_timeout(520)
    assert p.evaluate("[innerWidth, innerHeight, devicePixelRatio, DPR]") == [1536, 864, 1, 1]
    p.screenshot(path=folder / (name + ".jpg"), quality=100, full_page=False, scale="device")
    print(name, flush=True)


def theme(p, ink):
    order = ["indigo", "dusk", "xuan"]
    steps = order.index(ink) - order.index(p.evaluate("T.id"))
    for _ in range(abs(steps)):
        p.keyboard.press("i" if steps > 0 else "Shift+i")
    assert p.evaluate("T.id") == ink


def search(p, text):
    p.keyboard.press("/")
    p.locator("#query").fill(text)
    assert p.locator("#matches .sel").count() == 1


def close(p, selector):
    p.keyboard.press("Escape")
    p.locator(selector).wait_for(state="hidden")


def plates(p):
    key = p.keyboard.press
    key("g")
    p.wait_for_function("cam.z === minimumZoom && now - birth > 1350")
    for ink, name in [("indigo", "01-far-xinghan"), ("xuan", "02-far-yunjian"), ("dusk", "03-far-jiangxue")]:
        theme(p, ink)
        capture(p, name)
    key("g")
    p.wait_for_function("cam.z===1")
    theme(p, "indigo")
    p.evaluate("zoomAt(W/2, vY, 1.58)")
    p.wait_for_function(REST)
    assert p.evaluate("""['李白','杜甫'].every(s => {
        const a=byName(s); return live.includes(a) && a.px>0 && a.px<W && a.py>0 && a.py<H;
    })""")
    capture(p, "04-mid-focus")
    key("Home")
    p.wait_for_function(REST)
    for ink, text, name in [("xuan", "月", "05-search-light"), ("indigo", "长安", "06-search-dark")]:
        theme(p, ink)
        search(p, text)
        assert p.evaluate("""getComputedStyle(document.querySelector('#panel')).backdropFilter === 'none'
            && getComputedStyle(document.querySelector('#box')).backdropFilter.includes('blur(16px)')
            && document.querySelectorAll('#matches .sel > *').length === 3""")
        capture(p, name)
        key("ArrowDown")
        assert p.locator("#matches .sel").get_attribute("id") == "match-1"
        if text == "月":
            assert p.locator("#matches .row").count() == 64
            p.locator("#matches").evaluate("el => el.scrollTop = el.scrollHeight")
            p.wait_for_function("document.querySelector('#matches').childElementCount >= 128")
        close(p, "#panel")
    for ink, name in [("xuan", "07-studio-light"), ("indigo", "08-studio-dark")]:
        theme(p, ink)
        key("u")
        p.locator("#deskMap").wait_for()
        assert p.locator("#studio select").count() == 0
        assert p.locator("#layers [role=slider]").count() == 8
        capture(p, name)
        if ink == "indigo":
            check_desk(p)
        close(p, "#studio")


def check_desk(p):
    position = p.evaluate(POSITION)
    handle = p.locator('#layers [role=slider][data-edge=min]').first
    p.locator('#layers .zoomValue[data-edge=min]').first.hover()
    p.mouse.wheel(0, -120)
    p.wait_for_function("document.querySelector('#layers [role=slider]').ariaValueNow === '45'")
    assert handle.get_attribute('aria-valuenow') == '45'
    handle.press("Home")
    assert handle.get_attribute('aria-valuenow') == '42'
    p.locator("#deskTitle").hover()
    for dy in [800, -800, 120]:
        p.mouse.wheel(0, dy)
    p.locator('[data-pane="type"]').click()
    original = p.evaluate("m0.preferences.mapTitleFont")
    p.locator("#deskRoles button").nth(1).hover()
    p.mouse.wheel(0, 120)
    p.wait_for_function("v => m0.preferences.mapTitleFont !== v", arg=original)
    p.wait_for_timeout(190)
    p.mouse.wheel(0, -120)
    p.wait_for_function("v => m0.preferences.mapTitleFont === v", arg=original)
    assert position == p.evaluate(POSITION)
    print("Ruler, font, desk margins: unchanged camera", position, flush=True)


def aim(p):
    p.wait_for_function(REST + " && now-birth > 1300 && live.length>0")
    point = p.evaluate("() => { const a=byName('静夜思'); return [Math.round(a.px), Math.round(a.py)] }")
    p.mouse.move(*point)
    p.wait_for_function("hover?.n==='静夜思' && (m0.preferences.paused || hover.relay>0)")
    return point


def enter_and_reverse(p):
    point = aim(p)
    m = p.mouse
    for _ in range(7):
        m.wheel(0, -410)
        p.wait_for_timeout(40)
    p.wait_for_function("m0.night.open?.p>.96 && " + REST)
    assert p.evaluate("!mounted() && m0.night.open.s.poem.n==='静夜思'")
    anchor = p.evaluate(POSITION)
    p.wait_for_timeout(240)
    m.wheel(0, -120)
    p.wait_for_function("Math.abs(topScene()?.entry?.progress-1/3)<.001")
    p.wait_for_timeout(300)
    assert p.evaluate("Math.abs(deep.open-1/3)<.001 && topScene().layout===topScene().entry.unfold.plan")
    here = p.evaluate(POSITION)
    m.wheel(0, -120)
    p.wait_for_function("Math.abs(deep.open-2/3)<.001")
    m.wheel(0, 120)
    p.wait_for_function("Math.abs(deep.open-1/3)<.00001")
    assert p.evaluate(POSITION)[:6] == here[:6]
    m.wheel(0, 120)
    p.wait_for_function("!mounted() && !deep.box && " + REST)
    assert p.evaluate(POSITION) == anchor
    print("Rapid roll stopped at preview; partial hold, reverse, origin OK", point, anchor, flush=True)


def shift_and_short(p):
    key, m = p.keyboard, p.mouse
    origin = p.evaluate(POSITION)
    aim(p)
    key.down("Shift")
    m.wheel(0, -120)
    p.wait_for_function("Math.abs(deep.open-1/3)<.001")
    p.wait_for_timeout(270)
    assert p.evaluate("Math.abs(deep.open-1/3)<.001")
    key.up("Shift")
    p.wait_for_function(READY)
    assert p.evaluate("topScene().a.n==='静夜思' && !topScene().layout.limit")
    p.wait_for_timeout(370)
    m.move(780, 409)
    # Single-screen poem (limit === 0): no inner/outer partition; even dead
    # centre allows wheel up -> 静读, wheel down -> normal leaf, wheel down -> exit.
    m.wheel(0, -120)
    p.wait_for_function("deep.clean && deep.resting > .95")
    assert p.evaluate("topScene()?.a.n==='静夜思' && !topScene().entry.closing && !topScene().offset")
    p.wait_for_timeout(220)
    m.wheel(0, 120)
    p.wait_for_function("!deep.clean && deep.resting < .05")
    assert p.evaluate("topScene()?.a.n==='静夜思' && !topScene().entry.closing")
    key.press("a")
    key.press("b")
    assert p.locator("#records .row").first.inner_text().startswith("静夜思")
    close(p, "#panel")
    key.press("a")
    p.wait_for_timeout(220)
    m.move(780, 409)
    m.wheel(0, 120)
    p.wait_for_function("!mounted() && !deep.box && " + REST)
    assert p.evaluate(POSITION) == origin
    print("Shift direct, short poem centre zoom/exit, bookmark OK", flush=True)


def long_roll(p):
    key, m = p.keyboard.press, p.mouse
    m.move(760, 405)
    search(p, "长安古意")
    key("Enter")
    p.wait_for_function(READY)
    # Timestamp the actual trusted wheel dispatch, not the Playwright call.
    p.evaluate("""front.addEventListener('wheel', () => {
        window.firstPacket = topScene().readableAt - performance.now()
    }, {once:true})""")
    for dy in [240, 92, 32, 9]:
        m.wheel(0, dy)
    p.wait_for_function("window.firstPacket !== undefined")
    assert 0 < p.evaluate("firstPacket") <= 300
    p.wait_for_timeout(390)
    assert p.evaluate("topScene().a.n==='长安古意' && topScene().layout.limit>0 && topScene().offset===0 && topScene().target===0")
    m.wheel(0, 216)
    p.wait_for_function("topScene().offset > 50 && topScene().offset === topScene().target && " + REST)
    before = p.evaluate(POSITION)
    key("u")
    p.locator("#scaleLine").wait_for()
    p.locator("#verseScale").hover()
    m.wheel(0, -120)
    p.wait_for_function("m0.preferences.verseScale === 105")
    p.wait_for_timeout(300)
    assert before == p.evaluate(POSITION), (before, p.evaluate(POSITION))
    m.wheel(0, 120)
    p.wait_for_function("m0.preferences.verseScale === 100")
    p.locator('[data-pane="type"]').click()
    p.locator("#deskRoles button").last.hover()
    original = p.evaluate("m0.preferences.verseFont")
    m.wheel(0, 120)
    p.wait_for_function("v=>m0.preferences.verseFont!==v", arg=original)
    p.wait_for_timeout(380)
    assert before == p.evaluate(POSITION), (before, p.evaluate(POSITION))
    m.wheel(0, -120)
    p.wait_for_function("v=>m0.preferences.verseFont===v", arg=original)
    close(p, "#studio")
    p.wait_for_timeout(390)
    assert before == p.evaluate(POSITION)
    m.move(760, 405)
    for dy, end in [(5200, "topScene().layout.limit"), (-5200, "0")]:
        m.wheel(0, dy)
        p.wait_for_function(f"topScene().offset==={end}")
        m.wheel(0, dy // 20)
        p.wait_for_timeout(220)
        assert p.evaluate(f"topScene().a.n==='长安古意' && topScene().offset==={end} && !topScene().entry.closing")
    print("First roll protected, type and size retain nonzero offset, endpoints OK", before, flush=True)
    key("ArrowRight")
    p.wait_for_function("topScene()?.a.n!=='长安古意' && mounted()")


def reduced(p):
    point = aim(p)
    p.mouse.click(*point)
    assert p.evaluate("m0.preferences.paused && topScene()?.entry?.progress===1 && deep.open===1")
    p.keyboard.press("Escape")
    assert p.evaluate("!mounted() && deep.open===0")
    print("Reduced motion immediate entry and exit OK", flush=True)


def main():
    PROOF.mkdir(parents=True, exist_ok=True)
    TEMP.mkdir(exist_ok=True)
    os.environ.update(TMP=str(TEMP), TEMP=str(TEMP), TMPDIR=str(TEMP))
    subprocess.run([sys.executable, "build.py", "--test"], cwd=ROOT, check=True)
    errors = []
    with sync_playwright() as pw:
        browser = pw.chromium.launch(chromium_sandbox=True, headless=True,
            ignore_default_args=['--enable-unsafe-swiftshader'],
            args=['--enable-gpu', "--mute-audio", "--disable-extensions"])
        print("Chromium", browser.version, SIZE, "DPR 1", flush=True)

        def error(message):
            errors.append(message)
            print(message, file=sys.stderr, flush=True)

        try:
            for check in [plates, enter_and_reverse, shift_and_short, long_roll, reduced]:
                print(check.__name__, flush=True)
                p = browser.new_page(viewport=SIZE, device_scale_factor=1,
                                     reduced_motion="reduce" if check == reduced else "no-preference")
                p.set_default_timeout(18000)
                p.on("pageerror", lambda e: error(e.stack or str(e)))
                p.on("console", lambda m: error(m.text) if m.type == "error" else None)
                p.goto((ROOT / "dist/pilot.html").as_uri())
                p.wait_for_function("window.checks?.tech && document.querySelector('#splash').hidden")
                assert p.evaluate("checks.tech === 'WebGL2'")
                assert p.evaluate("[2,1,0].map(l=>N.filter(a=>a.l===l).length)") == [181, 1189, 11042]
                try:
                    check(p)
                except Exception:
                    print(p.evaluate("""({cam,dest,mode,hover:hover?.n, preview:m0.night.open?.p,
                        name:topScene()?.a.n,open:deep.open,offset:topScene()?.offset,target:topScene()?.target})"""))
                    p.screenshot(path=TEMP / ("m2-failure-" + check.__name__ + ".jpg"), quality=98)
                    raise
                p.close()
        finally:
            browser.close()
    assert not errors, errors
    print("8 captures, console.error=0 pageerror=0", flush=True)


if __name__ == "__main__":
    main()
