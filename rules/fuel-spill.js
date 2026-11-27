// Fuel Can spills (2026-11-23, Laurent R1361): a shot Fuel Can spills its gas on the floor in a black puddle that spreads;
// fire (a floor fire patch, a flare) or a thrown lit cigarette touching the puddle sets the whole puddle alight.
// Numbers: CONFIG.fuelSpill. Runtime: fuel-spill.js.
//   FuelRules.create(C, can) -> puddle { id, x, z, base, r, rMax, state: 'spreading' | 'wet' | 'burning' | 'gone', t }
//   FuelRules.step(C, p, dt) -> null | 'burnt'        spreads to rMax in spreadTime; a burning puddle burns burnTime then is gone
//   FuelRules.touches(p, x, z, r) -> bool             a circle of radius r at (x, z) overlaps the puddle (flat)
//   FuelRules.ignites(C, p, src) -> bool              src: { fires: [{ x, z, r, surf }], sparks: [{ x, y, z }] } floor fires and
//                                                      lit points (a landed or low butt, a flare) within sparkY of the floor
//   FuelRules.ignite(p) -> bool                       true the first time (wet or spreading -> burning)
//   FuelRules.firePoints(C, p) -> [{ x, z }]          where the fire patches go to cover the puddle
var FuelRules = (function () {
  function create(C, can) {
    return { id: can.id, x: can.x, z: can.z, base: can.base || 0, r: C.startRadius, rMax: C.radius, state: 'spreading', t: 0 };
  }
  function step(C, p, dt) {
    p.t += dt;
    if (p.state === 'spreading') {
      p.r = C.startRadius + (p.rMax - C.startRadius) * Math.min(1, p.t / C.spreadTime);
      if (p.t >= C.spreadTime) { p.state = 'wet'; p.r = p.rMax; }
    } else if (p.state === 'burning' && p.t >= C.burnTime) { p.state = 'gone'; return 'burnt'; }
    return null;
  }
  function touches(p, x, z, r) {
    var dx = x - p.x, dz = z - p.z, R = p.r + (r || 0);
    return dx * dx + dz * dz <= R * R;
  }
  function ignites(C, p, src) {
    if (p.state !== 'spreading' && p.state !== 'wet') return false;
    var fires = (src && src.fires) || [], sparks = (src && src.sparks) || [];
    for (var i = 0; i < fires.length; i++) if (fires[i].surf !== 'wall' && touches(p, fires[i].x, fires[i].z, fires[i].r)) return true;
    for (var j = 0; j < sparks.length; j++) {
      var s = sparks[j];
      if ((s.y == null || s.y - p.base <= C.sparkY) && touches(p, s.x, s.z, 0)) return true;
    }
    return false;
  }
  function ignite(p) {
    if (p.state !== 'spreading' && p.state !== 'wet') return false;
    p.state = 'burning'; p.t = 0; return true;
  }
  // A centre patch, then rings out to the edge, one patch every patchGap m round each ring
  function firePoints(C, p) {
    var out = [{ x: p.x, z: p.z }], g = C.patchGap;
    for (var rr = g; rr <= p.r - C.patchRadius * 0.4 + 1e-6; rr += g) {
      var n = Math.max(3, Math.round(2 * Math.PI * rr / g));
      for (var k = 0; k < n; k++) { var a = k / n * 2 * Math.PI; out.push({ x: p.x + Math.cos(a) * rr, z: p.z + Math.sin(a) * rr }); }
    }
    return out;
  }
  return { create: create, step: step, touches: touches, ignites: ignites, ignite: ignite, firePoints: firePoints };
})();
