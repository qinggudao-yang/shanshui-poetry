export { THEME_ORDER, THEMES } from '../theme/registry.js';

/** @param {ThemeSpec} theme */
const fleckRgb = (theme) => theme.ranges?.fleckRgb || (theme.light ? theme.sealRgb : theme.etchRgb);
/** @param {ThemeSpec} theme */
const reflectionRgb = (theme) => theme.ranges?.reflectionRgb || theme.waterBrightRgb;

export { fleckRgb, reflectionRgb };
