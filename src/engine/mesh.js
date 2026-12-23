const {cos,sin,hypot,min,PI}=Math
export class Mesh{
 constructor(){this.v=[]}
 tri(a,b,c,col,k=1){let r=min(255,(col>>16)*k),g=min(255,((col>>8)&255)*k),l=min(255,(col&255)*k);for(let p of [a,b,c])this.v.push(...p,r,g,l)}
 quad(a,b,c,d,col,k=1){this.tri(a,b,c,col,k);this.tri(c,d,a,col,k)}
 box(x,z,y,w,d,h,col,roof=col){
 let l=x-w/2,r=x+w/2,t=z-d/2,b=z+d/2,u=y+h;
 let a=[l,t,y],bb=[r,t,y],c=[r,b,y],e=[l,b,y],A=[l,t,u],B=[r,t,u],C=[r,b,u],D=[l,b,u];
 this.quad(a,bb,B,A,col,.66);this.quad(bb,c,C,B,col,.75);this.quad(c,e,D,C,col,.88);this.quad(e,a,A,D,col,.96);this.quad(A,B,C,D,roof);if(y>1)this.quad(a,bb,c,e,col,.5)}
 rod(a,b,r,c,s=5,t=r){
 let dx=b[0]-a[0],dz=b[1]-a[1],dy=b[2]-a[2],l=hypot(dx,dz)||1,q=hypot(dx,dz,dy)||1;
 let ux=dx||dz?dz/l:1,uz=-dx/l,vx=-uz*dy/q,vz=ux*dy/q,vy=(uz*dx-ux*dz)/q,A,B;
 for(let j=0;j<=s;j++){
 let th=2*PI*j/s,x=cos(th)*ux+sin(th)*vx,z=cos(th)*uz+sin(th)*vz,y=sin(th)*vy;
 let pa=[a[0]+r*x,a[1]+r*z,a[2]+r*y],pb=[b[0]+t*x,b[1]+t*z,b[2]+t*y];
 if(j)this.quad(A,B,pb,pa,c,.84-.13*x+.08*z+.09*y);
 if(j&&t>.2)this.tri(pb,B,b,c);A=pa;B=pb}
 }
}
export function move(m,time,near,cam){
 function human(x,z,angle,ph,col,scale){
 if(cam){
 const [u,v,d]=cam.project(x,z,3)
 if(d<=.5||u< -7*cam.f/d||u>cam.w+7*cam.f/d||v< -4*cam.f/d||v>cam.H+4*cam.f/d)return
 }
 const long=col===0x9c482a
 if(long)scale*=.94
 let l=sin(angle),c=cos(angle),p=(a,h,f)=>[x+scale*(l*f+c*a),z+scale*(c*f-l*a),h*scale+.05];
 const skin=col===0x9c482a?0x995e3f:0x985f40,leg=long?0xc5b294:col===0xfffee9||col===0xf8f5dd?0x40536a:0x38373d,hair=0x2b211c,j=sin(ph),hip=2.84+.095*Math.abs(j);
 const tube=(a,b,r,t,color)=>m.rod(a,b,r*scale,color,near?8:5,t*scale)
 const shadow=(a,b,r,t=r)=>{const sh=q=>[q[0]+q[2]*.98,q[1]-q[2]*.43,.033];m.rod(sh(a),sh(b),r,0x343436,4,t)}
 function ring(shape,color){
  let prev,seg=near?10:6
  for(const [Y,width,depth,offset=0] of shape){
   let row=[]
   for(let i=0;i<=seg;i++){
    let th=2*PI*i/seg
    row.push(p(width*cos(th)+sw*(Y-hip)*.45,Y,offset+depth*sin(th)))
    if(i&&prev)m.quad(prev[i-1],prev[i],row[i],row[i-1],color,.86+sin(th-angle-.8)*.17)
   }
   prev=row
  }
 }
 let sw=.045*cos(ph)
 for(let d of [-1,1]){
  const knee=p(d*.23,1.52+.18*Math.max(0,d*cos(ph)),.22+.52*j*d),foot=p(d*.245,.185+.54*Math.max(0,d*cos(ph)),j*d*.92)
  const thigh=p(d*.198,hip,.07-j*d*.055),toe=p(d*.245,.128+.53*Math.max(0,d*cos(ph)),j*d*.92+.41)
  tube(thigh,knee,.236,.175,leg);tube(knee,foot,.176,.123,leg)
  tube(foot,toe,.153,.138,0x654630);tube([foot[0],foot[1]-.01,foot[2]-.07],[toe[0],toe[1],toe[2]-.026],.135,.123,0xd6d1c5)
  const shoulder=p(.46*d,hip+1.51,.09+j*d*.08),elbow=p(.587*d,hip+.808,-j*d*.43-.08),hand=p(.61*d,hip+.255+.13*j*j,.195-j*d*.72)
  tube(shoulder,elbow,.183,.138,skin)
  tube(shoulder,p(d*.552,hip+1.025,-j*d*.242),.211,.184,col)
  tube(elbow,hand,.138,.092,skin);tube(hand,[hand[0],hand[1],hand[2]-.21*scale],.107,.088,skin)
  shadow(thigh,knee,.21,.15);shadow(knee,foot,.15,.1);shadow(shoulder,hand,.16,.09)
 }
 if(long){
  ring([[hip-1.06,.615,.43,.053*sw],[hip-.46,.49,.37,.02],[hip+.48,.385,.255,0],[hip+1.3,.445,.32,.072],[hip+1.56,.413,.205,.082],[hip+1.73,.195,.156,.078]],col)
  tube(p(.1,hip+2.42,-.13),p(.066,hip+1.74,-.262),.227,.156,hair)
  tube(p(.066,hip+1.74,-.262),p(.11+sw,hip+.84,-.39),.14,.069,hair)
 }else ring([[hip-.11,.43,.334,0],[hip+.45,.415,.268,0],[hip+1.23,.519,.298,.078],[hip+1.56,.485,.237,.075],[hip+1.75,.213,.164,.04]],col)
 tube(p(0,hip+1.6,.04),p(0,hip+1.99,.085),.185,.165,skin)
 ring([[hip+1.88,.105,.154,.19],[hip+2.07,.267,.312,.138],[hip+2.35,.299,.344,.111],[hip+2.56,.261,.296,.084]],skin)
 ring([[hip+2.26,.296,.25,-.019],[hip+2.42,.329,.383,.097],[hip+2.61,.294,.314,.096],[hip+2.733,.113,.128,.073],[hip+2.747,0,0,.08]],hair)
 if(near){
  for(let d of [-1,1]){
   tube(p(.286*d,hip+2.23,.089),p(.292*d,hip+2.35,.092),.047,.04,skin)
   tube(p(.061*d,hip+2.274,.428),p(.174*d,hip+2.283,.393),.018,.013,0x51311f)
   tube(p(.048*d,hip+2.326,.44),p(.2*d,hip+2.319,.364),.015,.012,hair)
  }
  tube(p(0,hip+2.164,.465),p(0,hip+2.274,.435),.042,.022,0x9b6548)
  tube(p(-.08,hip+2.068,.439),p(.08,hip+2.068,.441),.011,.009,0x6e3d2c)
  if(!long)ring([[hip+2.015,.266,.29,.084],[hip+2.28,.309,.304,.06],[hip+2.39,.298,.315,.023]],hair)
 }
 shadow(p(0,hip-.1,.03),p(0,hip+1.7,.073),.365,.43);shadow(p(0,hip+1.8,.03),p(0,hip+2.66,.091),.247,.25)
 }
 for(let [i,[x,z,a,b,o,col]] of [[8.5,294,8.5,10,.195,0x9c482a],[-9,60,-9,209,.22,0xc5af88],[-128,139,133,139,.3,0x46586c],[120,125,-130,125,.58,0xfffee9],[130,-6,-104,-6,.23,0x33484d],[-104,-18,126,-18,.67,0xa99a84],[6,294,6,10,.196,0xffedc9],[-128,136.5,133,136.5,.3,0x74624e]].entries()){
 let k=(time*4.2/hypot(x-a,z-b)+o)%2,d=k>1?-1:1;k=k>1?2-k:k;human(x+(a-x)*k,z+(b-z)*k,Math.atan2((a-x)*d,(b-z)*d),time*5.96+i*.73,col,near?1:1.16)
 }
 for(let [i,col] of [0xeeeae4,0xa52e22,0x48687f,0xd4d6df,0xfaf7ee,0x495f6a,0xe7ad49,0xe4e0d5].entries()){
 let d=i<4?1:-1,x=((time*(i%2?23:19)+123+i*229)%916-458)*d,z=[319,330,319,330,359,349,359,349][i];
 if(near)continue
 const p=(a,b,y)=>[x+a*d,z+b,y]
 m.quad(p(-6.7,-3.3,.04),p(7.6,-3.3,.04),p(8,3.16,.04),p(-6.9,3.16,.04),0x343437)
 m.box(x,z,.89,13.32,5.7,1.61,col);m.box(x,z,.71,13.45,5.79,.32,0x303439)
 m.box(x-1.01*d,z,2.62,5.46,5.07,1.68,0x283f4c)
 const body=[[-6.82,2.4,2.6],[-5.77,2.86,2.76],[-3.72,4.51,2.34],[1.31,4.57,2.32],[3.71,2.89,2.76],[6.44,2.46,2.64],[6.84,1.97,2.41]]
 for(let i=1;i<body.length;i++){
  let [a,h,l]=body[i-1],[b,H,L]=body[i],paint=i===2||i===4?0x466374:col
  m.quad(p(a,-l,h),p(a,l,h),p(b,L,H),p(b,-L,H),paint,1.025)
  for(let side of [-1,1]){
    m.quad(p(a,l*side,h),p(b,L*side,H),p(b,2.855*side,2.44),p(a,2.855*side,2.44),i>1&&i<5?0x2f4758:col,.94)
    m.rod(p(a,l*side,h),p(a,2.866*side,2.46),.091,col,5)
  }
 }
 for(let side of [-1,1]){
  m.box(x-d, z+side*2.84,2.32,9.74,.1,.14,0xb3bec2)
  m.rod(p(-1.2,side*2.34,4.54),p(-1,side*2.9,2.43),.126,0x20282e,4)
  m.box(x+2.83*d,z+side*2.98,2.54,.48,.48,.32,col)
 }
 for(let s of [-1,1]){
 for(let side of [-1,1]){
 let X=x+4.5*s;m.rod([X,z+side*2.5,1.08],[X,z+side*3.12,1.08],1.14,0x202327,8);m.rod([X,z+side*3.13,1.08],[X,z+side*3.16,1.08],.6,0xdddddb,8);m.box(x+6.73*d*s,z+side*1.82,1.9,.12,1.39,.6,s>0?0xfffbd4:0xcd3433)}
 
 }
 }
}
