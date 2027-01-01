(()=>{'use strict';
if(window.VRTHraGardenHouse)return;
window.VRTHraGardenHouse={mount(host,groups,open,platform,T){
const title=T('江南水鄉 · 3D 房屋','Jiangnan garden · 3D houses','សួនបុរាណ · ផ្ទះ 3D');
const sh=host.shadowRoot||host.attachShadow({mode:'open'});
sh.innerHTML='<style>:host{display:block;min-width:0}:host([hidden]){display:none!important}*{box-sizing:border-box}.shell{border:1px solid #9fae9f;border-radius:13px;overflow:hidden;background:#e5e8de;color:#2d413a;font:13px system-ui,sans-serif}.bar,.links{display:flex;gap:5px;flex-wrap:wrap;align-items:center;padding:8px;background:#f5f4ec}.bar strong{font-size:15px;margin-right:auto}.bar button,.bar select,.links button{min-height:40px;font:inherit;border:1px solid #aabbb2;border-radius:7px;padding:7px 9px;background:#fff;color:#304c43;cursor:pointer}.bar button[aria-pressed=true],.links button[aria-pressed=true]{background:#35675d;color:white}.view{position:relative;overflow:hidden;background:radial-gradient(ellipse at 50% 40%,#faf8ef,#c9d3c5)}.view canvas{display:block;width:100%;height:clamp(310px,91vw,525px);touch-action:none}.pins{position:absolute;inset:0;pointer-events:none}.pins button{position:absolute;transform:translate(-50%,-100%);pointer-events:auto;max-width:130px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;border:1px solid #e9f2e7;background:#203d37e9;color:white;border-radius:8px;padding:7px 9px;font:700 12px system-ui;cursor:pointer}.note{padding:6px 9px;font-size:11px;background:#f5f4ec}.sub{border-top:1px solid #cbd0c6}.sub[hidden],.direct[hidden],.groups[hidden],.pins[hidden],.bar button[hidden]{display:none!important}.direct{display:grid;grid-template-columns:repeat(3,minmax(0,1fr))}.direct button{min-height:44px;font-weight:650}.bar select{max-width:100%}@media(max-width:520px){.direct{grid-template-columns:repeat(2,minmax(0,1fr))}}.groups,.sub{display:grid;grid-template-columns:repeat(3,minmax(0,1fr))}.sub button{background:#e9f1e6;font-weight:700}.groups button{min-height:44px}.pins button[aria-pressed=true]{background:#a44d2e;border-color:#fff3d5}@media(max-width:520px){.groups,.sub{grid-template-columns:repeat(2,minmax(0,1fr))}.bar strong{width:100%;margin-bottom:2px}.pins button{font-size:11px;max-width:112px;padding:6px 7px}}:host-context(.vrt-menu-full) .view canvas{height:clamp(280px,60dvh,690px)}</style><div class="shell"><div class="bar"><strong></strong><button data-a="motion"></button><button data-a="life"></button><select data-a="season" aria-label="Season"><option value="0"></option><option value="1"></option><option value="2"></option><option value="3"></option></select><select data-a="light"><option value="0"></option><option value="1"></option><option value="2"></option></select><button data-a="lamps" hidden></button><select data-a="layout" aria-label="Menu layout"><option value="house"></option><option value="above"></option><option value="below"></option><option value="scene"></option></select><button data-a="minus">−</button><span data-a="zoom">100%</span><button data-a="plus">＋</button><button data-a="reset">1:1</button></div><div class="links direct" hidden></div><div class="view" data-noswipe="1"><canvas data-noswipe="1"></canvas><div class="pins"></div></div><div class="links groups"></div><div class="links sub" hidden></div><div class="note"></div></div>';
const q=s=>sh.querySelector(s),ctrl=n=>q('[data-a="'+n+'"]'),pins=q('.pins');let C=q('canvas');q('strong').textContent=title;C.setAttribute('aria-label',title);
[['日景','Day','ថ្ងៃ'],['夕陽','Dusk','ល្ងាច'],['夜景','Night','យប់']].forEach((v,i)=>ctrl('light').options[i].textContent=T(...v));
[['春季','Spring','និទាឃរដូវ'],['夏季','Summer','រដូវក្តៅ'],['秋季','Autumn','រដូវស្លឹកឈើជ្រុះ'],['冬季','Winter','រដូវរងា']].forEach((v,i)=>ctrl('season').options[i].textContent=T(...v));
[['房屋標籤','House labels','ស្លាកផ្ទះ'],['選單在上方','Menu above','ម៉ឺនុយខាងលើ'],['選單在下方','Menu below','ម៉ឺនុយខាងក្រោម'],['純庭園','Garden only','សួនតែប៉ុណ្ណោះ']].forEach((v,i)=>ctrl('layout').options[i].textContent=T(...v));
const key='hra_garden_v1_'+platform;let saved={};try{saved=JSON.parse(localStorage.getItem(key)||'{}')}catch(_){}
let season=[0,1,2,3].includes(saved.season)?saved.season:2,lamps=saved.lamps!==false,layout=["house","above","below","scene"].includes(saved.layout)?saved.layout:"house",activity=saved.activity!==false&&!matchMedia("(prefers-reduced-motion: reduce)").matches;
let yaw=.45,pitch=.57,zoom=1,light=[0,1,2].includes(saved.light)?saved.light:0,motion=saved.motion===true&&!matchMedia('(prefers-reduced-motion: reduce)').matches,dead=false,visible=true,raf=0,last=0,time=0,W=1,H=1,scale=1,focus=-1,dirty=true,drag=new Map(),pinch=0;
const rgb=h=>[0,2,4].map(i=>parseInt(h.slice(i,i+2),16)/255),minus=(a,b)=>a.map((v,i)=>v-b[i]),cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]],unit=a=>{let l=Math.hypot(...a)||1;return a.map(v=>v/l)},dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
let mesh=[];function tri(a,b,c,k){mesh.push({a,b,c,n:unit(cross(minus(b,a),minus(c,a))),k:rgb(k)})}function quad(a,b,c,d,k){tri(a,b,c,k);tri(a,c,d,k)}
function box(x,y,z,w,h,d,k){let p=[[-w/2,-h/2,-d/2],[w/2,-h/2,-d/2],[w/2,-h/2,d/2],[-w/2,-h/2,d/2],[-w/2,h/2,-d/2],[w/2,h/2,-d/2],[w/2,h/2,d/2],[-w/2,h/2,d/2]].map(a=>[a[0]+x,a[1]+y,a[2]+z]);for(let f of [[0,1,2,3],[4,7,6,5],[0,4,5,1],[1,5,6,2],[2,6,7,3],[3,7,4,0]])quad(...f.map(i=>p[i]),k)}
function ell(x,y,z,rx,ry,rz,k,n=9,m=5){if(lowDetail){n=Math.min(n,6);m=Math.min(m,3)}let p=(a,b)=>[x+rx*Math.sin(b)*Math.cos(a),y+ry*Math.cos(b),z+rz*Math.sin(b)*Math.sin(a)];for(let j=0;j<m;j++)for(let i=0;i<n;i++){let a=i*2*Math.PI/n,b=(i+1)*2*Math.PI/n,t=j*Math.PI/m,u=(j+1)*Math.PI/m;quad(p(a,t),p(b,t),p(b,u),p(a,u),k)}}
function cyl(x,y,z,r,h,k,r2=r,n=9){for(let i=0;i<n;i++){let a=i*2*Math.PI/n,b=(i+1)*2*Math.PI/n,p=[x+r*Math.cos(a),y-h/2,z+r*Math.sin(a)],q=[x+r*Math.cos(b),y-h/2,z+r*Math.sin(b)],u=[x+r2*Math.cos(a),y+h/2,z+r2*Math.sin(a)],v=[x+r2*Math.cos(b),y+h/2,z+r2*Math.sin(b)];quad(p,u,v,q,k);tri([x,y+h/2,z],v,u,k);tri([x,y-h/2,z],p,q,k)}}
let gl=null,ctx=null,prog=null,uniforms={},buffers=new Map(),renderer='2D',waterMesh=[],pondBoundary=[],waterProgram=null,waterUniforms={},reflection=null,reflectionStamp=-100;const WATER_Y=-.116;
try{gl=C.getContext('webgl',{alpha:true,antialias:true,powerPreference:'low-power'});if(gl){const compile=(type,src)=>{let s=gl.createShader(type);gl.shaderSource(s,src);gl.compileShader(s);if(!gl.getShaderParameter(s,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(s));return s};prog=gl.createProgram();gl.attachShader(prog,compile(gl.VERTEX_SHADER,'attribute vec3 p,n,k;uniform vec2 cam,fit,shift,rot;uniform float elev,level;uniform mediump float mirror;varying mediump vec3 col;varying mediump float rawHeight;void main(){vec3 a=vec3(p.x*rot.x-p.z*rot.y,p.y,p.x*rot.y+p.z*rot.x)+vec3(shift.x,elev,shift.y);rawHeight=a.y;if(mirror>.5)a.y=-.232-a.y;vec3 nn=vec3(n.x*rot.x-n.z*rot.y,n.y,n.x*rot.y+n.z*rot.x);float u=a.x*cam.x-a.z*cam.y,v=a.x*cam.y+a.z*cam.x;float sy=(a.y-1.0)*cos(level)-v*sin(level);float depth=v*cos(level)+(a.y-1.0)*sin(level);gl_Position=vec4(u*fit.x,sy*fit.y,-depth/35.,1.);col=k*(.67+.33*max(0.,dot(nn,normalize(vec3(-.45,.85,.65))))); }'));gl.attachShader(prog,compile(gl.FRAGMENT_SHADER,'precision mediump float;varying mediump vec3 col;varying mediump float rawHeight;uniform vec3 tint;uniform mediump float mirror;void main(){if(mirror>.5&&rawHeight<-.108)discard;gl_FragColor=vec4(col*tint,1.);}'));gl.linkProgram(prog);if(!gl.getProgramParameter(prog,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(prog));gl.useProgram(prog);for(let k of ['cam','fit','shift','rot','elev','level','tint','mirror'])uniforms[k]=gl.getUniformLocation(prog,k);gl.enable(gl.DEPTH_TEST);gl.clearColor(0,0,0,0);renderer='WebGL'}}
catch(e){gl=null;let nc=C.cloneNode();C.replaceWith(nc);C=nc}
if(!gl)ctx=C.getContext('2d');
const lowDetail=!gl;
function buildGarden(){
// Original miniature Jiangnan courtyard geometry. Shared PSJ orbit renderer, no external assets.
let seed=138;function rnd(){seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296}
const ground=['a8b17b','81975f','a09b75','cbd1c7'][season],water=['6ea6a0','699c91','63807a','839fa8'][season],white='e7dfc9',timber='655143',dark='424a4c',stone='a5a396',roofColors=['3d4648','4b5453','566060','465052'];
function beam(a,b,r1,r2,k,n=7){
 if(lowDetail)n=4;let axis=unit(minus(b,a)),u=unit(cross(axis,Math.abs(axis[1])>.9?[1,0,0]:[0,1,0])),v=unit(cross(axis,u));
 const p=(c,r,i)=>{let t=i*2*Math.PI/n;return c.map((x,j)=>x+r*(u[j]*Math.cos(t)+v[j]*Math.sin(t)))};
 for(let i=0;i<n;i++){let a0=p(a,r1,i),a1=p(a,r1,i+1),b0=p(b,r2,i),b1=p(b,r2,i+1);quad(a0,a1,b1,b0,k);if(!lowDetail){tri(a,a1,a0,k);tri(b,b0,b1,k)}}
}
function rock(x,z,s=.34,y=.02){
 let colors=['807f72','9d9a87','a8a699','c2bda9','74776f'];let k=colors[Math.floor(rnd()*colors.length)];
 let a=rnd()*6.28,rx=s*(.82+rnd()*.5),rz=s*(.72+rnd()*.45),ry=s*(.42+rnd()*.47);
 let p0=[],p1=[],p2=[],n=lowDetail?5:7;
 for(let i=0;i<n;i++){let t=a+i*6.28/n,r=.8+rnd()*.24;p0.push([x+Math.cos(t)*rx*r,y-ry*.35,z+Math.sin(t)*rz*r]);p1.push([x+Math.cos(t)*rx*r,y+ry*.45,z+Math.sin(t)*rz*r]);p2.push([x+Math.cos(t)*rx*.47,y+ry*(.72+rnd()*.25),z+Math.sin(t)*rz*.56])}
 for(let i=0;i<n;i++){let j=(i+1)%n;quad(p0[i],p1[i],p1[j],p0[j],k);quad(p1[i],p2[i],p2[j],p1[j],colors[(i+2)%colors.length]);tri(p2[i],[x,y+ry,z],p2[j],k)}
}
function island(x,z,rx,rz,top,color,seedShift=0,n=32,skipTop=false){
 const p=[];for(let i=0;i<n;i++){let a=i*Math.PI*2/n,f=1+.08*Math.sin(a*3+seedShift)+.055*Math.sin(a*7+seedShift*2);p.push([x+rx*Math.cos(a)*f,top,z+rz*Math.sin(a)*f])}
 for(let i=0;i<n;i++){let j=(i+1)%n,a=p[i],b=p[j];if(!skipTop)tri([x,top,z],b,a,color);quad(a,[a[0]*.995,-.20,a[2]*.995],[b[0]*.995,-.20,b[2]*.995],b,i%3?'8c8875':'a29a83')}
 return p
}
function waterfront(p,skip=1){for(let i=0;i<p.length;i+=lowDetail?skip*2:skip){let a=p[i],b=p[(i+1)%p.length];rock(a[0],a[2],.23+rnd()*.25,.01);if(rnd()>(lowDetail?.81:.36))rock((a[0]+b[0])/2,(a[2]+b[2])/2,.16+rnd()*.17,.04)}}
function pave(x,z,w=.46,d=.42,col='bcb4a0'){box(x,.16,z,w,.075,d,col);box(x,.203,z,w*.91,.012,d*.90,'d1c9b6')}
function path(a,b,n,w=.55){for(let i=0;i<=n;i++){let t=i/n,x=a[0]+(b[0]-a[0])*t,z=a[1]+(b[1]-a[1])*t;pave(x,z,w*(.88+rnd()*.16),.38+rnd()*.09,['aea898','b8af9a','c9c0ab'][i%3])}}
function shrink(a,b,t){return a+(b-a)*t}
function roofCurved(x,z,w,d,y,rise,col='465052'){
 // Hip roof, curved pitch and raised corners. At the ridge the back/front and two hip slopes meet.
 let ridge=w*.30,hw=w/2,hd=d/2,N=lowDetail?6:w<1?5:12,M=lowDetail?3:w<1?3:6,K=lowDetail?3:w<1?3:6;
 function face(sign,u,t){let xx=shrink(hw,ridge,t)*u,zz=sign*hd*(1-t);let lift=Math.min(.27,w*.10)*Math.pow(Math.abs(u),4)*Math.pow(1-t,2);
  return [x+xx,y+rise*Math.pow(t,1.55)+lift,z+zz]}
 function side(sign,u,t){let xx=sign*shrink(hw,ridge,t),zz=hd*(1-t)*u;let lift=Math.min(.27,w*.10)*Math.pow(Math.abs(u),4)*Math.pow(1-t,2);return [x+xx,y+rise*Math.pow(t,1.55)+lift,z+zz]}
 for(let sign of [-1,1]){
  for(let v=0;v<M;v++)for(let i=0;i<N;i++){let u=-1+2*i/N,U=-1+2*(i+1)/N,t=v/M,T=(v+1)/M;
   const c=roofColors[(i+v%2)%4],pts=[face(sign,u,t),face(sign,U,t),face(sign,U,T),face(sign,u,T)];quad(...(sign===1?pts:pts.reverse()),c)}
  for(let v=0;v<M;v++)for(let i=0;i<K;i++){let u=-1+2*i/K,U=-1+2*(i+1)/K,t=v/M,T=(v+1)/M,pts=[side(sign,u,t),side(sign,U,t),side(sign,U,T),side(sign,u,T)];quad(...(sign===1?pts.reverse():pts),roofColors[(i+v)%4])}
  // Raised dark tile channels, ridge caps, and curved eaves.
  for(let i=0;i<=N;i+=lowDetail?2:1){let u=-1+2*i/N;for(let j=0;j<M;j++){let a=face(sign,u,j/M),b=face(sign,u,(j+1)/M);a[1]+=.026;b[1]+=.026;quad([a[0]-.012,a[1],a[2]],[b[0]-.012,b[1],b[2]],[b[0]+.012,b[1],b[2]],[a[0]+.012,a[1],a[2]],'66706c')}}
  for(let i=0;i<N;i++){let a=face(sign,-1+2*i/N,0),b=face(sign,-1+2*(i+1)/N,0);beam(a,b,.045,.045,'303b3e',4)}
  for(let i=0;i<K;i++){let a=side(sign,-1+2*i/K,0),b=side(sign,-1+2*(i+1)/K,0);beam(a,b,.045,.045,'303b3e',4)}
  for(let j=0;j<M;j++)for(let end of [-1,1]){let a=face(sign,end,j/M),b=face(sign,end,(j+1)/M);a[1]+=.04;b[1]+=.04;beam(a,b,.038,.038,'344246',4)}
 }
 beam([x-ridge-.12,y+rise+.06,z],[x+ridge+.12,y+rise+.06,z],.072,.072,'313c40',8);
 for(let sign of [-1,1]){let a=[x+sign*ridge,y+rise+.06,z],b=[x+sign*(ridge+.16),y+rise+.12,z],c=[x+sign*(ridge+.24),y+rise+.28,z];beam(a,b,.068,.06,'313c40');beam(b,c,.06,.028,'313c40');ell(c[0],c[1],c[2],.055,.075,.045,'d6c8a8',6,3)}
 for(let dx of [-1,1])for(let dz of [-1,1]){
  let a=face(dz,dx,0),b=[a[0]+dx*.12,a[1]+.13,a[2]+dz*.08];beam(a,b,.047,.018,'344447',7)
 }
}
function lattice(x,y,z,w,h,side=0,back=false){
 let m=side?1:0,sg=back?-1:1,fr='6b5040',panel='ad9a79',glass='49595b';
 if(!m){box(x,y,z,w+.09,h+.06,.075,fr);box(x,y,z+sg*.045,w,h,.036,panel);box(x,y+.06,z+sg*.068,w*.86,h*.79,.02,glass);
 for(let i=1;i<5;i+=lowDetail?2:1)box(x-w*.5+w*i/5,y+.035,z+sg*.085,.025,h*.86,.025,fr);
 for(let i=1;i<4;i+=lowDetail?2:1)box(x,y-h*.5+h*i/4,z+sg*.085,w*.88,.027,.026,fr)}
 else{box(x,y,z,.075,h+.06,w+.09,fr);box(x+sg*.045,y,z,.036,h,w,panel);box(x+sg*.068,y+.06,z,.02,h*.79,w*.86,glass);
 for(let i=1;i<5;i+=lowDetail?2:1)box(x+sg*.085,y+.035,z-w*.5+w*i/5,.025,h*.86,.025,fr);
 for(let i=1;i<4;i+=lowDetail?2:1)box(x+sg*.085,y-h*.5+h*i/4,z,.026,.027,w*.88,fr)}
}
function lantern(x,y,z){beam([x,y+.22,z],[x,y+.1,z],.012,.012,timber,5);ell(x,y,z,.105,.145,.105,'bd623d',10,5);cyl(x,y+.135,z,.061,.045,'70503d');cyl(x,y-.13,z,.055,.032,'70503d');beam([x,y-.15,z],[x,y-.24,z],.014,.009,'c9a45d',5)}
function hall(x,z,w,d,h,variant=0,two=false){
 let base=.15,pl=.28,wallY=base+pl+h/2,wallTop=base+pl+h;
 box(x,base+pl/2,z,w+.36,pl,d+.34,'aaa28e');box(x,base+pl+.025,z,w+.22,.07,d+.20,'c9c2af');
 let doorway=variant===2||variant===3;
 if(doorway){box(x,wallY,z-d/2+.09,w,h,.18,white);for(let dx of [-1,1]){box(x+dx*(w/2-.08),wallY,z,.16,h,d,white);box(x+dx*w*.34,wallY,z+d/2-.07,w*.32,h,.14,white)}box(x,wallTop-.14,z+d/2-.07,w,.28,.14,white);
  box(x,.465,z,w-.16,.055,d-.08,'aa8a65');for(let dx of [-1,1])box(x+dx*w*.34,.51,z-d*.32,.36,.085,.23,'7b624d');box(x-w*.30,.76,z-d*.34,.40,.37,.21,'855f42');
  for(let j=0;j<5;j++)box(x-w*.30-.15+j*.065,.84,z-d*.34+.12,.045,.19,.035,['676b57','b2a386','875b4e'][j%3]);box(x+w*.28,.70,z-d*.24,.33,.07,.29,'9c7856');for(let dx of [-.12,.12])for(let dz of [-.10,.10])box(x+w*.28+dx,.58,z-d*.24+dz,.035,.20,.035,'68503d')
 }else{box(x,wallY,z,w,h,d,white)}box(x,base+pl+.065,z,w+.07,.12,d+.07,'817b6b');
 let col=variant%2?'765845':'675143',front=z+d/2,back=z-d/2;
 for(let xx of [-1,1])for(let zz of [-1,1])box(x+xx*(w/2-.055),wallY,z+zz*(d/2-.055),.11,h,.11,col);
 for(let f of [front,back]){box(x,wallTop-.075,f,w+.07,.13,.085,col);for(let i=0;i<3;i++){if(doorway&&f===front&&i===1)continue;let dx=(i-1)*w*.29;lattice(x+dx,wallY+.02,f+(f===front?.035:-.035),w*.22,h*.68,0,f===back)}}
 for(let side of [-1,1]){let xx=x+side*w/2;for(let zz of [-.24,.24])lattice(xx+side*.035,wallY+.035,z+zz*d,d*.26,h*.58,1,side<0);box(xx,wallTop-.07,z,.08,.14,d+.06,col)}
 // The main entrance and porch, carved columns, stone stairs.
 if(!doorway){box(x,base+pl+h*.43,front+.055,w*.21,h*.81,.08,'624534');box(x,base+pl+h*.43,front+.105,w*.17,h*.74,.028,'9b7755');box(x,base+pl+h*.43,front+.13,.035,h*.74,.022,'523f35');
 for(let side of [-1,1])ell(x+side*.055,base+pl+h*.43,front+.15,.029,.029,.028,'d6b576',7,3)}else{for(let dx of [-1,1])box(x+dx*w*.20,base+pl+h*.38,front+.035,.06,h*.76,.10,'6c5040');box(x,wallTop-.27,front+.035,w*.46,.10,.10,'6c5040')}
 const pw=w+.22,pd=.48;
 box(x,base+pl*.75,front+.22,pw,.12,pd,'b8ad94');for(let xx of [-.45,.45]){box(x+w*xx,base+pl+h*.43,front+.43,.09,h*.85,.09,col);box(x+w*xx,base+pl+.08,front+.43,.17,.11,.17,'98978a')}
 for(let i=0;i<3;i++)box(x,base+pl*(3-i)/6,front+.54+i*.16,w*.50,.10,.22,'b7b09e');
 roofCurved(x,z,w+.55,d+.73,wallTop+.03,h*.53,'455052');
 if(variant!==4){lantern(x-w*.31,wallTop-.34,front+.38);lantern(x+w*.31,wallTop-.34,front+.38)}
 if(two){
  let w2=w*.69,d2=d*.73,h2=h*.80,y2=wallTop+h*.40;box(x,y2+h2/2,z,w2,h2,d2,white);
  for(let xx of [-1,1])for(let zz of [-1,1])box(x+xx*w2*.48,y2+h2/2,z+zz*d2*.48,.08,h2,.08,col);
  for(let j of [-1,0,1]){lattice(x+j*w2*.29,y2+h2*.51,z+d2*.505,w2*.23,h2*.67);lattice(x+j*w2*.29,y2+h2*.51,z-d2*.505,w2*.23,h2*.67,0,true)}
  for(let xx of [-1,1])lattice(x+xx*w2*.505,y2+h2*.52,z,d2*.42,h2*.61,1,xx<0);
  roofCurved(x,z,w2+.58,d2+.67,y2+h2+.04,h2*.62,'485354');
 }
}
function pavilion(x,z,w,d,h){
 box(x,.25,z,w+.35,.28,d+.35,'a6a08e');box(x,.42,z,w+.19,.10,d+.19,'c3bba7');
 for(let a of [-1,1])for(let b of [-1,1]){box(x+a*w*.43,.49+h/2,z+b*d*.43,.13,h,.13,'765644');box(x+a*w*.43,.49,z+b*d*.43,.22,.12,.22,'b3ad98')}
 for(let y of [.62,.86])for(let a of [-1,1]){box(x,y,z+a*d*.43,w*.82,.055,.07,'9e7e5b');box(x+a*w*.43,y,z,.07,.055,d*.84,'9e7e5b')}
 box(x,.49+h,z,w+.12,.12,d+.12,'795a46');roofCurved(x,z,w+.65,d+.65,.49+h+.05,h*.7);
 box(x,.5,z,w*.48,.075,d*.26,'8b6f52');cyl(x,.69,z,.32,.065,'92765a',.32,12);cyl(x,.55,z,.055,.28,'654e3d');
}
function willow(x,z,h,autumn=false,sparse=false){
 let root=[x,.08,z],mid=[x-.06*h,h*.54,z+.04*h],top=[x+.04*h,h*.93,z-.025*h];beam(root,mid,h*.055,h*.027,'706451',9);beam(mid,top,h*.027,h*.009,'756958',8);
 const cols=[['d2a3ac','e5b9c0','f1d4cd','b9c58d','a5bd7d'],['476f43','77974f','648848','8aa759','a0b669'],['a07541','c59854','d0a667','b6894c','e1bd78'],['cbcfc3','b7c3b9','dfe1d8','9aa79b','b4bdb0']][season];if(season===3)sparse=true;
 for(let i=0;i<(lowDetail?4:6);i++){let a=i*2.399+ rnd()*.4,len=h*(.25+rnd()*.13),from=[mid[0]+(top[0]-mid[0])*.45, h*(.49+i*.055),mid[2]],end=[x+Math.cos(a)*len,h*(.65+i*.052),z+Math.sin(a)*len];
 beam(from,end,h*.024,h*.009,'7c6d55',6);
 for(let j=0;j<(lowDetail?2:3);j++){let ang=a+(j-1)*.72,p=[end[0]+Math.cos(ang)*h*.14,end[1]+h*(.06+rnd()*.07),end[2]+Math.sin(ang)*h*.14];if(!lowDetail)beam(end,p,h*.008,h*.0025,'85735a',5);
  if(!sparse||rnd()>.7){ell(p[0],p[1],p[2],h*(.20+rnd()*.045),h*(.14+rnd()*.06),h*(.18+rnd()*.06),cols[(i+j)%cols.length],7,4);if(!lowDetail)ell(p[0]+h*.055,p[1]+h*.10,p[2],h*.14,h*.11,h*.14,cols[(i+j+1)%cols.length],7,3)}
 }
 }
 if(!sparse){ell(top[0],top[1],top[2],h*.19,h*.14,h*.18,cols[2],9,5)}
}
function pine(x,z,h){let a=[x,.10,z],b=[x+.14,h*.52,z],c=[x-.16,h*.90,z+.04];beam(a,b,h*.043,h*.027,'6e5b47');beam(b,c,h*.027,h*.011,'6e5b47');for(let i=0;i<(lowDetail?3:5);i++){let t=i*2.38,p=[x+Math.cos(t)*h*.31,h*(.45+i*.09),z+Math.sin(t)*h*.26],q=[p[0]+Math.cos(t)*h*.17,p[1]+.09,p[2]+Math.sin(t)*h*.13];beam(b,p,h*.02,h*.011,'735e48');beam(p,q,h*.01,h*.004,'735e48');for(let j=0;j<(lowDetail?2:3);j++)ell(q[0]+Math.cos(j*2.1)*h*.10,q[1]+j*.018,q[2]+Math.sin(j*2.1)*h*.09,h*.21,h*.085,h*.17,(season===3?['7e9990','a6bbb2','ccdbcf']:['476143','53734c','6d8154'])[j],9,4)}ell(c[0],c[1],c[2],h*.23,h*.12,h*.22,'708556',9,4)}
function bush(x,z,s){for(let i=0;i<3;i++){let a=i*2.4;ell(x+Math.cos(a)*s*.37,.13+s*.47,z+Math.sin(a)*s*.35,s*.57,s*.53,s*.54,(season===3?['b9c6b8','cdd7cf','dce2da']:season===0?['80a964','a1bb76','c4b2a9']:season===1?['517746','7b9d55','9db568']:['68774d','8a9261','a9a16a'])[i],7,4)}}
function bridge(x,z,w=3.3,d=.82){
 let n=18,pt=(v)=>.18+.72*Math.cos(v*Math.PI/2);
 for(let i=0;i<n;i++){let a=-1+2*i/n,b=-1+2*(i+1)/n,x0=x+a*w/2,x1=x+b*w/2,y0=pt(a),y1=pt(b);const k=i%3?'bcb6a2':'d0c7b3';quad([x0,y0,z-d/2],[x0,y0,z+d/2],[x1,y1,z+d/2],[x1,y1,z-d/2],k);
 for(let s of [-1,1]){quad([x0,y0-.22,z+s*d/2],[x1,y1-.22,z+s*d/2],[x1,y1,z+s*d/2],[x0,y0,z+s*d/2],i%2?'9e9a89':'a9a391');beam([x0,y0+.25,z+s*d/2],[x1,y1+.25,z+s*d/2],.044,.044,'9e9985',6)}
 }
 for(let k=0;k<9;k++){let t=-1+k/4,xx=x+t*w/2,y=pt(t);for(let s of [-1,1]){box(xx,y+.15,z+s*d/2,.09,.32,.095,'c9c0a9');box(xx,y+.32,z+s*d/2,.135,.06,.13,'aca48d')}}
 for(let s of [-1,1]){box(x+s*w*.53,.19,z,.20,.13,d+.10,'c0b8a4');box(x+s*w*.58,.13,z,.20,.09,d+.10,'c9c0ad')}
}
function stoneLamp(x,z){cyl(x,.26,z,.07,.28,'9d9c8c',.065,8);box(x,.42,z,.25,.14,.25,'b7b4a3');box(x,.49,z,.17,.15,.17,'d8c192');cyl(x,.63,z,.23,.10,'465052',.095,4);cyl(x,.79,z,.03,.07,'9b998a')}
// The garden rests in an irregular reflecting pond instead of a flat road platform.
let pond=island(0,.15,6.65,4.7,WATER_Y,water,2,55,true);
pondBoundary=pond;waterMesh=buildMesh(()=>{for(let i=0;i<pond.length;i++)tri([0,WATER_Y,.15],pond[(i+1)%pond.length],pond[i],water)});
// Keep the landscape's original deterministic random sequence.
for(let i=0;i<140;i++){let x=(rnd()-.5)*12.0,z=(rnd()-.5)*8.6;if(x*x/39+z*z/19<=1){rnd();rnd()}}
let west=island(-3.85,-.65,2.45,3.65,.10,ground,.8,34),east=island(3.78,-.48,2.33,3.58,.10,ground,1.4,34),rear=island(0,-3.25,3.7,1.42,.105,ground,1.8,32),nw=island(-3.72,3.5,1.85,.75,.10,ground,2.8,22),ne=island(3.38,3.52,1.7,.76,.10,ground,.7,22);
for(let p of [west,east,rear,nw,ne])waterfront(p,2);
for(let i=0;i<30;i++){let a=rnd()*6.28,x=6.3*Math.cos(a),z=4.3*Math.sin(a);if(rnd()<.65)rock(x,z,.18+rnd()*.24,-.01)}
// Preserve the deterministic landscaping sequence; reflections are now rendered optically.
for(let i=0;i<24;i++)rnd();
// Building forms, placed with open courtyards and a navigable water channel.
hall(-3.30,-1.9,2.42,1.72,1.35,0,true);
hall(3.25,-2.32,2.65,1.90,1.28,1,true);
hall(-4.12,.73,2.18,1.44,1.21,2,false);
hall(4.13,.63,2.18,1.47,1.23,3,false);
pavilion(-3.55,3.02,1.45,1.30,1.02);
hall(.05,-3.38,2.43,1.42,1.34,4,false);
// Hills, gentle winding stone paths and the characteristic curved canal bridge.
bridge(0,1.38,3.60,.88);
path([-2.03,1.38],[-3.50,1.13],4,.50);path([2.03,1.38],[3.65,1.17],4,.49);
path([-3.32,-.58],[-2.25,.30],4,.46);path([3.28,-.95],[2.45,.25],4,.46);
path([-2.15,-3.17],[2.13,-3.12],10,.48);
for(let i=0;i<8;i++){let x=-4.85+i*.48,z=2.14+Math.sin(i*.53)*.18;pave(x,z,.43,.37)}
for(let i=0;i<7;i++){let x=2.53+i*.43,z=2.30+.21*Math.sin(i);pave(x,z,.43,.36)}
// Winding garden wall, small gateway and courtyard lattice.
for(let s of [-1,1]){let x=s*1.15;box(x,.55,-4.20,1.8,.86,.16,'e1d9c8');box(x,.99,-4.20,1.96,.064,.25,'485154');for(let i=0;i<7;i++)box(x-.80+i*.265,1.045,-4.20,.25,.045,.28,'5d6664')}
for(let x of [-.29,.29])box(x,.63,-4.18,.13,1.02,.23,'b4a991');roofCurved(0,-4.18,1.13,.56,1.18,.27);
for(let p of [[-2.25,2.15],[2.48,2.08],[-1.98,-2.82],[2,-2.91]])stoneLamp(...p);
willow(-5.22,-2.55,2.72,true,false);willow(4.89,-3.02,2.96,true,true);willow(-4.55,2.08,2.64,true,true);
willow(.9,-4.20,2.85,true,false);willow(-1.58,-4.1,2.64,true,true);
pine(-5.22,.28,1.70);pine(5.16,.24,1.74);pine(4.65,2.78,1.48);pine(-2.35,2.75,1.42);
for(let i=0;i<(lowDetail?25:45);i++){let s=i%2?-1:1,x=s*(2.75+rnd()*2.48),z=-2.95+rnd()*5.72;
 // Keep plants out of the buildings and walking corridors.
 if((z<-1.15&&Math.abs(x)<4.65)||(z>-.25&&z<1.55&&Math.abs(x)>3.05))continue;
 bush(x,z,.13+rnd()*.22);if(rnd()<.62)rock(x+.19,z+.08,.15+rnd()*.25,.045)}
for(let i=0;i<9;i++){let x=-2.35+i*.61;rock(x,-4.38,.15+rnd()*.22,.03);bush(x,-4.12,.22)}
// Small furnishings outside: stone benches and a basking stone for freshwater turtles.
for(let [x,z] of [[2.96,2.83],[-3.95,3.04]]){let y=x<0?.47:.16;box(x,y+.04,z,.47,.08,.23,'9c8b70');for(let d of [-1,1])box(x+d*.16,y-.01,z,.08,.14,.18,'9e9983')}
ell(1.94,.02,3.03,.26,.13,.35,'a6a393',9,4);ell(-2.10,.04,3.32,.28,.14,.28,'a3a390',9,4);
if(season===3){for(let [x,z,w,d,y] of [[-3.3,-1.9,2.42,1.72,2.0],[3.25,-2.32,2.65,1.90,1.95],[-4.12,.73,2.18,1.44,1.70],[4.13,.63,2.18,1.47,1.70],[.05,-3.38,2.43,1.42,1.77]])for(let a of [-1,1])box(x+w*.32*a,y,z+d*.47,w*.22,.035,.12,'d6dfdc')}
const staticMesh=mesh;mesh=[];return staticMesh;
}
let staticMesh=buildGarden();
let ca=1,sa=0,cp=1,sp=0;function project(a){let u=a[0]*ca-a[2]*sa,v=a[0]*sa+a[2]*ca,sy=(a[1]-1.0)*cp-v*sp;return [W/2+u*scale,H/2-sy*scale,v*cp+(a[1]-1.0)*sp]}
// Original miniature inhabitants. Assembled articulated body poses and activity-specific objects.
const costumes=[
 ['3a7180','d9b48c','352b26','364c55','a98769'],['b36c52','edc6a1','50382e','514f46','ecdbb4'],
 ['748451','e3b691','383532','4f5444','b0b29a'],['9077a3','ebc5a3','49362d','354750','cfb2bf'],
 ['c5a15f','e4b58b','2c302c','3c5460','f1e4c7'],['597ca8','eac4a2','574337','465362','bbbcd0'],
 ['a88571','e7b893','4d4035','686150','d0bba0'],['617c75','f0c9a5','30312f','45505a','accec1']
];
function buildMesh(fn){let previous=mesh;mesh=[];fn();const result=mesh;mesh=previous;return result}
function limb(a,b,r1,r2,k,n=6){
 let axis=unit(minus(b,a)),side=unit(cross(axis,Math.abs(axis[1])>.92?[1,0,0]:[0,1,0])),up=unit(cross(axis,side));
 let at=(v,r,i)=>v.map((c,j)=>c+r*(side[j]*Math.cos(i*Math.PI*2/n)+up[j]*Math.sin(i*Math.PI*2/n)));
 for(let i=0;i<n;i++){let p=at(a,r1,i),q=at(a,r1,i+1),u=at(b,r2,i),v=at(b,r2,i+1);quad(p,q,v,u,k);tri(a,q,p,k);tri(b,u,v,k)}
}
const people=new Map();
function person(kind,pose,frame=0){
 const key=kind+':'+pose+':'+frame+':'+season;if(people.has(key))return people.get(key);
 const m=buildMesh(()=>{
  let [coat,skin,hair,pants,accent]=costumes[kind%costumes.length],sit=['read','meal','rest'].includes(pose),walk=pose==='walk'||pose==='carry',stride=walk?Math.sin(frame*Math.PI/2):0,shift=sit?-.15:0,body=.49+shift,head=.78+shift,leg=.29+shift;
  if(season===3){coat=['6e655f','496779','a57151','68778c'][kind%4]}
  // Clothes, pelvis, neck, round face, hair cap, expressive details.
  ell(0,body,0,.13,.161,.098,coat,8,5);ell(0,.315+shift,0,.105,.072,.085,pants,8,4);
  cyl(0,head-.14,0,.048,.10,skin,.052,7);ell(0,head,0,.105,.126,.101,skin,10,5);
  ell(0,head+.059,-.019,.109,.077,.107,hair,9,5);
  if(kind%3===1){ell(0,head-.035,-.078,.108,.141,.051,hair,8,5);ell(.067,head-.114,-.115,.052,.073,.044,hair,7,4)}
  else if(kind%3===2){cyl(0,head+.089,0,.132,.024,accent,.125,10);ell(0,head+.115,0,.102,.056,.096,coat,9,4)}
  for(let d of [-1,1]){ell(d*.043,head+.003,.095,.013,.015,.008,'34312e',6,3);ell(d*.043,head+.009,.101,.004,.004,.003,'f4dfc3',5,3);ell(d*.102,head-.006,0,.015,.024,.019,skin,6,3)}
  ell(0,head-.025,.106,.014,.016,.014,skin,6,3);box(0,head-.057,.095,.03,.007,.004,'8e5e50');
  if(kind%4===0||season===3){cyl(0,body+.135,0,.084,.036,accent,.086,8);box(-.036,body+.05,.086,.038,.11,.025,accent)}
  box(0,body-.024,.10,.024,.09,.017,accent);
  for(let sign of [-1,1]){
   let hip=[sign*.061,leg,0],knee=sit?[sign*.068,.16,.14]:[sign*.064,.16,sign*stride*.078],foot=sit?[sign*.071,.035,.16]:[sign*.065,.034,sign*stride*.14];
   limb(hip,knee,.053,.044,pants);limb(knee,foot,.045,.034,pants);ell(foot[0],.025,foot[2]+.034,.049,.031,.066,'3c3935',7,4);
   let shoulder=[sign*.116,body+.083,0],elbow=[sign*.166,body-.018,-sign*stride*.055],hand=[sign*.14,body-.142,-sign*stride*.10];
   if(sit||pose==='carry'){elbow=[sign*.158,body-.027,.047];hand=[sign*.072,body-.032,.167]}
   if(pose==='feed'&&sign===1){elbow=[.18,body+.017,.07];hand=[.08,body+.14+Math.sin(frame*Math.PI/2)*.045,.24]}
   if(pose==='fish'||pose==='fishbridge'){elbow=[sign*.145,body-.02,.08];hand=[sign*.051,body+.02,.18]}
   if(pose==='view'){elbow=[sign*.145,body-.03,.04];hand=[sign*.11,body-.12,.095]}
   limb(shoulder,elbow,.047,.038,coat);limb(elbow,hand,.039,.027,coat);ell(...hand,.034,.038,.032,skin,7,4);
  }
  if(pose==='read'){// opened book, pages with visible center crease
   let y=body-.016;quad([-.125,y+.04,.13],[0,y,.115],[0,y,.273],[-.125,y+.04,.29],'d8c6a3');
   quad([0,y,.115],[.125,y+.04,.13],[.125,y+.04,.29],[0,y,.273],'f2e7d0');box(0,y-.009,.20,.013,.012,.155,'8f7051')
  }
  if(pose==='meal'||pose==='carry'){cyl(0,body+.005,.18,.092,.028,'dbcda8',.10,10);ell(0,body+.025,.18,.068,.025,.065,'b99a62',8,4);ell(.026,body+.044,.185,.027,.02,.026,'8c974b',7,3)}
  if(pose==='feed'){cyl(-.11,body-.078,.12,.056,.084,'b09a65',.062,8);for(let j=0;j<3;j++)ell(-.11+j*.024,body-.03,.12,.014,.013,.015,'e5d0aa',5,3)}
  if(pose==='fish'||pose==='fishbridge'){let y=body+.01,tip=[.025,.96,.91];limb([.026,y,.18],tip,.013,.005,'83674b',5);limb(tip,[.025,pose==='fishbridge'?-.96:-.28,1.12],.003,.002,'c3c6b6',4)}
 });people.set(key,m);return m
}
function koi(kind,phase){
 return buildMesh(()=>{let col=['d97239','ded3a5','e4a754','cf613b','d0d1b9','e1aa61'][kind%6],tail=Math.sin(phase*Math.PI/2)*.10;
 ell(0,.016,.025,.086,.036,.19,col,9,5);ell(-.018,.038,.065,.062,.021,.077,kind%2?'d07840':'f1e6ce',7,4);
 ell(.022,.039,-.08,.048,.015,.061,kind%2?'e6d8be':'a84b34',7,3);tri([0,.018,-.145],[tail-.115,.009,-.31],[tail+.115,.014,-.29],col);
 tri([-.048,.018,.04],[-.145,.003,-.025],[-.052,.018,-.056],col);tri([.048,.018,.04],[.145,.003,-.025],[.052,.018,-.056],col);
 for(let x of [-.06,.06])ell(x,.035,.145,.012,.012,.013,'32322e',6,3);
 })
}
const fishMeshes=Array.from({length:6},(_,i)=>Array.from({length:4},(_,f)=>koi(i,f)));
const turtle=buildMesh(()=>{ell(0,.083,0,.13,.098,.176,'6e7545',10,5);ell(0,.115,0,.117,.067,.144,'8a8751',9,4);for(let i=0;i<5;i++){let a=i*1.257;ell(Math.cos(a)*.058,.148,Math.sin(a)*.079,.043,.015,.05,'b4a46c',6,3)}ell(0,.055,.19,.055,.045,.071,'648055',8,4);for(let d of [-1,1]){ell(d*.12,.035,.085,.073,.028,.045,'80915f',7,3);ell(d*.12,.035,-.105,.072,.028,.04,'80915f',7,3);ell(d*.028,.073,.225,.008,.009,.008,'353b2e',5,3)}tri([-.022,.034,-.162],[.021,.034,-.162],[0,.022,-.24],'64794f')});
const lampGlow=buildMesh(()=>{for(const [x,z,w,h,front] of [[-3.3,-1.9,2.42,1.35,-1.04],[3.25,-2.32,2.65,1.28,-1.37],[-4.12,.73,2.18,1.21,1.45],[4.13,.63,2.18,1.23,1.365],[.05,-3.38,2.43,1.34,-2.67]]){
 let y=.43+h/2+.06;for(let j of [-1,1]){let xx=x+j*w*.29;for(let k=0;k<3;k++)for(let a=0;a<3;a++)box(xx+(k-1)*w*.052,y+(a-1)*h*.153,front+.126,w*.048,h*.142,.011,'e5bb76')}
 // Lantern surfaces glow independently of ambient night illumination.
 if(x!==.05)for(let xx of [x-w*.31,x+w*.31])ell(xx,.43+h-.34,front+.38,.105,.144,.105,'ffb45c',8,4)
}
for(let [x,z] of [[-2.25,2.15],[2.48,2.08],[-1.98,-2.82],[2,-2.91]])box(x,.49,z,.156,.122,.156,'f6d08a');
});
const rippleMeshes=Array.from({length:6},(_,i)=>buildMesh(()=>{let r=.13+i*.055;for(let k=0;k<16;k++){let a=k*Math.PI/8,b=(k+1)*Math.PI/8;quad([r*Math.cos(a),0,r*Math.sin(a)],[(r+.012)*Math.cos(a),0,(r+.012)*Math.sin(a)],[(r+.012)*Math.cos(b),0,(r+.012)*Math.sin(b)],[r*Math.cos(b),0,r*Math.sin(b)],i<3?'adc8b5':'8eafa0')}}));
const hold=(x,z,y,dwell,pose='view',face=0)=>({x,z,y,dwell,pose,face});
const moveTo=(x,z,y=.20)=>hold(x,z,y,0);
const bridgeY=x=>.18+.72*Math.cos(Math.max(-1,Math.min(1,x/1.8))*Math.PI/2);
const wanderRoutes=[
 [hold(-2.72,1.11,.22,2.5,'view',-1.2),moveTo(-2.02,1.38),...[-1.8,-1.35,-.9,-.45,0,.45,.9,1.35,1.8].map(x=>moveTo(x,1.38,bridgeY(x))),moveTo(2.02,1.38),hold(2.78,1.25,.21,3,'view',2.0)],
 [hold(-4.12,.94,.45,4.5,'view',0),moveTo(-4.12,1.46,.46),moveTo(-4.12,1.75,.43),moveTo(-4.12,1.99,.32),moveTo(-4.12,2.20,.22),moveTo(-3.8,2.23,.22),hold(-3.03,2.15,.22,5,'view',-.7)],
 [hold(4.13,.88,.45,4,'view',0),moveTo(4.13,1.47,.46),moveTo(4.13,1.77,.39),moveTo(4.13,2.00,.27),moveTo(4.13,2.28,.21),moveTo(3.38,2.42,.21),hold(2.58,2.35,.22,5,'view',1.2)],
 [hold(-3.0,-.61,.22,3,'view',-.7),moveTo(-2.63,-.12),moveTo(-2.23,.32),hold(-2.43,.69,.20,5,'view',-1.25)],
];
// A route travels out and back, pauses at destinations and changes costume only when back indoors.
function sampleRoute(route,t,speed=.44){
 let timeline=[],duration=0;const addHold=p=>{if(p.dwell>0){timeline.push({start:duration,end:duration+p.dwell,p,q:p,rest:true});duration+=p.dwell}};
 const addMove=(p,q)=>{let dt=Math.max(.1,Math.hypot(q.x-p.x,q.z-p.z,q.y-p.y)/speed);timeline.push({start:duration,end:duration+dt,p,q,rest:false});duration+=dt};
 addHold(route[0]);for(let i=1;i<route.length;i++){addMove(route[i-1],route[i]);addHold(route[i])}for(let i=route.length-1;i>0;i--)addMove(route[i],route[i-1]);
 const cycle=Math.floor(t/duration),clock=t%duration,leg=timeline.find(v=>clock>=v.start&&clock<v.end)||timeline[0],u=leg.rest?0:(clock-leg.start)/(leg.end-leg.start);const p=leg.p,q=leg.q;
 return {x:p.x+(q.x-p.x)*u,z:p.z+(q.z-p.z)*u,y:p.y+(q.y-p.y)*u,face:leg.rest?p.face:Math.atan2(-(q.x-p.x),q.z-p.z),pose:leg.rest?p.pose:'walk',cycle};
}
function instances(){
 const list=[[staticMesh,0,0,0,0]],t=time;
 if(light===2&&lamps)list.push([lampGlow,0,0,0,0,[1.12,.99,.77]]);
 const frame=Math.floor(t*5)%4;
 if(light!==2){
  // Walk over the arched bridge, along stone paths, and through the open doors of two houses.
  for(let i=0;i<wanderRoutes.length;i++){let p=sampleRoute(wanderRoutes[i],t+i*5.7,.37+i*.025),kind=(i+p.cycle*3)%costumes.length,pose=i===2&&p.pose==='walk'?'carry':p.pose;list.push([person(kind,pose,frame),p.x,p.z,p.y+(pose==='walk'||pose==='carry'?Math.abs(Math.sin(t*8))*.016:0),p.face])}
  // Reading and eating in the courtyard pavilion and a waterside bench; the visitors exchange roles.
  let turn=Math.floor(t/36),pavilionPose=turn%2?'meal':'read';
  list.push([person((4+turn)%8,pavilionPose,0),-3.95,3.04,.43,-.95],
   [person((5+turn)%8,turn%2?'read':'rest',0),2.96,2.83,.15,.75],
   [person((6+turn)%8,'feed',frame),2.27,2.24,.19,1.57],
   [person((7+turn)%8,'read',0),-4.62,.55,.49,.3]);
  // Turtles bask on a dedicated shoreline rock; slow head/body rotation rather than teleporting.
  if(season!==3){list.push([turtle,1.94+.08*Math.sin(t*.15),3.03,.13,.45+Math.sin(t*.14)*.25],[turtle,-2.10,3.32,.14,-.7])}
 }else{
  // Night-time only two anglers remain. No day walkers, diners or basking turtles.
  list.push([person(6,'fishbridge',0),.15,1.62,bridgeY(.15),0],[person(2,'fish',0),2.48,2.27,.20,Math.PI/2]);
 }
 // Koi slowly follow smooth paths through the central open water and gather near feeding.
 for(let i=0;i<6;i++){let a=t*(light===2?.16:.36)+i*1.13,rx=.95+i%3*.13,rz=.48+i%2*.18,cx=light===2?0:.50,cz=2.72;let x=cx+rx*Math.cos(a),z=cz+rz*Math.sin(a);let heading=Math.atan2(rx*Math.sin(a),rz*Math.cos(a));list.push([fishMeshes[i][frame],x,z,-.083,heading,light===2?[.44,.63,.85]:undefined])}
 if(light!==2){let k=Math.floor(t*3)%6;list.push([rippleMeshes[k],1.74,2.30,-.091,0])}else{let k=Math.floor(t*2)%6;list.push([rippleMeshes[k],.17,2.77,-.091,0],[rippleMeshes[(k+2)%6],1.34,2.27,-.09,0])}
 return list
}

// Separate pond surface: a low-resolution reflected scene, wave normals, depth tint and shore caustics.
// Meshes are reused; the extra reflection pass is throttled and the render target is capped for phones.
const WATER_VERTEX=`attribute vec3 p;
uniform mediump vec2 cam;uniform vec2 fit;uniform mediump float level;varying mediump vec3 world;
void main(){world=p;float u=p.x*cam.x-p.z*cam.y,v=p.x*cam.y+p.z*cam.x;
float sy=(p.y-1.)*cos(level)-v*sin(level),depth=v*cos(level)+(p.y-1.)*sin(level);
gl_Position=vec4(u*fit.x,sy*fit.y,-depth/35.,1.);}`;
const WATER_FRAGMENT=`precision mediump float;
varying mediump vec3 world;uniform vec2 viewport;uniform mediump vec2 cam;uniform mediump float level;uniform float clock,season,day,reflectOK;uniform sampler2D reflected;
float sd(vec2 p,vec2 c,vec2 r){return (length((p-c)/r)-1.)*min(r.x,r.y);}
float noise(vec2 p){return fract(sin(dot(p,vec2(37.13,57.71)))*437.3);}
void main(){
 vec2 p=world.xz;float t=clock;
 float shore=min(-sd(p,vec2(0.,.15),vec2(6.65,4.7)),sd(p,vec2(-3.85,-.65),vec2(2.45,3.65)));
 shore=min(shore,sd(p,vec2(3.78,-.48),vec2(2.33,3.58)));
 shore=min(shore,sd(p,vec2(0.,-3.25),vec2(3.7,1.42)));
 shore=min(shore,sd(p,vec2(-3.72,3.5),vec2(1.85,.75)));
 shore=min(shore,sd(p,vec2(3.38,3.52),vec2(1.7,.76)));
 float deep=smoothstep(.02,1.65,shore);
 float w1=sin(dot(p,vec2(8.2,13.7))+t*1.75),w2=sin(dot(p,vec2(19.0,-9.1))-t*1.05),w3=sin(dot(p,vec2(-4.4,23.3))+t*1.2);
 float swell=sin(dot(p,vec2(2.6,3.2))-t*.7);
 vec3 N=normalize(vec3(.09*w1+.045*w2+.025*swell,1.,.09*w3+.065*w1));
 vec3 V=normalize(vec3(cam.y*cos(level),sin(level),cam.x*cos(level)));
 float fres=.10+.65*pow(1.-clamp(dot(N,V),0.,1.),3.);
 vec3 shallow=vec3(.37,.74,.65),abyss=vec3(.035,.38,.43);
 if(season>1.5&&season<2.5){shallow=vec3(.43,.65,.55);abyss=vec3(.045,.34,.38);}
 if(season>2.5){shallow=vec3(.52,.74,.77);abyss=vec3(.12,.41,.55);}
 vec3 sky=vec3(.67,.84,.91),horizon=vec3(.37,.60,.69);
 if(day>.5&&day<1.5){shallow*=vec3(1.02,.87,.68);abyss*=vec3(.95,.83,.70);sky=vec3(.95,.65,.41);horizon=vec3(.53,.44,.54);}
 if(day>1.5){shallow=vec3(.10,.26,.35);abyss=vec3(.024,.097,.19);sky=vec3(.23,.37,.54);horizon=vec3(.07,.16,.29);}
 // Interference patterns on the visible shallow bottom, subtle mineral texture and soft underwater shadow.
 float c=pow(max(0.,cos(p.x*15.+sin(p.y*12.+t*.65)*2.2)*sin(p.y*20.+sin(p.x*9.-t*.6)*1.5)),5.);
 float grains=noise(floor(p*37.));
 vec3 col=mix(shallow,abyss,deep);
 col+=vec3(.16,.19,.14)*c*(1.-deep)*(.25+.75*step(day,1.5));
 col*=.92+.045*w1+.04*w2+.035*swell+.03*grains;
 vec2 uv=gl_FragCoord.xy/viewport;
 vec2 distortion=vec2(w1*.0045+w2*.0018,w3*.0038+swell*.0025);
 vec4 r=texture2D(reflected,clamp(uv+distortion,.002,.998));
 float reflWeight=clamp(.30+fres+.04*w2,0.,.78);
 vec3 reflectedSky=mix(horizon,sky,.46+.18*swell);
 vec3 surface=mix(reflectedSky,r.rgb,clamp(r.a*reflectOK,0.,1.));
 col=mix(col,surface,reflWeight);
 // Reflect the lit sky with narrow fragmented glints, not a painted white strip.
 float track=exp(-pow((p.x*cam.x-p.y*cam.y+.35)*.56,2.));
 float sparkle=pow(max(0.,.48*w1+.34*w2+.30*w3),9.);
 vec3 shine=day>1.5?vec3(.19,.31,.49):(day>.5?vec3(.95,.54,.24):vec3(.83,.97,1.));
 col+=shine*sparkle*track*(day>1.5?.20:.32);
 float shimmer=pow(max(0.,.55*w1+.45*w3),7.);
 col+=shine*shimmer*(.025+.035*track);
 float rim=(1.-smoothstep(.035,.22,abs(shore)))*(.55+.45*w2);
 col+=mix(vec3(.10,.21,.18),vec3(.055,.09,.14),step(1.5,day))*rim;
 gl_FragColor=vec4(clamp(col,0.,1.),1.);
}`;
function initWater(){
 if(waterProgram!==null)return !!waterProgram;
 try{let shaders=[];for(let [type,src] of [[gl.VERTEX_SHADER,WATER_VERTEX],[gl.FRAGMENT_SHADER,WATER_FRAGMENT]]){let sh=gl.createShader(type);gl.shaderSource(sh,src);gl.compileShader(sh);if(!gl.getShaderParameter(sh,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(sh));shaders.push(sh)}
 let wp=gl.createProgram();for(let sh of shaders)gl.attachShader(wp,sh);gl.linkProgram(wp);for(let sh of shaders)gl.deleteShader(sh);if(!gl.getProgramParameter(wp,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(wp));waterProgram=wp;
 for(let k of ['cam','fit','level','viewport','clock','season','day','reflectOK','reflected'])waterUniforms[k]=gl.getUniformLocation(wp,k);return true
 }catch(e){waterProgram=false;console.warn('Water shader unavailable:',e);return false}
}
function freeReflection(){if(!reflection)return;gl.deleteFramebuffer(reflection.fb);gl.deleteTexture(reflection.tex);gl.deleteRenderbuffer(reflection.rb);reflection=null}
function getReflection(){let ratio=Math.min(.60,800/Math.max(C.width,C.height));let w=Math.max(32,Math.round(C.width*ratio)),h=Math.max(32,Math.round(C.height*ratio));if(reflection&&reflection.w===w&&reflection.h===h)return reflection;freeReflection();let fb=gl.createFramebuffer(),tex=gl.createTexture(),rb=gl.createRenderbuffer();gl.bindTexture(gl.TEXTURE_2D,tex);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,w,h,0,gl.RGBA,gl.UNSIGNED_BYTE,null);
 gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
 gl.bindFramebuffer(gl.FRAMEBUFFER,fb);gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,tex,0);gl.bindRenderbuffer(gl.RENDERBUFFER,rb);gl.renderbufferStorage(gl.RENDERBUFFER,gl.DEPTH_COMPONENT16,w,h);gl.framebufferRenderbuffer(gl.FRAMEBUFFER,gl.DEPTH_ATTACHMENT,gl.RENDERBUFFER,rb);let ok=gl.checkFramebufferStatus(gl.FRAMEBUFFER)===gl.FRAMEBUFFER_COMPLETE;gl.bindFramebuffer(gl.FRAMEBUFFER,null);reflectionStamp=-100;return reflection={fb,tex,rb,w,h,ok}}
function meshBuffer(m){let b=buffers.get(m);if(!b){let data=new Float32Array(m.length*27),o=0;for(let f of m)for(let p of [f.a,f.b,f.c]){data.set(p,o);data.set(f.n,o+3);data.set(f.k,o+6);o+=9}b={buf:gl.createBuffer(),n:data.length/9};gl.bindBuffer(gl.ARRAY_BUFFER,b.buf);gl.bufferData(gl.ARRAY_BUFFER,data,gl.STATIC_DRAW);buffers.set(m,b)}return b}
function drawMeshes(list,tint,mirrored){gl.useProgram(prog);gl.uniform2f(uniforms.cam,ca,sa);gl.uniform2f(uniforms.fit,2*scale/W,2*scale/H);gl.uniform1f(uniforms.level,pitch);gl.uniform1f(uniforms.mirror,mirrored?1:0);
 for(let [m,x,z,y,r,override] of list){if(mirrored&&y<-.07)continue;gl.uniform3fv(uniforms.tint,override||tint);let b=meshBuffer(m);gl.bindBuffer(gl.ARRAY_BUFFER,b.buf);for(let [i,n] of ['p','n','k'].entries()){let loc=gl.getAttribLocation(prog,n);gl.enableVertexAttribArray(loc);gl.vertexAttribPointer(loc,3,gl.FLOAT,false,36,i*12)}gl.uniform2f(uniforms.shift,x,z);gl.uniform2f(uniforms.rot,Math.cos(r),Math.sin(r));gl.uniform1f(uniforms.elev,y);gl.drawArrays(gl.TRIANGLES,0,b.n)}}
function drawWebGL(list,tint){
 if(!initWater()){gl.viewport(0,0,C.width,C.height);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);drawMeshes([...list,[waterMesh,0,0,0,0]],tint,false);return}
 let r=getReflection(),now=performance.now();
 if(r.ok&&(dirty||drag.size||now-reflectionStamp>125)){gl.bindFramebuffer(gl.FRAMEBUFFER,r.fb);gl.viewport(0,0,r.w,r.h);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);drawMeshes(list,tint,true);gl.bindFramebuffer(gl.FRAMEBUFFER,null);reflectionStamp=now}
 gl.viewport(0,0,C.width,C.height);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);drawMeshes(list,tint,false);
 gl.useProgram(waterProgram);let u=waterUniforms;gl.uniform2f(u.cam,ca,sa);gl.uniform2f(u.fit,2*scale/W,2*scale/H);gl.uniform1f(u.level,pitch);gl.uniform2f(u.viewport,C.width,C.height);gl.uniform1f(u.clock,time%600);gl.uniform1f(u.season,season);gl.uniform1f(u.day,light);gl.uniform1f(u.reflectOK,r.ok?1:0);gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,r.tex);gl.uniform1i(u.reflected,0);
 let b=meshBuffer(waterMesh);gl.bindBuffer(gl.ARRAY_BUFFER,b.buf);let loc=gl.getAttribLocation(waterProgram,'p');for(let name of ['p','n','k']){let a=gl.getAttribLocation(prog,name);if(a!==loc)gl.disableVertexAttribArray(a)}gl.enableVertexAttribArray(loc);gl.vertexAttribPointer(loc,3,gl.FLOAT,false,36,0);gl.drawArrays(gl.TRIANGLES,0,b.n);
}
// Non-WebGL devices retain a layered pond, softly distorted architectural reflections and fine ripples.
function paintCanvasWater(){
 let pts=pondBoundary.map(project);ctx.save();ctx.beginPath();pts.forEach((p,i)=>i?ctx.lineTo(p[0],p[1]):ctx.moveTo(p[0],p[1]));ctx.closePath();ctx.clip();
 const c=project([0,WATER_Y,.15]),g=ctx.createRadialGradient(c[0],c[1],scale*.25,c[0],c[1],scale*6.8);
 let colors=light===2?['#102b43','#1a4156','#42667b']:light===1?['#24535c','#4e867f','#b1ab7f']:season===3?['#317a94','#75b8bf','#b9ded6']:['#225f70','#4f9f99','#a6d7be'];g.addColorStop(0,colors[0]);g.addColorStop(.55,colors[1]);g.addColorStop(1,colors[2]);ctx.fillStyle=g;ctx.fillRect(0,0,W,H);
 let poly=(ps,color,alpha)=>{ctx.globalAlpha=alpha;ctx.fillStyle=color;ctx.beginPath();ps.map(p=>project([p[0],2*WATER_Y-p[1],p[2]])).forEach((p,i)=>i?ctx.lineTo(p[0],p[1]):ctx.moveTo(p[0],p[1]));ctx.closePath();ctx.fill()};
 // Render reflected silhouettes in short bands to break their edges into wavelets.
 for(let [x,z,w,d,h] of [[-3.30,-1.9,2.42,1.72,1.35],[3.25,-2.32,2.65,1.90,1.28],[-4.12,.73,2.18,1.44,1.21],[4.13,.63,2.18,1.47,1.23],[.05,-3.38,2.43,1.42,1.34],[-3.55,3.02,1.45,1.30,1.02]]){
  for(let j=0;j<12;j++){let y=.16+h*j/12,Y=.16+h*(j+1)/12,dx=.045*Math.sin(j*2.4+x);poly([[x-w/2+dx,y,z+d/2],[x+w/2+dx,y,z+d/2],[x+w/2+dx,Y,z+d/2],[x-w/2+dx,Y,z+d/2]],light===2?'#608498':'#e0d6b5',light===2?.20:.34);if(light===2&&lamps&&j<8)poly([[x-.3+dx,y,z+d/2],[x+.3+dx,y,z+d/2],[x+.3+dx,Y,z+d/2],[x-.3+dx,Y,z+d/2]],'#e6a644',.36)}
  poly([[x-w*.65,h+.15,z+d*.65],[x+w*.65,h+.15,z+d*.65],[x+w*.28,h+.72,z],[x-w*.28,h+.72,z]],'#203d47',.34);
 }
 for(let i=0;i<14;i++){let x=-1.75+i*.25,y=.18+.72*Math.cos(x/1.8*Math.PI/2);poly([[x,y,1.82],[x+.27,y,1.82],[x+.27,y-.22,1.82],[x,y-.22,1.82]],'#d0c5ae',.30)}
 ctx.globalAlpha=1;let seed=151;const rand=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296};
 for(let i=0;i<225;i++){let x=(rand()-.5)*13.8,z=(rand()-.5)*9.6,l=.08+rand()*.40;let a=project([x,WATER_Y,z]),b=project([x+l,WATER_Y,z+.025]),m=project([x+l*.53,WATER_Y,z+.025+.018*Math.sin(i)]);ctx.beginPath();ctx.moveTo(a[0],a[1]);ctx.quadraticCurveTo(m[0],m[1],b[0],b[1]);ctx.lineWidth=.45+rand()*.65;ctx.strokeStyle=light===2?'rgba(155,198,232,.17)':light===1?'rgba(255,221,170,.23)':'rgba(219,254,246,.27)';ctx.stroke()}
 ctx.restore();
}

// The non-WebGL path caches the garden and its depth map. Moving figures/fish do not repaint
// tens of thousands of static roof and landscape triangles for every animation frame.
let canvasCache=null;
function drawCanvasFallback(list,tint){
 const key=[W,H,C.width,C.height,yaw,pitch,zoom,light,season,lamps].join(':');
 const sun=unit([-.45,.85,.65]),cell=2,dw=Math.ceil(W/cell),dh=Math.ceil(H/cell);
 function faces(items){let out=[];for(let [m,x,z,y,r,override] of items){let lt=override||tint,c=Math.cos(r),s=Math.sin(r);for(let f of m){let ps=[f.a,f.b,f.c].map(p=>project([p[0]*c-p[2]*s+x,p[1]+y,p[0]*s+p[2]*c+z]));let area=(ps[1][0]-ps[0][0])*(ps[2][1]-ps[0][1])-(ps[1][1]-ps[0][1])*(ps[2][0]-ps[0][0]);if(Math.abs(area)<.025)continue;out.push({isWater:m===waterMesh,ps,d:(ps[0][2]+ps[1][2]+ps[2][2])/3,area,col:f.k.map((v,i)=>Math.round(v*lt[i]*(.67+.33*Math.max(0,dot(f.n,sun)))*255))})}}return out.sort((a,b)=>a.d-b.d)}
 function paint(f,stroke){ctx.beginPath();ctx.moveTo(f.ps[0][0],f.ps[0][1]);ctx.lineTo(f.ps[1][0],f.ps[1][1]);ctx.lineTo(f.ps[2][0],f.ps[2][1]);ctx.closePath();ctx.fillStyle='rgb('+f.col.join(',')+')';ctx.fill();if(stroke){ctx.strokeStyle=ctx.fillStyle;ctx.lineWidth=.25;ctx.stroke()}}
 if(!canvasCache||canvasCache.key!==key){
  ctx.clearRect(0,0,W,H);paintCanvasWater();const depth=new Float32Array(dw*dh);depth.fill(-Infinity);
  for(let f of faces([list[0],[waterMesh,0,0,0,0]])){if(!f.isWater)paint(f,true);let [a,b,c]=f.ps;
   let minx=Math.max(0,Math.floor(Math.min(a[0],b[0],c[0])/cell)),maxx=Math.min(dw-1,Math.floor(Math.max(a[0],b[0],c[0])/cell)),miny=Math.max(0,Math.floor(Math.min(a[1],b[1],c[1])/cell)),maxy=Math.min(dh-1,Math.floor(Math.max(a[1],b[1],c[1])/cell));
   for(let yy=miny;yy<=maxy;yy++)for(let xx=minx;xx<=maxx;xx++){let px=(xx+.5)*cell,py=(yy+.5)*cell,u=((px-a[0])*(c[1]-a[1])-(py-a[1])*(c[0]-a[0]))/f.area,v=((b[0]-a[0])*(py-a[1])-(b[1]-a[1])*(px-a[0]))/f.area;if(u>=-.025&&v>=-.025&&u+v<=1.025){let dd=a[2]+u*(b[2]-a[2])+v*(c[2]-a[2]);let index=yy*dw+xx;if(dd>depth[index])depth[index]=dd}}
  }
  canvasCache={key,depth,pixels:ctx.getImageData(0,0,C.width,C.height)};
 }else ctx.putImageData(canvasCache.pixels,0,0);
 const depth=canvasCache.depth;
 for(let f of faces(list.slice(1))){let x=Math.floor((f.ps[0][0]+f.ps[1][0]+f.ps[2][0])/(3*cell)),y=Math.floor((f.ps[0][1]+f.ps[1][1]+f.ps[2][1])/(3*cell));if(x<0||x>=dw||y<0||y>=dh)continue;if(f.d>=depth[y*dw+x]-.085)paint(f,false)}
}
function draw(){if(!W||!H)return;ca=Math.cos(yaw);sa=Math.sin(yaw);cp=Math.cos(pitch);sp=Math.sin(pitch);scale=Math.min(W/15.4,H/9.5)*zoom;let tint=[[1,1,1],[1,.83,.64],[.34,.47,.68]][light],list=instances();
if(gl)drawWebGL(list,tint);
else if(ctx){drawCanvasFallback(list,tint)}
if(dirty||motion||drag.size){const anchors=[[-3.3,3.55,-1.9],[3.25,3.42,-2.32],[-4.12,2.42,.73],[4.13,2.43,.63],[-3.55,2.35,3.02],[.05,2.55,-3.38]];
const placed=[];[...pins.children].forEach((b,i)=>{let p=project(anchors[i%anchors.length]),x=Math.max(52,Math.min(W-52,p[0])),y=Math.max(34,Math.min(H-8,p[1]));for(let j=0;j<8&&placed.some(([px,py])=>Math.abs(px-x)<98&&Math.abs(py-y)<29);j++){y-=30;if(y<32){y=Math.min(H-8,p[1]+30*(j+1));x=Math.max(52,Math.min(W-52,x+(i%2?17:-17)))}}placed.push([x,y]);b.style.left=x+'px';b.style.top=y+'px'});}dirty=false}
function wake(){if(!dead&&visible&&!document.hidden&&!host.hidden&&host.isConnected&&!raf)raf=requestAnimationFrame(frame)}
let renderCost=120;
function frame(t){raf=0;if(dead||!host.isConnected||host.hidden||document.hidden||!visible){last=0;return}let step=gl?33:Math.max(160,Math.min(1250,renderCost*1.35));if(!last||t-last>=step){let dt=last?Math.min(1.0,(t-last)/1000):0;last=t;if(activity)time+=dt;if(motion&&!drag.size)yaw+=dt*.105;let a=Date.now();draw();renderCost=Date.now()-a}if(activity||motion||dirty)wake()}
function resize(){let b=C.getBoundingClientRect();if(!b.width||!b.height)return;W=b.width;H=b.height;let d=Math.min(devicePixelRatio||1,1.5);C.width=Math.round(W*d);C.height=Math.round(H*d);canvasCache=null;if(ctx)ctx.setTransform(d,0,0,d,0,0);dirty=true;wake()}
function sync(){ctrl('motion').textContent=motion?T('自轉：開','Rotate: on','បង្វិល៖ បើក'):T('自轉：關','Rotate: off','បង្វិល៖ បិទ');ctrl('motion').setAttribute('aria-pressed',String(motion));ctrl('light').value=String(light);ctrl('season').value=String(season);ctrl('layout').value=layout;
ctrl('life').textContent=activity?T('人物：動態','Life: on','ចលនា៖ បើក'):T('人物：靜態','Life: off','ចលនា៖ បិទ');ctrl('life').setAttribute('aria-pressed',String(activity));
ctrl('lamps').hidden=light!==2;ctrl('lamps').textContent=lamps?T('夜燈：開','Lights: on','ភ្លើង៖ បើក'):T('夜燈：關','Lights: off','ភ្លើង៖ បិទ');ctrl('lamps').setAttribute('aria-pressed',String(lamps));
ctrl('zoom').textContent=Math.round(zoom*100)+'%';q('.view').style.background=['radial-gradient(ellipse,#f9f6e8,#c9d3c5)','radial-gradient(ellipse,#f6dfbc,#b5a6a3)','radial-gradient(ellipse,#40576b,#182b40)'][light];try{localStorage.setItem(key,JSON.stringify({motion,light,season,lamps,layout,activity}))}catch(_){}dirty=true;wake()}
function select(i){focus=i;if(motion){motion=false;sync()}[...pins.children].forEach((b,j)=>b.setAttribute('aria-pressed',String(i===j)));q('.sub').hidden=false;q('.sub').replaceChildren();for(let it of groups[i].items){let b=document.createElement('button');b.textContent=it.ic+' '+it.name;b.onclick=()=>open(groups[i].id,it.k);q('.sub').append(b)}[...q('.groups').children].forEach((b,j)=>b.setAttribute('aria-pressed',String(i===j)))}
groups.forEach((g,i)=>{let b=document.createElement('button');b.textContent=g.icon+' '+g.name;b.onclick=()=>select(i);q('.groups').append(b);if(i<8){let p=document.createElement('button');p.textContent=g.short||g.name;p.onclick=()=>select(i);pins.append(p)}});
// Layout preferences do not affect original navigation anchors; the direct buttons bypass category selection.
const direct=q('.direct');for(const g of groups)for(const it of g.items){let b=document.createElement('button');b.textContent=it.ic+' '+it.name;b.onclick=()=>open(g.id,it.k);direct.append(b)}
function applyLayout(){const v=q('.view');pins.hidden=layout!=='house';q('.groups').hidden=layout!=='house';direct.hidden=layout==='house'||layout==='scene';if(layout==='above')v.before(direct);if(layout==='below')v.after(direct);q('.sub').hidden=layout!=='house'||focus<0}
function replaceSeason(n){if(n===season)return;season=n;if(gl){let old=buffers.get(staticMesh);if(old)gl.deleteBuffer(old.buf);buffers.delete(staticMesh);let wb=buffers.get(waterMesh);if(wb)gl.deleteBuffer(wb.buf);buffers.delete(waterMesh);for(let m of people.values()){let b=buffers.get(m);if(b)gl.deleteBuffer(b.buf);buffers.delete(m)}}people.clear();staticMesh=buildGarden();canvasCache=null;sync()}
ctrl('season').onchange=e=>replaceSeason(+e.target.value);ctrl('layout').onchange=e=>{layout=e.target.value;applyLayout();sync()};ctrl('lamps').onclick=()=>{lamps=!lamps;sync()};ctrl('life').onclick=()=>{activity=!activity;last=0;sync()};
ctrl('motion').onclick=()=>{motion=!motion;last=0;sync()};ctrl('light').onchange=e=>{light=+e.target.value;sync()};ctrl('minus').onclick=()=>{zoom=Math.max(.65,zoom-.1);sync()};ctrl('plus').onclick=()=>{zoom=Math.min(2,zoom+.1);sync()};ctrl('reset').onclick=()=>{zoom=1;yaw=.45;pitch=.57;sync()};
C.addEventListener('pointerdown',e=>{drag.set(e.pointerId,[e.clientX,e.clientY]);try{C.setPointerCapture(e.pointerId)}catch(_){}if(drag.size===2){let [a,b]=[...drag.values()];pinch=Math.hypot(a[0]-b[0],a[1]-b[1])}wake()});C.addEventListener('pointermove',e=>{if(!drag.has(e.pointerId))return;let a=drag.get(e.pointerId);drag.set(e.pointerId,[e.clientX,e.clientY]);if(drag.size===2){let [u,v]=[...drag.values()],n=Math.hypot(u[0]-v[0],u[1]-v[1]);zoom=Math.max(.65,Math.min(2,zoom*n/Math.max(1,pinch)));pinch=n}else{yaw+=(e.clientX-a[0])*.009;pitch=Math.max(.25,Math.min(1.15,pitch+(e.clientY-a[1])*.006))}sync()});for(let e of ['pointerup','pointercancel','lostpointercapture'])C.addEventListener(e,x=>{drag.delete(x.pointerId);pinch=0;dirty=true;wake()});C.addEventListener('wheel',e=>{e.preventDefault();zoom=Math.max(.65,Math.min(2,zoom*Math.exp(-e.deltaY*.002)));sync()},{passive:false});
const ro=new ResizeObserver(resize);ro.observe(C);const io=new IntersectionObserver(es=>{visible=es[0].isIntersecting;if(visible){dirty=true;wake()}else{cancelAnimationFrame(raf);raf=0;last=0}});io.observe(host);const vis=()=>{if(document.hidden){cancelAnimationFrame(raf);raf=0;last=0}else{dirty=true;wake()}};document.addEventListener('visibilitychange',vis);q('.note').textContent=T('拖曳旋轉 · 雙指縮放 · 可選房屋標籤或獨立選單','Drag to orbit · pinch to zoom · choose menu layout','អូសដើម្បីបង្វិល · ជ្រើសរចនាប័ទ្មម៉ឺនុយ');
applyLayout();sync();resize();
return {stop(){dead=true;cancelAnimationFrame(raf);ro.disconnect();io.disconnect();document.removeEventListener('visibilitychange',vis);if(gl){for(let b of buffers.values())gl.deleteBuffer(b.buf);gl.deleteProgram(prog);if(waterProgram)gl.deleteProgram(waterProgram);freeReflection();gl.getExtension('WEBGL_lose_context')?.loseContext()}sh.replaceChildren()},resume(){last=0;dirty=true;resize();wake()}};
}};
})();
// HRA Portal home integration — preserve original module anchors, local curtain preferences and fullscreen API.
(()=>{'use strict';
const d=document,H=d.documentElement,KEY='vrt_fiber_home_v2_hra_curtain',lang=()=>H.lang?.startsWith('en')?'en':H.lang?.startsWith('km')?'km':'zh',T=(z,e,k)=>lang()==='en'?e:lang()==='km'?k:z;
const defs=[
 ['出勤・行事曆','Attendance & calendar','វត្តមាន និងប្រតិទិន','出勤・行事曆','🕐',['ac_hra_attendance_v1.html','ac_hra_calendar_v2.html']],
 ['合約・證照','Contracts & visas','កិច្ចសន្យា និងទិដ្ឋាការ','合約・證照','📋',['ac_hra_contract_v2.html','ac_hra_certificate_visa_v1.html']],
 ['人力・入離職','People & onboarding','បុគ្គលិក ចូល/ចេញ','人力・入離職','👥',['ac_hra_manpower_v1.html','ac_hra_onboarding_v3.html']],
 ['福利・關懷','Welfare & care','សុខុមាលភាព','福利・關懷','🤝',['ac_hra_maternity_v1.html','ac_hra_welfare_suggestion_v1.html']],
 ['職安・配發','Safety & equipment','សុវត្ថិភាព និងសម្ភារៈ','職安・配發','🦺',['ac_hra_safety_v1.html','ac_hra_issue_v1.html']],
 ['培訓・分析','Training & reports','បណ្តុះបណ្តាល និងរបាយការណ៍','培訓・分析','📊',['vrt_training_v1.html','ac_hra_complete_v2.html']]
];
let box,curtain,host,button,sel,title,settingsButton,appDialog,view=null,grid,closed=false,delay=0,signature='',queued=0;
try{closed=localStorage.getItem(KEY+'_closed')==='1';delay=+localStorage.getItem(KEY)||0}catch(_){}
const storage=(k,v)=>{try{localStorage.setItem(k,String(v))}catch(_){}};
function collect(){
 const groups=defs.map((a,i)=>({id:String(i),name:T(a[0],a[1],a[2]),short:T(a[3],a[1].split(' & ')[0],a[2]),icon:a[4],items:[]}));
 const links=[...grid.querySelectorAll('a.mod-btn[href]')];
 for(const a of links){let href=a.getAttribute('href'),file=a.dataset.hraHomeCard||href.split(/[?#]/)[0].split('/').pop(),i=defs.findIndex(entry=>entry[5].includes(file));if(i<0)i=5;let label=a.querySelector('.mb-zh');groups[i].items.push({ic:a.querySelector('.mb-icon')?.textContent.trim()||'↗',name:label?.dataset[lang()]||label?.textContent.trim()||a.textContent.trim(),k:href})}
 return groups;
}
function openModule(id,href){const a=[...grid.querySelectorAll('a.mod-btn[href]')].find(a=>a.getAttribute('href')===href);if(!a)return;window.VRTMenuFullscreen?.exit?.();a.click()}
function refresh(){
 if(!box||closed||!grid)return;const groups=collect(),newSig=JSON.stringify([lang(),groups]);if(view&&newSig===signature){view.resume();return}
 if(view)view.stop();signature=newSig;
 try{view=window.VRTHraGardenHouse.mount(host,groups,openModule,'hra',T)}catch(e){console.warn('HRA garden:',e);host.replaceChildren();let p=d.createElement('p');p.textContent=T('3D 無法啟動，請直接使用下方原選單。','3D unavailable. Use the original menu below.','ប្រើម៉ឺនុយខាងក្រោម។');host.append(p);view=null}
}
function setCurtain(value,persist=false){
 closed=!!value;if(persist)storage(KEY+'_closed',closed?'1':'0');if(!box)return;
 box.dataset.vfhCollapsed=closed?'1':'0';curtain.hidden=closed;curtain.inert=closed;curtain.setAttribute('aria-hidden',String(closed));button.setAttribute('aria-expanded',String(!closed));button.textContent=closed?T('展開 ▾','Expand ▾','បើក ▾'):T('收起 ▴','Collapse ▴','បិទ ▴');
 if(!closed){requestAnimationFrame(refresh)}
}
window.VRTFiberHome={version:'20270101.garden3',setCurtain,setTemporaryCurtain:value=>setCurtain(value,false)};
function label(){title.textContent=T('HRA Portal · 3D 水鄉房屋','HRA Portal · 3D garden houses','HRA Portal · ផ្ទះ 3D');for(let o of sel.options)o.textContent=+o.value?T(o.value+'秒收起',o.value+'s collapse',o.value+'s'):T('永遠顯示','Always visible','បង្ហាញជានិច្ច');button.textContent=closed?T('展開 ▾','Expand ▾','បើក ▾'):T('收起 ▴','Collapse ▴','បិទ ▴');settingsButton.textContent='⚙ '+T('3D 設定','3D settings','ការកំណត់ 3D')}
function openGardenSettings(){
 if(closed)return;
 window.VRTMenuFullscreen?.exit?.();
 if(!appDialog){
  appDialog=d.createElement('dialog');appDialog.id='vfh-dialog';appDialog.className='hra-app-dialog vfh-dialog';appDialog.setAttribute('aria-label',T('3D 選單設定','3D menu settings','ការកំណត់ម៉ឺនុយ 3D'));
  appDialog.dataset.fx=appDialog.dataset.vt='off';
  appDialog.innerHTML='<h2 style="margin:0 0 4px;font-size:19px"></h2><label class="hra-setting-layout"><span></span><select><option value="house"></option><option value="above"></option><option value="below"></option><option value="scene"></option></select></label><div class="vfh-actions"><a class="hra-install-link" href="app/install.html"></a><button type="button"></button></div>';
  appDialog.querySelector('.vfh-actions button').onclick=()=>appDialog.close();
  appDialog.querySelector('.hra-setting-layout select').onchange=e=>{let ctrl=host?.shadowRoot?.querySelector('[data-a="layout"]');if(ctrl){ctrl.value=e.target.value;ctrl.dispatchEvent(new Event('change',{bubbles:true}))}};
  d.body.append(appDialog);
 }
 appDialog.querySelector('h2').textContent=T('3D 選單設定','3D menu settings','ការកំណត់ម៉ឺនុយ 3D');
 appDialog.querySelector('.hra-setting-layout span').textContent=T('選單顯示方式','Menu layout','រចនាប័ទ្មម៉ឺនុយ');
 const select=appDialog.querySelector('.hra-setting-layout select'),ctrl=host?.shadowRoot?.querySelector('[data-a="layout"]');
 for(const [i,labels] of [['房屋標籤','House labels','ស្លាកផ្ទះ'],['選單在上方','Menu above','ម៉ឺនុយខាងលើ'],['選單在下方','Menu below','ម៉ឺនុយខាងក្រោម'],['純庭園','Garden only','សួនតែប៉ុណ្ណោះ']].entries())select.options[i].textContent=T(...labels);
 select.disabled=!ctrl;if(ctrl)select.value=ctrl.value;
 appDialog.querySelector('.hra-install-link').textContent=T('App 安裝說明','App installation guide','ការណែនាំដំឡើង App');
 appDialog.querySelector('.vfh-actions button').textContent=T('完成','Done','រួចរាល់');
 if(!appDialog.open){if(appDialog.showModal)appDialog.showModal();else appDialog.setAttribute('open','')}
}
function init(){
 if(box)return;grid=d.querySelector('.mod-grid[data-hra-home-grid]')||d.querySelector('.mod-grid');if(!grid)return;
 let style=d.createElement('style');style.textContent='#hra-house-menu{box-sizing:border-box;width:100%;min-width:0;overflow:hidden;border:1px solid #62818a;border-radius:14px;background:#152b39;color:#e1eee8;padding:9px;margin:9px 0}#hra-house-menu .vfh-top{display:flex;align-items:center;gap:7px;margin:0 0 6px}#hra-house-menu .vfh-top strong{font-size:14px;flex:1;line-height:1.25}#hra-house-menu .vfh-buttons{display:flex;gap:4px}#hra-house-menu .vfh-buttons button,#hra-house-menu select{border:1px solid #91b1aa;border-radius:7px;color:#e9f3eb;background:#284957;padding:7px 10px;font-size:12px;font-weight:700;min-height:38px;cursor:pointer}#hra-house-menu .hra-garden-settings-bar{display:flex;justify-content:flex-end;padding:2px 0 6px}#hra-house-menu .hra-garden-settings{white-space:nowrap;border:1px solid #91b1aa;border-radius:7px;background:#284957;color:#e9f3eb;padding:7px 12px;font:700 12px system-ui;min-height:36px;cursor:pointer}#vfh-dialog .hra-setting-layout{display:flex;align-items:center;justify-content:space-between;gap:12px;margin:12px 0}#vfh-dialog .hra-setting-layout select{min-height:38px;max-width:65%;border:1px solid #9eb0a9;border-radius:8px;padding:5px 8px;background:white;color:#234039}#vfh-dialog.hra-app-dialog{border:1px solid #9eb0a9;border-radius:16px;width:min(92vw,480px);max-height:85dvh;overflow:auto;background:#f5f7f1;color:#234039;padding:18px;font:14px/1.5 system-ui}#vfh-dialog.hra-app-dialog::backdrop{background:#10232a99}#vfh-dialog .hra-install-link{font-weight:700;display:inline-block;border-radius:8px;padding:9px 14px;background:#386b61;color:#fff;text-decoration:none}#vfh-dialog .vfh-actions{display:flex;justify-content:space-between;align-items:center;gap:8px;margin-top:10px}#hra-house-menu[data-vfh-collapsed="1"] .vfh-top{margin:0}#hra-house-menu .vfh-curtain[hidden]{display:none!important}#hra-house-menu .vfh-curtain-inner{min-height:0;display:block}#hra-house-menu.vrt-menu-full .vfh-curtain{display:block!important;flex:1;overflow:auto}#hra-house-menu.vrt-menu-full .vfh-curtain-inner{height:auto!important;display:block!important}#hra-house-menu .vrt-menu-fs-btn{min-width:36px}';d.head.append(style);
 box=d.createElement('section');box.id='hra-house-menu';box.className='vfh';Object.assign(box.dataset,{fx:'off',vt:'off',noswipe:'1',nobrick:'1'});box.innerHTML='<div class="vfh-top"><strong></strong><div class="vfh-buttons"><select class="vfh-curtain-select" aria-label="Auto collapse"><option value="0"></option><option value="30"></option><option value="35"></option><option value="40"></option><option value="60"></option></select><button type="button" aria-controls="vfh-curtain-body"></button></div></div><div id="vfh-curtain-body" class="vfh-curtain"><div class="vfh-curtain-inner"><div class="hra-garden-settings-bar"><button type="button" class="hra-garden-settings"></button></div><div id="hra-garden-host" data-noswipe="1"></div></div></div>';
 title=box.querySelector('strong');sel=box.querySelector('select');sel.value=String([0,30,35,40,60].includes(delay)?delay:0);sel.onchange=()=>{delay=+sel.value;storage(KEY,delay)};settingsButton=box.querySelector('.hra-garden-settings');button=box.querySelector('button[aria-controls="vfh-curtain-body"]');curtain=box.querySelector('.vfh-curtain');host=box.querySelector('#hra-garden-host');
 button.onclick=()=>{setCurtain(!closed,true);if(closed&&box.classList.contains('vrt-menu-full'))window.VRTMenuFullscreen?.exit?.()};
 settingsButton.onclick=openGardenSettings;
 (grid.previousElementSibling?.matches('.sec,.sect')?grid.previousElementSibling:grid).before(box);label();setCurtain(closed);
 const schedule=()=>{if(queued)return;queued=requestAnimationFrame(()=>{queued=0;label();if(!closed){let sig=JSON.stringify([lang(),collect()]);if(sig!==signature)refresh()}})};
 new MutationObserver(schedule).observe(grid,{childList:true,subtree:true,attributes:true,attributeFilter:['href','data-zh','data-en','data-km']});new MutationObserver(schedule).observe(H,{attributes:true,attributeFilter:['lang']});
 window.VRTMenuFullscreen?.scan?.();
}
if(d.readyState==='loading')d.addEventListener('DOMContentLoaded',init,{once:true});else init();
})();

