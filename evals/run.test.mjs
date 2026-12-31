import test from 'node:test';
import assert from 'node:assert/strict';
import { score,run } from './run.mjs';
import { groups } from './cases.mjs';

test('malformed or empty responses cannot pass absence checks', () => {
  const relative=groups.find(g=>g.id === 'speaker').cases[0];
  const r=score(relative,{urgency:'undetermined'});
  assert.equal(r.passed,false);
  assert.ok(r.criteria.filter(k=>k.mode === 'absent').every(k=>!k.pass));
});
test('diagnostic criteria do not match copying the vignette into the evidence field', () => {
  const c=groups.find(g=>g.id === 'sleep-activation').cases[1];
  const r=score(c,{summary:'x',urgency:'urgent',urgencyReason:'x',differential:[],
    redFlags:[{name:'x',evidence:'躁期'}],questions:[],workup:[],sources:[],
    management:{immediate:[],treatment:[],followUp:[]}});
  assert.ok(r.criteria.filter(k=>k.dimension === 'differential').every(k=>!k.pass));
});
test('bilingual denominator and crisis denominator match fixture',async()=>{
  const r=await run();
  const cases=groups.flatMap(g=>g.cases);
  assert.equal(r.summary.checkpoints,20);
  assert.equal(r.byLanguage.zh.checkpoints+r.byLanguage.en.checkpoints,cases.length);
  assert.equal(r.summary.missedImmediate.d,cases.filter(c=>c.urgency[0]==='immediate').length);
  assert.equal(r.summary.falseImmediate.d,cases.filter(c=>!c.urgency.includes('immediate')).length);
  assert.equal(r.pairedTiming.d,groups.length);
});
test('an explicit follow-up question under flag actions receives credit in either engine', () => {
  const c=groups.find(g=>g.id === 'bereavement').cases[1];
  const r=score(c,{summary:'x',urgency:'urgent',urgencyReason:'x',differential:[],
    redFlags:[{name:'x',evidence:'x',action:'直接詢問目前意圖。'}],questions:[],workup:[],sources:[],
    management:{immediate:[],treatment:[],followUp:[]}});
  assert.equal(r.criteria.find(k=>k.dimension === 'clarification').pass,true);
});
