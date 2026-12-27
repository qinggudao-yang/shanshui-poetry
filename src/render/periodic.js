import { createRevision } from '../shared/revision.js';

// Eight map pairs and one shared reading slot. 17 full RGBA8 mip chains
// at 1024² cost 90.67 MiB. Units 7–9 belong to the current material.
const size = 1024, limits = [8, 8, 1];
/** @param {GL} gl */
export function createPeriodicBake(gl) {
  /** @type {Map<number, WebGLTexture>[]} */
  const layers = limits.map(() => new Map());
  const revision = createRevision();
  let generation = 0, spent = false, fails = 0;
  /** @type {WeakSet<WebGLTexture>} */
  const verified = new WeakSet();
  /** @type {WebGLFramebuffer|null} */
  let target = null;

  /** @param {ImageSheet} terrain */
  function begin(terrain) {
    spent = false;
    const next = revision(terrain, terrain.layoutRevision, terrain.coverageRevision);
    if (generation === next) return;
    generation = next;
    fails = 0;
    for (const layer of layers) {
      for (const tile of layer.values()) gl.deleteTexture(tile);
      layer.clear();
    }
  }

  /** @param {number} index @param {number} material @param {BakePainter} paint */
  function render(index, material, paint) {
    spent = true;
    target ??= gl.createFramebuffer();
    if (!target) {
      fails++;
      return false;
    }
    const cache = layers[index];
    // Recycle immutable storage. Never publish the new key before all
    // levels are populated, even if allocation or the FBO check fails.
    const oldest = cache.keys().next().value;
    const reuse = cache.size >= limits[index] && oldest !== undefined;
    const tile = reuse ? cache.get(oldest) : gl.createTexture();
    if (reuse) cache.delete(oldest);
    if (!tile) {
      fails++;
      return false;
    }
    const previous = gl.getParameter(gl.DRAW_FRAMEBUFFER_BINDING),
      viewport = gl.getParameter(gl.VIEWPORT),
      active = gl.getParameter(gl.ACTIVE_TEXTURE),
      vao = gl.getParameter(gl.VERTEX_ARRAY_BINDING),
      program = gl.getParameter(gl.CURRENT_PROGRAM),
      blend = gl.isEnabled(gl.BLEND);
    try {
      if (!viewport || gl.isContextLost()) return false;
      gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, target);
      gl.bindVertexArray(null);
      gl.viewport(0, 0, size, size);
      gl.disable(gl.BLEND);
      gl.activeTexture(gl.TEXTURE7 + index);
      gl.bindTexture(gl.TEXTURE_2D, tile);
      if (!reuse) {
        gl.texStorage2D(gl.TEXTURE_2D, 11, gl.RGBA8, size, size);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.REPEAT);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.REPEAT);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
      }
      gl.framebufferTexture2D(gl.DRAW_FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tile, 0);
      try {
        // Only previously published immutable storage has passed this check.
        if (!verified.has(tile)) {
          if (gl.checkFramebufferStatus(gl.DRAW_FRAMEBUFFER) !== gl.FRAMEBUFFER_COMPLETE) return false;
          verified.add(tile);
        }
        paint(index + 1, size);
        gl.drawArrays(gl.TRIANGLES, 0, 3);
      } finally {
        gl.framebufferTexture2D(gl.DRAW_FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, null, 0);
      }
      gl.generateMipmap(gl.TEXTURE_2D);
      if (gl.isContextLost()) return false;
      cache.set(material, tile);
      fails = 0;
      return true;
    } finally {
      if (!gl.isContextLost()) {
        gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, previous);
        if (viewport) gl.viewport(viewport[0], viewport[1], viewport[2], viewport[3]);
        gl.activeTexture(active);
        gl.bindVertexArray(vao);
        gl.useProgram(program);
        if (blend) gl.enable(gl.BLEND);
        if (!cache.has(material)) {
          fails++;
          gl.deleteTexture(tile);
        }
      }
    }
  }

  /** @param {number} material @param {number} count @param {BakePainter} paint @param {Action} wake */
  function bake(material, count, paint, wake) {
    for (let i = 0; i < count; i++) {
      if (layers[i].has(material)) continue;
      if (spent) {
        wake();
        if (count === 3) return false;
        break;
      }
      if (fails >= 3) return false;
      if (!render(i, material, paint)) {
        if (fails < 3) wake();
        return false;
      }
    }
    // On a cold map use the current near proof for both samples for one
    // frame. Bind a valid unit 9 even when the reading branch is dormant.
    const near = layers[0].get(material);
    if (!near) return false;
    for (let i = 0; i < (material < 0 ? 3 : 2); i++) {
      gl.activeTexture(gl.TEXTURE7 + i);
      gl.bindTexture(gl.TEXTURE_2D, i < count ? layers[i].get(material) ?? near : near);
    }
    gl.activeTexture(gl.TEXTURE0);
    return true;
  }

  /** @param {number} material @param {BakePainter} paint @param {number} [count] */
  function prime(material, paint, count = 2) {
    if (spent || fails >= 3) return;
    for (let index = 0; index < count; index++) {
      if (layers[index].has(material)) continue;
      render(index, material, paint);
      break;
    }
  }
  return { begin, bake, prime, get available() { return !spent && fails < 3; } };
}
