/* HRA Portal | City ride. Procedural city and motorcycle. No external resources. */
(()=>{
'use strict';
const PI=Math.PI,T=2*PI,{sin,cos,abs,max,min,hypot}=Math,clamp=(x,a,b)=>max(a,min(b,x));
const mix=(a,b,f)=>a+(b-a)*f,seeded=seed=>()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
const add=(a,b,s=1)=>a.map((x,i)=>x+b[i]*s),mul=(a,f)=>a.map(v=>v*f),unit=a=>mul(a,1/(hypot(...a)||1)),cross=([a,b,c],[x,y,z])=>[b*z-c*y,c*x-a*z,a*y-b*x];
const lane=3.45,loop=864,eye=2.23,cam=5.56;
const wrap=d=>((d%loop)+loop)%loop,relative=d=>wrap(d+loop/2)-loop/2;
// Periodic motocross terrain and speed-dependent visual jump.
function dirtHeight(d,x=0){const u=((d%36)+36)%36;const bump=(a,w,h)=>Math.abs(u-a)<w?h*(.5+.5*Math.cos(Math.PI*(u-a)/w)):0;const edge=Math.sin(Math.PI*u/36)**2,rough=edge*(.055*Math.sin(x*2.8+u*.8)+.035*Math.cos(x*5.2-u*2.1));return (bump(9,5,1.5)+bump(23,5.5,2.45)+bump(32,2.5,.48)+rough)*clamp((8-Math.abs(x))/2,0,1)}
function dirtLift(d,speed){const u=((d%36)+36)%36,v=(u-23)/5.5;return v>0&&v<1?Math.sin(Math.PI*v)*Math.min(3.2,Math.max(0,(speed||0)-3)*.18):0}
function raceGrid(j){return {target:([-1,1,0])[(j-1)%3],d:-Math.floor((j+1)/3)*3.8-((j+1)%3===0?3.8:0)}}
function dirtPace(pace,throttle){return pace*Math.max(.35,Math.min(1.75,throttle))}
const districts=['city','dirt','country'];
 function raceOrder(seed){let a=districts.slice(),r=seeded(seed);for(let i=2;i>0;i--){let j=Math.floor(r()*(i+1));[a[i],a[j]]=[a[j],a[i]]}return a}
 function district(s,d){return s.course==='mixed'?s.order[Math.floor(wrap(d)/288)]:s.course}
 function terrain(s,d,x=0){return district(s,d)==='dirt'?dirtHeight(d,x):0}
 function airtime(s,d,speed){return district(s,d)==='dirt'?dirtLift(d,speed):0}
 const paints=[0xec1d38,0x03cce6,0xffad11],dots=['#ff5268','#39f0ff','#ffc444'];
const stamp=t=>num(Math.floor(t/60))+':'+num(Math.floor(t%60))+'.'+num(Math.floor(t*100)%100);
// Arc length table shared by road meshes, headlights, riders and the tracker.
// Opposite tangents cancel, joining the finish to the start at the same heading.
const track=[];
function heading(d){let a=T*d/loop;return a-.59*sin(2*a)+.25*sin(4*a)+.10*sin(6*a)}
for(let i=0,x=0,z=0;i<loop*4;i++){
 let a=heading(i/4),m=heading((i+.5)/4);
 track.push([x,z,sin(a),cos(a)]);x+=sin(m)/4;z+=cos(m)/4
}
function at(d){
 let i=wrap(d)*4,j=Math.floor(i)%track.length,b=track[(j+1)%track.length];
 return track[j].map((a,k)=>mix(a,b[k],i-Math.floor(i)))
}
function roadPos(s,x,z){
 let [px,pz,u,v]=at(s.d+z),[ox,oz,a,b]=s.origin;
 px+=x*v-ox;pz-=x*u+oz;
 return [px*b-pz*a,px*a+pz*b]
}
function camera(s){
 s.origin=at(s.d);
 let a=s.yaw,p=s.pitch,r=(s.distance||8.4)-min(1.45,abs(sin(a))*1.45);
 s.axes=[sin(a),cos(a),sin(p),cos(p)];
 s.cam=[mix(s.camX,s.x,abs(sin(a/2)))-r*sin(a)*cos(p),.96+r*sin(p),-r*cos(a)*cos(p)];
 s.cam[1]+=terrain(s,s.d,s.x)+airtime(s,s.d,s.speed)*.58;
 s.f=min(s.h*.948,s.w*.621)*s.zoom;
 s.center=s.h*.58;
 s.horizon=clamp(s.center-s.f*Math.tan(p),s.h*.01,s.h*.95)
}
function curve(d,z){return (heading(d+z)-heading(d))*z*.5}
function atlas(day){
 let a=document.createElement('canvas');a.width=a.height=1024;
 const g=a.getContext('2d'),r=seeded(72),tints=['#2ff6fa','#ff5078','#ffce67','#9692ff','#8ee4ff','#fb60ca','#daff8c','#f2f9ff'];
 const rect=(color,...p)=>{g.fillStyle=color;g.fillRect(...p)};
 for(let n=0;n<16;n++){
  g.save();g.translate(n%4*256,Math.floor(n/4)*256);g.beginPath();g.rect(0,0,256,256);g.clip();
  if(n<8){
   const steel=['#24354e','#303a52','#353342','#112c48'][n%4];
   rect(day?['#8295ab','#bfb5a4','#879cb4','#597892'][n%4]:steel,0,0,256,256);
   const w=n%2?32:64,h=n%3?64:32;
   for(let y=0;y<256;y+=h)for(let x=0;x<256;x+=w){
    let lit=r();rect(day?'#617082':'#0a1322',x+1,y+2,w-2,h-3);
    let color=day?['#5786a9','#79a6c0','#90bcd4','#587a9c'][n%4]:lit>.79?['#fff0bc','#ffcf86','#ddedff','#80d4fc'][n%4]:lit>.45?'#35567c':'#14233e';
    rect(color,x+3,y+5,w-6,h-11);
    rect('#06192f55',x+3,y+6,w-6,r()*(h-14));rect('#18263599',x+w/2,y+4,2,h-7);
    rect('#e2f3ff42',x+1,y,w-1,2);
    if(n%3===0)rect('#03132288',x,y+h-10,w,10)
   }
   if(n>3){rect(day?'#eee7d2':'#51657f',0,0,9,256);rect('#142435',8,0,4,256)}
  }else{
   const tint=tints[n-8];
   rect(day?'#24344a':'#08122b',0,0,256,256);
   rect(tint,3,4,250,248);rect(day?'#253e5a':'#101530',8,9,240,238);
   if(!day){g.shadowColor=tint;g.shadowBlur=15}
   g.textAlign='center';g.textBaseline='middle';g.fillStyle=tint;
   g.font='bold 84px system-ui,sans-serif';
   let text=['VRT','夜市','CAFE','NEON','HRA','旅店','PIT','RIDE'][n-8];
   g.fillText(text,128,111,225);g.font='bold 26px monospace';g.fillText(['RACING','MARKET','OPEN 24','ARCADE','PORTAL','HOTEL','SERVICE','CLUB'][n-8],128,188);
   rect(tint,35,40,186,4);rect(tint,35,218,186,4)
  }
  g.restore()
 }
 return a
}
function meshes(upload){
 let data=[];
 const rgb=c=>[((c>>16)&255)/255,((c>>8)&255)/255,(c&255)/255];
 function quad(a,b,c,d,col,m=0,shade=1){
  let color=mul(rgb(col),shade),vs=[a,b,c,d],pts=[];
  for(let i=0;i<4;i++)pts.push([...vs[i],...color,i===1||i===2?1:0,i>=2?1:0,m]);
  for(let i of [0,1,2,0,2,3])data.push(...pts[i])
 }
 function finish(){let f=upload(new Float32Array(data));data=[];return f}
 function box(x,y,z,w,h,l,col,m=0){
  let X=x+w*.5,Y=y+h*.5,Z=z+l*.5;x-=w*.5;y-=h*.5;z-=l*.5;
  quad([x,Y,z],[X,Y,z],[X,y,z],[x,y,z],col,m,.84);
  quad([X,Y,Z],[x,Y,Z],[x,y,Z],[X,y,Z],col,m,.73);
  quad([x,Y,Z],[x,Y,z],[x,y,z],[x,y,Z],col,m,.64);
  quad([X,Y,z],[X,Y,Z],[X,y,Z],[X,y,z],col,m,.95);
  quad([x,Y,Z],[X,Y,Z],[X,Y,z],[x,Y,z],col,m,1.16);
  quad([x,y,Z],[X,y,Z],[X,y,z],[x,y,z],col,m,.36)
 }
 function tube(a,b,r,R,c,n=12,m=0,flatten=1){
  let v=unit(add(b,a,-1)),u=unit(cross(v,abs(v[0])<.92?[1,0,0]:[0,1,0])),w=cross(u,v);
  const dir=i=>add(mul(u,cos(i*T/n)*flatten),w,sin(i*T/n));
  for(let i=0;i<n;i++){
   let p=dir(i),q=dir(i+1),f=dir(i+.5);
   quad(add(a,p,r),add(a,q,r),add(b,q,R),add(b,p,R),c,m,.68+.42*f[1]+.15*f[0])
  }
 }
 function egg(x,y,z,w,h,l,col,m=0,n=14){
  let p=(i,j)=>[x+w*sin(PI*j/10)*cos(T*i/n),y+h*cos(PI*j/10),z+l*sin(PI*j/10)*sin(T*i/n)];
  for(let j=0;j<10;j++)for(let i=0;i<n;i++){
   let f=cos(PI*(j+.5)/10),s=cos(T*(i+.5)/n)*sin(PI*(j+.5)/10);
   quad(p(i,j),p(i+1,j),p(i+1,j+1),p(i,j+1),col,m,.7+.37*f+.17*s+.42*max(0,f*.7+s*.7)**10)
  }
 }
 function ground(x,z,w,l,c,m){quad([x-w/2,.008,z+l/2],[x+w/2,.008,z+l/2],[x+w/2,.008,z-l/2],[x-w/2,.008,z-l/2],c,m)}
 let r=seeded(22),street=[],stadium=[],country=[];
 const dark=0x182337,chrome=0xc8d8e7,black=0x10131b,red=0xee162b,white=0xfaffff,teal=0x58f9ff;
 // Each street block is a contiguous section of the same curving road.
 for(let j=0;j<12;j++){
  for(let k=0;k<18;k+=2)ground(0,k+1,42,2,white,2);
  for(let side of [-1,1]){
   let a=j*2+(side>0?1:0),wall=a%8,lit=[0x3ceaff,0xff408c,0xffbc4e,0x9580ff,0x55baff,0xfb5090][(a+j)%6];
   const facade=(x,start,end,lo,hi,id)=>{x*=side;let t=side>0?start:end,b=side>0?end:start;quad([x,hi,t],[x,hi,b],[x,lo,b],[x,lo,t],white,10+id)};
   for(let i=0;i<18;i+=3){
    box(side*7.67,.08,i+1.5,3.35,.16,3,0x657388);
    box(side*6,.145,i+1.5,.18,.18,3,0xc3cfde);
    if(j%4===1)box(side*6,.28,i+1.5,.21,.09,2.92,lit,1)
   }
   let floors=1+Math.floor(r()*3),x=9.2+r()*1.9,l=j%5===0?12.5:17.85;
   box(side*(x+6),2.2,l*.5,12,4.4,l,dark);
   for(let y=0;y<floors;y++){
    let low=4.4+y*10.8;
    facade(x,0,l,low,low+10.8,wall);
    for(let z of [0,l])quad([side*x,low+10.8,z],[side*(x+15),low+10.8,z],[side*(x+15),low,z],[side*x,low,z],0xbac8da,10+wall);
    if(y%2===0)box(side*x,low,l*.5,.55,.28,l,dark)
   }
   for(let z=0;z<l-3;z+=4.5){
    facade(x-.05,z,z+4.4,.3,3,3+(a%3));box(side*(x-.1),1.7,z,.46,3.3,.23,chrome);
    box(side*(x-.36),3.1,z+2.2,.75,.15,4.4,lit,1);
    box(side*(x-.46),.35,z+2.2,.31,.29,4.4,black)
   }
   facade(x-.28,0,l,3.22,4.25,8+a%8);
   if(j%3!==1)box(side*(x-.3),10,1,.2,12,.26,lit,1);
   let sx=side*(x-1.05),sy=4.35+r()*3;
   box(sx,sy+1.74,3.12,2.38,3.64,.23,dark);
   quad([sx-1.13,sy+3.45,2.98],[sx+1.13,sy+3.45,2.98],[sx+1.13,sy,2.98],[sx-1.13,sy,2.98],white,18+(a+3)%8);
   if(a%4===1){
    box(side*9,9.7,12,1.2,7,7,black);
    facade(8.38,8.65,15.35,6.4,13,8+(a+4)%8)
   }
   let pole=side*6.5;
   box(pole,3.2,7,.107,6.4,.107,0x394860);
   box(pole,.58,7,.28,1.16,.28,iron());
   box(side*5.52,6.4,7,2.12,.11,.17,dark);
   box(side*4.83,6.32,7,1.37,.12,.42,0xccfaff,1);
   if(j%3!==2){
    let tx=7.66*side;
    box(tx,1.54,13,.22,3,.23,0x664435);
    for(let i=0;i<7;i++){
     let p=[tx+r()*1.88-.94,3.2+r()*1.65,12+r()*2.4];
     tube(p,add(p,[0,1.25,0]),1.03,.23,[0x2e886a,0x3d9973,0x25785f][i%3],6);
     tube(add(p,[0,-.82,0]),p,.39,1.03,0x24604b,6)
    }
   }
   function iron(){return 0x596570}
  }
  if(j%4===2){
   box(0,6.4,15,21,1.9,2.6,dark);
   box(0,5.4,15,21,.11,2.7,teal,1);
   for(let i=-9;i<=9;i++)box(i,6.41,13.66,.75,1.16,.1,i%5?0x668dab:0xffb768,1);
   for(let s of [-1,1])box(s*7.29,2.88,15,.54,5.7,2.4,0x415378)
  }
  street.push(finish())
 }
 // Dirt arena: two adjacent 18m meshes match the continuous 36m terrain.
 for(let j=0;j<2;j++){
  for(let z=0;z<18;z+=.375)for(let x=-12;x<12;x+=.75){
   const v=(x,z)=>[x,dirtHeight(j*18+z,x)+.008,z];
   quad(v(x,z),v(x+.75,z),v(x+.75,z+.375),v(x,z+.375),white,2.1);
  }
  for(let side of [-1,1]){
   for(let z=.5;z<18;z+=1.5)box(side*6.1,.17+dirtHeight(j*18+z,6.1),z,.42,.28,1.1,Math.floor(z/1.5)%2?0xf4f2df:0xe84e45);
   for(let tier=0;tier<5;tier++){
    let x=side*(10.8+tier*1.8),y=.6+tier*.9;
    box(x,y*.5,9,1.85,y,18,0x53606c);
    for(let z=.35;z<18;z+=.7){let c=[0x758598,0xd2b15c,0x8e4c43,0x455e72,0xbec7c7][Math.floor(r()*5)];box(x,y+.18,z,1.3,.30,.49,c)}
   }
   box(side*9.65,.8,9,.15,1.6,18,0xbac7d1);
   box(side*17.9,7.3,9,.28,14.6,.28,0x495767);
   box(side*17.9,14.7,9,2.1,.42,.72,0xe4eef2,1);
  }
  stadium.push(finish())
 }
 // Rural road meshes, contiguous with other districts.
 for(let j=0;j<6;j++){
  ground(0,9,42,18,0x6c974e,2.2);
  for(let side of [-1,1]){
   for(let z=1;z<18;z+=4){
    box(side*6.6,.36,z,.16,.72,.16,0xe5e5d2);box(side*6.6,.59,z,.18,.19,.18,0xca4a37);
    const x=side*(10+r()*5);box(x,1.3,z,.24,2.6,.24,0x6d4d32);egg(x,3.1,z,1.4,1.75,1.4,0x407344,0,10);
    box(side*18,.43,z,.12,.86,.12,0xa29267);
   }
   box(side*18,.68,9,.12,.12,18,0xa29267);
   if((j+(side>0?1:0))%3===0){box(side*15,1.35,9,5,2.7,5,0xe0c7a0);box(side*15,2.88,9,5.65,.36,5.7,0x9d4934);box(side*15,3.2,9,3.2,.35,5.2,0xa65c3b);box(side*12.45,1.35,8,.12,1,1,0x5e8295)}
  }
  country.push(finish());
 }
 // Profiled motorcycle body and tyre sidewalls.
 const bikes=[],steel=0x475169,carbon=0x202438;
 for(const paint of paints){
 for(let z of [-.53,.88]){
  let p=[0,.352,z];
  for(let s of [-1,1]){
   const axle=x=>add(p,[s*x,0,0]);
   tube(p,axle(.108),.352,.34,black,30);tube(axle(.108),axle(.145),.34,.267,0x282738,30);
   tube(axle(.145),axle(.147),.267,.246,paint,28);tube(axle(.147),axle(.152),.247,.12,steel,28);
   tube(axle(.15),axle(.166),.127,.014,chrome,14);
   tube([s*.155,.35,z],[s*.15,.73,z<0?.14:.64],.048,.061,steel);
   for(let i=0;i<24;i++){let a=T*i/24;tube(add(p,[0,.352*cos(a),.352*sin(a)]),add(p,[s*.1,.345*cos(a+.1),.345*sin(a+.1)]),.008,.006,0x393949,4,3)}
  }
 }
 egg(0,.62,.14,.32,.365,.66,carbon);egg(0,.83,.52,.35,.33,.45,paint);
 egg(0,.87,-.04,.27,.115,.51,black);egg(0,.951,-.45,.299,.112,.36,paint);
 for(let s of [-1,1]){
  tube([s*.23,.84,-.32],[s*.31,.74,.58],.086,.135,paint);
  tube([s*.18,.976,-.7],[s*.19,.87,-.22],.065,.107,paint);
  tube([0,.942,-.824],[s*.243,1.008,-.66],.041,.036,0xff1335,1+7,1);
  tube([0,.947,-.83],[s*.18,.995,-.72],.013,.015,0xffc194,8,1);
  tube([s*.24,.75,-.5],[s*.355,.76,-.53],.027,.031,steel);
  egg(s*.36,.766,-.54,.04,.025,.034,0xff9b30,1);
  let ex=[s*.258,.52,-.66];tube(ex,[s*.26,.377,.08],.087,.056,chrome);
  tube(ex,add(ex,[0,.005,-.028]),.094,.083,steel);
  tube(add(ex,[0,.005,-.028]),add(ex,[0,.005,-.032]),.072,0,black);
  tube([s*.14,1.06,.53],[s*.53,1.13,.51],.031,.032,steel);
  tube([s*.42,1.13,.56],[s*.566,1.29,.58],.014,.015,steel);
  egg(s*.58,1.302,.58,.092,.052,.041,carbon);
  egg(s*.58,1.302,.548,.076,.04,.016,0x94c4de)
 }
 box(0,.853,-.837,.31,.056,.061,0xff172c,1);box(0,.865,-.874,.208,.017,.015,0xffd0bd,1);
 box(0,.786,-.81,.25,.124,.025,0xcad8ff);box(0,.785,-.828,.158,.04,.01,dark);
 // Rider's boots, bent knees, leather, shoulder armour, elbows and gloved hands.
 egg(0,1.025,-.035,.254,.191,.221,carbon);
 for(let s of [-1,1]){
  const foot=[s*.327,.415,-.14],knee=[s*.39,.737,.266],hip=[s*.134,1.02,-.088];
  tube(foot,knee,.083,.122,black);tube(knee,hip,.134,.168,carbon);
  egg(...knee,.122,.122,.119,paint);egg(...foot,.098,.085,.174,black);
  tube([s*.405,.426,-.19],[s*.421,.595,-.021],.03,.047,white);
  tube([s*.27,1.005,-.11],[s*.415,.78,.158],.032,.028,paint)
 }
 tube([0,1.024,-.017],[0,1.423,.315],.213,.328,carbon,20,0,.68);
 egg(0,1.33,.226,.316,.234,.219,carbon);
 for(let s of [-1,1]){
  let shoulder=[s*.285,1.402,.29],elbow=[s*.44,1.146,.134],glove=[s*.457,1.132,.554];
  tube(shoulder,elbow,.117,.087,paint);
  egg(...shoulder,.122,.116,.137,paint);egg(...elbow,.089,.101,.114,carbon);
  tube(elbow,glove,.087,.066,white);egg(...glove,.087,.069,.113,black);
  tube([s*.099,1.48,.14],[s*.319,1.43,.165],.052,.053,white);
  tube([0,1.27,-.013],[s*.272,1.399,.081],.037,.04,paint);
  tube([0,1.198,-.059],[s*.222,1.311,.033],.016,.024,white);
  tube([s*.202,1.035,-.13],[s*.237,1.24,.02],.034,.027,paint)
 }
 egg(0,1.584,.412,.197,.209,.221,black,0,24);
 egg(0,1.629,.401,.204,.182,.222,paint,0,24);
 egg(0,1.587,.406,.211,.095,.233,0x192944,0,26);
 egg(0,1.697,.417,.167,.12,.195,paint);
 for(let s of [-1,1]){
  tube([0,1.659,.196],[s*.161,1.693,.275],.019,.022,white);
  tube([0,1.53,.202],[s*.131,1.555,.239],.014,.016,teal,7,1)
 }
 // Sculpted nose, smoked windscreen, LED lights and side fairings.
 egg(0,.936,.838,.308,.214,.267,paint);
 egg(0,1.117,.777,.241,.16,.141,0x283d54);
 for(let k of [-1,1]){
  tube([k*.048,.95,1.104],[k*.251,1.01,.985],.022,.041,white,9,1);
  tube([k*.30,.67,.29],[k*.264,.881,.85],.107,.126,paint,10);
  if(paint===paints[1]){
   tube([k*.27,.814,.46],[k*.456,.801,.24],.073,.029,black);
   tube([k*.32,.958,-.42],[k*.382,1.061,-.731],.06,.011,white)
  }
  if(paint===paints[2]){
   box(k*.291,.671,-.24,.164,.261,.44,carbon);
   box(k*.291,.741,-.24,.18,.045,.45,paint);
   tube([k*.215,.465,-.39],[k*.315,.63,-.81],.068,.081,steel)
  }
 }
 bikes.push(finish())
 }
 // Interchangeable, jointed street guardians. Models face local +X.
 const armor=0xf1f5ff,alloy=0x424f71,navy=0x17203d,joint=0x0c1426,
       ice=0x2ffaff,ember=0xff531c,shell=0x69388f,scale=0x39275a,hot=0xff3679,bone=0xffcd9f;
 const rod=(a,b,r,col,m=0)=>tube(a,b,r,r,col,8,m);
 const spike=(a,b,r,col,m=0)=>tube(a,b,r,.009,col,7,m);
 const disc=(x,y,z,r,c,m=0)=>tube([x,y,z],[x,y,z+.02],r,.001,c,12,m);
 const mech={},beast={};
 for(let k of [-1,1]){
  let z=k*.49,x=k*.44;
  box(x+.14,.21,z,1.14,.36,.66,navy);
  box(x+.21,.36,z,.96,.23,.69,armor);
  box(x+.58,.37,z,.26,.18,.73,ember);
  box(x,.75,z,.54,.74,.57,alloy);
  box(x+.16,.81,z,.44,.72,.62,armor);
  box(x+.4,.86,z,.06,.42,.32,ember);
  tube([x,1.22,z-.38],[x,1.22,z+.38],.29,.29,navy,10);
  disc(x,1.22,z-.39,.186,ice,1);
  tube([x,1.23,z],[0,2.05,k*.36],.255,.347,armor,8);
  box(x*.51,1.7,z,.53,.25,.68,alloy);
 }
 box(0,1.96,0,.93,.54,1.39,navy);
 for(let i=0;i<3;i++)box(0,2.16+i*.16,0,.91+i*.08,.12,1.1+i*.06,i===1?ember:alloy);
 mech.base=finish();
 box(-.62,2.97,0,.52,1.34,1.48,navy);
 for(let k of [-1,1]){
  box(-.78,3.27,k*.64,.39,1.03,.49,alloy);
  box(-.78,2.71,k*.64,.34,.2,.41,ice,1);
  tube([-.7,3.45,k*.64],[-1.4,4.35,k*.86],.25,.045,armor,4);
  box(.18,3.06,k*.46,1.22,.9,.98,armor);
  box(.38,3.23,k*.66,1,.39,.55,ember);
  box(.4,2.9,k*.8,.23,.1,.46,ice,1)
 }
 box(.43,2.86,0,.89,.72,.87,navy);
 box(.89,2.99,0,.08,.32,.63,ice,1);
 box(.11,3.57,0,.55,.54,.64,navy);
 box(.19,3.99,0,.87,.77,.85,armor);
 box(.38,3.96,0,.76,.32,.89,navy);
 box(.48,4.012,0,.59,.127,.91,ice,1);
 box(.64,3.77,0,.34,.29,.55,alloy);
 for(let k of [-1,1]){
  box(.02,4,k*.47,.33,.56,.14,ember);
  spike([.09,4.17,k*.45],[.6,4.77,k*.84],.132,0xffbd39,1)
 }
 mech.body=finish();
 tube([0,0,0],[.89,0,0],.33,.25,alloy,10);
 box(.14,.08,0,.86,.85,.92,armor);
 box(.08,.37,0,.96,.28,.97,ember);
 box(.22,.09,-.48,.47,.079,.056,ice,1);
 tube([.92,0,-.34],[.92,0,.34],.252,.252,navy,12);
 disc(.92,0,-.36,.156,ice,1);
 mech.upper=finish();
 box(.43,0,0,.81,.55,.61,armor);
 box(.4,0,0,.24,.6,.67,ember);
 box(.8,0,0,.15,.61,.65,navy);
 box(.83,0,0,.08,.625,.665,ice,1);
 box(1.033,0,0,.387,.51,.52,alloy);
 for(let i=0;i<4;i++)box(1.22,i*.136-.207,0,.16,.112,.47,navy);
 mech.fist=finish();
 // Basalt hide, plated tail and a crown of luminous spines.
 for(let k of [-1,1]){
  let x=k*.33,z=k*.51;
  egg(x,.26,z,.63,.24,.425,scale,0,9);
  for(let j=-1;j<=1;j++)spike([x+.33,.226,z+j*.247],[x+.875,.066,z+j*.265],.128,bone);
  tube([x-.13,.24,z],[x+.126,1.02,z],.305,.395,scale,8);
  tube([x+.126,1.02,z],[-.27,1.78,z*.74],.392,.566,shell,9);
  egg(x+.083,1.02,z,.43,.406,.406,shell,0,9);
  spike([x,1.21,z],[x-.54,1.5,z*1.52],.19,hot,1)
 }
 for(let i=0;i<7;i++){
  let p=j=>[-.38-j*.19,1.75-j*.17,.039*j*j];
  tube(p(i),p(i+1),.485-.065*i,.42-.065*i,scale,9);
  spike(p(i),add(p(i),[-.43,.77-.06*i,0]),.181-.019*i,hot,1)
 }
 beast.base=finish();
 tube([-.34,1.4,0],[0,2.98,0],.7,.994,scale,10);
 egg(0,2.58,0,.845,.94,1.005,shell,0,11);
 for(let j=0;j<4;j++)tube([.305+j*.09,1.74+.3*j,0],[.44+j*.105,2+.3*j,0],.374,.409,0xbe7373,8);
 for(let j=0;j<5;j++){
  let a=[-.77,1.87+j*.364,0],b=add(a,[-.834,.66+j*.087,0]);
  spike(a,b,.325,shell);spike(add(a,[-.32,.35,0]),b,.174,hot,1)
 }
 egg(.076,3.48,0,.746,.768,.744,scale,0,11);
 egg(.399,3.86,0,.81,.61,.684,shell,0,10);
 tube([.55,3.825,0],[1.54,3.77,0],.54,.291,scale,7);
 for(let k of [-1,1]){
  let p=[.22,4.055,k*.42];
  spike(p,[-.55,4.91,k*.87],.252,bone);
  spike([.1,3.72,k*.48],[-.59,4.02,k*1.12],.29,shell);
  rod([.49,3.946,k*.632],[1,3.888,k*.513],.098,0xff3910,1);
  rod([.62,3.935,k*.7],[.905,3.9,k*.601],.058,0xffec5a,1);
  spike([.54,4.125,k*.58],[1.16,3.96,k*.62],.175,shell);
  for(let i=0;i<5;i++)spike([.7+i*.177,3.52,k*(.331-.023*i)],[.74+i*.177,3.385-(i===3?.142:0),k*(.33-.023*i)],.075,bone)
 }
 beast.body=finish();
 egg(.545,0,0,.66,.166,.323,scale,0,8);
 for(let i=0;i<5;i++)spike([.4+i*.158,.05,-.192],[.42+i*.158,.24,-.216],.063,bone);
 beast.jaw=finish();
 tube([0,0,0],[.93,0,0],.371,.255,shell,9);
 egg(.041,.03,0,.515,.47,.463,shell,0,9);
 for(let j=0;j<3;j++)spike([.07+j*.134,.24,0],[-.38+j*.197,.83,-.12],.134,hot,1);
 beast.upper=finish();
 tube([0,0,0],[.91,0,0],.27,.205,scale,8);
 egg(.85,0,0,.32,.32,.323,shell,0,8);
 for(let i=-1;i<=1;i++)spike([.972,.091+i*.21,i*.12],[1.442,-.055+i*.209,i*.164],.118,bone);
 beast.fist=finish();
 // Gold route markers, placed in the open lane.
 for(let j=0;j<32;j++){
  let a=i=>[1.264*cos(T*i/32),1.327+1.264*sin(T*i/32),0];
  rod(a(j),a(j+1),.047,j%4?0xffad15:0xffef8a,1)
 }
 for(let k of [-1,1])rod([k*.34,1.22,0],[0,1.502,0],.068,0xffc831,1);
 const token=finish();
 for(let i=0;i<3;i++)for(let k of [-1,1]){
  let z=-3.2*i;
  quad([k*.882,.045,z-.91],[0,.045,z],[0,.045,z+.4],[k*.882,.045,z-.51],0x49ffe8,1)
 }
 const arrows=finish();
 for(let k of [-1,1])for(let i=-2;i<=2;i++)box(k*1.57,.034,i,.11,.032,.68,0xff3f24,1);
 ground(0,0,2.36,2.42,0x21182d,0);
 const warning=finish();
 for(let s of [-1,1]){
  box(s*5.74,3,0,.32,6,.42,dark);box(s*5.74,2.95,-.23,.136,5.9,.064,teal,1);
  for(let i=0;i<3;i++)box(s*5.74,1+i*.5,-.278,.34,.164,.1,white,1)
 }
 box(0,5.95,0,12.1,.42,.57,dark);box(0,5.83,-.314,12.11,.121,.02,teal,1);
 for(let i=0;i<24;i++)box(i*.5-5.75,6.18,0,.48,.32,.6,i%2?white:black);
 return {street,stadium,country,bikes,mech,beast,arrows,warning,token,gate:finish()}
}
// A rapid extension followed by a drawn-out recovery, with alternating hits.
function battle(c,t){
 let f=(t*(.39+.036*(c.id%4))+c.id*.31+.07)%1;
 let punch=(phase)=>{let u=(f-phase+1)%1;return u<.118?Math.sin(u*13.31)**3:u<.4?.5+.5*cos(PI*(u-.118)/.282):0};
 let left=punch(0),right=punch(.5);
 return {left,right,impact:(f+.382)%.5,breath:sin(f*2*PI)}
}
function guard(mesh,c,atLane,dir,robot,attack,hurt,bob,z){
 let parts=robot?mesh.mech:mesh.beast,x=atLane*lane;
 // The torso recoils while both feet stay planted on the asphalt.
 let bounce=.066*bob+.119*attack-.168*hurt,shift=.16*attack-.26*hurt;
 let draw=(part,dx,dy,dz,angle=0)=>part(x+dir*dx,dy,z+dz,-angle,false,dir);
 draw(parts.base,0,0,0);
 draw(parts.body,shift,bounce,0);
 if(!robot)draw(parts.jaw,.422+shift,3.325+bounce,0,-.12-.28*attack-.086*bob);
 for(let k of [1,-1]){
  let strike=k===-1?attack:.025,flex=robot?1.31:1.17;
  let shoulder=-flex+strike*(flex-.22)-hurt*.147+.08*bob;
  let fore=(robot?1.07:.62)*(1-strike)+.11+hurt*.33;
  let sx=.155+shift,sy=(robot?3.12:2.767)+bounce;
  draw(parts.upper,sx,sy,k*.86,shoulder);
  draw(parts.fist,sx+.92*cos(shoulder),sy+.92*sin(shoulder),k*.86,fore)
 }
}
function encounter(mesh,c,s){
 let z=c.z-s.d,{left,right,breath}=battle(c,s.time),pair=c.lanes.length===2;
 c.lanes.forEach((n,i)=>{
  let dir=pair?(i?-1:1):-n;
  let robot=pair?!!((i+c.id)%2):c.id%2===1;
  mesh.warning(n*lane,0,z);
  guard(mesh,c,n,dir,robot,i?right:left,pair?(i?left:right):0,breath*(i?-1:1),z)
 });
 mesh.arrows(c.free*lane,0,z+3)
}
function engine(canvas){
 const gl=canvas.getContext('webgl',{alpha:true,antialias:true,premultipliedAlpha:true,powerPreference:'low-power'});
 if(!gl)return null;
 const prog=gl.createProgram();
 function shader(type,str){
  let s=gl.createShader(type);gl.shaderSource(s,str);gl.compileShader(s);
  if(!gl.getShaderParameter(s,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(s));gl.attachShader(prog,s)
 }
 shader(gl.VERTEX_SHADER,`
 attribute vec3 point,ink,st;
 uniform vec4 lens,road,place,axis,ends,dirs;
 uniform vec3 camPos;
 uniform float flipX;
 varying vec3 c,tex,loc;
 void main(){
  vec3 p=point;
  if(st.z>2.5&&st.z<3.5){
   float z0=p.z<.18?-.53:.88;
   float rot=road.x/.352;
   p.yz=vec2(.352,z0)+mat2(cos(rot),sin(rot),-sin(rot),cos(rot))*(p.yz-vec2(.352,z0));
  }
  float a=place.w;
  p.xy=mat2(cos(a),-sin(a),sin(a),cos(a))*p.xy;
  p.x*=flipX;p+=place.xyz;loc=p;c=ink;tex=st;
  // Hermite interpolation bends the city along the circuit. Rigid bodies use a linear frame.
  float u=point.z/18.;
  vec2 step0=dirs.xy*18.,step1=dirs.zw*18.;
  vec2 b=3.*(ends.zw-ends.xy)-2.*step0-step1;
  vec2 e=2.*(ends.xy-ends.zw)+step0+step1;
  vec2 tangent=normalize(step0+u*(2.*b+3.*e*u));
  p.xz=ends.xy+u*(step0+u*(b+u*e))+p.x*vec2(tangent.y,-tangent.x);
  p-=camPos;
  float lateral=p.x*axis.y-p.z*axis.x;
  float front=dot(p.xz,axis.xy);
  float z=axis.w*front-axis.z*p.y;
  float y=axis.z*front+axis.w*p.y;
  gl_Position=vec4(lateral*lens.x,y*lens.y+lens.z*z,1.001*z-.21,z);
 }`);
 shader(gl.FRAGMENT_SHADER,`
 precision highp float;
 uniform sampler2D mural;
 uniform vec4 road;
 uniform float day;
 varying vec3 c,tex,loc;
 float band(float v,float w){return 1.-smoothstep(w,w+.019+max(loc.z,0.)*.002,abs(v));}
 float noise(vec2 v){vec3 p=fract(vec3(v.xyx)*.1031);p+=dot(p,p.yzx+33.33);return fract((p.x+p.y)*p.z);}
 float valueNoise(vec2 p){
  vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
  return mix(mix(noise(i),noise(i+vec2(1.,0.)),f.x),mix(noise(i+vec2(0.,1.)),noise(i+vec2(1.,1.)),f.x),f.y);
 }
 vec3 soil(vec2 p,float daylight,float distanceToEye){
  float broad=valueNoise(p*vec2(.47,.22));
  float patches=valueNoise(p*vec2(2.1,1.25));
  float clods=valueNoise(p*vec2(9.,6.));
  float grit=noise(floor(p*vec2(74.,67.)));
  float wobble=.12*sin(p.y*.47)+.07*sin(p.y*1.21)+.07*(patches-.5);
  float track=p.x+wobble;
  float groove=0.;
  for(int i=-2;i<=2;i++){
   float t=track-float(i)*2.28;
   float a=(t-.32)*8.8,b=(t+.32)*8.8;
   groove=max(groove,exp(-a*a));
   groove=max(groove,exp(-b*b));
  }
  float prints=groove*(.45+.55*step(.48,fract(p.y*5.8+abs(fract(track*1.7)-.5)*.88)));
  float pebbles=smoothstep(.82,.97,clods)*(.45+.55*grit);
  float fine=1.-smoothstep(13.,65.,distanceToEye);
  float ridge=(valueNoise(p*vec2(9.,6.)+vec2(.36,.48))-clods);
  vec3 dry=mix(vec3(.32,.195,.105),vec3(.67,.49,.29),broad*.78+patches*.22);
  vec3 col=dry*(.84+.22*patches+.16*clods+.16*ridge*fine-.29*groove-.10*prints);
  col+=vec3(.115,.088,.053)*pebbles*fine+(grit-.5)*.12*fine;
  col*=mix(.56,1.17,daylight);
  return mix(col,vec3(.28,.265,.235),smoothstep(7.,9.8,abs(p.x)));
 }

 void main(){
  float z=loc.z+road.x,x=loc.x,u=abs(x),dist=abs(loc.z),light=0.5+0.5*cos(z*.34906-2.44);
  vec3 fog=mix(vec3(.11,.148,.29),vec3(.701,.855,1.),day);
  vec3 col;
  if(tex.z>9.){
   float i=floor(tex.z+.1)-10.;
   vec2 uv=(vec2(mod(i,4.),floor(i/4.))+.008+tex.xy*.984)/4.;
   col=texture2D(mural,uv).rgb*c;
   if(i<8.)col*=mix(.65+.32*light,mix(1.19,.88,step(0.,loc.x)),day);
   else col*=1.36-.44*day;
  }else if(tex.z>2.5){col=c*.76;}else if(tex.z>1.5){
   float grain=noise(floor(vec2(x*18.,z*66.)));
   float k=abs(x+.056*(grain-.5));
   float side=step(0.,x);
   float beam=pow(max(0.,light),3.)*exp(-.65*abs(4.72-k));
   float line=max(band(u-5.43,.05),band(u-1.725,.065)*step(3.25,mod(z,6.)));
   float wet=pow(max(0.,sin(z*.36+grain*.75+x*.56)),2.)*(.19+.78*grain);
   vec3 hue=mix(vec3(.23,.56,1.),vec3(1.,.135,.37),.5+.5*sin(z*.161+side*3.3));
   vec3 night=vec3(.056,.075,.132)+vec3(.21,.264,.335)*beam+wet*hue*smoothstep(.2,5.6,k)*.71;
   night+=vec3(.11,.133,.156)*(1.-smoothstep(1.,7.,abs(loc.z-5.)))*exp(-abs(x-road.z)*.68);
   night+=mix(vec3(.13,.8,1.),vec3(.83,.24,.59),side)*band(k-5.72,.08)*(.25+grain);
   vec3 sun=vec3(.371,.403,.451)*(.96+.09*cos(z*.14)+.04*side-.19*step(k+x*1.6,cos(z*.17)*3.));
   col=mix(night,sun,day)+grain*.046+line*vec3(.49,.54,.57);
   if(u>5.85)col*=.74;
   if(u<5.45 && abs(mod(z+432.,864.)-432.)<.8)
    col=mix(vec3(.055,.071,.10),vec3(.96),mod(floor(x*2.5)+floor(z*2.5),2.));
   float dx=x-road.z;
   col*=1.-.83*exp(-dx*dx*1.9-loc.z*loc.z*.65);
   col+=vec3(.72,.026,.062)*exp(-abs(dx)*4.-abs(loc.z+1.37)*1.16)*(.4+grain)*(1.-day*.8);
   if(tex.z>2.05&&tex.z<2.15){
 col=soil(vec2(x,z),day,dist);
 float slope=sin(mod(z,36.)*6.283185/36.);
 col*=.94+.13*slope;
 col*=1.-.46*exp(-dx*dx*2.-loc.z*loc.z*.75);
 }
 if(tex.z>2.15&&tex.z<2.25)col=mix(col,vec3(.24,.43,.17)*(.75+.32*day+grain*.2),smoothstep(5.6,7.2,u));
   }else if(tex.z>.5){
   col=c*(1.52-.56*day);
  }else{
   col=c*mix(vec3(.53,.63,.84)+vec3(.18,.14,.125)*light,vec3(1.05,1.,.97),day);
   if(abs(loc.z)<1.25&&abs(loc.x-road.z)<1.2)col=c*mix(vec3(1.11,1.,1.16),vec3(1.02,1.,.94),day);
  }
  float fade=1.-exp(-dist*dist*.00015);
  gl_FragColor=vec4(mix(col,fog,fade),1.);
 }`);
 gl.linkProgram(prog);if(!gl.getProgramParameter(prog,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(prog));
 gl.useProgram(prog);gl.enable(gl.DEPTH_TEST);
 const [lens,road,place,day,axis,camPos,ends,dirs]=['lens','road','place','day','axis','camPos','ends','dirs'].map(k=>gl.getUniformLocation(prog,k));
 const fields=['point','ink','st'].map(k=>gl.getAttribLocation(prog,k));
 const texture=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,texture);let dayCache=-1;
 gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);
 let state;
 const flipX=gl.getUniformLocation(prog,'flipX');
 const buffers=[],mesh=meshes(a=>{
  let v=gl.createBuffer();buffers.push(v);gl.bindBuffer(gl.ARRAY_BUFFER,v);gl.bufferData(gl.ARRAY_BUFFER,a,gl.STATIC_DRAW);
  const n=a.length/9;
  return (x,y,z,tilt=0,bend=false,dir=1)=>{
   gl.uniform1f(flipX,dir);
   let base=roadPos(state,0,z),a=heading(state.d+z)-heading(state.d),b=bend?heading(state.d+z+18)-heading(state.d):a;
   let end=bend?roadPos(state,0,z+18):[base[0]+18*sin(a),base[1]+18*cos(a)];
   gl.uniform4f(ends,...base,...end);gl.uniform4f(dirs,sin(a),cos(a),sin(b),cos(b));
   gl.uniform4f(place,x,y+(!bend?terrain(state,state.d+z,x):0),z,tilt);gl.bindBuffer(gl.ARRAY_BUFFER,v);
   fields.forEach((f,i)=>{gl.enableVertexAttribArray(f);gl.vertexAttribPointer(f,3,gl.FLOAT,false,36,i*12)});
   gl.drawArrays(gl.TRIANGLES,0,n)
  }
 });
 return {
  draw(s){
   if(dayCache!==s.day){
    gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,atlas(s.day));
    gl.generateMipmap(gl.TEXTURE_2D);dayCache=s.day
   }
   gl.viewport(0,0,canvas.width,canvas.height);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
   state=s;
   gl.uniform4f(lens,2*s.f/s.w,2*s.f/s.h,1-2*s.center/s.h,0);gl.uniform4f(road,wrap(s.d),s.camX,s.x,0);gl.uniform1f(day,+s.day);
   gl.uniform4f(axis,...s.axes);gl.uniform3f(camPos,...s.cam);
   let index=Math.floor(s.d/18),back=s.axes[1]<0;
   for(let j=index-(back?10:4);j<=index+(back?4:10);j++){const kind=district(s,j*18+.1),set=kind==='dirt'?mesh.stadium:kind==='country'?mesh.country:mesh.street;set[(j%set.length+set.length)%set.length](0,0,j*18-s.d,0,true)}
   for(let z=s.next-s.d;z<120;z+=s.span)mesh.gate(0,0,z);
   for(let z=s.next-s.d-s.span;z>-120;z-=s.span)mesh.gate(0,0,z);
   for(let c of s.duels)if(abs(c.z-s.d)<102&&(c.z>=s.d-6||s.axes[1]<.37)&&!(c.hit&&c.z<s.d+2.2))encounter(mesh,c,s);
   for(let o of s.orbs)if(abs(o.z-s.d)<95)mesh.token(o.x,.084*sin(o.z+s.time*3),o.z-s.d);
   for(let v of s.rivals){
    let z=relative(v.d-s.d);
    if(abs(z)<108&&hypot(v.x-s.cam[0],z-s.cam[2])>1.18)mesh.bikes[v.paint](v.x,.014*sin(v.d*1.32)+abs(v.lean)*.035+airtime(s,v.d,v.speed),z,v.lean)
   }
   mesh.bikes[s.paint](s.x,.014*sin(s.d*1.32)+abs(s.lean)*.035+airtime(s,s.d,s.speed),0,s.lean)
  },
  dispose(){buffers.forEach(b=>gl.deleteBuffer(b));gl.deleteTexture(texture);gl.getAttachedShaders(prog).forEach(p=>gl.deleteShader(p));gl.deleteProgram(prog);gl.getExtension('WEBGL_lose_context')?.loseContext()}
 }
}
function sky(canvas,s,ratio){
 const {w,h,day,horizon}=s;
 canvas.width=Math.round(w*ratio);canvas.height=Math.round(h*ratio);
 const g=canvas.getContext('2d'),r=seeded(8);
 g.scale(ratio,ratio);let gradient=g.createLinearGradient(0,0,0,horizon);
 gradient.addColorStop(0,day?'#2179c0':'#040821');gradient.addColorStop(.76,day?'#a9dbff':'#443877');gradient.addColorStop(1,day?'#bdd9ef':'#20274c');
 g.fillStyle=gradient;g.fillRect(0,0,w,h);
 if(!day)for(let j=0;j<100;j++){g.fillStyle='rgba(190,217,255,'+r()+')';g.fillRect(r()*w,r()*horizon,1,1)}
 const x=w*.559,y=h*.225;flare(g,x,y,h*.15,day?'#fff5d9':'#a2c8ff',.62);
 g.fillStyle=day?'#fffdf5':'#e6f7ff';g.beginPath();g.arc(x,y,h*.039,0,T);g.fill();
 for(let i=0;i<54;i++){
  let w1=5+r()*w*.065,x1=r()*w,h1=r()*horizon*.35;
  g.fillStyle=day?'#769aba':'#24264a';g.fillRect(x1,horizon-h1,w1,h1+1);
  if(!day){g.fillStyle='#fbb588';g.fillRect(x1,horizon-h1,2,2)}
 }
}
function flare(g,x,y,r,c,a){
 let f=g.createRadialGradient(x,y,0,x,y,r);f.addColorStop(0,c);f.addColorStop(.32,c+'66');f.addColorStop(1,c+'00');g.globalAlpha=a;g.fillStyle=f;g.fillRect(x-r,y-r,2*r,2*r);g.globalAlpha=1
}
function project(s,x,y,z){
 y+=terrain(s,s.d+z,x);
 if(!s.gl){
  let f=s.f/max(.17,z+(s.distance||8.4));
  return [s.w*.5+(x+curve(wrap(s.d),z)-s.camX)*f,s.horizon+(eye+terrain(s,s.d,s.x)+airtime(s,s.d,s.speed)*.58-y)*f,f]
 }
 let [px,pz]=roadPos(s,x,z),[a,b,u,v]=s.axes;
 px-=s.cam[0];pz-=s.cam[2];y-=s.cam[1];
 let depth=px*a+pz*b,k=s.f/(depth*v-y*u);
 if(!Number.isFinite(k)||k<=0||k>s.f*2.5)return [-100,-100,0];
 return [s.w*.5+(px*b-pz*a)*k,s.center-(depth*u+y*v)*k,k]
}
// Lightweight perspective view on devices with WebGL disabled.
// Bounded deterministic dust trails; no particle allocation outside dirt.
 function drawDust(g,s){
  if(s.axes[1]<.1)return;
  for(const rider of [...s.rivals,s]){
   if(rider.speed<2||district(s,rider.d)!=='dirt'||airtime(s,rider.d,rider.speed)>.35)continue;
   const dz=relative(rider.d-s.d);
   if(Math.abs(dz)>48)continue;
   const strength=clamp(rider.speed/20,0,1);
   for(let i=0;i<7;i++){
    const u=((s.time*.75+i/7)%1),trail=.7+u*(1.8+strength*2.5);
    const z=dz-trail;
    if(district(s,s.d+z)!=='dirt')continue;
    const x=rider.x+sin(i*7.83+Math.floor(s.time*.75+i/7)*3.12)*(.12+u*.48);
    let [px,py,k]=project(s,x,.12+u*.36,z);
    const radius=k*(.12+u*.48);
    if(k<=0||radius<.6||radius>80||px<-radius||px>s.w+radius||py<-radius||py>s.h+radius)continue;
    g.globalAlpha=(1-u)*strength*(s.day?.19:.10);
    const grad=g.createRadialGradient(px,py,0,px,py,radius);
    grad.addColorStop(0,'#c3a482');grad.addColorStop(.45,'#9a795c88');grad.addColorStop(1,'#98785600');
    g.fillStyle=grad;g.fillRect(px-radius,py-radius,2*radius,2*radius);
   }
  }
  g.globalAlpha=1;
 }

 function fallback(g,s){
 let {w,h,horizon,day}=s;
 function poly(c,...p){g.fillStyle=c;g.beginPath();for(let v of p)g.lineTo(...v);g.closePath();g.fill()}
 const pt=(x,y,d)=>project(s,x,y,d-s.d);
 for(let i=Math.floor(s.d/3)+29;i>=Math.floor(s.d/3)-1;i--){
  let d=i*3;
  const kind=district(s,d+.1);poly(kind==='dirt'?(i%2?'#91623e':'#815435'):day?'#525e71':'#1a1b35',pt(-11,0,d),pt(11,0,d),pt(11,0,d+3.1),pt(-11,0,d+3.1));
  for(let side of [-1,1]){
   let x=8*side,top=8+abs(Math.floor(i/4)%6)*2;
   if(kind==='country'){poly('#567d39',pt(side*6,0,d),pt(side*20,0,d),pt(side*20,0,d+3.1),pt(side*6,0,d+3.1));if(i%3===0){let [tx,ty,k]=pt(side*10,0,d);if(k>0){g.fillStyle='#795b3c';g.fillRect(tx-k*.12,ty-k*2.4,k*.24,k*2.4);g.fillStyle='#397245';g.beginPath();g.arc(tx,ty-k*2.8,k*1.15,0,T);g.fill()}}continue}poly(kind==='dirt'?'#64717a':day?'#516f8a':'#10122c',pt(x,0,d),pt(x,top,d),pt(x,top,d+3.1),pt(x,0,d+3.1));
   for(let a=1;a<top-1;a+=2)poly(day?'#a5cbe6':a===1&&i%3?'#e75898':i%3?'#407fa5':'#dcb277',pt(x,a,d+.3),pt(x,a+1,d+.3),pt(x,a+1,d+2.8),pt(x,a,d+2.8));
   for(let line of i%2?[5.65,1.725]:[5.65])poly('#a7c9dc',pt(side*line,0,d),pt(side*(line+.1),0,d),pt(side*(line+.1),0,d+3),pt(side*line,0,d+3))
  }
 }
 for(let c of [...s.duels].reverse()){
  if(c.hit||c.z<s.d-1)continue;
  let {left,right}=battle(c,s.time);
  c.lanes.forEach((l,i)=>{
   let [x,y,k]=pt(l*lane,0,c.z),dir=c.lanes.length===1?-l:i?-1:1;
   let robot=(i+c.id)%2,hit=i?right:left;
   g.save();g.translate(x,y);g.scale(dir*k,-k);
   g.fillStyle=robot?'#8ed3fc':'#9946ad';
   g.fillRect(-.78,1.45,1.61,1.93);g.fillRect(-.52,3.46,1.21,.86);
   for(let a of [-1,1])g.fillRect(.54*a-.27,.05,.57,1.8);
   g.fillStyle=robot?'#fff':'#ff9e45';g.fillRect(.1,3.77,.57,.18);
   if(!robot)poly('#ff5479',[-.4,4.18],[-.81,4.98],[.14,4.12]);
   g.fillStyle=robot?'#ef6228':'#501d72';g.fillRect(.3,2.37,.8+hit,.59);
   g.restore()
  })
 }
 for(let o of s.orbs){let [x,y,k]=pt(o.x,1.32,o.z);if(k>0){g.strokeStyle='#ffd135';g.lineWidth=max(1,.1*k);g.beginPath();g.arc(x,y,1.26*k,0,T);g.stroke()}}
 for(let rider of [...s.rivals,s].sort((a,b)=>b.d-a.d)){
 let z=relative(rider.d-s.d);if(z< -2)continue;
 let [x,y,k]=project(s,rider.x,airtime(s,rider.d,rider.speed),z);
 g.save();g.translate(x,y);g.scale(k,k);g.rotate(rider.lean);
 const oval=(x,y,w,h,c)=>{g.fillStyle=c;g.beginPath();g.ellipse(x,y,w,h,0,0,T);g.fill()};
 oval(0,-.33,.17,.38,'#0b0d17');oval(0,-.78,.38,.38,dots[rider.paint]);oval(0,-1.24,.365,.36,'#14182f');
 for(let i of [-1,1]){oval(i*.36,-1.26,.091,.19,dots[rider.paint]);oval(i*.31,-.6,.102,.22,'#26304c')}
 oval(0,-1.62,.21,.21,dots[rider.paint]);oval(0,-1.62,.211,.075,'#18223c');oval(0,-.86,.231,.056,'#ffdebe');g.restore()
 }
}
const css=`
#ride{position:relative;background:#0c1529;color:#f3fbff;border:1px solid #425d79;border-radius:0 0 14px 14px;overflow:hidden;min-width:0;font:600 13px/1.36 system-ui,"Noto Sans Khmer",sans-serif;container-type:inline-size;isolation:isolate;user-select:none;-webkit-user-select:none;--cyan:#65eeff}
#ride button,#ride select,#ride a{font:inherit;text-decoration:none;cursor:pointer;border:1px solid #324963;min-height:36px;display:inline-flex;color:inherit;align-items:center;justify-content:center;background:#192941;min-width:0;padding:4px 7px;border-radius:9px;touch-action:manipulation;text-align:center}
#ride svg{width:18px;height:18px;stroke:currentColor;stroke-width:2;fill:none;stroke-linecap:round;stroke-linejoin:round}
#ride :is(a,button,select):focus-visible{outline:2px solid var(--cyan);outline-offset:-2px}
#ride .tools{display:flex;align-items:center;gap:5px;padding:6px;background:#0d182b}
#ride .race{padding-top:0}
#ride .race button{min-height:32px;width:31px;font-size:17px;padding:1px}
#ride .race [data-op=home]{font:700 11px monospace;width:43px}
#ride .tools.race [data-op=orbit]{font:bold 11px system-ui;width:34px;letter-spacing:-.5px} #ride .race [data-op=orbit][aria-pressed=true]{background:#175a66;border-color:#69faff;color:#9dfaff}
#ride .race select{min-height:32px;width:0;padding:1px;font-size:12px}
#ride .race [name=paint]{flex:1} #ride .race [name=count]{flex:1.12}
#ride .race button:disabled{opacity:.47;cursor:default}
#ride .scene[data-drag=view]{cursor:grab}
#ride .scene[data-drag=view]:active{cursor:grabbing}
#ride .badge{letter-spacing:0!important;font-size:11px!important;white-space:nowrap}
#ride .clock{position:absolute;left:10px;top:46px;font:bold 12px monospace;color:white;background:#081426aa;padding:3px 5px;border-radius:5px}
#ride .power{font:italic 800 14px system-ui;text-shadow:1px 1px 3px #001}
#ride .power b{white-space:nowrap}
#ride .topline .sign{max-width:52%}
#ride .guide span{overflow-wrap:anywhere}
#ride .results{font:600 12px/1.3 system-ui;color:#b1f8ff}
#ride .cover{gap:4px!important}
#ride .cover button{min-height:32px}
@container(max-width:355px){
 #ride .tools.race{gap:3px;padding:0 3px 4px}
 #ride .tools.race button{width:27px}
 #ride .tools.race [data-op=home]{width:36px}
 #ride .tools.race select{font-size:11px}
 #ride .topline{padding:6px!important}
 #ride .sign{gap:3px!important;padding:3px!important}
}

#ride .tools select{flex:1;padding:3px;width:60px;font-size:12px;color-scheme:dark}
#ride .tools button{width:36px;flex:none}
#ride .scene{position:relative;height:clamp(167px,min(76cqw,100svh - 444px),440px);overflow:hidden;touch-action:none;outline:0;isolation:isolate}
#ride canvas{width:100%;height:100%;position:absolute;inset:0;pointer-events:none}
#ride .hud{position:absolute;inset:0;background:linear-gradient(#00071999,transparent 23%,transparent 71%,#040919a8);pointer-events:none;color:#fff;text-shadow:0 1px 4px #000}
#ride .topline{display:flex;justify-content:space-between;align-items:center;padding:8px 10px;font:bold 12px/1.2 system-ui;gap:5px}
#ride .badge{font:bold 11px/1.6 ui-monospace,monospace;letter-spacing:.07em;color:#fff;background:#0c172bea;border-left:3px solid #ff436b;padding:2px 6px;border-radius:3px}
#ride .meter{position:absolute;left:12px;bottom:10px;display:flex;align-items:baseline;gap:4px;font-size:9px;font-style:italic}
#ride .meter b{font:italic 900 30px/1 system-ui;letter-spacing:-1px}
#ride .power{display:flex;gap:4px;align-items:center;color:#8af6ff}
#ride .progress{position:absolute;inset:auto 0 0;background:#31435b;height:3px}
#ride .progress i{display:block;height:100%;width:100%;background:#5efbff;box-shadow:0 0 6px cyan;transform-origin:left}
#ride .score{position:absolute;right:10px;bottom:10px;font:italic 800 17px/1.2 system-ui;text-align:right}
#ride .score small{display:block;letter-spacing:.12em;font-size:10px;color:#ffdf83}
#ride .prompt{position:absolute;top:24%;left:50%;transform:translateX(-50%);background:#081629d9;padding:6px 12px;border-radius:15px;white-space:nowrap;max-width:98%;overflow:hidden;text-overflow:ellipsis}
#ride .sign{display:flex;align-items:center;padding:4px 5px 4px 9px;gap:6px;border-radius:7px;color:white;border:1px solid #adfff4;background:#09605ce8;pointer-events:auto;max-width:59%;font-size:12px;min-height:34px;line-height:1.2}
#ride .sign span{overflow:hidden;white-space:nowrap;text-overflow:ellipsis}#ride .sign i{font:600 11px ui-monospace,monospace;color:#bdffea;white-space:nowrap}
#ride .ctrl{display:grid;grid-template-columns:1fr 1.38fr 1fr;gap:6px;padding:7px}
#ride .ctrl button{font-size:14px;gap:6px;min-height:43px;touch-action:none;background:linear-gradient(180deg,#233853,#17263d)}
#ride .ctrl [data-op=go]{background:#83f6ee;color:#061c2d;border-color:#a5fff6;font-weight:800}
#ride .links{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:5px;padding:1px 7px 7px}
#ride .links a{font-size:12px;min-height:38px;padding:4px 3px;gap:4px;line-height:1.21;overflow-wrap:anywhere}
#ride .links small{flex:none;white-space:nowrap;color:#89b3da;font:bold 10px monospace}
#ride:not([data-max]) .links a:last-child:nth-child(3n+1),#ride[data-max] .links a:last-child:nth-child(4n+1){grid-column:1/-1}
#ride[data-max] .links small{display:none}
#ride .links a[aria-current]{border-color:#6fedf5;background:linear-gradient(145deg,#155665,#112a3d)}
#ride .links a[aria-current] small{color:#72ffef}
#ride .guide{display:flex;align-items:center;gap:5px;padding:0 9px 7px;color:#c2d5e8;font-size:11px;justify-content:space-between}
#ride .guide b{flex:none;color:#ffd98a}
#ride button:active,#ride a:active{background:#317288}
@media(hover:hover){#ride button:hover,#ride a:hover{border-color:#81e9fd}}
#ride .cover{position:absolute;inset:0;background:#02081ec9;display:grid;place-content:center;text-align:center;gap:7px;z-index:4;padding:12px}
#ride .cover b{font-size:20px}#ride .cover span{font-size:14px;color:#ffdf83}
#ride .cover button{background:#146078}
#ride[data-max]{position:fixed!important;inset:0!important;width:100vw!important;height:100dvh!important;z-index:2147483646!important;padding:env(safe-area-inset-top) env(safe-area-inset-right) env(safe-area-inset-bottom) env(safe-area-inset-left);border:none;border-radius:0;display:flex;flex-direction:column}
#ride[data-max] .scene{flex:1;min-height:0;height:auto}
#ride[data-max] .tools{justify-content:center}#ride[data-max] .tools select{max-width:150px}
#ride[data-max] .links{grid-template-columns:repeat(4,minmax(0,1fr));max-height:33dvh;overflow:auto}
#ride[data-max] .guide{display:none}
@media(max-height:500px) and (orientation:landscape){
 #ride[data-max] .tools{padding:2px 6px}#ride[data-max] .tools>*{min-height:31px}
 #ride[data-max] .links{display:flex;overflow:auto;flex:none}
 #ride[data-max] .links a{flex:none;min-height:31px}
 #ride[data-max] .ctrl{position:absolute;left:0;right:0;bottom:51px;grid-template-columns:70px 1fr 70px;pointer-events:none}
 #ride[data-max] .ctrl button{pointer-events:auto;background:#0c1936c9;color:#fff}
 #ride[data-max] [data-op=go]{justify-self:center;min-width:84px}
 #ride[data-max] .meter,#ride[data-max] .score{bottom:72px}
}
@container(max-width:335px){#ride .tools{gap:3px;padding:4px}#ride .tools button{width:32px}#ride .links a{font-size:11px}#ride .links small{display:none}#ride .ctrl button{font-size:12px}#ride .guide{font-size:10px}}
#ride .ctrl{grid-template-columns:1.22fr 1fr 1.22fr;padding:7px 7px 9px}
#ride .ctrl button{min-height:52px;font-weight:800;touch-action:none}
#ride .ctrl button:active{background:#246782;box-shadow:inset 0 0 12px #45faff66}
#ride .ctrl button svg{width:21px;height:21px}
#ride .ctrl button[data-op=go]{gap:3px;font-size:13px}
#ride .guide{min-height:24px}
#ride .dock{position:relative;min-width:0}
#ride[data-driving] .links{visibility:hidden;pointer-events:none}
#ride[data-driving] .sign{pointer-events:none;background:#0b303bdb;border-color:#629aa3;cursor:default}
#ride[data-driving] .sign svg,#ride[data-driving] .sign i{display:none}
#ride .assist{display:none}
#ride[data-driving] .assist{position:absolute;inset:0 7px 8px;display:flex;flex-direction:column;gap:8px;touch-action:none;padding:8px 5px;background:linear-gradient(#102537,#081427);border-radius:12px;border:1px solid #33536b}
#ride .assist strong{display:flex;justify-content:space-between;align-items:center;font-size:13px;padding:0 5px;color:#cdf7ff;gap:8px}
#ride .assist strong b{font:bold 15px monospace;color:#ffe08e}
#ride .assist section{flex:1;display:grid;grid-template-columns:repeat(3,1fr);gap:6px;min-height:0}
#ride .assist button{flex-direction:column;gap:5px;background:linear-gradient(175deg,#1b3957,#10243a);touch-action:none;position:relative;overflow:hidden}
#ride .assist svg{width:clamp(24px,10cqw,46px);height:clamp(24px,10cqw,46px)}
#ride .assist button span{font-weight:700;font-size:12px}
#ride .assist button[data-state=clear]{color:#88fff4;background:linear-gradient(155deg,#164e55,#062b36);border-color:#19e5d2}
#ride .assist button[data-state=blocked]{color:#ff8c7b;background:linear-gradient(175deg,#372334,#231926);border-color:#863d51}
#ride .assist button[aria-pressed=true]{box-shadow:inset 0 0 0 2px #fff}
#ride .assist button[aria-pressed=true]::after{content:"";position:absolute;bottom:5px;width:28px;height:4px;background:white;box-shadow:0 0 9px #77ffff;border-radius:4px}
#ride .assist em{font:600 12px/1.3 system-ui;text-align:center;color:#acc6dc}
#ride .cue{position:absolute;top:46px;right:10px;color:#fff4c4;background:#241e15cf;font:bold 12px/1.25 system-ui;padding:4px 6px;border-radius:6px}
#ride .cue[data-warn]{background:#82283cef;color:white}
#ride .prompt{top:28%}
#ride:not([data-max]) .scene{height:clamp(161px,min(76cqw,100svh - 461px),440px)}
#ride[data-max] .dock{flex:none}
@media(max-height:600px){
 #ride[data-max] .assist em{display:none}
 #ride[data-max] .assist strong{font-size:11px}
 #ride[data-max] .assist svg{width:20px;height:20px}
}
@media(max-height:500px) and (orientation:landscape){
 #ride[data-max][data-driving] .dock{display:none}
 #ride[data-max] .ctrl{grid-template-columns:1fr 1fr 1fr}
 #ride[data-max][data-driving] .ctrl{bottom:3px}
 #ride[data-max] .ctrl button{min-height:44px}
 #ride[data-max] .ctrl button[data-op=go]{justify-self:center}
 #ride[data-max] .cue{left:50%;right:auto;transform:translateX(-50%)}
}
@container(max-width:335px){#ride .ctrl button{padding:4px;gap:3px;font-size:12px}#ride .ctrl button[data-op=go]{font-size:12px}}
`;
const paths={pause:'M8 5v14M16 5v14',play:'M6 4v16l13-8Z',left:'M20 12H4m7-7-7 7 7 7',right:'M4 12h16m-7-7 7 7-7 7',reset:'M4 11a8 8 0 1 1 2 7 M4 4v7h7',full:'M3 9V3h6M15 3h6v6M21 15v6h-6M9 21H3v-6',exit:'M8 3v5H3M21 8h-5V3M16 21v-5h5M3 16h5v5',close:'M5 5l14 14M19 5L5 19',charge:'M14 2 4 14h7l-1 8 10-12h-7z'};
const icon=k=>'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="'+paths[k]+'"/></svg>';
const num=n=>String(n).padStart(2,'0');
window.HRANightRide=function({host,body,root,t,cards,close}){
 const q=s=>body.querySelector(s),op=k=>q('[data-op='+k+']');
 const key='ac_hra_home_nightride_v1',read=()=>{try{return JSON.parse(localStorage.getItem(key))||{}}catch{return {}}};
 const pref=read(),records=pref.records&&typeof pref.records==='object'?pref.records:{};
 const s={course:['mixed','city','dirt','country'].includes(pref.course)&&pref.routeRevision===3?pref.course:'mixed',order:raceOrder(Date.now()>>>0),distance:8.4,zoom:1,yaw:0,pitch:.224,paint:[0,1,2].includes(pref.paint)?pref.paint:0,count:pref.raceRevision===2&&Number.isInteger(pref.count)&&pref.count>=1&&pref.count<=10?pref.count:6,laps:[0,3,5,10].includes(pref.laps)?pref.laps:3,w:0,h:0,day:pref.day===true,mode:['play','tour','stop'].includes(pref.mode)?pref.mode:'play',difficulty:[-1,0,1,2].includes(pref.difficulty)?pref.difficulty:0};
 if(matchMedia('(prefers-reduced-motion: reduce)').matches&&!pref.mode)s.mode='stop';
 let run=false,dead=false,raf=0,last=null,visible=true,ready=true,finished=false,steerTime=0,scoreBest=Math.max(0,Number(pref.best)||0),modules=[],previous=-1;
 function save(){try{localStorage.setItem(key,JSON.stringify({raceRevision:2,routeRevision:3,course:s.course,day:s.day,mode:s.mode,difficulty:s.difficulty,best:scoreBest,records,paint:s.paint,count:s.count,laps:s.laps}))}catch{}}
 body.innerHTML=`<style>${css}</style>
 <div class="tools"><select name="sky"></select><select name="mode"></select><select name="pace"></select><button data-op="reset">${icon('reset')}</button><button data-op="full">${icon('full')}</button><button data-op="close">${icon('close')}</button></div>
 <div class="tools race"><select name="course"></select><select name="paint"></select><select name="count"></select><select name="laps"></select><select name="distance"></select><button data-op="orbit">360°</button><button data-op="minus">−</button><button data-op="home">100%</button><button data-op="plus">+</button></div>
 <div class="scene" tabindex="0"><canvas class="sky"></canvas><canvas class="world"></canvas><canvas class="light"></canvas>
 <div class="hud"><div class="topline"><span class="badge"></span><a class="sign"><span></span><i></i><svg style='width:13px;height:13px;flex:none' viewBox='0 0 24 24' aria-hidden='true'><path d='M5 19L19 5M5 5h14v14'/></svg></a><span class="power"><b></b></span></div><span class="clock"></span>
 <span class="cue" hidden></span><span class="prompt" hidden></span><div class="meter"><b></b>km/h</div><div class="score"><small></small><span></span></div><div class="progress"><i></i></div></div>
 <div class="cover" hidden><b></b><span></span><div class="results"></div><button></button></div></div>
 <div class="ctrl"><button data-op="left">${icon('left')}<span></span></button><button data-op="go"></button><button data-op="right"><span></span>${icon('right')}</button></div>
 <div class="tools action-tools"><button data-op="accelerate"></button><button data-op="brake"></button></div><div class="guide"><span></span><b></b></div><div class="dock"><nav class="links"></nav><div class="assist"><strong><span></span><b></b></strong><section>${[0,1,2].map(i=>'<button type="button"><svg viewBox="0 0 24 24" aria-hidden="true"><path/></svg><span></span></button>').join('')}</section><em></em></div></div>`;
 const scene=q('.scene'),canvas=q('.world'),lights=q('.light'),g=lights.getContext('2d'),label=q('.prompt'),sign=q('.sign'),cover=q('.cover');
 const abort=new AbortController(),on=(el,ev,fn,opts={})=>el.addEventListener(ev,fn,{...opts,signal:abort.signal});
 let renderer=null;
 function initGL(){try{renderer=engine(canvas)}catch(e){console.warn('HRA ride compatibility view',e)}}
 initGL();on(canvas,'webglcontextlost',e=>{e.preventDefault();renderer=null;view=false;ui();draw()});on(canvas,'webglcontextrestored',()=>{initGL();ui();draw()});
 let dpi=1;
 function resize(){
  if(dead)return;
  let w=scene.clientWidth,h=scene.clientHeight;if(!w||!h)return;
  dpi=min(2,devicePixelRatio||1,Math.sqrt(1440000/(w*h)));
  s.w=w;s.h=h;camera(s);
  for(const el of [canvas,lights]){el.width=Math.round(w*dpi);el.height=Math.round(h*dpi)}
  sky(q('.sky'),s,dpi);draw()
 }
 const set=(el,n)=>{if(el.textContent!==String(n))el.textContent=n};
 function ui(){
  let action=run?'pause':'play',tour=s.mode==='tour',still=s.mode==='stop';
  op('go').innerHTML=icon(action)+(run?t('暫停','Pause','ផ្អាក'):finished?t('重玩','Replay','លេងម្តងទៀត'):still?t('開始玩','Play','លេង'):ready?(tour?t('試騎','Tour','ជិះកម្សាន្ត'):t('開始玩','Play','លេង')):t('繼續','Resume','បន្ត'));
  setView();
  op('accelerate').textContent=t('加速 +','Throttle +','បង្កើនល្បឿន')+' '+Math.round((s.throttle||1)*100)+'%';op('brake').textContent=t('減速 −','Brake −','បន្ថយល្បឿន');
  lockMenu();
  set(q('.guide span'),view&&renderer?t('拖曳旋轉，雙指縮放，點百分比回正','Drag to orbit · pinch to zoom · % resets','អូសបង្វិល · ពង្រីកដោយម្រាមពីរ'):run?t('騎乘中已鎖定分頁，按暫停開啟','Pause to unlock module links','ផ្អាកដើម្បីបើកម៉ឺនុយ'):still?t('靜態選單，點下方分頁','Static · tap any module','ជ្រើសម៉ឺនុយខាងក្រោម'):t('左右換道・加速減速・可拉遠視角','Steer · throttle · brake · camera distance','ប្តូរផ្លូវ និងល្បឿន'));
  set(q('.assist em'),tour?t('自動避讓中，可點車道接手','Autopilot · tap a lane to steer','បើកស្វ័យប្រវត្តិ'):t('點選車道移動，白框是目前方向','Tap a lane · white marks your choice','ចុចដើម្បីប្តូរផ្លូវ'));
  laneButtons.forEach((b,i)=>b.setAttribute('aria-label',[t('左車道','Left lane','ឆ្វេង'),t('中車道','Middle lane','កណ្តាល'),t('右車道','Right lane','ស្តាំ')][i]));
  set(q('.guide b'),s.laps&&records[recordKey()]?'★ '+stamp(records[recordKey()]):'★ '+scoreBest);
  const full=body.hasAttribute('data-max');
  op('full').innerHTML=icon(full?'exit':'full');
  for(let [k,name] of Object.entries({orbit:t('拖曳旋轉視角','Drag to orbit','អូសបង្វិល'),minus:t('縮小','Zoom out','បង្រួម'),plus:t('放大','Zoom in','ពង្រីក'),home:t('視角回正','Reset camera','តម្រង់កាមេរ៉ា'),reset:t('重新開始','Reset','ចាប់ផ្តើមឡើងវិញ'),full:full?t('退出全螢幕','Exit full screen','ចេញពីអេក្រង់ពេញ'):t('全螢幕','Full screen','ពេញអេក្រង់'),close:t('收起','Collapse','បិទ')})){
   op(k).setAttribute('aria-label',name);op(k).title=name
  }
  for(let k of ['left','right'])op(k).querySelector('span').textContent=still?(k==='left'?t('上一站','Prev','មុន'):t('下一站','Next','បន្ទាប់')):k==='left'?t('左移','Left','ឆ្វេង'):t('右移','Right','ស្តាំ');
  if(finished){
   let pos=rank();
   set(q('.cover b'),s.count===1?t('計時賽完成','Time trial complete','ចប់ការប្រណាំង'):t('第 '+pos+' 名','P'+pos+' / '+s.count,'លេខ '+pos));
   set(q('.cover span'),s.laps+' '+t('圈','laps','ជុំ')+' · '+stamp(s.time)+' · '+s.score+' '+t('分','pts','ពិន្ទុ'));
   set(q('.results'),t('最快單圈','Best lap','ជុំលឿនបំផុត')+' '+stamp(s.fastest)+(s.aided?t(' · 自動輔助',' · Assisted',' · ស្វ័យប្រវត្តិ'):''));
   set(q('.cover button'),t('再比一次','Race again','លេងម្តងទៀត'))
  }
  cover.hidden=!finished;guidance()
 }
 function select(name,desc,values,value){
  let el=q('[name='+name+']');el.setAttribute('aria-label',desc);el.replaceChildren();
  values.forEach(([k,v])=>el.add(new Option(v,k)));el.value=value;return el
 }
 function translate(){
  modules=cards();previous=-1;
  const links=q('.links');links.replaceChildren();
  modules.forEach((item,i)=>{
   let a=document.createElement('a'),small=document.createElement('small');small.textContent=num(i+1);
   let name=item.name;
   if(name==='職安衛／員工關係')name='職安／關係';
   if(name==='Safety / Employee Relations')name='Safety / ER';
   if(name==='សុវត្ថិភាព / ទំនាក់ទំនងបុគ្គលិក')name='សុវត្ថិភាព';
   a.title=item.name;a.setAttribute('aria-label',item.name);a.append(small,name);a.href=item.href;a.onclick=e=>{if(run){e.preventDefault();return}if(e.metaKey||e.ctrlKey||e.shiftKey)return;e.preventDefault();jump(i)};links.append(a)
  });
  links.setAttribute('aria-label',t('功能分頁','Modules','មុខងារ'));
  scene.setAttribute('aria-label',t('左右鍵換車道，空白鍵開始或暫停','Arrow keys to steer. Space to play or pause.','សញ្ញាព្រួញដើម្បីប្តូរផ្លូវ'));
  select('sky',t('場景','Scene','ទិដ្ឋភាព'),[['day',t('白天','Day','ថ្ងៃ')],['night',t('夜晚','Night','យប់')]],s.day?'day':'night').onchange=e=>{s.day=e.target.value==='day';save();resize()};
  select('mode',t('模式','Mode','របៀប'),[['play',t('手動','Play','លេង')],['tour',t('自動','Auto','ស្វ័យប្រវត្តិ')],['stop',t('靜態','Static','ឈប់')]],s.mode).onchange=e=>{
   s.mode=e.target.value;save();
   if(s.mode==='stop'){pin=s.stage%modules.length;pause()}
   else{pin=-1;if(s.mode==='tour')play();else{ui();draw()}}
  };
  select('pace',t('速度','Pace','ល្បឿន'),[[-1,t('緩行','Crawl','យឺតណាស់')],[0,t('慢速','Slow','យឺត')],[1,t('標準','Normal','ធម្មតា')],[2,t('快速','Fast','លឿន')]],s.difficulty).onchange=e=>{s.difficulty=+e.target.value;if(!ready)s.aided=true;save();ui()};
  select('course',t('賽道','Circuit','ទីលាន'),[['mixed',t('隨機連續賽道','Mixed route','ផ្លូវចម្រុះ')],['city',t('城市大道','City','ទីក្រុង')],['dirt',t('越野賽場','Motocross','ទីលានម៉ូតូ')],['country',t('鄉村大道','Country road','ផ្លូវជនបទ')]],s.course).onchange=e=>{s.course=e.target.value;save();reset();resize()};
 select('distance',t('鏡頭距離','Camera distance','ចម្ងាយកាមេរ៉ា'),[[5.7,t('近景','Near','ជិត')],[8.4,t('中景','Medium','មធ្យម')],[12,t('遠景','Far','ឆ្ងាយ')],[16,t('超遠景','Wide','ទូលាយ')]],s.distance).onchange=e=>{s.distance=+e.target.value;draw()};
 select('paint',t('車款','Bike','ម៉ូតូ'),[[0,t('赤焰','Blaze','ក្រហម')],[1,t('冰藍','Frost','ខៀវ')],[2,t('金翼','Gold','មាស')]],s.paint).onchange=e=>{
   s.paint=+e.target.value;s.rivals.forEach(v=>v.paint=(s.paint+v.id)%3);save();ui();draw()
  };
  select('count',t('含自己，切換重新起跑','Racers including you · restarts','ចំនួនម៉ូតូ'),Array.from({length:10},(_,i)=>i+1).map(n=>[n,n+t(' 台',n===1?' bike':' bikes',' គ្រឿង')]),s.count).onchange=e=>{s.count=+e.target.value;save();reset()};
  select('laps',t('圈數，切換重新起跑','Laps · restarts','ចំនួនជុំ'),[3,5,10,0].map(n=>[n,n?n+t(' 圈',' laps',' ជុំ'):t('無限','∞','∞')]),s.laps).onchange=e=>{s.laps=+e.target.value;save();reset()};
  ui();if(s.w)draw()
 }
 function jump(i){if(run||!modules[i])return;pause();if(body.hasAttribute('data-max'))expand();modules[i].go()}
 sign.onclick=e=>{if(run){e.preventDefault();return}if(e.metaKey||e.ctrlKey||e.shiftKey)return;e.preventDefault();jump(previous)};
 let pin=-1;
 function updateSign(i){
  i=(i+modules.length)%modules.length;if(previous===i||!modules[i])return;
  previous=i;if(!run)sign.href=modules[i].href;set(q('.sign span'),modules[i].name);sign.title=modules[i].name;
  for(let [j,a] of Array.from(q('.links').children).entries())if(j===i)a.setAttribute('aria-current','step');else a.removeAttribute('aria-current')
 }
 const recordKey=()=>['route3',s.course,s.course==='mixed'?s.order.join('.'):'fixed',s.laps,s.count,s.difficulty].join('-');
 function rank(){return 1+s.rivals.filter(v=>v.finish&&v.finish<s.time||!v.finish&&v.d>s.d+.001).length}
 function reset(){
  run=false;ready=true;finished=false;last=null;steerTime=0;pin=-1;previous=-1;cancelAnimationFrame(raf);raf=0;
  Object.assign(s,{x:0,camX:0,target:0,d:0,time:0,speed:0,score:0,caught:0,combo:0,lean:0,blocked:0,hit:0,flash:0,boost:0,
   stage:0,duels:[],orbs:[],throttle:1,actionCd:0,actionFlash:0,actionKind:'',actionTarget:null,batch:0,span:loop/Math.max(1,modules.length),crossing:0,fastest:0,lap:1,showLap:0,aided:false,rivals:[],lastLane:0});
  s.order=raceOrder((Math.random()*4294967296)>>>0);s.next=s.span;
  for(let j=1;j<s.count;j++){
   let grid=raceGrid(j),side=grid.target;
   s.rivals.push({id:j,paint:(s.paint+j)%3,x:side*lane,target:side,d:grid.d,speed:0,lean:0,finish:0})
  }
  populate();ui();draw()
 }
 // The same fixed course is used in free ride, trials and races.
 // The approach never requires more than one move from the previous gold gate.
 const route=[-1,0,1,1,0,-1,-1,0,1,1,0,-1];
 function layout(i){
  let id=(i%12+12)%12,free=route[id];
  let lanes=[];
  return {id,free,lanes,z:i*72+26,passed:false}
 }
 function populate(){/* Pure racing: no enemies or collectibles. */}
 function ahead(distance){return layout(Math.floor((distance+41)/72))}
 function required(c,target){return c.lanes.includes(target)}
 function play(){
  if(finished)reset();
  if(s.mode==='stop'){s.mode='play';q('[name=mode]').value='play';save()}
  pin=-1;run=true;ready=false;last=null;ui();guidance();wake()
 }
 function pause(){run=false;last=null;cancelAnimationFrame(raf);raf=0;ui();draw()}
 function toggle(){if(run)pause();else play()}
 function move(step){
  if(s.mode==='stop'){pin=((pin<0?s.stage:pin)+step+modules.length)%modules.length;draw();return}
  if(finished)return;
  if(!run)play();
  s.target=clamp(s.target+step,-1,1);steerTime=s.time+1.75;guidance()
 }
 function throttle(step){if(finished)return;if(!run)play();s.throttle=clamp(s.throttle+step,.35,1.75);s.aided=true;ui()}
 function steer(v,dt){
  let old=v.x;
  v.x=mix(v.x,v.target*lane,1-Math.exp(-(s.difficulty<=0?4.7:6.3)*dt));
  v.lean=mix(v.lean,clamp((v.x-old)/dt*.053+curve(wrap(v.d),13)*.078,-.58,.58),1-Math.exp(-9*dt))
 }
 function opponent(v,dt,pace,limit){
  if(v.finish){v.d+=dt*v.speed;return}
  const c=ahead(v.d),range=c.z-v.d;
  let brake=1,best=-1e4,next=v.target;
  for(let l=-1;l<=1;l++){
   let merit=(l===v.target?3:0)+(l===c.free?2:0)-abs(v.x/lane-l)*.4;
   if(required(c,l)&&range<max(18,pace*1.8))merit-=100;
   for(let o of [s,...s.rivals]){
    if(o===v||o.finish)continue;
    let gap=relative(o.d-v.d);
    if(gap> -3&&gap<10&&(abs(o.x-l*lane)<1.5||o.target===l))merit-=14;
    if(gap>0&&gap<4.8&&abs(o.x-v.x)<1.39)brake=.6;
    if(range<max(18,pace*1.8)&&gap>=0&&gap<4.2&&c.lanes.length===2&&
       (gap>.01||o===s||o.id<v.id))brake=.62
   }
   if(merit>best){best=merit;next=l}
  }
  v.target=next;steer(v,dt);
  let bend=abs(heading(v.d+15)-heading(v.d)),phase=v.id===1?0:PI;
  let factor=1.018+.049*sin(s.time*.63+phase)+.034*cos(s.time*.34+phase)-.13*bend+(v.id===2?.008:0);
  v.actionSlow=max(0,(v.actionSlow||0)-dt);
  v.speed=mix(v.speed,pace*factor*brake*(v.actionSlow>0?.58:1),1-Math.exp(-3.2*dt));
  v.d+=v.speed*dt;
  if(v.d>=limit){v.finish=s.time-(v.d-limit)/v.speed;v.d=limit}
 }
 // Maintain a lateral safety margin when changing lanes alongside another bike.
 function separate(){
  if(!s.rivals.length)return;
  const pack=[s,...s.rivals].sort((a,b)=>a.x-b.x);
  for(let p=0;p<6;p++)for(let i=1;i<pack.length;i++)for(let k=0;k<i;k++){
   let a=pack[k],b=pack[i],dz=abs(relative(b.d-a.d));
   let gap=1.15*clamp((2.4-dz)/.8,0,1)-(b.x-a.x);
   if(gap<=0)continue;
   if(a===s)b.x+=gap;
   else if(b===s)a.x-=gap;
   else{a.x-=gap/2;b.x+=gap/2}
  }
 }
 function tick(dt){
  if(finished)return;
  s.time+=dt;
  for(let key of ['blocked','hit','flash','boost','showLap','actionCd','actionFlash'])s[key]=max(0,s[key]-dt);
  let tour=s.mode==='tour',pace=[3.5,6,12,20][s.difficulty+1],limit=s.laps?loop*s.laps:Infinity;
  if(tour)s.aided=true;
  for(let v of s.rivals)opponent(v,dt,pace,limit);
  let corner=abs(heading(s.d+13)-heading(s.d)),goal=dirtPace(pace,s.throttle)*(1-.16*corner)*(s.blocked>0?.48:s.boost>0&&s.difficulty>0?1.055:1);
  s.speed=mix(s.speed,goal,1-Math.exp(-3.6*dt));let dist=s.speed*dt;s.d+=dist;
  if(tour&&steerTime<s.time){
   let c=ahead(s.d);
   if(c.z-s.d<max(19,pace*1.6))s.target=c.free
  }
  steer(s,dt);separate();s.camX=mix(s.camX,s.x*.87,1-Math.exp(-6*dt));
  for(let c of s.duels){
   if(!c.passed&&abs(c.z-s.d)<1.7&&c.lanes.some(n=>abs(n*lane-s.x)<1.57)){
    c.passed=c.hit=true;s.blocked=1.05;s.hit=.58;s.combo=0;s.boost=0;s.score=max(0,s.score-60)
   }
   if(c.z<s.d-1.7&&!c.passed){c.passed=true;s.score+=25}
  }
  s.duels=s.duels.filter(c=>c.z>s.d-110);
  s.orbs=s.orbs.filter(o=>{
   if(o.z-s.d<.95&&abs(o.x-s.x)<1.04){s.combo=min(5,s.combo+1);s.caught++;s.score+=s.combo*15;s.flash=.36;s.boost=.95;return false}
   if(o.z<s.d-.35){s.combo=0;return false}return true
  });
  populate();
  if(s.d>=s.next){
   s.stage++;s.score+=100;
   const gates=Math.round(loop/s.span);s.next=(s.stage+1)*loop/gates;
   if(s.stage%gates===0){
    let crossing=s.time-(s.d-s.lap*loop)/s.speed;
    s.split=crossing-(s.crossing||0);s.crossing=crossing;s.showLap=1.65;
    s.fastest=min(s.fastest||Infinity,s.split);
    if(s.laps&&s.lap===s.laps){
     finished=true;run=false;s.d=limit;s.time=crossing;s.stage--;s.speed=0;
     if(!s.aided)records[recordKey()]=min(records[recordKey()]||Infinity,s.time)
    }else s.lap++
   }
   if(!s.aided&&s.score>scoreBest)scoreBest=s.score;
   save();ui()
  }
 }
 function tracker(){
  // Plan view uses the exact same path as the 3D world.
  const w=min(s.w*.24,102),h=w*.45;
  g.save();if(s.w>s.h*2&&body.hasAttribute('data-max'))g.translate(s.w-w*.57-7,57+h/2);
  else g.translate(s.w*.5,s.h-10-h*.5);
  let pos=d=>{let [x,z]=at(d);return [z*w/354,(x-track[loop*2][0]/2)*h/176]};
  g.lineJoin='round';g.beginPath();
  for(let n=0;n<loop;n+=6)g.lineTo(...pos(n));g.closePath();
  g.strokeStyle='#09152ad9';g.lineWidth=6;g.stroke();
  g.lineWidth=2;g.strokeStyle='#c3d1e7';g.stroke();
  let flag=pos(0);g.fillStyle='#fff';g.fillRect(flag[0]-1,flag[1]-4,2,8);
  for(let v of [...s.rivals,s]){
   let p=pos(v.d);
   if(v!==s&&abs(relative(v.d-s.d))<28){
    let a=heading(s.d),offset=(v.id===1?-1:1)*8*clamp(1-abs(relative(v.d-s.d))/28,0,1);
    p[0]+=offset*cos(a);p[1]+=offset*sin(a)
   }
   g.fillStyle=dots[v.paint];g.strokeStyle=v===s?'white':'#101625';g.lineWidth=1.5;
   g.beginPath();g.arc(...p,v===s?4.5:3.3,0,T);g.fill();g.stroke()
  }
  g.restore()
 }
 function draw(){
  if(!s.w||!modules.length||dead)return;
  let {w,h,d,day}=s;
  g.setTransform(dpi,0,0,dpi,0,0);g.clearRect(0,0,w,h);
  s.gl=!!renderer;camera(s);
  if(renderer)renderer.draw(s);else fallback(g,s);
  g.globalCompositeOperation='lighter';
  for(let c of s.duels){
   let dz=c.z-d;
   if(c.hit||abs(dz)>71||(!s.gl&&dz<.5))continue;
   let {impact}=battle(c,s.time);
   if(impact>.223||c.lanes.length!==2)continue;
   let [x,y,k]=project(s,(c.lanes[0]+.5)*lane,3.12,dz-.94);
   if(!k||k>h*.7)continue;
   let amount=1-impact/.223;
   flare(g,x,y,1.54*k,'#ff923c',amount*.81);
   flare(g,x,y,.55*k,'#ffffdd',amount);
   g.lineWidth=clamp(k*.06,1,4);
   for(let j=0;j<13;j++){
    let a=j*2.394,u=impact*(4+j%5)*k;
    g.strokeStyle=j%2?'#ffba4a':'#ffeacc';g.globalAlpha=amount;
    g.beginPath();g.moveTo(x+cos(a)*u*.58,y+sin(a)*u*.58);
    g.lineTo(x+cos(a)*u,y+sin(a)*u);g.stroke()
   }
   g.globalAlpha=1
  }
  for(let o of s.orbs)if(o.z-d>1&&o.z-d<62){
   let [x,y,k]=project(s,o.x,1.33+.084*sin(o.z+s.time*3),o.z-d);flare(g,x,y,k*1.37,'#ffd026',day?.12:.215)
  }
  if(!day&&district(s,d)==='city'){
   for(let i=Math.ceil((d-7)/18);i*18+7-d<67;i++)for(let side of [-1,1]){
    let [x,y,k]=project(s,side*4.83,6.28,i*18+7-d);flare(g,x,y,1.74*k,'#a1e6ff',.63)
   }
  }
  let [x,y,k]=project(s,s.x+sin(s.lean)*.93,.94,-.82);
  if(!renderer||s.axes[1]>.36)flare(g,x,y,.57*k,'#ff0527',day?.46:.86);
  g.globalCompositeOperation='source-over';
  if(s.actionFlash>0){const start=project(s,s.x,1.18,0),end=s.actionTarget?project(s,s.actionTarget.x,1.35,s.actionTarget.z):project(s,s.x+(s.actionKind==='kick'?2.5:0),1.2,s.actionKind==='kick'?0:15);if(start[2]>0&&end[2]>0){g.save();g.globalAlpha=min(1,s.actionFlash*5);g.strokeStyle=s.actionKind==='fire'?'#ffdf8a':'#a1f5ff';g.lineWidth=5;g.beginPath();g.moveTo(start[0],start[1]);g.lineTo(end[0],end[1]);g.stroke();flare(g,end[0],end[1],14,g.strokeStyle,.9);g.restore()}}
  drawDust(g,s);
  tracker();
  if(s.hit>0){g.strokeStyle='rgba(255,40,78,'+s.hit+')';g.lineWidth=14;g.strokeRect(0,0,w,h)}
  let i=pin<0?s.stage%modules.length:pin;
  guidance();updateSign(i);set(q('.sign i'),pin>=0?num(i+1):finished?'0m':Math.ceil(s.next-d)+'m');
  set(q('.badge'),({city:t('城市','City','ទីក្រុង'),dirt:t('越野','Dirt','ដី'),country:t('鄉村','Country','ជនបទ')})[district(s,s.d)]+' · '+t('圈','LAP','ជុំ')+' '+s.lap+'/'+(s.laps||'∞'));set(q('.power b'),s.count===1?'◷':('P'+rank()+'/'+s.count));set(q('.clock'),stamp(s.time));set(q('.meter b'),Math.round(s.speed*3.6));
  set(q('.score small'),s.combo>1?'×'+s.combo:'PTS');set(q('.score span'),String(s.score).padStart(5,'0'));
  q('.progress i').style.transform='scaleX('+(finished?1:wrap(s.d)/loop)+')';
  let msg=airtime(s,s.d,s.speed)>.12?t('騰空','Airborne','លោត'):s.hit>0?t('碰撞  −60','Impact  −60','ប៉ះ  −60'):!run&&!ready&&s.mode!=='stop'?t('已暫停','Paused','ផ្អាក'):s.showLap>0?t('單圈 ','Lap ','ជុំ ')+stamp(s.split):s.flash>0?'+'+15*s.combo:'';
  label.hidden=!msg||finished;set(label,msg)
 }
 function frame(now){
  raf=0;if(!visible||dead||!run||document.hidden)return;
  if(last===null||now-last>=24){
   let dt=last===null?0:min(.1,(now-last)/1000);last=now;
   while(dt>.00001&&run){let step=min(dt,1/60);tick(step);dt-=step}
   draw()
  }
  wake()
 }
 function wake(){if(!raf&&!dead&&run&&visible&&!document.hidden)raf=requestAnimationFrame(frame)}
 const grid=document.querySelector('.mod-grid'),watch=new MutationObserver(()=>{if(!dead)translate()});
 if(grid)watch.observe(grid,{childList:true});
 const parent=host.parentNode,mark=document.createComment('HRA ride');
 function expand(){
  let full=body.toggleAttribute('data-max');
  if(full){host.before(mark);document.body.append(host);host.style.cssText='position:fixed;inset:0;z-index:2147483600;overflow:hidden;overscroll-behavior:none';root.querySelector('.title').hidden=true}
  else{root.querySelector('.title').hidden=false;host.removeAttribute('style');if(mark.parentNode)mark.replaceWith(host);else parent.append(host)}
  ui();resize()
 }
 on(document,'keydown',e=>{if(e.key==='Escape'&&body.hasAttribute('data-max')&& !e.composedPath().includes(body))expand()});
 op('accelerate').onclick=()=>throttle(.20);op('brake').onclick=()=>throttle(-.20);
 op('go').onclick=toggle;op('reset').onclick=reset;op('close').onclick=close;op('full').onclick=expand;
 const laneButtons=Array.from(q('.assist section').children);
 const routes={
  clear:'M4 14 12 6l8 8M4 20l8-8 8 8',
  blocked:'M4 5l16 14M20 5 4 19',
  open:'M12 20V4m-7 7 7-7 7 7'
 };
 // While driving, both the shortcut strip and the on-road link are inert.
 function lockMenu(){
  body.toggleAttribute('data-driving',run);
  let links=q('.links');
  links.inert=run;links.setAttribute('aria-hidden',String(run));
  if(run){sign.removeAttribute('href');sign.setAttribute('aria-disabled','true')}
  else{sign.removeAttribute('aria-disabled');if(modules[previous])sign.href=modules[previous].href}
 }
 function guidance(){
   q('.cue').hidden=true;if(!run)return;
   const names={city:t('城市大道','City road','ផ្លូវទីក្រុង'),dirt:t('越野坡道','Motocross ramps','ទីលានម៉ូតូ'),country:t('鄉村大道','Country road','ផ្លូវជនបទ')};
   set(q('.assist strong span'),names[district(s,s.d)]);set(q('.assist strong b'),Math.round(s.speed*3.6)+' km/h');
   laneButtons.forEach((b,i)=>{if(b.dataset.state!=='open'){b.dataset.state='open';b.querySelector('path').setAttribute('d',routes.open)}b.setAttribute('aria-pressed',String(s.target===i-1));set(b.querySelector('span'),t('通行','Open','បើក'))});
  }
  // Pointer-down steering reacts before the thumb comes off the display.
 function press(b,fn){
  on(b,'pointerdown',e=>{
   if(e.button!==0||!e.isPrimary)return;
   e.preventDefault();b.setPointerCapture(e.pointerId);fn()
  });
  b.onclick=e=>{if(!e.detail)fn()}
 }
 press(op('left'),()=>move(-1));press(op('right'),()=>move(1));
 laneButtons.forEach((b,i)=>press(b,()=>{if(run)move(i-1-s.target)}));
 q('.cover button').onclick=play;
 // A fast swipe can suppress the browser's next synthesized click on Android.
 // Handle small touch taps locally, keeping native mouse and keyboard activation.
 for(let b of body.querySelectorAll('button[data-op]')){
  if(b===op('left')||b===op('right'))continue;
  let start;
  on(b,'touchstart',e=>{
   start=e.touches.length===1?e.touches[0]:null;
   if(start&&e.cancelable)e.preventDefault()
  },{passive:false});
  on(b,'touchcancel',()=>start=null);
  on(b,'touchend',e=>{
   let end=e.changedTouches[0],a=start;start=null;
   if(a&&!e.touches.length&&end&&hypot(end.clientX-a.clientX,end.clientY-a.clientY)<14){
    if(e.cancelable)e.preventDefault();
    b.click()
   }
  },{passive:false})
 }
 const pointers=new Map();
 let gesture=null,view=false;
 function setView(){
  scene.dataset.drag=view&&renderer?'view':'ride';
  op('orbit').setAttribute('aria-pressed',String(view));
  op('orbit').disabled=!renderer;
  op('home').textContent=Math.round(s.zoom*100)+'%';
  op('minus').disabled=s.zoom<=.45;op('plus').disabled=s.zoom>=1.8;
 }
 function adjust(zoom=s.zoom,yaw=s.yaw,pitch=s.pitch){
  s.zoom=clamp(zoom,.45,1.8);s.yaw=yaw%T;s.pitch=clamp(pitch,.045,1.3);
  setView();draw()
 }
 op('orbit').onclick=()=>{view=!view;setView();ui()};
 op('home').onclick=()=>{view=false;s.distance=8.4;q('[name=distance]').value=8.4;adjust(1,0,.224);ui()};
 op('plus').onclick=()=>adjust(s.zoom+.15);
 op('minus').onclick=()=>adjust(s.zoom-.15);
 on(scene,'wheel',e=>{if(!view&&!body.hasAttribute('data-max'))return;e.preventDefault();adjust(s.zoom*Math.exp(-.001*e.deltaY))},{passive:false});
 const separation=()=>{let [a,b]=[...pointers.values()];return max(2,hypot(a.x-b.x,a.y-b.y))};
 on(scene,'pointerdown',e=>{
  if(e.target.closest('a,button,.cover')||e.button!==0)return;
  scene.focus({preventScroll:true});scene.setPointerCapture(e.pointerId);
  pointers.set(e.pointerId,{x:e.clientX,y:e.clientY});
  gesture=pointers.size===1?{x:e.clientX,y:e.clientY,yaw:s.yaw,pitch:s.pitch,zoom:s.zoom}:{span:separation(),zoom:s.zoom}
 });
 on(scene,'pointermove',e=>{
  if(!gesture||!pointers.has(e.pointerId))return;
  pointers.set(e.pointerId,{x:e.clientX,y:e.clientY});
  if(gesture.span){
   if(pointers.size>1)adjust(gesture.zoom*separation()/gesture.span);
  }else if(view&&renderer){
   let dx=e.clientX-gesture.x,dy=e.clientY-gesture.y;
   if(hypot(dx,dy)>3)adjust(s.zoom,gesture.yaw+dx*T/s.w,gesture.pitch+dy*1.6/s.h)
  }
 });
 function end(e){
  if(!pointers.delete(e.pointerId)||pointers.size)return;
  let start=gesture;gesture=null;
  if(!start||start.span||e.type!=='pointerup')return;
  let dx=e.clientX-start.x,dy=e.clientY-start.y;
  if(view||s.mode==='stop')return;
  if(abs(dx)>17&&abs(dx)>abs(dy)*.82)move(dx<0?-1:1);
  else if(abs(dx)<12&&abs(dy)<12){
   let rect=scene.getBoundingClientRect(),x=(start.x-rect.left)/rect.width;
   if(x<.45||x>.55)move(x<.5?-1:1);else if(!run)play()
  }
 }
 for(let ev of ['pointercancel','pointerup','lostpointercapture'])on(scene,ev,end);
 on(root,'keydown',e=>{
  if(body.hidden||!body.contains(e.target)||e.target.closest('input,select'))return;
  if(e.key==='Escape'){if(body.hasAttribute('data-max'))expand();else pause();return}
  
  if(['ArrowUp','ArrowDown'].includes(e.key)){e.preventDefault();e.stopPropagation();if(!e.repeat)throttle(e.key==='ArrowUp'?.20:-.20);return}
  if(!['ArrowLeft','ArrowRight',' '].includes(e.key))return;
  if(e.key===' '&&e.target.closest('button,a'))return;
  e.preventDefault();e.stopPropagation();if(e.repeat)return;
  if(e.key===' ')toggle();else move(e.key==='ArrowLeft'?-1:1)
 });
 on(window,'resize',resize);on(document,'visibilitychange',()=>{if(document.hidden&&run)pause()});
 const io=new IntersectionObserver(entries=>{visible=entries[0].isIntersecting;if(!visible&&run)pause();else wake()});io.observe(scene);
 const ro=new ResizeObserver(resize);ro.observe(scene);
 translate();reset();resize();
 return {translate,destroy(){
  dead=true;run=false;body.removeAttribute("data-driving");cancelAnimationFrame(raf);ro.disconnect();io.disconnect();watch.disconnect();abort.abort();
  if(body.hasAttribute('data-max'))expand();
  renderer?.dispose()
 }}
};
})();
