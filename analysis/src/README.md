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
| [`process/chiba_kousoku_keyword_check.py`](process/chiba_kousoku_keyword_check.py) | 各校の校則の PDF で、地毛証明・黒染め・あいまいな言葉が出るページを調べる（ファクトチェック。本文は保存先＝リポジトリの外にだけ置く） | tmzwx4a-hub の `attachments.csv`・`manual_sources.csv` | ページ番号の CSV（人が確かめて `成果物/data/hair_keyword_check.csv` に） | akazuki0117-netizen |
| [`fetch/chiba_kousoku_template.py`](fetch/chiba_kousoku_template.py) | 県の校則一覧から学校ごとの掲載先 URL を取り、校則データの空の作業表を作る（項目は analysis/成果物/校則データ項目定義書.md） | 県の校則一覧のページ、`dataset/chiba-high-schools-data/02_rules_keys.csv` | `dataset/processed/chiba/kousoku_items.csv` | akazuki0117-netizen |
| [`fetch/chiba_dropout_trend.py`](fetch/chiba_dropout_trend.py) | 分析 B：校則の公開の前後で、千葉の中退率を全国と比べる | 県の調査の PDF（年度別）、長野県の資料 | `dataset/processed/chiba/dropout_trend.csv` | akazuki0117-netizen |
| [`fetch/chiba_cohort_retention.py`](fetch/chiba_cohort_retention.py) | 県の地域協議会の資料から、学校別の学年別生徒数と入試の数字を取り、1年 → 2年で残る割合を推計する | 県の PDF（4地区） | `dataset/processed/chiba/r7_cohort_retention.csv` | akazuki0117-netizen |
| [`fetch/chiba_shigan_ratio.py`](fetch/chiba_shigan_ratio.py) | 千葉県の県立高校の学科別の志願倍率の PDF を表にする | 県の PDF（URL） | `dataset/processed/chiba/r8_shigan_ratio.csv` | akazuki0117-netizen |

## ルール

- 1つのスクリプトは1つのことだけをする（取る・整える を分ける）
- 入力と出力のパスはスクリプトの先頭に書き、`dataset/` の外に書き出さない
- **API キーはコードに書かない。** リポジトリの直下の `.env` に書いて読み込む（`.env` は git に載らない。キーの名前だけ `.env.example` に書く）
- 実行方法はスクリプトの先頭のコメントに書く（例：`python analysis/src/fetch/estat_population.py`）
- 使うライブラリを足したら、このフォルダの `requirements.txt` に書く
