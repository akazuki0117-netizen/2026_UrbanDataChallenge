"""AI が付けた学校のタグ（processed/profile/<番号>.json）を確かめる。

確かめること：欄がそろっているか、タグが手順書（scripts/profile_prompt.md）の一覧の語か、
付けたタグすべてに根拠の抜粋があり、原文（raw/profile_text/<番号>.txt）の一部で60字以内か、文字数の上限。
使い方（chiba-kousoku/ で）: python -I -X utf8 scripts/24_validate_profile.py 001 002 ... / --all
"""
import json
import re
import sys
from pathlib import Path

BASE = Path(__file__).resolve().parent.parent


def tag_lists():
    t = (BASE / "scripts" / "profile_prompt.md").read_text(encoding="utf-8")
    grab = lambda h: [x.strip() for x in t.split(f"## {h}")[1].split("\n\n")[1].split("／")]
    return set(grab("learn_tags（学べること）")), set(grab("style_tags（校風）"))


def squash(s):
    return re.sub(r"\s+", "", s or "")


def check(p, learn, style):
    try:
        d = json.loads(p.read_text(encoding="utf-8"))
    except Exception as e:
        return [f"JSON として読めない: {e}"]
    errs = [f"欄がない: {k}" for k in ("school_no", "summary", "programs", "learn_tags", "style_tags", "for_students", "highlights", "evidence") if k not in d]
    if len(d.get("summary", "")) > 60:
        errs.append("summary が60字を超える")
    errs += [f"learn_tags にない語: {x}" for x in d.get("learn_tags", []) if x not in learn]
    errs += [f"style_tags にない語: {x}" for x in d.get("style_tags", []) if x not in style]
    if len(d.get("learn_tags", [])) > 6 or len(d.get("style_tags", [])) > 6:
        errs.append("タグは6個まで")
    errs += [f"for_students が30字を超える: {x}" for x in d.get("for_students", []) if len(x) > 30]
    errs += [f"highlights が25字を超える: {x}" for x in d.get("highlights", []) if len(x) > 25]
    src = BASE / "raw" / "profile_text" / f"{d.get('school_no', p.stem)}.txt"
    text = squash(src.read_text(encoding="utf-8")) if src.exists() else ""
    ev = d.get("evidence", {})
    for tag in d.get("learn_tags", []) + d.get("style_tags", []):
        e = ev.get(tag, "")
        if not e:
            errs.append(f"根拠がない: {tag}")
        elif len(e) > 60:
            errs.append(f"根拠が60字を超える: {tag}")
        elif squash(e) not in text:
            errs.append(f"根拠が原文に見つからない: {tag}")
    return errs


def main():
    learn, style = tag_lists()
    folder = BASE / "processed" / "profile"
    args = sys.argv[1:]
    paths = sorted(folder.glob("*.json")) if "--all" in args else [folder / f"{a}.json" for a in args]
    ng = 0
    for p in paths:
        errs = check(p, learn, style) if p.exists() else ["ファイルがない"]
        print(("NG " if errs else "OK ") + p.stem)
        for e in errs:
            print("   ", e)
        ng += bool(errs)
    print(f"{len(paths)} 件中 NG {ng} 件")
    sys.exit(1 if ng else 0)


if __name__ == "__main__":
    main()
