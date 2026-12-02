"""Photographs for the airports directory: each airport's picture on Wikidata (P18, matched by ICAO, IATA or FAA code),
else the free lead image of its English Wikipedia article; each file's author and licence are read from Wikimedia
Commons and only free licences are kept. Adds to every row of data/airports/<CC>.json:
  [14] picture path after https://upload.wikimedia.org/wikipedia/commons/ (a 500 px thumb), [15] "author, licence",
  [16] Commons file name. Airports with no photo get an aerial view drawn by hangar.js instead.
    python tools/airport_photos.py        (needs data/airports-wd-photos.json, written by the Wikidata step)"""
import glob, html, json, re, sys, time, urllib.parse, urllib.request
UA = {"User-Agent": "OpenHangarBuilder/1.0 (public non-commercial aircraft gallery; https://github.com/jcali0351/open-hangar)"}
FREE = re.compile(r"^(cc0|cc[- ]?zero|public domain|pd\b|pd-|cc by(-sa)?( \d\.\d)?|attribution|copyrighted free use|no restrictions|gfdl|fal|free art|ogl|kogl|pdm)", re.I)
NOT_FREE = re.compile(r"\b(nc|nd)\b|non-?commercial|no ?deriv|fair use", re.I)
def get(url):
    for i in range(6):
        try: return json.load(urllib.request.urlopen(urllib.request.Request(url, headers=UA), timeout=60))
        except Exception as e: print("retry", str(e)[:60], flush=True); time.sleep(10 * (i + 1))
    return None
clean = lambda v: re.sub(r"\s+", " ", html.unescape(re.sub(r"<[^>]+>", " ", v or ""))).strip()

WD = json.load(open("data/airports-wd-photos.json", encoding="utf-8"))
files = {f: json.load(open(f, encoding="utf-8")) for f in glob.glob("data/airports/*.json") if not f.endswith("index.json")}
pick = {}
for rows in files.values():
    for a in rows:
        h = WD.get("icao:" + a[0]) or (a[8] and WD.get("iata:" + a[8])) or WD.get("faa:" + a[0])
        if h: pick[a[0]] = h
# Wikipedia lead images for the rest
wiki = {}
for rows in files.values():
    for a in rows:
        if a[0] not in pick and a[13] and "en.wikipedia.org/wiki/" in a[13]:
            wiki[urllib.parse.unquote(a[13].split("/wiki/", 1)[1]).replace("_", " ")] = a[0]
titles = list(wiki)
print(len(pick), "from Wikidata;", len(titles), "Wikipedia articles to check", flush=True)
for n in range(0, len(titles), 50):
    r = get("https://en.wikipedia.org/w/api.php?" + urllib.parse.urlencode({"action": "query", "prop": "pageimages", "piprop": "name", "pilicense": "free",
            "titles": "|".join(titles[n:n + 50]), "redirects": 1, "format": "json", "formatversion": 2}))
    if not r: continue
    back = {}
    for x in r["query"].get("normalized", []) + r["query"].get("redirects", []): back[x["to"]] = back.get(x["from"], x["from"])
    for p in r["query"]["pages"]:
        t = back.get(p["title"], p["title"])
        if p.get("pageimage") and t in wiki: pick.setdefault(wiki[t], p["pageimage"].replace("_", " "))
    time.sleep(0.5)
print(len(pick), "airports with a candidate photo", flush=True)
# credits from Commons
names = sorted(set(pick.values())); meta = {}
for n in range(0, len(names), 50):
    r = get("https://commons.wikimedia.org/w/api.php?" + urllib.parse.urlencode({"action": "query", "prop": "imageinfo", "iiprop": "extmetadata|url|mime", "iiurlwidth": 500,
            "iiextmetadatafilter": "Artist|LicenseShortName", "titles": "|".join("File:" + x for x in names[n:n + 50]), "format": "json", "formatversion": 2, "redirects": 1}))
    if not r: continue
    back = {x["to"]: x["from"] for x in r["query"].get("normalized", []) + r["query"].get("redirects", [])}
    for p in r["query"]["pages"]:
        if p.get("missing") or not p.get("imageinfo"): continue
        ii = p["imageinfo"][0]; m = ii.get("extmetadata", {})
        meta[back.get(p["title"], p["title"])[5:]] = (re.sub(r"^https://(thumb|upload)\.wikimedia\.org/wikipedia/commons/", "", (ii.get("thumburl") or "").split("?")[0]),
            clean(m.get("Artist", {}).get("value"))[:70] or "Wikimedia Commons", clean(m.get("LicenseShortName", {}).get("value"))[:30], ii.get("mime", ""))
    if n % 2000 == 0: print(n, "/", len(names), flush=True)
    time.sleep(0.5)
kept = 0
for f, rows in files.items():
    for a in rows:
        del a[14:]
        m = meta.get(pick.get(a[0], ""))
        if m and re.match(r"(thumb/)?[0-9a-f]/[0-9a-f]{2}/", m[0]) and FREE.search(m[2]) and not NOT_FREE.search(m[2]) and m[3] in ("image/jpeg", "image/png", "image/webp", "image/gif"):
            a += [m[0], m[1] + ", " + m[2], pick[a[0]]]; kept += 1
    open(f, "w", encoding="utf-8").write(json.dumps(rows, ensure_ascii=False, separators=(",", ":")))
print(kept, "airports with a credited photo")
