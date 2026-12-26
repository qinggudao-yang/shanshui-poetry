import { $, motion, preferences, viewState } from './session.js';
import { zoomAt } from './viewState.js';
import { mounted } from './depth-state.js';
import { setHover } from './hover.js';

// Reveal a single margin at a time. The canvas keeps the rest of each edge.
/** @type {HTMLElement|null} */
let open = null;
/** @type {number} */
let timer;
/** @param {HTMLElement|null} next */
function show(next) {
  clearTimeout(timer);
  if (next === open) return;
  if (open) {
    open.querySelector('.notes')?.setAttribute('hidden', '');
    open.querySelector('.moreInk')?.setAttribute('aria-expanded', 'false');
    delete open.dataset.open;
  }
  open = next;
  if (next) {
    next.dataset.open = '';
    next.querySelector('.notes')?.removeAttribute('hidden');
    next.querySelector('.moreInk')?.setAttribute('aria-expanded', 'true');
  }
}

// Both natural drag directions point into the screen from the lower right.
// Lock once, then measure from the origin so reversing a drag is exact.
function mountainZoom() {
  const peak = $('panorama');
  /** @type {(XY & {id:number,z:number,vertical?:boolean})|null} */
  let grip = null,
    dragged = false;
  peak.addEventListener('pointerdown', (e) => {
    if (!e.isPrimary || e.button !== 0) return;
    dragged = false;
    if (mounted()) return;
    grip = { id: e.pointerId, x: e.clientX, y: e.clientY, z: motion.dest.z };
    peak.setPointerCapture(e.pointerId);
  });
  peak.addEventListener('pointermove', (e) => {
    if (!grip || grip.id !== e.pointerId || mounted()) return;
    const dx = e.clientX - grip.x,
      dy = grip.y - e.clientY;
    if (!dragged) {
      if (Math.max(Math.abs(dx), Math.abs(dy)) < 8) return;
      dragged = true;
      grip.vertical = Math.abs(dy) >= Math.abs(dx);
      peak.classList.add('measuring');
      setHover(null);
    }
    const d = grip.vertical ? dy : dx;
    const travel = Math.max(0, Math.abs(d) - 7) * Math.sign(d);
    zoomAt(viewState.W / 2, viewState.vY, (grip.z * 2 ** (travel / 92)) / motion.dest.z);
    peak.dataset.scale = Math.round(motion.dest.z * 100) + '%';
  });
  peak.addEventListener('lostpointercapture', (e) => {
    if (e.pointerId !== grip?.id) return;
    grip = null;
    peak.classList.remove('measuring');
    delete peak.dataset.scale;
    if (!peak.parentElement?.matches(':hover')) show(null);
  });
  peak.addEventListener(
    'click',
    (e) => {
      if (dragged && e.detail) {
        e.stopImmediatePropagation();
        dragged = false;
      }
    },
    true,
  );
}
export function applyCorners() {
  show(null);
  const root = document.documentElement;
  root.dataset.corners = preferences.cornerMode;
  root.style.setProperty('--corner-size', String(preferences.cornerScale));
  root.style.setProperty('--corner-zone', preferences.cornerZone + 'px');
}

export function bindCorners() {
  applyCorners();
  mountainZoom();
  for (const corner of document.querySelectorAll('.corner')) {
    const toggle = corner.querySelector('.moreInk');
    if (!(corner instanceof HTMLElement) || !(toggle instanceof HTMLElement)) continue;
    let pinned = false;
    corner.addEventListener('pointerenter', (e) => {
      if (e.pointerType === 'mouse' && !e.buttons) {
        pinned = false;
        show(corner);
      }
    });
    corner.addEventListener('pointerleave', (e) => {
      if (e.pointerType !== 'mouse' || open !== corner || corner.matches(':has(:focus-visible)')) return;
      timer = setTimeout(() => show(null), 145);
    });
    toggle.addEventListener('click', (e) => {
      // Mouse entry already reveals the tools. A first mouse click keeps
      // them visible until the pointer leaves. Touch and keyboard toggle.
      const close = open === corner && (e.pointerType !== 'mouse' || pinned);
      pinned = !close;
      show(close ? null : corner);
    });
    corner.addEventListener('focusin', (e) => {
      if (e.target instanceof Element && e.target.matches(':focus-visible')) show(corner);
    });
    corner.addEventListener('focusout', (e) => {
      if (open === corner && !(e.relatedTarget instanceof Node && corner.contains(e.relatedTarget)) && !corner.matches(':hover')) show(null);
    });
    corner.addEventListener('click', (e) => {
      if (e.target instanceof Node && toggle.contains(e.target)) return;
      if (e.detail && !corner.parentElement?.inert)
        $('front').focus({ preventScroll: true });
      if (e.pointerType === 'touch' || corner.parentElement?.inert) show(null);
    });
  }
  document.addEventListener(
    'pointerdown',
    (e) => {
      if (open && !(e.target instanceof Node && open.contains(e.target))) show(null);
    },
    true,
  );
  document.addEventListener(
    'keydown',
    (e) => {
      if (!open) return;
      if (e.key === 'Escape' && !document.querySelector('.chrome[inert]')) {
        const consume = open.contains(document.activeElement);
        const toggle = open.querySelector('.moreInk');
        if (consume && toggle instanceof HTMLElement) toggle.focus({ preventScroll: true });
        show(null);
        if (consume) {
          e.preventDefault();
          e.stopPropagation();
        }
      } else if (!(e.target instanceof Node && open.contains(e.target)) && !['Shift', 'Tab'].includes(e.key)) show(null);
    },
    true,
  );
  window.addEventListener('blur', () => show(null));
}
