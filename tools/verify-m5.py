"""Verify M5 performance invariants, falling-snow winter theme, and all eight museum palettes."""
import json
import os
import runpy
import subprocess
import sys
from pathlib import Path

from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / 'proof/m5'
M3 = runpy.run_path(str(ROOT / 'tools/verify-m3.py'))

THEMES = [
    ('1', 'indigo', '星汉', False),
    ('2', 'dusk', '飞雪', True),
    ('3', 'xuan', '云笺', True),
    ('4', 'ink', '玄墨', False),
    ('5', 'celadon', '天青', True),
    ('6', 'dunhuang', '敦煌', True),
    ('7', 'qinglv', '青绿', False),
    ('8', 'lacquer', '泥金', False),
]

HOOK_GL_JS = """() => {
  if (window.__m5Stats) return;
  const stats = { drawCalls: 0, subDataBytes: 0, active: false };
  window.__m5Stats = stats;
  const gl = scene.getContext('webgl2');
  if (!gl) return;
  for (const fn of ['drawArrays', 'drawElements', 'drawArraysInstanced', 'drawElementsInstanced']) {
    if (typeof gl[fn] === 'function') {
      const orig = gl[fn].bind(gl);
      gl[fn] = (...args) => { if (stats.active) stats.drawCalls++; return orig(...args); };
    }
  }
  if (typeof gl.bufferSubData === 'function') {
    const origSub = gl.bufferSubData.bind(gl);
    gl.bufferSubData = (target, offset, data, ...rest) => {
      if (stats.active && data && data.byteLength) {
        const elem = data.BYTES_PER_ELEMENT || 1;
        const len = (rest.length >= 2 && rest[1] > 0) ? rest[1] * elem
                  : (rest.length === 1 && rest[0] > 0 && data.length) ? (data.length - rest[0]) * elem
                  : data.byteLength;
        stats.subDataBytes += Math.max(0, len);
      }
      return origSub(target, offset, data, ...rest);
    };
  }
}"""


def sample_perf(page, frames=45):
    return page.evaluate(f"""() => new Promise(resolve => {{
      const s = window.__m5Stats;
      s.drawCalls = 0; s.subDataBytes = 0; s.active = true;
      let n = 0;
      const t0 = performance.now();
      function step() {{
        n++;
        if (n >= {frames}) {{
          s.active = false;
          const dt = performance.now() - t0;
          resolve({{
            frames: n,
            fps: +(n * 1000 / Math.max(1, dt)).toFixed(1),
            drawCallsPerFrame: +(s.drawCalls / n).toFixed(2),
            subDataKBPerFrame: +(s.subDataBytes / 1024 / n).toFixed(2),
            vectorCount: typeof live !== 'undefined' ? live.filter(o => o.vector && o.alpha > 0.002).length : -1,
          }});
          return;
        }}
        requestAnimationFrame(step);
      }}
      requestAnimationFrame(step);
    }})""")


def main():
    OUT.mkdir(parents=True, exist_ok=True)
    tmp = ROOT / '.artifacts'
    tmp.mkdir(exist_ok=True)
    os.environ.update(TMP=str(tmp), TEMP=str(tmp), TMPDIR=str(tmp))
    subprocess.run([sys.executable, 'build.py', '--test', '-o', 'dist/diagnostic.html'], cwd=ROOT, check=True)
    errors = []
    report = {'themes': {}, 'perf': {}, 'snowCenterpiece': {}}

    with sync_playwright() as pw:
        browser = pw.chromium.launch(chromium_sandbox=True, headless=True,
            ignore_default_args=['--enable-unsafe-swiftshader'],
            args=['--enable-gpu', '--mute-audio', '--disable-extensions'])
        p = browser.new_page(viewport=M3['DESKTOP'], device_scale_factor=1)
        p.on('pageerror', lambda e: errors.append(e.stack or str(e)))
        p.on('console', lambda m: errors.append(m.text) if m.type == 'error' else None)

        p.goto((ROOT / 'dist/diagnostic.html').as_uri())
        p.locator('#splash').wait_for(state='hidden')
        p.wait_for_function('window.checks?.tech && now-birth > 1300')
        p.evaluate(HOOK_GL_JS)

        assert p.evaluate('checks.tech') == 'WebGL2'
        assert p.evaluate('[2,1,0].map(level=>N.filter(a=>a.l===level).length)') == [181, 1189, 11042]
        assert p.evaluate('[m0.preferences.poetFont,m0.preferences.mapTitleFont,m0.preferences.mapLineFont]') == ['brush', 'noto', 'kai']
        p.mouse.move(0, 410)

        # Capture all 8 themes at full map zoom + check perf invariants on indigo & dusk (飞雪)
        p.keyboard.press('g')
        p.wait_for_function('Math.abs(cam.z-minimumZoom)<.002')
        for idx, tid, expected_name, expected_light in THEMES:
            M3['select_theme'](p, tid)
            M3['wait_settled'](p, False)
            p.wait_for_timeout(160)
            meta = p.evaluate('({id: T.id, name: T.name, sub: T.sub, light: !!T.light})')
            assert meta['id'] == tid and meta['name'] == expected_name and meta['light'] == expected_light, meta
            if tid in ('indigo', 'dusk'):
                perf = sample_perf(p, 45)
                assert perf['drawCallsPerFrame'] <= 12, (tid, perf)
                assert perf['subDataKBPerFrame'] <= 25, (tid, perf)
                assert perf['vectorCount'] == 0, (tid, perf)
                report['perf'][f'far_{tid}'] = perf
            p.screenshot(path=OUT / f'far-{idx}-{tid}.jpg', quality=95)
            report['themes'][tid] = meta
            print(f'far-{idx}-{tid} ({meta["name"]} · {meta["sub"]}) OK', flush=True)

        p.keyboard.press('g')
        p.wait_for_function('Math.abs(cam.z-1)<.01')

        # Capture all 8 themes on 《登高》
        M3['visit'](p, '登高', '杜甫')
        M3['set_vertical'](p, True)
        for idx, tid, expected_name, _ in THEMES:
            M3['select_theme'](p, tid)
            M3['wait_settled'](p)
            p.wait_for_function('prints.get(topScene().a.id)?.placement')
            p.wait_for_timeout(180)
            if tid == 'dusk':
                perf = sample_perf(p, 45)
                assert perf['drawCallsPerFrame'] <= 12, ('poem_dusk', perf)
                assert perf['subDataKBPerFrame'] <= 25, ('poem_dusk', perf)
                report['perf']['poem_dusk'] = perf
            p.screenshot(path=OUT / f'poem-{idx}-{tid}.jpg', quality=95)
            print(f'poem-{idx}-{tid} ({expected_name}) OK', flush=True)
        M3['exit_work'](p)

        # Dedicated centerpiece: 柳宗元《江雪》in 飞雪 theme ("落了片白茫茫大地真干净")
        M3['select_theme'](p, 'dusk')
        M3['visit'](p, '江雪', '柳宗元')
        M3['set_vertical'](p, True)
        M3['wait_settled'](p)
        p.wait_for_function('prints.get(topScene().a.id)?.placement')
        p.wait_for_timeout(200)
        info = p.evaluate("""() => {
          const f = topScene(), s = prints.get(f.a.id);
          const active = live.filter(o => o.alpha > .002);
          const crosses = ([x0,y0,x1,y1]) => active.filter(o =>
            o.px+o.sw*.5>x0 && o.px-o.sw*.5<x1 && o.py+o.sh*.5>y0 && o.py-o.sh*.5<y1).length;
          return {
            title: f.a.n, motif: s.motif, theme: T.name, sub: T.sub,
            overlap: crosses(deep.box.reserve) + crosses(deep.box.plate),
          };
        }""")
        assert info['motif'] == 'snow-crag' and info['overlap'] == 0, info
        report['snowCenterpiece'] = info
        p.screenshot(path=OUT / 'poem-snow-jiangxue.jpg', quality=96)
        print('poem-snow-jiangxue OK', info, flush=True)

        p.close()
        browser.close()

    assert not errors, errors
    (OUT / 'checks.json').write_text(json.dumps(report, ensure_ascii=False, indent=2), encoding='utf-8')
    print(f'M5 verify PASS: 17 plates saved to {OUT}, console.error=0 pageerror=0')


if __name__ == '__main__':
    main()
