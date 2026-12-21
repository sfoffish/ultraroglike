import json, pathlib
base = pathlib.Path(r"C:\Users\liqi1\AppData\Local\Temp\dsh-spill-gcIBIg\session-76b4b00cd5b8")
for name, fn in [("tiga","83d4a2a6e786-web_fetch.txt"),("gaia","ac436a8cf169-web_fetch.txt")]:
    raw = (base/fn).read_text(encoding="utf-8")
    start = raw.find("{")
    obj = json.loads(raw[start:])
    txt = obj["query"]["pages"][0]["revisions"][0]["slots"]["main"]["content"]
    out = pathlib.Path(r"E:\ultraroge\reports\bond-title-audit\_sources")/(name+".wiki")
    out.write_text(txt, encoding="utf-8")
    print(name, len(txt))
