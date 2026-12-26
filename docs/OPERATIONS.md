# 公開とリリースの手順

## 更新を出す

```bash
node tools/build-samples.js     # エンジンやひな形を変えたとき
node tests/run.js
git add -A && git status        # 余計なファイルや個人情報がないか見る
git commit
git push origin main
```

Cloudflare Pages と連携していれば、`main` への push で自動的に公開される。

## Cloudflare Pages の設定

公開するのは `public/` の中身だけ。

1. ダッシュボード → **Workers & Pages** → 作成 → **Pages** → 既存の Git リポジトリをインポート
2. `PinBall-Creator` を選ぶ
3. ビルドの設定

| 項目 | 値 |
|---|---|
| 本番ブランチ | `main` |
| フレームワークプリセット | なし |
| ビルドコマンド | `exit 0` |
| ビルド出力ディレクトリ | `public` |

- プロジェクト名は公開URL（`https://<名前>.pages.dev/`）に出る。個人が分かる名前にしない
- ファイルを直接アップロードして作ったプロジェクトは、あとから Git 連携に変えられない。連携用に作り直す
- `public/_headers` はセキュリティ用のヘッダー、`public/404.html` は存在しないページの画面
- アクセス数は **メトリクス → Web Analytics** で見られる（エディタのページだけ。書き出したゲームは通信を禁止しているので数えられない）

## 1ファイル版のエディタ

メールなどでファイル1つとして渡したいときだけ作る。

```bash
node tools/build-single.js      # → dist/pinball-maker.html
```

`dist/` は Git に入れない。GitHub で配るなら Releases に添付する。

## 手元だけにあるもの

`internal/`（非公開のメモと技術解説PDFの原稿）と `.claude/` は、`.gitignore` で除外している。別の端末には届かない。
