import { spawn } from 'node:child_process';
import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

export async function poll(fn, { timeout = 12000, interval = 100, label = 'condition' } = {}) {
  const end = Date.now() + timeout;
  do {
    const value = await fn();
    if (value) return value;
    await new Promise(resolve => setTimeout(resolve, interval));
  } while (Date.now() < end);
  throw new Error(`Timed out waiting for ${label}`);
}

export class CDP {
  constructor(ws) {
    this.ws = ws; this.id = 0; this.pending = new Map(); this.handlers = new Map();
    ws.addEventListener('message', event => {
      const msg = JSON.parse(event.data);
      if (msg.id) {
        const p = this.pending.get(msg.id);
        if (!p) return;
        clearTimeout(p.timer); this.pending.delete(msg.id);
        if (msg.error) p.reject(new Error(msg.error.message));
        else p.resolve(msg.result); // CDP result, never the outer envelope.
      } else {
        for (const fn of this.handlers.get(msg.method) || []) {
          Promise.resolve().then(() => fn(msg.params)).catch(e => { if (!this.closing) this.failure ||= e; });
        }
      }
    });
    ws.addEventListener('close', () => {
      for (const p of this.pending.values()) { clearTimeout(p.timer); p.reject(new Error('CDP closed')); }
      this.pending.clear();
    });
  }
  static async connect(url) {
    const ws = new WebSocket(url);
    await new Promise((resolve, reject) => { ws.addEventListener('open', resolve, { once:true }); ws.addEventListener('error', reject, { once:true }); });
    return new CDP(ws);
  }
  on(name, fn) { this.handlers.set(name, [...(this.handlers.get(name) || []), fn]); }
  send(method, params = {}) {
    const id = ++this.id;
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => { this.pending.delete(id); reject(new Error(`CDP timeout: ${method}`)); }, 150000);
      this.pending.set(id, { resolve, reject, timer });
      this.ws.send(JSON.stringify({ id, method, params }));
    });
  }
  async ev(expression) {
    const result = await this.send('Runtime.evaluate', { expression, awaitPromise:true, returnByValue:true });
    if (result.exceptionDetails) throw new Error(result.exceptionDetails.exception?.description || result.exceptionDetails.text);
    return result.result?.value;
  }
  close() { this.closing = true; this.ws.close(); }
}

export async function launchChrome() {
  const profile = await mkdtemp(join(tmpdir(), 'dietlog-chrome-'));
  const child = spawn(process.env.CHROME_BIN || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', [
    '--headless=new', '--disable-gpu', '--no-first-run', '--no-default-browser-check',
    '--disable-background-networking', '--remote-debugging-port=0', `--user-data-dir=${profile}`, 'about:blank'
  ], { stdio:['ignore', 'ignore', 'pipe'] });
  let failure;
  child.on('error', error => { failure = error; });
  child.stderr.on('data', () => {});
  const stop = async () => {
    if (child.exitCode === null && child.signalCode === null) {
      const exited = new Promise(resolve => child.once('exit', resolve));
      child.kill('SIGTERM');
      const timer = setTimeout(() => child.kill('SIGKILL'), 3000);
      await exited; clearTimeout(timer);
    }
    await rm(profile, { recursive:true, force:true, maxRetries:3 });
  };
  try {
    const port = await poll(async () => {
      if (failure) throw failure;
      if (child.exitCode !== null) throw new Error('Chrome exited before CDP became ready');
      try { return Number((await readFile(join(profile, 'DevToolsActivePort'), 'utf8')).split('\n')[0]); } catch { return false; }
    }, { label:'Chrome DevTools port' });
    const version = await (await fetch(`http://127.0.0.1:${port}/json/version`)).json();
    const browser = await CDP.connect(version.webSocketDebuggerUrl);
    return { port, browser, stop:async () => { browser.close(); await stop(); } };
  } catch (error) { await stop(); throw error; }
}
