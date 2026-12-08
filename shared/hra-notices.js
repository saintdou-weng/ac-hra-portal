/* Shared month-end and workforce notice formatters for HRA Portal and Apps Script. */
var HRANotices = (() => {
  const categories = {
    legal: '法定假日 / Public holiday', regular: '例假 / Regular day off',
    substitute: '調假 / Holiday swap', annual: '年假 / Annual leave', makeup: '補假 / Make-up holiday',
    workday: '補班／上班 / Workday', halfpay: '停工半薪 / Half-pay stoppage',
    vrt: '工廠假期 / Factory holiday', stopwork: '停工 / Stoppage',
    cancelled: '取消假日 / Holiday cancelled', postponed: '延後假日 / Holiday postponed',
    drill: '演習 / Drill', medical: '體檢 / Health check', vote: '投票 / Voting',
    mealadvance: '預發餐費 / Meal fee advance', payday: '發薪 / Salary payment',
    inspect: '驗廠／檢查 / Audit or inspection', remind: '行程提醒 / Reminder'
  };
  const period = /^\d{4}-(0[1-9]|1[0-2])$/;
  const date = /^\d{4}-\d{2}-\d{2}$/;
  const shift = (month, by) => {
    const [year, m] = month.split('-').map(Number);
    return new Date(Date.UTC(year, m - 1 + by, 1)).toISOString().slice(0, 7);
  };
  const title = (heading, label) => [heading, '📅 ' + label, '━━━━━━━━━━━━━━━━'];
  const html = value => String(value).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  const weekday = value => {
    const weekday = new Date(value + 'T00:00:00Z').getUTCDay();
    return Number.isInteger(weekday) ? value + '（' + '日一二三四五六'[weekday] + ' / ' +
      ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'][weekday] + '）' : value;
  };

  function calendar(rows, month, exactDay) {
    const end = shift(month, 1) + '-01';
    const start = month + '-01';
    const upcoming = (rows || []).filter(r => Object.hasOwn(categories, r.type) && date.test(r.date || '') &&
      (exactDay ? r.date === exactDay : r.date < end && (r.enddate || r.date) >= start));
    upcoming.sort((a, b) => a.date.localeCompare(b.date) || a.type.localeCompare(b.type));
    if (!upcoming.length) return [];
    return [title(exactDay ? '🔔 VRT 明日行程 / Tomorrow’s schedule' : '🗓 VRT 下月行程 / Next month’s schedule',
      exactDay ? weekday(exactDay) : month).join('\n'), ...upcoming.map(r => {
      const name = [...new Set([r.zh, r.en].filter(Boolean))].join(' / ');
      const range = weekday(r.date) + (r.enddate && r.enddate !== r.date ? ' → ' + weekday(r.enddate) : '');
      return [range + '　' + categories[r.type], name, r.refdate ? '對應日期 / Related date　' + weekday(r.refdate) : '', r.note]
        .filter(Boolean).join('\n');
    })];
  }

  function workforce(rows) {
    const counts = {total: 0, female: 0, male: 0, unknown: 0, departments: {}};
    const seen = new Set(), byDepartment = new Map();
    for (const r of rows) {
      const id = String(r.emp_no || r.employeeId || r.id || '').trim().replace(/^0+(?=\d)/, '');
      const status = String(r.status || '').trim();
      if (!id || seen.has(id) || /^(?:離職|解僱|退職|停職|resigned|left|terminated|inactive)$/i.test(status)) continue;
      seen.add(id);
      const sex = String(r.sex || r.gender || '').trim();
      if (/^(?:女|ស្រី|F|Female)$/i.test(sex)) counts.female++;
      else if (/^(?:男|ប្រុស|M|Male)$/i.test(sex)) counts.male++;
      else counts.unknown++;
      const department = String(r.dept || r.department || r.dept_code || '未分類 / Unassigned').trim();
      byDepartment.set(department, (byDepartment.get(department) || 0) + 1);
      counts.total++;
    }
    counts.departments = Object.fromEntries(byDepartment);
    return counts;
  }

  function employee(month, counts, source) {
    if (!counts || !counts.total) return [];
    const rows = title('👥 VRT 員工資訊 / Employee Information', month);
    rows.push('資料來源 / Source　' + source, '總人數 / Total　' + counts.total,
      '女 / Female　' + counts.female, '男 / Male　' + counts.male);
    if (counts.unknown) rows.push('性別未列 / Sex unspecified　' + counts.unknown);
    const departments = Object.entries(counts.departments || {}).sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]));
    return [rows.join('\n'), ...departments.map(([name, n]) => name + '　' + n)];
  }

  function certificateLine(r) {
    return [r.name, r.expiryDate ? '到期 / Expires　' + r.expiryDate : '',
      r.status === 'in_progress' ? '續辦進行中 / Renewal in progress' : '',
      r.renewalExpected ? '預計完成 / Expected completion　' + r.renewalExpected : '', r.renewalNote || r.remark]
      .filter(Boolean).join('\n');
  }
  function expiry(rows, month) {
    const list = rows.filter(r => !r.notInLatest && !r.supersededBy &&
      !['stopped', 'not_in_latest'].includes(r.status) &&
      !(r.status === 'complete' && r.completedForDate === r.expiryDate) &&
      String(r.expiryDate || '').slice(0, 7) === month).sort((a, b) => a.expiryDate.localeCompare(b.expiryDate));
    return list.length ? [title('📄 VRT 下月證書到期 / Certificates expiring next month', month).join('\n'),
      ...list.map(certificateLine)] : [];
  }
  function certificateCompleted(r) {
    return [...title('✅ VRT 證書續辦完成 / Certificate renewal completed', r.renewalCompleted),
      certificateLine(r), r.completedForDate ? '原期限 / Previous expiry　' + r.completedForDate : ''].filter(Boolean).join('\n');
  }

  // Telegram consumes HTML. Use plain-text blocks and escape only at the send boundary.
  function chunks(blocks) {
    const parts = [];
    let pending = '';
    for (const block of blocks) {
      for (const line of String(block).split('\n')) {
        const max = 2400;
        let remainder = line;
        do {
          let end = max;
          if (/[\uD800-\uDBFF]/.test(remainder.charAt(end-1))) end--;
          const segment = remainder.slice(0,end);
          remainder = remainder.slice(end);
          if (pending && pending.length + segment.length + 1 > max) {
            parts.push(pending);
            pending = '';
          }
          pending += (pending ? '\n' : '') + segment;
        } while (remainder.length);
      }
    }
    if (pending) parts.push(pending);
    return parts;
  }
  return {categories, period, shift, html, calendar, workforce, employee, expiry, certificateCompleted, chunks};
})();
if (typeof module !== 'undefined' && module.exports) module.exports = HRANotices;
