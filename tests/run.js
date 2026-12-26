/*
 * テストをまとめて実行：node tests/run.js [名前の一部]
 * 互いに関係しないので4つずつ並べて走らせる。遅い端末の試験（play weak）はCPUを使い切るので、最後に単独で。
 */
'use strict';
const { spawn } = require('child_process');
const path = require('path');

const all = [['i18n.js'], ['rules.js'], ['look.js'], ['ui.js'], ['play.js', 'play'], ['play.js', 'nogl'], ['play.js', 'misc'], ['export.js'], ['security.js'], ['sound.js']];
const alone = [['play.js', 'weak']];
const want = process.argv[2], pick = (l) => l.filter((t) => !want || t.join(' ').includes(want));

const run = (t) => new Promise((res) => {
  const p = spawn(process.execPath, [path.join(__dirname, t[0]), ...t.slice(1)], { cwd: path.join(__dirname, '..') });
  let out = '';
  const timer = setTimeout(() => { out += '\n時間切れ（120秒）'; p.kill(); }, 120000);
  p.stdout.on('data', (d) => { out += d; });
  p.stderr.on('data', (d) => { out += d; });
  p.on('close', (code) => {
    clearTimeout(timer);
    console.log((code === 0 ? 'OK   ' : 'NG   ') + t.join(' '));
    if (code !== 0) console.log(out.split('\n').map((l) => '     ' + l).join('\n'));
    res(code === 0);
  });
});
(async () => {
  const queue = pick(all), ok = [];
  await Promise.all([0, 1, 2, 3].map(async () => { while (queue.length) ok.push(await run(queue.shift())); }));
  for (const t of pick(alone)) ok.push(await run(t));
  const bad = ok.filter((x) => !x).length;
  console.log(bad ? bad + '件の失敗' : 'すべて合格（' + ok.length + '件）');
  process.exit(bad ? 1 : 0);
})();
