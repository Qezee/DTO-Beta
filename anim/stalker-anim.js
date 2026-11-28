// Stalker motion (2026-11-27, Moondocks; AstropodDesign round 1, viewer only). Procedural. The states follow Laurent's rules: it prowls
// (walks, freezes and listens, walks), hunts (runs straight at its prey), howls when it finds one (the call to the other two), howls high
// when hurt (a flinch, then enraged: plates up, mandibles chattering), retreats from light (backs off, head turned away, forceps raised
// over its back like a threatened earwig), burrows into a wall and comes out of one, and dies. The attack is a placeholder (R1797).
// The feet are planted: each leg is solved hip-knee-foot to a foot point on the ground, so the body can bob, rear and lunge over them.
// Numbers in CONFIG.stalkers.anim.
// 2026-11-27 (Laurent: the Tusker's tusks "not below the ground when it moves"): a floor guard lifts the head (and C's neck) until every mouth
// part's tip is over the floor, in every state but death. C's neck takes a share of each turn and nod.
//
// StalkerAnim.pose(model, s)   s: { t (s), dt (s), mode: 'idle' | 'prowl' | 'hunt' | 'enraged' | 'howl' | 'hurt' | 'retreat' | 'burrow' |
//                               'emerge' | 'attack' | 'dead', speed (m/s, + forward, - backing), k (0..1 through a one-shot: howl, hurt,
//                               burrow, emerge, attack, dead), lookYaw (rad, where its prey is from its heading), enraged (bool) }
var StalkerAnim = (function () {
  var PI = Math.PI, V = null, INV = null;
  function A() { return CONFIG.stalkers.anim; }
  function cl(k) { return Math.max(0, Math.min(1, k)); }
  function sm(k) { k = cl(k); return k * k * (3 - 2 * k); }
  function lerp(a, b, k) { return a + (b - a) * k; }
  function hash(n) { var x = Math.sin(n * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); }
  // 0..1..0 for `len` s once in every `every` s, at a varying moment (stillness, then a twitch)
  function burst(t, every, len, seed) {
    var n = Math.floor(t / every + seed), u = t - (n - seed) * every, st = hash(n * 3.1 + seed) * Math.max(0, every - len);
    return u > st && u < st + len ? Math.sin(PI * (u - st) / len) : 0;
  }
  var TRIPOD = [0, 0.5, 0.5, 0, 0, 0.5];         // L1 R1 L2 R2 L3 R3 (legs are pushed pair by pair, left first)
  var WAVE = [0.4, 0.9, 0.2, 0.7, 0, 0.5];        // back to front on each side, the sides half a cycle apart

  function pose(model, s) {
    if (!V) { V = new THREE.Vector3(); INV = new THREE.Matrix4(); }
    var ud = model.userData, sp = ud.spec, t = s.t || 0, dt = s.dt || 0, mode = s.mode || 'idle', k = cl(s.k || 0), An = A(), Lm = ud.length || CONFIG.stalkers.length;
    var st = ud.st || (ud.st = { ph: 0, moveK: 0, scan: { next: 0, target: 0, cur: 0 }, last: -1 });
    if (t < st.last - 0.5) { st.scan.next = 0; } st.last = t;
    var enr = s.enraged || mode === 'enraged', speed = s.speed || 0;
    var bodyY = sp.hipY, pitch = 0, roll = 0, bz = 0, headYaw = 0, headPitch = ud.headRest, mandK = 0.05, fk = 0, fLift = 0, abdLift = 0, flare = 0;
    var frontLift = 0, frontReach = 0, dig = 0, curl = 0, shudder = 0;

    // ---- the gait ----
    var gm = mode === 'retreat' ? 'retreat' : mode === 'prowl' || mode === 'idle' || mode === 'burrow' || mode === 'emerge' ? 'prowl' : 'hunt';
    var stride = An.stride[gm] * 1, stance = An.stance[gm], offs = gm === 'hunt' ? TRIPOD : WAVE;
    st.ph += dt * speed / (stride * Lm);
    st.moveK += (cl(Math.abs(speed) / 0.4) - st.moveK) * cl(dt * 6);
    var mk = st.moveK;

    // ---- the head scan while still: holds, then snaps (never an even sweep) ----
    var sc = st.scan, SC = An.scan;
    if (t >= sc.next) { sc.target = (hash(t * 7.3 + 1) - 0.5) * 2 * SC.range; sc.next = t + lerp(SC.hold[0], SC.hold[1], hash(t * 3.7 + 2)); }
    sc.cur += (sc.target - sc.cur) * cl(dt * SC.snap);
    headYaw = sc.cur * (1 - 0.75 * mk);
    var ch = An.chatter, chat = burst(t, ch.every, ch.burst, 0.3) * Math.sin(t * PI * 2 * ch.hz) * ch.amp;
    var breathe = An.breathe.amp * Math.sin(t * PI * 2 * An.breathe.hz);

    if (mode === 'idle') { mandK = 0.08 + chat; }
    else if (mode === 'prowl') { bodyY *= 0.94; headPitch += 0.12; mandK = 0.06 + chat * (1 - mk); }
    else if (mode === 'hunt' || mode === 'enraged') {
      bodyY *= 0.86; pitch = 0.06; headPitch += 0.05; headYaw = Math.max(-0.7, Math.min(0.7, s.lookYaw || 0)); mandK = 0.35 + 0.08 * Math.sin(t * 9); fk = 0.25; fLift = 0.12;
    }
    if (enr) { // plates up, chatter, shudder, forceps open and high (Laurent: "enraged and more aggressive")
      var E = An.enraged; flare = Math.max(flare, E.flare); mandK = 0.45 + 0.35 * Math.abs(Math.sin(t * PI * 2 * E.chatter * 0.5)); fk = Math.max(fk, 0.7); fLift = Math.max(fLift, 0.3);
      shudder = 0.012; chat *= E.twitch;
    }
    if (mode === 'howl' || mode === 'hurt') {
      var Hw = mode === 'hurt' ? An.hurt : An.howl, fl = mode === 'hurt' ? Hw.flinch : 0;
      var turn = sm(k / 0.12);                                           // it looks at its prey first
      headYaw = lerp(headYaw, Math.max(-0.8, Math.min(0.8, s.lookYaw || 0)), turn);
      if (mode === 'hurt' && k < fl) { var f = Math.sin(PI * k / fl); bz -= 0.04 * f; roll += 0.18 * f; headYaw += 0.5 * f; bodyY *= 1 - 0.15 * f; }
      var e = sm((k - fl - 0.05) / 0.2) * (1 - sm((k - 0.82) / 0.18)), rear = (An.howl.rear) * (mode === 'hurt' ? 0.7 : 1);
      pitch -= rear * e; headPitch -= 0.95 * e; mandK = Math.max(mandK, e); flare = Math.max(flare, An.howl.flare * e); fk = Math.max(fk, e); abdLift += 0.22 * e;
      shudder = Math.max(shudder, 0.025 * e); frontLift = 0.1 * e; frontReach = 0.04 * e;
      if (mode === 'hurt') { flare = Math.max(flare, An.enraged.flare * sm((k - fl) / 0.2)); } // and it stays up: enraged
      roll += shudder * 0.6 * Math.sin(t * PI * 2 * Hw.shudder);
    }
    if (mode === 'retreat') { // backs off from the light: head down and away, forceps up over the back, mouth shut
      var ff = k < 0.15 ? Math.sin(PI * k / 0.15) : 0;
      bodyY *= 0.8 - 0.1 * ff; headPitch += 0.35; headYaw = 0.55 * (s.awayFrom || 1); mandK = 0.02; fk = 0.6; fLift = 0.45; abdLift += 0.28; pitch = 0.08; roll += 0.1 * ff;
    }
    if (mode === 'burrow') { // head down into the wall, the jaws scissoring, the forelegs tearing at it
      var d0 = sm(k / 0.15); dig = d0; pitch = 0.22 * d0; headPitch += 0.4 * d0; mandK = d0 * (0.5 + 0.5 * Math.sin(t * PI * 2 * 5.5)); flare = 0.08 * d0; bodyY *= 1 - 0.12 * d0;
      curl = sm((k - 0.7) / 0.3) * 0.7;                                  // the back legs draw in as it goes
    }
    if (mode === 'emerge') { // the jaws come first, wide; the forelegs reach out and plant; it drags itself free and shakes
      var o1 = 1 - sm((k - 0.45) / 0.25); mandK = 0.9 * o1 + chat; headPitch += 0.1 * o1; frontReach = 0.12 * o1; frontLift = 0.06 * o1 * (k < 0.3 ? 1 : 0.4);
      pitch = -0.12 * o1; var shk = Math.max(0, Math.sin(PI * cl((k - 0.6) / 0.4))); flare = 0.18 * shk * (0.5 + 0.5 * Math.sin(t * 40)); roll += 0.04 * shk * Math.sin(t * 31);
    }
    if (mode === 'attack') attack(ud, sp, k, An, function (o) { bodyY *= o.y; pitch += o.pitch; bz += o.bz; headPitch += o.head; mandK = o.mand; fk = o.fk; fLift += o.fLift; abdLift += o.abd; frontReach = o.reach; frontLift = o.lift; flare = o.flare; });
    var dead = mode === 'dead', D = An.dead;
    if (dead) {
      var r1 = sm(k * (D.roll + D.curl + 1.5) / D.roll); roll = PI * 0.56 * r1; bodyY = lerp(sp.hipY, sp.thorax[2] * 0.95, r1); mandK = 0.6 * (1 - r1) + 0.3; fk = 0.5; abdLift = -0.15 * r1;
      headPitch = ud.headRest + 0.25 * r1; headYaw = 0.3 * r1;
    }
    bodyY += mk * An.bob * Math.abs(Math.sin(PI * 2 * st.ph * (gm === 'hunt' ? 2 : 3)));  // a dip per footfall (heavy, T2)
    roll += shudder * Math.sin(t * 57); pitch += shudder * 0.5 * Math.sin(t * 43);

    // ---- apply ----
    var b = ud.body; b.rotation.order = 'YXZ'; b.position.set(0, bodyY, bz); b.rotation.set(pitch, 0, roll);
    var NKs = An.neck || 0.45;
    if (ud.neck) { // the neck takes a share of every turn and nod, the head the rest
      ud.neck.rotation.y = headYaw * NKs; ud.neck.rotation.x = ud.neckRest + (headPitch - ud.headRest) * NKs;
      ud.head.rotation.y = headYaw * (1 - NKs); ud.head.rotation.x = ud.headRest + (headPitch - ud.headRest) * (1 - NKs);
    } else { ud.head.rotation.y = headYaw; ud.head.rotation.x = headPitch; }
    ud.plates.forEach(function (p, i) { p.g.rotation.x = p.rest + flare * (0.6 + 0.4 * (i % 2)) + breathe * (i % 2 ? 1 : -0.6); });
    var mkk = Math.max(-0.2, mandK);
    ud.mands.forEach(function (m) { m.g.rotation.y = PI + m.s * lerp(m.rest, m.open, mkk); });
    var nA = ud.abd.length;
    ud.abd.forEach(function (j, i) { j.rotation.x = ud.abdRest[i] + abdLift * (0.4 + 0.6 * i / nA) / Math.max(1, nA / 4) + 0.02 * Math.sin(t * 1.3 - i * 0.6) * (dead ? 0 : 1); });
    ud.forceps.forEach(function (f) { f.g.rotation.y = -f.s * lerp(f.rest, f.open, fk); f.g.rotation.x = f.out + fLift; });

    // the floor guard (Laurent 2026-11-27: the tusks "not below the ground when it moves"): lift the head until every mouth part's tip clears the floor
    if (!dead) floorGuard(model, ud, (An.floor || 0.012) + sp.mand.r * 1.6); // the guard points are the blades' centre lines: add the blade's thickness
    // the legs: feet on the ground where the gait puts them, solved hip to knee to foot
    b.updateMatrix(); INV.copy(b.matrix).invert();
    var shv = An.shiver, shLeg = Math.floor(hash(Math.floor(t / shv.every) + 0.7) * 6), shK = burst(t, shv.every, shv.burst, 0.7) * Math.sin(t * PI * 2 * shv.hz) * shv.amp * (enr ? An.enraged.twitch : 1);
    ud.legs.forEach(function (lg, n) {
      if (dead) { // curled in over the belly, one last kick
        var c = sm(k * (D.roll + D.curl + 1.5) / (D.roll + D.curl)), tw = k * (D.roll + D.curl + 1.5) > D.twitchAt && n === 3 ? Math.sin(PI * cl((k * (D.roll + D.curl + 1.5) - D.twitchAt) / 0.35)) : 0;
        lg.hip.rotation.y = Math.atan2(-lg.foot[0] + lg.hipPos.x, -(lg.foot[1] - lg.hipPos.z)); lg.hip.rotation.x = lerp(0.5, -0.5, c) + 0.6 * tw; lg.knee.rotation.x = lerp(-1.6, -2.5, c) + 0.8 * tw;
        return;
      }
      var p = st.ph + offs[n], u = p - Math.floor(p), fx = lg.foot[0], fz = lg.foot[1], fy = 0, str = stride;
      if (u < stance) fz += str * (0.5 - u / stance) * mk;
      else { var w = (u - stance) / (1 - stance); fz += str * (-0.5 + w) * mk; fy = An.lift * Math.sin(PI * w) * mk; }
      if (lg.i === 0) { fy += frontLift; fz += frontReach; }
      if (dig && lg.i === 0) { var dg = (t * 4 + (lg.s > 0 ? 0.5 : 0)) % 1; fy = Math.max(fy, (0.04 + 0.1 * Math.sin(PI * dg)) * dig); fz += (0.14 - 0.16 * dg) * dig; fx *= 1 - 0.35 * dig; }
      if (curl && lg.i > 0) { fx *= 1 - 0.5 * curl; fy = Math.max(fy, 0.08 * curl); }
      V.set(fx, fy, fz).applyMatrix4(INV);
      var dx = V.x - lg.hipPos.x, dy = V.y - lg.hipPos.y, dz = V.z - lg.hipPos.z, h = Math.sqrt(dx * dx + dz * dz);
      var L1 = lg.L1, L2 = lg.L2, d = Math.max(Math.abs(L1 - L2) + 1e-3, Math.min((L1 + L2) * 0.999, Math.sqrt(h * h + dy * dy)));
      var a0 = Math.atan2(dy, h), bb = Math.acos(cl((L1 * L1 + d * d - L2 * L2) / (2 * L1 * d))), cc = Math.acos(Math.max(-1, Math.min(1, (L1 * L1 + L2 * L2 - d * d) / (2 * L1 * L2))));
      lg.hip.rotation.y = Math.atan2(-dx, -dz); lg.hip.rotation.x = a0 + bb; lg.knee.rotation.x = -(PI - cc) + (n === shLeg ? shK : 0);
    });
  }

  var W = null, MI = null;
  function lowest(model, ud) {
    var lo = 1e9; (ud.low || []).forEach(function (o) { o.getWorldPosition(W); W.applyMatrix4(MI); if (W.y < lo) lo = W.y; }); return lo;
  }
  function floorGuard(model, ud, clear) {
    if (!W) { W = new THREE.Vector3(); MI = new THREE.Matrix4(); }
    for (var i = 0; i < 5; i++) {
      model.updateMatrixWorld(true); MI.copy(model.matrixWorld).invert();
      var lo = lowest(model, ud); if (lo >= clear) return;
      var lift = Math.min(0.5, (clear - lo) / 0.2 + 0.015), hd = ud.neck ? [ud.neck, ud.head] : [ud.head];
      hd.forEach(function (g) { g.rotation.x -= lift / hd.length; });
    }
  }

  // the placeholder attack per look: windup (crouch, weapon open), strike (lunge, weapon shut), hold, back (R1797: the real attack is open)
  function attack(ud, sp, k, An, set) {
    var T = An.attack, tot = T.windup + T.strike + T.hold + T.back, u = k * tot, w = sm(u / T.windup), s = sm((u - T.windup) / T.strike), h = u - T.windup - T.strike - T.hold, b = sm(h / T.back);
    var on = s * (1 - b), lunge = T.lunge / (ud.length || CONFIG.stalkers.length), o = { y: 1, pitch: 0, bz: 0, head: 0, mand: 0.1, fk: 0.2, fLift: 0, abd: 0, reach: 0, lift: 0, flare: 0.15 * w * (1 - b) };
    o.bz = -0.03 * w * (1 - s) + lunge * on; o.y = 1 - 0.15 * w * (1 - s) - 0.05 * on;
    if ((ud.hk || ud.look) === 'A') { // the forceps come down over its head and shut on you
      o.abd = 0.3 * w * (1 - s) - 0.55 * on; o.fk = w * (1 - s) + 0.05; o.fLift = 0.2 * w * (1 - s) - 0.3 * on; o.mand = 0.5 * w; o.pitch = 0.06 * on;
    } else if ((ud.hk || ud.look) === 'B') { // head drops low, then the tusks rip up through you; the forelegs reach
      o.head = 0.25 * w * (1 - s) - 0.75 * on; o.mand = w * (1 - s) + 0.15 * on; o.pitch = 0.08 * w * (1 - s) - 0.18 * on; o.reach = 0.07 * w; o.lift = 0.1 * w * (1 - s) + 0.04 * on; o.fk = 0.4;
    } else { // C: the jaws open as wide as your waist and close
      o.mand = w * (1 - s) * 1.05 - 0.05 * on; o.head = -0.1 * w * (1 - s); o.pitch = -0.08 * w * (1 - s) + 0.03 * on; o.fk = 0.5 * w;
    }
    set(o);
  }
  return { pose: pose };
})();
