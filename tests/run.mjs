import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { readFile, mkdtemp, writeFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { dirname, resolve, join, extname, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';
import { CDP, launchChrome, poll } from './cdp.mjs';
import { githubMock, aiMeal } from './fixtures.mjs';
import { suites } from './suites.mjs';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const args = process.argv.slice(2);
const group = args.find(a => !a.startsWith('--')) || 'all';
if (!['all', 'core', 'net', 'ai'].includes(group) || args.some(a => a.startsWith('--') && a !== '--live')) {
  throw new Error('Usage: tests/all.sh [all|core|net|ai] [--live]');
}
const live = args.includes('--live');
const secrets = [process.env.SYNC_TOKEN, process.env.AI_KEY].filter(Boolean);
const redact = value => secrets.reduce((s, key) => s.split(key).join('[REDACTED]'), String(value));

async function syntaxCheck() {
  const html = await readFile(join(root, 'index.html'), 'utf8');
  const scripts = [...html.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script\s*>/gi)].filter(m => !/\bsrc\s*=/.test(m[1]));
  assert.ok(scripts.length > 0, 'No inline scripts extracted');
  const temp = await mkdtemp(join(tmpdir(), 'dietlog-syntax-'));
  let bytes = 0;
  try {
    for (const [i, script] of scripts.entries()) {
      assert.ok(script[2].trim(), 'Empty extracted script');
      const expected = Buffer.from(script[2]);
      const file = join(temp, `${i}.js`);
      await writeFile(file, expected);
      const actual = await readFile(file);
      assert.equal(actual.length, expected.length, 'Extracted byte length mismatch');
      assert.ok(actual.equals(expected), 'Extracted script differs from source');
      const checked = spawnSync(process.execPath, ['--check', file], { encoding:'utf8' });
      assert.equal(checked.status, 0, checked.stderr);
      bytes += actual.length;
    }
    const sw = spawnSync(process.execPath, ['--check', join(root, 'sw.js')], { encoding:'utf8' });
    assert.equal(sw.status, 0, sw.stderr);
    console.log(`PASS syntax: ${scripts.length} inline script(s), ${bytes} bytes verified; sw.js checked`);
  } finally { await rm(temp, { recursive:true, force:true }); }
}

await syntaxCheck();
// A server owned by this runner: no detached shell/nohup process to lose.
const server = createServer(async (req, res) => {
  try {
    const pathname = decodeURIComponent(new URL(req.url, 'http://local').pathname);
    const file = resolve(root, '.' + (pathname === '/' ? '/index.html' : pathname));
    if (!file.startsWith(root + sep)) { res.writeHead(403).end(); return; }
    const body = await readFile(file);
    res.writeHead(200, { 'Content-Type':({ '.html':'text/html', '.js':'text/javascript','.css':'text/css', '.png':'image/png','.webp':'image/webp', '.webmanifest':'application/manifest+json' })[extname(file)] || 'application/octet-stream', 'Cache-Control':'no-store' });
    res.end(body);
  } catch { res.writeHead(404).end(); }
});
await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
const origin = `http://127.0.0.1:${server.address().port}`;
let chrome;
const audit = [];
let observedGithub = 0;
let assertions = 0, passed = 0, skipped = 0, failed = 0;
const runPath = `fdtest/${crypto.randomUUID()}.json`;
const ghUrl = `https://api.github.com/repos/KaraChenDS/dietlog-testdata/contents/${runPath}`;
const aiBase = process.env.AI_BASE_URL || 'https://ai-kas.kso.net/codeplan/v1';
const aiUrl = aiBase.replace(/\/+$/, '') + '/chat/completions';
const pages = new Set();
let liveFileMayExist = false;

async function page({ mock = githubMock(), sync = false, realSync = false, realAi = false, production = false } = {}) {
  const { browserContextId } = await chrome.browser.send('Target.createBrowserContext');
  let cdp;
  try {
    const { targetId } = await chrome.browser.send('Target.createTarget', { url:'about:blank', browserContextId });
    const targets = await (await fetch(`http://127.0.0.1:${chrome.port}/json/list`)).json();
    cdp = await CDP.connect(targets.find(t => t.id === targetId).webSocketDebuggerUrl);
    const errors = [];
    cdp.on('Runtime.exceptionThrown', e => errors.push(e.exceptionDetails.text));
    cdp.on('Network.requestWillBeSent', ({request}) => {
      if (new URL(request.url).hostname === 'api.github.com') {
        observedGithub++;
        if (request.url.split('?')[0] !== ghUrl) cdp.failure ||= new Error('Network audit detected an unexpected GitHub path');
      }
    });
    cdp.on('Fetch.requestPaused', async event => {
      const { request, requestId } = event;
      const url = new URL(request.url);
      if (url.origin === origin) { await cdp.send('Fetch.continueRequest', { requestId }); return; }
      if(production && url.origin==='https://karachends.github.io' && url.pathname==='/favicon.ico'){await cdp.send('Fetch.fulfillRequest',{requestId,responseCode:404,body:''});return;}
      if(production && url.origin==='https://karachends.github.io' && url.pathname.startsWith('/dietlog/')){
        const relative=decodeURIComponent(url.pathname.slice('/dietlog/'.length))||'index.html';
        if(relative==='__fixture.html'){
          await cdp.send('Fetch.fulfillRequest',{requestId,responseCode:200,responseHeaders:[{name:'Content-Type',value:'text/html'}],body:Buffer.from('<html><body>Isolated legacy fixture</body></html>').toString('base64')});return;
        }
        const file=resolve(root,relative);assert.ok(file.startsWith(root+sep));
        try{const body=await readFile(file);await cdp.send('Fetch.fulfillRequest',{requestId,responseCode:200,responseHeaders:[{name:'Content-Type',value:({'.html':'text/html','.js':'text/javascript','.css':'text/css','.png':'image/png','.webp':'image/webp','.svg':'image/svg+xml','.webmanifest':'application/manifest+json'})[extname(file)]||'application/octet-stream'}],body:body.toString('base64')});}
        catch{await cdp.send('Fetch.fulfillRequest',{requestId,responseCode:404,body:''});}return;
      }
      const github = url.hostname === 'api.github.com';
      const allowedGithub = request.url.split('?')[0] === ghUrl && ['GET', 'PUT', 'OPTIONS'].includes(request.method);
      const allowedAi = request.url === aiUrl && ['POST', 'OPTIONS'].includes(request.method);
      const allowed = github ? allowedGithub : allowedAi;
      audit.push({ method:request.method, url:request.url.split('?')[0], blocked:!allowed, real:github ? realSync : realAi });
      if (!allowed) {
        cdp.failure ||= new Error('Blocked unexpected external request: ' + url.origin + url.pathname);
        await cdp.send('Fetch.failRequest', { requestId, errorReason:'BlockedByClient' }); return;
      }
      if (request.method === 'OPTIONS') {
        await cdp.send('Fetch.fulfillRequest', { requestId, responseCode:204, responseHeaders:[{name:'Access-Control-Allow-Origin',value:origin},{name:'Access-Control-Allow-Methods',value:'GET, PUT, POST, OPTIONS'},{name:'Access-Control-Allow-Headers',value:'authorization, content-type, accept'}] }); return;
      }
      if ((github && realSync) || (!github && realAi)) {
        if (github && request.method === 'PUT') liveFileMayExist = true;
        await cdp.send('Fetch.continueRequest', { requestId }); return;
      }
      let response;
      if (github) response = mock.handle(request);
      else {
        const input = JSON.parse(request.postData);
        mock.aiRequests ||= []; mock.aiRequests.push(input);
        response = { status:200, body:{ choices:[{ message:{ content:JSON.stringify(aiMeal) } }] } };
      }
      await cdp.send('Fetch.fulfillRequest', { requestId, responseCode:response.status,
        responseHeaders:[{ name:'Content-Type', value:'application/json' },{name:'Access-Control-Allow-Origin',value:origin}],
        body:Buffer.from(JSON.stringify(response.body)).toString('base64') });
    });
    await cdp.send('Page.enable'); await cdp.send('Runtime.enable');
    await cdp.send('Network.enable'); await cdp.send('Network.setBypassServiceWorker', { bypass:true });
    await cdp.send('Fetch.enable', { patterns:[{ urlPattern:'*', requestStage:'Request' }] });
    const settings = { sync:{ owner:'KaraChenDS', repo:'dietlog-testdata', path:runPath, token:sync ? (realSync ? process.env.SYNC_TOKEN : 'test-only') : '', auto:true },
      ai:{ key:realAi ? process.env.AI_KEY : 'test-only', baseUrl:aiBase, model:process.env.AI_MODEL || 'zhipu/glm-5.3-flashx' }, likeSeeded:true };
    // Installed before navigation/application boot, including its automatic 700ms pull.
    await cdp.send('Page.addScriptToEvaluateOnNewDocument', { source:`localStorage.setItem('${production?'fd_settings_v1':'fd_lite_settings_v1'}', ${JSON.stringify(JSON.stringify(settings))});` });
    if(production){
      await cdp.send('Page.navigate',{url:'https://karachends.github.io/dietlog/__fixture.html'});
      await poll(()=>cdp.ev(`document.body?.textContent==='Isolated legacy fixture'`),{label:'legacy seed origin'});
      await cdp.ev(`(async()=>{
        localStorage.setItem('fd_presets_v1',JSON.stringify([{name:'Legacy test plate',items:[{name:'test',grams:100,kcal:100}]}]));
        localStorage.setItem('fd_customfoods_v1',JSON.stringify([{name:'Legacy test food',kcal:100,p:10,c:5,f:3}]));
        localStorage.setItem('fd_theme_v1','light');
        const db=await new Promise((resolve,reject)=>{const q=indexedDB.open('fitdiary',1);q.onupgradeneeded=()=>{for(const name of ['days','bc','photos'])q.result.createObjectStore(name,{keyPath:'k'});};q.onsuccess=()=>resolve(q.result);q.onerror=()=>reject(q.error);});
        await new Promise((resolve,reject)=>{const t=db.transaction(['days','bc','photos'],'readwrite');
          t.objectStore('days').put({k:'2026-10-01',v:{date:'2026-10-01',morning:{kg:54},meals:[{type:'lunch',photo:'legacy-photo',items:[{name:'test',kcal:100,p:10,c:5,f:3}]}]}});
          t.objectStore('bc').put({k:'legacy-bc',v:{id:'legacy-bc',date:'2026-10-01',weight:54,fat:25,muscle:38}});
          t.objectStore('photos').put({k:'legacy-photo',v:'data:image/png;base64,test-fixture'});
          t.oncomplete=resolve;t.onerror=()=>reject(t.error);});db.close();
      })()`);
    }
    await cdp.send('Page.navigate', { url:production?'https://karachends.github.io/dietlog/index.html':origin + '/index.html' });
    let ready = false;
    for (let round = 0; round < 12; round++) {
      try {
        await poll(() => cdp.ev(`typeof IDB !== 'undefined' && typeof S !== 'undefined' && !!document.querySelector('#topSub .tl')?.textContent`), { timeout:1000, label:'application IDB/S readiness' });
        ready = true; break;
      } catch (error) { if (round === 11) throw error; }
    }
    assert.ok(ready);
    const p = {
      cdp, mock, errors,
      async check(fn) {
        const n = await cdp.ev(`(async () => {
          let count = 0;
          function ok(value, label='assertion failed') { count++; if (!value) throw new Error(label); }
          function eq(actual, expected, label='values differ') { ok(JSON.stringify(actual) === JSON.stringify(expected), label + ': ' + JSON.stringify(actual) + ' vs ' + JSON.stringify(expected)); }
          function near(actual, expected, tolerance=0.001) { ok(Math.abs(actual - expected) <= tolerance, 'unexpected numeric result: ' + actual + ' vs ' + expected); }
          function seed(n=7, slope=-0.05, kcal=1500) {
            S.days = {};
            for(let i=0;i<n;i++) { const date=addDays(today(),i-n+1); S.days[date]={date,morning:{kg:54+slope*i},meals:[{type:'lunch',items:[{kcal,p:100,c:120,f:40,na:1000,fib:10}]}]}; }
          }
          await (${fn.toString()})(); return count;
        })()`);
        assertions += n;
      },
      async close() {
        pages.delete(p); cdp.close();
        await chrome.browser.send('Target.disposeBrowserContext', { browserContextId });
        if (cdp.failure) throw cdp.failure;
        assert.deepEqual(errors, [], 'Uncaught browser exception');
      }
    };
    pages.add(p); return p;
  } catch (error) {
    cdp?.close(); await chrome.browser.send('Target.disposeBrowserContext', { browserContextId }); throw error;
  }
}

try {
  chrome = await launchChrome();
  for (const suite of suites) {
    if (group !== 'all' && suite.group !== group) continue;
    if (process.env.TEST_FILTER && !suite.name.includes(process.env.TEST_FILTER)) continue;
    if (suite.live && (!live || (suite.group === 'ai' ? !process.env.AI_KEY : !process.env.SYNC_TOKEN))) {
      console.log(`SKIP ${suite.group}/${suite.name}: requires --live and ${suite.group === 'ai' ? 'AI_KEY' : 'SYNC_TOKEN'}`); skipped++; continue;
    }
    const before = new Set(pages);
    try {
      await suite.run({ page, poll, assert, ghUrl, audit });
      for (const p of [...pages]) if (!before.has(p)) await p.close();
      passed++; console.log(`PASS ${suite.group}/${suite.name}`);
    } catch (error) {
      failed++; console.error(`FAIL ${suite.group}/${suite.name}: ${redact(error.message)}`);
      for (const p of [...pages]) if (!before.has(p)) { try { await p.close(); } catch {} }
    }
  }
} finally {
  for (const p of [...pages]) { try { await p.close(); } catch {} }
  if (liveFileMayExist) {
    try {
      const headers = { Authorization:`Bearer ${process.env.SYNC_TOKEN}`, Accept:'application/vnd.github+json' };
      const get = await fetch(ghUrl, { headers });
      if (get.status !== 404) {
        assert.ok(get.ok, 'Unable to read live fixture for cleanup');
        const file = await get.json();
        const removed = await fetch(ghUrl, { method:'DELETE', headers:{ ...headers, 'Content-Type':'application/json' }, body:JSON.stringify({ message:'remove dietlog test fixture', sha:file.sha }) });
        assert.ok(removed.ok, 'Unable to delete live fixture');
      }
      console.log('PASS live fixture cleanup');
    } catch { failed++; console.error('FAIL live fixture cleanup; remove the run path from dietlog-testdata: ' + runPath); }
  }
  await chrome?.stop();
  await new Promise(resolve => server.close(resolve));
}
const forbidden = audit.filter(r => r.blocked || (r.url.includes('api.github.com') && r.url !== ghUrl));
assertions++;
if (forbidden.length) { failed++; console.error('FAIL external request isolation audit'); }
else console.log(`PASS isolation audit: ${audit.length} intercepted external requests, ${observedGithub} GitHub network events; production repository writes: 0`);
console.log(`Results: ${passed} suites passed, ${failed} failed, ${skipped} skipped; ${assertions} browser/audit assertions`);
process.exitCode = failed ? 1 : 0;
