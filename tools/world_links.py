"""Marks the World Aircraft Catalogue rows that have a full Open Hangar type page ("p": the page slug, from
data/records/types.json by Wikidata item).   python tools/world_links.py"""
import json
T = {t["qid"]: t["slug"] for t in json.load(open("data/records/types.json", encoding="utf-8")) if t.get("qid")}
D = json.load(open("data/world/aircraft.json", encoding="utf-8"))
for r in D:
    r.pop("p", None)
    if r["q"] in T: r["p"] = T[r["q"]]
json.dump(D, open("data/world/aircraft.json", "w", encoding="utf-8"), ensure_ascii=False, separators=(",", ":"))
print(sum(1 for r in D if r.get("p")), "of", len(T), "type pages linked")
