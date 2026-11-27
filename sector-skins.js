// 2026-11-17: Sector skins. Several textures per Sector (CONFIG.look.sectorSkins), so rooms of the same Sector can differ.
// Each skin paints five surfaces: wall, lower, trim, floor, ceiling. Same 64 px / 2 m pixel size as the other textures,
// with a bump map, a shine map and a glow map (small lights), built on the TextureVariants painter kit.
// SectorSkins.skinFor(space) -> skin or null (null = keep the normal textures); space.roomKind narrows the auto pick (R694)
// SectorSkins.material(skinId, surface) -> THREE.MeshPhongMaterial (cached)
// SectorSkins.canvases(skinId, surface) -> { map, bump, spec, emit }
var SectorSkins = (function () {
  var L = TextureVariants.lib, matCache = {}, cvCache = {};
  var SURFACES = ['wall', 'lower', 'trim', 'floor', 'ceiling'];
  function S() { return CONFIG.look.sectorSkins; }
  function rgb(h) { return L.hexRgb(h); }
  function byId(id) {
    var secs = S().sectors, k, i;
    for (k in secs) for (i = 0; i < secs[k].length; i++) if (secs[k][i].id === id) return secs[k][i];
    return null;
  }
  function hash(str) { var h = 2166136261; for (var i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; }

  // The skin a space uses: its BluuPrints pick, else the auto rule. null when its Sector has no skins.
  // 2026-11-23: room skins (`only: true`, e.g. kitchens, showers) go only to rooms of their kind: a Room kind, or a room
  // name that matches CONFIG.look.sectorSkins.byName (any Sector); `alias` maps an old skin id a map file names to a new one.
  function kindOf(sp) {
    if (sp.roomKind) return sp.roomKind;
    var rules = S().byName || [], name = String(sp.label || '');
    for (var i = 0; i < rules.length; i++) if (new RegExp(rules[i].match, 'i').test(name) && !(rules[i].not && new RegExp(rules[i].not, 'i').test(name))) return rules[i].kind;
    return null;
  }
  function roomSkins(kind) { // skins made only for this kind of room, from every Sector
    var secs = S().sectors, out = [], k;
    for (k in secs) secs[k].forEach(function (q) { if (q.only && q.kinds && q.kinds.indexOf(kind) >= 0) out.push(q); });
    return out;
  }
  function skinFor(sp) {
    var cfg = S(); if (!cfg || !cfg.on || !sp) return null;
    var id = sp.skin && cfg.alias && cfg.alias[sp.skin] && sp.skinAny ? cfg.alias[sp.skin] : sp.skin;
    if (id && sp.skinAny) { var any = byId(id); if (any) return any; } // 2026-11-21: a carved public bathroom takes the Showers' skin from any Sector (map-loader cellLooks)
    var list = cfg.sectors[sp.sector]; if (!list || !list.length) return null;
    if (id) {
      var pick = list.filter(function (k) { return k.id === id; })[0];
      if (pick) return pick;
    }
    var kind = kindOf(sp), key = String(sp.group || sp.id);
    if (kind) { // F0 / S1 (R694): only the skins made for this kind of room, when there are any (its Sector's first, then room skins)
      var fit = list.filter(function (k) { return k.kinds && k.kinds.indexOf(kind) >= 0; });
      if (!fit.length) fit = roomSkins(kind);
      if (fit.length) return cfg.auto === 'first' ? fit[0] : fit[hash(key) % fit.length];
    }
    var gen = list.filter(function (k) { return !k.only; }); if (gen.length) list = gen;
    if (cfg.auto === 'first') return list[0];
    return list[hash(key) % list.length];
  }

  // ---- small helpers ----
  function rect(c, x0, y0, w, h, col, a, H, Sh) {
    for (var y = y0; y < y0 + h; y++) for (var x = x0; x < x0 + w; x++) {
      if (col) c.mix(x, y, col, a == null ? 1 : a);
      if (H != null) c.setH(x, y, H);
      if (Sh != null) c.setS(x, y, Sh);
    }
  }
  function fillS(c, v) { c.each(function (x, y) { c.setS(x, y, v); }); }
  function mottle(c, k) { c.each(function (x, y) { c.mul(x, y, 1 + (c.rand() - 0.5) * k); }); }
  // Small lights in a wall's panel at x0 (32 px wide): a vertical slit, two dots or a horizontal bar
  function panelLights(c, lt, x0) {
    if (!lt) return;
    var col = rgb(lt.c), a = lt.a == null ? 0.5 : lt.a, y;
    if (lt.kind === 'slit') for (y = 8; y < 22; y++) { c.glow(x0 + 16, y, col, a); c.setH(x0 + 16, y, 0.3); c.mul(x0 + 15, y, 0.6); c.mul(x0 + 17, y, 0.6); }
    else if (lt.kind === 'dots') [[6, 52], [9, 52]].forEach(function (p) { c.glow(x0 + p[0], p[1], col, a); c.glow(x0 + p[0] + 1, p[1], col, a * 0.8); });
    else for (var x = x0 + 6; x < x0 + 26; x++) { c.glow(x, 10, col, a); c.mul(x, 9, 0.6); c.mul(x, 11, 0.7); c.setH(x, 10, 0.35); }
  }
  function band(c, b) {
    if (!b) return;
    var col = rgb(b.c);
    for (var y = b.y; y < b.y + b.h; y++) for (var x = 0; x < c.n; x++) {
      c.mix(x, y, col, 0.92); c.setH(x, y, 0.66);
      if (y === b.y) c.mul(x, y, 1.15); else if (y === b.y + b.h - 1) c.mul(x, y, 0.75);
    }
  }

  // ---- wall and lower painters ----
  var WALL = {
    panels: function (c, o) {
      var n = c.n, h = n / 2;
      fillS(c, 0.3);
      for (var p = 0; p < 2; p++) {
        var x0 = p * h;
        if (o.inset) rect(c, x0 + 6, 14, h - 12, 26, rgb(o.inset), 0.92);
        L.panel(c, x0, 0, h, n, { raise: 0.62, ao: 3 });
        if (o.inset) L.panel(c, x0 + 6, 14, h - 12, 26, { raise: 0.72, ao: 1 });
        [[3, 3], [h - 4, 3], [3, n - 4], [h - 4, n - 4]].forEach(function (r) { L.rivet(c, x0 + r[0], r[1]); });
        L.edgeWear(c, x0, 0, h, n, 0.2);
      }
      band(c, o.band);
      for (p = 0; p < 2; p++) panelLights(c, o.lights, p * h);
    },
    ribs: function (c, o) {
      var n = c.n, s = o.step || 8;
      fillS(c, 0.35);
      c.each(function (x, y) {
        var t = (x % s) / s, k = 0.78 + 0.4 * Math.sin(t * Math.PI);
        c.mul(x, y, k); c.setH(x, y, 0.3 + 0.55 * Math.sin(t * Math.PI));
        if (x % s === 0) { c.mul(x, y, 0.55); c.setH(x, y, 0.1); }
      });
      for (var x = 0; x < n; x++) { c.mul(x, 0, 0.45); c.setH(x, 0, 0.05); c.mul(x, 1, 1.15); }
      for (x = 2; x < n; x += 16) L.rivet(c, x, 3);
      if (o.lights) { panelLights(c, o.lights, 0); panelLights(c, o.lights, 32); }
    },
    louvres: function (c, o) {
      var n = c.n, h = n / 2, frame = rgb(o.frame || o.c);
      fillS(c, 0.3);
      for (var p = 0; p < 2; p++) {
        var x0 = p * h;
        c.each(function (x, y) {
          if (x < x0 || x >= x0 + h) return;
          var inner = x >= x0 + 4 && x < x0 + h - 4 && y >= 6 && y < n - 6;
          if (!inner) { c.mix(x, y, frame, 1); return; }
          var r = (y - 6) % 4;
          if (r === 0) { c.mul(x, y, 1.25); c.setH(x, y, 0.8); }
          else if (r === 1) c.setH(x, y, 0.7);
          else if (r === 2) { c.mul(x, y, 0.8); c.setH(x, y, 0.55); }
          else { c.mul(x, y, 0.3); c.setH(x, y, 0.1); c.setS(x, y, 0.1); }
        });
        L.panel(c, x0, 0, h, n, { raise: 0.62, ao: 1 });
        [[2, 2], [h - 3, 2], [2, n - 3], [h - 3, n - 3]].forEach(function (r) { L.rivet(c, x0 + r[0], r[1]); });
      }
    },
    tiles: function (c, o) { tiles(c, o, true); },
    planks: function (c, o) { planks(c, o, false); },
    pilasters: function (c, o) {
      var n = c.n, h = n / 2, col = rgb(o.col || o.c);
      WALL.panels(c, { band: o.band });
      for (var p = 0; p < 2; p++) {
        var cx = p * h; // a column over each panel seam, 10 px wide
        for (var y = 0; y < n; y++) for (var dx = -5; dx < 5; dx++) {
          var x = cx + dx;
          c.mix(x, y, col, 1); c.setH(x, y, 0.85); c.setS(x, y, 0.35);
          if (dx === -5) { c.mul(x, y, 0.5); c.setH(x, y, 0.4); }
          else if (dx === -4) c.mul(x, y, 1.25);
          else if (dx === 4) { c.mul(x, y, 0.55); c.setH(x, y, 0.45); }
          else if (dx === 3) c.mul(x, y, 0.8);
        }
        for (var x2 = cx - 4; x2 < cx + 4; x2++) { c.mul(x2, 0, 0.6); c.mul(x2, 1, 1.2); } // capital seam
        L.hexBolt(c, cx - 1, 5); L.hexBolt(c, cx - 1, n - 7);
        if (o.lights) {
          var lc = rgb(o.lights.c), a = o.lights.a == null ? 0.5 : o.lights.a;
          if (o.lights.kind === 'dots') { c.glow(cx, 30, lc, a); c.glow(cx, 34, lc, a * 0.6); }
          else for (y = 18; y < 46; y++) { c.glow(cx, y, lc, a); c.setH(cx, y, 0.5); }
        }
      }
    },
    bars: function (c, o) { // the Brig: cell fronts, round bars over the dark of the cell, flat crossbars, a frame between cells
      var n = c.n, h = n / 2, bar = rgb(o.bar || 0x888888), b = c.base;
      fillS(c, 0.3);
      for (var p = 0; p < 2; p++) {
        var x0 = p * h;
        c.each(function (x, y) {
          if (x < x0 + 4 || x >= x0 + h - 4) return; // frame
          var lx = (x - x0 - 4) % 4, cross = (y % 32) < 3;
          if (cross) { c.set(x, y, bar); c.mul(x, y, (y % 32) === 0 ? 1.2 : (y % 32) === 2 ? 0.7 : 1); c.setH(x, y, 0.95); c.setS(x, y, 0.55); return; }
          if (lx < 2) { c.set(x, y, bar); c.mul(x, y, lx === 0 ? 1.15 : 0.75); c.setH(x, y, 0.9); c.setS(x, y, 0.6); return; }
          c.set(x, y, [b[0] * 0.1, b[1] * 0.1, b[2] * 0.1]); c.setH(x, y, 0); c.setS(x, y, 0.05);
        });
        L.panel(c, x0, 0, h, n, { raise: 0.7, ao: 1 });
        [[1, 6], [h - 3, 6], [1, n - 8], [h - 3, n - 8]].forEach(function (r) { L.hexBolt(c, x0 + r[0], r[1]); });
      }
    },
    // F1 (2026-11-18, R696, refs 5, 8, 12): cast concrete panels, 1 m wide, with form-tie holes and a pour line; o.band as panels
    concrete: function (c, o) {
      var n = c.n, h = n / 2, m = L.noiseField(n, 6, c.rand), f = L.noiseField(n, 16, c.rand);
      c.each(function (x, y) { var k = 0.9 + m(x, y) * 0.12 + (f(x, y) - 0.5) * 0.08; c.mul(x, y, k); c.setH(x, y, 0.48 + (f(x, y) - 0.5) * 0.12); c.setS(x, y, 0.18); });
      for (var p = 0; p < 2; p++) {
        var x0 = p * h;
        for (var y = 0; y < n; y++) { c.mul(x0, y, 0.6); c.setH(x0, y, 0.2); c.mul(x0 + 1, y, 1.06); }  // panel joint
        [[8, 10], [h - 9, 10], [8, n - 12], [h - 9, n - 12]].forEach(function (t) { c.mul(x0 + t[0], t[1], 0.45); c.setH(x0 + t[0], t[1], 0.15); c.mul(x0 + t[0] + 1, t[1] + 1, 1.12); }); // form ties
      }
      for (var x = 0; x < n; x++) if (c.rand() < 0.8) { c.mul(x, 42, 0.86); c.addH(x, 42, -0.05); } // pour line
      for (var i = 0; i < 40; i++) { var px = L.ri(c, 0, n), py = L.ri(c, 0, n); c.mul(px, py, 0.7); c.addH(px, py, -0.12); } // air pockets
      band(c, o.band);
    },
    hazard: function (c, o) {
      var n = c.n, st = rgb(o.stripe), dk = rgb(o.dark || 0x161616), chips = L.noiseField(n, 10, c.rand);
      fillS(c, 0.3);
      c.each(function (x, y) {
        if (y < 4 || y >= n - 4) return; // plain frame top and bottom
        c.mix(x, y, ((x + y) % 16) < 8 ? st : dk, 0.95); c.setH(x, y, 0.62);
        if (chips(x, y) > 0.8) { c.mix(x, y, L.BARE, 0.6); c.setS(x, y, 0.8); c.setH(x, y, 0.55); }
      });
      for (var x = 0; x < n; x++) { c.mul(x, 3, 0.5); c.mul(x, 4, 1.2); c.mul(x, n - 4, 0.6); }
      L.panel(c, 0, 0, n, n, { raise: 0.6, ao: 1 });
    }
  };

  function tiles(c, o, wall) {
    var n = c.n, s = o.size || 8, gr = rgb(o.grout || 0x555555), c2 = o.c2 ? rgb(o.c2) : null, bnd = o.band, bc = bnd ? rgb(bnd.c) : null;
    var tint = {};
    c.each(function (x, y) {
      var tx = Math.floor(x / s), ty = Math.floor(y / s), key = tx + ',' + ty;
      if (tint[key] == null) tint[key] = 1 + (c.rand() - 0.5) * 0.1;
      var gx = x % s === 0, gy = y % s === 0;
      if (gx || gy) { c.set(x, y, gr); c.setH(x, y, 0.3); c.setS(x, y, 0.15); return; }
      if (c2 && (tx + ty) % 2) c.mix(x, y, c2, 1);
      if (bc && y >= bnd.y && y < bnd.y + bnd.h) c.mix(x, y, bc, 0.92);
      c.mul(x, y, tint[key]);
      c.setH(x, y, 0.62); c.setS(x, y, o.shine === false ? 0.3 : 0.62);
      if (x % s === 1 || y % s === 1) c.mul(x, y, 1.1); // glaze catches the light on the top-left edge
      else if (x % s === s - 1 || y % s === s - 1) c.mul(x, y, 0.9);
    });
    for (var i = 0; i < (wall ? 3 : 5); i++) { // a few cracked tiles
      var cx = L.ri(c, 0, n), cy = L.ri(c, 0, n), a = c.rand() * Math.PI;
      for (var k = 0; k < 5 + c.rand() * 6; k++) { var px = Math.round(cx + Math.cos(a) * k), py = Math.round(cy + Math.sin(a) * k); c.mul(px, py, 0.55); c.addH(px, py, -0.2); if (c.rand() < 0.3) a += (c.rand() - 0.5); }
    }
  }
  function planks(c, o, horiz) {
    var n = c.n, w = o.w || 8, c2 = rgb(o.c2 || o.c), frame = o.frame ? rgb(o.frame) : null;
    var info = {};
    c.each(function (x, y) {
      var u = horiz ? y : x, v = horiz ? x : y, pi = Math.floor(u / w), lu = u % w;
      var p = info[pi] || (info[pi] = { tint: 0.88 + c.rand() * 0.24, alt: c.rand() < 0.5, end: L.ri(c, 0, n - 1), ph: c.rand() * 6.3, ph2: c.rand() * 6.3 });
      if (p.alt) c.mix(x, y, c2, 1);
      var g = 0.5 + 0.5 * Math.sin(lu * 2.1 + 1.4 * Math.sin(2 * Math.PI * v / n * 2 + p.ph) + p.ph2);
      c.mul(x, y, p.tint * (0.86 + 0.22 * g) * (1 + (c.rand() - 0.5) * 0.06));
      c.setH(x, y, 0.58 + 0.06 * g); c.setS(x, y, 0.3 + 0.25 * g);
      if (lu === 0) { c.mul(x, y, 0.4); c.setH(x, y, 0.15); c.setS(x, y, 0.1); }
      else if (lu === 1) c.mul(x, y, 1.1);
      if (v === p.end) { c.mul(x, y, 0.45); c.setH(x, y, 0.2); }
    });
    if (frame) for (var fx = 0; fx < n; fx += 32) { // metal posts over the fake wood (image 8)
      rect(c, fx - 2, 0, 4, n, frame, 1, 0.8, 0.5);
      for (var y = 0; y < n; y++) { c.mul(fx - 2, y, 1.25); c.mul(fx + 1, y, 0.6); }
      L.rivet(c, fx - 1, 6); L.rivet(c, fx - 1, n - 8);
    }
  }

  // ---- floor painters ----
  function floorLine(c, ln) {
    if (!ln) return;
    var n = c.n, h = n / 2, col = rgb(ln.c), x, y;
    function paint(px, py) { c.mix(px, py, col, 0.85); c.setS(px, py, 0.4); }
    if (ln.kind === 'dash') { for (x = 0; x < n; x++) if (x % 10 < 6) { paint(x, h - 1); paint(x, h); } }
    else if (ln.kind === 'edge') {
      for (var py = 0; py < 2; py++) for (var px = 0; px < 2; px++) for (var k = 4; k < h - 4; k++) {
        paint(px * h + k, py * h + 4); paint(px * h + k, py * h + h - 5); paint(px * h + 4, py * h + k); paint(px * h + h - 5, py * h + k);
      }
    } else for (x = 0; x < n; x++) { paint(x, h - 1); paint(x, h); }
  }
  function treadStuds(c, x0, y0, w, h) {
    for (var ty = y0; ty < y0 + h; ty += 8) for (var tx = x0; tx < x0 + w; tx += 8) {
      var flip = ((tx + ty) / 8) % 2 === 0;
      for (var s = 0; s < 4; s++) {
        var x = tx + 2 + s, y = ty + (flip ? 2 + s : 5 - s);
        c.mul(x, y, 1.22); c.setH(x, y, 0.85); c.mul(x + 1, y + 1, 0.65); c.setH(x + 1, y + 1, 0.42);
      }
    }
  }
  var FLOOR = {
    plate: function (c, o) {
      var n = c.n, h = n / 2;
      fillS(c, 0.3);
      for (var py = 0; py < 2; py++) for (var px = 0; px < 2; px++) {
        L.panel(c, px * h, py * h, h, h, { raise: 0.5, ao: 2 });
        [[2, 2], [h - 3, 2], [2, h - 3], [h - 3, h - 3]].forEach(function (r) { L.rivet(c, px * h + r[0], py * h + r[1]); });
      }
      if (o.tread) treadStuds(c, 0, 0, n, n);
      floorLine(c, o.line);
    },
    tread: function (c, o) {
      var n = c.n, h = n / 2;
      fillS(c, 0.4);
      for (var py = 0; py < 2; py++) for (var px = 0; px < 2; px++) L.panel(c, px * h, py * h, h, h, { raise: 0.5, ao: 1 });
      treadStuds(c, 0, 0, n, n);
      floorLine(c, o.line);
    },
    lino: function (c, o) {
      var n = c.n, h = n / 2, m = L.noiseField(n, 8, c.rand);
      c.each(function (x, y) { c.mul(x, y, 0.94 + m(x, y) * 0.1); c.setH(x, y, 0.5); c.setS(x, y, o.shine === false ? 0.3 : 0.6); });
      for (var x = 0; x < n; x++) { c.mul(x, 0, 0.7); c.setH(x, 0, 0.42); c.mul(0, x, 0.7); c.setH(0, x, 0.42); } // sheet seams
      if (o.line) for (x = 0; x < n; x++) for (var y = h - 1; y <= h; y++) { c.mix(x, y, rgb(o.line.c), 0.9); }
    },
    tiles: function (c, o) { tiles(c, o, false); },
    planks: function (c, o) { planks(c, o, true); },
    // F1 (2026-11-18, S4, refs 5, 12): office carpet tiles, 0.5 m (16 px), each laid a quarter turn from its neighbours, so the
    // pile catches the light in a checker; c2 = every other tile's tint; fleck = a speckle colour; ring = { c, r, w } a ring
    // centred on the 2 m repeat (meeting rooms: the ring pattern of ref 5, every 2 m). Matt, nearly flat.
    carpet: function (c, o) {
      var n = c.n, s = o.size || 16, c2 = o.c2 ? rgb(o.c2) : null, fl = o.fleck ? rgb(o.fleck) : null, seam = rgb(o.seam || 0x1e1e18);
      var tint = {};
      c.each(function (x, y) {
        var tx = Math.floor(x / s), ty = Math.floor(y / s), key = tx + ',' + ty, turn = (tx + ty) % 2, lx = x % s, ly = y % s;
        if (tint[key] == null) tint[key] = 1 + (c.rand() - 0.5) * 0.07;
        if (c2 && turn) c.mix(x, y, c2, 1);
        var along = turn ? lx : ly, pile = 0.94 + 0.07 * Math.sin(along * 1.9 + (turn ? y : x) * 0.35) + (c.rand() - 0.5) * 0.08;
        c.mul(x, y, tint[key] * pile); c.setH(x, y, 0.5 + (pile - 0.94) * 0.6); c.setS(x, y, 0.06 + c.rand() * 0.04);
        if (fl && c.rand() < 0.07) c.mix(x, y, fl, 0.5);
        if (lx === 0 || ly === 0) { c.mix(x, y, seam, 0.35); c.setH(x, y, 0.42); }
      });
      if (o.ring) {
        var rc = rgb(o.ring.c), r = o.ring.r || 26, w = o.ring.w || 2;
        c.each(function (x, y) { var d = Math.hypot(x + 0.5 - n / 2, y + 0.5 - n / 2); if (Math.abs(d - r) < w / 2) { c.mix(x, y, rc, 0.85); c.setS(x, y, 0.08); } });
      }
    },
    grating: function (c, o) {
      var n = c.n, h = n / 2, b = c.base;
      c.each(function (x, y) {
        var frame = (x % h < 2) || (y % h < 2), bar = frame || (y % 6 < 2) || (x % 12 === 0);
        if (!bar) { var k = (y >= 18 && y <= 23) ? 0.26 : 0.12; c.set(x, y, [b[0] * k, b[1] * k, b[2] * k]); c.setH(x, y, 0); c.setS(x, y, 0.1); return; }
        var kk = (y % 6 === 0 || y % h === 0) ? 1.25 : 0.85; if (frame) kk *= 1.1;
        c.set(x, y, [b[0] * kk, b[1] * kk, b[2] * kk]); c.setH(x, y, frame ? 1 : 0.9); c.setS(x, y, 0.45);
      });
    }
  };

  // ---- ceiling painters ----
  function ceilLight(c, lt, x0, y0) {
    if (!lt) return;
    var col = rgb(lt.c), a = lt.a == null ? 0.4 : lt.a, x, y;
    function lit(px, py, k) { c.glow(px, py, col, a * (k || 1)); c.setH(px, py, 0.4); c.setS(px, py, 0.6); }
    if (lt.shape === 'square') {
      for (y = y0 + 8; y < y0 + 24; y++) for (x = x0 + 8; x < x0 + 24; x++) {
        if (x === x0 + 8 || y === y0 + 8 || x === x0 + 23 || y === y0 + 23) { c.mul(x, y, 0.5); continue; }
        lit(x, y, ((x - x0) % 5 === 0 || (y - y0) % 5 === 0) ? 0.6 : 1);
      }
    } else if (lt.shape === 'ring') {
      for (var i = 0; i < 140; i++) { var t = i / 140 * Math.PI * 2; for (var r = 8; r < 10.5; r += 0.7) lit(Math.round(x0 + 16 + Math.cos(t) * r), Math.round(y0 + 16 + Math.sin(t) * r)); }
    } else if (lt.shape === 'bars') {
      for (x = x0 + 5; x < x0 + 27; x++) { lit(x, y0 + 10); lit(x, y0 + 11); lit(x, y0 + 21); lit(x, y0 + 22); c.mul(x, y0 + 9, 0.6); c.mul(x, y0 + 23, 0.6); }
    } else if (lt.shape === 'caged') { // a strip behind a wire cage (the Brig)
      for (x = x0 + 4; x < x0 + 60; x++) for (y = y0 + 13; y < y0 + 19; y++) {
        if (x % 4 === 0 || y === y0 + 13 || y === y0 + 18) { c.mul(x, y, 0.45); c.setH(x, y, 0.75); continue; }
        lit(x, y, y === y0 + 15 || y === y0 + 16 ? 1 : 0.55);
      }
    } else { // strip
      for (x = x0 + 4; x < x0 + 60; x++) { lit(x, y0 + 15); lit(x, y0 + 16); c.mul(x, y0 + 14, 0.55); c.mul(x, y0 + 17, 0.55); }
    }
  }
  var CEIL = {
    panels: function (c, o) {
      var n = c.n, h = n / 2;
      fillS(c, 0.25);
      for (var py = 0; py < 2; py++) for (var px = 0; px < 2; px++) panel4(c, px, py, h);
      L.slots(c, h + 6, h + 6, h - 12, 6, 3);
      ceilLight(c, o.light, 0, 0);
    },
    pipes: function (c, o) {
      var n = c.n, h = n / 2, pc = rgb(o.pipe || 0x555555);
      fillS(c, 0.2);
      for (var py = 0; py < 2; py++) for (var px = 0; px < 2; px++) panel4(c, px, py, h);
      [[38, 8], [50, 5]].forEach(function (pp) { // two pipe runs
        for (var y = pp[0]; y < pp[0] + pp[1]; y++) for (var x = 0; x < n; x++) {
          var t = (y - pp[0] + 0.5) / pp[1], s = Math.sin(t * Math.PI);
          c.mix(x, y, pc, 1); c.mul(x, y, 0.55 + 0.7 * s); c.setH(x, y, 0.5 + 0.5 * s); c.setS(x, y, 0.3 + 0.4 * s);
        }
        for (var bx = 6; bx < n; bx += 32) for (y = pp[0] - 1; y <= pp[0] + pp[1]; y++) { c.mul(bx, y, 0.5); c.mul(bx + 1, y, 0.7); c.setH(bx, y, 1); }
      });
      ceilLight(c, o.light, 0, 0);
    },
    beams: function (c, o) {
      var n = c.n, h = n / 2, bc = rgb(o.beam || 0x444444);
      fillS(c, 0.2);
      for (var py = 0; py < 2; py++) for (var px = 0; px < 2; px++) panel4(c, px, py, h);
      for (var y = 0; y < 8; y++) for (var x = 0; x < n; x++) {
        c.mix(x, y, bc, 1); c.setH(x, y, 0.95); c.setS(x, y, 0.3);
        if (y === 0) c.mul(x, y, 1.2); else if (y === 7) c.mul(x, y, 0.5); else c.mul(x, y, 0.92 + 0.12 * Math.sin(x * 0.9 + y * 2));
      }
      for (x = 4; x < n; x += 16) L.hexBolt(c, x, 3);
      ceilLight(c, o.light, 0, 18);
    },
    // F1 (2026-11-18, S4, refs 5, 12): a dropped ceiling grid. 0.5 m acoustic tiles (16 px, stippled) in pale T-bars (o.bar);
    // light panels in the grid (o.light.shape: 'panel' = 1 x 0.5 m, 'square' = 1 x 1 m, 'strip' = a 2 m run of narrow panels),
    // with a prismatic diffuser; o.light.every = 2 puts a panel in every other 2 m repeat's row only (fewer lights)
    grid: function (c, o) {
      var n = c.n, s = 16, bar = rgb(o.bar || 0x9a9a90);
      fillS(c, 0.15);
      c.each(function (x, y) {
        var lx = x % s, ly = y % s;
        if (lx === 0 || ly === 0) { c.mix(x, y, bar, 1); c.setH(x, y, 0.75); c.setS(x, y, 0.45); return; }
        if (lx === 1 || ly === 1) { c.mul(x, y, 0.72); c.setH(x, y, 0.38); return; }             // shadow under the bar
        c.setH(x, y, 0.45 + (c.rand() < 0.18 ? -0.12 : 0)); if (c.rand() < 0.18) c.mul(x, y, 0.86); // pitted tile
      });
      var lt = o.light; if (!lt) return;
      var col = rgb(lt.c), a = lt.a == null ? 0.4 : lt.a, rects = { panel: [[17, 17, 31, 15]], square: [[17, 17, 31, 31]], strip: [[1, 22, 63, 5]] }[lt.shape || 'panel'] || [];
      rects.forEach(function (r) {
        for (var y = r[1]; y < r[1] + r[3]; y++) for (var x = r[0]; x < r[0] + r[2]; x++) {
          if ((x % s) === 0 && lt.shape === 'strip') { c.mix(x, y, bar, 1); continue; }
          var k = ((x + y) % 3 === 0) ? 0.7 : 1; c.glow(x, y, col, a * k); c.setH(x, y, 0.4); c.setS(x, y, 0.6);
        }
      });
    }
  };
  function panel4(c, px, py, h) {
    L.panel(c, px * h, py * h, h, h, { raise: 0.55, ao: 3 });
    [[2, 2], [h - 3, 2], [2, h - 3], [h - 3, h - 3]].forEach(function (r) { L.rivet(c, px * h + r[0], py * h + r[1]); });
  }

  function trim(c, o) {
    fillS(c, 0.4); mottle(c, 0.08);
    if (o.stripe) c.each(function (x, y) { if (((x + y) % 12) >= 6) { c.set(x, y, [24, 24, 24]); c.setS(x, y, 0.3); } });
    c.each(function (x, y) { if (y % 32 === 0) { c.mul(x, y, 0.6); c.setH(x, y, 0.3); } });
  }

  // ---- wear: grime, rust, drips, stains. 0 = clean, 1 = the worst of the ship ----
  function wear(c, w, surface, pat) {
    var n = c.n, i;
    L.grime(c, 0.2 + 0.5 * w, 0.5);
    if (pat === 'carpet') { // F1: carpet takes stains and flattened, darker traffic patches, not scratches or rust
      for (i = 0; i < Math.round(3 + w * 6); i++) { var cx = L.ri(c, 0, n), cy = L.ri(c, 0, n), r = 1.5 + c.rand() * 3.5 * w;
        for (var yy = -6; yy <= 6; yy++) for (var xx = -6; xx <= 6; xx++) { var d = Math.hypot(xx, yy); if (d < r) c.mul(cx + xx, cy + yy, 0.78 + 0.18 * d / r); } }
      c.desat(0.08 + 0.15 * w, 1 - 0.1 * w); return;
    }
    L.scratches(c, Math.round(3 + 12 * w), surface === 'floor' ? 9 : 6);
    if (surface === 'wall' || surface === 'lower') {
      for (i = 0; i < Math.round(w * 5); i++) L.rustStreak(c, L.ri(c, 0, n), L.ri(c, 0, 10), L.ri(c, 6, 10 + Math.round(w * 22)), false);
      for (i = 0; i < Math.round(Math.max(0, w - 0.5) * 8); i++) L.drip(c, L.ri(c, 0, n), 1, L.ri(c, 10, 30));
    } else if (surface === 'floor') {
      for (i = 0; i < Math.round(w * 5); i++) L.corrosion(c, L.ri(c, 0, n), L.ri(c, 0, n), 1.5 + c.rand() * 2.5 * w);
      for (i = 0; i < Math.round(w * 30); i++) c.mul(L.ri(c, 0, n), L.ri(c, 0, n), 0.5); // debris
    } else if (surface === 'ceiling') {
      for (i = 0; i < Math.round(w * 4); i++) L.rustStreak(c, L.ri(c, 0, n), L.ri(c, 0, n), L.ri(c, 4, 12), false);
    }
    c.desat(0.08 + 0.15 * w, 1 - 0.1 * w);
  }

  function canvases(skinId, surface) {
    var key = skinId + '|' + surface;
    if (cvCache[key]) return cvCache[key];
    var skin = byId(skinId), o = skin[surface], T = CONFIG.look.texture, P = S().paint;
    var seed = T.seed * 1013 + hash(key) % 100000;
    if (real()) { // 2026-11-23: the believable painter (skin-paint.js); 2026-11-26: kept in the browser between loads (skin-cache.js)
      var sc = typeof SkinCache !== 'undefined' && SkinCache.on() ? SkinCache.keyOf(skinId, surface, seed, skin, P) : null, kept = sc ? SkinCache.get(sc) : null;
      if (kept) return (cvCache[key] = kept);
      var painted = SkinPaint.paint(skin, surface, P, seed);
      if (sc) SkinCache.put(sc, painted);
      return (cvCache[key] = painted);
    }
    var c = L.Tex(T.size, o.c, L.rng(seed));
    o = Object.assign({ shine: skin.shine ? undefined : false }, o);
    if (surface === 'trim') trim(c, o);
    else if (surface === 'floor') FLOOR[o.p](c, o);
    else if (surface === 'ceiling') CEIL[o.p](c, o);
    else WALL[o.p](c, o);
    wear(c, surface === 'trim' ? skin.wear * 0.6 : skin.wear, surface, o.p);
    return (cvCache[key] = c.out());
  }
  // 2026-11-23: 'real' = SkinPaint (64 px a metre, smooth, 4 m repeat); 'pixel' = the 2026-11-17 painters below (needs the old skin data,
  // history/sector-skins-config-pixel-2026-11-23.js)
  function real() { var P = S().paint; return !!(P && P.style === 'real' && typeof SkinPaint !== 'undefined'); }

  function material(skinId, surface) {
    var key = skinId + '|' + surface;
    if (matCache[key]) return matCache[key];
    var cv = canvases(skinId, surface), M = S().material, skin = byId(skinId), R = real(), P = S().paint;
    var m = new THREE.MeshPhongMaterial({
      map: L.tex(cv.map, R), bumpMap: L.tex(cv.bump, true), bumpScale: R ? (P.bumpScale || M.bumpScale) : M.bumpScale,
      specularMap: L.tex(cv.spec, R), specular: M.specular, shininess: skin.shine ? M.shininess * 1.6 : M.shininess
    });
    if (R) { // smooth, sharp at a slant, one texture over span m (UVs are world m / CONFIG.look.texture.metres)
      var sp = P.span[surface], mt = CONFIG.look.texture.metres;
      [m.map, m.bumpMap, m.specularMap].forEach(function (t) { t.anisotropy = P.anisotropy || 8; t.repeat.set(mt / sp[0], mt / sp[1]); });
    } else m.map.minFilter = THREE.NearestMipmapLinearFilter;
    if (cv.emit) { m.emissiveMap = L.tex(cv.emit, R); m.emissive = new THREE.Color(0xffffff); m.emissiveIntensity = M.emissive; if (R) m.emissiveMap.repeat.copy(m.map.repeat); }
    m.userData.tex = true; m.userData.texKind = 'skin:' + key; m.userData.skin = skinId;
    return (matCache[key] = m);
  }

  // Materials for a space: { wall, wallLower, trim, floor, floorCorridor, ceiling }, or null
  function spaceMaterials(sp) {
    var skin = skinFor(sp); if (!skin) return null;
    var f = material(skin.id, 'floor');
    return { skin: skin, wall: material(skin.id, 'wall'), wallLower: material(skin.id, 'lower'), trim: material(skin.id, 'trim'),
      floor: f, floorCorridor: f, ceiling: material(skin.id, 'ceiling') };
  }

  // 2026-11-17: the lamp colour for a space (its skin's `lamp`, else its Sector's), or null = the normal lamp colour
  function lampColour(sp) {
    var cfg = S(), L2 = cfg && cfg.lamps;
    if (!L2 || !L2.on || !sp || sp.kind === 'airlock') return null;
    var HL = typeof LEVEL !== 'undefined' && LEVEL.hub && CONFIG.hubWalk && CONFIG.hubWalk.lamps; // 2026-11-22 walkable HUB W4: warm tungsten everywhere (R1185)
    if (HL) return HL[sp.sector] != null ? HL[sp.sector] : HL.all;
    var skin = skinFor(sp);
    if (skin && skin.lamp != null) return skin.lamp;
    return L2.sectors[sp.sector] != null ? L2.sectors[sp.sector] : null;
  }
  function list(sector) { var c = S(); return (c && c.sectors[sector]) || []; }
  function sectors() { return Object.keys(S().sectors); }

  return { lampColour: lampColour, kindOf: kindOf, skinFor: skinFor, material: material, canvases: canvases, spaceMaterials: spaceMaterials, list: list, sectors: sectors, byId: byId, SURFACES: SURFACES };
})();
