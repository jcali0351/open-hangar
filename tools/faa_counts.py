"""How many of each aircraft type are on the U.S. civil register, from the FAA's public registry download
(https://registry.faa.gov/database/ReleasableAircraft.zip, U.S. government work). Only registrations with status "V"
(valid) are counted, by make and model (ACFTREF). Owners' names and addresses are in that file but are never read
past the model code and never written anywhere: only totals per type leave this script.

A type is matched when the FAA's manufacturer names its maker and the FAA model begins with the type's model
designation (the next character not a digit, so "B-1" never counts B-17s). Types whose designation another type in
the hangar shares (Boeing 737, 737 NG, 737 MAX) are left out rather than double-counted.
    python tools/faa_counts.py <ReleasableAircraft.zip>   ->  data/faa_counts.json"""
import collections, io, json, re, sys, zipfile, datetime
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
z = zipfile.ZipFile(sys.argv[1])
def rows(name):
    f = io.TextIOWrapper(z.open(name), encoding="utf-8-sig", errors="replace")
    head = [h.strip() for h in f.readline().split(",")]
    for line in f:
        yield dict(zip(head, (c.strip() for c in line.split(","))))
ref = {r["CODE"]: (r["MFR"], r["MODEL"]) for r in rows("ACFTREF.txt")}
per_code = collections.Counter(r["MFR MDL CODE"] for r in rows("MASTER.txt") if r["STATUS CODE"] == "V")
per_model = collections.Counter()
for code, n in per_code.items():
    if code in ref: per_model[ref[code]] += n

norm = lambda s: re.sub(r"[^A-Z0-9]", "", s.upper())
MAKERS = {"Boeing": ["BOEING"], "Airbus": ["AIRBUS"], "Cessna": ["CESSNA", "TEXTRON AVIATION"], "Piper": ["PIPER"], "Beechcraft": ["BEECH", "TEXTRON AVIATION", "RAYTHEON"],
          "Pilatus": ["PILATUS"], "Gulfstream": ["GULFSTREAM"], "Embraer": ["EMBRAER"], "Bell": ["BELL"], "Robinson": ["ROBINSON"], "Sikorsky": ["SIKORSKY"],
          "Eurocopter": ["EUROCOPTER", "AIRBUS HELICOPTERS", "AEROSPATIALE"], "Airbus Helicopters": ["AIRBUS HELICOPTERS", "EUROCOPTER"], "Douglas": ["DOUGLAS"],
          "McDonnell Douglas": ["MCDONNELL DOUGLAS", "DOUGLAS"], "North American": ["NORTH AMERICAN"], "Lockheed": ["LOCKHEED"], "Grumman": ["GRUMMAN"],
          "de Havilland": ["DE HAVILLAND"], "De Havilland": ["DE HAVILLAND"], "Boeing-Stearman": ["BOEING", "STEARMAN"], "Republic": ["REPUBLIC"], "Vought": ["VOUGHT", "GOODYEAR"],
          "Supermarine": ["SUPERMARINE"], "Hawker": ["HAWKER"], "Fokker": ["FOKKER"], "Bombardier": ["BOMBARDIER", "CANADAIR"], "Antonov": ["ANTONOV", "PZL"],
          "Aero": ["AERO VODOCHODY", "AERO"], "Let": ["LET"], "Mikoyan": ["MIKOYAN", "MIG"], "Mikoyan-Gurevich": ["MIKOYAN", "MIG"], "Yakovlev": ["YAKOVLEV", "YAK"],
          "Consolidated": ["CONSOLIDATED"], "Curtiss": ["CURTISS"], "Messerschmitt": ["MESSERSCHMITT", "HISPANO"], "Fieseler": ["FIESELER"], "ATR": ["ATR", "AVIONS DE TRANSPORT"],
          "Saab": ["SAAB"], "Dassault": ["DASSAULT"], "Bristol": ["BRISTOL"], "Gloster": ["GLOSTER"], "Convair": ["CONVAIR", "GENERAL DYNAMICS"], "Agusta": ["AGUSTA"],
          "AgustaWestland": ["AGUSTA"], "Fairchild": ["FAIRCHILD"], "Northrop": ["NORTHROP"], "Polikarpov": ["POLIKARPOV"], "Nakajima": ["NAKAJIMA"], "Sud Aviation": ["SUD"],
          "Dornier": ["DORNIER"], "British Aerospace": ["BRITISH AEROSPACE", "BAE"], "BAE Systems": ["BRITISH AEROSPACE", "BAE"], "Kamov": ["KAMOV"], "Mil": ["MIL"],
          "Bell–Boeing": [], "Bell-Boeing": [], "Comac": ["COMAC"], "Learjet": ["LEARJET", "GATES LEARJET"]}
def designation(title):
    t = re.sub(r"^(The )", "", title)
    for tok in t.split()[1:]:
        if re.search(r"\d", tok) and len(norm(tok)) >= 2: return tok.upper().strip("(),")
    return ""

def pattern(tok):
    # B-17 matches "B-17G", "B17-E", "B 17"; 747 matches "747-400" and "747SP"; the next character is not a digit,
    # except after a Boeing-style series like 747-8, where the customer code follows ("747-87UF" is a 747-8F)
    chars = list(norm(tok))
    tail = "" if re.fullmatch(r"\d{3}-\d", tok) else r"(?![0-9])"
    return re.compile("^" + r"[-\s/.]?".join(re.escape(c) for c in chars) + tail)

types = json.loads((ROOT / "data/records/types.json").read_text(encoding="utf-8"))
cands = []
for t in types:
    d = designation(t["wd_title"])
    if not d: continue
    first = t["wd_title"].split()[0]
    makers = MAKERS.get(first) or MAKERS.get(" ".join(t["wd_title"].split()[:2])) or MAKERS.get((t.get("manufacturer") or "").split(",")[0].strip()) or []
    if makers: cands.append((t, norm(d), pattern(d), makers))
# types that share a designation (Boeing 737, 737 NG, 737 MAX): the family with the shortest name takes the count
owner = {}
for t, d, pat, mk in cands:
    if d not in owner or len(t["wd_title"]) < len(owner[d][0]["wd_title"]): owner[d] = (t, d, pat, mk)
counts = collections.defaultdict(lambda: [0, collections.Counter()])
for (mfr, model), n in per_model.items():
    m = re.sub(r"\s+", "", model.upper())
    hits = [(d, t) for t, d, pat, mk in owner.values() if any(k in mfr.upper() for k in mk) and pat.search(m)]
    if not hits: continue
    d, t = max(hits, key=lambda h: len(h[0]))                    # the most specific designation wins (747-8 over 747)
    counts[t["slug"]][0] += n; counts[t["slug"]][1][model] += n
shared = {t["slug"]: owner[d][0]["slug"] for t, d, pat, mk in cands if owner[d][0]["slug"] != t["slug"]}
out = {slug: {"count": c, "models": [f"{m} ({n:,})" for m, n in ms.most_common(6)]} for slug, (c, ms) in counts.items()}
for slug, fam in shared.items():
    if fam in out: out[slug] = {"family": fam}
stamp = datetime.date.fromtimestamp(Path(sys.argv[1]).stat().st_mtime).isoformat()
(ROOT / "data/faa_counts.json").write_text(json.dumps({"as_of": stamp, "source": "https://registry.faa.gov/database/ReleasableAircraft.zip", "types": out}, indent=1), encoding="utf-8")
print(len(out), "types on the U.S. register; e.g.", {k: v["count"] for k, v in list(out.items())[:12]})
