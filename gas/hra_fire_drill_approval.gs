/* Scoped extensions for the existing HRA Portal approval workflow. */
function hraFireDrillPlan_(body, module) {
  if (module !== 'safety' || body.scope !== 'fire_drill_plan') return null;
  let text = String(body.firePlanText || '').trim();
  const legacyPlan = (Array.isArray(body.attachments) ? body.attachments : []).find(a =>
    /\.txt$/i.test(a?.name || '') && /^data:text\/plain[^,]*;base64,/i.test(a.src || ''));
  if (!text && legacyPlan?.src?.length <= 150000) {
    const blob = dataUrlToBlob(legacyPlan.src,legacyPlan.name);
    if (blob) text = blob.getDataAsString('UTF-8').trim();
  }
  if (!text || text.length > 24000) throw Error('消防計畫正文遺失或超過 24,000 字元 / Missing or oversized fire drill plan');
  const items = Array.isArray(body.items) ? body.items : [];
  if (items.length !== 1 || items[0].kind !== 'fire_drill_plan') throw Error('Expected one fire drill plan');
  return text;
}

function hraFireDrillAttachments_(body, text) {
  if (!text) return [];
  const legacyWord = (Array.isArray(body.attachments) ? body.attachments : []).find(a =>
    /\.docx?$/i.test(a?.name || '') && /^data:[^,]*;base64,/i.test(a.src || ''));
  const source = body.firePlanSource || (legacyWord ? {name:legacyWord.name,base64:legacyWord.src.split(',')[1]} : null);
  if (!source) return [];
  const name = String(source.name || '').replace(/[\\/:*?"<>|\u0000-\u001f]/g, '_').slice(0,100);
  const mime = /\.docx$/i.test(name) ? 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
    : /\.doc$/i.test(name) ? 'application/msword' : '';
  const base64 = String(source.base64 || '');
  if (!mime || !base64 || base64.length > 4 * Math.ceil((5 * 1024 * 1024) / 3) ||
      !/^[A-Za-z0-9+/]+=*$/.test(base64)) throw Error('Word attachment must be .doc or .docx and at most 5 MB');
  const key = String(body.batch || '');
  if (!/^FP-[a-f0-9]{24}$/.test(key)) throw Error('Invalid fire drill batch key');
  const folder = DriveApp.getFolderById(cfg('HRA_FOLDER_ID'));
  const bytes = Utilities.base64Decode(base64);
  const digest = Utilities.base64EncodeWebSafe(Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256,bytes)).slice(0,20);
  const storageName = key + '-' + digest + '-' + name;
  const existing = folder.getFilesByName(storageName);
  const file = existing.hasNext() ? existing.next() : folder.createFile(Utilities.newBlob(bytes,mime,storageName));
  return [{id:file.getId(),name,fileName:name,mimeType:mime,label:'消防演習原始 Word / Original drill Word'}];
}

function hraFireDrillPages_(batch) {
  const state = batch.status === 'closed'
    ? stageLine(batch,'zh') + '\n' + stageLine(batch,'en')
    : batch.stage === 'review' ? '① 待 Phary 審閱 / Awaiting Phary’s review'
    : '② 待 Paul 核可 / Awaiting Paul’s approval';
  const pages = HRANotices.chunks([batch.firePlanText]);
  return pages.flatMap((page,index) => {
    const body = page.split('\n').map((line,i) => {
      const escaped = HRANotices.html(line);
      return (i === 0 && index === 0) || /^(?:━━|\d+\. )/.test(line) ? '<b>' + escaped + '</b>' : escaped;
    }).join('\n');
    return approvalHtmlPages57_(state + '\n\n' + body).map(text => ({text,base:0}));
  });
}

// Keep the existing HRA reviewer role when no prior Phary review is recorded.
function hraFireDrillCanReview_(batch, uid) {
  if (!batch || batch.scope !== 'fire_drill_plan') return true;
  if (isApprover(uid)) return false;
  const reviewer = cfg('HRA_FIRE_DRILL_REVIEWER_ID');
  return !reviewer || String(uid) === String(reviewer);
}

function verifyHRAFireDrillApprovalPreview() {
  const text = '消防演習 / Fire Drill\n1. 測試作業 / Sample task\n   負責人 / Assigned　Example & Team\n';
  const draft = {module:'safety',scope:'fire_drill_plan',firePlanText:text,stage:'review',status:'open',items:[{kind:'fire_drill_plan'}]};
  const html = renderBatchText(draft);
  const check = {task:html.includes('<b>1. 測試作業'),assignee:html.includes('Example &amp; Team'),reviewer:html.includes('Phary'),
    approver:hraFireDrillPages_({...draft,stage:'approve'})[0].text.includes('Paul')};
  if (Object.values(check).some(value => !value)) throw Error(JSON.stringify(check));
  console.log(JSON.stringify(check));
  return check;
}

// Use the stable Telegram ID from the same HRA group's previous review receipts.
function configureHRAFireReviewerFromHistory() {
  const ids = new Set();
  for (const key of batchIndex().slice(-24).reverse()) {
    const b = loadBatch(key);
    if (!b || b.route !== 'review') continue;
    for (const row of b.audit || []) {
      const uid = String(row.by || '');
      if (row.act === 'review' && /(?:^|[^a-z])phary(?:[^a-z]|$)/i.test(String(row.name || '')) &&
          /^\d{5,18}$/.test(uid) && !isApprover(uid)) ids.add(uid);
    }
  }
  if (ids.size === 1 && !cfg('HRA_FIRE_DRILL_REVIEWER_ID')) P().setProperty('HRA_FIRE_DRILL_REVIEWER_ID',[...ids][0]);
  const result = {reviewerSet:!!cfg('HRA_FIRE_DRILL_REVIEWER_ID'),uniqueHistoricalReviewer:ids.size===1};
  console.log(JSON.stringify(result));
  return result;
}
