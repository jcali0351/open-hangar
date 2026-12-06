/* Open Hangar: the aircraft shop → the live CMS site (site 60), added without touching anything else.
   Run in a browser tab signed in to cms.tenshisystems.com:
     window.OHSHOP = { raw: "https://raw.githubusercontent.com/jcali0351/open-hangar/<commit>/", deploy: true };
     eval(await (await fetch(OHSHOP.raw + "tools/cms_shop.js")).text())
   What it does (safe to run again, everything is matched by name):
   1. site.js and style.css: cms/shop.js and cms/shop.css between OH-SHOP markers at the end (the other installers only
      replace their own blocks, so this one stays). The Flight Deck menu folds into its Menu button below 1500px instead
      of 1400px, so ten links still fit on one line.
   2. template files shop/art.js (cms/shop-art.js), shop/catalog.json and shop/products.json (data/site/store/, from
      tools/build_store.py)
   3. pages shop, product, cart, order, shop-admin (out of the page menu); "Shop" joins the header's own links after
      the last one, before the Live button
   4. the security policy lets the pages call the shop's Worker
   Progress: window.OHSHOP_LOG; window.OHSHOP_DONE turns true at the end. */
(async () => {
  const O = Object.assign({ site: 60, tpl: "open-hangar", deploy: false, worker: "openhangar-shop.jcali0351.workers.dev" }, window.OHSHOP || {});
  const LOG = (window.OHSHOP_LOG = []); window.OHSHOP_DONE = false;
  const say = (m) => { LOG.push(m); console.log("[Open Hangar shop]", m); };
  if (!O.raw) throw new Error("set OHSHOP.raw");
  const H = { "X-Tenshi": "1", "Content-Type": "application/json" };
  async function api(method, url, body) {
    for (let i = 0; i < 5; i++) {
      const r = await fetch(url, { method, headers: H, body: body ? JSON.stringify(body) : undefined, credentials: "same-origin" });
      const t = await r.text();
      if (r.ok) { try { return t ? JSON.parse(t) : {}; } catch (e) { return t; } }
      if (r.status === 429 || r.status >= 500) { await new Promise((res) => setTimeout(res, 2000 * (i + 1))); continue; }
      throw new Error(method + " " + url + " → " + r.status + " " + t.slice(0, 300));
    }
    throw new Error(method + " " + url + " failed after retries");
  }
  const raw = async (p) => { const r = await fetch(O.raw + p, { cache: "no-store" }); if (!r.ok) throw new Error(p + " " + r.status); return r.text(); };
  const doc = async (u) => new DOMParser().parseFromString(await (await fetch(u, { cache: "no-store" })).text(), "text/html");
  const tplFile = async (f) => { const ta = (await doc("/templates/" + O.tpl + "?file=" + f)).querySelector("textarea"); if (!ta) throw new Error("couldn't read " + f); return ta.value; };
  const put = (path, text) => api("PUT", "/api/templates/" + O.tpl + "/file", { path, text });
  const nb = (type, data) => ({ id: Math.random().toString(16).slice(2, 10), type, data });
  const sid = O.site;

  // 1. the shop's code in its own block at the end of site.js and style.css
  const open = "/* OH-SHOP START */", close = "/* OH-SHOP END */";
  for (const [file, src] of [["site.js", "cms/shop.js"], ["style.css", "cms/shop.css"]]) {
    let text = await tplFile(file); const a = text.indexOf(open), b = text.indexOf(close);
    if (a >= 0 && b > a) text = text.slice(0, a) + text.slice(b + close.length);
    if (file === "style.css") text = text.split("max-width: 1400px").join("max-width: 1500px").split("min-width: 1401px").join("min-width: 1501px");
    await put(file, text.replace(/\s+$/, "") + "\n" + open + "\n" + (await raw(src)).trim() + "\n" + close + "\n");
  }
  say("template: shop block (menu breakpoint 1500px)");

  // 2. the artwork module and the catalogue
  await put("shop/art.js", await raw("cms/shop-art.js"));
  for (const f of ["catalog", "products"]) await put("shop/" + f + ".json", await raw("data/site/store/" + f + ".json"));
  say("template files: shop/art.js, shop/catalog.json, shop/products.json");

  // 3. the pages
  const list = await (await fetch("/sites/" + sid + "/pages", { cache: "no-store" })).text();
  const pages = {}; list.replace(/data-id="(\d+)"[\s\S]*?<small>\/([a-z0-9-]*?)(?:\.html)? ·/g, (_, id, s) => { pages[s || "index"] = +id; return ""; });
  async function page(slug, title, html, seoTitle, seoDesc) {
    let id = pages[slug];
    if (!id) { id = (await api("POST", "/api/sites/" + sid + "/pages", { title, slug })).id; pages[slug] = id; }
    await api("PATCH", "/api/pages/" + id, { title, blocks: [nb("html", { html })], in_menu: false, seo_title: seoTitle, seo_description: seoDesc });
    say(slug + ".html: " + id);
  }
  await page("shop", "Shop", '<h1>The hangar shop</h1><div class="ohs-shop"></div>',
    "The Hangar Shop: Aircraft T-shirts, Hoodies, Mugs and Posters Traced from Real Photos | Open Hangar",
    "Aircraft T-shirts, hoodies, mugs, magnets, stickers, ornaments, posters, canvas prints, jigsaw puzzles and a 2027 calendar, each traced from a real photograph of that aircraft and checked by hand, printed to order and shipped worldwide.");
  await page("product", "Aircraft gifts", '<h1>Aircraft gifts</h1><div class="ohs-product"></div>',
    "Aircraft T-shirts, Mugs, Posters and More | Open Hangar", "Aircraft traced from real photographs on a T-shirt, hoodie, mug, magnet, sticker, poster or puzzle, as a blueprint, a line drawing or a badge. Printed to order and shipped worldwide.");
  await page("cart", "Your cart", '<h1>Your cart</h1><div class="ohs-cart"></div>', "Your Cart | Open Hangar", "Your hangar shop cart.");
  await page("order", "Your order", '<h1>Your order</h1><div class="ohs-order"></div>', "Your Order | Open Hangar", "Your Open Hangar order.");
  await page("shop-admin", "Shop orders", "<h1>Shop orders</h1><p>For the shop's moderators: every order, its payment and its progress at Printful. The moderator key stays in this browser tab.</p><div class=\"ohs-shop-admin\"></div>",
    "Shop Orders | Open Hangar", "Shop orders for moderators.");

  // the header menu is "Only the links below": add Shop at the end of the links
  { const ch = await api("GET", "/api/sites/" + sid + "/chrome"), links = (ch.header && ch.header.links) || [];
    if (!links.some((l) => /^shop(\.html)?$/.test(String(l.link || "").replace(/^\//, "")))) {
      const sample = String((links[0] || {}).link || "");
      links.push({ label: "Shop", link: /\.html$/.test(sample) ? "shop.html" : "shop" });
      ch.header.links = links; await api("PUT", "/api/sites/" + sid + "/chrome", ch); say("header menu: Shop added (" + links.length + " links)");
    } else say("header menu: Shop already there"); }

  // 4. the pages may call the shop's Worker
  { const sec = await api("GET", "/api/sites/" + sid + "/security"); const st = sec.settings || sec;
    const hosts = [...new Set((st.extra_hosts || []).concat([O.worker]))];
    await api("PUT", "/api/sites/" + sid + "/security", { extra_hosts: hosts, report_only: !!st.report_only }); say("security: " + O.worker); }

  if (O.deploy) { const d = await api("POST", "/api/sites/" + sid + "/deploy", { note: "Open Hangar: the aircraft shop" }); say("deployed: " + ((d.build && d.build.status) || "") + " " + (d.url || "")); }
  window.OHSHOP_DONE = true;
})().catch((e) => { (window.OHSHOP_LOG = window.OHSHOP_LOG || []).push("STOPPED: " + e.message); window.OHSHOP_DONE = true; });
