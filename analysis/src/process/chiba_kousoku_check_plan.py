"""人の確認で見るセルを決める（必ず見るセル＋層化抽出＋独立の二重確認）。

2人・2日で全セルを元の文書と見比べるのは難しい。そこで、誤りが起きやすいセルを必ず見て、
残りは偏りなく抜き取り、一部のセルは2人が互いに見ずに判定して一致率を出す（12/6 の GPT のレビュー）。

実行（リポジトリの直下で）：
  python -I -X utf8 analysis/src/process/chiba_kousoku_check_plan.py [--seed 20261208] [--rate 0.15] [--double 0.10] [--force]
出力（analysis/成果物/work/）：
  check_plan.csv             見るセルの一覧（学校・課程・列・見る理由・担当・確かめる人・二重確認か・その時点の値）
  check_plan.md              数の集計と、抽出の条件（乱数のシード・割合）。同じ条件で流せば同じ結果になる
  double_<確かめる人>.csv     二重確認のセル。確かめる人が、担当の直した値を見ずに埋める
すでに check_plan.csv があれば上書きしない（--force で上書き。二重確認の記入が消えるので注意）
要るもの：Python 3 だけ（標準ライブラリ）

見るセルの決め方
  必ず見る（全部）：
    1. 要確認の印（note の「要確認（12/6 の語の照合）」に書いた列）
    2. AI の下書きが無かった7校の全項目
    3. 大事な7項目の全行（coverage_status と 6項目）
    4. 根拠のページが要るのに evidence に無い値
  抜き取り：必ず見るセルを除いた残りから、層（項目のまとまり × 文書の形式 × 値の区分）ごとに --rate の割合を
            乱数で選ぶ（どの層も1つは選ぶ）。学校番号の順に偏らない
  二重確認：見るセル全体から --double の割合。抽象的な言葉の判定がある8項目を先に入れる
文書が見つからない行（coverage_status=見つからない）は、項目がすべて空欄なので見るセルに入れない（文書を探すのは別の作業）。
"""
import argparse
import os
import random
import re
import sys
from collections import Counter, defaultdict

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__)))))
sys.path.insert(0, os.path.join(ROOT, "analysis", "src", "common"))
import kousoku_common as kc  # noqa: E402

NO_DRAFT = {"010", "055", "100", "068", "069", "030", "087"}  # AI の下書きが無かった7校（全日制）
KEY_ITEMS = ["black_dye", "part_time_job", "motorbike", "off_campus", "political_activity", "gender_split"]
ABSTRACT = {"hair_dye", "hairstyle", "underwear_color", "socks_shoes", "cold_wear", "makeup", "accessories", "off_campus"}
NO_PAGE = {"gender_split": "なし"}  # 文書全体に無いことを表す値。ページは書けない（書いていない と同じ扱い）
FLAG = "要確認（12/6 の語の照合）："
PLAN_COLS = ["school_no", "course", "school_name", "column", "reasons", "worker", "reviewer", "double",
             "value_at_plan", "evidence_at_plan"]
DOUBLE_COLS = ["school_no", "course", "school_name", "column", "ai_draft", "value", "evidence", "note"]


def flagged(note):
    """note の要確認の印から列名を取り出す。"""
    if FLAG not in note:
        return set()
    seg = note.split(FLAG, 1)[1]
    return {c for c in kc.ITEMS if re.search(rf"(^|[、・\s]){re.escape(c)}（", seg)}


def evidence_cols(ev):
    return {p.split("=", 1)[0].strip() for p in ev.split(";") if "=" in p}


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--seed", type=int, default=20261208)
    ap.add_argument("--rate", type=float, default=0.15)
    ap.add_argument("--double", type=float, default=0.10)
    ap.add_argument("--force", action="store_true")
    a = ap.parse_args()

    out_csv = os.path.join(kc.WORK_DIR, "check_plan.csv")
    if os.path.exists(out_csv) and not a.force:
        sys.exit(f"もうあるので書かない：{out_csv}（上書きは --force。二重確認の記入が消える）")

    _, rows = kc.read_csv(kc.WORK)
    rng = random.Random(a.seed)
    must, rest = {}, []  # (school_no, course, col) -> reasons
    for r in rows:
        if r["coverage_status"] == "見つからない":
            continue
        k = kc.key(r)
        ev = evidence_cols(r.get("evidence", ""))
        cols = ["coverage_status"] + kc.ITEMS
        for c in cols:
            why = []
            if c in flagged(r.get("note", "")):
                why.append("要確認")
            if r["course"] == "全日制" and r["school_no"] in NO_DRAFT:
                why.append("下書きの無かった7校")
            if c == "coverage_status" or c in KEY_ITEMS:
                why.append("大事な7項目")
            if c in kc.NEED_EVIDENCE and r.get(c) and r.get(c) not in ("書いていない", NO_PAGE.get(c)) and c not in ev:
                why.append("根拠のページが無い")
            if why:
                must[k + (c,)] = why
            else:
                rest.append((r, c))

    # 層化抽出：項目のまとまり × 文書の形式 × 値の区分
    strata = defaultdict(list)
    for r, c in rest:
        group = kc.SCHEMA_BY_COL[c]["group"]
        kind = kc.KINDS.get(c, {}).get(r.get(c, ""), "空欄" if not r.get(c) else "その他")
        strata[(group, r.get("doc_format") or "不明", kind)].append((r, c))
    sampled = {}
    for s in sorted(strata):
        cells = strata[s]
        n = max(1, round(len(cells) * a.rate))
        for r, c in rng.sample(cells, min(n, len(cells))):
            sampled[kc.key(r) + (c,)] = ["抜き取り"]

    plan = {**must, **sampled}
    by_key = {kc.key(r): r for r in rows}

    # 二重確認：抽象的な言葉の判定がある8項目を先に、残りを乱数で
    keys = sorted(plan)
    n_double = round(len(keys) * a.double)
    pri = [k for k in keys if k[2] in ABSTRACT and by_key[k[:2]].get(k[2]) not in ("", "書いていない")]
    rng.shuffle(pri)
    other = [k for k in keys if k not in set(pri)]
    rng.shuffle(other)
    half = n_double // 2
    double = set(pri[:half]) | set(other[:n_double - min(half, len(pri))])

    out, dbl = [], defaultdict(list)
    for k in keys:
        r = by_key[k[:2]]
        worker = kc.assignee(r["school_no"], r["course"])
        reviewer = kc.REVIEWER.get(worker, "")
        cell_ev = ";".join(p for p in r.get("evidence", "").split(";") if p.split("=", 1)[0].strip() == k[2])
        out.append({"school_no": k[0], "course": k[1], "school_name": r["school_name"], "column": k[2],
                    "reasons": "・".join(plan[k]), "worker": worker, "reviewer": reviewer,
                    "double": "はい" if k in double else "", "value_at_plan": r.get(k[2], ""),
                    "evidence_at_plan": cell_ev})
        if k in double:
            dbl[reviewer].append({"school_no": k[0], "course": k[1], "school_name": r["school_name"],
                                  "column": k[2], "ai_draft": r.get(k[2], "")})

    kc.write_csv(out_csv, PLAN_COLS, out)
    for who, rs in dbl.items():
        kc.write_csv(os.path.join(kc.WORK_DIR, f"double_{who}.csv"), DOUBLE_COLS, rs)

    total = len(rows) * (1 + len(kc.ITEMS))
    reasons = Counter(x for v in must.values() for x in v)
    per = Counter(o["worker"] for o in out)
    md = ["# 人の確認で見るセル（check_plan）", "",
          f"- 作った日の作業表から、`chiba_kousoku_check_plan.py --seed {a.seed} --rate {a.rate} --double {a.double}` で作った（同じ条件で流せば同じ結果）",
          f"- 対象のセル：{total}（{len(rows)}行 × coverage_status と22項目）。文書が見つからない行は除く", "",
          "| 区分 | セル |", "|---|--:|",
          f"| 必ず見る | {len(must)} |"]
    md += [f"| 　うち {k} | {v} |" for k, v in reasons.most_common()]
    md += [f"| 抜き取り（残り {len(rest)} から、{len(strata)} の層ごとに {int(a.rate * 100)}%） | {len(sampled)} |",
           f"| **見るセルの合計** | **{len(plan)}** |",
           f"| 二重確認（見るセルの {int(a.double * 100)}%。抽象的な言葉の判定がある8項目を半分） | {len(double)} |", "",
           "必ず見るセルの理由は重なることがある（1つのセルを2回数えない。合計は重なりを除いた数）。", "",
           "| 担当 | 見るセル | 二重確認で確かめる人が埋めるセル |", "|---|--:|--:|"]
    md += [f"| {w} | {per[w]} | {len(dbl.get(kc.REVIEWER.get(w, ''), []))} |" for w in sorted(per)]
    md += ["", "## 二重確認のしかた", "",
           "1. 確かめる人は、自分の `double_<自分>.csv` を、**担当の直した値を見る前に**埋める（AI の下書き `ai_draft` と元の文書は見てよい）",
           "2. 埋めるのは `value`（定義書の値）・`evidence`（ページ）・`note`（迷ったこと）。確かめられなければ空欄",
           "3. 担当のファイルが終わったら、一致率を出す（`chiba_kousoku_agreement.py --double`）",
           "4. そろわなかったセルは、多数決ではなく原文と定義書で決め、理由を4つに分ける：定義書の解釈が違う／原文の読み取りが違う／根拠のページが違う／AI の下書きの誤り"]
    with open(os.path.join(kc.WORK_DIR, "check_plan.md"), "w", encoding="utf-8", newline="") as f:
        f.write("\n".join(md) + "\n")
    print("\n".join(md[:20]))


if __name__ == "__main__":
    main()
