/* Fire drill plans, review requests and private attendance evidence. */
(function(g){
'use strict';
const D=document;
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
let A,month='',store,scanner,dialog;
const L=(...args)=>A.L(...args);
const FIREFIELDS=[
 ['title','計劃名稱','Plan title','ចំណងជើង'],['date','演習日期','Drill date','កាលបរិច្ឆេទ','date'],
 ['time','演習時間','Time','ម៉ោង'],['site','地點','Location','ទីតាំង'],
 ['participants','參加對象','Participants','អ្នកចូលរួម'],['applicant','申請人','Applicant','អ្នកដាក់ពាក្យ'],
 ['activity','活動與人員分工','Activities and assignments','សកម្មភាព និងការចាត់តាំង','area'],
 ['power','停機與電源分工','Power and equipment assignments','ការចាត់តាំងថាមពល','area'],
 ['attendance','集合與點名','Assembly and headcount','ការប្រមូលផ្តុំ និងរាប់ចំនួន','area'],
 ['firstAid','急救分工','First-aid assignments','ការចាត់តាំងសង្គ្រោះបឋម','area'],
 ['extinguish','滅火演練','Fire-extinguishing practice','ការអនុវត្តពន្លត់ភ្លើង','area'],
 ['auditDate','上次驗廠日','Last audit date','កាលបរិច្ឆេទសវនកម្មមុន','date'],
 ['auditTotal','驗廠當天出勤人數','Audit-day attendance','វត្តមានថ្ងៃសវនកម្ម','number'],
 ['auditSource','人數來源','Attendance source','ប្រភពវត្តមាន'],
 ['exits','疏散出口與備註','Evacuation exits and notes','ច្រកចេញ និងកំណត់ចំណាំ','area']
];
const words=(r)=>String(r||'').trim();
const idValue=v=>words(v).normalize('NFKC').replace(/[០-៩]/g,n=>n.charCodeAt(0)-6112).replace(/^0+(?=\d)/,'');
const ym=d=>String(d||'').slice(0,7);
const validDate=d=>/^\d{4}-\d\d-\d\d$/.test(d||'')&&Number.isFinite(Date.parse(d+'T00:00:00Z'))&&new Date(d+'T00:00:00Z').toISOString().slice(0,10)===d;
const hash=async b=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',b)),x=>x.toString(16).padStart(2,'0')).join('');
const msg=e=>e?.message||String(e);
const byDate=(a,b)=>String(b.date).localeCompare(String(a.date));
const button=(text,attr='',primary=false)=>'<button type="button" class="btn'+(primary?' primary':'')+'" '+attr+'>'+esc(text)+'</button>';
function openDb(){
 return store||(store=new Promise((resolve,reject)=>{
  const r=indexedDB.open('hra-fire-drill-evidence',1);
  r.onupgradeneeded=()=>r.result.createObjectStore('evidence',{keyPath:'id'});
  r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error);
 }).catch(e=>{store=null;throw e;}));
}
async function readEvidence(){
 const db=await openDb();
 return new Promise((resolve,reject)=>{
  const r=db.transaction('evidence').objectStore('evidence').getAll();r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error);
 });
}
async function saveEvidence(items){
 const db=await openDb();
 return new Promise((resolve,reject)=>{
  const tx=db.transaction('evidence','readwrite');const bucket=tx.objectStore('evidence');
  for(const item of items)bucket.put(item);
  tx.oncomplete=resolve;tx.onabort=()=>reject(tx.error||Error('Evidence could not be saved'));
 });
}
function archive(bytes){return XLSX.CFB.read(new Uint8Array(bytes),{type:'array'});}
function entry(zip,path){
 const i=zip.FullPaths.findIndex(n=>n.slice(n.indexOf('/')+1)===path);
 if(i<0||!zip.FileIndex[i].content)throw Error('Missing '+path);
 return new Uint8Array(zip.FileIndex[i].content);
}
function xml(bytes){const x=new DOMParser().parseFromString(new TextDecoder().decode(bytes),'application/xml');if(x.querySelector('parsererror'))throw Error('Invalid document XML');return x;}
function docText(bytes,name){
 const z=archive(bytes);
 if(/\.docx$/i.test(name)){
  const body=xml(entry(z,'word/document.xml'));
  return Array.from(body.getElementsByTagNameNS('*','p'),p=>Array.from(p.getElementsByTagNameNS('*','t'),n=>n.textContent).join('')).join('\n');
 }
 const wd=entry(z,'WordDocument'),f=new DataView(wd.buffer);
 if(f.getUint16(0,true)!==0xa5ec||f.getUint16(10,true)&0x0100)throw Error(L('無法讀取這份 Word，請另存為 .docx。','Save this Word file as .docx and retry.','សូមរក្សាទុកជា .docx ហើយសាកម្តងទៀត។'));
 const tb=entry(z,f.getUint16(10,true)&0x0200?'1Table':'0Table'),t=new DataView(tb.buffer);
 let p=f.getUint32(0x01a2,true);
 while(t.getUint8(p)===1)p+=3+t.getUint16(p+1,true);
 if(t.getUint8(p)!==2)throw Error('Word text table was not found');
 const size=t.getUint32(p+1,true),pieces=(size-4)/12; p+=5;
 if(!Number.isInteger(pieces)||pieces<1||p+size>tb.length)throw Error('Invalid Word text table');
 const bodyLength=f.getUint32(0x4c,true),buf=[];
 for(let i=0;i<pieces;i++){
  const cp=t.getUint32(p+i*4,true),end=Math.min(bodyLength,t.getUint32(p+(i+1)*4,true));
  if(end<=cp)continue;
  const addr=t.getUint32(p+4*(pieces+1)+i*8+2,true),packed=Boolean(addr&0x40000000);
  const start=packed?(addr&0x3fffffff)/2:addr,stop=start+(end-cp)*(packed?1:2);
  if(stop>wd.length)throw Error('Invalid Word text position');
  buf.push(new TextDecoder(packed?'windows-1252':'utf-16le').decode(wd.slice(start,stop)));
 }
 return buf.join('').replace(/[\r\v\f\x07]/g,'\n').replace(/[\x00-\x09\x0e-\x1f]/g,'');
}
function draftWord(text){
 text=text.replace(/\u200b/g,'');
 const row={title:text.split('\n').find(line=>line.trim())?.trim()||''};
 const hit=text.match(/\b(?:Jan(?:uary)?|Feb(?:ruary)?|Mar(?:ch)?|Apr(?:il)?|May|Jun(?:e)?|Jul(?:y)?|Aug(?:ust)?|Sep(?:tember)?|Oct(?:ober)?|Nov(?:ember)?|Dec(?:ember)?)\.?\s+\d{1,2},?\s+20\d\d/i);
 const iso=text.match(/\b20\d{2}-\d{2}-\d{2}\b/)?.[0];
 if(validDate(iso))row.date=iso;
 else if(hit&&Number.isFinite(Date.parse(hit[0])))row.date=new Date(Date.parse(hit[0]+' UTC')).toISOString().slice(0,10);
 const time=text.match(/^.*(?:DRILL DATE|演習日期).*?(\d{1,2}[:：]\d{2}(?:\s*(?:[-–~]|to)\s*\d{1,2}[:：]\d{2})?)/mi);
 row.time=time?.[1]||'';
 row.participants=text.match(/FIRE DRILL PARTICIPANTS\s*[:：]\s*([^\n]+)/i)?.[1]?.trim()||'';
 const heading=/^\s*(?:(\d)[.)]\s*|\*{2,}\s*)([^\n]*)/gm;
 const sections=[...text.matchAll(heading)].filter(m=>!m[1]&&/escape|exit/i.test(m[2])||Number(m[1])>=1&&Number(m[1])<=5);
 const keys=['activity','power','attendance','firstAid','extinguish'];
 sections.forEach((m,i)=>{row[keys[Number(m[1])-1]||'exits']=((m[1]?'':m[2]+'\n')+text.slice(m.index+m[0].length,sections[i+1]?.index)).replace(/^\s*Prepared by[\s\S]*/mi,'').trim();});
 if(!sections.length)row.activity=text.trim();
 const sources=Object.fromEntries(keys.map(k=>[k,[...String(row[k]||'').matchAll(/^([A-Z][A-Z–() -]+):\s*([\s\S]*?)(?=^[A-Z][A-Z–() -]+:|(?![\s\S]))/gm)].map(m=>[m[1].trim(),peopleText(m[2])])]));
 if(sections.length){
  const attendance=String(row.attendance||'').split(/\n/).map(words).filter(Boolean);
  const used=new Set();
  row.tasks=DEFAULT_TASKS().map(task=>{
   const pattern=TASKS[task.i][4],matched=pattern&&sources[task.section]?.find(x=>pattern.test(x[0]));
   if(matched){used.add(matched);task.people=matched[1];}
   if(task.i===8)task.people=attendance[0]||'';
   if(task.i===9){const line=attendance.find(l=>/^All inspectors\b/i.test(l));if(line){task.people='All inspectors';task.note=line.replace(/^All inspectors[ \t]*/i,'');}}
   if(task.i===13)task.note=words(row.extinguish);
   return task;
  });
  for(const [section,assignments] of Object.entries(sources)){
   for(const entry of assignments.filter(x=>!used.has(x))){
    const at=row.tasks.findLastIndex(task=>task.section===section);
    row.tasks.splice(at+1,0,{section,i:-1,label:entry[0],people:entry[1],note:'',time:''});
   }
  }
  row.site=text.match(/(?:^|\n)\s*(?:SITE|VENUE|LOCATION)\s*:\s*([^\n]+)/i)?.[1]?.trim()||(/Building A\b/i.test(row.exits||'')&&/Building B\b/i.test(row.exits||'')?'Building A / Building B':'');
 }
 row.applicant=text.match(/(?:^|\n)\s*Prepared by[ \t]*:?[ \t]*([^\n]+?)(?:[ \t]+Approved by|\n|$)/i)?.[1]?.trim()||'';
 if(/^Approved by$/i.test(row.applicant))row.applicant='';
 row.sourceText=text.trim();
 return row;
}
function widget(title,body){
 if(dialog?.open)dialog.close();
 const d=D.createElement('dialog');d.className='fire-dialog';d.innerHTML='<div class="fire-head"><strong>'+esc(title)+'</strong>'+button('×','data-fire-close aria-label="Close"')+'</div><div class="fire-body">'+body+'</div>';
 D.body.append(d);dialog=d;d._urls=[];
 d.querySelector('[data-fire-close]').onclick=()=>d.close();
 d.addEventListener('close',()=>{d._urls.forEach(u=>URL.revokeObjectURL(u));d.remove();},{once:true});d.showModal();return d;
}
function localUrl(d,blob){const u=URL.createObjectURL(blob);d._urls.push(u);return u;}
const SECTIONS=[
 ['activity','演習與疏散','Drill and evacuation','សមយុទ្ធ និងការជម្លៀស'],
 ['power','設備與電源','Equipment and power','ឧបករណ៍ និងអគ្គិសនី'],
 ['attendance','集合與點名','Assembly and headcount','ការប្រមូលផ្តុំ និងរាប់ចំនួន'],
 ['firstAid','急救','First aid','សង្គ្រោះបឋម'],
 ['extinguish','滅火演練','Fire-extinguishing practice','ការអនុវត្តពន្លត់ភ្លើង']
];
const TASKS=[
 ['activity','鳴放警報','Sound the fire alarm','បន្លឺសំឡេងរោទិ៍',/^SOUNDING FIRE ALARM$/i],
 ['activity','拍照記錄','Take photographs','ថតរូប',/^TAKING PICTURES$/i],
 ['activity','確認員工走正確出口','Check that employees use the correct exits','ពិនិត្យច្រកចេញ',/^MAKING SURE EMPLOYEES EVACUATE TO THE CORRECT EXIT$/i],
 ['activity','指揮疏散','Direct the evacuation','ដឹកនាំការជម្លៀស',/^MARSHALS COMMANDS TO EVACUATE$/i],
 ['activity','確認員工抵達集合點','Check that employees reach assembly points','ពិនិត្យកន្លែងប្រមូលផ្តុំ',/^CHECK WORKERS IF THEY ARE GOING TO ASSEMBLING POINTS$/i],
 ['power','關閉機台','Switch off machines','បិទម៉ាស៊ីន',/^SWITCHING OFF MACHINES$/i],
 ['power','關閉配電總開關','Switch off distribution board mains','បិទចរន្តមេ',/^SWITCHING OF+ DB MAINS$/i],
 ['power','關門','Close doors','បិទទ្វារ',/^CLOSING DOORS$/i],
 ['attendance','確認點名結果','Confirm headcount','បញ្ជាក់ចំនួនមនុស្ស'],
 ['attendance','點名並回報','Take and report attendance','រាប់ និងរាយការណ៍វត្តមាន'],
 ['firstAid','管理緊急事故現場','Manage the emergency scene','គ្រប់គ្រងកន្លែងមានអាសន្ន',/^EMERGENCY SCENE MANAGEMENT/i],
 ['firstAid','使用急救設備','Use first-aid equipment','ប្រើឧបករណ៍សង្គ្រោះ',/^USE OF FIRST AID EQUIPMENT$/i],
 ['firstAid','記錄事故','Record incidents','កត់ត្រាហេតុការណ៍',/^RECORDING INCIDENTS$/i],
 ['extinguish','疏散後進行滅火演練','Practise extinguishing a fire after evacuation','អនុវត្តពន្លត់ភ្លើងបន្ទាប់ពីជម្លៀស']
];
const TIME=text=>[...String(text||'').matchAll(/\b([01]?\d|2[0-3])[:：]([0-5]\d)\b/g)].map(m=>m[1].padStart(2,'0')+':'+m[2]);
const DEFAULT_TASKS=()=>TASKS.map(([section],i)=>({section,i,people:'',note:'',time:''}));
const peopleText=(v)=>words(v).replace(/\s*\n\s*/g,' ');
function taskLabel(task){return task.label||(TASKS[task.i]?L(...TASKS[task.i].slice(1,4)):'');}
function history(){return A.live('drill_people').slice().sort((a,b)=>String(b.createdAt||b.updatedAt).localeCompare(String(a.createdAt||a.updatedAt))||b._k.localeCompare(a._k));}
function activePeople(){return history()[0];}
function taskFields(tasks){return tasks.map(({time,...row})=>row);}
function memberLabel(member){
 return [member.id,member.name].filter(Boolean).join(' · ');
}
function positionLabel(member){
 return [member.position,member.dept].filter(Boolean).join(' · ');
}
const teamName=v=>/^(?:all\b|sewing operators\b|security$|cutting$|warehouse$|全體|全廠|保安$)/i.test(words(v));
function memberStatus(m){
 if(m.linked&&m.id)return L('PSJHR 已連結','Linked to PSJHR','បានភ្ជាប់ PSJHR');
 if(!m.id&&teamName(m.name))return L('班組指派','Team assignment','ចាត់តាំងក្រុម');
 return m.id?L('工號待確認','ID needs confirmation','លេខត្រូវផ្ទៀងផ្ទាត់'):L('缺工號，請配對','ID missing — match in PSJHR','ខ្វះលេខបុគ្គលិក');
}
const roleHint=p=>/(?:supervisor|chief|manager|leader|nurse|compliance|asst\.?|assistant|主任|主管|經理|護理)/i.test(p||'');
function linkedFields(p){return {id:p.id,name:p.name,position:p.position,dept:p.dept,linked:true};}
function matchPersonnel(members,people){
 let n=0;
 for(const m of members){
  const match=g.HRAFireData.exact(people,m);
  if(match){Object.assign(m,linkedFields(match));n++;}
 }
 return n;
}
function personFields(m={}){
 const fields=[
  ['id','工號','Employee ID','លេខបុគ្គលិក'],['name','姓名／班組','Name or team','ឈ្មោះ ឬក្រុម'],
  ['position','職位','Job title','មុខតំណែង']
 ];
 return '<div class="fire-fields">'+fields.map(([k,z,e,h])=>'<label>'+esc(L(z,e,h))+'<input data-member-'+k+' value="'+esc(m[k]||'')+'"></label>').join('')+'</div>'+
  '<div class="fire-actions">'+button(L('找 PSJHR 員工','Find PSJHR employee','ស្វែងរកបុគ្គលិក PSJHR'),'data-lookup')+
  '<span data-lookup-note role="status"></span></div><div data-lookup-list></div>';
}
function personValues(host){
 return Object.fromEntries(['id','name','position'].map(k=>[k,words(host.querySelector('[data-member-'+k+']').value)]));
}
function bindPersonLookup(host,directory){
 const go=host.querySelector('[data-lookup]'),notes=host.querySelector('[data-lookup-note]'),output=host.querySelector('[data-lookup-list]');
 let chosen=null,version=0;
 function search(){
  const v=personValues(host),query=v.id||v.name,index=++version;
  if(!query){notes.textContent=L('輸入工號或姓名','Enter an ID or name','បញ្ចូលលេខ ឬឈ្មោះ');output.replaceChildren();return;}
  directory().then(people=>{
   if(index!==version||!host.isConnected)return;
   const byId=g.HRAFireData.search(people,query);
   const matches=byId.length||!v.id?byId:g.HRAFireData.search(people,v.name);
   notes.innerHTML=matches.length?'':people.size?esc(L('沒有相符員工，可手動填寫。','No match. You can enter details manually.','រកមិនឃើញបុគ្គលិក។')):
    esc(L('本機尚無 PSJHR 名冊。','PSJHR directory is unavailable on this device.','មិនមានបញ្ជី PSJHR ក្នុងឧបករណ៍នេះ។'))+
    ' <a href="../psjhr/" target="_blank" rel="noopener">PSJHR ↗</a>';
   output.replaceChildren();
   for(const m of matches){
    const b=D.createElement('button');b.type='button';b.className='btn';
    b.textContent=[memberLabel(m),positionLabel(m)].filter(Boolean).join(' — ');
    b.onclick=()=>{
     for(const k of ['id','name','position'])host.querySelector('[data-member-'+k+']').value=m[k]||'';
     chosen=m;output.replaceChildren();notes.textContent=L('已帶入 PSJHR 資料','PSJHR details applied','បានបញ្ចូលព័ត៌មាន PSJHR');
    };
    output.append(b);
   }
  }).catch(()=>{if(index===version)notes.textContent=L('無法讀取 PSJHR 名冊。','Could not read the PSJHR directory.','មិនអាចអានបញ្ជី PSJHR។');});
 }
 let debounce;
 for(const field of host.querySelectorAll('[data-member-id],[data-member-name]'))field.oninput=()=>{
  clearTimeout(debounce);debounce=setTimeout(search,250);
 };
 go.onclick=()=>{clearTimeout(debounce);search();};
 host._person=()=>{
  const current=personValues(host);
  return chosen&&idValue(current.id)===idValue(chosen.id)?{...linkedFields(chosen),...current}:current;
 };
}
function sourceAssignments(value){
 const split=text=>text.split(/[,;；、\n](?![^()]*\))/).map(words).filter(Boolean);
 return split(value||'').flatMap(text=>{
  const special=text.match(/^Security\s*\((Building [^:]+):\s*(.+),\s*(Building [^:]+):\s*(.+)\)$/i);
  if(special)return [[special[2],special[1]],[special[4],special[3]]];
  const match=text.match(/^(.+?)\s*\(([^()]+)\)$/)||text.match(/^(.+?)\s+for\s+(Admin|Production)[.!]?$/i);
  return [[words(match?.[1]||text).replace(/^(?:Mr|Ms|Mrs)\.\s*/i,''),words(match?.[2])]];
 });
}
function rosterData(r={},fallback=DEFAULT_TASKS()){
 const members=(r.members||[]).map(p=>({...p})),tasks=r.tasks||fallback;
 const list=tasks.map((row,index)=>{
  const task={...row,key:row.key||'task-'+index,location:row.location||''};
  if(Array.isArray(task.assignments)){task.assignments=task.assignments.map(a=>({...a}));return task;}
  task.assignments=sourceAssignments(task.people).map(([value,point])=>{
   const id=/^\d+$/.test(value)?value:'';
   const name=id?'':value;
   let member=members.find(p=>id?p.id===id:p.name?.toLowerCase()===name.toLowerCase());
   if(!member){member={key:'source-'+value.toLowerCase(),id,name};members.push(member);}
   return {member:member.key,point,legacy:true};
  });
  return task;
 });
 return {members,tasks:list};
}
function assignmentText(task,members){
 if(!Array.isArray(task.assignments))return task.people||'';
 return task.assignments.flatMap(a=>{
  const p=members.find(m=>m.key===a.member);
  const point=p&&(a.legacy!==false&&p.linked&&roleHint(a.point)?'':a.point);
  return p?[memberLabel(p)+([p.position,point,a.duty].some(Boolean)?' ('+[p.position,point,a.duty].filter(Boolean).join(' · ')+')':'')]:[];
 }).join('、');
}
function snapshotTasks(tasks,members){
 return tasks.map(t=>({...t,people:assignmentText(t,members)}));
}
function settingsFrom(draft){
 const {tasks,members}=rosterData(draft);
 return {members,tasks:snapshotTasks(taskFields(tasks),members),participants:draft.participants||'',site:draft.site||'',exits:draft.exits||'',sourceName:draft.sourceName||''};
}
function assignmentPicker(task,members){
 if(!members.length)return '<p class="fire-note">'+esc(L('請先到人員名單新增姓名或工號。','Add names or IDs to the personnel list first.','សូមបន្ថែមឈ្មោះ ឬលេខបុគ្គលិកជាមុន។'))+'</p>';
 const assigned=new Map();
 for(const a of task.assignments){
  const p=members.find(m=>m.key===a.member);
  const current=assigned.get(a.member)||{point:'',duty:'',legacy:a.legacy};
  const point=a.legacy!==false&&p?.linked&&roleHint(a.point)?'':a.point;
  current.point=[current.point,point].filter(Boolean).join(' / ');
  current.duty=[current.duty,a.duty].filter(Boolean).join(' / ');
  assigned.set(a.member,current);
 }
 return '<div class="fire-person-options"><label>'+esc(L('搜尋姓名或工號','Search names or IDs','ស្វែងរកឈ្មោះ ឬលេខ'))+
  '<input type="search" data-find-member></label>'+members.map(member=>
  '<div class="fire-option" data-person-option data-member="'+esc(member.key)+'" data-search="'+esc(memberLabel(member).toLowerCase())+'">'+
   '<label class="fire-select-person"><input type="checkbox" data-pick-member '+(assigned.has(member.key)?'checked':'')+'> '+esc(memberLabel(member))+'</label>'+
   (positionLabel(member)?'<small>'+esc(positionLabel(member))+'</small>':'')+
   '<div class="fire-assigned-point" '+(assigned.has(member.key)?'':'hidden')+'>'+
   '<label>'+esc(L('負責位置','Assigned point','ទីតាំង'))+'<input data-person-point value="'+esc(assigned.get(member.key)?.point||'')+'"></label>'+
   '<label>'+esc(L('本次職務／分工','Duty for this drill','តួនាទីក្នុងសមយុទ្ធ'))+'<input data-person-duty value="'+esc(assigned.get(member.key)?.duty||'')+'"></label></div></div>').join('')+'</div>';
}
function bindAssignmentPicker(host,update){
 const rows=[...host.querySelectorAll('[data-person-option]')],filter=host.querySelector('[data-find-member]');
 if(!filter)return;
 function apply(){
  update(rows.filter(row=>row.querySelector('[data-pick-member]').checked).map(row=>({member:row.dataset.member,point:words(row.querySelector('[data-person-point]').value),duty:words(row.querySelector('[data-person-duty]').value),legacy:false})));
 }
 filter.oninput=()=>{const q=words(filter.value).toLowerCase();for(const row of rows)row.hidden=!row.dataset.search.includes(q);};
 rows.forEach(row=>{
  const check=row.querySelector('[data-pick-member]'),point=row.querySelector('.fire-assigned-point');
  check.onchange=()=>{point.hidden=!check.checked;apply();};
  point.querySelectorAll('input').forEach(input=>input.oninput=apply);
 });
}
function taskGroups(tasks,render){
 return tasks.map((t,i)=>(tasks[i-1]?.section!==t.section?'<h3 class="fire-section">'+esc(sectionLabel(t.section))+'</h3>':'')+render(t,i)).join('');
}
function editPeople(seed){
 const records=history(),current=records[0],r=seed||current||{};
 let {tasks,members}=rosterData(r),sourceName=r.sourceName||'',view='members';
 const d=widget(L('消防演習人員與分工','Fire drill personnel and assignments','បុគ្គលិក និងតួនាទីសមយុទ្ធ'),
  '<form class="fire-roster"><div class="fire-actions fire-roster-tools">'+button(L('人員名單','Personnel list','បញ្ជីបុគ្គលិក'),'data-view="members"')+
  button(L('作業與地點','Tasks and locations','ការងារ និងទីតាំង'),'data-view="tasks"')+button(L('從 Word 帶入','Import from Word','នាំចូលពី Word'),'data-roster-import')+
  button(L('從 PSJHR 更新人員','Refresh people from PSJHR','ធ្វើបច្ចុប្បន្នភាពពី PSJHR'),'data-roster-sync')+
  '<input type="file" data-roster-file accept=".doc,.docx" hidden></div><div data-roster-pane></div>'+
  '<details><summary>'+esc(L('計劃預設資料','Plan defaults','ព័ត៌មានផែនការលំនាំដើម'))+'</summary><div class="fire-fields">'+
  ['participants','site','exits'].map(k=>inputField(FIREFIELDS.find(f=>f[0]===k),r[k])).join('')+'</div></details>'+
  (records.length?'<details><summary>'+esc(L('歷史版本','Roster history','ប្រវត្តិបញ្ជី'))+' · '+records.length+'</summary>'+records.map((v,i)=>'<details><summary>'+esc(localStamp(v.createdAt||v.updatedAt)+(i===0?' · '+L('現用','Current','បច្ចុប្បន្ន'):''))+'</summary>'+
   '<p>'+esc([v.sourceName,v.participants,v.site].filter(Boolean).join(' · '))+'</p>'+taskDetails(v.tasks)+'</details>').join('')+'</details>':'')+
  '<div class="fire-roster-save fire-actions"><button class="btn primary" type="submit">'+esc(L('儲存人員與分工','Save personnel and assignments','រក្សាទុកបុគ្គលិក និងតួនាទី'))+'</button><span data-status role="status"></span></div></form>');
 const form=d.querySelector('form'),pane=d.querySelector('[data-roster-pane]'),status=d.querySelector('[data-status]');
 const title=d.querySelector('.fire-head');
 const syncHeight=()=>d.style.setProperty('--fire-head-height',title.offsetHeight+'px');
 syncHeight();
 if(typeof ResizeObserver==='function'){
  const observer=new ResizeObserver(syncHeight);observer.observe(title);
  d.addEventListener('close',()=>observer.disconnect(),{once:true});
 }
 const input=(label,attr,value='')=>'<label>'+esc(label)+'<input '+attr+' value="'+esc(value)+'"></label>';
 let peopleRequest;
 const directory=()=>peopleRequest||(peopleRequest=g.HRAFireData.directory());
 const value=(host,attribute)=>words(host.querySelector('['+attribute+']').value);
 let openTask='';
 let editingMember='';
 function taskCard(task,i){
  const selected=assignmentText(task,members),editor=openTask===task.key;
  return '<article class="fire-record fire-duty" data-task="'+i+'"><div class="fire-task-title"><b>'+esc((i+1)+'. '+taskLabel(task))+'</b>'+
   (task.location?'<small>'+esc(task.location)+'</small>':'')+'</div><p class="fire-duty-people">'+esc(selected||L('待指派','To assign','មិនទាន់ចាត់តាំង'))+'</p><div class="fire-actions">'+
   button(L('指派人員','Assign people','ចាត់តាំងបុគ្គលិក'),'data-toggle-task aria-expanded="'+editor+'"')+
   button(L('編輯作業','Edit task','កែការងារ'),'data-edit-task')+
   (tasks[i-1]?.section===task.section?button('↑','data-move="-1" aria-label="'+esc(L('上移','Move up','ផ្លាស់ទីឡើង'))+'"'):'')+
   (tasks[i+1]?.section===task.section?button('↓','data-move="1" aria-label="'+esc(L('下移','Move down','ផ្លាស់ទីចុះ'))+'"'):'')+
   '</div>'+(editor?'<div class="fire-assignment-edit">'+assignmentPicker(task,members)+'</div>':'')+'</article>';
 }
 function paint(){
  for(const tab of d.querySelectorAll('[data-view]')){const selected=tab.dataset.view===view;tab.classList.toggle('primary',selected);tab.setAttribute('aria-pressed',selected);}
  if(view==='members'){
   pane.innerHTML='<div class="fire-add-person fire-record">'+personFields()+button(L('＋ 新增人員','＋ Add person','បន្ថែមបុគ្គលិក'),'data-add-person',true)+'</div>'+
    '<div class="fire-person-list">'+members.map((m,i)=>'<article class="fire-record" data-member-index="'+i+'"><b>'+esc(memberLabel(m))+'</b>'+
      '<small>'+esc([positionLabel(m),memberStatus(m)].filter(Boolean).join(' · '))+'</small>'+
      (editingMember===m.key?personFields(m):'')+
      '<div class="fire-actions">'+(editingMember===m.key?
       button(L('套用','Apply','អនុវត្ត'),'data-apply-person',true)+button(L('取消','Cancel','បោះបង់'),'data-cancel-person'):
       button(L('編輯人員','Edit person','កែបុគ្គលិក'),'data-edit-person')+(!m.id&&!teamName(m.name)?button(L('找工號','Find ID','ស្វែងរកលេខ'),'data-find-person-id'):'')+
       button(L('移除人員','Remove person','ដកបុគ្គលិក'),'data-remove-person'))+'</div></article>').join('')+'</div>';
   pane.querySelectorAll('.fire-add-person,[data-member-index]:has([data-member-id])').forEach(box=>bindPersonLookup(box,directory));
  }else{
   pane.innerHTML='<div class="fire-actions fire-task-tools">'+button(L('新增作業','Add task','បន្ថែមការងារ'),'data-add-task')+'</div>'+
    taskGroups(tasks,taskCard);
   const box=pane.querySelector('.fire-assignment-edit');
   if(box)bindAssignmentPicker(box,a=>{
    const card=box.closest('[data-task]'),t=tasks[+card.dataset.task];t.assignments=a;
    card.querySelector('.fire-duty-people').textContent=assignmentText(t,members)||L('待指派','To assign','មិនទាន់ចាត់តាំង');
   });
  }
 }
 function saveMember(host,target){
  const record=host._person(),{id,name}=record;
  if(!name&&!id){status.textContent=L('請輸入姓名或工號。','Enter a name or ID.','សូមបញ្ចូលឈ្មោះ ឬលេខ។');return;}
  if(members.some(m=>m!==target&&(id?id===m.id:!m.id&&name.toLowerCase()===m.name?.toLowerCase()))){
   status.textContent=L('名單已有這位人員。','This person is already listed.','បុគ្គលិកនេះមានក្នុងបញ្ជីរួចហើយ។');return;
  }
  if(target)Object.assign(target,idValue(id)!==idValue(target.id)&&!record.linked?{linked:false,dept:'',...record}:record);
  else members.push({key:crypto.randomUUID(),...record});
  status.textContent='';editingMember='';paint();
 }
 function taskSettings(task,index){
  const isNew=!task;
  const box=D.createElement('div');box.className='fire-task-settings';
  box.innerHTML='<div class="fire-fields">'+input(L('作業名稱','Task name','ឈ្មោះការងារ'),'data-task-label',task?taskLabel(task):'')+
   '<label>'+esc(L('段落','Section','ផ្នែក'))+'<select data-section>'+SECTIONS.map(([key,...labels])=>'<option value="'+key+'" '+(key===task?.section?'selected':'')+'>'+esc(L(...labels))+'</option>').join('')+'</select></label>'+
   input(L('作業地點','Task location','ទីតាំងការងារ'),'data-task-location',task?.location)+
   input(L('補充','Details','ព័ត៌មានបន្ថែម'),'data-task-note',task?.note)+'</div><div class="fire-actions">'+
   button(L('套用','Apply','អនុវត្ត'),'data-apply-task',true)+button(L('取消','Cancel','បោះបង់'),'data-cancel-task')+
   (isNew?'':button(L('移除作業','Remove task','ដកការងារ'),'data-remove-task'))+'</div>';
  pane.querySelector('.fire-task-settings')?.remove();
  (isNew?pane.querySelector('.fire-task-tools'):pane.querySelector('[data-task="'+index+'"]')).after(box);
  box.querySelector('[data-task-label]').focus();
  box.querySelector('[data-apply-task]').onclick=()=>{
   const label=value(box,'data-task-label');
   if(!label){status.textContent=L('請輸入作業名稱。','Enter a task name.','សូមបញ្ចូលឈ្មោះការងារ។');return;}
   const section=value(box,'data-section'),next={...(task||{i:-1,key:crypto.randomUUID(),assignments:[]}),section,
    location:value(box,'data-task-location'),note:value(box,'data-task-note')};
   if(isNew||label!==taskLabel(task))next.label=label;
   if(!isNew)tasks.splice(index,1);
   const insert=isNew||section!==task.section?tasks.findLastIndex(t=>SECTIONS.findIndex(s=>s[0]===t.section)<=SECTIONS.findIndex(s=>s[0]===section))+1:index;
   tasks.splice(insert,0,next);status.textContent='';paint();
  };
  box.querySelector('[data-cancel-task]').onclick=()=>box.remove();
  if(!isNew)box.querySelector('[data-remove-task]').onclick=()=>{tasks.splice(index,1);paint();};
 }
 d.querySelectorAll('[data-view]').forEach(b=>b.onclick=()=>{view=b.dataset.view;status.textContent='';paint();});
 d.querySelector('[data-roster-sync]').onclick=async()=>{
  peopleRequest=null;const people=await directory();if(!d.open)return;
  const n=matchPersonnel(members,people);
  status.textContent=L('PSJHR 已配對','Matched to PSJHR','បានផ្គូផ្គង PSJHR')+' '+n+' · '+L('個人未連結','People still unlinked','មិនទាន់ភ្ជាប់')+' '+members.filter(m=>!m.linked&&!teamName(m.name)).length;
  paint();
 };
 d.querySelector('[data-roster-import]').onclick=()=>d.querySelector('[data-roster-file]').click();
 d.querySelector('[data-roster-file]').onchange=async e=>{
  const file=e.target.files[0];if(!file)return;
  try{
   const draft=await readWord(file);
   if(!draft.tasks?.some(t=>t.people))throw Error(L('文件內未找到對應工作與人員。','No matching assignments were found in this document.','រកមិនឃើញតួនាទី និងបុគ្គលិក។'));
   if(!d.open)return;
   const data=rosterData({...draft,members});
   tasks=data.tasks;members=data.members;sourceName=draft.sourceName;
   matchPersonnel(members,await directory());
   if(!d.open)return;
   for(const key of ['participants','site','exits'])form.elements.namedItem(key).value=draft[key]||'';
   editingMember='';openTask='';view='members';status.textContent=L('已帶入 Word 人員和作業。','Personnel and tasks imported from Word.','បាននាំចូលបុគ្គលិក និងការងារពី Word។');paint();
  }catch(err){status.textContent=msg(err);}
  finally{e.target.value='';}
 };
 pane.onclick=e=>{
  const b=e.target.closest('button');if(!b)return;
  const person=b.closest('[data-member-index]'),m=person?members[+person.dataset.memberIndex]:null;
  if(b.hasAttribute('data-add-person'))saveMember(b.closest('.fire-add-person'));
  if(b.hasAttribute('data-apply-person'))saveMember(person,m);
  if(b.hasAttribute('data-edit-person')||b.hasAttribute('data-find-person-id')){
   editingMember=m.key;paint();
   const box=pane.querySelector('[data-member-index="'+person.dataset.memberIndex+'"]');
   if(b.hasAttribute('data-find-person-id'))box.querySelector('[data-lookup]').click();
   else box.querySelector('[data-member-id]')?.focus();
  }
  if(b.hasAttribute('data-cancel-person')){editingMember='';paint();}
  if(b.hasAttribute('data-remove-person')){
   members=members.filter(p=>p!==m);
   tasks.forEach(t=>{t.assignments=t.assignments.filter(a=>a.member!==m.key);});
   paint();
  }
  const card=b.closest('[data-task]'),i=card?+card.dataset.task:-1,t=tasks[i];
  if(b.hasAttribute('data-add-task'))taskSettings();
  if(b.hasAttribute('data-edit-task'))taskSettings(t,i);
  if(b.hasAttribute('data-toggle-task')){openTask=openTask===t.key?'':t.key;paint();}
  if(b.hasAttribute('data-move')){
   const to=i+Number(b.dataset.move);
   if(tasks[to]?.section===t.section){[tasks[i],tasks[to]]=[tasks[to],tasks[i]];paint();}
  }
 };
 form.onsubmit=e=>{
  e.preventDefault();
  if(activePeople()?._k!==current?._k){status.textContent=L('人員設定已有新版本，請重新開啟。','A newer roster exists. Reopen the roster.','មានបញ្ជីថ្មី។ សូមបើកឡើងវិញ។');return;}
  const data=new FormData(form);
  const v=settingsFrom({...Object.fromEntries(['participants','site','exits'].map(k=>[k,words(data.get(k))])),tasks,members,sourceName});
  if(current&&JSON.stringify(v)===JSON.stringify(settingsFrom(current))){status.textContent=L('人員設定已是最新版。','Roster settings are current.','បញ្ជីនេះជាកំណែចុងក្រោយ។');return;}
  A.put({...v,_kind:'drill_people',_k:'FPE|'+crypto.randomUUID(),createdAt:new Date().toISOString()});
  d.close();A.render();A.toast(L('已儲存人員與分工','Personnel and assignments saved','បានរក្សាទុកបុគ្គលិក និងតួនាទី'));
 };
 paint();
}
function localStamp(value){
 const d=new Date(value);
 return Number.isFinite(+d)?new Intl.DateTimeFormat('sv-SE',{dateStyle:'short',timeStyle:'short',timeZone:'Asia/Bangkok'}).format(d):'';
}
function sectionLabel(key){const s=SECTIONS.find(s=>s[0]===key);return s?L(...s.slice(1)):'';}
function taskCaption(task){
 return [task.time,task.location,task.people,task.note].filter(Boolean).join(' · ');
}
function taskEditor(tasks,members){
 return taskGroups(tasks,(task,i)=>{
  const fields=[
   ['label','作業名稱','Task name','ឈ្មោះការងារ','text'],
   ['time','開始時間','Start time','ម៉ោងចាប់ផ្តើម','time'],
   ['location','作業地點','Task location','ទីតាំងការងារ','text'],
   ['note','補充','Details','ព័ត៌មានបន្ថែម','text']
  ];
  return '<article class="fire-record fire-duty" data-plan-task="'+i+'"><b>'+esc((i+1)+'. '+taskLabel(task))+'</b>'+
   '<p data-task-caption>'+esc(taskCaption(task)||L('待指派','To assign','មិនទាន់ចាត់តាំង'))+'</p><details data-plan-assign><summary class="btn fire-edit-summary">'+
   esc(L('編輯作業、人員與地點','Edit task, people and location','ប្តូរបុគ្គលិក ទីតាំង ឬម៉ោង'))+'</summary><div class="fire-fields">'+
   fields.map(([key,z,e,k,type])=>'<label>'+esc(L(z,e,k))+'<input data-plan-field="'+key+'" type="'+type+'" value="'+esc(key==='label'?taskLabel(task):task[key]||'')+'"></label>').join('')+'</div>'+
   assignmentPicker(task,members)+'</details></article>';
 });
}
function bindPlanTasks(host,tasks,members){
 host.innerHTML=taskEditor(tasks,members);
 host.querySelectorAll('[data-plan-task]').forEach(card=>{
  const task=tasks[+card.dataset.planTask];
  const update=()=>{
   task.people=assignmentText(task,members);
   card.querySelector('b').textContent=(+card.dataset.planTask+1)+'. '+taskLabel(task);
   card.querySelector('[data-task-caption]').textContent=taskCaption(task)||L('待指派','To assign','មិនទាន់ចាត់តាំង');
  };
  card.querySelectorAll('[data-plan-field]').forEach(field=>field.oninput=()=>{task[field.dataset.planField]=words(field.value);update();});
  bindAssignmentPicker(card,assignments=>{task.assignments=assignments;update();});
 });
}
function taskDetails(tasks=[]){
 return taskGroups(tasks,(t,i)=>'<div class="fire-plan-line"><b>'+esc((i+1)+'. '+taskLabel(t))+'</b>'+
  '<p>'+esc(taskCaption(t)||L('待指派','To assign','មិនទាន់ចាត់តាំង'))+'</p></div>');
}
function inputField([key,zh,en,km,type],raw){
 const label=esc(L(zh,en,km)),value=esc(raw||''),required=['title','date'].includes(key)?' required':'';
 return '<label'+(type==='area'?' class="fire-wide"':'')+'>'+label+(type==='area'?'<textarea rows="4" name="'+key+'">'+value+'</textarea>':'<input name="'+key+'" type="'+(type||'text')+'" value="'+value+'"'+required+'>')+'</label>';
}
function newOnlinePlan(){
 const r=activePeople(),roster=rosterData(r);
 editPlan({...roster,date:A.today(),title:L('消防演習與疏散計劃','Fire drill and evacuation plan','ផែនការសមយុទ្ធអគ្គិភ័យ'),
  participants:r?.participants||'',site:r?.site||'',exits:r?.exits||'',peopleVersion:r?._k||''});
}
async function readWord(file){
 if(file.size>16*1024*1024)throw Error(L('Word 檔案超過 16 MB。','Word file exceeds 16 MB.','ឯកសារ Word លើស 16 MB។'));
 const text=docText(await file.arrayBuffer(),file.name),r=draftWord(text);
 if(!r.title)throw Error(L('Word 檔沒有可讀的文字。','No readable Word text was found.','រកមិនឃើញអត្ថបទក្នុង Word។'));
 return {...r,sourceName:file.name};
}
async function importWord(file,mode){
 try{
  const draft=await readWord(file);
  if(mode==='roster')editPeople(settingsFrom(draft));
  else editPlan(draft,file);
 }catch(e){A.toast(msg(e));}
}
function fieldsData(r){return Object.fromEntries(FIREFIELDS.map(([key])=>[key,words(r[key])]));}
function editPlan(r={},file){
 const configured=rosterData(r,[]),tasks=configured.tasks;
 const members=configured.members.slice();
 for(const m of rosterData(activePeople()).members){
  if(!members.some(p=>p.key===m.key))members.push(m);
 }
 for(const task of tasks)task.people=assignmentText(task,members);
 const [start='',end='']=TIME(r.time);
 const d=widget(L('消防演習計劃／申請','Fire drill plan / request','ផែនការសមយុទ្ធអគ្គិភ័យ'),'<form class="fire-plan-form" novalidate><div class="fire-actions fire-plan-tabs">'+
  button(L('1　計劃資料','1  Plan details','1  ព័ត៌មានផែនការ'),'data-plan-step="details"',true)+
  button(L('2　人員與分工','2  People and tasks','2  បុគ្គលិក និងការងារ'),'data-plan-step="duties"')+'</div>'+
  '<div data-plan-pane="details"><div class="fire-fields">'+
  inputField(FIREFIELDS.find(f=>f[0]==='title'),r.title)+inputField(FIREFIELDS.find(f=>f[0]==='date'),r.date)+
  '<label>'+esc(L('開始時間','Start time','ម៉ោងចាប់ផ្តើម'))+'<input name="start" type="time" value="'+esc(start)+'"></label>'+
  '<label>'+esc(L('結束時間','End time','ម៉ោងបញ្ចប់'))+'<input name="end" type="time" value="'+esc(end)+'"></label>'+
  ['site','participants','applicant'].map(k=>inputField(FIREFIELDS.find(f=>f[0]===k),r[k])).join('')+'</div>'+
  '<div class="fire-fields">'+['auditDate','auditTotal','auditSource','exits'].map(k=>inputField(FIREFIELDS.find(f=>f[0]===k),r[k])).join('')+'</div>'+
  '<div class="fire-actions">'+button(L('帶入驗廠當天出勤','Use audit-day attendance','យកវត្តមានថ្ងៃសវនកម្ម'),'data-fill-audit')+'</div><p class="fire-note" data-audit-note role="status"></p>'+
  (file?'<p class="fire-note">'+esc(file.name)+' · '+esc(L('可先核對內容後直接預覽送審。','Review the imported content and preview the request.','សូមពិនិត្យមុនផ្ញើសំណើ។'))+'</p>'+
   '<label class="fire-check"><input type="checkbox" name="setup"'+(!activePeople()&&tasks.some(t=>t.people)?' checked':'')+'> '+esc(L('一併存為以後的人員設定','Save these assignments for future drills','រក្សាការចាត់តាំងសម្រាប់ពេលក្រោយ'))+'</label>':'')+
  '</div><div data-plan-pane="duties" hidden>'+
  (tasks.length?'<div class="fire-actions">'+button(L('從 PSJHR 更新職位','Refresh titles from PSJHR','ធ្វើបច្ចុប្បន្នភាពមុខតំណែង'),'data-plan-top-refresh')+'</div>'+
   '<details><summary class="btn fire-edit-summary">'+esc(L('編輯本次人員與職位','Edit this plan’s people and job titles','កែបុគ្គលិក និងមុខតំណែង'))+'</summary>'+
   '<div data-plan-members></div></details><div data-plan-task-list></div>':'<div class="fire-fields">'+FIREFIELDS.filter(f=>f[4]==='area'&&f[0]!=='exits').map(f=>inputField(f,r[f[0]])).join('')+'</div>')+
  '</div>'+
  (r.sourceText?'<details><summary>'+esc(L('查閱 Word 原文','Read the original Word text','អានអត្ថបទ Word ដើម'))+'</summary><pre class="fire-preview">'+esc(r.sourceText)+'</pre></details>':'')+
  '<div class="fire-plan-footer"><div class="fire-actions"><button class="btn" type="submit" value="draft">'+esc(L('儲存草稿','Save draft','រក្សាសេចក្តីព្រាង'))+'</button>'+
  '<button class="btn primary" type="submit" value="review">'+esc(L('3　預覽並送審','3  Preview submission','3  មើលសំណើ'))+'</button></div><p data-status role="status"></p></div></form>');
 const form=d.querySelector('form'),status=d.querySelector('[data-status]'),list=d.querySelector('[data-plan-task-list]');
 const auditButton=form.querySelector('[data-fill-audit]'),auditNote=form.querySelector('[data-audit-note]');
 auditButton.onclick=async()=>{
  const date=form.elements.auditDate.value;
  if(!validDate(date)){auditNote.textContent=L('請先選上次驗廠日。','Select the last audit date first.');return;}
  auditButton.disabled=true;
  try{
   const [details,evidence]=await Promise.all([g.HRAFireData.attendance(date),readEvidence()]);
   if(date!==form.elements.auditDate.value)return;
   const local=attendanceReference(date,evidence);
   const psj=details.counted||local.counted||details.psjSummary;
   const n=psj?.present??details.report?.present??local.report?.present;
   if(n==null)throw Error(L('找不到這天的出勤，可手動補入。','No attendance found for this date. You can enter it manually.'));
   form.elements.auditTotal.value=n;
   form.elements.auditSource.value=psj?'PSJHR':'HRA';
   auditNote.textContent=L('已帶入當天出勤。','Audit-day attendance applied.');
  }catch(e){auditNote.textContent=msg(e);}finally{auditButton.disabled=false;}
 };
 form.elements.auditDate.onchange=()=>{
  form.elements.auditTotal.value='';form.elements.auditSource.value='';auditNote.textContent='';
 };
 function showStep(key){
  for(const pane of form.querySelectorAll('[data-plan-pane]'))pane.hidden=pane.dataset.planPane!==key;
  for(const b of form.querySelectorAll('[data-plan-step]')){
   const on=b.dataset.planStep===key;
   b.classList.toggle('primary',on);b.setAttribute('aria-pressed',on);
  }
  d.scrollTop=0;
 }
 for(const b of form.querySelectorAll('[data-plan-step]'))b.onclick=()=>showStep(b.dataset.planStep);
 if(list){
  const peopleHost=d.querySelector('[data-plan-members]');
  let request,editing='';
  const directory=()=>request||(request=g.HRAFireData.directory());
  function paintPlanTasks(){
   const opened=[...list.querySelectorAll('details[data-plan-assign][open]')].map(n=>n.closest('[data-plan-task]').dataset.planTask);
   for(const t of tasks)t.people=assignmentText(t,members);
   bindPlanTasks(list,tasks,members);
   for(const i of opened)list.querySelector('[data-plan-task="'+i+'"] details').open=true;
  }
  function paintPlanPeople(){
   const assigned=new Set(tasks.flatMap(t=>t.assignments.map(a=>a.member)));
   peopleHost.innerHTML='<div class="fire-record" data-plan-person-editor>'+personFields(members.find(x=>x.key===editing))+
     '<div class="fire-actions">'+button(editing?L('套用更改','Apply changes','អនុវត្ត'):L('＋ 新增本次人員','＋ Add person for this plan','បន្ថែមបុគ្គលិក'),'data-apply-plan-person',true)+
     button(L('更新 PSJHR 職位','Refresh PSJHR job titles','ធ្វើបច្ចុប្បន្នភាពមុខតំណែង'),'data-refresh-plan-people')+'</div></div>'+
     '<div class="fire-person-list">'+members.filter(p=>assigned.has(p.key)||p.key===editing).map(p=>
      '<article class="fire-record" data-plan-member="'+esc(p.key)+'"><b>'+esc(memberLabel(p))+'</b><small>'+esc(positionLabel(p))+'</small><div class="fire-actions">'+
      button(L('編輯人員','Edit person','កែបុគ្គលិក'),'data-edit-plan-person')+button(L('移除本次人員','Remove from this plan','ដកចេញពីផែនការ'),'data-remove-plan-person')+'</div></article>').join('')+'</div>';
   const editor=peopleHost.querySelector('[data-plan-person-editor]');
   bindPersonLookup(editor,directory);
   const noted=editor.querySelector('[data-lookup-note]');
   editor.querySelector('[data-apply-plan-person]').onclick=()=>{
    const record=editor._person(),{id,name}=record;
    if(!id&&!name){noted.textContent=L('請輸入姓名或工號。','Enter a name or ID.','សូមបញ្ចូលឈ្មោះ ឬលេខ។');return;}
    if(members.some(m=>m.key!==editing&&(id?idValue(m.id)===idValue(id):!m.id&&m.name?.toLowerCase()===name.toLowerCase()))){
     noted.textContent=L('名單已有這位人員。','This person is already listed.','បុគ្គលិកនេះមានក្នុងបញ្ជីរួចហើយ។');return;
    }
    const p=members.find(m=>m.key===editing);
    if(p)Object.assign(p,idValue(id)!==idValue(p.id)&&!record.linked?{linked:false,dept:'',...record}:record);
    else members.push({key:crypto.randomUUID(),...record});
    editing='';paintPlanTasks();paintPlanPeople();
    peopleHost.querySelector('[data-lookup-note]').textContent=p?L('已更新本次人員。','Person updated for this plan.','បានកែបុគ្គលិក។'):
     L('已加入，請到作業卡勾選。','Added. Select the person on the task card.','បានបន្ថែមបុគ្គលិក។');
   };
   editor.querySelector('[data-refresh-plan-people]').onclick=async()=>{
    request=null;const people=await directory();
    if(!d.open)return;
    const n=matchPersonnel(members,people);
    paintPlanTasks();paintPlanPeople();
    peopleHost.querySelector('[data-lookup-note]').textContent=L('PSJHR 已配對','Matched to PSJHR','បានផ្គូផ្គង PSJHR')+': '+n;
   };
  }
  peopleHost.onclick=e=>{
   const row=e.target.closest('[data-plan-member]');if(!row)return;
   if(e.target.closest('[data-edit-plan-person]')){
    editing=row.dataset.planMember;paintPlanPeople();peopleHost.querySelector('[data-member-id]').focus();
   }
   if(e.target.closest('[data-remove-plan-person]')){
    for(const task of tasks)task.assignments=task.assignments.filter(a=>a.member!==row.dataset.planMember);
    const i=members.findIndex(m=>m.key===row.dataset.planMember);if(i>=0)members.splice(i,1);
    editing='';paintPlanTasks();paintPlanPeople();
   }
  };
  paintPlanTasks();paintPlanPeople();
  d.querySelector('[data-plan-top-refresh]').onclick=async()=>{
   request=null;const people=await directory();
   if(!d.open)return;
   const n=matchPersonnel(members,people);paintPlanTasks();paintPlanPeople();
   status.textContent=L('PSJHR 已配對','Matched to PSJHR','បានផ្គូផ្គង PSJHR')+' · '+n;
  };
  if(file||!r._k)directory().then(people=>{
   if(d.open&&matchPersonnel(members,people)){paintPlanTasks();if(!peopleHost.contains(D.activeElement))paintPlanPeople();}
  }).catch(()=>{});
 }
 const busy=on=>form.querySelectorAll('[type=submit]').forEach(b=>b.disabled=on);
 form.onsubmit=async event=>{
  event.preventDefault();busy(true);
  try{
   const data=new FormData(form),v=fieldsData({...r,...Object.fromEntries(data)}),next=snapshotTasks(tasks,members),startTime=words(data.get('start')),endTime=words(data.get('end'));
   v.time=[startTime,endTime].filter(Boolean).join('–')||(!TIME(r.time).length?r.time||'':'');
   if(!v.title||!validDate(v.date)){showStep('details');throw Error(L('請確認計劃名稱和日期。','Check the title and date.','សូមពិនិត្យចំណងជើង និងកាលបរិច្ឆេទ។'));}
   if((v.auditDate&&(!validDate(v.auditDate)||v.auditDate>v.date))||
      (v.auditTotal!==''&&(!v.auditDate||!/^\d+$/.test(v.auditTotal)))) {
    showStep('details');throw Error(L('請確認驗廠日期及出勤人數。','Check the last audit date and attendance count.'));
   }
   if(endTime&&(!startTime||endTime<startTime))throw Error(L('結束時間須在開始時間之後。','End time must follow start time.','ម៉ោងបញ្ចប់ត្រូវនៅក្រោយម៉ោងចាប់ផ្តើម។'));
   const current=r._k&&A.live('drill_plan').find(x=>x._k===r._k);
   if(r._k&&(current?.updatedAt!==r.updatedAt||reviewing(current)||current.approval?.state==='approved'))throw Error(L('資料已更新，請重新開啟。','The record changed. Reopen it and retry.','កំណត់ត្រាបានផ្លាស់ប្តូរ។'));
   const existing=!r._k&&file&&A.live('drill_plan').find(p=>p.date===v.date&&p.title===v.title&&p.sourceName===file.name);
   if(existing&&!canEdit(existing))throw Error(L('同名計劃已送審，請用新計劃名稱另存。','This plan is already in review. Use a new plan title.','ផែនការនេះកំពុងពិនិត្យ។ សូមប្រើចំណងជើងថ្មី។'));
   if(existing){v.time||=existing.time||'';v.applicant||=existing.applicant||'';v.site||=existing.site||'';}
   const key=r._k||existing?._k||'FP|'+crypto.randomUUID(),sourceName=file?.name||r.sourceName||'';
   if(file)await saveEvidence([{id:'source|'+key,type:'source',date:v.date,name:file.name,blob:file}]);
   else if(r._k&&v.date!==r.date){const source=await planSource(r._k);if(source)await saveEvidence([{...source,date:v.date}]);}
   let peopleVersion=r.peopleVersion||'';
   if(file&&data.has('setup')){
    const setting=settingsFrom({...r,...v,sourceName,tasks:next,members}),currentPeople=activePeople();
    if(currentPeople&&JSON.stringify(settingsFrom(currentPeople))===JSON.stringify(setting))peopleVersion=currentPeople._k;
    else{
     peopleVersion='FPE|'+crypto.randomUUID();
     A.put({...setting,_kind:'drill_people',_k:peopleVersion,createdAt:new Date().toISOString()});
    }
   }
   const changed=JSON.stringify([fieldsData(r),r.tasks||[]])!==JSON.stringify([v,next]);
   const assigned=new Set(next.flatMap(t=>t.assignments.map(a=>a.member)));
   const record={...r,...v,tasks:next,members:members.filter(p=>assigned.has(p.key)),peopleVersion,_kind:'drill_plan',_k:key,sourceName,approval:changed?null:r.approval};
   A.put(record);
   month=ym(v.date);A.showMonth(month);
   if(event.submitter?.value==='review')await previewRequest(record);
   else{d.close();A.toast(L('已儲存草稿','Draft saved','បានរក្សាសេចក្តីព្រាង'));}
  }catch(e){status.textContent=msg(e);}
  finally{busy(false);}
 };
}
function reviewState(r){
 const states={
  submitted:L('待 Phary 審閱','Awaiting Phary’s review','រង់ចាំ Phary ពិនិត្យ'),
  reviewed:L('待 Paul 核可','Awaiting Paul’s approval','រង់ចាំ Paul អនុម័ត'),
  approved:L('已核可','Approved','បានអនុម័ត'),
  rejected:L('已退回','Returned','បានបញ្ជូនត្រឡប់')
 };
 return states[r.approval?.state]||L('草稿','Draft','សេចក្តីព្រាង');
}
const reviewing=r=>['submitted','reviewed'].includes(r.approval?.state);
const canEdit=r=>!reviewing(r)&&r.approval?.state!=='approved';
const planSource=async key=>(await readEvidence().catch(()=>[])).find(x=>x.id==='source|'+key);
const planFields=r=>FIREFIELDS.filter(([k])=>r[k]&&(!r.tasks?.length||!SECTIONS.some(s=>s[0]===k)));
async function planCard(key){
 const r=A.live('drill_plan').find(x=>x._k===key);if(!r)return;
 const pending=reviewing(r);
 const body=planFields(r).map(([k,zh,en,km])=>'<dt>'+esc(L(zh,en,km))+'</dt><dd>'+esc(r[k])+'</dd>').join('');
 const d=widget(r.title,'<p>'+esc(reviewState(r))+'</p><div class="fire-actions">'+
  (canEdit(r)?button(L('編輯計劃','Edit plan','កែផែនការ'),'data-edit')+
   button(L('刪除草稿','Delete draft','លុបសេចក្តីព្រាង'),'data-remove-plan'): '')+
  (pending?button(L('讀取審閱／核可進度','Refresh review status','ធ្វើបច្ចុប្បន្នភាព'),'data-check'):
   r.approval?.state!=='approved'?button(L('預覽 Telegram 送審','Preview Telegram request','មើលសំណើតាម Telegram'),'data-preview',true):'')+'</div>'+
  '<dl class="fire-detail">'+body+'</dl>'+taskDetails(r.tasks)+'<div data-source></div><p data-status role="status"></p>');
 const f=await planSource(key);
 const source=d.querySelector('[data-source]');
 if(f&&d.isConnected){const a=D.createElement('a');a.href=localUrl(d,f.blob);a.download=f.name;a.textContent=f.name;source.append(a);}
 else if(r.sourceName)source.textContent=r.sourceName;
 if(!d.isConnected)return;
 const edit=d.querySelector('[data-edit]');if(edit)edit.onclick=()=>editPlan(r);
 const remove=d.querySelector('[data-remove-plan]');if(remove)remove.onclick=()=>{
  const current=A.live('drill_plan').find(p=>p._k===key);
  if(!current||!canEdit(current))return;
  if(g.confirm(L('刪除這份計劃草稿？','Delete this draft plan?','លុបសេចក្តីព្រាងនេះ?'))){A.del(key);d.close();A.render();}
 };
 const preview=d.querySelector('[data-preview]');if(preview)preview.onclick=()=>previewRequest(r);
 const check=d.querySelector('[data-check]');if(check)check.onclick=async()=>{
  check.disabled=true;const st=d.querySelector('[data-status]');
  try{
   const raw=await A.post({action:'approvalStatus',batchId:r.approval.batch}),out=raw.data||raw;
   const choice=out.items?.find(x=>(x.key||x.itemId||x.id)===r.approval.key);
   const state=String(choice?.status||choice?.decision||out.status||'').toLowerCase();
   const reviewed=choice?.reviewedAt||out.reviewedAt||out.reviewed===true||['reviewed','pending_approval','awaiting_approval'].includes(state);
   const next={approved:'approved',rejected:'rejected',returned:'rejected'}[state]||(reviewed?'reviewed':r.approval.state);
   if(next!==r.approval.state){
    const curr=A.live('drill_plan').find(x=>x._k===key);
    if(curr?.approval?.batch===r.approval.batch)A.put({...curr,approval:{...curr.approval,state:next}});
    A.render();await planCard(key);
   }else st.textContent=reviewState(r);
  }catch(e){st.textContent=msg(e);}finally{check.disabled=false;}
 };
}
function dataUrl(blob){
 return new Promise((resolve,reject)=>{
  const f=new FileReader();f.onload=()=>resolve(f.result);f.onerror=()=>reject(f.error);f.readAsDataURL(blob);
 });
}
function dateWithWeekday(date){
 const day=new Date(date+'T00:00:00Z').getUTCDay();
 return date+'（星期'+'日一二三四五六'[day]+' / '+['Sun','Mon','Tue','Wed','Thu','Fri','Sat'][day]+'）';
}
function planSummaryLines(r){
 const rows=['🧯 '+r.title,'━━━━━━━━━━━━━━━━',
  '📅 演習日期 / Drill date　'+dateWithWeekday(r.date),
  '🕒 演習時間 / Time　'+(r.time||'待確認 / To be confirmed')];
 for(const [key,zh,en] of FIREFIELDS.filter(([k])=>['site','participants','applicant'].includes(k))){
  if(r[key])rows.push(zh+' / '+en+'　'+r[key]);
 }
 if(validDate(r.auditDate)){
  rows.push('', '📋 上次驗廠 / Last audit　'+dateWithWeekday(r.auditDate));
  if(r.auditTotal!==''&&r.auditTotal!=null)rows.push('當天出勤 / Attendance　'+r.auditTotal+(r.auditSource?' · '+r.auditSource:''));
 }
 return rows;
}
function planMessage(r){
 const lines=planSummaryLines(r);
 if(r.tasks?.length)r.tasks.forEach((t,i)=>{
  const section=SECTIONS.find(s=>s[0]===t.section),template=TASKS[t.i];
  if(section&&r.tasks[i-1]?.section!==t.section)lines.push('','━━ '+section[1]+' / '+section[2]+' ━━');
  lines.push('',(i+1)+'. '+(t.label||(template?template[1]+' / '+template[2]:'作業 / Task')));
  if(t.time)lines.push('   時間 / Time　'+t.time);
  if(t.location)lines.push('   地點 / Location　'+t.location);
  const people=assignmentText(t,r.members||[])||t.people;
  lines.push('   負責人 / Assigned　'+(people||'待指派 / To assign'));
  if(t.note)lines.push('   說明 / Details　'+t.note);
 });
 else for(const [key,zh,en] of FIREFIELDS.filter(([k])=>SECTIONS.some(sec=>sec[0]===k))){
  if(r[key])lines.push('',zh+' / '+en,r[key]);
 }
 if(r.exits)lines.push('','疏散出口與備註 / Evacuation exits and notes',r.exits);
 lines.push('','━━━━━━━━━━━━━━━━','① 審閱 / Review　Phary','② 核可 / Approval　Paul');
 return lines.join('\n');
}
async function previewRequest(r){
 const d=widget(L('Phary 審閱 → Paul 核可','Phary reviews → Paul approves','Phary ពិនិត្យ → Paul អនុម័ត'),
  '<div class="fire-actions">'+button(L('返回修改','Back to edit','ត្រឡប់ទៅកែ'),'data-review-edit')+
   button(L('確認送 Telegram 群組','Send to Telegram group','ផ្ញើទៅក្រុម Telegram'),'data-submit',true)+'</div>'+
   '<p data-ready role="status"></p><span data-status role="status"></span><pre class="fire-preview"></pre><p data-attachment></p>');
 const lines=planMessage(r);
 const missing=!r.sourceText&&!r.time?L('演習時間','Time','ម៉ោង'):'';
 const gaps=r.sourceText?[]:[missing,!r.site&&L('地點','Location','ទីតាំង'),!r.applicant&&L('申請人','Applicant','អ្នកស្នើ'),
  !r.participants&&L('參加對象','Participants','អ្នកចូលរួម'),!(r.tasks?.some(t=>t.people)||r.activity)&&L('工作分工','Assignments','ការចាត់តាំង')].filter(Boolean);
 d.querySelector('[data-review-edit]').onclick=()=>editPlan(r);
 d.querySelector('[data-ready]').textContent=gaps.length?L('送審前請補齊','Required for review','ត្រូវបំពេញ')+' · '+gaps.join('、'):
  L('確認內容後即可送審。','Send once the details are confirmed.','សូមផ្ទៀងផ្ទាត់មុនផ្ញើ។');
 d.querySelector('pre').textContent=lines;
 const b=d.querySelector('[data-submit]'),st=d.querySelector('[data-status]');b.disabled=true;
 const f=await planSource(r._k);
 if(!d.isConnected)return;
 const attach=d.querySelector('[data-attachment]');
 if(f){
  const a=D.createElement('a');a.href=localUrl(d,f.blob);a.download=f.name;a.textContent=f.name;attach.append(a);
  if(f.blob.size>5*1024*1024)attach.append(' · '+L('原檔超過 5 MB，Telegram 將顯示完整計畫文字。','The source exceeds 5 MB; Telegram will show the full plan text.'));
 }
 else if(r.sourceName)attach.textContent=L('會送出目前預覽的計畫文字。','The plan text shown in the preview will be sent.','អត្ថបទផែនការនឹងផ្ញើជាមួយសំណើ។');
 b.disabled=Boolean(gaps.length);
 b.onclick=async()=>{
  b.disabled=true;
  try{
   if(!r.sourceText&&(!r.time||!r.site||!r.applicant||!r.participants||!(r.tasks?.some(t=>t.people)||r.activity)))throw Error(L('送審前請補演習時間、地點、申請人、參加對象及工作分工。','Complete time, location, applicant, participants and assignments before submitting.','សូមបំពេញម៉ោង ទីតាំង អ្នកស្នើ អ្នកចូលរួម និងការចាត់តាំង។'));
   const current=A.live('drill_plan').find(x=>x._k===r._k);
   if(current?.updatedAt!==r.updatedAt||reviewing(current)||current.approval?.state==='approved')throw Error(L('資料已更新，請重新開啟。','The record changed. Reopen it and retry.','កំណត់ត្រាបានផ្លាស់ប្តូរ។'));
   const source=f?.blob?.size&&f.blob.size<=5*1024*1024
    ? {name:f.name,base64:(await dataUrl(f.blob)).split(',')[1]} : null;
   const revision=(await hash(new TextEncoder().encode(JSON.stringify([r._k,lines,r.approval?.batch||''])))).slice(0,24);
   const key='FP-'+revision,period=ym(r.date),actor=r.applicant||L('消防演習計劃','Fire drill plan','ផែនការសមយុទ្ធ');
   const intro=planSummaryLines(r).concat('', '① 審閱 / Review　Phary', '② 核可 / Approval　Paul').join('\n');
   const raw=await A.post({action:'approvalRequest',type:'approvalRequest',tool:'safety',module:'safety',scope:'fire_drill_plan',
    schemaVersion:2,reportKind:'fire_drill_plan',route:'review',title:r.title,lang:'both',period,batch:key,count:1,idempotencyKey:key,
    requestedBy:actor,applicant:actor,checker:actor,inspector:actor,requestedAt:localStamp(Date.now()),
    approverId:localStorage.getItem('ac_hra_approver_id')||'',
    firePlanText:lines,firePlanSource:source,
    items:[{key,id:key,name:r.title,date:r.date,period,kind:'fire_drill_plan',info:intro}]});
   const out=raw.data||raw;
   if(!out.batchId||!out.messageId||out.sentToGroup===false)throw Error(L('尚未收到群組送達確認。可稍後重試。','Group delivery was not confirmed. Retry later.','មិនទាន់បញ្ជាក់ការផ្ញើទៅក្រុម។'));
   A.put({...r,approval:{batch:out.batchId,key,message:out.messageId,state:'submitted'}});
   d.close();A.render();A.toast(L('已送到 Telegram 群組，待 Phary 審閱','Delivered to the Telegram group for Phary’s review','បានផ្ញើទៅក្រុម Telegram សម្រាប់ Phary ពិនិត្យ'));
  }catch(e){st.textContent=msg(e);b.disabled=false;}
 };
}
function labelKind(type){return type==='photo'?L('演習照片','Drill photos','រូបថតសមយុទ្ធ'):type==='reference'?L('計劃、地圖與簡報','Plans, maps & slides','ផែនការ ផែនទី និងស្លាយ'):L('簽到表與培訓名單','Sign-in sheets & training roster','បញ្ជីវត្តមាន និងបណ្តុះបណ្តាល');}
function loadScanner(){
 if(window.VRTLogScan)return Promise.resolve(g.VRTLogScan);
 return scanner||(scanner=new Promise((res,rej)=>{
  const js=D.createElement('script');js.src='../ac-ga-exp/shared/vrt-log-scan.js?v=20261213.t180';js.onload=()=>g.VRTLogScan?res(g.VRTLogScan):rej(Error('Scanner unavailable'));js.onerror=()=>rej(Error('Scanner unavailable'));D.head.append(js);
 }).catch(e=>{scanner=null;throw e;}));
}
async function staffMap(){return g.HRAFireData.directory();}
async function evidenceItem(type,date,blob,info={}){
 const fileHash=await hash(await blob.arrayBuffer());
 return {...info,id:[date,type,fileHash].join('|'),type,date,blob};
}
const chooseDate=()=>A.live('drill').filter(r=>!r.planned&&inPeriod(r.date)).sort(byDate)[0]?.date||'';
function importOptions(date){
 return '<p class="fire-note">'+esc(L('Word 帶入可編輯計劃。照片與簽到可直接加入已完成的演習。','Import Word into an editable plan. Attach photos and sign-ins to a completed drill.','នាំចូល Word ទៅផែនការដែលអាចកែបាន។ បន្ថែមរូបថត និងបញ្ជីវត្តមាន។'))+'</p>'+
  '<label class="fire-inline">'+esc(L('紀錄日期','Record date','កាលបរិច្ឆេទ'))+' <input data-date type="date" value="'+esc(date||chooseDate())+'"></label>'+
  '<div class="fire-actions">'+button(L('PowerPoint (.pptx)','PowerPoint (.pptx)','PowerPoint (.pptx)'),'data-pick="pptx"',true)+button(L('匯入 Word 計劃 / ZIP','Import Word plan / ZIP','នាំចូលផែនការ Word / ZIP'),'data-pick="bundle"')+button(L('選演習照片','Select drill photos','ជ្រើសរូបថត'),'data-pick="photo"')+
  button(L('辨識簽到（照片／PDF／Excel）','Read sign-ins (image / PDF / Excel)','អានវត្តមាន រូបភាព / PDF / Excel'),'data-scan')+'</div>'+
  '<input type="file" data-file="bundle" accept=".doc,.docx,.zip,.pptx" hidden><input type="file" data-file="pptx" accept=".pptx" hidden><input type="file" data-file="photo" accept="image/*" multiple hidden><p data-status role="status"></p>';
}
async function saveBatch(items){
 const old=new Map((await readEvidence()).map(x=>[x.id,x]));
 const add=[],update=[];
 for(const item of items){
  const prior=old.get(item.id);
  if(!prior){old.set(item.id,item);add.push(item);}
  else if(item.slide&&item.type==='roster'&&item.rows?.length){
   const rows=new Map((prior.rows||[]).map(r=>[r.i,r]));
   for(const row of item.rows){
    const match=rows.get(row.i);
    if(!match||!match.verified)rows.set(row.i,{...match,...row,candidate:row.candidate||match?.candidate||''});
   }
   update.push({...prior,text:item.text||prior.text,training:item.training||prior.training,rows:[...rows.values()]});
  }else if(item.text&&item.text!==prior.text)update.push({...prior,text:item.text});
 }
 await saveEvidence([...add,...update]);
 return add.length;
}
async function importPowerPoint(file,date=chooseDate()){
 const title=L('PowerPoint 匯入預覽','PowerPoint import preview','មើលការនាំចូល PowerPoint');
 const d=widget(title,'<p data-status role="status"></p>');
 const state=d.querySelector('[data-status]');
 state.textContent=L('正在讀取投影片…','Reading slides…','កំពុងអានស្លាយ…');
 let deck;
 try{
  deck=await g.HRAFirePptx.readDeck(file,(i,n)=>{state.textContent=L('正在讀取投影片','Reading slides','កំពុងអានស្លាយ')+' '+i+'/'+n;});
 }catch(e){state.textContent=msg(e);return;}
 if(!d.isConnected)return;
 const K={photo:labelKind('photo'),roster:labelKind('roster'),reference:labelKind('reference'),skip:L('略過','Skip','រំលង')};
 const itemContext=i=>L('投影片','Slide','ស្លាយ')+' '+i.slides.join(', ')+' · '+i.name;
 const choices=item=>Object.entries(K).map(([v,label])=>'<option value="'+v+'" '+(item.kind===v?'selected':'')+'>'+esc(label)+'</option>').join('');
 const deckText=deck.slides.filter(s=>s.caption).map(s=>L('投影片','Slide','ស្លាយ')+' '+s.n+'\n'+s.caption).join('\n\n');
 d.querySelector('.fire-body').innerHTML='<p class="fire-note">'+esc(file.name)+' · '+deck.slides.length+' '+esc(L('張投影片','slides','ស្លាយ'))+'</p>'+
  '<label class="fire-inline">'+esc(L('匯入到哪一天','Attach to date','ភ្ជាប់ទៅកាលបរិច្ឆេទ'))+' <input data-date type="date" value="'+esc(date)+'"></label>'+
  '<p class="fire-note">'+esc(L('簡報標註與照片日期可能不同。請核對日期和分類，可略過往年圖片。','Slide captions may differ from photo dates. Confirm the date and categories, and skip older material.','សូមពិនិត្យកាលបរិច្ឆេទ និងប្រភេទរូបភាព។'))+'</p>'+
  (deck.dates.length?'<p class="fire-note">'+esc(L('簡報標註的日期','Dates printed on slides','កាលបរិច្ឆេទលើស្លាយ')+' · '+deck.dates.join(' · '))+'</p>':'')+
  (deck.tables.length?'<label class="fire-check"><input type="checkbox" data-ppt-tables checked> '+esc(L('加入簡報人員表供核對','Import slide personnel tables for review','នាំចូលតារាងបុគ្គលិក'))+' · '+deck.tables.reduce((n,t)=>n+t.rows.length,0)+'</label>':'')+
  '<details><summary>'+esc(L('投影片文字','Slide text','អត្ថបទស្លាយ'))+'</summary><pre class="fire-preview">'+esc(deckText||L('沒有可直接讀取的文字。','No embedded text.','គ្មានអត្ថបទក្នុងឯកសារ។'))+'</pre></details>'+
  '<div class="fire-ppt-grid">'+deck.items.map((item,i)=>'<article data-media="'+i+'">'+
   '<img loading="lazy" src="'+localUrl(d,item.blob)+'" alt="'+esc(itemContext(item))+'"><strong>'+esc(itemContext(item))+'</strong>'+
   '<label>'+esc(L('分類','Category','ប្រភេទ'))+' <select data-kind '+(item.invalid?'disabled':'')+'>'+choices(item)+'</select></label>'+
   '<label data-training-field hidden>'+esc(L('培訓名稱','Training name','ឈ្មោះវគ្គ'))+' <input data-training></label><div data-read-result></div>'+(item.caption?'<details><summary>'+esc(L('投影片標註','Slide captions','ចំណងជើងស្លាយ'))+'</summary><pre class="fire-preview">'+esc(item.caption)+'</pre></details>':'')+'</article>').join('')+'</div>'+
  '<div class="fire-actions">'+button(L('辨識圖片日期、文字與工號','Read dates, text & employee IDs','អានកាលបរិច្ឆេទ អត្ថបទ និងលេខបុគ្គលិក'),'data-ocr')+
  button(L('確認匯入選取內容','Import selected content','បញ្ជាក់ការនាំចូល'),'data-commit',true)+'</div><p data-status role="status"></p>';
 const st=d.querySelector('[data-status]'),ocr=d.querySelector('[data-ocr]'),commit=d.querySelector('[data-commit]');
 const changed=()=>{for(const box of d.querySelectorAll('[data-media]')){
  const item=deck.items[+box.dataset.media];item.kind=box.querySelector('[data-kind]').value;
  item.training=words(box.querySelector('[data-training]').value);
 }};
 const trainingName=value=>/(?:f[i1]rst|frst)\s*(?:a[i1l]d|ard)|急救/i.test(value)?'First aid':/evacuat|fire drill|消防|疏散/i.test(value)?'Fire drill & evacuation':'';
 function paintResult(){
  for(const box of d.querySelectorAll('[data-media]')){
   const item=deck.items[+box.dataset.media],target=box.querySelector('[data-read-result]');
   const field=box.querySelector('[data-training-field]'),input=field.querySelector('input');
   field.hidden=item.kind!=='roster';
   if(!input.value)input.value=trainingName(item.text+' '+item.caption);
   const rows=item.kind==='roster'&&item.rows.length?'<small>'+item.rows.length+' '+esc(L('候選列','possible rows','ជួរដែលអាចមាន'))+'</small>':'';
   const read=item.text?'<details><summary>'+esc(L('辨識文字','Recognized text','អត្ថបទដែលអានបាន'))+'</summary><pre class="fire-preview">'+esc(item.text)+'</pre></details>':'';
   target.innerHTML=rows+read;
  }
 }
 paintResult();
 d.querySelector('.fire-ppt-grid').onchange=()=>{changed();paintResult();};
 const lock=on=>{ocr.disabled=on;commit.disabled=on;d.querySelectorAll('[data-kind]').forEach(b=>{b.disabled=on||deck.items[+b.closest('[data-media]').dataset.media].invalid;});};
 ocr.onclick=async()=>{
  changed();lock(true);
  try{
   const items=deck.items.filter(item=>item.kind!=='skip'&&!item.recognized);
   if(items.length)await g.HRAFirePptx.scan(items,(i,n)=>{st.textContent=L('辨識中','Reading images','កំពុងអានរូបភាព')+' '+i+'/'+n;});
   st.textContent=L('已完成辨識，可展開查看。','Recognition complete. Expand to review.','បានអានរួច សូមពិនិត្យ។');
  }catch(e){st.textContent=msg(e);}
  finally{paintResult();lock(false);}
 };
 commit.onclick=async()=>{
  changed();lock(true);
  try{
   const day=d.querySelector('[data-date]').value;
   if(!validDate(day))throw Error(L('請確認匯入日期。','Confirm the import date.','សូមបញ្ជាក់កាលបរិច្ឆេទ។'));
   const result=[];
   for(const item of deck.items.filter(x=>x.kind!=='skip')){
    const training=item.training||trainingName(item.text+' '+item.caption)||L('待核對培訓','Training to verify','ត្រូវពិនិត្យវគ្គបណ្តុះបណ្តាល');
    const rows=item.kind==='roster'?item.rows.map(r=>({...r,training,signed:false,signatureHint:r.signed===true})):[];
    result.push(await evidenceItem(item.kind,day,item.blob,{name:file.name+' · '+itemContext(item),label:itemContext(item),
     rows,training:item.kind==='roster'?training:'',slide:item.slide,text:item.text||item.caption}));
   }
   if(d.querySelector('[data-ppt-tables]')?.checked){
    const tables=deck.tables.filter(t=>!t.dates.length||t.dates.includes(day));
    for(const t of tables){
     const label=L('投影片人員表','Slide personnel table','តារាងបុគ្គលិក')+' · '+t.n+'.'+t.table;
     const rows=t.rows.map(r=>({...r,signed:false,verified:false}));
     const source=new Blob([JSON.stringify({slide:t.n,table:t.table,rows})],{type:'application/json'});
     result.push(await evidenceItem('roster',day,source,{name:file.name+' · '+label,label,rows,slide:t.n,text:t.caption}));
    }
   }
   result.push(await evidenceItem('reference',day,file,{name:file.name,label:L('PowerPoint 原檔','Original PowerPoint','PowerPoint ដើម'),text:deckText}));
   const n=await saveBatch(result);
   month=ym(day);A.showMonth(month);d.close();
   A.toast(L('PowerPoint 已匯入此裝置','PowerPoint imported on this device','បាននាំចូល PowerPoint ក្នុងឧបករណ៍')+' · '+n);
   await evidenceCard(day,result.some(x=>x.type==='roster')?'roster':result.some(x=>x.type==='photo')?'photo':'reference');
  }catch(e){st.textContent=msg(e);lock(false);}
 };
}
async function openImport(date){
 const d=widget(L('消防演習智慧匯入','Smart import for fire drills','នាំចូលសមយុទ្ធឆ្លាតវៃ'),importOptions(typeof date==='string'?date:''));
 const st=d.querySelector('[data-status]'),selectedDate=()=>d.querySelector('[data-date]').value;
 const buttons=d.querySelectorAll('[data-pick],[data-scan]');
 const lock=on=>buttons.forEach(b=>b.disabled=on);
 const requireDate=()=>{if(!validDate(selectedDate()))throw Error(L('請先選擇紀錄日期。','Select the record date first.','សូមជ្រើសកាលបរិច្ឆេទជាមុន។'));return selectedDate();};
 buttons.forEach(b=>{if(b.dataset.pick)b.onclick=()=>d.querySelector('[data-file="'+b.dataset.pick+'"]').click();});
 d.querySelector('[data-file="pptx"]').onchange=async event=>{
  const file=event.target.files[0];if(file)await importPowerPoint(file,selectedDate());
 };
 d.querySelector('[data-file="photo"]').onchange=async event=>{
  lock(true);
  try{
   const files=[...event.target.files],ppt=files.find(f=>/\.pptx$/i.test(f.name));
   if(ppt){await importPowerPoint(ppt,selectedDate());return;}
   const day=requireDate(),items=[];
   for(const file of files){
    if(!/^image\/(?:png|jpe?g|webp|gif|avif)$/i.test(file.type))continue;
    items.push(await evidenceItem('photo',day,file,{name:file.name}));
   }
   const n=await saveBatch(items);month=ym(day);A.showMonth(month);d.close();A.toast(L('已存本機照片','Photos saved on this device','បានរក្សារូបថតក្នុងឧបករណ៍')+' · '+n);
  }catch(e){st.textContent=msg(e);}finally{lock(false);event.target.value='';}
 };
 d.querySelector('[data-file="bundle"]').onchange=async event=>{
  const file=event.target.files[0];if(!file)return;
  lock(true);st.textContent=L('讀取中…','Reading…','កំពុងអាន…');
  try{
   if(/\.pptx$/i.test(file.name)){await importPowerPoint(file,selectedDate());return;}
   if(file.size>65*1024*1024)throw Error(L('檔案超過 65 MB。','The file exceeds 65 MB.','ឯកសារលើស 65 MB។'));
   if(!/\.zip$/i.test(file.name)){
    editPlan(await readWord(file),file);return;
   }
   const z=archive(await file.arrayBuffer()),m=JSON.parse(new TextDecoder().decode(entry(z,'manifest.json')));
   if(m.format===EVIDENCE_BACKUP){
    const n=await restoreEvidence(z,m);
    d.close();A.render();A.toast(L('本機附件已還原','Local attachments restored','បានស្តារឯកសារក្នុងឧបករណ៍')+' · '+n);return;
   }
   if(m.format!=='vrt-fire-drill-v1'||!validDate(m.completedDate)||!Array.isArray(m.photos)||!Array.isArray(m.rosters))throw Error('Invalid VRT fire drill import bundle');
   const draftFile=m.planFile?new File([entry(z,m.planFile)],'VRT Fire Drill and Evacuation Plan.doc',{type:'application/msword'}):null;
   const draft=draftFile?draftWord(docText(await draftFile.arrayBuffer(),draftFile.name)):{};
   const items=[];
   for(const [type,list] of [['photo',m.photos],['roster',m.rosters],['reference',m.references||[]]]){
    for(const item of list){
     if(!/^(?:photos|rosters|references)\/[a-z0-9-]+\.(?:jpg|png|pptx)$/i.test(item.path||''))throw Error('Invalid evidence path');
     const extension=item.path.split('.').at(-1).toLowerCase();
     const blob=new Blob([entry(z,item.path)],{type:{jpg:'image/jpeg',png:'image/png',pptx:'application/vnd.openxmlformats-officedocument.presentationml.presentation'}[extension]});
     const rows=(Array.isArray(item.rows)?item.rows:[]).map((x,i)=>({
      i:Number(x.row)||i+1,candidate:/^\d{2,8}$/.test(x.candidate||'')?x.candidate:'',signed:x.signed===true,signatureHint:x.signatureHint===true,
      box:Array.isArray(x.box)&&x.box.length===4&&x.box.every(n=>typeof n==='number'&&n>=0&&n<=1)?x.box:null
     }));
     items.push(await evidenceItem(type,m.completedDate,blob,{name:item.path.split('/').pop(),label:words(item.label),rows,training:words(item.training),slide:Number(item.slide)||0,text:words(item.text)}));
    }
   }
   if(m.attendanceFile==='attendance.json'){
    await attendanceImport(new Blob([entry(z,m.attendanceFile)],{type:'application/json'}));
   }
   const n=await saveBatch(items);
   month=ym(m.completedDate);A.showMonth(month);
   A.toast(L('已匯入本機照片／簽到表','Photos and sign-ins imported on this device','បាននាំចូលរូបថត និងបញ្ជីវត្តមាន')+' · '+n);
   if(draftFile&&!A.live('drill_plan').some(p=>p.date===draft.date&&p.title===draft.title))editPlan(draft,draftFile);
   else if(m.attendanceFile==='attendance.json'){d.close();attendanceCard(m.completedDate);}
   else{d.close();await evidenceCard(m.completedDate,'photo');}
  }catch(e){st.textContent=msg(e);}finally{lock(false);event.target.value='';}
 };
 d.querySelector('[data-scan]').onclick=async()=>{
  lock(true);
  try{const day=requireDate(),scan=await loadScanner();d.close();await scanRoster(scan,day);}
  catch(e){st.textContent=msg(e);if(!d.isConnected)A.toast(msg(e));}
  finally{lock(false);}
 };
}
async function scanRoster(scan,date){
 const fields=[
  {key:'emp',label:L('工號','Employee ID','លេខបុគ្គលិក'),alias:[...scan.common.emp,'工號/ID','工号/ID','工號 ID']},
  {key:'name',label:L('姓名','Name','ឈ្មោះ'),alias:[...scan.common.name,'姓名/Name']},
  {key:'dept',label:L('部門','Department','ផ្នែក'),alias:[...scan.common.dept,'部門/dept']},
  {key:'training',label:L('培訓項目','Training','វគ្គបណ្តុះបណ្តាល'),alias:['Training','Course','Topic','培訓','訓練']},
  {key:'signed',label:L('有簽名？','Signed?','បានចុះហត្ថលេខា?'),alias:['Employee Sign','簽名','簽到','Signed'],options:[['yes',L('有','Yes','មាន')],['no',L('未核對','Unchecked','មិនទាន់ពិនិត្យ')]]}
 ];
 return scan.open({fields,L,title:labelKind('roster'),headerMin:2,identities:['emp','name'],
  accept:'image/*,.pdf,.xls,.xlsx,.xlsb,.xlsm,.csv,.pptx',
  onFile:async file=>{if(!/\.pptx$/i.test(file.name))return false;await importPowerPoint(file,date);return true;},
  invalid:L('請填工號或姓名，並核對簽名。','Enter an employee ID or name and verify the signature.','សូមបំពេញលេខ ឬឈ្មោះ និងពិនិត្យហត្ថលេខា។'),
  prepare:row=>({...row,signed:row.signed==='yes'?'yes':'',training:row.training||'Fire drill & evacuation'}),
  blank:()=>({training:'Fire drill & evacuation'}),
  normalize:row=>({...row,emp:idValue(row.emp)}),
  valid:row=>/^\d{2,8}$/.test(row.emp)||!row.emp&&Boolean(row.name),
  commit:async (batch,name)=>{
   const grouped=new Map();
   for(const {row,page} of batch){
    if(!grouped.has(page))grouped.set(page,[]);
    grouped.get(page).push({name:row.name,dept:row.dept,candidate:row.emp,signed:row.signed==='yes',training:row.training});
   }
   const items=[];
   for(const [page,list] of grouped){
    const blob=page.image?await(await fetch(page.image)).blob():new Blob([JSON.stringify({name,label:page.label,list})],{type:'application/json'});
    items.push(await evidenceItem('roster',date,blob,{name:name+' · '+page.label,training:'Fire drill & evacuation',rows:list.map((r,i)=>({...r,i:i+1}))}));
   }
   await saveBatch(items);month=ym(date);A.showMonth(month);A.toast(L('已匯入待核對名單','Roster imported for review','បាននាំចូលបញ្ជីសម្រាប់ពិនិត្យ'));
  }},false);
}
const inPeriod=date=>A.inYear(date)&&(!month||ym(date).slice(5)===month.slice(-2));
function rowPreview(d,asset,row){
 if(!asset.blob.type.startsWith('image/'))return '';
 const u=localUrl(d,asset.blob);
 if(!row.box)return '<img class="fire-sheet-image" src="'+u+'" alt="">';
 const [left,top,right,bottom]=row.box,height=(bottom-top)*1400,width=(right-left)*1000;
 if(height<=0||width<=0)return '';
 return '<svg class="fire-row-preview" viewBox="'+[left*1000,top*1400,width,height].join(' ')+'" aria-label="'+esc(L('簽到原表列','Source row','ជួរប្រភព'))+'"><image href="'+u+'" width="1000" height="1400" preserveAspectRatio="none"/></svg>';
}
function rowCard(asset,i,returnTo){
 const row=asset.rows[i];if(!row)return;
 const d=widget(L('簽到與員工核對','Verify sign-in and employee','ផ្ទៀងផ្ទាត់វត្តមាន និងបុគ្គលិក'),'<div data-employee-preview></div>'+
  '<p class="fire-note">'+esc(asset.name+' · '+row.i+' · '+(row.training||asset.training||''))+'</p><div data-crop></div>'+
  (row.signatureHint&&!row.verified?'<p class="fire-note">'+esc(L('此列疑似有簽名，請看原表核對。','Possible signature. Check the source row.','អាចមានហត្ថលេខា សូមពិនិត្យតាមប្រភព។'))+'</p>':'')+
  '<div data-sign-person>'+personFields({id:row.emp||row.candidate,name:row.name,position:row.position})+'</div>'+
  '<div class="fire-fields"><label>'+esc(L('性別（依來源）','Sex (from source)','ភេទ'))+'<select data-sign-sex>'+
   [['',L('待核對','Unknown','មិនទាន់ផ្ទៀងផ្ទាត់')],['M',L('男','Male','ប្រុស')],['F',L('女','Female','ស្រី')]].map(([v,h])=>'<option value="'+v+'" '+(v===g.HRAFireData.sex(row.sex)?'selected':'')+'>'+esc(h)+'</option>').join('')+'</select></label>'+
  '<label class="fire-check"><input type="checkbox" data-sign '+(row.signed?'checked':'')+'> '+esc(L('此列有簽名','Signature present','មានហត្ថលេខា'))+'</label></div>'+
  '<div class="fire-actions">'+button(L('確認並儲存這列','Confirm and save this row','បញ្ជាក់ និងរក្សាទុក'),'data-confirm',true)+button(L('返回名單','Back to roster','ត្រឡប់ទៅបញ្ជី'),'data-back')+'</div>'+
  '<p data-status role="status"></p>');
 d.querySelector('[data-crop]').innerHTML=rowPreview(d,asset,row);
 d.querySelector('[data-back]').onclick=returnTo;
 const data=d.querySelector('[data-employee-preview]'),person=d.querySelector('[data-sign-person]');
 let request;
 const directory=()=>request||(request=staffMap());
 bindPersonLookup(person,directory);
 async function showEmployee(r){
  if(!r.linked){data.replaceChildren();return;}
  if(typeof g.vrtEmpBlock==='function')data.innerHTML=await g.vrtEmpBlock(r.emp,r.name,{dept:r.dept});
  else{const a=D.createElement('a');a.href='../psjhr/#empno-'+encodeURIComponent(r.emp);a.textContent=r.name||r.emp;data.replaceChildren(a);}
 }
 if(row.verified)showEmployee(row).catch(()=>{});
 d.querySelector('[data-confirm]').onclick=async event=>{
  const b=event.currentTarget;const st=d.querySelector('[data-status]');b.disabled=true;
  try{
   const p=person._person(),emp=g.HRAFireData.exact(await directory(),p),id=idValue(p.id||emp?.id);
   if(!id&&!p.name)throw Error(L('請填來源工號或姓名。','Enter the ID or name on the source.','បញ្ចូលលេខ ឬឈ្មោះតាមប្រភព។'));
   const sex=g.HRAFireData.sex(d.querySelector('[data-sign-sex]').value)||emp?.sex||'';
   asset.rows[i]={...row,emp:id,name:emp?.name||p.name,position:emp?.position||p.position,dept:emp?.dept||row.dept||'',sex,
    linked:!!emp,signed:d.querySelector('[data-sign]').checked,verified:true};
   await saveEvidence([asset]);await showEmployee(asset.rows[i]);
   st.textContent=emp?L('已儲存並連結員工資料。','Saved and linked to PSJHR.','បានរក្សាទុក និងភ្ជាប់ PSJHR។'):
    L('已儲存原表資料，尚未連結 PSJHR。','Source entry saved. PSJHR link is pending.','បានរក្សាទុកទិន្នន័យប្រភព។');
  }catch(e){st.textContent=msg(e);}finally{b.disabled=false;}
 };
}
async function evidenceCard(date,type){
 const items=(await readEvidence().catch(()=>[])).filter(a=>a.date===date&&a.type===type);
 const d=widget(date+' · '+labelKind(type),items.length?'<div data-files></div>':'<p>'+esc(L('此裝置還沒有這次演習的附件。','This device has no attachments for this drill yet.','ឧបករណ៍នេះមិនមានឯកសារភ្ជាប់ទេ។'))+'</p>'+button(L('智慧匯入','Smart import','នាំចូលឆ្លាតវៃ'),'data-import',true));
 const importer=d.querySelector('[data-import]');if(importer){
  importer.onclick=()=>openImport(date);
  if(type==='roster'){
   const b=D.createElement('button');b.type='button';b.className='btn';b.textContent=L('查同日出勤','Check same-day attendance','មើលវត្តមានថ្ងៃដូចគ្នា');
   b.onclick=()=>attendanceCard(date);importer.after(b);
  }
  return;
 }
 const host=d.querySelector('[data-files]');
 if(type==='photo'||type==='reference'){
  host.className='fire-gallery';host.innerHTML=items.map((a,i)=>{
   const u=localUrl(d,a.blob);
   const media=a.blob.type.startsWith('image/')?'<button class="fire-photo" data-photo="'+i+'"><img loading="lazy" src="'+u+'" alt="'+esc(a.label||a.name)+'"></button>':'<a class="btn" href="'+u+'" download="'+esc(a.name)+'">'+esc(L('下載原檔','Download original','ទាញយកឯកសារដើម'))+'</a>';
   return '<figure>'+media+'<figcaption>'+esc(a.label||a.name)+'</figcaption>'+
    (a.text?'<details><summary>'+esc(L('原始或辨識文字','Source or recognized text','អត្ថបទប្រភព ឬអត្ថបទដែលអានបាន'))+'</summary><pre class="fire-preview">'+esc(a.text)+'</pre></details>':'')+'</figure>';
  }).join('');
  host.addEventListener('click',event=>{const b=event.target.closest('[data-photo]');if(!b)return;const a=items[+b.dataset.photo],preview=widget(a.label||a.name,'<img class="fire-sheet-image" alt="">'+(a.text?'<pre class="fire-preview">'+esc(a.text)+'</pre>':'')+button(L('返回相簿','Back to gallery','ត្រឡប់ទៅអាល់ប៊ុម'),'data-back'));preview.querySelector('img').src=localUrl(preview,a.blob);preview.querySelector('[data-back]').onclick=()=>evidenceCard(date,type);});
  return;
 }
 host.innerHTML='<input type="search" data-find placeholder="'+esc(L('搜尋工號、姓名或培訓','Search ID, name or training','ស្វែងរកលេខ ឈ្មោះ ឬវគ្គ'))+'"><p class="fire-note">'+esc(L('工號為辨識候選。點「核對」看原表，再確認員工。','Detected IDs are candidates. Open the source row before linking a person.','លេខដែលស្គាល់គឺជាបេក្ខភាព។ សូមផ្ទៀងផ្ទាត់ជួរប្រភពមុន។'))+'</p>'+
 items.map((a,i)=>'<details data-p="'+i+'"><summary>'+esc(a.name+' · '+(a.training||'')+' · '+a.rows.length)+'</summary><div data-sheet></div><div data-table></div></details>').join('');
 const paints=[...host.querySelectorAll('details')];
 function paint(q=''){
  paints.forEach((detail,i)=>{
   const a=items[i];
   const selected=a.rows.map((r,j)=>[r,j]).filter(([r])=>!q||[r.emp,r.candidate,r.name,r.dept,r.training,a.training].join(' ').toLowerCase().includes(q));
   detail.hidden=Boolean(q&&!selected.length);
   if(q&&selected.length)detail.open=true;
   if(!detail.open&&!q)return;
   detail.querySelector('[data-table]').innerHTML=selected.length?'<div class="fire-scroll"><table data-keynote="off"><thead><tr>'+
    ['#',L('工號','Employee ID','លេខបុគ្គលិក'),L('簽名','Signature','ហត្ថលេខា'),L('性別','Sex','ភេទ'),L('員工資料','Employee','បុគ្គលិក')].map(t=>'<th>'+esc(t)+'</th>').join('')+
    '</tr></thead><tbody>'+selected.map(([r,j])=>'<tr><td>'+r.i+'</td><td>'+esc(r.emp||r.candidate||'—')+'</td><td>'+esc(r.signed?L('有簽名','Signed','មានហត្ថលេខា'):r.signatureHint&&!r.verified?L('待核對','To verify','ត្រូវពិនិត្យ'):'—')+'</td><td>'+esc(g.HRAFireData.sex(r.sex)||'—')+'</td><td>'+
    button(r.name||r.emp||L('核對','Verify','ផ្ទៀងផ្ទាត់'),'data-row="'+j+'"',r.verified)+'</td></tr>').join('')+'</tbody></table></div>':'<p>'+esc(L('可用智慧匯入或人工核對。','Use smart import or review the source.','ប្រើការនាំចូលឬពិនិត្យប្រភព។'))+'</p>';
  });
 }
 const find=host.querySelector('[data-find]');
 find.oninput=()=>paint(find.value.trim().toLowerCase());
 for(const detail of paints)detail.addEventListener('toggle',()=>{
  if(!detail.open)return;
  const a=items[+detail.dataset.p],sheet=detail.querySelector('[data-sheet]');
  if(!sheet.firstChild&&a.blob.type.startsWith('image/')){
   const link=D.createElement('a');link.href=localUrl(d,a.blob);link.target='_blank';link.rel='noopener';link.textContent=L('查看完整簽到表','Open full sign-in sheet','មើលបញ្ជីវត្តមានទាំងមូល');sheet.append(link);
  }
  if(!sheet.querySelector('[data-add-row]'))sheet.insertAdjacentHTML('beforeend',button(L('加一列','Add a row','បន្ថែមជួរ'),'data-add-row'));
  paint(find.value.trim().toLowerCase());
 });
 host.onclick=event=>{
  const b=event.target.closest('[data-row],[data-add-row]');if(!b)return;
  const a=items[+b.closest('[data-p]').dataset.p];
  if(b.hasAttribute('data-add-row'))a.rows.push({i:Math.max(0,...a.rows.map(r=>r.i))+1,candidate:'',signed:false,training:a.training});
  rowCard(a,b.hasAttribute('data-add-row')?a.rows.length-1:+b.dataset.row,()=>evidenceCard(date,type));
 };
}
function signatureCounts(items){
 const signed=new Map();
 let n=0;
 for(const asset of items)for(const r of asset.rows||[]){
  if(!r.verified||!r.signed)continue;
  const key=idValue(r.emp||r.candidate)||'unmatched-'+(++n);
  signed.set(key,g.HRAFireData.sex(r.sex)||signed.get(key)||'');
 }
 const m=[...signed.values()].filter(x=>x==='M').length,f=[...signed.values()].filter(x=>x==='F').length;
 return {total:signed.size,m,f,unknown:signed.size-m-f};
}
function attendanceSummary(title,t,counts,source,scope){
 const metric=(label,value)=>'<span>'+esc(label)+' <b>'+esc(value??'—')+'</b></span>';
 const genderKnown=counts.m!=null&&counts.f!=null;
 return '<article class="fire-record"><b>'+esc(title)+'</b><div class="fire-actions">'+
  metric(L('人數','Total','ចំនួន'),t)+metric(L('男','Male','ប្រុស'),counts.m)+metric(L('女','Female','ស្រី'),counts.f)+
  (counts.unknown>0?metric(L('性別待核對','Sex unknown','ភេទមិនទាន់ផ្ទៀងផ្ទាត់'),counts.unknown):'')+
  (counts.unlinked>0?metric(L('未連結工號','Unlinked IDs','លេខមិនទាន់ភ្ជាប់'),counts.unlinked):'')+
  (genderKnown&&counts.m+counts.f>0?metric(L('男／女','Male / female','ប្រុស / ស្រី'),
    (100*counts.m/(counts.m+counts.f)).toFixed(1)+'% / '+(100*counts.f/(counts.m+counts.f)).toFixed(1)+'%'):'')+
  '</div>'+(scope?'<small>'+esc(scope)+'</small>':'')+
  (source&&/^https:\/\/(?:docs|drive)\.google\.com\//.test(source)?'<a href="'+esc(source)+'" target="_blank" rel="noopener">'+esc(L('查看來源','Open source','មើលប្រភព'))+' ↗</a>':'')+'</article>';
}
function attendanceImport(file){
 return file.text().then(async raw=>{
  const data=JSON.parse(raw);
  if(data.format!=='vrt-audit-attendance-v1'||!Array.isArray(data.days))throw Error(L('請選驗廠出勤對照 JSON。','Select an audit attendance JSON.','សូមជ្រើស JSON វត្តមាន។'));
  const items=[];
  for(const d of data.days){
   if(!validDate(d.date))throw Error('Invalid attendance date');
   const norm=(a,detail)=>{
    if(!a)return null;
    const count=k=>Number.isInteger(a[k])&&a[k]>=0?a[k]:null;
    const row={m:count('m'),f:count('f'),present:count('present'),scope:words(a.scope).slice(0,240),source:words(a.source)};
    if(row.present==null)throw Error('Missing attendance total for '+d.date);
    if(detail){
     row.unknown=count('unknown');row.unlinked=count('unlinked');
     if(row.m==null||row.f==null||row.unknown==null||row.m+row.f+row.unknown!==row.present)throw Error('Attendance totals do not balance for '+d.date);
    if(Array.isArray(a.persons)){
     row.persons=a.persons.map(p=>({id:idValue(p.id).slice(0,32),name:words(p.name).slice(0,120),dept:words(p.dept).slice(0,120),sex:g.HRAFireData.sex(p.sex)}));
     const ids=new Set(row.persons.map(p=>p.id));
     if(!row.persons.every(p=>p.id)||ids.size!==row.present||ids.size!==row.persons.length||
        row.persons.filter(p=>p.sex==='M').length!==row.m||row.persons.filter(p=>p.sex==='F').length!==row.f)
      throw Error('Attendance list does not match totals for '+d.date);
    }
    }
    return row;
   };
   const report=norm(d.report,false),counted=norm(d.counted,true);
   if(report||counted)items.push({id:'attendance|'+d.date,type:'attendance',date:d.date,report,counted});
  }
  if(!items.length)throw Error(L('檔案沒有可匯入的日期。','No attendance dates found.','រកមិនឃើញកាលបរិច្ឆេទ។'));
  await saveEvidence(items);
  return items;
 });
}
function attendanceCard(date=A.today()){
 const d=widget(L('驗廠日出勤對照','Audit-day attendance cross-check','ផ្ទៀងផ្ទាត់វត្តមានថ្ងៃសវនកម្ម'),
  '<div class="fire-actions"><label class="fire-inline">'+esc(L('選日期','Select date','ជ្រើសកាលបរិច្ឆេទ'))+' <input data-audit-date type="date" value="'+esc(date)+'"></label>'+
  button(L('匯入出勤對照 JSON','Import attendance JSON','នាំចូល JSON វត្តមាន'),'data-att-import')+
  '<input type="file" data-att-file accept=".json" hidden></div><p data-att-status role="status"></p><div class="fire-att-grid" data-att-grid></div>');
 const picker=d.querySelector('[data-audit-date]'),status=d.querySelector('[data-att-status]'),output=d.querySelector('[data-att-grid]');
 let sequence=0;
 async function paint(){
  const date=picker.value,index=++sequence;
  if(!validDate(date))return;
  status.textContent=L('正在讀取當日資料…','Loading that day…','កំពុងអានទិន្នន័យ…');
  output.replaceChildren();
  try{
   const [details,evidence]=await Promise.all([g.HRAFireData.attendance(date),readEvidence()]);
   if(!d.open||index!==sequence)return;
   const local=attendanceReference(date,evidence);
   const counted=details.counted||local.counted,report=details.report||local.report,signed=signatureCounts(evidence.filter(e=>e.type==='roster'&&e.date===date));
   const drill=A.live('drill').find(r=>r.date===date&&!r.planned&&r.site!=='house');
   const drillTotal=drill?.total??(drill&&[drill.prod,drill.cut,drill.wh,drill.office,drill.admin].some(x=>x!=null)?['prod','cut','wh','office','admin'].reduce((t,k)=>t+(Number(drill[k])||0),0):null);
   let view='';
   if(drillTotal!=null)view+=attendanceSummary(L('演習報告人數','Drill report total','ចំនួនក្នុងរបាយការណ៍សមយុទ្ធ'),drillTotal,drill,drill.url);
   if(signed.total)view+=attendanceSummary(L('已核對的演習簽到','Verified drill sign-ins','វត្តមានសមយុទ្ធដែលបានផ្ទៀងផ្ទាត់'),signed.total,signed);
   if(counted)view+=attendanceSummary(L('PSJHR 當日打卡人數','PSJHR clocked-in personnel','បុគ្គលិកដែលបានស្កេនក្នុង PSJHR'),counted.present,counted,counted.source,
    counted.scope||L('依工號去重，性別取有資料的員工。','Deduplicated by employee ID. Sex is shown when documented.','រាប់ម្តងតាមលេខបុគ្គលិក។'));
   else if(details.psjSummary)view+=attendanceSummary(L('PSJHR 出勤摘要','PSJHR attendance summary','សង្ខេបវត្តមាន PSJHR'),details.psjSummary.present,{});
   if(report){
    view+=attendanceSummary(L('HRA 日報在職男女數','HRA report headcount by sex','ចំនួនបុគ្គលិកតាមភេទក្នុង HRA'),report.m!=null&&report.f!=null?report.m+report.f:null,report,report.source,report.scope);
    view+=attendanceSummary(L('HRA 日報實到人數','HRA report attendance','វត្តមានក្នុងរបាយការណ៍ HRA'),report.present,{},report.source,report.scope);
   }
   if(counted&&report?.present!=null&&counted.present!==report.present)view+='<p class="fire-note">'+esc(L('兩份出勤來源相差','Difference between attendance sources','ភាពខុសគ្នានៃប្រភពវត្តមាន')+' '+Math.abs(counted.present-report.present)+' · '+L('請依原始來源核對。','Check the original reports.','សូមផ្ទៀងផ្ទាត់ប្រភពដើម។'))+'</p>';
   if(counted?.persons?.length)view+='<details><summary>'+esc(L('當日打卡人員名單','Daily clocked-in personnel','បញ្ជីបុគ្គលិកដែលបានស្កេន'))+'</summary><div data-clocked-list></div></details>';
   output.innerHTML=view;
   const list=output.querySelector('[data-clocked-list]');
   if(list)list.parentElement.addEventListener('toggle',()=>{
    if(list.firstChild)return;
    list.innerHTML='<div class="fire-scroll"><table data-keynote="off"><thead><tr>'+[
     L('工號','ID','លេខ'),L('姓名','Name','ឈ្មោះ'),L('部門','Dept','ផ្នែក'),L('性別','Sex','ភេទ')].map(x=>'<th>'+esc(x)+'</th>').join('')+'</tr></thead><tbody>'+
     counted.persons.map(p=>'<tr><td>'+esc(p.id||'—')+'</td><td>'+esc(p.name||'—')+'</td><td>'+esc(p.dept||'—')+'</td><td>'+esc(p.sex||'—')+'</td></tr>').join('')+'</tbody></table></div>';
   },{once:true});
   status.textContent=view?L('實到男女數以打卡或簽到逐筆核對。','Actual counts by sex come from clock records or verified sign-ins.','ចំនួនតាមភេទផ្អែកលើការស្កេន ឬវត្តមានដែលបានផ្ទៀងផ្ទាត់។'):
    L('本機找不到這一天的資料。可同步 PSJHR／HRA 出勤或匯入對照檔。','No data for this date on this device. Sync attendance or import a cross-check file.','មិនមានទិន្នន័យសម្រាប់ថ្ងៃនេះ។');
  }catch(e){status.textContent=msg(e);}
 }
 picker.onchange=paint;
 const input=d.querySelector('[data-att-file]');
 d.querySelector('[data-att-import]').onclick=()=>input.click();
 input.onchange=async()=>{
  if(!input.files[0])return;
  try{const days=await attendanceImport(input.files[0]);picker.value=days.some(x=>x.date===picker.value)?picker.value:days[0].date;A.render();await paint();}
  catch(e){status.textContent=msg(e);}
  finally{input.value='';}
 };
 paint();
}
const DECEMBER_ATTENDANCE={
 counted:{present:432,m:64,f:368,unknown:0,source:'https://docs.google.com/spreadsheets/d/19DWPY79bOaaD4tBfJD0Qy9dOpx36plK0g8Cn0psVmbk/edit#gid=855041262'},
 report:{present:433,m:67,f:395,scope:'柬埔寨廠總人數（不含合約跟外籍）',source:'https://drive.google.com/file/d/1MTer67Vf7F-AnNPT7_DbZm3iDymlB5kj/view'}
};
const DATED_ATTACHMENTS=new Set(['photo','roster','reference']);
function attendanceReference(date,items){
 const local=items.find(e=>e.date===date&&e.type==='attendance');
 const known=date==='2025-12-20'?DECEMBER_ATTENDANCE:{};
 return {counted:local?.counted||known.counted,report:local?.report||known.report};
}
async function moveEvidence(entries,from,to){
 const db=await openDb();
 return new Promise((resolve,reject)=>{
  const tx=db.transaction('evidence','readwrite'),bucket=tx.objectStore('evidence');
  tx.oncomplete=resolve;tx.onabort=()=>reject(tx.error||Error('Could not update attachments'));
  for(const id of entries){
   const request=bucket.get(id);
   request.onsuccess=()=>{
    const item=request.result;
    if(!item||item.date!==from||!DATED_ATTACHMENTS.has(item.type))return;
    if(!to){bucket.delete(item.id);return;}
    const nextId=to+item.id.slice(from.length);
    const next=bucket.get(nextId);
    next.onsuccess=()=>{
     const prior=next.result;
     if(!prior)bucket.put({...item,id:nextId,date:to,movedFrom:item.movedFrom||from});
     else if(item.type==='roster'){
      const rows=new Map((prior.rows||[]).map(r=>[r.i,r]));
      for(const r of item.rows||[])if(!rows.has(r.i)||!rows.get(r.i).verified&&r.verified)rows.set(r.i,r);
      bucket.put({...prior,rows:[...rows.values()]});
     }
     bucket.delete(id);
    };
   };
  }
 });
}
async function manageEvidence(date){
 const items=(await readEvidence()).filter(a=>a.date===date&&DATED_ATTACHMENTS.has(a.type));
 const hint=date==='2025-12-12'?'2025-12-20':'';
 const d=widget(L('修正匯入日期／附件','Correct attachment date','កែ​កាលបរិច្ឆេទ​ឯកសារ'),
  '<p class="fire-note">'+esc(L('目前日期','Current date','កាលបរិច្ឆេទបច្ចុប្បន្ន'))+' <b>'+esc(date)+'</b></p>'+
  (items.length?'<div class="fire-attachment-list">'+items.map((a,i)=>'<label><input type="checkbox" data-attachment-index="'+i+'" checked> <span><b>'+esc(a.label||a.name)+'</b>'+
   '<small>'+esc([labelKind(a.type),a.name].filter(Boolean).join(' · '))+'</small></span></label>').join('')+'</div>':'<p>'+esc(L('這個日期沒有可移動的附件。','No attachments available to move.','មិនមានឯកសារសម្រាប់ផ្លាស់ទី។'))+'</p>')+
  '<label class="fire-inline">'+esc(L('正確日期','Correct date','កាលបរិច្ឆេទត្រឹមត្រូវ'))+' <input type="date" data-move-date value="'+hint+'"></label>'+
  '<p class="fire-note">'+esc(L('修正後，附件會移到新日期。照片浮水印、原表日期和簽到核對結果照原件保留。','Selected photos, sign-ins and decks move together. Original files and sign-in verification are retained.','ឯកសារដើម និងទិន្នន័យផ្ទៀងផ្ទាត់នឹងរក្សាទុក។'))+'</p>'+
  '<div class="fire-actions">'+button(L('確認移動選取附件','Move selected attachments','ផ្លាស់ទីឯកសារ'),'data-move-evidence',true)+
  button(L('刪除選取附件','Delete selected attachments','លុបឯកសារ'),'data-delete-evidence')+'</div><p data-status role="status"></p>');
 const day=d.querySelector('[data-move-date]'),status=d.querySelector('[data-status]');
 const act=async removing=>{
  const selection=[...d.querySelectorAll('[data-attachment-index]:checked')].map(n=>items[+n.dataset.attachmentIndex].id);
  if(!selection.length){status.textContent=L('請勾選附件。','Select attachments.','សូមជ្រើសឯកសារ។');return;}
  if(!removing&&(!validDate(day.value)||day.value===date)){
   status.textContent=L('請選另一個正確日期。','Select a different date.','សូមជ្រើសកាលបរិច្ឆេទផ្សេង។');return;
  }
  if(removing&&!g.confirm(L('確定刪除選取的本機附件？','Delete the selected local attachments?','លុបឯកសារដែលបានជ្រើស?')))return;
  const to=removing?'':day.value;
  const buttons=d.querySelectorAll('[data-move-evidence],[data-delete-evidence]');
  buttons.forEach(b=>b.disabled=true);
  try{
   await moveEvidence(selection,date,to);
   d.close();if(to){month=ym(to);A.showMonth(month);}else A.render();
   A.toast(to?L('附件已移到','Attachments moved to','បានផ្លាស់ទីទៅ')+' '+to:L('已刪除附件','Attachments deleted','បានលុបឯកសារ'));
  }catch(e){status.textContent=msg(e);buttons.forEach(b=>b.disabled=false);}
 };
 d.querySelector('[data-move-evidence]').onclick=()=>act(false);
 d.querySelector('[data-delete-evidence]').onclick=()=>act(true);
}
const presentCaption=()=>L('PSJHR 當日打卡','PSJHR clock records','វត្តមាន PSJHR');
const reportCaption=()=>L('演習報告','Drill report','របាយការណ៍សមយុទ្ធ');
function personNumber(value){return value==null||value===''?'—':Number(value).toLocaleString();}
/* 2026-12-09: derive missing drill gender split without changing source headcounts or attendance. */
const genderNumber=v=>v==null||v===''||!Number.isInteger(Number(v))||Number(v)<0?null:Number(v);
function genderRatio(x){
 const m=genderNumber(x?.m),f=genderNumber(x?.f);
 return m!=null&&f!=null&&m+f>0?m/(m+f):null;
}
function drillGender(record,reported,ref,nearest){
 const clock=ref?.counted,report=ref?.report;
 const total=genderNumber(reported)??genderNumber(clock?.present);
 const m=genderNumber(record.m),f=genderNumber(record.f);
 if(total==null)return {m,f,total,source:''};
 if(m!=null&&f!=null&&m+f===total)return {m,f,total,source:reportCaption()};
 if(m!=null&&f==null&&m<=total)return {m,f:total-m,total,source:L('依總數補差','Calculated from total','គណនាពីចំនួនសរុប')};
 if(f!=null&&m==null&&f<=total)return {m:total-f,f,total,source:L('依總數補差','Calculated from total','គណនាពីចំនួនសរុប')};
 if(clock&&genderNumber(clock.m)!=null&&genderNumber(clock.f)!=null&&Number(clock.m)+Number(clock.f)===total)return {m:Number(clock.m),f:Number(clock.f),total,source:presentCaption()};
 // Existing inconsistent pairs are flagged, never silently overwritten.
 if(m!=null&&f!=null)return {m,f,total,source:L('原始男女數與合計不符','Recorded split differs from total','ចំនួនមិនត្រូវគ្នា')};
 const ratio=genderRatio(clock)??genderRatio(report)??nearest?.ratio;
 if(ratio==null)return {m,f,total,source:reportCaption()};
 const male=Math.round(total*ratio);
 const source=genderRatio(clock)!=null||genderRatio(report)!=null?L('估算：當日出勤比例','Est. · same-day ratio','ប៉ាន់ស្មានតាមថ្ងៃ'):
  L('估算：參考 ','Est. · ref. ','ប៉ាន់ស្មាន ') + nearest.date;
 return {m:male,f:total-male,total,source};
}
const genderDayCache=new Map();
function drillAttendanceRefs(records,items){
 return records.filter(r=>r.site==='factory'&&!r.planned&&A.drillTotal(r)!=null&&(genderNumber(r.m)==null||genderNumber(r.f)==null)).map(r=>{
  const ref=attendanceReference(r.date,items);
  if(genderRatio(ref.counted)!=null||genderRatio(ref.report)!=null)return Promise.resolve(null);
  if(!genderDayCache.has(r.date))genderDayCache.set(r.date,g.HRAFireData.attendance(r.date).catch(()=>null));
  return genderDayCache.get(r.date).then(d=>d&&(genderRatio(d.counted)!=null||genderRatio(d.report)!=null)?{type:'attendance',date:r.date,counted:d.counted,report:d.report}:null);
 });
}
function dashboardRows(items){
 const all=A.live('drill'),refs=[];
 for(const r of all.filter(x=>!x.planned)){
  const ref=r.site==='factory'?attendanceReference(r.date,items):{};
  const ratio=genderRatio(ref.counted)??genderRatio(ref.report)??genderRatio(r);
  if(ratio!=null)refs.push({date:r.date,site:r.site,ratio});
 }
 for(const item of items.filter(x=>x.type==='attendance')){
  const ratio=genderRatio(item.counted)??genderRatio(item.report);
  if(ratio!=null)refs.push({date:item.date,site:'factory',ratio});
 }
 return all.filter(r=>inPeriod(r.date)).sort(byDate).map(record=>{
  const site=record.site==='house'?L('員工宿舍','Staff house','ផ្ទះបុគ្គលិក'):L('工廠','Factory','រោងចក្រ');
  const ref=record.site==='factory'?attendanceReference(record.date,items):{};
  const clock=ref.counted;
  const reported=A.drillTotal(record);
  const nearest=refs.filter(x=>x.site===record.site).sort((a,b)=>Math.abs(Date.parse(a.date)-Date.parse(record.date))-Math.abs(Date.parse(b.date)-Date.parse(record.date))||b.date.localeCompare(a.date))[0];
  const main=record.planned?{m:record.m,f:record.f,total:reported,source:reportCaption()}:drillGender(record,reported,ref,nearest);
  return {record,site,clock,reported,main};
 });
}
const EVIDENCE_BACKUP='vrt-fire-local-backup-v1';
async function downloadEvidence(){
 try{
  const saved=(await readEvidence()).filter(e=>inPeriod(e.date));
  if(!saved.length){A.toast(L('此期間沒有本機附件。','No local attachments in this period.','គ្មានឯកសារក្នុងរយៈពេលនេះ។'));return;}
  const zip=XLSX.CFB.utils.cfb_new(),manifest={format:EVIDENCE_BACKUP,items:[]};
  const bytes=saved.reduce((n,f)=>n+(f.blob?.size||0),0);
  if(bytes>63*1024*1024)throw Error(L('附件超過 63 MB，請縮小年月範圍。','Select a shorter period for more than 63 MB of attachments.','សូមជ្រើសរយៈពេលខ្លីជាងនេះ។'));
  for(const [i,item] of saved.entries()){
   const {blob,...meta}=item;
   if(blob){
    meta.path='evidence/'+i;
    meta.mime=blob.type;
    XLSX.CFB.utils.cfb_add(zip,meta.path,new Uint8Array(await blob.arrayBuffer()));
   }
   manifest.items.push(meta);
  }
  XLSX.CFB.utils.cfb_add(zip,'manifest.json',new TextEncoder().encode(JSON.stringify(manifest)));
  const blob=new Blob([XLSX.CFB.write(zip,{fileType:'zip',type:'array',compression:true})],{type:'application/zip'});
  const url=URL.createObjectURL(blob),link=D.createElement('a');
  link.href=url;link.download='VRT-Fire-Local-'+[A.year(),month.slice(-2)].filter(Boolean).join('-')+'.zip';link.click();setTimeout(()=>URL.revokeObjectURL(url),2000);
 }catch(e){A.toast(msg(e));}
}
async function restoreEvidence(zip,manifest){
 if(!Array.isArray(manifest.items)||manifest.items.length>3000)throw Error('Invalid attachment backup');
 const old=new Set((await readEvidence()).map(e=>e.id)),result=[];
 for(const item of manifest.items){
  const {path,mime,...meta}=item;
  if(!validDate(meta.date)||typeof meta.id!=='string')throw Error('Invalid attachment date or identifier');
  if(old.has(meta.id))continue;
  if(meta.type==='attendance'){
   if(meta.id!=='attendance|'+meta.date)throw Error('Invalid attendance identifier');
  }else if(DATED_ATTACHMENTS.has(meta.type)||meta.type==='source'){
   if(!/^evidence\/\d+$/.test(path))throw Error('Invalid attachment path');
   if(meta.type==='source'?!/^source\|FP\|[a-z\d-]+$/i.test(meta.id):!meta.id.startsWith(meta.date+'|'+meta.type+'|'))throw Error('Invalid attachment identifier');
   meta.blob=new Blob([entry(zip,path)],{type:mime||'application/octet-stream'});
  }else throw Error('Invalid attachment type');
  old.add(meta.id);
  result.push(meta);
 }
 await saveEvidence(result);
 return result.length;
}
function downloads(rows,plans){
 const sheetRows=rows.map(({record:r,site,main,reported})=>({
  Date:r.date,Site:site,Male:main.m,Female:main.f,Total:main.total,Source:main.source,DrillReportTotal:reported,
  Production:r.prod,Cutting:r.cut,Warehouse:r.wh,Office:r.office,Admin:r.admin,Notes:r.note,SourceDocument:r.src
 }));
 const planRows=plans.flatMap(p=>(p.tasks||[]).length?p.tasks.map(t=>({Date:p.date,Plan:p.title,Status:reviewState(p),Task:taskLabel(t),
  Location:t.location,People:t.people,Time:t.time||p.time,Notes:t.note})):
  [{Date:p.date,Plan:p.title,Status:reviewState(p),Location:p.site,Time:p.time}]);
 const book=XLSX.utils.book_new();
 XLSX.utils.book_append_sheet(book,XLSX.utils.json_to_sheet(sheetRows),'Drill records');
 XLSX.utils.book_append_sheet(book,XLSX.utils.json_to_sheet(planRows),'Plans');
 XLSX.writeFile(book,'VRT-Fire-Drill-'+[A.year(),month.slice(-2)].filter(Boolean).join('-')+'.xlsx');
}
function renderDashboard(panel,plans,items){
 const rows=dashboardRows(items),done=rows.filter(r=>!r.record.planned),pending=plans.filter(reviewing);
 const card=(label,value,detail)=>'<article class="fire-metric"><span>'+esc(label)+'</span><b>'+esc(value)+'</b><small>'+esc(detail)+'</small></article>';
 const average=done.map(r=>r.reported).filter(v=>v!=null);
 panel.querySelector('[data-fire-cards]').innerHTML='<div class="fire-metrics">'+
  card(L('演習完成','Completed drills','សមយុទ្ធបានបញ្ចប់'),done.length,L('所選期間','Selected period','រយៈពេលដែលបានជ្រើស'))+
  card(L('計劃送審','Plans in review','ផែនការកំពុងពិនិត្យ'),pending.length,L('Phary 審閱 → Paul 核可','Phary → Paul','Phary → Paul'))+
  card(L('報告平均人數','Reported average','ចំនួនមធ្យមក្នុងរបាយការណ៍'),average.length?Math.round(average.reduce((a,b)=>a+b,0)/average.length):'—',reportCaption())+
  card(L('最近演習','Latest drill','សមយុទ្ធចុងក្រោយ'),done[0]?.record.date||'—',done[0]?.site||'—')+'</div>';
 const charts=done.filter(r=>r.reported!=null||r.clock),max=Math.max(1,...charts.flatMap(r=>[r.reported||0,r.clock?.present||0]));
 const bar=(value,which)=>value==null?'':'<div class="fire-bar-line"><span class="'+which+'"><i style="width:'+Math.round(value/max*100)+'%"></i></span><b>'+esc(personNumber(value))+'</b></div>';
 panel.querySelector('[data-fire-chart]').innerHTML=charts.length?
  '<div class="fire-legend"><span><i></i>'+esc(reportCaption())+'</span><span><i></i>'+esc(presentCaption())+'</span></div>'+
  '<div class="fire-chart">'+charts.map(({record:r,reported,clock})=>'<button type="button" class="fire-chart-row" data-day-summary="'+
  esc(r.date)+'"><span>'+esc(r.date)+'</span><span>'+bar(reported,'fire-bar-drill')+bar(clock?.present,'fire-bar-clock')+'</span></button>').join('')+'</div>':
  '<p class="fire-note">'+esc(L('此期間沒有可畫圖的人數資料。','No headcounts for this period.','មិនមានចំនួនក្នុងរយៈពេលនេះ។'))+'</p>';
 const target=panel.querySelector('[data-fire-records]');
 target.innerHTML=rows.length?'<div class="fire-scroll"><table class="fire-main-table" data-keynote="off"><thead><tr>'+[
  L('日期／地點','Date / site','កាលបរិច្ឆេទ / ទីតាំង'),L('男','M','ប្រុស'),L('女','F','ស្រី'),L('合計','Total','សរុប')].map(t=>'<th>'+esc(t)+'</th>').join('')+
  '</tr></thead><tbody>'+rows.map(({record:r,site,main})=>'<tr><th scope="row">'+
  button(r.date,'data-open-drill="'+esc(r._k)+'"')+'<small>'+esc(site+(main.source?' · '+main.source:''))+'</small>'+
  (r.planned?'<small>'+esc(L('已排定','Planned','គ្រោងទុក'))+'</small>':'')+'</th>'+
  [main.m,main.f,main.total].map(v=>'<td>'+esc(personNumber(v))+'</td>').join('')+'</tr>').join('')+'</tbody></table></div>':
  '<p class="fire-note">'+esc(L('此期間沒有演習紀錄。','No drill records for this period.','មិនមានកំណត់ត្រាសមយុទ្ធ។'))+'</p>';
 panel.querySelector('[data-fire-plans]').innerHTML=plans.length?
  '<div class="fire-plan-list">'+plans.map(p=>'<article class="fire-record"><b>'+esc(p.title)+'</b><small>'+esc(p.date+' · '+reviewState(p))+'</small><div class="fire-actions">'+
   button(L('開啟計劃','Open plan','បើកផែនការ'),'data-plan="'+esc(p._k)+'"')+
   (canEdit(p)?button(L('編輯','Edit','កែ'),'data-plan-edit="'+esc(p._k)+'"')+
    button(L('預覽送審','Preview submission','មើលសំណើ'),'data-plan-review="'+esc(p._k)+'"',true):'')+
   '</div></article>').join('')+'</div>':
  '<p class="fire-note">'+esc(L('此期間沒有計劃。','No plans for this period.','មិនមានផែនការ។'))+'</p>';
 const evidence=items.filter(e=>DATED_ATTACHMENTS.has(e.type)&&inPeriod(e.date));
 const eventDays=new Set([...evidence.map(e=>e.date),...rows.map(r=>r.record.date)]);
 panel.querySelector('[data-evidence-list]').innerHTML=eventDays.size?
  '<div class="fire-card-grid">'+[...eventDays].sort().reverse().map(date=>{
   const day=evidence.filter(e=>e.date===date);
   return '<article class="fire-record"><b>'+esc(date)+'</b><div class="fire-actions">'+['photo','roster',...(day.some(x=>x.type==='reference')?['reference']:[])].map(type=>
    button(labelKind(type)+(day.some(a=>a.type===type)?' · '+day.filter(a=>a.type===type).length:''),'data-evidence="'+type+'" data-day="'+esc(date)+'"')).join('')+
    button(L('當日出勤','Daily attendance','វត្តមានប្រចាំថ្ងៃ'),'data-day-summary="'+esc(date)+'"')+
    (day.length?button(L('修正匯入日期','Correct import date','កែកាលបរិច្ឆេទ'),'data-manage-day="'+esc(date)+'"'):'')+
    '</div></article>';
  }).join('')+'</div>':'';
 const wrong=evidence.filter(e=>e.date==='2025-12-12');
 panel.querySelector('[data-fire-fix]').innerHTML=wrong.length?
  '<span>'+esc(L('2025/12/12 有誤匯附件','Attachments imported to 2025/12/12','ឯកសារបញ្ចូលថ្ងៃទី 2025/12/12'))+' · '+wrong.length+'</span> '+
  button(L('移到 2025/12/20','Move to 2025/12/20','ផ្លាស់ទីទៅ 2025/12/20'),'data-manage-day="2025-12-12"',true):'';
 const download=panel.querySelector('[data-fire-download]');
 download.onclick=()=>downloads(rows,plans);
}
function openDrillRecord(key){
 const r=A.live('drill').find(r=>r._k===key);if(!r)return;
 const visible=[
  ['prod',L('生產','Production','ផលិតកម្ម')],['cut',L('裁剪','Cutting','កាត់')],['wh',L('倉庫','Warehouse','ឃ្លាំង')],
  ['office',L('辦公室','Office','ការិយាល័យ')],['admin',L('管理部','Admin','រដ្ឋបាល')],['total',L('報告人數','Reported total','ចំនួនក្នុងរបាយការណ៍')],
  ['time',L('時間','Time','ម៉ោង')],['evac',L('疏散','Evacuation','ការជម្លៀស')],['note',L('備註','Notes','សម្គាល់')],['src',L('來源','Source','ប្រភព')]
 ];
 const d=widget(r.date+' · '+L('消防演習紀錄','Drill record','កំណត់ត្រាសមយុទ្ធ'),'<div class="fire-actions">'+
  button(L('編輯／刪除紀錄','Edit or delete record','កែ ឬលុបកំណត់ត្រា'),'data-edit-record',true)+
  button(L('查當日人數','Check daily headcount','មើលចំនួនប្រចាំថ្ងៃ'),'data-record-attendance')+
  button(L('照片與簽到','Photos and sign-ins','រូបថត និងវត្តមាន'),'data-record-evidence')+'</div>'+
  '<dl class="fire-detail">'+visible.filter(([k])=>r[k]!=null&&r[k]!=='').map(([k,t])=>'<dt>'+esc(t)+'</dt><dd>'+esc(r[k])+'</dd>').join('')+'</dl>');
 d.querySelector('[data-edit-record]').onclick=()=>{d.close();A.editDrill(key);};
 d.querySelector('[data-record-attendance]').onclick=()=>attendanceCard(r.date);
 d.querySelector('[data-record-evidence]').onclick=()=>evidenceCard(r.date,'photo');
}
function render(host,api){
 if(!host)return;
 A=api;
 const planRows=A.live('drill_plan').filter(r=>inPeriod(r.date)).sort(byDate);
 const options=Array.from({length:12},(_,i)=>String(i+1).padStart(2,'0'));
 const years=[...new Set([...A.years().map(String),A.year()])].filter(y=>y!=='all').sort().reverse();
 const section=(title,attr,extra='')=>'<section class="panel fire-board-section"><div class="panel-head"><h2>'+esc(title)+'</h2>'+extra+'</div><div class="panel-body" '+attr+'></div></section>';
 host.innerHTML='<div class="panel fire-board"><div class="panel-body"><div class="fire-board-header"><h2>'+esc(L('消防演習','Fire drill','សមយុទ្ធអគ្គិភ័យ'))+'</h2>'+
  button(L('＋ 新增計劃','＋ New plan','បន្ថែមផែនការ'),'data-plan-new',true)+'</div><div class="fire-actions fire-filters">'+
  '<label>'+esc(L('年度','Year','ឆ្នាំ'))+' <select data-fire-year><option value="all">'+esc(L('全部年度','All years','គ្រប់ឆ្នាំ'))+'</option>'+
  years.map(y=>'<option value="'+y+'" '+(A.year()===y?'selected':'')+'>'+y+'</option>').join('')+'</select></label>'+
  '<label>'+esc(L('月份','Month','ខែ'))+' <select data-month><option value="">'+esc(L('全部月份','All months','គ្រប់ខែ'))+'</option>'+
  options.map(m=>'<option value="'+m+'" '+(m===month.slice(-2)?'selected':'')+'>'+m+'</option>').join('')+'</select></label></div>'+
  '<div class="fire-board-fix" data-fire-fix></div><div data-fire-cards></div></div></div>'+
  section(L('人數圖表','Headcount chart','ក្រាហ្វចំនួន'),'data-fire-chart')+
  section(L('演習紀錄列表','Drill records','បញ្ជីកំណត់ត្រាសមយុទ្ធ'),'data-fire-records',button(L('＋ 新增紀錄','＋ Add record','បន្ថែមកំណត់ត្រា'),'data-fire-record-new'))+
  section(L('計劃列表與送審','Plans and review','បញ្ជីផែនការ និងសំណើ'),'data-fire-plans')+
  section(L('照片、簽到與簡報','Photos, sign-ins and decks','រូបថត និងវត្តមាន'),'data-evidence-list','<div class="fire-actions">'+
  button(L('智慧匯入','Smart import','នាំចូលឆ្លាតវៃ'),'data-import')+button(L('驗廠日出勤','Audit-day attendance','វត្តមានថ្ងៃសវនកម្ម'),'data-attendance')+'</div>')+
  '<section class="panel fire-board-section"><div class="panel-head"><h2>'+esc(L('人員與資料管理','Personnel and data','បុគ្គលិក និងទិន្នន័យ'))+'</h2></div><div class="panel-body fire-actions">'+
  button(L('消防演習人員','Fire drill personnel','បុគ្គលិកសមយុទ្ធ'),'data-people')+
  button(L('上傳雲端','Upload to cloud','ផ្ទុកឡើងពពក'),'data-fire-up')+button(L('下載雲端','Pull from cloud','ទាញយកពីពពក'),'data-fire-down')+
  button(L('匯出 Excel','Export Excel','នាំចេញ Excel'),'data-fire-download')+
  button(L('下載本機附件 ZIP','Download local attachments ZIP','ទាញយកឯកសារ ZIP'),'data-fire-backup')+
  '<a class="btn" href="ac_hra_certificate_visa_v1.html">'+esc(L('消防演習證書','Drill certificates','វិញ្ញាបនបត្រ'))+'</a>'+
  '<a class="btn" href="../ac-audit/vrt_training_v1.html?from=hra#materials">'+esc(L('演習教材','Drill materials','ឯកសារសមយុទ្ធ'))+'</a></div></section>';
 host.querySelector('[data-fire-year]').onchange=e=>A.selectYear(e.target.value);
 host.querySelector('[data-month]').onchange=e=>{month=e.target.value;A.render();};
 const actions={
  planNew:newOnlinePlan,fireRecordNew:()=>A.editDrill(),people:()=>editPeople(),import:()=>openImport(),attendance:()=>attendanceCard(),
  fireUp:()=>A.push().catch(()=>{}),fireDown:()=>A.pull(),fireBackup:downloadEvidence,openDrill:openDrillRecord,daySummary:attendanceCard,manageDay:manageEvidence,
  plan:planCard,planEdit:k=>{const r=A.live('drill_plan').find(p=>p._k===k);if(r&&canEdit(r))editPlan(r);},
  planReview:k=>{const r=A.live('drill_plan').find(p=>p._k===k);if(r&&canEdit(r))previewRequest(r);},
  evidence:(type,b)=>evidenceCard(b.dataset.day,type)
 };
 host.onclick=e=>{
  const b=e.target.closest('button');if(!b)return;
  for(const [name,action] of Object.entries(actions))if(Object.hasOwn(b.dataset,name)){action(b.dataset[name],b);break;}
 };
 renderDashboard(host,planRows,[]);
 const stamp=host.firstChild;
 readEvidence().then(async items=>{
  if(!stamp.isConnected)return;
  renderDashboard(host,planRows,items);
  const extra=(await Promise.all(drillAttendanceRefs(A.live('drill'),items))).filter(Boolean);
  if(stamp.isConnected&&extra.length)renderDashboard(host,planRows,items.concat(extra));
 }).catch(e=>{if(stamp.isConnected)A.toast(msg(e));});
}
g.HRAFireDrill={render,attendanceCard,importPowerPoint,importWord,inMonth:date=>!month||ym(date).slice(5)===month.slice(-2)};
})(window);
