# analysis/dataset/ — チームで共有するデータ

アプリと分析で使うオープンデータを、チームで1か所にまとめる場所。各メンバーのフォルダ（`analysis/<GitHubユーザー名>/`）は個人の作業用で、**みんなで使うデータはここに置く。**

## 構成

| フォルダ | 中身 |
|---|---|
| `raw/` | 取ってきたままのデータ。上書き・改変しない |
| `processed/` | `raw/` を整えたデータ。アプリに渡す JSON もここで作る |
| [`national-hs-edu/`](national-hs-edu/README.md) | 47都道府県の高校教育データの共通格納先（都道府県別のCSV・項目一覧・出典・README） |

`raw/` と `processed/` の中は、データの出どころごとにフォルダを分ける（例：`raw/e-stat/`、`raw/kokkai/`、`raw/e-gov-laws/`）。

## データ一覧

データを足したら、この表に1行足す。

| フォルダ | データ | 提供元 | 取得日 | 利用規約（ライセンス） | 作ったスクリプト |
|---|---|---|---|---|---|
| `processed/chiba/kousoku_items.csv` | 千葉県立高校136行（学校×課程）の校則の24項目（あり／なし／書いていない など）と根拠の場所、文書を読めた範囲、文科省の学校コード（45列）。**作業表**（正本。公開用は `chiba-kousoku-data/`）。項目は [`analysis/成果物/校則データ項目定義書.md`](../成果物/校則データ項目定義書.md) | [千葉県教育委員会 校則一覧](https://www.pref.chiba.lg.jp/kyouiku/jisei/seitoshidou/kousoku/ichiran.html) と各校の掲載先、[文部科学省 学校コード](https://www.mext.go.jp/b_menu/toukei/mext_01087.html)（令和7年5月1日時点・確定版） | 2026-12-02（一覧）、2026-12-06（学校コード） | 校則の本文は無断転載禁止。値と根拠の場所（条・ページ）だけを書き、本文は書かない。学校コードは文部科学省ウェブサイト利用規約（CC BY 4.0 と互換、出典を書く） | [`src/fetch/chiba_kousoku_template.py`](../src/fetch/chiba_kousoku_template.py)（空の作業表を作る） |
| `chiba-kousoku-data/` | **千葉県立高校 校則データ v1.0**（公開用）。136行（学校×課程）× 24項目の値と根拠の場所（39列）、アプリ向けの JSON、列・値の定義。作業用の列（人の名前・メモ）は落としてある。AI の下書きを公開文書と照らし合わせたもので、人の全数確認はしていない。[README](chiba-kousoku-data/README.md) | 同上（校則一覧・学校コード） | 2026-12-13 | 同上 | [`src/process/chiba_kousoku_release.py`](../src/process/chiba_kousoku_release.py) |
| `national-school-master/` | **全国の高校台帳**。全国の高等学校 4,903校（廃止校を除く）の学校コード・設置者・本分校・所在地と、学校コードでつないだ緯度経度・市区町村コード（4,861校）。[README](national-school-master/README.md) | [文部科学省 学校コード](https://www.mext.go.jp/b_menu/toukei/mext_01087.html)（令和7年5月1日時点・確定版）、[国土数値情報 学校データ P29](https://nlftp.mlit.go.jp/ksj/gml/datalist/KsjTmplt-P29-2023.html)（2023年度） | 2026-12-18 | 文部科学省ウェブサイト利用規約、P29 は CC BY 4.0（加工して作成と書く） | [`src/process/national_school_master.py`](../src/process/national_school_master.py)（元データは [`src/fetch/national_school_master_fetch.py`](../src/fetch/national_school_master_fetch.py) で取る。git に入れない） |
| `national-hs-edu/chiba-hs-edu/` | **千葉県立高校 教育データセット（2026）**。121校 × 61項目の1行1校の横長の表（SSDSE の形にならう）。地域・学校（学校コード・市区町村コード・緯度経度）、生徒と教職員、入試、進路、部活動、校則24項目。[README](national-hs-edu/chiba-hs-edu/README.md) | `chiba-high-schools-data/`・`chiba-kousoku-data/`・国土地理院 API | 2026-12-18 | 元のデータに同じ。公表された数値・区分だけ | [`src/process/chiba_hs_edu.py`](../src/process/chiba_hs_edu.py) |
| `national-hs-edu/hokkaido-hs-edu/` | **北海道立高校 教育データセット（2026、たたき台）**。CHIBA-HS-EDU をひな型にした 205校 × 62項目（地域・学校、学区、生徒数、前年度選抜結果、SSH、進路の割合）。校則（E）と男女別・教職員などは空欄。読み取った値は `processed/hokkaido/` | [北海道教育委員会 Kitapath](https://kitapath.hokkaido-c.ed.jp/)、全国学校台帳 | 2026-12-18 | Kitapath に利用規約のページは無い。運営する北海道教育委員会の[サイトポリシー](https://www.dokyoi.pref.hokkaido.lg.jp/site-info/sitepolicy.html)は特に記載が無いものを CC BY とするが、Kitapath に当てはまるかは未確認。数値・区分だけを収録 | [`src/fetch/hokkaido_kitapath_fetch.py`](../src/fetch/hokkaido_kitapath_fetch.py)、[`src/process/hokkaido_hs_edu.py`](../src/process/hokkaido_hs_edu.py) |
| `national-hs-edu/`（九州・沖縄、中国、近畿の20府県。三重・滋賀を含む） | **府県別 高校の基本情報（2026、たたき台）**。千葉版と同じ61項目・1行1校。生徒数、2026年度入試の定員・募集人員・志願者数・倍率、県によって男女別・本務教員数。AI が府県の資料を読み取り、合計を資料と照合した（人の見比べはまだ）。府県ごとの注意は `README_<地方>.md`、読み取った値は `processed/<県>/`。四国の4県は akazuki0117-netizen の作成（同じフォルダの README） | 府県の教育委員会の学校一覧・入試の志願状況（`README_<地方>.md`）、全国学校台帳 | 2026-12-26 | 多くの府県のサイトは無断の複製・転用を認めていない（福岡の教育便覧は CC BY、岡山は公共データ利用規約）。数値・区分だけを収録。公開物に使う前に確かめる | [`src/process/pref_hs_edu.py`](../src/process/pref_hs_edu.py)、[`src/fetch/okinawa_pref_fetch.py`](../src/fetch/okinawa_pref_fetch.py)、[`tmzwx4a-hub/pref-hs-edu/`](../tmzwx4a-hub/pref-hs-edu/README.md) |
| `national-kousoku-data/` | **全国の公立高校 校則データ（公開の可否つき）**。47都道府県の校則の値と根拠の場所に、教育委員会の回答から付けた公開OK・回答待ち・要確認・NG の印を付けた表。NG の県は値を空にしてある | 各校の公開文書、文部科学省 学校コード | 2026-12-26 | 未定。使うときは `公開OK` の行だけ | [`national_kousoku_data.py`](../src/process/national_kousoku_data.py) |
| `national-kousoku-status/` | **全国 校則公開状況データ（v0.1）**。47都道府県の教育委員会の、県立高校の校則の公開に関する方針・学校別掲載先の一覧・公表数値（status 6区分）と、公開を確かめた17校の記録、確かめられなかった県と理由。校則の本文は含まない | 各都道府県の教育委員会・議会・学校の公式サイト（各行の URL） | 2026-12-18 | 元資料の利用条件は資料ごと（約20都道府県は未確認）。URL・事実・チームの要約だけを収録し、本文は再配布しない。このデータのライセンスは未定 | [`src/process/national_kousoku_release.py`](../src/process/national_kousoku_release.py)（調査用データから公開版を作る） |
| `processed/chiba/school_geo.csv` | 121校の緯度経度・市区町村コード（5桁）と、一致した住所 | [国土地理院 住所検索 API・逆ジオコーダ](https://msearch.gsi.go.jp/) | 2026-12-18 | 国土地理院の API の結果（出典を書く） | [`src/fetch/chiba_school_geocode.py`](../src/fetch/chiba_school_geocode.py) |
| `processed/chiba/dropout_trend.csv` | 千葉県（公立）の年度別の中退率・全日制1年生の中退率・中退の理由の割合（2018・2021〜2024年度）と、全国の中退率 | [千葉県 問題行動・不登校等調査](https://www.pref.chiba.lg.jp/kyouiku/jisei/seitoshidou/mondaiokudoutyousa/)、[長野県の資料（全国値）](https://www.pref.nagano.lg.jp/kyoiku/kyoiku/shido/documents/4r6chutai.pdf) | 2026-11-29 | 県のサイトは無断の複製・転用を禁止。数値（事実）だけを表にし、出典を書く | [`src/fetch/chiba_dropout_trend.py`](../src/fetch/chiba_dropout_trend.py) |
| `processed/chiba/r7_cohort_retention.csv` | 千葉県 県立高校（4地区・44校）の学年別生徒数（令和7年度）と、令和6・7年度入試からの推定入学者数、1年 → 2年で残る割合 | [千葉県教育委員会 地域協議会の基礎資料](https://www.pref.chiba.lg.jp/kyouiku/seisaku/miryoku/koukou/3rd-plan-chiiki-kyougikai/index.html) | 2026-11-28 | 県のサイトは無断の複製・転用を禁止。数値（事実）と推計値だけを表にし、出典を書く | [`src/fetch/chiba_cohort_retention.py`](../src/fetch/chiba_cohort_retention.py) |
| `processed/chiba/r8_shigan_ratio.csv` | 千葉県 県立高校の学科別の募集人員・志願者確定数・倍率（令和8年度 一般入学者選抜） | [千葉県教育委員会](https://www.pref.chiba.lg.jp/kyouiku/shidou/nyuushi/koukou/r8/r8kakuteiitiran.html) | 2026-11-28 | 県のサイトは無断の複製・転用を禁止。数値（事実）だけを表にし、出典を書く | [`src/fetch/chiba_shigan_ratio.py`](../src/fetch/chiba_shigan_ratio.py) |
| `national-hs-edu/aomori-hs-edu/`・`national-hs-edu/iwate-hs-edu/`・`national-hs-edu/miyagi-hs-edu/`・`national-hs-edu/akita-hs-edu/`・`national-hs-edu/yamagata-hs-edu/`・`national-hs-edu/fukushima-hs-edu/`・`national-hs-edu/ibaraki-hs-edu/`・`national-hs-edu/tochigi-hs-edu/`・`national-hs-edu/gunma-hs-edu/`・`national-hs-edu/saitama-hs-edu/`・`national-hs-edu/tokyo-hs-edu/` | **11都県の県立高校 教育データセット（2026、初期版）**。worksheet_Maci-as.csv の879校を千葉県版と同じ項目コード・項目名・列順で県別に整備（61項目。北海道独自のC07は除外）。学校コード・所在地・市区町村・位置情報と既存の校則値を収録。生徒数を759校、確認できた男女別生徒数・本務教職員数等を一部追記。入試、進路、部活動等は未収集。各県のREADME・項目一覧・B項目出典.csv参照。空欄は未確認・未収集（確認済みの0とは区別）。位置の精度「学校の点」は取得方式の違いとして保持 | 全国高校台帳（文部科学省 学校コード一覧、2025-05-01、国土数値情報 学校データ P29、2023年度）、国土数値情報 行政区域データ（2021年時点）の既存市区町村名・コード対応表、worksheet_Maci-as.csv | 2026-12-26（既存データの結合・B項目調査日） | 文部科学省ウェブサイト利用規約、国土数値情報 P29 CC BY 4.0。行政区域の名称・コードのみを利用。校則本文・画像・PDFを収録しない。B項目は各県公式資料の数値・計算値のみ。出典・サイト利用条件は各県READMEとB項目出典.csv、公開利用条件は要再確認 | [`src/process/maci_as_hs_edu.py`](../src/process/maci_as_hs_edu.py)（初期作成。上書きしない） |
| `national-hs-edu/kanagawa-hs-edu/`・`national-hs-edu/niigata-hs-edu/`・`national-hs-edu/yamanashi-hs-edu/`・`national-hs-edu/nagano-hs-edu/`・`national-hs-edu/gifu-hs-edu/`・`national-hs-edu/shizuoka-hs-edu/`・`national-hs-edu/aichi-hs-edu/` | **追加7県の県立高校 教育データセット（2026、調査途中）**。622校×61項目。B01生徒数618校、B02〜B04各382校、B05・B08各328校、B07 247校。B06は未収集。未確認は空欄。各県README・B項目出典.csv参照 | 全国高校台帳、既存校則作業表、各県教育委員会・各学校の公表資料 | 2026-12-26 | 公表値・計算値のみ。原資料・校則本文・個人名は収録しない。公開利用条件は要再確認 | [追加7県の調査報告](../Maci-as/reports/全国高校教育データ_追加調査_第1回7県.md) |
| `national-hs-edu/toyama-hs-edu/`・`national-hs-edu/ishikawa-hs-edu/`・`national-hs-edu/fukui-hs-edu/` | **富山・石川・福井3県の県立高校 教育データセット（2026、調査途中）**。107校×61項目。B01生徒数93校、B02男子59校、B03女子60校、B04女子割合59校、B05・B08各15校、B06・B07各10校。未確認は空欄。 | 全国高校台帳、既存校則作業表、県・学校公式資料 | 2026-12-26 | 公表値・算出値のみ。本文・個人名・原資料を含まない。公開利用条件は要再確認 | [3県の調査報告](../Maci-as/reports/全国高校教育データ_追加調査_富山石川福井.md) |

## ルール

- **出典と利用規約を必ず書く**（上の表）。規約が分からないデータは置かない
- `raw/` は上書きしない。整えたものは `processed/` に新しく置く
- 加工は手作業ではなく [`../src/`](../src/README.md) のスクリプトで行い、同じ結果をもう一度作れるようにする
- **public リポジトリ**なので、個人情報・API キーを含むデータは置かない（[公開のルール](../../docs/公開のルール.md)）
- 1ファイル 50MB を超えるデータは置かない。取得用のスクリプトだけを置き、データは各自の手元で作る
