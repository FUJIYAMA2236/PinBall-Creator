// エディタの外観モード（立体のまま選ぶ・動かす・視点を回す・テストプレイ）
'use strict';
const { launch, sleep, ROOT, OUT } = require('./lib/browser.js');
const S = OUT;
let fail = 0;
const ok = (c, m, x) => { if (!c) fail++; console.log((c ? 'ok   ' : 'FAIL ') + m + (x === undefined ? '' : '  ' + JSON.stringify(x))); };
(async () => {
  const b = await launch();
  try {
    const p = await b.page({ w: 1400, h: 900, dpr: 1 });
    await p.goto(ROOT + '/public/index.html');
    await p.ev(`[...document.querySelectorAll('#tplModal button')].filter(e => /GALAXY/.test(e.textContent))[0].click()`);
    await sleep(3200);
    const saved = () => p.ev(`(() => { const k = Object.keys(localStorage).filter(k => /auto|project|pinball/i.test(k)); for (const q of k) { try { const d = JSON.parse(localStorage[q]); const z = d.project || d; if (z.objects) return z; } catch (e) {} } return null; })()`);
    const status = () => p.ev(`document.querySelector('#status').textContent`);
    // hook the view so positions can be computed from outside
    await p.ev(`(() => { const V = PinballEngine.View3D.prototype, r = V.render; V.render = function (f) { window.__v = this; return r.call(this, f); }; })()`);
    await p.key('KeyV', 'v');
    await sleep(500);
    ok(await p.ev(`!document.querySelector('#stage3d').hidden && document.querySelector('#modeLook').classList.contains('on')`), 'V opens the 3D look');
    const R = await p.ev(`(() => { const r = document.querySelector('#stage').getBoundingClientRect(); return { x: r.left, y: r.top }; })()`);
    const at = async (x, y, z) => { await p.ev(`new Promise((r) => { let n = 0; const f = () => (++n < 4 ? requestAnimationFrame(f) : r(1)); f(); })`); /* 視点の変更が描画に反映されてから測る */ const q = await p.ev(`__v.project(${x}, ${y}, ${z || 0})`); return { x: q.x + R.x, y: q.y + R.y }; };
    const pr0 = await saved();
    ok(!!pr0, 'autosave found');
    const bm = pr0.objects.filter((o) => o.type === 'bumper')[2];
    // click on the top of the cap (height), not on the foot
    let c = await at(bm.x, bm.y, 34);
    await p.click(c.x, c.y);
    ok(/バンパー/.test(await status()), 'click on the cap selects the bumper', await status());
    await p.shot(S + 'e2-sel.png');
    // drag it
    const a = await at(bm.x, bm.y), d = await at(bm.x + 40, bm.y + 60);
    await p.drag(a.x, a.y, d.x, d.y);
    await sleep(1200);
    let m = (await saved()).objects.find((o) => o.id === bm.id);
    ok(Math.abs(m.x - bm.x - 40) <= 6 && Math.abs(m.y - bm.y - 60) <= 6, 'drag moves it on the table', [m.x - bm.x, m.y - bm.y]);
    await p.key('KeyZ', 'z', 2);
    await sleep(1200);
    m = (await saved()).objects.find((o) => o.id === bm.id);
    ok(m.x === bm.x && m.y === bm.y, 'undo restores it');
    // handles: drag a wall end
    const wl = pr0.objects.filter((o) => o.type === 'wall' && Math.hypot(o.x2 - o.x1, o.y2 - o.y1) > 60)[2];
    c = await at((wl.x1 + wl.x2) / 2, (wl.y1 + wl.y2) / 2, 13);
    await p.click(c.x, c.y);
    ok(/壁/.test(await status()), 'click selects a wall', await status());
    await p.key('Escape', 'Escape');
    // orbit on empty space
    const e = await at(200, 560);
    await p.drag(e.x, e.y, e.x + 120, e.y - 40);
    let cam = await p.ev(`Object.assign({}, __v.cam)`);
    ok(Math.abs(cam.yaw) > 20 && cam.tilt > 5, 'dragging empty space turns the camera', cam);
    await p.shot(S + 'e2-orbit.png');
    // pick still works while turned
    c = await at(bm.x, bm.y, 20);
    await p.click(c.x, c.y);
    ok(/バンパー/.test(await status()), 'picking works in a turned view');
    await p.key('Escape', 'Escape');
    // wheel zoom keeps the point
    const before = await p.ev(`__v.unproject(${e.x - R.x}, ${e.y - R.y}, 0)`);
    await p.mouse('mouseWheel', e.x, e.y, { deltaX: 0, deltaY: -240 }); await sleep(400);
    await sleep(120);
    const after = await p.ev(`(() => { const q = __v.unproject(${e.x - R.x}, ${e.y - R.y}, 0); return { x: q.x, y: q.y, z: __v.cam.zoom }; })()`);
    ok(after.z > 1.05 && Math.hypot(before.x - after.x, before.y - after.y) < 3, 'wheel zooms around the pointer', after);
    // reset
    await p.ev(`[...document.querySelectorAll('#lookPanel button')].pop().click()`);
    await sleep(100);
    cam = await p.ev(`Object.assign({}, __v.cam)`);
    ok(cam.yaw === 0 && cam.zoom === 1, 'reset view');
    // drop from the palette
    const n0 = (await saved()).objects.length;
    const pal = await p.ev(`(() => { const q = [...document.querySelectorAll('#parts .part')].filter(e => e.textContent.trim() === 'ポスト')[0]; const r = q.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; })()`);
    const to = await at(270, 560);
    await p.drag(pal.x, pal.y, to.x, to.y);
    await sleep(1200);
    let pr = await saved();
    const last = pr.objects[pr.objects.length - 1];
    ok(pr.objects.length === n0 + 1 && last.type === 'post' && Math.hypot(last.x - 270, last.y - 560) < 8, 'palette part drops at the pointer', [last.type, last.x, last.y]);
    await p.key('Delete', 'Delete');
    // tilt slider & 2D switch
    await p.ev(`(() => { const r = document.querySelector('#lookPanel input[type=range]'); r.value = 55; r.dispatchEvent(new Event('input', { bubbles: true })); r.dispatchEvent(new Event('change', { bubbles: true })); })()`);
    await sleep(1200);
    ok((await saved()).table.camTilt === 55, 'camera tilt is saved');
    await p.shot(S + 'e2-tilt.png');
    await p.ev(`[...document.querySelectorAll('#lookPanel button')].filter(b => /2D/.test(b.textContent))[0].click()`);
    await sleep(1200);
    ok((await saved()).table.view === '2d' && await p.ev(`document.querySelector('#stage3d').hidden`), 'switch to flat');
    await p.shot(S + 'e2-flat.png');
    await p.key('KeyZ', 'z', 2);
    await sleep(700);
    ok(await p.ev(`!document.querySelector('#stage3d').hidden`), 'undo returns to 3D');
    await p.key('KeyV', 'v');
    await sleep(200);
    ok(await p.ev(`document.querySelector('#stage3d').hidden && document.querySelector('#lookPanel').hidden`), 'V returns to editing');
    // rebuild cost
    const cost = await p.ev(`(() => { const p = PinballEngine.normalizeProject(${JSON.stringify(pr0)}); const v = __v; const t = []; for (let i = 0; i < 12; i++) { p.objects[5].x += 1; if (p.objects[5].x1 !== undefined) p.objects[5].x1 += 1; const a = performance.now(); v.setProject(p); v.gl.finish(); t.push(performance.now() - a); } return t.map(q => Math.round(q)); })()`);
    console.log('rebuild ms', cost);
    // test play
    await p.ev(`document.querySelector('#btnPlay, #playBtn, [data-i18n="play"]').click()`);
    await sleep(1500);
    await p.shot(S + 'e2-play.png');
    ok(await p.ev(`(() => { try { return !document.querySelector('#playFrame').contentDocument; } catch (e) { return true; } })()`), 'test play frame is isolated from the editor');
    await sleep(300);
    // keyboard reaches the game through the parent
    await p.ev(`document.activeElement && document.activeElement.blur && document.activeElement.blur()`);
    await p.s('Input.dispatchKeyEvent', { type: 'keyDown', code: 'Space', key: ' ' });
    await sleep(900);
    await p.shot(S + 'e2-charge.png');
    await p.s('Input.dispatchKeyEvent', { type: 'keyUp', code: 'Space', key: ' ' });
    await sleep(900);
    await p.shot(S + 'e2-launched.png');
    await p.key('Escape', 'Escape');
    await sleep(300);
    ok(await p.ev(`getComputedStyle(document.querySelector('#playModal, .play-modal') || document.querySelector('#playFrame')).display === 'none' || document.querySelector('#playFrame').getBoundingClientRect().width === 0`), 'Esc closes test play');
    console.log('errors', p.errors.slice(0, 8));
    if (p.errors.length) fail++;
  } finally { await b.close(); }
  console.log(fail ? fail + ' FAILED' : 'ALL OK');
  process.exit(fail ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
