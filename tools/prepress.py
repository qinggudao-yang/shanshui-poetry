"""Optional regeneration of the Noto Serif SC glyph coverage atlas."""
import base64
import gzip
import hashlib
import json
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0,str(ROOT))
from build import build, read, atlas_key


def generate(page, font_path):
    from fontTools.ttLib import TTFont
    binary = Path(font_path).read_bytes()
    font = TTFont(font_path)
    if font["name"].getDebugName(1)!="Noto Serif SC" or "Open Font License" not in (font["name"].getDebugName(13) or ""):
        raise ValueError("Expected the OFL version of Noto Serif SC")
    chars = set()
    for group in json.loads(read(ROOT/"data/books.json")):
        for name,poems,era in group:
            chars.update(name)
            for title,ls,*_ in poems:
                chars.update(title+"".join(ls))
    if set(map(ord,chars))-font.getBestCmap().keys():
        raise ValueError("Noto Serif SC lacks characters required by the corpus")
    # Load only the supplied font and force the canvas rasterization path.
    html = build(atlas=b"").decode("utf8")
    html = html.replace("const SONG='","const SONG='ShanshuiType,",1)
    html = html.replace("init().catch(e=>{","window.bakeReady=true;\nPromise.resolve().catch(e=>{",1)
    page.set_content(html)
    assert page.evaluate("window.bakeReady")
    result=page.evaluate("""async encoded=>{
      const font = await new FontFace('ShanshuiType',
        Uint8Array.from(atob(encoded),c=>c.charCodeAt(0)),{weight:'100 900'}).load();
      document.fonts.add(font);size();addVerseRegions();
      const cv=await typeset();
      if(cv.width!==6144)throw Error('Expected a WebGL 2 browser with 8192px textures');
      const rgba=cv.getContext('2d').getImageData(0,0,cv.width,cv.height).data;
      const mask=new Uint8Array(rgba.length/4);
      for(let i=0;i<mask.length;i++)mask[i]=rgba[i*4+3];
      const blob=await new Response(new Blob([mask]).stream()
        .pipeThrough(new CompressionStream('gzip'))).blob();
      const rd=new FileReader();
      const done=new Promise((resolve,reject)=>{rd.onload=resolve;rd.onerror=reject});
      rd.readAsDataURL(blob);await done;
      return [rd.result.split(',')[1],checks.glyphs,cv.width,cv.height];
    }""",base64.b64encode(binary).decode("ascii"))
    data=base64.b64decode(result[0])
    assert len(gzip.decompress(data))==result[2]*result[3]
    meta={"name":"Noto Serif SC","font_version":font["name"].getDebugName(5),
          "font_sha256":hashlib.sha256(binary).hexdigest(),
          "source":atlas_key(ROOT/"data"),"glyphs":result[1],"width":result[2],"height":result[3],
          "sha256":hashlib.sha256(data).hexdigest()}
    (ROOT/"data/atlas.gz").write_bytes(data)
    (ROOT/"data/atlas.json").write_text(json.dumps(meta,indent=2)+"\n",encoding="utf8")
    print(meta)


if __name__=="__main__":
    from playwright.sync_api import sync_playwright
    with sync_playwright() as pw:
        browser=pw.chromium.launch(channel="chrome",headless=True)
        generate(browser.new_page(),sys.argv[1])
        browser.close()
