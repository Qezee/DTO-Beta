// Pirate perception (R251, R255), pure logic. The detection meter runs 0..1: sight and hearing fill it, nothing perceived drains it,
// being shot fills it at once. All numbers are CONFIG.pirates.detect (placeholders, R261).
var PirateSense = (function () {
  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }

  // Is (dx, dz) inside the cone around the unit facing (fx, fz)? cosHalf: cosine of the half-angle
  function inCone(fx, fz, dx, dz, cosHalf) {
    var d = Math.sqrt(dx * dx + dz * dz);
    if (d < 1e-6) return true;
    return (fx * dx + fz * dz) / d >= cosHalf;
  }

  // Meter fill per second from seeing a target. dist m, light at the target. Zero past sightRange or in the dark.
  // Someone within closeRange is noticed whatever the light. typeMul: the type's fillMul (Seeker 2). crouched: the target is crouching.
  function sightFill(D, dist, light, typeMul, crouched) {
    var close = dist <= D.closeRange, mul = crouched ? D.crouchFillMul : 1;
    if (close) return D.fillPerSec * D.closeFillMul * typeMul * mul;
    if (dist > D.sightRange || light < D.lightMin) return 0;
    var lightK = clamp((light - D.lightMin) / (D.lightFull - D.lightMin), 0, 1);
    var distK = D.minDistFill + (1 - D.minDistFill) * (1 - clamp(dist / D.sightRange, 0, 1));
    return D.fillPerSec * distK * lightK * typeMul * mul;
  }

  // One noise of the target's, heard at distance dist inside the noise radius: the meter jump (0 when out of range). Closer is louder.
  function hearFill(D, dist, radius, typeMul) {
    if (radius <= 0 || dist > radius) return 0;
    var k = 1 - dist / radius;
    return D.hearFill * (D.hearMinShare + (1 - D.hearMinShare) * k) * typeMul;
  }

  // One step of the meter. fill: per second (>= 0); perceiving: something was seen or heard this step (stops the drain)
  function step(m, fill, dt, perceiving, D) {
    m += fill * dt;
    if (!perceiving && fill <= 0) m -= D.drain * dt;
    return clamp(m, 0, 1);
  }

  // Mangler M5 (2026-11-22, R1235): how a noise of range r reaches a Pirate. dOpen: path length through open doors only; dAll: through
  // closed doors too (Infinity when not worked out). Through open doors: heard as always. Only through a closed door: heard when
  // within r * mul, as { door: true } (it only goes to look). Returns { d, door } or null (not heard).
  function heardThrough(dOpen, dAll, r, mul) {
    if (dOpen <= r) return { d: dOpen, door: false };
    if (mul > 0 && dAll <= r * mul) return { d: dAll, door: true };
    return null;
  }

  return { inCone: inCone, sightFill: sightFill, hearFill: hearFill, step: step, heardThrough: heardThrough };
})();
