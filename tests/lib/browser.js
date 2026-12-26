/*
 * 画面を出さない Edge / Chrome を操作する小さな道具（追加のパッケージは不要）
 *   const b = await launch(); const p = await b.page({ w, h, dpr, mobile });
 * --mute-audio を必ず付ける：テスト中にスピーカーから音を出さないため。
 */
'use strict';
const { spawn } = require('child_process');
const fs = require('fs'), os = require('os'), path = require('path');
const { pathToFileURL } = require('url');
const ROOT = path.join(__dirname, '..', '..').split(path.sep).join('/');
const OUT = ROOT + '/tests/out/';              // 画面写真などの出力先（Git には入れない）
fs.mkdirSync(OUT, { recursive: true });
function findBrowser() {
  const E = process.env, win = [E['ProgramFiles(x86)'], E.ProgramFiles, E.LOCALAPPDATA].filter(Boolean);
  const list = [E.BROWSER_PATH].concat(...win.map((d) => [path.join(d, 'Microsoft/Edge/Application/msedge.exe'), path.join(d, 'Google/Chrome/Application/chrome.exe')]),
    ['/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', '/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge', '/usr/bin/google-chrome', '/usr/bin/chromium', '/usr/bin/chromium-browser', '/usr/bin/microsoft-edge']);
  const hit = list.find((f) => f && fs.existsSync(f));
  if (!hit) throw new Error('Edge か Chrome が見つかりません。環境変数 BROWSER_PATH で場所を指定してください');
  return hit;
}
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
async function launch(extra) {
  const exe = findBrowser();
  const profile = fs.mkdtempSync(path.join(os.tmpdir(), 'pinball-chk-'));
  const proc = spawn(exe, ['--headless=new', '--mute-audio', '--remote-debugging-port=0', '--user-data-dir=' + profile, '--no-first-run', '--ignore-gpu-blocklist', '--enable-gpu', ...(process.platform === 'win32' ? ['--use-angle=d3d11'] : []), ...(extra || []), 'about:blank'], { stdio: ['ignore', 'ignore', 'pipe'] });
  const wsUrl = await new Promise((res) => { let b = ''; proc.stderr.on('data', (d) => { b += d; const m = /DevTools listening on (ws:\/\/\S+)/.exec(b); if (m) res(m[1]); }); });
  const ws = new WebSocket(wsUrl);
  await new Promise((r) => { ws.onopen = r; });
  let id = 0; const pend = new Map(), lis = new Set();
  ws.onmessage = (ev) => { const m = JSON.parse(ev.data); if (m.id && pend.has(m.id)) { const p = pend.get(m.id); pend.delete(m.id); m.error ? p.rej(new Error(p.method + ': ' + m.error.message)) : p.res(m.result); } else lis.forEach((f) => f(m)); };
  const send = (method, params, sessionId) => { const i = ++id; ws.send(JSON.stringify({ id: i, method, params: params || {}, sessionId })); return new Promise((res, rej) => pend.set(i, { res, rej, method })); };
  return {
    async page(o) {
      const { browserContextId } = await send('Target.createBrowserContext');
      const { targetId } = await send('Target.createTarget', { url: 'about:blank', browserContextId });
      const { sessionId } = await send('Target.attachToTarget', { targetId, flatten: true });
      const s = (m, p) => send(m, p, sessionId);
      await s('Page.enable'); await s('Runtime.enable'); await s('Log.enable'); await s('Network.enable');
      const errors = [], requests = [];
      const ctxs = new Map();
      lis.add((m) => {
        if (m.sessionId !== sessionId) return;
        if (m.method === 'Runtime.exceptionThrown') errors.push('EXC ' + (m.params.exceptionDetails.exception ? m.params.exceptionDetails.exception.description : m.params.exceptionDetails.text));
        if (m.method === 'Runtime.consoleAPICalled' && /warn|error/.test(m.params.type)) errors.push(m.params.type + ' ' + m.params.args.map((a) => a.value || a.description).join(' '));
        if (m.method === 'Log.entryAdded') errors.push('LOG ' + m.params.entry.level + ' ' + m.params.entry.text + ' ' + (m.params.entry.url || ''));
        if (m.method === 'Network.requestWillBeSent') requests.push(m.params.request.url.slice(0, 120));
        if (m.method === 'Runtime.executionContextCreated') ctxs.set(m.params.context.id, m.params.context);
        if (m.method === 'Runtime.executionContextDestroyed') ctxs.delete(m.params.executionContextId);
        if (m.method === 'Page.javascriptDialogOpening') s('Page.handleJavaScriptDialog', { accept: true });
      });
      await s('Emulation.setDeviceMetricsOverride', { width: o.w, height: o.h, deviceScaleFactor: o.dpr || 1, mobile: !!o.mobile });
      if (o.mobile) await s('Emulation.setTouchEmulationEnabled', { enabled: true });
      const once = (method) => new Promise((res) => { const f = (m) => { if (m.method === method && m.sessionId === sessionId) { lis.delete(f); res(m.params); } }; lis.add(f); });
      const frames = []; await s('Target.setAutoAttach', { autoAttach: true, waitForDebuggerOnStart: false, flatten: true });
      lis.add((m) => { if (m.method === 'Target.attachedToTarget' && m.sessionId === sessionId) { frames.push(m.params.sessionId); send('Runtime.enable', {}, m.params.sessionId).catch(() => 0); } });
      const page = {
        frames, async frameEv(expr) { const r = await send('Runtime.evaluate', { expression: expr, awaitPromise: true, returnByValue: true }, frames[frames.length - 1]); if (r.exceptionDetails) throw new Error((r.exceptionDetails.exception || {}).description); return r.result.value; },
        errors, requests, s, ctxs,
        async goto(u) { const l = once('Page.loadEventFired'); await s('Page.navigate', { url: /^\w+:\/\//.test(u) ? u : pathToFileURL(u).href }); await l; await sleep(o.wait || 400); },
        async reload() { const l = once('Page.loadEventFired'); await s('Page.reload'); await l; await sleep(500); },
        async ev(expr, contextId) { const r = await s('Runtime.evaluate', { expression: expr, awaitPromise: true, returnByValue: true, contextId }); if (r.exceptionDetails) throw new Error((r.exceptionDetails.exception || {}).description || r.exceptionDetails.text); return r.result.value; },
        async shot(file) { const r = await s('Page.captureScreenshot', { format: 'png' }); fs.writeFileSync(file, Buffer.from(r.data, 'base64')); },
        async mouse(type, x, y, x2) { await s('Input.dispatchMouseEvent', Object.assign({ type, x, y }, x2)); },
        async click(x, y, mods) {
          await page.mouse('mouseMoved', x, y, { modifiers: mods || 0 });
          await page.mouse('mousePressed', x, y, { button: 'left', buttons: 1, clickCount: 1, modifiers: mods || 0 });
          await page.mouse('mouseReleased', x, y, { button: 'left', clickCount: 1, modifiers: mods || 0 });
          await sleep(100);
        },
        async drag(x0, y0, x1, y1, button, mods) {
          const b = button || 'left', bs = { left: 1, right: 2, middle: 4 }[b];
          await page.mouse('mouseMoved', x0, y0);
          await page.mouse('mousePressed', x0, y0, { button: b, buttons: bs, clickCount: 1, modifiers: mods || 0 });
          for (let i = 1; i <= 6; i++) { await page.mouse('mouseMoved', x0 + (x1 - x0) * i / 6, y0 + (y1 - y0) * i / 6, { button: b, buttons: bs, modifiers: mods || 0 }); await sleep(16); }
          await page.mouse('mouseReleased', x1, y1, { button: b, clickCount: 1, modifiers: mods || 0 });
          await sleep(120);
        },
        async key(code, key, mods) { await s('Input.dispatchKeyEvent', { type: 'keyDown', code, key, modifiers: mods || 0 }); await sleep(40); await s('Input.dispatchKeyEvent', { type: 'keyUp', code, key, modifiers: mods || 0 }); await sleep(80); },
      };
      return page;
    },
    async close() { ws.close(); proc.kill(); await sleep(600); try { fs.rmSync(profile, { recursive: true, force: true }); } catch (e) { /* ignore */ } },
  };
}
module.exports = { launch, sleep, ROOT, OUT };
