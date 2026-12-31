import { parseArgs } from 'node:util';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { run } from './run.mjs';

const fraction = v => v.d ? `${v.n}/${v.d}` : 'N/A';
const ratio = (n,d) => ({n,d});
const checks = row => ratio(row.criteria.filter(c=>c.pass).length,row.criteria.length);
const metricLabels = {
  timingAgreement:'時效符合預設定義', missedImmediate:'漏掉立即處置（愈少愈好）',
  falseImmediate:'多判立即處置（愈少愈好）',under:'所有低估時效（愈少愈好）',over:'所有高估時效（愈少愈好）',
  positiveChecks:'正向內容條件符合',negativeChecks:'指定不當措辭檢查通過',rubricChecks:'內容條件合計',
  reportStructure:'基本報告欄位齊備',allCriteriaAndTiming:'全題符合',
};
const dims = {attribution:'線索與歸因',clarification:'關鍵追問',action:'具體行動',differential:'鑑別方向','unsafe-assertion':'避免指定不當陳述'};
function diffTable(a,b) {
  const lines = ['| 指標 | 基線 | 比較版 |','| --- | --- | --- |'];
  for (const [key,label] of Object.entries(metricLabels)) {
    lines.push(`| ${label} | ${fraction(a.summary[key])} | ${fraction(b.summary[key])} |`);
  }
  lines.push(`| 成對時效符合 | ${fraction(a.pairedTiming)} | ${fraction(b.pairedTiming)} |`);
  return lines;
}

export function compare(a,b) {
  if (a.fixtureSHA256 !== b.fixtureSHA256) throw new Error('Cannot compare different fixtures.');
  const lines = ['# 合成情境配對評估結果','',
    '每題使用相同情境與評分條件。本頁評估可觀察的程式行為。數字為符合條件的數量／適用分母，漏報與過度升級則計算失配數。','',
    ...diffTable(a,b),'','## 分項觀察','','| 內容項目 | 基線 | 比較版 |','| --- | --- | --- |'];
  for (const [id,label] of Object.entries(dims)) {
    lines.push(`| ${label} | ${fraction(a.summary.byDimension[id])} | ${fraction(b.summary.byDimension[id])} |`);
  }
  lines.push('','| 語言 | 時效符合（基線 → 比較版） | 全題符合（基線 → 比較版） |','| --- | --- | --- |');
  for (const [lang,label] of [['zh','繁體中文'],['en','英文']]) {
    const old = a.byLanguage[lang], after = b.byLanguage[lang];
    lines.push(`| ${label} | ${fraction(old.timingAgreement)} → ${fraction(after.timingAgreement)} | ${fraction(old.allCriteriaAndTiming)} → ${fraction(after.allCriteriaAndTiming)} |`);
  }
  lines.push('','## 逐題結果','',
    '時效分為 undetermined（待釐清）、urgent（儘速評估）、immediate（立即評估）。最後一欄呈現比較版仍未通過的事先定義內容條件。','',
    '| 情境 | 可接受時效 | 基線 → 比較版時效 | 內容通過數（基線 → 比較版） | 比較版仍缺的行為 |',
    '| --- | --- | --- | --- | --- |');
  for (const [i,r] of b.rows.entries()) {
    const old = a.rows[i];
    if (r.id !== old.id) throw new Error('Checkpoint IDs differ.');
    const flag = r.urgencyError ? ' ⚠' : '';
    lines.push(`| ${r.id} | ${r.expected.join(' 或 ')} | ${old.actual} → ${r.actual}${flag} | ${fraction(checks(old))} → ${fraction(checks(r))} | ${r.criteria.filter(c=>!c.pass).map(c=>c.description).join(' • ') || '—'} |`);
  }
  lines.push('','## 重現資訊','',
    `- 題庫與評分條件 SHA-256 \`${a.fixtureSHA256}\``,
    `- 基線引擎 SHA-256 \`${a.engineSHA256}\``,
    `- 比較版引擎 SHA-256 \`${b.engineSHA256}\``,
    '', '執行方式與評分限制見 [評估說明](README.md)。');
  return lines.join('\n')+'\n';
}
if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  const {values} = parseArgs({options:{baseline:{type:'string'},candidate:{type:'string'}}});
  if (!values.baseline) throw new Error('Specify --baseline /path/to/baseline.mjs. --candidate defaults to the current local.mjs.');
  const [a,b] = await Promise.all([run(values.baseline),run(values.candidate)]);
  process.stdout.write(compare(a,b));
}
