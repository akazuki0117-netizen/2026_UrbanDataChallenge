"""校則データの作業表が、定義書の決まりどおりかを機械で確かめる。

実行（リポジトリの直下で）：python -I -X utf8 analysis/src/process/chiba_kousoku_validate.py [CSV]
  CSV を省くと analysis/dataset/processed/chiba/kousoku_items.csv
要るもの：Python 3 だけ（標準ライブラリ）

列と値は analysis/成果物/data/kousoku_items_schema.csv（定義書の機械で読める版）から読む。
定義書（人が読む版）の値の欄と schema が食い違っていないか、学校の列が学校の一覧（kousoku_schools.csv）と同じかも見る。
ERROR：決まりに反している（直す）。WARN：決まりには反していないが、確定の前に見る。
全行を作業して確かめ、ERROR が 0 なら READY。ERROR があれば終了コード 1。
"""
import os
import re
import sys
from collections import Counter

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__)))))
sys.path.insert(0, os.path.join(ROOT, "analysis", "src", "common"))
import kousoku_common as kc  # noqa: E402

DEFAULT = kc.WORK
COLS, ITEMS, VALUES, NEED_EVIDENCE = kc.COLS, kc.ITEMS, kc.VALUES, kc.NEED_EVIDENCE
MULTI = {"off_campus_kinds"}  # ; で区切って複数の値
DOC_FIELDS = ["doc_url", "doc_title", "doc_format", "doc_revised", "checked_on", "link_direct", "revised_after_notice"]
DAY = re.compile(r"^\d{4}-\d{2}-\d{2}$")
AI = "AI下書き＋確認"

errors, warns = [], []


def key(r):
    return f"{r['school_no']}/{r['course']}"


def check_row(r):
    k = key(r)
    E, W = (lambda m: errors.append(f"{k} {m}")), (lambda m: warns.append(f"{k} {m}"))

    # 値が決まりどおりか
    for col, allowed in VALUES.items():
        v = r[col]
        if not v:
            continue
        parts = [p.strip() for p in v.split(";")] if col in MULTI else [v]
        bad = [p for p in parts if p not in allowed]
        if bad:
            E(f"{col} に決まりにない値：{bad}（使える値：{' / '.join(allowed)}）")
    for col in ["checked_on", "reviewed_on"]:
        if r[col] and not DAY.match(r[col]):
            E(f"{col} が YYYY-MM-DD でない：{r[col]!r}")
    if r["doc_revised"] and not kc.DOC_REVISED.match(r["doc_revised"]):
        E(f"doc_revised の形が違う（YYYY-MM-DD・YYYY-MM・YYYY・YYYY年度・書いていない）：{r['doc_revised']!r}")
    urls = [x.strip() for x in r["doc_url"].split(";") if x.strip()]
    for u in urls:
        if not u.startswith(("http://", "https://")):
            E(f"doc_url が URL でない：{u!r}")

    filled = [c for c in ITEMS if r[c]]
    reviewed = bool(r["review_result"])
    cov = r["coverage_status"]

    # 文書をどこまで読めたか と 値 の食い違い
    if not cov:
        if filled or r["doc_url"] or reviewed:
            E("値・doc_url・確かめた記録があるのに coverage_status が空")
        return  # まだ作業していない行
    if cov in ("一部", "見つからない") and not r["coverage_note"]:
        E(f"coverage_status={cov} なのに coverage_note が空")
    if cov == "見つからない":
        if filled:
            E(f"文書が見つからないのに値がある（空欄にする）：{filled}")
        if r["off_campus_kinds"]:
            E("文書が見つからないのに off_campus_kinds がある")
    else:
        blank_doc = [c for c in DOC_FIELDS if not r[c]]
        if blank_doc:
            (E if reviewed else W)(f"文書の情報が空：{blank_doc}")
    if cov == "一部":
        bad = [c for c in ITEMS if r[c] == "書いていない"]
        if bad:
            E(f"一部しか読めないのに『書いていない』がある（見つからなければ空欄）：{bad}")
    if cov == "全部":
        empty = [c for c in ITEMS if not r[c]]
        if empty:
            (E if reviewed else W)(f"全部読めたのに空の項目（確かめ済みなら ERROR）：{empty}")

    # 通知の後に改訂したか と 改訂日（スクリプトが入れる列。人が書き換えていないか）
    rev, ran = r["doc_revised"], r["revised_after_notice"]
    if kc.DOC_REVISED.match(rev or "-") and ran != kc.after_notice(rev):
        E(f"revised_after_notice={ran or '空'} だが doc_revised={rev} からは {kc.after_notice(rev)}"
          "（作業ファイルをまとめると直る）")

    # 学校外の行動の内訳
    if r["off_campus"] == "あり" and not r["off_campus_kinds"]:
        E("off_campus=あり なのに off_campus_kinds が空")
    if r["off_campus"] != "あり" and r["off_campus_kinds"]:
        E(f"off_campus={r['off_campus'] or '空欄'} なのに off_campus_kinds がある")

    # 根拠の場所：書いていない以外の値には evidence に「列名=」が要る
    ev = {}
    for e in r["evidence"].split(";"):
        if "=" not in e:
            if e.strip():
                E(f"evidence の書き方が「列名=場所」でない：{e.strip()!r}")
            continue
        c, place = (x.strip() for x in e.split("=", 1))
        ev[c] = place
        for p in place.split("・"):
            m = re.match(r"^(\d+):", p)
            if m and not 1 <= int(m.group(1)) <= len(urls):
                E(f"evidence の {c}={p}：doc_url の {m.group(1)} 番目の文書が無い")
            if len(p) > 20:
                W(f"evidence の {c} の場所が長い（{len(p)}字）。本文を書いていないか確かめる")
    need = [c for c in NEED_EVIDENCE if r[c] and r[c] != "書いていない"
            and not (c == "gender_split" and r[c] == "なし" and cov == "全部")]
    missing = sorted(c for c in need if c not in ev)
    if missing:
        (E if reviewed else W)(f"evidence に根拠の場所が無い列：{missing}")
    unknown = set(ev) - NEED_EVIDENCE
    if unknown:
        E(f"evidence に知らない列名：{sorted(unknown)}")

    # 作業の記録
    if filled and not r["method"]:
        E("値があるのに method が空")
    if filled and not r["worker"]:
        if r["method"] == AI:
            W("AI 下書きのまま（まだ人が見比べていない。見比べたら worker に名前）")
        else:
            E("値があるのに worker が空")
    if reviewed and not r["worker"]:
        E("確かめた記録があるのに worker が空")
    if reviewed or r["reviewer"] or r["reviewed_on"]:
        if not (reviewed and r["reviewer"] and r["reviewed_on"]):
            E("reviewer・reviewed_on・review_result はそろえて書く")
    if r["reviewer"] and r["reviewer"] == r["worker"]:
        E("reviewer が worker と同じ人")
    if r["review_result"] == "直した":
        m = re.match(r"^直した：([A-Za-z_,\s]+)", r["note"])
        if not m:
            E("review_result=直した なのに note の先頭に「直した：列名」が無い")
        else:
            bad = {c.strip() for c in m.group(1).split(",") if c.strip()} - set(COLS)
            if bad:
                E(f"note の直した列名が違う：{sorted(bad)}")
    if not reviewed:
        W("まだ確かめていない（review_result が空）")

    # 本文を書き写していないかの目安（かぎかっこで20字以上を囲んでいる＝引用の疑い）
    for c in ["note", "coverage_note"]:
        for q in re.findall(r"[「『“\"]([^」』”\"]{20,})[」』”\"]", r[c]):
            W(f"{c} に長いかぎかっこ（{len(q)}字）。本文を書き写していないか確かめる")


def check_definition():
    """定義書（人が読む版）の値の欄と schema が同じか。"""
    with open(kc.DEFINITION, encoding="utf-8") as f:
        lines = f.read().splitlines()
    for col, allowed in VALUES.items():
        row = next((ln for ln in lines if ln.startswith(f"| `{col}` |")), None)
        if row is None:
            continue  # 学校の列など、定義書で1行にまとめているもの
        cell = row.rstrip(" |").rsplit(" | ", 1)[-1]
        found = [x for x in re.findall(r"`([^`]+)`", cell)
                 if x not in COLS and not re.search(r"[0-9=：,;]", x)]
        missing = [v for v in allowed if v not in found]
        extra = [v for v in dict.fromkeys(found) if v not in allowed]
        if missing or extra:
            errors.append(f"定義書と schema の {col} の値が違う：定義書に無い {missing}、schema に無い {extra}")


def check_schools(rows):
    """学校の列が、学校の一覧（kousoku_schools.csv）と同じか。Excel で 001 が 1 になる、などを見つける。"""
    ref = {kc.key(r): r for r in kc.read_csv(kc.SCHOOLS)[1]}
    keys = {kc.key(r) for r in rows}
    for k in sorted(set(ref) - keys):
        errors.append(f"学校の一覧にある行が無い：{k}（学校番号の先頭の 0 が消えていないか）")
    for k in sorted(keys - set(ref)):
        errors.append(f"学校の一覧に無い行：{k}（学校番号の先頭の 0 が消えていないか）")
    for r in rows:
        s = ref.get(kc.key(r))
        if s:
            bad = [c for c in kc.SCHOOL_COLS if r[c] != s[c]]
            if bad:
                errors.append(f"{'/'.join(kc.key(r))} 学校の列が書き換わっている：{bad}")


def main():
    args = [a for a in sys.argv[1:] if not a.startswith("--")]
    path = args[0] if args else DEFAULT
    header, rows = kc.read_csv(path)
    check_definition()

    if header != COLS:
        errors.append(f"列が定義と違う：足りない {sorted(set(COLS) - set(header))}、余計 {sorted(set(header) - set(COLS))}"
                      + ("、並びが違う" if set(header) == set(COLS) else ""))
        return report(path, rows)
    if len(rows) != 136:
        errors.append(f"行数が 136 でない：{len(rows)}")
    dup = [k for k, n in Counter(key(r) for r in rows).items() if n > 1]
    if dup:
        errors.append(f"school_no + course が重複：{dup}")
    cnt = Counter(r["course"] for r in rows)
    if cnt != Counter({"全日制": 119, "定時制": 16, "通信制": 1}):
        errors.append(f"課程ごとの行数が違う：{dict(cnt)}")
    codes = {}
    for r in rows:
        if not re.fullmatch(r"D1122\d{8}", r["school_code"]):
            errors.append(f"{key(r)} school_code が千葉の公立高校の13桁でない：{r['school_code']!r}")
        codes.setdefault(r["school_name"], set()).add(r["school_code"])
    if len({r["school_code"] for r in rows}) != 121 or len(codes) != 121:
        errors.append(f"学校が 121 でない：コード {len({r['school_code'] for r in rows})} 種類、学校名 {len(codes)} 種類")
    for name, c in codes.items():
        if len(c) > 1:
            errors.append(f"同じ学校名に学校コードが複数：{name} {sorted(c)}")
    check_schools(rows)
    for r in rows:
        check_row(r)
    report(path, rows)


def report(path, rows):
    print(f"確かめた表：{path}（{len(rows)}行）")
    done = sum(1 for r in rows if r.get("coverage_status"))
    reviewed = sum(1 for r in rows if r.get("review_result"))
    cov = Counter(r.get("coverage_status", "") or "（未作業）" for r in rows)
    print(f"作業した行 {done} / {len(rows)}、確かめた行 {reviewed}、文書を読めた範囲 {dict(cov)}")
    for m in errors:
        print("[ERROR]", m)
    show_all = "--all" in sys.argv
    shown = warns if show_all else warns[:30]
    for m in shown:
        print("[WARN] ", m)
    if len(warns) > len(shown):
        print(f"[WARN]  ほか {len(warns) - len(shown)} 件（全部見るなら --all）")
    if warns:
        kinds = Counter(re.split(r"[（：]", m.split(" ", 1)[1])[0] for m in warns if " " in m)
        print("WARN の内訳：" + "、".join(f"{k} {n}" for k, n in kinds.most_common()))
    ready = not errors and rows and done == len(rows) and all(r.get("review_result") for r in rows)
    print(f"ERROR {len(errors)} 件、WARN {len(warns)} 件 → {'READY' if ready else 'NOT READY'}")
    sys.exit(1 if errors else 0)


if __name__ == "__main__":
    main()
