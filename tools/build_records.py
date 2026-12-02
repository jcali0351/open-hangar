"""Step 2: CMS records from data/raw.json (tools/gather.py). Text is the Wikipedia article itself (CC BY-SA 4.0, credited
with a link to the exact revision), facts are Wikidata statements (CC0), pictures are the article's lead image when it lives
on Wikimedia Commons under a free licence. Nothing about any case is written by hand: the kinds below are sorted from the
Wikipedia categories and titles, dates from Wikidata or the article's own title.
-> data/cms/<collection>.json, data/cms/counts.json, data/cms/map.json, img/photos/<slug>.webp     python tools/build_records.py"""
import io, json, os, re, sys, time, urllib.parse, urllib.request
from concurrent.futures import ThreadPoolExecutor
from PIL import Image
UA = {"User-Agent": "UFOArchiveBuilder/1.0 (https://ufo.tenshisystems.com)"}
esc = lambda s: str(s or "").replace("&", "&amp;").replace("<", "&lt;").replace(">", "&gt;").replace('"', "&quot;")
slugify = lambda s: re.sub(r"[^a-z0-9]+", "-", urllib.parse.unquote(s).lower().replace("&", " and ").replace("'", "").replace("ʻ", "")).strip("-")[:70].strip("-")
I = json.load(open("data/raw.json", encoding="utf-8"))

# ---- 1. tidy the groups
INV = re.compile(r"^(Project |COMETA|Flying Saucer Working Party|Operação Prato|Institute 22|GEIPAN)")
for t in list(I):
    v = I[t]
    if re.search(r"National Defense Authorization Act|Consolidated Appropriations|^Death of |Stonehenge \(building\)|^Gdynia$|^Haguenau$|^Stadio ", t): del I[t]; continue
    if v["group"] == "people" and "Q5" not in v["p31"]:
        if re.search(r"band|musical group", " ".join(v["kinds"]), re.I): del I[t]; continue
        v["group"] = "cases"
    if INV.search(t) and v["group"] in ("cases", "topics"): v["group"] = "investigations"
    if t in ("Black helicopter",): v["group"] = "theories"
    if t.startswith(("List of", "Table of")): v["group"] = "topics"
    if t in ("Monte Musinè", "MOD West Freugh"): v["group"] = "places"
    if t in ("James Harder",): v["group"] = "people"; v["p31"] = ["Q5"]; v["cat"] = "Ufologists"
    if t in ("David Grusch UFO whistleblower claims",): v["group"] = "investigations"
    if t in ("Double Eagle II",): v["group"] = "explanations"

# ---- 2. text: Wikipedia sections as HTML, with the reference sections left out
SKIPSEC = re.compile(r"^(See also|References|Notes|Footnotes|Citations|Sources|Bibliography|Further reading|External links|Gallery|Works|Publications|Filmography|"
                     r"Selected (works|bibliography|publications)|Books|Discography|Explanatory notes|Notes and references|Works cited|Literature)$", re.I)
def sections(text):
    out, head, lvl, buf = [], "", 0, []
    for line in text.split("\n"):
        m = re.match(r"^(=+)\s*(.*?)\s*=+$", line.strip())
        if m:
            out.append((lvl, head, buf)); head, lvl, buf = m.group(2), len(m.group(1)), []
        elif line.strip(): buf.append(line.strip())
    out.append((lvl, head, buf))
    return out
def to_html(text, max_words, lead_only=False):
    html, words, skipping = [], 0, 99
    for lvl, head, paras in sections(text):
        if lvl and lead_only: break
        if lvl and lvl <= skipping: skipping = 99
        if lvl and SKIPSEC.match(head): skipping = lvl; continue
        if lvl > skipping: continue
        paras = [p for p in paras if len(p) > 30]
        if not paras: continue
        if words >= max_words: break
        if head: html.append(f"<h3>{esc(head)}</h3>" if lvl <= 2 else f"<h4>{esc(head)}</h4>")
        for p in paras:
            html.append(f"<p>{esc(p)}</p>"); words += len(p.split())
            if words >= max_words: break
    return "".join(html), words
def summary(text):
    lead = next((p for p in sections(text)[0][2] if len(p) > 40), "")
    if len(lead) <= 520: return lead
    cut = lead[:520].rsplit(". ", 1)[0]
    return cut + "." if len(cut) > 120 else lead[:500].rsplit(" ", 1)[0] + "…"

# ---- 3. kinds, dates, places
LIGHTS = {"Hessdalen lights", "Brown Mountain lights", "Min Min light", "Paulding Light", "The Spooklight", "Longdendale lights", "Naga fireball", "Light of Saratoga",
          "Gurdon Light", "Maco light", "Martebo lights", "Paasselkä devils", "Marfa lights", "Kaikōura lights", "Lubbock Lights", "Phoenix Lights", "Green fireballs"}
def case_kind(t, v):
    c, y = v["cat"], year_of(v)
    if "hoax" in t.lower() or c == "UFO hoaxes" or t in ("Billy Meier", "Cedric Allingham", "Jafr alien invasion"): return "Hoax"
    if t in LIGHTS or re.search(r"\blights?\b|fireball", t, re.I): return "Mystery lights"
    if re.search(r"high-altitude object|drone", t, re.I): return "Unidentified objects and drones"
    if c == "Alien abduction reports" or re.search(r"abduct", t, re.I) or t in ("Travis Walton incident", "Barney and Betty Hill incident", "Antônio Vilas-Boas", "Pascagoula incident"): return "Abduction report"
    if c == "UFO crashes" or t in ("Roswell incident", "Kecksburg UFO incident", "Shag Harbour UFO incident"): return "Crash claim"
    if "aviation" in c.lower() or re.search(r"flight|airport|air force|pilot|dogfight|Mantell|Valentich|Moncla|Nimitz|Manises|Tehran|Alderney|Mainbrace|O'Hare|Freugh|Rissington|Lakenheath|Carson Sink", t, re.I): return "Aviation encounter"
    if re.search(r"photograph|film\b|video", t, re.I) or c == "UFO photographs": return "Photograph or film"
    if y and int(y) < 1900: return "Historical account"
    if c == "Collective UFO sightings" or re.search(r"wave|flap|craze|sightings|airship|Battle of Los Angeles", t, re.I): return "Mass sighting or wave"
    if re.search(r"encounter|monster|landing|case|incident", t, re.I): return "Close encounter or incident"
    return "Sighting"
def year_of(v):
    for k in ("date", "start") + (() if v["group"] == "cases" else ("founded",)):
        if v.get(k) and re.match(r"\d{4}", v[k]): return str(int(v[k][:4]))
    m = re.search(r"\b(1[0-9]{3}|20[0-2][0-9])\b", v["title"])
    if m: return m.group(1)
    if v["group"] == "cases":
        m = re.search(r"\b(1[5-9][0-9]{2}|20[0-2][0-9])\b", summary(v["text"])[:300])
        if m: return m.group(1)
    return ""
MON = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"]
def when(v):
    for k in ("date", "start"):
        d, p = v.get(k), v.get(k + "_prec", 0)
        if d and re.match(r"\d{4}-\d\d-\d\d", d):
            y, m, dd = str(int(d[:4])), int(d[5:7]), int(d[8:10])
            if p >= 11 and m and dd: s = f"{dd} {MON[m - 1]} {y}"
            elif p == 10 and m: s = f"{MON[m - 1]} {y}"
            else: s = y
            if k == "start" and v.get("end", "")[:4] and v["end"][:4] != y: s += " – " + v["end"][:4]
            return s
    return year_of(v)
def life(v):
    b, d = (v.get("born") or "")[:4], (v.get("died") or "")[:4]
    return (b if re.match(r"\d{4}", b) else "") + ("–" + d if re.match(r"\d{4}", d) else "")
def person_role(t, v):
    c = v["cat"]
    if c == "UFO skeptics": return "Skeptic"
    if c == "Ufologists": return "Ufologist"
    if c in ("People associated with ufology", "hand-picked"): return "Associated with ufology"
    return "Witness or figure in a case"

# ---- 4. pictures
os.makedirs("img/photos", exist_ok=True)
def photo(item):
    t, v = item
    p = v.get("photo")
    if not p: return t, None
    dst = f"img/photos/{v['group']}-{slugify(t)}.webp"
    if not os.path.exists(dst):
        for i in range(5):
            try:
                raw = urllib.request.urlopen(urllib.request.Request(p["thumb"], headers=UA), timeout=90).read()
                im = Image.open(io.BytesIO(raw))
                im = im.convert("RGBA") if im.mode in ("P", "LA", "RGBA") else im.convert("RGB")
                if im.mode == "RGBA":
                    bg = Image.new("RGB", im.size, (255, 255, 255)); bg.paste(im, mask=im.split()[3]); im = bg
                if im.width > 1200: im = im.resize((1200, round(im.height * 1200 / im.width)), Image.LANCZOS)
                if im.width < 160 or im.height < 120: return t, None
                im.save(dst, "WEBP", quality=80, method=4); break
            except Exception as e: time.sleep(4 * (i + 1))
    return t, (dst if os.path.exists(dst) else None)
with ThreadPoolExecutor(4) as ex: pics = dict(ex.map(photo, list(I.items())))

# ---- 5. records
FULL = {"cases": 1600, "investigations": 1600, "people": 1200, "organizations": 900, "theories": 1200, "topics": 1400, "explanations": 450, "places": 450}
LEAD_ONLY = {"explanations", "places"}
WP_LIC = '<a href="https://creativecommons.org/licenses/by-sa/4.0/">CC BY-SA 4.0</a>'
out = {k: [] for k in FULL}; mapped = []
for t, v in I.items():
    g = v["group"]
    body, words = to_html(v["text"], FULL[g], lead_only=g in LEAD_ONLY)
    if words < 40: print("too short, left out:", t); continue
    wurl = "https://en.wikipedia.org/wiki/" + urllib.parse.quote(t.replace(" ", "_"))
    perm = f"https://en.wikipedia.org/w/index.php?title={urllib.parse.quote(t.replace(' ', '_'))}&oldid={v['rev']}" if v.get("rev") else wurl
    more = f'<p><em>From the Wikipedia article <a href="{wurl}">{esc(t)}</a>{" (the opening section)" if g in LEAD_ONLY else ""}, under {WP_LIC}. Read the full article and its references on Wikipedia.</em></p>'
    src = [f'<li>Text: <a href="{perm}">Wikipedia, “{esc(t)}”</a> ({WP_LIC}), with its own references.</li>']
    if v["qid"]: src.append(f'<li>Facts: <a href="https://www.wikidata.org/wiki/{v["qid"]}">Wikidata {v["qid"]}</a> (CC0).</li>')
    p, pic = v.get("photo"), pics.get(t)
    credit = ""
    if p and pic:
        lic = f'<a href="{esc(p["license_url"])}">{esc(p["license"])}</a>' if p["license_url"] else esc(p["license"])
        credit = f'<p>Picture: {esc(p["author"])}, {lic}, via <a href="{esc(p["page"])}">Wikimedia Commons</a>.</p>'
        src.append(f'<li>Picture: <a href="{esc(p["page"])}">{esc(p["file"])}</a> on Wikimedia Commons.</li>')
    slug = slugify(t)
    d = {"summary": summary(v["text"]), "story": body + more, "sources": "<ul>" + "".join(src) + "</ul>", "photo_credit": credit, "description": v.get("desc", "")}
    if g == "cases": d.update(kind=case_kind(t, v), date=when(v), year=year_of(v), country=v.get("country", ""))
    elif g == "people": d.update(role=person_role(t, v), life=life(v), country=v.get("country", ""))
    elif g in ("investigations", "organizations"): d.update(years=when(v) if g == "investigations" else (v.get("founded") or "")[:4], country=v.get("country", ""))
    elif g == "places": d.update(country=v.get("country", ""))
    rec = {"title": t, "slug": slug, "data": d}
    if p and pic: rec["photo"] = {"file": pic, "title": f"{g}-{slug}"[:90], "alt": t, "caption": f'{p["author"][:150]}, {p["license"]}, via Wikimedia Commons — {p["page"]}'}
    out[g].append(rec)
    if v["coord"] and g in ("cases", "places", "organizations", "investigations"):
        mapped.append({"t": t, "u": f"{g}-{slug}.html",
                       "g": g, "k": d.get("kind", ""), "y": d.get("year", ""), "lat": round(v["coord"][0], 4), "lon": round(v["coord"][1], 4)})
os.makedirs("data/cms", exist_ok=True)
for g, L in out.items():
    L.sort(key=lambda e: e["title"].lower())
    json.dump(L, open(f"data/cms/{g}.json", "w", encoding="utf-8"), ensure_ascii=False, indent=1)
json.dump(mapped, open("data/cms/map.json", "w", encoding="utf-8"), ensure_ascii=False, separators=(",", ":"))
counts = {g: len(L) for g, L in out.items()}
counts["photos"] = sum(1 for L in out.values() for e in L if e.get("photo")); counts["mapped"] = len(mapped)
counts["words"] = sum(len(re.sub(r"<[^>]+>", " ", e["data"]["story"]).split()) for L in out.values() for e in L)
json.dump(counts, open("data/cms/counts.json", "w"), indent=1)
from collections import Counter
print(counts); print(Counter(e["data"]["kind"] for e in out["cases"])); print(Counter(e["data"]["role"] for e in out["people"]))
