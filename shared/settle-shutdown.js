/* Read-only resignation salary evidence from the existing HRA Pay shutdown
   register and PSJHR attendance. No new database, credentials, or payroll writes. */
(function(g){
'use strict';
const iso=v=>String(v||'').slice(0,10), valid=v=>/^\d{4}-\d{2}-\d{2}$/.test(v)&&!isNaN(Date.parse(v+'T00:00:00Z'));
const id=v=>String(v==null?'':v).trim().replace(/\.0+$/,'').replace(/^0+(?=\d)/,'');
const norm=v=>String(v||'').split('/')[0].toUpperCase().replace(/[^A-Z0-9]/g,'').replace(/^SEWINGLINE(\d+)$/,'L$1').replace(/^LINE(\d+)$/,'L$1').replace(/^CUTTING$/,'CUT');
const has=v=>v!=null&&String(v).trim()!==''&&!/^(?:0|00:00(?::00)?|-|null)$/i.test(String(v).trim());
const punch=r=>has(r.time_in)||has(r.time_out)||+r.hrs_actual>0;
const prod=r=>String(r.dept_code||'')==='003'||/prod/i.test(String(r.dept||''));
const leave=r=>+r.lv_taken>0||/^(?:leave|annual leave|sick leave|maternity leave|personal leave)$/i.test(String(r.status||'').trim());
const key=r=>[id(r.empId),iso(r.resignDate),iso(r.settleDate)].join('|');
function days(start,end,holidays){
 const out=[];for(let t=Date.parse(start+'T00:00:00Z'),z=Date.parse(end+'T00:00:00Z');t<=z;t+=86400000){
  const d=new Date(t),s=d.toISOString().slice(0,10);
  if(d.getUTCDay()!==0&&!holidays.has(s))out.push(s);
 }return out;
}
function period(r){
 const d=r.settleDetail||{}, end=iso(r.resignDate), settled=iso(r.settleDate), joined=iso(r.joinDate||d.joinDate);
 if(!valid(end)||!valid(settled)||!valid(joined)||joined>end||end.slice(0,7)!==settled.slice(0,7)||settled<end)return null;
 const m=end.slice(0,7), first=m+'-01';
 return {start:joined>first?joined:first,end};
}
function pending(reason,dates){return{status:'pending',reason,dates:dates||[]};}
function proofFor(r,ctx){
 const p=period(r);if(!p)return pending('pay period / employment dates unclear');
 if(!ctx||!ctx.eventsAvailable||!ctx.attendanceAvailable)return pending('shutdown register or attendance not loaded');
 const dates=days(p.start,p.end,ctx.holidays||new Set()), stopped=[], issues=[];
 let n=0;
 for(const date of dates){
  const rows=ctx.rowsByDate.get(date);
  if(!rows||!rows.length||!rows.some(punch)){issues.push(date+' no daily data');continue;}
  const a=rows.find(x=>id(x.emp_no)===id(r.empId));
  if(!a){issues.push(date+' employee missing');continue;}
  const events=ctx.events.filter(e=>iso(e.start)<=date&&iso(e.end||e.start)>=date);
  const h=+a.hrs_actual||0, worked=punch(a);
  if(leave(a)){if(worked&&h<8&&events.length)issues.push(date+' leave / partial work');continue;}
  if(worked&&h>=8)continue;
  if(!events.length){
   // Attendance is a warning only, never an authorization to cut wages.
   const pr=rows.filter(prod);if(!worked&&pr.length&&pr.filter(punch).length/pr.length<0.85)
     issues.push(date+' possible unregistered shutdown');
   continue;
  }
  // For partial shutdowns identify the affected group from the recorded plan;
  // do not infer that everyone in a department was suspended.
  const group=norm(a.group||a.line||r.section||r.group);
  let affected=false, known=false;
  for(const e of events){
   const lines=e.plan&&Array.isArray(e.plan.lines)?e.plan.lines:[];
   const matches=group?lines.filter(x=>norm(x.line)===group):[];
   if(matches.length){known=true;if(matches.some(x=>+x.shut>0))affected=true;}
   else if(prod(a)&&+e.ttlLine>0&&+e.shutLine>=+e.ttlLine){known=true;affected=true;}
  }
  if(!known){issues.push(date+' shutdown group not confirmed');continue;}
  if(!affected)continue;
  if(!worked){if(+r.settleDetail?.absent){issues.push(date+' absence overlap needs review');continue;}n+=1;stopped.push(date);}
  else if(Math.abs(h-4)<0.01){n+=0.5;stopped.push(date+'½');}
  else issues.push(date+' partial hours need review');
 }
 if(issues.length)return pending(issues.slice(0,5).join('; ')+(issues.length>5?' … +'+(issues.length-5):''),stopped);
 return {status:'complete',days:n,dates:stopped,source:'registered shutdown + PSJHR attendance'};
}
function openExisting(name){
 return new Promise(resolve=>{
  if(!g.indexedDB){resolve(null);return;}
  let rq=null,done=false;
  const finish=v=>{if(done){if(v)v.close();return;}done=true;clearTimeout(timer);resolve(v);};
  const timer=setTimeout(()=>finish(null),4000);
  try{rq=g.indexedDB.open(name);rq.onupgradeneeded=()=>{try{rq.transaction.abort();}catch(e){}finish(null);};
   rq.onsuccess=()=>finish(rq.result);rq.onerror=()=>finish(null);rq.onblocked=()=>finish(null);
  }catch(e){finish(null);}
 });
}
function get(db,store,k){
 return new Promise(resolve=>{try{if(!db||!db.objectStoreNames.contains(store)){resolve(null);return;}const rq=db.transaction(store,'readonly').objectStore(store).get(k);rq.onsuccess=()=>resolve(rq.result||null);rq.onerror=()=>resolve(null);}catch(e){resolve(null);}});
}
async function read(records){
 const result=new Map(), targets=records.filter(r=>r&&r.settleDetail&&r.amount!=null);
 if(!targets.length)return result;
 const ranges=targets.map(period).filter(Boolean);
 if(!ranges.length){targets.forEach(r=>result.set(key(r),pending('pay period / employment dates unclear')));return result;}
 const start=ranges.map(x=>x.start).sort()[0],end=ranges.map(x=>x.end).sort().pop();
 const [sd,hr]=await Promise.all([openExisting('ac_hra_shutdown'),openExisting('psjhr')]);
 try{
  const [reg,db]=await Promise.all([get(sd,'events','all'),get(hr,'kv','db_v1')]);
  const ctx={eventsAvailable:!!(reg&&Array.isArray(reg.events)&&reg.updatedAt&&iso(reg.updatedAt)>=end),attendanceAvailable:!!db,events:reg&&Array.isArray(reg.events)?reg.events:[],rowsByDate:new Map(),holidays:new Set()};
  try{const hs=JSON.parse(g.localStorage.getItem('cambodia_hols')||'[]');hs.forEach(h=>{const x=iso(h.date||h.d||h[0]);if(valid(x))ctx.holidays.add(x);});}catch(e){}
  const files=((db&&db.hrfiles)||[]).filter(f=>f.rep==='att'&&f.range&&f.range[0]&&f.range[0]<=end&&(f.range[1]||f.range[0])>=start).sort((a,b)=>String(a.at||'').localeCompare(String(b.at||'')));
  const all=new Map();
  for(const f of files){
   const batch=await get(hr,'kv','bat|'+f.key);
   if(!batch||!Array.isArray(batch.cols)||!Array.isArray(batch.rows))continue;
   const ci=batch.cols.indexOf('date'),ei=batch.cols.indexOf('emp_no');if(ci<0||ei<0)continue;
   for(const arr of batch.rows){const dt=iso(arr[ci]);if(dt<start||dt>end)continue;const row={};batch.cols.forEach((c,i)=>row[c]=arr[i]);if(!all.has(dt))all.set(dt,new Map());all.get(dt).set(id(arr[ei]),row);}
  }
  all.forEach((m,d)=>ctx.rowsByDate.set(d,Array.from(m.values())));
  targets.forEach(r=>result.set(key(r),proofFor(r,ctx)));
 }catch(e){targets.forEach(r=>result.set(key(r),pending('attendance read failed')));}
 finally{if(sd)sd.close();if(hr)hr.close();}
 return result;
}
g.HRASettleShutdown={version:'1.0',key,read,proofFor,period};
})(typeof window!=='undefined'?window:this);
