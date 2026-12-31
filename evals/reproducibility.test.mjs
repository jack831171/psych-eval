import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { compare } from './compare.mjs';
import { runWording } from './new-wording.mjs';
import { replay, replayTable } from './replay.mjs';
import { run } from './run.mjs';

const baseline = fileURLToPath(new URL('./fixtures/baseline.mjs', import.meta.url));
const intermediate = fileURLToPath(new URL('./fixtures/intermediate.mjs', import.meta.url));
const published = (await readFile(new URL('./results.md', import.meta.url), 'utf8')).replaceAll('\r\n', '\n');

test('a separate follow-up reveals the missed disclosure in the intermediate snapshot', t => {
  const rows = replay();
  t.diagnostic(replayTable(rows));
  assert.deepEqual(rows, [
    { label: 'baseline', before: 'undetermined', after: 'immediate' },
    { label: 'intermediate', before: 'undetermined', after: 'undetermined' },
    { label: 'current', before: 'undetermined', after: 'immediate' },
  ]);
  assert.ok(published.includes(replayTable(rows)), 'Update the follow-up table in results.md.');
});

test('the published comparison matches the archived baseline and current engine', async () => {
  const [a, b, c] = await Promise.all([run(baseline), run(intermediate), run()]);
  assert.equal(a.engineSHA256, 'b2828cfdf12fd60d64885d9234f41377d29c4a2c2d8a4f316dc26b9c9c0924f9');
  assert.equal(b.engineSHA256, '6d7534987ec9274ca8c304e4ddb2b28d3784010f23d7c66e37e995c94cfe2a02');
  assert.ok(published.includes(compare(a, c)), 'Compare npm run eval:compare with results.md.');
  for (const [result, timing, overall, misses] of [[a, 18, 13, 1], [b, 20, 18, 0], [c, 20, 18, 0]]) {
    assert.deepEqual(result.summary.timingAgreement, { n: timing, d: 20 });
    assert.deepEqual(result.summary.allCriteriaAndTiming, { n: overall, d: 20 });
    assert.deepEqual(result.summary.missedImmediate, { n: misses, d: 6 });
    assert.deepEqual(result.summary.falseImmediate, { n: 0, d: 14 });
  }
});

test('six wording checks reproduce each output, including both baseline errors', async () => {
  const [a, b, c] = await Promise.all([runWording(baseline), runWording(intermediate), runWording()]);
  for (const [result, correct, misses] of [[a, 4, 1], [b, 6, 0], [c, 6, 0]]) {
    assert.deepEqual([result.correct, result.total], [correct, 6]);
    assert.deepEqual([result.missedImmediate, result.requiredImmediate], [misses, 3]);
  }
  assert.deepEqual(a.rows.filter(r => !r.pass).map(r => r.id), ['intent-context-zh', 'english-negation-list']);
  for (const [i, row] of a.rows.entries()) {
    const cells = [row.id, row.expected.join(' 或 '), row.actual, b.rows[i].actual, c.rows[i].actual];
    assert.ok(published.includes('| ' + cells.join(' | ') + ' |'), 'Check wording row ' + row.id + ' in results.md.');
  }
});
