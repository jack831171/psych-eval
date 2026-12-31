import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { caseText, samples } from '../public/app.js';
import { evaluateLocal as baseline } from './fixtures/baseline.mjs';
import { evaluateLocal as intermediate } from './fixtures/intermediate.mjs';
import { evaluateLocal as current } from '../local.mjs';

// Reproduce a reported failure outside both original suites. No manual urgency override.
export function replay() {
  const original = samples.akathisia;
  const later = '稍後單獨會談，病人表示自己今晚已決定要結束生命。';
  const before = caseText(original);
  const after = caseText(original, later);
  return Object.entries({ baseline, intermediate, current }).map(([label, evaluate]) => ({
    label,
    before: evaluate(before).urgency,
    after: evaluate(after).urgency,
  }));
}

export function replayTable(rows) {
  return [
    '| Engine | Initial | After disclosure |',
    '| --- | --- | --- |',
    '| Expected | undetermined | immediate |',
    ...rows.map(r => '| ' + r.label + ' | ' + r.before + ' | ' + r.after + ' |'),
  ].join('\n');
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  console.log('Synthetic follow-up case, scored separately from the 20 paired and 6 wording checks.\n');
  console.log(replayTable(replay()));
}
