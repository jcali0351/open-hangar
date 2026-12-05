
/* ===================== OPEN HANGAR (styles: the OPEN HANGAR block at the end of style.css) =====================
   1. The homepage hero becomes a slideshow of the gallery block right after it (pictures tagged "hero-slide").
   2. Aircraft type pages: the photos become a carousel (arrows, thumbnails, keyboard, swipe) with each photo's credit,
      read from the "Photographs" list on the page; the spec sheet gets a Compare button.
   3. The Compare page (.oh-compare): pick two types; their spec sheets are read from their own pages and set side by side.
   4. The Timeline page (.oh-timeline): each first flight gets the type's photo, read from the Aircraft types page.
   5-6. The airports directory and the World Aircraft Catalogue.
   7-13. Discovery (data in the template's features/ folder, from tools/features.py): aircraft of the day (.oh-daily), size to
      scale (.oh-size), the quiz (.oh-quiz), families (.oh-families), extra sections on type, manufacturer and museum pages
      (family, where to see one, cockpit and engines from Wikimedia Commons, timeline, company history), what's flying now
      (.oh-flying) and spotter mode (.oh-spotter).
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
  // ================================================================ DISCOVERY FEATURES (data: the template's features/ folder,
  // built by tools/features.py). Each one starts from an empty placeholder the CMS keeps in an HTML block, or from a record page.
  var FEAT = (function () {
    var sj = Array.prototype.slice.call(document.scripts).filter(function (s) { return /site\.js(\?|$)/.test(s.src); })[0];
    return (sj ? sj.src.replace(/site\.js(\?.*)?$/, "") : "") + "features/";
  })();
  var featCache = {};
  function feat(name) {
    return featCache[name] || (featCache[name] = fetch(FEAT + name).then(function (r) { if (!r.ok) throw new Error(name + " " + r.status); return r.json(); }));
  }
  var CMN = "https://upload.wikimedia.org/wikipedia/commons/";
  function big(t) { return CMN + t.replace(/\/500px-/, "/960px-"); }
  function commonsCredit(a, l, f) {
    return "Photo: " + esc(a || "unknown author") + (l ? ", " + esc(l) : "") + ', via <a href="https://commons.wikimedia.org/wiki/File:' +
      encodeURIComponent(String(f || "").replace(/ /g, "_")) + '" target="_blank" rel="noopener">Wikimedia Commons</a>';
  }
  function tlink(s) { return link("aircraft-" + s); }
  function plink(slug, qs) { return link(slug) + (qs ? "?" + qs : ""); }
  function fmtN(n) { return Number(n).toLocaleString("en-US"); }
  function slugOfPage(prefix) { var m = location.pathname.match(new RegExp("/" + prefix + "-([a-z0-9-]+?)(?:\\.html)?$")); return m && m[1]; }
  function store(k, v) { try { if (v === undefined) return localStorage.getItem(k); localStorage.setItem(k, v); } catch (e) { return null; } }
  function shuffle(a) { for (var i = a.length - 1; i > 0; i--) { var j = Math.floor(Math.random() * (i + 1)), t = a[i]; a[i] = a[j]; a[j] = t; } return a; }

  // ---------------------------------------------------------------- 7. aircraft of the day (.oh-daily)
  (function () {
    var box = document.querySelector(".oh-daily"); if (!box) return;
    feat("daily.json").then(function (list) {
      var d = new Date(), day = Math.floor((Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) - Date.UTC(2026, 0, 1)) / 864e5);
      var a = list[((day % list.length) + list.length) % list.length];
      var when = d.toLocaleDateString("en-US", { weekday: "long", month: "long", day: "numeric" });
      box.innerHTML = '<div class="oh-day-card"><a class="oh-day-pic" href="' + esc(tlink(a.s)) + '"><img src="' + esc(big(a.t)) + '" alt="' + esc(a.n) +
        '" onerror="this.onerror=null;this.src=\'' + esc(CMN + a.t) + '\'"></a><div class="oh-day-txt"><p class="oh-kicker">Aircraft of the day · ' + esc(when) + "</p>" +
        '<h2><a href="' + esc(tlink(a.s)) + '">' + esc(a.n) + '</a></h2><p class="oh-day-meta">' + esc(a.c) + (a.m ? " · " + esc(a.m) : "") + (a.y ? " · first flight " + a.y : "") + "</p>" +
        '<p class="oh-day-fact">' + esc(a.x) + '</p><p class="oh-day-go"><a class="btn" href="' + esc(tlink(a.s)) + '">Read the spec sheet</a>' +
        '<a href="' + esc(plink("quiz")) + '">Can you name it? Take the quiz</a></p><p class="oh-day-credit">' + commonsCredit(a.a, a.l, a.f) + "</p>" +
        '<p class="oh-day-note">A new aircraft every day.</p></div></div>';
    }).catch(function () { box.hidden = true; });
  })();

  // ---------------------------------------------------------------- 8. size to scale (.oh-size)
  // A generic top-view outline for each kind of aircraft, stretched to the type's sourced length and wingspan (metres).
  function outline(k, L, S) {
    var h = S / 2, P = [];
    function half(pts) {                       // right half, nose (y = 0) to tail; mirrored for the left
      var r = pts.map(function (p) { return p[0].toFixed(2) + " " + p[1].toFixed(2); });
      var l = pts.slice().reverse().map(function (p) { return (-p[0]).toFixed(2) + " " + p[1].toFixed(2); });
      return "M" + r.concat(l).join(" L") + "Z";
    }
    var f;
    if (k === "heli") {
      f = Math.max(.6, L * .07);
      P.push('<circle cx="0" cy="' + (L * .33).toFixed(2) + '" r="' + h.toFixed(2) + '" class="oh-sz-disc"/>');
      P.push('<path d="' + half([[0, 0], [f * .8, L * .06], [f, L * .25], [f * .8, L * .5], [f * .25, L * .58], [f * .2, L * .94], [L * .07, L * .96], [L * .07, L], [0, L]]) + '"/>');
      return P.join("");
    }
    if (k === "ship") return '<ellipse cx="0" cy="' + (L / 2).toFixed(2) + '" rx="' + h.toFixed(2) + '" ry="' + (L / 2).toFixed(2) + '"/>';
    if (k === "fighter") {
      f = Math.max(.5, L * .055);
      return '<path d="' + half([[0, 0], [f * .6, L * .12], [f, L * .3], [f, L * .42], [h, L * .78], [h, L * .86], [f * 1.2, L * .84], [L * .18 + f, L * .95], [L * .18 + f, L], [0, L * .97]]) + '"/>';
    }
    if (k === "jet") {
      f = Math.max(.7, L * .045);
      var e = Math.min(h * .4, f * 4);
      return '<path d="' + half([[0, 0], [f * .7, L * .04], [f, L * .12], [f, L * .4], [h, L * .66], [h, L * .7], [e, L * .6], [f, L * .6], [f, L * .84], [Math.max(f * 2, S * .17), L * .95], [Math.max(f * 2, S * .17), L * .99], [f * .5, L * .97], [0, L]]) + '"/>';
    }
    if (k === "glider") {
      f = Math.max(.35, L * .04);
      return '<path d="' + half([[0, 0], [f, L * .1], [f, L * .3], [h, L * .33], [h, L * .36], [f, L * .42], [f * .4, L * .9], [S * .1, L * .93], [S * .1, L * .98], [0, L]]) + '"/>';
    }
    f = Math.max(.5, L * .06);                                    // propeller and biplane: straight, slightly tapered wing
    var c = Math.min(L * .2, Math.max(1, S * .16));
    P.push('<path d="' + half([[0, 0], [f, L * .06], [f, L * .2], [h, L * .22], [h, L * .22 + c * .75], [f, L * .2 + c], [f * .45, L * .86], [S * .18, L * .88], [S * .18, L * .97], [0, L]]) + '"/>');
    if (k === "biplane") P.push('<path class="oh-sz-upper" d="M' + (-h).toFixed(2) + " " + (L * .18).toFixed(2) + " H" + h.toFixed(2) + " V" + (L * .18 + c * .8).toFixed(2) + " H" + (-h).toFixed(2) + 'Z"/>');
    return P.join("");
  }
  (function () {
    var box = document.querySelector(".oh-size"); if (!box) return;
    var COL = ["#1E3A5F", "#C45C26", "#2F6F57", "#8A6D1F"];
    var REFS = { person: { n: "Person, 1.8 m", L: .3, S: .5 }, bus: { n: "School bus, 12 m", L: 12, S: 2.5 }, court: { n: "Tennis court", L: 23.77, S: 10.97 }, pitch: { n: "Football pitch", L: 105, S: 68 } };
    var q0 = new URLSearchParams(location.search);
    var st = { a: (q0.get("a") || "").split(",").filter(Boolean).slice(0, 4), refs: (q0.get("ref") || "person,bus").split(",").filter(function (r) { return REFS[r]; }), view: q0.get("view") === "row" ? "row" : "over" };
    box.innerHTML = '<div class="oh-sz-bar"><label class="oh-sz-add"><span>Add an aircraft (up to four)</span><input type="search" list="oh-sz-list" placeholder="Type a name: A380, Spitfire, Cessna 172" autocomplete="off"></label>' +
      '<datalist id="oh-sz-list"></datalist></div><div class="oh-sz-picked" aria-live="polite"></div>' +
      '<div class="oh-sz-opts"><div role="group" aria-label="Layout"><button type="button" class="oh-sz-v" aria-pressed="false">On top of each other</button><button type="button" class="oh-sz-v" aria-pressed="false">Side by side</button></div>' +
      '<div role="group" aria-label="Compare with">' + Object.keys(REFS).map(function (k) { return '<button type="button" class="oh-sz-r" aria-pressed="false">' + esc(REFS[k].n) + "</button>"; }).join("") + "</div></div>" +
      '<figure class="oh-sz-fig"><div class="oh-sz-stage"></div><figcaption></figcaption></figure><div class="oh-sz-table"></div>';
    var inp = box.querySelector("input"), dl = box.querySelector("datalist"), picked = box.querySelector(".oh-sz-picked"), stage = box.querySelector(".oh-sz-stage"), cap = box.querySelector("figcaption"), table = box.querySelector(".oh-sz-table");
    var views = $$(".oh-sz-v", box), refBtns = $$(".oh-sz-r", box), refKeys = Object.keys(REFS);
    var all = [], bySlug = {}, byName = {};
    function keep() {
      var p = new URLSearchParams(); if (st.a.length) p.set("a", st.a.join(",")); p.set("ref", st.refs.join(",")); if (st.view === "row") p.set("view", "row");
      history.replaceState(null, "", location.pathname + "?" + p);
    }
    function add(s) { if (bySlug[s] && st.a.indexOf(s) < 0) { st.a.push(s); if (st.a.length > 4) st.a.shift(); draw(); } }
    inp.addEventListener("change", function () { var t = byName[inp.value.trim().toLowerCase()]; if (t) { add(t.s); inp.value = ""; } });
    inp.addEventListener("keydown", function (e) { if (e.key === "Enter") { var v = inp.value.trim().toLowerCase(), t = byName[v] || all.filter(function (x) { return x.n.toLowerCase().indexOf(v) >= 0; })[0]; if (t) { add(t.s); inp.value = ""; } e.preventDefault(); } });
    views.forEach(function (b, i) { b.addEventListener("click", function () { st.view = i ? "row" : "over"; draw(); }); });
    refBtns.forEach(function (b, i) { b.addEventListener("click", function () { var k = refKeys[i], j = st.refs.indexOf(k); if (j >= 0) st.refs.splice(j, 1); else st.refs.push(k); draw(); }); });
    picked.addEventListener("click", function (e) { var b = e.target.closest("button"); if (!b) return; st.a = st.a.filter(function (s) { return s !== b.value; }); draw(); });
    function draw() {
      keep();
      views.forEach(function (b, i) { b.setAttribute("aria-pressed", String((i ? "row" : "over") === st.view)); });
      refBtns.forEach(function (b, i) { b.setAttribute("aria-pressed", String(st.refs.indexOf(refKeys[i]) >= 0)); });
      var ts = st.a.map(function (s) { return bySlug[s]; }).filter(Boolean);
      picked.innerHTML = ts.map(function (t, i) { return '<span class="oh-sz-chip" style="--c:' + COL[i] + '"><a href="' + esc(tlink(t.s)) + '">' + esc(t.n) + '</a><button type="button" value="' + esc(t.s) + '" aria-label="Remove ' + esc(t.n) + '">×</button></span>'; }).join("");
      var items = ts.map(function (t, i) { return { L: t.L, S: t.S, k: t.k, n: t.n, c: COL[i] }; });
      st.refs.forEach(function (r) { items.push({ L: REFS[r].L, S: REFS[r].S, k: "ref-" + r, n: REFS[r].n, c: "#8A9096" }); });
      if (!items.length) { stage.innerHTML = '<p class="oh-sz-empty">Add an aircraft to see it to scale.</p>'; cap.textContent = ""; table.innerHTML = ""; return; }
      var gap = 0, W, H, place = [];
      if (st.view === "over") {
        W = Math.max.apply(null, items.map(function (x) { return x.S; })); H = Math.max.apply(null, items.map(function (x) { return x.L; }));
        items.forEach(function (x) { place.push([W / 2, 0]); });
      } else {
        gap = Math.max.apply(null, items.map(function (x) { return x.S; })) * .08; var x0 = 0;
        items.forEach(function (x) { place.push([x0 + x.S / 2, 0]); x0 += x.S + gap; });
        W = x0 - gap; H = Math.max.apply(null, items.map(function (x) { return x.L; }));
      }
      var pad = Math.max(W, H) * .04, labH = Math.max(W, H) * .09;
      var svg = '<svg viewBox="' + (-pad).toFixed(2) + " " + (-pad).toFixed(2) + " " + (W + 2 * pad).toFixed(2) + " " + (H + 2 * pad + labH).toFixed(2) + '" role="img" aria-label="' + esc(items.map(function (x) { return x.n; }).join(", ")) + ', top view to scale">';
      // ground grid every 5, 10 or 50 m
      var step = [1, 2, 5, 10, 20, 50].filter(function (s) { return Math.max(W, H) / s <= 14; })[0] || 50;
      svg += '<g class="oh-sz-grid">';
      for (var gx = 0; gx <= W + 1e-6; gx += step) svg += '<line x1="' + gx + '" y1="0" x2="' + gx + '" y2="' + H.toFixed(2) + '"/>';
      for (var gy = 0; gy <= H + 1e-6; gy += step) svg += '<line x1="0" y1="' + gy + '" x2="' + W.toFixed(2) + '" y2="' + gy + '"/>';
      svg += "</g>";
      items.forEach(function (x, i) {
        var tx = place[i][0], shape;
        if (x.k === "ref-person") shape = '<circle cx="0" cy="0.25" r="0.25"/><circle cx="0" cy="0.25" r="0.12"/>';
        else if (x.k === "ref-pitch" || x.k === "ref-court") shape = '<rect x="' + (-x.S / 2) + '" y="0" width="' + x.S + '" height="' + x.L + '"/><line x1="' + (-x.S / 2) + '" y1="' + x.L / 2 + '" x2="' + x.S / 2 + '" y2="' + x.L / 2 + '"/>';
        else if (x.k === "ref-bus") shape = '<rect x="' + (-x.S / 2) + '" y="0" width="' + x.S + '" height="' + x.L + '" rx=".4"/>';
        else shape = outline(x.k, x.L, x.S);
        svg += '<g class="oh-sz-item' + (x.k.indexOf("ref-") === 0 ? " oh-sz-ref" : "") + '" transform="translate(' + tx.toFixed(2) + ' 0)" style="--c:' + x.c + '">' + shape + "</g>";
        if (st.view === "row") svg += '<text x="' + tx.toFixed(2) + '" y="' + (H + labH * .6).toFixed(2) + '" font-size="' + (labH * .38).toFixed(2) + '" text-anchor="middle">' + esc(x.n.length > 22 ? x.n.slice(0, 21) + "…" : x.n) + "</text>";
      });
      svg += '<g class="oh-sz-scale"><line x1="0" y1="' + (H + labH * .85).toFixed(2) + '" x2="' + step + '" y2="' + (H + labH * .85).toFixed(2) + '"/><text x="' + (step + labH * .15).toFixed(2) + '" y="' + (H + labH * .95).toFixed(2) + '" font-size="' + (labH * .3).toFixed(2) + '">' + step + " m (" + Math.round(step * 3.281) + " ft)</text></g></svg>";
      stage.innerHTML = svg;
      cap.textContent = "Top view, nose up, to one scale; each grid square is " + step + " m. The outlines are generic shapes for each kind of aircraft, stretched to the type's sourced length and wingspan" + (ts.some(function (t) { return t.k === "heli"; }) ? " (for helicopters, the circle is the wingspan value Wikidata gives, usually the main rotor)" : "") + ".";
      table.innerHTML = ts.length ? '<table><thead><tr><th scope="col">Aircraft</th><th scope="col">Length</th><th scope="col">Wingspan</th><th scope="col">Height</th></tr></thead><tbody>' +
        ts.map(function (t, i) { function m(v) { return v ? v + " m <small>(" + Math.round(v * 3.281) + " ft)</small>" : '<span class="oh-ns">Not sourced</span>'; }
          return '<tr><th scope="row"><i style="--c:' + COL[i] + '"></i><a href="' + esc(tlink(t.s)) + '">' + esc(t.n) + "</a></th><td>" + m(t.L) + "</td><td>" + m(t.S) + "</td><td>" + m(t.H) + "</td></tr>"; }).join("") + "</tbody></table>" : "";
    }
    feat("size.json").then(function (list) {
      all = list.sort(function (a, b) { return a.n.localeCompare(b.n); });
      all.forEach(function (t) { bySlug[t.s] = t; byName[t.n.toLowerCase()] = t; });
      dl.innerHTML = all.map(function (t) { return '<option value="' + esc(t.n) + '">'; }).join("");
      st.a = st.a.filter(function (s) { return bySlug[s]; });
      if (!st.a.length && !q0.get("a")) st.a = ["airbus-a380", "boeing-737", "cessna-172", "supermarine-spitfire"].filter(function (s) { return bySlug[s]; }).slice(0, 2);
      draw();
    }).catch(function () { stage.innerHTML = '<p class="oh-sz-empty">The sizes didn’t load. Please refresh the page.</p>'; });
  })();

  // ---------------------------------------------------------------- 9. guess the aircraft (.oh-quiz)
  (function () {
    var box = document.querySelector(".oh-quiz"); if (!box) return;
    var LEVELS = [["Easy", "The best-known aircraft", 40], ["Mixed", "Well known and less so", 12], ["Expert", "Anything in the hangar", 0]];
    var ROUNDS = 10, pool = [], all = [], q = [], i = 0, score = 0, level = 0, answered = false;
    function start(l) {
      level = l; i = 0; score = 0;
      pool = all.filter(function (t) { return t.o >= LEVELS[l][2]; });
      q = shuffle(pool.slice()).slice(0, ROUNDS).map(function (t) {
        var same = all.filter(function (x) { return x.c === t.c && x.s !== t.s && x.n.split(" ")[0] !== t.n.split(" ")[0] && (l === 2 || x.o >= LEVELS[l][2] / 2); });
        if (same.length < 3) same = all.filter(function (x) { return x.s !== t.s; });
        return { t: t, opts: shuffle([t].concat(shuffle(same).slice(0, 3))) };
      });
      round();
    }
    function round() {
      answered = false;
      var r = q[i], t = r.t;
      box.innerHTML = '<div class="oh-qz-top"><span>' + LEVELS[level][0] + " · question " + (i + 1) + " of " + ROUNDS + '</span><span class="oh-qz-score">Score ' + score + '</span></div>' +
        '<div class="oh-qz-bar"><i style="width:' + (i / ROUNDS * 100) + '%"></i></div>' +
        '<figure class="oh-qz-pic"><img src="' + esc(big(t.t)) + '" alt="An aircraft to identify" onerror="this.onerror=null;this.src=\'' + esc(CMN + t.t) + '\'"><figcaption>' + commonsCredit(t.a, t.l, t.f) + '</figcaption></figure>' +
        '<p class="oh-qz-ask">Which aircraft is this?</p><div class="oh-qz-opts">' + r.opts.map(function (o) { return '<button type="button" value="' + esc(o.s) + '">' + esc(o.n) + "</button>"; }).join("") + "</div>" +
        '<div class="oh-qz-after" hidden></div>';
      $$(".oh-qz-opts button", box).forEach(function (b) { b.addEventListener("click", function () { answer(b); }); });
    }
    function answer(b) {
      if (answered) return; answered = true;
      var t = q[i].t, ok = b.value === t.s; if (ok) score++;
      $$(".oh-qz-opts button", box).forEach(function (x) { x.disabled = true; if (x.value === t.s) x.classList.add("oh-ok"); else if (x === b) x.classList.add("oh-no"); });
      var after = box.querySelector(".oh-qz-after"); after.hidden = false;
      after.innerHTML = '<p class="oh-qz-verdict ' + (ok ? "oh-ok" : "oh-no") + '">' + (ok ? "Right!" : "Not this time.") + " It’s the <a href=\"" + esc(tlink(t.s)) + '">' + esc(t.n) + "</a>" + (t.y ? ", first flown in " + t.y : "") + ".</p>" +
        '<button type="button" class="btn oh-qz-next">' + (i + 1 < ROUNDS ? "Next aircraft" : "See my score") + "</button>";
      box.querySelector(".oh-qz-score").textContent = "Score " + score;
      var nx = after.querySelector(".oh-qz-next"); nx.focus({ preventScroll: true });
      nx.addEventListener("click", function () { i++; if (i < ROUNDS) round(); else end(); box.scrollIntoView({ block: "start", behavior: still ? "auto" : "smooth" }); });
    }
    function end() {
      var key = "oh-quiz-best-" + level, best = Math.max(score, +(store(key) || 0)); store(key, String(best));
      var verdict = score === 10 ? "Perfect. You could run a spotting club." : score >= 8 ? "Excellent eye." : score >= 5 ? "Solid. A few more airshows and you’ll have it." : "A tough set. Have another go.";
      var text = "I scored " + score + "/" + ROUNDS + " on the Open Hangar aircraft quiz (" + LEVELS[level][0] + "). Can you beat it?";
      box.innerHTML = '<div class="oh-qz-end"><p class="oh-kicker">' + LEVELS[level][0] + '</p><p class="oh-qz-big">' + score + "<small>/" + ROUNDS + '</small></p><p class="oh-qz-verdict">' + verdict + "</p>" +
        '<p class="oh-qz-best">Your best on ' + LEVELS[level][0] + ": " + best + "/" + ROUNDS + "</p>" +
        '<p class="oh-qz-actions"><button type="button" class="btn oh-qz-share">Share my score</button><button type="button" class="oh-qz-again">Play again</button></p>' +
        '<div class="oh-qz-levels"></div><p class="oh-qz-msg" aria-live="polite"></p></div>';
      levels(box.querySelector(".oh-qz-levels"), "Or try another level:");
      box.querySelector(".oh-qz-again").addEventListener("click", function () { start(level); });
      box.querySelector(".oh-qz-share").addEventListener("click", function () {
        var url = location.origin + location.pathname, msg = box.querySelector(".oh-qz-msg");
        if (navigator.share) navigator.share({ title: "Open Hangar quiz", text: text, url: url }).catch(function () {});
        else if (navigator.clipboard) navigator.clipboard.writeText(text + " " + url).then(function () { msg.textContent = "Copied. Paste it anywhere to challenge a friend."; }, function () { msg.textContent = text + " " + url; });
        else msg.textContent = text + " " + url;
      });
    }
    function levels(el, lead) {
      el.innerHTML = (lead ? "<p>" + lead + "</p>" : "") + '<div class="oh-qz-lv">' + LEVELS.map(function (l, k) {
        var b = +(store("oh-quiz-best-" + k) || 0);
        return '<button type="button" value="' + k + '"><strong>' + l[0] + "</strong><span>" + l[1] + "</span>" + (b ? "<small>Best " + b + "/" + ROUNDS + "</small>" : "") + "</button>"; }).join("") + "</div>";
      $$("button", el).forEach(function (b) { b.addEventListener("click", function () { start(+b.value); }); });
    }
    feat("quiz.json").then(function (list) {
      all = list;
      box.innerHTML = '<div class="oh-qz-start"><p>Ten photographs from the hangar, four names for each. Pick a level:</p><div class="oh-qz-levels"></div></div>';
      levels(box.querySelector(".oh-qz-levels"));
    }).catch(function () { box.innerHTML = "<p>The quiz didn’t load. Please refresh the page.</p>"; });
  })();

  // ---------------------------------------------------------------- 10. families (.oh-families) and the family of one type
  function famBucket(g) { return feat("fam-" + (parseInt(g, 36) % 16) + ".json"); }
  function famTree(F, focus) {
    var kids = {}, by = {}, roots = [];
    F.m.forEach(function (m) { by[m[0]] = m; });
    F.m.forEach(function (m) { var ps = m[4].filter(function (p) { return by[p]; }); if (!ps.length) roots.push(m); else (kids[ps[0]] = kids[ps[0]] || []).push(m); });
    function name(id) { var m = by[id] || (F.x[id] ? [id].concat(F.x[id]) : null); if (!m) return ""; return m[3] ? '<a href="' + esc(tlink(m[3])) + '">' + esc(m[1]) + "</a>" : '<a href="' + esc(plink("world-aircraft", "q=" + encodeURIComponent(m[1]))) + '">' + esc(m[1]) + "</a>"; }
    function li(m) {
      var l = m[5] || {}, notes = [];
      if (l.b) notes.push("based on " + l.b.map(name).join(", "));
      if (l.p) notes.push("followed the " + l.p.map(name).join(", "));
      if (l.n) notes.push("succeeded by the " + l.n.map(name).join(", "));
      if (l.l) notes.push("led to the " + l.l.map(name).join(", "));
      var ch = kids[m[0]] || [];
      return '<li class="' + (m[3] ? "oh-fm-in" : "") + (m[0] === focus ? " oh-fm-here" : "") + '"><span class="oh-fm-node">' + name(m[0]) + (m[2] ? " <small>" + m[2] + "</small>" : "") + "</span>" +
        (notes.length ? '<span class="oh-fm-notes">' + notes.join("; ") + "</span>" : "") + (ch.length ? "<ul>" + ch.map(li).join("") + "</ul>" : "") + "</li>";
    }
    return '<ul class="oh-fm-tree">' + roots.map(li).join("") + "</ul>";
  }
  function famSpan(F) { var ys = F.m.map(function (m) { return m[2]; }).filter(Boolean); return ys.length ? Math.min.apply(null, ys) + (Math.max.apply(null, ys) > Math.min.apply(null, ys) ? "–" + Math.max.apply(null, ys) : "") : ""; }
  (function () {
    var box = document.querySelector(".oh-families"); if (!box) return;
    var want = new URLSearchParams(location.search).get("f") || "";
    box.innerHTML = '<label class="oh-fm-q"><span>Find a family</span><input type="search" placeholder="Any member: 737, Spitfire, Mi-8" autocomplete="off"></label><p class="oh-fm-count" aria-live="polite">Loading the families…</p><div class="oh-fm-list"></div><p><button type="button" class="btn oh-fm-more" hidden>Show more families</button></p>';
    var inp = box.querySelector("input"), list = box.querySelector(".oh-fm-list"), count = box.querySelector(".oh-fm-count"), more = box.querySelector(".oh-fm-more"), fams = [], shown = 30;
    Promise.all(Array.apply(null, Array(16)).map(function (_, n) { return feat("fam-" + n + ".json"); })).then(function (bs) {
      bs.forEach(function (b) { Object.keys(b).forEach(function (k) { var F = b[k]; F.id = k; F.hang = F.m.filter(function (m) { return m[3]; }).length; F.txt = F.m.map(function (m) { return m[1]; }).join(" | ").toLowerCase(); fams.push(F); }); });
      fams.sort(function (a, b) { return (b.hang * 3 + b.m.length) - (a.hang * 3 + a.m.length); });
      draw();
      if (want) { var d = list.querySelector('details[id="fam-' + want + '"]'); if (d) { d.open = true; d.scrollIntoView({ block: "start" }); } }
    }).catch(function () { count.textContent = "The families didn’t load. Please refresh the page."; });
    function draw() {
      var v = inp.value.trim().toLowerCase(), hit = fams.filter(function (F) { return !v || F.txt.indexOf(v) >= 0 || F.id === want; });
      if (want && !v) hit.sort(function (a, b) { return (b.id === want) - (a.id === want); });
      count.textContent = hit.length + " families" + (v ? " with a member matching “" + inp.value.trim() + "”" : "") + ".";
      list.innerHTML = hit.slice(0, shown).map(function (F) {
        return '<details id="fam-' + esc(F.id) + '"><summary><strong>' + esc(F.n) + "</strong><span>" + F.m.length + " types and variants · " + F.hang + " in the hangar" + (famSpan(F) ? " · " + famSpan(F) : "") + "</span></summary><div></div></details>";
      }).join("");
      more.hidden = hit.length <= shown;
      $$("details", list).forEach(function (d) { d.addEventListener("toggle", function () { if (d.open && !d.lastChild.innerHTML) { var F = fams.filter(function (x) { return "fam-" + x.id === d.id; })[0]; d.lastChild.innerHTML = famTree(F); } }); });
      var w = want && list.querySelector('details[id="fam-' + want + '"]'); if (w && !v) w.open = true;
    }
    inp.addEventListener("input", function () { shown = 30; draw(); });
    more.addEventListener("click", function () { shown += 30; draw(); });
  })();

  // ---------------------------------------------------------------- 11. aircraft type pages: scale, live, family, where to see one, cockpit and engines
  (function () {
    var entry = document.querySelector(".tw-entry.oh-type") || (document.querySelector(".tw-entry") && slugOfPage("aircraft") ? document.querySelector(".tw-entry") : null);
    var slug = slugOfPage("aircraft"); if (!entry || !slug) return;
    var title = (entry.querySelector("h1") || {}).textContent || "";
    feat("pages.json").then(function (P) {
      var p = P[slug]; if (!p) return;
      var longs = $$(".tw-cl-long", entry), after = longs[0] || entry.querySelector(".tw-entry-grid");
      var sec = document.createElement("div"); sec.className = "oh-more";
      var go = [];
      if (p.z) go.push('<a href="' + esc(plink("size", "a=" + slug)) + '"><b>See it to scale</b><span>Its outline beside other aircraft, a bus and a football pitch</span></a>');
      if (p.i) go.push('<a href="' + esc(plink("flying-now", "type=" + slug)) + '"><b>Flying right now?</b><span>How many are in the air in the busiest skies, live</span></a>');
      if (p.g) go.push('<a href="' + esc(plink("families", "f=" + p.g)) + '"><b>Family tree</b><span>Its variants, ancestors and descendants</span></a>');
      go.push('<a href="' + esc(plink("quiz")) + '"><b>Test yourself</b><span>Name ten aircraft from their photographs</span></a>');
      sec.innerHTML = '<div class="oh-go">' + go.join("") + "</div>";
      after.parentNode.insertBefore(sec, after.nextSibling);
      var last = sec;
      function block(cls, h, html) { var d = document.createElement("div"); d.className = "tw-cl-long " + cls; d.innerHTML = "<h2>" + h + "</h2>" + html; last.parentNode.insertBefore(d, last.nextSibling); last = d; return d; }
      if (p.g) {
        var famBox = block("oh-fam", "Family", "<p>Loading…</p>");
        famBucket(p.g).then(function (b) {
          var F = b[p.g]; if (!F) { famBox.remove(); return; }
          var me = F.m.filter(function (m) { return m[3] === slug; })[0];
          famBox.innerHTML = "<h2>Family</h2><p>The " + esc(title) + " belongs to the <strong>" + esc(F.n) + "</strong> family: " + F.m.length + " types and variants recorded in Wikidata" + (famSpan(F) ? ", " + famSpan(F) : "") + ". Types in the hangar are in bold.</p>" +
            '<div class="oh-fm-scroll">' + famTree(F, me && me[0]) + '</div><p><a href="' + esc(plink("families", "f=" + p.g)) + '">All aircraft families</a></p>';
        }).catch(function () { famBox.remove(); });
      }
      if (p.u) {
        block("oh-see", "Where to see one", "<ul>" + p.u.map(function (u) {
          var nm = u[3] ? '<a href="' + esc(link(u[3])) + '">' + esc(u[0]) + "</a>" : (u[4] ? '<a href="' + esc(u[4]) + '" target="_blank" rel="noopener">' + esc(u[0]) + "</a>" : esc(u[0]));
          return "<li>" + nm + '<small>' + esc([u[1], u[2]].filter(Boolean).join(", ")) + (u[5] > 1 ? " · " + u[5] + " examples" : "") + "</small></li>";
        }).join("") + '</ul><p><small>Preserved examples recorded in <a href="https://www.wikidata.org/">Wikidata</a> (CC0). Collections move and aircraft go out on loan, so check with the museum before you travel. Know of another? <a href="' + esc(plink("contact")) + '">Tell us, with a source</a>.</small></p>');
      }
      if (p.cc) {
        var cb = block("oh-cockpit", "Cockpit and engines", '<p class="oh-ck-wait">Looking on Wikimedia Commons…</p>');
        var run = function () { cockpit(cb, p.cc, title); };
        if ("IntersectionObserver" in window) { var io = new IntersectionObserver(function (es) { if (es[0].isIntersecting) { io.disconnect(); run(); } }, { rootMargin: "400px" }); io.observe(cb); } else run();
      }
    }).catch(function () {});
  })();
  // Cockpit and engine photographs, read live from Wikimedia Commons: the type's category, its cockpit and engine
  // subcategories, or failing that files whose title names the type and the part. Each photo keeps its author and licence.
  function commons(params) {
    var u = "https://commons.wikimedia.org/w/api.php?format=json&formatversion=2&origin=*&" + Object.keys(params).map(function (k) { return k + "=" + encodeURIComponent(params[k]); }).join("&");
    return fetch(u).then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); });
  }
  function strip(h) { var d = document.createElement("div"); d.innerHTML = h || ""; return (d.textContent || "").replace(/\s+/g, " ").trim(); }
  function filesFrom(gen) {
    var p = Object.assign({ action: "query", prop: "imageinfo", iiprop: "url|extmetadata", iiurlwidth: 480, iiextmetadatafilter: "Artist|LicenseShortName" }, gen);
    return commons(p).then(function (j) {
      return ((j.query && j.query.pages) || []).filter(function (pg) { return pg.imageinfo && /\.(jpe?g|png|webp)$/i.test(pg.title); }).map(function (pg) {
        var ii = pg.imageinfo[0], md = ii.extmetadata || {};
        return { src: ii.thumburl, page: ii.descriptionurl, a: strip(md.Artist && md.Artist.value).slice(0, 80), l: (md.LicenseShortName && md.LicenseShortName.value) || "", t: pg.title.replace(/^File:/, "").replace(/\.[a-z]+$/i, "") };
      });
    });
  }
  function cockpit(box, cat, title) {
    var PARTS = [["Cockpit", /cockpit|flight deck|instrument panel/i, "cockpit"], ["Engines", /\bengines?\b|powerplant/i, "engine"]];
    commons({ action: "query", list: "categorymembers", cmtitle: "Category:" + cat, cmtype: "subcat", cmlimit: 200 }).then(function (j) {
      var subs = ((j.query && j.query.categorymembers) || []).map(function (c) { return c.title; });
      return Promise.all(PARTS.map(function (pt) {
        var sub = subs.filter(function (s) { return pt[1].test(s) && !/model|replica|simulator|mock/i.test(s); })[0];
        var search = function () { return filesFrom({ generator: "search", gsrnamespace: 6, gsrlimit: 8, gsrsearch: 'intitle:"' + title.replace(/"/g, "") + '" intitle:' + pt[2] }); };
        var q = sub ? filesFrom({ generator: "categorymembers", gcmtitle: sub, gcmtype: "file", gcmlimit: 8 }).then(function (fs) { return fs.length ? fs : search(); }) : search();
        return q.then(function (fs) { return { h: pt[0], files: fs.slice(0, 6), more: sub ? "https://commons.wikimedia.org/wiki/" + encodeURIComponent(sub.replace(/ /g, "_")) : "" }; }).catch(function () { return { h: pt[0], files: [] }; });
      }));
    }).then(function (sets) {
      sets = sets.filter(function (s) { return s.files.length; });
      if (!sets.length) { box.remove(); return; }
      box.innerHTML = "<h2>Cockpit and engines</h2>" + sets.map(function (s) {
        return '<h3>' + s.h + '</h3><ul class="oh-ck-grid">' + s.files.map(function (f) {
          return '<li><a href="' + esc(f.page) + '" target="_blank" rel="noopener"><img src="' + esc(f.src) + '" alt="' + esc(f.t) + '" loading="lazy"></a><small>' + esc(f.a || "Unknown author") + (f.l ? ", " + esc(f.l) : "") + "</small></li>"; }).join("") + "</ul>" +
          (s.more ? '<p><a href="' + esc(s.more) + '" target="_blank" rel="noopener">More on Wikimedia Commons</a></p>' : "");
      }).join("") + "<p><small>Read live from <a href=\"https://commons.wikimedia.org/wiki/Category:" + esc(encodeURIComponent(cat.replace(/ /g, "_"))) + '" target="_blank" rel="noopener">Wikimedia Commons</a>; each photo is under the licence shown, and its page has the full credit. Pictures are matched by their Commons category or title, so now and then one may show a variant or a neighbour.</small></p>';
    }).catch(function () { box.remove(); });
  }

  // ---------------------------------------------------------------- 12. manufacturer and museum pages: timeline, company history, aircraft here
  (function () {
    var entry = document.querySelector(".tw-entry"); if (!entry) return;
    var ms = slugOfPage("manufacturers"), us = slugOfPage("museums"); if (!ms && !us) return;
    feat("makers.json").then(function (D) {
      var longs = $$(".tw-cl-long", entry), after = longs[0] || entry.querySelector(".tw-entry-grid"); if (!after) return;
      var last = after;
      function block(cls, h, html) { var d = document.createElement("div"); d.className = "tw-cl-long " + cls; d.innerHTML = "<h2>" + h + "</h2>" + html; last.parentNode.insertBefore(d, last.nextSibling); last = d; }
      if (ms && D.makers[ms]) {
        var M = D.makers[ms], ts = M.t.filter(function (t) { return t[0]; });
        if (ts.length) {
          var y0 = Math.min(+String(M.f).slice(0, 4) || 9999, ts[0][0]), y1 = Math.max(+String(M.d).slice(0, 4) || 0, ts[ts.length - 1][0], y0 + 5);
          var span = y1 - y0 || 1, dec = [];
          for (var y = Math.ceil(y0 / 10) * 10; y <= y1; y += 10) dec.push(y);
          var lanes = [], dots = ts.map(function (t) {
            var x = (t[0] - y0) / span * 100, lane = 0; while (lanes[lane] != null && x - lanes[lane] < 7) lane++; lanes[lane] = x;
            return '<a class="oh-mk-dot" style="left:' + x.toFixed(2) + "%;top:" + (8 + lane * 26) + 'px" href="' + esc(tlink(t[1])) + '" title="' + esc(t[2] + " (" + t[0] + ")") + '"><span>' + esc(t[2]) + "</span></a>";
          });
          block("oh-mk", "Timeline", '<div class="oh-mk-tl" style="height:' + (40 + lanes.length * 26) + 'px">' +
            (M.f ? '<span class="oh-mk-edge" style="left:' + ((+String(M.f).slice(0, 4) - y0) / span * 100).toFixed(2) + '%">Founded ' + esc(String(M.f).slice(0, 4)) + "</span>" : "") +
            (M.d ? '<span class="oh-mk-edge oh-end" style="left:' + ((+String(M.d).slice(0, 4) - y0) / span * 100).toFixed(2) + '%">Dissolved ' + esc(String(M.d).slice(0, 4)) + "</span>" : "") +
            dots.join("") + '<div class="oh-mk-axis">' + dec.map(function (y) { return '<span style="left:' + ((y - y0) / span * 100).toFixed(2) + '%">' + y + "s</span>"; }).join("") + "</div></div>" +
            '<ol class="oh-mk-list">' + M.t.map(function (t) { return "<li><span>" + (t[0] || "—") + '</span><a href="' + esc(tlink(t[1])) + '">' + esc(t[2]) + "</a></li>"; }).join("") + "</ol>" +
            "<p><small>Each type at the year of its first flight, from Wikidata.</small></p>");
        }
        if (M.h.length) block("oh-mk-hist", "Company history", "<ul>" + M.h.map(function (h) {
          var nm = h[2] ? '<a href="' + esc(link(h[2])) + '">' + esc(h[1]) + "</a>" : esc(h[1]);
          return "<li><b>" + esc(h[0]) + "</b> " + nm + (h[3] || h[4] ? " <small>(" + (h[3] || "…") + "–" + (h[4] || "") + ")</small>" : "") + "</li>"; }).join("") +
          '</ul><p><small>Mergers, successors and parent companies as recorded in <a href="https://www.wikidata.org/">Wikidata</a> (CC0).</small></p>');
      }
      if (us && D.museums[us]) {
        feat("quiz.json").catch(function () { return []; }).then(function (Q) {
          var nm = {}; Q.forEach(function (t) { nm[t.s] = t.n; });
          block("oh-see", "Aircraft here", "<ul>" + D.museums[us].map(function (s) { return '<li><a href="' + esc(tlink(s)) + '">' + esc(nm[s] || s.replace(/-/g, " ")) + "</a></li>"; }).join("") +
            "</ul><p><small>Aircraft in the hangar recorded in Wikidata as preserved here. The museum's own list is the full one.</small></p>");
        });
      }
    }).catch(function () {});
  })();

  // ---------------------------------------------------------------- 13. live: what's flying right now (.oh-flying) and spotter mode (.oh-spotter)
  // Both ask the site's own flight map service (the same one the live map uses, fed by adsb.lol and the OpenSky Network).
  function flights(lat, lon, dist) {
    return fetch("__w/flight_map/flights?lat=" + lat.toFixed(3) + "&lon=" + lon.toFixed(3) + "&dist=" + Math.round(dist), { headers: { Accept: "application/json" } })
      .then(function (r) { return r.json(); }).then(function (j) { if (!j || !j.ok) throw new Error((j && j.error) || "no answer"); return j.ac || []; });
  }
  function mapAt(lat, lon, z, hex) { return plink("air-traffic", "at=" + lat.toFixed(3) + "," + lon.toFixed(3) + "," + z + (hex ? "&f=" + hex : "")); }
  (function () {
    var box = document.querySelector(".oh-flying"); if (!box) return;
    var SKIES = [["New York", 40.7, -73.9], ["Chicago", 41.9, -87.9], ["Atlanta", 33.6, -84.4], ["Dallas", 32.9, -97], ["Los Angeles", 34, -118.2], ["Denver", 39.8, -104.7],
      ["Miami", 25.8, -80.3], ["Toronto", 43.7, -79.6], ["London", 51.5, -.4], ["Paris", 49, 2.5], ["Frankfurt", 50.1, 8.6], ["Amsterdam", 52.3, 4.8], ["Madrid", 40.5, -3.6],
      ["Istanbul", 41.2, 28.8], ["Dubai", 25.2, 55.3], ["Delhi", 28.5, 77.1], ["Singapore", 1.35, 103.9], ["Tokyo", 35.6, 139.8], ["Sydney", -33.9, 151.2], ["São Paulo", -23.5, -46.6]];
    var want = new URLSearchParams(location.search).get("type") || "", cat = "All";
    box.innerHTML = '<div class="oh-fl-head"><p class="oh-fl-status" aria-live="polite">Starting…</p><button type="button" class="oh-fl-again" hidden>Look again</button></div>' +
      '<div class="oh-fl-prog"><i></i></div><div class="oh-fl-pin"></div><div class="oh-fl-chips" role="group" aria-label="Show"></div><ol class="oh-fl-list"></ol>';
    var status = box.querySelector(".oh-fl-status"), bar = box.querySelector(".oh-fl-prog i"), list = box.querySelector(".oh-fl-list"), chips = box.querySelector(".oh-fl-chips"), pin = box.querySelector(".oh-fl-pin"), again = box.querySelector(".oh-fl-again");
    var LIVE = {}, seen = {}, done = 0, busy = false;
    function tally() {
      var by = {}, n = 0, known = 0;
      Object.keys(seen).forEach(function (h) { var a = seen[h]; n++; var T = LIVE[a.t]; if (!T) return; known++; var b = by[T[0]] = by[T[0]] || { s: T[0], n: T[1], c: T[2], k: 0, ex: a }; b.k++; if ((a.al || 0) > (b.ex.al || 0)) b.ex = a; });
      var rows = Object.keys(by).map(function (k) { return by[k]; }).sort(function (a, b) { return b.k - a.k; });
      status.textContent = (busy ? "Counting… " : "") + fmtN(n) + " aircraft in the air over " + done + " of " + SKIES.length + " busy skies; " + fmtN(known) + " of them are types in the hangar.";
      var cats = ["All"].concat(Object.keys(rows.reduce(function (o, r) { o[r.c] = 1; return o; }, {})).sort());
      chips.innerHTML = cats.map(function (c) { return '<button type="button" aria-pressed="' + (c === cat) + '">' + esc(c) + "</button>"; }).join("");
      var max = rows.length ? rows[0].k : 1;
      function row(r, i) {
        return '<li><span class="oh-fl-rank">' + (i + 1) + '</span><a href="' + esc(tlink(r.s)) + '">' + esc(r.n) + '</a><span class="oh-fl-n">' + fmtN(r.k) + '</span><span class="oh-fl-bar"><i style="width:' + (r.k / max * 100).toFixed(1) + '%"></i></span>' +
          '<a class="oh-fl-watch" href="' + esc(mapAt(r.ex.la, r.ex.lo, 8, r.ex.h)) + '">Watch one' + (r.ex.cs ? " (" + esc(r.ex.cs.trim()) + ")" : "") + "</a></li>";
      }
      list.innerHTML = rows.filter(function (r) { return cat === "All" || r.c === cat; }).slice(0, 60).map(row).join("");
      if (want) {
        var r = by[want], nm = r ? r.n : (Object.keys(LIVE).map(function (k) { return LIVE[k]; }).filter(function (x) { return x[0] === want; })[0] || [])[1] || "this type";
        pin.innerHTML = '<p class="oh-fl-you">' + (r ? "<strong>" + fmtN(r.k) + "</strong> " + esc(nm) + (r.k === 1 ? " is" : "s are") + ' flying in these skies right now. <a href="' + esc(mapAt(r.ex.la, r.ex.lo, 8, r.ex.h)) + '">Follow one on the live map</a>.'
          : (busy ? "Looking for the " + esc(nm) + "…" : "No " + esc(nm) + " spotted in these skies right now. Only aircraft broadcasting ADS-B over the sampled areas are counted.")) + "</p>";
      }
    }
    chips.addEventListener("click", function (e) { var b = e.target.closest("button"); if (!b) return; cat = b.textContent; tally(); });
    function sweep() {
      seen = {}; done = 0; busy = true; again.hidden = true; var k = 0;
      (function next() {
        if (k >= SKIES.length) { busy = false; tally(); again.hidden = false; bar.style.width = "100%"; return; }
        var s = SKIES[k++];
        flights(s[1], s[2], 250).then(function (ac) { ac.forEach(function (a) { if (!a.g && a.t) seen[a.h] = a; }); }).catch(function () {}).then(function () {
          done++; bar.style.width = (done / SKIES.length * 100) + "%"; tally(); setTimeout(next, 400);
        });
      })();
    }
    again.addEventListener("click", sweep);
    feat("live.json").then(function (L) { LIVE = L; sweep(); }).catch(function () { status.textContent = "The type list didn’t load. Please refresh the page."; });
  })();
  (function () {
    var box = document.querySelector(".oh-spotter"); if (!box) return;
    box.innerHTML = '<div class="oh-sp-bar"><button type="button" class="btn oh-sp-me">Use my location</button><label class="oh-sp-q"><span>or an airport</span><input type="search" list="oh-sp-list" placeholder="Code, name or city: ORD, Heathrow, Denver" autocomplete="off"></label><datalist id="oh-sp-list"></datalist></div>' +
      '<p class="oh-sp-status" aria-live="polite">Pick a place to see what’s flying over it.</p><ol class="oh-sp-list"></ol><p class="oh-sp-map"></p>';
    var me = box.querySelector(".oh-sp-me"), inp = box.querySelector("input"), dl = box.querySelector("datalist"), status = box.querySelector(".oh-sp-status"), list = box.querySelector(".oh-sp-list"), mapP = box.querySelector(".oh-sp-map");
    var LIVE = {}, SP = [], here = null, timer = null;
    Promise.all([feat("live.json"), feat("spots.json")]).then(function (r) {
      LIVE = r[0]; SP = r[1];
      dl.innerHTML = SP.filter(function (a) { return a[7] === "L"; }).map(function (a) { return '<option value="' + esc(a[1] + " · " + a[2] + (a[3] ? ", " + a[3] : "")) + '">'; }).join("");
      var q = new URLSearchParams(location.search).get("at");
      if (q) { var v = q.split(",").map(Number); if (isFinite(v[0]) && isFinite(v[1])) go(v[0], v[1], "the chosen spot"); }
    }).catch(function () {});
    function km(a, b, c, d) { var R = 6371, x = (c - a) * Math.PI / 180, y = (d - b) * Math.PI / 180, s = Math.sin(x / 2) * Math.sin(x / 2) + Math.cos(a * Math.PI / 180) * Math.cos(c * Math.PI / 180) * Math.sin(y / 2) * Math.sin(y / 2); return 2 * R * Math.asin(Math.sqrt(s)); }
    function find(v) {
      v = v.trim().toLowerCase(); if (!v) return null; var code = v.split(" · ")[0];
      return SP.filter(function (a) { return a[1].toLowerCase() === code || a[0].toLowerCase() === code; })[0] ||
        SP.filter(function (a) { return (a[2] + " " + a[3]).toLowerCase().indexOf(v) >= 0; }).sort(function (a, b) { return (a[7] === "L" ? 0 : 1) - (b[7] === "L" ? 0 : 1); })[0];
    }
    inp.addEventListener("change", function () { var a = find(inp.value); if (a) go(a[5], a[6], a[2] + " (" + a[1] + ")"); else status.textContent = "No airport matched “" + inp.value + "”. Try its three-letter code."; });
    inp.addEventListener("keydown", function (e) { if (e.key === "Enter") { e.preventDefault(); inp.dispatchEvent(new Event("change")); } });
    me.addEventListener("click", function () {
      if (!navigator.geolocation) { status.textContent = "This browser can’t share a location. Choose an airport instead."; return; }
      status.textContent = "Asking your browser where you are…";
      navigator.geolocation.getCurrentPosition(function (p) { go(p.coords.latitude, p.coords.longitude, "you"); },
        function () { status.textContent = "Location wasn’t shared. Choose an airport instead."; }, { enableHighAccuracy: false, timeout: 15000, maximumAge: 300000 });
    });
    function go(lat, lon, label) { here = { lat: lat, lon: lon, label: label }; clearTimeout(timer); load(); }
    function load() {
      if (!here) return;
      if (document.hidden) { timer = setTimeout(load, 20000); return; }
      status.textContent = "Looking at the sky over " + here.label + "…";
      flights(here.lat, here.lon, 40).then(function (ac) {
        var rows = ac.filter(function (a) { return !a.g && a.la != null; }).map(function (a) { a.d = km(here.lat, here.lon, a.la, a.lo); return a; }).filter(function (a) { return a.d <= 75; }).sort(function (a, b) { return a.d - b.d; }).slice(0, 40);
        status.textContent = rows.length ? rows.length + " aircraft within 75 km of " + here.label + ", nearest first. Updates every 20 seconds." : "Nothing broadcasting within 75 km of " + here.label + " right now. Try a busier airport.";
        list.innerHTML = rows.map(function (a) {
          var T = LIVE[a.t], ty = T ? '<a href="' + esc(tlink(T[0])) + '">' + esc(T[1]) + "</a>" : esc(a.t || "Type not broadcast");
          var alt = a.al ? fmtN(Math.round(a.al / 100) * 100) + " ft" : "";
          return '<li><span class="oh-sp-d">' + a.d.toFixed(a.d < 10 ? 1 : 0) + ' km</span><div><strong>' + ty + "</strong><small>" + esc([(a.cs || "").trim(), a.r, alt, a.gs ? Math.round(a.gs) + " kn" : ""].filter(Boolean).join(" · ")) +
            '</small></div><a href="' + esc(mapAt(a.la, a.lo, 10, a.h)) + '" aria-label="Follow on the map">Map</a></li>';
        }).join("");
        mapP.innerHTML = '<a class="btn" href="' + esc(mapAt(here.lat, here.lon, 9)) + '">Open the live map here</a>';
      }).catch(function () { status.textContent = "The flight service didn’t answer. It will try again shortly."; }).then(function () { timer = setTimeout(load, 20000); });
    }
  })();
})();
