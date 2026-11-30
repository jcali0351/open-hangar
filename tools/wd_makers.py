"""Primary manufacturer of each type (data/makers_pick.json, chosen from the type's Wikidata P176 list), those
companies' facts from Wikidata (CC0), and the Wikipedia leads of manufacturers and museums -> data/wd/makers.json,
data/wd/wiki2.json"""
import json, time, urllib.parse
from wd_query import sparql, qid, val, get
F = json.load(open("data/wd/facts.json", encoding="utf-8")); L = json.load(open("data/wd/labels.json", encoding="utf-8"))
# the type's own name says who built it; otherwise the first company Wikidata lists (places and unlabelled items skipped)
PREFER = {"Concorde": ["Aérospatiale", "British Aircraft Corporation"], "Lockheed Martin F-22 Raptor": ["Lockheed Martin Aeronautics"],
          "Boeing 737 Next Generation": ["Boeing Commercial Airplanes"], "Lockheed Martin F-35 Lightning II": ["Lockheed Martin Aeronautics"],
          "General Dynamics F-16 Fighting Falcon": ["General Dynamics"], "Boeing AH-64 Apache": ["Hughes Helicopters"],
          "Boeing CH-47 Chinook": ["Boeing"], "Boeing F/A-18E/F Super Hornet": ["Boeing Defense, Space & Security"],
          "McDonnell Douglas F/A-18 Hornet": ["McDonnell Douglas"], "McDonnell Douglas F-15 Eagle": ["McDonnell Douglas"],
          "Boeing C-17 Globemaster III": ["McDonnell Douglas"], "Rockwell B-1 Lancer": ["Rockwell International"], "Avro Vulcan": ["Avro"],
          "Northrop B-2 Spirit": ["Northrop"], "Eurocopter EC145": ["Airbus Helicopters"], "Hawker Hurricane": ["Hawker Aircraft"],
          "Republic P-47 Thunderbolt": ["Republic Aviation Corporation"], "Vought F4U Corsair": ["Vought"], "Lockheed C-130 Hercules": ["Lockheed Corporation"],
          "Boeing E-3 Sentry": ["Boeing Defense, Space & Security"], "Sukhoi Su-27": ["Sukhoi"], "Airbus A220": ["Bombardier Aerospace", "Airbus Canada"],
          "British Aerospace 146": ["British Aerospace"]}
BAD = ("state of", "city", "county", "commune", "municipality", "capital", "town", "region", "prefecture")
pick = {}
for f in F.values():
    makers = [(m["id"], L.get(m["id"], {}).get("label", ""), L.get(m["id"], {}).get("desc", "")) for m in f.get("manufacturer", [])]
    makers = [m for m in makers if m[1] and not any(b in m[2].lower() for b in BAD)]
    want = PREFER.get(f["title"])
    chosen = [m for m in makers if want and m[1] in want] or makers[:1]
    pick[f["title"]] = [{"id": m[0], "label": m[1]} for m in chosen]
json.dump(pick, open("data/makers_pick.json", "w", encoding="utf-8"), ensure_ascii=False, indent=1)
ids = sorted({m["id"] for v in pick.values() for m in v})
rows = sparql("SELECT ?m ?mLabel ?desc ?countryLabel ?inception ?dissolved ?hqLabel ?web ?article WHERE { VALUES ?m { %s } "
              "OPTIONAL { ?m wdt:P17 ?country } OPTIONAL { ?m wdt:P571 ?inception } OPTIONAL { ?m wdt:P576 ?dissolved } OPTIONAL { ?m wdt:P159 ?hq } "
              "OPTIONAL { ?m wdt:P856 ?web } OPTIONAL { ?m schema:description ?desc FILTER(lang(?desc)='en') } "
              "OPTIONAL { ?article schema:about ?m ; schema:isPartOf <https://en.wikipedia.org/> } "
              "SERVICE wikibase:label { bd:serviceParam wikibase:language 'en'. } }" % " ".join("wd:" + i for i in ids))
makers = {}
for b in rows:
    q = qid(b, "m"); m = makers.setdefault(q, {"qid": q, "label": val(b, "mLabel"), "desc": val(b, "desc"), "country": [], "inception": [], "dissolved": [], "hq": [], "website": [], "article": val(b, "article")})
    for k, src in (("country", "countryLabel"), ("inception", "inception"), ("dissolved", "dissolved"), ("hq", "hqLabel"), ("website", "web")):
        v = val(b, src)[:10] if k in ("inception", "dissolved") else val(b, src)
        if v and v not in m[k]: m[k].append(v)
json.dump(makers, open("data/wd/makers.json", "w", encoding="utf-8"), ensure_ascii=False, indent=1)
# Wikipedia leads for manufacturers and museums
titles = [urllib.parse.unquote(m["article"].rsplit("/wiki/", 1)[1]).replace("_", " ") for m in makers.values() if m["article"]]
titles += [urllib.parse.unquote(m["article"].rsplit("/wiki/", 1)[1]).replace("_", " ") for m in json.load(open("data/wd/museums.json", encoding="utf-8"))]
wiki = {}
for i in range(0, len(titles), 20):
    r = get("https://en.wikipedia.org/w/api.php?" + urllib.parse.urlencode({"action": "query", "prop": "extracts|info", "exintro": 1, "explaintext": 1, "inprop": "url", "titles": "|".join(titles[i:i+20]), "format": "json", "formatversion": 2}))
    for p in r["query"]["pages"]: wiki[p["title"]] = {"extract": p.get("extract", ""), "url": p.get("fullurl", "")}
    time.sleep(1.5)
json.dump(wiki, open("data/wd/wiki2.json", "w", encoding="utf-8"), ensure_ascii=False, indent=1)
for t, v in pick.items(): print(t, "->", [m["label"] for m in v])
print(len(makers), "manufacturers;", len(wiki), "leads")
