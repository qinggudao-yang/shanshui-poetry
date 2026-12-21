function frame(ms) {
  now = ms;
  delta = clamp((now - last) * 0.001, 0.001, 0.052);
  last = now;
  // The reading surface stays at rest while the trail is open.
  if(mode==='trail' && trail.frozen){requestAnimationFrame(frame);return;}
  if(mode==='trail') trail.frozen=true;
  if (!paused) clock += delta;

  tickDepth();
  edgeTick();
  if (flash && (paused || now - flash.t > 812 || drift.active || gesture || drag || moveUntil > now))
    flash = null;
  movingKeys();
  const direct = (drag?.moved && (drag.mode === 'pan' || drag.mode === 'explore')) || gesture;
  const pace = direct ? Infinity : peek ? 29 : 34;
  // 在屏幕位移空间插值，保证滚轮靠近时指向的世界坐标不漂移。
  let z0 = cam.z,
    z1 = blend(z0, dest.z, pace);
  for (let p of ['x', 'y']) {
    cam[p] = mix(cam[p], dest[p], ((paused ? 1 : easeTo(pace)) * dest.z) / z1);
    if (abs(cam[p] - dest[p]) * z1 * max(sx, sy) < 0.03) cam[p] = dest[p];
  }
  cam.z = abs(z1 - dest.z) < 0.00021 ? dest.z : z1;
  if(!advance8()){place();prepareClose()}
  render();
  ctx.clearRect(0, 0, W, H);
  hits.length = 0;
  groundLayer();

  renderSpace();

  drawHover();
  scopeRect();
  navigatorLayer();
  penLayer();
  pinsLayer();

  edgeMark();
  if ($('map').classList.contains('on') !== mapActive()) $('map').classList.toggle('on', mapActive());
  let label = Math.round(cam.z * 100) + '%';
  if ($('home').textContent !== label) $('home').textContent = label;
  requestAnimationFrame(frame);
}
// 鼠标点过工具栏后将键盘控制权还给画布，保留键盘用户的按钮焦点。
document.querySelectorAll('.chrome button').forEach((btn) =>
  btn.addEventListener('click', (e) => {
    if (e.detail && !mode) front.focus({ preventScroll: true });
  }),
);
async function init() {
  size();

  addVerseRegions();
  separatePrints();
  indexMap();
  initIndex();atlas=await typeset();
  render = bootRenderer();
  setupPress();
  loadState();

  initTide();
  prepareSky();
  installCurrent();
  updateBar();
  birth = last = performance.now();
  frame(birth);

  $('splash').style.opacity = 0;
  setTimeout(() => ($('splash').hidden = true), 600);
}
init().catch(e=>{
  $('splash').textContent = '无法绘制　' + e.message;
  throw e;
});
