// 書き出したゲーム：node tests/play.js play|nogl|weak|misc（スマホのタッチ操作／立体が使えない端末／遅い端末／以前の作品と英語）
'use strict';
const { launch, sleep, ROOT, OUT } = require('./lib/browser.js');
const fs = require('fs');
const S = OUT, G = ROOT + '/public/samples/galaxy-drive.html';
let fail = 0;
const ok = (c, m, x) => { if (!c) fail++; console.log((c ? 'ok   ' : 'FAIL ') + m + (x === undefined ? '' : '  ' + JSON.stringify(x))); };
const FPS = (s) => `new Promise(r => { let n = 0, a = performance.now(); const f = () => { n++; const t = performance.now() - a; t < ${s * 1000} ? requestAnimationFrame(f) : r(Math.round(n / t * 1000)); }; requestAnimationFrame(f); })`;
const parts = {
  async play() {
    const b = await launch();
    try {
      const p = await b.page({ w: 390, h: 844, dpr: 3, mobile: true });
      await p.goto(G);
      // real touches: tap start, hold to launch, flip
      const touch = async (x, y, ms) => { await p.s('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y }] }); await sleep(ms); await p.s('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }); };
      const c = await p.ev(`(() => { const e = document.querySelector('.pb-tap').getBoundingClientRect(); return [e.left + e.width / 2, e.top + e.height / 2]; })()`);
      await touch(c[0], c[1], 40);
      await sleep(300);
      ok(await p.ev(`__pinball.mode === 'play' && !!__pinball.view`), 'touch starts a 3D game');
      await p.s('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: 300, y: 700 }] });
      await sleep(600);
      await p.shot(S + 'p-charge.png');
      await p.s('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
      await sleep(1100);
      ok(await p.ev(`__pinball.sim.ball && __pinball.sim.ball.y < 700`), 'hold and release launches the ball');
      await p.s('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: 60, y: 700 }] });
      await sleep(120);
      ok(await p.ev(`(() => { const f = __pinball.sim.flippers[0]; return Math.abs(f.ang - f.rest) > 0.3; })()`), 'touch on the left raises the left flipper');
      await p.s('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
      const fps = await p.ev(FPS(3));
      ok(fps > 50, 'smooth on this PC at phone size x3', fps);
      // force a hit and see the popup drawn at the projected place
      await p.ev(`(() => { const g = __pinball, s = g.sim, o = g.project.objects.filter(o => o.type === 'bumper')[0]; s.state = 'play'; s.ball = s.ball || { launched: true }; s.ball.held = null; s.ball.x = o.x + o.r + 14; s.ball.y = o.y; s.ball.vx = -500; s.ball.vy = 0; })()`);
      await sleep(130);
      await p.shot(S + 'p-hit.png');
      ok(await p.ev(`__pinball.sim.score > 0`), 'bumper scores');
      p.errors = p.errors.filter((e) => !/AudioContext/.test(e)); ok(!p.errors.length && !p.requests.some((u) => /^https?:/.test(u)), 'no errors, no outside requests', p.errors.slice(0, 3));
      // context loss
      await p.ev(`(() => { window.__x = __pinball.view.gl.getExtension('WEBGL_lose_context'); __x.loseContext(); })()`);
      await sleep(300);
      await p.ev(`__x.restoreContext()`);
      await sleep(600);
      const px = await p.ev(`(() => { const v = __pinball.view, gl = v.gl; const a = new Uint8Array(4); __pinball.mode = 'pause'; __pinball.draw(0.016); gl.readPixels(gl.drawingBufferWidth >> 1, gl.drawingBufferHeight >> 1, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, a); return { lost: v.lost, a: [...a], err: gl.getError() }; })()`);
      ok(!px.lost && px.a[0] + px.a[1] + px.a[2] > 20 && !px.err, 'recovers when the browser drops the 3D context', px);
      await p.shot(S + 'p-restored.png');
    } finally { await b.close(); }
  },
  async nogl() {
    const b = await launch(['--disable-3d-apis']);
    try {
      const p = await b.page({ w: 390, h: 844, dpr: 1, mobile: true });
      await p.goto(G);
      await p.ev(`__pinball.start(); 1`);
      await sleep(500);
      ok(await p.ev(`!__pinball.view && __pinball.mode === 'play'`), 'no WebGL: falls back to the flat view and plays');
      await p.shot(S + 'p-nogl.png');
      const q = await b.page({ w: 1280, h: 860 });
      await q.goto(ROOT + '/public/index.html');
      await q.ev(`[...document.querySelectorAll('#tplModal button')].filter(e => /GALAXY/.test(e.textContent))[0].click(); document.querySelector('#modeLook').click()`);
      await sleep(500);
      ok(await q.ev(`document.querySelector('#stage3d').hidden && /立体表示が使えない/.test(document.querySelector('#lookPanel').textContent)`), 'no WebGL: the editor explains and shows the flat look');
      await q.shot(S + 'p-nogl-ed.png');
      console.log('log', p.errors.concat(q.errors).filter((e) => !/WebGL|vibrate/.test(e)).slice(0, 4));
    } finally { await b.close(); }
  },
  async weak() {
    const b = await launch(['--use-angle=swiftshader', '--enable-unsafe-swiftshader']);
    try {
      const p = await b.page({ w: 390, h: 844, dpr: 2, mobile: true });
      await p.goto(G);
      await p.ev(`__pinball.start(); 1`);
      const f0 = await p.ev(FPS(1.2));
      await sleep(7000);
      const f1 = await p.ev(FPS(2));
      const q = await p.ev(`({ q: __pinball.view && __pinball.view.quality, dpr: __pinball.view && __pinball.view.dpr })`);
      console.log('software rendering fps', f0, '->', f1, JSON.stringify(q), p.errors.slice(0, 3));
      ok((q.q >= 1 || !(await p.ev('!!__pinball.view'))) && f1 >= f0, 'slow device: quality steps down and gets faster');
      await p.shot(S + 'p-weak.png');
    } finally { await b.close(); }
  },
  async misc() {
    const b = await launch();
    try {
      const old = JSON.parse(fs.readFileSync(ROOT + '/public/samples/galaxy-drive.pinball.json', 'utf8'));
      delete old.table.view; delete old.table.camTilt; delete old.table.relief; delete old.table.camFollow; old.objects.forEach((o) => { delete o.tall; });
      const p = await b.page({ w: 1280, h: 860 });
      await p.goto(ROOT + '/public/index.html');
      await p.ev(`(async () => { const f = new File([${JSON.stringify(JSON.stringify(old))}], 'old.pinball.json', { type: 'application/json' }); const inp = [...document.querySelectorAll('input[type=file]')].find(x => /json|html/.test(x.accept)); const d = new DataTransfer(); d.items.add(f); inp.files = d.files; inp.dispatchEvent(new Event('change', { bubbles: true })); })()`);
      await sleep(600);
      const o = await p.ev(`(() => { const s = [...document.querySelectorAll('.seg button.on')].map(b => b.textContent); return s; })()`);
      ok(o.some((t) => /平面/.test(t)), 'a project from before keeps its flat look', o);
      // English
      await p.ev(`(() => { const s = document.querySelector('#btnLang'); s.value = 'en'; s.dispatchEvent(new Event('change')); document.querySelector('#modeLook').click(); })()`);
      await sleep(300);
      await p.ev(`[...document.querySelectorAll('#lookPanel button')].filter(b => b.textContent === '3D')[0].click()`);
      await sleep(2800);
      const jp = await p.ev(`(() => { const w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT), r = []; while (w.nextNode()) { const t = w.currentNode.textContent.trim(), e = w.currentNode.parentElement; if (/[ぁ-んァ-ヶ一-龠]/.test(t) && e.offsetParent && !e.closest('script,style')) r.push(t.slice(0, 30)); } return r; })()`);
      ok(jp.every((t) => /日本語/.test(t)), 'no Japanese left in the English UI', jp.slice(0, 6));
      await p.shot(S + 'p-en.png');
      ok(!p.errors.length, 'no errors', p.errors.slice(0, 3));
    } finally { await b.close(); }
  },
};
(async () => { await parts[process.argv[2]](); console.log(fail ? fail + ' FAILED' : 'ALL OK'); process.exit(fail ? 1 : 0); })().catch((e) => { console.error(e); process.exit(1); });
