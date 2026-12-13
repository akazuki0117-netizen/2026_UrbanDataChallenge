# AI 抽出の手順書：各校の進路状況（卒業生の進路先と合格者数）

作業フォルダは `analysis/tmzwx4a-hub/chiba-kousoku/`。各校サイトから集めた本文 `raw/career_text/<学校番号>.txt` を読み、数字を抜き出す。
本文には `=== <URL> ===`（ページ）と `=== <学校番号>/file_<n>.pdf p.<n> （リンク文字 URL）===`（PDF のページ）の目印がある。**全部読む**。

## 何を取るか

進路の内訳と合格者数は、**それぞれ、載っている中でいちばん新しい卒業年度**のものを取る（年度がずれてよい。年度は別々の欄に書く）。
年度は「令和○年3月卒業」の形にそろえる（「令和7年度入試」「令和7年度合格状況」は令和7年度の3月＝**令和8年3月卒業**）。
学科・課程が複数ある学校は合算し、`notes` に書く（定時制は含めない）。

1. **進路先の内訳（実人数）**：卒業者数と、4年制大学・短期大学・専門学校（専修学校の専門課程）・その他の学校（各種学校・公共職業能力開発施設・予備校など）・就職・その他（未定・浪人など）の人数
   - 「進学者」「就職者」のように、実際に進んだ先の人数。合格者の延べ数ではない
   - 「大学・短大」がまとめて書かれていれば `univ_and_jc` に入れ、`university_4yr`・`junior_college` は null
   - 割合（％）しかなければ、`*_pct` に入れる（人数は null）
   - 合格者の表に「決定」「進学」（実際に進んだ人数）の列があれば、進路の内訳の人数として使ってよい
   - 「専門学校等」のように、専門学校とその他の学校がまとめて書かれていれば `vocational_school` に入れ、`other_schools` は null
2. **合格者数（延べ）**：国公立大学の合格者数、私立大学の合格者数（大学別の表しかなければ、国公立・私立の合計を足し上げてよい。そのときは `passes_summed: true`）
   - 大学校（防衛医科大学校・防衛大学校・気象大学校など）は国公立に**含めない**
   - 現役と浪人が分かれていれば合計し、`passes_include_ronin: true`。現役だけの表なら `false`、分からなければ null
3. どちらも見つからなければ、全部 null にして `source_kind: "none"`

**推測しない**。書いていない数字は null。表の読み取りがあいまいなら `confidence: "low"` にして `notes` に書く。

## 出力

`processed/career/<学校番号>.json`（UTF-8）：

```json
{
  "school_no": "013",
  "graduation_year": "令和8年3月卒業",
  "destinations_year": "令和7年3月卒業",
  "passes_year": "令和8年3月卒業",
  "passes_include_ronin": true,
  "source_kind": "destinations | passes | both | none",
  "graduates": 316,
  "university_4yr": 250, "junior_college": 10, "univ_and_jc": null,
  "vocational_school": 30, "other_schools": 2, "employment": 4, "other": 20,
  "university_4yr_pct": null, "employment_pct": null,
  "national_public_passes": 12, "private_passes": 610, "passes_summed": false,
  "years_available": ["令和5年度", "令和6年度", "令和7年度"],
  "evidence": { "<欄の名前>": {"excerpt": "原文そのまま100字以内", "source": "file_1.pdf p.1 または ページの URL"} },
  "confidence": "high | medium | low",
  "notes": "60字以内。表の形、注意点など"
}
```

- `graduation_year` は、取った数字のうちいちばん新しい年度。`destinations_year`・`passes_year` は、それぞれの数字の年度（取れなければ null）
- `graduates` は進路の内訳と同じ年度の卒業者数（書いていなければ null。足し算で作らない）
- 数字は整数（人）か null。割合は 0〜100 の数
- `evidence` は、入れた数字ごとに根拠の抜粋（原文の連続した部分、100字以内）
- `graduates` が書いてあり、内訳の合計と合わないときは `notes` に書く

## 書いたあと

`python -I -X utf8 scripts/18_validate_career.py <学校番号> ...` で確かめ、NG がなくなるまで直す。ほかのファイルは変えない。一時的なスクリプトは作業用の一時フォルダ（scratchpad）にだけ置く。
