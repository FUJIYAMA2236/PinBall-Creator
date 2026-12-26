/*
 * 画面なしで調べるルールと物理：node tests/rules.js
 * 台揺らし・TILT、ボットによる連続プレイ、書き出しと読み戻し、以前の作品の開き方、言語の判定。
 */
'use strict';
const fs = require('fs'), vm = require('vm'), path = require('path');
const pub = path.join(__dirname, '..', 'public'), read = (p) => fs.readFileSync(path.join(pub, p), 'utf8');
const ctx = { window: {}, console, Math, performance: { now: () => Date.now() } };
vm.createContext(ctx);
vm.runInContext(read('js/engine.js'), ctx);
vm.runInContext(read('js/templates.js'), ctx);
const E = ctx.window.PinballEngine, TPL = ctx.window.PINBALL_TEMPLATES;
let fail = 0;
const ok = (c, m, x) => { if (!c) fail++; console.log((c ? 'ok   ' : 'FAIL ') + m + (x === undefined ? '' : '  ' + JSON.stringify(x))); };

// ---- 台揺らしとTILT
{
  const proj = E.normalizeProject(TPL[0].project), sim = new E.Sim(proj, () => {});
  const run = (s) => { for (let i = 0; i < s * 60; i++) sim.update(1 / 60); };
  const launch = () => { if (sim.ballOnPlunger()) { sim.input.plunger = true; run(0.8); sim.input.plunger = false; run(1.2); } };
  sim.newGame(); run(0.5); launch();
  for (let i = 0; i < 5; i++) { sim.nudge(0, -1); run(1.2); }
  ok(sim.warnings === 0 && !sim.tilted, '間をあけて揺らしても警告は出ない');
  run(3); launch();
  for (let i = 0; i < 12 && !sim.tilted; i++) { launch(); sim.nudge(0.6, -0.8); run(0.15); }
  ok(sim.tilted, '続けて揺らすとTILT');
  const score = sim.score;
  sim.input.left = sim.input.right = true; run(0.3);
  ok(sim.flippers.every((f) => Math.abs(f.ang - f.rest) < 1e-6) && !sim.nudge(0, -1), 'TILT中はフリッパーも台揺らしも効かない');
  ok(sim.score === score, 'TILT中は得点が入らない');
  const off = new E.Sim(E.normalizeProject(Object.assign({}, proj, { table: Object.assign({}, proj.table, { nudge: false }) })));
  off.newGame();
  ok(!off.nudge(0, -1), '台揺らしを切った台は揺れない');
}

// ---- ボットが各ひな形を遊ぶ（打ち上がるか・台の外へ抜けないか・はまり続けないか・必ず終わるか）
for (const tpl of TPL) {
  const proj = E.normalizeProject(tpl.project);
  let out = 0, stuck = 0, balls = 0, top = 0, ended = 0, total = 0;
  const GAMES = 12;
  for (let g = 0; g < GAMES; g++) {
    const sim = new E.Sim(proj, (t, d) => { if (t === 'msg' && d.text === 'OUT!') out++; if (t === 'msg' && d.text === 'NUDGE!') stuck++; });
    sim.newGame();
    let t = 0, L = 0, R = 0, charge = 0, minY = 1e9;
    while (sim.state === 'play' && t < 900) {
      const b = sim.ball;
      sim.input.plunger = false;
      if (b) {
        minY = Math.min(minY, b.y);
        if (sim.ballOnPlunger()) { charge += 1 / 60; sim.input.plunger = charge < 0.5 + Math.random() * 0.5; if (!sim.input.plunger) charge = 0; }
        if (b.y > 800 && b.y < 960 && b.vy > -50 && Math.random() < 0.25) { if (b.x < 250 && b.x > 120 && L <= 0) L = 0.2; if (b.x > 270 && b.x < 400 && R <= 0) R = 0.2; }
      } else if (minY < 1e9) { balls++; if (minY < 150) top++; minY = 1e9; charge = 0; }
      sim.input.left = L > 0; sim.input.right = R > 0; L -= 1 / 60; R -= 1 / 60;
      sim.update(1 / 60);
      t += 1 / 60;
    }
    if (sim.state === 'over') ended++;
    total += sim.score;
  }
  ok(ended === GAMES && out === 0 && top >= balls * 0.8, 'ボット：' + tpl.id, { ended, out, stuck, top: top + '/' + balls, avg: Math.round(total / GAMES) });
}

// ---- 書き出したHTMLと読み戻し
{
  const html = read('samples/galaxy-drive.html'), json = JSON.parse(read('samples/galaxy-drive.pinball.json'));
  ok(JSON.stringify(E.extractProjectFromHTML(html)) === JSON.stringify(E.normalizeProject(json)), '書き出したHTMLから同じ作品を取り出せる');
  const c2 = { console };
  vm.createContext(c2);
  vm.runInContext(html.split('<script>\n')[1].split('\ncreatePinballEngine().boot')[0] + '\nthis.E2 = createPinballEngine();', c2);
  ok(typeof c2.E2.boot === 'function', '埋め込まれたエンジンが動く');
  ok(html.includes('MIT License'), '書き出したHTMLにライセンス表記がある');
  const cur = vm.runInContext('createPinballEngine.toString()', ctx);
  ok(html.includes(cur), 'samples/ が今のエンジンで作られている（違うなら node tools/build-samples.js）');
}

// ---- 以前の作品は、作ったときのまま開く
{
  const old = JSON.parse(JSON.stringify(TPL[0].project));
  ['view', 'camTilt', 'camFollow', 'relief', 'music', 'sfx'].forEach((k) => delete old.table[k]);
  const p = E.normalizeProject(old);
  ok(p.table.view === '2d' && p.table.music === 'none', '以前の作品は平面・BGMなしのまま');
  const bad = E.normalizeProject({ table: { music: '<img>', sfx: 'constructor', lang: 'zh', balls: 1e9 }, objects: [{ type: 'spinner' }, { type: 'bumper', x: 1, y: 1 }] });
  ok(bad.table.music === 'none' && bad.table.sfx === 'modern' && bad.table.lang === 'auto' && bad.table.balls <= 99 && bad.objects.length === 1, 'おかしな値は既定値に直し、知らないパーツは捨てる');
}

// ---- 言語
{
  const want = { 'ja-JP': 'ja', 'en-US': 'en', 'zh-CN': 'zh-Hans', 'zh-SG': 'zh-Hans', zh: 'zh-Hans', 'zh-TW': 'zh-Hant', 'zh-HK': 'zh-Hant', 'zh-Hant-TW': 'zh-Hant', 'fr-FR': 'en', '': 'en' };
  ok(Object.keys(want).every((k) => E.matchLang(k) === want[k]), 'ブラウザの言語から表示言語を選ぶ');
}
console.log(fail ? fail + ' FAILED' : 'ALL OK');
process.exit(fail ? 1 : 0);
