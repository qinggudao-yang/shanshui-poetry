import { required } from '../shared/required.js';
import { options as contextOptions, atlasFits, decodeAlpha } from '../engine/renderer.ts';
import { patchTexture } from './patch.js';
import { max } from '../shared/math.js';

/** @param {DisplayState} display */
export function atlasContext(display) {
  const gl = /** @type {GL|null} */ (display.scene.getContext('webgl2', contextOptions));
  const { width, height } = required(display.atlas, 'glyph atlas');
  return gl && atlasFits(width, height, gl.getParameter(gl.MAX_TEXTURE_SIZE)) ? gl : null;
}

/** @param {Atlas} atlas */
export function softwareAtlas(atlas) {
  return atlas.mask ? decodeAlpha(atlas.mask, atlas.width, atlas.height) : atlas;
}

/** @param {AtlasConfig} options */
export async function typesetAtlas({ display, nodes, face, encoded, checks }) {
  const gl = /** @type {GL|null} */ (display.scene.getContext('webgl2', contextOptions));
  const maxTex = gl?.getParameter(gl.MAX_TEXTURE_SIZE) || 4096;
  let mask;
  if (encoded && maxTex >= 8192 && typeof DecompressionStream !== 'undefined') {
    try {
      let data;
      if (Uint8Array.fromBase64) data = Uint8Array.fromBase64(encoded);
      else {
        const raw = atob(encoded);
        data = new Uint8Array(raw.length);
        for (let i = 0; i < data.length; i++) data[i] = raw.charCodeAt(i);
      }
      mask = new Response(new Blob([data]).stream().pipeThrough(new DecompressionStream('gzip')))
        .arrayBuffer()
        .catch(() => null);
    } catch {}
  }
  const cv = document.createElement('canvas');
  cv.width = maxTex >= 8192 ? 6144 : 4096;
  let x = 4,
    y = 4,
    lineH = 0;
  /** @type {Map<string,AtlasGlyph>} */
  const table = new Map();
  // Rasterize each glyph once per weight.
  for (let tier of [2, 1, 0])
    for (let a of nodes)
      if (a.tier === tier) {
        const f =
            maxTex < 6144
              ? tier === 2
                ? 82
                : tier === 1
                  ? 34
                  : 29
              : tier === 2
                ? 98
                : tier === 1
                  ? 42
                  : 35,
          pad = Math.ceil(f * 0.132),
          cell = f + 2 * pad;
        a.box = [
          0,
          0,
          0,
          0,
          tier === 2
            ? max(88, Math.floor(a.size * 1.82))
            : tier === 1
              ? max(42, a.size * 2.15)
              : max(34, a.size * 2.75),
        ];
        a.gly = [];
        for (const letter of a.n) {
          let key = (tier === 2 ? 'b' : tier === 1 ? 's' : 't') + letter;
          let g = table.get(key);
          if (!g) {
            if (x + cell + 3 > cv.width) {
              x = 3;
              y += lineH + 4;
              lineH = 0;
            }
            g = { x, y, letter, tier, cell, sz: f, ratio: cell / f };
            table.set(key, g);
            x += cell + 3;
            lineH = max(cell, lineH);
          }
          a.gly.push(g);
        }
      }
  display.glyphTable = Array.from(table.values());
  cv.height = y + lineH + 4;
  if (mask && cv.width === 6144) {
    const pixels = await mask;
    if (pixels && pixels.byteLength === cv.width * cv.height) {
      checks.glyphs = table.size;
      checks.atlas = [cv.width, cv.height];
      checks.prepress = true;
      return { width: cv.width, height: cv.height, mask: new Uint8Array(pixels) };
    }
  }
  // Pack glyphs with identical metrics into rows before making the texture.
  const g = required(cv.getContext('2d', { willReadFrequently: true }), '2D context');
  g.textAlign = 'left';
  g.textBaseline = 'middle';
  g.fillStyle = '#fff';
  /** @param {AtlasGlyph[]} row */
  function writeRow(row) {
    if (!row.length) return;
    const a = row[0],
      x = a.x + (a.cell - a.sz) / 2,
      y = a.y + a.cell / 2;
    g.font = (a.tier === 2 ? '600 ' : a.tier ? '500 ' : '400 ') + a.sz + 'px ' + face;
    const step = a.cell + 3;
    if ('letterSpacing' in g && row.every((b) => /^[一-鿿]$/.test(b.letter))) {
      const line = row.map((v) => v.letter).join('');
      g.letterSpacing = step - a.sz + 'px';
      if (Math.abs(g.measureText(line).width - step * line.length) < 0.48) {
        g.fillText(line, x, y);
        return;
      }
    }
    g.letterSpacing = '0px';
    g.textAlign = 'center';
    for (const b of row) g.fillText(b.letter, b.x + b.cell * 0.5, b.y + b.cell * 0.5);
    g.textAlign = 'left';
  }
  let row = [];
  for (const b of table.values()) {
    if (row.length && (b.y !== row[0].y || b.tier !== row[0].tier)) {
      writeRow(row);
      row = [];
    }
    row.push(b);
  }
  writeRow(row);

  checks.glyphs = table.size;
  checks.atlas = [cv.width, cv.height];
  return cv;
}

/** @param {GL} gl @param {DisplayState} display */
export function uploadAtlas(gl, display) {
  const img = required(display.atlas, 'glyph atlas');
  let t = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, t);
  if (img.mask)
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.R8, img.width, img.height, 0, gl.RED, gl.UNSIGNED_BYTE, img.mask);
  else gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, img);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  gl.generateMipmap(gl.TEXTURE_2D);
  display.patch = /** @param {Patches} patches */ (patches) => patchTexture(gl, t, img, patches);
  return t;
}
