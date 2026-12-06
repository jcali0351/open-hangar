/* Open Hangar shop artwork, built by tools/build_store.py from tools/store/art.src.js: edit that file, not this one. */
(function () {
/* The aircraft shop's artwork: every design is drawn here from an aircraft type's data (its shape, name, maker, country,
   first flight, top speed, length and wingspan), as plain SVG lines in the Hershey stroke font, so the same code makes the
   previews in the browser (cms/shop-art.js) and the print files Printful prints (tools/shop-worker/store-art.js).
   Built by tools/build_store.py. Ported from the Only Trains shop: same pen, lettering, sizes and three styles.

   ART.design({ b: { key, name, form, year, flags, speed, maker, country, role, len, span },
                kind: "shirt" | "mug" | "magnet" | "poster" | "wide" | "cover", style: "blueprint" | "line" | "badge",
                bg: "#hex" (shirt colour), dark })
     -> { svg, w, h }   (print size: shirt 12×16 in, mug wrap 9×3.5 in, magnet 6×6 in, poster 24×32 in, wide/cover 10.8×8.4 in)
   ART.FORMS: jetliner, propliner, transport, bizjet, fighter, warbird, biplane, light, glider, helicopter, drone;
   ART.STYLES; ART.label(form); ART.fromRow(catalogue row) */
function makeArt(FONT) {
  var CAP = 662, PI = Math.PI;
  var SIZE = { shirt: [1800, 2400, "12in", "16in"], mug: [2700, 1050, "9in", "3.5in"], magnet: [1800, 1800, "6in", "6in"], poster: [3600, 4800, "24in", "32in"], wide: [3240, 2520, "10.8in", "8.4in"], cover: [3240, 2520, "10.8in", "8.4in"] };
  var LABEL = { jetliner: "Jet airliner", propliner: "Propeller airliner", transport: "Military transport", bizjet: "Business jet", fighter: "Military jet",
    warbird: "Propeller warplane", biplane: "Biplane", light: "Light aircraft", glider: "Glider", helicopter: "Helicopter", drone: "Unmanned aircraft" };
  var C = { ink: "#14202C", cream: "#F4EFE6", amber: "#E2B355", rust: "#C45C26", navy: "#1E3A5F", navyGrid: "#2F5379", paleBlue: "#DCEBFA", green: "#1B2B3A" };

  function r1(v) { return Math.round(v * 10) / 10; }
  function hash(s) { var h = 2166136261; for (var i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return (h >>> 0); }
  function clean(s, n) { return String(s == null ? "" : s).replace(/[^\x20-\x7e°]/g, "").replace(/\s+/g, " ").trim().slice(0, n || 80); }
  function lum(hex) { var m = /^#?([0-9a-f]{6})$/i.exec(hex || ""); if (!m) return 1; var v = parseInt(m[1], 16); return (0.299 * (v >> 16) + 0.587 * ((v >> 8) & 255) + 0.114 * (v & 255)) / 255; }

  // ------------------------------------------------------------------ the pen: strokes grouped by width, colour and fill
  // (filled shapes are never merged: each one has to paint over what was drawn before it)
  function Pen() { this.els = []; }
  Pen.prototype.path = function (d, w, c, fill, evenodd) { if (d) this.els.push([d, r1(w), c || "none", fill || "none", !!evenodd]); return this; };
  Pen.prototype.line = function (x1, y1, x2, y2, w, c) { return this.path("M" + r1(x1) + " " + r1(y1) + "L" + r1(x2) + " " + r1(y2), w, c); };
  Pen.prototype.poly = function (pts, w, c, close, fill) {
    if (pts.length < 2) return this;
    var d = "M" + pts.map(function (p) { return r1(p[0]) + " " + r1(p[1]); }).join("L") + (close ? "Z" : "");
    return this.path(d, w, c, fill);
  };
  function circ(cx, cy, r) { return "M" + r1(cx - r) + " " + r1(cy) + "a" + r1(r) + " " + r1(r) + " 0 1 0 " + r1(2 * r) + " 0a" + r1(r) + " " + r1(r) + " 0 1 0 " + r1(-2 * r) + " 0Z"; }
  Pen.prototype.circle = function (cx, cy, r, w, c, fill) { return this.path(circ(cx, cy, r), w, c, fill); };
  Pen.prototype.ring = function (cx, cy, r1_, r2, fill) { return this.path(circ(cx, cy, r1_) + circ(cx, cy, r2), 0, "none", fill, true); };
  Pen.prototype.rect = function (x, y, w, h, sw, c, fill, rx) {
    if (!rx) return this.poly([[x, y], [x + w, y], [x + w, y + h], [x, y + h]], sw, c, true, fill);
    var d = "M" + r1(x + rx) + " " + r1(y) + "H" + r1(x + w - rx) + "A" + rx + " " + rx + " 0 0 1 " + r1(x + w) + " " + r1(y + rx) + "V" + r1(y + h - rx) + "A" + rx + " " + rx + " 0 0 1 " + r1(x + w - rx) + " " + r1(y + h) +
      "H" + r1(x + rx) + "A" + rx + " " + rx + " 0 0 1 " + r1(x) + " " + r1(y + h - rx) + "V" + r1(y + rx) + "A" + rx + " " + rx + " 0 0 1 " + r1(x + rx) + " " + r1(y) + "Z";
    return this.path(d, sw, c, fill);
  };
  Pen.prototype.star = function (cx, cy, r, fill) {
    var p = []; for (var i = 0; i < 10; i++) { var a = -PI / 2 + i * PI / 5, rr = i % 2 ? r * 0.42 : r; p.push([cx + rr * Math.cos(a), cy + rr * Math.sin(a)]); }
    return this.poly(p, 0, "none", true, fill);
  };
  Pen.prototype.svg = function (W, H, wIn, hIn, bg) {
    var groups = [], last = null;
    this.els.forEach(function (e) {
      var k = e[1] + "|" + e[2] + "|" + e[3] + "|" + e[4];
      if (last && last.k === k && e[3] === "none") last.d += e[0]; else { last = { k: k, d: e[0], e: e }; groups.push(last); }
    });
    return '<svg xmlns="http://www.w3.org/2000/svg" width="' + wIn + '" height="' + hIn + '" viewBox="0 0 ' + W + " " + H + '">' + (bg ? '<rect width="' + W + '" height="' + H + '" fill="' + bg + '"/>' : "") +
      '<g stroke-linecap="round" stroke-linejoin="round">' + groups.map(function (g) {
        var e = g.e; return '<path d="' + g.d + '" fill="' + e[3] + '"' + (e[4] ? ' fill-rule="evenodd"' : "") + (e[2] !== "none" && e[1] > 0 ? ' stroke="' + e[2] + '" stroke-width="' + e[1] + '"' : ' stroke="none"') + "/>";
      }).join("") + "</g></svg>";
  };

  // ------------------------------------------------------------------ lettering (Hershey stroke font, cap height = size)
  var GL = {};
  Object.keys(FONT).forEach(function (f) {
    GL[f] = {};
    Object.keys(FONT[f]).forEach(function (ch) {
      var g = FONT[f][ch];
      var strokes = g[1] ? g[1].split(";").map(function (s) { var n = s.split(" ").map(Number), p = []; for (var i = 0; i + 1 < n.length; i += 2) p.push([n[i], n[i + 1]]); return p; }) : [];
      GL[f][ch] = { adv: g[0], strokes: strokes };
    });
  });
  function glyph(font, ch) { return GL[font][ch] || GL[font]["?"] || { adv: 400, strokes: [] }; }
  function measure(str, size, o) {
    var s = size / CAP, font = o.font || "sans", t = (o.track || 0) * size, w = 0;
    for (var i = 0; i < str.length; i++) w += (str[i] === "°" ? 330 : glyph(font, str[i]).adv) * s + (i ? t : 0);
    return w;
  }
  // draws str with its baseline at y; anchor start|middle|end; o.max shrinks it to fit; returns the width used
  Pen.prototype.text = function (str, x, y, size, o) {
    o = o || {}; str = clean(str, 120); if (!str) return 0;
    var font = o.font || "sans", w = measure(str, size, o);
    if (o.max && w > o.max) { size *= o.max / w; w = o.max; }
    var s = size / CAP, t = (o.track || 0) * size, cx = o.anchor === "middle" ? x - w / 2 : o.anchor === "end" ? x - w : x, d = "", sw = o.w || Math.max(1, size * 0.085);
    for (var i = 0; i < str.length; i++) {
      if (str[i] === "°") { d += circ(cx + 120 * s, y - 600 * s, 70 * s); cx += 330 * s + t; continue; }
      var g = glyph(font, str[i]);
      g.strokes.forEach(function (p) { d += "M" + p.map(function (q) { return r1(cx + q[0] * s) + " " + r1(y - q[1] * s); }).join("L"); });
      cx += g.adv * s + t;
    }
    this.path(d, sw, o.c || C.ink);
    return w;
  };
  // text around a circle: on top reading clockwise, or (bottom) along the bottom with the letters upright
  Pen.prototype.arcText = function (str, cx, cy, r, size, o) {
    o = o || {}; str = clean(str, 80); if (!str) return;
    var font = o.font || "sans", s = size / CAP, t = (o.track || 0) * size, w = measure(str, size, o), maxA = o.maxAngle || PI * 0.9;
    if (w / r > maxA) { var k = maxA * r / w; size *= k; s = size / CAP; t *= k; w *= k; }
    var bottom = !!o.bottom, rb = bottom ? r + size : r, span = w / rb, a0 = bottom ? PI / 2 + span / 2 : -PI / 2 - span / 2, cur = 0, d = "", sw = o.w || Math.max(1, size * 0.085);
    for (var i = 0; i < str.length; i++) {
      var g = str[i] === "°" ? { adv: 330, strokes: [] } : glyph(font, str[i]), adv = g.adv * s, ac = bottom ? a0 - (cur + adv / 2) / rb : a0 + (cur + adv / 2) / rb;
      var th = bottom ? ac - PI / 2 : ac + PI / 2, ct = Math.cos(th), st = Math.sin(th), gx = cx + rb * Math.cos(ac), gy = cy + rb * Math.sin(ac);
      g.strokes.forEach(function (p) { d += "M" + p.map(function (q) { var lx = q[0] * s - adv / 2, ly = -q[1] * s; return r1(gx + lx * ct - ly * st) + " " + r1(gy + lx * st + ly * ct); }).join("L"); });
      cur += adv + t;
    }
    this.path(d, sw, o.c || C.ink);
  };

  // ------------------------------------------------------------------ the aircraft, in side elevation and front view
  // Each form is laid out in metres (x from the nose, y up from the ground), then fitted into a box. Shapes are filled with
  // the paper's colour (M.f) and drawn back to front, so nearer parts hide what is behind them.
  function Model(pen, ox, gy, s, w, c, f) { this.pen = pen; this.ox = ox; this.gy = gy; this.s = s; this.w = w; this.c = c; this.f = f || "none"; }
  Model.prototype.X = function (x) { return this.ox + x * this.s; };
  Model.prototype.Y = function (y) { return this.gy - y * this.s; };
  Model.prototype.P = function (x, y) { return r1(this.X(x)) + " " + r1(this.Y(y)); };
  Model.prototype.path = function (d, k, fill) { this.pen.path(d, this.w * (k || 1), this.c, fill); return this; };
  Model.prototype.fp = function (d, k) { return this.path(d, k, this.f); };
  Model.prototype.line = function (x1, y1, x2, y2, k) { this.pen.line(this.X(x1), this.Y(y1), this.X(x2), this.Y(y2), this.w * (k || 1), this.c); return this; };
  Model.prototype.poly = function (pts, k, close, fill) { var m = this; return this.path("M" + pts.map(function (p) { return m.P(p[0], p[1]); }).join("L") + (close ? "Z" : ""), k, fill ? this.f : null); };
  Model.prototype.rect = function (x, y, w, h, k, rx, fill) { this.pen.rect(this.X(x), this.Y(y + h), w * this.s, h * this.s, this.w * (k || 1), this.c, fill ? this.f : null, rx ? r1(rx * this.s) : 0); return this; };
  Model.prototype.circle = function (x, y, r, k, fill) { this.pen.circle(this.X(x), this.Y(y), r * this.s, this.w * (k || 1), this.c, fill ? this.f : null); return this; };
  Model.prototype.ell = function (x, y, rx, ry, k, fill) {
    var a = r1(rx * this.s) + " " + r1(ry * this.s) + " 0 1 0 ";
    return this.path("M" + this.P(x - rx, y) + "A" + a + this.P(x + rx, y) + "A" + a + this.P(x - rx, y) + "Z", k, fill ? this.f : null);
  };
  // the fuselage: a rounded or pointed nose, a straight middle and a tail cone whose underside sweeps up
  Model.prototype.fus = function (o) {
    var P = this.P.bind(this), x0 = o.x0 || 0, xe = x0 + o.L, yb = o.yb, d = o.d, n = o.nose, t = o.tail, top = yb + d;
    var tip = yb + d * (o.tip == null ? 0.4 : o.tip), eT = yb + d * (o.endTop == null ? 0.93 : o.endTop), eB = yb + d * (o.endBot == null ? 0.62 : o.endBot), s;
    if (o.pointed) s = "M" + P(x0, tip) + "C" + P(x0 + n * 0.3, tip + (top - tip) * 0.45) + " " + P(x0 + n * 0.62, top) + " " + P(x0 + n, top);
    else s = "M" + P(x0, tip) + "C" + P(x0, tip + (top - tip) * 0.78) + " " + P(x0 + n * 0.32, top) + " " + P(x0 + n, top);
    s += "L" + P(xe - t, top) + "Q" + P(xe - t * 0.3, top) + " " + P(xe, eT) + "L" + P(xe, eB) + "Q" + P(xe - t * 0.55, yb) + " " + P(xe - t, yb) + "L" + P(x0 + n, yb);
    s += o.pointed ? "C" + P(x0 + n * 0.62, yb) + " " + P(x0 + n * 0.3, tip - (tip - yb) * 0.45) + " " + P(x0, tip) : "C" + P(x0 + n * 0.32, yb) + " " + P(x0, tip - (tip - yb) * 0.78) + " " + P(x0, tip);
    return this.fp(s + "Z", o.k || 1.2);
  };
  // an airfoil seen from the side (a wing root, a tailplane): leading edge at x
  Model.prototype.foil = function (x, y, c, t, k) {
    var P = this.P.bind(this);
    return this.fp("M" + P(x, y) + "C" + P(x, y + t * 0.9) + " " + P(x + c * 0.2, y + t) + " " + P(x + c * 0.38, y + t) + "Q" + P(x + c * 0.85, y + t * 0.85) + " " + P(x + c, y + t * 0.12) +
      "L" + P(x + c, y) + "Q" + P(x + c * 0.5, y - t * 0.3) + " " + P(x, y) + "Z", k || 1);
  };
  // a wing (or tailplane) from the side: the panel running out to the tip (sweep sw back, dihedral dh up), then the root
  Model.prototype.wing = function (x, y, c, t, sw, dh, tc, k) {
    if (Math.abs(sw) > 0.05 || Math.abs(dh) > 0.05) this.poly([[x, y + t * 0.5], [x + sw, y + dh + t * 0.3], [x + sw + tc, y + dh + t * 0.15], [x + c, y + t * 0.1]], (k || 1) * 0.9, true, true);
    return this.foil(x, y, c, t, k);
  };
  // a fin: swept quadrilateral, or (round) an elliptical one with a rudder line
  Model.prototype.fin = function (x, y, c, h, sw, tc, round, d1) {
    var P = this.P.bind(this);
    if (round) this.fp("M" + P(x, y) + "C" + P(x + c * 0.2, y + h * 0.85) + " " + P(x + c * 0.5, y + h) + " " + P(x + c * 0.74, y + h) + "Q" + P(x + c, y + h) + " " + P(x + c, y + h * 0.55) + "L" + P(x + c, y) + "Z", 1.1);
    else this.poly([[x, y], [x + sw, y + h], [x + sw + tc, y + h], [x + c, y]], 1.1, true, true);
    if (d1) { var rx = round ? x + c * 0.72 : x + c * 0.72; this.line(rx, y + h * 0.12, round ? rx : x + sw + tc * 0.62, y + h * (round ? 0.94 : 0.97), 0.45); }
    return this;
  };
  // a jet engine nacelle: intake lip at x, centre height cy, length len, diameter D
  Model.prototype.jet = function (x, cy, len, D, d1) {
    var P = this.P.bind(this), r = D / 2;
    this.fp("M" + P(x + r * 0.12, cy + r) + "L" + P(x + len * 0.78, cy + r * 0.88) + "Q" + P(x + len, cy + r * 0.78) + " " + P(x + len, cy + r * 0.38) + "L" + P(x + len, cy - r * 0.38) +
      "Q" + P(x + len, cy - r * 0.78) + " " + P(x + len * 0.78, cy - r * 0.88) + "L" + P(x + r * 0.12, cy - r) + "Z", 1);
    this.ell(x + r * 0.12, cy, r * 0.17, r, 0.9, true);
    this.poly([[x + len, cy + r * 0.38], [x + len + r * 0.5, cy + r * 0.12], [x + len + r * 0.5, cy - r * 0.12], [x + len, cy - r * 0.38]], 0.7, true, true);
    if (d1) this.line(x + len * 0.42, cy + r * 0.88, x + len * 0.42, cy - r * 0.88, 0.4);
    return this;
  };
  // a propeller seen edge on at x: spinner, two blades and (detail) the disc it sweeps
  Model.prototype.prop = function (x, cy, R, d1) {
    var P = this.P.bind(this), sp = Math.max(0.18, R * 0.16);
    if (d1) this.ell(x, cy, R * 0.08, R, 0.3);
    this.ell(x - R * 0.01, cy + R * 0.53, R * 0.05, R * 0.47, 0.8, true); this.ell(x - R * 0.01, cy - R * 0.53, R * 0.05, R * 0.47, 0.8, true);
    this.fp("M" + P(x + sp * 0.4, cy + sp) + "Q" + P(x - sp * 1.6, cy + sp * 0.9) + " " + P(x - sp * 1.7, cy) + "Q" + P(x - sp * 1.6, cy - sp * 0.9) + " " + P(x + sp * 0.4, cy - sp) + "Z", 0.9);
    return this;
  };
  // a piston or turboprop engine nacelle with its propeller: front at x
  Model.prototype.pod = function (x, cy, len, D, R, d1) {
    var P = this.P.bind(this), r = D / 2;
    this.fp("M" + P(x, cy + r * 0.7) + "Q" + P(x, cy + r) + " " + P(x + r * 0.6, cy + r) + "L" + P(x + len * 0.62, cy + r) + "Q" + P(x + len, cy + r * 0.75) + " " + P(x + len, cy + r * 0.12) +
      "L" + P(x + len, cy - r * 0.12) + "Q" + P(x + len, cy - r * 0.75) + " " + P(x + len * 0.62, cy - r) + "L" + P(x + r * 0.6, cy - r) + "Q" + P(x, cy - r) + " " + P(x, cy - r * 0.7) + "Z", 1);
    if (d1) this.line(x + r * 0.75, cy + r * 0.98, x + r * 0.75, cy - r * 0.98, 0.45);
    if (R) this.prop(x - 0.05, cy, R, d1);
    return this;
  };
  // landing gear: a leg from the airframe at top down to a wheel of radius r (two wheels side by side if pair)
  Model.prototype.gear = function (x, top, r, pair) {
    this.line(x, top, x, r, 1.3);
    var xs = pair ? [x - r * 1.05, x + r * 1.05] : [x];
    if (pair) this.line(xs[0], r, xs[1], r, 1.1);
    var m = this; xs.forEach(function (wx) { m.circle(wx, r, r, 1.1, true); m.circle(wx, r, r * 0.42, 0.6); });
    return this;
  };
  // a row of cabin windows (round dots on big prints, a single band on small ones)
  Model.prototype.windows = function (x0, x1, y, r, step, d1) {
    if (x1 <= x0) return this;
    if (!d1) return this.line(x0, y, x1, y, 0.6);
    var d = "", s = this.s; for (var x = x0; x <= x1 + 0.01; x += step) d += circ(this.X(x), this.Y(y), r * s);
    this.pen.path(d, this.w * 0.5, this.c);
    return this;
  };
  Model.prototype.door = function (x, y, w, h) { return this.rect(x, y, w, h, 0.55, w * 0.25); };

  // flags: letters for the details, a digit for the number of engines (tools/build_store.py)
  function flagsOf(b) { var f = String(b.flags || ""), m = /(\d)/.exec(f); return { f: f, n: m ? +m[1] : 0, has: function (ch) { return f.indexOf(ch) >= 0; } }; }
  function lenOr(b, lo, hi, def) { return b.len >= lo && b.len <= hi ? b.len : def; }

  var FORM = {
    // ---- jet airliners (and big jet bombers, tankers and early-warning aircraft): swept low wing, engines under it, or on the tail
    jetliner: function (b) {
      var F = flagsOf(b), wide = F.has("w"), dd = F.has("v"), hump = F.has("m"), rear = F.has("r"), tt = F.has("t"), delta = F.has("d"), high = F.has("h"), aew = F.has("o"), glz = F.has("b");
      var n = F.n || (rear ? 2 : 2), L = lenOr(b, 18, 90, wide ? 63 : rear ? 33 : 38);
      var d = delta ? L * 0.052 : dd ? 7.4 : wide ? Math.max(5.2, L * 0.092) : L < 31 ? 2.9 : 3.8;
      if (high) d = Math.max(d, L * 0.085);
      var yb = delta ? 2.6 : high ? 1.3 : wide ? 2.2 : rear ? 1.1 : 1.5, top = yb + d;
      var nose = delta ? L * 0.15 : d * 1.75, tail = delta ? L * 0.1 : L * 0.22;
      var wx = delta ? L * 0.4 : rear ? L * 0.44 : L * 0.37, wc = delta ? L * 0.48 : L * 0.16, wt = delta ? d * 0.18 : d * 0.13;
      var wy = high ? top - wt * 0.7 : delta ? yb + d * 0.05 : yb + d * 0.1, sw = delta ? L * 0.03 : L * 0.16, dh = high ? -d * 0.12 : delta ? 0 : d * 0.3, tc = delta ? L * 0.04 : wc * 0.32;
      var fh = (dd ? 1.05 : wide ? 1.45 : delta ? 2.6 : 1.75) * d, fc = L * (delta ? 0.19 : 0.14), fx = L - fc * 1.04, fsw = fh * (delta ? 1.05 : 0.95), ftc = fc * 0.42;
      var eD = wide ? Math.min(3.0, d * 0.5) : delta ? 1.3 : rear ? d * 0.42 : n >= 4 ? 1.55 : L < 31 ? 1.5 : 1.95, eL = eD * (n >= 4 && !wide ? 2.3 : rear ? 2.3 : 1.9);
      var per = rear ? 0 : n === 8 ? 2 : n === 3 ? 1 : Math.ceil(n / 2), fr = per === 1 ? [0.32] : per === 2 ? [0.3, 0.6] : [0.22, 0.44, 0.66];
      var dome = aew ? 1.3 : 0, H = top + Math.max(fh, dome ? 3.2 : 0) + (hump ? 0 : 0);
      return { L: L, H: H, draw: function (M, o) {
        var d1 = o.detail > 1, i;
        M.fin(fx, top - d * 0.25, fc, fh + d * 0.25, fsw, ftc, false, d1);
        if (n === 3 && !rear) { M.jet(fx - eL * 0.05, top + eD * 0.62, eL * 1.1, eD, d1); }
        M.fus({ L: L, yb: yb, d: d, nose: nose, tail: tail, tip: delta ? 0.42 : 0.36, pointed: delta, endTop: 0.95, endBot: rear || tt ? 0.68 : 0.6 });
        if (hump) {
          var P = M.P.bind(M), hx = L * 0.36, hy = top + d * 0.26;
          var hs = "M" + P(nose * 0.55, top - d * 0.18) + "C" + P(nose * 0.75, hy) + " " + P(nose * 1.3, hy) + " " + P(nose * 1.7, hy) + "L" + P(hx, hy) + "C" + P(hx + L * 0.05, hy) + " " + P(hx + L * 0.06, top) + " " + P(hx + L * 0.1, top);
          M.pen.path(hs + "L" + P(nose, top - d * 0.1) + "Z", 0, "none", M.f); M.path(hs, 1.2);
          M.windows(nose * 1.6, hx - 1, top + d * 0.08, 0.15, 1.0, d1);
        }
        if (dome) { M.line(L * 0.58, top, L * 0.6, top + 1.4, 1); M.line(L * 0.66, top, L * 0.64, top + 1.4, 1); M.ell(L * 0.62, top + 1.85, 4.6, dome / 2.4, 1.1, true); M.line(L * 0.62 - 4.6, top + 1.85, L * 0.62 + 4.6, top + 1.85, 0.5); }
        // cockpit, glazing, windows, doors
        if (delta) { M.poly([[nose * 0.55, yb + d * 0.72], [nose * 0.78, yb + d * 0.9], [nose * 0.95, yb + d * 0.93], [nose * 0.95, yb + d * 0.72]], 0.7, true); M.line(0, yb + d * 0.4, -L * 0.035, yb + d * 0.4, 0.8); }
        else M.poly([[nose * 0.5, yb + d * 0.7], [nose * 0.68, yb + d * 0.86], [nose * 0.93, yb + d * 0.9], [nose * 0.93, yb + d * 0.7]], 0.7, true);
        if (glz) { M.line(nose * 0.12, yb + d * 0.2, nose * 0.35, yb + d * 0.65, 0.5); M.line(nose * 0.05, yb + d * 0.45, nose * 0.45, yb + d * 0.45, 0.5); }
        if (!glz && !aew) {
          if (dd) { M.windows(nose + 1.4, L - tail - 1.5, yb + d * 0.32, 0.17, 1.05, d1); M.windows(nose + 2.4, L - tail - 2.5, yb + d * 0.72, 0.17, 1.05, d1); }
          else M.windows(nose + 1.2, L - tail - 1.2, yb + d * 0.6, d * 0.04, wide ? 1.05 : 0.95, d1);
          M.door(nose + 0.4, yb + d * 0.22, d * 0.22, d * 0.55); M.door(L - tail - d * 0.4, yb + d * 0.22, d * 0.2, d * 0.52);
          if (d1 && !delta) M.line(nose * 0.95, yb + d * 0.42, L - tail * 0.4, yb + d * 0.42, 0.4);
        }
        // tailplane: on top of the fin (T-tail) or on the tail cone
        if (tt) M.wing(fx + fsw * 0.92, top + fh * 0.97, fc * 0.62, d * 0.09, fc * 0.25, d * 0.05, fc * 0.3, 0.9);
        else if (!delta) M.wing(L - tail * 0.66, yb + d * 0.68, L * 0.085, d * 0.1, L * 0.05, d * 0.22, L * 0.03, 0.9);
        // the wing, the gear, then the engines nearest the viewer
        M.wing(wx, wy, wc, wt, sw, dh, tc, 1.1);
        M.gear(nose * 0.78, yb + d * 0.2, wide ? 0.55 : 0.42, wide);
        M.gear(wx + wc * (delta ? 0.5 : 0.62) + sw * 0.08, wy, wide ? 0.62 : delta ? 0.55 : 0.55, wide || high || n >= 4);
        if (wide && n >= 4) M.gear(wx + wc * 0.9, yb + d * 0.15, 0.62, true);
        if (delta) { M.rect(wx + wc * 0.42, wy - 1.25, L * 0.22, 1.25, 1, 0.1, true); M.line(wx + wc * 0.42, wy - 1.25, wx + wc * 0.42 + 0.5, wy, 0.7); M.line(wx + wc * 0.42 + L * 0.11, wy - 1.25, wx + wc * 0.42 + L * 0.11, wy, 0.4); }
        else if (rear) {
          var ex = fx - eL * 0.62, ey = yb + d * 0.8; M.poly([[ex + eL * 0.4, ey], [ex + eL * 0.9, ey], [ex + eL * 1.0, ey - eD * 0.2], [ex + eL * 0.5, ey - eD * 0.2]], 0.8, true, true); M.jet(ex, ey, eL, eD, d1);
          if (n === 3) { var P2 = M.P.bind(M); M.fp("M" + P2(fx - eL * 0.6, top - 0.05) + "Q" + P2(fx - eL * 0.55, top + eD * 0.55) + " " + P2(fx - eL * 0.25, top + eD * 0.55) + "L" + P2(fx + 0.4, top + eD * 0.5) + "L" + P2(fx + 0.4, top - 0.05) + "Z", 1); M.ell(fx - eL * 0.58, top + eD * 0.27, eD * 0.06, eD * 0.27, 0.6); }
        } else {
          fr.forEach(function (f) {
            var ly = wy + dh * f, lx = wx + sw * f, cy = high ? ly - eD * 0.95 : Math.max(eD * 0.5 + 0.3, ly - eD * 0.55), ex = lx - eL * 0.62;
            M.poly([[ex + eL * 0.45, cy + eD * 0.4], [ex + eL * 0.95, cy + eD * 0.4], [lx + wc * (1 - f) * 0.45, ly + (high ? 0 : wt * 0.2)], [lx + wc * 0.05, ly + (high ? 0 : wt * 0.3)]], 0.8, true, true);
            M.jet(ex, cy, eL, eD, d1);
            if (n === 8) M.jet(ex + eL * 0.08, cy - eD * 0.35, eL, eD * 0.6, false);
          });
        }
        return {};
      }, front: { span: b.span >= 10 && b.span <= 100 ? b.span : L * (delta ? 0.42 : 0.95), fw: d * (delta ? 0.9 : 1), fh: d, fy: yb + d / 2, wy: wy + wt * 0.4, dh: dh * 2.4, wt: wt,
        eng: delta ? [[d * 0.9, wy - 0.6, 0.7, 0, 1]] : rear ? [[d * 0.55 + eD * 0.5, yb + d * 0.8, eD / 2, 0]] : fr.map(function (f) { return [d * 0.5 + f * (L * 0.95 / 2 - d * 0.5) * 0.9, high ? wy + dh * f * 2.4 - eD * 0.95 : Math.max(eD * 0.5 + 0.3, wy + dh * f * 2.4 - eD * 0.55), eD / 2, 0]; }),
        cen: n === 3 ? [top + (rear ? eD * 0.3 : eD * 0.62), eD / 2] : null,
        fin: [top - 0.1, fh, Math.max(0.5, d * 0.12)], stab: tt ? [top + fh * 0.97, fc * 2.2] : delta ? null : [yb + d * 0.7, L * 0.33], gear: [[0, wide ? 0.55 : 0.42, yb + d * 0.2], [-(d * 0.5 + 1.2), 0.6, wy], [d * 0.5 + 1.2, 0.6, wy]], dome: dome ? [top + 1.85, 4.2, dome / 2.4] : null } };
    },

    // ---- propeller airliners, bombers and patrol aircraft: straight wing, two or four engines with propellers
    propliner: function (b) {
      var F = flagsOf(b), n = F.n || 2, high = F.has("h"), tdg = F.has("g"), glz = F.has("b"), aew = F.has("o"), old = b.year && b.year < 1950;
      var L = lenOr(b, 8, 60, n >= 4 ? 30 : 20), d = L > 27 ? 3.3 : L > 17 ? 2.6 : 2.0;
      if (glz) d *= 0.88;
      var R = Math.max(1.1, Math.min(2.4, L * 0.072)), eD = R * 0.62, wc = L * 0.15, wt = wc * 0.14, dh0 = high ? -0.1 : d * 0.18;
      var yb = Math.max(tdg ? 1.4 : 1.0, high ? R + 0.4 - (d - wt * 0.7 + dh0 * 0.3 - eD * 0.3) : R + 0.4 - (d * 0.15 + dh0 * 0.3 + eD * 0.12)), top = yb + d;
      var nose = d * (glz ? 1.3 : 1.5), tail = L * 0.28, wx = L * 0.3, wy = high ? top - wt * 0.7 : yb + d * 0.15, sw = L * 0.02, tc = wc * 0.55, eL = wc * 1.25;
      var fh = d * 1.35, fc = L * 0.15, fx = L - fc * 1.02, fsw = fh * (old ? 0.3 : 0.55), ftc = fc * 0.55;
      var per = n === 3 ? 1 : n >= 4 ? 2 : 1, fr = per === 1 ? [0.32] : [0.3, 0.62], nosep = n === 3;
      var cyOf = function (f) { var ly = wy + dh0 * f; return high ? ly - eD * 0.3 : ly + eD * 0.12; };
      return { L: L, H: Math.max(top + fh, aew ? top + 2.6 : 0), draw: function (M, o) {
        var d1 = o.detail > 1;
        M.fin(fx, top - d * 0.25, fc, fh + d * 0.25, fsw, ftc, old, d1);
        M.fus({ L: L, x0: nosep ? 0.5 : 0, yb: yb, d: d, nose: nosep ? 0.8 : nose, tail: tail, tip: nosep ? 0.5 : 0.38, endTop: 0.92, endBot: 0.6 });
        if (aew) { M.line(L * 0.58, top, L * 0.6, top + 1.0, 1); M.line(L * 0.66, top, L * 0.64, top + 1.0, 1); M.ell(L * 0.62, top + 1.45, L * 0.11, 0.42, 1.1, true); }
        if (glz) { var P = M.P.bind(M); for (var g = 0.2; g < 0.95; g += 0.25) M.line(nose * g * 0.5, yb + d * (0.5 - g * 0.3), nose * g, yb + d * (0.85 - g * 0.1), 0.45); M.line(0.1, yb + d * 0.45, nose * 0.9, yb + d * 0.45, 0.45); }
        M.poly([[nose * 0.55, yb + d * 0.72], [nose * 0.75, yb + d * 0.88], [nose * 1.0, yb + d * 0.9], [nose * 1.0, yb + d * 0.72]], 0.7, true);
        if (!glz && !aew) { M.windows(nose + 1.3, L - tail - 1.2, yb + d * 0.6, d * 0.06, 1.1, d1); M.door(L - tail - 1.3, yb + d * 0.2, d * 0.26, d * 0.56); }
        M.wing(L - tail * 0.6, yb + d * 0.62, L * 0.1, d * 0.12, L * 0.015, d * 0.15, L * 0.06, 0.9);
        if (!high) M.wing(wx, wy, wc, wt, sw, dh0, tc, 1.1);
        // gear: mains under the inner engine; a tail wheel or a nose wheel
        var gx = wx + wc * 0.28, gt = high ? cyOf(0.32) - eD * 0.4 : wy;
        if (tdg) { M.gear(gx, gt, Math.min(0.75, R * 0.42), false); M.gear(L - tail * 0.32, yb + d * 0.55, 0.22, false); }
        else { M.gear(nose * 0.85, yb + d * 0.2, 0.38, false); M.gear(gx + wc * 0.2, gt, Math.min(0.6, R * 0.34), L > 25); }
        if (high) M.wing(wx, wy, wc, wt, sw, dh0, tc, 1.1);
        if (nosep) M.prop(0.45, yb + d * 0.5, R * 0.85, d1);
        fr.forEach(function (f) { M.pod(wx + sw * f - eL * 0.32, cyOf(f), eL, eD, R, d1); });
        return {};
      }, front: { span: b.span >= 8 && b.span <= 80 ? b.span : L * 1.3, fw: d, fh: d, fy: yb + d / 2, wy: wy + wt * 0.4, dh: dh0 * 2.4, wt: wt,
        eng: fr.map(function (f) { return [d * 0.5 + f * (L * 1.3 / 2 - d * 0.5) * 0.9, cyOf(f), eD / 2, R]; }), noseprop: nosep ? [yb + d / 2, R * 0.85] : null,
        fin: [top - 0.1, fh, 0.45], stab: [yb + d * 0.62, L * 0.4], gear: tdg ? [[-(d * 0.5 + 2), 0.6, wy], [d * 0.5 + 2, 0.6, wy], [0, 0.22, yb + 0.3]] : [[0, 0.38, yb + d * 0.2], [-(d * 0.5 + 2), 0.55, wy], [d * 0.5 + 2, 0.55, wy]],
        dome: aew ? [top + 1.45, L * 0.11, 0.42] : null } };
    },

    // ---- military transports: high wing, upswept tail with a ramp, gear in fairings on the fuselage sides
    transport: function (b) {
      var F = flagsOf(b), n = F.n || 4, jet = F.has("j"), tt = F.has("t") || jet, tilt = /Osprey|V-22|V-280|tiltrotor/i.test(b.name + " " + b.role);
      var L = lenOr(b, 12, 80, jet ? 47 : 30), d = Math.max(2.4, L * (jet ? 0.13 : 0.14)), yb = 0.9, top = yb + d, nose = d * 1.3, tail = L * 0.32;
      var wx = L * 0.36, wc = L * 0.14, wt = wc * 0.13, wy = top + wt * 0.05, sw = jet ? L * 0.1 : L * 0.02, dh = jet ? -0.3 : 0, tc = wc * 0.5;
      var fh = d * (tt ? 1.25 : 1.35), fc = L * 0.16, fx = L - fc * 1.02, fsw = fh * (tt ? 0.95 : 0.6), ftc = fc * 0.5;
      var R = tilt ? L * 0.33 : Math.max(1.4, d * 0.45), eD = jet ? d * 0.42 : R * (tilt ? 0.3 : 0.55), eL = jet ? eD * 2.2 : wc * 1.1;
      var fr = n >= 4 ? [0.3, 0.62] : [0.36];
      var cyOf = function (f) { return jet ? wy + dh * f - eD * 0.85 : tilt ? wy + wt * 0.5 : wy - eD * 0.3; };
      return { L: L, H: top + Math.max(fh, tilt ? R : 0), draw: function (M, o) {
        var d1 = o.detail > 1;
        M.fin(fx, top - d * 0.25, fc, fh + d * 0.25, fsw, ftc, false, d1);
        M.fus({ L: L, yb: yb, d: d, nose: nose, tail: tail, tip: 0.38, endTop: 0.98, endBot: 0.8 });
        M.fp("M" + M.P(wx - wc * 0.2, top - 0.05) + "Q" + M.P(wx, top + wt * 1.6) + " " + M.P(wx + wc * 0.5, top + wt * 1.5) + "Q" + M.P(wx + wc * 1.3, top + wt * 1.3) + " " + M.P(wx + wc * 1.5, top - 0.05) + "Z", 0.9);
        M.poly([[nose * 0.5, yb + d * 0.72], [nose * 0.7, yb + d * 0.88], [nose * 1.0, yb + d * 0.9], [nose * 1.0, yb + d * 0.72]], 0.7, true);
        M.door(nose + 0.6, yb + d * 0.12, d * 0.22, d * 0.5);
        if (d1) { M.line(L - tail * 0.95, yb + d * 0.08, L - tail * 0.15, yb + d * 0.62, 0.45); M.windows(nose + 2, nose + 6, yb + d * 0.62, 0.13, 1.3, true); }
        if (tt) M.wing(fx + fsw * 0.92, top + fh * 0.97, fc * 0.62, d * 0.08, fc * 0.2, 0, fc * 0.3, 0.9);
        else M.wing(L - tail * 0.5, yb + d * 0.78, L * 0.1, d * 0.09, L * 0.04, d * 0.05, L * 0.05, 0.9);
        // gear in fairings, then the wing and engines
        M.gear(L * 0.43, yb + 0.4, 0.58, false); M.gear(L * 0.53, yb + 0.4, 0.58, false);
        M.rect(L * 0.37, yb - 0.05, L * 0.23, d * 0.34, 1, d * 0.12, true);
        M.gear(nose * 0.7, yb + d * 0.2, 0.45, false);
        M.wing(wx, wy, wc, wt, sw, dh, tc, 1.1);
        fr.forEach(function (f) {
          var cy = cyOf(f), lx = wx + sw * f;
          if (jet) { M.poly([[lx - eL * 0.2, cy + eD * 0.4], [lx + eL * 0.35, cy + eD * 0.4], [lx + wc * 0.5, wy], [lx + wc * 0.05, wy]], 0.8, true, true); M.jet(lx - eL * 0.6, cy, eL, eD, d1); }
          else if (tilt) { M.rect(lx + wc * 0.1, cy - eD / 2, eL * 0.9, eD, 1, eD * 0.4, true); M.prop(lx + wc * 0.05, cy, R, d1); }
          else M.pod(lx - eL * 0.32, cy, eL, eD, R, d1);
        });
        return {};
      }, front: { span: b.span >= 10 && b.span <= 90 ? b.span : L * 1.1, fw: d, fh: d, fy: yb + d / 2, wy: wy + wt * 0.5, dh: dh * 2.4, wt: wt,
        eng: fr.map(function (f) { return [d * 0.5 + (tilt ? 1 : f) * (L * 1.1 / 2 - d * 0.5) * 0.9, cyOf(f), eD / 2, jet ? 0 : R]; }),
        fin: [top - 0.1, fh, 0.5], stab: tt ? [top + fh * 0.97, fc * 2.4] : [yb + d * 0.78, L * 0.4], gear: [[0, 0.45, yb + 0.3], [-(d * 0.5 + 0.1), 0.58, yb + 0.4], [d * 0.5 + 0.1, 0.58, yb + 0.4]] } };
    },

    // ---- business jets: slim fuselage, swept low wing, engines on the rear fuselage, T-tail
    bizjet: function (b) {
      var F = flagsOf(b), n = F.n || 2, L = lenOr(b, 9, 40, 17), d = Math.max(1.6, L * 0.115), yb = 0.95, top = yb + d, nose = d * 2.2, tail = L * 0.3;
      var wx = L * 0.42, wc = L * 0.15, wt = wc * 0.12, wy = yb + d * 0.1, sw = L * 0.11, dh = d * 0.35, tc = wc * 0.35;
      var fh = d * 1.6, fc = L * 0.17, fx = L - fc, fsw = fh * 1.05, ftc = fc * 0.45, eD = d * 0.52, eL = eD * 2.4, ex = fx - eL * 0.7, ey = yb + d * 0.85;
      return { L: L, H: top + fh, draw: function (M, o) {
        var d1 = o.detail > 1;
        M.fin(fx, top - d * 0.25, fc, fh + d * 0.25, fsw, ftc, false, d1);
        M.fus({ L: L, yb: yb, d: d, nose: nose, tail: tail, tip: 0.4, endTop: 0.9, endBot: 0.66 });
        M.poly([[nose * 0.58, yb + d * 0.68], [nose * 0.76, yb + d * 0.88], [nose * 0.96, yb + d * 0.92], [nose * 0.96, yb + d * 0.68]], 0.7, true);
        var x; for (x = nose + 1.1; x < ex - 0.4; x += d * 0.5) M.rect(x, yb + d * 0.46, d * 0.2, d * 0.24, 0.55, d * 0.09);
        M.door(nose + 0.15, yb + d * 0.18, d * 0.3, d * 0.62);
        M.wing(fx + fsw * 0.92, top + fh * 0.97, fc * 0.62, d * 0.09, fc * 0.25, 0.05, fc * 0.3, 0.9);
        M.wing(wx, wy, wc, wt, sw, dh, tc, 1.1);
        M.gear(nose * 0.62, yb + d * 0.2, 0.28, false); M.gear(wx + wc * 0.68, wy, 0.36, false);
        M.poly([[ex + eL * 0.4, ey], [ex + eL * 0.9, ey], [ex + eL * 1.0, ey - eD * 0.2], [ex + eL * 0.5, ey - eD * 0.2]], 0.8, true, true);
        M.jet(ex, ey, eL, eD, d1);
        if (n === 3) M.fp("M" + M.P(fx - eL * 0.6, top - 0.05) + "Q" + M.P(fx - eL * 0.55, top + eD * 0.55) + " " + M.P(fx - eL * 0.25, top + eD * 0.55) + "L" + M.P(fx + 0.3, top + eD * 0.5) + "L" + M.P(fx + 0.3, top - 0.05) + "Z", 1);
        return {};
      }, front: { span: b.span >= 8 && b.span <= 40 ? b.span : L * 0.95, fw: d, fh: d, fy: yb + d / 2, wy: wy + wt * 0.4, dh: dh * 2.4, wt: wt,
        eng: [[d * 0.55 + eD * 0.5, ey, eD / 2, 0]], cen: n === 3 ? [top + eD * 0.3, eD / 2] : null, fin: [top - 0.1, fh, 0.3], stab: [top + fh * 0.97, fc * 2.4], gear: [[0, 0.28, yb + d * 0.2], [-(d * 0.5 + 1.0), 0.36, wy], [d * 0.5 + 1.0, 0.36, wy]] } };
    },

    // ---- military jets: pointed nose, bubble canopy, intakes, thin wing, one or two fins, an afterburner nozzle
    fighter: function (b) {
      var F = flagsOf(b), delta = F.has("d"), twin = F.has("f"), ni = F.has("n"), long = F.has("l"), n = F.n || 1;
      var L = lenOr(b, 7, 45, 16), d = L * 0.135, yb = L * 0.085, top = yb + d, nose = ni ? L * 0.1 : L * 0.3, tail = L * 0.08;
      var wx = L * (delta ? 0.36 : 0.43), wc = L * (delta ? 0.5 : 0.3), wt = d * 0.16, wy = yb + d * 0.32, sw = delta ? 0 : L * 0.1, dh = -d * 0.05, tc = wc * (delta ? 0.04 : 0.3);
      var fh = d * (twin ? 1.35 : 1.5), fc = L * 0.19, fx = L - fc - L * 0.03, fsw = fh * 0.85, ftc = fc * 0.38;
      var c0 = L * (ni ? 0.12 : 0.19), c1 = c0 + L * (long ? 0.22 : 0.13);
      return { L: L, H: top + fh, draw: function (M, o) {
        var d1 = o.detail > 1, P = M.P.bind(M);
        if (twin) M.fin(fx - L * 0.04, top - d * 0.25, fc, fh * 0.97 + d * 0.25, fsw, ftc, false, false);
        M.fin(fx, top - d * 0.25, fc, fh + d * 0.25, fsw, ftc, false, d1);
        M.fus({ L: L, yb: yb, d: d, nose: nose, tail: tail, tip: ni ? 0.5 : 0.42, pointed: !ni, endTop: 0.86, endBot: 0.2 });
        if (ni) { M.ell(0.05, yb + d * 0.5, 0.12, d * 0.4, 1, true); if (d1) M.ell(0.05, yb + d * 0.5, 0.05, d * 0.16, 0.6); }
        else M.line(0, yb + d * 0.42, -L * 0.035, yb + d * 0.42, 0.9);
        M.fp("M" + P(c0, top - d * 0.05) + "Q" + P(c0 + (c1 - c0) * 0.35, top + d * 0.62) + " " + P(c0 + (c1 - c0) * 0.62, top + d * 0.52) + "Q" + P(c1 + (c1 - c0) * 0.1, top + d * 0.4) + " " + P(c1 + L * 0.07, top - d * 0.02) + "Z", 1);
        if (long) M.line(c0 + (c1 - c0) * 0.52, top + d * 0.56, c0 + (c1 - c0) * 0.5, top, 0.5);
        if (!ni) { M.poly([[L * 0.29, yb + d * 0.62], [L * 0.33, yb + d * 0.1], [L * 0.56, yb + d * 0.1], [L * 0.56, yb + d * 0.62]], 0.9, true, true); if (d1) M.line(L * 0.305, yb + d * 0.56, L * 0.335, yb + d * 0.16, 0.45); }
        M.rect(L - L * 0.05, yb + d * 0.22, L * 0.05, d * 0.56, 0.9, 0, true); if (d1) M.line(L - L * 0.035, yb + d * 0.22, L - L * 0.035, yb + d * 0.78, 0.4);
        if (!delta) M.wing(L - L * 0.21, yb + d * 0.36, L * 0.15, wt * 0.8, L * 0.04, -0.1, L * 0.04, 0.9);
        M.wing(wx, wy, wc, wt, sw, dh, tc, 1.1);
        M.gear(L * 0.2, yb + d * 0.15, L * 0.022, false); M.gear(wx + wc * 0.55, wy, L * 0.03, false);
        if (!long && d1) { var mx = wx + wc * 0.15, my = wy - L * 0.03; M.rect(mx, my - L * 0.012, L * 0.2, L * 0.024, 0.8, L * 0.008, true); M.line(mx + L * 0.17, my, mx + L * 0.2, my - L * 0.03, 0.6); M.line(mx + L * 0.06, wy, mx + L * 0.06, my + L * 0.012, 0.6); }
        return {};
      }, front: { span: b.span >= 5 && b.span <= 45 ? b.span : L * (delta ? 0.55 : 0.65), fw: d * (n > 1 ? 1.5 : 1.1), fh: d, fy: yb + d / 2, wy: wy + wt * 0.4, dh: dh * 2, wt: wt,
        eng: ni ? [] : [[d * (n > 1 ? 0.75 : 0.55) + d * 0.18, yb + d * 0.38, d * 0.22, 0, 1]], fin: [top - 0.1, fh, 0.25], twin: twin ? d * 0.55 : 0, stab: delta ? null : [yb + d * 0.38, L * 0.38],
        gear: [[0, L * 0.022, yb + d * 0.15], [-(d * 0.9 + L * 0.05), L * 0.03, wy], [d * 0.9 + L * 0.05, L * 0.03, wy]], canopy: [top, d * 0.3, d * 0.5] } };
    },

    // ---- single-engine propeller warplanes and trainers: nose propeller, low wing, a canopy, a tail wheel
    warbird: function (b) {
      var F = flagsOf(b), radial = F.has("x"), long = F.has("l");
      var L = lenOr(b, 5, 18, 9.4), d = L * 0.165, R = L * 0.175, yb = Math.max(1.0, R + 0.3 - d * 0.5), top = yb + d, x0 = 0.45, cy = yb + d * 0.5;
      var wx = L * 0.2, wc = L * 0.2, wt = d * 0.18, wy = yb + d * 0.12, fh = d * 0.95, fc = L * 0.15, fx = L * 0.84;
      var c0 = L * 0.34, c1 = c0 + L * (long ? 0.28 : 0.15);
      return { L: L, H: Math.max(cy + R, top + d * 0.55), draw: function (M, o) {
        var d1 = o.detail > 1, P = M.P.bind(M);
        M.fin(fx, yb + d * 0.6, fc, fh + d * 0.12, 0, 0, true, d1);
        M.fus({ L: L - x0, x0: x0, yb: yb, d: d, nose: radial ? 0.55 : L * 0.17, tail: L * 0.5, tip: 0.5, endTop: 0.78, endBot: 0.6 });
        if (radial) { M.ell(x0 + 0.08, cy, 0.1, d * 0.46, 0.8); if (d1) M.line(x0 + L * 0.1, top - 0.02, x0 + L * 0.1, yb + 0.02, 0.5); }
        else if (d1) { for (var e = 0; e < 3; e++) M.line(x0 + L * 0.06 + e * L * 0.03, yb + d * 0.74, x0 + L * 0.075 + e * L * 0.03, yb + d * 0.74, 1.2); }
        M.fp("M" + P(c0, top - d * 0.04) + "Q" + P(c0 + (c1 - c0) * 0.25, top + d * 0.52) + " " + P(c0 + (c1 - c0) * 0.55, top + d * 0.5) + "L" + P(c1, top + d * 0.42) + "Q" + P(c1 + L * 0.06, top + d * 0.2) + " " + P(c1 + L * 0.1, top - d * 0.05) + "Z", 1);
        if (d1) { M.line(c0 + (c1 - c0) * 0.3, top + d * 0.48, c0 + (c1 - c0) * 0.28, top, 0.45); if (long) M.line(c0 + (c1 - c0) * 0.65, top + d * 0.47, c0 + (c1 - c0) * 0.65, top, 0.45); }
        M.wing(L * 0.83, yb + d * 0.56, L * 0.11, d * 0.1, L * 0.01, d * 0.1, L * 0.07, 0.9);
        M.gear(L * 0.93, yb + d * 0.6, 0.13, false);
        M.wing(wx, wy, wc, wt, L * 0.02, d * 0.25, wc * 0.55, 1.1);
        M.gear(wx + wc * 0.12, wy, L * 0.04, false);
        M.prop(x0 + 0.02, cy, R, d1);
        return {};
      }, front: { span: b.span >= 6 && b.span <= 30 ? b.span : L * 1.2, fw: d * 0.9, fh: d, fy: cy, wy: wy + wt * 0.4, dh: d * 0.6, wt: wt, noseprop: [cy, R], eng: [],
        fin: [top - 0.1, fh, 0.2], stab: [yb + d * 0.56, L * 0.4], gear: [[-(L * 0.17), L * 0.04, wy], [L * 0.17, L * 0.04, wy], [0, 0.13, yb + 0.2]], canopy: [top, d * 0.28, d * 0.45] } };
    },

    // ---- biplanes and triplanes: two (or three) wings with struts and bracing wires, nose propeller, tail skid
    biplane: function (b) {
      var F = flagsOf(b), tri = F.has("y"), radial = F.has("x"), n = F.n || 1;
      var L = lenOr(b, 4, 30, 7), k = L / 7, d = 1.1 * k, R = (n > 1 ? 1.4 : 1.25) * k, yb = Math.max(0.95 * k, n > 1 ? 1.0 * k : R + 0.25 * k - d * 0.5), top = yb + d, x0 = 0.35 * k, cy = yb + d * 0.5;
      var wx = L * 0.2, wc = L * (n > 1 ? 0.15 : 0.2), wt = 0.14 * k, wy = yb + d * 0.05, ux = wx - L * 0.04, uy = top + (tri ? 0.85 : 0.6) * k + (n > 1 ? 0.6 * k : 0), my = yb + d * 0.6;
      return { L: L, H: Math.max(uy + wt * 1.2, cy + R), draw: function (M, o) {
        var d1 = o.detail > 1;
        M.fin(L * 0.86, yb + d * 0.55, L * 0.12, d * 0.9, 0, 0, true, d1);
        M.fus({ L: L - x0, x0: x0, yb: yb, d: d, nose: radial ? 0.45 * k : 0.9 * k, tail: L * 0.52, tip: 0.5, endTop: 0.74, endBot: 0.58 });
        if (radial) M.ell(x0 + 0.06 * k, cy, 0.08 * k, d * 0.45, 0.8);
        M.poly([[L * 0.4, top], [L * 0.42, top + 0.28 * k], [L * 0.46, top + 0.28 * k]], 0.8);
        M.wing(L * 0.84, yb + d * 0.5, L * 0.11, 0.1 * k, 0, 0.05 * k, L * 0.08, 0.9);
        M.line(L * 0.9, yb + d * 0.55, L * 0.95, 0.05, 1);
        M.line(L * 0.13, yb, L * 0.19, 0.38 * k, 1); M.line(L * 0.26, yb, L * 0.19, 0.38 * k, 1); M.gear(L * 0.19, 0.38 * k, 0.38 * k, false);
        M.wing(wx, wy, wc, wt, 0, 0.1 * k, wc, 1.1);
        if (tri) M.wing(wx - L * 0.02, my, wc, wt, 0, 0.05, wc, 1);
        var s1 = [wx + wc * 0.15, ux + wc * 0.15], s2 = [wx + wc * 0.82, ux + wc * 0.82];
        M.line(s1[0], wy + wt, s1[1], uy, 1); M.line(s2[0], wy + wt, s2[1], uy, 1);
        M.line(L * 0.24, top, ux + wc * 0.3, uy, 0.8); M.line(L * 0.3, top, ux + wc * 0.7, uy, 0.8);
        if (d1) { M.line(s1[0], wy + wt, s2[1], uy, 0.35); M.line(s2[0], wy + wt, s1[1], uy, 0.35); }
        M.wing(ux, uy, wc, wt, 0, 0.05 * k, wc, 1.1);
        if (n > 1) M.pod(wx - L * 0.05, (wy + uy) / 2, wc * 1.3, 0.8 * k, R, d1);
        else M.prop(x0 + 0.02, cy, R, d1);
        return {};
      }, front: { span: b.span >= 4 && b.span <= 45 ? b.span : L * 1.15, fw: d * 0.85, fh: d, fy: cy, wy: wy + wt * 0.5, dh: 0.25 * k, wt: wt, upper: [uy + wt * 0.5, 0.15 * k], mid: tri ? my : 0,
        noseprop: n > 1 ? null : [cy, R], eng: n > 1 ? [[L * 0.3, (wy + uy) / 2, 0.4 * k, R]] : [], fin: [top - 0.1, d * 0.9, 0.12], stab: [yb + d * 0.5, L * 0.4], gear: [[-(0.5 * k), 0.38 * k, yb], [0.5 * k, 0.38 * k, yb]] } };
    },

    // ---- light aircraft: high or low wing, cabin windows, nose propeller (or two on the wings), tricycle or tail wheel
    light: function (b) {
      var F = flagsOf(b), high = F.has("h"), tdg = F.has("g"), n = F.f.indexOf("0") >= 0 ? 0 : F.n || 1;
      var L = lenOr(b, 5, 20, 8.3), k = L / 8.3, d = 1.45 * k, R = 0.95 * k, yb = tdg ? Math.max(0.95 * k, R + 0.25 * k - d * 0.45) : 0.75 * k, top = yb + d;
      var x0 = n === 1 ? 0.3 * k : 0, nose = n === 1 ? 1.2 * k : 1.4 * k, wt = 0.2 * k, wc = L * 0.18, wx = L * (high ? 0.28 : 0.25), wy = high ? top - wt * 0.2 : yb + d * 0.08, dh = high ? 0.08 : d * 0.22;
      var cyOf = function () { return high ? wy - 0.3 * k : wy + 0.28 * k; };
      return { L: L, H: Math.max(top + d * 0.95, wy + wt + 0.3), draw: function (M, o) {
        var d1 = o.detail > 1, wsx = x0 + nose;
        M.fin(L * 0.84, yb + d * 0.6, L * 0.15, d * 0.95, d * 0.66, L * 0.075, false, d1);
        M.fus({ L: L - x0, x0: x0, yb: yb, d: d, nose: nose, tail: L * 0.48, tip: n === 1 ? 0.45 : 0.4, pointed: n !== 1, endTop: 0.74, endBot: 0.6 });
        M.line(wsx - 0.15 * k, yb + d * 0.7, wsx + 0.55 * k, top - 0.03, 0.8);
        M.rect(wsx + 0.65 * k, yb + d * 0.55, 1.3 * k, d * 0.35, 0.6, 0.08 * k); if (d1) M.line(wsx + 1.3 * k, yb + d * 0.55, wsx + 1.3 * k, yb + d * 0.9, 0.5);
        if (d1) M.door(wsx + 0.7 * k, yb + d * 0.12, 0.9 * k, d * 0.38);
        M.wing(L * 0.84, yb + d * 0.56, L * 0.1, 0.12 * k, 0, 0.05 * k, L * 0.08, 0.9);
        if (tdg) { M.gear(L * 0.2, yb + 0.1, 0.3 * k, false); M.gear(L * 0.94, yb + d * 0.58, 0.1 * k, false); }
        else if (n) { M.gear(x0 + nose * 0.55, yb + 0.1, 0.22 * k, false); M.line(L * 0.4, yb + 0.1, L * 0.43, 0.3 * k, 1.2); M.gear(L * 0.43, 0.3 * k, 0.3 * k, false); }
        else { M.gear(L * 0.3, yb + 0.1, 0.32 * k, false); M.gear(L * 0.94, yb + d * 0.58, 0.12 * k, false); }
        if (high) M.line(L * 0.37, yb + d * 0.2, wx + wc * 0.3, wy, 1);
        M.wing(wx, wy, wc, wt, 0, dh, wc, 1.1);
        if (n === 1) M.prop(x0 + 0.02, yb + d * 0.48, R, d1);
        else if (n > 1) M.pod(wx - 0.55 * k, cyOf(), wc * 1.05, 0.62 * k, R, d1);
        return {};
      }, front: { span: b.span >= 6 && b.span <= 30 ? b.span : L * 1.3, fw: d * 0.85, fh: d, fy: yb + d / 2, wy: wy + wt * 0.5, dh: dh * 2.5, wt: wt, struts: high ? [yb + d * 0.2] : null,
        noseprop: n === 1 ? [yb + d * 0.48, R] : null, eng: n > 1 ? [[L * 0.3, cyOf(), 0.31 * k, R]] : [], fin: [top - 0.1, d * 0.95, 0.15], stab: [yb + d * 0.56, L * 0.38],
        gear: tdg ? [[-(0.9 * k), 0.3 * k, yb + 0.1], [0.9 * k, 0.3 * k, yb + 0.1]] : [[0, 0.22 * k, yb + 0.1], [-(1.1 * k), 0.3 * k, yb + 0.1], [1.1 * k, 0.3 * k, yb + 0.1]] } };
    },

    // ---- gliders: slim pod and boom, long thin wing, T-tail, a single wheel
    glider: function (b) {
      var L = lenOr(b, 4, 14, 7.2), k = L / 7.2, d = 0.95 * k, yb = 0.28 * k, top = yb + d, wt = 0.13 * k, wy = top - wt * 0.6;
      return { L: L, H: yb + d * 0.5 + 1.25 * k, draw: function (M, o) {
        var d1 = o.detail > 1, P = M.P.bind(M);
        M.fin(L * 0.86, yb + d * 0.45, L * 0.13, 1.2 * k, 0.5 * k, L * 0.07, false, d1);
        M.fus({ L: L, yb: yb, d: d, nose: 1.8 * k, tail: L * 0.62, tip: 0.42, endTop: 0.62, endBot: 0.42 });
        M.fp("M" + P(L * 0.05, top - d * 0.25) + "Q" + P(L * 0.1, top + d * 0.32) + " " + P(L * 0.2, top + d * 0.2) + "Q" + P(L * 0.3, top + d * 0.1) + " " + P(L * 0.34, top - d * 0.06) + "Z", 1);
        M.wing(L * 0.86 + 0.5 * k, yb + d * 0.45 + 1.2 * k, L * 0.08, 0.07 * k, 0, 0, L * 0.06, 0.9);
        M.gear(L * 0.34, yb + 0.05, 0.2 * k, false); M.line(L * 0.05, yb + d * 0.15, L * 0.15, 0.02, 0.9);
        M.wing(L * 0.33, wy, 0.95 * k, wt, 0.1 * k, 0.3 * k, 0.4 * k, 1.1);
        return {};
      }, front: { span: b.span >= 8 && b.span <= 35 ? b.span : 15, fw: d * 0.7, fh: d, fy: yb + d / 2, wy: wy + wt * 0.5, dh: 0.9 * k, wt: wt * 0.8, eng: [],
        fin: [yb + d * 0.45, 1.2 * k, 0.1], stab: [yb + d * 0.45 + 1.2 * k, 3.0 * k], gear: [[0, 0.2 * k, yb]] } };
    },

    // ---- helicopters: cabin and tail boom, main rotor on a mast, tail rotor (or tandem or coaxial rotors), skids or wheels
    helicopter: function (b) {
      var F = flagsOf(b), skid = F.has("s"), tandem = F.has("k"), coax = F.has("c"), attack = F.has("a");
      var Lf = lenOr(b, 6, 32, tandem ? 15.5 : 12.5), k = Lf / (tandem ? 15.5 : 12.5), R = tandem ? Lf * 0.38 : (attack ? 6.6 : 7.2) * k;
      var ch = (tandem ? 3.2 : attack ? 1.55 : 2.0) * k, yb = (skid ? 0.45 : 0.6) * k, cl = tandem ? Lf : Lf * (attack ? 0.45 : 0.42);
      var mx = tandem ? Lf * 0.1 : cl * 0.68, x0 = Math.max(0, R - mx), m2 = tandem ? Lf * 0.88 : 0, L = x0 + Math.max(Lf + 0.4 * k, (tandem ? m2 : mx) + R);
      var ry = yb + ch + (tandem ? 0.9 : 1.0) * k, ry2 = tandem ? yb + ch + 2.3 * k : 0, xe = x0 + Lf * 0.95;
      return { L: L, H: Math.max(ry, ry2) + (coax ? 1.0 * k : 0.3 * k), draw: function (M, o) {
        var d1 = o.detail > 1, P = M.P.bind(M);
        var rotor = function (x, y) { M.line(x, y - 0.6 * k, x, y, 1.2); M.path("M" + P(x - R, y - 0.25 * k) + "Q" + P(x, y + 0.08 * k) + " " + P(x + R, y - 0.25 * k), 1.1); M.rect(x - 0.35 * k, y - 0.12 * k, 0.7 * k, 0.24 * k, 0.8, 0.05 * k, true); };
        if (tandem) {
          M.fp("M" + P(x0, yb + ch * 0.5) + "C" + P(x0, yb + ch * 0.95) + " " + P(x0 + 0.8 * k, yb + ch) + " " + P(x0 + 1.6 * k, yb + ch) + "L" + P(x0 + Lf * 0.78, yb + ch) + "L" + P(x0 + Lf * 0.83, yb + ch + 1.6 * k) + "L" + P(x0 + Lf * 0.97, yb + ch + 1.6 * k) + "L" + P(x0 + Lf, yb + ch * 0.55) + "L" + P(x0 + Lf * 0.92, yb) + "L" + P(x0 + 1.0 * k, yb) + "Q" + P(x0, yb) + " " + P(x0, yb + ch * 0.5) + "Z", 1.2);
          M.poly([[x0 + 0.15 * k, yb + ch * 0.6], [x0 + 0.5 * k, yb + ch * 0.92], [x0 + 1.5 * k, yb + ch * 0.92], [x0 + 1.5 * k, yb + ch * 0.6]], 0.7, true);
          M.windows(x0 + 2.5 * k, x0 + Lf * 0.7, yb + ch * 0.62, 0.18 * k, 1.1 * k, d1); M.door(x0 + 2.0 * k, yb + 0.15 * k, 0.8 * k, ch * 0.6);
          M.rect(x0 + mx - 1.0 * k, yb + ch - 0.05, 2.0 * k, 0.5 * k, 0.9, 0.15 * k, true);
          M.gear(x0 + 2.2 * k, yb + 0.2, 0.42 * k, false); M.gear(x0 + Lf * 0.62, yb + 0.2, 0.42 * k, false); M.gear(x0 + Lf * 0.86, yb + 0.2, 0.42 * k, false);
          rotor(x0 + mx, ry); rotor(x0 + m2, ry2);
          return {};
        }
        var tailTop = yb + ch * (attack ? 0.75 : 0.7), tailBot = yb + ch * (attack ? 0.55 : 0.52);
        M.fp("M" + P(xe - 1.3 * k, tailTop - 0.05) + "L" + P(xe - 0.2 * k, yb + ch * 1.5) + "L" + P(xe + 0.35 * k, yb + ch * 1.5) + "L" + P(xe + 0.15 * k, tailBot) + "Z", 1);
        M.fp("M" + P(x0, yb + ch * 0.42) + "C" + P(x0, yb + ch * 0.95) + " " + P(x0 + cl * 0.25, yb + ch) + " " + P(x0 + cl * 0.4, yb + ch) + "L" + P(x0 + cl, yb + ch) +
          "Q" + P(x0 + cl * 1.12, yb + ch) + " " + P(x0 + cl * 1.22, tailTop) + "L" + P(xe, tailTop) + "L" + P(xe, tailBot) + "L" + P(x0 + cl * 1.18, tailBot - ch * 0.05) +
          "Q" + P(x0 + cl * 1.0, yb) + " " + P(x0 + cl * 0.88, yb) + "L" + P(x0 + cl * 0.2, yb) + "Q" + P(x0, yb) + " " + P(x0, yb + ch * 0.42) + "Z", 1.2);
        if (attack) { M.poly([[x0 + cl * 0.05, yb + ch * 0.6], [x0 + cl * 0.22, yb + ch * 1.15], [x0 + cl * 0.5, yb + ch * 1.15], [x0 + cl * 0.55, yb + ch]], 0.9, true, true); M.line(x0 + cl * 0.33, yb + ch * 1.15, x0 + cl * 0.32, yb + ch * 0.9, 0.5); M.line(x0, yb + ch * 0.35, x0 - 0.5 * k, yb + ch * 0.2, 1.2); }
        else M.fp("M" + P(x0 + cl * 0.03, yb + ch * 0.48) + "Q" + P(x0 + cl * 0.1, yb + ch * 0.93) + " " + P(x0 + cl * 0.36, yb + ch * 0.95) + "L" + P(x0 + cl * 0.36, yb + ch * 0.5) + "Z", 0.7);
        if (!attack) { M.door(x0 + cl * 0.45, yb + ch * 0.12, cl * 0.38, ch * 0.75); if (d1) M.rect(x0 + cl * 0.5, yb + ch * 0.5, cl * 0.28, ch * 0.3, 0.5, 0.06 * k); }
        M.rect(x0 + cl * 0.38, yb + ch - 0.05, cl * 0.72, 0.55 * k, 0.9, 0.2 * k, true);
        if (d1) M.ell(x0 + cl * 1.08, yb + ch + 0.25 * k, 0.12 * k, 0.2 * k, 0.6);
        M.wing(x0 + Lf * 0.72, tailBot - 0.05, 0.9 * k, 0.12 * k, 0, 0.05, 0.6 * k, 0.8);
        if (attack) { M.wing(x0 + cl * 0.6, yb + ch * 0.45, 1.4 * k, 0.16 * k, 0, 0, 1.2 * k, 0.9); M.rect(x0 + cl * 0.58, yb + ch * 0.12, 1.6 * k, 0.32 * k, 0.9, 0.14 * k, true); }
        if (!coax) { var tx = xe - 0.05 * k, ty = yb + ch * 1.12; M.circle(tx, ty, 1.25 * k, 0.4); M.line(tx - 0.2 * k, ty - 1.2 * k, tx + 0.2 * k, ty + 1.2 * k, 0.9); M.circle(tx, ty, 0.12 * k, 0.8, true); }
        if (skid) {
          M.line(x0 + cl * 0.3, yb + 0.05, x0 + cl * 0.26, 0.1 * k, 1.1); M.line(x0 + cl * 0.88, yb + 0.05, x0 + cl * 0.92, 0.1 * k, 1.1);
          M.path("M" + P(x0 + cl * 0.02, 0.32 * k) + "Q" + P(x0 + cl * 0.06, 0.07 * k) + " " + P(x0 + cl * 0.18, 0.07 * k) + "L" + P(x0 + cl * 1.12, 0.07 * k), 1.5);
        } else { M.gear(x0 + cl * 0.16, yb + 0.1, 0.3 * k, false); M.gear(x0 + cl * 0.82, yb + 0.1, 0.38 * k, false); if (!attack) M.gear(xe - 0.4 * k, tailBot, 0.15 * k, false); }
        rotor(x0 + mx, ry); if (coax) rotor(x0 + mx, ry + 1.0 * k);
        return {};
      }, front: { heli: true, span: R * 2, fw: (tandem ? 2.6 : attack ? 1.0 : 2.0) * k, fh: ch, fy: yb + ch / 2, rotor: [ry, R], rotor2: coax ? ry + 1.0 * k : tandem ? ry2 : 0, skids: skid ? 1.1 * k : 0,
        stub: attack ? [yb + ch * 0.5, 2.2 * k] : null, gear: skid ? [] : [[-(1.2 * k), 0.38 * k, yb + 0.1], [1.2 * k, 0.38 * k, yb + 0.1], [0, 0.3 * k, yb + 0.1]], fin: [yb + ch * 0.5, ch * 1.0, 0.2 * k] } };
    },

    // ---- drones: slim body, satellite bulge on the nose, long straight wing, V-tail, pusher propeller or a jet on top
    drone: function (b) {
      var F = flagsOf(b), jet = F.has("j"), L = lenOr(b, 2, 20, 11), k = L / 11, d = 0.95 * k, yb = 0.75 * k, top = yb + d, wy = yb + d * 0.72, wt = 0.16 * k, cy = yb + d * 0.55;
      return { L: L, H: top + (jet ? 1.6 * k : 0.6 * k), draw: function (M, o) {
        var d1 = o.detail > 1, P = M.P.bind(M);
        M.ell(L * 0.14, top - d * 0.15, L * 0.11, d * 0.45, 1, true);
        if (jet) M.poly([[L * 0.8, top - 0.1], [L * 0.9, top + 1.3 * k], [L * 0.96, top + 1.3 * k], [L * 0.96, top - 0.1]], 1, true, true);
        M.fus({ L: L, yb: yb, d: d, nose: L * 0.2, tail: L * 0.32, tip: 0.5, endTop: 0.72, endBot: 0.38 });
        if (jet) M.jet(L * 0.55, top + 0.35 * k, L * 0.28, 0.7 * k, d1);
        else { M.poly([[L * 0.8, yb + d * 0.45], [L * 0.9, yb - 0.4 * k], [L * 0.95, yb - 0.4 * k], [L * 0.93, yb + d * 0.4]], 1, true, true); M.line(L * 0.86, yb + d * 0.3, L * 0.85, 0.15 * k, 0.8); }
        M.gear(L * 0.15, yb + 0.05, 0.18 * k, false); M.gear(L * 0.5, yb + 0.05, 0.22 * k, false);
        M.wing(L * 0.42, wy, 1.0 * k, wt, 0.2 * k, 0.15 * k, 0.6 * k, 1.1);
        if (!jet) M.prop(L + 0.1 * k, cy, 0.85 * k, d1);
        return {};
      }, front: { span: b.span >= 3 && b.span <= 45 ? b.span : 15 * k, fw: d * 0.8, fh: d, fy: yb + d / 2, wy: wy + wt * 0.5, dh: 0.2 * k, wt: wt, eng: jet ? [[0, top + 0.35 * k, 0.35 * k, 0]] : [],
        noseprop: jet ? null : [cy, 0.85 * k], vtail: [jet ? top : yb + d * 0.3, jet ? 1.3 * k : -0.9 * k, 1.3 * k], gear: [[0, 0.18 * k, yb], [-(0.8 * k), 0.22 * k, yb], [0.8 * k, 0.22 * k, yb]] } };
    }
  };
  function layout(b) { var f = FORM[b.form] || FORM.jetliner; return f(b); }

  // the ground under the aircraft: a runway edge across the whole box, with a dashed centre line on big prints
  function runway(pen, x0, x1, gy, s, w, c, detail) {
    pen.line(x0, gy, x1, gy, w * 1.3, c);
    if (detail > 1) { var d = "", step = 1.6 * s, len = 0.9 * s, y = gy + 0.32 * s; for (var x = x0 + step * 0.3; x + len < x1; x += step) d += "M" + r1(x) + " " + r1(y) + "h" + r1(len); pen.path(d, w * 0.8, c); }
  }
  // draws the aircraft fitted into box; returns where it went
  function drawPlane(pen, b, box, o) {
    if (CUR) return drawTrace(pen, CUR, box, o);
    var G = layout(b), below = 0.06 * G.L + 0.3, s = Math.min(box.w / (G.L * 1.07), box.h / (G.H + below));
    var tot = (G.H + below) * s, gy = box.y + (box.h - tot) / 2 + G.H * s, ox = box.x + (box.w - G.L * s) / 2 + G.L * 0.02 * s;
    runway(pen, box.x, box.x + box.w, gy, s, o.w, o.c, o.detail);
    var M = new Model(pen, ox, gy, s, o.w, o.c, o.fill);
    G.draw(M, o);
    return { from: ox, to: ox + G.L * s, top: gy - G.H * s, bottom: gy + below * s, ground: gy, s: s };
  }

  // ---- the front view (head-on), for the blueprint style
  function frontView(pen, b, box, o) {
    if (CUR) return photoStamp(pen, kind(b), box, o.c, o.w);
    var G = layout(b), F = G.front, half = F.span / 2, Ht = G.H;
    var s = Math.min(box.w / (F.span * 1.06), box.h / (Ht + 0.8)), gy = box.y + (box.h + (Ht + 0.4) * s) / 2 - 0.4 * s, cx = box.x + box.w / 2, M = new Model(pen, cx, gy, s, o.w, o.c, o.fill);
    pen.line(box.x, gy, box.x + box.w, gy, o.w * 1.1, o.c);
    var sides = [-1, 1];
    if (F.heli) {
      if (F.fin) M.rect(-F.fin[2] / 2, F.fin[0], F.fin[2], F.fin[1], 0.9, 0, true);
      M.rect(-F.fw / 2, F.fy - F.fh / 2, F.fw, F.fh, 1.2, F.fw * 0.42, true);
      M.poly([[-F.fw * 0.38, F.fy + F.fh * 0.05], [-F.fw * 0.3, F.fy + F.fh * 0.38], [F.fw * 0.3, F.fy + F.fh * 0.38], [F.fw * 0.38, F.fy + F.fh * 0.05]], 0.7, true);
      M.rect(-F.fw * 0.3, F.fy + F.fh / 2 - 0.05, F.fw * 0.6, 0.5, 0.9, 0.15, true);
      if (F.stub) sides.forEach(function (sd) { M.line(sd * F.fw / 2, F.stub[0], sd * F.stub[1], F.stub[0] - 0.1, 1.4); M.circle(sd * F.stub[1], F.stub[0] - 0.4, 0.28, 0.9, true); });
      [F.rotor[0]].concat(F.rotor2 ? [F.rotor2] : []).forEach(function (ry) { M.line(0, F.fy + F.fh / 2, 0, ry, 1.2); M.path("M" + M.P(-F.rotor[1], ry - 0.35) + "Q" + M.P(0, ry + 0.1) + " " + M.P(F.rotor[1], ry - 0.35), 1.1); M.rect(-0.3, ry - 0.12, 0.6, 0.24, 0.8, 0.05, true); });
      if (F.skids) sides.forEach(function (sd) { M.line(sd * F.fw * 0.3, F.fy - F.fh / 2, sd * F.skids, 0.12, 1.1); M.rect(sd * F.skids - 0.1, 0, 0.2, 0.14, 1.2, 0.05, true); });
      (F.gear || []).forEach(function (g) { M.line(g[0], g[2], g[0], g[1], 1.1); M.rect(g[0] - g[1] * 0.35, 0, g[1] * 0.7, g[1] * 2, 1, g[1] * 0.3, true); });
      return;
    }
    // tail first (behind), then the wings, the fuselage, the engines and propellers, the gear
    if (F.fin) { if (F.twin) sides.forEach(function (sd) { M.poly([[sd * F.twin, F.fin[0]], [sd * (F.twin + F.fin[1] * 0.25), F.fin[0] + F.fin[1]], [sd * (F.twin + F.fin[1] * 0.25 - F.fin[2]), F.fin[0] + F.fin[1]], [sd * (F.twin - F.fin[2] * 1.2), F.fin[0]]], 1, true, true); });
      else M.poly([[-F.fin[2], F.fin[0]], [-F.fin[2] * 0.45, F.fin[0] + F.fin[1]], [F.fin[2] * 0.45, F.fin[0] + F.fin[1]], [F.fin[2], F.fin[0]]], 1, true, true); }
    if (F.vtail) sides.forEach(function (sd) { M.line(sd * 0.1, F.vtail[0], sd * F.vtail[2], F.vtail[0] + F.vtail[1], 1.4); });
    if (F.stab) M.poly([[-F.stab[1] / 2, F.stab[0] + 0.05], [F.stab[1] / 2, F.stab[0] + 0.05], [F.stab[1] / 2, F.stab[0] - 0.08], [-F.stab[1] / 2, F.stab[0] - 0.08]], 0.9, true, true);
    if (F.dome) { M.line(-0.5, F.fy + F.fh / 2, -0.3, F.dome[0], 1); M.line(0.5, F.fy + F.fh / 2, 0.3, F.dome[0], 1); M.ell(0, F.dome[0], F.dome[1], F.dome[2], 1, true); }
    var wing = function (y, dh, t) { sides.forEach(function (sd) { M.poly([[sd * F.fw * 0.3, y + t / 2], [sd * half, y + dh + t * 0.2], [sd * half, y + dh - t * 0.2], [sd * F.fw * 0.3, y - t / 2]], 1.1, true, true); }); };
    if (F.struts) sides.forEach(function (sd) { M.line(sd * F.fw * 0.45, F.struts[0], sd * half * 0.45, F.wy + F.dh * 0.45, 1); });
    wing(F.wy, F.dh, F.wt);
    if (F.mid) wing(F.mid, F.dh * 0.6, F.wt);
    if (F.upper) { sides.forEach(function (sd) { M.line(sd * half * 0.78, F.wy + F.dh * 0.78, sd * half * 0.8, F.upper[0] + F.dh * 0.8, 1); M.line(sd * F.fw * 0.3, F.fy + F.fh * 0.45, sd * F.fw * 0.6, F.upper[0], 0.8); }); wing(F.upper[0], F.dh, F.upper[1]); }
    M.ell(0, F.fy, F.fw / 2, F.fh / 2, 1.2, true);
    if (F.canopy) M.path("M" + M.P(-F.canopy[1], F.canopy[0] - 0.05) + "Q" + M.P(-F.canopy[1], F.canopy[0] + F.canopy[2]) + " " + M.P(0, F.canopy[0] + F.canopy[2]) + "Q" + M.P(F.canopy[1], F.canopy[0] + F.canopy[2]) + " " + M.P(F.canopy[1], F.canopy[0] - 0.05), 0.9, M.f);
    else if (!F.noseprop) M.path("M" + M.P(-F.fw * 0.32, F.fy + F.fh * 0.18) + "Q" + M.P(0, F.fy + F.fh * 0.3) + " " + M.P(F.fw * 0.32, F.fy + F.fh * 0.18), 0.7);
    if (F.cen) M.circle(0, F.cen[0], F.cen[1], 1, true);
    (F.eng || []).forEach(function (e) {
      var xs = e[0] ? sides.map(function (sd) { return sd * e[0]; }) : [0];
      xs.forEach(function (x) {
        if (e[4]) { M.rect(x - e[2], e[1] - e[2], e[2] * 2, e[2] * 2, 1, e[2] * 0.25, true); return; }
        M.circle(x, e[1], e[2], 1, true); M.circle(x, e[1], e[2] * 0.62, 0.5); M.circle(x, e[1], e[2] * 0.15, 0.6, true);
        if (e[3]) { M.circle(x, e[1], e[3], 0.35); M.line(x - e[3] * 0.95, e[1] + e[3] * 0.25, x + e[3] * 0.95, e[1] - e[3] * 0.25, 0.9); }
      });
    });
    if (F.noseprop) { M.circle(0, F.noseprop[0], F.noseprop[1], 0.35); M.line(-F.noseprop[1] * 0.95, F.noseprop[0] + F.noseprop[1] * 0.25, F.noseprop[1] * 0.95, F.noseprop[0] - F.noseprop[1] * 0.25, 1); M.circle(0, F.noseprop[0], F.fh * 0.14, 0.8, true); }
    (F.gear || []).forEach(function (g) { M.line(g[0], g[2], g[0], g[1], 1.1); M.rect(g[0] - g[1] * 0.35, 0, g[1] * 0.7, g[1] * 2, 1, g[1] * 0.3, true); });
  }

  // ------------------------------------------------------------------ words about the aircraft
  function kind(b) { return b.role && b.role.length <= 26 ? b.role : LABEL[b.form] || "Aircraft"; }
  function placeText(b) { return [b.maker, b.country].filter(Boolean).filter(function (v, i, a) { return a.indexOf(v) === i; }).join(", ").toUpperCase(); }
  function kmh(b) { return b.speed ? Math.round(b.speed / 1.609344) + " MPH" : ""; }   // US units: miles per hour and feet
  function meters(v) { return Math.round(v * 3.28084) + " FT"; }
  function hero(b) { return kmh(b) || (b.span ? "SPAN " + meters(b.span) : ""); }
  function builtBy(b) { return b.maker && placeText(b).indexOf(b.maker.toUpperCase()) < 0 ? "BUILT BY " + b.maker.toUpperCase() : ""; }
  function drawingNo(b) { return "OH-" + (hash(b.key || b.name) % 1679616).toString(36).toUpperCase().padStart(4, "0"); }
  function dimLabel(b) {
    if (b.len) { var ft = b.len * 3.2808; var fi = Math.floor(ft), inch = Math.round((ft - fi) * 12); if (inch === 12) { fi++; inch = 0; } return "LENGTH " + fi + " FT " + inch + " IN"; }
    return b.speed ? "TOP SPEED " + Math.round(b.speed / 1.609344) + " MPH  /  " + Math.round(b.speed / 1.852) + " KNOTS" : "GENERAL ARRANGEMENT, NOT TO SCALE";
  }
  function cells(b) {
    var c = [["TYPE", kind(b).toUpperCase()], ["FIRST FLIGHT", b.year ? String(b.year) : "-"]];
    c.push(b.speed ? ["TOP SPEED", kmh(b)] : b.span ? ["WINGSPAN", meters(b.span)] : ["COUNTRY", (b.country || "-").toUpperCase()]);
    return c;
  }
  function wrap(str, max) {
    var words = String(str).split(" "), lines = [""];
    words.forEach(function (wd) { var l = lines[lines.length - 1]; if (l && (l + " " + wd).length > max) lines.push(wd); else lines[lines.length - 1] = l ? l + " " + wd : wd; });
    return lines.slice(0, 3);
  }
  function dimension(pen, x0, x1, y, size, c, w, label) {
    if (CUR) return;
    pen.line(x0, y, x1, y, w * 0.6, c);
    pen.line(x0, y - size * 0.6, x0, y + size * 0.6, w * 0.6, c); pen.line(x1, y - size * 0.6, x1, y + size * 0.6, w * 0.6, c);
    pen.line(x0 - size * 0.3, y + size * 0.3, x0 + size * 0.3, y - size * 0.3, w * 0.8, c); pen.line(x1 - size * 0.3, y + size * 0.3, x1 + size * 0.3, y - size * 0.3, w * 0.8, c);
    if (label) pen.text(label, (x0 + x1) / 2, y - size * 0.55, size, { anchor: "middle", track: 0.15, c: c, max: (x1 - x0) * 0.8 });
  }
  function corners(pen, x, y, w, h, k, c, sw) {
    [[x, y, 1, 1], [x + w, y, -1, 1], [x, y + h, 1, -1], [x + w, y + h, -1, -1]].forEach(function (q) { pen.poly([[q[0] + q[2] * k, q[1]], [q[0], q[1]], [q[0], q[1] + q[3] * k]], sw, c); });
  }
  // the spec table stacked in a column (blueprint style): label above a big value
  function specColumn(pen, b, x, y0, step, size, L, A, maxW) {
    cells(b).filter(function (c) { return c[1] && c[1] !== "-"; }).forEach(function (cell, i) {
      pen.text(cell[0], x, y0 + i * step, size * 0.36, { track: 0.3, c: L });
      pen.text(cell[1], x, y0 + i * step + size * 1.4, size, { track: 0.06, c: A, max: maxW, w: size * 0.095 });
    });
  }

  // ------------------------------------------------------------------ the badge (an emblem used by the badge style)
  function badge(pen, cx, cy, R, b, o) {
    var ink = o.ink, knock = o.knock, accent = o.accent, inner = R * 0.78;
    if (o.disc) pen.circle(cx, cy, R, 0, "none", o.disc);
    pen.ring(cx, cy, R, inner, ink);
    pen.circle(cx, cy, R * 0.955, R * 0.008, knock); pen.circle(cx, cy, inner * 1.035, R * 0.006, knock);
    pen.arcText(clean(b.name).toUpperCase(), cx, cy, R * 0.835, R * 0.092, { track: 0.12, c: knock, maxAngle: PI * 0.8, w: R * 0.0095 });
    pen.arcText(b.year ? "FIRST FLIGHT " + b.year : "OPEN HANGAR", cx, cy, R * 0.846, R * 0.07, { bottom: true, track: 0.22, c: knock, maxAngle: PI * 0.55, w: R * 0.01 });
    pen.star(cx - R * 0.89, cy + R * 0.01, R * 0.05, knock); pen.star(cx + R * 0.89, cy + R * 0.01, R * 0.05, knock);
    var hn = hero(b);
    if (hn) { pen.text(hn, cx, cy - inner * 0.34, inner * 0.17, { anchor: "middle", track: 0.08, c: accent, max: inner * 1.15, w: R * 0.014 });
      pen.line(cx - inner * 0.3, cy - inner * 0.24, cx + inner * 0.3, cy - inner * 0.24, R * 0.006, accent); }
    drawPlane(pen, b, { x: cx - inner * 0.84, y: cy - inner * 0.17, w: inner * 1.68, h: inner * 0.7 }, { c: ink, w: R * 0.0075, detail: 1, fill: o.disc || knock });
    var pt = placeText(b); if (pt.length > 28) pt = [b.country, b.maker].map(function (v) { return (v || "").toUpperCase(); }).filter(function (v) { return v && v.length <= 28; })[0] || "";   // long names would shrink too small to read
    if (pt) { pen.text(pt, cx, cy + inner * 0.68, R * 0.05, { anchor: "middle", track: 0.18, c: ink, max: inner * 1.0, w: R * 0.0045 });
      pen.line(cx - inner * 0.35, cy + inner * 0.77, cx + inner * 0.35, cy + inner * 0.77, R * 0.006, accent); }
  }


  // ------------------------------------------------------------------ photo line art (tools/store/photo_trace.py)
  // Each design is traced from a real photograph of the very thing it shows. TRACES[key] = { w, h, sil, ink, by, lic }:
  // SVG paths in a w x h box; sil is filled with the paper colour, ink with the ink colour. CUR is the trace of the
  // design being drawn (set by design()); while it is set every drawing of the subject is the traced photo.
  var TRACES = {}, CUR = null;
  function drawTrace(pen, tr, box, o) {
    var s = Math.min(box.w / tr.w, box.h / tr.h), w = tr.w * s, h = tr.h * s, ox = box.x + (box.w - w) / 2, oy = box.y + (box.h - h) / 2;
    var tf = function (d) { return d.replace(/(-?\d+(?:\.\d+)?) (-?\d+(?:\.\d+)?)/g, function (m, a, c) { return r1(ox + a * s) + " " + r1(oy + c * s); }); };
    pen.path(tf(tr.sil), 0, "none", o.fill || "none", true);
    pen.path(tf(tr.ink), 0, "none", o.c, true);
    return { from: ox, to: ox + w, top: oy, bottom: oy + h, rail: oy + h, ground: oy + h, water: oy + h, s: s };
  }
  // the photo's credit, printed small along the bottom of every design drawn from it
  function credit(pen, kind_, W, H, darkBg) {
    if (!CUR) return;
    var t = "LINE ART FROM A PHOTO BY " + clean(CUR.by, 60).toUpperCase() + "  /  " + clean(CUR.lic, 30).toUpperCase() + "  /  WIKIMEDIA COMMONS";
    var y = { poster: H - 135, shirt: H - 30, mug: H - 22, magnet: H - 28, wide: H - 40, cover: H - 40 }[kind_] || H - 30, size = { poster: 34, shirt: 22, mug: 18, magnet: 20 }[kind_] || 26;
    pen.text(t, kind_ === "mug" ? W * 0.78 : W / 2, y, size, { anchor: "middle", track: 0.12, c: darkBg ? "#D8D2C4" : "#5E574C", max: kind_ === "mug" ? W * 0.4 : W * 0.86 });
  }
  // a round stamp in place of a view the photo can't give (the blueprint's front or end view)
  function photoStamp(pen, top, box, c, w) {
    var cx = box.x + box.w / 2, cy = box.y + box.h / 2, R = Math.min(box.w, box.h) * 0.44;
    pen.circle(cx, cy, R, w * 1.2, c); pen.circle(cx, cy, R * 0.8, w * 0.6, c);
    pen.arcText(String(top).toUpperCase(), cx, cy, R * 0.86, R * 0.11, { track: 0.15, c: c, maxAngle: PI * 0.75, w: w * 0.9 });
    pen.arcText("DRAWN FROM A PHOTO", cx, cy, R * 0.84, R * 0.09, { bottom: true, track: 0.2, c: c, maxAngle: PI * 0.6, w: w * 0.9 });
    pen.text("OPEN HANGAR", cx, cy + R * 0.1, R * 0.26, { anchor: "middle", track: 0.1, c: c, max: R * 1.4, w: w * 1.4 });
  }

  // ------------------------------------------------------------------ the designs
  function design(spec) {
    CUR = TRACES[(spec.b || {}).key] || null;
    var b = spec.b || {}, kind_ = SIZE[spec.kind] ? spec.kind : "shirt", style = spec.style === "line" || spec.style === "badge" ? spec.style : "blueprint";
    var num = function (v, lo, hi) { v = +v || 0; return v >= lo && v <= hi ? Math.round(v * 10) / 10 : 0; };
    b = { key: b.key || "", name: clean(b.name, 60) || "An aircraft", form: FORM[b.form] ? b.form : "jetliner", year: (b.year | 0) > 1890 && (b.year | 0) < 2100 ? b.year | 0 : 0,
      flags: /^[a-z0-9]{0,12}$/.test(b.flags || "") ? b.flags || "" : "", speed: (b.speed | 0) > 0 && (b.speed | 0) < 8000 ? b.speed | 0 : 0,
      maker: clean(b.maker, 48), country: clean(b.country, 40), role: clean(b.role, 48), len: num(b.len, 1, 130), span: num(b.span, 1, 130) };
    var S = SIZE[kind_], W = S[0], H = S[1], pen = new Pen(), bg = null;
    var dark = kind_ === "shirt" ? lum(spec.bg) < 0.5 : !!spec.dark;
    var shirtBg = /^#[0-9a-f]{6}$/i.test(spec.bg || "") ? spec.bg : (dark ? "#0c0c0c" : "#ffffff"), surface = kind_ === "shirt" ? shirtBg : dark ? "#141414" : "#FFFFFF";
    var ink = dark ? C.cream : C.ink, accent = dark ? C.amber : C.rust, name = b.name.toUpperCase(), label = kind(b).toUpperCase();
    var specs = [b.year ? "FIRST FLIGHT " + b.year : "", label, kmh(b) || (b.span ? "SPAN " + meters(b.span) : "")].filter(Boolean).join("  /  ");
    var T = function (box, c, w, detail, fill) { return drawPlane(pen, b, box, { c: c, w: w, detail: detail, fill: fill }); };

    // landscape (puzzles, calendar months) and the calendar cover: 10.8 x 8.4 in
    if (kind_ === "wide" || kind_ === "cover") {
      var cover = kind_ === "cover", yr = spec.year || 2027;
      if (style === "blueprint") {
        bg = C.navy;
        var wg = ""; for (var wx = 90; wx < W; wx += 90) wg += "M" + wx + " 90V" + (H - 90); for (var wy = 90; wy < H; wy += 90) wg += "M90 " + wy + "H" + (W - 90);
        pen.path(wg, 2, C.navyGrid); pen.rect(80, 80, W - 160, H - 160, 9, C.paleBlue); pen.rect(115, 115, W - 230, H - 230, 3, C.paleBlue);
        if (cover) {
          pen.text(String(yr), W / 2, 640, 400, { anchor: "middle", track: 0.08, c: "#FFFFFF", w: 32 });
          pen.text("AIRCRAFT OF THE WORLD", W / 2, 820, 100, { anchor: "middle", track: 0.3, c: C.paleBlue, max: 2700 });
          T({ x: 300, y: 960, w: 2640, h: 1000 }, C.paleBlue, 8, 2, C.navy);
          pen.text(name, W / 2, 2200, 90, { anchor: "middle", track: 0.15, c: "#FFFFFF", max: 2600, w: 9 });
          pen.text("OPEN HANGAR  /  TWELVE AIRCRAFT, TWELVE MONTHS", W / 2, 2330, 46, { anchor: "middle", track: 0.25, c: C.paleBlue, max: 2600 });
        } else {
          pen.text("GENERAL ARRANGEMENT", 220, 290, 56, { track: 0.3, c: C.paleBlue });
          pen.text(drawingNo(b), W - 220, 290, 56, { anchor: "end", track: 0.2, c: C.paleBlue });
          frontView(pen, b, { x: 240, y: 380, w: 760, h: 800 }, { c: C.paleBlue, w: 7, fill: C.navy });
          pen.text(CUR ? "" : "FRONT VIEW", 620, 1250, 42, { anchor: "middle", track: 0.3, c: C.paleBlue });
          cells(b).filter(function (c) { return c[1] && c[1] !== "-"; }).forEach(function (cell, i) { var cx = 1140 + i * 640; pen.text(cell[0], cx, 640, 46, { track: 0.3, c: C.paleBlue }); pen.text(cell[1], cx, 820, 110, { track: 0.06, c: "#FFFFFF", max: 590, w: 12 }); });
          pen.line(1140, 960, 3000, 960, 4, C.paleBlue);
          var gw = T({ x: 240, y: 1320, w: 2760, h: 560 }, C.paleBlue, 8, 3, C.navy);
          corners(pen, 200, 1290, 2840, gw.bottom - 1290 + 40, 70, C.paleBlue, 4);
          dimension(pen, gw.from, gw.to, gw.bottom + 110, 50, C.paleBlue, 7, dimLabel(b));
          pen.text(name, W / 2, 2170, 150, { anchor: "middle", track: 0.1, c: "#FFFFFF", max: 2800, w: 15 });
          pen.text(placeText(b), W / 2, 2290, 56, { anchor: "middle", track: 0.25, c: C.paleBlue, max: 2700 });
          pen.text(specs, W / 2, 2385, 44, { anchor: "middle", track: 0.2, c: C.paleBlue, max: 2700 });
        }
      } else if (style === "line") {
        bg = C.cream;
        if (cover) {
          pen.text(String(yr), W / 2, 540, 360, { anchor: "middle", track: 0.12, c: C.ink, font: "serif", w: 20 });
          pen.line(W / 2 - 200, 625, W / 2 + 200, 625, 8, C.rust);
          pen.text("AIRCRAFT OF THE WORLD", W / 2, 790, 90, { anchor: "middle", track: 0.35, c: C.ink, font: "serif", max: 2700 });
          T({ x: 300, y: 930, w: 2640, h: 1050 }, C.ink, 6, 2, C.cream);
          pen.text(name, W / 2, 2230, 80, { anchor: "middle", track: 0.2, c: C.ink, font: "serif", max: 2600 });
          pen.text("OPEN HANGAR", W / 2, 2370, 40, { anchor: "middle", track: 0.5, c: "#9AA5B1" });
        } else {
          T({ x: 220, y: 520, w: 2800, h: 1220 }, C.ink, 6, 2, C.cream);
          pen.text(name, W / 2, 2000, 140, { anchor: "middle", track: 0.18, c: C.ink, font: "serif", max: 2800, w: 10 });
          pen.line(W / 2 - 180, 2090, W / 2 + 180, 2090, 7, C.rust);
          pen.text(placeText(b), W / 2, 2220, 62, { anchor: "middle", track: 0.3, c: C.ink, font: "serif", max: 2700 });
          pen.text(specs, W / 2, 2340, 46, { anchor: "middle", track: 0.25, c: "#52514e", max: 2700 });
        }
      } else {
        bg = C.green;
        badge(pen, 900, H / 2, 860, b, { ink: C.cream, knock: C.green, accent: C.amber });
        if (cover) {
          pen.text(String(yr), 2420, 1150, 400, { anchor: "middle", track: 0.06, c: C.cream, w: 32, max: 1300 });
          pen.text("AIRCRAFT OF", 2420, 1400, 110, { anchor: "middle", track: 0.3, c: C.amber, max: 1300 });
          pen.text("THE WORLD", 2420, 1560, 110, { anchor: "middle", track: 0.3, c: C.amber, max: 1300 });
          pen.text("OPEN HANGAR", 2420, 1800, 46, { anchor: "middle", track: 0.5, c: C.cream });
        } else {
          var wl = wrap(name, 14), wy0 = 1160 - (wl.length - 1) * 95;
          wl.forEach(function (ln, i) { pen.text(ln, 2420, wy0 + i * 190, 150, { anchor: "middle", track: 0.08, c: C.cream, max: 1300, w: 15 }); });
          pen.text(label, 2420, wy0 + wl.length * 190 + 20, 60, { anchor: "middle", track: 0.3, c: C.amber, max: 1300 });
          pen.text(builtBy(b), 2420, wy0 + wl.length * 190 + 140, 42, { anchor: "middle", track: 0.22, c: C.cream, max: 1300 });
          pen.star(2420 - 260, wy0 + wl.length * 190 + 260, 26, C.amber); pen.star(2420, wy0 + wl.length * 190 + 260, 26, C.amber); pen.star(2420 + 260, wy0 + wl.length * 190 + 260, 26, C.amber);
        }
      }
      credit(pen, kind_, W, H, bg ? lum(bg) < 0.5 : dark); return { svg: pen.svg(W, H, S[2], S[3], bg), w: W, h: H };
    }

    if (style === "blueprint") {
      var paper = !dark && kind_ !== "shirt";   // paper and white mugs: a blueprint field; shirts and black mugs: lines only
      var L = paper ? C.paleBlue : ink, A = paper ? "#FFFFFF" : accent, PF = paper ? C.navy : surface;
      if (kind_ === "poster") {
        bg = C.navy;
        var g = ""; for (var gx = 120; gx < W; gx += 120) g += "M" + gx + " 120V" + (H - 120); for (var gy = 120; gy < H; gy += 120) g += "M120 " + gy + "H" + (W - 120);
        pen.path(g, 2, C.navyGrid);
        pen.rect(110, 110, W - 220, H - 220, 10, L); pen.rect(150, 150, W - 300, H - 300, 3, L);
        pen.text("GENERAL ARRANGEMENT", 300, 470, 64, { track: 0.3, c: L });
        pen.text(drawingNo(b), W - 300, 470, 64, { anchor: "end", track: 0.2, c: L });
        frontView(pen, b, { x: 280, y: 620, w: 1150, h: 1200 }, { c: L, w: 10, fill: C.navy });
        pen.text(CUR ? "" : "FRONT VIEW", 855, 1950, 50, { anchor: "middle", track: 0.3, c: L });
        specColumn(pen, b, 1580, 760, 420, 160, L, A, 1700);
        var gb = T({ x: 300, y: 2100, w: 3000, h: 680 }, L, 10, 3, C.navy);
        corners(pen, 260, 2060, 3080, gb.bottom - 2060 + 50, 90, L, 5);
        dimension(pen, gb.from, gb.to, gb.bottom + 180, 70, L, 9, dimLabel(b));
        pen.text(name, W / 2, 3350, 230, { anchor: "middle", track: 0.12, c: A, max: 3000, w: 22 });
        pen.text(placeText(b), W / 2, 3540, 86, { anchor: "middle", track: 0.25, c: L, max: 2800 });
        pen.line(300, 3700, 3300, 3700, 5, L);
        pen.text(builtBy(b), W / 2, 3880, 70, { anchor: "middle", track: 0.25, c: L, max: 2900 });
        pen.text(specs, W / 2, 4030, 60, { anchor: "middle", track: 0.2, c: L, max: 2900 });
        pen.line(300, 4180, 3300, 4180, 5, L);
        pen.text("WIKIDATA " + b.key, 300, 4430, 54, { track: 0.15, c: L });
        pen.text("OPEN HANGAR  /  DRAWN FROM PUBLIC DATA  /  SHEET 1 OF 1", W - 300, 4430, 44, { anchor: "end", track: 0.2, c: L, max: 1900 });
      } else if (kind_ === "shirt") {
        pen.text("GENERAL ARRANGEMENT", 100, 440, 42, { track: 0.3, c: L, max: 1000 });
        pen.text(drawingNo(b), 1700, 440, 46, { anchor: "end", track: 0.25, c: L });
        frontView(pen, b, { x: 90, y: 500, w: 640, h: 640 }, { c: L, w: 6, fill: PF });
        specColumn(pen, b, 800, 585, 190, 74, L, A, 860);
        var gs = T({ x: 110, y: 1170, w: 1580, h: 520 }, L, 6, 2, PF);
        corners(pen, 80, 1140, 1640, gs.bottom - 1140 + 30, 55, L, 4);
        dimension(pen, gs.from, gs.to, gs.bottom + 110, 42, L, 6, dimLabel(b));
        pen.text(name, 900, 1900, 150, { anchor: "middle", track: 0.1, c: A, max: 1640, w: 15 });
        pen.text(placeText(b), 900, 2020, 56, { anchor: "middle", track: 0.25, c: L, max: 1600 });
        pen.text(specs, 900, 2130, 46, { anchor: "middle", track: 0.2, c: L, max: 1600 });
        pen.text(builtBy(b), 900, 2230, 40, { anchor: "middle", track: 0.2, c: L, max: 1600 });
      } else if (kind_ === "mug") {
        if (paper) { bg = C.navy; var mg = ""; for (var mx = 75; mx < W; mx += 75) mg += "M" + mx + " 0V" + H; for (var my = 75; my < H; my += 75) mg += "M0 " + my + "H" + W; pen.path(mg, 1.5, C.navyGrid); }
        pen.text("GENERAL ARRANGEMENT", 120, 200, 36, { track: 0.3, c: L });
        var gm = T({ x: 120, y: 250, w: 1300, h: 500 }, L, 5, 2, PF);
        corners(pen, 90, 230, 1360, gm.bottom - 230 + 30, 45, L, 3);
        dimension(pen, gm.from, gm.to, gm.bottom + 100, 36, L, 5, dimLabel(b));
        var lines = wrap(name, 16), ly = 420 - (lines.length - 1) * 75;
        lines.forEach(function (ln, i) { pen.text(ln, 2100, ly + i * 150, 110, { anchor: "middle", track: 0.08, c: A, max: 920, w: 11 }); });
        pen.text(placeText(b), 2100, ly + lines.length * 150 + 10, 46, { anchor: "middle", track: 0.25, c: L, max: 900 });
        pen.text(specs, 2100, ly + lines.length * 150 + 100, 40, { anchor: "middle", track: 0.18, c: L, max: 900 });
        pen.text(drawingNo(b) + "  /  OPEN HANGAR", 2100, 990, 32, { anchor: "middle", track: 0.25, c: L, max: 900 });
      } else {   // magnet: a rounded blueprint card
        pen.rect(30, 30, W - 60, H - 60, 0, "none", C.navy, 150);
        var mg2 = ""; for (var m2 = 120; m2 < W - 60; m2 += 100) mg2 += "M" + m2 + " 80V" + (H - 80) + "M80 " + m2 + "H" + (W - 80); pen.path(mg2, 2, C.navyGrid);
        pen.rect(80, 80, W - 160, H - 160, 6, C.paleBlue, "none", 110);
        pen.text("GENERAL ARRANGEMENT", 200, 280, 40, { track: 0.3, c: C.paleBlue });
        var hn = hero(b); if (hn) pen.text(hn, 900, 500, 130, { anchor: "middle", track: 0.08, c: "#FFFFFF", max: 1300, w: 13 });
        T({ x: 170, y: 580, w: 1460, h: 600 }, C.paleBlue, 8, 2, C.navy);
        pen.text(name, 900, 1370, 125, { anchor: "middle", track: 0.08, c: "#FFFFFF", max: 1440, w: 13 });
        pen.text(placeText(b), 900, 1490, 52, { anchor: "middle", track: 0.25, c: C.paleBlue, max: 1400 });
        pen.text(specs, 900, 1590, 42, { anchor: "middle", track: 0.2, c: C.paleBlue, max: 1400 });
      }
    } else if (style === "line") {
      if (kind_ === "poster") {
        bg = C.cream;
        T({ x: 300, y: 1200, w: 3000, h: 1450 }, C.ink, 7, 2, C.cream);
        pen.text(name, W / 2, 3250, 200, { anchor: "middle", track: 0.18, c: C.ink, font: "serif", max: 3000, w: 14 });
        pen.line(W / 2 - 220, 3380, W / 2 + 220, 3380, 8, C.rust);
        pen.text(placeText(b), W / 2, 3560, 80, { anchor: "middle", track: 0.3, c: C.ink, font: "serif", max: 2800 });
        pen.text(specs, W / 2, 3720, 56, { anchor: "middle", track: 0.25, c: "#52514e", max: 2800 });
        if (b.maker) pen.text(builtBy(b), W / 2, 3880, 50, { anchor: "middle", track: 0.3, c: "#52514e", max: 2800 });
        pen.text("OPEN HANGAR", W / 2, 4500, 40, { anchor: "middle", track: 0.5, c: "#9AA5B1" });
      } else if (kind_ === "shirt") {
        T({ x: 120, y: 820, w: 1560, h: 720 }, ink, 6, 2, shirtBg);
        pen.text(name, 900, 1760, 120, { anchor: "middle", track: 0.18, c: ink, font: "serif", max: 1600, w: 9 });
        pen.line(800, 1840, 1000, 1840, 6, accent);
        pen.text(placeText(b), 900, 1960, 52, { anchor: "middle", track: 0.3, c: ink, font: "serif", max: 1600 });
        pen.text(specs, 900, 2070, 42, { anchor: "middle", track: 0.25, c: ink, max: 1600 });
      } else if (kind_ === "mug") {
        T({ x: 110, y: 200, w: 1330, h: 680 }, ink, 5, 2, surface);
        var ml = wrap(name, 18), my2 = 470 - (ml.length - 1) * 65;
        ml.forEach(function (ln, i) { pen.text(ln, 2100, my2 + i * 130, 95, { anchor: "middle", track: 0.16, c: ink, font: "serif", max: 900, w: 7 }); });
        pen.line(2000, my2 + ml.length * 130 - 50, 2200, my2 + ml.length * 130 - 50, 5, accent);
        pen.text(placeText(b), 2100, my2 + ml.length * 130 + 50, 44, { anchor: "middle", track: 0.28, c: ink, font: "serif", max: 900 });
        pen.text(specs, 2100, my2 + ml.length * 130 + 140, 34, { anchor: "middle", track: 0.25, c: ink, max: 900 });
      } else {
        pen.circle(900, 900, 860, 0, "none", "#FFFFFF");
        pen.circle(900, 900, 820, 6, C.ink);
        T({ x: 230, y: 470, w: 1340, h: 680 }, C.ink, 7, 2, "#FFFFFF");
        pen.text(name, 900, 1300, 100, { anchor: "middle", track: 0.15, c: C.ink, font: "serif", max: 1150, w: 8 });
        pen.line(820, 1360, 980, 1360, 6, C.rust);
        pen.text(placeText(b), 900, 1450, 46, { anchor: "middle", track: 0.25, c: C.ink, font: "serif", max: 1050 });
        if (b.year) pen.text("FIRST FLIGHT " + b.year, 900, 1540, 42, { anchor: "middle", track: 0.3, c: "#52514e", max: 1000 });
      }
    } else {   // badge
      if (kind_ === "poster") {
        bg = C.green;
        badge(pen, W / 2, 2100, 1350, b, { ink: C.cream, knock: C.green, accent: C.amber });
        pen.text(builtBy(b), W / 2, 3820, 66, { anchor: "middle", track: 0.25, c: C.cream, max: 3000 });
        pen.text(label, W / 2, 3990, 70, { anchor: "middle", track: 0.35, c: C.amber, max: 3000 });
        pen.text("OPEN HANGAR", W / 2, 4520, 44, { anchor: "middle", track: 0.5, c: C.cream });
      } else if (kind_ === "shirt") {
        badge(pen, 900, 1000, 820, b, { ink: ink, knock: shirtBg, accent: accent });
        pen.text(builtBy(b), 900, 2000, 44, { anchor: "middle", track: 0.25, c: ink, max: 1600 });
        pen.text(label, 900, 2110, 52, { anchor: "middle", track: 0.3, c: accent, max: 1600 });
      } else if (kind_ === "mug") {
        badge(pen, 700, 525, 470, b, { ink: ink, knock: dark ? "#141414" : "#FFFFFF", accent: accent });
        var bl = wrap(name, 16), by = 430 - (bl.length - 1) * 70;
        bl.forEach(function (ln, i) { pen.text(ln, 1950, by + i * 140, 100, { anchor: "middle", track: 0.1, c: ink, max: 950, w: 10 }); });
        pen.text(label, 1950, by + bl.length * 140 + 10, 46, { anchor: "middle", track: 0.3, c: accent, max: 950 });
        pen.text(builtBy(b), 1950, by + bl.length * 140 + 100, 34, { anchor: "middle", track: 0.22, c: ink, max: 950 });
        pen.star(1950 - 330, 860, 22, accent); pen.star(1950, 860, 22, accent); pen.star(1950 + 330, 860, 22, accent);
      } else {
        badge(pen, 900, 900, 870, b, { ink: C.navy, knock: C.cream, accent: C.rust, disc: C.cream });
      }
    }
    credit(pen, kind_, W, H, bg ? lum(bg) < 0.5 : dark); return { svg: pen.svg(W, H, S[2], S[3], bg), w: W, h: H };
  }

  // a catalogue row [key, name, form, year, flags, speed, maker, country, page, role, category, length, span] as a design's aircraft
  function fromRow(c) { return { key: c[0], name: c[1], form: c[2], year: c[3], flags: c[4], speed: c[5], maker: c[6], country: c[7], page: c[8], role: c[9], cat: c[10], len: c[11], span: c[12] }; }

  return { traces: TRACES, design: design, FORMS: Object.keys(FORM), STYLES: ["blueprint", "line", "badge"], label: function (f) { return LABEL[f] || "Aircraft"; }, kind: kind, SIZE: SIZE, lum: lum, clean: clean, fromRow: fromRow };
}

window.OHART = makeArt({"sans":{" ":[378,""],"!":[315,"315 662 315 220;315 63 284 32 315 0 346 32 315 63"],"\"":[504,"220 662 220 441;472 662 472 441"],"#":[662,"441 788 220 -220;630 788 410 -220;220 378 662 378;189 189 630 189"],"$":[630,"346 788 346 -126;472 788 472 -126;630 567 567 630 472 662 346 662 252 630 189 567 189 504 220 441 252 410 315 378 504 315 567 284 598 252 630 189 630 94 567 32 472 0 346 0 252 32 189 94"],"%":[756,"756 662 189 0;346 662 410 598 410 536 378 472 315 441 252 441 189 504 189 567 220 630 284 662 346 662 410 630 504 598 598 598 693 630 756 662;630 220 567 189 536 126 536 63 598 0 662 0 724 32 756 94 756 158 693 220 630 220"],"&":[819,"819 378 819 410 788 441 756 441 724 410 693 346 630 189 567 94 504 32 441 0 315 0 252 32 220 63 189 126 189 189 220 252 252 284 472 410 504 441 536 504 536 567 504 630 441 662 378 630 346 567 346 504 378 410 441 315 598 94 662 32 724 0 788 0 819 32 819 63"],"'":[315,"252 598 220 630 252 662 284 630 284 567 252 504 220 472"],"(":[441,"441 788 378 724 315 630 252 504 220 346 220 220 252 63 315 -63 378 -158 441 -220"],")":[441,"189 788 252 724 315 630 378 504 410 346 410 220 378 63 315 -63 252 -158 189 -220"],"*":[504,"346 472 346 94;189 378 504 189;504 378 189 189"],"+":[819,"504 567 504 0;220 284 788 284"],",":[252,"252 126 220 94 189 126 220 158 252 126 252 63 189 0"],"-":[819,"220 284 788 284"],".":[252,"220 158 189 126 220 94 252 126 220 158"],"/":[693,"724 788 158 -220"],"0":[630,"378 662 284 630 220 536 189 378 189 284 220 126 284 32 378 0 441 0 536 32 598 126 630 284 630 378 598 536 536 630 441 662 378 662"],"1":[630,"284 536 346 567 441 662 441 0"],"2":[630,"220 504 220 536 252 598 284 630 346 662 472 662 536 630 567 598 598 536 598 472 567 410 504 315 189 0 630 0"],"3":[630,"252 662 598 662 410 410 504 410 567 378 598 346 630 252 630 189 598 94 536 32 441 0 346 0 252 32 220 63 189 126"],"4":[630,"504 662 189 220 662 220;504 662 504 0"],"5":[630,"567 662 252 662 220 378 252 410 346 441 441 441 536 410 598 346 630 252 630 189 598 94 536 32 441 0 346 0 252 32 220 63 189 126"],"6":[630,"598 567 567 630 472 662 410 662 315 630 252 536 220 378 220 220 252 94 315 32 410 0 441 0 536 32 598 94 630 189 630 220 598 315 536 378 441 410 410 410 315 378 252 315 220 220"],"7":[630,"630 662 315 0;189 662 630 662"],"8":[630,"346 662 252 630 220 567 220 504 252 441 315 410 441 378 536 346 598 284 630 220 630 126 598 63 567 32 472 0 346 0 252 32 220 63 189 126 189 220 220 284 284 346 378 378 504 410 567 441 598 504 598 567 567 630 472 662 346 662"],"9":[630,"598 441 567 346 504 284 410 252 378 252 284 284 220 346 189 441 189 472 220 567 284 630 378 662 410 662 504 630 567 567 598 441 598 284 567 126 504 32 410 0 346 0 252 32 220 94"],":":[252,"220 378 189 346 220 315 252 346 220 378;220 158 189 126 220 94 252 126 220 158"],";":[252,"220 378 189 346 220 315 252 346 220 378;252 126 220 94 189 126 220 158 252 126 252 63 189 0"],"<":[756,"724 567 220 284 724 0"],"=":[819,"220 378 788 378;220 189 788 189"],">":[756,"220 567 724 284 220 0"],"?":[567,"189 504 189 536 220 598 252 630 315 662 441 662 504 630 536 598 567 536 567 472 536 410 504 378 378 315 378 220;378 63 346 32 378 0 410 32 378 63"],"@":[850,"662 410 630 472 567 504 472 504 410 472 378 441 346 346 346 252 378 189 441 158 536 158 598 189 630 252;472 504 410 441 378 346 378 252 410 189 441 158;662 504 630 252 630 189 693 158 756 158 819 220 850 315 850 378 819 472 788 536 724 598 662 630 567 662 472 662 378 630 315 598 252 536 220 472 189 378 189 284 220 189 252 126 315 63 378 32 472 0 567 0 662 32 724 63 756 94;693 504 662 252 662 189 693 158"],"A":[567,"378 662 126 0;378 662 630 0;220 220 536 220"],"B":[662,"220 662 220 0;220 662 504 662 598 630 630 598 662 536 662 472 630 410 598 378 504 346;220 346 504 346 598 315 630 284 662 220 662 126 630 63 598 32 504 0 220 0"],"C":[662,"662 504 630 567 567 630 504 662 378 662 315 630 252 567 220 504 189 410 189 252 220 158 252 94 315 32 378 0 504 0 567 32 630 94 662 158"],"D":[662,"220 662 220 0;220 662 441 662 536 630 598 567 630 504 662 410 662 252 630 158 598 94 536 32 441 0 220 0"],"E":[598,"220 662 220 0;220 662 630 662;220 346 472 346;220 0 630 0"],"F":[567,"220 662 220 0;220 662 630 662;220 346 472 346"],"G":[662,"662 504 630 567 567 630 504 662 378 662 315 630 252 567 220 504 189 410 189 252 220 158 252 94 315 32 378 0 504 0 567 32 630 94 662 158 662 252;504 252 662 252"],"H":[693,"220 662 220 0;662 662 662 0;220 346 662 346"],"I":[252,"220 662 220 0"],"J":[504,"472 662 472 158 441 63 410 32 346 0 284 0 220 32 189 63 158 158 158 220"],"K":[662,"220 662 220 0;662 662 220 220;378 378 662 0"],"L":[536,"220 662 220 0;220 0 598 0"],"M":[756,"220 662 220 0;220 662 472 0;724 662 472 0;724 662 724 0"],"N":[693,"220 662 220 0;220 662 662 0;662 662 662 0"],"O":[693,"378 662 315 630 252 567 220 504 189 410 189 252 220 158 252 94 315 32 378 0 504 0 567 32 630 94 662 158 693 252 693 410 662 504 630 567 567 630 504 662 378 662"],"P":[662,"220 662 220 0;220 662 504 662 598 630 630 598 662 536 662 441 630 378 598 346 504 315 220 315"],"Q":[693,"378 662 315 630 252 567 220 504 189 410 189 252 220 158 252 94 315 32 378 0 504 0 567 32 630 94 662 158 693 252 693 410 662 504 630 567 567 630 504 662 378 662;472 126 662 -63"],"R":[662,"220 662 220 0;220 662 504 662 598 630 630 598 662 536 662 472 630 410 598 378 504 346 220 346;441 346 662 0"],"S":[630,"630 567 567 630 472 662 346 662 252 630 189 567 189 504 220 441 252 410 315 378 504 315 567 284 598 252 630 189 630 94 567 32 472 0 346 0 252 32 189 94"],"T":[504,"346 662 346 0;126 662 567 662"],"U":[693,"220 662 220 189 252 94 315 32 410 0 472 0 567 32 630 94 662 189 662 662"],"V":[567,"126 662 378 0;630 662 378 0"],"W":[756,"158 662 315 0;472 662 315 0;472 662 630 0;788 662 630 0"],"X":[630,"189 662 630 0;630 662 189 0"],"Y":[567,"126 662 378 346 378 0;630 662 378 346"],"Z":[630,"630 662 189 0;189 662 630 662;189 0 630 0"],"[":[441,"220 788 220 -220;252 788 252 -220;220 788 441 788;220 -220 441 -220"],"\\":[441,"94 662 536 -94"],"]":[441,"378 788 378 -220;410 788 410 -220;189 788 410 788;189 -220 410 -220"],"^":[504,"346 724 94 284;346 724 598 284"],"_":[567,"94 -220 662 -220"],"`":[252,"252 504 189 441 189 378 220 346 252 378 220 410 189 378"],"a":[598,"567 441 567 0;567 346 504 410 441 441 346 441 284 410 220 346 189 252 189 189 220 94 284 32 346 0 441 0 504 32 567 94"],"b":[598,"220 662 220 0;220 346 284 410 346 441 441 441 504 410 567 346 598 252 598 189 567 94 504 32 441 0 346 0 284 32 220 94"],"c":[567,"567 346 504 410 441 441 346 441 284 410 220 346 189 252 189 189 220 94 284 32 346 0 441 0 504 32 567 94"],"d":[598,"567 662 567 0;567 346 504 410 441 441 346 441 284 410 220 346 189 252 189 189 220 94 284 32 346 0 441 0 504 32 567 94"],"e":[567,"189 252 567 252 567 315 536 378 504 410 441 441 346 441 284 410 220 346 189 252 189 189 220 94 284 32 346 0 441 0 504 32 567 94"],"f":[378,"410 662 346 662 284 630 252 536 252 0;158 441 378 441"],"g":[598,"567 441 567 -63 536 -158 504 -189 441 -220 346 -220 284 -189;567 346 504 410 441 441 346 441 284 410 220 346 189 252 189 189 220 94 284 32 346 0 441 0 504 32 567 94"],"h":[598,"220 662 220 0;220 315 315 410 378 441 472 441 536 410 567 315 567 0"],"i":[252,"189 662 220 630 252 662 220 693 189 662;220 441 220 0"],"j":[315,"252 662 284 630 315 662 284 693 252 662;284 441 284 -94 252 -189 189 -220 126 -220"],"k":[536,"220 662 220 0;536 441 220 126;346 252 567 0"],"l":[252,"220 662 220 0"],"m":[945,"220 441 220 0;220 315 315 410 378 441 472 441 536 410 567 315 567 0;567 315 662 410 724 441 819 441 882 410 914 315 914 0"],"n":[598,"220 441 220 0;220 315 315 410 378 441 472 441 536 410 567 315 567 0"],"o":[598,"346 441 284 410 220 346 189 252 189 189 220 94 284 32 346 0 441 0 504 32 567 94 598 189 598 252 567 346 504 410 441 441 346 441"],"p":[598,"220 441 220 -220;220 346 284 410 346 441 441 441 504 410 567 346 598 252 598 189 567 94 504 32 441 0 346 0 284 32 220 94"],"q":[598,"567 441 567 -220;567 346 504 410 441 441 346 441 284 410 220 346 189 252 189 189 220 94 284 32 346 0 441 0 504 32 567 94"],"r":[410,"220 441 220 0;220 252 252 346 315 410 378 441 472 441"],"s":[536,"536 346 504 410 410 441 315 441 220 410 189 346 220 284 284 252 441 220 504 189 536 126 536 94 504 32 410 0 315 0 220 32 189 94"],"t":[378,"252 662 252 126 284 32 346 0 410 0;158 441 378 441"],"u":[598,"220 441 220 126 252 32 315 0 410 0 472 32 567 126;567 441 567 0"],"v":[504,"158 441 346 0;536 441 346 0"],"w":[693,"189 441 315 0;441 441 315 0;441 441 567 0;693 441 567 0"],"x":[536,"189 441 536 0;536 441 189 0"],"y":[504,"158 441 346 0;536 441 346 0 284 -126 220 -189 158 -220 126 -220"],"z":[536,"536 441 189 0;189 441 536 441;189 0 536 0"],"{":[441,"378 788 315 756 284 724 252 662 252 598 284 536 315 504 346 441 346 378 284 315;315 756 284 693 284 630 315 567 346 536 378 472 378 410 346 346 220 284 346 220 378 158 378 94 346 32 315 0 284 -63 284 -126 315 -189;284 252 346 189 346 126 315 63 284 32 252 -32 252 -94 284 -158 315 -189 378 -220"],"|":[252,"220 788 220 -220"],"}":[441,"252 788 315 756 346 724 378 662 378 598 346 536 315 504 284 441 284 378 346 315;315 756 346 693 346 630 315 567 284 536 252 472 252 410 284 346 410 284 284 220 252 158 252 94 284 32 315 0 346 -63 346 -126 315 -189;346 252 284 189 284 126 315 63 346 32 378 -32 378 -94 346 -158 315 -189 252 -220"],"~":[756,"189 189 189 252 220 346 284 378 346 378 410 346 536 252 598 220 662 220 724 252 756 315;189 252 220 315 284 346 346 346 410 315 536 220 598 189 662 189 724 220 756 315 756 378"],"\u00a0":[378,""],"\u00a1":[315,"252 0 252 441;252 598 284 630 252 662 220 630 252 598"],"\u00a2":[176,"567 346 504 410 441 441 346 441 284 410 220 346 189 252 189 189 220 94 284 32 346 0 441 0 504 32 567 94;375 551 375 -154"],"\u00a5":[567,"126 662 378 346 378 0;630 662 378 346;236 158 520 158;236 252 520 252"],"\u00a6":[76,"236 236 236 -66;236 709 236 406"],"\u00a8":[567,"284 693 253 662 284 630 316 662 284 693;535 693 503 662 535 630 566 662 535 693"],"\u00a9":[693,"378 662 315 630 252 567 220 504 189 410 189 252 220 158 252 94 315 32 378 0 504 0 567 32 630 94 662 158 693 252 693 410 662 504 630 567 567 630 504 662 378 662;551 410 536 441 504 472 472 488 410 488 378 472 346 441 331 410 315 362 315 284 331 236 346 205 378 173 410 158 472 158 504 173 536 205 551 236"],"\u00aa":[299,"410 850 410 630;410 803 378 835 346 850 299 850 268 835 236 803 220 756 220 724 236 677 268 646 299 630 346 630 378 646 410 677"],"\u00ab":[454,"290 454 88 227 290 0;416 454 214 227 416 0"],"\u00ae":[693,"378 662 315 630 252 567 220 504 189 410 189 252 220 158 252 94 315 32 378 0 504 0 567 32 630 94 662 158 693 252 693 410 662 504 630 567 567 630 504 662 378 662;331 488 331 158;331 488 472 488 520 472 536 457 551 425 551 394 536 362 520 346 472 331 331 331;441 331 551 158"],"\u00b0":[249,"236 765 217 756 198 737 189 718 180 690 180 643 189 614 198 595 217 576 236 567 274 567 293 576 312 595 321 614 331 643 331 690 321 718 312 737 293 756 274 765 236 765"],"\u00b1":[655,"630 38 1084 38;857 643 857 189;630 416 1084 416"],"\u00b2":[315,"236 882 236 898 252 929 268 945 299 961 362 961 394 945 410 929 425 898 425 866 410 835 378 788 220 630 441 630"],"\u00b3":[315,"252 961 425 961 331 835 378 835 410 819 425 803 441 756 441 724 425 677 394 646 346 630 299 630 252 646 236 662 220 693"],"\u00b4":[378,"421 807 295 637"],"\u00b7":[363,"340 416 302 378 340 340 378 378 340 416"],"\u00b9":[315,"268 898 299 914 346 961 346 630"],"\u00ba":[249,"236 765 217 756 198 737 189 718 180 690 180 643 189 614 198 595 217 576 236 567 274 567 293 576 312 595 321 614 331 643 331 690 321 718 312 737 293 756 274 765 236 765"],"\u00bb":[454,"88 454 290 227 88 0;214 454 416 227 214 0"],"\u00bc":[680,"170 699 208 718 265 775 265 378;756 788 189 -220;775 397 586 132 869 132;775 397 775 0"],"\u00bd":[680,"170 699 208 718 265 775 265 378;756 788 189 -220;605 302 605 321 624 359 643 378 680 397 756 397 794 378 813 359 832 321 832 284 813 246 775 189 586 0 850 0"],"\u00be":[680,"151 775 359 775 246 624 302 624 340 605 359 586 378 529 378 491 359 435 321 397 265 378 208 378 151 397 132 416 113 454;756 788 189 -220;775 397 586 132 869 132;775 397 775 0"],"\u00bf":[567,"567 158 567 126 536 63 504 32 441 0 315 0 252 32 220 63 189 126 189 189 220 252 252 284 378 346 378 441;378 598 410 630 378 662 346 630 378 598"],"\u00c0":[567,"378 662 126 0;378 662 630 0;220 220 536 220;315 1024 406 901"],"\u00c1":[567,"378 662 126 0;378 662 630 0;220 220 536 220;515 989 389 819"],"\u00c2":[567,"378 662 126 0;378 662 630 0;220 220 536 220;274 810 381 910 488 810"],"\u00c3":[567,"378 662 126 0;378 662 630 0;220 220 536 220;227 775 227 813 246 869 284 888 321 888 359 869 435 813 472 794 510 794 548 813 567 850;227 813 246 850 284 869 321 869 359 850 435 794 472 775 510 775 548 794 567 850 567 888"],"\u00c4":[567,"378 662 126 0;378 662 630 0;220 220 536 220;291 914 260 882 291 850 323 882 291 914;528 914 496 882 528 850 559 882 528 914"],"\u00c5":[567,"378 662 126 0;378 662 630 0;220 220 536 220;359 1049 340 1040 321 1021 312 1002 302 973 302 926 312 898 321 879 340 860 359 850 397 850 416 860 435 879 444 898 454 926 454 973 444 1002 435 1021 416 1040 397 1049 359 1049"],"\u00c8":[598,"220 662 220 0;220 662 630 662;220 346 472 346;220 0 630 0;331 1024 422 901"],"\u00c9":[598,"220 662 220 0;220 662 630 662;220 346 472 346;220 0 630 0;517 1003 391 833"],"\u00ca":[598,"220 662 220 0;220 662 630 662;220 346 472 346;220 0 630 0;290 810 397 910 504 810"],"\u00cb":[598,"220 662 220 0;220 662 630 662;220 346 472 346;220 0 630 0;268 914 237 882 268 850 300 882 268 914;519 914 488 882 519 850 551 882 519 914"],"\u00cc":[252,"220 662 220 0;158 1024 249 901"],"\u00cd":[252,"220 662 220 0;366 1026 240 856"],"\u00ce":[252,"220 662 220 0;117 810 224 910 331 810"],"\u00cf":[252,"220 662 220 0;126 914 95 882 126 850 158 882 126 914;378 914 346 882 378 850 409 882 378 914"],"\u00d0":[662,"110 252 394 252;220 662 220 0;220 662 441 662 536 630 598 567 630 504 662 410 662 252 630 158 598 94 536 32 441 0 220 0"],"\u00d1":[693,"220 662 220 0;220 662 662 0;662 662 662 0;252 775 252 813 271 869 309 888 346 888 384 869 460 813 498 794 535 794 573 813 592 850;252 813 271 850 309 869 346 869 384 850 460 794 498 775 535 775 573 794 592 850 592 888"],"\u00d2":[693,"378 662 315 630 252 567 220 504 189 410 189 252 220 158 252 94 315 32 378 0 504 0 567 32 630 94 662 158 693 252 693 410 662 504 630 567 567 630 504 662 378 662;378 1024 469 901"],"\u00d3":[693,"378 662 315 630 252 567 220 504 189 410 189 252 220 158 252 94 315 32 378 0 504 0 567 32 630 94 662 158 693 252 693 410 662 504 630 567 567 630 504 662 378 662;580 996 454 826"],"\u00d4":[693,"378 662 315 630 252 567 220 504 189 410 189 252 220 158 252 94 315 32 378 0 504 0 567 32 630 94 662 158 693 252 693 410 662 504 630 567 567 630 504 662 378 662;337 810 444 910 551 810"],"\u00d5":[693,"378 662 315 630 252 567 220 504 189 410 189 252 220 158 252 94 315 32 378 0 504 0 567 32 630 94 662 158 693 252 693 410 662 504 630 567 567 630 504 662 378 662;252 775 252 813 271 869 309 888 346 888 384 869 460 813 498 794 535 794 573 813 592 850;252 813 271 850 309 869 346 869 384 850 460 794 498 775 535 775 573 794 592 850 592 888"],"\u00d6":[693,"378 662 315 630 252 567 220 504 189 410 189 252 220 158 252 94 315 32 378 0 504 0 567 32 630 94 662 158 693 252 693 410 662 504 630 567 567 630 504 662 378 662;316 914 285 882 316 850 348 882 316 914;566 914 534 882 566 850 597 882 566 914"],"\u00d7":[536,"189 441 536 0;536 441 189 0"],"\u00d8":[693,"378 662 315 630 252 567 220 504 189 410 189 252 220 158 252 94 315 32 378 0 504 0 567 32 630 94 662 158 693 252 693 410 662 504 630 567 567 630 504 662 378 662;680 765 170 -142"],"\u00d9":[693,"220 662 220 189 252 94 315 32 410 0 472 0 567 32 630 94 662 189 662 662;378 1024 469 901"],"\u00da":[693,"220 662 220 189 252 94 315 32 410 0 472 0 567 32 630 94 662 189 662 662;578 999 452 829"],"\u00db":[693,"220 662 220 189 252 94 315 32 410 0 472 0 567 32 630 94 662 189 662 662;337 810 444 910 551 810"],"\u00dc":[693,"220 662 220 189 252 94 315 32 410 0 472 0 567 32 630 94 662 189 662 662;310 914 279 882 310 850 342 882 310 914;572 914 540 882 572 850 603 882 572 914"],"\u00dd":[567,"126 662 378 346 378 0;630 662 378 346;503 1020 377 850"],"\u00e0":[598,"567 441 567 0;567 346 504 410 441 441 346 441 284 410 220 346 189 252 189 189 220 94 284 32 346 0 441 0 504 32 567 94;331 740 422 617"],"\u00e1":[598,"567 441 567 0;567 346 504 410 441 441 346 441 284 410 220 346 189 252 189 189 220 94 284 32 346 0 441 0 504 32 567 94;545 799 419 628"],"\u00e2":[598,"567 441 567 0;567 346 504 410 441 441 346 441 284 410 220 346 189 252 189 189 220 94 284 32 346 0 441 0 504 32 567 94;290 621 397 721 504 621"],"\u00e3":[598,"567 441 567 0;567 346 504 410 441 441 346 441 284 410 220 346 189 252 189 189 220 94 284 32 346 0 441 0 504 32 567 94;233 586 233 624 252 680 290 699 328 699 365 680 441 624 479 605 517 605 554 624 573 662;233 624 252 662 290 680 328 680 365 662 441 605 479 586 517 586 554 605 573 662 573 699"],"\u00e4":[598,"567 441 567 0;567 346 504 410 441 441 346 441 284 410 220 346 189 252 189 189 220 94 284 32 346 0 441 0 504 32 567 94;301 693 270 662 301 630 333 662 301 693;549 693 518 662 549 630 581 662 549 693"],"\u00e5":[598,"567 441 567 0;567 346 504 410 441 441 346 441 284 410 220 346 189 252 189 189 220 94 284 32 346 0 441 0 504 32 567 94;397 860 378 850 359 832 350 813 340 784 340 737 350 709 359 690 378 671 397 662 435 662 454 671 472 690 482 709 491 737 491 784 482 813 472 832 454 850 435 860 397 860"],"\u00e8":[567,"189 252 567 252 567 315 536 378 504 410 441 441 346 441 284 410 220 346 189 252 189 189 220 94 284 32 346 0 441 0 504 32 567 94;315 740 406 617"],"\u00e9":[567,"189 252 567 252 567 315 536 378 504 410 441 441 346 441 284 410 220 346 189 252 189 189 220 94 284 32 346 0 441 0 504 32 567 94;516 780 390 610"],"\u00ea":[567,"189 252 567 252 567 315 536 378 504 410 441 441 346 441 284 410 220 346 189 252 189 189 220 94 284 32 346 0 441 0 504 32 567 94;274 621 381 721 488 621"],"\u00eb":[567,"189 252 567 252 567 315 536 378 504 410 441 441 346 441 284 410 220 346 189 252 189 189 220 94 284 32 346 0 441 0 504 32 567 94;279 693 248 662 279 630 311 662 279 693;540 693 508 662 540 630 571 662 540 693"],"\u00ec":[252,"220 441 220 0;158 740 249 617"],"\u00ed":[252,"220 441 220 0;373 802 247 632"],"\u00ee":[252,"220 441 220 0;117 621 224 721 331 621"],"\u00ef":[252,"220 441 220 0;119 693 87 662 119 630 150 662 119 693;385 693 354 662 385 630 417 662 385 693"],"\u00f1":[598,"220 441 220 0;220 315 315 410 378 441 472 441 536 410 567 315 567 0;233 586 233 624 252 680 290 699 328 699 365 680 441 624 479 605 517 605 554 624 573 662;233 624 252 662 290 680 328 680 365 662 441 605 479 586 517 586 554 605 573 662 573 699"],"\u00f2":[598,"346 441 284 410 220 346 189 252 189 189 220 94 284 32 346 0 441 0 504 32 567 94 598 189 598 252 567 346 504 410 441 441 346 441;331 740 422 617"],"\u00f3":[598,"346 441 284 410 220 346 189 252 189 189 220 94 284 32 346 0 441 0 504 32 567 94 598 189 598 252 567 346 504 410 441 441 346 441;546 817 420 646"],"\u00f4":[598,"346 441 284 410 220 346 189 252 189 189 220 94 284 32 346 0 441 0 504 32 567 94 598 189 598 252 567 346 504 410 441 441 346 441;290 621 397 721 504 621"],"\u00f5":[598,"346 441 284 410 220 346 189 252 189 189 220 94 284 32 346 0 441 0 504 32 567 94 598 189 598 252 567 346 504 410 441 441 346 441;233 586 233 624 252 680 290 699 328 699 365 680 441 624 479 605 517 605 554 624 573 662;233 624 252 662 290 680 328 680 365 662 441 605 479 586 517 586 554 605 573 662 573 699"],"\u00f6":[598,"346 441 284 410 220 346 189 252 189 189 220 94 284 32 346 0 441 0 504 32 567 94 598 189 598 252 567 346 504 410 441 441 346 441;302 693 271 662 302 630 334 662 302 693;548 693 517 662 548 630 580 662 548 693"],"\u00f7":[614,"378 567 346 536 378 504 410 536 378 567;378 252 346 220 378 189 410 220 378 252;165 378 591 378"],"\u00f8":[598,"346 441 284 410 220 346 189 252 189 189 220 94 284 32 346 0 441 0 504 32 567 94 598 189 598 252 567 346 504 410 441 441 346 441;573 573 176 -132"],"\u00f9":[598,"220 441 220 126 252 32 315 0 410 0 472 32 567 126;567 441 567 0;331 740 422 617"],"\u00fa":[598,"220 441 220 126 252 32 315 0 410 0 472 32 567 126;567 441 567 0;537 758 411 588"],"\u00fb":[598,"220 441 220 126 252 32 315 0 410 0 472 32 567 126;567 441 567 0;290 621 397 721 504 621"],"\u00fc":[598,"220 441 220 126 252 32 315 0 410 0 472 32 567 126;567 441 567 0;293 693 262 662 293 630 325 662 293 693;557 693 526 662 557 630 589 662 557 693"],"\u00fd":[504,"158 441 346 0;536 441 346 0 284 -126 220 -189 158 -220 126 -220;493 811 367 641"],"\u00ff":[504,"158 441 346 0;536 441 346 0 284 -126 220 -189 158 -220 126 -220;258 693 226 662 258 630 289 662 258 693;498 693 467 662 498 630 530 662 498 693"],"\u2013":[614,"165 284 591 284"],"\u2014":[819,"220 284 788 284"],"\u201c":[402,"213 652 184 595 184 539 198 510 213 539 198 567 184 539;354 652 326 595 326 539 340 510 354 539 340 567 326 539"],"\u201d":[402,"184 567 170 595 184 624 198 595 198 539 184 482 170 454;326 567 312 595 326 624 340 595 340 539 326 482 312 454"],"\u2039":[302,"290 454 88 227 290 0"],"\u203a":[302,"88 454 290 227 88 0"],"\u20ac":[662,"662 504 630 567 567 630 504 662 378 662 315 630 252 567 220 504 189 410 189 252 220 158 252 94 315 32 378 0 504 0 567 32 630 94 662 158;142 236 425 236;142 331 425 331"],"\u0178":[567,"126 662 378 346 378 0;630 662 378 346;278 914 247 882 278 850 310 882 278 914;541 914 509 882 541 850 572 882 541 914"],"\u00df":[662,"360 0 504 0 598 32 630 63 662 126 662 220 630 284 598 315 504 346 669 433 660 631 488 662 441 670 378 685 289 596 200 507 220 430 220 342 220 197 220 -80 220 -80"],"\u00b8":[662,"446 -2 438 -58 476 -48 523 -57 538 -152 450 -136 373 -153"],"\u00e7":[567,"397 1 395 -74 391 -46 438 -55 442 -122 418 -108 366 -109;567 346 504 410 441 441 346 441 284 410 220 346 189 252 189 189 220 94 284 32 346 0 441 0 504 32 567 94"],"\u00c7":[662,"446 -2 438 -58 476 -48 523 -57 538 -152 450 -136 373 -153;662 504 630 567 567 630 504 662 378 662 315 630 252 567 220 504 189 410 189 252 220 158 252 94 315 32 378 0 504 0 567 32 630 94 662 158"],"\u00a3":[536,"150 252 434 252;220 0 598 0;220 0 220 471 220 611 277 662 355 662 433 662 492 605 492 471"]},"serif":{" ":[378,""],"!":[315,"284 662 252 598 284 220 315 598 284 662;284 598 284 410;284 63 252 32 284 0 315 32 284 63"],"\"":[567,"220 662 189 630 189 441;220 630 189 441;220 662 252 630 189 441;504 662 472 630 472 441;504 630 472 441;504 662 536 630 472 441"],"#":[662,"410 788 189 -220;598 788 378 -220;189 378 630 378;158 189 598 189"],"$":[630,"315 788 315 -126;441 788 441 -126;567 567 536 536 567 504 598 536 598 567 536 630 441 662 315 662 220 630 158 567 158 504 189 441 220 410 284 378 472 315 536 284 598 220;158 504 220 441 284 410 472 346 536 315 567 284 598 220 598 94 536 32 441 0 315 0 220 32 158 94 158 126 189 158 220 126 189 94"],"%":[756,"724 662 158 0;315 662 378 598 378 536 346 472 284 441 220 441 158 504 158 567 189 630 252 662 315 662 378 630 472 598 567 598 662 630 724 662;598 220 536 189 504 126 504 63 567 0 630 0 693 32 724 94 724 158 662 220 598 220"],"&":[788,"724 410 693 378 724 346 756 378 756 410 724 441 693 441 662 410 630 346 567 189 504 94 441 32 378 0 284 0 189 32 158 94 158 189 189 252 378 378 441 441 472 504 472 567 441 630 378 662 315 630 284 567 284 504 315 410 378 315 536 94 598 32 693 0 724 0 756 32 756 63;284 0 220 32 189 94 189 189 220 252 284 315;284 504 315 441 567 94 630 32 693 0"],"'":[252,"189 662 158 441;220 662 158 441"],"(":[441,"410 788 346 724 284 630 220 504 189 346 189 220 220 63 284 -63 346 -158 410 -220;346 724 284 598 252 504 220 346 220 220 252 63 284 -32 346 -158"],")":[441,"158 788 220 724 284 630 346 504 378 346 378 220 346 63 284 -63 220 -158 158 -220;220 724 284 598 315 504 346 346 346 220 315 63 284 -32 220 -158"],"*":[504,"315 472 315 94;158 378 472 189;472 378 158 189"],"+":[819,"472 567 472 0;189 284 756 284"],",":[252,"220 126 189 94 158 126 189 158 220 126 220 63 158 0"],"-":[819,"189 284 756 284"],".":[252,"189 158 158 126 189 94 220 126 189 158"],"/":[693,"693 788 126 -220"],"0":[630,"346 662 252 630 189 536 158 378 158 284 189 126 252 32 346 0 410 0 504 32 567 126 598 284 598 378 567 536 504 630 410 662 346 662;346 662 284 630 252 598 220 536 189 378 189 284 220 126 252 63 284 32 346 0;410 0 472 32 504 63 536 126 567 284 567 378 536 536 504 598 472 630 410 662"],"1":[630,"252 536 315 567 410 662 410 0;378 630 378 0;252 0 536 0"],"2":[630,"189 536 220 504 189 472 158 504 158 536 189 598 220 630 315 662 441 662 536 630 567 598 598 536 598 472 567 410 472 346 315 284 252 252 189 189 158 94 158 0;441 662 504 630 536 598 567 536 567 472 536 410 441 346 315 284;158 63 189 94 252 94 410 32 504 32 567 63 598 94;252 94 410 0 536 0 567 32 598 94 598 158"],"3":[630,"189 536 220 504 189 472 158 504 158 536 189 598 220 630 315 662 441 662 536 630 567 567 567 472 536 410 441 378 346 378;441 662 504 630 536 567 536 472 504 410 441 378;441 378 504 346 567 284 598 220 598 126 567 63 536 32 441 0 315 0 220 32 189 63 158 126 158 158 189 189 220 158 189 126;536 315 567 220 567 126 536 63 504 32 441 0"],"4":[630,"441 598 441 0;472 662 472 0;472 662 126 189 630 189;346 0 567 0"],"5":[630,"220 662 158 346;158 346 220 410 315 441 410 441 504 410 567 346 598 252 598 189 567 94 504 32 410 0 315 0 220 32 189 63 158 126 158 158 189 189 220 158 189 126;410 441 472 410 536 346 567 252 567 189 536 94 472 32 410 0;220 662 536 662;220 630 378 630 536 662"],"6":[630,"536 567 504 536 536 504 567 536 567 567 536 630 472 662 378 662 284 630 220 567 189 504 158 378 158 189 189 94 252 32 346 0 410 0 504 32 567 94 598 189 598 220 567 315 504 378 410 410 378 410 284 378 220 315 189 220;378 662 315 630 252 567 220 504 189 378 189 189 220 94 284 32 346 0;410 0 472 32 536 94 567 189 567 220 536 315 472 378 410 410"],"7":[630,"158 662 158 472;158 536 189 598 252 662 315 662 472 567 536 567 567 598 598 662;189 598 252 630 315 630 472 567;598 662 598 567 567 472 441 315 410 252 378 158 378 0;567 472 410 315 378 252 346 158 346 0"],"8":[630,"315 662 220 630 189 567 189 472 220 410 315 378 441 378 536 410 567 472 567 567 536 630 441 662 315 662;315 662 252 630 220 567 220 472 252 410 315 378;441 378 504 410 536 472 536 567 504 630 441 662;315 378 220 346 189 315 158 252 158 126 189 63 220 32 315 0 441 0 536 32 567 63 598 126 598 252 567 315 536 346 441 378;315 378 252 346 220 315 189 252 189 126 220 63 252 32 315 0;441 0 504 32 536 63 567 126 567 252 536 315 504 346 441 378"],"9":[630,"567 441 536 346 472 284 378 252 346 252 252 284 189 346 158 441 158 472 189 567 252 630 346 662 410 662 504 630 567 567 598 472 598 284 567 158 536 94 472 32 378 0 284 0 220 32 189 94 189 126 220 158 252 126 220 94;346 252 284 284 220 346 189 441 189 472 220 567 284 630 346 662;410 662 472 630 536 567 567 472 567 284 536 158 504 94 441 32 378 0"],":":[252,"189 378 158 346 189 315 220 346 189 378;189 158 158 126 189 94 220 126 189 158"],";":[252,"189 378 158 346 189 315 220 346 189 378;220 126 189 94 158 126 189 158 220 126 220 63 158 0"],"<":[756,"693 567 189 284 693 0"],"=":[819,"189 378 756 378;189 189 756 189"],">":[756,"189 567 693 284 189 0"],"?":[567,"189 536 220 504 189 472 158 504 158 536 189 598 220 630 284 662 378 662 472 630 504 598 536 536 536 472 504 410 472 378 346 315 346 220;378 662 441 630 472 598 504 536 504 472 472 410 410 346;346 63 315 32 346 0 378 32 346 63"],"@":[850,"630 410 598 472 536 504 441 504 378 472 346 441 315 346 315 252 346 189 410 158 504 158 567 189 598 252;441 504 378 441 346 346 346 252 378 189 410 158;630 504 598 252 598 189 662 158 724 158 788 220 819 315 819 378 788 472 756 536 693 598 630 630 536 662 441 662 346 630 284 598 220 536 189 472 158 378 158 284 189 189 220 126 284 63 346 32 441 0 536 0 630 32 693 63 724 94;662 504 630 252 630 189 662 158"],"A":[630,"378 662 158 0;378 662 598 0;378 567 567 0;220 189 504 189;94 0 284 0;472 0 662 0"],"B":[693,"220 662 220 0;252 662 252 0;126 662 504 662 598 630 630 598 662 536 662 472 630 410 598 378 504 346;504 662 567 630 598 598 630 536 630 472 598 410 567 378 504 346;252 346 504 346 598 315 630 284 662 220 662 126 630 63 598 32 504 0 126 0;504 346 567 315 598 284 630 220 630 126 598 63 567 32 504 0"],"C":[662,"598 567 630 472 630 662 598 567 536 630 441 662 378 662 284 630 220 567 189 504 158 410 158 252 189 158 220 94 284 32 378 0 441 0 536 32 598 94 630 158;378 662 315 630 252 567 220 504 189 410 189 252 220 158 252 94 315 32 378 0"],"D":[693,"220 662 220 0;252 662 252 0;126 662 441 662 536 630 598 567 630 504 662 410 662 252 630 158 598 94 536 32 441 0 126 0;441 662 504 630 567 567 598 504 630 410 630 252 598 158 567 94 504 32 441 0"],"E":[662,"220 662 220 0;252 662 252 0;441 472 441 220;126 662 630 662 630 472 598 662;252 346 441 346;126 0 630 0 630 189 598 0"],"F":[630,"220 662 220 0;252 662 252 0;441 472 441 220;126 662 630 662 630 472 598 662;252 346 441 346;126 0 346 0"],"G":[724,"598 567 630 472 630 662 598 567 536 630 441 662 378 662 284 630 220 567 189 504 158 410 158 252 189 158 220 94 284 32 378 0 441 0 536 32 598 94;378 662 315 630 252 567 220 504 189 410 189 252 220 158 252 94 315 32 378 0;598 252 598 0;630 252 630 0;504 252 724 252"],"H":[756,"220 662 220 0;252 662 252 0;630 662 630 0;662 662 662 0;126 662 346 662;536 662 756 662;252 346 630 346;126 0 346 0;536 0 756 0"],"I":[346,"220 662 220 0;252 662 252 0;126 662 346 662;126 0 346 0"],"J":[472,"378 662 378 126 346 32 284 0 220 0 158 32 126 94 126 158 158 189 189 158 158 126;346 662 346 126 315 32 284 0;252 662 472 662"],"K":[693,"220 662 220 0;252 662 252 0;662 662 252 252;410 378 662 0;378 378 630 0;126 662 346 662;536 662 724 662;126 0 346 0;536 0 724 0"],"L":[567,"220 662 220 0;252 662 252 0;126 662 346 662;126 0 598 0 598 189 567 0"],"M":[788,"220 662 220 0;252 662 441 94;220 662 441 0;662 662 441 0;662 662 662 0;693 662 693 0;126 662 252 662;662 662 788 662;126 0 315 0;567 0 788 0"],"N":[724,"220 662 220 0;252 662 630 63;252 598 630 0;630 662 630 0;126 662 252 662;536 662 724 662;126 0 315 0"],"O":[693,"378 662 284 630 220 567 189 504 158 378 158 284 189 158 220 94 284 32 378 0 441 0 536 32 598 94 630 158 662 284 662 378 630 504 598 567 536 630 441 662 378 662;378 662 315 630 252 567 220 504 189 378 189 284 220 158 252 94 315 32 378 0;441 0 504 32 567 94 598 158 630 284 630 378 598 504 567 567 504 630 441 662"],"P":[693,"220 662 220 0;252 662 252 0;126 662 504 662 598 630 630 598 662 536 662 441 630 378 598 346 504 315 252 315;504 662 567 630 598 598 630 536 630 441 598 378 567 346 504 315;126 0 346 0"],"Q":[693,"378 662 284 630 220 567 189 504 158 378 158 284 189 158 220 94 284 32 378 0 441 0 536 32 598 94 630 158 662 284 662 378 630 504 598 567 536 630 441 662 378 662;378 662 315 630 252 567 220 504 189 378 189 284 220 158 252 94 315 32 378 0;441 0 504 32 567 94 598 158 630 284 630 378 598 504 567 567 504 630 441 662;284 63 284 94 315 158 378 189 410 189 472 158 504 94 536 -126 567 -158 630 -158 662 -94 662 -63;504 94 536 -32 567 -94 598 -126 630 -126 662 -94"],"R":[693,"220 662 220 0;252 662 252 0;126 662 504 662 598 630 630 598 662 536 662 472 630 410 598 378 504 346 252 346;504 662 567 630 598 598 630 536 630 472 598 410 567 378 504 346;126 0 346 0;410 346 472 315 504 284 598 63 630 32 662 32 693 63;472 315 504 252 567 32 598 0 662 0 693 63 693 94"],"S":[630,"567 567 598 662 598 472 567 567 504 630 410 662 315 662 220 630 158 567 158 504 189 441 220 410 284 378 472 315 536 284 598 220;158 504 220 441 284 410 472 346 536 315 567 284 598 220 598 94 536 32 441 0 346 0 252 32 189 94 158 189 158 0 189 94"],"T":[598,"346 662 346 0;378 662 378 0;158 662 126 472 126 662 598 662 598 472 567 662;252 0 472 0"],"U":[756,"220 662 220 189 252 94 315 32 410 0 472 0 567 32 630 94 662 189 662 662;252 662 252 189 284 94 346 32 410 0;126 662 346 662;567 662 756 662"],"V":[630,"158 662 378 0;189 662 378 94;598 662 378 0;94 662 284 662;472 662 662 662"],"W":[756,"189 662 315 0;220 662 315 158;441 662 315 0;441 662 567 0;472 662 567 158;693 662 567 0;94 662 315 662;598 662 788 662"],"X":[630,"158 662 567 0;189 662 598 0;598 662 158 0;94 662 284 662;472 662 662 662;94 0 284 0;472 0 662 0"],"Y":[662,"158 662 378 315 378 0;189 662 410 315 410 0;630 662 410 315;94 662 284 662;504 662 693 662;284 0 504 0"],"Z":[630,"567 662 158 0;598 662 189 0;189 662 158 472 158 662 598 662;158 0 598 0 598 189 567 0"],"[":[441,"189 788 189 -220;220 788 220 -220;189 788 410 788;189 -220 410 -220"],"\\":[441,"63 662 504 -94"],"]":[441,"346 788 346 -220;378 788 378 -220;158 788 378 788;158 -220 378 -220"],"^":[693,"158 220 410 378 662 220;158 220 410 346 662 220"],"_":[630,"63 -220 693 -220"],"`":[378,"189 662 346 472;189 662 158 630 346 472"],"a":[630,"220 378 220 346 189 346 189 378 220 410 284 441 410 441 472 410 504 378 536 315 536 94 567 32 598 0;504 378 504 94 536 32 598 0 630 0;504 315 472 284 284 252 189 220 158 158 158 94 189 32 284 0 378 0 441 32 504 94;284 252 220 220 189 158 189 94 220 32 284 0"],"b":[662,"220 662 220 0;252 662 252 0;252 346 315 410 378 441 441 441 536 410 598 346 630 252 630 189 598 94 536 32 441 0 378 0 315 32 252 94;441 441 504 410 567 346 598 252 598 189 567 94 504 32 441 0;126 662 252 662"],"c":[598,"536 346 504 315 536 284 567 315 567 346 504 410 441 441 346 441 252 410 189 346 158 252 158 189 189 94 252 32 346 0 410 0 504 32 567 94;346 441 284 410 220 346 189 252 189 189 220 94 284 32 346 0"],"d":[662,"536 662 536 0;567 662 567 0;536 346 472 410 410 441 346 441 252 410 189 346 158 252 158 189 189 94 252 32 346 0 410 0 472 32 536 94;346 441 284 410 220 346 189 252 189 189 220 94 284 32 346 0;441 662 567 662;536 0 662 0"],"e":[598,"189 252 567 252 567 315 536 378 504 410 441 441 346 441 252 410 189 346 158 252 158 189 189 94 252 32 346 0 410 0 504 32 567 94;536 252 536 346 504 410;346 441 284 410 220 346 189 252 189 189 220 94 284 32 346 0"],"f":[410,"378 630 346 598 378 567 410 598 410 630 378 662 315 662 252 630 220 567 220 0;315 662 284 630 252 567 252 0;126 441 378 441;126 0 346 0"],"g":[598,"315 441 252 410 220 378 189 315 189 252 220 189 252 158 315 126 378 126 441 158 472 189 504 252 504 315 472 378 441 410 378 441 315 441;252 410 220 346 220 220 252 158;441 158 472 220 472 346 441 410;472 378 504 410 567 441 567 410 504 410;220 189 189 158 158 94 158 63 189 0 284 -32 441 -32 536 -63 567 -94;158 63 189 32 284 0 441 0 536 -32 567 -94 567 -126 536 -189 441 -220 252 -220 158 -189 126 -126 126 -94 158 -32 252 0"],"h":[693,"220 662 220 0;252 662 252 0;252 346 315 410 410 441 472 441 567 410 598 346 598 0;472 441 536 410 567 346 567 0;126 662 252 662;126 0 346 0;472 0 693 0"],"i":[346,"220 662 189 630 220 598 252 630 220 662;220 441 220 0;252 441 252 0;126 441 252 441;126 0 346 0"],"j":[346,"252 662 220 630 252 598 284 630 252 662;284 441 284 -126 252 -189 189 -220 126 -220 94 -189 94 -158 126 -126 158 -158 126 -189;252 441 252 -126 220 -189 189 -220;158 441 284 441"],"k":[662,"220 662 220 0;252 662 252 0;567 441 252 126;410 252 598 0;378 252 567 0;126 662 252 662;472 441 662 441;126 0 346 0;472 0 662 0"],"l":[346,"220 662 220 0;252 662 252 0;126 662 252 662;126 0 346 0"],"m":[1040,"220 441 220 0;252 441 252 0;252 346 315 410 410 441 472 441 567 410 598 346 598 0;472 441 536 410 567 346 567 0;598 346 662 410 756 441 819 441 914 410 945 346 945 0;819 441 882 410 914 346 914 0;126 441 252 441;126 0 346 0;472 0 693 0;819 0 1040 0"],"n":[693,"220 441 220 0;252 441 252 0;252 346 315 410 410 441 472 441 567 410 598 346 598 0;472 441 536 410 567 346 567 0;126 441 252 441;126 0 346 0;472 0 693 0"],"o":[630,"346 441 252 410 189 346 158 252 158 189 189 94 252 32 346 0 410 0 504 32 567 94 598 189 598 252 567 346 504 410 410 441 346 441;346 441 284 410 220 346 189 252 189 189 220 94 284 32 346 0;410 0 472 32 536 94 567 189 567 252 536 346 472 410 410 441"],"p":[662,"220 441 220 -220;252 441 252 -220;252 346 315 410 378 441 441 441 536 410 598 346 630 252 630 189 598 94 536 32 441 0 378 0 315 32 252 94;441 441 504 410 567 346 598 252 598 189 567 94 504 32 441 0;126 441 252 441;126 -220 346 -220"],"q":[630,"536 441 536 -220;567 441 567 -220;536 346 472 410 410 441 346 441 252 410 189 346 158 252 158 189 189 94 252 32 346 0 410 0 472 32 536 94;346 441 284 410 220 346 189 252 189 189 220 94 284 32 346 0;441 -220 662 -220"],"r":[536,"220 441 220 0;252 441 252 0;252 252 284 346 346 410 410 441 504 441 536 410 536 378 504 346 472 378 504 410;126 441 252 441;126 0 346 0"],"s":[536,"472 378 504 441 504 315 472 378 441 410 378 441 252 441 189 410 158 378 158 315 189 284 252 252 410 189 472 158 504 126;158 346 189 315 252 284 410 220 472 189 504 158 504 63 472 32 410 0 284 0 220 32 189 63 158 126 158 0 189 63"],"t":[472,"220 662 220 126 252 32 315 0 378 0 441 32 472 94;252 662 252 126 284 32 315 0;126 441 378 441"],"u":[693,"220 441 220 94 252 32 346 0 410 0 504 32 567 94;252 441 252 94 284 32 346 0;567 441 567 0;598 441 598 0;126 441 252 441;472 441 598 441;567 0 693 0"],"v":[567,"158 441 346 0;189 441 346 63;536 441 346 0;94 441 284 441;410 441 598 441"],"w":[756,"189 441 315 0;220 441 315 94;441 441 315 0;441 441 567 0;472 441 567 94;693 441 567 0;94 441 315 441;598 441 788 441"],"x":[630,"189 441 536 0;220 441 567 0;567 441 189 0;126 441 315 441;441 441 630 441;126 0 315 0;441 0 630 0"],"y":[598,"189 441 378 0;220 441 378 63;567 441 378 0 315 -126 252 -189 189 -220 158 -220 126 -189 158 -158 189 -189;126 441 315 441;441 441 630 441"],"z":[567,"504 441 158 0;536 441 189 0;189 441 158 315 158 441 536 441;158 0 536 0 536 126 504 0"],"{":[441,"346 788 284 756 252 724 220 662 220 598 252 536 284 504 315 441 315 378 252 315;284 756 252 693 252 630 284 567 315 536 346 472 346 410 315 346 189 284 315 220 346 158 346 94 315 32 284 0 252 -63 252 -126 284 -189;252 252 315 189 315 126 284 63 252 32 220 -32 220 -94 252 -158 284 -189 346 -220"],"|":[252,"189 788 189 -220"],"}":[441,"220 788 284 756 315 724 346 662 346 598 315 536 284 504 252 441 252 378 315 315;284 756 315 693 315 630 284 567 252 536 220 472 220 410 252 346 378 284 252 220 220 158 220 94 252 32 284 0 315 -63 315 -126 284 -189;315 252 252 189 252 126 284 63 315 32 346 -32 346 -94 315 -158 284 -189 220 -220"],"~":[756,"158 189 158 252 189 346 252 378 315 378 378 346 504 252 567 220 630 220 693 252 724 315;158 252 189 315 252 346 315 346 378 315 504 220 567 189 630 189 693 220 724 315 724 378"],"\u00a0":[378,""],"\u00a1":[315,"220 0 252 63 220 441 189 63 220 0;220 63 220 252;220 598 252 630 220 662 189 630 220 598"],"\u00a2":[151,"536 346 504 315 536 284 567 315 567 346 504 410 441 441 346 441 252 410 189 346 158 252 158 189 189 94 252 32 346 0 410 0 504 32 567 94;346 441 284 410 220 346 189 252 189 189 220 94 284 32 346 0;340 510 340 -94"],"\u00a5":[662,"158 662 378 315 378 0;189 662 410 315 410 0;630 662 410 315;94 662 284 662;504 662 693 662;284 0 504 0;227 170 567 170;227 246 567 246"],"\u00a6":[76,"227 236 227 -66;227 709 227 406"],"\u00a8":[567,"256 724 224 693 256 662 287 693 256 724;500 724 469 693 500 662 532 693 500 724"],"\u00a9":[693,"378 662 315 630 252 567 220 504 189 410 189 252 220 158 252 94 315 32 378 0 504 0 567 32 630 94 662 158 693 252 693 410 662 504 630 567 567 630 504 662 378 662;410 630 315 598 252 504 220 410 220 252 252 158 315 63 410 32 472 32 567 63 630 158 662 252 662 410 630 504 567 598 472 630 410 630;551 410 536 441 504 472 472 488 410 488 378 472 346 441 331 410 315 362 315 284 331 236 346 205 378 173 410 158 472 158 504 173 536 205 551 236;551 410 536 410 520 441 504 457 472 472 410 472 378 457 346 410 331 362 331 284 346 236 378 189 410 173 472 173 504 189 520 205 536 236 551 236"],"\u00aa":[315,"236 819 236 803 220 803 220 819 236 835 268 850 331 850 362 835 378 819 394 788 394 677 410 646 425 630;378 819 378 677 394 646 425 630 441 630;378 788 362 772 268 756 220 740 205 709 205 677 220 646 268 630 315 630 346 646 378 677;268 756 236 740 220 709 220 677 236 646 268 630"],"\u00ab":[454,"277 454 76 227 277 0;403 454 202 227 403 0"],"\u00ae":[693,"378 662 315 630 252 567 220 504 189 410 189 252 220 158 252 94 315 32 378 0 504 0 567 32 630 94 662 158 693 252 693 410 662 504 630 567 567 630 504 662 378 662;410 630 315 598 252 504 220 410 220 252 252 158 315 63 410 32 472 32 567 63 630 158 662 252 662 410 630 504 567 598 472 630 410 630;331 488 331 158;346 472 346 158 331 158;331 488 457 488 504 472 520 457 536 425 536 378 520 346 504 331 457 315 346 315;346 472 457 472 504 457 520 425 520 378 504 346 457 331 346 331;425 315 520 158 536 158;441 315 536 158"],"\u00b0":[249,"236 765 208 756 189 737 180 718 170 680 170 652 180 614 189 595 208 576 236 567 255 567 284 576 302 595 312 614 321 652 321 680 312 718 302 737 284 756 255 765 236 765;236 765 217 756 198 737 189 718 180 680 180 652 189 614 198 595 217 576 236 567;255 567 274 576 293 595 302 614 312 652 312 680 302 718 293 737 274 756 255 765"],"\u00b1":[655,"605 38 1058 38;832 643 832 189;605 416 1058 416"],"\u00b2":[315,"220 898 236 882 220 866 205 882 205 898 220 929 236 945 284 961 346 961 394 945 410 929 425 898 425 866 410 835 362 803 284 772 252 756 220 724 205 677 205 630;346 961 378 945 394 929 410 898 410 866 394 835 346 803 284 772;205 662 220 677 252 677 331 646 378 646 410 662 425 677;252 677 331 630 394 630 410 646 425 677 425 709"],"\u00b3":[315,"220 898 236 882 220 866 205 882 205 898 220 929 236 945 284 961 346 961 394 945 410 914 410 866 394 835 346 819 299 819;346 961 378 945 394 914 394 866 378 835 346 819;346 819 378 803 410 772 425 740 425 693 410 662 394 646 346 630 284 630 236 646 220 662 205 693 205 709 220 724 236 709 220 693;394 788 410 740 410 693 394 662 378 646 346 630"],"\u00b4":[378,"410 788 252 598;410 788 441 756 252 598"],"\u00b7":[302,"302 378 265 340 302 302 340 340 302 378"],"\u00b9":[315,"252 898 284 914 331 961 331 630;315 945 315 630;252 630 394 630"],"\u00ba":[249,"236 765 208 756 189 737 180 718 170 680 170 652 180 614 189 595 208 576 236 567 255 567 284 576 302 595 312 614 321 652 321 680 312 718 302 737 284 756 255 765 236 765;236 765 217 756 198 737 189 718 180 680 180 652 189 614 198 595 217 576 236 567;255 567 274 576 293 595 302 614 312 652 312 680 302 718 293 737 274 756 255 765"],"\u00bb":[454,"76 454 277 227 76 0;202 454 403 227 202 0"],"\u00bc":[680,"151 699 189 718 246 775 246 378;227 756 227 378;151 378 321 378;724 788 158 -220;737 340 737 -19;756 378 756 -19;756 378 548 94 850 94;680 -19 813 -19"],"\u00bd":[680,"151 699 189 718 246 775 246 378;227 756 227 378;151 378 321 378;724 788 158 -220;586 302 605 284 586 265 567 284 567 302 586 340 605 359 662 378 737 378 794 359 813 340 832 302 832 265 813 227 756 189 662 151 624 132 586 94 567 38 567 -19;737 378 775 359 794 340 813 302 813 265 794 227 737 189 662 151;567 19 586 38 624 38 718 0 775 0 813 19 832 38;624 38 718 -19 794 -19 813 0 832 38 832 76"],"\u00be":[680,"113 699 132 680 113 662 94 680 94 699 113 737 132 756 189 775 265 775 321 756 340 718 340 662 321 624 265 605 208 605;265 775 302 756 321 718 321 662 302 624 265 605;265 605 302 586 340 548 359 510 359 454 340 416 321 397 265 378 189 378 132 397 113 416 94 454 94 472 113 491 132 472 113 454;321 567 340 510 340 454 321 416 302 397 265 378;724 788 158 -220;737 340 737 -19;756 378 756 -19;756 378 548 94 850 94;680 -19 813 -19"],"\u00bf":[567,"504 126 472 158 504 189 536 158 536 126 504 63 472 32 410 0 315 0 220 32 189 63 158 126 158 189 189 252 220 284 346 346 346 441;315 0 252 32 220 63 189 126 189 189 220 252 284 315;346 598 378 630 346 662 315 630 346 598"],"\u00c0":[630,"378 662 158 0;378 662 598 0;378 567 567 0;220 189 504 189;94 0 284 0;472 0 662 0;252 1040 410 850;252 1040 220 1008 410 850"],"\u00c1":[630,"378 662 158 0;378 662 598 0;378 567 567 0;220 189 504 189;94 0 284 0;472 0 662 0;693 1071 536 882;693 1071 724 1040 536 882"],"\u00c2":[630,"378 662 158 0;378 662 598 0;378 567 567 0;220 189 504 189;94 0 284 0;472 0 662 0;268 788 394 866 520 788;268 788 394 850 520 788"],"\u00c3":[630,"378 662 158 0;378 662 598 0;378 567 567 0;220 189 504 189;94 0 284 0;472 0 662 0;220 813 220 850 239 907 277 926 315 926 353 907 428 850 466 832 504 832 542 850 561 888;220 850 239 888 277 907 315 907 353 888 428 832 466 813 504 813 542 832 561 888 561 926"],"\u00c4":[630,"378 662 158 0;378 662 598 0;378 567 567 0;220 189 504 189;94 0 284 0;472 0 662 0;288 945 256 914 288 882 319 914 288 945;531 945 500 914 531 882 563 914 531 945"],"\u00c5":[630,"378 662 158 0;378 662 598 0;378 567 567 0;220 189 504 189;94 0 284 0;472 0 662 0;350 1049 321 1040 302 1021 293 1002 284 964 284 936 293 898 302 879 321 860 350 850 369 850 397 860 416 879 425 898 435 936 435 964 425 1002 416 1021 397 1040 369 1049 350 1049;350 1049 331 1040 312 1021 302 1002 293 964 293 936 302 898 312 879 331 860 350 850;369 850 387 860 406 879 416 898 425 936 425 964 416 1002 406 1021 387 1040 369 1049"],"\u00c8":[662,"220 662 220 0;252 662 252 0;441 472 441 220;126 662 630 662 630 472 598 662;252 346 441 346;126 0 630 0 630 189 598 0;268 1040 425 850;268 1040 236 1008 425 850"],"\u00c9":[662,"220 662 220 0;252 662 252 0;441 472 441 220;126 662 630 662 630 472 598 662;252 346 441 346;126 0 630 0 630 189 598 0;646 1071 488 882;646 1071 677 1040 488 882"],"\u00ca":[662,"220 662 220 0;252 662 252 0;441 472 441 220;126 662 630 662 630 472 598 662;252 346 441 346;126 0 630 0 630 189 598 0;276 788 402 866 528 788;276 788 402 850 528 788"],"\u00cb":[662,"220 662 220 0;252 662 252 0;441 472 441 220;126 662 630 662 630 472 598 662;252 346 441 346;126 0 630 0 630 189 598 0;298 945 267 914 298 882 330 914 298 945;552 945 521 914 552 882 584 914 552 945"],"\u00cc":[346,"220 662 220 0;252 662 252 0;126 662 346 662;126 0 346 0;110 1040 268 850;110 1040 79 1008 268 850"],"\u00cd":[346,"220 662 220 0;252 662 252 0;126 662 346 662;126 0 346 0;488 1071 331 882;488 1071 520 1040 331 882"],"\u00ce":[346,"220 662 220 0;252 662 252 0;126 662 346 662;126 0 346 0;118 788 244 866 370 788;118 788 244 850 370 788"],"\u00cf":[346,"220 662 220 0;252 662 252 0;126 662 346 662;126 0 346 0;136 945 105 914 136 882 168 914 136 945;399 945 368 914 399 882 431 914 399 945"],"\u00d0":[693,"94 252 378 252;220 662 220 0;252 662 252 0;126 662 441 662 536 630 598 567 630 504 662 410 662 252 630 158 598 94 536 32 441 0 126 0;441 662 504 630 567 567 598 504 630 410 630 252 598 158 567 94 504 32 441 0"],"\u00d1":[724,"220 662 220 0;252 662 630 63;252 598 630 0;630 662 630 0;126 662 252 662;536 662 724 662;126 0 315 0;239 813 239 850 258 907 296 926 334 926 372 907 447 850 485 832 523 832 561 850 580 888;239 850 258 888 296 907 334 907 372 888 447 832 485 813 523 813 561 832 580 888 580 926"],"\u00d2":[693,"378 662 284 630 220 567 189 504 158 378 158 284 189 158 220 94 284 32 378 0 441 0 536 32 598 94 630 158 662 284 662 378 630 504 598 567 536 630 441 662 378 662;378 662 315 630 252 567 220 504 189 378 189 284 220 158 252 94 315 32 378 0;441 0 504 32 567 94 598 158 630 284 630 378 598 504 567 567 504 630 441 662;284 1040 441 850;284 1040 252 1008 441 850"],"\u00d3":[693,"378 662 284 630 220 567 189 504 158 378 158 284 189 158 220 94 284 32 378 0 441 0 536 32 598 94 630 158 662 284 662 378 630 504 598 567 536 630 441 662 378 662;378 662 315 630 252 567 220 504 189 378 189 284 220 158 252 94 315 32 378 0;441 0 504 32 567 94 598 158 630 284 630 378 598 504 567 567 504 630 441 662;662 1071 504 882;662 1071 693 1040 504 882"],"\u00d4":[693,"378 662 284 630 220 567 189 504 158 378 158 284 189 158 220 94 284 32 378 0 441 0 536 32 598 94 630 158 662 284 662 378 630 504 598 567 536 630 441 662 378 662;378 662 315 630 252 567 220 504 189 378 189 284 220 158 252 94 315 32 378 0;441 0 504 32 567 94 598 158 630 284 630 378 598 504 567 567 504 630 441 662;284 788 410 866 536 788;284 788 410 850 536 788"],"\u00d5":[693,"378 662 284 630 220 567 189 504 158 378 158 284 189 158 220 94 284 32 378 0 441 0 536 32 598 94 630 158 662 284 662 378 630 504 598 567 536 630 441 662 378 662;378 662 315 630 252 567 220 504 189 378 189 284 220 158 252 94 315 32 378 0;441 0 504 32 567 94 598 158 630 284 630 378 598 504 567 567 504 630 441 662;233 813 233 850 252 907 290 926 328 926 365 907 441 850 479 832 517 832 554 850 573 888;233 850 252 888 290 907 328 907 365 888 441 832 479 813 517 813 554 832 573 888 573 926"],"\u00d6":[693,"378 662 284 630 220 567 189 504 158 378 158 284 189 158 220 94 284 32 378 0 441 0 536 32 598 94 630 158 662 284 662 378 630 504 598 567 536 630 441 662 378 662;378 662 315 630 252 567 220 504 189 378 189 284 220 158 252 94 315 32 378 0;441 0 504 32 567 94 598 158 630 284 630 378 598 504 567 567 504 630 441 662;313 945 282 914 313 882 345 914 313 945;569 945 537 914 569 882 600 914 569 945"],"\u00d7":[567,"189 441 536 0 567 0;189 441 220 441 567 0;567 441 536 441 189 0;567 441 220 0 189 0"],"\u00d8":[693,"378 662 284 630 220 567 189 504 158 378 158 284 189 158 220 94 284 32 378 0 441 0 536 32 598 94 630 158 662 284 662 378 630 504 598 567 536 630 441 662 378 662;378 662 315 630 252 567 220 504 189 378 189 284 220 158 252 94 315 32 378 0;441 0 504 32 567 94 598 158 630 284 630 378 598 504 567 567 504 630 441 662;652 737 142 -170"],"\u00d9":[756,"220 662 220 189 252 94 315 32 410 0 472 0 567 32 630 94 662 189 662 662;252 662 252 189 284 94 346 32 410 0;126 662 346 662;567 662 756 662;315 1040 472 850;315 1040 284 1008 472 850"],"\u00da":[756,"220 662 220 189 252 94 315 32 410 0 472 0 567 32 630 94 662 189 662 662;252 662 252 189 284 94 346 32 410 0;126 662 346 662;567 662 756 662;693 1071 536 882;693 1071 724 1040 536 882"],"\u00db":[756,"220 662 220 189 252 94 315 32 410 0 472 0 567 32 630 94 662 189 662 662;252 662 252 189 284 94 346 32 410 0;126 662 346 662;567 662 756 662;299 788 425 866 551 788;299 788 425 850 551 788"],"\u00dc":[756,"220 662 220 189 252 94 315 32 410 0 472 0 567 32 630 94 662 189 662 662;252 662 252 189 284 94 346 32 410 0;126 662 346 662;567 662 756 662;348 945 316 914 348 882 379 914 348 945;597 945 566 914 597 882 629 914 597 945"],"\u00dd":[662,"158 662 378 315 378 0;189 662 410 315 410 0;630 662 410 315;94 662 284 662;504 662 693 662;284 0 504 0;646 1071 488 882;646 1071 677 1040 488 882"],"\u00e0":[630,"220 378 220 346 189 346 189 378 220 410 284 441 410 441 472 410 504 378 536 315 536 94 567 32 598 0;504 378 504 94 536 32 598 0 630 0;504 315 472 284 284 252 189 220 158 158 158 94 189 32 284 0 378 0 441 32 504 94;284 252 220 220 189 158 189 94 220 32 284 0;220 819 378 630;220 819 189 788 378 630"],"\u00e1":[630,"220 378 220 346 189 346 189 378 220 410 284 441 410 441 472 410 504 378 536 315 536 94 567 32 598 0;504 378 504 94 536 32 598 0 630 0;504 315 472 284 284 252 189 220 158 158 158 94 189 32 284 0 378 0 441 32 504 94;284 252 220 220 189 158 189 94 220 32 284 0;536 788 378 598;536 788 567 756 378 598"],"\u00e2":[630,"220 378 220 346 189 346 189 378 220 410 284 441 410 441 472 410 504 378 536 315 536 94 567 32 598 0;504 378 504 94 536 32 598 0 630 0;504 315 472 284 284 252 189 220 158 158 158 94 189 32 284 0 378 0 441 32 504 94;284 252 220 220 189 158 189 94 220 32 284 0;268 536 394 614 520 536;268 536 394 598 520 536"],"\u00e3":[630,"220 378 220 346 189 346 189 378 220 410 284 441 410 441 472 410 504 378 536 315 536 94 567 32 598 0;504 378 504 94 536 32 598 0 630 0;504 315 472 284 284 252 189 220 158 158 158 94 189 32 284 0 378 0 441 32 504 94;284 252 220 220 189 158 189 94 220 32 284 0;202 605 202 643 220 699 258 718 296 718 334 699 410 643 447 624 485 624 523 643 542 680;202 643 220 680 258 699 296 699 334 680 410 624 447 605 485 605 523 624 542 680 542 718"],"\u00e4":[630,"220 378 220 346 189 346 189 378 220 410 284 441 410 441 472 410 504 378 536 315 536 94 567 32 598 0;504 378 504 94 536 32 598 0 630 0;504 315 472 284 284 252 189 220 158 158 158 94 189 32 284 0 378 0 441 32 504 94;284 252 220 220 189 158 189 94 220 32 284 0;279 724 248 693 279 662 311 693 279 724;540 724 508 693 540 662 571 693 540 724"],"\u00e5":[630,"220 378 220 346 189 346 189 378 220 410 284 441 410 441 472 410 504 378 536 315 536 94 567 32 598 0;504 378 504 94 536 32 598 0 630 0;504 315 472 284 284 252 189 220 158 158 158 94 189 32 284 0 378 0 441 32 504 94;284 252 220 220 189 158 189 94 220 32 284 0;331 860 302 850 284 832 274 813 265 775 265 747 274 709 284 690 302 671 331 662 350 662 378 671 397 690 406 709 416 747 416 775 406 813 397 832 378 850 350 860 331 860;331 860 312 850 293 832 284 813 274 775 274 747 284 709 293 690 312 671 331 662;350 662 369 671 387 690 397 709 406 747 406 775 397 813 387 832 369 850 350 860"],"\u00e8":[598,"189 252 567 252 567 315 536 378 504 410 441 441 346 441 252 410 189 346 158 252 158 189 189 94 252 32 346 0 410 0 504 32 567 94;536 252 536 346 504 410;346 441 284 410 220 346 189 252 189 189 220 94 284 32 346 0;205 819 362 630;205 819 173 788 362 630"],"\u00e9":[598,"189 252 567 252 567 315 536 378 504 410 441 441 346 441 252 410 189 346 158 252 158 189 189 94 252 32 346 0 410 0 504 32 567 94;536 252 536 346 504 410;346 441 284 410 220 346 189 252 189 189 220 94 284 32 346 0;520 788 362 598;520 788 551 756 362 598"],"\u00ea":[598,"189 252 567 252 567 315 536 378 504 410 441 441 346 441 252 410 189 346 158 252 158 189 189 94 252 32 346 0 410 0 504 32 567 94;536 252 536 346 504 410;346 441 284 410 220 346 189 252 189 189 220 94 284 32 346 0;260 536 386 614 512 536;260 536 386 598 512 536"],"\u00eb":[598,"189 252 567 252 567 315 536 378 504 410 441 441 346 441 252 410 189 346 158 252 158 189 189 94 252 32 346 0 410 0 504 32 567 94;536 252 536 346 504 410;346 441 284 410 220 346 189 252 189 189 220 94 284 32 346 0;263 724 231 693 263 662 294 693 263 724;525 724 493 693 525 662 556 693 525 724"],"\u00ec":[346,"220 441 220 0;252 441 252 0;126 441 252 441;126 0 346 0;79 819 236 630;79 819 47 788 236 630"],"\u00ed":[346,"220 441 220 0;252 441 252 0;126 441 252 441;126 0 346 0;394 788 236 598;394 788 425 756 236 598"],"\u00ee":[346,"220 441 220 0;252 441 252 0;126 441 252 441;126 0 346 0;118 536 244 614 370 536;118 536 244 598 370 536"],"\u00ef":[346,"220 441 220 0;252 441 252 0;126 441 252 441;126 0 346 0;148 724 116 693 148 662 179 693 148 724;388 724 356 693 388 662 419 693 388 724"],"\u00f1":[693,"220 441 220 0;252 441 252 0;252 346 315 410 410 441 472 441 567 410 598 346 598 0;472 441 536 410 567 346 567 0;126 441 252 441;126 0 346 0;472 0 693 0;214 605 214 643 233 699 271 718 309 718 346 699 422 643 460 624 498 624 535 643 554 680;214 643 233 680 271 699 309 699 346 680 422 624 460 605 498 605 535 624 554 680 554 718"],"\u00f2":[630,"346 441 252 410 189 346 158 252 158 189 189 94 252 32 346 0 410 0 504 32 567 94 598 189 598 252 567 346 504 410 410 441 346 441;346 441 284 410 220 346 189 252 189 189 220 94 284 32 346 0;410 0 472 32 536 94 567 189 567 252 536 346 472 410 410 441;220 819 378 630;220 819 189 788 378 630"],"\u00f3":[630,"346 441 252 410 189 346 158 252 158 189 189 94 252 32 346 0 410 0 504 32 567 94 598 189 598 252 567 346 504 410 410 441 346 441;346 441 284 410 220 346 189 252 189 189 220 94 284 32 346 0;410 0 472 32 536 94 567 189 567 252 536 346 472 410 410 441;536 788 378 598;536 788 567 756 378 598"],"\u00f4":[630,"346 441 252 410 189 346 158 252 158 189 189 94 252 32 346 0 410 0 504 32 567 94 598 189 598 252 567 346 504 410 410 441 346 441;346 441 284 410 220 346 189 252 189 189 220 94 284 32 346 0;410 0 472 32 536 94 567 189 567 252 536 346 472 410 410 441;268 536 394 614 520 536;268 536 394 598 520 536"],"\u00f5":[630,"346 441 252 410 189 346 158 252 158 189 189 94 252 32 346 0 410 0 504 32 567 94 598 189 598 252 567 346 504 410 410 441 346 441;346 441 284 410 220 346 189 252 189 189 220 94 284 32 346 0;410 0 472 32 536 94 567 189 567 252 536 346 472 410 410 441;202 605 202 643 220 699 258 718 296 718 334 699 410 643 447 624 485 624 523 643 542 680;202 643 220 680 258 699 296 699 334 680 410 624 447 605 485 605 523 624 542 680 542 718"],"\u00f6":[630,"346 441 252 410 189 346 158 252 158 189 189 94 252 32 346 0 410 0 504 32 567 94 598 189 598 252 567 346 504 410 410 441 346 441;346 441 284 410 220 346 189 252 189 189 220 94 284 32 346 0;410 0 472 32 536 94 567 189 567 252 536 346 472 410 410 441;280 724 249 693 280 662 312 693 280 724;539 724 507 693 539 662 570 693 539 724"],"\u00f7":[614,"346 567 315 536 346 504 378 536 346 567;346 252 315 220 346 189 378 220 346 252;142 378 567 378"],"\u00f8":[630,"346 441 252 410 189 346 158 252 158 189 189 94 252 32 346 0 410 0 504 32 567 94 598 189 598 252 567 346 504 410 410 441 346 441;346 441 284 410 220 346 189 252 189 189 220 94 284 32 346 0;410 0 472 32 536 94 567 189 567 252 536 346 472 410 410 441;551 551 154 -154"],"\u00f9":[693,"220 441 220 94 252 32 346 0 410 0 504 32 567 94;252 441 252 94 284 32 346 0;567 441 567 0;598 441 598 0;126 441 252 441;472 441 598 441;567 0 693 0;252 819 410 630;252 819 220 788 410 630"],"\u00fa":[693,"220 441 220 94 252 32 346 0 410 0 504 32 567 94;252 441 252 94 284 32 346 0;567 441 567 0;598 441 598 0;126 441 252 441;472 441 598 441;567 0 693 0;567 788 410 598;567 788 598 756 410 598"],"\u00fb":[693,"220 441 220 94 252 32 346 0 410 0 504 32 567 94;252 441 252 94 284 32 346 0;567 441 567 0;598 441 598 0;126 441 252 441;472 441 598 441;567 0 693 0;284 536 410 614 536 536;284 536 410 598 536 536"],"\u00fc":[693,"220 441 220 94 252 32 346 0 410 0 504 32 567 94;252 441 252 94 284 32 346 0;567 441 567 0;598 441 598 0;126 441 252 441;472 441 598 441;567 0 693 0;320 724 289 693 320 662 352 693 320 724;562 724 530 693 562 662 593 693 562 724"],"\u00fd":[598,"189 441 378 0;220 441 378 63;567 441 378 0 315 -126 252 -189 189 -220 158 -220 126 -189 158 -158 189 -189;126 441 315 441;441 441 630 441;520 788 362 598;520 788 551 756 362 598"],"\u00ff":[598,"189 441 378 0;220 441 378 63;567 441 378 0 315 -126 252 -189 189 -220 158 -220 126 -189 158 -158 189 -189;126 441 315 441;441 441 630 441;271 724 240 693 271 662 303 693 271 724;516 724 485 693 516 662 548 693 516 724"],"\u2013":[614,"142 284 567 284"],"\u2014":[819,"189 284 756 284"],"\u201c":[472,"198 709 269 539;198 709 184 680 269 539;340 709 411 539;340 709 326 680 411 539"],"\u201d":[472,"170 652 99 482;170 652 184 624 99 482;312 652 241 482;312 652 326 624 241 482"],"\u2039":[302,"277 454 76 227 277 0"],"\u203a":[302,"76 454 277 227 76 0"],"\u20ac":[662,"598 567 630 472 630 662 598 567 536 630 441 662 378 662 284 630 220 567 189 504 158 410 158 252 189 158 220 94 284 32 378 0 441 0 536 32 598 94 630 158;378 662 315 630 252 567 220 504 189 410 189 252 220 158 252 94 315 32 378 0;94 227 435 227;94 302 435 302"],"\u0178":[662,"158 662 378 315 378 0;189 662 410 315 410 0;630 662 410 315;94 662 284 662;504 662 693 662;284 0 504 0;301 945 270 914 301 882 333 914 301 945;549 945 518 914 549 882 581 914 549 945"],"\u00b8":[662,"412 2 -5 410 -17 411 -33 411 -33 464 -63 441 -172 304 -110 346 -110 394 -124 404 -97 416 -60 377 -51 378 0"],"\u00e7":[598,"401 -46 454 -76 441 -172 304 -110 346 -110 394 -124 404 -97 416 -60 377 -51 378 -2 -5 386 -25 391 -30 401 -46;536 346 504 315 536 284 567 315 567 346 504 410 441 441 346 441 252 410 189 346 158 252 158 189 189 94 252 32 346 0 410 0 504 32 567 94;346 441 284 410 220 346 189 252 189 189 220 94 284 32 346 0"],"\u00a3":[567,"174 252 458 252;126 0 598 0 598 189 567 0;220 0 220 465 220 620 260 662 398 662 438 500 438 662 403 662;252 0 252 0 252 369 252 465 252 560 273 643 393 656"],"\u00df":[693,"468 662 531 630 562 598 594 536 594 472 562 410 531 378 468 346;250 0 126 0;504 346 567 315 598 284 630 220 630 126 598 63 567 32 504 0;464 346 504 346 598 315 630 284 662 220 662 126 630 63 598 32 504 0 382 0 382 110;468 346 562 378 594 410 626 472 626 536 594 598 562 630 468 662 416 662 378 662 284 630 252 598 220 536 220 447 220 0;378 662 315 630 284 598 252 536 252 457 252 0"],"\u00c7":[662,"412 2 -5 410 -17 411 -33 411 -33 464 -63 441 -172 304 -110 346 -110 394 -124 404 -97 416 -60 377 -51 378 0;598 567 630 472 630 662 598 567 536 630 441 662 378 662 284 630 220 567 189 504 158 410 158 252 189 158 220 94 284 32 378 0 441 0 536 32 598 94 630 158;378 662 315 630 252 567 220 504 189 410 189 252 220 158 252 94 315 32 378 0"]}});
})();
