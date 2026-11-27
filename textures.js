// Grungy metal textures painted in code (Round 30, R129 / R130): small canvases, crisp pixels,
// tileable, over the HL2 palette colours. Five kinds: wallPanel, floorPlate, grating, ceiling, crate.
// Textures.get(kind, baseHex) -> THREE.CanvasTexture (cached). Textures.boxUV(geometry, x, y, z) sets
// a box's UVs from world position so every surface has the same pixel size.
var Textures = (function () {
  var cache = {};

  function cfg() { return (CONFIG.look && CONFIG.look.texture) || { size: 64, metres: 2, seed: 7 }; }

  function rng(seed) { // mulberry32
    return function () {
      seed |= 0; seed = seed + 0x6D2B79F5 | 0;
      var t = Math.imul(seed ^ seed >>> 15, 1 | seed);
      t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
      return ((t ^ t >>> 14) >>> 0) / 4294967296;
    };
  }

  // A painter over an RGB float buffer that wraps at the edges (so everything tiles).
  function Canvas(n, baseHex, rand) {
    var r = (baseHex >> 16 & 255), g = (baseHex >> 8 & 255), b = (baseHex & 255);
    var px = new Float32Array(n * n * 3);
    for (var i = 0; i < n * n; i++) { px[i * 3] = r; px[i * 3 + 1] = g; px[i * 3 + 2] = b; }
    function idx(x, y) { x = ((x % n) + n) % n; y = ((y % n) + n) % n; return (y * n + x) * 3; }
    return {
      n: n, rand: rand, base: [r, g, b],
      mul: function (x, y, k) { var i = idx(x, y); px[i] *= k; px[i + 1] *= k; px[i + 2] *= k; },
      mix: function (x, y, rgb, a) { var i = idx(x, y); for (var c = 0; c < 3; c++) px[i + c] += (rgb[c] - px[i + c]) * a; },
      set: function (x, y, rgb) { var i = idx(x, y); px[i] = rgb[0]; px[i + 1] = rgb[1]; px[i + 2] = rgb[2]; },
      get: function (x, y) { var i = idx(x, y); return [px[i], px[i + 1], px[i + 2]]; },
      toCanvas: function () {
        var c = document.createElement('canvas'); c.width = c.height = n;
        var ctx = c.getContext('2d'), img = ctx.createImageData(n, n);
        for (var i = 0; i < n * n; i++) {
          for (var k = 0; k < 3; k++) img.data[i * 4 + k] = Math.max(0, Math.min(255, Math.round(px[i * 3 + k])));
          img.data[i * 4 + 3] = 255;
        }
        ctx.putImageData(img, 0, 0);
        return c;
      }
    };
  }

  // Tileable value noise: a cells x cells random grid, smoothly interpolated, wrapping.
  function noiseField(n, cells, rand) {
    var grid = [];
    for (var i = 0; i < cells * cells; i++) grid.push(rand());
    return function (x, y) {
      var fx = x / n * cells, fy = y / n * cells;
      var x0 = Math.floor(fx), y0 = Math.floor(fy), tx = fx - x0, ty = fy - y0;
      tx = tx * tx * (3 - 2 * tx); ty = ty * ty * (3 - 2 * ty);
      function at(a, b) { return grid[((b % cells + cells) % cells) * cells + ((a % cells + cells) % cells)]; }
      var top = at(x0, y0) + (at(x0 + 1, y0) - at(x0, y0)) * tx;
      var bot = at(x0, y0 + 1) + (at(x0 + 1, y0 + 1) - at(x0, y0 + 1)) * tx;
      return top + (bot - top) * ty;
    };
  }

  // Shared wear: pixel jitter, grime blotches, scratches.
  function grime(c, strength) {
    var n = c.n, big = noiseField(n, 4, c.rand), mid = noiseField(n, 8, c.rand);
    for (var y = 0; y < n; y++) for (var x = 0; x < n; x++) {
      var k = 1 + (c.rand() - 0.5) * 0.1;                              // per-pixel jitter
      k *= 1 - strength * Math.max(0, big(x, y) * 0.8 + mid(x, y) * 0.5 - 0.45); // dark grime blotches
      c.mul(x, y, k);
    }
  }
  function scratches(c, count, len) {
    for (var i = 0; i < count; i++) {
      var x = c.rand() * c.n, y = c.rand() * c.n, a = c.rand() * Math.PI, l = 3 + c.rand() * len;
      for (var s = 0; s < l; s++) c.mul(Math.round(x + Math.cos(a) * s), Math.round(y + Math.sin(a) * s), 1.22);
    }
  }
  var RUST = [92, 50, 24], RUST_DARK = [52, 30, 18];
  function rustStreak(c, x, y, len) {
    for (var s = 0; s < len; s++) {
      var a = 0.55 * (1 - s / len) * (0.7 + c.rand() * 0.3);
      c.mix(x, y + s, s < 2 ? RUST_DARK : RUST, a);
      if (c.rand() < 0.3) c.mix(x + (c.rand() < 0.5 ? -1 : 1), y + s, RUST, a * 0.5);
    }
  }
  function rivet(c, x, y) { c.mul(x, y, 1.35); c.mul(x + 1, y + 1, 0.55); c.mul(x + 1, y, 0.8); c.mul(x, y + 1, 0.8); }
  function seamV(c, x) { for (var y = 0; y < c.n; y++) { c.mul(x, y, 0.42); c.mul(x + 1, y, 1.18); } }
  function seamH(c, y) { for (var x = 0; x < c.n; x++) { c.mul(x, y, 0.42); c.mul(x, y + 1, 1.18); } }

  var painters = {
    // Wall: two 1 x 2 m panels, rivets, rust running down from some rivets, grime and scratches
    wallPanel: function (c) {
      var n = c.n, h = n / 2;
      grime(c, 0.5);
      seamV(c, 0); seamV(c, h); seamH(c, 0);
      for (var p = 0; p < 2; p++) {
        var x0 = p * h;
        [[3, 3], [h - 4, 3], [3, n - 4], [h - 4, n - 4], [3, h], [h - 4, h]].forEach(function (r) {
          rivet(c, x0 + r[0], r[1]);
          if (c.rand() < 0.4) rustStreak(c, x0 + r[0], r[1] + 2, 6 + Math.floor(c.rand() * 16));
        });
        // a stamped horizontal rib across each panel
        var ry = Math.floor(n * 0.36);
        for (var x = x0 + 6; x < x0 + h - 6; x++) { c.mul(x, ry, 1.15); c.mul(x, ry + 1, 0.7); }
      }
      scratches(c, 10, 7);
    },
    // Floor: tread plate (raised diagonal dashes), plate seams every metre, worn bright and grime dark
    floorPlate: function (c) {
      var n = c.n, h = n / 2;
      grime(c, 0.55);
      for (var ty = 0; ty < n; ty += 8) for (var tx = 0; tx < n; tx += 8) {
        var flip = ((tx + ty) / 8) % 2 === 0;
        for (var s = 0; s < 4; s++) {
          var x = tx + 2 + s, y = ty + (flip ? 2 + s : 5 - s);
          c.mul(x, y, 1.28); c.mul(x + 1, y + 1, 0.62);
        }
      }
      seamV(c, 0); seamV(c, h); seamH(c, 0); seamH(c, h);
      [[2, 2], [h - 3, 2], [2, h - 3], [h - 3, h - 3]].forEach(function (r) {
        rivet(c, r[0], r[1]); rivet(c, r[0] + h, r[1]); rivet(c, r[0], r[1] + h); rivet(c, r[0] + h, r[1] + h);
      });
      for (var i = 0; i < 6; i++) { // rust stains
        var rx = Math.floor(c.rand() * n), ry = Math.floor(c.rand() * n), rr = 2 + c.rand() * 3;
        for (var dy = -4; dy <= 4; dy++) for (var dx = -4; dx <= 4; dx++) {
          var d = Math.sqrt(dx * dx + dy * dy);
          if (d < rr && c.rand() < 0.8) c.mix(rx + dx, ry + dy, RUST, 0.35 * (1 - d / rr));
        }
      }
      scratches(c, 14, 9);
    },
    // Corridor floor: grating bars over a black void, a heavier frame every metre, rust specks
    grating: function (c) {
      var n = c.n, h = n / 2, base = c.base.slice();
      for (var y = 0; y < n; y++) for (var x = 0; x < n; x++) c.set(x, y, [base[0] * 0.16, base[1] * 0.16, base[2] * 0.16]);
      for (y = 0; y < n; y++) for (x = 0; x < n; x++) {
        var bar = (y % 6 < 2) || (x % 12 === 0) || (x % h < 2) || (y % h < 2);
        if (!bar) continue;
        var k = (y % 6 === 0 || y % h === 0) ? 1.25 : 0.85;
        if (x % h < 2 || y % h < 2) k *= 1.1;
        c.set(x, y, [base[0] * k, base[1] * k, base[2] * k]);
      }
      grime(c, 0.45);
      for (var i = 0; i < 40; i++) c.mix(Math.floor(c.rand() * n), Math.floor(c.rand() * n), RUST, 0.6);
    },
    // Ceiling: square panels, one vent grille, ribs, heavy grime
    ceiling: function (c) {
      var n = c.n, h = n / 2;
      grime(c, 0.6);
      seamV(c, 0); seamV(c, h); seamH(c, 0); seamH(c, h);
      for (var s = 0; s < 6; s++) for (var x = h + 6; x < n - 6; x++) { c.mul(x, h + 6 + s * 3, 0.3); c.mul(x, h + 7 + s * 3, 1.2); }
      for (var y = 2; y < h - 2; y += 4) for (x = 3; x < h - 3; x++) c.mul(x, y, 1.08);
      [[2, 2], [h - 3, 2], [2, h - 3], [h - 3, h - 3]].forEach(function (r) {
        rivet(c, r[0], r[1]); rivet(c, r[0] + h, r[1] + h);
      });
      for (var i = 0; i < 4; i++) rustStreak(c, Math.floor(c.rand() * n), Math.floor(c.rand() * n), 4 + Math.floor(c.rand() * 8));
    },
    // Crate / locker: painted metal, paint chipped to bare grey metal, stamped ribs, edge seams
    crate: function (c) {
      var n = c.n, chips = noiseField(n, 10, c.rand), BARE = [100, 101, 96];
      grime(c, 0.4);
      for (var y = 0; y < n; y++) for (var x = 0; x < n; x++) {
        var v = chips(x, y) + (c.rand() - 0.5) * 0.12;
        if (v > 0.78) c.mix(x, y, BARE, 0.8);
        else if (v > 0.75) c.mul(x, y, 0.65); // dark rim around each chip
      }
      for (y = 4; y < n; y += 16) for (x = 0; x < n; x++) { c.mul(x, y, 1.2); c.mul(x, y + 1, 1.05); c.mul(x, y + 3, 0.65); }
      seamV(c, 0); seamH(c, 0);
      for (var i = 0; i < 5; i++) rustStreak(c, Math.floor(c.rand() * n), Math.floor(c.rand() * n), 3 + Math.floor(c.rand() * 8));
      scratches(c, 18, 6);
    }
  };

  function canvas(kind, baseHex) {
    var C = cfg(), seed = C.seed * 1013 + Object.keys(painters).indexOf(kind) * 97 + (baseHex & 0xffff);
    var c = Canvas(C.size, baseHex, rng(seed));
    painters[kind](c);
    return c.toCanvas();
  }

  function get(kind, baseHex) {
    var key = kind + ':' + baseHex;
    if (cache[key]) return cache[key];
    var tex = new THREE.CanvasTexture(canvas(kind, baseHex));
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    tex.magFilter = THREE.NearestFilter;            // crisp pixels up close [R129]
    tex.minFilter = THREE.NearestMipmapLinearFilter; // no shimmer far away
    tex.anisotropy = 4;
    cache[key] = tex;
    return tex;
  }

  // World-position UVs for a box mesh at (px, py, pz) (not rotated): 1 texture per CONFIG.look.texture.metres.
  function boxUV(geo, px, py, pz) {
    var m = cfg().metres, pos = geo.attributes.position, nor = geo.attributes.normal, uv = geo.attributes.uv;
    for (var i = 0; i < pos.count; i++) {
      var x = pos.getX(i) + px, y = pos.getY(i) + py, z = pos.getZ(i) + pz;
      var nx = Math.abs(nor.getX(i)), ny = Math.abs(nor.getY(i));
      if (nx > 0.5) uv.setXY(i, z / m, y / m);
      else if (ny > 0.5) uv.setXY(i, x / m, z / m);
      else uv.setXY(i, x / m, y / m);
    }
    uv.needsUpdate = true;
  }

  return { get: get, canvas: canvas, boxUV: boxUV, kinds: Object.keys(painters) };
})();
