import { required } from '../shared/required.js';
// Serialisable, bounded and usable on the main thread when Worker fonts are
// unavailable. We pack short horizontal strips, not a full RGBA atlas.
/** @param {Strip[]} rows @param {string} family @param {number} gain @param {number} shift @param {boolean} sync */
export async function engrave(rows, family, gain, shift, sync) {
  const sheet = sync ? document.createElement('canvas') : new OffscreenCanvas(1, 1);
  const output = [];
  let clock = performance.now();
  let width = Math.max(...rows.map((r) => r.w)),
    height = rows[0].h;
  sheet.width = width;
  sheet.height = height;
  const ctx = required(sheet.getContext('2d', { willReadFrequently: true }), '2D context');
  ctx.fillStyle = '#fff';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = '400 ' + rows[0].px * gain + 'px ' + family;
  const antique = family.startsWith('ShanshuiQiji,');
  for (const { w, h, px, letters, cell } of rows) {
    ctx.clearRect(0, 0, w, h);
    let x = cell * 0.5;
    if ('letterSpacing' in ctx && !/[·.]/.test(letters)) {
      ctx.letterSpacing = cell + 3 - px * gain + 'px';
      if (Math.abs(ctx.measureText(letters).width - (w + 3)) < 0.9) {
        ctx.textAlign = 'left';
        ctx.fillText(letters, (cell - px * gain) * 0.5, h * 0.5 + shift * px * gain);
        ctx.textAlign = 'center';
        x = Infinity;
      }
      ctx.letterSpacing = '0px';
    }
    if (isFinite(x))
      for (const ch of letters) {
        const offset = antique && ctx.measureText(ch).width < px * gain * 0.9 ? px * gain * 0.1 : 0;
        ctx.fillText(ch, x - offset, h * 0.5 + shift * px * gain);
        x += cell + 3;
      }
    const v = ctx.getImageData(0, 0, w, h).data,
      data = new Uint8Array(w * h);
    for (let p = 0, i = 3; p < data.length; i += 4, p++) data[p] = v[i];
    output.push(data);
    if (sync && performance.now() - clock > 3) {
      // A background tab can stop delivering animation frames during startup.
      await new Promise((resolve) => setTimeout(resolve, 0));
      clock = performance.now();
    }
  }
  return output;
}
