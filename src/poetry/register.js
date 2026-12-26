import { required } from '../shared/required.js';
import { clamp } from '../shared/math.js';
import { field } from './terrain.js';

// Mark out a few long oblique washes in world units. Touches in each row
// overlap. They are relative to a first edition place, never the viewport.
// R: pool the dark, G: lift a cool bank, B: warm light, A: distance/haze.
// The same shape can be ink on paper or an opening in the night sky.
/** @type {[string,number,...number[][]][]} */
const passages = [
  ['李白', 1, [-490, 49, 780, 420, 0.47], [-80, 180, 810, 384, 0.62], [295, 135, 547, 236, 0.78]],
  ['苏轼', 0, [-202, -164, 660, 436, 0.63], [116, -5, 645, 493, 0.92], [338, 264, 463, 336, 0.69]],
  ['苏轼', 2, [81, 213, 209, 194, 0.76], [260, 104, 320, 184, 0.33]],
  ['贺铸', 0, [-248, -135, 620, 506, 0.8], [125, 102, 802, 415, 0.83]],
  ['李清照', 1, [75, -49, 679, 475, 0.69], [487, -148, 647, 425, 0.77], [1003, -43, 728, 354, 0.87]],
  ['李清照', 3, [236, 230, 590, 359, 0.84], [818, 115, 686, 291, 0.56]],
  ['白居易', 2, [-326, 257, 658, 336, 0.87], [8, 126, 530, 261, 0.87], [323, 58, 610, 176, 0.48]],
  ['杜甫', 3, [-66, 301, 766, 395, 0.69], [346, 25, 516, 395, 0.58]],
  ['辛弃疾', 2, [-464, 256, 621, 468, 0.68], [-198, 58, 519, 221, 0.86], [155, -94, 481, 160, 0.64]],
  ['王维', 3, [-737, 198, 819, 525, 0.64], [-309, 13, 701, 345, 0.98], [68, -198, 628, 482, 0.76]],
  ['陶渊明', 1, [203, 44, 670, 568, 0.77], [689, -223, 886, 587, 0.76]],
  ['李商隐', 2, [68, -13, 367, 379, 0.76], [488, 256, 798, 365, 0.81], [998, 398, 588, 243, 0.54]],
  ['陆游', 0, [-108, 65, 620, 325, 0.65], [-381, -112, 559, 397, 0.83]],
  ['柳永', 1, [-533, 54, 805, 362, 0.68], [169, -79, 746, 547, 0.91]],
  ['王安石', 3, [-256, -116, 792, 318, 0.79], [22, 137, 672, 444, 0.94]],
  ['王勃', 0, [-88, 105, 850, 487, 0.7], [316, 389, 812, 433, 0.85]],
  ['曹操', 0, [-391, -57, 945, 505, 0.76], [355, -282, 795, 519, 0.96]],
  ['孟浩然', 3, [-461, 336, 841, 479, 0.77], [29, 12, 762, 521, 0.74]],
  ['杜牧', 2, [627, 237, 1012, 405, 0.77], [-167, 9, 880, 513, 0.79]],
  ['王昌龄', 1, [-416, -271, 840, 591, 0.74], [-52, 55, 760, 426, 0.83]],
  ['李煜', 2, [89, 85, 823, 347, 0.81], [619, 284, 843, 467, 0.66]],
];

/** @param {number} width @param {number} height @param {WorldNode[]} nodes */
export function register(width, height, nodes, size = 256) {
  const { dab, print } = field(width, height, size);
  /** @type {Map<string,AuthorNode>} */
  const places = new Map();
  for (const a of nodes) if (a.l === 2) places.set(a.n, a);
  for (const [author, channel, ...touches] of passages) {
    const a = places.get(author);
    if (!a) continue;
    for (const [x, y, w, h, v] of touches) {
      dab((a.baseX ?? a.x) + x, (a.baseY ?? a.y) + y, w, h, channel, v);
    }
  }
  return print();
}

// Mean alpha per em, measured once per *unique* character in the existing
// print atlas. Read the decompressed CPU mask, never read pixels from GL.
// Non-prepressed editions keep the size/length approximation.
/** @param {WorldNode[]} nodes @param {Atlas} atlas */
export function weigh(nodes, atlas) {
  const weights = new Float32Array(nodes.length).fill(1);
  if (!atlas?.mask) return weights;
  const { mask, width } = atlas;
  /** @type {Map<AtlasGlyph,number>} */
  const mass = new Map();
  for (const a of nodes) {
    let total = 0;
    for (const b of a.gly) {
      let amount = mass.get(b);
      if (amount === undefined) {
        let sum = 0;
        for (let j = b.y; j < b.y + b.cell; j++) {
          let pos = j * width + b.x,
            end = pos + b.cell;
          while (pos < end) sum += mask[pos++];
        }
        amount = sum / (b.sz * b.sz * 255);
        mass.set(b, amount);
      }
      total += amount;
    }
    const average = total / Math.max(1, a.gly.length);
    weights[a.id] = massScale(average, a.l);
  }
  return weights;
}

/** @param {number} average @param {number} level */
function massScale(average, level) {
  const typical = level === 2 ? 0.264 : level === 1 ? 0.222 : 0.187;
  return clamp(0.32 + (0.68 * average) / typical, 0.51, 1.56);
}

// A custom display face only changes the headings. Measure those in one
// small strip when the font finishes loading, never in the animation loop.
/** @param {WorldNode[]} nodes @param {Float32Array} weights @param {string|null} family */
export function weighNames(nodes, weights, family) {
  const names = nodes.filter((a) => a.l === 2);
  const side = 36,
    row = 32;
  const length = names.reduce((n, a) => n + a.gly.length, 0);
  if (!length) return weights;
  const target = document.createElement('canvas');
  target.width = side * row;
  target.height = side * Math.ceil(length / row);
  const ctx = required(target.getContext('2d', { willReadFrequently: true }), '2D context');
  const sz = 30;
  ctx.font = '400 ' + sz + 'px ' + family;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  let index = 0;
  for (const a of names)
    for (const g of a.gly) {
      ctx.fillText(g.letter, ((index % row) + 0.5) * side, (Math.floor(index / row) + 0.5) * side);
      index++;
    }
  const rgba = ctx.getImageData(0, 0, target.width, target.height).data;
  const result = weights.slice();
  index = 0;
  for (const a of names) {
    let sum = 0;
    for (let n = 0; n < a.gly.length; n++, index++) {
      const start = ((index % row) + Math.floor(index / row) * target.width) * side;
      for (let j = 0; j < side; j++) {
        const off = start + j * target.width;
        for (let k = off; k < off + side; k++) sum += rgba[k * 4 + 3];
      }
    }
    result[a.id] = massScale(sum / (255 * sz * sz * a.gly.length), 2);
  }
  return result;
}
