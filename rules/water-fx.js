// Floating trash and ripples on shallow water (2026-11-20, Laurent): the parts with no drawing, so they can be tested.
//
// WaterFxRules.trashSector(T, sector)                  does a room of this Sector get floating trash (T = CONFIG.hazards.flood.trash)
// WaterFxRules.trashFor(T, space, parts, spaces)      does this flood get trash: its room's Sector, or (R957) a corridor
//                                                      whose water touches a room of such a Sector (spaces: the level's)
// WaterFxRules.place(T, flood, rnd, free)              trash pieces for one flood: [{ x, z, kind }]; rnd() in 0..1,
//                                                      free(x, z) false where a piece can't float (a wall, a prop, dry floor)
// WaterFxRules.ring(R, u)                              a ripple at u (0..1 of its life): { r (times r1 scale), a (0..1) }
// WaterFxRules.push(P, dx, dz, speed)                  push on a piece dx, dz from a moving body: { vx, vz } (m/s added per s)
// WaterFxRules.trail(m, x, z, dt, R)                   a body's ripple trail: m = { x, z, d } kept between frames; true = a new ring
var WaterFxRules = (function () {
  function trashSector(T, sector) { return !!(T && T.on && (T.sectors || []).indexOf(sector) >= 0); }

  // R957 (Laurent 2026-11-20, "lets add the corridors too"): a corridor (or junction) in another Sector gets trash when its
  // water shares a wall stretch of at least 0.3 m with a room in a trash Sector (the way the trash would have floated in)
  function isCorridor(sp) { return !!sp && (sp.kind === 'corridor' || sp.kind === 'junction' || sp.roomKind === 'corridor' || sp.roomKind === 'junction'); }
  function touches(a, b) {
    var e = 0.05, ox = Math.min(a.x1, b.x1) - Math.max(a.x0, b.x0), oz = Math.min(a.z1, b.z1) - Math.max(a.z0, b.z0);
    return (ox >= 0.3 && oz > -e && oz < e) || (oz >= 0.3 && ox > -e && ox < e);
  }
  function trashFor(T, sp, parts, spaces) {
    if (!sp || !T || !T.on) return false;
    if (trashSector(T, sp.sector)) return true;
    if (!T.corridors || !isCorridor(sp)) return false;
    return (spaces || []).some(function (o) {
      return o !== sp && trashSector(T, o.sector) && (o.floor == null || sp.floor == null || o.floor === sp.floor) && (parts || []).some(function (r) { return touches(r, o); });
    });
  }

  function pickKind(T, rnd) {
    var ks = Object.keys(T.kinds), tot = 0, i;
    for (i = 0; i < ks.length; i++) tot += T.kinds[ks[i]];
    var v = rnd() * tot;
    for (i = 0; i < ks.length; i++) { v -= T.kinds[ks[i]]; if (v <= 0) return ks[i]; }
    return ks[ks.length - 1];
  }
  function area(parts) { var a = 0; parts.forEach(function (r) { a += (r.x1 - r.x0) * (r.z1 - r.z0); }); return a; }
  function inside(parts, dry, x, z) {
    function inR(r) { return x >= r.x0 && x <= r.x1 && z >= r.z0 && z <= r.z1; }
    return parts.some(inR) && !(dry || []).some(inR);
  }
  // A random point in the flood's pieces (by area)
  function anyPoint(parts, rnd, gap) {
    var tot = area(parts), v = rnd() * tot;
    for (var i = 0; i < parts.length; i++) {
      var r = parts[i], a = (r.x1 - r.x0) * (r.z1 - r.z0); v -= a;
      if (v <= 0 || i === parts.length - 1) return { x: r.x0 + gap + rnd() * Math.max(0, r.x1 - r.x0 - 2 * gap), z: r.z0 + gap + rnd() * Math.max(0, r.z1 - r.z0 - 2 * gap) };
    }
    return null;
  }

  function place(T, f, rnd, free) {
    var parts = f.parts || [], A = area(parts), n = Math.min(T.max, Math.round(A * T.perM2)), out = [];
    if (!n) return out;
    var ok = function (x, z) { return inside(parts, f.dry, x, z) && (!free || free(x, z)); };
    // Clump centres: half of them pulled against the nearest wall of their piece (trash gathers at the edges)
    var clumps = [], nc = Math.max(1, Math.round(A * T.clumpPerM2));
    for (var c = 0; c < nc * 4 && clumps.length < nc; c++) {
      var p = anyPoint(parts, rnd, T.wallGap); if (!p) break;
      if (rnd() < 0.5) {
        var r = parts.filter(function (q) { return p.x >= q.x0 && p.x <= q.x1 && p.z >= q.z0 && p.z <= q.z1; })[0];
        if (r) {
          var d = [p.x - r.x0, r.x1 - p.x, p.z - r.z0, r.z1 - p.z], m = Math.min.apply(null, d), g = T.wallGap + 0.3;
          if (m === d[0]) p.x = r.x0 + g; else if (m === d[1]) p.x = r.x1 - g; else if (m === d[2]) p.z = r.z0 + g; else p.z = r.z1 - g;
        }
      }
      if (ok(p.x, p.z)) clumps.push(p);
    }
    for (var i = 0, tries = 0; out.length < n && tries < n * 12; tries++) {
      var q;
      if (clumps.length && rnd() < T.clumpShare) {
        var k = clumps[Math.floor(rnd() * clumps.length)], a = rnd() * Math.PI * 2, s = T.clumpSpread * Math.sqrt(-2 * Math.log(Math.max(1e-6, rnd()))) * 0.6;
        q = { x: k.x + Math.cos(a) * s, z: k.z + Math.sin(a) * s };
      } else q = anyPoint(parts, rnd, T.wallGap);
      if (!q || !ok(q.x, q.z)) continue;
      out.push({ x: q.x, z: q.z, kind: pickKind(T, rnd) }); i++;
    }
    return out;
  }

  function ring(R, u) {
    u = Math.max(0, Math.min(1, u));
    var e = 1 - (1 - u) * (1 - u);
    return { r: R.r0 + (R.r1 - R.r0) * e, a: Math.pow(1 - u, 1.5) };
  }

  function push(P, dx, dz, speed) {
    var d = Math.sqrt(dx * dx + dz * dz);
    if (d >= P.radius || speed <= 0) return { vx: 0, vz: 0 };
    var f = P.strength * (1 - d / P.radius) * Math.min(speed, P.maxSpeed);
    if (d < 1e-4) { dx = 1; dz = 0; d = 1; }
    return { vx: dx / d * f, vz: dz / d * f };
  }

  // m.d: distance moved since the last ring. A jump of more than 2 m (a teleport, a respawn) starts again without a ring.
  function trail(m, x, z, dt, R) {
    var dx = x - m.x, dz = z - m.z, d = Math.sqrt(dx * dx + dz * dz);
    m.x = x; m.z = z;
    if (d > 2) { m.d = 0; return false; }
    if (dt <= 0 || d / dt < R.minSpeed) return false;
    m.d += d;
    if (m.d >= R.every) { m.d = 0; return true; }
    return false;
  }

  return { trashSector: trashSector, trashFor: trashFor, isCorridor: isCorridor, place: place, ring: ring, push: push, trail: trail, pickKind: pickKind };
})();
