# app/ — 本実装

KOSOKU（仮の名前。前は Politica）のアプリ本体を置く。[idea/kosoku/mock6](../idea/kosoku/mock6/index.html) を React（Vite）で作り直し、そのあと機能を足している。mock6 と違うのは、並べる学校がアドレスに残ること（`#/compare/026,040`）、トップがサイトの紹介（LP、`#/`）で、検索の画面（`#/find`）で全国のすべての高校（国立・私立を含む）を都道府県・市区町村・学校名で探せること（`#/find/pref=12/city=12204`。校則の値があるのは、下の「データ」の7県だけ）、画面の作りを [全国版の mock2](../idea/akazuki0117-netizen/kosoku-zenkoku/README.md) に寄せたこと（地方・都道府県の見出しと畳み、並べ替え、チェックして比較、データの画面の CSV）、「書いていない」にも反応できること、反応の見本の数を出さないこと、チャットが県名・市区町村名と複数の条件・学校を読むこと。

| フォルダ・ファイル | 中身 |
|---|---|
| `src/` | ソースコード（React） |
| `public/` | そのまま公開するファイル（画像・データの JSON など） |
| `index.html` | 入口のページ |
| `amplify.jsonc` | AWS Amplify の設定（アプリ名・ビルドの方法） |
| `design-drafts/` | 設計書 |
| [`planning/`](planning/README.md) | プロダクトバックログ・バーンダウン |
| `ui-import/` | デザインのモック |
| `scripts/` | mock6 のデータを `src/data/` へ写すスクリプトと、千葉以外の校則を作業表から作る `build-national-rules.py`、学校の基本情報を県の表から作る `build-national-edu.py` |

## つくり

- サーバーも API も使わない静的サイト（[docs/システム構成.md](../docs/システム構成.md)）。起動・ビルド・デプロイは下の「ローカルで動かす」「デプロイ」のとおり
- 画面の移動は `#/…` のアドレス。選んだ条件も、並べた学校も、アドレスのまま人に送れる。`vite.config.ts` の `base: './'` で、どの階層に置いても動く
- 並べる学校と反応は localStorage、チャットの履歴と学校の画面への入り口は sessionStorage にだけ残す

## データ

`src/data/` は mock6 の `geo.js`・`cities.js`・`schools.js`・`national.js` を ES モジュールにして写したもの。手で直さない。mock6 の `build_schools.py`・`build_national.py` でデータを作り直したら、`npm run import-mock` で写し直す。

千葉以外の校則（`src/data/rulesNational.js`）は、`analysis/dataset/processed/kousoku_national/worksheet_*.csv` から `python -I -X utf8 app/scripts/build-national-rules.py` で作る。載せるのは、教育委員会から「差し支えない」と回答があった県だけ（2026-12-26 時点で栃木・埼玉・岐阜・静岡・三重・和歌山の335校）。県は `analysis/dataset/national-kousoku-data/prefecture_permission.csv` の「公開OK」から取る。回答が来たら、[作り直し方](../analysis/dataset/national-kousoku-data/README.md) の順に動かし、`src/lib/permission.js` も直す。値は人の確認前の AI の下書き。画面には出さず、「質問する」の回答と CSV の「値の作り方」に「人の確認前」とだけ書く。

千葉・北海道以外の学校の基本情報（`src/data/eduNational.js`）は、`analysis/dataset/national-hs-edu/` の各県の表から `python -I -X utf8 app/scripts/build-national-edu.py` で作る（2026-12-26 時点で44県2,667校）。掲載を断られた県と、定時制・通信制だけの学校は入れない。時点と数え方が県で違うので、分布・中央値・「同じ区分の学校数」は、その県の中だけで数える。入試と進路は、全国の分析に出さない。出典と時点は、学校・分布・比較の画面と CSV に出す。

学校番号（No）は「都道府県コード-3桁」（例：12-001）。千葉の3桁は県の校則一覧の番号、ほかの県は学校コードの順。

## src/ の中

| 場所 | 中身 |
|---|---|
| `lib/` | 画面を描かない計算（項目と学校 `model.js`、学校の基本情報 `edu.js`、分析と地図 `analysis.js`、反応 `reactions.js`、アドレスとパンくず `route.js`、チャットの答え `chat.js`）と、トップに出すお知らせ `news.js`（新しいものを上に足す） |
| `store.jsx` | 画面をまたぐ状態（アドレス、並べる学校、反応、読み上げの文） |
| `views/` | 画面ごと：トップ（紹介。`HomeView.jsx`。分析と一覧の見本は `components/HomePreviews.jsx`）・検索・項目・分布・学校・並べる・分析・データ |
| `components/` | ヘッダー（並べるの一覧）・フッター・チャット・反応のボタンなど。検索と分布の学校一覧は、`common.jsx` の `usePages` で20校ずつに分ける（mock6 にはない。ページはアドレスの `p=2` に残す） |
| `styles/` | mock6 の `style.css`・`chat.css` に、足した画面とスマホの表の指定を加えたもの |

## 技術構成

| 項目 | 使うもの |
|---|---|
| 画面 | React 19（mock6 から移した画面のコードは JS。`tsconfig.app.json` の `allowJs` でビルドに含め、型チェックは TS のファイルだけ） ＋ TypeScript |
| ビルド・開発サーバー | Vite |
| リント | oxlint |
| ホスティング | AWS Amplify Gen 3（東京リージョン、Amplify のアプリ名 `cocatrix`。チーム名から） |

静的サイトとして公開する。データは事前に作ったものを `src/data/` に置いて読む（API・DB なし）。

## 環境構築（最初に1回）

1. **Node.js 24（LTS）を入れる**。22 以上なら動くが、Amplify のビルドは 24 で動くので揃える。
   ```
   node --version
   ```
2. **依存パッケージを入れる**。`app/` で実行する。
   ```
   cd app
   npm ci
   ```
   `npm ci` は `package-lock.json` のとおりに入れる。パッケージを足すときだけ `npm install <名前>` を使い、変わった `package-lock.json` もコミットする。

## ローカルで動かす

すべて `app/` で実行する。

| やりたいこと | コマンド | メモ |
|---|---|---|
| 開発サーバーを起動 | `npm run dev` | http://localhost:5173 を開く。保存すると画面がすぐ変わる。止めるのは Ctrl+C |
| 開発サーバーを起動（Amplify 経由） | `aws amplifygen3 local run` | 今は中で `npm run dev` を呼ぶだけで、結果は上と同じ。バックエンド（DB・ログイン）を足したら、こちらでないとバックエンドにつながらない |
| 本番用にビルド | `npm run build` | 型チェックのあと `dist/` に出力する。デプロイの前に通るか確かめる |
| ビルド結果を確認 | `npm run preview` | `dist/` を http://localhost:4173 で配信する（Amplify の preview 環境とは別物） |
| リント | `npm run lint` | |

## デプロイ（AWS Amplify）

### 環境

| 環境 | 用途 | URL |
|---|---|---|
| `preview` | 確認用（何も付けずにデプロイするとここ） | https://preview-syxv--cocatrix.amplify.app |
| `production` | 公開用 | 初回の production デプロイで決まる（出力の `Visit:` の行） |

### デプロイの準備（デプロイする人だけ、最初に1回）

1. **AWS CLI v2 を最新にする**。`aws amplifygen3` は新しい版にしか入っていない。
   - Windows：`winget upgrade --id Amazon.AWSCLI`（初めてなら `winget install --id Amazon.AWSCLI`）
   - Mac・Linux：[AWS CLI のインストール手順](https://docs.aws.amazon.com/cli/latest/userguide/getting-started-install.html)
   - 確かめる：`aws amplifygen3 help` で `create` と `deploy` が出ればよい
2. **AWS にサインインする**。アカウントは kentakodama99 に発行してもらう。他の人のアクセスキーは使い回さない。
   ```
   aws login
   aws sts get-caller-identity
   ```
   2つ目でアカウント ID が出れば OK。
3. **リージョンを東京にする**。違うと「アプリが見つからない」と言われる。
   ```
   aws configure set region ap-northeast-1
   ```
4. **権限**：IAM ユーザーに Amplify Gen 3 の権限（`AmplifyGen3ServiceAccess`、`iam:PassRole` を含む）が要る。無ければ kentakodama99 に頼む。参考：[identity-based policy examples](https://docs.aws.amazon.com/amplify/latest/userguide/security_iam_id-based-policy-examples.html)

### デプロイする

`app/` で実行する。手元のソースをアップロードし、Amplify 側で `npm ci` → `npm run build` をして `dist/` を公開する。

```
# preview（確認用）
aws amplifygen3 deploy

# production（公開用）。preview で確かめてから、チームに一声かけて実行する
aws amplifygen3 deploy --env production
```

終わると URL が `Visit:` の行に出る。preview のデプロイを production に「昇格」はできないので、production にはこのコマンドでビルドし直して出す。

### 注意

- **`aws amplifygen3 create` は実行しない**。Amplify のアプリ `cocatrix` は作成済み。名前を変えて実行すると、別のアプリがもう1つできてしまう。
- `amplify.jsonc` はコミットする。環境変数・秘密の値はこのファイルに書かず、`aws amplifygen3 var set` で入れる。
- `node_modules/` と `dist/` はコミットしない（`.gitignore` 済み）。

### よく使うコマンド

| やりたいこと | コマンド |
|---|---|
| アプリの状態を見る | `aws amplifygen3 app get --app cocatrix` |
| デプロイの履歴 | `aws amplifygen3 deployment list --env preview` |
| ひとつ前のデプロイに戻す | `aws amplifygen3 rollback --env preview` |
| ログを見る | `aws amplifygen3 logs get` |

コンソール：https://ap-northeast-1.console.aws.amazon.com/amplifygen3/apps/cocatrix

## 評価者の方へ：起動手順

（作品本応募までに書く。審査に ID・ライセンスが要るときは、ここと応募資料に書く）
