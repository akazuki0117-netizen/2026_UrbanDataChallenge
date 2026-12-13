"""作業表から、公開する校則データ（CSV・JSON）を analysis/dataset/chiba-kousoku-data/ に作る。

実行（リポジトリの直下で）：
  python -I -X utf8 analysis/src/process/chiba_kousoku_release.py --version v1.0
要るもの：Python 3 だけ（標準ライブラリ）

作るもの：
- kousoku_items.csv：作業表から作業用の列（worker・method・reviewer・reviewed_on・review_result・note）を落としたもの
- kousoku.json：chiba_kousoku_to_json.py で作るアプリ向けの JSON（人の名前と自由記述は入れない）
- kousoku_items_schema.csv・criteria_mapping.csv：列・値の定義と外の基準の対応（analysis/成果物/data/ の写し）

作業表（analysis/dataset/processed/chiba/kousoku_items.csv）が正本。公開する側は手で直さず、作業表を直してから作り直す。
"""
import csv
import io
import os
import shutil
import subprocess
import sys

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__)))))
WORK = os.path.join(ROOT, "analysis", "dataset", "processed", "chiba", "kousoku_items.csv")
DATA = os.path.join(ROOT, "analysis", "成果物", "data")
OUT = os.path.join(ROOT, "analysis", "dataset", "chiba-kousoku-data")
TO_JSON = os.path.join(ROOT, "analysis", "src", "process", "chiba_kousoku_to_json.py")
WORK_COLS = ["worker", "method", "reviewer", "reviewed_on", "review_result", "note"]


def main():
    if "--version" not in sys.argv:
        sys.exit("--version（例：v1.0）を付ける")
    version = sys.argv[sys.argv.index("--version") + 1]
    os.makedirs(OUT, exist_ok=True)

    with io.open(WORK, encoding="utf-8-sig", newline="") as f:
        reader = csv.DictReader(f)
        cols = [c for c in reader.fieldnames if c not in WORK_COLS]
        rows = [{c: r[c] for c in cols} for r in reader]
    csv_out = os.path.join(OUT, "kousoku_items.csv")
    with io.open(csv_out, "w", encoding="utf-8-sig", newline="") as f:
        w = csv.DictWriter(f, fieldnames=cols, lineterminator="\n")
        w.writeheader()
        w.writerows(rows)
    print(f"{len(rows)}行×{len(cols)}列を書いた：{csv_out}")

    for name in ["kousoku_items_schema.csv", "criteria_mapping.csv"]:
        shutil.copyfile(os.path.join(DATA, name), os.path.join(OUT, name))

    r = subprocess.run([sys.executable, "-I", "-X", "utf8", TO_JSON, "--version", version, WORK,
                        os.path.join(OUT, "kousoku.json")], capture_output=True, text=True, encoding="utf-8")
    print(r.stdout.strip() or r.stderr.strip())
    sys.exit(r.returncode)


if __name__ == "__main__":
    main()
