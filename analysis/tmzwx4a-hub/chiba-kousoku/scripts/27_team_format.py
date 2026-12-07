"""AI の判定（項目表 v0.2、46項目）を、チームの「校則データ項目定義書」（docs/校則データ項目定義書.md、12/2 たたき台、18項目）の
作業表の形に変換する。人の確認前の「AI 下書き」として、チームの作業表とは別のファイルに書く（共有の作業表は書き換えない）。

定義書の決まりに合わせること:
  - 本文を書かない。evidence は「列名=場所」（ファイル名・ページ）だけ
  - 値は定義書の値だけを使う。対応が決めきれないものは note に「要読み合わせ」と書く
  - 定義書にあって項目表 v0.2 にない列（black_dye・club_required）は空のまま
  - 原文が取れていない学校・県の一覧以外からたどった文書は note に書く
入力:  analysis/dataset/processed/chiba/kousoku_items.csv（チームの作業表。学校・課程・掲載先 URL を使う）、
       processed/coded/*.json（手元だけ）、processed/attachments.csv、processed/manual_sources.csv
出力:  processed/public/kousoku_items_ai_draft.csv（チームの作業表と同じ列）、
       processed/public/kousoku_items_mapping_counts.csv（変換の内訳。読み合わせ用）
使い方（chiba-kousoku/ で）: python -I -X utf8 scripts/27_team_format.py
"""
import csv
import json
import re
from collections import Counter
from pathlib import Path

BASE = Path(__file__).resolve().parent.parent
REPO = BASE.parents[2]
TEAM = REPO / "analysis" / "dataset" / "processed" / "chiba" / "kousoku_items.csv"
CHECKED_ON = "2026-11-28"
WORKER = "tmzwx4a-hub"


def read(p):
    with Path(p).open(encoding="utf-8-sig") as f:
        return list(csv.DictReader(f))


def pick(*vals, order):
    """複数の判定をまとめるとき、order の先にあるものを優先する。"""
    for o in order:
        if o in vals:
            return o
    return None


def convert(items, doc):
    """items: {item: value}、doc: 文書の情報。戻り値 (値の dict, 要読み合わせのメモ list, 使った item の dict)"""
    v, notes, src = {}, [], {}
    # 3-2 文書・見直しの手続き
    hr = doc.get("has_rationale")
    v["reason_stated"] = {"per_rule": "あり", "per_chapter": "あり", "overall": "なし", "none": "なし"}.get(hr, "")
    if hr in ("per_chapter", "overall"):
        notes.append(f"reason_stated：理由が{'章ごと' if hr == 'per_chapter' else '全体の目的だけ'}（要読み合わせ）")
    v["revision_procedure"] = {"detailed": "あり", "mentioned": "あり", "none": "なし"}.get(doc.get("has_revision_procedure"), "")
    sv = doc.get("student_voice_in_revision")
    v["student_voice"] = {"student_council": "あり", "opinion_hearing": "あり", "record_only": "なし", "none": "なし"}.get(sv, "")
    if sv == "opinion_hearing":
        notes.append("student_voice：生徒の意見を聞くだけ（生徒会の提案ではない。要読み合わせ）")
    if sv == "record_only":
        notes.append("student_voice：手続きの定めはないが、生徒が関わった改訂の記録がある（要読み合わせ）")
    v["penalty_stated"] = "あり" if items.get("special_guidance") in ("criteria_listed", "mentioned") else "なし"
    src["penalty_stated"] = ["special_guidance"]
    # 3-3 頭髪
    nh = items.get("natural_hair_proof")
    v["jige_shomei"] = {"required": "求める", "not_required": "求めない", "optional": "求めない"}.get(nh, "書いていない")
    if nh == "optional":
        notes.append("jige_shomei：申し出れば配慮（届け出の義務ではない。要読み合わせ）")
    src["jige_shomei"] = ["natural_hair_proof"]
    hc, hp = items.get("hair_color"), items.get("hair_perm")
    if "banned" in (hc, hp):
        v["hair_dye"] = "禁止"
    elif {"permission"} & {hc, hp}:
        v["hair_dye"] = "一部可"
    elif "vague" in (hc, hp):
        v["hair_dye"] = "あいまい"
    elif {hc, hp} <= {"allowed"}:
        v["hair_dye"] = "自由"
    elif "allowed" in (hc, hp):
        v["hair_dye"] = "一部可"
        notes.append("hair_dye：染色とパーマで扱いが違う（要読み合わせ）")
    else:
        v["hair_dye"] = "書いていない"
    src["hair_dye"] = ["hair_color", "hair_perm"]
    v["black_dye"] = ""
    hs, hl = items.get("hairstyle_specific"), items.get("hair_length")
    if hs == "banned_named" or hl == "specified":
        v["hairstyle"] = "あり"
    elif "vague" in (hs, hl):
        v["hairstyle"] = "あいまい"
    else:
        v["hairstyle"] = "書いていない"
    src["hairstyle"] = ["hairstyle_specific", "hair_length"]
    # 3-4 服装・身だしなみ
    uc = items.get("underwear_color")
    v["underwear_color"] = {"color_specified": "あり", "visible_only": "あいまい"}.get(uc, "書いていない")
    if uc == "visible_only":
        notes.append("underwear_color：「透けない・見えないもの」（要読み合わせ）")
    src["underwear_color"] = ["underwear_color"]
    so, sh = items.get("socks"), items.get("shoes")
    if {so, sh} & {"color_specified", "type_specified"}:
        v["socks_shoes"] = "あり"
    elif "vague" in (so, sh):
        v["socks_shoes"] = "あいまい"
    elif {so, sh} <= {"free"}:
        v["socks_shoes"] = "なし"
    elif "free" in (so, sh):
        v["socks_shoes"] = "なし"
        notes.append("socks_shoes：靴下と靴の一方だけ自由と書いてある（要読み合わせ）")
    else:
        v["socks_shoes"] = "書いていない"
    src["socks_shoes"] = ["socks", "shoes"]
    ow, sw = items.get("outerwear"), items.get("sweater")
    if {ow, sw} & {"color_specified", "designated", "banned_indoor"}:
        v["cold_wear"] = "あり"
    elif "vague" in (ow, sw):
        v["cold_wear"] = "あり"
        notes.append("cold_wear：「華美でない」など基準があいまい（値に『あいまい』がないため『あり』。要読み合わせ）")
    elif {ow, sw} <= {"free", "not_mentioned"} and "free" in (ow, sw):
        v["cold_wear"] = "なし"
    else:
        v["cold_wear"] = "書いていない"
    src["cold_wear"] = ["outerwear", "sweater"]
    ch = items.get("uniform_choice")
    v["uniform_choice"] = {"free_choice": "選べる", "by_request": "選べる", "gender_fixed": "選べない",
                           "female_slacks_only": "選べない"}.get(ch, "書いていない")
    if ch == "female_slacks_only":
        notes.append("uniform_choice：女子だけスラックスを選べる（要読み合わせ）")
    if ch == "listed_no_rule":
        notes.append("uniform_choice：スカートとスラックスを並べて書くだけで、誰が選べるかは書いていない（要読み合わせ）")
    if ch == "by_request":
        notes.append("uniform_choice：申し出れば選べる")
    src["uniform_choice"] = ["uniform_choice"]
    mk = items.get("makeup")
    v["makeup"] = {"banned": "禁止", "partial": "一部可", "allowed": "自由"}.get(mk, "書いていない")
    src["makeup"] = ["makeup"]
    pi, ac = items.get("piercing"), items.get("accessory")
    if "banned" in (pi, ac):
        v["accessories"] = "禁止"
    elif "vague" in (pi, ac):
        v["accessories"] = "あいまい"
    elif "allowed" in (pi, ac):
        v["accessories"] = "自由"
    else:
        v["accessories"] = "書いていない"
    src["accessories"] = ["piercing", "accessory"]
    # 3-5 生活
    sp = items.get("smartphone")
    v["smartphone"] = {"banned": "禁止", "off_on_campus": "禁止", "class_only": "一部可", "permission": "一部可",
                       "allowed": "自由"}.get(sp, "書いていない")
    if sp == "off_on_campus":
        notes.append("smartphone：校内では電源を切る・使用禁止（持ち込みは可。要読み合わせ）")
    src["smartphone"] = ["smartphone"]
    pt = items.get("part_time_job")
    v["part_time_job"] = {"banned": "禁止", "permission": "許可制", "notification": "許可制", "allowed": "自由"}.get(pt, "書いていない")
    if pt == "notification":
        notes.append("part_time_job：届出制（許可は要らない。定義書の値に届出制がないため『許可制』。要読み合わせ）")
    src["part_time_job"] = ["part_time_job"]
    ml, mc = items.get("motorbike_license"), items.get("motorbike_commute")
    if {ml, mc} & {"permission", "notification"}:
        v["motorbike"] = "許可制"
    elif "allowed" in (ml, mc):
        v["motorbike"] = "自由"
    elif "banned" in (ml, mc):
        v["motorbike"] = "禁止"
    else:
        v["motorbike"] = "書いていない"
    if "banned" in (ml, mc) and v["motorbike"] == "許可制":
        notes.append("motorbike：免許と通学で扱いが違う（一方は禁止。要読み合わせ）")
    src["motorbike"] = ["motorbike_license", "motorbike_commute"]
    v["club_required"] = ""
    return v, notes, src


def doc_title_of(titles):
    t = " ".join(titles)
    for key, label in (("生徒指導規", "生徒指導規程"), ("心得", "生徒心得"), ("生徒手帳", "生徒手帳"), ("校則", "校則")):
        if key in t:
            return label
    return "その他" if titles else ""


def revised_of(ver):
    if not ver:
        return "書いていない"
    s = re.sub(r"\s", "", ver)
    m = re.search(r"(令和|平成)(\d+|元)年(?:(\d+)月)?(?:(\d+)日)?", s)
    if m:
        y = (2018 if m.group(1) == "令和" else 1988) + (1 if m.group(2) == "元" else int(m.group(2)))
        return f"{y}" + (f"-{int(m.group(3)):02d}" if m.group(3) else "") + (f"-{int(m.group(4)):02d}" if m.group(4) and m.group(3) else "")
    m = re.search(r"(20\d\d)", s)
    return m.group(1) if m else "書いていない"


def main():
    team = read(TEAM)
    attach = {r["saved_as"]: r for r in read(BASE / "processed" / "attachments.csv") if r.get("saved_as")}
    manual = {Path(r["saved_as"]).name: r for r in read(BASE / "processed" / "manual_sources.csv")}
    out, counts = [], Counter()
    for t in team:
        row = dict(t)
        no = t["school_no"]
        p = BASE / "processed" / "coded" / f"{no}.json"
        if not p.exists():
            row.update(worker=WORKER, note="AI 下書きなし：校則の文書に文字がなく（画像 PDF）判定していない。目で読む必要あり")
            out.append(row)
            continue
        d = json.loads(p.read_text(encoding="utf-8"))
        doc, items = d["doc"], {i["item"]: i["value"] for i in d["items"]}
        locs = {i["item"]: (i.get("source_file") or "", i.get("page")) for i in d["items"]}
        urls = {i["item"]: i.get("source_url") or "" for i in d["items"]}
        if doc.get("source_coverage") == "missing":
            row.update(checked_on=CHECKED_ON, worker=WORKER, method="AI下書き＋確認",
                       note="AI 下書きなし：県の一覧からたどった先に校則の本文が見つからなかった（2026-11-28）。読み合わせで扱いを決める")
            out.append(row)
            continue
        vals, notes, src = convert(items, doc)
        row.update(vals)
        used_urls = sorted({urls[i] for it in src.values() for i in it if items.get(i) not in (None, "not_mentioned") and urls.get(i)})
        files = sorted({locs[i][0] for it in src.values() for i in it if items.get(i) not in (None, "not_mentioned") and locs.get(i, ("",))[0]})
        is_pdf = any(f.endswith(".pdf") for f in files)
        row["doc_url"] = ";".join(used_urls)
        row["doc_title"] = doc_title_of(doc.get("doc_titles") or [])
        row["doc_format"] = "テキストPDF" if is_pdf else ("ウェブページ" if files else "")
        row["doc_revised"] = revised_of(doc.get("doc_version"))
        row["checked_on"] = CHECKED_ON
        ev = []
        for col, its in src.items():
            if vals.get(col) in ("", "書いていない"):
                continue
            places = []
            for i in its:
                f, pg = locs.get(i, ("", None))
                if items.get(i) in (None, "not_mentioned") or not f:
                    continue
                name = (attach.get(f) or manual.get(f) or {}).get("link_text") or f
                name = re.sub(r"[;=]", "・", name)[:30]
                places.append(f"{name}" + (f" p.{pg}" if pg else ""))
            if places:
                ev.append(f"{col}=" + "・".join(dict.fromkeys(places)))
        row["evidence"] = ";".join(ev)
        row["worker"], row["method"] = WORKER, "AI下書き＋確認"
        row["reviewer"] = row["reviewed_on"] = row["review_result"] = ""
        extra = ["AI 下書き（項目表 v0.2 から変換、人の確認前）", "black_dye・club_required は未判定"]
        if doc.get("source_coverage") == "partial":
            extra.append("原文が一部しか取れていない（書いていない＝取れていない可能性）")
        if any(f in manual for f in files) or no in ("097", "定04"):
            extra.append("県の一覧のリンク先以外（同じ学校のサイト・旧サイト）の文書を使った")
        row["note"] = "／".join(extra + notes)
        for col, val in vals.items():
            counts[(col, val)] += 1
        out.append(row)

    dest = BASE / "processed" / "public" / "kousoku_items_ai_draft.csv"
    with dest.open("w", newline="", encoding="utf-8-sig") as f:
        w = csv.DictWriter(f, fieldnames=list(team[0].keys()))
        w.writeheader()
        w.writerows(out)
    with (BASE / "processed" / "public" / "kousoku_items_mapping_counts.csv").open("w", newline="", encoding="utf-8-sig") as f:
        w = csv.writer(f)
        w.writerow(["column", "value", "rows"])
        for (c, v), n in sorted(counts.items()):
            w.writerow([c, v, n])
    filled = sum(1 for r in out if r.get("hair_dye"))
    print(f"{len(out)} 行（値あり {filled}）-> {dest}")
    print("要読み合わせのメモがある行:", sum(1 for r in out if "要読み合わせ" in r.get("note", "")))


if __name__ == "__main__":
    main()
