"""Builds the data behind Open Hangar's discovery features (read by cms/hangar.js from the template's features/ folder):

  features/types.json     one compact row per aircraft type: name, category, year, the numeric specs parsed from the
                          sourced spec sheet (metric), outline kind for the size view, ICAO codes, the Commons picture
                          and its credit (from the World Aircraft Catalogue), the standout fact used by "Aircraft of
                          the day", the type's family bucket, where a preserved example is recorded, and the Commons
                          category its cockpit and engine galleries are read from.
  features/fam-<n>.json   aircraft families (Wikidata P279 "subclass of" between aircraft models and families), with
                          the "based on" (P144) and follows / followed by (P155, P156) links, in 16 buckets.
  features/makers.json    per manufacturer: the types it built by year, and its corporate history (Wikidata P1365,
                          P1366, P7888, P155, P156, P749).
  features/spots.json     large and medium airports with an IATA code, for spotter mode (OurAirports).
  features/records.html   the records wall, as plain HTML for the Records page.

Inputs: data/records/*.json, data/world/aircraft.json, data/wd/{candidates,lineage_raw.txt,airframes,maker_links}.json,
data/airports/*.json. The three data/wd files marked "raw" were pulled from the Wikidata Query Service (CC0).
    python tools/features.py"""
import json, os, re, collections, html, hashlib

R = lambda p: json.load(open(p, encoding="utf-8"))
TYPES, MAKERS, MUSEUMS = R("data/records/types.json"), R("data/records/manufacturers.json"), R("data/records/museums.json")
WORLD = R("data/world/aircraft.json")
CAND = R("data/wd/candidates.json")
AIR = R("data/wd/airframes.json")
MKL = R("data/wd/maker_links.json")
OUT = "data/features"
os.makedirs(OUT, exist_ok=True)
esc = lambda s: html.escape(str(s or ""), quote=True)
b36 = lambda n: (lambda f: f(f, n))(lambda f, n: "" if n == 0 else f(f, n // 36) + "0123456789abcdefghijklmnopqrstuvwxyz"[n % 36]) or "0"
qn = lambda q: int(str(q).lstrip("Q"))

world = {qn(w["q"]): w for w in WORLD}
by_slug = {t["slug"]: t for t in TYPES}
q2slug = {qn(t["qid"]): t["slug"] for t in TYPES}

# ----------------------------------------------------------------------------- numbers from the spec sheet
NUM = re.compile(r"[\d][\d,]*(?:\.\d+)?")
def nums(s):
    return [float(x.replace(",", "")) for x in NUM.findall(s or "")]
def first_unit(s, unit):
    """largest value before the given unit in the first clause: '22.7–22.8 m (74–75 ft)' -> 22.8"""
    if not s or s == "Not sourced": return None
    m = re.match(r"\s*([\d.,–\-]+)\s*" + re.escape(unit) + r"\b", s)
    if not m: return None
    v = nums(m.group(1))
    return max(v) if v else None
def speed(s):
    if not s or s == "Not sourced": return None
    k = first_unit(s, "km/h")
    if k: return k
    m = re.search(r"Mach\s*([\d.–]+)", s)
    return round(max(nums(m.group(1))) * 1062) if m else None   # Mach at altitude (~295 m/s), only where no km/h is sourced
def count(s):
    if not s or s == "Not sourced": return None
    v = nums(s.split("(")[0])
    return int(max(v)) if v else None

SPEC = {}
for t in TYPES:
    SPEC[t["slug"]] = {
        "L": first_unit(t["length"], "m"), "S": first_unit(t["wingspan"], "m"), "H": first_unit(t["height"], "m"),
        "W": first_unit(t["mtow"], "kg"), "V": speed(t["max_speed"]), "R": first_unit(t["range"], "km"),
        "C": first_unit(t["ceiling"], "m"), "P": count(t["passengers"]), "B": count(t["produced"])}
# drop values that can't be right for a whole aircraft (bad unit statements in the source)
LIM = {"L": (1, 140), "S": (1, 130), "H": (0.5, 30), "W": (50, 700000), "V": (30, 8000), "R": (5, 45000), "C": (100, 40000), "P": (1, 1000), "B": (1, 1000000)}
for s in SPEC.values():
    for k, (lo, hi) in LIM.items():
        if s[k] is not None and not lo <= s[k] <= hi: s[k] = None

# ----------------------------------------------------------------------------- outline kind for the size view
def kind(t):
    txt = " ".join([t["category"], t["role"], t.get("desc", ""), t["title"]]).lower()
    if re.search(r"helicopter|rotorcraft|gyro|autogiro|tiltrotor", txt): return "heli"
    if re.search(r"airship|zeppelin|blimp|balloon", txt): return "ship"
    if re.search(r"glider|sailplane", txt): return "glider"
    jet = re.search(r"\bjet|turbofan|turbojet|supersonic|mach", txt)
    if re.search(r"fighter|interceptor|attack|strike", txt) and (jet or t["year"] and t["year"] >= 1950): return "fighter"
    if re.search(r"biplane|triplane", txt) or (t["year"] and t["year"] < 1925): return "biplane"
    if jet or (t["category"] in ("Airliners", "Business and utility", "Military transport and support") and t["year"] and t["year"] >= 1958 and not re.search(r"turboprop|piston|propeller", txt)):
        return "jet"
    return "prop"


# values that disagree with the rest of the sheet are left out of the boards and the size view (they stay on the type page,
# as sourced): a length more than 3.5 times the wingspan (a unit slip in the source), and a ceiling above 15,500 m for a
# propeller aircraft, glider, biplane or helicopter (feet recorded as metres)
for t in TYPES:
    s, k = SPEC[t["slug"]], kind(t)
    if s["L"] and s["S"] and s["L"] / s["S"] > 3.5 and k not in ("ship",): s["L"] = None
    if s["C"] and s["C"] > 15500 and k in ("prop", "biplane", "heli", "glider"): s["C"] = None

# ----------------------------------------------------------------------------- families (Wikidata P279, P144, P155/P156)
par, kids, based, led, prev, nxt = (collections.defaultdict(set) for _ in range(6))
for e in open("data/wd/lineage_raw.txt").read().split(","):
    r, rest = e[0], e[1:]
    a, b = (int(x, 36) for x in rest.split("."))
    if a not in world or b not in world: continue
    if r == "s": par[a].add(b); kids[b].add(a)
    elif r == "b": based[a].add(b); led[b].add(a)
    elif r == "f": prev[a].add(b); nxt[b].add(a)
    elif r == "n": nxt[a].add(b); prev[b].add(a)

def desc_count(q, seen=None):
    seen = seen if seen is not None else set()
    for c in kids[q]:
        if c not in seen: seen.add(c); desc_count(c, seen)
    return seen
def root(q):
    seen = {q}
    while par[q]:
        ps = [p for p in par[q] if p not in seen]
        if not ps: break
        q = max(ps, key=lambda p: (p in q2slug, len(kids[p]), -p)); seen.add(q)
    return q

fam_root = {}                                  # hangar slug -> root qid (only when the family has 3+ members)
families = {}                                  # root -> member set
for q, slug in q2slug.items():
    if q not in world: continue
    r = root(q)
    mem = {r} | desc_count(r)
    if len(mem) >= 3:
        fam_root[slug] = r; families[r] = mem
# lineage neighbours of every member, kept as names only
def node(q):
    w = world[q]
    return [b36(q), w["n"], w.get("y") or 0, q2slug.get(q, "")]
buckets = collections.defaultdict(dict)
bucket_of = lambda r: r % 16
for r, mem in families.items():
    fam = {"r": b36(r), "n": world[r]["n"], "m": []}
    rel = set()
    for q in sorted(mem, key=lambda q: (world[q].get("y") or 9999, world[q]["n"])):
        p = [b36(x) for x in par[q] if x in mem]
        row = node(q) + [p]
        lk = {}
        for key, src in (("b", based), ("l", led), ("p", prev), ("n", nxt)):
            v = [x for x in src[q] if x not in mem or key in "pn"]
            if v: lk[key] = [b36(x) for x in v]; rel.update(v)
        if lk: row.append(lk)
        fam["m"].append(row)
    fam["x"] = {b36(q): node(q)[1:] for q in rel if q not in mem}
    buckets[bucket_of(r)][b36(r)] = fam
for n in range(16):
    json.dump(buckets.get(n, {}), open(f"{OUT}/fam-{n}.json", "w", encoding="utf-8"), ensure_ascii=False, separators=(",", ":"))

# ----------------------------------------------------------------------------- where to see one (Wikidata P195 / P276 on individual airframes)
mus_by_q = {qn(u["qid"]): u for u in MUSEUMS}
info = AIR["info"]
see = collections.defaultdict(dict)                                # slug -> museum qid -> count
museum_types = collections.defaultdict(set)                       # museum slug -> type slugs
def hangar_of(q):
    seen, todo = set(), [q]
    while todo:
        x = todo.pop()
        if x in q2slug: return q2slug[x]
        if x in seen: continue
        seen.add(x); todo.extend(par[x])
    return None
for tq, mq, n in AIR["rows"]:
    m = info.get(mq)
    if not m or (m[5] != "true" and qn(mq) not in mus_by_q): continue
    s = hangar_of(qn(tq))
    if not s: continue
    see[s][mq] = see[s].get(mq, 0) + n
SEE = {}
for s, d in see.items():
    rows = []
    for mq, n in sorted(d.items(), key=lambda kv: -kv[1]):
        name, coord, country, place, web, _ = info[mq]
        if re.fullmatch(r"Q\d+", name): continue
        own = mus_by_q.get(qn(mq))
        if own: museum_types[own["slug"]].add(s)
        rows.append([name, place, country, ("museums-" + own["slug"]) if own else "", web, n, mq])
    if rows: SEE[s] = rows

# ----------------------------------------------------------------------------- Commons category (cockpit and engine galleries are read live)
cat_of = {}
for k, c in CAND.items():
    q = c.get("qid") or k
    if c.get("category"): cat_of[str(q) if str(q).startswith("Q") else "Q" + str(q)] = c["category"]

# ----------------------------------------------------------------------------- standout fact for "Aircraft of the day"
LABEL = {"V": ("fast", "top speed", lambda v: f"{v:,.0f} km/h"), "R": ("long-ranged", "range", lambda v: f"{v:,.0f} km"),
         "C": ("high-flying", "ceiling", lambda v: f"{v:,.0f} m"), "S": ("wide", "wingspan", lambda v: f"{v:g} m"),
         "L": ("long", "length", lambda v: f"{v:g} m"), "P": ("roomy", "capacity", lambda v: f"{v:,} people"), "B": ("many-built", "number built", lambda v: f"{v:,}")}
vals = {k: sorted(s[k] for s in SPEC.values() if s[k] is not None) for k in LABEL}
def pct(k, v):
    a = vals[k]; import bisect
    return bisect.bisect_left(a, v) / max(1, len(a) - 1)
SENT = {"V": "Faster than {p}% of the types in the hangar with a sourced top speed: {v}.",
        "R": "Flies farther than {p}% of the types in the hangar with a sourced range: {v}.",
        "C": "Climbs higher than {p}% of the types in the hangar with a sourced ceiling: {v}.",
        "S": "A wider wingspan than {p}% of the types in the hangar: {v}.",
        "L": "Longer than {p}% of the types in the hangar: {v}.",
        "P": "Carries more people than {p}% of the types in the hangar with a sourced capacity: {v}.",
        "B": "Built in greater numbers than {p}% of the types in the hangar: {v} made."}
def fact(t):
    s = SPEC[t["slug"]]
    best = max(((pct(k, s[k]), k) for k in LABEL if s[k] is not None and len(vals[k]) > 30), default=None)
    if best and best[0] >= .8:
        p, k = best
        return SENT[k].format(p=min(99, int(p * 100)), v=LABEL[k][2](int(s[k]) if k in "PB" else s[k]))
    bits = []
    if t["first_flight"] != "Not sourced": bits.append(f"First flew on {t['first_flight'].split(';')[0]}")
    if s["B"]: bits.append(f"{s['B']:,} were built")
    return (" and ".join(bits) + ".") if bits else t["summary"].split(". ")[0] + "."

# ----------------------------------------------------------------------------- types.json
wq = {w.get("p"): w for w in WORLD if w.get("p")}
rows = []
for t in TYPES:
    w, s = wq.get(t["slug"], {}), SPEC[t["slug"]]
    r = {"s": t["slug"], "n": t["title"], "c": t["category"], "r": t["role"], "m": t["manufacturer"].split(";")[0], "y": t["year"] or 0,
         "k": kind(t), "o": w.get("k", 0)}
    for k, v in s.items():
        if v is not None: r[k] = round(v, 2) if isinstance(v, float) else v
    if t["icao"]: r["i"] = t["icao"].replace(" ", "")
    if w.get("t"): r["t"], r["a"], r["l"], r["f"] = w["t"], w.get("a", ""), w.get("l", ""), w.get("i", "")
    r["x"] = fact(t)
    if t["slug"] in fam_root: r["g"] = b36(fam_root[t["slug"]])
    if t["slug"] in SEE: r["u"] = SEE[t["slug"]]
    if cat_of.get(t["qid"]): r["cc"] = cat_of[t["qid"]]
    rows.append(r)
def pick(r, keys): return {k: r[k] for k in keys if k in r}
# Aircraft of the day: a fixed, shuffled list of 366 types that have a photo and a standout fact; the page takes day-of-year.
cand = [r for r in rows if r.get("t") and "%" in r["x"]]
cand.sort(key=lambda r: hashlib.md5(r["s"].encode()).hexdigest())
json.dump([pick(r, "s n c y m r t a l f x".split()) for r in cand[:366]], open(f"{OUT}/daily.json", "w", encoding="utf-8"), ensure_ascii=False, separators=(",", ":"))
# quiz: types with a photo; o (Wikipedia sitelinks) sets how well known a type is (easy round: the best known)
json.dump([pick(r, "s n c y t a l f o".split()) for r in rows if r.get("t")], open(f"{OUT}/quiz.json", "w", encoding="utf-8"), ensure_ascii=False, separators=(",", ":"))
# size to scale: types with a sourced length and wingspan
json.dump([pick(r, "s n c y k L S H".split()) for r in rows if "L" in r and "S" in r], open(f"{OUT}/size.json", "w", encoding="utf-8"), ensure_ascii=False, separators=(",", ":"))
# live: ICAO designator -> [slug, name, category] for the "flying now" board and spotter mode
live = {}
for r in rows:
    for c in r.get("i", "").split(","):
        if c and c not in live: live[c] = [r["s"], r["n"], r["c"]]
json.dump(live, open(f"{OUT}/live.json", "w", encoding="utf-8"), ensure_ascii=False, separators=(",", ":"))
# type pages: family bucket and root, where to see one, Commons category, ICAO codes, size availability
json.dump({r["s"]: pick(r, "g u cc i".split()) | ({"z": 1} if "L" in r and "S" in r else {}) for r in rows}, open(f"{OUT}/pages.json", "w", encoding="utf-8"), ensure_ascii=False, separators=(",", ":"))

# ----------------------------------------------------------------------------- makers.json
maker_by_q = {qn(m["qid"]): m for m in MAKERS}
REL = {"1365": "Took over from", "155": "Took over from", "1366": "Became", "156": "Became", "7888": "Merged into", "749": "Part of"}
hist = collections.defaultdict(list)
for mq, p, oq, label, st, en in MKL:
    if p not in REL or not label or re.fullmatch(r"Q\d+", label): continue
    m = maker_by_q.get(int(mq))
    if not m: continue
    o = maker_by_q.get(int(oq))
    item = [REL[p], label, ("manufacturers-" + o["slug"]) if o else "", st, en]
    if item not in hist[m["slug"]]: hist[m["slug"]].append(item)
MK = {}
for m in MAKERS:
    ts = sorted(([by_slug[s]["year"] or 0, s, by_slug[s]["title"]] for s in m["types"] if s in by_slug), key=lambda x: (x[0] or 9999, x[2]))
    MK[m["slug"]] = {"t": ts, "h": sorted(hist.get(m["slug"], []), key=lambda h: ("Took over from", "Part of", "Merged into", "Became").index(h[0])),
                     "f": m["founded"], "d": m["dissolved"]}
json.dump({"makers": MK, "museums": {k: sorted(v) for k, v in museum_types.items()}}, open(f"{OUT}/makers.json", "w", encoding="utf-8"), ensure_ascii=False, separators=(",", ":"))

# ----------------------------------------------------------------------------- spots.json (spotter mode)
ap = []
for f in sorted(os.listdir("data/airports")):
    if f == "index.json": continue
    for a in R("data/airports/" + f):
        if a[1] in "LM" and a[8]: ap.append([a[0], a[8], a[2], a[6], f[:2], a[3], a[4], a[1]])
json.dump(ap, open(f"{OUT}/spots.json", "w", encoding="utf-8"), ensure_ascii=False, separators=(",", ":"))

# ----------------------------------------------------------------------------- the records wall
def top(k, n=10, rev=True):
    ts = [t for t in TYPES if SPEC[t["slug"]][k] is not None]
    return sorted(ts, key=lambda t: SPEC[t["slug"]][k], reverse=rev)[:n]
FIELD = {"V": "max_speed", "R": "range", "C": "ceiling", "S": "wingspan", "L": "length", "H": "height", "P": "passengers", "B": "produced", "W": "mtow"}
BOARDS = [("V", "Fastest", "Top speed as Wikidata records it. Where only a Mach number is sourced, it is shown as such."),
          ("C", "Highest flying", "Maximum operating altitude (service ceiling)."),
          ("R", "Longest range", "Maximum range as recorded; ferry and combat ranges are not told apart in every source."),
          ("S", "Widest wingspan", "Tip to tip; for helicopters, Wikidata sometimes records the rotor diameter here."),
          ("L", "Longest", "Nose to tail."),
          ("P", "Most people aboard", "Maximum capacity, crew and passengers as the source counts them."),
          ("B", "Most built", "Production totals, all variants of the type."),
          ("W", "Heaviest at takeoff", "Maximum takeoff weight. Only a few types have this value sourced so far, so this board is short.")]
def card(t, k, i):
    w = wq.get(t["slug"], {})
    img = (f'<img src="https://upload.wikimedia.org/wikipedia/commons/{esc(w["t"])}" alt="" loading="lazy" width="500" height="333">' if w.get("t") else '<span class="oh-rec-nopic" aria-hidden="true">✈</span>')
    return (f'<li class="oh-rec-item">{img}<span class="oh-rec-rank">{i}</span><div><a href="aircraft-{t["slug"]}.html">{esc(t["title"])}</a>'
            f'<strong>{esc(t[FIELD[k]].split(";")[0])}</strong><small>{esc(t["manufacturer"].split(";")[0])}{" · " + str(t["year"]) if t["year"] else ""}</small></div></li>')
out = ['<div class="oh-records">', '<nav class="oh-rec-nav" aria-label="Records">' + "".join(f'<a href="#rec-{k.lower()}">{esc(h)}</a>' for k, h, _ in BOARDS) + "</nav>"]
for k, h, note in BOARDS:
    ts = top(k)
    out.append(f'<section class="oh-rec-board" id="rec-{k.lower()}"><h2>{esc(h)}</h2><p class="oh-rec-note">{esc(note)} {len([1 for s in SPEC.values() if s[k] is not None]):,} types have this value sourced.</p><ol>'
               + "".join(card(t, k, i + 1) for i, t in enumerate(ts)) + "</ol></section>")
ff = sorted((t for t in TYPES if t["first_flight_iso"]), key=lambda t: t["first_flight_iso"])
out.append('<section class="oh-rec-board" id="rec-old"><h2>Oldest and newest</h2><p class="oh-rec-note">By the date of the first flight.</p><ol>'
           + "".join(f'<li class="oh-rec-item oh-rec-txt"><span class="oh-rec-rank">{lab}</span><div><a href="aircraft-{t["slug"]}.html">{esc(t["title"])}</a><strong>{esc(t["first_flight"].split(";")[0])}</strong><small>{esc(t["manufacturer"].split(";")[0])}</small></div></li>'
                     for lab, t in (("Oldest", ff[0]), ("2nd", ff[1]), ("3rd", ff[2]), ("Newest", ff[-1]), ("2nd", ff[-2]), ("3rd", ff[-3]))) + "</ol></section>")
out.append('<p class="oh-rec-src"><small>Every figure is the value on the type\'s spec sheet, from Wikidata (CC0); where Wikidata gives several values for different variants, the board uses the highest. A record is only as complete as its sources: a type with no sourced value can\'t appear. Spotted a wrong number? <a href="contact.html">Send a correction with a source</a>.</small></p></div>')
open(f"{OUT}/records.html", "w", encoding="utf-8").write("".join(out))

# ----------------------------------------------------------------------------- report
sz = {f: round(os.path.getsize(f"{OUT}/{f}") / 1024) for f in sorted(os.listdir(OUT))}
print("types", len(rows), "with size", sum(1 for r in rows if "L" in r and "S" in r), "families", len(families), "types in families", len(fam_root),
      "where-to-see", len(SEE), "commons cats", sum(1 for r in rows if "cc" in r), "makers with history", sum(1 for v in MK.values() if v["h"]), "spots", len(ap))
print(sz)
