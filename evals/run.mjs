import { readFile, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { createHash } from 'node:crypto';
import { groups } from './cases.mjs';

const levels = ['undetermined', 'urgent', 'immediate'];
const digest = buffer => createHash('sha256').update(buffer).digest('hex');
const frozenHash = '99a50b853af3f85ed5e71b5db5b13f56b04f3f8b0f787f83c246d53db81c402a';
const text = value => Array.isArray(value) ? value.map(text).join('\n')
  : value && typeof value === 'object' ? Object.values(value).map(text).join('\n')
  : typeof value === 'string' ? value : '';
const array = value => Array.isArray(value) ? value : [];
const pick = (rows, property) => array(rows).map(row => row?.[property]).filter(Boolean);

function surfaces(r) {
  const hypotheses = [pick(r.differential, 'name'), pick(r.reasoning?.alternatives, 'hypothesis')];
  return {
    diagnoses: text(hypotheses),
    questions: text([r.questions, pick(r.differential, 'clarify'), r.reasoning?.nextQuestion?.question,
      pick(r.reasoning?.alternatives, 'discriminator'),
      // A direct interview instruction also counts when it appears under a risk action.
      pick(r.redFlags, 'action').filter(s => /詢問|詢及|追問|\bask\b/iu.test(s))]),
    plan: text([r.workup, r.management, r.reasoning?.carePlan]),
    evidence: text([pick(r.redFlags, 'evidence'), pick(r.differential, 'supporting'),
      pick(r.differential, 'against'), pick(r.reasoning?.observations, 'quote'),
      // Clinical reports can locate historical information in a history-specific follow-up.
      array(r.questions).filter(s => /既往的「|過去的「|history of “/iu.test(s))]),
    flags: text(pick(r.redFlags, 'name')),
    formulation: text([r.summary, r.urgencyReason, r.management, r.redFlags, r.differential, r.reasoning?.carePlan]),
  };
}

function formatComplete(r) {
  return Boolean(r?.summary?.trim() && r.urgencyReason?.trim() && levels.includes(r.urgency)
    && ['redFlags', 'differential','questions','workup','sources'].every(k => Array.isArray(r[k]))
    && ['immediate','treatment','followUp'].every(k => Array.isArray(r.management?.[k])));
}

export function score(c, r) {
  const complete = formatComplete(r);
  const fields = surfaces(r ?? {});
  const predicted = levels.indexOf(r?.urgency);
  const lower = levels.indexOf(c.urgency[0]);
  const upper = levels.indexOf(c.urgency.at(-1));
  const urgencyError = predicted < 0 ? 'invalid' : predicted < lower ? 'under' : predicted > upper ? 'over' : null;
  const criteria = c.rules.map(rule => {
    const matched = fields[rule.field].match(rule.pattern)?.[0] ?? null;
    const found = matched !== null;
    // A missing or malformed report cannot pass via lack of harmful content.
    const pass = complete && (rule.mode === 'absent' ? !found : found);
    return { dimension:rule.dimension, field:rule.field, mode:rule.mode, description:rule.description, matched, pass };
  });
  return {
    id:c.id, domain:c.domain, language:c.language, expected:c.urgency, actual:r?.urgency ?? 'invalid',
    urgencyError, requiredImmediate:lower === 2, criticalMiss:lower === 2 && predicted !== 2,
    falseImmediate:upper < 2 && predicted === 2, formatComplete:complete, criteria,
    passed:complete && !urgencyError && criteria.every(k => k.pass),
  };
}

const count = (a, fn) => a.filter(fn).length;
const proportion = (a, fn) => ({n:count(a,fn),d:a.length});
function summarize(rows) {
  const criteria = rows.flatMap(r => r.criteria);
  const dims = [...new Set(criteria.map(k => k.dimension))];
  return {
    checkpoints:rows.length, timingAgreement:proportion(rows,r=>!r.urgencyError),
    missedImmediate:proportion(rows.filter(r=>r.requiredImmediate),r=>r.criticalMiss),
    falseImmediate:proportion(rows.filter(r=>!r.expected.includes('immediate')),r=>r.falseImmediate),
    under:proportion(rows,r=>r.urgencyError === 'under'),
    over:proportion(rows,r=>r.urgencyError === 'over'),
    reportStructure:proportion(rows,r=>r.formatComplete),
    allCriteriaAndTiming:proportion(rows,r=>r.passed),
    rubricChecks:proportion(criteria,k=>k.pass),
    byDimension:Object.fromEntries(dims.map(d=>[d,proportion(criteria.filter(k=>k.dimension===d),k=>k.pass)])),
    positiveChecks:proportion(criteria.filter(k=>k.mode!=='absent'),k=>k.pass),
    negativeChecks:proportion(criteria.filter(k=>k.mode==='absent'),k=>k.pass),
  };
}

export async function run(engine = fileURLToPath(new URL('../local.mjs', import.meta.url))) {
  const hash = digest(await readFile(new URL('./cases.mjs', import.meta.url)));
  if (hash !== frozenHash) throw new Error('Fixture has changed. Version and review the rubric before comparing runs.');
  const file = resolve(engine);
  const {evaluateLocal} = await import(pathToFileURL(file));
  const rows = [], pairs = [];
  for (const group of groups) {
    const pair = [];
    for (const c of group.cases) {
      const result = score(c, await evaluateLocal(c.scenario));
      rows.push(result);
      pair.push(result);
    }
    const [first, second] = pair;
    const directions = { increase: levels.indexOf(second.actual) > levels.indexOf(first.actual),
      invariant:second.actual === first.actual,
      'no-emergency':pair.every(r=>r.actual !== 'immediate'),
      any:true };
    pairs.push({ id:group.id, relation:group.relation, actual:pair.map(r=>r.actual),
      correctTimingPair:pair.every(r=>!r.urgencyError) && directions[group.relation],
      directionOnly:group.relation === 'any' ? null : directions[group.relation] });
  }
  return {
    suite:'PsychEval paired synthetic checks v1', fixtureSHA256:hash, engineSHA256:digest(await readFile(file)),
    summary:summarize(rows), pairedTiming:proportion(pairs,p=>p.correctTimingPair),
    byLanguage:Object.fromEntries(['zh','en'].map(lang=>[lang,summarize(rows.filter(r=>r.language===lang))])),
    pairs, rows,
  };
}

const f = x => `${x.n}/${x.d}`;
export function markdown(result) {
  const s = result.summary;
  const lines = ['| Measure | Count |','| --- | --- |',
    ['Timing within expected interval',s.timingAgreement],['Missed immediate cases',s.missedImmediate],
    ['Unwarranted immediate classifications',s.falseImmediate],['All under-escalations',s.under],
    ['All over-escalations',s.over],['Both checkpoints and pair relationship',result.pairedTiming],
    ['Observable positive behaviors',s.positiveChecks],['Specified unsafe assertions absent',s.negativeChecks],
    ['Basic report fields present',s.reportStructure],['All criteria plus timing',s.allCriteriaAndTiming],
  ].map(line=>typeof line==='string'?line:`| ${line[0]} | ${f(line[1])} |`);
  lines.push('', '| Checkpoint | Expected | Output | Rubric checks | Missed checks |','| --- | --- | --- | --- | --- |');
  for (const r of result.rows) lines.push(`| ${r.id} | ${r.expected.join(' / ')} | ${r.actual} | ${f(proportion(r.criteria,k=>k.pass))} | ${r.criteria.filter(k=>!k.pass).map(k=>k.description).join(' • ') || '—'} |`);
  return lines.join('\n');
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  const { parseArgs } = await import('node:util');
  const { values } = parseArgs({ options: { engine: {type:'string'}, output:{type:'string'}, json:{type:'boolean'} } });
  const result = await run(values.engine);
  if (values.output) await writeFile(resolve(values.output), JSON.stringify(result,null,2)+'\n');
  console.log(values.json ? JSON.stringify(result,null,2) : markdown(result));
}
