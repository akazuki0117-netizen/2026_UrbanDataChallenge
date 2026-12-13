# analysis/dataset/ — チームで共有するデータ

アプリと分析で使うオープンデータを、チームで1か所にまとめる場所。各メンバーのフォルダ（`analysis/<GitHubユーザー名>/`）は個人の作業用で、**みんなで使うデータはここに置く。**

## 構成

| フォルダ | 中身 |
|---|---|
| `raw/` | 取ってきたままのデータ。上書き・改変しない |
| `processed/` | `raw/` を整えたデータ。アプリに渡す JSON もここで作る |

`raw/` と `processed/` の中は、データの出どころごとにフォルダを分ける（例：`raw/e-stat/`、`raw/kokkai/`、`raw/e-gov-laws/`）。

## データ一覧

データを足したら、この表に1行足す。

| フォルダ | データ | 提供元 | 取得日 | 利用規約（ライセンス） | 作ったスクリプト |
|---|---|---|---|---|---|
| `processed/chiba/kousoku_items.csv` | 千葉県立高校136行（学校×課程）の校則の24項目（あり／なし／書いていない など）と根拠の場所、文書を読めた範囲、文科省の学校コード（45列）。**作業表**（正本。公開用は `chiba-kousoku-data/`）。項目は [`analysis/成果物/校則データ項目定義書.md`](../成果物/校則データ項目定義書.md) | [千葉県教育委員会 校則一覧](https://www.pref.chiba.lg.jp/kyouiku/jisei/seitoshidou/kousoku/ichiran.html) と各校の掲載先、[文部科学省 学校コード](https://www.mext.go.jp/b_menu/toukei/mext_01087.html)（令和7年5月1日時点・確定版） | 2026-12-02（一覧）、2026-12-06（学校コード） | 校則の本文は無断転載禁止。値と根拠の場所（条・ページ）だけを書き、本文は書かない。学校コードは文部科学省ウェブサイト利用規約（CC BY 4.0 と互換、出典を書く） | [`src/fetch/chiba_kousoku_template.py`](../src/fetch/chiba_kousoku_template.py)（空の作業表を作る） |
| `chiba-kousoku-data/` | **千葉県立高校 校則データ v1.0**（公開用）。136行（学校×課程）× 24項目の値と根拠の場所（39列）、アプリ向けの JSON、列・値の定義。作業用の列（人の名前・メモ）は落としてある。AI の下書きを公開文書と照らし合わせたもので、人の全数確認はしていない。[README](chiba-kousoku-data/README.md) | 同上（校則一覧・学校コード） | 2026-12-13 | 同上 | [`src/process/chiba_kousoku_release.py`](../src/process/chiba_kousoku_release.py) |
| `processed/chiba/dropout_trend.csv` | 千葉県（公立）の年度別の中退率・全日制1年生の中退率・中退の理由の割合（2018・2021〜2024年度）と、全国の中退率 | [千葉県 問題行動・不登校等調査](https://www.pref.chiba.lg.jp/kyouiku/jisei/seitoshidou/mondaiokudoutyousa/)、[長野県の資料（全国値）](https://www.pref.nagano.lg.jp/kyoiku/kyoiku/shido/documents/4r6chutai.pdf) | 2026-11-29 | 県のサイトは無断の複製・転用を禁止。数値（事実）だけを表にし、出典を書く | [`src/fetch/chiba_dropout_trend.py`](../src/fetch/chiba_dropout_trend.py) |
| `processed/chiba/r7_cohort_retention.csv` | 千葉県 県立高校（4地区・44校）の学年別生徒数（令和7年度）と、令和6・7年度入試からの推定入学者数、1年 → 2年で残る割合 | [千葉県教育委員会 地域協議会の基礎資料](https://www.pref.chiba.lg.jp/kyouiku/seisaku/miryoku/koukou/3rd-plan-chiiki-kyougikai/index.html) | 2026-11-28 | 県のサイトは無断の複製・転用を禁止。数値（事実）と推計値だけを表にし、出典を書く | [`src/fetch/chiba_cohort_retention.py`](../src/fetch/chiba_cohort_retention.py) |
| `processed/chiba/r8_shigan_ratio.csv` | 千葉県 県立高校の学科別の募集人員・志願者確定数・倍率（令和8年度 一般入学者選抜） | [千葉県教育委員会](https://www.pref.chiba.lg.jp/kyouiku/shidou/nyuushi/koukou/r8/r8kakuteiitiran.html) | 2026-11-28 | 県のサイトは無断の複製・転用を禁止。数値（事実）だけを表にし、出典を書く | [`src/fetch/chiba_shigan_ratio.py`](../src/fetch/chiba_shigan_ratio.py) |

## ルール

- **出典と利用規約を必ず書く**（上の表）。規約が分からないデータは置かない
- `raw/` は上書きしない。整えたものは `processed/` に新しく置く
- 加工は手作業ではなく [`../src/`](../src/README.md) のスクリプトで行い、同じ結果をもう一度作れるようにする
- **public リポジトリ**なので、個人情報・API キーを含むデータは置かない（[公開のルール](../../docs/公開のルール.md)）
- 1ファイル 50MB を超えるデータは置かない。取得用のスクリプトだけを置き、データは各自の手元で作る
