"""Pull the aircraft types' facts from Wikidata (CC0) by English Wikipedia title, in batches of 50.
Writes data/wd/types.raw.json (entities) and data/wd/labels.json (labels of linked items)."""
import json, os, time, urllib.parse, urllib.request
UA = {"User-Agent": "OpenHangarBuilder/1.0 (public non-commercial aircraft gallery; https://github.com/jcali0351/open-hangar)"}
API = "https://www.wikidata.org/w/api.php?"
def get(params):
    for i in range(6):
        try:
            return json.load(urllib.request.urlopen(urllib.request.Request(API + urllib.parse.urlencode(params), headers=UA), timeout=60))
        except urllib.error.HTTPError as e:
            if e.code == 429: time.sleep(10 * (i + 1)); continue
            raise
titles = [l.split("|")[0].strip() for l in open("data/type_titles.txt", encoding="utf-8") if l.strip()]
ents = {}
for i in range(0, len(titles), 50):
    r = get({"action": "wbgetentities", "sites": "enwiki", "titles": "|".join(titles[i:i+50]), "props": "labels|descriptions|claims|sitelinks", "languages": "en", "sitefilter": "enwiki", "normalize": 1, "redirects": "yes", "format": "json"})
    for k, e in r["entities"].items():
        if k.startswith("Q"): ents[e["sitelinks"]["enwiki"]["title"]] = e
        else: print("MISSING", e.get("title"))
    time.sleep(2)
os.makedirs("data/wd", exist_ok=True)
json.dump(ents, open("data/wd/types.raw.json", "w", encoding="utf-8"), ensure_ascii=False)
# labels of linked items (manufacturers, countries, engines, units, roles)
need = set()
for e in ents.values():
    for p in ("P176", "P495", "P516", "P31", "P366", "P137", "P279"):
        for c in e["claims"].get(p, []):
            v = c["mainsnak"].get("datavalue", {}).get("value")
            if isinstance(v, dict) and "id" in v: need.add(v["id"])
    for c in sum(e["claims"].values(), []):
        v = c["mainsnak"].get("datavalue", {}).get("value")
        if isinstance(v, dict) and "unit" in v and "Q" in v["unit"]: need.add(v["unit"].rsplit("/", 1)[1])
labels = {}
need = sorted(need)
for i in range(0, len(need), 50):
    r = get({"action": "wbgetentities", "ids": "|".join(need[i:i+50]), "props": "labels|descriptions|claims|sitelinks", "languages": "en", "sitefilter": "enwiki", "format": "json"})
    for k, e in r["entities"].items():
        labels[k] = {"label": e.get("labels", {}).get("en", {}).get("value", ""), "desc": e.get("descriptions", {}).get("en", {}).get("value", ""),
                     "enwiki": e.get("sitelinks", {}).get("enwiki", {}).get("title", ""), "claims": {p: e["claims"][p] for p in ("P17", "P571", "P159", "P856", "P18", "P154", "P452") if p in e.get("claims", {})}}
    time.sleep(2)
json.dump(labels, open("data/wd/labels.json", "w", encoding="utf-8"), ensure_ascii=False)
print(len(ents), "types", len(labels), "linked items")
