// 2026-11-23 (Laurent: "rework the textures for each sector so that they read as more believable and less minecraft/roblox,
// make the sector types look distinct from one another, keep the variations, keep the textures for specific rooms such as
// the shower and kitchen"). The Sector skins' second painter: real-scale surfaces instead of crisp 32 px per metre blocks.
//   - 64 px per metre (CONFIG.look.sectorSkins.paint.ppm), smooth filtering, a 4 m repeat on walls, floors and ceilings,
//     so a pattern no longer repeats every 2 m and nothing reads as a pixel grid
//   - light comes from the bump map, not painted highlights; dirt sits in the cavities (seams, grooves, round bolts)
//   - every Sector has its own material language (paint, powder-coated armour, corrugated sheet, gloss composite,
//     machinery with pipe runs, rounded modules, upholstery); the variations inside a Sector keep the Sector's language
// SkinPaint.paint(skin, surface, opts) -> { map, bump, spec, emit } canvases. Painters are named by `p` in the skin data.
var SkinPaint = (function () {
  var BARE = [134, 136, 132], RUST = [110, 58, 26], RUSTD = [60, 34, 18], DIRT = [34, 29, 22], WATER = [104, 84, 52], MOULD = [34, 40, 26], LIME = [196, 192, 176];

  function hexRgb(h) { return [h >> 16 & 255, h >> 8 & 255, h & 255]; }
  function rng(seed) {
    return function () {
      seed |= 0; seed = seed + 0x6D2B79F5 | 0;
      var t = Math.imul(seed ^ seed >>> 15, 1 | seed);
      t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
      return ((t ^ t >>> 14) >>> 0) / 4294967296;
    };
  }
  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
  function sstep(a, b, v) { v = clamp((v - a) / (b - a), 0, 1); return v * v * (3 - 2 * v); }

  // ---- the canvas: colour (C, 0..255), height (H, 0..1, 0.5 flat), shine (S), edge nearness (G, for paint chips), glow (E) ----
  function Cv(wm, hm, ppm, hex, rand) {
    var w = Math.max(4, Math.round(wm * ppm)), h = Math.max(4, Math.round(hm * ppm)), N = w * h, b = hexRgb(hex);
    var c = { w: w, h: h, N: N, ppm: ppm, wm: wm, hm: hm, rand: rand, base: b,
      C: new Float32Array(N * 3), H: new Float32Array(N), S: new Float32Array(N), G: new Float32Array(N), E: null };
    for (var i = 0; i < N; i++) { c.C[i * 3] = b[0]; c.C[i * 3 + 1] = b[1]; c.C[i * 3 + 2] = b[2]; c.H[i] = 0.5; c.S[i] = 0.3; }
    return c;
  }
  function I(c, x, y) { x = Math.floor(x); y = Math.floor(y); x = ((x % c.w) + c.w) % c.w; y = ((y % c.h) + c.h) % c.h; return y * c.w + x; }
  function px(c, m) { return Math.round(m * c.ppm); }
  function row(c, m) { return c.h - Math.round(m * c.ppm); } // canvas row at m above the floor (walls) / the bottom edge
  function mul(c, i, k) { c.C[i * 3] *= k; c.C[i * 3 + 1] *= k; c.C[i * 3 + 2] *= k; }
  function mix(c, i, rgb, a) { if (a <= 0) return; if (a > 1) a = 1; for (var k = 0; k < 3; k++) c.C[i * 3 + k] += (rgb[k] - c.C[i * 3 + k]) * a; }
  function setC(c, i, rgb) { c.C[i * 3] = rgb[0]; c.C[i * 3 + 1] = rgb[1]; c.C[i * 3 + 2] = rgb[2]; }
  function glow(c, i, rgb, a) { if (!c.E) c.E = new Float32Array(c.N * 3); c.E[i * 3] = rgb[0] * a; c.E[i * 3 + 1] = rgb[1] * a; c.E[i * 3 + 2] = rgb[2] * a; mix(c, i, rgb, 0.75); }
  function fillS(c, v) { c.S.fill(v); }
  function rgbOf(v, fb) { return v == null ? fb : (typeof v === 'number' ? hexRgb(v) : v); }

  // Tileable value noise, feature size sx by sy m, oct octaves; values about 0..1
  function noise(c, sx, sy, oct) {
    var out = new Float32Array(c.N), tot = 0, a = 1, w = c.w, h = c.h;
    var cx = clamp(Math.round(c.wm / sx), 1, w), cy = clamp(Math.round(c.hm / sy), 1, h);
    for (var o = 0; o < (oct || 1); o++) {
      var g = new Float32Array(cx * cy), i, x, y;
      for (i = 0; i < g.length; i++) g[i] = c.rand();
      var X0 = new Int32Array(w), X1 = new Int32Array(w), TX = new Float32Array(w);
      for (x = 0; x < w; x++) { var fx = (x + 0.5) / w * cx, x0 = Math.floor(fx), t = fx - x0; X0[x] = x0 % cx; X1[x] = (x0 + 1) % cx; TX[x] = t * t * (3 - 2 * t); }
      for (y = 0; y < h; y++) {
        var fy = (y + 0.5) / h * cy, y0 = Math.floor(fy), ty = fy - y0; ty = ty * ty * (3 - 2 * ty);
        var r0 = (y0 % cy) * cx, r1 = ((y0 + 1) % cy) * cx, base = y * w;
        for (x = 0; x < w; x++) {
          var a0 = g[r0 + X0[x]], a1 = g[r0 + X1[x]], b0 = g[r1 + X0[x]], b1 = g[r1 + X1[x]], tx = TX[x];
          var top = a0 + (a1 - a0) * tx, bot = b0 + (b1 - b0) * tx;
          out[base + x] += a * (top + (bot - top) * ty);
        }
      }
      tot += a; a *= 0.5; cx = Math.min(cx * 2, w); cy = Math.min(cy * 2, h);
    }
    for (var k = 0; k < c.N; k++) out[k] /= tot;
    return out;
  }
  // Wrapping box blur (separable), radius r px
  function blur(c, src, r) {
    var w = c.w, h = c.h, tmp = new Float32Array(c.N), out = new Float32Array(c.N), d = 2 * r + 1, x, y, s;
    for (y = 0; y < h; y++) { var b = y * w; s = 0; for (x = -r; x <= r; x++) s += src[b + ((x % w) + w) % w];
      for (x = 0; x < w; x++) { tmp[b + x] = s / d; s += src[b + (x + r + 1) % w] - src[b + ((x - r) % w + w) % w]; } }
    for (x = 0; x < w; x++) { s = 0; for (y = -r; y <= r; y++) s += tmp[(((y % h) + h) % h) * w + x];
      for (y = 0; y < h; y++) { out[y * w + x] = s / d; s += tmp[((y + r + 1) % h) * w + x] - tmp[(((y - r) % h + h) % h) * w + x]; } }
    return out;
  }

  // ---- shapes ----
  // A panel x0, y0, pw, ph (px): a groove `seam` px wide, a rounded bevel `bevel` px, corner radius r px; heights groove / face.
  // Marks G (edge nearness) for chips. o.col paints the face; o.seamDark darkens the groove a little (the rest is cavity dirt).
  function panel(c, x0, y0, pw, ph, o) {
    o = o || {};
    var seam = o.seam == null ? 1.2 : o.seam, bev = o.bevel == null ? 2 : o.bevel, r = o.r || 0, face = o.face == null ? 0.62 : o.face,
      gr = o.groove == null ? 0.15 : o.groove, col = o.col ? rgbOf(o.col) : null, ew = o.edge || 5, sd = o.seamDark == null ? 0.7 : o.seamDark, sh = o.shine;
    for (var yy = 0; yy < ph; yy++) for (var xx = 0; xx < pw; xx++) {
      var lx = xx + 0.5, ly = yy + 0.5, dx = Math.min(lx, pw - lx), dy = Math.min(ly, ph - ly), d;
      if (r > 0 && dx < r && dy < r) d = r - Math.hypot(r - dx, r - dy); else d = Math.min(dx, dy);
      var i = I(c, x0 + xx, y0 + yy);
      if (d < seam) { c.H[i] = gr; mul(c, i, sd); c.S[i] *= 0.6; continue; }
      if (col) setC(c, i, col);
      if (sh != null) c.S[i] = sh;
      c.H[i] = d < seam + bev ? gr + (face - gr) * sstep(0, 1, (d - seam) / bev) : face;
      var e = 1 - clamp((d - seam) / ew, 0, 1); if (e > c.G[i]) c.G[i] = e;
    }
  }
  // A grid of panels: columns cw px wide, rows between the cut heights (m above the bottom); fn(x0, y0, w, h, col, row)
  function grid(c, cw, cuts, fn) {
    var cols = Math.max(1, Math.round(c.w / cw)), W = c.w / cols;
    for (var r = 0; r < cuts.length - 1; r++) {
      var yTop = row(c, cuts[r + 1]), yBot = row(c, cuts[r]);
      for (var k = 0; k < cols; k++) fn(Math.round(k * W), yTop, Math.round((k + 1) * W) - Math.round(k * W), yBot - yTop, k, r);
    }
  }
  function cutsFor(c, o, surf) { // horizontal joints: the skin's list, else one row the full height (lower panels: always one row)
    if (surf !== 'lower' && o.cuts) return [0].concat(o.cuts.filter(function (v) { return v > 0 && v < c.hm; })).concat([c.hm]);
    return [0, c.hm];
  }
  // A round bolt or rivet head at x, y (px), radius r px
  function bolt(c, x, y, r, o) {
    o = o || {}; r = r * c.ppm / 64; // sizes are given at 64 px a metre
    var R = Math.ceil(r + 2), col = o.col ? rgbOf(o.col) : null, hex = o.hex;
    for (var dy = -R; dy <= R; dy++) for (var dx = -R; dx <= R; dx++) {
      var d = hex ? Math.max(Math.abs(dx) * 0.866 + Math.abs(dy) * 0.5, Math.abs(dy)) / r : Math.hypot(dx, dy) / r, i = I(c, x + dx, y + dy);
      if (d <= 1) { c.H[i] = Math.max(c.H[i], (o.base || 0.62) + (hex ? 0.22 : 0.28 * Math.sqrt(1 - d * d))); c.S[i] = 0.5; if (col) mix(c, i, col, 0.8); c.G[i] = Math.max(c.G[i], 0.55); }
      else if (d < 1.4) { mul(c, i, 0.86); }
    }
  }
  function boltsAround(c, x0, y0, w, h, inset, step, r, o) {
    var nx = Math.max(1, Math.round((w - 2 * inset) / step)), ny = Math.max(1, Math.round((h - 2 * inset) / step)), k;
    for (k = 0; k <= nx; k++) { var x = x0 + inset + (w - 2 * inset) * k / nx; bolt(c, x, y0 + inset, r, o); bolt(c, x, y0 + h - inset, r, o); }
    for (k = 1; k < ny; k++) { var y = y0 + inset + (h - 2 * inset) * k / ny; bolt(c, x0 + inset, y, r, o); bolt(c, x0 + w - inset, y, r, o); }
  }
  // A horizontal painted stripe from m above the bottom, h m high (flat paint, slightly glossier)
  function stripe(c, b) {
    if (!b) return;
    var col = rgbOf(b.c), y0 = row(c, b.at + b.h), y1 = row(c, b.at);
    for (var y = y0; y < y1; y++) for (var x = 0; x < c.w; x++) { var i = I(c, x, y); mix(c, i, col, 0.94); c.S[i] = Math.max(c.S[i], 0.3); if (b.glow) { glow(c, i, col, b.glow); c.H[i] = 0.46; } }
  } // 2026-11-23 (HUB): b.glow 0..1 = a lit strip (the HUB's red wall strips)
  // A horizontal pipe or conduit run centred at m above the bottom, d m across, with clamps every `clamp` m
  function pipe(c, p) {
    var col = rgbOf(p.c, [74, 76, 78]), cy = c.h - p.at * c.ppm, R = p.d * c.ppm / 2, step = px(c, p.clamp || 1);
    for (var y = Math.floor(cy - R - 2); y <= Math.ceil(cy + R + 2); y++) for (var x = 0; x < c.w; x++) {
      var t = (y + 0.5 - cy) / R, i = I(c, x, y);
      if (Math.abs(t) <= 1) {
        var k = Math.sqrt(1 - t * t); setC(c, i, col); mul(c, i, 0.7 + 0.45 * k - 0.15 * t); c.H[i] = 0.62 + 0.36 * k; c.S[i] = 0.35 + 0.3 * k; c.G[i] = Math.max(c.G[i], 0.6 * (1 - k));
        if (step && (x % step) < Math.max(2, R * 0.6)) { mul(c, i, 0.8); c.H[i] = Math.min(1, c.H[i] + 0.06); }
      } else if (t > 1 && t < 1 + 3 / R) mul(c, i, 0.7); // its shadow on the wall below
    }
  }
  // Recessed light fixture in a rect (px): dark housing rim, diffuser bright in the middle; kind 'diffuser' | 'louvre' | 'cage' | 'ring'
  function fixture(c, x0, y0, w, h, lt, kind) {
    var col = rgbOf(lt.c), a = lt.a == null ? 0.45 : lt.a, rim = 2;
    for (var yy = 0; yy < h; yy++) for (var xx = 0; xx < w; xx++) {
      var i = I(c, x0 + xx, y0 + yy), d = Math.min(xx, yy, w - 1 - xx, h - 1 - yy);
      if (d < rim) { setC(c, i, [40, 42, 44]); c.H[i] = 0.42; c.S[i] = 0.5; continue; }
      var u = (xx + 0.5) / w - 0.5, v = (yy + 0.5) / h - 0.5, fall = 1 - 0.45 * Math.min(1, Math.hypot(u * 1.4, v * 1.4) * 1.6);
      if (kind === 'louvre' && (xx % 6) < 1) { mul(c, i, 0.5); c.H[i] = 0.55; glow(c, i, col, a * 0.35); continue; }
      if (kind === 'cage' && ((xx % 5) === 0 || (yy % 5) === 0)) { setC(c, i, [70, 72, 72]); c.H[i] = 0.75; c.S[i] = 0.6; c.E && (c.E[i * 3] = c.E[i * 3 + 1] = c.E[i * 3 + 2] = 0); continue; }
      c.H[i] = 0.46; c.S[i] = 0.7; glow(c, i, col, a * fall);
    }
  }
  function ringLight(c, cx, cy, r0, r1, lt) {
    var col = rgbOf(lt.c), a = lt.a == null ? 0.45 : lt.a, R = Math.ceil(r1 + 2);
    for (var dy = -R; dy <= R; dy++) for (var dx = -R; dx <= R; dx++) {
      var d = Math.hypot(dx + 0.5, dy + 0.5), i = I(c, cx + dx, cy + dy);
      if (d >= r0 && d <= r1) { var m = 1 - Math.abs(d - (r0 + r1) / 2) / ((r1 - r0) / 2 + 0.5); glow(c, i, col, a * (0.55 + 0.45 * m)); c.H[i] = 0.46; }
      else if (d > r1 && d < r1 + 2 || d < r0 && d > r0 - 2) { setC(c, i, [44, 46, 48]); c.H[i] = 0.42; }
    }
  }
  // Small wall lights: slit (vertical, in a panel), dots (two status lamps), bar (a horizontal strip)
  function wallLights(c, lt, x0, y0, w, h) {
    if (!lt) return;
    var cx = x0 + Math.round(w / 2);
    if (lt.kind === 'slit') fixture(c, cx - 3, y0 + Math.round(h * 0.18), 6, Math.round(Math.min(h * 0.5, c.ppm * 0.9)), lt, 'diffuser');
    else if (lt.kind === 'dots') { var y = y0 + Math.round(h * 0.2); [x0 + 10, x0 + 20].forEach(function (x) { fixture(c, x, y, 6, 6, lt, 'diffuser'); }); }
    else fixture(c, x0 + Math.round(w * 0.2), y0 + Math.round(h * 0.12), Math.round(w * 0.6), 6, lt, 'diffuser');
  }

  // ---- materials: how a surface takes light, grain and wear ----
  // spec: base shine; grain: fine colour grain; gh: fine height grain (orange peel, weave, pebble); aniso: brushed (m along x);
  // chips: paint chips to bare metal at edges; tone: large blotchy colour shift; cav: dirt in cavities
  var MAT = {
    paint:    { spec: 0.16, grain: 0.025, gh: 0.025, gs: 0.03, chips: 0.6, tone: 0.06, cav: 0.9 },
    powder:   { spec: 0.32, grain: 0.03, gh: 0.03, gs: 0.03, chips: 1, tone: 0.05, cav: 1 },
    steel:    { spec: 0.5, grain: 0.07, gh: 0.02, aniso: 0.5, chips: 0, tone: 0.09, cav: 1.1, rusty: 0.4 },
    sheet:    { spec: 0.22, grain: 0.04, gh: 0.03, gs: 0.05, chips: 1.2, tone: 0.1, cav: 1.2, rusty: 1 },
    gloss:    { spec: 0.78, grain: 0.012, gh: 0.008, gs: 0.06, chips: 0, tone: 0.025, cav: 0.6 },
    ceramic:  { spec: 0.85, grain: 0.015, gh: 0.01, gs: 0.03, chips: 0, tone: 0.03, cav: 0.9 },
    concrete: { spec: 0.08, grain: 0.07, gh: 0.08, gs: 0.03, chips: 0, tone: 0.11, cav: 0.9 },
    carpet:   { spec: 0.03, grain: 0.09, gh: 0.12, gs: 0.012, chips: 0, tone: 0.05, cav: 0.5 },
    fabric:   { spec: 0.05, grain: 0.05, gh: 0.06, gs: 0.012, chips: 0, tone: 0.06, cav: 0.7 },
    leather:  { spec: 0.34, grain: 0.03, gh: 0.05, gs: 0.02, chips: 0, tone: 0.07, cav: 1 },
    rubber:   { spec: 0.2, grain: 0.03, gh: 0.03, gs: 0.04, chips: 0, tone: 0.05, cav: 0.8 },
    vinyl:    { spec: 0.55, grain: 0.02, gh: 0.01, gs: 0.05, chips: 0, tone: 0.05, cav: 0.6 },
    acoustic: { spec: 0.05, grain: 0.06, gh: 0.1, gs: 0.02, chips: 0, tone: 0.05, cav: 0.6 }
  };

  // ---- wall and lower painters (canvas: wm wide, hm high; rows counted from the floor) ----
  var WALL = {
    // Admin: painted wall board. Vertical joints only, fine orange-peel paint, scuffs, water stains, peeling.
    board: function (c, o, x) {
      fillS(c, MAT.paint.spec);
      grid(c, px(c, o.w || 1.333), cutsFor(c, o, x.surf), function (x0, y0, w, h) { panel(c, x0, y0, w, h, { seam: 1, bevel: 1.2, face: 0.56, groove: 0.38, edge: 4, seamDark: 0.8 }); });
      if (x.surf === 'lower') kick(c, o);
      stripe(c, o.band);
      if (x.surf === 'wall') waterStains(c, 1 + Math.round(x.wear * 3));
      scuffs(c, 4 + Math.round(x.wear * 8), x.surf === 'lower' ? [0.15, 0.9] : [1.3, 1.9]);
    },
    // Admin: perforated acoustic panels in a painted frame
    acoustic: function (c, o, x) {
      fillS(c, MAT.acoustic.spec);
      var frame = rgbOf(o.frame, c.base), pitch = Math.max(3, Math.round(c.ppm * 0.05));
      grid(c, px(c, o.w || 0.667), cutsFor(c, o, x.surf), function (x0, y0, w, h) {
        panel(c, x0, y0, w, h, { seam: 1, bevel: 1, face: 0.5, groove: 0.3, col: frame, shine: 0.2 });
        var m = Math.round(c.ppm * 0.06);
        panel(c, x0 + m, y0 + m, w - 2 * m, h - 2 * m, { seam: 1, bevel: 2, r: 3, face: 0.6, groove: 0.35, col: c.base, seamDark: 0.85, shine: 0.05 });
        for (var yy = y0 + m + 4; yy < y0 + h - m - 3; yy += pitch) for (var xx = x0 + m + 4; xx < x0 + w - m - 3; xx += pitch) { var i = I(c, xx, yy); mul(c, i, 0.35); c.H[i] = 0.35; }
      });
      stripe(c, o.band);
      if (x.surf === 'wall') waterStains(c, 1 + Math.round(x.wear * 2));
    },
    // Admin: cast concrete panels with form-tie holes, a pour line and air pockets
    concrete: function (c, o, x) {
      fillS(c, MAT.concrete.spec);
      var big = noise(c, 0.6, 0.6, 3);
      for (var i = 0; i < c.N; i++) { mul(c, i, 0.9 + big[i] * 0.16); }
      grid(c, px(c, o.w || 1.333), cutsFor(c, o.cuts ? o : { cuts: [2.4] }, x.surf), function (x0, y0, w, h) {
        panel(c, x0, y0, w, h, { seam: 1.4, bevel: 1, face: 0.55, groove: 0.3, seamDark: 0.75 });
        var tx = [0.22, 0.78], ty = [0.25, 0.75];
        tx.forEach(function (fx) { ty.forEach(function (fy) { var cx = x0 + Math.round(w * fx), cy = y0 + Math.round(h * fy);
          for (var dy = -3; dy <= 3; dy++) for (var dx = -3; dx <= 3; dx++) { var d = Math.hypot(dx, dy), k = I(c, cx + dx, cy + dy); if (d < 2.2) { mul(c, k, 0.45); c.H[k] = 0.25; } else if (d < 3.2) { mul(c, k, 0.9); c.H[k] = 0.5; } } }); });
      });
      for (var p = 0; p < 140; p++) { var ax = Math.floor(c.rand() * c.w), ay = Math.floor(c.rand() * c.h), k2 = I(c, ax, ay); mul(c, k2, 0.62); c.H[k2] = 0.3; if (c.rand() < 0.5) { k2 = I(c, ax + 1, ay); mul(c, k2, 0.8); c.H[k2] = 0.4; } }
      var pour = row(c, 2.9); for (var xx = 0; xx < c.w; xx++) { var j = I(c, xx, pour + Math.round(Math.sin(xx * 0.05) * 1.5)); mul(c, j, 0.88); c.H[j] -= 0.05; }
      stripe(c, o.band);
      if (x.surf === 'wall') waterStains(c, 2 + Math.round(x.wear * 2));
    },
    // Security: powder-coated armour plates, heavy chamfers, hex bolts round the edge, a recessed coloured inset
    armour: function (c, o, x) {
      fillS(c, MAT.powder.spec);
      var lower = x.surf === 'lower';
      grid(c, px(c, o.w || 2), cutsFor(c, o.cuts ? o : { cuts: [1.2, 2.8] }, x.surf), function (x0, y0, w, h, k, r) {
        panel(c, x0, y0, w, h, { seam: 1.5, bevel: 4, face: 0.66, groove: 0.1, edge: 7 });
        boltsAround(c, x0, y0, w, h, Math.round(c.ppm * 0.07), Math.round(c.ppm * 0.3), 2.2, { hex: true });
        if (o.inset && !lower && h > c.ppm * 0.9) { var m = Math.round(c.ppm * 0.22); panel(c, x0 + m, y0 + m, w - 2 * m, h - 2 * m, { seam: 1, bevel: 3, face: 0.5, groove: 0.3, col: o.inset, edge: 6 }); }
        if (!lower) wallLights(c, o.lights, x0, y0, w, h);
      });
      if (lower && o.checker) checker(c, { at: 0, h: c.hm });
      stripe(c, o.band);
      (o.pipes || []).forEach(function (p) { pipe(c, p); });
    },
    // Security / Engineering: plates stiffened by vertical ribs every `step` m
    stiffeners: function (c, o, x) {
      fillS(c, MAT.powder.spec);
      grid(c, px(c, 2), cutsFor(c, o.cuts ? o : { cuts: [2.6] }, x.surf), function (x0, y0, w, h) { panel(c, x0, y0, w, h, { seam: 1.5, bevel: 2, face: 0.55, groove: 0.12 }); });
      var step = px(c, o.step || 0.5), rw = Math.round(c.ppm * 0.07);
      for (var x0 = Math.round(step / 2); x0 < c.w; x0 += step) for (var y = 0; y < c.h; y++) for (var dx = 0; dx < rw; dx++) {
        var t = (dx + 0.5) / rw * 2 - 1, k = Math.sqrt(1 - t * t), i = I(c, x0 + dx, y);
        mul(c, i, 0.85 + 0.25 * k); c.H[i] = 0.6 + 0.35 * k; c.S[i] = 0.3 + 0.25 * k; c.G[i] = Math.max(c.G[i], 1 - k);
      }
      if (x.surf !== 'lower' && o.lights) for (var p = 0; p < c.w; p += step * 2) wallLights(c, o.lights, p + Math.round(step / 2) - 12, row(c, 2.5), 24 + rw, px(c, 1));
      stripe(c, o.band);
      (o.pipes || []).forEach(function (p2) { pipe(c, p2); });
    },
    // Bulkhead columns (I-beams) every `every` m over an infill (o.infill: 'plates' | 'corrugated' | 'modular')
    columns: function (c, o, x) {
      var inf = o.infill || 'plates';
      if (inf === 'corrugated') WALL.corrugated(c, Object.assign({}, o, { lights: null, pipes: null }), x);
      else if (inf === 'modular') WALL.modular(c, Object.assign({}, o, { lights: null, band: null }), x);
      else { fillS(c, MAT.powder.spec); grid(c, px(c, 1), cutsFor(c, o.cuts ? o : { cuts: [1.4, 2.8] }, x.surf), function (x0, y0, w, h) { panel(c, x0, y0, w, h, { seam: 1.2, bevel: 2, face: 0.6, groove: 0.15 }); boltsAround(c, x0, y0, w, h, 5, Math.round(c.ppm * 0.5), 1.6); }); }
      var col = rgbOf(o.col, c.base), every = px(c, o.every || 2), cw = Math.round(c.ppm * (o.colW || 0.26)), fl = Math.round(cw * 0.22);
      for (var cx = 0; cx < c.w; cx += every) {
        for (var y = 0; y < c.h; y++) for (var dx = -Math.floor(cw / 2); dx < Math.ceil(cw / 2); dx++) {
          var i = I(c, cx + dx, y), e = Math.min(dx + cw / 2, cw / 2 - dx - 1), flange = e < fl;
          setC(c, i, col); c.S[i] = 0.35;
          if (flange) { c.H[i] = 0.92 - (e < 1.5 ? 0.25 * (1.5 - e) : 0); c.G[i] = Math.max(c.G[i], 1 - e / fl); }
          else { c.H[i] = 0.7; mul(c, i, 0.82); }
        }
        if (x.surf !== 'lower') {
          for (var by = row(c, 3.6); by < row(c, 1.3); by += Math.round(c.ppm * 0.35)) { bolt(c, cx - Math.floor(cw / 2) + 3, by, 1.6, { hex: true, base: 0.85 }); bolt(c, cx + Math.ceil(cw / 2) - 4, by, 1.6, { hex: true, base: 0.85 }); }
          if (o.lights) wallLights(c, o.lights, cx - Math.floor(cw / 2), row(c, 2.6), cw, px(c, 1.2));
        }
      }
      stripe(c, o.band);
      (o.pipes || []).forEach(function (p) { pipe(c, p); });
    },
    // Brig: round bars in front of the dark of a cell, flat crossbars, a frame
    bars: function (c, o, x) {
      fillS(c, MAT.powder.spec);
      var bar = rgbOf(o.bar, [138, 142, 140]), cellW = px(c, 2), pitch = Math.round(c.ppm * 0.13), br = Math.round(c.ppm * 0.022), fw = Math.round(c.ppm * 0.14);
      for (var y = 0; y < c.h; y++) for (var xx = 0; xx < c.w; xx++) {
        var i = I(c, xx, y), lx = xx % cellW, fy = (c.h - y) / c.ppm;
        if (lx < fw || lx >= cellW - fw) { c.H[i] = 0.7; if (lx === 0 || lx === cellW - 1) { c.H[i] = 0.2; mul(c, i, 0.6); } continue; }
        var cross = Math.abs(fy % 1.6 - 1.2) < 0.035;
        if (cross) { setC(c, i, bar); c.H[i] = 0.92; c.S[i] = 0.45; continue; }
        var bx = (lx - fw) % pitch - pitch / 2, t = bx / br;
        if (Math.abs(t) <= 1) { var k = Math.sqrt(1 - t * t); setC(c, i, bar); mul(c, i, 0.6 + 0.55 * k); c.H[i] = 0.7 + 0.3 * k; c.S[i] = 0.3 + 0.4 * k; c.G[i] = 1 - k; }
        else { setC(c, i, [c.base[0] * 0.12, c.base[1] * 0.12, c.base[2] * 0.12]); c.H[i] = 0.05; c.S[i] = 0.02; if (Math.abs(t) < 1.8) mul(c, i, 0.6); }
      }
    },
    // Storage: riveted hull sheets with lap joints (the upper sheet over the lower), rows of round rivets
    riveted: function (c, o, x) {
      fillS(c, MAT.sheet.spec);
      var cuts = cutsFor(c, o.cuts ? o : { cuts: [1.3, 2.7] }, x.surf);
      grid(c, px(c, o.w || 1.333), cuts, function (x0, y0, w, h) {
        for (var yy = 0; yy < h; yy++) for (var xx = 0; xx < w; xx++) { var i = I(c, x0 + xx, y0 + yy), t = yy / h; c.H[i] = 0.5 + 0.1 * t; } // a sheet thickens toward its lower lap
        for (var xx2 = 0; xx2 < w; xx2++) { var a = I(c, x0 + xx2, y0 + h - 1), b = I(c, x0 + xx2, y0 + h); c.H[a] = 0.75; c.H[b] = 0.2; mul(c, b, 0.55); c.G[a] = 1; }
        for (var yy2 = 0; yy2 < h; yy2++) { var j = I(c, x0, y0 + yy2); c.H[j] = 0.25; mul(c, j, 0.7); }
        var rs = Math.round(c.ppm * 0.1);
        for (var rx = x0 + 5; rx < x0 + w - 3; rx += rs) { bolt(c, rx, y0 + h - 5, 1.7); bolt(c, rx, y0 + 4, 1.7); }
        for (var ry = y0 + 4 + rs; ry < y0 + h - 5; ry += rs) bolt(c, x0 + 4, ry, 1.7);
      });
      if (x.surf !== 'lower' && o.lights) for (var p = 0; p < c.w; p += px(c, 2)) wallLights(c, o.lights, p + px(c, 0.3), row(c, 2.6), px(c, 0.6), px(c, 1.2));
      dents(c, 3 + Math.round(x.wear * 5));
      stripe(c, o.band);
    },
    // Storage: corrugated sheet, trapezoid (o.profile 'box') or round ('sine'), pitch m; horizontal laps with rivets
    corrugated: function (c, o, x) {
      fillS(c, MAT.sheet.spec);
      var pitch = c.ppm * (o.pitch || 0.15), box = o.profile !== 'sine';
      for (var y = 0; y < c.h; y++) for (var xx = 0; xx < c.w; xx++) {
        var t = (xx % pitch) / pitch, hgt, i = I(c, xx, y);
        if (box) hgt = t < 0.15 ? t / 0.15 : t < 0.5 ? 1 : t < 0.65 ? 1 - (t - 0.5) / 0.15 : 0;
        else hgt = 0.5 + 0.5 * Math.cos(t * Math.PI * 2);
        c.H[i] = 0.3 + 0.45 * hgt; mul(c, i, 0.86 + 0.16 * hgt); c.G[i] = box ? (t < 0.15 || (t >= 0.5 && t < 0.65) ? 0.8 : 0) : 0;
      }
      var laps = x.surf === 'lower' ? [] : (o.cuts || [2.4]);
      laps.forEach(function (m) { var y0 = row(c, m); for (var xx = 0; xx < c.w; xx++) { var a = I(c, xx, y0), b = I(c, xx, y0 + 1); c.H[a] = 0.85; c.H[b] = 0.15; mul(c, b, 0.5); c.G[a] = 1; }
        for (var rx = 0; rx < c.w; rx += Math.round(pitch)) bolt(c, rx + Math.round(pitch * 0.3), y0 - 4, 1.6); });
      if (x.surf !== 'lower' && o.lights) for (var p = 0; p < c.w; p += px(c, 2)) wallLights(c, o.lights, p + px(c, 0.7), row(c, 2.6), px(c, 0.6), px(c, 1.2));
      dents(c, 3 + Math.round(x.wear * 6));
      stripe(c, o.band);
    },
    // Storage lower: a steel rub rail (bumper) over a kick sheet, scraped by carts
    bumper: function (c, o, x) {
      WALL.corrugated(c, Object.assign({}, o, { lights: null }), x);
      var rail = rgbOf(o.rail, [110, 90, 60]);
      [[0.55, 0.16], [0.95, 0.1]].forEach(function (rr) {
        var y0 = row(c, rr[0] + rr[1] / 2), hh = px(c, rr[1]);
        for (var yy = 0; yy < hh; yy++) for (var xx = 0; xx < c.w; xx++) {
          var t = (yy + 0.5) / hh * 2 - 1, k = Math.sqrt(Math.max(0, 1 - t * t)), i = I(c, xx, y0 + yy);
          setC(c, i, rail); mul(c, i, 0.7 + 0.4 * k); c.H[i] = 0.7 + 0.28 * k; c.S[i] = 0.3; c.G[i] = Math.max(c.G[i], 0.9 * (1 - k) + 0.3);
        }
        for (var xx3 = 0; xx3 < c.w; xx3++) { var sh = I(c, xx3, y0 + hh); mul(c, sh, 0.6); }
        for (var bx = 10; bx < c.w; bx += px(c, 1)) bolt(c, bx, y0 + Math.round(hh / 2), 2.2, { hex: true, base: 0.9 });
      });
      scrapes(c, 6 + Math.round(x.wear * 10), [0.3, 1.05]);
    },
    // Medical: large flush gloss composite panels, hairline joints, rounded corners
    seamless: function (c, o, x) {
      fillS(c, MAT.gloss.spec);
      grid(c, px(c, o.w || 1.333), cutsFor(c, o.cuts ? o : { cuts: [2.6] }, x.surf), function (x0, y0, w, h) {
        panel(c, x0, y0, w, h, { seam: 0.8, bevel: 2.5, r: Math.round(c.ppm * 0.08), face: 0.58, groove: 0.4, seamDark: 0.85, edge: 2 });
        if (x.surf !== 'lower') wallLights(c, o.lights, x0, y0, w, h);
      });
      if (x.surf === 'lower') { var y0 = row(c, 0.1); for (var y = y0; y < c.h; y++) for (var xx = 0; xx < c.w; xx++) { var i = I(c, xx, y), t = (y - y0) / (c.h - y0); mul(c, i, 0.93 - 0.08 * t); c.H[i] = 0.55 - 0.15 * t; } } // coved base
      stripe(c, o.band);
      smudges(c, 4 + Math.round(x.wear * 8));
    },
    // Ceramic tiles: size m (or w by h), grout px, o.bond 0.5 = brick bond; glaze, colour shift per tile, a few chipped ones
    tiles: function (c, o, x) { tiles(c, o, x); },
    // Common: rounded modular panels with deep recessed joints and a coloured stripe
    modular: function (c, o, x) {
      fillS(c, MAT.powder.spec * 0.9);
      grid(c, px(c, o.w || 1), cutsFor(c, o.cuts ? o : { cuts: [1.2, 2.5] }, x.surf), function (x0, y0, w, h) {
        panel(c, x0, y0, w, h, { seam: 2.2, bevel: 3, r: Math.round(c.ppm * 0.12), face: 0.64, groove: 0.08, edge: 5 });
        if (x.surf !== 'lower') wallLights(c, o.lights, x0, y0, w, h);
      });
      stripe(c, o.band);
      scuffs(c, 3 + Math.round(x.wear * 6), x.surf === 'lower' ? [0.1, 0.8] : [1.3, 1.8]);
    },
    // Fluted lower panels (vertical rounded flutes)
    fluted: function (c, o, x) {
      fillS(c, MAT.powder.spec);
      var f = c.ppm * (o.step || 0.08);
      for (var y = 0; y < c.h; y++) for (var xx = 0; xx < c.w; xx++) { var t = (xx % f) / f, k = Math.sin(t * Math.PI), i = I(c, xx, y); c.H[i] = 0.35 + 0.35 * k; mul(c, i, 0.85 + 0.17 * k); c.G[i] = 1 - k; }
      grid(c, px(c, 1), [0, c.hm], function (x0, y0, w, h) { for (var yy = 0; yy < h; yy++) { var i = I(c, x0, y0 + yy); c.H[i] = 0.1; mul(c, i, 0.6); } });
      if (o.kick !== false) kick(c, o);
      scuffs(c, 4 + Math.round(x.wear * 6), [0.1, 0.8]);
    },
    // Engineering lower: worn diagonal hazard paint over a plate
    hazard: function (c, o, x) {
      fillS(c, MAT.powder.spec);
      grid(c, px(c, 1), [0, c.hm], function (x0, y0, w, h) { panel(c, x0, y0, w, h, { seam: 1.4, bevel: 2, face: 0.6, groove: 0.12 }); });
      var st = rgbOf(o.stripe), dk = rgbOf(o.dark, [22, 22, 22]), sw = c.ppm * (o.sw || 0.12), m = Math.round(c.ppm * 0.06), wn = noise(c, 0.05, 0.05, 3);
      for (var y = m; y < c.h - m; y++) for (var xx = 0; xx < c.w; xx++) {
        var i = I(c, xx, y), s = ((xx + y) % (2 * sw)) < sw;
        if (wn[i] > 0.62 + 0.2 * (1 - x.wear)) continue; // worn through
        mix(c, i, s ? st : dk, 0.92);
      }
      for (var bx = 0; bx < c.w; bx += px(c, 0.5)) { bolt(c, bx + 8, m - 3, 1.8, { hex: true }); bolt(c, bx + 8, c.h - m + 2, 1.8, { hex: true }); }
    },
    // Vent louvres (lower panels in machinery rooms)
    louvres: function (c, o, x) {
      fillS(c, MAT.powder.spec);
      var frame = rgbOf(o.frame, c.base);
      grid(c, px(c, 1), [0, c.hm], function (x0, y0, w, h) {
        panel(c, x0, y0, w, h, { seam: 1.4, bevel: 2, face: 0.6, groove: 0.12, col: frame });
        var m = Math.round(c.ppm * 0.1), slat = Math.max(4, Math.round(c.ppm * 0.06));
        for (var yy = y0 + m; yy < y0 + h - m; yy++) for (var xx = x0 + m; xx < x0 + w - m; xx++) {
          var t = ((yy - y0 - m) % slat) / slat, i = I(c, xx, yy);
          if (t < 0.6) { setC(c, i, c.base); mul(c, i, 0.75 + 0.45 * t / 0.6); c.H[i] = 0.4 + 0.4 * t / 0.6; c.S[i] = 0.35; c.G[i] = t < 0.15 ? 0.7 : 0; }
          else { setC(c, i, [12, 12, 12]); c.H[i] = 0.05; c.S[i] = 0.02; }
        }
      });
    },
    // Residential: channel-quilted upholstery (leatherette) in metal-framed panels
    quilted: function (c, o, x) {
      fillS(c, MAT.leather.spec);
      var frame = rgbOf(o.frame, [100, 80, 52]), ch = c.ppm * (o.step || 0.16), fw = Math.round(c.ppm * 0.03), pg = noise(c, 0.012, 0.012, 2);
      grid(c, px(c, o.w || 1), cutsFor(c, o.cuts ? o : { cuts: [1.25, 2.55] }, x.surf), function (x0, y0, w, h) {
        for (var yy = 0; yy < h; yy++) for (var xx = 0; xx < w; xx++) {
          var i = I(c, x0 + xx, y0 + yy), e = Math.min(xx, yy, w - 1 - xx, h - 1 - yy);
          if (e < fw) { setC(c, i, frame); c.H[i] = 0.7; c.S[i] = 0.55; c.G[i] = 0; continue; }
          var t = ((xx - fw) % ch) / ch, puff = Math.sin(t * Math.PI), edgeK = sstep(0, 6, e - fw), k = puff * edgeK;
          c.H[i] = 0.4 + 0.45 * k + (pg[i] - 0.5) * 0.06; mul(c, i, 0.7 + 0.32 * k); c.S[i] = 0.2 + 0.2 * k;
          if (t < 0.04 || t > 0.96) { mul(c, i, 0.75); c.H[i] = 0.3; } // the stitch line
        }
      });
      stripe(c, o.band);
    },
    // Residential: fabric-wrapped acoustic panels (woven), soft rounded edges, a thin metal reveal
    fabric: function (c, o, x) {
      fillS(c, MAT.fabric.spec);
      var frame = rgbOf(o.frame, [40, 38, 34]);
      grid(c, px(c, o.w || 1), cutsFor(c, o.cuts ? o : { cuts: [1.3, 2.6] }, x.surf), function (x0, y0, w, h) {
        for (var yy = 0; yy < h; yy++) for (var xx = 0; xx < w; xx++) { var i = I(c, x0 + xx, y0 + yy), e = Math.min(xx, yy, w - 1 - xx, h - 1 - yy);
          if (e < 2) { setC(c, i, frame); c.H[i] = 0.2; c.S[i] = 0.5; continue; }
          var k = sstep(0, 7, e - 2); c.H[i] = 0.4 + 0.25 * k; mul(c, i, 0.8 + 0.2 * k);
          var wv = ((xx + (yy >> 1)) % 2 === 0) ? 1.04 : 0.96; mul(c, i, wv); c.H[i] += (wv - 1) * 0.6; }
      });
      stripe(c, o.band);
    }
  };
  function tiles(c, o, x) {
    var mat = MAT.ceramic, tw = c.ppm * (o.w || o.size || 0.15), th = c.ppm * (o.h || o.size || 0.15), gw = o.gw || 0.9;
    var gr = rgbOf(o.grout, [90, 90, 84]), c2 = o.c2 != null ? rgbOf(o.c2) : null, bond = o.bond || 0, sh = o.matt ? 0.3 : mat.spec, tint = {};
    var ripple = noise(c, 0.3, 0.3, 2);
    for (var y = 0; y < c.h; y++) for (var xx = 0; xx < c.w; xx++) {
      var fy = (c.h - 1 - y), ry = Math.floor(fy / th), off = (ry % 2) * bond * tw, fx = xx + off, rx = Math.floor(fx / tw);
      var lx = fx - rx * tw, ly = fy - ry * th, d = Math.min(lx, ly, tw - lx, th - ly), i = I(c, xx, y), key = rx + ',' + ry;
      if (d < gw) { mix(c, i, gr, 0.85); c.H[i] = 0.44; c.S[i] = 0.1; continue; }
      if (tint[key] == null) tint[key] = [1 + (c.rand() - 0.5) * 0.08, c.rand()];
      var tt = tint[key];
      if (c2 && (rx + ry) % 2) setC(c, i, c2);
      mul(c, i, tt[0]);
      c.H[i] = 0.54 - (d < gw + 1 ? 0.04 * (1 - (d - gw)) : 0) + (ripple[i] - 0.5) * 0.02; c.S[i] = sh;
      c.G[i] = 1 - clamp((d - gw) / 2, 0, 1);
    }
    if (o.band) { var b = o.band, bc = rgbOf(b.c); for (var y2 = row(c, b.at + b.h); y2 < row(c, b.at); y2++) for (var x2 = 0; x2 < c.w; x2++) { var k = I(c, x2, y2); if (c.H[k] > 0.3) mix(c, k, bc, 0.92); } }
    var cracks = 2 + Math.round(x.wear * 4); // a few cracked or chipped tiles
    for (var n = 0; n < cracks; n++) {
      var cx = c.rand() * c.w, cy = c.rand() * c.h, a = c.rand() * Math.PI * 2;
      for (var s = 0; s < 8 + c.rand() * 14; s++) { var p = I(c, cx + Math.cos(a) * s, cy + Math.sin(a) * s); mul(c, p, 0.6); c.H[p] = 0.3; if (c.rand() < 0.25) a += (c.rand() - 0.5) * 0.9; }
    }
  }

  // ---- floors (4 x 4 m) ----
  var FLOOR = {
    // Admin: carpet tiles, 0.5 m, each laid a quarter turn from its neighbours; fibre, seams, traffic wear, stains
    carpet: function (c, o, x) {
      fillS(c, MAT.carpet.spec);
      var s = c.ppm * (o.size || 0.5), c2 = o.c2 != null ? rgbOf(o.c2) : null, fl = o.fleck != null ? rgbOf(o.fleck) : null, seam = rgbOf(o.seam, [30, 30, 24]);
      var fib = noise(c, 0.01, 0.01, 1), fibA = noise(c, 0.04, 0.008, 1), fibB = noise(c, 0.008, 0.04, 1), tint = {};
      for (var y = 0; y < c.h; y++) for (var xx = 0; xx < c.w; xx++) {
        var tx = Math.floor(xx / s), ty = Math.floor(y / s), turn = (tx + ty) % 2, i = I(c, xx, y), key = tx + ',' + ty;
        if (tint[key] == null) tint[key] = 1 + (c.rand() - 0.5) * 0.06;
        if (c2 && turn) setC(c, i, c2);
        var pile = (turn ? fibA[i] : fibB[i]) * 0.6 + fib[i] * 0.4;
        mul(c, i, tint[key] * (0.86 + 0.26 * pile)); c.H[i] = 0.42 + 0.2 * pile;
        if (fl && fib[i] > 0.78) mix(c, i, fl, 0.45);
        var lx = xx - tx * s, ly = y - ty * s;
        if (lx < 1 || ly < 1) { mix(c, i, seam, 0.25); c.H[i] = 0.36; }
      }
      if (o.ring) { var rc = rgbOf(o.ring.c), r = c.ppm * (o.ring.r || 0.8), w = c.ppm * (o.ring.w || 0.06);
        for (var y3 = 0; y3 < c.h; y3++) for (var x3 = 0; x3 < c.w; x3++) { var d = Math.hypot(x3 + 0.5 - c.w / 2, y3 + 0.5 - c.h / 2); if (Math.abs(d - r) < w / 2) mix(c, I(c, x3, y3), rc, 0.8); } }
      var tr = noise(c, 1.2, 1.2, 3); // traffic: flattened, darker, greyer lanes
      for (var k = 0; k < c.N; k++) { var t = sstep(0.5, 0.75, tr[k]) * (0.4 + x.wear * 0.6); mul(c, k, 1 - 0.18 * t); c.H[k] -= 0.08 * t; }
      stains(c, 3 + Math.round(x.wear * 5), DIRT, 0.35, 0.03);
      lines(c, o.line, x);
    },
    // Security / Engineering: diamond checker plate in welded 1 x 2 m sheets
    checker: function (c, o, x) {
      fillS(c, MAT.steel.spec * 0.8);
      checker(c, null);
      grid(c, px(c, 2), [0, 1, 2, 3, 4].filter(function (v) { return v <= c.hm; }), function (x0, y0, w, h) { weldFrame(c, x0, y0, w, h); });
      wearPolish(c, x.wear);
      lines(c, o.line, x);
    },
    // Security / Engineering: large welded steel plates, plug welds, painted lines
    plate: function (c, o, x) {
      fillS(c, MAT.powder.spec);
      grid(c, px(c, 1.333), [0, 2, 4], function (x0, y0, w, h) { panel(c, x0, y0, w, h, { seam: 1, bevel: 1, face: 0.55, groove: 0.35 }); boltsAround(c, x0, y0, w, h, 6, Math.round(c.ppm * 0.4), 2, { hex: true }); });
      wearPolish(c, x.wear);
      lines(c, o.line, x);
    },
    // Storage: painted steel deck with an anti-slip grit coat, tyre marks, oil
    deck: function (c, o, x) {
      fillS(c, 0.18);
      var grit = noise(c, 0.012, 0.012, 1);
      for (var i = 0; i < c.N; i++) { var g = grit[i]; mul(c, i, 0.92 + 0.14 * g); c.H[i] = 0.45 + 0.18 * g; }
      grid(c, px(c, 2), [0, 2, 4], function (x0, y0, w, h) { for (var xx = 0; xx < w; xx++) { var a = I(c, x0 + xx, y0); c.H[a] = 0.25; mul(c, a, 0.7); } for (var yy = 0; yy < h; yy++) { var b = I(c, x0, y0 + yy); c.H[b] = 0.25; mul(c, b, 0.7); } });
      lines(c, o.line, x);
      tyreMarks(c, 3 + Math.round(x.wear * 4));
      wearPolish(c, x.wear);
      stains(c, 3 + Math.round(x.wear * 5), [20, 16, 12], 0.55, 0.5);
    },
    // Bar grating: bearing bars, cross rods, the dark below
    grating: function (c, o, x) {
      var bar = c.base, pitch = Math.max(5, Math.round(c.ppm * 0.07)), rod = Math.round(c.ppm * 0.15), fr = px(c, 1);
      for (var y = 0; y < c.h; y++) for (var xx = 0; xx < c.w; xx++) {
        var i = I(c, xx, y), frame = (xx % fr) < 3 || (y % fr) < 3, bb = (xx % pitch) < 1.5, cr = (y % rod) < 1.5;
        if (frame) { setC(c, i, bar); mul(c, i, 1.05); c.H[i] = 1; c.S[i] = 0.4; c.G[i] = 0.5; continue; }
        if (bb) { setC(c, i, bar); mul(c, i, 0.95); c.H[i] = 0.9; c.S[i] = 0.55; c.G[i] = 0.3; continue; }
        if (cr) { setC(c, i, bar); mul(c, i, 0.8); c.H[i] = 0.8; c.S[i] = 0.4; continue; }
        var depth = 0.1 + 0.06 * Math.sin(xx * 0.07) * Math.sin(y * 0.05);
        setC(c, i, [bar[0] * depth, bar[1] * depth, bar[2] * depth]); c.H[i] = 0; c.S[i] = 0.02;
      }
      wearPolish(c, x.wear * 0.6);
    },
    // Medical / Common / Residential: seamless sheet vinyl or rubber with a fleck, welded seams every 2 m, a painted line
    vinyl: function (c, o, x) {
      var mat = MAT[o.mat || 'vinyl']; fillS(c, mat.spec);
      var fl = o.fleck != null ? rgbOf(o.fleck) : null, fn = noise(c, 0.015, 0.015, 1), mo = noise(c, 0.25, 0.25, 2);
      for (var i = 0; i < c.N; i++) { mul(c, i, 0.95 + mo[i] * 0.08); if (fl && fn[i] > 0.8) mix(c, i, fl, 0.6 * (fn[i] - 0.8) / 0.2 + 0.2); }
      var sc = o.seam != null ? rgbOf(o.seam) : [c.base[0] * 0.8, c.base[1] * 0.8, c.base[2] * 0.8];
      for (var xs = 0; xs < c.w; xs += px(c, 2)) for (var y = 0; y < c.h; y++) { var k = I(c, xs, y); mix(c, k, sc, 0.7); c.H[k] = 0.46; }
      lines(c, o.line, x);
      scuffMarks(c, 8 + Math.round(x.wear * 16));
      wearPolish(c, x.wear * 0.7);
    },
    // Tiles (ceramic or stone); o.matt for floor tiles that are not glazed
    tiles: function (c, o, x) { tiles(c, Object.assign({ matt: true }, o), x); lines(c, o.line, x); wearPolish(c, x.wear * 0.5); },
    // Common: round-stud rubber flooring in 1 m sheets
    studs: function (c, o, x) {
      fillS(c, MAT.rubber.spec);
      var p = c.ppm * (o.pitch || 0.1), r = c.ppm * (o.r || 0.028);
      for (var y = 0; y < c.h; y++) for (var xx = 0; xx < c.w; xx++) {
        var i = I(c, xx, y), lx = (xx % p) - p / 2, ly = (y % p) - p / 2, d = Math.hypot(lx + 0.5, ly + 0.5) / r;
        if (d < 1) { c.H[i] = 0.7 + 0.12 * Math.sqrt(1 - d * d); mul(c, i, 1.04); c.S[i] = 0.32; c.G[i] = 0.9; }
        else if (d < 1.25) { c.H[i] = 0.55; mul(c, i, 0.93); }
        else c.H[i] = 0.48;
      }
      grid(c, px(c, 1), [0, 1, 2, 3, 4], function (x0, y0, w, h) { for (var xx2 = 0; xx2 < w; xx2++) mul(c, I(c, x0 + xx2, y0), 0.75); for (var yy = 0; yy < h; yy++) mul(c, I(c, x0, y0 + yy), 0.75); });
      lines(c, o.line, x);
      wearPolish(c, x.wear);
      stains(c, 2 + Math.round(x.wear * 3), DIRT, 0.4, 0.1);
    }
  };
  function checker(c, area) { // raised diamond lugs in alternating directions
    var p = c.ppm * 0.03 * 1.0, sp = Math.round(c.ppm * 0.033), y0 = area ? row(c, area.at + area.h) : 0, y1 = area ? row(c, area.at) : c.h;
    for (var y = y0; y < y1; y++) for (var xx = 0; xx < c.w; xx++) {
      var cx = Math.floor(xx / sp), cy = Math.floor(y / sp), lx = (xx % sp) - sp / 2 + 0.5, ly = (y % sp) - sp / 2 + 0.5, flip = (cx + cy) % 2;
      var u = flip ? (lx + ly) * 0.707 : (lx - ly) * 0.707, v = flip ? (lx - ly) * 0.707 : (lx + ly) * 0.707, i = I(c, xx, y);
      var lug = (u * u) / (p * p * 0.55) + (v * v) / (p * p * 0.05) < 1;
      if (lug) { c.H[i] = 0.78; mul(c, i, 1.08); c.S[i] = Math.max(c.S[i], 0.55); c.G[i] = 0.9; } else { c.H[i] = 0.45; }
    }
  }
  function weldFrame(c, x0, y0, w, h) {
    for (var xx = 0; xx < w; xx++) for (var k = -1; k <= 1; k++) { var i = I(c, x0 + xx, y0 + k), t = Math.sin((xx % 3) * 2.1); c.H[i] = 0.6 + 0.08 * t; mul(c, i, 0.8 + 0.06 * t); c.S[i] = 0.25; }
    for (var yy = 0; yy < h; yy++) for (var k2 = -1; k2 <= 1; k2++) { var j = I(c, x0 + k2, y0 + yy), t2 = Math.sin((yy % 3) * 2.1); c.H[j] = 0.6 + 0.08 * t2; mul(c, j, 0.8 + 0.06 * t2); c.S[j] = 0.25; }
  }
  // Painted floor lines (worn): dash = a centre dash, solid = a centre line, edge = a box in each 2 m square
  function lines(c, ln, x) {
    if (!ln) return;
    var col = rgbOf(ln.c), lw = Math.max(3, Math.round(c.ppm * 0.08)), wn = noise(c, 0.04, 0.04, 3), worn = 0.6 + 0.3 * (1 - x.wear), h2 = Math.round(c.h / 2);
    function paint(px2, py2) { var i = I(c, px2, py2); if (wn[i] > worn) return; mix(c, i, col, 0.88); c.S[i] = 0.3; c.H[i] += 0.02; }
    var xx, k;
    if (ln.kind === 'dash') { for (xx = 0; xx < c.w; xx++) if ((xx % px(c, 1)) < px(c, 0.6)) for (k = 0; k < lw; k++) paint(xx, h2 - lw / 2 + k); }
    else if (ln.kind === 'edge') {
      var m = px(c, 0.3), q = c.w; // one worn box per 4 m, not a grid of them
      for (var oy = 0; oy < c.h; oy += q) for (var ox = 0; ox < c.w; ox += q) for (var t = m; t < q - m; t++) for (k = 0; k < lw; k++) {
        paint(ox + t, oy + m + k); paint(ox + t, oy + q - m - 1 - k); paint(ox + m + k, oy + t); paint(ox + q - m - 1 - k, oy + t);
      }
    } else for (xx = 0; xx < c.w; xx++) for (k = 0; k < lw; k++) paint(xx, h2 - lw / 2 + k);
  }

  // ---- ceilings (4 x 4 m) ----
  var CEIL = {
    // Admin: dropped ceiling of 0.6 m fissured acoustic tiles in T-bars, prismatic light panels, water-stained tiles
    grid: function (c, o, x) {
      fillS(c, MAT.acoustic.spec);
      var s = c.w / Math.round(c.wm / 0.6), bar = rgbOf(o.bar, [154, 154, 144]), fis = noise(c, 0.02, 0.02, 2), lt = o.light;
      for (var y = 0; y < c.h; y++) for (var xx = 0; xx < c.w; xx++) {
        var i = I(c, xx, y), lx = xx % s, ly = y % s;
        if (lx < 1.5 || ly < 1.5) { setC(c, i, bar); c.H[i] = 0.75; c.S[i] = 0.4; continue; }
        if (lx < 3 || ly < 3) { mul(c, i, 0.8); c.H[i] = 0.42; continue; }
        c.H[i] = 0.5 + (fis[i] > 0.62 ? -0.12 : 0); if (fis[i] > 0.62) mul(c, i, 0.86);
      }
      var tilesN = Math.round(c.wm / 0.6);
      for (var t = 0; t < 2 + Math.round(x.wear * 3); t++) { // stained or sagging tiles
        var tx = Math.floor(c.rand() * tilesN), ty = Math.floor(c.rand() * tilesN), x0 = Math.round(tx * s) + 3, y0 = Math.round(ty * s) + 3, ww = Math.round(s) - 4;
        var cx = x0 + ww * (0.3 + c.rand() * 0.4), cy = y0 + ww * (0.3 + c.rand() * 0.4), r = ww * (0.2 + c.rand() * 0.25);
        for (var yy = 0; yy < ww; yy++) for (var x2 = 0; x2 < ww; x2++) { var d = Math.hypot(x0 + x2 - cx, y0 + yy - cy) / r, k = I(c, x0 + x2, y0 + yy);
          if (d < 1) mix(c, k, WATER, 0.25 * (0.5 + 0.5 * d)); else if (d < 1.15) mix(c, k, [70, 52, 30], 0.35); }
      }
      if (lt) {
        var sh = lt.shape || 'panel', n = Math.round(c.wm / 0.6), cells = sh === 'strip' ? [[0, 2, n, 1]] : sh === 'square' ? [[1, 1, 2, 2], [4, 4, 2, 2]] : [[1, 1, 2, 1], [4, 4, 2, 1]];
        cells.forEach(function (cl) { fixture(c, Math.round(cl[0] * s) + 2, Math.round(cl[1] * s) + 2, Math.round(cl[2] * s) - 3, Math.round(cl[3] * s) - 3, lt, 'diffuser');
          for (var yy2 = Math.round(cl[1] * s) + 4; yy2 < Math.round((cl[1] + cl[3]) * s) - 3; yy2++) for (var xx2 = Math.round(cl[0] * s) + 4; xx2 < Math.round((cl[0] + cl[2]) * s) - 3; xx2++) if ((xx2 + yy2) % 3 === 0) mul(c, I(c, xx2, yy2), 0.85); }); // prismatic
      }
    },
    // Flat ceiling plates (o.w m square) with recessed lights (shape: strip, square, ring, bars, caged, panel)
    plates: function (c, o, x) {
      var mat = MAT[o.mat || 'powder']; fillS(c, mat.spec);
      var pw = px(c, o.w || 1);
      grid(c, pw, [0, 1, 2, 3, 4].filter(function (v) { return v <= c.hm; }), function (x0, y0, w, h) {
        panel(c, x0, y0, w, h, { seam: o.mat === 'gloss' ? 0.8 : 1.2, bevel: 1.5, face: 0.58, groove: 0.2, seamDark: 0.8 });
        if (o.bolts !== false && o.mat !== 'gloss') { bolt(c, x0 + 5, y0 + 5, 1.6); bolt(c, x0 + w - 5, y0 + 5, 1.6); bolt(c, x0 + 5, y0 + h - 5, 1.6); bolt(c, x0 + w - 5, y0 + h - 5, 1.6); }
      });
      if (o.vents) for (var v = 0; v < 2; v++) { var vx = px(c, 2 * v + 0.2), vy = px(c, 3.2); for (var yy = 0; yy < px(c, 0.5); yy++) for (var xx = 0; xx < px(c, 0.6); xx++) { var i = I(c, vx + xx, vy + yy); if (yy % 4 < 2) { mul(c, i, 0.3); c.H[i] = 0.2; } } }
      ceilLights(c, o.light);
    },
    // Exposed services: plates with pipe runs and a cable tray across them
    pipes: function (c, o, x) {
      CEIL.plates(c, Object.assign({}, o, { light: null }), x);
      var pc = o.pipe != null ? o.pipe : 0x555555;
      [{ at: 3.1, d: 0.2, c: pc, clamp: 1 }, { at: 2.8, d: 0.1, c: pc, clamp: 1 }, { at: 0.6, d: 0.14, c: pc, clamp: 2 }].forEach(function (p) { pipe(c, p); });
      tray(c, 1.6, 0.35);
      ceilLights(c, o.light, true);
    },
    // Open trusses: deep beams every 2 m with a lattice, the deck above dark
    trusses: function (c, o, x) {
      CEIL.plates(c, Object.assign({}, o, { light: null, bolts: false }), x);
      for (var i = 0; i < c.N; i++) mul(c, i, 0.7);
      var bc = rgbOf(o.beam, [80, 70, 56]), bw = Math.round(c.ppm * 0.3);
      for (var by = 0; by < c.h; by += px(c, 2)) for (var yy = 0; yy < bw; yy++) for (var xx = 0; xx < c.w; xx++) {
        var j = I(c, xx, by + yy), fl = yy < 3 || yy >= bw - 3, diag = Math.abs(((xx + (yy * 1.0)) % (bw * 2)) - bw) < 2.5 || Math.abs(((xx - yy) % (bw * 2) + bw * 2) % (bw * 2) - bw) < 2.5;
        if (fl || diag) { setC(c, j, bc); c.H[j] = fl ? 0.95 : 0.85; c.S[j] = 0.35; c.G[j] = fl ? 0.7 : 0.3; if (yy === 0 || yy === bw - 1) mul(c, j, 0.7); }
        else { mul(c, j, 0.55); c.H[j] = 0.2; }
      }
      pipe(c, { at: 1.0, d: 0.25, c: o.pipe != null ? o.pipe : 0x5a4430, clamp: 1 });
      ceilLights(c, o.light, true);
    }
  };
  function tray(c, at, w) { // a perforated cable tray with cables in it
    var y0 = row(c, at + w / 2), hh = px(c, w);
    for (var yy = 0; yy < hh; yy++) for (var xx = 0; xx < c.w; xx++) {
      var i = I(c, xx, y0 + yy), e = Math.min(yy, hh - 1 - yy);
      if (e < 2) { setC(c, i, [96, 98, 96]); c.H[i] = 0.9; c.S[i] = 0.5; continue; }
      var cable = Math.floor((yy - 2) / 4) % 3, k = Math.sin(((yy - 2) % 4 + 0.5) / 4 * Math.PI);
      setC(c, i, [[30, 30, 32], [60, 30, 26], [36, 40, 52]][cable]); mul(c, i, 0.6 + 0.5 * k); c.H[i] = 0.6 + 0.2 * k; c.S[i] = 0.3 * k;
    }
  }
  function ceilLights(c, lt, sparse) {
    if (!lt) return;
    var sh = lt.shape || 'strip', q = px(c, 2), positions = sparse ? [[0, 0]] : [[0, 0], [q, q]];
    positions.forEach(function (p) {
      var x0 = p[0], y0 = p[1];
      if (sh === 'square' || sh === 'panel') fixture(c, x0 + px(c, 0.6), y0 + px(c, 0.6), px(c, 0.6), px(c, sh === 'panel' ? 0.3 : 0.6), lt, 'diffuser');
      else if (sh === 'ring') ringLight(c, x0 + px(c, 1), y0 + px(c, 1), px(c, 0.24), px(c, 0.32), lt);
      else if (sh === 'bars') { fixture(c, x0 + px(c, 0.2), y0 + px(c, 0.7), px(c, 1.6), px(c, 0.1), lt, 'diffuser'); fixture(c, x0 + px(c, 0.2), y0 + px(c, 1.2), px(c, 1.6), px(c, 0.1), lt, 'diffuser'); }
      else if (sh === 'caged') fixture(c, x0 + px(c, 0.15), y0 + px(c, 0.9), px(c, 1.7), px(c, 0.22), lt, 'cage');
      else fixture(c, x0 + px(c, 0.1), y0 + px(c, 0.95), px(c, 1.8), px(c, 0.1), lt, 'diffuser'); // strip
    });
  }

  // ---- trim: the rail on top of the lower panel (2 m long, uniform up its height) ----
  function trim(c, o) {
    var al = noise(c, 0.6, 0.005, 2), stp = o.stripe;
    fillS(c, 0.4);
    for (var y = 0; y < c.h; y++) for (var xx = 0; xx < c.w; xx++) {
      var i = I(c, xx, y); mul(c, i, 0.9 + al[i] * 0.18);
      if (stp && ((xx % 16) < 8)) { setC(c, i, [26, 26, 24]); c.S[i] = 0.25; }
      if ((xx % px(c, 1)) < 1) { mul(c, i, 0.55); c.H[i] = 0.2; }
    }
  }

  // ---- marks ----
  function kick(c, o) { // a dark rubber kick strip at the foot of a lower panel
    var kc = rgbOf(o.kick, [34, 32, 30]), y0 = row(c, o.kickH || 0.12);
    for (var y = y0; y < c.h; y++) for (var x = 0; x < c.w; x++) { var i = I(c, x, y); setC(c, i, kc); c.H[i] = 0.68; c.S[i] = 0.22; c.G[i] = 0; }
    for (var x2 = 0; x2 < c.w; x2++) { var j = I(c, x2, y0 - 1); mul(c, j, 0.7); c.H[j] = 0.4; }
  }
  function waterStains(c, n) { // tide-marked stains run down from above
    for (var k = 0; k < n; k++) {
      var cx = c.rand() * c.w, top = row(c, c.hm * (0.6 + c.rand() * 0.4)), wv = c.ppm * (0.15 + c.rand() * 0.35), len = c.ppm * (0.6 + c.rand() * 1.4), sh = noise(c, 0.08, 0.3, 2);
      for (var y = top; y < top + len; y++) for (var dx = -wv; dx <= wv; dx++) {
        var t = (y - top) / len, ww = wv * (1 - t * 0.7), i = I(c, cx + dx, y), e = Math.abs(dx) / ww + (sh[i] - 0.5) * 0.6;
        if (e < 0.85) mix(c, i, WATER, 0.14 * (1 - t)); else if (e < 1) mix(c, i, [64, 48, 28], 0.28 * (1 - t));
      }
    }
  }
  function scuffs(c, n, band) { // dark shoe and furniture marks between band m heights
    for (var k = 0; k < n; k++) {
      var x0 = c.rand() * c.w, y0 = row(c, band[0] + c.rand() * (band[1] - band[0])), len = c.ppm * (0.05 + c.rand() * 0.25), a = (c.rand() - 0.5) * 0.6;
      for (var s = 0; s < len; s++) { var i = I(c, x0 + Math.cos(a) * s, y0 + Math.sin(a) * s); mul(c, i, 0.78 + c.rand() * 0.1); c.S[i] *= 0.8; }
    }
  }
  function scrapes(c, n, band) { // bright scratched-through lines from carts and crates
    for (var k = 0; k < n; k++) {
      var x0 = c.rand() * c.w, y0 = row(c, band[0] + c.rand() * (band[1] - band[0])), len = c.ppm * (0.2 + c.rand() * 0.8), a = (c.rand() - 0.5) * 0.15;
      for (var s = 0; s < len; s++) { var i = I(c, x0 + s, y0 + Math.sin(a) * s); mix(c, i, BARE, 0.55); c.S[i] = 0.7; c.H[i] -= 0.05; }
    }
  }
  function dents(c, n) {
    for (var k = 0; k < n; k++) {
      var cx = c.rand() * c.w, cy = c.rand() * c.h, r = c.ppm * (0.05 + c.rand() * 0.12), R = Math.ceil(r);
      for (var dy = -R; dy <= R; dy++) for (var dx = -R; dx <= R; dx++) { var d = Math.hypot(dx, dy) / r; if (d < 1) { var i = I(c, cx + dx, cy + dy); c.H[i] -= 0.12 * (1 - d * d); } }
    }
  }
  function smudges(c, n) { // hand marks and wipe streaks on gloss
    for (var k = 0; k < n; k++) {
      var cx = c.rand() * c.w, cy = row(c, 1.2 + c.rand() * 1.0), r = c.ppm * (0.05 + c.rand() * 0.15), R = Math.ceil(r);
      for (var dy = -R; dy <= R; dy++) for (var dx = -R; dx <= R; dx++) { var d = Math.hypot(dx, dy * 1.4) / r; if (d < 1) { var i = I(c, cx + dx, cy + dy); c.S[i] *= 0.55 + 0.45 * d; mul(c, i, 0.97 + 0.03 * d); } }
    }
  }
  function stains(c, n, col, a, shine) { // blotches (oil, spills): shine > 0 makes them wet-looking
    var sh = noise(c, 0.1, 0.1, 2);
    for (var k = 0; k < n; k++) {
      var cx = c.rand() * c.w, cy = c.rand() * c.h, r = c.ppm * (0.08 + c.rand() * 0.3), R = Math.ceil(r * 1.4);
      for (var dy = -R; dy <= R; dy++) for (var dx = -R; dx <= R; dx++) { var i = I(c, cx + dx, cy + dy), d = Math.hypot(dx, dy) / r + (sh[i] - 0.5) * 0.7;
        if (d < 1) { mix(c, i, col, a * (1 - d * 0.5)); if (shine) c.S[i] = Math.max(c.S[i], shine * (1 - d)); } }
    }
  }
  function scuffMarks(c, n) { // black heel and cart marks on smooth floors
    for (var k = 0; k < n; k++) {
      var cx = c.rand() * c.w, cy = c.rand() * c.h, r = c.ppm * (0.04 + c.rand() * 0.12), a0 = c.rand() * 6.3, sweep = 0.6 + c.rand() * 1.5;
      for (var s = 0; s < 30; s++) { var a = a0 + sweep * s / 30, i = I(c, cx + Math.cos(a) * r, cy + Math.sin(a) * r); mix(c, i, [20, 20, 20], 0.3); }
    }
  }
  function tyreMarks(c, n) {
    for (var k = 0; k < n; k++) {
      var x0 = c.rand() * c.w, y0 = c.rand() * c.h, len = c.ppm * (0.8 + c.rand() * 2), bend = (c.rand() - 0.5) * 0.004, gap = c.ppm * 0.6, tw = Math.round(c.ppm * 0.09);
      for (var s = 0; s < len; s++) { var dy = bend * s * s; for (var t = 0; t < tw; t++) { mix(c, I(c, x0 + s, y0 + dy + t), [24, 22, 20], 0.16); mix(c, I(c, x0 + s, y0 + dy + gap + t), [24, 22, 20], 0.16); } }
    }
  }
  function wearPolish(c, w) { // walked-on lanes: raised parts worn bright and shiny, low parts keep dirt
    if (w <= 0) return;
    var tr = noise(c, 1.0, 1.0, 3);
    for (var i = 0; i < c.N; i++) { var t = sstep(0.45, 0.75, tr[i]) * w, hi = clamp((c.H[i] - 0.55) * 4, 0, 1); if (hi > 0) { mix(c, i, BARE, 0.3 * t * hi); c.S[i] = Math.min(1, c.S[i] + 0.3 * t * hi); } }
  }

  // ---- finish: grain, cavity dirt, chips, streaks, rust, mould ----
  function finish(c, mat, x) {
    var M = MAT[mat] || MAT.paint, w = x.wear, i, n = c.N;
    var tone = noise(c, 1.1, 1.1, 3), grain = M.aniso ? noise(c, M.aniso, 0.012, 2) : noise(c, 0.02, 0.02, 2);
    for (i = 0; i < n; i++) { var g = grain[i] - 0.5; mul(c, i, (1 + (tone[i] - 0.5) * M.tone * 2) * (1 + g * M.grain * 2)); c.H[i] += g * M.gh; c.S[i] *= 1 + g * 2 * (M.gs || 0.05) / Math.max(0.05, M.spec); }
    // dirt settles in cavities (seams, grooves, round bolt rims)
    var B = blur(c, c.H, Math.max(2, Math.round(c.ppm * 0.05)));
    for (i = 0; i < n; i++) { var cav = clamp((B[i] - c.H[i]) * 3.2, 0, 1) * M.cav * (0.45 + 0.55 * w); if (cav > 0) { mix(c, i, DIRT, cav * 0.55); c.S[i] *= 1 - cav * 0.5; } }
    // paint chipped off edges down to the metal
    if (M.chips && w > 0) {
      var cn = noise(c, 0.04, 0.04, 3), thr = 1.15 - 0.45 * w * M.chips;
      for (i = 0; i < n; i++) { var v = c.G[i] * 0.75 + cn[i] * 0.7; if (v > thr) { mix(c, i, BARE, 0.75); c.S[i] = 0.6; c.H[i] -= 0.03; } else if (v > thr - 0.06) { mul(c, i, 0.82); } }
    }
    // grime: big blotches, and vertical run-down streaks on walls
    var bl = noise(c, 0.5, 0.5, 4), wallish = x.surf === 'wall' || x.surf === 'lower';
    var st = wallish ? noise(c, 0.12, 1.2, 3) : null;
    for (i = 0; i < n; i++) {
      var gb = sstep(0.5, 0.8, bl[i]) * w * 0.45, gs = st ? sstep(0.58, 0.85, st[i]) * w * 0.4 : 0, gg = gb + gs;
      if (gg > 0) { mix(c, i, DIRT, gg * 0.6); c.S[i] *= 1 - gg * 0.4; }
    }
    // rust where the metal is bare and wet
    var rust = (M.rusty || 0) + (x.rust || 0);
    if (rust > 0 && w > 0.3) {
      var rn = noise(c, 0.15, wallish ? 0.6 : 0.15, 3);
      for (i = 0; i < n; i++) { var rv = sstep(0.62, 0.85, rn[i] + c.G[i] * 0.15 + clamp((B[i] - c.H[i]) * 2, 0, 0.3)) * rust * (w - 0.3); if (rv > 0) { mix(c, i, rn[i] > 0.75 ? RUSTD : RUST, rv * 0.8); c.S[i] *= 1 - rv * 0.7; } }
    }
    // wet rooms: mould in the low joints, limescale bloom
    if (x.wet) {
      var mn = noise(c, 0.2, 0.2, 3);
      for (i = 0; i < n; i++) { var low = c.H[i] < 0.3 ? 1 : 0, m = sstep(0.5, 0.75, mn[i]) * w; if (low && m > 0) mix(c, i, MOULD, m * 0.8); else if (m > 0.3 && !low) mix(c, i, LIME, (m - 0.3) * 0.12); }
    }
    if (w > 0) for (i = 0; i < n; i++) { var C = c.C, l = C[i * 3] * 0.3 + C[i * 3 + 1] * 0.59 + C[i * 3 + 2] * 0.11, k = 0.06 + 0.12 * w; for (var ch = 0; ch < 3; ch++) C[i * 3 + ch] = (C[i * 3 + ch] + (l - C[i * 3 + ch]) * k) * (1 - 0.06 * w); }
  }

  // ---- output ----
  function out(c, halfData) {
    function cv(W, Hh, fill) {
      var e = document.createElement('canvas'); e.width = W; e.height = Hh;
      var g = e.getContext('2d'), img = g.createImageData(W, Hh), d = img.data;
      for (var y = 0; y < Hh; y++) for (var x = 0; x < W; x++) { var o = (y * W + x) * 4; fill(d, o, x, y); d[o + 3] = 255; }
      g.putImageData(img, 0, 0); return e;
    }
    function b(v) { return v < 0 ? 0 : v > 255 ? 255 : Math.round(v); }
    var C = c.C, H = c.H, S = c.S, E = c.E, w = c.w, h = c.h, half = halfData && w % 2 === 0 && h % 2 === 0;
    function avg(A, x, y) { if (!half) return A[y * w + x]; var i = (2 * y) * w + 2 * x; return (A[i] + A[i + 1] + A[i + w] + A[i + w + 1]) / 4; }
    var hw = half ? w / 2 : w, hh = half ? h / 2 : h;
    return {
      map: cv(w, h, function (d, o, x, y) { var i = (y * w + x) * 3; d[o] = b(C[i]); d[o + 1] = b(C[i + 1]); d[o + 2] = b(C[i + 2]); }),
      bump: cv(hw, hh, function (d, o, x, y) { d[o] = d[o + 1] = d[o + 2] = b(avg(H, x, y) * 255); }),
      spec: cv(hw, hh, function (d, o, x, y) { d[o] = d[o + 1] = d[o + 2] = b(avg(S, x, y) * 255); }),
      emit: E ? cv(w, h, function (d, o, x, y) { var i = (y * w + x) * 3; d[o] = b(E[i]); d[o + 1] = b(E[i + 1]); d[o + 2] = b(E[i + 2]); }) : null
    };
  }

  // The material each painter's surface takes (a skin surface's `mat` wins)
  var MAT_OF = { board: 'paint', acoustic: 'acoustic', concrete: 'concrete', armour: 'powder', stiffeners: 'powder', columns: 'powder', bars: 'powder',
    riveted: 'sheet', corrugated: 'sheet', bumper: 'sheet', seamless: 'gloss', tiles: 'ceramic', modular: 'powder', fluted: 'powder', hazard: 'powder',
    louvres: 'powder', quilted: 'leather', fabric: 'fabric', carpet: 'carpet', checker: 'steel', plate: 'powder', deck: 'paint', grating: 'steel',
    vinyl: 'vinyl', studs: 'rubber', grid: 'acoustic', plates: 'powder', pipes: 'powder', trusses: 'sheet', trim: 'powder' };

  // skin: a CONFIG.look.sectorSkins skin; surface: wall | lower | trim | floor | ceiling; P: { ppm, span }; seed: number
  function paint(skin, surface, P, seed) {
    var o = skin[surface], sp = P.span[surface], c = Cv(sp[0], sp[1], P.ppm, o.c, rng(seed));
    var x = { surf: surface, wear: surface === 'trim' ? skin.wear * 0.6 : skin.wear, wet: !!skin.wet, rust: skin.rust || 0, skin: skin };
    var p = surface === 'trim' ? 'trim' : o.p, fn = surface === 'trim' ? null : surface === 'floor' ? FLOOR[p] : surface === 'ceiling' ? CEIL[p] : WALL[p];
    if (surface === 'trim') trim(c, o);
    else if (fn) fn(c, o, x);
    else throw new Error('SkinPaint: no ' + surface + ' painter "' + p + '" (skin ' + skin.id + ')');
    finish(c, o.mat || MAT_OF[p] || 'paint', x);
    return out(c, P.halfData !== false);
  }

  return { paint: paint, painters: { wall: Object.keys(WALL), floor: Object.keys(FLOOR), ceiling: Object.keys(CEIL) }, MAT: MAT };
})();
