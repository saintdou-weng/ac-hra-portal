/* Read the same-device PSJHR employee directory and attendance stores without editing them. */
(function(g){
'use strict';
const str=v=>String(v??'').trim();
const id=v=>str(v).normalize('NFKC').replace(/[០-៩]/g,n=>n.charCodeAt(0)-6112).replace(/^0+(?=\d)/,'');
const nameParts=v=>str(v).normalize('NFKC').toLowerCase().replace(/^(?:mr|mrs|ms)\.?\s+/,'')
 .replace(/\s+for\s+(?:production|admin)[.!]?$/,'').replace(/[.·_-]+/g,' ').split(/\s+/).filter(Boolean);
const nameKey=v=>nameParts(v).join('');
function sex(v){
 const s=str(v).toLowerCase();
 if(/^(?:m|male|男|男性|ប្រុស)$/.test(s))return 'M';
 if(/^(?:f|female|女|女性|ស្រី)$/.test(s))return 'F';
 return '';
}
function open(name){
 return new Promise(resolve=>{
  const req=indexedDB.open(name);
  req.onupgradeneeded=()=>req.transaction.abort();
  req.onblocked=req.onerror=()=>resolve(null);
  req.onsuccess=()=>resolve(req.result);
 });
}
function get(db,store,key){
 return new Promise(resolve=>{
  if(!db?.objectStoreNames.contains(store))return resolve(null);
  const req=db.transaction(store,'readonly').objectStore(store).get(key);
  req.onsuccess=()=>resolve(req.result);
  req.onerror=()=>resolve(null);
 });
}
function peopleFrom(data,cards,cached=[]){
 const people=new Map(),jobs=new Map((data.jobcode||[]).map(j=>[str(j.code),str(j.desc)]));
 function add(raw){
  const k=id(raw.id);
  if(!k)return;
  const p=people.get(k)||{id:k,name:'',dept:'',position:'',sex:'',aliases:[]};
  for(const key of ['name','dept','position','sex','status']){
   if(raw[key])p[key]=raw[key];
  }
  p.aliases=[...new Set([...p.aliases,...[raw.name,raw.alias].filter(Boolean)])];
  people.set(k,p);
 }
 for(const r of cached)if(Array.isArray(r))add({id:r[0],name:r[1],dept:r[2],status:r[3],sex:sex(r[4])});
 for(const r of [...(data.joinleave||[]),...(data.emp2||[]),...(data.empdet||[]),...(data.contact||[]),...(data.emp||[])]){
  const title=str(r.title_code||r.title);
  add({id:r.emp_no,name:r.name||r.name_en,alias:r.name_en,dept:r.dept_name||r.dept||r.group,
   position:r.title_name||r.position||jobs.get(title)||(/^\d+$/.test(title)?'':title),sex:sex(r.sex),status:r.status});
 }
 for(const [no,r] of Object.entries(cards?.m||{}))add({id:r.no||no,name:r.name,dept:r.dept,position:r.title,sex:sex(r.sex),status:r.status});
 return people;
}
function cachedIndex(){
 try{return JSON.parse(localStorage.getItem('vrt_emp_idx_v1')||'null')?.n||[];}
 catch(e){return [];}
}
async function directory(){
 const db=await open('psjhr');
 try{
  const [data,cards]=await Promise.all([get(db,'kv','db_v1'),get(db,'kv','empcard_v1')]);
  return peopleFrom(data||{},cards,cachedIndex());
 }finally{db?.close();}
}
function exact(people,input){
 const no=id(input.id),name=nameKey(input.name);
 if(no)return people.get(no)||null;
 if(!name)return null;
 const candidates=[...people.values()].filter(p=>p.aliases.some(a=>nameKey(a)===name));
 return candidates.length===1?candidates[0]:null;
}
function search(people,query){
 const value=str(query),key=nameKey(value);
 if(!value)return [];
 const no=id(value),found=people.get(no);
 if(found)return [found];
 const parts=nameParts(value);
 const scored=[...people.values()].map(p=>({p,score:Math.max(p.id.startsWith(no)?4:0,...p.aliases.map(a=>{
  const candidate=nameKey(a);
  if(candidate===key)return 8;
  if(candidate.includes(key))return 5;
  if(parts.length>1&&parts.every(word=>word.length>=2&&nameParts(a).some(token=>token.startsWith(word))))return 3;
  return 0;
 }))}));
 return scored.filter(x=>x.score).sort((a,b)=>b.score-a.score).slice(0,12).map(x=>x.p);
}
function dayCounts(rows,people){
 const unique=new Map();
 let anon=0,seen=0;
 for(const r of rows){
  seen++;
  if(![r.in,r.out].some(ts=>/^\d{1,2}:\d{2}/.test(str(ts))))continue;
  const no=id(r.id);
  const key=no||'missing-id-'+(++anon);
  const existing=unique.get(key),p=people.get(no);
  const sourceSex=sex(r.sex);
  const gender=sourceSex||p?.sex||existing?.sex||'';
  unique.set(key,{id:no,name:r.name||p?.name||existing?.name||'',dept:r.dept||p?.dept||existing?.dept||'',sex:gender,linked:!!p});
 }
 if(!seen)return null;
 const persons=[...unique.values()];
 const m=persons.filter(p=>p.sex==='M').length,f=persons.filter(p=>p.sex==='F').length;
 return {present:persons.length,m,f,unknown:persons.length-m-f,unlinked:persons.filter(p=>!p.linked).length,persons,anonymous:anon};
}
async function attendance(date){
 const db=await open('psjhr');
 let counted=null,psjSummary=null;
 try{
  const [data,cards]=await Promise.all([get(db,'kv','db_v1'),get(db,'kv','empcard_v1')]);
  const batches=(data?.hrfiles||[]).filter(b=>b.rep==='att'&&b.range?.[0]<=date&&b.range?.[1]>=date);
  const rows=[];
  for(const file of batches){
   const packed=await get(db,'kv','bat|'+file.key);
   const cols=packed?.cols||['emp_no','name','dept_code','dept','date','day','time_in','time_out'];
   const i=Object.fromEntries(cols.map((c,j)=>[c,j]));
   for(const a of packed?.rows||[])if(str(a[i.date]).slice(0,10)===date){
    rows.push({id:a[i.emp_no],name:a[i.name],dept:a[i.dept],sex:a[i.sex],in:a[i.time_in],out:a[i.time_out]});
   }
  }
  const stats=batches.map(b=>data.attsum?.[b.key]?.days?.[Number(date.slice(-2))]).filter(Boolean);
  if(stats.length===1)psjSummary={present:stats[0][1],rows:stats[0][0]};
  if(rows.length&&(!psjSummary||rows.length>=psjSummary.rows))counted=dayCounts(rows,peopleFrom(data||{},cards,cachedIndex()));
 }finally{db?.close();}
 const att=await open('AC_HRA_Attendance');let report;
 try{
  let rows=await get(att,'snapshot','database');
  if(!rows?.length)try{rows=JSON.parse(localStorage.getItem('vrt_att_v5_db')||'[]');}catch(e){}
  const grand=(rows||[]).filter(r=>r.date===date&&r.isGrand);
  if(grand.length===1){
   const r=grand[0],number=v=>v==null||v===''||!Number.isFinite(+v)?null:+v;
   report={m:number(r.m),f:number(r.f),present:number(r.att),scope:str(r.dept)};
  }
 }finally{att?.close();}
 return {counted,psjSummary,report};
}
g.HRAFireData={id,sex,directory,exact,search,attendance,dayCounts};
})(window);
