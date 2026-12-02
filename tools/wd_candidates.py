"""More aircraft types from Wikidata (CC0): aircraft models and families that have an English Wikipedia article, a
picture on Commons and articles in many languages (a fair sign of a well-known type). The best-known ones not already
in data/type_titles.txt are appended to it, and their Commons picture (P18) and category (P373) and ICAO type
designator (P5354) go to data/wd/candidates.json for tools/commons_photos.py and tools/build_records.py.

    python tools/wd_candidates.py [how many new types, default 250]"""
import json, os, sys, urllib.parse
from wd_query import sparql, qid

N = int(sys.argv[1]) if len(sys.argv) > 1 else 250
rows = sparql("""
SELECT ?item ?article ?links ?img ?cat ?icao WHERE {
  VALUES ?class { wd:Q15056995 wd:Q15056993 }
  ?item wdt:P31 ?class ; wikibase:sitelinks ?links ; wdt:P18 ?img .
  FILTER(?links >= 5)
  ?article schema:about ?item ; schema:isPartOf <https://en.wikipedia.org/> .
  OPTIONAL { ?item wdt:P373 ?cat }
  OPTIONAL { ?item wdt:P5354 ?icao }
}""")
by = {}
for b in rows:
    q = qid(b, "item")
    d = by.setdefault(q, {"qid": q, "title": urllib.parse.unquote(b["article"]["value"].rsplit("/wiki/", 1)[1]).replace("_", " "),
                          "links": int(b["links"]["value"]), "images": [], "category": "", "icao": []})
    img = urllib.parse.unquote(b["img"]["value"].rsplit("/", 1)[1]).replace("_", " ")
    if img not in d["images"]: d["images"].append(img)
    if b.get("cat"): d["category"] = b["cat"]["value"]
    if b.get("icao") and b["icao"]["value"] not in d["icao"]: d["icao"].append(b["icao"]["value"])
have = {l.strip() for l in open("data/type_titles.txt", encoding="utf-8") if l.strip()}
have_q = set(json.load(open("data/wd/qids.json", encoding="utf-8")).values())
SKIP_WORDS = ("spacecraft", "Space Shuttle", "airship", "balloon", "missile", "drone", "Zeppelin", "Wright Flyer")
pick = [d for d in sorted(by.values(), key=lambda d: -d["links"])
        if d["title"] not in have and d["qid"] not in have_q and not any(w.lower() in d["title"].lower() for w in SKIP_WORDS)][:N]
old = json.load(open("data/wd/candidates.json", encoding="utf-8")) if os.path.exists("data/wd/candidates.json") else {}
old.update({d["title"]: d for d in pick})   # earlier picks keep their ICAO codes and Commons details
json.dump(old, open("data/wd/candidates.json", "w", encoding="utf-8"), ensure_ascii=False, indent=1)
with open("data/type_titles.txt", "a", encoding="utf-8") as f:
    for d in pick: f.write(d["title"] + "\n")
print(len(by), "candidates;", len(pick), "new types added, from", pick[0]["title"], "to", pick[-1]["title"], f"({pick[-1]['links']} languages)")
