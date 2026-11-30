"""The airports directory from OurAirports (https://ourairports.com/data/, public domain): every open airport and
seaplane base (heliports and closed fields left out), one file per country for the Airports page, with its runways.
    python tools/airports.py <folder with airports.csv, runways.csv, countries.csv>
  -> data/airports/<CC>.json (rows: [ident, kind, name, lat, lon, elevation_ft, town, region, iata, scheduled,
     longest runway ft, surface, runways, wikipedia]) and data/airports/index.json (countries with counts)."""
import csv, json, sys, collections
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
SRC = Path(sys.argv[1])
read = lambda n: list(csv.DictReader(open(SRC / n, encoding="utf-8")))
KIND = {"large_airport": "L", "medium_airport": "M", "small_airport": "S", "seaplane_base": "W"}
SURF = {"ASP": "asphalt", "ASPH": "asphalt", "CON": "concrete", "CONC": "concrete", "TURF": "grass", "GRS": "grass", "GRASS": "grass", "GRVL": "gravel", "GRV": "gravel",
        "DIRT": "dirt", "WATER": "water", "SAND": "sand", "SNOW": "snow", "ICE": "ice", "PEM": "asphalt", "BIT": "bitumen", "COP": "composite", "UNK": ""}
runs = collections.defaultdict(list)
for r in read("runways.csv"):
    if r["closed"] == "1": continue
    try: L = int(float(r["length_ft"] or 0))
    except ValueError: L = 0
    runs[r["airport_ref"]].append((L, (r["surface"] or "").upper(), f'{r["le_ident"]}/{r["he_ident"]}'.strip("/")))
def surface(s):
    s = s.split("-")[0].split(" ")[0].split("/")[0]
    return SURF.get(s, s.lower()[:12])
names = {c["code"]: c["name"] for c in read("countries.csv")}
by = collections.defaultdict(list)
for a in read("airports.csv"):
    k = KIND.get(a["type"])
    if not k: continue
    rs = sorted(runs.get(a["id"], []), reverse=True)
    try: el = int(float(a["elevation_ft"])) if a["elevation_ft"] else ""
    except ValueError: el = ""
    by[a["iso_country"]].append([a["ident"], k, a["name"], round(float(a["latitude_deg"]), 4), round(float(a["longitude_deg"]), 4), el, a["municipality"],
                                 a["iso_region"].split("-", 1)[-1], a["iata_code"], 1 if a["scheduled_service"] == "yes" else 0,
                                 rs[0][0] if rs else "", surface(rs[0][1]) if rs else "", ", ".join(x[2] for x in rs[:6]), a["wikipedia_link"]])
out = ROOT / "data/airports"; out.mkdir(parents=True, exist_ok=True)
for old in out.glob("*.json"): old.unlink()
order = {"L": 0, "M": 1, "S": 2, "W": 3}
for cc, rows in by.items():
    rows.sort(key=lambda r: (order[r[1]], r[2]))
    (out / f"{cc}.json").write_text(json.dumps(rows, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
idx = {cc: {"name": names.get(cc, cc), "n": len(rows), "large": sum(1 for r in rows if r[1] == "L")} for cc, rows in by.items()}
(out / "index.json").write_text(json.dumps({"source": "OurAirports (public domain)", "countries": idx}, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
print(sum(len(v) for v in by.values()), "airports in", len(by), "countries; US:", len(by["US"]))
