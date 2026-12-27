import { THEMES } from '../theme/registry.js';
import { buildTerrain, makeTooth } from './terrain.js';
import { register, weigh, weighNames } from './register.js';
import { headlands } from './headlands.js';
import { pigment, samplePigment } from './pigments.js';

/** @param {Uint8ClampedArray} dst @param {ImageSheet} config @param {ThemeSpec} color @param {ImageSheet} map */
function colorize(dst, { size, bytes }, color, map) {
  const tones = THEMES[color.id].proof.map((hex) => [0, 2, 4].map((c) => parseInt(hex.slice(c, c + 2), 16)));
  const [base, cool, warm, water] = tones;
  for (let j = 0; j < size; j++) {
    for (let i = 0; i < size; i++) {
      const n = (j * size + i) * 4;
      const x = ((i + 0.5) * Math.PI * 2) / size,
        y = ((j + 0.5) * Math.PI * 2) / size;
      const m = Math.sin(2 * x + y + 0.67 * Math.sin(y * 4));
      const h = (Math.floor((j * map.size) / size) * map.size + Math.floor((i * map.size) / size)) * 4;
      const r = map.bytes[h] / 255,
        s = map.bytes[h + 1] / 255,
        t = map.bytes[h + 2] / 255;
      const wash = Math.min(1, Math.max(0, 0.37 + 0.35 * m + bytes[n + 2] / 460 + s * 0.24 - r * 0.28));
      const light = Math.min(1, 0.19 + 0.17 * Math.cos(x * 3 - y) + bytes[n + 3] / 355 + t * 0.26);
      const reserve = 1 - Math.min(0.76, bytes[n + 1] / 198);
      const river = bytes[n] / 308;
      for (let k = 0; k < 3; k++) {
        const a = base[k] + (cool[k] - base[k]) * wash;
        const b = a + (warm[k] - a) * light;
        dst[n + k] = base[k] + (b + (water[k] - b) * river - base[k]) * reserve;
      }
      dst[n + 3] = 255;
    }
  }
}

/** @param {number} width @param {number} height @param {WorldNode[]} nodes @param {()=>Current[]} streams @param {()=>Atlas} atlas @param {()=>string|null} face @param {{layoutRevision?:number,coverageRevision?:number}} [versions] */
export function createGround(width, height, nodes, streams, atlas, face, versions = {}) {
  /** @type {ReturnType<typeof makeTooth>|undefined} */
  let tooth;
  /** @type {ImageSheet|undefined} */
  let layers;
  /** @type {ReturnType<typeof weigh>|null} */
  let weights = null;
  const gradation = () => (layers ??= register(width, height, nodes));
  /** @type {number|undefined} */
  let lastCoverage;
  /** @type {(ImageSheet & {vertical:boolean,family:string|null})[]} */
  const sheets = [];
  return {
    fragment: pigment,
    sampleFragment: samplePigment,
    overlay: headlands,
    material: /** @param {ThemeSpec} color */ (color) => THEMES[color.id].materialId,
    gradation,
    tooth: () => (tooth ??= makeTooth()),
    sheet() {
      const family = face();
      const { layoutRevision, coverageRevision } = versions;
      if (lastCoverage !== coverageRevision) {
        weights = null;
        lastCoverage = coverageRevision;
      }
      const vertical = !!nodes[0]?.vertical;
      for (let i = 0; i < sheets.length; i++) {
        const cached = sheets[i];
        if (cached.layoutRevision === layoutRevision && cached.coverageRevision === coverageRevision &&
            cached.vertical === vertical && cached.family === family) return cached;
      }
      weights ??= weigh(nodes, atlas());
      const mass = family ? weighNames(nodes, weights, family) : weights;
      const sheet = buildTerrain(width, height, streams(), nodes, 512, mass);
      if (sheets.length >= 3) sheets.shift();
      sheets.push(Object.assign(sheet, { layoutRevision, coverageRevision, vertical, family }));
      return sheet;
    },
    colorize: /** @param {Uint8ClampedArray} dst @param {ImageSheet} sheet @param {ThemeSpec} color */ (dst, sheet, color) => colorize(dst, sheet, color, gradation()),
  };
}
