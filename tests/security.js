// 安全性：悪意のある作品データを読ませても、スクリプトが動かず外へ通信しないか（公開時と同じヘッダーで確認）
'use strict';
const { launch, sleep, ROOT, OUT } = require('./lib/browser.js');
const http = require('http'), fs = require('fs'), path = require('path');
const S = OUT, PUB = ROOT + '/public';
let fail = 0;
const ok = (c, m, x) => { if (!c) fail++; console.log((c ? 'ok   ' : 'FAIL ') + m + (x === undefined ? '' : '  ' + JSON.stringify(x))); };

const engineSrc = fs.readFileSync(PUB + '/js/engine.js', 'utf8');
const E = new Function(engineSrc + '\n;return typeof PinballEngine !== "undefined" ? PinballEngine : createPinballEngine();').call(globalThis);

const evil = JSON.parse(`{
  "title": "</title></script><script>window.__pwned=1</script><img src=x onerror=__pwned=2>",
  "__proto__": { "polluted": 1 },
  "table": { "width": 1e9, "height": "Infinity", "bg1": "red;}</style><script>__pwned=3</script>", "wallColor": "url(https://evil.example/a)", "pattern": "constructor",
    "bgImage": "data:image/svg+xml;base64,PHN2Zz48L3N2Zz4=", "keysLeft": "KeyZ <b>x</b> __proto__ constructor", "balls": -5, "gravity": "NaN", "camTilt": 9999, "relief": -3, "view": "4d", "lang": "xx", "ballSize": 1e6,
    "hint": { "a": 1 } },
  "objects": [
    { "type": "constructor", "x": 1 }, { "type": "__proto__" }, { "type": "toString" }, null, 5, "x", [],
    { "type": "bumper", "id": "__proto__", "x": 100, "y": 200, "r": 1e9, "color": "javascript:alert(1)", "score": 1e300 },
    { "type": "bumper", "id": "a\\"><img src=x onerror=__pwned=4>", "x": 300, "y": 200, "power": -1 },
    { "type": "bumper", "id": "dup", "x": 200, "y": 300 }, { "type": "bumper", "id": "dup", "x": 260, "y": 300 },
    { "type": "text", "x": 200, "y": 400, "text": "<img src=https://evil.example/t.png onerror=__pwned=5>", "size": 1e9 },
    { "type": "hole", "x": 100, "y": 600, "hold": 1e12 },
    { "type": "rollover", "x": 100, "y": 700, "group": "__proto__" },
    { "type": "deco", "x": 100, "y": 750, "shape": "constructor" },
    { "type": "flipper", "x": 200, "y": 850, "length": 1e9, "side": "left" }
  ] }`);
const n = E.normalizeProject(evil);
const types = n.objects.map((o) => o.type);
ok(!types.includes('constructor') && !types.includes('__proto__') && !types.includes('toString'), 'inherited names are not accepted as part types', types);
ok(n.table.width <= 2000 && n.table.height <= 4000 && n.table.balls === 1 && n.table.camTilt === 60 && n.table.relief === 0.4, 'numbers are clamped', [n.table.width, n.table.height, n.table.balls]);
ok(/^#/.test(n.table.bg1) && /^#/.test(n.table.wallColor) && n.table.bgImage === '' && n.table.view === '2d' && n.table.lang === 'auto', 'colours, choices and image are checked', [n.table.bg1, n.table.wallColor]);
ok(n.objects.every((o) => /^[A-Za-z][\w-]*$/.test(o.id) && o.id !== '__proto__'), 'ids are safe', n.objects.map((o) => o.id));
ok(new Set(n.objects.map((o) => o.id)).size === n.objects.length, 'ids are unique');
ok({}.polluted === undefined && n.polluted === undefined, 'no prototype pollution');
ok(n.objects.find((o) => o.type === 'hole').hold <= 60 && n.objects.filter((o) => o.type === 'bumper')[0].r <= 500, 'part sizes are clamped');
ok(E.normalizeProject({ objects: new Array(50000).fill({ type: 'post', x: 1, y: 1 }) }).objects.length <= 2000, 'part count is limited');
for (const u of ['https://evil.example/a.png', 'data:text/html;base64,PHNjcmlwdD4=', 'data:image/png;base64,AAAA") , url("https://evil.example', 'javascript:1', 'data:image/svg+xml,<svg onload=1>'])
  ok(E.normalizeProject({ table: { bgImage: u }, objects: [] }).table.bgImage === '', 'image rejected: ' + u.slice(0, 40));
ok(E.normalizeProject({ table: { bgImage: 'data:image/png;base64,iVBORw0KGgo=' }, objects: [] }).table.bgImage !== '', 'a normal png is accepted');
const html = E.buildStandaloneHTML(evil, E.source || engineSrc, {});
ok(!/<script>window\.__pwned|<img src=x/.test(html), 'exported HTML does not contain live injected markup');
ok(/Content-Security-Policy/.test(html), 'exported HTML has a policy');
const back = E.extractProjectFromHTML && E.extractProjectFromHTML;
fs.writeFileSync(S + 'evil.html', html);
fs.writeFileSync(S + 'evil.json', JSON.stringify(evil));

// tiny Cloudflare Pages stand-in: serves public/ with the headers of _headers
const headers = {};
fs.readFileSync(PUB + '/_headers', 'utf8').split(/\r?\n/).forEach((l) => { const m = /^\s+([\w-]+):\s*(.+)$/.exec(l); if (m) headers[m[1]] = m[2]; });
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json' };
const srv = http.createServer((q, r) => {
  let u = decodeURIComponent(q.url.split('?')[0]); if (u.endsWith('/')) u += 'index.html';
  let f = path.join(PUB, u); if (!fs.existsSync(f) && fs.existsSync(f + '.html')) f += '.html';
  const hit = f.startsWith(path.normalize(PUB)) && fs.existsSync(f) && fs.statSync(f).isFile();
  r.writeHead(hit ? 200 : 404, Object.assign({ 'Content-Type': TYPES[path.extname(hit ? f : 'x.html')] || 'application/octet-stream' }, headers));
  r.end(fs.readFileSync(hit ? f : PUB + '/404.html'));
});

(async () => {
  await new Promise((r) => srv.listen(8791, '127.0.0.1', r));
  const b = await launch();
  try {
    const g = async () => {
      const p = await b.page({ w: 390, h: 844, dpr: 1, mobile: true });
      await p.goto(S + 'evil.html');
      await p.ev(`__pinball.start(); 1`);
      await sleep(800);
      ok(await p.ev(`typeof __pwned === 'undefined'`), 'hostile game file: nothing injected runs');
      ok(!p.requests.some((u) => /^https?:|evil\.example/.test(u)), 'hostile game file: no outside requests');
      const net = await p.ev(`fetch('https://example.com/').then(() => 'sent', () => 'blocked')`);
      ok(net === 'blocked', 'exported game cannot talk to the network');
      console.log('game log', p.errors.filter((e) => !/example\.com|connect/i.test(e)).slice(0, 4));
    };
    const e = async () => {
      const p = await b.page({ w: 1280, h: 860 });
      await p.goto('http://127.0.0.1:8791/');
      ok(!p.errors.length, 'editor loads with the real headers', p.errors.slice(0, 3));
      await p.ev(`(async () => { const t = ${JSON.stringify(JSON.stringify(evil))}; const f = new File([t], 'evil.pinball.json', { type: 'application/json' }); const i = document.querySelector('input[type=file]'); const all = [...document.querySelectorAll('input[type=file]')]; const inp = all.find(x => /json|html/.test(x.accept)) || i; const d = new DataTransfer(); d.items.add(f); inp.files = d.files; inp.dispatchEvent(new Event('change', { bubbles: true })); })()`);
      await sleep(1000);
      ok(await p.ev(`typeof __pwned === 'undefined'`), 'hostile file in the editor: nothing injected runs');
      ok(await p.ev(`document.querySelector('#titleInput').value.includes('</title>')`), 'the hostile file was really loaded (title kept as text)');
      await p.ev(`document.querySelector('#modeLook').click()`);
      await sleep(500);
      ok(await p.ev(`document.querySelectorAll('[onerror]').length === 0`), 'no injected elements');
      ok(!p.requests.some((u) => /evil\.example/.test(u)), 'no outside requests');
      await p.ev(`fetch('https://example.com/').then(() => 'sent', () => 'blocked')`).then((v) => ok(v === 'blocked', 'editor cannot send data to other sites'));
      // forged messages
      await p.ev(`document.querySelector('[data-i18n="play"]').closest('button').click()`);
      await sleep(1200);
      const open = () => p.ev(`document.querySelector('#playFrame').getBoundingClientRect().width > 0`);
      ok(await open(), 'test play opens under the real headers');
      await p.ev(`window.postMessage({ type: 'pinball-exit' }, '*')`);
      await sleep(200);
      ok(await open(), 'exit message from anyone but the game is ignored');
      await p.shot(S + 'sec-play.png');
      if (p.frames.length) {
        const r = await p.frameEv(`(() => { const o = {}; try { o.parent = !!parent.document; } catch (e) { o.parent = 'blocked'; } try { o.ls = !!localStorage; } catch (e) { o.ls = 'blocked'; } o.play = typeof __pinball; o.three = !!(window.__pinball && __pinball.view); return o; })()`);
        ok(r.parent === 'blocked' && r.ls === 'blocked' && r.play === 'object', 'game frame cannot reach the editor or its saved data', r);
      } else ok(false, 'game frame attached');
      console.log('editor log', p.errors.filter((q) => !/example\.com/.test(q)).slice(0, 6));
      const nf = await b.page({ w: 600, h: 500 });
      await nf.goto('http://127.0.0.1:8791/nothing');
      ok(/404/.test(await nf.ev('document.title')), '404 page');
    };
    await Promise.all([g(), e()]);
  } finally { await b.close(); srv.close(); }
  console.log(fail ? fail + ' FAILED' : 'ALL OK');
  process.exit(fail ? 1 : 0);
})().catch((x) => { console.error(x); process.exit(1); });
