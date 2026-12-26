// Water and local glints share a glyph mask. Leave the paper visible through
// the counters and between characters.
/** @param {GL} gl */
export function createReserve(gl) {
  const target = gl.createFramebuffer(),
    tex = gl.createTexture();
  let width = 0,
    height = 0,
    valid = false;
  gl.activeTexture(gl.TEXTURE1);
  gl.bindTexture(gl.TEXTURE_2D, tex);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  // Keep the sampler complete on a first frame with no visible lettering.
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.R8, 1, 1, 0, gl.RED, gl.UNSIGNED_BYTE, null);
  gl.activeTexture(gl.TEXTURE0);
  return /** @param {View} view @param {Action} draw */ function reserve(view, draw) {
    const scale = Math.min(0.58, Math.sqrt(1450000 / (view.W * view.H)));
    const w = Math.ceil(view.W * scale),
      h = Math.ceil(view.H * scale);
    gl.bindFramebuffer(gl.FRAMEBUFFER, target);
    if (w !== width || h !== height) {
      gl.activeTexture(gl.TEXTURE1);
      gl.bindTexture(gl.TEXTURE_2D, tex);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.R8, w, h, 0, gl.RED, gl.UNSIGNED_BYTE, null);
      gl.activeTexture(gl.TEXTURE0);
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0);
      valid = gl.checkFramebufferStatus(gl.FRAMEBUFFER) === gl.FRAMEBUFFER_COMPLETE;
      width = w;
      height = h;
    }
    if (valid) {
      gl.viewport(0, 0, width, height);
      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT);
      draw();
    }
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    return valid;
  };
}
