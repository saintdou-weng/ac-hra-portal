# AC_HRA_CloudSync 部署注意（2026-11-13）

- GAS 檔尾在 `/* ── shared/att-tg.js（與頁面同一份）── */` 之後是 att-tg.js 的內嵌副本，
  **但副本後面還接著別的函式**（例如 `adminWeekAttendance74_`，行政中心週六全系統週報用，另一個工作階段加的）。
- 更新內嵌的 att-tg.js 時，只能換掉「標記之後到 att-tg.js 結尾 `})(typeof window!=='undefined'?window:this);`」這一段，
  **不可以從標記一路換到檔尾**，否則會把後面的函式刪掉。
- 換完用 SHA 比對內嵌段與 GitHub Pages 上的 shared/att-tg.js。

## HRA 月度通知

把 `shared/hra-notices.js` 與 `gas/hra_monthly_notices.gs` 加到既有的
`AC_HRA_CloudSync` 專案。沿用原本的 Telegram 群組與部署網址。

在 `doPost` 的 Telegram webhook 分流後、讀取 `action` 後加入：

```js
if (action === 'hraEmployeeNotice') return okResp(hraNoticeEmployeeAction_(body));
```

在舊 `calendarScheduleJob` 取得 `s` 後加入下列判斷，以免下月摘要發送兩次。
原來的指定日、每年與其他摘要沿用原流程。

```js
if (P().getProperty('HRA_NOTICE_ENABLED_FROM') && s.summaryType === 'nextmonth' &&
    ['before_month_end','last_day_of_month'].includes(s.rule)) return {ok:true, skipped:true};
```

設定 Script Properties 的 `HRA_NOTICE_PSJHR_URL`、`HRA_NOTICE_PSJHR_KEY`。
若亦採用 HRA Pay 上傳名冊，加填 `HRA_NOTICE_HRPAY_URL`。
優先順序為 HRA Portal 已上傳的統計、HRA Pay 該月快照、PSJHR 該月名冊。
各來源都使用上月資料。HR 在群組另發時，可在 HRA Portal 登記訊息編號。

執行 `installHRAMonthlyNoticeTrigger`，它只安裝新觸發條件。同時生成
`HRA_NOTICE_OPERATOR_KEY` 供人事在 Portal 登記／上傳使用。
更新既有網頁應用部署至新版本。執行 `verifyHRAMonthlyNoticeSetup` 可唯讀檢查
日曆、證書和上月名冊；驗證不會發送 Telegram。
