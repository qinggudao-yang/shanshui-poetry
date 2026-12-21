// A visit stores IDs and camera coordinates, never textures or a second copy of the book.
// Kept in this tab only. Browser history, saved marks and the reading position are separate.
const trail = { entries: [], index: -1, pick: -1, capacity: 40 };
function takeVista(){
  const path = syncDepthStore(), pos = {...dest};
  const last = path?.pages.at(-1), a = last && N[last[0]];
  let title, caption, by, key;
  if(a){
    const other = N[path.pair?.[0]];
    title = a.n;
    by = a.l===2 ? a.era+' · '+a.k.length+' 篇' : a.p.n;
    if(other) by = '并读 · ' + other.n;
    key = [a.id,other?.id??'',+path.clean].join('/');
    if(a.l===2) caption = a.k.slice(last[3]*10,last[3]*10+3).map(p=>p.n).join('　');
    else{
      const f=topScene(), plan=computeFolds(a,f.wasNarrow??(W<785||H>W*1.04));
      const range=plan.folds[f.fold] || plan.folds[0];
      const row=f.selected>=range[0]&&f.selected<range[1] ? f.selected : range[0];
      caption=f.mask ? '背诵中' : a.k[row].q;
      if(plan.folds.length>1) by+=' · '+(plan.stanzaTabs?(f.fold>0?'下阕':'上阕'):cnNum(max(0,f.fold)+1)+'叠');
    }
  } else {
    const local = domains.map(a=>{
      const p=closestPointTo(a.x,a.y,pos.x,pos.y);
      return {a,dist:hypot(p.x-pos.x,p.y-pos.y)};
    }).sort((a,b)=>a.dist-b.dist);
    title=pos.z<.56?'远景':'漫游';
    by=local[0].a.n+'一带';
    caption=local.slice(0,4).map(it=>it.a.n).join('　·　');
    key='map';
  }
  const extra=f=>f&&({narrow:f.wasNarrow,segment:f.segment,mask:f.mask});
  return {key,title,by,caption,path,pos,active:extra(topScene()),left:extra(deep.pair),
    far:deep.save,returnAt:returnCamera&&{...returnCamera}};
}
function rememberVista(){
  const {entries,index}=trail;
  const v=takeVista(), old=entries[index];
  if(old && old.key===v.key && (v.path ||
       (abs(v.pos.z-old.pos.z)<.05 && hypot(v.pos.x-old.pos.x,v.pos.y-old.pos.y)*v.pos.z<90))){
    entries[index]=v;
    return;
  }
  // A fork keeps previously read pages in the scroll.
  entries.push(v);
  if(entries.length>trail.capacity) entries.shift();
  trail.index=entries.length-1;
}
function pageExtras(f,obj){
  if(f&&obj) Object.assign(f,{wasNarrow:obj.narrow,segment:obj.segment,mask:obj.mask});
}
function restoreVista(index){
  const v=trail.entries[index];if(!v)return;
  closePanel();stopDrift();setHover(null);clearDepth(false);arrows.clear();
  trail.index=index;
  dest={...v.pos};constrain(dest);
  // A long jump or a jump across the wrap must not fly over unrelated poems.
  cam={...dest};moveUntil=now+130;deep.replacing=false;
  restorePage(v.path);
  deep.resting=deep.clean?1:0;
  deep.save=v.far;returnCamera=v.returnAt&&{...v.returnAt};
  pageExtras(topScene(),v.active);pageExtras(deep.pair,v.left);
  if(mounted())requestPlate(topScene().a);
  if(deep.pair)requestPlate(deep.pair.a);
  hideNames=false;showingMap=null;
  updateBar();scheduleSave();
}
function stepTrail(delta){
  rememberVista();
  const next=trail.index+delta;
  if(!trail.entries[next])return toast(delta<0?'已到最初一处':'已到最近一处');
  restoreVista(next);
}
function pairable(v){
  const a=N[v?.path?.pages.at(-1)?.[0]], f=topScene();
  return f?.a.l===1 && a?.l===1 && a!==f.a && !f.mask && !v.active?.mask;
}
function compareVista(){
  const v=trail.entries[trail.pick];if(!pairable(v))return;
  const [id,row,fold]=v.path.pages.at(-1);
  closePanel();stopDrift();setHover(null);arrows.clear();
  deep.pair=Object.assign(makeScene(N[id],row),{fold});
  pageExtras(deep.pair,v.active);
  deep.clean=false;
  requestPlate(N[id]);hits.length=0;
  updateBar();scheduleSave();
}
function endTrail(){
  $('panel').classList.remove('tracing');
  $('box').removeAttribute('aria-labelledby');
  trail.resize?.disconnect();
  trail.resize=null;
  trail.frozen=false;
  trail.pick=-1;
}
function selectVista(i,scroll=true){
  if(!trail.entries[i])return;
  trail.pick=i;
  const items=$('stops').children,active=items[i];
  for(let j=0;j<items.length;j++){
    items[j].setAttribute('aria-pressed',String(j===i));
    items[j].tabIndex=j===i?0:-1;
  }
  if(scroll) active.scrollIntoView({block:'nearest',inline:'center',behavior:'instant'});
  const v=trail.entries[i];
  $('trailLabel').textContent=v.by+'　·　'+v.title;
  $('trailQuote').textContent=v.caption;
  $('trailCompare').hidden=!pairable(v);
  $('trailEarlier').disabled=i===0;$('trailLater').disabled=i===items.length-1;
}
function trailKey(e,key){
  if(key==='y'){e.preventDefault();closePanel();return true}
  if(key==='enter' && !['trailCompare','trailClear','cancel','trailEarlier','trailLater'].includes(e.target.id)){
    e.preventDefault();restoreVista(trail.pick);return true;
  }
  if(key==='c'){e.preventDefault();compareVista();return true;}
  const d=key==='j'||key==='arrowleft'?-1:key==='k'||key==='arrowright'?1:0;
  if(!d)return false;
  e.preventDefault();selectVista(clamp(trail.pick+d,0,trail.entries.length-1));
  $('stops').children[trail.pick].focus({preventScroll:true});return true;
}
function openTrail(){
  if(mode||drag||drawing||peek)return;
  if(inkMode||connect)return toast("请先收笔或结束连线");
  rememberVista();stopDrift();arrows.clear();
  panel('trail','<h2 id="trailTitle">回游</h2><button id="trailClear">清空足迹</button>',
    '<div class="pass"><button id="trailEarlier" aria-label="上一处">‹</button><div id="trailPaper"><div id="mountains"><canvas aria-hidden="true" id="ridge"></canvas><div id="stops" role="group" aria-label="选择足迹"></div></div></div><button id="trailLater" aria-label="下一处">›</button></div>'+
    '<div id="trailSummary" aria-live="polite"><div id="trailLabel"></div><div id="trailQuote"></div></div>'+
    '<div class="trailFoot"><button id="trailGo">回到此处</button><button id="trailCompare">与当前并读</button></div>');
  $('panel').classList.add('tracing');$('box').setAttribute('aria-labelledby','trailTitle');
  const rail=$('stops');
  trail.entries.forEach((v,i)=>{
    const b=document.createElement('button'),name=document.createElement('span'),detail=document.createElement('small');
    b.type='button';b.title=v.title+'　'+v.by;
    b.setAttribute('aria-label',b.title);
    if(i===trail.index)b.setAttribute('aria-current','location');
    name.textContent=v.title;
    if(v.title.length>9) name.classList.add('longName');
    detail.textContent=i===trail.index?'此刻':(v.path && N[v.path.pages.at(-1)[0]].l===2?'诗集':v.by.split(' · ')[0]);
    b.append(name,detail);rail.appendChild(b);
    const boat=document.createElement('i');
    boat.setAttribute('aria-hidden','true');
    boat.innerHTML='<svg viewBox="0 0 40 20"><path d="M2 13 Q16 16 38 12 L32 16 H9 Z M17 13 L18 2 24 11 17 11 M10 18 H27 m2 0h6" /></svg>';
    b.append(boat);
    b.onclick=()=>{if(i===trail.pick)restoreVista(i);else selectVista(i)};
  });
  const paper=$('trailPaper');
  const stamp=()=>{if(mode==='trail' && rail.isConnected)etchTrail(rail,trail.entries)};
  if(typeof ResizeObserver!=='undefined'){
    trail.resize=new ResizeObserver(stamp);
    trail.resize.observe(rail);
  } else stamp();
  paper.onwheel=e=>{
    if(abs(e.deltaY)>abs(e.deltaX) && paper.scrollWidth>paper.clientWidth){
      e.preventDefault();paper.scrollLeft+=e.deltaY*(e.deltaMode===1?18:1);
    }
  };
  $('trailGo').onclick=()=>restoreVista(trail.pick);
  $('trailCompare').onclick=compareVista;
  $('trailEarlier').onclick=()=>selectVista(trail.pick-1);
  $('trailLater').onclick=()=>selectVista(trail.pick+1);
  $('trailClear').onclick=()=>{trail.entries.length=0;trail.index=-1;closePanel();toast('足迹已清空')};
  const first=trail.index>0?trail.index-1:Math.min(1,trail.entries.length-1);
  if(trail.entries.length===1){
    $('trailClear').hidden=true;
  }
  selectVista(first);rail.children[first].focus({preventScroll:true});
}
$('trail').onclick=openTrail;
