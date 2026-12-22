"""public のリポジトリに push する前に、個人情報と秘密の値が入っていないかを調べる。

使い方（リポジトリのいちばん上で）：
  python skills/dev/public-check/scripts/check_public.py          これから push する変更とコミットしていない変更
  python skills/dev/public-check/scripts/check_public.py --all    追跡している全ファイル
NG が1つでもあれば終了コード 1 を返す。

例外（.private-check-allowlist.json、手元だけに置き git に入れない）：
  公式データの固有名詞（学校名・地名など）が、登録した語（.private-words.txt）と同じ字を含むときだけに使う。
  効くのは「登録した語」の検出だけ。メール・電話番号・秘密の値・コミットの検査には効かない。
  CSV：1つのセルについて、ファイルのパス・キーの列と値・列名・セルの値（全文）の4つがすべて一致したときだけ通す。
  1行に登録した語を含むセルが複数あれば、すべてに例外が要る。
  CSV 以外のテキスト（JS・JSON など）：ファイルのパスと、"…" で囲んだ文字列リテラルの全文（text）が一致したときだけ通す。
  行の中のその語が、どれも例外の文字列の中にあるときだけ通る（リテラルの外に同じ語があれば NG のまま）。
  形式の誤り、指す先が無い、値が今のデータと違う、検査したファイルで一度も効かない例外があれば終了コード 1。書き方は SKILL.md
"""
import csv
import io
import json
import os
import re
import subprocess
import sys

# 載っていてよいメールアドレス（コンテストの事務局など、公開されているもの）
ALLOWED_EMAILS = re.compile(
    r"(@users\.noreply\.github\.com$|^noreply@|^udc-office@aigid\.jp$|^urbandata\.challenge@gmail\.com$|@example\.(com|org|jp)$)",
    re.I,
)
EMAIL = re.compile(r"[A-Za-z0-9._%+-]+@[A-Za-z0-9-]+(?:\.[A-Za-z0-9-]+)*\.[A-Za-z]{2,}")
PHONE = re.compile(r"(?<!\d)0\d{1,4}-\d{1,4}-\d{3,4}(?!\d)")
SECRETS = [
    ("OpenAI 系のキー", re.compile(r"sk-[A-Za-z0-9_-]{20,}")),
    ("Anthropic のキー", re.compile(r"sk-ant-[A-Za-z0-9_-]{20,}")),
    ("AWS のアクセスキー", re.compile(r"AKIA[0-9A-Z]{16}")),
    ("GitHub のトークン", re.compile(r"(ghp|gho|ghu|ghs|ghr)_[A-Za-z0-9]{30,}|github_pat_[A-Za-z0-9_]{30,}")),
    ("Google の API キー", re.compile(r"AIza[0-9A-Za-z_-]{35}")),
    ("Slack のトークン", re.compile(r"xox[abposr]-[A-Za-z0-9-]{10,}")),
    ("秘密鍵", re.compile(r"-----BEGIN [A-Z ]*PRIVATE KEY-----")),
    ("値の入った秘密の設定", re.compile(r"(?i)\b(api[_-]?key|secret|password|passwd|token|access[_-]?key)\b\s*[:=]\s*[\"'][A-Za-z0-9_\-/+=.]{12,}[\"']")),
]
BAD_FILES = re.compile(r"(^|/)(\.env(\.(?!example$)[^/]+)?|[^/]*\.pem|[^/]*\.key|credentials[^/]*\.json|\.private-words\.txt"
                       r"|\.private-check-allowlist\.json)$")
ALLOWLIST = ".private-check-allowlist.json"
ENTRY_KEYS = {"path", "key_column", "key", "column", "value", "reason"}
TEXT_ENTRY_KEYS = {"path", "text", "reason"}
# CSV 以外の例外は、"…" で囲んだ文字列リテラルの全文だけ（語だけ・行の一部だけを通すことはしない）
STRING_LITERAL = re.compile(r'"(?:[^"\\\n]|\\.)*"')
TEXT_EXT = (".md", ".html", ".htm", ".js", ".mjs", ".cjs", ".ts", ".tsx", ".jsx", ".css", ".py", ".json", ".txt",
            ".toml", ".yml", ".yaml", ".csv", ".tsv", ".sh", ".svg", ".ipynb", ".env", ".example", ".xml")
# 他の人が公開している作品データ（第三者の公開情報）は、実名の語のチェックだけ外す
THIRD_PARTY = ("analysis/kentakodama99/hakkason_app_analyse/data/",)


def git(*args):
    r = subprocess.run(["git", *args], capture_output=True)
    return r.stdout.decode("utf-8", "replace")


def private_words():
    p = ".private-words.txt"
    if not os.path.exists(p):
        return []
    words = []
    for line in io.open(p, encoding="utf-8"):
        w = line.strip()
        if w and not w.startswith("#"):
            words.append(w)
    return words


def safe_csv_path(p, text=False):
    """リポジトリの中の、普通の CSV ファイル（text=True なら CSV 以外のテキスト）だけを許す。理由の文字列を返す（問題なければ None）"""
    if not isinstance(p, str) or not p:
        return "path が空"
    if os.path.isabs(p) or "\\" in p or re.match(r"^[A-Za-z]:", p):
        return "path はリポジトリの直下からの相対パス（/ 区切り）で書く"
    parts = p.split("/")
    if any(x in ("", ".", "..") for x in parts):
        return "path に ..・.・空の区切りは使えない"
    if text:
        if p.lower().endswith((".csv", ".tsv")) or not p.lower().endswith(TEXT_EXT):
            return "text の例外の path は、CSV 以外のテキストファイル（.js・.json など）だけ"
    elif not p.lower().endswith(".csv"):
        return "path は CSV ファイルだけ"
    root = os.path.realpath(".")
    cur = root
    for x in parts:
        cur = os.path.join(cur, x)
        if os.path.islink(cur) or (hasattr(os.path, "isjunction") and os.path.isjunction(cur)):
            return "path にシンボリックリンク（ジャンクションを含む）がある"
    if not os.path.isfile(cur):
        return "path のファイルが無い（または普通のファイルではない）"
    if os.path.commonpath([root, os.path.realpath(cur)]) != root:
        return "path がリポジトリの外を指す"
    return None


def read_csv_rows(path):
    """CSV を読み、(見出し, {物理行番号: 行}) を返す。1行が複数の物理行にまたがる行は入れない"""
    with io.open(path, encoding="utf-8-sig", newline="") as fh:
        reader = csv.reader(fh)
        header, rows, prev = None, {}, 0
        for row in reader:
            if header is None:
                header = row
            elif reader.line_num == prev + 1 and len(row) == len(header):
                rows[reader.line_num] = row
            prev = reader.line_num
    return header or [], rows


def load_allowlist(words):
    """例外ファイルを読んで確かめる。(例外の一覧, エラーの一覧) を返す。ファイルが無ければ ([], [])"""
    if not os.path.exists(ALLOWLIST):
        return [], []
    errs = []
    try:
        data = json.load(io.open(ALLOWLIST, encoding="utf-8"))
    except (ValueError, OSError) as e:
        return [], [f"JSON として読めない：{e}"]
    if not isinstance(data, dict) or set(data) != {"version", "entries"} or type(data.get("version")) is not int or data["version"] != 1 \
            or not isinstance(data.get("entries"), list):
        return [], ['形が違う。{"version": 1, "entries": [...]} だけを書く']
    entries, seen, cache = [], set(), {}
    texts = {}
    for i, e in enumerate(data["entries"], 1):
        where = f"entries[{i}]"
        if isinstance(e, dict) and set(e) == TEXT_ENTRY_KEYS:
            if not all(isinstance(e[k], str) and e[k] for k in TEXT_ENTRY_KEYS):
                errs.append(f"{where}：どの項目も空でない文字列にする")
                continue
            bad = safe_csv_path(e["path"], text=True)
            if bad:
                errs.append(f"{where}：{bad}（{e['path']}）")
                continue
            if not STRING_LITERAL.fullmatch(e["text"]):
                errs.append(f"{where}：text は \"…\" で囲んだ文字列リテラルの全文にする（{e['path']}）")
                continue
            ident = (e["path"], e["text"])
            if ident in seen:
                errs.append(f"{where}：同じ条件の例外が重なっている")
                continue
            seen.add(ident)
            if e["path"] not in texts:
                texts[e["path"]] = io.open(e["path"], encoding="utf-8").read()
            if e["text"] not in texts[e["path"]]:
                errs.append(f"{where}：text が {e['path']} に無い（データが変わった？）")
                continue
            if not any(w in e["text"] for w in words):
                errs.append(f"{where}：text に登録した語が無い（要らない例外）")
                continue
            entries.append(dict(e, kind="text", used=False))
            continue
        if not isinstance(e, dict) or set(e) != ENTRY_KEYS:
            errs.append(f"{where}：項目は CSV なら {', '.join(sorted(ENTRY_KEYS))} の6つ、"
                        f"CSV 以外なら {', '.join(sorted(TEXT_ENTRY_KEYS))} の3つだけを書く")
            continue
        if not all(isinstance(e[k], str) and e[k] for k in ENTRY_KEYS):
            errs.append(f"{where}：どの項目も空でない文字列にする")
            continue
        bad = safe_csv_path(e["path"])
        if bad:
            errs.append(f"{where}：{bad}（{e['path']}）")
            continue
        ident = (e["path"], e["key_column"], e["key"], e["column"])
        if ident in seen:
            errs.append(f"{where}：同じ条件の例外が重なっている")
            continue
        seen.add(ident)
        if e["path"] not in cache:
            cache[e["path"]] = read_csv_rows(e["path"])
        header, rows = cache[e["path"]]
        if e["key_column"] not in header or e["column"] not in header:
            errs.append(f"{where}：列 {e['key_column']} か {e['column']} が {e['path']} の見出しに無い")
            continue
        ki, ci = header.index(e["key_column"]), header.index(e["column"])
        hit = [r for r in rows.values() if r[ki] == e["key"]]
        if len(hit) != 1:
            errs.append(f"{where}：{e['key_column']}={e['key']} の行が {len(hit)} 行ある（1行でないといけない）")
            continue
        if hit[0][ci] != e["value"]:
            errs.append(f"{where}：value が今のセルの値と違う（データが変わった？）")
            continue
        if not any(w in e["value"] for w in words):
            errs.append(f"{where}：value に登録した語が無い（要らない例外）")
            continue
        entries.append(dict(e, kind="csv", used=False))
    return entries, errs


def allowed_text_hit(line, w, mine):
    """CSV 以外：行の中の語 w が、どれも例外の文字列リテラルの中にあるときだけ通す"""
    spans = []
    for e in mine:
        start = line.find(e["text"])
        while start != -1:
            spans.append((start, start + len(e["text"]), e))
            start = line.find(e["text"], start + 1)
    used = []
    pos = line.find(w)
    while pos != -1:
        cover = next((s for s in spans if s[0] <= pos and pos + len(w) <= s[1]), None)
        if cover is None:
            return False
        used.append(cover[2])
        pos = line.find(w, pos + 1)
    for e in used:
        e["used"] = True
    return bool(used)


def allowed_hit(f, n, w, allow, csv_cache, line=""):
    """登録した語 w が f の n 行目で見つかったとき、例外で通すか。通すなら使った例外に印をつける"""
    mine = [e for e in allow if e["path"] == f]
    if not mine:
        return False
    if not f.lower().endswith(".csv"):
        return allowed_text_hit(line, w, [e for e in mine if e["kind"] == "text"])
    mine = [e for e in mine if e["kind"] == "csv"]
    if not mine:
        return False
    if f not in csv_cache:
        csv_cache[f] = read_csv_rows(f)
    header, rows = csv_cache[f]
    row = rows.get(n)
    if row is None:
        return False
    cells = [(header[i], v) for i, v in enumerate(row) if w in v]
    if not cells:  # セルをまたいで見つかったなど
        return False
    used = []
    for col, val in cells:
        e = next((e for e in mine if e["column"] == col and e["value"] == val
                  and header.index(e["key_column"]) < len(row) and row[header.index(e["key_column"])] == e["key"]),
                 None)
        if e is None:
            return False
        used.append(e)
    for e in used:
        e["used"] = True
    return True


def target_files(all_files):
    if all_files:
        return [f for f in git("ls-files", "-z").split("\0") if f]
    files = set()
    upstream = git("rev-parse", "--abbrev-ref", "--symbolic-full-name", "@{u}").strip()
    if upstream:
        files |= set(git("diff", "--name-only", "-z", upstream + "...HEAD").split("\0"))
    else:  # まだ push したことがないブランチは全部見る
        files |= set(git("ls-files", "-z").split("\0"))
    files |= set(git("diff", "--name-only", "-z", "HEAD").split("\0"))
    files |= set(git("ls-files", "--others", "--exclude-standard", "-z").split("\0"))
    return sorted(f for f in files if f and os.path.exists(f))


def unpushed_authors():
    # どのリモートブランチにもまだ無いコミットだけを調べる。
    # upstream..HEAD だと、main を取り込んだときに入る「ほかのブランチで公開済みのコミット」まで NG になる。
    out = git("log", "--format=%h%x09%an%x09%ae%x09%cn%x09%ce%x09%B%x1e", "HEAD", "--not", "--remotes")
    return [r.strip("\n").split("\t", 5) for r in out.split("\x1e") if r.strip()]


def main():
    try:
        sys.stdout.reconfigure(encoding="utf-8")
    except (AttributeError, ValueError):
        pass
    all_files = "--all" in sys.argv
    words = private_words()
    ng, warn = [], []

    if not words:
        warn.append(("-", 0, ".private-words.txt が無いので、実名のチェックをしていない（SKILL.md の説明を見て作る）"))

    allow, allow_errs = load_allowlist(words)
    if allow_errs:
        for msg in allow_errs:
            print(f"エラー  {ALLOWLIST}  {msg}")
        print(f"\n例外ファイルに誤りが {len(allow_errs)} 件。直してから流し直してください（SKILL.md）。")
        return 1
    applied, csv_cache = 0, {}

    files = target_files(all_files)
    for f in files:
        if BAD_FILES.search(f):
            ng.append((f, 0, "入れてはいけないファイル（.env・鍵・認証情報など）"))
            continue
        if not f.lower().endswith(TEXT_EXT) and not os.path.basename(f).startswith(".env"):
            continue
        try:
            text = io.open(f, encoding="utf-8").read()
        except (UnicodeDecodeError, OSError):
            continue
        third = f.startswith(THIRD_PARTY)
        for n, line in enumerate(text.splitlines(), 1):
            for m in EMAIL.finditer(line):
                addr = m.group(0)
                if not ALLOWED_EMAILS.search(addr) and not third:
                    ng.append((f, n, f"メールアドレス：{addr}"))
            if PHONE.search(line) and not third:
                warn.append((f, n, f"電話番号らしきもの：{PHONE.search(line).group(0)}"))
            for label, rx in SECRETS:
                if rx.search(line):
                    ng.append((f, n, f"秘密の値らしきもの（{label}）"))
            if not third:
                for w in words:
                    if w in line:
                        if allow and allowed_hit(f, n, w, allow, csv_cache, line):
                            applied += 1
                        else:
                            ng.append((f, n, f"登録した語（実名など）：{w}"))

    if allow:
        scanned = set(files)
        for e in allow:
            if e["path"] in scanned and not e["used"]:
                what = f"{e['key_column']}={e['key']}・{e['column']}" if e["kind"] == "csv" else f"文字列（{len(e['text'])}字）"
                ng.append((ALLOWLIST, 0, f"一度も効かなかった例外：{e['path']} の {what}"))
        skipped = sum(1 for e in allow if e["path"] not in scanned)

    for h, an, ae, cn, ce, msg in unpushed_authors():
        for w in words:
            if w in msg:
                ng.append((f"commit {h}", 0, f"コミットのメッセージに登録した語：{w}"))
        for who, addr in (("作者", ae), ("コミッター", ce)):
            # GitHub の画面でマージしたコミットは、コミッターが noreply@github.com になる（個人情報ではない）
            if not (addr.endswith("@users.noreply.github.com") or addr == "noreply@github.com"):
                ng.append((f"commit {h}", 0, f"{who}のメールアドレスが noreply ではない：{addr}"))
        for w in words:
            if w in an or w in cn:
                ng.append((f"commit {h}", 0, f"コミットの名前に登録した語：{w}"))

    for f, n, msg in warn:
        print(f"要確認  {f}:{n}  {msg}")
    if allow:
        note = f"、今回の検査対象に無いファイルの例外 {skipped}件（中身は確かめ済み）" if skipped else ""
        print(f"例外を適用：{applied}件（{ALLOWLIST}、登録 {len(allow)}件{note}）")
    for f, n, msg in ng:
        print(f"NG      {f}:{n}  {msg}")
    if ng:
        print(f"\nNG が {len(ng)} 件。直してから push してください（docs/公開のルール.md）。")
        return 1
    print("OK  個人情報・秘密の値は見つかりませんでした（画像・PDF の中身は目で確かめる）。")
    return 0


if __name__ == "__main__":
    sys.exit(main())
