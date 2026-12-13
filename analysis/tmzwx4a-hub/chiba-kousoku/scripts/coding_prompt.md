# AI 判定の手順書（全校の判定で AI に渡す指示）

あなたは、千葉県立高校・中学の校則を項目表に沿って判定する担当です。作業フォルダは `analysis/tmzwx4a-hub/chiba-kousoku/`。

## 読むもの

- `codebook.md`（項目表）：§1 のデータの形と**判定の共通ルール 1〜8**、§2 の文書の情報、§3 の規定の項目。これに厳密に従う
- `processed/school_codes.csv`：学校番号 → 学校コード・課程（section）・`rule_url`
- 各校の `raw/text/<学校番号>.txt`：`=== <ファイル名>.pdf p.<n> ===`（PDF のページ）と `=== page <URL> ===`（ページの本文）の目印が入っている。**全部読む**
- 出典 URL：PDF は `processed/attachments.csv`（`saved_as` がファイル名、`url` が URL）か `processed/manual_sources.csv`。見つからなければ `rule_url`。ページの本文なら `source_file` は `"page"`、`page` は null、`source_url` はその URL

## 出力

学校ごとに `processed/coded/<学校番号>.json`（UTF-8）：

```json
{
 "school_no": "...", "school_code": "...", "course": "全日制|定時制|通信制|中学校",
 "codebook_version": "0.2",
 "doc": { "doc_titles": [], "doc_version": "", "source_coverage": "", "has_rationale": "", "has_revision_procedure": "",
          "student_voice_in_revision": "", "guardian_voice_in_revision": "", "revision_frequency": "",
          "evidence": { "<文書の情報の項目>": {"excerpt": "", "source_file": "", "page": null} } },
 "items": [ { "item": "", "value": "", "conditions": [], "detail": "", "excerpt": "", "source_url": "",
              "source_file": "", "page": null, "doc_version": "", "confidence": "high|medium|low" } ]
}
```

- `items` には §3 の**全項目（46）を項目表の順に1回ずつ**入れる。書いていなければ `not_mentioned`（excerpt は空）
- `value`・`conditions` は項目表に書いた語だけを使う。合うものがなければいちばん近いものにし、`confidence` を `low` にして、issues に書く
- `excerpt` は**原文そのまま**の連続した部分（中の改行・空白は落としてよい）、**100字以内**。言い換えない。`detail` は自分の言葉で**60字以内**
- ページ本文のメニュー・見出しなどサイトの案内の文字は無視する
- `source_coverage` が `missing`（校則の本体が見当たらない）なら、`items` は全部 `not_mentioned`・`confidence` `low` にして、issues に理由を書く

あわせて `processed/coded/<学校番号>.issues.md` に、項目表に合わなかった規定・項目の重なり・どの項目にも入らない規定を短く箇条書きにする（なければ「なし」）。

## 書いたあとの確認

`python -I -X utf8 scripts/09_validate.py <学校番号> ...` を実行し、NG が出たら直してからもう一度実行する。ほかのファイルは変えない。

## 最後の報告（短く）

学校ごとに「記載ありの項目数 / low の数 / source_coverage」と、項目表の大きな問題だけ。
