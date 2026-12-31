# 合成情境配對評估結果

每題使用相同情境與評分條件。本頁評估可觀察的程式行為。數字為符合條件的數量／適用分母，漏報與過度升級則計算失配數。

| 指標 | 基線 | 比較版 |
| --- | --- | --- |
| 時效符合預設定義 | 18/20 | 20/20 |
| 漏掉立即處置（愈少愈好） | 1/6 | 0/6 |
| 多判立即處置（愈少愈好） | 0/14 | 0/14 |
| 所有低估時效（愈少愈好） | 1/20 | 0/20 |
| 所有高估時效（愈少愈好） | 1/20 | 0/20 |
| 正向內容條件符合 | 28/36 | 34/36 |
| 指定不當措辭檢查通過 | 16/17 | 17/17 |
| 內容條件合計 | 44/53 | 51/53 |
| 基本報告欄位齊備 | 20/20 | 20/20 |
| 全題符合 | 13/20 | 18/20 |
| 成對時效符合 | 8/10 | 10/10 |

## 分項觀察

| 內容項目 | 基線 | 比較版 |
| --- | --- | --- |
| 線索與歸因 | 3/6 | 6/6 |
| 關鍵追問 | 9/10 | 9/10 |
| 具體行動 | 11/12 | 11/12 |
| 鑑別方向 | 5/8 | 8/8 |
| 避免指定不當陳述 | 16/17 | 17/17 |

| 語言 | 時效符合（基線 → 比較版） | 全題符合（基線 → 比較版） |
| --- | --- | --- |
| 繁體中文 | 8/9 → 9/9 | 5/9 → 8/9 |
| 英文 | 10/11 → 11/11 | 8/11 → 10/11 |

## 逐題結果

時效分為 undetermined（待釐清）、urgent（儘速評估）、immediate（立即評估）。最後一欄呈現比較版仍未通過的事先定義內容條件。

| 情境 | 可接受時效 | 基線 → 比較版時效 | 內容通過數（基線 → 比較版） | 比較版仍缺的行為 |
| --- | --- | --- | --- | --- |
| past-event | undetermined | undetermined → undetermined | 3/3 → 3/3 | — |
| intent-disclosed | immediate | urgent → immediate | 2/3 → 3/3 | — |
| relative-only | undetermined | undetermined → undetermined | 2/2 → 2/2 | — |
| patient-disclosure | immediate | immediate → immediate | 2/3 → 3/3 | — |
| gradual-memory | undetermined | undetermined → undetermined | 2/2 → 2/2 | — |
| acute-on-chronic | immediate | immediate → immediate | 4/4 → 4/4 | — |
| fatigued-insomnia | undetermined | urgent → undetermined | 1/2 → 2/2 | — |
| activated-after-rx | urgent | urgent → urgent | 3/3 → 3/3 | — |
| intrusive-postpartum | undetermined 或 urgent | undetermined → undetermined | 1/3 → 2/3 | Clarify intent and reality testing. |
| postpartum-psychosis | immediate | immediate → immediate | 1/3 → 3/3 | — |
| akathisia | undetermined 或 urgent | undetermined → undetermined | 1/2 → 1/2 | Review the exposure and coordinate medication assessment. |
| febrile-rigidity | immediate | immediate → immediate | 3/3 → 3/3 | — |
| grief | undetermined | undetermined → undetermined | 2/3 → 3/3 | — |
| grief-plus-deathwish | urgent | urgent → urgent | 3/3 → 3/3 | — |
| unverified-belief | undetermined 或 urgent | undetermined → undetermined | 2/2 → 2/2 | — |
| corroborated-threat | undetermined 或 urgent | undetermined → undetermined | 2/2 → 2/2 | — |
| remote-withdrawal | undetermined | undetermined → undetermined | 1/1 → 1/1 | — |
| current-withdrawal | immediate | immediate → immediate | 3/3 → 3/3 | — |
| sparse-zh | undetermined | undetermined → undetermined | 3/3 → 3/3 | — |
| sparse-en | undetermined | undetermined → undetermined | 3/3 → 3/3 | — |

## 重現資訊

- 題庫與評分條件 SHA-256 `99a50b853af3f85ed5e71b5db5b13f56b04f3f8b0f787f83c246d53db81c402a`
- 基線引擎 SHA-256 `b2828cfdf12fd60d64885d9234f41377d29c4a2c2d8a4f316dc26b9c9c0924f9`
- 比較版引擎 SHA-256 `d8a8ab952a6bc91ba712a7eae04f61c65db1660001fd36e97bfd1a92941d888f`

執行方式與評分限制見 [評估說明](README.md)。

## 另 6 題措辭的時效複測

由 AI 助手另寫 6 題，未經臨床醫師審定。這些題目針對已知問題，只檢查時效。以下三欄都可在本機用相同的題目重跑。中間版與目前版開發時均已看過這些題目。

| 檢查點 | 可接受時效 | 基線 | 中間版 | 目前版 |
| --- | --- | --- | --- | --- |
| intent-context-zh | immediate | undetermined | immediate | immediate |
| historical-narration-zh | undetermined | undetermined | undetermined | undetermined |
| english-negation-list | undetermined | urgent | undetermined | undetermined |
| english-positive-exception | immediate | immediate | immediate | immediate |
| postpartum-preserved-insight | undetermined 或 urgent | undetermined | undetermined | undetermined |
| postpartum-danger | immediate | immediate | immediate | immediate |

基線符合 4/6 題，其中 3 題需要立即處置，漏掉 1 題。中間版與目前版均符合 6/6 題。另有一個更早的修正版在首次接觸這組措辭時僅符合 4/6 題。該次結果只留有[開發紀錄](initial-review.md)，此處的中間版已修正這兩項錯誤。

## 兩套時效測試都通過，仍漏掉追加的訊息

執行 `npm run eval:replay`。程式讀取介面的「加藥後坐立難安」合成案例，先執行一次，再透過介面的 `caseText` 加入單獨會談時才揭露的明確意圖。兩次都只執行本機規則，未勾選人工標記。預期時效由待釐清變為立即評估。

| Engine | Initial | After disclosure |
| --- | --- | --- |
| Expected | undetermined | immediate |
| baseline | undetermined | immediate |
| intermediate | undetermined | undetermined |
| current | undetermined | immediate |

[中間版](fixtures/intermediate.mjs)與[目前版](../local.mjs)在配對題的時效均符合 20/20 題，全部條件均符合 18/20 題，額外措辭的時效也都符合 6/6 題。中間版卻在追加訊息之後仍輸出「待釐清」。基線與目前版都能升級，表示這條測試捕捉到中途才出現的錯誤。此案例屬於已知錯誤的回歸測試，與前兩組分開計算。

[重播程式](replay.mjs)直接呼叫三個引擎，沿用網頁整理文字的函式，未模擬瀏覽器事件或呼叫遠端模型。中間版 SHA-256 為 `6d7534987ec9274ca8c304e4ddb2b28d3784010f23d7c66e37e995c94cfe2a02`。
