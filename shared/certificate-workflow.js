/* Certificate month views and explicit Telegram submission and file receipts, v75. */
var certificateExtraLabels={
  zh:{in_progress:'續辦進行中',retryFiles:'補發未完成附件',mixedDecision:'已完成（含退件）',importScope:'匯入範圍',importComplete:'完整最新清單（當月起生效）',importPartial:'局部更新（其他項目保留）',currentList:'該月清單',historicalList:'該月已移出／舊項目',documentType:'證件類型',submittedReadOnly:'已送核的內容保留原版本；請在 Telegram 查看或處理。',telegramDecisionsOnly:'請使用 Telegram 的審查／核可按鈕。',refreshApproval:'更新核可結果',localWorkflowHint:'先儲存待核可申請，再送群組審查及核可。',historicalReadOnly:'歷史月份保留原資料；請切回本月新增或修改。',latestRule:'以匯入當月生效，往後沿用；前月資料保留。完整清單未列的人員／證書從當月移出。',dedupHint:'同項目更新、新增項目加入；保留前月及核可版本。',sendApproval:'送群組核可'},
  en:{in_progress:'Renewal in progress',retryFiles:'Retry missing files',mixedDecision:'Completed (includes rejected)',importScope:'Import scope',importComplete:'Complete list (effective this month)',importPartial:'Partial update (keep other items)',currentList:'List for this month',historicalList:'Removed / older items',documentType:'Document type',submittedReadOnly:'Submitted details are frozen. View or decide in Telegram.',telegramDecisionsOnly:'Use the review / approval buttons in Telegram.',refreshApproval:'Refresh approval',localWorkflowHint:'Save a pending request, then send it for group review and approval.',historicalReadOnly:'Past months are retained. Switch to this month to add or edit.',latestRule:'Imports take effect this month and carry forward. Earlier months remain unchanged. Missing entries leave the current list.',dedupHint:'Update matching items and add new items. Earlier months and approval snapshots are retained.',sendApproval:'Send group approval'}
};
function certificateL(lang,zh,en,km){return lang==='en'?en:lang==='km'?(km||en):lang==='enkm'?(km&&km!==en?en+' '+km:en):lang==='both'?(zh===en?zh:zh+' '+en):zh;}   /* both＝中英同一行（2026-11-12） */
function certificateViewMonth(){return HRACertificateModel.monthAt(PERIOD_ANCHOR);}
function certificateMonthView(month){return HRACertificateModel.asOf(STATE,month||certificateViewMonth());}
function certificatesForMonth(month){return certificateMonthView(month).certificates||[];}
function peopleForMonth(month){const a=certificateMonthView(month).people||[];a.forEach(p=>{if(p&&!p.status)p.status='active';});/* 2026-12-02：狀態空白（線上編輯沒選）當作在職，不然從 11 月起就被「在職／有效」篩掉 */return a;}
function certificateInView(c){const scope=document.getElementById('certScope')?.value||'current',on=HRACertificateModel.current(c);return scope==='all'||(scope==='history'?!on:on);}
function certificateCanEdit(){if(certificateViewMonth()<HRACertificateModel.monthAt()){toast(tr('historicalReadOnly'));return false;}return true;}
function saveCertificateRevision(reason){HRACertificateModel.saveRevision(STATE,{file:reason||'Online entry'});}
function certificateRowHighlighted(ws,row){
  if(!ws||!window.XLSX)return false;
  for(let c=1;c<10;c++){const s=ws[XLSX.utils.encode_cell({r:row,c})]?.s,color=String(s?.fgColor?.rgb||'').replace(/^FF(?=.{6}$)/,'').toUpperCase();if(s?.patternType==='solid'&&['FFFF00','FFF2CC','FFEB9C'].includes(color))return true;}
  return false;
}
function certificateCost(raw){
  const text=String(raw==null?'':raw).trim(),isRate=/\/|\bper\b/i.test(text);
  return {amount:isRate?null:(text===''?null:num(raw)),text,isRate};
}

/* Quantity-based certificate fees; preserve legacy fee text. */
function cvFeeNumber(v){if(v==null||String(v).trim()==='')return null;const x=Number(String(v).replace(/,/g,''));return Number.isFinite(x)&&x>=0?x:null}
function cvFeePeople(v){return [...new Set(String(v||'').split(/\r?\n|;/).map(x=>x.trim()).filter(Boolean))]}
function cvFeeFields(raw,rate,quantity,unit,people){
 const old=certificateCost(raw),p=cvFeeNumber(rate),q=cvFeeNumber(quantity),list=cvFeePeople(people);
 if(p===null&&q===null&&!list.length)return {cost:old.amount,costText:old.text,costIsRate:old.isRate,unitPrice:null,quantity:null,feeUnit:'',feePeople:''};
 if(p===null||q===null||!Number.isInteger(q)||q<1)throw Error('請填正確單價與數量 / Enter unit price and positive whole quantity');
 if(list.length&&list.length!==q)throw Error('人員名單與數量不符 / Personnel list must match quantity');
 return {cost:Math.round(p*q*100)/100,costText:old.text,costIsRate:false,unitPrice:p,quantity:q,feeUnit:unit||'person',feePeople:list.join('\n')};
}
function cvFeeDisplay(r,lang=LANG){
 const p=cvFeeNumber(r.unitPrice),q=cvFeeNumber(r.quantity),unit=r.feeUnit==='item'?certificateL(lang,'項','items','មុខ'):certificateL(lang,'人','people','នាក់');
 if(p!==null&&q!==null&&Number.isInteger(q)&&q>0)return '$'+p.toFixed(2)+' × '+q+' '+unit+' = $'+(Math.round(p*q*100)/100).toFixed(2);
 return r.costText||(r.cost==null?'—':'$'+Number(r.cost).toFixed(2));
}
function cvFeePreview(){
 const p=cvFeeNumber(val('certUnitPrice')),q=cvFeeNumber(val('certQuantity'));
 setVal('certTotal',p!==null&&q!==null&&Number.isInteger(q)&&q>0?(Math.round(p*q*100)/100).toFixed(2):'');
}
function cvFeeOpen(r){
 const raw=r.costText||'',legacy=r.costIsRate||certificateCost(raw).isRate;
 const match=legacy&&String(raw).match(/^\s*(?:USD\s*|\$\s*)?([0-9]+(?:\.[0-9]+)?)\s*(?:USD|\$)?\s*(?:\/|per\b)/i);
 setVal('certUnitPrice',r.unitPrice??(match?match[1]:''));setVal('certQuantity',r.quantity??'');setVal('certFeeUnit',r.feeUnit||'person');setVal('certFeePeople',r.feePeople||'');cvFeePreview();
}
function cvFeeRead(){
 const raw=val('certCost'),p=val('certUnitPrice'),q=val('certQuantity'),people=val('certFeePeople');
 if(p!==''&&q===''&&!people&&certificateCost(raw).isRate)return cvFeeFields(raw,'','','','');
 return cvFeeFields(raw,p,q,val('certFeeUnit'),people);
}
async function cvFeeImportPeople(input){
 try{
  const f=input.files[0];if(!f)return;
  const w=XLSX.read(await f.arrayBuffer(),{type:'array'}),rows=XLSX.utils.sheet_to_json(w.Sheets[w.SheetNames[0]],{header:1,defval:'',raw:false});
  const idRe=/^(?:employee\s*id|emp\.?\s*(?:no\.?|id)|工號|員工編號)$/i,nameRe=/^(?:name|姓名|english name)$/i;
  const h=rows.findIndex(a=>a.some(v=>idRe.test(String(v).trim())||nameRe.test(String(v).trim())));
  if(h<0)throw Error('Excel needs Employee ID or Name header / Excel 需有工號或姓名欄');
  const cols=rows[h].map(v=>String(v).trim()),i=cols.findIndex(v=>idRe.test(v)),j=cols.findIndex(v=>nameRe.test(v));
  const seen=new Set(),out=[];for(const a of rows.slice(h+1)){const id=String(a[i]||'').trim(),name=String(a[j]||'').trim(),key=id||name;if(key&&!seen.has(key)){seen.add(key);out.push([id,name].filter(Boolean).join(' '))}}
  if(!out.length)throw Error('No personnel / 無人員資料');
  setVal('certFeePeople',out.join('\n'));setVal('certQuantity',out.length);setVal('certFeeUnit','person');cvFeePreview();
 }catch(e){toast(e.message)}finally{input.value=''}
}
function certificateParseFlatPeople(rows,file,sheet){
  const hi=rows.findIndex(row=>row.some(c=>/^English Name$/i.test(String(c)))&&row.some(c=>/^Passport No\.?$/i.test(String(c)))&&row.some(c=>/^Employee ID$/i.test(String(c))));
  if(hi<0)return null;
  const headers=rows[hi].map(c=>String(c).trim().toUpperCase()),value=(r,h)=>r[headers.indexOf(h.toUpperCase())]??'',records=[];
  const mapping={employeeId:'Employee ID',nameEn:'English Name',nameKh:'Khmer Name',nickname:'Nickname',department:'Department',status:'Status',sex:'Sex',nationality:'Nationality',dob:'DOB',joinDate:'Join Date',passport:'Passport No.',passportExpiry:'Passport Expiry',visaExpiry:'Visa Expiry',visaApplyDate:'Visa Apply',visaReceivedDate:'Visa Received',visaNumber:'Visa No.',visaExpense:'Visa Expense',workPermitExpiry:'Work Permit Expiry',workPermitApplyDate:'Work Permit Apply',workPermitReceivedDate:'Work Permit Received',workPermitNumber:'Work Permit No.',workPermitExpense:'Work Permit Expense',residenceExpiry:'Residence Expiry',phone:'Phone',remark:'Remark'};
  const year=yearFrom(file,sheet),rank=year*100;
  rows.slice(hi+1).forEach(r=>{
    if(!value(r,'English Name')||!value(r,'Passport No.'))return;
    const p={};Object.entries(mapping).forEach(([key,header])=>{const v=value(r,header);p[key]=/Expiry|Date|^dob$/.test(key)?isoDate(v):/Expense$/.test(key)?num(v):clean(v);});
    Object.assign(p,{status:p.status||'active',rosterManaged:true,source:'excel',sourceFile:file,sourceSheet:sheet,sourceYear:year,sourceRank:rank,explicitExpiryFields:['workPermitExpiry','residenceExpiry']});records.push(p);
  });
  return {file,sheet,year,rank,records};
}
function certificateReferenceDate(month){return month&&month!==HRACertificateModel.monthAt()?month+'-01':HRACertificateModel.monthAt()+'-'+String(new Date().getDate()).padStart(2,'0');}
function certificateNextDate(c,month){if(c.expiryDate&&c.expiryDate<certificateReferenceDate(month))return c.expiryDate;if(c.expiryDate&&typeof certificateRenewalDone==='function'&&certificateRenewalDone(c,c.renewalDate,month))return c.expiryDate;return [c.renewalDate,c.expiryDate].filter(Boolean).sort()[0]||'';}
function certificateEventLabel(e,lang){
  if(e.kind==='certificate'&&e.renewalDate===e.date&&(!e.expiryDate||e.date<e.expiryDate))return certificateL(lang,e.days<0?'續辦期限已過':'續期提醒',e.days<0?'Renewal overdue':'Renewal reminder','រំលឹកការបន្តសុពលភាព');
  return certificateL(lang,e.days<0?'已過期':'到期提醒',e.days<0?'Expired':'Expiry reminder','រំលឹកថ្ងៃផុតកំណត់');
}
function certificatePeriodEvents(mode,anchor){
  const range=periodRange(mode||PERIOD_MODE,anchor||PERIOD_ANCHOR),out=[],seen=new Set();
  for(let d=new Date(range.start.getFullYear(),range.start.getMonth(),1);d<range.end;d.setMonth(d.getMonth()+1)){
    const m=HRACertificateModel.monthAt(d);
    allEvents(m).forEach(e=>{const date=dateObj(e.date);if(date>=range.start&&date<range.end&&e.date.slice(0,7)===m&&!seen.has(e.id)){seen.add(e.id);out.push(e);}});
  }
  return out.sort((a,b)=>a.date.localeCompare(b.date));
}
function certificateHistoryEvents(){
  const months=new Set();
  [STATE,...(STATE.monthlySnapshots||[])].forEach(s=>{
    (s.certificates||[]).forEach(c=>{const d=certificateNextDate(c);if(d)months.add(d.slice(0,7));if(typeof certificateRenewalDone==='function'&&certificateRenewalDone(c,c.renewalDate)){[c.renewalDate,c.expiryDate].filter(Boolean).forEach(v=>months.add(v.slice(0,7)));}});
    (s.people||[]).forEach(p=>['passportExpiry','visaExpiry','workPermitExpiry','residenceExpiry'].forEach(k=>{if(p[k])months.add(p[k].slice(0,7));}));
  });
  return [...months].sort().flatMap(m=>allEvents(m).filter(e=>e.date.slice(0,7)===m));
}
function certificateRequestItem(item,due,documentType){
  const kind=item.kind==='certificate'?'certificate':'person',type=kind==='certificate'?'certificate':item.documentType||documentType;
  if(kind==='person'&&!['passport','visa','workPermit','residence'].includes(type))throw new Error('Select a specific document');
  const rec=(kind==='certificate'?certificatesForMonth():peopleForMonth()).find(x=>x.id===item.id);
  if(!rec||!HRACertificateModel.current(rec)||(kind==='person'&&rec.status!=='active'))throw new Error('Item is not in the selected month: '+item.name);
  const targetDate=due||(kind==='certificate'?certificateNextDate(rec):rec[type+'Expiry'])||todayISO();
  const doc={schema:'certificate-request-v1',recordId:rec.id,documentType:type,effectiveMonth:certificateViewMonth(),name:kind==='certificate'?rec.name:[rec.nickname,rec.nameEn].filter(Boolean).join(' / ')+' · '+typeLabel(type),category:rec.category||rec.department||'',employeeId:rec.employeeId||'',passport:kind==='person'?rec.passport||'':'',startDate:kind==='certificate'?rec.startDate||'':rec[type+'ReceivedDate']||'',expiryDate:kind==='certificate'?rec.expiryDate||'':rec[type+'Expiry']||'',renewalDate:kind==='certificate'?rec.renewalDate||'':'',targetDate,costText:kind==='certificate'?(rec.costText||String(rec.cost??'')):String(rec[type+'Expense']??''),costIsRate:!!rec.costIsRate,amount:rec.costIsRate?null:kind==='certificate'?rec.cost??null:rec[type+'Expense']??null,remark:rec.remark||'',sourceFile:rec.sourceFile||'',sourceSheet:rec.sourceSheet||'',sourceRow:rec.sourceRow||'',evidence:JSON.parse(JSON.stringify(CertificateEvidence.evidence(rec).filter(a=>kind==='certificate'||a.documentType===type)))};
  if(kind==='certificate'&&cvFeeNumber(rec.unitPrice)!==null&&cvFeeNumber(rec.quantity)!==null){const f=cvFeeFields(rec.costText,rec.unitPrice,rec.quantity,rec.feeUnit,rec.feePeople);Object.assign(doc,{unitPrice:f.unitPrice,quantity:f.quantity,feeUnit:f.feeUnit,feePeople:f.feePeople,amount:f.cost,costIsRate:false});}
  return {kind,id:rec.id,name:doc.name,documentType:type,targetDate,approvalKey:'CV|'+HRACertificateModel.hash([rec.id,type,targetDate,doc.expiryDate,doc.renewalDate].concat(doc.quantity!=null?[doc.unitPrice,doc.quantity,doc.feeUnit,doc.feePeople]:[]).concat(rec.evidenceRevisionAt||doc.evidence.length?[rec.evidenceRevisionAt||'',doc.evidence.map(a=>a.id||a.url||'')]:[])),documentRequest:doc};
}
/* 2026-10-27 核可卡逐筆算式：證書／證件費用沒有另外的公式，重算「來源表費用欄」的數字，和送核金額相符就標 verified。
   費用寫成單價（例如 $30/person）時不當總額送核（amount 0），只附來源文字、不標 verified。 */
function certificateFeeCalc(d,lang){
  if(!d)return {};
  const f=v=>'$'+(Number(v)||0).toLocaleString('en-US',{minimumFractionDigits:2,maximumFractionDigits:2}),src=String(d.costText??'').trim(),l=(z,e,k)=>lang==='both'||lang==='all3'?z+' / '+e:certificateL(lang,z,e,k);
  if(cvFeeNumber(d.unitPrice)!==null&&cvFeeNumber(d.quantity)!==null){const amt=Math.round(d.unitPrice*d.quantity*100)/100;return {calc:cvFeeDisplay(d,lang),verified:Math.abs(amt-Number(d.amount))<0.005};}
  if(d.costIsRate)return src?{calc:(l('費用為單價','Fee is a unit rate','ថ្លៃក្នុងមួយឯកតា')+'「'+src+'」'+l('，未列總額',', no total','')).slice(0,220)}:{};
  const amt=Number(d.amount)||0;if(!(amt>0))return {};
  const re=Math.round(num(src)*100)/100,ok=!!src&&Math.abs(re-amt)<=0.005;
  return {calc:(l('費用','Fee','ថ្លៃ')+' '+f(amt)+(src?' ← '+l('來源','source','ប្រភព')+'「'+src+'」= '+f(re):' ← '+l('線上填寫','entered online','បញ្ចូលអនឡាញ'))+(src?(ok?' ✔':' ≠'):'')).slice(0,220),verified:src?ok:undefined};
}
function certificatePendingRequests(){return STATE.requests.filter(r=>r.status==='pending'&&(r.period||r.createdAt?.slice(0,7)||certificateViewMonth())===certificateViewMonth());}
function certificateApprovalPayload(r,actor,lang){
  if(!r.items?.length)throw new Error(tr('selectItems'));
  if(!r.applicant?.trim())throw new Error(certificateL(LANG,'請填申請人','Applicant is required'));
  const items=r.items.map(i=>{
    if(!i.documentRequest){const old=certificateRequestItem(i,i.targetDate||r.dueDate,i.documentType);Object.assign(i,old);}
    const d=i.documentRequest;
    return {key:i.approvalKey,name:d.name,empId:d.employeeId,dept:d.category,amount:d.costIsRate?0:Number(d.amount)||0,kind:d.documentType,period:r.period||d.effectiveMonth,info:[d.quantity!=null?cvFeeDisplay(d,lang):'',d.feePeople?certificateL(lang,'人員','Personnel','បុគ្គលិក')+': '+d.feePeople.replace(/\n/g,', '):'',r.remark||''].filter(Boolean).join(' · '),quantity:d.quantity,unitPrice:d.unitPrice,documentRequest:JSON.parse(JSON.stringify(d))};
  });
  const signature=HRACertificateModel.hash(items),period=r.period||items[0].documentRequest.effectiveMonth;
  items.forEach(it=>Object.assign(it,certificateFeeCalc(it.documentRequest,lang)));/* 2026-10-27：算式在 signature 之後才加，批次編號／idempotency 不變 */
  return {action:'approvalRequest',module:'certificate_visa',tool:'certificate_visa',scope:'document_request',reportKind:'certificate_request',schemaVersion:3,batch:'CV-'+period.replace('-','')+'-'+HRACertificateModel.hash(r.id)+'-'+signature,period,lang:lang||'both',route:'direct',/* v73: 證書／簽證由 Paul 直接核可，不經群組審查 */title:r.title,items,stats:typeof certificateFeeStatsLines==='function'?certificateFeeStatsLines(lang==='en'?'en':lang==='km'?'km':'zh'):[],/* 2026-10-27 GAS v61 印在卡片 */inspector:actor||r.applicant,checker:actor||r.applicant,requestedBy:r.applicant,idempotencyKey:'certificate-request|'+r.id+'|'+signature,attachments:items.flatMap(i=>(i.documentRequest.evidence||[]).map(a=>({...a,fileName:a.originalName||a.fileName||a.name,label:i.documentRequest.name,recordKey:i.documentRequest.recordId})))};
}
async function refreshCertificateApprovals(options={}){
  if(!gasUrl()||!STATE.requests.some(r=>r.batchId||r.items?.some(i=>i.approvalKey)))return false;
  try{
    const raw=await postGas({action:'approvalLedger',module:TOOL_ID}),d=raw.data||raw,ledger=d.decisions||{};let changed=false;
    for(const r of STATE.requests.filter(r=>r.batchId||r.items?.some(i=>i.approvalKey))){
      for(const i of r.items||[]){const v=ledger[i.approvalKey],st=v&&(v.s||v.status);if(['approved','rejected'].includes(st)&&i.approvalStatus!==st){i.approvalStatus=st;i.decidedAt=v.at||'';i.decidedBy=v.by||'';if(!r.batchId&&v.b)r.batchId=v.b;changed=true;}}
      const items=r.items||[],states=items.map(i=>i.approvalStatus||'pending'),next=states.includes('pending')?'pending':states.every(s=>s==='approved')?'approved':states.every(s=>s==='rejected')?'rejected':'mixed';
      if(r.status!==next){r.status=next;r.decidedAt=items.map(i=>i.decidedAt||'').sort().pop();r.updatedAt=new Date().toISOString();changed=true;}
    }
    if(changed){await persist('approval-result');renderAll();}return true;
  }catch(e){if(!options.silent)toast('❌ '+e.message,5000);return false;}
}
var certificateSendBusy=false;
var certificateApprovalBackendUrl='';
async function ensureCertificateApprovalBackend(){
  if(certificateApprovalBackendUrl===gasUrl()&&gasUrl())return;
  const versionError=()=>new Error(certificateL(LANG,'請先將共用 GAS 更新並部署為 v56，再送出證書核可。','Update and deploy the shared GAS v56 before sending certificate approvals.'));
  let r;
  try{
    r=await postGas({action:'certificateCapabilities',module:TOOL_ID});
  }catch(e){if(/unknown action|unsupported|certificateCapabilities/i.test(String(e.message)))throw versionError();throw e;}
  const d=r.data||r;if(d.approvalSchema!=='certificate-request-v1')throw versionError();
  certificateApprovalBackendUrl=gasUrl();
}
async function submitCertificateRequest(r,actor,lang){
  const expected=new Set((r.items||[]).flatMap(i=>(i.documentRequest?.evidence||[]).map(a=>a.id||a.fileId||a.url||a.downloadUrl))).size;
  if(r.batchId){
    if(expected){await ensureCertificateEvidenceBackend();const response=await postGas({action:'certificateApprovalEvidence',batchId:r.batchId}),d=response.data||response;r.evidenceStats=d.evidence;await persist('attachment-delivery');checkCertificateEvidence(d,expected);}
    await refreshCertificateApprovals();return {reused:true,batchId:r.batchId};
  }
  if(expected)await ensureCertificateEvidenceBackend();
  await ensureCertificateApprovalBackend();
  const payload=certificateApprovalPayload(r,actor,lang);r.period=payload.period;
  // Persist the exact frozen request before the network call so retries use identical keys.
  await persist('approval-prepared');
  const response=await postGas(payload),d=response.data||response;
  if(d.alreadyDecided){await refreshCertificateApprovals();if(r.status!=='pending')return d;throw new Error(certificateL(LANG,'此項目已有核可結果，請更新核可紀錄。','These items already have decisions. Refresh the approval records.'));}
  if(!d.batchId||!(d.messageId||d.alreadyPending&&d.sentToGroup))throw new Error('Telegram approval delivery was not confirmed');
  r.batchId=d.batchId;r.messageId=d.messageId||'';r.submittedAt=new Date().toISOString();r.updatedAt=r.submittedAt;r.status='pending';
  r.evidenceStats=d.evidence||null;await persist('approval-submitted');checkCertificateEvidence(d,expected);return d;
}
async function sendCertificateRequest(id){
  if(certificateSendBusy)return;const r=STATE.requests.find(r=>r.id===id);if(!r)return;
  certificateSendBusy=true;showLoading(tr('sendApproval'));
  try{const pendingFiles=r.evidenceStats?.pending,result=await submitCertificateRequest(r,localStorage.getItem('ac_hra_cert_tg_actor')||r.applicant,'both');renderAll();toast('✅ '+(pendingFiles?certificateL(LANG,'附件已完成補發','Missing files delivered','បានផ្ញើឯកសារដែលខ្វះ'):tr(result.reused?'refreshApproval':'telegramSent')));}catch(e){toast('❌ '+e.message,6000);}finally{certificateSendBusy=false;hideLoading();}
}
function certificateChangeText(lang){
  const month=certificateViewMonth(),snap=certificateMonthView(month),out=[];
  if(snap.baseline||!snap.effectiveFrom)return out;
  out.push(certificateL(lang,'版本生效月份','Version effective month','ខែចាប់ផ្តើមប្រើ')+'：'+snap.effectiveFrom);
  if(snap.effectiveFrom!==month){out.push(certificateL(lang,'沿用前次清單','Carried forward from the previous import','បន្តប្រើបញ្ជីមុន'));return out;}
  for(const [kind,label] of [['certificates',certificateL(lang,'公司證書','Certificates','វិញ្ញាបនបត្រ')],['people',certificateL(lang,'外幹','Expats','បុគ្គលិកបរទេស')]]){
    const changes=snap.changes?.[kind];if(!changes)continue;
    for(const [key,title] of [['added',certificateL(lang,'新增','Added','បន្ថែម')],['removed',certificateL(lang,'移出當月清單','Removed from this month','ដកចេញពីបញ្ជីខែនេះ')],['updated',certificateL(lang,'更新','Updated','កែប្រែ')]]){
      const rows=changes[key]||[];out.push(label+' '+title+'：'+rows.length);
      rows.forEach(r=>out.push('• '+r.name+(r.expiryDate?' | '+certificateL(lang,'到期','Expiry','ផុតកំណត់')+' '+(r.before?.expiryDate&&r.before.expiryDate!==r.expiryDate?r.before.expiryDate+' → ':'')+r.expiryDate:'')));
    }
  }
  return out;
}
/* 2026-11-12 Paul：摘要改短版——一行總覽、到期用紅黃綠（🔴 已過期或 14 天內、🟡 45 天內、🟢 更久），只列紅黃的項目，綠的只寫數量。 */
function certDaysLeft_(e){if(typeof e.days==='number'&&isFinite(e.days))return e.days;const d=new Date(String(e.date).slice(0,10)+'T00:00:00'),t=new Date();t.setHours(0,0,0,0);return Math.round((d-t)/864e5);}
function certTone_(e){if(e.completed)return '🟢';const n=certDaysLeft_(e);return n<=14?'🔴':n<=45?'🟡':'🟢';}
function certEventLine_(e,lang){const n=certDaysLeft_(e);return certTone_(e)+' '+(String(e.date).slice(0,4)===String(new Date().getFullYear())?String(e.date).slice(5):String(e.date).slice(0,10))+' · '+e.name+' · '+certificateEventLabel(e,lang)+' · '+(n<0?certificateL(lang,'已過 '+(-n)+' 天',(-n)+'d overdue','ហួស '+(-n)+' ថ្ងៃ'):certificateL(lang,'剩 '+n+' 天',n+'d left','នៅសល់ '+n+' ថ្ងៃ'));}
function tgSummaryText(lang,mode){
  const c=certificatesForMonth().filter(HRACertificateModel.current),p=peopleForMonth().filter(p=>p.status==='active'&&!p.notInLatest),ev=certificatePeriodEvents(mode).slice().sort((a,b)=>String(a.date).localeCompare(String(b.date))),actor=document.getElementById('tgActor')?.value||'';
  const red=ev.filter(e=>certTone_(e)==='🔴'),yel=ev.filter(e=>certTone_(e)==='🟡'),grn=ev.length-red.length-yel.length,stop=c.filter(x=>x.status==='stopped').length,pend=certificatePendingRequests().length;
  const out=['📄 '+certificateL(lang,'證書／簽證摘要','Certificate / Visa Summary','សង្ខេបវិញ្ញាបនបត្រ / ទិដ្ឋាការ')+' · '+((lang==='en'||lang==='enkm'||lang==='km')&&mode==='month'?certificateViewMonth():periodLabel(mode)),'━━━━━━━━━━━━',
    '🏢 '+certificateL(lang,'公司證書','Certificates','វិញ្ញាបនបត្រ')+' '+c.length+(stop?'（'+certificateL(lang,'停止','stopped','បានបញ្ឈប់')+' '+stop+'）':'')+' · 🌏 '+certificateL(lang,'有效外幹','Active expats','បុគ្គលិកបរទេស')+' '+p.length,
    '🚦 '+certificateL(lang,'期間到期／續期','Expiry / renewal in period','ផុតកំណត់ / បន្ត')+' '+ev.length+'：🔴 '+red.length+' · 🟡 '+yel.length+' · 🟢 '+grn,
    '   '+certificateL(lang,'🔴 已過期或 14 天內 · 🟡 45 天內 · 🟢 還久','🔴 overdue or ≤14d · 🟡 ≤45d · 🟢 later','🔴 ≤14 ថ្ងៃ · 🟡 ≤45 ថ្ងៃ · 🟢 យូរ'),
    (pend?'⏳ ':'✅ ')+certificateL(lang,'待核可申請','Pending approval requests','សំណើរង់ចាំអនុម័ត')+' '+pend];
  red.slice(0,12).forEach(e=>out.push(certEventLine_(e,lang)));if(red.length>12)out.push('🔴 … +'+(red.length-12));
  yel.slice(0,12).forEach(e=>out.push(certEventLine_(e,lang)));if(yel.length>12)out.push('🟡 … +'+(yel.length-12));
  if(!red.length&&!yel.length)out.push('🟢 '+certificateL(lang,'期間內沒有急件','Nothing urgent in this period','គ្មានអ្វីបន្ទាន់'));
  const ch=certificateChangeText(lang).filter(x=>!/[：:]\s*0$/.test(x));if(ch.length)out.push('',...ch);
  if(actor)out.push('👤 '+actor);
  return out.join('\n');
}
function tgReminderText(lang){
  const rows=allEvents().filter(e=>!e.completed&&e.days<=Number(STATE.settings.reminderDays||45)).sort((a,b)=>String(a.date).localeCompare(String(b.date))),red=rows.filter(e=>certTone_(e)==='🔴').length;
  return ['🔔 '+certificateL(lang,'證書／證件提醒','Document reminders','រំលឹកឯកសារ')+' · '+certificateViewMonth(),'━━━━━━━━━━━━','🚦 '+rows.length+'：🔴 '+red+' · 🟡 '+(rows.length-red),...rows.map(e=>certEventLine_(e,lang))].join('\n');
}
function tgApprovalText(lang){
  const requests=CertificateEvidence.requests(),out=['✅ '+certificateL(lang,'證書／證件核可申請','Certificate / Document Approval','សំណើអនុម័តឯកសារ'),certificateL(lang,'資料月份','Source month','ខែទិន្នន័យ')+'：'+certificateViewMonth()];
  requests.forEach(r=>{out.push(r.number+' | '+r.title,certificateL(lang,'申請人','Applicant','អ្នកស្នើសុំ')+'：'+r.applicant);(r.items||[]).forEach(i=>{const d=i.documentRequest||{};out.push('• '+i.name,certificateL(lang,'到期日','Expiry','ផុតកំណត់')+'：'+(d.expiryDate||'—')+' | '+certificateL(lang,'續期日','Renewal','បន្តសុពលភាព')+'：'+(d.renewalDate||'—'),certificateL(lang,'費用／單位','Fee / basis','ថ្លៃ / ឯកតា')+'：'+(d.quantity!=null?cvFeeDisplay(d,lang):(d.costText||'—')));});});
  if(!requests.length){
    const q=typeof buildQuickRequest==='function'?buildQuickRequest(val('tgActor'),true):null;
    if(q){out.push(certificateL(lang,'（送出時自動建立申請單）','(request is created automatically on send)','(បង្កើតសំណើដោយស្វ័យប្រវត្តិ)'),q.title,certificateL(lang,'申請人','Applicant','អ្នកស្នើសុំ')+'：'+(q.applicant||'—')+(q.dueDate?' | '+certificateL(lang,'預計辦理','Target','កាលបរិច្ឆេទ')+'：'+q.dueDate:''),certificateL(lang,'原因','Reason','ហេតុផល')+'：'+(q.remark||'⚠️ '+certificateL(lang,'請填寫','required','ត្រូវការ')));
      q.items.forEach(i=>{const d=i.documentRequest||{};out.push('• '+i.name,certificateL(lang,'到期日','Expiry','ផុតកំណត់')+'：'+(d.expiryDate||'—')+' | '+certificateL(lang,'續期日','Renewal','បន្តសុពលភាព')+'：'+(d.renewalDate||'—'),certificateL(lang,'費用／單位','Fee / basis','ថ្លៃ / ឯកតា')+'：'+(d.quantity!=null?cvFeeDisplay(d,lang):(d.costText||'—')));});}
    else out.push(certificateL(lang,'請先在表格勾選公司證書或外幹，再按「送出」。','Tick certificates or expats in the table, then Send.','សូមជ្រើសធាតុក្នុងតារាង រួចផ្ញើ។'));
  }
  return out.join('\n');
}
function certificateTextChunks(text,max=3000){
  const out=[];let part='';for(const line of String(text).split('\n')){for(const char of line+'\n'){if(esc(part+char).length>max){out.push(part);part='';}part+=char;}}if(part)out.push(part);return out;
}
async function sendCertificateTelegram(){
  if(certificateSendBusy)return;const actor=val('tgActor');if(!actor){toast(certificateL(LANG,'請填寫發送人／檢查人','Enter the sender / inspector'));return;}
  certificateSendBusy=true;document.getElementById('tgDeliveryStatus').textContent=certificateL(LANG,'正在發送…','Sending…','កំពុងផ្ញើ…');showLoading(tr('manualSend'));
  try{
    const type=val('tgType'),lang=val('tgLang'),mode=val('tgPeriod');
    if(type!=='approval')CertificateEvidence.assertSelection();
    if(type==='approval'){
      let requests=CertificateEvidence.requests();
      if(!requests.length&&typeof buildQuickRequest==='function'){
        /* v73: 沒有既有申請單 → 直接以勾選項目建一張並送出 */
        const q=buildQuickRequest(actor,false);
        if(!q)throw new Error(certificateL(LANG,'請先在表格勾選要申請的證書／外幹','Tick the certificates / expats to request first','សូមជ្រើសធាតុជាមុន'));
        if(!q.remark)throw new Error(certificateL(LANG,'請填申請原因（到期續期／提前／延後補辦／新辦）','Enter the reason (renewal / early / late / new)','សូមបំពេញហេតុផល'));
        q.submittedAt=new Date().toISOString();STATE.requests.push(q);await persist('approval-request');requests=[q];
      }
      if(!requests.length)throw new Error(certificateL(LANG,'請先建立待核可申請','Create a pending request first'));
      for(const r of requests)await submitCertificateRequest(r,actor,lang);
    }else{
      const message=buildTgText(),chunks=certificateTextChunks(message),files=certificateTgAttachments(type,mode),key='ac_hra_cert_send_'+HRACertificateModel.hash([todayISO(),type,mode,certificateViewMonth(),lang,actor,message,files]);
      if(files.length)await ensureCertificateEvidenceBackend();
      let done=Number(localStorage.getItem(key)||0);
      for(let i=done;i<chunks.length;i++){
        const attachments=i===chunks.length-1?files:[];
        const r=await postGas({action:attachments.length?'certificateDispatch':'telegram',idempotencyKey:key+'|'+i,lang,tool:TOOL_ID,module:TOOL_ID,text:esc(chunks[i])+(chunks.length>1?'\n'+(i+1)+'/'+chunks.length:''),period:certificateViewMonth(),periodType:mode,messageType:type,attachments,applicant:actor,inspector:actor,checker:actor}),d=r.data||r;
        if(d.ok===false||!(d.messageId||d.message_id||d.sent===true||d.result?.message_id))throw new Error('Telegram delivery was not confirmed');
        checkCertificateEvidence(d,attachments.length);localStorage.setItem(key,String(i+1));if(i<chunks.length-1)await new Promise(resolve=>setTimeout(resolve,1500));
      }
    }
    toast('✅ '+tr('telegramSent'));closeModal('telegramModal');renderAll();
  }catch(e){document.getElementById('tgDeliveryStatus').textContent='❌ '+e.message;toast('❌ '+e.message,6000);}finally{certificateSendBusy=false;hideLoading();}
}

var certificateEvidenceBackendUrl='';
async function ensureCertificateEvidenceBackend(){
  if(certificateEvidenceBackendUrl===gasUrl()&&gasUrl())return;
  const response=await postGas({action:'certificateCapabilities',module:TOOL_ID}),d=response.data||response;
  if(Number(d.evidenceSchema)<56||!d.evidenceSchema)throw new Error(certificateL(LANG,'請將原 GAS 更新並重新部署為 v56，才能確認照片／PDF 送達。','Update and redeploy the existing GAS to v56 for photo / PDF delivery receipts.','សូមដំឡើង GAS v56 ដើម្បីផ្ញើរូបភាព / PDF។'));
  certificateEvidenceBackendUrl=gasUrl();
}
function checkCertificateEvidence(result,expected){
  if(!expected)return;
  const s=result.evidence;
  if(!s||s.requested!==expected||s.sent!==expected||s.failed||s.pending||s.complete===false){
    const details=(s?.missing||[]).map(x=>x.name+(x.error?' · '+x.error:'')).join('; ');
    throw new Error(certificateL(LANG,'文字已發出；附件 '+(s?.sent||0)+'/'+expected+'，請重試未完成的附件。','Text sent; files '+(s?.sent||0)+'/'+expected+'. Retry the missing files.','បានផ្ញើអត្ថបទ; ឯកសារ '+(s?.sent||0)+'/'+expected+'។ សូមព្យាយាមម្ដងទៀត។')+(details?' '+details:''));
  }
}
