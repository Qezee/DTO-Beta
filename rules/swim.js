// Swimming: pure logic, no graphics (2026-11-27, Depot; swim-build-plan.md W1, R1680 to R1689).
// Deep water is a 'flood' hazard with deep: true (a BluuPrints flooded space with a Water depth, map-loader.js buildFloods).
// Where it is at least C.minDepth over the ground under you, you swim on its surface; since 2026-11-29 you can also dive (R2008 A).
//
// SwimRules.deepAt(list, x, z, groundY, C)   the deep flood you would swim in at (x, z) over that ground, or null
// SwimRules.deepFloor(list, x, z)            the deep flood at (x, z) whatever the ground (for Pirates and Astropods, R1686), or null
// SwimRules.floatY(f, eyeHeight, C)          feet height while floating on f (eyes C.eyeAbove over the surface)
// SwimRules.speed(sprint, stamOk, C)         stroke speed: the crawl on Sprint with stamina left, else the breaststroke
// SwimRules.style(sprint, stamOk)            'crawl' | 'breast'
// SwimRules.surge(phase, C)                  speed share at this point of a stroke (0..1 phase)
// SwimRules.bob(s, target, dt, C)            the surface's hold after a fall in: s = { y, vy } eased toward target, never under target - sinkMax
// SwimRules.strokeStep(s, dt, moving, style, C)  advance s.phase (0..1 per stroke); returns 1 when a stroke ends (a splash), else 0
// SwimRules.reachFrom(f, C)                  the 'feet' height to hand to ClimbRules.findLedge so it finds edges up to reachAbove over the surface
// SwimRules.diveVy(pitch, moveZ, spd, up, down, D)  target up speed under the water: forward along your look, plus Jump up / Crouch down
// SwimRules.diveY(y, ground, fy, D)          feet height kept between the bottom (+ floorGap) and the float line
// SwimRules.surfaced(y, fy, D)               true when a diver is back at the surface
// SwimRules.doorInReach(eyeY, y0, h, D)      under the water: is a door from y0 to y0 + h in reach of eyes at eyeY
var SwimRules = (function () {
  function inRect(r, x, z) { return x >= r.x0 && x <= r.x1 && z >= r.z0 && z <= r.z1; }
  function deepFloor(list, x, z) {
    for (var i = 0; i < (list || []).length; i++) {
      var h = list[i];
      if (h.type !== 'flood' || !h.deep) continue;
      if (!(h.parts || []).some(function (r) { return inRect(r, x, z); })) continue;
      if ((h.dry || []).some(function (r) { return inRect(r, x, z); })) continue;
      return h;
    }
    return null;
  }
  function deepAt(list, x, z, groundY, C) {
    var f = deepFloor(list, x, z);
    if (!f) return null;
    var g = typeof groundY === 'number' ? groundY : (f.floorY || 0);
    return f.depth - g >= C.minDepth - 1e-6 ? f : null;
  }
  function floatY(f, eyeHeight, C) { return f.depth + C.eyeAbove - eyeHeight; }
  function speed(sprint, stamOk, C) { return sprint && stamOk ? C.sprintSpeed : C.speed; }
  function style(sprint, stamOk) { return sprint && stamOk ? 'crawl' : 'breast'; }
  // A stroke pushes hard early (the pull) and glides after: 1 - surge .. 1 + surge around the average
  function surge(phase, C) { return 1 + C.surge * Math.cos(phase * Math.PI * 2 - 0.6); }
  function bob(s, target, dt, C) {
    var a = (target - s.y) * C.spring - s.vy * C.damp;
    s.vy += a * dt; s.y += s.vy * dt;
    if (s.y < target - C.sinkMax) { s.y = target - C.sinkMax; if (s.vy < 0) s.vy = 0; }
    return s;
  }
  function strokeStep(s, dt, moving, style, C) {
    if (!moving) { s.phase = 0; return 0; } // [CLAUDE] a new stroke starts when you start moving again
    s.phase += dt / C.stroke[style === 'crawl' ? 'crawl' : 'breast'];
    if (s.phase >= 1) { s.phase -= Math.floor(s.phase); return 1; }
    return 0;
  }
  function reachFrom(f, C) { return f.depth + C.climb.reachAbove - (CONFIG.climb ? CONFIG.climb.reach : 0.75); }
  // 2026-11-29 diving (R2008 A): under the water you swim where you look; Jump and Crouch swim straight up and down
  function diveVy(pitch, moveZ, spd, up, down, D) {
    var mz = moveZ || 0;
    return Math.sin(pitch || 0) * mz * spd + (up ? D.vertical : 0) - (down ? D.vertical : 0) + (!up && !down && !mz ? D.drift : 0);
  }
  function diveY(y, ground, fy, D) { return Math.max(ground + D.floorGap, Math.min(fy, y)); }
  function surfaced(y, fy, D) { return y >= fy - D.surfaceAt; }
  function doorInReach(eyeY, y0, h, D) { return eyeY >= y0 - D.reachDown && eyeY <= y0 + h + D.reachUp; }
  // 2026-11-29 (lights in deep water): a flare or light stick dropping into deep water: it falls fast through the air (airFall m/s)
  // to the surface, then sinks at speed m/s to the bottom and stays there
  function sinkY(y, surface, bottom, speed, dt, airFall) {
    if (y <= bottom) return bottom;
    var v = y > surface ? (airFall || 6) : speed, ny = y - v * dt;
    if (y > surface && ny < surface) ny = surface - (surface - ny) * speed / (airFall || 6);
    return Math.max(bottom, ny);
  }
  // a tossed stick under the water: its speed shrinks by drag (1/s), and the water holds up all but `sinkShare` of its weight
  function waterDrag(p, dt, drag, gravity, sinkShare) {
    var k = Math.exp(-drag * dt); p.vx *= k; p.vy *= k; p.vz *= k;
    p.vy += gravity * (1 - sinkShare) * dt; // given back before the throw step takes off the full gravity
    return p;
  }
  return { sinkY: sinkY, waterDrag: waterDrag, diveVy: diveVy, diveY: diveY, surfaced: surfaced, doorInReach: doorInReach, deepAt: deepAt, deepFloor: deepFloor, floatY: floatY, speed: speed, style: style, surge: surge, bob: bob, strokeStep: strokeStep, reachFrom: reachFrom };
})();
