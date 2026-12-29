import extraFonts from './extra-fonts/manifest.json' with { type: 'json' };
import { copy } from '../edition/copy.js';
export const SONG =
    (typeof PREPRESS !== 'undefined' && PREPRESS ? 'ShanshuiType,' : '') +
    '"Noto Serif SC","Source Han Serif SC","STZhongsong","Songti SC","SimSun",serif',
  UI = '"Microsoft YaHei UI","PingFang SC","Noto Sans SC",sans-serif';

// One catalogue for the map, the heading and the text. Display lettering
// has a little more freedom than characters set in a continuous column.
const fallback = ',ShanshuiKai,ShanshuiNoto,ShanshuiVerse,' + SONG;
/** @param {string} label @param {string} family @param {number} scale */
function face(label, family, scale, displayScale = scale, weight = 400) {
  return { label, family, scale, displayScale, weight };
}
/** @type {Record<string, FontFaceSpec>} */
export const fontLibrary = {
  mao: face('刘建毛草', 'ShanshuiMao,ShanshuiScript' + fallback, 1.13, 1.2),
  script: face('志莽行', 'ShanshuiScript' + fallback, 1.12, 1.19),
  hand: face('龙藏', 'ShanshuiHand' + fallback, 1.09),
  brush: face('马善政', 'ShanshuiBrush' + fallback, 1.04, 1.09),
  qiji: face('齐伋', 'ShanshuiQiji,JSKe,ShanshuiFang' + fallback, 1.025, 1.04),
  zhen: face('霞鹜臻楷', 'ShanshuiZhen' + fallback, 1.01),
  fang: face('朱雀仿宋', 'ShanshuiFang,ShanshuiVerse,ShanshuiKai,' + SONG, 1.02),
  noto: face('Noto 宋体', 'ShanshuiNoto' + fallback, 0.955),
  wei: face('站酷小薇', 'ShanshuiWei' + fallback, 1),
  kai: face('霞鹜文楷', 'ShanshuiKai,ShanshuiNoto,ShanshuiVerse,' + SONG, 1.035),
  heavy: face('Noto 重宋', 'ShanshuiHeavy' + fallback, 0.94, 0.98),
  song: face('系统宋体', SONG, 0.96, 0.96, 500),
};

for (const { id, label, family, fallback: chain, scale, displayScale } of extraFonts) {
  fontLibrary[id] = face(label, family + ',' + chain + fallback, scale, displayScale);
}
/** @type {[FontRole,string][]} */
export const pressRoles = [
  ['poetFont', copy.roles.group],
  ['mapTitleFont', copy.roles.work],
  ['mapLineFont', copy.roles.line],
  ['headingFont', copy.roles.heading],
  ['bylineFont', copy.roles.byline],
  ['verseFont', copy.roles.body],
];
/** @type {FontRole[]} */
export const fieldRoles = ['mapLineFont', 'mapTitleFont', 'poetFont'];
export const pairings = [
  ['墨韵', 'brush', 'noto', 'kai', 'script', 'kai', 'fang'],
  ['刻本', 'kxi', 'huotype', 'noto', 'kxi', 'fang', 'huotype'],
  ['行书', 'script', 'brush', 'kai', 'mao', 'hand', 'kai'],
  ['正楷', 'chankai', 'zhen', 'chankai', 'brush', 'kai', 'chankai'],
  ['重宋', 'heavy', 'heavy', 'noto', 'heavy', 'fang', 'noto'],
];
export const defaultFonts = /** @type {Record<FontRole,string>} */ (
  Object.fromEntries(pressRoles.map(([key], index) => [key, pairings[0][index + 1]]))
);
