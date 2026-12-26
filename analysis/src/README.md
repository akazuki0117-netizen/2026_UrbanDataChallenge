# analysis/src/ — データの取得・加工のスクリプト

[`../dataset/`](../dataset/README.md) のデータを作るスクリプトを置く場所。チームで共有するコードはここ、個人の試し書きは各メンバーのフォルダに置く。

## 構成

| フォルダ | 中身 |
|---|---|
| `fetch/` | API やサイトからデータを取ってきて `dataset/raw/` に保存する |
| `process/` | `dataset/raw/` を整えて `dataset/processed/` に保存する（アプリ用の JSON を含む） |
| `common/` | 複数のスクリプトで使う関数（パスの指定、API の呼び出しなど） |

## スクリプト一覧

スクリプトを足したら、この表に1行足す。

| スクリプト | やること | 入力 | 出力 | 担当 |
|---|---|---|---|---|
| [`common/kousoku_common.py`](common/kousoku_common.py) | 校則データのスクリプトで共通に使うもの：パス、列と値（schema から）、CSV の読み書き、改訂日から「通知の後か」を決める関数、担当の割り振り | — | — | akazuki0117-netizen |
| [`process/chiba_kousoku_prefill.py`](process/chiba_kousoku_prefill.py) | tmzwx4a-hub の AI の判定（項目表 v0.2）を定義書の24項目の値に置き換え、作業表のまだ誰も触っていない行に下書きとして入れる | tmzwx4a-hub の `rules_values.csv`・`schools_doc.csv`・`fetch_status.csv`・`27_team_format.py`、`成果物/data/hair_keyword_check.csv` | `dataset/processed/chiba/kousoku_items.csv` | akazuki0117-netizen |
| [`process/chiba_kousoku_work.py`](process/chiba_kousoku_work.py) | 作業表を担当ごとのファイルに分ける（split）・まとめる（merge）。まとめるとき、学校番号の 0 落ち・学校の列の書き換え・2人が同じ行、を止める | 作業表、`成果物/work/kousoku_items_<担当>.csv`、`成果物/data/kousoku_schools.csv` | 作業表 | akazuki0117-netizen |
| [`process/chiba_kousoku_to_json.py`](process/chiba_kousoku_to_json.py) | 確定した CSV（正本）からアプリ用の JSON を作る。先に検証して ERROR があれば作らない。空欄は null、確認済みの外の基準だけ、人の名前と自由記述は入れない | `成果物/data/kousoku_items.csv`、schema、criteria_mapping | `成果物/data/kousoku.json` | akazuki0117-netizen |
| [`process/chiba_kousoku_agreement.py`](process/chiba_kousoku_agreement.py) | 3人の試行の一致を項目ごとに数える | `成果物/trial/trial_<ユーザー名>.csv` | `成果物/trial/result.md` | akazuki0117-netizen |
| [`process/national_kousoku_data.py`](process/national_kousoku_data.py) | 全国の校則の値を1つの表にまとめ、教育委員会の回答から公開の可否を付ける（NG の県は値を空にする） | 問い合わせの記録、担当ごとの作業表、千葉の校則データ | `dataset/national-kousoku-data/` | akazuki0117-netizen |
| [`process/chiba_kousoku_validate.py`](process/chiba_kousoku_validate.py) | 校則データの作業表が定義書の決まりどおりかを確かめる（行数・キー・学校コード・値・日付・文書を読めた範囲・根拠・確かめた記録）。ERROR／WARN と READY／NOT READY を出す | `dataset/processed/chiba/kousoku_items.csv` | 画面に結果（ERROR があれば終了コード 1） | akazuki0117-netizen |
| [`process/chiba_kousoku_keyword_check.py`](process/chiba_kousoku_keyword_check.py) | 各校の校則の PDF で、地毛証明・黒染め・あいまいな言葉が出るページを調べる（ファクトチェック。本文は保存先＝リポジトリの外にだけ置く） | tmzwx4a-hub の `attachments.csv`・`manual_sources.csv` | ページ番号の CSV（人が確かめて `成果物/data/hair_keyword_check.csv` に） | akazuki0117-netizen |
| [`fetch/chiba_kousoku_template.py`](fetch/chiba_kousoku_template.py) | 県の校則一覧から学校ごとの掲載先 URL を取り、校則データの空の作業表を作る。列は `成果物/data/kousoku_items_schema.csv`、学校コードは文科省の一覧から | 県の校則一覧のページ、`dataset/chiba-high-schools-data/02_rules_keys.csv` | `dataset/processed/chiba/kousoku_items.csv` | akazuki0117-netizen |
| [`fetch/chiba_dropout_trend.py`](fetch/chiba_dropout_trend.py) | 分析 B：校則の公開の前後で、千葉の中退率を全国と比べる | 県の調査の PDF（年度別）、長野県の資料 | `dataset/processed/chiba/dropout_trend.csv` | akazuki0117-netizen |
| [`fetch/chiba_cohort_retention.py`](fetch/chiba_cohort_retention.py) | 県の地域協議会の資料から、学校別の学年別生徒数と入試の数字を取り、1年 → 2年で残る割合を推計する | 県の PDF（4地区） | `dataset/processed/chiba/r7_cohort_retention.csv` | akazuki0117-netizen |
| [`fetch/chiba_shigan_ratio.py`](fetch/chiba_shigan_ratio.py) | 千葉県の県立高校の学科別の志願倍率の PDF を表にする | 県の PDF（URL） | `dataset/processed/chiba/r8_shigan_ratio.csv` | akazuki0117-netizen |
| [`fetch/okinawa_pref_fetch.py`](fetch/okinawa_pref_fetch.py) | 沖縄県の学校一覧と入試の最終志願状況の PDF から、県立高校の学校ごとの数値を読み取る（PDF は保存しない。校長名・連絡先は読み取らない。合計が資料と合わなければ止まる） | 沖縄県の PDF（URL） | `dataset/processed/okinawa/`（school_list.csv・admissions.csv） | tmzwx4a-hub |
| [`process/pref_hs_edu.py`](process/pref_hs_edu.py) | 県ごとの読み取り結果から、`national-hs-edu/` の府県別の表（千葉版と同じ61項目）と、地方ごとの項目一覧・README を作る。台帳に無い学校名があれば止まる | 全国学校台帳、`dataset/processed/<県>/`（school_list・admissions・meta.json） | `dataset/national-hs-edu/` | tmzwx4a-hub |
| [`process/maci_as_hs_edu.py`](process/maci_as_hs_edu.py) | Maci-as担当11都県879校の教育データセット初期版を学校コードで結合して作る。既存出力は上書きしない。--schema-check で追記済みCSVの61列・空欄ルールを検証 | 全国高校台帳、worksheet_Maci-as.csv、千葉県版項目一覧、既存の市区町村名・コード対応表 | `dataset/national-hs-edu/<prefecture>-hs-edu/`（11都県） | Maci-as |

## ルール

- 1つのスクリプトは1つのことだけをする（取る・整える を分ける）
- 入力と出力のパスはスクリプトの先頭に書き、`dataset/` の外に書き出さない
- **API キーはコードに書かない。** リポジトリの直下の `.env` に書いて読み込む（`.env` は git に載らない。キーの名前だけ `.env.example` に書く）
- 実行方法はスクリプトの先頭のコメントに書く（例：`python analysis/src/fetch/estat_population.py`）
- 使うライブラリを足したら、このフォルダの `requirements.txt` に書く
