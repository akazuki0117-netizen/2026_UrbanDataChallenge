"""校則データの OpenAPI たたき台（openapi.yaml）を、kousoku_items_schema.csv から作る。
項目と値は定義から生成し、手で写さない。項目・値を変えたら作り直す。

実行（リポジトリの直下で）：python -I -X utf8 app/design-drafts/make_openapi.py
要るもの：Python 3 と PyYAML
"""
import csv
import io
import os
import sys

import yaml

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
SCHEMA = os.path.join(ROOT, "analysis", "成果物", "data", "kousoku_items_schema.csv")
OUT = os.path.join(ROOT, "app", "design-drafts", "openapi.yaml")

with io.open(SCHEMA, encoding="utf-8-sig") as f:
    schema = list(csv.DictReader(f))
rule_rows = [r for r in schema if r["counted"] == "はい" and r["group"] != "文書の情報"]
groups = []
for r in rule_rows:
    if r["group"] not in groups:
        groups.append(r["group"])
kinds = sorted({k for r in schema if r.get("value_kinds") for k in r["value_kinds"].split("/")} | {"確かめられない"})


def nullable_enum(values, desc):
    return {"type": ["string", "null"], "enum": values + [None], "description": desc}


rules_props = {r["column"]: nullable_enum(r["values"].split("/"), f"{r['label']}（{r['group']}）") for r in rule_rows}
rule_kinds_props = {r["column"]: {"type": "string", "enum": sorted(set(r["value_kinds"].split("/")) | {"確かめられない"})}
                    for r in rule_rows}
item_ids = [r["column"] for r in rule_rows]
off_kinds = next(r for r in schema if r["column"] == "off_campus_kinds")["values"].split("/")

S = lambda name: {"$ref": f"#/components/schemas/{name}"}  # noqa: E731

spec = {
    "openapi": "3.1.0",
    "info": {
        "title": "千葉県立高校 校則データ API（たたき台）",
        "version": "0.1.0",
        "description": (
            "校則データ（v1.0 を 12/12 に出す予定）をアプリが読むための取り決め。\n\n"
            "**サーバーで動く API ではなく、静的な JSON ファイルを置くだけ**の想定"
            "（docs/システム構成.md：Cloudflare Workers Static Assets）。パスはファイルの置き場所で、"
            "クエリは取らない。絞り込み・並べ替え・最大3校の横並びは、ブラウザの JS で行う。\n\n"
            "決まり：\n"
            "- `null` は「確かめられない」（文書が見つからない・一部しか読めない）。「書いていない」とは別で、"
            "画面で「制限なし」と見せない\n"
            "- `rule_kinds` は色分け用の中立な区分。良し悪しではない。画面に「ブラック」「厳しい」「ランキング」は出さない\n"
            "- 校則の本文は含まない（掲載元の規約）。値・根拠の場所（ページ・条）・文書の URL だけ\n"
            "- 人の名前（worker・reviewer）と自由記述（note）は含まない\n"
            "- 正本は CSV（analysis/成果物/data/kousoku_items.csv）。JSON はスクリプトで作り、手で直さない\n\n"
            "項目と値は analysis/成果物/data/kousoku_items_schema.csv から生成した。"
            "抽象的な言葉だけの記述は、値「抽象的な表現のみ」（12/20 に「あいまい」から名前を変えた。評価ではない）。"
        ),
    },
    "servers": [{"url": "/", "description": "サイトと同じ場所（静的ファイル）"}],
    "tags": [
        {"name": "まとめて", "description": "1ファイルで全部。いまの chiba_kousoku_to_json.py の出力そのもの"},
        {"name": "分けて", "description": "画面ごとに小さく取る。to_json に分割の出力を足せば作れる（未実装）"},
    ],
    "paths": {
        "/data/kousoku.json": {"get": {
            "tags": ["まとめて"], "operationId": "getAll", "summary": "全部（項目の定義・外の基準・全校）",
            "description": "136課程で 200KB ほどの見込み。まずはこれ1本で作れる。",
            "responses": {"200": {"description": "全部", "content": {"application/json": {"schema": S("Dataset")}}}},
        }},
        "/data/items.json": {"get": {
            "tags": ["分けて"], "operationId": "getItems", "summary": "項目の定義と外の基準（項目を選ぶ画面）",
            "responses": {"200": {"description": "項目と基準", "content": {"application/json": {"schema": S("ItemsFile")}}}},
        }},
        "/data/schools.json": {"get": {
            "tags": ["分けて"], "operationId": "listSchools", "summary": "学校の一覧（一覧・検索・分布から学校名を出す）",
            "description": "全項目の値も含める（分布の帯を開いたときに、その値の学校を出すため）。根拠と文書の詳細は含めない。",
            "responses": {"200": {"description": "一覧", "content": {"application/json": {"schema": S("SchoolListFile")}}}},
        }},
        "/data/schools/{id}.json": {"get": {
            "tags": ["分けて"], "operationId": "getSchool", "summary": "1校1課程の詳細（学校の画面・横並び）",
            "parameters": [{"name": "id", "in": "path", "required": True, "schema": S("SchoolId")}],
            "responses": {
                "200": {"description": "詳細", "content": {"application/json": {"schema": S("School")}}},
                "404": {"description": "無い id"},
            },
        }},
        "/data/distributions.json": {"get": {
            "tags": ["分けて"], "operationId": "getDistributions", "summary": "項目ごとの値の分布（分布の画面）",
            "description": "数は課程の単位。全体と課程ごとを持つ。ブラウザで schools.json から数えても同じになる。",
            "responses": {"200": {"description": "分布", "content": {"application/json": {"schema": S("DistributionsFile")}}}},
        }},
    },
    "components": {"schemas": {
        "SchoolId": {
            "type": "string", "pattern": "^(\\d{3}|teiji-\\d{2}|tsushin-\\d{3})$",
            "description": "URL に日本語を入れないための id。全日制は校則一覧番号（001）、定時制は teiji-01（定01）、通信制は tsushin-017（通017）",
            "examples": ["001", "teiji-01", "tsushin-017"],
        },
        "Meta": {
            "type": "object", "required": ["data_version", "generated_on", "draft"],
            "properties": {
                "data_version": {"type": "string", "examples": ["v1.0"]},
                "generated_on": {"type": "string", "format": "date"},
                "validation": {"type": "string", "description": "検証スクリプトの最後の行", "examples": ["ERROR 0 件、WARN 0 件 → READY"]},
                "draft": {"type": "boolean", "description": "true なら検証を通っていない試し版。公開しない"},
                "about": {"type": "string"},
                "sources_and_licenses": {"type": "string", "description": "出典と利用条件の文書"},
            },
        },
        "Item": {
            "type": "object", "required": ["id", "label", "group", "values", "counted"],
            "properties": {
                "id": {"type": "string", "enum": item_ids + ["link_direct", "revised_after_notice", "off_campus_kinds"]},
                "label": {"type": "string", "examples": ["染髪・脱色・パーマ"]},
                "group": {"type": "string", "enum": ["文書の情報"] + groups},
                "values": {"type": "array", "items": {"type": "string"}, "description": "取りうる値（この順で画面に出す）"},
                "value_kinds": {"type": ["array", "null"], "items": {"type": "string", "enum": kinds},
                                "description": "values と同じ順の区分"},
                "counted": {"type": "boolean"},
            },
        },
        "Criterion": {
            "type": "object", "description": "外の基準（criteria_mapping.csv のうち確認済みだけ）。値のとなりに出典つきで並べる",
            "required": ["item_id", "criteria_id", "criteria_name", "source_url"],
            "properties": {
                "item_id": {"type": "string"},
                "criteria_id": {"type": "string", "examples": ["C01a"]},
                "kind": {"type": "string", "enum": ["基準", "参考"]},
                "criteria_name": {"type": "string", "examples": ["生徒指導提要（改訂版）"]},
                "section": {"type": "string", "examples": ["3.6.1 ア"]},
                "source_url": {"type": "string", "format": "uri"},
                "source_date": {"type": "string", "examples": ["2022-12"]},
                "summary": {"type": "string"},
                "applies_to_values": {"type": ["array", "null"], "items": {"type": "string"},
                                      "description": "この値のときに並べる。null はどの値でも"},
            },
        },
        "Document": {
            "type": "object",
            "properties": {
                "urls": {"type": "array", "items": {"type": "string", "format": "uri"}, "description": "校則の文書（複数あり）。本文は持たず、ここへリンクする"},
                "title": {"type": ["string", "null"], "enum": ["生徒指導規程", "生徒心得", "校則", "生徒手帳", "その他", None]},
                "format": {"type": ["string", "null"], "enum": ["テキストPDF", "画像PDF", "ウェブページ", "その他", None]},
                "revised": {"type": ["string", "null"], "description": "最新の制定・改訂日。「書いていない」もある"},
                "checked_on": {"type": ["string", "null"], "format": "date", "description": "文書を見た日。値はこの日の文書のもの"},
                "list_url": {"type": "string", "format": "uri", "description": "県の校則一覧の掲載先"},
                "link_direct": {"type": ["string", "null"], "enum": ["はい", "いいえ", "リンク切れ", None]},
                "revised_after_notice": {"type": ["string", "null"], "enum": ["はい", "いいえ", "分からない", None]},
            },
        },
        "Rules": {"type": "object", "description": "22項目の値。null は確かめられない", "properties": rules_props},
        "RuleKinds": {"type": "object", "description": "22項目の中立な区分（色分け用）", "properties": rule_kinds_props},
        "SchoolSummary": {
            "type": "object", "required": ["id", "school_no", "course", "school_code", "school_name"],
            "properties": {
                "id": S("SchoolId"),
                "school_no": {"type": "string", "description": "校則一覧番号（文字列：001・定01・通017）", "examples": ["001"]},
                "course": {"type": "string", "enum": ["全日制", "定時制", "通信制"]},
                "school_code": {"type": "string", "description": "文部科学省の学校コード（13桁）。学校の単位なので定時制は全日制と同じ", "examples": ["D112210000011"]},
                "school_name": {"type": "string"},
                "short_name": {"type": "string"},
                "coverage_status": {"type": ["string", "null"], "enum": ["全部", "一部", "見つからない", None],
                                    "description": "文書をどこまで読めたか"},
                "rules": S("Rules"),
                "rule_kinds": S("RuleKinds"),
            },
        },
        "School": {
            "allOf": [S("SchoolSummary"), {
                "type": "object",
                "properties": {
                    "coverage_note": {"type": ["string", "null"]},
                    "document": S("Document"),
                    "off_campus_kinds": {"type": "array", "items": {"type": "string", "enum": off_kinds}},
                    "evidence": {"type": "object", "additionalProperties": {"type": "string"},
                                 "description": "項目 → 根拠の場所（ファイルとページ・条）", "examples": [{"hair_dye": "生徒心得.pdf p.1"}]},
                    "reviewed": {"type": "boolean", "description": "別の人が確かめたか"},
                    "reviewed_on": {"type": ["string", "null"], "format": "date"},
                },
            }],
        },
        "Dataset": {
            "allOf": [S("Meta"), {
                "type": "object", "required": ["items", "criteria", "schools"],
                "properties": {
                    "items": {"type": "array", "items": S("Item")},
                    "criteria": {"type": "array", "items": S("Criterion")},
                    "schools": {"type": "array", "items": S("School")},
                },
            }],
        },
        "ItemsFile": {"allOf": [S("Meta"), {"type": "object", "properties": {
            "items": {"type": "array", "items": S("Item")},
            "criteria": {"type": "array", "items": S("Criterion")}}}]},
        "SchoolListFile": {"allOf": [S("Meta"), {"type": "object", "properties": {
            "schools": {"type": "array", "items": S("SchoolSummary")}}}]},
        "Count": {"type": "object", "required": ["value", "kind", "count"], "properties": {
            "value": {"type": ["string", "null"], "description": "null は確かめられない"},
            "kind": {"type": "string", "enum": kinds},
            "count": {"type": "integer", "minimum": 0}}},
        "Distribution": {"type": "object", "properties": {
            "item_id": {"type": "string", "enum": item_ids},
            "total": {"type": "array", "items": S("Count"), "description": "全課程（136）"},
            "by_course": {"type": "object", "properties": {c: {"type": "array", "items": S("Count")} for c in ["全日制", "定時制", "通信制"]}}}},
        "DistributionsFile": {"allOf": [S("Meta"), {"type": "object", "properties": {
            "unit": {"type": "string", "const": "課程", "description": "数は課程の単位。学校の数にするなら school_code でまとめる"},
            "distributions": {"type": "array", "items": S("Distribution")}}}]},
    }},
}


def _str(dumper, s):
    return dumper.represent_scalar("tag:yaml.org,2002:str", s, style="|" if "\n" in s else None)


yaml.SafeDumper.add_representer(str, _str)
os.makedirs(os.path.dirname(OUT), exist_ok=True)
with io.open(OUT, "w", encoding="utf-8", newline="\n") as f:
    f.write("# 生成：app/design-drafts/make_openapi.py（analysis/成果物/data/kousoku_items_schema.csv から）。手で直さない\n")
    yaml.safe_dump(spec, f, allow_unicode=True, sort_keys=False, width=200)
print(OUT, len(item_ids), "items")
