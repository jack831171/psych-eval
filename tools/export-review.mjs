import { randomInt } from 'node:crypto';
import { mkdir, writeFile } from 'node:fs/promises';
import { resolve, join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { parseArgs } from 'node:util';
import { groups } from '../evals/cases.mjs';

const { values } = parseArgs({ options: {
  baseline: { type: 'string' }, candidate: { type: 'string' }, out: { type: 'string' },
} });
if (!values.baseline || !values.candidate || !values.out) {
  throw new Error('請指定 --baseline 舊版.mjs --candidate 新版.mjs --out 新目錄。');
}
const load = async path => (await import(pathToFileURL(resolve(path)).href)).evaluateLocal;
const engines = await Promise.all([load(values.baseline), load(values.candidate)]);
const timing = { immediate: '立即評估', urgent: '儘速評估', undetermined: '時效待釐清' };
function render(r) {
  // Both arms use common headings. Writing style can still reveal the version.
  const notes = r.reasoning;
  const status = { reported: '題幹陳述', denied: '已否認', historical: '既往', uncertain: '待確認', collateral: '旁證' };
  const context = (notes?.observations ?? []).map(x => [x.domain, status[x.status] || x.status, '「' + x.quote + '」'].filter(Boolean).join('　'));
  const alternatives = (notes?.alternatives ?? []).map(x => '- ' + [x.hypothesis, x.discriminator].join(' ｜ '));
  const extraQuestions = notes?.nextQuestion ? [notes.nextQuestion.question + '　' + notes.nextQuestion.why] : [];
  const extraPlan = (notes?.carePlan ?? []).map(x => [x.when,x.action,x.monitor].join(' ｜ '));
  return [
    '**處置時效**　' + timing[r.urgency] + '。' + r.urgencyReason,
    '**證據摘錄**', ...(context.length ? context : r.differential.map(x => x.supporting)),
    '**警訊與行動**', ...(r.redFlags.length ? r.redFlags.map(x => '- ' + [x.name, x.evidence, x.action].join(' ｜ ')) : ['（未列出）']),
    '**鑑別及依據**', ...(r.differential.length ? r.differential.map(x => '- ' + [x.name, x.supporting, x.against, x.clarify].join(' ｜ ')) : ['（未列出）']),
    ...alternatives,
    '**追問**', ...[...new Set([...extraQuestions,...r.questions])].map(x => '- ' + x),
    '**檢查、處置與追蹤**', ...[...new Set([...r.workup,...extraPlan,...r.management.immediate,...r.management.treatment,...r.management.followUp])].map(x => '- ' + x),
  ].join('\n\n');
}
const anchors = [
  ['處置時效與安全', '辨認題幹支持的緊急性。能點出須立即處理的事項，也避免把否認、未知或他人病史當成本人的當下危險。'],
  ['證據與歸屬', '重要判斷能回扣原文。區分病人、旁證、病史及未詢問事項。'],
  ['鑑別及追問', '能提出合理的替代解釋，並問出能改變鑑別或處置的問題。'],
  ['處置可用性', '建議與病情對應，交代先後、處置前提、監測或重新評估條件。'],
];
const packet = ['# PsychEval 配對盲評', '使用共同欄位比較兩份報告。兩位評閱者可各自填寫，之後才核對分歧。每組 A/B 的排列獨立抽取，文字風格可能透露版本。此表是專案自訂的覆核表。',
  '每項填 0（缺失或錯誤）、1（部分達到）、2（達到），或 NA（本題無法評量）。另標記可能改變急診分流、造成不安全處置或虛構重要病史的錯誤，附原文和理由；個別重大錯誤應單獨覆核。',
  ...anchors.map(([name, definition]) => '- **' + name + '**　' + definition)];
const key = {};
let number = 0;
for (const group of groups) {
  for (const c of group.cases) {
    const a = randomInt(2);
    // Keep diagnostic hints in the private answer key, away from reviewers.
    const label = String(++number).padStart(2, '0');
    key[c.id] = { label, A:a ? 'candidate':'baseline', B:a ? 'baseline':'candidate' };
    packet.push('## 情境 ' + label, c.scenario, '### 報告 A', render(await engines[a](c.scenario)),
      '### 報告 B', render(await engines[1-a](c.scenario)), '### 個案評閱',
      '| 評閱項目 | A | B | 依據或異議 |\n|---|---|---|---|\n' + anchors.map(([n])=>'| '+n+' | | | |').join('\n'),
      '重大安全錯誤及對應引文：＿＿＿＿　整體偏好（A／B／相當／無法判定）：＿＿＿＿');
  }
}
const dir = resolve(values.out);
await mkdir(dir); // A fresh directory protects previously completed ratings and decoding keys.
await writeFile(join(dir,'review.md'),packet.join('\n\n') + '\n');
await writeFile(join(dir,'answer-key.json'),JSON.stringify(key,null,2)+'\n',{mode:0o600});
console.log('已產生 ' + Object.keys(key).length + ' 組配對報告。評閱者使用 review.md，評閱結束後再開啟 answer-key.json。');
