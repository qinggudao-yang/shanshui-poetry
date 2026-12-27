import { pointerState, viewState } from '../app/session.js';
import { createStrokes } from '../render/water.js';

export const strokes = createStrokes(pointerState, viewState);
export const { bead, commitStroke, draft, tide } = strokes;
