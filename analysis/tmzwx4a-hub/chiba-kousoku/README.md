# chiba-kousoku/ — 千葉県立高校・中学の校則の構造化

千葉県が公開している「校則（生徒指導規程）一覧」の各校のページを集め、文科省の学校コード（13桁）に紐づけて、項目ごとの表にする。背景と使い道は [`../school-data-notes.md`](../school-data-notes.md)。

## いまの状態（2026-11-28）

| 段階 | 状態 | 出力 |
|---|---|---|
| 1. 県の一覧から、学校番号・学校名・URL を取る | 済（138件：全日制119、定時制16、通信制1、県立中学2） | `processed/chiba_list.csv` |
| 2. 文科省の学校コードに紐づける（school.teraren.com 経由） | 済（138件すべて名前で一致。学校コードは123種類） | `processed/school_codes.csv` |
| 3. 各校のページ・PDF を集める | 済（**138件すべてで校則を確認**。自動で136件、手で2件（097 東金商業、定04 船橋・定時制）。PDF は自動で269本・約116MB、ほぼすべて文字の入った PDF） | `processed/fetch_status.csv`、`processed/attachments.csv`、手で見つけた分は `processed/manual_sources.csv`（本文・PDF は `raw/`） |
| 4. 項目表（コードブック）を決める | **叩き台 v0.1**（用途：学校データ API の土台、値：細かく。文書の情報7項目＋規定40項目）。学校ごとのテキストを作り（137件。087 小見川は PDF に文字がなく空）、話題ごとの出現校数を集計して項目を選んだ | [`codebook.md`](codebook.md)、`processed/topic_coverage.csv`、`processed/text_status.csv`（テキストは `raw/text/`） |
| 5. AI で項目化 | **済（項目表 v0.2、137件、確認スクリプト NG 0）**。Claude Sonnet で判定（手順は `scripts/coding_prompt.md`、専用エージェント `kousoku-coder`）。原文がそろっているのは122件、一部だけ8件、取れていない7件（＋087 小見川は文字のない PDF で未判定）。添付の取りこぼしは `scripts/04b_recheck_attachments.py` で中身から拾い直した | `processed/coded/<番号>.json`（判定と根拠）・`<番号>.issues.md`（項目表の問題）、`processed/rules_long.csv`・`rules_wide.csv`・`schools_doc.csv` |
| 6. 可視化 | 済（暫定） | [`reports/dashboard.html`](reports/dashboard.html) |
| 7. 人の確認・一致率、項目表 v0.3 | 未。人の判定シートは `processed/pilot/human_sheet.csv`（001・097・025） | — |
| 8. 原文の手当て | 未：取れていない 010 若松・030 船橋芝山（画像 PDF）・035 船橋北・055 柏・068 関宿・069 我孫子・100 長生、一部だけ 015・051・054・062・103・104・定15・通017、087 小見川（画像 PDF） | — |

## フォルダ

| 場所 | 中身 | git |
|---|---|---|
| `scripts/` | 取得・突き合わせ・判定の確認・集計・ページ作成のスクリプト（番号順に実行） | 入れる |
| `processed/public/` | **公開用の表**：校則の判定（`rules_values.csv`）、進路の数字（`career_values.csv`）、学校の学び・校風のタグ（`school_tags.csv`）。値と根拠の場所（ファイル・ページ・URL）だけで、原文の抜粋は入れない（`scripts/26_make_public.py` で作る）。**チームの「校則データ項目定義書」（18項目）の形の AI 下書き**：`kousoku_items_ai_draft.csv`（作業表と同じ列・136行、人の確認前。`scripts/27_team_format.py`、変換の決まりと読み合わせのメモは [`reports/team_format_mapping.md`](reports/team_format_mapping.md)） | 入れる |
| `processed/`（そのほか） | 学校番号・学校コード・URL・取得結果・集計・変数の表 | 入れる |
| `processed/coded/`・`career/`・`profile/`・`pilot/ai/`・`pilot/sonnet/`・`rules_long.csv`、`codebook_guide.md` | AI の判定・抽出の結果（**原文の抜粋つき**） | **入れない**（`.gitignore`） |
| `raw/` | 取得したページ・PDF・本文・API の返り値そのまま | **入れない**（`.gitignore`） |
| `reports/` | 分析のまとめとページ（原文の抜粋は入れない） | 入れる |

**原文を入れない理由**：チームのルール（[`../../dataset/README.md`](../../dataset/README.md)）で、校則の本文は無断転載禁止のため「値と根拠の場所だけを書き、本文は書かない」。県の資料（ガイドブック・3つの方針・入試の資料）も無断の複製・転用は禁止のため、数値と AI の要約だけにしている。

**手元だけのデータの控え**：`raw/` と抜粋つきの結果をまとめた zip（2026-12-03、約309MB）をリポジトリの外に置いている（tmzwx4a-hub の手元。チームの非公開の場所にも置く予定）。ほかの人が作り直すときは、下の手順で取得し直し、AI の判定は `scripts/coding_prompt.md`・`career_prompt.md`・`profile_prompt.md` に沿って流し直す。

## 実行（このフォルダで）

```
python -I scripts/01_fetch_chiba_list.py   # 県の一覧 → processed/chiba_list.csv
python -I scripts/02_fetch_teraren.py      # teraren → raw/teraren_chiba_<日付>.json
python -I scripts/03_match_codes.py        # 突き合わせ → processed/school_codes.csv
python -I scripts/04_fetch_rule_pages.py   # 各校のページ → raw/pages/, raw/pdfs/, processed/fetch_status.csv
python -I -X utf8 scripts/05_extract_text.py   # 学校ごとのテキスト → raw/text/, processed/text_status.csv（pypdf が要る）
python -I -X utf8 scripts/06_topic_coverage.py # 話題ごとの出現校数 → processed/topic_coverage.csv
# （AI 判定：scripts/coding_prompt.md に沿って processed/coded/ に書く）
python -I -X utf8 scripts/09_validate.py --all   # 判定が項目表どおりか確かめる
python -I -X utf8 scripts/10_build_tables.py     # 判定 → rules_long / rules_wide / schools_doc
python -I -X utf8 scripts/12_geocode.py          # 学校の住所 → 緯度経度（国土地理院の住所検索 API）→ processed/school_locations.csv
python -I -X utf8 scripts/13_access.py           # 最寄り駅までの距離・近くのバス停／路線 → processed/school_access.csv
python -I -X utf8 scripts/11_build_dashboard.py  # 表 → reports/dashboard.html（地図つき。地図の表示にはネット接続が要る）
```

```
python -I -X utf8 scripts/14_join_variables.py   # 入試（R5〜R8）・市町村・駅の乗降客数 → processed/school_variables.csv
python -I -X utf8 scripts/15_scan_effects.py     # 規定の値 × 変数を総当たりで比べる → processed/analysis_effects.csv
python -I -X utf8 scripts/16_designations.py     # 県教委「３つの方針」一覧から進学指導重点校などの指定 → processed/school_designations.csv
python -I -X utf8 scripts/17_fetch_career.py     # 各校サイトの進路のページ・PDF → raw/career/, raw/career_text/, processed/career_fetch_status.csv
# （AI 抽出：scripts/career_prompt.md に沿って processed/career/ に書く）
python -I -X utf8 scripts/18_validate_career.py --all   # 抽出した進路の数字を確かめる
python -I -X utf8 scripts/19_career_table.py     # 進路の指標（大学進学率・就職率・国公立合格／100人）→ processed/school_career.csv
python -I -X utf8 scripts/20_insights.py         # 指標ごとに学校を分けて総当たりで比べる → processed/insights.csv, reports/insights.html
python -I -X utf8 scripts/21_codebook_examples.py  # 項目表の各値に実例をつけた手引き → codebook_guide.md
python -I -X utf8 scripts/22_school_profiles.py  # 校則の地図・型・学校ごとの特色 → reports/schools.html, processed/school_profiles.csv（numpy が要る）
```

```
python -I -X utf8 scripts/23_school_texts.py     # ガイドブック（R6.7）と「３つの方針」から学校ごとの紹介文 → raw/profile_text/
# （AI タグ付け：scripts/profile_prompt.md に沿って processed/profile/ に書く）
python -I -X utf8 scripts/24_validate_profile.py --all  # タグと根拠を確かめる
python -I -X utf8 scripts/25_finder_data.py      # 試作サービス「高校さがし 千葉」→ reports/finder.html
```

`23_school_texts.py` の前に、県立高校ガイドブック https://www.pref.chiba.lg.jp/kyouiku/seisaku/highschool-navi/guidebook/documents/r06-guidebook-07.pdf 〜 -12.pdf（全日制の学校紹介）を `raw/guidebook/` に置く（2026-11-29 取得）。

見るページ：[`reports/finder.html`](reports/finder.html)（**高校さがし 千葉**：学び・校風・進路・通いやすさから探す。校則は補足。試作）、[`reports/app.html`](reports/app.html)（校則ナビ：こんな学生なら・横に並べて比べる。試作）、[`reports/schools.html`](reports/schools.html)（学校ごと）、[`reports/insights.html`](reports/insights.html)（自動インサイト）、[`reports/dashboard.html`](reports/dashboard.html)（地図・散布図・一覧）、[`reports/analysis.md`](reports/analysis.md)（分析のまとめ）。

`16_designations.py` の前に、https://www.pref.chiba.lg.jp/kyouiku/seisaku/miryoku/koukou/documents/202212-school-policy.pdf を `raw/policy/` に置く（2026-11-29 取得）。

分析の結果は [`reports/analysis.md`](reports/analysis.md)。

`14_join_variables.py` の前に置くもの（2026-11-28 取得）：県教委「一般入学者選抜等 志願者確定数一覧」を `raw/admissions/r{5,6,7,8}kakuteiippan.pdf` として（R8 https://www.pref.chiba.lg.jp/kyouiku/shidou/nyuushi/koukou/r8/documents/r8kakuteiippan.pdf 、R7 https://www.pref.chiba.lg.jp/kyouiku/shidou/press/2024/koukou/documents/r7kakuippan.pdf 、R6 https://www.pref.chiba.lg.jp/kyouiku/shidou/press/2023/koukou/documents/r60216ippan.pdf 、R5 https://www.pref.chiba.lg.jp/kyouiku/shidou/press/2022/koukou/documents/ippan.pdf 。R4 以前は県のサイトに見当たらない）、統計センター SSDSE-A-2026 https://www.nstac.go.jp/files/SSDSE-A-2026.csv → `raw/municipal/`、国土数値情報 駅別乗降客数 https://nlftp.mlit.go.jp/ksj/gml/data/S12/S12-24/S12-24_GML.zip → `raw/geo/S12-24_GML/` に展開。

`13_access.py` の前に、国土数値情報を `raw/geo/` に置いて展開する：鉄道 https://nlftp.mlit.go.jp/ksj/gml/data/N02/N02-24/N02-24_GML.zip 、バス停留所（千葉県）https://nlftp.mlit.go.jp/ksj/gml/data/P11/P11-22/P11-22_12_GML.zip （2026-11-28 取得）。

手で見つけた出典（`processed/manual_sources.csv`）の PDF は `raw/extra/` に手で置く（取り方は同じ CSV の `how_found`）。

`raw/` は git に入らないので、別の人が使うときは上を流し直す（取得日が変わる）。

## 出典・ライセンス

| データ | URL | 取得日 | 利用条件 |
|---|---|---|---|
| 千葉県「県立高等学校及び県立中学校における校則（生徒指導規程）一覧」（更新日 2026-11-26） | https://www.pref.chiba.lg.jp/kyouiku/jisei/seitoshidou/kousoku/ichiran.html | 2026-11-28 | 県サイトの「リンク・著作権・プライバシー・免責事項等」（https://www.pref.chiba.lg.jp/homepage/about-site/link.html）**要確認** |
| 各校の校則ページ（県の一覧のリンク先） | `processed/school_codes.csv` の `rule_url` | 2026-11-28 | 各校サイトの条件**要確認**。本文は再配布しない（項目化した事実・短い抜粋・URL だけ出す） |
| 国土地理院 住所検索 API（学校の緯度経度）・地理院タイル（地図） | https://msearch.gsi.go.jp/address-search/AddressSearch 、https://maps.gsi.go.jp/development/ichiran.html | 2026-11-28 | 国土地理院コンテンツ利用規約（出典の明示） |
| 国土数値情報 鉄道（N02-24）・バス停留所（P11-22 千葉県） | https://nlftp.mlit.go.jp/ksj/ | 2026-11-28 | 国土数値情報の利用規約（出典の明示。「国土数値情報（鉄道データ）（国土交通省）を加工して作成」など） |
| 千葉県教委「令和8年度 千葉県公立高等学校入学者選抜 一般入学者選抜等 志願者確定数一覧」 | https://www.pref.chiba.lg.jp/kyouiku/shidou/nyuushi/koukou/r8/r8kakuteiitiran.html | 2026-11-28 | 県サイトの利用条件 **要確認** |
| 独立行政法人統計センター 教育用標準データセット SSDSE-A-2026（市区町村） | https://www.nstac.go.jp/use/literacy/ssdse/ | 2026-11-28 | 統計センターの利用規約（出典の明示）**要確認** |
| 国土数値情報 駅別乗降客数（S12-24） | https://nlftp.mlit.go.jp/ksj/ | 2026-11-28 | 国土数値情報の利用規約（出典の明示） |
| School Info Japan（文科省 学校コード・総務省 地方公共団体コードの再配布） | https://school.teraren.com/ | 2026-11-28 | CC BY-SA 4.0（フッター・robots.txt・OpenAPI）。説明ページは「出典の明記のみ」とあり食い違う。**表示継承がかかる前提で扱う** |

## 分かっていること・注意

- 県の一覧の番号は県独自の学校番号（001〜121、定01〜16、通017、中01〜02）。001〜121 のうち 017 と 050 は一覧に無い
- 定時制・通信制は全日制と同じ学校の別の課程なので、学校コードは全日制と同じ（多対1）。項目化は課程ごとに分けて持つ
- teraren に緯度・経度は無い。地図に載せるなら国土数値情報（学校）などを別に紐づける
- 県の一覧のリンクには、校則のページではなく学校サイトのトップに飛ぶものがある（9件）。ただしトップにも校則の PDF へのリンクがあり、ほとんど取れた。`fetch_status.csv` の `needs_check` で拾い、手で確かめる
- 校則の本文は、ページの文章より **PDF の添付**（学校生活の心得・生徒手帳・生徒指導規程など）が中心。学校サイト（chiba-c.ed.jp の CMS）の添付は `.../wysiwyg/file/download/<n>/<id>` という URL で、拡張子はリンク文字の方に付く
- 097 東金商業：学校サイトのページからは校則へのリンクが外れているが、PDF 本体（校内規程集 令和5年4月版「生徒の心得」）は今も公開されている。kousoku.org が出典に挙げていた学校サイトのページ（現在404）を Wayback Machine で開いて見つけた（`manual_sources.csv`）。なお School Rules Database（https://www.schoolrulesdb.com/item.php?school_id=D112210000636 、2025-10-26 取得とある）の東金商業のページの本文は、**東金高校（096）の「生徒指導規定」「生徒心得について」と同じ文章**（手元の 096_1.pdf・096_2.pdf と照合）で、東金商業の校則としては使えない
- 定04 船橋（定時制）：新サイトの「校内規定」ページは空。旧ドメイン（www.chiba-c.ed.jp/funako/nightcourse/）に R7 の生徒心得 PDF が今も公開されている（Wayback の一覧で発見）。旧ドメインに校則が残っている学校がほかにもある可能性がある
- 校則を集めている先行サイト：kousoku.org（NPO法人 Change of Perspective。情報公開請求で開示された 2021年度の校則の整理版。千葉県 115校。学校コードを URL に使う。出典に学校サイトの URL を載せている）、School Rules Database（個人。東京都・千葉県）。どちらも API・CSV なし、再利用の許諾なし → 本文は使わず、出典 URL の手がかりと照合にだけ使う
- 校則らしい添付の判定は、リンク文字の語（校則・規程・心得・生徒手帳 など）で行っている。運転免許の規定など関連する PDF も混じるので、項目化の前に `attachments.csv` で選ぶ
