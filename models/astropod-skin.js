// Astropod skins (Round 43, Agent T proposal). Painted canvas textures for the new Astropod model
// (src/models/astropod-model.js), following the code contract in astropod-rework-plan.md section 7.
//
// AstropodSkin.options              -> [{ id, name, refs, look }]
// AstropodSkin.mats(id, size)       -> fresh material map { carapace, under, flesh, leg, mandible, antenna, spike }
//                                      (MeshPhongMaterial, each with an emissive at 0x000000 for the fire tint)
// AstropodSkin.colour(size, key)    -> THREE.Color for a part at a size (key defaults to 'carapace')
// AstropodSkin.band(size)           -> index of the feature band (textures are shared per skin, part and band)
// AstropodSkin.info()               -> { canvases, textures, bytes, gpuBytes } painted so far
//
// Colour by size (R174) is continuous and lives in material.color; the textures are painted as near-white
// "multiplier" detail (marks, edges, pits, shine), so a size between two bands still gets its exact colour.
// Feature amount by size (R176) is stepped by band: tiny ones are smooth and soft, big ones rugged.
// UVs (contract): plates u across (0..1 side to side), v front to back (0 = rear edge, 1 = front edge);
// limbs u around, v along (0 = base). Canvas row 0 is v = 1 (THREE flips canvases).
var AstropodSkin = (function () {
  var DEFAULTS = {
    // Texture size per part [u px, v px], at about 64 px per metre on the real parts, so marks stay round:
    // a plate is about 2 m around (u) by 0.37 m front to back (v); a leg piece about 0.25 m around by 0.5 m long.
    // (The ship's walls are 32 px per metre.) Painted marks are sized in pixels, so they keep their real size.
    texSizes: { carapace: [128, 32], under: [64, 32], flesh: [64, 32], leg: [16, 32], mandible: [16, 32], antenna: [8, 32], spike: [16, 32] },
    seed: 43,
    flatShading: true,           // low-poly facets, like the current Astropod
    // Feature bands (R176): size below `below` uses feature amount f (0 smooth .. 1 rugged)
    bands: [
      { below: 0.8, f: 0.06, name: 'tiny' },
      { below: 0.95, f: 0.38, name: 'small' },
      { below: 1.1, f: 0.68, name: 'standard' },
      { below: 99, f: 1.0, name: 'big' }
    ],
    // Body colour by size (R174: white tiny, cream smaller, brown normal, darker bigger), linear between points
    palette: [
      [0.3, 0xefebe3], [0.78, 0xe6dfd2],      // tiny: white, a hint warmer near the top
      [0.8, 0xdcc89f], [0.93, 0xcdb184],      // smaller: cream
      [1.0, 0x7a5333],                        // normal: brown
      [1.2, 0x553a24]                         // biggest: dark brown (not darker: R127, still visible unlit)
    ],
    // The maw (E): pale pink on tiny ones, raw red on standard, dark blood red on the biggest
    flesh: [[0.3, 0xe2bab0], [0.78, 0xd6a598], [0.8, 0xc88a78], [1.0, 0x8c3024], [1.2, 0x641c16]],
    // Mandibles: pale horn on tiny ones, near-black on standard and up
    mandible: [[0.3, 0xd6ccbd], [0.78, 0xb9a58a], [0.8, 0x8f6d4d], [1.0, 0x2f1e14], [1.2, 0x1d120b]],
    // Other parts from the body colour: mul = brightness factor, toward/amt = lerp toward a colour
    parts: {
      carapace: { mul: 1 },
      under: { toward: 0xcdb49a, amt: 0.42 },   // paler, fleshier belly and leg joints
      leg: { mul: 0.8 },
      spike: { mul: 0.72 },
      antenna: { mul: 0.74 }
    },
    // Per skin: specular colour and shininess (scaled down on tiny ones), bump strength (scaled by f).
    // specTint: how far the highlight colour is taken from the part's own colour (x specBright), so a wet
    // highlight stays brown or red under the flashlight instead of burning to white.
    skins: {
      A: { specular: 0x1e1b18, shininess: 9, bumpScale: 0.035, fleshShine: 40, specTint: 0, specBright: 1 },
      B: { specular: 0x3b332b, shininess: 32, bumpScale: 0.03, fleshShine: 50, specTint: 0.75, specBright: 0.6 }, // R181: reflections about 20% dimmer (was 0x4a4036, 0.75)
      C: { specular: 0x34302b, shininess: 24, bumpScale: 0.045, fleshShine: 55, specTint: 0, specBright: 1 }
    },
    fleshSpec: 1.25,             // flesh highlight x this (the wettest part)
    tinySoft: 0.45               // tiny ones: specular x this and bump x (0.4 + 0.6 f): soft and smooth
  };

  var OPTIONS = [
    { id: 'A', name: 'Dust chitin', refs: 'C, D, B',
      look: 'Dry, matte chitin with dust caught in the seams and pits; each plate has a dark rear lip and pale worn side rims. Legs banded at the joints like D.' },
    { id: 'B', name: 'Wet carapace', refs: 'E, F',
      look: 'Glossy, wet-looking shell broken into cracked scale plates like E, catching the flashlight in streaks. The maw is dark, raw and shining.' },
    { id: 'C', name: 'Scarred armour', refs: 'B, C',
      look: 'Ridged armour bands across every plate like B, chipped and gouged to a paler under-layer on big ones. Bristle specks along the rear edges of the biggest.' }
  ];

  // ---------------------------------------------------------------------------------------------
  // Painter (same idea as TextureVariants: colour multiplier, height 0..1 with 0.5 flat, shine 0..1)
  function rng(seed) {
    return function () {
      seed |= 0; seed = seed + 0x6D2B79F5 | 0;
      var t = Math.imul(seed ^ seed >>> 15, 1 | seed);
      t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
      return ((t ^ t >>> 14) >>> 0) / 4294967296;
    };
  }
  // Smooth value noise over a w x h texture; `cells` = cells per 64 px (so blotches keep their real size), wraps
  function noise(c, cells) {
    var cx = Math.max(1, Math.round(cells * c.w / 64)), cy = Math.max(1, Math.round(cells * c.h / 64)), rand = c.rand;
    var g = []; for (var i = 0; i < cx * cy; i++) g.push(rand());
    return function (x, y) {
      var fx = x / c.w * cx, fy = y / c.h * cy, x0 = Math.floor(fx), y0 = Math.floor(fy), tx = fx - x0, ty = fy - y0;
      tx = tx * tx * (3 - 2 * tx); ty = ty * ty * (3 - 2 * ty);
      function at(a, b) { return g[((b % cy + cy) % cy) * cx + ((a % cx + cx) % cx)]; }
      var top = at(x0, y0) + (at(x0 + 1, y0) - at(x0, y0)) * tx, bot = at(x0, y0 + 1) + (at(x0 + 1, y0 + 1) - at(x0, y0 + 1)) * tx;
      return top + (bot - top) * ty;
    };
  }
  function Tex(w, h, rand) {
    var N = w * h, C = new Float32Array(N * 3), H = new Float32Array(N), S = new Float32Array(N);
    for (var i = 0; i < N; i++) { C[i * 3] = C[i * 3 + 1] = C[i * 3 + 2] = 236; H[i] = 0.5; S[i] = 0.3; }
    function I(x, y) { x = ((Math.round(x) % w) + w) % w; y = ((Math.round(y) % h) + h) % h; return y * w + x; }
    var t = {
      w: w, h: h, rand: rand,
      k: w * h / 4096,                                  // area against the old 64 x 64 plate: scales mark counts
      U: function (x) { return (x + 0.5) / w; },        // u across / around
      V: function (y) { return 1 - (y + 0.5) / h; },    // v: 0 = rear edge / limb base, 1 = front edge / tip
      mul: function (x, y, k) { var i = I(x, y) * 3; C[i] *= k; C[i + 1] *= k; C[i + 2] *= k; },
      mix: function (x, y, rgb, a) { var i = I(x, y) * 3; for (var c = 0; c < 3; c++) C[i + c] += (rgb[c] - C[i + c]) * a; },
      addH: function (x, y, d) { H[I(x, y)] += d; },
      setH: function (x, y, v) { H[I(x, y)] = v; },
      getH: function (x, y) { return H[I(x, y)]; },
      setS: function (x, y, v) { S[I(x, y)] = v; },
      addS: function (x, y, d) { S[I(x, y)] += d; },
      mulS: function (x, y, k) { S[I(x, y)] *= k; },
      each: function (fn) { for (var y = 0; y < h; y++) for (var x = 0; x < w; x++) fn(x, y); },
      out: function () {
        function cv(fill) {
          var c = document.createElement('canvas'); c.width = w; c.height = h;
          var g = c.getContext('2d'), img = g.createImageData(w, h);
          for (var i = 0; i < N; i++) { fill(img.data, i); img.data[i * 4 + 3] = 255; }
          g.putImageData(img, 0, 0); return c;
        }
        function b(v) { return Math.max(0, Math.min(255, Math.round(v))); }
        return {
          map: cv(function (d, i) { d[i * 4] = b(C[i * 3]); d[i * 4 + 1] = b(C[i * 3 + 1]); d[i * 4 + 2] = b(C[i * 3 + 2]); }),
          bump: cv(function (d, i) { d[i * 4] = d[i * 4 + 1] = d[i * 4 + 2] = b(H[i] * 255); }),
          spec: cv(function (d, i) { d[i * 4] = d[i * 4 + 1] = d[i * 4 + 2] = b(S[i] * 255); })
        };
      }
    };
    return t;
  }

  // ---- Shared marks (k scales with the feature amount f) ----
  var DUST = [214, 204, 186], PALE = [250, 244, 232], DARK = [70, 56, 46], BLOOD = [60, 10, 8];
  function mottle(c, amt, cells) {
    var a = noise(c, cells || 4), b = noise(c, 9);
    c.each(function (x, y) { c.mul(x, y, 1 - amt * (a(x, y) * 0.6 + b(x, y) * 0.4) + amt * 0.35 + (c.rand() - 0.5) * 0.05); });
  }
  function pits(c, count, depth) {
    count = Math.round(count * c.k);
    for (var i = 0; i < count; i++) {
      var x = c.rand() * c.w, y = c.rand() * c.h, r = c.rand() < 0.25 ? 1 : 0;
      for (var dy = -r; dy <= r; dy++) for (var dx = -r; dx <= r; dx++) {
        c.mul(x + dx, y + dy, 0.62); c.addH(x + dx, y + dy, -depth); c.mulS(x + dx, y + dy, 0.5);
      }
      c.mix(x + 1, y - 1, PALE, 0.25); // a lit lip on the far side
    }
  }
  function scratches(c, count, len, pale) {
    count = Math.round(count * c.k);
    for (var i = 0; i < count; i++) {
      var x = c.rand() * c.w, y = c.rand() * c.h, a = c.rand() * Math.PI, l = len * (0.5 + c.rand());
      for (var s = 0; s < l; s++) {
        var px = x + Math.cos(a) * s, py = y + Math.sin(a) * s;
        c.mix(px, py, pale ? PALE : DARK, pale ? 0.35 : 0.3); c.addH(px, py, -0.12); c.addS(px, py, pale ? 0.25 : -0.1);
      }
    }
  }
  // Plate edges: dark rear lip with a raised rim (v near 0), a dark tucked seam at the front (v near 1),
  // and worn pale side rims (u near 0 and 1); `rim` 0..1 how far the wear goes
  function plateEdges(c, f, rimWear) {
    c.each(function (x, y) {
      var u = c.U(x), v = c.V(y), side = Math.min(u, 1 - u);
      if (v < 0.035) { c.mul(x, y, 0.42); c.addH(x, y, -0.3); c.mulS(x, y, 0.5); }
      else if (v < 0.13) { var k = 1 - (v - 0.035) / 0.095; c.mul(x, y, 1 - 0.28 * k); c.addH(x, y, 0.22 * (1 - Math.abs(k - 0.5) * 2)); }
      if (v > 0.93) { c.mul(x, y, 0.55 + (1 - v) * 3); c.addH(x, y, -0.25); c.mulS(x, y, 0.4); }
      if (side < 0.09) { var w = 1 - side / 0.09; c.mix(x, y, PALE, rimWear * w * 0.5); c.addH(x, y, 0.12 * w); c.addS(x, y, 0.2 * w * f); }
    });
  }
  // Transverse ridges across the plate, parallel to its rear edge
  function ridges(c, count, depth) {
    if (count < 1) return;
    c.each(function (x, y) {
      var v = c.V(y); if (v < 0.13 || v > 0.92) return;
      var p = (v - 0.13) / 0.79 * count, d = Math.abs(p - Math.round(p));
      var wob = Math.sin(c.U(x) * 19 + Math.round(p) * 2.3) * 0.04;
      if (d < 0.12 + wob) { c.mul(x, y, 0.72); c.addH(x, y, -depth); c.mulS(x, y, 0.6); }
      else if (d < 0.24 + wob) { c.mul(x, y, 1.08); c.addH(x, y, depth * 0.5); c.addS(x, y, 0.12); }
    });
  }
  // Cracked scale cells (Voronoi): dark low edges, raised shiny centres
  function scales(c, count, depth, shine) {
    count = Math.round(count * c.k);
    if (count < 2) return;
    var pts = []; for (var i = 0; i < count; i++) pts.push([c.rand() * c.w, c.rand() * c.h]);
    c.each(function (x, y) {
      var d1 = 1e9, d2 = 1e9;
      pts.forEach(function (p) {
        var dx = Math.abs(x - p[0]); dx = Math.min(dx, c.w - dx); // wraps across u (round limbs)
        var dy = Math.abs(y - p[1]); dy = Math.min(dy, c.h - dy);
        var d = Math.sqrt(dx * dx + dy * dy);
        if (d < d1) { d2 = d1; d1 = d; } else if (d < d2) d2 = d;
      });
      var e = d2 - d1;
      if (e < 1.2) { c.mul(x, y, 0.5); c.addH(x, y, -depth); c.mulS(x, y, 0.3); }
      else { c.addH(x, y, Math.min(1, e / 8) * depth * 0.5); c.addS(x, y, Math.min(1, e / 8) * shine); }
    });
  }
  // Rings along a limb (v), e.g. joints or antenna segments
  function rings(c, count, width, dark) {
    c.each(function (x, y) {
      var v = c.V(y), p = v * count, d = Math.abs(p - Math.round(p)) / count;
      if (d < width) { c.mul(x, y, dark); c.addH(x, y, -0.2); c.mulS(x, y, 0.5); }
    });
  }
  // Streaks along v (wet runs, grain along a limb)
  function streaks(c, count, amt, shine) {
    count = Math.max(1, Math.round(count * c.w / 64));
    for (var i = 0; i < count; i++) {
      var x = Math.floor(c.rand() * c.w), y0 = c.rand() * c.h, l = 3 + c.rand() * c.h * 0.4;
      for (var s = 0; s < l; s++) { c.mul(x, y0 + s, 1 - amt); c.addS(x, y0 + s, shine); }
    }
  }
  function dustInLows(c, amt) {
    c.each(function (x, y) { var h = c.getH(x, y); if (h < 0.44) { c.mix(x, y, DUST, amt * Math.min(1, (0.44 - h) * 4)); c.mulS(x, y, 0.6); } });
  }
  function bristles(c, count) {
    count = Math.round(count * c.w / 64);
    for (var i = 0; i < count; i++) {
      var x = c.rand() * c.w, y = c.h - 1 - c.rand() * c.h * 0.16; // along the rear edge (v near 0)
      for (var s = 0; s < 3; s++) { c.mix(x + s * 0.3, y - s, DARK, 0.6); c.addH(x + s * 0.3, y - s, 0.15); }
    }
  }
  // Wet wrinkles for the maw: creases where a warped noise crosses its midline (no regular rings on a sphere)
  function wrinkles(c, cells, depth, dark) {
    var a = noise(c, cells), b = noise(c, cells * 2);
    c.each(function (x, y) {
      var w = Math.abs(a(x, y) * 0.7 + b(x, y) * 0.3 - 0.5);
      if (w < 0.035) { c.mul(x, y, dark); c.addH(x, y, -depth); c.mulS(x, y, 0.4); }
      else if (w < 0.09) { c.addH(x, y, depth * 0.4); c.addS(x, y, 0.15); }
      else c.mul(x, y, 0.92 + w * 0.3);
    });
  }
  function folds(c, count, depth, dark) { // transverse soft folds (belly, flesh)
    var w = noise(c, 5);
    c.each(function (x, y) {
      var v = c.V(y) + (w(x, y) - 0.5) * 0.12, p = v * count, d = Math.abs(p - Math.round(p));
      if (d < 0.14) { c.mul(x, y, dark); c.addH(x, y, -depth); c.mulS(x, y, 0.7); }
      else c.addH(x, y, depth * 0.3 * (1 - d * 2));
    });
  }
  function veins(c, count, colour, a) {
    count = Math.max(1, Math.round(count * c.k * 2));
    for (var i = 0; i < count; i++) {
      var x = c.rand() * c.w, y = c.rand() * c.h, ang = c.rand() * Math.PI * 2;
      for (var s = 0; s < 14; s++) { ang += (c.rand() - 0.5) * 0.8; x += Math.cos(ang); y += Math.sin(ang); c.mix(x, y, colour, a); c.addH(x, y, 0.08); }
    }
  }
  function setShine(c, v) { c.each(function (x, y) { c.setS(x, y, v); }); }

  // ---- Paint recipes: PAINT[skin][key](c, f) with f the band's feature amount ----
  var PAINT = {
    A: { // Dust chitin: matte, dusty seams, worn pale rims
      carapace: function (c, f) {
        setShine(c, 0.18); mottle(c, 0.12 + 0.16 * f, 4);
        plateEdges(c, f, 0.25 + 0.5 * f); ridges(c, Math.round(f * 2), 0.14);
        pits(c, Math.round(70 * f * f), 0.22); scratches(c, Math.round(10 * f), 5, true);
        dustInLows(c, 0.15 + 0.45 * f);
      },
      under: function (c, f) { setShine(c, 0.22); mottle(c, 0.1, 3); folds(c, 5, 0.14 * (0.3 + f), 0.78); pits(c, Math.round(20 * f), 0.1); dustInLows(c, 0.2 * f); },
      flesh: function (c, f) { setShine(c, 0.55); mottle(c, 0.2, 5); wrinkles(c, 3 + Math.round(3 * f), 0.24, 0.5); veins(c, Math.round(4 + 6 * f), BLOOD, 0.35); },
      leg: function (c, f) { setShine(c, 0.2); mottle(c, 0.1, 3); rings(c, 2, 0.07, 0.55); streaks(c, Math.round(8 + 10 * f), 0.08, 0.05); scratches(c, Math.round(5 * f), 4, true); dustInLows(c, 0.3 * f); },
      mandible: function (c, f) { setShine(c, 0.45); c.each(function (x, y) { c.mul(x, y, 1 - c.V(y) * 0.35); }); streaks(c, 10, 0.1, 0.2); },
      antenna: function (c, f) { setShine(c, 0.2); rings(c, 4, 0.05, 0.6); },
      spike: function (c, f) { setShine(c, 0.25); c.each(function (x, y) { var v = c.V(y); c.mix(x, y, PALE, Math.max(0, v - 0.45) * 0.9); c.addH(x, y, v * 0.1); }); streaks(c, 8, 0.12, 0.05); }
    },
    B: { // Wet carapace: glossy cracked scales, wet streaks, shining maw
      carapace: function (c, f) {
        setShine(c, 0.5); mottle(c, 0.1 + 0.12 * f, 3);
        scales(c, Math.round(2 + 16 * f), 0.22, 0.2); plateEdges(c, f, 0.12 + 0.2 * f);
        streaks(c, Math.round(10 + 14 * f), 0.05, 0.14); pits(c, Math.round(25 * f), 0.12);
      },
      under: function (c, f) { setShine(c, 0.5); mottle(c, 0.12, 4); folds(c, 6, 0.16 * (0.3 + f), 0.7); streaks(c, 10, 0.04, 0.12); },
      flesh: function (c, f) { setShine(c, 0.7); mottle(c, 0.25, 5); wrinkles(c, 4 + Math.round(3 * f), 0.3, 0.35); veins(c, Math.round(6 + 8 * f), BLOOD, 0.5); streaks(c, 12, 0.0, 0.15); },
      leg: function (c, f) { setShine(c, 0.42); mottle(c, 0.08, 3); rings(c, 2, 0.06, 0.45); streaks(c, Math.round(10 + 10 * f), 0.04, 0.12); scales(c, Math.round(6 * f), 0.12, 0.1); },
      mandible: function (c, f) { setShine(c, 0.55); c.each(function (x, y) { c.mul(x, y, 1 - c.V(y) * 0.45); }); streaks(c, 12, 0.05, 0.08); },
      antenna: function (c, f) { setShine(c, 0.45); rings(c, 4, 0.05, 0.55); },
      spike: function (c, f) { setShine(c, 0.55); c.each(function (x, y) { c.mul(x, y, 1 - c.V(y) * 0.5); }); streaks(c, 8, 0.05, 0.15); }
    },
    C: { // Scarred armour: banded ridges, gouges to a pale under-layer, bristles on the biggest
      carapace: function (c, f) {
        setShine(c, 0.34); mottle(c, 0.12 + 0.14 * f, 5);
        ridges(c, 1 + Math.round(4 * f), 0.2); plateEdges(c, f, 0.2 + 0.4 * f);
        scratches(c, Math.round(14 * f * f), 9, true);   // gouges: long pale scars
        pits(c, Math.round(40 * f), 0.18);
        if (f > 0.9) bristles(c, 26);
      },
      under: function (c, f) { setShine(c, 0.3); mottle(c, 0.12, 4); folds(c, 7, 0.18 * (0.3 + f), 0.7); scratches(c, Math.round(4 * f), 5, false); },
      flesh: function (c, f) { setShine(c, 0.7); mottle(c, 0.22, 6); wrinkles(c, 4 + Math.round(4 * f), 0.28, 0.42); veins(c, Math.round(5 + 8 * f), BLOOD, 0.45); },
      leg: function (c, f) { setShine(c, 0.35); mottle(c, 0.12, 4); rings(c, 3, 0.06, 0.5); scratches(c, Math.round(8 * f), 4, true); if (f > 0.9) bristles(c, 10); },
      mandible: function (c, f) { setShine(c, 0.6); c.each(function (x, y) { c.mul(x, y, 1 - c.V(y) * 0.4); }); rings(c, 3, 0.03, 0.7); },
      antenna: function (c, f) { setShine(c, 0.35); rings(c, 4, 0.05, 0.55); },
      spike: function (c, f) { setShine(c, 0.4); c.each(function (x, y) { var v = c.V(y); c.mix(x, y, PALE, Math.max(0, v - 0.6) * 0.8); }); rings(c, 2, 0.04, 0.65); scratches(c, 3, 4, true); }
    }
  };
  var KEYS = ['carapace', 'under', 'flesh', 'leg', 'mandible', 'antenna', 'spike'];

  // ---------------------------------------------------------------------------------------------
  function bands() { return DEFAULTS.bands; }
  function band(size) {
    var B = bands(), s = size == null ? 1 : size;
    for (var i = 0; i < B.length; i++) if (s < B[i].below) return i;
    return B.length - 1;
  }
  function ramp(points, s) {
    if (s <= points[0][0]) return new THREE.Color(points[0][1]);
    for (var i = 1; i < points.length; i++) {
      if (s <= points[i][0]) {
        var a = points[i - 1], b = points[i], t = (s - a[0]) / (b[0] - a[0]);
        return new THREE.Color(a[1]).lerp(new THREE.Color(b[1]), t);
      }
    }
    return new THREE.Color(points[points.length - 1][1]);
  }
  function colour(size, key) {
    var s = size == null ? 1 : size;
    key = key || 'carapace';
    if (key === 'flesh') return ramp(DEFAULTS.flesh, s);
    if (key === 'mandible') return ramp(DEFAULTS.mandible, s);
    var c = ramp(DEFAULTS.palette, s), P = DEFAULTS.parts[key] || {};
    if (P.toward !== undefined) c.lerp(new THREE.Color(P.toward), P.amt);
    if (P.mul) c.multiplyScalar(P.mul);
    return c;
  }

  var texCache = {}, stats = { canvases: 0, textures: 0, bytes: 0 };
  function tex(canvas, smooth) {
    var t = new THREE.CanvasTexture(canvas);
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.magFilter = smooth ? THREE.LinearFilter : THREE.NearestFilter;
    t.minFilter = smooth ? THREE.LinearMipmapLinearFilter : THREE.NearestMipmapLinearFilter;
    t.anisotropy = 4;
    stats.textures++;
    return t;
  }
  function textures(id, key, bi) {
    var k = id + '|' + key + '|' + bi;
    if (texCache[k]) return texCache[k];
    var sz = DEFAULTS.texSizes[key], seed = DEFAULTS.seed * 1013 + KEYS.indexOf(key) * 97 + bi * 31 + id.charCodeAt(0) * 7919;
    var c = Tex(sz[0], sz[1], rng(seed));
    PAINT[id][key](c, bands()[bi].f);
    var cv = c.out();
    stats.canvases += 3; stats.bytes += 3 * sz[0] * sz[1] * 4;
    return (texCache[k] = { map: tex(cv.map), bump: tex(cv.bump, true), spec: tex(cv.spec), canvases: cv });
  }

  function mats(id, size) {
    id = PAINT[id] ? id : 'A';
    var s = size == null ? 1 : size, bi = band(s), f = bands()[bi].f, K = DEFAULTS.skins[id];
    var tiny = bi === 0, soft = tiny ? DEFAULTS.tinySoft : 1;
    var out = {};
    KEYS.forEach(function (key) {
      var T = textures(id, key, bi), isFlesh = key === 'flesh', col = colour(s, key);
      var spec = new THREE.Color(K.specular).lerp(col.clone().multiplyScalar(K.specBright), K.specTint)
        .multiplyScalar(soft * (isFlesh ? DEFAULTS.fleshSpec : 1));
      var m = new THREE.MeshPhongMaterial({
        color: col, map: T.map,
        bumpMap: T.bump, bumpScale: K.bumpScale * (0.4 + 0.6 * f),
        specularMap: T.spec, specular: spec,
        shininess: (isFlesh ? K.fleshShine : K.shininess) * (tiny ? 0.7 : 1),
        emissive: 0x000000, flatShading: DEFAULTS.flatShading
      });
      m.name = 'pod-' + id + '-' + key;
      m.userData.podSkin = { id: id, key: key, band: bi, size: s };
      out[key] = m;
    });
    return out;
  }

  // Bytes: canvases in RAM (RGBA), and on the GPU with mipmaps (about x 4/3)
  function info() { return { canvases: stats.canvases, textures: stats.textures, bytes: stats.bytes, gpuBytes: Math.round(stats.bytes * 4 / 3) }; }
  // Paint every skin, part and band now (avoids a hitch when a new band first spawns)
  function warm() { OPTIONS.forEach(function (o) { KEYS.forEach(function (k) { for (var b = 0; b < bands().length; b++) textures(o.id, k, b); }); }); return info(); }

  return { options: OPTIONS, mats: mats, colour: colour, band: band, keys: KEYS, info: info, warm: warm, DEFAULTS: DEFAULTS };
})();
