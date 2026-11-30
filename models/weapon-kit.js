// Weapon model kit (3D Assets, 2026-11-10): painted textures in the Horror style, part helpers,
// merging per material, triangle counts. Used by src/models/hands.js and the weapon models.
//
// WeaponKit.material(kind, hex)  -> cached MeshPhongMaterial (colour, bump and shine maps, crisp pixels)
//   kinds: 'paint' (chipped painted metal), 'steel' (dark worn steel), 'polymer' (stippled grip),
//          'glove' (worn leather / fabric), 'cloth' (sleeve weave);
//          space pirate set (Round 37): 'scorch' (heat-marked sooty steel), 'rusty' (salvaged paint, heavy rust),
//          'bone' (old bone), 'ember' (glowing, emissive: pilot lights), 'filthy' (rusty plus grime and old blood, R151);
//          decals (R152): 'decal:hand' (the pirates' painted red hand), 'decal:smear' (old blood); geometry from WeaponKit.decal(w, h)
//          Round 38: 'decal:lysco' (the LysCo logo, two tones since 2026-11-22; 'decal:lyscoMono' one colour; WeaponKit.lyscoAspect = width / height)
//          Round 40: 'wood' (worn varnished wood, grain running up the handle)
//          Round 41: 'plasma' (glowing, emissive like 'ember'), 'winding' (copper wire on a coil), 'synth' (cyborg synthetic skin);
//          Coil Rifle rework: 'porcelain' (glazed insulator), 'bakelite' (old brown phenolic), 'coilwire' (fine enamelled magnet wire),
//          'glass' (see-through, CONFIG.weaponModels.glassOpacity)
//          Round 39: 'plastic' (moulded plastic: scuffs and pale stress marks, no bare metal), 'mangled' (torn scrap steel, grind marks)
// WeaponKit.box(w, h, d, chamfer), .profile(points, width, chamfer), .cyl(r, len, sides, rTop)
//   -> BufferGeometry in metres. profile points are [z, y] (z negative = forward), extruded across x.
// WeaponKit.builder(opts) -> { (opts.texelsPerMetre overrides the texture density: containers; opts.smooth: smooth materials,
//   opts.edge: edge-wear brightness instead of CONFIG.weaponModels.wear.edge (2026-11-23, props and containers))
//    pivot(name, parent, [x,y,z]), add(pivot, kind, colourKey, geo, pos, rot, opts), build() }
//   build() returns a THREE.Group: one merged mesh per (pivot, material); pivots are named groups in userData.parts.
// WeaponKit.tris(object) -> triangle count, WeaponKit.meshes(object) -> mesh count (draw calls)
var WeaponKit = (function () {
  var matCache = {};
  function W() { return CONFIG.weaponModels; }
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

  // ---- Painter: colour, height (0.5 flat), shine; wraps so it tiles ----
  var OLD_BLOOD = [62, 14, 10], BARE = [150, 152, 148], RUST = [96, 52, 26], RUST_DARK = [54, 32, 20], GRIME = [26, 22, 18];
  function Tex(n, hex, rand) {
    var N = n * n, C = new Float32Array(N * 3), H = new Float32Array(N), S = new Float32Array(N), base = hexRgb(hex);
    for (var i = 0; i < N; i++) { C[i * 3] = base[0]; C[i * 3 + 1] = base[1]; C[i * 3 + 2] = base[2]; H[i] = 0.5; S[i] = 0.3; }
    function I(x, y) { x = ((Math.round(x) % n) + n) % n; y = ((Math.round(y) % n) + n) % n; return y * n + x; }
    var t = {
      n: n, rand: rand, base: base,
      mul: function (x, y, k) { var i = I(x, y) * 3; C[i] *= k; C[i + 1] *= k; C[i + 2] *= k; },
      mix: function (x, y, rgb, a) { var i = I(x, y) * 3; for (var c = 0; c < 3; c++) C[i + c] += (rgb[c] - C[i + c]) * a; },
      setH: function (x, y, v) { H[I(x, y)] = v; }, addH: function (x, y, d) { H[I(x, y)] += d; },
      setS: function (x, y, v) { S[I(x, y)] = v; }, mulS: function (x, y, k) { S[I(x, y)] *= k; },
      each: function (fn) { for (var y = 0; y < n; y++) for (var x = 0; x < n; x++) fn(x, y); },
      out: function () {
        function b(v) { return Math.max(0, Math.min(255, Math.round(v))); }
        function cv(fill) {
          var c = document.createElement('canvas'); c.width = c.height = n;
          var g = c.getContext('2d'), img = g.createImageData(n, n);
          for (var i = 0; i < N; i++) { fill(img.data, i); img.data[i * 4 + 3] = 255; }
          g.putImageData(img, 0, 0); return c;
        }
        return {
          map: cv(function (d, i) { d[i * 4] = b(C[i * 3]); d[i * 4 + 1] = b(C[i * 3 + 1]); d[i * 4 + 2] = b(C[i * 3 + 2]); }),
          bump: cv(function (d, i) { d[i * 4] = d[i * 4 + 1] = d[i * 4 + 2] = b(H[i] * 255); }),
          spec: cv(function (d, i) { d[i * 4] = d[i * 4 + 1] = d[i * 4 + 2] = b(S[i] * 255); })
        };
      }
    };
    return t;
  }
  function grime(c, k, cells) {
    var big = noiseField(c.n, cells || 3, c.rand), mid = noiseField(c.n, 8, c.rand);
    c.each(function (x, y) {
      var g = Math.max(0, big(x, y) * 0.8 + mid(x, y) * 0.5 - 0.45);
      c.mul(x, y, (1 + (c.rand() - 0.5) * 0.1) * (1 - k * g)); c.mulS(x, y, 1 - g * 0.6);
    });
  }
  function scratch(c, x, y, a, len, bright) {
    for (var s = 0; s < len; s++) {
      var px = x + Math.cos(a) * s, py = y + Math.sin(a) * s;
      c.mix(px, py, BARE, bright); c.setS(px, py, 0.85); c.addH(px, py, -0.12);
    }
  }
  function chips(c, amount, cells, depth) { // paint chipped off, bare metal underneath
    if (c.n > W().texture.size) { amount *= CONFIG.propModels.smoothChips || 0.6; cells *= 2; } // 2026-11-23 smooth (props): smaller, fewer chips (soft-edged big ones read as camouflage)
    var f = noiseField(c.n, cells, c.rand), g = noiseField(c.n, cells * 3, c.rand);
    c.each(function (x, y) {
      var v = f(x, y) * 0.6 + g(x, y) * 0.5;
      if (v > 1 - amount) { c.mix(x, y, BARE, 0.6); c.setS(x, y, 0.8); c.setH(x, y, 0.5 - depth); }
      else if (v > 1 - amount - 0.04) { c.mul(x, y, 0.7); c.setH(x, y, 0.55); } // dark rim of the chip
    });
  }
  function rustSpecks(c, count, size) {
    for (var i = 0; i < count; i++) {
      var x = c.rand() * c.n, y = c.rand() * c.n, r = 0.5 + c.rand() * size;
      for (var dy = -2; dy <= 2; dy++) for (var dx = -2; dx <= 2; dx++) {
        if (Math.sqrt(dx * dx + dy * dy) + (c.rand() - 0.5) > r) continue;
        c.mix(x + dx, y + dy, c.rand() < 0.4 ? RUST_DARK : RUST, 0.6); c.setS(x + dx, y + dy, 0.05); c.addH(x + dx, y + dy, -0.08);
      }
    }
  }
  var PAINT = {
    paint: function (c) {
      c.each(function (x, y) { c.setS(x, y, 0.25); });
      grime(c, 0.5);
      chips(c, 0.13, 4, 0.12);
      for (var i = 0; i < 14; i++) scratch(c, c.rand() * c.n, c.rand() * c.n, (c.rand() - 0.5) * 0.6, 3 + c.rand() * 9, 0.35);
      rustSpecks(c, 6, 1.2);
    },
    steel: function (c) {
      var streak = noiseField(c.n, 16, c.rand);
      c.each(function (x, y) { // brushed along the length (u), worn shiny patches
        var s = streak(x * 0.15, y * 3);
        c.mul(x, y, 0.9 + s * 0.22); c.setS(x, y, 0.45 + s * 0.35); c.setH(x, y, 0.5 + (s - 0.5) * 0.06);
      });
      grime(c, 0.45);
      for (var i = 0; i < 10; i++) scratch(c, c.rand() * c.n, c.rand() * c.n, (c.rand() - 0.5) * 0.4, 4 + c.rand() * 12, 0.25);
      rustSpecks(c, 4, 0.8);
    },
    polymer: function (c) {
      c.each(function (x, y) { // stippling: fine raised grain, mostly in the bump map
        var dot = ((x + (y % 2) * 1) % 2 === 0) && c.rand() < 0.55;
        c.setH(x, y, dot ? 0.62 : 0.44); c.mul(x, y, dot ? 1.05 : 0.97 + c.rand() * 0.04); c.setS(x, y, dot ? 0.22 : 0.1);
      });
      grime(c, 0.4);
      for (var i = 0; i < 5; i++) scratch(c, c.rand() * c.n, c.rand() * c.n, c.rand() * Math.PI, 3 + c.rand() * 5, 0.15);
    },
    glove: function (c) {
      var crease = noiseField(c.n, 6, c.rand), grain = noiseField(c.n, 24, c.rand);
      c.each(function (x, y) { // worn leather: soft creases and grain, no regular pattern (it shimmers)
        var v = crease(x, y), g = grain(x, y);
        c.mul(x, y, 0.88 + v * 0.18 + (g - 0.5) * 0.08); c.setS(x, y, 0.1 + v * 0.18); c.setH(x, y, 0.42 + v * 0.12 + (g - 0.5) * 0.06);
      });
      grime(c, 0.35);
      for (var i = 0; i < 8; i++) scratch(c, c.rand() * c.n, c.rand() * c.n, c.rand() * Math.PI, 2 + c.rand() * 4, 0.12); // scuffs
    },
    cloth: function (c) {
      var fib = noiseField(c.n, 32, c.rand), fold = noiseField(c.n, 4, c.rand);
      c.each(function (x, y) { // canvas: fine fibre noise and soft folds (a pixel checker shimmers)
        var f = fib(x, y * 0.5), o = fold(x, y);
        c.mul(x, y, 0.9 + (f - 0.5) * 0.12 + (o - 0.5) * 0.2); c.setS(x, y, 0.05); c.setH(x, y, 0.45 + (f - 0.5) * 0.08 + (o - 0.5) * 0.15);
      });
      grime(c, 0.55, 2);
      for (var y = 0; y < c.n; y += 32) for (var x = 0; x < c.n; x++) { c.mul(x, y, 0.65); c.setH(x, y, 0.3); if (x % 3 === 0) c.mul(x, y + 1, 1.2); } // seam
      for (var i = 0; i < 3; i++) { var cx = c.rand() * c.n, cy = c.rand() * c.n; // dark stains
        for (var dy = -5; dy <= 5; dy++) for (var dx = -5; dx <= 5; dx++) if (dx * dx + dy * dy < 20 + c.rand() * 8) c.mix(cx + dx, cy + dy, GRIME, 0.35);
      }
    },
    // ---- Space pirate set (Round 37): appended after the first five so their seeds stay the same ----
    scorch: function (c) { // heat-marked steel: blue, straw and purple temper colours under soot, dull
      var heat = noiseField(c.n, 4, c.rand), soot = noiseField(c.n, 6, c.rand), streak = noiseField(c.n, 16, c.rand);
      c.each(function (x, y) {
        var h = heat(x, y), s = streak(x * 0.15, y * 3);
        c.mul(x, y, 0.85 + s * 0.2); c.setS(x, y, 0.3 + s * 0.25); c.setH(x, y, 0.5 + (s - 0.5) * 0.05);
        if (h > 0.62) c.mix(x, y, [70, 82, 128], (h - 0.62) * 1.4);      // blue
        else if (h > 0.5) c.mix(x, y, [112, 66, 104], (h - 0.5) * 1.6); // purple
        else if (h < 0.3) c.mix(x, y, [150, 118, 62], (0.3 - h) * 1.2); // straw
        var k = Math.max(0, soot(x, y) - 0.45) * 2.2; c.mix(x, y, [14, 12, 11], Math.min(0.85, k)); c.mulS(x, y, 1 - Math.min(0.9, k));
      });
      for (var i = 0; i < 8; i++) scratch(c, c.rand() * c.n, c.rand() * c.n, (c.rand() - 0.5) * 0.5, 3 + c.rand() * 8, 0.2);
    },
    rusty: function (c) { // salvaged paint: heavy chipping, rust patches and rust running down (v = up on side faces)
      c.each(function (x, y) { c.setS(x, y, 0.2); });
      grime(c, 0.6);
      chips(c, 0.22, 5, 0.14);
      rustSpecks(c, 22, 2.2);
      for (var i = 0; i < 9; i++) { var x0 = c.rand() * c.n, y0 = c.rand() * c.n, len = 6 + c.rand() * 16;
        for (var s = 0; s < len; s++) { var a = 0.45 * (1 - s / len); c.mix(x0, y0 - s, RUST, a); c.mix(x0 + 1, y0 - s, RUST_DARK, a * 0.5); c.mulS(x0, y0 - s, 0.4); }
      }
      for (i = 0; i < 10; i++) scratch(c, c.rand() * c.n, c.rand() * c.n, (c.rand() - 0.5) * 0.8, 3 + c.rand() * 7, 0.3);
    },
    bone: function (c) { // old bone: fine grain, pores, hairline cracks, yellowed grime
      var grain = noiseField(c.n, 20, c.rand), stain = noiseField(c.n, 3, c.rand);
      c.each(function (x, y) {
        var g = grain(x * 0.5, y * 2);
        c.mul(x, y, 0.9 + g * 0.16); c.mix(x, y, [120, 96, 58], Math.max(0, stain(x, y) - 0.5) * 0.7);
        c.setS(x, y, 0.12 + g * 0.1); c.setH(x, y, 0.48 + (g - 0.5) * 0.08);
        if (c.rand() < 0.015) { c.mul(x, y, 0.6); c.setH(x, y, 0.35); }
      });
      for (var i = 0; i < 7; i++) { var px = c.rand() * c.n, py = c.rand() * c.n, a = c.rand() * Math.PI * 2, n = 5 + c.rand() * 14;
        for (var s = 0; s < n; s++) { a += (c.rand() - 0.5) * 0.7; px += Math.cos(a); py += Math.sin(a); c.mul(px, py, 0.55); c.setH(px, py, 0.3); }
      }
      grime(c, 0.35);
    },
    ember: function (c) { // glowing: hot cracks between dark crust (drawn emissive)
      var heat = noiseField(c.n, 8, c.rand), fine = noiseField(c.n, 24, c.rand);
      c.each(function (x, y) {
        var h = heat(x, y) * 0.7 + fine(x, y) * 0.5;
        if (h > 0.72) c.mix(x, y, [255, 226, 150], Math.min(1, (h - 0.72) * 3));
        else if (h < 0.42) c.mix(x, y, [46, 16, 8], Math.min(0.9, (0.42 - h) * 3));
        c.setS(x, y, 0.05);
      });
    },
    filthy: function (c) { // R151: salvage paint gone filthy: the rusty look, heavier grime, soaked-in old blood
      PAINT.rusty(c);
      grime(c, 0.45, 2);
      var soak = noiseField(c.n, 5, c.rand), OB = OLD_BLOOD.map(function (v, i) { return Math.min(v, c.base[i] * 1.15); }); // never lighter than the paint
      c.each(function (x, y) { var v = soak(x, y); if (v > 0.58) { c.mix(x, y, OB, Math.min(0.75, (v - 0.58) * 2.6)); c.setS(x, y, 0.12); } });
      for (var i = 0; i < 4; i++) { // drag streaks: two or three fingers pulled across the surface
        var x0 = c.rand() * c.n, y0 = c.rand() * c.n, len = 10 + c.rand() * 22, a = (c.rand() - 0.5) * 0.8, fingers = 2 + Math.floor(c.rand() * 2);
        for (var f = 0; f < fingers; f++) for (var s = 0; s < len; s++) {
          if (c.rand() < s / len * 0.8) continue;
          var px = x0 + Math.cos(a) * s, py = y0 + Math.sin(a) * s + f * 2.4 + Math.sin(s * 0.4) * 0.6;
          c.mix(px, py, OB, 0.8 - s / len * 0.4); c.setS(px, py, 0.18); c.addH(px, py, 0.04);
        }
      }
    },
    // ---- Round 39: appended last so the earlier kinds keep their seeds ----
    plastic: function (c) { // moulded plastic (Flare Gun): faint mottling, soft scuffs, pale stress marks (never bare metal), grime in the low spots
      var mott = noiseField(c.n, 6, c.rand), fine = noiseField(c.n, 28, c.rand);
      c.each(function (x, y) {
        var m = mott(x, y), f = fine(x, y);
        c.mul(x, y, 0.95 + (m - 0.5) * 0.1 + (f - 0.5) * 0.04); c.setS(x, y, 0.42 + (f - 0.5) * 0.1); c.setH(x, y, 0.5 + (f - 0.5) * 0.03);
      });
      grime(c, 0.4, 3);
      var pale = c.base.map(function (v) { return Math.min(255, v * 1.12 + 40); }); // stress-whitened plastic
      for (var i = 0; i < 16; i++) { var x0 = c.rand() * c.n, y0 = c.rand() * c.n, a = (c.rand() - 0.5) * 0.9, len = 2 + c.rand() * 8;
        for (var s = 0; s < len; s++) { var px = x0 + Math.cos(a) * s, py = y0 + Math.sin(a) * s; c.mix(px, py, pale, 0.4); c.setS(px, py, 0.15); c.addH(px, py, -0.06); }
      }
      for (i = 0; i < 6; i++) { var cx = c.rand() * c.n, cy = c.rand() * c.n; // dull rubbed patches
        for (var dy = -3; dy <= 3; dy++) for (var dx = -4; dx <= 4; dx++) if (dx * dx / 16 + dy * dy / 9 < 1) { c.mulS(cx + dx, cy + dy, 0.4); c.mul(cx + dx, cy + dy, 0.96); }
      }
    },
    mangled: function (c) { // torn scrap steel (Shiv): grey-brown, hammer dents, pits, rust blooms, bright grind marks from sharpening
      var tone = noiseField(c.n, 5, c.rand), dent = noiseField(c.n, 7, c.rand);
      c.each(function (x, y) {
        var t = tone(x, y), d = dent(x, y);
        c.mul(x, y, 0.78 + t * 0.3); c.mix(x, y, RUST_DARK, Math.max(0, 0.45 - t) * 0.5);
        c.setH(x, y, 0.5 + (d - 0.5) * 0.35); c.setS(x, y, 0.25 + d * 0.2);
        if (c.rand() < 0.012) { c.mul(x, y, 0.7); c.setH(x, y, 0.42); c.setS(x, y, 0.05); } // pits
      });
      grime(c, 0.5, 2);
      rustSpecks(c, 26, 2.4);
      for (var i = 0; i < 22; i++) { // grind marks: short parallel bright strokes in a few directions
        var gx = c.rand() * c.n, gy = c.rand() * c.n, ga = (c.rand() < 0.5 ? 0.6 : -0.5) + (c.rand() - 0.5) * 0.3;
        for (var k = 0; k < 3; k++) scratch(c, gx + k * 1.6, gy + k * 1.1, ga, 4 + c.rand() * 10, 0.3 + c.rand() * 0.25);
      }
    },
    // ---- Round 40 ----
    wood: function (c) { // worn varnished wood (Axe handle): grain along v (up an upright handle), darker rings, dents, grime
      var grain = noiseField(c.n, 24, c.rand), ring = noiseField(c.n, 6, c.rand);
      c.each(function (x, y) {
        var g = grain(x, y * 0.08), r = ring(x * 0.5, y * 0.05), band = Math.abs(Math.sin((g * 3 + r * 2) * Math.PI));
        c.mul(x, y, 0.82 + band * 0.24); c.setH(x, y, 0.47 + band * 0.06); c.setS(x, y, 0.18 + band * 0.12);
      });
      grime(c, 0.45, 2);
      for (var i = 0; i < 10; i++) { var dx = c.rand() * c.n, dy = c.rand() * c.n; c.mul(dx, dy, 0.6); c.setH(dx, dy, 0.32); c.mul(dx + 1, dy, 0.75); } // dents
      for (i = 0; i < 8; i++) scratch(c, c.rand() * c.n, c.rand() * c.n, Math.PI / 2 + (c.rand() - 0.5) * 0.4, 3 + c.rand() * 8, 0.12);
    },
    // ---- Round 41 (Plasma Charge weapons): appended last so the earlier kinds keep their seeds ----
    plasma: function (c) { // glowing plasma (emissive): a bright core with soft moving-looking bands and a few hot specks
      var band = noiseField(c.n, 6, c.rand), fine = noiseField(c.n, 20, c.rand);
      c.each(function (x, y) {
        var v = band(x, y * 0.4) * 0.7 + fine(x, y) * 0.4;
        if (v > 0.68) c.mix(x, y, [235, 252, 255], Math.min(0.85, (v - 0.68) * 2.5));
        else if (v < 0.4) c.mul(x, y, 0.55 + v);
        if (c.rand() < 0.01) c.mix(x, y, [255, 255, 255], 0.9);
        c.setS(x, y, 0.05);
      });
    },
    winding: function (c) { // copper wire wound round a coil: tight bright and dark rows across u, tarnish, a few green verdigris spots
      var tarn = noiseField(c.n, 4, c.rand);
      c.each(function (x, y) {
        var row = x % 3, t = tarn(x, y);
        c.mul(x, y, row === 0 ? 0.55 : row === 1 ? 1.15 : 0.95); c.setH(x, y, row === 0 ? 0.3 : 0.62);
        c.setS(x, y, row === 1 ? 0.8 - t * 0.4 : 0.35); c.mix(x, y, [52, 36, 24], Math.max(0, t - 0.55) * 1.2);
      });
      for (var i = 0; i < 8; i++) { var vx = c.rand() * c.n, vy = c.rand() * c.n;
        for (var d = 0; d < 6; d++) { c.mix(vx + (c.rand() - 0.5) * 3, vy + (c.rand() - 0.5) * 3, [70, 128, 104], 0.55); }
      }
    },
    synth: function (c) { // synthetic skin of a cyborg limb: smooth pale rubbery surface, faint pores, panel seams, grime and scuffs
      var tone = noiseField(c.n, 5, c.rand), pore = noiseField(c.n, 32, c.rand);
      c.each(function (x, y) {
        var t = tone(x, y), p = pore(x, y);
        c.mul(x, y, 0.94 + (t - 0.5) * 0.12); c.setH(x, y, 0.5 + (p - 0.5) * 0.05); c.setS(x, y, 0.28 + (p - 0.5) * 0.1);
      });
      for (var y = 0; y < c.n; y += 32) for (var x = 0; x < c.n; x++) { c.mul(x, y, 0.7); c.setH(x, y, 0.32); } // moulding seam
      grime(c, 0.5, 2);
      for (var i = 0; i < 10; i++) scratch(c, c.rand() * c.n, c.rand() * c.n, (c.rand() - 0.5) * 1.2, 2 + c.rand() * 6, 0.12);
    },
    // ---- Round 41, Coil Rifle rework (mad-science lab parts): appended last ----
    porcelain: function (c) { // glazed ceramic insulator: glossy cream, fine dark crazing, a few chips showing the rough grey body
      var tone = noiseField(c.n, 4, c.rand);
      c.each(function (x, y) { c.mul(x, y, 0.95 + tone(x, y) * 0.08); c.setS(x, y, 0.85); c.setH(x, y, 0.5); });
      for (var i = 0; i < 9; i++) { var px = c.rand() * c.n, py = c.rand() * c.n, a = c.rand() * Math.PI * 2, n = 8 + c.rand() * 18;
        for (var s = 0; s < n; s++) { a += (c.rand() - 0.5) * 1.1; px += Math.cos(a); py += Math.sin(a); c.mul(px, py, 0.86); c.mix(px, py, [110, 96, 70], 0.18); c.setS(px, py, 0.6); }
      }
      for (i = 0; i < 4; i++) { var cx = c.rand() * c.n, cy = c.rand() * c.n, r = 1 + c.rand() * 2.2;
        for (var dy = -3; dy <= 3; dy++) for (var dx = -3; dx <= 3; dx++) if (dx * dx + dy * dy <= r * r) { c.mix(cx + dx, cy + dy, [120, 116, 108], 0.85); c.setS(cx + dx, cy + dy, 0.08); c.setH(cx + dx, cy + dy, 0.38); }
      }
      grime(c, 0.3, 2);
    },
    bakelite: function (c) { // old phenolic plastic: deep brown, swirled lighter and darker streaks, glossy, pale scuffs
      var sw = noiseField(c.n, 5, c.rand), fine = noiseField(c.n, 18, c.rand);
      c.each(function (x, y) {
        var v = Math.sin((sw(x, y) * 4 + fine(x, y) * 0.8) * Math.PI);
        c.mul(x, y, 0.88 + v * 0.16); c.mix(x, y, [96, 52, 26], Math.max(0, v - 0.6) * 0.5); c.setS(x, y, 0.62 + v * 0.1); c.setH(x, y, 0.5);
      });
      grime(c, 0.35, 3);
      for (var i = 0; i < 12; i++) scratch(c, c.rand() * c.n, c.rand() * c.n, c.rand() * Math.PI, 2 + c.rand() * 6, 0.18);
    },
    coilwire: function (c) { // enamelled copper magnet wire, tightly wound: 2 px turns across u, a bright highlight on each, darker enamel lines
      var tarn = noiseField(c.n, 5, c.rand), drift = noiseField(c.n, 3, c.rand);
      c.each(function (x, y) {
        var t = tarn(x, y) + drift(x, y) * 0.2, row = x % 2; // straight turns (no drift: it zigzagged across the faces)
        c.mul(x, y, row ? 1.18 : 0.62); c.setH(x, y, row ? 0.64 : 0.34); c.setS(x, y, row ? 0.9 - t * 0.35 : 0.3);
        c.mix(x, y, [70, 26, 14], Math.max(0, t - 0.5) * 0.7); // darker enamel and heat tarnish
      });
    },
    glass: function (c) { // clear glass (drawn see-through): faint streaks and bubbles, bright shine; dust in the low spots
      var streak = noiseField(c.n, 12, c.rand);
      c.each(function (x, y) { var s = streak(x * 0.2, y * 2); c.mul(x, y, 0.9 + s * 0.2); c.setS(x, y, 0.95); c.setH(x, y, 0.5 + (s - 0.5) * 0.04); });
      for (var i = 0; i < 10; i++) { var bx = c.rand() * c.n, by = c.rand() * c.n; c.mix(bx, by, [255, 255, 255], 0.6); }
      grime(c, 0.25, 2);
    },
    // 2026-11-16 (Laurent, Scorched Iron): damascus steel. Folded layers seen as wavy light and dark bands, bent by two noise
    // fields (broad swirls and fine ripples); the light layers a little shinier and raised. Appended last so the other kinds keep their seeds.
    damascus: function (c) {
      var warp = noiseField(c.n, 3, c.rand), ripple = noiseField(c.n, 9, c.rand), grain = noiseField(c.n, 28, c.rand);
      c.each(function (x, y) {
        var w = warp(x, y), r = ripple(x, y), g = grain(x, y);
        var band = Math.sin((x * 0.42 + y * 0.12) + w * 16 + r * 5) * 0.5 + 0.5;  // 0 dark layer .. 1 light layer
        band = band * band * (3 - 2 * band);                                          // sharpen the layer edges a little
        c.mul(x, y, 0.7 + band * 0.5 + (g - 0.5) * 0.06);
        c.setS(x, y, 0.25 + band * 0.4); c.setH(x, y, 0.45 + band * 0.1);
      });
      grime(c, 0.3, 2);
      for (var i = 0; i < 6; i++) scratch(c, c.rand() * c.n, c.rand() * c.n, (c.rand() - 0.5) * 0.6, 3 + c.rand() * 7, 0.2);
    },
    // 2026-11-17 (Crowbar B, Laurent: "a burgundy/brown rusted piece of metal"): a rusted bar. Old paint (the base colour)
    // flaking into rust, never bright bare metal; scaly pits; dull. Appended last so the other kinds keep their seeds.
    rustbar: function (c) {
      var flake = noiseField(c.n, 5, c.rand), fine = noiseField(c.n, 16, c.rand), scale = noiseField(c.n, 30, c.rand);
      c.each(function (x, y) {
        var v = flake(x, y) * 0.65 + fine(x, y) * 0.45, sc = scale(x, y);
        c.setS(x, y, 0.12); c.setH(x, y, 0.5);
        if (v > 0.62) { c.mix(x, y, sc > 0.5 ? RUST : RUST_DARK, Math.min(0.85, (v - 0.62) * 4)); c.setS(x, y, 0.04); c.setH(x, y, 0.42 + sc * 0.1); } // rust where the paint flaked
        else if (v > 0.58) { c.mul(x, y, 0.75); c.setH(x, y, 0.56); }                // the paint's lifted edge
        c.mul(x, y, 0.92 + (sc - 0.5) * 0.18);                                      // scaly unevenness
      });
      grime(c, 0.45);
      rustSpecks(c, 16, 1.6);
      for (var i = 0; i < 4; i++) scratch(c, c.rand() * c.n, c.rand() * c.n, (c.rand() - 0.5) * 0.4, 2 + c.rand() * 4, 0.12); // a few faint dull scrapes
    },
    // 2026-11-17 (Crowbar C, Laurent's photo): blue enamel on a bar, chipped in long patches along the bar (v) that show
    // orange-brown rust, darker lifted paint at their edges, a few pale scuffs. Appended last so the other kinds keep their seeds.
    bluebar: function (c) {
      var big = noise2(c.n, 4, 2, c.rand), mid = noise2(c.n, 10, 4, c.rand), fine = noiseField(c.n, 24, c.rand);
      c.each(function (x, y) {
        var v = big(x, y) * 0.6 + mid(x, y) * 0.45 + (fine(x, y) - 0.5) * 0.12;
        c.setS(x, y, 0.35); c.setH(x, y, 0.55);                                   // glossy enamel, standing proud of the rust
        if (v > 0.66) { var f = fine(x, y); c.mix(x, y, f > 0.55 ? BAR_RUST : BAR_RUST_DARK, 0.9); c.setS(x, y, 0.06); c.setH(x, y, 0.4 + f * 0.08); }
        else if (v > 0.62) { c.mul(x, y, 0.6); c.setH(x, y, 0.6); }               // the lifted paint edge
        c.mul(x, y, 0.95 + (fine(x, y) - 0.5) * 0.1);
      });
      grime(c, 0.25);
      for (var i = 0; i < 8; i++) scratch(c, c.rand() * c.n, c.rand() * c.n, Math.PI / 2 + (c.rand() - 0.5) * 0.5, 2 + c.rand() * 5, 0.35); // pale scuffs, mostly along the bar
      rustSpecks(c, 16, 1.1);
    },
    // 2026-11-17 (Crowbar C): the hook and claw, worn down to dark forged steel: mottled gunmetal, rust spots, a few flecks
    // of the blue paint left. Appended last.
    wornbar: function (c) {
      var m = noiseField(c.n, 6, c.rand), f = noiseField(c.n, 20, c.rand);
      c.each(function (x, y) {
        var a = m(x, y), b = f(x, y);
        c.mul(x, y, 0.8 + a * 0.35 + (b - 0.5) * 0.15); c.setS(x, y, 0.3 + a * 0.3); c.setH(x, y, 0.5 + (b - 0.5) * 0.1);
        if (a < 0.22) { c.mix(x, y, BAR_RUST_DARK, 0.6); c.setS(x, y, 0.08); }
        if (b > 0.8 && a > 0.6) c.mix(x, y, BAR_BLUE, 0.7);                       // paint left in the low spots
      });
      rustSpecks(c, 10, 1.4);
      for (var i = 0; i < 6; i++) scratch(c, c.rand() * c.n, c.rand() * c.n, (c.rand() - 0.5) * 0.8, 2 + c.rand() * 5, 0.25);
    },
    // 2026-11-30 (Raptor looks G and H, Laurent's photo of a two-tone FDE rifle): anodized or Cerakoted aluminium. An even satin colour,
    // a very fine matte grain, faint mottling, soft satin sheen; wear shows as a slightly paler rub on the high spots, never bare silver,
    // and only a little grime. Appended last so the other kinds keep their seeds.
    anodized: function (c) {
      var mott = noiseField(c.n, 5, c.rand), fine = noiseField(c.n, 30, c.rand);
      var pale = c.base.map(function (v) { return Math.min(255, v * 1.1 + 14); });
      c.each(function (x, y) {
        var m = mott(x, y), f = fine(x, y), g = c.rand();
        c.mul(x, y, 0.97 + (m - 0.5) * 0.06 + (g - 0.5) * 0.03); c.setS(x, y, 0.3 + (f - 0.5) * 0.08); c.setH(x, y, 0.5 + (g - 0.5) * 0.02);
        if (m > 0.78) { c.mix(x, y, pale, (m - 0.78) * 1.6); c.mulS(x, y, 1.25); } // rubbed paler where hands and gear touch
      });
      grime(c, 0.18, 3);
      for (var i = 0; i < 8; i++) { var x0 = c.rand() * c.n, y0 = c.rand() * c.n, a = (c.rand() - 0.5) * 0.5, len = 2 + c.rand() * 6;
        for (var s = 0; s < len; s++) { var px = x0 + Math.cos(a) * s, py = y0 + Math.sin(a) * s; c.mix(px, py, pale, 0.35); c.setS(px, py, 0.45); } }
    }
  };
  // Noise with different cell counts across (u) and along (v): long patches on a bar. Tiles like noiseField.
  function noise2(n, cx, cy, rand) {
    var g = []; for (var i = 0; i < cx * cy; i++) g.push(rand());
    return function (x, y) {
      var fx = x / n * cx, fy = y / n * cy, x0 = Math.floor(fx), y0 = Math.floor(fy), tx = fx - x0, ty = fy - y0;
      tx = tx * tx * (3 - 2 * tx); ty = ty * ty * (3 - 2 * ty);
      function at(a, b) { return g[((b % cy + cy) % cy) * cx + ((a % cx + cx) % cx)]; }
      var top = at(x0, y0) + (at(x0 + 1, y0) - at(x0, y0)) * tx, bot = at(x0, y0 + 1) + (at(x0 + 1, y0 + 1) - at(x0, y0 + 1)) * tx;
      return top + (bot - top) * ty;
    };
  }
  var BAR_RUST = [158, 98, 52], BAR_RUST_DARK = [104, 62, 34], BAR_BLUE = [36, 52, 112]; // Crowbar C (photo): rust under the paint, the paint's blue
  // ---- Decals (R152): pixel images with see-through pixels, placed on a flat face with their own 0-1 UVs ----
  // kind 'decal:hand' = the pirates' painted red hand; 'decal:smear' = old dried blood dragged by fingers
  function sdfCap(px, py, ax, ay, bx, by, r) {
    var dx = bx - ax, dy = by - ay, t = Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / (dx * dx + dy * dy)));
    return Math.hypot(px - (ax + t * dx), py - (ay + t * dy)) - r;
  }
  function sdfEll(px, py, cx, cy, rx, ry) { return (Math.hypot((px - cx) / rx, (py - cy) / ry) - 1) * Math.min(rx, ry); }
  var HAND = { w: 24, h: 28,
    parts: [['e', 11, 17, 6.2, 5.2], ['c', 6, 15, 3.2, 8, 1.5], ['c', 9, 12, 7.8, 3.4, 1.5], ['c', 12.3, 12, 12.6, 1.6, 1.6], ['c', 15.5, 13, 17.2, 4.2, 1.45],
      ['c', 16, 18.5, 21.2, 13.6, 1.6], ['c', 6.5, 20, 6.5, 25, 0.6], ['c', 9.5, 21, 9.5, 27, 0.6], ['c', 14, 21, 14, 24, 0.6], ['c', 18, 19, 18, 21.5, 0.6],
      ['e', 21, 20, 1.4, 1.0], ['c', 21, 20, 21, 23, 0.5]],
    gaps: [[8.2, 6.2], [12.5, 6.0], [16.4, 8.2], [4.4, 10.6]], bare: [12.5, 17, 1.6] };
  var DECAL = {
    hand: function (hex, rand) {
      var H = HAND, mask = [];
      for (var y = 0; y < H.h; y++) for (var x = 0; x < H.w; x++) {
        var px = x + 0.5, py = y + 0.5, d = 9;
        H.parts.forEach(function (q) { d = Math.min(d, q[0] === 'e' ? sdfEll(px, py, q[1], q[2], q[3], q[4]) : sdfCap(px, py, q[1], q[2], q[3], q[4], q[5])); });
        H.gaps.forEach(function (g) { if (Math.abs(py - g[1]) < 0.6 && Math.abs(px - g[0]) < 2.2) d = 9; });
        if (Math.hypot(px - H.bare[0], py - H.bare[1]) < H.bare[2]) d = 9;
        mask.push(d < 0 && rand() > 0.05 ? 1 : 0); // a few flaked-off pixels
      }
      return { w: H.w, h: H.h, at: function (x, y) {
        var i = y * H.w + x; if (!mask[i]) return null;
        var edge = [[1, 0], [-1, 0], [0, 1], [0, -1]].some(function (o) { var X = x + o[0], Y = y + o[1]; return X < 0 || Y < 0 || X >= H.w || Y >= H.h || !mask[Y * H.w + X]; });
        var k = edge ? 0.62 : (rand() < 0.16 ? 1.28 : 0.92 + rand() * 0.14);
        return k;
      } };
    },
    smear: function (hex, rand) {
      var w = 32, h = 16, m = [];
      for (var i = 0; i < w * h; i++) m.push(0);
      for (var f = 0; f < 3; f++) { var y0 = 4 + f * 3.2 + rand(), len = 20 + rand() * 11;
        for (var x = 0; x < len; x++) {
          if (x > 4 && rand() < (x / len) * 0.75) continue;
          var yy = Math.round(y0 + Math.sin(x * 0.3 + f) * 0.7), th = x < 5 ? 2 : 1;
          for (var t = 0; t < th; t++) if (yy + t < h) m[(yy + t) * w + x] = 1;
        }
      }
      for (var y = 3; y < 13; y++) for (x = 0; x < 6; x++) if (Math.hypot(x - 2, y - 8) < 4.5 && rand() > 0.15) m[y * w + x] = 1; // the blot where the hand landed
      return { w: w, h: h, at: function (x, y) { return m[y * w + x] ? 0.75 + rand() * 0.4 : null; } };
    }
  };
  // 2026-11-22: Laurent's LysCo logo (assets/logos/lysco-*.png) replaces the Round 38 typed wordmark. The PNG cut to a
  // 96-pixel grid (sketches/logos/png-grid.py): L = the "Lys" letters, C = the striped "CO", . = clear. Two tones
  // whenever possible (Laurent): 'decal:lysco' paints Lys in the part's colour (lysWhite on dark paint, lysInk on light
  // cloth) and CO in the logo orange; 'decal:lyscoMono' paints all of it in the part's colour (for orange surfaces).
  var LYSCO_GRID = [
    'LLLLLL..........................................................................................',
    'LLLLLL..........................................................................................',
    'LLLLLL....................................................CCCCCCCCCCCCCCC......CCCCCCCCCCCCCCCC.',
    'LLLLLL..................................................CCCCCCCCCCCCCCCCCC...CCCCCCCCCCCCCCCCCCC',
    'LLLLLL..................................................CCCCCCCCCCCCCCCCCC...CCCCCCCCCCCCCCCCCCC',
    'LLLLLL.................................................CCCCCCCCCCCCCCCCCCC..CCCCCCCCCCCCCCCCCCCC',
    'LLLLLL.................................................CCCCCCCCCCCCCCCCCCC..CCCCCCCCCCCCCCCCCCCC',
    'LLLLLL........LLLLL........LLLLLL..LLLLLLLLLLLLL.......CCCCCCC.....CCCCCCC..CCCCCCC.....CCCCCCCC',
    'LLLLLL........LLLLL........LLLLL..LLLLLLLLLLLLLLL......CCCCCC.......CCCCCC..CCCCCC.......CCCCCC.',
    'LLLLLL........LLLLLL.......LLLLL..LLLLLLLLLLLLLLL......CCCCCC......CCCCCCC..CCCCCC.......CCCCCC.',
    'LLLLLL.........LLLLL.......LLLLL..LLLLLLLLLLLLLLLL....CCCCCCC......CCCCCCC.CCCCCCC......CCCCCCC.',
    'LLLLLL.........LLLLL......LLLLL..LLLLLL.....LLLLLL....CCCCCCC......CCCCCC..CCCCCCC......CCCCCCC.',
    'LLLLLL.........LLLLL......LLLLL..LLLLLL......LLLLL....CCCCCCC..............CCCCCCC......CCCCCCC.',
    'LLLLLL..........LLLLL.....LLLLL..LLLLLL...............CCCCCC...............CCCCCC.......CCCCCC..',
    'LLLLLL..........LLLLL....LLLLL....LLLLLL..............CCCCCC...............CCCCCC.......CCCCCC..',
    'LLLLLL..........LLLLL....LLLLL....LLLLLLLLLLLL.......CCCCCCC..............CCCCCCC.......CCCCCC..',
    'LLLLLL...........LLLLL...LLLLL....LLLLLLLLLLLLLLL....CCCCCCC..............CCCCCCC......CCCCCCC..',
    'LLLLLL...........LLLLL...LLLL......LLLLLLLLLLLLLL...............................................',
    'LLLLLL...........LLLLL..LLLLL.........LLLLLLLLLLLL...CCCCCCC......CCCCCC..CCCCCCC......CCCCCCC..',
    'LLLLLL............LLLL..LLLLL...............LLLLLL...CCCCCC......CCCCCCC..CCCCCCC......CCCCCCC..',
    'LLLLLL............LLLLL.LLLL.................LLLLL..CCCCCCC......CCCCCCC..CCCCCC.......CCCCCC...',
    'LLLLLL.....LLLLL..LLLLLLLLLL..LLLLL..........LLLLL..............................................',
    'LLLLLL.....LLLLL...LLLLLLLL...LLLLL..........LLLLL..CCCCCCCCCCCCCCCCCCCC.CCCCCCCCCCCCCCCCCCCC...',
    'LLLLLLLLLLLLLLLLL..LLLLLLLL...LLLLLL........LLLLLL..CCCCCCCCCCCCCCCCCCC..CCCCCCCCCCCCCCCCCCCC...',
    'LLLLLLLLLLLLLLLLL..LLLLLLLL...LLLLLLLLLLLLLLLLLLLL..CCCCCCCCCCCCCCCCCCC..CCCCCCCCCCCCCCCCCCCC...',
    'LLLLLLLLLLLLLLLL....LLLLLLL...LLLLLLLLLLLLLLLLLLL...CCCCCCCCCCCCCCCCCCC..CCCCCCCCCCCCCCCCCCC....',
    'LLLLLLLLLLLLLLLL....LLLLLL.....LLLLLLLLLLLLLLLLLL....CCCCCCCCCCCCCCCCC....CCCCCCCCCCCCCCCCC.....',
    'LLLLLLLLLLLLLL......LLLLLL......LLLLLLLLLLLLLLL.......CCCCCCCCCCCCCC.......CCCCCCCCCCCCCC.......',
    '....................LLLLL.......................................................................',
    '...................LLLLLL.......................................................................',
    '.LLLLLLLLLLLLLLLLLLLLLLLL.......................................................................',
    '..LLLLLLLLLLLLLLLLLLLLLL........................................................................',
    '..LLLLLLLLLLLLLLLLLLLLL.........................................................................',
    '...LLLLLLLLLLLLLLLLLLL..........................................................................',
    '....LLLLLLLLLLLLLLLL............................................................................'
  ];
  var LYSCO_PX = { w: LYSCO_GRID[0].length, h: LYSCO_GRID.length };
  function lyscoDecal(two) {
    return function (hex, rand) {
      var w = LYSCO_PX.w, h = LYSCO_PX.h, orange = hexRgb(W().colours.lysLogoOrange), m = [];
      for (var y = 0; y < h; y++) for (var x = 0; x < w; x++) { var c = LYSCO_GRID[y][x]; m.push(c === '.' || rand() < 0.035 ? 0 : (two && c === 'C' ? 2 : 1)); }
      return { w: w, h: h, at: function (x, y) {
        var v = m[y * w + x]; if (!v) return null;
        var k = 0.9 + rand() * 0.1; return v === 2 ? [orange[0] * k, orange[1] * k, orange[2] * k] : k;
      } };
    };
  }
  DECAL.lysco = lyscoDecal(true);
  DECAL.lyscoMono = lyscoDecal(false);
  // 2026-11-21 (the Hydra, from Laurent's reference): a warning triangle with a lightning bolt (hex the triangle, the bolt near
  // black), small caution lettering, and a radiation mark (three blades round a dot). Drawn on a canvas, snapped to pixels.
  function canvasDecal(w, h, draw, rand, k) {
    var cv = document.createElement('canvas'); cv.width = w; cv.height = h;
    var g = cv.getContext('2d'); draw(g, w, h);
    var a = g.getImageData(0, 0, w, h).data;
    return { w: w, h: h, at: function (x, y) { var i = (y * w + x) * 4; if (a[i + 3] < 110 || rand() < 0.03) return null; return k ? k(a[i], a[i + 1], a[i + 2]) : 0.9 + rand() * 0.1; } };
  }
  DECAL.hazbolt = function (hex, rand) {
    return canvasDecal(24, 22, function (g, w, h) {
      g.fillStyle = '#fff'; g.beginPath(); g.moveTo(w / 2, 1); g.lineTo(w - 1, h - 1); g.lineTo(1, h - 1); g.closePath(); g.fill();
      g.fillStyle = '#000'; g.beginPath(); g.moveTo(13, 6); g.lineTo(8, 14); g.lineTo(12, 14); g.lineTo(10, 20); g.lineTo(16, 11); g.lineTo(12, 11); g.lineTo(14, 6); g.closePath(); g.fill();
    }, rand, function (r) { return r > 128 ? 0.92 + rand() * 0.08 : 0.06; });
  };
  // 2026-11-26 (Laurent, R1554): the biohazard mark on The Apple (a quest item): three ringed blades round a hub, cut through by a ring
  DECAL.biohazard = function (hex, rand) {
    return canvasDecal(64, 64, function (g) { // drawn on a 32 px grid, scaled x2 for a cleaner edge
      var c = 16, i, a; g.scale(2, 2);
      function each(fn) { for (i = 0; i < 3; i++) { a = -Math.PI / 2 + i * 2 * Math.PI / 3; fn(Math.cos(a), Math.sin(a)); } }
      g.fillStyle = '#fff'; g.strokeStyle = '#fff';
      each(function (x, y) { g.beginPath(); g.arc(c + x * 5.4, c + y * 5.4, 6.8, 0, 2 * Math.PI); g.fill(); });       // the blades
      g.globalCompositeOperation = 'destination-out';
      each(function (x, y) { g.beginPath(); g.arc(c + x * 7.6, c + y * 7.6, 4.6, 0, 2 * Math.PI); g.fill(); });       // their hollows
      g.beginPath(); g.arc(c, c, 2.2, 0, 2 * Math.PI); g.fill();                                                        // the hub
      g.globalCompositeOperation = 'source-over'; g.lineWidth = 1.6; g.beginPath(); g.arc(c, c, 7.0, 0, 2 * Math.PI); g.stroke(); // the ring
      g.globalCompositeOperation = 'destination-out'; g.lineWidth = 1.0;
      each(function (x, y) { g.beginPath(); g.arc(c + x * 7.6, c + y * 7.6, 4.6, 0, 2 * Math.PI); g.stroke(); });     // the ring cut where it crosses a hollow
      g.globalCompositeOperation = 'source-over';
    }, rand);
  };
  DECAL.caution = function (hex, rand) {
    return canvasDecal(96, 10, function (g, w, h) {
      g.fillStyle = '#fff'; g.textAlign = 'left'; g.textBaseline = 'alphabetic'; g.font = 'bold 9px "Helvetica Neue", Helvetica, Arial, sans-serif';
      g.fillText('CAUTION. DO NOT OPEN.', 1, h - 2);
    }, rand);
  };
  // 2026-11-28 (the Beluga, Laurent's pictures show stencilled words on the housing): its name, and LASER over the button
  DECAL.belugaName = function (hex, rand) {
    return canvasDecal(160, 32, function (g, w, h) {
      g.fillStyle = '#fff'; g.textAlign = 'center'; g.textBaseline = 'alphabetic'; g.font = 'bold 30px "DIN Condensed", "Arial Narrow", Arial, sans-serif';
      g.fillText('ORCA', w / 2, h - 4); // was BELUGA (renamed Orca 2026-11-28)
    }, rand);
  };
  DECAL.belugaLaser = function (hex, rand) {
    return canvasDecal(96, 20, function (g, w, h) {
      g.fillStyle = '#fff'; g.textAlign = 'center'; g.textBaseline = 'alphabetic'; g.font = 'bold 18px "Helvetica Neue", Helvetica, Arial, sans-serif';
      g.fillText('LASER', w / 2, h - 3);
    }, rand);
  };
  // 2026-11-29 (Laurent: "retexture the sides of the Pulse cannon", his dark sci-fi launcher picture): the Pulse Cannon H's side
  // markings, drawn 2 px a millimetre in several colours (CONFIG.weaponModels.colours pcStencil, pcSeam, pcFaint, pcLabel, pcLed,
  // sciRed): panel seams, a hex badge with the charge count, stencil lettering (the gun's own name, no brands), fine print as bars,
  // a label, a barcode, a warning triangle, screws, an LED. The canvas's left edge is the muzzle end (on the left side of the gun).
  function pcCol(n) { return '#' + ('000000' + W().colours[n].toString(16)).slice(-6); }
  function pcWorn(rand) { return function (r, g, b) { var k = 0.88 + rand() * 0.12; return [r * k, g * k, b * k]; }; }
  function pcFont(g, mm, cond) { g.font = 'bold ' + (mm * 2) + 'px ' + (cond ? '"DIN Condensed", "Arial Narrow", Arial, sans-serif' : '"Helvetica Neue", Helvetica, Arial, sans-serif'); }
  function pcScrew(g, x, y) { g.fillStyle = pcCol('pcFaint'); g.beginPath(); g.arc(x * 2, y * 2, 3.2, 0, 2 * Math.PI); g.fill(); g.fillStyle = pcCol('pcSeam'); g.fillRect(x * 2 - 2, y * 2 - 0.5, 4, 1); }
  function pcBars(g, x, y, w, rows, col, rand) { g.fillStyle = col; for (var r = 0; r < rows; r++) { var cx = x; while (cx < x + w) { var L = 3 + Math.floor(rand() * 9); if (cx + L > x + w) L = x + w - cx; g.fillRect(cx * 2, (y + r * 2.6) * 2, L * 2, 2); cx += L + 1.5; } } }
  function pcSeams(g, rects) { g.strokeStyle = pcCol('pcSeam'); g.lineWidth = 2; rects.forEach(function (r) { g.strokeRect(r[0] * 2 + 1, r[1] * 2 + 1, r[2] * 2 - 2, r[3] * 2 - 2); }); }
  function pcTriangle(g, x, y, s) {
    g.fillStyle = pcCol('pcStencil'); g.beginPath(); g.moveTo((x + s / 2) * 2, y * 2); g.lineTo((x + s) * 2, (y + s * 0.88) * 2); g.lineTo(x * 2, (y + s * 0.88) * 2); g.closePath(); g.fill();
    g.fillStyle = pcCol('pcSeam'); g.fillRect((x + s / 2) * 2 - 2, (y + s * 0.3) * 2, 4, s * 0.32 * 2); g.fillRect((x + s / 2) * 2 - 2, (y + s * 0.7) * 2, 4, 4);
  }
  DECAL.pcSideBox = function (hex, rand) { // 145 x 110 mm: the side box's face
    var R = rng(4517);
    return canvasDecal(290, 220, function (g) {
      pcSeams(g, [[2, 2, 102, 106], [104, 2, 39, 37], [104, 39, 39, 36], [104, 75, 39, 33]]);
      // hex badge with the charge count
      var cx = 22 * 2, cy = 22 * 2, r = 13 * 2; g.strokeStyle = pcCol('pcStencil'); g.lineWidth = 3.4; g.beginPath();
      for (var i = 0; i < 6; i++) { var a = Math.PI / 6 + i * Math.PI / 3; g[i ? 'lineTo' : 'moveTo'](cx + Math.cos(a) * r, cy + Math.sin(a) * r); } g.closePath(); g.stroke();
      g.fillStyle = pcCol('pcStencil'); g.textAlign = 'center'; g.textBaseline = 'middle'; pcFont(g, 15, true); g.fillText('5', cx, cy + 2);
      g.textAlign = 'left'; g.textBaseline = 'alphabetic'; pcFont(g, 4.2); g.fillText('PLASMA CHARGE', 40 * 2, 17 * 2); g.fillText('CAPACITY 5', 40 * 2, 23 * 2);
      g.fillRect(40 * 2, 26 * 2, 56 * 2, 2);
      pcBars(g, 8, 42, 58, 3, pcCol('pcFaint'), R);
      // the gun's name, big and worn
      g.fillStyle = pcCol('pcFaint'); pcFont(g, 17, true); g.fillText('PULSE CANNON', 6 * 2, 82 * 2, 94 * 2);
      g.fillStyle = pcCol('pcStencil'); g.fillRect(6 * 2, 87 * 2, 92 * 2, 2); pcFont(g, 3.6); g.fillText('KEEP CLEAR OF THE EMITTER', 6 * 2, 95 * 2);
      pcBars(g, 6, 99, 60, 2, pcCol('pcFaint'), R);
      // right column: a label, a barcode, a warning triangle and an LED
      g.fillStyle = pcCol('pcLabel'); g.fillRect(108 * 2, 8 * 2, 31 * 2, 15 * 2); pcBars(g, 110, 11, 27, 4, pcCol('pcSeam'), R);
      g.fillStyle = pcCol('pcStencil'); for (var bx = 108; bx < 138; ) { var bw = R() < 0.5 ? 0.6 : 1.2; g.fillRect(bx * 2, 45 * 2, Math.max(1, bw * 2), 14 * 2); bx += bw + 0.6 + R() * 0.8; }
      pcFont(g, 3.4); g.fillText('PC-H 0451', 108 * 2, 66 * 2);
      pcTriangle(g, 112, 81, 15);
      g.fillStyle = pcCol('pcLed'); g.fillRect(134 * 2, 99 * 2, 5, 5);
      [[5, 5], [100, 5], [5, 104], [100, 104], [140, 5], [140, 104]].forEach(function (p) { pcScrew(g, p[0], p[1]); });
    }, rand, pcWorn(rand));
  };
  DECAL.pcSideRear = function (hex, rand) { // 164 x 66 mm: the receiver's side between the side box and the stock
    var R = rng(9133);
    return canvasDecal(328, 132, function (g) {
      pcSeams(g, [[2, 2, 40, 62], [42, 2, 70, 30], [42, 32, 70, 32], [112, 2, 50, 62]]);
      g.fillStyle = pcCol('pcStencil');
      for (var i = 0; i < 3; i++) { var x = (9 + i * 8) * 2, y = 18 * 2; g.beginPath(); g.moveTo(x, y); g.lineTo(x + 10, y - 10); g.lineTo(x + 15, y - 10); g.lineTo(x + 5, y); g.lineTo(x + 15, y + 10); g.lineTo(x + 10, y + 10); g.closePath(); g.fill(); }
      pcFont(g, 3.4); g.fillText('CELL', 8 * 2, 34 * 2); pcBars(g, 8, 38, 28, 3, pcCol('pcFaint'), R);
      g.fillStyle = pcCol('pcLabel'); g.fillRect(48 * 2, 7 * 2, 42 * 2, 17 * 2); pcBars(g, 50, 10, 38, 5, pcCol('pcSeam'), R);
      g.fillStyle = pcCol('pcSeam'); for (i = 0; i < 6; i++) { g.save(); g.translate((56 + i * 8) * 2, 48 * 2); g.rotate(-0.5); g.fillRect(-2, -12, 4, 24); g.restore(); }
      g.fillStyle = pcCol('sciRed'); g.fillRect(118 * 2, 8 * 2, 14 * 2, 6 * 2); g.fillStyle = pcCol('pcStencil'); g.fillRect(120 * 2, 10.5 * 2, 10 * 2, 2);
      pcBars(g, 118, 20, 38, 3, pcCol('pcFaint'), R);
      pcFont(g, 3.4); g.fillStyle = pcCol('pcStencil'); g.fillText('SAFE', 118 * 2, 40 * 2); g.fillText('FIRE', 138 * 2, 40 * 2);
      g.fillStyle = pcCol('pcLed'); g.fillRect(152 * 2, 8 * 2, 5, 5);
      [[5, 5], [38, 5], [5, 61], [38, 61], [158, 5], [158, 61]].forEach(function (p) { pcScrew(g, p[0], p[1]); });
    }, rand, pcWorn(rand));
  };
  DECAL.radiation = function (hex, rand) {
    return canvasDecal(24, 24, function (g, w, h) {
      var c = w / 2; g.fillStyle = '#fff';
      for (var i = 0; i < 3; i++) { var a0 = -Math.PI / 2 + i * 2 * Math.PI / 3 - Math.PI / 6; g.beginPath(); g.moveTo(c, c); g.arc(c, c, 10.5, a0, a0 + Math.PI / 3); g.closePath(); g.fill(); }
      g.globalCompositeOperation = 'destination-out'; g.beginPath(); g.arc(c, c, 3.6, 0, 2 * Math.PI); g.fill();
      g.globalCompositeOperation = 'source-over'; g.beginPath(); g.arc(c, c, 2.2, 0, 2 * Math.PI); g.fill();
    }, rand);
  };
  function decalMaterial(name, hex, smooth) {
    var key = 'decal:' + name + hex + (smooth ? '~s' : '');
    if (matCache[key]) return matCache[key];
    var T = W().texture, rand = rng(T.seed * 977 + name.length * 31 + (hex & 0xffff)), d = DECAL[name](hex, rand), rgb = hexRgb(hex);
    var cv = document.createElement('canvas'); cv.width = d.w; cv.height = d.h;
    var g = cv.getContext('2d'), img = g.createImageData(d.w, d.h);
    for (var y = 0; y < d.h; y++) for (var x = 0; x < d.w; x++) {
      var k = d.at(x, y), i = (y * d.w + x) * 4; if (k === null) continue;
      var c = typeof k === 'number' ? [rgb[0] * k, rgb[1] * k, rgb[2] * k] : k; // a decal pixel may carry its own colour (the LysCo orange CO)
      img.data[i] = Math.min(255, c[0]); img.data[i + 1] = Math.min(255, c[1]); img.data[i + 2] = Math.min(255, c[2]); img.data[i + 3] = 255;
    }
    g.putImageData(img, 0, 0);
    var t = new THREE.CanvasTexture(cv);
    if (smooth) { t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.anisotropy = 8; } // 2026-11-23: props and containers (R1381)
    else { t.magFilter = THREE.NearestFilter; t.minFilter = THREE.NearestFilter; t.generateMipmaps = false; }
    var m = new THREE.MeshPhongMaterial({ map: t, alphaTest: 0.5, shininess: name === 'hand' ? 12 : 5, specular: 0x222222, vertexColors: true,
      polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
    m.userData.kind = 'decal:' + name; m.userData.canvas = cv;
    return (matCache[key] = m);
  }
  // A decal quad: w x h metres, facing +z before rot (keepUV keeps its 0-1 UVs)
  function decal(w, h) { var g = new THREE.PlaneGeometry(w, h).toNonIndexed(); g.userData.decal = true; return g; }
  function tex(canvas, smooth) {
    var t = new THREE.CanvasTexture(canvas);
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.magFilter = smooth ? THREE.LinearFilter : THREE.NearestFilter;
    t.minFilter = THREE.LinearMipmapLinearFilter; t.anisotropy = smooth ? 8 : 4;
    return t;
  }
  // smooth (2026-11-23, R1381: props, containers and surface items, never weapons): the same painter at twice the pixels
  // (CONFIG.propModels.smoothScale) over the same tile, smooth filtering, so the model no longer reads as a pixel grid
  function material(kind, hex, smooth) {
    if (kind.indexOf('decal:') === 0) return decalMaterial(kind.slice(6), hex, smooth);
    var key = kind + hex + (smooth ? '~s' : '');
    if (matCache[key]) return matCache[key];
    var T = W().texture, V = W().wear, sz = smooth ? T.size * ((CONFIG.propModels && CONFIG.propModels.smoothScale) || 2) : T.size, c = Tex(sz, hex, rng(T.seed * 131 + Object.keys(PAINT).indexOf(kind) * 977 + (hex & 0xffff)));
    PAINT[kind](c);
    var cv = c.out();
    var m = new THREE.MeshPhongMaterial({
      map: tex(cv.map, smooth), bumpMap: tex(cv.bump, true), bumpScale: V.bumpScale,
      specularMap: tex(cv.spec, smooth), specular: V.specular, shininess: ({ cloth: 8, glove: 8, bone: 14, rusty: 14, filthy: 12, scorch: 20, ember: 4, plastic: 26, mangled: 22, wood: 16, plasma: 4, winding: 50, synth: 18, porcelain: 70, bakelite: 48, coilwire: 60, glass: 90, rustbar: 10, bluebar: 30, wornbar: 24, anodized: 34 })[kind] || V.shininess,
      vertexColors: true
    });
    if (kind === 'glass') { m.transparent = true; m.opacity = W().glassOpacity || 0.3; m.depthWrite = false; m.specular = new THREE.Color(0xffffff); }
    if (kind === 'ember' || kind === 'plasma') { m.emissive = new THREE.Color(hex); m.emissiveMap = m.map; m.emissiveIntensity = W().emberGlow || 1; }
    if (!smooth) m.map.minFilter = THREE.NearestMipmapLinearFilter;
    else m.bumpMap.anisotropy = 8;
    m.userData.kind = kind; m.userData.hex = hex; m.userData.smooth = !!smooth; // hex: 2026-11-21, so a built model can be repainted (models/new-weapons.js)
    return (matCache[key] = m);
  }
  function canvases(kind, hex) { var T = W().texture, c = Tex(T.size, hex, rng(T.seed * 131 + Object.keys(PAINT).indexOf(kind) * 977 + (hex & 0xffff))); PAINT[kind](c); return c.out(); }

  // ---- Geometry ----
  function box(w, h, d, ch) {
    ch = Math.min(ch || 0, w / 2.5, h / 2.5, d / 2.5);
    if (!ch) return new THREE.BoxGeometry(w, h, d).toNonIndexed();
    var s = new THREE.Shape(); s.moveTo(-w / 2 + ch, -h / 2 + ch); s.lineTo(w / 2 - ch, -h / 2 + ch); s.lineTo(w / 2 - ch, h / 2 - ch); s.lineTo(-w / 2 + ch, h / 2 - ch);
    var g = new THREE.ExtrudeGeometry(s, { depth: d - 2 * ch, bevelEnabled: true, bevelThickness: ch, bevelSize: ch, bevelOffset: 0, bevelSegments: 1 });
    g.translate(0, 0, -(d - 2 * ch) / 2);
    return g.index ? g.toNonIndexed() : g;
  }
  // Side silhouette: points [z, y], counter-clockwise seen from +x (the right side). Extruded across x, centred.
  function profile(pts, width, ch) {
    ch = ch || 0;
    var s = new THREE.Shape(); // shape x = -z so the outline reads like a side view with forward to the left... then mapped back
    pts.forEach(function (p, i) { if (i) s.lineTo(p[0], p[1]); else s.moveTo(p[0], p[1]); });
    var g = new THREE.ExtrudeGeometry(s, { depth: width - 2 * ch, bevelEnabled: ch > 0, bevelThickness: ch, bevelSize: ch, bevelOffset: -ch, bevelSegments: 1 });
    g.translate(0, 0, -(width - 2 * ch) / 2);
    // shape (sx, sy, e) -> (x = e, y = sy, z = sx): swap x and z (a mirror), then fix the winding
    var pos = g.attributes.position, nor = g.attributes.normal;
    for (var i = 0; i < pos.count; i++) {
      var x = pos.getX(i), z = pos.getZ(i); pos.setXYZ(i, z, pos.getY(i), x);
      var nx = nor.getX(i), nz = nor.getZ(i); nor.setXYZ(i, nz, nor.getY(i), nx);
    }
    g = g.index ? g.toNonIndexed() : g; pos = g.attributes.position;
    for (i = 0; i < pos.count; i += 3) { // swapping two axes mirrors the mesh: swap two corners of every triangle
      var ax = pos.getX(i + 1), ay = pos.getY(i + 1), az = pos.getZ(i + 1);
      pos.setXYZ(i + 1, pos.getX(i + 2), pos.getY(i + 2), pos.getZ(i + 2)); pos.setXYZ(i + 2, ax, ay, az);
      var n = g.attributes.normal, bx = n.getX(i + 1), by = n.getY(i + 1), bz = n.getZ(i + 1);
      n.setXYZ(i + 1, n.getX(i + 2), n.getY(i + 2), n.getZ(i + 2)); n.setXYZ(i + 2, bx, by, bz);
    }
    return g;
  }
  // Cylinder along z (barrels, pins). rTop is the -z (front) end.
  function cyl(r, len, sides, rTop) {
    var g = new THREE.CylinderGeometry(rTop == null ? r : rTop, r, len, sides || 8, 1);
    g.rotateX(-Math.PI / 2);
    g = g.toNonIndexed(); g.userData.round = true;
    return g;
  }

  // UVs projected along the main axis of each face, in tiles (texelsPerMetre), plus edge-wear vertex colours
  function finish(g, round, edgeK, tpm) { // tpm: texels per metre (default the weapons'); containers use fewer
    var T = W().texture, k = (tpm || T.texelsPerMetre) / T.size, pos = g.attributes.position, nor, uv = [], col = [];
    g.computeVertexNormals(); nor = g.attributes.normal;
    var a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3(), fn = new THREE.Vector3();
    for (var i = 0; i < pos.count; i += 3) {
      a.fromBufferAttribute(pos, i); b.fromBufferAttribute(pos, i + 1); c.fromBufferAttribute(pos, i + 2);
      fn.subVectors(c, b).cross(b.clone().sub(a)).normalize();
      var ax = Math.abs(fn.x), ay = Math.abs(fn.y), az = Math.abs(fn.z), m = Math.max(ax, ay, az);
      var wear = !round && m < 0.97 ? edgeK : 1;
      for (var j = 0; j < 3; j++) {
        var p = [a, b, c][j];
        if (ax === m) uv.push(p.z * k, p.y * k); else if (ay === m) uv.push(p.z * k, p.x * k); else uv.push(p.x * k, p.y * k);
        col.push(wear, wear, wear);
      }
    }
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    return g;
  }
  function merge(geos) {
    var out = new THREE.BufferGeometry(), names = ['position', 'normal', 'uv', 'color'];
    names.forEach(function (nm) {
      var size = geos[0].attributes[nm].itemSize, total = 0, off = 0;
      geos.forEach(function (g) { total += g.attributes[nm].array.length; });
      var arr = new Float32Array(total);
      geos.forEach(function (g) { arr.set(g.attributes[nm].array, off); off += g.attributes[nm].array.length; });
      out.setAttribute(nm, new THREE.BufferAttribute(arr, size));
    });
    return out;
  }

  // ---- Builder: parts collected per pivot and material, merged on build ----
  function builder(bopts) { // bopts.texelsPerMetre: texture density for bigger things (containers, 2026-11-13)
    var tpm = bopts && bopts.texelsPerMetre, smooth = !!(bopts && bopts.smooth), edge = bopts && bopts.edge, pivots = { root: { parent: null, pos: [0, 0, 0] } }, order = ['root'], parts = [];
    var m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), one = new THREE.Vector3(1, 1, 1);
    return {
      pivot: function (name, parent, pos) { pivots[name] = { parent: parent || 'root', pos: pos || [0, 0, 0] }; order.push(name); },
      // pos and rot are in the pivot's space; rot is [x, y, z] radians; opts.scale [sx, sy, sz]
      add: function (pivot, kind, colour, geo, pos, rot, opts) {
        var round = !!geo.userData.round;
        var P = pivots[pivot].pos, p = pos || [0, 0, 0], r = rot || [0, 0, 0], s = (opts && opts.scale) || [1, 1, 1];
        q.setFromEuler(e.set(r[0], r[1], r[2]));
        m4.compose(new THREE.Vector3(p[0], p[1], p[2]), q, new THREE.Vector3(s[0], s[1], s[2]));
        geo.applyMatrix4(m4);
        if (s[0] * s[1] * s[2] < 0) { // mirrored: swap two corners so faces still point out
          var pa = geo.attributes.position;
          for (var i = 0; i < pa.count; i += 3) { var x = pa.getX(i + 1), y = pa.getY(i + 1), z = pa.getZ(i + 1); pa.setXYZ(i + 1, pa.getX(i + 2), pa.getY(i + 2), pa.getZ(i + 2)); pa.setXYZ(i + 2, x, y, z); }
        }
        // UVs from the weapon's own space so the texture runs across parts
        var world = geo.clone(), pp = P, par = pivots[pivot].parent;
        world.translate(pp[0], pp[1], pp[2]);
        while (par) { var Q = pivots[par].pos; world.translate(Q[0], Q[1], Q[2]); par = pivots[par].parent; }
        finish(world, round, opts && opts.noWear ? 1 : (edge || W().wear.edge), tpm);
        if (!geo.userData.decal) geo.setAttribute('uv', world.attributes.uv); geo.setAttribute('color', world.attributes.color); geo.computeVertexNormals();
        parts.push({ pivot: pivot, kind: kind, colour: colour, geo: geo });
      },
      build: function (name) {
        var groups = {}, root = new THREE.Group(); root.name = name || 'model';
        order.forEach(function (nm) {
          var g = nm === 'root' ? root : new THREE.Group(), pv = pivots[nm];
          if (nm !== 'root') { g.name = nm; g.position.fromArray(pv.pos); groups[pv.parent].add(g); }
          groups[nm] = g;
        });
        var bins = {};
        parts.forEach(function (p) { var k = p.pivot + '|' + p.kind + '|' + p.colour; (bins[k] = bins[k] || []).push(p); });
        Object.keys(bins).forEach(function (k) {
          var b = bins[k], hex = typeof b[0].colour === 'number' ? b[0].colour : W().colours[b[0].colour];
          var mesh = new THREE.Mesh(merge(b.map(function (p) { return p.geo; })), material(b[0].kind, hex, smooth));
          mesh.name = b[0].pivot + ':' + b[0].kind; groups[b[0].pivot].add(mesh);
        });
        root.userData.parts = groups;
        return root;
      }
    };
  }

  // The Plasma Charge model (2026-11-21, Laurent: "change the plasma charges' models (and their coloured variants) to match the
  // Canister you made" for the Plasma Welder look D, models/welder-d.js). Used by the item (item-models.js cellA) and by every
  // Plasma gun's magazine (plasmaCell). A dark grimy canister: two shell halves with a window each side showing the glowing core,
  // a grey label with stripes and warning marks, a steel clamp band and bottom rim, two black rubber straps, a flattened domed
  // top with four pipe stubs round a taller terminal stub.
  // c: the body's centre in the pivot's space; r, h: radius and body length (the dome and stubs stand above h); rot: [x, y, z]
  // tilt of its axis from straight up (the terminal end is +y). o.glow: the core's colour ('plasma' kind: a gun tints it with the
  // Charge loaded); o.band: the stripes and marks (the kind colour on the item's variants).
  function canister(b, pivot, c, r, h, rot, o) {
    o = o || {};
    var PI = Math.PI, W = 0.3, glow = o.glow || 'plasma', band = o.band || 'flareOrange', top = h / 2;
    var M = new THREE.Matrix4().compose(new THREE.Vector3(c[0], c[1], c[2]),
      new THREE.Quaternion().setFromEuler(new THREE.Euler(rot ? rot[0] : 0, rot ? rot[1] : 0, rot ? rot[2] : 0)), new THREE.Vector3(1, 1, 1));
    function rnd(g) { g = g.index ? g.toNonIndexed() : g; g.userData.round = true; return g; }
    function put(kind, col, g, opts) { g.applyMatrix4(M); b.add(pivot, kind, col, g, null, null, opts); }
    function up(g, y) { return g.rotateX(PI / 2).translate(0, y, 0); }               // a K.cyl (along z) stood up at height y
    function ring(rr, hh, y, segs) { return rnd(new THREE.CylinderGeometry(rr, rr, hh, segs, 1, true)).translate(0, y, 0); }
    function arc(rr, hh, y, t0, tl, segs) { return rnd(new THREE.CylinderGeometry(rr, rr, hh, segs, 1, true, t0, tl)).translate(0, y, 0); }
    function at(a, rr, y) { return [Math.sin(a) * rr, y, Math.cos(a) * rr]; }        // angle 0 = +z, PI/2 = +x
    put('plasma', glow, up(cyl(r * 0.94, h * 0.92, 8), 0), { noWear: true });          // the glowing core, seen through the windows
    [[PI / 2 + W, PI - 2 * W], [-PI / 2 + W, PI - 2 * W]].forEach(function (t) {
      put('paint', 'welderCan', arc(r, h, 0, t[0], t[1], 5));                            // shell halves, front and back
      put('paint', 'welderLabel', arc(r * 1.02, h * 0.3, -h * 0.02, t[0] + 0.05, t[1] - 0.1, 4)); // the label
    });
    put('paint', 'welderCan', rnd(new THREE.CircleGeometry(r, 10)).rotateX(PI / 2).translate(0, -top, 0)); // the bottom
    [[top - h * 0.1, h * 0.08, 'steel', 'steel'], [top - h * 0.235, h * 0.05, 'polymer', 'welderHose'],
     [top - h * 0.79, h * 0.05, 'polymer', 'welderHose'], [-top + h * 0.045, h * 0.09, 'steel', 'steel']].forEach(function (q) { // clamp band, straps, rim
      put(q[2], q[3], ring(r * 1.04, q[1], q[0], 12));
    });
    put('paint', 'welderCan', rnd(new THREE.SphereGeometry(r, 12, 3, 0, 2 * PI, 0, PI / 2)).scale(1, 0.42, 1).translate(0, top, 0)); // dome
    [-0.75 * PI, -0.25 * PI, 0.25 * PI, 0.75 * PI].forEach(function (a) {               // pipe stubs round the dome
      var p = at(a, r * 0.55, top + r * 0.3);
      put('steel', 'welderDark', up(cyl(r * 0.13, r * 0.35, 5), 0).translate(p[0], p[1], p[2]));
    });
    put('steel', 'steel', up(cyl(r * 0.15, r * 0.5, 6), top + r * 0.45));               // the terminal stub on top
    var sa = PI + 0.42, lt = top - h * 0.37;                                             // stripes, front left (where a player looks)
    for (var i = 0; i < 4; i++) {
      var sp = at(sa, r * 1.04, lt - i * h * 0.04);
      put('paint', band, box(r * 0.35, r * 0.06, r * 0.03).rotateY(sa).translate(sp[0], sp[1], sp[2]), { noWear: true });
    }
    [[PI + 0.95, 'hazbolt', -h * 0.02, 0.33], [0.85, 'radiation', -h * 0.02, 0.35]].forEach(function (m) { // warning marks
      var mp = at(m[0], r * 1.045, m[2]), g = decal(r * m[3], r * m[3]);
      put('decal:' + m[1], band, g.rotateY(m[0]).translate(mp[0], mp[1], mp[2]));
    });
  }
  // A Plasma gun's magazine: the Plasma Charge canister (above), its core tinted by the Charge loaded (weapons.js glowTint)
  function plasmaCell(b, pivot, c, r, h, rot) { canister(b, pivot, c, r, h, rot); }

  function tris(o) { var n = 0; o.traverse(function (m) { if (m.isMesh && m.visible) n += (m.geometry.index ? m.geometry.index.count : m.geometry.attributes.position.count) / 3; }); return Math.round(n); }
  function meshes(o) { var n = 0; o.traverse(function (m) { if (m.isMesh && m.visible) n++; }); return n; }

  return { lyscoAspect: LYSCO_PX.w / LYSCO_PX.h, material: material, decal: decal, decalMaterial: decalMaterial, canvases: canvases, kinds: Object.keys(PAINT), box: box, profile: profile, cyl: cyl, plasmaCell: plasmaCell, canister: canister, builder: builder, tris: tris, meshes: meshes };
})();
