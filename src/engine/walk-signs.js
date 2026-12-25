import {plots,palette,inside} from './plots.js'
const {min,max,abs,hypot,round}=Math,clamp=(n,a,b)=>max(a,min(b,n))

// Clip to positive depth before dividing by it. This prevents a boundary behind the
// camera from crossing the road when the user walks past or turns back.
function clip(points,range){
 if(!points.length)return []
 let out=[],a=points[points.length-1],d=range(a)
 for(const b of points){
  const e=range(b)
  if((d>=0)!==(e>=0)){
   const t=d/(d-e)
   out.push(a.map((val,i)=>val+(b[i]-val)*t))
  }
  if(e>=0)out.push(b)
  a=b;d=e
 }
 return out
}
function footprint(p,v){
 const border=clip(p.shape,([x,z])=>v.project(x,z,.05)[2]-1.7)
 if(border.length<3)return []
 let q=border.map(point=>v.project(...point,.05).slice(0,2))
 q=clip(q,a=>a[0]+4);q=clip(q,a=>v.w+4-a[0])
 q=clip(q,a=>a[1]+4);q=clip(q,a=>v.H+4-a[1])
 return q
}
function centroid(q){
 let cross=0,x=0,y=0
 for(let i=0;i<q.length;i++){
  const a=q[i],b=q[(i+1)%q.length],s=a[0]*b[1]-b[0]*a[1]
  cross+=s;x+=(a[0]+b[0])*s;y+=(a[1]+b[1])*s
 }
 return [x/(3*cross),y/(3*cross),abs(cross)*.5]
}
function candidate(p,v,isSelected){
 const hull=footprint(p,v)
 if(hull.length<3)return
 const [a,b,area]=centroid(hull)
 if(!Number.isFinite(a+b)||area<1)return
 let [px,pz]=v.ground(a,b)
 const d=hypot(v.x-px,v.z-pz)
 const floor=v.H<420?60:100
 if(!isSelected&&(d>121||area<max(63,v.w*v.H*.00065)||b<floor||b>v.H-35))return
 return {p,a,b,d,area,hull}
}
export function signs(v,selected=null,hovered=null){
 const compact=v.w<610||v.H<430,short=v.H<430
 const W=v.w,H=v.H,width=compact?48:62,height=compact?30:35
 const count=short?5:W<520?5:W<900?7:9
 const options=[]
 for(const p of plots){
  const item=candidate(p,v,p===selected)
  if(item)options.push(item)
 }
 options.sort((x,y)=>Number(y.p===selected)-Number(x.p===selected)||y.area-x.area)
 const placed=[]
 for(const o of options){
  const {a,b,p}=o,chosen=p===selected,hot=p===hovered
  const w=width+(chosen?6:0),h=height+(chosen?3:0)
  const x=clamp(a,w*.5+9,W-w*.5-9),gap=short?31:compact?40:51
  const lo=short?68:W<901?125:92,hi=H-(selected?(H<415?109:173):(short?99:119))
  let pos=null
  for(let j=0;j<2&&!pos;j++){
   const y=clamp(b-gap-j*(h+12),lo,hi)
   if(placed.some(s=>abs(s.x-x)<(w+s.w)*.5+8&&abs(s.y-y)<(h+s.h)*.5+9))continue
   if(y+h*.5>b-6&&!chosen)continue
   pos={x,y,w,h}
  }
  if(!pos)continue
  placed.push({...o,...pos,chosen,hot})
  if(placed.length>=count)break
 }
 return placed
}
// Looking inward from the street along each plot's frontage.
export function plotView(p){
 if(p.group==='B')return [p.x,302,0]
 if(p.x===-40)return [0,p.z,Math.PI/2]
 return [p.id==='A12'?-114:p.x,p.z<60?-12:132,p.face.includes('N')?Math.PI:0]
}
export function hitSign(marks,x,y){
 let best=null,dist=Infinity
 for(const m of marks){
  let dx=abs(x-m.x),dy=abs(y-m.y),r=hypot(dx,dy)
  if((dx<=m.w*.5+4&&dy<=max(21,m.h*.5+4)||hypot(m.a-x,m.b-y)<12)&&r<dist){
   dist=r;best=m.p
  }
 }
 return best
}
export function hitGround(v,x,y){
 if(y-v.cy+v.f*v.si/v.co<.027*v.f)return null
 const point=v.ground(x,y)
 if(hypot(point[0]-v.x,point[1]-v.z)>172)return null
 return plots.find(p=>inside(point,p.shape))||null
}
export function drawSigns(g,v,selected=null,hovered=null){
 const marks=signs(v,selected,hovered)
 const compact=v.w<610||v.H<430
 g.save();g.lineJoin='round';g.lineCap='round'
 for(let i=marks.length-1;i>=0;i--){
  const item=marks[i],{p,hull,chosen,hot}=item
  const key=chosen||hot
  const color=chosen?(p.status==='available'?'#ffcd56':palette[p.status][0]):hot?(p.status==='available'?'#99ffd1':palette[p.status][0]):p.status==='available'?'#54e5ac':palette[p.status][0]
  g.beginPath()
  for(const [x,y] of hull)g.lineTo(x,y)
  g.closePath()
  g.fillStyle=chosen?(p.status==='available'?'#fdb52675':color+'88'):hot?(p.status==='available'?'#13bf8a66':color+'77'):p.status==='available'?'#008c6225':color+'55'
  g.fill()
  g.strokeStyle=key?(p.status==='available'?'#18372ecc':palette[p.status][1]):p.status==='available'?'#03493470':palette[p.status][1]+'cc'
  g.lineWidth=key?5:2.4;g.stroke()
  if(key){
   g.shadowColor=color;g.shadowBlur=9
  }
  g.strokeStyle=chosen?(p.status==='available'?'#ffda6c':palette[p.status][2]):hot?(p.status==='available'?'#e1fff2':palette[p.status][2]):p.status==='available'?'#baffdb':palette[p.status][2]
  g.lineWidth=key?3:1.27;g.stroke();g.shadowBlur=0
 }
 for(const m of marks){
  const {x,y,h,a,b,p,chosen,hot}=m
  g.beginPath();g.moveTo(x,y+h/2-1);g.lineTo(a,b)
  g.strokeStyle='#12312a94';g.lineWidth=4;g.stroke()
  g.strokeStyle=chosen?'#ffda6f':'white';g.lineWidth=1.9;g.stroke()
  g.beginPath();g.arc(a,b,chosen||hot?5.3:3.8,0,Math.PI*2)
  g.fillStyle=chosen?(p.status==='available'?'#fbbf31':palette[p.status][1]):p.status==='available'?'#037253':palette[p.status][1];g.fill()
  g.strokeStyle='#fff';g.lineWidth=1.7;g.stroke()
 }
 for(let i=marks.length-1;i>=0;i--){
  const {x,y,w,h,p,chosen,hot}=marks[i]
  g.beginPath()
  if(g.roundRect)g.roundRect(x-w/2,y-h/2,w,h,9)
  else g.rect(x-w/2,y-h/2,w,h)
  g.shadowColor='#0b1d1b70';g.shadowBlur=9;g.shadowOffsetY=2
  g.fillStyle=chosen?(p.status==='available'?'#ffd66d':palette[p.status][1]):hot?(p.status==='available'?'#f3fff9':palette[p.status][1]):p.status==='available'?'#00513ff7':palette[p.status][1]
  g.fill()
  g.shadowBlur=0;g.shadowOffsetY=0;g.strokeStyle=chosen?'#fffcdb':hot?(p.status==='available'?'#08654d':palette[p.status][2]):'#fff'
  g.lineWidth=chosen?2.3:1.6;g.stroke()
  g.fillStyle=((chosen||hot)&&p.status==='available')?'#093628':'#fff';g.textAlign='center';g.textBaseline='middle'
  g.font='700 '+((compact?14:16)+(chosen?1:0))+'px DM,Arial,sans-serif'
  g.fillText(p.id,x,y+.6)
 }
 g.restore()
 return marks
}
