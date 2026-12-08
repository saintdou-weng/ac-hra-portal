/* Add alongside shared/hra-notices.js in AC_HRA_CloudSync. See gas/README_deploy.md. */
const HRA_NOTICE_TZ = 'Asia/Phnom_Penh';
const HRA_NOTICE_PREFIX = 'hra_notice_v1_';

function hraNoticeRead_(key) {
  const raw = P().getProperty(HRA_NOTICE_PREFIX + key);
  return raw ? JSON.parse(raw) : null;
}
function hraNoticeWrite_(key, value) {
  P().setProperty(HRA_NOTICE_PREFIX + key, JSON.stringify(value));
}
function hraNoticeWithLock_(fn) {
  const lock = LockService.getScriptLock();
  lock.waitLock(10000);
  try { return fn(); }
  finally { lock.releaseLock(); }
}
function hraNoticeNow_() {
  return Utilities.formatDate(new Date(), HRA_NOTICE_TZ, 'yyyy-MM-dd');
}
function hraNoticeJson_(url, query) {
  const suffix = Object.keys(query).map(k => encodeURIComponent(k) + '=' + encodeURIComponent(query[k])).join('&');
  const result = UrlFetchApp.fetch(url + '?' + suffix, {muteHttpExceptions:true});
  if (result.getResponseCode() !== 200) throw Error('Workforce data source unavailable');
  const data = JSON.parse(result.getContentText());
  if (data.ok === false) throw Error('Workforce data source rejected the query');
  return data.data || data;
}
function hraNoticeArray_(value) {
  return Array.isArray(value) ? value : JSON.parse(value || '[]');
}

// PSJHR source is a dated BEST HR roster snapshot. Never substitute the live roster for a historical month.
function hraNoticePSJHR_(month) {
  const url = P().getProperty('HRA_NOTICE_PSJHR_URL');
  const k = P().getProperty('HRA_NOTICE_PSJHR_KEY');
  if (!url || !k) return null;
  const manifest = hraNoticeJson_(url, {action:'hr_manifest', k});
  const selected = (manifest.files || []).filter(r => r.rep === 'emp' && String(r.asof || '').slice(0, 7) === month)
    .sort((a,b) => String(b.asof).localeCompare(String(a.asof)) || String(b.at || '').localeCompare(String(a.at || '')))[0];
  if (!selected) return null;
  const cols = hraNoticeArray_(selected.cols);
  if (!cols.includes('emp_no')) throw Error('PSJHR roster is missing employee IDs');
  const rows = [];
  let offset = 0;
  do {
    const part = hraNoticeJson_(url, {action:'hr_get', key:selected.key, k, offset, limit:2500});
    if (!Array.isArray(part.rows) || (!part.rows.length && offset < Number(part.total))) throw Error('Incomplete PSJHR roster');
    part.rows.forEach(row => rows.push(Object.fromEntries(cols.map((c,i) => [c,row[i]]))));
    offset += part.rows.length;
    if (offset >= Number(part.total || 0)) break;
  } while (offset > 0);
  const counts = HRANotices.workforce(rows);
  return counts.total ? {counts,source:'PSJHR · ' + selected.asof} : null;
}

// Optionally prefer the existing HR Pay upload. Select the snapshot key before gathering its department shards.
function hraNoticeHRPay_(month) {
  const url = P().getProperty('HRA_NOTICE_HRPAY_URL');
  if (!url) return null;
  const tool = 'hrpay_employee';
  const manifest = hraNoticeJson_(url, {action:'smartManifest',tool});
  const prefix = 'm:' + month + ':';
  const keys = Object.keys(manifest.hashes || {}).filter(k => k.startsWith(prefix));
  if (!keys.includes(prefix + 'meta')) return null;
  const meta = hraNoticeJson_(url, {action:'smartBucket',tool,bucket:prefix + 'meta'});
  const newest = (meta.records || []).filter(x => x.kind === 'meta' && String(x.key || '').startsWith(month) && !/^psjhr(?:-|$)/i.test(String(x.data?.format || '')))
    .map(x => String(x.key)).sort().pop();
  if (!newest) return null;
  const shards = keys.filter(k => /^e\d+$/.test(k.slice(prefix.length)));
  const rows = shards.flatMap(bucket => {
    const page = hraNoticeJson_(url, {action:'smartBucket',tool,bucket});
    if (!Array.isArray(page.records) || page.hasMore || Number(page.totalRecords || 0) > page.records.length) {
      throw Error('Incomplete HRA Pay roster');
    }
    return page.records.filter(x => x.kind === 'row' && x.key === newest && x.row).map(x => x.row);
  });
  const counts = HRANotices.workforce(rows);
  return counts.total ? {counts,source:'HRA Pay · ' + newest} : null;
}

function hraNoticeCheckedCounts_(counts) {
  const block = counts || {}, columns = ['total','female','male','unknown'];
  if (columns.some(k => !Number.isInteger(block[k]) || block[k] < 0 || block[k] > 100000) ||
    !block.total || block.total !== block.female + block.male + block.unknown) throw Error('Invalid headcount');
  const departments = Object.entries(block.departments || {});
  if (departments.length > 80 || departments.some(([k,n]) => !k || k.length > 64 || !Number.isInteger(n) || n < 1) ||
    departments.reduce((sum,[,n]) => sum + n, 0) !== block.total) throw Error('Invalid department totals');
  return Object.assign(Object.fromEntries(columns.map(k => [k,block[k]])), {departments:Object.fromEntries(departments)});
}

// Calls to this handler must go through the same authorization as the existing Telegram action.
function hraNoticeEmployeeAction_(body) {
  const month = String(body.period || '');
  if (!HRANotices.period.test(month) || month >= hraNoticeNow_().slice(0,7)) throw Error('Choose a closed reporting month');
  const access = P().getProperty('HRA_NOTICE_OPERATOR_KEY');
  if (!access || String(body.access || '') !== access) {
    if (body.command === 'status') return {enabled:!!P().getProperty('HRA_NOTICE_ENABLED_FROM'), locked:true, receipt:null};
    throw Error('請輸入 HRA 通知管理碼 / Enter the HRA notice access code.');
  }
  return hraNoticeWithLock_(() => {
    const key = 'employee_' + month;
    let stored = hraNoticeRead_('upload_' + month);
    let receipt = hraNoticeRead_(key);
    if (body.command === 'upload') {
      if (receipt?.sentAt || receipt?.parts) throw Error('This month has already been sent or is being delivered');
      stored = {counts:hraNoticeCheckedCounts_(body.counts), source:'人事上傳 / HR upload', at:nowIso()};
      hraNoticeWrite_('upload_' + month, stored);
    } else if (body.command === 'markSent') {
      if (receipt?.parts && !receipt.sentAt) throw Error('Delivery is in progress');
      if (!/^\d{1,18}$/.test(String(body.messageId || ''))) throw Error('Enter the confirmed Telegram message ID');
      if (!receipt?.sentAt) {
        receipt = {sentAt:nowIso(), messageId:String(body.messageId), source:'人事已發 / Sent by HR'};
        hraNoticeWrite_(key, receipt);
      }
    } else if (body.command === 'send') {
      if (!receipt?.sentAt) receipt = hraNoticeEmployeeSend_(month, stored) || receipt;
    } else if (body.command !== 'status') throw Error('Unknown notice action');
    return {stored,receipt,enabled:!!P().getProperty('HRA_NOTICE_ENABLED_FROM')};
  });
}
function hraNoticeDeliver_(key, blocks, source) {
  let state = hraNoticeRead_(key);
  if (state?.sentAt) return state;
  let chunks = HRANotices.chunks(blocks);
  if (state?.parts) {
    const old = [];
    for (let i=0;i<state.parts;i++) old.push(hraNoticeRead_(key + '_part_' + i));
    if (old.some(x => typeof x !== 'string')) throw Error('Incomplete retry state');
    chunks = old;
  } else {
    if (!chunks.length) return null;
    chunks.forEach((part,i) => hraNoticeWrite_(key + '_part_' + i, part));
    state = {parts:chunks.length, next:0, source};
    hraNoticeWrite_(key, state);
  }
  while (state.next < state.parts) {
    const suffix = state.parts > 1 ? '\n\n' + (state.next + 1) + '/' + state.parts : '';
    const sent = tgSend(HRA_CFG.CHAT_ID, HRANotices.html(chunks[state.next]) + suffix);
    if (!sent?.message_id) throw Error('Telegram delivery unconfirmed');
    state.next++;
    state.messageId = String(sent.message_id);
    if (state.next === state.parts) state.sentAt = nowIso();
    hraNoticeWrite_(key, state);
  }
  for (let i=0;i<state.parts;i++) P().deleteProperty(HRA_NOTICE_PREFIX + key + '_part_' + i);
  return state;
}
function hraNoticeHRPayReceipt_(month) {
  const url = P().getProperty('HRA_NOTICE_HRPAY_URL');
  if (!url) return null;
  const response = hraNoticeJson_(url, {action:'employeeNoticeReceipt',period:month});
  if (response.period !== month || typeof response.sent !== 'boolean') throw Error('HRA Pay receipt could not be verified');
  return response.sent ? {sentAt:response.sentAt||nowIso(),messageId:response.messageId||'',source:'HRA Pay · 人事已發 / Sent by HR'} : null;
}
function hraNoticeEmployeeSend_(month, stored) {
  const key = 'employee_' + month;
  const previous = hraNoticeRead_(key);
  if (previous?.sentAt) return previous;
  if (previous?.parts) return hraNoticeDeliver_(key, []);
  const receipt = hraNoticeHRPayReceipt_(month);
  if (receipt) {
    hraNoticeWrite_(key,receipt);
    return receipt;
  }
  const entry = stored || hraNoticeHRPay_(month) || hraNoticePSJHR_(month);
  return entry ? hraNoticeDeliver_(key, HRANotices.employee(month, entry.counts, entry.source), entry.source) : null;
}

function hraNoticeToolRows_(tool) {
  // pullPayload is the existing legacy view of the smart-sync records.
  const header = pullPayload(tool) || {};
  const meta = header.meta || {};
  if (!header.chunked && Array.isArray(header.records)) return header.records;
  const n = Number(meta.totalChunks) || (meta.smartBuckets || header.smartBuckets || []).length || Number(header.chunks) || 0;
  const rows = [];
  if (n > 250) throw Error('Too many cloud buckets: ' + tool);
  for (let i=0;i<n;i++) {
    const chunk = pullPayload(tool,i);
    if (!chunk || !Array.isArray(chunk.records)) {
      if (n === 1 && Array.isArray(header.records)) return header.records;
      throw Error('Cloud data unavailable: ' + tool);
    }
    rows.push(...chunk.records);
  }
  return rows;
}
function hraNoticeCalendar_(today, nextMonth, tomorrow) {
  const rows = hraNoticeToolRows_('calendar');
  const snapshots = rows.filter(r => r.db && typeof r.db === 'object')
    .sort((a,b) => String(b.updatedAt || '').localeCompare(String(a.updatedAt || '')));
  const records = snapshots.length ? Object.values(snapshots[0].db).flat() : rows;
  // A legacy monthly calendar schedule should be retired before this job is installed.
  const results = {};
  if (tomorrow.endsWith('-01')) results.agenda = hraNoticeDeliver_('agenda_' + nextMonth, HRANotices.calendar(records,nextMonth));
  const reminderTypes = new Set(['substitute','makeup','workday','halfpay','vrt','stopwork','drill','medical','vote','mealadvance','payday','inspect','remind']);
  const reminders = records.filter(r => reminderTypes.has(r.type));
  if (!tomorrow.endsWith('-01')) results.reminder = hraNoticeDeliver_('calendar_day_' + tomorrow,
    HRANotices.calendar(reminders,tomorrow.slice(0,7),tomorrow));
  return results;
}
function hraNoticeCertificateRows_(records, month) {
  const latest = records.filter(r => r._kind === 'monthSnapshot' && r.effectiveFrom <= month)
    .sort((a,b) => String(b.effectiveFrom).localeCompare(String(a.effectiveFrom)) ||
      String(b.at).localeCompare(String(a.at)) || Number(b.revisionSequence||0)-Number(a.revisionSequence||0))[0];
  return latest?.certificates || records.filter(r => r._kind === 'certificate');
}
function hraNoticeCerts_(today, month, nextMonth, start) {
  const records = hraNoticeToolRows_('certificate_visa');
  const rows = hraNoticeCertificateRows_(records,month);
  const future = hraNoticeCertificateRows_(records,nextMonth);
  const results = {};
  if (today.slice(8) >= '25') results.expiry = hraNoticeDeliver_('expiry_' + nextMonth, HRANotices.expiry(future,nextMonth));
  const completed = new Map();
  const latestByMonth = new Set();
  const snapshots = records.filter(r => r._kind === 'monthSnapshot' && r.effectiveFrom <= month)
    .sort((a,b) => String(b.at || '').localeCompare(String(a.at || '')) || Number(b.revisionSequence||0)-Number(a.revisionSequence||0));
  const past = snapshots.filter(r => {
    if (latestByMonth.has(r.effectiveFrom)) return false;
    latestByMonth.add(r.effectiveFrom); return true;
  }).flatMap(r => r.certificates || []);
  for (const r of rows.concat(past)) {
    const key = [r.id,r.renewalCompleted,r.completedForDate || ''].join('|');
    if (r.id && r.status === 'complete' && r.renewalCompleted >= start && r.renewalCompleted <= today &&
      !r.notInLatest && !r.supersededBy && !completed.has(key)) completed.set(key,r);
  }
  for (const [key,r] of completed) {
    const digest = Utilities.base64EncodeWebSafe(Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256,key)).slice(0,30);
    hraNoticeDeliver_('completed_' + digest,[HRANotices.certificateCompleted(r)]);
  }
  results.completions = completed.size;
  return results;
}
function hraMonthlyNoticeJob() {
  const start = P().getProperty('HRA_NOTICE_ENABLED_FROM');
  if (!start) return {enabled:false};
  const today = hraNoticeNow_(), month = today.slice(0,7), nextMonth = HRANotices.shift(month,1);
  const tomorrow = new Date(Date.parse(today + 'T00:00:00Z') + 86400000).toISOString().slice(0,10);
  const jobs = {
    calendar:() => hraNoticeCalendar_(today,nextMonth,tomorrow),
    certificates:() => hraNoticeCerts_(today,month,nextMonth,start)
  };
  if (today.slice(8) >= '10') {
    const lastMonth = HRANotices.shift(month,-1);
    jobs.employee = () => hraNoticeEmployeeSend_(lastMonth,hraNoticeRead_('upload_' + lastMonth));
  }
  const out = {};
  for (const key of Object.keys(jobs)) {
    try { out[key] = hraNoticeWithLock_(jobs[key]); }
    catch (e) { console.error('HRA monthly job failed: ' + key); out[key] = {error:e.message}; }
  }
  return out;
}
function installHRAMonthlyNoticeTrigger() {
  if (!P().getProperty('HRA_NOTICE_OPERATOR_KEY')) P().setProperty('HRA_NOTICE_OPERATOR_KEY',Utilities.getUuid());
  if (!P().getProperty('HRA_NOTICE_ENABLED_FROM')) P().setProperty('HRA_NOTICE_ENABLED_FROM',hraNoticeNow_());
  if (!ScriptApp.getProjectTriggers().some(t => t.getHandlerFunction() === 'hraMonthlyNoticeJob')) {
    ScriptApp.newTrigger('hraMonthlyNoticeJob').timeBased().everyDays(1).atHour(8).inTimezone(HRA_NOTICE_TZ).create();
  }
}

// Read-only check for deployment. Log only availability, never roster rows or credentials.
function verifyHRAMonthlyNoticeSetup() {
  const month = HRANotices.shift(hraNoticeNow_().slice(0,7),-1);
  const check = {
    installed:ScriptApp.getProjectTriggers().some(t => t.getHandlerFunction() === 'hraMonthlyNoticeJob'),
    calendar:hraNoticeToolRows_('calendar').length > 0,
    certificates:hraNoticeToolRows_('certificate_visa').length > 0,
    previousMonthPSJHR:!!hraNoticePSJHR_(month),
    previousMonthHRPay:!!hraNoticeHRPay_(month),
    previousMonthSentByHR:!!hraNoticeHRPayReceipt_(month)
  };
  console.log(JSON.stringify(check));
  return check;
}
