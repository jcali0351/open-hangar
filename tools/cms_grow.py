"""Writes data/cms_grow.json for tools/cms_grow.js: everything the CMS needs to add the new aircraft types without
rebuilding the site. Entries are made by the same functions as tools/cms_site.py (type, photo and manufacturer
entries, the compare and timeline lists, the ICAO table of the air traffic maps), plus the counts before and after so
the page texts can be brought up to date.   python tools/cms_grow.py <old types> <old photos> <old types with photos>"""
import json, os, subprocess, sys
sys.path.insert(0, os.path.dirname(__file__))
import cms_site as S                                   # builds DATA from data/records/*.json (and refreshes tools/cms-build.js)

old = dict(zip(("types", "photos", "pic_types"), map(int, sys.argv[1:4])))
D = S.DATA
out = {"upload": [u for u in D["upload"] if u["path"].startswith("img/photos/")], "types": D["types"], "photos": D["photos"], "makers": D["makers"],
       "compare": D["compare"], "timeline": D["timeline"], "icao": D["icao"], "old": old,
       "new": {"types": D["counts"]["types"], "photos": D["counts"]["photos"], "pic_types": D["counts"]["pic_types"]}}
json.dump(out, open("data/cms_grow.json", "w", encoding="utf-8"), ensure_ascii=False, separators=(",", ":"))
print({k: len(v) for k, v in out.items() if isinstance(v, list)}, out["old"], out["new"], round(os.path.getsize("data/cms_grow.json") / 1048576, 1), "MB")
