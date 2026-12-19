# 全国 校則公開状況データ（v0.1）

都道府県の教育委員会が、県立高校の校則の公開をどう扱っているかを、公式資料で確かめて記録したデータです。全国学校台帳（[`national-school-master`](../national-school-master/README.md)）と学校コード（`school_code`）で、ほかのデータとは都道府県コード（`prefecture_code`、2桁の文字列 01〜47）でつながります。

- 作成：2026-12-19 ／ チーム cocatrix（UDC2026）
- 校則の中身（髪型・制服など）は入っていません。**公開の方針・一覧・公表数値と、公開を確かめた学校の記録**だけです
- アプリ（KOSOKU）の全国地図で、県ごとの状況を出すのに使う想定です（`prefecture_kousoku_status.csv` の `status`）

## 範囲・基準日・調べ方

- **対象**：47都道府県の教育委員会の、公立（主に県立）高校の校則の公開に関する方針・一覧・公表数値。学校単位は、公開を確かめた学校の記録だけです。
- **確認日**：すべて 2026-12-18。資料の時点は資料ごとに違うので、各行の列を見てください。
- **調べ方**
  1. 県教委サイトに絞ったウェブ検索で候補を探しました（「校則」「生徒心得」「見直し」「ホームページ」「公開」など）。
  2. 候補の公式ページ・PDF・議会会議録を開いて、本文で確かめました。
  3. 学校単位は、学校の公式サイトのページを開くか、PDF を開いて表示を確かめました。
- **確認済みの基準**：公式の資料を実際に開いて、該当の記述を読んだものだけを確認済みにしています。検索結果の要約や、報道・個人サイトだけのものは候補として扱います。
- **保存していないもの**：校則の本文、PDF、抽出したテキストは保存していません。記録したのは URL と要約だけです。

## ファイルと主キー

| ファイル | 1行の単位 | 主キー | 外部キー |
|---|---|---|---|
| `prefecture_kousoku_status.csv` | 都道府県 | `prefecture_code`（01〜47） | — |
| `publication_rate_observations.csv` | 公表数値の1時点 | `obs_id` | `prefecture_code` |
| `prefecture_school_portals.csv` | 県教委の学校ホームページ一覧 | `prefecture_code` | `prefecture_code` |
| `school_rule_publication_samples.csv` | 校則の掲載を確かめた学校 | `school_code` | `school_code` → 全国学校台帳、`prefecture_code` |
| `school_check_unresolved.csv` | 確かめられなかった対象 | `prefecture_code` | `prefecture_code` |
| `qa_domains.csv` | QA で許可するホスト名、公式とみなす根拠、使っているデータ（`used_in`） | `hostname` | — |

学校単位のデータは、**必ず `school_code` で台帳に結合します。校名では結合しません**（同名校があるため。例：甲南高校は鹿児島県立・滋賀県立・兵庫の私立がある）。

### 文字コードと形式

- CSV はすべて **UTF-8（BOM 付き）**、カンマ区切り、1行目が列名です。
- `school_code`・`prefecture_code` は先頭のゼロを落とさないように、**文字列**として読んでください。
- 日付は `YYYY-MM-DD` です。

### 空欄の意味

**空欄は「値が無い」という意味です。** 「不明」「未調査」「該当なし」のような文字は入れていません。なぜ値が無いかは、行の status や列で読み分けます。

| 場面 | 空欄の理由 |
|---|---|
| `prefecture_kousoku_status.csv` の status が `searched_not_found`・`candidate_only` の行 | 調べたが、その列に入る事実を公式資料で確かめられなかった（**「無い」ではない**） |
| 同じ表の、status に関係しない列（例：policy_confirmed の県の `school_portal_url`） | その種類の情報は今回調べていない、または見つかっていない |
| `list_updated` | 一覧のページに更新日が書かれていない（長崎） |
| `publication_rate_observations.csv` の `numerator`・`denominator` | 公表値が概数で、分子・分母が示されていない（宮崎） |
| `school_rule_publication_samples.csv` の `notes` | 注記が無い |
| `qa_domains.csv` の `notes` | 注記が無い |

## prefecture_kousoku_status.csv

| 列 | 意味 |
|---|---|
| prefecture_code / prefecture_name | 都道府県コード・名称 |
| status | 下の表。確認できた事実のうち、いちばん強いもの |
| board_list_url / list_scope / list_links / list_updated | 県教委の「学校別の校則掲載先の一覧」（ある県だけ） |
| policy_url / policy_summary | 公開を求める方針などの公式資料と要約 |
| published_* | 公開率の代表値（詳しくは observations）。広島は公開率ではない（下記） |
| school_portal_url | 県教委の学校ホームページ一覧 |
| school_examples | 学校別の公開例の要約（詳しくは samples） |
| search_method / checked_at / notes | 調べ方・確認日・注意 |

### status

| 値 | 意味 | 件数 |
|---|---|---|
| list_confirmed | 県教委が学校別の校則掲載先の一覧を出している | 4 |
| policy_confirmed | 公開を求める方針、または公開状況の数値を公式資料で確認 | 11 |
| school_examples_found | 学校の公式サイトで校則の掲載を確認（数校だけ） | 7 |
| school_portal_found | 県教委の学校ホームページ一覧を確認。校則の掲載は未確認 | 4 |
| candidate_only | 候補はあるが確認できていない（理由は unresolved に記録） | 3 |
| searched_not_found | 県教委サイトに絞った検索で見つからなかった | 18 |

- **searched_not_found は「一覧なし」「非公開」ではありません。** この方法では見つからなかった、という意味です。
- 方針・学校一覧・学校別の公開例は、別々の事実です。status は代表値なので、たとえば policy_confirmed の県に学校例が無いとは限りません。
- 数校の公開例から、その県全体が公開しているとは判定しません。

## publication_rate_observations.csv

| 列 | 意味 |
|---|---|
| obs_id | 例 `aichi_2024` |
| metric_type | `publication_rate`：校則を学校HPで公開している学校（課程）の割合。`guardian_notification_method`：保護者への周知方法として学校HPを選んだ割合（**公開率とは別の指標**） |
| metric_category | `school_homepage`、宮崎は「HP等」なので `school_homepage_etc` |
| observed_at | 資料の時点 |
| numerator / denominator / share | 分子・分母・割合。概数のときは分子・分母を空欄にし、share は原文のまま（例「約4割」） |
| unit | `school` または `course`（課程） |
| scope / definition / question_context | 対象・定義・設問の条件 |
| source_type / source_url | 教委調査・議会答弁など、出典 |
| verification_level | `confirmed`（分子・分母を確認）、`approximate_official_statement`（公式の発言だが概数） |
| comparability_note | 前回値や他県と比べるときの注意 |

## prefecture_school_portals.csv

| 列 | 意味 |
|---|---|
| list_url / list_scope / list_updated | 一覧の URL・対象・更新日 |
| link_count | リンクの数 |
| link_count_type | `exact_link_count`（リンクを数えた数。学校数とは限らない）、`approximate`（概数） |
| link_count_scope | 何を数えたか。**長崎は全校種の数なので高校数として集計しない。福島は概数。栃木は課程別リンクを含む** |

## school_rule_publication_samples.csv

| 列 | 意味 |
|---|---|
| school_code / school_name | 全国学校台帳のコードと校名（台帳と完全一致を確認） |
| rule_title | ページや文書の題名 |
| document_type | `school_rules`、`internal_manual_including_rules`（教職員向けの内規集に生徒心得が入っているもの） |
| intended_audience | `students_guardians_public` または `staff_internal`。嘉手納高校は staff_internal |
| rule_url / format | URL と形式（HTML / PDF / HTML+PDF） |
| url_verification / verification | `opened_page`（ページ本文を確認）、`opened_pdf`（PDF の表示を確認） |

**この17校は標本ではありません。** 全国や県の公開率の計算には使えません。学校単位で公開を確かめた記録です。

## school_check_unresolved.csv

`reason_code`：`connection_timeout`（応答なし）、`connection_closed`（接続を切られた）、`not_found_by_search`（検索で見つからない）、`redirected_document_unavailable`（転送されて文書が見られない）。

## 県ごとの注意

- **愛知**：2023-12-11 74/150校（49.3%）→ 2024-06-24 150/150校（100%）。同じ委員会で同じ部署が答え、定義・分母も同じなので比較できる。2024年は調査名（同年6月の見直し状況調査）を明言、2023年は時点だけ。課程では178課程。上昇の原因は資料からは言えない。
- **東京**：項目1で8課程が「制定していない」のに、項目10の公開は244課程（100%）。8課程の扱いは資料に説明がなく、**未解決**。単位は課程。
- **広島**：「生徒指導規程等」について、保護者への周知方法（複数回答）として「学校ホームページ」を選んだ割合。R5 55/96校、R1 37/102校。対象は広島市を除く公立高校（市町立を含む）。R1 の範囲が同じか不明なので比較は留保。
- **宮崎**：教育長答弁の「約4割」。分子・分母・調査時点は不明。40% に置き換えない。
- **北海道・熊本**：校則のない学校を分母から除いている。

## 品質の確認：機械的 QA と人手の確認

### 機械的 QA（調査用データに対して実行）

2026-12-18 の結果：**OK 131件 / WARN 11件 / NG 0件**（終了コード 0）。これは「下に挙げた項目を機械的に検査して、決めた条件に合った」という意味です。

検査していること：
- 主キーの重複、47都道府県がそろっていること、status などの列が定義した値だけであること
- 学校別の17校が全国台帳にあり、県・校名が一致し、現存の公立校であること（結合は学校コードだけ）
- URL の重複がないこと
- URL のホスト名が `qa_domains.csv` に**完全一致で**登録されていること。登録されていなければ NG（〜.ed.jp のような範囲での許可はしない）
- 公開率の分子・分母と割合が合っていること、概数の行は分子・分母が空欄であること
- 県単位の status と、学校別・一覧のファイルが食い違っていないこと

`qa_domains.csv` の `evidence_level`：

| 値 | 意味 | QA |
|---|---|---|
| government_domain | 都道府県の公式ドメイン（pref.〜.jp、〜.lg.jp、metro.tokyo.lg.jp）の配下 | OK |
| linked_from_official | 都道府県の公式ページから、そのドメインへのリンクを開いて確認した | OK |
| school_self_identified | ページに県立高校の校名があるだけで、県教委からのリンクは未確認 | **WARN** |

### OK・WARN・NG の意味

| 判定 | 意味 | 終了コード |
|---|---|---|
| OK | 決めた条件に合った | 影響しない |
| WARN | 条件には合うが、確度が低い。データには残し、注意として示す | 影響しない |
| NG | 条件に合わない。直すまで公開しない | 1件でもあれば 1 |

今の WARN 11件の内訳：
- 根拠が school_self_identified の学校サイト（青森 asn.ed.jp・京都 kyoto-be.ne.jp・兵庫 hyogo-c.ed.jp・沖縄 open.ed.jp・熊本 higo.ed.jp）。学校のページであることは開いて確かめたが、県教委が運営・リンクしているかは確かめていない。熊本・沖縄は県の学校一覧ページも開いたが、その学校へのリンクは無かった。
- 鹿児島の学校ページ3件は、記録時は http だったが、https でも同じページが開ける（2026-12-18 に HTTP 200 を確認）ので、https に直した。

### URL の検査の仕様

順番に検査し、引っかかったところで判定します。

1. scheme が http・https 以外 → NG
2. userinfo（`@`）や `\` を含む → NG（`https://正規のホスト@別のホスト/` のような紛らわしい URL を防ぐ）
3. ポート番号つき → NG
4. http → WARN（ホスト名の照合は続ける）
5. ホスト名が `qa_domains.csv` に完全一致で登録されていない → NG
6. 登録されていて根拠が school_self_identified → WARN、それ以外 → OK

- ホスト名は小文字にそろえて照合します（DNS は大文字・小文字を区別しないため）。末尾のドット（`www.example.jp.`）はそろえないので、未登録として NG になります。
- **リダイレクトは追いません。** 記録した URL は 2026-12-18 に開いて、別のドメインに転送されなかったものです。転送されて文書が見られなかったもの（沖縄の一部 → note.jp）は、学校別ファイルに入れず `school_check_unresolved.csv` に記録しています。
- 登録したのにデータで使われていないホスト名は WARN にします（許可リストの放置を防ぐ）。

### テストした範囲

データのコピーに次の9件の URL を入れて実行し、期待どおりの判定になることを確かめました（NG 8件、終了コード 1）。

| 入れた URL の種類 | 期待 | 結果 |
|---|---|---|
| 非公式のドメイン | NG | NG |
| 登録済みに似せた未登録ホスト（evil.asn.ed.jp） | NG | NG |
| `https://公式@別のホスト/` | NG | NG |
| `https://別のホスト@公式/` | NG | NG |
| ポート番号つき | NG | NG |
| 末尾にドット | NG | NG |
| `\@` を含む | NG | NG |
| ftp:// | NG | NG |
| ホスト名が大文字 | 小文字と同じ判定 | 同じ（WARN） |

テストしていないこと：国際化ドメイン名（日本語ドメイン）、IP アドレスで書いた URL、URL の短縮サービス。今のデータには含まれていません。

### 機械的 QA が保証しないこと

次のことは QA では確かめていません。人手で確認した範囲は「調べ方」と各行の `verification` 列のとおりです。
- 公式サイトの情報が今も最新であること（URL は確認日時点）
- 公開文書の内容や要約が正確であること（要約は人手で原文と照らした）
- 出典の利用条件が、このデータの使い方に合っていること（ライセンスは未決定）
- 確認できていない県（searched_not_found・candidate_only）に、本当に情報がないこと

## 使い方の注意（限界）

- 都道府県の公開率を横に並べた順位は作らない。単位・時点・対象・定義が違う。
- 公開率の高低を、学校や県の良し悪しに結びつけない。通知と公開率の因果も主張しない。
- searched_not_found と candidate_only は「無い」ではない。
- 学校のサイトは移転することがある（沖縄の一部は note.jp に移行中）。URL は確認日時点のもの。
- 会議録の発言者は役職だけを書き、名前は書かない。

## 作り方

公開版は、調査用データ（未確認の候補を含む。公開しない）からスクリプトで作ります。手で列を消すことはしません。

```
python -I -X utf8 analysis/src/process/national_kousoku_release.py
```

調査用からの変更：
- ファイル名 `prefecture_policy_draft.csv` → `prefecture_kousoku_status.csv`
- 未確認の候補だけを書いた列 `candidates` を外した
- 県名しかないファイルに `prefecture_code` を足した（47都道府県の表から付け、表に無い県名があれば止める）
- 学校別の公開例は、学校コードの3〜4桁目が県コードと一致することを確かめた

QA のスクリプト（`qa_national_kousoku.py`）は調査用データの置き場所を前提にしているので、公開版には入れていません。許可したホスト名の表（`qa_domains.csv`）は入れています。

## 出典とライセンス

- 出典は各行の URL（都道府県教育委員会・都道府県議会・各学校の公式サイト）。
- 校則の本文は再配布しない。URL と事実の記録だけを持つ。
- このデータ自体のライセンスは未定（チームで決める）。全国学校台帳の出典・ライセンスは台帳の README を参照。
