import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import { DEFAULT_MODEL, evaluateAI } from './ai.mjs';

const originalKey = process.env.OPENAI_API_KEY;
const originalModel = process.env.OPENAI_MODEL;
before(() => {
  process.env.OPENAI_API_KEY = 'synthetic-test-key';
  delete process.env.OPENAI_MODEL;
});
after(() => {
  for (const [name, value] of Object.entries({ OPENAI_API_KEY: originalKey, OPENAI_MODEL: originalModel })) {
    if (value === undefined) delete process.env[name];
    else process.env[name] = value;
  }
});

const scenario = '虛構個案。家屬說患者今日突然混亂。';
const report = {
  summary: '急性改變，仍需確認基線。', urgency: 'undetermined', urgencyReason: '資料有限。',
  redFlags: [], differential: [{ name: '譫妄', supporting: '突然混亂', against: '未提供', clarify: '注意力變化' }],
  questions: ['基線如何？'], workup: ['評估注意力與生命徵象。'],
  management: { immediate: ['確認安全。'], treatment: [], followUp: ['複評狀態。'] }, sources: ['delirium'],
};
const flag = { name: '意識改變', evidence: '今日突然混亂', action: '立即評估。' };
const render = (...content) => ({ status: 'completed', output: [{ type: 'message', status: 'completed', content }] });
const success = value => render({ type: 'output_text', text: JSON.stringify(value) });
const mockResponse = (t, body, status = 200) => t.mock.method(globalThis, 'fetch', async () => Response.json(body, { status }));

test('uses server credentials, separates case text, requests strict schema and disables response storage', async t => {
  const mock = mockResponse(t, success(report));
  assert.deepEqual(await evaluateAI(scenario, report), report);
  const [url, options] = mock.mock.calls[0].arguments;
  const payload = JSON.parse(options.body);
  assert.equal(url, 'https://api.openai.com/v1/responses');
  assert.equal(options.redirect, 'error');
  assert.equal(payload.model, DEFAULT_MODEL);
  assert.equal(payload.store, false);
  assert.equal(payload.text.format.strict, true);
  assert.deepEqual(JSON.parse(payload.input[0].content), { scenario });
  assert.ok(!payload.instructions.includes(scenario));
});

test('higher local urgency preserves its rationale, warning, source and disposition', async t => {
  const local = {
    ...report, urgency: 'immediate', urgencyReason: '急性改變須立即就醫。', redFlags: [flag],
    management: { immediate: ['立即現場評估。'], treatment: [], followUp: ['交接急診。'] },
  };
  mockResponse(t, success({ ...report, sources: [], management: { immediate: [], treatment: [], followUp: ['常規回診。'] } }));
  const result = await evaluateAI(scenario, local);
  assert.equal(result.urgency, 'immediate');
  assert.equal(result.urgencyReason, local.urgencyReason);
  assert.deepEqual(result.management, local.management);
  assert.deepEqual(result.redFlags, [flag]);
  assert.deepEqual(result.sources, ['delirium']);
});

test('accepts per-request Worker bindings without using Node environment credentials', async t => {
  const mock = mockResponse(t, success(report));
  await assert.rejects(evaluateAI(scenario, report, {}), /尚未設定/);
  await evaluateAI(scenario, report, { OPENAI_API_KEY: 'worker-test-key', OPENAI_MODEL: 'worker-test-model' });
  const [, options] = mock.mock.calls[0].arguments;
  assert.equal(options.headers.Authorization, 'Bearer worker-test-key');
  assert.equal(JSON.parse(options.body).model, 'worker-test-model');
});

test('retains model-detected acute findings even when the local screen was inconclusive', async t => {
  mockResponse(t, success({ ...report, urgency: 'immediate', redFlags: [flag] }));
  const result = await evaluateAI(scenario, report);
  assert.equal(result.urgency, 'immediate');
  assert.deepEqual(result.redFlags, [flag]);
});

test('retains local action for the same warning name even with equal urgency', async t => {
  const local = { ...report, urgency: 'urgent', redFlags: [flag] };
  mockResponse(t, success({ ...local, redFlags: [{ ...flag, action: '請核對。' }] }));
  assert.deepEqual((await evaluateAI(scenario, local)).redFlags, [flag]);
});

for (const [name, body] of [
  ['refused', render({ type: 'refusal', refusal: 'synthetic-sensitive-detail' })],
  ['incomplete', { ...success(report), status: 'incomplete' }],
  ['missing fields', success({ summary: 'synthetic-sensitive-detail' })],
  ['invented reference', success({ ...report, sources: ['untrusted'] })],
  ['unverifiable warning', success({ ...report, redFlags: [{ ...flag, evidence: 'synthetic-sensitive-detail' }] })],
  ['dose instruction', success({ ...report, management: { ...report.management, treatment: ['改為 10 mg。'] } })],
]) {
  test('rejects ' + name + ' without exposing response content', async t => {
    mockResponse(t, body);
    await assert.rejects(evaluateAI(scenario, report), err => err instanceof Error && !err.message.includes('synthetic-sensitive-detail'));
  });
}

test('sanitizes upstream errors, including network failure', async t => {
  const mock = mockResponse(t, { error: 'synthetic-sensitive-detail' }, 429);
  await assert.rejects(evaluateAI(scenario, report), /用量限制/);
  mock.mock.mockImplementation(() => { throw new Error('synthetic-sensitive-detail'); });
  await assert.rejects(evaluateAI(scenario, report), /無法連線至 AI 服務/);
});
