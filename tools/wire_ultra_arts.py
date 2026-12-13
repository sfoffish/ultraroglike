"""把 29 张奥特曼立绘写进 config.json 的 ultraArts（保持文件原有格式）。"""
import json, io, re, os

CFG = r'D:\ultraroglike\data\config.json'
text = io.open(CFG, encoding='utf-8').read()

data = json.loads(text)
# 按人间体在配置里的顺序排列
order = []
for p in data['protagonists']:
    u = p.get('ultraman')
    if u and u not in order:
        order.append(u)

manifest = {m['name']: m['slug'] for m in json.load(io.open(r'D:\ultraroglike\tools\ultra-manifest.json', encoding='utf-8'))}
manifest['葛雷奥特曼'] = 'great'

lines = []
missing = []
for name in order:
    slug = manifest.get(name)
    if not slug:
        missing.append(name)
        continue
    art = f'assets/art/ultra_{slug}.png'
    if not os.path.exists(os.path.join(r'D:\ultraroglike', art.replace('/', os.sep))):
        missing.append(name + '(缺文件)')
        continue
    lines.append(f'    "{name}": "{art}"')

block = '"ultraArts": {\n' + ',\n'.join(lines) + '\n  }'
new_text, n = re.subn(r'"ultraArts": \{[^}]*\}', block, text, count=1)
assert n == 1, '没找到 ultraArts 块'
io.open(CFG, 'w', encoding='utf-8', newline='\n').write(new_text)
json.loads(new_text)
print('写入', len(lines), '条；缺少：', missing)
