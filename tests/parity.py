"""Compare deterministic frames against a local, unmodified build of v1."""
from pathlib import Path
import argparse,json,tempfile,shutil
from playwright.sync_api import sync_playwright
from PIL import Image, ImageChops, ImageStat

FREEZE = """
let fixedTime=1000, pending=[];
performance.now=()=>fixedTime;
window.requestAnimationFrame=fn=>pending.push(fn);
window.step=(count=1,dt=50)=>{
  while(count--){
    fixedTime+=dt;
    const jobs=pending;pending=[];
    for(const job of jobs)job(fixedTime)
  }
};
const get=HTMLCanvasElement.prototype.getContext;
HTMLCanvasElement.prototype.getContext=function(kind,options){
 return get.call(this,kind,kind==='webgl2'?{...options,preserveDrawingBuffer:true}:options)
};
"""
def snap(browser,path,width,height,folder,label):
    p=browser.new_page()
    p.set_viewport_size({'width':width,'height':height})
    p.set_default_timeout(5500)
    p.add_init_script(FREEZE)
    errors=[]
    p.on('pageerror',lambda e:errors.append(str(e)))
    try:
        p.goto(path.as_uri())
        p.wait_for_function("typeof birth!=='undefined' && birth>0",polling=50)
        p.add_style_tag(content='*{transition:none!important; animation:none!important}#splash{display:none!important}')
        g=p.evaluate
        cursor=p.mouse
        g("step(20)")
        def take(key):
            filename=folder/f'{width}-{key}-{label}.png'
            p.screenshot(path=filename)
        take('map')
        if width>600:
            cursor.move(*g("()=>{const a=byName('李白');return [a.px,a.py]}"))
            g('step(10)');take('hover')
            cursor.move(450,350)
            g('zoomAt(450,350,4);step(14)');take('zoom')
            g('zoomAt(450,350,.065);step(16)');take('far')
            p.keyboard.press('Home')
            g('step(13)')
        p.keyboard.press('i')
        cursor.move(35,33)
        p.keyboard.press('/')
        p.fill('#query','念奴娇·赤壁怀古')
        p.keyboard.press('Enter')
        g('step(1)')
        p.wait_for_function('prints.size>0',polling=50)
        g('step(28)');take('poem')
        assert not errors,errors
        print(label,width,g('({z:cam.z,tech:checks.tech,pressFailed,visible:live.length})'),flush=True)
    finally:p.close()
def compare(folder):
    stats={}
    for a in sorted(folder.glob('*-ref.png')):
        stem=a.name[:-8]
        pair=folder/(stem+'-dev.png')
        if not pair.exists():continue
        d=ImageChops.difference(Image.open(a).convert('RGB'),Image.open(pair).convert('RGB'))
        av=round(sum(ImageStat.Stat(d).mean)/3,5)
        stats[stem]=dict(mean=av,exact=d.getbbox() is None)
    (folder/'pixels.json').write_text(json.dumps(stats,indent=2))
    print(stats)
    assert len(stats)==7 and max(r['mean'] for r in stats.values())<0.4
if __name__=='__main__':
    cli=argparse.ArgumentParser()
    cli.add_argument('baseline',type=Path)
    cli.add_argument('development',type=Path)
    cli.add_argument('output',type=Path)
    cli.add_argument('--profile')
    a=cli.parse_args()
    folder=a.output.resolve()
    folder.mkdir(exist_ok=True,parents=True)
    with sync_playwright() as pw,tempfile.TemporaryDirectory() as td:
        b=pw.chromium.launch_persistent_context(a.profile or '',chromium_sandbox=True,headless=True,
            ignore_default_args=['--enable-unsafe-swiftshader'],
            args=['--enable-gpu', '--no-first-run','--disable-extensions','--mute-audio'])
        try:
            for w,h in [(1600,900),(390,844)]:
                for index,(label,path) in enumerate([('ref',a.baseline),('dev',a.development)]):
                    f=Path(td)/f'frame{index}-{w}.html'
                    shutil.copyfile(path,f)
                    snap(b,f,w,h,folder,label)
        finally:b.close()
    compare(folder)
