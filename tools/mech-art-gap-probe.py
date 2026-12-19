# ART-MECH-GAP-01 辅助：查询 Fandom / @Press 的官方参考线索（只读，不改 data）
import urllib.request, urllib.parse, json, re, sys

ua = 'Mozilla/5.0'

def get(p):
    url = 'https://ultra.fandom.com/api.php?' + urllib.parse.urlencode(p)
    return json.load(urllib.request.urlopen(urllib.request.Request(url, headers={'User-Agent': ua}), timeout=40))

def search(q, ns=6, limit=20):
    r = get({'action': 'query', 'list': 'search', 'srsearch': q, 'srnamespace': ns, 'format': 'json', 'srlimit': limit})
    return [x['title'].replace('File:', '') for x in r['query']['search']]

if __name__ == '__main__':
    for q in sys.argv[1:]:
        print('##', q, '|', '; '.join(search(q)))
