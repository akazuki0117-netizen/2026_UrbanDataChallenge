# app/ — 本実装

Politica（ポリティカ）のアプリ本体を置く。いまは KOSOKU（[idea/kosoku/mock6](../idea/kosoku/mock6/index.html)）を React（Vite）で作り直したもの。画面・URL・文言・見た目は mock6 と同じ。

| フォルダ | 中身 |
|---|---|
| `src/` | ソースコード |
| `design-drafts/` | 設計書 |
| [`planning/`](planning/README.md) | プロダクトバックログ・バーンダウン |
| `ui-import/` | デザインのモック |
| `scripts/` | mock6 のデータを `src/data/` へ写すスクリプト |

## 起動・ビルド

```sh
cd app
npm install
npm run dev       # 開発（http://localhost:5173/）
npm run build     # dist/ に静的ファイルを書き出す
npm run preview   # dist/ を手元で確かめる
```

- サーバーも API も使わない静的サイト（[docs/システム構成.md](../docs/システム構成.md)）。`wrangler.jsonc` は `dist/` を Cloudflare Workers Static Assets で配る設定
- 画面の移動は `#/…` のアドレス（mock6 と同じ）。選んだ条件をアドレスのまま人に送れる
- 並べる学校と反応は localStorage、チャットの履歴と学校の画面への入り口は sessionStorage にだけ残す

## データ

`src/data/` は mock6 の `geo.js`・`cities.js`・`schools.js`・`national.js` を ES モジュールにして写したもの。手で直さない。mock6 の `build_schools.py`・`build_national.py` でデータを作り直したら、`npm run import-mock` で写し直す。

## src/ の中

| 場所 | 中身 |
|---|---|
| `lib/` | 画面を描かない計算（項目と学校 `model.js`、学校のデータ `edu.js`、分析と地図 `analysis.js`、反応 `reactions.js`、アドレスとパンくず `route.js`、チャットの答え `chat.js`） |
| `store.jsx` | 画面をまたぐ状態（アドレス、並べる学校、反応、読み上げの文） |
| `views/` | 画面ごと：トップ（探す）・項目・分布・学校・並べる・分析 |
| `components/` | ヘッダー（並べるの一覧）・フッター・チャット・反応のボタンなど |
| `styles/` | mock6 の `style.css`・`chat.css` をそのまま |

## 評価者の方へ：起動手順

（作品本応募までに書く。審査に ID・ライセンスが要るときは、ここと応募資料に書く）
