/* 請假單照片 → 填好請假表（12/16 B5，Claude）
   02.07：在「新增請假記錄」視窗拍或選假單照片／PDF → 共用辨識引擎讀出工號、起訖日期時間、假別、時數、事由 →
   人核對 → 填進視窗的欄位，照片同時放進「假單／佐證」，按「儲存」才寫入（原本的上傳、去重照用）。
   主管、廠協理、人事、管理部經理是簽核欄，不讀不填；工號和目前選的員工不同就不填，避免記到別人身上。 */
(function (g) {
  'use strict';
  var SCAN_SRC = '../ac-ga-exp/shared/vrt-log-scan.js?v=20261216.pf';
  var D = g.document;
  function lng() { try { return typeof lang !== 'undefined' ? lang : 'zh'; } catch (_) { return 'zh'; } }
  function L(zh, en, km) { var l = lng(); return l === 'en' ? en : l === 'km' ? (km || en) : zh; }
  function str(v) { return String(v == null ? '' : v).trim().normalize('NFKC'); }
  function idn(v) { var s = str(v).replace(/\s+/g, ''); return /^\d{1,8}$/.test(s) ? s.replace(/^0+(?=\d)/, '') : ''; }
  function $(id) { return D.getElementById(id); }
  function script() {
    if (g.VRTLogScan) return Promise.resolve(g.VRTLogScan);
    return new Promise(function (res, rej) { var s = D.createElement('script'); s.src = SCAN_SRC; s.onload = function () { g.VRTLogScan ? res(g.VRTLogScan) : rej(new Error('scan')); }; s.onerror = function () { s.remove(); rej(new Error(L('辨識元件載入失敗，請檢查網路後重試', 'Could not load the form reader. Check the internet and try again', 'មិនអាចផ្ទុកកម្មវិធីអានបានទេ'))); }; D.head.appendChild(s); });
  }
  function types() { var sel = $('lv-type'); return sel ? Array.prototype.map.call(sel.options, function (o) { return [o.value, o.textContent]; }) : []; }
  function typeOf(v) {
    var s = str(v).toLowerCase(); if (!s) return '';
    var hit = types().filter(function (t) { return t[0].toLowerCase() === s || str(t[1]).toLowerCase() === s; })[0]; if (hit) return hit[0];
    var map = [[/annual|年假|ប្រចាំឆ្នាំ/, 'annual'], [/sick|病假|ឈឺ/, 'sick'], [/matern|產假|មាតុភាព/, 'maternity'], [/special|特別|ពិសេស/, 'special'], [/personal|事假|unpaid|無薪|គ្មានប្រាក់/, 'personal']];
    for (var i = 0; i < map.length; i++) if (map[i][0].test(s) && types().some(function (t) { return t[0] === map[i][1]; })) return map[i][1];
    return '';
  }
  function current() { try { return (typeof emps !== 'undefined' && typeof selId !== 'undefined') ? (emps.find(function (e) { return e.id === selId; }) || null) : null; } catch (_) { return null; } }
  function note(msg, bad) { var el = $('lv-photo-note'); if (el) { el.textContent = msg; el.style.color = bad ? '#b45309' : '#126B91'; } }
  async function readForm(file) {
    var S = await script(), got = [];
    var opts = types();
    var options = {
      L:L, file:file, title:'📝 ' + L('請假單', 'Leave form', 'ពាក្យសុំច្បាប់') + ' — ' + L('照片辨識', 'photo read', 'អានរូបថត'),
      fields:[
        { key:'emp', label:L('工號', 'Employee ID', 'លេខបុគ្គលិក'), alias:(S.common && S.common.emp) || ['ID', '工號'], type:'text' },
        { key:'name', label:L('姓名', 'Name', 'ឈ្មោះ'), alias:(S.common && S.common.name) || ['Name', '姓名'], type:'text' },
        { key:'start', label:L('開始日期', 'Start date', 'ថ្ងៃចាប់ផ្តើម'), alias:['From', 'Start', '開始', '起'], type:'date' },
        { key:'end', label:L('結束日期', 'End date', 'ថ្ងៃបញ្ចប់'), alias:['To', 'End', '結束', '迄'], type:'date' },
        { key:'sTime', label:L('開始時間', 'Start time', 'ម៉ោងចាប់ផ្តើម'), alias:['Start time', '開始時間'], type:'time' },
        { key:'eTime', label:L('結束時間', 'End time', 'ម៉ោងបញ្ចប់'), alias:['End time', '結束時間'], type:'time' },
        opts.length ? { key:'type', label:L('假別', 'Leave type', 'ប្រភេទច្បាប់'), alias:['Leave type', 'Type', '假別'], options:opts } : { key:'type', label:L('假別', 'Leave type', 'ប្រភេទច្បាប់'), alias:['Leave type', '假別'], type:'text' },
        { key:'hours', label:L('時數', 'Hours', 'ម៉ោង'), alias:['Hours', 'Total hours', '時數', '小計'], type:'number' },
        { key:'reason', label:L('事由', 'Reason', 'មូលហេតុ'), alias:['Reason', '事由', '原因', 'មូលហេតុ'], type:'text' }
      ],
      identities:['emp'], dateOptional:false, partialSave:false, smartModule:'generic',
      smartHint:'Employee leave application form. Return one row per leave request: employee ID, name, start and end date, start and end time if written, leave type (annual, sick, maternity, special, personal / unpaid), total hours and reason. Copy the ID digits and Khmer text exactly; leave a field empty if it is not clear. Do not read signatures or the names of the supervisor, factory director, HR or admin manager.',
      hasData:function (r) { return str(r.start) !== '' || str(r.emp) !== ''; },
      blank:function () { return {}; },
      prepare:function (r) { var t = typeOf(r.type); return [Object.assign({}, r, t ? { type:t } : {})]; },
      normalize:function (r) { return { emp:idn(r.emp), name:str(r.name), start:S.date(r.start), end:S.date(r.end) || S.date(r.start), sTime:S.time(r.sTime) || '', eTime:S.time(r.eTime) || '', type:typeOf(r.type), hours:str(r.hours) === '' ? '' : Number(r.hours), reason:str(r.reason) }; },
      valid:function (r) { var n = options.normalize(r); return !!n.start && (!n.end || n.end >= n.start) && (n.hours === '' || (isFinite(n.hours) && n.hours > 0 && n.hours <= 24 * 120)); },
      invalid:L('請核對開始日期、結束日期（不能早於開始）和時數。', 'Check the start date, end date (not before start) and hours.', 'ពិនិត្យកាលបរិច្ឆេទ និងម៉ោង'),
      commit:async function (batch) { batch.forEach(function (b) { got.push(b.row); }); }
    };
    var before = D.querySelectorAll('dialog').length;
    await S.open(options, false);
    var dlg = D.querySelectorAll('dialog')[before];
    if (dlg && dlg.isConnected) await new Promise(function (r) { dlg.addEventListener('close', r, { once:true }); });
    return got.map(function (r) { return options.normalize(r); });
  }
  function setv(id, v) { var el = $(id); if (el && v !== '' && v != null) el.value = v; }
  function attach(file) {
    var inp = $('lv-evidence'); if (!inp || typeof g.DataTransfer !== 'function') return false;
    try { var dt = new g.DataTransfer(); Array.prototype.forEach.call(inp.files || [], function (f) { dt.items.add(f); }); dt.items.add(file); inp.files = dt.files; return true; } catch (_) { return false; }
  }
  /* 回傳 'filled' / 'mismatch' / 'many' / 'none'，方便測試與提示。 */
  async function fill(file) {
    var rows = await readForm(file), emp = current(), fid = emp ? idn(emp.fid) : '';
    if (!rows.length) { note(L('沒有填入任何欄位', 'Nothing was filled in', 'មិនបានបំពេញ'), true); return 'none'; }
    var mine = fid ? rows.filter(function (r) { return r.emp === fid; }) : [];
    var pick = mine.length ? mine : rows.filter(function (r) { return !r.emp; });
    if (!pick.length) { note(L('假單上的工號 ' + rows.map(function (r) { return r.emp; }).join('、') + ' 不是目前選的員工' + (fid ? '（' + fid + '）' : '') + '，沒有填入。請先選對員工。', 'The ID on the form (' + rows.map(function (r) { return r.emp; }).join(', ') + ') is not the selected employee' + (fid ? ' (' + fid + ')' : '') + '. Nothing was filled. Select the right employee first.', 'លេខបុគ្គលិកមិនត្រូវគ្នា'), true); return 'mismatch'; }
    if (pick.length > 1) { note(L('照片上有 ' + pick.length + ' 筆這位員工的假，一次只填一筆，請分開新增。', 'The photo has ' + pick.length + ' leave requests for this employee. Add them one at a time.', 'មានច្រើនជួរ'), true); return 'many'; }
    var r = pick[0];
    setv('lv-sDate', r.start); setv('lv-eDate', r.end);
    if (r.sTime) { setv('lv-sH', +r.sTime.slice(0, 2)); setv('lv-sM', +r.sTime.slice(3, 5)); }
    if (r.eTime) { setv('lv-eH', +r.eTime.slice(0, 2)); setv('lv-eM', +r.eTime.slice(3, 5)); }
    if (r.hours !== '') setv('lv-subH', r.hours);
    if (r.type) setv('lv-type', r.type);
    if (r.reason) { var rm = $('lv-remark'); if (rm && rm.value.indexOf(r.reason) < 0) rm.value = rm.value ? rm.value + ' · ' + r.reason : r.reason; }
    var att = attach(file);
    note(L('已從假單填入，請核對後按「儲存」' + (r.emp ? '' : '（假單上沒讀到工號，請確認是這位員工）') + (att ? '；照片已放進假單／佐證' : '') + (r.type ? '' : '；假別沒讀到，請自己選'), 'Filled from the form. Check, then press Save' + (r.emp ? '' : ' (no ID was read; make sure it is this employee)') + (att ? '; the photo was added as evidence' : '') + (r.type ? '' : '; choose the leave type'), 'បានបំពេញ សូមពិនិត្យ ហើយរក្សាទុក'), !r.emp || !r.type);
    return 'filled';
  }
  async function onPick(input) {
    var f = input && input.files && input.files[0]; if (input) input.value = ''; if (!f) return;
    try { note(L('讀取中…', 'Reading…', 'កំពុងអាន…')); await fill(f); } catch (e) { note(e.message || String(e), true); }
  }
  function mount() {
    var cam = $('btn-camera'); if (!cam || $('btn-lv-photo')) return;
    var b = D.createElement('button'); b.type = 'button'; b.className = 'btn-secondary'; b.id = 'btn-lv-photo';
    b.textContent = '📝 ' + L('照片填表', 'Fill from photo', 'បំពេញពីរូបថត');
    var inp = D.createElement('input'); inp.type = 'file'; inp.id = 'lv-photo-form'; inp.accept = 'image/*,.pdf,application/pdf'; inp.style.display = 'none';
    inp.addEventListener('change', function () { onPick(inp); });
    b.addEventListener('click', function () { inp.click(); });
    cam.parentNode.insertBefore(b, cam.nextSibling); cam.parentNode.appendChild(inp);
    var n = D.createElement('div'); n.id = 'lv-photo-note'; n.style.cssText = 'font-size:12px;margin-top:4px';
    var list = $('lv-evidence-list'); if (list) list.parentNode.insertBefore(n, list);
  }
  if (D.readyState === 'loading') D.addEventListener('DOMContentLoaded', mount); else mount();
  g.HRALeavePhoto = { version:'1.0', fill:fill, mount:mount, _t:{ typeOf:typeOf, idn:idn } };
})(window);
