import { required } from '../shared/required.js';
/** @param {Patches} patches @param {StripWriter} call */
function eachStrip(patches, call) {
  for (const { rows, pixels } of patches) rows.forEach((row, i) => call(row, pixels[i]));
}
/** @param {HTMLCanvasElement} sheet @param {Patches} patches */
function patchSheet(sheet, patches) {
  const g = required(sheet.getContext('2d'), '2D context');
  eachStrip(patches, ({ x, y, w, h }, p) => {
    const image = g.createImageData(w, h),
      b = image.data;
    b.fill(255);
    for (let i = 0; i < p.length; i++) b[4 * i + 3] = p[i];
    g.putImageData(image, x, y);
  });
}
/** @param {GL} gl @param {WebGLTexture} tex @param {Atlas} a @param {Patches} patches */
function patchTexture(gl, tex, a, patches) {
  gl.activeTexture(gl.TEXTURE0);
  gl.bindTexture(gl.TEXTURE_2D, tex);
  if (!a.mask) {
    patchSheet(a, patches);
    gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, gl.RGBA, gl.UNSIGNED_BYTE, a);
  } else {
    gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
    eachStrip(patches, ({ x, y, w, h }, p) => {
      for (let i = 0; i < h; i++) a.mask.set(p.subarray(i * w, (i + 1) * w), (y + i) * a.width + x);
      gl.texSubImage2D(gl.TEXTURE_2D, 0, x, y, w, h, gl.RED, gl.UNSIGNED_BYTE, p);
    });
    gl.pixelStorei(gl.UNPACK_ALIGNMENT, 4);
  }
  gl.generateMipmap(gl.TEXTURE_2D);
}

export { patchSheet, patchTexture };
