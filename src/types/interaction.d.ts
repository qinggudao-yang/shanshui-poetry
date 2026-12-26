type Tier = 0 | 1 | 2;
type ToggleKey = 'mapVertical' | 'pageVertical' | 'atmosphere';
type BarHandlers = { paintStatus: Action; depthBar: Action; syncStudio: Action };
type DepthHandlers = { togglePen: Action; unpeek: (restore?: boolean) => void; rememberVista: Action };
type ViewHandlers = { onResize: Action; scheduleSave: Action };
type EnterNode = (node: WorldNode, seed?: boolean, remote?: boolean) => void;
interface StudioHandlers {
  changed: Action; wheelChoice: WheelChoice; toggleSetting: (key: ToggleKey) => void;
  setScale: (value: number) => void; initIndex: (keep?: boolean) => void;
  toast: (text: string) => void; toggleMem: Action; leavePage: Action; closePanel: Action;
  visit: (a: WorldNode) => void; stopDrift: Action; centerZoom: (n: number) => void;
  storeState: () => boolean;
}
interface StoreHandlers {
  applyTheme: (id: string, save?: boolean) => void; restorePage: (q: Passage) => boolean;
  pin: (a: WorldNode, x: number, y: number, boot: boolean) => Pin | undefined;
  studioSnapshot: () => DeskSnapshot; permanentFont: (role: FontRole) => string;
  restoreStudio: (desk: unknown) => boolean;
}
type NoteStroke = { z: number; points: number[][] };
type Drag = XY & {
  epoch: number; id: number; moved: boolean; mode: string; a: WorldNode | null; hit: Hit | null;
  p?: Pin | NavRect | null; reader: ReadingScene | null; start?: number; lastPos?: number;
  lastTime: number; sampleTime: number; sampleX: number; sampleY: number; vx: number; vy: number;
  speed: number; sx: number; sy: number; ox?: number; oy?: number; axis?: 'x' | 'y';
};
type GesturePoint = XY & { d: number };
type Gesture = { start: GesturePoint; last: GesturePoint; consumed: boolean };
type UnfoldSeed = XY & { a: WorldNode; poem: PoemNode; t: number; start: number; initial: number };
type Unfold = ReturnType<typeof import('../press/unfold.js').layoutUnfold>;
type Journey = { a: WorldNode; pos: XY; knots: number[][]; path: (XY & { len: number })[];
  len: number; start: boolean; u: number; k: number; age: number; x: number; y: number; s: number; power: number };
type VistaExtra = { mask: bigint } | null;
interface Vista {
  work?: number; pair?: number; clean?: boolean; title: string; by: string; caption: string;
  path: Passage | null; pos: CameraState; active: VistaExtra; left: VistaExtra;
  far: Passage | null; returnAt: CameraState | null;
}
type SaveField = { loaded: boolean; dirty: boolean; saved?: string };
type SaveGroup = { key: string; fallback: string; fields: Map<string, SaveField>;
  loaded: boolean; failed: boolean; data: Record<string, unknown> };
interface ReadingDepth {
  path: ReadingScene[]; active: ReadingScene | null; box: ReadingBox | null; pair: PoemScene | null;
  previous: Passage | null; save: Passage | null; origin: CameraState | null; anchor: CameraState | null;
  resting: number; clean: boolean; open: number; spread: number; stamp: string | number;
  gesture: number; lastWheel: number; created: number; departure: WorldNode | null;
  entryX?: number; entryY?: number; replacing: boolean; inset: number;
  transitions?: Partial<Record<'resting' | 'spread', { from: number; to: number; start: number }>>;
}
