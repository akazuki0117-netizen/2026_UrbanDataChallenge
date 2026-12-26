# 島根県の県立高校の基本情報：使った資料

取得日は 2026-12-26。ファイルは `edu_get.py` で取った。目次ページは WebFetch で読んだ。

## 1. 生徒数・学級数・教員数（school_list.csv、extra.csv）
- 題名：令和7年度 しまねの教育 第3章 各種資料（島根県教育委員会）
- URL：https://www.pref.shimane.lg.jp/education/kyoiku/iinkai/koho/pubrel/shimanenokyouiku/reiwa7shimanekyouiku.data/R7dai3syou.pdf
- 基準日：2025-05-01
- 使った表（PDF のページ番号）：学校別・学科別・学年別・男女別生徒数（42〜44）、県立高等学校別教職員数（48）、学校概要（12、本務教員数の確認用）
- 定義の注意
  - 生徒数・学級数は本科。専攻科は別の表で、extra.csv（advanced_course_classes, advanced_course_students）に入れた
  - teachers = 校長＋教頭＋主幹教諭＋教諭＋講師＋養護教諭＋養護助教諭（小計 − 実習助手）。教頭・教諭の B 欄（兼務者・内地留学・休職など）も含む。表は学校基本調査に基づくとされ、課程ごとの合計が学校概要の本務教員数（県立）と一致したので「本務」とした
  - 通信制は学級数が無いので空欄

## 2. 入試（admissions.csv）
- 題名：令和8年度 島根県公立高等学校入学者選抜 一般選抜出願者数（志願変更後）（訂正版、R8.2.16 17:00 現在）
- URL：https://www.pref.shimane.lg.jp/education/kyoiku/senbatsu/senbatsu_info/kanendosenbatsu.data/01_R8_henkougoitiran_teisei.pdf
- 2026年度入試
- capacity＝入学定員、recruit＝一般選抜募集定員（入学定員 − 特色選抜合格内定者数）、applicants＝志願変更後の出願者数（県内＋県外・海外）。特色選抜の内定者・第2次募集は含まない
- くくり募集（情報科学、松江商業、浜田商業、隠岐島前）は学科名を「・」でつないだ1行
- 定時制の「普通（午前・午後・昼間・夜間）」は資料の区分のまま別の行。学科名の半角カナは全角にした
- 通信制は資料に無い。松江市立皆美が丘女子は対象外

## 3. 参照した資料（CSV の値には使っていない）
- 2026年度 学科・学校紹介誌：https://www.pref.shimane.lg.jp/gakkokikaku/school/index.data/p1-p122zen-page.pdf（全校生徒数の照合用）
- 特色選抜 出願者数・合格内定者数（R8.1.29）：https://www.pref.shimane.lg.jp/education/kyoiku/senbatsu/senbatsu_info/kanendosenbatsu.data/R8_tokusyokunaitei_teisei.pdf（定義の確認用）

## 合計の照合（parse.py の中で確認）
- 全日制：生徒 12,170（男 6,230・女 5,940）、学級 379、教員 1,298 … 一致
- 定時制：生徒 472（男 231・女 241）、学級 36、教員 79 … 一致
- 通信制：生徒 1,645（男 907・女 738）、教員 34 … 一致
- 専攻科：生徒 37、学級 8 … 一致
- 入試（定員・募集人員・志願者）：全日制 4,843・3,031・2,447、定時制 360・360・134 … 一致。学校ごとの小計も一致
- 紹介誌の全校生徒数との比較：39件中38件一致。宍道の通信制は紹介誌 1,416、CSV 1,402（しまねの教育の値を使い、直していない）。松江北は紹介誌から読み取れず比べていない

## 台帳との対応
台帳の県立高校36校すべてが school_list と admissions にある（全日制35＋定時制・通信制だけの宍道）。どちらか一方にしかない学校は無い。分校は三刀屋高等学校掛合分校。

## 取れなかったもの・迷った点
- 最初に検索で出た志願変更後の URL（…/R07_kouritsukoutougakkounyuushi.data/01_R8_henkougoitiran.pdf）は 404。過年度ページから訂正版の現行 URL を確認して取った。拒否（robots・403）は無かった
- 専攻科を全日制の生徒数に足すかは判断が分かれる（足さず extra.csv に分けた。大分県は「含む」）
- 卒業後の進路の学校別の値は集めていない

## 利用条件
- 著作権・リンク等について：https://www.pref.shimane.lg.jp/cl.html
- 要点：掲載物の著作権は県か提供者にある。私的使用の複製や引用など法律で認められる場合を除き、無断の転用・引用はできない。利用許諾は各ページの担当所属に問い合わせる。オープンライセンスの表示は無い
