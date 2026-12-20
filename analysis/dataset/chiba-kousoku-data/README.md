# 千葉県立高校 校則データ（v1.1）

千葉県立高校 121校の校則を、**全校同じ項目・同じ値**にそろえたデータセット。学校ごとに PDF などで公開されている校則を読み、24項目の値と根拠の場所（ページ・条）にした。文部科学省の学校コードで名寄せしてあり、ほかのデータとつなげられる。

- **校則の本文は含まない。** 値と根拠の場所だけ
- **良し悪しは判定しない。** 公開されている校則を、そろえて使える形にするところまで。「高校生らしい」のような書き方は、値 `抽象的な表現のみ` のまま残す
- 作成：2026-12-13（v1.0）、2026-12-20（v1.1：値 `あいまい` を `抽象的な表現のみ` に名前を変えた。中身は同じ）／ チーム cocatrix（UDC2026）

## ファイル

| ファイル | 中身 |
|---|---|
| [`kousoku_items.csv`](kousoku_items.csv) | 本体。1行＝1校×1課程、136行（全日制 119・定時制 16・通信制 1）× 39列。UTF-8（BOM付き） |
| [`kousoku.json`](kousoku.json) | アプリ向け。CSV と同じ中身に、値の区分（`rule_kinds`）、項目の一覧（`items`）、確認済みの外の基準（`criteria`）を足したもの。形は [OpenAPI のたたき台](../../../app/design-drafts/openapi.yaml) |
| [`kousoku_items_schema.csv`](kousoku_items_schema.csv) | 列・値・値の区分の一覧 |
| [`criteria_mapping.csv`](criteria_mapping.csv) | 項目と外の基準（生徒指導提要・県教委の通知・県議会の答弁など）の対応。`verification_status=確認済み` だけを使う |

項目の意味と判定の決まりは [校則データ項目定義書](../../成果物/校則データ項目定義書.md)。

## 列

| まとまり | 列 |
|---|---|
| 学校 | `school_no`（校則一覧の番号。**文字列**で読む：`001`・`定01`・`通017`）、`course`（課程）、`school_code`（文部科学省の学校コード。学校単位なので定時制・通信制は全日制と同じ）、`school_name`、`short_name` |
| 文書 | `list_url`（県の校則一覧に載っている、その学校の掲載先。県の一覧ページそのものではない）、`doc_url`、`doc_title`、`doc_format`、`doc_revised`（文書の改定日）、`checked_on`（読んだ日）、`coverage_status`（`全部`／`一部`／`見つからない`）、`coverage_note`、`link_direct`、`revised_after_notice`（県の通知の後に改定したか） |
| 見直しの手続き | `reason_stated`、`revision_procedure`、`student_voice`、`guardian_voice`、`penalty_stated` |
| 頭髪 | `jige_shomei`（地毛証明）、`hair_dye`、`black_dye`、`hairstyle` |
| 服装・身だしなみ | `underwear_color`、`socks_shoes`、`cold_wear`、`uniform_choice`、`makeup`、`accessories` |
| 生活 | `smartphone`、`part_time_job`、`motorbike`、`club_required`、`off_campus`、`off_campus_kinds`、`political_activity`、`gender_split` |
| 根拠 | `evidence`（項目ごとのページ・条。`項目=場所;…`） |

主キーは `school_no` ＋ `course`。

## 値の読み方（いちばん大事）

| 値 | 意味 |
|---|---|
| `書いていない` | 文書を**全部読んだうえで**、その項目の記述が無い。**「自由」という意味ではない** |
| `なし` / `自由` | 制限が無いことが**書いてある** |
| 空欄（JSON では `null`） | **確かめられない**。文書が見つからない、または一部しか読めず、読めた範囲に無い |
| `抽象的な表現のみ` | 「高校生らしい」「華美でない」など、抽象的な言葉だけで、何がだめか決まらない |

アプリで空欄（null）を「制限なし」と見せない。

## 作り方と、確かさ

1. 県の[校則一覧](https://www.pref.chiba.lg.jp/kyouiku/jisei/seitoshidou/kousoku/ichiran.html)から学校と掲載先を取り、文部科学省の学校コードを付けた
2. 各校の公開文書から、AI で24項目の下書きを作った
3. 下書きを公開文書と照らし合わせ、根拠のページを足し、食い違いを直した（2026-12-06。根拠ページ 1,190 → 1,679、空のセル 494 → 153）
4. 検証スクリプト（`analysis/src/process/chiba_kousoku_validate.py`）で、決まりどおりの値か確かめた：**ERROR 0 件**

**人が全セルを読み直す確認はしていない。** 値は「AI の下書きを公開文書と照らし合わせたもの」として使う（JSON の `reviewed` は全行 `false`）。誤りに気づいたら、作業表を直して版を上げる（v1.1 …）。

作り直すとき：

```
python -I -X utf8 analysis/src/process/chiba_kousoku_release.py --version v1.1
```

正本は作業表 `analysis/dataset/processed/chiba/kousoku_items.csv`（作業した人の名前とメモの列を含む）。このフォルダのファイルは手で直さない。

## 出典と利用条件

- 校則：[千葉県教育委員会 校則一覧](https://www.pref.chiba.lg.jp/kyouiku/jisei/seitoshidou/kousoku/ichiran.html)と各校の掲載先。本文は無断転載禁止のため、値と根拠の場所だけを書いた
- 学校コード：[文部科学省 学校コード](https://www.mext.go.jp/b_menu/toukei/mext_01087.html)（令和7年5月1日時点・確定版）。文部科学省ウェブサイト利用規約（CC BY 4.0 と互換）
- 詳しくは [出典と利用規約](../../成果物/出典と利用規約.md)。このデータセット自体のライセンスは未定
