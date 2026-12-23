import {structures} from './planting.js'
import {grove} from './street.js'
const {min,max,sin,cos,ceil,floor,abs}=Math
export function camera(x,z,h,yaw,pitch,D,f,cx,cy,w,H){
 const c=cos(yaw),s=sin(yaw),si=sin(pitch),co=cos(pitch)
 function project(a,b,y=0){a-=x;b-=z;y-=h;let u=a*c-b*s,v=a*s+b*c,d=D-v*co-y*si;return [cx+f*u/d,cy+f*(v*si-y*co)/d,d]}
 function ground(u,v){let l=(v-cy)/f,b=(l*(D+h*si)-h*co)/(si+l*co),a=(u-cx)/f*(D-b*co+h*si);return [x+a*c+b*s,z-a*s+b*c]}
 return {x,z,h,c,s,si,co,D,f,cx,cy,w,H,project,ground}
}
// A small tiling detail map retains sub-foot texture at walking distance.
export function roughness(){
 let state=89,n=512
 const r=()=>((state=Math.imul(1664525,state)+1013904223>>>0)/4294967296-.5)
 const val=new Float32Array(n*n)
 for(const [cell,amp] of [[128,34],[64,25],[32,17],[8,44],[4,51],[2,49],[1,94]]){
  const L=n/cell,N=Float32Array.from({length:L*L},()=>r()*amp)
  for(let z=0;z<n;z++)for(let x=0;x<n;x++){
   const i=x/cell|0,j=z/cell|0,a=(i+1)%L,b=(j+1)%L,
     t=x/cell-i,f=z/cell-j
   val[z*n+x]+=(N[j*L+i]*(1-t)+N[j*L+a]*t)*(1-f)+(N[b*L+i]*(1-t)+N[b*L+a]*t)*f
  }
 }
 return Uint8ClampedArray.from(val,a=>a+128)
}
// Handle hosts which have already decompressed the response and browsers without a native gzip decoder.
async function sceneData(){
 const response=await fetch('site-v3.bin')
 if(!response.ok)throw new Error('The 3D scene was unavailable.')
 const bytes=new Uint8Array(await response.arrayBuffer())
 if(bytes[0]!==31||bytes[1]!==139)return bytes.buffer
 if(typeof DecompressionStream==='function'){
  try{return await new Response(new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer()}catch{}
 }
 const {default:inflate}=await import('./inflate.js')
 return inflate(bytes).buffer
}
export async function load(){
 const image=new Image();image.src='land-v3.webp'
 const tree=new Image(),cloth=new Image(),sod=new Image()
 tree.src='cocos.webp';cloth.src='cloth.webp';sod.src='sod.webp'
 const [bin]=await Promise.all([sceneData(),image.decode(),tree.decode(),cloth.decode(),sod.decode()])
 const mesh=decode(bin)
 return {image,tree,cloth,sod,mesh,grain:roughness()}
}
export function decode(bin){
 if(!bin.byteLength||bin.byteLength%21!==0)throw new Error('Incomplete scene')
 const data=new DataView(bin),mesh=new Float32Array(bin.byteLength/21*18)
 for(let i=0,j=0;i<bin.byteLength;i+=21)for(let k=0;k<18;k+=6){
 for(let q=0;q<3;q++)mesh[j++]=data.getInt16(i+k+q*2,true)/32
 for(let q=0;q<3;q++)mesh[j++]=data.getUint8(i+18+q)
 }
 return mesh
}
const VS=`precision highp float;
attribute vec3 point,paint;
uniform vec4 target,angle,screen;
varying vec3 col,world;
varying vec2 uv;
varying float depth;
void main(){
 vec3 d=point-target.xyz;
 float u=dot(d.xy,vec2(angle.x,-angle.y));
 float v=dot(d.xy,angle.yx);
 float D=target.w-v*angle.z-d.z*angle.w;
 gl_Position=vec4(screen.x*u+screen.z*D,-screen.y*(v*angle.w-d.z*angle.z)+screen.w*D,1.00001*D-max(0.60,target.w*.12),D);
 depth=D;world=point;uv=(point.xy-vec2(-512.,-340.))/1024.;col=paint/255.;
}`
const FS=`precision highp float;
varying vec3 col,world;
varying vec2 uv;
varying float depth;
uniform sampler2D terrain,grain,tree,cloth,sod;
uniform float ground,dist;
void main(){
 vec3 c=col;
 vec2 coord=world.xy+world.z*vec2(.4,.83);
 if(ground>1.5){
  vec3 m=col*255.;
  vec4 a=ground>2.5?texture2D(cloth,m.xy):texture2D(tree,m.xy);
  if(a.a<.17)discard;
  float haze=smoothstep(30.,460.,depth)*.26;
  vec3 light=a.rgb*m.z*vec3(1.04,1.,.97);
  if(ground<2.5)light=light*vec3(.96,.91,.81)+vec3(.005,.012,.018);
  gl_FragColor=vec4(mix(light,vec3(.854,.90,.92),haze),a.a);
  return;
 }
 if(ground>.5){
  if(dist<1.&&depth>510.)discard;
  c=texture2D(terrain,uv).rgb;
  float d=max(abs(uv.x-.5),abs(uv.y-.5));

  float k=(texture2D(grain,coord*.087,-.66).r-.5)*.34+(texture2D(grain,coord*.039,-.74).r-.5)*.22;
  if(dist<1.){
   vec2 q=world.xy;
   float across=abs(q.x),crossing=min(abs(q.y+12.),abs(q.y-132.));
   bool avenue=across<12.67&&q.y>=-22.&&q.y<304.;
   bool crossroad=(abs(q.y+12.)<9.89&&q.x>-116.&&q.x<165.)||(abs(q.y-132.)<9.89&&q.x>-159.&&q.x<138.);
   float close=1.-smoothstep(95.,205.,depth);
   if(avenue||crossroad){
    float lat=avenue?across:crossing;
    float along=avenue?q.y:q.x+99.;
    float edge=avenue?12.67:9.89;
    float shadow=min(1.,max(.5,c.r*3.58));
    float light=texture2D(grain,q*.033).r-.5;
    vec3 bitumen=(vec3(.349,.333,.336)+light*.225+k*.48+(.00125*min(64.,depth)-.027)+.012*cos(lat*1.345))*shadow;
    float white=(1.-smoothstep(.123,.18,lat))*step(mod(along+4.,13.),3.7);
    if((crossroad&&across<15.)||(avenue&&crossing<12.))white=0.;
    if(avenue!=crossroad)bitumen*=1.-.26*smoothstep(edge-.6,edge,lat);
    bitumen=mix(bitumen,vec3(.975,.955,.904)*shadow,white*.93);
    c=mix(c,bitumen,close);
   }else if(c.g>c.r+.018&&c.g>c.b+.06){
    vec3 turf=texture2D(sod,q*.041,-1.68).rgb;
    float contact=clamp(c.g*1.61,.42,1.05);
    vec3 grass=(.71*turf+.29*c)*vec3(1.15,1.01,.935)*contact+k*.33;
    c=mix(c,grass,close*.94);
   }else c+=k*.57;
  }else c+=k*(c.g>c.r+.04?vec3(1.21,1.,.58):vec3(.7));
 }else{
  float tree=step(c.r*.999+.028,c.g)*step(c.b+.04,c.g);
  float leaf=(texture2D(grain,coord*.029).r-.5)+(texture2D(grain,coord*.092).r-.5)*.64;
  c+=leaf*.23*tree*vec3(1.06,.97,.66);
  c+=.11*(texture2D(grain,coord*.157).r-.5);
  if(tree>.5)c=mix(c,c*vec3(.68,.76,.87),.5*clamp(1.-world.z*.14,0.,1.));
 }
 float fog=dist<1.?smoothstep(25.,480.,depth)*.41:smoothstep(115.,560.,depth-dist)*.15;
 c=clamp((c-.37)*1.06+.37,0.,1.);
 if(dist<1.){
  float glow=clamp(.07+.20*(.5-fract(world.x*.00021+.5)),.0,.18);
  c*=vec3(1.026,.998,.976);
  c=mix(c,vec3(.99,.85,.56),glow*.25);
 }
 gl_FragColor=vec4(mix(c,vec3(.895,.94,.94),fog),1.);
}`
export function graphics(el,{image,tree,cloth,sod,mesh,grain}){
 let gl=el.getContext('webgl2',{antialias:true,powerPreference:'low-power'})
 if(!gl||gl.getParameter(gl.MAX_TEXTURE_SIZE)<image.width)throw Error('Software path')
 const p=gl.createProgram()
 for(const [type,src] of [[gl.VERTEX_SHADER,VS],[gl.FRAGMENT_SHADER,FS]]){
 let s=gl.createShader(type);gl.shaderSource(s,src);gl.compileShader(s)
 if(!gl.getShaderParameter(s,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(s));gl.attachShader(p,s)}
 gl.linkProgram(p);if(!gl.getProgramParameter(p,gl.LINK_STATUS))throw Error('Shader');gl.useProgram(p)
 let u={};for(let n of ['target','angle','screen','dist','ground'])u[n]=gl.getUniformLocation(p,n)
 let pos=gl.getAttribLocation(p,'point'),color=gl.getAttribLocation(p,'paint')
 gl.enableVertexAttribArray(pos);gl.enableVertexAttribArray(color);gl.enable(gl.DEPTH_TEST);gl.depthFunc(gl.LEQUAL);gl.clearColor(0,0,0,0)
 gl.bindTexture(gl.TEXTURE_2D,gl.createTexture());gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,image)
 gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.MIRRORED_REPEAT);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.MIRRORED_REPEAT);gl.generateMipmap(gl.TEXTURE_2D)
 gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR)
 const ext=gl.getExtension('EXT_texture_filter_anisotropic')
 if(ext)gl.texParameterf(gl.TEXTURE_2D,ext.TEXTURE_MAX_ANISOTROPY_EXT,Math.min(4,gl.getParameter(ext.MAX_TEXTURE_MAX_ANISOTROPY_EXT)))
 gl.uniform1i(gl.getUniformLocation(p,'terrain'),0)
 gl.activeTexture(gl.TEXTURE1);gl.bindTexture(gl.TEXTURE_2D,gl.createTexture())
 gl.texImage2D(gl.TEXTURE_2D,0,gl.R8,512,512,0,gl.RED,gl.UNSIGNED_BYTE,new Uint8Array(grain.buffer));gl.generateMipmap(gl.TEXTURE_2D)
 gl.uniform1i(gl.getUniformLocation(p,'grain'),1)
 for(const [name,im,index] of [['tree',tree,2],['cloth',cloth,3],['sod',sod,4]]){
  gl.activeTexture(gl.TEXTURE0+index);gl.bindTexture(gl.TEXTURE_2D,gl.createTexture())
  gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,im)
  const wrap=index===4?gl.MIRRORED_REPEAT:gl.CLAMP_TO_EDGE
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,wrap);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,wrap)
  gl.generateMipmap(gl.TEXTURE_2D);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR)
  if(index===4&&ext)gl.texParameterf(gl.TEXTURE_2D,ext.TEXTURE_MAX_ANISOTROPY_EXT,Math.min(4,gl.getParameter(ext.MAX_TEXTURE_MAX_ANISOTROPY_EXT)))
  gl.uniform1i(gl.getUniformLocation(p,name),index)
 }
 gl.activeTexture(gl.TEXTURE0)
 const upload=arr=>{let b=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,b);gl.bufferData(gl.ARRAY_BUFFER,arr,gl.STATIC_DRAW);return b}
 let world=upload(mesh),floor=upload(new Float32Array([[-2600,-2300],[2600,-2300],[2600,2700],[-2600,-2300],[2600,2700],[-2600,2700]].flatMap(a=>[...a,0,0,0,0]))),dyn=gl.createBuffer()
 function draw(b,count,arr){gl.bindBuffer(gl.ARRAY_BUFFER,b);if(arr)gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(arr),gl.STREAM_DRAW);gl.vertexAttribPointer(pos,3,gl.FLOAT,false,24,0);gl.vertexAttribPointer(color,3,gl.FLOAT,false,24,12);gl.drawArrays(gl.TRIANGLES,0,count)}
 return (v,actors,people)=>{
 gl.viewport(0,0,el.width,el.height);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT)
 gl.uniform4f(u.target,v.x,v.z,v.h,v.D);gl.uniform4f(u.angle,v.c,v.s,v.co,v.si);gl.uniform4f(u.screen,2*v.f/v.w,2*v.f/v.H,2*v.cx/v.w-1,1-2*v.cy/v.H)
 gl.uniform1f(u.dist,v.D);gl.uniform1f(u.ground,1);draw(floor,6);gl.uniform1f(u.ground,0);draw(world,v.h>1?structures:mesh.length/6);draw(dyn,actors.length/6,actors)
 if(v.h>1){
  gl.enable(gl.BLEND);gl.blendFuncSeparate(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA,gl.ONE,gl.ONE_MINUS_SRC_ALPHA)
  gl.uniform1f(u.ground,2);const p=grove(v);draw(dyn,p.length/6,p)
  if(people?.length){gl.uniform1f(u.ground,3);draw(dyn,people.length/6,people)}
  gl.disable(gl.BLEND)
 }
 }
}
// A software z buffer for browsers without a graphics context. Cache the static layer between frames.
export function software(el,{image,tree,cloth,sod,mesh,grain},create=()=>document.createElement('canvas')){
 let ctx=el.getContext('2d'),cn=create();cn.width=cn.height=3072;let g=cn.getContext('2d');g.drawImage(image,0,0)
 const tex=new Uint32Array(g.getImageData(0,0,3072,3072).data.buffer)
 const surface=(img,w=img.width,h=img.height)=>{
  cn.width=w;cn.height=h;g.drawImage(img,0,0,w,h)
  return {w,h,tex:new Uint32Array(g.getImageData(0,0,w,h).data.buffer)}
 }
 const atlas=surface(cloth),leaves=[surface(tree),surface(tree,864,648),surface(tree,432,324),surface(tree,216,162),surface(tree,108,81)],patch=surface(sod,512,512).tex
 cn.width=cn.height=1
 // Keep contiguous triangle batches. A street-level camera normally sees only part of the development.
 const batches=[]
 for(let start=0;start<mesh.length;start+=18*96){
  let l=Infinity,t=l,y0=l,r=-l,b=r,y1=r
  const end=min(start+18*96,mesh.length)
  for(let j=start;j<end;j+=6){
   l=min(l,mesh[j]);r=max(r,mesh[j]);t=min(t,mesh[j+1]);b=max(b,mesh[j+1]);y0=min(y0,mesh[j+2]);y1=max(y1,mesh[j+2])
  }
  batches.push({start,end,x:(l+r)/2,z:(t+b)/2,y:(y0+y1)/2,r:Math.hypot(r-l,b-t,y1-y0)*.5})
 }
 function staticScene(v){
  const left=v.cx/v.f,right=(v.w-v.cx)/v.f,top=v.cy/v.f,bottom=(v.H-v.cy)/v.f
  const L=Math.hypot(1,left),R=Math.hypot(1,right),T=Math.hypot(1,top),B=Math.hypot(1,bottom)
  for(const batch of batches){
   let dx=batch.x-v.x,dz=batch.z-v.z,h=batch.y-v.h,r=batch.r
   let a=dx*v.c-dz*v.s,u=dx*v.s+dz*v.c,vv=u*v.si-h*v.co,d=v.D-u*v.co-h*v.si
   if(d+r<.28||a+r*L< -d*left||a-r*R>d*right||vv+r*T< -d*top||vv-r*B>d*bottom)continue
   if(v.h>1&&batch.start>=structures*6)break
   draw(mesh,v,batch.start,v.h>1?min(batch.end,structures*6):batch.end)
  }
 }
 const mirror=x=>{x%=6144;if(x<0)x+=6144;return x<3072?x|0:6143-(x|0)}
 const byte=n=>n<=0?0:n>=255?255:n|0
 function blend(r,g,b){return 0xff000000|byte(r)|(byte(g)<<8)|(byte(b)<<16)}
 const delta=new Int16Array(512*512)
 for(let i=0;i<delta.length;i++)delta[i]=grain[i]-128
 let key='',buf,col,depth,base,bd,w,H,kx,ky
 function draw(p,v,start=0,end=p.length,material=0){
 let X=new Float64Array(3),Y=new Float64Array(3),Z=new Float64Array(3)
 for(let i=start;i<end;i+=18){
 let good=true
 for(let j=0,a=i;j<3;j++,a+=6){
 let x=p[a]-v.x,z=p[a+1]-v.z,h=p[a+2]-v.h,b=x*v.s+z*v.c,d=v.D-b*v.co-h*v.si
 if(d<.28){good=false;break}
 X[j]=(v.cx+v.f*(x*v.c-z*v.s)/d)*kx;Y[j]=(v.cy+v.f*(b*v.si-h*v.co)/d)*ky;Z[j]=1/d
 }
 if(!good)continue
 const x0=max(0,ceil(min(X[0],X[1],X[2]))),x1=min(w-1,floor(max(X[0],X[1],X[2])));if(x0>x1)continue
 const y0=max(0,ceil(min(Y[0],Y[1],Y[2]))),y1=min(H-1,floor(max(Y[0],Y[1],Y[2])));if(y0>y1)continue
 let a=X[1]-X[0],b=Y[1]-Y[0],c=X[2]-X[0],d=Y[2]-Y[0],det=a*d-b*c
 if(abs(det)<.025)continue
 let ux=d/det,uy=-c/det,vx=-b/det,vy=a/det
 if(material){
  const fog=min(1,max(0,(1/Z[0]-30)/430)),haze=.265*fog*fog*(3-2*fog),val=p[i+5]*(1-haze)
  const m=material===1?leaves[min(4,max(0,Math.round(Math.log2(1536/(v.f*ky*32*Z[0])))))]:atlas
  const {w:tw,h:th,tex:pixels}=m,ax=p[i+3]*tw*Z[0],ay=p[i+4]*th*Z[0],bx=p[i+9]*tw*Z[1]-ax,by=p[i+10]*th*Z[1]-ay,dx=p[i+15]*tw*Z[2]-ax,dy=p[i+16]*th*Z[2]-ay
  const r1=val*(material===1?.992:1.04),g1=val*(material===1?.94:1),b1=val*(material===1?.86:.97)
  for(let y=y0;y<=y1;y++){
   let u=ux*(x0-X[0])+uy*(y-Y[0]),r=vx*(x0-X[0])+vy*(y-Y[0])
   for(let j=y*w+x0,limit=y*w+x1;j<=limit;j++,u+=ux,r+=vx){
    if(u<-.00001||r<-.00001||u+r>1.00001)continue
    const d=Z[0]+u*(Z[1]-Z[0])+r*(Z[2]-Z[0])
    if(d<depth[j])continue
    const k=((ax+u*bx+r*dx)/d|0)+tw*((ay+u*by+r*dy)/d|0),src=pixels[k],alpha=src>>>24
    if(alpha<40)continue
    depth[j]=d
    let R=(src&255)*r1+haze*224,G=(src>>8&255)*g1+haze*232,B=(src>>16&255)*b1+haze*238
    if(alpha<254){
     const t=col[j],a=alpha/255
     if((t>>>24)===0){col[j]=((alpha<<24)|(byte(B)<<16)|(byte(G)<<8)|byte(R));continue}
     R=R*a+(1-a)*(t&255);G=G*a+(1-a)*(t>>8&255);B=B*a+(1-a)*(t>>16&255)
    }
    col[j]=blend(R,G,B)
   }
  }
  continue
 }
 let fog=v.h>2?max(0,min(.4,(1/Z[0]-55)*.00077)):max(0,min(.14,(1/Z[0]-v.D-110)*.00054)),inv=1-fog
 let color=0xff000000|((p[i+5]*inv+fog*244)<<16)|((p[i+4]*inv+fog*239)<<8)|((p[i+3]*inv+fog*231)|0)
 let red=color&255,green=color>>8&255,blue=color>>16&255,leaf=green>red+7&&green>blue+9,rate=leaf?.36:.075
 const U=(p[i]*14+p[i+2]*6)|0,V=(p[i+1]*14+p[i+2]*10)|0
 let n00=delta[(U&511)+((V&511)<<9)],n01=delta[((U+3)&511)+(((V+9)&511)<<9)]
 let base=leaf?(n00+n01)*.085:0
 const xStep=max(1,min(11,Math.round(32/Z[0]/v.f))),origin=p[i+2]>.11
 for(let y=y0;y<=y1;y++){
 let u=ux*(x0-X[0])+uy*(y-Y[0]),r=vx*(x0-X[0])+vy*(y-Y[0])
 for(let j=y*w+x0,end=y*w+x1;j<=end;j++,u+=ux,r+=vx){
 if(u<-.00001||r<-.00001||r+u>1.00001)continue
 let d=Z[0]+u*(Z[1]-Z[0])+r*(Z[2]-Z[0]);if(d>=depth[j]){depth[j]=d;
 if(!origin||!leaf&&v.h<2){col[j]=color}
 else{
 let noise=base+delta[(((j-y*w)*xStep+U)&511)+(((y*xStep+V)&511)<<9)]*rate
 col[j]=blend(red+noise,green+noise,blue+noise*.77)
 }}
 }}
 }}
 return (v,actors,people)=>{
 w=el.width;H=el.height;kx=w/v.w;ky=H/v.H
 let next=[w,H,v.cx,v.cy,v.f,v.x,v.z,v.c,v.s,v.si,v.D,v.h].join()
 if(!buf||buf.width!==w||buf.height!==H){buf=ctx.createImageData(w,H);col=new Uint32Array(buf.data.buffer);depth=new Float32Array(w*H);bd=new Float32Array(w*H);base=new Uint32Array(w*H)}
 if(next!==key){
 key=next
 for(let j=0;j<H;j++){
 let l=((j+.5)/ky-v.cy)/v.f,b=(l*(v.D+v.h*v.si)-v.h*v.co)/(v.si+l*v.co),D=v.D-b*v.co+v.h*v.si,start=j*w
 if(D<=0||(v.h>1&&D>510)){col.fill(0,start,start+w);depth.fill(0,start,start+w);continue}
 let inc=D/v.f/kx,a=(.5-v.cx*kx)*inc,x=(v.x+a*v.c+b*v.s+512)*3,z=(v.z-a*v.s+b*v.c+340)*3,dx=inc*v.c*3,dz=-inc*v.s*3
 if(v.h>1||D/v.f<.17){
 const amp=max(0,min(1,(.23-D/v.f)*6))
 for(let i=0;i<w;i++,x+=dx,z+=dz){
  if(x<0||x>=3071||z<0||z>=3071){col[start+i]=tex[mirror(x)+3072*mirror(z)];continue}
  let xx=x|0,zz=z|0,idx=xx+zz*3072,fx=x-xx,fz=z-zz,k=(1-fx)*(1-fz),m=fx*(1-fz),l=fz*(1-fx),n=fz*fx
  let A=tex[idx],B=tex[idx+1],C=tex[idx+3072],E=tex[idx+3073]
  let r=(A&255)*k+(B&255)*m+(C&255)*l+(E&255)*n
  let green=((A>>8)&255)*k+((B>>8)&255)*m+((C>>8)&255)*l+((E>>8)&255)*n
  let blue=((A>>16)&255)*k+((B>>16)&255)*m+((C>>16)&255)*l+((E>>16)&255)*n
  if(v.h>1&&D<174){
   const X=x/3-512,Y=z/3-340,across=abs(X),cross=min(abs(Y+12),abs(Y-132))
   const avenue=across<12.67&&Y>=-22&&Y<304,crossroad=(abs(Y+12)<9.89&&X>-116&&X<165)||(abs(Y-132)<9.89&&X>-159&&X<138)
   const mix=min(1,(174-D)*.015)
   if(avenue||crossroad){
    const lat=avenue?across:cross,along=avenue?Y:X+99,shadow=min(1,max(.5,r*.014))
    let light=delta[((X*17)&511)+(((Y*17)&511)<<9)]*.16
    let white=max(0,min(1,(.179-lat)/.075))*(((along+654)%13<3.7&&!(crossroad&&across<15)&&!(avenue&&cross<12))?1:0)
    let tar=(79+.23*min(D,64)+light*1.4+white*152)*shadow
    if(avenue!==crossroad)tar*=1-.22*max(0,1-((avenue?12.67:9.89)-lat)*1.7)
    r+=(tar-r)*mix;green+=(tar-4-green)*mix;blue+=(tar-3-blue)*mix
   }else if(green>r+5&&green>blue+15){
    const s=patch[((X*21)&511)+(((Y*21)&511)<<9)],contact=min(1.04,max(.4,green*.0063))
    r+=((s&255)*1.16*contact-r)*mix*.69;green+=((s>>8&255)*contact-green)*mix*.69;blue+=((s>>16&255)*contact-blue)*mix*.69
   }
  }
  const noise=(delta[((x*14.97)&511)+(((z*14.97)&511)<<9)]*.358+delta[((x*5.7)&511)+(((z*5.7)&511)<<9)]*.18)*amp
  const k2=green>r+6?1.05:.53
  col[start+i]=blend(r+noise*k2,green+noise*k2,blue+noise*.61)
 }}else for(let i=0;i<w;i++,x+=dx,z+=dz)col[start+i]=x>=0&&x<3072&&z>=0&&z<3072?tex[(x|0)+(z|0)*3072]:tex[mirror(x)+3072*mirror(z)]
 depth.fill(1/D,start,start+w)}
 staticScene(v)
 if(v.h>1){let plants=grove(v);draw(plants,v,0,plants.length,1)}
 base.set(col);bd.set(depth)
 }else{col.set(base);depth.set(bd)}
 draw(actors,v);if(people?.length)draw(people,v,0,people.length,2);ctx.putImageData(buf,0,0)
 }
}
