"""3人の試行：同じ3校を互いに見ずに判定した結果が、どれだけそろうかを数える。

入力：analysis/成果物/trial/trial_<GitHubユーザー名>.csv（trial_template.csv を写して埋めたもの）を全部
実行（リポジトリの直下で）：python -I -X utf8 analysis/src/process/chiba_kousoku_agreement.py
出力：画面と analysis/成果物/trial/result.md（項目ごとの一致・そろわなかったセル・合格の目安）
要るもの：Python 3 だけ（標準ライブラリ）

これは定義書の穴を見つけるための試行で、データ全体の一致率ではない（公表しない）。
そろわなかった項目は、多数決ではなく、原文と定義書で正しい値を決め、定義書の判定の例を直す。
"""
import glob
import os
import sys

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__)))))
sys.path.insert(0, os.path.join(ROOT, "analysis", "src", "common"))
import kousoku_common as kc  # noqa: E402

DIR = os.path.join(kc.OUT_DIR, "trial")
# 比べる列：読めた範囲・直接のリンク・改訂日と22項目、学校外の行動の内訳（schema から。revised_after_notice は改訂日から決まるので比べない）
COMPARE = ["coverage_status", "link_direct", "doc_revised"] + kc.ITEMS + ["off_campus_kinds"]
# そろわなければ必ず定義を見直す列
KEY = {"coverage_status", "black_dye", "part_time_job", "motorbike", "off_campus", "political_activity", "gender_split"}


def norm(col, v):
    v = v.strip()
    if col == "off_campus_kinds":
        return ";".join(sorted(p.strip() for p in v.split(";") if p.strip()))
    return v


def main():
    files = sorted(f for f in glob.glob(os.path.join(DIR, "trial_*.csv")) if not f.endswith("trial_template.csv"))
    if len(files) < 2:
        sys.exit(f"trial_<ユーザー名>.csv が2つ以上要る（今 {len(files)}）：{DIR}")
    people = {}
    for f in files:
        who = os.path.basename(f)[len("trial_"):-len(".csv")]
        people[who] = {r["school_no"]: r for r in kc.read_csv(f)[1]}
    names = list(people)
    schools = sorted(set.intersection(*(set(p) for p in people.values())))

    out = [f"# 3人の試行の結果\n\n- 判定した人：{', '.join(names)}\n- 学校：{', '.join(schools)}\n"
           "- **定義書の穴を見つけるための試行。データ全体の一致率として公表しない**\n"]
    rows, diffs, blanks, agree_cells, cells = [], [], [], 0, 0
    for col in COMPARE:
        ok = n = 0
        for s in schools:
            vals = {w: norm(col, people[w][s].get(col, "")) for w in names}
            if col != "off_campus_kinds" and not any(vals.values()):
                blanks.append((col, s))  # 全員空欄＝埋め忘れか、全員が確かめられないとした。一致に数えない
                continue
            n += 1
            cells += 1
            if len(set(vals.values())) == 1:
                ok += 1
                agree_cells += 1
            else:
                diffs.append((col, s, vals))
        need = "定義を見直す" if n and ((col in KEY and ok < n) or ok * 3 < n * 2) else ("全員空欄" if not n else "そのまま")
        rows.append((col, ok, n, need))

    rate = agree_cells / cells * 100 if cells else 0
    items_ok = all(ok * 3 >= n * 2 for _, ok, n, _ in rows if n)
    keys_ok = all(ok == n for c, ok, n, _ in rows if c in KEY)
    out.append(f"## 合格の目安\n\n| 目安 | 結果 |\n|---|---|\n"
               f"| 全セルの一致 80% 以上 | {rate:.0f}%（{agree_cells}/{cells}）→ {'OK' if rate >= 80 else 'NG'} |\n"
               f"| どの項目も 3校中2校以上で全員一致 | {'OK' if items_ok else 'NG'} |\n"
               f"| 大事な項目（{', '.join(sorted(KEY))}）は全部一致 | {'OK' if keys_ok else 'NG'} |\n")
    out.append("## 項目ごと\n\n| 項目 | 全員一致した学校 | どうするか |\n|---|---|---|\n"
               + "".join(f"| `{c}` | {ok}/{n} | {need} |\n" for c, ok, n, need in rows))
    out.append("## そろわなかったセル（原文と定義書で正しい値を決める）\n\n| 項目 | 学校 | " + " | ".join(names) + " |\n|---|---|"
               + "---|" * len(names) + "\n"
               + "".join(f"| `{c}` | {s} | " + " | ".join(v[w] or "（空欄）" for w in names) + " |\n" for c, s, v in diffs))
    text = "\n".join(out)
    with open(os.path.join(DIR, "result.md"), "w", encoding="utf-8") as f:
        f.write(text)
    print(text)


if __name__ == "__main__":
    main()
