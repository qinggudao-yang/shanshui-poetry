import { advanceCamera, PeriodicPlane, SpatialIndex, zoomAtPixel } from './space.ts';
import type { Point, Pixel, Camera } from './space.ts';

export interface StageConfig {
  plane: PeriodicPlane;
  columns: number;
  rows: number;
  initial: Camera;
  padding: [number, number];
  zoom: [number, number];
  maxPixels: number;
}

/** One isolated camera, transform and spatial index per mounted world. */
export class Stage<T extends Point> {
  readonly grid: SpatialIndex<T>;
  readonly config: StageConfig;
  readonly view = { W: 0, H: 0, sx: 1, sy: 1, DPR: 1, sc: 1, vY: 0, minimumZoom: 1 };
  readonly motion = {
    cam: { x: 0, y: 0, z: 1 },
    dest: { x: 0, y: 0, z: 1 },
    now: 0,
    last: 0,
    delta: 0.016,
    clock: 0,
    birth: 0,
    moveUntil: 0,
    ground: 1,
  };
  constructor(config: StageConfig) {
    this.config = config;
    this.grid = new SpatialIndex(config.plane, config.columns, config.rows);
    this.motion.cam = { ...config.initial };
    this.motion.dest = { ...config.initial };
    this.view.minimumZoom = config.zoom[0];
  }
  // Only rebase persisted positions. Rebasing a live destination independently
  // of the camera would send a drag across the entire map.
  restoredCamera(value: unknown): Camera | null {
    const { plane, initial } = this.config;
    if (!value || typeof value !== 'object' ||
        !('x' in value) || typeof value.x !== 'number' ||
        !('y' in value) || typeof value.y !== 'number' ||
        !('z' in value) || typeof value.z !== 'number' ||
        !Number.isFinite(value.x) || !Number.isFinite(value.y) ||
        Math.abs(value.x) > 4096 * plane.width || Math.abs(value.y) > 4096 * plane.height ||
        !Number.isFinite(value.z) || value.z <= 0) return null;
    const camera = { ...plane.closest(value.x, value.y, initial.x, initial.y), z: value.z };
    this.constrain(camera);
    return camera;
  }
  constrain(camera: Camera) {
    camera.z = Math.max(this.view.minimumZoom, Math.min(this.config.zoom[1], camera.z));
  }
  resize(width: number, height: number, ratio: number, inset: number, offset = 0) {
    const { plane, zoom, maxPixels } = this.config;
    const w = Math.max(1, width),
      h = Math.max(1, height);
    const v = this.view;
    v.W = w;
    v.H = h;
    const budget = Math.sqrt(maxPixels / (w * h));
    // The canvas rounds each axis up. Round the oversized viewport's
    // budget down first so even its integer backing store fits the cap.
    const limit = budget < 1
      ? Math.min(Math.max(1, Math.floor(w * budget)) / w, Math.max(1, Math.floor(h * budget)) / h)
      : budget;
    v.DPR = Math.min(ratio || 1, 2, limit);
    v.sx = w / plane.width;
    v.sy = Math.max(1, h - inset) / plane.height;
    v.sc = Math.min(v.sx, v.sy);
    v.vY = h * 0.5 + offset;
    v.sy = Math.min(v.sy, v.sx * 1.7);
    v.sx = Math.min(v.sx, v.sy * 1.32);
    v.sx = Math.max(v.sx, w / (2.56 * plane.width));
    v.sy = Math.max(v.sy, h / (2.56 * plane.height));
    v.minimumZoom = Math.max(zoom[0], w / (plane.width * v.sx * 2.72), h / (plane.height * v.sy * 2.72));
    this.constrain(this.motion.cam);
    this.constrain(this.motion.dest);
  }
  zoom(x: number, y: number, factor: number) {
    zoomAtPixel(this.motion.dest, this.view, x, y, factor, this.view.minimumZoom, this.config.zoom[1]);
  }
  project(x: number, y: number, out: Pixel) {
    return this.config.plane.project(x, y, out, this.motion.cam, this.view);
  }
  candidates() {
    const [x, y] = this.config.padding;
    return this.grid.query(this.motion.cam, this.view, x, y);
  }
  resetClock() {
    this.motion.last = 0;
  }
  begin(time: number, paused: boolean) {
    const m = this.motion;
    m.now = time;
    if (!m.last || time - m.last > 250) m.last = time;
    m.delta = Math.max(0.001, Math.min(0.052, (time - m.last) * 0.001));
    m.last = time;
    if (!paused) m.clock += m.delta;
  }
  advance(gain: number) {
    advanceCamera(this.motion.cam, this.motion.dest, this.view, gain);
  }
}

/** Single owner of the frame request. A parked layer must explicitly wake on invalidation. */
export class FrameLoop {
  private next: number | null = null;
  private step: ((ms: number) => boolean) | null = null;
  private readonly request: (fn: FrameRequestCallback) => number;
  private readonly cancel: (n: number) => void;
  private readonly resume?: () => void;
  private suspended = false;
  constructor(request: (fn: FrameRequestCallback) => number, cancel: (n: number) => void, resume?: () => void) {
    this.resume = resume;
    this.request = request;
    this.cancel = cancel;
  }
  private run = (ms: number) => {
    this.next = null;
    if (!this.suspended && this.step?.(ms) && this.next === null) this.next = this.request(this.run);
  };
  start(step: (ms: number) => boolean, ms: number) {
    this.stop();
    this.step = step;
    this.run(ms);
  }
  wake() {
    if (!this.suspended && this.step && this.next === null) {
      this.resume?.();
      this.next = this.request(this.run);
    }
  }
  pause(value: boolean) {
    this.suspended = value;
    if (value && this.next !== null) {
      this.cancel(this.next);
      this.next = null;
    }
    if (!value) this.wake();
  }
  stop() {
    if (this.next !== null) this.cancel(this.next);
    this.next = null;
    this.step = null;
  }
}
