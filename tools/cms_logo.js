/* Open Hangar: set the gray logo and favicon in the Tenshi CMS.
   Run in a browser tab signed in to https://cms.tenshisystems.com

   Staging only (writes the CMS, does not publish):
     window.OHL = { raw: "https://raw.githubusercontent.com/jcali0351/open-hangar/<commit>/" };
     eval(await (await fetch(OHL.raw + "tools/cms_logo.js")).text());

   Publish (makes openhangar.tenshisystems.com live):
     window.OHL = { raw: "https://raw.githubusercontent.com/jcali0351/open-hangar/<commit>/", deploy: true };
     eval(await (await fetch(OHL.raw + "tools/cms_logo.js")).text());

   Progress is in window.OHL_LOG; window.OHL_DONE turns true at the end.
   It never creates a site. Pass OHL.siteId if the subdomain lookup fails.
   Safe to run twice: an already-uploaded "open-hangar-logo-gray" is reused. */
(async () => {
  const O = Object.assign({ deploy: false, raw: "https://raw.githubusercontent.com/jcali0351/open-hangar/open-hangar-logo/" }, window.OHL || {});
  const LOG = (window.OHL_LOG = []); window.OHL_DONE = false;
  const say = (m) => { LOG.push(m); console.log("[Open Hangar logo]", m); };
  async function api(method, url, body, form) {
    for (let i = 0; i < 5; i++) {
      const r = await fetch(url, { method, headers: form ? { "X-Tenshi": "1" } : { "X-Tenshi": "1", "Content-Type": "application/json" }, body: form || (body ? JSON.stringify(body) : undefined), credentials: "same-origin" });
      const t = await r.text();
      if (r.ok) { try { return t ? JSON.parse(t) : {}; } catch (e) { return t; } }
      if (r.status === 429 || r.status >= 500) { await new Promise((res) => setTimeout(res, 2000 * (i + 1))); continue; }
      throw new Error(method + " " + url + " → " + r.status + " " + t.slice(0, 400));
    }
    throw new Error(method + " " + url + " failed after retries");
  }
  const raw = (p) => fetch(O.raw + p).then((r) => { if (!r.ok) throw new Error(p + " " + r.status); return r; });

  const TPL = "open-hangar";

  // 1. find the existing Open Hangar site (never create one)
  let sid = O.siteId;
  if (!sid) {
    const html = await (await fetch("/sites")).text();
    const re = /href="\/sites\/(\d+)"[\s\S]{0,500}?>([a-z0-9-]+)\./gi;
    let m;
    while ((m = re.exec(html))) {
      if (m[2] === "openhangar") { sid = +m[1]; break; }
    }
  }
  if (!sid) throw new Error("Could not find the Open Hangar site (subdomain openhangar). Pass OHL.siteId.");
  window.OHL_SITE = sid;
  say("site " + sid);

  // 2. upload the gray logo if it isn't already in the library
  const media = {};
  for (const item of ((await api("GET", "/api/sites/" + sid + "/media")).items || [])) if (item.title) media[item.title] = item.id;
  async function upload(title, path, alt, caption) {
    if (media[title]) { say("already in library: " + title + " (" + media[title] + ")"); return media[title]; }
    const blob = await (await raw(path)).blob();
    const name = path.split("/").pop();
    const fd = new FormData();
    fd.append("files", new File([blob], name, { type: name.endsWith(".svg") ? "image/svg+xml" : "image/png" }));
    const res = await api("POST", "/api/sites/" + sid + "/media", null, fd);
    if (!res.items || !res.items[0]) throw new Error("upload refused " + title + ": " + (res.errors || []).join("; "));
    media[title] = res.items[0].id;
    await api("PATCH", "/api/media/" + media[title], { title, alt: alt.slice(0, 480), caption: caption.slice(0, 480), category: "Brand", tags: "logo" });
    say("uploaded " + title + " (" + media[title] + ")");
    return media[title];
  }
  const logoId = await upload("open-hangar-logo-gray", "img/brand/open-hangar-logo.png", "Open Hangar", "Open Hangar logo (gray, for the dark header)");
  await upload("open-hangar-logo-gray-400", "img/brand/open-hangar-logo-400.png", "Open Hangar", "Open Hangar logo, 400 px web size");
  await upload("open-hangar-icon-512", "img/brand/icon-512.png", "Open Hangar", "Open Hangar tab icon: arch and paper plane");

  // 3. point the header and the business profile at the new logo (profile POST replaces the document, so read first)
  const bizPage = await (await fetch("/sites/" + sid + "/business")).text();
  const biz = bizPage.match(/<script id="biz-data" type="application\/json">([\s\S]*?)<\/script>/);
  if (!biz) throw new Error("Could not read the business profile from /sites/" + sid + "/business");
  const profile = JSON.parse(biz[1]).profile || {};
  profile.company = Object.assign({}, profile.company || {}, { logo_media: logoId });
  await api("POST", "/api/sites/" + sid + "/profile", profile);
  say("profile logo_media = " + logoId);

  const ch = await api("GET", "/api/sites/" + sid + "/chrome");
  ch.header = Object.assign(ch.header || {}, { logo_media: logoId, show_name: false, enabled: true });
  await api("PUT", "/api/sites/" + sid + "/chrome", ch);
  say("header logo_media = " + logoId);

  // 4. template: hangar.css (header #1E2430), hangar.js (logo srcset → 1600), favicon.svg
  const atlasCss = await (await fetch("/t/atlas/style.css")).text();
  const atlasJs = await (await fetch("/t/atlas/site.js")).text();
  await api("PUT", "/api/templates/" + TPL + "/file", { path: "style.css", text: atlasCss + "\n" + await (await raw("cms/hangar.css")).text() });
  await api("PUT", "/api/templates/" + TPL + "/file", { path: "site.js", text: atlasJs + "\n" + await (await raw("cms/hangar.js")).text() });
  await api("PUT", "/api/templates/" + TPL + "/file", { path: "favicon.svg", text: await (await raw("img/brand/favicon.svg")).text() });
  const lh = new DOMParser().parseFromString(await (await fetch("/templates/" + TPL + "?file=layout.html.j2")).text(), "text/html").querySelector("textarea");
  if (lh && lh.value) {
    const ICON = '  <link rel="icon" href="{{ asset(' + "'favicon.svg'" + ') }}" type="image/svg+xml">';
    const lay = lh.value.split(String.fromCharCode(10)).map((l) => l.includes('rel="icon"') ? ICON : l).join(String.fromCharCode(10));
    if (lay !== lh.value) await api("PUT", "/api/templates/" + TPL + "/file", { path: "layout.html.j2", text: lay });
  }
  say("template style, script and favicon updated");

  // 5. publish only when OHL.deploy is true
  if (O.deploy) {
    const d = await api("POST", "/api/sites/" + sid + "/deploy", { note: "Open Hangar: gray logo and favicon, dark header #1E2430" });
    say("deployed: " + JSON.stringify(d.build && d.build.status) + " " + (d.url || ""));
  } else {
    say("not published (OHL.deploy is not true). Re-run with deploy: true to make it live.");
  }
  window.OHL_DONE = true;
  return { site: sid, logo: logoId, deployed: !!O.deploy };
})().catch((e) => { (window.OHL_LOG = window.OHL_LOG || []).push("STOPPED: " + e.message); window.OHL_DONE = true; console.error(e); });
