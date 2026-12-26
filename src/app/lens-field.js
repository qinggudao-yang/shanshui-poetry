import { marginWeight } from '../shared/margin.js';
import { deep } from './depth-state.js';
import { PI, ease, max, min, mix, sin, sqrt } from '../shared/math.js';

/** @param {number} x @param {number} y */
function boxDistance(x, y) {
  const b = deep.box;
  if (!b) return 999;
  const i = (x - b.x) / b.bx,
    j = (y - b.y) / b.by;
  return sqrt(sqrt(i * i * i * i + j * j * j * j));
}
/** @param {WorldNode|ArtHit} obj */
function bendSpace(obj, art = false) {
  const b = deep.box;
  if (!b) return;
  const x = art ? obj.x : obj.px,
    y = art ? obj.y : obj.py,
    dx = x - b.basinX,
    dy = y - b.basinY,
    i = dx / b.bx,
    j = dy / b.by,
    r = sqrt(sqrt(i * i * i * i + j * j * j * j));
  const front = ease((b.space * 1.36 - 0.36 * min(1, r)) / 0.84);
  const k = mix(b.space, front, 0.65),
    stretch = (k * 0.29 + sin(PI * k) * 0.091) * (1 - ease((r - 0.57) / 1.42)),
    ratio = 1 + stretch / max(0.16, r);
  const scale = 1 - k * 0.28 * (1 - ease((r - 0.5) / 1.23));
  const nx = b.basinX + dx * ratio,
    ny = b.basinY + dy * ratio + sin(PI * k) * stretch * 65 * sin(i * 2.8);
  if ('s' in obj) {
    obj.x = nx;
    obj.y = ny;
    obj.s *= scale;
  } else {
    obj.px = nx;
    obj.py = ny;
    obj.sw *= scale;
    obj.sh *= scale;
    obj.fs *= scale;
  }
  const rim = marginWeight(b,nx,ny,'s' in obj ? obj.s*.5 : obj.sw*.54,'s' in obj ? obj.s*.5 : obj.sh*.59);
  obj.alpha *= 1 - k * (1 - (art ? .17 : .3) * rim);
  if (b.heading === obj) obj.alpha *= 1 - ease(deep.open / 0.09);
}

export { bendSpace, boxDistance };
