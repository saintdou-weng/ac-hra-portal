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
const fieldsData=r=>Object.fromEntries(FIREFIELDS.map(([key])=>[key,words(r[key])]));
function editPlan(r={},file){
 const d=widget(L('消防演習計劃／申請','Fire drill plan / request','ផែនការសមយុទ្ធអគ្គិភ័យ'),'<form id="firePlanForm"><div class="fire-fields">'+FIREFIELDS.map(([key,zh,en,km,type])=>{
  const label=esc(L(zh,en,km)),value=esc(r[key]||''),required=['title','date'].includes(key)?' required':'';
  return '<label'+(type==='area'?' class="fire-wide"':'')+'>'+label+(type==='area'?'<textarea rows="4" name="'+key+'">'+value+'</textarea>':'<input name="'+key+'" type="'+(type||'text')+'" value="'+value+'"'+required+'>')+'</label>';
 }).join('')+'</div><p class="fire-note">'+esc(file?.name||r.sourceName||'')+'</p><button class="btn primary" type="submit">'+esc(L('儲存草稿','Save draft','រក្សាសេចក្តីព្រាង'))+'</button> <span data-status role="status"></span></form>');
 const form=d.querySelector('form');
 form.onsubmit=async event=>{
  event.preventDefault();const b=form.querySelector('[type=submit]');b.disabled=true;
  try{
   const v=fieldsData(Object.fromEntries(new FormData(form)));
   if(!v.title||!validDate(v.date))throw Error(L('請確認計劃名稱和日期。','Check the title and date.','សូមពិនិត្យចំណងជើង និងកាលបរិច្ឆេទ។'));
   const current=r._k&&A.live('drill_plan').find(x=>x._k===r._k);
   if(r._k&&current?.updatedAt!==r.updatedAt)throw Error(L('資料已更新，請重新開啟。','The record changed. Reopen it and retry.','កំណត់ត្រាបានផ្លាស់ប្តូរ។'));
   const key=r._k||'FP|'+crypto.randomUUID();
   const sourceName=file?.name||r.sourceName||'';
   if(file)await saveEvidence([{id:'source|'+key,type:'source',date:v.date,name:file.name,blob:file}]);
   const changed=JSON.stringify(fieldsData(r))!==JSON.stringify(v);
   A.put({...r,...v,_kind:'drill_plan',_k:key,sourceName,approval:changed?null:r.approval});
   month=ym(v.date);A.showMonth(month);d.close();A.toast(L('已儲存草稿','Draft saved','បានរក្សាសេចក្តីព្រាង'));
  }catch(e){d.querySelector('[data-status]').textContent=msg(e);b.disabled=false;}
 };
}
function reviewState(r){
 return {submitted:L('待核可','Pending review','រង់ចាំអនុម័ត'),approved:L('已核可','Approved','បានអនុម័ត'),rejected:L('已退回','Returned','បានបញ្ជូនត្រឡប់')}[r.approval?.state]||L('草稿','Draft','សេចក្តីព្រាង');
}
async function planCard(key){
 const r=A.live('drill_plan').find(x=>x._k===key);if(!r)return;
 const pending=r.approval?.state==='submitted';
 const body=FIREFIELDS.filter(([k])=>r[k]).map(([k,zh,en,km])=>'<dt>'+esc(L(zh,en,km))+'</dt><dd>'+esc(r[k])+'</dd>').join('');
 const d=widget(r.title,'<p>'+esc(reviewState(r))+'</p><dl class="fire-detail">'+body+'</dl><div class="fire-actions">'+
  (!pending?button(L('編輯','Edit','កែ'),'data-edit'): '')+
  (pending?button(L('讀取核可結果','Refresh approval','ធ្វើបច្ចុប្បន្នភាព'),'data-check'):
   !['approved'].includes(r.approval?.state)?button(L('預覽送群組核可','Preview group approval','មើលសំណើអនុម័ត'),'data-preview',true):'')+'</div><div data-source></div><p data-status role="status"></p>');
 const f=(await readEvidence().catch(()=>[])).find(x=>x.id==='source|'+key);
 if(f&&d.isConnected){const a=D.createElement('a');a.href=localUrl(d,f.blob);a.download=f.name;a.textContent=f.name;d.querySelector('[data-source]').append(a);}
 if(!d.isConnected)return;
 const edit=d.querySelector('[data-edit]');if(edit)edit.onclick=()=>editPlan(r);
 const preview=d.querySelector('[data-preview]');if(preview)preview.onclick=()=>previewRequest(r);
 const check=d.querySelector('[data-check]');if(check)check.onclick=async()=>{
  check.disabled=true;const st=d.querySelector('[data-status]');
  try{
   const raw=await A.post({action:'approvalStatus',batchId:r.approval.batch}),out=raw.data||raw;
   const choice=out.items?.find(x=>(x.key||x.itemId||x.id)===r.approval.key);
   const state=choice?.status||choice?.decision||out.status;
   const final={approved:'approved',rejected:'rejected',returned:'rejected'}[state];
   if(final){const curr=A.live('drill_plan').find(x=>x._k===key);if(curr?.approval?.batch===r.approval.batch)A.put({...curr,approval:{...curr.approval,state:final}});await planCard(key);}
   else st.textContent=L('目前仍待核可。','Approval is pending.','កំពុងរង់ចាំអនុម័ត។');
  }catch(e){st.textContent=msg(e);}finally{check.disabled=false;}
 };
}
function previewRequest(r){
 const d=widget(L('群組核可預覽','Group approval preview','មើលសំណើអនុម័ត'),'<pre class="fire-preview"></pre>'+button(L('確認送群組核可','Submit to approval group','បញ្ជាក់ និងផ្ញើទៅក្រុម'),'data-submit',true)+' <span data-status role="status"></span>');
 const lines=FIREFIELDS.filter(([k])=>r[k]).map(([k,z,e])=>e+' / '+z+'\n'+r[k]).join('\n\n');
 d.querySelector('pre').textContent=lines;
 const b=d.querySelector('[data-submit]');
 b.onclick=async()=>{
  b.disabled=true;const st=d.querySelector('[data-status]');
  try{
   if(!r.time||!r.site||!r.applicant||!r.participants||!r.activity)throw Error(L('送審前請補演習時間、地點、申請人、參加對象與活動。','Complete time, location, applicant, participants and activities before submitting.','សូមបំពេញម៉ោង ទីតាំង អ្នកស្នើ អ្នកចូលរួម និងសកម្មភាព។'));
   const current=A.live('drill_plan').find(x=>x._k===r._k);
   if(current?.updatedAt!==r.updatedAt)throw Error(L('資料已更新，請重新開啟。','The record changed. Reopen it and retry.','កំណត់ត្រាបានផ្លាស់ប្តូរ។'));
   const revision=(await hash(new TextEncoder().encode(JSON.stringify([r._k,fieldsData(r),r.approval?.batch||''])))).slice(0,24);
   const key='FP-'+revision,period=ym(r.date);
   const raw=await A.post({action:'approvalRequest',tool:'safety',module:'safety',scope:'fire_drill_plan',schemaVersion:2,reportKind:'fire_drill_plan',
     route:'review',title:r.title,lang:'both',period,batch:key,idempotencyKey:key,requestedBy:r.applicant,
     items:[{key,id:key,name:r.title,date:r.date,period,kind:'fire_drill_plan',info:lines}]});
   const out=raw.data||raw;
   if(!out.batchId||!out.messageId||out.sentToGroup===false)throw Error(L('尚未收到群組送達確認。可稍後重試。','Group delivery was not confirmed. Retry later.','មិនទាន់បញ្ជាក់ការផ្ញើទៅក្រុម។'));
   A.put({...r,approval:{batch:out.batchId,key,message:out.messageId,state:'submitted'}});
   d.close();A.toast(L('已送到群組，待核可','Delivered to group for review','បានផ្ញើទៅក្រុមដើម្បីអនុម័ត'));
  }catch(e){st.textContent=msg(e);b.disabled=false;}
 };
}
function labelKind(type){return type==='photo'?L('演習照片','Drill photos','រូបថតសមយុទ្ធ'):L('簽到表與培訓名單','Sign-in sheets & training roster','បញ្ជីវត្តមាន និងបណ្តុះបណ្តាល');}
function loadScanner(){
 if(window.VRTLogScan)return Promise.resolve(g.VRTLogScan);
 return scanner||(scanner=new Promise((res,rej)=>{
  const js=D.createElement('script');js.src='../ac-ga-exp/shared/vrt-log-scan.js?v=20261208.2';js.onload=()=>g.VRTLogScan?res(g.VRTLogScan):rej(Error('Scanner unavailable'));js.onerror=()=>rej(Error('Scanner unavailable'));D.head.append(js);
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
  '<div class="fire-actions">'+button('Word / ZIP','data-pick="bundle"',true)+button(L('選演習照片','Select drill photos','ជ្រើសរូបថត'),'data-pick="photo"')+
  button(L('辨識簽到（照片／PDF／Excel）','Read sign-ins (image / PDF / Excel)','អានវត្តមាន រូបភាព / PDF / Excel'),'data-scan')+'</div>'+
  '<input type="file" data-file="bundle" accept=".doc,.docx,.zip" hidden><input type="file" data-file="photo" accept="image/*" multiple hidden><p data-status role="status"></p>';
}
async function saveBatch(items){
 const old=new Set((await readEvidence()).map(x=>x.id));
 const add=items.filter(item=>{if(old.has(item.id))return false;old.add(item.id);return true;});
 await saveEvidence(add);
 return add.length;
}
async function openImport(){
 const d=widget(L('消防演習智慧匯入','Smart import for fire drills','នាំចូលសមយុទ្ធឆ្លាតវៃ'),importOptions());
 const st=d.querySelector('[data-status]'),date=()=>d.querySelector('[data-date]').value;
 const buttons=d.querySelectorAll('[data-pick],[data-scan]');
 const lock=on=>buttons.forEach(b=>b.disabled=on);
 const requireDate=()=>{if(!validDate(date()))throw Error(L('請先選擇紀錄日期。','Select the record date first.','សូមជ្រើសកាលបរិច្ឆេទជាមុន។'));return date();};
 buttons.forEach(b=>{if(b.dataset.pick)b.onclick=()=>d.querySelector('[data-file="'+b.dataset.pick+'"]').click();});
 d.querySelector('[data-file="photo"]').onchange=async event=>{
  lock(true);
  try{
   const day=requireDate(),files=[...event.target.files],items=[];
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
   const bytes=await file.arrayBuffer();
   if(!/\.zip$/i.test(file.name)){
    const draft=draftWord(docText(bytes,file.name));if(!draft.title)throw Error('No document text found');
    editPlan(draft,file);return;
   }
   const z=archive(bytes),m=JSON.parse(new TextDecoder().decode(entry(z,'manifest.json')));
   if(m.format!=='vrt-fire-drill-v1'||!validDate(m.completedDate)||!Array.isArray(m.photos)||!Array.isArray(m.rosters))throw Error('Invalid VRT fire drill import bundle');
   const draftFile=m.planFile?new File([entry(z,m.planFile)],'VRT Fire Drill and Evacuation Plan.doc',{type:'application/msword'}):null;
   const draft=draftFile?draftWord(docText(await draftFile.arrayBuffer(),draftFile.name)):{};
   const items=[];
   for(const [type,list] of [['photo',m.photos],['roster',m.rosters]]){
    for(const item of list){
     if(!/^(?:photos|rosters)\/[a-z0-9-]+\.jpg$/i.test(item.path||''))throw Error('Invalid evidence path');
     const blob=new Blob([entry(z,item.path)],{type:'image/jpeg'});
     const rows=(Array.isArray(item.rows)?item.rows:[]).map((x,i)=>({
      i:Number(x.row)||i+1,candidate:/^\d{2,8}$/.test(x.candidate||'')?x.candidate:'',signed:x.signed===true,
      box:Array.isArray(x.box)&&x.box.length===4&&x.box.every(n=>typeof n==='number'&&n>=0&&n<=1)?x.box:null
     }));
     items.push(await evidenceItem(type,m.completedDate,blob,{name:item.path.split('/').pop(),label:words(item.label),rows,training:words(item.training),slide:Number(item.slide)||0}));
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
 if(type==='photo'){
  host.className='fire-gallery';host.innerHTML=items.map((a,i)=>{
   const u=localUrl(d,a.blob);
   return '<figure><button class="fire-photo" data-photo="'+i+'"><img loading="lazy" src="'+u+'" alt="'+esc(a.label||a.name)+'"></button><figcaption>'+esc(a.label||a.name)+(a.slide?' · '+a.slide:'')+'</figcaption></figure>';
  }).join('');
  host.addEventListener('click',event=>{const b=event.target.closest('[data-photo]');if(!b)return;const a=items[+b.dataset.photo],preview=widget(a.label||a.name,'<img class="fire-sheet-image" alt="">'+button(L('返回相簿','Back to gallery','ត្រឡប់ទៅអាល់ប៊ុម'),'data-back'));preview.querySelector('img').src=localUrl(preview,a.blob);preview.querySelector('[data-back]').onclick=()=>evidenceCard(date,type);});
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
    '</tr></thead><tbody>'+selected.map(([r,j])=>'<tr><td>'+r.i+'</td><td>'+esc(r.emp||r.candidate||'—')+'</td><td>'+esc(r.signed?L('有簽名','Signed','មានហត្ថលេខា'):'—')+'</td><td>'+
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
  paint(find.value.trim().toLowerCase());
 });
 host.onclick=event=>{const b=event.target.closest('[data-row]');if(!b)return;const a=items[+b.closest('[data-p]').dataset.p];rowCard(a,+b.dataset.row,()=>evidenceCard(date,type));};
}
function render(host,api){
 if(!host)return; A=api;
 const drills=A.live('drill').filter(r=>!r.planned&&inPeriod(r.date)).sort(byDate);
 const plans=A.live('drill_plan').filter(r=>inPeriod(r.date)).sort(byDate);
 const options=Array.from({length:12},(_,i)=>String(i+1).padStart(2,'0'));
 host.innerHTML='<div class="panel"><div class="panel-head"><h2>'+esc(L('計劃／申請與演習佐證','Plans, requests & drill evidence','ផែនការ សំណើ និងភស្តុតាង'))+'</h2>'+
  '<div class="fire-actions">'+button(L('新增計劃','New plan','បង្កើតផែនការ'),'data-plan-new',true)+button(L('智慧匯入','Smart import','នាំចូលឆ្លាតវៃ'),'data-import')+
  '<label class="fire-inline">'+esc(L('月份','Month','ខែ'))+' <select data-month><option value="">'+esc(L('全部月份','All months','គ្រប់ខែ'))+'</option>'+
  options.map(m=>'<option value="'+m+'" '+(m===month.slice(-2)?'selected':'')+'>'+m+'</option>').join('')+'</select></label></div></div>'+
  '<div class="panel-body"><div class="fire-card-grid">'+plans.map(p=>button(p.date+' · '+p.title+' · '+reviewState(p),'data-plan="'+esc(p._k)+'"')).join('')+'</div><div data-evidence-list></div></div></div>';
 host.querySelector('[data-plan-new]').onclick=()=>editPlan({date:A.today()});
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
   return '<article class="fire-record"><b>'+esc(date)+'</b><div class="fire-actions">'+['photo','roster'].map(type=>button(labelKind(type)+' · '+data.filter(a=>a.type===type).length,'data-evidence="'+type+'" data-day="'+esc(date)+'"')).join('')+'</div></article>';
  }).join('')+'</div>':'';
  output.querySelectorAll('[data-evidence]').forEach(b=>b.onclick=()=>evidenceCard(b.dataset.day,b.dataset.evidence));
 }).catch(e=>{output.textContent=msg(e);});
}
g.HRAFireDrill={render,inMonth:date=>!month||ym(date).slice(5)===month.slice(-2)};
})(window);
