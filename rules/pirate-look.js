// Pirate look and alert glow (2026-11-20, Laurent picked A1 and V2; pirate-look-build-plan.md), pure logic. Numbers: CONFIG.pirates.look.
//   PirateLook.angles(L, ex, ey, ez, yaw, tx, ty, tz) -> { yaw, pitch }: how far (rad) its head and torso turn from the body (+ = its
//     left, +x when yaw is 0) and how far its aim tilts (+ = up) to look at (tx, ty, tz) from its eye (ex, ey, ez); clamped to
//     L.maxYaw / L.maxPitch. The body faces (sin yaw, cos yaw).
//   PirateLook.ease(cur, target, rate, dt) -> the value eased toward target (no overshoot)
//   PirateLook.glow(G, meter, fighting, flareT) -> the goggle glow (share of its normal glow): calm at an empty meter, alert at a full
//     one or while it fights, a flare that fades over flareT 0..flareTime s after it spots you (flareT null: none)
var PirateLook = (function () {
  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
  function wrap(d) { while (d > Math.PI) d -= 2 * Math.PI; while (d < -Math.PI) d += 2 * Math.PI; return d; }
  function angles(L, ex, ey, ez, yaw, tx, ty, tz) {
    var dx = tx - ex, dz = tz - ez, h = Math.sqrt(dx * dx + dz * dz);
    var y = h < 1e-4 ? 0 : wrap(Math.atan2(dx, dz) - yaw);
    return { yaw: clamp(y, -L.maxYaw, L.maxYaw), pitch: clamp(Math.atan2(ty - ey, Math.max(h, 0.3)), -L.maxPitch, L.maxPitch) };
  }
  function ease(cur, target, rate, dt) { return cur + (target - cur) * Math.min(1, 1 - Math.exp(-rate * dt)); }
  function glow(G, meter, fighting, flareT) {
    var k = fighting ? 1 : clamp(meter || 0, 0, 1), g = G.calm + (G.alert - G.calm) * k;
    if (flareT != null && flareT >= 0 && flareT < G.flareTime) g = Math.max(g, G.alert + (G.flare - G.alert) * (1 - flareT / G.flareTime));
    return g;
  }
  return { angles: angles, ease: ease, glow: glow };
})();
