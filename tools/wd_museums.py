"""Aviation museums from Wikidata (CC0): the best-known ones (most Wikipedia languages) that have a picture and a
website -> data/wd/museums.json. Their pictures are checked on Commons later (tools/museum_photos.py)."""
import json
from wd_query import sparql, qid, val
rows = sparql("""
SELECT ?m ?mLabel ?desc ?countryLabel ?placeLabel ?inception ?web ?img ?article ?links ?visitors WHERE {
  ?m wdt:P31/wdt:P279* wd:Q4828724 ; wdt:P18 ?img ; wikibase:sitelinks ?links .
  ?article schema:about ?m ; schema:isPartOf <https://en.wikipedia.org/> .
  OPTIONAL { ?m wdt:P17 ?country } OPTIONAL { ?m wdt:P131 ?place } OPTIONAL { ?m wdt:P571 ?inception } OPTIONAL { ?m wdt:P856 ?web }
  OPTIONAL { ?m schema:description ?desc FILTER(lang(?desc)='en') }
  FILTER(?links >= 8)
  SERVICE wikibase:label { bd:serviceParam wikibase:language "en". }
} ORDER BY DESC(?links) LIMIT 120""")
out = {}
for b in rows:
    q = qid(b, "m")
    m = out.setdefault(q, {"qid": q, "label": val(b, "mLabel"), "desc": val(b, "desc"), "country": val(b, "countryLabel"), "place": val(b, "placeLabel"),
                           "inception": val(b, "inception")[:10], "website": val(b, "web"), "image": val(b, "img"), "article": val(b, "article"), "links": int(val(b, "links") or 0)})
    if not m["website"] and val(b, "web"): m["website"] = val(b, "web")
json.dump(list(out.values()), open("data/wd/museums.json", "w", encoding="utf-8"), ensure_ascii=False, indent=1)
for m in out.values(): print(m["links"], m["qid"], m["label"], "|", m["place"], m["country"], "|", m["website"][:50])
