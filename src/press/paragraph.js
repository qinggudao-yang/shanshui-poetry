import { clamp } from '../shared/math.js';
import sectionStarts from '../../data/section-breaks.json' with { type: 'json' };
export { readingText, scanBook, markWidth, lyricMeasure };
// A mark belongs to its preceding character. Offsets i,j keep the map's
// original sentence identity even if a line turns inside that sentence.
/** @param {PoemNode} poem */
function readingText(poem) {
  const k = poem.k;
  if (poem.prose?.length) return proseText(poem);
  const breaks = sectionStarts[poem.uid] || (poem.split ? [poem.split] : []);
  const count = k.reduce((n, c) => n + c.n.length, 0);
  const even = k.length % 2 === 0 && k.length >= 2 && k.every((c) => c.n.length === k[0].n.length);
  const dot = poem.n.includes('·'),
    tone = poem.n.split('·')[0];
  const song =
    breaks.length > 0 ||
    (dot && poem.p.era === '元' && !/·其/.test(poem.n)) ||
    (dot && !even && !/·其/.test(poem.n) && /^(宋|五代|金|清|明)$/.test(poem.p.era)) ||
    (/^(调笑令|忆江南|宫中调笑|潇湘神|梦江南|更漏子|酒泉子|菩萨蛮|南歌子|玉楼春|荷叶杯|诉衷情|长命女|长相思|生查子|采莲子|阳关曲|木兰花|鼓笛令|点绛唇|渔歌子|西溪子|河传|望江南|玉蝴蝶|摘得新)$/.test(
      tone,
    ) &&
      !/·其/.test(poem.n));
  const paired = !song && even && k[0].n.length <= 7;
  const longPairs = paired && k.length >= 20 && k[0].n.length <= 5;
  const sections = [];
  let first = 0;
  for (const last of [...breaks, k.length]) {
    if (last <= first || last > k.length) continue;
    const letters = [];
    for (let i = first; i < last; i++) {
      const a = k[i];
      for (let j = 0; j < a.n.length; j++)
        letters.push({ i, j, ch: a.n[j], end: j === a.n.length - 1 ? a.end : '' });
    }
    sections.push(letters);
    first = last;
  }
  return { sections, count, paired, song, longPairs };
}
const STOP = /[，。；：、？！]/;
/** @param {PoemNode} poem */
function proseText(poem) {
  const sections = [];
  let count = 0;
  for (const paragraph of poem.prose ?? []) {
    /** @type {ReadingChar[]} */
    const letters = [];
    for (const ch of paragraph) {
      if (/\s/.test(ch)) continue;
      if (STOP.test(ch) && letters.length) {
        letters[letters.length - 1].end += ch;
        continue;
      }
      const i = Math.min(poem.k.length - 1, letters.length ? letters[letters.length - 1].i : 0);
      letters.push({ i, j: letters.length, ch, end: '' });
      count++;
    }
    if (letters.length) sections.push(letters);
  }
  if (!sections.length) sections.push([{ i: 0, j: 0, ch: poem.n[0] || '文', end: '' }]);
  return { sections, count: Math.max(count, 1), paired: false, song: false, longPairs: false };
}
/** @param {string} end @param {boolean} v */
function markWidth(end, v) {
  return !end
    ? 0
    : /[？！]/.test(end)
      ? v
        ? 0.84
        : 0.68
      : /[，、]/.test(end)
        ? v
          ? 0.38
          : 0.53
        : v
          ? 0.48
          : 0.63;
}
/** @param {string} end @param {boolean} v */
function endSpace(end, v) {
  return !end ? 0 : /[！？]/.test(end) ? 0.62 : v ? 0.08 : 0.23;
}
// Horizontal lyrics have one measure shared by all stanzas. Walk forward
// by glyph, including its attached punctuation; never pull a clause back.
/** @param {ReadingChar[]} chars @param {number} cap @param {number} indent */
function fullLines(chars, cap, indent) {
  const to = new Int32Array(chars.length);
  for (let i = 0; i < chars.length; i = to[i]) {
    let advance = i ? 0 : indent,
      squeeze = 0;
    for (let j = i; j < chars.length; j++) {
      const end = chars[j].end;
      if (j > i && advance + 1 + endSpace(end, false) > cap + squeeze + 0.001) break;
      to[i] = j + 1;
      advance += 1 + markWidth(end, false);
      if (end) squeeze += /[！？]/.test(end) ? 0.02 : 0.093;
    }
  }
  return to;
}
// If a stanza strands only a few characters, change the common measure,
// never the local break. Full rows still reach the same right edge.
/** @param {ReadingChar[][]} sections @param {number} preferred @param {number} ceiling */
function lyricMeasure(sections, preferred, ceiling) {
  const base = Math.min(preferred, ceiling);
  let best = base,
    score = Infinity;
  for (const delta of [0, 0.5, -0.5, 1, -1, 1.5, -1.5, 2, -2, 2.5, -2.5, 3, -3, 3.5, -3.5]) {
    const cap = base + delta;
    if (cap > ceiling || cap < Math.min(14, base)) continue;
    let penalty = Math.abs(delta);
    for (const chars of sections) {
      const to = fullLines(chars, cap, 2);
      let start = 0;
      while (to[start] < chars.length) start = to[start];
      if (start) penalty += Math.max(0, Math.min(6, cap * 0.32) - (chars.length - start)) ** 2;
    }
    if (penalty < score) {
      score = penalty;
      best = cap;
    }
    if (score <= Math.abs(delta)) break;
  }
  return best;
}
// Verse and traditional columns prefer turns at pauses.
/** @param {ReadingChar[]} chars @param {number} cap @param {number} indent @param {boolean} v @param {string} style @param {number} stride */
function verseLinesAtPauses(chars, cap, indent, v, style, stride) {
  const n = chars.length,
    to = new Int32Array(n),
    cost = new Float64Array(n + 1);
  for (let i = n - 1; i >= 0; i--) {
    let best = Infinity,
      len = i === 0 ? indent : 0,
      slack = 0;
    for (let j = i; j < n; j++) {
      const c = chars[j],
        end = c.end,
        tail = j + 1 === n;
      len += 1;
      const run = len + endSpace(end, v);
      if (run > cap + slack + 0.03 && j > i) break;
      const turn = tail || !!end;
      const range = c.i - chars[i].i + 1;
      if (stride && range > stride) break;
      const canTurn =
        turn || (!stride && style === 'text' && j > i && c.j >= 1 && j + 2 < n && chars[j + 2].i === c.i);
      if (canTurn) {
        const rem = Math.max(0, cap - run) / cap;
        let val = cost[j + 1] + 1.55 + rem * rem * (tail ? 3.35 : 11);
        if (!turn) val += style === 'text' ? 0.32 : 6.4;
        if (!tail && /[、：]/.test(end)) val += 1.2;
        if (!tail && /[，；]/.test(end)) val += 0.23;
        if (tail && i && j - i < 3) val += 4.2;
        // Keep a final pair intact if an earlier pause gives comparable fit.
        if (tail && i && j - i < 6 && /[，、]/.test(chars[i - 1].end)) val += 1.1;
        if (stride > 1 && !tail && range % stride) val += 9;
        if (stride > 1 && range % 2) val += 12;
        if (val < best) {
          best = val;
          to[i] = j + 1;
        }
      }
      if (end) {
        len += markWidth(end, v);
        slack += /[！？]/.test(end) ? 0.02 : v ? 0.065 : 0.093;
        if (stride === 1) break;
      }
    }
    // At the largest reader size a single clause can exceed the measure.
    if (!to[i]) {
      let j = i + 1;
      while (j < n && !chars[j - 1].end) j++;
      to[i] = j;
      best = cost[j] + 10;
    }
    cost[i] = best;
  }
  return to;
}
/** @param {ReadingChar[]} chars @param {number} cap @param {number} indent @param {boolean} v @param {string} style @param {number} stride */
function fitParagraph(chars, cap, indent, v, style, stride) {
  const fill = style === 'flow';
  const n = chars.length,
    to = fill ? fullLines(chars, cap, indent) : verseLinesAtPauses(chars, cap, indent, v, style, stride);
  const rows = [];
  for (let i = 0, j; i < n; i = j) {
    j = to[i];
    const a = chars.slice(i, j),
      last = a[a.length - 1];
    const row = /** @type {ReadingRow} */ ({
      indent: i === 0 ? indent : 0,
      text: '',
      from: a[0].i,
      to: last.i + 1,
      pieces: /** @type {Piece[]} */ ([]),
      stanza: false,
    });
    for (const c of a) {
      let p = row.pieces.at(-1);
      if (!p || p.i !== c.i) row.pieces.push((p = { i: c.i, start: c.j, text: '', end: '' }));
      p.text += c.ch;
      p.end = c.end;
      row.text += c.ch + c.end;
    }
    let marks = 0,
      width = row.indent + a.length;
    for (const p of row.pieces.slice(0, -1)) {
      width += markWidth(p.end, v);
      marks++;
    }
    const protrude = endSpace(last.end, v);
    // Only adjust the empty side of an interior mark. The last line is loose.
    const diff = cap - width - protrude;
    row.adjust =
      marks && (j < n || diff < 0) ? clamp(diff / marks, -(v ? 0.065 : 0.093), stride ? 0 : 0.072) : 0;
    row.run = width + row.adjust * marks + protrude;
    // Share the remaining fraction of a square across the full line.
    // Keep the first glyph on the same left edge and leave the last line loose.
    if (fill && j < n && a.length > 1) {
      row.tracking = clamp((cap - row.run) / (a.length - 1), 0, 0.06);
      row.run += row.tracking * (a.length - 1);
    }
    rows.push(row);
  }
  return rows;
}
/** @param {ReturnType<typeof readingText>} book @param {boolean} v @param {number} cap @param {string} style */
function scanBook(book, v, cap, style) {
  const rows = [];
  const pair = book.paired && style === 'auto';
  const doublePair =
    !v && book.longPairs && cap >= book.sections[0].filter((c) => c.i === 0).length * 4 + 1.9;
  const stride =
    style === 'clause' ? 1 : pair ? (v && book.sections[0][book.sections[0].length - 1].i < 8 ? 1 : doublePair ? 4 : 2) : 0;
  for (const chars of book.sections) {
    const flow = !v && book.song && style !== 'clause';
    const block = fitParagraph(chars, cap, flow ? 2 : 0, v, flow ? 'flow' : style, stride);
    // Preserve the break as a structural cue in the preview and full page.
    if (stride === 4)
      for (const r of block) {
        if (r.pieces.length > 2) {
          r.pieces[1].after = 0.32;
          r.run += 0.32;
        }
      }
    if (rows.length) block[0].stanza = true;
    rows.push(...block);
  }
  return rows;
}
