"""mock6 の全国のデータ（national.js）と、全国の市区町村の地図（cities.js）を作る。

  python -I -X utf8 idea/kosoku/mock6/build_national.py

入力：analysis/dataset/national-school-master/school_master.csv（全国の高校台帳 4,903校）
      analysis/dataset/national-hs-edu/hokkaido-hs-edu/HOKKAIDO-HS-EDU-2026.csv（北海道立高校の学校のデータ）
      analysis/dataset/raw/japan-topography/N03-21_210101_designated_city.json（市区町村の形。無ければ取ってくる）
出力：idea/kosoku/mock6/national.js・cities.js（手で直さない。元のデータを直して作り直す）
      振興局の形を作るのに shapely を使う

- 台帳は、分析の画面の「全国の台帳」（設置者、本校・分校）と、都道府県の地図の点に使う
- 北海道は、全日制のある道立高校だけを「学校のデータ」に入れる（千葉の 119校も全日制だけ）。校則はまだ無い
- 座標は geo.js と同じ。沖縄県は geo.js と同じだけ本島をずらし、本島から離れた島の学校は位置を空にする
- 市区町村は、政令市の区を1つの市にまとめる（千葉市と同じ）。学校の市区町村コードも、区を市にそろえる
- 市区町村の形は、座標を整数に丸め、小さな島を省く。沖縄県は本島から離れた島を省く
"""
import csv
import json
import math
import os
import re
import urllib.request

HERE = os.path.dirname(os.path.abspath(__file__))
DATASET = os.path.join(HERE, "..", "..", "..", "analysis", "dataset")
OUT = os.path.join(HERE, "national.js")
OUT_CITIES = os.path.join(HERE, "cities.js")
TOPO = os.path.join(DATASET, "raw", "japan-topography", "N03-21_210101_designated_city.json")
TOPO_URL = ("https://raw.githubusercontent.com/smartnews-smri/japan-topography/main/"
            "data/municipality/geojson/s0010/N03-21_210101_designated_city.json")
# これより小さい島は省く（地図の単位の面積。1単位はおよそ 0.09km × 0.11km）
MIN_AREA = 300
# 線を間引く幅（地図の単位）。市区町村の丸や名前の大きさに比べて、十分に小さい
SIMPLIFY = 2.5

# build_schools.py の EDU と同じ項目コード
EDU = [
    "A04", "A05", "A08", "A10", "A14",
    "B01", "B02", "B03", "B04", "B05", "B06", "B07", "B08",
    "C01", "C02", "C03", "C04", "C05", "C06",
    "D01", "D02", "D03", "D04", "D05", "D06", "D07", "D08",
]

# geo.js は沖縄本島だけを、この分だけずらして描いている（本島の範囲を geo.js の沖縄県の範囲に合わせた値）
OKINAWA_SHIFT = (3745, -12230)
OKINAWA_MAIN_LON = 127.6


def xy(pref, lat, lon):
    if not lat or not lon:
        return None, None
    lat, lon = float(lat), float(lon)
    x = (lon - 122) * math.cos(math.radians(36)) * 1000
    y = (46 - lat) * 1000
    if pref == 47:
        if lon < OKINAWA_MAIN_LON:
            return None, None
        x, y = x + OKINAWA_SHIFT[0], y + OKINAWA_SHIFT[1]
    return round(x, 1), round(y, 1)


CITY_CODES = set()  # 地図にある市区町村コード（read_topo で埋める）


def city_code(code):
    """政令市の区のコード（例：14118 横浜市青葉区）を、市のコード（14100）にそろえる"""
    if not code or code in CITY_CODES:
        return code
    n = int(code)
    cities = [c for c in CITY_CODES if c[:2] == code[:2] and c.endswith("0") and 0 < n - int(c) < 50]
    return max(cities) if cities else code


def read_topo():
    if not os.path.exists(TOPO):
        os.makedirs(os.path.dirname(TOPO), exist_ok=True)
        print(f"取得：{TOPO_URL}")
        urllib.request.urlretrieve(TOPO_URL, TOPO)
    with open(TOPO, encoding="utf-8") as f:
        features = json.load(f)["features"]
    shapes = {}
    for feature in features:
        p = feature["properties"]
        code = p["N03_007"]
        if not code:
            continue
        geom = feature["geometry"]
        polys = geom["coordinates"] if geom["type"] == "MultiPolygon" else [geom["coordinates"]]
        name = p["N03_004"] or p["N03_003"]
        shapes.setdefault(code, {"name": name, "rings": []})["rings"].extend(poly[0] for poly in polys)
    CITY_CODES.update(shapes)
    return shapes


def ring_area(pts):
    return abs(sum(x0 * y1 - x1 * y0 for (x0, y0), (x1, y1) in zip(pts, pts[1:] + pts[:1]))) / 2


def inside(x, y, pts):
    hit = False
    for (x0, y0), (x1, y1) in zip(pts, pts[1:] + pts[:1]):
        if (y0 > y) != (y1 > y) and x < (x1 - x0) * (y - y0) / (y1 - y0) + x0:
            hit = not hit
    return hit


def edge_dist(x, y, pts):
    best = float("inf")
    for (x0, y0), (x1, y1) in zip(pts, pts[1:] + pts[:1]):
        dx, dy = x1 - x0, y1 - y0
        t = max(0, min(1, ((x - x0) * dx + (y - y0) * dy) / (dx * dx + dy * dy or 1)))
        best = min(best, math.hypot(x - (x0 + t * dx), y - (y0 + t * dy)))
    return best


def label_point(pts):
    """丸を置く点。いちばん大きな形の中で、縁からいちばん離れた点（格子で探す）"""
    xs, ys = [p[0] for p in pts], [p[1] for p in pts]
    best, at = -1, (sum(xs) / len(xs), sum(ys) / len(ys))
    for i in range(1, 16):
        for j in range(1, 16):
            x = min(xs) + (max(xs) - min(xs)) * i / 16
            y = min(ys) + (max(ys) - min(ys)) * j / 16
            if inside(x, y, pts):
                d = edge_dist(x, y, pts)
                if d > best:
                    best, at = d, (x, y)
    return [round(at[0]), round(at[1])]


def simplify(pts, eps=SIMPLIFY):
    """Douglas-Peucker で点を間引く（閉じた形なので、最初の点と、そこから最も遠い点で2つに分けて間引く）"""
    def dp(seg):
        if len(seg) < 3:
            return seg
        (x0, y0), (x1, y1) = seg[0], seg[-1]
        dx, dy = x1 - x0, y1 - y0
        norm = math.hypot(dx, dy) or 1
        far, at = 0, 0
        for i, (x, y) in enumerate(seg[1:-1], 1):
            d = abs(dy * (x - x0) - dx * (y - y0)) / norm if (dx or dy) else math.hypot(x - x0, y - y0)
            if d > far:
                far, at = d, i
        if far <= eps:
            return [seg[0], seg[-1]]
        return dp(seg[:at + 1])[:-1] + dp(seg[at:])
    if len(pts) < 4:
        return pts
    far = max(range(len(pts)), key=lambda i: math.hypot(pts[i][0] - pts[0][0], pts[i][1] - pts[0][1]))
    out = dp(pts[:far + 1])[:-1] + dp(pts[far:] + [pts[0]])[:-1]
    return out if len(out) >= 3 else pts


def path(pts):
    """M x y のあと、l で前の点からの差を続ける。負の数の前は空白を省く（geo.js と同じ書き方）"""
    nums = []
    for (x0, y0), (x1, y1) in zip(pts, pts[1:]):
        if (x0, y0) != (x1, y1):
            nums += [x1 - x0, y1 - y0]
    body = "".join(str(n) if n < 0 or i == 0 else f" {n}" for i, n in enumerate(nums))
    return f"M{pts[0][0]} {pts[0][1]}l{body}z"


def cities(shapes):
    rows = []
    for code in sorted(shapes):
        pref = int(code[:2])
        rings = []
        for ring in shapes[code]["rings"]:
            pts = []
            for lon, lat in ring:
                x, y = xy(pref, lat, lon)
                if x is None:
                    pts = []
                    break
                pts.append((round(x), round(y)))
            pts = simplify(pts)
            if len(pts) >= 3:
                rings.append(pts)
        if not rings:
            continue
        rings.sort(key=ring_area, reverse=True)
        rings = [rings[0]] + [r for r in rings[1:] if ring_area(r) >= MIN_AREA]
        xs = [x for r in rings for x, _ in r]
        ys = [y for r in rings for _, y in r]
        rows.append([code, shapes[code]["name"], "".join(path(r) for r in rings),
                     [min(xs), min(ys), max(xs), max(ys)], label_point(rings[0])])
    return rows


# 北海道は市町村が多い（179）ので、道と市町村のあいだに振興局の段を挟む（2010年からの14振興局）
# [id, 名前, 短い名前, 市町村コード]。コードは「その数から、その数まで」の組か、1つの数。北方領土の6村は地図で選べないので入れない
AREAS = {
    1: [
        ["sorachi", "空知総合振興局", "空知", [1209, 1210, 1215, 1216, 1218, 1222, (1225, 1228), (1423, 1438)]],
        ["ishikari", "石狩振興局", "石狩", [1100, 1217, 1224, 1231, 1234, 1235, 1303, 1304]],
        ["shiribeshi", "後志総合振興局", "後志", [1203, (1391, 1409)]],
        ["iburi", "胆振総合振興局", "胆振", [1205, 1213, 1230, 1233, (1571, 1586)]],
        ["hidaka", "日高振興局", "日高", [(1601, 1610)]],
        ["oshima", "渡島総合振興局", "渡島", [1202, 1236, (1331, 1347)]],
        ["hiyama", "檜山振興局", "檜山", [(1361, 1371)]],
        ["kamikawa", "上川総合振興局", "上川", [1204, 1220, 1221, 1229, (1452, 1472)]],
        ["rumoi", "留萌振興局", "留萌", [1212, (1481, 1487)]],
        ["soya", "宗谷総合振興局", "宗谷", [1214, (1511, 1520)]],
        ["okhotsk", "オホーツク総合振興局", "オホーツク", [1208, 1211, 1219, (1543, 1564)]],
        ["tokachi", "十勝総合振興局", "十勝", [1207, (1631, 1649)]],
        ["kushiro", "釧路総合振興局", "釧路", [1206, (1661, 1668)]],
        ["nemuro", "根室振興局", "根室", [1223, (1691, 1694)]],
    ],
}


def in_codes(code, spec):
    n = int(code)
    return any(s[0] <= n <= s[1] if isinstance(s, tuple) else n == s for s in spec)


def parse_path(d):
    """path() の逆。M x y l dx dy ... z を、点の並びに戻す"""
    rings = []
    for part in re.findall(r"M[^M]+", d):
        nums = [int(n) for n in re.findall(r"-?\d+", part)]
        x, y = nums[0], nums[1]
        pts = [(x, y)]
        for dx, dy in zip(nums[2::2], nums[3::2]):
            x, y = x + dx, y + dy
            pts.append((x, y))
        rings.append(pts)
    return rings


def areas(geo):
    """振興局の形：市町村の形を合わせて、外側の線だけにする（shapely を使う）"""
    from shapely.geometry import Polygon
    from shapely.ops import unary_union
    by_code = {r[0]: r for r in geo}
    out = []
    for pref, rows in AREAS.items():
        head = f"{pref:02d}"
        for area_id, name, short, spec in rows:
            codes = [c for c in sorted(by_code) if c[:2] == head and in_codes(c, spec)]
            polys = [Polygon(pts).buffer(0) for c in codes for pts in parse_path(by_code[c][2])]
            # 間引いた線どうしの小さなすき間を、少し広げてから戻して埋める
            shape = unary_union([p.buffer(4) for p in polys]).buffer(-4).simplify(SIMPLIFY)
            parts = sorted(getattr(shape, "geoms", [shape]), key=lambda p: p.area, reverse=True)
            rings = [[(round(x), round(y)) for x, y in p.exterior.coords[:-1]] for p in parts]
            rings = [rings[0]] + [r for r in rings[1:] if ring_area(r) >= MIN_AREA]
            xs = [x for r in rings for x, _ in r]
            ys = [y for r in rings for _, y in r]
            out.append([area_id, pref, name, short, "".join(path(r) for r in rings),
                        [min(xs), min(ys), max(xs), max(ys)], label_point(rings[0]), codes])
    return out


def short_name(name):
    return name.replace("高等学校", "高校")


def ledger():
    with open(os.path.join(DATASET, "national-school-master", "school_master.csv"), encoding="utf-8-sig") as f:
        rows = list(csv.DictReader(f))
    out = []
    for r in rows:
        pref = int(r["prefecture_code"])
        x, y = xy(pref, r["latitude"], r["longitude"])
        out.append([
            r["school_code"], pref, city_code(r["municipality_code"]), x, y,
            r["establishment_type"], r["branch_type"], short_name(r["school_name"]),
        ])
    return out


def hokkaido():
    with open(os.path.join(DATASET, "national-hs-edu", "hokkaido-hs-edu", "HOKKAIDO-HS-EDU-2026.csv"), encoding="utf-8-sig") as f:
        codes, _, *body = csv.reader(f)
    out = []
    for r in (dict(zip(codes, row)) for row in body):
        if "全日制" not in r["A08"]:
            continue
        x, y = xy(1, r["A11"], r["A12"])
        out.append({
            "id": "h" + r["A05"],
            "code": r["A05"],
            "pref": 1,
            "city": city_code(r["A03"]),
            "fullName": r["A06"],
            "name": short_name(r["A06"]),
            "x": x,
            "y": y,
            "edu": {c: r[c] for c in EDU},
        })
    return out


def main():
    geo = cities(read_topo())
    with open(OUT_CITIES, "w", encoding="utf-8", newline="\n") as f:
        f.write("// build_national.py が作るファイル。手で直さない。\n")
        f.write("// 分析の地図の市区町村。国土交通省「国土数値情報（行政区域データ）」を加工して作成（2021年時点の行政界）\n")
        f.write("// 出典：https://nlftp.mlit.go.jp/ksj/ （簡素化：スマートニュース メディア研究所 japan-topography、形と座標を丸めた）\n")
        f.write("// 座標は geo.js と同じ。1行 = [コード, 名前, 形, 範囲[x0,y0,x1,y1], 中心]。政令市は区を1つにまとめた\n")
        f.write("const GEO_CITIES = [\n")
        f.write(",\n".join(json.dumps(r, ensure_ascii=False, separators=(",", ":")) for r in geo))
        f.write("\n];\n")
        area_rows = areas(geo)
        f.write("// 都道府県と市区町村のあいだの段（北海道の振興局）。1行 = [id, 都道府県コード, 名前, 短い名前, 形, 範囲, 中心, 市区町村コード]\n")
        f.write("const GEO_AREAS = [\n")
        f.write(",\n".join(json.dumps(r, ensure_ascii=False, separators=(",", ":")) for r in area_rows))
        f.write("\n];\n")
    print(f"市区町村 {len(geo)}・振興局 {len(area_rows)} → {os.path.relpath(OUT_CITIES)}")
    rows = ledger()
    hk = hokkaido()
    with open(OUT, "w", encoding="utf-8", newline="\n") as f:
        f.write("// build_national.py が作るファイル。手で直さない。\n")
        f.write("// 台帳：文部科学省『学校コード一覧』（令和7年5月1日時点・確定版）と国土数値情報 学校データ P29（2023年度、CC BY 4.0）を加工\n")
        f.write("// 1行 = [学校コード, 都道府県コード, 市区町村コード, x, y, 設置者, 本校・分校, 学校名]。位置が無い学校は x・y が null\n")
        f.write("// 北海道：北海道教育委員会 Kitapath の値（HOKKAIDO-HS-EDU-2026、たたき台）。全日制のある道立高校だけ。空文字は「データなし」\n")
        f.write('const LEDGER_DATE = "2025-05-01";\n')
        f.write("const LEDGER = [\n")
        f.write(",\n".join(json.dumps(r, ensure_ascii=False, separators=(",", ":")) for r in rows))
        f.write("\n];\n")
        f.write("const HOKKAIDO_DATA = [\n")
        f.write(",\n".join(json.dumps(r, ensure_ascii=False, separators=(",", ":")) for r in hk))
        f.write("\n];\n")
    print(f"台帳 {len(rows)}校・北海道 {len(hk)}校 → {os.path.relpath(OUT)}")


if __name__ == "__main__":
    main()
