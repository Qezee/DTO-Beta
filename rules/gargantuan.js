// Gargantuan Larva rules (2026-11-27, brief section 4 "Gargantuan Larva", v3.72). Pure (no THREE), for the map loader and tests.
// The body's centre line is CONFIG.gargantuan.path (deck coordinates: x east, z south, y up from the deck floor), the same
// centripetal Catmull-Rom curve the model uses (models/gargantuan-model.js), with the same radius along it.
//   GargantuanRules.samples(G, n) -> [{ x, y, z, r, t }]   n + 1 points tail to head, t by length (0 tail .. 1 head)
//   GargantuanRules.topAt(G, x, z, list) -> height of the body's top over (x, z) on the deck, 0 where there is none
//   GargantuanRules.boxes(G) -> [{ x0, x1, z0, z1, top }] raised-floor boxes under the skin (collision and what shots hit);
//     cells of G.collision.cell m, tops rounded down to G.collision.step m, joined along x where the top is the same
var GargantuanRules = (function () {
  function smooth(e0, e1, x) { var t = Math.max(0, Math.min(1, (x - e0) / (e1 - e0))); return t * t * (3 - 2 * t); }
  // centripetal Catmull-Rom, as THREE.CatmullRomCurve3 'centripetal' (end points mirrored the same way)
  function point(P, t) {
    var l = P.length, p = (l - 1) * t, i = Math.floor(p), w = p - i;
    if (w === 0 && i === l - 1) { i = l - 2; w = 1; }
    function at(k) { return P[k]; }
    var p0 = i > 0 ? at(i - 1) : [2 * P[0][0] - P[1][0], 2 * P[0][1] - P[1][1], 2 * P[0][2] - P[1][2]];
    var p1 = at(i), p2 = at(i + 1);
    var p3 = i + 2 < l ? at(i + 2) : [2 * P[l - 1][0] - P[l - 2][0], 2 * P[l - 1][1] - P[l - 2][1], 2 * P[l - 1][2] - P[l - 2][2]];
    function d(a, b) { var x = b[0] - a[0], y = b[1] - a[1], z = b[2] - a[2]; return Math.pow(x * x + y * y + z * z, 0.25); }
    var dt0 = d(p0, p1), dt1 = d(p1, p2), dt2 = d(p2, p3);
    if (dt1 < 1e-4) dt1 = 1; if (dt0 < 1e-4) dt0 = dt1; if (dt2 < 1e-4) dt2 = dt1;
    var out = [];
    for (var k = 0; k < 3; k++) {
      var x0 = p0[k], x1 = p1[k], x2 = p2[k], x3 = p3[k];
      var t1 = ((x1 - x0) / dt0 - (x2 - x0) / (dt0 + dt1) + (x2 - x1) / dt1) * dt1;
      var t2 = ((x2 - x1) / dt1 - (x3 - x1) / (dt1 + dt2) + (x3 - x2) / dt2) * dt1;
      var c0 = x1, c1 = t1, c2 = -3 * x1 + 3 * x2 - 2 * t1 - t2, c3 = 2 * x1 - 2 * x2 + t1 + t2;
      out.push(c0 + c1 * w + c2 * w * w + c3 * w * w * w);
    }
    return out;
  }
  function radiusAt(G, t) {
    var r = t < G.tailLen ? G.tailTip + (1 - G.tailTip) * smooth(0, 1, t / G.tailLen) : 1;
    return G.radius * r * (1 - (1 - G.neck) * smooth(0.86, 0.97, t));
  }
  function samples(G, n) {
    n = n || 600;
    var raw = [], len = [0];
    for (var i = 0; i <= n * 4; i++) { raw.push(point(G.path, i / (n * 4))); if (i) { var a = raw[i - 1], b = raw[i]; len.push(len[i - 1] + Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2])); } }
    var total = len[len.length - 1], out = [], j = 0;
    for (var k = 0; k <= n; k++) {
      var want = total * k / n; while (j < len.length - 2 && len[j + 1] < want) j++;
      var u = (want - len[j]) / Math.max(1e-9, len[j + 1] - len[j]), A = raw[j], B = raw[j + 1], t = k / n;
      out.push({ x: A[0] + (B[0] - A[0]) * u, y: A[1] + (B[1] - A[1]) * u, z: A[2] + (B[2] - A[2]) * u, r: radiusAt(G, t), t: t });
    }
    return out;
  }
  // body only (the hood is open and its rim thin: it is left out of the collision, shots pass into the mouth)
  function topAt(G, x, z, list) {
    var best = 0;
    for (var i = 0; i < list.length; i++) {
      var s = list[i], dx = x - s.x, dz = z - s.z, d2 = dx * dx + dz * dz;
      if (d2 >= s.r * s.r) continue;
      var top = s.y + Math.sqrt(s.r * s.r - d2);
      if (top > best) best = top;
    }
    return best;
  }
  function boxes(G) {
    var C = G.collision || { cell: 1.5, step: 0.5, min: 1 }, list = samples(G, 400), out = [];
    var xs = Math.ceil(G.deck.w / C.cell), zs = Math.ceil(G.deck.d / C.cell);
    for (var zi = 0; zi < zs; zi++) {
      var run = null;
      for (var xi = 0; xi <= xs; xi++) {
        var top = 0;
        if (xi < xs) {
          var cx = (xi + 0.5) * C.cell, cz = (zi + 0.5) * C.cell;
          top = Math.floor(topAt(G, cx, cz, list) / C.step) * C.step;
          if (top < C.min) top = 0;
        }
        if (run && run.top === top) { run.x1 = Math.min(G.deck.w, (xi + 1) * C.cell); continue; }
        if (run && run.top > 0) out.push(run);
        run = { x0: xi * C.cell, x1: Math.min(G.deck.w, (xi + 1) * C.cell), z0: zi * C.cell, z1: Math.min(G.deck.d, (zi + 1) * C.cell), top: top };
      }
    }
    // join a box with the one right north of it when they have the same x span and top
    var merged = [], open = {};
    out.forEach(function (b) {
      var k = b.x0 + '|' + b.x1 + '|' + b.top + '|' + b.z0.toFixed(4), m = open[k];
      if (m) { delete open[k]; m.z1 = b.z1; } else { m = b; merged.push(m); }
      open[m.x0 + '|' + m.x1 + '|' + m.top + '|' + m.z1.toFixed(4)] = m;
    });
    out = merged;
    return out.map(function (b) { return { x0: +b.x0.toFixed(3), x1: +b.x1.toFixed(3), z0: +b.z0.toFixed(3), z1: +b.z1.toFixed(3), top: b.top }; });
  }
  return { samples: samples, topAt: topAt, boxes: boxes, radiusAt: radiusAt };
})();
if (typeof module !== 'undefined') module.exports = GargantuanRules;
