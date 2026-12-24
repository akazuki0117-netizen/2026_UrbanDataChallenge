# 全国校則データ STEP2 11都県再点検結果

- 点検日：2026-12-24
- 対象：worksheet_Maci-as.csv の青森・岩手・宮城・秋田・山形・福島・茨城・栃木・群馬・埼玉・東京
- 候補ありの2区分（校則・生徒心得／規程・きまりだけ）を両方含む。
- 全行を機械点検し、未着手6校、浦和高校、既存の全部判定で空欄がある18校、埼玉の画像PDF未読3校、東京の高島高校について公式資料の再確認を試みた。それ以外の既存の一部判定・保留校はCSVの記録を点検したもので、全資料を再読したわけではない。

## 1. 記載状況（修正後）

| 都県 | 全学校 | 候補あり | 全部 | 一部 | 見つからない | 保留 | 値あり | 全部の空欄あり | 全部の主要4項目空欄あり | 一部の主要4項目空欄あり |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| 青森県 | 46 | 27 | 7 | 18 | 0 | 2 | 25 | 0 | 0 | 15 |
| 岩手県 | 62 | 4 | 0 | 4 | 0 | 0 | 4 | 0 | 0 | 2 |
| 宮城県 | 73 | 8 | 2 | 5 | 0 | 1 | 7 | 0 | 0 | 5 |
| 秋田県 | 43 | 1 | 1 | 0 | 0 | 0 | 1 | 1 | 0 | 0 |
| 山形県 | 43 | 2 | 0 | 2 | 0 | 0 | 2 | 0 | 0 | 2 |
| 福島県 | 77 | 25 | 2 | 9 | 0 | 14 | 11 | 0 | 0 | 6 |
| 茨城県 | 93 | 75 | 10 | 64 | 0 | 1 | 74 | 2 | 1 | 35 |
| 栃木県 | 60 | 7 | 0 | 6 | 0 | 1 | 6 | 0 | 0 | 3 |
| 群馬県 | 58 | 41 | 8 | 31 | 0 | 2 | 39 | 1 | 0 | 25 |
| 埼玉県 | 137 | 131 | 29 | 90 | 8 | 4 | 119 | 4 | 1 | 53 |
| 東京都 | 187 | 160 | 36 | 99 | 0 | 25 | 135 | 11 | 9 | 77 |
| **合計** | 879 | 481 | 95 | 328 | 8 | 50 | 423 | 19 | 11 | 223 |

主要4項目：hair_dye・smartphone・part_time_job・motorbike。保留は coverage_status が空欄の行で、調査済み件数には含めない。値ありは22判定項目の少なくとも1件が入力された学校。全部の空欄ありは22判定項目のいずれかが空欄の学校。

## 2. 今回の更新

| 学校 | 対応 |
|---|---|
| 埼玉県立浦和高等学校 | 判定値0件のため未確定に修正。既存の定時制参考記録は保持 |
| 埼玉県立春日部高等学校 | 空欄理由の要確認マーカーを補記 |
| 埼玉県立豊岡高等学校 | 空欄理由の要確認マーカーを補記 |
| 埼玉県立岩槻商業高等学校 | 空欄理由の要確認マーカーを補記 |
| 埼玉県立草加南高等学校 | 公式資料再取得・判読不可のため空欄維持 |
| 埼玉県立朝霞西高等学校 | 公式資料再取得・判読不可のため空欄維持 |
| 埼玉県立妻沼高等学校 | 公式資料再取得・判読不可のため空欄維持 |
| 東京都立小山台高等学校 | 公式文書確認・値と根拠を新規入力（一部、6項目） |
| 東京都立大森高等学校 | 公式文書確認・値と根拠を新規入力（一部、5項目） |
| 東京都立田柄高等学校 | 公式文書確認・値と根拠を新規入力（全部、20項目） |
| 東京都立高島高等学校 | 公式資料再取得・判読不可のため空欄維持 |
| 東京都立北豊島工科高等学校 | 公式資料調査を実施し、本文未取得・未判読の理由を記録 |
| 東京都立深川高等学校 | 公式資料調査を実施し、本文未取得・未判読の理由を記録 |
| 東京都立南平高等学校 | 空欄理由の要確認マーカーを補記 |
| 東京都立府中東高等学校 | 公式文書確認・値と根拠を新規入力（全部、22項目） |
| 群馬県立渋川高等学校 | 空欄理由の要確認マーカーを補記 |

## 3. 値が未入力の学校（要再調査・見つからない）

値が1件もない候補校を列挙する。未判読、アクセス不可、校則本体未確定等を区別する。

| 都県 | 学校 | 状態 | 要確認事項 |
|---|---|---|---|
| 埼玉県 | 埼玉県立浦和高等学校 | 保留 | 校則に代わる規範・個別規制の確認 |
| 埼玉県 | 埼玉県立羽生実業高等学校 | 見つからない | 校則本体未特定等（coverage_note参照） |
| 埼玉県 | 埼玉県立浦和工業高等学校 | 見つからない | 校則本体未特定等（coverage_note参照） |
| 埼玉県 | 埼玉県立皆野高等学校 | 見つからない | 校則本体未特定等（coverage_note参照） |
| 埼玉県 | 埼玉県立誠和福祉高等学校 | 見つからない | 校則本体未特定等（coverage_note参照） |
| 埼玉県 | 埼玉県立和光高等学校 | 見つからない | 校則本体未特定等（coverage_note参照） |
| 埼玉県 | 埼玉県立八潮高等学校 | 見つからない | 校則本体未特定等（coverage_note参照） |
| 埼玉県 | 埼玉県立草加南高等学校 | 保留 | 資料本文の判読・確認 |
| 埼玉県 | 埼玉県立滑川総合高等学校 | 見つからない | 校則本体未特定等（coverage_note参照） |
| 埼玉県 | 埼玉県立朝霞西高等学校 | 保留 | 資料本文の判読・確認 |
| 埼玉県 | 埼玉県立妻沼高等学校 | 保留 | 資料本文の判読・確認 |
| 埼玉県 | 埼玉県立八潮南高等学校 | 見つからない | 校則本体未特定等（coverage_note参照） |
| 茨城県 | 茨城県立鉾田第一高等学校 | 保留 | 資料へのアクセス・代替資料の確認 |
| 東京都 | 東京都立芝商業高等学校 | 保留 | 資料本文の判読・確認 |
| 東京都 | 学校コード D113299902138 | 保留 | 校則に代わる規範・個別規制の確認 |
| 東京都 | 東京都立豊多摩高等学校 | 保留 | 校則に代わる規範・個別規制の確認 |
| 東京都 | 東京都立竹早高等学校 | 保留 | 校則に代わる規範・個別規制の確認 |
| 東京都 | 東京都立大山高等学校 | 保留 | 資料本文の判読・確認 |
| 東京都 | 東京都立高島高等学校 | 保留 | 資料本文の判読・確認 |
| 東京都 | 東京都立千早高等学校 | 保留 | 資料本文の判読・確認 |
| 東京都 | 東京都立北豊島工科高等学校 | 保留 | 資料へのアクセス・代替資料の確認 |
| 東京都 | 東京都立赤羽北桜高等学校 | 保留 | 資料本文の判読・確認 |
| 東京都 | 東京都立足立東高等学校 | 保留 | 資料本文の判読・確認 |
| 東京都 | 東京都立足立新田高等学校 | 保留 | 資料本文の判読・確認 |
| 東京都 | 東京都立荒川工科高等学校 | 保留 | 資料本文の判読・確認 |
| 東京都 | 東京都立足立工科高等学校 | 保留 | 資料本文の判読・確認 |
| 東京都 | 東京都立深川高等学校 | 保留 | 資料本文の判読・確認 |
| 東京都 | 東京都立紅葉川高等学校 | 保留 | 資料本文の判読・確認 |
| 東京都 | 東京都立葛飾総合高等学校 | 保留 | 資料本文の判読・確認 |
| 東京都 | 東京都立本所工科高等学校 | 保留 | 校則に代わる規範・個別規制の確認 |
| 東京都 | 東京都立八王子東高等学校 | 保留 | 資料本文の判読・確認 |
| 東京都 | 東京都立八王子北高等学校 | 保留 | 資料本文の判読・確認 |
| 東京都 | 東京都立日野高等学校 | 保留 | 資料本文の判読・確認 |
| 東京都 | 東京都立町田総合高等学校 | 保留 | 資料本文の判読・確認 |
| 東京都 | 東京都立立川高等学校 | 保留 | 校則本体または個別の判定可能な規定の確認 |
| 東京都 | 東京都立砂川高等学校 | 保留 | 資料本文の判読・確認 |
| 東京都 | 東京都立府中高等学校 | 保留 | 資料へのアクセス・代替資料の確認 |
| 東京都 | 東京都立新島高等学校 | 保留 | 資料本文の判読・確認 |
| 青森県 | 青森県立八戸東高等学校 | 保留 | 資料へのアクセス・代替資料の確認 |
| 青森県 | 青森県立野辺地高等学校 | 保留 | 資料へのアクセス・代替資料の確認 |
| 宮城県 | 宮城県貞山高等学校 | 保留 | 資料へのアクセス・代替資料の確認 |
| 福島県 | 福島県立福島西高等学校 | 保留 | 資料へのアクセス・代替資料の確認 |
| 福島県 | 福島県立福島南高等学校 | 保留 | 資料へのアクセス・代替資料の確認 |
| 福島県 | 福島県立会津高等学校 | 保留 | 資料へのアクセス・代替資料の確認 |
| 福島県 | 福島県立会津学鳳高等学校 | 保留 | 資料へのアクセス・代替資料の確認 |
| 福島県 | 福島県立安積黎明高等学校 | 保留 | 資料へのアクセス・代替資料の確認 |
| 福島県 | 福島県立磐城高等学校 | 保留 | 資料へのアクセス・代替資料の確認 |
| 福島県 | 福島県立いわき光洋高等学校 | 保留 | 資料へのアクセス・代替資料の確認 |
| 福島県 | 福島県立いわき翠の杜高等学校 | 保留 | 資料へのアクセス・代替資料の確認 |
| 福島県 | 福島県立相馬高等学校 | 保留 | 資料へのアクセス・代替資料の確認 |
| 福島県 | 福島県立小高産業技術高等学校 | 保留 | 資料へのアクセス・代替資料の確認 |
| 福島県 | 福島県立伊達高等学校 | 保留 | 資料へのアクセス・代替資料の確認 |
| 福島県 | 福島県立西会津高等学校 | 保留 | 資料へのアクセス・代替資料の確認 |
| 福島県 | 福島県立会津農林高等学校 | 保留 | 資料へのアクセス・代替資料の確認 |
| 福島県 | 福島県立光南高等学校 | 保留 | 資料へのアクセス・代替資料の確認 |
| 栃木県 | 栃木県立佐野高等学校 | 保留 | 資料へのアクセス・代替資料の確認 |
| 群馬県 | 群馬県立松井田高等学校 | 保留 | 資料へのアクセス・代替資料の確認 |
| 群馬県 | 群馬県立大間々高等学校 | 保留 | 資料本文の判読・確認 |

## 4. 全部とした文書の判定保留項目

原資料に記述がない場合とは異なり、指定値に当てはめられない記述や別規程未確認等は空欄に維持した。元資料の再確認を試みた18校のうち3校は今回アクセス・判読不可。残りは該当箇所の再確認で従来の保留を維持した。新規入力の田柄高校も判定保留あり。

| 都県 | 学校 | 空欄の判定項目 | 再点検 |
|---|---|---|---|
| 埼玉県 | 埼玉県立春日部高等学校 | part_time_job | 原資料再閲覧・判読不可 |
| 埼玉県 | 埼玉県立豊岡高等学校 | uniform_choice | 元資料の該当項目を再確認・判定保留 |
| 埼玉県 | 埼玉県立岩槻商業高等学校 | jige_shomei | 原資料再閲覧・判読不可 |
| 埼玉県 | 埼玉県立久喜北陽高等学校 | jige_shomei | 元資料の該当項目を再確認・判定保留 |
| 茨城県 | 茨城県立土浦第一高等学校 | smartphone | 元資料の該当項目を再確認・判定保留 |
| 茨城県 | 茨城県立下妻第一高等学校 | uniform_choice | 元資料の該当項目を再確認・判定保留 |
| 東京都 | 東京都立美原高等学校 | part_time_job | 元資料の該当項目を再確認・判定保留 |
| 東京都 | 東京都立世田谷泉高等学校 | part_time_job | 元資料の該当項目を再確認・判定保留 |
| 東京都 | 東京都立武蔵丘高等学校 | part_time_job | 元資料の該当項目を再確認・判定保留 |
| 東京都 | 東京都立田柄高等学校 | uniform_choice, club_required | 新規確認・判定保留 |
| 東京都 | 東京都立上野高等学校 | smartphone | 元資料の該当項目を再確認・判定保留 |
| 東京都 | 東京都立科学技術高等学校 | smartphone | 元資料の該当項目を再確認・判定保留 |
| 東京都 | 東京都立橘高等学校 | part_time_job | 元資料の該当項目を再確認・判定保留 |
| 東京都 | 東京都立片倉高等学校 | part_time_job | 元資料の該当項目を再確認・判定保留 |
| 東京都 | 東京都立南平高等学校 | uniform_choice | 元資料の該当項目を再確認・判定保留 |
| 東京都 | 東京都立武蔵村山高等学校 | smartphone | 元資料の該当項目を再確認・判定保留 |
| 東京都 | 東京都立調布南高等学校 | part_time_job | 元資料の該当項目を再確認・判定保留 |
| 秋田県 | 秋田県立仁賀保高等学校 | political_activity | 元資料の該当項目を再確認・判定保留 |
| 群馬県 | 群馬県立渋川高等学校 | political_activity | 原資料再閲覧・判読不可 |

## 5. 一部確認済みの学校の主要4項目の空欄

以下は不足候補の一覧。部分的な資料から記述がないことは証明できないため、空欄を維持した。全体を再読していない既存行は、記載漏れとは断定できない。

| 都県 | 学校 | 未確定の主要項目 |
|---|---|---|
| 埼玉県 | 埼玉県立川越高等学校 | hair_dye, smartphone, part_time_job, motorbike |
| 埼玉県 | 埼玉県立浦和第一女子高等学校 | hair_dye, smartphone, motorbike |
| 埼玉県 | 埼玉県立川越女子高等学校 | smartphone, part_time_job, motorbike |
| 埼玉県 | 埼玉県立秩父農工科学高等学校 | part_time_job |
| 埼玉県 | 埼玉県立春日部女子高等学校 | smartphone, motorbike |
| 埼玉県 | 埼玉県立飯能高等学校 | smartphone |
| 埼玉県 | 埼玉県立川口工業高等学校 | motorbike |
| 埼玉県 | 埼玉県立鴻巣高等学校 | part_time_job, motorbike |
| 埼玉県 | 埼玉県立大宮高等学校 | part_time_job, motorbike |
| 埼玉県 | 埼玉県立所沢高等学校 | hair_dye, part_time_job |
| 埼玉県 | 埼玉県立熊谷商業高等学校 | part_time_job |
| 埼玉県 | 埼玉県立熊谷工業高等学校 | smartphone |
| 埼玉県 | 埼玉県立いずみ高等学校 | smartphone |
| 埼玉県 | 埼玉県立寄居城北高等学校 | smartphone |
| 埼玉県 | 埼玉県立朝霞高等学校 | smartphone |
| 埼玉県 | 埼玉県立久喜工業高等学校 | part_time_job, motorbike |
| 埼玉県 | 埼玉県立春日部工業高等学校 | motorbike |
| 埼玉県 | 埼玉県立鴻巣女子高等学校 | smartphone, part_time_job, motorbike |
| 埼玉県 | 埼玉県立越谷北高等学校 | smartphone |
| 埼玉県 | 埼玉県立坂戸高等学校 | smartphone |
| 埼玉県 | 埼玉県立桶川高等学校 | smartphone |
| 埼玉県 | 埼玉県立川口北高等学校 | hair_dye |
| 埼玉県 | 埼玉県立所沢北高等学校 | smartphone |
| 埼玉県 | 埼玉県立日高高等学校 | part_time_job |
| 埼玉県 | 埼玉県立越谷南高等学校 | hair_dye, smartphone |
| 埼玉県 | 埼玉県立熊谷西高等学校 | hair_dye, motorbike |
| 埼玉県 | 埼玉県立栗橋北彩高等学校 | motorbike |
| 埼玉県 | 埼玉県立大宮武蔵野高等学校 | hair_dye, smartphone |
| 埼玉県 | 埼玉県立富士見高等学校 | part_time_job |
| 埼玉県 | 埼玉県立上尾南高等学校 | smartphone |
| 埼玉県 | 埼玉県立白岡高等学校 | hair_dye, smartphone |
| 埼玉県 | 埼玉県立川口東高等学校 | hair_dye |
| 埼玉県 | 埼玉県立鷲宮高等学校 | hair_dye, smartphone, part_time_job, motorbike |
| 埼玉県 | 埼玉県立新座柳瀬高等学校 | part_time_job, motorbike |
| 埼玉県 | 埼玉県立坂戸西高等学校 | smartphone |
| 埼玉県 | 埼玉県立桶川西高等学校 | smartphone |
| 埼玉県 | 埼玉県立吹上秋桜高等学校 | hair_dye, part_time_job |
| 埼玉県 | 埼玉県立所沢中央高等学校 | part_time_job |
| 埼玉県 | 埼玉県立草加東高等学校 | motorbike |
| 埼玉県 | 埼玉県立大宮南高等学校 | motorbike |
| 埼玉県 | 埼玉県立狭山清陵高等学校 | smartphone |
| 埼玉県 | 埼玉県立浦和東高等学校 | hair_dye, smartphone, motorbike |
| 埼玉県 | 埼玉県立上尾橘高等学校 | part_time_job |
| 埼玉県 | 埼玉県立川越初雁高等学校 | smartphone |
| 埼玉県 | 埼玉県立入間向陽高等学校 | smartphone |
| 埼玉県 | 埼玉県立草加西高等学校 | smartphone |
| 埼玉県 | 埼玉県立川口青陵高等学校 | smartphone |
| 埼玉県 | 埼玉県立伊奈学園総合高等学校 | smartphone, part_time_job, motorbike |
| 埼玉県 | 埼玉県立三郷工業技術高等学校 | smartphone |
| 埼玉県 | 埼玉県立大宮光陵高等学校 | smartphone |
| 埼玉県 | 埼玉県立越谷総合技術高等学校 | smartphone, part_time_job |
| 埼玉県 | 埼玉県立和光国際高等学校 | smartphone |
| 埼玉県 | 埼玉県立大宮中央高等学校 | hair_dye, smartphone, part_time_job, motorbike |
| 茨城県 | 茨城県立緑岡高等学校 | smartphone |
| 茨城県 | 茨城県立水戸商業高等学校 | smartphone |
| 茨城県 | 茨城県立水戸南高等学校 | hair_dye, part_time_job |
| 茨城県 | 茨城県立水戸桜ノ牧高等学校 | smartphone |
| 茨城県 | 茨城県立日立第一高等学校 | hair_dye, smartphone |
| 茨城県 | 茨城県立日立北高等学校 | hair_dye, smartphone |
| 茨城県 | 茨城県立土浦第三高等学校 | smartphone |
| 茨城県 | 茨城県立土浦工業高等学校 | part_time_job, motorbike |
| 茨城県 | 茨城県立石岡第二高等学校 | hair_dye, smartphone, part_time_job, motorbike |
| 茨城県 | 茨城県立石岡商業高等学校 | smartphone |
| 茨城県 | 茨城県立結城第二高等学校 | part_time_job |
| 茨城県 | 茨城県立鬼怒商業高等学校 | smartphone, part_time_job |
| 茨城県 | 茨城県立竜ヶ崎南高等学校 | smartphone |
| 茨城県 | 茨城県立下妻第二高等学校 | smartphone |
| 茨城県 | 茨城県立石下紫峰高等学校 | smartphone |
| 茨城県 | 茨城県立水海道第一高等学校 | smartphone |
| 茨城県 | 茨城県立水海道第二高等学校 | smartphone |
| 茨城県 | 茨城県立太田第一高等学校 | hair_dye, part_time_job |
| 茨城県 | 茨城県立笠間高等学校 | smartphone |
| 茨城県 | 茨城県立取手松陽高等学校 | smartphone, motorbike |
| 茨城県 | 茨城県立筑波高等学校 | hair_dye, motorbike |
| 茨城県 | 茨城県立茎崎高等学校 | smartphone |
| 茨城県 | 茨城県立海洋高等学校 | hair_dye, smartphone |
| 茨城県 | 茨城県立守谷高等学校 | smartphone |
| 茨城県 | 茨城県立那珂高等学校 | hair_dye |
| 茨城県 | 茨城県立真壁高等学校 | smartphone |
| 茨城県 | 茨城県立波崎柳川高等学校 | smartphone |
| 茨城県 | 茨城県立玉造工業高等学校 | smartphone |
| 茨城県 | 茨城県立麻生高等学校 | smartphone |
| 茨城県 | 茨城県立鉾田第二高等学校 | smartphone |
| 茨城県 | 茨城県立伊奈高等学校 | part_time_job |
| 茨城県 | 茨城県立中央高等学校 | smartphone |
| 茨城県 | 茨城県立水戸桜ノ牧高等学校常北校 | smartphone |
| 茨城県 | 茨城県立東海高等学校 | hair_dye, smartphone, part_time_job, motorbike |
| 茨城県 | 茨城県立境高等学校 | smartphone |
| 東京都 | 東京都立一橋高等学校 | hair_dye, part_time_job |
| 東京都 | 東京都立三田高等学校 | part_time_job |
| 東京都 | 東京都立八潮高等学校 | part_time_job |
| 東京都 | 東京都立小山台高等学校 | smartphone, part_time_job, motorbike |
| 東京都 | 東京都立雪谷高等学校 | smartphone, part_time_job |
| 東京都 | 東京都立大森高等学校 | smartphone, part_time_job, motorbike |
| 東京都 | 東京都立田園調布高等学校 | smartphone, part_time_job, motorbike |
| 東京都 | 東京都立つばさ総合高等学校 | smartphone, part_time_job, motorbike |
| 東京都 | 東京都立大田桜台高等学校 | part_time_job |
| 東京都 | 東京都立駒場高等学校 | hair_dye, smartphone, part_time_job |
| 東京都 | 東京都立千歳丘高等学校 | part_time_job, motorbike |
| 東京都 | 東京都立深沢高等学校 | part_time_job |
| 東京都 | 東京都立世田谷総合高等学校 | smartphone, part_time_job |
| 東京都 | 東京都立芦花高等学校 | smartphone |
| 東京都 | 東京都立第一商業高等学校 | smartphone, part_time_job, motorbike |
| 東京都 | 東京都立荻窪高等学校 | part_time_job |
| 東京都 | 東京都立西高等学校 | hair_dye, smartphone, part_time_job |
| 東京都 | 東京都立杉並高等学校 | part_time_job |
| 東京都 | 東京都立杉並総合高等学校 | smartphone |
| 東京都 | 東京都立稔ヶ丘高等学校 | smartphone, part_time_job |
| 東京都 | 東京都立中野工科高等学校 | part_time_job |
| 東京都 | 東京都立杉並工科高等学校 | smartphone, part_time_job, motorbike |
| 東京都 | 東京都立練馬工科高等学校 | smartphone, part_time_job |
| 東京都 | 東京都立豊島高等学校 | motorbike |
| 東京都 | 東京都立桐ヶ丘高等学校 | part_time_job |
| 東京都 | 東京都立工芸高等学校 | smartphone |
| 東京都 | 東京都立足立西高等学校 | part_time_job |
| 東京都 | 東京都立青井高等学校 | part_time_job |
| 東京都 | 東京都立浅草高等学校 | part_time_job, motorbike |
| 東京都 | 東京都立小台橋高等学校 | hair_dye, smartphone, part_time_job |
| 東京都 | 東京都立南葛飾高等学校 | hair_dye, smartphone, part_time_job, motorbike |
| 東京都 | 東京都立日本橋高等学校 | part_time_job |
| 東京都 | 東京都立東高等学校 | smartphone |
| 東京都 | 東京都立小松川高等学校 | smartphone, motorbike |
| 東京都 | 東京都立江戸川高等学校 | smartphone, part_time_job, motorbike |
| 東京都 | 東京都立小岩高等学校 | hair_dye, smartphone, part_time_job, motorbike |
| 東京都 | 東京都立葛西南高等学校 | smartphone, part_time_job |
| 東京都 | 東京都立篠崎高等学校 | part_time_job |
| 東京都 | 東京都立大江戸高等学校 | hair_dye, smartphone, part_time_job |
| 東京都 | 東京都立葛飾商業高等学校 | part_time_job |
| 東京都 | 東京都立第三商業高等学校 | hair_dye, smartphone, part_time_job, motorbike |
| 東京都 | 東京都立墨田工科高等学校 | part_time_job |
| 東京都 | 東京都立葛西工科高等学校 | smartphone, part_time_job, motorbike |
| 東京都 | 東京都立農産高等学校 | smartphone |
| 東京都 | 東京都立富士森高等学校 | smartphone, part_time_job |
| 東京都 | 東京都立日野台高等学校 | smartphone, part_time_job |
| 東京都 | 東京都立町田高等学校 | hair_dye, smartphone, part_time_job |
| 東京都 | 東京都立成瀬高等学校 | part_time_job, motorbike |
| 東京都 | 東京都立山崎高等学校 | hair_dye, smartphone, part_time_job, motorbike |
| 東京都 | 東京都立翔陽高等学校 | part_time_job |
| 東京都 | 東京都立八王子拓真高等学校 | hair_dye |
| 東京都 | 東京都立町田工科高等学校 | part_time_job, motorbike |
| 東京都 | 東京都立八王子桑志高等学校 | part_time_job |
| 東京都 | 東京都立昭和高等学校 | smartphone, part_time_job, motorbike |
| 東京都 | 東京都立拝島高等学校 | smartphone |
| 東京都 | 東京都立多摩高等学校 | hair_dye, smartphone, part_time_job, motorbike |
| 東京都 | 東京都立福生高等学校 | smartphone |
| 東京都 | 東京都立秋留台高等学校 | hair_dye, part_time_job, motorbike |
| 東京都 | 東京都立多摩工科高等学校 | smartphone |
| 東京都 | 東京都立瑞穂農芸高等学校 | motorbike |
| 東京都 | 東京都立立川緑高等学校 | hair_dye, part_time_job |
| 東京都 | 東京都立武蔵野北高等学校 | hair_dye, smartphone, part_time_job |
| 東京都 | 東京都立小金井北高等学校 | hair_dye, smartphone, part_time_job |
| 東京都 | 東京都立久留米西高等学校 | smartphone, part_time_job |
| 東京都 | 東京都立田無高等学校 | smartphone, motorbike |
| 東京都 | 東京都立東村山高等学校 | smartphone, part_time_job, motorbike |
| 東京都 | 東京都立国分寺高等学校 | hair_dye, smartphone, part_time_job, motorbike |
| 東京都 | 東京都立清瀬高等学校 | smartphone, part_time_job |
| 東京都 | 東京都立小平南高等学校 | smartphone, part_time_job |
| 東京都 | 東京都立小金井工科高等学校 | hair_dye, part_time_job |
| 東京都 | 東京都立田無工科高等学校 | part_time_job |
| 東京都 | 東京都立神代高等学校 | hair_dye, smartphone, motorbike |
| 東京都 | 東京都立狛江高等学校 | smartphone, part_time_job |
| 東京都 | 東京都立農業高等学校 | smartphone, part_time_job, motorbike |
| 東京都 | 東京都立大島海洋国際高等学校 | part_time_job |
| 東京都 | 東京都立三宅高等学校 | hair_dye, part_time_job, motorbike |
| 東京都 | 東京都立八丈高等学校 | part_time_job, motorbike |
| 青森県 | 青森県立青森西高等学校 | smartphone, part_time_job |
| 青森県 | 青森県立青森東高等学校 | hair_dye, motorbike |
| 青森県 | 青森県立八戸北高等学校 | part_time_job |
| 青森県 | 青森県立木造高等学校 | smartphone |
| 青森県 | 青森県立五所川原高等学校 | hair_dye, motorbike |
| 青森県 | 青森県立浪岡高等学校 | smartphone, part_time_job, motorbike |
| 青森県 | 青森県立七戸高等学校 | smartphone |
| 青森県 | 青森県立三沢高等学校 | smartphone, part_time_job, motorbike |
| 青森県 | 青森県立田名部高等学校 | hair_dye, smartphone, part_time_job, motorbike |
| 青森県 | 青森県立大湊高等学校 | hair_dye, smartphone, motorbike |
| 青森県 | 青森県立三戸高等学校 | part_time_job |
| 青森県 | 青森県立名久井農業高等学校 | part_time_job, motorbike |
| 青森県 | 青森県立北斗高等学校 | hair_dye |
| 青森県 | 青森県立八戸中央高等学校 | part_time_job |
| 青森県 | 青森県立百石高等学校 | hair_dye, smartphone, part_time_job, motorbike |
| 岩手県 | 岩手県立釜石高等学校 | motorbike |
| 岩手県 | 岩手県立久慈高等学校長内校 | hair_dye |
| 宮城県 | 宮城県石巻高等学校 | hair_dye |
| 宮城県 | 宮城県登米総合産業高等学校 | smartphone, part_time_job, motorbike |
| 宮城県 | 宮城県東松島高等学校 | hair_dye, smartphone |
| 宮城県 | 宮城県鹿島台商業高等学校 | part_time_job, motorbike |
| 宮城県 | 宮城県柴田高等学校 | hair_dye |
| 山形県 | 山形県立米沢鶴城高等学校 | smartphone, part_time_job, motorbike |
| 山形県 | 山形県立山辺高等学校 | hair_dye, part_time_job, motorbike |
| 福島県 | 福島県立福島東高等学校 | hair_dye, smartphone, part_time_job, motorbike |
| 福島県 | 福島県立葵高等学校 | part_time_job |
| 福島県 | 福島県立会津第二高等学校 | motorbike |
| 福島県 | 福島県立喜多方桐桜高等学校 | hair_dye, smartphone, part_time_job, motorbike |
| 福島県 | 福島県立相馬総合高等学校 | smartphone, part_time_job, motorbike |
| 福島県 | 福島県立川口高等学校 | hair_dye, smartphone, part_time_job, motorbike |
| 栃木県 | 栃木県立足利清風高等学校 | motorbike |
| 栃木県 | 栃木県立矢板東高等学校 | part_time_job |
| 栃木県 | 栃木県立宇都宮中央高等学校 | hair_dye, smartphone, part_time_job, motorbike |
| 群馬県 | 群馬県立高崎高等学校 | hair_dye, part_time_job |
| 群馬県 | 群馬県立榛名高等学校 | smartphone, motorbike |
| 群馬県 | 群馬県立万場高等学校 | motorbike |
| 群馬県 | 群馬県立下仁田高等学校 | motorbike |
| 群馬県 | 群馬県立長野原高等学校 | motorbike |
| 群馬県 | 群馬県立前橋清陵高等学校 | hair_dye, motorbike |
| 群馬県 | 群馬県立吉井高等学校 | smartphone, part_time_job, motorbike |
| 群馬県 | 群馬県立太田女子高等学校 | smartphone, part_time_job, motorbike |
| 群馬県 | 群馬県立館林女子高等学校 | part_time_job, motorbike |
| 群馬県 | 群馬県立渋川女子高等学校 | smartphone, part_time_job, motorbike |
| 群馬県 | 群馬県立前橋南高等学校 | part_time_job, motorbike |
| 群馬県 | 群馬県立西邑楽高等学校 | motorbike |
| 群馬県 | 群馬県立渋川青翠高等学校 | part_time_job, motorbike |
| 群馬県 | 群馬県立前橋東高等学校 | part_time_job |
| 群馬県 | 群馬県立前橋西高等学校 | motorbike |
| 群馬県 | 群馬県立高崎東高等学校 | part_time_job |
| 群馬県 | 群馬県立伊勢崎高等学校 | hair_dye, smartphone, part_time_job, motorbike |
| 群馬県 | 群馬県立富岡実業高等学校 | part_time_job, motorbike |
| 群馬県 | 群馬県立大泉高等学校 | smartphone, part_time_job, motorbike |
| 群馬県 | 群馬県立藤岡北高等学校 | smartphone |
| 群馬県 | 群馬県立太田工業高等学校 | motorbike |
| 群馬県 | 群馬県立高崎商業高等学校 | hair_dye, part_time_job |
| 群馬県 | 群馬県立館林商工高等学校 | part_time_job, motorbike |
| 群馬県 | 群馬県立吾妻中央高等学校 | smartphone, part_time_job, motorbike |
| 群馬県 | 群馬県立渋川工業高等学校 | smartphone |

## 6. 機械点検

- 879行、school_code は879種類。修正前と行数・並び・51列の順序が一致。全行 course は空欄。
- 判定値の値域、文書情報、日付・URL形式、coverage_status と値の整合、根拠の不足・余分・重複・文書参照番号、校外活動内訳との矛盾を点検し、不整合は0件。
- evidence に off_campus_kinds が入っている行は0件。
- 作業者・方法・レビュー欄は変更しない。未確定セルに推測値を記載しない。
- 今回追加した記録には校則本文の引用、個人名、PDF・画像ファイルを含めない。
- 上記は構造検査と対象箇所の再確認であり、全学校の判定値と根拠ページの原資料照合・人手レビューが完了したことを意味しない。
- 公開前点検スクリプトを実行し、NG 0件。ただし .private-words.txt がないため実名の自動照合は未実施。
- push・commit は未実施。
