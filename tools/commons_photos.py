"""Photos of the types added by tools/wd_candidates.py, from Wikimedia Commons: the type's Wikidata picture (P18) first,
then up to two more from its Commons category (P373). Every file's author and license are read from Commons itself, and
only free licenses are kept: public domain, CC0, CC BY and CC BY-SA (never NC or ND). Close-ups, drawings, models,
cockpits and wrecks are skipped. Each kept file gets a 1600 px WebP copy in img/photos/ (location data isn't copied)
-> data/photos_auto.json (same shape as data/photos.json), data/commons_auto.json (same shape as data/commons.json)
and data/auto_shows.json (type title -> photo ids, in order).

    python tools/commons_photos.py [photos per type, default 3]"""
import html, io, json, os, re, sys, time, urllib.parse, urllib.request
from PIL import Image, ImageOps

PER = int(sys.argv[1]) if len(sys.argv) > 1 else 3
UA = {"User-Agent": "OpenHangarBuilder/1.0 (public non-commercial aircraft gallery; https://github.com/jcali0351/open-hangar)"}
API = "https://commons.wikimedia.org/w/api.php?"

def get(url, raw=False):
    for i in range(6):
        try:
            r = urllib.request.urlopen(urllib.request.Request(url, headers=UA), timeout=60)
            return r.read() if raw else json.load(r)
        except urllib.error.HTTPError as e:
            if e.code in (429, 500, 502, 503, 504): time.sleep(10 * (i + 1)); continue
            raise
        except OSError:
            time.sleep(5 * (i + 1))
    raise RuntimeError("gave up on " + url)

FREE = re.compile(r"^(cc0|cc[- ]?zero|public domain|pd\b|pd-|cc by(-sa)? [1-4]\.\d|cc by(-sa)? 2\.5|cc[- ]by(-sa)?$|attribution$)", re.I)
NOT_FREE = re.compile(r"\b(nc|nd)\b|non-?commercial|no ?deriv|fair use", re.I)
SKIP = re.compile(r"cockpit|interior|cabin|seat|instrument|panel|dashboard|engine|propeller|turbofan|nozzle|exhaust|wheel|landing gear|undercarriage|"
                  r"diagram|drawing|3-?view|three-view|blueprint|schem|plan\b|logo|insignia|badge|map\b|chart|model|scale|toy|replica|kit\b|lego|"
                  r"crash|wreck|accident|remains|debris|memorial|grave|stamp|coin|poster|patch|tail ?fin|detail|close-?up|nose\b|cutaway|\.svg$|\.tif|\.gif$|\.pdf$", re.I)

def clean(v):
    return re.sub(r"\s+", " ", html.unescape(re.sub(r"<[^>]+>", " ", v or ""))).strip()

def slug(name):
    base = name.rsplit(".", 1)[0]
    return re.sub(r"[^a-z0-9]+", "-", base.lower()).strip("-")[:80].strip("-")

def info(names):
    out = {}
    for i in range(0, len(names), 40):
        r = get(API + urllib.parse.urlencode({"action": "query", "prop": "imageinfo", "iiprop": "extmetadata|url|size|mime", "iiurlwidth": 1600,
                                              "iiextmetadatafilter": "Artist|LicenseShortName|LicenseUrl|ImageDescription|Credit|DateTimeOriginal|Restrictions|UsageTerms",
                                              "titles": "|".join("File:" + n for n in names[i:i + 40]), "format": "json", "formatversion": 2, "redirects": 1}))
        for p in r["query"]["pages"]:
            if "missing" in p or not p.get("imageinfo"): continue
            ii = p["imageinfo"][0]; m = ii.get("extmetadata", {})
            out[p["title"][5:]] = {"title": p["title"], "missing": False, "artist": clean(m.get("Artist", {}).get("value")), "license": clean(m.get("LicenseShortName", {}).get("value")),
                                   "license_url": m.get("LicenseUrl", {}).get("value", ""), "desc": clean(m.get("ImageDescription", {}).get("value"))[:600],
                                   "date": clean(m.get("DateTimeOriginal", {}).get("value"))[:40], "restrictions": clean(m.get("Restrictions", {}).get("value")),
                                   "credit": clean(m.get("Credit", {}).get("value"))[:300], "_w": ii.get("width", 0), "_h": ii.get("height", 0), "_mime": ii.get("mime", ""),
                                   "_thumb": ii.get("thumburl") or ii.get("url"), "_page": ii.get("descriptionurl", "")}
        time.sleep(1)
    return out

def ok(name, m):
    lic = m["license"]
    return (m["_mime"] in ("image/jpeg", "image/png", "image/webp") and m["_w"] >= 1000 and m["_w"] >= m["_h"] * 0.9 and FREE.search(lic or "")
            and not NOT_FREE.search(lic or "") and not SKIP.search(name) and not SKIP.search(m["desc"][:200]) and m["artist"])

C = json.load(open("data/wd/candidates.json", encoding="utf-8"))
photos = json.load(open("data/photos_auto.json", encoding="utf-8")) if os.path.exists("data/photos_auto.json") else []
commons = json.load(open("data/commons_auto.json", encoding="utf-8")) if os.path.exists("data/commons_auto.json") else {}
shows = json.load(open("data/auto_shows.json", encoding="utf-8")) if os.path.exists("data/auto_shows.json") else {}
os.makedirs("img/photos", exist_ok=True)
for n, (title, c) in enumerate(C.items(), 1):
    if title in shows: continue
    names = list(c["images"])
    if c.get("category"):
        r = get(API + urllib.parse.urlencode({"action": "query", "list": "categorymembers", "cmtitle": "Category:" + c["category"], "cmtype": "file", "cmlimit": 60, "format": "json"}))
        names += [m["title"][5:] for m in r["query"]["categorymembers"] if m["title"][5:] not in names]
    meta = info(names)
    first = [x for x in c["images"] if x in meta and ok(x, meta[x])]
    rest = sorted((x for x in names if x not in c["images"] and x in meta and ok(x, meta[x])), key=lambda x: -meta[x]["_w"])
    picked, ids = (first + rest)[:PER], []
    for name in picked:
        m = meta[name]; pid = slug(name)
        if any(p["id"] == pid for p in photos): ids.append(pid); continue
        dst = f"img/photos/{pid}.webp"
        try:
            if not os.path.exists(dst):
                im = ImageOps.exif_transpose(Image.open(io.BytesIO(get(m["_thumb"], raw=True)))).convert("RGB")
                if im.width > 1600: im = im.resize((1600, round(im.height * 1600 / im.width)), Image.LANCZOS)
                im.save(dst, "WEBP", quality=78, method=6)       # no EXIF is written to the copy
            w, h = Image.open(dst).size
        except Exception as e:
            print("  skipped", name, e); continue
        photos.append({"id": pid, "category": "", "type_title": title, "source": "Wikimedia Commons", "photographer": m["artist"], "license": m["license"],
                       "url": m["_page"] or "https://commons.wikimedia.org/wiki/" + urllib.parse.quote(("File:" + name).replace(" ", "_")),
                       "original": m["_thumb"], "width": w, "height": h})
        commons[pid] = {k: v for k, v in m.items() if not k.startswith("_")}
        ids.append(pid)
        time.sleep(0.5)
    shows[title] = ids
    if n % 10 == 0 or n == len(C):
        json.dump(photos, open("data/photos_auto.json", "w", encoding="utf-8"), ensure_ascii=False, indent=1)
        json.dump(commons, open("data/commons_auto.json", "w", encoding="utf-8"), ensure_ascii=False, indent=1)
        json.dump(shows, open("data/auto_shows.json", "w", encoding="utf-8"), ensure_ascii=False, indent=1)
        print(n, "types,", len(photos), "photos", flush=True)
print("types without a usable photo:", [t for t, v in shows.items() if not v])
