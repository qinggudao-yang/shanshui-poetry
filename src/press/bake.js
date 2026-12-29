// Offline entry point. Use the real renderer for glyph addresses, including
// the two rows shared by adjacent tiers. No application startup is required.
import { typesetAtlas } from '../render/glyph-atlas.js';
import { fontLibrary } from '../edition/font.js';
import { engrave } from './engrave.js';
import { bakedFaces, engravingMetrics, tierStrips } from './strips.js';

/** @param {BakeInput} options */
export async function bake({ tiers, opticalHeight }) {
  const nodes = tiers.map((n, i) => ({ tier: 2 - i, n, size: 12, gly: /** @type {AtlasGlyph[]} */ ([]) }));
  const display = { scene: document.createElement('canvas'), glyphTable: /** @type {AtlasGlyph[]} */ ([]) };
  const { width, height } = await typesetAtlas({ display, nodes, checks: {}, face: 'serif', encoded: '' });
  if (width !== 6144) throw Error('Baking requires WebGL 2 with 8192px textures');
  const mask = new Uint8Array(width * height);
  const layers = [];
  for (const tier of [2, 1, 0]) {
    const id = bakedFaces[tier], { family } = fontLibrary[id];
    const { gain, shift } = engravingMetrics(id, opticalHeight[id]);
    const rows = tierStrips(display.glyphTable, tier);
    const pixels = await engrave(rows, family, gain, shift, false);
    rows.forEach(({ x, y, w, h }, i) => {
      for (let j = 0; j < h; j++) {
        mask.set(pixels[i].subarray(j * w, (j + 1) * w), (y + j) * width + x);
      }
    });
    layers.push({ tier, id, glyphs: nodes[2 - tier].gly.length, gain, shift });
  }
  for (const { x, y, cell, letter } of display.glyphTable) {
    let ink = false;
    for (let i = y; !ink && i < y + cell; i++) {
      ink = mask.subarray(i * width + x, i * width + x + cell).some(Boolean);
    }
    if (!ink) throw Error('Blank glyph: ' + letter);
  }
  const stream = new Blob([mask]).stream().pipeThrough(new CompressionStream('gzip'));
  const blob = await new Response(stream).blob();
  const reader = new FileReader();
  /** @type {Promise<string>} */
  const done = new Promise((resolve, reject) => {
    reader.onload = () => typeof reader.result === 'string'
      ? resolve(reader.result.split(',')[1]) : reject(Error('Invalid atlas data URL'));
    reader.onerror = reject;
  });
  reader.readAsDataURL(blob);
  return { pixels: await done, glyphs: display.glyphTable.length, width, height, layers };
}
