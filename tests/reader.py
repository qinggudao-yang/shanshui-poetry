"""Optional, after build.py. Run in an isolated Chromium context via Playwright."""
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
    p.mouse.move(6,p.viewport_size["height"]-6)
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



CAP = """limit=>{
 const gl=WebGL2RenderingContext.prototype,get=gl.getParameter;
 gl.getParameter=function(k){return k===this.MAX_TEXTURE_SIZE ? limit:get.call(this,k)}
}"""
def check_lifecycle(p):
    g=p.evaluate
    k=p.keyboard
    p.mouse.move(1598,447)
    p.wait_for_function('drift.active')
    x=g('cam.x')
    p.wait_for_function('x=>cam.x>x',arg=x)
    p.mouse.move(750,420)
    k.press('Home')
    k.press('/')
    p.fill('#query','江雪')
    k.press('Enter')
    p.wait_for_function("topScene()?.a.n==='江雪' && deep.open>.98")
    k.press('y')
    p.wait_for_function("mode==='trail' && trail.frozen")
    stamp=g('now')
    p.wait_for_timeout(110)
    assert g('now')==stamp
    k.press('Escape')
    p.wait_for_function("stamp=>!mode&&now>stamp",arg=stamp)
    g("""()=>{Object.defineProperty(document,'hidden',{value:true,configurable:true});
      document.dispatchEvent(new Event('visibilitychange'))}""")
    stamp=g('now')
    p.wait_for_timeout(110)
    assert g('now')==stamp
    g("()=>{delete document.hidden;document.dispatchEvent(new Event('visibilitychange'))}")
    p.wait_for_function("stamp=>now>stamp",arg=stamp)
    if g("checks.tech==='WebGL2'"):
        g("""()=>{window.lose=scene.getContext('webgl2').getExtension('WEBGL_lose_context');
        scene.addEventListener('webglcontextrestored',()=>window.recovered=true);
        lose.loseContext()}""")
        p.wait_for_function("scene.getContext('webgl2').isContextLost()",polling=50)
        p.wait_for_timeout(120)
        stamp=g('now')
        g('lose.restoreContext()')
        p.wait_for_function("stamp=>window.recovered&&now>stamp",arg=stamp,polling=50)
        assert g("checks.tech==='WebGL2' && topScene()?.a.n==='江雪'")
    g("()=>{mark(byName('江雪'));storeState()}")
    p.reload()
    p.wait_for_function("birth>0 && topScene()?.a.n==='江雪' && marked.has(byName('江雪').id)")
    assert g("myLines.length===1 && handwriting.length===1 && marked.has(1)")
    assert g("localStorage.getItem(window.oldKey)===window.oldValue")


def verse_reading(p):
    """Verify the actual canvas paint, including entry through a non-first line."""
    from playwright.sync_api import TimeoutError as PlaywrightTimeoutError
    g = p.evaluate
    def seek(quote):
        p.keyboard.press("/")
        p.wait_for_function("document.activeElement?.id==='query'")
        p.fill("#query", quote)
        p.wait_for_function("q=>document.querySelector('#matches .row.sel')?.textContent?.includes(q)", arg=quote)
        p.keyboard.press("Enter")
        try:
            p.wait_for_function("""q=>{
              const f=topScene?.(), a=f?.a;
              return a?.k?.[f?.selected]?.n===q &&
                f?.spots?.some(s=>s.kind==='line' && s.a.n===q) &&
                f?.layout?.key && f.ready && deep.open>.995 && f.created!=null && now-f.created>720;
            }""", arg=quote, timeout=20000)
        except PlaywrightTimeoutError:
            print('reader page did not settle', quote, g("""q=>{
              const f=topScene?.(), a=f?.a;
              return {poem:a?.n,selected:f?.selected,selectedName:a?.k?.[f?.selected]?.n,
                mode,active:document.activeElement?.id,
                query:document.querySelector('#query')?.value,
                matches:[...document.querySelectorAll('#matches .row')].slice(0,3).map(a=>a.textContent),
                panelHidden:document.querySelector('#panel')?.hidden,
                hasLine:!!f?.spots?.some(s=>s.kind==='line' && s.a?.n===q),
                spots:f?.spots?.filter(s=>s.kind==='line').length,open:deep.open,
                age:f&&now-f.created,ready:f?.ready,layout:!!f?.layout,
                entry:f?.entry?.progress,fonts:[...document.fonts].filter(x=>
                  ['ShanshuiFang','ShanshuiNoto'].includes(x.family)).map(x=>[x.family,x.status])};
            }""", quote), flush=True)
            raise

    def assert_page_ink():
        # Inspect one settled frame. Capturing drawing operations also catches
        # dimming when the pointer rests on a different line from the anchor.
        paints = g("""async () => {
            const ctx = front.getContext('2d'), samples = [], draw = ctx.fillText;
            const plan = topScene().layout;
            ctx.fillText = function(text, x, y, ...args) {
                // Capture only body glyphs inside the poem text measure (not title/byline/era or punctuation).
                const inBody = x >= plan.left - plan.size * 0.6 && x <= plan.right + plan.size * 0.6
                    && y >= plan.top - plan.size * 0.6 && y <= plan.bottom + plan.size * 0.6;
                if (this.textAlign==='center' && inBody && !/^[，。！？；：、·]$/.test(text))
                    samples.push([text,this.globalAlpha,this.fillStyle,this.font]);
                return draw.call(this,text,x,y,...args);
            };
            try {
                await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
                return samples;
            } finally { ctx.fillText=draw; }
        }""")
        # Only the scroll margin may fade. Every interior glyph is full ink.
        expected = g("""() => {
          const {layout,offset}=topScene();
          return m0.visibleCells(layout,offset).flatMap(r=>[...r.text].map(ch=>[ch,r.opacity??1]));
        }""")
        assert expected and paints
        assert len(paints) % len(expected) == 0, (len(expected),len(paints),paints[:3])
        assert len({c for _,_,c,_ in paints})==1
        assert max(a for _,a,_,_ in paints)>.99
        for index,(char,alpha,_,_) in enumerate(paints):
            text,opacity=expected[index%len(expected)]
            assert char==text and abs(alpha-opacity)<.001, (char,alpha,text,opacity)

    seek("卷起千堆雪")
    assert g("topScene().markedUnit===-1")
    p.wait_for_function("""['ShanshuiFang','ShanshuiScript'].every(name=>
        [...document.fonts].some(f=>f.family===name && f.status==='loaded'))""")
    assert_page_ink()
    x,y=g("()=>{const s=topScene().spots.find(v=>v.kind==='line');return [s.x,s.y]}")
    p.mouse.move(x,y)
    p.wait_for_function("topScene().over===0")
    assert_page_ink()
    p.mouse.click(x,y)
    p.wait_for_function("topScene().markedUnit===0")
    assert_page_ink()
    p.mouse.click(x,y)
    p.wait_for_function("topScene().markedUnit===-1")
    p.keyboard.press('x')
    assert g('topScene().mask!==0n')
    p.mouse.click(x,y)
    assert g('(topScene().mask & 1n)===0n && topScene().mask!==0n')
    p.keyboard.press('x')
    assert_page_ink()
    seek("飞来飞去袭人裾")
    assert g("topScene().offset>0 && topScene().reference===topScene().a.k.length-1 && topScene().markedUnit===-1")
    assert_page_ink()
    def fonts():
        p.keyboard.press('u')
        p.click('[data-pane=type]')

    def choose(role, face):
        p.locator('#deskRoles button').nth(role).click()
        p.click('#letterChoice [data-key='+face+']')

    fonts()
    choose(3,'brush')
    choose(5,'hand')
    p.keyboard.press('Escape')
    p.wait_for_function("['ShanshuiHand','ShanshuiBrush'].every(n=>document.fonts.check('30px '+n))")
    assert_page_ink()
    fonts()
    choose(5,'song')
    g('storeState()')
    p.reload()
    p.wait_for_function('birth>0 && topScene()?.offset>0 && deep.open>.99')
    fonts()
    assert p.locator('#deskRoles b').nth(5).inner_text() == '系统宋体'
    assert p.locator('#deskRoles b').nth(3).inner_text() == '马善政'
    choose(5,'fang')
    p.keyboard.press('Escape')
    p.wait_for_function("[...document.fonts].some(f=>f.family==='ShanshuiFang' && f.status==='loaded')")
    assert_page_ink()
    seek("邅吾道兮洞庭")
    p.wait_for_function("[...document.fonts].some(f=>f.family==='ShanshuiNoto' && f.status==='loaded')")
    assert_page_ink()

def opening_and_reflow(p):
    g,m,k=p.evaluate,p.mouse,p.keyboard
    origin=g("()=>[cam.x,cam.y,cam.z]")
    x,y=g("()=>{const a=byName('静夜思');return [a.px,a.py]}")
    m.move(x,y)
    k.down("Shift")
    m.wheel(0,-120)
    p.wait_for_function("topScene()?.entry?.progress>.31")
    p.wait_for_timeout(420)
    assert abs(g('topScene().entry.progress')-1/3)<.015
    m.wheel(0,-120)
    p.wait_for_function("topScene().entry.progress>.64")
    m.wheel(0,120)
    p.wait_for_function("topScene().entry.progress<.35")
    k.up("Shift")
    p.wait_for_function("topScene().entry.progress===1 && !deep.clean")
    p.wait_for_timeout(360)
    m.move(32,32)
    m.wheel(0,120)
    p.wait_for_function("!mounted() && still8>2")
    assert g("()=>[cam.x,cam.y,cam.z]")==origin

    k.press('/')
    p.fill('#query','长安古意')
    k.press("Enter")
    p.wait_for_function("topScene()?.entry?.progress===1")
    p.wait_for_timeout(360)
    def center(scene="topScene()"):
        return g("()=>{const a="+scene+".readArea;return [(a.left+a.right)/2,(a.top+a.bottom)/2]}")
    def settled():
        p.wait_for_function("topScene().offset===topScene().target")
    assert g("topScene().layout.cells.length===68 && topScene().layout.limit>0")
    # The vacuum between letters belongs to the roll too. No Enter or preliminary click.
    m.move(*center())
    m.wheel(0,120)
    p.wait_for_function("topScene().target>0")
    initial=g("topScene().target")
    m.wheel(0,22)
    p.wait_for_function("n=>topScene().target>n",arg=initial)
    m.wheel(0,-1200)
    p.wait_for_function("topScene().target===0")
    m.wheel(0,-120)
    p.wait_for_timeout(250)
    assert g("!deep.clean && topScene().target===0")
    m.wheel(0,5200)
    p.wait_for_function("topScene().offset===topScene().layout.limit")
    m.wheel(0,120)
    p.wait_for_timeout(300)
    assert g("topScene().spots.filter(s=>s.kind==='line').at(-1).a.n==='飞来飞去袭人裾' && !deep.clean")
    m.wheel(0,-700)
    p.wait_for_function("topScene().target<topScene().layout.limit")
    settled()
    focus=g("topScene().reference")
    m.move(28,400)
    # Leave the text but stay above surrounding map labels. Those must not open.
    m.wheel(0,-120)
    p.wait_for_function("deep.clean && deep.resting>.99")
    assert g("topScene().a.n==='长安古意' && topScene().pose.u>1.16")
    m.wheel(0,120)
    p.wait_for_function("!deep.clean && deep.resting<.01")
    assert g("topScene().reference")==focus
    k.press('v')
    p.wait_for_function("topScene().vertical===false")
    assert g("n=>topScene().spots.some(s=>s.kind==='line' && s.a.row===n)",focus)
    m.move(*center())
    y=g("topScene().target")
    m.wheel(0,-300)
    p.wait_for_function("y=>topScene().target<y",arg=y)
    settled()
    focus=g("topScene().reference")
    m.move(140,400)
    p.wait_for_timeout(210)
    k.down('Shift')
    for _ in range(6):
        m.wheel(0,-120)
        p.wait_for_timeout(205)
    k.up('Shift')
    p.wait_for_function("n=>topScene().spots.some(s=>s.kind==='line' && s.a.row===n)",arg=focus)
    k.press('v')
    p.wait_for_function("topScene().vertical===true")
    assert g("n=>topScene().spots.some(s=>s.kind==='line' && s.a.row===n)",focus)
    k.press('u')
    assert p.locator("#scaleDefault").inner_text()=='130%'
    p.click('[data-pane=type]')
    p.locator('#pairings button').nth(1).click()
    assert g("m0.preferences.headingFont==='kxi' && m0.preferences.verseFont==='huotype'")
    p.locator('#deskRoles button').nth(5).hover()
    m.wheel(0,120)
    p.wait_for_function("m0.preferences.verseFont==='chankai'")
    k.press('Escape')
    p.wait_for_function("topScene().layout.key.includes('chankai')")
    location=g("()=>[topScene().reference,topScene().target]")
    g("storeState()")
    p.reload()
    p.wait_for_function("birth>0 && topScene()?.vertical")
    assert g("()=>[topScene().reference,topScene().target]")==location
    k.press('u')
    assert p.locator("#scaleDefault").inner_text()=='130%'
    p.click('[data-pane=type]')
    assert p.locator('#deskRoles b').nth(5).inner_text()=='正楷'


def scroll_touch(p):
    g=p.evaluate
    p.keyboard.press('/')
    p.fill('#query','长安古意')
    p.keyboard.press("Enter")
    p.wait_for_function("topScene()?.entry?.progress===1 && topScene().layout?.limit>0")
    p.wait_for_timeout(360)
    p.keyboard.press("c")
    p.wait_for_function("deep.spread>.99 && deep.pair?.layout?.limit>0 && topScene()?.layout")
    def center(scene):
        return g("()=>{let a="+scene+".readArea;return [(a.left+a.right)/2,(a.top+a.bottom)/2]}")
    p.mouse.move(*center("deep.pair"))
    p.mouse.wheel(0,120)
    p.wait_for_function("deep.pair?.target>0")
    first=g("deep.pair.target")
    assert g("topScene().target===0")
    p.mouse.move(*center("topScene()"))
    p.mouse.wheel(0,120)
    p.wait_for_timeout(280)
    assert g("deep.pair?.target")==first
    p.mouse.move(*center("deep.pair"))
    p.mouse.wheel(0,-720)
    p.wait_for_function("deep.pair?.offset===0")
    p.keyboard.press('c')
    p.wait_for_function("deep.spread<.01 && deep.pair===null")
    p.keyboard.press('/')
    p.fill('#query','长安古意')
    p.keyboard.press("Enter")
    p.wait_for_function("topScene()?.a.n==='长安古意' && deep.open>.99 && topScene().ready && topScene().layout?.limit>0")
    where="()=>[dest.x,dest.y,dest.z]"
    original=g(where)
    session=p.context.new_cdp_session(p)
    def swipe(dx,dy):
        x,y=g("()=>{let a=topScene().readArea;return [(a.left+a.right)/2,(a.top+a.bottom)/2]}")
        def touch(kind,t):
            pts=[] if kind=='touchEnd' else [dict(x=x+t*dx,y=y+t*dy,id=0)]
            session.send("Input.dispatchTouchEvent",{"type":kind,"touchPoints":pts})
        touch('touchStart',0)
        for i in range(1,7):
            touch('touchMove',i/6)
        touch('touchEnd',1)
        p.wait_for_function("topScene().offset===topScene().target")
        return g("topScene().target")
    assert swipe(-68,0)==0
    moved=swipe(92,1)
    assert moved>80
    assert swipe(-67,1)<moved
    assert swipe(1,-106)>80
    p.keyboard.press('v')
    p.wait_for_function("topScene()?.vertical===false")
    current=g("topScene().target")
    reached=swipe(0,-102)
    assert reached>current and swipe(0,93)<reached
    assert g(where)==original
    assert g("topScene().a.n==='长安古意' && !deep.clean && !topScene().mask")
    session.detach()


def catalogue(p):
    p.keyboard.press('/')
    p.fill('#query', '李白')
    p.keyboard.press('Enter')
    def wait_for(name, count=0):
        p.wait_for_function("""([name,n])=>topScene()?.a.n===name && deep.open>.995 &&
          now-topScene().created>480 && topScene().spots.filter(v=>v.kind==='title').length===n""",
          arg=[name,count])
    def turns():
        return p.evaluate("""topScene().spots.filter(v=>v.kind==='turn')
            .map(v=>[v.x,v.y,v.w,v.h,v.a.n])""")
    wait_for('李白',28)
    p.mouse.click(*p.evaluate("""()=>{const s=topScene().spots.filter(v=>v.kind==='title')[8];
        return [s.x,s.y]}"""))
    wait_for('望天门山')
    left,right=turns()
    x,y,w,h,name=right
    assert name=='渡荆门送别' and left[-1]=='三五七言' and h>=48
    assert p.evaluate("!topScene().spots.some(v=>v.kind==='seal')")
    p.mouse.move(5,5)
    p.click('#pinWork')
    assert p.evaluate('marked.has(topScene().a.id)')
    p.click('#pinWork')
    assert p.evaluate('!marked.has(topScene().a.id)')
    p.mouse.move(48,30)
    p.wait_for_function('topScene().banks.every(b=>b<.02)')
    boat=x-w/2+65
    p.mouse.move(boat,y)
    p.wait_for_function('topScene().banks[1]>.9 && topScene().banks[0]<.02')
    p.mouse.move(boat,y)
    p.mouse.down()
    p.mouse.move(boat+10,y-6)
    p.mouse.up()
    wait_for('渡荆门送别')
    if p.evaluate("checks.tech==='WebGL2'"):
        assert abs(turns()[1][0]-x)<1 and abs(turns()[1][1]-y)<1, turns()
    p.mouse.dblclick(boat,y)
    wait_for('古朗月行')
    p.mouse.move(boat,y)
    p.mouse.down()
    p.mouse.move(boat,y+70)
    p.mouse.up()
    assert p.evaluate('topScene().a.n')=='古朗月行'
    p.mouse.click(*left[:2])
    wait_for('月下独酌·其一')
    p.keyboard.press('Escape')
    wait_for('李白',28)
    assert p.evaluate("topScene().bookmark.n==='月下独酌·其一'")
    p.set_viewport_size({'width':390,'height':844})
    wait_for('李白',14)
    p.keyboard.press(']')
    p.wait_for_function("topScene().spots.find(v=>v.kind==='title')?.a.n==='峨眉山月歌'")
    p.keyboard.press('Enter')
    wait_for('峨眉山月歌')
    p.keyboard.press('Escape')
    wait_for('李白',14)
    assert p.evaluate("topScene().shelf===14")
    p.set_viewport_size({'width':1600,'height':900})
    wait_for('李白',28)
    p.set_viewport_size({'width':390,'height':844})
    wait_for('李白',14)
    assert p.evaluate("topScene().spots.find(v=>v.kind==='title').a.n==='峨眉山月歌'")


def portrait_catalogue(p):
    # Portrait and landscape maps have separate coordinate systems and saves.
    p.keyboard.press('/')
    p.fill('#query','李白')
    p.keyboard.press('Enter')
    p.wait_for_function("topScene()?.a.n==='李白' && now-topScene().created>600")
    p.keyboard.press(']')
    second = "topScene()?.spots.find(v=>v.kind==='title')?.a.n==='峨眉山月歌'"
    p.wait_for_function(second)
    p.evaluate('storeState()')
    p.reload()
    p.wait_for_function(second)
    p.wait_for_function("document.getElementById('splash').hidden && now-birth>850")
    p.touchscreen.tap(*p.evaluate("""()=>{const s=topScene().spots.find(v=>v.kind==='title');
        return [s.x,s.y]}"""))
    p.wait_for_function("topScene()?.a.n==='峨眉山月歌' && now-topScene().created>550")
    p.tap('.north.west .moreInk')
    p.tap('#pinWork')
    assert p.evaluate("marked.has(topScene().a.id)")
    p.touchscreen.tap(*p.evaluate("""()=>{const s=topScene().spots.filter(v=>v.kind==='turn')[1];
        return [s.x,s.y]}"""))
    p.wait_for_function("topScene()?.a.n==='从军行·其二'")


def corners(p,touch):
    def point(selector):
        b=p.locator(selector).bounding_box()
        assert b,selector
        return (b["x"]+b["width"]/2,b["y"]+b["height"]/2)
    def check_bounds():
        assert p.evaluate("""()=>[...document.querySelectorAll('.corner button')].every(b=>{
          const r=b.getBoundingClientRect()
          return !r.width || (r.left>=-1 && r.right<=innerWidth+1 && r.top>=-1 && r.bottom<=innerHeight+1)
        })""")
    if touch:
        for w in (320,390,640,768):
            p.set_viewport_size(dict(width=w,height=780))
            for button in p.locator('.moreInk').all():
                button.tap()
                assert button.get_attribute('aria-expanded')=='true'
                assert p.locator('.notes:visible').count()==1
                check_bounds()
                button.tap()
                assert p.locator('.notes:visible').count()==0
        p.set_viewport_size(dict(width=390,height=844))
        p.tap('.north.east .moreInk')
        p.tap('#find')
        p.fill('#query','望天门山')
        p.keyboard.press('Enter')
        p.wait_for_function("topScene()?.a.n==='望天门山' && deep.open>.99")
        p.tap('.north.west .moreInk')
        check_bounds()
        p.tap('#read5')
        assert p.evaluate("deep.clean")
        p.tap('.north.west .moreInk')
        p.tap('#brand')
        assert p.evaluate('!deep.clean')
        p.tap('.north.east .moreInk')
        p.tap('#help')
        assert p.locator('#panel').is_visible()
        return
    assert p.locator('.notes:visible').count()==0
    def sleeping():
        p.wait_for_function('''[...document.querySelectorAll('.scene')].every(b=>{
          const r=b.getBoundingClientRect()
          const x=r.x+r.width/2,y=r.y+r.height/2
          const corner=Math.min(x,innerWidth-x)<32 && Math.min(y,innerHeight-y)<32
          const hit=document.elementFromPoint(x,y)
          return getComputedStyle(b).opacity==='0' && (corner?hit.classList.contains('moreInk'):hit.id==='front')
        })''')
    p.mouse.move(670,325)
    sleeping()
    for x,y in [(5,5),(1595,5),(5,895),(1595,895)]:
        p.mouse.move(x,y)
        assert p.locator('.notes:visible').count()==1
        check_bounds()
    p.mouse.move(600,350)
    p.wait_for_selector('.notes:visible',state='hidden')
    p.mouse.move(1595,5)
    p.click('#help')
    p.click('[data-layout=text]')
    p.locator('#cornerZone').press('Home')
    p.keyboard.press('Escape')
    p.mouse.move(23,23)
    assert p.locator('.notes:visible').count()==0
    p.mouse.move(5,5)
    assert p.locator('#probe svg').is_hidden() and p.locator('#probe span').is_visible()
    p.mouse.move(1595,5)
    p.click('#help')
    p.click('[data-layout=fixed]')
    p.locator('#cornerScale').press('End')
    p.keyboard.press('Escape')
    p.evaluate('storeState()')
    p.reload()
    p.wait_for_function("document.getElementById('splash').hidden && now-birth>850")
    assert p.evaluate("document.documentElement.dataset.corners==='fixed' && getComputedStyle(document.documentElement).getPropertyValue('--corner-size').trim()==='1'")
    p.mouse.move(600,350)
    p.focus('#brand')
    p.keyboard.press('Tab')
    assert p.evaluate("document.activeElement.id==='probe'")
    p.keyboard.press('Escape')
    assert p.locator('.notes:visible').count()==0
    p.click('#find')
    assert p.evaluate("document.activeElement.id==='query'")
    p.keyboard.press('Escape')
    phases=set()
    for i in range(8):
        phases.add(p.get_attribute('#phase','d'))
        p.click('#paper')
    assert len(phases)==8
    p.click('#pen')
    assert p.get_attribute('#pen','aria-pressed')=='true'
    p.mouse.move(505,389);p.mouse.down()
    p.mouse.move(580,397,steps=5);p.mouse.up()
    p.hover('#pen');p.click('#undo')
    assert p.evaluate("handwriting.length===0")
    p.click('#pen')
    x,y=point('#panorama')
    z=p.evaluate('dest.z')
    p.mouse.move(x,y);p.mouse.down()
    p.mouse.move(x,y-99,steps=7);p.mouse.up()
    assert abs(p.evaluate('dest.z')-2*z)<.02,p.evaluate('dest.z')
    p.mouse.move(x,y);p.mouse.down()
    p.mouse.move(x-99,y,steps=7);p.mouse.up()
    assert abs(p.evaluate('dest.z')-z)<.02,p.evaluate('dest.z')
    p.click('#panorama')
    assert p.evaluate('dest.z')<z
    p.click('#panorama')
    assert abs(p.evaluate('dest.z')-z)<.02
    p.click('#map')
    p.wait_for_function("document.querySelector('#map').getAttribute('aria-pressed')==='true'")
    old=p.evaluate('[dest.x,dest.y]')
    p.mouse.move(1440,730);p.mouse.down();p.mouse.move(1500,760,steps=3);p.mouse.up()
    assert p.evaluate('[dest.x,dest.y]')!=old
    p.click('#map')
    p.click('#probe')
    p.wait_for_function("topScene()?.a.l===1 && deep.open>.99")
    p.hover('#brand')
    p.click('#pair5')
    p.wait_for_function('deep.pair!=null')
    p.click('#pair5')
    p.click('#read5')
    assert p.evaluate("deep.clean")
    p.click('#brand')
    assert p.evaluate("!deep.clean")
    p.hover('#brand');p.click('#saved')
    assert p.locator('#panel').is_visible()
    p.keyboard.press('Escape')
    p.keyboard.press('h')
    assert p.locator('.scene:visible').count()==0
    p.keyboard.press('h')
    assert p.locator('.scene:visible').count()==8


def colors(p):
    g=p.evaluate
    order=['indigo','dusk','xuan','ink','celadon','dunhuang','qinglv','lacquer']
    p.keyboard.press('/')
    p.fill('#query','念奴娇·赤壁怀古')
    p.keyboard.press('Enter')
    p.wait_for_function("deep.open>.98")
    for name in order[1:]+order[:1]:
        p.keyboard.press('i')
        assert g("T.id") == name
        assert g("document.querySelector('#paper span').textContent===T.name")
    p.keyboard.press('Shift+i')
    assert g("T.id==='lacquer'")
    p.wait_for_function("prints.get(topScene().a.id)?.generation===pressSeq")
    p.mouse.move(p.viewport_size['width']-5,5)
    p.click('#help')
    assert p.locator('[data-theme-id]').count()==8
    p.click('[data-theme-id=celadon]')
    p.keyboard.press('Escape')
    p.wait_for_function("T.id==='celadon' && prints.get(topScene().a.id)?.generation===pressSeq")
    assert not g("pressFailed")
    g("storeState()")
    p.reload()
    p.wait_for_function("birth>0 && T.id==='celadon' && deep.open>.98")
    assert g("topScene().a.n==='念奴娇·赤壁怀古'")

def run(source,profile):
    import tempfile,shutil
    from playwright.sync_api import sync_playwright
    from contextlib import ExitStack
    options = dict(headless=True, chromium_sandbox=True,
                   ignore_default_args=['--enable-unsafe-swiftshader'],
                   args=['--enable-gpu', '--disable-extensions', '--mute-audio'])
    with sync_playwright() as pw, tempfile.TemporaryDirectory() as d, ExitStack() as stack:
        # The default run needs only one browser. A fresh context isolates each case.
        browser = None if profile else stack.enter_context(pw.chromium.launch(**options))
        for case in ['corners','taps','desktop','touch','resume','colors','reading','opening','scrollTouch','catalogue','portrait','capacity','software']:
            touch=case in ('touch','portrait','taps','scrollTouch')
            device = dict(viewport={'width': 390 if touch else 1600, 'height': 844 if touch else 900},
                          has_touch=touch)
            if profile:
                # Explicit --profile keeps the caller's dedicated test data between cases.
                b = pw.chromium.launch_persistent_context(profile, **options, **device)
            else:
                b = browser.new_context(**device)
            try:
                p=b.new_page()
                p.set_default_timeout(8500)
                errors=[]
                p.on('pageerror',lambda e:(print(e,flush=True),errors.append(str(e))))
                if case=='capacity':
                    p.add_init_script('('+CAP+')(2048)')
                if case=='software':
                    p.add_init_script("""{const c=HTMLCanvasElement.prototype,get=c.getContext;
                        c.getContext=function(t,...args){return t==='webgl2'?null:get.call(this,t,...args)}}""")
                if case=='resume':
                    p.add_init_script("""window.oldKey='yun.qingyang.1.'+location.pathname;
                      window.oldValue=JSON.stringify({marks:['poem/6129'],lines:[['poem/6129','poem/6129/0']]});
                      localStorage.setItem(oldKey,oldValue);
                      localStorage.setItem(oldKey+'.landscape',JSON.stringify({notes:[{z:1,points:[[4,8],[9,13]]}]}))""")
                dest=Path(d)/(case+'.html')
                shutil.copyfile(source,dest)
                p.goto(dest.as_uri())
                p.wait_for_function("typeof birth!=='undefined' && birth>0 && live.length>0")
                p.wait_for_function("document.getElementById('splash').hidden && now-birth>850")
                if case in ('corners','taps'):
                    corners(p,touch)
                elif case in ('desktop','touch'):
                    zoom_check(p,touch)
                    exercise(p)
                elif case=='opening':
                    opening_and_reflow(p)
                elif case=='scrollTouch':
                    scroll_touch(p)
                elif case=='reading':
                    verse_reading(p)
                elif case=='portrait':
                    portrait_catalogue(p)
                elif case=='catalogue':
                    catalogue(p)
                elif case=='colors':
                    colors(p)
                elif case=='resume':
                    check_lifecycle(p)
                else:
                    assert p.evaluate("checks.tech==='Canvas 2D' && scene===document.querySelector('#scene')")
                    p.keyboard.press('i')
                    assert p.evaluate("T.id==='dusk'")
                    p.keyboard.press('/')
                    p.fill('#query','静夜思')
                    p.keyboard.press('Enter')
                    p.wait_for_function("topScene()?.a.n==='静夜思' && deep.open>.98")
                assert not errors,errors
                print(case,'OK',p.evaluate('checks.tech'),flush=True)
            finally:b.close()

if __name__=="__main__":
    import argparse
    cli=argparse.ArgumentParser()
    cli.add_argument('--profile')
    cli.add_argument('source',type=Path)
    opt=cli.parse_args()
    run(opt.source,opt.profile)
