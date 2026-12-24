# app/ — 本実装

Politica（ポリティカ）のアプリ本体を置く。いまは KOSOKU（[idea/kosoku/mock6](../idea/kosoku/mock6/index.html)）を React（Vite）で作り直したもの。画面・URL・文言・見た目は mock6 と同じ。

| フォルダ・ファイル | 中身 |
|---|---|
| `src/` | ソースコード（React） |
| `public/` | そのまま公開するファイル（画像・データの JSON など） |
| `index.html` | 入口のページ |
| `amplify.jsonc` | AWS Amplify の設定（アプリ名・ビルドの方法・バックエンド） |
| `migrations/` | DB のテーブルとデータ（SQL）。適用したファイルは直さず、新しいファイルを足す |
| `design-drafts/` | 設計書 |
| [`planning/`](planning/README.md) | プロダクトバックログ・バーンダウン |
| `ui-import/` | デザインのモック |
| `scripts/` | mock6 のデータを `src/data/` へ写すスクリプト、2校の追加データとマイグレーションの SQL を作るスクリプト |

## つくり

- 画面は静的サイト。**千葉県立高校の学校名と「学校のデータ」（所在地・学区・生徒数・入試・進路など）**を、Amplify Gen 3 のバックエンド（PostgreSQL ＋ Data API）から取る（[docs/システム構成.md](../docs/システム構成.md)）。取れないとき（10秒で打ち切り）は、エラーの画面を出す。`src/data/` の値では代用しない。起動・ビルド・デプロイは下の「ローカルで動かす」「デプロイ」のとおり
- 画面の移動は `#/…` のアドレス（mock6 と同じ）。選んだ条件をアドレスのまま人に送れる。`vite.config.ts` の `base: './'` で、どの階層に置いても動く
- 並べる学校と、自分がどの反応を押したかは localStorage、チャットの履歴と学校の画面への入り口は sessionStorage にだけ残す

## データ

`src/data/` は mock6 の `geo.js`・`cities.js`・`schools.js`・`national.js` を ES モジュールにして写したもの。手で直さない。mock6 の `build_schools.py`・`build_national.py` でデータを作り直したら、`npm run import-mock` で写し直す。

千葉県立高校の一覧と校則は DB から取るので、`src/data/schools.js` は画面から使っていない（`import-mock` の写しとして残っている）。

### DB（学校マスター `schools` と、つなぐテーブル）

学校マスター `schools` の `id` を軸に、一覧と詳細をつなぐ。

```mermaid
erDiagram
  prefectures ||--o{ cities : prefecture_code
  cities ||--o{ schools : city_code
  schools ||--|| school_stats : school_id
  schools ||--|{ school_courses : school_id
  school_courses ||--o| school_course_stats : course_id
  school_courses ||--o| school_rules : course_id
```

| テーブル | 1行 | 主キー | 中身 |
|---|---|---|---|
| `prefectures`・`cities` | 1都道府県・1市区町村（1・45行） | 公的なコード | 名前 |
| `schools` | 1校（121行） | `id`（自動採番） | 学校マスター。学校コード（重複不可）・学校名・所在地・学区 |
| `school_stats` | 1校（121行） | `school_id` | 学校全体の値（教員・進路・部活動など。生徒数・入試は定時制も含む） |
| `school_courses` | 1校×1課程（136行） | `id` | 課程と、県の校則一覧の番号。`is_main` は画面に校則を出す課程、`is_offered` は県の学校データにある課程（佐倉南の全日制だけ `false`） |
| `school_course_stats` | 1課程（118行） | `course_id` | 全日制だけの生徒数・入試。画面にはこちらを出す |
| `school_rules` | 1課程（136行） | `course_id` | 校則の値・根拠の場所・文書の情報 |
| `rule_reaction_counts` | 1つの決まり＝項目 × 値（48行） | `value_id` | 反応の件数（初期値は見本の数） |

元の CSV は [`CHIBA-HS-EDU-2026.csv`](../analysis/dataset/chiba-hs-edu/README.md)、[`chiba-high-schools-data`](../analysis/dataset/chiba-high-schools-data/README.md) の 06・12、[`kousoku_items.csv`](../analysis/dataset/chiba-kousoku-data/README.md)。はじめは CSV と同じ形の3つのテーブルに入れ、`*_normalize_schools.sql` で今の形に移した（全セルの一致を確かめてから、元のテーブルを消す）。空欄は `null`。学校のテーブルは、だれでも読めて、API からは書き込めない。

`school_rules` の `doc_url`・`evidence`・`off_campus_kinds` は、元の CSV と同じ「;」区切りの文字のまま。

**取り方**：学校が増えても最初の読み込みが重くならないように、一覧（全校分が要る値だけ。校則18項目の値を含む。起動時に1回）と詳細（根拠の場所・文書のリンクなど。学校の画面・並べるの行・チャットで要るときに、その学校だけ）に分ける。

**学校を足すとき**：`cities`・`schools`・`school_stats`・`school_courses`（`is_main` を1つ `true`）・`school_rules` に行を足せば、画面のコードを変えずに出る。`school_rules` がまだ無い学校は画面に出さず、Console に警告を出す。千葉県以外の学校を足すには、画面側の対応（県の区分・文言・地図）が別に要る。

| 関数（`src/api/schoolsController.js`） | 返すもの |
|---|---|
| `listSchools()` | 全校の `{ id, code, fullName, short, edu }`。`id` は学校マスターの id。`edu` は `src/lib/edu.js` の項目 id ごとの値。画面はこれを使う |
| `listSchoolNames()` | 全校の `{ id, code, fullName, short }`（学校コード順） |
| `getSchoolName(code)` | 1校の `{ id, code, fullName, short }`。無ければ `null` |
| `getSchoolDetail(schoolId)` | 1校の `school_rules` の1行（画面に出す課程）。無ければ `null`。`src/lib/schoolDetail.js` が画面の形にする |

#### 決まりへの反応（`rule_reaction_counts`）

「このままでいい」「見直したい」の件数だけを持つ。学校・押した人・日時は記録しない。画面は `src/api/reactionsController.js` から下の関数を呼び、件数の増減は DB だけで行う。localStorage（`kosoku-reactions-db`）に残すのは、自分がどれを押したかだけ。件数を取れないときは、反応の部分だけをエラーにし、見本の数では補わない。

| 関数（`POST <バックエンドの URL>/rest/rpc/<名前>`） | 送るもの | 返すもの |
|---|---|---|
| `get_rule_reactions` | `p_item_id`（省くと全部） | 決まりごとの件数 `keep_count`・`revisit_count`・`total` と、割合 `keep_pct`・`revisit_pct`（整数。0件なら `null`） |
| `react_to_rule` | `p_value_id`、`p_from`（今までの反応）、`p_to`（新しい反応）。反応は `keep`・`revisit`・`null`（なし） | その決まりの、最新の件数と割合 |

- 件数を変えられるのは `react_to_rule` だけ（1回に1件まで）。テーブルへの直接の書き込みはできない
- **初期値は見本の数**で、どの環境にも同じ値が入る。本当の反応を集める前に、初期値を引く SQL を足す
- 同じ人が何度押したかは区別できない（水増しや、取り消しを使った件数減らしを防げない）。公開の前に、数の見せ方を決める

CSV を作り直したときは、適用済みの SQL は直さず、`aws amplifygen3 local migration create --description "..."` で新しいファイルを足して差分を書く。`scripts/build_*_migration.py` は、正規化する前のテーブルに入れる SQL を作るものなので、そのままでは使えない。

## src/ の中

| 場所 | 中身 |
|---|---|
| `api/` | バックエンドの呼び出し（接続 `client.js`、学校のデータの取得 `schoolsController.js`） |
| `lib/` | 画面を描かない計算（DB の値から学校の一覧を作る `schoolData.js`、1校の詳細 `schoolDetail.js`・`useSchoolDetails.js`、校則の値の表記 `ruleValues.js`、項目と学校 `model.js`、学校のデータ `edu.js`、分析と地図 `analysis.js`、反応 `reactions.js`、アドレスとパンくず `route.js`、チャットの答え `chat.js`） |
| `store.jsx` | 画面をまたぐ状態（アドレス、並べる学校、反応、読み上げの文） |
| `views/` | 画面ごと：トップ（探す）・項目・分布・学校・並べる・分析 |
| `components/` | ヘッダー（並べるの一覧）・フッター・チャット・反応のボタンなど |
| `styles/` | mock6 の `style.css`・`chat.css` をそのまま |

## 技術構成

| 項目 | 使うもの |
|---|---|
| 画面 | React 19（mock6 から移した画面のコードは JS。`tsconfig.app.json` の `allowJs` でビルドに含め、型チェックは TS のファイルだけ） ＋ TypeScript |
| ビルド・開発サーバー | Vite |
| リント | oxlint |
| DB・API | Amplify Gen 3 のバックエンド（PostgreSQL、Data API）。SDK は `@aws-amplifygen3/backend-client-js` |
| ホスティング | AWS Amplify Gen 3（東京リージョン、Amplify のアプリ名 `cocatrix`。チーム名から） |

画面は静的サイトとして公開する。千葉県立高校の学校名と「学校のデータ」は DB から、校則・北海道・全国・地図のデータは事前に作った `src/data/` から読む。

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
| 画面だけ起動 | `npm run dev` | http://localhost:5173 を開く。DB につながらないので、エラーの画面になる。ふだんは下の `local run` を使う。保存すると画面がすぐ変わる。止めるのは Ctrl+C |
| DB・API も一緒に起動 | `aws amplifygen3 local run` | Docker Desktop を起動しておく。DB を立ててマイグレーションを適用し、開発サーバーも起動する。DB を止めるのは `aws amplifygen3 local stop`（データは残る） |
| 本番用にビルド | `npm run build` | 型チェックのあと `dist/` に出力する。デプロイの前に通るか確かめる |
| ビルド結果を確認 | `npm run preview` | `dist/` を http://localhost:4173 で配信する（Amplify の preview 環境とは別物） |
| リント | `npm run lint` | |
| ブラウザのテスト | `npm run test:e2e` | `local run` を起動しておく。テストケースは [`tests/README.md`](tests/README.md) |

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
