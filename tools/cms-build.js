/* The UFO Archive → Tenshi CMS. Run in a tab signed in to the CMS (cms.tenshisystems.com):
     window.UF = { raw: "https://raw.githubusercontent.com/jcali0351/ufo/<commit>/", deploy: true };   // add siteId once the site exists
     eval(await (await fetch(UF.raw + "tools/cms-build.js")).text())
   Progress: window.UF_LOG, window.UF_DONE. Safe to run again: it uploads only missing pictures and creates only missing
   entries; existing entries and pages that someone has edited in the CMS are left as they are (pass refresh: true to
   rewrite the entries from the data). */
(async () => {
  const O = Object.assign({ deploy: true, refresh: false }, window.UF || {});
  const LOG = (window.UF_LOG = []); window.UF_DONE = false;
  const say = (m) => { LOG.push(m); console.log("[UFO]", m); };
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  async function api(method, url, body, form) {
    for (let i = 0; i < 5; i++) {
      const r = await fetch(url, { method, headers: form ? { "X-Tenshi": "1" } : { "X-Tenshi": "1", "Content-Type": "application/json" }, body: form || (body ? JSON.stringify(body) : undefined) });
      const t = await r.text();
      if (r.ok) { try { return t ? JSON.parse(t) : {}; } catch (e) { return t; } }
      if (r.status === 429 || r.status >= 500) { await sleep(2500 * (i + 1)); continue; }
      throw new Error(method + " " + url + " " + r.status + " " + t.slice(0, 300));
    }
    throw new Error(method + " " + url + " failed");
  }
  const pool = async (items, n, fn) => { let i = 0; await Promise.all(Array.from({ length: n }, async () => { while (i < items.length) { const k = i++; try { await fn(items[k]); } catch (e) { say("error: " + e.message); } } })); };
  // files come from O.raw (a raw.githubusercontent.com commit), or through O.get(path) -> Response (the local bridge)
  const raw = async (p) => { const r = O.get ? await O.get(p) : await fetch(O.raw + p, { cache: "no-store" }); if (!r.ok) throw new Error(p + " " + r.status); return r; };
  const nb = (type, data) => ({ id: Math.random().toString(16).slice(2, 10), type, data });
  const fmt = (n) => Number(n).toLocaleString("en-US");

  // 1. the template: a copy of Atlas with the archive's styles, map script, Leaflet and the map data
  const TPL = "ufo-archive";
  const put = (path, text) => api("PUT", "/api/templates/" + TPL + "/file", { path, text });
  if (!(await (await fetch("/templates")).text()).includes('/templates/' + TPL + '"')) say("template " + (await api("POST", "/api/templates", { name: "UFO Archive", from: "atlas" })).id);
  const atlasCss = await (await fetch("/t/atlas/style.css")).text(), atlasJs = await (await fetch("/t/atlas/site.js")).text();
  await put("style.css", atlasCss + "\n" + await (await raw("cms/ufo.css")).text());
  await put("site.js", atlasJs + "\n" + await (await raw("cms/ufo.js")).text());
  await put("map.json", await (await raw("data/cms/map.json")).text());
  for (const f of ["leaflet.js", "leaflet.css"]) {
    const r = await fetch("https://unpkg.com/leaflet@1.9.4/dist/" + f); if (!r.ok) throw new Error("leaflet " + f + " " + r.status);
    await put("vendor/" + f, "/* Leaflet 1.9.4, BSD-2-Clause, https://leafletjs.com */\n" + await r.text());
  }
  await api("PATCH", "/api/templates/" + TPL, { name: "UFO Archive", description: "Night sky, paper pages and one signal green, for the UFO Archive. Copied from Atlas." }).catch(() => {});
  say("template ready");

  // 2. the site
  let sid = O.siteId, created = false;
  if (!sid) { created = true;
    const r = await api("POST", "/api/sites", { name: "The UFO Archive", template: TPL, subdomain: "ufo", description: "UFO sightings, investigations and explanations, from the sources." });
    sid = r.site.id; say("created site " + sid);
  }
  window.UF_SITE = sid;
  await api("POST", "/api/sites/" + sid + "/settings", { template: TPL, theme: { colors: { primary: "#0B1026", accent: "#3FD9A6", surface: "#F6F7FB", ink: "#14182B" }, fonts: { heading: "space-grotesk", body: "inter" }, radius: 8, style: "bold" } })
    .catch(async () => api("POST", "/api/sites/" + sid + "/settings", { template: TPL, theme: { colors: { primary: "#0B1026", accent: "#3FD9A6", surface: "#F6F7FB", ink: "#14182B" }, fonts: { heading: "oswald", body: "inter" }, radius: 8, style: "bold" } }));
  const sec = await api("GET", "/api/sites/" + sid + "/security"); const st = sec.settings || sec;
  await api("PUT", "/api/sites/" + sid + "/security", { extra_hosts: [...new Set((st.extra_hosts || []).concat(["tile.openstreetmap.org"]))], report_only: !!st.report_only });
  if (O.leadEmail) await api("PUT", "/api/sites/" + sid + "/lead-email", { email: O.leadEmail }).catch((e) => say("lead email: " + e.message));
  say("theme, security set");

  // 3. collections
  const C = await (await raw("data/cms/counts.json")).json();
  const base = [{ name: "picture", label: "Picture", type: "media" }, { name: "summary", label: "Overview", type: "textarea", show: false },
    { name: "description", label: "In short", type: "text", show: true }];
  const tail = [{ name: "story", label: "The full story", type: "rich", show: false }, { name: "photo_credit", label: "Picture credit", type: "rich", show: false },
    { name: "sources", label: "Sources", type: "rich", show: false }];
  const KINDS = ["Sighting", "Mass sighting or wave", "Close encounter or incident", "Aviation encounter", "Abduction report", "Crash claim", "Photograph or film",
    "Mystery lights", "Unidentified objects and drones", "Historical account", "Hoax"];
  const TYPES = {
    cases: { name: "Cases", singular: "Case", fields: base.concat([{ name: "kind", label: "Kind", type: "select", options: KINDS, filter: true, show: true },
      { name: "date", label: "When", type: "text", show: true }, { name: "year", label: "Year", type: "text", show: false }, { name: "country", label: "Country", type: "text", show: true }], tail) },
    investigations: { name: "Investigations", singular: "Investigation", fields: base.concat([{ name: "years", label: "When", type: "text", show: true }, { name: "country", label: "Country", type: "text", show: true }], tail) },
    explanations: { name: "Explanations", singular: "Explanation", fields: base.concat(tail) },
    theories: { name: "Theories", singular: "Theory", fields: base.concat(tail) },
    people: { name: "People", singular: "Person", fields: base.concat([{ name: "role", label: "Role", type: "select", options: ["Ufologist", "Skeptic", "Witness or figure in a case", "Associated with ufology"], filter: true, show: true },
      { name: "life", label: "Lived", type: "text", show: true }, { name: "country", label: "Country", type: "text", show: false }], tail) },
    organizations: { name: "Organizations", singular: "Organization", fields: base.concat([{ name: "years", label: "Founded", type: "text", show: true }, { name: "country", label: "Country", type: "text", show: true }], tail) },
    places: { name: "Places", singular: "Place", fields: base.concat([{ name: "country", label: "Country", type: "text", show: true }], tail) },
    topics: { name: "Encyclopedia", singular: "Article", fields: base.concat(tail) },
  };
  const ctHtml = await (await fetch("/sites/" + sid + "/content")).text();
  const tid = {};
  for (const [slug, t] of Object.entries(TYPES)) {
    const m = ctHtml.match(new RegExp("/sites/" + sid + "/content/(\\d+)\"><b>" + t.name + "</b>"));
    const body = { name: t.name, singular: t.singular, slug, detail_pages: true, fields: t.fields };
    const saved = m ? await api("PUT", "/api/content-types/" + m[1], body) : await api("POST", "/api/sites/" + sid + "/content-types", body);
    tid[slug] = saved.id || +m[1];
  }
  say("collections: " + JSON.stringify(tid));
  const media = {};
  for (const m of ((await api("GET", "/api/sites/" + sid + "/media")).items || [])) if (m.title) media[m.title] = m.id;
  for (const slug of Object.keys(TYPES)) {
    if (O.pagesOnly) break;
    const list = await (await raw("data/cms/" + slug + ".json")).json();
    const up = list.filter((e) => e.photo && !media[e.photo.title]);
    await pool(up, 3, async (e) => {
      const name = e.photo.file.split("/").pop();
      const fd = new FormData(); fd.append("files", new File([await (await raw(e.photo.file)).blob()], name, { type: "image/webp" }));
      const res = await api("POST", "/api/sites/" + sid + "/media", null, fd);
      if (!res.items || !res.items[0]) { say("picture refused " + e.photo.title); return; }
      media[e.photo.title] = res.items[0].id;
      await api("PATCH", "/api/media/" + media[e.photo.title], { title: e.photo.title, alt: e.photo.alt.slice(0, 480), caption: e.photo.caption.slice(0, 480), category: "Wikimedia Commons", tags: slug });
    });
    const doc = new DOMParser().parseFromString(await (await fetch("/sites/" + sid + "/content/" + tid[slug], { cache: "no-store" })).text(), "text/html");
    const have = {}; for (const e of (JSON.parse((doc.querySelector("#en-data") || {}).textContent || "{}").entries || [])) have[e.slug] = e.id;
    let n = 0, u = 0;
    await pool(list, 3, async (e) => {
      const data = Object.assign({ picture: e.photo ? String(media[e.photo.title] || "") : "" }, e.data);
      const body = { title: e.title, slug: e.slug, data, status: "published" };
      if (!have[e.slug]) { await api("POST", "/api/content-types/" + tid[slug] + "/entries", body); n++; }
      else if (O.refresh) { await api("PUT", "/api/entries/" + have[e.slug], body); u++; }
    });
    say(slug + ": " + list.length + " (" + up.length + " pictures uploaded, " + n + " new" + (u ? ", " + u + " refreshed" : "") + ")");
  }

  // 4. pages (a page someone already edited in the CMS keeps its text unless refresh is set)
  const P = {};
  (await (await fetch("/sites/" + sid + "/pages", { cache: "no-store" })).text()).replace(/data-id="(\d+)"[\s\S]*?<small>\/([a-z0-9-]*?)(?:\.html)? ·/g, (_, id, s) => { P[s || "index"] = +id; return ""; });
  // a site created in this run (or named in O.starter) still has the template's starter pages: those are rewritten
  const fresh = new Set(created || O.starter ? Object.keys(P) : []);
  const order = [];
  async function page(slug, title, blocks, opts) {
    let id = P[slug], isNew = !id;
    if (!id) { id = (await api("POST", "/api/sites/" + sid + "/pages", { title, slug })).id; P[slug] = id; }
    if (isNew || fresh.has(slug) || O.refresh) await api("PATCH", "/api/pages/" + id, Object.assign({ title, blocks, in_menu: false }, opts || {}));
    order.push(id);
  }
  const coll = (k, extra) => nb("collection", Object.assign({ type_id: tid[k], layout: "cards", columns: "3", sort: "title", limit: 0, filters: true, search: true }, extra || {}));
  const hero = media["cases-mcminnville-ufo-photographs"] || media["cases-phoenix-lights"] || media["cases-1561-celestial-phenomenon-over-nuremberg"] || "";
  const stats = '<div class="uf-stats">' + [["cases", C.cases, "cases"], ["investigations", C.investigations, "investigations"], ["explanations", C.explanations, "explanations"],
    ["theories", C.theories, "theories"], ["people", C.people, "people"], ["places", C.places, "places"], ["map", C.mapped, "on the map"]]
    .map(([u, n, w]) => '<a href="' + u + '.html"><b>' + fmt(n) + "</b><span>" + w + "</span></a>").join("") + "</div>";
  const total = C.cases + C.investigations + C.explanations + C.theories + C.people + C.organizations + C.places + C.topics;

  await page("index", "Home", [
    nb("hero", { kicker: "Sightings, investigations and explanations, from the sources", heading: "The UFO Archive",
      text: "From the celestial battle over Nuremberg in 1561 to the Pentagon's own UAP office: " + fmt(C.cases) + " cases, " + fmt(C.investigations) + " government investigations and the people, places and explanations around them. " + fmt(total) + " articles in all, every one sourced.",
      button_text: "Browse the cases", button_link: "cases", call_button: false, image: hero, layout: "background" }),
    nb("html", { html: stats }),
    nb("text", { heading: "What people saw, and what it turned out to be", body: "<p>An unidentified flying object is just that: something in the sky that the person who saw it could not identify. Most reports are later explained as aircraft, balloons, planets, satellites, meteors, clouds or tricks of the eye; a few stay unexplained even after careful study. This archive keeps both, side by side, with the evidence and the arguments, so you can judge for yourself.</p><p>Open a <a href=\"cases.html\">case</a> for the full account, the <a href=\"map.html\">map</a> to see where it happened, the <a href=\"timeline.html\">timeline</a> for when, and the <a href=\"explanations.html\">explanations</a> for the things most often mistaken for flying saucers.</p>" }),
    coll("cases", { heading: "Famous cases", intro: "Waves of sightings, aviation encounters, landings, photographs, crash claims and the hoaxes that fooled the press.", limit: 6, search: false, filters: false, sort: "manual" }),
    nb("html", { html: '<h2>Where it happened</h2><div class="uf-map" role="region" aria-label="Map of UFO cases, places and organizations"></div><p><small>' + fmt(C.mapped) + ' cases, places and organizations with known coordinates. <a href="map.html">Open the full map</a>.</small></p>' }),
    nb("columns", { heading: "Inside the archive", style: "cards", areas: [
      { heading: "Investigations", text: "<p>Project Sign, Grudge and Blue Book, the Condon Committee, France's GEIPAN, Britain's Project Condign and the Pentagon's All-domain Anomaly Resolution Office.</p>", button_text: "Government investigations", button_link: "investigations" },
      { heading: "Explanations", text: "<p>Venus, weather balloons, sky lanterns, Starlink trains, lenticular clouds, ball lightning, secret spy planes and the tricks our eyes and cameras play.</p>", button_text: "What it usually is", button_link: "explanations" },
      { heading: "Theories", text: "<p>From the extraterrestrial hypothesis to the psychosocial one, and the big questions behind them: the Fermi paradox, the Drake equation, technosignatures.</p>", button_text: "Theories and hypotheses", button_link: "theories" } ] }),
    coll("explanations", { heading: "Often mistaken for a UFO", limit: 6, search: false, filters: false, sort: "manual" }),
  ], { seo_title: "The UFO Archive: sightings, investigations and explanations", seo_description: fmt(C.cases) + " UFO cases from 1561 to today, the government investigations into them, the explanations, theories, people and places, with a map and a timeline. Every article sourced." });
  await page("cases", "Cases", [nb("text", { heading: "UFO cases", body: "<p>" + fmt(C.cases) + " sightings, encounters and hoaxes from around the world, from sixteenth-century broadsheets to the 2023 high-altitude objects. Filter by kind, or search by name or place. Each case gives the full account and the explanations put forward, with links to the sources.</p>" }), coll("cases")],
    { seo_description: fmt(C.cases) + " UFO cases: mass sightings, aviation encounters, close encounters, abduction reports, crash claims, photographs, mystery lights and hoaxes." });
  await page("map", "Map", [nb("text", { heading: "The map", body: "<p>Every case, place and organization in the archive with known coordinates. Click a dot for its name and year, then open its page. Use the buttons to show or hide each kind of case.</p>" }),
    nb("html", { html: '<div class="uf-map" role="region" aria-label="Map of UFO cases, places and organizations"></div><p><small>Coordinates from Wikipedia and Wikidata. Map data &copy; OpenStreetMap contributors.</small></p>' })],
    { seo_description: "A world map of famous UFO cases, places and organizations." });
  await page("timeline", "Timeline", [nb("text", { heading: "Timeline", body: "<p>The cases in the archive in the order they happened, oldest first. Dates come from Wikidata where it has them, otherwise from the article itself.</p>" }),
    nb("html", { html: await (await raw("data/cms/timeline.html")).text() })], { seo_description: "Famous UFO cases in date order, from 1561 to today." });
  await page("investigations", "Investigations", [nb("text", { heading: "Government investigations", body: "<p>" + fmt(C.investigations) + " official programs, studies, reports and hearings: the U.S. Air Force's Project Sign, Grudge and Blue Book, the Robertson Panel and the Condon Committee, Britain's Flying Saucer Working Party and Project Condign, France's GEIPAN and COMETA, and the U.S. Congress hearings and the All-domain Anomaly Resolution Office of recent years.</p>" }), coll("investigations")],
    { seo_description: "Government investigations of UFOs: Project Blue Book, the Condon Committee, GEIPAN, Project Condign, AATIP, AARO and more." });
  await page("explanations", "Explanations", [nb("text", { heading: "What it usually is", body: "<p>Investigators have found that most UFO reports have ordinary causes. These " + fmt(C.explanations) + " are among the most common: planets and stars, the atmosphere's own light shows, balloons, lanterns, satellites, rockets, secret aircraft, and the way our eyes, minds and cameras work. Each page gives the opening of its Wikipedia article.</p>" }), coll("explanations")],
    { seo_description: "The natural and man-made things most often reported as UFOs: Venus, balloons, satellites, clouds, lightning, spy planes and more." });
  await page("theories", "Theories", [nb("text", { heading: "Theories and hypotheses", body: "<p>The ideas people have put forward to explain UFOs, from visitors from other worlds to psychology and folklore, the conspiracy theories that grew around them, and the scientific questions about life elsewhere.</p>" }), coll("theories")],
    { seo_description: "UFO hypotheses and conspiracy theories, and the science of the search for life elsewhere." });
  await page("people", "People", [nb("text", { heading: "People", body: "<p>" + fmt(C.people) + " researchers, skeptics, witnesses, officials and writers. Filter by role.</p>" }), coll("people", { columns: "4" })],
    { seo_description: "Ufologists, skeptics, witnesses and officials in UFO history." });
  await page("places", "Places", [nb("text", { heading: "Places", body: "<p>Air bases, test ranges, towns, highways and museums that became part of the story.</p>" }), coll("places")],
    { seo_description: "Places in UFO history: Area 51, Roswell, Rendlesham Forest, Hessdalen and more." });
  await page("organizations", "Organizations", [nb("text", { heading: "Organizations", body: "<p>The civilian groups and official offices that collect and study UFO reports.</p>" }), coll("organizations")],
    { seo_description: "UFO research organizations: MUFON, NICAP, APRO, CUFOS, BUFORA, GEIPAN and more." });
  await page("encyclopedia", "Encyclopedia", [nb("text", { heading: "Encyclopedia", body: "<p>The words and ideas of ufology, from flying saucers and close encounters to the search for extraterrestrial intelligence, and overviews of UFO sightings country by country.</p>" }), coll("topics")],
    { seo_description: "An encyclopedia of UFOs: terms, ideas and UFO sightings by country." });
  await page("about", "About", [nb("text", { heading: "About the UFO Archive", body:
    "<p>The UFO Archive gathers the best-documented UFO cases and the investigations, explanations, theories, people and places around them, in one place, with the evidence and the doubts side by side. It takes no position on what anyone saw. Where an investigation found an explanation, the case says so; where a case remains unexplained, it says that too.</p>" +
    "<h3>How it is made</h3><p>Every article is the text of the matching English Wikipedia article (under CC BY-SA 4.0), credited with a link to the exact version used, so the sources and footnotes are one click away. Dates, places and countries come from Wikidata (CC0). Pictures come from Wikimedia Commons and carry their author and licence. Nothing in the archive is invented: when a source says nothing, neither do we.</p>" +
    "<h3>Not affiliated</h3><p>This is a free public project from Tenshi Systems. It isn't connected with any government, military, space agency or UFO organization named on it.</p>" })]);
  await page("sources", "Sources", [nb("text", { heading: "Sources and licences", body:
    "<ul><li><strong>Text:</strong> <a href=\"https://en.wikipedia.org/\">Wikipedia</a>, under <a href=\"https://creativecommons.org/licenses/by-sa/4.0/\">CC BY-SA 4.0</a>. Each article names and links the version it comes from; the footnotes and reference lists are on Wikipedia.</li>" +
    "<li><strong>Facts:</strong> <a href=\"https://www.wikidata.org/\">Wikidata</a> (CC0): dates, countries, coordinates.</li>" +
    "<li><strong>Pictures:</strong> <a href=\"https://commons.wikimedia.org/\">Wikimedia Commons</a>, under the licence stated on each picture's page; many are public-domain U.S. government works.</li>" +
    "<li><strong>Map:</strong> &copy; <a href=\"https://www.openstreetmap.org/copyright\">OpenStreetMap</a> contributors, drawn with <a href=\"https://leafletjs.com/\">Leaflet</a>.</li></ul>" +
    "<h3>Official sources worth reading</h3><ul><li><a href=\"https://www.aaro.mil/\">All-domain Anomaly Resolution Office</a> (U.S. Department of Defense)</li><li><a href=\"https://www.archives.gov/research/military/air-force/ufos\">Project Blue Book records</a> at the U.S. National Archives</li><li><a href=\"https://www.cnes-geipan.fr/\">GEIPAN</a> (France's national space agency, CNES)</li><li><a href=\"https://science.nasa.gov/uap/\">NASA on unidentified anomalous phenomena</a></li></ul>" })]);
  await page("contact", "Contact", [nb("text", { heading: "Contact", body: "<p>Corrections, suggestions for cases to add and questions about a picture's licence. To report something you saw in the sky, the national bodies listed on the <a href=\"sources.html\">Sources</a> page are the right place.</p>" }), nb("contact_form", { preset: "contact", heading: "Send a message" })]);
  await page("privacy", "Privacy", [nb("text", { heading: "Privacy", body: "<p>The UFO Archive has no accounts and no advertising and doesn't track you across sites. Messages sent through the contact form reach the project inbox; your email address is used only to reply. The map loads its tiles from OpenStreetMap, which sees your IP address as any website does.</p>" })]);
  await page("terms", "Terms", [nb("text", { heading: "Terms", body: "<p>The UFO Archive is provided as is, for information and enjoyment. Text from Wikipedia stays under CC BY-SA 4.0 and pictures under the licence on each file; reuse them on those terms, with credit.</p>" })]);
  for (const s of ["services", "work"]) if (P[s] && fresh.has(s)) { await api("DELETE", "/api/pages/" + P[s]); delete P[s]; }
  await api("POST", "/api/sites/" + sid + "/pages/order", { ids: order.concat(Object.values(P).filter((i) => !order.includes(i))) }).catch((e) => say("order: " + e.message));
  say("pages: " + Object.keys(P).join(", "));

  // 5. business profile, header and footer
  await api("POST", "/api/sites/" + sid + "/profile", { company: { name: "The UFO Archive", tagline: "Sightings, investigations and explanations, from the sources",
    description: "The UFO Archive gathers famous UFO cases, the government investigations into them, the explanations, theories, people and places, with a map and a timeline. A free public project from Tenshi Systems." },
    seo: { title: "The UFO Archive: sightings, investigations and explanations", description: "Famous UFO cases from 1561 to today, the investigations, explanations, theories, people and places, every article sourced." } }).catch((e) => say("profile: " + e.message));
  const ch = await api("GET", "/api/sites/" + sid + "/chrome");
  ch.header = Object.assign(ch.header || {}, { enabled: true, show_name: true, show_phone: false, menu: "custom", cta_text: "Map", cta_link: "map",
    links: [["Cases", "cases"], ["Timeline", "timeline"], ["Investigations", "investigations"], ["Explanations", "explanations"], ["Theories", "theories"], ["People", "people"], ["Places", "places"], ["Encyclopedia", "encyclopedia"], ["About", "about"]].map(([label, link]) => ({ label, link })) });
  ch.footer = Object.assign(ch.footer || {}, { enabled: true, show_contact: false,
    about: "Famous UFO cases and the investigations, explanations, theories, people and places around them, every article sourced. A free public project from Tenshi Systems, not connected with any government or UFO organization.",
    columns: [{ heading: "Explore", links: [["Cases", "cases"], ["Map", "map"], ["Timeline", "timeline"], ["Investigations", "investigations"], ["Explanations", "explanations"]].map(([label, link]) => ({ label, link })) },
              { heading: "Reference", links: [["Theories", "theories"], ["People", "people"], ["Places", "places"], ["Organizations", "organizations"], ["Encyclopedia", "encyclopedia"]].map(([label, link]) => ({ label, link })) },
              { heading: "About", links: [["About", "about"], ["Sources", "sources"], ["Contact", "contact"], ["Privacy", "privacy"], ["Terms", "terms"]].map(([label, link]) => ({ label, link })) }],
    copyright: "© {year} Tenshi Systems · Text from Wikipedia under CC BY-SA 4.0 · Pictures under the licence on each file" });
  await api("PUT", "/api/sites/" + sid + "/chrome", ch);
  say("header and footer set");

  if (O.deploy) { const d = await api("POST", "/api/sites/" + sid + "/deploy", { note: "The UFO Archive: built from the ufo repository" }); say("deployed: " + (d.build && d.build.status) + " " + (d.url || "")); }
  window.UF_DONE = true;
})().catch((e) => { (window.UF_LOG = window.UF_LOG || []).push("STOPPED: " + e.message); window.UF_DONE = true; });
