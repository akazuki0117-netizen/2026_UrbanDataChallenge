# 全国高校教育データ（都道府県別）

47都道府県の高校教育データの共通格納先。市立・私立等の対象範囲は県別READMEに従う。

2026-12-26時点：23都道府県・1,934校のCSVを格納。残り24府県は未格納。

## 格納形式

- 各都道府県のフォルダ名：`<prefecture>-hs-edu/`（既存名称を維持）。
- 本体：`<PREFECTURE>-HS-EDU-2026.csv`（UTF-8 BOM付き、2段ヘッダー、1校1行）。
- `項目一覧.csv`：項目定義、単位、時点、出典。
- `B項目出典.csv`：学校別統計値の根拠（作成済み県のみ）。
- `README.md`：対象範囲、入力状況、利用条件。
- 千葉県版の61項目を基本とする。北海道は既存の62項目（C07追加）のまま。今回の移動ではCSVの項目・値を変更しない。
- 空欄は未確認・未収集を示す。県別の集計時点・課程・対象範囲は県別READMEおよび出典を参照。
- 校則本文・元資料のPDF・画像は格納しない。公開利用条件の確認は別途必要。

## 都道府県一覧

| 都道府県 | 格納先 | 状態 | 学校数 | 項目数 |
|---|---|---|---:|---:|
| 北海道 | [`hokkaido-hs-edu/`](hokkaido-hs-edu/README.md) | 格納済・調査継続 | 205校 | 62 |
| 青森県 | [`aomori-hs-edu/`](aomori-hs-edu/README.md) | 格納済・調査継続 | 46校 | 61 |
| 岩手県 | [`iwate-hs-edu/`](iwate-hs-edu/README.md) | 格納済・調査継続 | 62校 | 61 |
| 宮城県 | [`miyagi-hs-edu/`](miyagi-hs-edu/README.md) | 格納済・調査継続 | 73校 | 61 |
| 秋田県 | [`akita-hs-edu/`](akita-hs-edu/README.md) | 格納済・調査継続 | 43校 | 61 |
| 山形県 | [`yamagata-hs-edu/`](yamagata-hs-edu/README.md) | 格納済・調査継続 | 43校 | 61 |
| 福島県 | [`fukushima-hs-edu/`](fukushima-hs-edu/README.md) | 格納済・調査継続 | 77校 | 61 |
| 茨城県 | [`ibaraki-hs-edu/`](ibaraki-hs-edu/README.md) | 格納済・調査継続 | 93校 | 61 |
| 栃木県 | [`tochigi-hs-edu/`](tochigi-hs-edu/README.md) | 格納済・調査継続 | 60校 | 61 |
| 群馬県 | [`gunma-hs-edu/`](gunma-hs-edu/README.md) | 格納済・調査継続 | 58校 | 61 |
| 埼玉県 | [`saitama-hs-edu/`](saitama-hs-edu/README.md) | 格納済・調査継続 | 137校 | 61 |
| 千葉県 | [`chiba-hs-edu/`](chiba-hs-edu/README.md) | 格納済・調査継続 | 121校 | 61 |
| 東京都 | [`tokyo-hs-edu/`](tokyo-hs-edu/README.md) | 格納済・調査継続 | 187校 | 61 |
| 神奈川県 | [`kanagawa-hs-edu/`](kanagawa-hs-edu/README.md) | 格納済・調査継続 | 134校 | 61 |
| 新潟県 | [`niigata-hs-edu/`](niigata-hs-edu/README.md) | 格納済・調査継続 | 81校 | 61 |
| 富山県 | [`toyama-hs-edu/`](toyama-hs-edu/README.md) | 格納済・調査継続 | 39校 | 61 |
| 石川県 | [`ishikawa-hs-edu/`](ishikawa-hs-edu/README.md) | 格納済・調査継続 | 43校 | 61 |
| 福井県 | [`fukui-hs-edu/`](fukui-hs-edu/README.md) | 格納済・調査継続 | 25校 | 61 |
| 山梨県 | [`yamanashi-hs-edu/`](yamanashi-hs-edu/README.md) | 格納済・調査継続 | 27校 | 61 |
| 長野県 | [`nagano-hs-edu/`](nagano-hs-edu/README.md) | 格納済・調査継続 | 81校 | 61 |
| 岐阜県 | [`gifu-hs-edu/`](gifu-hs-edu/README.md) | 格納済・調査継続 | 63校 | 61 |
| 静岡県 | [`shizuoka-hs-edu/`](shizuoka-hs-edu/README.md) | 格納済・調査継続 | 88校 | 61 |
| 愛知県 | [`aichi-hs-edu/`](aichi-hs-edu/README.md) | 格納済・調査継続 | 148校 | 61 |
| 三重県 | `mie-hs-edu/` | 未作成 | — | — |
| 滋賀県 | `shiga-hs-edu/` | 未作成 | — | — |
| 京都府 | `kyoto-hs-edu/` | 未作成 | — | — |
| 大阪府 | `osaka-hs-edu/` | 未作成 | — | — |
| 兵庫県 | `hyogo-hs-edu/` | 未作成 | — | — |
| 奈良県 | `nara-hs-edu/` | 未作成 | — | — |
| 和歌山県 | `wakayama-hs-edu/` | 未作成 | — | — |
| 鳥取県 | `tottori-hs-edu/` | 未作成 | — | — |
| 島根県 | `shimane-hs-edu/` | 未作成 | — | — |
| 岡山県 | `okayama-hs-edu/` | 未作成 | — | — |
| 広島県 | `hiroshima-hs-edu/` | 未作成 | — | — |
| 山口県 | `yamaguchi-hs-edu/` | 未作成 | — | — |
| 徳島県 | `tokushima-hs-edu/` | 未作成 | — | — |
| 香川県 | `kagawa-hs-edu/` | 未作成 | — | — |
| 愛媛県 | `ehime-hs-edu/` | 未作成 | — | — |
| 高知県 | `kochi-hs-edu/` | 未作成 | — | — |
| 福岡県 | `fukuoka-hs-edu/` | 未作成 | — | — |
| 佐賀県 | `saga-hs-edu/` | 未作成 | — | — |
| 長崎県 | `nagasaki-hs-edu/` | 未作成 | — | — |
| 熊本県 | `kumamoto-hs-edu/` | 未作成 | — | — |
| 大分県 | `oita-hs-edu/` | 未作成 | — | — |
| 宮崎県 | `miyazaki-hs-edu/` | 未作成 | — | — |
| 鹿児島県 | `kagoshima-hs-edu/` | 未作成 | — | — |
| 沖縄県 | `okinawa-hs-edu/` | 未作成 | — | — |

**合計：23都道府県・1,934校（格納済みデータ）／47都道府県。**

未格納の府県については、後日CSVを追加する。Gitは空フォルダを追跡しない。
