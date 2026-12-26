import { $, motion, pointerState, preferences } from './session.js';

/** @type {number} */
let flashID;
/** @param {number} f */
function sound(f, d = 0.26, amp = 0.035, t = 0) {
  if (!preferences.soundOn || !preferences.audioCtx) return;
  const ac = preferences.audioCtx,
    o = ac.createOscillator(),
    g = ac.createGain(),
    start = ac.currentTime + t;
  o.type = 'sine';
  o.frequency.value = f;
  g.gain.setValueAtTime(0.00001, start);
  g.gain.exponentialRampToValueAtTime(amp, start + 0.02);
  g.gain.exponentialRampToValueAtTime(0.00001, start + d);
  o.connect(g);
  g.connect(ac.destination);
  o.start(start);
  o.stop(start + d + 0.03);
}
/** @param {WorldNode} a */
function chime(a, wide = false) {
  let f = [261.63, 293.66, 329.63, 392, 440, 523.25, 587.33, 659.25, 784, 880, 523.25, 392][a.d % 12];
  sound(f, 0.38, 0.025);
  if (wide) {
    sound(f * 1.5, 0.54, 0.021, 0.055);
    sound(f * 2, 0.73, 0.011, 0.11);
  }
}
/** @param {string} t */
function toast(t) {
  $('toast').textContent = t;
  $('toast').classList.add('visible');
  clearTimeout(flashID);
  flashID = setTimeout(() => $('toast').classList.remove('visible'), 2100);
}
/** @param {number} x @param {number} y */
function pop(x, y) {
  pointerState.flash = preferences.paused ? null : { x, y, t: motion.now };
}

export { chime, pop, toast };
