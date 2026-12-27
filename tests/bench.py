"""Compare two ordinary standalone builds with the same viewport, input and browser."""
import json, statistics, shutil, argparse, tempfile
from pathlib import Path
from playwright.sync_api import sync_playwright

SAMPLER="""
const raf=requestAnimationFrame;
window.frameCosts=[];
window.requestAnimationFrame=fn=>raf(t=>{
  const a=performance.now();fn(t);
  frameCosts.push(performance.now()-a)
});
window.drive=()=>new Promise(resolve=>{
 let previous,maximum=0,minimum=10000;const dt=[],cpu=[],canvas=document.querySelector('#front');
 function tick(t){
   const i=cpu.length;
   if(previous)dt.push(t-previous);
   previous=t;
   cpu.push(frameCosts.at(-1));
   const z=parseInt(document.getElementById('home').textContent);
   maximum=Math.max(z,maximum); minimum=Math.min(z,minimum);
   const j=i%88;
   canvas.dispatchEvent(new WheelEvent('wheel',{clientX:700,clientY:380,
     deltaY:(j<10 || j>=54) ? 95:-95,bubbles:true,cancelable:true}));
   if(i<175)raf(tick);else resolve({dt:dt.slice(16),cpu:cpu.slice(16),maximum,minimum})
 }
 raf(tick);
})
"""
def pct(seq,q):
    return round(sorted(seq)[int((len(seq)-1)*q)],3)
def summary(samples):
    return {metric:[pct([d for x in samples for d in x[metric]],q) for q in [.5,.95,.99]] for metric in ('dt','cpu')}
def run(a):
    a.output.mkdir(exist_ok=True,parents=True)
    results={'v1':[],'v2':[]}
    with sync_playwright() as pw,tempfile.TemporaryDirectory() as td:
        b=pw.chromium.launch_persistent_context(a.profile or '',chromium_sandbox=True,headless=True,viewport={'width':1600,'height':900},
            ignore_default_args=['--enable-unsafe-swiftshader'],
            args=['--enable-gpu', '--no-first-run','--disable-extensions','--mute-audio'])
        try:
            for i in range(a.rounds):
                for name in (['v1','v2'] if i%2==0 else ['v2','v1']):
                    f=Path(td)/(name+str(i)+'.html')
                    shutil.copyfile(getattr(a,name),f)
                    p=b.new_page()
                    errors=[]
                    p.on('pageerror',lambda e:errors.append(str(e)))
                    p.add_init_script(SAMPLER)
                    p.goto(f.as_uri())
                    p.wait_for_selector('#splash',state='hidden',timeout=6000)
                    p.wait_for_timeout(370)
                    s=p.evaluate('drive()')
                    assert not errors and s['maximum']>700 and s['minimum']<60,(errors,s['minimum'],s['maximum'])
                    results[name].append(s)
                    print(name,i,s['minimum'],s['maximum'],summary([s]),flush=True)
                    p.close()
        finally:b.close()
    result={k:summary(v) for k,v in results.items()}
    print(result)
    (a.output/'bench.json').write_text(json.dumps(dict(summary=result,samples=results),indent=2))
if __name__=="__main__":
    parser=argparse.ArgumentParser()
    for arg in ['v1','v2','output']:parser.add_argument(arg,type=Path)
    parser.add_argument('--profile')
    parser.add_argument('--rounds',type=int,default=4)
    run(parser.parse_args())
