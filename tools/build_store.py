"""The aircraft shop's data and its artwork module (cms/shop.js, tools/shop-worker/store.js). Ported from the Only Trains shop.

  python tools/build_store.py            (add --no-printful to keep data/site/store/products.json as it is)

Writes
  data/site/store/catalog.json      the aircraft the shop sells designs of: [key, name, form, year, flags, top speed km/h,
                                    maker, country, page, role, category, length m, wingspan m], most famous first: every
                                    aircraft type in data/records/types.json that has a page on the site. `form` is the
                                    drawing: jetliner, propliner, transport, bizjet, fighter, warbird, biplane, light,
                                    glider, helicopter or drone. `flags` tunes it (letters, see FLAGS below; a digit is
                                    the number of engines)
  data/site/store/products.json     what can be ordered: each product's Printful variants (from Printful's public catalogue,
                                    with their cost to us) and our retail prices in cents
  cms/shop-art.js                   the artwork generator for the browser (window.OHART), from tools/store/art.src.js
  tools/shop-worker/store-art.js    the same generator for the Worker (export ART), which serves the print files Printful
                                    prints from: every design is drawn from the aircraft's data, so nobody can put their
                                    own picture or words on a product
  tools/shop-worker/store-data.js   the catalogue and products the Worker trusts (prices never come from the browser)
The lettering is the Hershey stroke font (public domain; hersheytext's SVG fonts, MIT): lines, no font files needed.
"""
import html, json, os, re, sys, unicodedata, urllib.request

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(ROOT, "data", "site", "store")
FONTDIR = os.path.join(ROOT, "tools", "store", "fonts")
UA = {"User-Agent": "OpenHangarBuilder/1.0 (https://openhangar.tenshisystems.com)"}

# retail prices (cents) and the Printful variants: the same products and prices as the Only Trains shop
SHIRT_COLORS = ["Black", "Navy", "Heather Midnight Navy", "Dark Grey Heather", "Forest", "Maroon", "Steel Blue", "Athletic Heather", "Natural", "White"]
SHIRT_SIZES = ["XS", "S", "M", "L", "XL", "2XL", "3XL", "4XL"]
SHIRT_PRICE = {"XS": 2900, "S": 2900, "M": 2900, "L": 2900, "XL": 2900, "2XL": 3100, "3XL": 3300, "4XL": 3500}
HOODIE_COLORS = ["Black", "Heather Navy", "Forest", "Maroon", "Athletic Heather", "White"]
HOODIE_PRICE = {"S": 4900, "M": 4900, "L": 4900, "XL": 4900, "2XL": 5100}
# the 2027 calendar: the customer's aircraft on the cover, then twelve months drawn from real photographs, , one a month
CALENDAR = ["Q607651", "Q190211", "Q29190", "Q185000", "Q677122", "Q1162019", "Q154106", "Q179", "Q6505", "Q190114", "Q100026", "Q5830"]
PRODUCTS = [
    {"id": "tee", "name": "T-shirt", "pf": 71, "kind": "shirt", "blurb": "Bella + Canvas 3001: soft, lightweight 100% ring-spun cotton (heathers are blended), unisex fit, printed to order.", "file": "default"},
    {"id": "mug", "name": "Coffee mug", "pf": 19, "kind": "mug", "blurb": "White glossy ceramic, printed all the way around. Dishwasher and microwave safe.", "file": "default",
     "variants": [[1320, "11 oz", 1900], [4830, "15 oz", 2200]]},
    {"id": "mug-black", "name": "Black coffee mug", "pf": 300, "kind": "mug", "dark": True, "blurb": "Black glossy ceramic, printed all the way around. Dishwasher and microwave safe.", "file": "default",
     "variants": [[9323, "11 oz", 2200], [9324, "15 oz", 2500]]},
    {"id": "magnet", "name": "Fridge magnet", "pf": 656, "kind": "magnet", "blurb": "Die-cut vinyl magnet, cut to the shape of the design. Strong enough for a fridge, a car door or a toolbox in the hangar.", "file": "default",
     "variants": [[16366, "3″ × 3″", 900], [16367, "4″ × 4″", 1100], [16465, "6″ × 6″", 1600]]},
    {"id": "poster", "name": "Poster", "pf": 1, "kind": "poster", "blurb": "Museum-quality enhanced matte paper, 189 g/m², printed with archival inks. Ships rolled in a tube.", "file": "default",
     "variants": [[1349, "12″ × 16″", 2900], [1, "18″ × 24″", 3900], [48500, "24″ × 32″", 5500]]},
    {"id": "framed", "name": "Framed poster", "pf": 2, "kind": "poster", "framed": True, "blurb": "The enhanced matte poster in a hardwood frame with shatterproof acrylic glass, ready to hang.", "file": "default",
     "variants": [[1350, "12″ × 16″ · Black frame", 6900], [10751, "12″ × 16″ · White frame", 6900], [15025, "12″ × 16″ · Red oak frame", 6900],
                  [3, "18″ × 24″ · Black frame", 9900], [10749, "18″ × 24″ · White frame", 9900], [15031, "18″ × 24″ · Red oak frame", 9900]]},
    {"id": "hoodie", "name": "Hoodie", "pf": 294, "kind": "hoodie", "art": "shirt", "blurb": "Bella + Canvas 3719: a soft, warm fleece pullover hoodie (cotton and polyester) with a front pouch pocket, unisex fit, printed to order.", "file": "default"},
    {"id": "ornament", "name": "Ornament", "pf": 881, "kind": "ornament", "art": "magnet", "styles": ["badge", "line"], "blurb": "A glossy ceramic circle ornament, printed on the front, with a gold ribbon for the tree. About 3 inches across.", "file": "default",
     "variants": [[22782, "Ceramic circle", 1600]]},
    {"id": "sticker", "name": "Sticker", "pf": 358, "kind": "sticker", "art": "magnet", "blurb": "A durable vinyl kiss-cut sticker, waterproof and scratch-resistant: laptops, flight bags, water bottles, toolboxes.", "file": "default",
     "variants": [[10163, "3″ × 3″", 600], [10164, "4″ × 4″", 700], [10165, "5.5″ × 5.5″", 800]]},
    {"id": "canvas", "name": "Canvas print", "pf": 3, "kind": "canvas", "art": "poster", "blurb": "Gallery-wrapped canvas on a solid wood frame, about 1.25″ deep, ready to hang. Fade-resistant inks.", "file": "default",
     "variants": [[5, "12″ × 16″", 4900], [7, "18″ × 24″", 6900], [19316, "24″ × 32″", 9900]]},
    {"id": "puzzle", "name": "Jigsaw puzzle", "pf": 534, "kind": "puzzle", "art": "wide", "blurb": "A glossy cardboard jigsaw puzzle that comes in a white box: a rainy-day project for the whole crew.", "file": "default",
     "variants": [[13431, "252 pieces", 3200], [13432, "520 pieces", 4200]]},
    {"id": "calendar", "name": "2027 calendar", "pf": 1656, "kind": "calendar", "art": "wide", "calendar": CALENDAR, "blurb": "Aircraft of the World 2027: your aircraft on the cover, then twelve more, one a month, each drawn from a real photograph. 10.8″ × 8.4″, semi-gloss, wire-bound to hang.", "file": "cover",
     "variants": [[52390, "10.8″ × 8.4″ wall calendar", 2500]]},
]

# ---- how each aircraft is drawn. FLAGS: j jet, p propellers, w wide-body, v double deck, m upper-deck hump, r engines on
# the rear fuselage, t T-tail, h high wing, g tail wheel (taildragger), d delta wing, f twin fins, n nose intake, x radial
# engine, b glazed bomber nose, s skids, k tandem rotors, c coaxial rotors, a attack helicopter, l long canopy (two seats),
# o radome on top (early warning), y triplane; a digit: the number of engines
WIDE = r"\b7[4-8]7\b|\b77[0-9]\b|787|747|767|777|\bA30[0-9]\b|\bA310\b|\bA33\d|\bA34\d|\bA35\d|\bA38\d|A300|A310|A330|A340|A350|A380|DC-10|MD-11|L-1011|TriStar|Il-86|Il-96|Il-80|wide-body|widebody|KC-10|KC-46|KC-767|E-4\b|E-767"
QUAD_JET = r"\b707\b|\b720\b|747|A340|A380|DC-8|Convair 880|Convair 990|VC10|Il-62|Il-86|Il-96|Comet|BAe 146|Avro RJ|Avro 146|quadjet|four-engine|four jet|4 jet|B-52|C-5|C-17|C-141|Il-76|An-124|An-225|KC-135|E-3|E-6|Nimrod|Tu-95|Tu-114|Tu-142|Victor|Vulcan|Valiant|B-47|Kalinin|Boeing C-135|C-135|RC-135|Stratotanker|Sentry"
REAR = r"DC-9|MD-8\d|MD-90|\b717\b|Fokker (F28|70|100)|Fokker F\.?28|\bCRJ|Bombardier CRJ|Canadair Regional|ERJ|Embraer (ERJ|EMB 145|Legacy 600)|BAC One-Eleven|One-Eleven|Caravelle|Tu-134|Il-62|VC10|\b727\b|Tu-154|Trident|Yak-40|Yak-42|Fokker F28|Tupolev Tu-134|Dassault Mercure|VFW-Fokker 614"
TRI = r"\b727\b|Tu-154|Trident|Yak-40|Yak-42|DC-10|MD-11|L-1011|TriStar|Falcon (50|900|7X|8X)|trijet|three-engine|3 jet"
HIGH_PROP = r"ATR|Dash 8|DHC-[5678]|Fokker F27|Fokker 50|Q400|An-2[2468]|An-3[0-2]|An-1[02]|An-140|An-38|Shorts|Short (SD3|330|360|Skyvan|Belfast)|Dornier (228|328)|Jetstream 4|Fairchild F-27|Handley Page Herald|Xian MA|Y-7|Y-8|Y-12|Twin Otter|Let L-410|L-410|Fokker F\.?VII|Ford Trimotor|Junkers|Fokker"
HIGH_LIGHT = r"Cessna (1[2-9]\d|20[5-9]|21\d|U206|Caravan|208)|Cub|Aeronca|Taylorcraft|Maule|Beaver|Otter|Caravan|Porter|Islander|Kodiak|Husky|Champion|Citabria|Skyhawk|Skylane|Stationair|Storch|Auster|Wilga|PZL-104|Helio|Stinson|Piper (J-|PA-1[1-8]|PA-20|PA-22)|Tri-Pacer|Super Cub|Skymaster|Ercoupe|Zlin Z-3|Savage|Zenith|Trislander|Fieseler"
TAILDRAG_LIGHT = r"Cub|Aeronca|Taylorcraft|Maule|Beaver|Otter|Husky|Champion|Citabria|Storch|Auster|Stinson|Piper (J-|PA-1[1-8]|PA-20)|Super Cub|Waco|Pitts|Extra|Sukhoi Su-2[69]|Yak-5[0-5]|Yak-18|Zlin|Fieseler|Bücker|Bucker|Tiger Moth|Stampe|Jungmann|Wilga|Savage|Helio"
TWIN_LIGHT = r"Baron|Seneca|Aztec|Twin|King Air|Navajo|Islander|Otter|Seminole|Duchess|Cheyenne|Conquest|Cessna (3[0-4]\d|4[0-4]\d)|Beechcraft (18|Duke|Model 18)|Partenavia|Tecnam P2006|Diamond DA42|DA42|DA62|Commander|Merlin|Metro|Piaggio|Avanti|Mitsubishi MU-2|MU-2|Do 28|Dornier Do 28|Shrike|Trislander|Skymaster|Bandeirante|Jetstream|Turbo Commander"
RADIAL = r"Fw 190|Zero|A6M|P-47|Thunderbolt|Hellcat|F6F|Corsair|F4U|Wildcat|F4F|I-1[56]|La-[57]|Lavochkin La-[579]|Ki-43|Ki-84|Ki-27|Sea Fury|Tempest II|Harvard|T-6|Texan|Stearman|Skyraider|Dauntless|SBD|Avenger|TBF|TBM|Helldiver|SB2C|Bearcat|F8F|Brewster|Buffalo|Gladiator|Boeing P-26|P-26|P-36|Hawk 75|Yak-18|Yak-5[0-5]|Su-2[69]|Bristol|Kate|B5N|D3A|Val\b|Il-2\b|Ju 87|Stuka|Polikarpov|PZL P\.11|Fokker D\.XXI|Curtiss Hawk|Gee Bee|Waco|Pitts|Beaver|Otter|Grumman|Fiat G\.50|Fiat CR|Macchi C\.200|Ki-61|Kawasaki|Nakajima|Mitsubishi|Fairey|Hawker Fury|Bf 109|Me 109"
INLINE = r"Spitfire|Hurricane|Mustang|P-51|P-40|Warhawk|Kittyhawk|P-38|P-39|Airacobra|P-63|Bf 109|Me 109|Yak-[1379]|LaGG|MiG-3|Typhoon|Tempest|Mosquito|Fiat G\.55|Macchi C\.20[25]|Ki-61|Ki-100|Dewoitine|Morane|Hawker Hurricane|Bf 110|Ju 88|He 111|Do 17|Il-2|Il-10"
DELTA = r"Mirage|MiG-21|Draken|Viggen|Gripen|Eurofighter|Typhoon F|Rafale|F-102|F-106|Delta Dagger|Delta Dart|Vulcan|Concorde|Tu-144|J-10|Chengdu J-|Kfir|Nesher|B-58|Hustler|XB-70|Skyray|F4D|Avro Arrow|CF-105|Saab 37|Saab 35|Saab 39|Su-15|Mirage 2000|Mirage III|Mirage 5|Mirage 4000|Lavi|Tejas|HAL Tejas|A-4 Skyhawk|Skyhawk|Gnat|Javelin|Lightning|English Electric Lightning|SR-71|A-12|YF-12"
TWIN_FIN = r"F-14|F-15|F-18|F/A-18|Hornet|F-22|F-35|Raptor|Lightning II|MiG-2[59]|MiG-31|Su-2[7-9]|Su-3[0-7]|Su-57|J-11|J-15|J-16|J-20|J-31|YF-23|Tornado ADV|A-10|Thunderbolt II|S-3|Viking|E-2|Hawkeye|SR-71|Blackbird|A-12|YF-12|T-38|F-5|Tigershark"
NOSE_INTAKE = r"MiG-1[579]|MiG-21|F-86|Sabre|F-84|Thunderjet|F-80|Shooting Star|T-33|F-100|Super Sabre|F-8 |Crusader|Mystère|Mystere|Ouragan|Su-7|Su-17|Su-22|J-7|J-6|Shenyang J|Lim-|Vampire|Saab 29|Saab J 29|Tunnan|F9F|Panther|Fiat G\.91|Yak-23|Yak-15|MiG-9|La-15|Su-9|F-105|A-7|Corsair II|Fouga|Magister|Jet Provost|Ki-200"
SKIDS = r"Bell (47|206|407|204|205|212|214|412|429|505)|UH-1|Iroquois|Huey|AH-1|Cobra|OH-58|Kiowa|OH-6|MD 500|Hughes 500|MD 520|MD 600|Robinson|R22|R44|R66|Ecureuil|AS350|AS355|H125|H130|EC130|EC120|Colibri|Alouette|Gazelle|Bo 105|EC135|H135|EC145|H145|BK 117|Enstrom|Schweizer|Hughes 269|Hughes 300|Lama|Tiger|Kamov Ka-26|Ka-226|Mi-2\b|Mi-34|Hiller|Bell 47|Agusta A109|A109|A119|Koala"
TANDEM = r"Chinook|CH-46|Sea Knight|CH-47|Yak-24|Piasecki|H-21|Shawnee|Mi-12|V-12"
COAX = r"Kamov|Ka-\d|Ka-50|Ka-52|Black Shark|Alligator|Ka-27|Ka-32|Ka-25|Ka-226|Ka-26"
GLAZED = r"B-17|B-24|B-25|B-26|B-29|B-50|Lancaster|Halifax|Stirling|He 111|Ju 88|Do 17|Do 217|Pe-2|Tu-2|Il-4|SB\b|Wellington|Whitley|Hampden|Blenheim|G4M|Betty|Ki-21|Ki-49|Ki-67|SM\.79|BR\.20|Fw 200|Condor|Il-28|Tu-16|Tu-95|Tu-22\b|Canberra|B-57|Victor|Valiant|Mitchell|Liberator|Flying Fortress|Superfortress|Marauder|Lincoln|Avro Manchester|Heinkel|Dornier Do"
AEW = r"E-3|Sentry|AWACS|E-2|Hawkeye|A-50|Beriev A-50|E-767|Erieye|Wedgetail|E-7|KJ-|early warning|AEW|Tu-126"


def get(url):
    return json.load(urllib.request.urlopen(urllib.request.Request(url, headers=UA), timeout=120))


def ascii_name(s):
    s = str(s or "").replace("Ø", "O").replace("ø", "o").replace("Æ", "AE").replace("æ", "ae").replace("ß", "ss").replace("Ł", "L").replace("ł", "l").replace("Đ", "D").replace("đ", "d").replace("ı", "i")
    s = s.replace("“", '"').replace("”", '"').replace("‘", "'").replace("’", "'").replace("–", "-").replace("—", "-")
    s = unicodedata.normalize("NFKD", s)
    return re.sub(r"\s+", " ", "".join(c for c in s if ord(c) < 128 and not unicodedata.combining(c))).strip()


def num(s, lo, hi):
    """the top of a value like "38.9–42 m (128–138 ft)" or "2,120 km/h (1,317 mph)", if it lies between lo and hi."""
    m = re.match(r"\s*([\d.,]+)(?:\s*[–-]\s*([\d.,]+))?", str(s or ""))
    if not m: return 0
    try: v = float((m.group(2) or m.group(1)).replace(",", ""))
    except ValueError: return 0
    return v if lo <= v <= hi else 0


def has(rx, t):
    return re.search(rx, t, re.I) is not None


def engines(t, default):
    """the number of engines, from the role and description ("twin-engine", "with 4 jet engines", "quadjet" …)."""
    m = re.search(r"with (\d) (?:[a-z-]+ )*engines?", t)
    if m: return int(m.group(1))
    for rx, n in [(r"\b(eight|8)[- ]engine", 8), (r"\b(six|6)[- ]engine", 6), (r"\b(four|4)[- ]engine|quadjet|four-engined|quad-engine|four jet|four turboprop|four piston|four radial|four rolls", 4),
                  (r"\b(three|3)[- ]engine|trijet|three-engined|trimotor", 3), (r"\btwin[- ]|\btwo[- ]engine|\b2[- ]engine|twin-engined|two-engined|bimotor|twinjet|twin-jet|twin-turboprop|twin-piston", 2),
                  (r"single[- ]engine|single-engined|one-engine|\b1[- ]engine", 1)]:
        if re.search(rx, t): return n
    return default


def drawing(r, lead):
    """(form, flags) for an aircraft type: which picture the shop draws, and how."""
    name, cat, role = r["title"], r["category"], (r.get("role") or "")
    t = " ".join([role, r.get("desc") or "", name]).lower()
    lt = (lead + " " + t).lower()
    jet = (has(QUAD_JET + "|" + REAR + "|" + WIDE + r"|Sentry|E-3\b|Learjet|Citation|Gulfstream|Falcon|Hawker 800|Challenger|Global Express|Phenom|Embraer (E1|E-?17|E-?19)|Airbus A3[12]", name)
           and not has(r"Tu-95|Tu-114|Tu-142|Kalinin|Electra|Orion|Comet", name)) or \
          (has(r"\bjet\b|jet-powered|turbojet|turbofan|jet engine|jet airliner|jet fighter|jet trainer|jet bomber|bizjet|business jet|twinjet|trijet|quadjet|supersonic|jets\b|-jet\b", lt)
           and not has(r"turboprop|propeller|piston|radial", t + " " + lead[:500].lower()))
    flags, form = "", None
    year = r.get("year") or 0
    if has(r"airship|balloon|blimp|zeppelin|dirigible|rocket|missile|spacecraft|space shuttle|spaceplane|capsule|parachute|hang glider|paraglider|kite\b|ornithopter|hovercraft|ekranoplan|ground effect", t + " " + name.lower()):
        return None, ""
    if cat == "Helicopters" or has(r"helicopter|rotorcraft|autogyro|gyroplane|gyrocopter|tiltrotor|\bhelicopter", t):
        if has(r"tiltrotor|V-22|Osprey|V-280|AW609", name + " " + t):
            form = "transport"; flags += "p2h"
        else:
            form = "helicopter"
            if has(SKIDS, name): flags += "s"
            if has(TANDEM, name): flags += "k"
            if has(COAX, name): flags += "c"
            if has(r"attack|gunship|armed|AH-|Apache|Cobra|Mi-24|Mi-28|Mangusta|Tiger|Ka-50|Ka-52|Rooivalk|Z-10|Comanche|Cheyenne", name + " " + role): flags += "a"
            return form, flags
    elif has(r"\bglider|sailplane|motorglider|motor glider", t) and not has(r"transport glider|assault glider|military glider|cargo glider", t):
        return "glider", ""
    elif has(r"transport glider|assault glider|military glider|cargo glider", t):
        return "light", "h0"
    elif has(r"unmanned|\buav\b|\bucav\b|drone|remotely piloted|target drone", t):
        form = "drone"; flags += "j" if jet else "p"
        return form, flags
    elif has(r"triplane", t) or has(r"Dr\.?\s?I\b|Triplane", name):
        return "biplane", "y" + ("x" if not has(INLINE, name) else "")
    elif has(r"biplane|sesquiplane", t + " " + lead[:400].lower()) or (year and year < 1926 and cat == "Historic and warbirds" and not has(r"monoplane|airship|flying boat", t)):
        form = "biplane"
        flags += "x" if has(RADIAL + r"|rotary|Camel|Pup|Nieuport|Sopwith|Bristol|Polikarpov|Stearman|Pitts|Waco|Gladiator|Bücker|Jungmann|Tiger Moth|Avro 504", name + " " + lead[:400]) else ""
        n = engines(lt, 1)
        if n > 1: flags += str(min(n, 4))
        return form, flags
    if not form:
        n = engines(lt, 0)
        mil_transport = has(r"cargo|airlift|transport|tanker|\bC-\d|Hercules|Galaxy|Globemaster|Starlifter|Transall|A400M|An-1[22]\b|An-2[26]\b|An-7[0-2]|An-124|An-225|Il-76|C-1\b|Kawasaki C-|Y-[89]|Y-20|C-27|C-295|CN-235|Ruslan|Mriya", name + " " + role) and cat in ("Military transport and support",) and not has(r"helicopter", t)
        if cat == "Military transport and support" and has(AEW, name + " " + role):
            form = "jetliner" if jet else "propliner"; flags += "o"
            n = n or (4 if has(QUAD_JET, name) else 2)
        elif cat == "Airliners" or (cat in ("Military transport and support", "Historic and warbirds") and has(r"airliner|tanker|patrol|early warning|electronic|command|surveillance|reconnaissance aircraft family|maritime", t) and not mil_transport and n != 1 and (n >= 2 or has(QUAD_JET + "|" + REAR, name))):
            if jet or has(r"jet", t):
                form = "jetliner"
                if has(WIDE, name + " " + role): flags += "w"
                if has(r"A380", name): flags += "v"
                elif has(r"747|E-4\b|VC-25", name): flags += "m"
                if has(r"An-124|An-225|Ruslan|Mriya|Beluga", name): flags += "h"
                if has(r"Concorde|Tu-144", name): flags += "d"
                if has(REAR, name): flags += "rt"
                n = 6 if has(r"An-225|Mriya", name) else (n or (4 if has(QUAD_JET, name) else 3 if has(TRI, name) else 2))
                if has(TRI, name): n = 3
            else:
                form = "propliner"
                if has(HIGH_PROP, name): flags += "h"
                n = n or 2
                if has(GLAZED, name) or has(r"bomber", t): flags += "b"
        elif mil_transport or (cat == "Military transport and support" and has(r"transport|cargo|airlifter|tanker", t)):
            form = "transport"
            if jet: flags += "jt"
            n = n or (4 if has(QUAD_JET + r"|C-130|Hercules|A400M|An-12\b|Y-8|Y-9|Il-76|C-17|C-5|An-124|An-225", name) else 2)
        elif cat == "Business and utility" and (jet or has(r"business jet|bizjet|executive jet|light jet", t)):
            form = "bizjet"; flags += "rt"
            n = 3 if has(TRI, name) else (n or 2)
        elif cat in ("General aviation", "Business and utility") or has(r"light aircraft|general aviation|sport aircraft|sportplane|touring|homebuilt|utility aircraft|aerobatic|trainer monoplane", t) and not jet and cat not in ("Military jets",):
            form = "light"
            n = n or (2 if has(TWIN_LIGHT, name) else 1)
            if has(HIGH_LIGHT, name) or has(r"high-wing|high wing|parasol", lead[:600]): flags += "h"
            if has(TAILDRAG_LIGHT, name) or (year and year < 1946 and not has(r"tricycle", lead[:800])): flags += "g"
            if jet: form = "bizjet"; flags = "rt"; n = 2
        elif jet or cat == "Military jets" or has(r"jet fighter|jet aircraft|jet trainer|jet bomber", t):
            if has(r"bomber|strategic|patrol|tanker|airlift|transport|airliner|early warning|reconnaissance aircraft family", role.lower()) and (n >= 3 or has(QUAD_JET, name) or has(r"heavy|strategic", t)) and not has(r"fighter-bomber|light bomber", t):
                form = "jetliner"; flags += "b" if has(GLAZED, name) else ""
                if has(r"B-52|Stratofortress|B-47|Victor|C-141|C-5|Il-76|Tu-16", name): flags += "h"
                n = n or (8 if has(r"B-52", name) else 4 if has(QUAD_JET, name) else 2)
                if has(DELTA, name): form = "fighter"; flags = "d"
            else:
                form = "fighter"
                if has(DELTA, name): flags += "d"
                if has(TWIN_FIN, name): flags += "f"
                if has(NOSE_INTAKE, name) or (year and year < 1953 and n <= 1 and not has(r"Meteor|Me 262|Vampire|Venom|Ar 234|Hunter|Skyhawk|He 162|Yak-15", name)): flags += "n"
                if has(r"trainer|two-seat|two seat|tandem|reconnaissance|electronic|interdictor|strike|attack aircraft family", role.lower() + " " + t): flags += "l"
                n = n or (2 if has(r"twin|two engine|twinjet|F-14|F-15|F-18|Hornet|F-22|MiG-2[59]|MiG-31|Su-2[7-9]|Su-3\d|Tornado|Jaguar|F-4|Phantom|F-111|A-10|Su-24|Su-25|Su-34|Rafale|Eurofighter|Typhoon|Meteor|Me 262|Il-28|Canberra|Su-15|J-11|J-20|Tu-22|B-1|B-58|SR-71|Blackbird|Su-57", name + " " + t) else 1)
        else:
            # propellers: one engine in the nose (a warbird or a trainer), several on the wings (a bomber or transport)
            if n == 0: n = 4 if has(r"heavy bomber|strategic bomber|B-17|B-24|B-29|Lancaster|Halifax|Stirling|Fw 200|Tu-95|Constellation|DC-4|DC-6|DC-7|Stratocruiser|Shackleton|P-3|Orion|Il-18|Electra|Britannia|Viscount|Vanguard|C-130|An-12", name + " " + t) else \
                2 if has(r"bomber|twin|transport|patrol|flying boat|B-25|B-26|Mosquito|P-38|Bf 110|Ju 88|He 111|Do 17|Pe-2|Tu-2|Il-4|Wellington|Blenheim|Beaufighter|DC-2|DC-3|C-47|Li-2|Ju 52|Catalina|airliner|Me 410|Ki-45|G4M|Ki-21|Ki-67|Hudson|Ventura|Anson|Oxford|Il-14|Il-12|Convair|Martin 2|Martin 4", name + " " + t) else 1
            if n >= 2:
                form = "propliner"
                if has(GLAZED, name) or has(r"bomber", t): flags += "b"
                if has(HIGH_PROP + r"|Catalina|Sunderland|Short Empire|Ju 52|Trimotor|Fokker F|B-24|Liberator|Do 24|BV 138|Be-12|Shin Meiwa|flying boat|amphib", name + " " + t): flags += "h"
                if year and year < 1941 or has(r"DC-3|C-47|Li-2|Ju 52|B-17|Lancaster|Halifax|Stirling|Wellington|Whitley|Hampden|Blenheim|He 111|Do 17|Ju 88|G4M|Ki-21|Fw 200|Anson|Oxford|Beaufighter|Mosquito|Bf 110|Tu-2|Pe-2|SB\b|Il-4|Il-2\b|Lisunov", name): flags += "g"
            else:
                form = "warbird" if cat in ("Historic and warbirds", "Military transport and support", "Experimental and unmanned") or has(r"fighter|bomber|attack|military|trainer|reconnaissance|warplane", t) else "light"
                if form == "warbird":
                    if has(RADIAL, name) and not has(INLINE, name): flags += "x"
                    if has(r"trainer|two-seat|two seat|tandem|dive|torpedo|reconnaissance|attack|observation|bomber", role.lower() + " " + t): flags += "l"
                else:
                    if has(HIGH_LIGHT, name) or has(r"high-wing|high wing|parasol", lead[:600]): flags += "h"
                    if has(TAILDRAG_LIGHT, name) or (year and year < 1946): flags += "g"
        if has(r"Tu-95|Tu-142|Tu-114|Tu-116", name): form, flags, n = "propliner", "b", 4
        if form == "propliner" and "g" not in flags and (year and year < 1941 or has(r"DC-3|C-47|Li-2|Lisunov|Dakota|Skytrain", name)): flags += "g"
        if form in ("propliner", "transport", "warbird", "light", "biplane", "drone") and "j" not in flags: flags += "p"
        if form in ("jetliner", "bizjet", "fighter"): flags += "j"
        flags += str(max(1, min(int(n or 1), 8)))
    return form, flags


def fonts():
    """{sans, serif}: each {glyph: [advance, "x y x y;x y …"]} in font units (cap height 662, baseline 0, y up)."""
    out = {}
    for key, f in [("sans", "HersheySans1.svg"), ("serif", "HersheySerifMed.svg")]:
        s = open(os.path.join(FONTDIR, f), encoding="utf-8").read()
        g = {}
        for m in re.finditer(r"<glyph\s+([^>]*?)/>", s, re.S):
            a = dict(re.findall(r'([\w-]+)="([^"]*)"', m.group(1)))
            if "unicode" not in a: continue
            ch = html.unescape(a["unicode"])
            if len(ch) != 1: continue
            strokes = []
            for part in re.split(r"\s*M\s*", a.get("d", "")):
                nums = re.findall(r"-?[\d.]+", part)
                if len(nums) >= 4: strokes.append(" ".join(str(round(float(n))) for n in nums))
            g[ch] = [round(float(a.get("horiz-adv-x", 500))), ";".join(strokes)]
        out[key] = g
    return out


CATS = {"Airliners": "airliner", "Military jets": "military", "Historic and warbirds": "historic", "Helicopters": "heli",
        "General aviation": "ga", "Business and utility": "business", "Military transport and support": "transport", "Experimental and unmanned": "experimental"}


def catalog():
    types = json.load(open(os.path.join(ROOT, "data", "records", "types.json"), encoding="utf-8"))
    links = {}
    cand = json.load(open(os.path.join(ROOT, "data", "wd", "candidates.json"), encoding="utf-8"))
    for v in cand.values(): links[v.get("qid")] = v.get("links") or 0
    wiki = json.load(open(os.path.join(ROOT, "data", "wd", "wiki.json"), encoding="utf-8"))
    rows = []
    for r in types:
        name = ascii_name(r["title"])
        if len(name) < 2 or len(name) > 60: continue
        lead = (wiki.get(r["title"]) or {}).get("extract") or " ".join(r.get("wiki_lead") or [])
        form, flags = drawing(r, lead)
        if not form: continue
        role = ascii_name(r.get("role") or "")
        if re.fullmatch(r"(type of )?(aircraft|airplane|aeroplane)( family| model)?", role, re.I): role = ""
        speed = int(num(r.get("max_speed"), 50, 3600))
        score = (links.get(r["qid"]) or 0) + 4 * len(r.get("photos") or [])
        rows.append((score, [r["qid"], name, form, int(r.get("year") or 0), flags, speed, ascii_name(r.get("manufacturer") or "").split(",")[0][:48],
                             ascii_name(r.get("country") or "")[:40], "aircraft-" + r["slug"] + ".html", role[:48], CATS.get(r["category"], ""),
                             round(num(r.get("length"), 2, 120), 1), round(num(r.get("wingspan"), 3, 120), 1)]))
    rows.sort(key=lambda x: -x[0])
    out, seen = [], set()
    for _, row in rows:
        if row[0] in seen: continue
        seen.add(row[0]); out.append(row)
    return out


def products():
    out = []
    for p in PRODUCTS:
        d = get("https://api.printful.com/products/%d" % p["pf"])["result"]
        cost = {v["id"]: float(v["price"]) for v in d["variants"]}
        q = {k: p[k] for k in p if k != "variants"}
        if p["id"] in ("tee", "hoodie"):
            names, prices = (SHIRT_COLORS, SHIRT_PRICE) if p["id"] == "tee" else (HOODIE_COLORS, HOODIE_PRICE)
            colors = []
            for c in names:
                vs = [v for v in d["variants"] if v["color"] == c and v["size"] in prices and v.get("in_stock", True)]
                if not vs: continue
                vs.sort(key=lambda v: SHIRT_SIZES.index(v["size"]))
                colors.append({"name": c, "hex": vs[0]["color_code"], "sizes": [[v["id"], v["size"], prices[v["size"]], float(v["price"])] for v in vs]})
            q["colors"] = colors
        else:
            q["variants"] = [[vid, label, price, cost.get(vid, 0)] for vid, label, price in p["variants"]]
            missing = [vid for vid, _, _ in p["variants"] if vid not in cost]
            if missing: raise SystemExit("missing Printful variants for %s %s" % (p["id"], missing))
        out.append(q)
    for q in out:   # never sell below cost: at least $5 over Printful's price before shipping ($3 for items costing under $3)
        rows = [s for c in q.get("colors", []) for s in c["sizes"]] + q.get("variants", [])
        for r in rows:
            if r[2] < r[3] * 100 + (300 if r[3] < 3 else 500): raise SystemExit("price too low: %s %s" % (q["id"], r))
    return out


def modules(font):
    src = open(os.path.join(ROOT, "tools", "store", "art.src.js"), encoding="utf-8").read()
    fj = json.dumps(font, separators=(",", ":"))
    head = "/* Open Hangar shop artwork, built by tools/build_store.py from tools/store/art.src.js: edit that file, not this one. */\n"
    open(os.path.join(ROOT, "cms", "shop-art.js"), "w", encoding="utf-8", newline="\n").write(head + "(function () {\n" + src + "\nwindow.OHART = makeArt(" + fj + ");\n})();\n")
    os.makedirs(os.path.join(ROOT, "tools", "shop-worker"), exist_ok=True)
    open(os.path.join(ROOT, "tools", "shop-worker", "store-art.js"), "w", encoding="utf-8", newline="\n").write(head + src + "\nexport const ART = makeArt(" + fj + ");\n")


# ---- photo line art (tools/store/photo_trace.py): the shop sells only designs traced from a real photograph
def traced(key):
    return key == "logo" or os.path.exists(os.path.join(ROOT, "data", "site", "store", "trace", re.sub(r"[^A-Za-z0-9_-]", "_", key) + ".json.gz"))


def only_traced(cat):
    out = [c for c in cat if traced(c[0])]
    cf = os.path.join(ROOT, "data", "site", "store", "curated.json")   # the designs checked one by one at full size
    if os.path.exists(cf):
        cur = json.load(open(cf, encoding="utf-8"))
        out = [c for c in out if c[0] == "logo" or c[0] in cur]
    print("photo line art:", len(out), "of", len(cat))
    return out


def pick_calendar(cat, wanted):
    """the calendar's twelve months: the wanted designs that have photo line art, then famous ones of other kinds"""
    keys = {c[0] for c in cat}; forms = {c[0]: c[2] for c in cat}
    cal = [k for k in wanted if k in keys]; used = {forms[k] for k in cal}
    for c in cat:
        if len(cal) >= 12: break
        if c[0] != "logo" and c[0] not in cal and c[2] not in used: cal.append(c[0]); used.add(c[2])
    for c in cat:
        if len(cal) >= 12: break
        if c[0] != "logo" and c[0] not in cal: cal.append(c[0])
    return cal[:12]


if __name__ == "__main__":
    os.makedirs(OUT, exist_ok=True)
    font = fonts()
    print("font glyphs:", {k: len(v) for k, v in font.items()})
    cat = catalog()
    cat = only_traced(cat)
    CALENDAR[:] = pick_calendar(cat, CALENDAR)
    keys = {c[0] for c in cat}
    for q in CALENDAR:
        if q not in keys: raise SystemExit("calendar aircraft missing from the catalogue: " + q)
    json.dump(cat, open(os.path.join(OUT, "catalog.json"), "w", encoding="utf-8"), ensure_ascii=False, separators=(",", ":"))
    from collections import Counter
    print("catalog:", len(cat), Counter(c[2] for c in cat).most_common())
    if "--no-printful" not in sys.argv:
        pr = [p for p in products() if p["id"] != "calendar" or len(CALENDAR) >= 12]
        json.dump(pr, open(os.path.join(OUT, "products.json"), "w", encoding="utf-8"), ensure_ascii=False, separators=(",", ":"))
        print("products:", [(p["id"], len(p.get("variants") or p.get("colors"))) for p in pr])
    modules(font)
    open(os.path.join(ROOT, "tools", "shop-worker", "store-data.js"), "w", encoding="utf-8", newline="\n").write(
        "/* Built by tools/build_store.py. */\nexport const CATALOG = " + json.dumps(cat, ensure_ascii=False, separators=(",", ":")) +
        ";\nexport const PRODUCTS = " + open(os.path.join(OUT, "products.json"), encoding="utf-8").read() + ";\n")
    print("modules written")
