/* Open Hangar: publish a styles-only change (cms/hangar.css) to the CMS template, nothing else.
   Run in a tab signed in to the CMS:
     window.OFS = { raw: "https://raw.githubusercontent.com/jcali0351/open-hangar/<new commit>/", oldRaw: "https://raw.githubusercontent.com/jcali0351/open-hangar/<live commit>/", deploy: true };
     eval(await (await fetch(OFS.raw + "tools/cms_style.js")).text())
   Safety: style.css on the template is replaced only if it is exactly Atlas + hangar.css at oldRaw (what is live now), so an edit
   made in the CMS since then is never overwritten; otherwise it stops and says so. Progress: window.OFS_LOG, window.OFS_DONE. */
(async () => {
  const O = Object.assign({ siteId: 60, template: "open-hangar", deploy: true }, window.OFS || {});
  const LOG = (window.OFS_LOG = []); window.OFS_DONE = false;
  const say = (m) => { LOG.push(m); console.log("[Open Hangar style]", m); };
  if (!O.raw || !O.oldRaw) throw new Error("set OFS.raw and OFS.oldRaw");
  const H = { "X-Tenshi": "1", "Content-Type": "application/json" };
  const get = async (u) => { const r = await fetch(u, { cache: "no-store" }); if (!r.ok) throw new Error(u + " " + r.status); return r.text(); };
  const atlas = await get("/t/atlas/style.css");
  const live = await get("/t/" + O.template + "/style.css");
  const was = atlas + "\n" + await get(O.oldRaw + "cms/hangar.css");
  const want = atlas + "\n" + await get(O.raw + "cms/hangar.css");
  if (live === want) say("already live");
  else if (live !== was) throw new Error("the live style.css is not Atlas + hangar.css at oldRaw (edited in the CMS, or a different oldRaw): nothing changed");
  else {
    const r = await fetch("/api/templates/" + O.template + "/file", { method: "PUT", headers: H, body: JSON.stringify({ path: "style.css", text: want }) });
    if (!r.ok) throw new Error("style.css " + r.status + " " + (await r.text()).slice(0, 200));
    say("style.css updated");
  }
  if (O.deploy) {
    const d = await fetch("/api/sites/" + O.siteId + "/deploy", { method: "POST", headers: H, body: JSON.stringify({ note: O.note || "Open Hangar: style update" }) });
    say("deploy " + d.status + " " + (await d.text()).slice(0, 120));
  }
  window.OFS_DONE = true;
})().catch((e) => { (window.OFS_LOG = window.OFS_LOG || []).push("STOPPED: " + e.message); window.OFS_DONE = true; });
