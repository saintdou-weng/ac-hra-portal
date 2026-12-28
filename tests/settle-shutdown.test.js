const test=require('node:test'), assert=require('node:assert/strict');
const {HRASettleParse:S}=require('../shared/settle-parse.js');
const {HRASettleShutdown:A}=require('../shared/settle-shutdown.js');
const base=()=>({basic:260,stdDays:18,workDays:18,salaryPay:180,meal:2,annualPay:3,travel:5,attBonus:10,advance:100,nssf:-3,grandTotal:72,totalNoOt:175});
const complete=(days,dates=[])=>({status:'complete',days,dates});
test('five approved shutdown days, $260/26 x 50%, preserve all other earnings/deductions',()=>{
 const d=S.recalculateDetail(base(),'en',complete(5));
 assert.equal(d.shutdownApplied,25); assert.equal(d.recomputed,72);assert.equal(d.verified,true);
 assert.match(d.calc,/shutdown 50%/);
});
test('same formula for explicit positive or negative shutdown field; only once',()=>{
 for(const amount of [-25,25]){
  const d=S.recalculateDetail({...base(),shutdownSheet:amount},'en',complete(5));
  assert.equal(d.recomputed,72);assert.equal(d.shutdownApplied,25);assert.equal(d.verified,true);
 }
});
test('already reduced salary: no double deduction',()=>{
 const d=S.recalculateDetail({...base(),salaryPay:155},'en',complete(5));
 assert.equal(d.shutdownMode,'included'); assert.equal(d.shutdownApplied,0);assert.equal(d.recomputed,72);assert.equal(d.verified,true);
});
test('no data is pending, not inferred from amount discrepancy',()=>{
 const d=S.recalculateDetail(base(),'en',{status:'pending',reason:'missing'});
 assert.equal(d.recomputed,97);assert.equal(d.shutdownApplied,0);assert.equal(d.verified,false);assert.equal(d.shutdownPending,true);
});
test('unexplained salary basis does not deduct from actual wages',()=>{
 const d=S.recalculateDetail({...base(),workDays:13,salaryPay:130},'en',complete(5));
 assert.equal(d.shutdownApplied,0);assert.equal(d.verified,false);
});
test('explicit and attendance disagree: not verified',()=>{
 const d=S.recalculateDetail({...base(),shutdownSheet:20},'en',complete(5));
 assert.equal(d.shutdownPending,true);assert.equal(d.verified,false);
});
test('ordinary case with no shutdown, signed NSSF refund preserved',()=>{
 const d=S.recalculateDetail({...base(),nssf:3,grandTotal:103,totalNoOt:200},'en',complete(0));
 assert.equal(d.recomputed,103);assert.equal(d.verified,true);
});
const rec=()=>({empId:'1001',section:'LINE1',joinDate:'2026-01-01',resignDate:'2026-12-05',settleDate:'2026-12-05',settleDetail:{basic:260}});
const worked={emp_no:'1001',dept_code:'003',hrs_actual:8,time_in:'07:30',time_out:'16:30',lv_taken:0};
const stopped={emp_no:'1001',dept_code:'003',hrs_actual:0,lv_taken:0};
const coworker={emp_no:'1002',dept_code:'003',hrs_actual:8,time_in:'07:30'};
function ctx(rows,events=[{start:'2026-12-01',end:'2026-12-05',ttlLine:10,shutLine:1,plan:{lines:[{line:'L1',shut:5}]}}]){
 return {eventsAvailable:true,attendanceAvailable:true,events,holidays:new Set(),rowsByDate:new Map(rows.map((r,i)=>['2026-12-0'+(i+1),[r,coworker]]))};
}
test('employee date evidence: worked, leave and 4-hour shutdown handled separately',()=>{
 const c=ctx([stopped,worked,{...stopped,lv_taken:8},{...worked,hrs_actual:4},stopped]);
 const p=A.proofFor(rec(),c);
 assert.equal(p.status,'complete');assert.equal(p.days,2.5);assert.deepEqual(p.dates,['2026-12-01','2026-12-04½','2026-12-05']);
});
test('ordinary no-punch, missing daily record and unconfirmed line are not automatically charged',()=>{
 const all=[stopped,worked,worked,worked,worked];
 assert.equal(A.proofFor(rec(),ctx(all,[])).status,'pending'); // low production attendance candidate, no approved event
 assert.equal(A.proofFor(rec(),ctx(all.slice(0,4))).status,'pending');
 const r={...rec(),section:'LINE9'};
 assert.equal(A.proofFor(r,ctx(all)).status,'pending');
});
test('leave or ambiguous absence not treated as a confirmed shutdown',()=>{
 const c=ctx([stopped,worked,worked,worked,worked]);
 assert.equal(A.proofFor({...rec(),settleDetail:{absent:5,basic:260}},c).status,'pending');
 assert.equal(A.proofFor(rec(),{...c,eventsAvailable:false}).status,'pending');
});
test('overlapping events do not count a date twice, non-work holidays excluded',()=>{
 const c=ctx([stopped,stopped,worked,worked,worked]);c.events.push({...c.events[0]});c.holidays.add('2026-12-02');
 assert.equal(A.proofFor(rec(),c).days,1);
});
test('cross-month settlement date remains pending instead of assuming an incorrect salary month',()=>{
 assert.equal(A.proofFor({...rec(),settleDate:'2027-01-02'},ctx([worked,worked,worked,worked,worked])).status,'pending');
});
test('parser imports named shutdown monetary column between meal and annual, not an incentive',()=>{
 const hdr=['ID','Name','Gender','Basic','Working Day','Salary Pay','Meal','Shutdown 50%','Annual Day','Annual Pay','Advance','Travel','Attendance','Total without OT','NSSF','Grand Total'];
 const rows=[hdr,['2026-01-01'],['1001','Test','F',260,18],['','Test','','',18,180,2,-25,0,3,100,5,10,175,-3,72]];
 const d=S.parseDetail(rows,'Dec','en')['1001'];
 assert.equal(d.shutdownSheet,-25);assert.equal(d.incentive,null);assert.equal(d.shutdownApplied,25);assert.equal(d.recomputed,72);
});
