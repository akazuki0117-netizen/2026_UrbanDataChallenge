# 校則の項目表（コードブック） v0.2

- 作成日：2026-11-28（v0.2：AI による10校の試行を受けて直した。変更点は末尾の更新履歴）
- 状態：**試行中**（人が3校を判定し、AI との一致率を見てから確定する）
- 各値に「実際にどう書いてあったらその値になったか」の例をつけた手引き：`codebook_guide.md`（原文の抜粋を含むので**手元だけ**。`scripts/21_codebook_examples.py` で作り直せる）
- 用途：学校データ API の土台（[`../school-data-notes.md`](../school-data-notes.md) 7章）。用途を決め打ちせず広く取り、出典・抜粋つきで配る
- 値の細かさ：最初から細かく取る（比べやすさ優先。判定のぶれは試行と一致率で確かめる）
- 項目の選び方：`processed/topic_coverage.csv`（話題ごとに何校の校則に出てくるかの粗い集計、分母137校）で多い話題を中心にし、少なくても社会的に注目される話題（下着の色、地毛証明、性の多様性、ルールメイキング）を加えた。表の「出現」はその集計の割合（語が出てくるだけで、中身は見ていない）

---

## 1. 1件のデータの形

校則は「学校 × 課程 × 項目」の縦長の表で持つ。1行＝1項目の判定。

```json
{
  "school_code": "D112210000636",
  "school_no": "097",
  "course": "全日制",
  "item": "part_time_job",
  "value": "permission",
  "conditions": ["economic_reason", "grade_limit", "exam_period_ban"],
  "detail": "平日・第1学年1学期は原則禁止。経済的理由などで校長が許可",
  "excerpt": "（根拠となる原文の短い抜粋。手元のデータにだけ置き、公開する表には入れない）",
  "source_url": "https://...",
  "source_file": "097_東金商業生徒心得.pdf",
  "page": 4,
  "doc_version": "令和5年4月版",
  "retrieved_at": "2026-11-28",
  "coder": "ai:claude",
  "confidence": "high"
}
```

| 欄 | 中身 |
|---|---|
| `value` | 下の各項目の値から1つ。共通の値：`not_mentioned`（記載なし）、`unclear`（記載はあるが判定できない） |
| `conditions` | 条件の種類（複数可）。各項目の「条件」の語から選ぶ |
| `detail` | 条件・例外の要約（自分の言葉で。60字以内） |
| `excerpt` | 根拠の**短い抜粋**（100字以内、原文のまま）。判定の確認用に**手元のデータにだけ**置く。リポジトリ（public）には入れない（チームのルール：校則の本文は書かず、値と根拠の場所だけ）。公開用の表は `processed/public/rules_values.csv` |
| `source_url` / `source_file` / `page` | どの文書の何ページか |
| `doc_version` | 文書に書かれた版・改訂日（「令和7年5月15日改訂」など）。本文になく、ファイル名・リンク文字にだけあるときはそれを使い、末尾に「（ファイル名）」と付ける。どこにもなければ空 |
| `coder` / `confidence` | 誰が判定したか（`ai:<モデル>` / `human:<GitHub名>`）、確からしさ（high / medium / low） |

### 判定の共通ルール

1. **書いてあることだけで判定する**。推測しない。書いていなければ `not_mentioned`
2. **「華美でないもの」「高校生らしい」など、基準があいまいな規定**は、項目に `vague` の値があればそれを使う。あいまいさ自体を記録する（研究にも使う）
3. 原則と例外があるときは、**例外の通り方を `value`** にし、例外の条件を `conditions` と `detail` に書く
   - 「原則禁止、ただし許可すれば可」→ `permission`、「原則禁止、ただし届け出れば可」→ `notification`、例外なしの禁止だけ → `banned`
4. **1つの規定が複数の観点に当たる**とき（靴の色と形、免許の「届出制」と「3年から」など）は、いちばん強い制限を `value` にし、残りを `conditions` に入れる。値は1つだけ
5. 同じ学校で文書が複数あり食い違うときは、**新しい版**を使い、`detail` に食い違いを書く。同じ版の中で食い違うときは、**規程（細かい定め）を心得（心構え）より優先**する
6. 定時制・通信制は全日制と別に判定する（同じ学校コードでも `course` で分ける）
7. **項目が重なるとき**は、より狭い項目に入れる（スマホの預かり → `smartphone` の条件 `confiscation`。`belongings_check` は持ち物全般の検査だけ。SNS の禁止事項 → `sns`。`special_guidance` は特別指導の対象が列挙されているかだけを見る）。1つの規定が2つの項目にそのまま当たるとき（原付と自動車の免許を1つの届出で定めているなど）は、両方に同じ判定を入れる
8. **原文が取れていない**とき（文書が見つからない、文字のない PDF）は、`not_mentioned` にせず、文書の情報の `source_coverage` を `partial` / `missing` にする。`missing` の学校は判定しない

---

## 2. 文書の情報（学校×課程ごとに1件）

| 項目 | 値 |
|---|---|
| `doc_titles` | 文書名の一覧（生徒心得、生徒指導規程、校内規程集 など） |
| `doc_version` | いちばん新しい改訂日・版 |
| `source_coverage` | 原文がそろっているか：`complete`（校則の本体が取れている）/ `partial`（一部だけ。改訂のお知らせだけ、など）/ `missing`（取れていない） |
| `has_rationale` | 規定の**目的・背景・理由**が書いてあるか：`per_rule`（規定ごとに書いてある）/ `per_chapter`（頭髪・服装など章や分野ごとに書いてある）/ `overall`（全体の目的だけ）/ `none`。生徒指導提要（2022年改訂）が求めている点 |
| `has_revision_procedure` | **見直しの手続き**が書いてあるか：`detailed`（誰が・いつ・どう決めるか）/ `mentioned`（見直す旨だけ）/ `none`。改訂の記録（「令和○年に改訂」）や生徒会会則の改正手続きだけでは数えない |
| `student_voice_in_revision` | 見直しに**生徒が関わる**と手続きとして書いてあるか：`student_council`（生徒会・生徒総会が発議・協議）/ `opinion_hearing`（生徒の意見を聞く）/ `record_only`（手続きの定めはないが、生徒が関わって改訂した記録がある。全校投票で変えた、など）/ `none` |
| `guardian_voice_in_revision` | 保護者の意見を聞くと書いてあるか：`yes` / `none` |
| `revision_frequency` | 見直しの頻度：`annual`（毎年度）/ `as_needed`（必要に応じて）/ `none` |

---

## 3. 規定の項目

### 3-1. 頭髪

| item | 内容 | 出現 | 値 | 条件の語 |
|---|---|---|---|---|
| `hair_color` | 染色・脱色 | 69% | `banned` 禁止 / `permission` 許可制・届出制 / `allowed` 認める / `vague`（「自然な髪」など）/ `not_mentioned` | `natural_hair_exception`（地毛は例外） |
| `hair_perm` | パーマ | 65% | `banned` / `permission` / `allowed` / `vague` / `not_mentioned` | `natural_hair_exception` |
| `hairstyle_specific` | ツーブロック・そり込みなど特定の髪型 | 18% | `banned_named`（髪型の名前を挙げて禁止）/ `vague`（「極端な髪型は禁止」「端正な髪型にする」など）/ `not_mentioned` | — |
| `hair_length` | 髪の長さ・前髪・結ぶ決まり | — | `specified`（「肩にかかる髪は結ぶ」「前髪は眉まで」など）/ `vague`（「清潔な長さ」など）/ `not_mentioned` | `gender_specific`（男女で違う） |
| `hair_extension` | エクステ・ウィッグ | 20% | `banned` / `allowed` / `not_mentioned` | `medical_exception` |
| `natural_hair_proof` | 地毛の証明・届出 | 1% | `required`（届出・証明が必要）/ `optional`（申し出れば配慮）/ `not_required`（証明を求めないと明記）/ `not_mentioned` | — |
| `hair_accessory` | 髪留め・ヘアゴムの色や形 | — | `color_specified`（色を指定）/ `vague`（華美でないもの）/ `not_mentioned` | — |

### 3-2. 身だしなみ

| item | 内容 | 出現 | 値 | 条件の語 |
|---|---|---|---|---|
| `makeup` | 化粧 | 67% | `banned` / `partial`（色付きリップのみ可など）/ `allowed` / `not_mentioned` | `medical_exception`（日焼け止め・薬用は可など） |
| `piercing` | ピアス・イヤリング | 70% | `banned` / `allowed` / `not_mentioned` | — |
| `accessory` | ネックレス・指輪などの装飾品 | 70% | `banned` / `vague` / `allowed` / `not_mentioned` | `religious_exception` |
| `nail` | マニキュア・付け爪 | 36% | `banned` / `allowed` / `not_mentioned` | — |
| `eyebrow` | 眉の手入れ | 16% | `banned`（剃る・細くするのを禁止）/ `vague` / `not_mentioned` | — |
| `body_modification` | タトゥー・カラーコンタクト | — | `banned` / `not_mentioned` | `medical_exception` |

### 3-3. 服装

| item | 内容 | 出現 | 値 | 条件の語 |
|---|---|---|---|---|
| `uniform` | 制服 | 85% | `required`（登下校・校内で着用）/ `school_only`（校内のみ）/ `optional`（私服可）/ `none`（制服がないと明記）/ `not_mentioned`（制服について何も書いていない。定時制で多い） | `event_exception` |
| `uniform_choice` | スラックス・スカート、ネクタイ・リボンの選択 | 61% | `free_choice`（性別を問わず選べると明記）/ `by_request`（申し出で選べる）/ `female_slacks_only`（女子がスラックスを選べる、とだけ書いてある）/ `listed_no_rule`（両方を挙げるだけで、誰が選べるかは書いていない）/ `gender_fixed`（性別で決まる）/ `not_mentioned` | — |
| `skirt_length` | スカート丈 | 46% | `numeric`（「膝頭から○cm」など数字の基準）/ `knee`（膝が隠れる程度など）/ `vague` / `alteration_only`（丈の基準はなく、切る・折る・改造を禁止するだけ）/ `not_mentioned` | `no_rolling`（腰で折るのを禁止） |
| `sweater` | セーター・カーディガン・ベスト | — | `color_specified` / `designated`（学校指定のもの）/ `vague` / `free` / `not_mentioned` | `season_limit` / `outer_banned`（ブレザーの上に着ない） |
| `underwear_color` | 下着・インナーの色 | 6% | `color_specified`（白など）/ `visible_only`（透けない・見えないもの）/ `not_mentioned` | — |
| `socks` | 靴下 | 62% | `color_specified` / `vague` / `free` / `not_mentioned` | `length_specified` |
| `shoes` | 靴（形と色の両方を決めていれば形の方を値にし、条件に色も入れる） | 72% | `type_specified`（ローファー指定など、形まで決める）/ `color_specified`（色だけ決める）/ `vague` / `free` / `not_mentioned` | `color_too` / `indoor_shoes`（上履きの指定） |
| `bag` | カバン | — | `designated`（学校指定）/ `color_specified` / `vague` / `free` / `not_mentioned` | — |
| `outerwear` | コート・防寒着 | 72% | `color_specified` / `vague` / `free` / `banned_indoor`（校内で脱ぐ）/ `not_mentioned` | `season_limit` |
| `summer_wear` | 夏の軽装・ポロシャツ | 72% | `period_specified`（期間を決めて軽装可）/ `flexible`（暑さに応じて自由）/ `not_mentioned` | — |
| `sportswear_commute` | ジャージ・体操着での登下校 | 29% | `banned` / `permission` / `allowed` / `not_mentioned` | `club_exception` |
| `heat_measures` | 暑さ対策（日傘・帽子・水筒など） | 22% | `explicitly_allowed`（認めると明記）/ `not_mentioned` | — |

### 3-4. 持ち物

| item | 内容 | 出現 | 値 | 条件の語 |
|---|---|---|---|---|
| `smartphone` | スマホ・携帯電話 | 57% | `banned`（持ち込み禁止）/ `permission`（許可・届出で持ち込み）/ `off_on_campus`（校内では電源を切る・使用禁止）/ `class_only`（授業中のみ禁止）/ `allowed` / `not_mentioned` | `confiscation`（違反すると預かる） |
| `unnecessary_items` | 不要物・貴重品 | 45% | `banned` / `vague` / `not_mentioned` | — |
| `belongings_check` | 持ち物全般の検査（スマホの預かりは `smartphone` に入れる） | 42% | `stated`（行うと明記）/ `not_mentioned` | — |

### 3-5. 校外での生活

| item | 内容 | 出現 | 値 | 条件の語 |
|---|---|---|---|---|
| `part_time_job` | アルバイト | 77% | `banned` / `permission`（許可制）/ `notification`（届出制）/ `allowed` / `not_mentioned` | `economic_reason` / `grade_limit` / `grade_requirement`（成績の条件）/ `exam_period_ban` / `hours_limit` / `workplace_limit` / `vacation_only` / `guardian_consent` |
| `motorbike_license` | 原付・二輪の免許取得 | 75% | `banned` / `permission` / `notification` / `allowed` / `not_mentioned` | `grade_limit` / `age_limit`（満16歳から など）/ `guardian_consent` / `safety_course` / `no_passenger`（同乗の禁止） |
| `motorbike_commute` | 原付・二輪での通学 | — | `banned` / `permission` / `allowed` / `not_mentioned` | `distance` |
| `car_license` | 自動車の免許取得 | 46% | `banned` / `permission`（許可制）/ `notification`（届出制）/ `allowed` / `not_mentioned` | `after_career_decision`（進路決定後）/ `grade_limit`（3年の一定時期以降 など）/ `no_absence`（そのために休まない）/ `guardian_consent` |
| `car_commute` | 自動車での通学（定時制など） | — | `banned` / `permission` / `allowed` / `not_mentioned` | — |
| `bicycle_commute` | 自転車通学 | 82% | `permission`（許可・届出・ステッカー）/ `allowed` / `banned` / `not_mentioned` | `insurance_required` / `helmet` |
| `helmet` | 自転車のヘルメット（バイクのヘルメットは法律上の義務なので取らない） | 42% | `required` / `recommended` / `not_mentioned` | — |
| `curfew_overnight` | 外泊・旅行・夜の外出 | 74% | `night_banned`（夜の外出を禁止）/ `permission` / `notification` / `time_specified`（帰宅時刻を指定）/ `not_mentioned` | `guardian_consent`（保護者の承諾）/ `school_permission`（学校の許可） |
| `restricted_places` | ゲームセンター・カラオケなど | 28% | `banned` / `time_limited` / `vague`（「好ましくない場所」）/ `not_mentioned` | `guardian_accompanied` |
| `sns` | SNS・インターネット | 55% | `rules_stated`（書き込みの禁止事項などを明記）/ `vague`（節度を持って など）/ `not_mentioned` | — |
| `political_activity` | 選挙運動・政治的活動 | 21% | `banned_on_campus`（校内・授業・部活での活動を禁止）/ `notification`（校外の活動は届出）/ `restricted`（学業に支障のない範囲で）/ `allowed` / `not_mentioned` | `off_campus_allowed` |
| `dating` | 異性交際 | 12% | `restricted`（制限・届出）/ `vague`（節度ある交際など）/ `not_mentioned` | — |

### 3-6. 学校生活

| item | 内容 | 出現 | 値 | 条件の語 |
|---|---|---|---|---|
| `leaving_campus` | 在校中の外出 | 75% | `permission` / `banned` / `not_mentioned` | — |
| `postings_meetings` | 掲示・集会・印刷物の配布 | 60% | `permission`（許可制）/ `notification` / `not_mentioned` | — |
| `exam_club_restriction` | 考査前の部活動停止・下校時刻 | — | `specified`（考査前○日は部活動停止、下校は○時 など）/ `not_mentioned` | — |
| `special_guidance` | 特別指導（謹慎など） | 64% | `criteria_listed`（対象の行為を列挙）/ `mentioned`（あると書くだけ、または細則が非公開）/ `not_mentioned` | — |

### 3-7. 配慮・多様性

| item | 内容 | 出現 | 値 | 条件の語 |
|---|---|---|---|---|
| `gender_diversity` | 性の多様性への配慮 | 3% | `explicit`（性自認などに触れて配慮を明記）/ `gender_neutral_rules`（制服などの男女の区別をなくしたと明記。理由は書いていない）/ `implicit`（「事情がある場合は相談」など）/ `not_mentioned` | — |
| `individual_consideration` | 健康・宗教・家庭の事情への配慮 | — | `explicit`（事情の種類を挙げて配慮を明記）/ `implicit`（「特別な事情がある場合は相談」など）/ `not_mentioned` | `medical` / `religious` / `economic` |

---

## 4. 試すときに確かめること

- 10校（全日制8・定時制1・中学1）を AI が判定し、そのうち3校（001 千葉・097 東金商業・025 実籾。短い・中くらい・長い校則から1校ずつ）を人も判定する
- 値が足りない・重なっている項目、`unclear` が多い項目を直す
- 項目ごとに人と AI の一致率を出す（kentakodama99 さんの [`codebook.md`](../../kentakodama99/hakkason_app_analyse/codebook.md)・[`agreement.json`](../../kentakodama99/hakkason_app_analyse/data/agreement.json) と同じやり方）
- `excerpt` が100字以内で、原文と一致しているかを機械で確かめる

## 更新履歴

| 日付 | 版 | 変更 |
|---|---|---|
| 2026-11-28 | v0.1 | 叩き台を作った（用途：学校データ API の土台、値：細かく） |
| 2026-11-28 | v0.2 | AI による10校の試行（`processed/pilot/ai/`）で見つかった問題を直した。**共通ルール**：例外が届出なら `notification`／許可なら `permission`、複数の観点は強い方を値・残りを条件、規程を心得より優先、項目が重なるときの入れ先、原文が取れていないときは `source_coverage` で記録。**文書の情報**：`source_coverage` を追加、`has_rationale` に `per_chapter`、`student_voice_in_revision` に `record_only`、見直しの手続きに数えないものを明記。**値の追加**：`natural_hair_proof` に `not_required`、`hairstyle_specific` の `banned_vague` を `vague` に、`uniform_choice` に `female_slacks_only`・`listed_no_rule`、`skirt_length` に `alteration_only`、`car_license` に `permission`（`after_career_decision`・`grade3_only` は条件に移した）、`curfew_overnight` に `night_banned`、`gender_diversity` に `gender_neutral_rules`、`individual_consideration` に `implicit`。**条件の追加**：`guardian_consent`・`age_limit`・`no_passenger`・`school_permission`・`color_too`・`indoor_shoes`。**項目の追加**：`hair_length`・`body_modification`・`sweater`・`bag`・`car_commute`・`exam_club_restriction`（規定40 → 46項目） |
