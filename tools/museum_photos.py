"""Museum pictures from Wikimedia Commons (the Wikidata P18 file of each museum): a 1600 px copy in img/museums/
and the file's author and license as Commons states them -> data/museum_photos.json."""
import json, os, re, html, io, time, urllib.parse, urllib.request
from PIL import Image
from wd_query import get, UA
SKIP = {"Q1094325", "Q1638035", "Q742943", "Q3873189", "Q3297833", "Q1395176", "Q1954764", "Q108596099"}   # space-only or general museums
M = [m for m in json.load(open("data/wd/museums.json", encoding="utf-8")) if m["qid"] not in SKIP]
files = {urllib.parse.unquote(m["image"].rsplit("/", 1)[1]).replace("_", " "): m["qid"] for m in M}
meta = {}
names = list(files)
for i in range(0, len(names), 40):
    r = get("https://commons.wikimedia.org/w/api.php?" + urllib.parse.urlencode({"action": "query", "prop": "imageinfo", "iiprop": "extmetadata|url", "iiurlwidth": 1600,
        "iiextmetadatafilter": "Artist|LicenseShortName|LicenseUrl|ImageDescription|Restrictions", "titles": "|".join("File:" + n for n in names[i:i+40]), "format": "json", "formatversion": 2}))
    norm = {n["to"]: n["from"] for n in r["query"].get("normalized", [])}
    for p in r["query"]["pages"]:
        t = norm.get(p["title"], p["title"]).replace("File:", "", 1)
        ii = (p.get("imageinfo") or [{}])[0]; m = ii.get("extmetadata", {})
        clean = lambda k: re.sub(r"\s+", " ", html.unescape(re.sub(r"<[^>]+>", " ", m.get(k, {}).get("value", "")))).strip()
        meta[files.get(t, t)] = {"file": p["title"], "page": ii.get("descriptionurl", ""), "thumb": ii.get("thumburl", ""), "artist": clean("Artist")[:200],
                                 "license": clean("LicenseShortName"), "license_url": m.get("LicenseUrl", {}).get("value", ""), "restrictions": clean("Restrictions")}
    time.sleep(1.5)
out = []
for m in M:
    x = meta.get(m["qid"])
    if not x or not x["thumb"] or not x["license"]: print("skip", m["label"], x and x["license"]); continue
    slug = re.sub(r"[^a-z0-9]+", "-", m["label"].lower()).strip("-")
    dst = f"img/museums/{slug}.webp"
    if not os.path.exists(dst):
        raw = urllib.request.urlopen(urllib.request.Request(x["thumb"], headers={"User-Agent": UA["User-Agent"]}), timeout=60).read()
        im = Image.open(io.BytesIO(raw)).convert("RGB"); im.thumbnail((1600, 1200), Image.LANCZOS); im.save(dst, "WEBP", quality=80, method=6)
        time.sleep(1)
    out.append({"qid": m["qid"], "slug": slug, **x})
json.dump(out, open("data/museum_photos.json", "w", encoding="utf-8"), ensure_ascii=False, indent=1)
for o in out: print(o["slug"], "|", o["artist"][:50], "|", o["license"], "|", o["restrictions"][:40])
