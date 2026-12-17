/* shared/contract-finish.js — 合約到期結算（Finish Contract pay add 5%）v1.0 2026-12-17
   Paul：合約到期結算要像離職結算一樣：有列表、金額計算要對、可送摘要和核可，語言可選 中文／English／中英／英柬。
   · 讀 HR 的「Finish_Contract_DD_Mon-YYYY.xlsx」：Summary 分頁（工號、組別、備註）＋「Finish Contract pay add 5%」分頁（每人一塊）。
   · 每人照 Excel 的公式重算：最後薪資＋預告金＋年假金額（最近幾個月平均薪資÷26×年假天數）＋5% 遣散金（最近幾個月薪資合計×5%），
     跟 Excel 算出來的值比對，差超過 $0.01 就標 ⚠。
   · 12/17 起存自己的清單（localStorage＋合約雲端 _kind contract_end），不動合約紀錄、不動半年 5% 結算。
   · 核可走既有的 Telegram 核可流程（approvalRequest，項目鍵 CONTEND|工號|結算日），結果從 approvalLedger 回寫。 */
(function (g) {
  'use strict';
  if (g.CFIN) return;
  const C = () => { try { return g.cfinCtx(); } catch (e) { return { conts: [], mode: 'month', lang: 'zh' }; } };
  const N = v => { const n = parseFloat(String(v == null ? '' : v).replace(/[^0-9.\-]/g, '')); return isFinite(n) ? n : 0; };
  const r2 = n => Math.round((+n || 0) * 100) / 100;
  const p2 = n => (n < 10 ? '0' : '') + n;
  const E = s => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const $ = n => '$' + (+n || 0).toFixed(2);
  const MON = { jan: 1, feb: 2, mar: 3, apr: 4, may: 5, jun: 6, jul: 7, aug: 8, sep: 9, oct: 10, nov: 11, dec: 12 };
  function dateOf(v) {
    if (v == null || v === '') return '';
    if (v instanceof Date) { if (isNaN(v)) return ''; const s = v.getHours() * 3600 + v.getMinutes() * 60 + v.getSeconds(); const d = s >= 86280 ? new Date(v.getTime() + (86400 - s) * 1000) : v; return d.getFullYear() + '-' + p2(d.getMonth() + 1) + '-' + p2(d.getDate()); }
    if (typeof v === 'number' && v > 20 && v < 80000) { const d = new Date(Date.UTC(1899, 11, 30) + Math.round(v) * 864e5); return d.getUTCFullYear() + '-' + p2(d.getUTCMonth() + 1) + '-' + p2(d.getUTCDate()); }
    const s = String(v).trim(); let m = s.match(/(\d{4})[-\/.](\d{1,2})[-\/.](\d{1,2})/); if (m) return m[1] + '-' + p2(+m[2]) + '-' + p2(+m[3]);
    m = s.match(/(\d{1,2})[-\s\/]([A-Za-z]{3})[A-Za-z]*[-\s\/](\d{2,4})/); if (m && MON[m[2].toLowerCase()]) { let y = +m[3]; if (y < 100) y += 2000; return y + '-' + p2(MON[m[2].toLowerCase()]) + '-' + p2(+m[1]); }
    return '';
  }
  /* 語言：zh 中文、en English、zhen 中英、enkm 英柬（跟出勤、證照頁一樣） */
  const LG = { zh: '中文', en: 'English', zhen: '中英 中文 + English', enkm: '英柬 English + ខ្មែរ' };
  function TL(lg, zh, en, km) { return lg === 'en' ? en : lg === 'enkm' ? (km && km !== en ? en + ' ' + km : en) : lg === 'zhen' ? (zh === en ? zh : zh + ' ' + en) : zh; }
  function pageL(zh, en, km) { const L = C().lang || 'zh'; return L === 'en' ? en : L === 'km' ? (km || en) : zh; }

  /* ── 解析 ── */
  function isFinishWb(wb) { return !!(wb && wb.SheetNames.some(n => /finish\s*contract|terminate/i.test(n) && !/^summary$/i.test(n))); }
  function parse(wb, fileName) {
    const out = [], warn = [];
    const sn = wb.SheetNames.find(n => /finish\s*contract.*(pay|5\s*%)|terminate/i.test(n)); if (!sn) return { rows: out, warn };
    const A = XLSX.utils.sheet_to_json(wb.Sheets[sn], { header: 1, defval: '', raw: true });
    /* Summary：工號 → 組別、備註、金額 */
    const SM = {};
    const ss = wb.SheetNames.find(n => /^summ/i.test(n));
    if (ss) { const S = XLSX.utils.sheet_to_json(wb.Sheets[ss], { header: 1, defval: '', raw: true }); const hi = S.findIndex(r => r.some(c => /^id\s*no/i.test(String(c).trim())));
      if (hi >= 0) { const h = S[hi].map(c => String(c).trim().toLowerCase()); const ix = re => h.findIndex(c => re.test(c)); const ci = ix(/^id/), ri = ix(/remark/), si = ix(/section|line|group/), ai = ix(/^amount/);
        for (let i = hi + 1; i < S.length; i++) { const id = String(S[i][ci] || '').replace(/\.0+$/, '').trim(); if (!/^\d+$/.test(id) || id === '0') continue; SM[id] = { remarks: String(S[i][ri] || '').trim(), section: String(S[i][si] || '').trim(), amount: N(S[i][ai]) }; } } }
    for (let i = 0; i < A.length; i++) {
      const H = A[i]; if (!H.some(c => /^id$/i.test(String(c).trim())) || !H.some(c => /grand\s*total/i.test(String(c)))) continue;
      const col = re => H.findIndex(c => re.test(String(c).replace(/\s+/g, ' ').trim()));
      const C = { id: col(/^id$/i), kh: col(/នាម/), sex: col(/^sex$/i), basic: col(/basic/i), sen: col(/seniority/i), skill: col(/skill/i), pos: col(/position/i), lang: col(/language/i), wd: col(/working day/i), sal: col(/salary pay/i), meal: col(/meal/i), perf: col(/performance/i), tb: col(/target/i), ad: col(/annual day/i), ap: col(/annual pay/i), adv: col(/advance/i), tl: col(/take leave/i), pl: col(/personal/i), half: H.findIndex(c => c === 0.5 || String(c).trim() === '0.5'), trv: col(/travel/i), att: col(/attend/i), ns: col(/night shift/i), hol: col(/holiday/i), ot: col(/^overtime$/i), otn: col(/overtime night/i), sun: col(/sunday/i), nssf: col(/ប\s*ស\s*ស|nssf/i), tax: col(/tax/i), gt: col(/grand\s*total/i) };
      let pay = ''; for (let k = i; k >= Math.max(0, i - 4); k--) { const t = A[k].map(String).join(' '); const m = t.match(/payroll on\s*([0-9]{1,2}[-\s][A-Za-z]{3}[A-Za-z]*[-\s][0-9]{2,4})/i); if (m) { pay = dateOf(m[1]); break; } }
      const jrow = A[i + 1] || [], d0 = A[i + 2] || [], d1 = A[i + 3] || [];
      const id = String(d0[C.id] || '').replace(/\.0+$/, '').trim(); if (!/^\d+$/.test(id) || id === '0') continue;
      const join = dateOf(jrow.find(c => c instanceof Date || (typeof c === 'number' && c > 30000)) || '');
      /* 第二列（d1）有公式算好的值；第一列（d0）是天數、時數這些輸入 */
      const v = (row, k) => k >= 0 ? N(row[k]) : 0;
      const base = v(d1, C.basic) || v(d0, C.basic), wd = v(d0, C.wd), seniority = v(d1, C.sen);
      const add = base + v(d1, C.skill) + v(d1, C.pos) + v(d1, C.lang);
      const takeH = v(d0, C.tl), persH = v(d0, C.pl), halfN = C.half >= 0 ? v(d0, C.half) : 0;
      const calc = {
        salary: add / 26 * wd + seniority,
        personal: -(base / 208) * persH,
        half: -(base / 26) * (halfN / 2),
        attend: 10 / 26 * (wd - (takeH + persH) / 8),
        night: base / 26 * 0.5 * v(d0, C.ns), holiday: base / 26 * v(d0, C.hol), ot: base / 208 * 1.5 * v(d0, C.ot), otNight: base / 208 * 2 * v(d0, C.otn), sunday: base / 26 * 2 * v(d0, C.sun),
        meal: v(d1, C.meal), travel: v(d1, C.trv), perf: v(d1, C.perf), target: v(d1, C.tb), advance: v(d1, C.adv), takeLeave: v(d1, C.tl), nssf: v(d1, C.nssf), tax: -Math.abs(v(d0, C.tax) || v(d1, C.tax))
      };
      const lastCalc = r2(calc.salary + calc.takeLeave + calc.personal + calc.travel + calc.attend + calc.night + calc.holiday + calc.ot + calc.otNight + calc.sunday + calc.meal + calc.target + calc.perf - calc.advance + calc.nssf + calc.half + calc.tax);
      const lastXl = v(d1, C.gt);
      /* 下面的結算區：最後薪資、預告金、年假、5%、合計；左邊是最近幾個月薪資 */
      const Lb = {}, months = []; let avgXl = 0;
      for (let k = i + 4; k < Math.min(A.length, i + 24); k++) {
        const r = A[k]; if (r.some(c => /^id$/i.test(String(c).trim())) && r.some(c => /grand\s*total/i.test(String(c)))) break;
        const lab = r.map(String).join(' '), val = (() => { for (let q = r.length - 1; q >= 0; q--) { if (typeof r[q] === 'number' && q > 15) return r[q]; } return null; })();
        if (/last salary/i.test(lab)) Lb.last = val; else if (/prior notice/i.test(lab)) Lb.notice = val; else if (/annual leave payment/i.test(lab)) Lb.annual = val; else if (/serverance|severance/i.test(lab)) Lb.five = val; else if (/\(\s*total\s*\)/i.test(lab)) Lb.total = val;
        const dm = r[2], am = r[3]; if ((dm instanceof Date || (typeof dm === 'number' && dm > 30000)) && typeof am === 'number' && am > 0) months.push({ m: dateOf(dm).slice(0, 7), amt: am });
        if (/សរុប|total/i.test(String(r[2])) && typeof r[3] === 'number') avgXl = r[3];
      }
      const sum = months.reduce((s, x) => s + x.amt, 0), avg = months.length ? sum / months.length : 0;
      const annualDay = v(d1, C.ad) || v(d0, C.ap) || v(d0, C.ad), notice = N(Lb.notice);
      const annualPaid = avg / 26 * annualDay, five = sum * 0.05, net = lastCalc + notice + annualPaid + five;
      const chk = [];
      const cmp = (k, a, b) => { if (b != null && b !== '' && Math.abs(r2(a) - r2(b)) > 0.011) chk.push({ k, calc: r2(a), excel: r2(b) }); };
      cmp('last', lastCalc, lastXl); cmp('annual', annualPaid, Lb.annual); cmp('five', five, Lb.five); cmp('total', net, Lb.total); if (avgXl) cmp('avg', avg, avgXl);
      if (SM[id] && SM[id].amount) cmp('summary', net, SM[id].amount);
      if (!months.length) warn.push(id + '：' + pageL('找不到月薪明細，5% 與年假無法算', 'no monthly salaries found', 'គ្មានប្រាក់ខែប្រចាំខែ'));
      out.push({ kind: 'finish', factoryId: id, khmerName: String(d0[C.kh] || '').trim(), name: String(d1[C.kh] || d0[C.kh] || '').trim(), sex: String(d0[C.sex] || '').trim(), joinDate: join, settleDate: pay, payoutMonth: (pay || '').slice(0, 7),
        basic: base, workDays: wd, calc: Object.fromEntries(Object.entries(calc).map(([k, x]) => [k, r2(x)])), lastSalary: lastCalc, noticePay: r2(notice), annualDay, annualPaid: r2(annualPaid), months, monthSum: r2(sum), averageSalary: r2(avg), severance5: r2(five), netPay: r2(net),
        excel: { last: lastXl, annual: Lb.annual, five: Lb.five, total: Lb.total, avg: avgXl, summary: SM[id] ? SM[id].amount : null }, check: { ok: !chk.length, diffs: chk },
        section: SM[id] ? SM[id].section : '', remarks: SM[id] ? SM[id].remarks : '', sourceFile: fileName || '', sheet: sn });
    }
    return { rows: out, warn };
  }

  /* ── 存到合約資料 ── */
  /* ── 儲存：自己一份清單（12/17：不再塞進合約紀錄，避免合約的版本／核可流程把它蓋掉）。
     本機 localStorage ＋ 跟合約雲端一起同步（_kind:'contract_end'，CE|工號|結算日），刪除留墓碑 _deleted。 */
  const LK = 'ac_hra_cfin_rows_v1'; let ROWS = null;
  function rowsAll() { if (ROWS) return ROWS; try { ROWS = JSON.parse(localStorage.getItem(LK) || '[]'); } catch (e) { ROWS = []; } migrate(); return ROWS; }
  function keep() { try { localStorage.setItem(LK, JSON.stringify(ROWS || [])); } catch (e) {} }
  function rid(s) { return 'CE|' + s.factoryId + '|' + s.settleDate; }
  function migrate() { let n = 0; C().conts.forEach(r => (r.settlements || []).forEach(s => { if (s && s.kind === 'finish' && s.factoryId && s.settleDate) { const id = rid(s), o = ROWS.find(x => x.id === id); if (!o || String(o.updatedAt || '') < String(s.updatedAt || '')) { const t = { ...s, id, _cloudKey: id, endDate: s.settleDate, recId: r.id }; if (o) Object.assign(o, t); else ROWS.push(t); n++; } } })); if (n) keep(); }
  function putRow(t) { rowsAll(); const now = new Date().toISOString(); t = { ...t, kind: 'finish', id: rid(t), _cloudKey: rid(t), endDate: t.settleDate, _k: 'FIN|' + t.settleDate, updatedAt: now }; const i = ROWS.findIndex(x => x.id === t.id); if (i >= 0) ROWS[i] = t; else ROWS.push(t); return t; }
  function flush(why) { keep(); try { g.scheduleContractSync && g.scheduleContractSync(why || 'contract-end'); } catch (e) {} }
  function cloudRows() { return rowsAll().map(x => ({ ...x })); }
  function cloudApply(list) { rowsAll(); let ch = 0; (list || []).forEach(r => { if (!r || !r.factoryId || !r.settleDate) return; const id = rid(r), i = ROWS.findIndex(x => x.id === id), t = { ...r, id, _cloudKey: id }; delete t._kind; delete t._k; t._k = 'FIN|' + r.settleDate; if (i < 0) { ROWS.push(t); ch++; } else if (String(ROWS[i].updatedAt || '') < String(r.updatedAt || '')) { ROWS[i] = t; ch++; } }); if (ch) { keep(); try { render(); } catch (e) {} } return ch; }
  function recOf(s) { const cs = C().conts.filter(c => String(c.factoryId || '') === String(s.factoryId)); return cs.find(c => c.id === s.recId) || cs.find(c => c.endDate && s.settleDate && Math.abs(new Date(c.endDate) - new Date(s.settleDate)) < 40 * 864e5) || cs[0] || {}; }
  async function apply(rows) {
    let added = 0, updated = 0; rowsAll();
    for (const st of rows) {
      const old = ROWS.find(x => x.id === rid(st)), rec = recOf(st);
      const obj = { ...st, recId: rec.id || '', section: st.section || rec.section || '', review: old && !old._deleted && old.review || null, _deleted: false };
      if (old && old.review && old.review.s === 'approved' && r2(old.netPay) !== r2(st.netPay)) obj.review = { s: 'changed', was: old.review, wasNet: old.netPay };
      if (old && !old._deleted) { if (r2(old.netPay) !== r2(st.netPay)) updated++; } else added++;
      putRow(obj);
    }
    flush('contract-end-import'); return { added, updated };
  }
  async function importWb(wb, fileName) { if (!isFinishWb(wb)) return null; const p = parse(wb, fileName); if (p.rows.length) { const a = await apply(p.rows); render(); return Object.assign({ n: p.rows.length, bad: p.rows.filter(x => !x.check.ok).length }, a, { warn: p.warn }); } return { n: 0, warn: p.warn }; }

  /* ── 列表 ── */
  const ST = { route: (function () { try { return localStorage.getItem('ac_hra_cfin_route') || 'review'; } catch (e) { return 'review'; } })(), lang: (function () { try { return localStorage.getItem('ac_hra_cfin_lang') || 'zhen'; } catch (e) { return 'zhen'; } })(), open: {} };
  function all() { return rowsAll().filter(s => !s._deleted).map(s => ({ r: recOf(s), s })).sort((a, b) => String(b.s.settleDate).localeCompare(String(a.s.settleDate)) || String(a.s.factoryId).localeCompare(String(b.s.factoryId), undefined, { numeric: true })); }
  function inPeriod() { let mode = 'month', key = ''; try { mode = C().mode; key = g.currentDashKey('cont'); } catch (e) {} return all().filter(x => mode === 'all' || key === 'ALL' || (x.s.settleDate && g.periodKey(x.s.settleDate, mode) === key)); }
  const RV = { approved: ['✅', '已核可', 'Approved', 'បានអនុម័ត'], rejected: ['❌', '已退回', 'Rejected', 'បានបដិសេធ'], sent: ['🟡', '待核可', 'Pending', 'រង់ចាំ'], changed: ['⚠', '核可後金額有改', 'Changed after approval', 'បានផ្លាស់ប្តូរ'] };
  function rvTxt(s, lg) { const x = RV[(s.review && s.review.s) || ''] || ['⚪', '未送核', 'Not sent', 'មិនទាន់ផ្ញើ']; return x[0] + ' ' + (lg ? TL(lg, x[1], x[2], x[3]) : pageL(x[1], x[2], x[3])); }
  function render() {
    const el = document.getElementById('finishPanel'); if (!el) return;
    const rows = inPeriod(), tot = rows.reduce((a, x) => a + x.s.netPay, 0), five = rows.reduce((a, x) => a + x.s.severance5, 0), bad = rows.filter(x => !x.s.check || !x.s.check.ok).length;
    const H = (z, e, k) => E(pageL(z, e, k));
    let h = '<div class="module-head" style="display:flex;flex-wrap:wrap;gap:8px;align-items:center;justify-content:space-between"><h3 style="margin:0">💵 ' + H('合約到期結算', 'Contract-end settlement', 'ការទូទាត់ផុតកិច្ចសន្យា') + ' <small style="font-weight:400;color:#64748b">' + H('最後薪資＋預告金＋年假＋5%', 'last salary + notice + annual leave + 5%', 'ប្រាក់ខែចុងក្រោយ + ឈប់ប្រចាំឆ្នាំ + 5%') + '</small></h3>' +
      '<div class="no-print" style="display:flex;gap:6px;flex-wrap:wrap;align-items:center"><button class="btn small" onclick="document.getElementById(\'cfinFile\').click()">📥 ' + H('匯入結算 Excel', 'Import settlement Excel', 'នាំចូល Excel') + '</button><input type="file" id="cfinFile" accept=".xlsx,.xls" multiple style="display:none" onchange="CFIN.onFile(event)">' +
      '<select id="cfinLang" class="btn small" onchange="CFIN.setLang(this.value)" title="' + H('摘要／核可語言', 'Message language', 'ភាសា') + '">' + Object.keys(LG).map(k => '<option value="' + k + '"' + (ST.lang === k ? ' selected' : '') + '>' + E(LG[k]) + '</option>').join('') + '</select>' +
      '<button class="btn small" onclick="CFIN.edit()">➕ ' + H('新增', 'Add', 'បន្ថែម') + '</button>' +
      '<input id="cfinActor" class="btn small" style="width:110px" placeholder="' + H('檢查人', 'Checked by', 'អ្នកពិនិត្យ') + '" value="' + E(actor()) + '" onchange="try{localStorage.setItem(\'ac_hra_contract_actor_v73\',this.value.trim())}catch(e){}">' +
      '<select id="cfinRoute" class="btn small" onchange="CFIN.setRoute(this.value)" title="' + H('核可路徑', 'Approval route', 'ផ្លូវអនុម័ត') + '"><option value="review"' + (ST.route !== 'direct' ? ' selected' : '') + '>👥 ' + H('群組審核 → 核可', 'Review → approve', 'ពិនិត្យ → អនុម័ត') + '</option><option value="direct"' + (ST.route === 'direct' ? ' selected' : '') + '>🚀 ' + H('直送核可', 'Direct approval', 'អនុម័តផ្ទាល់') + '</option></select>' +
      '<button class="btn small ghost" id="cfinSum" onclick="CFIN.send(false)">📱 ' + H('摘要', 'Summary', 'សង្ខេប') + '</button><button class="btn small gold" id="cfinApp" onclick="CFIN.send(true)">✅ ' + H('核可', 'Approval', 'អនុម័ត') + '</button><button class="btn small success" onclick="CFIN.exportX()">⬇ Excel</button></div></div>';
    h += '<div class="kpi-strip" style="margin:8px 0">' + [[H('人數', 'People', 'ចំនួន'), rows.length, '#1e3a8a'], [H('應付合計', 'Total payable', 'សរុបត្រូវបង់'), $(tot), '#0f766e'], [H('其中 5%', 'of which 5%', '5%'), $(five), '#7c3aed'], [H('計算待確認', 'Calc. to check', 'ត្រូវពិនិត្យ'), bad, bad ? '#dc2626' : '#059669'], [H('已核可', 'Approved', 'បានអនុម័ត'), rows.filter(x => x.s.review && x.s.review.s === 'approved').length, '#059669']].map(k => '<div class="kpi"><div class="kpi-n" style="color:' + k[2] + '">' + k[1] + '</div><div class="kpi-l">' + k[0] + '</div></div>').join('') + '</div>';
    if (!rows.length) { el.innerHTML = h + '<p class="small-text">' + H('這個期間沒有合約到期結算。把 HR 的 Finish_Contract_日期.xlsx 匯入（上面「智慧匯入」或這裡的 📥 都可以）。', 'No contract-end settlements in this period. Import the HR Finish_Contract_<date>.xlsx.', 'គ្មានទិន្នន័យ') + '</p>'; return; }
    h += '<div class="table-wrap" style="overflow:auto"><table class="data-table"><thead><tr><th>#</th><th>' + H('工號', 'ID', 'លេខ') + '</th><th>' + H('姓名', 'Name', 'ឈ្មោះ') + '</th><th>' + H('組別', 'Section', 'ផ្នែក') + '</th><th>' + H('入職', 'Joined', 'ចូល') + '</th><th>' + H('結算日', 'Settle date', 'ថ្ងៃទូទាត់') + '</th><th style="text-align:right">' + H('最後薪資', 'Last salary', 'ប្រាក់ខែចុងក្រោយ') + '</th><th style="text-align:right">' + H('預告金', 'Notice pay', 'ជូនដំណឹង') + '</th><th style="text-align:right">' + H('年假', 'Annual leave', 'ឈប់ប្រចាំឆ្នាំ') + '</th><th style="text-align:right">' + H('平均月薪', 'Avg salary', 'មធ្យម') + '</th><th style="text-align:right">5%</th><th style="text-align:right">' + H('合計', 'Total', 'សរុប') + '</th><th>' + H('計算', 'Check', 'ពិនិត្យ') + '</th><th>' + H('核可', 'Approval', 'អនុម័ត') + '</th><th class="no-print"></th></tr></thead><tbody>';
    rows.forEach((x, i) => { const s = x.s, k = s.factoryId + '|' + s.settleDate, op = ST.open[k];
      h += '<tr style="cursor:pointer" onclick="CFIN.toggle(\'' + E(k) + '\')"><td>' + (i + 1) + '</td><td>' + E(s.factoryId) + '</td><td>' + E(s.name) + '<small style="display:block" class="khmer">' + E(s.khmerName) + '</small></td><td>' + E(s.section || x.r.section || '') + '</td><td>' + E(s.joinDate) + '</td><td>' + E(s.settleDate) + '</td><td style="text-align:right">' + $(s.lastSalary) + '</td><td style="text-align:right">' + $(s.noticePay) + '</td><td style="text-align:right">' + $(s.annualPaid) + '<small style="display:block">' + s.annualDay + ' ' + H('天', 'd', 'ថ្ងៃ') + '</small></td><td style="text-align:right">' + $(s.averageSalary) + '<small style="display:block">' + s.months.length + ' ' + H('個月', 'mo', 'ខែ') + '</small></td><td style="text-align:right">' + $(s.severance5) + '</td><td style="text-align:right"><b>' + $(s.netPay) + '</b></td><td>' + (s.manual ? '✏️ ' + H('線上', 'Online', 'អនឡាញ') : s.check && s.check.ok ? '✅' : '⚠ ' + H('跟 Excel 不同', 'differs from Excel', 'ខុសពី Excel')) + '</td><td>' + E(rvTxt(s)) + '</td><td class="no-print" style="white-space:nowrap"><button class="btn small ghost" title="' + H('編輯', 'Edit', 'កែ') + '" onclick="event.stopPropagation();CFIN.edit(\'' + E(k) + '\')">✏️</button> <button class="btn small ghost" title="' + H('刪除', 'Delete', 'លុប') + '" onclick="event.stopPropagation();CFIN.del(\'' + E(k) + '\')">🗑</button></td></tr>';
      if (op) { const c = s.calc || {}, li = [[H('出勤薪資', 'Salary for days worked', 'ប្រាក់ខែ'), c.salary, s.workDays + ' ' + H('天', 'days', 'ថ្ងៃ') + ' · ' + H('底薪', 'basic', 'មូលដ្ឋាន') + ' ' + $(s.basic)], [H('全勤獎', 'Attendance bonus', 'ប្រាក់រង្វាន់វត្តមាន'), c.attend], [H('餐費', 'Meal', 'អាហារ'), c.meal], [H('交通', 'Travel', 'ធ្វើដំណើរ'), c.travel], [H('加班／夜班／假日', 'OT / night / holiday', 'ថែមម៉ោង'), r2(c.ot + c.otNight + c.night + c.holiday + c.sunday)], [H('事假扣款', 'Personal leave', 'ច្បាប់ផ្ទាល់ខ្លួន'), c.personal], [H('半天缺勤扣款', 'Half-day deduction', 'កាត់កន្លះថ្ងៃ'), c.half], [H('社保 NSSF', 'NSSF', 'ប.ស.ស'), c.nssf], [H('預支', 'Advance', 'បុរេប្រទាន'), c.advance ? -c.advance : 0]].filter(z => z[1]);
        h += '<tr><td colspan="15" style="background:#f8fafc"><div style="display:flex;gap:18px;flex-wrap:wrap;font-size:12.5px"><div><b>① ' + H('最後薪資', 'Last salary', 'ប្រាក់ខែចុងក្រោយ') + ' ' + $(s.lastSalary) + '</b><br>' + li.map(z => E(z[0]) + '：' + $(z[1]) + (z[2] ? ' <small>(' + E(z[2]) + ')</small>' : '')).join('<br>') + '</div>' +
          '<div><b>② ' + H('預告金', 'Notice pay', 'ជូនដំណឹង') + ' ' + $(s.noticePay) + '</b><br><b>③ ' + H('年假', 'Annual leave', 'ឈប់ប្រចាំឆ្នាំ') + ' ' + $(s.annualPaid) + '</b><br>＝ ' + H('平均月薪', 'avg salary', 'មធ្យម') + ' ' + $(s.averageSalary) + ' ÷ 26 × ' + s.annualDay + ' ' + H('天', 'days', 'ថ្ងៃ') + '<br><b>④ 5% ' + $(s.severance5) + '</b><br>＝ ' + H('薪資合計', 'salary sum', 'សរុប') + ' ' + $(s.monthSum) + ' × 5%<br><b>' + H('合計', 'Total', 'សរុប') + ' ①＋②＋③＋④ ＝ ' + $(s.netPay) + '</b></div>' +
          '<div><b>' + H('月薪明細', 'Monthly salaries', 'ប្រាក់ខែប្រចាំខែ') + '</b><br>' + s.months.map(m => E(m.m) + '：' + $(m.amt)).join('<br>') + '</div>' +
          '<div><b>' + H('跟 Excel 比對', 'Check vs Excel', 'ពិនិត្យ') + '</b><br>' + (s.check && s.check.ok ? '✅ ' + H('全部一致', 'all match', 'ត្រូវគ្នា') : (s.check.diffs || []).map(d => '⚠ ' + E({ last: pageL('最後薪資', 'Last salary', ''), annual: pageL('年假', 'Annual', ''), five: '5%', total: pageL('合計', 'Total', ''), avg: pageL('平均', 'Average', ''), summary: 'Summary' }[d.k] || d.k) + '：' + H('重算', 'calc', 'គណនា') + ' ' + $(d.calc) + ' / Excel ' + $(d.excel)).join('<br>')) + '<br><small>' + E(s.sourceFile) + (s.remarks ? ' · ' + E(s.remarks) : '') + '</small></div></div></td></tr>'; }
    });
    h += '<tr style="font-weight:700"><td colspan="6">' + H('合計', 'Total', 'សរុប') + '</td><td style="text-align:right">' + $(rows.reduce((a, x) => a + x.s.lastSalary, 0)) + '</td><td style="text-align:right">' + $(rows.reduce((a, x) => a + x.s.noticePay, 0)) + '</td><td style="text-align:right">' + $(rows.reduce((a, x) => a + x.s.annualPaid, 0)) + '</td><td></td><td style="text-align:right">' + $(five) + '</td><td style="text-align:right">' + $(tot) + '</td><td colspan="3"></td></tr></tbody></table></div><p class="small-text">' + H('點一列看計算過程。重算＝照 HR Excel 的公式：年假＝平均月薪÷26×天數，5%＝最近幾個月薪資合計×5%。', 'Tap a row for the breakdown. Annual = avg salary ÷ 26 × days; 5% = sum of recent monthly salaries × 5%.', 'ចុចជួរដើម្បីមើលលម្អិត') + '</p>';
    el.innerHTML = h;
  }

  /* ── 摘要／核可 ── */
  /* 每筆算式＋核對（跟半年 5% 核可卡一樣：重算相符 ✔、不符 ≠）——12/17 Paul：要像餐費那樣顯示金額與是否 OK */
  function calcOf(s, lg) { const T = (z, e, k) => TL(lg, z, e, k); const re = r2((+s.lastSalary || 0) + (+s.noticePay || 0) + (+s.annualPaid || 0) + (+s.severance5 || 0)), ok = Math.abs(re - (+s.netPay || 0)) <= 0.02 && (s.manual || !s.check || s.check.ok);
    return { calc: (T('薪', 'Sal', 'ប្រាក់ខែ') + ' ' + $(s.lastSalary) + (s.noticePay ? ' + ' + T('預告', 'Notice', 'ជូនដំណឹង') + ' ' + $(s.noticePay) : '') + ' + ' + T('年假', 'AL', 'ឈប់') + ' ' + $(s.annualPaid) + ' (' + s.annualDay + T('天', 'd', 'ថ្ងៃ') + ') + 5% ' + $(s.severance5) + ' = ' + $(re) + (ok ? ' ✔' : ' ≠ ' + $(s.netPay)) + ' · ' + T('平均', 'Avg', 'មធ្យម') + ' ' + $(s.averageSalary)).slice(0, 220), verified: ok }; }
  function cum(period) { const ym = String(period || '').slice(0, 7), y = ym.slice(0, 4), A = all(); const m = A.filter(x => String(x.s.settleDate).slice(0, 7) === ym), yy = A.filter(x => String(x.s.settleDate).slice(0, 4) === y && String(x.s.settleDate).slice(0, 7) <= (ym || '9999')); const sum = a => a.reduce((n, x) => n + (+x.s.netPay || 0), 0); return { ym, y, m: { n: m.length, amt: sum(m) }, yt: { n: yy.length, amt: sum(yy) } }; }
  function statsLines(period, lg) { const T = (z, e, k) => TL(lg, z, e, k), c = cum(period); if (!/^\d{4}-\d{2}$/.test(c.ym)) return []; return ['📅 ' + T('本月累計', 'Month', 'ខែ') + ' ' + c.ym + '：' + c.m.n + ' ' + T('人', 'ppl', 'នាក់') + ' · ' + $(c.m.amt), '🗓 ' + T('今年累計', 'YTD', 'ឆ្នាំ') + ' ' + c.y + '-01～' + c.ym.slice(5) + '：' + c.yt.n + ' ' + T('人', 'ppl', 'នាក់') + ' · ' + $(c.yt.amt)]; }
  function actor() { try { return (localStorage.getItem('ac_hra_contract_actor_v73') || '').trim(); } catch (e) { return ''; } }
  function lines(rows, lg, period) {
    const T = (z, e, k) => TL(lg, z, e, k), tot = rows.reduce((a, x) => a + x.s.netPay, 0);
    const out = ['<b>💵 ' + E(T('合約到期結算', 'Contract-end Settlement', 'ការទូទាត់ផុតកិច្ចសន្យា')) + '</b>', E(T('期間', 'Period', 'រយៈពេល')) + '：' + E(period),
      E(T('人數', 'People', 'ចំនួន')) + '：<b>' + rows.length + '</b> · ' + E(T('應付合計', 'Total payable', 'សរុបត្រូវបង់')) + '：<b>' + $(tot) + '</b>',
      E(T('最後薪資', 'Last salary', 'ប្រាក់ខែចុងក្រោយ')) + ' ' + $(rows.reduce((a, x) => a + x.s.lastSalary, 0)) + ' · ' + E(T('年假', 'Annual leave', 'ឈប់ប្រចាំឆ្នាំ')) + ' ' + $(rows.reduce((a, x) => a + x.s.annualPaid, 0)) + ' · 5% ' + $(rows.reduce((a, x) => a + x.s.severance5, 0)) + (rows.some(x => x.s.noticePay) ? ' · ' + E(T('預告金', 'Notice pay', 'ជូនដំណឹង')) + ' ' + $(rows.reduce((a, x) => a + x.s.noticePay, 0)) : ''), '━━━━━━━━━━'];
    rows.slice(0, 40).forEach((x, i) => { const s = x.s; out.push('#' + (i + 1) + ' ' + E(s.factoryId) + ' · ' + E(s.name) + ' · ' + E(s.section || x.r.section || '—') + ' · ' + E(s.settleDate) + '\n   ' + E(T('薪', 'Sal', 'ប្រាក់ខែ')) + ' ' + $(s.lastSalary) + ' + ' + E(T('年假', 'AL', 'ឈប់')) + ' ' + $(s.annualPaid) + ' + 5% ' + $(s.severance5) + (s.noticePay ? ' + ' + E(T('預告', 'Notice', 'ជូនដំណឹង')) + ' ' + $(s.noticePay) : '') + ' = <b>' + $(s.netPay) + '</b> ' + (calcOf(s, lg).verified ? '✅' : '⚠') + (s.manual ? ' ✏️' : '')); });
    if (rows.length > 40) out.push('… +' + (rows.length - 40));
    const vs = rows.map(x => calcOf(x.s, lg)), bad = vs.filter(v => !v.verified).length, ed = rows.filter(x => x.s.manual).length;
    out.push('━━━━━━━━━━');
    out.push(bad ? '🔴 ' + E(T(bad + ' 筆重算不一致，請先檢查', bad + ' row(s) do not recalculate — check first', bad + ' ជួរមិនត្រូវ')) : '🟢 ' + E(T('逐筆重算：最後薪資＋預告＋年假＋5% ＝ 合計，' + (ed ? '' : '與 HR Excel 一致，') + '核對正確 Verified', 'Recalculated row by row: salary + notice + annual leave + 5% = total' + (ed ? '' : ', matches the HR Excel') + ' — Verified', 'បានផ្ទៀងផ្ទាត់')));
    if (ed) out.push('✏️ ' + E(T(ed + ' 筆是線上修改過的金額', ed + ' row(s) edited online', ed + ' កែអនឡាញ')));
    statsLines(period, lg).forEach(l => out.push(E(l)));
    if (actor()) out.push('🔎 ' + E(T('檢查人 Checked by', 'Checked by', 'អ្នកពិនិត្យ')) + '：' + E(actor()));
    return out;
  }
  function busy(id, on, txt) { const b = document.getElementById(id); if (!b) return; if (on) { b.dataset.o = b.innerHTML; b.disabled = true; b.innerHTML = '⏳ ' + txt; } else { b.disabled = false; if (b.dataset.o) b.innerHTML = b.dataset.o; } }
  async function send(review) {
    const rows = inPeriod(), lg = ST.lang, T = (z, e, k) => TL(lg, z, e, k); let period = 'ALL'; try { period = g.currentDashKey('cont'); } catch (e) {}
    if (!rows.length) { g.toast(pageL('這個期間沒有合約到期結算', 'No contract-end settlements in this period', 'គ្មានទិន្នន័យ'), 'warning'); return; }
    const bad = rows.filter(x => !x.s.check || !x.s.check.ok).length;
    if (review && bad && !confirm(pageL(bad + ' 人的重算跟 Excel 不一致，還是要送核可嗎？', bad + ' rows differ from Excel. Send anyway?', 'បន្ត?'))) return;
    if (!confirm((review ? pageL('送出合約到期結算核可？', 'Send contract-end settlement for approval?', 'ផ្ញើអនុម័ត?') : pageL('送出合約到期結算摘要？', 'Send contract-end settlement summary?', 'ផ្ញើសង្ខេប?')) + '\n' + period + ' · ' + rows.length + ' · ' + $(rows.reduce((a, x) => a + x.s.netPay, 0)) + ' · ' + LG[lg])) return;
    const bid = review ? 'cfinApp' : 'cfinSum'; busy(bid, true, review ? pageL('核可送出中…', 'Sending…', 'កំពុងផ្ញើ') : pageL('摘要送出中…', 'Sending…', 'កំពុងផ្ញើ'));
    try {
      const glang = lg === 'zh' || lg === 'zhen' ? 'zh' : 'en';
      let x;
      if (review) {
        const items = rows.map(r => { const s = r.s, key = 'CONTEND|' + s.factoryId + '|' + s.settleDate; return Object.assign({ key, itemId: key, kind: 'contract_settlement', subKind: 'contract_end', empId: s.factoryId, name: s.name, dept: r.r.dept || '', group: s.section || r.r.section || '', position: r.r.position || '', period: s.settleDate, amount: s.netPay,
          info: T('最後薪資', 'Last salary', 'ប្រាក់ខែចុងក្រោយ') + ' ' + $(s.lastSalary) + ' · ' + T('年假', 'Annual leave', 'ឈប់ប្រចាំឆ្នាំ') + ' ' + s.annualDay + ' ' + T('天', 'd', 'ថ្ងៃ') + ' ' + $(s.annualPaid) + ' · 5% ' + $(s.severance5) + (s.noticePay ? ' · ' + T('預告金', 'Notice', 'ជូនដំណឹង') + ' ' + $(s.noticePay) : '') + ' · ' + T('入職', 'Joined', 'ចូល') + ' ' + s.joinDate, note: (s.remarks || '') + (s.manual ? ' ✏️' : '') }, calcOf(s, lg)); });
        const total = r2(items.reduce((a, y) => a + y.amount, 0));
        x = await g.contractGasPost({ action: 'approvalRequest', type: 'approvalRequest', module: 'contract', scope: 'contract', subScope: 'contract_end', stats: statsLines(period, lg), inspector: actor() || 'HRA', applicant: actor() || 'HRA', checker: actor() || 'HRA', title: T('合約到期結算核可', 'Contract-end Settlement Approval', 'អនុម័តការទូទាត់ផុតកិច្ចសន្យា'), batch: 'CEND-' + String(period).replace(/[^0-9A-Za-z]/g, ''), period: String(period), route: ST.route === 'direct' ? 'direct' : 'review', lang: glang, langMode: lg, count: items.length, items,
          idempotencyKey: 'contract_end|' + period + '|' + items.map(y => y.itemId + ':' + y.amount).sort().join(','), requestedBy: actor() || 'contract_web', requestedAt: new Date().toISOString(), summary: { records: items.length, totalAmount: total }, text: g.hraSecTelegramFormat ? g.hraSecTelegramFormat(lines(rows, lg, period).join('\n')) : lines(rows, lg, period).join('\n') });
        if (x.closed) { g.toast(pageL('本批已完成核可，不重複發送', 'Batch already closed', 'បានបិទរួច'), 'warning'); syncLedger(false); return; }
        if (!x.messageId && !x.sentToGroup && !x.sent && !x.alreadyPending && !x.reused) throw new Error(pageL('Telegram 未確認送達', 'Delivery not confirmed', 'មិនទាន់បញ្ជាក់'));
        const now = new Date().toISOString();
        for (const r of rows) { if (r.s.review && r.s.review.s === 'approved') continue; putRow({ ...r.s, review: { s: 'sent', at: now, batch: x.batch || '' } }); }
        flush('contract-end-approval');
      } else {
        x = await g.contractGasPost({ action: 'telegram', type: 'notify', tool: 'contract', module: 'contract', scope: 'contract_end', period: String(period).slice(0, 7), messageType: 'summary', lang: glang, langMode: lg, stats: statsLines(period, lg), inspector: actor() || 'HRA', text: g.hraSecTelegramFormat ? g.hraSecTelegramFormat(lines(rows, lg, period).join('\n')) : lines(rows, lg, period).join('\n') });
        if (!x.messageId && !x.sentToGroup && !x.sent) throw new Error(pageL('Telegram 未確認送達', 'Delivery not confirmed', 'មិនទាន់បញ្ជាក់'));
      }
      g.toast((review ? pageL('✅ 核可已送出 ', '✅ Approval sent ', '✅ បានផ្ញើ ') : pageL('✅ 摘要已送出 ', '✅ Summary sent ', '✅ បានផ្ញើ ')) + rows.length + (x.alreadyPending || x.reused ? ' · ' + pageL('已刷新原待核訊息', 'existing pending message refreshed', '') : ''), 'success'); render();
    } catch (e) { console.error('[contract-end]', e); try { localStorage.setItem('ac_hra_cfin_lasterr', new Date().toISOString() + ' ' + e.message); } catch (_) {} g.toast(pageL('送出失敗：', 'Send failed: ', 'បរាជ័យ៖ ') + e.message, 'danger'); }
    finally { busy(bid, false); }
  }
  let ledAt = 0, ledJob = null;
  async function syncLedger(silent) {
    if (ledJob) return ledJob; if (Date.now() - ledAt < 60000 || !navigator.onLine) return; try { if (!g.contractGasUrl()) return; } catch (e) { return; }
    if (!all().some(x => x.s.review && x.s.review.s === 'sent')) return; ledAt = Date.now();
    ledJob = (async () => { try { const d = await g.contractGasPost({ action: 'approvalLedger', module: 'contract' }), led = (d && d.decisions) || {}; let ch = 0;
      for (const k of Object.keys(led)) { const m = String(k).match(/^CONTEND\|([^|]+)\|(\d{4}-\d{2}-\d{2})/); if (!m) continue; const v = led[k] || {}, s = String(v.s || '').toLowerCase(); if (!['approved', 'rejected'].includes(s)) continue;
        const it = rowsAll().find(x => !x._deleted && String(x.factoryId) === m[1] && x.settleDate === m[2]); if (!it || (it.review && it.review.s === s)) continue;
        putRow({ ...it, review: { s, at: v.at || '', by: v.by || '' } }); ch++; }
      if (ch) { flush('contract-end-ledger'); render(); if (!silent) g.toast(pageL('已更新合約到期結算核可結果 ', 'Contract-end approval results updated ', '') + ch, 'success'); }
    } catch (e) { if (!silent) g.toast(e.message, 'danger'); } finally { ledJob = null; } })(); return ledJob;
  }
  function exportX() {
    const rows = inPeriod(); if (!rows.length) return; const A = [['工號 ID', '姓名 Name', 'ឈ្មោះ', '組別 Section', '入職 Joined', '結算日 Settle date', '工作天 Days', '最後薪資 Last salary', '預告金 Notice', '年假天數 AL days', '年假 AL pay', '月數 Months', '薪資合計 Salary sum', '平均月薪 Avg', '5%', '合計 Total', 'Excel 合計', '檢查 Check', '核可 Approval', '備註 Remarks']];
    rows.forEach(x => { const s = x.s; A.push([s.factoryId, s.name, s.khmerName, s.section || x.r.section || '', s.joinDate, s.settleDate, s.workDays, s.lastSalary, s.noticePay, s.annualDay, s.annualPaid, s.months.length, s.monthSum, s.averageSalary, s.severance5, s.netPay, s.excel && s.excel.total, s.check && s.check.ok ? 'OK' : 'DIFF', rvTxt(s, 'zhen'), s.remarks || '']); });
    const wb = XLSX.utils.book_new(); XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(A), 'Contract end'); let p = ''; try { p = g.currentDashKey('cont'); } catch (e) {} XLSX.writeFile(wb, 'Contract_end_settlement_' + String(p || 'all').replace(/[^0-9A-Za-z-]/g, '') + '.xlsx');
  }
  async function onFile(ev) { const fs = [...(ev.target.files || [])]; let msg = []; for (const f of fs) { try { const wb = XLSX.read(await f.arrayBuffer(), { type: 'array', cellDates: true }); const r = await importWb(wb, f.name); if (!r) msg.push(f.name + '：' + pageL('不是合約到期結算檔', 'not a contract-end file', '')); else msg.push(f.name + '：' + r.n + pageL(' 人', ' people', ' នាក់') + (r.bad ? ' · ⚠ ' + r.bad : '') + (r.warn.length ? ' · ' + r.warn.join('；') : '')); } catch (e) { msg.push(f.name + '：❌ ' + e.message); } } ev.target.value = ''; g.toast(msg.join('\n'), 'success'); render(); }
  function preview(lg) { let period = 'ALL'; try { period = g.currentDashKey('cont'); } catch (e) {} return lines(inPeriod(), lg || ST.lang, period).join('\n').replace(/<[^>]+>/g, ''); }
  /* ── 線上新增／編輯／刪除（12/17 Paul：匯入後要能改、增減、儲存） ── */
  function findK(k) { const [id, d] = String(k || '').split('|'); const s = rowsAll().find(x => !x._deleted && String(x.factoryId) === id && x.settleDate === d); return s ? { r: recOf(s), s } : null; }
  function recalc(s) { const sum = (s.months || []).reduce((a, x) => a + (+x.amt || 0), 0), avg = s.months && s.months.length ? sum / s.months.length : 0; s.monthSum = r2(sum); s.averageSalary = r2(avg); s.annualPaid = r2(avg / 26 * (+s.annualDay || 0)); s.severance5 = r2(sum * 0.05); s.netPay = r2((+s.lastSalary || 0) + (+s.noticePay || 0) + s.annualPaid + s.severance5); return s; }

  function edit(k) {
    const x = k ? findK(k) : null, s = x ? JSON.parse(JSON.stringify(x.s)) : { kind: 'finish', factoryId: '', name: '', section: '', joinDate: '', settleDate: new Date().toISOString().slice(0, 10), lastSalary: 0, noticePay: 0, annualDay: 0, months: [], remarks: '' };
    const H = (z, e, k2) => E(pageL(z, e, k2)); document.getElementById('cfinEd') && document.getElementById('cfinEd').remove();
    const ms = (s.months || []).slice(); while (ms.length < 6) ms.push({ m: '', amt: '' });
    const f = (id, lab, v, t) => '<label style="display:flex;flex-direction:column;font-size:12px;gap:2px">' + lab + '<input id="cfe_' + id + '" type="' + (t || 'text') + '" step="0.01" value="' + E(v == null ? '' : v) + '" style="padding:6px;border:1px solid #cbd5e1;border-radius:8px;font-size:14px"></label>';
    const d = document.createElement('div'); d.id = 'cfinEd'; d.style.cssText = 'position:fixed;inset:0;z-index:99999;background:rgba(15,23,42,.45);display:flex;align-items:center;justify-content:center;padding:12px';
    d.innerHTML = '<div style="background:#fff;border-radius:14px;max-width:640px;width:100%;max-height:92vh;overflow:auto;padding:16px;color:#0f172a"><h3 style="margin:0 0 10px">' + (x ? '✏️ ' + H('編輯合約到期結算', 'Edit contract-end settlement', 'កែ') : '➕ ' + H('新增合約到期結算', 'Add contract-end settlement', 'បន្ថែម')) + '</h3>' +
      '<div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(140px,1fr));gap:8px">' + f('id', H('工號', 'ID', 'លេខ'), s.factoryId) + f('name', H('姓名', 'Name', 'ឈ្មោះ'), s.name) + f('sec', H('組別', 'Section', 'ផ្នែក'), s.section) + f('join', H('入職日', 'Joined', 'ចូល'), s.joinDate, 'date') + f('set', H('結算日（合約到期）', 'Settle date', 'ថ្ងៃទូទាត់'), s.settleDate, 'date') + f('last', H('最後薪資 $', 'Last salary $', 'ប្រាក់ខែចុងក្រោយ'), s.lastSalary, 'number') + f('notice', H('預告金 $', 'Notice pay $', 'ជូនដំណឹង'), s.noticePay, 'number') + f('ad', H('年假剩餘天數', 'Annual leave days', 'ថ្ងៃឈប់'), s.annualDay, 'number') + '</div>' +
      '<p style="margin:10px 0 4px;font-weight:700">' + H('最近 6 個月薪資（算平均和 5%）', 'Last 6 monthly salaries (for average and 5%)', 'ប្រាក់ខែ ៦ ខែ') + '</p><div style="display:grid;grid-template-columns:1fr 1fr;gap:6px">' + ms.map((m, i) => '<input class="cfe_mm" type="month" value="' + E(m.m) + '" style="padding:6px;border:1px solid #cbd5e1;border-radius:8px"><input class="cfe_ma" type="number" step="0.01" placeholder="$" value="' + E(m.amt) + '" style="padding:6px;border:1px solid #cbd5e1;border-radius:8px">').join('') + '</div>' +
      f('rem', H('備註', 'Remarks', 'កំណត់សម្គាល់'), s.remarks) + '<div id="cfe_calc" style="margin:10px 0;padding:8px;background:#f1f5f9;border-radius:8px;font-size:13px"></div>' +
      '<div style="display:flex;gap:8px;justify-content:flex-end"><button class="btn small ghost" id="cfe_no">' + H('取消', 'Cancel', 'បោះបង់') + '</button><button class="btn small success" id="cfe_ok">💾 ' + H('儲存', 'Save', 'រក្សាទុក') + '</button></div></div>';
    document.body.appendChild(d);
    const val = id => document.getElementById('cfe_' + id).value.trim();
    const read = () => { const mm = [...d.querySelectorAll('.cfe_mm')], ma = [...d.querySelectorAll('.cfe_ma')]; const months = mm.map((e, i) => ({ m: e.value, amt: N(ma[i].value) })).filter(z => z.amt > 0); return recalc(Object.assign({}, s, { factoryId: val('id').replace(/\D/g, ''), name: val('name'), section: val('sec'), joinDate: val('join'), settleDate: val('set'), payoutMonth: val('set').slice(0, 7), lastSalary: r2(N(val('last'))), noticePay: r2(N(val('notice'))), annualDay: N(val('ad')), months, remarks: val('rem') })); };
    const show = () => { const t = read(); document.getElementById('cfe_calc').innerHTML = H('平均月薪', 'Avg salary', 'មធ្យម') + ' ' + $(t.averageSalary) + ' · ' + H('年假', 'Annual leave', 'ឈប់') + ' ' + $(t.annualPaid) + ' · 5% ' + $(t.severance5) + '<br><b>' + H('合計', 'Total', 'សរុប') + ' ' + $(t.netPay) + '</b>'; };
    d.addEventListener('input', show); show();
    d.querySelector('#cfe_no').onclick = () => d.remove();
    d.querySelector('#cfe_ok').onclick = async () => {
      const t = read(); if (!t.factoryId || !/^\d{4}-\d{2}-\d{2}$/.test(t.settleDate)) { g.toast(pageL('請填工號和結算日', 'Enter ID and settle date', 'សូមបំពេញ'), 'warning'); return; }
      const now = new Date().toISOString(); t._k = 'FIN|' + t.settleDate; t.manual = true; t.editedAt = now; t.updatedAt = now; t.check = { ok: true, diffs: [], manual: true };
      if (s.review && s.review.s === 'approved' && r2(s.netPay) !== r2(t.netPay)) t.review = { s: 'changed', was: s.review, wasNet: s.netPay };
      if (x && rid(x.s) !== rid(t)) { putRow({ ...x.s, _deleted: true }); } putRow(t); flush('contract-end-edit');
      d.remove(); g.toast(pageL('已儲存 ✅', 'Saved ✅', 'បានរក្សាទុក ✅'), 'success'); render();
    };
  }
  async function del(k) {
    const x = findK(k); if (!x) return;
    if (!confirm(pageL('刪除這筆合約到期結算？\n', 'Delete this contract-end settlement?\n', 'លុប?\n') + x.s.factoryId + ' ' + x.s.name + ' · ' + x.s.settleDate + ' · ' + $(x.s.netPay))) return;
    putRow({ ...x.s, _deleted: true, deletedAt: new Date().toISOString() }); flush('contract-end-delete'); g.toast(pageL('已刪除', 'Deleted', 'បានលុប'), 'success'); render();
  }
  setTimeout(() => { try { if (g._cfinPending) { cloudApply(g._cfinPending); g._cfinPending = null; } } catch (e) {} }, 0);
  g.CFIN = { version: '1.2', cloudRows, cloudApply, edit, del, setRoute: v => { ST.route = v; try { localStorage.setItem('ac_hra_cfin_route', v); } catch (e) {} }, preview, parse, isFinishWb, importWb, render, send, syncLedger, exportX, onFile, setLang: v => { ST.lang = v; try { localStorage.setItem('ac_hra_cfin_lang', v); } catch (e) {} }, toggle: k => { ST.open[k] = !ST.open[k]; render(); }, all };
})(window);
