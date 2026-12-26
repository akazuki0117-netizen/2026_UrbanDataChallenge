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
| `national-school-master/` | **全国の高校台帳**。全国の高等学校 4,903校（廃止校を除く）の学校コード・設置者・本分校・所在地と、学校コードでつないだ緯度経度・市区町村コード（4,861校）。[README](national-school-master/README.md) | [文部科学省 学校コード](https://www.mext.go.jp/b_menu/toukei/mext_01087.html)（令和7年5月1日時点・確定版）、[国土数値情報 学校データ P29](https://nlftp.mlit.go.jp/ksj/gml/datalist/KsjTmplt-P29-2023.html)（2023年度） | 2026-12-18 | 文部科学省ウェブサイト利用規約、P29 は CC BY 4.0（加工して作成と書く） | [`src/process/national_school_master.py`](../src/process/national_school_master.py)（元データは [`src/fetch/national_school_master_fetch.py`](../src/fetch/national_school_master_fetch.py) で取る。git に入れない） |
| `chiba-hs-edu/` | **千葉県立高校 教育データセット（2026）**。121校 × 61項目の1行1校の横長の表（SSDSE の形にならう）。地域・学校（学校コード・市区町村コード・緯度経度）、生徒と教職員、入試、進路、部活動、校則24項目。[README](chiba-hs-edu/README.md) | `chiba-high-schools-data/`・`chiba-kousoku-data/`・国土地理院 API | 2026-12-18 | 元のデータに同じ。公表された数値・区分だけ | [`src/process/chiba_hs_edu.py`](../src/process/chiba_hs_edu.py) |
| `hokkaido-hs-edu/` | **北海道立高校 教育データセット（2026、たたき台）**。CHIBA-HS-EDU をひな型にした 205校 × 62項目（地域・学校、学区、生徒数、前年度選抜結果、SSH、進路の割合）。校則（E）と男女別・教職員などは空欄。読み取った値は `processed/hokkaido/` | [北海道教育委員会 Kitapath](https://kitapath.hokkaido-c.ed.jp/)、全国学校台帳 | 2026-12-18 | Kitapath に利用規約のページは無い。運営する北海道教育委員会の[サイトポリシー](https://www.dokyoi.pref.hokkaido.lg.jp/site-info/sitepolicy.html)は特に記載が無いものを CC BY とするが、Kitapath に当てはまるかは未確認。数値・区分だけを収録 | [`src/fetch/hokkaido_kitapath_fetch.py`](../src/fetch/hokkaido_kitapath_fetch.py)、[`src/process/hokkaido_hs_edu.py`](../src/process/hokkaido_hs_edu.py) |
| `okinawa-hs-edu/` | **沖縄県立高校 教育データセット（2026、たたき台）**。CHIBA-HS-EDU をひな型にした 59校 × 64項目（地域・学校、生徒数、教員数、学級数、2026年度入試の定員・募集人員・志願者数・倍率）。進路・男女別・校則（E）などは空欄。読み取った値は `processed/okinawa/` | 沖縄県『令和8年度学校一覧』、沖縄県教育委員会『県立高校入試 最終志願状況』、全国学校台帳 | 2026-12-26 | 沖縄県のサイトの利用条件は未確認。数値・区分だけを収録 | [`src/fetch/okinawa_pref_fetch.py`](../src/fetch/okinawa_pref_fetch.py)、[`src/process/okinawa_hs_edu.py`](../src/process/okinawa_hs_edu.py) |
| `kagoshima-hs-edu/` | **鹿児島県立高校 教育データセット（2026、たたき台）**。61校 × 64項目（生徒数・教員数・学級数、2026年度入試）。千葉版と同じ項目コード。AI が県の資料を読み取り、合計を資料と照合した。読み取った値は `processed/kagoshima/` | 鹿児島県教育委員会の学校一覧・入試の志願状況（各 README）、全国学校台帳 | 2026-12-26 | 県のサイトは無断の転載・複製を認めていない。数値・区分だけを収録。公開物に使う前に確かめる | [`src/process/pref_hs_edu.py`](../src/process/pref_hs_edu.py)、[`tmzwx4a-hub/pref-hs-edu/`](../tmzwx4a-hub/pref-hs-edu/README.md) |
| `kumamoto-hs-edu/` | **熊本県立高校 教育データセット（2026、たたき台）**。50校 × 64項目（生徒数（速報値）・教員数・学級数、2026年度入試）。千葉版と同じ項目コード。AI が県の資料を読み取り、合計を資料と照合した。読み取った値は `processed/kumamoto/` | 熊本県教育委員会の学校一覧・入試の志願状況（各 README）、全国学校台帳 | 2026-12-26 | 県のサイトは無断の転載・複製を認めていない。数値・区分だけを収録。公開物に使う前に確かめる | [`src/process/pref_hs_edu.py`](../src/process/pref_hs_edu.py)、[`tmzwx4a-hub/pref-hs-edu/`](../tmzwx4a-hub/pref-hs-edu/README.md) |
| `miyazaki-hs-edu/` | **宮崎県立高校 教育データセット（2026、たたき台）**。36校 × 64項目（生徒数（男女別）・学級数、2026年度入試）。千葉版と同じ項目コード。AI が県の資料を読み取り、合計を資料と照合した。読み取った値は `processed/miyazaki/` | 宮崎県教育委員会の学校一覧・入試の志願状況（各 README）、全国学校台帳 | 2026-12-26 | 県のサイトは無断の転載・複製を認めていない。数値・区分だけを収録。公開物に使う前に確かめる | [`src/process/pref_hs_edu.py`](../src/process/pref_hs_edu.py)、[`tmzwx4a-hub/pref-hs-edu/`](../tmzwx4a-hub/pref-hs-edu/README.md) |
| `oita-hs-edu/` | **大分県立高校 教育データセット（2026、たたき台）**。40校 × 64項目（生徒数（2025年）・学級数、2026年度入試）。千葉版と同じ項目コード。AI が県の資料を読み取り、合計を資料と照合した。読み取った値は `processed/oita/` | 大分県教育委員会の学校一覧・入試の志願状況（各 README）、全国学校台帳 | 2026-12-26 | 県のサイトは無断の転載・複製を認めていない。数値・区分だけを収録。公開物に使う前に確かめる | [`src/process/pref_hs_edu.py`](../src/process/pref_hs_edu.py)、[`tmzwx4a-hub/pref-hs-edu/`](../tmzwx4a-hub/pref-hs-edu/README.md) |
| `fukuoka-hs-edu/` | **福岡県立高校 教育データセット（2026、たたき台）**。95校 × 64項目（生徒数・教員数・学級数、2026年度入試の定員・志願者）。千葉版と同じ項目コード。AI が県の資料を読み取り、合計を資料と照合した。読み取った値は `processed/fukuoka/` | 福岡県教育委員会の学校一覧・入試の志願状況（各 README）、全国学校台帳 | 2026-12-26 | 生徒数などの元の教育便覧は CC BY で公開。入試の資料は県サイトの条件による（README） | [`src/process/pref_hs_edu.py`](../src/process/pref_hs_edu.py)、[`tmzwx4a-hub/pref-hs-edu/`](../tmzwx4a-hub/pref-hs-edu/README.md) |
| `kochi-hs-edu/` | **高知県立高校 教育データセット（2026、たたき台）**。33校 × 64項目（生徒数、2026年度入試）。千葉版と同じ項目コード。AI が県の資料を読み取り、合計を資料と照合した。読み取った値は `processed/kochi/` | 高知県教育委員会の学校一覧・入試の志願状況（各 README）、全国学校台帳 | 2026-12-26 | 県のサイトは無断の複製・転用を認めていない。数値・区分だけを収録。公開物に使う前に確かめる | [`src/process/pref_hs_edu.py`](../src/process/pref_hs_edu.py)、[`tmzwx4a-hub/pref-hs-edu/`](../tmzwx4a-hub/pref-hs-edu/README.md) |
| `nagasaki-hs-edu/` | **長崎県立高校 教育データセット（2026、たたき台）**。56校 × 64項目（生徒数（2025年）・本務教員数・学級数、2026年度入試）。千葉版と同じ項目コード。AI が県の資料を読み取り、合計を資料と照合した。読み取った値は `processed/nagasaki/` | 長崎県教育委員会の学校一覧・入試の志願状況（各 README）、全国学校台帳 | 2026-12-26 | 県のサイトは無断の転載・複製を認めていない。数値・区分だけを収録。公開物に使う前に確かめる | [`src/process/pref_hs_edu.py`](../src/process/pref_hs_edu.py)、[`tmzwx4a-hub/pref-hs-edu/`](../tmzwx4a-hub/pref-hs-edu/README.md) |
| `saga-hs-edu/` | **佐賀県立高校 教育データセット（2026、たたき台）**。35校 × 64項目（生徒数・学級数、2026年度入試）。千葉版と同じ項目コード。AI が県の資料を読み取り、合計を資料と照合した。読み取った値は `processed/saga/` | 佐賀県教育委員会の学校一覧・入試の志願状況（各 README）、全国学校台帳 | 2026-12-26 | 県のサイトは無断の転載・複製を認めていない。数値・区分だけを収録。公開物に使う前に確かめる | [`src/process/pref_hs_edu.py`](../src/process/pref_hs_edu.py)、[`tmzwx4a-hub/pref-hs-edu/`](../tmzwx4a-hub/pref-hs-edu/README.md) |
| `national-kousoku-data/` | **全国の公立高校 校則データ（公開の可否つき）**。47都道府県の校則の値と根拠の場所に、教育委員会の回答から付けた公開OK・回答待ち・要確認・NG の印を付けた表。NG の県は値を空にしてある | 各校の公開文書、文部科学省 学校コード | 2026-12-26 | 未定。使うときは `公開OK` の行だけ | [`national_kousoku_data.py`](../src/process/national_kousoku_data.py) |
| `national-kousoku-status/` | **全国 校則公開状況データ（v0.1）**。47都道府県の教育委員会の、県立高校の校則の公開に関する方針・学校別掲載先の一覧・公表数値（status 6区分）と、公開を確かめた17校の記録、確かめられなかった県と理由。校則の本文は含まない | 各都道府県の教育委員会・議会・学校の公式サイト（各行の URL） | 2026-12-18 | 元資料の利用条件は資料ごと（約20都道府県は未確認）。URL・事実・チームの要約だけを収録し、本文は再配布しない。このデータのライセンスは未定 | [`src/process/national_kousoku_release.py`](../src/process/national_kousoku_release.py)（調査用データから公開版を作る） |
| `processed/chiba/school_geo.csv` | 121校の緯度経度・市区町村コード（5桁）と、一致した住所 | [国土地理院 住所検索 API・逆ジオコーダ](https://msearch.gsi.go.jp/) | 2026-12-18 | 国土地理院の API の結果（出典を書く） | [`src/fetch/chiba_school_geocode.py`](../src/fetch/chiba_school_geocode.py) |
| `processed/chiba/dropout_trend.csv` | 千葉県（公立）の年度別の中退率・全日制1年生の中退率・中退の理由の割合（2018・2021〜2024年度）と、全国の中退率 | [千葉県 問題行動・不登校等調査](https://www.pref.chiba.lg.jp/kyouiku/jisei/seitoshidou/mondaiokudoutyousa/)、[長野県の資料（全国値）](https://www.pref.nagano.lg.jp/kyoiku/kyoiku/shido/documents/4r6chutai.pdf) | 2026-11-29 | 県のサイトは無断の複製・転用を禁止。数値（事実）だけを表にし、出典を書く | [`src/fetch/chiba_dropout_trend.py`](../src/fetch/chiba_dropout_trend.py) |
| `processed/chiba/r7_cohort_retention.csv` | 千葉県 県立高校（4地区・44校）の学年別生徒数（令和7年度）と、令和6・7年度入試からの推定入学者数、1年 → 2年で残る割合 | [千葉県教育委員会 地域協議会の基礎資料](https://www.pref.chiba.lg.jp/kyouiku/seisaku/miryoku/koukou/3rd-plan-chiiki-kyougikai/index.html) | 2026-11-28 | 県のサイトは無断の複製・転用を禁止。数値（事実）と推計値だけを表にし、出典を書く | [`src/fetch/chiba_cohort_retention.py`](../src/fetch/chiba_cohort_retention.py) |
| `processed/chiba/r8_shigan_ratio.csv` | 千葉県 県立高校の学科別の募集人員・志願者確定数・倍率（令和8年度 一般入学者選抜） | [千葉県教育委員会](https://www.pref.chiba.lg.jp/kyouiku/shidou/nyuushi/koukou/r8/r8kakuteiitiran.html) | 2026-11-28 | 県のサイトは無断の複製・転用を禁止。数値（事実）だけを表にし、出典を書く | [`src/fetch/chiba_shigan_ratio.py`](../src/fetch/chiba_shigan_ratio.py) |

## ルール

- **出典と利用規約を必ず書く**（上の表）。規約が分からないデータは置かない
- `raw/` は上書きしない。整えたものは `processed/` に新しく置く
- 加工は手作業ではなく [`../src/`](../src/README.md) のスクリプトで行い、同じ結果をもう一度作れるようにする
- **public リポジトリ**なので、個人情報・API キーを含むデータは置かない（[公開のルール](../../docs/公開のルール.md)）
- 1ファイル 50MB を超えるデータは置かない。取得用のスクリプトだけを置き、データは各自の手元で作る
