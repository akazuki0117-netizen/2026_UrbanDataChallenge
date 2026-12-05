# 校則データ（千葉県立高校）

千葉県立高校の校則を、**全校同じ項目・同じ値**に整えたデータ。値と根拠の場所（ページ・条）だけで、**校則の本文は含まない**。

## いまの版

| 版 | 中身 | 状態 |
|---|---|---|
| v0.1 | AI 下書き（`kousoku_items_draft.csv`、旧18項目の形、128行に値） | あり（暫定） |
| v0.9 | 人の確認中（作業表 `analysis/dataset/processed/chiba/kousoku_items.csv`） | **作業中**。12/6 に AI の下書きを新しい24項目の形で入れた（135行。`worker` は空＝まだ人が見ていない） |
| v1.0 | 確定版（`kousoku_items.csv`・`kousoku.json`） | **12/10 に置く予定**。検証スクリプトが READY になったら |

確定した版の CSV は固定して置き、直すときは版を上げる（v1.1 …）。アプリ向けの加工で正本の CSV を直接変えない。

## データの形

| | |
|---|---|
| 対象 | 千葉県教育委員会の[校則一覧](https://www.pref.chiba.lg.jp/kyouiku/jisei/seitoshidou/kousoku/ichiran.html)に載っている県立高校 121校（県立中学は除く） |
| 1行の単位 | **1校 × 1課程**、136行（全日制 119・定時制 16・通信制 1） |
| 主キー | `school_no`（校則一覧番号。**文字列**で読む：`001`・`定01`・`通017`）＋ `course`（課程） |
| 学校コード | `school_code`：文部科学省の学校コード（13桁）。**学校単位**なので、定時制・通信制は全日制と同じコード（121種類／136行）。ほかのデータとつなぐときに使う |
| 項目 | 24項目。列・値の一覧は [`kousoku_items_schema.csv`](kousoku_items_schema.csv)、意味と判定の決まりは [定義書](../校則データ項目定義書.md) |
| 文字コード | UTF-8（BOM付き） |

## 値の読み方（いちばん大事）

| 値 | 意味 |
|---|---|
| `書いていない` | 文書を**全部読んだうえで**、その項目の記述が無い。**「自由」という意味ではない** |
| `なし` / `自由` | 制限が無いことが**書いてある** |
| 空欄（JSON では `null`） | **確かめられない**。文書が見つからない、または一部しか読めず読めた範囲に無い |
| `あいまい` | 「高校生らしい」「華美でない」など、抽象的な言葉だけで何がだめか決まらない |

`coverage_status`（`全部` / `一部` / `見つからない`）で、文書をどこまで読めたかが分かる。**アプリでは空欄（null）を「制限なし」と見せない。**

## 作り方

1. 県の一覧から学校と掲載先を取り、空の作業表を作る（`analysis/src/fetch/chiba_kousoku_template.py`）。学校コードは文科省の一覧から入れる
2. AI の下書き（tmzwx4a-hub の判定を `analysis/src/process/chiba_kousoku_prefill.py` で24項目の形にしたもの）を、人が元の文書と見比べて直す（`method=AI下書き＋確認`、見比べた人が `worker`）。担当ごとのファイルで作業し、`chiba_kousoku_work.py merge` でまとめる
3. 別の人が元の文書と見比べて確かめる（`reviewer`・`reviewed_on`・`review_result`）
4. 検証スクリプトで決まりどおりか確かめる（`analysis/src/process/chiba_kousoku_validate.py`）。READY で確定
5. CSV から JSON を作る（`analysis/src/process/chiba_kousoku_to_json.py --version v1.0`）

## ファイル

| ファイル | 中身 |
|---|---|
| `kousoku_items.csv` | 確定版（v1.0 から） |
| `kousoku.json` | 確定版の JSON（アプリ用）。空欄は `null`、値ごとの区分を `rule_kinds` に（空欄は「確かめられない」）、外の基準は確認済みのものだけ（`applies_to_values` でどの値のときに並べるか）、人の名前と自由記述は入れない |
| [`kousoku_items_schema.csv`](kousoku_items_schema.csv) | 列・値・値の区分（制限・条件つき・あいまい・制限なし・記述なし など）・項目に数えるか・根拠が要るか（定義書の機械で読める版。検証スクリプトが定義書と食い違っていないかを見る） |
| [`kousoku_schools.csv`](kousoku_schools.csv) | 学校の一覧（主キー・学校コード・学校名・掲載先）。作業中に変えない |
| [`criteria_mapping.csv`](criteria_mapping.csv) | 項目と外の基準（生徒指導提要・県教委の通知など）の対応。`verification_status=確認済み` だけをアプリで使う |
| [`kousoku_items_draft.csv`](kousoku_items_draft.csv) | v0.1 AI 下書き（暫定） |
| [`hair_keyword_check.csv`](hair_keyword_check.csv) | 地毛証明・黒染め・あいまいな言葉が出るページ（ファクトチェック用、人が確かめた） |

## ほかのデータとつなぐとき

- 学校の基本データ（[`analysis/dataset/chiba-high-schools-data/`](../../dataset/chiba-high-schools-data/README.md)、21表）は `学校名`＋`課程` でつなぐ。学校コードが要るときは、この表の `school_name` → `school_code` を使う
- 表ごとに単位が違う（学校・学科・卒業年）。**1つの大きな表にまとめず**、要る表だけを、その単位のままつなぐ
- 収録されていない学校を **0 にしない**（欠けている、と扱う）

## 限界

- 見ているのは、県の一覧からたどれる**公開された文書だけ**。生徒手帳・内規など公開されていない決まりや、実際の指導は分からない（例：県の答弁では地毛証明を校則に書いた学校が 14校、公開された文書では 0校）
- 文書は改訂される。値は `checked_on` の日の文書のもの
- 「ブラック校則かどうか」はこのデータでは判定しない。外の基準と並べて見せる（`criteria_mapping.csv`）

## 出典と利用条件

[`../出典と利用規約.md`](../出典と利用規約.md)
