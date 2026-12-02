"""Step 1: which Wikipedia articles go in which collection, and everything Wikipedia, Wikidata and Commons say about each.
Collections are built from Wikipedia categories (walked below) plus short hand-picked lists of article titles; nothing
is written by hand about any case. -> data/raw.json     python tools/gather.py"""
import json, re, sys, time
from concurrent.futures import ThreadPoolExecutor
sys.path.insert(0, "tools")
from wp import members, get, WP, COM

def walk(cat, depth, out, seen=None, skip=r"film|in popular culture|songs|novels|television|video games"):
    seen = seen if seen is not None else set()
    for m in members(cat):
        if m["ns"] == 14:
            if m["title"] not in seen and depth > 0 and not re.search(skip, m["title"], re.I): seen.add(m["title"]); walk(m["title"], depth - 1, out, seen, skip)
        else: out.setdefault(m["title"], cat[9:])
    return out

S = {}
S["cases"] = {}
SKIP = r"film|in popular culture|songs|novels|television|video games|Atmospheric ghost lights|Flying saucers|Roswell incident|Maury Island incident|Drone sightings"
for c, d in [("Category:UFO sightings", 3), ("Category:Alien abduction reports", 0), ("Category:UFO crashes", 0), ("Category:Collective UFO sightings", 0)]: walk(c, d, S["cases"], skip=SKIP)
for t in ["Hessdalen lights", "Brown Mountain lights", "Min Min light", "Paulding Light", "The Spooklight", "Longdendale lights", "Naga fireball", "Light of Saratoga",
          "Gurdon Light", "Maco light", "Martebo lights", "Paasselkä devils", "Roswell incident", "Maury Island incident", "Billy Meier", "USS Nimitz UFO incident",
          "Pentagon UFO videos", "Rendlesham Forest incident", "Westall UFO", "Kaikōura lights", "Foo fighter", "Ghost rockets", "Green fireballs", "Mystery airship",
          "2024 United States drone sightings", "2019–20 Colorado drone sightings", "Flatwoods monster", "Kelly–Hopkinsville encounter", "Pascagoula incident"]:
    S["cases"].setdefault(t, "hand-picked")
S["investigations"] = {}
for c in ["Category:Government responses to UFOs", "Category:United States government responses to UFOs"]: walk(c, 0, S["investigations"])
for t in ["Project Sign", "Project Grudge", "Project Blue Book", "Robertson Panel", "Condon Committee", "Project Twinkle", "Advanced Aerospace Threat Identification Program",
          "Unidentified Aerial Phenomena Task Force", "All-domain Anomaly Resolution Office", "UFO Report (U.S. Intelligence)", "COMETA report", "The Galileo Project",
          "Identification studies of UFOs", "Project Magnet (Canada)", "Flying Saucer Working Party", "Project Condign", "GEIPAN", "Interplanetary Phenomenon Unit",
          "Aligned, Multiple-transient Events in the First Palomar Sky Survey", "Unidentified Anomalous Phenomena Disclosure Act", "Project Mogul", "Project Moon Dust", "Majestic 12",
          "Brookings Report", "2022 United States Congress hearings on UFOs", "NASA Unidentified Anomalous Phenomena Independent Study Team"]:
    S["investigations"].setdefault(t, "hand-picked")
S["explanations"] = {t: "hand-picked" for t in [
    "Venus", "Ball lightning", "Lenticular cloud", "Sun dog", "Weather balloon", "Sky lantern", "Satellite flare", "Starlink", "Space debris", "Atmospheric entry",
    "Bolide", "Meteoroid", "Noctilucent cloud", "Fata Morgana (mirage)", "Mirage", "Will-o'-the-wisp", "Earthquake light", "Lens flare", "Pareidolia", "Autokinetic effect",
    "Unmanned aerial vehicle", "Lockheed U-2", "Lockheed A-12", "Lockheed SR-71 Blackbird", "Lockheed F-117 Nighthawk", "Northrop B-2 Spirit", "Searchlight", "Contrail",
    "Fallstreak hole", "Kite", "Balloon", "Chinese spy balloon incident", "Missile launch", "Rocket launch", "Sprite (lightning)", "St. Elmo's fire", "Aurora", "Light pillar",
    "Iridium satellite constellation", "Sleep paralysis", "Mass psychogenic illness", "Confirmation bias", "Hoax", "Psychosocial UFO hypothesis", "Plasma (physics)",
    "Corona discharge", "Bird migration", "Lenticular Reentry Vehicle", "Avrocar", "Project 1794", "Vought V-173", "Ghost rockets", "Foo fighter"]}
S["theories"] = walk("Category:UFO hypotheses", 0, {})
walk("Category:UFO conspiracy theories", 0, S["theories"])
for t in ["Extraterrestrial UFO hypothesis", "Interdimensional UFO hypothesis", "Psychosocial UFO hypothesis", "Cryptoterrestrial UFO hypothesis", "Time-traveler UFO hypothesis",
          "Demonic UFO hypothesis", "Space animal UFO hypothesis", "Thanatological UFO hypothesis", "UFO hypotheses", "Ancient astronauts", "UFO conspiracy theories",
          "Disclosure movement", "Secret space program", "Black Knight satellite conspiracy theory", "Space Brothers (myth)", "Cultural tracking", "Fermi paradox", "Zoo hypothesis",
          "Dark forest hypothesis", "Drake equation", "Rare Earth hypothesis", "Great Filter", "Kardashev scale", "Technosignature"]:
    S["theories"].setdefault(t, "hand-picked")
S["people"] = {}
for c in ["Category:Ufologists", "Category:UFO skeptics", "Category:People associated with ufology"]: walk(c, 0, S["people"])
for t in ["J. Allen Hynek", "Jacques Vallée", "Edward J. Ruppelt", "Donald Keyhoe", "Kenneth Arnold", "Carl Sagan", "James E. McDonald", "Stanton T. Friedman", "Philip J. Klass",
          "Donald Howard Menzel", "Edward Condon", "Avi Loeb", "David Fravor", "Ryan Graves (pilot)", "Luis Elizondo", "Christopher Mellon", "David Grusch", "Harry Reid",
          "Sean Kirkpatrick", "Leslie Kean", "George Adamski", "Betty and Barney Hill", "Travis Walton", "Bob Lazar", "Frank Scully", "Charles Fort", "Allan Hendry"]:
    S["people"].setdefault(t, "hand-picked")
S["organizations"] = walk("Category:UFO organizations", 0, {})
S["places"] = {t: "hand-picked" for t in [
    "Area 51", "Roswell, New Mexico", "Nevada State Route 375", "Rachel, Nevada", "Skinwalker Ranch", "Wright-Patterson Air Force Base", "Rendlesham Forest", "Hessdalen",
    "Bonnybridge", "Wycliffe Well", "Gilliland's Ranch", "International UFO Museum and Research Center", "Istanbul UFO Museum", "Ängelholm UFO memorial", "Marfa lights",
    "Pine Bush, New York", "Warminster", "Dugway Proving Ground", "Kecksburg, Pennsylvania", "Aurora, Texas", "Varginha", "Shag Harbour", "Exeter, New Hampshire",
    "Socorro, New Mexico", "Mount Shasta", "Sedona, Arizona", "San Luis Valley", "Puerto Rico Highway 303", "Groom Lake", "Holloman Air Force Base", "Malmstrom Air Force Base",
    "RAF Bentwaters", "RAF Woodbridge", "Kielce Bus Station", "Spaceship House", "Futuro"]}
S["topics"] = {t: "hand-picked" for t in [
    "Unidentified flying object", "Ufology", "Close encounter", "Flying saucer", "Black triangle (UFO)", "UFO flap", "Men in black", "Alien abduction", "Crop circle",
    "Cattle mutilation", "Grey alien", "Little green men", "Nordic aliens", "UFO sightings in outer space", "UFO photographs", "UFO reports and atomic sites",
    "UFO reports and disinformation", "United States UFO files", "Pentagon UFO videos", "USS Nimitz UFO incident", "2004 USS Nimitz UFO incident", "Tic Tac UFO", "Tractor beam",
    "Search for extraterrestrial intelligence", "Extraterrestrial life", "Wow! signal", "ʻOumuamua", "3I/ATLAS", "World UFO Day", "World Contact Day", "UFO religion",
    "Exopolitics", "Contactee", "Alien autopsy", "Hangar 18", "Atmospheric ghost lights", "Hynek's classification", "UFO conventions", "Unidentified anomalous phenomena",
    "List of reported UFO sightings", "List of investigations of UFOs by governments", "Public opinion on extraterrestrial life", "Xenoarchaeology", "Close Encounters of the Third Kind"]}
# a title belongs to the first collection that names it; people and organisations win over cases
ORDER = ["people", "organizations", "places", "explanations", "theories", "topics", "cases", "investigations"]
own = {}
for k in ORDER:
    for t in S[k]:
        if t.startswith("List of") and k != "topics": continue
        if re.search(r"Consolidated Appropriations Act|National Defense Authorization Act|^UFO conspiracy theories$", t) and k != "theories": continue
        own.setdefault(t, k)
print({k: sum(1 for v in own.values() if v == k) for k in ORDER}, flush=True)

# resolve redirects; drop missing pages
titles = list(own); info = {}
for n in range(0, len(titles), 40):
    r = get(WP, action="query", titles="|".join(titles[n:n + 40]), redirects=1, prop="pageprops|description|coordinates|pageimages|info",
            ppprop="wikibase_item", piprop="name", colimit="max")
    q = r.get("query", {}); rd = {x["from"]: x["to"] for x in q.get("redirects", []) + q.get("normalized", [])}
    pages = {p["title"]: p for p in q.get("pages", [])}
    for t in titles[n:n + 40]:
        to = t
        while to in rd: to = rd[to]
        p = pages.get(to)
        if not p or p.get("missing"): print("missing:", t); continue
        if to in info: continue
        info[to] = {"title": to, "group": own[t], "cat": S[own[t]][t], "pageid": p["pageid"], "desc": p.get("description", ""), "qid": p.get("pageprops", {}).get("wikibase_item", ""),
                    "coord": [p["coordinates"][0]["lat"], p["coordinates"][0]["lon"]] if p.get("coordinates") else None, "image": p.get("pageimage", "")}
    time.sleep(0.3)
print(len(info), "articles", flush=True)

# full article text (plain), revision for the credit
def text(t):
    r = get(WP, action="query", titles=t, prop="extracts|revisions", explaintext=1, exsectionformat="wiki", rvprop="ids|timestamp")
    p = (r.get("query", {}).get("pages") or [{}])[0]
    return t, p.get("extract", ""), (p.get("revisions") or [{}])[0].get("revid")
with ThreadPoolExecutor(4) as ex:
    for t, x, rev in ex.map(text, list(info)): info[t]["text"] = x; info[t]["rev"] = rev

# Wikidata: kind (P31), dates, country, coordinates
qids = sorted({v["qid"] for v in info.values() if v["qid"]})
W = {}
for n in range(0, len(qids), 50):
    r = get("https://www.wikidata.org/w/api.php", action="wbgetentities", ids="|".join(qids[n:n + 50]), props="claims")
    for q, e in r.get("entities", {}).items(): W[q] = e.get("claims", {})
    time.sleep(0.5)
def val(c, p):
    out = []
    for s in c.get(p, []):
        v = s.get("mainsnak", {}).get("datavalue", {}).get("value")
        if v is not None: out.append(v)
    return out
labels_needed = set()
for v in info.values():
    c = W.get(v["qid"], {})
    v["p31"] = [x["id"] for x in val(c, "P31")]
    for k, p in [("date", "P585"), ("start", "P580"), ("end", "P582"), ("born", "P569"), ("died", "P570"), ("founded", "P571")]:
        d = val(c, p)
        if d: v[k] = d[0]["time"].lstrip("+")[:10]; v[k + "_prec"] = d[0]["precision"]
    v["country_q"] = [x["id"] for x in val(c, "P17")] or [x["id"] for x in val(c, "P27")]
    if not v["coord"]:
        g = val(c, "P625")
        if g: v["coord"] = [g[0]["latitude"], g[0]["longitude"]]
    labels_needed |= set(v["country_q"][:1]) | set(v["p31"][:3])
L = {}
lq = sorted(labels_needed)
for n in range(0, len(lq), 50):
    r = get("https://www.wikidata.org/w/api.php", action="wbgetentities", ids="|".join(lq[n:n + 50]), props="labels", languages="en")
    for q, e in r.get("entities", {}).items(): L[q] = e.get("labels", {}).get("en", {}).get("value", "")
for v in info.values():
    v["country"] = L.get(v["country_q"][0], "") if v["country_q"] else ""
    v["kinds"] = [L.get(q, q) for q in v["p31"][:3]]

DROP = re.compile(r"\bfilm\b|novel|\bbook\b|television|book series|\bseason\b|comic|musical|magazine|\bsong\b|album|episode|literary work|video game|short story|written work|\bplay\b|periodical|\bband\b", re.I)
for t in list(info):
    v = info[t]
    if "Q5" in v["p31"] and v["group"] != "people": v["group"] = "people"
    elif v["group"] not in ("people", "places", "organizations") and any(DROP.search(k) for k in v["kinds"]): print("dropped:", t, v["kinds"]); del info[t]; continue
    if t.startswith("UFO sightings in "): v["group"] = "topics"
# the lead picture, only if it lives on Commons (free licence) - non-free files stay on Wikipedia
imgs = sorted({v["image"] for v in info.values() if v["image"]})
M = {}
for n in range(0, len(imgs), 40):
    r = get(COM, action="query", titles="|".join("File:" + i for i in imgs[n:n + 40]), prop="imageinfo", iiprop="url|extmetadata|size|mime", iiurlwidth=1200)
    for p in r.get("query", {}).get("pages", []):
        if p.get("missing") or not p.get("imageinfo"): continue
        ii = p["imageinfo"][0]; m = ii.get("extmetadata", {})
        g = lambda k: re.sub(r"<[^>]+>", "", m.get(k, {}).get("value", "")).strip()
        M[p["title"][5:].replace(" ", "_")] = {"file": p["title"], "thumb": ii.get("thumburl") or ii["url"], "page": ii.get("descriptionurl", ""), "w": ii.get("width"), "h": ii.get("height"),
            "mime": ii.get("mime"), "license": g("LicenseShortName"), "license_url": m.get("LicenseUrl", {}).get("value", ""), "author": g("Artist")[:200] or "Unknown author",
            "nonfree": g("NonFree")}
    time.sleep(0.3)
for v in info.values():
    m = M.get(v["image"]) if v["image"] else None
    v["photo"] = m if m and m["license"] and m["nonfree"] != "true" and m["mime"] in ("image/jpeg", "image/png", "image/gif", "image/webp", "image/tiff", "image/svg+xml") else None
json.dump(info, open("data/raw.json", "w", encoding="utf-8"), ensure_ascii=False, indent=1)
from collections import Counter
print(Counter(v["group"] for v in info.values()), "with photo", sum(1 for v in info.values() if v["photo"]), "with coords", sum(1 for v in info.values() if v["coord"]))
