# 福島・栃木・群馬 B項目追加調査（2026-12-26）

対象195校。学校コード・学校順を維持し、都県別 CSV・項目一覧・B項目出典・README を更新した。

| 県 | 対象 | B01 | B02 | B03 | B04 | B05 | B06 | B07 | B08 | B01未確認 |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| 福島 | 77 | 21 | 16 | 16 | 16 | 0 | 0 | 0 | 0 | 56 |
| 栃木 | 60 | 60 | 54 | 54 | 54 | 10 | 10 | 10 | 10 | 0 |
| 群馬 | 58 | 57 | 57 | 57 | 57 | 8 | 8 | 8 | 8 | 1 |
| 計 | 195 | 138 | 127 | 127 | 127 | 18 | 18 | 18 | 18 | 57 |

## 公式資料と追加取得候補

### 福島

- 調査資料：[令和7年度学校基本統計（確報）](https://www.pref.fukushima.lg.jp/site/johobox/r7gakkoukihonhoukoku.html)、[第38表（PDF）](https://www.pref.fukushima.lg.jp/uploaded/attachment/734851.pdf)、[相双域内県立学校一覧（令和7年5月）](https://www.pref.fukushima.lg.jp/uploaded/attachment/691262.pdf)。
- 2025-05-01時点。市町村内の高校が1校で本科全日制のみと特定できる16校は男女別生徒数と割合、相双地区の残り5校は生徒数を記録。市町村に複数校ある場合は集計値を割り当てない。
- 学校統計要覧は[令和5年度より公表廃止](https://www.pref.fukushima.lg.jp/site/edu/soumu14.html)。学校別の本務教職員数と残りの人数は未確認。富岡・双葉翔陽・双葉・浪江・浪江津島校は休校と確認できるが、0人とは記載しない。船引・小野は2025年度の旧校時点。

### 栃木

- 調査資料：[学校（学科）情報・入試情報](https://www.pref.tochigi.lg.jp/m04/r4boshuusuruseitozou.html)、[令和7年度学校基本統計](https://www.pref.tochigi.lg.jp/c04/pref/toukei/toukei/documents/r07_gakkoukihon_zennbun.pdf)、[施設カルテ（県立学校）](https://www.pref.tochigi.lg.jp/b06/zaikatu/kenritsugakko.html)。
- 原則2026-05-01の学校（学科）情報。公立高校が1校の市町10校は同一基準日でB01〜B08を取得できる2025-05-01の学校基本統計を採用。今市は再編前の2025-05-01の学校情報。
- 宇都宮工業・宇都宮商業・今市工業・日光明峰・鹿沼南・鹿沼商工は再編・募集停止等のため全課程を網羅する学校情報が確認できず、2025年度の施設カルテの生徒数のみを採用。基準日は年度のみ。施設カルテの職員数は本務教員・本務職員の定義と一致しないため不採用。
- [令和7年度公立学校建物の実態](https://www.pref.tochigi.lg.jp/m02/education/kyouikuzenpan/keikaku/documents/r7zittai.html)は学校基本統計と人数に差があり、一部の学校では附属中学校や別学校の人数を含む。このため採用しない。

### 群馬

- 調査資料：[教育年報第70号（令和6年度実績）](https://www.pref.gunma.jp/site/kyouiku/738377.html)、[第1編 教育行政（PDF）](https://www.pref.gunma.jp/uploaded/attachment/686638.pdf) p.3。
- 49校は2024-05-01時点の本科全日制・定時制・通信制の該当課程を学校別に合算した参考値。8校は2026-05-01時点の値に更新。旧沼田と沼田女子は2025年度に統合したため、統合前の数値を現行の沼田高校に付けない。
- 共有された令和8年度学校基本統計の[全日制・定時制 Excel](https://toukei.pref.gunma.jp/gkt/2026ka/2026_ka_07.xlsx)・[通信制 Excel](https://toukei.pref.gunma.jp/gkt/2026ka/2026_ka_08.xlsx)を確認。前者の第32表（本科生徒数・男女別）、第35表（本務教員数・男女別）、第37表（本務職員数）は市町村別集計。後者の第38〜41表は県全体集計で、学校別の値には使用しない。
- [令和8年度公立高校入学者選抜実施要項の所在地一覧](https://www.pref.gunma.jp/uploaded/attachment/671251.pdf#page=38)、[令和8年5月1日私立学校名簿](https://www.pref.gunma.jp/page/3563.html)、[令和8年度県立学校の定員](https://www.pref.gunma.jp/site/kyouiku/753465.html)を照合。市町村内の高校が当該校のみで、全日制のみを設置する万場、下仁田、長野原、嬬恋、玉村、大間々、板倉、館林商工の8校に限り、2026-05-01時点のB01〜B08を反映した。教員・職員数は本務者のみ。市町村内に複数校がある場合は集計値を個別校に配分しない。
- B05〜B08が全て確認済みなのは8校、未確認は50校（沼田を含む）。B01〜B04の未確認は引き続き沼田1校。

### 資料提供のお願い

- 群馬：Excel 2ファイルは受領・確認済み。残り50校について、学校別の本務教員数（男女別）・本務職員数と同一基準日の生徒数が載る資料が必要。
- 福島：[学校統計要覧の公表終了・問い合わせ先](https://www.pref.fukushima.lg.jp/site/edu/soumu14.html)、[県立学校一覧](https://pref.fukushima.lg.jp/site/edu/kenritu.html)、[各校の公式サイト一覧](https://pref.fukushima.lg.jp/site/edu/koukoudouga.html)。学校別の生徒・本務教職員統計を掲載した現行資料の有無を確認したい。
- 栃木：[高校教育課の各校情報ページ](https://www.pref.tochigi.lg.jp/m04/r4boshuusuruseitozou.html)、[県立高校等公式サイト一覧](https://www.pref.tochigi.lg.jp/m04/education/gakkoukyouiku/koutou/1182765610307.html)。学校別本務教員数・女子本務教員数・本務職員数を掲載した資料の提供を希望。
- 群馬：[学校基本統計の公開ページ](https://toukei.pref.gunma.jp/gkt/index.html)、[沼田高校の公式サイト](https://numata-hs.ed.jp/)。[県議会調査](https://www.pref.gunma.jp/site/gikai/698697.html)で全日制とみられる人数はあるが、定時制を含む全課程の値が確定できないため未記入。

## 学校ごとの残項目と取得先

下記URLは公表文書の確認先（元作業表の公式学校サイト。資料の存在を保証しない）。学校要覧、学校概要、在籍生徒・教職員一覧などで該当項目を確認する。休校校は追加取得を優先しない。該当校の根拠資料は B項目出典.csv を参照。

### 福島

| 学校名 | 未確認の項目 | 公式取得先・補足 |
|---|---|---|
| 福島県立福島高等学校 | B01, B02, B03, B04, B05, B06, B07, B08 | [学校公式サイト](https://fukushima-h.fcs.ed.jp/) |
| 福島県立橘高等学校 | B01, B02, B03, B04, B05, B06, B07, B08 | [学校公式サイト](https://tachibana-h.fcs.ed.jp/) |
| 福島県立福島商業高等学校 | B01, B02, B03, B04, B05, B06, B07, B08 | [学校公式サイト](https://fukushima-ch.fcs.ed.jp/) |
| 福島県立福島明成高等学校 | B01, B02, B03, B04, B05, B06, B07, B08 | [学校公式サイト](https://fukushimameisei-h.fcs.ed.jp/) |
| 福島県立福島工業高等学校 | B01, B02, B03, B04, B05, B06, B07, B08 | [学校公式サイト](https://fukushima-th.fcs.ed.jp/) |
| 福島県立福島西高等学校 | B01, B02, B03, B04, B05, B06, B07, B08 | [学校公式サイト](https://fukushimanishi-h.fcs.ed.jp/) |
| 福島県立福島北高等学校 | B01, B02, B03, B04, B05, B06, B07, B08 | [学校公式サイト](https://fukushimakita-h.fcs.ed.jp/) |
| 福島県立福島東高等学校 | B01, B02, B03, B04, B05, B06, B07, B08 | [学校公式サイト](https://fukushimahigashi-h.fcs.ed.jp/) |
| 福島県立福島南高等学校 | B01, B02, B03, B04, B05, B06, B07, B08 | [学校公式サイト](https://fukushimaminami-h.fcs.ed.jp/) |
| 福島県立ふくしま新世高等学校 | B01, B02, B03, B04, B05, B06, B07, B08 | [学校公式サイト](https://fukushimashinsei-h.fcs.ed.jp/) |
| 福島県立会津高等学校 | B01, B02, B03, B04, B05, B06, B07, B08 | [学校公式サイト](https://aizu-h.fcs.ed.jp/) |
| 福島県立葵高等学校 | B01, B02, B03, B04, B05, B06, B07, B08 | [学校公式サイト](https://aoi-h.fcs.ed.jp/) |
| 福島県立会津学鳳高等学校 | B01, B02, B03, B04, B05, B06, B07, B08 | [学校公式サイト](https://aizugakuho-h.fcs.ed.jp/) |
| 福島県立若松商業高等学校 | B01, B02, B03, B04, B05, B06, B07, B08 | [学校公式サイト](https://wakamatsu-ch.fcs.ed.jp/) |
| 福島県立会津工業高等学校 | B01, B02, B03, B04, B05, B06, B07, B08 | [学校公式サイト](https://aizu-th.fcs.ed.jp/) |
| 福島県立会津第二高等学校 | B01, B02, B03, B04, B05, B06, B07, B08 | [学校公式サイト](https://aizu2-h.fcs.ed.jp/) |
| 福島県立安積高等学校 | B01, B02, B03, B04, B05, B06, B07, B08 | [学校公式サイト](https://asaka-h.fcs.ed.jp/) |
| 福島県立安積黎明高等学校 | B01, B02, B03, B04, B05, B06, B07, B08 | [学校公式サイト](https://asakareimei-h.fcs.ed.jp/) |
| 福島県立郡山東高等学校 | B01, B02, B03, B04, B05, B06, B07, B08 | [学校公式サイト](https://koriyamahigashi-h.fcs.ed.jp/) |
| 福島県立郡山商業高等学校 | B01, B02, B03, B04, B05, B06, B07, B08 | [学校公式サイト](https://koriyama-ch.fcs.ed.jp/) |
| 福島県立郡山北工業高等学校 | B01, B02, B03, B04, B05, B06, B07, B08 | [学校公式サイト](https://koriyamakita-th.fcs.ed.jp/) |
| 福島県立郡山高等学校 | B01, B02, B03, B04, B05, B06, B07, B08 | [学校公式サイト](https://koriyama-h.fcs.ed.jp/) |
| 福島県立あさか開成高等学校 | B01, B02, B03, B04, B05, B06, B07, B08 | [学校公式サイト](https://asakakaisei-h.fcs.ed.jp/) |
| 福島県立湖南高等学校 | B01, B02, B03, B04, B05, B06, B07, B08 | [学校公式サイト](https://konan-h.fcs.ed.jp/) |
| 福島県立郡山萌世高等学校 | B01, B02, B03, B04, B05, B06, B07, B08 | [学校公式サイト](https://housei-h.fcs.ed.jp/) |
| 福島県立磐城高等学校 | B01, B02, B03, B04, B05, B06, B07, B08 | [学校公式サイト](https://iwaki-h.fcs.ed.jp/) |
| 福島県立磐城桜が丘高等学校 | B01, B02, B03, B04, B05, B06, B07, B08 | [学校公式サイト](https://iwakisakuragaoka-h.fcs.ed.jp/) |
| 福島県立平工業高等学校 | B01, B02, B03, B04, B05, B06, B07, B08 | [学校公式サイト](https://sites.google.com/fcs.ed.jp/taira-th) |
| 福島県立平商業高等学校 | B01, B02, B03, B04, B05, B06, B07, B08 | [県立学校・旧校の確認先](https://pref.fukushima.lg.jp/site/edu/koukoudouga.html) |
| 福島県立いわき総合高等学校 | B01, B02, B03, B04, B05, B06, B07, B08 | [学校公式サイト](https://iwakisogo-01-h.fcs.ed.jp/) |
| 福島県立磐城農業高等学校 | B01, B02, B03, B04, B05, B06, B07, B08 | [学校公式サイト](https://iwaki-ah.fcs.ed.jp/) |
| 福島県立勿来高等学校 | B01, B02, B03, B04, B05, B06, B07, B08 | [学校公式サイト](https://nakoso-h.fcs.ed.jp/) |
| 福島県立勿来工業高等学校 | B01, B02, B03, B04, B05, B06, B07, B08 | [学校公式サイト](https://nakoso-th.fcs.ed.jp/) |
| 福島県立四倉高等学校 | B01, B02, B03, B04, B05, B06, B07, B08 | [県立学校・旧校の確認先](https://pref.fukushima.lg.jp/site/edu/koukoudouga.html) |
| 福島県立小名浜海星高等学校 | B01, B02, B03, B04, B05, B06, B07, B08 | [学校公式サイト](https://onahamakaisei-h.fcs.ed.jp/) |
| 福島県立いわき湯本高等学校 | B01, B02, B03, B04, B05, B06, B07, B08 | [学校公式サイト](https://iwakiyumoto-h.fcs.ed.jp/) |
| 福島県立いわき光洋高等学校 | B01, B02, B03, B04, B05, B06, B07, B08 | [学校公式サイト](https://iwakikoyo-h.fcs.ed.jp/) |
| 福島県立いわき翠の杜高等学校 | B01, B02, B03, B04, B05, B06, B07, B08 | [学校公式サイト](https://iwakimidorinomori-h.fcs.ed.jp/) |
| 福島県立白河高等学校 | B01, B02, B03, B04, B05, B06, B07, B08 | [学校公式サイト](https://shirakawa-h.fcs.ed.jp/) |
| 福島県立白河旭高等学校 | B01, B02, B03, B04, B05, B06, B07, B08 | [学校公式サイト](https://shirakawaasahi-h.fcs.ed.jp/) |
| 福島県立白河実業高等学校 | B01, B02, B03, B04, B05, B06, B07, B08 | [学校公式サイト](https://shirakawa-01-bh.fcs.ed.jp/) |
| 福島県立白河第二高等学校 | B01, B02, B03, B04, B05, B06, B07, B08 | [学校公式サイト](https://shirakawa2-h.fcs.ed.jp/) |
| 福島県立須賀川桐陽高等学校 | B01, B02, B03, B04, B05, B06, B07, B08 | [学校公式サイト](https://sukagawatoyo-h.fcs.ed.jp/) |
| 福島県立清陵情報高等学校 | B01, B02, B03, B04, B05, B06, B07, B08 | [学校公式サイト](https://seiryojoho-h.fcs.ed.jp/) |
| 福島県立須賀川創英館高等学校 | B01, B02, B03, B04, B05, B06, B07, B08 | [学校公式サイト](https://sukagawasoeikan-h.fcs.ed.jp/) |
| 福島県立喜多方桐桜高等学校 | B01, B02, B03, B04, B05, B06, B07, B08 | [学校公式サイト](https://kitakatatooh-h.fcs.ed.jp/) |
| 福島県立喜多方高等学校 | B01, B02, B03, B04, B05, B06, B07, B08 | [学校公式サイト](https://kitakata-01-h.fcs.ed.jp/) |
| 福島県立相馬高等学校 | B02, B03, B04, B05, B06, B07, B08 | [学校公式サイト](https://soma-h.fcs.ed.jp/) |
| 福島県立相馬総合高等学校 | B02, B03, B04, B05, B06, B07, B08 | [学校公式サイト](https://somasogo-h.fcs.ed.jp/) |
| 福島県立安達高等学校 | B01, B02, B03, B04, B05, B06, B07, B08 | [学校公式サイト](https://adachi-h.fcs.ed.jp/) |
| 福島県立二本松実業高等学校 | B01, B02, B03, B04, B05, B06, B07, B08 | [学校公式サイト](https://nihonmatsu-bh.fcs.ed.jp/) |
| 福島県立船引高等学校 | B05, B06, B07, B08 | [県立学校・旧校の確認先](https://pref.fukushima.lg.jp/site/edu/koukoudouga.html) |
| 福島県立原町高等学校 | B02, B03, B04, B05, B06, B07, B08 | [学校公式サイト](https://haramachi-h.fcs.ed.jp/) |
| 福島県立相馬農業高等学校 | B02, B03, B04, B05, B06, B07, B08 | [学校公式サイト](https://soma-ah.fcs.ed.jp/) |
| 福島県立小高産業技術高等学校 | B02, B03, B04, B05, B06, B07, B08 | [学校公式サイト](https://odakasangyogijutsu-h.fcs.ed.jp/) |
| 福島県立伊達高等学校 | B01, B02, B03, B04, B05, B06, B07, B08 | [学校公式サイト](https://date-h.fcs.ed.jp/) |
| 福島県立本宮高等学校 | B05, B06, B07, B08 | [学校公式サイト](https://motomiya-h.fcs.ed.jp/) |
| 福島県立川俣高等学校 | B05, B06, B07, B08 | [学校公式サイト](https://kawamata-h.fcs.ed.jp/) |
| 福島県立岩瀬農業高等学校 | B05, B06, B07, B08 | [学校公式サイト](https://iwase-ah.fcs.ed.jp/) |
| 福島県立只見高等学校 | B05, B06, B07, B08 | [学校公式サイト](https://tadami-h.fcs.ed.jp/) |
| 福島県立南会津高等学校 | B05, B06, B07, B08 | [学校公式サイト](https://minamiaizu-01-h.fcs.ed.jp/) |
| 福島県立西会津高等学校 | B05, B06, B07, B08 | [学校公式サイト](https://nishiaizu-h.fcs.ed.jp/) |
| 福島県立猪苗代高等学校 | B05, B06, B07, B08 | [学校公式サイト](https://inawashiro-h.fcs.ed.jp/) |
| 福島県立会津農林高等学校 | B05, B06, B07, B08 | [学校公式サイト](https://aizunorin-01-h.fcs.ed.jp/) |
| 福島県立川口高等学校 | B05, B06, B07, B08 | [学校公式サイト](https://kawaguchi-h.fcs.ed.jp/) |
| 福島県立会津西陵高等学校 | B05, B06, B07, B08 | [学校公式サイト](https://aizuseiryo-h.fcs.ed.jp/) |
| 福島県立光南高等学校 | B05, B06, B07, B08 | [学校公式サイト](https://kohnan-h.fcs.ed.jp/) |
| 福島県立修明高等学校 | B05, B06, B07, B08 | [学校公式サイト](https://shumei-h.fcs.ed.jp/) |
| 福島県立石川高等学校 | B01, B02, B03, B04, B05, B06, B07, B08 | [学校公式サイト](https://ishikawa-h.fcs.ed.jp/) |
| 福島県立田村高等学校 | B05, B06, B07, B08 | [学校公式サイト](https://tamura-h.fcs.ed.jp/) |
| 福島県立小野高等学校 | B05, B06, B07, B08 | [県立学校・旧校の確認先](https://pref.fukushima.lg.jp/site/edu/koukoudouga.html) |
| ふたば未来学園高等学校 | B05, B06, B07, B08 | [学校公式サイト](https://futabamiraigakuen-h.fcs.ed.jp/) |
| 福島県立富岡高等学校 | B01, B02, B03, B04, B05, B06, B07, B08 | 休校（相双域内県立学校一覧、p.3）。0とは記録しない。 |
| 福島県立双葉翔陽高等学校 | B01, B02, B03, B04, B05, B06, B07, B08 | 休校（相双域内県立学校一覧、p.3）。0とは記録しない。 |
| 福島県立双葉高等学校 | B01, B02, B03, B04, B05, B06, B07, B08 | 休校（相双域内県立学校一覧、p.3）。0とは記録しない。 |
| 福島県立浪江高等学校 | B01, B02, B03, B04, B05, B06, B07, B08 | 休校（相双域内県立学校一覧、p.3）。0とは記録しない。 |
| 福島県立浪江高等学校津島校 | B01, B02, B03, B04, B05, B06, B07, B08 | 休校（相双域内県立学校一覧、p.3）。0とは記録しない。 |

### 栃木

| 学校名 | 未確認の項目 | 公式取得先・補足 |
|---|---|---|
| 栃木県立宇都宮高等学校 | B05, B06, B07, B08 | [学校公式サイト](https://www.tochigi-edu.ed.jp/utsunomiya/nc3/) |
| 栃木県立宇都宮東高等学校 | B05, B06, B07, B08 | [学校公式サイト](https://www.tochigi-edu.ed.jp/utsunomiyahigashi/nc3/) |
| 栃木県立宇都宮女子高等学校 | B05, B06, B07, B08 | [学校公式サイト](https://www.tochigi-edu.ed.jp/utsunomiyajoshi/nc3/) |
| 栃木県立宇都宮白楊高等学校 | B05, B06, B07, B08 | [学校公式サイト](https://www.tochigi-edu.ed.jp/utsunomiyahakuyo/nc3/) |
| 栃木県立宇都宮工業高等学校 | B02, B03, B04, B05, B06, B07, B08 | [学校公式サイト](https://www.tochigi-edu.ed.jp/utsunomiyakogyo/nc3/) |
| 栃木県立宇都宮商業高等学校 | B02, B03, B04, B05, B06, B07, B08 | [学校公式サイト](https://www.tochigi-edu.ed.jp/utsunomiyashogyo/nc3/) |
| 栃木県立宇都宮南高等学校 | B05, B06, B07, B08 | [学校公式サイト](https://www.tochigi-edu.ed.jp/utsunomiyaminami/nc3/) |
| 栃木県立宇都宮北高等学校 | B05, B06, B07, B08 | [学校公式サイト](https://www.tochigi-edu.ed.jp/utsunomiyakita/nc3/) |
| 栃木県立鹿沼高等学校 | B05, B06, B07, B08 | [学校公式サイト](https://www.tochigi-edu.ed.jp/kanuma/nc3/) |
| 栃木県立今市高等学校 | B05, B06, B07, B08 | [学校公式サイト](https://www.tochigi-edu.ed.jp/imaichi/nc3/) |
| 栃木県立今市工業高等学校 | B02, B03, B04, B05, B06, B07, B08 | [学校公式サイト](https://www.tochigi-edu.ed.jp/imaichikogyo/nc3/) |
| 栃木県立鹿沼商工高等学校 | B02, B03, B04, B05, B06, B07, B08 | [学校公式サイト](https://www.tochigi-edu.ed.jp/kanumashoko/nc3/) |
| 栃木県立鹿沼東高等学校 | B05, B06, B07, B08 | [学校公式サイト](https://www.tochigi-edu.ed.jp/kanumahigashi/nc3/) |
| 栃木県立宇都宮清陵高等学校 | B05, B06, B07, B08 | [学校公式サイト](https://www.tochigi-edu.ed.jp/utsunomiyaseiryo/nc3/) |
| 栃木県立小山西高等学校 | B05, B06, B07, B08 | [学校公式サイト](https://www.tochigi-edu.ed.jp/oyamanishi/nc3/) |
| 栃木県立日光明峰高等学校 | B02, B03, B04, B05, B06, B07, B08 | [学校公式サイト](https://www.tochigi-edu.ed.jp/nikkomeiho/nc3/) |
| 栃木県立栃木翔南高等学校 | B05, B06, B07, B08 | [学校公式サイト](https://www.tochigi-edu.ed.jp/tochigishonan/nc3/) |
| 栃木県立鹿沼南高等学校 | B02, B03, B04, B05, B06, B07, B08 | [学校公式サイト](https://www.tochigi-edu.ed.jp/kanumaminami/nc3/) |
| 栃木県立小山高等学校 | B05, B06, B07, B08 | [学校公式サイト](https://www.tochigi-edu.ed.jp/oyama/nc3/) |
| 栃木県立小山城南高等学校 | B05, B06, B07, B08 | [学校公式サイト](https://www.tochigi-edu.ed.jp/oyamajonan/nc3/) |
| 栃木県立栃木高等学校 | B05, B06, B07, B08 | [学校公式サイト](https://www.tochigi-edu.ed.jp/tochigi/nc3/) |
| 栃木県立栃木女子高等学校 | B05, B06, B07, B08 | [学校公式サイト](https://www.tochigi-edu.ed.jp/tochigijoshi/nc3/) |
| 栃木県立栃木農業高等学校 | B05, B06, B07, B08 | [学校公式サイト](https://www.tochigi-edu.ed.jp/tochiginogyo/nc3/) |
| 栃木県立栃木工業高等学校 | B05, B06, B07, B08 | [学校公式サイト](https://www.tochigi-edu.ed.jp/tochigikogyo/nc3/) |
| 栃木県立栃木商業高等学校 | B05, B06, B07, B08 | [学校公式サイト](https://www.tochigi-edu.ed.jp/tochigishogyo/nc3/) |
| 栃木県立小山北桜高等学校 | B05, B06, B07, B08 | [学校公式サイト](https://www.tochigi-edu.ed.jp/oyamahokuo/nc3/) |
| 栃木県立佐野高等学校 | B05, B06, B07, B08 | [学校公式サイト](https://www.tochigi-edu.ed.jp/sano/nc3/) |
| 栃木県立学悠館高等学校 | B05, B06, B07, B08 | [学校公式サイト](https://www.tochigi-edu.ed.jp/gakuyukan/nc3/) |
| 栃木県立足利高等学校 | B05, B06, B07, B08 | [学校公式サイト](https://www.tochigi-edu.ed.jp/ashikaga/nc3/) |
| 栃木県立足利工業高等学校 | B05, B06, B07, B08 | [学校公式サイト](https://www.tochigi-edu.ed.jp/ashikagakogyo/nc3/) |
| 栃木県立足利南高等学校 | B05, B06, B07, B08 | [学校公式サイト](https://www.tochigi-edu.ed.jp/ashikagaminami/nc3/) |
| 栃木県立真岡高等学校 | B05, B06, B07, B08 | [学校公式サイト](https://www.tochigi-edu.ed.jp/moka/nc3/) |
| 栃木県立真岡女子高等学校 | B05, B06, B07, B08 | [学校公式サイト](https://www.tochigi-edu.ed.jp/mokajoshi/nc3/) |
| 栃木県立真岡北陵高等学校 | B05, B06, B07, B08 | [学校公式サイト](https://www.tochigi-edu.ed.jp/mokahokuryo/nc3/) |
| 栃木県立真岡工業高等学校 | B05, B06, B07, B08 | [学校公式サイト](https://www.tochigi-edu.ed.jp/mokakogyo/nc3/) |
| 栃木県立足利清風高等学校 | B05, B06, B07, B08 | [学校公式サイト](https://www.tochigi-edu.ed.jp/ashikagaseifu/nc3/) |
| 栃木県立大田原高等学校 | B05, B06, B07, B08 | [学校公式サイト](https://www.tochigi-edu.ed.jp/otawara/nc3/) |
| 栃木県立大田原女子高等学校 | B05, B06, B07, B08 | [学校公式サイト](https://www.tochigi-edu.ed.jp/otawarajoshi/nc3/) |
| 栃木県立黒羽高等学校 | B05, B06, B07, B08 | [学校公式サイト](https://www.tochigi-edu.ed.jp/kurobane/nc3/) |
| 栃木県立那須拓陽高等学校 | B05, B06, B07, B08 | [学校公式サイト](https://www.tochigi-edu.ed.jp/nasutakuyo/nc3/) |
| 栃木県立那須清峰高等学校 | B05, B06, B07, B08 | [学校公式サイト](https://www.tochigi-edu.ed.jp/nasuseiho/nc3/) |
| 栃木県立大田原東高等学校 | B05, B06, B07, B08 | [学校公式サイト](https://www.tochigi-edu.ed.jp/otawarahigashi/nc3t/) |
| 栃木県立黒磯高等学校 | B05, B06, B07, B08 | [学校公式サイト](https://www.tochigi-edu.ed.jp/kuroiso/nc3/) |
| 栃木県立黒磯南高等学校 | B05, B06, B07, B08 | [学校公式サイト](https://www.tochigi-edu.ed.jp/kuroisominami/nc3/) |
| 栃木県立小山南高等学校 | B05, B06, B07, B08 | [学校公式サイト](https://www.tochigi-edu.ed.jp/onan/nc3/) |
| 栃木県立佐野東高等学校 | B05, B06, B07, B08 | [学校公式サイト](https://www.tochigi-edu.ed.jp/sanohigashi/nc3/) |
| 栃木県立佐野松桜高等学校 | B05, B06, B07, B08 | [学校公式サイト](https://www.tochigi-edu.ed.jp/sanoshooh/nc3/) |
| 栃木県立矢板高等学校 | B05, B06, B07, B08 | [学校公式サイト](https://www.tochigi-edu.ed.jp/yaita/nc3/) |
| 栃木県立矢板東高等学校 | B05, B06, B07, B08 | [学校公式サイト](https://www.tochigi-edu.ed.jp/yaitahigashi/nc3/) |
| 栃木県立宇都宮中央高等学校 | B05, B06, B07, B08 | [学校公式サイト](https://www.tochigi-edu.ed.jp/utsunomiyachuo/nc3/) |

### 群馬

| 学校名 | 未確認の項目 | 公式取得先・補足 |
|---|---|---|
| 群馬県立前橋高等学校 | B05, B06, B07, B08 | [学校公式サイト](https://maebashi-hs.gsn.ed.jp/) |
| 群馬県立高崎高等学校 | B05, B06, B07, B08 | [学校公式サイト](https://takasaki-hs.gsn.ed.jp/) |
| 群馬県立桐生高等学校 | B05, B06, B07, B08 | [学校公式サイト](https://kiryu-hs.gsn.ed.jp/) |
| 群馬県立太田高等学校 | B05, B06, B07, B08 | [学校公式サイト](https://ota-hs.gsn.ed.jp/) |
| 群馬県立渋川高等学校 | B05, B06, B07, B08 | [学校公式サイト](https://sibukawa-hs.gsn.ed.jp/) |
| 群馬県立館林高等学校 | B05, B06, B07, B08 | [学校公式サイト](https://tateko-hs.gsn.ed.jp/) |
| 群馬県立榛名高等学校 | B05, B06, B07, B08 | [学校公式サイト](https://harukou-hs.gsn.ed.jp/) |
| 群馬県立松井田高等学校 | B05, B06, B07, B08 | [学校公式サイト](https://sites.google.com/edu-g.gsn.ed.jp/matuida-hs/%E3%83%9B%E3%83%BC%E3%83%A0) |
| 群馬県立尾瀬高等学校 | B05, B06, B07, B08 | [学校公式サイト](https://oze-hs.gsn.ed.jp) |
| 群馬県立前橋清陵高等学校 | B05, B06, B07, B08 | [学校公式サイト](https://seiryo-hs.gsn.ed.jp/) |
| 群馬県立吉井高等学校 | B05, B06, B07, B08 | [学校公式サイト](https://yoshii-hs.gsn.ed.jp/) |
| 群馬県立前橋女子高等学校 | B05, B06, B07, B08 | [学校公式サイト](https://maejo-hs.gsn.ed.jp/) |
| 群馬県立高崎女子高等学校 | B05, B06, B07, B08 | [学校公式サイト](https://takajo-hs.gsn.ed.jp/b62e4e7543f941b934281f15d88a74d9) |
| 群馬県立伊勢崎清明高等学校 | B05, B06, B07, B08 | [学校公式サイト](https://seimei-hs.gsn.ed.jp/) |
| 群馬県立太田女子高等学校 | B05, B06, B07, B08 | [学校公式サイト](https://tajyo-hs.gsn.ed.jp) |
| 群馬県立館林女子高等学校 | B05, B06, B07, B08 | [学校公式サイト](https://kanjo.ed.jp/) |
| 群馬県立渋川女子高等学校 | B05, B06, B07, B08 | [学校公式サイト](https://sibujyo-hs.gsn.ed.jp/) |
| 群馬県立前橋南高等学校 | B05, B06, B07, B08 | [学校公式サイト](https://maenan-hs.gsn.ed.jp/) |
| 群馬県立西邑楽高等学校 | B05, B06, B07, B08 | [学校公式サイト](https://nishioura-hs.gsn.ed.jp/) |
| 群馬県立渋川青翠高等学校 | B05, B06, B07, B08 | [学校公式サイト](https://seisui-hs.gsn.ed.jp/) |
| 群馬県立高崎北高等学校 | B05, B06, B07, B08 | [学校公式サイト](https://takakita-hs.gsn.ed.jp/) |
| 群馬県立前橋東高等学校 | B05, B06, B07, B08 | [学校公式サイト](https://maehigashi-hs.gsn.ed.jp/) |
| 群馬県立前橋西高等学校 | B05, B06, B07, B08 | [学校公式サイト](https://maenisi-hs.gsn.ed.jp/) |
| 群馬県立太田東高等学校 | B05, B06, B07, B08 | [学校公式サイト](https://tahigasi-hs.gsn.ed.jp/) |
| 群馬県立高崎東高等学校 | B05, B06, B07, B08 | [学校公式サイト](https://takahi-hs.gsn.ed.jp/) |
| 群馬県立藤岡中央高等学校 | B05, B06, B07, B08 | [学校公式サイト](https://ftyuou-hs.gsn.ed.jp/) |
| 群馬県立伊勢崎高等学校 | B05, B06, B07, B08 | [学校公式サイト](https://isesaki-hs.gsn.ed.jp/) |
| 群馬県立太田フレックス高等学校 | B05, B06, B07, B08 | [学校公式サイト](https://otaflex-hs.gsn.ed.jp/) |
| 群馬県立安中総合学園高等学校 | B05, B06, B07, B08 | [学校公式サイト](https://annakasogo-hs.gsn.ed.jp/) |
| 群馬県立勢多農林高等学校 | B05, B06, B07, B08 | [学校公式サイト](https://setano-hs.gsn.ed.jp/) |
| 群馬県立伊勢崎興陽高等学校 | B05, B06, B07, B08 | [学校公式サイト](https://koyo-hs.gsn.ed.jp/) |
| 群馬県立利根実業高等学校 | B05, B06, B07, B08 | [学校公式サイト](https://tonejitu-hs.gsn.ed.jp/) |
| 群馬県立富岡実業高等学校 | B05, B06, B07, B08 | [学校公式サイト](https://tomijitsu-hs.gsn.ed.jp/) |
| 群馬県立新田暁高等学校 | B05, B06, B07, B08 | [学校公式サイト](https://akatsuki-hs.gsn.ed.jp/) |
| 群馬県立大泉高等学校 | B05, B06, B07, B08 | [学校公式サイト](https://oizumi-hs.gsn.ed.jp/) |
| 群馬県立藤岡北高等学校 | B05, B06, B07, B08 | [学校公式サイト](https://fujikita-hs.gsn.ed.jp/) |
| 群馬県立前橋工業高等学校 | B05, B06, B07, B08 | [学校公式サイト](https://maeko-hs.gsn.ed.jp/) |
| 群馬県立高崎工業高等学校 | B05, B06, B07, B08 | [学校公式サイト](https://takako-hs.gsn.ed.jp/) |
| 群馬県立桐生工業高等学校 | B05, B06, B07, B08 | [学校公式サイト](https://kiriko-hs.gsn.ed.jp/) |
| 群馬県立伊勢崎工業高等学校 | B05, B06, B07, B08 | [学校公式サイト](https://iko-hs.gsn.ed.jp/) |
| 群馬県立太田工業高等学校 | B05, B06, B07, B08 | [学校公式サイト](https://tako-hs.gsn.ed.jp/) |
| 群馬県立藤岡工業高等学校 | B05, B06, B07, B08 | [学校公式サイト](https://fujikou-hs.gsn.ed.jp/) |
| 群馬県立前橋商業高等学校 | B05, B06, B07, B08 | [学校公式サイト](https://maesho-hs.gsn.ed.jp/) |
| 群馬県立高崎商業高等学校 | B05, B06, B07, B08 | [学校公式サイト](https://takasyo-hs.gsn.ed.jp/) |
| 群馬県立伊勢崎商業高等学校 | B05, B06, B07, B08 | [学校公式サイト](https://isyo-hs.gsn.ed.jp/) |
| 群馬県立富岡高等学校 | B05, B06, B07, B08 | [学校公式サイト](https://tomioka-hs.gsn.ed.jp/) |
| 群馬県立吾妻中央高等学校 | B05, B06, B07, B08 | [学校公式サイト](https://agachuo-hs.gsn.ed.jp/) |
| 群馬県立渋川工業高等学校 | B05, B06, B07, B08 | [学校公式サイト](https://shibuko-hs.gsn.ed.jp/) |
| 群馬県立桐生清桜高等学校 | B05, B06, B07, B08 | [学校公式サイト](https://kiryuseio-hs.gsn.ed.jp/) |
| 群馬県立沼田高等学校 | B01, B02, B03, B04, B05, B06, B07, B08 | [学校公式サイト](https://numata-hs.ed.jp/) |

## 点検

- 学校コード・行数・列数・B項目以外の値・出典整合・比率計算を検証。
- 公式資料の数値・基準日・場所・URLだけを記録。原資料PDFや画像、本文や実名は格納していない。
- 県・学校によって年度が異なるため横断比較時は要注意。群馬の49校の2024年値は更新候補。
- 追加調査の公開前点検スクリプト：NG 0件。ローカルの実名辞書が未設定のため登録語による実名照合のみ未実施。
- 群馬の更新前の57校の生徒数合計30,903人は年報の3課程合計から統合前の沼田・沼田女子の数値を除いた合計と一致。更新後は8校を2026年値に置き換えたため、年度をまたぐ単純合計を県全体の統計とは比較しない。

- 群馬の共有Excel確認に伴い8校のB05〜B08（32セル）を新規入力し、同一校のB01〜B04も2026年値へ更新。学校別の出典と基準日を更新した。
