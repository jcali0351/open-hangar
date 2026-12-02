"""Small helpers for the Wikipedia / Commons APIs (polite User-Agent, retries)."""
import json, time, urllib.parse, urllib.request
UA = {"User-Agent": "UFOArchiveBuilder/1.0 (https://ufo.tenshisystems.com)"}
def get(url, **q):
    u = url + "?" + urllib.parse.urlencode({"format": "json", "formatversion": 2, **q})
    for i in range(6):
        try: return json.load(urllib.request.urlopen(urllib.request.Request(u, headers=UA), timeout=90))
        except Exception as e:
            time.sleep(4 * (i + 1))
    return {}
WP = "https://en.wikipedia.org/w/api.php"
COM = "https://commons.wikimedia.org/w/api.php"
def members(cat, ns="0|14", api=WP):
    out, cont = [], {}
    while True:
        r = get(api, action="query", list="categorymembers", cmtitle=cat, cmnamespace=ns, cmlimit=500, **cont)
        out += r.get("query", {}).get("categorymembers", [])
        if "continue" not in r: return out
        cont = r["continue"]
