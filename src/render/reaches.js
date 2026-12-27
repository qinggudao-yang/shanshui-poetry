// Convert the Minkowski difference of the viewport and the world bounds
// to lattice coordinates. A copy is submitted only for intersecting spans.
/** @param {Span[]} spans @param {number} width @param {number} height */
export function reachQueue(spans, width, height) {
  /** @type {ReachRun[]} */
  const runs = [];
  let lo = Infinity, hi = -Infinity, top = Infinity, bot = -Infinity;
  for (const s of spans) {
    const pad = s.pad || 0;
    lo = Math.min(lo, s.lo - pad);
    hi = Math.max(hi, s.hi + pad);
    top = Math.min(top, s.top - pad);
    bot = Math.max(bot, s.bot + pad);
  }
  return /** @param {number} left @param {number} up @param {number} right @param {number} down */ (left, up, right, down, count = spans.length, scale = 1) => {
    const l = (left - hi) / width, r = (right - lo) / width;
    const t = (up - bot) / height, b = (down - top) / height;
    let n = 0;
    for (let i = Math.ceil((3*l + 2*t)/13); i <= (3*r + 2*b)/13; i++)
      for (let j = Math.ceil((3*t - 2*r)/13); j <= (3*b - 2*l)/13; j++) {
        const x = (3*i - 2*j)*width, y = (2*i + 3*j)*height;
        let run;
        for (let k = 0; k < count; k++) {
          const s = spans[k], pad = (s.pad || 0) * scale;
          if (s.lo + x - pad > right || s.hi + x + pad < left ||
              s.top + y - pad > down || s.bot + y + pad < up) {
            run = null;
            continue;
          }
          if (!run) {
            run = runs[n] ??= /** @type {ReachRun} */ ({});
            n++;
            run.x = x;
            run.y = y;
            run.firstRibbon = s.firstRibbon;
            run.firstDust = s.firstDust;
          }
          run.ribbonCount = s.firstRibbon + s.ribbonCount - run.firstRibbon;
          run.dustCount = s.firstDust + s.dustCount - run.firstDust;
        }
      }
    runs.length = n;
    return runs;
  };
}

/** @param {GL} gl */
export function createRunSubmitter(gl) {
  const multi = gl.getExtension('WEBGL_multi_draw');
  let firsts = new Int32Array(64),
    counts = new Int32Array(64);
  return /** @param {WebGLUniformLocation|null} offsetLoc @param {number} mode @param {ReachRun[]} runs @param {keyof RunRange} firstKey @param {keyof RunRange} countKey */ function submitRuns(offsetLoc, mode, runs, firstKey, countKey) {
    if (!runs.length) return;
    if (!multi) {
      let lx = NaN,
        ly = NaN;
      for (const run of runs) {
        const n = run[countKey];
        if (!n) continue;
        if (run.x !== lx || run.y !== ly) {
          gl.uniform2f(offsetLoc, run.x, run.y);
          lx = run.x;
          ly = run.y;
        }
        gl.drawArrays(mode, run[firstKey], n);
      }
      return;
    }
    let i = 0;
    while (i < runs.length) {
      const rx = runs[i].x,
        ry = runs[i].y;
      let k = 0;
      while (i < runs.length && runs[i].x === rx && runs[i].y === ry) {
        const n = runs[i][countKey];
        if (n) {
          if (k === firsts.length) {
            const nf = new Int32Array(k * 2),
              nc = new Int32Array(k * 2);
            nf.set(firsts);
            nc.set(counts);
            firsts = nf;
            counts = nc;
          }
          firsts[k] = runs[i][firstKey];
          counts[k] = n;
          k++;
        }
        i++;
      }
      if (k) {
        gl.uniform2f(offsetLoc, rx, ry);
        multi.multiDrawArraysWEBGL(mode, firsts, 0, counts, 0, k);
      }
    }
  };
}
