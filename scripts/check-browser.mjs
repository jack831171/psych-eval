import { spawn } from 'node:child_process';
import { constants } from 'node:fs';
import { access, mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { delimiter, join } from 'node:path';
import { setTimeout as delay } from 'node:timers/promises';

const artifact = new URL('../dist/index.html', import.meta.url);
await access(artifact);

async function findChrome() {
  if (process.env.CHROME_BIN) return process.env.CHROME_BIN;
  for (const name of ['google-chrome', 'google-chrome-stable', 'chromium', 'chromium-browser']) {
    for (const dir of (process.env.PATH || '').split(delimiter)) {
      const path = join(dir, name);
      try {
        await access(path, constants.X_OK);
        return path;
      } catch { /* Try the next executable. */ }
    }
  }
  throw new Error('Set CHROME_BIN to an installed Chrome or Chromium executable.');
}

// Chrome reads NUL-terminated CDP packets from descriptor 3 and writes to descriptor 4.
function connect(child) {
  const input = child.stdio[3], output = child.stdio[4];
  const pending = new Map(), networkRequests = [], exceptions = [];
  let buffer = '', sequence = 0, ended;
  function disconnect(error) {
    ended = error;
    for (const request of pending.values()) request.reject(error);
    pending.clear();
  }
  child.once('error', disconnect);
  input.on('error', disconnect);
  output.on('error', disconnect);
  output.once('end', () => disconnect(new Error('Chrome closed its debugging pipe.')));
  output.setEncoding('utf8');
  output.on('data', chunk => {
    buffer += chunk;
    let boundary;
    while ((boundary = buffer.indexOf('\0')) !== -1) {
      const packet = buffer.slice(0, boundary);
      buffer = buffer.slice(boundary + 1);
      if (!packet) continue;
      const msg = JSON.parse(packet);
      if (msg.method === 'Network.requestWillBeSent' && /^(https?|wss?):/i.test(msg.params.request.url)) {
        networkRequests.push(new URL(msg.params.request.url).origin);
      }
      if (msg.method === 'Network.webSocketCreated') networkRequests.push('WebSocket');
      if (msg.method === 'Log.entryAdded' && msg.params.entry.source === 'security' &&
          msg.params.entry.level === 'error') exceptions.push('Browser security policy error');
      if (msg.method === 'Runtime.exceptionThrown') exceptions.push(msg.params.exceptionDetails.text);
      const req = pending.get(msg.id);
      if (!req) continue;
      pending.delete(msg.id);
      if (msg.error) req.reject(new Error(req.method + ': ' + msg.error.message));
      else req.resolve(msg.result);
    }
  });
  function send(method, params = {}, sessionId) {
    if (ended) return Promise.reject(ended);
    const id = ++sequence;
    const packet = JSON.stringify({ id, method, params, sessionId }) + '\0';
    let timer;
    return new Promise((resolve, reject) => {
      timer = setTimeout(() => {
        pending.delete(id);
        reject(new Error('Chrome timed out at ' + method));
      }, 20000);
      pending.set(id, { method, resolve, reject });
      input.write(packet);
    }).finally(() => clearTimeout(timer));
  }
  return { send, networkRequests, exceptions };
}

// Exercise the downloaded file through the same controls as the interactive demo.
async function exerciseUI() {
  const q = selector => document.querySelector(selector);
  const check = (value, message) => { if (!value) throw new Error(message); };
  const visible = selector => Boolean(q(selector)?.getClientRects().length);
  function click(selector) {
    check(visible(selector) && !q(selector).disabled, 'Unavailable control ' + selector);
    q(selector).click();
  }
  async function submit(expected) {
    click('#evaluate');
    const start = performance.now();
    while (q('#evaluate').disabled || q('#report').getAttribute('aria-busy') === 'true') {
      check(performance.now() - start < 4000, 'Report generation timed out');
      await new Promise(resolve => setTimeout(resolve, 25));
    }
    check(!visible('#form-error') && visible('#report-body .risk.' + expected),
      'Expected a completed ' + expected + ' report');
  }
  function reset() {
    click('#clear');
    check(!q('#scenario').value && !q('#followup').value && !q('#clinician-immediate').checked,
      'Reset left case data or a clinician override');
    check(visible('#empty-view') && !visible('#followup') && !visible('#copy') &&
      !visible('#prior-alert') && !q('#prior-alert').textContent && !q('#report-body').textContent,
      'Reset retained a previous report or warning');
  }

  check(q('#local-mode').checked && q('#ai-mode').disabled && q('#service-label').textContent === '離線版就緒',
    'Expected the offline rules engine with AI disabled');
  click('[data-example="akathisia"]');
  check(q('#scenario').value.includes('坐立難安') && !q('#clinician-immediate').checked,
    'Expected the unmodified restlessness example');
  await submit('undetermined');
  check(visible('#followup') && !visible('#prior-alert'), 'Initial encounter state is incorrect');

  const followup = q('#followup');
  followup.value = '稍後單獨會談，病人表示自己今晚已決定要結束生命。';
  followup.dispatchEvent(new Event('input', { bubbles: true }));
  await submit('immediate');
  check(!q('#clinician-immediate').checked && visible('.timing-comparison') &&
    /初評：急迫性待釐清.*本次：需立即評估與處置/.test(q('.timing-comparison').textContent),
    'New disclosure failed to escalate automatically from the initial assessment');
  check(visible('#report-body .evidence-list') && q('#report-body .evidence-list').textContent.includes('決定要結束生命'),
    'The updated report lost the new evidence');
  reset();

  click('[data-example="mood"]');
  await submit('urgent');
  check(!visible('#prior-alert'), 'An earlier encounter leaked into the next one');
  click('#clinician-immediate');
  check(visible('.risk.immediate') && q('#report-body').textContent.includes('臨床人員已確認需要立即處置'),
    'Manual escalation was not attributed to the clinician');
  click('#clinician-immediate');
  check(visible('.risk.urgent') && visible('#prior-alert') &&
    q('#prior-alert').textContent.includes('臨床人員已確認需要立即處置'),
    'A previous warning was lost when the override was cleared');
  reset();
  return true;
}

const executable = await findChrome();
const profile = await mkdtemp(join(tmpdir(), 'psycheval-browser-'));
let chrome, closed;
try {
  const args = ['--headless=new', '--remote-debugging-pipe', '--disable-background-networking',
    '--disable-extensions', '--disable-sync', '--disable-component-update', '--disable-dev-shm-usage',
    '--no-first-run', '--no-default-browser-check', '--metrics-recording-only',
    '--user-data-dir=' + profile, 'about:blank'];
  if (process.getuid?.() === 0 || process.env.CI === 'true') args.unshift('--no-sandbox');
  chrome = spawn(executable, args, { stdio: ['ignore', 'ignore', 'pipe', 'pipe', 'pipe'] });
  closed = new Promise(resolve => chrome.once('close', resolve));
  let diagnostics = '';
  chrome.stderr.setEncoding('utf8');
  chrome.stderr.on('data', chunk => { diagnostics = (diagnostics + chunk).slice(-1500); });
  const { send, networkRequests, exceptions } = connect(chrome);
  try {
    const { targetId } = await send('Target.createTarget', { url: 'about:blank' });
    const { sessionId } = await send('Target.attachToTarget', { targetId, flatten: true });
    const page = (method, params) => send(method, params, sessionId);
    const { product } = await send('Browser.getVersion');
    console.log('Testing the downloaded HTML with ' + product);
    await page('Page.enable');
    await page('Log.enable');
    await page('Page.bringToFront');
    await page('Runtime.enable');
    await page('Network.enable');
    await page('Network.setBlockedURLs', { urls: ['http://*', 'https://*', 'ws://*', 'wss://*'] });
    const navigation = await page('Page.navigate', { url: artifact.href });
    if (navigation.errorText) throw new Error('Failed to load the offline file: ' + navigation.errorText);
    async function evaluate(expression) {
      const response = await page('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true,
        allowUnsafeEvalBlockedByCSP: false });
      if (response.exceptionDetails) {
        throw new Error(response.exceptionDetails.exception?.description || response.exceptionDetails.text);
      }
      return response.result.value;
    }
    const start = Date.now();
    for (;;) {
      try {
        if (await evaluate("document.readyState === 'complete' && !!document.querySelector('#service-status.ready')")) break;
      } catch (error) {
        // The blank page may still be switching to the file's execution context.
        if (!/context was destroyed|Cannot find context/i.test(error.message)) throw error;
      }
      if (Date.now() - start > 10000) throw new Error('Offline page did not initialize.');
      await delay(50);
    }
    await page('Emulation.setDeviceMetricsOverride', {
      width: 390, height: 844, deviceScaleFactor: 1, mobile: true
    });
    if (!await evaluate("document.documentElement.scrollWidth <= window.innerWidth && !!document.querySelector('#scenario').getClientRects().length")) {
      throw new Error('Mobile layout exceeds the viewport or hides the case form');
    }
    console.log('Mobile layout checked at 390 x 844.');
    await page('Emulation.setDeviceMetricsOverride', {
      width: 1360, height: 920, deviceScaleFactor: 1, mobile: false
    });
    if (!await evaluate('(' + exerciseUI.toString() + ')()')) throw new Error('No UI result');
    if (networkRequests.length) throw new Error('Offline page attempted a remote request.');
    if (exceptions.length) throw new Error('Page errors: ' + exceptions.join(', '));
    console.log('Passed: initial report, follow-up escalation, clinician override, prior alerts, reset and no external requests.');
  } catch (error) {
    if (diagnostics) console.error(diagnostics);
    throw error;
  } finally {
    if (chrome.exitCode === null) await send('Browser.close').catch(() => {});
  }
} finally {
  if (chrome && closed) {
    if (chrome.exitCode === null && chrome.signalCode === null) chrome.kill();
    await Promise.race([closed, delay(2000, undefined, { ref: false })]);
    if (chrome.exitCode === null && chrome.signalCode === null) chrome.kill('SIGKILL');
  }
  await rm(profile, { recursive: true, force: true, maxRetries: 3, retryDelay: 100 });
}
