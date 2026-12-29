import { required } from '../shared/required.js';
import { preferences, $ } from '../app/session.js';
import { atlasConfig } from './atlas.js';
import { pairings, pressRoles, fontLibrary } from '../edition/font.js';
import { ensureFace } from './faces.js';
import { topScene, mounted } from '../app/depth-state.js';
import { activeSheet, inkSlot } from './composition.js';
import { min, clamp } from '../shared/math.js';
import { textsInWorld } from '../edition/library.js';
import { copy } from '../edition/copy.js';
import { typeOptics } from './optics.js';
import { T } from '../art/paint.js';
import { studio, permanentFont } from './studio-state.js';

/** @type {((range:number[],on:boolean)=>void)[]} */
const zoomRules = [];

function genreSample() {
  const host = $('leafSample'),
    v = preferences.pageVertical;
  const a = topScene()?.a,
    p = a?.l === 1 ? a : examplePoem(),
    plan = activeSheet(p);
  // Draw the proof from the actual ink runs, including optical corrections,
  // punctuation, horizontal indentation and the current scroll position.
  const w = host.clientWidth,
    h = host.clientHeight;
  if (w < 1 || h < 1) return;
  const page = topScene(),
    ref = page?.a === p ? page.reference || 0 : 0;
  const focus = plan.cells[ref]?.row || 0;
  const rows = plan.lines;
  const n = min(rows.length, Math.max(1, Math.floor((v ? w - 12 : h - 18) / 24)));
  const first = clamp(focus - Math.floor(n * 0.5), 0, rows.length - n),
    end = first + n;
  const along = Math.max(...rows.slice(first, end).map((r) => r.run)) * plan.pitch;
  const across = (rows[end - 1].cross - rows[first].cross + 1.26) * plan.size;
  const width = v ? across : along,
    height = v ? along : across;
  const scale = min((w - 13) / width, (h - 18) / height, 22 / plan.size);
  const x = v ? plan.right - rows[first].cross * plan.size - width : plan.left;
  const y = v ? plan.top : plan.top + rows[first].cross * plan.size;
  const ratio = Math.max(1.5, window.devicePixelRatio || 1);
  const canvas = host.querySelector('canvas') || document.createElement('canvas');
  canvas.style.cssText = 'position:absolute;inset:0;width:100%;height:100%';
  canvas.width = Math.round(w * ratio);
  canvas.height = Math.round(h * ratio);
  const g = required(canvas.getContext('2d'), '2D context');
  g.scale(ratio, ratio);
  g.translate((w - width * scale) / 2, (h - height * scale) / 2);
  g.scale(scale, scale);
  g.translate(-x, -y);
  for (const c of plan.runs)
    if (c.row >= first && c.row < end)
      inkSlot(g, { ...c, size: plan.size, pitch: c.pitch ?? plan.pitch, role: 0 }, v);
  canvas.textContent = rows
    .slice(first, end)
    .map((r) => r.text)
    .join(' ');
  if (canvas.parentElement !== host) host.replaceChildren(canvas);
  $('showExample').textContent = a?.l === 1 ? '返回卷面' : '试读 · ' + p.n;
}

function examplePoem() {
  return textsInWorld.find((a) => a.uid === 'poem/20803') || textsInWorld[0];
}

/** @param {string} id @param {number} index */
function deskCheck(id, index) {
  [...$(id).children].forEach((b, i) => b.setAttribute('aria-pressed', String(i === index)));
}

function syncStudio() {
  if (!$('studio') || $('studio').hidden) return;
  const p = preferences;
  deskCheck('deskTabs', ['map', 'type', 'page'].indexOf(studio.tab));
  $('deskMap').hidden = studio.tab !== 'map';
  $('deskType').hidden = studio.tab !== 'type';
  $('deskPage').hidden = studio.tab !== 'page';
  deskCheck('views', studio.mode);
  deskCheck('mapDir', +p.mapVertical);
  deskCheck('atmos', +p.atmosphere);
  $('applyMine').disabled = !studio.mine;
  $('lookAtMap').hidden = !mounted();
  if (studio.tab === 'map') {
    [...$('layers').children].forEach((row, i) => {
      const on = !!(atlasConfig.mask & (1 << i)),
        r = atlasConfig.ranges[i];
      row.firstElementChild?.setAttribute('aria-pressed', String(on));
      zoomRules[i](r, on);
    });
  } else if (studio.tab === 'type') {
    $('sampleNow').textContent = topScene()?.a.l === 1 ? '返回卷面' : '试读 · ' + examplePoem().n;
    deskCheck(
      'pairings',
      pairings.findIndex((a) => pressRoles.every(([k], i) => a[i + 1] === permanentFont(k))),
    );
    [...$('deskRoles').children].forEach((b, i) => {
      const face = fontLibrary[permanentFont(pressRoles[i][0])];
      b.setAttribute('aria-current', String(studio.role === i));
      if (b.lastChild) b.lastChild.textContent = face.label;
    });
    const poem = topScene()?.a,
      sample = poem?.l === 1 ? poem : examplePoem();
    const glyphs = [sample.p.n, sample.n, sample.k[0]?.n || copy.title];
    const text = Array.from(glyphs[[0, 1, 2, 1, 0, 2][studio.role]]).slice(0, 3).join('');
    for (const b of $('letterChoice').children) {
      const sample = b.firstElementChild;
      if (!(b instanceof HTMLElement) || !(sample instanceof HTMLElement) || !b.dataset.key) continue;
      const key = b.dataset.key;
      const selected = key === permanentFont(pressRoles[studio.role][0]);
      b.setAttribute('aria-pressed', String(selected));
      if (selected && !sample.style.fontFamily)
        ensureFace(key).then(ok => { if (ok) sample.style.fontFamily = fontLibrary[key].family; });
      if (sample.textContent !== text) sample.textContent = text;
      const heading = studio.role === 1 || studio.role === 3;
      const optical = typeOptics(b.dataset.key, false, T.light, heading ? 1 : 0);
      sample.style.fontSize = 22 * optical.size + 'px';
    }
  } else {
    deskCheck('pageDir', +p.pageVertical);
    $('lineStyle').children[1].textContent = p.pageVertical ? '每句一列' : '每句一行';
    deskCheck('lineStyle', ['auto', 'clause', 'text'].indexOf(p.settingLines));
    $('verseScale').style.setProperty('--mark', ((p.verseScale - 75) / 60) * 100 + '%');
    $('verseScale').value = String(p.verseScale);
    $('scaleDefault').textContent = p.verseScale + '%';
    genreSample();
  }
}

function measureDesk() {
  const host = $('studio');
  studio.inset = host.hidden ? 0 : host.offsetLeft + host.offsetWidth + 16;
}

export { measureDesk, syncStudio, genreSample, zoomRules, examplePoem };
