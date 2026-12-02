/* ===================== THE UFO ARCHIVE (styles: the UFO ARCHIVE block at the end of style.css) ===================== */
(function () {
  "use strict";
  function $(s, r) { return (r || document).querySelector(s); }
  function siteRoot() { var sj = [].filter.call(document.scripts, function (s) { return /site\.js(\?|$)/.test(s.src); })[0]; return sj ? sj.src.replace(/site\.js(\?.*)?$/, "") : ""; }
  function esc(s) { return String(s == null ? "" : s).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); }

  // ---------------------------------------------------------------- 1. the map (.uf-map): every case, place and organisation with coordinates
  var box = $(".uf-map");
  if (box) {
    var COL = { "Mass sighting or wave": "#3FD9A6", "Aviation encounter": "#4EA8FF", "Close encounter or incident": "#F2B84B", "Abduction report": "#E0607E",
      "Crash claim": "#FF8A3D", "Hoax": "#9AA3B5", "Mystery lights": "#C792EA", "Photograph or film": "#FFE066", "Historical account": "#B5835A",
      "Unidentified objects and drones": "#5BC0BE", "Sighting": "#7CF5C8", places: "#FFFFFF", organizations: "#A0A8C8", investigations: "#4EA8FF" };
    var NAME = { places: "Places", organizations: "Organizations", investigations: "Investigations" };
    var css = document.createElement("link"); css.rel = "stylesheet"; css.href = siteRoot() + "vendor/leaflet.css"; document.head.appendChild(css);
    var s = document.createElement("script"); s.src = siteRoot() + "vendor/leaflet.js";
    s.onload = function () {
      fetch(siteRoot() + "map.json").then(function (r) { return r.json(); }).then(function (P) {
        var L = window.L, map = L.map(box, { worldCopyJump: true, scrollWheelZoom: false }).setView([30, 0], 2);
        L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", { maxZoom: 18, attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors' }).addTo(map);
        map.on("focus", function () { map.scrollWheelZoom.enable(); });
        var groups = {};
        P.forEach(function (p) {
          var key = p.g === "cases" ? (p.k || "Sighting") : p.g;
          var m = L.circleMarker([p.lat, p.lon], { radius: 7, color: "#0B1026", weight: 1.5, fillColor: COL[key] || "#3FD9A6", fillOpacity: .92 });
          m.bindPopup('<div class="uf-pop"><b><a href="' + esc(p.u) + '">' + esc(p.t) + '</a></b><small>' + esc(NAME[key] || key) + (p.y ? " · " + esc(p.y) : "") + "</small></div>");
          (groups[key] = groups[key] || L.layerGroup().addTo(map)).addLayer(m);
        });
        var keys = document.createElement("div"); keys.className = "uf-map-keys"; keys.setAttribute("aria-label", "Show or hide");
        Object.keys(groups).sort().forEach(function (k) {
          var b = document.createElement("button"); b.type = "button"; b.setAttribute("aria-pressed", "true");
          b.innerHTML = '<i style="background:' + (COL[k] || "#3FD9A6") + '"></i>' + esc(NAME[k] || k) + " (" + groups[k].getLayers().length + ")";
          b.onclick = function () { var on = b.getAttribute("aria-pressed") === "true"; b.setAttribute("aria-pressed", on ? "false" : "true"); if (on) map.removeLayer(groups[k]); else groups[k].addTo(map); };
          keys.appendChild(b);
        });
        box.parentNode.insertBefore(keys, box);
      });
    };
    document.head.appendChild(s);
  }
})();
