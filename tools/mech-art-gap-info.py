# ART-MECH-GAP-01 辅助：按标题读取 Fandom imageinfo（只读）
import urllib.request, urllib.parse, json, sys

ua = 'Mozilla/5.0'

def info(titles):
    for i in range(0, len(titles), 20):
        chunk = titles[i:i + 20]
        url = 'https://ultra.fandom.com/api.php?' + urllib.parse.urlencode({
            'action': 'query', 'titles': '|'.join(chunk), 'prop': 'imageinfo',
            'iiprop': 'url|size', 'format': 'json'})
        r = json.load(urllib.request.urlopen(urllib.request.Request(url, headers={'User-Agent': ua}), timeout=40))
        for p in r['query']['pages'].values():
            if 'imageinfo' in p:
                ii = p['imageinfo'][0]
                print(p['title'], '|', ii['width'], 'x', ii['height'], '|', ii['url'].split('/revision')[0])
            else:
                print('MISSING', p['title'])

if __name__ == '__main__':
    info(sys.argv[1:])
