import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import test from 'node:test';

const load = path => readFile(new URL(path, import.meta.url), 'utf8');

test('the standalone demo contains the current rules and UI without an external script or real model adapter', async () => {
  const html = await load('dist/index.html');
  assert.ok(html.includes(await load('local.mjs')));
  assert.ok(html.includes(await load('public/app.js')));
  assert.doesNotMatch(html, /<script[^>]+src=|<link[^>]+rel="stylesheet"|api\.openai\.com|OPENAI_API_KEY/i);
  assert.match(html, /aiAvailable: false/);
});

test('the offline policy covers all inline assets and blocks connections', async () => {
  const html = await load('dist/index.html');
  const policy = html.match(/http-equiv="Content-Security-Policy" content="([^"]+)"/)?.[1];
  assert.match(policy, /connect-src 'none'/);
  assert.match(policy, /default-src 'none'/);
  for (const [tag, n] of [['script', 2], ['style', 1]]) {
    const pattern = new RegExp('<' + tag + '[^>]*>([\\s\\S]*?)</' + tag + '>', 'g');
    const blocks = [...html.matchAll(pattern)];
    assert.equal(blocks.length, n);
    const hashes = blocks.map(([, value]) => "'sha256-" + createHash('sha256').update(value).digest('base64') + "'");
    assert.ok(policy.split('; ').includes(tag + '-src ' + hashes.join(' ')));
  }
});
