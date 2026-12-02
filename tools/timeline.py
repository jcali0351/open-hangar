"""Step 3: the Timeline page (timeline.html): every case with a year, oldest first, grouped by period, each with its date,
kind and the first sentence of its Wikipedia summary, linked to the case page.  -> data/cms/timeline.html"""
import json, re
esc = lambda s: str(s or "").replace("&", "&amp;").replace("<", "&lt;").replace(">", "&gt;").replace('"', "&quot;")
C = [e for e in json.load(open("data/cms/cases.json", encoding="utf-8")) if e["data"]["year"]]
C.sort(key=lambda e: (int(e["data"]["year"]), e["title"]))
def period(y):
    y = int(y)
    if y < 1900: return "Before 1900"
    if y < 1940: return "1900 to 1939"
    return f"The {y // 10 * 10}s"
def first(s):
    m = re.match(r"(.{40,300}?[.!?])(\s|$)", s)
    return m.group(1) if m else s[:240]
html, cur = ['<div class="uf-tl">'], None
for e in C:
    p = period(e["data"]["year"])
    if p != cur:
        if cur: html.append("</ol>")
        html.append(f"<h3>{esc(p)}</h3><ol>"); cur = p
    d = e["data"]
    html.append(f'<li><span class="when">{esc(d["date"] or d["year"])}</span><a href="cases-{e["slug"]}.html">{esc(e["title"])}</a>'
                f'<span class="kind">{esc(d["kind"])}</span><p>{esc(first(d["summary"]))}</p></li>')
html.append("</ol></div>")
open("data/cms/timeline.html", "w", encoding="utf-8").write("".join(html))
print(len(C), "cases on the timeline, from", C[0]["data"]["year"], "to", C[-1]["data"]["year"])
