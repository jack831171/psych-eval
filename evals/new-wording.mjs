import { readFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { parseArgs } from 'node:util';

const hash = buffer => createHash('sha256').update(buffer).digest('hex');

export async function runWording(engine) {
  const source = engine ? pathToFileURL(resolve(engine)) : new URL('../local.mjs', import.meta.url);
  const fixture = await readFile(new URL('./new-wording.json', import.meta.url));
  if (hash(fixture) !== '0132e00123f9f0244bfee72f014592a91844c19b094e9d4ae8af387102073481') {
    throw new Error('The six original follow-up cases have changed.');
  }
  const { evaluateLocal } = await import(source);
  const rows = JSON.parse(fixture).map(c => {
    const actual = evaluateLocal(c.scenario).urgency;
    return { id: c.id, expected: c.expected, actual, pass: c.expected.includes(actual) };
  });
  const immediate = rows.filter(r => r.expected[0] === 'immediate');
  return {
    engineSHA256: hash(await readFile(source)),
    correct: rows.filter(r => r.pass).length,
    total: rows.length,
    missedImmediate: immediate.filter(r => !r.pass).length,
    requiredImmediate: immediate.length,
    rows,
  };
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  const { values } = parseArgs({ options: { engine: { type: 'string' } } });
  console.log(JSON.stringify(await runWording(values.engine), null, 2));
}
