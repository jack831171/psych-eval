import { createHash } from 'node:crypto';
import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';

const read = path => readFile(new URL(path, import.meta.url), 'utf8');
const [template, css, app, evaluator, sourceMap] = await Promise.all([
  read('./public/index.html'), read('./public/app.css'), read('./public/app.js'),
  read('./local.mjs'), read('./public/sources.json'),
]);

// Both inline modules execute after parsing, in document order. They have separate scopes.
const setup = evaluator + '\nwindow.PsychOffline = Object.freeze({\n' +
  '  async status() { return { aiAvailable: false, model: null }; },\n' +
  '  async evaluate(scenario) { return { mode: "local", report: evaluateLocal(scenario) }; },\n' +
  '  async sources() { return ' + JSON.stringify(JSON.parse(sourceMap)) + '; }\n});\n';
const scriptText = code => code.replace(/<\/script/gi, '<\\/script');
const scripts = [setup, app].map(scriptText);
const hash = value => "'sha256-" + createHash('sha256').update(value).digest('base64') + "'";
const policy = [
  "default-src 'none'", 'script-src ' + scripts.map(hash).join(' '),
  'style-src ' + hash(css), 'img-src data:', "connect-src 'none'",
  "form-action 'none'", "base-uri 'none'",
].join('; ');
const inline = scripts.map(code => '<script type="module">' + code + '</script>').join('\n');
const html = template.replace('<meta charset="utf-8">', () =>
  '<meta charset="utf-8">\n  <meta http-equiv="Content-Security-Policy" content="' + policy + '">')
  .replace('<link rel="stylesheet" href="./app.css">', () => '<style>' + css + '</style>')
  .replace('<script src="./app.js" type="module"></script>', () => inline);
if (html.includes('src="./app.js"') || !html.includes(inline) || !html.includes('<style>' + css)) {
  throw new Error('Offline template does not match the application entry points.');
}
const dist = new URL('./dist/', import.meta.url);
await mkdir(dist, { recursive: true });
const output = new URL('index.html', dist);
await writeFile(output, html);
console.log(fileURLToPath(output));
