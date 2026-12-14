/* HRA Portal | City ride. Procedural city and motorcycle. No external resources. */
(()=>{
'use strict';
const PI=Math.PI,T=2*PI,{sin,cos,abs,max,min,hypot}=Math,clamp=(x,a,b)=>max(a,min(b,x));
const mix=(a,b,f)=>a+(b-a)*f,seeded=seed=>()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
const add=(a,b,s=1)=>a.map((x,i)=>x+b[i]*s),mul=(a,f)=>a.map(v=>v*f),unit=a=>mul(a,1/(hypot(...a)||1)),cross=([a,b,c],[x,y,z])=>[b*z-c*y,c*x-a*z,a*y-b*x];
const lane=3.45,span=180,eye=2.23,cam=5.56;
function curve(d,z){return 13*(sin(d*.026+z*.026)-sin(d*.026)-z*.026*cos(d*.026))+4*(sin(d*.047+z*.047)-sin(d*.047)-z*.047*cos(d*.047))}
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
 let r=seeded(22),street=[];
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
 // Profiled motorcycle body and tyre sidewalls.
 let paint=0xe31b33,steel=0x475169,carbon=0x202438;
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
 egg(0,1.697,.417,.167,.12,.195,0xff364a);
 for(let s of [-1,1]){
  tube([0,1.659,.196],[s*.161,1.693,.275],.019,.022,white);
  tube([0,1.53,.202],[s*.131,1.555,.239],.014,.016,teal,7,1)
 }
 const bike=finish(),cars=[];
 for(let color of [0x3675a8,0xe4b745,0xe5edef,0xcf4054]){
  // Tapered body, recessed rear glass and twin light strips.
  const profile=[[.203,.79,-1.77,1.8],[.42,.9,-1.87,1.9],[.84,.934,-1.89,1.9],[1.015,.881,-1.772,1.45],[1.047,.87,-1.37,1.34],[1.415,.73,-.78,.67],[1.458,.69,-.71,.62]];
  const edge=([h,w,back,front],k,o)=>[k*w,h,o?front:back];
  for(let i=1;i<profile.length;i++){
   let a=profile[i-1],b=profile[i],c=i===5?0x26334b:i===1?0x182237:color;
   for(let k of [-1,1]){
    let back=k===1;
    quad(edge(a,k,false),edge(b,k,false),edge(b,k,true),edge(a,k,true),c,0,k===-1?.59:.96);
    quad(edge(a,1,back),edge(a,-1,back),edge(b,-1,back),edge(b,1,back),c,0,[0,.55,.8,.93,1.18,1.13,.97][i]);
    if(i===5)tube(edge(a,k,false),edge(b,k,false),.042,.05,color,6);
   }
  }
  box(0,1.455,-.045,1.38,.03,1.34,color);box(0,.67,-1.88,1.43,.19,.04,0x181c2c);
  box(0,.516,-1.906,.385,.155,.04,0xf3eac8);
  box(0,.841,-1.91,1.64,.028,.016,0xff3247,1);
  for(let k of [-1,1]){
   for(let zz of [-1.16,1.14]){
    let p=[k*.748,.324,zz];
    tube(p,[k*.953,.324,zz],.325,.325,black,12);
    tube([k*.956,.324,zz],[k*.959,.324,zz],.218,0,steel,12)
   }
   box(.659*k,.771,-1.909,.407,.087,.027,0xff1031,1);
   box(.69*k,.789,-1.933,.25,.026,.016,0xffb188,1);
   box(k*.978,1.099,.859,.189,.111,.169,color);
   box(k*.569,.317,-1.86,.208,.084,.054,chrome)
  }
  cars.push(finish())
 }
 for(let i=0;i<20;i++){
  let p=j=>[.452*cos(T*j/20),.902+.452*sin(T*j/20),0];
  tube(p(i),p(i+1),.052,.052,i%5===0?white:0x55f8ff,6,1)
 }
 for(let s of [-1,1])tube([s*.2,.886,0],[0,1.062,0],.063,.064,0xffdb58,6,1);
 const token=finish();
 for(let s of [-1,1]){
  box(s*5.74,3,0,.32,6,.42,dark);box(s*5.74,2.95,-.23,.136,5.9,.064,teal,1);
  for(let i=0;i<3;i++)box(s*5.74,1+i*.5,-.278,.34,.164,.1,white,1)
 }
 box(0,5.95,0,12.1,.42,.57,dark);box(0,5.83,-.314,12.11,.121,.02,teal,1);
 for(let i=0;i<24;i++)box(i*.5-5.75,6.18,0,.48,.32,.6,i%2?white:black);
 return {street,bike,cars,token,gate:finish()}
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
 uniform vec4 lens,road,place;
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
  p+=place.xyz;loc=p;c=ink;tex=st;
  float z=p.z+5.56;
  float b=road.x*.026,d=road.x*.047;
  p.x+=13.*(sin(b+p.z*.026)-sin(b)-p.z*.026*cos(b))+4.*(sin(d+p.z*.047)-sin(d)-p.z*.047*cos(d));
  gl_Position=vec4((p.x-road.y)*lens.x,(p.y-2.23)*lens.y+lens.z*z,1.002*z-.36,z);
 }`);
 shader(gl.FRAGMENT_SHADER,`
 precision highp float;
 uniform sampler2D mural;
 uniform vec4 road;
 uniform float day;
 varying vec3 c,tex,loc;
 float band(float v,float w){return 1.-smoothstep(w,w+.019+max(loc.z,0.)*.002,abs(v));}
 float noise(vec2 v){vec3 p=fract(vec3(v.xyx)*.1031);p+=dot(p,p.yzx+33.33);return fract((p.x+p.y)*p.z);}
 void main(){
  float z=loc.z+road.x,x=loc.x,u=abs(x),dist=max(0.,loc.z),light=0.5+0.5*cos(z*.34906-2.44);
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
   float dx=x-road.z;
   col*=1.-.83*exp(-dx*dx*1.9-loc.z*loc.z*.65);
   col+=vec3(.72,.026,.062)*exp(-abs(dx)*4.-abs(loc.z+1.37)*1.16)*(.4+grain)*(1.-day*.8);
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
 const [lens,road,place,day]=['lens','road','place','day'].map(k=>gl.getUniformLocation(prog,k));
 const fields=['point','ink','st'].map(k=>gl.getAttribLocation(prog,k));
 const texture=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,texture);let dayCache=-1;
 gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);
 const buffers=[],mesh=meshes(a=>{
  let v=gl.createBuffer();buffers.push(v);gl.bindBuffer(gl.ARRAY_BUFFER,v);gl.bufferData(gl.ARRAY_BUFFER,a,gl.STATIC_DRAW);
  const n=a.length/9;
  return (x,y,z,tilt=0)=>{
   gl.uniform4f(place,x,y,z,tilt);gl.bindBuffer(gl.ARRAY_BUFFER,v);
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
   gl.uniform4f(lens,2*s.f/s.w,2*s.f/s.h,1-2*s.horizon/s.h,0);gl.uniform4f(road,s.d,s.camX,s.x,0);gl.uniform1f(day,+s.day);
   let index=Math.floor((s.d-6)/18);
   for(let j=index;j<index+8;j++)mesh.street[(j%12+12)%12](0,0,j*18-s.d);
   for(let z=s.next-s.d;z<102;z+=span)mesh.gate(0,0,z);
   for(let c of s.cars)if(c.z-s.d>-4&&c.z-s.d<107)mesh.cars[c.id](c.x,0,c.z-s.d);
   for(let o of s.orbs)if(o.z-s.d>-.42&&o.z-s.d<94)mesh.token(o.x,.084*sin(o.z+s.time*3),o.z-s.d);
   mesh.bike(s.x,.014*sin(s.d*1.32)+abs(s.lean)*.035,0,s.lean)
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
 let f=s.f/(z+cam);
 return [s.w*.5+(x+curve(s.d,z)-s.camX)*f,s.horizon+(eye-y)*f,f]
}
// Lightweight perspective view on devices with WebGL disabled.
function fallback(g,s){
 let {w,h,horizon,day}=s;
 function poly(c,...p){g.fillStyle=c;g.beginPath();for(let v of p)g.lineTo(...v);g.closePath();g.fill()}
 const pt=(x,y,d)=>project(s,x,y,d-s.d);
 for(let i=Math.floor(s.d/3)+29;i>=Math.floor(s.d/3)-1;i--){
  let d=i*3;
  poly(day?'#525e71':'#1a1b35',pt(-11,0,d),pt(11,0,d),pt(11,0,d+3.1),pt(-11,0,d+3.1));
  for(let side of [-1,1]){
   let x=8*side,top=8+abs(Math.floor(i/4)%6)*2;
   poly(day?'#516f8a':'#10122c',pt(x,0,d),pt(x,top,d),pt(x,top,d+3.1),pt(x,0,d+3.1));
   for(let a=1;a<top-1;a+=2)poly(day?'#a5cbe6':a===1&&i%3?'#e75898':i%3?'#407fa5':'#dcb277',pt(x,a,d+.3),pt(x,a+1,d+.3),pt(x,a+1,d+2.8),pt(x,a,d+2.8));
   for(let line of i%2?[5.65,1.725]:[5.65])poly('#a7c9dc',pt(side*line,0,d),pt(side*(line+.1),0,d),pt(side*(line+.1),0,d+3),pt(side*line,0,d+3))
  }
 }
 for(let c of [...s.cars].reverse()){
  if(c.z<s.d)continue;let [x,y,k]=pt(c.x,0,c.z);g.fillStyle='#4179b7';g.fillRect(x-k,y-k*1.2,2*k,k);g.fillStyle='#f13664';g.fillRect(x-.8*k,y-.6*k,k*1.6,k*.19)
 }
 for(let o of s.orbs){let [x,y,k]=pt(o.x,.9,o.z);if(k>0){g.strokeStyle='#5cffff';g.lineWidth=max(1,.1*k);g.beginPath();g.arc(x,y,.45*k,0,T);g.stroke()}}
 let [x,y,k]=project(s,s.x,0,0);
 g.save();g.translate(x,y);g.scale(k,k);g.rotate(s.lean);
 const oval=(x,y,w,h,c)=>{g.fillStyle=c;g.beginPath();g.ellipse(x,y,w,h,0,0,T);g.fill()};
 oval(0,-.33,.17,.38,'#0b0d17');oval(0,-.78,.38,.38,'#d73549');oval(0,-1.24,.365,.36,'#14182f');
 for(let i of [-1,1]){oval(i*.36,-1.26,.091,.19,'#ff273f');oval(i*.31,-.6,.102,.22,'#26304c')}
 oval(0,-1.62,.21,.21,'#d51e3c');oval(0,-1.62,.211,.075,'#18223c');oval(0,-.86,.231,.056,'#ffdebe');g.restore()
}
const css=`
#ride{position:relative;background:#0c1529;color:#f3fbff;border:1px solid #425d79;border-radius:0 0 14px 14px;overflow:hidden;min-width:0;font:600 13px/1.36 system-ui,"Noto Sans Khmer",sans-serif;container-type:inline-size;isolation:isolate;user-select:none;-webkit-user-select:none;--cyan:#65eeff}
#ride button,#ride select,#ride a{font:inherit;text-decoration:none;cursor:pointer;border:1px solid #324963;min-height:36px;display:inline-flex;color:inherit;align-items:center;justify-content:center;background:#192941;min-width:0;padding:4px 7px;border-radius:9px;touch-action:manipulation;text-align:center}
#ride svg{width:18px;height:18px;stroke:currentColor;stroke-width:2;fill:none;stroke-linecap:round;stroke-linejoin:round}
#ride :is(a,button,select):focus-visible{outline:2px solid var(--cyan);outline-offset:-2px}
#ride .tools{display:flex;align-items:center;gap:5px;padding:6px;background:#0d182b}
#ride .tools select{flex:1;padding:3px;width:60px;font-size:12px;color-scheme:dark}
#ride .tools button{width:36px;flex:none}
#ride .scene{position:relative;height:clamp(167px,min(76cqw,100svh - 406px),440px);overflow:hidden;touch-action:pan-y;outline:0;isolation:isolate}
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
`;
const paths={pause:'M8 5v14M16 5v14',play:'M6 4v16l13-8Z',left:'M20 12H4m7-7-7 7 7 7',right:'M4 12h16m-7-7 7 7-7 7',reset:'M4 11a8 8 0 1 1 2 7 M4 4v7h7',full:'M3 9V3h6M15 3h6v6M21 15v6h-6M9 21H3v-6',exit:'M8 3v5H3M21 8h-5V3M16 21v-5h5M3 16h5v5',close:'M5 5l14 14M19 5L5 19',charge:'M14 2 4 14h7l-1 8 10-12h-7z'};
const icon=k=>'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="'+paths[k]+'"/></svg>';
const num=n=>String(n).padStart(2,'0');
window.HRANightRide=function({host,body,root,t,cards,close}){
 const q=s=>body.querySelector(s),op=k=>q('[data-op='+k+']');
 const key='ac_hra_home_nightride_v1',read=()=>{try{return JSON.parse(localStorage.getItem(key))||{}}catch{return {}}};
 const pref=read(),s={w:0,h:0,day:pref.day===true,mode:['play','tour','stop'].includes(pref.mode)?pref.mode:'play',difficulty:[0,1,2].includes(pref.difficulty)?pref.difficulty:0};
 if(matchMedia('(prefers-reduced-motion: reduce)').matches&&!pref.mode)s.mode='stop';
 let run=false,dead=false,raf=0,last=null,visible=true,ready=true,finished=false,steerTime=0,scoreBest=Math.max(0,Number(pref.best)||0),modules=[],previous=-1,tapX=null,tapY=0;
 function save(){try{localStorage.setItem(key,JSON.stringify({day:s.day,mode:s.mode,difficulty:s.difficulty,best:scoreBest}))}catch{}}
 body.innerHTML=`<style>${css}</style>
 <div class="tools"><select name="sky"></select><select name="mode"></select><select name="pace"></select><button data-op="reset">${icon('reset')}</button><button data-op="full">${icon('full')}</button><button data-op="close">${icon('close')}</button></div>
 <div class="scene" tabindex="0"><canvas class="sky"></canvas><canvas class="world"></canvas><canvas class="light"></canvas>
 <div class="hud"><div class="topline"><span class="badge"></span><a class="sign"><span></span><i></i><svg style='width:13px;height:13px;flex:none' viewBox='0 0 24 24' aria-hidden='true'><path d='M5 19L19 5M5 5h14v14'/></svg></a><span class="power">${icon('charge')}<b></b></span></div>
 <span class="prompt" hidden></span><div class="meter"><b></b>km/h</div><div class="score"><small></small><span></span></div><div class="progress"><i></i></div></div>
 <div class="cover" hidden><b></b><span></span><button></button></div></div>
 <div class="ctrl"><button data-op="left">${icon('left')}<span></span></button><button data-op="go"></button><button data-op="right"><span></span>${icon('right')}</button></div>
 <div class="guide"><span></span><b></b></div><nav class="links"></nav>`;
 const scene=q('.scene'),canvas=q('.world'),lights=q('.light'),g=lights.getContext('2d'),label=q('.prompt'),sign=q('.sign'),cover=q('.cover');
 const abort=new AbortController(),on=(el,ev,fn,opts={})=>el.addEventListener(ev,fn,{...opts,signal:abort.signal});
 let renderer=null;
 function initGL(){try{renderer=engine(canvas)}catch(e){console.warn('HRA ride compatibility view',e)}}
 initGL();on(canvas,'webglcontextlost',e=>{e.preventDefault();renderer=null;draw()});on(canvas,'webglcontextrestored',()=>{initGL();draw()});
 let dpi=1;
 function resize(){
  if(dead)return;
  let w=scene.clientWidth,h=scene.clientHeight;if(!w||!h)return;
  dpi=min(2,devicePixelRatio||1,Math.sqrt(1440000/(w*h)));
  s.w=w;s.h=h;s.f=min(h*.948,w*.78);s.horizon=h*.365;
  for(const el of [canvas,lights]){el.width=Math.round(w*dpi);el.height=Math.round(h*dpi)}
  sky(q('.sky'),s,dpi);draw()
 }
 const set=(el,n)=>{if(el.textContent!==String(n))el.textContent=n};
 function ui(){
  let action=run?'pause':'play',tour=s.mode==='tour',still=s.mode==='stop';
  op('go').innerHTML=icon(action)+(run?t('暫停','Pause','ផ្អាក'):finished?t('重玩','Replay','លេងម្តងទៀត'):still?t('開始玩','Play','លេង'):ready?(tour?t('試騎','Tour','ជិះកម្សាន្ត'):t('開始玩','Play','លេង')):t('繼續','Resume','បន្ត'));
  set(q('.guide span'),tour?t('自動騎行，點路牌進分頁','Auto ride · tap the sign to open','ជិះស្វ័យប្រវត្តិ · ចុចផ្លាក'):still?t('靜態選單，點下方分頁','Static · tap any module','ជ្រើសម៉ឺនុយខាងក្រោម'):t('左右閃車，收集光圈，點路牌進分頁','Dodge cars · collect rings · tap signs','គេចឡាន ប្រមូលរង្វង់ ចុចផ្លាក'));
  set(q('.guide b'),'★ '+scoreBest);
  const full=body.hasAttribute('data-max');
  op('full').innerHTML=icon(full?'exit':'full');
  for(let [k,name] of Object.entries({reset:t('重新開始','Reset','ចាប់ផ្តើមឡើងវិញ'),full:full?t('退出全螢幕','Exit full screen','ចេញពីអេក្រង់ពេញ'):t('全螢幕','Full screen','ពេញអេក្រង់'),close:t('收起','Collapse','បិទ')})){
   op(k).setAttribute('aria-label',name);op(k).title=name
  }
  for(let k of ['left','right'])op(k).querySelector('span').textContent=still?(k==='left'?t('上一站','Prev','មុន'):t('下一站','Next','បន្ទាប់')):k==='left'?t('左移','Left','ឆ្វេង'):t('右移','Right','ស្តាំ');
  if(finished){
   set(q('.cover b'),t('完成一圈','Circuit complete','បញ្ចប់ការជិះ'));
   set(q('.cover span'),s.score+' '+t('分','pts','ពិន្ទុ')+'  ·  '+s.caught+' '+t('光圈','rings','រង្វង់'));
   set(q('.cover button'),t('再玩一圈','Ride again','លេងម្តងទៀត'))
  }
  cover.hidden=!finished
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
   a.title=item.name;a.setAttribute('aria-label',item.name);a.append(small,name);a.href=item.href;a.onclick=e=>{if(e.metaKey||e.ctrlKey||e.shiftKey)return;e.preventDefault();jump(i)};links.append(a)
  });
  links.setAttribute('aria-label',t('功能分頁','Modules','មុខងារ'));
  scene.setAttribute('aria-label',t('左右鍵換車道，空白鍵開始或暫停','Arrow keys to steer. Space to play or pause.','សញ្ញាព្រួញដើម្បីប្តូរផ្លូវ'));
  select('sky',t('場景','Scene','ទិដ្ឋភាព'),[['day',t('白天','Day','ថ្ងៃ')],['night',t('夜晚','Night','យប់')]],s.day?'day':'night').onchange=e=>{s.day=e.target.value==='day';save();resize()};
  select('mode',t('模式','Mode','របៀប'),[['play',t('手動','Play','លេង')],['tour',t('自動','Auto','ស្វ័យប្រវត្តិ')],['stop',t('靜態','Static','ឈប់')]],s.mode).onchange=e=>{
   const was=s.mode;s.mode=e.target.value;save();
   if(s.mode==='stop'){pin=s.stage%modules.length;pause()}
   else{pin=-1;if(was==='tour'||s.mode==='tour'||finished||s.stage>=modules.length)reset();if(s.mode==='tour')play();else{ui();draw()}}
  };
  select('pace',t('速度','Pace','ល្បឿន'),[[0,t('慢速','Slow','យឺត')],[1,t('標準','Normal','ធម្មតា')],[2,t('快速','Fast','លឿន')]],s.difficulty).onchange=e=>{s.difficulty=+e.target.value;save()};
  ui();if(s.w)draw()
 }
 function jump(i){if(!modules[i])return;pause();if(body.hasAttribute('data-max'))expand();modules[i].go()}
 sign.onclick=e=>{if(e.metaKey||e.ctrlKey||e.shiftKey)return;e.preventDefault();jump(previous)};
 let pin=-1;
 function updateSign(i){
  i=(i+modules.length)%modules.length;if(previous===i||!modules[i])return;
  previous=i;sign.href=modules[i].href;set(q('.sign span'),modules[i].name);sign.title=modules[i].name;
  for(let [j,a] of Array.from(q('.links').children).entries())if(j===i)a.setAttribute('aria-current','step');else a.removeAttribute('aria-current')
 }
 function reset(){
  run=false;ready=true;finished=false;last=null;steerTime=0;pin=-1;previous=-1;
  Object.assign(s,{x:0,camX:0,target:0,d:0,time:0,speed:0,score:0,caught:0,combo:0,lean:0,blocked:0,hit:0,flash:0,next:span,stage:0,cars:[],orbs:[],seed:seeded(3211),batch:0});
  populate();ui();draw()
 }
 function populate(){
  // One traffic vehicle per wave. The lit route always leaves two lanes free.
  while(s.batch*60<s.d+155){
   let n=s.batch++,z=60*n,l=n===0?0:Math.floor(s.seed()*3)-1;
   if(n&&abs(l-s.lastLane)>1)l=0;
   s.lastLane=l;
   let other=l===0?(s.seed()<.5?1:-1):0;
   if(n===0)other=-1;
   for(let j=0;j<3;j++)s.orbs.push({x:l*lane,z:z+10+j*12});
   s.cars.push({x:other*lane,z:z+26,id:n%4,passed:false})
  }
 }
 function play(){
  if(finished)reset();
  if(s.mode==='stop'){if(s.stage>=modules.length)reset();s.mode='play';q('[name=mode]').value='play';save()}
  pin=-1;run=true;ready=false;last=null;ui();wake()
 }
 function pause(){run=false;last=null;cancelAnimationFrame(raf);raf=0;ui();draw()}
 function toggle(){if(run)pause();else play()}
 function move(step){
  if(s.mode==='stop'){pin=((pin<0?s.stage:pin)+step+modules.length)%modules.length;draw();return}
  if(finished)return;
  if(!run)play();
  s.target=clamp(s.target+step,-1,1);steerTime=s.time+1.75
 }
 function tick(dt){
  s.time+=dt;s.blocked=max(0,s.blocked-dt);s.hit=max(0,s.hit-dt);s.flash=max(0,s.flash-dt);
  let tour=s.mode==='tour',goal=[18,26,36][s.difficulty]*(1+.018*s.stage)*(s.blocked>0?.42:1);
  s.speed=mix(s.speed,goal,1-Math.exp(-3.6*dt));let dist=s.speed*dt;s.d+=dist;
  if(tour&&steerTime<s.time){
   let c=s.cars.find(c=>c.z>s.d-1.6&&c.z<s.d+max(13,s.speed*.85)),n=s.orbs.find(o=>o.z>s.d+2);
   if(n&&(!c||n.x!==c.x))s.target=n.x/lane;
   if(c&&s.target*lane===c.x)s.target=c.x===0?1:0
  }
  let old=s.x;s.x=mix(s.x,s.target*lane,1-Math.exp(-6.7*dt));s.camX=mix(s.camX,s.x*.74,1-Math.exp(-8*dt));
  s.lean=mix(s.lean,clamp((s.x-old)/dt*.053+curve(s.d,13)*.044,-.58,.58),1-Math.exp(-9*dt));
  for(let c of s.cars){
   c.z+=dist*.22;
   if(!c.passed&&c.z-s.d<2.34&&abs(c.x-s.x)<1.34){
    c.passed=true;s.blocked=1.25;s.hit=.58;s.combo=0;
    s.score=max(0,s.score-60)
   }
   if(c.z<s.d-1.9&&!c.passed){c.passed=true;s.score+=25}
  }
  s.cars=s.cars.filter(c=>c.z>s.d-4);
  s.orbs=s.orbs.filter(o=>{
   if(o.z-s.d<.95&&abs(o.x-s.x)<1.04){s.combo=min(5,s.combo+1);s.caught++;s.score+=s.combo*15;s.flash=.36;return false}
   if(o.z<s.d-.35){s.combo=0;return false}return true
  });
  populate();
  if(s.d>=s.next){
   s.stage++;s.next+=span;s.score+=100;
   if(!tour&&s.stage>=modules.length){finished=true;run=false;s.stage=modules.length-1}
   if(!tour&&s.score>scoreBest){scoreBest=s.score;save()}
   ui()
  }
 }
 function draw(){
  if(!s.w||!modules.length||dead)return;
  let {w,h,d,day}=s;
  g.setTransform(dpi,0,0,dpi,0,0);g.clearRect(0,0,w,h);
  if(renderer)renderer.draw(s);else fallback(g,s);
  g.globalCompositeOperation='lighter';
  for(let c of s.cars)if(c.z-d>2.7&&c.z-d<58){
   for(let side of [-1,1]){
    let [x,y,k]=project(s,c.x+side*.65,.79,c.z-d-1.86);flare(g,x,y,k*.68,'#ff153a',day?.35:.83)
   }
  }
  for(let o of s.orbs)if(o.z-d>1&&o.z-d<62){
   let [x,y,k]=project(s,o.x,.91+.084*sin(o.z+s.time*3),o.z-d);flare(g,x,y,k*.93,'#25faff',day?.2:.39)
  }
  if(!day){
   for(let i=Math.ceil((d-7)/18);i*18+7-d<67;i++)for(let side of [-1,1]){
    let [x,y,k]=project(s,side*4.83,6.28,i*18+7-d);flare(g,x,y,1.74*k,'#a1e6ff',.63)
   }
  }
  let [x,y,k]=project(s,s.x+sin(s.lean)*.93,.94,-.82);
  flare(g,x,y,.57*k,'#ff0527',day?.46:.86);
  g.globalCompositeOperation='source-over';
  if(s.hit>0){g.strokeStyle='rgba(255,40,78,'+s.hit+')';g.lineWidth=14;g.strokeRect(0,0,w,h)}
  let i=pin<0?s.stage%modules.length:pin;
  updateSign(i);set(q('.sign i'),pin>=0?num(i+1):Math.ceil(s.next-d)+'m');
  set(q('.badge'),num(i+1)+' / '+num(modules.length));set(q('.power b'),s.caught);set(q('.meter b'),Math.round(s.speed*3.6));
  set(q('.score small'),s.combo>1?'×'+s.combo:'PTS');set(q('.score span'),String(s.score).padStart(5,'0'));
  q('.progress i').style.transform='scaleX('+(finished?1:(s.d%span)/span)+')';
  let msg=s.hit>0?t('碰撞  −60','Impact  −60','ប៉ះ  −60'):s.flash>0?'+'+15*s.combo:!run&&!ready&&s.mode!=='stop'?t('已暫停','Paused','ផ្អាក'):'';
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
 op('go').onclick=toggle;op('reset').onclick=reset;op('close').onclick=close;op('full').onclick=expand;
 op('left').onclick=()=>move(-1);op('right').onclick=()=>move(1);q('.cover button').onclick=play;
 on(scene,'pointerdown',e=>{if(e.target.closest('a,button'))return;scene.focus({preventScroll:true});tapX=e.clientX;tapY=e.clientY});
 on(scene,'pointercancel',()=>tapX=null);
 on(scene,'pointerup',e=>{
  if(tapX===null||e.target.closest('a,button'))return;
  let dx=e.clientX-tapX,dy=e.clientY-tapY;tapX=null;
  if(abs(dx)>24&&abs(dx)>abs(dy))move(dx<0?-1:1);
  else if(abs(dx)<7&&abs(dy)<7)toggle()
 });
 on(root,'keydown',e=>{
  if(body.hidden||!body.contains(e.target)||e.target.closest('input,select'))return;
  if(e.key==='Escape'){if(body.hasAttribute('data-max'))expand();else pause();return}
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
  dead=true;cancelAnimationFrame(raf);ro.disconnect();io.disconnect();watch.disconnect();abort.abort();
  if(body.hasAttribute('data-max'))expand();
  renderer?.dispose()
 }}
};
})();
