"""作業表を担当ごとのファイルに分ける・担当ごとのファイルを作業表にまとめる。

3人が同じ CSV を直すと、git でぶつかったり、Excel の保存で学校番号（001 → 1）や文字コードが壊れたりする。
そこで、担当ごとに別のファイルで作業し、最後にこのスクリプトでまとめる。

実行（リポジトリの直下で）：
  python -I -X utf8 analysis/src/process/chiba_kousoku_work.py split [--force]
      作業表を analysis/成果物/work/kousoku_items_<担当>.csv に分ける（担当は定義書 6章。kousoku_common.ASSIGN）
      すでにファイルがあれば上書きしない（--force で上書き。人の作業が消えるので注意）
  python -I -X utf8 analysis/src/process/chiba_kousoku_work.py merge
      work/ のファイルを全部読み、作業表の同じ行を置き換える。revised_after_notice は doc_revised から入れ直す
      学校の列が学校の一覧と違う（学校番号の 0 が消えたなど）・同じ行が2つのファイルにある、ときはまとめない
  まとめたあと、検証スクリプト（chiba_kousoku_validate.py）を流す
要るもの：Python 3 だけ（標準ライブラリ）
"""
import io
import os
import sys
from glob import glob

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__)))))
sys.path.insert(0, os.path.join(ROOT, "analysis", "src", "common"))
import kousoku_common as kc  # noqa: E402


def path_of(who):
    return os.path.join(kc.WORK_DIR, f"kousoku_items_{who}.csv")


def split(force):
    _, rows = kc.read_csv(kc.WORK)
    by = {}
    for r in rows:
        by.setdefault(kc.assignee(r["school_no"], r["course"]), []).append(r)
    if "" in by:
        sys.exit(f"担当が決まらない行がある：{[kc.key(r) for r in by['']]}")
    for who, rs in by.items():
        p = path_of(who)
        if os.path.exists(p) and not force:
            print(f"もうあるので書かない：{p}（上書きは --force。人の作業が消える）")
            continue
        kc.write_csv(p, kc.COLS, rs)
        print(f"{who}：{len(rs)}行 → {p}")


def read_any(path):
    """UTF-8（BOM あり・なし）で読む。Excel が Shift_JIS で保存したときは読み直して知らせる。"""
    try:
        return kc.read_csv(path), ""
    except UnicodeDecodeError:
        import csv
        with io.open(path, encoding="cp932", newline="") as f:
            r = csv.DictReader(f)
            return (r.fieldnames, list(r)), "Shift_JIS で保存されていた（Excel で保存した？）。まとめるときに UTF-8 に直す"


def merge():
    files = sorted(glob(os.path.join(kc.WORK_DIR, "kousoku_items_*.csv")))
    if not files:
        sys.exit(f"作業ファイルが無い：{kc.WORK_DIR}（先に split）")
    ref = {kc.key(r): r for r in kc.read_csv(kc.SCHOOLS)[1]}
    base = {kc.key(r): r for r in kc.read_csv(kc.WORK)[1]}

    def changed_cols(r):
        b = base.get(kc.key(r), {})
        return {c for c in kc.COLS if c != "revised_after_notice" and r.get(c, "") != b.get(c, "")}

    errors, seen, incoming = [], {}, {}
    for p in files:
        (header, rows), warn = read_any(p)
        name = os.path.basename(p)
        if warn:
            print(f"[WARN] {name}：{warn}")
        if set(header or []) != set(kc.COLS):
            errors.append(f"{name}：列が定義と違う（足りない {sorted(set(kc.COLS) - set(header or []))}、"
                          f"余計 {sorted(set(header or []) - set(kc.COLS))}）")
            continue
        for r in rows:
            k = kc.key(r)
            if k not in ref:
                errors.append(f"{name}：学校の一覧に無い行 {k}（学校番号の先頭の 0 が消えていないか。001 → 1 など）")
                continue
            bad = [c for c in kc.SCHOOL_COLS if r[c] != ref[k][c]]
            if bad:
                errors.append(f"{name}：{k} の学校の列が書き換わっている {bad}")
            if k in seen:
                a, b = changed_cols(incoming[k]), changed_cols(r)
                both = sorted(a & b)
                how = (f"同じセルを2人が変えた {both}" if both else
                       f"同じ行の別のセルを変えた（{seen[k]}：{sorted(a) or 'なし'}、{name}：{sorted(b) or 'なし'}）")
                errors.append(f"{name}：{k} が {seen[k]} にもある。{how}（同じ行を2人で直さない。担当の方に寄せる）")
            seen[k] = name
            r["revised_after_notice"] = kc.after_notice(r["doc_revised"].strip())
            incoming[k] = r
    if errors:
        for e in errors:
            print("[ERROR]", e)
        sys.exit("まとめなかった（上の ERROR を直してから、もう一度 merge）")
    _, work = kc.read_csv(kc.WORK)
    changed = 0
    for i, r in enumerate(work):
        new = incoming.get(kc.key(r))
        if new is not None:
            if any(new.get(c, "") != r.get(c, "") for c in kc.COLS):
                changed += 1
            work[i] = new
    kc.write_csv(kc.WORK, kc.COLS, work)
    print(f"{len(files)}ファイル・{len(incoming)}行を読み、{changed}行が変わった → {kc.WORK}")
    print("次に：python -I -X utf8 analysis/src/process/chiba_kousoku_validate.py")


if __name__ == "__main__":
    cmd = sys.argv[1] if len(sys.argv) > 1 else ""
    if cmd == "split":
        split("--force" in sys.argv)
    elif cmd == "merge":
        merge()
    else:
        sys.exit(__doc__)
