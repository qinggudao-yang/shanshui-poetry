/** @param {string} rgb @param {number} a */
export const rgba = (rgb, a) => 'rgba(' + rgb + ',' + a + ')';
/** @type {ThemeSpec} */
export let T;
export let SS = '#ecebe6',
  wash = '#060607';
export const paint = {
  get current() {
    return T;
  },
};
/** @param {ThemeSpec} theme */
export function setPaint(theme) {
  T = theme;
  SS = T.ink;
  wash = T.wash;
}
