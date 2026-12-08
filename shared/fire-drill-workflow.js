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
function sourceAssignments(value){
 const split=text=>text.split(/[,;；、\n](?![^()]*\))/).map(words).filter(Boolean);
 return split(value||'').flatMap(text=>{
  const special=text.match(/^Security\s*\((Building [^:]+):\s*(.+),\s*(Building [^:]+):\s*(.+)\)$/i);
  if(special)return [[special[2],special[1]],[special[4],special[3]]];
  const match=text.match(/^(.+?)\s*\(([^()]+)\)$/)||text.match(/^(.+?)\s+for\s+(Admin|Production)$/i);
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
   return {member:member.key,point};
  });
  return task;
 });
 return {members,tasks:list};
}
function assignmentText(task,members){
 if(!Array.isArray(task.assignments))return task.people||'';
 return task.assignments.flatMap(a=>{
  const p=members.find(m=>m.key===a.member);
  return p?[memberLabel(p)+(a.point?' ('+a.point+')':'')]:[];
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
 const assigned=new Map(task.assignments.map(a=>[a.member,a.point]));
 return '<div class="fire-person-options"><label>'+esc(L('搜尋姓名或工號','Search names or IDs','ស្វែងរកឈ្មោះ ឬលេខ'))+
  '<input type="search" data-find-member></label>'+members.map(member=>
  '<div class="fire-option" data-person-option data-member="'+esc(member.key)+'" data-search="'+esc(memberLabel(member).toLowerCase())+'">'+
   '<label class="fire-select-person"><input type="checkbox" data-pick-member '+(assigned.has(member.key)?'checked':'')+'> '+esc(memberLabel(member))+'</label>'+
   '<label class="fire-assigned-point" '+(assigned.has(member.key)?'':'hidden')+'>'+esc(L('負責位置／分工','Assigned point or role','ទីតាំង ឬតួនាទី'))+
   '<input data-person-point value="'+esc(assigned.get(member.key)||'')+'"></label></div>').join('')+'</div>';
}
function bindAssignmentPicker(host,update){
 const rows=[...host.querySelectorAll('[data-person-option]')],filter=host.querySelector('[data-find-member]');
 if(!filter)return;
 function apply(){
  update(rows.filter(row=>row.querySelector('[data-pick-member]').checked).map(row=>({member:row.dataset.member,point:words(row.querySelector('[data-person-point]').value)})));
 }
 filter.oninput=()=>{const q=words(filter.value).toLowerCase();for(const row of rows)row.hidden=!row.dataset.search.includes(q);};
 rows.forEach(row=>{
  const check=row.querySelector('[data-pick-member]'),point=row.querySelector('.fire-assigned-point');
  check.onchange=()=>{point.hidden=!check.checked;apply();};
  point.querySelector('input').oninput=apply;
 });
}
function taskGroups(tasks,render){
 return tasks.map((t,i)=>(tasks[i-1]?.section!==t.section?'<h3 class="fire-section">'+esc(sectionLabel(t.section))+'</h3>':'')+render(t,i)).join('');
}
function editPeople(seed){
 const records=history(),current=records[0],r=seed||current||{};
 let {tasks,members}=rosterData(r),sourceName=r.sourceName||'',view='members';
 const d=widget(L('消防演習人員與分工','Fire drill personnel and assignments','បុគ្គលិក និងតួនាទីសមយុទ្ធ'),
  '<form class="fire-roster"><div class="fire-actions">'+button(L('人員名單','Personnel list','បញ្ជីបុគ្គលិក'),'data-view="members"')+
  button(L('作業分工','Task assignments','ចាត់តាំងការងារ'),'data-view="tasks"')+button(L('從 Word 帶入','Import from Word','នាំចូលពី Word'),'data-roster-import')+
  '<input type="file" data-roster-file accept=".doc,.docx" hidden></div><div data-roster-pane></div>'+
  '<details><summary>'+esc(L('計劃預設資料','Plan defaults','ព័ត៌មានផែនការលំនាំដើម'))+'</summary><div class="fire-fields">'+
  ['participants','site','exits'].map(k=>inputField(FIREFIELDS.find(f=>f[0]===k),r[k])).join('')+'</div></details>'+
  (records.length?'<details><summary>'+esc(L('歷史版本','Roster history','ប្រវត្តិបញ្ជី'))+' · '+records.length+'</summary>'+records.map((v,i)=>'<details><summary>'+esc(localStamp(v.createdAt||v.updatedAt)+(i===0?' · '+L('現用','Current','បច្ចុប្បន្ន'):''))+'</summary>'+
   '<p>'+esc([v.sourceName,v.participants,v.site].filter(Boolean).join(' · '))+'</p>'+taskDetails(v.tasks)+'</details>').join('')+'</details>':'')+
  '<div class="fire-roster-save fire-actions"><button class="btn primary" type="submit">'+esc(L('儲存人員與分工','Save personnel and assignments','រក្សាទុកបុគ្គលិក និងតួនាទី'))+'</button><span data-status role="status"></span></div></form>');
 const form=d.querySelector('form'),pane=d.querySelector('[data-roster-pane]'),status=d.querySelector('[data-status]');
 const input=(label,attr,value='')=>'<label>'+esc(label)+'<input '+attr+' value="'+esc(value)+'"></label>';
 const idLabel=L('工號','Employee ID','លេខបុគ្គលិក'),nameLabel=L('姓名／班組','Name or team','ឈ្មោះ ឬក្រុម');
 const memberInputs=(m={})=>input(idLabel,'data-member-id',m.id)+input(nameLabel,'data-member-name',m.name);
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
   pane.innerHTML='<div class="fire-fields fire-add-person">'+memberInputs()+button(L('新增人員','Add person','បន្ថែមបុគ្គលិក'),'data-add-person')+'</div>'+
    '<div class="fire-person-list">'+members.map((m,i)=>'<article class="fire-record" data-member-index="'+i+'"><b>'+esc(memberLabel(m))+'</b>'+
      (editingMember===m.key?'<div class="fire-fields">'+memberInputs(m)+'</div>':'')+
      '<div class="fire-actions">'+(editingMember===m.key?
       button(L('套用','Apply','អនុវត្ត'),'data-apply-person',true)+button(L('取消','Cancel','បោះបង់'),'data-cancel-person'):
       button(L('編輯','Edit','កែ'),'data-edit-person')+
       button(L('移除','Remove','ដកចេញ'),'data-remove-person'))+'</div></article>').join('')+'</div>';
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
  const id=value(host,'data-member-id'),name=value(host,'data-member-name');
  if(!name&&!id){status.textContent=L('請輸入姓名或工號。','Enter a name or ID.','សូមបញ្ចូលឈ្មោះ ឬលេខ។');return;}
  if(members.some(m=>m!==target&&(id?id===m.id:!m.id&&name.toLowerCase()===m.name?.toLowerCase()))){
   status.textContent=L('名單已有這位人員。','This person is already listed.','បុគ្គលិកនេះមានក្នុងបញ្ជីរួចហើយ។');return;
  }
  if(target)Object.assign(target,{id,name});else members.push({key:crypto.randomUUID(),id,name});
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
 d.querySelector('[data-roster-import]').onclick=()=>d.querySelector('[data-roster-file]').click();
 d.querySelector('[data-roster-file]').onchange=async e=>{
  const file=e.target.files[0];if(!file)return;
  try{
   const draft=await readWord(file);
   if(!draft.tasks?.some(t=>t.people))throw Error(L('文件內未找到對應工作與人員。','No matching assignments were found in this document.','រកមិនឃើញតួនាទី និងបុគ្គលិក។'));
   if(!d.open)return;
   const data=rosterData({...draft,members});
   tasks=data.tasks;members=data.members;sourceName=draft.sourceName;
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
  if(b.hasAttribute('data-edit-person')){editingMember=m.key;paint();}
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
   ['time','開始時間','Start time','ម៉ោងចាប់ផ្តើម','time'],
   ['location','作業地點','Task location','ទីតាំងការងារ','text'],
   ['note','補充','Details','ព័ត៌មានបន្ថែម','text']
  ];
  return '<article class="fire-record fire-duty" data-plan-task="'+i+'"><b>'+esc((i+1)+'. '+taskLabel(task))+'</b>'+
   '<p data-task-caption>'+esc(taskCaption(task)||L('待指派','To assign','មិនទាន់ចាត់តាំង'))+'</p><details data-plan-assign><summary>'+
   esc(L('更換人員／地點／時間','Change people, place or time','ប្តូរបុគ្គលិក ទីតាំង ឬម៉ោង'))+'</summary><div class="fire-fields">'+
   fields.map(([key,z,e,k,type])=>'<label>'+esc(L(z,e,k))+'<input data-plan-field="'+key+'" type="'+type+'" value="'+esc(task[key]||'')+'"></label>').join('')+'</div>'+
   assignmentPicker(task,members)+'</details></article>';
 });
}
function bindPlanTasks(host,tasks,members){
 host.innerHTML=taskEditor(tasks,members);
 host.querySelectorAll('[data-plan-task]').forEach(card=>{
  const task=tasks[+card.dataset.planTask];
  const update=()=>{
   task.people=assignmentText(task,members);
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
 const d=widget(L('消防演習計劃／申請','Fire drill plan / request','ផែនការសមយុទ្ធអគ្គិភ័យ'),'<form><div class="fire-fields">'+
  inputField(FIREFIELDS.find(f=>f[0]==='date'),r.date)+
  '<label>'+esc(L('開始時間','Start time','ម៉ោងចាប់ផ្តើម'))+'<input name="start" type="time" value="'+esc(start)+'"></label>'+
  '<label>'+esc(L('結束時間','End time','ម៉ោងបញ្ចប់'))+'<input name="end" type="time" value="'+esc(end)+'"></label>'+
  ['title','site','participants','applicant'].map(k=>inputField(FIREFIELDS.find(f=>f[0]===k),r[k])).join('')+'</div>'+
  (file?'<p class="fire-note">'+esc(file.name)+' · '+esc(L('可先核對內容後直接預覽送審。','Review the imported content and preview the request.','សូមពិនិត្យមុនផ្ញើសំណើ។'))+'</p>'+
   '<label class="fire-check"><input type="checkbox" name="setup"'+(!activePeople()&&tasks.some(t=>t.people)?' checked':'')+'> '+esc(L('一併存為以後的人員設定','Save these assignments for future drills','រក្សាការចាត់តាំងសម្រាប់ពេលក្រោយ'))+'</label>':'')+
  (tasks.length?'<details><summary>'+esc(L('新增本次人員','Add a person for this plan','បន្ថែមបុគ្គលិកសម្រាប់ផែនការនេះ'))+'</summary><div class="fire-fields">'+
   '<label>'+esc(L('工號','Employee ID','លេខបុគ្គលិក'))+'<input data-plan-id></label>'+
   '<label>'+esc(L('姓名／班組','Name or team','ឈ្មោះ ឬក្រុម'))+'<input data-plan-name></label>'+button(L('加入名單','Add to this plan','បន្ថែមទៅផែនការ'),'data-plan-add')+
   '<span data-person-status role="status"></span></div></details><div data-plan-task-list></div>':'<div class="fire-fields">'+FIREFIELDS.filter(f=>f[4]==='area'&&f[0]!=='exits').map(f=>inputField(f,r[f[0]])).join('')+'</div>')+
  '<div class="fire-fields">'+inputField(FIREFIELDS.find(f=>f[0]==='exits'),r.exits)+'</div>'+
  (r.sourceText?'<details><summary>'+esc(L('查閱 Word 原文','Read the original Word text','អានអត្ថបទ Word ដើម'))+'</summary><pre class="fire-preview">'+esc(r.sourceText)+'</pre></details>':'')+
  '<div class="fire-actions"><button class="btn" type="submit" value="draft">'+esc(L('儲存草稿','Save draft','រក្សាសេចក្តីព្រាង'))+'</button>'+
  '<button class="btn primary" type="submit" value="review">'+esc(L('儲存並預覽送審','Save and preview for review','រក្សាទុក និងមើលសំណើ'))+'</button></div><p data-status role="status"></p></form>');
 const form=d.querySelector('form'),status=d.querySelector('[data-status]'),list=d.querySelector('[data-plan-task-list]');
 if(list){
  bindPlanTasks(list,tasks,members);
  d.querySelector('[data-plan-add]').onclick=()=>{
   const id=d.querySelector('[data-plan-id]'),name=d.querySelector('[data-plan-name]'),info=d.querySelector('[data-person-status]');
   if(!words(id.value)&&!words(name.value)){info.textContent=L('請輸入姓名或工號。','Enter a name or ID.','សូមបញ្ចូលឈ្មោះ ឬលេខ។');return;}
   if(members.some(m=>words(id.value)?m.id===words(id.value):m.name?.toLowerCase()===words(name.value).toLowerCase())){
    info.textContent=L('名單已有這位人員。','This person is already listed.','បុគ្គលិកនេះមានក្នុងបញ្ជីរួចហើយ។');return;
   }
   const opened=[...list.querySelectorAll('details[data-plan-assign][open]')].map(n=>n.closest('[data-plan-task]').dataset.planTask);
   members.push({key:crypto.randomUUID(),id:words(id.value),name:words(name.value)});
   id.value='';name.value='';bindPlanTasks(list,tasks,members);
   for(const i of opened)list.querySelector('[data-plan-task="'+i+'"] details').open=true;
   info.textContent=L('已加入，請到對應作業勾選。','Added. Select the person under the relevant task.','បានបន្ថែម។ សូមជ្រើសរើសនៅតាមការងារ។');
  };
 }
 const busy=on=>form.querySelectorAll('[type=submit]').forEach(b=>b.disabled=on);
 form.onsubmit=async event=>{
  event.preventDefault();busy(true);
  try{
   const data=new FormData(form),v=fieldsData({...r,...Object.fromEntries(data)}),next=snapshotTasks(tasks,members),startTime=words(data.get('start')),endTime=words(data.get('end'));
   v.time=[startTime,endTime].filter(Boolean).join('–')||(!TIME(r.time).length?r.time||'':'');
   if(!v.title||!validDate(v.date))throw Error(L('請確認計劃名稱和日期。','Check the title and date.','សូមពិនិត្យចំណងជើង និងកាលបរិច្ឆេទ។'));
   if(endTime&&(!startTime||endTime<startTime))throw Error(L('結束時間須在開始時間之後。','End time must follow start time.','ម៉ោងបញ្ចប់ត្រូវនៅក្រោយម៉ោងចាប់ផ្តើម។'));
   const current=r._k&&A.live('drill_plan').find(x=>x._k===r._k);
   if(r._k&&(current?.updatedAt!==r.updatedAt||reviewing(current)||current.approval?.state==='approved'))throw Error(L('資料已更新，請重新開啟。','The record changed. Reopen it and retry.','កំណត់ត្រាបានផ្លាស់ប្តូរ។'));
   const existing=!r._k&&file&&A.live('drill_plan').find(p=>p.date===v.date&&p.title===v.title&&p.sourceName===file.name);
   if(existing&&(existing.tasks?.length||reviewing(existing)||existing.approval?.state==='approved')){
    if(event.submitter?.value==='review'&&!reviewing(existing)&&existing.approval?.state!=='approved')await previewRequest(existing);
    else await planCard(existing._k);
    return;
   }
   if(existing){v.time||=existing.time||'';v.applicant||=existing.applicant||'';v.site||=existing.site||'';}
   const key=r._k||existing?._k||'FP|'+crypto.randomUUID(),sourceName=file?.name||r.sourceName||'';
   if(file)await saveEvidence([{id:'source|'+key,type:'source',date:v.date,name:file.name,blob:file}]);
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
const planSource=async key=>(await readEvidence().catch(()=>[])).find(x=>x.id==='source|'+key);
const planFields=r=>FIREFIELDS.filter(([k])=>r[k]&&(!r.tasks?.length||!SECTIONS.some(s=>s[0]===k)));
async function planCard(key){
 const r=A.live('drill_plan').find(x=>x._k===key);if(!r)return;
 const pending=reviewing(r);
 const body=planFields(r).map(([k,zh,en,km])=>'<dt>'+esc(L(zh,en,km))+'</dt><dd>'+esc(r[k])+'</dd>').join('');
 const d=widget(r.title,'<p>'+esc(reviewState(r))+'</p><dl class="fire-detail">'+body+'</dl>'+taskDetails(r.tasks)+'<div class="fire-actions">'+
  (!pending&&r.approval?.state!=='approved'?button(L('編輯','Edit','កែ'),'data-edit'): '')+
  (pending?button(L('讀取審閱／核可進度','Refresh review status','ធ្វើបច្ចុប្បន្នភាព'),'data-check'):
   r.approval?.state!=='approved'?button(L('預覽 Telegram 送審','Preview Telegram request','មើលសំណើតាម Telegram'),'data-preview',true):'')+'</div><div data-source></div><p data-status role="status"></p>');
 const f=await planSource(key);
 const source=d.querySelector('[data-source]');
 if(f&&d.isConnected){const a=D.createElement('a');a.href=localUrl(d,f.blob);a.download=f.name;a.textContent=f.name;source.append(a);}
 else if(r.sourceName)source.textContent=r.sourceName;
 if(!d.isConnected)return;
 const edit=d.querySelector('[data-edit]');if(edit)edit.onclick=()=>editPlan(r);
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
function planMessage(r){
 const lines=[r.title,'Phary — Review / 審閱 · Paul — Approval / 核可'];
 for(const [k,zh,en] of planFields(r).filter(([k])=>k!=='title'&&k!=='exits'))lines.push(en+' / '+zh+' — '+r[k]);
 if(!r.time)lines.push('Time / 時間 — To be confirmed / 待確認');
 if(r.tasks?.length)r.tasks.forEach((t,i)=>{
  const section=SECTIONS.find(s=>s[0]===t.section);
  if(section&&r.tasks[i-1]?.section!==t.section)lines.push('',section[2]+' / '+section[1]);
  lines.push([String(i+1)+'.',t.time,t.label||TASKS[t.i]?.[2],t.location,'—',t.people||'To assign / 待指派',t.note].filter(Boolean).join(' '));
 });
 if(r.exits)lines.push('','Evacuation exits / 疏散出口',r.exits);
 return lines.join('\n');
}
async function previewRequest(r){
 const d=widget(L('Phary 審閱 → Paul 核可','Phary reviews → Paul approves','Phary ពិនិត្យ → Paul អនុម័ត'),
  '<pre class="fire-preview"></pre><p data-attachment></p>'+button(L('確認送 Telegram 群組','Send to Telegram group','ផ្ញើទៅក្រុម Telegram'),'data-submit',true)+' <span data-status role="status"></span>');
 const lines=planMessage(r);
 d.querySelector('pre').textContent=lines;
 const b=d.querySelector('[data-submit]'),st=d.querySelector('[data-status]');b.disabled=true;
 const f=await planSource(r._k);
 if(!d.isConnected)return;
 const attach=d.querySelector('[data-attachment]');
 if(f){const a=D.createElement('a');a.href=localUrl(d,f.blob);a.download=f.name;a.textContent=f.name;attach.append(a);}
 else if(r.sourceName)attach.textContent=L('本裝置保存的計劃原文會隨送審內容送出。','The imported plan text is included with the request.','អត្ថបទផែនការនឹងផ្ញើជាមួយសំណើ។');
 b.disabled=false;
 b.onclick=async()=>{
  b.disabled=true;
  try{
   if(!r.sourceText&&(!r.time||!r.site||!r.applicant||!r.participants||!(r.tasks?.some(t=>t.people)||r.activity)))throw Error(L('送審前請補演習時間、地點、申請人、參加對象及工作分工。','Complete time, location, applicant, participants and assignments before submitting.','សូមបំពេញម៉ោង ទីតាំង អ្នកស្នើ អ្នកចូលរួម និងការចាត់តាំង។'));
   const current=A.live('drill_plan').find(x=>x._k===r._k);
   if(current?.updatedAt!==r.updatedAt||reviewing(current)||current.approval?.state==='approved')throw Error(L('資料已更新，請重新開啟。','The record changed. Reopen it and retry.','កំណត់ត្រាបានផ្លាស់ប្តូរ។'));
   const attachment=f&&f.blob.size<=5*1024*1024
    ?{name:f.name,blob:f.blob.type?f.blob:new Blob([f.blob],{type:/\.docx$/i.test(f.name)?'application/vnd.openxmlformats-officedocument.wordprocessingml.document':'application/msword'})}
    :{name:'Fire-Drill-'+r.date+'.txt',blob:new Blob([lines,r.sourceText?'\n\nOriginal Word text\n'+r.sourceText:''],{type:'text/plain;charset=utf-8'})};
   const revision=(await hash(new TextEncoder().encode(JSON.stringify([r._k,lines,r.approval?.batch||''])))).slice(0,24);
   const key='FP-'+revision,period=ym(r.date),actor=r.applicant||L('消防演習計劃','Fire drill plan','ផែនការសមយុទ្ធ');
   const intro=[r.title,'Phary — Review / 審閱 → Paul — Approval / 核可',r.date+' · '+(r.time||'Time to be confirmed / 時間待確認'),r.site,r.participants].filter(Boolean).join('\n');
   const raw=await A.post({action:'approvalRequest',type:'approvalRequest',tool:'safety',module:'safety',scope:'fire_drill_plan',
    schemaVersion:2,reportKind:'fire_drill_plan',route:'review',title:r.title,lang:'both',period,batch:key,count:1,idempotencyKey:key,
    requestedBy:actor,applicant:actor,checker:actor,inspector:actor,requestedAt:localStamp(Date.now()),
    approverId:localStorage.getItem('ac_hra_approver_id')||'',
    text:esc(lines.length<=3100?lines:intro),attachments:[{fileName:attachment.name,name:attachment.name,mimeType:attachment.blob.type,src:await dataUrl(attachment.blob),label:r.title,recordKey:key}],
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
  const js=D.createElement('script');js.src='../ac-ga-exp/shared/vrt-log-scan.js?v=20261208.3';js.onload=()=>g.VRTLogScan?res(g.VRTLogScan):rej(Error('Scanner unavailable'));js.onerror=()=>rej(Error('Scanner unavailable'));D.head.append(js);
 }).catch(e=>{scanner=null;throw e;}));
}
async function staffMap(){return (await loadScanner()).staff();}
async function evidenceItem(type,date,blob,info={}){
 const fileHash=await hash(await blob.arrayBuffer());
 return {...info,id:[date,type,fileHash].join('|'),type,date,blob};
}
const chooseDate=()=>A.live('drill').filter(r=>!r.planned&&inPeriod(r.date)).sort(byDate)[0]?.date||'';
function importOptions(){
 return '<p class="fire-note">'+esc(L('Word 帶入可編輯計劃。照片與簽到可直接加入已完成的演習。','Import Word into an editable plan. Attach photos and sign-ins to a completed drill.','នាំចូល Word ទៅផែនការដែលអាចកែបាន។ បន្ថែមរូបថត និងបញ្ជីវត្តមាន។'))+'</p>'+
  '<label class="fire-inline">'+esc(L('紀錄日期','Record date','កាលបរិច្ឆេទ'))+' <input data-date type="date" value="'+esc(chooseDate())+'"></label>'+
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
   result.push(await evidenceItem('reference',day,file,{name:file.name,label:L('PowerPoint 原檔','Original PowerPoint','PowerPoint ដើម'),text:deckText}));
   const n=await saveBatch(result);
   month=ym(day);A.showMonth(month);d.close();
   A.toast(L('PowerPoint 已匯入此裝置','PowerPoint imported on this device','បាននាំចូល PowerPoint ក្នុងឧបករណ៍')+' · '+n);
   await evidenceCard(day,result.some(x=>x.type==='photo')?'photo':'reference');
  }catch(e){st.textContent=msg(e);lock(false);}
 };
}
async function openImport(){
 const d=widget(L('消防演習智慧匯入','Smart import for fire drills','នាំចូលសមយុទ្ធឆ្លាតវៃ'),importOptions());
 const st=d.querySelector('[data-status]'),date=()=>d.querySelector('[data-date]').value;
 const buttons=d.querySelectorAll('[data-pick],[data-scan]');
 const lock=on=>buttons.forEach(b=>b.disabled=on);
 const requireDate=()=>{if(!validDate(date()))throw Error(L('請先選擇紀錄日期。','Select the record date first.','សូមជ្រើសកាលបរិច្ឆេទជាមុន។'));return date();};
 buttons.forEach(b=>{if(b.dataset.pick)b.onclick=()=>d.querySelector('[data-file="'+b.dataset.pick+'"]').click();});
 d.querySelector('[data-file="pptx"]').onchange=async event=>{
  const file=event.target.files[0];if(file)await importPowerPoint(file,date());
 };
 d.querySelector('[data-file="photo"]').onchange=async event=>{
  lock(true);
  try{
   const files=[...event.target.files],ppt=files.find(f=>/\.pptx$/i.test(f.name));
   if(ppt){await importPowerPoint(ppt,date());return;}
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
   if(file.size>65*1024*1024)throw Error(L('檔案超過 65 MB。','The file exceeds 65 MB.','ឯកសារលើស 65 MB។'));
   if(/\.pptx$/i.test(file.name)){await importPowerPoint(file,date());return;}
   if(!/\.zip$/i.test(file.name)){
    editPlan(await readWord(file),file);return;
   }
   const z=archive(await file.arrayBuffer()),m=JSON.parse(new TextDecoder().decode(entry(z,'manifest.json')));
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
   const n=await saveBatch(items);
   month=ym(m.completedDate);A.showMonth(month);
   A.toast(L('已匯入本機照片／簽到表','Photos and sign-ins imported on this device','បាននាំចូលរូបថត និងបញ្ជីវត្តមាន')+' · '+n);
   if(draftFile&&!A.live('drill_plan').some(p=>p.date===draft.date&&p.title===draft.title))editPlan(draft,draftFile);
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
  '<div class="fire-fields"><label>'+esc(L('員工工號','Employee ID','លេខបុគ្គលិក'))+'<input data-id inputmode="numeric" value="'+esc(row.emp||row.candidate||'')+'"></label>'+
  '<label class="fire-check"><input type="checkbox" data-sign '+(row.signed?'checked':'')+'> '+esc(L('此列有簽名','Signature present','មានហត្ថលេខា'))+'</label></div>'+
  '<div class="fire-actions">'+button(L('核對並連結員工','Verify and link employee','ផ្ទៀងផ្ទាត់ និងភ្ជាប់បុគ្គលិក'),'data-confirm',true)+button(L('返回名單','Back to roster','ត្រឡប់ទៅបញ្ជី'),'data-back')+'</div>'+
  '<p data-status role="status"></p>');
 d.querySelector('[data-crop]').innerHTML=rowPreview(d,asset,row);
 d.querySelector('[data-back]').onclick=returnTo;
 const data=d.querySelector('[data-employee-preview]');
 async function showEmployee(r){
  if(typeof g.vrtEmpBlock==='function')data.innerHTML=await g.vrtEmpBlock(r.emp,r.name,{dept:r.dept});
  else{const a=D.createElement('a');a.href='../psjhr/#empno-'+encodeURIComponent(r.emp);a.textContent=r.name||r.emp;data.replaceChildren(a);}
 }
 if(row.verified)showEmployee(row).catch(()=>{});
 d.querySelector('[data-confirm]').onclick=async event=>{
  const b=event.currentTarget;const st=d.querySelector('[data-status]');b.disabled=true;
  try{
   const id=idValue(d.querySelector('[data-id]').value),roster=await staffMap(),emp=roster.get(id);
   if(!emp)throw Error(L('本機 HR 名冊未找到此工號。請開啟 PSJHR 同步名冊，並對照簽到原圖。','This ID was not found in the local HR roster. Sync PSJHR and compare the source row.','រកមិនឃើញលេខនេះក្នុងបញ្ជី HR។ សូមធ្វើសមកាលកម្ម PSJHR។'));
   asset.rows[i]={...row,emp:id,name:emp.name,dept:emp.dept,signed:d.querySelector('[data-sign]').checked,verified:true};
   await saveEvidence([asset]);await showEmployee(asset.rows[i]);
   st.textContent=L('已連結員工資料。','Employee linked.','បានភ្ជាប់ទិន្នន័យបុគ្គលិក។');
  }catch(e){st.textContent=msg(e);}finally{b.disabled=false;}
 };
}
async function evidenceCard(date,type){
 const items=(await readEvidence().catch(()=>[])).filter(a=>a.date===date&&a.type===type);
 const d=widget(date+' · '+labelKind(type),items.length?'<div data-files></div>':'<p>'+esc(L('此裝置還沒有這次演習的附件。','This device has no attachments for this drill yet.','ឧបករណ៍នេះមិនមានឯកសារភ្ជាប់ទេ។'))+'</p>'+button(L('智慧匯入','Smart import','នាំចូលឆ្លាតវៃ'),'data-import',true));
 const importer=d.querySelector('[data-import]');if(importer){importer.onclick=openImport;return;}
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
    ['#',L('工號','Employee ID','លេខបុគ្គលិក'),L('簽名','Signature','ហត្ថលេខា'),L('員工資料','Employee','បុគ្គលិក')].map(t=>'<th>'+esc(t)+'</th>').join('')+
    '</tr></thead><tbody>'+selected.map(([r,j])=>'<tr><td>'+r.i+'</td><td>'+esc(r.emp||r.candidate||'—')+'</td><td>'+esc(r.signed?L('有簽名','Signed','មានហត្ថលេខា'):r.signatureHint&&!r.verified?L('待核對','To verify','ត្រូវពិនិត្យ'):'—')+'</td><td>'+
    button(r.verified?(r.name||r.emp):L('核對','Verify','ផ្ទៀងផ្ទាត់'),'data-row="'+j+'"',r.verified)+'</td></tr>').join('')+'</tbody></table></div>':'<p>'+esc(L('可用智慧匯入或人工核對。','Use smart import or review the source.','ប្រើការនាំចូលឬពិនិត្យប្រភព។'))+'</p>';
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
function render(host,api){
 if(!host)return; A=api;
 const drills=A.live('drill').filter(r=>!r.planned&&inPeriod(r.date)).sort(byDate);
 const plans=A.live('drill_plan').filter(r=>inPeriod(r.date)).sort(byDate);
 const options=Array.from({length:12},(_,i)=>String(i+1).padStart(2,'0'));
 host.innerHTML='<div class="panel"><div class="panel-head"><h2>'+esc(L('計劃／申請與演習佐證','Plans, requests & drill evidence','ផែនការ សំណើ និងភស្តុតាង'))+'</h2>'+
  '<div class="fire-actions">'+button(L('新增計劃','New plan','បង្កើតផែនការ'),'data-plan-new',true)+button(L('消防演習人員','Fire drill personnel','បុគ្គលិកសមយុទ្ធ'),'data-people')+button(L('智慧匯入','Smart import','នាំចូលឆ្លាតវៃ'),'data-import')+
  '<label class="fire-inline">'+esc(L('月份','Month','ខែ'))+' <select data-month><option value="">'+esc(L('全部月份','All months','គ្រប់ខែ'))+'</option>'+
  options.map(m=>'<option value="'+m+'" '+(m===month.slice(-2)?'selected':'')+'>'+m+'</option>').join('')+'</select></label></div></div>'+
  '<div class="panel-body"><div class="fire-card-grid">'+plans.map(p=>button(p.date+' · '+p.title+' · '+reviewState(p),'data-plan="'+esc(p._k)+'"')).join('')+'</div><div data-evidence-list></div></div></div>';
 host.querySelector('[data-plan-new]').onclick=newOnlinePlan;
 host.querySelector('[data-people]').onclick=()=>editPeople();
 host.querySelector('[data-import]').onclick=openImport;
 host.querySelector('[data-month]').onchange=event=>{month=event.target.value;A.render();};
 host.querySelectorAll('[data-plan]').forEach(b=>b.onclick=()=>planCard(b.dataset.plan));
 const output=host.querySelector('[data-evidence-list]');
 readEvidence().then(items=>{
  if(!output.isConnected)return;
  const days=new Set([...drills.filter(r=>r.date==='2026-06-12').map(r=>r.date),...items.filter(e=>e.type!=='source'&&inPeriod(e.date)).map(e=>e.date)]);
  const dated=[...days].sort().reverse();
  output.innerHTML=dated.length?'<div class="fire-card-grid">'+dated.map(date=>{
   const data=items.filter(e=>e.date===date);
   return '<article class="fire-record"><b>'+esc(date)+'</b><div class="fire-actions">'+['photo','roster',...(data.some(x=>x.type==='reference')?['reference']:[])].map(type=>button(labelKind(type)+' · '+data.filter(a=>a.type===type).length,'data-evidence="'+type+'" data-day="'+esc(date)+'"')).join('')+'</div></article>';
  }).join('')+'</div>':'';
  output.querySelectorAll('[data-evidence]').forEach(b=>b.onclick=()=>evidenceCard(b.dataset.day,b.dataset.evidence));
 }).catch(e=>{output.textContent=msg(e);});
}
g.HRAFireDrill={render,importPowerPoint,importWord,inMonth:date=>!month||ym(date).slice(5)===month.slice(-2)};
})(window);
