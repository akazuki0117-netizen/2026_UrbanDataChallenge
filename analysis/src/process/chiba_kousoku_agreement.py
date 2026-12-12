"""判定がどれだけそろうかを数える。2つの使い方がある。

--double（12/6 から。本番の二重確認）：
  check_plan で選んだセルを、確かめる人が担当の値を見ずに埋めた double_<確かめる人>.csv と、
  担当の作業ファイル kousoku_items_<担当>.csv の値を比べる
  実行：python -I -X utf8 analysis/src/process/chiba_kousoku_agreement.py --double
  出力：analysis/成果物/work/double_result.md（全体・項目ごとの一致率、そろわなかったセル）
  一致の数え方：同じ値＝一致。2人とも空欄＝「確かめられない」で一致。片方だけ空欄・値が違う＝不一致
  この一致率は v1.0 の品質の説明に使う（件数と一緒に出す）

引数なし（12/7〜8 に予定していた3人の試行。二重確認に置き換えた）：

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


def double():
    plan = {(r["school_no"], r["course"], r["column"]): r for r in kc.read_csv(os.path.join(kc.WORK_DIR, "check_plan.csv"))[1]}
    work = {}
    for f in glob.glob(os.path.join(kc.WORK_DIR, "kousoku_items_*.csv")):
        for r in kc.read_csv(f)[1]:
            work[kc.key(r)] = r
    cells = []
    for f in sorted(glob.glob(os.path.join(kc.WORK_DIR, "double_*.csv"))):
        who = os.path.basename(f)[len("double_"):-len(".csv")]
        for d in kc.read_csv(f)[1]:
            k = (d["school_no"], d["course"], d["column"])
            if k not in plan or k[:2] not in work:
                continue
            a, b = norm(k[2], work[k[:2]].get(k[2], "")), norm(k[2], d.get("value", ""))
            cells.append((k, plan[k]["worker"], who, a, b, a == b))
    if not cells:
        sys.exit("比べるセルが無い（double_<確かめる人>.csv と担当の作業ファイルが要る）")
    by = {}
    for k, _, _, _, _, ok in cells:
        by.setdefault(k[2], []).append(ok)
    n_ok = sum(c[5] for c in cells)
    out = ["# 二重確認の一致率", "",
           f"- 比べたセル：{len(cells)}。一致：{n_ok}（{n_ok / len(cells) * 100:.1f}%）",
           "- 数え方：同じ値＝一致、2人とも空欄＝一致（確かめられない、で同じ）、片方だけ空欄・値が違う＝不一致",
           "- セルの選び方は check_plan.md（抽象的な言葉の判定がある8項目を多めに入れているので、全体の一致率より低めに出やすい）", "",
           "## 項目ごと", "", "| 項目 | 一致 / 比べた | 一致率 |", "|---|--:|--:|"]
    out += [f"| `{c}` | {sum(v)}/{len(v)} | {sum(v) / len(v) * 100:.0f}% |" for c, v in sorted(by.items())]
    out += ["", "## そろわなかったセル", "",
            "原文と定義書で正しい値を決め、理由の欄に「定義書の解釈が違う／原文の読み取りが違う／根拠のページが違う／AI の下書きの誤り」のどれかを書く。", "",
            "| 学校 | 課程 | 項目 | 担当（値） | 確かめた人（値） | 理由 |", "|---|---|---|---|---|---|"]
    out += [f"| {k[0]} | {k[1]} | `{k[2]}` | {w}（{a or '空欄'}） | {r}（{b or '空欄'}） | |" for k, w, r, a, b, ok in cells if not ok]
    text = "\n".join(out) + "\n"
    with open(os.path.join(kc.WORK_DIR, "double_result.md"), "w", encoding="utf-8", newline="") as f:
        f.write(text)
    print(text)


def main():
    if "--double" in sys.argv[1:]:
        return double()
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
