/*
 * 翻訳の抜けを調べる：node tests/i18n.js
 * editor.js の L() / P2()、templates.js の文が、すべて i18n-zh.js にあるか。{name} などの穴も同じか。
 */
'use strict';
const fs = require('fs'), path = require('path');
const pub = path.join(__dirname, '..', 'public');
const read = (p) => fs.readFileSync(path.join(pub, p), 'utf8');

const src = read('js/editor.js'), found = [], broken = [];
const re = /\b(?:L|P2)\(\s*(?=['"])/g;
let m;
while ((m = re.exec(src))) {
  let j = re.lastIndex + 1, t = '';
  while (src[j] !== "'") { if (src[j] === '\\') { t += src[j + 1] === 'n' ? '\n' : src[j + 1]; j += 2; } else t += src[j++]; }
  // 文を + で組み立てると対訳表を引けない。L('…{name}…', '…{name}…', { name }) と書く
  if (/^\s*,/.test(src.slice(j + 1))) found.push(t); else broken.push(t);
}
for (const x of read('js/templates.js').matchAll(/ja: '([^']+)'/g)) found.push(x[1]);

global.window = {};
require(path.join(pub, 'js/i18n-zh.js'));
const zh = global.window.PINBALL_ZH, all = [...new Set(found)];
const holes = (s) => (s.match(/\{\w+\}/g) || []).sort().join();
const tags = (s) => (s.match(/<[^>]+>/g) || []).join();
const missing = all.filter((k) => !zh[k]), unused = Object.keys(zh).filter((k) => !all.includes(k));
const uneven = Object.keys(zh).filter((k) => zh[k].length !== 2 || zh[k].some((v) => !v || [...new Set(holes(v).split(','))].join() !== [...new Set(holes(k).split(','))].join() || tags(v) !== tags(k)));
// 日本語だけの文字（かな）が混ざっていないか
const kana = Object.keys(zh).filter((k) => zh[k].some((v) => /[\u3041-\u3096\u30a1-\u30fa]/.test(v)));

let bad = 0;
for (const [name, list] of [['対訳がない', missing], ['使われていない対訳', unused], ['組み立て式の文', broken], ['穴やタグが合わない', uneven], ['かなが残っている', kana]]) {
  if (list.length) { bad++; console.log('NG  ' + name + '\n    ' + list.join('\n    ')); } else console.log('ok  ' + name + '：なし');
}
console.log(all.length + '文を確認');
process.exit(bad ? 1 : 0);
