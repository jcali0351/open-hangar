/* Installs Open Hangar's discovery features without touching anything else the builder made:
   1. the template's style.css and site.js get the current cms/hangar.css and cms/hangar.js (after Atlas, as the builder does),
      and data/features/*.json (from tools/features.py) become template files under features/;
   2. Wikimedia Commons is allowed in the site's content security policy (the cockpit and engine galleries read it live);
   3. the pages: Discover (in the menu, after World aircraft), Size to scale, Quiz, Records, Families, Flying now, Spotter mode
      and Request an aircraft; the homepage gets "Aircraft of the day" right after the hero, once;
   4. a "Discover" link in the footer's Explore column; then publishes if deploy is set.
   Run in a signed-in CMS tab:
     window.OHF = { site: 60, raw: "https://raw.githubusercontent.com/jcali0351/open-hangar/<commit>/", deploy: true };
     eval(await (await fetch(OHF.raw + "tools/cms_features.js")).text())
   Progress: window.OHF_LOG, window.OHF_DONE. Safe to run again: pages are found by address and updated in place. */
(async () => {
  const O = Object.assign({ site: 60, tpl: "open-hangar", deploy: false }, window.OHF || {});
  const LOG = (window.OHF_LOG = []); window.OHF_DONE = false;
  const say = (m) => { LOG.push(m); console.log("[features]", m); };
  const H = { "X-Tenshi": "1", "Content-Type": "application/json" };
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  async function api(m, u, b) {
    for (let i = 0; i < 5; i++) {
      const r = await fetch(u, { method: m, headers: H, body: b ? JSON.stringify(b) : undefined }); const t = await r.text();
      if (r.ok) { try { return t ? JSON.parse(t) : {}; } catch (e) { return t; } }
      if (r.status === 429 || r.status >= 500) { await sleep(2500 * (i + 1)); continue; }
      throw new Error(m + " " + u + " " + r.status + " " + t.slice(0, 200));
    }
    throw new Error(m + " " + u + " failed");
  }
  const raw = async (p) => { const r = await fetch(O.raw + p, { cache: "no-store" }); if (!r.ok) throw new Error(p + " " + r.status); return r.text(); };
  const put = (path, text) => api("PUT", "/api/templates/" + O.tpl + "/file", { path, text });
  const nb = (type, data) => ({ id: Math.random().toString(16).slice(2, 10), type, data });
  const doc = async (u) => new DOMParser().parseFromString(await (await fetch(u, { cache: "no-store" })).text(), "text/html");
  const sid = O.site;

  // 1. template
  const atlasCss = await (await fetch("/t/atlas/style.css")).text(), atlasJs = await (await fetch("/t/atlas/site.js")).text();
  await put("style.css", atlasCss + "\n" + await raw("cms/hangar.css"));
  await put("site.js", atlasJs + "\n" + await raw("cms/hangar.js"));
  const FILES = ["daily.json", "quiz.json", "size.json", "live.json", "pages.json", "makers.json", "spots.json"].concat(Array.from({ length: 16 }, (_, n) => "fam-" + n + ".json"));
  for (const f of FILES) await put("features/" + f, await raw("data/features/" + f));
  const records = await raw("data/features/records.html");
  say("template: styles, script and " + FILES.length + " data files");

  // 2. security: Wikimedia Commons for the cockpit and engine galleries
  const sec = await api("GET", "/api/sites/" + sid + "/security"); const st = sec.settings || sec;
  await api("PUT", "/api/sites/" + sid + "/security", { extra_hosts: [...new Set((st.extra_hosts || []).concat(["commons.wikimedia.org", "upload.wikimedia.org"]))], report_only: !!st.report_only });
  say("security: Wikimedia Commons allowed");

  // 3. pages
  const pages = {};
  (await (await fetch("/sites/" + sid + "/pages", { cache: "no-store" })).text()).replace(/data-id="(\d+)"[\s\S]*?<small>\/([a-z0-9-]*?)(?:\.html)? ·/g, (_, id, slug) => { pages[slug || "index"] = +id; return ""; });
  const created = [];
  async function page(slug, title, blocks, extra) {
    let id = pages[slug];
    if (!id) { id = (await api("POST", "/api/sites/" + sid + "/pages", { title, slug })).id; pages[slug] = id; created.push(id); }
    await api("PATCH", "/api/pages/" + id, Object.assign({ title, in_menu: false, blocks }, extra || {}));
    say("page: " + slug + " (" + id + ")");
    return id;
  }
  const card = (h, t, l) => '<a href="' + l + '.html"><b>' + h + "</b><span>" + t + "</span></a>";
  const DISCOVER = '<div class="oh-go">' + [
    card("Aircraft of the day", "A new type every day on the home page, with one thing that sets it apart", "index"),
    card("Size to scale", "Up to four aircraft overlaid, beside a bus, a tennis court and a football pitch", "size"),
    card("Guess the aircraft", "Ten photographs, four names each, three levels. Share your score", "quiz"),
    card("Records", "Fastest, highest, longest range, widest, most built", "records"),
    card("Family trees", "Variants, ancestors and descendants, from the 737 to the Spitfire", "families"),
    card("Flying right now", "Which types are in the air over twenty of the world's busiest skies, live", "flying-now"),
    card("Spotter mode", "What's overhead where you are, or at any airport, nearest first", "spotter"),
    card("Request an aircraft", "Tell us which type the hangar should add next", "request")].join("") + "</div>";
  const discoverId = await page("discover", "Discover", [
    nb("text", { heading: "Discover", body: "<p>Ways into the hangar beyond the catalogue: see aircraft to scale, test your eye, walk the records and the family trees, and watch what's flying right now.</p>" }),
    nb("html", { html: DISCOVER }),
  ], { in_menu: true, seo_description: "Size comparisons, an aircraft quiz, records, family trees and live air traffic from Open Hangar." });
  await page("size", "Size to scale", [
    nb("text", { heading: "Size to scale", body: "<p>Lay up to four aircraft over each other, or line them up side by side, all to one scale, with a person, a school bus, a tennis court or a football pitch for reference. Every type with a sourced length and wingspan is here. The address updates, so you can share a comparison.</p>" }),
    nb("html", { html: '<div class="oh-size"><p>The size comparison needs JavaScript. Every type page lists its length and wingspan.</p></div>' }),
  ], { seo_description: "Compare aircraft sizes to scale: top-view outlines of up to four aircraft, with a person, a bus and a football pitch for reference." });
  await page("quiz", "Guess the aircraft", [
    nb("text", { heading: "Guess the aircraft", body: "<p>Ten photographs from the hangar, four names for each. Easy sticks to the famous ones; Expert can show anything from a 1910 biplane to a test drone. Every photo is credited, and every answer links to its spec sheet.</p>" }),
    nb("html", { html: '<div class="oh-quiz"><p>The quiz needs JavaScript.</p></div>' }),
  ], { seo_description: "How well do you know your aircraft? A ten-question photo quiz from Open Hangar, with three levels." });
  await page("records", "Records", [
    nb("text", { heading: "The records wall", body: "<p>The top ten in the hangar for speed, altitude, range, size, capacity and production, straight from the sourced spec sheets.</p>" }),
    nb("html", { html: records }),
  ], { seo_description: "Aircraft records from Open Hangar's sourced spec sheets: fastest, highest, longest range, widest wingspan and most built." });
  await page("families", "Family trees", [
    nb("text", { heading: "Aircraft family trees", body: "<p>How types grow into families: variants, derivatives and successors, as Wikidata records them (subclass of, based on, follows and followed by). Types with a spec sheet in the hangar are in bold; the others open in the <a href=\"world-aircraft.html\">World Aircraft Catalogue</a>.</p>" }),
    nb("html", { html: '<div class="oh-families"><p>The family trees need JavaScript.</p></div>' }),
  ], { seo_description: "Aircraft family trees: variants, derivatives and successors of hundreds of aircraft types, from Wikidata." });
  await page("flying-now", "Flying right now", [
    nb("text", { heading: "What's flying right now", body: "<p>A live count of the aircraft in the air over twenty of the world's busiest skies, from New York to Sydney, grouped by type. Tap a type for its spec sheet, or follow one on the live map.</p><p><small>From the same open ADS-B networks as the <a href=\"air-traffic.html\">live map</a>. Each sky is a circle about 460 km across around a major airport, so this is a sample, not a world total; aircraft without ADS-B, or hidden at their operator's request, aren't counted.</small></p>" }),
    nb("html", { html: '<div class="oh-flying"><p>The live count needs JavaScript. The <a href="air-traffic.html">live map</a> shows the same aircraft.</p></div>' }),
  ], { seo_description: "Which aircraft types are flying right now? A live count over twenty of the world's busiest skies, from open ADS-B data." });
  await page("spotter", "Spotter mode", [
    nb("text", { heading: "Spotter mode", body: "<p>What's flying over you right now: share your location, or pick any airport, and see every aircraft broadcasting within 75 km, nearest first, with its type, callsign and altitude. It refreshes every 20 seconds while the page is open.</p><p><small>Your location stays in your browser except for the point sent to our flight service to ask about that patch of sky, just as the <a href=\"air-traffic.html\">live map</a> does. Never for navigation.</small></p>" }),
    nb("html", { html: '<div class="oh-spotter"><p>Spotter mode needs JavaScript.</p></div>' }),
  ], { seo_description: "Spotter mode: the aircraft overhead where you are, or at any airport, nearest first, live." });
  await page("request", "Request an aircraft", [
    nb("text", { heading: "Which aircraft should the hangar add?", body: "<p>Open Hangar has full spec sheets for its aircraft types and short records for many more in the <a href=\"world-aircraft.html\">World Aircraft Catalogue</a>. Tell us which type deserves a full page next, and why. We read every request, and the types asked for most get their pages first.</p>" }),
    nb("contact_form", { preset: "custom", heading: "Your request", success_message: "Thank you. Your request is in.", consent: false,
      fields: [{ label: "Aircraft type", type: "text", required: true }, { label: "Category", type: "select", options: "Airliner, Business or utility, General aviation, Military jet, Military transport or support, Helicopter, Historic or warbird, Experimental or unmanned, Glider, Airship or balloon, Spaceplane or carrier aircraft, Other" },
               { label: "Why this one? (optional)", type: "textarea" }, { label: "Your email, if you'd like a reply (private)", type: "email" }] }),
  ], { seo_description: "Request an aircraft type for Open Hangar." });

  // menu: Discover after World aircraft (or Aircraft types)
  if (created.indexOf(discoverId) >= 0) {
    const ids = Object.values(pages);
    const order = ids.filter((x) => x !== discoverId);
    let at = order.indexOf(pages["world-aircraft"]); if (at < 0) at = order.indexOf(pages["aircraft"]);
    order.splice(at >= 0 ? at + 1 : order.length, 0, discoverId);
    await api("POST", "/api/sites/" + sid + "/pages/order", { ids: order }).catch((e) => say("order: " + e.message));
  }

  // homepage: aircraft of the day, once, after the hero gallery
  if (pages.index) {
    const b = JSON.parse((await doc("/sites/" + sid + "/builder/" + pages.index)).querySelector("#builder-data").textContent);
    const blocks = ((b.page || {}).blocks || b.blocks || []).slice();
    if (!blocks.some((x) => x.type === "html" && /oh-daily/.test((x.data || {}).html || ""))) {
      let at = blocks.findIndex((x) => x.type === "gallery");
      if (at < 0) at = blocks.findIndex((x) => x.type === "hero");
      blocks.splice(at + 1, 0, nb("html", { html: '<div class="oh-daily"></div><p class="oh-day-more"><a href="discover.html">More ways to explore: size to scale, the quiz, records, family trees and live traffic</a></p>' }));
      await api("PATCH", "/api/pages/" + pages.index, { blocks });
      say("homepage: aircraft of the day added");
    } else say("homepage: aircraft of the day already there");
  }

  // 4. footer
  const ch = await api("GET", "/api/sites/" + sid + "/chrome");
  const col = ((ch.footer || {}).columns || []).find((c) => /explore/i.test(c.heading || ""));
  if (col && !col.links.some((l) => l.link === "discover")) {
    const i = col.links.findIndex((l) => l.link === "world-aircraft");
    col.links.splice(i >= 0 ? i + 1 : col.links.length, 0, { label: "Discover", link: "discover" });
    col.links = col.links.slice(0, 10);
    await api("PUT", "/api/sites/" + sid + "/chrome", ch); say("footer link");
  }
  if (O.deploy) { const d = await api("POST", "/api/sites/" + sid + "/deploy", { note: "Discovery: aircraft of the day, size to scale, quiz, records, families, flying now, spotter mode" }); say("deployed: " + (d.build && d.build.status)); }
  window.OHF_DONE = true;
})().catch((e) => { (window.OHF_LOG = window.OHF_LOG || []).push("STOPPED: " + e.message); window.OHF_DONE = true; });
