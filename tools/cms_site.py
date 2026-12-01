"""Writes tools/cms-build.js: the script that builds (or refreshes) the Open Hangar site in the Tenshi CMS
(cms.tenshisystems.com) through its own API, from data/records/*.json.

Run it in a browser tab signed in to the CMS:
    window.OH = { raw: "https://raw.githubusercontent.com/jcali0351/open-hangar/<commit>/" };   // optional: siteId, deploy
    eval(await (await fetch(OH.raw + "tools/cms-build.js")).text());
Progress is in window.OH_LOG; window.OH_DONE turns true at the end. It never deletes a site. Run again on the same
site (OH.siteId) and it updates what it made: pictures already uploaded (by title) and entries (by slug) are reused."""
import json, os, re

R = lambda p: json.load(open(p, encoding="utf-8"))
TYPES, PHOTOS, MAKERS, MUSEUMS = (R(f"data/records/{n}.json") for n in ("types", "photos", "manufacturers", "museums"))
esc = lambda s: str(s or "").replace("&", "&amp;").replace("<", "&lt;").replace(">", "&gt;").replace('"', "&quot;")
type_by_slug = {t["slug"]: t for t in TYPES}
WD = "https://www.wikidata.org/wiki/"
WP_LIC = '<a href="https://creativecommons.org/licenses/by-sa/4.0/">CC BY-SA 4.0</a>'

def lic_link(lic, url):
    return f'<a href="{esc(url)}">{esc(lic)}</a>' if url else esc(lic)

def credit_html(c):
    return f'{esc(c["author"])}, {lic_link(c["license"], c.get("license_url"))}, via <a href="{esc(c["page"])}">Wikimedia Commons</a>'

def wiki_html(lead, url, title):
    if not lead: return ""
    return ("<blockquote>" + "".join(f"<p>{esc(p)}</p>" for p in lead) + "</blockquote>"
            + f'<p><small>From the Wikipedia article <a href="{esc(url)}">{esc(title)}</a>, licensed {WP_LIC}. Read the full article for its sources.</small></p>')

# ----------------------------------------------------------------------------------------- content types
CATS = ["Airliners", "Business and utility", "General aviation", "Military jets", "Military transport and support", "Helicopters", "Historic and warbirds", "Experimental and unmanned"]
T_FIELDS = ([{"name": "picture", "label": "Photograph", "type": "media"}] + [{"name": f"picture_{i}", "label": f"Photograph {i}", "type": "media", "show": False} for i in range(2, 6)] + [
    {"name": "category", "label": "Category", "type": "select", "options": CATS, "filter": True, "show": False},
    {"name": "use", "label": "Civil or military", "type": "select", "options": ["Civil", "Military"], "show": False},
    {"name": "role", "label": "Role", "type": "text", "show": False},
    {"name": "manufacturer", "label": "Manufacturer", "type": "text", "show": True},
    {"name": "country", "label": "Country", "type": "text", "show": False},
    {"name": "first_flight", "label": "First flight", "type": "text", "show": True},
    {"name": "engines", "label": "Engines", "type": "text", "show": False},
    {"name": "produced", "label": "Number built", "type": "text", "show": False},
    {"name": "length", "label": "Length", "type": "text", "show": False},
    {"name": "wingspan", "label": "Wingspan", "type": "text", "show": False},
    {"name": "height", "label": "Height", "type": "text", "show": False},
    {"name": "mtow", "label": "Maximum takeoff weight", "type": "text", "show": False},
    {"name": "max_speed", "label": "Speed", "type": "text", "show": False},
    {"name": "range", "label": "Range", "type": "text", "show": False},
    {"name": "ceiling", "label": "Maximum operating altitude", "type": "text", "show": False},
    {"name": "passengers", "label": "Maximum capacity (people)", "type": "text", "show": False},
    {"name": "us_register", "label": "On the U.S. civil register", "type": "text", "show": False},
    {"name": "icao", "label": "ICAO type codes", "type": "text", "show": False},
    {"name": "wikidata", "label": "Wikidata item", "type": "text", "show": False},
    {"name": "summary", "label": "Overview", "type": "textarea", "show": False, "required": True},
    {"name": "description", "label": "From Wikipedia", "type": "rich", "show": False},
    {"name": "photos", "label": "Photographs", "type": "rich", "show": False},
    {"name": "sources", "label": "Sources", "type": "rich", "show": False},
])
P_FIELDS = [
    {"name": "picture", "label": "Photograph", "type": "media"},
    {"name": "photographer", "label": "Photographer", "type": "text", "show": True},
    {"name": "license", "label": "License", "type": "text", "show": True},
    {"name": "subject", "label": "Subject", "type": "select", "options": ["Airliners", "Military jets", "Warbirds", "General aviation", "Helicopters", "Airshows", "Airports and runways", "Sky and sunsets"], "filter": True, "show": False},
    {"name": "reuse", "label": "Reuse", "type": "select", "options": ["Public domain or CC0", "CC BY (credit)", "CC BY-SA (share-alike)"], "filter": True, "show": False},
    {"name": "aircraft", "label": "Aircraft type", "type": "text", "show": False},
    {"name": "caption", "label": "Description", "type": "textarea", "show": False},
    {"name": "rights", "label": "Credit and license", "type": "rich", "show": False},
]
M_FIELDS = [
    {"name": "picture", "label": "Photograph", "type": "media"},
    {"name": "country", "label": "Country", "type": "text", "show": True},
    {"name": "founded", "label": "Founded", "type": "text", "show": True},
    {"name": "dissolved", "label": "Dissolved", "type": "text", "show": False},
    {"name": "headquarters", "label": "Headquarters", "type": "text", "show": False},
    {"name": "website", "label": "Website", "type": "link", "show": False},
    {"name": "summary", "label": "Overview", "type": "textarea", "show": False},
    {"name": "types", "label": "Types in Open Hangar", "type": "rich", "show": False},
    {"name": "description", "label": "From Wikipedia", "type": "rich", "show": False},
    {"name": "sources", "label": "Sources", "type": "rich", "show": False},
]
U_FIELDS = [
    {"name": "picture", "label": "Photograph", "type": "media"},
    {"name": "place", "label": "Place", "type": "text", "show": True},
    {"name": "country", "label": "Country", "type": "text", "show": True},
    {"name": "founded", "label": "Opened", "type": "text", "show": False},
    {"name": "website", "label": "Website", "type": "link", "show": False},
    {"name": "summary", "label": "Overview", "type": "textarea", "show": False},
    {"name": "description", "label": "From Wikipedia", "type": "rich", "show": False},
    {"name": "photo", "label": "Photograph credit", "type": "rich", "show": False},
    {"name": "sources", "label": "Sources", "type": "rich", "show": False},
]
CONTENT = {
    "types": {"name": "Aircraft types", "singular": "Aircraft type", "slug": "aircraft", "fields": T_FIELDS},
    "photos": {"name": "Photographs", "singular": "Photograph", "slug": "photo", "fields": P_FIELDS},
    "makers": {"name": "Manufacturers", "singular": "Manufacturer", "slug": "manufacturers", "fields": M_FIELDS},
    "museums": {"name": "Museums", "singular": "Museum", "slug": "museums", "fields": U_FIELDS},
}

# ----------------------------------------------------------------------------------------- entries
DATASET = "https://github.com/jcali0351/open-hangar/blob/main/data/records/types.json"
def type_entry(t):
    d = {k: t[k] for k in ("category", "use", "role", "manufacturer", "country", "first_flight", "engines", "produced", "length", "wingspan", "height",
                           "mtow", "max_speed", "range", "ceiling", "passengers", "icao", "us_register")}
    d["wikidata"] = t["qid"]
    for i, p in enumerate(t["photos"][:5]):
        d["picture" if i == 0 else f"picture_{i + 1}"] = {"photo": p["id"]}
    d["summary"] = t["summary"]
    d["description"] = wiki_html(t["wiki_lead"], t["wiki_url"], t["wd_title"])
    d["photos"] = ('<ul class="oh-credits">' + "".join(f"<li>{credit_html(c)}</li>" for c in t["photos"][:5]) + "</ul>"
                   + '<p><small>Each photograph keeps its own license. Open any of them in the <a href="gallery.html">gallery</a> for its full record.</small></p>') if t["photos"] else \
                  '<p>No photograph of this type is in the hangar yet. Have one you took, or a public-domain or openly licensed file? <a href="submit.html">Submit it</a>.</p>'
    d["sources"] = ("<ul>" + f'<li>Specifications, dates and makers: <a href="{WD}{t["qid"]}">Wikidata {t["qid"]}</a> (CC0), converted to metric and imperial units. '
                    "Where Wikidata records several values (different variants), the range is shown; where it records none, the field reads “Not sourced”.</li>"
                    + (f'<li>Overview text: <a href="{esc(t["wiki_url"])}">Wikipedia: {esc(t["wd_title"])}</a> ({WP_LIC}).</li>' if t["wiki_url"] else "")
                    + (f'<li>U.S. civil register: the <a href="https://registry.faa.gov/aircraftinquiry/">FAA aircraft registry</a> download, valid registrations counted by model ({esc(", ".join(t["faa_models"][:4]))}). Only totals are shown, never owners.</li>' if t.get("faa_models") else "")
                    + "<li>Photographs: the Wikimedia Commons file pages linked above.</li>"
                    + f'<li>This record as open data: <a href="{DATASET}">data/records/types.json</a> (ODbL).</li></ul>'
                    + "<p><small>Not an official registry or a flight manual. For certificated types, the authority's Type Certificate Data Sheet is the final word. "
                    "Spotted an error? <a href=\"contact.html\">Send a correction with a source</a>.</small></p>")
    return {"title": t["title"], "slug": t["slug"], "data": d}

def photo_entry(p):
    t = type_by_slug.get(p["type_slug"])
    rights = (f"<p>Photo: {credit_html({'author': p['author'], 'license': p['license'], 'license_url': p['license_url'], 'page': p['page']})}.</p>"
              + (f'<p>Aircraft: <a href="aircraft-{t["slug"]}.html">{esc(t["title"])}</a>.</p>' if t else "")
              + "<p>Location data (EXIF) was stripped from the copy shown here. The license above applies to the photograph; reuse it on those terms "
                "and credit the photographer as shown.</p>"
              + ("<p><strong>Identifiable people:</strong> Wikimedia Commons notes personality rights for this photo. Don't use it to suggest that anyone shown endorses anything.</p>" if p["personality"] else "")
              + '<p><small>Think this file appears in error? See <a href="rights.html">Rights and takedown</a>.</small></p>')
    return {"title": p["title"], "slug": p["id"][:60].strip("-"), "data": {"picture": {"photo": p["id"]}, "photographer": p["author"], "license": p["license"],
            "subject": p["category"], "reuse": p["reuse"], "aircraft": t["title"] if t else "", "caption": p["caption"], "rights": rights}}

def maker_entry(m):
    ts = [type_by_slug[s] for s in m["types"]]
    summary = (m["title"] + (f" is a {m['desc']}" if m["desc"] else "") + "." + (f" Founded in {m['founded']}" if m["founded"] else "")
               + (f", it was dissolved in {m['dissolved']}" if m["dissolved"] and m["founded"] else (f" Dissolved in {m['dissolved']}" if m["dissolved"] else ""))
               + ("." if m["founded"] or m["dissolved"] else ""))
    return {"title": m["title"], "slug": m["slug"], "data": {
        "picture": {"photo": m["picture"]} if m["picture"] else "", "country": m["country"], "founded": m["founded"], "dissolved": m["dissolved"],
        "headquarters": m["headquarters"], "website": m["website"], "summary": re.sub(r"\.\.", ".", summary),
        "types": "<ul>" + "".join(f'<li><a href="aircraft-{t["slug"]}.html">{esc(t["title"])}</a> ({esc(t["first_flight"].split(";")[0]) if t["first_flight"] != "Not sourced" else "first flight not sourced"})</li>' for t in ts) + "</ul>",
        "description": wiki_html(m["wiki_lead"], m["wiki_url"], m["wiki_url"].rsplit("/wiki/", 1)[-1].replace("_", " ")),
        "sources": f'<ul><li><a href="{WD}{m["qid"]}">Wikidata {m["qid"]}</a> (CC0): country, dates, headquarters and website.</li>'
                   + (f'<li><a href="{esc(m["wiki_url"])}">Wikipedia</a> ({WP_LIC}): the overview quoted above.</li>' if m["wiki_lead"] else "") + "</ul>"}}

def museum_entry(u):
    ph = u["photo"]
    summary = u["title"] + (f" is a {u['desc']}" if u["desc"] else " is an aviation museum") + (f" in {u['place']}, {u['country']}" if u["place"] and u["country"] else "") + "."
    return {"title": u["title"], "slug": u["slug"], "data": {
        "picture": {"museum": u["slug"]}, "place": u["place"], "country": u["country"], "founded": u["founded"], "website": u["website"], "summary": summary,
        "description": wiki_html(u["wiki_lead"], u["wiki_url"], u["wiki_url"].rsplit("/wiki/", 1)[-1].replace("_", " ")),
        "photo": f"<p>Photo: {credit_html(ph)}.</p>",
        "sources": f'<ul><li><a href="{WD}{u["qid"]}">Wikidata {u["qid"]}</a> (CC0): place, opening year and website.</li>'
                   + (f'<li><a href="{esc(u["wiki_url"])}">Wikipedia</a> ({WP_LIC}): the overview quoted above.</li>' if u["wiki_lead"] else "")
                   + "</ul><p><small>Opening hours and admission change: check the museum's own website before you go.</small></p>"}}

# ----------------------------------------------------------------------------------------- media to upload
HERO = ["boeing-747-landing-at-barcelona-in-a-golden-sunset", "f-22-raptor-flying-at-twilight-190728-f-va182-1014", "supermarine-spitfire-lf-xvie-te311",
        "lufthansa-a380-d-aimc-and-vision-of-the-seas-at-boston", "de-havilland-canada-dhc-2-beaver-ketchikan-alaska",
        "a-u-2-dragon-lady-flies-over-the-golden-gate-bridge-near-san-francisco-cali", "black-hawk-helicopter-flying-into-the-sunset-united-states-army"]
pid = {p["id"]: p for p in PHOTOS}
HERO = [next(i for i in pid if i.startswith(h[:50])) for h in HERO]
upload = []
for p in PHOTOS:
    upload.append({"title": p["id"], "path": f"img/photos/{p['id']}.webp", "alt": (p["type"] + ": " if p["type"] else "") + p["title"],
                   "caption": f'{p["author"]}, {p["license"]}, via Wikimedia Commons — {p["page"]}', "category": "Wikimedia Commons", "tags": "hero-slide" if p["id"] in HERO else ""})
for u in MUSEUMS:
    upload.append({"title": "museum-" + u["slug"], "path": f"img/museums/{u['slug']}.webp", "alt": u["title"],
                   "caption": f'{u["photo"]["author"]}, {u["photo"]["license"]}, via Wikimedia Commons — {u["photo"]["page"]}', "category": "Wikimedia Commons", "tags": ""})
upload.append({"title": "open-hangar-logo-gray", "path": "img/brand/open-hangar-logo.png", "alt": "Open Hangar", "caption": "Open Hangar logo (gray, for the dark header)", "category": "Brand", "tags": ""})
# hero slides in the order above, first
upload.sort(key=lambda u: HERO.index(u["title"]) if u["title"] in HERO else 99)

# ----------------------------------------------------------------------------------------- the compare and timeline blocks
def compare_html():
    out = ['<div class="oh-compare"><div class="oh-compare-list"><p>Choose any two aircraft types to set their spec sheets side by side. '
           'Without JavaScript, open each type from this list:</p>']
    for c in CATS:
        ts = [t for t in TYPES if t["category"] == c]
        out.append(f"<h3>{esc(c)}</h3><ul title=\"{esc(c)}\">" + "".join(f'<li><a href="aircraft-{t["slug"]}.html">{esc(t["title"])}</a></li>' for t in sorted(ts, key=lambda x: x["title"])) + "</ul>")
    out.append("</div></div>")
    return "".join(out)

def timeline_html():
    ts = sorted([t for t in TYPES if t["first_flight_iso"]], key=lambda t: t["first_flight_iso"])
    out = ['<div class="oh-timeline"><div class="oh-tl-chips" role="group" aria-label="Show"><button type="button">All</button>'
           + "".join(f'<button type="button">{esc(c)}</button>' for c in CATS) + "</div>"]
    dec = None
    for t in ts:
        d = t["era"]
        if d != dec:
            if dec: out.append("</ol></section>")
            out.append(f'<section class="oh-tl-decade"><h2>{d}</h2><ol>'); dec = d
        out.append(f'<li class="oh-tl-item" title="{esc(t["category"])}"><div><span class="oh-tl-date">{esc(t["first_flight"].split(";")[0])}</span>'
                   f'<a href="aircraft-{t["slug"]}.html">{esc(t["title"])}</a><small>{esc(t["role"])} · {esc(t["manufacturer"])}</small></div></li>')
    out.append("</ol></section></div>")
    return "".join(out)

ICAO_LINES = "\n".join(f'{t["icao"]} = aircraft-{t["slug"]}' for t in TYPES if t["icao"])
n_types, n_photos, n_pic_types = len(TYPES), len(PHOTOS), sum(1 for t in TYPES if t["photos"])
_ff = sorted((t for t in TYPES if t["first_flight_iso"]), key=lambda t: t["first_flight_iso"])
FIRST, LAST = _ff[0], _ff[-1]
N_CATS = len({t["category"] for t in TYPES})
WORDS = {7: "seven", 8: "eight", 9: "nine"}

AIRPORT_FILES = sorted(f for f in os.listdir("data/airports") if f.endswith(".json")) if os.path.isdir("data/airports") else []
AP = json.load(open("data/airports/index.json", encoding="utf-8")) if AIRPORT_FILES else {"countries": {}}
DATA = {"content": CONTENT, "airport_files": AIRPORT_FILES, "airport_total": sum(c["n"] for c in AP["countries"].values()), "airport_countries": len(AP["countries"]), "types": [type_entry(t) for t in TYPES], "photos": [photo_entry(p) for p in PHOTOS], "makers": [maker_entry(m) for m in MAKERS],
        "museums": [museum_entry(u) for u in MUSEUMS], "upload": upload, "compare": compare_html(), "timeline": timeline_html(), "icao": ICAO_LINES,
        "hero": HERO[0], "counts": {"types": n_types, "photos": n_photos, "makers": len(MAKERS), "museums": len(MUSEUMS), "pic_types": n_pic_types, "cats": WORDS.get(N_CATS, str(N_CATS)), "y0": FIRST["year"], "y1": LAST["year"], "t0": FIRST["title"], "t1": LAST["title"], "span": (LAST["year"] - FIRST["year"]) // 10 * 10}}

PAGES_JS = r"""
  const C = DATA.counts;
  order.push(await page("index", "Home", [
    nb("hero", { kicker: "A public gallery of aircraft images and specifications", heading: "Open Hangar",
      text: "Look at the airplane, read the plate, compare the numbers, and reuse what the license allows. " + C.types + " aircraft types, from the " + C.t0 + " (" + C.y0 + ") to the " + C.t1 + " (" + C.y1 + "), each with a sourced spec sheet and " + C.photos + " openly licensed photographs, every one of them credited.",
      button_text: "Browse the gallery", button_link: "gallery", call_button: false, image: media[DATA.hero] || "", layout: "background" }),
    nb("gallery", { heading: "", source: "tag", tag: "hero-slide", layout: "grid", columns: "4", captions: true, lightbox: true, limit: 8 }),
    nb("text", { heading: "Look first, then read the plate", body: "<p>Open Hangar is a free, public visual repository of aircraft. Open the <a href=\"gallery.html\">gallery</a> and filter by subject or by how a photo may be reused. Open any of the " + C.types + " <a href=\"aircraft.html\">aircraft types</a> for a photo carousel beside a spec sheet: first flight, makers, engines, dimensions and the number built, every value with its source. Set two types <a href=\"compare.html\">side by side</a>, walk ninety years of first flights on the <a href=\"timeline.html\">timeline</a>, or watch the aircraft overhead right now on the <a href=\"air-traffic.html\">live air traffic map</a>.</p>" }),
    coll("types", { heading: "In the hangar", intro: "Airliners, business jets, trainers, fighters, helicopters and warbirds. Each record leads with photographs and keeps its sources one click away.", limit: 6, search: false, filters: false }),
    nb("flight_map", { heading: "Overhead right now", intro: "Aircraft broadcasting their position over the New York area, from the open ADS-B networks. Pan anywhere in the world; click an aircraft for its altitude, speed and type, and a link to that type's page when it's in the hangar.", layout: "compact", height: "medium", full_page: "air-traffic", type_pages: DATA.icao }),
    coll("photos", { heading: "From the gallery", intro: "Photographs from Wikimedia Commons contributors, the U.S. armed forces, NASA and the National Park Service. Each one carries its photographer and license.", columns: "4", limit: 8, search: false, filters: false }),
    nb("columns", { heading: "How it works", style: "cards", areas: [
      { heading: "Browse", text: "<p>Open a gallery, a type page, a comparison or the first-flight timeline. No account is needed to look, and nothing tracks you.</p>", button_text: "Open the gallery", button_link: "gallery" },
      { heading: "Read the plate", text: "<p>Every spec sheet cites its sources. If a number isn't sourced, it reads “Not sourced”: Open Hangar never fills a field with a guess.</p>", button_text: "Our sources", button_link: "sources" },
      { heading: "Contribute and download", text: "<p>Photographers and museums can submit rights-cleared images. Published records and photo credits are open data.</p>", button_text: "Open data", button_link: "data" } ] }),
    nb("text", { heading: "Every photograph is credited and licensed", body: "<p>We accept photographs their contributors own, Creative Commons files and public-domain works. Each one shows its photographer and license where it appears, and links to its source. If you believe a file appears in error, use the <a href=\"rights.html\">takedown path</a>. We never claim official photographs as our own.</p><p><small>Open Hangar is a free public project from Tenshi Systems. It is a visual repository and a type directory: not an official aircraft registry, not a flight manual, and not a government or manufacturer site.</small></p>" }),
    nb("cta", { heading: "Have a photograph the hangar should show?", text: "A photo you took, or a public-domain or Creative Commons file of an aircraft type we should show more clearly. Send it; we'll check the rights and, if it meets the guidelines, publish it with your credit.", button_text: "Submit a photograph", button_link: "submit" }),
  ], { in_menu: false, seo_title: "Open Hangar — A Public Gallery of Aircraft Images and Specifications", seo_description: "Openly licensed aircraft photographs beside sourced spec sheets: " + C.types + " types from airliners to warbirds, a compare tool, a first-flight timeline and live air traffic." }));
  order.push(await page("gallery", "Gallery", [
    nb("text", { heading: "The gallery", body: "<p>" + C.photos + " photographs of airliners, fighters, warbirds, light aircraft, helicopters, airshows, airports and evening skies. Filter by subject, or by reuse terms if you need, say, only public-domain images for a classroom. Open a photo for its full record: photographer, license, source and the aircraft type it shows.</p>" }),
    coll("photos", { heading: "All photographs", columns: "4", filters: true, search: true }),
  ], { seo_description: C.photos + " openly licensed aircraft photographs, each credited, filterable by subject and by reuse terms." }));
  order.push(await page("aircraft", "Aircraft types", [
    nb("text", { heading: "Aircraft types", body: "<p>" + C.types + " types in " + C.cats + " categories, from " + C.y0 + " to " + C.y1 + " by first flight. Every type page puts a photo carousel beside its spec sheet, and every value on the sheet comes from Wikidata with a link to the item; where no source gives a value, the field says so. " + C.pic_types + " of the types already have photographs.</p>" }),
    coll("types", { heading: "All types", filters: true, search: true }),
  ], { seo_description: C.types + " aircraft types with photographs and sourced spec sheets: airliners, business jets, general aviation, military jets, transports, helicopters and warbirds." }));
  order.push(await page("compare", "Compare", [
    nb("text", { heading: "Compare two types", body: "<p>Two spec sheets, aligned row by row so range sits beside range and length beside length. Pick the types below; the address updates, so you can share the comparison.</p>" }),
    nb("html", { html: DATA.compare }),
  ], { seo_description: "Compare two aircraft types side by side: first flight, engines, dimensions, weights, range and the number built, every value sourced." }));
  order.push(await page("timeline", "Timeline", [
    nb("text", { heading: "First flights", body: "<p>More than " + C.span + " years of aviation by the day each type first flew, from the " + C.t0 + " in " + C.y0 + " to the " + C.t1 + " in " + C.y1 + ". Filter by category, and open any type for its photographs and spec sheet. Dates come from Wikidata.</p>" }),
    nb("html", { html: DATA.timeline }),
  ], { seo_description: "A timeline of first flights, " + C.y0 + " to " + C.y1 + ", for every aircraft type in Open Hangar." }));
  order.push(await page("manufacturers", "Manufacturers", [
    nb("text", { heading: "Manufacturers", body: "<p>The companies and design bureaus behind the types in the hangar, with where and when they were founded and the types they built. Many changed names or merged; each record follows Wikidata.</p>" }),
    coll("makers", { heading: "All manufacturers", search: true, filters: false, sort: "title" }),
  ], { seo_description: "Aircraft manufacturers in Open Hangar: Airbus, Boeing, Lockheed, de Havilland Canada, Supermarine and more, with their types." }));
  order.push(await page("museums", "Museums", [
    nb("text", { heading: "Aviation museums", body: "<p>" + C.museums + " of the world's best-known aviation museums, where many of these types are preserved and on display. Hours and admission change, so check each museum's own website before you go.</p>" }),
    coll("museums", { heading: "Museums", search: true, filters: false }),
  ], { seo_description: "Aviation museums around the world, from the National Air and Space Museum to the Musée de l'Air." }));
  order.push(await page("airports", "Airports", [
    nb("text", { heading: "Airports of the world", body: "<p>" + DATA.airport_total.toLocaleString("en-US") + " airports and seaplane bases in " + DATA.airport_countries + " countries and territories, from the large hubs to grass strips: their codes, runways and elevation. Choose a country, narrow by size, or search by name, town or code, then watch the traffic there on the live map.</p><p><small>From <a href=\"https://ourairports.com/\">OurAirports</a> (public domain), kept up to date by its volunteers. Heliports and closed airfields are left out. Never use this for navigation: pilots use official charts and NOTAMs.</small></p>" }),
    nb("html", { html: '<div class="oh-airports"><p>The airports directory needs JavaScript. The data: <a href="https://ourairports.com/data/">OurAirports</a>.</p></div>' }),
  ], { in_menu: false, seo_description: "Every airport in the world by country, from OurAirports: codes, runways and elevation, linked to live air traffic." }));
  order.push(await page("air-traffic", "Air traffic", [
    nb("flight_map", { heading: "", layout: "full", height: "screen", type_pages: DATA.icao }),
    nb("text", { heading: "About the live map", body: "<p>Aircraft with ADS-B transponders broadcast their position, altitude and speed. Volunteer receivers around the world pick those signals up and share them through the open networks <a href=\"https://adsb.lol/\">adsb.lol</a> (data under the Open Database License) and the <a href=\"https://opensky-network.org/\">OpenSky Network</a>. Open Hangar asks those networks for the part of the map you are looking at and shares each answer between visitors for a few seconds.</p><ul><li><strong>Not everything appears.</strong> Some aircraft don't carry ADS-B, some operators ask for their aircraft to be hidden, and coverage is thin over oceans and remote areas.</li><li><strong>Positions can lag.</strong> Between updates each aircraft glides along its last known track; the real position can differ.</li><li><strong>Never for navigation.</strong> This map is for curiosity and learning only.</li></ul><p>Click an aircraft for its altitude, ground speed, heading and type. When the type is in the hangar, the panel links to its page.</p>" }),
  ], { in_menu: false, seo_description: "A live map of the aircraft in the sky right now, from open ADS-B networks, linked to Open Hangar's type pages." }));
  order.push(await page("about", "About", [nb("text", { heading: "About Open Hangar", body:
    "<p>Open Hangar is a free, open, public visual repository of aircraft photographs and type specifications. Anyone can browse the gallery and the spec sheets, compare two types side by side, walk the first-flight timeline and follow live air traffic. There's no account, no shop and no advertising.</p>" +
    "<p>People who want to look at an aircraft and then read a sober spec sheet usually bounce between photo boards, encyclopedia pages, museum sites and official certificates. The open pieces already exist, from Wikimedia Commons and Wikidata to public-domain government imagery. Open Hangar brings them into one place to browse, with a rights trail on every file.</p>" +
    "<h3>What it is, and isn't</h3><ul><li>A gallery and a type directory, with sources on every value.</li><li>Not an official aircraft registry, not a flight manual, and not a government or manufacturer site. It implies no endorsement by the FAA, NASA, the Smithsonian, the Department of Defense or any manufacturer.</li></ul>" +
    "<h3>How the records are built</h3><p>Specifications, dates and makers come from <a href=\"https://www.wikidata.org/\">Wikidata</a> (CC0), converted to metric and imperial units by a script, never typed by hand. Overviews quote the lead of each type's Wikipedia article under CC BY-SA 4.0. Photographs come from <a href=\"https://commons.wikimedia.org/\">Wikimedia Commons</a>, and each file's photographer and license were checked against its Commons page. The scripts and data are in the <a href=\"https://github.com/jcali0351/open-hangar\">project repository</a>.</p>" +
    "<h3>Stewardship</h3><p>Tenshi Systems engineers and hosts the project. The data, where the license applies, and the photographs, under each file's own license, are for the public. See <a href=\"sources.html\">Sources</a>, <a href=\"rights.html\">Rights and takedown</a>, <a href=\"data.html\">Open data</a> and the <a href=\"guidelines.html\">contributor guidelines</a>.</p>" })]));
  order.push(await page("sources", "Sources", [nb("text", { heading: "Data and image sources", body:
    "<p>Open Hangar cites where each value and each picture comes from. A blank, shown as “Not sourced”, is better than an unsourced number.</p>" +
    "<h3>Specifications and history</h3><ul><li><strong><a href=\"https://www.wikidata.org/\">Wikidata</a></strong> (CC0): first flight, service dates, manufacturers, countries, engines, dimensions, weights, range, ceiling and the number built. Each type page links its Wikidata item. Where Wikidata holds several values for different variants, Open Hangar shows the range; where two figures disagree, it says so.</li>" +
    "<li><strong><a href=\"https://en.wikipedia.org/\">Wikipedia</a></strong> (CC BY-SA 4.0): the overview quoted on each type, manufacturer and museum page, with a link to the article and its own sources.</li>" +
    "<li><strong>FAA Type Certificate Data Sheets</strong>, browsable in the <a href=\"https://drs.faa.gov/browse\">FAA Dynamic Regulatory System</a>: the official word on certificated types. Open Hangar doesn't replace them.</li>" +
    "<li><strong><a href=\"https://registry.faa.gov/AircraftInquiry/\">FAA Registry, Aircraft Inquiry</a></strong> for current U.S. registrations. Open Hangar doesn't republish owner names or addresses.</li></ul>" +
    "<h3>Photographs</h3><ul><li><strong><a href=\"https://commons.wikimedia.org/\">Wikimedia Commons</a></strong>: every photograph in the gallery, with the photographer and license stated on its Commons file page. They include works by Commons contributors under Creative Commons licenses, and public-domain works by the U.S. Air Force, Army, Navy, NASA and the National Park Service.</li>" +
    "<li>Also welcome when rights allow: <a href=\"https://www.si.edu/openaccess\">Smithsonian Open Access</a> (CC0 items), the <a href=\"https://images.nasa.gov/\">NASA Image and Video Library</a> and <a href=\"https://www.dvidshub.net/\">DVIDS</a>, credited and never used to imply endorsement.</li></ul>" +
    "<h3>Live air traffic</h3><ul><li><a href=\"https://adsb.lol/\">adsb.lol</a> (ODbL 1.0) and the <a href=\"https://opensky-network.org/\">OpenSky Network</a>, with maps from <a href=\"https://openfreemap.org/\">OpenFreeMap</a> and <a href=\"https://www.openstreetmap.org/copyright\">OpenStreetMap</a> contributors.</li></ul>" +
    "<p>Open Hangar does not scrape photo boards such as Airliners.net, JetPhotos or Planespotters.net.</p>" })], { in_menu: false }));
  order.push(await page("rights", "Rights and takedown", [nb("text", { heading: "Rights, attribution and takedown", body:
    "<p>Rights are not a footer afterthought. A visual repository that is careless with licenses isn't a public good.</p>" +
    "<h3>Which photographs we publish</h3><ul><li>Photographs the contributor owns and offers under an open license (we recommend CC BY 4.0).</li><li>Files already under a compatible open license or in the public domain, with a verifiable source: CC0, CC BY, CC BY-SA, U.S. government works as each agency describes them, and Smithsonian Open Access items marked CC0.</li><li>Never “all rights reserved” photo-board downloads.</li></ul>" +
    "<h3>Reusing a photograph</h3><p>Follow the license stated on the photo's record and credit the photographer as shown. The database license doesn't relicense any photo. CC BY-SA files require that adaptations carry the same license.</p>" +
    "<h3>Requesting a takedown</h3><p>If you believe a file appears in error (it's yours and you didn't license it, the license was misread, or it shows you in a way you object to), <a href=\"contact.html\">write to us</a> with the address of the photo's page and the reason. When a specific file is named, we hide it first and review it after. Contributors may withdraw their own photographs at any time.</p>" +
    "<h3>Privacy in photographs</h3><ul><li>Location data (EXIF GPS and camera details) is stripped from every copy we publish.</li><li>We don't publish close, identifiable photographs of minors.</li><li>Preserved aircraft are located at institution or city level, never a private hangar address.</li></ul>" })], { in_menu: false }));
  order.push(await page("data", "Open data", [nb("text", { heading: "Open data", body:
    "<p>Everything behind the site is published as JSON in the <a href=\"https://github.com/jcali0351/open-hangar\">project repository</a>.</p>" +
    "<ul><li><a href=\"https://github.com/jcali0351/open-hangar/blob/main/data/records/types.json\">data/records/types.json</a>: " + C.types + " aircraft types with their spec values, Wikidata item, ICAO codes and photo credits.</li>" +
    "<li><a href=\"https://github.com/jcali0351/open-hangar/blob/main/data/records/photos.json\">data/records/photos.json</a>: " + C.photos + " photographs with photographer, license, license link, source page and the type shown.</li>" +
    "<li><a href=\"https://github.com/jcali0351/open-hangar/blob/main/data/records/manufacturers.json\">manufacturers.json</a> and <a href=\"https://github.com/jcali0351/open-hangar/blob/main/data/records/museums.json\">museums.json</a>.</li>" +
    "<li>The raw Wikidata pulls (data/wd/) and the scripts that build everything (tools/).</li></ul>" +
    "<h3>Licenses</h3><ul><li>The collected database of types and photo metadata: <a href=\"https://opendatacommons.org/licenses/odbl/1-0/\">Open Database License 1.0</a>.</li><li>Original text: CC BY 4.0 unless a page says otherwise. Quoted Wikipedia text: CC BY-SA 4.0.</li><li>Photographs: the license stated on each file. Downstream users must follow each file's own license and attribution.</li></ul>" +
    "<p>Never in the export: private contact details, takedown correspondence, raw photo location data or aircraft owners' personal information.</p>" })], { in_menu: false }));
  order.push(await page("guidelines", "Contributor guidelines", [nb("text", { heading: "Contributor guidelines", body:
    "<h3>Photographs</h3><ul><li>Send only photographs you took, or files that are clearly in the public domain or under a compatible open license, with a link to the source.</li><li>Sharp, well-exposed, usually three-quarter or profile views; the type should be identifiable.</li><li>Shoot from public places: an airport viewing area, a public road, an airshow crowd line, a museum.</li><li>No close, identifiable photographs of minors, and nothing that suggests an official endorsement.</li></ul>" +
    "<h3>Specifications</h3><ul><li>Every value needs a source: a Type Certificate Data Sheet, an official museum record, a manufacturer's published data or another named publication.</li><li>If sources disagree, say so. Don't average them in silence.</li><li>Production counts and operator lists change: date your source.</li></ul>" +
    "<h3>Privacy</h3><ul><li>We strip location data from published photos.</li><li>We don't publish aircraft owners' names or addresses from the FAA Registry.</li></ul>" +
    "<p>Ready? <a href=\"submit.html\">Submit a photograph or a correction</a>.</p>" })], { in_menu: false }));
  order.push(await page("submit", "Submit a photograph", [
    nb("text", { heading: "Submit a photograph or a type note", body: "<p>A person reviews every submission before anything is published: the rights first, then the type identification and privacy. Send a link to your photo (a Commons page, Flickr, your own site or a shared folder) rather than a file.</p><p><strong>We publish only</strong> photographs you own and license openly, or files already in the public domain or under a compatible Creative Commons license. Read the <a href=\"guidelines.html\">guidelines</a> first.</p>" }),
    nb("contact_form", { preset: "custom", heading: "Your submission", success_message: "Thank you. Your submission is in the review queue; we'll write if we have questions.", consent: true,
      consent_text: "I own this photograph or it is clearly public domain or openly licensed, it shows no identifiable minor up close, and its public details may be published with the credit I gave.",
      fields: [{ label: "What are you sending?", type: "select", required: true, options: "A photograph I took, A public-domain or openly licensed file, A correction to a spec sheet, A new aircraft type" },
               { label: "Aircraft type (if known)", type: "text" }, { label: "Link to the photo or source", type: "text", required: true },
               { label: "License offered", type: "select", options: "CC BY 4.0 (recommended), CC BY-SA 4.0, CC0 (public domain dedication), Already public domain, Other open license (say which below)" },
               { label: "Credit line (how to name you)", type: "text" }, { label: "Notes", type: "textarea" },
               { label: "Your email (private)", type: "email", required: true }] }),
  ], { in_menu: false }));
  order.push(await page("contact", "Contact", [
    nb("text", { heading: "Contact", body: "<p>Questions, corrections with a source, rights questions and takedown requests. A person reads every message. For a takedown, include the address of the photo's page.</p>" }),
    nb("contact_form", { preset: "contact", heading: "Send a message" }),
  ], { in_menu: false }));
  order.push(await page("privacy", "Privacy", [nb("text", { heading: "Privacy", body: "<p>Open Hangar has no accounts and no advertising, and it doesn't track you across sites.</p><ul><li><strong>Messages and submissions</strong> you send through the forms reach the project inbox. Your email address stays private and is used only to reply.</li><li><strong>The live map</strong> sends the centre and size of the map area you are looking at to our server, which asks the open flight networks on your behalf. Nothing that identifies you is sent to them.</li><li><strong>Photographs</strong> are published without their location data.</li><li>The site counts page visits without cookies.</li></ul><p>Questions? <a href=\"contact.html\">Contact us</a>.</p>" })], { in_menu: false }));
  order.push(await page("terms", "Terms", [nb("text", { heading: "Terms", body: "<p>Open Hangar is provided as is, for information and enjoyment. It is not an official registry, not a flight manual and not a source for navigation or airworthiness decisions; for certificated types, the authority's Type Certificate Data Sheet is the final word.</p><p>Photographs are under the license stated on each file; the collected database is under the Open Database License 1.0; original text is under CC BY 4.0 unless a page says otherwise. Names of manufacturers, aircraft and operators belong to their owners and appear only to identify the aircraft.</p>" })], { in_menu: false }));
"""

script = f"""/* Open Hangar → Tenshi CMS builder. Generated by tools/cms_site.py; run in a tab signed in to the CMS. */
(async () => {{
  const DATA = {json.dumps(DATA, ensure_ascii=False)};
  const OH = Object.assign({{ deploy: true, raw: "https://raw.githubusercontent.com/jcali0351/open-hangar/main/" }}, window.OH || {{}});
  const LOG = (window.OH_LOG = []); window.OH_DONE = false;
  const say = (m) => {{ LOG.push(m); console.log("[Open Hangar]", m); }};
  async function api(method, url, body, form) {{
    for (let i = 0; i < 5; i++) {{
      const r = await fetch(url, {{ method, headers: form ? {{ "X-Tenshi": "1" }} : {{ "X-Tenshi": "1", "Content-Type": "application/json" }}, body: form || (body ? JSON.stringify(body) : undefined), credentials: "same-origin" }});
      const t = await r.text();
      if (r.ok) {{ try {{ return t ? JSON.parse(t) : {{}}; }} catch (e) {{ return t; }} }}
      if (r.status === 429 || r.status >= 500) {{ await new Promise((res) => setTimeout(res, 2000 * (i + 1))); continue; }}
      throw new Error(method + " " + url + " → " + r.status + " " + t.slice(0, 400));
    }}
    throw new Error(method + " " + url + " failed after retries");
  }}
  async function pool(items, n, fn) {{
    let i = 0;
    await Promise.all(Array.from({{ length: n }}, async () => {{ while (i < items.length) {{ const k = i++; try {{ await fn(items[k], k); }} catch (e) {{ say("error: " + e.message); }} }} }}));
  }}
  const raw = (p) => fetch(OH.raw + p).then((r) => {{ if (!r.ok) throw new Error(p + " " + r.status); return r; }});
  const nb = (type, data) => ({{ id: Math.random().toString(16).slice(2, 10), type, data }});

  // 1. the template: a copy of Atlas with the Open Hangar styles, scripts and tab icon (never edits Atlas itself)
  const TPL = "open-hangar";
  const tl = await (await fetch("/templates")).text();
  if (!tl.includes('/templates/' + TPL + '"')) {{ const t = await api("POST", "/api/templates", {{ name: "Open Hangar", from: "atlas" }}); say("template " + t.id); }}
  const atlasCss = await (await fetch("/t/atlas/style.css")).text(), atlasJs = await (await fetch("/t/atlas/site.js")).text();
  await api("PUT", "/api/templates/" + TPL + "/file", {{ path: "style.css", text: atlasCss + "\\n" + await (await raw("cms/hangar.css")).text() }});
  await api("PUT", "/api/templates/" + TPL + "/file", {{ path: "site.js", text: atlasJs + "\\n" + await (await raw("cms/hangar.js")).text() }});
  await pool(DATA.airport_files, 4, async (f) => {{ await api("PUT", "/api/templates/" + TPL + "/file", {{ path: "airports/" + f, text: await (await raw("data/airports/" + f)).text() }}); }});
  say("airport files: " + DATA.airport_files.length);
  await api("PUT", "/api/templates/" + TPL + "/file", {{ path: "favicon.svg", text: await (await raw("img/brand/favicon.svg")).text() }});
  const lh = new DOMParser().parseFromString(await (await fetch("/templates/" + TPL + "?file=layout.html.j2")).text(), "text/html").querySelector("textarea");
  if (lh && lh.value) {{
    const ICON = '  <link rel="icon" href="{{{{ asset(' + "'favicon.svg'" + ') }}}}" type="image/svg+xml">';
    const lay = lh.value.split(String.fromCharCode(10)).map((l) => l.includes('rel="icon"') ? ICON : l).join(String.fromCharCode(10));
    if (lay !== lh.value) await api("PUT", "/api/templates/" + TPL + "/file", {{ path: "layout.html.j2", text: lay }});
  }}
  await api("PATCH", "/api/templates/" + TPL, {{ name: "Open Hangar", description: "Aluminum, sky, chart cream and insignia navy for the Open Hangar aircraft gallery. Copied from Atlas." }}).catch(() => {{}});
  say("template ready");

  // 2. the site
  let sid = OH.siteId;
  if (!sid) {{
    const r = await api("POST", "/api/sites", {{ name: "Open Hangar", template: TPL, subdomain: "openhangar",
      description: "A public gallery of aircraft images and specifications." }});
    sid = r.site.id; say("created site " + sid);
  }}
  window.OH_SITE = sid;
  await api("POST", "/api/sites/" + sid + "/settings", {{ template: TPL, theme: {{ colors: {{ primary: "#1E3A5F", accent: "#C4A35A", surface: "#F7F5F1", ink: "#1B1D1F" }}, fonts: {{ heading: "oswald", body: "inter" }}, radius: 4, style: "bold" }} }});
  say("theme set");

  // 3. pictures, each credited (3 at a time)
  const media = {{}};
  for (const m of ((await api("GET", "/api/sites/" + sid + "/media")).items || [])) if (m.title) media[m.title] = m.id;
  let up = 0;
  await pool(DATA.upload, 3, async (p) => {{
    if (media[p.title]) return;
    const blob = await (await raw(p.path)).blob();
    const name = p.path.split("/").pop();
    const fd = new FormData(); fd.append("files", new File([blob], name, {{ type: name.endsWith(".png") ? "image/png" : "image/webp" }}));
    const res = await api("POST", "/api/sites/" + sid + "/media", null, fd);
    if (!res.items || !res.items[0]) {{ say("photo refused " + p.title + ": " + (res.errors || []).join("; ")); return; }}
    media[p.title] = res.items[0].id;
    await api("PATCH", "/api/media/" + media[p.title], {{ title: p.title, alt: p.alt.slice(0, 480), caption: p.caption.slice(0, 480), category: p.category, tags: p.tags }});
    if (++up % 40 === 0) say("pictures uploaded: " + up);
  }});
  say("pictures: " + Object.keys(media).length);

  // 4. business data: name, tagline, logo, description
  await api("POST", "/api/sites/" + sid + "/profile", {{ company: {{ name: "Open Hangar", tagline: "A public gallery of aircraft images and specifications", logo_media: media["open-hangar-logo-gray"] || media["open-hangar-logo"] || "",
    description: "Open Hangar is a free, public visual repository of aircraft: openly licensed photographs beside sourced spec sheets, a compare tool, a first-flight timeline and live air traffic. A public project from Tenshi Systems." }},
    seo: {{ title: "Open Hangar — A Public Gallery of Aircraft Images and Specifications", description: "Openly licensed aircraft photographs beside sourced spec sheets, with a compare tool, a first-flight timeline and live air traffic." }} }});

  // 5. content types and entries
  const typeIds = {{}};
  const ctHtml = await (await fetch("/sites/" + sid + "/content")).text();
  for (const [k, t] of Object.entries(DATA.content)) {{
    const m = ctHtml.match(new RegExp('/sites/' + sid + '/content/(\\\\d+)"><b>' + t.name + '</b>'));
    const body = {{ name: t.name, singular: t.singular, slug: t.slug, detail_pages: true, fields: t.fields }};
    const saved = m ? await api("PUT", "/api/content-types/" + m[1], body) : await api("POST", "/api/sites/" + sid + "/content-types", body);
    typeIds[k] = saved.id || +m[1];
  }}
  say("content types: " + JSON.stringify(typeIds));
  const pic = (v) => !v ? "" : v.photo ? (media[v.photo] || "") : v.museum ? (media["museum-" + v.museum] || "") : "";
  for (const [k, list] of [["types", DATA.types], ["photos", DATA.photos], ["makers", DATA.makers], ["museums", DATA.museums]]) {{
    const page = await (await fetch("/sites/" + sid + "/content/" + typeIds[k])).text();
    const jm = page.match(/<script id="en-data" type="application\\/json">([\\s\\S]*?)<\\/script>/);
    const have = {{}}; for (const e of (jm ? JSON.parse(jm[1]).entries || [] : [])) have[e.slug] = e.id;
    let n = 0;
    await pool(list, 4, async (e) => {{
      const data = Object.assign({{}}, e.data);
      for (const f of Object.keys(data)) if (data[f] && typeof data[f] === "object") data[f] = String(pic(data[f]));
      const body = {{ title: e.title, slug: e.slug, data, status: "published" }};
      if (have[e.slug]) await api("PUT", "/api/entries/" + have[e.slug], body); else await api("POST", "/api/content-types/" + typeIds[k] + "/entries", body);
      n++;
    }});
    say(k + ": " + n);
  }}

  // 6. pages
  const list = await (await fetch("/sites/" + sid + "/pages")).text();
  const pages = {{}};
  list.replace(/data-id="(\\d+)"[\\s\\S]*?<small>\\/([a-z0-9-]*?)(?:\\.html)? ·/g, (_, id, slug) => {{ pages[slug || "index"] = +id; return ""; }});
  async function page(slug, title, blocks, opts) {{
    let id = pages[slug];
    if (!id) {{ const r = await api("POST", "/api/sites/" + sid + "/pages", {{ title, slug }}); id = r.id; pages[slug] = id; }}
    await api("PATCH", "/api/pages/" + id, Object.assign({{ title, blocks, in_menu: true }}, opts || {{}}));
    return id;
  }}
  const coll = (k, extra) => nb("collection", Object.assign({{ type_id: typeIds[k], layout: "cards", columns: "3", sort: "manual", limit: 0, filters: true, search: true }}, extra || {{}}));
  const order = [];
{PAGES_JS}
  for (const slug of ["services", "work"]) if (pages[slug]) {{ await api("DELETE", "/api/pages/" + pages[slug]); delete pages[slug]; }}
  const ids = Object.values(pages);
  await api("POST", "/api/sites/" + sid + "/pages/order", {{ ids: order.concat(ids.filter((i) => order.indexOf(i) < 0)) }}).catch((e) => say("order: " + e.message));
  say("pages: " + Object.keys(pages).join(", "));

  // 7. header and footer
  try {{
    const ch = await api("GET", "/api/sites/" + sid + "/chrome");
    ch.header = Object.assign(ch.header || {{}}, {{ enabled: true, cta_text: "Air traffic", cta_link: "air-traffic", show_phone: false, show_name: false, logo_media: media["open-hangar-logo-gray"] || media["open-hangar-logo"] || null, menu: "pages" }});
    ch.footer = Object.assign(ch.footer || {{}}, {{ enabled: true, show_contact: false,
      about: "A public gallery of aircraft images and specifications. A free public project from Tenshi Systems: not an official registry, not a flight manual, and not a government or manufacturer site.",
      columns: [{{ heading: "Explore", links: [{{ label: "Gallery", link: "gallery" }}, {{ label: "Aircraft types", link: "aircraft" }}, {{ label: "Compare two types", link: "compare" }}, {{ label: "Timeline", link: "timeline" }}, {{ label: "Live air traffic", link: "air-traffic" }}, {{ label: "Airports", link: "airports" }}] }},
                {{ heading: "Directory", links: [{{ label: "Manufacturers", link: "manufacturers" }}, {{ label: "Museums", link: "museums" }}, {{ label: "Sources", link: "sources" }}, {{ label: "Open data", link: "data" }}, {{ label: "About", link: "about" }}] }},
                {{ heading: "Take part", links: [{{ label: "Submit a photograph", link: "submit" }}, {{ label: "Contributor guidelines", link: "guidelines" }}, {{ label: "Rights and takedown", link: "rights" }}, {{ label: "Privacy", link: "privacy" }}, {{ label: "Terms", link: "terms" }}, {{ label: "Contact", link: "contact" }}] }}],
      copyright: "© {{year}} Tenshi Systems · Database under the ODbL · Text CC BY 4.0 unless noted · Photographs under the license on each file" }});
    await api("PUT", "/api/sites/" + sid + "/chrome", ch);
    say("header and footer set");
  }} catch (e) {{ say("chrome: " + e.message); }}

  // 8. publish
  if (OH.deploy) {{ const d = await api("POST", "/api/sites/" + sid + "/deploy", {{ note: "Open Hangar: built from the open-hangar repository" }}); say("deployed: " + JSON.stringify(d.build && d.build.status) + " " + d.url); }}
  window.OH_DONE = true;
  return {{ site: sid, pages, typeIds }};
}})().catch((e) => {{ (window.OH_LOG = window.OH_LOG || []).push("STOPPED: " + e.message); window.OH_DONE = true; }});
"""
open("tools/cms-build.js", "w", encoding="utf-8").write(script)
print("wrote tools/cms-build.js", round(len(script) / 1024), "KB:", len(DATA["types"]), "types,", len(DATA["photos"]), "photos,", len(DATA["makers"]), "makers,", len(DATA["museums"]), "museums,", len(upload), "pictures")
