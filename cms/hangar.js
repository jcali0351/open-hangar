
/* ===================== OPEN HANGAR (styles: the OPEN HANGAR block at the end of style.css) =====================
   1. The homepage hero becomes a slideshow of the gallery block right after it (pictures tagged "hero-slide").
   2. Aircraft type pages: the photos become a carousel (arrows, thumbnails, keyboard, swipe) with each photo's credit,
      read from the "Photographs" list on the page; the spec sheet gets a Compare button.
   3. The Compare page (.oh-compare): pick two types; their spec sheets are read from their own pages and set side by side.
   4. The Timeline page (.oh-timeline): each first flight gets the type's photo, read from the Aircraft types page.
   Everything works without JavaScript too: the gallery, plain photos, link lists. Reduced motion: no slideshow motion. */
(function () {
  "use strict";
  var still = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  function $$(s, el) { return Array.prototype.slice.call((el || document).querySelectorAll(s)); }
  function esc(s) { return String(s == null ? "" : s).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); }
  function base() { return location.pathname.replace(/[^/]*$/, ""); }
  function link(slug) {   // the CMS preview addresses pages without .html; the live site uses <page>.html
    if (/\/preview\//.test(location.pathname)) return base() + slug;
    var a = document.querySelector('a[href$="' + slug + '.html"]');
    return a ? a.getAttribute("href") : slug + ".html";
  }

  // ---------------------------------------------------------------- 1. hero slideshow
  (function () {
    var hero = document.querySelector(".hero");
    if (!hero) return;
    var gal = null, el = hero.nextElementSibling;
    for (var n = 0; el && n < 3; n++, el = el.nextElementSibling) { if (el.classList && el.classList.contains("tw-gal")) { gal = el; break; } }
    if (!gal) return;
    var slides = $$(".tw-gal-item", gal).map(function (it) {
      var a = it.querySelector("a.tw-gal-link"), img = it.querySelector("img");
      return { src: (a && a.getAttribute("href")) || (img && img.getAttribute("src")), cap: (a && a.getAttribute("data-caption")) || "" };
    }).filter(function (s) { return s.src; });
    if (slides.length < 2) return;
    var DELAY = 7000;
    gal.hidden = true;
    hero.classList.add("oh-slideshow");
    var layer = document.createElement("div"); layer.className = "oh-slides"; layer.setAttribute("aria-hidden", "true");
    slides.forEach(function (s, i) { var d = document.createElement("div"); d.className = "oh-slide" + (i % 2 ? " oh-alt" : ""); layer.appendChild(d); s.el = d; });
    hero.insertBefore(layer, hero.firstChild);
    var ui = document.createElement("div"); ui.className = "oh-sui";
    ui.innerHTML = '<div class="oh-bars">' + slides.map(function (s, i) { return '<button type="button" class="oh-bar" aria-label="Show photo ' + (i + 1) + " of " + slides.length + '"><i></i></button>'; }).join("") + "</div>" +
      '<p class="oh-cap"></p><div class="oh-ctrls"><button type="button" class="oh-prev" aria-label="Previous photo">&#8249;</button>' +
      '<button type="button" class="oh-pause" aria-label="Pause the slideshow" aria-pressed="false"><span></span></button>' +
      '<button type="button" class="oh-next" aria-label="Next photo">&#8250;</button></div>';
    hero.appendChild(ui);
    var bars = $$(".oh-bar", ui), cap = ui.querySelector(".oh-cap"), pauseBtn = ui.querySelector(".oh-pause");
    var cur = -1, timer = null, paused = still, hidden = false, started = 0, left = DELAY;
    function load(s, cb) {
      if (s.ready) return cb();
      var im = new Image();
      im.onload = im.onerror = function () { s.ready = true; s.el.style.backgroundImage = "url('" + s.src.replace(/'/g, "%27") + "')"; cb(); };
      im.src = s.src;
    }
    function show(i) {
      i = (i + slides.length) % slides.length;
      var s = slides[i];
      load(s, function () {
        slides.forEach(function (x, k) { x.el.classList.toggle("on", k === i); x.el.classList.toggle("was", k === cur && k !== i); });
        bars.forEach(function (b, k) { b.classList.toggle("done", k < i); b.classList.toggle("now", k === i); b.setAttribute("aria-current", k === i ? "true" : "false"); });
        cap.textContent = s.cap ? "Photo: " + s.cap.replace(/\s+—\s+https?:\/\/\S+$/, "") : "";
        cur = i;
        load(slides[(i + 1) % slides.length], function () {});
        schedule(DELAY, true);
      });
    }
    function schedule(ms, restart) {
      clearTimeout(timer);
      if (restart) { ui.style.setProperty("--oh-d", DELAY + "ms"); ui.classList.remove("run"); void ui.offsetWidth; }
      if (paused || hidden) { ui.classList.add("held"); return; }
      ui.classList.remove("held"); ui.classList.add("run");
      started = Date.now(); left = ms;
      timer = setTimeout(function () { show(cur + 1); }, ms);
    }
    function setPaused(p) {
      paused = p; pauseBtn.setAttribute("aria-pressed", String(p));
      pauseBtn.setAttribute("aria-label", p ? "Play the slideshow" : "Pause the slideshow"); pauseBtn.classList.toggle("play", p);
      if (p) { clearTimeout(timer); left = Math.max(400, left - (Date.now() - started)); ui.classList.add("held"); } else schedule(left, false);
    }
    ui.querySelector(".oh-next").addEventListener("click", function () { show(cur + 1); });
    ui.querySelector(".oh-prev").addEventListener("click", function () { show(cur - 1); });
    pauseBtn.addEventListener("click", function () { setPaused(!paused); });
    bars.forEach(function (b, k) { b.addEventListener("click", function () { show(k); }); });
    document.addEventListener("visibilitychange", function () {
      hidden = document.hidden;
      if (hidden) { clearTimeout(timer); left = Math.max(400, left - (Date.now() - started)); ui.classList.add("held"); } else if (!paused) schedule(left, false);
    });
    var x0 = null;
    hero.addEventListener("touchstart", function (e) { x0 = e.touches[0].clientX; }, { passive: true });
    hero.addEventListener("touchend", function (e) { if (x0 === null) return; var dx = e.changedTouches[0].clientX - x0; if (Math.abs(dx) > 50) show(cur + (dx < 0 ? 1 : -1)); x0 = null; });
    if (still) setPaused(true);
    show(0);
  })();

  // ---------------------------------------------------------------- record pages: which kind of record this is
  (function () {
    var e = document.querySelector(".tw-entry"); if (!e) return;
    var m = location.pathname.match(/\/(photo|manufacturers|museums|aircraft)-[^/]*$/);
    if (m) e.classList.add("oh-rec-" + m[1]);
  })();

  // ---------------------------------------------------------------- 2. aircraft type pages: carousel + compare button
  (function () {
    var entry = document.querySelector(".tw-entry");
    var credits = entry && entry.querySelector("ul.oh-credits");
    if (!entry || !credits) return;
    entry.classList.add("oh-type");
    var main = entry.querySelector(".tw-entry-pic img");
    var more = $$(".tw-entry-more img", entry);
    var lis = $$("li", credits);
    var pics = (main ? [main] : []).concat(more).map(function (img, i) {
      return { src: img.getAttribute("src").replace(/-800\.webp$/, ".webp"), alt: img.getAttribute("alt") || "", credit: lis[i] ? lis[i].innerHTML : "" };
    });
    var facts = entry.querySelector(".tw-entry-facts");
    $$(".tw-entry-facts .tw-cl-f", entry).forEach(function (f) {
      var dt = f.querySelector("dt"), dd = f.querySelector("dd"); if (!dt || !dd) return;
      if (dd.textContent.trim() === "Not sourced") dd.innerHTML = '<span class="oh-ns">Not sourced</span>';
      if (/^Wikidata/.test(dt.textContent) && /^Q\d+$/.test(dd.textContent.trim())) { var q = dd.textContent.trim(); dd.innerHTML = '<a href="https://www.wikidata.org/wiki/' + q + '">' + q + "</a>"; }
    });
    var slug = (location.pathname.match(/aircraft-([a-z0-9-]+?)(\.html)?$/) || [])[1];
    if (facts && slug) {
      var side = document.createElement("div"); side.className = "oh-side";
      facts.parentNode.insertBefore(side, facts); side.appendChild(facts);
      var tools = document.createElement("p"); tools.className = "oh-typetools";
      tools.innerHTML = '<a class="btn" href="' + esc(link("compare")) + "?a=" + esc(slug) + '">Compare with another type</a>';
      side.appendChild(tools);
    }
    if (!pics.length) return;
    var fig = entry.querySelector(".tw-entry-pic");
    var car = document.createElement("div"); car.className = "oh-car"; car.setAttribute("role", "region"); car.setAttribute("aria-roledescription", "carousel");
    car.setAttribute("aria-label", "Photographs"); car.tabIndex = 0;
    car.innerHTML = '<div class="oh-car-stage"><img alt=""><button type="button" class="oh-car-prev" aria-label="Previous photo">&#8249;</button>' +
      '<button type="button" class="oh-car-next" aria-label="Next photo">&#8250;</button><span class="oh-car-count" aria-live="polite"></span></div>' +
      '<p class="oh-car-credit"></p>' + (pics.length > 1 ? '<div class="oh-car-thumbs">' + pics.map(function (p, i) {
        return '<button type="button" aria-label="Photo ' + (i + 1) + '"><img src="' + esc(p.src) + '" alt="" loading="lazy"></button>'; }).join("") + "</div>" : "");
    if (fig) fig.replaceWith(car); else entry.querySelector(".tw-entry-grid").prepend(car);
    var moreBox = entry.querySelector(".tw-entry-more"); if (moreBox) moreBox.hidden = true;
    var img = car.querySelector(".oh-car-stage img"), cred = car.querySelector(".oh-car-credit"), cnt = car.querySelector(".oh-car-count"), thumbs = $$(".oh-car-thumbs button", car), cur = 0;
    function go(i) {
      cur = (i + pics.length) % pics.length; var p = pics[cur];
      img.src = p.src; img.alt = p.alt; cred.innerHTML = p.credit; cnt.textContent = pics.length > 1 ? (cur + 1) + " / " + pics.length : "";
      thumbs.forEach(function (t, k) { t.setAttribute("aria-current", k === cur ? "true" : "false"); });
    }
    if (pics.length < 2) car.classList.add("oh-single");
    car.querySelector(".oh-car-prev").addEventListener("click", function () { go(cur - 1); });
    car.querySelector(".oh-car-next").addEventListener("click", function () { go(cur + 1); });
    thumbs.forEach(function (t, k) { t.addEventListener("click", function () { go(k); }); });
    car.addEventListener("keydown", function (e) { if (e.key === "ArrowLeft") { go(cur - 1); e.preventDefault(); } if (e.key === "ArrowRight") { go(cur + 1); e.preventDefault(); } });
    var x0 = null;
    car.addEventListener("touchstart", function (e) { x0 = e.touches[0].clientX; }, { passive: true });
    car.addEventListener("touchend", function (e) { if (x0 === null) return; var dx = e.changedTouches[0].clientX - x0; if (Math.abs(dx) > 40) go(cur + (dx < 0 ? 1 : -1)); x0 = null; });
    go(0);
  })();

  // ---------------------------------------------------------------- 3. compare two types
  function fetchType(slug) {
    return fetch(link("aircraft-" + slug)).then(function (r) { if (!r.ok) throw new Error(r.status); return r.text(); }).then(function (html) {
      var d = new DOMParser().parseFromString(html, "text/html"), e = d.querySelector(".tw-entry");
      if (!e) throw new Error("no record");
      var facts = {};
      $$(".tw-entry-facts .tw-cl-f", e).forEach(function (f) { var k = f.querySelector("dt"), v = f.querySelector("dd"); if (k && v) facts[k.textContent.trim()] = v.innerHTML.trim(); });
      var img = e.querySelector(".tw-entry-pic img"), cr = e.querySelector("ul.oh-credits li");
      return { slug: slug, title: (e.querySelector("h1") || {}).textContent || slug, facts: facts, img: img ? img.getAttribute("src") : "", credit: cr ? cr.innerHTML : "" };
    });
  }
  (function () {
    var box = document.querySelector(".oh-compare");
    if (!box) return;
    var opts = $$(".oh-compare-list a", box).map(function (a) { return { slug: (a.getAttribute("href").match(/aircraft-([a-z0-9-]+?)(\.html)?$/) || [])[1], title: a.textContent.trim(), group: (a.closest("ul") && a.closest("ul").getAttribute("title")) || "" }; }).filter(function (o) { return o.slug; });
    if (opts.length < 2) return;
    var ROWS = ["Category", "Role", "Manufacturer", "Country", "First flight", "Engines", "Number built", "Length", "Wingspan", "Height", "Maximum takeoff weight", "Speed", "Range", "Maximum operating altitude", "Maximum capacity (people)", "Civil or military"];
    var q = new URLSearchParams(location.search);
    var a = q.get("a") || "boeing-747", b = q.get("b") || (a === "airbus-a380" ? "boeing-747" : "airbus-a380");
    var groups = {};
    opts.forEach(function (o) { (groups[o.group] = groups[o.group] || []).push(o); });
    function select(id, val) {
      return '<select id="' + id + '">' + Object.keys(groups).map(function (g) {
        return (g ? '<optgroup label="' + esc(g) + '">' : "") + groups[g].map(function (o) { return '<option value="' + esc(o.slug) + '"' + (o.slug === val ? " selected" : "") + ">" + esc(o.title) + "</option>"; }).join("") + (g ? "</optgroup>" : "");
      }).join("") + "</select>";
    }
    var ui = document.createElement("div"); ui.className = "oh-cmp";
    ui.innerHTML = '<div class="oh-cmp-pick"><label for="oh-a">Type A</label>' + select("oh-a", a) + '<button type="button" class="oh-swap" aria-label="Swap the two types">&#8644;</button><label for="oh-b">Type B</label>' + select("oh-b", b) + "</div>" +
      '<div class="oh-cmp-grid" aria-live="polite"><p class="oh-cmp-wait">Loading the two spec sheets…</p></div><p class="oh-cmp-note">Every value comes from the type\'s own record and its sources. “Not sourced” means no source gives a value yet; Open Hangar never fills in a guess.</p>';
    box.querySelector(".oh-compare-list").hidden = true;
    box.appendChild(ui);
    var sa = ui.querySelector("#oh-a"), sb = ui.querySelector("#oh-b"), grid = ui.querySelector(".oh-cmp-grid");
    function cell(t, k) { var v = t.facts[k]; return v && v !== "Not sourced" ? v : '<span class="oh-ns">Not sourced</span>'; }
    function draw() {
      var A = sa.value, B = sb.value;
      var u = new URL(location.href); u.searchParams.set("a", A); u.searchParams.set("b", B); history.replaceState(null, "", u);
      grid.innerHTML = '<p class="oh-cmp-wait">Loading the two spec sheets…</p>';
      Promise.all([fetchType(A), fetchType(B)]).then(function (r) {
        var x = r[0], y = r[1];
        function head(t) { return '<div class="oh-cmp-head">' + (t.img ? '<img src="' + esc(t.img) + '" alt="' + esc(t.title) + '">' : '<div class="oh-cmp-nopic">No photograph yet</div>') +
          '<h3><a href="' + esc(link("aircraft-" + t.slug)) + '">' + esc(t.title) + "</a></h3>" + (t.credit ? '<p class="oh-cmp-credit">' + t.credit + "</p>" : "") + "</div>"; }
        var keys = ROWS.filter(function (k) { return x.facts[k] || y.facts[k]; });
        Object.keys(x.facts).concat(Object.keys(y.facts)).forEach(function (k) { if (keys.indexOf(k) < 0 && ROWS.indexOf(k) < 0 && !/ICAO|Wikidata/i.test(k)) keys.push(k); });
        grid.innerHTML = '<div class="oh-cmp-heads"><div></div>' + head(x) + head(y) + "</div>" +
          '<table class="oh-cmp-table"><caption class="oh-hide">' + esc(x.title) + " compared with " + esc(y.title) + '</caption><thead><tr><th scope="col">Specification</th><th scope="col">' + esc(x.title) + '</th><th scope="col">' + esc(y.title) + "</th></tr></thead><tbody>" +
          keys.map(function (k) { return '<tr><th scope="row">' + esc(k) + "</th><td>" + cell(x, k) + "</td><td>" + cell(y, k) + "</td></tr>"; }).join("") + "</tbody></table>";
      }).catch(function () { grid.innerHTML = '<p class="oh-cmp-wait">The spec sheets couldn\'t be loaded. Open the types from the list on the <a href="' + esc(link("aircraft")) + '">Aircraft types</a> page.</p>'; });
    }
    sa.addEventListener("change", draw); sb.addEventListener("change", draw);
    ui.querySelector(".oh-swap").addEventListener("click", function () { var t = sa.value; sa.value = sb.value; sb.value = t; draw(); });
    draw();
  })();

  // ---------------------------------------------------------------- 4. timeline photos
  (function () {
    var tl = document.querySelector(".oh-timeline");
    if (!tl) return;
    fetch(link("aircraft")).then(function (r) { return r.text(); }).then(function (html) {
      var d = new DOMParser().parseFromString(html, "text/html"), pics = {};
      $$(".tw-cl-item", d).forEach(function (it) {
        var a = it.querySelector("h3 a"), img = it.querySelector("img");
        var s = a && (a.getAttribute("href").match(/aircraft-([a-z0-9-]+?)(\.html)?$/) || [])[1];
        if (s && img) pics[s] = img.getAttribute("src");
      });
      $$(".oh-tl-item", tl).forEach(function (li) {
        var a = li.querySelector("a"), s = a && (a.getAttribute("href").match(/aircraft-([a-z0-9-]+?)(\.html)?$/) || [])[1];
        if (s && pics[s] && !li.querySelector("img")) { var im = document.createElement("img"); im.src = pics[s]; im.alt = ""; im.loading = "lazy"; li.insertBefore(im, li.firstChild); li.classList.add("oh-has-pic"); }
      });
    }).catch(function () {});
    // decade filter chips
    var chips = tl.querySelector(".oh-tl-chips");   // the CMS keeps no data- attributes in custom HTML: a chip's text is its category
    if (chips) {
      $$("button", chips).forEach(function (x, i) { x.setAttribute("aria-pressed", String(i === 0)); });
      chips.addEventListener("click", function (e) {
      var b = e.target.closest("button"); if (!b) return;
      $$("button", chips).forEach(function (x) { x.setAttribute("aria-pressed", String(x === b)); });
      var c = b.textContent.trim(), all = b === chips.querySelector("button");
      $$(".oh-tl-item", tl).forEach(function (li) { li.hidden = !all && li.getAttribute("title") !== c; });
      $$(".oh-tl-decade", tl).forEach(function (sec) { sec.hidden = !$$(".oh-tl-item", sec).some(function (li) { return !li.hidden; }); });
    });
    }
  })();

  // ---------------------------------------------------------------- 5. airports directory (.oh-airports), from OurAirports
  (function () {
    var box = document.querySelector(".oh-airports"); if (!box) return;
    var sj = Array.prototype.slice.call(document.scripts).filter(function (s) { return /site\.js(\?|$)/.test(s.src); })[0];
    var BASE = (sj ? sj.src.replace(/site\.js(\?.*)?$/, "") : "") + "airports/";
    var KIND = { L: "Large airport", M: "Medium airport", S: "Small airport", W: "Seaplane base" };
    var q0 = new URLSearchParams(location.search), st = { cc: (q0.get("country") || "US").toUpperCase(), kind: q0.get("kind") || "LM", q: q0.get("q") || "" };
    var rows = [], cache = {}, shown = 40, idx = null;
    box.innerHTML = '<div class="oh-ap-bar"><label><span>Country</span><select class="oh-ap-cc"></select></label>' +
      '<label class="oh-ap-q"><span>Search</span><input type="search" placeholder="Name, town or code (KJFK, LAX)" autocomplete="off"></label></div>' +
      '<div class="oh-ap-kinds" role="group" aria-label="Kind of airport">' +
      [["LM", "Large and medium"], ["L", "Large"], ["M", "Medium"], ["S", "Small"], ["W", "Seaplane bases"], ["LMSW", "All"]].map(function (k) {
        return '<button type="button" data-k="' + k[0] + '" aria-pressed="false">' + k[1] + "</button>"; }).join("") + "</div>" +
      '<p class="oh-ap-count" aria-live="polite"></p><div class="oh-ap-list"></div><p class="oh-ap-more-wrap"><button type="button" class="btn oh-ap-more">Show more</button></p>';
    var sel = box.querySelector(".oh-ap-cc"), inp = box.querySelector(".oh-ap-q input"), list = box.querySelector(".oh-ap-list"), count = box.querySelector(".oh-ap-count"), more = box.querySelector(".oh-ap-more");
    inp.value = st.q;
    function keep() { var p = new URLSearchParams(); p.set("country", st.cc); if (st.kind !== "LM") p.set("kind", st.kind); if (st.q) p.set("q", st.q); history.replaceState(null, "", location.pathname + "?" + p); }
    function fmt(n) { return n === "" || n == null ? "" : Number(n).toLocaleString("en-US"); }
    // The picture on top of each card: the airport's own photograph from Wikimedia Commons (rows [14] path, [15] credit,
    // [16] file, from tools/airport_photos.py), or else a satellite view of the field: USGS imagery in the United States
    // (public domain), Sentinel-2 cloudless 2016 by EOX elsewhere (CC BY 4.0), a 3 x 3 block of tiles centred on the airport.
    var US_IMG = { US: 1, PR: 1, VI: 1 };
    function aerial(a) {
      var us = US_IMG[st.cc], z = us ? ({ L: 14, M: 15 }[a[1]] || 16) : ({ L: 13 }[a[1]] || 14);
      var n = Math.pow(2, z), x = (a[4] + 180) / 360 * n, lat = a[3] * Math.PI / 180, y = (1 - Math.log(Math.tan(lat) + 1 / Math.cos(lat)) / Math.PI) / 2 * n;
      var tx = Math.floor(x), ty = Math.floor(y), ox = (x - tx) * 256, oy = (y - ty) * 256, t = "";
      for (var dy = -1; dy <= 1; dy++) for (var dx = -1; dx <= 1; dx++) {
        var X = ((tx + dx) % n + n) % n, Y = ty + dy; if (Y < 0 || Y >= n) continue;
        var src = us ? "https://basemap.nationalmap.gov/arcgis/rest/services/USGSImageryOnly/MapServer/tile/" + z + "/" + Y + "/" + X
                     : "https://tiles.maps.eox.at/wmts/1.0.0/s2cloudless_3857/default/g/" + z + "/" + Y + "/" + X + ".jpg";
        t += '<img src="' + src + '" alt="" loading="lazy" decoding="async" width="256" height="256" style="left:' + (dx * 256 - ox).toFixed(0) + "px;top:" + (dy * 256 - oy).toFixed(0) + 'px">';
      }
      return '<figure class="oh-ap-pic oh-ap-sat"><div class="oh-ap-tiles" aria-hidden="true">' + t + '</div><span class="oh-ap-pin" aria-hidden="true"></span>' +
        '<figcaption>Satellite view · ' + (us ? '<a href="https://www.usgs.gov/programs/national-geospatial-program/national-map" target="_blank" rel="noopener">USGS</a>'
          : '<a href="https://s2maps.eu" target="_blank" rel="noopener">Sentinel-2 cloudless 2016 by EOX</a>, CC BY 4.0') + "</figcaption></figure>";
    }
    function pic(a) {
      if (!a[14]) return aerial(a);
      return '<figure class="oh-ap-pic"><img src="https://upload.wikimedia.org/wikipedia/commons/' + esc(a[14]) + '" alt="' + esc(a[2]) + '" loading="lazy" decoding="async">' +
        '<figcaption><a href="https://commons.wikimedia.org/wiki/File:' + encodeURIComponent(String(a[16]).replace(/ /g, "_")) + '" target="_blank" rel="noopener">' + esc(a[15]) + "</a></figcaption></figure>";
    }
    function card(a) {
      return '<article class="oh-ap-item">' + pic(a) + '<div class="oh-ap-body">' + text(a) + "</div></article>";
    }
    function text(a) {
      var codes = [a[0], a[8]].filter(Boolean).join(" · ");
      var rw = a[10] ? fmt(a[10]) + " ft (" + Math.round(a[10] * 0.3048).toLocaleString("en-US") + " m)" + (a[11] ? ", " + a[11] : "") : "";
      return '<p class="oh-ap-kind">' + esc(KIND[a[1]]) + (a[9] ? " · scheduled flights" : "") + "</p><h3>" + esc(a[2]) + "</h3>" +
        '<p class="oh-ap-where">' + esc([a[6], a[7]].filter(Boolean).join(", ")) + (codes ? ' <span class="oh-ap-codes">' + esc(codes) + "</span>" : "") + "</p><dl>" +
        (rw ? "<div><dt>Longest runway</dt><dd>" + esc(rw) + "</dd></div>" : "") + (a[12] ? "<div><dt>Runways</dt><dd>" + esc(a[12]) + "</dd></div>" : "") +
        (a[5] !== "" ? "<div><dt>Elevation</dt><dd>" + fmt(a[5]) + " ft (" + Math.round(a[5] * 0.3048).toLocaleString("en-US") + " m)</dd></div>" : "") + "</dl>" +
        '<p class="oh-ap-links"><a href="' + esc(link("air-traffic")) + "?at=" + a[3] + "," + a[4] + ',10">Watch the traffic here</a> · ' +
        '<a href="https://www.openstreetmap.org/?mlat=' + a[3] + "&mlon=" + a[4] + "#map=13/" + a[3] + "/" + a[4] + '" target="_blank" rel="noopener">Map</a>' +
        (a[13] ? ' · <a href="' + esc(a[13]) + '" target="_blank" rel="noopener">Wikipedia</a>' : "") +
        ' · <a href="https://ourairports.com/airports/' + encodeURIComponent(a[0]) + '/" target="_blank" rel="noopener">OurAirports</a></p>';
    }
    function draw(reset) {
      if (reset) shown = 40;
      box.querySelectorAll(".oh-ap-kinds button").forEach(function (b) { b.setAttribute("aria-pressed", String(b.getAttribute("data-k") === st.kind)); });
      var words = st.q.toLowerCase().split(/\s+/).filter(Boolean);
      var hits = rows.filter(function (a) {
        if (st.kind.indexOf(a[1]) < 0) return false;
        if (!words.length) return true;
        var hay = (a[0] + " " + a[2] + " " + a[6] + " " + a[7] + " " + a[8]).toLowerCase();
        return words.every(function (w) { return hay.indexOf(w) >= 0; });
      });
      var name = idx && idx.countries[st.cc] ? idx.countries[st.cc].name : st.cc;
      count.textContent = hits.length.toLocaleString("en-US") + (hits.length === 1 ? " airport" : " airports") + " in " + name + (st.q ? ' matching “' + st.q + '”' : "") + ".";
      list.innerHTML = hits.slice(0, shown).map(card).join("") || '<p class="oh-ap-none">Nothing matches. Try another kind or fewer words.</p>';
      more.parentNode.hidden = hits.length <= shown;
    }
    function load(cc) {
      st.cc = cc; keep();
      if (cache[cc]) { rows = cache[cc]; draw(true); return; }
      count.textContent = "Loading…"; list.innerHTML = "";
      fetch(BASE + cc + ".json").then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); }).then(function (d) { cache[cc] = rows = d; draw(true); })
        .catch(function () { count.textContent = "That country’s airports didn’t load. Please try again."; });
    }
    sel.addEventListener("change", function () { load(sel.value); });
    var t = null;
    inp.addEventListener("input", function () { clearTimeout(t); t = setTimeout(function () { st.q = inp.value.trim(); keep(); draw(true); }, 200); });
    box.querySelector(".oh-ap-kinds").addEventListener("click", function (e) { var b = e.target.closest("button[data-k]"); if (!b) return; st.kind = b.getAttribute("data-k"); keep(); draw(true); });
    more.addEventListener("click", function () { shown += 40; draw(false); });
    fetch(BASE + "index.json").then(function (r) { return r.json(); }).then(function (d) {
      idx = d;
      var ccs = Object.keys(d.countries).sort(function (a, b) { return d.countries[a].name.localeCompare(d.countries[b].name); });
      sel.innerHTML = ccs.map(function (c) { return '<option value="' + c + '">' + esc(d.countries[c].name) + " (" + d.countries[c].n.toLocaleString("en-US") + ")</option>"; }).join("");
      if (!d.countries[st.cc]) st.cc = "US";
      sel.value = st.cc; load(st.cc);
    }).catch(function () { count.textContent = "The airports directory didn’t load. Please refresh the page."; });
  })();

  // ---------------------------------------------------------------- 6. the World Aircraft Catalogue (.oh-world)
  // Every aircraft model and family in Wikidata (world/aircraft.json in the template, built by tools/wd_world_aircraft.py
  // and tools/world_photos.py): search, filters, cards with the Commons picture and its credit, a detail panel.
  (function () {
    var box = document.querySelector(".oh-world"); if (!box) return;
    var sj = Array.prototype.slice.call(document.scripts).filter(function (s) { return /site\.js(\?|$)/.test(s.src); })[0];
    var SRC = (sj ? sj.src.replace(/site\.js(\?.*)?$/, "") : "") + "world/aircraft.json";
    var THUMB = "https://upload.wikimedia.org/wikipedia/commons/";
    var q0 = new URLSearchParams(location.search);
    var st = { q: q0.get("q") || "", r: q0.get("role") || "", c: q0.get("country") || "", dec: q0.get("decade") || "", pic: q0.get("photo") === "1", sort: q0.get("sort") || "known" };
    var D = [], shown = 48;
    box.innerHTML = '<p class="oh-w-count" aria-live="polite">Loading the world’s aircraft…</p>' +
      '<div class="oh-w-bar"><label class="oh-w-q"><span>Search</span><input type="search" placeholder="Name, maker or ICAO code (B738, Spitfire, Antonov)" autocomplete="off"></label>' +
      '<label><span>Role</span><select class="oh-w-r"><option value="">All roles</option></select></label>' +
      '<label><span>Country</span><select class="oh-w-c"><option value="">All countries</option></select></label>' +
      '<label><span>Decade</span><select class="oh-w-dec"><option value="">Any decade</option></select></label>' +
      '<label><span>Sort</span><select class="oh-w-sort"><option value="known">Best known first</option><option value="az">A to Z</option><option value="old">Oldest first</option><option value="new">Newest first</option><option value="built">Most built</option></select></label>' +
      '<label class="oh-w-pic"><input type="checkbox"> With a photo</label></div>' +
      '<div class="oh-w-grid"></div><p class="oh-w-more-wrap"><button type="button" class="btn oh-w-more">Show more</button></p>' +
      '<dialog class="oh-w-dlg" aria-label="Aircraft details"><button type="button" class="oh-w-x" aria-label="Close">×</button><div class="oh-w-body"></div></dialog>';
    var $ = function (s) { return box.querySelector(s); };
    var inp = $(".oh-w-q input"), selR = $(".oh-w-r"), selC = $(".oh-w-c"), selD = $(".oh-w-dec"), selS = $(".oh-w-sort"), chk = $(".oh-w-pic input");
    var grid = $(".oh-w-grid"), count = $(".oh-w-count"), more = $(".oh-w-more"), dlg = $(".oh-w-dlg"), body = $(".oh-w-body");
    inp.value = st.q; chk.checked = st.pic;
    function keep() {
      var p = new URLSearchParams();
      if (st.q) p.set("q", st.q); if (st.r) p.set("role", st.r); if (st.c) p.set("country", st.c); if (st.dec) p.set("decade", st.dec);
      if (st.pic) p.set("photo", "1"); if (st.sort !== "known") p.set("sort", st.sort);
      history.replaceState(null, "", location.pathname + (p.toString() ? "?" + p : ""));
    }
    function n(x) { return Number(x).toLocaleString("en-US"); }
    function file(a) { return "https://commons.wikimedia.org/wiki/File:" + encodeURIComponent(a.i.replace(/ /g, "_")); }
    function card(a, k) {
      return '<button type="button" class="oh-w-card" data-k="' + k + '">' +
        (a.t ? '<img src="' + THUMB + esc(a.t) + '" alt="" loading="lazy" decoding="async" width="500" height="333">' : '<span class="oh-w-nopic" aria-hidden="true">✈</span>') +
        '<span class="oh-w-txt"><b>' + esc(a.n) + "</b><small>" + esc([a.m ? a.m[0] : "", a.y || ""].filter(Boolean).join(" · ")) + "</small>" +
        '<em>' + esc(a.r === "Other" ? "Aircraft" : a.r) + (a.c ? " · " + esc(a.c[0]) : "") + "</em></span></button>";
    }
    var hits = [];
    function draw(reset) {
      if (reset) shown = 48;
      var words = st.q.toLowerCase().split(/\s+/).filter(Boolean);
      hits = D.filter(function (a) {
        if (st.r && a.r !== st.r) return false;
        if (st.c && !(a.c && a.c.indexOf(st.c) >= 0)) return false;
        if (st.dec && !(a.y && String(Math.floor(a.y / 10) * 10) === st.dec)) return false;
        if (st.pic && !a.t) return false;
        if (!words.length) return true;
        var hay = a._h || (a._h = (a.n + " " + (a.w || "") + " " + (a.m || []).join(" ") + " " + (a.icao || "") + " " + a.d).toLowerCase());
        return words.every(function (w) { return hay.indexOf(w) >= 0; });
      });
      var by = { az: function (a, b) { return a.n.localeCompare(b.n); }, old: function (a, b) { return (a.y || 9999) - (b.y || 9999); },
        "new": function (a, b) { return (b.y || 0) - (a.y || 0); }, built: function (a, b) { return (b.b || 0) - (a.b || 0); } }[st.sort];
      if (by) hits = hits.slice().sort(by);
      count.textContent = n(hits.length) + (hits.length === 1 ? " aircraft type" : " aircraft types") + (hits.length < D.length ? " of " + n(D.length) : " from every country and era") + ".";
      grid.innerHTML = hits.slice(0, shown).map(function (a) { return card(a, D.indexOf(a)); }).join("") || '<p class="oh-w-none">Nothing matches. Try fewer words or another filter.</p>';
      more.parentNode.hidden = hits.length <= shown;
    }
    function row(k, v) { return v ? "<div><dt>" + k + "</dt><dd>" + v + "</dd></div>" : ""; }
    function open(a) {
      var links = [];
      if (a.p) links.push('<a class="btn" href="' + esc(link("aircraft-" + a.p)) + '">Full spec sheet and photos</a>');
      if (a.w) links.push('<a href="https://en.wikipedia.org/wiki/' + encodeURIComponent(a.w.replace(/ /g, "_")) + '" target="_blank" rel="noopener">Wikipedia</a>');
      links.push('<a href="https://www.wikidata.org/wiki/' + a.q + '" target="_blank" rel="noopener">Wikidata ' + a.q + "</a>");
      body.innerHTML = (a.t ? '<figure><img src="' + THUMB + esc(a.t.replace(/\/500px-/, "/960px-")) + '" alt="' + esc(a.n) + '" onerror="this.onerror=null;this.src=\'' + THUMB + esc(a.t) + '\'">' +
          '<figcaption>Photo: <a href="' + file(a) + '" target="_blank" rel="noopener">' + esc(a.a || "Wikimedia Commons") + "</a>" + (a.l ? ", " + esc(a.l) : "") + ", via Wikimedia Commons</figcaption></figure>" : "") +
        "<h2>" + esc(a.n) + "</h2>" + (a.d ? '<p class="oh-w-desc">' + esc(a.d.charAt(0).toUpperCase() + a.d.slice(1)) + "</p>" : "") +
        "<dl>" + row("Role", esc(a.r === "Other" ? "" : a.r)) + row("Maker", esc((a.m || []).join(", "))) + row("Country", esc((a.c || []).join(", "))) +
        row("First flight or introduced", a.y || "") + row("Number built", a.b ? n(a.b) : "") + row("ICAO type designator", esc(a.icao || "")) + "</dl>" +
        '<p class="oh-w-links">' + links.join(" ") + "</p><p class=\"oh-w-src\"><small>Facts from Wikidata (CC0). Not every type has every value; a blank means no source gives it yet.</small></p>";
      if (dlg.showModal) dlg.showModal(); else dlg.setAttribute("open", "");
    }
    grid.addEventListener("click", function (e) { var b = e.target.closest(".oh-w-card"); if (b) open(D[+b.getAttribute("data-k")]); });
    $(".oh-w-x").addEventListener("click", function () { dlg.close(); });
    dlg.addEventListener("click", function (e) { if (e.target === dlg) dlg.close(); });
    var t = null;
    inp.addEventListener("input", function () { clearTimeout(t); t = setTimeout(function () { st.q = inp.value.trim(); keep(); draw(true); }, 220); });
    [[selR, "r"], [selC, "c"], [selD, "dec"], [selS, "sort"]].forEach(function (p) { p[0].addEventListener("change", function () { st[p[1]] = p[0].value; keep(); draw(true); }); });
    chk.addEventListener("change", function () { st.pic = chk.checked; keep(); draw(true); });
    more.addEventListener("click", function () { shown += 48; draw(false); });
    fetch(SRC).then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); }).then(function (d) {
      D = d;
      var tally = function (f) { var m = {}; D.forEach(function (a) { [].concat(f(a) || []).forEach(function (v) { m[v] = (m[v] || 0) + 1; }); }); return m; };
      var opts = function (sel, m, sortFn, cur) {
        sel.innerHTML += Object.keys(m).sort(sortFn || function (a, b) { return a.localeCompare(b); }).map(function (v) { return '<option value="' + esc(v) + '">' + esc(v === "Other" ? "Other aircraft" : v) + " (" + n(m[v]) + ")</option>"; }).join("");
        sel.value = cur;
      };
      opts(selR, tally(function (a) { return a.r; }), null, st.r);
      var cm = tally(function (a) { return a.c; }); Object.keys(cm).forEach(function (k) { if (cm[k] < 3) delete cm[k]; });
      opts(selC, cm, null, st.c);
      opts(selD, tally(function (a) { return a.y ? String(Math.floor(a.y / 10) * 10) : null; }), function (a, b) { return a - b; }, st.dec);
      selD.querySelectorAll("option").forEach(function (o) { if (o.value) o.textContent = o.textContent.replace(/^(\d+)/, "$1s"); });
      selS.value = st.sort;
      draw(true);
    }).catch(function () { count.textContent = "The catalogue didn’t load. Please refresh the page."; });
  })();
})();
