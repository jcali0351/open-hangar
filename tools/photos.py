"""Web copies of the photos in the source folder (CATALOG.csv lists photographer, license and Commons page for each)
-> img/photos/<id>.webp (1600 px wide at most) and data/photos.json. Run: python tools/photos.py "<Aircraft Photos folder>"."""
import csv, json, os, re, sys
from PIL import Image, ImageOps
SRC = sys.argv[1]
rows = list(csv.DictReader(open(os.path.join(SRC, "CATALOG.csv"), encoding="utf-8")))
out = []
for r in rows:
    pid = re.sub(r"[^a-z0-9]+", "-", os.path.splitext(os.path.basename(r["filename"]))[0].lower()).strip("-")[:80].strip("-")
    dst = f"img/photos/{pid}.webp"
    if not os.path.exists(dst):
        im = ImageOps.exif_transpose(Image.open(os.path.join(SRC, r["filename"]))).convert("RGB")
        im.thumbnail((1600, 1600 * 2), Image.LANCZOS)
        if im.height > 1400: im.thumbnail((2400, 1400), Image.LANCZOS)
        im.save(dst, "WEBP", quality=80, method=6)        # no EXIF is written: location and camera data are stripped
    w, h = Image.open(dst).size
    lic = r["license"]
    out.append({"id": pid, "category": r["category"], "tags": [t.strip() for t in r["tags"].split(";") if t.strip()],
                "width": w, "height": h, "orientation": r["orientation"], "source": r["source site"], "photographer": r["photographer"].strip(),
                "license": re.sub(r"\s*\(.*\)\s*$", "", lic).replace("CC0 1.0 Universal", "CC0 1.0"), "license_note": lic,
                "url": r["source page URL"], "original": r["filename"]})
json.dump(out, open("data/photos.json", "w", encoding="utf-8"), ensure_ascii=False, indent=1)
print(len(out), "photos")
