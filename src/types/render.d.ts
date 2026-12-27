type PlatePalette = Pick<ThemeSpec, 'id' | 'light' | 'spotRgb'>;
type PlateSpec = ReturnType<typeof import('../poetry/motif.js').motifFor> & {
  seed: number; layoutSig: string; lampPos?: XY & { k: number };
};
type CarvedPlate = PlateSpec & { w:number; h:number };
type PrintedPlate = CarvedPlate & {
  generation: number; arrival: number;
  canvas: ImageBitmap | (HTMLCanvasElement & { close?: never });
  placement?: XY & { k: number };
  weather?: { drops: {x:number; start:number; speed:number; length:number}[]; wash: CanvasGradient };
  glints?: (XY & {color:string; w:number})[];
};
type PlateRequest = { id: number; seq: number; p: PlateSpec; pal: PlatePalette };
type PlateResponse = { id: number; seq: number; p: CarvedPlate; bitmap: ImageBitmap };
type Knife = ReturnType<typeof import('../art/knife.js').knife>;
type SlotType = { font: FontFaceSpec; opt: Optics; em: number; extent: number; css: string };
type SlotInput = (Omit<BodySlot, 'a'> | HeadSlot) & Partial<SlotMetrics>;
type InkLayout = PressPlan & {runs: (BodySlot & SlotMetrics)[]};
type InkSheet = {heads: InkSlot[]; layout: InkLayout; offset?: number; slots?: InkSlot[]};
type Spot = (x: number, y: number, width: number, height: number, strength?: number) => void;
type MovingInk = (ctx: DrawContext, ch: string, x: number, y: number, em: number, opt: Optics) => boolean;
type ArtHit = XY & PixelPoint & { a: AuthorNode; s: number; alpha: number };
interface GlyphTile {
  key: string | WorldNode; font: string; weight: number; color: string; vertical: boolean; stroke: number;
  theme: ThemeSpec; revision: number; canvas: HTMLCanvasElement; w: number; h: number; sz: number; advance: number;
}
type Strip = Rect & { px: number; letters: string; cell: number };
type Patches = { rows: Strip[]; pixels: Uint8Array[] }[];
type StripWriter = (row: Strip, pixels: Uint8Array) => void;
type AtlasGlyph = XY & { tier: number; sz: number; letter: string; cell: number; ratio: number };
type Atlas = (HTMLCanvasElement & { mask?: never }) | { width: number; height: number; mask: Uint8Array };
type BakeInput = { tiers: string[]; opticalHeight: Record<string, number> };
type Checks = { atlas?: number[]; tech?: string; prepress?: boolean; glyphs?: number };
type ImageSheet = { size: number; bytes: Uint8Array; layoutRevision?: number; coverageRevision?: number };
type Ground = ReturnType<typeof import('../poetry/washes.js').createGround>;
type Backdrop = ReturnType<typeof import('../render/backdrop.js').createBackdrop>;
type BakePainter = (layer: number, size: number) => void;
type Band = { from: number; to: number; offsets: number[]; span: number; len: number };
type Uniforms = Record<string, WebGLUniformLocation | null> & {program: WebGLProgram};
type GPUFrame = { tone: number; focus: WorldNode | null; focusStrength: number; farLimit: number;
  accents: Set<WorldNode>; nearby: Set<WorldNode>; marked: Set<number>; fx: number; fy: number;
  lens: number; inv: number; force: number; fineInk: number; relief: number; far: number; raise: number; w0: number; w1: number; w2: number; w3: number };
type Paint = { readonly current: ThemeSpec };
type DetailConfig = {
  paint: Paint; live: WorldNode[]; viewState: View; display: DisplayState; canvasContext: { ctx: DrawContext };
  face: string; fieldFamily: (tier: number) => string | null; detailReady: (tier: number) => boolean;
  silkTone: () => number; tintVerse: typeof import('../winter/treat.js').tintVerse;
};
type AtlasConfig = { display: Pick<DisplayState,'scene'|'glyphTable'>;
  nodes: (Pick<NodeGeometry,'n'|'size'|'gly'> & { tier:number; box?:number[] })[]; face: string; encoded: string; checks: Checks };
interface RenderConfig extends AtlasConfig {
  display: DisplayState; nodes: WorldNode[];
  preferences: Preferences; winterPass: typeof import('../winter/treat.js').winterPass;
  silkTone: () => number; night: typeof import('../winter/treat.js').night; pointerState: PointerModel;
  MW: number; MH: number; paint: Paint; ground: Ground; live: WorldNode[]; viewState: View; motion: MotionState;
  drift: typeof import('../app/session.js').drift; resting: () => number; readOpen: () => number;
  paintTide: (output: DrawContext) => void; tideRenderer: (gl: GL) => (reserved: boolean) => void;
}
interface WaterConfig {
  paint: Paint; live: WorldNode[]; pointerState: PointerModel; viewState: View;
  buildTide: (ctx: DrawContext | null) => void; tideFrame: () => Tide; width: number; height: number;
  strokes: ReturnType<typeof import('../render/water.js').createStrokes>;
}
type RiverPoint = XY & { w: number; s: number; t: number; nx: number; ny: number };
type RiverPath = [number, number[][]];
type River = { p: RiverPoint[]; kind: number; idx: number; len: number };
type BrushPath = (n: number, phase: number, alpha: number, width: number, xy: (t: number) => number[]) => void;
type BrushGroup = ReturnType<typeof import('../poetry/reaches.js').brushGroups>[number];
type RiverChunk = { l: number; r: number; u: number; d: number; i: number; n: number; coarse: boolean };
type Ray = { dots: boolean; hero: boolean; w: number; phase: number; delay: number; repeat: number;
  spread: number; current: number; seq: Float32Array; sin: Float32Array; cos: Float32Array };
type Current = River & { speed: number; groups: BrushGroup[]; chunks: RiverChunk[]; rays: Ray[] };
type RunRange = { firstRibbon: number; firstDust: number; ribbonCount: number; dustCount: number };
type ReachRun = XY & RunRange;
type Span = RunRange & { lo: number; hi: number; top: number; bot: number; pad?: number };
type FanCell = XY & { kind: number; turn: number; l: number; hand: number; phase: number;
  tone: number; angle: number; speed: number; n: number; seed: number; tilt: number };
type CollectFan = (c: FanCell, x: number, y: number, size: number, opacity: number, level: number) => void;
interface Tide {
  strip: Float32Array; dots: Float32Array; run: Float32Array; end: number; specks: number; len: number;
  painter: DrawContext | null; currents: Current[]; fans: (collect?: CollectFan) => void;
  maps: { maps: FanCell[][]; nx: number; ny: number; w: number; h: number; span: number }[];
  xs: number; ys: number; dx: number; dy: number; depth: number; hand: number; gain: number;
  clock: number; z: number; far: number; auxiliary: boolean; impulse: boolean; aperture: ReadingBox | null;
  px: number; py: number; radius: number; front: number; energy: number;
}

type AtlasLayout = { data: Float32Array | Float64Array; pressure: Float32Array };
type AtlasFade = { origin: Float64Array; oldInk: Float32Array; layout: AtlasLayout;
  weights: number[]; flow: number; raise: number; start: number };
type FontRequest = { key:number; rows:Strip[]; fonts:[string, ArrayBuffer][]; family:string; gain:number; shift:number };
type FontJob = { rows:Strip[]; timer:number; generation:number; resolve:(pixels:Uint8Array[])=>void; reject:(e:Error)=>void };
type WinterPath = { p:RiverPoint[]; len:number; seed:number; branch:number; density:number; polarity:number; firstDust:number };
