/* 20261209: pause once on migration; retain all settings and subsequent manual changes. */
(function(){try{const k='ac_hra_visual_settings_v1',m=k+'_pause_20261209';if(!localStorage.getItem(m)){const p=JSON.parse(localStorage.getItem(k)||'{}')||{};p.on=false;localStorage.setItem(k,JSON.stringify(p));localStorage.setItem(m,'1')}}catch(_){}})();
/* AC HRA UI 動效 v5（2026-11-22 起；11-23 加第 8 項：標題列融合調色盤＋手機精簡）
   1 懸停回饋（按鈕）  2 游標聚光燈（深色卡片網格）  3 3D 傾斜（首頁模組卡、KPI 卡）
   4 導覽列吸頂（桌機、且頁面沒有其他吸頂列才啟用）  5 回到頂部按鈕
   原則：只加效果，不改任何現有結構、事件、資料。
   - 按鈕上移用獨立的 translate 屬性，不碰 transform（不會和既有定位或卡片傾斜衝突）
   - 聚光燈是一層蓋在畫面上的固定圖層（pointer-events:none），不往網格裡塞元素
   - 大型內容卡（裡面有表格、表單）不傾斜；觸控裝置不啟用懸停／傾斜／聚光燈
   - 滑鼠與捲動都用 requestAnimationFrame 節流；尊重「減少動態效果」系統設定
   關閉方式：網址加 ?fx=off，或 localStorage.ac_ui_fx='off' */
(function(){
  'use strict';
  if(window.__acUiFx)return;window.__acUiFx=1;
  try{if(/[?&]fx=off/.test(location.search)||localStorage.getItem('ac_ui_fx')==='off')return;}catch(e){}
  var fine=window.matchMedia&&matchMedia('(hover:hover) and (pointer:fine)').matches&&(()=>{try{return JSON.parse(localStorage.getItem('ac_hra_visual_settings_v1')||'{}').on===true}catch(_){return false}})();
  var calm=window.matchMedia&&matchMedia('(prefers-reduced-motion:reduce)').matches;
  var TILT='.mod-btn,.kpi,a.card,.mod-card,.tool-card,[data-fx="tilt"]';
  var BTN='button,.btn,a.btn,[role="button"],input[type="button"],input[type="submit"]';
  var NOBTN=':not(:disabled):not(.fx-tilt):not(.tab):not(.hra-tab):not([role="tab"]):not([class*="navbtn"]):not(.fx-top):not([data-fx="off"])';

  var css='';
  /* ── 7 卡片互動微變色（2026-11-22 Paul）──
     小卡片（模組卡、KPI、統計格）四色輪替：淺藍／淺綠／粉紅／粉橘。用「內陰影疊一層 12% 色光」的方式上色，
     淺色主題看起來是柔和淺色，深色主題就是色光疊加，文字對比不變，也不會蓋掉卡片原本的底色或漸層。
     電腦：@media(hover:hover) 才有 :hover，150ms 漸變。手機：不用 :hover（不會卡色），手指按下 :active 立刻變色、放開恢復。 */
  var CARD='.mod-btn,.kpi,a.card,.mod-card,.tool-card,.stat-item,.hstat,.kn-n,[data-fx="tilt"],[data-fx="card"]';
  var PAL=['59,130,246','16,185,129','236,72,153','249,115,22'];
  function tintRule(state){return PAL.map(function(c,i){return CARD.split(',').map(function(x){return x+':nth-child(4n+'+(i+1)+')'+state;}).join(',')+'{box-shadow:inset 0 0 0 999px rgba('+c+',.12),0 4px 14px rgba('+c+',.18)!important;border-color:rgba('+c+',.55)!important}';}).join('');}
  css+=CARD+'{transition:box-shadow .15s ease-out,border-color .15s ease-out,transform .3s ease-out;-webkit-tap-highlight-color:transparent}';
  css+='@media (hover:hover){'+tintRule(':hover')+'}';
  css+='@media (hover:none){'+CARD.split(',').map(function(x){return x+':active';}).join(',')+'{transition-duration:0s}'+tintRule(':active')+'}';
  try{document.addEventListener('touchstart',function(){},{passive:true});}catch(e){}      /* 讓 iOS 也有 :active */
  if(fine){
    css+=BTN.split(',').map(function(s){return s+NOBTN;}).join(',')+'{transition:translate .15s ease-out,box-shadow .15s ease-out,filter .15s ease-out;cursor:pointer}';
    css+=BTN.split(',').map(function(s){return s+NOBTN+':hover';}).join(',')+'{translate:0 -2px;box-shadow:0 6px 16px rgba(15,23,42,.22);filter:brightness(.92)}';
    css+='.fx-tilt{transition:transform .3s ease-out,box-shadow .15s ease-out,border-color .15s ease-out;will-change:transform;cursor:pointer}.fx-tilt.fx-on{transition:transform .08s linear,box-shadow .15s ease-out,border-color .15s ease-out}';
    css+='.fx-lit{outline:1px solid rgba(255,255,255,calc(var(--fx-glow,0)*.55));outline-offset:-1px}';
    css+='#fx-spot{position:fixed;inset:0;pointer-events:none;z-index:40;opacity:0;transition:opacity .2s ease-out;background:radial-gradient(240px circle at var(--fx-x,-999px) var(--fx-y,-999px),rgba(255,255,255,.15),rgba(255,255,255,0) 100%)}#fx-spot.on{opacity:1}';
  }
  css+='.fx-nav{position:sticky!important;top:0;z-index:60;transition:padding .2s ease,background-color .2s ease,box-shadow .2s ease,min-height .2s ease}';
  css+='.fx-nav.fx-stuck{-webkit-backdrop-filter:blur(12px);backdrop-filter:blur(12px);box-shadow:0 1px 10px rgba(15,23,42,.14);padding-top:var(--fx-pt)!important;padding-bottom:var(--fx-pb)!important}';
  css+='.fx-top{position:fixed;right:24px;bottom:24px;width:48px;height:48px;border-radius:50%;border:0;z-index:70;background:#0f172a;color:#fff;font-size:20px;line-height:48px;text-align:center;padding:0;cursor:pointer;box-shadow:0 4px 14px rgba(15,23,42,.3);opacity:0;visibility:hidden;transform:translateY(8px);transition:opacity .25s ease,transform .25s ease,visibility .25s}';
  css+='.fx-top.on{opacity:.92;visibility:visible;transform:none}.fx-top.on:hover{transform:translateY(-3px);opacity:1}';
  if(calm)css+='.fx-tilt,.fx-nav,.fx-top{transition:none!important}';
  var st=document.createElement('style');st.id='ac-ui-fx';st.textContent=css;document.head.appendChild(st);

  /* ── 顏色判斷 ── */
  function rgb(s){var m=String(s||'').match(/rgba?\(([^)]+)\)/);if(m){var p=m[1].split(/[,\s/]+/).map(parseFloat);if(p.length>3&&p[3]<0.05)return null;return p.slice(0,3);}m=String(s||'').match(/#([0-9a-f]{6})/i);return m?[parseInt(m[1].slice(0,2),16),parseInt(m[1].slice(2,4),16),parseInt(m[1].slice(4,6),16)]:null;}
  function bgOf(el){for(;el&&el.nodeType===1;el=el.parentElement){var c=getComputedStyle(el),g=c.backgroundImage&&c.backgroundImage!=='none'?rgb(c.backgroundImage):null;if(g)return g;var b=rgb(c.backgroundColor);if(b)return b;}return [255,255,255];}
  function dark(c){return (0.2126*c[0]+0.7152*c[1]+0.0722*c[2])/255<0.4;}

  /* ── 3 傾斜 ＋ 2 聚光燈 ── */
  function tiltable(el){
    if(el.dataset.fx==='off'||el.closest('[data-fx="off"]'))return false;
    if(el.querySelector('table,input,select,textarea,canvas'))return false;      /* 內容卡不傾斜 */
    var r=el.getBoundingClientRect();if(r.width<60||r.height<36||r.width>560||r.height>320)return false;
    /* 卡片自己原本只有「上移」這類位移的懸停效果時，改由傾斜接手（兩者不疊加） */
    var t=getComputedStyle(el).transform;return !t||t==='none'||el.classList.contains('fx-tilt')||/^matrix\(1, 0, 0, 1, /.test(t);
  }
  if(fine&&!calm){
    var spot=document.createElement('div');spot.id='fx-spot';(document.body||document.documentElement).appendChild(spot);
    var mx=0,my=0,cur=null,grid=null,lit=[],tick=false;
    function leave(){if(cur){cur.classList.remove('fx-on');cur.style.transform='';cur=null;}}
    function unlit(){lit.forEach(function(c){c.classList.remove('fx-lit');c.style.removeProperty('--fx-glow');});lit=[];spot.classList.remove('on');grid=null;}
    function frame(){
      tick=false;
      var el=document.elementFromPoint(mx,my),card=el&&el.closest?el.closest(TILT):null;
      if(card&&!tiltable(card))card=null;
      if(card!==cur){leave();if(card){cur=card;card.classList.add('fx-tilt');void card.offsetWidth;card.classList.add('fx-on');}}
      if(cur){var r=cur.getBoundingClientRect(),px=(mx-r.left)/r.width-.5,py=(my-r.top)/r.height-.5;
        cur.style.transform='perspective(1000px) rotateX('+(-py*16).toFixed(2)+'deg) rotateY('+(px*16).toFixed(2)+'deg) scale(1.02)';}
      /* 聚光燈：游標在「深色背景的卡片群」上才亮 */
      var g=null,any=el&&el.closest?el.closest(TILT):null;
      if(any&&any.parentElement&&any.parentElement.querySelectorAll(':scope > '+TILT.split(',').join(',:scope > ')).length>=2)g=any.parentElement;
      else if(el&&el.querySelectorAll&&el.children.length>=2&&el.querySelectorAll(':scope > '+TILT.split(',').join(',:scope > ')).length>=2)g=el;
      if(g&&!dark(bgOf(g)))g=null;
      if(g!==grid){unlit();grid=g;}
      if(grid){
        var gr=grid.getBoundingClientRect();
        spot.style.clipPath='inset('+Math.max(0,gr.top)+'px '+Math.max(0,innerWidth-gr.right)+'px '+Math.max(0,innerHeight-gr.bottom)+'px '+Math.max(0,gr.left)+'px)';
        spot.style.setProperty('--fx-x',mx+'px');spot.style.setProperty('--fx-y',my+'px');spot.classList.add('on');
        lit=[].slice.call(grid.querySelectorAll(':scope > '+TILT.split(',').join(',:scope > ')));
        lit.forEach(function(c){var r=c.getBoundingClientRect(),dx=Math.max(r.left-mx,0,mx-r.right),dy=Math.max(r.top-my,0,my-r.bottom),d=Math.sqrt(dx*dx+dy*dy);
          c.classList.add('fx-lit');c.style.setProperty('--fx-glow',Math.max(0,1-d/240).toFixed(2));});
      }
    }
    document.addEventListener('mousemove',function(e){mx=e.clientX;my=e.clientY;if(!tick){tick=true;requestAnimationFrame(frame);}},{passive:true});
    document.addEventListener('mouseleave',function(){leave();unlit();});
    window.addEventListener('blur',function(){leave();unlit();});
  }

  /* ── 4 吸頂 ＋ 5 回頂 ── */
  var scroller=null,nav=null,navOk=false,stuck=false,topBtn=null,sTick=false;
  function sy(){return scroller?scroller.scrollTop:(window.pageYOffset||document.documentElement.scrollTop||0);}
  function vh(){return scroller?scroller.clientHeight:window.innerHeight;}
  function initNav(){
    if(innerWidth<900)return;                                   /* 手機／窄螢幕不吸頂：頭列會佔掉太多畫面 */
    var c=document.querySelector('body > header, body > .header, body > .hdr, body > .topbar, .wrap > .portal-hdr, body > nav');
    if(!c)return;
    var cs=getComputedStyle(c);if(cs.position==='sticky'||cs.position==='fixed')return;   /* 已經吸頂的不動 */
    var r=c.getBoundingClientRect();if(r.height>110||r.top+sy()>40)return;
    /* 頁面已有別的吸頂列（分頁列等）就不做，避免兩條疊在一起 */
    var others=[].slice.call(document.querySelectorAll('body *')).slice(0,400).some(function(e){if(e===c||c.contains(e))return false;var s=getComputedStyle(e);return (s.position==='sticky'||s.position==='fixed')&&parseFloat(s.top)<=8&&e.offsetHeight>20&&e.offsetHeight<140&&e.offsetWidth>innerWidth*.5&&!e.closest('table')&&s.display!=='none'&&s.visibility!=='hidden'&&e.id!=='fx-spot';});
    if(others)return;
    for(var p=c.parentElement;p&&p!==document.body;p=p.parentElement){var o=getComputedStyle(p);if(/(auto|scroll|hidden)/.test(o.overflowY)&&p!==scroller)return;}
    nav=c;navOk=true;
    var pt=parseFloat(cs.paddingTop)||0,pb=parseFloat(cs.paddingBottom)||0,cut=Math.max(0,Math.min(8,(r.height-64)/2));
    c.style.setProperty('--fx-pt',Math.max(2,pt-cut)+'px');c.style.setProperty('--fx-pb',Math.max(2,pb-cut)+'px');
    c.classList.add('fx-nav');
    var hasImg=cs.backgroundImage&&cs.backgroundImage!=='none',col=rgb(cs.backgroundColor);
    c.__fxBg=hasImg?null:(col?'rgba('+col.join(',')+',.82)':(dark(bgOf(c))?'rgba(15,23,42,.78)':'rgba(255,255,255,.82)'));
  }
  function onScroll(){
    sTick=false;var y=sy();
    if(navOk){var want=stuck?y>56:y>80;if(want!==stuck){stuck=want;nav.classList.toggle('fx-stuck',stuck);if(nav.__fxBg)nav.style.backgroundColor=stuck?nav.__fxBg:'';}}
    if(topBtn){
      if(y>vh()){   /* 右下角如果已經有別的浮動按鈕，往上讓開 */
        if(!topBtn.classList.contains('on')){var hit=document.elementsFromPoint(innerWidth-48,innerHeight-48).filter(function(e){return e!==topBtn&&getComputedStyle(e).position==='fixed'&&e.id!=='fx-spot';})[0];topBtn.style.bottom=hit?Math.min(innerHeight-hit.getBoundingClientRect().top+12,220)+'px':'24px';}
        topBtn.classList.add('on');
      }else topBtn.classList.remove('on');
    }
  }
  function req(){if(!sTick){sTick=true;requestAnimationFrame(onScroll);}}
  function toTop(){
    var from=sy(),t0=null;if(calm||from<=0){scroller?scroller.scrollTop=0:window.scrollTo(0,0);return;}
    function step(ts){if(t0===null)t0=ts;var k=Math.min(1,(ts-t0)/500),e=1-Math.pow(1-k,3),v=Math.round(from*(1-e));scroller?scroller.scrollTop=v:window.scrollTo(0,v);if(k<1)requestAnimationFrame(step);}
    requestAnimationFrame(step);
  }
  function init(){
    topBtn=document.createElement('button');topBtn.type='button';topBtn.className='fx-top';topBtn.setAttribute('aria-label','Back to top');topBtn.title='Top';topBtn.textContent='↑';
    topBtn.addEventListener('click',toTop);document.body.appendChild(topBtn);
    window.addEventListener('scroll',req,{passive:true});
    /* 有些頁面是內層容器在捲：第一次抓到大的捲動容器就改盯它 */
    document.addEventListener('scroll',function(e){var t=e.target;if(t&&t.nodeType===1&&t!==scroller&&t.clientHeight>=innerHeight*.7&&t.scrollHeight>t.clientHeight+40&&t.clientWidth>=innerWidth*.6){scroller=t;}req();},{passive:true,capture:true});
    setTimeout(function(){try{initNav();}catch(e){}req();},600);
  }
  /* ── 6 回平台選單（2026-11-22 Paul：每頁最上面一條，不用退出再進來）── */
  function homeBar(){
    var path=location.pathname,pay=/\/ac-hra-pay\//.test(path),file=path.split('/').pop()||'index.html';
    if(document.getElementById('fx-home'))return;
    if(pay?/^(index\.html)?$/.test(file):/^hra_portal_v2\.html$/.test(file))return;      /* 選單頁自己不用 */
    if(!pay&&!/\/ac-hra-portal\//.test(path))return;
    var href=pay?'./index.html':'./hra_portal_v2.html',name=pay?'HRA-PAY':'HRA Portal';
    var a=document.createElement('a');a.id='fx-home';a.href=href;a.setAttribute('data-fx','off');
    __fxPlaceHome(a,name);
  }
/* 2026-11-24 Paul：回平台選單改成 🏠 小圖示（＋名稱）跟 ‹ 箭頭，放在上方標題列 logo 旁邊，不再佔一整條 */
  function __fxPlaceHome(a,name){
 a.innerHTML='<span style="font-size:15px;line-height:1">‹</span><span style="font-size:15px;line-height:1">🏠</span><b>'+name+'</b>';
 a.title='回 '+name+' 選單 Back to menu';
 var base='font:700 12px/1 system-ui,"Noto Sans TC",sans-serif;text-decoration:none;display:inline-flex;align-items:center;gap:4px;padding:6px 10px;border-radius:999px;white-space:nowrap;flex:none;';
 var light='color:#0f172a;background:#fff;border:1px solid rgba(15,23,42,.18);box-shadow:0 1px 4px rgba(15,23,42,.12);',dark='color:#fff;background:rgba(255,255,255,.16);border:1px solid rgba(255,255,255,.35);';
 function lum(c){var m=String(c||'').match(/[\d.]+/g);if(!m||m.length<3||(m.length>3&&+m[3]<.5))return null;return (0.2126*m[0]+0.7152*m[1]+0.0722*m[2])/255}
 function bgL(el){while(el&&el!==document.documentElement){var cs=getComputedStyle(el),l=lum(cs.backgroundColor);if(l===null&&/gradient/.test(cs.backgroundImage)){var g=cs.backgroundImage.match(/rgba?\([^)]+\)/);l=g&&lum(g[0])}if(l!==null)return l;el=el.parentElement}return 1}
 var W=innerWidth,hdr=null,c=document.querySelectorAll('header,.header,.hdr,.top,.topbar,#topbar,.app-header,.ct-apphead,.hd,.head,.appbar,.app-bar');
 for(var i=0;i<c.length&&!hdr;i++){var r=c[i].getBoundingClientRect(),cs=getComputedStyle(c[i]);if(cs.display!=='none'&&r.width>=W*.6&&r.top<120&&r.height>=28&&r.height<260)hdr=c[i]}
 var spot=null;
 if(hdr){var hr=hdr.getBoundingClientRect(),y=hr.top+Math.min(hr.height/2,40),x=hr.left+Math.min(30,hr.width*.05);
  /* 找左上角那塊（logo／VRT／標題）→ 放在它前面 */
  var p=document.elementFromPoint(Math.max(x,4),Math.max(y,4));
  if(p&&hdr.contains(p)&&p!==hdr){while(p.parentElement&&p.parentElement!==hdr){var ps=getComputedStyle(p.parentElement);if(/flex|grid/.test(ps.display)&&!/column/.test(ps.flexDirection))break;p=p.parentElement}spot=p}
  else{var f=hdr.firstElementChild;while(f&&/^(SCRIPT|STYLE)$/.test(f.tagName))f=f.nextElementSibling;spot=f}}
 if(spot&&spot.parentElement){var pd=getComputedStyle(spot.parentElement).display;a.style.cssText=base+(bgL(spot.parentElement)<.45?dark:light)+'margin-right:8px;'+(/flex|grid/.test(pd)?'':'vertical-align:middle;');spot.parentElement.insertBefore(a,spot);return true}
 a.style.cssText=base+light+'position:fixed;top:6px;left:6px;z-index:80;opacity:.95';document.body.appendChild(a);return false}

  /* ── 8 標題列融合調色盤＋手機精簡 v5（2026-11-23 Paul：調色盤選了顏色，上方深色標題列還是一塊深色融不進去 → 學 PSJERP 的做法）──
     融合：🎨 調色盤（PSJERP 的 music.js，整頁蓋一層色片）有選顏色時，把「淺色頁面上的深色標題列」改成淺底深字，
           色片蓋上去就跟下面的卡片同一個色調。白色（沒選色）時維持原本的深色標題列；整頁本來就是深色的首頁不動。
           只有「原本是白字、直接壓在標題列上」的字才改深色；本來有自己底色的按鈕（綠／黃／紅）保留原色。
     精簡：手機（≤700px）標題列收矮 —— 拿掉大圖示和副標、標題字縮小、按鈕縮小排成一列（可左右滑）、分頁列與日期列收緊。
     只動外觀，不碰事件與資料；Tailwind 白底標題列不處理。 */
  var H=document.documentElement,hdrs=[],hdrObs=[],hdrTimer=0,INK='#14202b';
  var HC='html.fx-pal .fx-hdk';
  css='';
  css+=HC+'{background:#e9eff4!important;background-image:none!important;color:'+INK+'!important;box-shadow:0 1px 0 #c5d0db!important;border-color:#c5d0db!important}';
  css+=HC+' .fx-ink{color:'+INK+'!important;text-shadow:none!important;-webkit-text-fill-color:currentColor!important}'+HC+' .fx-ink2{color:#566779!important;text-shadow:none!important}';
  css+=HC+' .fx-hb{background:#fff!important;background-image:none!important;border:1px solid #bccad7!important;color:'+INK+'!important;box-shadow:none!important;text-shadow:none!important}';
  css+=HC+' .fx-hbd{border-color:#bccad7!important}'+HC+' .fx-hbg{background:rgba(20,32,43,.06)!important;background-image:none!important}';
  css+='html.fx-pal #fx-homebar{background:#dde6ee!important;box-shadow:0 1px 0 #c5d0db!important}html.fx-pal #fx-homebar #fx-home{color:'+INK+'!important}';
  css+='html.fx-pal #fx-home{color:#14202b!important;background:#fff!important;border-color:#bccad7!important;text-shadow:none!important}';
  css+='html.fx-nt *{transition:none!important;animation:none!important}';
  css+='@media (max-width:700px){#fx-homebar #fx-home{font-size:12px!important;padding:7px 10px!important}'+
    '.fx-hdr.fx-cp,.fx-hdr .fx-cp{padding-top:6px!important;padding-bottom:6px!important;min-height:0!important}'+
    '.fx-hdr .fx-hide{display:none!important}'+
    '.fx-hdr .fx-ttl{font-size:15px!important;line-height:1.25!important;margin:0!important;letter-spacing:0!important}'+
    '.fx-hdr .fx-cb{min-height:30px!important;height:auto!important;min-width:34px!important;padding:3px 8px!important;border-radius:8px!important}'+
    '.fx-hdr .fx-cb>span{font-size:15px!important}'+
    '.fx-hdr .fx-row{flex-wrap:nowrap!important;overflow-x:auto!important;scrollbar-width:none;gap:6px!important;margin-top:6px!important;-webkit-overflow-scrolling:touch}.fx-hdr .fx-row::-webkit-scrollbar{display:none}.fx-hdr .fx-row>*{flex:0 0 auto!important;width:auto!important;white-space:nowrap}'+
    '.tab-wrap .tabs{flex-wrap:nowrap!important}.tab-wrap .tab{padding:8px 11px!important;font-size:13px!important}'+
    '.period-bar{gap:6px!important;margin-top:8px!important}.period-bar .seg button{padding:6px 10px!important;font-size:13px!important}.period-bar .nav-btn{width:34px!important;height:34px!important;font-size:14px!important}.period-bar .control{height:34px!important;font-size:13px!important;padding:0 8px!important}'+
  '}';
  var st8=document.createElement('style');st8.id='ac-ui-fx-hdr';st8.textContent=css;document.head.appendChild(st8);
  function rgba(c){var m=String(c||'').match(/[\d.]+/g);if(!m||m.length<3)return null;return {r:+m[0],g:+m[1],b:+m[2],a:m.length>3?+m[3]:1};}
  function lumOf(o){return (0.2126*o.r+0.7152*o.g+0.0722*o.b)/255;}
  function bgOf(cs){var o=rgba(cs.backgroundColor);if(o&&o.a>=.5)return o;var im=cs.backgroundImage;if(im&&im!=='none'&&/gradient/.test(im)){var m=im.match(/rgba?\([^)]+\)/);var g=m&&rgba(m[0]);if(g&&g.a>=.5)return g;}return null;}
  function pageLight(){var b=bgOf(getComputedStyle(document.body))||bgOf(getComputedStyle(H));return !b||lumOf(b)>.6;}
  function findHdrs(){
    var out=[],sel='body>header,body>.header,body>.hdr,body>.top,body>.topbar,body>.app-header,body>.ct-apphead';
    var cand=[].slice.call(document.querySelectorAll(sel));
    [].slice.call(document.querySelectorAll('header,.header,.hdr,.top,.topbar,#topbar,.app-header')).slice(0,6).forEach(function(e){if(cand.indexOf(e)<0&&e.getBoundingClientRect().width>=window.innerWidth*.9)cand.push(e);});
    [].slice.call(document.body.children).slice(0,5).forEach(function(e){if(cand.indexOf(e)<0)cand.push(e);});
    cand.forEach(function(e){
      if(e.id==='fx-home'||e.id==='fx-homebar'||e.closest('#fx-homebar')||/^(SCRIPT|STYLE|LINK|NAV|MAIN)$/.test(e.tagName)||/\bbg-white\b/.test(e.className||''))return;
      var cs=getComputedStyle(e);if(cs.display==='none'||cs.position==='fixed')return;
      var r=e.getBoundingClientRect();if(r.top+window.scrollY>150||r.height>340||r.height<24)return;
      var bg=bgOf(cs);if(!bg||lumOf(bg)>=.42)return;      /* 只認深色標題列 */
      out.push(e);
    });
    return out;
  }
  function classify(h){
    var mobile=window.innerWidth<=700;
    var hcs=getComputedStyle(h);if(parseFloat(hcs.paddingTop)>8)h.classList.add('fx-cp');
    [].slice.call(h.querySelectorAll('*')).forEach(function(e){
      if(e.closest('#vmBox,#vmPanel,#vpPanel'))return;
      e.classList.remove('fx-ink','fx-ink2','fx-hb','fx-hbd','fx-hbg');      /* 每次重判（語言鈕換「選中」時底色會變）*/
      var cs=getComputedStyle(e),tag=e.tagName,ctl=/^(BUTTON|SELECT|INPUT|A)$/.test(tag);
      /* 這個元素的字是壓在誰的底色上：往上找到標題列為止 */
      var own=bgOf(cs),on=null,p=e;while(p&&p!==h){var b=p===e?own:bgOf(getComputedStyle(p));if(b){on=b;break;}p=p.parentElement;}
      var col=rgba(cs.color),light=col&&lumOf(col)>.6;
      if(!on&&light){
        var bgc=rgba(cs.backgroundColor),veil=bgc&&bgc.a>0&&bgc.a<.5;
        if(ctl&&(veil||parseFloat(cs.borderTopWidth)>0))e.classList.add('fx-hb');
        else{e.classList.add(col.a<.85?'fx-ink2':'fx-ink');if(veil)e.classList.add('fx-hbg');}
      }
      if(!e.classList.contains('fx-hb')&&parseFloat(cs.borderTopWidth)>0){var bc=rgba(cs.borderTopColor);if(bc&&bc.a>0&&lumOf(bc)>.75&&!on)e.classList.add('fx-hbd');}
      /* 手機精簡用的記號（只在 ≤700px 的樣式裡生效）*/
      var cls=String(e.className&&e.className.baseVal!=null?e.className.baseVal:e.className||'');
      if(parseFloat(cs.paddingTop)>8&&e.parentElement===h&&!ctl)e.classList.add('fx-cp');
      if(/logo/i.test(cls)&&!e.querySelector('button,select,input,a'))e.classList.add('fx-hide');
      if((tag==='H1'||tag==='H2'||/title/i.test(cls))&&!e.children.length&&parseFloat(cs.fontSize)>15)e.classList.add('fx-ttl');
      if((tag==='H1'||tag==='H2')&&e.children.length&&parseFloat(cs.fontSize)>15)e.classList.add('fx-ttl');
      if((tag==='P'||/(^|[-_ ])sub($|[-_ ])/i.test(cls))&&!e.querySelector('button,select,input,a')&&parseFloat(cs.fontSize)<=12.5&&!e.id)e.classList.add('fx-hide');
      if(tag==='BUTTON'&&e.getBoundingClientRect().height>33)e.classList.add('fx-cb');
      if(/flex/.test(cs.display)&&cs.flexWrap==='wrap'&&e.querySelectorAll(':scope>button').length>=4)e.classList.add('fx-row');
    });
  }
  function stickyFix(){
    var h=hdrs[0];if(!h)return;
    var n=h.nextElementSibling,k=0;
    while(n&&k++<3){var cs=getComputedStyle(n);if(cs.position==='sticky'&&(n.dataset.fxTop||parseFloat(cs.top)>=40)){n.dataset.fxTop=1;n.style.top=(getComputedStyle(h).position==='sticky'?h.offsetHeight:0)+'px';}n=n.nextElementSibling;}
  }
  function palState(){return !!document.getElementById('vpTint')||H.classList.contains('vp-dark');}
  var lightPg=true;
  function syncPal(){var on=palState()&&lightPg;if(H.classList.contains('fx-pal')!==on)H.classList.toggle('fx-pal',on);stickyFix();}
  function scanHdr(){
    if(!document.body)return;
    var had=H.classList.contains('fx-pal');H.classList.remove('fx-pal');H.classList.add('fx-nt');
    try{
      var light=lightPg=pageLight();
      findHdrs().forEach(function(h){if(hdrs.indexOf(h)<0){hdrs.push(h);h.classList.add('fx-hdr');if(light)h.classList.add('fx-hdk');
        try{var mo=new MutationObserver(function(){clearTimeout(hdrTimer);hdrTimer=setTimeout(scanHdr,200);});mo.observe(h,{childList:true,subtree:true,attributes:true,attributeFilter:['class']});hdrObs.push(mo);}catch(e){}}});
      hdrs.forEach(classify);
    }catch(e){}
    H.classList.remove('fx-nt');if(had)H.classList.add('fx-pal');
    syncPal();
    hdrObs.forEach(function(m){try{m.takeRecords();}catch(e){}});      /* 自己加的記號不算變動，免得一直重掃 */
  }
  function hdrBoot(){
    scanHdr();[600,1800,4000].forEach(function(ms){setTimeout(scanHdr,ms);});
    try{new MutationObserver(syncPal).observe(document.body,{childList:true});new MutationObserver(syncPal).observe(H,{attributes:true,attributeFilter:['class']});}catch(e){}
    window.addEventListener('resize',function(){clearTimeout(hdrTimer);hdrTimer=setTimeout(function(){stickyFix();},150);},{passive:true});
    try{if(window.ResizeObserver)new ResizeObserver(stickyFix).observe(hdrs[0]||document.body);}catch(e){}
  }
  function boot(){init();try{homeBar();}catch(e){}try{hdrBoot();}catch(e){}}
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',boot);else boot();
})();

/* HRA visual extension v20261204.1, read-only */
(function visual(){
'use strict';
const d=document,w=window,H=d.documentElement;if(w.HRAVisual||!location.pathname.includes('/ac-hra-portal/')||new URLSearchParams(location.search).get('hv')==='off')return;
const K='ac_hra_visual_settings_v1',D={on:false,speed:.25,depth:0,mode:'loop',seconds:10},reduce=matchMedia('(prefers-reduced-motion: reduce)');
function load(){try{const p=JSON.parse(localStorage.getItem(K)||'{}');return {on:p.on===true,speed:[.15,.25,.35,.5,.75,1,1.5,2].includes(p.speed)?p.speed:.25,depth:[0,1,2,3].includes(p.depth)?p.depth:0,mode:['loop','ambient','static'].includes(p.mode)?p.mode:'loop',seconds:[5,10,15,20,30,45,60,120].includes(p.seconds)?p.seconds:10}}catch(_){return {...D}}}
let p=load(),timer=0,settle=0,q=0;const active=()=>p.on&&!reduce.matches&&!d.hidden;const lang=()=>{try{const buttons=[...d.querySelectorAll('.lb')],i=buttons.findIndex(x=>x.classList.contains('on'));if(d.querySelector('.mod-grid')&&i>=0&&i<3)return ['zh','en','km'][i];const l=localStorage.getItem('ac_hra_lang')||H.lang||'zh';return l.startsWith('en')?'en':l.startsWith('km')?'km':'zh'}catch(_){return 'zh'}};const T=(z,e,k)=>lang()==='en'?e:lang()==='km'?k:z;const B=(z,e,k)=>lang()==='km'?k+' / '+e:z+' / '+e;
const css=`
.hv-control{display:inline-flex!important;align-items:center;gap:4px;border:1.5px solid #8195a9!important;border-radius:8px!important;padding:6px 9px!important;font:600 12px system-ui!important;background:#e8edf3!important;color:#183049!important;white-space:nowrap;cursor:pointer}
.hv-dialog{width:min(440px,92vw);max-height:85dvh;overflow:auto;border:2px solid #8195a9;border-radius:12px;padding:15px;background:#f3f7fa;color:#182b40;font:14px/1.5 system-ui}.hv-dialog::backdrop{background:#14233a88}.hv-dialog label{display:flex;justify-content:space-between;align-items:center;gap:8px;margin:10px 0}.hv-dialog select,.hv-dialog button{padding:6px 9px;border:1px solid #8195a9;border-radius:6px;background:white;color:#182b40;font:inherit}
.hv-net{margin:12px 0;padding:10px;border:2px solid #6387a9;border-radius:12px;background:#13253e;color:#edf8ff}.hv-net h3{font:700 14px system-ui;margin:0 0 5px}.hv-net p{font:11px system-ui;color:#b7cfe2}.hv-net svg{width:100%;max-height:370px;display:block}.hv-net a{cursor:pointer}
.hv-fill{position:relative;display:block;overflow:hidden;transform-origin:left}.hv-track{border:1px solid #91a2b5;box-sizing:border-box}
html[data-hv-depth="3"] .hv-net,html[data-hv-depth="3"] .hv-gender-row{box-shadow:0 5px 12px #13243e40,inset 0 1px 3px #ffffff50}html[data-hv-depth="3"] .hv-fill{box-shadow:inset 0 3px 4px #ffffff66,inset 0 -3px 4px #17243e55!important}
html[data-hv-depth="0"] :is(.hv-net,.hv-gender-row,.hv-fill){box-shadow:none!important}
html[data-hv-on="1"] .hv-play .hv-fill{animation:hv-grow clamp(1.4s,calc(.9s * var(--hv-time)),3.8s) cubic-bezier(.35,.05,.35,1) both}
html[data-hv-on="1"] .hv-play .hv-fill::after{content:"";position:absolute;inset:0;background:linear-gradient(100deg,transparent,#fff8,transparent);animation:none;opacity:0;pointer-events:none}
html[data-hv-on="1"] .hv-play .hv-wave{transform-box:fill-box;transform-origin:center;animation:hv-wave calc(3.4s * var(--hv-time)) infinite;animation-delay:var(--hv-delay,0s)}
html[data-hv-on="1"] .hv-play .hv-link{stroke-dasharray:4 8;animation:hv-link calc(5s * var(--hv-time)) linear infinite}
html[data-hv-on="1"] .hv-play .hv-node{transform-box:fill-box;transform-origin:center;animation:hv-node calc(1.25s * var(--hv-time)) both;animation-delay:var(--hv-delay,0s)}
html[data-hv-settled="1"] .hv-play *,html[data-hv-settled="1"] .hv-play *::after{animation:none!important}
.hv-counting{position:relative;color:transparent!important}.hv-counting::after{content:attr(data-hv-count);position:absolute;inset:0;color:var(--hv-ink);pointer-events:none;font:inherit;text-align:inherit}

.hv-music-footer{display:flex;gap:6px;margin-top:10px;padding:8px 0 2px;border-top:1px solid #cbd5e1;position:sticky;bottom:0;background:#fff;z-index:3}.hv-music-footer button{flex:1;border:1px solid #8295a9;border-radius:7px;padding:7px 3px;color:#14243a;background:#eef4f9;font:600 12px system-ui;cursor:pointer}
.hv-dialog{margin:auto!important;box-sizing:border-box}.hv-dialog label{flex-wrap:wrap}
.hv-period-graph{margin:10px 0 14px;padding:10px;border:1.5px solid #8098ab;border-radius:10px;background:var(--card,#f3f7fa);color:var(--text,#17283c)}.hv-period-graph h3{font:700 13px system-ui;margin:0 0 8px}.hv-status-track{display:flex;height:24px;border:1px solid #8496a9;border-radius:6px;overflow:hidden;background:#dfe6ec}.hv-status-track button{flex:none;padding:0;min-width:0;border:0;border-radius:0;color:#fff;background:var(--hv-color)!important;background-image:none!important;cursor:pointer}.hv-status-legend{display:flex;flex-wrap:wrap;gap:6px;margin-top:8px}.hv-status-legend button{border:1px solid #8ca0b2;border-radius:6px;padding:6px 8px;background:#f1f5fa;color:#14243a;font:600 11px system-ui;cursor:pointer}.hv-status-legend i{display:inline-block;width:10px;height:10px;border-radius:3px;margin-right:4px;background:var(--hv-color)!important}.hv-period-graph p{font-size:11px;margin:6px 0;color:inherit}
.hv-bar{position:relative;overflow:hidden;transform-origin:left}
html[data-hv-on="1"] .hv-play.hv-bar{animation:hv-grow calc(1.2s * var(--hv-time)) ease-out both}
html[data-hv-on="1"] .hv-play.hv-bar::after{content:"";position:absolute;inset:0;pointer-events:none;background:linear-gradient(105deg,transparent 15%,#fff8 50%,transparent 85%);animation:none;opacity:0}
html[data-hv-settled="1"] .hv-play.hv-bar,html[data-hv-settled="1"] .hv-play.hv-bar::after{animation:none!important}
html[data-hv-depth="3"] .hv-bar{box-shadow:inset 0 2px 3px #fff6,inset 0 -2px 3px #23344855!important}

@keyframes hv-grow{from{transform:scaleX(.08)}to{transform:scaleX(1)}}@keyframes hv-shine{0%,10%{transform:translateX(-110%)}80%,100%{transform:translateX(110%)}}@keyframes hv-wave{0%{transform:scale(.8);opacity:.7}100%{transform:scale(1.6);opacity:0}}@keyframes hv-link{to{stroke-dashoffset:-90}}@keyframes hv-node{from{opacity:.2;transform:scale(.7)}to{opacity:1;transform:scale(1)}}
@media(prefers-reduced-motion:reduce){.hv-play *,.hv-play *::after{animation:none!important}}
`;
const st=d.createElement('style');st.textContent=css;d.head.append(st);
const seen=new Set(),vis=new Set(),saved=new Map(),num=new Map(), signatures=new WeakMap();const NUM='.kpi-n,.stat-v,.hstat-v,.kpi-value,.kpi .value,.kpi .v,.kpi .kv,.stat-card .value,.stat-card .big';const BARS='.acpl-t > i,.bar-track > .bar-fill,.hv-status-track > button,.kn-bar-fill,.kn-br > i';
const getChart=x=>{try{return w.Chart?.getChart?.(x)||Object.values(w.Chart?.instances||{}).find(c=>c.canvas===x)}catch(_){return null}};
function chart(x){let c=getChart(x);if(!c||!active()||H.dataset.hvSettled==='1')return;try{let o=c.config?.options;if(!o)return;if(!saved.has(c))saved.set(c,o.animation);let old=saved.get(c);o.animation={...(old&&typeof old==='object'?old:{}),duration:Math.round(1100/p.speed),easing:'easeOutQuart'};c.stop?.();c.reset?.();c.update()}catch(_){}}
function restore(c){try{if(!saved.has(c))return;c.stop?.();c.config.options.animation=saved.get(c);if(c.canvas?.isConnected)c.update('none')}catch(_){}saved.delete(c)}
function clearNum(e){let s=num.get(e);if(s)cancelAnimationFrame(s.raf);num.delete(e);e.classList.remove('hv-counting');e.removeAttribute('data-hv-count');e.style.removeProperty('--hv-ink')}
function count(e){if(num.has(e)||e.children.length||H.dataset.hvSettled==='1')return;let f=e.textContent.trim();if(shownNumber.get(e)===f)return;shownNumber.set(e,f);if(!/^-?[\d,]+(?:\.\d+)?%?$/.test(f))return;let v=Number(f.replace(/[,%]/g,''));if(!Number.isFinite(v))return;let dec=(f.split('.')[1]||'').replace('%','').length,s={raf:0};num.set(e,s);e.style.setProperty('--hv-ink',getComputedStyle(e).color);e.dataset.hvCount=f;e.classList.add('hv-counting');let t0=0;const tick=t=>{if(!active()||!e.isConnected||e.textContent.trim()!==f){clearNum(e);return}if(!t0)t0=t;let a=Math.min(1,(t-t0)/(1300/p.speed));e.dataset.hvCount=(v*(1-(1-a)**3)).toLocaleString('en-US',{minimumFractionDigits:dec,maximumFractionDigits:dec})+(f.endsWith('%')?'%':'');if(a<1)s.raf=requestAnimationFrame(tick);else clearNum(e)};s.raf=requestAnimationFrame(tick)}
function play(x){if(!active()||H.dataset.hvSettled==='1'||x.closest('#kn-mask,[data-fx="off"],[role="dialog"]'))return;x.classList.add('hv-play');if(x.tagName==='CANVAS')chart(x);else if(x.matches(NUM))count(x)}
const io=typeof IntersectionObserver==='function'?new IntersectionObserver(es=>{for(const e of es)targetVisible.set(e.target,e.isIntersecting);for(const e of es)for(const x of targets.get(e.target)||[]){if(e.isIntersecting){if(vis.has(x))continue;vis.add(x);play(x)}else{if(!vis.delete(x))continue;x.classList.remove('hv-play');if(num.has(x))clearNum(x)}}},{threshold:0}):null;
const targets=new Map(),targetVisible=new WeakMap(),targetFor=new WeakMap(),shownNumber=new WeakMap();function attachVisual(x){const t=x.matches(BARS)&&x.parentElement?x.parentElement:x;let s=targets.get(t);if(!s){s=new Set();targets.set(t,s);io.observe(t)}s.add(x);targetFor.set(x,t);if(targetVisible.get(t)){vis.add(x);play(x)}}function detachVisual(x){const t=targetFor.get(x),s=targets.get(t);if(!s)return;s.delete(x);targetFor.delete(x);if(!s.size){io?.unobserve(t);targets.delete(t)}}
function watch(x){if(seen.has(x))return;seen.add(x);if(io)attachVisual(x);else{vis.add(x);play(x)}}
function portal(){if(w.VRTFiberHome)return;let grid=d.querySelector('.mod-grid');if(!grid)return;const old=d.querySelector('.hv-net');if(old){if(old.dataset.hvLang===lang())return;old.remove();}let links=[...grid.querySelectorAll('a.mod-btn[href]')];if(!links.length)return;const section=d.createElement('section');section.className='hv-net';section.dataset.hvLang=lang();section.dataset.fx='off';const h=d.createElement('h3');h.textContent=T('HRA 人事功能關聯網','HRA module network','បណ្ដាញមុខងារ HRA');const note=d.createElement('p');note.textContent=T('點選節點開啟原模組；動畫表示功能關聯，非即時同步訊號。','Select a node to open its module. Motion represents links, not live sync.','ចុចដើម្បីបើកមុខងារ');section.append(h,note);let ns='http://www.w3.org/2000/svg',make=(tag,attrs,parent)=>{let e=d.createElementNS(ns,tag);for(let [k,v] of Object.entries(attrs))e.setAttribute(k,String(v));parent.append(e);return e};let s=make('svg',{viewBox:'-35 -15 470 390',role:'group','aria-label':h.textContent},section),C=['#62baff','#46dfb1','#b7a0ff','#ffbb66','#ff8bb8','#45cbe4'],defs=make('defs',{},s);C.forEach((c,i)=>{let g=make('radialGradient',{id:'hv-g'+i},defs);make('stop',{offset:'0%','stop-color':c},g);make('stop',{offset:'100%','stop-color':'#1b3657'},g)});links.forEach((a,i)=>{let t=i*Math.PI*2/links.length-Math.PI/2,x=200+145*Math.cos(t),y=175+128*Math.sin(t),c=C[i%C.length];make('line',{x1:200,y1:175,x2:x,y2:y,stroke:c,'stroke-width':1.5,class:'hv-link'},s);let l=make('a',{href:a.getAttribute('href'),tabindex:0},s),g=make('g',{class:'hv-node',style:'--hv-delay:'+i*.08+'s'},l);make('circle',{cx:x,cy:y,r:19,fill:'none',stroke:c,class:'hv-wave',style:'--hv-delay:'+i*.25+'s'},g);make('circle',{cx:x,cy:y,r:17,fill:'url(#hv-g'+i%C.length+')',stroke:c,'stroke-width':2},g);let lab=a.querySelector('.mb-zh'),z=(lab?.dataset[lang()]||lab?.textContent||a.textContent).trim();l.setAttribute('aria-label',z);const tx=make('text',{x,y:y+30,fill:'#e9f6ff','text-anchor':'middle','font-size':z.length>12?9:11},g);z.split(/\s+\/\s+|／/).slice(0,3).forEach((v,j)=>make('tspan',{x,dy:j?12:0},tx).textContent=v);make('title',{},g).textContent=z});make('circle',{cx:200,cy:175,r:34,fill:'#244b72',stroke:'#94d8ff','stroke-width':2},s);make('text',{x:200,y:180,fill:'#fff','font-size':17,'font-weight':700,'text-anchor':'middle'},s).textContent='HRA';grid.before(section);watch(section)}
function place(){ensureMusic();let b=d.getElementById('hv-control');if(!b){b=d.createElement('button');b.id='hv-control';b.className='hv-control';b.type='button';b.dataset.fx='off';b.dataset.vt='off';b.onclick=settings}let text='⚙ '+B('特效','FX','ចលនា')+' '+(p.on?p.speed+'×':T('關','Off','បិទ'));if(b.textContent!==text)b.textContent=text;if(!b.isConnected||b.parentElement?.matches('#vmPanel,#vpPanel')){const box=d.querySelector('#vmBox');if(box?.parentElement&&!box.classList.contains('float'))box.after(b);else(d.querySelector('.portal-hdr,header,.hdr,.header,.topbar,.app-header')||d.body).append(b)}}
function ensureMusic(){for(const id of ['vmPanel','vpPanel']){const panel=d.getElementById(id);if(!panel||panel.hidden||panel.querySelector('.hv-music-footer'))continue;const row=d.createElement('div');row.className='hv-music-footer';row.innerHTML='<button type="button" data-hv-open>⚙ 特效 / Effects</button><button type="button" data-hv-done>完成 / Done</button>';panel.append(row)}}
d.addEventListener('click',e=>{const b=e.target.closest('[data-hv-open],[data-hv-done]');if(!b||!b.closest('#vmPanel,#vpPanel'))return;e.preventDefault();e.stopImmediatePropagation();b.closest('#vmPanel,#vpPanel').hidden=true;if(b.hasAttribute('data-hv-open'))settings()},true);
function settings(){let x=d.getElementById('hv-settings');if(!x){x=d.createElement('dialog');x.id='hv-settings';x.className='hv-dialog';d.body.append(x)}const op=(ar,v)=>ar.map(([k,n])=>'<option value="'+k+'" '+(String(k)===String(v)?'selected':'')+'>'+n+'</option>').join('');x.innerHTML='<h3>'+B('平台特效設定','Platform effects','ការកំណត់ចលនា')+'</h3><label>'+B('特效','Effects','ចលនា')+'<input id="hv-on" type="checkbox" '+(p.on?'checked':'')+'></label><label>'+B('速度','Speed','ល្បឿន')+'<select id="hv-speed">'+op([.15,.25,.35,.5,.75,1,1.5,2].map(n=>[n,n+'×']),p.speed)+'</select></label><label>3D '+B('深度','Depth','ជម្រៅ')+'<select id="hv-depth">'+op([[0,'0'],[1,'1'],[2,'2'],[3,B('3 深度','3 Deep','3')]],p.depth)+'</select></label><label>'+B('播放模式','Playback','របៀបចាក់')+'<select id="hv-mode">'+op([['loop',B('循環重播','Loop','ចាក់ឡើងវិញ')],['ambient',B('保留微動態','Ambient','ចលនាបន្ត')],['static',B('播完靜止','Static','ឈប់')]],p.mode)+'</select></label><label>'+B('重播間隔（秒）','Replay seconds','វិនាទី')+'<select id="hv-sec">'+op([5,10,15,20,30,45,60,120].map(n=>[n,n]),p.seconds)+'</select></label><p>'+T('全 HRA 分頁共用，重播不修改任何考勤資料。','Shared across HRA pages. Replay never edits attendance.','ប្រើរួមគ្រប់ទំព័រ')+'</p><button type="button" id="hv-reset">'+B('恢復預設','Reset defaults','កំណត់ឡើងវិញ')+'</button> <button type="button" id="hv-close">'+B('完成','Done','រួចរាល់')+'</button>';function save(){try{localStorage.setItem(K,JSON.stringify(p))}catch(_){}apply();cycle()}x.querySelectorAll('input,select').forEach(e=>e.onchange=()=>{p={on:x.querySelector('#hv-on').checked,speed:+x.querySelector('#hv-speed').value,depth:+x.querySelector('#hv-depth').value,mode:x.querySelector('#hv-mode').value,seconds:+x.querySelector('#hv-sec').value};save()});x.querySelector('#hv-reset').onclick=()=>{p={...D};save();settings()};x.querySelector('#hv-close').onclick=()=>x.close();if(!x.open)x.showModal()}
function scan(){if(!active()){place();return;}for(let x of seen)if(!x.isConnected){detachVisual(x);seen.delete(x);vis.delete(x);if(num.has(x))clearNum(x)}for(let c of saved.keys())if(!c.canvas?.isConnected)saved.delete(c);d.querySelectorAll(BARS).forEach(x=>{if(x.closest('#kn-mask,[data-fx="off"],[role="dialog"]'))return;x.classList.add('hv-bar');x.setAttribute('data-vt','off')});d.querySelectorAll('canvas,#genderBars,.hv-net,'+NUM+','+BARS).forEach(x=>{if(x.closest('#vmPanel,#vpPanel,.hv-dialog,#kn-mask,[data-fx="off"],[role="dialog"]'))return;const c=x.tagName==='CANVAS'?getChart(x):null;if(x.tagName==='CANVAS'&&!c)return;let sig=c?JSON.stringify([c.id,c.data.labels,c.data.datasets.map(y=>y.data)]):x.matches(NUM)?x.textContent.trim():x.matches(BARS)?(x.style.width||'')+'|'+(x.style.height||''):null;const was=signatures.get(x);signatures.set(x,sig);watch(x);if(was!==undefined&&was!==sig&&vis.has(x)&&active()){if(num.has(x))clearNum(x);x.classList.remove('hv-play');void x.offsetWidth;play(x)}});portal();place()}
function cycle(){if(!active())return;H.dataset.hvSettled='0';let xs=[...vis].filter(x=>x.isConnected&&!x.matches(NUM));xs.forEach(x=>{x.classList.remove('hv-play');if(num.has(x))clearNum(x)});void H.offsetWidth;xs.forEach(play);clearTimeout(settle);if(p.mode==='static')settle=setTimeout(()=>{H.dataset.hvSettled='1';for(let c of [...saved.keys()])restore(c)},Math.max(3000,1600/p.speed))}
function apply(){H.dataset.hvOn=active()?'1':'0';H.dataset.hvDepth=String(p.depth);H.style.setProperty('--hv-time',1/p.speed);clearInterval(timer);clearTimeout(settle);if(!active()){for(let x of seen){x.classList.remove('hv-play');if(num.has(x))clearNum(x)}for(let c of [...saved.keys()])restore(c)}else if(p.mode==='loop')timer=setInterval(cycle,p.seconds*1000);place()}
function queue(){if(q)return;q=setTimeout(()=>{q=0;scan()},180)}
w.HRAVisual={settings,replay:cycle,version:'20261204.2'};function boot(){apply();scan();cycle();new MutationObserver(rs=>{if(rs.some(r=>!((r.target.nodeType===1?r.target:r.target.parentElement)?.closest('#kn-mask'))&&(r.type==='attributes'||r.type==='characterData'||[...r.addedNodes,...r.removedNodes].some(n=>n.nodeType===1||n.nodeType===3))))queue()}).observe(d.body,{childList:true,subtree:true,characterData:true,attributes:true,attributeFilter:['hidden']});w.addEventListener('storage',e=>{if(e.key===K){p=load();apply();cycle()}});d.addEventListener('visibilitychange',()=>{apply();if(!d.hidden){scan();cycle()}});reduce.addEventListener?.('change',()=>{apply();cycle()});d.addEventListener('click',queue,{passive:true});d.addEventListener('change',queue,{passive:true});w.addEventListener('hra:langchange',queue);w.addEventListener('load',queue);setTimeout(queue,1200);}
if(d.readyState==='loading')d.addEventListener('DOMContentLoaded',boot,{once:true});else boot();
})();

/* VRT appearance v14 (Admin OS excluded) */
(function(){if(!/\/(?:ac-hra-pay|ac-hra-portal|ac-gascheck|ac-gas-sec|ac-ga-exp|ac-audit|vrt-prod|PSJHR)\//i.test(location.pathname)||window.VRTSurface14||document.querySelector('script[src*="vrt-surface-v14.js"]'))return;let x=document.createElement('script');x.src='https://saintdou-weng.github.io/ac-hra-pay/shared/vrt-surface-v14.js?v=20261229.stable1';x.defer=true;(document.head||document.documentElement).append(x)})();

/* Shared VRT display-only fold control; independent of motion preferences. */
(function(){if(!/^\/(?:ac-hra-pay|ac-hra-portal|ac-gascheck|ac-gas-sec|ac-ga-exp|ac-audit)\//i.test(location.pathname)||window.VRTSectionFold||document.querySelector('script[src*="vrt-section-fold-v1.js"]'))return;if(new URLSearchParams(location.search).has('qr'))return;const s=document.createElement('script');s.src='https://saintdou-weng.github.io/ac-admin/shared/vrt-section-fold-v1.js?v=20261212.2';s.defer=true;(document.head||document.documentElement).appendChild(s)})();

/* Shared one-time page entry; existing chart replay and platform preferences stay unchanged. */
(function(w,d){if(w.VRTPageEntrance||d.querySelector('script[data-vrt-page-entrance]'))return;var s=d.createElement('script');s.src='https://saintdou-weng.github.io/ac-admin/shared/vrt-page-entrance-v1.js?v=20261214.1';s.defer=true;s.setAttribute('data-vrt-page-entrance','1');(d.head||d.documentElement).appendChild(s)})(window,document);

/* Scoped compact toolbar on existing PSJ layouts. */
(()=>{const d=document,id='psj-compact-tools-loader-v1';if(window.top!==window.self||d.getElementById(id)||new URLSearchParams(location.search).has('qr'))return;const s=d.createElement('script');s.id=id;s.src='/ac-admin/shared/psj-compact-tools-v1.js?v=20261220.1';s.defer=true;(d.head||d.documentElement).append(s);})();
