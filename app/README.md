# app/ — 本実装

KOSOKU（仮の名前。前は Politica）のアプリ本体を置く。[idea/kosoku/mock6](../idea/kosoku/mock6/index.html) を React（Vite）で作り直し、そのあと機能を足している。mock6 と違うのは、並べる学校がアドレスに残ること（`#/compare/026,040`）、トップがサイトの紹介（LP、`#/`）で、検索の画面（`#/find`）で公開の7県の、校則を載せている高校を都道府県・市区町村・学校名で探せること（`#/find/pref=12/city=12204`。校則の値があるのは県立の全日制454校）、画面の作りを [全国版の mock2](../idea/akazuki0117-netizen/kosoku-zenkoku/README.md) に寄せたこと（地方・都道府県の見出しと畳み、並べ替え、チェックして比較、データの画面の CSV）、学校・校則・反応を DB から取ること、「書いていない」にも反応できること、反応の見本の数を出さないこと、チャットが県名・市区町村名と複数の条件・学校を読むこと。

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
| `scripts/` | mock6 の地図の形を `src/data/` へ写す `import-mock-data.mjs` と、マイグレーションの SQL を作る `build_*_migration.py`（全国の台帳・千葉以外の校則・1県の学校の基本情報など） |

## つくり

- 画面は静的サイト。**学校名・校則・学校の基本情報・反応は、すべて** Amplify Gen 3 のバックエンド（PostgreSQL ＋ Data API）から取る。**読めるのは公開フラグが 1 の7県の、校則がある学校だけ**（[docs/システム構成.md](../docs/システム構成.md)）。取れないとき（10秒で打ち切り）は、エラーの画面を出す。手元の値では代用しない。起動・ビルド・デプロイは下の「ローカルで動かす」「デプロイ」のとおり
- 画面の移動は `#/…` のアドレス（mock6 と同じ）。選んだ条件も、並べた学校も、アドレスのまま人に送れる。検索で選んだ都道府県は `pref=12`、一覧のページは `p=2` のように入る（`#/find/pref=12/p=2`）。学校は、千葉県が校則一覧の番号（`#/school/001`）、ほかの県が学校コード。どの県も `n`＋学校コードで開ける
- **数える範囲**：検索・校則の分布・並べるは、公開の7県の校則のある454校、学校の基本情報は千葉県の119校。チャットは、質問に県名があればその県だけで数える
- `vite.config.ts` の `base: './'` で、どの階層に置いても動く
- 並べる学校と、自分がどの反応を押したか（と、そのための番号）は localStorage、チャットの履歴と学校の画面への入り口は sessionStorage にだけ残す

## データ

**学校・校則・反応は、すべて DB から取る。** `src/data/` に置くのは、地図を描くための形と名前（`geo.js`・`cities.js`）だけ。mock6 から写したもので、手で直さない。mock6 の `build_national.py` で作り直したら、`npm run import-mock` で写し直す。学校のデータは `src/data/` に置かない（置くと、非公開の県の学校名まで、配る JS に入る）。

いま公開しているのは7県。校則を出すのは、県立高校の全日制454校。

| 県 | 校則 | 学校の基本情報（生徒数・入試・進路） | 値の状態 |
|---|---|---|---|
| 千葉 | 119校 | あり | AI の下書きを文書と照合 |
| 埼玉119・静岡86・岐阜55・三重49・和歌山20・栃木6 | 335校 | まだ無い | AI の下書き（人の確認前）。画面には出さず、「質問する」の回答と CSV の「値の作り方」に「人の確認前」とだけ書く |

学校番号（No）は、画面では「都道府県コード-3桁」（例：12-001）。千葉の3桁は県の校則一覧の番号、ほかの県は学校コードの順。

ほかの40都道府県も、学校名などの台帳（全国4,903校）と、北海道の学校の基本情報は DB に入っている。公開フラグが 0 なので、画面にも API にも出ない。公開の7県でも、校則の無い学校（公立131校）と私立・国立（232校）は、学校の公開フラグを 0 にして出さない。

### DB（学校マスター `schools` と、つなぐテーブル）

学校マスター `schools` の `id` を軸に、一覧と詳細をつなぐ。**県は `prefecture_code` をキーに見分け**、どの県も同じテーブルに入れる（県ごとのテーブルやファイルは作らない）。

```mermaid
erDiagram
  prefectures ||--o{ cities : prefecture_code
  prefectures ||--o{ schools : prefecture_code
  cities ||--o{ schools : city_code
  schools ||--o| school_stats : school_id
  schools ||--o{ school_courses : school_id
  school_courses ||--o| school_course_stats : course_id
  school_courses ||--o| school_rules : course_id
```

| テーブル | 1行 | 主キー | 中身 |
|---|---|---|---|
| `prefectures` | 1都道府県（47行） | `prefecture_code` | 名前、公開フラグ `is_public`（1＝公開、0＝非公開。下の「県を公開・非公開にするとき」）と、県ごとに違うこと（`stats_scope` 生徒数・入試が全日制だけの値か学校全体の値か、`stats_source` 出典の文言。学校のデータを集めていない県は、どちらも `null`） |
| `cities` | 1市区町村（1,432行） | `city_code` | 名前・都道府県コード |
| `schools` | 1校（4,903行。全国の国立・公立・私立の高校） | `id`（自動採番） | 学校マスター。都道府県コード・学校コード（重複不可）・学校名・所在地・位置・設置者 `establishment`・本校か分校か `branch`・公開フラグ `is_public`（全日制の校則がある学校＝1、ほか＝0）。学区は千葉・北海道だけ、略称 `short_name` は校則のある県だけ |
| `school_stats` | 1校（326行。千葉121・北海道205） | `school_id` | 学校全体の値（教員・進路・部活動など。生徒数・入試は定時制も含む） |
| `school_courses` | 1校×1課程（708行） | `id` | 課程（分からなければ `null`）と、画面に出す番号 `school_no`（千葉県は県の校則一覧の番号で、画面のアドレスにも使う。ほかの県は `11-001` のような、県コードと学校コードの順）。`is_main` は学校を代表する課程（校則があれば、画面にはこの課程の校則を出す）、`is_offered` は県の学校データにある課程（佐倉南の全日制だけ `false`） |
| `school_course_stats` | 1課程（118行） | `course_id` | 全日制だけの生徒数・入試。`stats_scope` が「全日制」の県（千葉）は、画面にこちらを出す |
| `school_rules` | 1課程（471行。千葉136・ほかの6県335） | `course_id` | 校則の値・根拠の場所・文書の情報と、人の確認前の下書きか `is_draft`。画面に出すのは全日制だけ。一覧ページの URL と確認日は、作業表で空欄なら `null` |
| `rule_reaction_counts` | 1つの決まり＝項目 × 値（66行。18項目の「書いていない」を含む。「確かめられない」は入れない） | `value_id` | 反応できる決まりの一覧。件数の列は、見本の数を消して 0 にした |
| `rule_reactions` | 1つのブラウザ × 1つの決まり | `value_id`・`voter_hash` | 押された反応。API からは読めない |

元の CSV は [`CHIBA-HS-EDU-2026.csv`](../analysis/dataset/chiba-hs-edu/README.md)、[`chiba-high-schools-data`](../analysis/dataset/chiba-high-schools-data/README.md) の 06・12、[`kousoku_items.csv`](../analysis/dataset/chiba-kousoku-data/README.md)、全国の台帳は [`school_master.csv`](../analysis/dataset/national-school-master/README.md)、ほかの県の校則は [作業表](../analysis/dataset/national-kousoku-data/README.md)。千葉の表は、はじめは CSV と同じ形の3つのテーブルに入れ、`*_normalize_schools.sql` で今の形に移した（全セルの一致を確かめてから、元のテーブルを消す）。空欄は `null`。学校のテーブルは、公開の県の行だけをだれでも読めて、API からは書き込めない。

`school_rules` の `doc_url`・`evidence`・`off_campus_kinds` は、元の CSV と同じ「;」区切りの文字のまま。

**取り方**：学校が増えても最初の読み込みが重くならないように、一覧（全校分が要る値だけ。校則18項目の値を含む。起動時に1回）と詳細（根拠の場所・文書のリンクなど。学校の画面・並べるの行・チャットで要るときに、その学校だけ）に分ける。

**県を公開・非公開にするとき**：都道府県マスター `prefectures` の `is_public` で決める。いまは7県が 1。県を 1 にしてよいのは、教育委員会から「差し支えない」と回答があった県だけ（[公開の可否](../analysis/dataset/national-kousoku-data/prefecture_permission.csv) の「公開OK」と、千葉県）。校則が DB にある県は、新しいマイグレーションを作り、次のように書く。画面のコードは変えない。

```sql
update public.prefectures set is_public = 1 where prefecture_code = '09'; -- 非公開にするときは 0
```

- **学校にも公開フラグがある**（`schools.is_public`）。1 にするのは、画面に出す校則（全日制）が DB にある学校だけ。校則の無い学校、定時制・通信制の校則だけの学校、私立・国立は 0。画面に出るのは、学校と県のフラグがどちらも 1 の学校だけで、県を 1 にしても、その県の校則の無い学校は出ない。学校だけを隠すときは、新しいマイグレーションで `schools.is_public` を 0 にする
- 画面は、学校の一覧を取るクエリの条件（`is_public=eq.1` と `prefectures.is_public=eq.1`。`src/api/schoolsController.ts`）で、はじめから除外する
- 0 の県は、画面に出ないだけでなく、**公開キーで API を直接呼んでも行が返らない**。学校の7つのテーブルの行レベルセキュリティ（RLS）が、県 → 学校 → 課程 → 校則とたどって、公開の県の、公開の学校の行だけを読ませる
- 新しく足した県・学校は 0 から始まる。1 にするまで出ない
- 学校につながるテーブルを足すときは、同じように親のテーブルをたどるポリシーを付ける（`using (true)` にしない）
- **防げないもの**：このリポジトリは public なので、元の CSV とマイグレーションの SQL にある値は、GitHub で読める。管理者のキー（`service_role`）は RLS を通らない

**校則のある学校を足すとき**：台帳に学校があれば、`school_courses`（全日制。`is_main` を `true`、`school_no` は必須）と `school_rules` に行を足し、`schools.is_public` を 1 にすれば、画面のコードを変えずに出る（`build_national_rules_migration.py` が作る SQL は、フラグも書く）。

**学校の基本情報を足すとき（1県ずつ）**：CSV を `CHIBA-HS-EDU` と同じ形で作り、`scripts/build_prefecture_migration.py` の `PREFECTURES` に1行足して、新しいマイグレーションを作る。分析の地図・学校数・文言は、画面のコードを変えずに変わる。

```
aws amplifygen3 local migration create --description "insert <県> hs edu"
python -I -X utf8 scripts/build_prefecture_migration.py <都道府県コード> migrations/<できたファイル>.sql
```

**校則を載せる県を足すとき・作業表を直したとき**：回答が来たら、[作り直し方](../analysis/dataset/national-kousoku-data/README.md) の順に公開の可否の CSV を作り直し、`src/lib/permission.js` の `GRANTED` も直してから、マイグレーションを作る。CSV と `GRANTED` が食い違うと止まる。公開フラグも、この SQL が 1 にする。

```
aws amplifygen3 local migration create --description "update national kousoku"
python -I -X utf8 scripts/build_national_rules_migration.py migrations/<できたファイル>.sql
```

- **いまの `20261226075831_*.sql` は、データの凍結（12/26 18:00）より前の作業表から作った。** そのあとに作業表が変わっていたら、上の手順で新しい SQL を足す。同じ学校は新しい値に置きかわるが、作業表から消した学校は残る
- **公開OKでない39県の校則1,615校（1,629件）も、公開フラグ 0 のまま DB に入れてある**（`20261226084500`〜`084502` の3つ。1つにすると大きすぎて適用を断られるので、スクリプトが自動で分ける。同じスクリプトに `--hidden` を付けて作った）。画面にも API にも出ない。徳島県は「利用できない」と回答があったので入れていない
- 公開フラグを 1 にすると、その県の行がまとめて外から読めるようになる。教育委員会の回答と、「学校に確認」の学校が残っていないかを確かめてから変える。OKの回答が来た県は、上の手順（`--hidden` なし）で新しい SQL を作る
- 定義に無い値や、無い番号の文書を指す根拠があると、一覧を出して止まる。作業表を直してから作り直す
- 定時制・通信制の文書から値を付けた10校（`NOT_FULL_TIME`）と、文書を読めなかった学校は入れない
- 空欄は推測で埋めず `null` にする。`worker`・`reviewer`・`note` は入れない（`reviewer` の有無だけを `is_draft` にする）
- 全国の台帳を作り直したときは、`build_ledger_migration.py` で同じように新しい SQL を作る

| 関数（`src/api/schoolsController.ts`） | 返すもの |
|---|---|
| `listSchools({ prefectureCode })` | 公開の県の、校則のある高校（454校）。校則の値 `rules` を持ち、学校の基本情報がある学校は `edu` も持つ。`prefectureCode`（`"12"` など）を渡すと、その県だけ。起動時に1回だけ呼び、`src/lib/schoolData.ts` が画面の形にする |
| `getSchoolDetail(schoolId)` | 1校の `school_rules` の1行（画面に出す課程）。無ければ `null`。`src/lib/schoolDetail.ts` が画面の形にする |
| `listSchoolLinks(schoolIds)` | 文書と掲載先の URL。CSV をダウンロードするときに、その学校の分だけ |

#### 決まりへの反応（`rule_reactions`・`rule_reaction_counts`）

「このままでいい」「見直したい」を、1つのブラウザ × 1つの決まりに1行で持つ。学校・名前・日時は記録しない。ブラウザは、ブラウザが作るランダムな番号で見分ける。番号は DB に残さず、決まりごとに違うハッシュにするので、DB の中で同じブラウザの反応どうしは結び付けられない。画面は `src/api/reactionsController.ts` から下の関数を呼び、件数は DB が数える。localStorage（`kosoku-my-reactions`）に残すのは、自分がどれを押したかと、その番号だけ。件数を取れないときは、反応の部分だけをエラーにする。ボタンと割合を出すのは、分布の画面だけ。

| 関数（`POST <バックエンドの URL>/rest/rpc/<名前>`） | 送るもの | 返すもの |
|---|---|---|
| `get_rule_reactions` | `p_item_id`（省くと全部） | 決まりごとの件数`keep_count`・`revisit_count`・`total` と、割合 `keep_pct`・`revisit_pct`（整数。0件なら `null`） |
| `set_rule_reaction` | `p_voter`（ブラウザの番号。UUID）、`p_value_id`、`p_reaction`（`keep`・`revisit`・`null`＝取り消し） | その決まりの、最新の件数と割合 |

- 反応を変えられるのは `set_rule_reaction` だけ。テーブルへの直接の書き込みはできない
- 同じ内容を何度送っても1件。応答が届かずに押し直しても、二重に数えない。ほかのブラウザの反応は、番号を知らないと変えられない
- 見本の数は `*_clear_sample_reaction_counts.sql` で 0 にした。件数は、押された反応だけ
- 番号を作り直して大量に送る水増しは防げない。防ぐには、接続元ごとの回数制限が要る（独自の Web ACL。Amplify の有料プランが必要）

CSV を作り直したときは、適用済みの SQL は直さず、`aws amplifygen3 local migration create --description "..."` で新しいファイルを足して差分を書く。`scripts/build_school_migration.py`・`build_fulltime_migration.py`・`build_kousoku_migration.py`（千葉の表の SQL）は、正規化する前のテーブル向けなので、そのままでは使えない。

## src/ の中

| 場所 | 中身 |
|---|---|
| `api/` | バックエンドの呼び出し（接続 `client.ts`、学校のデータの取得 `schoolsController.ts`、反応の件数 `reactionsController.ts`） |
| `lib/` | 画面を描かない計算。DB につなぐところは TypeScript（DB の値から学校の一覧を作る `schoolData.ts`、1校の詳細 `schoolDetail.ts`・`useSchoolDetails.ts`、校則の値の表記 `ruleValues.ts`）、画面用の計算は JS（項目と学校 `model.js`、学校の基本情報 `edu.js`、分析と地図 `analysis.js`、反応 `reactions.js`、アドレスとパンくず `route.js`、チャットの答え `chat.js`、CSV `csv.js`、リンクの可否 `permission.js`）。トップに出すお知らせは `news.js`（新しいものを上に足す） |
| `types.ts` | DB につなぐところで使う型 |
| `main.jsx` | 入口。DB から学校を取ってから、画面のコードを読み込む。待つ間は `components/Loading.jsx`、取れないときはエラーの画面を出す |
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
| DB・API | Amplify Gen 3 のバックエンド（PostgreSQL、Data API）。SDK は `@aws-amplifygen3/backend-client-js` |
| ホスティング | AWS Amplify Gen 3（東京リージョン、Amplify のアプリ名 `cocatrix`。チーム名から） |

画面は静的サイトとして公開する。学校・校則・反応は DB から（公開の県だけ）、地図の形は `src/data/` から読む。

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

`app/` で実行する。手元のソースをアップロードし、Amplify 側で `npm ci` → `npm run build` をして `dist/` を公開する。`migrations/` の、まだ適用していない SQL も、その環境の DB に適用される。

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
- 手元の `dist/` には、前のビルドのファイルが残ることがある（パスに日本語があると、Vite が消せない PC がある）。`--prebuilt dist` で出すときは、先に `dist/` を消してビルドし直す。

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
