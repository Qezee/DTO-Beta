// Ledge grab and fall damage: pure logic, no graphics (brief v1.67, R621, R626 to R628, R633; floor-links-build-plan.md F1).
// Ledge grab: in the air, moving toward the edge of a box (crate, prop, raised floor, step, container) whose top you
// can't reach with this jump but your hands can, you grab it and pull yourself up onto it. Any edge counts (R626),
// taller crates included (R628 overrides R54). The grab is automatic (R633 A).
// Fall damage: none up to CONFIG.fall.safe m; a straight line to refBars bars at ref m (R627: 8 m = 6 of 10 bars).
// Boxes are the game's solids: { minX, maxX, minZ, maxZ, top (m, optional: no top = full height), active, stepUp }.
var ClimbRules = (function () {
  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }

  // Highest point this jump still reaches: feet y plus what the upward speed carries.
  function apex(y, vy, gravity) { return vy > 0 ? y + vy * vy / (2 * gravity) : y; }

  // A grabbable edge, or null.
  // s: { x, y, z, vy, base } (base = the ground you left), move: { x, z } world-space wish direction (length 0..1),
  // C: CONFIG.climb, P: { radius, gravity, step }, opts: { ceilAt(x, z) -> ceiling height m or null outside the level }.
  // Returns { top, x, z, box } where x, z is where you stand once up.
  function findLedge(solids, s, move, C, P, opts) {
    var ml = Math.sqrt(move.x * move.x + move.z * move.z);
    if (ml < C.minPush) return null;                          // R633 A: you must be moving toward it
    var mx = move.x / ml, mz = move.z / ml, r = P.radius;
    var reachTop = s.y + C.reach, clears = apex(s.y, s.vy, P.gravity) - C.clearMargin;
    var best = null, bestD = Infinity;
    for (var i = 0; i < solids.length; i++) {
      var b = solids[i];
      if (b.active === false || typeof b.top !== 'number' || b.noGrab) continue;
      var top = b.top;
      if (top - s.y < C.minRise) continue;                    // at or under your feet: an ordinary landing
      if (top > reachTop) continue;                           // out of your hands' reach
      if (top - s.base > C.maxLedge + 1e-6) continue;         // R621: about 1.5 m above the ground you jumped from
      if (s.vy > 0 && top <= clears) continue;                // this jump clears it anyway: no grab, just land
      var cx = clamp(s.x, b.minX, b.maxX), cz = clamp(s.z, b.minZ, b.maxZ);
      var dx = cx - s.x, dz = cz - s.z, d = Math.sqrt(dx * dx + dz * dz);
      if (d < 1e-4 || d > r + C.grabDist) continue;           // over it already, or too far
      var ux = dx / d, uz = dz / d;
      if (ux * mx + uz * mz < C.facing) continue;             // not moving toward this edge
      var tx = cx + ux * C.inset, tz = cz + uz * C.inset;    // where you stand once up
      if (!standable(solids, tx, tz, top, C, P, opts)) continue;
      if (d < bestD - 1e-6 || (Math.abs(d - bestD) < 1e-6 && best && top < best.top)) { best = { top: top, x: tx, z: tz, box: b, ex: cx, ez: cz, nx: ux, nz: uz }; bestD = d; } // ex, ez: the edge point; nx, nz: into the top (2026-11-28: the hands grip there)
    }
    return best;
  }

  // Can you stand at (x, z) on a top at height top: the ground there is that top, nothing blocks you, room for your head.
  function standable(solids, x, z, top, C, P, opts) {
    if (PropRules.groundAt(solids, x, z, P.radius, top, P.step) < top - 1e-3) return false;
    if (PropRules.blockedAt(solids, x, z, P.radius, top, P.step)) return false;
    for (var i = 0; i < solids.length; i++) {               // a box hanging lower than your head right above the spot
      var b = solids[i];
      if (b.active === false || typeof b.bottom !== 'number') continue;
      if (b.bottom > top && b.bottom < top + C.headroom && x + P.radius > b.minX && x - P.radius < b.maxX && z + P.radius > b.minZ && z - P.radius < b.maxZ) return false;
    }
    if (opts && opts.ceilAt) {
      var h = opts.ceilAt(x, z);
      if (h === null || h === undefined) return false;       // outside the level
      if (h - top < C.headroom) return false;
    }
    return true;
  }

  // A pull-up in progress: { t, time, from: {x, y, z}, to: {x, y, z}, edge: {x, z, nx, nz, box} }. Rise first (risePart of the time), then over the edge.
  function startPull(s, ledge, C) {
    var p = { t: 0, time: C.time, from: { x: s.x, y: s.y, z: s.z }, to: { x: ledge.x, y: ledge.top, z: ledge.z } };
    // 2026-11-28 (Laurent: the mantle seen from your eyes): where the hands grip, for the first-person climb (anim/climb-hands.js)
    if (ledge.ex !== undefined) { var B = ledge.box; p.edge = { x: ledge.ex, z: ledge.ez, nx: ledge.nx, nz: ledge.nz, box: B ? { minX: B.minX, maxX: B.maxX, minZ: B.minZ, maxZ: B.maxZ } : null }; }
    return p;
  }

  function ease(u) { return u * u * (3 - 2 * u); }

  // Position at the pull's current time; done when t >= time. dip: how far the eye sinks (the body bent over the edge).
  function pullPos(pull, C) {
    var u = clamp(pull.t / pull.time, 0, 1), rp = C.risePart, f = pull.from, g = pull.to;
    var up = u < rp ? ease(u / rp) : 1, over = u < rp ? 0 : ease((u - rp) / (1 - rp));
    return { x: f.x + (g.x - f.x) * over, y: f.y + (g.y - f.y) * up, z: f.z + (g.z - f.z) * over, dip: Math.sin(Math.PI * u) * C.eyeDip, done: u >= 1 };
  }

  // HP lost for a drop of `drop` m (top of the fall to where you land). F: CONFIG.fall.
  function fallBars(drop, F) {
    if (!(drop > F.safe)) return 0;
    return (drop - F.safe) * F.refBars / (F.ref - F.safe);
  }
  function fallDamage(drop, F, maxHp, bars) { return fallBars(drop, F) * maxHp / bars; }

  return { apex: apex, findLedge: findLedge, standable: standable, startPull: startPull, pullPos: pullPos, fallBars: fallBars, fallDamage: fallDamage };
})();
