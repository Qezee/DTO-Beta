// Sitting on seats (2026-11-22, Laurent, R1289 to R1295). No Three.js. Numbers: CONFIG.seats. Tests: tests/seat.test.js.
// kind(C, type) -> the seat kind of a prop type, or null (fallen seats and other props).
// facingYaw(p) -> the prop's facing as a yaw (s 0, e PI/2, n PI, w -PI/2; p.yaw wins); its front points (sin yaw, cos yaw).
// spot(C, p, px, pz) -> where you sit on prop p nearest you: { x, z, y (seat top), yaw (the seat's front, as a camera yaw), kind, prop }.
// target(C, props, px, pz, py, yaw) -> the seat you would sit on (within C.range of its footprint, in front of you, from its front
//   when it has a back, on your floor), or null. ray (optional, 2026-11-28): { x, y, z, dx, dy, dz } your eye and look direction;
//   given, the seat counts only when that line hits its box (C.aimExact).
// rayHits(p, ray, h) -> true when the ray meets prop p's box (footprint w x d, from its base up h m).
// held(C, look, s, now) -> true once the same seat has been looked at C.lookHold s without a break (look keeps { prop, since }).
// clampYaw(C, s, yaw) -> yaw kept within C.turnLimit of the seat's front, unless it swivels.
// standWanted(C, s, a, dt) -> true when F, jump, or a move key held C.standUpHold s asks to stand (s.moveT counts).
// creak(C, s, dyaw, dt) -> a creak loudness 0..1 when turning on a swivel seat has gone far enough (s.turnAcc, s.creakT), else 0.
var SeatRules = (function () {
  function kind(C, type) { return (C && C.kinds && C.kinds[type]) || null; }
  function facingYaw(p) { return typeof p.yaw === 'number' ? p.yaw : ({ s: 0, n: Math.PI, e: Math.PI / 2, w: -Math.PI / 2 })[p.facing || 's'] || 0; }
  function wrap(a) { while (a > Math.PI) a -= 2 * Math.PI; while (a < -Math.PI) a += 2 * Math.PI; return a; }
  function spot(C, p, px, pz) {
    var K = kind(C, p.type); if (!K) return null;
    var fy = facingYaw(p), fx = Math.sin(fy), fz = Math.cos(fy), lx = fz, lz = -fx; // front and the seat's length (lateral) axis
    var side = p.facing === 'e' || p.facing === 'w', len = side ? p.d : p.w;
    var half = Math.max(0, len / 2 - (K.margin || 0)), along = (px - p.x) * lx + (pz - p.z) * lz;
    along = Math.max(-half, Math.min(half, along));
    // the camera looks along (-sin yaw, -cos yaw), so facing the seat's front means camera yaw = facing + PI
    return { x: p.x + lx * along + fx * (K.fwd || 0), z: p.z + lz * along + fz * (K.fwd || 0), y: (p.base || 0) + K.seatH,
      yaw: wrap(fy + Math.PI), kind: K, prop: p };
  }
  function rectDist(p, x, z) {
    var dx = Math.max(Math.abs(x - p.x) - p.w / 2, 0), dz = Math.max(Math.abs(z - p.z) - p.d / 2, 0);
    return Math.sqrt(dx * dx + dz * dz);
  }
  function rayHits(p, ray, h) {
    var lo = [p.x - p.w / 2, (p.base || 0), p.z - p.d / 2], hi = [p.x + p.w / 2, (p.base || 0) + h, p.z + p.d / 2];
    var o = [ray.x, ray.y, ray.z], d = [ray.dx, ray.dy, ray.dz], t0 = 0, t1 = 1e9;
    for (var i = 0; i < 3; i++) {
      if (Math.abs(d[i]) < 1e-9) { if (o[i] < lo[i] || o[i] > hi[i]) return false; continue; }
      var a = (lo[i] - o[i]) / d[i], b = (hi[i] - o[i]) / d[i];
      if (a > b) { var tt = a; a = b; b = tt; }
      t0 = Math.max(t0, a); t1 = Math.min(t1, b); if (t0 > t1) return false;
    }
    return true;
  }
  function held(C, look, s, now) {
    var p = s ? s.prop : null;
    if (!p || look.prop !== p) { look.prop = p; look.since = now; }
    return !!p && now - look.since >= (C.lookHold || 0);
  }
  function target(C, props, px, pz, py, yaw, ray) {
    if (!C || !C.on || !props) return null;
    var best = null, bd = 1e9, lx = -Math.sin(yaw), lz = -Math.cos(yaw);
    props.forEach(function (p) {
      var K = kind(C, p.type); if (!K) return;
      if (Math.abs((p.base || 0) - (py || 0)) > 0.3) return;           // not on your floor
      var d = rectDist(p, px, pz); if (d > C.range) return;
      var fy = facingYaw(p), rx = px - p.x, rz = pz - p.z;
      if (K.back && rx * Math.sin(fy) + rz * Math.cos(fy) < 0) return;  // behind its back
      var vx = p.x - px, vz = p.z - pz, vl = Math.sqrt(vx * vx + vz * vz);
      if (vl > 0.05 && Math.acos(Math.max(-1, Math.min(1, (vx * lx + vz * lz) / vl))) > C.lookCone) return; // not in front of you
      if (ray && C.aimExact && !rayHits(p, ray, p.h || K.seatH)) return;  // 2026-11-28 (Laurent): you must look right at it
      if (d < bd) { bd = d; best = p; }
    });
    return best ? spot(C, best, px, pz) : null;
  }
  function clampYaw(C, s, yaw) {
    if (!s || s.kind.swivel) return yaw;
    var d = wrap(yaw - s.yaw), L = C.turnLimit;
    return d > L ? s.yaw + L : d < -L ? s.yaw - L : yaw;
  }
  function standWanted(C, s, a, dt) {
    if (a.interact || a.jump) return true;
    var moving = Math.abs(a.moveX || 0) + Math.abs(a.moveZ || 0) > 0.2;
    s.moveT = moving ? (s.moveT || 0) + dt : 0;
    return s.moveT >= C.standUpHold;
  }
  function creak(C, s, dyaw, dt) {
    if (!s || !s.kind.swivel) return 0;
    s.creakT = (s.creakT || 0) + dt;
    s.turnAcc = (s.turnAcc || 0) + Math.abs(dyaw);
    var speed = dt > 0 ? Math.abs(dyaw) / dt : 0;
    if (s.turnAcc < C.turnStep || s.creakT < C.turnGap) return 0;
    s.turnAcc = 0; s.creakT = 0;
    return Math.max(0.3, Math.min(1, speed / C.turnFull));
  }
  return { rayHits: rayHits, held: held, kind: kind, facingYaw: facingYaw, spot: spot, target: target, clampYaw: clampYaw, standWanted: standWanted, creak: creak, wrap: wrap };
})();
