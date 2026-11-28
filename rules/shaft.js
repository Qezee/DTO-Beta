// The climbable shaft between two floors: pure logic, no graphics (brief v1.67, R616 to R633; floor-links-build-plan.md F3).
// The floors are laid out 1000 m apart in game coordinates (F2, map-loader.js). A shaft is a rectangle on the lower floor
// that is open up to a matching hole in the floor above. Climbers use the lower floor's coordinates in the bottom of the
// shaft and the upper floor's in the top: partway up (crossBelow m under the upper floor) they move over, x + dx and
// y - H. The upper floor keeps a copy of the shaft's ledges below its hole (a pit), so the climb feels the same either side.
//
// level.shafts (map-loader.js): { id, lower, upper (floor numbers), lowerSpace, upperSpace (space ids), lo: {x0, x1, z0, z1}
// (lower floor, game coordinates), dx (lower -> upper x), H (m from the lower floor up to the upper floor), roomH (the lower
// room's ceiling), topH (H + the upper room's height), ledges: [{ x0, x1, z0, z1, top }] (raised floors in the rectangle),
// room: the lower room's rectangle }.
// level.links: one per shaft, for routes and hearing: { id, kind: 'shaft', shaft, a: lowerSpace, b: upperSpace, ax, az, bx, bz, cost }.
var ShaftRules = (function () {
  var EPS = 1e-6;

  function hi(sh) { return { x0: sh.lo.x0 + sh.dx, x1: sh.lo.x1 + sh.dx, z0: sh.lo.z0, z1: sh.lo.z1 }; }
  function inRect(r, x, z, m) { m = m || 0; return x > r.x0 - m && x < r.x1 + m && z > r.z0 - m && z < r.z1 + m; }
  function rectDist(r, x, z) {
    var dx = Math.max(r.x0 - x, 0, x - r.x1), dz = Math.max(r.z0 - z, 0, z - r.z1);
    return Math.sqrt(dx * dx + dz * dz);
  }

  // Which shaft (x, z) is in, and on which side: { sh, side: 'lo' | 'hi' } or null
  function at(shafts, x, z) {
    for (var i = 0; i < (shafts || []).length; i++) {
      var sh = shafts[i];
      if (inRect(sh.lo, x, z)) return { sh: sh, side: 'lo' };
      if (inRect(hi(sh), x, z)) return { sh: sh, side: 'hi' };
    }
    return null;
  }

  // Should a climber at { x, y (feet), z } move to the other floor's coordinates? Returns { sh, dx, dy, dir } (add dx, dy) or null.
  // Up: in the bottom part of the shaft with the feet crossBelow m under the upper floor or higher. Down: in the hole, lower than that
  // by hysteresis more, so standing right at the line never flickers.
  function cross(shafts, s, C) {
    var w = at(shafts, s.x, s.z);
    if (!w) return null;
    var sh = w.sh;
    if (w.side === 'lo' && s.y >= sh.H - C.crossBelow) return { sh: sh, dx: sh.dx, dy: -sh.H, dir: 1 };
    if (w.side === 'hi' && s.y < -(C.crossBelow + C.hysteresis)) return { sh: sh, dx: -sh.dx, dy: sh.H, dir: -1 };
    return null;
  }

  // 2026-11-27 (S3): is (x, z) over a hole in a floor (the upper side of a shaft), m metres of margin round it. A stairwell's
  // hole fills most of its room, so spawn and wander points must skip it (before, only small climbing shafts had holes)
  function inHole(shafts, x, z, m) {
    for (var i = 0; i < (shafts || []).length; i++) if (inRect(hi(shafts[i]), x, z, m || 0)) return true;
    return false;
  }

  // Ceiling over (x, z) inside a shaft (the lower room's ceiling has a hole there), or null outside every shaft
  function ceilAt(shafts, x, z) {
    var w = at(shafts, x, z);
    return w && w.side === 'lo' ? w.sh.topH : null;
  }

  // The same spot on the other floor: { x, z, space, floor } for a point in a shaft (a sound in the shaft is heard on both floors, R622)
  function mirror(shafts, x, z) {
    var w = at(shafts, x, z);
    if (!w) return null;
    var sh = w.sh;
    return w.side === 'lo' ? { x: x + sh.dx, z: z, space: sh.upperSpace, floor: sh.upper } : { x: x - sh.dx, z: z, space: sh.lowerSpace, floor: sh.lower };
  }

  // Collision boxes (PropRules format). lower: the shaft's walls between the lower room's ceiling and the floor above (they
  // hang from the ceiling: bottom = roomH). upper: the hole (no floor, PropRules.groundAt), a rim of floor round it you can
  // grab, and a copy of the ledges below the hole.
  function colliders(sh, C, wall) {
    var r = sh.lo, t = wall, lower = [], upper = [], h = hi(sh), m = C.rim;
    [[r.x0 - t, r.x0, r.z0 - t, r.z1 + t], [r.x1, r.x1 + t, r.z0 - t, r.z1 + t], [r.x0, r.x1, r.z0 - t, r.z0], [r.x0, r.x1, r.z1, r.z1 + t]].forEach(function (b) {
      lower.push({ minX: b[0], maxX: b[1], minZ: b[2], maxZ: b[3], top: sh.topH, bottom: sh.roomH, mat: 'wall', shaft: sh.id });
    });
    upper.push({ minX: h.x0, maxX: h.x1, minZ: h.z0, maxZ: h.z1, hole: true, floor: -sh.H - 1, active: false, shaft: sh.id });
    [[h.x0 - m, h.x0, h.z0 - m, h.z1 + m], [h.x1, h.x1 + m, h.z0 - m, h.z1 + m], [h.x0, h.x1, h.z0 - m, h.z0], [h.x0, h.x1, h.z1, h.z1 + m]].forEach(function (b) {
      upper.push({ minX: b[0], maxX: b[1], minZ: b[2], maxZ: b[3], top: 0, rim: true, noShot: true, shaft: sh.id });
    });
    (sh.ledges || []).forEach(function (l) {
      var b = { minX: l.x0 + sh.dx, maxX: l.x1 + sh.dx, minZ: l.z0, maxZ: l.z1, top: l.top - sh.H, noShot: true, pit: true, shaft: sh.id };
      // 2026-11-27 (S2): a stairwell's steps under the hole step up like the stairs they copy (world.js sets the same on map stairs)
      if (l.stair && sh.stepUp) { b.stepUp = sh.stepUp; b.aiStepUp = sh.stepUp; b.aiFree = true; }
      upper.push(b);
    });
    return { lower: lower, upper: upper };
  }

  // Wall segments for an Astropod crawling the shaft (SurfaceRules format), on the lower floor; upSeg() moves one to the upper floor
  function wallSegs(sh) {
    var r = sh.lo;
    return [
      { id: sh.id + ':W', space: sh.lowerSpace, fixed: 'x', plane: r.x0, inward: 1, from: r.z0, to: r.z1, h: sh.topH, shaft: sh.id },
      { id: sh.id + ':E', space: sh.lowerSpace, fixed: 'x', plane: r.x1, inward: -1, from: r.z0, to: r.z1, h: sh.topH, shaft: sh.id },
      { id: sh.id + ':N', space: sh.lowerSpace, fixed: 'z', plane: r.z0, inward: 1, from: r.x0, to: r.x1, h: sh.topH, shaft: sh.id },
      { id: sh.id + ':S', space: sh.lowerSpace, fixed: 'z', plane: r.z1, inward: -1, from: r.x0, to: r.x1, h: sh.topH, shaft: sh.id }
    ];
  }
  function upSeg(seg, sh) {
    var o = {}; for (var k in seg) o[k] = seg[k];
    if (seg.fixed === 'x') o.plane = seg.plane + sh.dx; else { o.from = seg.from + sh.dx; o.to = seg.to + sh.dx; }
    o.space = sh.upperSpace; o.h = sh.topH - sh.H; o.id = seg.id + ':up';
    return o;
  }

  // The way up for a climber with the ledge grab: standing points from the floor, ledge by ledge, to the rim of the hole.
  // Each ledge is at most maxLedge above the one before and at most gap m away across; the rim (at H, all round the rectangle)
  // must be within maxLedge of the last ledge and gap of its edge. Returns [{ x, z, top }] (lower floor coordinates; the first
  // is a floor point in the rectangle, the last is on the rim, just outside it) or null when the shaft can't be climbed.
  // clear (optional): how much room a climber needs around the floor point (its radius), default 0.6
  function chain(sh, maxLedge, gap, clear) {
    clear = clear || 0.6;
    var L = (sh.ledges || []).slice(), r = sh.lo;
    function apart(a, b) {
      var dx = Math.max(a.x0 - b.x1, b.x0 - a.x1, 0), dz = Math.max(a.z0 - b.z1, b.z0 - a.z1, 0);
      return Math.sqrt(dx * dx + dz * dz);
    }
    function toEdge(l) { return Math.min(l.x0 - r.x0, r.x1 - l.x1, l.z0 - r.z0, r.z1 - l.z1); }
    // Breadth first over ledges (fewest pull-ups); the floor is node -1
    var prev = {}, seen = {}, q = [];
    L.forEach(function (l, i) { if (l.top <= maxLedge + EPS) { seen[i] = true; prev[i] = -1; q.push(i); } });
    var end = -2;
    if (sh.H <= maxLedge + EPS) end = -1;
    while (q.length && end === -2) {
      var c = q.shift(), lc = L[c];
      if (sh.H - lc.top <= maxLedge + EPS && toEdge(lc) <= gap + EPS) { end = c; break; }
      for (var j = 0; j < L.length; j++) {
        if (seen[j]) continue;
        var rise = L[j].top - lc.top;
        if (rise > maxLedge + EPS || apart(lc, L[j]) > gap + EPS) continue;
        seen[j] = true; prev[j] = c; q.push(j);
      }
    }
    if (end === -2) return null;
    var ids = [], k = end;
    while (k !== -1) { ids.unshift(k); k = prev[k]; }
    function mid(l) { return { x: (l.x0 + l.x1) / 2, z: (l.z0 + l.z1) / 2, top: l.top }; }
    var first = ids.length ? mid(L[ids[0]]) : { x: (r.x0 + r.x1) / 2, z: (r.z0 + r.z1) / 2 };
    var out = [{ x: clampIn(first.x, r.x0, r.x1, 0.5), z: clampIn(first.z, r.z0, r.z1, 0.5), top: 0 }];
    // The floor point: beside the first ledge, with room to stand (in the shaft or the room around it)
    if (ids.length) {
      var f = L[ids[0]], fp = besideOnFloor(f, r, sh.room, L, clear);
      if (fp) { out[0].x = fp.x; out[0].z = fp.z; }
    }
    ids.forEach(function (i) { out.push(mid(L[i])); });
    // The rim: past the nearest edge of the rectangle from the last point
    var last = out[out.length - 1], e = nearestEdge(r, last.x, last.z), o = 0.45;
    var rim = e === 'W' ? { x: r.x0 - o, z: last.z } : e === 'E' ? { x: r.x1 + o, z: last.z } : e === 'N' ? { x: last.x, z: r.z0 - o } : { x: last.x, z: r.z1 + o };
    rim.top = sh.H;
    out.push(rim);
    return out;
  }
  // ---- Stairwells (2026-11-27, stairwell-link-build-plan.md S2): the way up is walked, not climbed ----
  // walk(sh, stepUp): from the ground at the foot (sh.base) up the stairwell's steps and landings (sh.ledges, each rising at most
  // stepUp from one it touches) to one whose top is level with the floor above (within stepUp) at the rectangle's edge, with the
  // upper room past that edge (sh.upRoom, lower floor coordinates). Returns the points to walk [{ x, z, top }] (lower floor
  // coordinates; the first on the ground beside the first step, the last just past the edge, on the floor above) or null.
  function walk(sh, stepUp) {
    var L = sh.ledges || [], r = sh.lo, base = sh.base || 0, E = 1e-3, H = sh.H;
    function contact(a, b) { // length the two boxes share (touching or overlapping), or -1 when apart
      var ox = Math.min(a.x1, b.x1) - Math.max(a.x0, b.x0), oz = Math.min(a.z1, b.z1) - Math.max(a.z0, b.z0);
      if (ox < -0.05 || oz < -0.05) return -1;
      return Math.max(ox, oz);
    }
    function exitOf(l) { // where it leaves the rectangle onto the floor above: { x, z } just past the edge, or null
      var o = 0.45, c = { x: (l.x0 + l.x1) / 2, z: (l.z0 + l.z1) / 2 }, cand = [];
      if (Math.abs(l.x0 - r.x0) < 0.05) cand.push({ x: r.x0 - o, z: c.z });
      if (Math.abs(l.x1 - r.x1) < 0.05) cand.push({ x: r.x1 + o, z: c.z });
      if (Math.abs(l.z0 - r.z0) < 0.05) cand.push({ x: c.x, z: r.z0 - o });
      if (Math.abs(l.z1 - r.z1) < 0.05) cand.push({ x: c.x, z: r.z1 + o });
      return cand.filter(function (p) { return !sh.upRoom || inRect(sh.upRoom, p.x, p.z); })[0] || null;
    }
    var prev = {}, q = [], end = -1, exit = null;
    L.forEach(function (l, i) { if (l.top - base <= stepUp + E && l.top > base - E) { prev[i] = -1; q.push(i); } });
    while (q.length && end < 0) {
      var c = q.shift(), lc = L[c];
      if (Math.abs(H - lc.top) <= stepUp + E && (exit = exitOf(lc))) { end = c; break; }
      for (var j = 0; j < L.length; j++) {
        if (j in prev) continue;
        if (Math.abs(L[j].top - lc.top) > stepUp + E || contact(lc, L[j]) < 0.3) continue;
        prev[j] = c; q.push(j);
      }
    }
    if (end < 0) return null;
    var ids = [], k = end;
    while (k !== -1) { ids.unshift(k); k = prev[k]; }
    function spot(l) { // the middle of a step's own tread (its box runs on to the top end), or of a landing
      var x = (l.x0 + l.x1) / 2, z = (l.z0 + l.z1) / 2, t = l.tread;
      if (l.run && t) {
        if (l.run.axis === 'x') x = l.run.dir > 0 ? l.x0 + t / 2 : l.x1 - t / 2;
        else z = l.run.dir > 0 ? l.z0 + t / 2 : l.z1 - t / 2;
      }
      return { x: x, z: z, top: l.top };
    }
    var pts = ids.map(function (i) { return spot(L[i]); });
    // the ground point: in front of the first step, opposite its run (or beside a landing)
    var f = L[ids[0]], g = { x: pts[0].x, z: pts[0].z, top: base }, o = 0.6;
    if (f.run) { if (f.run.axis === 'x') g.x = (f.run.dir > 0 ? f.x0 : f.x1) - f.run.dir * o; else g.z = (f.run.dir > 0 ? f.z0 : f.z1) - f.run.dir * o; }
    var out = [g].concat(pts), last = { x: exit.x, z: exit.z, top: H };
    out.push(last);
    // keep the corners only (points on one straight line in between are dropped)
    return out.filter(function (p, i) {
      if (i === 0 || i === out.length - 1) return true;
      var a = out[i - 1], b = out[i + 1];
      return Math.abs((p.x - a.x) * (b.z - a.z) - (p.z - a.z) * (b.x - a.x)) > 0.05;
    });
  }
  function pathLength(pts) { var d = 0; for (var i = 1; i < pts.length; i++) d += Math.sqrt(Math.pow(pts[i].x - pts[i - 1].x, 2) + Math.pow(pts[i].z - pts[i - 1].z, 2) + Math.pow(pts[i].top - pts[i - 1].top, 2)); return d; }

  function clampIn(v, a, b, m) { return Math.max(a + m, Math.min(b - m, v)); }
  function nearestEdge(r, x, z) {
    var d = { W: x - r.x0, E: r.x1 - x, N: z - r.z0, S: r.z1 - z }, best = 'W';
    for (var k in d) if (d[k] < d[best]) best = k;
    return best;
  }
  // A floor spot right beside ledge l (where to stand to grab it) with `clear` m free of the other ledges, inside the room
  // (or the shaft when the room is not known); the roomiest one, else null
  function besideOnFloor(l, r, room, all, clear) {
    var o = clear + 0.05, cx = (l.x0 + l.x1) / 2, cz = (l.z0 + l.z1) / 2, best = null, bestRoom = -1;
    var cands = [{ x: l.x0 - o, z: cz }, { x: l.x1 + o, z: cz }, { x: cx, z: l.z0 - o }, { x: cx, z: l.z1 + o }];
    cands.forEach(function (c) {
      var inside = room ? inRect(room, c.x, c.z, -clear) : inRect(r, c.x, c.z, -0.3);
      if (!inside) return;
      var free = Infinity;
      all.forEach(function (q) { if (q !== l) free = Math.min(free, rectDist(q, c.x, c.z)); });
      if (free < clear) return;
      if (free > bestRoom) { bestRoom = free; best = c; }
    });
    return best;
  }

  // Where to draw from. eye: the camera in physics coordinates { x, y, z }. Returns { x, y, z } (the camera in the coordinates of
  // the floor it really is on: in the pit under the hole that is the lower floor) and portal: { sh, dx, dy, keep: 'above' | 'below',
  // at } (the other floor seen through the hole: move the camera by dx, dy and draw only what is above / below y = at) or null.
  // ok (optional, 2026-11-18): fn(sh, side 'lo' | 'hi', cam) -> false when the hole can't be seen from cam (the game: not from the
  // shaft's room or a room with a door into it, or the hole is off screen), so the other floor's extra draw pass is skipped
  function view(shafts, eye, C, ok) {
    var cam = { x: eye.x, y: eye.y, z: eye.z }, w = at(shafts, eye.x, eye.z);
    if (w && w.side === 'hi' && eye.y < 0) { cam.x -= w.sh.dx; cam.y += w.sh.H; }
    var best = null, bd = Infinity;
    (shafts || []).forEach(function (sh) {
      var dLo = rectDist(sh.lo, cam.x, cam.z), dHi = rectDist(hi(sh), cam.x, cam.z);
      if (dLo < bd && dLo <= C.portalRange && (!ok || ok(sh, 'lo', cam))) { bd = dLo; best = { sh: sh, dx: sh.dx, dy: -sh.H, keep: 'above', at: 0 }; }
      if (dHi < bd && dHi <= C.portalRange && (!ok || ok(sh, 'hi', cam))) { bd = dHi; best = { sh: sh, dx: -sh.dx, dy: sh.H, keep: 'below', at: sh.H }; }
    });
    cam.portal = best;
    return cam;
  }

  return { hi: hi, inRect: inRect, at: at, cross: cross, ceilAt: ceilAt, mirror: mirror, colliders: colliders, wallSegs: wallSegs, upSeg: upSeg, chain: chain, walk: walk, pathLength: pathLength, inHole: inHole, view: view };
})();
