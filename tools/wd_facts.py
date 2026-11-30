"""Facts for each type from the Wikidata Query Service (CC0) -> data/wd/facts.json.
Quantities are read normalized (SI: metres, kilograms, metres per second); every value keeps its statement's
qualifiers that tell a variant apart (P642 of, P1013 criterion, P518 applies to part, P1480 sourcing circumstances)."""
import json, time, urllib.parse, urllib.request
UA = {"User-Agent": "OpenHangarBuilder/1.0 (public non-commercial aircraft gallery; https://github.com/jcali0351/open-hangar)", "Accept": "application/sparql-results+json"}
Q = json.load(open("data/wd/qids.json", encoding="utf-8"))
VALS = " ".join("wd:" + q for q in Q.values())
def run(body):
    q = "SELECT * WHERE { VALUES ?item { %s } %s }" % (VALS, body)
    for i in range(8):
        try:
            return json.load(urllib.request.urlopen(urllib.request.Request("https://query.wikidata.org/sparql", data=urllib.parse.urlencode({"query": q}).encode(), headers={**UA, "Content-Type": "application/x-www-form-urlencoded"}), timeout=90))["results"]["bindings"]
        except urllib.error.HTTPError as e:
            print(e.code, e.read()[:800])
            if e.code in (429, 500, 502, 503, 504): time.sleep(15 * (i + 1)); continue
            raise
        except OSError as e:                      # timeouts and dropped connections: wait and try again
            print("retry:", e); time.sleep(15 * (i + 1))
    raise RuntimeError("the Query Service kept failing")
LBL = 'SERVICE wikibase:label { bd:serviceParam wikibase:language "en". }'
facts = {q: {"qid": q, "title": t} for t, q in Q.items()}
def qid(b, k): return b[k]["value"].rsplit("/", 1)[1] if k in b else None
def add(q, key, val): facts[q].setdefault(key, []).append(val)
# items (with labels)
for prop, key in [("P176", "manufacturer"), ("P495", "country"), ("P279", "subclass"), ("P31", "instance"), ("P137", "operator")]:
    for b in run(f"?item p:{prop} ?st . ?st ps:{prop} ?v . ?st wikibase:rank ?rank . FILTER(?rank != wikibase:DeprecatedRank) {LBL}"):
        add(qid(b, "item"), key, {"id": qid(b, "v"), "label": ""})
    time.sleep(1)
# engines with how many
for b in run(f"?item p:P516 ?st . ?st ps:P516 ?v . OPTIONAL {{ ?st pq:P1114 ?n }} {LBL}"):
    add(qid(b, "item"), "engine", {"id": qid(b, "v"), "label": "", "count": b.get("n", {}).get("value")})
time.sleep(1)
# dates
for prop, key in [("P606", "first_flight"), ("P729", "service_entry"), ("P730", "service_retirement"), ("P571", "inception")]:
    for b in run(f"?item p:{prop} ?st . ?st psv:{prop} ?vn . ?vn wikibase:timeValue ?v ; wikibase:timePrecision ?prec . ?st wikibase:rank ?rank . FILTER(?rank != wikibase:DeprecatedRank)"):
        add(qid(b, "item"), key, {"v": b["v"]["value"][:10], "prec": int(b["prec"]["value"]), "rank": b["rank"]["value"].rsplit("#", 1)[1]})
    time.sleep(1)
# quantities, normalized, with variant qualifiers
QUAL = "OPTIONAL { ?st pq:P642 ?of } OPTIONAL { ?st pq:P1013 ?crit } OPTIONAL { ?st pq:P518 ?part } OPTIONAL { ?st pq:P585 ?when }"
for prop, key in [("P2043", "length"), ("P2050", "wingspan"), ("P2048", "height"), ("P2067", "mass"), ("P2052", "speed"), ("P2073", "range"),
                  ("P2254", "ceiling"), ("P1092", "produced"), ("P1083", "capacity"), ("P1029", "crew_q"), ("P2046", "wing_area"), ("P2109", "power")]:
    rows = run(f"?item p:{prop} ?st . ?st wikibase:rank ?rank . FILTER(?rank != wikibase:DeprecatedRank) "
               f"OPTIONAL {{ ?st psn:{prop}/wikibase:quantityAmount ?n . ?st psn:{prop}/wikibase:quantityUnit ?nu }} "
               f"OPTIONAL {{ ?st ps:{prop} ?raw }} {QUAL} {LBL}")
    for b in rows:
        add(qid(b, "item"), key, {"n": float(b["n"]["value"]) if "n" in b else (float(b["raw"]["value"]) if "raw" in b and b["raw"].get("datatype", "").endswith("decimal") else None),
                                  "unit": b.get("nu", {}).get("value", "").rsplit("/", 1)[-1], "rank": b["rank"]["value"].rsplit("#", 1)[1],
                                  "of": qid(b, "of") or "", "crit": qid(b, "crit") or "", "part": qid(b, "part") or "",
                                  "when": b.get("when", {}).get("value", "")[:10]})
    time.sleep(1)
# English label, description
for b in run("?item rdfs:label ?l . FILTER(lang(?l)='en') OPTIONAL { ?item schema:description ?d . FILTER(lang(?d)='en') }"):
    facts[qid(b, "item")]["label"] = b["l"]["value"]; facts[qid(b, "item")]["desc"] = b.get("d", {}).get("value", "")
# labels of every linked item
ids = set()
for f in facts.values():
    for k, vs in f.items():
        if isinstance(vs, list):
            for v in vs:
                for kk in ("id", "of", "crit", "part"):
                    if isinstance(v, dict) and v.get(kk): ids.add(v[kk])
ids = sorted(ids); labels = {}
for i in range(0, len(ids), 200):
    q = "SELECT ?x ?l ?d WHERE { VALUES ?x { %s } ?x rdfs:label ?l FILTER(lang(?l)='en') OPTIONAL { ?x schema:description ?d FILTER(lang(?d)='en') } }" % " ".join("wd:" + x for x in ids[i:i+200])
    for attempt in range(6):
        try:
            r = json.load(urllib.request.urlopen(urllib.request.Request("https://query.wikidata.org/sparql", data=urllib.parse.urlencode({"query": q}).encode(), headers={**UA, "Content-Type": "application/x-www-form-urlencoded"}), timeout=120)); break
        except (urllib.error.HTTPError, OSError) as e:
            print("retry labels:", e); time.sleep(15 * (attempt + 1))
    for b in r["results"]["bindings"]: labels[qid(b, "x")] = {"label": b["l"]["value"], "desc": b.get("d", {}).get("value", "")}
    time.sleep(1)
json.dump(labels, open("data/wd/labels.json", "w", encoding="utf-8"), ensure_ascii=False, indent=1)
json.dump(facts, open("data/wd/facts.json", "w", encoding="utf-8"), ensure_ascii=False, indent=1)
print(len(facts), "types")
