"""Resolve the type titles (data/type_titles.txt) to Wikidata items through the Query Service -> data/wd/qids.json."""
import json, os, urllib.parse, urllib.request
UA = {"User-Agent": "OpenHangarBuilder/1.0 (public non-commercial aircraft gallery; https://github.com/jcali0351/open-hangar)", "Accept": "application/sparql-results+json"}
titles = [l.strip() for l in open("data/type_titles.txt", encoding="utf-8") if l.strip()]
vals = " ".join("<https://en.wikipedia.org/wiki/" + urllib.parse.quote(t.replace(" ", "_"), safe="/()-_.,") + ">" for t in titles)
q = "SELECT ?a ?item WHERE { VALUES ?a { %s } ?a schema:about ?item . }" % vals
r = json.load(urllib.request.urlopen(urllib.request.Request("https://query.wikidata.org/sparql", data=urllib.parse.urlencode({"query": q, "format": "json"}).encode(), headers={**UA, "Content-Type": "application/x-www-form-urlencoded"}), timeout=60))
m = {urllib.parse.unquote(b["a"]["value"].rsplit("/wiki/", 1)[1]).replace("_", " "): b["item"]["value"].rsplit("/", 1)[1] for b in r["results"]["bindings"]}
os.makedirs("data/wd", exist_ok=True)
json.dump(m, open("data/wd/qids.json", "w", encoding="utf-8"), indent=1)
print(len(m), "of", len(titles)); print("missing:", [t for t in titles if t not in m])
