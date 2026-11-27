// Round 31: three texture variations (proposals) on the Round 30 layout: refined, scifi, horror.
// Each texture has a colour map (crisp pixels), a bump map (height), a shine map (specular) and,
// for sci-fi, a glow map (small panel lights). Same size and pixel density as textures.js.
// TextureVariants.material(variant, kind, hex) -> THREE.MeshPhongMaterial (cached)
// TextureVariants.canvases(variant, kind, hex) -> { map, bump, spec, emit } canvases (emit may be null)
var TextureVariants = (function () {
  var cache = {}, canvCache = {};
  var RUST = [92, 50, 24], RUST_DARK = [52, 30, 18], WET = [22, 17, 12], BARE = [128, 130, 126];

  function hexRgb(h) { return [h >> 16 & 255, h >> 8 & 255, h & 255]; }
  function rng(seed) {
    return function () {
      seed |= 0; seed = seed + 0x6D2B79F5 | 0;
      var t = Math.imul(seed ^ seed >>> 15, 1 | seed);
      t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
      return ((t ^ t >>> 14) >>> 0) / 4294967296;
    };
  }
  function noiseField(n, cells, rand) {
    var g = []; for (var i = 0; i < cells * cells; i++) g.push(rand());
    return function (x, y) {
      var fx = x / n * cells, fy = y / n * cells, x0 = Math.floor(fx), y0 = Math.floor(fy), tx = fx - x0, ty = fy - y0;
      tx = tx * tx * (3 - 2 * tx); ty = ty * ty * (3 - 2 * ty);
      function at(a, b) { return g[((b % cells + cells) % cells) * cells + ((a % cells + cells) % cells)]; }
      var top = at(x0, y0) + (at(x0 + 1, y0) - at(x0, y0)) * tx, bot = at(x0, y0 + 1) + (at(x0 + 1, y0 + 1) - at(x0, y0 + 1)) * tx;
      return top + (bot - top) * ty;
    };
  }

  // Painter: colour, height (0..1, 0.5 flat), shine (0..1), glow (rgb). Everything wraps so it tiles.
  function Tex(n, hex, rand) {
    var N = n * n, C = new Float32Array(N * 3), H = new Float32Array(N), S = new Float32Array(N), E = new Float32Array(N * 3), hasE = false;
    var base = hexRgb(hex);
    for (var i = 0; i < N; i++) { C[i * 3] = base[0]; C[i * 3 + 1] = base[1]; C[i * 3 + 2] = base[2]; H[i] = 0.5; S[i] = 0.3; }
    function I(x, y) { x = ((x % n) + n) % n; y = ((y % n) + n) % n; return y * n + x; }
    var t = {
      n: n, rand: rand, base: base,
      mul: function (x, y, k) { var i = I(x, y) * 3; C[i] *= k; C[i + 1] *= k; C[i + 2] *= k; },
      mix: function (x, y, rgb, a) { var i = I(x, y) * 3; for (var c = 0; c < 3; c++) C[i + c] += (rgb[c] - C[i + c]) * a; },
      set: function (x, y, rgb) { var i = I(x, y) * 3; C[i] = rgb[0]; C[i + 1] = rgb[1]; C[i + 2] = rgb[2]; },
      setH: function (x, y, v) { H[I(x, y)] = v; },
      addH: function (x, y, d) { H[I(x, y)] += d; },
      getH: function (x, y) { return H[I(x, y)]; },
      setS: function (x, y, v) { S[I(x, y)] = v; },
      mulS: function (x, y, k) { S[I(x, y)] *= k; },
      glow: function (x, y, rgb, a) { hasE = true; var i = I(x, y) * 3; E[i] = rgb[0] * a; E[i + 1] = rgb[1] * a; E[i + 2] = rgb[2] * a; t.mix(x, y, rgb, 0.7); },
      each: function (fn) { for (var y = 0; y < n; y++) for (var x = 0; x < n; x++) fn(x, y); },
      desat: function (k, dark) {
        for (var i = 0; i < N; i++) {
          var l = C[i * 3] * 0.3 + C[i * 3 + 1] * 0.59 + C[i * 3 + 2] * 0.11;
          for (var c = 0; c < 3; c++) C[i * 3 + c] = (C[i * 3 + c] + (l - C[i * 3 + c]) * k) * dark;
        }
      },
      out: function () {
        function cv(fill) {
          var c = document.createElement('canvas'); c.width = c.height = n;
          var g = c.getContext('2d'), img = g.createImageData(n, n);
          for (var i = 0; i < N; i++) { fill(img.data, i); img.data[i * 4 + 3] = 255; }
          g.putImageData(img, 0, 0); return c;
        }
        function b(v) { return Math.max(0, Math.min(255, Math.round(v))); }
        return {
          map: cv(function (d, i) { d[i * 4] = b(C[i * 3]); d[i * 4 + 1] = b(C[i * 3 + 1]); d[i * 4 + 2] = b(C[i * 3 + 2]); }),
          bump: cv(function (d, i) { d[i * 4] = d[i * 4 + 1] = d[i * 4 + 2] = b(H[i] * 255); }),
          spec: cv(function (d, i) { d[i * 4] = d[i * 4 + 1] = d[i * 4 + 2] = b(S[i] * 255); }),
          emit: hasE ? cv(function (d, i) { d[i * 4] = b(E[i * 3]); d[i * 4 + 1] = b(E[i * 3 + 1]); d[i * 4 + 2] = b(E[i * 3 + 2]); }) : null
        };
      }
    };
    return t;
  }

  // ---- Shared marks ----
  function grime(c, k, specLoss, cells) {
    var big = noiseField(c.n, cells || 4, c.rand), mid = noiseField(c.n, 8, c.rand);
    c.each(function (x, y) {
      var g = Math.max(0, big(x, y) * 0.8 + mid(x, y) * 0.5 - 0.45);
      c.mul(x, y, (1 + (c.rand() - 0.5) * 0.08) * (1 - k * g));
      c.mulS(x, y, 1 - g * specLoss);
    });
  }
  // A panel: recessed seam, 1 px bevel (lit from the top left), raised face, darker near the edges
  function panel(c, x0, y0, w, h, o) {
    o = o || {}; var raise = o.raise == null ? 0.6 : o.raise, ao = o.ao == null ? 3 : o.ao, ch = o.chamfer || 0;
    for (var yy = 0; yy < h; yy++) for (var xx = 0; xx < w; xx++) {
      var x = x0 + xx, y = y0 + yy;
      var top = yy, left = xx, right = w - 1 - xx, bot = h - 1 - yy, d = Math.min(top, left, right, bot), lit;
      lit = d === top || d === left;
      if (ch) { var dd = Math.min(xx, w - 1 - xx) + Math.min(yy, h - 1 - yy) - ch; if (dd < d) { d = dd; lit = yy < h / 2; } }
      if (d < 1) { c.mul(x, y, 0.42); c.setH(x, y, 0.1); c.mulS(x, y, 0.5); }
      else if (d < 2) { c.mul(x, y, lit ? 1.18 : 0.78); c.setH(x, y, (0.35 + raise) / 2); }
      else { c.setH(x, y, raise); if (d < 2 + ao) c.mul(x, y, 0.86 + 0.14 * (d - 2) / ao); }
    }
  }
  function edgeWear(c, x0, y0, w, h, amt) {
    for (var yy = 0; yy < h; yy++) for (var xx = 0; xx < w; xx++) {
      var d = Math.min(xx, yy, w - 1 - xx, h - 1 - yy);
      if (d >= 1 && d < 3.5 && c.rand() < amt * (3.5 - d) / 2.5) { c.mix(x0 + xx, y0 + yy, BARE, 0.45); c.setS(x0 + xx, y0 + yy, 0.85); }
    }
  }
  function rivet(c, x, y) {
    c.mul(x, y, 1.4); c.mul(x + 1, y + 1, 0.5); c.mul(x + 1, y, 0.85); c.mul(x, y + 1, 0.85);
    c.setH(x, y, 0.95); c.setH(x + 1, y, 0.85); c.setH(x, y + 1, 0.85); c.setH(x + 1, y + 1, 0.7);
    c.setS(x, y, 0.8); c.setS(x + 1, y, 0.6);
  }
  function hexBolt(c, x, y) {
    c.mul(x, y, 1.3); c.mul(x + 1, y, 1.1); c.mul(x, y + 1, 1.0); c.mul(x + 1, y + 1, 0.6);
    for (var i = 0; i < 4; i++) { c.setH(x + i % 2, y + (i >> 1), 0.9); c.setS(x + i % 2, y + (i >> 1), 0.75); }
    [[-1, 0], [2, 0], [-1, 1], [2, 1], [0, -1], [1, -1], [0, 2], [1, 2]].forEach(function (o) { c.mul(x + o[0], y + o[1], 0.75); });
  }
  function scratch(c, x, y, a, len, deep) {
    for (var s = 0; s < len; s++) {
      var px = Math.round(x + Math.cos(a) * s), py = Math.round(y + Math.sin(a) * s);
      if (deep) { c.mul(px, py, 0.5); c.addH(px, py, -0.3); c.mix(px, py - 1, BARE, 0.35); c.setS(px, py - 1, 0.9); }
      else { c.mul(px, py, 1.25); c.setS(px, py, 0.8); }
    }
  }
  function scratches(c, count, len) { for (var i = 0; i < count; i++) scratch(c, c.rand() * c.n, c.rand() * c.n, c.rand() * Math.PI, 3 + c.rand() * len, false); }
  function gouge(c, x, y, a, len) { // three parallel deep marks
    var px = -Math.sin(a), py = Math.cos(a);
    for (var k = 0; k < 3; k++) scratch(c, x + px * k * 2.2, y + py * k * 2.2, a, len * (0.75 + c.rand() * 0.35), true);
  }
  function rustStreak(c, x, y, len, wet) {
    for (var s = 0; s < len; s++) {
      var a = 0.55 * (1 - s / len) * (0.7 + c.rand() * 0.3);
      c.mix(x, y + s, s < 2 ? RUST_DARK : RUST, a); c.setS(x, y + s, wet ? 0.85 : 0.08);
      if (c.rand() < 0.3) c.mix(x + (c.rand() < 0.5 ? -1 : 1), y + s, RUST, a * 0.5);
    }
  }
  function drip(c, x, y, len) { // dark wet run, shiny under a light
    var cx = x;
    for (var s = 0; s < len; s++) {
      if (c.rand() < 0.12) cx += c.rand() < 0.5 ? -1 : 1;
      var w = s < 3 ? 2 : 1, a = 0.8 * (1 - s / len * 0.6);
      for (var k = 0; k < w; k++) { c.mix(cx + k, y + s, WET, a); c.setS(cx + k, y + s, 0.95); c.addH(cx + k, y + s, 0.03); }
    }
    c.mix(cx, y + len, WET, 0.9); c.mix(cx, y + len + 1, WET, 0.5);
  }
  function corrosion(c, cx, cy, r) {
    var R = Math.ceil(r * 1.4);
    for (var dy = -R; dy <= R; dy++) for (var dx = -R; dx <= R; dx++) {
      var d = Math.sqrt(dx * dx + dy * dy) + (c.rand() - 0.5) * 1.6;
      if (d >= r) continue;
      c.mix(cx + dx, cy + dy, RUST, 0.25 + 0.5 * (1 - d / r)); c.setS(cx + dx, cy + dy, 0.05);
      if (c.rand() < 0.25) { c.mix(cx + dx, cy + dy, RUST_DARK, 0.7); c.addH(cx + dx, cy + dy, -0.25); }
    }
  }
  function soot(c, cx, cy, r) {
    for (var dy = -r; dy <= r; dy++) for (var dx = -r; dx <= r; dx++) {
      var d = Math.sqrt(dx * dx + dy * dy) / r; if (d < 1) { c.mul(cx + dx, cy + dy, 1 - 0.65 * (1 - d) * (0.8 + c.rand() * 0.4)); c.mulS(cx + dx, cy + dy, 0.4); }
    }
  }
  function slots(c, x0, y0, w, rows, gap) {
    for (var r = 0; r < rows; r++) for (var x = x0; x < x0 + w; x++) {
      var y = y0 + r * (gap || 3);
      c.mul(x, y, 0.2); c.setH(x, y, 0.05); c.mul(x, y + 1, 1.12);
    }
  }
  function ri(c, a, b) { return a + Math.floor(c.rand() * (b - a + 1)); }

  // ---- Standard painters (refined, and horror with heavier options) ----
  function wallStd(c, o) {
    var n = c.n, h = n / 2;
    grime(c, o.grime, 0.5);
    var dent = o.dents ? noiseField(n, 3, c.rand) : null;
    for (var p = 0; p < 2; p++) {
      var x0 = p * h;
      panel(c, x0, 0, h, n, { raise: 0.62, ao: 3 });
      edgeWear(c, x0, 0, h, n, o.wear);
      [[3, 3], [h - 4, 3], [3, n - 4], [h - 4, n - 4], [3, h - 1], [h - 4, h - 1]].forEach(function (r) {
        rivet(c, x0 + r[0], r[1]);
        if (c.rand() < o.rust) rustStreak(c, x0 + r[0], r[1] + 2, ri(c, o.rustLen[0], o.rustLen[1]), false);
      });
      for (var x = x0 + 6; x < x0 + h - 6; x++) { // stamped rib
        c.mul(x, 22, 1.2); c.setH(x, 22, 0.8); c.setH(x, 23, 0.75); c.mul(x, 24, 0.7); c.setH(x, 24, 0.5);
      }
    }
    panel(c, h + 5, 43, 22, 13, { raise: 0.45, ao: 1 }); slots(c, h + 8, 46, 16, 3); // vent grille
    if (dent) c.each(function (x, y) { if (c.getH(x, y) > 0.55) c.addH(x, y, (dent(x, y) - 0.5) * 0.35); });
    scratches(c, o.scratches, 6);
  }
  function floorStd(c, o) {
    var n = c.n, h = n / 2, wear = noiseField(n, 3, c.rand);
    grime(c, o.grime, 0.6);
    for (var py = 0; py < 2; py++) for (var px = 0; px < 2; px++) panel(c, px * h, py * h, h, h, { raise: 0.5, ao: 2 });
    for (var ty = 0; ty < n; ty += 8) for (var tx = 0; tx < n; tx += 8) {
      var flip = ((tx + ty) / 8) % 2 === 0;
      for (var s = 0; s < 4; s++) {
        var x = tx + 2 + s, y = ty + (flip ? 2 + s : 5 - s);
        if (wear(x, y) > o.flatWear) continue; // worn flat
        c.mul(x, y, 1.22); c.setH(x, y, 0.85); c.mul(x + 1, y + 1, 0.65); c.setH(x + 1, y + 1, 0.42);
        if (wear(x, y) > 0.52) { c.mix(x, y, BARE, 0.4); c.setS(x, y, 0.8); }
      }
    }
    for (py = 0; py < 2; py++) for (px = 0; px < 2; px++) [[2, 2], [h - 3, 2], [2, h - 3], [h - 3, h - 3]].forEach(function (r) { rivet(c, px * h + r[0], py * h + r[1]); });
    for (var i = 0; i < o.corrosion; i++) corrosion(c, ri(c, 0, n), ri(c, 0, n), 1.5 + c.rand() * o.corrR);
    scratches(c, o.scratches, 9);
  }
  function gratingStd(c, o) {
    var n = c.n, h = n / 2, b = c.base;
    c.each(function (x, y) {
      var pipe = (y >= 18 && y <= 23) || (y >= 44 && y <= 47);
      var k = pipe ? 0.28 : 0.14; c.set(x, y, [b[0] * k, b[1] * k, b[2] * k]); c.setH(x, y, pipe ? 0.12 : 0); c.setS(x, y, 0.1);
      var frame = (x % h < 2) || (y % h < 2), bar = frame || (y % 6 < 2) || (x % 12 === 0);
      if (o.broken && y >= 12 && y <= 13 && x >= 9 && x <= 19) bar = false;
      if (!bar) return;
      var kk = (y % 6 === 0 || y % h === 0) ? 1.25 : 0.85; if (frame) kk *= 1.1;
      c.set(x, y, [b[0] * kk, b[1] * kk, b[2] * kk]); c.setH(x, y, frame ? 1 : 0.9); c.setS(x, y, 0.45);
      if ((y % 6 === 0) && c.rand() < 0.4) { c.mix(x, y, BARE, 0.4); c.setS(x, y, 0.85); }
    });
    grime(c, o.grime, 0.5);
    if (o.clog) {
      var clog = noiseField(n, 6, c.rand);
      c.each(function (x, y) { if (c.getH(x, y) < 0.2 && clog(x, y) > 0.45) { c.set(x, y, [40 * (0.8 + c.rand() * 0.4), 32, 24]); c.setH(x, y, 0.35); c.setS(x, y, 0.6); } });
    }
    for (var i = 0; i < o.rustSpecks; i++) { var rx = ri(c, 0, n), ry = ri(c, 0, n); c.mix(rx, ry, RUST, 0.6); c.setS(rx, ry, 0.05); }
  }
  function ceilingStd(c, o) {
    var n = c.n, h = n / 2;
    grime(c, o.grime, 0.6);
    for (var py = 0; py < 2; py++) for (var px = 0; px < 2; px++) panel(c, px * h, py * h, h, h, { raise: 0.55, ao: 3 });
    slots(c, h + 6, h + 6, h - 12, 6, 3);
    for (var y = 4; y < h - 3; y += 4) for (var x = 4; x < h - 4; x++) { c.mul(x, y, 1.08); c.setH(x, y, 0.6); }
    [[2, 2], [h - 3, 2], [2, h - 3], [h - 3, h - 3]].forEach(function (r) { rivet(c, r[0], r[1]); rivet(c, r[0] + h, r[1] + h); rivet(c, r[0] + h, r[1]); rivet(c, r[0], r[1] + h); });
    for (var i = 0; i < o.rust; i++) rustStreak(c, ri(c, 0, n), ri(c, 0, n), ri(c, 4, 12), false);
    if (o.sag) { var sag = noiseField(n, 2, c.rand); c.each(function (x, y) { c.addH(x, y, (sag(x, y) - 0.5) * 0.3); }); }
    for (i = 0; i < (o.rings || 0); i++) { // water damage rings
      var cx = ri(c, 0, n), cy = ri(c, 0, n), r = 5 + c.rand() * 5;
      for (var a = 0; a < 80; a++) { var t = a / 80 * Math.PI * 2, rr = r + (c.rand() - 0.5) * 1.2; c.mix(Math.round(cx + Math.cos(t) * rr), Math.round(cy + Math.sin(t) * rr), [70, 56, 38], 0.45); }
      soot(c, cx, cy, Math.round(r * 0.8));
    }
  }
  function crateStd(c, o) {
    var n = c.n, chips = noiseField(n, 10, c.rand);
    c.each(function (x, y) { c.setS(x, y, 0.22); });
    grime(c, o.grime, 0.4);
    panel(c, 0, 0, n, n, { raise: 0.55, ao: 2 });
    c.each(function (x, y) {
      var v = chips(x, y) + (c.rand() - 0.5) * 0.12;
      if (v > o.peel) { c.mix(x, y, BARE, 0.8); c.setS(x, y, 0.85); c.setH(x, y, 0.38); if (o.bareRust && c.rand() < o.bareRust) { c.mix(x, y, RUST, 0.55); c.setS(x, y, 0.05); } }
      else if (v > o.peel - 0.03) { c.mul(x, y, 0.62); c.setH(x, y, 0.44); }
    });
    for (var y = 4; y < n; y += 16) for (var x = 2; x < n - 2; x++) {
      c.mul(x, y, 1.2); c.setH(x, y, 0.8); c.mul(x, y + 1, 1.05); c.setH(x, y + 1, 0.75); c.mul(x, y + 3, 0.65); c.setH(x, y + 3, 0.42);
    }
    for (x = 26; x <= 38; x++) { c.mul(x, 27, 1.15); for (y = 28; y <= 31; y++) { c.mul(x, y, 0.35); c.setH(x, y, 0.1); } } // handle recess
    for (var i = 0; i < o.rust; i++) rustStreak(c, ri(c, 0, n), ri(c, 0, n), ri(c, 3, 10), false);
    scratches(c, o.scratches, 6);
  }

  var REFINED = { grime: 0.35, wear: 0.35, rust: 0.35, rustLen: [6, 18], scratches: 8 };
  var HORROR = { grime: 0.7, wear: 0.2, rust: 0.7, rustLen: [10, 28], scratches: 14, dents: true };

  // Horror extras over the standard painters
  function horrorMarks(c, o) {
    var n = c.n, i;
    for (i = 0; i < (o.blooms || 0); i++) corrosion(c, ri(c, 0, n), ri(c, 0, n), 3 + c.rand() * 3);
    for (i = 0; i < (o.drips || 0); i++) drip(c, ri(c, 0, n), o.dripTop ? 1 : ri(c, 0, n), ri(c, o.dripLen[0], o.dripLen[1]));
    if (c.rand() < (o.gouge || 0)) gouge(c, ri(c, 8, n - 8), ri(c, 8, n - 24), 0.9 + c.rand() * 0.8, ri(c, 10, 16));
    if (c.rand() < (o.soot || 0)) soot(c, ri(c, 0, n), ri(c, 0, n), 8);
    for (i = 0; i < (o.pools || 0); i++) {
      var cx = [0, 32][ri(c, 0, 1)], cy = [0, 32][ri(c, 0, 1)], r = 4 + c.rand() * 3;
      for (var dy = -8; dy <= 8; dy++) for (var dx = -8; dx <= 8; dx++) {
        var d = Math.sqrt(dx * dx + dy * dy) + (c.rand() - 0.5) * 1.5;
        if (d < r) { c.mix(cx + dx, cy + dy, WET, 0.72); c.setS(cx + dx, cy + dy, 0.95); c.setH(cx + dx, cy + dy, 0.45); }
      }
    }
    for (i = 0; i < (o.debris || 0); i++) c.mul(ri(c, 0, n), ri(c, 0, n), 0.45);
    c.desat(0.25, 0.88);
  }

  // ---- Sci-fi painters: cleaner panels, chamfers, hex bolts, small panel lights (some dead) ----
  var P = CONFIG.palette, TEAL = hexRgb(P.lightCorridor), AMBER = hexRgb(P.statusMoving), GREEN = hexRgb(P.statusOpen);
  var SCIFI = {
    wallPanel: function (c) {
      var n = c.n, h = n / 2;
      c.each(function (x, y) { c.mul(x, y, 1.06); c.setS(x, y, 0.4); });
      grime(c, 0.2, 0.3);
      for (var p = 0; p < 2; p++) {
        var x0 = p * h;
        panel(c, x0, 0, 27, n, { raise: 0.65, ao: 2, chamfer: 4 });
        for (var y = 0; y < n; y++) for (var x = x0 + 27; x < x0 + 32; x++) { c.mul(x, y, 0.6); c.setH(x, y, 0.25); c.setS(x, y, 0.5); }
        hexBolt(c, x0 + 28, 6); hexBolt(c, x0 + 28, 56);
        c.glow(x0 + 29, 20, p ? AMBER : TEAL, 0.55); c.glow(x0 + 29, 21, p ? AMBER : TEAL, 0.4);
        for (x = x0 + 4; x < x0 + 23; x++) { c.mul(x, 12, 0.5); c.setH(x, 12, 0.2); c.mul(x, 13, 1.12); } // split seam
        for (x = x0 + 5; x < x0 + 22; x++) { // light channel: lit in one panel, dead in the other
          c.mul(x, 40, 0.3); c.setH(x, 40, 0.1);
          if (p === 0 && x < x0 + 17) c.glow(x, 40, TEAL, 0.32);
        }
        [[5, 3], [20, 3], [5, 59], [20, 59]].forEach(function (r) { hexBolt(c, x0 + r[0], r[1]); });
        edgeWear(c, x0, 0, 27, n, 0.15);
      }
      scratches(c, 5, 5);
    },
    floorPlate: function (c) {
      var n = c.n, h = n / 2, wear = noiseField(n, 3, c.rand);
      c.each(function (x, y) { c.setS(x, y, 0.4); });
      grime(c, 0.3, 0.4);
      for (var py = 0; py < 2; py++) for (var px = 0; px < 2; px++) panel(c, px * h, py * h, h, h, { raise: 0.5, ao: 2, chamfer: 3 });
      for (var cy = 0; cy < n; cy += 8) for (var cx = 0; cx < n; cx += 8) {
        if (cx % h === 0 && cy % h === 0) continue;
        for (var yy = 2; yy < 7; yy++) for (var xx = 2; xx < 7; xx++) {
          if ((xx === 2 || xx === 6) && (yy === 2 || yy === 6)) continue; // rounded corners
          var x = cx + xx, y = cy + yy;
          c.setH(x, y, 0.78); c.mul(x, y, xx === 6 || yy === 6 ? 0.75 : 1.12);
          if (wear(x, y) > 0.6 && yy < 4) { c.mix(x, y, BARE, 0.35); c.setS(x, y, 0.8); }
        }
      }
      for (x = 4; x < n; x += 8) c.glow(x, h, AMBER, 0.28); // guide lights along one seam
      scratches(c, 6, 8);
    },
    grating: function (c) {
      var n = c.n, h = n / 2, b = c.base;
      c.each(function (x, y) {
        var frame = (x % h < 3) || (y % h < 3), hole = !frame && (x % 4 < 2) && (y % 4 < 2);
        if (hole) { c.set(x, y, [b[0] * 0.12, b[1] * 0.12, b[2] * 0.12]); c.setH(x, y, 0); c.setS(x, y, 0.1); return; }
        var k = frame ? ((x % h === 0 || y % h === 0) ? 1.25 : (x % h === 2 || y % h === 2) ? 0.8 : 1.1) : 0.95;
        c.set(x, y, [b[0] * k, b[1] * k, b[2] * k]); c.setH(x, y, frame ? 1 : 0.85); c.setS(x, y, 0.55);
      });
      grime(c, 0.25, 0.4);
      for (var x = 0; x < n; x++) if (x % h > 4 && x % h < h - 4 && x < h) c.glow(x, 1, TEAL, 0.2); // edge light, one metre in two
    },
    ceiling: function (c) {
      var n = c.n, h = n / 2;
      grime(c, 0.3, 0.4);
      for (var py = 0; py < 2; py++) for (var px = 0; px < 2; px++) panel(c, px * h, py * h, h, h, { raise: 0.55, ao: 2, chamfer: 3 });
      for (var y = 6; y < h - 6; y++) for (var x = 6; x < h - 6; x++) { // dead light diffuser
        c.mix(x, y, [150, 156, 152], 0.3); c.setS(x, y, 0.6); c.setH(x, y, 0.4);
        if ((x - 6) % 5 === 0 || (y - 6) % 5 === 0) c.mul(x, y, 0.7);
      }
      for (y = h + 6; y < n - 6; y += 3) for (x = h + 6 + ((y / 3) % 2) * 2; x < n - 7; x += 4) { // hex vent
        c.mul(x, y, 0.25); c.mul(x + 1, y, 0.25); c.setH(x, y, 0.05); c.setH(x + 1, y, 0.05);
      }
      [[4, h + 4], [h - 6, h + 4], [h + 4, 4], [n - 6, 4]].forEach(function (r) { hexBolt(c, r[0], r[1]); });
    },
    crate: function (c) {
      var n = c.n, chips = noiseField(n, 10, c.rand), T = hexRgb(P.trim);
      c.each(function (x, y) { c.setS(x, y, 0.35); });
      grime(c, 0.2, 0.3);
      panel(c, 0, 0, n, n, { raise: 0.55, ao: 2, chamfer: 5 });
      for (var y = 26; y <= 33; y++) for (var x = 2; x < n - 2; x++) { c.mix(x, y, T, 0.85); c.mul(x, y, y === 26 ? 1.2 : y === 33 ? 0.7 : 1); c.setH(x, y, 0.6); }
      [[2, 2], [n - 10, 2], [2, n - 10], [n - 10, n - 10]].forEach(function (r) {
        panel(c, r[0], r[1], 8, 8, { raise: 0.8, ao: 0 }); hexBolt(c, r[0] + 3, r[1] + 3);
      });
      for (x = 24; x <= 40; x++) { c.mul(x, 39, 1.15); for (y = 40; y <= 43; y++) { c.mul(x, y, 0.35); c.setH(x, y, 0.1); } }
      c.glow(52, 29, GREEN, 0.5); c.glow(53, 29, GREEN, 0.5);
      c.each(function (x, y) { if (chips(x, y) > 0.84) { c.mix(x, y, BARE, 0.7); c.setS(x, y, 0.85); } });
      scratches(c, 6, 6);
    }
  };

  var PAINT = {
    refined: {
      wallPanel: function (c) { wallStd(c, REFINED); },
      floorPlate: function (c) { floorStd(c, { grime: 0.4, flatWear: 2, corrosion: 4, corrR: 1.5, scratches: 12 }); },
      grating: function (c) { gratingStd(c, { grime: 0.35, rustSpecks: 40 }); },
      ceiling: function (c) { ceilingStd(c, { grime: 0.5, rust: 3 }); },
      crate: function (c) { crateStd(c, { grime: 0.3, peel: 0.78, rust: 4, scratches: 14 }); }
    },
    scifi: SCIFI,
    horror: {
      wallPanel: function (c) { wallStd(c, HORROR); horrorMarks(c, { blooms: 4, drips: 3, dripTop: true, dripLen: [14, 40], gouge: 0.6, soot: 0.4 }); },
      floorPlate: function (c) { floorStd(c, { grime: 0.75, flatWear: 0.62, corrosion: 6, corrR: 3, scratches: 20 }); horrorMarks(c, { pools: 2, gouge: 0.5, debris: 30 }); },
      grating: function (c) { gratingStd(c, { grime: 0.6, rustSpecks: 120, clog: true, broken: true }); horrorMarks(c, {}); },
      ceiling: function (c) { ceilingStd(c, { grime: 0.8, rust: 6, sag: true, rings: 2 }); horrorMarks(c, { blooms: 3, drips: 3, dripLen: [4, 8] }); },
      crate: function (c) { crateStd(c, { grime: 0.6, peel: 0.62, bareRust: 0.4, rust: 8, scratches: 25 }); horrorMarks(c, { gouge: 0.8, drips: 2, dripLen: [8, 20] }); }
    }
  };

  function canvases(variant, kind, hex) {
    var key = variant + kind + hex;
    if (canvCache[key]) return canvCache[key];
    var C = CONFIG.look.texture, seed = C.seed * 1013 + Object.keys(PAINT[variant]).indexOf(kind) * 97 + (hex & 0xffff) + variant.length * 7919;
    var c = Tex(C.size, hex, rng(seed));
    PAINT[variant][kind](c);
    return (canvCache[key] = c.out());
  }
  function tex(canvas, smooth) {
    var t = new THREE.CanvasTexture(canvas);
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.magFilter = smooth ? THREE.LinearFilter : THREE.NearestFilter; // bump is smooth so shading isn't stair-stepped
    t.minFilter = THREE.LinearMipmapLinearFilter; t.anisotropy = 4;
    return t;
  }
  // 2026-11-23 (R1381): the in-game set's textures (doors, airlocks and other rooms without a skin, the grey-box crates and
  // pipes) painted by SkinPaint like the Sector skins: CONFIG.look.realBase { on, wear, kinds { kind: { surface, p, ... } } }.
  // One texture still covers CONFIG.look.texture.metres (2 m), now at realBase.ppm px a metre with smooth filtering.
  function realOn(variant, kind) { var R = CONFIG.look.realBase; return !!(R && R.on && variant === CONFIG.look.textureSet && typeof SkinPaint !== 'undefined' && R.kinds[kind]); }
  function realMaterial(variant, kind, hex) {
    var key = 'real' + variant + kind + hex;
    if (cache[key]) return cache[key];
    var R = CONFIG.look.realBase, k = R.kinds[kind], mt = CONFIG.look.texture.metres, sf = k.surface;
    var skin = { id: 'base:' + kind, wear: k.wear == null ? R.wear : k.wear }, spec = Object.assign({}, k, { c: hex }); delete spec.surface; delete spec.wear;
    skin[sf] = spec;
    var P = { ppm: R.ppm, span: {}, halfData: !R.fullBump }; P.span[sf] = [mt, mt];
    var cv = SkinPaint.paint(skin, sf, P, CONFIG.look.texture.seed * 1013 + (hex & 0xffff) + kind.length * 7919), V = CONFIG.look.textureVariants[variant];
    var m = new THREE.MeshPhongMaterial({
      map: tex(cv.map, true), bumpMap: tex(cv.bump, true), bumpScale: R.bumpScale || V.bumpScale,
      specularMap: tex(cv.spec, true), specular: V.specular, shininess: V.shininess
    });
    [m.map, m.bumpMap, m.specularMap].forEach(function (t) { t.anisotropy = 8; });
    if (cv.emit) { m.emissiveMap = tex(cv.emit, true); m.emissive = new THREE.Color(0xffffff); m.emissiveIntensity = 1; }
    m.userData.real = true;
    return (cache[key] = m);
  }
  function material(variant, kind, hex) {
    if (realOn(variant, kind)) return realMaterial(variant, kind, hex);
    var key = variant + kind + hex;
    if (cache[key]) return cache[key];
    var cv = canvases(variant, kind, hex), V = CONFIG.look.textureVariants[variant];
    var m = new THREE.MeshPhongMaterial({
      map: tex(cv.map), bumpMap: tex(cv.bump, true), bumpScale: V.bumpScale,
      specularMap: tex(cv.spec), specular: V.specular, shininess: V.shininess
    });
    m.map.minFilter = THREE.NearestMipmapLinearFilter;
    if (cv.emit) { m.emissiveMap = tex(cv.emit); m.emissive = new THREE.Color(0xffffff); m.emissiveIntensity = V.emissive || 1; }
    return (cache[key] = m);
  }

  // 2026-11-17: shared painter kit for src/sector-skins.js (Sector room skins)
  var lib = { Tex: Tex, rng: rng, noiseField: noiseField, hexRgb: hexRgb, grime: grime, panel: panel, edgeWear: edgeWear, rivet: rivet,
    hexBolt: hexBolt, scratch: scratch, scratches: scratches, gouge: gouge, rustStreak: rustStreak, drip: drip, corrosion: corrosion,
    soot: soot, slots: slots, ri: ri, horrorMarks: horrorMarks, tex: tex, RUST: RUST, RUST_DARK: RUST_DARK, WET: WET, BARE: BARE };
  return { material: material, canvases: canvases, variants: Object.keys(PAINT), kinds: Object.keys(PAINT.refined), lib: lib };
})();
