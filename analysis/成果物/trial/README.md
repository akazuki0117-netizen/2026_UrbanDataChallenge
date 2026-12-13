# trial/ — 3人の試行（12/7〜12/8）

> **12/6：この試行はやめ、本番の二重確認に置き換えた**（2人が同じセルを互いに見ずに判定して一致率を出す。[`../work/check_plan.md`](../work/check_plan.md)、[定義書](../校則データ項目定義書.md) 6章）。手順は記録のために残す。

分担して136行を埋める前に、**3人が同じ3校を互いに見ずに判定して、値がそろうか**を確かめる。そろわない項目は定義書の書き方が悪いので、直してから本番に入る（そうしないと、同じ揺れが136行に広がる）。

## 学校

| 学校番号 | 学校 | 選んだ理由 |
|---|---|---|
| 001 | 千葉 | ページと複数の PDF に分かれている（どれを本体にするか・`doc_url` の書き方の判断が要る） |
| 025 | 実籾 | 文字の入った PDF が1本の、ふつうの形 |
| 097 | 東金商業 | 県の一覧からたどった先に校則が見当たらず、手で文書を探した学校（`link_direct`・`coverage_status` の判断が要る） |

3校とも tmzwx4a-hub の人の判定シート（`tmzwx4a-hub/chiba-kousoku/processed/pilot/human_sheet.csv`）と同じ学校なので、あとで比べられる。

## 手順

1. [`trial_template.csv`](trial_template.csv) を `trial_<GitHubユーザー名>.csv` という名前で写す（例：`trial_akazuki0117-netizen.csv`）
2. 県の一覧（`list_url`）から文書をたどり、[定義書](../校則データ項目定義書.md)だけを見て埋める。**ほかの2人の表と AI 下書きは見ない**
   - 埋める列：`coverage_status` `link_direct` `doc_revised`、22項目、`off_campus_kinds`、`evidence`（列名=ページ）、`note`（迷ったこと）
   - 本文は書かない
3. 3人がそろったら、リポジトリの直下で：

   ```
   python -I -X utf8 analysis/src/process/chiba_kousoku_agreement.py
   ```

   `result.md` に、項目ごとの一致と、そろわなかったセルが出る
4. そろわなかったセルは、**多数決ではなく、原文と定義書で**正しい値を決める。定義書の値の説明か「5. 判定の例」を直す

## 合格の目安

| 目安 | |
|---|---|
| 全セルの一致 | 80% 以上 |
| 項目ごと | どの項目も、3校中2校以上で3人の値が一致 |
| 大事な項目 | `coverage_status` `black_dye` `part_time_job` `motorbike` `off_campus` `political_activity` `gender_split` は、1つでもそろわなければ定義を見直す |

3校だけの試行なので、**データ全体の一致率として公表しない。**
