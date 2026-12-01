"""Credits for the World Aircraft Catalogue's pictures, read from Wikimedia Commons: each P18 file's author and licence
and a 500 px thumbnail address. Files whose licence isn't free (never on Commons, but checked) or that can't be read
lose their picture. Updates data/world/aircraft.json in place: "t" (picture path after .../wikipedia/commons/: a 500 px thumb/..., or the file itself when it is smaller), "a"
(author), "l" (licence).   python tools/world_photos.py"""
import html, json, re, time, urllib.parse, urllib.request
UA = {"User-Agent": "OpenHangarBuilder/1.0 (public non-commercial aircraft gallery; https://github.com/jcali0351/open-hangar)"}
FREE = re.compile(r"^(cc0|cc[- ]?zero|public domain|pd\b|pd-|cc by(-sa)?( \d\.\d)?|attribution|copyrighted free use|no restrictions|gfdl|fal|free art|ogl|kogl|pdm|gpl)", re.I)
NOT_FREE = re.compile(r"\b(nc|nd)\b|non-?commercial|no ?deriv|fair use", re.I)
PRE = "https://upload.wikimedia.org/wikipedia/commons/thumb/"

def get(url):
    for i in range(6):
        try: return json.load(urllib.request.urlopen(urllib.request.Request(url, headers=UA), timeout=60))
        except Exception as e:
            print("retry", e); time.sleep(10 * (i + 1))
    return None
clean = lambda v: re.sub(r"\s+", " ", html.unescape(re.sub(r"<[^>]+>", " ", v or ""))).strip()

D = json.load(open("data/world/aircraft.json", encoding="utf-8"))
need = sorted({r["i"] for r in D if r.get("i") and not r.get("t")})
meta = {}
for n in range(0, len(need), 50):
    r = get("https://commons.wikimedia.org/w/api.php?" + urllib.parse.urlencode({"action": "query", "prop": "imageinfo", "iiprop": "extmetadata|url", "iiurlwidth": 500,
        "iiextmetadatafilter": "Artist|LicenseShortName", "titles": "|".join("File:" + x for x in need[n:n + 50]), "format": "json", "formatversion": 2, "redirects": 1}))
    if not r: continue
    back = {x["to"]: x["from"] for x in r["query"].get("normalized", []) + r["query"].get("redirects", [])}
    for p in r["query"]["pages"]:
        if p.get("missing") or not p.get("imageinfo"): continue
        ii = p["imageinfo"][0]; m = ii.get("extmetadata", {})
        name = back.get(p["title"], p["title"])[5:]
        meta[name] = {"t": re.sub(r"^https://(thumb|upload)\.wikimedia\.org/wikipedia/commons/", "", (ii.get("thumburl") or "").split("?")[0]), "a": clean(m.get("Artist", {}).get("value"))[:80], "l": clean(m.get("LicenseShortName", {}).get("value"))[:40]}
    if n % 1000 == 0: print(n, "/", len(need), flush=True)
    time.sleep(0.6)
kept = dropped = 0
for r in D:
    if not r.get("i") or r.get("t"): continue
    m = meta.get(r["i"]) or meta.get(r["i"].replace("_", " "))
    if m and re.match(r"(thumb/)?[0-9a-f]/[0-9a-f]{2}/", m["t"]) and FREE.search(m["l"]) and not NOT_FREE.search(m["l"]):
        r.update(m); kept += 1
    else:
        r.pop("i"); dropped += 1
json.dump(D, open("data/world/aircraft.json", "w", encoding="utf-8"), ensure_ascii=False, separators=(",", ":"))
print("pictures credited:", kept, "dropped:", dropped)
