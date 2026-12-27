import { ease } from '../shared/math.js';

// Match the repeating RGBA8 sheet and its linear 1.0 and 3.25 mip samples.
// Only the lens needs to sample the displaced centre again at draw time.
/** @param {ImageSheet} options @param {number} width @param {number} height */
export function reliefSampler({ bytes, size }, width, height) {
  const levels = [bytes];
  for (let n = size; n > size / 16; n >>= 1) {
    const src = levels[levels.length - 1], dst = new Uint8Array(n * n);
    for (let y = 0, k = 0; y < n; y += 2)
      for (let x = 0; x < n; x += 2)
        for (let c = 0; c < 4; c++) {
          const i = (y * n + x) * 4 + c, j = i + 4 * n;
          dst[k++] = (src[i] + src[i + 4] + src[j] + src[j + 4] + 2) >> 2;
        }
    levels.push(dst);
  }
  /** @param {number} u @param {number} v @param {number} level @param {number} c */
  function sample(u, v, level, c) {
    const n = size >> level, src = levels[level];
    const x = u * n - .5, y = v * n - .5, i = Math.floor(x), j = Math.floor(y);
    const a = (i & (n - 1)) * 4 + c, b = ((i + 1) & (n - 1)) * 4 + c;
    const l = (j & (n - 1)) * n * 4, h = ((j + 1) & (n - 1)) * n * 4;
    const f = x - i, g = y - j;
    return ((src[l + a] * (1 - f) + src[l + b] * f) * (1 - g) +
      (src[h + a] * (1 - f) + src[h + b] * f) * g) / 255;
  }
  return /** @param {number} x @param {number} y @param {Uint8Array} out @param {number} index */ (x, y, out, index) => {
    const u = (3 * x / width + 2 * y / height) / 13;
    const v = (3 * y / height - 2 * x / width) / 13;
    const bank = .75 * sample(u, v, 3, 0) + .25 * sample(u, v, 4, 0);
    const water = .48 * sample(u, v, 1, 0) + bank + .32 * sample(u, v, 1, 3);
    const a = u * 2 * Math.PI, b = v * 2 * Math.PI;
    out[index] = Math.round(255 * ease((water - .018) / .502));
    out[index + 1] = Math.round(255 * ease((sample(u, v, 1, 2) - .08) / .64));
    out[index + 2] = Math.round(127.5 * (1 + Math.cos(3 * b + a +
      1.6 * Math.sin(3 * a - b + .7) + .46 * Math.cos(7 * a + b))));
  };
}

// Four bytes per node, updated only in rows containing changed accents.
/** @param {GL} gl @param {number} count */
export function createAccents(gl, count) {
  const texture = gl.createTexture(), rows = Math.ceil(count / 256);
  const bytes = new Uint8Array(rows * 1024), values = new Uint32Array(bytes.buffer);
  gl.activeTexture(gl.TEXTURE10);
  gl.bindTexture(gl.TEXTURE_2D, texture);
  gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA8, 256, rows);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
  gl.activeTexture(gl.TEXTURE0);
  /** @type {Set<WorldNode>} */
  const previous = new Set();
  /** @type {Set<number>} */
  const dirty = new Set();
  const revisions = { geometry: 0, ink: 0 };
  /** @param {number} id @param {number} value */
  function write(id, value) {
    if (values[id] === value) return;
    if ((values[id] ^ value) & ~0xff00) revisions.geometry++;
    revisions.ink++;
    values[id] = value;
    dirty.add(id >> 8);
  }
  return /** @param {GPUFrame} frame */ frame => {
    for (const a of previous) if (!frame.accents.has(a)) write(a.id, 0);
    previous.clear();
    for (const a of frame.accents) {
      const flag = frame.focus === a ? 255 : frame.nearby.has(a) ? 128 : 0;
      write(a.id, (Math.round(a.hot * 255) | (a.relay << 8) | (flag << 16) |
        (frame.marked.has(a.id) ? 0xff000000 : 0)) >>> 0);
      previous.add(a);
    }
    if (dirty.size) {
      gl.activeTexture(gl.TEXTURE10);
      gl.bindTexture(gl.TEXTURE_2D, texture);
      for (const row of dirty)
        gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, row, 256, 1, gl.RGBA, gl.UNSIGNED_BYTE, bytes, row * 1024);
      dirty.clear();
      gl.activeTexture(gl.TEXTURE0);
    }
    return revisions;
  };
}
