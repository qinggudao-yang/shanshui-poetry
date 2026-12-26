import { ease, min } from '../shared/math.js';
import { field } from './terrain.js';

// The first collection was set at 2640 × 1360. Measure in those units, not
// in screen pixels: the same group stays recognisable while it is moving.
// R measures competing title/verse ink, G the clearance near a large name.
// A larger collection can use the same periodic stencil.
/** @param {WorldNode} a */
export const atlasRank = (a) => (a.l === 2 ? 0 : a.l === 1 ? 1 : a.keyline ? 2 : 3);
/** @param {WorldNode[]} nodes @param {number} width @param {number} height @param {ArrayLike<number>} [positions] */
export function pressIndex(
  nodes,
  width,
  height,
  mask = 15,
  positions = nodes.flatMap((a) => [a.x, a.y, a.size]),
) {
  const side = 128;
  const { dab, print } = field(width, height, side);
  for (const a of nodes) {
    if (!(mask & (1 << atlasRank(a)))) continue;
    const off = 3 * a.id;
    const name = a.l === 2;
    const r = name ? 193 : 274;
    const mass = positions[off + 2] ** 2 * min(a.n.length, 10) * a.op;
    dab(positions[off], positions[off + 1], r, r, name ? 1 : 0, mass * (name ? 0.00022 : 0.000021));
  }
  const { bytes } = print();
  const tones = new Float32Array(nodes.length);
  for (const a of nodes) {
    if (a.l === 2) continue;
    const u = positions[3 * a.id] / width,
      v = positions[3 * a.id + 1] / height;
    const i = Math.floor((side * (3 * u + 2 * v)) / 13) & (side - 1);
    const j = Math.floor((side * (3 * v - 2 * u)) / 13) & (side - 1);
    const at = 4 * (i + j * side);
    const load = ease((bytes[at] - 43) / 182);
    const halo = ease(bytes[at + 1] / 202);
    const source = a.l === 1 ? a : a.p;
    // The same broad accent falls on all lines of a poem. A high spot
    // has a long fall into silence, with the strongest titles left intact.
    const shade = (1 - source.lit) * 0.53 + 0.47 * load;
    tones[a.id] =
      a.l === 1
        ? (0.044 + 0.18 * shade) * (0.96 - 0.39 * ease((positions[3 * a.id + 2] - 14) / 10))
        : (0.089 + 0.23 * shade + 0.095 * halo) * (a.keyline ? 0.89 : 1);
  }
  return tones;
}

// Resolve an actual couplet. The short form shown in the field is often
// just the title or a single half-line. Never fabricate the missing half.
/** @param {WorldNode} a */
export function readingCue(a) {
  if (a.l === 2) return null;
  const poem = a.l === 1 ? a : a.p;
  let unit = a.l === 0 ? a.unit : 0;
  if (a.l === 1) {
    const featured = poem.k.find((v) => v.keyline);
    unit = featured ? featured.unit : 0;
  }
  return poem.units[unit];
}
