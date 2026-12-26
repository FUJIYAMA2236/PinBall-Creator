# 作業の引き継ぎ（最初に読む）

ピンボールメーカー：ブラウザだけでピンボール台を作り、1つのHTMLとして書き出すツール。
素の JavaScript だけで書いてあり、パッケージのインストールもビルドも不要。

| 知りたいこと | 場所 |
|---|---|
| 使い方（公開向け） | [README.md](README.md) / [README.en.md](README.en.md) |
| 仕様・内部のしくみ | [docs/SPEC.md](docs/SPEC.md) |
| これまでの経緯と、決めた理由 | [docs/HISTORY.md](docs/HISTORY.md) |
| 公開・リリースの手順 | [docs/OPERATIONS.md](docs/OPERATIONS.md) |

## 別の端末で始めるとき

```bash
git clone https://github.com/FUJIYAMA2236/PinBall-Creator.git
cd PinBall-Creator
git config user.name  "FUJIYAMA2236"
git config user.email "269779752+FUJIYAMA2236@users.noreply.github.com"
node tests/run.js
```

- 動かすだけなら `public/index.html` をダブルクリック（`file://` で全機能が動く）
- テストには Node.js 22 以降と、Edge か Chrome が必要（場所が特殊なら環境変数 `BROWSER_PATH`）
- **git の名前とメールは、必ず上の匿名アドレスにしてからコミットする**

## 必ず守ること

- **返答・コミットメッセージ・コメントは日本語**
- **作業が一段落するごとに `main` へコミットして push する**。履歴の書き換え（force push）は、依頼されたときだけ
- **テスト中にスピーカーから音を出さない**。ブラウザは `--mute-audio` で起動し（`tests/lib/browser.js` が付ける）、音は `tests/sound.js` のように波形へ書き出して調べる
- **個人情報を入れない**：実際のメールアドレス、端末のユーザー名を含むパスなど。画面写真にも注意
- 著作権は **FUJIYAMA2236**、ライセンスは MIT。外部のライブラリ・フォント・画像・音声は同梱しない。使うことになったら `THIRD-PARTY-NOTICES.md` に書く
- **README には、ツールを使う人に必要なことだけを書く**。公開作業などの内輪の話は `docs/OPERATIONS.md` へ
- 公開先は **Cloudflare Pages だけ**。GitHub Pages 用のファイルや説明は足さない
- 技術解説のPDFは、依頼があるまで更新しない（このリポジトリには入っていない）
- **スピナー（回る役物）は廃止した**。復活させない

## コードを直すときの注意

- `public/js/engine.js` は、全体が `createPinballEngine()` という**1つの関数**。書き出しはこの関数を文字列にして埋め込むので、**関数の外にあるものを使わない**
- 関数の中では `</script` を `<\/script`、`<!--` を `'<' + '!--'` と書く（そのまま書くと、書き出したHTMLが途中で切れる）
- エンジンか `templates.js` を直したら `node tools/build-samples.js` でサンプルを作り直す（忘れると `tests/rules.js` が失敗する）
- テーブルやパーツに項目を足すときは、初期値（`TABLE_DEFAULTS` / `OBJECT_DEFAULTS`）と、範囲（`LIMITS`）または選択肢（`CHOICES`）を必ず一緒に足す。**以前の作品の見た目・遊び心地が変わらない初期値**にする（新しい台で使いたい値は `templates.js` に書く）
- 画面の文字は4言語。エディタは `L('日本語', 'English')` で書き、中国語を `public/js/i18n-zh.js` に足す。**文を `+` でつながない**（語順が言語で違う。`{name}` の穴を使う）。ゲーム画面は `engine.js` の `STR`。`node tests/i18n.js` が抜けを見つける
- `dist/` は生成物。作っても Git には入れず、使い終わったら消す

## テスト

```bash
node tests/run.js          # 全部（1分ほど）
node tests/run.js ui       # 名前の一部で絞る
```

| ファイル | 調べること |
|---|---|
| `rules.js` | ルール・物理・書き出しと読み戻し・以前の作品の互換（画面なし） |
| `i18n.js` | 訳の抜け・余り・つなぎ書き |
| `ui.js` | 4言語、設定のタブ、BGM選び、ゲームの一時停止・音量・画面の大きさごとの配置 |
| `look.js` | エディタの外観モード |
| `play.js` | タッチ操作、立体が使えない端末、遅い端末、以前の作品 |
| `export.js` | 背景画像を付けて保存・書き出し |
| `security.js` | 悪意のある作品データと、公開時のヘッダー |
| `sound.js` | 音割れ・音量・消音（無音で実行） |

画面写真は `tests/out/` に出る（Git には入らない）。見た目を直したら、必ず写真を見て確かめる。
テストで分からないもの：実物のスマホでの手触りと、音の好み。直したときは、確かめていないことをそのまま伝える。

## 作業を終えるとき

1. `node tools/build-samples.js` → `node tests/run.js`
2. 仕様が変わったら `docs/SPEC.md`、使い方が変わったら README（日英とも）、決めごとや経緯は `docs/HISTORY.md` に追記
3. 個人情報が入っていないか差分を見てから、コミットして push
