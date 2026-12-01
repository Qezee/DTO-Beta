// Cycle 2, milestone 1 (Laurent 2026-11-13: R334 to R337): load a BluuPrints map instead of the cycle 1 ship.
// Open the game with ?map=<file name without .json> (needs run.sh, which serves levels/maps/ at /maps/).
// Without ?map= the game page opens CONFIG.level.defaultMap (Ring Station since 2026-11-18); ?map=ship opens the
// cycle 1 ship in level.js (R336: keep it). Test pages without ?map= keep the ship.
// Scope (R335): one floor (the airlock floor). Shaped spaces with straight walls (parts) are built as rectangles joined
// by open seams (2026-11-16); rounded and bevelled corners stay square. Walls, glass windows and wall doors, raised
// floors (any shape), stairs, ramps and railings are built (2026-11-16, see buildWalls and buildPieces below).
// Everything left out is listed in MapLoader.warnings.
var MapLoader = (function () {
  var RAW = null; // 2026-11-26: the loaded map as read (after world flags), for the map sign

  function num(v, d) { return typeof v === 'number' && isFinite(v) ? v : d; }

  // BluuPrints door keys -> the game's fixed lock (DoorRules.runTypes). A map door may say lockType: 'blocked'
  // (a key or the Cutting Torch opens it); otherwise a door with a key is Locked.
  // 2026-11-22 (Laurent): `disabled: true` (BluuPrints "Disabled" box) makes the door Disabled on every run (the Cutting
  // Torch or the Plasma Welder opens it); with a key as well it is Blocked (the key or the Torch opens it).
  function lockOf(d) {
    if (d.lock && typeof d.lock === 'object') return { type: d.lock.type || 'locked', level: d.lock.level || 1, unique: d.lock.unique || null };
    if (!d.key) return d.disabled ? { type: 'disabled', level: 1 } : null;
    var type = d.lockType === 'blocked' || d.disabled ? 'blocked' : 'locked';
    // 2026-11-22 (R1246): no key levels; every lock takes its named key. An old level key on a map gets a placeholder name
    var nm = String(d.keyName || '').trim();
    return { type: type, level: 1, unique: nm || 'TODO_KEY_' + d.id };
  }

  // 2026-11-22 keycards: every key name a map's doors and elevators take (for the keycard colours, KeycardRules.colourOf)
  function keyNamesOf(raw, level) {
    var out = [];
    (function walk(o) {
      if (!o || typeof o !== 'object') return;
      if (Array.isArray(o)) { o.forEach(walk); return; }
      if (o.key || (o.lock && typeof o.lock === 'object')) { var lk = lockOf(o); if (lk && lk.unique && out.indexOf(lk.unique) < 0) out.push(lk.unique); }
      for (var k in o) if (o[k] && typeof o[k] === 'object') walk(o[k]);
    })(raw);
    if (level && level.elevatorKey && out.indexOf(level.elevatorKey) < 0) out.push(level.elevatorKey);
    return out;
  }

  // 2026-11-22 (R1253): the name of the map's elevator key: rules.elevatorKey, or "<map name> Elevator Key"
  function elevatorKeyOf(map) {
    var n = String((map.rules && map.rules.elevatorKey) || '').trim();
    return n || (String(map.name || 'Map').trim() + ' Elevator Key');
  }

  // ---- Shaped spaces (cycle 2, 2026-11-16: "add shaped rooms") ----
  // A space with `parts` (polygons made of axis-aligned edges, maybe with holes) is cut into rectangles. The pieces keep
  // the room's label, Sector and Zone and are joined by "seams": doors flagged `seam: true` with a width `w`, always open
  // and with no panel, frame, sign or lintel (the wall is simply left out along the seam). So the nav graph, the sound
  // occlusion, the wall segments and the lamps work on a shaped room without knowing about shapes.
  // Rounded and bevelled corners (`corners`) are not built yet: the corner stays square and a warning is listed.
  var Q = 1000;
  function q(v) { return Math.round(v * Q) / Q; }

  // rings: [[x, z], ...] each (the outer ring first, then holes). Cut into horizontal strips at every corner's z: each strip
  // between two walls is one piece; a piece directly above another with the same two walls is joined to it. Returns
  // [{ x0, x1, z0, z1, poly? }]: a rectangle, or (2026-11-18, slanted walls) a convex piece with poly [{ x, z }, ...]
  // (x0..z1 its bounding box). A shape with only straight x / z walls gives exactly the rectangles it always gave.
  function piecesOfPolygon(rings) {
    var walls = [], zs = {}, i, j;
    for (i = 0; i < rings.length; i++) {
      var r = rings[i], n = r.length;
      for (j = 0; j < n; j++) {
        var a = r[j], b = r[(j + 1) % n], ax = q(a[0]), az = q(a[1]), bx = q(b[0]), bz = q(b[1]);
        zs[az] = 1;
        if (az === bz) continue; // along x: a strip boundary, never a side
        var lo = az < bz ? { x: ax, z: az } : { x: bx, z: bz }, hi = az < bz ? { x: bx, z: bz } : { x: ax, z: az };
        walls.push({ z0: lo.z, z1: hi.z, x0: lo.x, k: (hi.x - lo.x) / (hi.z - lo.z) });
      }
    }
    function xAt(w, z) { return q(w.x0 + w.k * (z - w.z0)); }
    var zl = Object.keys(zs).map(Number).sort(function (p, r2) { return p - r2; }), out = [], open = [];
    for (i = 0; i + 1 < zl.length; i++) {
      var za = zl[i], zb = zl[i + 1], zm = (za + zb) / 2, next = [];
      var cross = walls.filter(function (w) { return w.z0 < zm && w.z1 > zm; }).sort(function (p, r2) { return xAt(p, zm) - xAt(r2, zm); });
      for (j = 0; j + 1 < cross.length; j += 2) {
        var L = cross[j], R = cross[j + 1];
        if (xAt(R, zm) - xAt(L, zm) < 1e-6) continue;
        var same = open.filter(function (o) {
          return o.z1 === za && Math.abs(o.L.k - L.k) < 1e-9 && Math.abs(o.R.k - R.k) < 1e-9 && Math.abs(xAt(o.L, za) - xAt(L, za)) < 1e-6 && Math.abs(xAt(o.R, za) - xAt(R, za)) < 1e-6;
        })[0];
        if (same) { same.z1 = zb; same.L = L; same.R = R; next.push(same); }
        else { var o = { z0: za, z1: zb, L: L, R: R, L0: L, R0: R }; out.push(o); next.push(o); }
      }
      open = next;
    }
    return out.map(function (o) {
      var c = [[xAt(o.L0, o.z0), o.z0], [xAt(o.R0, o.z0), o.z0], [xAt(o.R, o.z1), o.z1], [xAt(o.L, o.z1), o.z1]];
      var x0 = Math.min(c[0][0], c[3][0]), x1 = Math.max(c[1][0], c[2][0]), pc = { x0: x0, x1: x1, z0: o.z0, z1: o.z1 };
      if (Math.abs(o.L.k) > 1e-9 || Math.abs(o.R.k) > 1e-9) {
        var poly = [];
        c.forEach(function (p) { var l = poly[poly.length - 1]; if (!l || Math.abs(l.x - p[0]) > 1e-6 || Math.abs(l.z - p[1]) > 1e-6) poly.push({ x: p[0], z: p[1] }); });
        if (poly.length > 3 && Math.abs(poly[0].x - poly[poly.length - 1].x) < 1e-6 && Math.abs(poly[0].z - poly[poly.length - 1].z) < 1e-6) poly.pop();
        pc.poly = poly;
      }
      return pc;
    });
  }
  // Rectangles only (raised floors): null when an edge is slanted
  function rectsOfPolygon(rings) {
    var ps = piecesOfPolygon(rings);
    return ps.some(function (p) { return p.poly; }) ? null : ps;
  }
  // A piece's straight (x or z) walls: [{ axis: 'x' (the line x = at) | 'z', at, lo, hi }]
  function axisEdges(p) {
    if (!p.poly) return [{ axis: 'x', at: p.x0, lo: p.z0, hi: p.z1 }, { axis: 'x', at: p.x1, lo: p.z0, hi: p.z1 }, { axis: 'z', at: p.z0, lo: p.x0, hi: p.x1 }, { axis: 'z', at: p.z1, lo: p.x0, hi: p.x1 }];
    var out = [], P = p.poly;
    for (var i = 0; i < P.length; i++) {
      var a = P[i], b = P[(i + 1) % P.length];
      if (Math.abs(a.x - b.x) < 1e-6 && Math.abs(a.z - b.z) > 1e-6) out.push({ axis: 'x', at: a.x, lo: Math.min(a.z, b.z), hi: Math.max(a.z, b.z) });
      else if (Math.abs(a.z - b.z) < 1e-6 && Math.abs(a.x - b.x) > 1e-6) out.push({ axis: 'z', at: a.z, lo: Math.min(a.x, b.x), hi: Math.max(a.x, b.x) });
    }
    return out;
  }
  function pieceArea(p) {
    if (!p.poly) return (p.x1 - p.x0) * (p.z1 - p.z0);
    var a = 0; for (var i = 0; i < p.poly.length; i++) { var u = p.poly[i], v = p.poly[(i + 1) % p.poly.length]; a += u.x * v.z - v.x * u.z; }
    return Math.abs(a) / 2;
  }

  // The shared stretches of the pieces' straight edges: [{ a, b, axis, at, from, to }] (axis 'x': the line x = at, from..to in z)
  function seamsBetween(rects) {
    var out = [];
    for (var i = 0; i < rects.length; i++) for (var j = i + 1; j < rects.length; j++) {
      var p = rects[i], r = rects[j], EP = axisEdges(p), ER = axisEdges(r);
      EP.forEach(function (e) {
        ER.forEach(function (f) {
          if (e.axis !== f.axis || Math.abs(e.at - f.at) > 1e-6) return;
          var lo = Math.max(e.lo, f.lo), hi = Math.min(e.hi, f.hi);
          if (hi - lo > 1e-6) out.push({ a: p, b: r, axis: e.axis, at: e.at, from: lo, to: hi });
        });
      });
    }
    return out;
  }

  // Does the door's opening lie inside one of the rectangles' walls?
  function doorFits(rects, d, half) {
    var along = d.axis === 'x' ? d.z : d.x, at = d.axis === 'x' ? d.x : d.z;
    return rects.some(function (p) {
      return axisEdges(p).some(function (e) { return e.axis === d.axis && Math.abs(at - e.at) < 1e-6 && along - half >= e.lo - 1e-6 && along + half <= e.hi + 1e-6; });
    });
  }

  // The same polygon with x and z swapped, so the cut runs in vertical slabs; the rectangles are swapped back
  function swapRings(rings) { return rings.map(function (r) { return r.map(function (p) { return [p[1], p[0]]; }); }); }
  function swapRect(r) {
    var o = { x0: r.z0, x1: r.z1, z0: r.x0, z1: r.x1 };
    if (r.poly) o.poly = r.poly.map(function (p) { return { x: p.z, z: p.x }; });
    return o;
  }

  // ---- Corridor guide line (2026-11-18, Laurent: "the yellow line stays at the middle of the corridor") ----
  // A shaped corridor is cut into strips, and each strip used to draw its own floor stripe, so on diagonal corridors the
  // line jumped from strip to strip. guideLines works on the drawn outline instead: every pair of walls that face each other
  // across the corridor (parallel, at most maxW apart, nothing between them) gives the line half way between them; lines on
  // the same track are joined, and where two tracks meet (a bend, a T) each is run on or cut back to the crossing point.
  // rings: [[x, z], ...] (outer ring and holes, as BluuPrints draws them). Returns [{ ax, az, bx, bz }].
  function guideLines(rings, opts) {
    opts = opts || {};
    var maxW = num(opts.maxW, 7), minW = num(opts.minW, 1.2), step = num(opts.step, 0.25), E = 1e-6;
    var edges = [];
    rings.forEach(function (r) {
      for (var i = 0; i < r.length; i++) {
        var a = r[i], b = r[(i + 1) % r.length], dx = b[0] - a[0], dz = b[1] - a[1], L = Math.hypot(dx, dz);
        if (L > 1e-4) edges.push({ ax: a[0], az: a[1], bx: b[0], bz: b[1], ux: dx / L, uz: dz / L, len: L });
      }
    });
    function inside(x, z) { // even-odd over every ring
      var c = false;
      rings.forEach(function (r) {
        for (var i = 0, j = r.length - 1; i < r.length; j = i++) {
          var xi = r[i][0], zi = r[i][1], xj = r[j][0], zj = r[j][1];
          if ((zi > z) !== (zj > z) && x < (xj - xi) * (z - zi) / (zj - zi) + xi) c = !c;
        }
      });
      return c;
    }
    edges.forEach(function (e) { // the normal pointing into the corridor
      var mx = (e.ax + e.bx) / 2, mz = (e.az + e.bz) / 2;
      e.nx = -e.uz; e.nz = e.ux;
      if (!inside(mx + e.nx * 0.05, mz + e.nz * 0.05)) { e.nx = -e.nx; e.nz = -e.nz; }
    });
    function firstHit(x, z, dx, dz, skip) { // nearest edge along the ray: { e, t } or null
      var best = null;
      edges.forEach(function (f) {
        if (f === skip) return;
        var ex = f.bx - f.ax, ez = f.bz - f.az, den = dx * ez - dz * ex;
        if (Math.abs(den) < 1e-9) return;
        var t = ((f.ax - x) * ez - (f.az - z) * ex) / den, s = ((f.ax - x) * dz - (f.az - z) * dx) / den;
        if (t > 1e-4 && s >= -1e-6 && s <= 1 + 1e-6 && (!best || t < best.t)) best = { e: f, t: t };
      });
      return best;
    }
    // 1. Mid lines between facing walls
    var segs = [];
    edges.forEach(function (A) {
      var run = null;
      function close() { if (run && run.s1 - run.s0 > E) segs.push(run); run = null; }
      var n = Math.max(1, Math.round(A.len / step));
      for (var k = 0; k <= n; k++) {
        var s = Math.min(A.len, k * A.len / n), px = A.ax + A.ux * s, pz = A.az + A.uz * s;
        var h = (k === 0 || k === n) ? null : firstHit(px, pz, A.nx, A.nz, A);
        var B = h && h.e, ok = B && Math.abs(A.ux * B.uz - A.uz * B.ux) < 1e-6 && A.nx * B.nx + A.nz * B.nz < -0.999 && h.t >= minW && h.t <= maxW;
        if (ok && run && run.B === B && Math.abs(run.d - h.t) < 1e-3) { run.s1 = s; continue; }
        close();
        if (ok) run = { A: A, B: B, d: h.t, s0: s, s1: s };
      }
      close();
    });
    // each pair is found from both walls: keep it once, then make each a line { px, pz (a point on it), ux, uz, t0, t1, w }
    var seen = {}, lines = [];
    segs.forEach(function (sg) {
      var A = sg.A, ox = A.nx * sg.d / 2, oz = A.nz * sg.d / 2;
      var p0x = A.ax + A.ux * sg.s0 + ox, p0z = A.az + A.uz * sg.s0 + oz, p1x = A.ax + A.ux * sg.s1 + ox, p1z = A.az + A.uz * sg.s1 + oz;
      var ux = A.ux, uz = A.uz;
      if (ux < -E || (Math.abs(ux) <= E && uz < 0)) { ux = -ux; uz = -uz; var tx = p0x, tz = p0z; p0x = p1x; p0z = p1z; p1x = tx; p1z = tz; }
      var off = p0x * -uz + p0z * ux; // the track: its direction and its offset across it
      var t0 = p0x * ux + p0z * uz, t1 = p1x * ux + p1z * uz;
      var key = Math.round(Math.atan2(uz, ux) * 1000) + ':' + Math.round(off * 100) + ':' + Math.round(t0 * 10) + ':' + Math.round(t1 * 10);
      if (seen[key]) return; seen[key] = 1;
      lines.push({ ux: ux, uz: uz, off: off, t0: t0, t1: t1, w: sg.d });
    });
    // 2. Join the lines on the same track whose gap is at most a corridor width (a side opening in one wall)
    lines.sort(function (p, r) { return Math.atan2(p.uz, p.ux) - Math.atan2(r.uz, r.ux) || p.off - r.off || p.t0 - r.t0; });
    var merged = [];
    lines.forEach(function (l) {
      var m = merged[merged.length - 1];
      if (m && Math.abs(m.ux * l.uz - m.uz * l.ux) < 1e-6 && m.ux * l.ux + m.uz * l.uz > 0 && Math.abs(m.off - l.off) < 0.05 && l.t0 <= m.t1 + 2.5 * Math.max(m.w, l.w) + E) {
        m.t1 = Math.max(m.t1, l.t1); m.w = Math.max(m.w, l.w); return;
      }
      merged.push({ ux: l.ux, uz: l.uz, off: l.off, t0: l.t0, t1: l.t1, w: l.w });
    });
    // a stretch shorter than its own width is a wide spot, not a track (the far wall of a side opening, a room-like bulge)
    merged = merged.filter(function (l) { return l.t1 - l.t0 >= l.w - E; });
    function pt(l, t) { return { x: l.ux * t - l.uz * l.off, z: l.uz * t + l.ux * l.off }; }
    // the wall samples stop a little short of the corridor's ends: run each end on to the wall in front of it when that is close
    merged.forEach(function (l) {
      var a = pt(l, l.t0), b = pt(l, l.t1), ha = firstHit(a.x, a.z, -l.ux, -l.uz, null), hb = firstHit(b.x, b.z, l.ux, l.uz, null);
      if (ha && ha.t <= l.w) l.t0 -= ha.t;
      if (hb && hb.t <= l.w) l.t1 += hb.t;
    });
    // 3. Bends and T's: run an end on to (or back to) the crossing with another line close by
    var ends = merged.map(function (l) { return { t0: l.t0, t1: l.t1, d0: Infinity, d1: Infinity }; });
    function inside2(l, ta, tb) { // the stretch of l from ta to tb stays inside the corridor
      var n = Math.max(1, Math.ceil(Math.abs(tb - ta) / 0.2));
      for (var k = 1; k <= n; k++) { var p = pt(l, ta + (tb - ta) * k / n); if (!inside(p.x, p.z)) return false; } // ta may sit on a wall
      return true;
    }
    merged.forEach(function (l, i) {
      merged.forEach(function (m, j) {
        if (i === j) return;
        var den = l.ux * m.uz - l.uz * m.ux;
        if (Math.abs(den) < 1e-6) return;
        var a = pt(l, 0), b = pt(m, 0);
        var tl = ((b.x - a.x) * m.uz - (b.z - a.z) * m.ux) / den, tm = ((b.x - a.x) * l.uz - (b.z - a.z) * l.ux) / den;
        var reachL = 2 * Math.max(l.w, m.w) + 0.25, reachM = Math.max(l.w, m.w) + 0.25;
        if (tm < m.t0 - reachM || tm > m.t1 + reachM) return; // the crossing is not on (or near) the other line
        var d0 = Math.abs(tl - l.t0), d1 = Math.abs(tl - l.t1);
        // cutting an end back is only for the bit that runs on into the other corridor's far wall (a bend): the cut-off end
        // must lie within the other corridor's width; a line that goes on past a T to a door keeps going
        function tailOk(t) { if (tl <= l.t0 || tl >= l.t1) return true; var e = pt(l, t); return Math.abs((e.x - b.x) * -m.uz + (e.z - b.z) * m.ux) <= m.w / 2 + 0.15; }
        if (d0 <= reachL && d0 < d1) { if (d0 < ends[i].d0 && tailOk(l.t0) && inside2(l, l.t0, tl)) { ends[i].t0 = tl; ends[i].d0 = d0; } }
        else if (d1 <= reachL) { if (d1 < ends[i].d1 && tailOk(l.t1) && inside2(l, l.t1, tl)) { ends[i].t1 = tl; ends[i].d1 = d1; } }
      });
    });
    var out = [];
    merged.forEach(function (l, i) {
      var t0 = ends[i].t0, t1 = ends[i].t1;
      if (t1 - t0 < 0.5) return;
      var a = pt(l, t0), b = pt(l, t1);
      out.push({ ax: q(a.x), az: q(a.z), bx: q(b.x), bz: q(b.z) });
    });
    return out;
  }

  // Where one shaped corridor opens into another (the hangar corridors into the ring), run a guide's end on to the other
  // corridor's line when it crosses it within reach, so the stripe turns into the other corridor instead of stopping.
  function joinGuides(guides, spaces) {
    var REACH = 5;
    function on(x, z) { return spaces.some(function (sp) { return inRect(sp, x, z); }); }
    guides.forEach(function (g) {
      [0, 1].forEach(function (end) {
        var ex = end ? g.bx : g.ax, ez = end ? g.bz : g.az, ox = end ? g.ax : g.bx, oz = end ? g.az : g.bz;
        var L = Math.hypot(ex - ox, ez - oz); if (L < 1e-6) return;
        var ux = (ex - ox) / L, uz = (ez - oz) / L, best = null;
        guides.forEach(function (h) {
          if (h === g || h.space === g.space) return;
          var hx = h.bx - h.ax, hz = h.bz - h.az, den = ux * hz - uz * hx;
          if (Math.abs(den) < 1e-6) return;
          var t = ((h.ax - ex) * hz - (h.az - ez) * hx) / den, s = ((h.ax - ex) * uz - (h.az - ez) * ux) / den;
          if (t <= 0.05 || t > REACH || s < -0.02 || s > 1.02 || (best && t >= best.t)) return;
          var steps = Math.ceil(t / 0.25), ok = true;
          for (var k = 1; k <= steps && ok; k++) ok = on(ex + ux * t * k / steps, ez + uz * t * k / steps);
          if (ok) best = { t: t };
        });
        if (!best) return;
        if (end) { g.bx = q(ex + ux * best.t); g.bz = q(ez + uz * best.t); } else { g.ax = q(ex + ux * best.t); g.az = q(ez + uz * best.t); }
      });
    });
  }

  // The rectangles a BluuPrints space is built from: [{ x0, x1, z0, z1, h }] or null (could not be cut).
  // Each part is cut in horizontal and in vertical slabs and the cut that lets more of the space's doors sit inside one piece
  // wins (then the one with fewer pieces).
  function piecesOf(s, warnings, doors, half) {
    if (!(s.parts && s.parts.length)) return null;
    var best = null, bad = false;
    [false, true].forEach(function (swap) {
      var rects = [];
      s.parts.forEach(function (pt) {
        var rs = piecesOfPolygon(swap ? swapRings(pt.poly || []) : (pt.poly || []));
        if (!rs.length) { bad = true; return; }
        rs.forEach(function (r) { var o = swap ? swapRect(r) : r; o.h = num(pt.h, num(s.h, 3)); rects.push(o); });
      });
      if (bad || !rects.length) return;
      var misfit = doors.filter(function (d) { return !doorFits(rects, d, half); }).length;
      var score = misfit * 1000 + rects.length;
      if (!best || score < best.score) best = { rects: rects, score: score };
    });
    var rects = best && best.rects;
    if (bad || !rects) { warnings.push('space ' + s.id + ' could not be cut into pieces: drawn as its bounding rectangle'); return null; }
    for (var i = 0; i < rects.length; i++) for (var j = i + 1; j < rects.length; j++) {
      if (rects[i].poly || rects[j].poly) continue; // slanted pieces of one shape never overlap (one cut); parts must not overlap in BluuPrints either
      var w = Math.min(rects[i].x1, rects[j].x1) - Math.max(rects[i].x0, rects[j].x0), d = Math.min(rects[i].z1, rects[j].z1) - Math.max(rects[i].z0, rects[j].z0);
      if (w > 1e-6 && d > 1e-6) { warnings.push('space ' + s.id + ': two of its parts overlap: drawn as its bounding rectangle'); return null; }
    }
    return rects;
  }

  // ---- Walls, glass and wall doors (2026-11-16, Laurent: "Add walls to the tools so I can divide rooms and create free
  // standing walls"; glass "can be shot through by Ballistic Weapons"; a smaller door "punched through") ----
  // A BluuPrints wall runs along x or z. Where it crosses a whole room the room is split in two at the wall (the halves
  // keep the room's name), so the wall becomes an ordinary shared edge: the nav graph, sound and lamps need nothing new.
  // Then each stretch of the wall is one of:
  //   edge   between two rooms (a split, or drawn on an existing room edge): its doors become doors between the two
  //          rooms ('slide': a sliding door with its own w and h; 'open': an open doorway, a seam with a lintel), and
  //          glass stretches become windows (the wall there is left out and a pane is built by glass.js)
  //   inside one room (free-standing): solid stretches become wall boxes, glass stretches windows, doors gaps
  //          with a lintel (a sliding door needs a room on each side, so one here is built as an open doorway)
  //   outside every room: skipped.
  // Returns { windows, boxes } and splits `spaces` and re-seats `doors` in place.
  var WEPS = 0.02;
  function wallLine(w) {
    if (Math.abs(num(w.z1, 0) - num(w.z0, 0)) < 1e-6) return { fixed: 'z', at: q(w.z0), lo: q(Math.min(w.x0, w.x1)), hi: q(Math.max(w.x0, w.x1)) };
    if (Math.abs(num(w.x1, 0) - num(w.x0, 0)) < 1e-6) return { fixed: 'x', at: q(w.x0), lo: q(Math.min(w.z0, w.z1)), hi: q(Math.max(w.z0, w.z1)) };
    return null;
  }
  function inRect(sp, x, z) { return x > sp.x0 && x < sp.x1 && z > sp.z0 && z < sp.z1 && (!sp.poly || SpaceShape.inside(sp, x, z, 1e-4)); }
  // 2026-11-18: a map prop may carry yaw (radians, any angle; the way its front faces, as facing: 0 = +z, PI / 2 = +x) with w, d
  // its own size as if facing s. The game keeps its own size in mw, md and puts the box round it in w, d, so everything that
  // uses a prop's footprint (collision, spawns, checks) keeps working. PropLook draws it turned.
  // 2026-11-19: props with a glass window (CONFIG.propModels.panes, the checkpoint barrier): real panes (glass.js), so sight passes,
  // Ballistic rounds shatter them and other shots stop, like a BluuPrints glass wall. Square to the walls only (a turned prop has none).
  function propPanes(props) {
    var PN = ((typeof CONFIG !== 'undefined' && CONFIG.propModels) || {}).panes || {}, out = [];
    props.forEach(function (p) {
      var S = PN[p.type]; if (!S || typeof p.yaw === 'number') return;
      var side = p.facing === 'e' || p.facing === 'w', len = side ? num(p.d, 2) : num(p.w, 2), c = side ? p.z : p.x, b0 = p.base || 0;
      S.spans.forEach(function (sp, i) { // spans: [from, to] as shares of the length, from its left end
        out.push({ id: (p.id || p.type) + '.pane' + (i + 1), prop: p.id || null, fixed: side ? 'x' : 'z', at: side ? p.x : p.z,
          from: q(c - len / 2 + sp[0] * len), to: q(c - len / 2 + sp[1] * len), y0: b0 + S.y0, y1: b0 + S.y1, edge: false, a: null, b: null });
      });
    });
    return out;
  }
  function turnProp(p) {
    if (typeof p.yaw !== 'number' || !isFinite(p.yaw)) return p;
    var c = Math.abs(Math.cos(p.yaw)), s = Math.abs(Math.sin(p.yaw)), w = num(p.w, 0.6), d = num(p.d, 0.6);
    p.mw = w; p.md = d; p.w = q(w * c + d * s); p.d = q(w * s + d * c);
    return p;
  }
  // 2026-11-18 (CONFIG.propModels.wallSnap): wall fixtures (poster, electrical box, camera) onto the room face of their wall.
  // The nearest stretch of a piece's outline within reach that is a wall there (no door or seam across it), the fixture kept
  // whole on that stretch, its back `t` (+ gap or trim clearance) in from the line, facing into the room.
  function placeFixtures(list, spaces, doors, DW) {
    var C = (typeof CONFIG !== 'undefined' && CONFIG.propModels && CONFIG.propModels.wallSnap) || null;
    if (!C || C.on === false) return;
    var T = num(typeof CONFIG !== 'undefined' && CONFIG.level && CONFIG.level.wallThickness, 0.2);
    function gapAt(e, cx, cz, half) {
      var along = e.fixed === 'x' ? cz : cx;
      return doors.some(function (d) {
        if (d.axis !== e.fixed || Math.abs((e.fixed === 'x' ? d.x : d.z) - e.at) > 0.02) return false;
        return Math.abs(along - (e.fixed === 'x' ? d.z : d.x)) < num(d.w, DW) / 2 + half;
      });
    }
    list.forEach(function (p) {
      if ((C.skip || []).indexOf(p.type) >= 0) return; // S3 (2026-11-18): ceiling fixtures (the surgical lamp) stay where the map puts them
      var fac = p.facing || 's', side = fac === 'e' || fac === 'w', ow = num(side ? p.d : p.w, 0.5), od = num(side ? p.w : p.d, 0.1);
      var F = { s: [0, 1], n: [0, -1], e: [1, 0], w: [-1, 0] }[fac] || [0, 1];
      var sp = null;
      [0, 0.1, 0.2].some(function (k) { var x = p.x + F[0] * k, z = p.z + F[1] * k; sp = spaces.filter(function (r) { return inRect(r, x, z); })[0] || null; return !!sp; });
      if (!sp) return;
      var best = null;
      SpaceShape.edges(sp).forEach(function (e) {
        var dx = e.bx - e.ax, dz = e.bz - e.az, t = Math.max(0, Math.min(1, ((p.x - e.ax) * dx + (p.z - e.az) * dz) / (e.len * e.len)));
        var cx = e.ax + dx * t, cz = e.az + dz * t, dist = Math.sqrt((p.x - cx) * (p.x - cx) + (p.z - cz) * (p.z - cz));
        if (dist > num(C.reach, 0.45) || (best && dist >= best.dist)) return;
        if (e.fixed && gapAt(e, cx, cz, ow / 2)) return;
        best = { e: e, t: t, dist: dist };
      });
      if (!best) return;
      var e = best.e, half = ow / 2 + 0.05, u = e.len > 2 * half ? Math.max(half, Math.min(e.len - half, best.t * e.len)) / e.len : 0.5;
      var cx = e.ax + (e.bx - e.ax) * u, cz = e.az + (e.bz - e.az) * u;
      var back = T + (p.type !== 'camera' && num(p.y, (CONFIG.propModels.defaultY || {})[p.type] || 0) - num((C.drop || {})[p.type], 0) < num(C.trimTop, 1.2) ? num(C.trimClear, 0.06) : num(C.gap, 0.005)); // drop (2026-11-20): m a piece reaches below its y (the broken screen's dropped corner)
      p.x = q(cx + e.nx * (back + od / 2)); p.z = q(cz + e.nz * (back + od / 2));
      delete p.yaw; delete p.mw; delete p.md;
      if (e.fixed) {
        p.facing = e.fixed === 'x' ? (e.nx > 0 ? 'e' : 'w') : (e.nz > 0 ? 's' : 'n');
        var ns = p.facing === 'e' || p.facing === 'w'; p.w = ns ? od : ow; p.d = ns ? ow : od;
      } else {
        p.yaw = Math.atan2(e.nx, e.nz); p.w = ow; p.d = od; turnProp(p);
        p.facing = Math.abs(e.nx) > Math.abs(e.nz) ? (e.nx > 0 ? 'e' : 'w') : (e.nz > 0 ? 's' : 'n');
      }
      p.onWall = true;
    });
  }

  // 2026-11-20: sinks deeper than this are lower decks (CONFIG.level.deepSink); fl(sp) = the floor drawn walls stand on
  function deepSink() { return num(typeof CONFIG !== 'undefined' && CONFIG.level && CONFIG.level.deepSink, 1.0); }
  function deepFloor(sp) { return sp && sp.sink > deepSink() ? -sp.sink : 0; }
  function buildWalls(walls, spaces, doors, warnings, cfg) {
    var lines = [], windows = [], boxes = [], made = {};
    walls.forEach(function (w) {
      var L = wallLine(w);
      if (!L) { warnings.push('wall ' + w.id + ' is not straight along x or z: skipped'); return; }
      if (L.hi - L.lo < 0.1) return;
      L.w = w; lines.push(L);
    });
    // 1. Split every room a wall crosses from wall to wall (repeat: a half may be crossed by another wall).
    var changed = true, guard = 0;
    while (changed && guard++ < 50) {
      changed = false;
      lines.forEach(function (L) {
        for (var i = 0; i < spaces.length; i++) {
          var sp = spaces[i], X = L.fixed === 'z';
          if (sp.poly) continue; // a slanted piece is never split by a wall (draw the wall in a straight-walled room)
          var p0 = X ? sp.z0 : sp.x0, p1 = X ? sp.z1 : sp.x1, a0 = X ? sp.x0 : sp.z0, a1 = X ? sp.x1 : sp.z1;
          if (!(L.at > p0 + WEPS && L.at < p1 - WEPS)) continue;
          if (!(L.lo <= a0 + WEPS && L.hi >= a1 - WEPS)) continue;
          var n = (made[sp.id] = (made[sp.id] || 1) + 1), nid = sp.id + '.w' + n;
          while (spaces.some(function (o) { return o.id === nid; })) nid += "'";
          var ns = {}; Object.keys(sp).forEach(function (k) { ns[k] = sp[k]; }); ns.id = nid; ns.splitOf = sp.splitOf || sp.id;
          if (X) { ns.z0 = L.at; sp.z1 = L.at; } else { ns.x0 = L.at; sp.x1 = L.at; }
          spaces.push(ns);
          // Doors (and seams) on the moved half's walls now belong to the new room
          doors.forEach(function (d) {
            if (d.a !== sp.id && d.b !== sp.id) return;
            var c = X ? d.z : d.x, cross = d.axis !== L.fixed; // a door in a side wall, crossed by the split line
            var onNew = d.axis === L.fixed ? c > L.at + WEPS : c > L.at;
            if (cross && Math.abs(c - L.at) < (d.w || cfg.doorW) / 2) warnings.push('wall ' + L.w.id + ' runs into door ' + d.id + ': the door may be cut');
            if (!onNew) return;
            if (d.a === sp.id) d.a = nid; else d.b = nid;
          });
          changed = true;
        }
      });
    }
    // 2. Classify each stretch of each wall and build it.
    function spaceAt(x, z) { for (var i = 0; i < spaces.length; i++) if (inRect(spaces[i], x, z)) return spaces[i]; return null; }
    lines.forEach(function (L) {
      var w = L.w, type = w.type === 'glass' || w.type === 'half' || w.type === 'tinted' ? w.type : 'solid', sill = num(w.sill, cfg.sill), X = L.fixed === 'z';
      function pt(t, off) { return X ? { x: t, z: L.at + off } : { x: L.at + off, z: t }; }
      // the wall's openings, in absolute along coordinates, clipped to the wall
      var opens = (w.doors || []).map(function (d, k) {
        var ww = Math.min(num(d.w, cfg.door.w), L.hi - L.lo), c = q(Math.max(L.lo + ww / 2, Math.min(L.hi - ww / 2, L.lo + num(d.at, (L.hi - L.lo) / 2))));
        return { id: w.id + '-' + (d.id || 'd' + (k + 1)), c: c, lo: c - ww / 2, hi: c + ww / 2, w: q(ww), h: num(d.h, cfg.door.h), kind: d.kind === 'open' ? 'open' : 'slide' };
      });
      // runs of the same kind along the wall, sampled every 5 cm
      var runs = [], step = 0.05, out = false;
      for (var t = L.lo; t < L.hi - 1e-6; t += step) {
        var tm = Math.min(t + step / 2, L.hi), pa = pt(tm, -0.05), pb = pt(tm, 0.05), A = spaceAt(pa.x, pa.z), B = spaceAt(pb.x, pb.z);
        var kind = !A && !B ? 'out' : A && B && A === B ? 'in' : 'edge', key = kind + (A ? A.id : '-') + '/' + (B ? B.id : '-');
        var last = runs[runs.length - 1], hi = Math.min(t + step, L.hi);
        if (last && last.key === key) last.hi = q(hi); else runs.push({ key: key, kind: kind, A: A, B: B, lo: q(t), hi: q(hi) });
      }
      runs.forEach(function (r) {
        if (r.kind === 'out') { if (r.hi - r.lo > 0.1) out = true; return; } // a sliver at a slanted corner (2026-11-18) is not worth a warning
        var sps = [r.A, r.B].filter(Boolean), top = Math.min.apply(null, sps.map(function (o) { return o.h; }));
        var fl = Math.max.apply(null, sps.map(deepFloor)); // 2026-11-20: 0, or a deep sunk room's floor (the higher of the two)
        var mine = opens.filter(function (o) { return o.c >= r.lo - 1e-6 && o.c < r.hi - 1e-6; });
        // stretches of this run with no opening in them
        var cur = r.lo, solid = [];
        mine.sort(function (a, b) { return a.lo - b.lo; }).forEach(function (o) { if (o.lo > cur + 1e-3) solid.push([cur, Math.max(cur, o.lo)]); cur = Math.max(cur, o.hi); });
        if (r.hi > cur + 1e-3) solid.push([cur, r.hi]);
        function addBox(lo, hi, y0, y1, block) { if (hi - lo > 1e-3 && y1 - y0 > 1e-3) boxes.push({ fixed: L.fixed, at: L.at, from: q(lo), to: q(hi), y0: y0, y1: y1, block: block }); }
        function addWin(lo, hi, y0) { if (hi - lo > 0.05 && top - y0 > 0.05) windows.push({ id: w.id + '.' + (windows.length + 1), wall: w.id, fixed: L.fixed, at: L.at, from: q(lo), to: q(hi), y0: y0, y1: top, edge: r.kind === 'edge', a: r.A ? r.A.id : null, b: r.B ? r.B.id : null, tinted: type === 'tinted' || undefined }); } // tinted (2026-11-19): black, bulletproof (glass.js)
        solid.forEach(function (sg) {
          if (type !== 'solid') addWin(sg[0], sg[1], type === 'half' ? Math.min(sill, top) : 0);
          if (r.kind === 'in' && type === 'solid') addBox(sg[0], sg[1], fl, top, true);
          if (r.kind === 'in' && type === 'half') addBox(sg[0], sg[1], fl, Math.min(fl + sill, top), true);
          if (r.kind === 'edge' && type === 'half') { /* the room edge's own wall is cut down to the sill by world.js */ }
        });
        mine.forEach(function (o) {
          if (r.kind === 'in') {
            if (o.kind === 'slide') warnings.push('wall ' + w.id + ': door ' + o.id + ' stands inside one room, so it is built as an open doorway');
            addBox(o.lo, o.hi, Math.min(fl + o.h, top), top, false); // the lintel: stops shots, not movement
            return;
          }
          if (!r.A || !r.B) { warnings.push('wall ' + w.id + ': door ' + o.id + ' is on an outer wall and leads nowhere: skipped'); return; }
          var c = pt(o.c, 0), dd = { id: o.id, a: r.A.id, b: r.B.id, x: c.x, z: c.z, axis: L.fixed, w: o.w, h: Math.min(fl + o.h, top), wall: true };
          if (fl < 0) dd.base = fl; // 2026-11-20: in a deep sunk room the doorway starts at its floor (h is its top, as for every door)
          if (o.kind === 'open') { dd.seam = true; dd.opening = true; }
          doors.push(dd);
        });
      });
      if (out) warnings.push('wall ' + w.id + ' is partly outside every room: that part is skipped');
    });
    // A window on a room edge never covers a door that is already there
    var cutUp = [];
    windows = windows.filter(function (wn) {
      var cuts = doors.filter(function (d) { return wn.edge && d.axis === wn.fixed && Math.abs((d.axis === 'x' ? d.x : d.z) - wn.at) < 1e-3; })
        .map(function (d) { var c = d.axis === 'x' ? d.z : d.x, hw = (d.w || cfg.doorW) / 2; return [c - hw, c + hw]; });
      var keep = [[wn.from, wn.to]];
      cuts.forEach(function (cu) {
        var nk = []; keep.forEach(function (k) { if (cu[1] <= k[0] || cu[0] >= k[1]) nk.push(k); else { if (cu[0] > k[0]) nk.push([k[0], cu[0]]); if (cu[1] < k[1]) nk.push([cu[1], k[1]]); } }); keep = nk;
      });
      if (keep.length === 1 && keep[0][0] === wn.from && keep[0][1] === wn.to) return true;
      keep.forEach(function (k, i) { if (k[1] - k[0] > 0.05) { var c = {}; Object.keys(wn).forEach(function (f) { c[f] = wn[f]; }); c.id = wn.id + String.fromCharCode(97 + i); c.from = q(k[0]); c.to = q(k[1]); cutUp.push(c); } });
      return false;
    }).concat(cutUp);
    return { windows: windows, boxes: boxes };
  }

  // ---- Raised floors, stairs, ramps and railings (2026-11-16) ----
  // Raised floors become boxes you stand on (a shaped one is cut into rectangles per part, each with its own top).
  // Stairs and ramps become a run of boxes that rise step by step; the player steps up them (stepUp on the box).
  // Railings, free or on a raised floor's open edges, are thin bars that stop movement but not shots.
  function buildPieces(map, on, spaces, warnings, cfg) {
    var plats = [], steps = [], rails = [];
    (map.platforms || []).filter(on).forEach(function (pl) {
      var parts = pl.parts && pl.parts.length ? pl.parts : [{ poly: [[[pl.x0, pl.z0], [pl.x1, pl.z0], [pl.x1, pl.z1], [pl.x0, pl.z1]]], h: pl.top }];
      parts.forEach(function (pt) {
        var rs = rectsOfPolygon(pt.poly || []);
        if (!rs) { warnings.push('raised floor ' + pl.id + ' has a slanted edge: that part is skipped'); return; }
        rs.forEach(function (r) {
          var q = { id: pl.id, x0: r.x0, x1: r.x1, z0: r.z0, z1: r.z1, top: num(pt.h, num(pl.top, 1)), rail: !!pl.rail };
          if (pl.look) { q.look = pl.look; q.facing = pl.facing; } // 2026-11-23: drawn as something else (look 'serverStack': stacked server racks, world.js)
          plats.push(q);
        });
      });
    });
    function topAt(x, z, except) {
      var t = 0; plats.forEach(function (p) { if (p !== except && x >= p.x0 - 1e-3 && x <= p.x1 + 1e-3 && z >= p.z0 - 1e-3 && z <= p.z1 + 1e-3) t = Math.max(t, p.top); }); return t;
    }
    function inSpace(x, z) { return spaces.some(function (sp) { return inRect(sp, x, z); }); }
    var stairs = (map.stairs || []).filter(on);
    function landing(x, z, top) {
      return stairs.some(function (st) { return [[st.x0, st.z0, num(st.from, 0)], [st.x1, st.z1, num(st.to, 0)]].some(function (e) { return Math.abs(e[2] - top) < 0.1 && Math.hypot(e[0] - x, e[1] - z) <= num(st.w, 1.5) / 2 + 0.15; }); });
    }
    stairs.forEach(function (st) {
      var x0 = st.x0, z0 = st.z0, x1 = st.x1, z1 = st.z1, from = num(st.from, 0), to = num(st.to, 0), w = num(st.w, 1.5);
      if (to < from) { var tt; tt = x0; x0 = x1; x1 = tt; tt = z0; z0 = z1; z1 = tt; tt = from; from = to; to = tt; }
      var alongX = Math.abs(z1 - z0) < 1e-3, alongZ = Math.abs(x1 - x0) < 1e-3;
      if (!alongX && !alongZ) { warnings.push((st.type === 'ramp' ? 'ramp ' : 'stairs ') + st.id + ' are not straight along x or z: skipped'); return; }
      var L = alongX ? Math.abs(x1 - x0) : Math.abs(z1 - z0), dir = alongX ? Math.sign(x1 - x0) : Math.sign(z1 - z0), rise = to - from;
      if (L < 0.1 || rise < 0.02) return;
      var n = st.type === 'ramp' ? Math.max(1, Math.ceil(rise / cfg.rampStep)) : Math.max(1, Math.round(rise / cfg.stairRise));
      for (var i = 0; i < n; i++) {
        var a = i * L / n, top = from + (i + 1) * rise / n, lo = a, hi = L; // each step box runs to the top end, so the stair is solid underneath
        var p0 = alongX ? x0 + dir * lo : z0 + dir * lo, p1 = alongX ? x0 + dir * hi : z0 + dir * hi;
        var box = alongX ? { x0: Math.min(p0, p1), x1: Math.max(p0, p1), z0: z0 - w / 2, z1: z0 + w / 2 } : { x0: x0 - w / 2, x1: x0 + w / 2, z0: Math.min(p0, p1), z1: Math.max(p0, p1) };
        box.top = q(top); box.stair = st.id;
        // 2026-11-23 (Laurent R1382, HUB): `round` (m) rounds a step's front corners on a side that is not against a wall (world.js);
        // run: the axis the stair climbs along, dir its sign, front: where this step's riser stands
        if (num(st.round, 0) > 0) box.round = num(st.round, 0);
        // 2026-11-23 (Laurent: "the textures seem to be overlaying in a weird way" on the HUB stairs): every step box runs to the top
        // end (solid collision), so the drawn boxes' side faces lay on top of each other and flickered. The step is now drawn only
        // over its own tread (run + tread, world.js); the collision box is unchanged.
        box.run = { axis: alongX ? 'x' : 'z', dir: dir, front: q(p0) }; box.tread = q(L / n);
        steps.push(box);
      }
      var side = st.rail || 'none';
      if (side !== 'none') {
        // left and right are seen looking uphill
        var lx = alongX ? 0 : dir, lz = alongX ? -dir : 0; // the left-hand side, looking uphill (as BluuPrints draws it)
        [['left', 1], ['right', -1]].forEach(function (sd) {
          if (side !== 'both' && side !== sd[0]) return;
          var o = (w / 2 - 0.05) * sd[1];
          rails.push({ ax: x0 + lx * o, az: z0 + lz * o, bx: x1 + lx * o, bz: z1 + lz * o, y0: from, y1: to, h: cfg.railH });
        });
      }
    });
    (map.railings || []).filter(on).forEach(function (ra) {
      var pts = ra.pts || []; if (pts.length < 2) return;
      var base = topAt(pts[0][0], pts[0][1]);
      for (var i = 0; i + 1 < pts.length; i++) rails.push({ ax: pts[i][0], az: pts[i][1], bx: pts[i + 1][0], bz: pts[i + 1][1], y0: base, y1: base, h: num(ra.h, cfg.railH) });
    });
    // Railings on each raised floor's open edges: where the floor just outside is inside a room and lower, with no stair landing
    plats.forEach(function (p) {
      if (!p.rail) return;
      [[p.x0, p.z0, p.x1, p.z0, 0, -1], [p.x1, p.z0, p.x1, p.z1, 1, 0], [p.x1, p.z1, p.x0, p.z1, 0, 1], [p.x0, p.z1, p.x0, p.z0, -1, 0]].forEach(function (sd) {
        var len = Math.hypot(sd[2] - sd[0], sd[3] - sd[1]), n = Math.max(1, Math.round(len / 0.25)), cur = null;
        function at(t) { return [sd[0] + (sd[2] - sd[0]) * t, sd[1] + (sd[3] - sd[1]) * t]; }
        function flush() { if (cur) rails.push({ ax: cur[0][0], az: cur[0][1], bx: cur[1][0], bz: cur[1][1], y0: p.top, y1: p.top, h: cfg.railH }); cur = null; }
        for (var i = 0; i < n; i++) {
          var m = at((i + 0.5) / n), ox = m[0] + sd[4] * 0.15, oz = m[1] + sd[5] * 0.15;
          var open = inSpace(ox, oz) && topAt(ox, oz, p) < p.top - 0.05 && !landing(m[0], m[1], p.top);
          if (open) { if (cur) cur[1] = at((i + 1) / n); else cur = [at(i / n), at((i + 1) / n)]; } else flush();
        }
        flush();
      });
    });
    return { platforms: plats, steps: steps, rails: rails };
  }

  // Shallow water (2026-11-17, Laurent; R574): each space with "Shallow water" ticked becomes one body of water, a hazard
  // { id: 'flood-<space>', type: 'flood', space, parts: [rects of every piece], dry: [raised floors and steps in it whose
  // top is at least CONFIG.hazards.flood.dryAbove], depth, x, z (the largest piece's centre) }. The water lies on the
  // room floor (the lowest), so higher raised floors stick out dry and lower ones are under water (rules/hazards.js).
  // ---- Sunk floors (2026-11-18, Laurent: "the area with water should have a lower floor than the rest of the station") ----
  // A BluuPrints space with sink (m) has its floor that far below the floor's 0. Everything the map puts in it is given
  // relative to that floor: raised floors and stairs (top), props, containers and pickups (base, the height they stand at),
  // and its shallow water (the hazard's floorY, and depth = the surface's height). Lowered here, once.
  function sinkPieces(spaces) {
    return spaces.filter(function (sp) { return sp.sink > 0; }).map(function (sp) {
      var o = { x0: sp.x0, x1: sp.x1, z0: sp.z0, z1: sp.z1, y: -sp.sink, space: sp.id };
      if (sp.poly) o.poly = sp.poly;
      return o;
    });
  }
  function sinkAt(sinks, x, z) {
    for (var i = 0; i < sinks.length; i++) { var k = sinks[i]; if (x >= k.x0 - 1e-3 && x <= k.x1 + 1e-3 && z >= k.z0 - 1e-3 && z <= k.z1 + 1e-3 && (!k.poly || SpaceShape.inside(k, x, z, -1e-3))) return k.y; }
    return 0;
  }
  function lowerInSinks(sinks, pieces, floods, lists) {
    pieces.platforms.concat(pieces.steps).forEach(function (b) {
      var y = sinkAt(sinks, (b.x0 + b.x1) / 2, (b.z0 + b.z1) / 2); if (!y) return;
      b.top = q(b.top + y); b.base = y; b.sunk = true;
    });
    pieces.rails.forEach(function (r) { var y = sinkAt(sinks, r.ax, r.az); if (y) { r.y0 = q(r.y0 + y); r.y1 = q(r.y1 + y); } });
    lists.forEach(function (list) { list.forEach(function (o) { var y = sinkAt(sinks, o.x, o.z); if (y) o.base = y; }); });
    floods.forEach(function (f) {
      var y = sinkAt(sinks, f.x, f.z); if (!y) return;
      f.floorY = y; f.depth = q(f.depth + y);
    });
  }

  // Raised floors under doors and pieces (2026-11-19). raisedTop: the highest raised floor at (x, z), null if none (a raised floor
  // in a sunk room can be at or below 0).
  function raisedTop(plats, x, z) {
    var t = null; plats.forEach(function (p) { if (x >= p.x0 - 1e-3 && x <= p.x1 + 1e-3 && z >= p.z0 - 1e-3 && z <= p.z1 + 1e-3) t = t == null ? p.top : Math.max(t, p.top); });
    return t;
  }
  // 2026-11-19 (The RIG's Supervisor Entrance, raised to 3.2 m): a motion sensor whose two ends (sampled just inside them) stand on raised floor is
  // lifted onto it (base = the lower end's top), so its beam stays CONFIG.hazards.sensor.beamY above the floor you walk on
  function liftSensors(list, plats) {
    (list || []).forEach(function (h) {
      if (h.type !== 'sensor' || h.base) return;
      function at(t) { return raisedTop(plats, h.ax + (h.bx - h.ax) * t, h.az + (h.bz - h.az) * t); } // just inside the ends: they sit in the walls
      var a = at(0.15), b = at(0.85);
      if (a != null && b != null && Math.min(a, b) > 0.05) h.base = q(Math.min(a, b));
    });
    return list;
  }
  function raiseDoors(doors, plats, doorH) {
    doors.forEach(function (d) {
      if ((d.seam && !(d.wall && d.opening)) || d.base) return; // 2026-11-30: an open doorway in a wall counts (RIG-Circle's locker cell, 3.2 m up)
      var off = 0.4, a = d.axis === 'z' ? raisedTop(plats, d.x, d.z - off) : raisedTop(plats, d.x - off, d.z),
        b = d.axis === 'z' ? raisedTop(plats, d.x, d.z + off) : raisedTop(plats, d.x + off, d.z), top = a == null || b == null ? 0 : Math.min(a, b);
      if (top > 0.05) { d.base = q(top); d.h = q((d.h || doorH) + top); }
    });
  }
  // A prop, container or pickup whose centre stands on a raised floor stands on its top (`base`, as in a sunk room; after the
  // sinks, so a raised floor in a sunk room counts from its lowered top). Pieces taller than the room above the raised floor
  // (a pillar through it to the ceiling) stay on the room floor.
  function liftOnPlatforms(plats, lists, spaces) {
    lists.forEach(function (list) {
      list.forEach(function (o) {
        var t = raisedTop(plats, o.x, o.z); if (t == null || !(t > (o.base || 0) + 0.05)) return;
        var sp = spaces.filter(function (s) { return (s.floor == null || o.floor == null || s.floor === o.floor) && inRect(s, o.x, o.z); })[0];
        if (sp && o.h && t + o.h > num(sp.h, 99) - 0.05) return;
        o.base = q(t);
      });
    });
  }

  function buildFloods(floods, spaces, pieces) {
    var F = (typeof CONFIG !== 'undefined' && CONFIG.hazards && CONFIG.hazards.flood) || {}, depth = num(F.depth, 0.45), dryAbove = num(F.dryAbove, depth);
    var SW = (typeof CONFIG !== 'undefined' && CONFIG.swim) || { minDepth: 1.4 };
    return floods.map(function (f) {
      // 2026-11-27 (swimming): a space with a Water depth holds that much water; deep (swum in) from SW.minDepth
      var fd = f.water > 0 ? f.water : depth, deep = f.water > 0 && f.water >= SW.minDepth, dryTop = Math.max(dryAbove, fd);
      // 2026-11-20 (Laurent: "the water doesnt cover the entire area it should"): + the pieces a drawn wall split off the room
      // (buildWalls gives them splitOf); before, only the first piece was flooded (The RIG's Crew Quarters, Pantry)
      var parts = spaces.filter(function (sp) { return sp.id === f.id || sp.group === f.id || sp.splitOf === f.id; })
        .map(function (sp) { return { x0: sp.x0, x1: sp.x1, z0: sp.z0, z1: sp.z1 }; });
      if (!parts.length) return null;
      function overlaps(b) { return parts.some(function (r) { return b.x0 < r.x1 && b.x1 > r.x0 && b.z0 < r.z1 && b.z1 > r.z0; }); }
      var dry = pieces.platforms.concat(pieces.steps).filter(function (b) { return b.top >= dryTop && overlaps(b); })
        .map(function (b) { return { x0: b.x0, x1: b.x1, z0: b.z0, z1: b.z1 }; });
      var big = parts.reduce(function (b, r) { return (r.x1 - r.x0) * (r.z1 - r.z0) > (b.x1 - b.x0) * (b.z1 - b.z0) ? r : b; }, parts[0]);
      return { id: 'flood-' + f.id, type: 'flood', space: f.id, label: f.label, parts: parts, dry: dry, depth: fd, deep: deep || undefined,
        x: q((big.x0 + big.x1) / 2), z: q((big.z0 + big.z1) / 2) };
    }).filter(Boolean);
  }

  // 2026-11-23 (Laurent R1386, HUB nook): round portholes in a room's wall. map.portholes: [{ id, floor, fixed: 'x' | 'z', at (the wall
  // line), c (its middle along the wall), y (its middle's height over the floor), d (the glass's width) }]. Each becomes an edge window
  // (world.js leaves a square hole in the wall, d + 0.1 a side, with wall kept under and over it) flagged porthole: glass.js builds no
  // pane for it; world.js puts the porthole plate, ring and glass in the hole and a solid across it.
  function portholes(map, on) {
    return (map.portholes || []).filter(on).map(function (p) {
      var d = num(p.d, 0.8), hs = d / 2 + 0.05, y = num(p.y, 1.4);
      return { id: p.id, porthole: true, edge: true, fixed: p.fixed === 'z' ? 'z' : 'x', at: p.at, from: q(p.c - hs), to: q(p.c + hs), y0: q(y - hs), y1: q(y + hs), d: d, c: p.c, y: y };
    });
  }

  // 2026-11-23 (Laurent R1393, HUB: the Prisoner talked to through a "Barred window"): barred openings in a room's wall.
  // map.barWindows: [{ id, floor, fixed: 'x' | 'z', at (the wall line), c (its middle along the wall), w (width), y0, y1 (sill and
  // top over the floor at 0) }]. Each becomes an edge window flagged bars: world.js leaves the hole (wall kept under and over it),
  // draws the bars and puts a solid across it; glass.js builds no pane.
  // a, b: the rooms (pieces) each side, so room culling sees through it (rules/visibility.js, like edge glass)
  function barWindows(map, on, spaces) {
    return (map.barWindows || []).filter(on).map(function (p) {
      var hw = num(p.w, 1) / 2, X = p.fixed !== 'z';
      var side = function (s) { var x = X ? p.at + s * 0.2 : p.c, z = X ? p.c : p.at + s * 0.2; for (var i = 0; i < spaces.length; i++) if (inRect(spaces[i], x, z)) return spaces[i].id; return null; };
      return { id: p.id, bars: true, edge: true, fixed: X ? 'x' : 'z', at: p.at, from: q(p.c - hw), to: q(p.c + hw), y0: num(p.y0, 0.9), y1: num(p.y1, 2), c: p.c, a: side(-1), b: side(1) };
    });
  }

  // map: a parsed BluuPrints file (format 'dto-map'). Returns { level, warnings }.
  // 2026-11-23 (Laurent: "I moved the furniture in the hub and the lightbulb didnt move with the lamps"): a standing lamp's light
  // follows its prop. map.lamps entry { kind: 'stand', prop: '<prop id>', ahead: m along the prop's facing (the surgical lamp's head) }
  // takes its x, z from that prop each load; its prop gone, the light goes too. A floorLamp prop with no light of its own gets one
  // (h CONFIG.look.lights.standH), so a lamp placed in BluuPrints lights up by itself: on the HUB, and since 2026-11-23 ("do the same
  // for asclepius") on every map, beside the map's automatic ceiling and wall lamps.
  var PROP_DIR = { n: [0, -1], s: [0, 1], e: [1, 0], w: [-1, 0] };
  function lampsOnProps(lamps, props, auto) {
    var byId = {}, used = {}; props.forEach(function (p) { if (p.id) byId[p.id] = p; });
    var out = lamps.filter(function (L) {
      if (L.kind !== 'stand' || !L.prop) return true;
      var p = byId[L.prop]; if (!p) return false;
      var f = PROP_DIR[p.facing] || [0, 0], a = num(L.ahead, 0);
      L.x = p.x + f[0] * a; L.z = p.z + f[1] * a; used[L.prop] = true; return true;
    });
    if (auto) {
      var LC = (typeof CONFIG !== 'undefined' && CONFIG.look && CONFIG.look.lights) || {};
      props.forEach(function (p) {
        if (p.type === 'floorLamp' && p.id && !used[p.id]) out.push({ id: 'lp-' + p.id, kind: 'stand', prop: p.id, x: p.x, z: p.z, h: num(LC.standH, 1.3) });
      });
    }
    return out;
  }

  function convert(map, opts) {
    opts = opts || {};
    var warnings = [];
    if (!map || map.format !== 'dto-map') throw new Error('not a BluuPrints map (format should be dto-map)');
    var airSp = (map.spaces || []).filter(function (s) { return s.kind === 'airlock'; })[0];
    var floor = opts.floor || (map.rules && map.rules.airlockFloor) || (airSp && airSp.floor) || 1;
    // A map with nothing on its airlock floor (no airlock drawn, everything on one floor) plays the lowest floor that has spaces
    if (!opts.floor && (map.spaces || []).length && !(map.spaces || []).some(function (s) { return (s.floor || 1) === floor; })) {
      var fl = (map.spaces || []).map(function (s) { return s.floor || 1; }).sort(function (p, r) { return p - r; })[0];
      warnings.push('no spaces on floor ' + floor + ' (the airlock floor): playing floor ' + fl);
      floor = fl;
    }
    function on(o) { return (o.floor || 1) === floor; }
    var DW = (typeof CONFIG !== 'undefined' && CONFIG.doors && CONFIG.doors.width) || 2;

    var spaces = [], seams = [], groups = {}, floods = [], guides = [];
    (map.spaces || []).filter(on).forEach(function (s) {
      // 2026-11-23 (Laurent): the Military Sector is now the Security Sector; a map saved before reads 'military' as 'security'
      var sec = s.sector === 'military' ? 'security' : s.sector, skn = s.skin && /^military-/.test(s.skin) ? s.skin.replace(/^military-/, 'security-') : s.skin;
      var base = { kind: s.kind || 'room', label: s.label || String(s.id).toUpperCase(), sector: sec || 'common', zone: s.zone || null, skin: skn || null, roomKind: s.roomKind || null, bulkhead: !!s.bulkhead || undefined }; // bulkhead (R866, 2026-11-19): the bulkhead wall without the hangar rules // roomKind: BluuPrints "Room kind" (R694, 2026-11-18) // skin: BluuPrints "Texture" pick (Sector skins, 2026-11-17)
      var moth = !!s.moth; // Moth M3: the space's "Moth zone" tick box in BluuPrints; every piece keeps it
      var sink = Math.max(0, num(s.sink, 0)); // 2026-11-18 (Laurent: the flooded rooms lower than the corridor): its floor is this many m below the floor's
      // 2026-11-23 (Laurent, HUB ship): a sloped ceiling (ceil: { axis, pts: [[c, y], ...] }, SpaceShape.ceilAt) and top-corner
      // bevels (bevel: m, the slanted strip where the walls meet the ceiling, world.js). Every piece keeps both.
      function shapeTop(o) {
        if (s.ceil && s.ceil.pts && s.ceil.pts.length) {
          o.ceil = { axis: s.ceil.axis === 'x' ? 'x' : 'z', pts: s.ceil.pts.map(function (p) { return [num(p[0], 0), num(p[1], o.h)]; }).sort(function (p, r) { return p[0] - r[0]; }) };
          o.h = Math.max.apply(null, o.ceil.pts.map(function (p) { return p[1]; }));
        }
        if (num(s.bevel, 0) > 0) o.bevel = num(s.bevel, 0);
      }
      var centi = !!s.centipede; // 2026-11-17 Centipede C3: the space's "Centipede zone" tick box in BluuPrints (R499); every piece keeps it
      if (s.flooded) floods.push({ id: s.id, label: base.label, water: num(s.water, 0) }); // 2026-11-27 (swimming, R1680): water = BluuPrints Water depth (m over the floor); blank = shallow // 2026-11-17 (R574): "Shallow water" tick box: built as one 'flood' hazard below
      var rects = piecesOf(s, warnings, (map.doors || []).filter(function (d) { return on(d) && (d.a === s.id || d.b === s.id); }), DW / 2);
      if (s.corners && (Array.isArray(s.corners) ? s.corners.length : Object.keys(s.corners).length)) warnings.push('space ' + s.id + ' has rounded or bevelled corners: drawn square for now');
      if (!rects) {
        spaces.push({ id: s.id, kind: base.kind, label: base.label,
          x0: Math.min(s.x0, s.x1), x1: Math.max(s.x0, s.x1), z0: Math.min(s.z0, s.z1), z1: Math.max(s.z0, s.z1),
          h: num(s.h, 3), sector: base.sector, zone: base.zone, skin: base.skin, roomKind: base.roomKind, bulkhead: base.bulkhead });
        if (sink > 0) spaces[spaces.length - 1].sink = sink;
        shapeTop(spaces[spaces.length - 1]);
        if (centi) spaces[spaces.length - 1].centipede = true;
        if (moth) spaces[spaces.length - 1].moth = true;
        return;
      }
      // Largest first, so the first piece (which keeps the space's id) is the main body
      rects.sort(function (p, r) { return pieceArea(r) - pieceArea(p); });
      var list = rects.map(function (r, k) {
        var sp = { id: k === 0 ? s.id : s.id + '.' + (k + 1), kind: base.kind, label: base.label, x0: r.x0, x1: r.x1, z0: r.z0, z1: r.z1,
          h: r.h, sector: base.sector, zone: base.zone, skin: base.skin, roomKind: base.roomKind, bulkhead: base.bulkhead };
        if (r.poly) sp.poly = r.poly.map(function (p) { return { x: p.x, z: p.z }; }); // a slanted piece (rules/spaceshape.js)
        if (rects.length > 1) sp.group = s.id;
        if (sink > 0) sp.sink = sink;
        shapeTop(sp);
        if (centi) sp.centipede = true;
        if (moth) sp.moth = true;
        r.sp = sp; spaces.push(sp); return sp;
      });
      groups[s.id] = list;
      // 2026-11-18: a shaped corridor's floor stripe follows its middle (guideLines), drawn once for the whole corridor
      if (base.kind === 'corridor') {
        var rings = []; s.parts.forEach(function (pt) { (pt.poly || []).forEach(function (r) { rings.push(r); }); });
        guideLines(rings).forEach(function (g) { g.space = s.id; guides.push(g); });
      }
      seamsBetween(rects).forEach(function (sm, k) {
        var mid = (sm.from + sm.to) / 2, w = sm.to - sm.from, h = Math.min(sm.a.h, sm.b.h);
        seams.push({ id: s.id + '~' + (k + 1), a: sm.a.sp.id, b: sm.b.sp.id, x: sm.axis === 'x' ? sm.at : mid, z: sm.axis === 'x' ? mid : sm.at,
          axis: sm.axis, seam: true, w: q(w), h: h });
      });
    });

    joinGuides(guides, spaces);

    // A door names the BluuPrints space; with a shaped space it must name the piece whose wall the door is in
    function pieceFor(id, d) {
      var list = groups[id]; if (!list) return id;
      var half = DW / 2, best = null;
      var along = d.axis === 'x' ? d.z : d.x, at = d.axis === 'x' ? d.x : d.z;
      for (var i = 0; i < list.length; i++) {
        var p = list[i], E = axisEdges(p);
        for (var k = 0; k < E.length; k++) {
          var e = E[k];
          if (e.axis !== d.axis || Math.abs(at - e.at) > 1e-6) continue;
          if (along - half >= e.lo - 1e-6 && along + half <= e.hi + 1e-6) return p.id;
          if (along >= e.lo && along <= e.hi && !best) best = p.id;
        }
      }
      if (best) { warnings.push('door ' + d.id + ' does not fit in one piece of ' + id + ': the opening may be cut short'); return best; }
      warnings.push('door ' + d.id + ' is not on the wall of ' + id); return list[0].id;
    }

    // 2026-11-18 (Laurent: "the hangar doors can never be blocked", CONFIG.doors.openHangars): a door into a hangar gets no lock
    var openHangars = !(typeof CONFIG !== 'undefined' && CONFIG.doors && CONFIG.doors.openHangars === false), hangarDoors = [];
    function isHangar(id) {
      var s = (map.spaces || []).filter(function (o) { return o.id === id; })[0];
      return !!s && (s.roomKind === 'hangar' || ((s.kind || 'room') === 'room' && /hangar/i.test(s.label || '') && !/corridor/i.test(s.label || '')));
    }
    var doors = [];
    (map.doors || []).filter(on).forEach(function (d) {
      var o = { id: d.id, a: pieceFor(d.a, d), b: d.b ? pieceFor(d.b, d) : null, x: d.x, z: d.z, axis: d.axis };
      if (d.exit) o.exit = true;
      if (d.exit && (d.airlockSet === 'A' || d.airlockSet === 'B')) o.airlockSet = d.airlockSet; // 2026-11-20 Airlock Sets (rules/airlocks.js)
      if (d.jammed) o.jammed = true;
      if (d.fake && !d.exit && !d.b) o.fake = true; // 2026-11-23 (Asclepius, Laurent): a fake airlock door on an outer wall: looks like an airlock door, sealed, never opens (doors.js)
      if (d.big) o.big = true;
      if (d.marks) o.marks = d.marks; // 2026-11-22: door state marks style for this door (CONFIG.doors.marks; door-marks-test)
      if (d.look) o.look = d.look; // 2026-11-18: a door look picked on the map (CONFIG.doors.looks; none = picked by its id)
      // 2026-11-20 (The RIG, top of the Crew Quarters stairs): an open doorway, no door in it (BluuPrints "Open doorway"):
      // built like a seam, w m wide (default the door width), its lintel at the lower of the two ceilings
      if (d.open) {
        var sa = spaces.filter(function (s) { return s.id === o.a; })[0], sb = spaces.filter(function (s) { return s.id === o.b; })[0];
        o.seam = true; o.opening = true; o.w = num(d.w, DW); if (sa && sb) o.h = Math.min(sa.h, sb.h);
        doors.push(o); return;
      }
      var lk = lockOf(d); if (lk) o.lock = lk;
      if (openHangars && !d.exit && (isHangar(d.a) || isHangar(d.b))) {
        if (o.lock) warnings.push('door ' + d.id + ' leads into a hangar: its lock is left out (hangar doors are never locked)');
        delete o.lock; o.hangar = true; hangarDoors.push(d.id);
      }
      doors.push(o);
    });
    doors = doors.concat(seams);

    function copy(list, fields) {
      return (list || []).filter(on).map(function (p) {
        var o = {}; Object.keys(p).forEach(function (k) { if (k !== 'floor' && (!fields || fields.indexOf(k) >= 0)) o[k] = p[k]; }); return o;
      });
    }

    var WC = (typeof CONFIG !== 'undefined' && CONFIG.walls) || {};
    var FIXTURES = ((typeof CONFIG !== 'undefined' && CONFIG.propModels) || {}).fixtures || ['poster', 'camera', 'electric', 'screen'];
    var built = buildWalls((map.walls || []).filter(on), spaces, doors, warnings,
      { doorW: DW, sill: num(WC.sill, 1.0), door: { w: num(WC.doorW, 1.2), h: num(WC.doorH, 2.1) } });
    // 2026-11-21 (R1050 to R1052, public bathrooms): a cell carved off a room by walls (map.cellLooks: { floor, x0, z0, x1, z1,
    // skin, label }) is a piece of that room once the walls split it; the piece whose middle is in the box takes the cell's skin
    // (any Sector's: skinAny) and name, so the bathroom has the Showers' walls and its own label
    (map.cellLooks || []).filter(on).forEach(function (c) {
      spaces.forEach(function (sp) {
        if (sp.poly) return;
        var mx = (sp.x0 + sp.x1) / 2, mz = (sp.z0 + sp.z1) / 2;
        if (mx < c.x0 || mx > c.x1 || mz < c.z0 || mz > c.z1) return;
        if (c.skin) { sp.skin = c.skin; sp.skinAny = true; }
        if (c.label) sp.label = c.label;
        sp.cellLook = true;
      });
    });
    // 2026-11-27 (brief v3.72): the Gargantuan Larva (map.rules.gargantuan { floor, space }): its body becomes raised-floor boxes
    // in that space (GargantuanRules.boxes, deck coordinates from the space's north-west corner, look 'gargantuan': world.js
    // draws the model, not boxes), and level.gargantuan says where the model goes
    var GR = map.rules && map.rules.gargantuan, garg = [];
    if (GR && typeof GargantuanRules !== 'undefined' && typeof CONFIG !== 'undefined' && CONFIG.gargantuan && (GR.floor || 1) === floor) {
      var gsp = (map.spaces || []).filter(function (s) { return s.id === GR.space; })[0];
      if (!gsp) warnings.push('gargantuan: no space ' + GR.space + ' on floor ' + floor + ': skipped');
      else {
        var gx = Math.min(gsp.x0, gsp.x1), gz = Math.min(gsp.z0, gsp.z1);
        garg.push({ x: gx, z: gz, y: -Math.max(0, num(gsp.sink, 0)), space: gsp.id });
        map = Object.assign({}, map, { platforms: (map.platforms || []).concat(GargantuanRules.boxes(CONFIG.gargantuan).map(function (b, i) {
          return { id: 'gargantuan' + (i + 1), floor: floor, x0: gx + b.x0, x1: gx + b.x1, z0: gz + b.z0, z1: gz + b.z1, top: b.top, rail: false, look: 'gargantuan' };
        })) });
      }
    }
    var pieces = buildPieces(map, on, spaces, warnings, { stairRise: num(WC.stairRise, 0.18), rampStep: num(WC.rampStep, 0.06), railH: num(WC.railH, 1.0) });
    var nw = (map.weapons || []).filter(on).length;
    if (nw) warnings.push(nw + ' weapons on the floor not loaded yet: skipped');
    var floodHz = buildFloods(floods, spaces, pieces);
    var sinks = sinkPieces(spaces), mapProps = copy(map.props), mapCont = copy(map.containers), mapAmmo = copy(map.ammo);
    if (sinks.length) lowerInSinks(sinks, pieces, floodHz, [mapProps, mapCont, mapAmmo]);
    liftOnPlatforms(pieces.platforms, [mapProps, mapCont, mapAmmo], spaces); // 2026-11-19: standing on raised floors
    // 2026-11-19 (Laurent): a hangar with its shuttle opens to space, so no containers or loose loot in it; only inside a
    // shuttle (its gear rack) [FIXED]. Left in the map file, left out here (rules/hangar.js; CONFIG.doors.hangarNoLoot false = off)
    if (typeof HangarRules !== 'undefined' && !(typeof CONFIG !== 'undefined' && CONFIG.doors && CONFIG.doors.hangarNoLoot === false)) {
      var hSpaces = (map.spaces || []).filter(on), nC = mapCont.length, nA = mapAmmo.length;
      mapCont = mapCont.filter(function (c) { return HangarRules.lootAllowed(hSpaces, mapProps, c); });
      mapAmmo = mapAmmo.filter(function (a) { return HangarRules.lootAllowed(hSpaces, mapProps, a); });
      if (nC + nA > mapCont.length + mapAmmo.length) warnings.push((nC - mapCont.length) + ' containers and ' + (nA - mapAmmo.length) + ' ammo spots in hangars left out (hangars open to space)');
    }
    // 2026-11-19 (R804): a door between two sunk rooms stands on the doorway's floor (the higher of the two), not at 0:
    // `base` (m, negative). Its top stays at h, so its panels are taller by -base (doors.js); world.js already leaves the
    // doorway open down to that floor. A door to a room at 0 keeps base 0 (the lip fills under it).
    if (sinks.length) doors.forEach(function (d) {
      if (d.seam || !d.b) return;
      var A = spaces.filter(function (o) { return o.id === d.a; })[0], B = spaces.filter(function (o) { return o.id === d.b; })[0];
      var low = Math.min((A && A.sink) || 0, (B && B.sink) || 0);
      if (low > 0 && d.wall && d.base != null) return; // a deep room's drawn-wall door: buildWalls set it from that floor
      if (low > 0) d.base = -low;
      // 2026-11-20: in a deep sunk room (CONFIG.level.deepSink) the door keeps its own height from the floor it stands on
      if (low > deepSink()) d.h = q((d.h || num(typeof CONFIG !== 'undefined' && CONFIG.doors && CONFIG.doors.height, 2.6)) - low);
    });
    // 2026-11-19 (Laurent, The RIG's Supervisor Area: "fix how the fixed platforms work"): a door whose doorway is raised floor
    // on both sides stands on it: `base` = the lower of the two tops, and its height is kept from there (h grows by base, so
    // doors.js gives the panels their full height and world.js puts the lintel above). Before, it stood at 0 under a 1 m raised
    // floor: 1.6 m of headroom, the player could not pass and its status light hung at eye height.
    raiseDoors(doors, pieces.platforms, num(typeof CONFIG !== 'undefined' && CONFIG.doors && CONFIG.doors.height, 2.6));
    // 2026-11-30 (RIG-Circle Office stairwell): the lintel over a doorway in a wall inside one room (buildWalls) counts its height
    // from the raised floor under it too. Before, The RIG's Office cells (3.2 m up) had their 2.1 m lintels under the floor: sealed.
    built.boxes.forEach(function (b) {
      if (b.block !== false) return;
      var mid = (b.from + b.to) / 2, t = b.fixed === 'x' ? raisedTop(pieces.platforms, b.at, mid) : raisedTop(pieces.platforms, mid, b.at);
      if (t != null && t > 0.05) b.y0 = q(Math.min(b.y0 + t, b.y1));
    });

    var ps = map.playerStart || {};
    var level = {
      name: map.name || 'map',
      spaces: spaces,
      doors: doors,
      // 2026-11-17: props on a wall or the ceiling (posters, cameras, electrical boxes) are fixtures: drawn, never solid
      props: mapProps.filter(function (p) { return FIXTURES.indexOf(p.type) < 0; }).map(turnProp), // 2026-11-18: yaw (any angle)
      fixtures: mapProps.filter(function (p) { return FIXTURES.indexOf(p.type) >= 0; }).map(turnProp),
      containers: mapCont,
      sampleContainers: copy(map.sampleContainers),
      hazards: liftSensors(copy(map.hazards), pieces.platforms).concat(floodHz), // + one 'flood' per space with Shallow water ticked (R574); sensors on a raised floor stand on it (2026-11-19)
      // Each fusebox powers the floor it is on (Power.on(floor)); convertMap sets the real floor on two-floor maps.
      fuseboxes: copy(map.fuseboxes).map(function (f) { f.floor = floor; return f; }),
      windows: built.windows.concat(propPanes(mapProps), portholes(map, on), barWindows(map, on, spaces)), // glass panes (glass.js); edge ones replace that stretch of a room's wall (world.js); + cover props' windows (2026-11-19)
      wallBoxes: built.boxes,       // free-standing wall stretches and lintels (world.js)
      platforms: pieces.platforms,  // raised floors as boxes with a top
      gargantuan: garg,             // 2026-11-27: [{ x, z, y, space }] where the Gargantuan Larva model goes (deck's north-west corner, floor height)
      steps: pieces.steps,          // stairs and ramps as rising boxes (stepUp)
      rails: pieces.rails,          // railing bars
      ammo: mapAmmo,
      sinks: sinks,                 // 2026-11-18: pieces whose floor is below 0 ({ x0..z1, poly, y, space }); LevelGraph.floorAt
      guides: guides,               // 2026-11-18: floor stripes of shaped corridors ({ ax, az, bx, bz, space }); world.js draws them
      // 2026-11-24 (Laurent): coloured floor guide routes on this floor ({ id, colour, pts: [{ x, z }], via: [space ids] }); world.js
      // draws them and leaves out the amber stripe in the spaces they run through (via)
      routes: (map.guideRoutes || []).filter(function (r) { return (r.floor || 1) === floor && (r.pts || []).length > 1; })
        .map(function (r) { return { id: r.id, floor: floor, colour: r.colour, pts: r.pts.map(function (p) { return { x: num(p.x, 0), z: num(p.z, 0) }; }), via: (r.via || []).slice() }; }),
      playerStart: { x: num(ps.x, airSp ? (airSp.x0 + 2.2) : 2), z: num(ps.z, airSp ? (airSp.z0 + airSp.z1) / 2 : 3), yaw: num(ps.yaw, -Math.PI / 2) },
      // 2026-11-18 (R657, Ring Station): more than one start; game.js picks one at random each run (playerStart stays the first,
      // the one BluuPrints shows). Empty when the map has only playerStart.
      playerStarts: (map.playerStarts || []).filter(on).map(function (p) { return { x: num(p.x, 0), z: num(p.z, 0), yaw: num(p.yaw, -Math.PI / 2) }; }),
      // 2026-11-30 The Circle (R2073, R2084): BluuPrints Circle spawns on this floor, { id, team: 'ffa' | 'marines' | 'raiders', x, z, yaw, floor }.
      // The raid game ignores them; game.js reads them in a Circle match (rules/circle.js pickSpawn)
      circleSpawns: (map.circleSpawns || []).filter(on).map(function (p) { return { id: p.id, team: p.team || 'ffa', x: num(p.x, 0), z: num(p.z, 0), yaw: num(p.yaw, 0), floor: floor }; })
    };
    placeFixtures(level.fixtures, spaces, doors, DW); // 2026-11-18: on the face of their wall (CONFIG.propModels.wallSnap)
    // F1 (2026-11-18): wall containers (wall cabinet, first aid box) hang at their y on the face of their wall, like the fixtures
    var CT = (typeof CONFIG !== 'undefined' && CONFIG.loot && CONFIG.loot.containers) || {};
    var wallCont = level.containers.filter(function (c) { return CT[c.type] && CT[c.type].wall; });
    wallCont.forEach(function (c) { if (c.y == null) c.y = num(CT[c.type].y, 1.2); c.wall = true; });
    placeFixtures(wallCont, spaces, doors, DW);
    var cfgNever = (typeof CONFIG !== 'undefined' && CONFIG.doors && CONFIG.doors.neverLock) || []; // what the game would use without a map list
    if (map.neverLock || hangarDoors.length) level.neverLock = (map.neverLock || cfgNever).concat(hangarDoors);
    // 2026-11-19 (Laurent, The RIG: "no Disabled doors"): map.rules.noDisabledDoors = no door is ever rolled Disabled on this map
    // (game.js startRun); its fixed locks (keys) and jammed doors stay as drawn
    if (map.rules && map.rules.noDisabledDoors) level.noDisabled = true;
    if (map.rules && map.rules.spawnEitherSet) level.spawnEitherSet = true; // 2026-11-20 (R903): a run may start at Set B airlocks too
    if (map.hub && map.rules && map.rules.hub) level.hub = JSON.parse(JSON.stringify(map.hub)); // 2026-11-22 walkable HUB (hub-walk-plan.md): traders, blockers, interaction points (hub-walk.js)
    if (map.rules && map.rules.railLamps) level.railLamps = map.rules.railLamps; // 2026-11-27 (R1791, Depot Floor 1): lit only by lamps on the railings (rules/lights.js)
    if (map.rules && map.rules.catwalkSkin) level.catwalkSkin = true; // 2026-11-27 (Asclepius Chemistry Lab): railed raised floors take their room's lower-wall skin on their sides (world.js)
    if (map.rules && map.rules.lampGrid) level.lampGrid = map.rules.lampGrid; // 2026-11-22 (R1164, Asclepius): a lamp grid in big rooms (rules/lights.js)
    if (map.rules && map.rules.blackouts) level.blackouts = true; // 2026-11-30 Moondocks rolling blackouts (rules/blackout.js, CONFIG.blackouts)
    // 2026-11-23 (Laurent, HUB: "lights ... come from real light sources, so wall fixtures and standing lamps"): map.lamps lists the
    // map's own lamps; with map.rules.mapLamps only these light it (no automatic ceiling or wall lamps; rules/lights.js)
    if (map.lamps) level.lamps = copy(map.lamps.filter(function (L) { return L.floor == null || on(L); })); // 2026-12-01: only this floor's (a lamp with no floor: every floor, as before)
    if (map.rules && map.rules.mapLamps) level.mapLamps = true;
    var lampsNow = lampsOnProps(level.lamps || [], (map.props || []).filter(on), true); // 2026-11-23 (Laurent: "do the same for asclepius"): every map
    if (lampsNow.length || level.lamps) level.lamps = lampsNow;
    level.floors = [{ floor: floor, shift: 0 }]; level.startFloor = floor; // F2: which floor this is (its fusebox is on it)
    if (opts.floor) addCars(map, level, floor, warnings, DW); // F4: the elevator car on this floor (two-floor maps only)
    return { level: level, warnings: warnings };
  }

  // ---- The elevator (2026-11-18, brief v1.67, floor-links-build-plan.md F4) ----
  // BluuPrints "Elevator": { id, floor, stops, x0, x1, z0, z1, side } (rules/elevator.js). On every floor it stops at, the car
  // is a small room of its own (kind 'elevator', id carId) with one door (doorId) into the room beside it, so walls, lamps,
  // collision, routes and hearing treat it like any room. The door is driven by the elevator, never opened by hand.
  function carId(id, f) { return 'elev:' + id + ':' + f; }
  function carDoorId(id, f) { return 'elev:' + id + ':' + f + ':door'; }
  function addCars(map, level, f, warnings, DW) {
    if (typeof ElevatorRules === 'undefined') return;
    var EC = (typeof CONFIG !== 'undefined' && CONFIG.floorLinks && CONFIG.floorLinks.elevator) || { carH: 2.8, doorTime: 1 };
    (map.elevators || []).forEach(function (E) {
      var stops = ElevatorRules.stopsOf(E), name = 'elevator ' + E.id;
      if (stops.indexOf(f) < 0) return;
      var g = ElevatorRules.geometry(E, level.spaces.map(function (s) { return { id: s.id, floor: f, kind: s.kind, label: s.label, x0: s.x0, x1: s.x1, z0: s.z0, z1: s.z1 }; }), { doorW: DW });
      if (f === (E.floor || stops[0])) g.problems.forEach(function (pb) { warnings.push(name + ' ' + pb); });
      var st = g.stops.filter(function (q) { return q.floor === f; })[0];
      st.problems.forEach(function (pb) { warnings.push(name + ' ' + pb); });
      if (!st.room) return; // no room to open into: no stop on this floor
      var r = ElevatorRules.rectOf(E), d = g.door, room = level.spaces.filter(function (s) { return s.id === st.room; })[0];
      level.spaces.push({ id: carId(E.id, f), kind: 'elevator', label: 'ELEVATOR', x0: r.x0, x1: r.x1, z0: r.z0, z1: r.z1, h: num(E.h, EC.carH),
        sector: room.sector, zone: room.zone, skin: room.skin, roomKind: room.roomKind, elevator: E.id });
      level.doors.push({ id: carDoorId(E.id, f), a: carId(E.id, f), b: st.room, x: d.x, z: d.z, axis: d.axis, elevator: E.id, openTime: EC.doorTime, closeTime: EC.doorTime });
    });
  }
  // After the floors are merged: level.elevators [{ id, stops: [{ floor, shift, space, door, room, rect, doorAt, fit }], start }]
  // and one link per pair of neighbouring stops ({ kind: 'elevator', elevator, a, b (the cars), cost }) for routes.
  function buildElevators(map, level, floors, start, warnings) {
    level.elevators = [];
    if (typeof ElevatorRules === 'undefined') return;
    var EC = (typeof CONFIG !== 'undefined' && CONFIG.floorLinks && CONFIG.floorLinks.elevator) || { doorW: 2, routeCost: 24, callOffset: 0.4, panelIn: 0.55, buttonY: 1.25 };
    var wallT = (typeof CONFIG !== 'undefined' && CONFIG.level && CONFIG.level.wallThickness) || 0.2;
    (map.elevators || []).forEach(function (E) {
      var name = 'elevator ' + E.id, d0 = ElevatorRules.doorOf(E);
      var stops = ElevatorRules.stopsOf(E).filter(function (f) { return floors.indexOf(f) >= 0 && level.spaces.some(function (s) { return s.id === carId(E.id, f); }); });
      if (stops.length < 2) {
        warnings.push(name + ' has fewer than two floors it can stop at: skipped');
        level.spaces = level.spaces.filter(function (s) { return s.elevator !== E.id; });
        level.doors = level.doors.filter(function (dd) { return dd.elevator !== E.id; });
        return;
      }
      var info = { id: E.id, start: stops.indexOf(start) >= 0 ? start : stops[0], stops: stops.map(function (f) {
        var sh = (f - start) * FLOOR_SHIFT, sp = level.spaces.filter(function (s) { return s.id === carId(E.id, f); })[0];
        var dr = level.doors.filter(function (dd) { return dd.id === carDoorId(E.id, f); })[0];
        var rect = { x0: sp.x0, x1: sp.x1, z0: sp.z0, z1: sp.z1 }, at = { x: d0.x + sh, z: d0.z, axis: d0.axis, nx: d0.nx, nz: d0.nz, side: d0.side };
        return { floor: f, shift: sh, space: sp.id, door: dr.id, room: dr.b, rect: rect, doorAt: at, fit: ElevatorRules.fittings(rect, at, EC, wallT) };
      }) };
      level.elevators.push(info);
      for (var i = 0; i + 1 < info.stops.length; i++) {
        var A = info.stops[i], B = info.stops[i + 1];
        level.links.push({ id: 'elev-' + E.id + '-' + A.floor + '-' + B.floor, kind: 'elevator', elevator: E.id, a: A.space, b: B.space,
          ax: (A.rect.x0 + A.rect.x1) / 2, az: (A.rect.z0 + A.rect.z1) / 2, bx: (B.rect.x0 + B.rect.x1) / 2, bz: (B.rect.z0 + B.rect.z1) / 2, cost: EC.routeCost,
          soundCost: Math.abs(floorRise(level, A.floor, B.floor)) }); // S1: each floor's own height // F5: sound up an open car's shaft (FloorSound.hearPass)
      }
    });
  }

  // ---- Two or more floors (2026-11-17, brief v1.67, floor-links-build-plan.md F2) ----
  // Every floor is built on its own (convert with opts.floor) and laid out side by side, FLOOR_SHIFT m apart along x,
  // so no two floors ever share a spot: room lookups, distances, hearing and spawning keep working unchanged, and the
  // camera (120 m far plane) never sees the other floor. The start (airlock) floor keeps the map's own coordinates.
  // The floors are drawn stacked where they meet (shaft, elevator: F3, F4). LevelGraph.floorOf(level, x) gives the floor.
  // 2026-11-27 (S1, R1672): the height of floor f's 0 in m. map.floors[].y when it is a number (BluuPrints Map settings),
  // else (f - 1) x floorGap as before, so a map that sets no heights gives the same numbers as it always did.
  function floorHeight(map, f) {
    var e = (map.floors || []).filter(function (o) { return o && o.id === f; })[0];
    return e && typeof e.y === 'number' && isFinite(e.y) ? e.y : (f - 1) * num(map.floorGap, 8);
  }
  // Metres from floor a up to floor b on a converted level (negative when b is below a)
  function floorRise(level, a, b) {
    function y(f) { var e = (level.floors || []).filter(function (o) { return o.floor === f; })[0]; return e && typeof e.y === 'number' ? e.y : (f - 1) * (level.floorGap || 8); }
    return y(b) - y(a);
  }
  var FLOOR_SHIFT = 1000;   // m between floors in game coordinates [CLAUDE]; BluuPrints coordinates must stay within +-450 m
  var SHIFT_KEYS = { x: 1, x0: 1, x1: 1, ax: 1, bx: 1 }; // fields that are x coordinates (rx, nx, w, at... are not)

  function shiftX(o, dx) {
    if (Array.isArray(o)) { o.forEach(function (v) { shiftX(v, dx); }); return; }
    if (!o || typeof o !== 'object') return;
    // Wall stretches and glass panes: { fixed: 'x' | 'z', at, from, to }; at is x when fixed is 'x', else from / to are
    if (o.fixed === 'x' && typeof o.at === 'number') o.at += dx;
    // 2026-11-27: a stair step's run ({ axis, dir, front }): front is an x when the stair climbs along x (it was left unshifted,
    // so on any floor but the start floor those treads were drawn 1000 m away; world.js treadOnly)
    if (o.axis === 'x' && typeof o.dir === 'number' && typeof o.front === 'number') o.front += dx;
    else if (o.fixed === 'z' && typeof o.from === 'number') { o.from += dx; o.to += dx; }
    Object.keys(o).forEach(function (k) {
      var v = o[k];
      if (typeof v === 'number') { if (SHIFT_KEYS[k]) o[k] = v + dx; }
      else if (v && typeof v === 'object' && k !== 'lock') shiftX(v, dx);
    });
  }

  // map: a parsed BluuPrints file. One floor with spaces: exactly convert(map). More: every floor, side by side.
  // 2026-11-20 Airlock Sets: the map check (at least one airlock of Set A and one of Set B, R902) runs on the whole map
  function convertMap(map, opts) {
    var res = convertFloors(map, opts);
    if (typeof AirlockRules !== 'undefined') AirlockRules.check(res.level).forEach(function (w) { res.warnings.push(w); });
    return res;
  }
  function convertFloors(map, opts) {
    opts = opts || {};
    var floors = [];
    (map.spaces || []).forEach(function (s) { var f = s.floor || 1; if (floors.indexOf(f) < 0) floors.push(f); });
    floors.sort(function (a, b) { return a - b; });
    if (floors.length < 2 || opts.floor) return convert(map, opts);
    var airSp = (map.spaces || []).filter(function (s) { return s.kind === 'airlock'; })[0];
    var start = (airSp && airSp.floor) || (map.rules && map.rules.airlockFloor) || floors[0];
    if (floors.indexOf(start) < 0) start = floors[0];
    var warnings = [], level = null, seen = {};
    floors.forEach(function (f) {
      var res = convert(map, { floor: f }), L = res.level, dx = (f - start) * FLOOR_SHIFT;
      res.warnings.forEach(function (w) { warnings.push('floor ' + f + ': ' + w); });
      L.spaces.forEach(function (s) {
        s.floor = f;
        if (Math.abs(s.x0) > 450 || Math.abs(s.x1) > 450) warnings.push('space ' + s.id + ' is more than 450 m from the middle: floors may overlap');
        if (seen[s.id]) warnings.push('space id ' + s.id + ' is on more than one floor'); seen[s.id] = true;
      });
      ['props', 'fixtures', 'containers', 'sampleContainers', 'hazards', 'fuseboxes', 'ammo'].forEach(function (k) { (L[k] || []).forEach(function (o) { o.floor = f; }); });
      var ps = L.playerStart; delete L.playerStart;
      shiftX(L, dx);
      if (f === start) L.playerStart = ps;
      if (!level) { level = L; return; }
      Object.keys(L).forEach(function (k) {
        if (Array.isArray(L[k])) level[k] = (level[k] || []).concat(L[k]);
        else if (k === 'playerStart') level.playerStart = L[k];
      });
    });
    // 2026-11-27 (stairwell-link-build-plan.md S1, R1672, R1679): each floor's height (y, m) from map.floors[].y, else (f - 1) x floorGap
    level.floors = floors.map(function (f) { return { floor: f, shift: (f - start) * FLOOR_SHIFT, y: floorHeight(map, f) }; });
    level.startFloor = start;
    level.floorShift = FLOOR_SHIFT;
    level.floorGap = num(map.floorGap, 8); // m between floors as drawn stacked (F3, F4)
    if (map.rules && map.rules.noDisabledDoors) level.noDisabled = true; // 2026-11-19: no door rolled Disabled (see convert)
    // 2026-11-22 (Laurent, R1253): one named key per map unlocks its elevators (map.rules.elevatorKey, BluuPrints Map settings)
    if ((map.elevators || []).length) level.elevatorKey = elevatorKeyOf(map);
    if (map.hub && map.rules && map.rules.hub) level.hub = JSON.parse(JSON.stringify(map.hub)); // 2026-11-22 walkable HUB (hub-walk-plan.md): traders, blockers, interaction points (hub-walk.js)
    if (map.rules && map.rules.railLamps) level.railLamps = map.rules.railLamps; // 2026-11-27 (R1791): see convert
    if (map.rules && map.rules.catwalkSkin) level.catwalkSkin = true; // 2026-11-27: see convert
    if (map.rules && map.rules.lampGrid) level.lampGrid = map.rules.lampGrid; // 2026-11-22 (R1164): see convert
    if (map.rules && map.rules.blackouts) level.blackouts = true; // 2026-11-30: see convert
    // each floor's neverLock (map list + its hangar doors) was joined above; keep each id once
    if (map.neverLock || level.neverLock) level.neverLock = (map.neverLock || []).concat(level.neverLock || []).filter(function (id, i, a) { return a.indexOf(id) === i; });
    buildShafts(map, level, floors, start, warnings);
    buildElevators(map, level, floors, start, warnings); // F4
    return { level: level, warnings: warnings };
  }

  // ---- Climbable shafts (2026-11-17, brief v1.67, floor-links-build-plan.md F3) ----
  // BluuPrints "Shaft": { id, floor (the lower floor), to (the floor it reaches), x0, x1, z0, z1 }. The rectangle must sit in one
  // room on each floor. Its raised floors are the ledges. level.shafts and level.links: see rules/shaft.js.
  function buildShafts(map, level, floors, start, warnings) {
    level.shafts = []; level.links = [];
    (map.shafts || []).forEach(function (s) {
      var lf = s.floor || 1, uf = s.to || lf + 1, name = 'shaft ' + s.id;
      if (floors.indexOf(lf) < 0 || floors.indexOf(uf) < 0 || uf <= lf) { warnings.push(name + ' joins floor ' + lf + ' to floor ' + uf + ', which is not a floor above it with rooms: skipped'); return; }
      var sl = (lf - start) * FLOOR_SHIFT, su = (uf - start) * FLOOR_SHIFT;
      var x0 = Math.min(s.x0, s.x1), x1 = Math.max(s.x0, s.x1), z0 = Math.min(s.z0, s.z1), z1 = Math.max(s.z0, s.z1);
      var lo = { x0: x0 + sl, x1: x1 + sl, z0: z0, z1: z1 }, cx = (x0 + x1) / 2, cz = (z0 + z1) / 2;
      function roomOver(f, dx) { // the piece of a room on floor f that holds the whole rectangle
        return level.spaces.filter(function (sp) { return sp.floor === f && x0 + dx >= sp.x0 - 1e-6 && x1 + dx <= sp.x1 + 1e-6 && z0 >= sp.z0 - 1e-6 && z1 <= sp.z1 + 1e-6; })[0] || null;
      }
      var lsp = roomOver(lf, sl), usp = roomOver(uf, su);
      if (!lsp) { warnings.push(name + ' is not inside one room on floor ' + lf + ': skipped'); return; }
      if (!usp) { warnings.push(name + ' has no room above it on floor ' + uf + ' (the hole must be inside one room): skipped'); return; }
      var H = floorRise(level, lf, uf); // S1: each floor's own height (was floorGap x (uf - lf))
      if (!(H > 0)) { warnings.push(name + ': floor ' + uf + ' is not higher than floor ' + lf + ': skipped'); return; }
      // 2026-11-27 (S2): a room sunk below its floor's 0 has its ceiling at h - sink (Depot's Flooded Hall: 13.7 m from a floor 10 m down)
      var roomH = q(lsp.h - (lsp.sink || 0)), stairs = !!s.stairs;
      if (roomH >= H) warnings.push(name + ': the room ' + lsp.id + ' is ' + roomH + ' m high, as high as the floor above (' + H + ' m)');
      function inLo(p) { var px = (p.x0 + p.x1) / 2, pz = (p.z0 + p.z1) / 2; return px > lo.x0 && px < lo.x1 && pz > lo.z0 && pz < lo.z1; }
      function covers(p) { return p.x0 <= lo.x0 + 1e-3 && p.x1 >= lo.x1 - 1e-3 && p.z0 <= lo.z0 + 1e-3 && p.z1 >= lo.z1 - 1e-3; }
      // a stairwell's raised floor under the whole rectangle is the ground at its foot (Depot's north landing), not a ledge
      var ledges = (level.platforms || []).filter(function (p) { return inLo(p) && !(stairs && covers(p)); }).map(function (p) { return { x0: p.x0, x1: p.x1, z0: p.z0, z1: p.z1, top: p.top }; });
      // 2026-11-27 (stairwell-link-build-plan.md S2, R1671): a stairwell (BluuPrints Shaft, "Stairs" ticked): its way up is the
      // stairs and ramps drawn inside the rectangle on the lower floor, with any raised floors there as landings
      var WC = (typeof CONFIG !== 'undefined' && CONFIG.walls) || {}, stepUp = num(WC.stepUp, 0.25);
      if (stairs) (level.steps || []).filter(inLo).forEach(function (p) {
        ledges.push({ x0: p.x0, x1: p.x1, z0: p.z0, z1: p.z1, top: p.top, stair: p.stair, run: p.run ? { axis: p.run.axis, dir: p.run.dir } : null, tread: p.tread });
      });
      // the ground at the foot: a raised floor under the whole rectangle that is not one of its ledges (Depot: the north landing), else the room's floor
      var base = -(lsp.sink || 0);
      (level.platforms || []).forEach(function (p) { if (covers(p) && p.top > base) base = p.top; });
      var sh = { id: s.id, lower: lf, upper: uf, lowerSpace: lsp.id, upperSpace: usp.id, lo: lo, dx: su - sl, H: H, roomH: roomH, topH: H + usp.h, ledges: ledges,
        room: { x0: lsp.x0, x1: lsp.x1, z0: lsp.z0, z1: lsp.z1 }, upRoom: { x0: usp.x0 - (su - sl), x1: usp.x1 - (su - sl), z0: usp.z0, z1: usp.z1 } };
      if (stairs) { sh.stairs = true; sh.base = q(base); sh.stepUp = stepUp; }
      level.shafts.push(sh);
      var link = { id: 'shaft-' + s.id, kind: 'shaft', shaft: s.id, a: lsp.id, b: usp.id, ax: cx + sl, az: cz, bx: cx + su, bz: cz, cost: H };
      level.links.push(link);
      if (stairs) {
        link.stairs = true;
        var walk = typeof ShaftRules !== 'undefined' ? ShaftRules.walk(sh, stepUp) : null;
        if (!walk) {
          warnings.push(name + ' (stairs) cannot be walked: from the floor to the hole\'s edge each step must rise at most ' + stepUp + ' m, the top step level with the floor above, at the rectangle\'s edge, with the upper room past it');
          link.downOnly = true;
        } else {
          sh.walk = walk; link.cost = q(ShaftRules.pathLength(walk));
          link.ax = walk[0].x; link.az = walk[0].z; var e = walk[walk.length - 1]; link.bx = e.x + sh.dx; link.bz = e.z;
        }
        return;
      }
      var C = (typeof CONFIG !== 'undefined' && CONFIG.climb) || { maxLedge: 1.5 };
      if (typeof ShaftRules !== 'undefined' && !ShaftRules.chain(sh, C.maxLedge, SHAFT_GAP)) {
        warnings.push(name + ' cannot be climbed: each ledge must be at most ' + C.maxLedge + ' m above the one before and ' + SHAFT_GAP + ' m away, the top one ' + C.maxLedge + ' m under the floor above and ' + SHAFT_GAP + ' m from the shaft edge');
        link.downOnly = true; // R659 A (2026-11-18): you and Pirates can only drop down it (routes with oneWay); Astropods still crawl it both ways
      }
    });
  }
  var SHAFT_GAP = 1.2; // m across from one ledge to the next (the shaft check in BluuPrints uses the same) [CLAUDE]

  // Reads ?map=<name> from the address and swaps LEVEL for the converted map. Synchronous on purpose: the game
  // scripts that follow read LEVEL as they load.
  var loaded = null, warnings = [], error = null, flagInfo = null, questDoors = [];
  // fallback: the map to load when the address names none (the game page passes CONFIG.level.defaultMap).
  // ?map=ship always means the cycle 1 ship.
  function fromAddress(search, fallback) {
    var m = /[?&]map=([^&#]+)/.exec(search || '');
    var raw = m ? decodeURIComponent(m[1]) : fallback;
    var res0 = fromAddressMap(search, raw);
    mapRules(search, loaded); // 2026-11-22 Map Rules: this map's settings into CONFIG (the normal values for any other map)
    return res0;
  }
  // 2026-11-22 (Laurent): Map Rules (rules/map-rules.js, Registree: tools/registree.html). CONFIG.mapRules, or the tool's draft with ?rules=draft
  var rulesInfo = null;
  function mapRules(search, name) {
    if (typeof MapRules === 'undefined') return;
    var data = CONFIG.mapRules || { maps: {} }, from = 'config.js';
    if (/[?&]rules=draft/.test(search || '')) {
      try { var d = JSON.parse(localStorage.getItem('dto-maprules-v1') || 'null'); if (d && d.maps) { data = d; from = 'the Registree draft (?rules=draft)'; } } catch (e) {}
    }
    // 2026-11-26 (Laurent, R1550): a world flag can change a map's settings once it is on (CONFIG.level.flagRules, e.g. Pirates on
    // The RIG after Improvised Exterminator). Put over the map's own settings in a copy, so MapRules.apply puts them back as usual.
    var on = typeof WorldFlags !== 'undefined' ? WorldFlags.list() : [], fl = ((CONFIG.level && CONFIG.level.flagRules) || []).filter(function (f) { return f.map === name && on.indexOf(f.flag) >= 0; });
    if (fl.length) {
      var e0 = (data.maps || {})[name] || {}, set = Object.assign({}, e0.set);
      fl.forEach(function (f) { Object.assign(set, f.set); });
      data = Object.assign({}, data, { maps: Object.assign({}, data.maps) }); data.maps[name] = Object.assign({}, e0, { set: set });
      from += ' + world flags ' + fl.map(function (f) { return f.flag; }).join(', ');
    }
    var r = MapRules.apply(CONFIG, name, data);
    rulesInfo = { map: name, from: from, applied: r.applied, warnings: r.warnings };
    if (r.applied.length) console.info('Map Rules for ' + name + ' from ' + from + ': ' + r.applied.length + ' settings (' + r.applied.join(', ') + ')');
    r.warnings.forEach(function (w) { console.warn('Map Rules ' + name + ': ' + w); });
  }
  function fromAddressMap(search, raw) {
    if (!raw || raw === 'ship') return null;
    var name = String(raw).replace(/\.json$/, '').replace(/[^A-Za-z0-9_.-]/g, '');
    try {
      var xhr = new XMLHttpRequest();
      xhr.open('GET', 'maps/' + name + '.json?v=' + Date.now(), false);
      xhr.send(null);
      if (xhr.status !== 200) throw new Error('could not read maps/' + name + '.json (status ' + xhr.status + '). Start the game with run.sh.');
      var raw = JSON.parse(xhr.responseText);
      if (typeof ObjectiveRules !== 'undefined') objCache[name] = ObjectiveRules.resolve(raw); // 2026-11-23 map objectives (R1394), before world flags
      // 2026-11-20 World flags (world-flags-plan.md W2): elements with Only when / Gone when / Changes when are settled
      // here, before anything is built, from the player's flags (WorldFlags; next load only)
      var fw = [];
      if (typeof WorldFlagRules !== 'undefined') {
        var on = typeof WorldFlags !== 'undefined' ? WorldFlags.list() : [], fr = WorldFlagRules.apply(raw, on);
        flagInfo = { declared: (raw.flags || []).map(function (f) { return { id: String(f.id), label: f.label || '' }; }), used: WorldFlagRules.used(raw),
          on: on, removed: fr.removed.length, changed: fr.changed.length };
        raw = fr.map; fw = fr.warnings.map(function (w) { return 'world flags: ' + w; });
        // 2026-11-26 (Laurent): an overgrown planter burnt on an earlier raid of this map stays dead (planter-fire.js sets the flag)
        if (typeof PlanterFireRules !== 'undefined' && CONFIG.planterFire) {
          var PT = CONFIG.planterFire.types || [];
          (raw.props || []).forEach(function (pr) {
            if (!pr || PT.indexOf(pr.type) < 0 || pr.id == null) return;
            var fid = PlanterFireRules.flagId(name, pr.id);
            if (on.indexOf(fid) >= 0) pr.burnt = true;
            if (WorldFlags.isOn(fid) || on.indexOf(fid) >= 0) flagInfo.declared.push({ id: fid, label: 'Planter ' + pr.id + ' burnt (planter fire)' }); // the debug panel's tick box
          });
        }
      }
      // 2026-11-21 trader quests: an active quest's doors take its unique key locks (QuestRules.mapPatch; the HUB reloads on accept)
      if (typeof QuestRules !== 'undefined' && typeof Save !== 'undefined' && Save.current() && CONFIG.hub && CONFIG.hub.quests) {
        questDoors = QuestRules.mapPatch(CONFIG.hub.quests.list, Save.current(), name, raw);
      }
      var res = convertMap(raw);
      RAW = raw; // 2026-11-26: the map sign draws its plan from it (models/map-sign.js)
      res.warnings = fw.concat(res.warnings);
      LEVEL = res.level; warnings = res.warnings; loaded = name;
      LEVEL.keyMap = { file: name, names: keyNamesOf(raw, LEVEL) }; // 2026-11-22 keycards: keys made on this map carry its file (KeycardRules.stamp)
      if (warnings.length) console.warn('Map ' + name + ':\n' + warnings.join('\n'));
    } catch (e) {
      error = 'MAP NOT LOADED (' + name + '): ' + e.message + ' The cycle 1 ship is used instead.';
      console.error(error);
    }
    return loaded;
  }

  // 2026-11-23 (R1394): a map's objectives (ObjectiveRules.resolve), for quest goals that name one. The loaded map's come from
  // its read; any other map is read once (synchronous, cached) the first time a quest asks. null = the map cannot be read.
  var objCache = {};
  function objectivesOf(file) {
    if (!file || typeof ObjectiveRules === 'undefined') return null;
    var name = String(file).replace(/\.json$/, '').replace(/[^A-Za-z0-9_.-]/g, '');
    if (name in objCache) return objCache[name];
    objCache[name] = null;
    try {
      if (typeof XMLHttpRequest === 'undefined') return null;
      var xhr = new XMLHttpRequest();
      xhr.open('GET', 'maps/' + name + '.json?v=' + Date.now(), false); xhr.send(null);
      if (xhr.status === 200) objCache[name] = ObjectiveRules.resolve(JSON.parse(xhr.responseText));
      else console.warn('Map objectives: could not read maps/' + name + '.json (status ' + xhr.status + ')');
    } catch (e) { console.warn('Map objectives: ' + name + ': ' + e.message); }
    return objCache[name];
  }

  return { rawMap: function () { return RAW; }, objectivesOf: objectivesOf, elevatorKeyOf: elevatorKeyOf, keyNamesOf: keyNamesOf, convert: convert, convertMap: convertMap, guideLines: guideLines, FLOOR_SHIFT: FLOOR_SHIFT, SHAFT_GAP: SHAFT_GAP, floorHeight: floorHeight, floorRise: floorRise, carId: carId, carDoorId: carDoorId, lockOf: lockOf, fromAddress: fromAddress,
    loaded: function () { return loaded; }, rules: function () { return rulesInfo; }, flags: function () { return flagInfo; }, questDoors: function () { return questDoors.slice(); }, warnings: function () { return warnings.slice(); }, error: function () { return error; } };
})();

if (typeof location !== 'undefined' && typeof XMLHttpRequest !== 'undefined') {
  MapLoader.fromAddress(location.search, (typeof window !== 'undefined' && window.DTO_GAME_PAGE &&
    typeof CONFIG !== 'undefined' && CONFIG.level && CONFIG.level.defaultMap) || null);
}
