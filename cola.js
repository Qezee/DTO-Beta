// Epsis Cola in first person (2026-11-21, Laurent): the can in the right hand, the left hand lifting the tab, the drink, the toss,
// and the tossed cans in the world. Rules: rules/cola.js; numbers: CONFIG.cola; the can and logo: models/cola-can.js.
// Cola.init(camera, scene) once. start(id) when a can is taken in hand; begin() on Fire; step(dt) -> rule events; interrupt() ->
// 'keep' | 'toss' | 'none'; stop() when the can goes back or away; update(dt, ctx) every frame -> landing events [{ x, y, z, v }]
// (ctx: { floorY, cast(o, d, dist) -> hit distance }); shake() -> { pitch, roll } for the head tipping back and the swallows.
// Draws in the weapon pass (CONFIG.weaponModels.layer) like HeldView and Smoking.
var Cola = (function () {
  'use strict';
  var camera = null, scene = null, layer = 1, rig = null, can = null, hand = null, left = null, st = null, t = 0, tilt = 0, nod = 0;
  var arms = null, armBox = null; // the upper-arm sleeves (Hands.upperArm), in a group on the camera that is never turned
  var thrown = [], V3 = null, Q1 = null, E1 = null;
  function C() { return CONFIG.cola; }
  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
  function ease(x) { x = clamp(x, 0, 1); return x * x * x * (x * (x * 6 - 15) + 10); }
  function onLayer(g) { g.traverse(function (o) { o.layers.set(layer); if (o.isMesh) o.frustumCulled = false; }); }

  // ---- The rig: the can (its middle at the rig's origin, logo to +z), the right hand round it, the left hand for the tab ----
  function gripRight(h, R, H) {
    var gy = H * CONFIG.cola.view.gripY, hx = R, hf = R; // round the can; gripY (share of the height above the middle) is where the hand's top sits, from behind: the logo (+z) stays in view, the thumb at its right edge
    Hands.grip(h, {
      grip: { top: [0, gy + 0.004, 0], down: [0, -1, 0], hx: hx, hf: hf, r: R * 0.95 },
      rows: [-0.002, -0.019, -0.036, -0.051].map(function (d) { return gy + d; }), side: 'right', knuckleBack: hf * 2 + 0.008, palm: [-0.7, 0, 0.7],
      thumb: [[hx * 0.6, gy - 0.025, hf * 0.9], [hx * 0.2, gy - 0.005, hf * 1.1], [-hx * 0.3, gy + 0.008, hf * 1.05]], thumbUp: [0, 1, 0],
      elbow: [0.14, gy - 0.12, 0.34]
    });
  }
  function makeLeft() {
    var h = Hands.make('left'), P = h.userData.parts || {};
    // a loose fist, the index half out and hooked (it goes under the ring), the thumb along the index
    var curl = { f0: [-0.35, -1.0, -0.8], f1: [-1.3, -1.4, -0.9], f2: [-1.35, -1.4, -0.9], f3: [-1.35, -1.35, -0.9] };
    for (var i = 0; i < 4; i++) for (var j = 0; j < 3; j++) { var pv = P['f' + i + '_' + j]; if (pv) pv.rotation.x = curl['f' + i][j]; }
    if (P.th0) P.th0.rotation.set(-0.5, -0.5, 0); if (P.th1) P.th1.rotation.x = -0.5;
    if (P.arm) P.arm.rotation.set(0, 0, 0); // 2026-11-21 (Laurent: the hand looked broken): the forearm runs straight back from the wrist; the hand is turned each frame so that line points at the shoulder (orientLeft)
    var g = new THREE.Group(); g.add(h); g.userData.hand = h;
    return g;
  }
  function build(id) {
    if (rig) { camera.remove(rig); camera.remove(armBox); }
    rig = new THREE.Group(); rig.visible = false;
    var sz = ColaCan.size;
    can = ColaCan.build(id); can.position.y = -sz.h / 2; rig.add(can);
    hand = Hands.make('right'); rig.add(hand); gripRight(hand, sz.r, sz.h);
    left = makeLeft(); left.visible = false; rig.add(left);
    armBox = new THREE.Group(); armBox.visible = false;
    arms = [Hands.upperArm(hand, armBox), Hands.upperArm(left.userData.hand, armBox)];
    onLayer(rig); onLayer(armBox); camera.add(rig); camera.add(armBox);
    rig.userData.id = id; rig.userData.style = can.userData.style;
  }
  function init(cam, sc) { camera = cam; scene = sc; layer = CONFIG.weaponModels.layer; V3 = new THREE.Vector3(); Q1 = new THREE.Quaternion(); E1 = new THREE.Euler(); }
  function reset() { st = null; tilt = 0; nod = 0; if (rig) { rig.visible = false; armBox.visible = false; } thrown.forEach(function (c) { scene.remove(c.g); }); thrown = []; }

  // ---- The player's can ----
  function start(id) {
    st = ColaRules.create(C(), id); t = 0;
    if (!rig || rig.userData.id !== id || rig.userData.style !== (C().open === 'B' ? 'B' : 'A')) build(id);
    can.userData.hole.visible = can.userData.style === 'B'; if (can.userData.twist) can.userData.twist.rotation.y = 0; can.userData.tab.rotation.x = 0; can.visible = true; left.visible = false;
    var p = C().view.hold; place(p, p, 0); follow(0, true, false, 0); rig.position.y -= 0.25; // it comes up from below
    rig.visible = true;
    return st;
  }
  function stop() { st = null; if (rig) { rig.visible = false; armBox.visible = false; } }
  function begin() { return ColaRules.begin(st); }
  function interrupt() { return ColaRules.interrupt(st); }
  function step(dt) {
    if (!st) return [];
    var ev = ColaRules.step(st, C(), dt);
    ev.forEach(function (e) {
      if (e.type === 'pop') { can.userData.hole.visible = true; nod = 0.7; }
      if (e.type === 'release') toss();
      if (e.type === 'gulp') nod = 1;
      if (e.type === 'drinkStart') nod = 1.2; // the can arrives at the lips: the head dips a touch under its weight
    });
    return ev;
  }

  // poses { pos, rot }: the target is a blend of a and b by k
  var tp = null, tq = null, qa = null, qb = null;
  function quat(p, out) { return out.setFromEuler(E1.set(p.rot[0], p.rot[1], p.rot[2])); }
  function place(a, b, k) {
    tp = tp || new THREE.Vector3(); tq = tq || new THREE.Quaternion(); qa = qa || new THREE.Quaternion(); qb = qb || new THREE.Quaternion();
    tp.set(a.pos[0] + (b.pos[0] - a.pos[0]) * k, a.pos[1] + (b.pos[1] - a.pos[1]) * k, a.pos[2] + (b.pos[2] - a.pos[2]) * k);
    quat(a, qa); quat(b, qb); tq.copy(qa).slerp(qb, k);
  }
  // 2026-11-21 (Laurent: "a beverage that has some weight"): a full can follows its target on a damped spring (it lags, overshoots a
  // little and settles) and the turn follows more slowly; the empty toss follows fast with no overshoot (CONFIG.cola.view.weight)
  var vel = null;
  function follow(rate, snap, spring, dt) {
    vel = vel || new THREE.Vector3();
    if (snap) { rig.position.copy(tp); rig.quaternion.copy(tq); vel.set(0, 0, 0); return; }
    if (spring) {
      var W = C().view.weight, h = Math.min(dt, 1 / 30), ci = Math.min(1, C().view.intensity.can), dmp = 2 * Math.sqrt(W.k) + (W.damp - 2 * Math.sqrt(W.k)) * ci; // can intensity 0 = critically damped (no overshoot)
      vel.addScaledVector(V3.copy(tp).sub(rig.position), W.k * h).multiplyScalar(Math.max(0, 1 - dmp * h));
      rig.position.addScaledVector(vel, h); rig.quaternion.slerp(tq, 1 - Math.exp(-W.turn * h));
      return;
    }
    vel.set(0, 0, 0); var k = 1 - Math.exp(-rate);
    rig.position.lerp(tp, k); rig.quaternion.slerp(tq, k);
  }
  // The left hand during the opening (2026-11-21, Laurent: "the hand is weird, like it was broken"): it comes in along the line of its
  // own forearm, from the lower left (the shoulder side) toward the ring, so the wrist stays straight; the index fingertip goes
  // under the ring, the hand lifts (the tab pops), then it slides back out along the same line. leftAt works out the stage (how
  // far back along the forearm line, how much lifted) and the tab; orientLeft places the hand once the rig has moved this frame.
  var lStage = null, tmpR = null, tmpF = null, tmpX = null, tmpU = null, tmpQ = null, tmpM = null, tmpB = null;
  function leftAt() {
    var Cc = C(), s = st.t / Cc.openTime, pop = Cc.popAt / Cc.openTime, B = can.userData.style === 'B';
    var reach = pop - (B ? 0.5 : 0.32), gone = pop + 0.3, back = null, lift = 0, k = 0, e;
    if (B) { // twist: it arrives at the rim, turns the cap until the slot is over the hole (the pop), then lets go and slides out
      var t0 = pop - 0.36;
      if (s < reach) back = null;
      else if (s < t0) back = 1 - ease((s - reach) / (t0 - reach));
      else if (s < pop) { back = 0; k = ease((s - t0) / (pop - t0)); }
      else if (s < gone) { e = ease((s - pop) / (gone - pop)); back = e; k = 1; }
      lStage = back === null ? null : { back: back, lift: 0, k: k };
      left.visible = !!lStage;
      can.userData.twist.rotation.y = can.userData.twistOpen * (s < t0 ? 0 : s < pop ? k : 1);
      return;
    }
    if (s < reach) back = null;
    else if (s < pop - 0.08) back = 1 - ease((s - reach) / (pop - 0.08 - reach));
    else if (s < pop) { back = 0; lift = ease((s - pop + 0.08) / 0.08); }
    else if (s < gone) { e = ease((s - pop) / (gone - pop)); back = e; lift = 1 - e; }
    lStage = back === null ? null : { back: back, lift: lift, k: 0 };
    left.visible = !!lStage;
    // the tab: lifted with the finger, then it settles back part way
    var V = Cc.view, tab = can.userData.tab;
    tab.rotation.x = s < pop - 0.08 ? 0 : s < pop ? V.tab * ease((s - pop + 0.08) / 0.08) : V.tab + (V.tabRest - V.tab) * ease((s - pop) / 0.25);
  }
  // B: the whole hand lies over the lid (palm on the cap, fingers cupping its far rim, the thumb round the near side) and turns with it
  function curlLeft(open, grip) { // 0 = hand open, 1 = gripping the cap
    var P = left.userData.hand.userData.parts, T = C().twist.fingers, i, j;
    for (i = 0; i < 4; i++) for (j = 0; j < 3; j++) { var pv = P['f' + i + '_' + j]; if (pv) pv.rotation.x = T.open[j] + (T.grip[j] - T.open[j]) * grip; }
    function th(n, a, b) { return T.thumbOpen[n] + (T.thumbGrip[n] - T.thumbOpen[n]) * grip; }
    if (P.th0) P.th0.rotation.set(th(0), th(1), 0);
    if (P.th1) P.th1.rotation.x = th(2);
    if (P.th2) P.th2.rotation.x = th(3);
  }
  function orientLeft() {
    if (!lStage || !left.visible) return;
    var L = C().left, A = CONFIG.weaponModels.arms, B = can.userData.style === 'B', TW = C().twist;
    tmpR = tmpR || new THREE.Vector3(); tmpF = tmpF || new THREE.Vector3(); tmpX = tmpX || new THREE.Vector3(); tmpU = tmpU || new THREE.Vector3();
    tmpQ = tmpQ || new THREE.Quaternion(); tmpM = tmpM || new THREE.Matrix4(); tmpB = tmpB || new THREE.Vector3();
    var inv = rig.quaternion.clone().invert(), roll, tilt;
    tmpU.set(0, 1, 0).applyQuaternion(rig.quaternion); // the can's up, in camera space
    if (B) {
      tmpR.set(0, TW.hand.lidY, 0).applyQuaternion(rig.quaternion).add(rig.position); // the middle of the cap, in camera space
      tmpF.fromArray(L.aim).sub(tmpR).normalize();
      tmpF.addScaledVector(tmpU, -tmpF.dot(tmpU)).normalize();                          // the forearm line flattened into the lid's plane
      tmpX.copy(tmpU).cross(tmpF).normalize();                                          // hand x (thumb side); y is the can's up (the back of the hand)
      tmpQ.setFromRotationMatrix(tmpM.makeBasis(tmpX, tmpU, tmpF));
      var yaw = new THREE.Quaternion().setFromAxisAngle(tmpU, (-0.5 + lStage.k) * TW.deg * Math.PI / 180 + TW.hand.yaw); // it turns with the cap
      tmpQ.premultiply(yaw);
      tmpF.set(0, 0, 1).applyQuaternion(tmpQ);                                          // the forearm direction after the turn
      tmpR.addScaledVector(tmpF, TW.hand.back + L.away * lStage.back).addScaledVector(tmpU, TW.hand.lift + TW.hand.hover * lStage.back);
      curlLeft(0, 1 - lStage.back);
    } else {
      tmpR.set(L.ring[0], L.ring[1], L.ring[2]).applyQuaternion(rig.quaternion).add(rig.position);
      tmpF.fromArray(L.aim).sub(tmpR).normalize();     // along the forearm, from the ring toward L.aim (out of view, low left, so the arm lies across the screen)
      // basis: z = forearm (back from the wrist), x from the world up, y the back of the hand; then rolled round the forearm
      tmpX.set(0, 1, 0).cross(tmpF).normalize(); tmpB.copy(tmpF).cross(tmpX);
      tmpQ.setFromRotationMatrix(tmpM.makeBasis(tmpX, tmpB, tmpF));
      roll = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 0, 1), L.roll);
      tilt = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), L.lift[1] * lStage.lift); // fingers rise a little as it lifts
      tmpQ.multiply(roll).multiply(tilt);
      tmpX.set(1, 0, 0).applyQuaternion(tmpQ); // the hand's x (thumb side) in camera space
      // the wrist: the fingertip at the ring, minus the reach along the fingers (the index sits xoff to the thumb side), plus the way back
      tmpR.addScaledVector(tmpF, L.reach + L.away * lStage.back).addScaledVector(tmpX, -L.xoff).addScaledVector(tmpU, L.lift[0] * lStage.lift);
    }
    left.position.copy(tmpR).sub(rig.position).applyQuaternion(inv);
    left.quaternion.copy(inv).multiply(tmpQ);
  }
  function lerp3(a, b, k) { return [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k]; }

  function update(dt, ctx) {
    t += dt;
    var landed = stepThrown(dt, ctx || {});
    nod = Math.max(0, nod - dt * 4);
    var wantTilt = 0;
    if (!st || !rig) { tilt += (0 - tilt) * Math.min(1, dt * 6); return landed; }
    var V = C().view, Cc = C(), s = st, M = V.smooth, rate = M.hand;
    if (s.state === 'held') { place(V.hold, V.hold, 0); tp.y += Math.sin(t * 1.7) * V.idleBob; left.visible = false; }
    else if (s.state === 'open') {
      var k = s.t / Cc.openTime;
      if (k < 0.8) place(V.hold, V.open, ease(k / 0.25)); else place(V.open, V.mouth, ease((k - 0.8) / 0.2));
      leftAt();
    } else if (s.state === 'drink') {
      // sips: the can tips up to the lips on each swallow and dips a little between (sip = 1 at each gulp), the head follows
      var Sp = V.sip, sip = s.t < Cc.gulpFirst ? 1 : 0.5 + 0.5 * Math.cos(2 * Math.PI * (s.t - Cc.gulpFirst) / Cc.gulpEvery);
      place(V.mouthDip, V.mouth, ease(Math.min(1, s.t / 0.3)) * (1 - Sp.dip * V.intensity.can * (1 - sip))); left.visible = false;
      wantTilt = V.headTilt * ease(s.t / 0.35) * (1 - Sp.head * V.intensity.cam * (1 - sip));
    } else if (s.state === 'toss') {
      var f = s.t / Cc.tossTime, rel = Cc.tossRelease; left.visible = false;
      if (f < rel * 0.8) place(s.cut ? V.hold : V.mouth, V.cock, ease(f / (rel * 0.8)));
      else place(V.cock, V.toss, ease((f - rel * 0.8) / (1 - rel * 0.8)));
      rate = M.toss; can.visible = !s.released;
      if (s.released) { tp.y -= 0.3 * ease((f - rel) / (1 - rel)); }
    } else if (s.state === 'done') { rig.visible = false; }
    follow(rate * dt, false, s.state !== 'toss', dt);
    if (s.state === 'open') orientLeft();
    rig.visible = s.state !== 'done' && !(ctx && ctx.hide); // ctx.hide (2026-11-29): a pull-up, both hands on the ledge (no third arm)
    armBox.visible = rig.visible; left.userData.hand.visible = left.visible;
    if (rig.visible) { rig.updateMatrixWorld(true); Hands.updateArms(arms, camera, 1); }
    tilt += (wantTilt - tilt) * Math.min(1, dt * 5);
    return landed;
  }
  function shake() { var ci = C().view.intensity.cam; return { pitch: tilt + nod * C().view.gulpBob * ci * (tilt > 0.05 || (st && st.state === 'drink') ? 1 : 0), roll: tilt * 0.12 * Math.sin(t * 1.3) * ci }; }

  // ---- Tossed cans ----
  function toss() {
    var g = ColaCan.build(st.kind); g.userData.hole.visible = true; g.userData.tab.rotation.x = C().view.tabRest; if (g.userData.twist) g.userData.twist.rotation.y = g.userData.twistOpen;
    scene.add(g);
    // the rig's can: its middle is at the rig's origin; the thrown one's origin is its bottom, so place by the can mesh
    can.updateWorldMatrix(true, false); can.getWorldPosition(g.position); can.getWorldQuaternion(g.quaternion);
    var K = C().can; camera.getWorldDirection(V3);
    var fx = V3.x, fz = V3.z, l = Math.hypot(fx, fz) || 1; fx /= l; fz /= l;
    var rx = -fz, rz = fx; // the view's right
    var c = { g: g, vx: fx * K.speed + rx * K.side, vy: K.up + V3.y * K.speed * 0.5, vz: fz * K.speed + rz * K.side, wx: K.spin * (0.6 + Math.random() * 0.6), wz: K.spin * (Math.random() - 0.5), t: 0, hits: 0, rest: false, rolling: false };
    thrown.push(c);
    while (thrown.length > 8) { scene.remove(thrown[0].g); thrown.shift(); }
  }
  // Gravity, bounces on the floor (ctx.floorY), stopped by walls (ctx.cast), then it lies on its side and rolls to a stop
  function stepThrown(dt, ctx) {
    var out = [], K = C().can, fy = ctx.floorY != null ? ctx.floorY : 0, R = ColaCan.size.r;
    for (var i = thrown.length - 1; i >= 0; i--) {
      var c = thrown[i], g = c.g; c.t += dt;
      if (c.rest) { if (c.t > K.stay) { scene.remove(g); thrown.splice(i, 1); } continue; }
      var dx = c.vx * dt, dz = c.vz * dt, hl = Math.hypot(dx, dz);
      if (hl > 1e-5 && ctx.cast) {
        var o = { x: g.position.x, y: Math.max(g.position.y, fy + 0.05), z: g.position.z }, d = ctx.cast(o, { x: dx / hl, y: 0, z: dz / hl }, hl + R);
        if (d < hl + R) { c.vx *= -0.3; c.vz *= -0.3; dx = 0; dz = 0; if (!c.rolling) out.push({ x: o.x, y: o.y, z: o.z, v: 0.5 }); }
      }
      g.position.x += dx; g.position.z += dz;
      if (!c.rolling) {
        c.vy -= 9.8 * dt; g.position.y += c.vy * dt;
        g.rotateX(c.wx * dt); g.rotateZ(c.wz * dt);
        var low = fy + R * 0.8;
        if (g.position.y <= low && c.vy < 0) {
          g.position.y = low; c.hits++;
          if (c.hits === 1) out.push({ x: g.position.x, y: g.position.y, z: g.position.z, v: 1 });
          c.vy = -c.vy * K.bounce; c.vx *= 0.6; c.vz *= 0.6; c.wx *= 0.5;
          if (c.vy < 0.6 || c.hits >= 3) { // lie it on its side, across the way it is moving, and let it roll
            c.rolling = true; g.position.y = fy + R;
            var ax = new THREE.Vector3(0, 1, 0).applyQuaternion(g.quaternion); ax.y = 0; if (ax.lengthSq() < 1e-4) ax.set(1, 0, 0); ax.normalize();
            g.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), ax);
            g.position.addScaledVector(ax, -ColaCan.size.h / 2); // keep its middle where it was (the origin is the bottom)
            c.axis = ax;
            var sp = Math.hypot(c.vx, c.vz), across = Math.abs(c.vx * ax.z - c.vz * ax.x);
            c.vr = Math.min(sp, across + 0.3); var rl = Math.hypot(ax.z, ax.x) || 1; c.rdx = -ax.z / rl; c.rdz = ax.x / rl;
            if (c.vx * c.rdx + c.vz * c.rdz < 0) { c.rdx = -c.rdx; c.rdz = -c.rdz; }
            c.vx = c.rdx * c.vr; c.vz = c.rdz * c.vr;
          }
        }
      } else {
        c.vr = Math.max(0, c.vr - K.roll * dt); c.vx = c.rdx * c.vr; c.vz = c.rdz * c.vr;
        if (c.axis) { Q1.setFromAxisAngle(c.axis, -c.vr * dt / R); g.quaternion.premultiply(Q1); }
        if (c.vr <= 0) { c.rest = true; c.t = 0; }
      }
    }
    return out;
  }
  return { init: init, reset: reset, start: start, stop: stop, begin: begin, interrupt: interrupt, step: step, update: update, shake: shake,
    state: function () { return st; }, busy: function () { return ColaRules.busy(st); }, opened: function () { return !!(st && st.popped); },
    rig: function () { return rig; }, thrown: function () { return thrown; } };
})();
