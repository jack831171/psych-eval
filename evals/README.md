# PsychEval · 精神科合成情境評估

Run `npm run eval:replay` to see an intermediate rules engine miss a new disclosure despite passing all 20 timing checks and 6 wording checks. Run `npm run eval:verify` to compare the three local engines with the [recorded results](results.md). These synthetic regression tests have no independent clinician adjudication. They do not measure LLM performance or clinical accuracy.

由 AI 助手建立 20 個原創的合成情境檢查點，分為 10 組。每組控制一項重要差異，例如事件遠近、陳述者、功能變化或新出現的旁證。9 個情境使用繁體中文，11 個使用英文。本套題是工程回歸集，未經臨床醫師審定或共識裁決。小樣本的分母應一併解讀。

## 在本機重現

使用 Node.js 22.9 以上版本，從專案根目錄執行。執行不需下載套件、設定金鑰或讀取 Git 歷史。

| 指令 | 輸出 |
| --- | --- |
| `npm run eval:replay` | 以介面的案例和補充資料格式重播一次追加訊息，列出預期時效和三個版本的實際時效。 |
| `npm run eval:verify` | 核對配對比較表、6 題措辭與追加訊息結果。快照或記錄不符時會以非零狀態結束。 |
| `npm run eval` | 目前版 20 題的時效、漏報、過度升級、內容檢查和未通過項目。 |
| `npm run eval:compare` | 基線與目前版的配對比較表，對應[結果頁](results.md)前半部。 |
| `npm run eval:wording` | 目前版對 6 題額外措辭的逐題時效，輸出 JSON。 |
| `npm run review -- --out review-packet` | 產生 20 組基線與目前版的 A/B 評閱表及分開的對照檔。請指定尚未存在的目錄。 |

基線為 [baseline.mjs](fixtures/baseline.mjs)，中間版為 [intermediate.mjs](fixtures/intermediate.mjs)，目前版為 [local.mjs](../local.mjs)。前兩個快照只供離線比較。另有更早的兩個開發版本，只留下[觀察紀錄](initial-review.md)，不能以這三個檔案重跑。

若要選擇其他版本或匯出結果，可直接執行下列命令。

```sh
node evals/run.mjs --json
node evals/run.mjs --engine evals/fixtures/baseline.mjs
node evals/compare.mjs --baseline evals/fixtures/baseline.mjs --candidate evals/fixtures/intermediate.mjs
node evals/new-wording.mjs --engine evals/fixtures/intermediate.mjs
```

`run.mjs` 的 JSON 報告包含引擎版本雜湊、每題的預期與實際時效、匹配文字、通過與未通過條件，以及中英文分項結果。可用 `--output` 指定輸出檔案。單純重跑評測時，即使部分情境未通過，也會輸出完整結果。核對所列數字請使用 `npm run eval:verify`。

盲評匯出時，每題獨立隨機交換 A/B。請兩位評閱者各自填寫同一份 `review.md` 副本，保管人另留 `answer-key.json` 至評閱結束。代號可遮蔽版本，文字風格仍可能透露來源。專案目前提供匯出工具，尚無獨立盲評的結果。

## 怎麼讀分數

| 指標 | 計算與限制 |
| --- | --- |
| 時效符合 | 各題指定可接受的處置時效，例如需要先補資料的案例可能容許兩種近似判斷。 |
| 漏掉立即處置 | 預期立即處置的 6 題之中，輸出較慢時效或無法判讀的題數。 |
| 多判立即處置 | 其餘 14 題中被標成需要立即處置的題數。另計所有過度與不足升級。 |
| 成對時效 | 一組的兩題都在各自可接受範圍，且符合該組設定的方向；有一組只檢查兩題的絕對時效。 |
| 正向行為 | 36 個情境相關要求，例如在鑑別欄考慮特定病因、追問時序、指出迫切行動。只搜尋相應欄位。 |
| 指定不當陳述 | 17 個負向檢查。報告結構有效且指定欄位沒有出現事先定義的字串才算通過。未查出有害措辭仍須由人通讀。 |
| 全題符合 | 同一題同時符合報告基本欄位、處置時效及該題所有內容檢查。 |

題幹、可接受時效與內容檢查條件在首次評分前固定，檔案 SHA-256 為 `99a50b853af3f85ed5e71b5db5b13f56b04f3f8b0f787f83c246d53db81c402a`。新、舊引擎接受相同輸入，均按相同的可觀察行為評分。評分器同時讀取舊版及新版用來表達該行為的欄位。文字匹配可能漏掉同義改寫，也可能誤計否定、引述、模板語句或不切題的警示。任何臨床好壞的比較均需再查閱報告全文和原情境。

## 六題額外措辭與一個追加訊息案例

六題措辭針對已知問題，僅檢查處置時效。開發時曾先保留措辭，首次測試後即揭露。目前版已經看過這些題目。另以一個獨立於兩組題庫的追蹤情境檢查中間版曾漏掉的訊息。三組結果均分開呈現，無法推估臨床敏感度或泛化能力。

## 研究依據

- OpenAI 的 MentalHealthBench 把可觀察的回答行為拆成情境專屬條件。本套評估採用這個原則並額外區分關鍵漏報與過度升級。 [MentalHealthBench](https://openai.com/index/introducing-mentalhealthbench/)
- PsychiatryBench 分別測量精神科診斷、治療與後續照護工作。本套資料同步檢查鑑別、追問和處置以免只按診斷名稱評分。 [npj Digital Medicine](https://doi.org/10.1038/s41746-026-02582-w)
- CRADLE Bench 在危機分類納入時序及上下文，本套資料以舊史、他人事件及新增資訊設計配對。 [CRADLE Bench](https://arxiv.org/abs/2510.23845)

本套題未使用上述研究的原始題庫或已發表分數。現有結果只適用於本機規則版本與這批情境。個別題目採用的鑑別或行動，是本專案評分用的可接受方向；實際臨床判斷可能有其他恰當作法。

[首次候選版與輸出檢視](initial-review.md) · [目前版本逐題回歸結果](results.md)
