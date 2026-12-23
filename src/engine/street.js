import {palms} from './planting.js'
const {min,max,sqrt,sin,cos,PI,hypot,abs}=Math,TAU=2*PI
// Projected foliage uses a shallow crown mesh near the road and a lower-detail canopy at distance.
// Each plant is rooted at its 3D layout location. Outer groves sit behind the wall.
const trees=palms.slice()
let seed=342158
const rand=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296)
for(let i=0;i<140;i++){
 const a=TAU*i/140,r=323+rand()*115
 trees.push([cos(a)*r,128+sin(a)*r,29+rand()*29])
}
export function grove(v){
 const out=[]
 for(let i=0;i<trees.length;i++){
  let [x,z,h]=trees[i],fwd=(v.x-x)*v.s+(v.z-z)*v.c
  const lateral=(x-v.x)*v.c-(z-v.z)*v.s
  if(fwd<.2||fwd>508||abs(lateral)>h*.52+fwd*(v.w*.61/v.f+.34))continue
  const variant=(z===268||z!==274&&sin(i*6.98)>.06)?1:0
  const size=h*(.704+.067*sin(i*3.52)),a=.955+.09*sin(i*7.15)
  // Taper in local space toward the trunk. Cutout coordinates are in the photograph's normalized UV space.
  function P(u,y,relief=0){
   const dx=(u-(variant?.454:.5))*size,depth=relief*h
   return [x+v.c*dx-v.s*depth,z-v.s*dx-v.c*depth,h*(1-y)-.144,(min(.999,max(.001,u))+variant)*.5,y,a]
  }
  const tile=(A,B,C,D)=>out.push(...A,...B,...C,...C,...D,...A)
  if(fwd<110){
   const steps=[0,.25,.46,.54,.75,1]
   for(let j=0;j<5;j++){
    const l=steps[j],r=steps[j+1],curve=q=>-sin(q*PI)*.038
    tile(P(l,0),P(r,0),P(r,.345,curve(r)),P(l,.345,curve(l)))
    tile(P(l,.345,curve(l)),P(r,.345,curve(r)),P(r,.683),P(l,.683))
   }
   tile(P(.39,.683),P(.55,.683),P(.55,1),P(.39,1))
  }else tile(P(0,0),P(1,0),P(1,1),P(0,1))
 }
 return out
}
// Two articulated walkers. All dimensions are in feet. The body surface is built from
// elliptical cross sections, using the photographic fabric atlas for UV coordinates.
export function visitors(v,track,dist,shade){
 const [x0,z0,x1,z1]=track,L=hypot(x1-x0,z1-z0),fx=(x1-x0)/L,fz=(z1-z0)/L
 const rx=-fz,rz=fx,output=[]
 const ahead=41.9,side=v.w/v.H<.78?4.8:6.48
 function person(female){
  const peri=female?4.19:4.47,cycle=(dist/peri+(female?.22:0))%1,phase=cycle*TAU
  const lead=ahead+(female?-.48:0)+.12*sin(phase)
  const lane=side+(female?.947:-.947)+.052*sin(phase+.3)
  const X=x0+fx*(dist+lead)+rx*lane,Z=z0+fz*(dist+lead)+rz*lane
  const unit=.00484,head=female?913:355
  const sway=.042*sin(phase),turn=.132*cos(phase+.04),bounce=-.04*cos(2*phase)
  const hipY=(female?2.595:2.76)+bounce
  const at=(a,y,b,u=0,t=0,k=1)=>[X+a*rx+b*fx,Z+a*rz+b*fz,y,u/1254,t/1254,k]
  // A closed, 3D skin with independent radius and width. Its pose changes at each joint.
  function skin(rows,n=14){
   let last
   for(const [a,y,b,wide,deep,u,t,span,rot=0] of rows){
    let row=[]
    for(let i=0;i<=n;i++){
     const angle=i*TAU/n,co=cos(angle),si=sin(angle)
     const tr=wide*co,dep=deep*si,j=1.035-.05*co-.075*max(0,si)
     row.push(at(a+tr*cos(rot)+dep*sin(rot),y,b+dep*cos(rot)-tr*sin(rot),u+span*co,t,j))
     if(i&&last)output.push(...last[i-1],...last[i],...row[i],...row[i],...row[i-1],...last[i-1])
    }
    last=row
   }
  }
  const sh=(p,q,r,t=r)=>{
   let project=A=>[A[0]+A[2]*1.07,A[1]-A[2]*.43,.018]
   // Flatten the silhouette in the direction of the afternoon sun.
   const a=project(p),b=project(q),len=hypot(b[0]-a[0],b[1]-a[1])||1
   const u=(b[1]-a[1])/len,w=(a[0]-b[0])/len
   const pt=(q,k)=>[q[0]+k*u,q[1]+k*w,.018]
   shade.quad(pt(a,r),pt(a,-r),pt(b,-t),pt(b,t),0x393638)
  }
  for(const sign of [-1,1]){
   const step=(cycle+(sign===1?.5:0))%1,alpha=step*TAU,r=max(0,(step-.5)*2)
   // Stationary contact relative to the road. The returning foot clears the ground before heel strike.
   const stride=peri*.25,footZ=step<.5?stride*(1-step*4):stride*(-1+2*r*r*(3-2*r))-.162*sin(r*TAU)
   const lift=.46*sin(PI*r)*(1.22-.8*r),footY=.205+lift
   const hipZ=.05*cos(alpha),leg=hipY-footY,dz=footZ-hipZ,d=max(.001,hypot(leg,dz))
   const armLength=(female?1.327:1.403),bend=sqrt(max(.002,armLength**2-d*d*.25))
   const kneeZ=(hipZ+footZ)*.5+bend*leg/d,kneeY=(hipY+footY)*.5+bend*dz/d
   const hipX=sign*.251,shoeX=sign*.241
   const ux=female?(sign<0?850:965):(sign<0?282:429)
   const legSection=(y,b,w,texY,shift=0)=>[shoeX,y,b,w,w,ux+shift,texY,w*174]
   if(female){
    skin([legSection(hipY,hipZ,.18,933),legSection(kneeY,Math.max(kneeZ,-.17),.181,942),legSection(kneeY*.65+footY*.35,kneeZ*.65+footZ*.35,.166,1010),legSection(footY+.16,footZ,.112,1114),legSection(footY,footZ,.107,1154)],12)
   }else{
    skin([legSection(hipY+.07,hipZ,.264,697),legSection((hipY+kneeY)*.5,(hipZ+kneeZ)*.5,.223,780),legSection(kneeY,kneeZ,.184,875),legSection(kneeY*.68+footY*.32,kneeZ*.68+footZ*.32,.185,943,sign*5),legSection(footY+.19,footZ,.162,1095,sign*6),legSection(footY,footZ,.169,1166,sign*4)],12)
   }
   const toeY=max(.023,footY-.199-.29*sin(r*PI)),shoe=sign*.26
   skin([[shoe,footY+.015,footZ,.105,.127,ux,female?1162:1170,18],[shoe,footY-.07,footZ+.1,.148,.276,ux,1183,27],[shoe,toeY+.062,footZ+.213,.159,.411,ux,1201,28],[shoe,toeY,footZ+.213,.154,.401,ux,1211,25],[shoe,toeY,footZ+.22,.001,.03,ux,1211,1]],10)
   sh(at(hipX,hipY,hipZ),at(hipX,kneeY,kneeZ),.22,.19)
   sh(at(hipX,kneeY,kneeZ),at(hipX,footY,footZ),.185,.127)
   sh(at(shoe,footY,footZ-.15),at(shoe,toeY,footZ+.63),.148,.148)
   const ax=female?sign<0?799:1019:sign<0?223:486
   const top=hipY+(female?1.535:1.835),c=cos(alpha),elbow=-.14-.345*c,hand=.074-.726*c
   const startX=sign*(female?.478:.563),endX=sign*(female?.692:.714),yy=top-1.89+.13*c*c
   const handU=female?(sign<0?754:1063):(sign<0?187:512)
   const arm=(f,b,w,U,V)=>[startX*(1-f)+endX*f+sway*.65,top*(1-f)+yy*f,b,w,w*.95,U,V,w*163]
   skin([arm(0,-.065*c,.06,ax,female?333:259),arm(.08,-.087*c,.155,ax,female?350:278),arm(.3,elbow*.69,.166,ax,female?444:369),arm(.51,elbow,.142,(ax+handU)*.5,female?536:459),arm(.6,elbow*.8+hand*.2,.159,(ax+handU)*.5,female?544:486),arm(.62,elbow*.74+hand*.26,.118,(ax+handU)*.5,female?583:510),arm(.94,hand,.076,handU,female?657:616),arm(1,hand+.03,.069,handU,female?673:635),[endX,yy-.18,hand+.046,.091,.11,handU,female?709:665,11],[endX-.032*sign,yy-.369,hand+.112,.039,.071,handU+4,female?729:691,6]],10)
   sh(at(startX,top,0),at(endX,yy-.3,hand+.085),.151,.113)
  }
  const body=female?[[920,135,98],[840,134,89],[691,127,87],[586,106,73],[490,80,58],[406,90,64],[342,107,56],[321,101,44],[298,51,36],[294,31,31]]:[[659,119,80],[601,121,83],[493,98,69],[425,92,64],[338,105,72],[265,129,60],[243,119,53],[199,51,44],[184,39,39]]
  skin(body.map(([py,r,d])=>{
   let h=(1221-py)*unit+bounce,loose=max(0,hipY-h),weight=max(0,min(1,(h-hipY)/1.72))
   return [sway*weight,h,.045+.083*weight+loose*.128,r*unit,d*unit+(female?.221*loose:0),head,py-(py===920?8:0),r*.949,turn*(weight-.4)-loose*.147*cos(phase)]
  }),20)
  const face=female?[[323,32],[255,35],[222,51],[161,56],[126,44],[99,20],[94,0]]:[[223,36],[177,39],[147,55],[89,61],[57,48],[42,28],[39,0]]
  skin(face.map(([py,r])=>[sway,(1221-py)*unit+bounce,.144,r*unit,(r+8)*unit,head,py,r*.89,turn*.41]),16)
  if(female)skin([[203,19,-.084],[258,26,-.128],[330,40,-.212],[384,38,-.235],[452,31,-.218],[485,13,-.198],[496,1,-.198]].map(([py,r,d])=>[sway+.043*sin(phase+py*.006),(1221-py)*unit+bounce,d,r*unit,r*unit*.52,head+4,py,r*.795]),10)
  sh(at(0,hipY-(female?1:0),0),at(0,hipY+1.82,.05),female?.54:.44,.54)
  sh(at(0,hipY+1.79,.05),at(0,(female?5.39:5.69)+bounce,.14),.265,.28)
 }
 person(false);person(true)
 return output
}
