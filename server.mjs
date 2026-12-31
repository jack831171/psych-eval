import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { pathToFileURL } from 'node:url';
import { DEFAULT_MODEL, evaluateAI } from './ai.mjs';
import { evaluateLocal } from './local.mjs';

const assets = new Map([
  ['/', ['index.html', 'text/html']],
  ['/index.html', ['index.html', 'text/html']],
  ['/app.js', ['app.js', 'text/javascript']],
  ['/app.css', ['app.css', 'text/css']],
  ['/sources.json', ['sources.json', 'application/json']],
]);
const maxBytes = 128 * 1024; // Includes room for 8,000 JSON-escaped Unicode code points.
const maxCharacters = 8000;
const localHosts = ['localhost', '127.0.0.1', '[::1]'];

class RequestError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

function json(res, status, data) {
  res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8' });
  res.end(JSON.stringify(data));
}

function checkOrigin(req) {
  const host = req.headers.host?.toLowerCase();
  const port = req.socket.localPort;
  const allowedHosts = localHosts.map(name => port === 80 ? name : name + ':' + port);
  const origin = req.headers.origin;
  if (!allowedHosts.includes(host) || (origin !== undefined && origin !== 'http://' + host) ||
      (req.method === 'POST' && req.headers['sec-fetch-site'] === 'cross-site')) {
    throw new RequestError(403, '請從本機評估介面送出請求。');
  }
}

async function readScenario(req) {
  if (req.headers['content-type']?.split(';')[0].trim().toLowerCase() !== 'application/json') {
    throw new RequestError(415, '請使用 JSON 格式傳送情境。');
  }
  const tooLarge = () => new RequestError(413, '情境過長，最多可輸入 8,000 個字元。');
  if (Number(req.headers['content-length']) > maxBytes) throw tooLarge();
  let bytes = 0;
  const chunks = [];
  for await (const chunk of req.iterator({ destroyOnReturn: false })) {
    bytes += chunk.length;
    if (bytes > maxBytes) throw tooLarge();
    chunks.push(chunk);
  }
  let data;
  try {
    data = JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(Buffer.concat(chunks)));
  } catch {
    throw new RequestError(400, '請求中的 JSON 或文字編碼無法讀取。');
  }
  if (typeof data?.scenario !== 'string' || !data.scenario.trim()) {
    throw new RequestError(400, '請先輸入臨床情境。');
  }
  if (Array.from(data.scenario).length > maxCharacters) throw tooLarge();
  if (!['local', 'ai'].includes(data.mode)) throw new RequestError(400, '請選擇本機或 AI 評估模式。');
  return { scenario: data.scenario.trim(), mode: data.mode };
}

export function createAppServer({
  aiAvailable = Boolean(process.env.OPENAI_API_KEY?.trim()),
  model = process.env.OPENAI_MODEL?.trim() || DEFAULT_MODEL,
  evaluateWithAI = evaluateAI,
} = {}) {
  let aiInProgress = false;
  return createServer({ requestTimeout: 30_000, headersTimeout: 15_000 }, async (req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    res.setHeader('Referrer-Policy', 'no-referrer');
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Cross-Origin-Resource-Policy', 'same-origin');
    res.setHeader('Content-Security-Policy', "default-src 'self'; script-src 'self'; style-src 'self'; img-src 'self' data:; connect-src 'self'; object-src 'none'; frame-ancestors 'none'; base-uri 'none'; form-action 'self'");
    try {
      checkOrigin(req);
      const path = req.url.split('?')[0];
      const asset = assets.get(path);
      if (asset && ['GET', 'HEAD'].includes(req.method)) {
        const [name, type] = asset;
        const content = await readFile(new URL('./public/' + name, import.meta.url));
        res.writeHead(200, { 'Content-Type': type + '; charset=utf-8', 'Content-Length': content.length });
        res.end(req.method === 'HEAD' ? undefined : content);
        return;
      }
      if (path === '/api/status' && req.method === 'GET') {
        return json(res, 200, { aiAvailable, model: aiAvailable ? model : null });
      }
      if (path === '/api/evaluate' && req.method === 'POST') {
        const { scenario, mode } = await readScenario(req);
        const local = { mode: 'local', report: evaluateLocal(scenario) };
        if (mode === 'local') return json(res, 200, local);
        if (!aiAvailable || aiInProgress) {
          const notice = aiAvailable ? '另一筆 AI 評估正在進行。' : '伺服器尚未設定 OpenAI API 金鑰。';
          return json(res, 200, { ...local, notice: notice + '本次顯示本機規則評估。' });
        }
        aiInProgress = true;
        try {
          const report = await evaluateWithAI(scenario, local.report);
          return json(res, 200, { mode: 'ai', report });
        } catch {
          // Neither upstream error text nor request contents are logged or sent back.
          return json(res, 200, { ...local, notice: 'AI 服務未能完成或驗證本次評估，以下顯示本機規則結果。' });
        } finally {
          aiInProgress = false;
        }
      }
      if (asset || ['/api/status', '/api/evaluate'].includes(path)) {
        res.setHeader('Allow', asset ? 'GET, HEAD' : path === '/api/status' ? 'GET' : 'POST');
        throw new RequestError(405, '此路徑不支援這個請求方式。');
      }
      throw new RequestError(404, '找不到指定資源。');
    } catch (error) {
      req.resume();
      if (error instanceof RequestError) return json(res, error.status, { error: error.message });
      return json(res, 500, { error: '無法完成本次請求，請重試。' });
    }
  });
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const port = Number(process.env.PORT || 3000);
  if (!Number.isInteger(port) || port < 1 || port > 65535) throw new Error('PORT 應為 1 至 65535 的整數。');
  createAppServer().listen(port, '127.0.0.1', () => {
    console.log('PsychEval 已啟動：http://127.0.0.1:' + port);
  });
}
