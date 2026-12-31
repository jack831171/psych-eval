import { once } from 'node:events';
import { request } from 'node:http';
import assert from 'node:assert/strict';
import test from 'node:test';
import { createAppServer } from './server.mjs';

async function start(t, options = {}) {
  const server = createAppServer({ aiAvailable: false, ...options });
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  t.after(() => new Promise(resolve => {
    server.close(resolve);
    server.closeAllConnections();
  }));
  const base = 'http://127.0.0.1:' + server.address().port;
  return {
    base,
    submit: (body, headers = {}) => fetch(base + '/api/evaluate', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...headers },
      body: JSON.stringify(body),
    }),
  };
}

test('static assets and status work on loopback without a key', async t => {
  const { base } = await start(t);
  const page = await fetch(base);
  assert.equal(page.status, 200);
  assert.match(await page.text(), /臨床情境/);
  assert.equal(page.headers.get('cache-control'), 'no-store');
  assert.match(page.headers.get('content-security-policy'), /frame-ancestors 'none'/);
  const sources = await fetch(base + '/sources.json');
  assert.ok((await sources.json()).selfharm);
  const status = await fetch(base + '/api/status');
  assert.deepEqual(await status.json(), { aiAvailable: false, model: null });
  for (const path of ['/server.mjs', '/.env', '/api/missing']) {
    assert.equal((await fetch(base + path)).status, 404);
  }
});

test('local evaluation requires explicit mode and valid nonempty UTF-8 JSON', async t => {
  const { base, submit } = await start(t);
  for (const input of [{ scenario: '  ', mode: 'local' }, { scenario: 2, mode: 'local' },
    { scenario: 'synthetic' }, { scenario: 'synthetic', mode: 'unexpected' }, null]) {
    assert.equal((await submit(input)).status, 400);
  }
  assert.equal((await fetch(base + '/api/evaluate', { method: 'POST', body: 'case' })).status, 415);
  const invalid = await fetch(base + '/api/evaluate', {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{',
  });
  assert.equal(invalid.status, 400);
  assert.equal((await fetch(base + '/api/evaluate')).status, 405);
  assert.equal((await submit({ mode: 'local', scenario: '虛構個案，近兩週心情低落。' })).status, 200);
});

test('limit counts Unicode code points and independently limits request bytes', async t => {
  const { base, submit } = await start(t);
  assert.equal((await submit({ mode: 'local', scenario: '📝'.repeat(8000) })).status, 200);
  assert.equal((await submit({ mode: 'local', scenario: '📝'.repeat(8001) })).status, 413);
  const huge = await fetch(base + '/api/evaluate', {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, body: ' '.repeat(160_000),
  });
  assert.equal(huge.status, 413);
});

test('origin and Host must agree with the loopback listener', async t => {
  const { base, submit } = await start(t);
  const data = { mode: 'local', scenario: '虛構情境' };
  assert.equal((await submit(data, { Origin: base })).status, 200);
  assert.equal((await submit(data, { Origin: 'https://remote.example' })).status, 403);
  assert.equal((await submit(data, { Origin: 'null' })).status, 403);
  const untrustedHostStatus = await new Promise((resolve, reject) => {
    const req = request(base + '/api/status', { headers: { Host: 'remote.example' } }, res => {
      res.resume();
      resolve(res.statusCode);
    });
    req.on('error', reject);
    req.end();
  });
  assert.equal(untrustedHostStatus, 403);
});

test('AI-unavailable and AI-error responses preserve the local report and hide error text', async t => {
  const data = { mode: 'ai', scenario: '虛構個案，表示有自殺計畫。' };
  const noKey = await start(t);
  const baseline = await (await noKey.submit({ ...data, mode: 'local' })).json();
  const disabled = await (await noKey.submit(data)).json();
  assert.equal(baseline.mode, 'local');
  assert.deepEqual(disabled.report, baseline.report);
  assert.match(disabled.notice, /金鑰/);
  const failed = await start(t, {
    aiAvailable: true,
    evaluateWithAI: () => { throw new Error('private upstream message'); },
  });
  const fallback = await (await failed.submit(data)).json();
  assert.equal(fallback.mode, 'local');
  assert.deepEqual(fallback.report, baseline.report);
  assert.match(fallback.notice, /本機/);
  assert.doesNotMatch(JSON.stringify(fallback), /private upstream/);
});

test('only explicit AI mode invokes the model and receives the local safety pass', async t => {
  const scenario = '虛構個案，表示心情低落。';
  let calls = 0;
  const { base, submit } = await start(t, {
    aiAvailable: true, model: 'test-model',
    evaluateWithAI: (text, local) => {
      calls++;
      assert.equal(text, scenario);
      assert.ok(Array.isArray(local.redFlags));
      return { ...local, summary: '測試模型評估' };
    },
  });
  assert.deepEqual(await (await fetch(base + '/api/status')).json(), { aiAvailable: true, model: 'test-model' });
  await submit({ mode: 'local', scenario });
  assert.equal(calls, 0);
  const result = await (await submit({ mode: 'ai', scenario })).json();
  assert.equal(calls, 1);
  assert.equal(result.mode, 'ai');
  assert.equal(result.report.summary, '測試模型評估');
});
