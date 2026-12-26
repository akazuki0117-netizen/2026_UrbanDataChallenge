# 県立高校の基本情報：県の資料を読み取るスクリプト（県ごと）

[`analysis/dataset/national-hs-edu/`](../../dataset/national-hs-edu/README.md)（府県別の高校の基本情報）の元になる、`analysis/dataset/processed/<県>/` の CSV を作ったときのもの。
県ごとに資料の形（PDF の表・Excel）が違うので、**その資料に合わせた1回きりのスクリプト**である。チームで共有する形に整えていないので、ここ（個人のフォルダ）に置いている。

| ファイル | 中身 |
|---|---|
| `<県>_parse.py` | 手元に取った資料（`dl/`）から `school_list.csv`・`admissions.csv`・`extra.csv` を作る。読み取った合計が資料の合計と合うかも確かめる |
| `<県>_sources.md` | 使った資料の URL・時点・列の定義・合計の照合・サイトの利用条件・迷った点 |

## 使い方（作り直すとき）

1. `<県>_sources.md` にある資料の URL を、名乗りを偽らず・robots.txt を確かめ・間隔をあけて取り、作業用のフォルダの `dl/` に置く（**資料そのものはリポジトリに入れない**）
2. `<県>_parse.py` をそのフォルダに置いて実行する（`dl/` を読み、`out/` に CSV を書く。PyMuPDF や openpyxl が要るものがある）
3. `out/` の CSV を `analysis/dataset/processed/<県>/` に写し、`python -I -X utf8 analysis/src/process/pref_hs_edu.py` で表を作り直す

## 注意

- スクリプトと sources.md は、AI（Claude）が県ごとに作ったもの。人は元の資料と1校ずつ見比べていない
- 資料に校長名・電話番号などが載っていても、読み取っていない
- 沖縄県だけは、チームで共有する形のスクリプトが [`analysis/src/fetch/okinawa_pref_fetch.py`](../../src/fetch/okinawa_pref_fetch.py) にある
- 高知・香川は、akazuki0117-netizen が四国4県をまとめて作ったので（`analysis/src/process/shikoku_hs_edu.py`）、ここには置いていない
