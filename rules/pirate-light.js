// Pirate light sampling (R255), pure logic, no graphics. How bright is it at a point, for a Pirate deciding whether it can see?
// Sources: lamps that are on (the game hands over Look.lamps(): power and the Fusebox are already in their `level`),
// flashlight beams (the player's and the Pirates'), and round lights: muzzle flashes, stuck flares, floor fire.
// S = { lamps: [{ x, z, space, kind, level }], beams: [{ x, z, dx, dz, level, owner }], points: [{ x, z, r, level }] }
// C = CONFIG.pirates.light. at = { x, z, space }. clear(ax, az, bx, bz) -> true when nothing solid lies between (beams and points only).
var PirateLight = (function () {
  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
  var NONE = [];
  // The lamps by their space (a Map: space -> lamps in list order), for S.lampsBySpace
  function bySpace(lamps) {
    var m = new Map();
    for (var i = 0; i < (lamps || NONE).length; i++) { var l = lamps[i], a = m.get(l.space); if (a) a.push(l); else m.set(l.space, [l]); }
    return m;
  }

  // dx, dz must be a unit direction
  function lightAt(S, C, at, clear, skipOwner, beamDist, beamCosHalf) {
    var v = C.ambient, i;
    // 2026-11-24 performance: S.lampsBySpace (bySpace(S.lamps), a Map) gives this space's lamps only, in the same order
    var lamps = S.lampsBySpace ? (S.lampsBySpace.get(at.space) || NONE) : (S.lamps || NONE);
    for (i = 0; i < lamps.length; i++) {
      var l = lamps[i];
      if (!(l.level > 0) || l.space !== at.space) continue; // a lamp lights its own space only: a closed door and walls stop it
      var reach = C.lampReach[l.kind] || C.lampReach.ceiling, d = Math.sqrt((l.x - at.x) * (l.x - at.x) + (l.z - at.z) * (l.z - at.z));
      if (d < reach) v += l.level * (C.lampIntensity[l.kind] || 1) * (1 - d / reach);
    }
    for (i = 0; i < (S.beams || []).length; i++) {
      var b = S.beams[i];
      if (!(b.level > 0) || (skipOwner !== undefined && b.owner === skipOwner)) continue;
      // R369: a beam may carry its own reach and cone (the player's equipped flashlight); otherwise the shared shape
      var bDist = b.dist || beamDist, bCos = b.cosHalf !== undefined ? b.cosHalf : beamCosHalf;
      var bx = at.x - b.x, bz = at.z - b.z, bd = Math.sqrt(bx * bx + bz * bz);
      if (bd > bDist) continue;
      if (bd > 0.3 && (bx * b.dx + bz * b.dz) / bd < bCos) continue; // outside the cone
      if (clear && !clear(b.x, b.z, at.x, at.z)) continue;
      v += b.level * C.beamIntensity * (1 - bd / bDist);
    }
    for (i = 0; i < (S.points || []).length; i++) {
      var p = S.points[i];
      if (!(p.level > 0)) continue;
      var px = at.x - p.x, pz = at.z - p.z, pd = Math.sqrt(px * px + pz * pz);
      if (pd >= p.r) continue;
      if (clear && pd > 0.5 && !clear(p.x, p.z, at.x, at.z)) continue;
      v += p.level * (1 - pd / p.r);
    }
    return clamp(v, 0, C.max);
  }

  // Beam numbers from the flashlight config (R267: a Pirate's flashlight is like the player's): distance and the cosine of the half-angle
  // R369: range / width multiply them for a stronger flashlight (CONFIG.flashlights.stats)
  function beamShape(F, C, range, width) { return { dist: F.distance * (range || 1), cosHalf: Math.cos(Math.min(Math.PI / 2, F.angle * (width || 1) * C.beamAngleMul)) }; }

  return { lightAt: lightAt, beamShape: beamShape, bySpace: bySpace };
})();
