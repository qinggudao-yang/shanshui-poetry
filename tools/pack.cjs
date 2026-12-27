// Assign variable amounts of space to authors and poems on the same periodic surface.
const fs=require('node:fs'), rivers=require('../src/poetry/rivers.js').riverAtlas, G=require('../data/books.json').flat(), old=require('../data/origin.json');
const {abs,max,min,cos,sin,floor,hypot,round,sqrt,PI}=Math;
const mod=(x,m)=>x-m*floor(x/m),cl=(x,y)=>mod(x+5*y,13),fix=x=>round(x*100)/100;
const owners=[];
for(let i=-2;i<=2;i++)for(let j=-2;j<=2;j++)if(abs(i)+abs(j)<=2)owners[cl(i,j)]=[i,j];
const featured=new Set('天生我材必有用 千金散尽还复来 众里寻他千百度 但愿人长久 千里共婵娟 飞流直下三千尺 大江东去 明月几时有 明月松间照 床前明月光 故人西辞黄鹤楼 人生如逆旅 白日依山尽 此恨绵绵无绝期 会当凌绝顶 一览众山小 大漠孤烟直 红豆生南国 蓦然回首 海上生明月 春眠不觉晓 寻寻觅觅 明月松间照 春江潮水连海平 人生若只如初见 海内存知己 采菊东篱下 举杯邀明月 枯藤老树昏鸦 十年生死两茫茫 长风破浪会有时 一蓑烟雨任平生 曾经沧海难为水 在天愿作比翼鸟 忽如一夜春风来 关关雎鸠 莫听穿林打叶声 少壮不努力 滚滚长江东逝水 乱花渐欲迷人眼 不识庐山真面目'.split(' '));
function pack(tall){
 const W=tall?1380:2640,H=tall?2640:1360,nx=round(W/68),ny=round(H/43);
 let seed=tall?20851:1817;
 function rand(){seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296}
 function bin(i,j){return (cl(floor(i/nx),floor(j/ny))*ny+mod(j,ny))*nx+mod(i,nx)}
 const bins=Array.from({length:13*nx*ny},()=>[]);
 function check(x,y,w,h,add=false){
  const l=floor((x-w)*nx/W),r=floor((x+w)*nx/W),t=floor((y-h)*ny/H),b=floor((y+h)*ny/H);
  for(let i=l;i<=r;i++)for(let j=t;j<=b;j++){
   const z=bins[bin(i,j)],cx=x-floor(i/nx)*W,cy=y-floor(j/ny)*H;
   if(add){z.push(cx,cy,w,h);continue}
   for(let k=0;k<z.length;k+=4)if(abs(cy-z[k+1])<h+z[k+3]&&abs(cx-z[k])<w+z[k+2])return false;
  }return true
 }
 for(const path of rivers(W,H)) for(let i=0;i<path.p.length;i+=2){
  const q=path.p[i],k=(path.kind===1?.55:path.kind===2?.28:.39)*q.w;
  if(k>5)check(q.x,q.y,k*.91+3,k*.67+3,true)
 }
 const A=[],B=[],out=[];
 let id=0;const chosen=[];
 for(const [a,[name,poems]] of G.entries()){
  const row=[],[x,y,f,ang,ix,iw]=old[+tall][a][0],root={x,y,x0:x,y0:y,id:id++,f,iw,dir:ix>x?1:-1,name,row,area:24000,poems:[],index:a,pin:f>=61||name==="王维"};row.push(null);A.push(root);out.push(row);
  for(const [idx,[title,ls,hot=[]]] of poems.entries()){
   const p={a:root,title,idx,slot:row.length,rows:[],area:4300};row.push(null);
   let focus=ls.findIndex(t=>featured.has(t));
   if(focus<0)focus=hot.find(j=>ls[j].length>=4&&ls[j].length<=8)??-1;
   for(const [j,n] of ls.entries()){
    const tier=featured.has(n)?3:(j===focus?2:hot.includes(j)?1:0);
    const fs=tier===3?18.5:tier===2?14.6:tier===1?11.75:10.35;
    p.area+=(n.length*fs+6)*(fs+4);
    p.rows.push({slot:row.length,j,n,tier,fs});row.push(null)
   }
   root.area+=p.area;root.poems.push(p);B.push(p);
  }
  root.r=Math.sqrt(root.area/PI)*1.28;
 }
 // Separate heavy authors, keep the anchor group stable. Each relaxation
 // considers the neighboring copy in the 13-cell quotient.
 function relax(group,steps,radius,elastic){
  for(let it=0;it<steps;it++){
   for(let v of group){v.dx=(v.x0-v.x)*(v.pin?.17:elastic);v.dy=(v.y0-v.y)*(v.pin?.17:elastic)}
   const M=new Map(),N=8;
   for(let a of group){
    let i=floor(a.x/radius),j=floor(a.y/radius);
    for(let x=i-1;x<=i+1;x++)for(let y=j-1;y<=j+1;y++){
     let z=M.get(x*100000+y);if(!z)continue;
     for(let {b,bx,by} of z){
      let dx=a.x-bx,dy=a.y-by,d2=dx*dx+dy*dy,k=a.r+b.r;
      if(d2>k*k||a===b)continue;
      let d=sqrt(d2)||1,w=(k/d-1)*.41,q=a.pin&&b.pin?.5:a.pin?.035:b.pin?.965:b.r/k;
      if(a.pin&&b.pin)continue;
      a.dx+=dx*w*q;a.dy+=dy*w*q;b.dx-=dx*w*(1-q);b.dy-=dy*w*(1-q);
     }
    }
    for(let u=-1;u<=1;u++)for(let v=-1;v<=1;v++){
     const bx=a.x+(3*u-2*v)*W,by=a.y+(2*u+3*v)*H;
     if(abs(bx)>3.85*W||abs(by)>3.85*H)continue;
     const key=floor(bx/radius)*100000+floor(by/radius);
     let ar=M.get(key);if(!ar)M.set(key,ar=[]);ar.push({b:a,bx,by})
    }
   }
   for(let a of group){a.x+=a.dx;a.y+=a.dy}
  }
 }
 relax(A,89,1160,.009);
 for(let a of [...A].sort((x,y)=>y.f-x.f)){
  let {f,iw,name}=a,found=false;
  for(let k=0;k<3000;k++){
   let r=sqrt(k)*8,t=2.39996*k,x=a.x+r*cos(t),y=a.y+r*sin(t),w=f*name.length*.52+7,h=f*.595+6;
   for(let dir of [a.dir,-a.dir]){
    let ix=x+dir*(w+iw*.5+9);
    if(!check(x,y,w,h)||(iw&&!check(ix,y,iw*.51+2,iw*.295+3)))continue;
    check(x,y,w,h,true);if(iw)check(ix,y,iw*.51+2,iw*.295+3,true);
    a.row[0]=[fix(x),fix(y),f,0,fix(ix),iw];a.x=x;a.y=y;found=true;break
   }if(found)break
  }if(!found)throw Error(name);
  let phi=rand()*2*PI;
  for(const p of a.poems){
   const t=phi+2.39996*p.idx,r=69+(a.r-92)*sqrt((p.idx+.6)/a.poems.length);
   p.x=p.x0=a.x+cos(t)*r*1.08;p.y=p.y0=a.y+sin(t)*r*.89;
   p.r=sqrt(p.area/PI)*1.14;p.phi=t;
  }
 }
 relax(B,62,415,.054);
 // Nudge a title into its author's neighborhood when it is on a seam.
 for(const p of B) {
  for(let iter=0;iter<3;iter++)for(const a of A){
   if(a===p.a)continue;
   let x=a.x-p.a.x,y=a.y-p.a.y,i=round(x/W),j=round(y/H),[u,v]=owners[cl(i,j)];
   x+=(u-i)*W;y+=(v-j)*H;
   let q=((p.x-p.a.x)*x+(p.y-p.a.y)*y)/(x*x+y*y);
   if(q>.475){p.x-=(q-.475)*x*.78;p.y-=(q-.475)*y*.78}
  }
 }
 const cost=[[],[],[],[]];
 function put(p,n,x0,y0,f0,idx,tier){
  const title=tier===4,l=n.length,phi=rand()*PI*2;
  let best=1e8,q,good=0;
  for(let stage=0;stage<8;stage++){
   let fs=max(title?10:tier>=2?9.6:7.8,min((title?167:142)/l,f0)*(1-.076*stage)),ww=fs*l*.5;
   let count=(stage<2?135:stage<5?410:stage<7?1850:28000);
   for(let i=0;i<count;i++){
    let t=phi+2.399963*i,r=Math.sqrt(i)*(stage<3?6.4:stage<6?8.7:13);
    let x=x0+r*cos(t)*1.48,y=y0+r*sin(t)*.7;
    let u=(3*x/W+2*y/H)*PI*2/13,v=(-2*x/W+3*y/H)*PI*2/13;
    let ang=(.065*sin(8*u+5*v)+.039*cos(6*v-4*u))*(title?.42:1)*(1-stage*.117);
    const pad=title?4:2.1,w=ww+pad,h=fs*.54+ww*abs(ang)+(title?2.4:1.13);
    if(!check(x,y,w,h))continue;
    if(title&&stage<6&&chosen.some(q=>abs(x-q.x)<85&&abs(y-q.y)<86))continue;
    if(title&&stage<4&&p.focus&&( !check(x,y+h+18,p.fw,17.8)||(p.highlight.length>1&&!check(x,y-h-18,p.fw,17.8)) ))continue;
    const d=title?r:hypot(x-p.x,y-p.y),score=r*.6+d*.65+stage*(tier>=2?17:9);
    if(score<best){q={x,y,w,h,ang,fs,d};best=score}
    if(++good>5||i>50)break
   }
   if(q&&(stage>=4||q.d<p.r*.81||title||good>5))break
  }
  if(!q)throw Error(n);
  const {x,y,w,h,ang,fs,d}=q;check(x,y,w,h,true);
  p.a.row[idx]=[fix(x),fix(y),fix(fs),round(ang*1000)/1000];
  if(title){p.x=x;p.y=y;p.tw=w;p.th=h}
  else cost[tier].push(d);
 }
 for(let p of B){
    const focus=p.rows.filter(z=>z.tier===3);
    if(p.a.name==='苏轼'&&p.title.startsWith('水调歌头·明月'))focus.sort((a,b)=>b.j-a.j);
    p.focus=focus[0];p.highlight=focus.slice(0,2);
    if(p.focus)p.fw=max(...p.highlight.map(z=>z.n.length))*9.65+4;
 }
 for(let p of [...B].sort((x,y)=>!!y.focus-!!x.focus||x.idx-y.idx||y.area-x.area)){
   put(p,p.title,p.x,p.y,17.95+rand()*3.1+(p.idx<3?3.6:0),p.slot,4);
   if(p.focus){
    chosen.push(p);
    const seq=p.highlight.sort((a,b)=>a.j-b.j);
    for(let [i,z] of seq.entries())put(p,z.n,p.x,p.y+(seq.length===2&&!i?-1:1)*(p.th+18),18.9,z.slot,z.tier);
   }
 }
 // Print focal lines before background lines. Alternate above and below
 // in small clusters; consecutive highlighted lines keep their reading order.
 let queue=[];
 for(let p of B){
  const seq=p.rows.filter(z=>!p.highlight.includes(z)).sort((a,b)=>b.tier-a.tier||a.j-b.j);
  for(let [k,z] of seq.entries())queue.push({p,z,k,key:z.tier*1e4-k+rand()*.85+z.n.length*.18})
 }
 for(let {p,z,k} of queue.sort((u,v)=>v.key-u.key)){
  const t=p.phi+k*2.399963,q=k<2,r=13+sqrt(k+1)*13.5;
  let x=p.x+cos(t)*(q?17:r*1.41),y=p.y+(q?(p.focus?(k?1:-1):(k?-1:1))*(p.th+z.fs*.67+3):sin(t)*r*.8);
  put(p,z.n,x,y,z.fs*(.976+rand()*.11),z.slot,z.tier);
 }
 console.log(tall,cost.map(c=>[c.length,round(c.reduce((x,y)=>x+y,0)/c.length),round(max(...c))]));
 return out
}
fs.writeFileSync(require('node:path').resolve(__dirname,'../data/layout.json'),JSON.stringify([pack(false),pack(true)]));
