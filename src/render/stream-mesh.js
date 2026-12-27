// Each reach has complete strips, including both endpoints. Tangents use
// neighbours from the uncut path, so cutting a run cannot change its normal.
/** @param {Current[]} currents */
export function streamMesh(currents) {
  const spans = [];
  const stride = 20;
  let ribbons = 0, points = 0;
  for (const river of currents) {
    for (const group of river.groups) {
      const { x, y, radius } = group;
      const count = group.strokes.reduce((n, s) => n + 2 * (s.data.length / 5 + 1), 0);
      spans.push({ group, lo: x-radius, hi: x+radius, top: y-radius, bot: y+radius,
        firstRibbon: ribbons, ribbonCount: count, firstDust: points, dustCount: 0 });
      ribbons += count;
    }
    for (const chunk of river.chunks) {
      const { i, n, l, r, u, d } = chunk;
      const span = { river, chunk, ribbonCount: 0, dustCount: 0, lo: l, hi: r, top: u, bot: d, firstRibbon: ribbons, firstDust: points };
      for (const ray of river.rays) {
        if (!ray.dots) ribbons += (n+1)*2;
        if (ray.dots || ray.hero) for (let j = i; j < i+n-1; j++)
          if (ray.hero || ray.seq[5*j+2]) points++;
      }
      span.ribbonCount = ribbons - span.firstRibbon;
      span.dustCount = points - span.firstDust;
      spans.push(span);
    }
  }
  const vertices = new Float32Array((ribbons + points) * stride);
  let k = 0, dot = ribbons * stride;
  // Duplicate the first and last vertex with zero density. Side and width
  // must stay identical, even when the lens bends the centreline.
  /** @param {boolean} first @param {boolean} last */
  function pair(first, last, rate = 1) {
    if (first) {
      vertices.copyWithin(k+stride, k, k+stride);
      vertices[k+3] = 0;
      k += stride;
    }
    vertices.copyWithin(k+stride, k, k+stride);
    vertices[k+14] = rate;
    vertices[k+stride+14] = -rate;
    if (first) vertices[k-stride+14] = rate;
    k += stride*2;
    if (last) {
      vertices.copyWithin(k, k-stride, k);
      vertices[k+3] = 0;
      k += stride;
    }
  }
  for (const span of spans) {
    if ('group' in span) {
      const g = span.group;
      const kind = g.kind === 'glint' ? 4 : g.kind === 'fold' ? 5 : 6;
      for (const { data, phase, width } of g.strokes) {
        for (let j = 0; j < data.length; j += 5) {
          const a = Math.max(0,j-5), b = Math.min(data.length-5,j+5);
          vertices.set([g.x+data[j],g.y+data[j+1],width,data[j+2],
            data[j+3],data[j+4],g.c,g.s, phase,g.rate,g.span,0,
            data[b]-data[a],data[b+1]-data[a+1],0,kind,
            data[b+3]-data[a+3],data[b+4]-data[a+4],0,0], k);
          pair(j === 0, j+5 === data.length);
        }
      }
    } else {
      const { p, idx, kind, speed, rays } = span.river;
      const rate = .24 + .046 * Math.sin(2.4 * idx);
      const { i, n } = span.chunk, end = i+n-1;
      for (const r of rays) {
        const v = r.seq;
        for (let j = i; j <= end; j++) {
          const o = j*5, a = Math.max(0,j-1), b = Math.min(p.length-1,j+1);
          const x = v[o], y = v[o+1], dx = v[o+3], dy = v[o+4];
          span.lo = Math.min(span.lo, x-Math.abs(dx));
          span.hi = Math.max(span.hi, x+Math.abs(dx));
          span.top = Math.min(span.top, y-Math.abs(dy));
          span.bot = Math.max(span.bot, y+Math.abs(dy));
          if (r.dots && (!v[o+2] || j === end)) continue;
          const at = r.dots ? dot : k;
          vertices.set([x,y,r.w,v[o+2], dx,dy,r.sin[j],r.cos[j],
            p[j].s-r.delay,speed*r.current,r.repeat,r.spread,
            v[b*5]-v[a*5],v[b*5+1]-v[a*5+1],rate,kind,
            v[b*5+3]*r.sin[b]-v[a*5+3]*r.sin[a],v[b*5+4]*r.sin[b]-v[a*5+4]*r.sin[a],
            v[b*5+3]*r.cos[b]-v[a*5+3]*r.cos[a],v[b*5+4]*r.cos[b]-v[a*5+4]*r.cos[a]], at);
          // Store signed phase rate as the side, leaving the dot type explicit.
          if (r.dots) {
            vertices[at+2] = -rate;
            dot += stride;
            continue;
          }
          if (r.hero && j < end) {
            vertices.copyWithin(dot,k,k+stride);
            vertices[dot+2] = p[j].t > .02 && p[j].t < .98 ? rate : 0;
            vertices.set([v[o+5],v[o+6],v[o+7],kind,
              v[o+8],v[o+9],p[b].s-p[j].s,0], dot+12);
            dot += stride;
          }
          pair(j === i, j === end, rate);
        }
      }
    }
    if (k !== (span.firstRibbon + span.ribbonCount)*stride ||
        dot !== (ribbons + span.firstDust + span.dustCount)*stride)
      throw new Error('Invalid stream range');
    span.firstDust += ribbons;
  }
  return { vertices, spans };
}
