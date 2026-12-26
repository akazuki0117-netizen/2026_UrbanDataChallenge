# 島根県の公表資料(dl/)から out/ の CSV を作る。使い方: python -I -X utf8 parse.py
import csv, os, re, unicodedata
import fitz

BASE = os.path.dirname(os.path.abspath(__file__))
DL, OUT = os.path.join(BASE, 'dl'), os.path.join(BASE, 'out')
SHORT = ['安来','情報科学','松江北','松江南','松江東','松江工業','松江商業','松江農林','大東','横田','三刀屋','掛合',
         '飯南','平田','出雲','出雲工業','出雲商業','出雲農林','大社','大田','邇摩','島根中央','矢上','江津','江津工業',
         '浜田','浜田商業','浜田水産','益田','益田翔陽','吉賀','津和野','隠岐','隠岐島前','隠岐水産']

def full(s):
    return '島根県立三刀屋高等学校掛合分校' if s == '掛合' else f'島根県立{s}高等学校'

def num(v):
    v = (v or '').replace(',', '').strip()
    return int(v) if v else 0

def squash(v):
    return re.sub(r'\s', '', v or '')

def rows_of(doc, page):
    return [r for t in doc[page].find_tables().tables for r in t.extract()]

def total(rows, key, got):
    s = tuple(sum(r[k] or 0 for r in rows) for k in key)
    assert s == got, (s, got)

yb = fitz.open(os.path.join(DL, 'R7dai3syou.pdf'))  # しまねの教育 第3章

# 教職員数(48ページ目): 教員 = 小計 - 実習助手
teachers = {}
for r in rows_of(yb, 47):
    name = squash(r[0])
    if name == '学校' or name.startswith('(注') or name.startswith('（注'):
        continue
    if name.startswith('松江市立'):
        break
    if name and re.fullmatch(r"[0-9,]+", r[13] or ""):
        teachers[name] = num(r[13]) - num(r[12])

# 全日制(42・43ページ目): 学校ごとの区切りの最後の行が学校計
blocks, cur = [], None
for p in (41, 42):
    for r in rows_of(yb, p)[3:]:
        if squash(r[0]).startswith('県立合計'):
            break
        if r[0] is not None or squash(r[1]) == '掛合':
            cur = []
            blocks.append(cur)
        cur.append(r)
assert len(blocks) == len(SHORT), len(blocks)
schools = []
for s, b in zip(SHORT, blocks):
    head = squash(b[0][0]) + squash(b[0][1] if s == '掛合' else '')
    assert s in head, (s, head)
    cls, _cap, m, f, n = (num(x) for x in b[-1][-5:])
    assert m + f == n, s
    key = '三刀屋掛合' if s == '掛合' else s
    schools.append(dict(school_name=full(s), course='全日制', students=n, male=m, female=f,
                        teachers=teachers[key], classes=cls))
total(schools, ('students', 'male', 'female', 'classes', 'teachers'), (12170, 6230, 5940, 379, 1298))

# 定時制・通信制(44ページ目)
part, corr = [], []
tables = rows_of(yb, 43)
for i, r in enumerate(tables):
    label = squash(r[0])
    m_ = re.fullmatch(r'(松江工業|宍道|浜田)[（(](定時|通信)[）)]', label)
    if not m_:
        continue
    s, kind = m_.groups()
    if s == '松江工業':  # 3学科の後の「計」の行
        r = next(x for x in tables[i:] if squash(x[1]) == '計')
    male, female, n = (num(x) for x in r[-3:])
    assert male + female == n, label
    d = dict(school_name=full(s), course=kind + '制', students=n, male=male, female=female,
             teachers=teachers[s + kind], classes=num(r[-5]) if kind == '定時' else None)
    (part if kind == '定時' else corr).append(d)
total(part, ('students', 'male', 'female', 'classes', 'teachers'), (472, 231, 241, 36, 79))
total(corr, ('students', 'male', 'female', 'teachers'), (1645, 907, 738, 34))
schools += part + corr

# 専攻科(44ページ目の下の表。本科の人数には足していない)
senko = []
for t in yb[43].find_tables().tables:
    ex = t.extract()
    if any(squash(c) == '隠岐水産' for r in ex for c in r[:1]):
        blocks_s = [r for r in ex if squash(r[1]) == '計']
        for s, r in zip(('浜田水産', '隠岐水産'), blocks_s[-2:]):
            vals = [num(x) for x in r[2:] if x]
            senko.append(dict(school_name=full(s), course='全日制', advanced_course_classes=vals[-3],
                              advanced_course_students=vals[-1]))
total(senko, ('advanced_course_classes', 'advanced_course_students'), (8, 37))

# 入試: 一般選抜出願者数(志願変更後)
ad = fitz.open(os.path.join(DL, '01_R8_henkougoitiran_teisei.pdf'))
tbls = [t.extract() for t in ad[0].find_tables().tables]
adm = []
for course, rows in (('全日制', tbls[0]), ('定時制', tbls[1])):
    start = next(i for i, r in enumerate(rows) if squash(r[0]) and r[1] and squash(r[1]) == '普通' or squash(r[1]) == '機械')
    block = []
    for i, r in enumerate(rows[start:], start):
        label = squash(r[0])
        if label.startswith('県立高校計') or label == '合計':
            break
        if r[0] is not None:
            block = []
        block.append(r)
        single = r[0] is not None and rows[i + 1][0] is not None
        if not (squash(r[1]) == '計' or single):
            continue
        s = squash(block[0][0]).replace('（定時）', '')
        depts = block if single else block[:-1]
        if all(x[16] for x in depts):
            items = [(squash(x[1]), x) for x in depts]
        else:  # くくり募集は1行にまとめる
            items = [('・'.join(squash(x[1]) for x in depts), r)]
        part_rows = []
        for dept, x in items:
            cap, f, rec, app = num(x[3]), num(x[11]), num(x[14]), num(x[16])
            assert cap - f == rec, (s, dept, cap, f, rec)
            dept = re.sub('[\uff61-\uff9f]+', lambda k: unicodedata.normalize('NFKC', k.group()), dept)  # 半角カナを全角に
            part_rows.append(dict(school_name=full(s), course=course, department_or_course=dept,
                                  capacity=cap, recruit=rec, applicants=app))
        total(part_rows, ('capacity', 'recruit', 'applicants'), (num(r[3]), num(r[14]), num(r[16])))
        adm += part_rows
for course, want in (('全日制', (4843, 3031, 2447)), ('定時制', (360, 360, 134))):
    total([r for r in adm if r['course'] == course], ('capacity', 'recruit', 'applicants'), want)

def write(name, cols, rows):
    with open(os.path.join(OUT, name), 'w', encoding='utf-8-sig', newline='') as f:
        w = csv.DictWriter(f, cols)
        w.writeheader()
        w.writerows(rows)
    print(name, len(rows))

write('school_list.csv', ['school_name','course','students','male','female','teachers','classes'], schools)
write('admissions.csv', ['school_name','course','department_or_course','capacity','recruit','applicants'], adm)
write('extra.csv', ['school_name','course','advanced_course_classes','advanced_course_students'], senko)
print('schools', len({r['school_name'] for r in schools}), 'adm schools', len({r['school_name'] for r in adm}))
