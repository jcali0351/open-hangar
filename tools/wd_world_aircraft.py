"""The World Aircraft Catalogue: every aircraft model and aircraft family in Wikidata (CC0), about 13,000 types from every
country and era, with maker, country, first flight, use, number built, ICAO designator, English Wikipedia article and the
Commons picture (P18). Photos are credited from Commons itself (author and licence, read by tools/world_photos.py).
-> data/world/aircraft.json (compact; read by the "World aircraft" page from raw.githubusercontent.com).

    python tools/wd_world_aircraft.py"""
import json, os, re, sys, time, urllib.parse
sys.path.insert(0, os.path.dirname(__file__))
from wd_query import sparql, qid

CLASSES = "wd:Q15056995 wd:Q15056993"            # aircraft model, aircraft family
cat = {}

def q(body, label=""):
    for part in ("wd:Q15056995", "wd:Q15056993"):
        rows = sparql("SELECT * WHERE { ?item wdt:P31 %s . %s }" % (part, body))
        print(label or body[:50], part, len(rows), flush=True)
        yield from rows
        time.sleep(2)

def ent(b, k): return qid(b, k)
def short(u): return urllib.parse.unquote(u.rsplit("/", 1)[1]).replace("_", " ")

for b in q('?item wikibase:sitelinks ?links . OPTIONAL { ?item rdfs:label ?l FILTER(lang(?l)="en") } '
           'OPTIONAL { ?item schema:description ?d FILTER(lang(?d)="en") }', "labels"):
    i = ent(b, "item"); c = cat.setdefault(i, {"q": i})
    c["n"] = b.get("l", {}).get("value", c.get("n", "")); c["d"] = b.get("d", {}).get("value", c.get("d", "")); c["k"] = int(b["links"]["value"])
for b in q('?a schema:about ?item ; schema:isPartOf <https://en.wikipedia.org/> .', "enwiki"):
    cat[ent(b, "item")]["w"] = short(b["a"]["value"])
for b in q("?item wdt:P18 ?img .", "pictures"):
    cat[ent(b, "item")].setdefault("i", short(b["img"]["value"]))
for b in q("?item wdt:P5354 ?x .", "icao"):
    cat[ent(b, "item")].setdefault("icao", b["x"]["value"])
for b in q("?item wdt:P1092 ?x .", "built"):
    try: cat[ent(b, "item")]["b"] = max(cat[ent(b, "item")].get("b", 0), int(float(b["x"]["value"])))
    except ValueError: pass
for prop, key in (("P606", "f"), ("P571", "inc"), ("P729", "svc")):
    for b in q("?item wdt:%s ?x ." % prop, key):
        y = re.match(r"-?\d{1,4}", b["x"]["value"].lstrip("+"))
        if y and 1780 < int(y.group()) < 2100:
            c = cat[ent(b, "item")]; c[key] = min(c.get(key, 9999), int(y.group()))
# linked items: maker, country, use, class
links = {}
for prop, key in (("P176", "m"), ("P495", "c"), ("P366", "u"), ("P279", "s")):
    for b in q("?item wdt:%s ?x ." % prop, key):
        v = ent(b, "x")
        if v: cat[ent(b, "item")].setdefault(key, []); (v not in cat[ent(b, "item")][key]) and cat[ent(b, "item")][key].append(v); links[v] = ""
ids = sorted(links)
for n in range(0, len(ids), 300):
    rows = sparql('SELECT ?x ?l WHERE { VALUES ?x { %s } ?x rdfs:label ?l FILTER(lang(?l)="en") }' % " ".join("wd:" + x for x in ids[n:n + 300]))
    for b in rows: links[ent(b, "x")] = b["l"]["value"]
    time.sleep(1)

ROLE = [("Airliners", r"airliner|passenger|wide-body|narrow-body|regional jet|commuter"), ("Helicopters", r"helicopter|rotorcraft|autogyro|gyroplane|tiltrotor"),
        ("Fighters and attack", r"fighter|interceptor|attack|strike|ground-attack|dive bomber|close air support"), ("Bombers", r"bomber"),
        ("Transport and cargo", r"transport|cargo|freighter|airlift|tanker"), ("Trainers", r"trainer|training"),
        ("Reconnaissance and patrol", r"reconnaissance|surveillance|patrol|observation|maritime|early warning|awacs|electronic"),
        ("Gliders and sailplanes", r"glider|sailplane|motor glider"), ("Unmanned", r"unmanned|drone|uav|remotely piloted|target"),
        ("Lighter than air", r"airship|balloon|blimp|zeppelin|aerostat"), ("Business jets", r"business jet|business aircraft|executive"),
        ("Light and sport", r"light aircraft|ultralight|homebuilt|kit|sport|aerobatic|utility|general aviation|touring|agricultural|light-sport|microlight"),
        ("Seaplanes and flying boats", r"flying boat|seaplane|floatplane|amphibi"), ("Experimental", r"experimental|prototype|research|demonstrator|x-plane")]

out = []
for c in cat.values():
    if not c.get("n") or re.fullmatch(r"Q\d+", c["n"]): continue
    words = " ".join([c.get("d", "")] + [links.get(x, "") for x in c.get("u", []) + c.get("s", [])]).lower()
    role = next((r for r, rx in ROLE if re.search(rx, words)), "Other")
    year = c.get("f") or c.get("inc") or c.get("svc")
    r = {"q": c["q"], "n": c["n"], "d": c.get("d", "")[:140], "r": role, "k": c.get("k", 0)}
    if year and year < 9999: r["y"] = year
    if c.get("m"): r["m"] = [links[x] for x in c["m"] if links.get(x)][:3]
    if c.get("c"): r["c"] = [links[x] for x in c["c"] if links.get(x)][:2]
    for k in ("w", "i", "icao", "b"):
        if c.get(k): r[k] = c[k]
    out.append(r)
out.sort(key=lambda r: (-r["k"], r["n"]))
os.makedirs("data/world", exist_ok=True)
json.dump(out, open("data/world/aircraft.json", "w", encoding="utf-8"), ensure_ascii=False, separators=(",", ":"))
from collections import Counter
print(len(out), "aircraft;", sum(1 for r in out if r.get("i")), "with a picture;", sum(1 for r in out if r.get("w")), "with an English article")
print(Counter(r["r"] for r in out).most_common())
