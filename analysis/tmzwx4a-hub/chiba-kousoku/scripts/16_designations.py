"""県教委「千葉県県立高等学校における『３つの方針』（スクール・ポリシー）一覧」（令和4年12月版）から、
学校ごとの指定（進学指導重点校など）を拾う。

凡例：☆単位制 ◎進学指導重点校 ◇中高一貫教育重点校 AS地域連携アクティブスクール CSコミュニティ・スクール GSグローバルスクール
入力:  raw/policy/202212-school-policy.pdf
       （https://www.pref.chiba.lg.jp/kyouiku/seisaku/miryoku/koukou/documents/202212-school-policy.pdf）
出力:  processed/school_designations.csv  school_no, credit_system, academic_focus, integrated_jh, active_school, community_school, global_school
使い方（chiba-kousoku/ で）: python -I -X utf8 scripts/16_designations.py
"""
import csv
import re
from pathlib import Path

from pypdf import PdfReader

BASE = Path(__file__).resolve().parent.parent


def main():
    text = "\n".join(p.extract_text() or "" for p in PdfReader(BASE / "raw" / "policy" / "202212-school-policy.pdf").pages)
    text = text.split("＜定時制の課程＞")[0]  # 全日制の表だけ
    lines = text.splitlines()
    starts = [i for i, l in enumerate(lines) if re.match(r"^(\d{3})\s", l)]
    out = {}
    for k, i in enumerate(starts):
        no = lines[i][:3]
        # 学校名の行から、方針の本文（「１ 」や「○」で始まる行）が出るまでの間に印がある
        head = []
        for l in lines[i:starts[k + 1] if k + 1 < len(starts) else len(lines)][:12]:
            if re.match(r"^\s*(１|1)\s", l) and head:
                break
            head.append(l)
        h = " ".join(head)
        d = out.setdefault(no, {"school_no": no, "credit_system": 0, "academic_focus": 0, "integrated_jh": 0,
                                "active_school": 0, "community_school": 0, "global_school": 0})
        d["credit_system"] |= "☆" in h
        d["academic_focus"] |= "◎" in h
        d["integrated_jh"] |= "◇" in h
        d["active_school"] |= bool(re.search(r"\bAS\b|ＡＳ", h))
        d["community_school"] |= bool(re.search(r"\bCS\b|ＣＳ", h))
        d["global_school"] |= bool(re.search(r"\bGS\b|ＧＳ", h))
    rows = sorted(out.values(), key=lambda r: r["school_no"])
    dest = BASE / "processed" / "school_designations.csv"
    with dest.open("w", newline="", encoding="utf-8-sig") as f:
        w = csv.DictWriter(f, fieldnames=list(rows[0].keys()))
        w.writeheader()
        w.writerows(rows)
    names = {r["school_no"]: r["name"] for r in csv.DictReader((BASE / "processed" / "school_codes.csv").open(encoding="utf-8-sig"))}
    for key, label in [("academic_focus", "進学指導重点校"), ("integrated_jh", "中高一貫"), ("active_school", "アクティブスクール"),
                       ("global_school", "グローバル")]:
        hit = [names.get(r["school_no"], r["school_no"]) for r in rows if r[key]]
        print(f"{label} {len(hit)}: {'、'.join(hit)}")
    print(f"{len(rows)} 校 -> {dest}")


if __name__ == "__main__":
    main()
