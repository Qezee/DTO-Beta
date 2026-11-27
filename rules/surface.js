// Astropods on walls and ceilings: pure geometry, no graphics. Runs in the browser and the tests.
// Pathing stays 2D on the x/z plan; a surface state and a height are added on top:
//   floor   : on the floor (or over a prop, when its height y > 0). Up is +y. Heading h: forward (sin h, 0, cos h).
//   wall    : pressed against a wall segment, belly to the wall. Up is the wall's inward normal N.
//             Surface coordinates (u, v) = (position along the wall's tangent T, height y).
//             Heading h: forward = T sin h + Y cos h (h = 0 climbs straight up).
//   ceiling : upside down at the space's ceiling height. Up is -y. Heading as on the floor.
// A wall segment is a stretch of one wall of one space between corners, doorways and tall things flush with it.
var SurfaceRules = (function () {
  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }

  // Wall segments of every space. opts: { thickness, doorWidth, standoff, minLength, blocks, near, minClear }
  //   blocks: [{ minX, maxX, minZ, maxZ, top }] things that may stand flush with a wall (props, containers).
  //   A block within `near` m of the wall face whose top leaves less than 2 x minClear below the ceiling cuts the segment.
  // Each segment: { id, space, fixed ('x' or 'z': the wall runs along the other axis), plane (fixed coordinate of
  //   a body's origin on it), inward (+1/-1 along the fixed axis), from, to (range along the tangent), h }
  // 2026-11-24 performance: the boxes near a square, by grid cell, in their list's order (a box with a missing coordinate, or
  // one too big for the grid, is always among them). Same answers as reading the whole list, which took Asclepius about 1 s at load.
  function boxIndex(boxes, cell) {
    var g = { cell: cell, cells: new Map(), big: [], boxes: boxes };
    for (var i = 0; i < boxes.length; i++) {
      var b = boxes[i], i0 = Math.floor(b.minX / cell), i1 = Math.floor(b.maxX / cell), j0 = Math.floor(b.minZ / cell), j1 = Math.floor(b.maxZ / cell);
      if (!(isFinite(i0) && isFinite(i1) && isFinite(j0) && isFinite(j1)) || (i1 - i0 + 1) * (j1 - j0 + 1) > 400) { g.big.push(i); continue; }
      for (var x = i0; x <= i1; x++) for (var z = j0; z <= j1; z++) { var k = (x + 32768) * 65536 + (z + 32768), a = g.cells.get(k); if (a) a.push(i); else g.cells.set(k, [i]); }
    }
    return g;
  }
  function boxesNear(g, x0, z0, x1, z1) {
    var c = g.cell, i0 = Math.floor(x0 / c), i1 = Math.floor(x1 / c), j0 = Math.floor(z0 / c), j1 = Math.floor(z1 / c);
    if (!((i1 - i0 + 1) * (j1 - j0 + 1) <= 4096)) return g.boxes; // a huge square: the whole list
    var seen = new Set(g.big), out = g.big.slice();
    for (var x = i0; x <= i1; x++) for (var z = j0; z <= j1; z++) { var a = g.cells.get((x + 32768) * 65536 + (z + 32768)); if (a) for (var k = 0; k < a.length; k++) if (!seen.has(a[k])) { seen.add(a[k]); out.push(a[k]); } }
    out.sort(function (p, q) { return p - q; });
    return out.map(function (i) { return g.boxes[i]; });
  }

  function wallSegments(level, opts) {
    var t = opts.thickness, dw = opts.doorWidth, so = opts.standoff || 0, out = [];
    var minLen = opts.minLength || 0, near = opts.near || 0.6, minClear = opts.minClear || 0, blocks = opts.blocks || [], bix = boxIndex(blocks, 4);
    level.spaces.forEach(function (sp) {
      var edges = sp.poly ? SpaceShape.edges(sp).filter(function (e) { return e.fixed; }).map(function (e, i) { // 2026-11-18: a slanted piece: its straight walls only
        return { name: 'P' + i, fixed: e.fixed, at: e.at, from: e.from, to: e.to, inward: e.fixed === 'x' ? (e.nx > 0 ? 1 : -1) : (e.nz > 0 ? 1 : -1) };
      }) : [
        { name: 'W', fixed: 'x', at: sp.x0, from: sp.z0, to: sp.z1, inward: 1 },
        { name: 'E', fixed: 'x', at: sp.x1, from: sp.z0, to: sp.z1, inward: -1 },
        { name: 'N', fixed: 'z', at: sp.z0, from: sp.x0, to: sp.x1, inward: 1 },
        { name: 'S', fixed: 'z', at: sp.z1, from: sp.x0, to: sp.x1, inward: -1 }
      ];
      edges.forEach(function (e) {
        var face = e.at + e.inward * t, cuts = [];
        level.doors.forEach(function (dr) {
          if (dr.axis !== e.fixed) return;
          var at = e.fixed === 'x' ? dr.x : dr.z, c = e.fixed === 'x' ? dr.z : dr.x;
          if (Math.abs(at - e.at) < 1e-6 && c > e.from && c < e.to && (dr.a === sp.id || dr.b === sp.id)) cuts.push([c - (dr.w || dw) / 2, c + (dr.w || dw) / 2]);
        });
        var m = near + 0.05, along0 = Math.min(e.from, e.to), along1 = Math.max(e.from, e.to); // only the blocks by this stretch of wall (2026-11-24)
        boxesNear(bix, e.fixed === 'x' ? face - m : along0, e.fixed === 'x' ? along0 : face - m, e.fixed === 'x' ? face + m : along1, e.fixed === 'x' ? along1 : face + m).forEach(function (b) {
          if (b.top + 2 * minClear <= sp.h) return; // low enough to crawl over on the wall
          var lo = e.fixed === 'x' ? b.minX : b.minZ, hi = e.fixed === 'x' ? b.maxX : b.maxZ;
          var gap = e.inward > 0 ? lo - face : face - hi; // distance from the wall face into the room
          if (gap > near || (e.inward > 0 ? hi < face : lo > face)) return;
          var a = e.fixed === 'x' ? b.minZ : b.minX, c2 = e.fixed === 'x' ? b.maxZ : b.maxX;
          if (c2 <= e.from || a >= e.to) return;
          cuts.push([a, c2]);
        });
        cuts.sort(function (p, q) { return p[0] - q[0]; });
        var cursor = e.from + t, k = 0;
        cuts.concat([[e.to - t, Infinity]]).forEach(function (c) {
          var a = cursor, b = Math.min(c[0], e.to - t);
          if (b - a >= minLen && b - a > 1e-6)
            out.push({ id: sp.id + ':' + e.name + k++, space: sp.id, fixed: e.fixed, plane: face + e.inward * so, inward: e.inward, from: a, to: b, h: sp.h });
          cursor = Math.max(cursor, c[1]);
        });
      });
    });
    return out;
  }

  // Tangent coordinate u of a plan point on segment seg, its plan point at u, and the distance from its plane into the room
  function uOf(seg, x, z) { return seg.fixed === 'x' ? z : x; }
  function planOf(seg, u) { return seg.fixed === 'x' ? { x: seg.plane, z: u } : { x: u, z: seg.plane }; }
  function inwardDist(seg, x, z) { return ((seg.fixed === 'x' ? x : z) - seg.plane) * seg.inward; }
  // Plan point `d` m into the room from the plane at u
  function inwardPoint(seg, u, d) { var p = planOf(seg, u); if (seg.fixed === 'x') p.x += seg.inward * d; else p.z += seg.inward * d; return p; }
  function tangent(seg) { return seg.fixed === 'x' ? [0, 0, 1] : [1, 0, 0]; }
  function normal(seg) { return seg.fixed === 'x' ? [seg.inward, 0, 0] : [0, 0, seg.inward]; }

  // Plan distance from (x, z) to the nearest point of the segment (u clamped to its range)
  function segDist(seg, x, z, margin) {
    var m = margin || 0, u = clamp(uOf(seg, x, z), seg.from + m, seg.to - m), p = planOf(seg, u);
    return Math.sqrt((p.x - x) * (p.x - x) + (p.z - z) * (p.z - z));
  }
  function inSpace(segs, spaceId, margin) {
    var m = margin || 0;
    return segs.filter(function (s) { return s.space === spaceId && s.to - s.from > 2 * m; });
  }
  // The segment of space spaceId nearest to (x, z). margin: keep away from the segment's ends. null if none.
  function nearestSegment(segs, spaceId, x, z, margin) {
    var best = null, bd = Infinity;
    inSpace(segs, spaceId, margin).forEach(function (s) { var d = segDist(s, x, z, margin); if (d < bd) { bd = d; best = s; } });
    return best;
  }
  // Where to cross a wall going from plan point a to plan point b inside one space (e.g. climb up to the ceiling
  // and come down near b): the segment and u minimising |a - P| + |P - b|, with P at the projection of a or b.
  function viaSegment(segs, spaceId, a, b, margin) {
    var m = margin || 0, best = null, bd = Infinity;
    inSpace(segs, spaceId, m).forEach(function (s) {
      [a, b].forEach(function (q) {
        var u = clamp(uOf(s, q.x, q.z), s.from + m, s.to - m), p = planOf(s, u);
        var d = Math.sqrt((p.x - a.x) * (p.x - a.x) + (p.z - a.z) * (p.z - a.z)) + Math.sqrt((p.x - b.x) * (p.x - b.x) + (p.z - b.z) * (p.z - b.z));
        if (d < bd - 1e-9) { bd = d; best = { seg: s, u: u }; }
      });
    });
    return best;
  }

  // ---- Heights ----
  function climbable(s, climbMax) { return s.top !== undefined && s.top <= climbMax; }
  // Height of the ground at (x, z): the top of the highest climbable solid there, else the floor (base: below 0 in a sunk
  // room, 2026-11-18; left out = 0)
  function groundAt(solids, x, z, climbMax, base) {
    var g = base || 0;
    for (var i = 0; i < solids.length; i++) {
      var s = solids[i];
      if (s.active === false || !climbable(s, climbMax)) continue;
      if (x >= s.minX && x <= s.maxX && z >= s.minZ && z <= s.maxZ && s.top > g) g = s.top;
    }
    return g;
  }
  // Ground under a body on a wall around u (+-halfLen): the top of climbable solids within `near` m of the wall
  function wallGround(seg, u, halfLen, solids, climbMax, near) {
    var g = 0, n = near === undefined ? 0.6 : near;
    for (var i = 0; i < solids.length; i++) {
      var s = solids[i];
      if (s.active === false || !climbable(s, climbMax) || s.top <= g) continue;
      var a = seg.fixed === 'x' ? s.minZ : s.minX, b = seg.fixed === 'x' ? s.maxZ : s.maxX;
      if (b <= u - halfLen || a >= u + halfLen) continue;
      var lo = seg.fixed === 'x' ? s.minX : s.minZ, hi = seg.fixed === 'x' ? s.maxX : s.maxZ;
      // Its extent measured from the plane into the room must overlap [-0.3, near] (not behind the wall, not far out)
      var a2 = seg.inward > 0 ? lo - seg.plane : seg.plane - hi, b2 = seg.inward > 0 ? hi - seg.plane : seg.plane - lo;
      if (a2 <= n && b2 >= -0.3) g = s.top;
    }
    return g;
  }
  // Where a body of size s may be on a wall at u: { uMin, uMax, yMin, yMax }.
  // cfg: { wallEndMargin, wallMinY } (x size)
  function wallRange(seg, s, cfg, ground) {
    var m = cfg.wallEndMargin * s, my = cfg.wallMinY * s, yMin = (ground || 0) + my, yMax = seg.h - my;
    return { uMin: seg.from + m, uMax: seg.to - m, yMin: Math.min(yMin, yMax), yMax: yMax };
  }

  // ---- Orientation ----
  // Forward and up vectors ([x, y, z]) of a body on a surface. pitch (floor only): nose up, radians.
  function basis(surf, heading, pitch, seg) {
    var sh = Math.sin(heading), ch = Math.cos(heading);
    if (surf === 'wall') {
      var T = tangent(seg), N = normal(seg);
      return { fwd: [T[0] * sh, ch, T[2] * sh], up: N };
    }
    if (surf === 'ceiling') return { fwd: [sh, 0, ch], up: [0, -1, 0] };
    var cp = Math.cos(pitch || 0), sp = Math.sin(pitch || 0);
    return { fwd: [sh * cp, sp, ch * cp], up: [-sh * sp, cp, -ch * sp] };
  }
  // Right = up x forward, so the columns (right, up, forward) are a proper rotation (model: +y up, +z forward)
  function right(b) {
    var u = b.up, f = b.fwd;
    return [u[1] * f[2] - u[2] * f[1], u[2] * f[0] - u[0] * f[2], u[0] * f[1] - u[1] * f[0]];
  }
  // A point of the body: origin + forward * along + up * above
  function bodyPoint(o, b, along, above) {
    return { x: o.x + b.fwd[0] * along + b.up[0] * above, y: o.y + b.fwd[1] * along + b.up[1] * above, z: o.z + b.fwd[2] * along + b.up[2] * above };
  }

  // Heading on the new surface after going round an edge, keeping the direction of travel: the part of the
  // motion that went into the edge carries on away from it (into a wall -> up; up a wall -> into the room on the
  // ceiling; down a wall -> into the room on the floor; toward a wall on the ceiling -> down the wall).
  // fwd: forward on the old surface ([x, y, z]). Falls back to straight away from the edge when the motion was along it.
  function crossHeading(from, to, fwd, seg) {
    var T = tangent(seg), N = normal(seg);
    var ft = fwd[0] * T[0] + fwd[2] * T[2], fn = fwd[0] * N[0] + fwd[2] * N[2], fy = fwd[1];
    var a, b; // (u, v) on a wall, or the plan (x, z) on the floor/ceiling
    if (to === 'wall') {
      a = ft; b = from === 'ceiling' ? fn : -fn; // floor: toward the wall (-N) -> up; ceiling: toward the wall -> down
      if (Math.abs(b) < 0.35) b = from === 'ceiling' ? -0.35 : 0.35;
      return Math.atan2(a, b);
    }
    // From a wall to the floor or ceiling: up the wall (+fy) -> inward on the ceiling, down (-fy) -> inward on the floor
    var inward = to === 'ceiling' ? fy : -fy;
    if (inward < 0.35) inward = 0.35;
    var x = T[0] * ft + N[0] * inward, z = T[2] * ft + N[2] * inward;
    return Math.atan2(x, z);
  }

  // Where the origin goes when it rounds an edge, keeping its distance d from the corner line.
  //   floor->wall: from d m in front of the wall to d m up it. ceiling->wall: d m below the ceiling.
  //   wall->floor / wall->ceiling: d m into the room. ground: floor height there (wall<->floor).
  function cross(from, to, seg, u, d, ground) {
    var g = ground || 0, p;
    if (to === 'wall') { p = planOf(seg, u); p.y = from === 'ceiling' ? seg.h - d : g + d; return p; }
    p = inwardPoint(seg, u, d); p.y = to === 'ceiling' ? seg.h : g;
    return p;
  }

  // ---- Reach ----
  // Distance from point m to a vertical capsule axis (feet at foot.y, height hgt): subtract the radius yourself
  function capsuleDist(m, foot, hgt) {
    var y = clamp(m.y, foot.y, foot.y + hgt), dx = m.x - foot.x, dy = m.y - y, dz = m.z - foot.z;
    return Math.sqrt(dx * dx + dy * dy + dz * dz);
  }

  // ---- Spawning ----
  // Spawn spots on walls and ceilings of spaces of the allowed kinds. floorSpots: SpawnRules.candidates (ceiling spots
  // reuse their x/z). Each spot has the plan x/z, y, the surface, the segment id (walls) and a look point (lx, ly, lz:
  // the body centre, for the out-of-sight test). opts: { kinds, step, wallY, endMargin, wallMinY, solids, climbMax, centre }
  function spawnSpots(level, segs, floorSpots, opts) {
    var out = [], byId = {}, step = opts.step || 2, c = opts.centre || 0.45, six = boxIndex(opts.solids || [], 4);
    level.spaces.forEach(function (s) { byId[s.id] = s; });
    segs.forEach(function (seg) {
      var sp = byId[seg.space];
      if (opts.kinds.indexOf(sp.kind) < 0) return;
      for (var u = seg.from + opts.endMargin; u <= seg.to - opts.endMargin + 1e-6; u += step) {
        var h = opts.endMargin, m = 0.65, L = boxesNear(six, seg.fixed === 'x' ? seg.plane - m : u - h, seg.fixed === 'x' ? u - h : seg.plane - m, seg.fixed === 'x' ? seg.plane + m : u + h, seg.fixed === 'x' ? u + h : seg.plane + m);
        var g = wallGround(seg, u, h, L, opts.climbMax); // 2026-11-24: the solids by this stretch of wall (wallGround keeps the highest)
        var y = clamp(opts.wallY, g + opts.wallMinY, seg.h - opts.wallMinY);
        if (g + opts.wallMinY > seg.h - opts.wallMinY) continue; // no room above what stands against the wall
        var p = planOf(seg, u), l = inwardPoint(seg, u, c);
        out.push({ x: p.x, z: p.z, y: y, space: seg.space, surface: 'wall', seg: seg.id, lx: l.x, ly: y, lz: l.z });
      }
    });
    floorSpots.forEach(function (f) {
      var sp = byId[f.space];
      out.push({ x: f.x, z: f.z, y: sp.h, space: f.space, surface: 'ceiling', lx: f.x, ly: sp.h - c, lz: f.z });
    });
    return out;
  }

  return { wallSegments: wallSegments, uOf: uOf, planOf: planOf, inwardDist: inwardDist, inwardPoint: inwardPoint, tangent: tangent, normal: normal,
    segDist: segDist, nearestSegment: nearestSegment, viaSegment: viaSegment, inSpace: inSpace,
    climbable: climbable, groundAt: groundAt, wallGround: wallGround, wallRange: wallRange,
    basis: basis, right: right, bodyPoint: bodyPoint, crossHeading: crossHeading, cross: cross, capsuleDist: capsuleDist, spawnSpots: spawnSpots };
})();
