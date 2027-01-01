/* AC HRA 考勤 Telegram 摘要 v6（2027-01-01）
   v6 Paul 2027-01-01：停工分「全停／半停」；停工那天只標示，不算出勤率（停工的人不能放進應到去除）；週／月／年的平均把停工日扣掉另外註明。
   v5 Paul：總覽一項一行、數字在前對齊；人車比、流失率各自一行；男女用 🚺（紫）🚹（藍）兩種顏色的圖示，不可換成同色。
   v5 Paul 11/25：各車縫組手機上一組一列（出勤/人數合欄、出勤率取整數）。
   v4 Paul：排列要整齊——入離明細、各部門、各車縫組都用「等寬數字在前、名稱在後」的表；車縫組後面加請假類型人數。
   v3 Paul：色標回到他定的 ≥92% 綠／≥88% 黃／<88% 紅；出勤率分含產假／不含產假；入離列出哪個職稱與本月累計（opt.monthDays）；車縫組一組一行列人數／出勤／出勤率。
   v2 Paul：不要過度簡化——補回應到／出勤／缺勤人數、各部門出勤人數與入離、各車縫組出勤率；人車比 🟢≤1.3 🟡≤1.8 🔴>1.8。
   Paul：學生產摘要——短、色條、色點、假別只留簡寫（AL/PL/SL/NP/ML…），數字正確就寫「已核對正確」。
   人車比＝全廠 ÷ 車工（1.6＝1 個車工配 0.6 個間接）。
   部門分組不重疊：全廠總計 → 部門小計（加總要等於全廠）→ 其下各組小計 ＋ 其餘。
   純函式：頁面和 GAS 都可用。輸入 days=[{date, rows:[當天所有列]}]，輸出 Telegram HTML。 */
(function(root){
  'use strict';
  var LV=[['al','AL'],['pl','PL'],['sl','SL'],['np','NP'],['bus','Bus'],['fl','FL'],['ml','ML'],['idle','Idle']];
  var WD={zh:['日','一','二','三','四','五','六'],en:['Sun','Mon','Tue','Wed','Thu','Fri','Sat']};
  function n(v){return Number(v)||0;}
  function esc(s){return String(s==null?'':s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;');}
  /* 英柬（enkm）：英文後面接高棉文；字典沒有的詞只出英文。語言只有 中文／English／中英／英柬，不單獨出柬文 */
  var KM={'Daily Attendance':'វត្តមានប្រចាំថ្ងៃ','Weekly Attendance':'វត្តមានប្រចាំសប្តាហ៍','Monthly Attendance':'វត្តមានប្រចាំខែ','Annual Attendance':'វត្តមានប្រចាំឆ្នាំ','Attendance':'អត្រាវត្តមាន','incl. maternity':'រួមទាំងច្បាប់មាតុភាព','excl. maternity':'មិនរាប់ច្បាប់មាតុភាព','Daily averages below':'ខាងក្រោមជាមធ្យមប្រចាំថ្ងៃ','Headcount':'ចំនួនបុគ្គលិក','Due':'ត្រូវមក','Present':'មកធ្វើការ','Full shutdown':'ផ្អាកទាំងស្រុង','Partial shutdown':'ផ្អាកមួយផ្នែក','Shutdown':'ផ្អាកការងារ','Closed':'បិទ','Absent':'អវត្តមាន','On leave':'សុំច្បាប់','no permission':'ឈប់គ្មានច្បាប់','Leave types':'ប្រភេទច្បាប់','F':'ស្រី','M':'ប្រុស','Sewers':'ជាងដេរ','Indirect':'មិនមែនជាងដេរ','Ratio':'សមាមាត្របុគ្គលិក/ជាងដេរ','slightly high':'ខ្ពស់បន្តិច','too high':'ខ្ពស់ពេក','Join':'ចូល','Resign':'ចេញ','Turnover':'អត្រាចេញ','Transfer':'ផ្លាស់ប្តូរ','Joined':'ចូលធ្វើការ','Resigned':'លាឈប់','Month to date':'សរុបខែនេះ','Net':'ចំនួនសុទ្ធ','Join / resign detail':'លម្អិតចូល / ចេញ','join / resign / unit':'ចូល / ចេញ / ផ្នែក','Sewers total':'ជាងដេរសរុប','Total':'សរុប','Period person-days':'ចំនួនថ្ងៃច្បាប់សរុប','Daily':'ប្រចាំថ្ងៃ','Weekly':'ប្រចាំសប្តាហ៍','Monthly':'ប្រចាំខែ','By department':'តាមផ្នែក','att./due · rate':'មក/ត្រូវមក · អត្រា','(daily avg)':'(មធ្យមប្រចាំថ្ងៃ)','Sewing lines':'ក្រុមដេរ','HC / att. / rate / leave':'ចំនួន / មក / អត្រា / ច្បាប់','Below 88%':'ក្រោម 88%','absent':'អវត្តមាន','Verified':'បានផ្ទៀងផ្ទាត់ត្រឹមត្រូវ','depts = factory':'ផ្នែកសរុប = រោងចក្រ','No data':'គ្មានទិន្នន័យ','Sewer':'ជាងដេរ','Other ':'ផ្សេងៗ ',' units':' ផ្នែក','excl. ML':'មិនរាប់ ML','Dept totals ≠ factory — check platform':'ផ្នែកសរុប ≠ រោងចក្រ — សូមពិនិត្យ'};
  function lab(lang,zh,en){if(lang==='enkm'){var k=KM[en]||KM[String(en).trim()];return k?en+' '+k:en;}return lang==='zh'?zh:(lang==='en'||lang==='km')?en:zh+' '+en;}
  function ttl(r){return n(r.m)+n(r.f);}
  function report(r){return ttl(r)-n(r.resign)+n(r.join)+n(r.ti)-n(r.to);}
  function leave(r){return n(r.al)+n(r.pl)+n(r.sl)+n(r.bus)+n(r.fl)+n(r.ml);}
  function clean(s){return String(s||'').replace(/小計|subtotal/gi,'').replace(/\s+/g,' ').trim();}
  /* Paul 定的標準（11/12 重申，不可自行提高）：≥92% 綠、88–92% 黃、<88% 紅 */
  function dot(rate){return rate==null?'⚪':rate>=0.92?'🟢':rate>=0.88?'🟡':'🔴';}
  function sq(rate){return rate==null?'⬜':rate>=0.92?'🟩':rate>=0.88?'🟨':'🟥';}
  /* 色條刻度 80%→100%（出勤率都在 9 成上下，從 0 畫起每天都一樣長，看不出差別） */
  function bar(rate,w){w=w||10;if(rate==null)return '';var k=Math.max(1,Math.round(Math.max(0,Math.min(1,(rate-0.8)/0.2))*w)),o='';for(var i=0;i<w;i++)o+=i<k?sq(rate):'⬜';return o;}
  function pc(v,d){return v==null||!isFinite(v)?'—':(v*100).toFixed(d==null?1:d)+'%';}
  function r1(v){return Math.round(v*10)/10;}
  function isSewingLine(r){
    if(r.isSubtotal||r.isGrand)return false;
    var line=String(r.line||'').trim(),lo=line.toLowerCase(),sect=String(r.sect||'').toLowerCase();
    if(ttl(r)<1)return false;
    if(/cutting|裁剪|qc|品管|quality.control|packing|包裝|成品|finishing|warehouse|倉庫|mechanic|機修|sample|樣品|marker|馬克|supervisor|組長|班長|line.leader|team.leader|leader|inspector|檢驗|pc|生管|ie|admin|行政|hr|ga|electrician|工務|others|其它|其他|cutter/i.test(lo))return false;
    if(/cutting|裁剪|qc|packing|包裝|warehouse|倉庫|mechanic|機修|sample|樣品|marker|品管/i.test(sect))return false;
    if(/garment\s+(line\s*)?[a-z]?\d+/i.test(lo)||/^apron\s+[a-z]\d+/i.test(lo)||/^(成衣|圍裙)\s*\d+\s*組/.test(line))return true;
    var b=line.replace(/\s*[/／].*$/,'').trim();
    if(/^line\s*0*\d+$/i.test(b)||/^l\s*0*\d+$/i.test(b))return true;
    return /sewing|garment|apron|車縫|成衣|圍裙/i.test(sect)&&/\d/.test(line);
  }
  /* ── 停工判定（頁面、摘要、GAS 共用這一份）──
     Paul 11/27 的規則：只看生產部門。生產部門上班 ≤5%（至少容許 2 人）＝全停 full；有停工但超過 5%＝半停 half。
     off＝全廠幾乎沒人來、又不是停工（放假）。三種都不算出勤率。
     SD＝已核對的停工日（2027-01-01，和 HRA-PAY 停工頁一致）：考勤表沒填「停工」欄、或那天根本沒有考勤表時用。 */
  var SD=[['2020-06-08','2020-08-08','half'],['2021-03-06','2021-03-31','half'],['2022-02-15','2022-06-20','half'],
    ['2023-09-09','2023-09-11','full'],['2023-09-15','2023-09-16','full'],['2023-09-22','2023-09-23','full'],['2023-09-29','2023-09-30','full'],['2023-10-06','2023-10-07','full'],['2023-10-18','2023-10-21','full'],['2023-10-23','2023-10-24','full'],['2023-10-27','2023-10-28','full'],['2023-11-03','2023-11-04','full'],['2023-11-10','2023-11-11','full'],['2023-11-17','2023-11-18','full'],['2023-11-24','2023-11-25','full'],
    ['2025-05-02','2025-05-03','full'],['2025-05-23','2025-05-24','full'],['2025-05-30','2025-05-31','full'],['2025-06-06','2025-06-07','full'],['2025-09-18','2025-09-19','half'],
    ['2026-07-04','2026-07-04','full'],['2026-07-11','2026-07-11','full'],['2026-07-17','2026-07-17','half'],['2026-07-18','2026-07-18','full'],['2026-07-24','2026-07-24','half'],['2026-07-25','2026-07-25','full'],['2026-12-01','2026-12-05','half'],['2026-12-14','2026-12-19','half']];
  var OFFDAY={'2025-09-25':1};   /* 考勤表記停工，但行事曆是調換假 → 放假 */
  var SDX=[];                    /* 頁面另外讀到的停工登記（HRA-PAY 停工頁），之後新登記的也認得 */
  function addStops(list){SDX=(list||[]).filter(function(x){return x&&x[0]&&x[1];});}
  /* shortOnly：沒有考勤表的日子只認 7 天內的短停工；長期停工（2020–2022）期間沒有考勤表的多半是國定假日，不算 */
  function regKind(date,shortOnly){var lng=function(x){return shortOnly&&(new Date(x[1]+'T00:00:00Z')-new Date(x[0]+'T00:00:00Z'))/864e5>7;};if(!date||new Date(date+'T00:00:00Z').getUTCDay()===0)return null;var i;for(i=0;i<SD.length;i++)if(date>=SD[i][0]&&date<=SD[i][1]){if(lng(SD[i]))return null;return SD[i][2];}for(i=0;i<SDX.length;i++)if(date>=SDX[i][0]&&date<=SDX[i][1]&&!lng(SDX[i]))return SDX[i][2]==='full'?'full':'half';return null;}
  function isProdSub(r){return !!r.isSubtotal&&(/^生產部$/.test(clean(r.dept))||(!clean(r.dept)&&/^生產部$/.test(clean(r.sect))));}
  function dayKind(rows,date){
    var g=(rows||[]).filter(function(r){return r.isGrand;})[0],rg=regKind(date);if(!g)return rg;
    var T=ttl(g),rep=report(g);if(!(T>0)||!(rep>0))return rg;
    var pres=n(g.att)/rep;
    if(OFFDAY[date])return 'off';
    if(n(g.idle)/T>=0.05||(rg&&pres<0.85)){var p=rows.filter(isProdSub)[0],full=p&&ttl(p)>0?n(p.att)<=Math.max(2,Math.round(ttl(p)*0.05)):pres<=0.08;return full?'full':'half';}
    if(n(g.att)>0&&pres<0.1)return 'off';
    return null;
  }
  /* 停工日裡的某一列（部門／各組）：那一組自己停了多少。沒停的組照常算出勤率。 */
  function rowKind(r,dk,noIdle){
    if(!dk)return null;if(dk==='off')return 'off';if(r.isGrand||isProdSub(r))return dk;
    var T=ttl(r),a=n(r.att),rep=report(r);if(!(T>0))return null;
    var stopped=noIdle?(rep>0&&a/rep<0.75):n(r.idle)/T>=0.15;if(!stopped||(rep>0&&a/rep>=0.85))return null;
    return a<=T*0.05||(T>=10&&a<=2)?'full':'half';
  }
  function noIdleDay(rows){return !(rows||[]).some(function(r){return n(r.idle)>0;});}
  /* 算出勤率用的分子、分母：停工的列不算；停工日照常上班的組，把零星停工的人從應到扣掉 */
  function rateParts(r,dk,noIdle){var k=rowKind(r,dk,noIdle);return k?{k:k,a:0,r:0}:{k:null,a:n(r.att),r:dk?Math.max(n(r.att),report(r)-n(r.idle)):report(r)};}
  function kindLab(lang,k,short){if(!k)return '—';if(short)return lang==='zh'||lang==='both'?{full:'全停',half:'半停',off:'放假'}[k]:{full:'FULL',half:'PART',off:'OFF'}[k];return k==='full'?lab(lang,'全停','Full shutdown'):k==='half'?lab(lang,'半停','Partial shutdown'):lab(lang,'放假','Closed');}
  /* 一段期間全部沒有可算出勤率的日子時，該寫什麼 */
  function mixKind(c){return c.half?'half':c.full?'full':c.off?'off':null;}
  function kindNote(lang,c){var o=[];if(c.full)o.push(lab(lang,'全停','Full shutdown')+' '+c.full+(lang==='zh'?' 天':' d'));if(c.half)o.push(lab(lang,'半停','Partial shutdown')+' '+c.half+(lang==='zh'?' 天':' d'));if(c.off)o.push(lab(lang,'放假','Closed')+' '+c.off+(lang==='zh'?' 天':' d'));return o.join(' · ');}
  /* 一天的不重疊分組 */
  function groupsForDay(rows){
    var grand=rows.filter(function(r){return r.isGrand;})[0];
    var subs=rows.filter(function(r){return r.isSubtotal&&ttl(r)>0;});
    var top=subs.filter(function(r){return clean(r.dept);}),sec=subs.filter(function(r){return !clean(r.dept)&&clean(r.sect);});
    var G=grand?ttl(grand):0,pick=[];
    if(G&&top.length&&top.length<=14){   /* 找加總＝全廠的部門小計組合（項目多的優先） */
      var best=null;for(var mask=1;mask<(1<<top.length);mask++){var s=0,c=[];for(var i=0;i<top.length;i++)if(mask&(1<<i)){s+=ttl(top[i]);c.push(top[i]);}if(s===G&&(!best||c.length>best.length))best=c;}
      pick=best||[];
    }
    var out=[];
    function mk(name,src,list){var o={name:name,m:0,f:0,att:0,join:0,resign:0,ti:0,to:0};LV.forEach(function(x){o[x[0]]=0;});(list||[src]).forEach(function(r){['m','f','att','join','resign','ti','to'].concat(LV.map(function(x){return x[0];})).forEach(function(k){o[k]+=n(r[k]);});});return o;}
    function minus(name,a,list){var o=mk(name,a);list.forEach(function(r){Object.keys(o).forEach(function(k){if(k!=='name')o[k]-=n(r[k]);});});return o;}
    if(!pick.length){ /* 沒有可用的部門小計：用各組小計，不保證加總 */
      sec.forEach(function(r){out.push(mk(clean(r.sect),r));});return {groups:out,grand:grand,exact:false};
    }
    var usedSec=false;
    pick.slice().sort(function(a,b){return ttl(b)-ttl(a);}).forEach(function(T){
      var tn=clean(T.dept);
      var secSum=sec.reduce(function(s,r){return s+ttl(r);},0);
      if(!usedSec&&sec.length&&secSum<=ttl(T)){   /* 最大的部門拆成各組 */
        usedSec=true;sec.forEach(function(r){out.push(mk(clean(r.sect),r));});
        var rest=minus(tn,T,sec);
        if(ttl(rest)>0){var cut=rows.some(function(r){return !r.isSubtotal&&!r.isGrand&&/cut|裁/i.test(r.line||'')&&ttl(r)>0;});rest.name=cut?'裁剪等 Cutting etc.':tn+' 其他';out.push(rest);}
        return;
      }
      /* 名字被包含的較小部門小計（行政中心 ⊂ 行政中心+辦公室人員） */
      var kid=top.filter(function(r){return r!==T&&pick.indexOf(r)<0&&ttl(r)<ttl(T)&&tn.indexOf(clean(r.dept))>=0&&clean(r.dept);})[0];
      if(kid){out.push(mk(clean(kid.dept),kid));var rest2=minus(tn.replace(clean(kid.dept),'').replace(/^[+＋/／\s]+/,'')||tn,T,[kid]);if(ttl(rest2)>0)out.push(rest2);}
      else out.push(mk(tn,T));
    });
    return {groups:out,grand:grand,exact:true};
  }
  /* 車縫組短名：Garment Line A12 → A12；Line 03 → L3；成衣 5 組 → 5 */
  function lineName(r){var s=String(r.line||'').replace(/\s*[/／].*$/,'').trim(),m;
    if((m=s.match(/(?:garment|apron)\s+(?:line\s*)?([a-z]?\d+)/i)))return (/^apron/i.test(s)?'AP ':'')+m[1].toUpperCase();
    if((m=s.match(/^(?:line|l)\s*0*(\d+)$/i)))return 'L'+m[1];
    if((m=s.match(/^(成衣|圍裙)\s*(\d+)\s*組/)))return (m[1]==='圍裙'?'AP ':'L')+m[2];
    return s||'—';}
  var EN={'車工':'Sewing','QC':'QC','包裝/成品':'Packing/FG','倉庫':'Warehouse','機修':'Mechanic','技術部':'Technical','行政中心':'Admin Center','辨公室人員':'Office','辦公室人員':'Office','生產部':'Production','裁剪等 Cutting etc.':'Cutting etc.'};
  /* 等寬對齊用：數字放前面（等寬），名稱放後面（一般字），中英文名稱長短不一也不會歪 */
  function padL(v,w){v=String(v);while(v.length<w)v=' '+v;return v;}
  function padR(v,w){v=String(v);while(v.length<w)v=v+' ';return v;}
  function leaveShort(o,div){div=div||1;return LV.filter(function(x){return r1(n(o[x[0]])/div)>0;}).map(function(x){return x[1]+r1(n(o[x[0]])/div);}).join(' ');}
  function gname(nm,lang){var e=EN[nm];if(nm==='裁剪等 Cutting etc.')return lang==='zh'?'裁剪等':lang==='both'?nm:'Cutting etc.';if(!e)return nm;return lang==='zh'?nm:(lang==='en'||lang==='km'||lang==='enkm')?e:(nm===e?nm:nm+' '+e);}
  function leaveCodes(o){return LV.filter(function(x){return r1(n(o[x[0]]))>0;}).map(function(x){return x[1]+' '+r1(n(o[x[0]]));}).join(' · ');}
  function sum(list,f){return list.reduce(function(s,x){return s+f(x);},0);}
  function build(opt){
    var lang=opt.lang||'both',mode=opt.mode||'daily',days=(opt.days||[]).filter(function(d){return (d.rows||[]).some(function(r){return r.isGrand;});});
    var title={daily:lab(lang,'考勤日報','Daily Attendance'),weekly:lab(lang,'考勤週報','Weekly Attendance'),monthly:lab(lang,'考勤月報','Monthly Attendance'),yearly:lab(lang,'考勤年報','Annual Attendance')}[mode];
    var L=[],W=WD[lang==='zh'?'zh':lang==='both'?'zh':'en'];
    var wd=function(d){return W[new Date(d+'T00:00:00Z').getUTCDay()];};
    var per=opt.periodLabel||opt.key||'';if(mode==='daily'&&days[0])per=days[0].date+'（'+wd(days[0].date)+'）';
    L.push('📊 <b>VRT '+esc(title)+'</b> · '+esc(per));
    L.push('━━━━━━━━━━━━');
    if(!days.length){L.push(lab(lang,'沒有資料','No data'));return L.join('\n');}
    var D=days.length,G=days.map(function(d){var g=d.rows.filter(function(r){return r.isGrand;})[0],sew=d.rows.filter(isSewingLine);var dk=dayKind(d.rows,d.date),ni=noIdleDay(d.rows),pg=rateParts(g,dk,ni);return {date:d.date,g:g,rows:d.rows,sew:sum(sew,ttl),gr:groupsForDay(d.rows),dk:dk,ni:ni,ra:pg.a,rr:pg.r};});
    var cnt=function(list){var c={full:0,half:0,off:0};list.forEach(function(x){if(x.dk)c[x.dk]++;});return c;},C=cnt(G),daily0=mode==='daily';
    /* 期間裡沒有考勤表的停工日（例如 2026-07-04）也要算進停工天數 */
    if(!daily0&&/^\d{4}/.test(String(opt.key||''))){var have={};G.forEach(function(x){have[x.date]=1;});var ks=String(opt.key),d0=mode==='yearly'?ks.slice(0,4)+'-01-01':mode==='monthly'?ks.slice(0,7)+'-01':ks.slice(0,10),z=new Date(d0+'T00:00:00Z'),i0;if(!isNaN(z))for(i0=0;i0<366;i0++){var ds=z.toISOString().slice(0,10);if(mode==='yearly'?ds.slice(0,4)!==ks.slice(0,4):mode==='monthly'?ds.slice(0,7)!==ks.slice(0,7):i0>6)break;if(!have[ds]){var rk=regKind(ds,true);if(rk)C[rk]++;}z.setUTCDate(z.getUTCDate()+1);}}
    var stopN=C.full+C.half+C.off;
    var avg=function(f){return sum(G,f)/D;};
    var att=sum(G,function(x){return n(x.g.att);}),rep=sum(G,function(x){return report(x.g);}),ra=sum(G,function(x){return x.ra;}),rr=sum(G,function(x){return x.rr;}),rate=rr>0?ra/rr:null,idleT=sum(G,function(x){return n(x.g.idle);});
    var hc=avg(function(x){return ttl(x.g);}),M=avg(function(x){return n(x.g.m);}),F=avg(function(x){return n(x.g.f);});
    var sewD=G.filter(function(x){return x.sew>0;}),S=sewD.length?sum(sewD,function(x){return x.sew;})/sewD.length:0,ST=sewD.length?sum(sewD,function(x){return ttl(x.g);})/sewD.length:0;
    var lv={};LV.forEach(function(x){lv[x[0]]=sum(G,function(y){return n(y.g[x[0]]);});});
    var join=sum(G,function(x){return n(x.g.join);}),res=sum(G,function(x){return n(x.g.resign);});
    var daily=mode==='daily',avgTag=daily?'':lab(lang,'日均','avg ');
    if(rate==null&&stopN){L.push('⏸ <b>'+kindLab(lang,mixKind(C))+'</b>'+(daily?'':'（'+kindNote(lang,C)+'）'));L.push('<i>'+lab(lang,'停工日只標示，不算出勤率','Shutdown days are marked only, no attendance rate')+'</i>');}
    else{L.push(dot(rate)+' <b>'+lab(lang,'出勤率','Attendance')+' '+pc(rate)+'</b>');
    L.push(bar(rate));if(stopN)L.push('⏸ <i>'+lab(lang,'不含','Excludes')+' '+kindNote(lang,C)+'</i>');}
    /* 含產假／不含產假：產假的人算在應到裡會把出勤率拉低，兩個都列 */
    var mlR=sum(G,function(x){return x.dk?0:n(x.g.ml);});if(mlR>0&&rate!=null){var rateX=(rr-mlR)>0?ra/(rr-mlR):null;L.push(dot(rate)+' <code>'+padL(pc(rate),6)+'</code> '+lab(lang,'含產假','incl. maternity'));L.push(dot(rateX)+' <code>'+padL(pc(rateX),6)+'</code> <b>'+lab(lang,'不含產假','excl. maternity')+'</b>（ML '+r1(lv.ml/D)+'）');}
    /* v5（Paul 11/13）：總覽改成一項一行、數字在前對齊，手機上不再一長串換行 */
    var ov=[[r1(hc),'👥 '+lab(lang,'在職','Headcount')],[r1(rep/D),'📌 '+lab(lang,'應到','Due')],[r1(att/D),'✅ <b>'+lab(lang,'出勤','Present')+'</b>'],[r1((rep-att-idleT)/D),'➖ '+lab(lang,'未到','Absent')],[r1(sum(G,function(x){return leave(x.g);})/D),'📋 '+lab(lang,'請假','On leave')],[r1(lv.np/D),(lv.np?'🔴':'🟢')+' NP '+lab(lang,'無故缺勤','no permission')]];
    if(idleT>0)ov.splice(3,0,[r1(idleT/D),'⏸ '+lab(lang,'停工','Shutdown')]);
    var ow=Math.max.apply(null,ov.map(function(x){return String(x[0]).length;}));
    if(!daily)L.push('<i>'+lab(lang,'以下為日均','Daily averages below')+'</i>');
    ov.forEach(function(x){L.push('<code>'+padL(x[0],ow)+'</code> '+x[1]);});
    var lvNoNp={};LV.forEach(function(x){if(x[0]!=='np')lvNoNp[x[0]]=lv[x[0]]/D;});var lcs=leaveCodes(lvNoNp);
    if(lcs)L.push('   <i>'+lab(lang,'假別','Leave types')+'：'+lcs+'</i>');
    if(hc>0){var gk=Math.round(F/hc*10);if(F&&gk<1)gk=1;if(M&&gk>9)gk=9;var grow='';for(var gi=0;gi<10;gi++)grow+=gi<gk?'🚺':'🚹';
      L.push('🚺 '+lab(lang,'女','F')+' '+r1(F)+' ('+pc(F/hc,0)+') · 🚹 '+lab(lang,'男','M')+' '+r1(M)+' ('+pc(M/hc,0)+')');L.push(grow);}
    /* 人車比＝全廠 ÷ 車工。Paul 11/12 第二次定：1.6 還在黃色範圍，超過 1.8 才紅。🟢≤1.3 🟡≤1.8 🔴>1.8 */
    if(S>0){var pr=ST/S;L.push('🧵 '+lab(lang,'車工','Sewers')+' '+r1(S)+' · '+lab(lang,'間接','Indirect')+' '+r1(ST-S));L.push((pr<=1.3?'🟢':pr<=1.8?'🟡':'🔴')+' <b>'+lab(lang,'人車比','Ratio')+' '+pr.toFixed(2)+'</b>'+(pr>1.8?' '+lab(lang,'過高','too high'):pr>1.3?' '+lab(lang,'略高','slightly high'):''));}
    var tin=sum(G,function(x){return n(x.g.ti);}),tout=sum(G,function(x){return n(x.g.to);});
    L.push('🔄 '+lab(lang,'入','Join')+' <b>+'+join+'</b> · '+lab(lang,'離','Resign')+' <b>−'+res+'</b>');
    if(hc>0||tin||tout)L.push('   '+(hc>0?lab(lang,'流失率','Turnover')+' '+pc(res/hc,1):'')+((tin||tout)?(hc>0?' · ':'')+lab(lang,'調動','Transfer')+' +'+tin+'/−'+tout:''));
    {var jm={},rm={},who=function(r){return isSewingLine(r)?lab(lang,'車工','Sewer')+' '+lineName(r):String(r.sect||r.line||r.dept||'—').replace(/\s*[/／].*$/,'').trim();};
     /* 「Shop A sewing Section｜A section」這一列其實是車工小計（數字和車工小計完全一樣），當天有各組明細時不重複算 */
     G.forEach(function(x){var hasLines=(x.rows||[]).some(isSewingLine);(x.rows||[]).forEach(function(r){if(r.isGrand||r.isSubtotal)return;if(hasLines&&/sewing/i.test(String(r.sect||''))&&/section\s*$/i.test(String(r.line||'')))return;if(n(r.join)>0)jm[who(r)]=(jm[who(r)]||0)+n(r.join);if(n(r.resign)>0)rm[who(r)]=(rm[who(r)]||0)+n(r.resign);});});
     var last=G[G.length-1].date,ym=last.slice(0,7),MD=(opt.monthDays||[]).filter(function(d){return d.date.slice(0,7)===ym&&d.date<=last;}).map(function(d){return d.rows.filter(function(r){return r.isGrand;})[0];}).filter(Boolean);
     if(MD.length){var mj=sum(MD,function(g){return n(g.join);}),mr=sum(MD,function(g){return n(g.resign);});L.push('   📆 '+lab(lang,'本月累計','Month to date')+'（'+ym.slice(5)+'/01–'+last.slice(5).replace('-','/')+'）：'+lab(lang,'入','Join')+' <b>+'+mj+'</b> · '+lab(lang,'離','Resign')+' <b>−'+mr+'</b> · '+lab(lang,'淨','Net')+' '+(mj-mr>0?'+':'')+(mj-mr));}}
     /* 少的時候一行寫完；多的時候（週／月／年報）排成表：入、離、名稱，車縫組照 L1…排，其餘照人數 */
     var keys=Object.keys(jm).concat(Object.keys(rm).filter(function(k){return !(k in jm);}));
     if(keys.length&&keys.length<=3){
       var lst=function(m,sg){return Object.keys(m).sort(function(a,b){return m[b]-m[a];}).map(function(k){return esc(k)+' '+sg+m[k];}).join(' · ');};
       if(Object.keys(jm).length)L.push('   ➕ '+lab(lang,'入職','Joined')+'：'+lst(jm,'+'));
       if(Object.keys(rm).length)L.push('   ➖ '+lab(lang,'離職','Resigned')+'：'+lst(rm,'−'));
     }else if(keys.length){
       var sewRe=/ L(\d+)$/,isS=function(k){return sewRe.test(k);},sk=keys.filter(isS).sort(function(a,b){return +sewRe.exec(a)[1]-+sewRe.exec(b)[1];}),ok2=keys.filter(function(k){return !isS(k);}).sort(function(a,b){return ((jm[b]||0)+(rm[b]||0))-((jm[a]||0)+(rm[a]||0));});
       var w=Math.max(3,String(Math.max.apply(null,keys.map(function(k){return Math.max(jm[k]||0,rm[k]||0);}))).length+1);
       var row=function(a,b,name){return '<code>'+padL(a?'+'+a:'·',w)+' '+padL(b?'−'+b:'·',w)+'</code> '+name;};
       L.push('');L.push('🔄 <b>'+lab(lang,'入離明細','Join / resign detail')+'</b> · '+lab(lang,'入／離／單位','join / resign / unit'));
       if(sk.length){var sj=0,sr=0;sk.forEach(function(k){sj+=jm[k]||0;sr+=rm[k]||0;});L.push(row(sj,sr,'<b>🧵 '+lab(lang,'車工合計','Sewers total')+'</b>'));sk.forEach(function(k){L.push(row(jm[k],rm[k],esc(k.replace(/^.* (L\d+)$/,'$1'))));});}
       var showO=ok2.slice(0,12);showO.forEach(function(k){L.push(row(jm[k],rm[k],esc(k)));});
       if(ok2.length>12){var oj=0,orr=0;ok2.slice(12).forEach(function(k){oj+=jm[k]||0;orr+=rm[k]||0;});L.push(row(oj,orr,lab(lang,'其他 ','Other ')+(ok2.length-12)+lab(lang,' 個單位',' units')));}
       L.push(row(join,res,'<b>'+lab(lang,'合計','Total')+'</b>'));
     }
    if(!daily){var lc=leaveCodes(lv);if(lc)L.push('🗂 '+lab(lang,'期間合計人次','Period person-days')+'：'+lc);}
    /* 期間明細：週＝每天一行；月＝每週；年＝每月 */
    if(!daily){
      var buckets=[];
      if(mode==='weekly'||(mode==='monthly'&&D<=8))G.forEach(function(x){buckets.push({label:(mode==='weekly'?wd(x.date):x.date.slice(5)),items:[x]});});
      else{var key=mode==='yearly'?function(d){return d.slice(0,7);}:function(d){var t=new Date(d+'T00:00:00Z'),w=(t.getUTCDay()+6)%7;t.setUTCDate(t.getUTCDate()-w);return t.toISOString().slice(5,10);};var mp={};G.forEach(function(x){var k=key(x.date);(mp[k]=mp[k]||[]).push(x);});Object.keys(mp).sort().forEach(function(k){buckets.push({label:mode==='yearly'?k.slice(5):'W '+k,items:mp[k]});});}
      L.push('');L.push('📅 <b>'+(mode==='weekly'?lab(lang,'每天','Daily'):mode==='yearly'?lab(lang,'每月','Monthly'):lab(lang,'每週','Weekly'))+'</b>');
      buckets.forEach(function(b){var a=sum(b.items,function(x){return n(x.g.att);}),r=sum(b.items,function(x){return x.rr;}),rt=r>0?sum(b.items,function(x){return x.ra;})/r:null,bc=cnt(b.items),bn=kindNote(lang,bc);L.push(esc(b.label)+' '+(rt==null&&bn?'⏸ <b>'+(b.items.length===1?kindLab(lang,mixKind(bc)):bn)+'</b>':bar(rt,8)+' '+pc(rt)+(bn?' ⏸'+bn:''))+' · '+Math.round(a/b.items.length));});
    }
    /* 部門（合併期間） */
    var gm={},order=[];G.forEach(function(x){x.gr.groups.forEach(function(g){if(!gm[g.name]){gm[g.name]={name:g.name,ra:0,rr:0,rd:0,rml:0,kc:{full:0,half:0,off:0},m:0,f:0,att:0,rep:0,join:0,resign:0,ti:0,to:0,days:0};LV.forEach(function(y){gm[g.name][y[0]]=0;});order.push(g.name);}var o=gm[g.name];o.days++;var gp=rateParts(g,x.dk,x.ni);o.ra+=gp.a;o.rr+=gp.r;if(gp.k)o.kc[gp.k]++;else{o.rd++;o.rml+=n(g.ml);}o.att+=n(g.att);o.rep+=report(g);o.m+=n(g.m);o.f+=n(g.f);o.join+=n(g.join);o.resign+=n(g.resign);LV.forEach(function(y){o[y[0]]+=n(g[y[0]]);});});});
    var stN=function(o){var c=o.kc.full+o.kc.half;return !daily&&o.rr>0&&c?' <i>⏸'+kindNote(lang,{full:o.kc.full,half:o.kc.half})+'</i>':'';};
    var padK=function(k,w){var t=kindLab(lang,k,1),cw=/[^\x00-\x7f]/.test(t)?t.length*2:t.length,o='';while(o.length+cw<w)o+=' ';return o+t;};
    var gl=order.map(function(k){return gm[k];}).filter(function(o){return o.m+o.f>0;});
    if(gl.length){
      L.push('');L.push('🏢 <b>'+lab(lang,'各部門','By department')+'</b> · '+lab(lang,'出勤/應到・出勤率','att./due · rate')+(daily?'':' '+lab(lang,'（日均）','(daily avg)')));
      gl.sort(function(a,b){return (b.m+b.f)-(a.m+a.f);});
      /* 有上班日的平均；全部停工的組才用原始人數 */var ar=function(o){return o.rd?r1(o.ra/o.rd)+'/'+r1(o.rr/o.rd):r1(o.att/o.days)+'/'+r1(o.rep/o.days);};
      var w1=Math.max.apply(null,gl.map(function(o){return ar(o).length;}));
      gl.forEach(function(o){var rt=o.rr>0?o.ra/o.rr:null,ko=rt==null?mixKind(o.kc):null,c=leaveShort(o,daily?1:o.days),x=rt!=null&&o.rml>0&&(o.rr-o.rml)>0?lab(lang,'不含產假','excl. ML')+' '+pc(o.ra/(o.rr-o.rml)):'',jr=(o.join||o.resign)?(o.join?'+'+o.join:'')+(o.resign?'−'+o.resign:''):'';
        L.push((ko?'⏸':dot(rt))+' <code>'+padL(ar(o),w1)+' '+(ko?padK(ko,6):padL(pc(rt),6))+'</code> <b>'+esc(gname(o.name,lang))+'</b>'+(jr?' '+jr:'')+stN(o));
        if(c||x)L.push('      <i>'+[c,x].filter(Boolean).join(' · ')+'</i>');});
      L.push('<i>🟢≥92% 🟡≥88% 🔴&lt;88% · '+lab(lang,'第二行＝請假人數'+(daily?'':'（日均）'),'2nd line = leave headcount'+(daily?'':' (daily avg)'))+'</i>');
    }
    /* 各車縫組：一組一行（等寬對齊）——人數／出勤／出勤率；低於 88% 的另外點名 */
    var lm={},lo=[];G.forEach(function(x){(x.rows||[]).filter(isSewingLine).forEach(function(r){var k=lineName(r);if(!lm[k]){lm[k]={name:k,ra:0,rr:0,rd:0,rh:0,kc:{full:0,half:0,off:0},att:0,rep:0,np:0,hc:0,days:0};LV.forEach(function(y){lm[k][y[0]]=0;});lo.push(k);}LV.forEach(function(y){lm[k][y[0]]+=n(r[y[0]]);});var lp=rateParts(r,x.dk,x.ni);lm[k].ra+=lp.a;lm[k].rr+=lp.r;if(lp.k)lm[k].kc[lp.k]++;else{lm[k].rd++;lm[k].rh+=ttl(r);}lm[k].att+=n(r.att);lm[k].rep+=report(r);lm[k].np+=n(r.np);lm[k].hc+=ttl(r);lm[k].days++;});});
    if(lo.length){
      lo.sort(function(a,b){return a.localeCompare(b,undefined,{numeric:true});});
      var th=0,ta=0,sumH=0;lo.forEach(function(k){sumH+=lm[k].hc/lm[k].days;});
      /* v5（Paul 11/25）：手機一組要一列寫完——「L1 27/28 96% AL1」，出勤/人數合一欄、出勤率取整數、組名寬 3 */
      var R0=function(v){return String(Math.round(v));},P0=function(v){return v==null?'—':Math.round(v*100)+'%';},wa=String(Math.round(sumH)).length*2+1;
      L.push('');L.push('🧵 <b>'+lab(lang,'各車縫組','Sewing lines')+'</b> · '+lab(lang,'出勤/人數・出勤率・請假','att./HC · rate · leave')+(daily?'':' '+lab(lang,'（日均）','(daily avg)')));
      var la=0,lr=0;lo.forEach(function(k){var o=lm[k],rt=o.rr>0?o.ra/o.rr:null,ko=rt==null?mixKind(o.kc):null,h=o.rd?o.rh/o.rd:o.hc/o.days,a=o.rd?o.ra/o.rd:o.att/o.days;th+=h;ta+=a;la+=o.ra;lr+=o.rr;var c=leaveShort(o,daily?1:o.days);L.push((ko?'⏸':dot(rt))+'<code>'+padR(esc(k),3)+padL(R0(a)+'/'+R0(h),wa)+(ko?padK(ko,5):padL(P0(rt),5))+'</code>'+(c?' '+c:'')+stN(o));});
      L.push('🧮<code>'+padR('ALL',3)+padL(R0(ta)+'/'+R0(th),wa)+padL(lr>0?pc(la/lr):'',7)+'</code>'+(lr>0&&stopN?' <i>'+lab(lang,'不含停工的組','excl. stopped lines')+'</i>':''));
      var low=lo.map(function(k){return lm[k];}).filter(function(o){return o.rr>0&&o.ra/o.rr<0.88;}).sort(function(a,b){return a.ra/a.rr-b.ra/b.rr;});
      if(low.length)L.push('🔴 '+lab(lang,'低於 88%','Below 88%')+'：'+low.map(function(o){return esc(o.name)+' '+pc(o.ra/o.rr)+'（'+lab(lang,'缺','absent')+' '+r1((o.rr-o.ra)/D)+(o.np?' · NP '+r1(o.np/D):'')+'）';}).join('、'));
    }
    /* 核對 */
    var ok=G.every(function(x){if(!x.gr.exact)return false;var gs=x.gr.groups;return Math.abs(sum(gs,ttl)-ttl(x.g))<0.5&&Math.abs(sum(gs,function(g){return n(g.att);})-n(x.g.att))<0.5;});
    var vtx=rate==null&&stopN?' · '+lab(lang,'出勤','present')+' '+att+' ＋ '+lab(lang,'停工','shutdown')+' '+idleT+' / '+rep:' · '+ra+' ÷ '+rr+' = '+pc(rate);
    L.push('');
    L.push(ok?'🔎 ✅ <b>'+lab(lang,'已核對正確','Verified')+'</b> · '+lab(lang,'部門加總＝全廠','depts = factory')+vtx
             :'🔎 ⚠️ <b>'+lab(lang,'部門加總與全廠不一致，請看平台','Dept totals ≠ factory — check platform')+'</b>'+vtx);
    return L.join('\n');
  }
  var api={dayKind:dayKind,rowKind:rowKind,rateParts:rateParts,noIdleDay:noIdleDay,regKind:regKind,addStops:addStops,kindLab:kindLab,mixKind:mixKind,kindNote:kindNote,build:build,groupsForDay:groupsForDay,isSewingLine:isSewingLine,lineName:lineName,gname:gname};
  if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.HRAAttTg=api;
})(typeof window!=='undefined'?window:this);
