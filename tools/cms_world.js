/* Installs the World Aircraft Catalogue on Open Hangar without touching anything else the builder made:
   1. the template's style.css and site.js get the current cms/hangar.css and cms/hangar.js (after Atlas, as the builder does),
      and world/aircraft.json (data/world/aircraft.json) becomes a template file served beside them;
   2. the "World aircraft" page (world-aircraft.html): an intro and the catalogue, in the menu after Aircraft types;
   3. a "World aircraft" link in the footer's Explore column; then publishes if deploy is set.
   Run in a signed-in CMS tab:
     window.OHW = { site: 60, raw: "https://raw.githubusercontent.com/jcali0351/open-hangar/<commit>/", deploy: true };
     eval(await (await fetch(OHW.raw + "tools/cms_world.js")).text())
   Progress: window.OHW_LOG, window.OHW_DONE. Safe to run again. */
(async () => {
  const O = Object.assign({ site: 60, tpl: "open-hangar", deploy: false }, window.OHW || {});
  const LOG = (window.OHW_LOG = []); window.OHW_DONE = false;
  const say = (m) => { LOG.push(m); console.log("[world]", m); };
  const H = { "X-Tenshi": "1", "Content-Type": "application/json" };
  const api = async (m, u, b) => { const r = await fetch(u, { method: m, headers: H, body: b ? JSON.stringify(b) : undefined }); const t = await r.text(); if (!r.ok) throw new Error(m + " " + u + " " + r.status + " " + t.slice(0, 200)); try { return JSON.parse(t); } catch (e) { return t; } };
  const raw = async (p) => { const r = await fetch(O.raw + p, { cache: "no-store" }); if (!r.ok) throw new Error(p + " " + r.status); return r.text(); };
  const put = (path, text) => api("PUT", "/api/templates/" + O.tpl + "/file", { path, text });
  const nb = (type, data) => ({ id: Math.random().toString(16).slice(2, 10), type, data });
  const sid = O.site;

  // 1. template
  const atlasCss = await (await fetch("/t/atlas/style.css")).text(), atlasJs = await (await fetch("/t/atlas/site.js")).text();
  await put("style.css", atlasCss + "\n" + await raw("cms/hangar.css"));
  await put("site.js", atlasJs + "\n" + await raw("cms/hangar.js"));
  const data = await raw("data/world/aircraft.json");
  await put("world/aircraft.json", data);
  const n = JSON.parse(data).length;
  say("template: styles, script and " + n + " aircraft");

  // 2. the page
  const list = await (await fetch("/sites/" + sid + "/pages")).text();
  const pages = {};
  list.replace(/data-id="(\d+)"[\s\S]*?<small>\/([a-z0-9-]*?)(?:\.html)? ·/g, (_, id, slug) => { pages[slug || "index"] = +id; return ""; });
  let id = pages["world-aircraft"];
  if (!id) { id = (await api("POST", "/api/sites/" + sid + "/pages", { title: "World aircraft", slug: "world-aircraft" })).id; say("page created " + id); }
  const fmt = n.toLocaleString("en-US");
  await api("PATCH", "/api/pages/" + id, {
    title: "World aircraft", in_menu: true,
    seo_title: "World Aircraft Catalogue: " + fmt + " aircraft types from every country | Open Hangar",
    seo_description: "Search " + fmt + " aircraft types from every country and era, from 1890s gliders to today's airliners, drones and helicopters, with openly licensed photos and Wikidata facts.",
    blocks: [
      nb("text", { heading: "The World Aircraft Catalogue", body:
        "<p>Every aircraft model and family recorded in Wikidata: " + fmt + " types from every country and era, from pioneer gliders and First World War " +
        "fighters to today's airliners, business jets, helicopters and drones. Search by name, maker or ICAO code, filter by role, country and decade, " +
        "and open any type for its facts and photograph.</p><p>Facts come from <a href=\"https://www.wikidata.org/\">Wikidata</a> (CC0) and are refreshed " +
        "from it; the photographs are the type's own picture on <a href=\"https://commons.wikimedia.org/\">Wikimedia Commons</a>, each credited with its " +
        "author and licence. Types marked with a full spec sheet have their own page here, with more photos. A blank means no source gives that value yet.</p>" }),
      nb("html", { html: '<div class="oh-world"></div>' })
    ]
  });
  // menu: right after Aircraft types
  const ids = Object.values(pages).concat(pages["world-aircraft"] ? [] : [id]);
  const order = ids.filter((x) => x !== id); const at = order.indexOf(pages["aircraft"]);
  order.splice(at >= 0 ? at + 1 : order.length, 0, id);
  await api("POST", "/api/sites/" + sid + "/pages/order", { ids: order }).catch((e) => say("order: " + e.message));
  say("page: world-aircraft (" + id + ")");

  // 3. footer
  const ch = await api("GET", "/api/sites/" + sid + "/chrome");
  const col = ((ch.footer || {}).columns || []).find((c) => /explore/i.test(c.heading || ""));
  if (col && !col.links.some((l) => l.link === "world-aircraft")) {
    const i = col.links.findIndex((l) => l.link === "aircraft");
    col.links.splice(i >= 0 ? i + 1 : col.links.length, 0, { label: "World aircraft", link: "world-aircraft" });
    col.links = col.links.slice(0, 10);
    await api("PUT", "/api/sites/" + sid + "/chrome", ch); say("footer link");
  }
  if (O.deploy) { const d = await api("POST", "/api/sites/" + sid + "/deploy", { note: "World Aircraft Catalogue: " + fmt + " aircraft types" }); say("deployed: " + (d.build && d.build.status)); }
  window.OHW_DONE = true;
})().catch((e) => { (window.OHW_LOG = window.OHW_LOG || []).push("STOPPED: " + e.message); window.OHW_DONE = true; });
