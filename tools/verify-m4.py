"""Proof the eight blocks against the real Chromium reader and its worker."""
import json
import os
import runpy
import subprocess
import sys
from pathlib import Path

from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / 'proof/m4'
M3 = runpy.run_path(str(ROOT / 'tools/verify-m3.py'))
SHOTS = [
    ('01-jingyesi-light', '静夜思', '李白', 'xuan', 'moon-boat'),
    ('02-jingyesi-dark', '静夜思', '李白', 'indigo', 'moon-boat'),
    ('03-denggao-light', '登高', '杜甫', 'xuan', 'high-tower'),
    ('04-denggao-dark', '登高', '杜甫', 'indigo', 'high-tower'),
    ('05-shuidiaogetou-dark', '水调歌头·黄州快哉亭赠张偓佺', '苏轼', 'indigo', 'high-tower'),
    ('06-nuguanzi-light', '女冠子·蕙花香也', '蒋捷', 'xuan', 'garden-pavilion'),
    ('07-changanguyi-light', '长安古意', '卢照邻', 'xuan', 'scroll-folio'),
    ('08-zhuliguan-sprig-light', '竹里馆', '王维', 'xuan', 'shizhuzhai-sprig'),
]
EXTRA = [('gate', '送友人', '李白', 'xuan', 'city-gate'),
         ('snow', '江雪', '柳宗元', 'indigo', 'snow-crag'),
         ('cottage', '山居秋暝', '王维', 'xuan', 'cottage-hill')]


def main():
    OUT.mkdir(exist_ok=True, parents=True)
    tmp = ROOT / '.artifacts'
    tmp.mkdir(exist_ok=True)
    os.environ.update(TMP=str(tmp), TEMP=str(tmp), TMPDIR=str(tmp))
    subprocess.run([sys.executable, 'build.py', '--test', '-o', 'dist/diagnostic.html'], cwd=ROOT, check=True)
    errors, records = [], {}
    with sync_playwright() as pw:
        browser = pw.chromium.launch(chromium_sandbox=True, headless=True,
            ignore_default_args=['--enable-unsafe-swiftshader'],
            args=['--enable-gpu', '--mute-audio', '--disable-extensions'])
        print('Chromium', browser.version, flush=True)

        def page(mobile=False):
            p = browser.new_page(viewport=M3['MOBILE' if mobile else 'DESKTOP'], device_scale_factor=2 if mobile else 1)
            p.on('pageerror', lambda e: errors.append(e.stack or str(e)))
            p.on('console', lambda m: errors.append(m.text) if m.type == 'error' else None)
            p.goto((ROOT / 'dist/diagnostic.html').as_uri())
            p.locator('#splash').wait_for(state='hidden')
            p.wait_for_function('window.checks?.tech && now-birth > 1300')
            assert p.evaluate('checks.tech') == 'WebGL2'
            assert p.evaluate('[2,1,0].map(level=>N.filter(a=>a.l===level).length)') == [181,1189,11042]
            assert p.evaluate('[m0.preferences.poetFont,m0.preferences.mapTitleFont,m0.preferences.mapLineFont]') == ['brush','noto','kai']
            p.mouse.move(0, 410)
            return p

        def photo(p, name, clip=None, extra=False):
            folder = (tmp / 'm4-extra') if extra else OUT
            folder.mkdir(exist_ok=True)
            p.screenshot(path=folder / (name+'.jpg'), quality=100, scale='device', clip=clip)
            print(name, records.get(name, ''), flush=True)

        def proof(p, shot, mobile=False, extra=False):
            name, title, author, theme, expected = shot
            M3['select_theme'](p,theme)
            M3['visit'](p,title,author)
            M3['set_vertical'](p, name!='01-jingyesi-light')
            M3['wait_settled'](p)
            p.wait_for_function('prints.get(topScene().a.id)?.placement')
            r = p.evaluate("""() => {
                const f=topScene(), b=f.pose, s=prints.get(f.a.id), l=f.layout;
                const {x,y,k}=s.placement;
                const box=[b.x+x*b.u,b.y+y*b.u,b.x+(x+k*s.w)*b.u,b.y+(y+k*s.h)*b.u];
                const a=f.readArea;
                const active=live.filter(o=>o.alpha>.002);
                const crosses=([x0,y0,x1,y1])=>active.filter(o =>
                    o.px+o.sw*.5>x0 && o.px-o.sw*.5<x1 && o.py+o.sh*.5>y0 && o.py-o.sh*.5<y1).length;
                const overlap=crosses(deep.box.reserve)+crosses(deep.box.plate);
                return {overlap, edgeWords:active.length,motif:s.motif, sprig:s.sprig, box:box.map(Math.round),limit:l.limit,
                    columns:new Set(l.runs?.filter(c=>c.x>=l.left && c.x<=l.right).map(c=>c.row)).size,
                    read:[a.left,a.top,a.right,a.bottom].map(Math.round), lamp:s.lampPos, worker:!pressFailed,
                    viewport:[innerWidth,innerHeight,devicePixelRatio], overflow:document.documentElement.scrollWidth>innerWidth};
            }""")
            records[name]=r
            assert r['overlap']==0 and r['edgeWords']>0, r
            assert r['worker'] and not r['overflow'] and r['motif']==expected, (title,r)
            assert r['viewport'] == ([390,844,2] if mobile else [1536,864,1])
            for key in ('read','box'):
                left,top,right,bottom=r[key]
                assert 0<=left<right<=r['viewport'][0] and 0<=top<bottom<=r['viewport'][1], (title,key,r)
            if name.startswith('05-'):
                assert p.evaluate('topScene().layout.heads.find(h=>h.sub).face')=='kai' and r['lamp']
            if name.startswith('07-'):
                assert r['limit']>0 and 18<=r['columns']<=20, r
            if title=='竹里馆':
                assert r['sprig']=='bamboo'
            photo(p,name,extra=extra)
            if name.startswith('01-') and '--extended' in sys.argv:
                tx,ty,h=p.evaluate('''() => {
                    const s=topScene().spots.filter(s=>s.kind==='turn')[1];
                    return [s.x-s.w/2+47,s.y,s.h/topScene().pose.u];
                }''')
                assert abs(h-52)<.01
                p.mouse.move(tx,ty)
                p.wait_for_function('topScene().banks[1]>.96')
                photo(p,'hover-next',extra=True)
                p.mouse.move(0,410)
                p.wait_for_function('topScene().banks[1]<.02')
            if name.startswith('03-'):
                # One contiguous native-pixel crop includes the colophon and the tower.
                photo(p,'detail-woodcut-light',dict(x=91,y=202,width=1198,height=494))
            if name.startswith('05-'):
                left,top,right,bottom=r['box']
                photo(p,'detail-gold-dark',dict(x=left,y=top,width=right-left,height=bottom-top))
            M3['exit_work'](p)

        try:
            p=page()
            M3['select_theme'](p,'xuan')
            p.keyboard.press('g')
            p.wait_for_function('Math.abs(cam.z-minimumZoom)<.002')
            M3['wait_settled'](p,False)
            photo(p,'09-far-yunjian')
            p.keyboard.press('g')
            p.wait_for_function('Math.abs(cam.z-1)<.01')
            for shot in SHOTS:
                proof(p,shot)
            if '--extended' in sys.argv:
                for shot in EXTRA:
                    proof(p,shot,extra=True)
                proof(p,('dusk-garden',*SHOTS[5][1:3],'dusk','garden-pavilion'),extra=True)
                proof(p,('ink-gate','送友人','李白','ink','city-gate'),extra=True)
                M3['select_theme'](p,'indigo')
                p.keyboard.press('F8')
                p.wait_for_function("topScene()?.a.n==='问刘十九' && !!m0.letter.target",timeout=90000)
                p.wait_for_function("!m0.letter.landing && topScene()?.entry?.progress===1")
                assert p.evaluate('''() => {
                    const f=topScene(), s=prints.get(f.a.id), lamp=s.lampPos, m=s.placement;
                    const x=f.pose.x+f.pose.u*(m.x+m.k*lamp.x), y=f.pose.y+f.pose.u*(m.y+m.k*lamp.y);
                    return Math.hypot(m0.letter.target.x-x, m0.letter.target.y-y)<1;
                }''')
                print('F8 landing OK',flush=True)
            p.close()
            m=page(True)
            proof(m, ('10-mobile-jingyesi',*SHOTS[0][1:]),True)
            if '--extended' in sys.argv:
                proof(m, ('mobile-tower',*SHOTS[2][1:]),True,True)
                proof(m, ('mobile-bamboo',*SHOTS[7][1:]),True,True)
                proof(m, ('mobile-chibi','念奴娇·赤壁怀古','苏轼','indigo','scroll-folio'),True,True)
            m.close()
        finally:
            browser.close()
            if errors:
                print(errors, file=sys.stderr)
        assert not errors, errors
        assert len(list(OUT.glob('*.jpg')))==12
        (OUT/'checks.json').write_text(json.dumps(records,ensure_ascii=False,indent=2),encoding='utf-8')
        print('12 captures, console.error=0 pageerror=0')


if __name__ == '__main__':
    main()
