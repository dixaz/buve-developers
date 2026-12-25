// Width, depth and coordinates in feet. The two schedules repeat plot numbers.
// The preview uses A for orange and B for yellow. Areas are transcribed, not estimated.
const A=[960,960,1200,1200,1200,1200,1607.5,1337.5,1100,1260,1200,1470,960,960,1200,1260,1100,1100,1337.5,1607.5,1320,1320,1200,1200,1530,1427.2,1280,1280,1408,1408,1395.5,1050,1050,1087.5,1344,1280,1280,1280,1376];
const B=[2796,1942.5,1978.5,2950,3000,3000,4000,3500,3000,3000,3000,3200,2185.5,2202,2220,1528];
export const booked=[],sold=[];
export const palette={available:['#76d198','#004a31','#daf6e5'],booked:['#ffbc59','#804000','#fff0cd'],sold:['#e78d81','#812c2b','#fde1de']},plots=[];
const rect=(x,z,w,d,c='')=>[...(c==='NW'?[[x,z+5],[x+5,z]]:[[x,z]]),...(c==='NE'?[[x+w-5,z],[x+w,z+5]]:[[x+w,z]]),...(c==='SE'?[[x+w,z+d-5],[x+w-5,z+d]]:[[x+w,z+d]]),...(c==='SW'?[[x+5,z+d],[x,z+d-5]]:[[x,z+d]])];
function add(n,shape,face,width,length,group='A',cx,cz){
 const id=group+n,area=(group==='A'?A:B)[n-1],mid=i=>{const a=shape.map(p=>p[i]);return (Math.min(...a)+Math.max(...a))/2};
 const road=group==='B'?(face.length>1?'H30':'H'):face.length>1?'24 & 30':face==='E'?'30':'24';
 plots.push({id,n,shape,group,x:cx??mid(0),z:cz??mid(1),area,face,width,length,road,status:booked.includes(id)?'booked':sold.includes(id)?'sold':'available',water:null,solar:null});
}
function row(x,z,d,widths,start,dir,face,corner){
 for(const [i,w] of widths.entries()){let f=i===0&&corner?corner:face;add(start+i*dir,rect(x,z,w,d,f),f,w,d);x+=w}
}
row(15,0,60,[27,20,20,20,20,16,16],7,-1,'N','NW');
row(-106,0,60,[20,21],11,-1,'N');
add(12,[[-123,0],[-106,0],[-106,60],[-138,60]],'N','17–32',60,'A',-118.5);
row(-138,60,60,[16,16,20,21],13,1,'S');
for(let [i,z] of [0,27,49,71,93,144,166,187].entries()){
 const w=[27,22,22,22,27,22,21,21][i],f=['NE','E','E','E','SE','NE','E','E'][i];
 add([8,9,17,18,19,34,33,32][i],rect(-65,z,50,w,f),f,w,50);
}
row(15,60,60,[27,22,22,20,20],20,1,'S','SW');
add(25,[[126,60],[157,60],[146,120],[126,120]],'S','20–31',60);
row(15,144,64,[22,22,22,20,20],31,-1,'N','NW');
add(26,[[121,144],[142,144],[138,164],[144.5,208],[121,208]],'N','21–23.6',64);
row(-146,144,64,[20,20,20,21],38,-1,'N');
add(39,[[-163,144],[-146,144],[-146,208],[-172,208],[-166,155]],'N','17–26',64,'A',-157);
const front=(n,pts,w,l,x,z)=>add(n,pts,n===7?'SW':n===8?'SE':'S',w,l,'B',x,z);
let x=15;
for(let [i,w] of [40,30,30,29.5].entries()){front(7-i,rect(x,208,w,100),i==3?'29′ 5″':w,100);x+=w}
front(3,[[144.5,208],[150.5,241.58],[174.5,241.58],[174.5,308],[144.5,308]],30,'66′ 5″',159.5,274.8);
front(2,[[174.5,241.58],[204.5,242.67],[204.5,308],[174.5,308]],30,'65′ 4″–66′ 5″');
front(1,[[204.5,242.67],[263.83,244.25],[226.25,308],[204.5,308]],'21′ 9″–59′ 4″','65′ 4″ / 72′ 2″',225);
x=-15;
for(let [i,w] of [35,30,30,30,32].entries()){x-=w;front(8+i,rect(x,208,w,100),w,100)}
const d=[73.08,73.58,74.25,74.67,74.67];
for(let [i,w] of [30,30,30,20.42].entries()){x-=w;front(13+i,[[x,308-d[i+1]],[x+w,308-d[i]],[x+w,308],[x,308]],i===3?'20′ 5″':w,['73′ 1″','73′ 7″','74′ 3″','74′ 8″'][i])}
plots.sort((a,b)=>a.group.localeCompare(b.group)||a.n-b.n);
export const byId=Object.fromEntries(plots.map(p=>[p.id,p]));
export function applyPlotStatuses(serverPlots){
 if(!Array.isArray(serverPlots))return;
 for(const item of serverPlots){
  const p=byId[item.plotId||item.id];
  if(!p)continue;
  if(item.status&&palette[item.status])p.status=item.status;
  if('water'in item)p.water=item.water;
  if('solar'in item)p.solar=item.solar;
 }
}
export const north=[[-117,-24],[-99,-102],[-95,-99],[-15,-84.25],[15,-76.25],[75,-59.25],[135,-42.25],[171,-32],[170,-24]];
export function inside([x,z],s){let h=false;for(let i=0,j=s.length-1;i<s.length;j=i++){const [a,b]=s[i],[c,d]=s[j];if((b>z)!=(d>z)&&x<(c-a)*(z-b)/(d-b)+a)h=!h}return h}
