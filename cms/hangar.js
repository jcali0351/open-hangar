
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
    function card(a) {
      var codes = [a[0], a[8]].filter(Boolean).join(" · ");
      var rw = a[10] ? fmt(a[10]) + " ft (" + Math.round(a[10] * 0.3048).toLocaleString("en-US") + " m)" + (a[11] ? ", " + a[11] : "") : "";
      return '<article class="oh-ap-item"><p class="oh-ap-kind">' + esc(KIND[a[1]]) + (a[9] ? " · scheduled flights" : "") + "</p><h3>" + esc(a[2]) + "</h3>" +
        '<p class="oh-ap-where">' + esc([a[6], a[7]].filter(Boolean).join(", ")) + (codes ? ' <span class="oh-ap-codes">' + esc(codes) + "</span>" : "") + "</p><dl>" +
        (rw ? "<div><dt>Longest runway</dt><dd>" + esc(rw) + "</dd></div>" : "") + (a[12] ? "<div><dt>Runways</dt><dd>" + esc(a[12]) + "</dd></div>" : "") +
        (a[5] !== "" ? "<div><dt>Elevation</dt><dd>" + fmt(a[5]) + " ft (" + Math.round(a[5] * 0.3048).toLocaleString("en-US") + " m)</dd></div>" : "") + "</dl>" +
        '<p class="oh-ap-links"><a href="' + esc(link("air-traffic")) + "?at=" + a[3] + "," + a[4] + ',10">Watch the traffic here</a> · ' +
        '<a href="https://www.openstreetmap.org/?mlat=' + a[3] + "&mlon=" + a[4] + "#map=13/" + a[3] + "/" + a[4] + '" target="_blank" rel="noopener">Map</a>' +
        (a[13] ? ' · <a href="' + esc(a[13]) + '" target="_blank" rel="noopener">Wikipedia</a>' : "") +
        ' · <a href="https://ourairports.com/airports/' + encodeURIComponent(a[0]) + '/" target="_blank" rel="noopener">OurAirports</a></p></article>';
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
})();
