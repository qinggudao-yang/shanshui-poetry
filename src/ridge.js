// A single continuous engraving across the trail. Only painted when the scroll opens
// or resizes. Each stop seeds a different hill. The chosen stop has its own boat.
function etchTrail(rail, entries){
  const span = rail.clientWidth / Math.max(1,entries.length);
  const height = rail.clientHeight;
  if(span<=0||height<=0)return;
  const sheet=$('ridge'), dpr=min(2,devicePixelRatio||1,8192/rail.clientWidth);
  sheet.width=Math.ceil(rail.clientWidth*dpr);
  sheet.height=Math.ceil(height*dpr);
  const g=sheet.getContext('2d');
  g.scale(dpr,dpr);
  const w=rail.clientWidth, rand=rng(85277), floor=height-49;
  const profile=entries.map((v,i)=>{
    const n=v.path?.pages.at(-1)?.[0]??(i*111);
    return {x:rail.children[i].offsetLeft+rail.children[i].offsetWidth*.5,
      high:(.48+.52*Math.abs(Math.sin(n*.218+1.21*i)))*(v.path?.clean?1:.82),
      scale:rail.children[i].offsetWidth, phase:n*.018+i*1.47};
  });
  const bank=(x,layer)=>{
    let h=0;
    for(const p of profile){
      const u=(x-p.x)/p.scale+(.26-layer*.18);
      if(abs(u)>1.75)continue;
      const a=exp(-u*u*(2.6+1.5*layer));
      h+=p.high*a*(.86+.13*sin(p.phase+u*11)+.06*sin(31*u+layer));
    }
    return (h+.04)*(.7+.27*cos(x*.009+layer*1.1))*(1-layer*.27);
  };
  const depth=clamp((height-110)*.58,19,91);
  for(let m=0;m<3;m++){
    const points=[];
    let noise=0;
    for(let x=0;x<w+2;x+=1.25){
      noise=noise*.85+rand()-.5;
      const y=floor-depth*bank(x,m)+noise*(1.52-.31*m);
      points.push([x,y]);
    }
    g.beginPath();for(const p of points)g.lineTo(...p);
    g.lineWidth=.7;g.strokeStyle='rgba(241,240,230,'+(.27+.08*m)+')';g.stroke();
    g.lineTo(w,floor);g.lineTo(0,floor);g.closePath();g.fillStyle='#0c0c0d';g.fill();
    for(const [x,y] of points){
      if(rand()<.38)continue;
      g.strokeStyle='rgba(234,233,226,'+(.06+rand()*.18)+')';
      g.beginPath();g.moveTo(x,y);
      const dy=(floor-y)*(.08+rand()*.58), dx=dy*(sin(x/57+m)-.3);
      g.bezierCurveTo(x+dx*.33,y+dy*.63,x+dx*.7-2,y+dy*.65,x+dx,y+dy);
      g.stroke();
    }
  }
  const fade=g.createLinearGradient(0,floor-depth,0,floor);
  fade.addColorStop(0,'rgba(0,0,0,.2)');fade.addColorStop(.58,'rgba(0,0,0,.03)');
  fade.addColorStop(1,'rgba(0,0,0,.92)');
  g.fillStyle=fade;g.fillRect(0,0,w,floor);
  g.strokeStyle='#fff4';
  for(let i=0;i<w/6;i++){
    const x=rand()*w, y=floor-rand()*6;
    g.beginPath();g.moveTo(x,y);g.lineTo(x+rand()*19,y);g.stroke();
  }
}
