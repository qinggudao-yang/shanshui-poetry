"""Exercise the standalone edition and its instrumented twin in an isolated Chromium profile."""
import os
import subprocess
import sys
from pathlib import Path

from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[1]
PROOF = ROOT / "proof/m0"
SIZE = dict(width=1536, height=864)
WORKS = [
    ("静夜思", "李白", False, "04-jingyesi-h-light"),
    ("登高", "杜甫", True, "05-denggao-v-light"),
    ("水调歌头·黄州快哉亭赠张偓佺", "苏轼", True, "06-shuidiaogetou-v-dark"),
    ("长安古意", "卢照邻", True, "07-changanguyi-v-light"),
    ("女冠子·蕙花香也", "蒋捷", False, "08-nuguanzi-h-light"),
]


def capture(page, name):
    page.evaluate("document.fonts.ready")
    page.wait_for_function("!document.querySelector('#toast').classList.contains('visible')")
    page.wait_for_timeout(480)
    assert page.evaluate("[innerWidth,innerHeight,devicePixelRatio]") == [1536, 864, 1]
    page.screenshot(path=PROOF / (name + ".jpg"), quality=97, full_page=False, scale="device")
    print(name, flush=True)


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


def proof(page):
    key = page.keyboard.press
    page.wait_for_function("window.checks?.tech && document.querySelector('#splash').hidden")
    assert page.evaluate("checks.tech") == "WebGL2"
    assert page.evaluate("[2,1,0].map(l=>N.filter(a=>a.l===l).length)") == [181, 1189, 11042]
    assert page.evaluate("T.id==='indigo' && !m0.letter.waiting && !m0.letter.run")
    key("g")
    page.wait_for_function("Math.abs(cam.z-minimumZoom)<.0001 && now-birth>1250")
    for theme, name in [("indigo", "01-xinghan-far"), ("xuan", "02-yunjian-far"), ("dusk", "03-jiangxue-far")]:
        select_theme(page, theme)
        capture(page, name)
    key("g")
    page.wait_for_function("Math.abs(cam.z-1)<.0001")
    for title, author, vertical, name in WORKS:
        select_theme(page, "indigo" if name.startswith("06") else "xuan")
        visit(page, title, author)
        if page.evaluate("m0.preferences.pageVertical") != vertical:
            key("v")
        page.wait_for_function("v=>topScene().layout?.vertical===v && !!topScene().layout.lines", arg=vertical)
        page.wait_for_function("!pressFailed && prints.has(topScene().a.id)")
        assert page.evaluate("""() => {
          const {a,layout:p}=topScene();
          return p.lines.map(r=>r.text).join('')===a.k.map(c=>c.n+c.end).join('')
              && (!p.vertical || p.lines.every(r=>r.indent===0));
        }""")
        if name.startswith("06"):
            assert page.evaluate("""topScene().layout.heads.some(h=>h.sub &&
                h.text.endsWith('偓佺') && h.face==='kai') && document.fonts.check('32px ShanshuiKai')""")
        if name.startswith("08"):
            assert page.evaluate("""() => {
              const {lines,runs}=topScene().layout;
              return lines.filter(r=>r.indent===2).length===2 &&
                lines.every((r,i)=>r.indent===(!i||r.stanza?2:0)) &&
                lines.find(r=>r.stanza).from===11 && runs.some(r=>r.start>0);
            }""")
        capture(page, name)
        if name.startswith("04"):
            key("a")
            assert page.locator("#pinWork").get_attribute("aria-pressed") == "true"
            key("a")
            assert page.locator("#pinWork").get_attribute("aria-pressed") == "false"
        exit_work(page)
    select_theme(page, "indigo")
    key("u")
    page.locator("#deskMap").wait_for()
    capture(page, "09-studio-open")
    for i, mask, title, line in [(1, 3, "huotype", "song"), (2, 5, "song", "qiji"),
                                 (3, 13, "song", "huotype"), (0, 15, "song", "song")]:
        page.locator("#views button").nth(i).click()
        page.wait_for_function("""([mask,title,line])=> m0.atlasState.mask===mask && !m0.atlasState.fade
          && m0.fieldInk(1)===title && m0.fieldInk(0)===line""", arg=[mask, title, line])
        assert page.evaluate("live.every(a=>a.alpha>0 && Number.isFinite(a.px+a.py+a.fs+a.alpha))")
    page.locator('[data-pane="type"]').click()
    assert page.locator("#deskRoles button").count() == 6
    page.locator("#deskRoles button").nth(1).click()
    page.locator('#letterChoice [data-key="chankai"]').hover()
    page.wait_for_function("m0.fieldInk(1)==='chankai'")
    assert page.evaluate("""() => {
       storeState();
       const s=JSON.parse(localStorage.getItem('yun.zhengshi.1.'+location.pathname));
       return s.mapTitleFont==='song' && s.typography.current.fonts[1]==='song';
    }""")
    page.locator('[data-pane="page"]').click()
    page.locator("#leafSample canvas").wait_for()
    page.wait_for_function("m0.fieldInk(1)==='song'")
    key("u")
    page.locator("#studio").wait_for(state="hidden")
    key("/")
    page.locator("#query").fill("月")
    assert page.locator("#matches .row").count() == 64
    assert page.locator("#matches em").count() >= 64
    page.locator("#matches").evaluate("el=>el.scrollTop=el.scrollHeight")
    page.wait_for_function("document.querySelector('#matches').childElementCount>=128")
    key("Escape")
    page.mouse.move(765, 420)
    key("F8")
    page.wait_for_function("m0.letter.run?.u>0")
    page.wait_for_function("topScene()?.a.n==='问刘十九' && !!m0.letter.target", timeout=90000)
    page.wait_for_function("!m0.letter.landing && topScene()?.entry?.progress===1")
    assert page.evaluate("topScene().a.p.n==='白居易' && Number.isFinite(m0.letter.target.x)")
    exit_work(page)
    print("U / V / Escape / F8, fonts, layers, search and favorites passed", flush=True)


def check_unfold(page):
    # Enter through a real hit-tested map title. Keep the pointer on one anchor.
    page.wait_for_function("now-birth>1150 && live.length>0")
    x, y = page.evaluate("""() => {
        const a=byName('静夜思');
        return [Math.round(a.px), Math.round(a.py)];
    }""")
    page.mouse.move(x, y)
    page.wait_for_function("hover?.n==='静夜思' && hover.relay>0")
    for _ in range(5):
        page.mouse.wheel(0, -410)
        page.wait_for_timeout(70)
    page.wait_for_function("m0.night.open?.p>.95")
    assert page.evaluate("m0.night.open.s.poem.n==='静夜思' && !mounted()")
    page.mouse.click(x, y)
    page.wait_for_function("topScene()?.entry?.progress===1")
    assert page.evaluate("topScene().layout===topScene().entry.unfold?.plan")
    exit_work(page)
    print("hover relay / wheel unfold / shared plan passed", flush=True)


def main():
    PROOF.mkdir(parents=True, exist_ok=True)
    temp = ROOT / ".artifacts"
    temp.mkdir(exist_ok=True)
    os.environ.update(TMP=str(temp), TEMP=str(temp), TMPDIR=str(temp))
    subprocess.run([sys.executable, "build.py", "--test"], cwd=ROOT, check=True)
    errors = []
    with sync_playwright() as pw:
        browser = pw.chromium.launch(chromium_sandbox=True, headless=True,
            ignore_default_args=['--enable-unsafe-swiftshader'],
            args=['--enable-gpu', "--mute-audio", "--disable-extensions"])
        print("Chromium", browser.version, SIZE, flush=True)

        def open_page(file, fragment=""):
            page = browser.new_page(viewport=SIZE, device_scale_factor=1, reduced_motion="no-preference")
            page.set_default_timeout(15000)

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
            assert release.locator("#paper span").text_content() == "星汉"
            release.keyboard.press("u")
            release.locator("#deskMap").wait_for()
            release.keyboard.press("Escape")
            release.locator("#studio").wait_for(state="hidden")
            release.close()
            pilot = open_page("pilot.html")
            proof(pilot)
            pilot.close()
            inward = open_page("pilot.html")
            check_unfold(inward)
            inward.close()
            winter = open_page("pilot.html", "#winter")
            winter.wait_for_function("m0.letter.run?.u>0")
            winter.keyboard.press("Escape")
            assert winter.evaluate("!m0.letter.run && !mounted()")
            winter.close()
            print("#winter autoplay / cancellation passed", flush=True)
        finally:
            browser.close()
    assert not errors, errors
    print("console.error=0 pageerror=0")


if __name__ == "__main__":
    main()
