// 画面：4言語の切り替え、テーブル設定のタブ、音の選択、ゲームの一時停止・音量・表示盤、横長と縦長の配置
'use strict';
const { launch, sleep, ROOT, OUT } = require('./lib/browser.js');
let fail = 0;
const ok = (c, m, x) => { if (!c) fail++; console.log((c ? 'ok   ' : 'FAIL ') + m + (x === undefined ? '' : '  ' + JSON.stringify(x))); };
const noise = (e) => !/AudioContext|vibrate/.test(e);
// 画面に見えている文字のうち、正規表現に合うもの
const seen = (re) => `(() => { const w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT), r = []; while (w.nextNode()) { const t = w.currentNode.textContent.trim(), e = w.currentNode.parentElement; if (${re}.test(t) && e.checkVisibility() && !e.closest('script,style,option,[lang=ja],#toast')) r.push(t.slice(0, 40)); } return r; })()`;

(async () => {
  const b = await launch();
  const editor = async () => {
    const p = await b.page({ w: 1366, h: 768 });
    await p.goto(ROOT + '/public/index.html');
    await p.ev(`[...document.querySelectorAll('.tpl')][2].click()`);
    await sleep(300);
    const lang = async (l) => { await p.ev(`(() => { const s = document.querySelector('#btnLang'); s.value = '${l}'; s.dispatchEvent(new Event('change')); })()`); await sleep(100); };
    for (const l of ['zh-Hans', 'zh-Hant', 'en']) {
      await lang(l);
      let left = [];
      for (const tab of ['look', 'rules', 'sound', 'keys']) { await p.ev(`document.querySelector('[data-tab-id=${tab}]').click()`); left = left.concat(await p.ev(seen(l === 'en' ? '/[\\u3041-\\u30fa\\u4e00-\\u9fff]/' : '/[\\u3041-\\u3096\\u30a1-\\u30fa]/'))); }
      await p.ev(`document.querySelector('#btnHelp').click()`);
      left = left.concat(await p.ev(seen(l === 'en' ? '/[\\u3041-\\u30fa\\u4e00-\\u9fff]/' : '/[\\u3041-\\u3096\\u30a1-\\u30fa]/')));
      await p.ev(`document.querySelector('#helpModal [data-close]').click()`);
      left = [...new Set(left)].filter((t) => !/^(日本語|简体中文|繁體中文|Pinball Maker)/.test(t));
      ok(!left.length && (await p.ev('document.documentElement.lang')) === l, l + '：日本語が残っていない', left.slice(0, 5));
    }
    await p.reload();
    ok((await p.ev('document.documentElement.lang')) === 'en', '選んだ言語を覚えている');
    await lang('ja');
    await p.ev(`document.querySelector('[data-tab-id=sound]').click()`);
    const r = await p.ev(`(() => { const c = document.querySelector('.choice[data-v=jazz]').getBoundingClientRect(); return [c.left + 30, c.top + 15]; })()`);
    await p.click(r[0], r[1]);
    await sleep(900);
    const st = await p.ev(`(() => { const k = Object.keys(localStorage).map((q) => { try { return JSON.parse(localStorage[q]); } catch (e) { return null; } }).find((d) => d && d.objects); return { saved: k.table.music, on: document.querySelector('.choice.on').dataset.v, stop: document.querySelector('#previewStop').disabled }; })()`);
    ok(st.saved === 'jazz' && st.on === 'jazz' && !st.stop, 'BGMを選ぶと保存され、試聴が始まる', st);
    await p.ev(`document.querySelector('#previewStop').click()`);
    ok(await p.ev(`document.querySelector('#previewStop').disabled`), '試聴を止められる');
    await p.key('KeyZ', 'z', 2);
    await sleep(300);
    ok((await p.ev(`document.querySelector('.choice.on').dataset.v`)) === 'neon', 'BGMの変更を元に戻せる');
    ok(!p.errors.filter(noise).length, 'エディタにエラーなし', p.errors.filter(noise).slice(0, 3));
  };
  const phoneEditor = async () => {
    const p = await b.page({ w: 390, h: 844, dpr: 2, mobile: true });
    await p.goto(ROOT + '/public/index.html');
    await p.ev(`[...document.querySelectorAll('.tpl')][0].click()`);
    await sleep(300);
    const v = await p.ev(`(() => { const r = document.querySelector('#btnExport').getBoundingClientRect(); return { right: r.right, page: document.documentElement.scrollWidth }; })()`);
    ok(v.right <= 390 && v.page <= 390, 'スマホ幅で書き出しボタンまで収まる', v);
    await p.shot(OUT + 'ui-editor-phone.png');
  };
  const game = async (name, o, land) => {
    const p = await b.page(o);
    await p.goto(ROOT + '/public/samples/galaxy-drive.html');
    ok((await p.ev(`document.querySelector('.pb-root').classList.contains('pb-land')`)) === land, name + '：' + (land ? '表示盤を台の横に置く' : '表示盤を上に置く'));
    await p.shot(OUT + 'ui-' + name + '-title.png');
    const c = await p.ev(`(() => { const r = document.querySelector('.pb-tap').getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; })()`);
    ok(c[1] < o.h, name + '：始めるボタンが画面に収まる');
    await p.click(c[0], c[1]);
    ok((await p.ev('__pinball.mode')) === 'play' && (await p.ev('__pinball.audio.song')) === 'neon', name + '：始めるとBGMが鳴る');
    const lit = await p.ev(`(() => { const c = __pinball.dmd.buf, d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data; let n = 0; for (let i = 3; i < d.length; i += 4) if (d[i] > 60) n++; return n; })()`);
    ok(lit > 40, name + '：表示盤に得点が出ている', lit);
    await p.ev(`document.querySelector('.pb-pause').click()`);
    ok((await p.ev('__pinball.mode')) === 'paused', name + '：一時停止');
    await p.ev(`(() => { const v = document.querySelector('#pb-vol-music'); v.value = 25; v.dispatchEvent(new Event('input', { bubbles: true })); v.dispatchEvent(new Event('change', { bubbles: true })); })()`);
    ok((await p.ev('__pinball.audio.level.music')) === 0.25 && (await p.ev(`localStorage['pinball-volume']`)).startsWith('0.25'), name + '：音量を変えると保存される');
    const k = await p.ev(`(() => { const r = document.querySelector('.pb-card').getBoundingClientRect(), t = document.querySelector('.pb-title').getBoundingClientRect(); return { card: [r.left, r.top, r.right, r.bottom].map(Math.round), t: [t.left + 5, t.top + 5] }; })()`);
    ok(k.card[0] >= 0 && k.card[1] >= 0 && k.card[2] <= o.w && k.card[3] <= o.h, name + '：カードが画面に収まる', k.card);
    await p.click(k.t[0], k.t[1]);
    ok((await p.ev('__pinball.mode')) === 'paused', name + '：カードの文字に触れても再開しない');
    await p.shot(OUT + 'ui-' + name + '-pause.png');
    await p.ev(`document.querySelector('[data-act=resume]').click()`);
    ok((await p.ev('__pinball.mode')) === 'play', name + '：再開');
    await p.ev(`__pinball.gameOver(5000)`);
    ok((await p.ev('__pinball.audio.song')) === '' && /5,000/.test(await p.ev(`document.querySelector('.pb-overlay').textContent`)), name + '：終わると得点を出し、BGMを止める');
    await p.ev(`document.querySelector('.pb-snd').click()`);
    ok(!(await p.ev('__pinball.audio.enabled')), name + '：消音できる');
    ok(!p.errors.filter(noise).length, name + '：エラーなし', p.errors.filter(noise).slice(0, 3));
  };
  try {
    await Promise.all([editor(), phoneEditor(), game('phone', { w: 390, h: 844, dpr: 2, mobile: true }, false), game('small', { w: 320, h: 568, dpr: 2, mobile: true }, false)]);
    await Promise.all([game('pc', { w: 1280, h: 720 }, true), game('sideways', { w: 844, h: 390, dpr: 2, mobile: true }, true), game('tablet', { w: 768, h: 1024 }, false)]);
  } finally { await b.close(); }
  console.log(fail ? fail + ' FAILED' : 'ALL OK');
  process.exit(fail ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
