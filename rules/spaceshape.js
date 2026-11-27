// Slanted rooms (2026-11-18, Laurent: Ring Station "a true octogon with corridors in straight lines"; R678 to R680, plan D1/D2).
// A space is a rectangle (x0, x1, z0, z1) unless the loader cut it from a shape with slanted walls: then it also has
// `poly`, its outline as a convex polygon [{ x, z }, ...] (x0..z1 stay its bounding box). Every check that asks "is this
// point in the room", "keep it inside", "a random spot" or "which walls does it have" goes through here, so rectangles
// keep working exactly as before and slanted pieces are exact. Pure logic, no three.js.
var SpaceShape = (function () {
  var EPS = 1e-6;

  function pts(sp) {
    if (sp.poly && sp.poly.length >= 3) return sp.poly;
    return [{ x: sp.x0, z: sp.z0 }, { x: sp.x1, z: sp.z0 }, { x: sp.x1, z: sp.z1 }, { x: sp.x0, z: sp.z1 }];
  }
  function slanted(sp) { return !!(sp && sp.poly && sp.poly.length >= 3); }
  function centre(sp) {
    if (!slanted(sp)) return { x: (sp.x0 + sp.x1) / 2, z: (sp.z0 + sp.z1) / 2 };
    var x = 0, z = 0, p = sp.poly; for (var i = 0; i < p.length; i++) { x += p[i].x; z += p[i].z; }
    return { x: x / p.length, z: z / p.length };
  }
  function area(sp) {
    if (!slanted(sp)) return (sp.x1 - sp.x0) * (sp.z1 - sp.z0);
    var a = 0, p = sp.poly; for (var i = 0; i < p.length; i++) { var u = p[i], v = p[(i + 1) % p.length]; a += u.x * v.z - v.x * u.z; }
    return Math.abs(a) / 2;
  }

  // The walls: [{ ax, az, bx, bz, nx, nz (unit, pointing into the room), len, fixed: 'x' | 'z' | null, at, from, to }]
  // (fixed 'x': the line x = at from z = from to z = to; null: a slanted wall). Cached on the space.
  function edges(sp) {
    if (sp._edges && sp._edgesKey === key(sp)) return sp._edges;
    var p = pts(sp), c = centre(sp), out = [];
    for (var i = 0; i < p.length; i++) {
      var a = p[i], b = p[(i + 1) % p.length], dx = b.x - a.x, dz = b.z - a.z, len = Math.hypot(dx, dz);
      if (len < 1e-6) continue;
      var nx = -dz / len, nz = dx / len;
      if ((c.x - a.x) * nx + (c.z - a.z) * nz < 0) { nx = -nx; nz = -nz; }
      var e = { ax: a.x, az: a.z, bx: b.x, bz: b.z, nx: nx, nz: nz, len: len, fixed: null };
      if (Math.abs(dx) < 1e-6) { e.fixed = 'x'; e.at = a.x; e.from = Math.min(a.z, b.z); e.to = Math.max(a.z, b.z); }
      else if (Math.abs(dz) < 1e-6) { e.fixed = 'z'; e.at = a.z; e.from = Math.min(a.x, b.x); e.to = Math.max(a.x, b.x); }
      out.push(e);
    }
    Object.defineProperty(sp, '_edges', { value: out, writable: true, configurable: true, enumerable: false });
    Object.defineProperty(sp, '_edgesKey', { value: key(sp), writable: true, configurable: true, enumerable: false });
    return out;
  }
  function key(sp) { var p = pts(sp); return p.length + ':' + p[0].x + ',' + p[0].z + ':' + sp.x0 + ',' + sp.z1; }
  function slantEdges(sp) { return slanted(sp) ? edges(sp).filter(function (e) { return !e.fixed; }) : []; }

  // Inside, at least m from every wall (m < 0: up to -m outside counts)
  function inside(sp, x, z, m) {
    m = m || 0;
    if (x < sp.x0 + m - EPS || x > sp.x1 - m + EPS || z < sp.z0 + m - EPS || z > sp.z1 - m + EPS) return false;
    if (!slanted(sp)) return true;
    var E = edges(sp);
    for (var i = 0; i < E.length; i++) if ((x - E[i].ax) * E[i].nx + (z - E[i].az) * E[i].nz < m - EPS) return false;
    return true;
  }
  // Distance from (x, z) to the nearest wall, measured inward (negative: outside)
  function wallDist(sp, x, z) {
    var E = edges(sp), d = Infinity;
    for (var i = 0; i < E.length; i++) d = Math.min(d, (x - E[i].ax) * E[i].nx + (z - E[i].az) * E[i].nz);
    return d;
  }
  // The nearest spot at least m inside (a room narrower than 2m: its middle)
  function clamp(sp, x, z, m) {
    m = m || 0;
    var lo = sp.x0 + m, hi = sp.x1 - m, cx = lo <= hi ? Math.min(hi, Math.max(lo, x)) : (sp.x0 + sp.x1) / 2;
    lo = sp.z0 + m; hi = sp.z1 - m;
    var cz = lo <= hi ? Math.min(hi, Math.max(lo, z)) : (sp.z0 + sp.z1) / 2;
    if (!slanted(sp)) return { x: cx, z: cz };
    var E = edges(sp);
    for (var it = 0; it < 6; it++) {
      var moved = false;
      for (var i = 0; i < E.length; i++) {
        var d = (cx - E[i].ax) * E[i].nx + (cz - E[i].az) * E[i].nz;
        if (d < m - EPS) { cx += E[i].nx * (m - d); cz += E[i].nz * (m - d); moved = true; }
      }
      if (!moved) return { x: cx, z: cz };
    }
    if (inside(sp, cx, cz, Math.min(m, 0.05))) return { x: cx, z: cz };
    var c = centre(sp); return { x: c.x, z: c.z };
  }
  // A random spot at least m inside (rnd: a 0..1 generator, default Math.random)
  function random(sp, m, rnd) {
    rnd = rnd || Math.random; m = m || 0;
    var w = Math.max(0, sp.x1 - sp.x0 - 2 * m), d = Math.max(0, sp.z1 - sp.z0 - 2 * m);
    if (!slanted(sp)) return { x: sp.x0 + m + rnd() * w, z: sp.z0 + m + rnd() * d };
    for (var i = 0; i < 40; i++) {
      var x = sp.x0 + m + rnd() * w, z = sp.z0 + m + rnd() * d;
      if (inside(sp, x, z, m)) return { x: x, z: z };
    }
    var c = centre(sp); return clamp(sp, c.x, c.z, m);
  }
  // The room's long direction for a slanted piece (along its slanted walls): { dx, dz } unit, or null for a rectangle
  function along(sp) {
    var s = slantEdges(sp); if (!s.length) return null;
    var e = s.reduce(function (a, b) { return b.len > a.len ? b : a; });
    var dx = (e.bx - e.ax) / e.len, dz = (e.bz - e.az) / e.len;
    if (dx < 0 || (Math.abs(dx) < 1e-9 && dz < 0)) { dx = -dx; dz = -dz; }
    return { dx: dx, dz: dz };
  }
  // The direction of the piece's longest wall: { dx, dz } unit (dx >= 0)
  function longDir(sp) {
    var e = edges(sp).reduce(function (a, b) { return b.len > a.len + 1e-6 ? b : a; });
    var dx = (e.bx - e.ax) / e.len, dz = (e.bz - e.az) / e.len;
    if (dx < -1e-9 || (Math.abs(dx) < 1e-9 && dz < 0)) { dx = -dx; dz = -dz; }
    return { dx: dx, dz: dz };
  }
  // The stretch of the line through (x, z) along (dx, dz) that lies at least m inside: { t0, t1 } (t in metres) or null
  function chord(sp, x, z, dx, dz, m) {
    var E = edges(sp), t0 = -1e9, t1 = 1e9; m = m || 0;
    for (var i = 0; i < E.length; i++) {
      var dn = dx * E[i].nx + dz * E[i].nz, d0 = (x - E[i].ax) * E[i].nx + (z - E[i].az) * E[i].nz - m;
      if (Math.abs(dn) < 1e-9) { if (d0 < 0) return null; continue; }
      var t = -d0 / dn; if (dn > 0) t0 = Math.max(t0, t); else t1 = Math.min(t1, t);
    }
    return t1 > t0 ? { t0: t0, t1: t1 } : null;
  }

  // ---- Sloped ceilings (2026-11-23, Laurent, HUB ship: "add slanting ceilings") ----
  // A space may have `ceil`: { axis: 'x' | 'z', pts: [[c, y], ...] }, its ceiling's height y (world m, like h) along that axis,
  // straight between the points and flat past the ends; h is then the highest point (the walls go up to it). No `ceil`: flat at h.
  function ceilAt(sp, x, z) {
    var C = sp && sp.ceil; if (!C || !C.pts || !C.pts.length) return sp ? sp.h : 3;
    var c = C.axis === 'x' ? x : z, P = C.pts;
    if (c <= P[0][0]) return P[0][1];
    for (var i = 1; i < P.length; i++) if (c <= P[i][0]) { var a = P[i - 1], b = P[i], f = (c - a[0]) / ((b[0] - a[0]) || 1); return a[1] + (b[1] - a[1]) * f; }
    return P[P.length - 1][1];
  }
  // The lowest ceiling over the space (for things that must fit under it everywhere)
  function ceilLow(sp) {
    if (!sp.ceil) return sp.h;
    var lo = Infinity; pts(sp).forEach(function (p) { lo = Math.min(lo, ceilAt(sp, p.x, p.z)); }); return lo;
  }
  // A convex outline cut at the ceiling's break lines, so each part's ceiling is one flat (tilted) plane: [[{ x, z }, ...], ...]
  function ceilParts(sp, outline) {
    var C = sp.ceil, parts = [outline || pts(sp)];
    if (!C || !C.pts || C.pts.length < 3) return parts;
    var key = C.axis === 'x' ? 'x' : 'z';
    C.pts.slice(1, -1).forEach(function (bp) {
      var cut = bp[0], out = [];
      parts.forEach(function (poly) {
        var lo = clipHalf(poly, key, cut, -1), hi = clipHalf(poly, key, cut, 1);
        if (lo.length >= 3) out.push(lo); if (hi.length >= 3) out.push(hi);
      });
      parts = out;
    });
    return parts;
  }
  // The part of a convex polygon on one side of the line key = cut (side -1: below it, 1: above it)
  function clipHalf(poly, key, cut, side) {
    var out = [];
    for (var i = 0; i < poly.length; i++) {
      var a = poly[i], b = poly[(i + 1) % poly.length], da = (a[key] - cut) * side, db = (b[key] - cut) * side;
      if (da >= -EPS) out.push(a);
      if ((da > EPS && db < -EPS) || (da < -EPS && db > EPS)) {
        var t = da / (da - db); out.push({ x: a.x + (b.x - a.x) * t, z: a.z + (b.z - a.z) * t });
      }
    }
    return out;
  }

  return { pts: pts, slanted: slanted, centre: centre, area: area, edges: edges, slantEdges: slantEdges, inside: inside,
    wallDist: wallDist, clamp: clamp, random: random, along: along, longDir: longDir, chord: chord,
    ceilAt: ceilAt, ceilLow: ceilLow, ceilParts: ceilParts };
})();
