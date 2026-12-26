// 音：スピーカーには出さず、波形に書き出して音量・音割れ・無音を調べる
const { launch, ROOT } = require('./lib/browser.js');
const fs = require('fs');
(async () => {
  const b = await launch(), p = await b.page({ w: 400, h: 300 });
  const src = fs.readFileSync(ROOT + '/public/js/engine.js', 'utf8');
  await p.ev(src + ';0');
  const r = await p.ev(`(async () => {
    const E = createPinballEngine(), R = [], SR = 44100, db = (x) => +(20 * Math.log10(Math.max(x, 1e-6))).toFixed(1);
    const stat = (buf, from, to) => { let pk = 0, s = 0, n = 0, bad = 0; for (let c = 0; c < buf.numberOfChannels; c++) { const d = buf.getChannelData(c); for (let i = from | 0; i < Math.min(d.length, to); i++) { const v = d[i]; if (!isFinite(v)) bad++; pk = Math.max(pk, Math.abs(v)); s += v * v; n++; } } return { pk: db(pk), rms: db(Math.sqrt(s / n)), bad }; };
    const songs = ['neon', 'arcade', 'rock', 'jazz', 'space', 'matsuri'];
    await Promise.all(songs.flatMap((m) => [0, 1, 2].map(async (en) => {
      const c = new OfflineAudioContext(2, SR * 7, SR), a = E.makeAudio(true); a.attach(c); a.music(m, en); a.pump(7);
      const buf = await c.startRendering(), w = []; for (let k = 0; k < 3; k++) w.push(stat(buf, SR * 2 * k, SR * 2 * (k + 1)).rms);
      R.push('BGM ' + m + en + ' ' + JSON.stringify(stat(buf, 0, 1e9)) + ' / 2s: ' + w.join(' '));
    })));
    const common = ['flip', 'flipback', 'wall', 'post', 'launch', 'drain', 'save', 'start', 'over', 'record', 'up', 'nudge', 'warning', 'tilt', 'tick'];
    for (const kit of ['modern', 'classic', 'retro']) for (const n of ['bumper', 'sling', 'target', 'drop', 'roll', 'hole', 'kick', 'reset', 'bonus'].concat(kit === 'modern' ? common : [])) {
      const c = new OfflineAudioContext(2, SR * 2, SR), a = E.makeAudio(true); a.attach(c); a.setKit(kit); c.suspend(0.2).then(() => { a.play(n, n === 'launch' ? 1 : 900, 0.5); c.resume(); });
      const buf = await c.startRendering(), s = stat(buf, 0, 1e9);
      R.push('SFX ' + kit + ' ' + n + ' peak ' + s.pk + ' rms0.2s ' + stat(buf, SR * 0.2, SR * 0.4).rms + ' bad ' + s.bad);
    }
    { const c = new OfflineAudioContext(2, SR * 2, SR), a = E.makeAudio(false); a.attach(c); a.music('neon'); a.play('bumper'); a.pump(2); R.push('MUTED ' + JSON.stringify(stat(await c.startRendering(), 0, 1e9))); }
    { const c = new OfflineAudioContext(2, SR * 4, SR), a = E.makeAudio(true); a.attach(c); a.music('rock', 2); a.pump(4); for (const n of ['bumper', 'kick', 'bonus', 'nudge', 'drop', 'flip', 'sling']) a.play(n, 1500); R.push('ALL AT ONCE ' + JSON.stringify(stat(await c.startRendering(), 0, 1e9))); }
    return R.sort().join('\\n');
  })()`);
  console.log(r);
  await b.close();
  // 合否：音割れ・壊れた値がない／曲どうしの音量の差が小さい／効果音が聞こえる大きさ／消音で無音
  let fail = 0;
  const ok = (c, m) => { if (!c) fail++; console.log((c ? 'ok   ' : 'FAIL ') + m); };
  const L = r.split('\n'), n = (l, re) => Number(re.exec(l)[1]);
  const bgm = L.filter((l) => /^BGM/.test(l)), sfx = L.filter((l) => /^SFX/.test(l)), mid = bgm.filter((l) => /^BGM \w+1 /.test(l)).map((l) => n(l, /"rms":(-?[\d.]+)/));
  ok(bgm.length === 18 && sfx.length === 42, '全部の曲と効果音を調べた');
  ok(L.every((l) => /"bad":0|bad 0$/.test(l)), '壊れた値がない');
  ok(L.filter((l) => /"pk"/.test(l)).every((l) => n(l, /"pk":(-?[\d.]+)/) < -1), '音割れしない（最大でも -1dB 未満）');
  ok(Math.max(...mid) - Math.min(...mid) <= 3, '曲どうしの音量の差が 3dB 以内：' + (Math.max(...mid) - Math.min(...mid)).toFixed(1));
  ok(sfx.filter((l) => !/tick|flipback|reset|wall|post/.test(l)).every((l) => n(l, /peak (-?[\d.]+)/) > -16), '主な効果音が聞こえる大きさ');
  ok(/"pk":-120/.test(L.find((l) => /^MUTED/.test(l))), '消音すると完全に無音');
  ok(!p.errors.length, 'エラーなし ' + p.errors.slice(0, 3));
  console.log(fail ? fail + ' FAILED' : 'ALL OK');
  process.exit(fail ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
