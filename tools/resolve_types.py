"""Find the Wikidata item for each aircraft type name (first search hit whose description mentions aircraft)."""
import json, sys, urllib.parse, urllib.request
UA = {"User-Agent": "OpenHangarBuilder/1.0 (public non-commercial aircraft gallery)"}
NAMES = sys.argv[1:] or [l.strip() for l in open("data/type_names.txt", encoding="utf-8") if l.strip()]
out = {}
for n in NAMES:
    u = "https://www.wikidata.org/w/api.php?" + urllib.parse.urlencode({"action": "wbsearchentities", "search": n, "language": "en", "type": "item", "limit": 6, "format": "json"})
    hits = json.load(urllib.request.urlopen(urllib.request.Request(u, headers=UA), timeout=20)).get("search", [])
    print(n, "=>", " | ".join(f'{h["id"]} {h.get("label")}: {h.get("description","")[:60]}' for h in hits[:4]))
