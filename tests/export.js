// 背景画像を付けて保存・書き出し、書き出したゲームが動くか
'use strict';
const { launch, sleep, ROOT, OUT } = require('./lib/browser.js');
const http = require('http'), fs = require('fs'), path = require('path');
const S = OUT, PUB = ROOT + '/public', DL = path.join(OUT, 'dl');
let fail = 0;
const ok = (c, m, x) => { if (!c) fail++; console.log((c ? 'ok   ' : 'FAIL ') + m + (x === undefined ? '' : '  ' + JSON.stringify(x))); };
const headers = {};
fs.readFileSync(PUB + '/_headers', 'utf8').split(/\r?\n/).forEach((l) => { const m = /^\s+([\w-]+):\s*(.+)$/.exec(l); if (m) headers[m[1]] = m[2]; });
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json' };
const srv = http.createServer((q, r) => { let u = q.url.split('?')[0]; if (u === '/') u = '/index.html'; const f = path.join(PUB, u); const hit = fs.existsSync(f); r.writeHead(hit ? 200 : 404, Object.assign({ 'Content-Type': TYPES[path.extname(f)] || 'text/plain' }, headers)); r.end(hit ? fs.readFileSync(f) : ''); });
(async () => {
  fs.mkdirSync(DL, { recursive: true });
  for (const f of fs.readdirSync(DL)) fs.unlinkSync(path.join(DL, f));     // only files this script downloaded earlier
  await new Promise((r) => srv.listen(8792, '127.0.0.1', r));
  const b = await launch();
  try {
    const p = await b.page({ w: 1280, h: 860 });
    await p.s('Page.setDownloadBehavior', { behavior: 'allow', downloadPath: DL });
    await p.goto('http://127.0.0.1:8792/');
    await p.ev(`[...document.querySelectorAll('#tplModal button')].filter(e => /GALAXY/.test(e.textContent))[0].click()`);
    await sleep(300);
    // paint a picture and drop it on the window like a user would
    await p.ev(`(async () => { const c = document.createElement('canvas'); c.width = 900; c.height = 1400; const x = c.getContext('2d'); const g = x.createLinearGradient(0, 0, 900, 1400); g.addColorStop(0, '#0b3b66'); g.addColorStop(0.5, '#c2417a'); g.addColorStop(1, '#ffb347'); x.fillStyle = g; x.fillRect(0, 0, 900, 1400); x.fillStyle = '#fff'; for (let i = 0; i < 9; i++) { x.beginPath(); x.arc(100 + i * 90, 700 + 200 * Math.sin(i), 40, 0, 7); x.fill(); }
      const bl = await new Promise(r => c.toBlob(r, 'image/png')); const f = new File([bl], 'bg.png', { type: 'image/png' }); const d = new DataTransfer(); d.items.add(f); window.dispatchEvent(new DragEvent('drop', { dataTransfer: d, bubbles: true, cancelable: true })); })()`);
    await sleep(1500);
    await p.ev(`document.querySelector('#modeLook').click()`);
    await sleep(1500);
    await p.shot(S + 'x-bg.png');
    const btn = (re) => p.ev(`(() => { const b = [...document.querySelectorAll('header button, .topbar button, button')].filter(b => ${re}.test(b.textContent) && b.offsetParent)[0]; b.click(); return b.textContent.trim(); })()`);
    console.log(await btn('/^\\s*保存/'));
    await sleep(700);
    console.log(await btn('/HTML書き出し/'));
    await sleep(1500);
    await p.shot(S + 'x-export.png');
    let files = fs.readdirSync(DL);
    if (!files.some((f) => /\.html$/.test(f))) {      // an export dialog may ask first
      await p.ev(`(() => { const b = [...document.querySelectorAll('.modal button, [role=dialog] button')].filter(b => b.offsetParent && /ダウンロード|書き出/.test(b.textContent))[0]; if (b) b.click(); return !!b; })()`);
      await sleep(1500);
      files = fs.readdirSync(DL);
    }
    console.log(files.map((f) => f + ' ' + fs.statSync(path.join(DL, f)).size));
    const html = files.find((f) => /\.html$/.test(f)), json = files.find((f) => /\.json$/.test(f));
    ok(!!html && !!json, 'save and export both download');
    ok(!p.errors.length, 'no errors in the editor', p.errors.slice(0, 4));
    const pj = JSON.parse(fs.readFileSync(path.join(DL, json), 'utf8'));
    ok(/^data:image\//.test(pj.table.bgImage) && pj.table.view === '3d', 'the picture and the 3D setting are saved');
    const g = await b.page({ w: 390, h: 844, dpr: 2, mobile: true });
    await g.goto(path.join(DL, html));
    await g.ev(`__pinball.start(); __pinball.hideHints(); 1`);
    await sleep(900);
    ok(await g.ev(`!!__pinball.view && !!__pinball.view.bgImage`), 'exported game starts in 3D with the picture');
    ok(!g.errors.filter((e) => !/AudioContext|vibrate/.test(e)).length, 'no errors in the game', g.errors.slice(0, 3));
    await g.shot(S + 'x-game.png');
  } finally { await b.close(); srv.close(); }
  console.log(fail ? fail + ' FAILED' : 'ALL OK');
  process.exit(fail ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
