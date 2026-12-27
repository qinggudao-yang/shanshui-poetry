import { engrave } from './engrave.js';
/** @type {Map<string,Promise<FontFace>>} */
const known = new Map();
/** @type {(event:MessageEvent<FontRequest>)=>Promise<void>} */
self.onmessage = async ({ data: { key, rows, fonts, family, gain, shift } }) => {
  try {
    for (const [name, src] of fonts) {
      const font = new FontFace(name, src);
      /** @type {typeof self & {fonts: FontFaceSet}} */ (self).fonts.add(font);
      known.set(name, font.load());
    }
    await Promise.all(
      family
        .split(',')
        .filter((n) => known.has(n))
        .map((n) => known.get(n)),
    );
    const result = await engrave(rows, family, gain, shift, false);
    self.postMessage(
      { key, result },
      { transfer: result.map((r) => r.buffer) },
    );
  } catch (e) {
    self.postMessage({ key, why: String(e) });
  }
};
