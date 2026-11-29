// Throwing rules (Round 49 step 4, brief v0.35). No Three.js: tested in tests/throw.test.js.
// ThrowRules.noise(T, it)               landing noise radius: T.noiseBase for a 1-cell item, + T.noisePerCell per extra cell (R198);
//                                       x T.metalNoiseMul for a metal item (2026-11-12)
// ThrowRules.metal(T, it)               true for an item in T.metal (named loot id, or weapon id such as the Shiv)
// ThrowRules.fragile(T, it)             true if it shatters on any landing: its kind is in T.fragileKinds or its id in T.fragile
// ThrowRules.speed(T, it)              m/s for that item (Round 52: smaller goes further, the Shiv furthest)
// ThrowRules.launch(T, o, d, v)         -> projectile { x, y, z, vx, vy, vz, t } from the eye o along the view d (+ a little lift)
// ThrowRules.step(p, T, dt, hit)        moves p by dt under gravity. hit(a, b) -> null or { at: 0..1 along a->b, kind: 'wall' |
//                                       'floor' | 'top' | 'target', y?, target?, part? }. Returns that hit (with x, y, z) or null.
//                                       The floor (y = T.floorY) is always solid.
// ThrowRules.path(T, o, d, hit, v)        -> { points: [[x,y,z]...], end: { x, y, z, kind, target, part }, time } (the arc preview)
// ThrowRules.landing(T, h)              -> where a thrown item comes to rest after hit h: on the floor below a wall or target hit
//                                       (pulled back from the wall by T.wallBack), or where it touched a floor or a prop top
var ThrowRules = (function () {
  function itemId(it) { return it.item || (it.kind === 'weapon' || it.thrownShiv ? it.weapon : null); }
  function metal(T, it) { var id = it && itemId(it); return !!id && (T.metal || []).indexOf(id) >= 0; }
  function fragile(T, it) {
    if (!it) return false;
    if ((T.fragileKinds || []).indexOf(it.kind) >= 0) return true;
    if (it.kind === 'med' && (T.fragileMeds || []).indexOf(it.med) >= 0) return true; // 2026-11-25: only the injectors among the meds
    var id = itemId(it); return !!id && (T.fragile || []).indexOf(id) >= 0;
  }
  function noise(T, it) {
    var cells = Math.max(1, (it.w || 1) * (it.h || 1));
    var n = T.noiseBase + T.noisePerCell * (cells - 1);
    // 2026-11-25 (Laurent): glass breaking (a fragile item that shatters) is heard shatterNoise m away, whatever its size;
    // one that splats (T.splat) is heard as far as a plain landing (Laurent 2026-11-25: no farther than the normal 6 m)
    if (fragile(T, it)) return (T.splat || []).indexOf(itemId(it)) >= 0 ? n : Math.max(n, T.shatterNoise || n);
    return metal(T, it) ? n * (T.metalNoiseMul || 1) : n;
  }
  // Speed for an item: the Shiv has its own; others lose speedPerCell per extra grid cell, down to minSpeed (Round 52)
  // distMul (2026-11-29, the Strength stat): x the throw distance; distance goes with speed squared, so the speed is x its root
  function speed(T, it, distMul) { return baseSpeed(T, it) * Math.sqrt(distMul > 0 ? distMul : 1); }
  function baseSpeed(T, it) {
    if (!it) return T.speed;
    if (it.thrownShiv || (it.kind === "weapon" && it.weapon === "shiv")) return T.shivSpeed;
    var cells = Math.max(1, (it.w || 1) * (it.h || 1));
    return Math.max(T.minSpeed, T.speed - T.speedPerCell * (cells - 1));
  }
  function launch(T, o, d, v) {
    v = v || T.speed;
    var l = Math.sqrt(d.x * d.x + d.y * d.y + d.z * d.z) || 1;
    var dx = d.x / l, dy = d.y / l + T.lift, dz = d.z / l, m = Math.sqrt(dx * dx + dy * dy + dz * dz);
    return { x: o.x, y: o.y + T.dropFromEye, z: o.z, vx: dx / m * v, vy: dy / m * v, vz: dz / m * v, t: 0 };
  }
  // 2026-11-18 (sunk floors): setFloor(fn): fn(x, z) is the floor's height there (LevelGraph.floorAt; below 0 in a sunk room),
  // added to T.floorY. Not set: the floor is T.floorY everywhere.
  var floorFn = null;
  function setFloor(fn) { floorFn = typeof fn === 'function' ? fn : null; }
  function floorY(T, x, z) { return T.floorY + (floorFn ? floorFn(x, z) || 0 : 0); }
  function step(p, T, dt, hit) {
    var a = { x: p.x, y: p.y, z: p.z };
    p.vy -= T.gravity * dt;
    var b = { x: p.x + p.vx * dt, y: p.y + p.vy * dt, z: p.z + p.vz * dt };
    var h = hit ? hit(a, b) : null, fy = floorY(T, b.x, b.z);
    if (b.y <= fy && (!h || (a.y - fy) / (a.y - b.y) < h.at)) h = { at: (a.y - fy) / Math.max(1e-9, a.y - b.y), kind: 'floor' };
    p.t += dt;
    if (h) {
      var k = Math.max(0, Math.min(1, h.at));
      h.x = a.x + (b.x - a.x) * k; h.y = a.y + (b.y - a.y) * k; h.z = a.z + (b.z - a.z) * k;
      if (h.kind === 'floor') h.y = fy;
      p.x = h.x; p.y = h.y; p.z = h.z;
      return h;
    }
    p.x = b.x; p.y = b.y; p.z = b.z;
    return null;
  }
  function path(T, o, d, hit, v) {
    var p = launch(T, o, d, v), pts = [[p.x, p.y, p.z]], h = null;
    while (!h && p.t < T.maxTime) { h = step(p, T, T.previewStep, hit); pts.push([p.x, p.y, p.z]); }
    if (!h) h = { kind: 'floor', x: p.x, y: floorY(T, p.x, p.z), z: p.z };
    return { points: pts, end: h, time: p.t };
  }
  // Where it ends up. dir: the projectile's horizontal heading at the hit (to step back from a wall)
  function landing(T, h, vx, vz) {
    if (h.kind === 'floor' || h.kind === 'top') return { x: h.x, y: h.kind === 'top' ? h.y : floorY(T, h.x, h.z), z: h.z };
    var l = Math.sqrt((vx || 0) * (vx || 0) + (vz || 0) * (vz || 0)) || 1, back = h.kind === 'wall' ? T.wallBack : 0;
    var lx = h.x - (vx || 0) / l * back, lz = h.z - (vz || 0) / l * back;
    return { x: lx, y: floorY(T, lx, lz), z: lz };
  }
  return { noise: noise, metal: metal, fragile: fragile, speed: speed, launch: launch, step: step, path: path, landing: landing, setFloor: setFloor };
})();
