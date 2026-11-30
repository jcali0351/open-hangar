"""Open Hangar records: data/wd/* (Wikidata, CC0), data/wd/wiki*.json (Wikipedia leads, CC BY-SA 4.0), data/photos.json
and data/commons.json (each photo's author and license as Wikimedia Commons states them) -> data/records/*.json.

No number is typed by hand: every spec value is a Wikidata statement, converted to metric and imperial units. A field
Wikidata has no value for reads "Not sourced". Where Wikidata holds several values (variants), the range is shown."""
import json, os, re, urllib.parse

R = lambda p: json.load(open(p, encoding="utf-8"))
F, L, WIKI = R("data/wd/facts.json"), R("data/wd/labels.json"), R("data/wd/wiki.json")
WIKI2, MAKERS, PICK = R("data/wd/wiki2.json"), R("data/wd/makers.json"), R("data/makers_pick.json")
PHOTOS, COMMONS = R("data/photos.json"), R("data/commons.json")
MUSEUMS, MPHOTOS = R("data/wd/museums.json"), {m["qid"]: m for m in R("data/museum_photos.json")}
# types added from Wikidata by tools/wd_candidates.py, with photos picked by tools/commons_photos.py
CAND = R("data/wd/candidates.json") if os.path.exists("data/wd/candidates.json") else {}
AUTO_PHOTOS = R("data/photos_auto.json") if os.path.exists("data/photos_auto.json") else []
AUTO_SHOWS = R("data/auto_shows.json") if os.path.exists("data/auto_shows.json") else {}
if os.path.exists("data/commons_auto.json"): COMMONS.update(R("data/commons_auto.json"))
PHOTOS = PHOTOS + AUTO_PHOTOS
FAA = R("data/faa_counts.json") if os.path.exists("data/faa_counts.json") else {"types": {}, "as_of": ""}   # tools/faa_counts.py
lab = lambda i: L.get(i, {}).get("label", "")
NS = "Not sourced"

def slugify(s):
    return re.sub(r"[^a-z0-9]+", "-", s.lower().replace("&", " and ").replace("'", "").replace("é", "e")).strip("-")[:60].strip("-")

MONTHS = "January February March April May June July August September October November December".split()
def date_text(d):
    y, m, day = d["v"][:4], int(d["v"][5:7] or 1), int(d["v"][8:10] or 1)
    if d["prec"] >= 11: return f"{day} {MONTHS[m - 1]} {int(y)}"
    if d["prec"] == 10: return f"{MONTHS[m - 1]} {int(y)}"
    return str(int(y))

def fnum(x, nd=0):
    return f"{x:,.{nd}f}"

# ----------------------------------------------------------------------------------------- classification
CAT = {
    "Airliners": ["Airbus A318", "Airbus A320 family", "Airbus A321", "Airbus A330", "Airbus A350", "Airbus A380", "Airbus A220", "Boeing 717",
                  "Boeing 737 Next Generation", "Boeing 747", "Boeing 757", "Boeing 777", "Boeing 787 Dreamliner", "Concorde", "British Aerospace 146", "Embraer E-Jet family"],
    "Business and utility": ["Embraer Legacy 450/500 and Praetor 500/600", "Gulfstream IV", "Pilatus PC-12", "Cessna 208 Caravan", "Cessna Citation family", "Beechcraft Twin Bonanza"],
    "General aviation": ["Cessna 172", "Piper J-3 Cub", "De Havilland Canada DHC-2 Beaver"],
    "Military jets": ["Fairchild Republic A-10 Thunderbolt II", "Northrop B-2 Spirit", "General Dynamics F-16 Fighting Falcon", "Lockheed U-2", "Rockwell B-1 Lancer",
                      "Boeing B-52 Stratofortress", "Dassault Rafale", "McDonnell Douglas F-15 Eagle", "Lockheed Martin F-22 Raptor", "Lockheed Martin F-35 Lightning II",
                      "McDonnell Douglas F/A-18 Hornet", "Boeing F/A-18E/F Super Hornet", "Eurofighter Typhoon", "Sukhoi Su-27", "Avro Vulcan"],
    "Military transport and support": ["Boeing E-3 Sentry", "Boeing C-17 Globemaster III", "Lockheed C-130 Hercules", "Boeing KC-135 Stratotanker", "Boeing KC-46 Pegasus"],
    "Helicopters": ["Sikorsky UH-60 Black Hawk", "Bell UH-1N Twin Huey", "Bell UH-1 Iroquois", "Boeing AH-64 Apache", "Boeing CH-47 Chinook", "Eurocopter EC145", "Robinson R44"],
    "Historic and warbirds": ["Boeing B-29 Superfortress", "Republic P-47 Thunderbolt", "Avro Lancaster", "Boeing B-17 Flying Fortress", "Boeing-Stearman Model 75",
                              "Douglas DC-3", "Hawker Hurricane", "North American P-51 Mustang", "Lockheed P-38 Lightning", "North American B-25 Mitchell",
                              "North American T-6 Texan", "Supermarine Spitfire", "Vought F4U Corsair", "Lockheed Hudson"],
    "Experimental and unmanned": [],
}
CAT_OF = {t: c for c, ts in CAT.items() for t in ts}
CAT_OF.update({"Antonov An-225 Mriya": "Airliners"})   # a civil outsize freighter (Antonov Airlines), though the auto rule reads "airlift" as military
CIVIL_CATS = {"Airliners", "Business and utility", "General aviation"}
CIVIL_EXTRA = {"Eurocopter EC145", "Robinson R44", "Douglas DC-3"}
NAME = {"Eurocopter EC145": "Eurocopter EC145 and Airbus H145", "British Aerospace 146": "British Aerospace 146 (Avro RJ)",
        "De Havilland Canada DHC-2 Beaver": "de Havilland Canada DHC-2 Beaver", "Boeing-Stearman Model 75": "Boeing-Stearman Model 75 Kaydet"}
THE_LESS = {"Concorde"}
# ICAO type designators (ICAO Doc 8643) the live air traffic map links to each type page
ICAO = {"Airbus A318": "A318", "Airbus A320 family": "A319, A320, A20N, A19N", "Airbus A321": "A321, A21N", "Airbus A330": "A332, A333, A338, A339",
        "Airbus A350": "A359, A35K", "Airbus A380": "A388", "Airbus A220": "BCS1, BCS3", "Boeing 717": "B712", "Boeing 737 Next Generation": "B736, B737, B738, B739",
        "Boeing 747": "B741, B742, B743, B744, B748, B74S", "Boeing 757": "B752, B753", "Boeing 777": "B772, B773, B77L, B77W", "Boeing 787 Dreamliner": "B788, B789, B78X",
        "Concorde": "CONC", "British Aerospace 146": "B461, B462, B463, RJ70, RJ85, RJ1H", "Embraer E-Jet family": "E170, E75L, E75S, E190, E195, E290, E295",
        "Embraer Legacy 450/500 and Praetor 500/600": "E545, E550", "Gulfstream IV": "GLF4", "Pilatus PC-12": "PC12", "Cessna 208 Caravan": "C208",
        "Cessna 172": "C172", "Piper J-3 Cub": "J3", "De Havilland Canada DHC-2 Beaver": "DHC2", "Beechcraft Twin Bonanza": "BE50",
        "Fairchild Republic A-10 Thunderbolt II": "A10", "Northrop B-2 Spirit": "B2", "General Dynamics F-16 Fighting Falcon": "F16", "Lockheed U-2": "U2",
        "Rockwell B-1 Lancer": "B1", "Boeing B-52 Stratofortress": "B52", "Dassault Rafale": "RFAL", "McDonnell Douglas F-15 Eagle": "F15",
        "Lockheed Martin F-22 Raptor": "F22", "Lockheed Martin F-35 Lightning II": "F35", "McDonnell Douglas F/A-18 Hornet": "F18H",
        "Boeing F/A-18E/F Super Hornet": "F18S", "Eurofighter Typhoon": "EUFI", "Sukhoi Su-27": "SU27", "Avro Vulcan": "VULC", "Boeing E-3 Sentry": "E3TF, E3CF",
        "Boeing C-17 Globemaster III": "C17", "Lockheed C-130 Hercules": "C130, C30J", "Boeing KC-135 Stratotanker": "K35R, C135", "Boeing KC-46 Pegasus": "KC46",
        "Sikorsky UH-60 Black Hawk": "H60", "Bell UH-1N Twin Huey": "UH1N", "Bell UH-1 Iroquois": "UH1", "Boeing AH-64 Apache": "H64", "Boeing CH-47 Chinook": "H47",
        "Eurocopter EC145": "EC45", "Robinson R44": "R44", "Douglas DC-3": "DC3", "North American P-51 Mustang": "P51", "Supermarine Spitfire": "SPIT",
        "Boeing B-17 Flying Fortress": "B17", "Boeing B-29 Superfortress": "B29", "North American B-25 Mitchell": "B25", "North American T-6 Texan": "T6",
        "Boeing-Stearman Model 75": "ST75", "Vought F4U Corsair": "CORS", "Lockheed P-38 Lightning": "P38", "Republic P-47 Thunderbolt": "P47",
        "Hawker Hurricane": "HURI", "Avro Lancaster": "LANC", "Cessna Citation family": ""}

# which photos show which type (only where the photo's own Commons description names the type)
SHOWS = [  # (photo id prefix, type title) in the order the type page shows them
    ("boeing-747-landing-at-barcelona", "Boeing 747"), ("klm-boeing-747-400", "Boeing 747"), ("aircraft-luxembourg", "Boeing 747"),
    ("air-china-airbus-a330", "Airbus A330"), ("eurowings-airbus-a330", "Airbus A330"),
    ("airasia-airbus-a320", "Airbus A320 family"), ("airbus-a350-1000-siae-19", "Airbus A350"), ("paris-air-show-2019-le-bourget-siae9583", "Airbus A350"),
    ("biman-bangladesh", "Boeing 787 Dreamliner"), ("japan-airlines-boeing-787", "Boeing 787 Dreamliner"), ("concorde-", "Concorde"),
    ("delta-737-900er", "Boeing 737 Next Generation"), ("southwest-boeing-737-700", "Boeing 737 Next Generation"), ("delta-air-lines-boeing-717", "Boeing 717"),
    ("united-boeing-757", "Boeing 757"), ("dhl-boeing-757", "Boeing 757"), ("delta-boeing-757-200", "Boeing 757"), ("ei-rju-cityjet", "British Aerospace 146"),
    ("lufthansa-airbus-a380-d-aimh", "Airbus A380"), ("emirates-airbus-a380", "Airbus A380"), ("lufthansa-a380-d-aimc", "Airbus A380"),
    ("f-gugo-air-france-airbus-a318", "Airbus A318"), ("jetblue-a321", "Airbus A321"), ("ph-ezk-klm-cityhopper-embraer", "Embraer E-Jet family"),
    ("klm-embraer-e175", "Embraer E-Jet family"), ("saudia-boeing-777", "Boeing 777"), ("united-boeing-777", "Boeing 777"), ("delta-a220-100", "Airbus A220"),
    ("flexjet-embraer", "Embraer Legacy 450/500 and Praetor 500/600"),
    ("2022-milwaukee", "Fairchild Republic A-10 Thunderbolt II"), ("a-10-highway", "Fairchild Republic A-10 Thunderbolt II"),
    ("a-b-2-spirit", "Northrop B-2 Spirit"), ("b-2-spirit-stealth", "Northrop B-2 Spirit"), ("bahrain-international-airshow", "General Dynamics F-16 Fighting Falcon"),
    ("a-turkish-f-16", "General Dynamics F-16 Fighting Falcon"), ("thunderbirds-fly-with-the-f-35a", "General Dynamics F-16 Fighting Falcon"),
    ("a-u-2-dragon-lady", "Lockheed U-2"), ("airmen-launch-b-1b", "Rockwell B-1 Lancer"), ("b-1b-lancer-aircraft", "Rockwell B-1 Lancer"),
    ("b-52-stratofortress-aircraft", "Boeing B-52 Stratofortress"), ("boeing-b-52-stratofortress-flypass", "Boeing B-52 Stratofortress"),
    ("avro-vulcan-and-b-52", "Avro Vulcan"), ("boeing-e-3-sentry", "Boeing E-3 Sentry"), ("c-17-globemaster-iii-above", "Boeing C-17 Globemaster III"),
    ("c-17-globemaster-iii-crews", "Boeing C-17 Globemaster III"), ("dassault-rafale-paris", "Dassault Rafale"), ("paris-air-show-2019-le-bourget-siae8789", "Dassault Rafale"),
    ("french-air-force-dassault-rafale", "Dassault Rafale"), ("f-15-active", "McDonnell Douglas F-15 Eagle"),
    ("f-22-raptor-flying-at-twilight", "Lockheed Martin F-22 Raptor"), ("f-22-raptor-aerial-demonstration", "Lockheed Martin F-22 Raptor"),
    ("f-22-with-757-ftb", "Lockheed Martin F-22 Raptor"), ("f-35a-flyby", "Lockheed Martin F-35 Lightning II"), ("kc-135-stratotanker-supports-f-35", "Lockheed Martin F-35 Lightning II"),
    ("fa-18-hornet-with-condensation", "McDonnell Douglas F/A-18 Hornet"), ("flickr-official-u-s-navy-imagery-blue-angel", "McDonnell Douglas F/A-18 Hornet"),
    ("farnborough-airshow-2016-f-a-18e", "Boeing F/A-18E/F Super Hornet"), ("hercules-c-130", "Lockheed C-130 Hercules"),
    ("mg23-kc-135-refuels-kc-46", "Boeing KC-46 Pegasus"), ("royal-air-force-eurofighter", "Eurofighter Typhoon"), ("su-27sm3", "Sukhoi Su-27"),
    ("2021-wings-over-dallas-128-boeing-b-29", "Boeing B-29 Superfortress"), ("final-air-offensive", "Boeing B-29 Superfortress"),
    ("50th-fighter-group-p-47", "Republic P-47 Thunderbolt"), ("republic-p-47g", "Republic P-47 Thunderbolt"), ("avro-lancasters", "Avro Lancaster"),
    ("boeing-b-17-flying-fortress-sanicole", "Boeing B-17 Flying Fortress"), ("b-17-flying-fortress-over-seattle", "Boeing B-17 Flying Fortress"),
    ("boeing-b-17g-flying-fortress", "Boeing B-17 Flying Fortress"), ("boeing-stearman", "Boeing-Stearman Model 75"), ("egsu-douglas-dc-3", "Douglas DC-3"),
    ("dc-3-201", "Douglas DC-3"), ("hawker-hurricane", "Hawker Hurricane"), ("p-51-mustang-flies", "North American P-51 Mustang"),
    ("thom-richard-in-red-nose-p-51", "North American P-51 Mustang"), ("p-38-lightning-landing", "Lockheed P-38 Lightning"), ("lockheed-p-38g", "Lockheed P-38 Lightning"),
    ("north-american-b-25j", "North American B-25 Mitchell"), ("north-american-b-25-mitchell-devil-dog", "North American B-25 Mitchell"),
    ("north-american-t-6", "North American T-6 Texan"), ("supermarine-spitfire-lf-xvie", "Supermarine Spitfire"), ("vought-corsair", "Vought F4U Corsair"),
    ("lockheed-a-29s", "Lockheed Hudson"), ("1996-flying-bulls", "Cessna 208 Caravan"), ("beechcraft-twin-bonanza", "Beechcraft Twin Bonanza"),
    ("singapore-flying-college-cessna-172s", "Cessna 172"), ("cessna-172-lv-hgu", "Cessna 172"), ("cessna-citation-5d4", "Cessna Citation family"),
    ("de-havilland-canada-dhc-2", "De Havilland Canada DHC-2 Beaver"), ("gulfstream-g-iv-n475lc", "Gulfstream IV"), ("gulfstream-g-iv-n316vb", "Gulfstream IV"),
    ("pilatus-pc-12", "Pilatus PC-12"), ("pc-12-aircraft", "Pilatus PC-12"), ("piper-cub-j-3", "Piper J-3 Cub"),
    ("black-hawk-helicopter-flying", "Sikorsky UH-60 Black Hawk"), ("1st-armored-division-uh-60", "Sikorsky UH-60 Black Hawk"),
    ("a-u-s-air-force-uh-1n", "Bell UH-1N Twin Huey"), ("usaf-uh-1-iroquois", "Bell UH-1 Iroquois"), ("ah-64-apache", "Boeing AH-64 Apache"),
    ("attack-helicopter-landing", "Boeing AH-64 Apache"), ("u-s-army-boeing-ch-47f", "Boeing CH-47 Chinook"), ("tf-sandpiper-ch-47", "Boeing CH-47 Chinook"),
    ("airbus-helicopters-h145", "Eurocopter EC145"), ("airbus-helicopter-h145", "Eurocopter EC145"), ("robinson-r44", "Robinson R44"),
]
shows = {}
photo_type = {}
for title, ids in AUTO_SHOWS.items():
    for pid in ids:
        if pid not in photo_type: photo_type[pid] = title; shows.setdefault(title, []).append(pid)
for prefix, title in SHOWS:
    ids = [p["id"] for p in PHOTOS if p["id"].startswith(prefix)]
    assert ids, prefix
    for pid in ids:
        if pid not in photo_type:
            photo_type[pid] = title; shows.setdefault(title, []).append(pid)

# ----------------------------------------------------------------------------------------- specs
def vals(f, key, crit=None):
    out = []
    for v in f.get(key, []):
        if v.get("n") is None or v.get("rank") == "DeprecatedRank": continue
        c = lab(v["crit"]) if v.get("crit") else ""
        if crit is not None and c != crit: continue
        out.append(v)
    return out

def span(nums, nd):
    nums = sorted({round(n, nd) for n in nums})
    return (nums[0], nums[-1]) if nums else None

def measure(f, key, kind):
    vs = [v for v in vals(f, key)]
    if kind == "mtow": vs = vals(f, "mass", "maximum takeoff weight")
    if kind == "speed":
        mach = [v["n"] for v in vs if not v["unit"]]
        ms = [v["n"] for v in vs if v["unit"] == "Q182429"]
        parts = []
        if ms:
            a, b = span([x * 3.6 for x in ms], 0); k = span([x * 1.943844 for x in ms], 0)
            parts.append((fnum(a) if a == b else f"{fnum(a)}–{fnum(b)}") + " km/h (" + (fnum(k[0]) if k[0] == k[1] else f"{fnum(k[0])}–{fnum(k[1])}") + " kn)")
        if mach:
            a, b = span(mach, 2); parts.append("Mach " + (f"{a:g}" if a == b else f"{a:g}–{b:g}"))
        return "; ".join(parts) or NS
    nums = [v["n"] for v in vs if v["unit"] in ("Q11573", "Q11570", "")]
    if not nums: return NS
    if kind == "len":
        a, b = span(nums, 1); fa, fb = round(a * 3.28084), round(b * 3.28084)
        return (f"{a:g} m ({fa} ft)" if a == b else f"{a:g}–{b:g} m ({fa}–{fb} ft)")
    if kind == "mtow":
        a, b = span(nums, 0)
        return (f"{fnum(a)} kg ({fnum(a * 2.20462)} lb)" if a == b else f"{fnum(a)}–{fnum(b)} kg")
    if kind == "range":
        a, b = span([n / 1000 for n in nums], 0); na, nb = round(a / 1.852), round(b / 1.852)
        return (f"{fnum(a)} km ({fnum(na)} nmi)" if a == b else f"{fnum(a)}–{fnum(b)} km ({fnum(na)}–{fnum(nb)} nmi)")
    if kind == "ceiling":
        a, b = span(nums, 0)
        return (f"{fnum(a)} m ({fnum(a * 3.28084)} ft)" if a == b else f"{fnum(a)}–{fnum(b)} m ({fnum(a * 3.28084)}–{fnum(b * 3.28084)} ft)")
    if kind == "count":
        a, b = span(nums, 0)
        return fnum(a) if a == b else f"{fnum(a)}–{fnum(b)}"
    return NS

def produced(f):
    vs = vals(f, "produced")
    if not vs: return ""
    dated = sorted([v for v in vs if v["when"]], key=lambda v: v["when"])
    if dated:
        v = dated[-1]; return f"{fnum(v['n'])} (as of {v['when'][:4]})"
    ns = sorted({int(v["n"]) for v in vs})
    return fnum(ns[0]) if len(ns) == 1 else f"{fnum(ns[0])}–{fnum(ns[-1])} (figures differ)"

def engines(f):
    out = []
    for e in f.get("engine", []):
        name = lab(e["id"])
        if not name: continue
        out.append((f"{int(float(e['count']))} × " if e.get("count") else "") + name)
    return " or ".join(dict.fromkeys(out))

def first_flights(f):
    ds = sorted({(d["v"], d["prec"]) for d in f.get("first_flight", [])})
    return [{"v": v, "prec": p} for v, p in ds]

ROLE_SKIP = re.compile(r"^(Boeing|Airbus|Douglas|Lockheed|McDonnell|Bell|Cessna|Flying Fortress|NA-16|H-60|Huey|Bell 212|land-based aircraft|military aircraft|monoplane|helicopter$)", re.I)
def role(f):
    subs = [lab(s["id"]) for s in f.get("subclass", [])]
    good = [s for s in subs if s and not ROLE_SKIP.match(s)]
    tidy = lambda s: re.sub(r"\s+", " ", re.sub(r"^\d{4}\s+|\s+(family|series)\b|\s+by\s+[A-Z][\w&.,' -]*$|^land-based\s+|^family of\s+", "", s)).strip()
    good = [tidy(s) for s in good if tidy(s)]
    for pat in (r"wide-body|narrow-body|regional|double-deck", r"airliner|business jet|executive", r"fighter|bomber|helicopter|tanker|trainer|reconnaissance|attack|early warning|airlifter|cargo|transport",
                r"utility|touring|biplane|short takeoff|STOL"):
        hit = [s for s in good if re.search(pat, s, re.I)]
        if hit: r = hit[0]; break
    else:
        r = (good or [tidy(f.get("desc", "")) or "aircraft"])[0]
    r = re.sub(r"^airliner, stretched of the A320$", "stretched airliner of the A320 family", r).strip(", ")
    return r[:1].upper() + r[1:]

def lead(extract, limit=1100):
    paras = [p.strip() for p in (extract or "").split("\n") if p.strip()]
    out, n = [], 0
    for p in paras:
        if n and n + len(p) > limit: break
        out.append(p); n += len(p)
    return out

def esc(s):
    return str(s or "").replace("&", "&amp;").replace("<", "&lt;").replace(">", "&gt;").replace('"', "&quot;")

def artist(a):
    a = re.sub(r"^No machine-readable author provided\.\s*", "", a or "").strip()
    a = re.sub(r"\s*assumed \(based on copyright claims\)\.?", " (assumed)", a)
    return a[:160] or "See the file page"

def credit(pid):
    c, p = COMMONS[pid], next(x for x in PHOTOS if x["id"] == pid)
    return {"id": pid, "author": artist(c["artist"] or p["photographer"]), "license": c["license"] or p["license"], "license_url": c["license_url"], "page": p["url"]}

def reuse_group(lic):
    l = lic.lower()
    if "public domain" in l or l.startswith("pd") or "cc0" in l: return "Public domain or CC0"
    if "sa" in l.replace("cc by-sa", "sa").split()[0] or "by-sa" in l: return "CC BY-SA (share-alike)"
    return "CC BY (credit)"

# ----------------------------------------------------------------------------------------- automatic category (types from wd_candidates.py)
def auto_cat(f, year):
    text = " ".join([lab(x["id"]) for x in f.get("subclass", [])] + [f.get("desc", ""), f["title"]]).lower()
    if re.search(r"unmanned|drone|uav|ucav|experimental|research aircraft|rocket plane|rocket-powered|x-plane|technology demonstrator", text): return "Experimental and unmanned"
    if re.search(r"helicopter|rotorcraft|gyro|tiltrotor|autogyro", text): return "Helicopters"
    if year and year < 1950: return "Historic and warbirds"
    if re.search(r"fighter|bomber|attack|interceptor|strike|multirole|combat|reconnaissance|stealth|jet trainer|advanced trainer", text): return "Military jets"
    if re.search(r"airliner|wide-body|narrow-body|regional|passenger|supersonic transport|jetliner", text): return "Airliners"
    if re.search(r"business jet|executive|bizjet", text): return "Business and utility"
    if re.search(r"tanker|airlifter|military transport|early warning|aew|patrol|maritime|anti-submarine|electronic|military", text): return "Military transport and support"
    if re.search(r"cargo|freighter|transport", text): return "Airliners"
    if re.search(r"utility|bush|stol|agricultur|commuter", text): return "Business and utility"
    return "General aviation"

# ----------------------------------------------------------------------------------------- types
types = []
for f in F.values():
    t = f["title"]
    name = NAME.get(t, t)
    ffs = first_flights(f)
    ff_text = "; ".join(date_text(d) for d in ffs) + (" (two dates recorded)" if len(ffs) > 1 else "") if ffs else NS
    year = int(ffs[0]["v"][:4]) if ffs else None
    makers = [m["label"] for m in PICK.get(t, [])]
    countries = list(dict.fromkeys(lab(c["id"]) for c in f.get("country", []) if lab(c["id"])))
    cat = CAT_OF.get(t) or auto_cat(f, year)
    w = WIKI.get(t, {})
    pics = shows.get(t, [])
    spec = {"length": measure(f, "length", "len"), "wingspan": measure(f, "wingspan", "len"), "height": measure(f, "height", "len"),
            "mtow": measure(f, "mass", "mtow"), "max_speed": measure(f, "speed", "speed"), "range": measure(f, "range", "range"),
            "ceiling": measure(f, "ceiling", "ceiling"), "passengers": measure(f, "capacity", "count")}
    built = produced(f)
    r = role(f)
    the = lambda c: ("the " + c) if c in ("United States", "United Kingdom", "Soviet Union", "Netherlands", "Czech Republic") else c
    art = "an " if re.match(r"[aeio]|u(?!ti|ni)", r[:3].lower()) else "a "
    sent = [("" if t in THE_LESS else "The ") + f"{name} is " + art + r[:1].lower() + r[1:]
            + (f" built by {' and '.join(makers)}" if makers else "") + (f" in {' and '.join(the(c) for c in countries)}" if countries else "") + "."]
    on = lambda d: ("on " if d["prec"] >= 11 else "in ") + date_text(d)
    if ffs: sent.append(f"It first flew {on(ffs[0])}" + (f", and {built.split(' (')[0]} were built" + (f" {built.split(' (', 1)[1].rstrip(')')}" if "as of" in built else "") if built and "differ" not in built else "") + ".")
    se = sorted(f.get("service_entry", []), key=lambda d: d["v"])[:1]
    if se and (not ffs or se[0]["v"][:4] >= ffs[0]["v"][:4]):
        se = se[0]; sent.append(f"It entered service in {date_text({**se, 'prec': min(se['prec'], 9)})}.")
    if f.get("service_retirement"):
        rr = sorted(f["service_retirement"], key=lambda d: d["v"])[-1]; sent.append(f"It was retired in {date_text({**rr, 'prec': min(rr['prec'], 9)})}.")
    types.append({
        "title": name, "slug": slugify(name), "wd_title": t, "qid": f["qid"], "category": cat, "use": "Civil" if cat in CIVIL_CATS or t in CIVIL_EXTRA else "Military",
        "role": r, "manufacturer": ", ".join(makers), "country": ", ".join(countries), "first_flight": ff_text, "first_flight_iso": ffs[0]["v"] if ffs else "",
        "year": year, "era": f"{year // 10 * 10}s" if year else "", "engines": engines(f) or NS, "produced": built or NS, **spec,
        "icao": ICAO.get(t) or ", ".join(CAND.get(t, {}).get("icao", [])), "summary": " ".join(sent), "wiki_lead": lead(w.get("extract")), "wiki_url": w.get("url", ""),
        "photos": [credit(p) for p in pics], "desc": f.get("desc", ""), "faa": FAA["types"].get(slugify(name)) or {},
    })
types.sort(key=lambda x: (list(CAT).index(x["category"]), x["year"] or 9999))
by_slug = {x["slug"]: x for x in types}
MONTHS_ = "January February March April May June July August September October November December".split()
asof = FAA["as_of"] and f"{int(FAA['as_of'][8:10])} {MONTHS_[int(FAA['as_of'][5:7]) - 1]} {FAA['as_of'][:4]}"
for x in types:
    f = x.pop("faa")
    if f.get("count"): x["us_register"] = f"{f['count']:,} (FAA registry, {asof})"; x["faa_models"] = f["models"]
    elif f.get("family") and f["family"] in by_slug: x["us_register"] = f"Counted with the {by_slug[f['family']]['title']}"; x["faa_models"] = []
    else: x["us_register"] = ""; x["faa_models"] = []


ABBR = {"mar", "feb", "jan", "apr", "aug", "sept", "sep", "oct", "nov", "dec", "colo", "ft", "mo", "reg", "w", "st", "no", "mk", "u.s", "s.c", "d.c", "calif", "fla", "lt", "maj", "capt", "col", "gen", "sgt", "jr", "inc"}
def first_sentence(t):
    t = (t or "").strip()
    for m in re.finditer(r"\.\s+(?=[A-Z0-9“\"'(])", t):
        before = re.split(r"[\s(]", t[:m.start()])[-1].lower()
        if before in ABBR or before.endswith(("u.s", "a.f")) or len(before) == 1: continue
        head = t[:m.start()]
        if head.count("(") > head.count(")"): continue
        return head.strip()
    return t.rstrip(". ")
# plain titles for photos whose Commons description isn't a usable English title (from their own file name or description)
TITLE_FIX = {
    "military-helicopter-at-air-show": "Military helicopter at an air show",
    "airbus-helicopter-h145-i-leaf-taking-off": "Airbus Helicopters H145 I-LEAF taking off",
    "plane-landing-on-wonder-lake": "Plane landing on Wonder Lake",
    "cessna-172-lv-hgu-apenas-llegado-al-aeroclub-mercedes": "Cessna 172 LV-HGU just arrived at the Aeroclub Mercedes",
    "an-airplane-takes-off-in-the-sunset": "An airplane takes off at sunset at Xi'an Xianyang International Airport",
    "bratislava-castle-helicopter-01": "Helicopter over Bratislava Castle",
    "planes-sunset-semnoz-01": "Planes at sunset, seen from the Semnoz, Haute-Savoie, France",
    "boeing-e-3-sentry-awac": "Boeing E-3 Sentry AWACS landing at Mildenhall",
    "starr-170913-0193-cocos-nucifera-takeoff-aerial-view-reef-runway-airport-ho": "Takeoff over the Reef Runway at Honolulu Airport, Oahu, Hawaii",
    "jp-okinawa-from-naha-airport-airasia-airplant-taking-off-view-sunset-evenin": "AirAsia airliner taking off from Naha Airport, Okinawa, at sunset",
    "egyptair-landing-cairo-airport": "Landing at Cairo airport at sunset (two photos merged)",
    "pretty-sunset-rj-narrow-body-in-landing-pattern": "Regional jet in the landing pattern at sunset",
    "rj-in-landing-pattern-narrow-body-taking-off-to-right": "Regional jet in the landing pattern, a narrow-body taking off to the right",
    "southwest-737-canyon-blue-sunset-takeoff": "Southwest Boeing 737-700 in Canyon Blue taking off at sunset",
    "great-colorado-air-show": "VFA-122 West Rhino Demo Team at the Great Colorado Air Show",
    "red-arrows-visit-front-range": "Red Arrows Hawk T1 aircraft after landing at Peterson Air Force Base, Colorado",
    "flickr-official-u-s-navy-imagery-blue-angel-f-a-18-hornet-refueling-in-flig": "Blue Angels F/A-18 Hornet refueling in flight",
}

# ----------------------------------------------------------------------------------------- photos
PCAT = {"commercial-airliners": "Airliners", "military-jets": "Military jets", "vintage-warbirds": "Warbirds", "general-aviation": "General aviation",
        "helicopters": "Helicopters", "airshows": "Airshows", "airports-runways": "Airports and runways", "scenic-sky": "Sky and sunsets"}
type_by_wd = {x["wd_title"]: x for x in types}
CAT_PCAT = {"Airliners": "commercial-airliners", "Business and utility": "general-aviation", "General aviation": "general-aviation", "Military jets": "military-jets",
            "Military transport and support": "military-jets", "Helicopters": "helicopters", "Historic and warbirds": "vintage-warbirds", "Experimental and unmanned": "military-jets"}
photos = []
for p in AUTO_PHOTOS:
    t = type_by_wd.get(p["type_title"])
    p["category"] = CAT_PCAT[t["category"]] if t else "military-jets"
for p in PHOTOS:
    c = COMMONS[p["id"]]
    t = type_by_wd.get(photo_type.get(p["id"], ""))
    desc = re.sub(r"\s+", " ", c["desc"] or "").strip()
    if not desc or re.fullmatch(r"(DSC|IMG)_?\d+|[A-Z]{2}-[A-Z]{3}_[A-Z]{4}", desc): desc = ""
    title = p["original"].rsplit("/", 1)[1].rsplit(".", 1)[0].replace("-", " ")
    title = re.sub(r"\b(md\d|rm|ank kuma|geograph org uk \d+|panoramio \d+|16x9 r \S+|\d{6,}|siae\d+)\b", "", title).strip()
    title = c["title"].replace("File:", "").rsplit(".", 1)[0].replace("_", " ")
    title = re.sub(r"\s*\((IMG[^)]*|\d[^)]*|cropped|[A-Z]{2,5}\d{3,}[^)]*)\)", "", title)
    title = re.sub(r"\s+(md\d|rm|-\s*\d+)$|\s+\d{6,}.*$", "", title).strip(" -")
    first = first_sentence(desc)
    fix = next((v for k, v in TITLE_FIX.items() if p["id"].startswith(k[:40])), None)
    if fix:
        title = fix
    elif 18 <= len(first) <= 120 and not re.search(r"[぀-鿿]|^(it was taken|taken|photographed|this is|the following|as seen|landing runway|a picture of)|\d{4}-\d{2}-\d{2}$", first, re.I):
        title = first
    elif len(title) > 90:
        title = title[:90].rsplit(" ", 1)[0]
    title = re.sub(r"\s+(L\d{5,}|\d{1,2})$|\.{2,}$|…$", "", title).strip(" -,")
    photos.append({"id": p["id"], "title": title[:150], "category": PCAT[p["category"]], "type": t["title"] if t else "", "type_slug": t["slug"] if t else "",
                   "author": artist(c["artist"] or p["photographer"]), "license": c["license"], "license_url": c["license_url"], "reuse": reuse_group(c["license"]),
                   "page": p["url"], "caption": desc[:600], "personality": "personality" in (c["restrictions"] or "").lower(), "width": p["width"], "height": p["height"]})

# ----------------------------------------------------------------------------------------- manufacturers
makers = {}
for x in types:
    for m in PICK.get(x["wd_title"], []):
        mk = makers.setdefault(m["id"], {"qid": m["id"], "title": m["label"], "types": []})
        mk["types"].append(x["slug"])
out_makers = []
for q, mk in makers.items():
    d = MAKERS.get(q, {})
    wt = urllib.parse.unquote(d.get("article", "").rsplit("/wiki/", 1)[-1]).replace("_", " ") if d.get("article") else ""
    w = WIKI2.get(wt, {})
    ts = [x for x in types if x["slug"] in mk["types"]]
    pic = next((x["photos"][0]["id"] for x in ts if x["photos"]), "")
    inc = sorted(d.get("inception", []))[:1]; dis = sorted(d.get("dissolved", []))[-1:]
    out_makers.append({"title": mk["title"], "slug": slugify(mk["title"]), "qid": q, "desc": d.get("desc", ""), "country": ", ".join(d.get("country", [])[:3]),
                       "founded": inc[0][:4] if inc else "", "dissolved": dis[0][:4] if dis else "", "headquarters": ", ".join(d.get("hq", [])[:2]),
                       "website": next((u for u in d.get("website", []) if u.startswith("https://")), ""), "types": mk["types"], "picture": pic,
                       "wiki_lead": lead(w.get("extract"), 900), "wiki_url": w.get("url", "") or d.get("article", "")})
out_makers.sort(key=lambda m: m["title"])

# ----------------------------------------------------------------------------------------- museums
out_museums = []
for m in MUSEUMS:
    ph = MPHOTOS.get(m["qid"])
    if not ph: continue
    wt = urllib.parse.unquote(m["article"].rsplit("/wiki/", 1)[1]).replace("_", " ")
    w = WIKI2.get(wt, {})
    out_museums.append({"title": m["label"], "slug": ph["slug"], "qid": m["qid"], "desc": m["desc"], "place": m["place"], "country": m["country"],
                        "founded": m["inception"][:4] if m["inception"] else "", "website": m["website"] if m["website"].startswith("https://") else "",
                        "picture": ph["slug"], "photo": {"author": artist(ph["artist"]), "license": ph["license"], "license_url": ph["license_url"], "page": ph["page"]},
                        "wiki_lead": lead(w.get("extract"), 900), "wiki_url": w.get("url", "") or m["article"]})

os.makedirs("data/records", exist_ok=True)
for name, rows in (("types", types), ("photos", photos), ("manufacturers", out_makers), ("museums", out_museums)):
    json.dump(rows, open(f"data/records/{name}.json", "w", encoding="utf-8"), ensure_ascii=False, indent=1)
print(len(types), "types,", sum(1 for x in types if x["photos"]), "with photos;", len(photos), "photos;", len(out_makers), "manufacturers;", len(out_museums), "museums")
