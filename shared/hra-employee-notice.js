/* HRA Portal upload and delivery screen. Only aggregate totals leave the browser. */
(() => {
  'use strict';
  const panel = document.getElementById('employee-notice');
  if (!panel) return;
  const get = id => panel.querySelector('#' + id);
  const period = get('en-month'), file = get('en-file'), preview = get('en-preview'), status = get('en-status');
  const now = new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Phnom_Penh',year:'numeric',month:'2-digit'})
    .formatToParts(new Date());
  const current = ['year','month'].map(name => now.find(p=>p.type===name).value).join('-');
  period.max = period.value = HRANotices.shift(current,-1);
  const access=get('en-access');
  access.value=sessionStorage.getItem('ac_hra_notice_access')||'';
  let staged = null, sheetLoader, lastResponse, request=0;

  async function api(command, data = {}) {
    const url = localStorage.getItem('vrt_att_cloud_v1_url') || localStorage.getItem('ac_hra_gas_url');
    if (!url) throw Error('請先設定雲端同步 / Configure cloud sync first.');
    const r = await fetch(url,{method:'POST',headers:{'Content-Type':'text/plain;charset=utf-8'},
      body:JSON.stringify({action:'hraEmployeeNotice',tool:'employee_notice',command,period:period.value,access:access.value.trim(),...data})});
    const raw = await r.json();
    if (!r.ok || raw.ok === false || !raw.data || !Object.hasOwn(raw.data,'receipt')) {
      throw Error(raw.error || '雲端排程尚未啟用 / Monthly notices are unavailable on the server.');
    }
    return raw.data;
  }
  async function excel() {
    if (window.XLSX) return window.XLSX;
    if (!sheetLoader) sheetLoader = new Promise((resolve,reject) => {
      const script = document.createElement('script');
      script.src = 'shared/xlsx.full.min.js?v=0.18.5';
      script.onload = () => resolve(window.XLSX);
      script.onerror = () => {sheetLoader = null;reject(Error('無法載入 Excel / Excel reader unavailable'));};
      document.head.append(script);
    });
    return sheetLoader;
  }
  async function parse(file) {
    const XLSX = await excel(), wb = XLSX.read(await file.arrayBuffer(),{type:'array'});
    const id = /^(?:id|employee ?(?:id|no\.?|number|code)|factory ?id|vrt\s*(?:card|code)|staff ?(?:id|no\.?)|工號|員工編號|員工代號|អត្តលេខ)$/i;
    const sex = /^(?:sex|gender|性別|ភេទ)$/i, dept = /^(?:dept\.?|department|部門|部門名稱|部門代號|ផ្នែក)$/i;
    const state = /^(?:status|employee status|狀態|在職狀態)$/i;
    const lists = [];
    for (const name of wb.SheetNames) {
      const rows = XLSX.utils.sheet_to_json(wb.Sheets[name],{header:1,raw:false,defval:''});
      const h = rows.slice(0,35).findIndex(r=>r.some(x=>id.test(x.trim()))&&r.some(x=>sex.test(x.trim())));
      if (h < 0) continue;
      const col = rx => rows[h].findIndex(x=>rx.test(x.trim()));
      const [i,s,d,t] = [id,sex,dept,state].map(col);
      lists.push(rows.slice(h+1).filter(r=>r[i] && /^[a-z0-9][a-z0-9_-]*$/i.test(r[i].trim()) && !id.test(r[i].trim()) && /\d/.test(r[i]))
        .map(r=>({id:r[i],sex:r[s],dept:r[d],status:r[t]})));
    }
    if (!lists.length) throw Error('找不到工號及性別欄 / Employee ID and sex columns were not found.');
    const counts = HRANotices.workforce(lists.flat());
    if (!counts.total) throw Error('無可匯入人員 / No employees to import.');
    return counts;
  }
  function render(response = lastResponse) {
    const counts = staged?.counts || response?.stored?.counts;
    const source = staged ? staged.name : response?.stored?.source;
    preview.textContent = counts ? HRANotices.employee(period.value,counts,source).join('\n') : '';
    preview.hidden = !preview.textContent;
    const unlocked=response&&!response.locked;
    get('en-upload').disabled = !unlocked || !staged || !!response?.receipt;
    get('en-send').disabled = !unlocked || !!response?.receipt?.sentAt;
    get('en-ack').disabled = !unlocked || !!response?.receipt;
    if (response?.locked) status.textContent = response.enabled ?
      '排程已啟用。輸入管理碼可上傳或登記已發 / Schedule active. Enter the access code to manage delivery.' :
      '雲端排程尚未啟用 / Monthly schedule is not active.';
    else if (response?.receipt?.sentAt) status.textContent = '已發送 / Sent'+(response.receipt.messageId?' · #' + response.receipt.messageId:'')+(response.receipt.source?' · '+response.receipt.source:'');
    else if (response?.receipt?.parts) status.textContent = '部分送達，點發送續傳 / Partially delivered, press Send to resume.';
    else if (response?.stored) status.textContent = '雲端已收 / Uploaded to cloud';
    else if (!staged) status.textContent = '本月尚無上傳或送達紀錄 / No upload or confirmed delivery.';
  }
  function report(error) {status.textContent=error.message;}
  async function change(command,data) {
    const version=++request;
    try{
      const result = await api(command,data);
      if(version!==request)return;
      lastResponse=result;
      if(!result.locked)sessionStorage.setItem('ac_hra_notice_access',access.value.trim());
      if (command === 'upload') staged = null;
      render(result);
      if (command === 'send' && !result.receipt) status.textContent='本月沒有可用的已上傳或 PSJHR 名冊 / No matching HR upload or PSJHR roster.';
      return result;
    }catch(e){if(version===request)report(e);throw e;}
  }
  const act = (id,fn) => get(id).onclick = async event => {
    const b=event.currentTarget;
    b.disabled=true;
    try{await fn();}catch(e){report(e);b.disabled=false;}
  };
  const check = () => {staged=null;lastResponse=null;file.value='';render();return change('status').catch(()=>{});};
  get('en-unlock').onclick=()=>change('status').catch(()=>{});
  period.onchange = check;
  panel.addEventListener('toggle',()=>{if(panel.open)change('status').catch(()=>{});});
  file.onchange = async () => {
    if(!file.files[0])return;
    try{
      const selected=file.files[0], month=period.value, counts=await parse(selected);
      if(period.value!==month)return;
      staged={name:selected.name,counts};
      render();
      status.textContent='請核對人數和月份，再按上傳 / Verify the month and totals, then upload.';
    }catch(e){report(e);}
  };
  act('en-upload',()=>change('upload',{counts:staged.counts}));
  act('en-send',async()=>{
    if (!window.confirm('確認發送 '+period.value+' 人員統計？ / Send this month’s workforce summary?')) {get('en-send').disabled=false;return;}
    await change('send');
  });
  act('en-ack',async()=>{
    const messageId=get('en-message').value.trim().split('/').filter(Boolean).pop()||'';
    if (!/^\d+$/.test(messageId)) throw Error('請輸入 Telegram 訊息連結或編號 / Enter the Telegram message link or ID.');
    await change('markSent',{messageId});
  });
  window.HRAEmployeeNotice = {
    async importFiles(files) {
      panel.open=true;
      if(files.length!==1)throw Error('每次匯入一份月報 / Import one monthly roster at a time.');
      const picked=files[0], month=period.value, counts=await parse(picked);
      if(month!==period.value)throw Error('月份已變更 / Reporting month changed.');
      staged={name:picked.name,counts};
      render();
      status.textContent='請核對人數和月份，再按上傳 / Verify the month and totals, then upload.';
      panel.scrollIntoView({block:'start',behavior:'smooth'});
    }
  };
})();
