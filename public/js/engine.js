/*
 * ピンボールメーカー ゲームエンジン
 * ------------------------------------------------------------------
 * 物理演算・描画・入力（タッチ / キーボード）・サウンドをこの1つの関数に収めています。
 *
 * エディタの「HTML書き出し」は createPinballEngine.toString() をそのまま
 * 書き出しHTMLへ埋め込みます。そのため:
 *   - この関数の外側にあるものへ依存しないこと
 *   - scriptタグを閉じる文字列は <\/script> のようにエスケープして書くこと
 *   - 下のライセンス表記は関数の中に置く（書き出したゲームにも必ず含まれるように）
 */
function createPinballEngine() {
  /*!
   * Pinball Maker engine
   * Copyright (c) 2026 FUJIYAMA2236
   *
   * Permission is hereby granted, free of charge, to any person obtaining a copy
   * of this software and associated documentation files (the "Software"), to deal
   * in the Software without restriction, including without limitation the rights
   * to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
   * copies of the Software, and to permit persons to whom the Software is
   * furnished to do so, subject to the following conditions:
   *
   * The above copyright notice and this permission notice shall be included in all
   * copies or substantial portions of the Software.
   *
   * THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
   * IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
   * FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
   * AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
   * LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
   * OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
   * SOFTWARE.
   */
  'use strict';

  const VERSION = 1;
  const DEG = Math.PI / 180;
  const STEP = 1 / 600;        // 物理演算の固定ステップ（秒）
  const MAX_SPEED = 3200;      // ボールの最高速度
  const GRAVITY = 1500;        // 重力 1.0 のときの加速度
  const PLUNGER_TRAVEL = 28;   // 発射台を引ける距離
  const NUDGE_SPEED = 320;     // 台を揺らしたときにボールへ加わる速さ
  const FONT = 'system-ui,-apple-system,"Hiragino Sans","Noto Sans JP","Yu Gothic UI","Meiryo",sans-serif';

  // ================================================================
  //  データ形式（プロジェクト）
  // ================================================================
  const TABLE_DEFAULTS = {
    width: 560, height: 1000, mirrorX: 280,
    bg1: '#0a0f2e', bg2: '#1d0b3d', pattern: 'stars',
    wallColor: '#4de8ff', ballColor: '#eef2ff',
    balls: 3, gravity: 1, ballSave: 2, ballSize: 12,
    // 背景画像（data URL）。bgArea: 'frame' は外枠の内側だけ / 'table' はテーブル全体
    // bgBase は画像の後ろに敷く色（'' なら背景のグラデーションが透ける）
    bgImage: '', bgFit: 'cover', bgAlpha: 0.8, bgArea: 'frame', bgZoom: 1, bgX: 0, bgY: 0, bgBase: '',
    nudge: true, shake: true, tilt: true, tiltWarnings: 2, // 台揺らし・TILT
    // パソコンのキー割り当て（KeyboardEvent.code をスペース区切りで並べる）
    keysLeft: 'KeyZ ArrowLeft ShiftLeft', keysRight: 'Slash ArrowRight ShiftRight', keysLaunch: 'Space Enter ArrowDown',
    keysNudgeL: 'KeyX', keysNudgeR: 'Period', keysNudgeUp: 'ArrowUp',
    lang: 'auto',                                          // ゲーム画面の言語: auto / ja / en / zh-Hans / zh-Hant
    // 音：曲（none ならBGMなし）と効果音の種類。この項目がない以前の作品は、曲なしのまま開く
    music: 'none', sfx: 'modern',
    // 見た目：'3d' 立体 / '2d' 平面。この項目がない以前の作品は、作ったときの見た目（平面）のまま開く
    view: '2d', camTilt: 36, camFollow: true, relief: 1,   // カメラの傾き（度）・ボールをゆるく追う・部品の高さ（倍率）
  };

  const OBJECT_DEFAULTS = {
    wall:       { x1: 0, y1: 0, x2: 120, y2: 0, thick: 5, color: '', bounce: 0.45, tall: 1 },  // tall：立体表示での高さ（倍率）
    curve:      { x1: 0, y1: 0, cx: 60, cy: -60, x2: 120, y2: 0, thick: 5, color: '', bounce: 0.45, tall: 1 },
    bumper:     { x: 0, y: 0, r: 28, color: '#ff3d81', score: 100, power: 620, tall: 1 },
    slingshot:  { x1: 0, y1: 0, x2: 55, y2: 110, x3: 0, y3: 90, color: '#36e0ff', score: 10, power: 560, tall: 1 },
    // side は形（どちら向きか）、button は動かすボタン（'auto' なら side と同じ）
    flipper:    { x: 0, y: 0, side: 'left', button: 'auto', length: 88, angle: 28, sweep: 58, power: 1, color: '#ffffff' },
    post:       { x: 0, y: 0, r: 7, color: '#d6dcff', bounce: 0.6, tall: 1 },
    target:     { x1: 0, y1: 0, x2: 0, y2: 32, color: '#ffd23f', score: 200, group: 'A' },
    droptarget: { x1: 0, y1: 0, x2: 0, y2: 32, color: '#ff8a3d', score: 500, group: 'A' },
    rollover:   { x: 0, y: 0, r: 14, color: '#7dff6a', score: 100, group: 'A' },
    hole:       { x: 0, y: 0, r: 18, color: '#b07bff', score: 1000, angle: 90, power: 800, hold: 1 },
    gate:       { x1: 0, y1: 0, x2: 40, y2: 0, color: '#9aa4ff' },
    plunger:   { x: 0, y: 0, power: 2300, color: '#c0c6d8' },
    text:       { x: 0, y: 0, text: 'PINBALL', size: 40, color: '#ffffff', angle: 0, alpha: 0.3 },
    deco:       { x: 0, y: 0, r: 14, shape: 'star', color: '#ffd23f', angle: 0, blink: true },
  };

  // 描画順（先に描いたものが下になる）
  const LAYERS = ['text', 'deco', 'rollover', 'hole', 'wall', 'curve', 'gate', 'target', 'droptarget',
    'slingshot', 'post', 'bumper', 'plunger', 'flipper'];
  // ゲーム中に変化しない（キャッシュして描く）パーツ
  const STATIC_TYPES = { text: 1, wall: 1, curve: 1, post: 1 };

  // ---------------------------------------------------------------- 読み込んだデータの検査
  // 作品ファイルは他人から受け取ることもあるので、中身を信用せずに 1 項目ずつ確かめる。
  //   ・知らない項目は捨てる ・数値は範囲に収める ・色や選択肢は決まった形だけ通す
  const LIMITS = {
    table: {
      width: [200, 2000], height: [200, 4000], mirrorX: [-2000, 4000], balls: [1, 99], gravity: [0.1, 5], ballSave: [0, 120], ballSize: [6, 24],
      bgAlpha: [0, 1], bgZoom: [0.05, 20], bgX: [-10000, 10000], bgY: [-10000, 10000], tiltWarnings: [0, 99], camTilt: [0, 60], relief: [0.4, 2],
    },
    object: {
      r: [1, 500], thick: [0.5, 100], length: [10, 1000], sweep: [-180, 180], angle: [-3600, 3600], bounce: [0, 1.5], power: [0, 10000],
      score: [-1e7, 1e7], hold: [0, 60], size: [4, 1000], alpha: [0, 1], tall: [0.3, 3],
    },
  };
  const COORD_LIMIT = [-10000, 10000];
  const CHOICES = {
    pattern: ['none', 'stars', 'grid', 'dots', 'stripes'], bgFit: ['cover', 'contain', 'stretch'], bgArea: ['frame', 'table'], lang: ['auto', 'ja', 'en', 'zh-Hans', 'zh-Hant'],
    music: ['none', 'neon', 'arcade', 'rock', 'jazz', 'space', 'matsuri'], sfx: ['modern', 'classic', 'retro'], view: ['2d', '3d'],
    side: ['left', 'right'], button: ['auto', 'left', 'right'], shape: ['star', 'circle', 'arrow', 'diamond', 'heart'], group: ['A', 'B', 'C', 'D'],
  };
  const COLOR_KEYS = { bg1: 1, bg2: 1, wallColor: 1, ballColor: 1, bgBase: 1, color: 1 };
  const MAX_OBJECTS = 2000, MAX_TEXT = 400, MAX_TITLE = 80, MAX_IMAGE = 24e6;
  const has = (o, k) => Object.prototype.hasOwnProperty.call(o, k);

  // 背景画像として使ってよい文字列か（外部のURLやSVGは不可）
  function isImageData(s) {
    return typeof s === 'string' && s.length <= MAX_IMAGE && /^data:image\/(?:png|jpe?g|gif|webp|avif|bmp);base64,[A-Za-z0-9+/]+=*$/.test(s);
  }

  function cleanText(k, v, dv) {
    if (has(COLOR_KEYS, k)) return /^#(?:[0-9a-f]{3}|[0-9a-f]{6})$/i.test(v) || (v === '' && dv === '') ? v : dv;
    if (has(CHOICES, k)) return CHOICES[k].indexOf(v) >= 0 ? v : dv;
    if (k === 'bgImage') return isImageData(v) ? v : '';
    if (k.slice(0, 4) === 'keys') return v.split(/\s+/).filter((c) => /^[A-Za-z0-9]{1,20}$/.test(c)).slice(0, 8).join(' ');
    return v.slice(0, MAX_TEXT);
  }

  function coerce(src, def, limits) {
    const out = {};
    for (const k in def) {
      const dv = def[k];
      let v = src && has(src, k) ? src[k] : undefined;
      if (v !== null && typeof v === 'object') v = undefined;
      if (typeof dv === 'number') {
        v = v === undefined || v === null || v === '' ? NaN : Number(v);
        const r = limits[k] || COORD_LIMIT;
        v = isFinite(v) ? clamp(v, r[0], r[1]) : dv;
      } else if (typeof dv === 'boolean') v = v === undefined ? dv : !!v;
      else v = v === undefined || v === null ? dv : cleanText(k, String(v), dv);
      out[k] = v;
    }
    return out;
  }

  function normalizeProject(src) {
    const p = src && typeof src === 'object' ? src : {};
    const table = coerce(p.table && typeof p.table === 'object' ? p.table : null, TABLE_DEFAULTS, LIMITS.table);
    const used = new Set();
    const objects = [];
    for (const o of Array.isArray(p.objects) ? p.objects : []) {
      if (!o || typeof o !== 'object' || typeof o.type !== 'string' || !has(OBJECT_DEFAULTS, o.type)) continue;
      if (objects.length >= MAX_OBJECTS) break;
      const n = coerce(o, OBJECT_DEFAULTS[o.type], LIMITS.object);
      let id = typeof o.id === 'string' && /^[A-Za-z][\w-]{0,31}$/.test(o.id) ? o.id : '';
      while (!id || used.has(id)) id = newId();
      used.add(id);
      objects.push(Object.assign({ id, type: o.type }, n));
    }
    return { format: 'pinball-maker', version: VERSION, title: String(p.title || 'MY PINBALL').slice(0, MAX_TITLE), table, objects };
  }

  function newId() { return 'o' + Math.random().toString(36).slice(2, 9); }

  // ================================================================
  //  幾何ユーティリティ
  // ================================================================
  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }

  function bezierPts(o) {
    const len = Math.hypot(o.cx - o.x1, o.cy - o.y1) + Math.hypot(o.x2 - o.cx, o.y2 - o.cy);
    const n = clamp(Math.round(len / 14), 4, 48);
    const pts = [];
    for (let i = 0; i <= n; i++) {
      const t = i / n, u = 1 - t;
      pts.push([u * u * o.x1 + 2 * u * t * o.cx + t * t * o.x2, u * u * o.y1 + 2 * u * t * o.cy + t * t * o.y2]);
    }
    return pts;
  }

  function flipperGeom(o) {
    const rest = (o.side === 'right' ? 180 - o.angle : o.angle) * DEG;
    const up = o.side === 'right' ? rest + o.sweep * DEG : rest - o.sweep * DEG;
    const r1 = clamp(o.length * 0.15, 8, 16);
    return { rest, up, r1, r2: r1 * 0.55 };
  }

  // スリングショットの「はじく面」(p1-p2) の外向き法線（p3 と反対側）
  function slingNormal(o) {
    const dx = o.x2 - o.x1, dy = o.y2 - o.y1, l = Math.hypot(dx, dy) || 1;
    let nx = -dy / l, ny = dx / l;
    if ((o.x3 - (o.x1 + o.x2) / 2) * nx + (o.y3 - (o.y1 + o.y2) / 2) * ny > 0) { nx = -nx; ny = -ny; }
    return [nx, ny];
  }

  // ワンウェイゲートの通過方向
  function gateNormal(o) {
    const dx = o.x2 - o.x1, dy = o.y2 - o.y1, l = Math.hypot(dx, dy) || 1;
    return [-dy / l, dx / l];
  }

  // フリッパーを動かすボタン（形の向き side とは別に選べる）
  function flipperButton(o) { return o.button === 'left' || o.button === 'right' ? o.button : o.side; }

  function segDist(px, py, ax, ay, bx, by) {
    const dx = bx - ax, dy = by - ay, l2 = dx * dx + dy * dy;
    const t = l2 ? clamp(((px - ax) * dx + (py - ay) * dy) / l2, 0, 1) : 0;
    return Math.hypot(px - ax - dx * t, py - ay - dy * t);
  }

  function centerOf(o) {
    if (o.x !== undefined) return [o.x, o.y];
    if (o.x3 !== undefined) return [(o.x1 + o.x2 + o.x3) / 3, (o.y1 + o.y2 + o.y3) / 3];
    return [(o.x1 + o.x2) / 2, (o.y1 + o.y2) / 2];
  }

  // ================================================================
  //  色ユーティリティ
  // ================================================================
  function parseColor(c) {
    const m = /^rgb\((\d+),(\d+),(\d+)\)$/.exec(c);          // mix() の結果も受け取れるように
    if (m) return [Number(m[1]), Number(m[2]), Number(m[3])];
    let h = String(c || '').replace('#', '');
    if (h.length === 3) h = h.split('').map((x) => x + x).join('');
    const n = parseInt(h, 16);
    if (h.length !== 6 || isNaN(n)) return [255, 255, 255];
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  }
  function rgba(c, a) { const v = parseColor(c); return 'rgba(' + v[0] + ',' + v[1] + ',' + v[2] + ',' + a + ')'; }
  function mix(c, d, t) {
    const a = parseColor(c), b = parseColor(d);
    return 'rgb(' + Math.round(a[0] + (b[0] - a[0]) * t) + ',' + Math.round(a[1] + (b[1] - a[1]) * t) + ',' + Math.round(a[2] + (b[2] - a[2]) * t) + ')';
  }
  function luminance(c) { const v = parseColor(c); return (0.299 * v[0] + 0.587 * v[1] + 0.114 * v[2]) / 255; }

  // ================================================================
  //  描画
  // ================================================================
  function circle(ctx, x, y, r) { ctx.beginPath(); ctx.arc(x, y, Math.max(0, r), 0, Math.PI * 2); }

  // 背景画像（data URL のみ。外部URLは読み込まない）。読み込み完了時に onload を呼ぶ
  const imageCache = new Map();
  function getImage(src, onload) {
    if (!src || typeof Image === 'undefined' || !isImageData(src)) return null;
    let img = imageCache.get(src);
    if (!img) {
      if (imageCache.size > 4) imageCache.clear();
      img = new Image();
      img.src = src;
      imageCache.set(src, img);
    }
    if (onload && !(img.complete && img.naturalWidth)) img.addEventListener('load', onload, { once: true });
    return img;
  }

  // 背景画像を「外枠の内側」だけに表示するためのマスク。
  // 壁・カーブ壁・フリッパー（と左右フリッパーの先端の間）を線として描き、
  // テーブル内でいちばん広い「囲まれた領域」を塗りつぶして求める。
  // 枠が閉じていなければテーブル全体になる。
  const MASK_SCALE = 0.5;
  let maskCache = { key: '', mask: null };
  function frameMask(project) {
    if (typeof document === 'undefined') return null;
    const T = project.table;
    const parts = project.objects.filter((o) => o.type === 'wall' || o.type === 'curve' || o.type === 'flipper');
    const key = T.width + 'x' + T.height + '|' + parts.map((o) =>
      [o.type, o.x, o.y, o.x1, o.y1, o.x2, o.y2, o.cx, o.cy, o.thick, o.side, o.length, o.angle].join(',')).join(';');
    if (maskCache.key === key) return maskCache.mask;

    const S = MASK_SCALE, mw = Math.max(1, Math.ceil(T.width * S)), mh = Math.max(1, Math.ceil(T.height * S));
    const c = document.createElement('canvas');
    c.width = mw;
    c.height = mh;
    const x = c.getContext('2d');
    x.setTransform(S, 0, 0, S, 0, 0);
    x.lineCap = 'round';
    x.lineJoin = 'round';
    x.strokeStyle = '#000';
    const line = (pts, w) => {
      x.lineWidth = w;
      x.beginPath();
      x.moveTo(pts[0][0], pts[0][1]);
      for (let i = 1; i < pts.length; i++) x.lineTo(pts[i][0], pts[i][1]);
      x.stroke();
    };
    const flips = [];
    for (const o of parts) {
      if (o.type === 'wall') line([[o.x1, o.y1], [o.x2, o.y2]], o.thick * 2);
      else if (o.type === 'curve') line(bezierPts(o), o.thick * 2);
      else {
        const g = flipperGeom(o), tip = [o.x + Math.cos(g.rest) * o.length, o.y + Math.sin(g.rest) * o.length];
        line([[o.x, o.y], tip], g.r1 * 2);
        flips.push({ o, tip });
      }
    }
    // 向かい合う左右フリッパーの先端をつないで、落ち口から下へ広がらないようにする
    for (const a of flips) {
      if (a.o.side !== 'left') continue;
      let best = null;
      for (const b of flips) {
        if (b.o.side === 'right' && b.o.x > a.o.x && Math.abs(b.o.y - a.o.y) < 80 &&
          (!best || Math.abs(b.o.y - a.o.y) < Math.abs(best.o.y - a.o.y))) best = b;
      }
      if (best) line([a.tip, best.tip], 4);
    }

    const px = x.getImageData(0, 0, mw, mh).data, n = mw * mh;
    const wall = new Uint8Array(n);
    for (let i = 0; i < n; i++) wall[i] = px[i * 4 + 3] > 40 ? 1 : 0;
    // テーブルのあちこちから塗りつぶして、いちばん広い領域を選ぶ
    const label = new Int32Array(n), queue = new Int32Array(n);
    const step = Math.max(1, Math.floor(Math.min(mw, mh) / 12));
    let id = 0, best = 0, bestSize = 0;
    for (let sy = step >> 1; sy < mh; sy += step) {
      for (let sx = step >> 1; sx < mw; sx += step) {
        const s = sy * mw + sx;
        if (wall[s] || label[s]) continue;
        id++;
        let head = 0, tail = 0;
        queue[tail++] = s;
        label[s] = id;
        while (head < tail) {
          const i = queue[head++], cx = i % mw;
          if (cx > 0 && !wall[i - 1] && !label[i - 1]) { label[i - 1] = id; queue[tail++] = i - 1; }
          if (cx < mw - 1 && !wall[i + 1] && !label[i + 1]) { label[i + 1] = id; queue[tail++] = i + 1; }
          if (i >= mw && !wall[i - mw] && !label[i - mw]) { label[i - mw] = id; queue[tail++] = i - mw; }
          if (i < n - mw && !wall[i + mw] && !label[i + mw]) { label[i + mw] = id; queue[tail++] = i + mw; }
        }
        if (tail > bestSize) { bestSize = tail; best = id; }
      }
    }
    let mask = null;
    if (best) {
      // 2マス広げて、境目を壁の線の下に隠す
      let region = new Uint8Array(n);
      for (let i = 0; i < n; i++) region[i] = label[i] === best ? 1 : 0;
      for (let k = 0; k < 2; k++) {
        const next = region.slice();
        for (let i = 0; i < n; i++) {
          if (region[i]) continue;
          const cx = i % mw;
          if ((cx > 0 && region[i - 1]) || (cx < mw - 1 && region[i + 1]) || (i >= mw && region[i - mw]) || (i < n - mw && region[i + mw])) next[i] = 1;
        }
        region = next;
      }
      const out = x.createImageData(mw, mh);
      let x0 = mw, y0 = mh, x1 = 0, y1 = 0;
      for (let i = 0; i < n; i++) {
        if (!region[i]) continue;
        out.data[i * 4 + 3] = 255;
        const cx = i % mw, cy = (i / mw) | 0;
        if (cx < x0) x0 = cx; if (cx > x1) x1 = cx;
        if (cy < y0) y0 = cy; if (cy > y1) y1 = cy;
      }
      const m = document.createElement('canvas');
      m.width = mw;
      m.height = mh;
      m.getContext('2d').putImageData(out, 0, 0);
      mask = { canvas: m, x: x0 / S, y: y0 / S, w: (x1 - x0 + 1) / S, h: (y1 - y0 + 1) / S };
    }
    maskCache = { key, mask };
    return mask;
  }

  // 背景画像を置く位置（テーブル座標の四角形）。合わせ方は「外枠の内側」の大きさが基準
  function bgPlacement(project, img) {
    const T = project.table;
    const mask = T.bgArea === 'table' ? null : frameMask(project);
    const R = mask || { x: 0, y: 0, w: T.width, h: T.height };
    const iw = img.naturalWidth, ih = img.naturalHeight, z = clamp(T.bgZoom, 0.05, 20);
    let w, h;
    if (T.bgFit === 'stretch') { w = R.w * z; h = R.h * z; }
    else {
      const s = (T.bgFit === 'contain' ? Math.min(R.w / iw, R.h / ih) : Math.max(R.w / iw, R.h / ih)) * z;
      w = iw * s; h = ih * s;
    }
    return { x: R.x + R.w / 2 + T.bgX - w / 2, y: R.y + R.h / 2 + T.bgY - h / 2, w, h, mask };
  }

  // 画像を描いてからマスクで切り抜く（はみ出した部分は表示しない）。
  // 下地の色（bgBase）があれば、表示範囲をその色で塗ってから画像を重ねる
  let bgLayer = null;
  function drawBgImage(ctx, project, img) {
    const T = project.table, p = bgPlacement(project, img), alpha = clamp(T.bgAlpha, 0, 1), base = T.bgBase;
    const m = p.mask && ctx.getTransform ? ctx.getTransform() : null;
    if (!m || m.b || m.c) {
      ctx.save();
      ctx.beginPath();
      ctx.rect(0, 0, T.width, T.height);
      ctx.clip();
      if (base) { ctx.fillStyle = base; ctx.fillRect(0, 0, T.width, T.height); }
      ctx.globalAlpha = alpha;
      ctx.drawImage(img, p.x, p.y, p.w, p.h);
      ctx.restore();
      return;
    }
    // 画面に見えている部分だけを作業用キャンバスで合成する
    const vx0 = Math.max(0, Math.floor(m.e)), vy0 = Math.max(0, Math.floor(m.f));
    const vx1 = Math.min(ctx.canvas.width, Math.ceil(m.e + T.width * m.a));
    const vy1 = Math.min(ctx.canvas.height, Math.ceil(m.f + T.height * m.d));
    if (vx1 <= vx0 || vy1 <= vy0) return;
    if (!bgLayer) bgLayer = document.createElement('canvas');
    if (bgLayer.width !== vx1 - vx0 || bgLayer.height !== vy1 - vy0) { bgLayer.width = vx1 - vx0; bgLayer.height = vy1 - vy0; }
    const lc = bgLayer.getContext('2d');
    lc.setTransform(1, 0, 0, 1, 0, 0);
    lc.globalCompositeOperation = 'source-over';
    lc.clearRect(0, 0, bgLayer.width, bgLayer.height);
    lc.setTransform(m.a, 0, 0, m.d, m.e - vx0, m.f - vy0);
    if (base) { lc.fillStyle = base; lc.fillRect(0, 0, T.width, T.height); lc.globalAlpha = alpha; }
    lc.drawImage(img, p.x, p.y, p.w, p.h);
    lc.globalAlpha = 1;
    lc.globalCompositeOperation = 'destination-in';
    lc.drawImage(p.mask.canvas, 0, 0, T.width, T.height);
    lc.globalCompositeOperation = 'source-over';
    ctx.save();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.globalAlpha = base ? 1 : alpha;
    ctx.drawImage(bgLayer, vx0, vy0);
    ctx.restore();
  }

  function drawBackground(ctx, T, opts, project) {
    const W = T.width, H = T.height;
    const g = ctx.createLinearGradient(0, 0, 0, H);
    g.addColorStop(0, T.bg1);
    g.addColorStop(1, T.bg2);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, H);
    const img = getImage(T.bgImage, opts && opts.onImage);
    if (img && img.complete && img.naturalWidth) drawBgImage(ctx, project || { table: T, objects: [] }, img);
    const light = luminance(T.bg1) > 0.6;
    const ink = light ? '0,0,0' : '255,255,255';
    ctx.save();
    if (T.pattern === 'stars') {
      let seed = 1234567;
      const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
      const n = Math.round(W * H / 2600);
      for (let i = 0; i < n; i++) {
        const x = rnd() * W, y = rnd() * H, r = 0.4 + rnd() * rnd() * 1.8;
        ctx.fillStyle = 'rgba(' + ink + ',' + (0.15 + rnd() * 0.6).toFixed(2) + ')';
        circle(ctx, x, y, r);
        ctx.fill();
      }
    } else if (T.pattern === 'grid') {
      ctx.strokeStyle = 'rgba(' + ink + ',0.07)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      for (let x = 0; x <= W; x += 40) { ctx.moveTo(x, 0); ctx.lineTo(x, H); }
      for (let y = 0; y <= H; y += 40) { ctx.moveTo(0, y); ctx.lineTo(W, y); }
      ctx.stroke();
    } else if (T.pattern === 'dots') {
      ctx.fillStyle = 'rgba(' + ink + ',0.12)';
      for (let y = 14; y < H; y += 28) {
        for (let x = (y / 28) % 2 ? 28 : 14; x < W; x += 28) { circle(ctx, x, y, 1.6); ctx.fill(); }
      }
    } else if (T.pattern === 'stripes') {
      ctx.fillStyle = 'rgba(' + ink + ',0.045)';
      for (let x = -H; x < W; x += 56) {
        ctx.beginPath();
        ctx.moveTo(x, H); ctx.lineTo(x + 28, H); ctx.lineTo(x + 28 + H, 0); ctx.lineTo(x + H, 0);
        ctx.fill();
      }
    }
    // 周辺減光
    const v = ctx.createRadialGradient(W / 2, H / 2, Math.min(W, H) * 0.35, W / 2, H / 2, Math.max(W, H) * 0.75);
    v.addColorStop(0, 'rgba(0,0,0,0)');
    v.addColorStop(1, light ? 'rgba(0,0,0,0.08)' : 'rgba(0,0,0,0.35)');
    ctx.fillStyle = v;
    ctx.fillRect(0, 0, W, H);
    ctx.restore();
  }

  function drawRail(ctx, pts, thick, color, glow) {
    ctx.save();
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.moveTo(pts[0][0], pts[0][1]);
    for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1]);
    if (glow) { ctx.shadowColor = color; ctx.shadowBlur = glow; }
    ctx.strokeStyle = color;
    ctx.lineWidth = thick * 2;
    ctx.stroke();
    ctx.shadowBlur = 0;
    ctx.strokeStyle = 'rgba(255,255,255,0.5)';
    ctx.lineWidth = Math.max(1, thick * 0.5);
    ctx.stroke();
    ctx.restore();
  }

  function arrow(ctx, x, y, ang, size) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(ang);
    ctx.beginPath();
    ctx.moveTo(size, 0);
    ctx.lineTo(-size * 0.6, -size * 0.7);
    ctx.lineTo(-size * 0.2, 0);
    ctx.lineTo(-size * 0.6, size * 0.7);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  function starPath(ctx, x, y, r, spikes, inner, rot) {
    ctx.beginPath();
    for (let i = 0; i < spikes * 2; i++) {
      const a = rot + i * Math.PI / spikes - Math.PI / 2;
      const rr = i % 2 ? r * inner : r;
      if (i) ctx.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr);
      else ctx.moveTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr);
    }
    ctx.closePath();
  }

  function flipperPath(ctx, x, y, a, L, r1, r2) {
    const ca = Math.cos(a), sa = Math.sin(a), vx = -sa, vy = ca;
    const tx = x + ca * L, ty = y + sa * L;
    ctx.beginPath();
    ctx.moveTo(x + vx * r1, y + vy * r1);
    ctx.lineTo(tx + vx * r2, ty + vy * r2);
    ctx.arc(tx, ty, r2, a + Math.PI / 2, a - Math.PI / 2, true);
    ctx.lineTo(x - vx * r1, y - vy * r1);
    ctx.arc(x, y, r1, a - Math.PI / 2, a + Math.PI / 2, true);
    ctx.closePath();
  }

  // 1つのパーツを描く。s はゲーム中の状態（エディタでは null）
  function drawObject(ctx, o, T, s, opts) {
    const time = opts.time || 0, px = opts.px || 1, ed = !!opts.editor;
    const f = s ? s.flash || 0 : 0;
    const c = o.color || T.wallColor;
    switch (o.type) {
      case 'wall':
        drawRail(ctx, [[o.x1, o.y1], [o.x2, o.y2]], o.thick, c, 8 * px);
        break;
      case 'curve':
        drawRail(ctx, bezierPts(o), o.thick, c, 8 * px);
        break;
      case 'bumper': {
        const r = o.r * (1 + 0.12 * f);
        const halo = ctx.createRadialGradient(o.x, o.y, r * 0.5, o.x, o.y, r * 1.7);
        halo.addColorStop(0, rgba(c, 0.35 + 0.5 * f));
        halo.addColorStop(1, rgba(c, 0));
        ctx.fillStyle = halo;
        circle(ctx, o.x, o.y, r * 1.7); ctx.fill();
        ctx.fillStyle = mix(c, '#000000', 0.45);
        circle(ctx, o.x, o.y, r); ctx.fill();
        ctx.lineWidth = Math.max(2, r * 0.1);
        ctx.strokeStyle = f > 0.3 ? '#ffffff' : c;
        ctx.stroke();
        const cap = ctx.createRadialGradient(o.x - r * 0.25, o.y - r * 0.3, r * 0.05, o.x, o.y, r * 0.75);
        cap.addColorStop(0, '#ffffff');
        cap.addColorStop(0.4, f > 0.3 ? '#ffffff' : mix(c, '#ffffff', 0.45));
        cap.addColorStop(1, c);
        ctx.fillStyle = cap;
        circle(ctx, o.x, o.y, r * 0.72); ctx.fill();
        ctx.strokeStyle = 'rgba(255,255,255,0.65)';
        ctx.lineWidth = 1.5;
        circle(ctx, o.x, o.y, r * 0.42); ctx.stroke();
        break;
      }
      case 'slingshot': {
        const n = slingNormal(o), k = f * 8;
        ctx.save();
        ctx.lineJoin = 'round';
        ctx.beginPath();
        ctx.moveTo(o.x1, o.y1); ctx.lineTo(o.x2, o.y2); ctx.lineTo(o.x3, o.y3); ctx.closePath();
        ctx.fillStyle = rgba(c, 0.16 + 0.35 * f);
        ctx.fill();
        ctx.strokeStyle = c;
        ctx.lineWidth = 5;
        ctx.stroke();
        // インサートライト
        const cx = (o.x1 + o.x2 + o.x3) / 3, cy = (o.y1 + o.y2 + o.y3) / 3;
        ctx.fillStyle = rgba(c, 0.5 + 0.5 * f);
        arrow(ctx, cx, cy, Math.atan2(n[1], n[0]), 7);
        // ゴム（はじく面）
        ctx.beginPath();
        ctx.moveTo(o.x1, o.y1);
        ctx.quadraticCurveTo((o.x1 + o.x2) / 2 + n[0] * k, (o.y1 + o.y2) / 2 + n[1] * k, o.x2, o.y2);
        ctx.lineCap = 'round';
        ctx.lineWidth = 8;
        ctx.strokeStyle = f > 0.2 ? '#ffffff' : mix(c, '#ffffff', 0.55);
        if (f > 0) { ctx.shadowColor = c; ctx.shadowBlur = 14 * px * f; }
        ctx.stroke();
        ctx.restore();
        break;
      }
      case 'flipper': {
        const g = flipperGeom(o);
        const a = s && s.ang !== undefined ? s.ang : g.rest;
        if (ed) {
          ctx.save();
          ctx.setLineDash([4, 4]);
          ctx.strokeStyle = rgba(c, 0.45);
          ctx.lineWidth = 1.5;
          flipperPath(ctx, o.x, o.y, g.up, o.length, g.r1, g.r2);
          ctx.stroke();
          ctx.beginPath();
          ctx.arc(o.x, o.y, o.length, Math.min(g.rest, g.up), Math.max(g.rest, g.up));
          ctx.stroke();
          ctx.restore();
        }
        ctx.save();
        flipperPath(ctx, o.x, o.y, a, o.length, g.r1, g.r2);
        ctx.shadowColor = 'rgba(0,0,0,0.5)';
        ctx.shadowBlur = 6 * px;
        ctx.shadowOffsetY = 3 * px;
        ctx.fillStyle = c;
        ctx.fill();
        ctx.shadowColor = 'transparent';
        ctx.lineWidth = 3;
        ctx.strokeStyle = mix(c, '#ff2a6d', 0.75);
        ctx.stroke();
        ctx.fillStyle = mix(c, '#000000', 0.5);
        circle(ctx, o.x, o.y, g.r1 * 0.35); ctx.fill();
        // エディタでは、形と逆のボタンで動くフリッパーに L / R の印を付ける
        const btn = flipperButton(o);
        if (ed && btn !== o.side) {
          const by = o.y - g.r1 - 10;
          ctx.fillStyle = '#ffd23f';
          circle(ctx, o.x, by, 8); ctx.fill();
          ctx.fillStyle = '#241800';
          ctx.font = '900 11px ' + FONT;
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText(btn === 'right' ? 'R' : 'L', o.x, by + 0.5);
        }
        ctx.restore();
        break;
      }
      case 'post': {
        ctx.fillStyle = rgba(c, 0.35);
        circle(ctx, o.x, o.y, o.r + 2.5); ctx.fill();
        const gr = ctx.createRadialGradient(o.x - o.r * 0.3, o.y - o.r * 0.3, 0.5, o.x, o.y, o.r);
        gr.addColorStop(0, '#ffffff');
        gr.addColorStop(1, mix(c, '#000000', 0.3));
        ctx.fillStyle = gr;
        circle(ctx, o.x, o.y, o.r); ctx.fill();
        break;
      }
      case 'target':
      case 'droptarget': {
        const drop = o.type === 'droptarget';
        const down = s && s.down, lit = drop ? !down : (s && s.lit) || ed;
        ctx.save();
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(o.x1, o.y1); ctx.lineTo(o.x2, o.y2);
        if (drop && down) {
          ctx.setLineDash([3, 4]);
          ctx.strokeStyle = rgba(c, 0.4);
          ctx.lineWidth = 3;
          ctx.stroke();
        } else {
          if (lit || f > 0) { ctx.shadowColor = c; ctx.shadowBlur = (8 + 10 * f) * px; }
          ctx.strokeStyle = f > 0.4 ? '#ffffff' : lit ? c : mix(c, '#000000', 0.55);
          ctx.lineWidth = 10;
          ctx.stroke();
          ctx.shadowBlur = 0;
          ctx.strokeStyle = 'rgba(255,255,255,' + (lit ? 0.7 : 0.25) + ')';
          ctx.lineWidth = 2.5;
          ctx.stroke();
        }
        ctx.restore();
        break;
      }
      case 'rollover': {
        const lit = s && s.lit;
        if (lit || f > 0) {
          const gl = ctx.createRadialGradient(o.x, o.y, 0, o.x, o.y, o.r * 2);
          gl.addColorStop(0, rgba(c, 0.6));
          gl.addColorStop(1, rgba(c, 0));
          ctx.fillStyle = gl;
          circle(ctx, o.x, o.y, o.r * 2); ctx.fill();
        }
        ctx.fillStyle = lit ? c : rgba(c, 0.14);
        circle(ctx, o.x, o.y, o.r); ctx.fill();
        ctx.lineWidth = 2;
        ctx.strokeStyle = rgba(c, lit ? 1 : 0.7);
        ctx.stroke();
        ctx.fillStyle = lit ? 'rgba(0,0,0,0.45)' : rgba(c, 0.8);
        arrow(ctx, o.x, o.y + o.r * 0.1, -Math.PI / 2, o.r * 0.55);
        break;
      }
      case 'hole': {
        const hold = s && s.holding;
        const pulse = hold ? 0.5 + 0.5 * Math.sin(time * 18) : 0;
        const gl = ctx.createRadialGradient(o.x, o.y, o.r * 0.6, o.x, o.y, o.r * 1.8);
        gl.addColorStop(0, rgba(c, 0.3 + 0.5 * pulse));
        gl.addColorStop(1, rgba(c, 0));
        ctx.fillStyle = gl;
        circle(ctx, o.x, o.y, o.r * 1.8); ctx.fill();
        const inner = ctx.createRadialGradient(o.x, o.y, 0, o.x, o.y, o.r);
        inner.addColorStop(0, '#000000');
        inner.addColorStop(0.7, '#05030a');
        inner.addColorStop(1, mix(c, '#000000', 0.55));
        ctx.fillStyle = inner;
        circle(ctx, o.x, o.y, o.r); ctx.fill();
        ctx.lineWidth = 3;
        ctx.strokeStyle = hold ? '#ffffff' : c;
        ctx.stroke();
        if (ed) {
          const a = o.angle * DEG, L = o.r + 26;
          ctx.save();
          ctx.strokeStyle = rgba(c, 0.8);
          ctx.fillStyle = rgba(c, 0.8);
          ctx.lineWidth = 2;
          ctx.setLineDash([4, 3]);
          ctx.beginPath();
          ctx.moveTo(o.x + Math.cos(a) * o.r, o.y + Math.sin(a) * o.r);
          ctx.lineTo(o.x + Math.cos(a) * L, o.y + Math.sin(a) * L);
          ctx.stroke();
          ctx.setLineDash([]);
          arrow(ctx, o.x + Math.cos(a) * L, o.y + Math.sin(a) * L, a, 7);
          ctx.restore();
        }
        break;
      }
      case 'gate': {
        const n = gateNormal(o);
        ctx.save();
        ctx.lineCap = 'round';
        ctx.strokeStyle = f > 0.2 ? '#ffffff' : c;
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.moveTo(o.x1, o.y1); ctx.lineTo(o.x2, o.y2);
        ctx.stroke();
        ctx.fillStyle = rgba(c, ed ? 0.95 : 0.55);
        const mx = (o.x1 + o.x2) / 2, my = (o.y1 + o.y2) / 2;
        arrow(ctx, mx + n[0] * 9, my + n[1] * 9, Math.atan2(n[1], n[0]), ed ? 8 : 6);
        ctx.restore();
        break;
      }
      case 'plunger': {
        const pull = s ? s.pull || 0 : 0;
        const top = o.y + pull * PLUNGER_TRAVEL, bottom = Math.min(T.height, o.y + 90);
        ctx.save();
        // バネ
        ctx.strokeStyle = mix(c, '#000000', 0.25);
        ctx.lineWidth = 2;
        ctx.beginPath();
        const n = 7, sy = top + 10, h = (bottom - sy) / n;
        ctx.moveTo(o.x, sy);
        for (let i = 0; i < n; i++) {
          ctx.lineTo(o.x + (i % 2 ? -9 : 9), sy + h * (i + 0.5));
        }
        ctx.lineTo(o.x, bottom);
        ctx.stroke();
        ctx.fillStyle = mix(c, '#000000', 0.15);
        ctx.fillRect(o.x - 3, top + 4, 6, bottom - top - 4);
        // ヘッド
        const hg = ctx.createLinearGradient(o.x - 13, 0, o.x + 13, 0);
        hg.addColorStop(0, mix(c, '#000000', 0.3));
        hg.addColorStop(0.5, '#ffffff');
        hg.addColorStop(1, mix(c, '#000000', 0.3));
        ctx.fillStyle = hg;
        ctx.fillRect(o.x - 13, top, 26, 10);
        if (ed) {
          ctx.setLineDash([3, 3]);
          ctx.strokeStyle = 'rgba(255,255,255,0.6)';
          ctx.lineWidth = 1.5;
          circle(ctx, o.x, o.y - T.ballSize - 2, T.ballSize);
          ctx.stroke();
        }
        ctx.restore();
        break;
      }
      case 'text': {
        ctx.save();
        ctx.translate(o.x, o.y);
        ctx.rotate(o.angle * DEG);
        ctx.globalAlpha = clamp(o.alpha, 0, 1);
        ctx.font = '900 ' + o.size + 'px ' + FONT;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillStyle = c;
        const lines = String(o.text).split('\n');
        lines.forEach((ln, i) => ctx.fillText(ln, 0, (i - (lines.length - 1) / 2) * o.size * 1.1));
        ctx.restore();
        break;
      }
      case 'deco': {
        let alpha = 1;
        if (o.blink && !ed) alpha = 0.3 + 0.7 * (0.5 + 0.5 * Math.sin(time * 4 + o.x * 0.05 + o.y * 0.03));
        ctx.save();
        ctx.globalAlpha = alpha;
        ctx.fillStyle = c;
        if (!opts.cheap) { ctx.shadowColor = c; ctx.shadowBlur = 10 * px * alpha; }
        const r = o.r, a = o.angle * DEG;
        if (o.shape === 'circle') { circle(ctx, o.x, o.y, r); ctx.fill(); }
        else if (o.shape === 'arrow') { arrow(ctx, o.x, o.y, a - Math.PI / 2, r); }
        else if (o.shape === 'diamond') { starPath(ctx, o.x, o.y, r, 2, 0.55, a); ctx.fill(); }
        else if (o.shape === 'heart') {
          ctx.translate(o.x, o.y); ctx.rotate(a); ctx.scale(r / 16, r / 16);
          ctx.beginPath();
          ctx.moveTo(0, 14);
          ctx.bezierCurveTo(-24, -2, -12, -20, 0, -8);
          ctx.bezierCurveTo(12, -20, 24, -2, 0, 14);
          ctx.fill();
        } else { starPath(ctx, o.x, o.y, r, 5, 0.45, a); ctx.fill(); }
        ctx.restore();
        break;
      }
    }
  }

  // テーブル全体を描く（エディタのプレビューにも使う）
  function drawScene(ctx, project, opts) {
    opts = opts || {};
    const T = project.table, st = opts.st;
    if (!opts.skipBackground) drawBackground(ctx, T, opts, project);
    for (const type of LAYERS) {
      if (opts.onlyStatic && !STATIC_TYPES[type]) continue;
      if (opts.skipStatic && STATIC_TYPES[type]) continue;
      for (const o of project.objects) {
        if (o.type === type) drawObject(ctx, o, T, st ? st[o.id] : null, opts);
      }
    }
  }

  function drawBall(ctx, x, y, R, color) {
    ctx.fillStyle = 'rgba(0,0,0,0.35)';
    circle(ctx, x + R * 0.25, y + R * 0.35, R); ctx.fill();
    const g = ctx.createRadialGradient(x - R * 0.35, y - R * 0.4, R * 0.1, x, y, R);
    g.addColorStop(0, '#ffffff');
    g.addColorStop(0.45, color);
    g.addColorStop(1, mix(color, '#000000', 0.55));
    ctx.fillStyle = g;
    circle(ctx, x, y, R); ctx.fill();
  }

  // ================================================================
  //  立体表示（WebGL2。外部ライブラリは使わない）
  // ----------------------------------------------------------------
  //  物理演算と当たり判定は平面のまま、見た目だけを立体にする。
  //  座標はテーブルの (x, y) に、盤面からの高さ z（見ている側が +）を足したもの。
  //  WebGL2 が使えない環境では、これまでの平面表示に切り替わる。
  // ================================================================
  const HEIGHT = { wall: 25, bumper: 34, post: 26, sling: 23, target: 27, flipper: 21, gate: 25 }; // 部品の高さ
  const RAIL = 12;             // 台のふちの幅
  const CAB = 30;              // 台の厚み（盤面より下）
  const FOV = 26 * DEG;        // 画角（狭めにして、奥の部品が小さくなりすぎないように）
  const SUN = unit([-0.42, -0.30, 1]);
  const MAX_LAMPS = 8;
  const VSIZE = 13;            // 1頂点の数値の数：位置3 法線3 色3 発光 ツヤ 点滅 しなり

  function unit(v) { const l = Math.hypot(v[0], v[1], v[2]) || 1; return [v[0] / l, v[1] / l, v[2] / l]; }
  function linear(c) { return parseColor(c).map((x) => Math.pow(x / 255, 2.2)); }
  // 材質：色・自分で光る強さ・ツヤ・当たったときに光る度合い
  function mat(c, glow, gloss, mask) { return { c: linear(c), glow: glow || 0, gloss: gloss === undefined ? 0.4 : gloss, mask: mask || 0 }; }

  // ---------------------------------------------------------- 行列（列優先の Float32Array）
  function mul4(a, b) {
    const o = new Float32Array(16);
    for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) {
      o[c * 4 + r] = a[r] * b[c * 4] + a[4 + r] * b[c * 4 + 1] + a[8 + r] * b[c * 4 + 2] + a[12 + r] * b[c * 4 + 3];
    }
    return o;
  }
  // 拡大 → z軸まわりに回転 → 移動
  function place(x, y, z, ang, sx, sy, sz) {
    const c = Math.cos(ang || 0), s = Math.sin(ang || 0);
    if (sx === undefined) sx = sy = sz = 1;
    return new Float32Array([c * sx, s * sx, 0, 0, -s * sy, c * sy, 0, 0, 0, 0, sz, 0, x, y, z, 1]);
  }
  function rotX(a) { const c = Math.cos(a), s = Math.sin(a); return new Float32Array([1, 0, 0, 0, 0, c, s, 0, 0, -s, c, 0, 0, 0, 0, 1]); }

  // ---------------------------------------------------------- 形づくり
  // 断面の点 [横, 高さ, 材質] の列を、法線つきの線分の列にする。
  // 外側の下から上へ、最後に中心へ向かう順に並べる（向きがそのまま面の表になる）
  function profile(pts) {
    const out = [];
    let m = pts[0][2];
    for (let i = 1; i < pts.length; i++) {
      const a = pts[i - 1], b = pts[i], du = b[0] - a[0], dz = b[1] - a[1], l = Math.hypot(du, dz);
      if (b[2]) m = b[2];
      if (l < 1e-6) continue;
      out.push({ a, b, n: [dz / l, -du / l], m });
    }
    const soft = (p, q) => {      // なだらかにつながる所は法線をならして丸く見せる
      if (!q || p.n[0] * q.n[0] + p.n[1] * q.n[1] < 0.6) return p.n;
      const x = p.n[0] + q.n[0], y = p.n[1] + q.n[1], l = Math.hypot(x, y);
      return [x / l, y / l];
    };
    out.forEach((s, i) => { s.n0 = soft(s, out[i - 1]); s.n1 = soft(s, out[i + 1]); });
    return out;
  }

  class MeshBuilder {
    constructor() { this.a = []; this.tf = null; }
    get count() { return this.a.length / VSIZE; }

    vert(p, n, m, t) {
      const f = this.tf;
      if (f) {
        p = [f[0] * p[0] + f[4] * p[1] + f[8] * p[2] + f[12], f[1] * p[0] + f[5] * p[1] + f[9] * p[2] + f[13], f[2] * p[0] + f[6] * p[1] + f[10] * p[2] + f[14]];
        n = [f[0] * n[0] + f[4] * n[1] + f[8] * n[2], f[1] * n[0] + f[5] * n[1] + f[9] * n[2], f[2] * n[0] + f[6] * n[1] + f[10] * n[2]];
      }
      this.a.push(p[0], p[1], p[2], n[0], n[1], n[2], m.c[0], m.c[1], m.c[2], m.glow, m.gloss, m.mask, t || 0);
    }
    // 三角形。法線の向きから表裏を決めるので、頂点の並び順は気にしなくてよい
    tri(p0, p1, p2, n0, n1, n2, m, t0, t1, t2) {
      const ux = p1[0] - p0[0], uy = p1[1] - p0[1], uz = p1[2] - p0[2], wx = p2[0] - p0[0], wy = p2[1] - p0[1], wz = p2[2] - p0[2];
      const gx = uy * wz - uz * wy, gy = uz * wx - ux * wz, gz = ux * wy - uy * wx;
      if (gx * gx + gy * gy + gz * gz < 1e-9) return;
      this.vert(p0, n0, m, t0);
      if (gx * (n0[0] + n1[0] + n2[0]) + gy * (n0[1] + n1[1] + n2[1]) + gz * (n0[2] + n1[2] + n2[2]) < 0) { this.vert(p2, n2, m, t2); this.vert(p1, n1, m, t1); }
      else { this.vert(p1, n1, m, t1); this.vert(p2, n2, m, t2); }
    }
    quad(a, b, c, d, na, nb, nc, nd, m, ta, tb, tc, td) {
      this.tri(a, b, c, na, nb, nc, m, ta, tb, tc);
      this.tri(a, c, d, na, nc, nd, m, ta, tc, td);
    }

    // 断面を中心軸のまわりに回す（柱・ドーム・くぼみ・リング）
    lathe(cx, cy, pts, seg) {
      const prof = profile(pts), N = seg || 28;
      for (let k = 0; k < N; k++) {
        const a0 = k / N * Math.PI * 2, a1 = (k + 1) / N * Math.PI * 2;
        const d0 = [Math.cos(a0), Math.sin(a0)], d1 = [Math.cos(a1), Math.sin(a1)];
        const P = (d, q) => [cx + d[0] * q[0], cy + d[1] * q[0], q[1]], V = (d, n) => [d[0] * n[0], d[1] * n[0], n[1]];
        for (const s of prof) this.quad(P(d0, s.a), P(d1, s.a), P(d1, s.b), P(d0, s.b), V(d0, s.n0), V(d1, s.n0), V(d1, s.n1), V(d0, s.n1), s.m);
      }
    }

    // 左右対称の断面を線に沿って伸ばし、両端を丸く閉じる（壁・ターゲット）
    sweep(path, pts) {
      const prof = profile(pts), n = path.length, dir = [];
      for (let i = 1; i < n; i++) {
        const dx = path[i][0] - path[i - 1][0], dy = path[i][1] - path[i - 1][1], l = Math.hypot(dx, dy);
        dir.push(l > 1e-6 ? [dx / l, dy / l] : dir.length ? dir[dir.length - 1] : [1, 0]);
      }
      const side = path.map((p, i) => {
        const a = dir[Math.max(0, i - 1)], b = dir[Math.min(n - 2, i)];
        let tx = a[0] + b[0], ty = a[1] + b[1];
        const l = Math.hypot(tx, ty);
        if (l < 1e-6) { tx = b[0]; ty = b[1]; } else { tx /= l; ty /= l; }
        const k = 1 / Math.max(0.6, tx * b[0] + ty * b[1]);   // 曲がり角でも太さが変わらないように
        return [-ty, tx, k];
      });
      const P = (i, q) => { const s = side[i], u = q[0] * s[2]; return [path[i][0] + s[0] * u, path[i][1] + s[1] * u, q[1]]; };
      const V = (i, v) => [side[i][0] * v[0], side[i][1] * v[0], v[1]];
      for (let i = 0; i < n - 1; i++) {
        for (const s of prof) this.quad(P(i, s.a), P(i + 1, s.a), P(i + 1, s.b), P(i, s.b), V(i, s.n0), V(i + 1, s.n0), V(i + 1, s.n1), V(i, s.n1), s.m);
      }
      const half = prof.filter((s) => s.a[0] >= -1e-6 && s.b[0] >= -1e-6), K = 8;
      for (const [i, t] of [[0, [-dir[0][0], -dir[0][1]]], [n - 1, dir[n - 2]]]) {
        const s = [-t[1], t[0]], c = path[i];
        for (let k = 0; k < K; k++) {
          const d = [k, k + 1].map((x) => { const a = x / K * Math.PI, u = Math.cos(a), v = Math.sin(a); return [s[0] * u + t[0] * v, s[1] * u + t[1] * v]; });
          const Q = (e, q) => [c[0] + e[0] * q[0], c[1] + e[1] * q[0], q[1]], W = (e, v) => [e[0] * v[0], e[1] * v[0], v[1]];
          for (const g of half) this.quad(Q(d[0], g.a), Q(d[1], g.a), Q(d[1], g.b), Q(d[0], g.b), W(d[0], g.n0), W(d[1], g.n0), W(d[1], g.n1), W(d[0], g.n1), g.m);
        }
      }
    }

    // 輪郭を積み上げる。levels は [ふくらみ, 高さ, 材質]、center は上面のふたの中心
    loft(shape, levels, center, top) {
      const prof = profile(levels), n = shape.length;
      const P = (v, q) => [v.x + v.nx * (v.r + q[0]), v.y + v.ny * (v.r + q[0]), q[1]], V = (v, k) => [v.nx * k[0], v.ny * k[0], k[1]];
      for (let i = 0; i < n; i++) {
        const p = shape[i], q = shape[(i + 1) % n];
        for (const s of prof) this.quad(P(p, s.a), P(q, s.a), P(q, s.b), P(p, s.b), V(p, s.n0), V(q, s.n0), V(q, s.n1), V(p, s.n1), s.m);
        const e = levels[levels.length - 1], up = [0, 0, 1];
        this.tri([center[0], center[1], e[1]], P(p, e), P(q, e), up, up, up, top || e[2] || prof[prof.length - 1].m);
      }
    }

    // 平らな図形（盤面のランプ・矢印）
    flat(poly, center, z, m) {
      const up = [0, 0, 1];
      poly.forEach((p, i) => { const q = poly[(i + 1) % poly.length]; this.tri([center[0], center[1], z], [p[0], p[1], z], [q[0], q[1], z], up, up, up, m); });
    }

    // 線に沿った管（ゴム・バネ・ワイヤー）。ref は管の向きを決める基準の方向
    tube(path, rad, m, ref, bend) {
      const n = path.length, K = 7, frames = path.map((p, i) => {
        const a = path[Math.max(0, i - 1)], b = path[Math.min(n - 1, i + 1)], t = unit([b[0] - a[0], b[1] - a[1], b[2] - a[2]]);
        const r = ref ? ref(i) : [0, 0, 1], d = r[0] * t[0] + r[1] * t[1] + r[2] * t[2];
        const u = unit([r[0] - t[0] * d, r[1] - t[1] * d, r[2] - t[2] * d]);
        return [u, [t[1] * u[2] - t[2] * u[1], t[2] * u[0] - t[0] * u[2], t[0] * u[1] - t[1] * u[0]]];
      });
      const N = (i, k) => { const a = k / K * Math.PI * 2, c = Math.cos(a), s = Math.sin(a), f = frames[i]; return [0, 1, 2].map((j) => f[0][j] * c + f[1][j] * s); };
      for (let i = 0; i < n - 1; i++) {
        for (let k = 0; k < K; k++) {
          const q = [[i, k], [i + 1, k], [i + 1, k + 1], [i, k + 1]].map(([g, h]) => { const v = N(g, h), p = path[g]; return { p: [p[0] + v[0] * rad, p[1] + v[1] * rad, p[2] + v[2] * rad], v }; });
          const t0 = bend ? i / (n - 1) : 0, t1 = bend ? (i + 1) / (n - 1) : 0;
          this.quad(q[0].p, q[1].p, q[2].p, q[3].p, q[0].v, q[1].v, q[2].v, q[3].v, m, t0, t1, t1, t0);
        }
      }
    }

    box(x0, y0, z0, x1, y1, z1, side, top) {
      const c = [(x0 + x1) / 2, (y0 + y1) / 2], b = 1.5;
      this.loft(polyShape([[x0, y0], [x1, y0], [x1, y1], [x0, y1]]), [[0, z0, side], [0, z1 - b, side], [-b, z1, top || side]], c, top || side);
    }

    // テクスチャを貼る四角形（色の代わりに画像の位置を入れる）
    sheet(a, b, c, d, n) {
      const M = (u, v) => ({ c: [u, v, 0], glow: 0, gloss: 0, mask: 0 }), q = [[a, 0, 0], [b, 1, 0], [c, 1, 1], [d, 0, 1]];
      for (const t of [[0, 1, 2], [0, 2, 3]]) {
        const p = t.map((i) => q[i]);
        const u = [0, 1, 2].map((j) => p[1][0][j] - p[0][0][j]), w = [0, 1, 2].map((j) => p[2][0][j] - p[0][0][j]);
        const g = (u[1] * w[2] - u[2] * w[1]) * n[0] + (u[2] * w[0] - u[0] * w[2]) * n[1] + (u[0] * w[1] - u[1] * w[0]) * n[2];
        for (const i of g < 0 ? [0, 2, 1] : [0, 1, 2]) this.vert(p[i][0], n, M(p[i][1], p[i][2]));
      }
    }
  }

  // ---------------------------------------------------------- 輪郭（loft 用：点・外向きの法線・半径）
  function polyShape(v) {
    const n = v.length, out = [];
    let area = 0;
    for (let i = 0; i < n; i++) { const a = v[i], b = v[(i + 1) % n]; area += a[0] * b[1] - b[0] * a[1]; }
    const s = area < 0 ? -1 : 1;
    for (let i = 0; i < n; i++) {
      const a = v[i], b = v[(i + 1) % n], dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy) || 1, nx = s * dy / l, ny = -s * dx / l;
      out.push({ x: a[0], y: a[1], nx, ny, r: 0 }, { x: b[0], y: b[1], nx, ny, r: 0 });
    }
    return out;
  }
  // 角を半径 r で丸めた凸多角形
  function roundShape(v, r) {
    const e = polyShape(v), n = e.length, out = [];
    for (let i = 0; i < n; i += 2) {
      const p = e[(i + n - 1) % n], q = e[i];
      const a0 = Math.atan2(p.ny, p.nx);
      let d = Math.atan2(q.ny, q.nx) - a0;
      while (d > Math.PI) d -= Math.PI * 2;
      while (d < -Math.PI) d += Math.PI * 2;
      for (let k = 0; k <= 5; k++) { const a = a0 + d * k / 5; out.push({ x: q.x, y: q.y, nx: Math.cos(a), ny: Math.sin(a), r }); }
    }
    return out;
  }
  // フリッパー（太さの違う2つの円をつないだ形。支点が原点、+x 向き）
  function flipperShape(L, r1, r2) {
    const t = Math.acos(clamp((r1 - r2) / L, -1, 1)), out = [];
    for (let k = 0; k <= 8; k++) { const a = -t + 2 * t * k / 8; out.push({ x: L, y: 0, nx: Math.cos(a), ny: Math.sin(a), r: r2 }); }
    for (let k = 0; k <= 12; k++) { const a = t + (Math.PI * 2 - 2 * t) * k / 12; out.push({ x: 0, y: 0, nx: Math.cos(a), ny: Math.sin(a), r: r1 }); }
    return out;
  }
  function ringPoly(x, y, r, n) { const o = []; for (let i = 0; i < n; i++) { const a = i / n * Math.PI * 2; o.push([x + Math.cos(a) * r, y + Math.sin(a) * r]); } return o; }
  function arrowPoly(x, y, ang, s) {
    const c = Math.cos(ang), d = Math.sin(ang);
    return [[s, 0], [-s * 0.6, -s * 0.7], [-s * 0.2, 0], [-s * 0.6, s * 0.7]].map((p) => [x + p[0] * c - p[1] * d, y + p[0] * d + p[1] * c]);
  }
  function decoPoly(o) {
    const a = o.angle * DEG, r = o.r;
    if (o.shape === 'circle') return ringPoly(o.x, o.y, r, 24);
    if (o.shape === 'arrow') return arrowPoly(o.x, o.y, a - Math.PI / 2, r);
    if (o.shape === 'heart') {
      const pts = [], k = r / 16, c = Math.cos(a), s = Math.sin(a);
      for (const b of [[[0, 14], [-24, -2], [-12, -20], [0, -8]], [[0, -8], [12, -20], [24, -2], [0, 14]]]) {
        for (let i = 0; i < 12; i++) {
          const t = i / 12, u = 1 - t, w = [u * u * u, 3 * u * u * t, 3 * u * t * t, t * t * t];
          const x = k * w.reduce((q, g, j) => q + g * b[j][0], 0), y = k * w.reduce((q, g, j) => q + g * b[j][1], 0);
          pts.push([o.x + x * c - y * s, o.y + x * s + y * c]);
        }
      }
      return pts;
    }
    const n = o.shape === 'diamond' ? 2 : 5, inner = o.shape === 'diamond' ? 0.55 : 0.45, pts = [];
    for (let i = 0; i < n * 2; i++) { const b = a + i * Math.PI / n - Math.PI / 2, q = i % 2 ? r * inner : r; pts.push([o.x + Math.cos(b) * q, o.y + Math.sin(b) * q]); }
    return pts;
  }

  // ---------------------------------------------------------- シェーダー
  const GLSL_VERT = `#version 300 es
layout(location=0) in vec3 aPos;
layout(location=1) in vec3 aNor;
layout(location=2) in vec3 aCol;
layout(location=3) in vec4 aPar;
uniform mat4 uVP, uModel, uSVP;
uniform vec3 uBend;
uniform float uMir;
out vec3 vW, vN, vC, vS, vG;
void main() {
  vec3 p = aPos;
  p.xy += uBend.xy * uBend.z * 4.0 * aPar.w * (1.0 - aPar.w);
  vec4 w = uModel * vec4(p, 1.0);
  vN = mat3(uModel) * aNor;
  vW = w.xyz; vC = aCol; vG = aPar.xyz;
  vS = (uSVP * vec4(w.xyz + normalize(vN) * 1.5, 1.0)).xyz * 0.5 + 0.5;
  w.z *= uMir;
  gl_Position = uVP * w;
}`;
  // uKind：0 部品 / 1 ボール / 2 盤面 / 3 背板 / 4 単色（隠れたボールの透かし）
  const GLSL_FRAG = `#version 300 es
precision highp float;
precision highp int;
precision highp sampler2DShadow;
in vec3 vW, vN, vC, vS, vG;
uniform sampler2DShadow uShadow;
uniform sampler2D uTex;
uniform vec3 uEye, uSun, uSunC, uAmb, uSky, uGnd, uTint;
uniform vec4 uLP[8];
uniform vec3 uLC[8];
uniform int uLN, uKind;
uniform float uMir, uShOn, uAlpha;
uniform vec2 uFx, uTable;
out vec4 outC;
float shade() {
  if (uShOn < 0.5 || vS.x < 0.0 || vS.x > 1.0 || vS.y < 0.0 || vS.y > 1.0) return 1.0;
  vec2 px = 1.0 / vec2(textureSize(uShadow, 0));
  float s = 0.0;
  for (int i = 0; i < 4; i++) s += texture(uShadow, vec3(vS.xy + px * (vec2(float(i & 1), float(i >> 1)) * 2.4 - 1.2), vS.z));
  return s * 0.25;
}
vec3 env(vec3 r) {
  vec3 c = mix(uGnd, uSky, smoothstep(-0.2, 1.0, r.z));
  float a = smoothstep(0.2, 0.06, abs(r.x + 0.4)) * smoothstep(0.8, 0.45, abs(r.y));
  float b = smoothstep(0.14, 0.04, abs(r.x - 0.46)) * smoothstep(0.7, 0.4, abs(r.y));
  return c + (a * 1.5 + b * 0.8) * smoothstep(0.15, 0.5, r.z);
}
vec3 finish(vec3 c) {
  c = mix(c, 0.7 + 0.3 * (1.0 - exp(-(c - 0.7) / 0.3)), step(0.7, c));
  return pow(max(c, 0.0), vec3(1.0 / 2.2));
}
void main() {
  if (uKind == 4) { outC = vec4(uTint, uAlpha); return; }
  if (uKind == 3) { outC = vec4(finish(texture(uTex, vC.xy).rgb), 0.0); return; }
  if (uMir < 0.0 && vW.z < 0.0) discard;
  vec3 N = normalize(vN), V = normalize(uEye - vW), H = normalize(V + uSun), c;
  float sh = shade(), nl = max(dot(N, uSun), 0.0), nh = max(dot(N, H), 0.0);
  float fr = 0.04 + 0.96 * pow(1.0 - max(dot(N, V), 0.0), 5.0);
  vec3 lit = uAmb * (0.75 + 0.25 * N.z) + uSunC * nl * sh, lamp = vec3(0.0), shine = vec3(0.0);
  for (int i = 0; i < uLN; i++) {
    vec3 d = uLP[i].xyz - vW;
    float q = length(d), at = max(1.0 - q / uLP[i].w, 0.0);
    at *= at; d /= max(q, 0.001);
    lamp += uLC[i] * at * (0.3 + 0.7 * max(dot(N, d), 0.0));
    shine += uLC[i] * at * pow(max(dot(N, normalize(d + V)), 0.0), 36.0);
  }
  if (uKind == 2) {
    vec4 t = texture(uTex, vC.xy);
    if (t.a < 0.5) discard;
    c = t.rgb * (lit + lamp) + lamp * 0.09 + shine * 0.35 + pow(nh, 90.0) * 0.05 * sh;
    outC = vec4(finish(c), uAlpha);
    return;
  }
  if (uKind == 1) {
    vec3 r = reflect(-V, N), up = env(r);
    float k = vW.z / max(-r.z, 0.03);
    vec2 uv = (vW.xy + r.xy * k) / uTable;
    vec3 fl = textureLod(uTex, clamp(uv, 0.0, 1.0), 1.5 + k * 0.03).rgb * 1.6 + uGnd * 0.35;
    fl *= smoothstep(0.0, 14.0, k) * 0.9 + 0.1;
    c = mix(fl, up, smoothstep(-0.12, 0.1, r.z));
    // ボールはいちばん目で追うもの。暗い盤面でも埋もれないよう、地の明るさを持たせる
    c = c * mix(uTint, vec3(1.0), 0.2) * 1.25 + uTint * (0.13 + lit * (0.3 + 0.25 * N.z));
    c += (pow(nh, 200.0) * 2.5 + pow(nh, 20.0) * 0.4) * (0.4 + 0.6 * sh) + shine * 1.6 + lamp * 0.3 + (uSky + 0.25) * fr * 0.9;
    outC = vec4(finish(c), 1.0);
    return;
  }
  float gloss = vG.y;
  c = vC * (lit + lamp) + (env(reflect(-V, N)) * (fr + 0.09) + uSunC * pow(nh, mix(14.0, 120.0, gloss)) * 0.9 * sh + shine) * gloss;
  c += vC * vG.x * uFx.y + mix(vC, vec3(1.0), 0.65) * vG.z * uFx.x;
  if (uMir < 0.0) c *= exp(-vW.z * 0.025);
  outC = vec4(finish(c), uAlpha);
}`;
  const GLSL_DEPTH_FRAG = `#version 300 es
precision mediump float;
void main() {}`;
  // 光のにじみ・火花・衝撃波
  const GLSL_SPRITE_VERT = `#version 300 es
layout(location=0) in vec3 aC;
layout(location=1) in vec2 aQ;
layout(location=2) in vec4 aCol;
layout(location=3) in vec2 aS;
uniform mat4 uVP;
uniform vec3 uR, uU;
out vec2 vQ; out vec4 vCol; flat out float vK;
void main() {
  vec3 p = aC + (mod(aS.y, 2.0) > 0.5 ? vec3(aQ, 0.0) : uR * aQ.x + uU * aQ.y) * aS.x;
  vQ = aQ; vCol = aCol; vK = aS.y;
  gl_Position = uVP * vec4(p, 1.0);
}`;
  const GLSL_SPRITE_FRAG = `#version 300 es
precision mediump float;
in vec2 vQ; in vec4 vCol; flat in float vK;
out vec4 outC;
void main() {
  float d = length(vQ), a, k = 0.0;
  if (d > 1.0) discard;
  if (vK < 1.5) { a = (1.0 - d) * (1.0 - d); }
  else if (vK < 2.5) { a = smoothstep(1.0, 0.55, d); k = 1.0; }
  else { a = smoothstep(0.62, 0.86, d) * smoothstep(1.0, 0.92, d); k = 0.5; }
  a *= vCol.a;
  outC = vec4(vCol.rgb * a, a * k);
}`;
  const SPRITE = { glow: 0, pool: 1, spark: 2, ring: 3 };   // 奇数は盤面に寝かせて描く

  let webgl2 = null;
  function canUse3D() {
    if (webgl2 !== null) return webgl2;
    webgl2 = false;
    try {
      const gl = document.createElement('canvas').getContext('webgl2');
      if (gl) { webgl2 = true; const x = gl.getExtension('WEBGL_lose_context'); if (x) x.loseContext(); }
    } catch (e) { /* 使えない環境では平面表示 */ }
    return webgl2;
  }

  class View3D {
    constructor(canvas, opts) {
      this.canvas = canvas;
      this.opts = opts || {};
      this.cam = { yaw: 0, tilt: 0, zoom: 1, px: 0, py: 0 };    // エディタの視点操作（作品には保存しない）
      this.inset = { l: 0, b: 0 };                              // 画面の左・下で、台を重ねたくない幅（px）
      this.sway = { x: 0, y: 0 };
      this.quality = 0;                                         // 0 きれい / 1 映り込みなし / 2 影もなし
      this.w = this.h = this.dpr = 1;
      this.anim = new Map();
      this.sparks = [];
      this.key = '';
      const gl = canvas.getContext('webgl2', { alpha: false, antialias: true, powerPreference: 'high-performance' });
      if (!gl) throw new Error('WebGL2 is not available');
      this.gl = gl;
      canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); this.lost = true; });
      canvas.addEventListener('webglcontextrestored', () => { this.lost = false; this.setup(); this.key = ''; if (this.p) this.setProject(this.p); if (this.opts.onReady) this.opts.onReady(); });
      this.setup();
    }

    setup() {
      const gl = this.gl;
      const build = (vs, fs) => {
        const pr = gl.createProgram();
        for (const [type, src] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]]) {
          const s = gl.createShader(type);
          gl.shaderSource(s, src);
          gl.compileShader(s);
          if (!gl.getShaderParameter(s, gl.COMPILE_STATUS) && !gl.isContextLost()) throw new Error('shader: ' + gl.getShaderInfoLog(s));
          gl.attachShader(pr, s);
        }
        gl.linkProgram(pr);
        if (!gl.getProgramParameter(pr, gl.LINK_STATUS) && !gl.isContextLost()) throw new Error('program: ' + gl.getProgramInfoLog(pr));
        const u = {}, n = gl.getProgramParameter(pr, gl.ACTIVE_UNIFORMS) || 0;
        for (let i = 0; i < n; i++) { const nm = gl.getActiveUniform(pr, i).name; u[nm.replace('[0]', '')] = gl.getUniformLocation(pr, nm); }
        return { pr, u };
      };
      this.main = build(GLSL_VERT, GLSL_FRAG);
      this.depth = build(GLSL_VERT, GLSL_DEPTH_FRAG);
      this.sprite = build(GLSL_SPRITE_VERT, GLSL_SPRITE_FRAG);
      const layout = (list, stride) => {
        const vao = gl.createVertexArray(), buf = gl.createBuffer();
        gl.bindVertexArray(vao);
        gl.bindBuffer(gl.ARRAY_BUFFER, buf);
        let off = 0;
        list.forEach((n, i) => { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, n, gl.FLOAT, false, stride * 4, off); off += n * 4; });
        return { vao, buf };
      };
      this.mesh = layout([3, 3, 3, 4], VSIZE);
      this.quads = layout([3, 2, 4, 2], 11);
      this.tex = gl.createTexture();
      this.boardTex = gl.createTexture();
      // 影：光の側から見た奥行きだけを描く
      this.shTex = gl.createTexture();
      gl.bindTexture(gl.TEXTURE_2D, this.shTex);
      this.shW = 1024; this.shH = 2048;
      gl.texStorage2D(gl.TEXTURE_2D, 1, gl.DEPTH_COMPONENT24, this.shW, this.shH);
      for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE],
        [gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE], [gl.TEXTURE_COMPARE_FUNC, gl.LEQUAL]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
      this.shFB = gl.createFramebuffer();
      gl.bindFramebuffer(gl.FRAMEBUFFER, this.shFB);
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, this.shTex, 0);
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    }

    dispose() {
      const x = this.gl.getExtension('WEBGL_lose_context');
      if (x) x.loseContext();
      this.lost = true;
    }

    setSize(w, h, dpr) {
      w = Math.max(1, Math.round(w)); h = Math.max(1, Math.round(h));
      dpr *= [1, 0.8, 0.6][this.quality];
      const pw = Math.max(1, Math.round(w * dpr)), ph = Math.max(1, Math.round(h * dpr));
      if (this.canvas.width !== pw || this.canvas.height !== ph) { this.canvas.width = pw; this.canvas.height = ph; }
      this.w = w; this.h = h; this.dpr = dpr;
      this.fitKey = '';
    }

    // テーブルの内容が変わったときだけ、形と盤面の絵を作り直す
    setProject(p) {
      const T = p.table, key = p.title + '|' + JSON.stringify(p.objects) + '|' + JSON.stringify(T, (k, v) => (k === 'bgImage' || k === 'camTilt' ? undefined : v));
      this.p = p; this.T = T;
      if (this.lost) return;
      if (key === this.key && this.bgImage === T.bgImage) {
        if (this.rough && !this.draft) this.paintFloor();          // ドラッグが終わったら、盤面の絵を精細に描き直す
        return;
      }
      this.key = key; this.bgImage = T.bgImage; this.fitKey = '';
      this.buildMesh();
      this.turn = this.draft ? (this.turn || 0) + 1 : 0;
      if (this.turn % 3) this.rough = true; else this.paintFloor();   // ドラッグ中、時間のかかる盤面の絵は3回に1回だけ
      this.paintBoard();
    }

    // ---------------------------------------------------------- 部品の形
    buildMesh() {
      const T = this.T, b = new MeshBuilder(), items = this.items = [], rel = clamp(T.relief, 0.4, 2);
      const metal = mat('#c9d2e6', 0, 1), rubber = mat('#f3ead6', 0, 0.25);
      // 動く部品：形を1つ作り、描くたびに位置・光り方を決める
      const part = (o, make, pose, noShadow) => { const first = b.count; make(); items.push({ o, first, count: b.count - first, pose, noShadow }); };
      const railH = this.railH = HEIGHT.wall * rel + 7;
      const objs = this.p.objects;

      objs.forEach((o, i) => {
        const c = o.color || T.wallColor, k = rel * clamp(o.tall || 1, 0.3, 3), up = (i % 9) * 0.04; // 重なった部品の上面がちらつかないように少しずらす
        switch (o.type) {
          case 'wall': case 'curve': {
            const H = HEIGHT.wall * k + up, r = o.thick, h = Math.max(1, H - r * 0.9), body = mat(mix(c, '#000000', 0.5), 0.1, 0.5), neon = mat(c, 0.8, 0.6);
            const pts = [[r, 0, body], [r, h, body]];
            for (let j = 1; j <= 8; j++) { const a = j / 8 * Math.PI; pts.push([r * Math.cos(a), h + r * 0.9 * Math.sin(a), neon]); }
            pts.push([-r, 0, body]);
            b.sweep(o.type === 'wall' ? [[o.x1, o.y1], [o.x2, o.y2]] : bezierPts(o), pts);
            break;
          }
          case 'post': {
            const H = HEIGHT.post * k, r = o.r, top = mat(c, 0.12, 0.9), base = mat(mix(c, '#000000', 0.45), 0, 0.5);
            b.lathe(o.x, o.y, [[r * 0.8, 0, base], [r * 0.8, 6, base], [r, 8, rubber], [r, 16, rubber], [r * 0.8, 18, base], [r * 0.8, H - r * 0.5, top], [r * 0.6, H - r * 0.16, top], [r * 0.3, H - r * 0.03, top], [0, H, top]], 20);
            break;
          }
          case 'bumper': {
            const r = o.r, H = HEIGHT.bumper * k, z = H * 0.6, dark = mat(mix(c, '#000000', 0.62), 0.05, 0.7), band = mat(c, 0.75, 0.5, 0.6);
            b.lathe(o.x, o.y, [[r * 1.1, 0, dark], [r * 1.1, 2.5, dark], [r, 4, dark], [r, 9, dark], [r, 9, band], [r, 15, band], [r, 15, dark], [r * 0.94, z, dark]], 36);
            const cap = mat(c, 0.42, 0.9, 0.9), ring = mat('#ffffff', 0.35, 0.8, 0.9), core = mat(mix(c, '#ffffff', 0.35), 0.5, 0.9, 1), d = H - z;
            const dome = (q) => d * Math.sqrt(Math.max(0, 1 - q * q * 0.92));
            const cp = [[r * 1.0, 0, cap], [r * 1.05, d * 0.12, cap]];
            for (const [q, m] of [[0.94, cap], [0.82, cap], [0.68, cap], [0.56, cap], [0.44, ring], [0.3, core], [0.15, core], [0, core]]) cp.push([r * q, dome(q), m]);
            part(o, () => b.lathe(0, 0, cp, 36), (s) => {
              const f = s ? s.flash : 0;
              return { m: place(o.x, o.y, z, 0, 1 + 0.12 * f, 1 + 0.12 * f, 1 - 0.35 * f), flash: f * 1.3, glow: 1 };
            });
            break;
          }
          case 'slingshot': {
            const n = slingNormal(o), H = HEIGHT.sling * k, tri = [[o.x1, o.y1], [o.x2, o.y2], [o.x3, o.y3]], ctr = [(o.x1 + o.x2 + o.x3) / 3, (o.y1 + o.y2 + o.y3) / 3];
            const body = mat(mix(c, '#000000', 0.7), 0.1, 0.3), plate = mat(mix(c, '#000000', 0.35), 0.16, 0.9), edge = mat(c, 0.6, 0.8), band = mat(mix(c, '#ffffff', 0.55), 0.25, 0.4, 1);
            const sh = roundShape(tri, 4);
            b.loft(sh, [[-9, 0, body], [-9, H - 4, body], [-5.5, H - 4, edge], [-5.5, H - 1.5, edge], [-7, H, plate]], ctr, plate);
            for (const p of tri) b.lathe(p[0], p[1], [[3.2, 0, metal], [3.2, H + 1, metal], [2, H + 2.5, metal], [0, H + 3, metal]], 12);
            b.tube([[o.x2, o.y2, 12], [o.x3, o.y3, 12], [o.x1, o.y1, 12]], 3, mat(mix(c, '#ffffff', 0.55), 0.15, 0.4));
            // はじく面のゴム（当たるとふくらむ）と、上面の矢印ランプ
            part(o, () => {
              const path = [];
              for (let j = 0; j <= 12; j++) path.push([o.x1 + (o.x2 - o.x1) * j / 12, o.y1 + (o.y2 - o.y1) * j / 12, 12]);
              b.tube(path, 4, band, null, true);
              b.flat(arrowPoly(ctr[0], ctr[1], Math.atan2(n[1], n[0]), 8), ctr, H + 0.4, mat(c, 0.9, 0.5, 1));
            }, (s) => { const f = s ? s.flash : 0; return { flash: f, glow: 1, bend: [n[0], n[1], f * 9] }; });
            break;
          }
          case 'flipper': {
            const g = flipperGeom(o), H = HEIGHT.flipper * rel, body = mat(c, 0.08, 0.7), rub = mat(mix(c, '#ff2a6d', 0.75), 0.22, 0.35);
            part(o, () => {
              b.loft(flipperShape(o.length, g.r1, g.r2), [[-2, 2, body], [-2, 5, body], [0, 5.5, rub], [0, H - 5, rub], [-2, H - 4.5, body], [-2, H - 1.5, body], [-3.5, H, body]], [o.length * 0.4, 0], body);
              b.lathe(0, 0, [[g.r1 * 0.42, H - 1, metal], [g.r1 * 0.42, H + 2, metal], [g.r1 * 0.25, H + 3, metal], [0, H + 3.2, metal]], 16);
            }, (s) => ({ m: place(o.x, o.y, 0, s && s.ang !== undefined ? s.ang : g.rest), flash: 0, glow: 1 }));
            break;
          }
          case 'target': case 'droptarget': {
            const drop = o.type === 'droptarget', H = HEIGHT.target * rel, r = 5, face = mat(c, 0.85, 0.6, 0.8), line = mat('#ffffff', 0.5, 0.6, 0.8), id = o.id;
            part(o, () => b.sweep([[o.x1, o.y1], [o.x2, o.y2]], [[r, 0, face], [r, H - 2, face], [r - 1.8, H, face], [1.3, H, face], [0, H, line], [-1.3, H, line], [-(r - 1.8), H, face], [-r, H - 2, face], [-r, 0, face]]),
              (s, dt) => {
                const on = drop ? !(s && s.down) : !!(s && s.lit) || !s;
                const dz = drop ? this.ease(id, s && s.down ? -H - 3 : 0, dt, 16) : 0;
                return { m: place(0, 0, dz), flash: s ? s.flash : 0, glow: on ? 1 : 0.06 };
              });
            break;
          }
          case 'rollover': {
            const r = o.r;
            part(o, () => {
              const rim = mat(c, 0.7, 0.6, 0.6), lens = mat(mix(c, '#000000', 0.25), 0.75, 0.9, 0.8), mark = mat(mix(c, '#ffffff', 0.6), 0.8, 0.5, 0.8);
              b.lathe(o.x, o.y, [[r, 0.2, rim], [r - 0.6, 1.2, rim], [r - 2.4, 1.2, rim], [r - 3, 0.7, rim], [0, 0.8, lens]], 28);
              b.flat(arrowPoly(o.x, o.y + r * 0.1, -Math.PI / 2, r * 0.55), [o.x, o.y], 1.3, mark);
            }, (s) => ({ flash: s ? s.flash * 0.6 : 0, glow: s && s.lit ? 1.15 : 0.2 }), true);
            // ボールが踏むワイヤー
            const w = [];
            for (let j = 0; j <= 10; j++) w.push([o.x, o.y - r * 0.8 + r * 1.6 * j / 10, 1 + 4.5 * Math.sin(j / 10 * Math.PI)]);
            b.tube(w, 0.9, metal, () => [1, 0, 0]);
            break;
          }
          case 'hole': {
            const r = o.r, wall = mat(mix(c, '#000000', 0.55), 0.3, 0.3), deep = mat(mix(c, '#000000', 0.9), 0, 0.2), rim = mat(c, 0.6, 0.9, 0.8), D = 30;
            b.lathe(o.x, o.y, [[r, 0, wall], [r - 1, -7, wall], [r - 2, -D, deep], [0, -D, deep]], 28);
            part(o, () => {
              const p = [];
              for (let j = 0; j <= 7; j++) { const a = j / 7 * Math.PI; p.push([r + 0.5 + 3 * Math.cos(a), 0.2 + 2.6 * Math.sin(a), rim]); }
              b.lathe(o.x, o.y, p, 32);
            }, (s, dt, time) => ({ flash: s ? (s.holding ? 0.5 + 0.5 * Math.sin(time * 18) : s.flash) : 0, glow: 1 }), true);
            break;
          }
          case 'gate': {
            const dx = o.x2 - o.x1, dy = o.y2 - o.y1, L = Math.hypot(dx, dy), H = HEIGHT.gate * rel, id = o.id;
            for (const p of [[o.x1, o.y1], [o.x2, o.y2]]) b.lathe(p[0], p[1], [[2, 0, metal], [2, H + 1, metal], [0, H + 2.4, metal]], 10);
            b.tube([[o.x1, o.y1, H], [o.x2, o.y2, H]], 1.2, metal);
            // 押されると上へ開く扉
            part(o, () => {
              const m = mat(c, 0.45, 0.6, 0.6);
              for (let j = 0; j < 3; j++) { const z = -(H - 5) * (j + 1) / 3; b.tube([[-L / 2 + 2, 0, z], [L / 2 - 2, 0, z]], 1.1, m); }
              for (const x of [-L / 2 + 2, 0, L / 2 - 2]) b.tube([[x, 0, 0], [x, 0, -(H - 5)]], 1.1, m, () => [0, 1, 0]);
            }, (s, dt) => {
              const a = this.ease(id, s && s.flash > 0.75 ? 1.25 : 0, dt, s && s.flash > 0.75 ? 30 : 9);
              return { m: mul4(place((o.x1 + o.x2) / 2, (o.y1 + o.y2) / 2, H, Math.atan2(dy, dx)), rotX(a)), flash: 0, glow: 1 };
            });
            break;
          }
          case 'plunger': {
            const bottom = Math.min(T.height, o.y + 90), len = Math.max(20, bottom - o.y - 10), steel = mat(mix(c, '#ffffff', 0.25), 0, 1), dark = mat(mix(c, '#000000', 0.35), 0, 0.8);
            const axis = new Float32Array([1, 0, 0, 0, 0, 0, -1, 0, 0, 1, 0, 0, 0, 0, 0, 1]);  // z軸 → y軸
            const top = (s) => o.y + (s ? s.pull || 0 : 0) * PLUNGER_TRAVEL;
            part(o, () => {
              b.tf = axis;
              b.lathe(0, 0, [[0, 0, steel], [9, 0, steel], [11, 1.5, steel], [11, 8.5, steel], [9, 10, steel], [0, 10, steel]], 22);
              b.lathe(0, 0, [[3, 9, dark], [3, len + 11, dark], [0, len + 12, dark]], 12);
              b.tf = null;
            }, (s) => ({ m: place(o.x, top(s), 12), flash: 0, glow: 1 }));
            part(o, () => {
              const p = [], N = 84;
              for (let j = 0; j <= N; j++) { const a = j / N * Math.PI * 14; p.push([Math.cos(a) * 7.5, j / N * len, Math.sin(a) * 7.5]); }
              b.tube(p, 1.3, dark, (j) => { const a = j / N * Math.PI * 14; return [Math.cos(a), 0, Math.sin(a)]; });
            }, (s) => { const t = top(s) + 10; return { m: place(o.x, t, 12, 0, 1, Math.max(0.1, (bottom - t) / len), 1), flash: 0, glow: 1 }; });
            break;
          }
          case 'deco': {
            const lamp = mat(c, 1, 0.5);
            part(o, () => b.flat(decoPoly(o), [o.x, o.y], 0.6 + up, lamp), (s, dt, time) => ({ flash: 0, glow: this.blink(o, time) }), true);
            break;
          }
        }
      });

      // 台のふちと前のバー
      const W = T.width, H = T.height, cab = mat(mix(T.bg2, '#05060c', 0.45), 0, 0.5), trim = mat(mix(T.wallColor, '#1c2236', 0.72), 0.03, 1);
      b.box(-RAIL, -RAIL, -CAB, 0, H + 34, railH, cab, trim);
      b.box(W, -RAIL, -CAB, W + RAIL, H + 34, railH, cab, trim);
      b.box(0, -RAIL, -CAB, W, 0, railH, cab, trim);
      b.box(0, H + 14, -CAB, W, H + 34, 5, cab, trim);
      b.flat([[0, H], [W, H], [W, H + 14], [0, H + 14]], [W / 2, H + 7], -CAB, mat('#05060c', 0, 0));
      const fixed = b.count;
      const f0 = b.count;
      b.sheet([0, 0, 0], [W, 0, 0], [W, H, 0], [0, H, 0], [0, 0, 1]);
      const f1 = b.count;
      b.sheet([0, -RAIL, railH + 118], [W, -RAIL, railH + 118], [W, -RAIL, railH], [0, -RAIL, railH], [0, 1, 0]);
      const f2 = b.count, R = 1, sph = [];
      for (let j = 0; j <= 20; j++) { const a = -Math.PI / 2 + j / 20 * Math.PI; sph.push([Math.cos(a) * R, Math.sin(a) * R, metal]); }
      b.lathe(0, 0, sph, 32);
      this.range = { floor: [f0, f1 - f0], board: [f1, f2 - f1], ball: [f2, b.count - f2] };

      // 動かない部品は、動く部品のあいだをつないだ範囲ごとにまとめて描く
      this.still = [];
      let at = 0;
      for (const it of items) { if (it.first > at) this.still.push([at, it.first - at]); at = it.first + it.count; }
      if (fixed > at) this.still.push([at, fixed - at]);

      const gl = this.gl;
      gl.bindVertexArray(this.mesh.vao);
      gl.bindBuffer(gl.ARRAY_BUFFER, this.mesh.buf);
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(b.a), gl.STATIC_DRAW);
      this.triangles = b.count / 3;
      this.lightMatrix();
    }

    // 目標の値へなめらかに近づける（倒れる的・ゲートの扉など）
    ease(id, to, dt, rate) {
      const v = this.anim.has(id) ? this.anim.get(id) : to, n = v + (to - v) * Math.min(1, dt * rate);
      this.anim.set(id, n);
      return n;
    }
    blink(o, time) { return o.blink ? 0.3 + 0.7 * (0.5 + 0.5 * Math.sin(time * 4 + o.x * 0.05 + o.y * 0.03)) : 1; }

    lightMatrix() {
      const W = this.T.width, H = this.T.height, L = SUN, r = unit([L[2], 0, -L[0]]);
      const u = [L[1] * r[2] - L[2] * r[1], L[2] * r[0] - L[0] * r[2], L[0] * r[1] - L[1] * r[0]];
      const lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9];
      for (const x of [-RAIL, W + RAIL]) for (const y of [-RAIL, H + 40]) for (const z of [-20, 90]) {
        [r, u, L].forEach((a, i) => { const d = a[0] * x + a[1] * y + a[2] * z; lo[i] = Math.min(lo[i], d); hi[i] = Math.max(hi[i], d); });
      }
      const s = [2 / (hi[0] - lo[0]), 2 / (hi[1] - lo[1]), -2 / (hi[2] - lo[2])];
      const t = [-(hi[0] + lo[0]) / (hi[0] - lo[0]), -(hi[1] + lo[1]) / (hi[1] - lo[1]), (hi[2] + lo[2]) / (hi[2] - lo[2])];
      this.svp = new Float32Array([r[0] * s[0], u[0] * s[1], L[0] * s[2], 0, r[1] * s[0], u[1] * s[1], L[1] * s[2], 0, r[2] * s[0], u[2] * s[1], L[2] * s[2], 0, t[0], t[1], t[2], 1]);
    }

    // ---------------------------------------------------------- 盤面の絵（平面表示と同じ描画を使い、部品の照り返しと影を足す）
    paintFloor() {
      const p = this.p, T = this.T, S = Math.min(2048 / Math.max(T.width, T.height), 2.2) * (this.draft ? 0.4 : 1);
      this.rough = !!this.draft;                                  // draft：エディタでドラッグ中。粗くても速い方がよい
      const cv = this.floorCv = this.floorCv || document.createElement('canvas');
      cv.width = Math.round(T.width * S); cv.height = Math.round(T.height * S);
      const ctx = cv.getContext('2d');
      ctx.setTransform(S, 0, 0, S, 0, 0);
      drawBackground(ctx, T, { onImage: () => { if (this.p === p) { this.paintFloor(); if (this.opts.onReady) this.opts.onReady(); } } }, p);
      const line = (pts, w) => { ctx.lineWidth = w; ctx.beginPath(); pts.forEach((q, i) => (i ? ctx.lineTo(q[0], q[1]) : ctx.moveTo(q[0], q[1]))); ctx.stroke(); };
      const pool = (x, y, r, c, a) => {
        const g = ctx.createRadialGradient(x, y, 0, x, y, r);
        g.addColorStop(0, rgba(c, a)); g.addColorStop(0.45, rgba(c, a * 0.5)); g.addColorStop(1, rgba(c, 0));
        ctx.fillStyle = g; circle(ctx, x, y, r); ctx.fill();
      };
      for (const o of p.objects) if (o.type === 'text') drawObject(ctx, o, T, null, { px: S });
      ctx.lineCap = ctx.lineJoin = 'round';
      const wallPts = (o) => (o.type === 'wall' ? [[o.x1, o.y1], [o.x2, o.y2]] : bezierPts(o));
      for (const o of p.objects) {
        const c = o.color || T.wallColor;
        ctx.save();
        if (o.type === 'wall' || o.type === 'curve') {
          ctx.globalAlpha = 0.6; ctx.shadowColor = c; ctx.strokeStyle = c;
          ctx.shadowBlur = 34 * S; line(wallPts(o), o.thick * 2);
          ctx.shadowBlur = 12 * S; line(wallPts(o), o.thick * 2);
        } else if (o.type === 'bumper') pool(o.x, o.y, o.r * 2.3, c, 0.5);
        else if (o.type === 'target' || o.type === 'droptarget') pool((o.x1 + o.x2) / 2, (o.y1 + o.y2) / 2, 34, c, 0.3);
        else if (o.type === 'slingshot') pool((o.x1 + o.x2 + o.x3) / 3, (o.y1 + o.y2 + o.y3) / 3, 70, c, 0.28);
        else if (o.type === 'hole') pool(o.x, o.y, o.r * 2, c, 0.45);
        ctx.restore();
      }
      // 部品の足元の暗がり
      ctx.save();
      ctx.shadowColor = 'rgba(0,0,0,0.75)'; ctx.shadowBlur = 7 * S; ctx.fillStyle = ctx.strokeStyle = 'rgba(0,0,0,0.8)';
      for (const o of p.objects) {
        if (o.type === 'wall' || o.type === 'curve') line(wallPts(o), o.thick * 1.6);
        else if (o.type === 'bumper' || o.type === 'post') { circle(ctx, o.x, o.y, o.r); ctx.fill(); }
        else if (o.type === 'slingshot') { ctx.beginPath(); ctx.moveTo(o.x1, o.y1); ctx.lineTo(o.x2, o.y2); ctx.lineTo(o.x3, o.y3); ctx.fill(); }
        else if (o.type === 'target' || o.type === 'droptarget') line([[o.x1, o.y1], [o.x2, o.y2]], 11);
      }
      ctx.restore();
      for (const o of p.objects) {
        if (o.type === 'gate') {
          const n = gateNormal(o);
          ctx.fillStyle = rgba(o.color, 0.6);
          arrow(ctx, (o.x1 + o.x2) / 2 + n[0] * 12, (o.y1 + o.y2) / 2 + n[1] * 12, Math.atan2(n[1], n[0]), 7);
        } else if (o.type === 'droptarget') {      // 倒れたあとに残る溝
          ctx.save();
          ctx.setLineDash([3, 5]); ctx.strokeStyle = rgba(o.color, 0.7);
          line([[o.x1, o.y1], [o.x2, o.y2]], 2.5);
          ctx.restore();
        }
      }
      // 穴は盤面をくり抜く
      ctx.globalCompositeOperation = 'destination-out';
      for (const o of p.objects) if (o.type === 'hole') { circle(ctx, o.x, o.y, o.r); ctx.fill(); }
      ctx.globalCompositeOperation = 'source-over';
      this.upload(this.tex, cv, true);
    }

    // 奥に立つ背板（タイトル）
    paintBoard() {
      const T = this.T, cv = this.boardCv = this.boardCv || document.createElement('canvas'), w = cv.width = 1024, h = cv.height = Math.round(1024 * 118 / T.width);
      const ctx = cv.getContext('2d'), g = ctx.createLinearGradient(0, 0, 0, h);
      g.addColorStop(0, mix(T.bg1, '#000000', 0.35)); g.addColorStop(1, mix(T.bg2, T.wallColor, 0.22));
      ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
      const glow = ctx.createRadialGradient(w / 2, h * 1.1, 0, w / 2, h * 1.1, w * 0.55);
      glow.addColorStop(0, rgba(T.wallColor, 0.4)); glow.addColorStop(1, rgba(T.wallColor, 0));
      ctx.fillStyle = glow; ctx.fillRect(0, 0, w, h);
      ctx.strokeStyle = T.wallColor; ctx.lineWidth = 8; ctx.shadowColor = T.wallColor; ctx.shadowBlur = 26;
      ctx.strokeRect(12, 12, w - 24, h - 24);
      const text = this.p.title;
      let size = h * 0.56;
      ctx.font = '900 ' + size + 'px ' + FONT;
      size = Math.min(size, size * (w - 110) / Math.max(1, ctx.measureText(text).width));
      ctx.font = '900 ' + size + 'px ' + FONT;
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillStyle = luminance(T.bg1) > 0.6 ? mix(T.wallColor, '#000000', 0.35) : '#ffffff';
      ctx.shadowBlur = 34;
      ctx.fillText(text, w / 2, h / 2 + size * 0.04);
      this.upload(this.boardTex, cv, false);
    }

    upload(tex, cv, aniso) {
      const gl = this.gl;
      if (this.lost) return;
      gl.bindTexture(gl.TEXTURE_2D, tex);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.SRGB8_ALPHA8, gl.RGBA, gl.UNSIGNED_BYTE, cv);
      gl.generateMipmap(gl.TEXTURE_2D);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      const x = aniso && gl.getExtension('EXT_texture_filter_anisotropic');
      if (x) gl.texParameterf(gl.TEXTURE_2D, x.TEXTURE_MAX_ANISOTROPY_EXT, Math.min(8, gl.getParameter(x.MAX_TEXTURE_MAX_ANISOTROPY_EXT)));
    }

    // ---------------------------------------------------------- カメラ
    // 傾き・向きから、テーブル全体がちょうど収まる距離と画面上の位置を求める
    fit(tilt, yaw) {
      const key = [this.w, this.h, tilt.toFixed(4), yaw.toFixed(4), this.railH, this.inset.l, this.inset.b].join();
      if (key === this.fitKey) return this.fitted;
      const T = this.T, W = T.width, H = T.height, ax = this.axes(tilt, yaw), F = 1 / Math.tan(FOV / 2), asp = this.w / this.h;
      const pts = [];
      for (const x of [-RAIL, W + RAIL]) for (const [y, z] of [[-RAIL, 0], [-RAIL, this.railH], [H + 34, -CAB], [H + 34, this.railH]]) pts.push([x - W / 2, y - H / 2, z]);
      const span = (D) => {
        const b = [1e9, -1e9, 1e9, -1e9];
        for (const p of pts) {
          const d = (v) => v[0] * p[0] + v[1] * p[1] + v[2] * p[2], q = D - d(ax.e), x = d(ax.r) * F / asp / q, y = d(ax.u) * F / q;
          b[0] = Math.min(b[0], x); b[1] = Math.max(b[1], x); b[2] = Math.min(b[2], y); b[3] = Math.max(b[3], y);
        }
        return b;
      };
      const il = 2 * this.inset.l / this.w, ib = 2 * this.inset.b / this.h, padX = 2 - 12 / this.w - il, padY = 2 - 16 / this.h - ib, R = Math.hypot(W, H);
      let lo = R * 0.8, hi = R * 40;
      for (let i = 0; i < 40; i++) { const m = (lo + hi) / 2, b = span(m); if (b[1] - b[0] > padX || b[3] - b[2] > padY) lo = m; else hi = m; }
      const b = span(hi), free = 2 - ib - (b[3] - b[2]);
      this.fitKey = key;
      // 縦に余裕があるときは少し下に寄せる（奥の背板が見え、フリッパーが親指に近くなる）
      this.fitted = { D: hi, sx: il / 2 - (b[0] + b[1]) / 2, sy: -1 + ib + free * 0.36 - b[2] };
      return this.fitted;
    }

    axes(tilt, yaw) {
      const s = Math.sin(tilt), c = Math.cos(tilt), q = Math.sin(yaw), k = Math.cos(yaw);
      return { e: [s * q, s * k, c], r: [k, -q, 0], u: [-c * q, -c * k, s] };
    }

    camera(shake) {
      // 縦長の画面（スマホ）では、寝かせるほど台が小さく見えてしまうので、傾きを少し控えめにする
      const T = this.T, cam = this.cam, slim = clamp((this.w / this.h) / (T.width / T.height) * 2 - 1.6, 0, 1);
      const base = clamp(T.camTilt * (0.62 + 0.38 * slim) + cam.tilt, 0, 80) * DEG, turn = cam.yaw * DEG;
      const f = this.fit(base, turn), tilt = Math.max(0, base - this.sway.y * 1.6 * DEG), ax = this.axes(tilt, turn + this.sway.x * 2.6 * DEG);
      const D = f.D, c = [T.width / 2, T.height / 2, 0], F = 1 / Math.tan(FOV / 2), z = cam.zoom;
      const eye = this.eye = [c[0] + ax.e[0] * D, c[1] + ax.e[1] * D, c[2] + ax.e[2] * D];
      const dot = (v) => -(v[0] * eye[0] + v[1] * eye[1] + v[2] * eye[2]);
      const view = new Float32Array([ax.r[0], ax.u[0], ax.e[0], 0, ax.r[1], ax.u[1], ax.e[1], 0, ax.r[2], ax.u[2], ax.e[2], 0, dot(ax.r), dot(ax.u), dot(ax.e), 1]);
      const R = Math.hypot(T.width, T.height) * 0.6 + 300, n = Math.max(10, D - R), fa = D + R;
      const px = z * f.sx + cam.px + (shake ? shake[0] * 2 / this.w : 0), py = z * f.sy + cam.py - (shake ? shake[1] * 2 / this.h : 0);
      const proj = new Float32Array([F * z * this.h / this.w, 0, 0, 0, 0, F * z, 0, 0, -px, -py, -(fa + n) / (fa - n), -1, 0, 0, -2 * fa * n / (fa - n), 0]);
      this.vp = mul4(proj, view);
      this.ax = ax;
    }

    // テーブルの位置 → 画面の位置（CSSピクセル）
    project(x, y, z) {
      const m = this.vp, w = m[3] * x + m[7] * y + m[11] * z + m[15];
      return { x: ((m[0] * x + m[4] * y + m[8] * z + m[12]) / w * 0.5 + 0.5) * this.w, y: (0.5 - (m[1] * x + m[5] * y + m[9] * z + m[13]) / w * 0.5) * this.h };
    }
    // 画面の位置 → 高さ z の面の上の位置
    unproject(sx, sy, z) {
      const m = this.vp, X = sx / this.w * 2 - 1, Y = 1 - sy / this.h * 2;
      const a = m[0] - X * m[3], b = m[4] - X * m[7], c = -(m[8] - X * m[11]) * z - (m[12] - X * m[15]);
      const d = m[1] - Y * m[3], e = m[5] - Y * m[7], f = -(m[9] - Y * m[11]) * z - (m[13] - Y * m[15]), k = a * e - b * d || 1e-9;
      return { x: (c * e - b * f) / k, y: (a * f - c * d) / k };
    }

    // ---------------------------------------------------------- 当たったときの演出
    burst(x, y, color, n, speed) {
      const c = linear(color);
      for (let i = 0; i < n && this.sparks.length < 90; i++) {
        const a = Math.random() * Math.PI * 2, v = speed * (0.4 + Math.random() * 0.6);
        this.sparks.push({ k: SPRITE.spark, x, y, z: 12, vx: Math.cos(a) * v, vy: Math.sin(a) * v, vz: 90 + Math.random() * 190, t: 0, life: 0.28 + Math.random() * 0.22, r: 1.6 + Math.random() * 1.6, c: c.map((q) => 0.45 + 0.55 * q) });
      }
    }
    wave(x, y, r, color) { this.sparks.push({ k: SPRITE.ring, x, y, z: 2, vx: 0, vy: 0, vz: 0, t: 0, life: 0.3, r, c: linear(color) }); }

    // ---------------------------------------------------------- 1コマ描く
    // f: { st 部品の状態, time, dt, ball, trail, R, follow, shake }
    render(f) {
      const gl = this.gl, T = this.T;
      if (this.lost || !T || !this.items) return;
      const dt = f.dt || 0, time = f.time || 0, st = f.st || null, ball = f.ball || null, R = f.R || T.ballSize;
      // カメラはボールにくっつけず、ゆっくり少しだけ追う（奥行きが感じられ、酔いにくい）
      const tx = ball && f.follow ? clamp(ball.x / T.width * 2 - 1, -1, 1) : 0, ty = ball && f.follow ? clamp(ball.y / T.height * 2 - 1, -1, 1) : 0, q = Math.min(1, dt * 2.2);
      this.sway.x += (tx - this.sway.x) * q; this.sway.y += (ty - this.sway.y) * q;
      this.camera(f.shake);

      const poses = this.items.map((it) => it.pose(st ? st[it.o.id] : null, dt, time));
      let bz = R;
      if (ball) {
        bz = this.ease('#ball', ball.held ? -R * 0.55 : R, ball.held ? dt : dt * 1.6, 16);
        if (ball.y > T.height - 6) bz = R - (ball.y - T.height + 6) * 1.6;    // 落ち口から下へ落ちる
      } else this.anim.delete('#ball');
      const ballM = ball ? place(ball.x, ball.y, bz, 0, R, R, R) : null;

      // ランプ（光っている部品）が盤面・壁・ボールを照らす
      const lamps = [];
      for (const it of this.items) {
        const o = it.o, s = st && st[o.id];
        if (!s) continue;
        const c = o.type === 'bumper' || o.type === 'slingshot' ? s.flash * 2.2 : o.type === 'hole' && s.holding ? 1.2 : o.type === 'rollover' ? (s.lit ? 0.4 : 0) + s.flash * 0.8 : o.type === 'target' || o.type === 'droptarget' ? s.flash * 1.6 : 0;
        if (c > 0.03 && !lamps.some((l) => l.o === o)) { const p = centerOf(o); lamps.push({ o, k: c, p: [p[0], p[1], o.type === 'bumper' ? 44 : 20], r: o.type === 'rollover' ? 80 : 190, c: linear(o.color || T.wallColor) }); }
      }
      lamps.sort((a, b) => b.k - a.k);
      lamps.length = Math.min(lamps.length, MAX_LAMPS);

      const I = place(0, 0, 0), none = [0, 0, 0];
      const drawAll = (u, mirror) => {
        gl.uniform3fv(u.uBend, none);
        gl.uniformMatrix4fv(u.uModel, false, I);
        if (u.uFx) gl.uniform2f(u.uFx, 0, 1);
        for (const r of this.still) gl.drawArrays(gl.TRIANGLES, r[0], r[1]);
        this.items.forEach((it, i) => {
          if (it.noShadow && !u.uFx) return;
          const p = poses[i];
          gl.uniformMatrix4fv(u.uModel, false, p.m || I);
          gl.uniform3fv(u.uBend, p.bend || none);
          if (u.uFx) gl.uniform2f(u.uFx, p.flash, p.glow);
          gl.drawArrays(gl.TRIANGLES, it.first, it.count);
        });
        gl.uniform3fv(u.uBend, none);
        if (ballM && !(mirror && bz < R - 1)) {
          gl.uniformMatrix4fv(u.uModel, false, ballM);
          if (u.uKind) gl.uniform1i(u.uKind, 1);
          gl.drawArrays(gl.TRIANGLES, this.range.ball[0], this.range.ball[1]);
          if (u.uKind) gl.uniform1i(u.uKind, 0);
        }
      };

      gl.bindVertexArray(this.mesh.vao);
      gl.enable(gl.DEPTH_TEST);
      gl.depthFunc(gl.LEQUAL);
      gl.depthMask(true);
      gl.disable(gl.BLEND);
      const shadows = this.quality < 2;
      if (shadows) {
        const u = this.depth.u;
        gl.bindFramebuffer(gl.FRAMEBUFFER, this.shFB);
        gl.viewport(0, 0, this.shW, this.shH);
        gl.clear(gl.DEPTH_BUFFER_BIT);
        gl.disable(gl.CULL_FACE);
        gl.enable(gl.POLYGON_OFFSET_FILL);
        gl.polygonOffset(2, 4);
        gl.useProgram(this.depth.pr);
        gl.uniformMatrix4fv(u.uVP, false, this.svp);
        gl.uniform1f(u.uMir, 1);
        drawAll(u, false);
        gl.disable(gl.POLYGON_OFFSET_FILL);
        gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      }

      const u = this.main.u, light = luminance(T.bg1) > 0.6;
      gl.viewport(0, 0, this.canvas.width, this.canvas.height);
      gl.clearColor(0.016, 0.02, 0.047, 1);
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      gl.enable(gl.BLEND);                          // 台の後ろの淡い光
      gl.depthMask(false);
      this.sprites([[SPRITE.glow, T.width / 2, T.height * 0.4, -260, T.height * 1.15, linear(mix(T.bg2, T.wallColor, 0.35)), 0.3]]);
      gl.depthMask(true);
      gl.disable(gl.BLEND);
      gl.bindVertexArray(this.mesh.vao);
      gl.useProgram(this.main.pr);
      gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, this.shTex);
      gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, this.tex);
      gl.uniform1i(u.uShadow, 1); gl.uniform1i(u.uTex, 0);
      gl.uniformMatrix4fv(u.uVP, false, this.vp);
      gl.uniformMatrix4fv(u.uSVP, false, this.svp);
      gl.uniform3fv(u.uEye, this.eye); gl.uniform3fv(u.uSun, SUN);
      gl.uniform3f(u.uSunC, 0.82, 0.78, 0.72);
      gl.uniform3f(u.uAmb, 0.36, 0.38, 0.46);
      const sky = linear(mix(T.bg1, '#ffffff', 0.45)), gnd = linear(mix(T.bg2, '#000000', light ? 0.3 : 0.1));
      gl.uniform3fv(u.uSky, sky); gl.uniform3fv(u.uGnd, gnd); gl.uniform3fv(u.uTint, linear(T.ballColor));
      gl.uniform2f(u.uTable, T.width, T.height);
      gl.uniform1f(u.uShOn, shadows ? 1 : 0); gl.uniform1f(u.uAlpha, 1); gl.uniform1i(u.uKind, 0);
      gl.uniform1i(u.uLN, lamps.length);
      if (lamps.length) {
        const lp = new Float32Array(MAX_LAMPS * 4), lc = new Float32Array(MAX_LAMPS * 3);
        lamps.forEach((l, i) => { lp.set([l.p[0], l.p[1], l.p[2], l.r], i * 4); lc.set(l.c.map((v) => v * l.k), i * 3); });
        gl.uniform4fv(u.uLP, lp); gl.uniform3fv(u.uLC, lc);
      }

      gl.enable(gl.CULL_FACE);
      const mirror = this.quality < 1;
      if (mirror) {                                 // 盤面への映り込み：上下を逆にした部品を先に描き、盤面を重ねる
        gl.frontFace(gl.CCW);
        gl.uniform1f(u.uMir, -1);
        drawAll(u, true);
        gl.clear(gl.DEPTH_BUFFER_BIT);
      }
      gl.uniform1f(u.uMir, 1);
      gl.frontFace(gl.CW);
      gl.uniformMatrix4fv(u.uModel, false, I);
      gl.uniform1i(u.uKind, 2);
      gl.uniform1f(u.uAlpha, light ? 0.1 : 0.2);
      if (mirror) { gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.SRC_ALPHA); }
      gl.drawArrays(gl.TRIANGLES, this.range.floor[0], this.range.floor[1]);
      gl.disable(gl.BLEND);
      if (this.project(T.width / 2, -RAIL, this.railH + 118).y > -4) {   // 背板は、上が切れずに収まるときだけ立てる
        gl.uniform1i(u.uKind, 3);
        gl.bindTexture(gl.TEXTURE_2D, this.boardTex);
        gl.drawArrays(gl.TRIANGLES, this.range.board[0], this.range.board[1]);
        gl.bindTexture(gl.TEXTURE_2D, this.tex);
      }
      gl.uniform1i(u.uKind, 0); gl.uniform1f(u.uAlpha, 1);
      drawAll(u, false);

      gl.enable(gl.BLEND);
      gl.depthMask(false);
      if (ballM && bz > R - 1) {                    // 部品の陰に隠れたボールも、うっすら見えるように
        gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
        gl.depthFunc(gl.GREATER);
        gl.uniform1i(u.uKind, 4); gl.uniform1f(u.uAlpha, 0.42);
        gl.uniform3fv(u.uTint, parseColor(T.ballColor).map((v) => v / 255));
        gl.uniformMatrix4fv(u.uModel, false, ballM);
        gl.drawArrays(gl.TRIANGLES, this.range.ball[0], this.range.ball[1]);
        gl.depthFunc(gl.LEQUAL);
      }
      this.drawSprites(f, poses, st, ball, bz, R, dt, time);
      gl.depthMask(true);
      gl.disable(gl.BLEND);
    }

    drawSprites(f, poses, st, ball, bz, R, dt, time) {
      const T = this.T, list = [], put = (...v) => list.push(v);
      const dim = luminance(T.bg1) > 0.6 ? 0.35 : 1;
      this.items.forEach((it, i) => {
        const o = it.o, s = st && st[o.id], p = poses[i];
        if (o.type === 'deco') put(SPRITE.pool, o.x, o.y, 1, o.r * 2.3, linear(o.color), 0.42 * p.glow * dim);
        else if (o.type === 'bumper') put(SPRITE.glow, o.x, o.y, 30, o.r * 2.1, linear(o.color), (0.16 + (s ? s.flash : 0) * 0.75) * dim);
        else if (o.type === 'rollover' && s && (s.lit || s.flash > 0)) put(SPRITE.pool, o.x, o.y, 1.6, o.r * 2.2, linear(o.color), (s.lit ? 0.5 : 0.35 * s.flash) * dim);
        else if ((o.type === 'target' || o.type === 'droptarget') && s && s.flash > 0) put(SPRITE.glow, (o.x1 + o.x2) / 2, (o.y1 + o.y2) / 2, 18, 40, linear(o.color), 0.8 * s.flash);
        else if (o.type === 'hole' && s && s.holding) put(SPRITE.glow, o.x, o.y, 6, o.r * 2.4, linear(o.color), 0.5);
      });
      const tr = f.trail, bc = linear(T.ballColor);
      if (tr && ball) for (let i = 0; i < tr.length; i += 2) { const t = i / tr.length; put(SPRITE.glow, tr[i], tr[i + 1], R, R * (0.7 + 0.7 * t), bc, 0.16 * t * dim); }
      for (let i = this.sparks.length - 1; i >= 0; i--) {
        const s = this.sparks[i];
        s.t += dt;
        if (s.t >= s.life) { this.sparks.splice(i, 1); continue; }
        s.vz -= 900 * dt; s.x += s.vx * dt; s.y += s.vy * dt; s.z = Math.max(1.5, s.z + s.vz * dt);
        const u = s.t / s.life;
        if (s.k === SPRITE.ring) put(s.k, s.x, s.y, s.z, s.r * (1 + 1.5 * (1 - (1 - u) * (1 - u))), s.c, (1 - u) * 0.9);
        else put(s.k, s.x, s.y, s.z, s.r * (1 - u * 0.6), s.c, 1);
      }
      this.sprites(list);
    }

    // list: [種類, x, y, z, 半径, 色, 濃さ] の列
    sprites(list) {
      const gl = this.gl, a = [];
      if (!list.length) return;
      for (const [k, x, y, z, r, c, al] of list) {
        for (const [qx, qy] of [[-1, -1], [1, -1], [1, 1], [-1, -1], [1, 1], [-1, 1]]) a.push(x, y, z, qx, qy, c[0], c[1], c[2], al, r, k);
      }
      gl.useProgram(this.sprite.pr);
      gl.bindVertexArray(this.quads.vao);
      gl.bindBuffer(gl.ARRAY_BUFFER, this.quads.buf);
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(a), gl.STREAM_DRAW);
      gl.uniformMatrix4fv(this.sprite.u.uVP, false, this.vp);
      gl.uniform3fv(this.sprite.u.uR, this.ax.r); gl.uniform3fv(this.sprite.u.uU, this.ax.u);
      gl.disable(gl.CULL_FACE);
      gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      gl.drawArrays(gl.TRIANGLES, 0, a.length / 11);
    }
  }

  // ================================================================
  //  物理シミュレーションとルール（DOMに依存しない）
  // ================================================================
  class Sim {
    constructor(project, emit) {
      this.p = project;
      this.T = project.table;
      this.emit = emit || function () {};
      this.R = clamp(this.T.ballSize, 6, 24);
      this.g = GRAVITY * this.T.gravity;
      this.st = Object.create(null);
      this.segs = []; this.circles = []; this.flippers = []; this.gates = [];
      this.rollovers = []; this.holes = []; this.groups = Object.create(null); this.plunger = null;
      this.input = { left: false, right: false, plunger: false };
      this.prevL = false; this.prevR = false;
      this.timers = [];
      this.acc = 0; this.time = 0;
      this.ball = null;
      this.state = 'idle';
      this.score = 0; this.ballNum = 0; this.mult = 1; this.saveUntil = 0;
      this.danger = 0; this.warnings = 0; this.tilted = false;
      this.nx = 0; this.ny = 0;
      this.build();
    }

    build() {
      for (const o of this.p.objects) {
        const s = this.st[o.id] = { flash: 0, lit: false, down: false, cool: 0, holding: false };
        switch (o.type) {
          case 'wall':
            this.addSeg(o.x1, o.y1, o.x2, o.y2, o.thick, o.bounce, o, 'wall');
            break;
          case 'curve': {
            const pts = bezierPts(o);
            for (let i = 1; i < pts.length; i++) this.addSeg(pts[i - 1][0], pts[i - 1][1], pts[i][0], pts[i][1], o.thick, o.bounce, o, 'wall');
            break;
          }
          case 'slingshot':
            this.addSeg(o.x1, o.y1, o.x2, o.y2, 4, 0.5, o, 'sling').n = slingNormal(o);
            this.addSeg(o.x2, o.y2, o.x3, o.y3, 3, 0.4, o, 'wall');
            this.addSeg(o.x3, o.y3, o.x1, o.y1, 3, 0.4, o, 'wall');
            break;
          case 'target':
            this.addSeg(o.x1, o.y1, o.x2, o.y2, 5, 0.35, o, 'target');
            this.addGroup(o);
            break;
          case 'droptarget':
            this.addSeg(o.x1, o.y1, o.x2, o.y2, 5, 0.3, o, 'drop');
            this.addGroup(o);
            break;
          case 'bumper':
            this.circles.push({ x: o.x, y: o.y, r: o.r, e: 0.6, o, role: 'bumper' });
            break;
          case 'post':
            this.circles.push({ x: o.x, y: o.y, r: o.r, e: o.bounce, o, role: 'post' });
            break;
          case 'flipper': {
            const g = flipperGeom(o);
            this.flippers.push({ o, x: o.x, y: o.y, L: o.length, r1: g.r1, r2: g.r2, rest: g.rest, up: g.up,
              ang: g.rest, omega: 0, vUp: 28 * o.power, vDown: 15, right: flipperButton(o) === 'right' });
            s.ang = g.rest;
            break;
          }
          case 'gate': {
            const n = gateNormal(o);
            this.gates.push({ o, ax: o.x1, ay: o.y1, bx: o.x2, by: o.y2, nx: n[0], ny: n[1] });
            break;
          }
          case 'rollover':
            this.rollovers.push({ o, inside: false });
            this.addGroup(o);
            break;
          case 'hole':
            this.holes.push(o);
            break;
          case 'plunger':
            if (!this.plunger) this.plunger = { o, x: o.x, y: o.y, charge: 0 };
            s.pull = 0;
            break;
        }
      }
      for (const k in this.groups) this.groups[k].sort((a, b) => centerOf(a)[0] - centerOf(b)[0]);
    }

    addSeg(ax, ay, bx, by, r, e, o, role) {
      const s = { ax, ay, bx, by, r, e, o, role, n: null };
      this.segs.push(s);
      return s;
    }

    addGroup(o) {
      const k = o.type + ':' + o.group;
      (this.groups[k] = this.groups[k] || []).push(o);
    }

    after(t, fn) { this.timers.push({ t, fn }); }

    // ---------------------------------------------------------- ゲーム進行
    newGame() {
      this.score = 0; this.ballNum = 1; this.mult = 1; this.timers = []; this.saveUntil = 0;
      this.state = 'play';
      for (const id in this.st) {
        const s = this.st[id];
        s.lit = false; s.down = false; s.flash = 0; s.holding = false; s.cool = 0;
      }
      this.serve();
    }

    serve() {
      const p = this.plunger, R = this.R;
      if (p) {
        this.ball = { x: p.x, y: p.y - R - 1, vx: 0, vy: 0, launched: false, held: null };
      } else {
        this.ball = { x: this.T.mirrorX, y: R * 4, vx: 0, vy: 0, launched: true, held: null };
        this.saveUntil = this.time + this.T.ballSave;
      }
      this.stuckT = 0; this.stuckN = 0; this.stuckX = this.ball.x; this.stuckY = this.ball.y;
      this.danger = 0; this.warnings = 0; this.tilted = false;
      this.emit('serve', {});
    }

    // 台を揺らす。(dx, dy) はボールを押す向き（長さ1）。揺らしすぎると警告 → TILT
    nudge(dx, dy) {
      if (this.state !== 'play' || !this.T.nudge || this.tilted) return false;
      const b = this.ball;
      if (!b || this.ballOnPlunger()) return false; // 発射前・ボールがない間は揺らしても意味がない
      if (!b.held) {
        b.vx += dx * NUDGE_SPEED;
        b.vy += dy * NUDGE_SPEED;
      }
      this.emit('nudge', { dx, dy });
      if (!this.T.tilt) return true;
      this.danger += 0.8;
      if (this.danger >= 2) {
        this.danger = 0.8;
        this.warnings++;
        if (this.warnings > this.T.tiltWarnings) {
          this.tilted = true;
          this.saveUntil = 0;
          this.emit('tilt', {});
        } else {
          this.emit('warning', { n: this.warnings, last: this.warnings === this.T.tiltWarnings });
        }
      }
      return true;
    }

    drain() {
      this.ball = null;
      if (this.time < this.saveUntil) {
        this.saveUntil = 0;
        this.emit('save', {});
        this.after(1.0, () => this.serve());
        return;
      }
      this.mult = 1;
      this.emit('drain', {});
      if (this.ballNum >= this.T.balls) {
        this.state = 'over';
        this.emit('over', { score: this.score });
        return;
      }
      this.ballNum++;
      this.after(1.3, () => { this.serve(); this.emit('ball', { n: this.ballNum }); });
    }

    // テーブルの外へ飛び出したとき：ボールは失わずに出し直す
    lost() {
      this.ball = null;
      this.emit('msg', { text: 'OUT!', color: '#ff8a3d' });
      this.after(0.8, () => this.serve());
    }

    addScore(pts, x, y) {
      if (!pts || this.state !== 'play' || this.tilted) return;
      const v = Math.round(pts * this.mult);
      this.score += v;
      this.emit('score', { v, x, y });
    }

    ballOnPlunger() {
      const b = this.ball, p = this.plunger;
      if (!b || !p || b.held) return false;
      const top = p.y + this.st[p.o.id].pull * PLUNGER_TRAVEL;
      return Math.abs(b.x - p.x) < 20 && b.y > top - this.R - 16 && b.y < top + 4 &&
        Math.abs(b.vy) < 220 && Math.abs(b.vx) < 220;
    }

    get saveActive() { return this.time < this.saveUntil; }

    checkGroup(o) {
      const list = this.groups[o.type + ':' + o.group];
      if (!list) return;
      const key = o.type === 'droptarget' ? 'down' : 'lit';
      if (!list.every((x) => this.st[x.id][key])) return;
      const [cx, cy] = centerOf(o);
      if (o.type === 'rollover') {
        this.addScore(1000 * list.length, cx, cy);
        if (list.length >= 2 && this.mult < 5) {
          this.mult++;
          this.emit('msg', { text: '×' + this.mult + ' MULTIPLIER', color: '#ffd23f' });
        } else {
          this.emit('msg', { text: 'LANES COMPLETE!', color: o.color });
        }
        this.after(0.6, () => list.forEach((x) => { this.st[x.id].lit = false; this.st[x.id].flash = 1; }));
      } else if (o.type === 'target') {
        this.addScore(1500 * list.length, cx, cy);
        this.emit('msg', { text: 'TARGETS COMPLETE!', color: o.color });
        this.after(0.6, () => list.forEach((x) => { this.st[x.id].lit = false; this.st[x.id].flash = 1; }));
      } else {
        this.addScore(1500 * list.length, cx, cy);
        this.emit('msg', { text: 'DROP TARGETS CLEAR!', color: o.color });
        this.after(1.2, () => this.raiseDrops(list));
      }
      this.emit('bonus', {});
    }

    raiseDrops(list) {
      const b = this.ball;
      if (b && list.some((o) => segDist(b.x, b.y, o.x1, o.y1, o.x2, o.y2) < this.R + 8)) {
        this.after(0.3, () => this.raiseDrops(list));
        return;
      }
      for (const o of list) { const s = this.st[o.id]; s.down = false; s.flash = 1; }
      this.emit('hit', { kind: 'reset' });
    }

    // フリッパーを押すと点灯中のロールオーバーが横にずれる（レーンチェンジ）
    laneChange(dir) {
      if (this.state !== 'play' || this.tilted) return;
      for (const k in this.groups) {
        if (k.indexOf('rollover:') !== 0) continue;
        const list = this.groups[k];
        if (list.length < 2) continue;
        const lit = list.map((o) => this.st[o.id].lit);
        if (lit.every(Boolean) || !lit.some(Boolean)) continue;
        for (let i = 0; i < list.length; i++) this.st[list[i].id].lit = lit[(i - dir + list.length) % list.length];
      }
    }

    // ---------------------------------------------------------- 物理
    update(dt) {
      dt = Math.min(dt, 0.05);
      this.acc += dt;
      let n = 0;
      while (this.acc >= STEP) {
        this.tick(STEP);
        this.acc -= STEP;
        if (++n > 40) { this.acc = 0; break; }
      }
      for (const id in this.st) {
        const s = this.st[id];
        if (s.flash > 0) s.flash = Math.max(0, s.flash - dt * 3.5);
      }
    }

    tick(dt) {
      this.time += dt;
      for (const id in this.st) { const s = this.st[id]; if (s.cool > 0) s.cool -= dt; }
      if (this.danger > 0) this.danger = Math.max(0, this.danger - dt * 0.5);
      for (let i = this.timers.length - 1; i >= 0; i--) {
        const tm = this.timers[i];
        tm.t -= dt;
        if (tm.t <= 0) { this.timers.splice(i, 1); tm.fn(); }
      }

      // フリッパー（TILT中は動かない）
      const L = this.input.left && !this.tilted, Rt = this.input.right && !this.tilted;
      if (L && !this.prevL) { this.laneChange(-1); this.emit('flip', { side: -0.4 }); }
      if (Rt && !this.prevR) { this.laneChange(1); this.emit('flip', { side: 0.4 }); }
      this.prevL = L; this.prevR = Rt;
      for (const f of this.flippers) {
        const pressed = f.right ? Rt : L;
        const target = pressed ? f.up : f.rest;
        const diff = target - f.ang, sp = (pressed ? f.vUp : f.vDown) * dt, prev = f.ang;
        f.ang = Math.abs(diff) <= sp ? target : f.ang + Math.sign(diff) * sp;
        f.omega = (f.ang - prev) / dt;
        this.st[f.o.id].ang = f.ang;
      }

      // 発射台
      const p = this.plunger;
      if (p) {
        const ps = this.st[p.o.id];
        if (this.input.plunger && (p.charge > 0 || this.ballOnPlunger())) {
          p.charge = Math.min(1, p.charge + dt / 0.9);
          ps.pull = p.charge;
        } else {
          if (p.charge > 0) this.launch(p.charge);
          p.charge = 0;
          ps.pull = Math.max(0, ps.pull - dt * 14);
        }
      }

      const b = this.ball;
      if (!b) return;

      if (b.held) {
        const h = b.held, o = h.o, k = Math.min(1, dt * 20);
        b.x += (o.x - b.x) * k;
        b.y += (o.y - b.y) * k;
        h.t -= dt;
        if (h.t <= 0) {
          const a = o.angle * DEG, hs = this.st[o.id];
          b.vx = Math.cos(a) * o.power;
          b.vy = Math.sin(a) * o.power;
          b.held = null;
          hs.holding = false; hs.cool = 0.5; hs.flash = 1;
          this.emit('hit', { kind: 'kick', o });
        }
        return;
      }

      b.vy += this.g * dt;
      const sp = Math.hypot(b.vx, b.vy);
      if (sp > MAX_SPEED) { b.vx *= MAX_SPEED / sp; b.vy *= MAX_SPEED / sp; }
      b.x += b.vx * dt;
      b.y += b.vy * dt;

      for (const s of this.segs) {
        if (s.role === 'drop' && this.st[s.o.id].down) continue;
        this.collideSeg(s);
      }
      for (const c of this.circles) this.collideCircle(c);
      for (const g of this.gates) this.collideGate(g);
      for (const f of this.flippers) this.collideFlipper(f);
      if (p) {
        const top = p.y + this.st[p.o.id].pull * PLUNGER_TRAVEL;
        this.contact(p.x, top, 0, 0.1, 0, 0, p.x - 15, p.x + 15);
      }

      // センサー類
      for (const r of this.rollovers) {
        const o = r.o, d = Math.hypot(b.x - o.x, b.y - o.y);
        if (!r.inside && d < o.r) {
          r.inside = true;
          const s = this.st[o.id];
          s.flash = 1;
          this.addScore(o.score, o.x, o.y);
          this.emit('hit', { kind: 'roll', o });
          if (!s.lit && !this.tilted) { s.lit = true; this.checkGroup(o); }
        } else if (r.inside && d > o.r + this.R) r.inside = false;
      }
      for (const o of this.holes) {
        const s = this.st[o.id];
        if (s.cool > 0 || this.tilted) continue;
        if (Math.hypot(b.x - o.x, b.y - o.y) < o.r * 0.75 && sp < 1700) {
          b.held = { o, t: o.hold };
          b.vx = b.vy = 0;
          s.holding = true;
          this.addScore(o.score, o.x, o.y);
          this.emit('hit', { kind: 'hole', o });
          break;
        }
      }

      // 落下・場外
      const T = this.T;
      if (b.y > T.height + this.R * 2) { this.drain(); return; }
      if (b.x < -80 || b.x > T.width + 80 || b.y < -300) { this.lost(); return; }

      // ボールが止まって動かなくなったら少し揺らす
      this.stuckT += dt;
      if (this.stuckT >= 1) {
        const moved = Math.hypot(b.x - this.stuckX, b.y - this.stuckY);
        if (moved < 5 && !L && !Rt && !this.ballOnPlunger()) {
          if (++this.stuckN >= 3) {
            b.vy = -600; b.vx = (Math.random() - 0.5) * 500;
            this.stuckN = 0;
            this.emit('msg', { text: 'NUDGE!', color: '#9aa4ff' });
          }
        } else this.stuckN = 0;
        this.stuckX = b.x; this.stuckY = b.y; this.stuckT = 0;
      }
    }

    launch(charge) {
      const b = this.ball, p = this.plunger;
      if (!b || b.held) return;
      const top = p.y + this.st[p.o.id].pull * PLUNGER_TRAVEL;
      if (Math.abs(b.x - p.x) > 22 || b.y < top - this.R - 20 || b.y > top + 4) return;
      b.vy = -p.o.power * (0.3 + 0.7 * charge);
      b.vx = 0;
      if (!b.launched) { b.launched = true; this.saveUntil = this.time + this.T.ballSave; }
      this.emit('launch', { charge });
    }

    // 点(qx,qy)（半径rad）とボールの接触を解決する。
    // 接触していなければ -1、接触していれば衝突速度（離れる方向なら0）を返す。
    // xmin/xmax を渡すと、水平な線分（発射台）として扱う
    contact(qx, qy, rad, e, svx, svy, xmin, xmax) {
      const b = this.ball;
      if (xmin !== undefined) qx = clamp(b.x, xmin, xmax);
      const R = this.R + rad;
      let dx = b.x - qx, dy = b.y - qy;
      const d2 = dx * dx + dy * dy;
      if (d2 >= R * R) return -1;
      const d = Math.sqrt(d2);
      if (d < 1e-6) { dx = 0; dy = -1; } else { dx /= d; dy /= d; }
      this.nx = dx; this.ny = dy;
      b.x = qx + dx * R;
      b.y = qy + dy * R;
      const rvx = b.vx - svx, rvy = b.vy - svy;
      const vn = rvx * dx + rvy * dy;
      if (vn >= 0) return 0;
      const k = -vn < 40 ? 0 : e;
      b.vx = rvx - (1 + k) * vn * dx + svx;
      b.vy = rvy - (1 + k) * vn * dy + svy;
      return -vn;
    }

    collideSeg(s) {
      const b = this.ball;
      const dx = s.bx - s.ax, dy = s.by - s.ay, l2 = dx * dx + dy * dy;
      let t = l2 > 0 ? ((b.x - s.ax) * dx + (b.y - s.ay) * dy) / l2 : 0;
      t = t < 0 ? 0 : t > 1 ? 1 : t;
      const v = this.contact(s.ax + dx * t, s.ay + dy * t, s.r, s.e, 0, 0);
      if (v < 0) return;
      const o = s.o, st = this.st[o.id];
      switch (s.role) {
        case 'wall':
          if (v > 260) this.emit('hit', { kind: 'wall', v, o });
          break;
        case 'sling':
          if (v > 50 && st.cool <= 0 && !this.tilted && t > 0.06 && t < 0.94) {
            const nx = s.n[0], ny = s.n[1], vn = b.vx * nx + b.vy * ny;
            if (vn < o.power) { b.vx += nx * (o.power - vn); b.vy += ny * (o.power - vn); }
            st.flash = 1; st.cool = 0.12;
            this.addScore(o.score, (o.x1 + o.x2) / 2, (o.y1 + o.y2) / 2);
            this.emit('hit', { kind: 'sling', o });
          }
          break;
        case 'target':
          if (v > 30 && st.cool <= 0 && !this.tilted) {
            st.cool = 0.25; st.flash = 1;
            this.addScore(o.score, (o.x1 + o.x2) / 2, (o.y1 + o.y2) / 2);
            this.emit('hit', { kind: 'target', o });
            if (!st.lit) { st.lit = true; this.checkGroup(o); }
          }
          break;
        case 'drop':
          if (v > 30 && !this.tilted) {
            st.down = true; st.flash = 1;
            this.addScore(o.score, (o.x1 + o.x2) / 2, (o.y1 + o.y2) / 2);
            this.emit('hit', { kind: 'drop', o });
            this.checkGroup(o);
          }
          break;
      }
    }

    collideCircle(c) {
      const v = this.contact(c.x, c.y, c.r, c.e, 0, 0);
      if (v < 0) return;
      const o = c.o, st = this.st[o.id];
      if (c.role === 'bumper') {
        if (st.cool <= 0 && !this.tilted) {
          const b = this.ball, vn = b.vx * this.nx + b.vy * this.ny;
          if (vn < o.power) { b.vx += this.nx * (o.power - vn); b.vy += this.ny * (o.power - vn); }
          st.flash = 1; st.cool = 0.06;
          this.addScore(o.score, o.x, o.y);
          this.emit('hit', { kind: 'bumper', o });
        }
      } else if (v > 150) {
        this.emit('hit', { kind: 'post', v, o });
      }
    }

    collideGate(g) {
      const b = this.ball, dx = g.bx - g.ax, dy = g.by - g.ay, l2 = dx * dx + dy * dy;
      const t = l2 ? ((b.x - g.ax) * dx + (b.y - g.ay) * dy) / l2 : 0;
      if (t < 0 || t > 1) {
        this.contact(t < 0 ? g.ax : g.bx, t < 0 ? g.ay : g.by, 2, 0.3, 0, 0);
        return;
      }
      const qx = g.ax + dx * t, qy = g.ay + dy * t, R = this.R + 2;
      const s = (b.x - qx) * g.nx + (b.y - qy) * g.ny;
      if (s > -R && s < R) this.st[g.o.id].flash = 1;
      if (s <= 0 || s >= R) return;
      const vn = b.vx * g.nx + b.vy * g.ny;
      if (vn >= 0) return;
      b.x += g.nx * (R - s);
      b.y += g.ny * (R - s);
      const k = -vn < 40 ? 0 : 0.3;
      b.vx -= (1 + k) * vn * g.nx;
      b.vy -= (1 + k) * vn * g.ny;
    }

    collideFlipper(f) {
      const b = this.ball, ca = Math.cos(f.ang), sa = Math.sin(f.ang);
      let t = ((b.x - f.x) * ca + (b.y - f.y) * sa) / f.L;
      t = t < 0 ? 0 : t > 1 ? 1 : t;
      const qx = f.x + ca * f.L * t, qy = f.y + sa * f.L * t;
      const rad = f.r1 + (f.r2 - f.r1) * t;
      const R = this.R + rad;
      let dx = b.x - qx, dy = b.y - qy;
      const d2 = dx * dx + dy * dy;
      if (d2 >= R * R) return;
      const d = Math.sqrt(d2);
      if (d < 1e-6) { dx = -sa; dy = ca; } else { dx /= d; dy /= d; }
      b.x = qx + dx * R;
      b.y = qy + dy * R;
      // 接触点の速度（フリッパーの回転による）
      const cx = qx + dx * rad - f.x, cy = qy + dy * rad - f.y;
      const svx = -f.omega * cy, svy = f.omega * cx;
      const rvx = b.vx - svx, rvy = b.vy - svy;
      const vn = rvx * dx + rvy * dy;
      if (vn >= 0) return;
      const k = -vn < 60 ? 0 : 0.3;
      b.vx = rvx - (1 + k) * vn * dx + svx;
      b.vy = rvy - (1 + k) * vn * dy + svy;
    }
  }

  // ================================================================
  //  サウンド（WebAudioで合成。音声ファイルは使わない）
  // ================================================================
  //  音の流れ：効果音 ─┬→ 全体の音量 → 圧縮（音割れ防止）→ スピーカー
  //            BGM ─ こもらせるフィルター ┘   どちらも一部を「やまびこ」「残響」へ送る
  const SCALES = { minor: [0, 2, 3, 5, 7, 8, 10], major: [0, 2, 4, 5, 7, 9, 11], blues: [0, 3, 5, 6, 7, 10], folk: [0, 3, 5, 7, 10] };
  const CHORDS = { m: [0, 3, 7], M: [0, 4, 7], 7: [0, 4, 7, 10], m7: [0, 3, 7, 10], M7: [0, 4, 7, 11], p: [0, 7] };

  // 曲のデータ。1小節＝16ステップ。
  //   gain:   曲どうしの音量をそろえる倍率（なければ1）
  //   chords: 小節ごとの「主音からの半音数＋和音の種類」
  //   lead:   小節ごとの「音階の何番目/長さ」（r は休み）
  //   ドラム: x 強く、o 弱く、. 休み　bass: コードの根音からの半音数（. は休み）
  //   arp / comp: 和音の何番目の音を鳴らすか / 和音を刻む場所
  const SONGS = {
    neon: {
      bpm: 132, root: 45, scale: 'minor', leadOct: 24, lead: 'saw', bass: 'saw', arp: 'square', echo: 0.32,
      chords: '0m 8M 3M 10M 0m 8M 5m 7M  8M 10M 0m 0m 8M 10M 7M 7M',
      kick: 'x...x...x...x...', snare: '....x.......x...', hat: '..x...x...x...xo',
      bassLine: '0 0 12 0 0 0 12 0 0 0 12 0 0 0 12 7', arpLine: '0120.120.1201210', pad: true,
      tune: '4/6 2/2 4/4 7/4|5/6 4/2 2/8|4/6 2/2 4/4 6/4|6/4 5/4 3/8|7/6 6/2 4/4 2/4|5/4 7/4 9/8|7/6 5/2 3/4 5/4|4/12 r/4|' +
        '9/4 9/2 8/2 7/4 5/4|8/4 8/2 7/2 6/4 3/4|7/12 r/4|r/4 4/2 6/2 7/4 9/4|9/6 10/2 9/4 7/4|8/6 9/2 8/4 6/4|8/8 4/8|r/16',
    },
    arcade: {
      gain: 1.25, bpm: 150, root: 48, scale: 'major', leadOct: 24, lead: 'chip', bass: 'tri', arp: 'chip', echo: 0.16,
      chords: '0M 7M 9m 5M 0M 7M 5M 7M  9m 4m 5M 0M 2m 4m 5M 7M',
      kick: 'x.....x.x.......', snare: '....x.......x..o', hat: 'x.o.x.o.x.o.x.o.', drumKit: 'chip',
      bassLine: '0 . 0 12 . . 12 . 0 . 0 12 . . 7 .', arpLine: '0121012101210121',
      tune: '4/2 4/2 7/4 6/2 7/2 4/4|4/2 5/2 6/4 8/4 6/4|7/4 5/2 7/2 9/4 7/4|7/2 5/2 3/4 5/8|4/2 4/2 7/4 9/4 7/4|8/4 6/2 8/2 11/4 8/4|10/2 9/2 8/2 7/2 5/4 7/4|8/8 4/2 5/2 6/2 r/2|' +
        '9/6 7/2 5/8|6/6 4/2 2/8|5/4 7/4 10/4 9/4|9/4 7/4 4/8|8/4 10/4 5/4 8/4|9/4 6/4 4/4 6/4|7/4 10/4 9/2 7/2 5/4|8/4 6/4 4/2 5/2 6/2 8/2',
    },
    rock: {
      bpm: 172, root: 45, scale: 'blues', leadOct: 24, lead: 'guitar', bass: 'pluck', echo: 0.14, swing: 0.5,
      chords: '07 07 07 07 57 57 07 07 77 57 07 77',
      kick: 'x.......x.x.....', snare: '....x.......x...', hat: 'x.x.x.x.x.x.x.x.',
      bassLine: '0 . 4 . 7 . 9 . 10 . 9 . 7 . 4 .', boogie: true,
      tune: '4/2 5/2 6/4 5/2 4/2 2/4|r/4 2/2 4/2 2/2 1/2 0/4|4/2 5/2 6/4 8/4 7/4|6/8 r/8|8/2 7/2 6/4 5/2 6/2 2/4|r/4 6/2 7/2 6/2 5/2 2/4|4/2 5/2 6/4 5/2 4/2 2/4|1/2 0/6 r/8|' +
        '4/4 4/4 5/4 6/4|8/4 7/2 6/2 5/4 2/4|0/2 1/2 2/2 3/2 4/4 6/4|4/8 r/8',
    },
    jazz: {
      gain: 1.25, bpm: 138, root: 41, scale: 'major', leadOct: 24, lead: 'vibes', bass: 'pluck', comp: 'keys', echo: 0.1, swing: 0.62,
      chords: '2m7 77 0M7 9m7 2m7 77 0M7 0M7  4m7 97 2m7 2m7 5m7 107 0M7 77',
      kick: 'o.......o.......', snare: '......o.......o.', hat: '....x.......x...', ride: 'x...x..ox...x..o',
      walk: true, compLine: '......x...x.....',
      tune: 'r/2 8/2 7/2 5/2 3/4 5/4|4/2 6/2 8/4 r/2 6/2 4/4|2/6 4/2 6/4 7/4|5/8 r/8|r/2 3/2 5/2 8/2 10/4 8/4|9/2 8/2 6/4 4/4 6/4|7/4 4/4 2/8|r/8 4/4 6/4|' +
        '9/4 8/2 6/2 4/4 2/4|5/4 7/4 9/8|10/4 8/2 7/2 5/8|r/4 3/4 5/4 8/4|10/4 7/4 3/8|8/4 10/4 8/8|9/4 7/4 4/4 2/4|1/4 3/4 4/8',
    },
    space: {
      bpm: 112, root: 38, scale: 'minor', leadOct: 36, lead: 'glass', bass: 'sub', arp: 'soft', echo: 0.55,
      chords: '0m7 0m7 8M7 8M7 3M7 3M7 10M 10M',
      kick: 'o...o...o...o...', snare: '............o...', hat: '..o...o...o...o.',
      bassLine: '0 . . . . . 0 . . . . . . . 7 .', arpLine: '0.2.1.3.2.0.3.1.', pad: true,
      tune: '4/16|7/8 6/8|5/16|4/8 3/8|2/16|4/12 3/4|6/16|4/16',
    },
    matsuri: {
      gain: 0.68, bpm: 146, root: 50, scale: 'folk', leadOct: 24, lead: 'flute', bass: 'pluck', echo: 0.12, drumKit: 'taiko',
      chords: '0p 0p 0p 0p 0p 0p 10p 0p  5p 0p 5p 0p 3p 10p 5p 0p',
      kick: 'x..x..x.x..xo.x.', snare: '..o..o...o..x..o', hat: 'x.xox.xox.xox.xo',
      bassLine: '-12 . . 0 . . -12 . 0 . . -5 . . -12 .',
      tune: '5/4 4/2 5/2 3/4 3/4|2/2 3/2 4/2 3/2 2/4 0/4|5/4 4/2 5/2 7/4 6/4|5/8 r/4 3/2 4/2|5/2 6/2 7/4 8/2 7/2 6/4|5/2 4/2 3/4 4/2 3/2 2/4|3/2 2/2 1/2 2/2 3/4 4/4|5/8 r/8|' +
        '7/4 7/2 8/2 7/2 6/2 5/4|4/2 5/2 6/2 5/2 4/2 3/2 2/4|7/4 7/2 8/2 10/4 8/4|7/8 r/8|8/2 7/2 6/2 7/2 5/4 4/4|3/2 4/2 5/4 4/2 3/2 2/4|2/2 3/2 4/2 5/2 3/4 2/4|0/8 r/8',
    },
  };

  const parsedSongs = {};
  // 曲のデータを、小節・ステップごとの表に直す（1曲につき1回だけ）
  function readSong(name) {
    if (parsedSongs[name] || !has(SONGS, name)) return parsedSongs[name] || null;
    const s = SONGS[name], chords = s.chords.trim().split(/\s+/).map((c) => {
      const m = /^(\d+?)(M7|m7|M|m|7|p)$/.exec(c);
      return { at: Number(m[1]), notes: CHORDS[m[2]] };
    });
    const bars = s.tune.split('|').map((bar) => {
      const out = {};
      let at = 0;
      for (const w of bar.trim().split(/\s+/)) {
        const p = w.split('/'), len = Number(p[1]);
        if (p[0] !== 'r') out[at] = [Number(p[0]), len];
        at += len;
      }
      return out;
    });
    return (parsedSongs[name] = Object.assign({}, s, { chords, bars, bassLine: s.bassLine ? s.bassLine.split(' ').map((v) => (v === '.' ? null : Number(v))) : null }));
  }

  // enabled: 音を出すか　vol: { music, sfx }（0〜1）
  function makeAudio(enabled, vol) {
    let ac = null, master, sfx, music, muffle, echo, echoTime, room, noiseBuf, on = !!enabled;
    let set = 'modern', combo = 0, comboAt = 0, roller = null, timer = 0, playing = null;
    const level = { music: vol && vol.music >= 0 ? vol.music : 0.7, sfx: vol && vol.sfx >= 0 ? vol.sfx : 0.9 };
    const last = {}, strings = {};
    const hz = (m) => 440 * Math.pow(2, (m - 69) / 12);
    const wobble = (n) => 1 + (Math.random() * 2 - 1) * n;
    const gain = (v, to) => { const g = ac.createGain(); g.gain.value = v; if (to) g.connect(to); return g; };

    function setup(ctx) {
      ac = ctx;
      const comp = ac.createDynamicsCompressor();
      comp.threshold.value = -14; comp.knee.value = 10; comp.ratio.value = 6; comp.attack.value = 0.002; comp.release.value = 0.16;
      comp.connect(ac.destination);
      master = gain(on ? 0.8 : 0, comp);
      sfx = gain(level.sfx, master);
      muffle = ac.createBiquadFilter(); muffle.type = 'lowpass'; muffle.frequency.value = 18000; muffle.Q.value = 0.4;
      music = gain(0, muffle); muffle.connect(master);
      noiseBuf = ac.createBuffer(1, Math.round(ac.sampleRate * 1.5), ac.sampleRate);
      const d = noiseBuf.getChannelData(0);
      for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
      // 木の箱の中で鳴っているような短い残響
      const n = Math.round(ac.sampleRate * 0.7), ir = ac.createBuffer(2, n, ac.sampleRate);
      for (let c = 0; c < 2; c++) {
        const x = ir.getChannelData(c);
        let lp = 0;
        for (let i = 0; i < n; i++) { lp += ((Math.random() * 2 - 1) - lp) * (0.75 - 0.55 * i / n); x[i] = lp * Math.pow(1 - i / n, 4); }
      }
      room = ac.createConvolver(); room.buffer = ir; room.connect(gain(0.35, master));
      echo = ac.createDelay(1.5); echoTime = echo.delayTime;
      const tone = ac.createBiquadFilter(); tone.type = 'lowpass'; tone.frequency.value = 2600;
      echo.connect(tone); tone.connect(gain(0.38, echo)); tone.connect(gain(0.8, music));
    }

    // 1音ぶんの出口。pan は左右の位置（-1〜1）、wet は残響へ送る量
    function out(bus, t, dur, v, attack, pan, wet) {
      const g = ac.createGain(), a = attack || 0.002;
      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(Math.max(0.0001, v), t + a);
      g.gain.exponentialRampToValueAtTime(0.0001, t + Math.max(a + 0.01, dur));
      let end = g;
      if (pan && ac.createStereoPanner) { end = ac.createStereoPanner(); end.pan.value = clamp(pan, -1, 1); g.connect(end); }
      end.connect(bus);
      if (wet) end.connect(gain(wet, room));
      return g;
    }
    function osc(type, f0, f1, t, dur, to, slide) {
      const o = ac.createOscillator();
      o.type = type;
      o.frequency.setValueAtTime(f0, t);
      if (f1) o.frequency.exponentialRampToValueAtTime(f1, t + (slide || dur));
      o.connect(to); o.start(t); o.stop(t + dur + 0.03);
      return o;
    }
    function filtered(type, f0, f1, q, t, dur, to) {
      const f = ac.createBiquadFilter();
      f.type = type; f.Q.value = q;
      f.frequency.setValueAtTime(f0, t);
      if (f1) f.frequency.exponentialRampToValueAtTime(f1, t + dur);
      f.connect(to);
      return f;
    }
    function hiss(t, dur, to, rate) {
      const s = ac.createBufferSource();
      s.buffer = noiseBuf; s.loop = true;
      if (rate) s.playbackRate.value = rate;
      s.connect(to); s.start(t, Math.random()); s.stop(t + dur + 0.03);
      return s;
    }

    // ------------------------------------------------------------ 効果音の部品（t は今からの秒数、p は左右の位置）
    const T0 = (t) => ac.currentTime + (t || 0);
    const beep = (f0, f1, dur, type, v, t, p, wet) => { t = T0(t); osc(type, f0, f1, t, dur, out(sfx, t, dur, v, 0.002, p, wet)); };
    const rush = (type, f0, f1, q, dur, v, t, p, wet) => { t = T0(t); hiss(t, dur, filtered(type, f0, f1, q, t, dur, out(sfx, t, dur, v, 0.001, p, wet))); };
    // ソレノイド（電磁石）が鉄の棒を打つ音：カチッという高い音と、台に響く低い音
    const clack = (v, body, t, p) => {
      rush('bandpass', 3200 * wobble(0.12), 1100, 1.2, 0.028, v, t, p, 0.15);
      beep(body * wobble(0.05), body * 0.42, 0.09, 'sine', v * 0.95, t, p, 0.1);
    };
    // 金属の鐘。倍音をわざとずらすと金属らしく響く
    const bell = (f, dur, v, t, p) => [[1, 1, 1], [2.76, 0.42, 0.55], [5.4, 0.2, 0.28], [8.93, 0.08, 0.16]].forEach((h) => {
      if (f * h[0] < 15000) beep(f * h[0], 0, dur * h[2], 'sine', v * h[1], t, p, 0.3);
    });
    const run = (notes, step, fn) => notes.forEach((n, i) => fn(n, i * step, i));
    // 曲の音階に合わせた高さ（BGMと効果音がぶつからないように）
    const inKey = (n) => {
      const s = playing ? playing.song : null, sc = s ? SCALES[s.scale] : SCALES.major, root = s ? s.root % 12 + 72 : 72;
      return hz(root + sc[((n % sc.length) + sc.length) % sc.length] + 12 * Math.floor(n / sc.length));
    };

    // 効果音の3つのセット。強く当たるもの・得点の大きいものほど大きく長く鳴らす
    const KITS = {
      modern: {
        bumper(v, p) { const f = inKey(combo % 8); clack(0.4, 150, 0, p); beep(f * 0.5, f, 0.13, 'triangle', 0.32, 0, p, 0.2); beep(f * 2, f * 2.02, 0.16, 'sine', 0.13, 0.01, p, 0.4); },
        sling(v, p) { clack(0.34, 210, 0, p); beep(inKey(combo % 5) * 0.5, inKey(combo % 5), 0.08, 'sawtooth', 0.09, 0, p); },
        target(v, p) { clack(0.16, 420, 0, p); bell(inKey(4 + combo % 5), 0.5, 0.2, 0, p); },
        drop(v, p) { clack(0.42, 120, 0, p); beep(inKey(5), inKey(0), 0.18, 'square', 0.07, 0.02, p, 0.3); },
        roll(v, p) { bell(inKey(7 + combo % 3), 0.28, 0.12, 0, p); },
        hole(v, p) { clack(0.35, 90, 0, p); run([0, 2, 4, 7], 0.075, (n, t) => beep(inKey(n), 0, 0.2, 'triangle', 0.18, t + 0.05, p, 0.5)); },
        kick(v, p) { clack(0.55, 130, 0, p); rush('bandpass', 500, 2600, 1, 0.18, 0.2, 0, p, 0.3); },
        reset() { [0, 0.05, 0.1].forEach((t) => clack(0.22, 260, t)); },
        bonus() { run([0, 2, 4, 7, 9, 11, 14], 0.065, (n, t, i) => { bell(inKey(n), 0.7, 0.16, t, (i % 2 ? 1 : -1) * 0.35); beep(inKey(n) * 0.5, 0, 0.12, 'sawtooth', 0.06, t); }); },
      },
      // 1960〜70年代の電気機械式：本物の鐘と、点数の回転板が回る音
      classic: {
        bumper(v, p) { clack(0.46, 120, 0, p); bell([1175, 988, 784][combo % 3], 0.9, 0.24, 0.012, p); reel(1, p); },
        sling(v, p) { clack(0.42, 170, 0, p); bell(784, 0.6, 0.1, 0.012, p); },
        target(v, p) { clack(0.2, 330, 0, p); bell(988, 1, 0.26, 0, p); reel(1, p); },
        drop(v, p) { clack(0.5, 95, 0, p); bell(784, 0.8, 0.16, 0.02, p); reel(2, p); },
        roll(v, p) { bell(1175, 0.7, 0.17, 0, p); },
        hole(v, p) { clack(0.4, 80, 0, p); run([784, 988, 1175], 0.13, (f, t) => bell(f, 0.9, 0.2, t + 0.05, p)); reel(3, p); },
        kick(v, p) { clack(0.6, 100, 0, p); clack(0.3, 180, 0.04, p); },
        reset() { reel(5); },
        bonus() { clack(0.85, 75); clack(0.7, 75, 0.16); run([784, 988, 1175, 988, 1175], 0.12, (f, t) => bell(f, 0.9, 0.2, t + 0.1)); reel(6); },
      },
      retro: {
        bumper(v, p) { const f = inKey(combo % 8); beep(f * 0.5, f * 1.5, 0.1, 'square', 0.31, 0, p); },
        sling(v, p) { beep(260, 620, 0.07, 'square', 0.27, 0, p); },
        target(v, p) { beep(inKey(4), 0, 0.05, 'square', 0.25, 0, p); beep(inKey(7), 0, 0.16, 'square', 0.25, 0.05, p); },
        drop(v, p) { beep(700, 120, 0.18, 'square', 0.27, 0, p); },
        roll(v, p) { beep(inKey(7 + combo % 5), 0, 0.07, 'square', 0.18, 0, p); },
        hole(v, p) { run([7, 4, 2, 0, 2, 4, 7], 0.045, (n, t) => beep(inKey(n), 0, 0.05, 'square', 0.23, t, p)); },
        kick(v, p) { beep(90, 900, 0.16, 'sawtooth', 0.27, 0, p); },
        reset() { run([4, 7], 0.05, (n, t) => beep(inKey(n), 0, 0.05, 'square', 0.2, t)); },
        bonus() { run([0, 4, 7, 4, 7, 11, 14], 0.06, (n, t) => beep(inKey(n), 0, 0.09, 'square', 0.25, t)); },
      },
    };
    const reel = (n, p) => { for (let i = 0; i < n; i++) rush('bandpass', 1900 * wobble(0.1), 900, 2.5, 0.022, 0.2, 0.05 + i * 0.07, p); };

    // どのセットでも共通の音
    const COMMON = {
      flip(v, p) { rush('bandpass', 2400 * wobble(0.1), 800, 0.9, 0.032, 0.24, 0, p, 0.1); beep(135 * wobble(0.06), 62, 0.075, 'sine', 0.27, 0, p); },
      flipback(v, p) { rush('bandpass', 1300 * wobble(0.1), 600, 1.2, 0.022, 0.2, 0, p); beep(100, 60, 0.04, 'sine', 0.07, 0, p); },
      wall(v, p) { const k = Math.min(1, (v || 300) / 2200); beep(190 * wobble(0.12), 85, 0.055, 'triangle', 0.08 + 0.2 * k, 0, p); rush('bandpass', 2600, 1400, 2, 0.018, 0.05 + 0.13 * k, 0, p); },
      post(v, p) { beep(310 * wobble(0.08), 170, 0.06, 'triangle', 0.2, 0, p, 0.1); },
      launch(v) {
        const k = clamp(v || 0.6, 0.2, 1);
        clack(0.5 * k + 0.2, 85);
        [0, 0.03, 0.065, 0.11].forEach((t, i) => beep(420 - i * 45, 300, 0.05, 'triangle', 0.12 * k, t));   // ばねの震え
        rush('bandpass', 300, 1500 + 1700 * k, 1.1, 0.55, 0.22 * k, 0.01, 0.4, 0.3);
      },
      drain() { duck(0.25, 1.1); beep(inKey(4) * 0.5, inKey(4) * 0.12, 0.9, 'sawtooth', 0.14, 0, 0, 0.3); beep(inKey(2) * 0.5, inKey(2) * 0.12, 0.9, 'triangle', 0.22, 0.03); clack(0.4, 70, 0.62); },
      save() { run([4, 7, 9, 11], 0.07, (n, t) => bell(inKey(n), 0.5, 0.2, t)); rush('highpass', 2000, 8000, 0.7, 0.35, 0.07, 0, 0, 0.4); },
      start() { clack(0.5, 90); run([0, 2, 4, 7], 0.085, (n, t) => { beep(inKey(n) * 0.5, 0, 0.16, 'sawtooth', 0.1, t, 0, 0.3); bell(inKey(n), 0.5, 0.14, t); }); bell(inKey(9), 1.1, 0.2, 0.36); },
      over() { run([7, 4, 2, 0], 0.2, (n, t) => { beep(inKey(n) * 0.5, 0, 0.42, 'triangle', 0.24, t, 0, 0.4); bell(inKey(n) * 0.5, 0.8, 0.1, t); }); },
      record() { run([0, 4, 7, 9, 11, 14, 11, 14], 0.1, (n, t, i) => { bell(inKey(n), 0.9, 0.2, t, (i % 2 ? 1 : -1) * 0.4); beep(inKey(n) * 0.5, 0, 0.14, 'sawtooth', 0.08, t, 0, 0.3); }); },
      up() { run([2, 4, 7, 9], 0.055, (n, t) => beep(inKey(n), 0, 0.12, 'triangle', 0.2, t, 0, 0.4)); },
      nudge() { rush('lowpass', 420, 110, 0.7, 0.16, 0.75); beep(92, 44, 0.16, 'sine', 0.5); },
      warning() { duck(0.4, 0.5); [0, 0.15].forEach((t) => { beep(740, 0, 0.1, 'square', 0.13, t); beep(555, 0, 0.1, 'square', 0.1, t); }); },
      tilt() { beep(170, 38, 1.3, 'sawtooth', 0.24, 0, 0, 0.3); beep(176, 40, 1.3, 'square', 0.12); rush('lowpass', 900, 90, 0.7, 0.8, 0.4); },
      tick() { rush('bandpass', 2600, 1800, 3, 0.012, 0.12); },
    };

    // ------------------------------------------------------------ 楽器
    // 弦をはじく音（カープラス・ストロング法：短い雑音を少しずつ丸めながら繰り返す）
    function string(m, bright) {
      const key = m + (bright ? 'b' : '');
      if (strings[key]) return strings[key];
      const sr = ac.sampleRate, period = sr / hz(m), n = Math.floor(period), len = Math.round(sr * 1.4);
      const buf = ac.createBuffer(1, len, sr), d = buf.getChannelData(0), ring = new Float32Array(n + 1);
      let lp = 0, peak = 0.001;
      for (let i = 0; i <= n; i++) { lp += ((Math.random() * 2 - 1) - lp) * (bright ? 0.8 : 0.35); ring[i] = lp; }
      const damp = bright ? 0.9965 : 0.994;
      for (let i = 0, k = 0; i < len; i++) {
        const nx = (k + 1) % (n + 1);
        d[i] = ring[k];
        ring[k] = (ring[k] + ring[nx]) * 0.5 * damp;
        k = nx;
        peak = Math.max(peak, Math.abs(d[i]));
      }
      for (let i = 0; i < len; i++) d[i] /= peak;
      // 輪の長さは整数なので、ずれた音程は再生速度で合わせる
      return (strings[key] = { buf, rate: (n + 1.5) / period });
    }
    function strum(m, t, dur, to, bright) {
      const s = string(m, bright), src = ac.createBufferSource();
      src.buffer = s.buf; src.playbackRate.value = s.rate;
      src.connect(to); src.start(t); src.stop(t + Math.min(dur + 0.05, 1.3));
    }
    const send = (g, amount) => { if (amount) g.connect(gain(amount, echo)); return g; };
    const VOICES = {
      saw(m, t, dur, v, e) {
        const g = send(out(music, t, dur + 0.12, v * 0.5, 0.012, 0, 0.15), e), f = filtered('lowpass', 3400, 1300, 2.5, t, dur + 0.1, g);
        [-7, 7].forEach((c) => { osc('sawtooth', hz(m), 0, t, dur + 0.12, f).detune.value = c; });
        osc('square', hz(m - 12), 0, t, dur + 0.12, gain(0.35, f));
      },
      chip(m, t, dur, v, e) { osc('square', hz(m), 0, t, dur * 0.92, send(out(music, t, dur * 0.95, v * 0.42, 0.003), e)); },
      guitar(m, t, dur, v, e) {
        const g = send(out(music, t, dur + 0.25, v * 1.1, 0.002, 0.15, 0.25), e);
        const f = filtered('peaking', 1800, 0, 1, t, dur, g); f.gain.value = 7;
        strum(m, t, dur + 0.2, f, true);
        strum(m - 12, t, dur + 0.2, gain(0.4, f), true);
      },
      vibes(m, t, dur, v, e) {
        const g = send(out(music, t, Math.max(0.6, dur + 0.5), v * 0.75, 0.003, -0.15, 0.4), e);
        osc('sine', hz(m), 0, t, dur + 0.5, g);
        osc('sine', hz(m) * 4, 0, t, 0.12, out(g, t, 0.1, 0.35));
      },
      glass(m, t, dur, v, e) {
        const g = send(out(music, t, dur + 1.2, v * 0.55, 0.06, 0, 0.6), e);
        osc('sine', hz(m), 0, t, dur + 1.2, g).detune.value = 4;
        osc('triangle', hz(m), 0, t, dur + 1.2, gain(0.4, g)).detune.value = -5;
      },
      flute(m, t, dur, v, e) {
        const g = send(out(music, t, dur + 0.1, v * 0.8, 0.03, 0, 0.35), e);
        const o = osc('sine', hz(m) * 0.985, hz(m), t, dur + 0.1, g, 0.05), o2 = osc('triangle', hz(m), 0, t, dur + 0.1, gain(0.35, g));
        const lfo = ac.createOscillator(), depth = gain(9); lfo.frequency.value = 5.6;
        lfo.connect(depth); depth.connect(o.detune); depth.connect(o2.detune); lfo.start(t + Math.min(0.12, dur * 0.4)); lfo.stop(t + dur + 0.1);
        hiss(t, dur * 0.8, filtered('bandpass', Math.min(9000, hz(m) * 2), 0, 3, t, dur, gain(0.16, g)));
      },
      soft(m, t, dur, v, e) { osc('triangle', hz(m), 0, t, 0.3, send(out(music, t, 0.3, v * 0.6, 0.004, Math.sin(m) * 0.6), e)); },
      square(m, t, dur, v, e) { osc('square', hz(m), 0, t, 0.12, filtered('lowpass', 2400, 700, 3, t, 0.12, send(out(music, t, 0.13, v * 0.38, 0.003, Math.sin(m) * 0.5), e))); },
      keys(m, t, dur, v) { const g = out(music, t, 0.45, v * 0.42, 0.004, -0.25, 0.2); osc('triangle', hz(m), 0, t, 0.45, g); osc('sine', hz(m) * 2, 0, t, 0.2, gain(0.4, g)); },
    };
    const BASSES = {
      saw(m, t, dur, v) { osc('sawtooth', hz(m), 0, t, dur, filtered('lowpass', 1100, 220, 5, t, dur, out(music, t, dur + 0.03, v * 0.62, 0.003))); },
      tri(m, t, dur, v) { osc('triangle', hz(m), 0, t, dur, out(music, t, dur + 0.06, v * 0.95, 0.003)); },
      sub(m, t, dur, v) { const g = out(music, t, dur * 2.6, v, 0.012); osc('sine', hz(m), 0, t, dur * 2.6, g); osc('triangle', hz(m), 0, t, dur * 2.6, gain(0.3, g)); },
      pluck(m, t, dur, v) { const g = out(music, t, dur + 0.2, v * 1.15, 0.002); strum(m, t, dur + 0.2, filtered('lowpass', 1500, 500, 0.8, t, dur + 0.2, g)); osc('sine', hz(m), 0, t, dur, gain(0.35, g)); },
    };
    const DRUMS = {
      std: {
        kick(t, v) { osc('sine', 155, 44, t, 0.2, out(music, t, 0.2, v * 0.95, 0.001), 0.09); hiss(t, 0.012, filtered('highpass', 2500, 0, 0.7, t, 0.012, out(music, t, 0.012, v * 0.18))); },
        snare(t, v) { hiss(t, 0.15, filtered('highpass', 1500, 0, 0.7, t, 0.15, out(music, t, 0.15, v * 0.36, 0.001, 0.05, 0.25))); osc('triangle', 215, 150, t, 0.08, out(music, t, 0.09, v * 0.34)); },
        hat(t, v) { hiss(t, 0.05, filtered('highpass', 7500, 0, 0.8, t, 0.05, out(music, t, v > 0.7 ? 0.05 : 0.03, v * 0.15, 0.001, 0.3))); },
      },
      chip: {
        kick(t, v) { osc('square', 170, 45, t, 0.11, out(music, t, 0.12, v * 0.42, 0.001), 0.08); },
        snare(t, v) { hiss(t, 0.1, out(music, t, 0.1, v * 0.22), 0.5); },
        hat(t, v) { hiss(t, 0.025, filtered('highpass', 6000, 0, 0.7, t, 0.03, out(music, t, 0.025, v * 0.12))); },
      },
      taiko: {
        kick(t, v) { osc('sine', 125, 58, t, 0.42, out(music, t, 0.42, v * 1.05, 0.001, -0.1, 0.4), 0.1); hiss(t, 0.05, filtered('lowpass', 900, 0, 0.7, t, 0.05, out(music, t, 0.05, v * 0.5))); },
        snare(t, v) { osc('triangle', 520, 330, t, 0.06, out(music, t, 0.07, v * 0.4, 0.001, 0.3, 0.3)); hiss(t, 0.02, filtered('bandpass', 2400, 0, 2, t, 0.02, out(music, t, 0.025, v * 0.5, 0.001, 0.3))); },
        hat(t, v) { [2090, 3140, 5230].forEach((f, i) => osc('sine', f, 0, t, 0.09, out(music, t, v > 0.7 ? 0.11 : 0.05, v * 0.05 / (i + 1), 0.001, -0.35))); },
      },
    };
    const ride = (t, v) => hiss(t, 0.2, filtered('highpass', 8500, 0, 1, t, 0.2, out(music, t, 0.22, v * 0.09, 0.001, 0.35)));
    const crash = (t) => hiss(t, 1.1, filtered('highpass', 5000, 0, 0.6, t, 1.1, out(music, t, 1.1, 0.2, 0.001, -0.2, 0.3)));

    // ------------------------------------------------------------ 演奏（1ステップ＝16分音符ずつ、少し先の分まで予約する）
    const hit = (line, i) => (line ? (line[i % line.length] === 'x' ? 1 : line[i % line.length] === 'o' ? 0.5 : 0) : 0);
    function playStep(s, n, t, energy) {
      const step = 60 / s.bpm / 4, total = s.chords.length, bar = Math.floor(n / 16) % total, i = n % 16, pass = Math.floor(n / 16 / total);
      const at = t + (s.swing || 0) * step * [0, 0.5, 1, 0.5][i % 4], ch = s.chords[bar], next = s.chords[(bar + 1) % total], base = s.root + ch.at;
      const kit = DRUMS[s.drumKit || 'std'], fill = energy >= 1 && bar % 8 === 7 && i >= 12;
      // 主音より上に大きく離れた低音は、1オクターブ下げて低音らしく
      const low = (m) => { m -= 12; while (m > s.root + 2) m -= 12; while (m < 28) m += 12; return m; };

      if (energy >= 1) {
        if (i === 0 && bar % 8 === 0 && n > 0) crash(at);
        const k = hit(s.kick, i), r = hit(s.ride, i);
        if (k) kit.kick(at, k);
        const sn = fill ? 0.55 + (i - 12) * 0.13 : hit(s.snare, i);
        if (sn) kit.snare(at, sn);
        if (r) ride(at, r);
      }
      const h = hit(s.hat, i);
      if (h) kit.hat(at, energy >= 1 ? h : h * 0.5);

      const bass = BASSES[s.bass];
      if (s.walk) {
        if (i % 4 === 0) {
          const q = i / 4, up = low(s.root + next.at), here = low(base);
          bass(q === 3 ? up + (up > here ? -1 : 1) : here + [0, ch.notes[1], ch.notes[2]][q], at, step * 3.4, 0.5);
        }
      } else if (s.bassLine && s.bassLine[i] !== null) bass(low(base) + s.bassLine[i], at, step * 1.5, i % 4 ? 0.4 : 0.5);

      if (s.pad && i === 0 && (energy !== 1 || bar % 2 === 0)) {
        ch.notes.forEach((c, j) => {
          const len = step * 16, g = ac.createGain();
          g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(0.05, t + len * 0.3); g.gain.linearRampToValueAtTime(0.0001, t + len * 1.15);
          const f = filtered('lowpass', 700, 1500, 0.8, t, len, g); g.connect(music); g.connect(gain(0.5, room));
          osc('sawtooth', hz(base + 12 + c), 0, t, len * 1.15, f).detune.value = (j - 1) * 6;
        });
      }
      if (s.arpLine && s.arpLine[i] !== '.') {
        const a = Number(s.arpLine[i]);
        VOICES[s.arp](base + 24 + ch.notes[a % ch.notes.length] + 12 * Math.floor(a / ch.notes.length) + (energy >= 2 && i % 8 >= 4 ? 12 : 0), at, step, energy >= 1 ? 0.2 : 0.15, s.echo);
      }
      if (hit(s.compLine, i)) ch.notes.forEach((c) => VOICES.keys(base + 12 + c, at, step * 2, 0.22));
      if (s.boogie && i % 2 === 0) [0, i % 8 >= 4 ? 9 : 7].forEach((c) => VOICES.guitar(low(base) + 12 + c, at, step * 1.2, energy >= 1 ? 0.13 : 0.08, 0));

      // 主旋律は、1周ごとに休ませて聴き疲れを防ぐ。倍率が上がっている間はずっと鳴らす
      const note = s.bars[bar % s.bars.length][i];
      if (note && energy >= 1 && (energy >= 2 || pass % 2 === 0)) {
        const sc = SCALES[s.scale], d = note[0], m = s.root + s.leadOct + sc[d % sc.length] + 12 * Math.floor(d / sc.length);
        VOICES[s.lead](m, at, step * note[1], energy >= 2 ? 0.36 : 0.31, s.echo);
      }
    }
    function pump(until) {
      const p = playing;
      if (!p) return;
      const now = ac.currentTime;
      if (p.next < now - 0.25) p.next = now + 0.05;             // 長く止まっていたら、追いつこうとせず今から続ける
      while (p.next < until) {
        playStep(p.song, p.n, p.next, p.energy);
        p.n++;
        p.next += 60 / p.song.bpm / 4;
      }
    }
    function slide(param, v, sec) {
      const t = ac.currentTime;
      param.cancelScheduledValues(t);
      param.setTargetAtTime(v, t, Math.max(0.005, (sec || 0.1) / 3));
    }
    // 曲によって大きさが変わらないよう、song.gain で揃える（tests/sound.js で確かめる）
    const songGain = () => 0.62 * (playing.song.gain || 1);
    // 大事な効果音の間、BGMを少し下げる
    function duck(to, sec) {
      if (!playing) return;
      const t = ac.currentTime;
      music.gain.cancelScheduledValues(t);
      music.gain.setTargetAtTime(level.music * songGain() * to, t, 0.02);
      music.gain.setTargetAtTime(level.music * songGain(), t + sec, 0.2);
    }

    const api = {
      get enabled() { return on; },
      set enabled(v) { on = !!v; if (ac) slide(master.gain, on ? 0.8 : 0, 0.05); if (!on && roller) slide(roller.g.gain, 0, 0.05); },
      get level() { return { music: level.music, sfx: level.sfx }; },
      get song() { return playing ? playing.name : ''; },
      // 最初のタップ・キー操作の中で呼ぶ（ブラウザは、操作がないと音を出させてくれない）
      unlock() {
        try {
          if (!ac) {
            const AC = window.AudioContext || window.webkitAudioContext;
            if (!AC) return;
            setup(new AC());
          }
          if (ac.state === 'suspended' && !api.asleep) ac.resume();
        } catch (e) { /* 音が出せない環境では無音で続行 */ }
      },
      attach(ctx) { setup(ctx); },                               // 試験用：ファイルへの書き出し（OfflineAudioContext）につなぐ
      setKit(name) { set = has(KITS, name) ? name : 'modern'; },
      setLevel(which, v) {
        level[which] = clamp(v, 0, 1);
        if (!ac) return;
        if (which === 'sfx') slide(sfx.gain, level.sfx, 0.05);
        else if (playing) slide(music.gain, level.music * songGain(), 0.05);
      },
      // pan は左右の位置（-1〜1）
      play(name, v, pan) {
        if (!ac || !on) return;
        const now = ac.currentTime;
        if (last[name] !== undefined && now - last[name] < 0.035) return;
        last[name] = now;
        if (/^(bumper|sling|target|roll|drop)$/.test(name)) { combo = now - comboAt < 1.4 ? combo + 1 : 0; comboAt = now; }
        const fn = KITS[set][name] || COMMON[name];
        if (fn) fn(v, (pan || 0) * 0.6);
        if (name === 'bonus' || name === 'record') duck(0.35, 0.7);
      },
      // ボールが転がる音。speed は 0〜1
      rolling(speed, pan) {
        if (!ac || !on) return;
        if (!roller) {
          if (speed <= 0) return;
          const src = ac.createBufferSource(), f = ac.createBiquadFilter(), g = gain(0);
          src.buffer = noiseBuf; src.loop = true; src.playbackRate.value = 0.5;
          f.type = 'bandpass'; f.Q.value = 1.6;
          const p = ac.createStereoPanner ? ac.createStereoPanner() : null;
          src.connect(f); f.connect(g);
          if (p) { g.connect(p); p.connect(sfx); } else g.connect(sfx);
          src.start();
          roller = { f, g, p };
        }
        slide(roller.g.gain, speed > 0.03 ? 0.03 + 0.15 * speed : 0, 0.08);
        slide(roller.f.frequency, 160 + 900 * speed, 0.08);
        if (roller.p) slide(roller.p.pan, (pan || 0) * 0.6, 0.08);
      },
      // ---- BGM
      music(name, energy) {
        const song = readSong(name);
        if (!song) { api.stopMusic(0.2); return; }
        if (!ac) return;
        if (playing && playing.name === name && !playing.dying) { playing.energy = energy === undefined ? 1 : energy; return; }
        clearInterval(timer);
        playing = { name, song, n: 0, next: ac.currentTime + 0.08, energy: energy === undefined ? 1 : energy };
        echoTime.setValueAtTime(Math.min(1.4, 60 / song.bpm / 4 * 3), ac.currentTime);
        slide(muffle.frequency, 18000, 0.02);
        music.gain.cancelScheduledValues(ac.currentTime);
        music.gain.setValueAtTime(level.music * songGain(), ac.currentTime);
        if (typeof OfflineAudioContext === 'undefined' || !(ac instanceof OfflineAudioContext)) timer = setInterval(() => pump(ac.currentTime + 0.22), 60);
      },
      pump,
      // 盛り上がり：0 静か（発射待ち）／1 ふつう／2 倍率が高いとき
      energy(v) { if (playing) playing.energy = v; },
      // sag は、電源が落ちるように音がこもりながら消える（TILT）
      stopMusic(sec, sag) {
        clearInterval(timer);
        timer = 0;
        if (!playing) return;
        playing = null;
        if (sag) slide(muffle.frequency, 120, sec);
        slide(music.gain, 0, sec);
      },
      // 一時停止中は、扉の向こうで鳴っているようにこもらせる
      muffled(v) { if (ac) { slide(muffle.frequency, v ? 420 : 18000, 0.25); if (v) api.rolling(0); } },
      sleep(v) { api.asleep = v; if (ac && ac.state !== 'closed') { try { if (v) ac.suspend(); else ac.resume(); } catch (e) { /* 無視 */ } } },
    };
    return api;
  }

  function vibrate(ms) { try { if (navigator.vibrate) navigator.vibrate(ms); } catch (e) { /* 非対応 */ } }

  function storeGet(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }
  function storeSet(k, v) { try { localStorage.setItem(k, v); } catch (e) { /* 保存できない環境 */ } }

  function esc(s) {
    return String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
  }
  function fmt(n) { return Math.round(n).toLocaleString('en-US'); }

  // ================================================================
  //  ドット表示盤（実機の得点表示。橙色の点の集まりで、得点・名前・演出を見せる）
  // ================================================================
  // 小さい文字は 横5×縦7。1文字が1行ぶんで、2進数の5けたを32進数（0〜v）で書いている
  const GLYPHS = {
    A: 'ehhvhhh', B: 'uhhuhhu', C: 'ehggghe', D: 'uhhhhhu', E: 'vgguggv', F: 'vgguggg', G: 'ehgnhhf', H: 'hhhvhhh', I: 'e44444e', J: '72222ic',
    K: 'hikokih', L: 'ggggggv', M: 'hrllhhh', N: 'hhpljhh', O: 'ehhhhhe', P: 'uhhuggg', Q: 'ehhhlid', R: 'uhhukih', S: 'fgge11u', T: 'v444444',
    U: 'hhhhhhe', V: 'hhhhha4', W: 'hhhllla', X: 'hha4ahh', Y: 'hhha444', Z: 'v1248gv',
    0: 'ehhhhhe', 1: '4c4444e', 2: 'eh1248v', 3: 'v2421he', 4: '26aiv22', 5: 'vgu11he', 6: '68guhhe', 7: 'v124888', 8: 'ehhehhe', 9: 'ehhf12c',
    '!': '4444404', '?': 'eh12404', '-': '000e000', '.': '00000cc', ',': '0000c48', ':': '0cc0cc0', '×': '0ha4ah0', '+': '044v440', '/': '01248g0', "'": 'c480000', '&': 'cik8lid', ' ': '0000000',
  };
  // 得点用の大きい数字は 横8×縦12。2けたの16進数が1行ぶん
  const BIG_DIGITS = ['3C7EE7C3C3C3C3C3C3E77E3C', '183878781818181818187E7E', '3C7EE7C303070E1C3870FFFF', '3C7EE703031E1E0303E77E3C', '060E1E3666C6C6FFFF060606',
    'FFFFC0C0FCFE070303E77E3C', '1C3C70E0FCFEE7C3C3E77E3C', 'FFFF0307060E0C1C18383030', '3C7EE7C3663C7EE7C3E77E3C', '3C7EE7C3C3E77F3F070E3C38'];

  class Dmd {
    constructor(canvas, calm) {
      this.canvas = canvas;
      this.ctx = canvas.getContext('2d');
      this.buf = document.createElement('canvas');
      this.b = this.buf.getContext('2d');
      this.calm = calm;
      this.scene = null;
      this.shown = 0;
      this.drawn = 0;
    }

    // w は表示する幅（CSSピクセル）。点の大きさが整数になるように列数を決める
    resize(w, dpr, rows) {
      // 等倍の画面では、倍の細かさで描いて縮める（点の丸さがつぶれないように）
      if (Math.floor(w * dpr / 128) < 5) dpr *= 2;
      const p = Math.max(2, Math.floor(w * dpr / 128)), cols = Math.max(96, Math.floor(w * dpr / p));
      if (p === this.p && cols === this.cols && rows === this.rows && dpr === this.dpr) return;
      this.dpr = dpr;
      this.p = p; this.cols = cols; this.rows = rows;
      this.buf.width = cols; this.buf.height = rows;
      this.canvas.width = cols * p; this.canvas.height = rows * p;
      this.canvas.style.width = cols * p / dpr + 'px';
      this.canvas.style.height = rows * p / dpr + 'px';
      const tile = document.createElement('canvas'), x = tile.getContext('2d');
      tile.width = tile.height = p;
      if (p > 2) {
        x.fillStyle = '#120703';
        x.fillRect(0, 0, p, p);
        x.globalCompositeOperation = 'destination-out';
        circle(x, p / 2, p / 2, p * 0.45);
        x.fill();
      }
      this.mask = this.ctx.createPattern(tile, 'repeat');
      this.drawn = 0;
    }

    // 一時的な演出。kind: text / burst（役の完成） / lines（発射） / warn（警告） / drop（落球）
    push(kind, text, sub, sec) { this.scene = { kind, text, sub: sub || '', at: performance.now(), sec: sec || 1.4 }; }
    clear() { this.scene = null; this.shown = 0; }

    dot(x, y, a) { this.b.globalAlpha = a; this.b.fillRect(Math.round(x), Math.round(y), 1, 1); }

    small(str, x, y, a, k) {
      const b = this.b;
      k = k || 1;
      b.globalAlpha = a === undefined ? 1 : a;
      for (const ch of str) {
        const g = GLYPHS[ch] || GLYPHS[ch.toUpperCase()] || GLYPHS['?'];
        for (let r = 0; r < 7; r++) {
          const v = parseInt(g[r], 32);
          for (let c = 0; c < 5; c++) if (v & (16 >> c)) b.fillRect(x + c * k, y + r * k, k, k);
        }
        x += 6 * k;
      }
    }

    big(str, x, y, a) {
      const b = this.b;
      b.globalAlpha = a === undefined ? 1 : a;
      for (const ch of str) {
        if (ch === ',') { b.fillRect(x, y + 10, 2, 2); b.fillRect(x, y + 12, 1, 1); x += 3; continue; }
        const g = BIG_DIGITS[ch];
        for (let r = 0; r < 12; r++) {
          const v = parseInt(g.substr(r * 2, 2), 16);
          for (let c = 0; c < 8; c++) if (v & (128 >> c)) b.fillRect(x + c, y + r, 1, 1);
        }
        x += 9;
      }
    }
    bigWidth(str) { let w = 0; for (const ch of str) w += ch === ',' ? 3 : 9; return w - 1; }

    // 1行の文章を高さ h の帯の中央に置く。英数字はドット文字、それ以外（日本語・中国語など）は端末の文字を点の濃淡で写す
    line(str, y, h, a, t) {
      const b = this.b, up = str.toUpperCase();
      if ([...up].every((c) => GLYPHS[c])) {
        const n = up.length, k = h >= 14 && n * 12 - 2 <= this.cols - 2 ? 2 : 1, w = n * 6 * k - k;
        this.small(up, this.slide(w, t), y + Math.floor((h - 7 * k) / 2), a, k);
        return;
      }
      let size = Math.min(18, h);
      const font = (s) => { b.font = '700 ' + s + 'px ' + FONT; return b.measureText(str).width; };
      let w = font(size);
      while (size > 13 && w > this.cols - 4) w = font(--size);
      b.globalAlpha = a;
      b.textBaseline = 'middle'; b.textAlign = 'left';
      b.fillText(str, this.slide(w, t), y + h / 2 + 0.5);
    }
    // 収まるなら中央。長ければ、はじめと終わりで少し止まりながら流す
    slide(w, t) {
      const room = this.cols - 4 - w;
      return Math.round(room >= 0 ? 2 + room / 2 : 2 + room * clamp(((t || 0) - 0.6) / (-room / 45), 0, 1));
    }

    balls(left, total, x, y) {
      if (total > 6) { this.small('BALL ' + left, x, y); return; }
      for (let i = 0; i < total; i++) {
        const on = i < left, cx = x + i * 7;
        ['01110', '11111', '11111', '11111', '01110'].forEach((r, j) => { for (let c = 0; c < 5; c++) if (r[c] === '1') this.dot(cx + c, y + 1 + j, on ? 1 : 0.22); });
      }
    }

    // s: ゲームの今の状態
    render(now, s) {
      if (now - this.drawn < 32 || !this.cols) return;
      this.drawn = now;
      const b = this.b, C = this.cols, R = this.rows, t = now / 1000, blink = this.calm || t * 2.5 % 1 < 0.6;
      b.setTransform(1, 0, 0, 1, 0, 0);
      b.globalAlpha = 1;
      b.clearRect(0, 0, C, R);
      b.fillStyle = '#ff9a2e';
      let sc = this.scene;
      if (sc && now - sc.at > sc.sec * 1000) sc = this.scene = null;
      if (s.tilt) {
        if (blink) this.line('TILT', 0, R, 1);
      } else if (s.mode === 'title' || s.mode === 'over') this.attract(s, t, blink);
      else if (sc) this.effect(sc, (now - sc.at) / 1000, t, blink);
      else {
        // 得点は、増えた分を追いかけて回る
        const gap = s.score - this.shown;
        this.shown = this.calm || gap < 0 ? s.score : this.shown + Math.ceil(gap * 0.34);
        const str = fmt(this.shown), top = R >= 32 ? 4 : 1, low = R - 8;
        if (this.bigWidth(str) <= C - 4) this.big(str, C - 2 - this.bigWidth(str), top); else this.line(str, top, 14, 1);
        if (s.save) { if (blink) this.small('BALL SAVE', 2, low); } else this.balls(s.left, s.balls, 2, low);
        const right = s.warn ? 'DANGER ' + s.warn + '/' + (s.maxWarn + 1) : 'HI ' + fmt(Math.max(s.hi, s.score));
        if (!s.warn || blink) this.small(right, C - 2 - (right.length * 6 - 1), low, s.warn ? 1 : 0.5);
        if (s.mult > 1) this.small('×' + s.mult, 2, top, 1, R >= 32 ? 2 : 1);
      }
      this.compose();
    }

    // 待っている間に、題名・最高得点・始め方を順に見せる
    attract(s, t, blink) {
      const R = this.rows, over = s.mode === 'over';
      const pages = [(p) => this.line(s.title, 0, R, 1, p)];
      if (over) pages.unshift(() => { this.line('GAME OVER', 1, 10, 0.6); const v = fmt(s.score), w = this.bigWidth(v); if (w <= this.cols - 4) this.big(v, Math.round((this.cols - w) / 2), R - 14); else this.line(v, R - 14, 12, 1); });
      if (s.hi) pages.push(() => { this.line('HIGH SCORE', 1, 10, 0.6); const v = fmt(s.hi), w = this.bigWidth(v); if (w <= this.cols - 4) this.big(v, Math.round((this.cols - w) / 2), R - 14); else this.line(v, R - 14, 12, 1); });
      pages.push(() => { if (blink) this.line(s.start, 0, R, 1); });
      if (this.mode !== s.mode) { this.mode = s.mode; this.since = t; }
      const each = 3.2, k = Math.floor((t - this.since) / each) % pages.length, p = (t - this.since) % each;
      pages[k](p);
      // 切り替わりは、左から点をふき取るように
      if (!this.calm && p < 0.22 && t - this.since > each) this.b.clearRect(Math.round(this.cols * p / 0.22), 0, this.cols, R);
    }

    effect(sc, p, t, blink) {
      const b = this.b, C = this.cols, R = this.rows, two = !!sc.sub;
      if (!this.calm) {
        if (sc.kind === 'burst') {
          for (let i = 0; i < 24; i++) {
            const a = i / 24 * 6.283 + t * 0.7, off = (p * 60 + i * 13) % 30;
            for (let r = 10 + off; r < C; r += 30) for (let j = 0; j < 5; j++) this.dot(C / 2 + Math.cos(a) * (r + j) * 1.4, R / 2 + Math.sin(a) * (r + j) * 0.7, 0.3);
          }
        } else if (sc.kind === 'lines') {
          for (let i = 0; i < 26; i++) { const x = ((i * 37 + p * (170 + i % 5 * 60)) % (C + 24)) - 24; b.globalAlpha = 0.25 + 0.5 * (i % 3) / 2; b.fillRect(Math.round(x), (i * 11) % R, 8 + i % 4 * 5, 1); }
        } else if (sc.kind === 'drop') {
          const y = R * p * p * 2.2 - 6;
          for (let j = -4; j <= 4; j++) for (let i = -4; i <= 4; i++) if (i * i + j * j <= 18) this.dot(C / 2 + i, y + j, 1);
        }
      }
      if (sc.kind === 'warn' && blink) {
        b.globalAlpha = 1; b.fillRect(0, 0, C, R);
        b.globalCompositeOperation = 'destination-out';
      } else if (sc.text && sc.kind !== 'warn') {
        // 文字のまわりを空けて、背景の動きに埋もれないように
        const half = Math.min(C / 2, sc.text.length * 6 + 4);
        b.globalAlpha = 1;
        if (sc.kind === 'burst') b.clearRect(C / 2 - half, 5, half * 2, R - 10);
      }
      if (sc.text) this.line(sc.text, 0, two ? R - 10 : R, 1, p);
      if (two) this.line(sc.sub, R - 10, 9, 0.7, p);
      b.globalCompositeOperation = 'source-over';
    }

    // 小さい絵を引き伸ばし、点の形に抜いた幕を重ね、最後に光のにじみを足す
    compose() {
      const c = this.ctx, W = this.canvas.width, H = this.canvas.height;
      c.globalCompositeOperation = 'source-over';
      c.globalAlpha = 1;
      c.fillStyle = '#331707';
      c.fillRect(0, 0, W, H);
      c.imageSmoothingEnabled = false;
      c.drawImage(this.buf, 0, 0, W, H);
      c.fillStyle = this.mask;
      c.fillRect(0, 0, W, H);
      c.globalCompositeOperation = 'lighter';
      c.imageSmoothingEnabled = true;
      c.globalAlpha = 0.3;
      c.drawImage(this.buf, 0, 0, W, H);
      c.globalAlpha = 1;
      c.globalCompositeOperation = 'source-over';
    }
  }

  // ================================================================
  //  ゲーム画面（表示盤・入力・描画ループ）
  // ================================================================
  // 色：--lamp は豆球の黄色（押す所）、--rail は台の壁の色、--metal は筐体の塗装
  const GAME_CSS = [
    '.pb-root{--lamp:#ffc531;--metal:#1b2529;--edge:#3b4b50;--text:#f3f5f0;--soft:#a9b8b8;position:fixed;inset:0;display:flex;flex-direction:column;background:#0a0e10;color:var(--text);font-family:' + FONT + ';line-height:1.45;-webkit-user-select:none;user-select:none;-webkit-touch-callout:none;touch-action:none;overflow:hidden;-webkit-tap-highlight-color:transparent;overscroll-behavior:none;cursor:default}',
    '.pb-root:lang(zh-Hans){font-family:"PingFang SC","Microsoft YaHei UI","Microsoft YaHei","Noto Sans SC","Noto Sans CJK SC",sans-serif}',
    '.pb-root:lang(zh-Hant){font-family:"PingFang TC","Microsoft JhengHei UI","Microsoft JhengHei","Noto Sans TC","Noto Sans CJK TC",sans-serif}',
    '.pb-root *{box-sizing:border-box}',
    '.pb-root :focus-visible{outline:3px solid #fff;outline-offset:2px}',
    '.pb-hud{position:relative;z-index:5;flex:0 0 auto;display:flex;align-items:center;justify-content:space-between;gap:6px;padding:calc(env(safe-area-inset-top,0px) + 5px) calc(env(safe-area-inset-right,0px) + 5px) 5px calc(env(safe-area-inset-left,0px) + 5px);background:var(--metal);border-bottom:3px solid var(--rail)}',
    '.pb-dmd{display:block;flex:0 0 auto;border-radius:3px;background:#120703}',
    '.pb-btns{display:flex;flex-direction:column;gap:4px}',
    '.pb-btn{appearance:none;-webkit-appearance:none;border:0;width:44px;height:38px;border-radius:4px;background:#2b393e;color:var(--text);display:grid;place-items:center;cursor:pointer;flex:0 0 auto;padding:0}',
    '.pb-btn:active{background:var(--edge)}',
    '.pb-btn svg{width:20px;height:20px;fill:currentColor;stroke:currentColor;stroke-width:0}',
    '.pb-btn .x{display:none;stroke-width:2;fill:none;stroke-linecap:round}.pb-btn .w{stroke-width:2;fill:none;stroke-linecap:round}',
    '.pb-btn.off{color:var(--soft)}.pb-btn.off .x{display:block}.pb-btn.off .w{display:none}',
    '.pb-btn[hidden]{display:none}',
    '.pb-sr{position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%);white-space:nowrap}',
    '.pb-stage{position:relative;flex:1;min-height:0;min-width:0}',
    '.pb-canvas{position:absolute;inset:0;width:100%;height:100%;display:block}',
    '.pb-canvas[hidden]{display:none}',
    '.pb-tilt{position:absolute;left:0;right:0;top:36%;text-align:center;font-size:clamp(56px,20vw,120px);font-weight:900;line-height:1;color:#ff4438;-webkit-text-stroke:3px #1a0503;paint-order:stroke fill;transform:rotate(-7deg);pointer-events:none;display:none}',
    '.pb-tilt.on{display:block}',
    // 押す場所の案内（最初の数秒だけ）
    '.pb-zone{position:absolute;bottom:0;width:50%;display:flex;align-items:flex-end;justify-content:center;padding-bottom:calc(env(safe-area-inset-bottom,0px) + 14px);pointer-events:none;opacity:0;transition:opacity .4s}',
    '.pb-zone-l{left:0}.pb-zone-r{right:0}',
    '.pb-zone span{font-size:14px;font-weight:700;padding:6px 12px;border-radius:4px;background:var(--metal);border-bottom:3px solid var(--rail);white-space:nowrap}',
    '.pb-hints .pb-zone{opacity:1}',
    '.pb-launch{position:absolute;left:50%;top:60%;transform:translateX(-50%);font-size:15px;font-weight:700;padding:9px 16px;border-radius:4px;background:var(--lamp);color:#241a00;white-space:nowrap;pointer-events:none;display:none}',
    '.pb-launch.on{display:block}',
    '.pb-msgs{position:absolute;inset:0;pointer-events:none;overflow:hidden}',
    '.pb-msg{position:absolute;left:0;right:0;top:30%;text-align:center;font-size:clamp(20px,min(6vw,7vh),34px);font-weight:900;line-height:1.1;-webkit-text-stroke:5px #0a0e10;paint-order:stroke fill;animation:pb-pop 1.2s ease-out forwards;padding:0 12px}',
    '@keyframes pb-pop{0%{transform:scale(1.35);opacity:0}9%{transform:scale(1);opacity:1}78%{opacity:1}100%{opacity:0}}',
    // 台の手前の板（エプロン）に貼った遊び方カード。題名・始めるボタン・操作をここに集め、台は隠さない
    '.pb-overlay{position:absolute;inset:0;display:none;align-items:flex-end;justify-content:center;z-index:4}',
    '.pb-overlay.show{display:flex}',
    '.pb-overlay.dim{background:rgba(6,10,12,.62)}',
    '.pb-card{width:100%;max-width:560px;max-height:100%;overflow:auto;background:var(--metal);border-top:3px solid var(--rail);padding:16px 18px calc(env(safe-area-inset-bottom,0px) + 16px);text-align:left}',
    '.pb-title{font-size:26px;font-weight:900;line-height:1.2;overflow-wrap:anywhere}',
    '.pb-sub{font-size:14px;color:var(--soft)}',
    '.pb-big{font-size:42px;font-weight:900;font-variant-numeric:tabular-nums;line-height:1.15}',
    '.pb-new{color:var(--lamp);font-weight:900;font-size:17px}',
    '.pb-tap{appearance:none;border:0;display:block;width:100%;margin-top:12px;min-height:54px;font:900 18px/1.2 inherit;font-family:inherit;font-size:18px;font-weight:900;border-radius:6px;background:var(--lamp);color:#241a00;box-shadow:inset 0 -4px 0 #c98a00;cursor:pointer}',
    '.pb-tap:active,.pb-act:active{transform:translateY(2px)}',
    '.pb-acts{display:flex;gap:8px;margin-top:8px}',
    '.pb-act{appearance:none;border:0;flex:1;min-height:44px;font:inherit;font-size:14px;font-weight:700;border-radius:6px;background:#2f3f44;color:var(--text);cursor:pointer}',
    '.pb-act[hidden]{display:none}',
    '.pb-howto{display:grid;grid-template-columns:auto 1fr;gap:5px 14px;font-size:14px;margin:12px 0 0}',
    '.pb-howto dt{font-weight:700;white-space:nowrap}.pb-howto dd{margin:0;color:var(--soft)}',
    '.pb-howto kbd{display:inline-block;min-width:24px;padding:0 6px;margin-right:4px;border-radius:3px;background:var(--text);color:#1b2529;font:700 12px/20px ' + FONT + ';text-align:center}',
    '.pb-keys{display:none}',
    '@media (hover:hover) and (pointer:fine){.pb-keys{display:grid}.pb-touch{display:none}}',
    '.pb-vol{display:grid;grid-template-columns:auto 1fr 3.2em;align-items:center;gap:4px 12px;margin-top:12px;font-size:14px;font-weight:700}',
    '.pb-vol input{width:100%;height:36px;margin:0;accent-color:var(--lamp);cursor:pointer}',
    '.pb-vol output{text-align:right;font-variant-numeric:tabular-nums;color:var(--soft)}',
    // 横長の画面：台を画面いっぱいに使い、表示盤とカードは左の空きに置く
    '.pb-land .pb-hud{position:absolute;left:0;top:0;width:var(--side);flex-direction:column;align-items:flex-start;background:none;border:0;padding:calc(env(safe-area-inset-top,0px) + 12px) 0 0 calc(env(safe-area-inset-left,0px) + 12px)}',
    '.pb-land .pb-btns{flex-direction:row}',
    '.pb-land .pb-overlay{right:auto;width:var(--side);top:var(--hud);padding:0 0 12px calc(env(safe-area-inset-left,0px) + 12px);background:none;align-items:flex-start}',
    '.pb-land .pb-card{border-top:0;border-left:3px solid var(--rail);border-radius:0 6px 6px 0}',
    '.pb-land .pb-zone{width:auto}.pb-land .pb-zone-l{left:12px}.pb-land .pb-zone-r{right:12px}',
    '@media (max-height:440px){.pb-land .pb-howto{display:none}.pb-land .pb-card{padding:10px 14px}.pb-land .pb-title{font-size:20px}.pb-land .pb-tap{min-height:46px;margin-top:8px}.pb-land .pb-big{font-size:30px}.pb-land .pb-vol{margin-top:4px}}',
    '@media (prefers-reduced-motion:reduce){.pb-msg{animation-timing-function:steps(1,end)}}',
  ].join('\n');

  // ゲーム画面の文字（日本語 / English / 简体中文 / 繁體中文）
  const STR = {
    ja: {
      sound: '音のオン・オフ', full: '全画面', pause: '一時停止', paused: '一時停止中', score: '得点', best: '最高得点', record: '新記録！',
      zoneL: '左フリッパー', zoneR: '右フリッパー', launch: '長押しして、離すと発射',
      tapStart: 'スタート', resume: '続ける', again: 'もう一度遊ぶ', restart: '最初から', music: '音楽', sfx: '効果音',
      howL: ['画面の左側をタップ', '左フリッパー'], howR: ['画面の右側をタップ', '右フリッパー'],
      howP: ['長押しして離す', 'ボールを発射'], howN: '上へサッとはらう', howShake: '／振る',
      nudge: '台を揺らす', tiltNote: '（やりすぎるとTILT）',
      kLeft: '左フリッパー', kRight: '右フリッパー', kLaunch: '発射（長押しして離す）', kPause: '一時停止',
      tiltLeft: (n) => 'TILTまであと' + n + '回',
    },
    en: {
      sound: 'Sound on/off', full: 'Fullscreen', pause: 'Pause', paused: 'Paused', score: 'Score', best: 'High score', record: 'New high score!',
      zoneL: 'Left flipper', zoneR: 'Right flipper', launch: 'Hold, then release to launch',
      tapStart: 'Start', resume: 'Resume', again: 'Play again', restart: 'Start over', music: 'Music', sfx: 'Effects',
      howL: ['Tap the left side', 'Left flipper'], howR: ['Tap the right side', 'Right flipper'],
      howP: ['Hold, then release', 'Launch the ball'], howN: 'Flick up', howShake: ' or shake',
      nudge: 'Nudge the table', tiltNote: ' (too much causes TILT)',
      kLeft: 'Left flipper', kRight: 'Right flipper', kLaunch: 'Launch (hold, then release)', kPause: 'Pause',
      tiltLeft: (n) => n + ' more until TILT',
    },
    'zh-Hans': {
      sound: '开关声音', full: '全屏', pause: '暂停', paused: '已暂停', score: '得分', best: '最高分', record: '新纪录！',
      zoneL: '左挡板', zoneR: '右挡板', launch: '按住，松开即发射',
      tapStart: '开始', resume: '继续', again: '再玩一次', restart: '重新开始', music: '音乐', sfx: '音效',
      howL: ['点击屏幕左侧', '左挡板'], howR: ['点击屏幕右侧', '右挡板'],
      howP: ['按住后松开', '发射弹珠'], howN: '快速向上滑', howShake: '或摇晃手机',
      nudge: '推动球台', tiltNote: '（用力过度会触发 TILT）',
      kLeft: '左挡板', kRight: '右挡板', kLaunch: '发射（按住后松开）', kPause: '暂停',
      tiltLeft: (n) => '再推' + n + '次就会触发 TILT',
    },
    'zh-Hant': {
      sound: '開關聲音', full: '全螢幕', pause: '暫停', paused: '已暫停', score: '得分', best: '最高分', record: '新紀錄！',
      zoneL: '左擋板', zoneR: '右擋板', launch: '按住，放開即發射',
      tapStart: '開始', resume: '繼續', again: '再玩一次', restart: '重新開始', music: '音樂', sfx: '音效',
      howL: ['點擊螢幕左側', '左擋板'], howR: ['點擊螢幕右側', '右擋板'],
      howP: ['按住後放開', '發射彈珠'], howN: '快速向上滑', howShake: '或搖晃手機',
      nudge: '推動檯面', tiltNote: '（用力過度會觸發 TILT）',
      kLeft: '左擋板', kRight: '右擋板', kLaunch: '發射（按住後放開）', kPause: '暫停',
      tiltLeft: (n) => '再推' + n + '次就會觸發 TILT',
    },
  };

  // ブラウザの言語（例 'zh-TW'）→ 使える言語
  function matchLang(tag) {
    tag = String(tag || '');
    if (/^ja\b/i.test(tag)) return 'ja';
    if (/^zh\b/i.test(tag)) return /hant|-(?:tw|hk|mo)\b/i.test(tag) ? 'zh-Hant' : 'zh-Hans';
    return 'en';
  }
  // 表示する言語を決める（テーブルで固定されていなければ、見る人のブラウザの言語）
  function pickLang(T, fallback) {
    if (has(STR, T.lang)) return T.lang;
    if (has(STR, fallback)) return fallback;
    return matchLang(typeof navigator !== 'undefined' ? navigator.language : '');
  }

  function gameHTML(S) {
    const btn = (cls, label, svg, more) => '<button class="pb-btn ' + cls + '" type="button" aria-label="' + label + '" title="' + label + '"' + (more || '') + '><svg viewBox="0 0 24 24" aria-hidden="true">' + svg + '</svg></button>';
    return '<div class="pb-hud">' +
      '<canvas class="pb-dmd" aria-hidden="true"></canvas>' +
      // 表示盤の中身と同じ情報を、読み上げソフト用に文字でも持っておく
      '<div class="pb-sr"><span>' + S.score + ' </span><span class="pb-score">0</span> <span>' + S.best + ' </span><span class="pb-hi">0</span>' +
        '<span class="pb-balls"></span><span class="pb-mult">×1</span><span class="pb-save">SAVE</span><span class="pb-warn"></span></div>' +
      '<div class="pb-btns">' +
        btn('pb-pause', S.pause, '<path d="M6 4h4v16H6zM14 4h4v16h-4z"/>') +
        btn('pb-snd', S.sound, '<path d="M4 9v6h4l5 4V5L8 9z"/><path class="w" d="M16 9a4 4 0 0 1 0 6M18.5 6.5a8 8 0 0 1 0 11"/><path class="x" d="M17 9l5 6M22 9l-5 6"/>') +
      '</div>' +
    '</div>' +
    '<div class="pb-stage">' +
      '<canvas class="pb-canvas pb-gl" hidden></canvas>' +
      '<canvas class="pb-canvas pb-2d"></canvas>' +
      '<div class="pb-zone pb-zone-l"><span>' + S.zoneL + '</span></div>' +
      '<div class="pb-zone pb-zone-r"><span>' + S.zoneR + '</span></div>' +
      '<div class="pb-launch">' + S.launch + '</div>' +
      '<div class="pb-tilt">TILT</div>' +
      '<div class="pb-msgs"></div>' +
    '</div>' +
    '<div class="pb-overlay"></div>';
  }

  function injectCSS() {
    if (document.getElementById('pb-style')) return;
    const st = document.createElement('style');
    st.id = 'pb-style';
    st.textContent = GAME_CSS;
    document.head.appendChild(st);
  }

  // キーで操作できる動作。どのキーを使うかはテーブルの設定（keysLeft など）で決める
  const KEY_ACTIONS = [
    { id: 'left', field: 'keysLeft' },
    { id: 'right', field: 'keysRight' },
    { id: 'launch', field: 'keysLaunch' },
    { id: 'nudgeL', field: 'keysNudgeL', dir: [-0.6, -0.8] },   // 左上へ揺らす
    { id: 'nudgeR', field: 'keysNudgeR', dir: [0.6, -0.8] },    // 右上へ揺らす
    { id: 'nudgeUp', field: 'keysNudgeUp', dir: [0, -1] },      // 真上へ揺らす
  ];
  const RESERVED_KEYS = { KeyP: 1, Escape: 1 };                 // 一時停止用（割り当て不可）

  function keyList(T, field) { return String(T[field] || '').split(/\s+/).filter(Boolean); }

  // キー（e.code）→ 動作 の表。同じキーが2つの動作にあれば、先に書いた動作を使う
  function buildKeymap(T) {
    const map = Object.create(null);
    for (const a of KEY_ACTIONS) for (const c of keyList(T, a.field)) if (!map[c] && !has(RESERVED_KEYS, c)) map[c] = a;
    return map;
  }

  // e.code を画面に出す名前にする（例 'KeyZ' → 'Z'、'ArrowLeft' → '←'）
  const KEY_NAMES = {
    ArrowLeft: '←', ArrowRight: '→', ArrowUp: '↑', ArrowDown: '↓', Space: 'Space', Enter: 'Enter', Tab: 'Tab',
    Backspace: 'BS', Escape: 'Esc', CapsLock: 'Caps', Slash: '/', Period: '.', Comma: ',', Semicolon: ';',
    Quote: "'", BracketLeft: '[', BracketRight: ']', Backslash: '\\', Minus: '-', Equal: '=', Backquote: '`', IntlYen: '¥',
    IntlRo: ['ろ', 'Ro', 'Ro'], ShiftLeft: ['左Shift', 'L-Shift', '左Shift'], ShiftRight: ['右Shift', 'R-Shift', '右Shift'],
    ControlLeft: ['左Ctrl', 'L-Ctrl', '左Ctrl'], ControlRight: ['右Ctrl', 'R-Ctrl', '右Ctrl'], AltLeft: ['左Alt', 'L-Alt', '左Alt'], AltRight: ['右Alt', 'R-Alt', '右Alt'],
  };
  function keyLabel(code, lang) {
    const n = has(KEY_NAMES, code) ? KEY_NAMES[code] : null;
    if (n) return Array.isArray(n) ? n[lang === 'ja' ? 0 : lang === 'zh-Hans' || lang === 'zh-Hant' ? 2 : 1] : n;
    const m = /^(?:Key|Digit)(.)$/.exec(code) || /^Numpad(.+)$/.exec(code);
    if (m) return code.indexOf('Numpad') === 0 ? 'Num' + m[1] : m[1];
    return code;
  }

  class Game {
    constructor(root, project, opts) {
      this.opts = opts || {};
      this.project = normalizeProject(project);
      this.T = this.project.table;
      this.root = root;
      this.lang = pickLang(this.T, this.opts.lang);
      this.S = STR[this.lang];
      root.lang = this.lang;
      try { document.documentElement.lang = this.lang; } catch (e) { /* 無視 */ }
      injectCSS();
      root.classList.add('pb-root');
      root.innerHTML = gameHTML(this.S);
      root.style.setProperty('--rail', this.T.wallColor);
      const $ = (s) => root.querySelector(s);
      this.el = {
        score: $('.pb-score'), hi: $('.pb-hi'), balls: $('.pb-balls'), mult: $('.pb-mult'), save: $('.pb-save'),
        snd: $('.pb-snd'), pause: $('.pb-pause'), stage: $('.pb-stage'),
        launch: $('.pb-launch'), msgs: $('.pb-msgs'), overlay: $('.pb-overlay'),
        warn: $('.pb-warn'), tilt: $('.pb-tilt'),
      };
      this.shakeT = 1; this.shakeX = 0; this.shakeY = 0;
      this.canvas = $('.pb-2d');
      this.ctx = this.canvas.getContext('2d');
      this.view = this.T.view === '3d' ? this.open3D($('.pb-gl')) : null;
      try { this.calm = window.matchMedia('(prefers-reduced-motion: reduce)').matches; } catch (e) { this.calm = false; }
      this.dmd = new Dmd($('.pb-dmd'), this.calm);
      this.staticLayer = document.createElement('canvas');
      const vol = String(storeGet('pinball-volume') || '').split(',').map(Number);
      this.audio = makeAudio(storeGet('pinball-sound') !== 'off', vol.length === 2 && vol.every((v) => v >= 0 && v <= 1) ? { music: vol[0], sfx: vol[1] } : null);
      this.audio.setKit(this.T.sfx);
      this.el.snd.classList.toggle('off', !this.audio.enabled);
      this.hiKey = 'pinball-hi:' + this.project.title;
      this.hi = Number(storeGet(this.hiKey)) || 0;
      this.mode = 'title';
      this.time = 0;
      this.popups = [];
      this.trail = [];
      this.keys = { L: false, R: false, P: false };
      this.keymap = buildKeymap(this.T);
      this.held = new Set();          // 押されているキー（e.code）
      this.pointers = new Map();
      this.swipes = new Map();
      this.hud = {};
      this.sim = new Sim(this.project, (t, d) => this.onEvent(t, d));
      this.bind();
      this.resize();
      this.showTitle();
      this.last = performance.now();
      this.loop = this.loop.bind(this);
      requestAnimationFrame(this.loop);
      if (this.opts.autostart) this.start();
    }

    // 立体表示の準備。WebGL2 が使えなければ null（平面表示で遊べる）
    open3D(canvas) {
      if (!canUse3D()) return null;
      try {
        const v = new View3D(canvas);
        v.setProject(this.project);
        canvas.hidden = false;
        return v;
      } catch (e) {
        try { console.warn('3D view is not available:', e.message); } catch (err) { /* 無視 */ }
        return null;
      }
    }

    // ---------------------------------------------------------- 入力
    bind() {
      const root = this.root, el = this.el;
      root.addEventListener('pointerdown', (e) => this.onPointerDown(e));
      root.addEventListener('pointermove', (e) => this.onPointerMove(e));
      window.addEventListener('pointerup', (e) => this.onPointerUp(e));
      window.addEventListener('pointercancel', (e) => this.onPointerUp(e));
      root.addEventListener('contextmenu', (e) => e.preventDefault());
      root.addEventListener('touchstart', (e) => { if (e.cancelable && !e.target.closest('button,input')) e.preventDefault(); }, { passive: false });
      root.addEventListener('touchend', () => this.audio.unlock());
      ['touchmove', 'gesturestart', 'dblclick'].forEach((t) => root.addEventListener(t, (e) => { if (e.cancelable && !e.target.closest('input,.pb-card')) e.preventDefault(); }, { passive: false }));
      window.addEventListener('keydown', (e) => this.onKey(e, true));
      window.addEventListener('keyup', (e) => this.onKey(e, false));
      window.addEventListener('blur', () => this.releaseAll());
      // エディタのテストプレイ中だけ、エディタ（親ウィンドウ）が受け取ったキー入力を引き受ける
      if (this.opts.testPlay) {
        window.addEventListener('message', (e) => {
          const d = e.data;
          if (e.source !== window.parent || !d || d.type !== 'pinball-key' || typeof d.code !== 'string') return;
          this.onKey({ code: d.code, repeat: !!d.repeat, target: null, preventDefault() {} }, !!d.down);
        });
      }
      document.addEventListener('visibilitychange', () => { if (document.hidden) { this.releaseAll(); this.pause(); } this.audio.sleep(document.hidden); });
      window.addEventListener('resize', () => this.resize());
      if (window.ResizeObserver) new ResizeObserver(() => this.resize()).observe(el.stage);

      el.snd.addEventListener('click', () => {
        this.audio.enabled = !this.audio.enabled;
        this.audio.unlock();
        el.snd.classList.toggle('off', !this.audio.enabled);
        storeSet('pinball-sound', this.audio.enabled ? 'on' : 'off');
      });
      el.pause.addEventListener('click', () => (this.mode === 'paused' ? this.resume() : this.pause()));
      // カードの中のボタンと音量のつまみ
      el.overlay.addEventListener('click', (e) => {
        const b = e.target.closest('[data-act]');
        if (!b) return;
        this.audio.unlock();
        const act = b.dataset.act;
        if (act === 'full') {
          if (document.fullscreenElement) document.exitFullscreen();
          else document.documentElement.requestFullscreen().catch(() => {});
        } else if (act === 'resume') this.resume();
        else if (act === 'start' || act === 'restart') this.start();
      });
      el.overlay.addEventListener('input', (e) => {
        const which = e.target.dataset.vol;
        if (!which) return;
        this.audio.setLevel(which, e.target.value / 100);
        e.target.nextElementSibling.textContent = e.target.value + '%';
      });
      el.overlay.addEventListener('change', (e) => {
        const which = e.target.dataset.vol, l = this.audio.level;
        if (!which) return;
        storeSet('pinball-volume', l.music + ',' + l.sfx);
        if (which === 'sfx') this.audio.play('bumper');
        e.target.blur();
      });
    }

    releaseAll() {
      this.pointers.clear();
      this.swipes.clear();
      this.held.clear();
      this.keys = { L: false, R: false, P: false };
      this.syncInput();
    }

    onPointerDown(e) {
      if (e.target.closest('button,input')) return;
      if (this.mode === 'paused' && e.target.closest('.pb-card')) return;   // 音量を触るつもりの指で再開しないように
      // preventDefault するとクリックでフォーカスが移らないので、自分でキーボード入力を受け取れるようにする
      // （iframe に埋め込まれているとき、外側をクリックした後でもキー操作が効くように）
      try { if (!document.hasFocus()) window.focus(); } catch (err) { /* 無視 */ }
      e.preventDefault();
      this.audio.unlock();
      if (this.mode === 'title') { this.pointers.set(e.pointerId, 'X'); this.start(); return; }
      if (this.mode === 'over') {
        this.pointers.set(e.pointerId, 'X');
        if (performance.now() - this.overAt > 600) this.start();
        return;
      }
      if (this.mode === 'paused') { this.pointers.set(e.pointerId, 'X'); this.resume(); return; }
      const rect = this.root.getBoundingClientRect();
      let side = e.clientX < rect.left + rect.width / 2 ? 'L' : 'R';
      if (this.sim.ballOnPlunger()) side = 'P';
      this.pointers.set(e.pointerId, side);
      if (side !== 'P') this.swipes.set(e.pointerId, { x: e.clientX, y: e.clientY, t: performance.now() });
      this.syncInput();
    }

    // 指をすばやく上へはらう → 台を揺らす（はらった向きにボールを押す）
    onPointerMove(e) {
      const s = this.swipes.get(e.pointerId);
      if (!s || this.mode !== 'play') return;
      if (performance.now() - s.t > 350) { this.swipes.delete(e.pointerId); return; }
      const dx = e.clientX - s.x, dy = e.clientY - s.y, d = Math.hypot(dx, dy);
      if (d >= 40 && dy < -24) {
        this.swipes.delete(e.pointerId);
        this.nudge(dx / d, dy / d);
      }
    }

    onPointerUp(e) {
      this.audio.unlock();
      this.swipes.delete(e.pointerId);
      if (!this.pointers.has(e.pointerId)) return;
      this.pointers.delete(e.pointerId);
      this.syncInput();
    }

    nudge(dx, dy) {
      if (this.mode !== 'play' || !this.sim.nudge(dx, dy)) return;
      this.shakeT = 0;
      this.shakeX = dx;
      this.shakeY = dy;
      this.hideHints();
    }

    // スマホを振る → 台を揺らす（iPhone はスタート時に許可が必要）
    bindMotion() {
      if (this.motionBound || !this.T.nudge || !this.T.shake || typeof DeviceMotionEvent === 'undefined') return;
      const attach = () => {
        if (this.motionBound) return;
        this.motionBound = true;
        let last = null, lastAt = 0;
        window.addEventListener('devicemotion', (e) => {
          let x, y, mag;
          const a = e.acceleration;
          if (a && a.x !== null && a.x !== undefined) {
            x = a.x; y = a.y || 0; mag = Math.hypot(a.x, a.y || 0, a.z || 0);
          } else {
            const g = e.accelerationIncludingGravity;
            if (!g || g.x === null) return;
            if (!last) { last = g; return; }
            x = g.x - last.x; y = (g.y || 0) - (last.y || 0);
            mag = Math.hypot(x, y, (g.z || 0) - (last.z || 0));
            last = { x: g.x, y: g.y, z: g.z };
          }
          const now = performance.now();
          if (mag > 14 && now - lastAt > 450 && this.mode === 'play') {
            lastAt = now;
            const sx = clamp(-x / 20, -0.6, 0.6);
            this.nudge(sx, -Math.sqrt(1 - sx * sx));
          }
        });
      };
      if (typeof DeviceMotionEvent.requestPermission === 'function') {
        if (this.motionAsked) return;
        this.motionAsked = true;
        DeviceMotionEvent.requestPermission().then((r) => { if (r === 'granted') attach(); }).catch(() => {});
      } else attach();
    }

    onKey(e, down) {
      const c = e.code;
      if (e.target && /INPUT|TEXTAREA|SELECT/.test(e.target.tagName)) return;
      // Tabキーで選んだカードのボタンは、ふつうのボタンとして押せるように
      if (e.target && e.target.closest && e.target.closest('.pb-overlay button') && (c === 'Enter' || c === 'Space')) return;
      const a = this.keymap[c];
      const id = a ? a.id : '', isL = id === 'left', isR = id === 'right', isP = id === 'launch';
      if (a) e.preventDefault();                       // 割り当てたキーはブラウザの動作（スクロールなど）を止める
      if (down && !e.repeat) {
        this.audio.unlock();
        if (a && a.dir && this.mode === 'play') { this.nudge(a.dir[0], a.dir[1]); return; }
        if (c === 'Escape' && this.opts.testPlay) { window.parent.postMessage({ type: 'pinball-exit' }, '*'); return; }
        if (c === 'Escape' || c === 'KeyP') { if (this.mode === 'paused') this.resume(); else this.pause(); return; }
        if (this.mode === 'title' && (isL || isR || isP)) { this.start(); return; }
        if (this.mode === 'over' && isP && performance.now() - this.overAt > 600) { this.start(); return; }
        if (this.mode === 'paused' && isP) { this.resume(); return; }
      }
      if (!isL && !isR && !isP) return;
      if (down) this.held.add(c); else this.held.delete(c);
      // 同じ動作に複数のキーがあっても、どれか1つでも押されていれば押している扱い
      const held = [...this.held].map((k) => this.keymap[k] && this.keymap[k].id);
      this.keys.L = held.indexOf('left') >= 0;
      this.keys.R = held.indexOf('right') >= 0;
      this.keys.P = held.indexOf('launch') >= 0;
      this.syncInput();
    }

    syncInput() {
      let L = this.keys.L, R = this.keys.R, P = this.keys.P;
      for (const v of this.pointers.values()) {
        if (v === 'L') L = true;
        else if (v === 'R') R = true;
        else if (v === 'P') P = true;
      }
      const inp = this.sim.input;
      if (this.mode !== 'play') { inp.left = inp.right = inp.plunger = false; return; }
      if (L && !inp.left) this.hideHints();
      if (R && !inp.right) this.hideHints();
      if (!L && inp.left) this.audio.play('flipback', 0, -0.4);
      if (!R && inp.right) this.audio.play('flipback', 0, 0.4);
      inp.left = L; inp.right = R; inp.plunger = P;
    }

    // ---------------------------------------------------------- 画面遷移
    start() {
      this.lampShow(true);
      this.audio.muffled(false);
      this.audio.stopMusic(0.05);
      this.audio.music(this.T.music, 0);
      this.audio.play('start');
      this.dmd.clear();
      this.overlay(null);
      this.sim.newGame();
      this.mode = 'play';
      this.popups = [];
      this.root.classList.add('pb-hints');
      this.hintTimer = setTimeout(() => this.hideHints(), 7000);
      this.wakeLock();
      this.bindMotion();
      this.syncInput();
    }

    hideHints() {
      clearTimeout(this.hintTimer);
      this.root.classList.remove('pb-hints');
    }

    pause() {
      if (this.mode !== 'play') return;
      this.mode = 'paused';
      this.hideHints();
      this.syncInput();
      this.audio.muffled(true);
      const S = this.S, l = this.audio.level;
      const vol = (k, name) => { const v = Math.round(l[k] * 100); return '<label for="pb-vol-' + k + '">' + name + '</label><input id="pb-vol-' + k + '" type="range" min="0" max="100" step="5" value="' + v + '" data-vol="' + k + '"><output>' + v + '%</output>'; };
      this.overlay('<div class="pb-title">' + S.paused + '</div>' +
        '<div class="pb-vol">' + (this.T.music !== 'none' ? vol('music', S.music) : '') + vol('sfx', S.sfx) + '</div>' +
        '<button class="pb-tap" type="button" data-act="resume">' + S.resume + '</button>' +
        '<div class="pb-acts"><button class="pb-act" type="button" data-act="restart">' + S.restart + '</button>' + this.fullButton() + '</div>', true);
    }

    resume() {
      if (this.mode !== 'paused') return;
      this.mode = 'play';
      this.audio.muffled(false);
      this.overlay(null);
      this.last = performance.now();
      this.syncInput();
    }

    // 全画面にできる環境でだけ出すボタン
    fullButton() {
      const ok = document.fullscreenEnabled && !this.opts.embedded;
      return ok ? '<button class="pb-act" type="button" data-act="full">' + this.S.full + '</button>' : '';
    }

    showTitle() {
      const S = this.S, row = (p) => '<dt>' + p[0] + '</dt><dd>' + p[1] + '</dd>', full = this.fullButton();
      this.overlay(
        '<div class="pb-title">' + esc(this.project.title) + '</div>' +
        (this.hi ? '<div class="pb-sub">' + S.best + ' ' + fmt(this.hi) + '</div>' : '') +
        '<button class="pb-tap" type="button" data-act="start">' + S.tapStart + '</button>' +
        (full ? '<div class="pb-acts">' + full + '</div>' : '') +
        '<dl class="pb-howto pb-touch">' + row(S.howL) + row(S.howR) + row(S.howP) +
          (this.T.nudge ? row([S.howN + (this.T.shake ? S.howShake : ''), S.nudge + (this.T.tilt ? S.tiltNote : '')]) : '') +
        '</dl>' +
        '<dl class="pb-howto pb-keys">' + this.keysHint() + '</dl>'
      );
    }

    // タイトル画面のキー説明（テーブルのキー設定から作る）
    keysHint() {
      const S = this.S, T = this.T, kbd = (n) => '<kbd>' + esc(n) + '</kbd>';
      const names = (fields) => fields.reduce((all, f) => all.concat(keyList(T, f)), [])
        .filter((c) => this.keymap[c]).slice(0, 3).map((c) => kbd(keyLabel(c, this.lang))).join('');
      const parts = [[S.kLeft, ['keysLeft']], [S.kRight, ['keysRight']], [S.kLaunch, ['keysLaunch']]];
      if (T.nudge) parts.push([S.nudge + (T.tilt ? S.tiltNote : ''), ['keysNudgeL', 'keysNudgeR', 'keysNudgeUp']]);
      return parts.filter((p) => names(p[1])).map((p) => '<dt>' + names(p[1]) + '</dt><dd>' + p[0] + '</dd>').join('') +
        '<dt>' + kbd('P') + '</dt><dd>' + S.kPause + '</dd>';
    }

    gameOver(score) {
      this.mode = 'over';
      this.overAt = performance.now();
      const isNew = score > this.hi;
      if (isNew) { this.hi = score; storeSet(this.hiKey, String(score)); }
      this.audio.stopMusic(0.5);
      this.audio.play(isNew && score > 0 ? 'record' : 'over');
      this.syncInput();
      const S = this.S;
      this.overlay(
        '<div class="pb-sub">' + S.score + '</div><div class="pb-big">' + fmt(score) + '</div>' +
        (isNew && score > 0 ? '<div class="pb-new">' + S.record + '</div>' : '<div class="pb-sub">' + S.best + ' ' + fmt(this.hi) + '</div>') +
        '<button class="pb-tap" type="button" data-act="start">' + S.again + '</button>'
      );
    }

    overlay(html, dim) {
      const o = this.el.overlay;
      o.classList.toggle('dim', !!dim);
      if (html === null) { o.classList.remove('show'); o.innerHTML = ''; return; }
      o.innerHTML = '<div class="pb-card">' + html + '</div>';
      o.classList.add('show');
    }

    message(text, color) {
      const d = document.createElement('div');
      d.className = 'pb-msg';
      d.textContent = text;
      d.style.color = color || '#ffffff';
      this.el.msgs.appendChild(d);
      setTimeout(() => d.remove(), 1250);
    }

    wakeLock() {
      try {
        if (navigator.wakeLock && !this.lock) {
          navigator.wakeLock.request('screen').then((l) => { this.lock = l; l.addEventListener('release', () => { this.lock = null; }); }).catch(() => {});
        }
      } catch (e) { /* 非対応 */ }
    }

    onEvent(type, d) {
      const a = this.audio, dmd = this.dmd, ball = this.sim && this.sim.ball, pan = ball ? ball.x / this.T.width * 2 - 1 : 0;
      switch (type) {
        case 'score': this.popups.push({ x: d.x, y: d.y, text: '+' + fmt(d.v), life: 1 }); break;
        case 'hit':
          a.play(d.kind, d.v, pan);
          if (this.view) this.hitEffect(d);
          if (d.kind === 'bumper' || d.kind === 'sling') vibrate(12);
          break;
        case 'flip': a.play('flip', 0, d.side || 0); break;
        case 'msg':
          this.message(d.text, d.color);
          dmd.push(/COMPLETE|CLEAR|MULTI/.test(d.text) ? 'burst' : 'text', d.text.replace(' MULTIPLIER', ''), /MULTI/.test(d.text) ? 'MULTIPLIER' : '', 1.5);
          break;
        case 'serve': if (this.mode === 'play' && !a.song) a.music(this.T.music, 0); break;
        case 'bonus': a.play('bonus'); vibrate([20, 40, 20]); break;
        case 'launch': a.play('launch', d.charge); dmd.push('lines', '', '', 0.7); break;
        case 'save': a.play('save'); this.message('BALL SAVE!', '#36e0ff'); dmd.push('burst', 'BALL SAVE', '', 1.4); break;
        case 'drain': a.play('drain'); vibrate(60); dmd.push('drop', '', '', 0.7); break;
        case 'ball': this.message('BALL ' + d.n, '#ffffff'); dmd.push('text', 'BALL ' + d.n, d.n >= this.T.balls && this.T.balls > 1 ? 'LAST BALL' : '', 1.2); break;
        case 'over': setTimeout(() => this.gameOver(d.score), 900); break;
        case 'nudge': a.play('nudge'); vibrate(25); break;
        case 'warning':
          a.play('warning');
          vibrate([40, 60, 40]);
          this.message(d.last ? '⚠ DANGER ⚠' : '⚠ WARNING', d.last ? '#ff6a5e' : '#ffd23f');
          dmd.push('warn', d.last ? 'DANGER' : 'WARNING', '', 1);
          break;
        case 'tilt': a.stopMusic(0.9, true); a.play('tilt'); vibrate(400); break;
      }
    }

    // 立体表示の火花と衝撃波。強い当たりほど派手に、すぐ消えるように
    hitEffect(d) {
      const b = this.sim.ball, o = d.o, v = this.view;
      if (!b || !o) return;
      const x = b.x - this.sim.nx * this.sim.R, y = b.y - this.sim.ny * this.sim.R, c = o.color || this.T.wallColor;
      if (d.kind === 'bumper') { v.wave(o.x, o.y, o.r * 1.05, c); v.burst(x, y, c, 9, 330); }
      else if (d.kind === 'sling') v.burst(x, y, c, 7, 300);
      else if (d.kind === 'target' || d.kind === 'drop') v.burst(x, y, c, 8, 240);
      else if (d.kind === 'kick') { v.wave(o.x, o.y, o.r * 1.1, c); v.burst(o.x, o.y, c, 6, 220); }
      else if (d.kind === 'wall' && d.v > 1100) v.burst(x, y, c, 3, 180);
    }

    // ---------------------------------------------------------- 描画
    resize() {
      const W = this.T.width, H = this.T.height;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      // 台の左に十分な空きがあれば、表示盤とカードをそこへ置いて、台を画面いっぱいに見せる
      const vw = window.innerWidth, vh = window.innerHeight, aspect = this.view ? W / H / Math.cos(this.T.camTilt * DEG) : W / H;
      const side = Math.min(440, Math.floor((vw - vh * Math.min(aspect, 1.2)) / 2)), land = side >= 230, st = this.root.style;
      this.root.classList.toggle('pb-land', land);
      this.dmd.resize(land ? side - 24 : vw - 60, dpr, land || vh >= 620 ? 32 : 24);
      st.setProperty('--side', side + 'px');
      st.setProperty('--hud', land ? this.el.stage.previousElementSibling.offsetHeight + 12 + 'px' : '0px');
      const r = this.el.stage.getBoundingClientRect();
      const cw = Math.max(1, Math.round(r.width)), ch = Math.max(1, Math.round(r.height));
      if (cw === this.cw && ch === this.ch && dpr === this.dpr) return;
      this.cw = cw; this.ch = ch; this.dpr = dpr;
      this.canvas.width = cw * dpr;
      this.canvas.height = ch * dpr;
      const pad = 6;
      this.scale = Math.min((cw - pad * 2) / W, (ch - pad * 2) / H);
      this.ox = (cw - W * this.scale) / 2;
      this.oy = (ch - H * this.scale) / 2;
      if (this.view) this.view.setSize(cw, ch, dpr);
      else this.renderStatic();
    }

    renderStatic() {
      const c = this.staticLayer;
      c.width = this.canvas.width;
      c.height = this.canvas.height;
      const ctx = c.getContext('2d'), k = this.scale * this.dpr;
      ctx.fillStyle = '#0a0e10';
      ctx.fillRect(0, 0, c.width, c.height);
      ctx.setTransform(k, 0, 0, k, this.ox * this.dpr, this.oy * this.dpr);
      ctx.save();
      ctx.shadowColor = rgba(this.T.wallColor, 0.35);
      ctx.shadowBlur = 30 * k;
      ctx.fillStyle = this.T.bg1;
      ctx.fillRect(0, 0, this.T.width, this.T.height);
      ctx.restore();
      ctx.save();
      ctx.beginPath();
      ctx.rect(0, 0, this.T.width, this.T.height);
      ctx.clip();
      drawScene(ctx, this.project, { onlyStatic: true, px: k, time: 0, onImage: () => this.renderStatic() });
      ctx.restore();
    }

    loop(now) {
      const dt = Math.min(0.05, Math.max(0, (now - this.last) / 1000));
      this.last = now;
      this.time += dt;
      if (this.mode === 'play') {
        this.sim.update(dt);
        const b = this.sim.ball, a = this.audio;
        a.energy(!b || this.sim.ballOnPlunger() ? 0 : this.sim.mult >= 3 ? 2 : 1);
        a.rolling(b && !b.held && !this.sim.tilted ? Math.min(1, Math.hypot(b.vx, b.vy) / 1600) : 0, b ? b.x / this.T.width * 2 - 1 : 0);
      } else {
        this.audio.rolling(0);
        this.lampShow();
      }
      this.updateHud();
      const s = this.sim;
      this.dmd.render(now, { mode: this.mode, title: this.project.title, start: this.S.tapStart, score: s.score, hi: this.hi, mult: s.mult, balls: this.T.balls, left: this.ballsLeft(),
        save: this.mode === 'play' && s.saveActive && !!s.ball && s.ball.launched, warn: s.warnings, maxWarn: this.T.tiltWarnings, tilt: this.mode !== 'title' && this.mode !== 'over' && s.tilted });
      this.draw(dt);
      requestAnimationFrame(this.loop);
    }

    // 遊んでいない間は、台のランプを奥から手前へ順に光らせて客を呼ぶ
    lampShow(off) {
      if (this.calm || this.mode === 'paused') return;
      for (const o of this.project.objects) {
        const s = this.sim.st[o.id];
        if (!s || s.flash === undefined) continue;
        const w = off ? 0 : (this.time * 0.55 - centerOf(o)[1] / this.T.height * 0.8 + 4) % 1;
        s.flash = w > 0.82 ? 1 - Math.abs(w - 0.91) / 0.09 : 0;
      }
    }

    ballsLeft() {
      const s = this.sim;
      return this.mode === 'title' ? this.T.balls : Math.max(0, this.T.balls - s.ballNum + (s.state === 'over' ? 0 : 1));
    }

    updateHud() {
      const s = this.sim, h = this.hud, el = this.el;
      const set = (key, val, fn) => { if (h[key] !== val) { h[key] = val; fn(val); } };
      set('score', s.score, (v) => { el.score.textContent = fmt(v); });
      set('hi', Math.max(this.hi, s.score), (v) => { el.hi.textContent = fmt(v); });
      set('mult', s.mult, (v) => { el.mult.textContent = '×' + v; el.mult.classList.toggle('up', v > 1); });
      set('save', this.mode === 'play' && s.saveActive && !!s.ball && s.ball.launched, (v) => el.save.classList.toggle('on', v));
      const left = this.ballsLeft();
      set('balls', left + '/' + this.T.balls, (v) => { el.balls.textContent = ' BALL ' + v + ' '; });
      set('launch', this.mode === 'play' && s.ballOnPlunger(), (v) => el.launch.classList.toggle('on', v));
      set('tilt', this.mode !== 'title' && s.tilted, (v) => el.tilt.classList.toggle('on', v));
      set('warn', s.tilted ? 0 : s.warnings, (v) => {
        el.warn.textContent = '⚠' + v;
        el.warn.title = this.S.tiltLeft(this.T.tiltWarnings - v + 1);
        el.warn.classList.toggle('on', v > 0);
        el.warn.classList.toggle('danger', v >= this.T.tiltWarnings);
      });
    }

    // 立体表示の1コマ。得点の文字と発射ゲージは、上に重ねた平面のキャンバスに描く
    draw3D(dt) {
      const s = this.sim, v = this.view, b = this.mode !== 'title' ? s.ball : null, ctx = this.ctx;
      this.shakeT += dt;
      const amp = 9 * Math.max(0, 1 - this.shakeT / 0.25);
      if (b) { this.trail.push(b.x, b.y); if (this.trail.length > 16) this.trail.splice(0, 2); } else this.trail.length = 0;
      v.render({ st: s.st, time: this.time, dt, ball: b, trail: this.trail, R: s.R, follow: this.T.camFollow && !this.calm, shake: [this.shakeX * amp, this.shakeY * amp] });
      this.watchSpeed();
      if (!this.view) return;

      const p = s.plunger, busy = this.popups.length > 0 || !!(p && p.charge > 0);
      if (!v.vp || (!busy && !this.inked)) return;
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);
      this.inked = busy;
      ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
      const gx = p ? p.x : 0, gy = p ? p.y : 0, q = v.project(gx, gy, 0), k = Math.max(0.35, Math.abs(v.project(gx + 100, gy, 0).x - q.x) / 100);
      if (p && p.charge > 0) this.drawGauge(ctx, q.x - 34 * k, q.y, k, p.charge);
      this.drawPopups(ctx, dt, k, (pp, up) => v.project(pp.x, pp.y, 34 + up));
    }

    // 動きが重い端末では、映り込み → 影 の順に省いて滑らかさを優先する。それでも重ければ平面表示に切り替える
    watchSpeed() {
      const now = performance.now(), gap = now - (this.slowLast || 0);
      this.slowLast = now;
      if (this.mode !== 'play' || gap > 1000) { this.slowT = this.slowN = 0; return; }     // 別のタブを見ていた間などは数えない
      this.slowT = (this.slowT || 0) + gap; this.slowN = (this.slowN || 0) + 1;
      if (this.slowT < 1500) return;
      const fps = this.slowN / this.slowT * 1000, v = this.view;
      this.slowT = this.slowN = 0;
      if (v.quality < 2 && fps < 46) { v.quality++; v.setSize(this.cw, this.ch, this.dpr); }
      else if (v.quality === 2 && fps < 24) {
        this.view = null;
        this.root.querySelector('.pb-gl').hidden = true;
        v.dispose();
        this.renderStatic();
      }
    }

    drawGauge(ctx, x, bottom, k, charge) {
      const h = 90 * k, y = bottom - h, w = 8 * k;
      ctx.fillStyle = 'rgba(0,0,0,0.55)';
      ctx.fillRect(x - 2 * k, y - 2 * k, w + 4 * k, h + 4 * k);
      const g = ctx.createLinearGradient(0, bottom, 0, y);
      g.addColorStop(0, '#36e0ff'); g.addColorStop(0.6, '#ffd23f'); g.addColorStop(1, '#ff3d81');
      ctx.fillStyle = g;
      ctx.fillRect(x, y + h * (1 - charge), w, h * charge);
    }

    // 得点ポップアップ。at(点, 上がった量) が描く位置を返す
    drawPopups(ctx, dt, k, at) {
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.font = '900 ' + Math.max(12, 17 * k) + 'px ' + FONT;
      ctx.lineWidth = 4 * Math.max(0.7, k);
      ctx.lineJoin = 'round';
      for (let i = this.popups.length - 1; i >= 0; i--) {
        const pp = this.popups[i];
        pp.life -= dt * 1.4;
        if (pp.life <= 0) { this.popups.splice(i, 1); continue; }
        const q = at(pp, (1 - pp.life) * 34);
        ctx.globalAlpha = Math.min(1, pp.life * 2);
        ctx.strokeStyle = 'rgba(0,0,0,0.7)';
        ctx.strokeText(pp.text, q.x, q.y);
        ctx.fillStyle = '#ffffff';
        ctx.fillText(pp.text, q.x, q.y);
      }
      ctx.globalAlpha = 1;
      if (this.popups.length > 30) this.popups.splice(0, this.popups.length - 30);
    }

    draw(dt) {
      if (this.view) { this.draw3D(dt); return; }
      const ctx = this.ctx, k = this.scale * this.dpr, s = this.sim;
      // 台を揺らしたときの画面の揺れ
      this.shakeT += dt;
      const amp = 8 * Math.max(0, 1 - this.shakeT / 0.25) * k;
      const sx = Math.round(this.shakeX * amp), sy = Math.round(this.shakeY * amp);
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      if (sx || sy) { ctx.fillStyle = '#0a0e10'; ctx.fillRect(0, 0, this.canvas.width, this.canvas.height); }
      ctx.drawImage(this.staticLayer, sx, sy);
      ctx.setTransform(k, 0, 0, k, this.ox * this.dpr + sx, this.oy * this.dpr + sy);
      ctx.save();
      ctx.beginPath();
      ctx.rect(0, 0, this.T.width, this.T.height);
      ctx.clip();
      drawScene(ctx, this.project, { st: s.st, time: this.time, skipStatic: true, skipBackground: true, px: k });

      // 発射パワーのゲージ
      const p = s.plunger;
      if (p && p.charge > 0) this.drawGauge(ctx, p.x - 34, p.y, 1, p.charge);

      // ボールと残像
      const b = s.ball, R = s.R;
      if (b && this.mode !== 'title') {
        this.trail.push(b.x, b.y);
        if (this.trail.length > 16) this.trail.splice(0, 2);
        for (let i = 0; i < this.trail.length; i += 2) {
          const t = i / this.trail.length;
          ctx.fillStyle = rgba(this.T.ballColor, 0.12 * t);
          circle(ctx, this.trail[i], this.trail[i + 1], R * (0.5 + 0.5 * t));
          ctx.fill();
        }
        drawBall(ctx, b.x, b.y, R, this.T.ballColor);
      } else {
        this.trail.length = 0;
      }

      this.drawPopups(ctx, dt, 1, (q, up) => ({ x: q.x, y: q.y - up }));
      ctx.restore();
    }
  }

  function boot(root, project, opts) {
    opts = opts || {};
    if (opts.embedded === undefined) { try { opts.embedded = window.parent !== window; } catch (e) { opts.embedded = true; } }
    const g = new Game(root, project, opts);
    window.__pinball = g;
    return g;
  }

  // ================================================================
  //  HTML書き出し
  // ================================================================
  const GAME_CSP = "default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; img-src data:; base-uri 'none'; form-action 'none'";
  function buildStandaloneHTML(project, engineSource, opts) {
    opts = opts || {};
    const p = normalizeProject(project);
    const json = JSON.stringify(p).replace(/</g, '\\u003c');
    // lang はテストプレイ用（テーブルの言語が「自動」のとき、エディタの表示言語に合わせる）
    const bo = { autostart: !!opts.autostart };
    if (has(STR, opts.lang)) bo.lang = opts.lang;
    if (opts.testPlay) bo.testPlay = true;
    const bootOpts = JSON.stringify(bo);
    const close = '<\/script>';
    return '<!DOCTYPE html>\n' +
      // '<' + '!--' と分けて書く（この関数の文字列がscriptに埋め込まれても安全なように）
      '<' + '!-- Made with Pinball Maker. Game engine: Copyright (c) 2026 FUJIYAMA2236, MIT License (full text in the script below). --' + '>\n' +
      '<html lang="' + (has(STR, p.table.lang) ? p.table.lang : 'en') + '">\n<head>\n<meta charset="utf-8">\n' +
      // このゲームは外部と一切通信しない（万一おかしなデータが混ざっても、外へ送ったり外から読み込んだりできない）
      '<meta http-equiv="Content-Security-Policy" content="' + GAME_CSP + '">\n' +
      '<meta name="viewport" content="width=device-width,initial-scale=1,maximum-scale=1,user-scalable=no,viewport-fit=cover">\n' +
      '<meta name="theme-color" content="#1b2529">\n' +
      '<meta name="mobile-web-app-capable" content="yes">\n' +
      '<meta name="apple-mobile-web-app-capable" content="yes">\n' +
      '<meta name="apple-mobile-web-app-status-bar-style" content="black-translucent">\n' +
      '<meta name="generator" content="Pinball Maker">\n' +
      '<title>' + esc(p.title) + '</title>\n' +
      '<style>html,body{margin:0;height:100%;background:#0a0e10;overflow:hidden;overscroll-behavior:none}</style>\n' +
      '</head>\n<body>\n<div id="pinball"></div>\n' +
      '<script type="application/json" id="pinball-data">' + json + close + '\n' +
      '<script>\n' + engineSource + '\n' +
      'createPinballEngine().boot(document.getElementById("pinball"), JSON.parse(document.getElementById("pinball-data").textContent), ' + bootOpts + ');\n' +
      close + '\n</body>\n</html>\n';
  }

  // 書き出したHTMLからプロジェクトを取り出す（エディタで再編集するため）
  function extractProjectFromHTML(html) {
    const m = /<script type="application\/json" id="pinball-data">([\s\S]*?)<\/script>/.exec(html);
    return m ? JSON.parse(m[1]) : null;
  }

  return {
    VERSION, FONT, TABLE_DEFAULTS, OBJECT_DEFAULTS, LAYERS,
    normalizeProject, newId, clamp, bezierPts, flipperGeom, flipperButton, slingNormal, gateNormal, segDist, centerOf,
    drawScene, drawObject, drawBackground, drawBall, rgba, mix, getImage, bgPlacement, frameMask,
    KEY_ACTIONS, RESERVED_KEYS, keyLabel, matchLang, LANGS: Object.keys(STR), SONGS: Object.keys(SONGS),
    makeAudio, Sim, Game, View3D, canUse3D, isImageData, boot, buildStandaloneHTML, extractProjectFromHTML,
  };
}

if (typeof window !== 'undefined') window.PinballEngine = createPinballEngine();
if (typeof module !== 'undefined' && module.exports) module.exports = { createPinballEngine };
