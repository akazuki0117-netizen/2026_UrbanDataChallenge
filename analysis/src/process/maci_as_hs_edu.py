"""Create initial prefectural education CSVs for Maci-as's 879 schools.

From repository root:
  python -I -X utf8 analysis/src/process/maci_as_hs_edu.py
  python -I -X utf8 analysis/src/process/maci_as_hs_edu.py --check
  python -I -X utf8 analysis/src/process/maci_as_hs_edu.py --dry-run
  python -I -X utf8 analysis/src/process/maci_as_hs_edu.py --schema-check

Inputs: national-school-master/school_master.csv, worksheet_Maci-as.csv,
national-hs-edu/chiba-hs-edu/項目一覧.csv, existing N03-derived municipality names/codes.
Outputs: analysis/dataset/national-hs-edu/<prefecture>-hs-edu/ (11 folders).
Standard library only. No requests to external sites or source data edits.
The initial generator refuses to overwrite any output, protecting later entries.
--check compares the initial generated tables with files on disk.
--schema-check validates existing enriched CSVs against the Chiba schema, without writing.
"""
import argparse
import csv
import io
import re
from collections import Counter
from pathlib import Path

ROOT = Path(__file__).resolve().parents[3]
DS = ROOT / "analysis/dataset"
WORK = DS / "processed/kousoku_national/worksheet_Maci-as.csv"
MASTER = DS / "national-school-master/school_master.csv"
TEMPLATE = DS / "national-hs-edu" / "chiba-hs-edu" / "項目一覧.csv"
CITIES = ROOT / "app/src/data/cities.ts"
PREFS = {
    "02": ("aomori", "青森県", 46), "03": ("iwate", "岩手県", 62),
    "04": ("miyagi", "宮城県", 73), "05": ("akita", "秋田県", 43),
    "06": ("yamagata", "山形県", 43), "07": ("fukushima", "福島県", 77),
    "08": ("ibaraki", "茨城県", 93), "09": ("tochigi", "栃木県", 60),
    "10": ("gunma", "群馬県", 58), "11": ("saitama", "埼玉県", 137),
    "13": ("tokyo", "東京都", 187),
}
RULE_COLS = (
    "course", "coverage_status", "doc_revised", "reason_stated",
    "revision_procedure", "student_voice", "guardian_voice", "penalty_stated",
    "jige_shomei", "hair_dye", "black_dye", "hairstyle", "underwear_color",
    "socks_shoes", "cold_wear", "uniform_choice", "makeup", "accessories",
    "smartphone", "part_time_job", "motorbike", "club_required", "off_campus",
    "political_activity", "gender_split",
)
MEXT = "文部科学省『学校コード一覧』（令和7年5月1日時点・確定版）、全国高校台帳経由"
P29 = "国土交通省『国土数値情報（学校データ）』（2023年度）、全国高校台帳経由"
N03 = "国土交通省『国土数値情報（行政区域データ）』（2021年時点）、既存の市区町村名・コード対応表経由"
REG = "worksheet_Maci-as.csv（既存調査の値。AIの下書きを含み、人の全数確認前）"
NONE = "未収集"
ITEM_FIELDS = ["項目コード", "項目名", "単位・値", "時点", "出典"]


def read(path):
    with path.open(encoding="utf-8-sig", newline="") as f:
        return list(csv.DictReader(f))


def csv_bytes(rows):
    out = io.StringIO(newline="")
    csv.writer(out, lineterminator="\n").writerows(rows)
    return out.getvalue().encode("utf-8-sig")


def require(condition, message):
    if not condition:
        raise ValueError(message)


def city_dictionary():
    # Existing N03-derived names only, not simplified shapes or coordinates.
    text = CITIES.read_text(encoding="utf-8").split("const GEO_CITIES: GeoCity[] = [", 1)[1].split("\n];", 1)[0]
    pairs = re.findall(r'^\["(\d{5})","([^"]+)"', text, re.M)
    result = dict(pairs)
    require(len(pairs) == len(result) and len(result) > 1700, "行政区域コード表が不正")
    return result


def municipality(master, cities):
    """Match the official address against exact, same-prefecture N03 names.
    Return (municipality name, code, QA category). Designated-city wards
    are explicitly stated in the address; retain P29 ward codes only
    where the city prefix agrees.
    """
    pref = master["prefecture_name"]
    addr = master["address"]
    code = master["municipality_code"]
    require(addr.startswith(pref), f"都道府県不一致: {master['school_code']}")
    a = addr[len(pref):]
    candidates = []
    for c, name in cities.items():
        if not c.startswith(master["prefecture_code"]):
            continue
        if (a.startswith(name)
                or (name.endswith(("町", "村")) and re.match(r"^[^郡]+郡" + re.escape(name), a))
                or (c in ("13381", "13401") and a.startswith(name[:-1] + "島" + name))):
            candidates.append((c, name))
    if not candidates:
        return "", "", "市区町村名未取得"
    length = max(len(n) for _, n in candidates)
    best = [(c, n) for c, n in candidates if len(n) == length]
    if len(best) != 1:
        return "", "", "市区町村名候補が複数"
    c, name = best[0]
    if code == c:
        return name, code, ""
    if code and c.endswith("00") and code[:3] == c[:3] and c != code:
        ward = re.match(re.escape(name) + r"([^区]+区)", a)
        if ward:
            return name + ward.group(1), code, ""
    if not code:
        # N03 name and official address match exactly; no estimated coordinate.
        return name, c, "住所からコード"
    return name, "", "住所とP29コード不一致"


def metadata():
    rows = read(TEMPLATE)
    expected = ([f"A{i:02d}" for i in range(1, 15)]
                + [f"B{i:02d}" for i in range(1, 9)]
                + [f"C{i:02d}" for i in range(1, 7)]
                + [f"D{i:02d}" for i in range(1, 9)]
                + [f"E{i:02d}" for i in range(1, 26)])
    require([r["項目コード"] for r in rows] == expected, "千葉県版の項目コードが変わったため要確認")
    info = {
        "A01": ("2025-05-01", MEXT),
        "A02": ("2025-05-01", MEXT),
        "A03": ("2023年度／2021年時点", P29 + "。P29未結合校のみ" + N03 + "（住所の市区町村名が完全一致したもの）。不一致は空欄"),
        "A04": ("2025-05-01／2021年時点", MEXT + "の所在地と" + N03 + "を照合。政令市の区は所在地から取得"),
        "A05": ("2025-05-01", MEXT),
        "A06": ("2025-05-01", MEXT),
        "A09": ("2025-05-01", MEXT),
        "A10": ("2025-05-01", MEXT),
        "A11": ("2023年度", P29),
        "A12": ("2023年度", P29),
        "A13": ("2023年度", P29 + "（学校の位置の点）"),
    }
    for r in rows:
        c = r["項目コード"]
        if c == "A13":
            r["単位・値"] = "番地／町字／学校の点"
        if c.startswith("E"):
            r["時点"], r["出典"] = "学校ごとのchecked_on／doc_revised（元の作業表）", REG
        elif c in info:
            r["時点"], r["出典"] = info[c]
        else:
            r["時点"], r["出典"] = "", NONE
            if c in ("D02", "D03", "D04", "D05", "D06"):
                r["時点"] = "D01 の卒業年月"
            elif c == "D08":
                r["時点"] = "D07 の調査年度"
    return rows


def make_tables():
    meta = metadata()
    cols = [r["項目コード"] for r in meta]
    master_rows = read(MASTER)
    master = {r["school_code"]: r for r in master_rows}
    require(len(master_rows) == len(master), "全国台帳の重複")
    work = read(WORK)
    require(len(work) == 879 and len({r["school_code"] for r in work}) == len(work), "879校・1校1行でない")
    require(Counter(r["prefecture_code"] for r in work) == Counter({k: v[2] for k, v in PREFS.items()}), "対象校数が変わったため確認")
    cities = city_dictionary()
    by_pref = {k: [] for k in PREFS}
    qa = {k: [] for k in PREFS}
    for w in work:
        k = w["school_code"]
        require(k in master, f"台帳にない学校コード: {k}")
        m = master[k]
        for c in ("school_name", "prefecture_code", "prefecture_name"):
            require(w[c] == m[c], f"台帳と不一致: {k} {c}")
        require(m["school_type"] == "高等学校" and m["establishment_type"] == "公立", f"学校種・設置者の不一致: {k}")
        require(re.fullmatch(r"\d{7}", m["postal_code"]) is not None, f"郵便番号が不正: {k}")
        require(bool(m["latitude"]) == bool(m["longitude"]), f"座標の一方が空欄: {k}")
        if m["latitude"]:
            require(20 <= float(m["latitude"]) <= 46 and 122 <= float(m["longitude"]) <= 154, f"座標が範囲外: {k}")
        name, code, flag = municipality(m, cities)
        r = dict.fromkeys(cols, "")
        r.update(A01=m["prefecture_code"], A02=m["prefecture_name"], A03=code,
                 A04=name, A05=k, A06=m["school_name"], A07=w["short_name"],
                 A09=m["postal_code"][:3] + "-" + m["postal_code"][3:],
                 A10=m["address"], A11=m["latitude"], A12=m["longitude"],
                 A13="学校の点" if m["latitude"] else "")
        for i, c in enumerate(RULE_COLS, 1):
            r[f"E{i:02d}"] = w[c]
        for c in meta:
            key = c["項目コード"]
            allowed = c["単位・値"]
            if key.startswith("E") and allowed and r[key]:
                require(r[key] in re.split(r"[/／]", allowed), f"既存の校則値が項目定義と不一致: {k} {key}")
        if not r["E02"] or r["E02"] == "見つからない":
            require(not any(r[f"E{i:02d}"] for i in range(3, 26)), f"未読の校則値: {k}")
        if flag or not r["A11"]:
            qa[m["prefecture_code"]].append((k, m["school_name"], flag, m["municipality_code"], code, name))
        by_pref[m["prefecture_code"]].append(r)
    return meta, by_pref, qa


def readme(pref, slug, rows, qa):
    count = len(rows)
    missing = {k: sum(not r[k] for r in rows) for k in rows[0]}
    coverage = Counter(r["E02"] or "未判定" for r in rows)
    lines = [
        f"# {pref}立高校 教育データセット（2026、初期版）",
        "",
        f"対象：全国校則作業表 worksheet_Maci-as.csv の{pref}{count}校。学校コードで全国高校台帳と完全一致結合。",
        "元の作業表の学校順を県ごとに保ち、1行1校。統計の基準日は出典資料に従う。",
        "",
        "## ファイル",
        "",
        f"- `{slug.upper()}-HS-EDU-2026.csv`：1行目は項目コード、2行目は項目名、3行目以降はデータ。UTF-8 BOM付き、61項目（千葉県版と同じ項目コード・項目名・列順）。",
        "- `項目一覧.csv`：項目コード、項目名、単位、時点、出典。",
        "",
        "## 入力状況",
        "",
        "| 項目 | 入力校数 | 空欄校数 |",
        "|---|---:|---:|",
        *[f"| {k} | {count - n} | {n} |" for k, n in missing.items()],
        "",
        f"校則の読了状況：全部 {coverage['全部']}校、一部 {coverage['一部']}校、見つからない {coverage['見つからない']}校、未判定 {coverage['未判定']}校。",
        "",
        "## 空欄・値の扱い（千葉県版に準拠）",
        "",
        "- 空欄は未収集・未確認・判定不能。確認済みの数値0、指定なし、校則の制限なしとは区別する。",
        "- 校則は全文確認で記載なしの場合だけ「書いていない」。一部しか読めない・文書がない・分類が難しい場合は空欄。判定保留理由は元の作業表のnoteを参照。",
        "- E01は校則の課程で、A08の学校の課程とは別。E01の空欄は課程未指定、E02の空欄は未判定。E03の「書いていない」は確認した文書に制定・改訂日の明記がないことを表す。",
        "- A13「学校の点」は国土交通省のデータの取得方法を示すため、千葉県版の番地・町字とは区別して保持する。",
        "",
        "## 作成方法・出典",
        "",
        "- 学校コード・学校名・所在地・郵便番号など：全国高校台帳の文部科学省『学校コード一覧』（2025-05-01時点・確定版）。<https://www.mext.go.jp/b_menu/toukei/mext_01087.html>。文部科学省ウェブサイト利用規約に従い加工して作成。",
        "- 緯度経度：国土交通省「国土数値情報（学校データ、2023年度）」を加工して作成。<https://nlftp.mlit.go.jp/ksj/gml/datalist/KsjTmplt-P29-2023.html>（CC BY 4.0）。位置の精度は学校の点。P29未結合校の座標は空欄。",
        "- 市区町村名：台帳の公表所在地に、既存の国土交通省「国土数値情報（行政区域データ、2021年時点）」由来の市区町村コード・名称を照合。<https://nlftp.mlit.go.jp/ksj/>。地図データは転記せず、名称・コードのみ使用。P29未結合校は住所と名称の完全一致で確認できたコードのみ入力。P29コードとの矛盾は空欄にする。",
        "- E01〜E25：元の校則作業表から対応する値のみ転記。学校コード・出典URL・根拠の場所・確認日は元の作業表を参照。未判定・読めない項目は空欄を維持。AIの下書きを含み、人による全数確認は未実施。校則本文・画像・PDFは収録しない。",
        "- A08（学校の課程）は、校則の課程と異なるため推定しない。A07（略称）、A14（学区）、B〜D（生徒・教職員、入試、進路、部活動）は対象校の公表データが未収集のため空欄。空欄は0・非指定・自由を意味しない。",
        "- 本データセットのライセンスは未定。利用条件が確認できる資料の公表値のみ追加する。年度、課程、集計対象をそろえる。",
        "",
        "## 要確認",
        "",
    ]
    if not qa:
        lines.append("所在地と市区町村コード・座標の初期結合で特記すべき例外なし。")
    else:
        for k, n, flag, old, code, municipality_name in qa:
            if flag == "住所からコード":
                lines.append(f"- {n}（{k}）：P29未結合。所在地と行政区域名の一致により A03={code}（{municipality_name}）を入力。A11〜A13は空欄。")
            elif flag == "住所とP29コード不一致":
                lines.append(f"- {n}（{k}）：所在地の自治体名（{municipality_name}）とP29の自治体コード（{old}）が不一致。A03は空欄。座標はP29の学校コード一致の点で、要再確認。")
            else:
                lines.append(f"- {n}（{k}）：{flag or 'P29未結合'}。未確認の項目は空欄。")
    lines += ["", "初期版作成：`python -I -X utf8 analysis/src/process/maci_as_hs_edu.py`。既存の出力先は上書きしない。", ""]
    return "\n".join(lines).encode("utf-8")


def build():
    meta, by_pref, qa = make_tables()
    cols = [r["項目コード"] for r in meta]
    item_values = [[r[k] for k in ITEM_FIELDS] for r in meta]
    outputs = {}
    for pref, (slug, label, _) in PREFS.items():
        folder = DS / "national-hs-edu" / f"{slug}-hs-edu"
        rows = by_pref[pref]
        path = folder / f"{slug.upper()}-HS-EDU-2026.csv"
        values = [cols, [r["項目名"] for r in meta], *[[r[k] for k in cols] for r in rows]]
        outputs[path] = csv_bytes(values)
        local_meta = [list(x) for x in item_values]
        if not any(q[2] == "住所からコード" for q in qa[pref]):
            for it in local_meta:
                if it[0] == "A03":
                    it[3], it[4] = "2023年度", P29 + "。所在地と不一致の場合は空欄"
        outputs[folder / "項目一覧.csv"] = csv_bytes([ITEM_FIELDS, *local_meta])
        outputs[folder / "README.md"] = readme(label, slug, rows, qa[pref])
        print(label, len(rows), "A03:", sum(bool(r["A03"]) for r in rows), "A04:", sum(bool(r["A04"]) for r in rows), "座標:", sum(bool(r["A11"]) for r in rows),
              "校則判定:", sum(bool(r["E02"]) for r in rows))
    return outputs


def check_schema():
    """Read-only validation of the existing 11 prefectural CSVs."""
    template = read(TEMPLATE)
    expected_codes = [r["項目コード"] for r in template]
    expected_names = [r["項目名"] for r in template]
    require(len(expected_codes) == 61, "千葉県版の列数が変更されたため確認")
    work = read(WORK)
    by_code = {r["school_code"]: r for r in work}
    require(len(work) == len(by_code) == 879, "元作業表に重複・件数不一致")
    total, held_schools, held_cells, zero_cells = 0, 0, 0, 0
    rule_codes = [k for k in expected_codes if k.startswith("E") and k >= "E04"]
    for pref, (slug, label, count) in PREFS.items():
        folder = DS / "national-hs-edu" / f"{slug}-hs-edu"
        path = folder / f"{slug.upper()}-HS-EDU-2026.csv"
        with path.open(encoding="utf-8-sig", newline="") as f:
            rows = list(csv.reader(f))
        require(path.read_bytes().startswith(b"\xef\xbb\xbf"), f"{label}: UTF-8 BOM なし")
        require(rows[:2] == [expected_codes, expected_names], f"{label}: 項目・順序が千葉県版と不一致")
        require(len(rows) - 2 == count and all(len(r) == 61 for r in rows), f"{label}: 行・列数の不一致")
        local_meta = read(folder / "項目一覧.csv")
        require(len(local_meta) == 61, f"{label}: 項目一覧の行数不一致")
        for actual, ref in zip(local_meta, template):
            require(actual["項目コード"] == ref["項目コード"] and actual["項目名"] == ref["項目名"], f"{label}: 項目一覧のコード・名称不一致")
            unit = "番地／町字／学校の点" if ref["項目コード"] == "A13" else ref["単位・値"]
            require(actual["単位・値"] == unit, f"{label}: 単位・値の定義不一致 {ref['項目コード']}")
        data = [dict(zip(expected_codes, row)) for row in rows[2:]]
        require([r["A05"] for r in data] == [r["school_code"] for r in work if r["prefecture_code"] == pref], f"{label}: 学校コード・順序の不一致")
        for r in data:
            k = r["A05"]
            require(all(v == v.strip() for v in r.values()), f"{k}: 空白文字のみ・前後空白")
            require(not any(v.lower() in {"nan", "null", "none", "n/a", "na", "不明", "未確認", "未収集", "未判定", "-", "－"} for v in r.values()), f"{k}: 欠損値の表記不一致")
            require(bool(r["A11"]) == bool(r["A12"]) == bool(r["A13"]), f"{k}: 位置情報の欠損不一致")
            require(r["A13"] in ("", "番地", "町字", "学校の点"), f"{k}: 位置の精度が未定義")
            for c in ("C05", "C06"):
                require(r[c] in ("", "0", "1"), f"{k}: 指定値が不正")
            for c in template:
                code, allowed = c["項目コード"], c["単位・値"]
                if code.startswith("E") and allowed and r[code]:
                    require(r[code] in re.split(r"[/／]", allowed), f"{k}: 校則値が未定義 {code}")
            if r["E02"] in ("", "見つからない"):
                require(not any(r[c] for c in rule_codes), f"{k}: 未読の校則値")
            if r["E02"] == "一部":
                require(not any(r[c] == "書いていない" for c in rule_codes), f"{k}: 一部読了で記載なし判定")
            if r["E02"] == "全部":
                missing = [c for c in rule_codes if not r[c]]
                if missing:
                    require("【要確認：空欄あり】" in by_code[k]["note"], f"{k}: 全部読了の空欄の理由なし")
                    held_schools += 1
                    held_cells += len(missing)
            zero_cells += sum(r[c] in ("0", "0.0") for c in expected_codes if c.startswith("B"))
        total += len(data)
        print(f"{label}: {len(data)}校、61列、項目・欠損ルール OK")
    require(total == 879, "対象校数の不一致")
    print(f"SCHEMA CHECK OK: {total}校、判定保留 {held_schools}校/{held_cells}セル、B項目の0値 {zero_cells}セル")


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--check", action="store_true", help="既存ファイルを初期出力とバイト比較する（書き込まない）")
    parser.add_argument("--dry-run", action="store_true", help="入力と結合結果だけを検証する（書き込まない）")
    parser.add_argument("--schema-check", action="store_true", help="現在の追記済みCSVを千葉県版の項目・空欄ルールと照合する（書き込まない）")
    args = parser.parse_args()
    if args.schema_check:
        check_schema()
        return
    outputs = build()
    if args.dry_run:
        print(f"DRY RUN: {len(outputs)} files, no writes")
        return
    if args.check:
        for p, content in outputs.items():
            require(p.is_file() and p.read_bytes() == content, f"初期出力との不一致: {p}")
        print(f"CHECK OK: {len(outputs)} files")
        return
    require(not any(p.exists() for p in outputs), "出力先に既存ファイルあり。手作業の値を失わないため中止。")
    for p, content in outputs.items():
        p.parent.mkdir(parents=True, exist_ok=True)
        with p.open("xb") as f:
            f.write(content)
    print(f"Created {len(outputs)} files")


if __name__ == "__main__":
    main()
