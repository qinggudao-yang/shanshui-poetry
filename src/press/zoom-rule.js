// Equal spacing on the ruler gives each of the original, non-linear zoom
// stops the same pointer target. Saved ranges are always percentages.
export const zoomStops = [
  42, 45, 50, 55, 60, 65, 70, 75, 80, 85, 90, 95, 100, 110, 120, 135, 150, 175, 200, 225, 250, 300, 350, 400,
  450, 500, 600, 700, 800, 900, 1000, 1100, 1200,
];
const last = zoomStops.length - 1;

/** @param {number[]} indices @param {number} side */
export function stopLimits(indices, side) {
  return side ? [indices[0] + 1, last] : [0, indices[1] - 1];
}

/** @param {number[]} indices @param {number} side @param {number} position */
export function snapStop(indices, side, position) {
  const [low, high] = stopLimits(indices, side);
  return Math.max(low, Math.min(high, Math.round(position)));
}

/** @param {number[]} indices @param {number} position */
export function nearestEnd(indices, position) {
  return position <= (indices[0] + indices[1]) / 2 ? 0 : 1;
}

/** @param {HTMLElement} row @param {string} label @param {(side:number,value:number)=>void} change @param {WheelChoice} wheelChoice */
export function bindZoomRule(row, label, change, wheelChoice) {
  const rail = document.createElement('div'),
    values = document.createElement('div');
  rail.className = 'zoomRail';
  values.className = 'zoomValues';
  values.setAttribute('aria-hidden', 'true');
  /** @type {HTMLElement[]} */
  const thumbs = [];
  /** @type {HTMLElement[]} */
  const numbers = [];
  let indices = [0, last], enabled = true;
  /** @type {{id:number,side:number}|null} */
  let drag = null;

  /** @param {number} side @param {number} position */
  function move(side, position) {
    if (!enabled) return;
    const index = snapStop(indices, side, position);
    if (index !== indices[side]) change(side, zoomStops[index]);
  }
  /** @param {MouseEvent} e */
  function point(e) {
    const box = rail.getBoundingClientRect();
    return ((e.clientX - box.left) / box.width) * last;
  }
  /** @param {number} side @param {number} direction */
  function nudge(side, direction) {
    move(side, indices[side] - direction);
  }
  for (const [side, edge] of ['min', 'max'].entries()) {
    const thumb = document.createElement('span'),
      number = document.createElement('span');
    thumb.className = 'zoomThumb';
    number.className = 'zoomValue';
    thumb.dataset.edge = number.dataset.edge = edge;
    thumb.setAttribute('role', 'slider');
    thumb.setAttribute('aria-label', label + (side ? '最大倍率' : '最小倍率'));
    thumb.onkeydown = (e) => {
      const index = indices[side];
      const position = {
        ArrowRight: index + 1, ArrowUp: index + 1, ArrowLeft: index - 1, ArrowDown: index - 1,
        PageUp: index + 4, PageDown: index - 4, Home: 0, End: last,
      }[e.key];
      if (position === undefined) return;
      e.preventDefault();
      e.stopPropagation();
      move(side, position);
    };
    number.onpointerdown = () => {
      if (enabled) thumb.focus({ preventScroll: true });
    };
    wheelChoice(number, (d) => nudge(side, d));
    rail.append(thumb);
    values.append(number);
    thumbs.push(thumb);
    numbers.push(number);
  }
  row.append(values, rail);
  rail.onpointerdown = (e) => {
    if (!enabled || !e.isPrimary || e.button !== 0) return;
    e.preventDefault();
    const position = point(e), side = nearestEnd(indices, position);
    drag = { id: e.pointerId, side };
    rail.setPointerCapture(e.pointerId);
    thumbs[side].focus({ preventScroll: true });
    rail.dataset.drag = thumbs[side].dataset.edge;
    move(side, position);
  };
  rail.onpointermove = (e) => {
    if (drag?.id === e.pointerId) move(drag.side, point(e));
  };
  rail.onlostpointercapture = () => {
    drag = null;
    delete rail.dataset.drag;
  };
  /** @type {number} */
  let wheelEnd;
  rail.addEventListener('wheel', (e) => {
    wheelEnd = nearestEnd(indices, point(e));
  }, { capture: true, passive: true });
  wheelChoice(rail, (d) => nudge(wheelEnd, d));

  return /** @param {number[]} range @param {boolean} on */ (range, on) => {
    enabled = on;
    indices = range.map((value) => zoomStops.indexOf(value));
    row.dataset.enabled = String(on);
    thumbs.forEach((thumb, side) => {
      const [low, high] = stopLimits(indices, side), value = range[side] + '%';
      rail.style.setProperty('--' + thumb.dataset.edge, (100 * indices[side]) / last + '%');
      thumb.tabIndex = on ? 0 : -1;
      thumb.setAttribute('aria-disabled', String(!on));
      thumb.setAttribute('aria-valuemin', String(zoomStops[low]));
      thumb.setAttribute('aria-valuemax', String(zoomStops[high]));
      thumb.setAttribute('aria-valuenow', String(range[side]));
      thumb.setAttribute('aria-valuetext', value);
      numbers[side].textContent = value;
    });
  };
}
