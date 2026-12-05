"""地毛証明・黒染め・あいまいな言葉が、各校の校則の PDF のどのページに出てくるかを調べる（ファクトチェック用）。

入力：tmzwx4a-hub の chiba-kousoku/processed/attachments.csv（校則らしい添付の URL）と manual_sources.csv
実行（リポジトリの直下で）：
  python -I -X utf8 analysis/src/process/chiba_kousoku_keyword_check.py \
    analysis/tmzwx4a-hub/chiba-kousoku/processed/attachments.csv \
    analysis/tmzwx4a-hub/chiba-kousoku/processed/manual_sources.csv \
    <PDF の保存先（リポジトリの外）> <結果の CSV>
要るもの：pypdf

PDF（本文）はリポジトリの外の保存先にだけ置く。結果には語が出たページ番号だけを書き、本文は書かない。
語の一致は機械的なので、当たったページは人が元の文書で確かめる（例：「元に戻す」は髪以外にも当たる）。
analysis/成果物/data/hair_keyword_check.csv は、この結果を人が確かめて直したもの。
"""
import csv, io, os, re, sys, unicodedata, urllib.request
from concurrent.futures import ThreadPoolExecutor
import pypdf

att, man, outdir, result = sys.argv[1:5]
os.makedirs(outdir, exist_ok=True)
rows = [r for r in csv.DictReader(io.open(att, encoding='utf-8-sig')) if r['saved_as']]
rows += [{'school_no': r['school_no'], 'url': r['url'], 'saved_as': os.path.basename(r['saved_as'])}
         for r in csv.DictReader(io.open(man, encoding='utf-8-sig'))]

PAT = {
    'jige_word': r'地毛',
    'jige_doc': r'地毛(証明|届|申告|登録)|頭髪(届|証明|申告|調査)|毛髪(届|証明|申告)|(生来|自然)の(髪|毛髪|頭髪)',
    'kurozome': r'黒染め|黒く染め|元(の色|に)戻|原状に回復|黒色に戻',
    'aimai': r'高校生らし|華美|奇抜|派手|節度|品位|清潔感|端正|極端な',
}

def get(r):
    p = os.path.join(outdir, r['saved_as'])
    if not os.path.exists(p):
        try:
            req = urllib.request.Request(r['url'], headers={'User-Agent': 'Mozilla/5.0'})
            data = urllib.request.urlopen(req, timeout=60).read()
            open(p, 'wb').write(data)
        except Exception as e:
            return r, None, f'download:{type(e).__name__}'
    try:
        rd = pypdf.PdfReader(p)
        pages = [unicodedata.normalize('NFKC', pg.extract_text() or '') for pg in rd.pages]
        return r, pages, ''
    except Exception as e:
        return r, None, f'pdf:{type(e).__name__}'

with ThreadPoolExecutor(8) as ex:
    res = list(ex.map(get, rows))

w = csv.writer(io.open(result, 'w', encoding='utf-8-sig', newline=''))
w.writerow(['school_no', 'saved_as', 'url', 'status', 'chars'] + [f'{k}_pages' for k in PAT])
for r, pages, err in res:
    if pages is None:
        w.writerow([r['school_no'], r['saved_as'], r['url'], err, 0] + [''] * len(PAT)); continue
    flat = [re.sub(r'\s+', '', t) for t in pages]
    hits = []
    for k, pat in PAT.items():
        hits.append(';'.join(str(i + 1) for i, t in enumerate(flat) if re.search(pat, t)))
    w.writerow([r['school_no'], r['saved_as'], r['url'], 'ok', sum(len(t) for t in flat)] + hits)
print('done', len(res))
