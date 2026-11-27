// Planter fire (2026-11-26, Laurent): "Make the overgrown planter susceptible to catching fire, and when they do, the foliage
// turns into the same as the dead planters ... if a planter burns, it activates a world flag that indicates that for all the
// future raids on this map, that planter will be dead." Numbers: CONFIG.planterFire. Runtime: planter-fire.js.
//   PlanterFireRules.create(rec) -> p { id, minX, maxX, minZ, maxZ, base, top, state: 'live' | 'burning' | 'dead', t, heat, turned }
//       rec: the planter's solid box (world.js) and id
//   PlanterFireRules.touching(C, p, fires) -> bool   a fire patch (floor or wall, Weapons.fireZones) reaches its footprint;
//                                                    a wall patch counts only between its base and a metre over its top
//   PlanterFireRules.step(C, p, dt, touched) -> null | 'lit' | 'turn' | 'out'
//       live: heat builds while touched (cools at the same rate when not); catchTime of it lights it ('lit')
//       burning: 'turn' once, turnAt x burnTime in (the foliage goes dead), 'out' at burnTime (state dead)
//   PlanterFireRules.firePoints(C, p) -> [{ x, z, y, nx, nz }]   wall patches along both long sides, facing out
//   PlanterFireRules.flagId(map, id) -> 'planterBurnt:<map>:<id>'   the world flag that keeps it dead
//   PlanterFireRules.parseFlag(flag) -> { map, id } | null
var PlanterFireRules = (function () {
  var PREFIX = 'planterBurnt:';
  function create(rec) {
    return { id: rec.id, minX: rec.minX, maxX: rec.maxX, minZ: rec.minZ, maxZ: rec.maxZ, base: rec.base || 0, top: rec.top,
      state: rec.dead ? 'dead' : 'live', t: 0, heat: 0, turned: !!rec.dead };
  }
  // the shortest flat distance from (x, z) to the footprint (0 inside)
  function gap(p, x, z) {
    var dx = Math.max(p.minX - x, 0, x - p.maxX), dz = Math.max(p.minZ - z, 0, z - p.maxZ);
    return Math.sqrt(dx * dx + dz * dz);
  }
  function touching(C, p, fires) {
    if (p.state !== 'live') return false;
    for (var i = 0; i < (fires || []).length; i++) {
      var f = fires[i];
      if (f.surf === 'wall' && (f.y < p.base - 0.2 || f.y > p.top + 1)) continue;
      if (gap(p, f.x, f.z) <= f.r + C.reach) return true;
    }
    return false;
  }
  function step(C, p, dt, touched) {
    if (p.state === 'live') {
      p.heat = Math.max(0, p.heat + (touched ? dt : -dt));
      if (p.heat >= C.catchTime) { p.state = 'burning'; p.t = 0; return 'lit'; }
      return null;
    }
    if (p.state !== 'burning') return null;
    p.t += dt;
    if (!p.turned && p.t >= C.turnAt * C.burnTime) { p.turned = true; return 'turn'; }
    if (p.t >= C.burnTime) { p.state = 'dead'; if (!p.turned) p.turned = true; return 'out'; }
    return null;
  }
  function firePoints(C, p) {
    var w = p.maxX - p.minX, d = p.maxZ - p.minZ, alongX = w >= d, len = alongX ? w : d, out = [];
    var n = Math.max(1, Math.round(len / C.patchGap)), y = p.base + (p.top - p.base) * C.patchY;
    for (var i = 0; i < n; i++) {
      var s = (i + 0.5) / n;
      [-1, 1].forEach(function (k) {
        if (alongX) out.push({ x: p.minX + w * s, z: k < 0 ? p.minZ : p.maxZ, y: y, nx: 0, nz: k });
        else out.push({ x: k < 0 ? p.minX : p.maxX, z: p.minZ + d * s, y: y, nx: k, nz: 0 });
      });
    }
    return out;
  }
  function flagId(map, id) { return PREFIX + String(map) + ':' + String(id); }
  function parseFlag(flag) {
    flag = String(flag); if (flag.indexOf(PREFIX) !== 0) return null;
    var rest = flag.slice(PREFIX.length), k = rest.indexOf(':');
    return k > 0 ? { map: rest.slice(0, k), id: rest.slice(k + 1) } : null;
  }
  return { create: create, touching: touching, step: step, firePoints: firePoints, flagId: flagId, parseFlag: parseFlag, PREFIX: PREFIX };
})();
