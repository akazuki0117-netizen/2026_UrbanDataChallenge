# app/ — 本実装

KOSOKU（仮の名前。前は Politica）のアプリ本体を置く。[idea/kosoku/mock6](../idea/kosoku/mock6/index.html) を React（Vite）で作り直し、そのあと機能を足している。mock6 と違うのは、並べる学校がアドレスに残ること（`#/compare/nD112210000011,nD112210000020`。学校の ID は、どの県も `n`＋学校コード）、市区町村で絞れること（`#/find/city=12204`）、「書いていない」にも反応できること、都道府県ごとに数えること、学校・校則・反応を DB から取ること、チャットが県名・市区町村名と複数の条件・学校を読むこと。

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
| `scripts/` | mock6 のデータを、型を付けて `src/data/` へ写すスクリプト、2校の追加データとマイグレーションの SQL を作るスクリプト |

## つくり

- 画面は静的サイト。**千葉県立・北海道立高校の学校名と「学校のデータ」（所在地・学区・生徒数・入試・進路など）と、千葉県立高校の校則**を、Amplify Gen 3 のバックエンド（PostgreSQL ＋ Data API）から取る。**読めるのは公開フラグが 1 の県だけで、いまは千葉県だけ**（[docs/システム構成.md](../docs/システム構成.md)）。取れないとき（10秒で打ち切り）は、エラーの画面を出す。`src/data/` の値では代用しない。起動・ビルド・デプロイは下の「ローカルで動かす」「デプロイ」のとおり
- 画面の移動は `#/…` のアドレス（mock6 と同じ）。選んだ条件も、並べた学校も、アドレスのまま人に送れる。探す・分布で選んだ都道府県は `pref=12`、一覧のページは `p=2` のように入る（`#/find/pref=12/p=2`）。`pref=` が無ければ全国
- **数える範囲は都道府県ごと**。探す・分布は選んだ範囲（最初は全国）、並べる・学校の「県内」はその学校の県、チャットは質問に県名があればその県。範囲は `src/lib/model.ts` の `schoolsIn(pref)`・`schoolsFor(item, pref)` で決める
- `vite.config.ts` の `base: './'` で、どの階層に置いても動く
- 並べる学校と、自分がどの反応を押したかは localStorage、チャットの履歴と学校の画面への入り口は sessionStorage にだけ残す

## データ

`src/data/` は mock6 の `geo.js`・`cities.js`・`national.js` を、型を付けた ES モジュール（`.ts`）にして写したもの。手で直さない。mock6 の `build_national.py` でデータを作り直したら、`npm run import-mock` で写し直す（Node.js 22.6 以上）。行の形が変わったら `src/types.ts` も直す。

**`national.ts`（全国の台帳 4,903校）は、いまは画面に使わない。** 学校は DB から取れたものだけを出すので、import しない（import すると、非公開の県の学校名が、配る JS に入る）。北海道の学校のデータは DB から取るので、`national.js` から写さない。千葉県立高校の一覧と校則も DB から取るので、mock6 の `schools.js` も写さない。

### DB（学校マスター `schools` と、つなぐテーブル）

学校マスター `schools` の `id` を軸に、一覧と詳細をつなぐ。**県は `prefecture_code` をキーに見分け**、どの県も同じテーブルに入れる（県ごとのテーブルやファイルは作らない）。

```mermaid
erDiagram
  prefectures ||--o{ cities : prefecture_code
  prefectures ||--o{ schools : prefecture_code
  cities ||--o{ schools : city_code
  schools ||--|| school_stats : school_id
  schools ||--|{ school_courses : school_id
  school_courses ||--o| school_course_stats : course_id
  school_courses ||--o| school_rules : course_id
```

| テーブル | 1行 | 主キー | 中身 |
|---|---|---|---|
| `prefectures` | 1都道府県（47行） | `prefecture_code` | 名前、公開フラグ `is_public`（1＝公開、0＝非公開。下の「県を公開・非公開にするとき」）と、県ごとに違うこと（`stats_scope` 生徒数・入試が全日制だけの値か学校全体の値か、`stats_source` 出典の文言。学校のデータを集めていない県は、どちらも `null`） |
| `cities` | 1市区町村（176行） | `city_code` | 名前・都道府県コード |
| `schools` | 1校（326行。千葉121・北海道205） | `id`（自動採番） | 学校マスター。都道府県コード・学校コード（重複不可）・学校名・所在地・学区。略称は千葉県だけ |
| `school_stats` | 1校（326行） | `school_id` | 学校全体の値（教員・進路・部活動など。生徒数・入試は定時制も含む） |
| `school_courses` | 1校×1課程（373行） | `id` | 課程（分からなければ `null`）と、千葉県の校則一覧の番号 `school_no`（ほかの県は `null`。画面では使わない）。`is_main` は学校を代表する課程（校則があれば、画面にはこの課程の校則を出す）、`is_offered` は県の学校データにある課程（佐倉南の全日制だけ `false`） |
| `school_course_stats` | 1課程（118行） | `course_id` | 全日制だけの生徒数・入試。`stats_scope` が「全日制」の県（千葉）は、画面にこちらを出す |
| `school_rules` | 1課程（136行。千葉だけ） | `course_id` | 校則の値・根拠の場所・文書の情報。一覧ページの URL と確認日は、作業表で空欄なら `null` |
| `rule_reaction_counts` | 1つの決まり＝項目 × 値（66行。18項目の「書いていない」を含む。「確かめられない」は入れない） | `value_id` | 反応できる決まりの一覧と、見本の数（「書いていない」は 0 件から） |
| `rule_reactions` | 1つのブラウザ × 1つの決まり | `value_id`・`voter_hash` | 押された反応。API からは読めない |

元の CSV は [`CHIBA-HS-EDU-2026.csv`](../analysis/dataset/chiba-hs-edu/README.md)、[`chiba-high-schools-data`](../analysis/dataset/chiba-high-schools-data/README.md) の 06・12、[`kousoku_items.csv`](../analysis/dataset/chiba-kousoku-data/README.md)。はじめは CSV と同じ形の3つのテーブルに入れ、`*_normalize_schools.sql` で今の形に移した（全セルの一致を確かめてから、元のテーブルを消す）。空欄は `null`。学校のテーブルは、公開の県の行だけをだれでも読めて、API からは書き込めない。

`school_rules` の `doc_url`・`evidence`・`off_campus_kinds` は、元の CSV と同じ「;」区切りの文字のまま。

**取り方**：学校が増えても最初の読み込みが重くならないように、一覧（全校分が要る値だけ。校則18項目の値を含む。起動時に1回）と詳細（根拠の場所・文書のリンクなど。学校の画面・並べるの行・チャットで要るときに、その学校だけ）に分ける。

**県を公開・非公開にするとき**：都道府県マスター `prefectures` の `is_public` で決める。はじめは千葉県だけ 1。新しいマイグレーションを作り、次のように書く。画面のコードは変えない。

```sql
update public.prefectures set is_public = 1 where prefecture_code = '01'; -- 非公開に戻すときは 0
```

- 0 の県は、画面に出ないだけでなく、**公開キーで API を直接呼んでも行が返らない**。学校の7つのテーブルの行レベルセキュリティ（RLS）が、県 → 学校 → 課程 → 校則とたどって、公開の県の行だけを読ませる
- 新しく足した県は 0 から始まる。1 にするまで出ない
- 学校につながるテーブルを足すときは、同じように親のテーブルをたどるポリシーを付ける（`using (true)` にしない）
- **防げないもの**：このリポジトリは public なので、元の CSV とマイグレーションの SQL にある値は、GitHub で読める。管理者のキー（`service_role`）は RLS を通らない

**学校を足すとき**：`cities`・`schools`・`school_stats`・`school_courses`（`is_main` を1つ `true`）・`school_rules` に行を足せば、画面のコードを変えずに出る。`school_rules` がまだ無い学校は、分析と学校の画面にだけ「学校のデータ」を出す（全日制のある学校だけ）。

**県を足すとき（学校のデータ）**：CSV を `CHIBA-HS-EDU` と同じ形で作り、`scripts/build_prefecture_migration.py` の `PREFECTURES` に1行足して、新しいマイグレーションを作る。分析の地図・学校数・文言は、画面のコードを変えずに変わる。

```
aws amplifygen3 local migration create --description "insert <県> hs edu"
python -I -X utf8 scripts/build_prefecture_migration.py <都道府県コード> migrations/<できたファイル>.sql
```

**全国の校則を足すとき**：作業表（`analysis/dataset/processed/kousoku_national/worksheet_*.csv`）の `coverage_status` が入っている行から SQL を作る。**データの凍結（12/26 18:00）のあとに1回だけ**マイグレーションにする。適用した SQL は直せないので、それより前に作ったものは `migrations/` に置かない。

```
aws amplifygen3 local migration create --description "insert national kousoku"
python -I -X utf8 scripts/build_national_rules_migration.py migrations/<できたファイル>.sql
```

- 定義に無い値や、無い番号の文書を指す根拠があると、一覧を出して止まる。作業表を直して作り直すか、`--skip-invalid` を付けて、その学校だけを除いて作る
- 載せない県は、スクリプトの `EXCLUDE_PREFECTURES` に都道府県コードを入れる
- 空欄は推測で埋めず `null` にする。`worker`・`reviewer`・`note` は入れない
- 残っていることは [残課題](design-drafts/分析画面のDB接続_残課題.md) の 1

| 関数（`src/api/schoolsController.ts`） | 返すもの |
|---|---|
| `listSchools({ prefectureCode })` | 全校の `{ id, code, fullName, short, pref, rules, edu }`。`prefectureCode`（`"01"` など）を渡すと、その県だけ。`id` は学校マスターの id。`pref` は県、`rules` は校則の値（無ければ `null`）。`edu` は `src/lib/edu.ts` の項目 id ごとの値。画面はこれを使う |
| `listSchoolNames()` | 全校の `{ id, code, fullName, short }`（学校コード順） |
| `getSchoolName(code)` | 1校の `{ id, code, fullName, short }`。無ければ `null` |
| `getSchoolDetail(schoolId)` | 1校の `school_rules` の1行（画面に出す課程）。無ければ `null`。`src/lib/schoolDetail.ts` が画面の形にする |

#### 決まりへの反応（`rule_reactions`・`rule_reaction_counts`）

「このままでいい」「見直したい」を、1つのブラウザ × 1つの決まりに1行で持つ。学校・名前・日時は記録しない。ブラウザは、ブラウザが作るランダムな番号で見分ける。番号は DB に残さず、決まりごとに違うハッシュにするので、DB の中で同じブラウザの反応どうしは結び付けられない。画面は `src/api/reactionsController.ts` から下の関数を呼び、件数は DB が数える。localStorage（`kosoku-my-reactions`）に残すのは、自分がどれを押したかと、その番号だけ。件数を取れないときは、反応の部分だけをエラーにし、見本の数では補わない。

| 関数（`POST <バックエンドの URL>/rest/rpc/<名前>`） | 送るもの | 返すもの |
|---|---|---|
| `get_rule_reactions` | `p_item_id`（省くと全部） | 決まりごとの件数（見本の数 ＋ 押された反応）`keep_count`・`revisit_count`・`total` と、割合 `keep_pct`・`revisit_pct`（整数。0件なら `null`） |
| `set_rule_reaction` | `p_voter`（ブラウザの番号。UUID）、`p_value_id`、`p_reaction`（`keep`・`revisit`・`null`＝取り消し） | その決まりの、最新の件数と割合 |

- 反応を変えられるのは `set_rule_reaction` だけ。テーブルへの直接の書き込みはできない
- 同じ内容を何度送っても1件。応答が届かずに押し直しても、二重に数えない。ほかのブラウザの反応は、番号を知らないと変えられない
- **件数には見本の数を足している**（`rule_reaction_counts` の2列。どの環境にも同じ値が入る）。本当の反応を集める前に、この2列を 0 にする SQL を足す
- 番号を作り直して大量に送る水増しは防げない。防ぐには、接続元ごとの回数制限が要る（独自の Web ACL。Amplify の有料プランが必要）

CSV を作り直したときは、適用済みの SQL は直さず、`aws amplifygen3 local migration create --description "..."` で新しいファイルを足して差分を書く。`scripts/build_*_migration.py` は、正規化する前のテーブルに入れる SQL を作るものなので、そのままでは使えない。

## src/ の中

| 場所 | 中身 |
|---|---|
| `api/` | バックエンドの呼び出し（接続 `client.ts`、学校のデータの取得 `schoolsController.ts`、反応の件数 `reactionsController.ts`） |
| `lib/` | 画面を描かない計算（DB の値から学校の一覧を作る `schoolData.ts`、1校の詳細 `schoolDetail.ts`・`useSchoolDetails.ts`、校則の値の表記 `ruleValues.ts`、項目と学校 `model.ts`、学校のデータ `edu.ts`、分析と地図 `analysis.ts`、反応 `reactions.ts`、アドレスとパンくず `route.ts`、チャットの答え `chat.ts`） |
| `types.ts` | データの行・項目・学校・アドレス・反応の型 |
| `store.tsx` | 画面をまたぐ状態（アドレス、並べる学校、反応、読み上げの文） |
| `views/` | 画面ごと：トップ（探す）・項目・分布・学校・並べる・分析 |
| `components/` | ヘッダー（並べるの一覧）・フッター・チャット・反応のボタンなど。トップと分布の学校一覧は、`common.tsx` の `usePages` で20校ずつに分ける（mock6 にはない。ページはアドレスの `p=2` に残す） |
| `styles/` | mock6 の `style.css`・`chat.css` に、足した画面とスマホの表の指定を加えたもの |

## 技術構成

| 項目 | 使うもの |
|---|---|
| 画面 | React 19 ＋ TypeScript（`strict`。`npm run build` で `src/` のすべてを型チェックする） |
| ビルド・開発サーバー | Vite |
| リント | oxlint |
| DB・API | Amplify Gen 3 のバックエンド（PostgreSQL、Data API）。SDK は `@aws-amplifygen3/backend-client-js` |
| ホスティング | AWS Amplify Gen 3（東京リージョン、Amplify のアプリ名 `cocatrix`。チーム名から） |

画面は静的サイトとして公開する。学校・「学校のデータ」・校則は DB から（公開の県だけ）、地図の形は事前に作った `src/data/` から読む。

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
