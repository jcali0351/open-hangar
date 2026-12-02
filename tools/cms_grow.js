/* Adds the new aircraft types to Open Hangar without rebuilding anything (data/cms_grow.json, from tools/cms_grow.py):
   1. uploads the photographs not yet in the Media Center, credited as the builder does;
   2. creates the aircraft types and manufacturers that aren't there yet (existing entries are left exactly as they are),
      and photograph entries while the Photographs collection stays under the CMS's 2,000-entry limit (every type page
      still shows and credits its own photos);
   3. on the existing pages, refreshes only the compare list, the timeline, the air traffic maps' type links and the counts
      in the page texts; menu, footer and every other block stay as they are; then publishes if deploy is set.
   Run in a signed-in CMS tab:
     window.OHG = { site: 60, raw: "https://raw.githubusercontent.com/jcali0351/open-hangar/<commit>/", deploy: true };
     eval(await (await fetch(OHG.raw + "tools/cms_grow.js")).text())
   Progress: window.OHG_LOG, window.OHG_N, window.OHG_DONE. Safe to run again. */
(async () => {
  const O = Object.assign({ site: 60, deploy: false, cap: 1995 }, window.OHG || {});
  const LOG = (window.OHG_LOG = []); window.OHG_DONE = false; window.OHG_N = 0;
  const say = (m) => { LOG.push(m); console.log("[grow]", m); };
  const sid = O.site, sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  async function api(method, url, body, form) {
    for (let i = 0; i < 5; i++) {
      const r = await fetch(url, { method, headers: form ? { "X-Tenshi": "1" } : { "X-Tenshi": "1", "Content-Type": "application/json" }, body: form || (body ? JSON.stringify(body) : undefined) });
      const t = await r.text();
      if (r.ok) { try { return t ? JSON.parse(t) : {}; } catch (e) { return t; } }
      if (r.status === 429 || r.status >= 500) { await sleep(3000 * (i + 1)); continue; }
      throw new Error(method + " " + url + " " + r.status + " " + t.slice(0, 160));
    }
    throw new Error(method + " " + url + " failed");
  }
  const doc = async (u) => new DOMParser().parseFromString(await (await fetch(u, { cache: "no-store" })).text(), "text/html");
  const pool = async (items, n, fn) => { let i = 0; await Promise.all(Array.from({ length: n }, async () => { while (i < items.length) { const k = i++; try { await fn(items[k]); } catch (e) { say("error: " + e.message); } window.OHG_N++; } })); };
  const D = JSON.parse(await (await fetch(O.raw + "data/cms_grow.json", { cache: "no-store" })).text());

  // content type ids by name
  const ctHtml = await (await fetch("/sites/" + sid + "/content")).text();
  const tid = (name) => +(ctHtml.match(new RegExp("/sites/" + sid + "/content/(\\d+)\"><b>" + name + "</b>")) || [])[1];
  const T = { types: tid("Aircraft types"), photos: tid("Photographs"), makers: tid("Manufacturers") };
  const have = {};
  for (const [k, id] of Object.entries(T)) {
    const E = JSON.parse((await doc("/sites/" + sid + "/content/" + id)).querySelector("#en-data").textContent).entries || [];
    have[k] = new Set(E.map((e) => e.slug));
  }
  say("types " + have.types.size + ", photos " + have.photos.size + ", makers " + have.makers.size);

  // 1. pictures needed by the new entries
  const media = {};
  for (const m of ((await api("GET", "/api/sites/" + sid + "/media")).items || [])) if (m.title) media[m.title] = m.id;
  const need = new Set();
  for (const e of D.types) if (!have.types.has(e.slug)) for (const v of Object.values(e.data)) if (v && v.photo) need.add(v.photo);
  for (const e of D.makers) if (!have.makers.has(e.slug) && e.data.picture && e.data.picture.photo) need.add(e.data.picture.photo);
  const up = D.upload.filter((u) => need.has(u.title) && !media[u.title]);
  say("pictures to upload: " + up.length);
  await pool(up, 3, async (p) => {
    const blob = await (await fetch(O.raw + p.path)).blob(); const name = p.path.split("/").pop();
    const fd = new FormData(); fd.append("files", new File([blob], name, { type: "image/webp" }));
    const res = await api("POST", "/api/sites/" + sid + "/media", null, fd);
    if (!res.items || !res.items[0]) { say("photo refused " + p.title); return; }
    media[p.title] = res.items[0].id;
    await api("PATCH", "/api/media/" + media[p.title], { title: p.title, alt: p.alt.slice(0, 480), caption: p.caption.slice(0, 480), category: p.category, tags: p.tags });
  });
  say("pictures uploaded");

  // 2. new entries only
  const pic = (v) => (v && v.photo ? String(media[v.photo] || "") : "");
  const add = async (k, e) => {
    const data = Object.assign({}, e.data);
    for (const f of Object.keys(data)) if (data[f] && typeof data[f] === "object") data[f] = pic(data[f]);
    await api("POST", "/api/content-types/" + T[k] + "/entries", { title: e.title, slug: e.slug, data, status: "published" });
    have[k].add(e.slug);
  };
  let nt = 0, nm = 0, np = 0;
  await pool(D.types.filter((e) => !have.types.has(e.slug)), 3, async (e) => { await add("types", e); nt++; });
  say("aircraft types added: " + nt);
  await pool(D.makers.filter((e) => !have.makers.has(e.slug)), 3, async (e) => { await add("makers", e); nm++; });
  say("manufacturers added: " + nm);
  const room = Math.max(0, O.cap - have.photos.size);
  const newPhotos = D.photos.filter((e) => !have.photos.has(e.slug) && media[e.data.picture.photo]).slice(0, room);
  await pool(newPhotos, 3, async (e) => { await add("photos", e); np++; });
  say("photograph entries added: " + np + " (room for " + room + ")");

  // 3. the pages: only the blocks that list types or count them
  const P = {};
  (await (await fetch("/sites/" + sid + "/pages")).text()).replace(/data-id="(\d+)"[\s\S]*?<small>\/([a-z0-9-]*?)(?:\.html)? ·/g, (_, id, slug) => { P[slug || "index"] = +id; return ""; });
  const photosNow = have.photos.size;
  const swap = (s) => s.replace(new RegExp("\\b" + D.old.types + "\\b", "g"), String(have.types.size))
                       .replace(new RegExp("\\b" + D.old.photos + "\\b", "g"), String(photosNow))
                       .replace(new RegExp("\\b" + D.old.pic_types + "\\b", "g"), String(D.new.pic_types));
  for (const slug of ["index", "gallery", "aircraft", "compare", "timeline", "air-traffic", "data"]) {
    if (!P[slug]) continue;
    const b = JSON.parse((await doc("/sites/" + sid + "/builder/" + P[slug])).querySelector("#builder-data").textContent);
    const pg = b.page || {}; const blocks = (pg.blocks || b.blocks || []).map((x) => {
      const d = Object.assign({}, x.data);
      if (x.type === "html" && /oh-compare/.test(d.html || "")) d.html = D.compare;
      else if (x.type === "html" && /oh-timeline/.test(d.html || "")) d.html = D.timeline;
      else if (x.type === "flight_map") d.type_pages = D.icao;
      else for (const f of Object.keys(d)) if (typeof d[f] === "string") d[f] = swap(d[f]);
      return Object.assign({}, x, { data: d });
    });
    const patch = { blocks };
    if (pg.seo_description) patch.seo_description = swap(pg.seo_description);
    await api("PATCH", "/api/pages/" + P[slug], patch);
  }
  say("pages refreshed: " + have.types.size + " types, " + photosNow + " photographs");
  if (O.deploy) { const d = await api("POST", "/api/sites/" + sid + "/deploy", { note: "Open Hangar: " + nt + " more aircraft types" }); say("deployed: " + (d.build && d.build.status)); }
  window.OHG_DONE = true;
})().catch((e) => { (window.OHG_LOG = window.OHG_LOG || []).push("STOPPED: " + e.message); window.OHG_DONE = true; });
