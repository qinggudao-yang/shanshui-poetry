/** One continuous wheel stroke owns its layer, including the inertial tail. */
export const WHEEL_REST = 180;
export const READING_DELAY = 300;

export class WheelStroke {
  private last = -Infinity;
  blocked = false;
  fresh = true;
  begin(now: number) {
    this.fresh = now - this.last >= WHEEL_REST;
    if (this.fresh) this.blocked = false;
    this.last = now;
  }
  consume(now: number) {
    this.last = now;
    this.blocked = true;
  }
}

/** Pixel, line and page deltas share the same reversible three-notch travel. */
export function rollProgress(from: number, dy: number, mode: number) {
  const units = mode === 1 ? dy * 36 : mode === 2 ? Math.sign(dy) * 360 : dy;
  return Math.max(0, Math.min(1, from - units / 360));
}

export function followRoll(progress: number, target: number, seconds: number) {
  const distance = (progress - target) * Math.exp(-24 * seconds);
  return Math.abs(distance) < 0.001 ? target : target + distance;
}

function phase(t: number, from: number, to: number) {
  const u = Math.max(0, Math.min(1, (t - from) / (to - from)));
  return u * u * (3 - 2 * u);
}

// Sample each layer from the same position in the scroll. No independent
// timers on the return journey, even if the user leaves it half open.
export function openingLayers(progress: number) {
  return {
    space: phase(progress, 0, 0.59),
    water: phase(progress, 0.035, 0.76),
    paper: phase(progress, 0.055, 0.68),
    sky: phase(progress, 0.12, 0.82),
    relief: phase(progress, 0.19, 0.98),
    camera: phase(progress, 0.085, 0.74),
  };
}
