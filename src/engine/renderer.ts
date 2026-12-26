/** Backend selection must happen before the scene canvas is committed to a context. */
export const options = {
  alpha: false,
  antialias: false,
  depth: false,
  stencil: false,
  powerPreference: 'high-performance',
} as const;
export function atlasFits(width: number, height: number, limit: number) {
  return width > 0 && height > 0 && width <= limit && height <= limit;
}
export function createSurface(
  canvas: HTMLCanvasElement,
  limit: number,
  atlas: { width: number; height: number },
) {
  if (!atlasFits(atlas.width, atlas.height, limit)) {
    // A canvas with a WebGL context cannot become a 2D canvas. Keep the front
    // layer (all input handlers) and replace only the noninteractive background.
    const fresh = canvas.cloneNode(false) as HTMLCanvasElement;
    fresh.width = canvas.width;
    fresh.height = canvas.height;
    canvas.replaceWith(fresh);
    return fresh;
  }
  return canvas;
}
export function decodeAlpha(alpha: Uint8Array, width: number, height: number) {
  const tile = document.createElement('canvas');
  tile.width = width;
  tile.height = height;
  const g = tile.getContext('2d');
  if (!g) throw Error('Cannot create a fallback atlas');
  const img = g.createImageData(width, height);
  img.data.fill(255);
  for (let i = 0; i < alpha.length; i++) img.data[4 * i + 3] = alpha[i];
  g.putImageData(img, 0, 0);
  return tile;
}
