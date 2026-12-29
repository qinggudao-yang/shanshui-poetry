import { preferences } from '../app/session.js';
import { atlasConfig } from './atlas.js';
import { pressRoles, fontLibrary } from '../edition/font.js';
import { zoomStops } from './zoom-rule.js';

const studio = {
  tab: 'map',
  role: 0,
  recheck: 0,
  hover: false,
  inset: 0,
  mode: 0,
  mine: /** @type {Desk|null} */ (null),
  custom: /** @type {Desk|null} */ (null),
  peek: /** @type {{k:FontRole,original:string}|null} */ (null),
  delay: 0,
};

/** @param {FontRole} k */
function permanentFont(k) {
  return studio.peek?.k === k ? studio.peek.original : preferences[k];
}

function studioState() {
  const { mode } = studio,
    { mask, ranges } = atlasConfig;
  return {
    mode,
    mask,
    ranges: ranges.map((r) => r.slice()),
    mapVertical: preferences.mapVertical,
    pageVertical: preferences.pageVertical,
    verseScale: preferences.verseScale,
    settingLines: preferences.settingLines,
    atmosphere: preferences.atmosphere,
    fonts: pressRoles.map(([k]) => permanentFont(k)),
  };
}

function studioSnapshot() {
  return { current: studioState(), custom: studio.custom, mine: studio.mine };
}

/** @param {unknown} value @returns {value is Desk} */
function validDesk(value) {
  if (!value || typeof value !== 'object') return false;
  const s = /** @type {Record<string,unknown>} */ (value);
  return (
    typeof s.mode === 'number' &&
    Number.isInteger(s.mode) &&
    s.mode >= 0 &&
    s.mode <= 4 &&
    typeof s.mask === 'number' && Number.isInteger(s.mask) &&
    s.mask > 0 &&
    s.mask <= 15 &&
    Array.isArray(s.ranges) &&
    s.ranges.length === 4 &&
    s.ranges.every(
      (r) =>
        Array.isArray(r) &&
        r.length === 2 &&
        zoomStops.includes(r[0]) &&
        zoomStops.includes(r[1]) &&
        r[0] < r[1],
    ) &&
    Array.isArray(s.fonts) &&
    s.fonts.length === 6 &&
    s.fonts.every((k) => typeof k === 'string' && Object.hasOwn(fontLibrary, k)) &&
    (/** @type {ToggleKey[]} */ (['mapVertical', 'pageVertical', 'atmosphere'])).every((k) => typeof s[k] === 'boolean') &&
    typeof s.settingLines === 'string' && ['auto', 'clause', 'text'].includes(s.settingLines) &&
    typeof s.verseScale === 'number' && Number.isFinite(s.verseScale) &&
    s.verseScale >= 75 &&
    s.verseScale <= 135
  );
}

export { studio, studioState, validDesk, permanentFont, studioSnapshot };
