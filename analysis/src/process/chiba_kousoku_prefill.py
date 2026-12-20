"""AI の判定（tmzwx4a-hub、項目表 v0.2）を、定義書（24項目）の形に置き換えて、作業表に下書きとして流し込む。

人の作業を「一から読む」から「下書きを元の文書と見比べて直す」に変えるためのもの。流し込んだ行は
method=AI下書き＋確認、worker は空（人が見比べたら自分の名前を入れる）。確かめるまでは確定にしない。

実行（リポジトリの直下で）：python -I -X utf8 analysis/src/process/chiba_kousoku_prefill.py [--dry-run]
  まだ誰も手を付けていない行（worker・coverage_status・値がすべて空）だけに書く。人が触った行は変えない
入力（読むだけ）：
  analysis/tmzwx4a-hub/chiba-kousoku/processed/public/rules_values.csv（46項目の判定と根拠のページ）
  analysis/tmzwx4a-hub/chiba-kousoku/processed/schools_doc.csv（文書の情報・見直しの手続き）
  analysis/tmzwx4a-hub/chiba-kousoku/processed/fetch_status.csv（県の一覧のリンクの行き先）
  analysis/tmzwx4a-hub/chiba-kousoku/scripts/27_team_format.py（v0.2 → 定義書の値の置き換え。同じ決まりを使う）
  analysis/成果物/data/hair_keyword_check.csv（黒染めの指導のページ。人が確かめたもの）
要るもの：Python 3 だけ（標準ライブラリ）

定義書の 12/6 の決まりに合わせて、27_team_format.py の置き換えを次のように直している：
  見直しの手続きの4列は「なし」→「書いていない」、reason_stated は「全体の目的だけ」→「一部」、
  cold_wear の「華美でない」→「抽象的な表現のみ」、アルバイトの届出 →「届出制」、バイクは免許と通学のいちばん強い規制、
  保護者の関わり・学校外の行動（と内訳）・政治的活動・読めた範囲・直接のリンクを足す、
  一部しか読めない行は「書いていない」を空欄に、文書が見つからない行は全部空欄。
本文は書かない。evidence は「列名=場所」（p.4、2:p.4 は doc_url の2番目の文書）だけ。
"""
import importlib.util
import os
import sys
from collections import Counter

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__)))))
sys.path.insert(0, os.path.join(ROOT, "analysis", "src", "common"))
import kousoku_common as kc  # noqa: E402

TZP = os.path.join(kc.TZ, "processed")
_spec = importlib.util.spec_from_file_location("team_format", os.path.join(kc.TZ, "scripts", "27_team_format.py"))
tf = importlib.util.module_from_spec(_spec)
_spec.loader.exec_module(tf)

STRENGTH = ["banned", "permission", "notification", "allowed"]  # 強い順
JP = {"banned": "禁止", "permission": "許可制", "notification": "届出制", "allowed": "自由"}
OBSOLETE = ("part_time_job：届出制", "cold_wear：「華美でない」", "reason_stated：理由が", "motorbike：免許と通学")


def revised(ver):
    """文書の版の書き方から doc_revised を作る。年度なら YYYY年度。"""
    import re
    s = re.sub(r"\s", "", ver or "")
    m = re.search(r"(令和|平成|R|H)(\d+|元)年度", s)
    if m:
        base = 2018 if m.group(1) in ("令和", "R") else 1988
        return f"{base + (1 if m.group(2) == '元' else int(m.group(2)))}年度"
    m = re.search(r"(20\d\d)年度", s)
    if m:
        return f"{m.group(1)}年度"
    return tf.revised_of(ver)


def strongest(*vals):
    for s in STRENGTH:
        if s in vals:
            return JP[s]
    return "書いていない" if any(v == "not_mentioned" for v in vals) else ""


def main():
    dry = "--dry-run" in sys.argv
    cols, work = kc.read_csv(kc.WORK)
    rv = kc.read_csv(os.path.join(TZP, "public", "rules_values.csv"))[1]
    sd = {kc.key(r): r for r in kc.read_csv(os.path.join(TZP, "schools_doc.csv"))[1]}
    fs = {r["school_no"]: r for r in kc.read_csv(os.path.join(TZP, "fetch_status.csv"))[1]}
    hk = kc.read_csv(os.path.join(kc.DATA, "hair_keyword_check.csv"))[1]
    items_by = {}
    for r in rv:
        items_by.setdefault(kc.key(r), {})[r["item"]] = r

    counts, done, skipped = Counter(), 0, 0
    for row in work:
        k = kc.key(row)
        touched = row["worker"] or row["coverage_status"] or any(row[c] for c in kc.ITEMS)
        if touched:
            skipped += 1
            continue
        f = fs.get(row["school_no"], {})
        nc = f.get("needs_check", "")
        link = "" if not f else ("はい" if not nc else "いいえ")
        notes = []
        if k not in items_by:
            row.update(link_direct=link, method="",
                       note="AI 下書きなし：校則の文書が画像の PDF で文字が取れず、AI は判定していない。目で読む")
            counts[("coverage_status", "（下書きなし）")] += 1
            done += 1
            continue
        its = items_by[k]
        items = {i: r["value"] for i, r in its.items()}
        doc = sd.get(k, {})
        cov = {"complete": "全部", "partial": "一部", "missing": "見つからない"}.get(doc.get("source_coverage", ""), "")
        row.update(coverage_status=cov, link_direct=link, checked_on=next(iter(its.values()))["retrieved_at"],
                   method="AI下書き＋確認", worker="")
        if cov == "見つからない":
            row["coverage_note"] = "AI の取得（2026-11-28）で、県の一覧からたどった先に校則の本文が見つからなかった。人がもう一度探す"
            row["note"] = "AI 下書き（人の確認前）"
            counts[("coverage_status", cov)] += 1
            done += 1
            continue
        if cov == "一部":
            row["coverage_note"] = "AI の取得で、校則の文書の一部しか取れなかった（読めなかった範囲を人が確かめる）"

        # 18項目：27_team_format.py と同じ置き換え、そのあと 12/6 の決まりで直す
        doc_for_tf = {"has_rationale": doc.get("has_rationale"), "has_revision_procedure": doc.get("has_revision_procedure"),
                      "student_voice_in_revision": doc.get("student_voice_in_revision")}
        vals, tf_notes, src = tf.convert(items, doc_for_tf)
        notes += [n for n in tf_notes if not n.startswith(OBSOLETE)]
        for c in ["revision_procedure", "student_voice", "penalty_stated"]:
            if vals.get(c) == "なし":
                vals[c] = "書いていない"
        vals["reason_stated"] = {"per_rule": "あり", "per_chapter": "あり", "overall": "一部", "none": "書いていない"}.get(
            doc.get("has_rationale"), "")
        ow, sw = items.get("outerwear"), items.get("sweater")
        if vals.get("cold_wear") == "あり" and not ({ow, sw} & {"color_specified", "designated", "banned_indoor"}):
            vals["cold_wear"] = "抽象的な表現のみ"
        vals["part_time_job"] = {"banned": "禁止", "permission": "許可制", "notification": "届出制",
                                 "allowed": "自由"}.get(items.get("part_time_job"), "書いていない")
        ml, mc = items.get("motorbike_license"), items.get("motorbike_commute")
        vals["motorbike"] = strongest(ml, mc) or "書いていない"
        if "unclear" in (ml, mc):
            notes.append("motorbike：AI が決めきれない規定がある")
        # 足した項目
        vals["guardian_voice"] = {"yes": "あり", "none": "書いていない"}.get(doc.get("guardian_voice_in_revision"), "")
        kinds, vague, mentioned = [], False, False
        for item, label, concrete in [("curfew_overnight", "外泊・夜間", {"night_banned", "permission", "notification", "time_specified"}),
                                      ("restricted_places", "場所", {"banned", "time_limited"}),
                                      ("dating", "異性交際", {"restricted"}),
                                      ("sns", "SNS", {"rules_stated"})]:
            v = items.get(item)
            if v in concrete:
                kinds.append(label)
            elif v == "vague":
                vague = True
            elif v == "unclear":
                notes.append(f"off_campus：{label}について AI が決めきれない")
            if v == "not_mentioned":
                mentioned = True
        vals["off_campus"] = "あり" if kinds else "抽象的な表現のみ" if vague else "書いていない" if mentioned else ""
        row["off_campus_kinds"] = ";".join(kinds)
        src["off_campus"] = ["curfew_overnight", "restricted_places", "dating", "sns"]
        pa = items.get("political_activity")
        vals["political_activity"] = {"banned_on_campus": "校内だけ制限", "notification": "校外は届出制", "allowed": "自由",
                                      "not_mentioned": "書いていない"}.get(pa, "")
        if pa in ("restricted", "unclear"):
            notes.append(f"political_activity：AI の判定が「{'学業に支障のない範囲で' if pa == 'restricted' else '決めきれない'}」。人が決める")
        src["political_activity"] = ["political_activity"]
        src["part_time_job"] = ["part_time_job"]
        src["motorbike"] = ["motorbike_license", "motorbike_commute"]

        # 文書：根拠に使われた URL のうち、いちばん多いものを本体として最初に
        used = Counter(r["source_url"] for i, r in its.items() if r["value"] != "not_mentioned" and r["source_url"])
        urls = [u for u, _ in used.most_common()]
        main_file = next((r["source_file"] for r in its.values() if urls and r["source_url"] == urls[0]), "")
        row["doc_url"] = ";".join(urls)
        row["doc_title"] = tf.doc_title_of([t for t in doc.get("doc_titles", "").split(" / ") if t])
        row["doc_format"] = "テキストPDF" if main_file.endswith(".pdf") else ("ウェブページ" if main_file else "")
        row["doc_revised"] = revised(doc.get("doc_version"))

        # 黒染めの指導：語の確認で人が確かめたページ（あり の学校だけ）
        for h in hk:
            if h["school_no"] == row["school_no"] and row["course"] == "全日制" and h["black_dye_pages"]:
                if h["url"] not in urls:
                    urls.append(h["url"])
                    row["doc_url"] = ";".join(urls)
                vals["black_dye"] = "あり"
                n = urls.index(h["url"]) + 1
                its["_black_dye"] = {"value": "x", "source_url": h["url"], "source_file": h["file"],
                                     "page": h["black_dye_pages"].split(";")[0]}
                src["black_dye"] = ["_black_dye"]
            if h["school_no"] == row["school_no"] and row["course"] == "全日制" and h["jige_pages"]:
                notes.append(f"jige_shomei：語の確認で、生まれつきの髪の扱いの記述が {h['file']} p.{h['jige_pages']} にある（人が値を決める）")

        # 一部しか読めない行は、見つからないことを「書いていない」にしない
        for c in kc.ITEMS:
            v = vals.get(c, row.get(c, ""))
            if cov == "一部" and v == "書いていない":
                v = ""
            row[c] = v
            counts[(c, v or "（空欄）")] += 1
        counts[("coverage_status", cov)] += 1

        # 根拠の場所
        ev = []
        for col, srcs in src.items():
            if row.get(col) in ("", "書いていない"):
                continue
            places = []
            for i in srcs:
                r = its.get(i)
                if not r or r["value"] == "not_mentioned" or not r["source_url"]:
                    continue
                n = urls.index(r["source_url"]) + 1 if r["source_url"] in urls else 0
                place = f"p.{r['page']}" if r["page"] else "本文"
                places.append((f"{n}:" if n > 1 else "") + place)
            if places:
                ev.append(f"{col}=" + "・".join(dict.fromkeys(places)))
        row["evidence"] = ";".join(ev)
        row["revised_after_notice"] = kc.after_notice(row["doc_revised"])
        row["note"] = "／".join(["AI 下書き（tmzwx4a-hub の項目表 v0.2 から変換、人の確認前）",
                                 "black_dye（語の確認で見つかった学校以外）・club_required・gender_split は人が読む"] + notes)
        done += 1

    if not dry:
        kc.write_csv(kc.WORK, kc.COLS, work)
    print(f"下書きを入れた行 {done}、人が触っていたので変えなかった行 {skipped}{'（--dry-run：書いていない）' if dry else ''}")
    for c in ["coverage_status", "reason_stated", "part_time_job", "motorbike", "off_campus", "political_activity",
              "guardian_voice", "cold_wear", "black_dye"]:
        print(f"  {c}: " + "、".join(f"{v} {n}" for (cc, v), n in sorted(counts.items()) if cc == c))


if __name__ == "__main__":
    main()
