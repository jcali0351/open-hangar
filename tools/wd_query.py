"""Tiny Wikidata Query Service helper used by the pull scripts."""
import json, time, urllib.parse, urllib.request
UA = {"User-Agent": "OpenHangarBuilder/1.0 (public non-commercial aircraft gallery; https://github.com/jcali0351/open-hangar)", "Accept": "application/sparql-results+json"}
def sparql(q):
    for i in range(8):
        try:
            req = urllib.request.Request("https://query.wikidata.org/sparql", data=urllib.parse.urlencode({"query": q}).encode(), headers={**UA, "Content-Type": "application/x-www-form-urlencoded"})
            return json.load(urllib.request.urlopen(req, timeout=120))["results"]["bindings"]
        except urllib.error.HTTPError as e:
            if e.code in (429, 500, 502, 503, 504): time.sleep(15 * (i + 1)); continue
            raise
def qid(b, k): return b[k]["value"].rsplit("/", 1)[1] if k in b and "/entity/" in b[k]["value"] else None
def val(b, k): return b.get(k, {}).get("value", "")
def get(url):
    for i in range(6):
        try: return json.load(urllib.request.urlopen(urllib.request.Request(url, headers={"User-Agent": UA["User-Agent"]}), timeout=60))
        except urllib.error.HTTPError as e:
            if e.code in (429, 500, 502, 503): time.sleep(10 * (i + 1)); continue
            raise
