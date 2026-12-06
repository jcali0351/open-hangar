/* ===================== OPEN HANGAR · the aircraft shop (between the OH-SHOP markers in site.js; Worker /store/*, tools/shop-worker) =====================
   Ported from the Only Trains shop. Every design is drawn from an aircraft type's own data by the artwork module (shop/art.js, built
   from tools/store/art.src.js and loaded only where it is needed); Printful prints and ships each piece to order and Stripe
   takes the payment.
   .ohs-shop        shop.html: the catalogue (product, style and kind filters, search), most famous aircraft first
   .ohs-product     product.html?b=<aircraft key>&p=<product>&s=<style>: mockups, styles, colours, sizes, the print file,
                    the aircraft's other products, and any other aircraft
   .ohs-cart        cart.html: the cart (this browser), delivery address, Printful's shipping options, Stripe Checkout
   .ohs-order       order.html?o=&t=: an order's progress and tracking
   .ohs-shop-admin  shop-admin.html: orders, retry, confirm drafts, register the Printful webhook (moderator key)
   Also a floating cart button and "Shop this aircraft" on the aircraft type pages the catalogue links to. */
(function () {
  "use strict";
  var WALL = "https://openhangar-shop.jcali0351.workers.dev";
  var $ = function (s, r) { return (r || document).querySelector(s); };
  function esc(s) { return String(s == null ? "" : s).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); }
  function el(tag, attrs, html) { var e = document.createElement(tag); for (var k in attrs || {}) e.setAttribute(k, attrs[k]); if (html != null) e.innerHTML = html; return e; }
  function money(c) { return "$" + (c / 100).toFixed(2).replace(/\.00$/, ""); }
  function money2(c) { return "$" + (c / 100).toFixed(2); }
  function getJSON(p) { return fetch(ROOT + p).then(function (r) { if (!r.ok) throw new Error(p + " " + r.status); return r.json(); }); }
  var ROOT = (function () { var s = [].filter.call(document.scripts, function (x) { return /site\.js(\?|$)/.test(x.src); })[0]; return s ? s.src.replace(/site\.js(\?.*)?$/, "") : ""; })();
  var artP = null;
  function art() {
    if (window.OHART) return Promise.resolve(window.OHART);
    if (!artP) artP = new Promise(function (ok, no) { var s = el("script", { src: ROOT + "shop/art.js" }); s.onload = function () { ok(window.OHART); }; s.onerror = no; document.head.appendChild(s); });
    return artP;
  }
  var dataP = null;
  function data() { if (!dataP) dataP = Promise.all([getJSON("shop/catalog.json"), getJSON("shop/products.json"), art()]).then(function (a) { var by = {}; a[0].forEach(function (c) { by[c[0]] = c; }); return { cat: a[0], by: by, products: a[1], art: a[2] }; }); return dataP; }

  // the photo line art of a design (tools/store/photo_trace.py), from the repository; previews wait for it
  var TRACE = "https://raw.githubusercontent.com/jcali0351/open-hangar/main/data/site/store/trace/", trP = {};
  function loadTrace(key) {
    if (!key || key === "logo") return Promise.resolve(null);
    if (!trP[key]) trP[key] = Promise.all([art(), fetch(TRACE + String(key).replace(/[^A-Za-z0-9_-]/g, "_") + ".json.gz").then(function (r) { return r.ok ? new Response(r.body.pipeThrough(new DecompressionStream("gzip"))).json() : null; }).catch(function () { return null; })])
      .then(function (a) { if (a[1]) a[0].traces[key] = a[1]; return a[1]; });
    return trP[key];
  }
  function loadTraces(keys) { return Promise.all(keys.map(loadTrace)); }
  var cfgP = null;
  function config() { if (!cfgP) cfgP = fetch(WALL + "/store/config").then(function (r) { return r.json(); }).catch(function () { return { open: false }; }); return cfgP; }

  var KIND_LABEL = { tee: "T-shirts", hoodie: "Hoodies", mug: "Mugs", "mug-black": "Black mugs", ornament: "Ornaments", sticker: "Stickers", magnet: "Magnets", poster: "Posters", framed: "Framed posters", canvas: "Canvas prints", puzzle: "Puzzles", calendar: "2027 calendar" };
  var STYLE_LABEL = { blueprint: "Blueprint", line: "Line drawing", badge: "Badge" };
  var FORM_GROUPS = [["", "Every kind"], ["airliner", "Airliners"], ["military", "Military jets"], ["historic", "Historic and warbirds"], ["heli", "Helicopters"], ["ga", "General aviation"], ["business", "Business and utility"], ["transport", "Military transport"], ["experimental", "Experimental and unmanned"]];
  function inGroup(c, g) { return !g || c[10] === g; }
  // a catalogue row: [key, name, form, year, flags, top speed, maker, country, page, role, category, length, wingspan]
  function planeOf(c) { return { key: c[0], name: c[1], form: c[2], year: c[3], flags: c[4], speed: c[5], maker: c[6], country: c[7], page: c[8], role: c[9], cat: c[10], len: c[11], span: c[12] }; }
  function where(c) { return [c[6], c[7]].filter(Boolean).join(", "); }
  function prod(D, id) { return D.products.filter(function (p) { return p.id === id; })[0]; }
  function fromPrice(p) { var all = p.colors ? [].concat.apply([], p.colors.map(function (c) { return c.sizes; })) : p.variants; return Math.min.apply(null, all.map(function (v) { return v[2]; })); }

  // ------------------------------------------------------------------ the artwork and the mockups
  function uri(svg) { return "data:image/svg+xml;base64," + btoa(unescape(encodeURIComponent(svg))); }
  function shapeOf(p) { return p.art || p.kind; }
  function designFor(A, b, p, style, hex, shape) { return A.design({ b: b, kind: shape || shapeOf(p), style: style, bg: hex, dark: !!p.dark }); }
  function shade(hex, k) { var v = parseInt(hex.slice(1), 16), f = function (x) { return Math.max(0, Math.min(255, Math.round(x * k))); }; return "rgb(" + f(v >> 16) + "," + f((v >> 8) & 255) + "," + f(v & 255) + ")"; }
  var FRAME = { Black: "#16181b", White: "#f3f3f1", "Red oak": "#9a5f34" };
  function mockup(A, b, p, style, opt) {
    opt = opt || {};
    var hex = opt.hex || (p.colors ? p.colors[0].hex : null), d = designFor(A, b, p, style, hex, p.kind === "calendar" ? "cover" : null), img = uri(d.svg), id = "m" + Math.random().toString(36).slice(2, 8);
    if (p.kind === "shirt") {
      return '<svg viewBox="0 0 1000 1080" class="ohs-mk" role="img" aria-label="T-shirt mockup"><defs><linearGradient id="' + id + '" x1="0" x2="1"><stop offset="0" stop-color="#000" stop-opacity=".18"/><stop offset=".25" stop-color="#000" stop-opacity="0"/><stop offset=".75" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".18"/></linearGradient></defs>' +
        '<path d="M330 50 Q500 120 670 50 L900 160 Q950 190 955 240 L900 420 L790 380 L790 1040 Q500 1065 210 1040 L210 380 L100 420 L45 240 Q50 190 100 160 Z" fill="' + hex + '" stroke="' + shade(hex, .8) + '" stroke-width="4"/>' +
        '<path d="M330 50 Q500 120 670 50 L900 160 Q950 190 955 240 L900 420 L790 380 L790 1040 Q500 1065 210 1040 L210 380 L100 420 L45 240 Q50 190 100 160 Z" fill="url(#' + id + ')"/>' +
        '<path d="M345 58 Q500 150 655 58" fill="none" stroke="' + shade(hex, .75) + '" stroke-width="12"/><image href="' + img + '" x="320" y="215" width="360" height="480"/></svg>';
    }
    if (p.kind === "mug") {
      var body = p.dark ? "#141414" : "#ffffff", back = opt.back;
      return '<svg viewBox="0 0 1000 760" class="ohs-mk" role="img" aria-label="Mug mockup"><rect width="1000" height="760" fill="#EEF1F4"/><ellipse cx="450" cy="700" rx="330" ry="26" fill="#000" opacity=".12"/>' +
        '<path d="M760 250 C 930 250 930 560 760 560" fill="none" stroke="' + body + '" stroke-width="64"/><path d="M760 250 C 930 250 930 560 760 560" fill="none" stroke="#000" stroke-opacity=".12" stroke-width="66"/>' +
        '<rect x="140" y="110" width="640" height="590" rx="34" fill="' + body + '" stroke="#C9CFD6" stroke-width="3"/>' +
        '<svg x="150" y="190" width="620" height="430" viewBox="' + (back ? 1350 : 0) + ' 0 1350 1050" preserveAspectRatio="xMidYMid slice"><image href="' + img + '" width="2700" height="1050"/></svg>' +
        '<rect x="140" y="110" width="640" height="590" rx="34" fill="url(#' + id + ')"/><defs><linearGradient id="' + id + '" x1="0" x2="1"><stop offset="0" stop-color="#000" stop-opacity=".16"/><stop offset=".2" stop-color="#fff" stop-opacity=".18"/><stop offset=".55" stop-color="#fff" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".2"/></linearGradient></defs></svg>';
    }
    if (p.kind === "magnet") {
      return '<svg viewBox="0 0 1000 1000" class="ohs-mk" role="img" aria-label="Magnet mockup"><defs><linearGradient id="' + id + '" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#F7F8FA"/><stop offset="1" stop-color="#DCE1E7"/></linearGradient><filter id="' + id + 'f"><feDropShadow dx="10" dy="16" stdDeviation="14" flood-opacity=".28"/></filter></defs>' +
        '<rect width="1000" height="1000" fill="url(#' + id + ')"/><rect x="40" y="0" width="14" height="1000" fill="#C9CFD6"/><image href="' + img + '" x="170" y="170" width="660" height="660" filter="url(#' + id + 'f)"/></svg>';
    }
    if (p.kind === "hoodie") {
      var hp = "M300 70 Q330 20 500 20 Q670 20 700 70 L920 180 Q960 205 965 250 L915 640 L815 615 L805 1050 Q500 1075 195 1050 L185 615 L85 640 L35 250 Q40 205 80 180 Z";
      return '<svg viewBox="0 0 1000 1090" class="ohs-mk" role="img" aria-label="Hoodie mockup"><defs><linearGradient id="' + id + '" x1="0" x2="1"><stop offset="0" stop-color="#000" stop-opacity=".2"/><stop offset=".25" stop-color="#000" stop-opacity="0"/><stop offset=".75" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".2"/></linearGradient></defs>' +
        '<path d="' + hp + '" fill="' + hex + '" stroke="' + shade(hex, .8) + '" stroke-width="4"/><path d="' + hp + '" fill="url(#' + id + ')"/>' +
        '<path d="M330 75 Q340 200 500 225 Q660 200 670 75 Q640 40 500 40 Q360 40 330 75 Z" fill="' + shade(hex, .82) + '"/><path d="M430 215 L430 330 M570 215 L570 330" stroke="' + shade(hex, 1.6) + '" stroke-width="5" opacity=".7"/>' +
        '<path d="M330 800 L670 800 L700 960 L300 960 Z" fill="none" stroke="' + shade(hex, .75) + '" stroke-width="5"/>' +
        '<image href="' + img + '" x="345" y="300" width="310" height="413"/></svg>';
    }
    if (p.kind === "ornament") {
      return '<svg viewBox="0 0 1000 1000" class="ohs-mk" role="img" aria-label="Ornament mockup"><defs><radialGradient id="' + id + '" cx=".5" cy=".4" r=".75"><stop offset="0" stop-color="#2A4A3A"/><stop offset="1" stop-color="#0F2219"/></radialGradient><radialGradient id="' + id + 'g" cx=".35" cy=".3" r=".7"><stop offset="0" stop-color="#fff" stop-opacity=".45"/><stop offset=".5" stop-color="#fff" stop-opacity="0"/></radialGradient><filter id="' + id + 'f"><feDropShadow dx="0" dy="14" stdDeviation="16" flood-opacity=".45"/></filter></defs>' +
        '<rect width="1000" height="1000" fill="url(#' + id + ')"/>' + [[130, 160, 14], [860, 230, 10], [780, 820, 16], [190, 790, 11], [900, 560, 8], [90, 480, 9]].map(function (c) { return '<circle cx="' + c[0] + '" cy="' + c[1] + '" r="' + c[2] * 3 + '" fill="#F2C46A" opacity=".18"/>'; }).join("") +
        '<path d="M500 40 L500 175" stroke="#D9A21B" stroke-width="8"/><path d="M470 95 Q500 60 530 95 Q500 130 470 95 Z" fill="none" stroke="#D9A21B" stroke-width="7"/>' +
        '<rect x="462" y="170" width="76" height="40" rx="8" fill="#C9A24A"/><circle cx="500" cy="530" r="330" fill="#fff" filter="url(#' + id + 'f)"/>' +
        '<image href="' + img + '" x="185" y="215" width="630" height="630"/><circle cx="500" cy="530" r="330" fill="url(#' + id + 'g)"/></svg>';
    }
    if (p.kind === "sticker") {
      return '<svg viewBox="0 0 1000 1000" class="ohs-mk" role="img" aria-label="Sticker mockup"><defs><linearGradient id="' + id + '" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#4A5563"/><stop offset="1" stop-color="#2B323C"/></linearGradient><filter id="' + id + 'f"><feDropShadow dx="0" dy="6" stdDeviation="8" flood-opacity=".4"/></filter></defs>' +
        '<rect width="1000" height="1000" fill="url(#' + id + ')"/><rect x="60" y="60" width="880" height="880" rx="60" fill="none" stroke="#5A6573" stroke-width="3"/>' +
        '<g transform="rotate(-6 500 500)"><circle cx="500" cy="500" r="355" fill="#fff" filter="url(#' + id + 'f)"/><image href="' + img + '" x="160" y="160" width="680" height="680"/></g></svg>';
    }
    if (p.kind === "canvas") {
      return '<svg viewBox="0 0 1000 1100" class="ohs-mk" role="img" aria-label="Canvas mockup"><defs><filter id="' + id + 'f"><feDropShadow dx="14" dy="20" stdDeviation="16" flood-opacity=".35"/></filter></defs><rect width="1000" height="1100" fill="#ECE8E1"/><rect y="985" width="1000" height="115" fill="#C9B89F"/>' +
        '<rect x="200" y="105" width="600" height="800" fill="#ddd" filter="url(#' + id + 'f)"/><image href="' + img + '" x="200" y="105" width="600" height="800" preserveAspectRatio="xMidYMid slice"/>' +
        '<path d="M800 105 L826 118 L826 918 L800 905 Z" fill="#000" opacity=".22"/><path d="M200 905 L800 905 L826 918 L226 918 Z" fill="#000" opacity=".3"/></svg>';
    }
    if (p.kind === "puzzle") {
      var pz = ""; for (var px = 1; px < 6; px++) pz += "M" + (110 + px * 130) + " 170 v" + (520 / 4) + " q 22 10 0 24 v 106 q -22 12 0 24 v 106 q 22 10 0 24 v 106";
      for (var py = 1; py < 4; py++) pz += "M110 " + (170 + py * 140) + " h 130 q 10 -22 24 0 h 106 q 12 22 24 0 h 106 q 10 -22 24 0 h 106 q 12 22 24 0 h 106 q 10 -22 24 0 h 106";
      return '<svg viewBox="0 0 1000 900" class="ohs-mk" role="img" aria-label="Jigsaw puzzle mockup"><defs><filter id="' + id + 'f"><feDropShadow dx="0" dy="14" stdDeviation="14" flood-opacity=".3"/></filter></defs><rect width="1000" height="900" fill="#B7926A"/><rect width="1000" height="900" fill="#000" opacity=".06"/>' +
        '<rect x="110" y="170" width="780" height="607" fill="#fff" filter="url(#' + id + 'f)"/><image href="' + img + '" x="110" y="170" width="780" height="607" preserveAspectRatio="xMidYMid slice"/>' +
        '<path d="' + pz + '" fill="none" stroke="#000" stroke-opacity=".28" stroke-width="2.5"/><g transform="translate(760 70) rotate(18)"><path d="M0 0 h50 q8 -18 20 0 h50 v50 q18 8 0 20 v50 h-120 z" fill="#fff" opacity=".92"/></g></svg>';
    }
    if (p.kind === "calendar") {
      var cells = ""; for (var r = 0; r < 5; r++) for (var c = 0; c < 7; c++) cells += '<rect x="' + (225 + c * 79) + '" y="' + (600 + r * 52) + '" width="73" height="46" rx="4" fill="#F3F4F6"/><text x="' + (232 + c * 79) + '" y="' + (618 + r * 52) + '" font-size="14" fill="#6B7783" font-family="sans-serif">' + ((r * 7 + c) % 31 + 1) + "</text>";
      return '<svg viewBox="0 0 1000 1000" class="ohs-mk" role="img" aria-label="Calendar mockup"><defs><filter id="' + id + 'f"><feDropShadow dx="0" dy="16" stdDeviation="16" flood-opacity=".3"/></filter></defs><rect width="1000" height="1000" fill="#E9E6E0"/>' +
        '<circle cx="500" cy="60" r="10" fill="#555"/><path d="M500 60 L330 135 M500 60 L670 135" stroke="#555" stroke-width="3"/>' +
        '<rect x="200" y="130" width="600" height="760" fill="#fff" filter="url(#' + id + 'f)"/><image href="' + img + '" x="215" y="150" width="570" height="443" preserveAspectRatio="xMidYMid slice"/>' +
        [260, 330, 400, 470, 540, 610, 680, 740].map(function (x) { return '<circle cx="' + x + '" cy="138" r="5" fill="#888"/>'; }).join("") +
        '<text x="225" y="586" font-size="0">.</text>' + cells + "</svg>";
    }
    var fr = opt.frame ? FRAME[opt.frame] || FRAME.Black : null;
    return '<svg viewBox="0 0 1000 1100" class="ohs-mk" role="img" aria-label="Poster mockup"><defs><filter id="' + id + 'f"><feDropShadow dx="0" dy="18" stdDeviation="18" flood-opacity=".3"/></filter></defs><rect width="1000" height="1100" fill="#E9E4DA"/><rect y="980" width="1000" height="120" fill="#D8D1C4"/>' +
      (fr ? '<rect x="190" y="90" width="620" height="806" fill="' + fr + '" filter="url(#' + id + 'f)"/><image href="' + img + '" x="222" y="122" width="556" height="742"/><rect x="222" y="122" width="556" height="742" fill="none" stroke="#000" stroke-opacity=".15" stroke-width="2"/>'
        : '<image href="' + img + '" x="215" y="110" width="570" height="760" filter="url(#' + id + 'f)"/>') + "</svg>";
  }

  // ------------------------------------------------------------------ the cart (this browser only)
  function cart() { try { return JSON.parse(localStorage.getItem("oh-cart") || "[]"); } catch (e) { return []; } }
  function saveCart(c) { try { localStorage.setItem("oh-cart", JSON.stringify(c)); } catch (e) {} paintCartButton(); }
  function addToCart(line) {
    var c = cart(), same = c.filter(function (x) { return x.p === line.p && x.v === line.v && x.b === line.b && x.s === line.s; })[0];
    if (same) same.q = Math.min(25, same.q + line.q); else c.push(line);
    saveCart(c);
  }
  // a floating cart button (bottom right) while the cart holds something, so the header's menu keeps its width
  function paintCartButton() {
    if (!document.body) return;
    var a = $(".ohs-cart-btn"), n = cart().reduce(function (s, x) { return s + x.q; }, 0), here = /(^|\/)cart\.html$/.test(location.pathname);
    if (!n || here) { if (a) a.remove(); return; }
    if (!a) { a = el("a", { "class": "ohs-cart-btn", href: "cart.html" }); document.body.appendChild(a); }
    a.innerHTML = '<span aria-hidden="true">🛒</span> Cart <b class="ohs-cart-n">' + n + "</b>";
    a.setAttribute("aria-label", "Your cart, " + n + " item" + (n > 1 ? "s" : ""));
  }
  if (document.body) paintCartButton(); else document.addEventListener("DOMContentLoaded", paintCartButton);
  function toast(t) { var d = el("div", { "class": "ohs-ad-toast", role: "status" }, t); document.body.appendChild(d); setTimeout(function () { d.classList.add("out"); }, 2600); setTimeout(function () { d.remove(); }, 3200); }

  // ------------------------------------------------------------------ shop.html
  function shop(box) {
    var q = new URLSearchParams(location.search);
    var st = { p: q.get("p") || "tee", s: q.get("s") || "", g: q.get("type") || "", q: q.get("q") || "", n: 24 };
    box.innerHTML = '<div class="ohs-sh-hero"><div><p class="ohs-lf-k">The hangar shop</p><h2>Wear the aircraft you love.</h2><p>T-shirts, hoodies, mugs, magnets, stickers, ornaments, posters, canvas prints and jigsaw puzzles of 582 aircraft, from the F-117 and the SR-71 to the 707, the F-14 and the Ju 87, each traced in clean ink lines from a real photograph of that very aircraft, with the photographer credited on every piece. Printed to order and shipped to your door.</p>' +
      '<ul class="ohs-sh-usp"><li>🖨 Printed when you order, nothing sits in a warehouse</li><li>🚚 Ships worldwide in about a week</li><li>📷 Traced from real photographs, in three styles</li></ul></div><div class="ohs-sh-hero-pic"></div></div>' +
      '<p class="ohs-sh-closed" hidden>🚧 The shop opens very soon. Browse and fill your cart; checkout switches on shortly.</p>' +
      '<div class="ohs-sh-bar"><div class="ohs-sh-tabs" role="tablist">' + Object.keys(KIND_LABEL).map(function (k) { return '<button type="button" role="tab" data-p="' + k + '" aria-selected="' + (k === st.p) + '">' + KIND_LABEL[k] + "</button>"; }).join("") + "</div>" +
      '<div class="ohs-sh-f"><input type="search" class="ohs-cw-q ohs-sh-q" placeholder="Search 582 aircraft" value="' + esc(st.q) + '" aria-label="Search aircraft">' +
      '<select class="ohs-sh-s" aria-label="Style"><option value="">Every style</option>' + Object.keys(STYLE_LABEL).map(function (s) { return '<option value="' + s + '"' + (s === st.s ? " selected" : "") + ">" + STYLE_LABEL[s] + "</option>"; }).join("") + "</select>" +
      '<select class="ohs-sh-g" aria-label="Kind of aircraft">' + FORM_GROUPS.map(function (g) { return '<option value="' + g[0] + '"' + (g[0] === st.g ? " selected" : "") + ">" + g[1] + "</option>"; }).join("") + "</select></div></div>" +
      '<p class="ohs-small ohs-sh-n"></p><div class="ohs-sh-grid"><p class="ohs-small">Loading the shop…</p></div><p class="ohs-sh-more-p"><button type="button" class="ohs-fan-cancel ohs-sh-more" hidden>Show more</button></p>' +
      '<section class="ohs-sh-faq"><h2>Good to know</h2><dl><dt>How long does it take?</dt><dd>Each piece is printed just for you, usually within 2 to 7 working days, then shipped. You\'ll get the tracking number by email.</dd>' +
      "<dt>Where do you ship?</dt><dd>Almost everywhere. You'll see the shipping options and prices for your address before you pay.</dd>" +
      "<dt>What if something's wrong?</dt><dd>If your item arrives damaged or misprinted, email us a photo within 30 days and we'll replace it free. Because everything is made to order, we can't take returns for a change of mind or a wrong size, so check the size chart first.</dd>" +
      "<dt>Who makes them?</dt><dd>Our print partner Printful prints, packs and ships every order from its own facilities in the U.S., Europe and elsewhere. Payments are handled by Stripe: we never see your card.</dd></dl></section>";
    config().then(function (c) { $(".ohs-sh-closed", box).hidden = !!c.open; });
    data().then(function (D) {
      var hero = D.cat[0]; loadTrace(hero[0]).then(function () { $(".ohs-sh-hero-pic", box).innerHTML = mockup(D.art, planeOf(hero), prod(D, "tee"), "badge", { hex: "#0c0c0c" }); });
      function list() {
        var words = st.q.toLowerCase().split(/\s+/).filter(Boolean);
        return D.cat.filter(function (c) { if (!inGroup(c, st.g)) return false; var t = (c[1] + " " + c[6] + " " + c[7] + " " + c[9]).toLowerCase(); return words.every(function (w) { return t.indexOf(w) >= 0; }); });
      }
      function paint(reset) {
        var p = prod(D, st.p), rows = list(), grid = $(".ohs-sh-grid", box);
        if (reset) { st.n = 24; grid.innerHTML = ""; }
        var start = grid.children.length;
        $(".ohs-sh-n", box).textContent = rows.length.toLocaleString("en-US") + " aircraft · " + KIND_LABEL[st.p] + " from " + money(fromPrice(p));
        rows.slice(start, st.n).forEach(function (c, i) {
          var allowed = p.styles || ["badge", "blueprint", "line"], style = st.s && allowed.indexOf(st.s) >= 0 ? st.s : allowed[(start + i) % allowed.length], col = p.colors ? p.colors[[0, 1, p.colors.length - 2][(start + i) % 3]] : null;
          var href = "product.html?b=" + encodeURIComponent(c[0]) + "&p=" + p.id + "&s=" + style + (col ? "&c=" + encodeURIComponent(col.name) : "");
          var a = el("a", { "class": "ohs-sh-card", href: href }, '<div class="ohs-sh-pic"></div><b>' + esc(c[1]) + "</b><small>" + esc(where(c)) + "</small><span>" + money(fromPrice(p)) + "</span>");
          grid.appendChild(a);
          // draw as it scrolls into view
          lazy($(".ohs-sh-pic", a), function (host) { loadTrace(c[0]).then(function () { host.innerHTML = mockup(D.art, planeOf(c), p, style, { hex: col && col.hex, frame: p.framed ? "Black" : null }); }); });
        });
        if (!rows.length) grid.innerHTML = '<p class="ohs-fan-empty"><b>No aircraft match.</b> Try another search or kind.</p>';
        $(".ohs-sh-more", box).hidden = st.n >= rows.length;
        var u = new URLSearchParams(); if (st.p !== "tee") u.set("p", st.p); if (st.s) u.set("s", st.s); if (st.g) u.set("type", st.g); if (st.q) u.set("q", st.q);
        history.replaceState(null, "", location.pathname + (u.toString() ? "?" + u : ""));
      }
      box.addEventListener("click", function (e) {
        var t = e.target.closest(".ohs-sh-tabs button");
        if (t) { st.p = t.getAttribute("data-p"); [].forEach.call(box.querySelectorAll(".ohs-sh-tabs button"), function (b) { b.setAttribute("aria-selected", b === t); }); paint(true); }
        if (e.target.closest(".ohs-sh-more")) { st.n += 24; paint(false); }
      });
      var tmr; $(".ohs-sh-q", box).addEventListener("input", function (e) { clearTimeout(tmr); tmr = setTimeout(function () { st.q = e.target.value.trim(); paint(true); }, 200); });
      $(".ohs-sh-s", box).addEventListener("change", function (e) { st.s = e.target.value; paint(true); });
      $(".ohs-sh-g", box).addEventListener("change", function (e) { st.g = e.target.value; paint(true); });
      paint(true);
    }).catch(function () { $(".ohs-sh-grid", box).innerHTML = "<p>The shop couldn't load. Try again in a minute.</p>"; });
  }
  var io = window.IntersectionObserver ? new IntersectionObserver(function (es) { es.forEach(function (e) { if (e.isIntersecting) { io.unobserve(e.target); e.target._draw(e.target); } }); }, { rootMargin: "300px" }) : null;
  function lazy(host, fn) { if (!io) return fn(host); host._draw = fn; io.observe(host); }

  // ------------------------------------------------------------------ product.html
  // an aircraft in the shop's catalogue (the same rows the Worker draws the print files from)
  function resolve(D, key) { var c = D.by[key]; return c ? Promise.resolve(planeOf(c)) : Promise.reject(new Error("unknown")); }
  function product(box) {
    var q = new URLSearchParams(location.search), key = q.get("b") || "";
    box.innerHTML = '<p class="ohs-small">Loading…</p>';
    data().then(function (D) {
      return resolve(D, key).then(function (b) { var cal = D.products.filter(function (p) { return p.calendar; })[0]; return loadTraces([b.key].concat(cal ? cal.calendar : [])).then(function () { if (b.key !== "logo" && !D.art.traces[b.key]) throw new Error("no photo"); return [D, b]; }); });
    }).then(function (a) {
      var D = a[0], b = a[1], st = { p: prod(D, q.get("p")) ? q.get("p") : "tee", s: STYLE_LABEL[q.get("s")] ? q.get("s") : "badge", c: q.get("c") || "", v: 0, qty: 1, view: 0 };
      document.title = b.name + " gifts: shirts, mugs, posters and more | Open Hangar";
      var h1 = document.querySelector("main h1"); if (h1) h1.textContent = b.name;
      box.innerHTML = '<p class="ohs-back"><a href="shop.html">← The hangar shop</a>' + (b.page ? ' · <a href="' + esc(b.page) + '">About the ' + esc(b.name) + "</a>" : "") + "</p>" +
        '<div class="ohs-pd"><div class="ohs-pd-view"><div class="ohs-pd-main"></div><div class="ohs-pd-thumbs"></div></div><div class="ohs-pd-buy">' +
        '<p class="ohs-lf-k ohs-pd-kind"></p><h2 class="ohs-pd-h"></h2><p class="ohs-pd-sub"></p><p class="ohs-pd-price"></p>' +
        '<div class="ohs-pd-tabs" role="tablist" aria-label="Product">' + Object.keys(KIND_LABEL).map(function (k) { return '<button type="button" data-p="' + k + '">' + KIND_LABEL[k].replace(/s$/, "") + "</button>"; }).join("") + "</div>" +
        '<fieldset class="ohs-pd-styles"><legend>Style</legend><div></div></fieldset><fieldset class="ohs-pd-colors"><legend>Colour: <span></span></legend><div></div></fieldset>' +
        '<label class="ohs-pd-var"><span>Size</span><select></select></label><p class="ohs-small ohs-pd-sizes"></p>' +
        '<div class="ohs-pd-row"><label class="ohs-pd-qty">Quantity <input type="number" min="1" max="25" value="1"></label><button type="button" class="ohs-fan-post ohs-pd-add">Add to cart</button></div>' +
        '<p class="ohs-pd-msg" role="status"></p><div class="ohs-pd-blurb"></div>' +
        '<ul class="ohs-pd-facts"></ul><p class="ohs-small"><a class="ohs-pd-file" target="_blank" rel="noopener">See the print file</a> · Traced from a real photograph by Open Hangar. Printed and shipped to order by Printful, usually within 2 to 7 working days.</p></div></div>' +
        '<section><h2>More for the ' + esc(b.name) + '</h2><div class="ohs-sh-grid ohs-pd-more"></div></section>' +
        '<section class="ohs-pd-other"><h2>Another aircraft?</h2><input type="search" class="ohs-cw-q ohs-pd-q" placeholder="Search 582 aircraft" aria-label="Search aircraft"><div class="ohs-pd-res"></div></section>';
      var A = D.art;
      function P() { return prod(D, st.p); }
      function variants() { var p = P(); if (p.colors) { var col = p.colors.filter(function (x) { return x.name === st.c; })[0] || p.colors[0]; st.c = col.name; return col.sizes; } return p.variants; }
      function cur() { var vs = variants(); return vs.filter(function (v) { return v[0] === st.v; })[0] || vs.filter(function (v) { return v[1] === "M"; })[0] || vs[0]; }
      function hex() { var p = P(); return p.colors ? (p.colors.filter(function (x) { return x.name === st.c; })[0] || p.colors[0]).hex : null; }
      function frameOf(v) { var m = /(Black|White|Red oak) frame/.exec(v[1]); return m ? m[1] : "Black"; }
      function styles() { var p = P(); return p.styles || A.STYLES; }
      function paint() {
        var p = P(), v = cur(); st.v = v[0];
        if (styles().indexOf(st.s) < 0) st.s = styles()[0];
        [].forEach.call(box.querySelectorAll(".ohs-pd-tabs button"), function (t) { t.setAttribute("aria-selected", t.getAttribute("data-p") === st.p); });
        $(".ohs-pd-kind", box).textContent = p.name;
        $(".ohs-pd-h", box).textContent = b.name;
        $(".ohs-pd-sub", box).textContent = [STYLE_LABEL[st.s], A.kind(b), b.year ? "first flew " + b.year : ""].filter(Boolean).join(" · ");
        $(".ohs-pd-price", box).textContent = money2(v[2]);
        $(".ohs-pd-styles div", box).innerHTML = styles().map(function (s) {
          return '<button type="button" data-s="' + s + '" aria-pressed="' + (s === st.s) + '"><img src="' + uri(designFor(A, b, p, s, hex()).svg) + '" alt="" style="background:' + (p.kind === "shirt" ? hex() : p.dark ? "#141414" : "#fff") + '"><span>' + STYLE_LABEL[s] + "</span></button>";
        }).join("");
        var cf = $(".ohs-pd-colors", box); cf.hidden = !p.colors;
        if (p.colors) { $("legend span", cf).textContent = st.c; $("div", cf).innerHTML = p.colors.map(function (c) { return '<button type="button" class="ohs-pd-sw" data-c="' + esc(c.name) + '" title="' + esc(c.name) + '" aria-label="' + esc(c.name) + '" aria-pressed="' + (c.name === st.c) + '" style="background:' + c.hex + '"></button>'; }).join(""); }
        var sel = $(".ohs-pd-var select", box);
        $(".ohs-pd-var span", box).textContent = p.kind === "shirt" ? "Size" : p.framed ? "Size and frame" : p.kind === "magnet" || p.kind === "poster" ? "Size" : "Size";
        sel.innerHTML = variants().map(function (x) { return '<option value="' + x[0] + '"' + (x[0] === st.v ? " selected" : "") + ">" + esc(x[1]) + " · " + money2(x[2]) + "</option>"; }).join("");
        $(".ohs-pd-sizes", box).innerHTML = p.kind === "shirt" ? "Unisex fit, true to size. Chest width (flat): S 18″, M 20″, L 22″, XL 24″, 2XL 26″, 3XL 28″, 4XL 30″." : p.kind === "hoodie" ? "Unisex fit, roomy. Chest width (flat): S 20″, M 21″, L 23″, XL 25″, 2XL 27″." : "";
        $(".ohs-pd-blurb", box).innerHTML = "<p>" + esc(p.blurb) + "</p>";
        $(".ohs-pd-facts", box).innerHTML = [["Kind", A.kind(b)], ["First flight", b.year || ""], ["Top speed", b.speed ? b.speed + " km/h (" + Math.round(b.speed / 1.609) + " mph)" : ""], ["Length", b.len ? b.len + " m (" + Math.round(b.len * 3.2808) + " ft)" : ""], ["Wingspan", b.span ? b.span + " m (" + Math.round(b.span * 3.2808) + " ft)" : ""], ["Maker", b.maker], ["Country", b.country]]
          .filter(function (f) { return f[1]; }).map(function (f) { return "<li><b>" + f[0] + "</b> " + esc(f[1]) + "</li>"; }).join("");
        var kindArt = p.kind === "mug" && p.dark ? "mugdark" : p.kind === "calendar" ? "cover" : shapeOf(p);
        $(".ohs-pd-file", box).href = WALL + "/store/art/" + kindArt + "-" + st.s + (shapeOf(p) === "shirt" ? "-" + hex().replace("#", "").toLowerCase() : "") + "/" + encodeURIComponent(b.key) + ".svg?v=2";
        var views = [mockup(A, b, p, st.s, { hex: hex(), frame: p.framed ? frameOf(v) : null })];
        if (p.kind === "mug") views.push(mockup(A, b, p, st.s, { back: true }));
        var d = designFor(A, b, p, st.s, hex(), p.kind === "calendar" ? "cover" : null);
        if (p.kind === "calendar") {
          views[0] = mockup(A, b, Object.assign({}, p, { art: "cover" }), st.s, {});
          views.push('<div class="ohs-pd-months">' + p.calendar.map(function (q, i) { var c = D.by[q]; return c ? '<figure><img src="' + uri(designFor(A, planeOf(c), p, st.s, null, "wide").svg) + '" alt="' + esc(c[1]) + '"><figcaption>' + ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"][i] + " · " + esc(c[1]) + "</figcaption></figure>" : ""; }).join("") + "</div>");
        }
        views.push('<div class="ohs-pd-flat" style="background:' + (shapeOf(p) === "shirt" ? hex() : p.dark ? "#141414" : "#fff") + '"><img src="' + uri(d.svg) + '" alt="The design"></div>');
        if (st.view >= views.length) st.view = 0;
        $(".ohs-pd-main", box).innerHTML = views[st.view];
        $(".ohs-pd-thumbs", box).innerHTML = views.map(function (vw, i) { return '<button type="button" data-view="' + i + '" aria-pressed="' + (i === st.view) + '" aria-label="View ' + (i + 1) + '">' + vw + "</button>"; }).join("");
        var u = new URLSearchParams({ b: b.key, p: st.p, s: st.s }); if (p.colors) u.set("c", st.c); history.replaceState(null, "", "product.html?" + u);
        // the other products for this aircraft
        $(".ohs-pd-more", box).innerHTML = "";
        D.products.filter(function (x) { return x.id !== st.p; }).forEach(function (x) {
          var a = el("a", { "class": "ohs-sh-card", href: "product.html?b=" + encodeURIComponent(b.key) + "&p=" + x.id + "&s=" + st.s }, '<div class="ohs-sh-pic"></div><b>' + esc(x.name) + "</b><small>" + STYLE_LABEL[st.s] + "</small><span>from " + money(fromPrice(x)) + "</span>");
          $(".ohs-pd-more", box).appendChild(a);
          lazy($(".ohs-sh-pic", a), function (host) { loadTrace(b.key).then(function () { host.innerHTML = mockup(A, b, x, st.s, { hex: x.colors ? x.colors[0].hex : null, frame: x.framed ? "Black" : null }); }); });
        });
      }
      box.addEventListener("click", function (e) {
        var t;
        if ((t = e.target.closest(".ohs-pd-tabs button"))) { st.p = t.getAttribute("data-p"); st.v = 0; st.view = 0; paint(); }
        if ((t = e.target.closest("[data-s]"))) { st.s = t.getAttribute("data-s"); paint(); }
        if ((t = e.target.closest("[data-c]"))) { var keep = cur()[1]; st.c = t.getAttribute("data-c"); var m = variants().filter(function (x) { return x[1] === keep; })[0]; st.v = m ? m[0] : 0; paint(); }
        if ((t = e.target.closest("[data-view]"))) { st.view = +t.getAttribute("data-view"); paint(); }
        if (e.target.closest(".ohs-pd-add")) {
          var p = P(), v = cur(), qty = Math.max(1, Math.min(25, parseInt($(".ohs-pd-qty input", box).value, 10) || 1));
          addToCart({ p: p.id, v: v[0], b: b.key, s: st.s, q: qty, name: b.name, pname: p.name, label: (p.colors ? st.c + " · " : "") + v[1], price: v[2], hex: hex(), frame: p.framed ? frameOf(v) : "",
            train: { key: b.key, name: b.name, form: b.form, year: b.year, flags: b.flags, speed: b.speed, maker: b.maker, country: b.country, role: b.role, len: b.len, span: b.span } });
          $(".ohs-pd-msg", box).innerHTML = "✓ Added to your cart. <a href=\"cart.html\">Go to cart</a> or keep shopping.";
          toast("🛒 Added to your cart");
        }
      });
      $(".ohs-pd-var select", box).addEventListener("change", function (e) { st.v = +e.target.value; paint(); });
      var tmr; $(".ohs-pd-q", box).addEventListener("input", function (e) {
        clearTimeout(tmr); var v = e.target.value.trim().toLowerCase();
        tmr = setTimeout(function () {
          var res = v.length < 2 ? [] : D.cat.filter(function (c) { return (c[1] + " " + c[6] + " " + c[7]).toLowerCase().indexOf(v) >= 0; }).slice(0, 12);
          $(".ohs-pd-res", box).innerHTML = res.map(function (c) { return '<a href="product.html?b=' + encodeURIComponent(c[0]) + "&p=" + st.p + "&s=" + st.s + '">' + esc(c[1]) + "<small>" + esc(where(c)) + "</small></a>"; }).join("");
        }, 150);
      });
      paint();
    }).catch(function () { box.innerHTML = '<p>That aircraft isn\'t in the shop. <a href="shop.html">See the hangar shop</a>.</p>'; });
  }

  // ------------------------------------------------------------------ cart.html
  var COUNTRIES = [["US", "United States"], ["CA", "Canada"], ["GB", "United Kingdom"], ["AU", "Australia"], ["NZ", "New Zealand"], ["IE", "Ireland"], ["DE", "Germany"], ["FR", "France"], ["NL", "Netherlands"], ["BE", "Belgium"], ["ES", "Spain"], ["IT", "Italy"], ["PT", "Portugal"], ["AT", "Austria"], ["CH", "Switzerland"], ["DK", "Denmark"], ["SE", "Sweden"], ["NO", "Norway"], ["FI", "Finland"], ["PL", "Poland"], ["CZ", "Czech Republic"], ["JP", "Japan"], ["SG", "Singapore"], ["MX", "Mexico"], ["BR", "Brazil"]];
  var STATES = ["AL", "AK", "AZ", "AR", "CA", "CO", "CT", "DE", "DC", "FL", "GA", "HI", "ID", "IL", "IN", "IA", "KS", "KY", "LA", "ME", "MD", "MA", "MI", "MN", "MS", "MO", "MT", "NE", "NV", "NH", "NJ", "NM", "NY", "NC", "ND", "OH", "OK", "OR", "PA", "PR", "RI", "SC", "SD", "TN", "TX", "UT", "VT", "VA", "WA", "WV", "WI", "WY"];
  function cartPage(box) {
    var quote = null, ship = "";
    var saved = {}; try { saved = JSON.parse(localStorage.getItem("oh-ship") || "{}"); } catch (e) {}
    box.innerHTML = (new URLSearchParams(location.search).get("cancelled") ? '<p class="ohs-sh-closed">Payment was cancelled. Your cart is still here.</p>' : "") +
      '<div class="ohs-ct"><div class="ohs-ct-lines"></div><form class="ohs-lb-form ohs-ct-form" autocomplete="on"><h2>Delivery</h2>' +
      '<label>Full name<input name="name" autocomplete="name" required maxlength="80"></label><label>Email <small>(receipt and tracking)</small><input name="email" type="email" autocomplete="email" required maxlength="120"></label>' +
      '<label>Country<select name="country" autocomplete="country">' + COUNTRIES.map(function (c) { return '<option value="' + c[0] + '">' + c[1] + "</option>"; }).join("") + '<option value="">Another country…</option></select></label>' +
      '<label class="ohs-ct-other" hidden>Country code <small>(2 letters, e.g. KR)</small><input name="cc" maxlength="2"></label>' +
      '<label>Address<input name="address1" autocomplete="address-line1" required maxlength="120"></label><label>Apartment, suite <small>(optional)</small><input name="address2" autocomplete="address-line2" maxlength="120"></label>' +
      '<div class="ohs-ct-two"><label>City<input name="city" autocomplete="address-level2" required maxlength="80"></label><label class="ohs-ct-state">State<select name="stateUS">' + STATES.map(function (s) { return "<option>" + s + "</option>"; }).join("") + '</select><input name="state" maxlength="40" autocomplete="address-level1" hidden></label></div>' +
      '<div class="ohs-ct-two"><label>ZIP / postcode<input name="zip" autocomplete="postal-code" required maxlength="20"></label><label>Phone <small>(optional, for the courier)</small><input name="phone" type="tel" autocomplete="tel" maxlength="30"></label></div>' +
      '<button type="submit" class="ohs-fan-post ohs-ct-quote">See shipping options</button><div class="ohs-ct-opts"></div><div class="ohs-ct-total"></div>' +
      '<button type="button" class="ohs-fan-post ohs-ct-pay" hidden>🔒 Pay securely with Stripe</button><p class="ohs-fan-msg ohs-ct-msg" role="status"></p>' +
      '<p class="ohs-small">You\'ll pay on Stripe\'s secure page; Open Hangar never sees your card. Each item is printed for you by Printful and ships within about a week. Damaged or misprinted? We replace it free.</p></form></div>';
    var f = $(".ohs-ct-form", box);
    ["name", "email", "address1", "address2", "city", "zip", "phone", "state"].forEach(function (k) { if (saved[k]) f[k].value = saved[k]; });
    if (saved.country) { if (COUNTRIES.some(function (c) { return c[0] === saved.country; })) f.country.value = saved.country; else { f.country.value = ""; f.cc.value = saved.country; } }
    if (saved.country === "US" && saved.state) f.stateUS.value = saved.state;
    function cc() { return f.country.value || f.cc.value.trim().toUpperCase(); }
    function syncCountry() { var us = cc() === "US"; $(".ohs-ct-other", box).hidden = !!f.country.value; f.stateUS.hidden = !us; f.state.hidden = us; $(".ohs-ct-state", box).firstChild.textContent = us ? "State" : "State / province / region"; reset(); }
    function reset() { quote = null; $(".ohs-ct-opts", box).innerHTML = ""; $(".ohs-ct-pay", box).hidden = true; paintTotal(); }
    f.addEventListener("change", function (e) { if (e.target.name === "country" || e.target.name === "cc") syncCountry(); else if (["address1", "city", "zip", "stateUS", "state"].indexOf(e.target.name) >= 0) reset(); });
    syncCountry();
    function lines() {
      var c = cart(), host = $(".ohs-ct-lines", box);
      if (!c.length) { host.innerHTML = '<p class="ohs-fan-empty"><b>Your cart is empty.</b> <a href="shop.html">Find your aircraft in the shop</a>.</p>'; f.hidden = true; return; }
      f.hidden = false;
      host.innerHTML = "<ol class=\"ohs-ct-list\">" + c.map(function (x, i) {
        return '<li data-i="' + i + '"><div class="ohs-ct-pic"></div><div><b>' + esc(x.name) + "</b><small>" + esc(x.pname + " · " + STYLE_LABEL[x.s]) + "</small><small>" + esc(x.label) + '</small><div class="ohs-ct-q"><button type="button" data-d="-1" aria-label="One fewer">−</button><span>' + x.q + '</span><button type="button" data-d="1" aria-label="One more">+</button><button type="button" class="ohs-ct-rm">Remove</button></div></div><span class="ohs-ct-price">' + money2(x.price * x.q) + "</span></li>";
      }).join("") + '</ol><p class="ohs-ct-sub">Subtotal <b>' + money2(c.reduce(function (s, x) { return s + x.price * x.q; }, 0)) + "</b></p>";
      data().then(function (D) {
        loadTraces(c.map(function (x) { return x.b; })).then(function () { c.forEach(function (x, i) { var p = prod(D, x.p), host2 = box.querySelector('[data-i="' + i + '"] .ohs-ct-pic'); if (p && host2 && x.train) host2.innerHTML = mockup(D.art, x.train, p, x.s, { hex: x.hex, frame: x.frame || null }); }); });
      });
    }
    function paintTotal() {
      var c = cart(), sub = c.reduce(function (s, x) { return s + x.price * x.q; }, 0), o = quote && quote.options.filter(function (x) { return x.id === ship; })[0];
      $(".ohs-ct-total", box).innerHTML = quote ? "<p>Subtotal <b>" + money2(quote.subtotal) + "</b><br>Shipping <b>" + (o ? money2(o.rate) : "-") + "</b><br><span class=\"ohs-ct-big\">Total <b>" + money2(quote.subtotal + (o ? o.rate : 0)) + "</b></span><br><small>Any sales tax or import duty for your address is added or shown at payment.</small></p>" : "";
    }
    $(".ohs-ct-lines", box).addEventListener("click", function (e) {
      var li = e.target.closest("[data-i]"); if (!li) return;
      var c = cart(), i = +li.getAttribute("data-i"), d = e.target.closest("[data-d]");
      if (d) c[i].q = Math.max(1, Math.min(25, c[i].q + +d.getAttribute("data-d")));
      if (e.target.closest(".ohs-ct-rm")) c.splice(i, 1);
      saveCart(c); lines(); reset();
    });
    function addr() { var us = cc() === "US"; return { name: f.name.value, address1: f.address1.value, address2: f.address2.value, city: f.city.value, state: us ? f.stateUS.value : f.state.value, country: cc(), zip: f.zip.value, phone: f.phone.value }; }
    function items() { return cart().map(function (x) { return { p: x.p, v: x.v, b: x.b, s: x.s, q: x.q }; }); }
    var msg = $(".ohs-ct-msg", box);
    f.addEventListener("submit", function (e) {
      e.preventDefault(); msg.textContent = "Working out shipping…";
      var to = addr(); try { localStorage.setItem("oh-ship", JSON.stringify(Object.assign({ email: f.email.value }, to))); } catch (x) {}
      fetch(WALL + "/store/quote", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ items: items(), to: to }) }).then(function (r) { return r.json(); }).then(function (j) {
        if (j.error) { msg.textContent = j.error; return; }
        msg.textContent = ""; quote = j; ship = j.options[0] ? j.options[0].id : "";
        $(".ohs-ct-opts", box).innerHTML = "<fieldset><legend>Shipping</legend>" + j.options.map(function (o, i) { return '<label class="ohs-ct-opt"><input type="radio" name="ship" value="' + esc(o.id) + '"' + (i ? "" : " checked") + "><span><b>" + esc(o.name) + "</b>" + (o.min ? "<small>" + o.min + "–" + o.max + " days in transit</small>" : "") + "</span><b>" + money2(o.rate) + "</b></label>"; }).join("") + "</fieldset>";
        $(".ohs-ct-pay", box).hidden = false; paintTotal();
      }).catch(function () { msg.textContent = "Couldn't reach the shop. Try again."; });
    });
    $(".ohs-ct-opts", box).addEventListener("change", function (e) { if (e.target.name === "ship") { ship = e.target.value; paintTotal(); } });
    $(".ohs-ct-pay", box).addEventListener("click", function (e) {
      if (!f.reportValidity()) return;
      e.target.disabled = true; msg.textContent = "Taking you to secure payment…";
      fetch(WALL + "/store/checkout", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ items: items(), to: addr(), email: f.email.value, ship: ship }) }).then(function (r) { return r.json(); }).then(function (j) {
        if (!j.url) { msg.textContent = j.error || "Payment couldn't be started."; e.target.disabled = false; return; }
        try { localStorage.setItem("oh-last-order", j.id); } catch (x) {}
        location.href = j.url;
      }).catch(function () { msg.textContent = "Couldn't reach the shop. Try again."; e.target.disabled = false; });
    });
    config().then(function (c) { if (!c.open) { $(".ohs-ct-quote", box).disabled = true; $(".ohs-ct-quote", box).textContent = "Checkout opens very soon"; msg.textContent = "The shop opens very soon. Your cart is saved in this browser until then."; } });
    lines();
  }

  // ------------------------------------------------------------------ order.html
  var STEPS = [["paid", "Paid", "We have your order."], ["production", "Printing", "Your pieces are being printed and packed."], ["shipped", "Shipped", "On its way to you."]];
  function orderPage(box) {
    var q = new URLSearchParams(location.search), o = q.get("o"), t = q.get("t"), tries = 0;
    if (!o || !t) { box.innerHTML = "<p>Open your order from the link in your confirmation email.</p>"; return; }
    function load() {
      fetch(WALL + "/store/order?o=" + encodeURIComponent(o) + "&t=" + encodeURIComponent(t)).then(function (r) { return r.json(); }).then(function (j) {
        if (j.error) { box.innerHTML = "<p>" + esc(j.error) + "</p>"; return; }
        if (j.status === "paid" || j.status === "review" || j.status === "production" || j.status === "shipped") { var cc = cart(); if (cc.length) saveCart([]); }
        var stage = { pending: -1, paid: 0, review: 0, hold: 1, production: 1, shipped: 2 }[j.status];
        var bad = { failed: "There was a problem printing your order. We'll be in touch by email to put it right.", canceled: "This order was cancelled. If you were charged, the refund is on its way.", expired: "This order wasn't paid, so nothing was charged. Your cart is still here." }[j.status];
        box.innerHTML = '<div class="ohs-lf-card"><p class="ohs-lf-k">Order ' + esc(j.id) + '</p><p class="ohs-lf-big">' + (j.status === "pending" ? "<b>Confirming your payment…</b>" : bad ? "<b>" + esc(bad) + "</b>" : j.status === "shipped" ? "<b>It's on its way!</b>" : "<b>Thank you!</b> Your order is in.") + "</p>" +
          (j.status === "pending" ? "<p>This takes a few seconds.</p>" : "<p>A confirmation went to " + esc(j.email) + ".</p>") + "</div>" +
          (bad ? "" : '<ol class="ohs-od-steps">' + STEPS.map(function (s, i) { return '<li class="' + (i < stage ? "done" : i === stage ? "now" : "") + '"><b>' + s[1] + "</b><small>" + s[2] + "</small></li>"; }).join("") + "</ol>") +
          (j.tracking && j.tracking.length ? "<h2>Tracking</h2><ul class=\"ohs-od-track\">" + j.tracking.map(function (x) { return "<li>" + esc([x.carrier, x.service].filter(Boolean).join(" ")) + (x.url ? ' · <a href="' + esc(x.url) + '" target="_blank" rel="noopener">' + esc(x.number || "Track it") + "</a>" : x.number ? " · " + esc(x.number) : "") + "</li>"; }).join("") + "</ul>" : "") +
          "<h2>What you ordered</h2><ul class=\"ohs-od-items\">" + j.items.map(function (i) { return "<li><span>" + esc(i.title) + "<small>" + esc(i.label) + " × " + i.q + "</small></span><b>" + money2(i.price * i.q) + "</b></li>"; }).join("") +
          "<li><span>Shipping" + (j.ship ? "<small>" + esc(j.ship) + "</small>" : "") + "</span><b>" + money2(j.shipping) + "</b></li>" + (j.tax ? "<li><span>Tax</span><b>" + money2(j.tax) + "</b></li>" : "") + "<li class=\"ohs-od-tot\"><span>Total</span><b>" + money2(j.total) + "</b></li></ul>" +
          '<p class="ohs-small">Keep this page\'s link to check on your order. Questions? Reply to your confirmation email.</p><p><a class="ohs-fan-post" href="shop.html">Back to the shop</a></p>';
        if (j.status === "pending" && ++tries < 30) setTimeout(load, 3000);
      }).catch(function () { box.innerHTML = "<p>The order couldn't be loaded. Refresh to try again.</p>"; });
    }
    load();
  }

  // ------------------------------------------------------------------ shop-admin.html
  function admin(box) {
    var key = ""; try { key = sessionStorage.getItem("oh-mod-key") || ""; } catch (e) {}
    function ask() {
      box.innerHTML = '<form class="ohs-lb-form"><label>Moderator key<input id="ohs-sa-k" type="password" autocomplete="off" required></label><button class="ohs-fan-post">Open</button></form>';
      $("form", box).addEventListener("submit", function (e) { e.preventDefault(); key = $("#ohs-sa-k", box).value.trim(); try { sessionStorage.setItem("oh-mod-key", key); } catch (x) {} load(); });
    }
    function call(path, body) { return fetch(WALL + path, { method: body ? "POST" : "GET", headers: { "Content-Type": "application/json", "X-Mod-Key": key }, body: body ? JSON.stringify(body) : undefined }).then(function (r) { return r.json(); }); }
    function load() {
      box.innerHTML = '<p class="ohs-small">Loading…</p>';
      call("/store/admin/orders").then(function (j) {
        if (j.error) { ask(); return; }
        box.innerHTML = '<div class="ohs-ad-stats"><div><b>' + (j.paid.n || 0) + "</b><small>paid orders</small></div><div><b>" + money(j.paid.total || 0) + "</b><small>taken</small></div><div><b>" + (j.open ? "Open" : "Closed") + "</b><small>checkout</small></div><div><b>" + (j.confirm === "auto" ? "Automatic" : "Review") + "</b><small>orders to Printful</small></div></div>" +
          '<p><button type="button" class="ohs-lb-unit ohs-sa-hook">Register the Printful webhook</button> <a class="ohs-lb-unit" href="https://www.printful.com/dashboard/default/orders" target="_blank" rel="noopener">Printful orders</a> <a class="ohs-lb-unit" href="https://dashboard.stripe.com/payments" target="_blank" rel="noopener">Stripe payments</a> <span class="ohs-fan-msg"></span></p>' +
          (j.orders.length ? '<div class="ohs-sa-wrap"><table class="ohs-sa"><thead><tr><th>Order</th><th>When</th><th>Customer</th><th>Items</th><th>Total</th><th>Status</th><th></th></tr></thead><tbody>' + j.orders.map(function (o) {
            return "<tr><td><a href=\"order.html?o=" + esc(o.id) + "&t=" + esc(o.token) + "\">" + esc(o.id) + "</a></td><td>" + new Date(o.created).toLocaleString() + "</td><td>" + esc(o.name) + "<br><small>" + esc(o.email) + "</small></td><td>" + o.items.map(function (i) { return esc(i.title) + " <small>(" + esc(i.label) + " ×" + i.q + ")</small>"; }).join("<br>") + "</td><td>" + money2(o.total) + "</td><td><b>" + esc(o.status) + "</b>" + (o.printful_id ? "<br><small>Printful " + esc(o.printful_id) + " · " + esc(o.printful_status) + "</small>" : "") + (o.error ? '<br><small class="ohs-sa-err">' + esc(o.error) + "</small>" : "") + "</td><td>" +
              (o.status === "paid" && !o.printful_id ? '<button type="button" class="ohs-lb-unit" data-retry="' + esc(o.id) + '">Send to Printful</button>' : "") + (o.status === "review" ? '<button type="button" class="ohs-fan-post" data-confirm="' + esc(o.id) + '">Confirm for printing</button>' : "") + "</td></tr>";
          }).join("") + "</tbody></table></div>" : '<p class="ohs-fan-empty"><b>No orders yet.</b></p>');
      }).catch(function () { box.innerHTML = "<p>Couldn't reach the shop server.</p>"; });
    }
    box.addEventListener("click", function (e) {
      var t = e.target, m = $(".ohs-fan-msg", box);
      if (t.closest(".ohs-sa-hook")) call("/store/admin/hook", {}).then(function (j) { m.textContent = j.ok ? "✓ Printful will tell the shop when orders ship." : j.error; });
      if (t.getAttribute("data-retry")) call("/store/admin/retry", { id: t.getAttribute("data-retry") }).then(function (j) { alert(j.ok ? "Sent to Printful." : j.error); load(); });
      if (t.getAttribute("data-confirm") && confirm("Confirm this order at Printful? Printful charges your card on file and starts printing.")) call("/store/admin/confirm", { id: t.getAttribute("data-confirm") }).then(function (j) { alert(j.ok ? "Confirmed: printing." : j.error); load(); });
    });
    if (key) load(); else ask();
  }

  // ------------------------------------------------------------------ "Shop this aircraft" on aircraft type pages
  function shopButton() {
    var file = location.pathname.split("/").pop() || "";
    if (!/^aircraft-.+\.html$/.test(file)) return;
    getJSON("shop/catalog.json").then(function (cat) {
      var c = cat.filter(function (x) { return x[8] === file; })[0], h1 = $("main h1") || $("h1");
      if (!c || !h1 || $(".ohs-shop-this")) return;
      var p = el("p", { "class": "ohs-shop-this" }, '<a class="ohs-fan-post" href="product.html?b=' + encodeURIComponent(c[0]) + '&p=tee&s=badge">🛍 Shop this aircraft</a> <small>T-shirts, mugs, posters and more, drawn from its record</small>');
      h1.parentNode.insertBefore(p, h1.nextSibling);
    }).catch(function () {});
  }

  document.querySelectorAll(".ohs-shop").forEach(shop);
  document.querySelectorAll(".ohs-product").forEach(product);
  document.querySelectorAll(".ohs-cart").forEach(cartPage);
  document.querySelectorAll(".ohs-order").forEach(orderPage);
  document.querySelectorAll(".ohs-shop-admin").forEach(admin);
  shopButton();
})();
