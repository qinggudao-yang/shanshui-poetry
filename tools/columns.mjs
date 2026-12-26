// Deterministic vertical setting. Quantize collision boxes, never the author's anchor.
// Periodic cells obey i + 5j (mod 13), including rectangles across the joins.
export function columns(books, layout, portrait) {
  const w=(portrait?1380:2640)/4,h=(portrait?2640:1360)/4
  const seen=new Uint8Array(w*13*h),rows=[]
  function test(x,y,dx,dy,paint=false) {
    const x0=Math.floor((x-dx)/4),x1=Math.floor((x+dx)/4)
    for(let j=Math.floor((y-dy)/4),end=Math.floor((y+dy)/4);j<=end;j++){
      const q=Math.floor(j/h),start=(j-q*h)*w*13
      let b=((x0+5*q*w)%(w*13)+w*13)%(w*13)
      for(let k=x0;k<=x1;k++){
        if(paint)seen[start+b]=1
        else if(seen[start+b])return false
        if(++b===w*13)b=0
      }
    }
    return true
  }
  for(const [i,a] of books.entries()){
    let j=0
    function add(name,tier) {
      const [x,y,size,,ix,iw]=layout[i][j++]
      if(iw)test(ix,y,iw*.48,iw*.24,true)
      rows.push({x,y,size,tier,length:name.length,index:rows.length})
    }
    add(a.name,2)
    for(const work of a.works){
      add(work.title,1)
      for(const line of work.lines)add(line,0)
    }
  }
  const pos=new Array(rows.length)
  rows.sort((a,b)=>b.tier-a.tier||b.length*b.size-a.length*a.size)
  for(const row of rows){
    const {x,y,size,tier,length,index}=row
    for(let j=0;j<=3000;j++){
      const r=j?5*Math.sqrt(j):0, angle=j*2.39996323+index*2.1
      const X=x+Math.round(r*Math.cos(angle)),Y=y+Math.round(r*Math.sin(angle))
      const f=size*(j>800?.82:j>300?.92:1),dx=f*.57+1,dy=f*length*.505+1
      if(tier!==2&&!test(X,Y,dx,dy))continue
      test(X,Y,dx,dy,true)
      pos[index]=[X-x,Y-y,Math.round(f*100)/100]
      break
    }
    if(!pos[index])throw Error('Vertical layout exhausted at '+index)
  }
  return pos
}
