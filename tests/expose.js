import { visibleCells } from '../src/poetry/verse-layout.js';
import { letter } from '../src/winter/journey.js';
import { night } from '../src/winter/treat.js';
import { atlasState } from '../src/press/atlas.js';
import { fieldInk } from '../src/press/faces.js';
import { studio } from '../src/press/studio.js';
import { T } from '../src/art/paint.js';
import { frame } from '../src/app/main.js';
import { mark, updateBar } from '../src/app/commands.js';
import { deep, indexMap, mounted, topScene } from '../src/app/depth.js';
import { drift, edgeMark, edgeTick, installCurrent } from '../src/app/edge.js';
import { bindInput } from '../src/app/input.js';
import { drawHover, groundLayer } from '../src/app/layers.js';
import { tickDepth } from '../src/app/lens.js';
import { pick, reuseGeometry, initIndex, visibleCandidates, place } from '../src/app/map.js';
import { pinsLayer } from '../src/app/pins.js';
import { loadState, storeState } from '../src/app/records.js';
import {
  stage,
  loop,
  $,
  MH,
  MW,
  checks,
  display,
  front,
  hits,
  journalState,
  live,
  motion,
  pointerState,
  portrait,
  preferences,
  viewState,
} from '../src/app/session.js';
import { mapActive, movingKeys, navigatorLayer, penLayer, scopeRect } from '../src/app/tools.js';
import { trail } from '../src/app/trail.js';
import { byName, easeTo, size, zoomAt } from '../src/app/viewState.js';
import { canvasContext } from '../src/art/drawing.js';

import { initTide, prepareSky } from '../src/poetry/flow.js';
import { renderSpace } from '../src/poetry/folio.js';
import { N, addVerseRegions, catalog, separatePrints } from '../src/poetry/library.js';
import { closeNodes, prepareClose, bootRenderer, typeset } from '../src/app/compositor.js';

if (PREPRESS) canvasContext.ctx = front.getContext('2d');
import { pressFailed, prints, setupPress, pressSeq } from '../src/poetry/scenery.js';
const diagnostics = {
  m0: { visibleCells, preferences, letter, night, atlasState, fieldInk, studio, pick },
  get pressSeq() {
    return pressSeq;
  },
  get loop() {
    return loop;
  },
  get W() {
    return viewState.W;
  },
  get H() {
    return viewState.H;
  },
  get sx() {
    return viewState.sx;
  },
  get sy() {
    return viewState.sy;
  },
  get DPR() {
    return viewState.DPR;
  },
  get vY() {
    return viewState.vY;
  },
  get now() {
    return motion.now;
  },
  get birth() {
    return motion.birth;
  },
  get cam() {
    return motion.cam;
  },
  get dest() {
    return motion.dest;
  },
  get live() {
    return live;
  },
  get deep() {
    return deep;
  },
  get topScene() {
    return topScene;
  },
  get mounted() {
    return mounted;
  },
  get byName() {
    return byName;
  },
  get mx() {
    return pointerState.mx;
  },
  get my() {
    return pointerState.my;
  },
  get mode() {
    return pointerState.mode;
  },
  get closeNodes() {
    return closeNodes;
  },
  get still8() {
    return display.idleFrames;
  },
  get N() {
    return N;
  },
  get marked() {
    return journalState.marked;
  },
  get handwriting() {
    return journalState.handwriting;
  },
  get myLines() {
    return journalState.myLines;
  },
  get floats() {
    return journalState.floats;
  },
  get trail() {
    return trail;
  },
  get checks() {
    return checks;
  },
  get portrait() {
    return portrait;
  },
  get MW() {
    return MW;
  },
  get MH() {
    return MH;
  },
  get catalog() {
    return catalog;
  },
  get storeState() {
    return storeState;
  },
  get mark() {
    return mark;
  },
  get items8() {
    return visibleCandidates;
  },
  get hover() {
    return pointerState.hover;
  },
  get pressFailed() {
    return pressFailed;
  },
  get prints() {
    return prints;
  },
  get drift() {
    return drift;
  },
  get moveUntil() {
    return motion.moveUntil;
  },
  get inkMode() {
    return pointerState.inkMode;
  },
  get zoomAt() {
    return zoomAt;
  },
  get place() {
    return place;
  },
  get render() {
    return display.render;
  },
  get frame() {
    return frame;
  },
  get addVerseRegions() {
    return addVerseRegions;
  },
  get typeset() {
    return typeset;
  },
  get size() {
    return size;
  },
  get minimumZoom() {
    return viewState.minimumZoom;
  },
  get advance8() {
    return reuseGeometry;
  },
  get prepareClose() {
    return prepareClose;
  },
  get clock() {
    return motion.clock;
  },
  get front() {
    return front;
  },
  get scene() {
    return display.scene;
  },
  get T() {
    return T;
  },
};
Object.defineProperties(window, Object.getOwnPropertyDescriptors(diagnostics));
