declare const PREPRESS: boolean;

interface EditionWork {
  id: string; title: string; lines: string[]; marks: string[]; ends: number[]; featured: number[]; split: number;
  prose?: string[];
}
interface Edition {
  books: { id: string; name: string; works: EditionWork[]; era: string }[];
  opticalHeight: Record<string, number>;
  // Only an author carries the two extra coordinates of its woodcut.
  layout: ([number, number, number, number] | [number, number, number, number, number, number])[][][];
  vertical: [number, number, number][][];
  alpha: string;
}
declare module 'edition' {
  export const EDITION: Edition;
  export const FONT_WORKER: string;
  export const PLATE_SOURCE: string;
}
declare module '*.vert' { const source: string; export default source }
declare module '*.frag' { const source: string; export default source }
// resolveJsonModule infers concrete files. Other JSON assets require narrowing.
declare module '*extra-fonts/manifest.json' {
  const fonts: (Omit<FontFaceSpec,'weight'> & { id: string; fallback: string; source: string; file: string; license: string })[];
  export default fonts;
}
declare module '*section-breaks.json' { const cuts: Record<string, number[]>; export default cuts }
declare module '*font-routes.json' { const routes: Record<string, string[]>; export default routes }
declare module '*.json' { const data: unknown; export default data }

type CameraState = import('../engine/space.ts').Camera;
type XY = import('../engine/space.ts').Point;
type PixelPoint = import('../engine/space.ts').Pixel;
type View = import('../engine/stage.ts').Stage<WorldNode>['view'];
type MotionState = import('../engine/stage.ts').Stage<WorldNode>['motion'];
type FontRole = 'mapLineFont' | 'mapTitleFont' | 'poetFont' | 'headingFont' | 'bylineFont' | 'verseFont';
type FontFaceSpec = { family: string; label: string; scale: number; displayScale: number; weight: number };
type Preferences = typeof import('../app/session.js').preferences;
type PointerModel = typeof import('../app/session.js').pointerState;
type DisplayState = typeof import('../app/session.js').display;
type DepthModel = typeof import('../app/depth-state.js').deep;
type ThemeSpec = (typeof import('../theme/registry.js').THEMES)[string];
type DrawContext = CanvasRenderingContext2D;
type PlateContext = DrawContext | OffscreenCanvasRenderingContext2D;
type GL = WebGL2RenderingContext;
type Action = () => void;
type VerseUnit = { begin: number; end: number; q: string };

interface NodeGeometry extends XY, PixelPoint {
  uid: string; id: number; n: string; q: string; why?: string; d: number; rel: WorldNode[];
  size: number; ang: number; op: number; z: number; sw: number; sh: number; hot: number;
  baseX: number; baseY: number; baseSize: number; baseAng: number; column: number[]; region: number;
  keyline: boolean; lit: number; wave: number; carmine: boolean; vertical: boolean;
  visibleAt: number; setAt: number; fs: number; detail: number; alpha: number; relay: number;
  vector: boolean; tile: GlyphTile | null; box: number[]; gly: AtlasGlyph[];
  atlasOffset: number; atlasRatio: number; atlasSide: number; pressure: number; rank: number;
  rot: number; _rot: number; _cos: number; _sin: number;
}
interface AuthorNode extends NodeGeometry {
  l: 2; tier: 2; p: null; k: PoemNode[]; era: string; art?: string;
  cx: number; cy: number; ix: number; iy: number; iw: number; ih: number;
}
interface PoemNode extends NodeGeometry {
  l: 1; tier: 1; p: AuthorNode; k: LineNode[]; volume: number; famous: Set<number>;
  split: number; units: VerseUnit[]; readingPlans?: Map<string, ReadingPlan>; prose?: string[];
}
interface LineNode extends NodeGeometry {
  l: 0; tier: 0; p: PoemNode; k: never[]; row: number; unit: number; end: string;
}
type WorldNode = AuthorNode | PoemNode | LineNode;
type PageNode = AuthorNode | PoemNode;

interface Pose extends XY { u: number }
interface ReadingBox extends Pose {
  width: number; height: number; narrow: boolean; open: number; targetU: number; margin: number;
  bx: number; by: number; extentX: number; extentY: number; bias: number;
  space: number; paper: number; sky: number; relief: number; heading?: WorldNode;
  basinX: number; basinY: number; reserve: number[]; plate: number[];
}
type Rect = XY & { w: number; h: number };
type Pin = XY & { a: WorldNode; ox: number; oy: number; t: number };
type NavRect = { i: number; j: number; w: number; h: number; left: number; top: number };
type Site = Rect & { kind: string; a: WorldNode };
type ProofSite = Site & { cb: Action };
type Hit = Rect & { kind: string; a: WorldNode | null; p: Pin | NavRect | null; cb: Action };
type ReadingPosition = { line?: number; key?: string; offset?: number; target?: number };
// Older editions stored only a fold or page number, without a position object.
type SavedPage<I = number> = [id:I, row?:number, fold?:number, page?:number, index?:number, position?:ReadingPosition];
interface Passage<I = number> {
  pages: SavedPage<I>[]; pair: SavedPage<I> | null; origin: CameraState; anchor: CameraState; clean: boolean;
  session?: ({ mask: bigint; markedUnit: number; position?: ReadingPosition | null } | null)[];
}
interface PageEntry extends XY {
  progress: number; source: WorldNode | null; size: number; vertical: boolean; remote?: boolean;
  heading?: XY & { a: PoemNode; size: number; vertical: boolean };
  pickup?: { box: ReadingBox; camera: CameraState; time: number; mix?: number };
  closing?: { time: number; start: number }; wheel?: number; shift?: boolean;
  layers?: ReturnType<typeof import('../engine/opening.ts').openingLayers>;
  unfold?: Unfold;
}
interface SceneFor<A extends PageNode> {
  a: A; selected: number; markedUnit: number; spots: Site[]; created: number; readableAt: number;
  mask: bigint; over: number; reference: number; shelf: number; bookmark?: PoemNode;
  target: number; offset: number; cx: number; cy: number; sway: number; vertical: boolean;
  layout?: ReadingPlan | null; resume?: ReadingPosition | null; wasNarrow?: boolean;
  entry?: PageEntry | null; proofSites?: ProofSite[] | null; banks?: number[]; ready: boolean;
  bodyPose: Pose; footerPose: Pose | null; pose: Pose;
  readArea?: { left: number; top: number; right: number; bottom: number; u: number } | null;
  transfer?: { time: number; dir: number; spot?: Site | null; directory: boolean; duration: number } | null;
}
type PoemScene = SceneFor<PoemNode>;
type ShelfScene = SceneFor<AuthorNode>;
type ReadingScene = PoemScene | ShelfScene;
type ReadingChar = { i: number; j: number; ch: string; end: string };
type Piece = { i: number; start: number; text: string; end: string; after?: number };
type ReadingRow = { indent: number; text: string; from: number; to: number; pieces: Piece[];
  stanza: boolean; tracking?: number; adjust: number; run: number; cross: number };
type Cell = XY & { i: number; len: number; opacity?: number; row?: number; pitch?: number; text?: string };
interface PlanGeometry {
  key: string; vertical: boolean; mini?: boolean; cells: Cell[]; size: number; step: number;
  top: number; bottom: number; left: number; right: number; limit: number;
  divider?: { left: number; right: number; y: number };
}
type CompactPlan = PlanGeometry & { lines?: never; heads?: never; runs?: never } & (
  { vertical: false; width: number; center: number; pitch?: never; colW?: never } |
  { vertical: true; pitch: number; colW: number; width?: never; center?: never }
);
interface PressPlan extends PlanGeometry {
  width: number; center: number; pitch: number; colW: number;
  heads: HeadSlot[]; lines: ReadingRow[]; runs: RunCell[]; bodyKey: string;
}
type ReadingPlan = CompactPlan | PressPlan;
type RunCell = Cell & Piece & { face: string; row: number };
interface HeadSlot extends XY {
  text: string; a: PageNode; role: 1 | 2; size: number; pitch: number; sub?: boolean; era?: boolean;
  face?: string; join?: number; i?: never; row?: never; start?: never; end?: never; opacity?: never;
}
type BodySlot = RunCell & {
  a: LineNode; role: 0; size: number; pitch: number; sub?: never; era?: never; join?: never;
};
type SlotMetrics = { hw: number; hh: number; f: number; type: SlotType };
type InkSlot = (HeadSlot | BodySlot) & SlotMetrics;
interface Optics {
  size: number; fontKey: string; dx: number; dy: number; track: number; leading: number; weight: number;
  vertical: boolean; isLight: boolean; role: number; back?: Map<string, string>;
}
interface Desk {
  mode: number; mask: number; ranges: number[][]; mapVertical: boolean; pageVertical: boolean;
  verseScale: number; settingLines: string; atmosphere: boolean; fonts: string[];
}
type DeskSnapshot = { current: Desk; mine: Desk | null; custom: Desk | null };
type WheelChoice = (row: HTMLElement, change?: (step: number) => void) => void;
