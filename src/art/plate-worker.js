import { carvePlate } from './river-print.js';

/** @type {(event:MessageEvent<PlateRequest>)=>void} */
self.onmessage = ({ data: { id, p, seq, pal } }) => {
  const c = new OffscreenCanvas(1, 1);
  const plate = carvePlate(p, c, pal);
  const bitmap = c.transferToImageBitmap();
  postMessage({ id, seq, p: plate, bitmap }, { transfer: [bitmap] });
};
