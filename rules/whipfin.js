// Whipfin Shrimp: pure logic, no graphics (2026-11-27, Depot; whipfin-build-plan.md F2; Laurent R1690 to R1703, R1780 to R1783).
// A Whipfin lives in one deep flood (a 'flood' hazard with deep: true): f.depth is the surface's height, f.floorY the pool floor.
// States: idle (deep, unseen, wandering) -> peek (rises, one eye over the surface, dives back) -> idle; idle or peek -> hunt once
// you have been in its water C.spot s -> hold (on you, dragging you down) ; any -> dead (floats up, bobs, sinks fading) -> gone.
//
// WhipfinRules.create(id, f, x, z, rand, C)      a new idle Whipfin in flood f at (x, z)
// WhipfinRules.step(w, dt, ctx, C) -> event      ctx: { you: { inWater, held, x, y, z } (y: your chest), rand, point(rand) -> {x, z},
//                                                 freeSlot() -> 0.. or -1 (takes it), full() -> no slot left }. Events: 'peek' (eye up), 'dive', 'spot', 'grab', 'lost',
//                                                 'surface' (dead, at the top), 'sink', 'gone', or null
// WhipfinRules.bubbleStep(w, dt, C) -> due      its surface bubbles, every C.bubbles.every s while it lives (2026-11-27)
// WhipfinRules.hit(w, dmg) -> killed             60 HP, no armour (R1698)
// WhipfinRules.shock(w, dmg) -> killed           2026-11-29 (R2015): a water shock, any living Whipfin in that water
// WhipfinRules.hittable(w)                       peek, hunt and hold can be hit (melee in the water; a gun from a landing at a peeking eye)
// WhipfinRules.spawnCount(f, C)                  how many start in a deep flood (R1692: 3 in the pool, 1 in each W room)
// WhipfinRules.area(f)                           m2 of a flood (its parts less its dry parts)
// WhipfinRules.eyeTop(C)                         m from a Whipfin's origin up to the top of its eyes (the peek puts that over the water)
// Your side:
// WhipfinRules.holdPos(feet, yaw0, slot, C)      where holder `slot` hangs under you, head up, grabbers on your shins: { x, y, z, yaw, pitch }
// WhipfinRules.gripPos(feet, a, p, C)            its grip on your legs from side a, head pitched p up (0 the side clamp, PI/2 - tilt the hang)
// WhipfinRules.approach(w, feet, C)              at the grab: { below (it came up at you), a (its side) }
// WhipfinRules.hangSide(a, taken, C)             side a pushed C.hold.apart rad clear of the other holders' sides
// WhipfinRules.dragY(y, bottom, dt, C)           your feet pulled down at C.drag m/s, never under bottom (R1695 A)
// WhipfinRules.riseY(y, top, dt, C)              your feet floating up at C.rise m/s once freed, never over top (R1698)
// WhipfinRules.breathStep(b, under, dt, C)       seconds of breath left: down while your eyes are under, back up at the surface
// WhipfinRules.fadeStep(k, holders, dt, C)       0..1 black: up over C.fade.time with two or more on you, back down otherwise (R1699)
var WhipfinRules = (function () {
  function range(r, rand) { return r[0] + (r[1] - r[0]) * rand(); }
  function sm(k) { k = Math.max(0, Math.min(1, k)); return k * k * (3 - 2 * k); }
  function eyeTop(C) { var L = C.model.looks[C.look]; return C.length * (L && L.eyeTop != null ? L.eyeTop : C.model.eye * 2 + 0.03); }
  // the eye top over the origin with the head pitched p rad up (eyeZ: how far forward the eyes sit, share of the length)
  function eyeLift(C, p) { var L = C.model.looks[C.look], ez = L && L.eyeZ != null ? L.eyeZ : 0.27; return C.length * ez * Math.sin(p) + eyeTop(C) * Math.cos(p); }
  function idleY(f, rand, C) {
    var lo = (f.floorY || 0) + C.idle.floorGap, hi = f.depth - C.idle.under;
    if (hi < lo) hi = lo;
    return lo + (hi - lo) * rand();
  }
  function area(f) {
    var a = 0;
    (f.parts || []).forEach(function (r) { a += (r.x1 - r.x0) * (r.z1 - r.z0); });
    (f.dry || []).forEach(function (r) { a -= (r.x1 - r.x0) * (r.z1 - r.z0); });
    return Math.max(0, a);
  }
  function spawnCount(f, C) { return area(f) >= C.spawn.bigArea ? C.spawn.big : C.spawn.small; }
  function create(id, f, x, z, rand, C) {
    return { id: id, flood: f, x: x, y: idleY(f, rand, C), z: z, yaw: rand() * Math.PI * 2, pitch: 0, state: 'idle', t: 0, hp: C.hp,
      peekIn: range(C.peek.first, rand), seen: 0, goal: null, alpha: 1, slot: -1, phase: null, from: 0, speed: 0,
      bubbleIn: C.bubbles ? rand() * C.bubbles.every : 0 };
  }
  // 2026-11-27 (Laurent: "add little bubbles that appear at the surface of the water over each whipfin every 8 seconds"): true on the
  // frame a living Whipfin's bubbles are due (every C.bubbles.every s, its own clock started at a random point); never once it is dead
  function bubbleStep(w, dt, C) {
    var B = C.bubbles; if (!B || !B.on || w.state === 'dead' || w.state === 'gone') return false;
    w.bubbleIn = (w.bubbleIn == null ? B.every : w.bubbleIn) - dt;
    if (w.bubbleIn > 0) return false;
    w.bubbleIn += B.every; if (w.bubbleIn <= 0) w.bubbleIn = B.every;
    return true;
  }
  function turnTo(w, tx, tz, rate, dt) {
    var want = Math.atan2(tx - w.x, tz - w.z), d = want - w.yaw;
    while (d > Math.PI) d -= Math.PI * 2; while (d < -Math.PI) d += Math.PI * 2;
    w.yaw += Math.max(-rate * dt, Math.min(rate * dt, d));
  }
  // moves w toward (tx, ty, tz); returns the distance left. 2026-11-27 (Laurent: "its head leads the motion, pointing in the direction of
  // the displacement"): it swims where its head points. The head turns toward the goal at `turn` rad/s (yaw, and pitch up to
  // C.swim.maxPitch); it goes forward along its head at `speed`, slowed to C.swim.slowTurn of it while the goal is well off its nose
  function moveTo(w, tx, ty, tz, speed, turn, dt, C) {
    var S = (C && C.swim) || { maxPitch: 1.25, slowTurn: 0.3 };
    var dx = tx - w.x, dy = ty - w.y, dz = tz - w.z, dh = Math.sqrt(dx * dx + dz * dz), d = Math.sqrt(dh * dh + dy * dy);
    if (d < 1e-6) { w.speed = 0; return 0; }
    if (dh > 1e-3) turnTo(w, tx, tz, turn, dt);
    var wantP = Math.max(-S.maxPitch, Math.min(S.maxPitch, Math.atan2(dy, Math.max(0.3, dh))));
    w.pitch = (w.pitch || 0) + Math.max(-turn * dt, Math.min(turn * dt, wantP - (w.pitch || 0)));
    var cp = Math.cos(w.pitch), fx = Math.sin(w.yaw) * cp, fy = Math.sin(w.pitch), fz = Math.cos(w.yaw) * cp;
    var on = (fx * dx + fy * dy + fz * dz) / d;                                  // 1: the goal dead ahead
    var s = Math.min(d, speed * dt * Math.max(S.slowTurn, on));
    if (s >= d - 1e-9) { w.x = tx; w.y = ty; w.z = tz; } else { w.x += fx * s; w.y += fy * s; w.z += fz * s; }
    w.speed = dt > 0 ? s / dt : 0;
    var ex = tx - w.x, ey = ty - w.y, ez = tz - w.z;
    return Math.sqrt(ex * ex + ey * ey + ez * ez);
  }
  // the peek's glide: forward along its heading at v m/s, only while it stays 1 m inside its water (a part, not a dry piece)
  function skim(w, f, v, dt) {
    if (!(v > 0)) return;
    var nx = w.x + Math.sin(w.yaw) * v * dt, nz = w.z + Math.cos(w.yaw) * v * dt, m = 1;
    var wet = (f.parts || []).some(function (r) { return nx > r.x0 + m && nx < r.x1 - m && nz > r.z0 + m && nz < r.z1 - m; });
    var dry = (f.dry || []).some(function (r) { return nx > r.x0 - m && nx < r.x1 + m && nz > r.z0 - m && nz < r.z1 + m; });
    if (wet && !dry) { w.x = nx; w.z = nz; }
  }
  function step(w, dt, ctx, C) {
    var f = w.flood, you = ctx.you || {};
    if (w.state === 'gone') return null;
    if (w.state === 'dead') return deathStep(w, dt, C);
    if (w.state === 'idle' || w.state === 'peek') { // R1694: 1 s after you are in its water, at any distance
      if (you.inWater) {
        w.seen += dt;
        if (w.seen >= C.spot - 1e-9) { w.state = 'hunt'; w.t = 0; w.goal = null; return 'spot'; }
      } else w.seen = 0;
    }
    if (w.state === 'idle') {
      if (!w.goal || moveTo(w, w.goal.x, w.goal.y, w.goal.z, C.idle.speed, C.idle.turn, dt, C) < (C.idle.arrive || 0.2)) {
        var p = ctx.point ? ctx.point(ctx.rand) : null;
        w.goal = p ? { x: p.x, y: idleY(f, ctx.rand, C), z: p.z } : { x: w.x, y: w.y, z: w.z };
      }
      w.peekIn -= dt;
      if (w.peekIn <= 0) { w.state = 'peek'; w.t = 0; w.from = w.y; w.phase = 'rise'; w.pitch0 = w.pitch || 0; w.e0 = w.y + eyeLift(C, w.pitch0); }
      return null;
    }
    if (w.state === 'peek') { // R1693: up near the surface, one eye over the water, then a quick dive
      var P = C.peek, top = f.depth + P.eyeOver - eyeTop(C), ev = null;
      w.t += dt; w.speed = 0;
      if (w.phase === 'rise') {
        // 2026-11-27 (Laurent: "a swimming animation for the peek, where it swims more vertically as it ascends"): its eye goes up the old
        // way (eased over P.rise s), its head tips up to P.risePitch in P.tipUp s and levels out over the last P.levelAt m, so the body
        // swims up under the eye nearly upright and lies level for the peek; the head stays under the water until then
        var eTop = top + eyeTop(C), e0 = w.e0 != null ? w.e0 : w.from + eyeTop(C), e = e0 + (eTop - e0) * sm(w.t / P.rise);
        var tip = Math.min(1, w.t / P.tipUp), lv = Math.max(0, Math.min(1, (eTop - e) / P.levelAt));
        w.pitch = (w.pitch0 || 0) * (1 - tip) + P.risePitch * tip * lv;
        w.y = e - eyeLift(C, w.pitch);
        skim(w, f, P.skim * (1 - lv) * tip, dt);                                   // it rounds over forward as it levels out
        if (w.t >= P.rise) { w.phase = 'up'; w.t = 0; w.y = top; w.pitch = 0; ev = 'peek'; }
      } else if (w.phase === 'up') {
        // 2026-11-27 (Laurent: "the peek animations should only skim the surface before immediately diving back, only exposing the Whipfin
        // for a moment"): it glides on along the surface for P.up s, then dives
        w.y = top; skim(w, f, P.skim, dt);
        if (w.t >= P.up) { w.phase = 'dive'; w.t = 0; ev = 'dive'; }
      } else {
        var kd = Math.min(1, w.t / P.dive);
        w.y = top + (w.from - top) * sm(kd); w.pitch = -P.divePitch * Math.sin(Math.PI * kd); skim(w, f, P.skim * (1 - kd), dt); // head first, still going forward
        if (w.t >= P.dive) { w.state = 'idle'; w.phase = null; w.t = 0; w.y = w.from; w.pitch = 0; w.peekIn = range(P.every, ctx.rand); w.goal = null; }
      }
      return ev;
    }
    if (w.state === 'hunt') {
      if (!you.inWater) { w.state = 'idle'; w.goal = null; w.seen = 0; w.peekIn = Math.max(w.peekIn, 10); return 'lost'; } // out before it reached you: it sinks back (R1694)
      var left = moveTo(w, you.x, Math.min(you.y, f.depth - 0.4), you.z, C.hunt.speed, C.hunt.turn, dt, C);
      w.dist = left; // for the jaws (whipfins.js)
      var full = ctx.full ? ctx.full() : false;
      if (left <= C.hunt.grab && !full) {
        var slot = ctx.freeSlot ? ctx.freeSlot() : -1;
        if (slot >= 0) { w.state = 'hold'; w.slot = slot; w.t = 0; return 'grab'; }
        full = true;
      }
      if (full) { // three already hold you (R1699): it waits close by
        var dx = w.x - you.x, dz = w.z - you.z, d = Math.sqrt(dx * dx + dz * dz) || 1;
        if (d < C.hunt.circle) { w.x = you.x + dx / d * C.hunt.circle; w.z = you.z + dz / d * C.hunt.circle; }
      }
      return null;
    }
    if (w.state === 'hold') {
      w.t += dt;
      if (!you.held) { w.state = 'idle'; w.slot = -1; w.goal = null; w.seen = 0; return 'lost'; } // you died or were taken out (debug)
      return null;
    }
    return null;
  }
  // R1702: up to the surface, bobs twice over 2 s, sinks for 3 s while fading
  function deathStep(w, dt, C) {
    var D = C.death, surf = w.flood.depth - 0.05;
    w.t += dt; w.speed = 0;
    if (w.phase === 'rise') {
      w.y = Math.min(surf, w.y + D.rise * dt);
      if (w.y >= surf - 1e-6) { w.phase = 'bob'; w.t = 0; return 'surface'; }
    } else if (w.phase === 'bob') {
      w.y = surf + D.bobAmp * Math.sin(Math.PI * 2 * D.bobs * Math.min(1, w.t / D.bobTime));
      if (w.t >= D.bobTime) { w.phase = 'sink'; w.t = 0; w.y = surf; return 'sink'; }
    } else if (w.phase === 'sink') {
      w.y -= D.sinkSpeed * dt; w.alpha = Math.max(0, 1 - w.t / D.sink);
      if (w.t >= D.sink) { w.state = 'gone'; w.alpha = 0; return 'gone'; }
    }
    return null;
  }
  function hit(w, dmg) {
    if (!hittable(w) || !(dmg > 0)) return false;
    w.hp -= dmg;
    if (w.hp > 0) return false;
    w.hp = 0; w.state = 'dead'; w.phase = 'rise'; w.t = 0; w.slot = -1; w.goal = null; w.pitch = 0;
    return true;
  }
  function hittable(w) { return w.state === 'peek' || w.state === 'hunt' || w.state === 'hold'; }
  // 2026-11-29 (R2015): a water shock reaches every living Whipfin in that water, deep and unseen ones too (a gun only hits one it can see)
  function shock(w, dmg) {
    if (w.state === 'dead' || w.state === 'gone' || !(dmg > 0)) return false;
    w.hp -= dmg;
    if (w.hp > 0) return false;
    w.hp = 0; w.state = 'dead'; w.phase = 'rise'; w.t = 0; w.slot = -1; w.goal = null; w.pitch = 0;
    return true;
  }
  // 2026-11-27 (Laurent: "place the Whipfin under the player, dragging it from its legs"): a holder hangs under you, head up, its
  // grabbers round your shins (C.hold.grip m over your feet). Slot 0 leans in from in front of you, slots 1 and 2 from either side.
  // Returns the model's origin and turn: { x, y, z, yaw, pitch } (pitch: its head up from level, rad)
  function holdPos(feet, yaw0, slot, C) {
    var H = C.hold, a = yaw0 + (slot === 1 ? H.spread : slot === 2 ? -H.spread : 0), tilt = H.tilt[slot] || H.tilt[0];
    return gripPos(feet, a, Math.PI / 2 - tilt, C);
  }
  // 2026-11-27 (Laurent: side grabbers; R1792, R1793): its grip (C.hold.headAt of its length ahead of its middle) on your legs, out
  // C.hold.out m on side a (out from you along -sin a, -cos a), its head pitched p rad up from level and facing in: p 0 is the side grab's
  // level clamp, p = PI/2 - tilt its hang. Swinging p from one to the other turns it about its grip (the pivot).
  function gripPos(feet, a, p, C) {
    var H = C.hold, hx = -Math.sin(a), hz = -Math.cos(a), cp = Math.cos(p);
    var dx = -hx * cp, dy = Math.sin(p), dz = -hz * cp, back = H.headAt * C.length;
    var gx = feet.x + hx * H.out, gy = feet.y + H.grip, gz = feet.z + hz * H.out;
    return { x: gx - dx * back, y: gy - dy * back, z: gz - dz * back, yaw: Math.atan2(-hx, -hz), pitch: p };
  }
  // how it comes at you when it grabs: below (its grip coming up at your legs steeper than C.hold.below rad) or from the side, and the
  // side a it is on (gripPos's a)
  function approach(w, feet, C) {
    var dx = w.x - feet.x, dz = w.z - feet.z, dy = feet.y + C.hold.grip - w.y, dh = Math.sqrt(dx * dx + dz * dz);
    return { below: Math.atan2(dy, dh) >= C.hold.below, a: Math.atan2(-dx, -dz) };
  }
  // a second or third holder keeps C.hold.apart rad round you from the others (taken: their sides); it moves the short way
  function hangSide(a, taken, C) {
    function wrap(d) { while (d > Math.PI) d -= Math.PI * 2; while (d < -Math.PI) d += Math.PI * 2; return d; }
    for (var n = 0; n < 4; n++) {
      var hit = null; taken.forEach(function (b) { if (hit == null && Math.abs(wrap(a - b)) < C.hold.apart - 1e-9) hit = b; });
      if (hit == null) return a;
      a = hit + (wrap(a - hit) >= 0 ? 1 : -1) * C.hold.apart;
    }
    return a;
  }
  function dragY(y, bottom, dt, C) { return Math.max(bottom, y - C.drag * dt); }
  function riseY(y, top, dt, C) { return Math.min(top, y + C.rise * dt); }
  function breathStep(b, under, dt, C) {
    if (under) return Math.max(0, b - dt);
    return Math.min(C.breath, b + C.breath / C.breathBack * dt);
  }
  function fadeStep(k, holders, dt, C) {
    if (holders >= 2) return Math.min(1, k + dt / C.fade.time);
    return Math.max(0, k - dt / C.fade.back);
  }
  return { create: create, step: step, bubbleStep: bubbleStep, hit: hit, hittable: hittable, shock: shock, spawnCount: spawnCount, area: area, eyeTop: eyeTop, eyeLift: eyeLift, idleY: idleY,
    holdPos: holdPos, gripPos: gripPos, approach: approach, hangSide: hangSide, dragY: dragY, riseY: riseY, breathStep: breathStep, fadeStep: fadeStep };
})();
