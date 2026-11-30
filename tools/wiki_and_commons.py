"""1) The English Wikipedia lead of each type (CC BY-SA 4.0, credited on the page) -> data/wd/wiki.json
   2) Each photo's author, license and description re-read from Wikimedia Commons -> data/commons.json"""
import json, time, urllib.parse, urllib.request, re, html
UA = {"User-Agent": "OpenHangarBuilder/1.0 (public non-commercial aircraft gallery; https://github.com/jcali0351/open-hangar)"}
def get(url):
    for i in range(6):
        try: return json.load(urllib.request.urlopen(urllib.request.Request(url, headers=UA), timeout=40))
        except urllib.error.HTTPError as e:
            if e.code in (429, 500, 502, 503): time.sleep(10 * (i + 1)); continue
            raise
F = json.load(open("data/wd/facts.json", encoding="utf-8"))
titles = [f["title"] for f in F.values()]
wiki = {}
for i in range(0, len(titles), 20):
    r = get("https://en.wikipedia.org/w/api.php?" + urllib.parse.urlencode({"action": "query", "prop": "extracts|info", "exintro": 1, "explaintext": 1, "inprop": "url", "redirects": 1, "titles": "|".join(titles[i:i+20]), "format": "json", "formatversion": 2}))
    for p in r["query"]["pages"]:
        wiki[p["title"]] = {"extract": p.get("extract", ""), "url": p.get("fullurl", ""), "revid": p.get("lastrevid")}
    time.sleep(1.5)
json.dump(wiki, open("data/wd/wiki.json", "w", encoding="utf-8"), ensure_ascii=False, indent=1)
print("wiki", len(wiki), "missing", [t for t in titles if t not in wiki])
P = json.load(open("data/photos.json", encoding="utf-8"))
files = {urllib.parse.unquote(p["url"].split("/wiki/", 1)[1]).replace("_", " "): p["id"] for p in P}
out = {}
names = list(files)
for i in range(0, len(names), 40):
    r = get("https://commons.wikimedia.org/w/api.php?" + urllib.parse.urlencode({"action": "query", "prop": "imageinfo", "iiprop": "extmetadata|url", "iiextmetadatafilter": "Artist|LicenseShortName|LicenseUrl|ImageDescription|Credit|DateTimeOriginal|Restrictions|UsageTerms|AttributionRequired", "titles": "|".join(names[i:i+40]), "format": "json", "formatversion": 2, "redirects": 1}))
    norm = {n["to"]: n["from"] for n in r["query"].get("normalized", [])}
    for p in r["query"]["pages"]:
        t = norm.get(p["title"], p["title"])
        m = (p.get("imageinfo") or [{}])[0].get("extmetadata", {})
        val = lambda k: re.sub(r"\s+", " ", html.unescape(re.sub(r"<[^>]+>", " ", m.get(k, {}).get("value", "")))).strip()
        out[files.get(t) or files.get(p["title"]) or p["title"]] = {"title": p["title"], "missing": "missing" in p, "artist": val("Artist"), "license": val("LicenseShortName"), "license_url": m.get("LicenseUrl", {}).get("value", ""),
            "desc": val("ImageDescription")[:600], "date": val("DateTimeOriginal")[:40], "restrictions": val("Restrictions"), "credit": val("Credit")[:300]}
    time.sleep(1.5)
json.dump(out, open("data/commons.json", "w", encoding="utf-8"), ensure_ascii=False, indent=1)
bad = [(k, v["license"]) for k, v in out.items() if v["missing"] or not v["license"]]
print("commons", len(out), "of", len(P), "problems", bad)
