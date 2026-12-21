"""Optional, after build.py. Run in an isolated Chrome context via Playwright."""
from pathlib import Path


def zoom_check(p, touch):
    g, k = p.evaluate, p.keyboard
    g("()=>window.testOrigin=[dest.x,dest.y,dest.z]")
    if touch:
        session=p.context.new_cdp_session(p)
        def pinch(event,r=0):
            pts=[{"x":195+d*r,"y":420,"id":i} for i,d in enumerate([-1,1])] if r else []
            session.send("Input.dispatchTouchEvent",{"type":event,"touchPoints":pts})
        pinch("touchStart",32)
        for r in range(38,166,6):
            pinch("touchMove",r)
        pinch("touchEnd")
        session.detach()
        p.wait_for_function("dest.z>4 && still8>=4")
    else:
        x,y=g("()=>{let a=byName('李白');return [Math.round(a.px),Math.round(a.py)]}")
        p.mouse.move(x,y)
        anchor="()=>[dest.x+(mx-W/2)/sx/dest.z,dest.y+(my-vY)/sy/dest.z]"
        origin=g(anchor)
        for _ in range(2):
            p.mouse.wheel(0,-120)
            p.wait_for_timeout(185)
        assert g("dest.z>testOrigin[2] && dest.z<testOrigin[2]*1.35 && !mounted()")
        for _ in range(25):
            p.mouse.wheel(0,-120)
        p.wait_for_function("dest.z===12 && still8>=4")
        assert all(abs(a-b)<.001 for a,b in zip(origin,g(anchor)))
        assert g("closeNodes.length>0 && closeNodes.every(a=>!a.vector||!!a.tile)")
        p.mouse.click(x,y)
        p.wait_for_function("topScene()?.a.n==='李白' && deep.open>.98")
        k.press("Escape")
        p.wait_for_function("!mounted() && dest.z===12 && cam.z===12")
        assert all(abs(a-b)<.001 for a,b in zip(origin,g(anchor)))
    assert g("!mounted() && !mode")
    k.press("Home")
    p.wait_for_function("cam.z===testOrigin[2] && cam.x===dest.x && cam.y===dest.y")


def exercise(p):
    g, k = p.evaluate, p.keyboard
    p.set_default_timeout(8000)
    p.wait_for_function("typeof birth!=='undefined' && birth>0 && live.length>0")
    original=g("[dest.x,dest.y,dest.z]")
    def go(query):
        k.press("/")
        p.fill("#query",query)
        k.press("Enter")
        p.wait_for_function("q=>topScene()?.a.n===q && deep.open>.98",arg=query)
    go("静夜思")
    p.wait_for_function("topScene().spots.some(v=>v.kind==='line')")
    x,y=g("()=>{const s=topScene().spots.find(v=>v.kind==='line');return [s.x,s.y]}")
    p.mouse.move(x,y)
    p.wait_for_function("topScene().over>=0")
    p.mouse.move(180,32)
    p.wait_for_function("topScene().over===-1 && topScene().selected===-1")
    go("江雪")
    k.press("j")
    assert g("topScene().a.n")=="静夜思"
    k.press("j")
    assert g("[dest.x,dest.y,dest.z]")==original and not g("mounted()")
    k.press("k")
    k.press("k")
    assert g("topScene().a.n")=="江雪"
    p.click("#trail")
    assert g("trail.entries[trail.pick].title")=="静夜思"
    p.click("#trailCompare")
    p.wait_for_function("deep.spread>.96")
    assert g("[deep.pair.a.n,topScene().a.n]")==["静夜思","江雪"]
    k.press("j")
    assert g("!deep.pair && topScene().a.n==='江雪'")
    k.press("k")
    assert g("deep.pair.a.n")== "静夜思"
    k.press("y")
    k.press("Escape")
    assert not g("mode")
    k.press("y")
    p.click("#trailClear")
    assert g("trail.entries.length===0 && deep.pair.a.n==='静夜思'")
    assert g("!performance.getEntriesByType('resource').some(e=>/^https?:/.test(e.name))")


if __name__=="__main__":
    from playwright.sync_api import sync_playwright
    source=Path(__file__).resolve().parents[1]/"dist/index.html"
    with sync_playwright() as pw:
        browser=pw.chromium.launch(channel="chrome",headless=True)
        for width,height in [(1600,900),(390,844)]:
            p=browser.new_page(viewport={"width":width,"height":height},has_touch=width<500)
            errors=[]
            p.on("pageerror",lambda e:errors.append(str(e)))
            p.goto(source.as_uri())
            p.wait_for_function("typeof birth!=='undefined' && birth>0 && live.length>0")
            zoom_check(p,width<500)
            exercise(p)
            assert not errors, errors
            print(width,height,"OK")
            p.close()
        browser.close()
