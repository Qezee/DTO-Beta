// First-person gun motion (Animation skill, 2026-11-11). Numbers: CONFIG.anim.viewmodel.
//   Sway (every model gun): the gun trails the mouse turn, rolls into it, springs back with a small overshoot.
//   Firing (Round 48, every gun): Torch and Furnace shake and push back while the flame runs; the Coil trembles as it charges.
//   Recoil (Ballistic, then every gun in Round 48): each shot kicks the rig back into the hand, flips the muzzle up, random roll and side kick; spring return.
//   Reloads (Ballistic): the left hand leaves the gun, the old magazine drops away (Tarkov: it is thrown away), the hand
//   brings a fresh one up from below the screen and seats it; when the gun was empty it also racks the slide / charging
//   handle, inside the same reload time. The Bulkhead loads shell by shell into the loading port under the receiver.
//   Round 46: the same for Fuel and Plasma guns: kind 'mag' moves any part (power cell 'mag', fuel 'tank') along its
//   axis; kind 'break' (Flare Pistol) tips the barrel open, the spent flare pops out, a new one goes in, the hand shuts it.
//   2026-11-25: kind 'revolver' (P-9 magnum): a swing-out cylinder. The first round flicks the cylinder out to the left (muzzle
//   up), punches the ejector rod (the spent cases fall) and tips the gun back; every round then goes into an empty chamber;
//   the cylinder swings shut when the reload ends or is cut short.
// The rules (CombatRules) own the timing; this file only reads w.reloading and fits the motion to it.
//
// ViewAnim.setup(view, id, gun, handL, gripSpec)  once, from Weapons.buildModelView, while the rig is at the origin
// ViewAnim.start(view, empty)                     a reload started (empty = the magazine was empty)
// ViewAnim.kick(view)                             a shot (Ballistic recoil)
// ViewAnim.reset(view)                            weapon switched: drop any reload motion at once
// ViewAnim.update(view, w, cfg, dt, look)         after animateModel; returns { pos: [x,y,z], rot: [pitch,yaw,roll] } for the view
//   look also carries (2026-11-12) sprintK (0..1 blend), runPhase (player bob phase) and bashU (gun-butt swing share 0..1, or -1)
// ViewAnim.jolt(view, 'flesh' | 'hard')            the gun-butt strike landed (sink, or rebound off a wall, and a tremble)
// ViewAnim.sprintPose(id, k, ph), bashPose(id, u)  the offsets alone (box guns without a model use them too)
// ViewAnim.dropHand(view, camera, w)             off-hand Shiv: the left hand lets go and drops out of view (src/anim/offhand-shiv.js)
// Events: 'magOut', 'magIn', 'rack', 'shellIn', 'open', 'close' (revolver also 'eject', 'twist', 'roundIn' = a round starts into its chamber, 'shut'); ViewAnim.onEvent(fn) hears them; ViewAnim.events() lists the last ones.
var ViewAnim = (function () {
  var V3 = THREE.Vector3, Q = THREE.Quaternion;
  var PALM_C = new V3(0, -0.0135, -0.045); // palm centre in the hand's own space (Hands: palm faces -y, fingers -z)
  var log = [], clock = 0, freeze = null;

  function C() { return CONFIG.anim.viewmodel; }
  function smooth(t) { t = t < 0 ? 0 : t > 1 ? 1 : t; return t * t * (3 - 2 * t); }
  function seg(u, a, b) { return b > a ? smooth((u - a) / (b - a)) : (u >= b ? 1 : 0); }
  function V(a) { return new V3(a[0], a[1], a[2]); }
  function clamp(x, m) { return x > m ? m : x < -m ? -m : x; }

  // Hand rotation in gun space: fingers along f, palm facing p
  function handQuat(f, p) {
    var Y = p.clone().negate().normalize(), Z = f.clone().negate();
    Z.addScaledVector(Y, -Z.dot(Y)).normalize();
    var X = new V3().crossVectors(Y, Z).normalize();
    return new Q().setFromRotationMatrix(new THREE.Matrix4().makeBasis(X, Y, Z));
  }
  // Wrist position that puts the palm centre at c
  function wristFor(c, q) { return c.clone().sub(PALM_C.clone().applyQuaternion(q)); }
  function pose(pos, q, curl) { return { pos: pos, q: q, curl: curl }; }
  function mix(a, b, t) { return pose(a.pos.clone().lerp(b.pos, t), a.q.clone().slerp(b.q, t), a.curl + (b.curl - a.curl) * t); }

  // Spring toward a target, sub-stepped so a slow frame stays stable
  function spring(s, x, v, target, k, c, dt) {
    var n = Math.max(1, Math.ceil(dt * 120)), h = dt / n;
    for (var i = 0; i < n; i++) { s[v] += (k * (target - s[x]) - c * s[v]) * h; s[x] += s[v] * h; }
  }
  var listener = null; // 2026-11-25: ViewAnim.onEvent(fn): fn(name, gunId) on every event (weapons.js plays the P-9's recorded cues)
  function emit(name, id) { log.push({ ev: name, t: +clock.toFixed(3) }); if (log.length > 50) log.shift(); if (listener) listener(name, id); }

  function setup(view, id, gun, hl, gs, hr) {
    var R = C().reload.guns[id] || null, P = gun.userData.parts, H = hl.userData.parts;
    var va = { id: id, R: R, sw: { x: 0, vx: 0, y: 0, vy: 0 }, rec: { z: 0, vz: 0, y: 0, vy: 0, p: 0, vp: 0, r: 0, vr: 0, w: 0, vw: 0 },
      env: 0, active: false, empty: false, u: 0, lastU: 0, cycles: 0, endPump: false,
      hl: hl, restPos: hl.position.clone(), restQ: hl.quaternion.clone(), cur: null,
      joints: [], elbow: gs && gs.left && gs.left.elbow ? V(gs.left.elbow) : null, armRest: H.arm ? H.arm.quaternion.clone() : null };
    var curl = C().reload.curl;
    Object.keys(H).forEach(function (n) {
      var m = /^f(\d)_(\d)$/.exec(n), t = /^th(\d)$/.exec(n);
      if (m) va.joints.push({ o: H[n], rest: H[n].quaternion.clone(), curl: new Q().setFromEuler(new THREE.Euler(curl[+m[2]], 0, 0)) });
      else if (t) va.joints.push({ o: H[n], rest: H[n].quaternion.clone(), curl: new Q().setFromEuler(new THREE.Euler(-0.35, -0.3, 0)) });
    });
    va.cur = pose(va.restPos.clone(), va.restQ.clone(), 0);
    va.part = R && R.kind !== 'shell' && R.kind !== 'break' && R.kind !== 'revolver' ? (R.part || 'mag') : null;
    if (va.part && P[va.part]) {
      va.axis = V(R.axis).normalize(); va.magRest = P[va.part].position.clone(); va.magRestQ = P[va.part].quaternion.clone();
      gun.updateMatrixWorld(true);
      var box = new THREE.Box3().setFromObject(P[va.part]), len = 0;
      [box.min.x, box.max.x].forEach(function (x) { [box.min.y, box.max.y].forEach(function (y) { [box.min.z, box.max.z].forEach(function (z) {
        len = Math.max(len, new V3(x, y, z).sub(va.magRest).dot(va.axis));
      }); }); });
      va.magLen = len;
      va.carryQ = handQuat(new V3(0.5, 0, -1), va.axis.clone().negate()); // palm under the magazine's base, fingers forward
      va.rackQ = handQuat(V(R.rackFingers || [1, -0.6, 0]), new V3(0, -1, 0)); // overhand on the slide
    }
    if (R && R.kind === 'break' && P.barrel && P.round) {
      va.hinge = P.barrel.position.clone(); va.roundRest = P.round.position.clone();
      va.carryQ = handQuat(new V3(0.5, 0, -1), new V3(0, 1, 0));   // the flare on the fingers, palm up
      va.pressQ = handQuat(new V3(0.1, 0, -1), new V3(0, 1, 0));   // palm up under the barrel to lift it shut
    }
    if (R && R.kind === 'shell' && P.shell) {
      va.shellRest = P.shell.position.clone(); va.port = V(R.port);
      va.carryQ = handQuat(new V3(0.5, 0, -1), new V3(0, 1, 0)); // palm up, the shell on the fingers
    }
    if (R && R.kind === 'revolver' && P.shell && P.crane && P.rod && P.cylinder && P.case0) { // 2026-11-25: the P-9's swing-out reload
      va.rv = { rod: P.rod.position.clone(), ch: gun.userData.chambers, open: 0, gun: gun, caseless: 0, flickT: -1, empties: [], spent: 0, poseK: 0,
        rodQ: handQuat(V(R.hand.rodFingers), V(R.hand.rodPalm)), carryQ: handQuat(V(R.hand.carryFingers), V(R.hand.carryPalm)) };
    }
    if (hr && gs && gs.right) { // 2026-11-21: the right hand's grip pose, for guns whose right hand moves (a bolt action)
      va.hr = hr; va.hrRest = hr.position.clone(); va.hrRestQ = hr.quaternion.clone(); va.hrArm = hr.userData.parts.arm.quaternion.clone();
      va.hrElbow = V(gs.right.elbow || [0.16, -0.17, 0.32]); va.hrMoved = false;
    }
    view.userData.va = va;
  }

  // 2026-11-21: the left hand's grip, kept so a Foregrip can move the hand and a taken-off one put it back (Hands.grip is run once, at the build)
  function snapGrip(view, elbow) {
    var va = view.userData.va; if (!va) return null;
    var H = va.hl.userData.parts;
    return { pos: va.hl.position.clone(), q: va.hl.quaternion.clone(), joints: va.joints.map(function (j) { return j.o.quaternion.clone(); }),
      arm: H.arm ? H.arm.quaternion.clone() : null, elbow: elbow ? V(elbow) : null };
  }
  function useGrip(view, snap) {
    var va = view.userData.va; if (!va || !snap) return;
    var hl = va.hl, H = hl.userData.parts;
    hl.position.copy(snap.pos); hl.quaternion.copy(snap.q);
    va.joints.forEach(function (j, i) { j.o.quaternion.copy(snap.joints[i]); j.rest = snap.joints[i].clone(); });
    if (H.arm && snap.arm) H.arm.quaternion.copy(snap.arm);
    va.armRest = snap.arm ? snap.arm.clone() : null; va.restPos = snap.pos.clone(); va.restQ = snap.q.clone(); va.elbow = snap.elbow;
    va.cur = pose(va.restPos.clone(), va.restQ.clone(), 0);
    view.userData.handLZ = hl.position.z;
  }

  function start(view, empty) {
    var va = view.userData.va; if (!va || !va.R) return;
    if (!va.active) { va.cycles = 0; va.empty = !!empty; va.endPump = false; }
    va.active = true; va.lastU = -1; // below 0 so an event at u = 0 (the Flare's 'open') still fires
  }
  function reset(view) {
    view.userData.drawT = 0; // 2026-11-28: the gun was just drawn (the Furnace's pilot lights up, weapons.js animateModel)
    var va = view.userData.va; if (!va) return;
    va.fOn = false; va.fRamp = 0;
    va.active = false; va.env = 0; va.cur = pose(va.restPos.clone(), va.restQ.clone(), 0);
    va.sw = { x: 0, vx: 0, y: 0, vy: 0 }; va.as = null; va.rec = { z: 0, vz: 0, y: 0, vy: 0, p: 0, vp: 0, r: 0, vr: 0, w: 0, vw: 0 };
  }
  // 2026-11-28 (Laurent: the Furnace's animations worthy of its epic status; numbers CONFIG.anim.furnace). Called each frame
  // from the recoil step with the recoil springs r: the frame the flame lights gives the springs a hard shove (back, muzzle
  // up, a roll); while it burns a low rumble builds (an offset returned, not a spring, so it never drifts) and the push grows
  // with the heat; the frame it stops the gun sinks forward and dips. Returns { push, p, w, r, y }.
  function furnaceMotion(va, ud, r, K, dt) {
    var F = CONFIG.anim.furnace; if (!F) return null;
    var on = !!ud.streaming, imp = Math.sqrt(K.stiffness) * 2.1, sgn = Math.random() < 0.5 ? -1 : 1;
    if (on && !va.fOn) { r.vz += F.surge.back * imp; r.vp += F.surge.pitch * imp; r.vr += sgn * F.surge.roll * imp; emit('ignite', va.id); }
    if (!on && va.fOn) { r.vz -= F.release.forward * imp; r.vp += F.release.pitch * imp; emit('flameOut', va.id); }
    va.fOn = on;
    var R = F.rumble, want = on ? 1 : 0;
    va.fRamp = (va.fRamp || 0) + Math.max(-dt * 3 / R.ramp, Math.min(dt / R.ramp, want - (va.fRamp || 0)));
    va.fPh = ((va.fPh || 0) + dt * R.freq * Math.PI * 2) % (Math.PI * 200);
    var k = va.fRamp * va.fRamp * (3 - 2 * va.fRamp), ph = va.fPh;
    return {
      push: on ? R.pressure * (ud.heat || 0) : 0,
      p: k * R.pitch * Math.sin(ph * 1.0 + 0.3), w: k * R.yaw * Math.sin(ph * 0.73 + 1.1),
      r: k * R.roll * Math.sin(ph * 0.61 + 2.0), y: k * R.lift * Math.sin(ph * 1.9)
    };
  }

  function kick(view, scale) {
    var va = view.userData.va, K = va && C().recoil[va.id]; if (!K) return;
    var w = Math.sqrt(K.stiffness) * 2.1 * (scale || 1), rnd = function (a) { return a * (0.5 + Math.random() * 0.5) * (Math.random() < 0.5 ? -1 : 1); };
    va.rec.vz += K.back * w; va.rec.vy += K.up * w; va.rec.vp += K.pitch * (0.85 + Math.random() * 0.3) * w;
    va.rec.vr += rnd(K.roll) * w; va.rec.vw += rnd(K.yaw) * w;
  }

  // The left hand's pose at reload progress u (gun space). Also places the magazine / shell and the slide.
  function magReload(va, P, u, dur, slideBack) {
    var R = va.R, rackIt = va.empty && R.empty && R.rack, T = rackIt ? R.empty : R.times, RC = C().reload, arc = R.arc === undefined ? 0.04 : R.arc;
    var rest = pose(va.restPos.clone(), va.restQ.clone(), 0);
    var pouchMag = va.magRest.clone().add(V(R.pouch)), entry = va.magRest.clone().addScaledVector(va.axis, va.magLen * 0.8);
    var mag = P[va.part], carry = function (m) { return pose(wristFor(m.clone().addScaledVector(va.axis, va.magLen + 0.01), va.carryQ), va.carryQ.clone(), 1); };
    var hand;
    mag.quaternion.copy(va.magRestQ); mag.visible = true;
    // handOut: the hand takes the old part off itself (a bottle or tank) and carries it away below the screen,
    // where it is swapped for the new one; otherwise the old part drops out and falls
    if (R.handOut) {
      var lift = T.out + (T.fetch - T.out) * 0.35;
      if (u < T.out) { mag.position.copy(va.magRest); hand = mix(rest, carry(va.magRest), seg(u, 0.0, T.out)); }
      else if (u < lift) { mag.position.copy(va.magRest).lerp(entry, seg(u, T.out, lift)); hand = carry(mag.position); }
      else if (u < T.fetch) { var so = seg(u, lift, T.fetch); mag.position.copy(entry).lerp(pouchMag, so); mag.position.x -= arc * Math.sin(Math.PI * so); hand = carry(mag.position); }
    }
    // Magazine
    if (R.handOut && u < T.fetch) { /* placed above */ }
    else if (u < T.out) mag.position.copy(va.magRest);
    else if (u < T.fetch) { // the old one drops out of the well and falls away
      var t = (u - T.out) * dur;
      mag.position.copy(va.magRest).addScaledVector(va.axis, RC.dropSpeed * t); mag.position.y -= 0.5 * RC.gravity * t * t;
      mag.rotateX(-t * 2.5); mag.visible = t < 0.45;
    } else if (u < T.entry) { // the new one comes up from the pouch, on a slight outward arc
      var s = seg(u, T.fetch, T.entry);
      mag.position.copy(pouchMag).lerp(entry, s); mag.position.x -= arc * Math.sin(Math.PI * s);
      mag.rotateX(-0.5 * (1 - s));
    } else if (u < T.seat) mag.position.copy(entry).lerp(va.magRest, seg(u, T.entry, T.seat));
    else mag.position.copy(va.magRest);
    // Hand
    if (u < T.fetch) { if (!R.handOut) hand = mix(rest, carry(pouchMag), seg(u, 0.0, T.fetch)); }
    else if (u < T.seat) hand = carry(mag.position);
    else if (!rackIt) hand = mix(carry(va.magRest), rest, seg(u, T.seat + 0.04, T.home));
    else {
      var rack0 = V(R.rack), grabbed = pose(wristFor(rack0, va.rackQ), va.rackQ.clone(), 1);
      var locked = R.slideLock ? slideBack : 0, pulled = seg(u, T.grab, T.pull) * (R.pull - locked);
      var atPull = pose(grabbed.pos.clone().add(new V3(0, 0, R.pull - locked)), va.rackQ.clone(), 1);
      if (u < T.grab) hand = mix(carry(va.magRest), grabbed, seg(u, T.seat + 0.03, T.grab));
      else if (u < T.release) hand = pose(grabbed.pos.clone().add(new V3(0, 0, pulled)), va.rackQ.clone(), 1);
      else hand = mix(atPull, rest, seg(u, T.release + 0.02, T.home));
      if (P.slide) {
        if (u < T.release) P.slide.position.z = locked + pulled;
        else P.slide.position.z = (locked + (R.pull - locked)) * (1 - seg(u, T.release, T.release + 0.025)); // snaps home
      }
    }
    if (R.slideLock && rackIt && P.slide && u < T.grab) P.slide.position.z = slideBack; // stays locked back until racked
    // Events
    [['magOut', T.out], ['magIn', T.seat], ['rack', rackIt ? T.release : 9]].forEach(function (e) { if (va.lastU < e[1] && u >= e[1]) emit(e[0]); });
    return hand;
  }
  // Flare Pistol (Round 47, Laurent: load from the top): the barrel folds down about its hinge in front of the grip
  // (muzzle down, rotation.x < 0), so the breech rises and faces up. The spent flare pops up out of it and falls away,
  // the hand brings a new one over the top and drops it in, then lifts the barrel shut from below.
  // The round pivot sits inside the barrel pivot (barrel space; +z runs out of the breech).
  function breakReload(va, P, u, dur) {
    var R = va.R, T = R.times, RC = C().reload, M = CONFIG.weaponModels.motion, arc = R.arc === undefined ? 0.04 : R.arc;
    var th = -seg(u, T.open[0], T.open[1]) * (1 - seg(u, T.close[0], T.close[1])) * M.breakTurn; // negative: muzzle down
    P.barrel.rotation.x = th;
    var rot = new Q().setFromAxisAngle(new V3(1, 0, 0), th), inv = rot.clone().invert();
    var toGun = function (l) { return l.clone().applyQuaternion(rot).add(va.hinge); };
    var toLocal = function (g) { return g.clone().sub(va.hinge).applyQuaternion(inv); };
    var r0 = va.roundRest, entryL = r0.clone().add(new V3(0, 0, R.entry || 0.08)), hoverL = r0.clone().add(new V3(0, 0, (R.entry || 0.08) + (R.hover || 0.06))), outG = new V3(0, 0, 1).applyQuaternion(rot);
    var rest = pose(va.restPos.clone(), va.restQ.clone(), 0), pouchG = va.hinge.clone().add(r0).add(V(R.pouch));
    // Held from above by its rim end, palm facing down the bore
    var pinchQ = handQuat(new V3(0.6, 0, -1), outG.clone().negate());
    var carry = function (g) { return pose(wristFor(g.clone().addScaledVector(outG, 0.022), pinchQ), pinchQ, 1); };
    var press = function () { return pose(wristFor(toGun(V(R.press)), va.pressQ), va.pressQ.clone(), 0.6); };
    var rd = P.round, hand, g;
    rd.visible = true; rd.rotation.set(0, 0, 0);
    if (u < T.out) rd.position.copy(r0);
    else if (u < T.fetch) { // pops out of the breech and falls away
      var t = (u - T.out) * dur;
      g = toGun(r0).addScaledVector(outG, 0.03 + RC.dropSpeed * t); g.y -= 0.5 * RC.gravity * t * t;
      rd.position.copy(toLocal(g)); rd.rotation.x = -t * 5; rd.visible = t < 0.45;
    } else if (u < T.entry) { // up from below, over the top of the open breech, then down into it
      var s = seg(u, T.fetch, T.entry), hover = toGun(hoverL);
      g = s < 0.75 ? pouchG.clone().lerp(hover, smooth(s / 0.75)) : hover.lerp(toGun(entryL), smooth((s - 0.75) / 0.25));
      g.x -= arc * Math.sin(Math.PI * Math.min(1, s / 0.75));
      rd.position.copy(toLocal(g));
    } else if (u < T.seat) rd.position.copy(entryL.clone().lerp(r0, seg(u, T.entry, T.seat)));
    else rd.position.copy(r0);
    if (u < T.fetch) hand = mix(rest, carry(pouchG), seg(u, 0.02, T.fetch));
    else if (u < T.seat) hand = carry(toGun(rd.position));
    else if (u < T.close[0]) hand = mix(carry(toGun(r0)), press(), seg(u, T.seat + 0.02, T.close[0]));
    else if (u < T.close[1]) hand = press();
    else hand = mix(press(), rest, seg(u, T.close[1] + 0.02, T.home));
    [['open', T.open[0]], ['magOut', T.out], ['magIn', T.seat], ['close', T.close[1]]].forEach(function (e) { if (va.lastU < e[1] && u >= e[1]) emit(e[0]); });
    return hand;
  }
  function shellReload(va, P, u) {
    var R = va.R, T = R.times;
    var below = va.port.clone().add(new V3(0, -0.05, 0)), pouch = va.port.clone().add(V(R.pouch));
    var carry = function (s) { return pose(wristFor(s.clone().add(new V3(0, -0.02, 0)), va.carryQ), va.carryQ.clone(), 1); };
    var sh = P.shell, hand;
    if (u < T.entry) { var s = seg(u, T.fetch, T.entry); sh.position.copy(pouch).lerp(below, s); sh.position.x -= 0.03 * Math.sin(Math.PI * s); }
    else sh.position.copy(below).lerp(va.port, seg(u, T.entry, T.seat));
    sh.visible = u < T.seat;
    if (u < T.seat) hand = carry(sh.position);
    else hand = mix(carry(va.port), pose(carry(pouch).pos, va.carryQ.clone(), 0.4), seg(u, T.seat, T.away));
    if (va.cycles === 0) { // the first shell: the hand leaves the pump
      var rest = pose(va.restPos.clone(), va.restQ.clone(), 0);
      hand = mix(rest, hand, seg(u, 0, 0.45));
    }
    if (va.lastU < T.seat && u >= T.seat) emit('shellIn', va.id); // the id: a gun's recorded round (the T-00B, 2026-12-03)
    return hand;
  }

  // 2026-11-25 (Laurent: "it should open more like this image"): the P-9 magnum's swing-out reload, one round per cycle (u 0..1
  // of shellTime; the rules' timing is unchanged). See CONFIG.anim.viewmodel.reload.guns.p9. update() swings the crane shut after.
  // rv.empties: the empty chambers, the one most out to the left first (loaded in that order); rv.spent: how many of them still
  // hold a spent case (all but those emptied by an earlier cut-short reload: rv.caseless).
  function revStart(va, w, cfg, ud) {
    var rv = va.rv, ch = rv.ch, R = va.R, n = Math.max(0, Math.min(ch.n, cfg.magSize - w.mag)), cyl = ud.cylA || 0, idx = [];
    for (var i = 0; i < ch.n; i++) idx.push(i);
    idx.sort(function (a, b) { return Math.cos(ch.first + a * Math.PI / 3 + cyl + R.craneTurn) - Math.cos(ch.first + b * Math.PI / 3 + cyl + R.craneTurn); });
    rv.empties = idx.slice(0, n); rv.spent = Math.max(0, n - Math.min(rv.caseless, n)); rv.loaded = []; rv.twist = false; rv.twistK = 0;
    revPick(va, ud, false);
  }
  // 2026-11-25 (Laurent: "after loading the 3 bullets ... another small wrist twist to rotate the opening to the 3 unloaded bullets"):
  // Chambers on the hand's side are those out to the left (outwardness, the cos of the chamber's angle, below R.twistAt). Among
  // them the rounds go in counter-clockwise as you look at the cylinder's back (Laurent, 2026-11-25: "always counter clockwise,
  // even after the wrist twist"): the one furthest clockwise first. When none is left on that side, this round starts with the
  // wrist twist and the thumb turns the cylinder half a turn (counter-clockwise too), bringing the rest round in the same order.
  function revPick(va, ud, mayTwist) {
    var rv = va.rv, ch = rv.ch, R = va.R, PI = Math.PI;
    var ang = function (i) { return ch.first + i * PI / 3 + (ud.cylA || 0) + R.craneTurn; };
    var d = function (i) { var x = ang(i) - PI; return Math.atan2(Math.sin(x), Math.cos(x)); }; // around the outermost spot, ccw positive
    var best = function (any) { var b; rv.empties.forEach(function (i) {
      if (rv.loaded.indexOf(i) >= 0 || (!any && Math.cos(ang(i)) > R.twistAt)) return;
      if (b === undefined || d(i) < d(b)) b = i; }); return b; };
    var b = best(false);
    rv.twist = false;
    if (b === undefined && best(true) !== undefined) {
      if (mayTwist) { ud.cylA = (ud.cylA || 0) + PI; rv.twist = true; }
      b = best(false); if (b === undefined) b = best(true);
    }
    rv.target = b;
  }
  function gunLocal(rv, obj, v) { return rv.gun.worldToLocal(obj.localToWorld(v)); }
  function revolverReload(va, P, u, dur, ud) {
    var R = va.R, H = R.hand, rv = va.rv, ch = rv.ch, RC = C().reload, first = va.cycles === 0, E = R.times.eject;
    var T = first ? R.times.first : rv.twist ? R.times.twist : R.times.next;
    // Cylinder: still, or (a twist round) turned half a turn by the thumb while the wrist rolls (ud.cylA already holds the new angle)
    var tl = rv.twist ? Math.min(1, Math.max(0, (u - T.turn[0]) / (T.turn[1] - T.turn[0]))) : 1, tw = smooth(tl);
    P.cylinder.rotation.z = (ud.cylA || 0) - (1 - tw) * Math.PI;
    rv.twistK = rv.twist ? 0.5 - 0.5 * Math.cos(2 * Math.PI * tl) : 0; // the wrist rolls out and back, easing in and out at both ends
    // Crane: flicked out at the start of the first round, then held open
    rv.open = Math.max(rv.open, first ? seg(u, E.open[0], E.open[1]) : 1);
    P.crane.rotation.z = smooth(rv.open) * R.craneTurn;
    // Ejector rod (first round only): punched back, springs home
    var push = first ? seg(u, E.rod[0], E.rod[1]) * (1 - seg(u, E.rod[1], E.rod[2])) : 0;
    P.rod.position.z = rv.rod.z + push * R.rodPush;
    if (first && u >= E.rod[1]) rv.ejected = true;
    rv.poseK = first ? seg(u, E.open[0], E.open[1]) * (1 - seg(u, E.tip[0], E.tip[1])) : 0; // muzzle up while ejecting
    rv.gun.updateMatrixWorld(true);
    // Spent cases: lifted by the extractor star, then they drop out (gravity from the world, in the cylinder's space)
    var gq = P.cylinder.getWorldQuaternion(new Q()).invert(), g = new V3(0, -RC.gravity, 0).applyQuaternion(gq), lift = new V3(0, 0, R.rodPush);
    for (var i = 0; i < ch.n; i++) {
      var cs = P['case' + i], k = rv.empties.indexOf(i), spent = k >= rv.empties.length - rv.spent && k >= 0;
      if (!cs.userData.rest) cs.userData.rest = cs.position.clone();
      cs.rotation.set(0, 0, 0); cs.position.copy(cs.userData.rest);
      cs.visible = false;
      if (first && spent && u >= E.rod[0]) {
        if (u < E.rod[1]) { cs.visible = true; cs.position.z += push * R.rodPush; }
        else {
          var t = (u - E.rod[1]) * dur, out = cs.userData.rest.clone().setZ(0).normalize().multiplyScalar(R.caseSpread);
          cs.visible = t < R.caseLife;
          cs.position.add(lift).addScaledVector(new V3(out.x, out.y, R.caseKick), t).addScaledVector(g, 0.5 * t * t);
          cs.rotation.set(t * (7 + i), t * (3 + i % 3), 0);
        }
      }
      // rims: a live round, a spent case before the punch, or a round loaded this reload
      var loaded = rv.loaded.indexOf(i) >= 0 || (i === rv.target && u >= T.seat);
      P['ch' + i].visible = k < 0 || loaded || (first && spent && u < E.rod[0]);
    }
    // The new round: from the pouch to just behind its chamber, then pushed in
    var cn = rv.target, sh = P.shell, hand;
    var seat = cn === undefined ? P.shell.position.clone() : gunLocal(rv, P.cylinder, P['case' + cn].userData.rest ? P['case' + cn].userData.rest.clone() : new V3());
    var pouch = seat.clone().add(V(R.pouch)), hover = seat.clone().add(new V3(0, 0, H.hover));
    if (u < T.hover) sh.position.copy(pouch).lerp(hover, seg(u, T.fetch, T.hover));
    else sh.position.copy(hover).lerp(seat, seg(u, T.hover, T.seat));
    sh.rotation.set(0, 0, 0);
    sh.visible = cn !== undefined && u >= T.fetch && u < T.seat;
    // Left hand
    var rest = pose(va.restPos.clone(), va.restQ.clone(), 0);
    var carry = function (p, c) { return pose(wristFor(p.clone().add(V(H.carry)), rv.carryQ), rv.carryQ.clone(), c === undefined ? 0.8 : c); };
    var tip = gunLocal(rv, P.rod, new V3(0, 0, -0.06)), onRod = pose(wristFor(tip.add(V(H.rod)), rv.rodQ), rv.rodQ.clone(), 0.3);
    if (first) {
      if (u < E.rod[0]) hand = mix(rest, onRod, seg(u, 0, E.rod[0]));
      else if (u < E.rod[2]) hand = onRod;
      else if (u < T.fetch) hand = mix(onRod, carry(pouch, 1), seg(u, E.rod[2], T.fetch));
      else if (u < T.seat) hand = carry(sh.position, 1);
      else hand = carry(seat);
    } else {
      var from = rv.twist ? T.turn[1] : 0; // a twist round: the hand stays on the cylinder while it turns it
      if (u < from) hand = carry(rv.lastSeat || seat, 1);
      else if (u < T.fetch) hand = mix(carry(rv.lastSeat || seat), carry(pouch, 1), seg(u, from, T.fetch));
      else if (u < T.seat) hand = carry(sh.position, 1);
      else hand = carry(seat);
    }
    if (u >= T.seat) rv.lastSeat = seat;
    [['open', first ? 0 : 9], ['eject', first ? E.rod[1] : 9], ['roundIn', T.hover], ['shellIn', T.seat]].forEach(function (e) { if (va.lastU < e[1] && u >= e[1]) emit(e[0], va.id); });
    return hand;
  }

  function applyHand(va, rig) {
    var hl = va.hl, c = va.cur;
    // 2026-11-29 (Laurent: the bracer vanished on the pump): the pump's slide (va.pumpZ) is added on top of the settled hand,
    // exactly, so the hand never trails it and the pump never counts as the hand leaving the gun (the forearm turned away)
    var pz = va.pumpZ || 0;
    hl.position.copy(c.pos); hl.position.z += pz; hl.quaternion.copy(c.q);
    va.joints.forEach(function (j) { j.o.quaternion.copy(j.rest).slerp(j.curl, c.curl); });
    var arm = hl.userData.parts.arm, off = c.pos.distanceTo(va.restPos);
    if (!arm || !va.elbow) return;
    if (off < 1e-4 && c.curl < 1e-3) { arm.quaternion.copy(va.armRest); return; }
    // Off the gun, the forearm points from the wrist toward the left shoulder (a point in the camera's space), so the
    // elbow stays on the body's left whatever the gun's tilt; on the gun it blends back to the grip's own elbow
    var RC = C().reload, cam = rig.parent && rig.parent.parent;
    rig.updateMatrixWorld(true);
    var elGrip = rig.localToWorld(va.elbow.clone()), wrist = rig.localToWorld(hl.position.clone()), el = elGrip;
    if (cam) {
      var sh = cam.localToWorld(V((va.R && va.R.shoulder) || RC.shoulder)) /* per gun: where the forearm points off the gun */, toSh = sh.sub(wrist).normalize();
      el = elGrip.clone().lerp(wrist.clone().addScaledVector(toSh, 0.3), Math.min(1, Math.max(c.curl, off * 12)));
    }
    // 2026-11-30 (Laurent: "The T-00B still has the bracer disappear during the entire reload animation"): a plain lookAt
    // has its own twist, up to about 120 degrees off the grip's forearm on the long guns (T-00B, Bulkhead, Rifle ...), so
    // the forearm rolled the bracer out of sight the moment the hand moved. Now the forearm keeps the grip's twist and only
    // swings by the turn that takes the grip's elbow to the new one (no turn at all while the elbow stays at the grip)
    var up = new V3(0, 1, 0).applyQuaternion(rig.getWorldQuaternion(new Q()));
    arm.up.copy(up); arm.lookAt(elGrip); var q0 = arm.quaternion.clone().invert();
    arm.lookAt(el); arm.quaternion.multiply(q0).multiply(va.armRest);
  }

  function update(view, w, cfg, dt, look) {
    var va = view.userData.va, ud = view.userData, P = ud.parts, CV = C(), out = { pos: [0, 0, 0], rot: [0, 0, 0] };
    if (!va || dt <= 0) return out;
    clock += dt;
    var aimF = ud.aimFrac || 0, R = va.R;

    // ---- Reload ----
    var reloading = w.reloading > 0 && R, u = 0;
    if (reloading) {
      if (!va.active) { start(view, w.mag === 0); if (va.rv) revStart(va, w, cfg, ud); }
      u = 1 - w.reloading / CombatRules.reloadDuration(cfg);
      if (freeze) { u = freeze.u; va.empty = freeze.empty; }
      if ((R.kind === 'shell' || R.kind === 'revolver') && u < va.lastU - 0.3) { // the next shell
        va.cycles++;
        if (va.rv) { if (va.rv.target !== undefined) va.rv.loaded.push(va.rv.target); revPick(va, ud, true); if (va.rv.twist) emit('twist', va.id); } // the round went in; pick the next chamber (a twist round says so as it starts)
      }
    } else if (va.active) { // finished (or cut short)
      va.active = false;
      // 2026-11-25 (Laurent): a reload that ran to the end closes with a wrist flick to the right (cut short: it just swings shut)
      if (va.rv && va.rv.open > 0 && va.lastU > 0.85 && R.flick) va.rv.flickT = 0;
      if (va.rv && va.rv.open > 0) emit('shut', va.id); // the cylinder starts to close (on the flick, or at once when cut short)
      if (R && ((R.kind === 'shell' && va.empty) || (R.rackPump && (va.empty || va.lastU > 0.85))) && ud.pumpT !== undefined) { ud.pumpT = 0; ud.pumpKind = null; ud.pumpCued = false; } // rack the pump once loaded from empty (R.rackPump: a magazine reload that racks it after every reload run to the end, empty or not: the T-00B, Laurent 2026-11-29)
    }
    if (R) {
      var target = null;
      var dur = CombatRules.reloadDuration(cfg);
      if (reloading) target = R.kind === 'shell' ? shellReload(va, P, u) : R.kind === 'revolver' && va.rv ? revolverReload(va, P, u, dur, ud) : R.kind === 'break' ? breakReload(va, P, u, dur) : magReload(va, P, u, dur, CONFIG.weaponModels.motion.slideBack);
      else {
        var MP = va.part && P[va.part];
        if (MP && va.magRest) { MP.position.copy(va.magRest); MP.quaternion.copy(va.magRestQ); MP.visible = true; }
        if (va.roundRest) { P.round.position.copy(va.roundRest); P.round.rotation.set(0, 0, 0); P.round.visible = true; P.barrel.rotation.x = 0; }
        if (P.shell && va.shellRest) { P.shell.position.copy(va.shellRest); P.shell.visible = false; }
        if (va.rv) { // swing-out: everything back; the chambers emptied but not filled stay caseless (no case to eject next time)
          P.shell.visible = false; P.rod.position.copy(va.rv.rod); va.rv.poseK = 0; va.rv.twistK = 0;
          if (va.rv.ejected) va.rv.caseless = cfg.magSize - w.mag; // the punch emptied every empty chamber; any still empty has no case
          va.rv.empties = []; va.rv.ejected = false; va.rv.caseless = Math.min(va.rv.caseless, cfg.magSize - w.mag);
          for (var c = 0; c < va.rv.ch.n; c++) { P['ch' + c].visible = true; P['case' + c].visible = false; }
        }
        if (R.slideLock && P.slide && w.mag === 0 && !(ud.slideT > 0.5)) P.slide.position.z = CONFIG.weaponModels.motion.slideBack; // empty: slide locked back
      }
      var restNow = pose(va.restPos.clone(), va.restQ.clone(), 0);
      va.pumpZ = target ? 0 : ud.pumpOff || 0; // the left hand rides the pump (added in applyHand; not while a reload moves it)
      if (target) va.cur = target;
      else va.cur = mix(va.cur, restNow, Math.min(1, dt * CV.reload.handEase * (va.cur.pos.distanceTo(restNow.pos) < 0.002 ? 4 : 1)));
      applyHand(va, ud.rig);
      va.lastU = u;
      var hk = CV.reload.keepHeight ? 0 : 1; // 2026-11-28 (Laurent): reloads keep the gun at its height (CONFIG.anim.viewmodel.reload.keepHeight)
      if (va.rv) { // the cylinder swings shut once the reload ends or is cut short
        var op0 = va.rv.open, F = R.flick;
        if (reloading) va.rv.flickT = -1;
        else if (F && va.rv.flickT >= 0) { // the closing flick: out fast, the cylinder shut on the way, then an easy settle
          va.rv.flickT += dt;
          var fu = va.rv.flickT / F.time, fk = fu < F.out ? smooth(fu / F.out) : 1 - smooth((fu - F.out) / (1 - F.out));
          if (fu >= 1) { va.rv.flickT = -1; fk = 0; }
          va.rv.open = Math.min(op0, 1 - smooth(fu / F.close));
          for (var fi = 0; fi < 3; fi++) { out.pos[fi] += F.pose[fi] * fk * (fi === 1 ? hk : 1); out.rot[fi] += F.pose[3 + fi] * fk; }
        } else if (op0 > 0) va.rv.open = Math.max(0, op0 - dt * R.closeRate);
        if (op0 > 0 && va.rv.open === 0) emit('close', va.id);
        P.crane.rotation.z = smooth(va.rv.open) * R.craneTurn;
      }
      var T = R.kind === 'shell' || R.kind === 'revolver' ? null : (va.empty && R.empty && R.rack ? R.empty : R.times);
      var envTarget = reloading && (!T || u < T.home) ? 1 : 0;
      va.env += (envTarget - va.env) * Math.min(1, dt * CV.reload.poseEase);
      for (var i = 0; i < 3; i++) { out.pos[i] += R.pose[i] * smooth(va.env) * (i === 1 ? hk : 1); out.rot[i] += R.pose[3 + i] * smooth(va.env); }
      if (va.rv && va.rv.poseK > 0 && R.ejectPose) for (i = 0; i < 3; i++) { // swing-out: muzzle up while the cases drop
        out.pos[i] += (R.ejectPose[i] - R.pose[i]) * va.rv.poseK * smooth(va.env) * (i === 1 ? hk : 1); out.rot[i] += (R.ejectPose[3 + i] - R.pose[3 + i]) * va.rv.poseK * smooth(va.env);
      }
      if (va.rv && va.rv.twistK > 0 && R.twistPose) for (i = 0; i < 3; i++) { // the wrist twist while the thumb turns the cylinder
        out.pos[i] += R.twistPose[i] * va.rv.twistK * smooth(va.env) * (i === 1 ? hk : 1); out.rot[i] += R.twistPose[3 + i] * va.rv.twistK * smooth(va.env);
      }
    }

    // ---- Sway: lag behind the mouse turn ----
    var S = CV.sway, wt = S.weight[va.id] || 1, sc = (1 - aimF) + aimF * S.aimScale;
    if (reloading) sc *= S.reloadScale;
    var rx = (look.lookX || 0) / dt, ry = (look.lookY || 0) / dt;
    var k = S.stiffness / wt, c = S.damping / Math.sqrt(wt);
    spring(va.sw, 'x', 'vx', clamp(rx * S.lag * wt, S.lagMax * wt), k, c, dt);
    spring(va.sw, 'y', 'vy', clamp(ry * S.lag * wt, S.lagMax * wt), k, c, dt);
    var sx = va.sw.x * sc, sy = va.sw.y * sc;
    out.pos[0] -= sx; out.pos[1] += sy * 0.7;
    out.rot[2] -= clamp(sx * S.rollPerM, S.roll); // rolls into the turn
    out.rot[1] += sx * S.yawPerM;                 // the muzzle trails
    out.rot[0] += sy * S.pitchPerM;

    // ---- 2026-11-28 (Laurent): sway while aiming down sights (CONFIG.anim.viewmodel.aimSway) ----
    var swayK = typeof CONFIG !== 'undefined' && CONFIG.stats && CONFIG.stats.fx && CONFIG.stats.fx.aimSwayMul != null ? CONFIG.stats.fx.aimSwayMul : 1; // 2026-11-29: Precision (R1980)
    aimSway(va, out, aimF * (reloading ? 0 : 1) * swayK, rx, ry, look, wt, dt);

    // ---- Recoil (rig: pivots about the top of the grip, so the hands go with it) ----
    var K = CV.recoil[va.id], r = va.rec;
    if (K) {
      // Round 48: held fire (Torch, Furnace) pushes the gun back and shakes it; a Coil charge trembles more as it builds
      var shake = 0, push = 0;
      if (K.hold && ud.streaming) { shake = K.hold.shake; push = K.hold.push; }
      if (K.charge && ud.chargeFrac > 0) shake = K.charge * ud.chargeFrac * ud.chargeFrac;
      var FM = va.id === 'furnace' ? furnaceMotion(va, ud, r, K, dt) : null; // 2026-11-28: ignition surge, rumble, release
      if (FM) push += FM.push;
      if (shake > 0) {
        var j = shake * Math.sqrt(K.stiffness) * Math.sqrt(dt * 60), rj = function () { return (Math.random() - 0.5) * 2 * j; };
        r.vz += rj() * 0.5; r.vy += rj() * 0.3; r.vp += rj() * 6; r.vr += rj() * 4; r.vw += rj() * 4;
      }
      spring(r, 'z', 'vz', push, K.stiffness, K.damping, dt);
      ['y', 'p', 'r', 'w'].forEach(function (n) { spring(r, n, 'v' + n, 0, K.stiffness, K.damping, dt); });
      var am = (1 - aimF) + aimF * CV.recoil.aimScale;
      ud.rig.position.set(0, r.y * am, r.z);
      ud.rig.rotation.x += r.p * am; ud.rig.rotation.y += r.w * am; ud.rig.rotation.z += r.r * am;
      if (FM) { ud.rig.rotation.x += FM.p * am; ud.rig.rotation.y += FM.w * am; ud.rig.rotation.z += FM.r * am; ud.rig.position.y += FM.y * am; }
    }

    // ---- 2026-11-12: sprint pose, gun-butt strike, impact jolt ----
    addPose(out, sprintPose(va.id, look.sprintK || 0, look.runPhase || 0), 1);
    addPose(out, walkPose(look.walkK || 0, look.runPhase || 0, aimF), 1); // 2026-11-28 walking bob
    var bu = freezeBash !== null ? freezeBash : look.bashU;
    if (bu >= 0) addPose(out, bashPose(va.id, bu), 1);
    addPose(out, joltStep(va, dt), 1);
    boltHand(view, cfg);
    return out;
  }

  // 2026-11-21 (Laurent, R1117): the right hand works a bolt action. weapons.js animateModel sets ud.boltU (0..1 through
  // the cycle, -1 off). Phases (CONFIG.weapons.<id>.bolt.hand): the hand leaves the grip and takes the knob (0 .. reach),
  // rides the knob through the bolt's motion, lets go and goes back to the grip (leave .. 1). Gun space = the rig's space.
  function boltHand(view, cfg) {
    var ud = view.userData, va = ud.va, hr = va && va.hr, Bo = cfg && cfg.bolt;
    if (!hr || !Bo || !Bo.hand || !ud.parts.slide) return;
    var u = ud.boltU === undefined ? -1 : ud.boltU, Hd = Bo.hand, upR = ud.upper && ud.upper[0];
    var k = u < 0 ? 0 : seg(u, 0, Hd.reach) * (1 - seg(u, Hd.leave, 1));
    if (k <= 0) {
      if (va.hrMoved) { hr.position.copy(va.hrRest); hr.quaternion.copy(va.hrRestQ); hr.userData.parts.arm.quaternion.copy(va.hrArm); va.hrMoved = false; if (upR) upR.animated = false; }
      return;
    }
    var sl = ud.parts.slide; sl.updateMatrix();
    var knob = V(Hd.knob).applyMatrix4(sl.matrix), q = va.hrKnobQ || (va.hrKnobQ = handQuat(V(Hd.fingers), V(Hd.palm)));
    var onKnob = pose(wristFor(knob.add(V(Hd.off)), q), q, 0), cur = mix(pose(va.hrRest.clone(), va.hrRestQ.clone(), 0), onKnob, k);
    hr.position.copy(cur.pos); hr.quaternion.copy(cur.q); va.hrMoved = true;
    // forearm: toward the grip's own elbow, carried along with the hand (so it stays on the right, under the gun)
    var arm = hr.userData.parts.arm, rig = ud.rig; rig.updateMatrixWorld(true);
    var el = rig.localToWorld(va.hrElbow.clone().add(cur.pos.clone().sub(va.hrRest).multiplyScalar(0.7)));
    arm.up.copy(new V3(0, 1, 0).applyQuaternion(rig.getWorldQuaternion(new Q()))); arm.lookAt(el);
    if (upR) upR.animated = true;
  }

  // 2026-11-28 (Laurent): sway while aimed. The sights trail a mouse turn and spring back past centre (a softer spring
  // than the hip sway), drift in a figure eight in step with the walk, and lean into a strafe. k = aim share (0..1).
  function aimSway(va, out, k, rx, ry, look, wt, dt) {
    var A = C().aimSway, s = va.as || (va.as = { x: 0, vx: 0, y: 0, vy: 0, l: 0, vl: 0 });
    if (!A || A.on === false) return;
    var L = A.look, kk = L.stiffness / wt, cc = L.damping / Math.sqrt(wt), mv = look.move || {};
    var tx = k > 0.01 ? clamp(rx * L.lag * wt, L.max * wt) : 0, ty = k > 0.01 ? clamp(ry * L.lag * wt, L.max * wt) : 0;
    spring(s, 'x', 'vx', tx, kk, cc, dt);
    spring(s, 'y', 'vy', ty, kk, cc, dt);
    var ws = mv.walkSpeed || 4, side = k > 0.01 && !mv.air ? clamp((mv.side || 0) / ws, 1) : 0, St = A.strafe;
    spring(s, 'l', 'vl', side, St.stiffness, St.damping, dt);
    if (k <= 0.001) return;
    out.rot[1] += s.x * k; out.rot[0] += s.y * k; out.rot[2] -= s.x * L.roll * k;
    out.pos[0] -= s.x * L.side * k;
    var M = A.move, wk = look.walkK || 0, ph = look.runPhase || 0;
    if (wk > 0.001) { // figure eight: one side to side per two steps, one up and down per step
      var e = wk * k * wt, h = Math.sin(ph / 2), v = Math.sin(ph * 1 + 0.6);
      out.rot[1] += h * M.yaw * e; out.rot[0] += v * M.pitch * e; out.pos[0] += h * M.side * e; out.pos[1] += v * M.up * e;
    }
    out.rot[2] -= s.l * St.roll * k * wt; out.pos[0] -= s.l * St.side * k * wt;
  }

  function addPose(out, p, k) { for (var i = 0; i < 3; i++) { out.pos[i] += p[i] * k; out.rot[i] += p[3 + i] * k; } }
  function kindOf(id, table) { return (C().sprint.kind[id] || 'long') === 'pistol' ? table.pistol : table.long; }
  // Sprint: k = 0..1 blend (Weapons owns its timing), ph = the player's bob phase (the running bob stays in step with the head)
  function sprintPose(id, k, ph) {
    var S = C().sprint, P = kindOf(id, S.pose), e = smooth(k), B = S.bob, o = [];
    for (var i = 0; i < 6; i++) o.push(P[i] * e);
    if (e > 0) {
      var a = Math.sin(ph + 0.6), h = Math.sin(ph / 2), c = Math.cos(ph / 2);
      o[0] += h * B.side * e; o[1] += a * B.up * e; o[2] += Math.cos(ph) * B.forward * e;
      o[3] += a * B.pitch * e; o[4] += c * B.yaw * e; o[5] += h * B.roll * e;
    }
    return o;
  }
  // 2026-11-28: the walking bob (CONFIG.anim.viewmodel.walkBob) at walk share k (0..1), bob phase ph, aim share aimF
  function walkPose(k, ph, aimF) {
    var B = C().walkBob, o = [0, 0, 0, 0, 0, 0];
    if (!B || B.on === false || !(k > 0.001)) return o;
    var e = k * ((1 - (aimF || 0)) + (aimF || 0) * B.aimKeep), a = Math.sin(ph + 0.6), h = Math.sin(ph / 2), c = Math.cos(ph / 2);
    o[0] = h * B.side * e; o[1] = a * B.up * e; o[2] = Math.cos(ph) * B.forward * e;
    o[3] = a * B.pitch * e; o[4] = c * B.yaw * e; o[5] = h * B.roll * e;
    return o;
  }
  // Gun-butt strike at swing share u (0..1): a short pull back, a fast strike, held, then home
  function bashPose(id, u) {
    var BA = C().bash, P = kindOf(id, BA), T = P.times || BA.times, z = [0, 0, 0, 0, 0, 0], o = [];
    function lerp(a, b, f) { var r = []; for (var i = 0; i < 6; i++) r.push(a[i] + (b[i] - a[i]) * f); return r; }
    if (u < T.wind) return lerp(z, P.wind, 1 - Math.pow(1 - u / T.wind, 2)); // up (eases out at the top)
    if (u < T.strike) { // down: 'in' speeds up into the blow like a hammer, otherwise a fast start
      var f = (u - T.wind) / (T.strike - T.wind);
      return lerp(P.wind, P.hit, P.strikeEase === 'in' ? f * f : 1 - Math.pow(1 - f, 3));
    }
    if (u < T.hold) return P.hit.slice();
    o = lerp(P.hit, z, smooth((u - T.hold) / (T.home - T.hold)));
    return o;
  }
  // Impact jolt (bare melee with a gun): a sink into flesh or a rebound off a wall, and a tremble that dies out
  function jolt(view, kind) {
    var va = view.userData.va, J = CONFIG.anim.viewmodel.impact, D = J.bare[kind]; if (!va || !D) return;
    var jt = va.jt || (va.jt = { z: 0, vz: 0, y: 0, vy: 0, p: 0, vp: 0, w: 0, vw: 0, amp: 0, t: 0, dur: 0 }), w = Math.sqrt(J.stiffness) * 2;
    if (kind === 'flesh') jt.vz -= D.sink * w;
    else { jt.vz += D.back * w; jt.vy += (D.up || 0) * w; jt.vp += (D.pitch || 0) * w; jt.vw -= (D.yaw || 0) * w; }
    jt.amp = D.tremble; jt.t = jt.dur = D.trembleTime;
  }
  function joltStep(va, dt) {
    var jt = va.jt; if (!jt) return [0, 0, 0, 0, 0, 0];
    var J = CONFIG.anim.viewmodel.impact;
    ['z', 'y', 'p', 'w'].forEach(function (n) { spring(jt, n, 'v' + n, 0, J.stiffness, J.damping, dt); });
    var sh = 0; if (jt.t > 0) { jt.t -= dt; sh = jt.amp * Math.max(0, jt.t / jt.dur); }
    var r = function () { return (Math.random() - 0.5) * 2 * sh; };
    return [r(), jt.y + r(), jt.z, jt.p + r() * 8, jt.w + r() * 8, r() * 8];
  }
  var freezeBash = null;
  // How much of the strike is on at swing share u (0..1, or < 0 for none): eases in over the wind-up, out on the way home
  function bashWeight(u, id) {
    if (!(u >= 0)) return 0;
    var BA = C().bash, T = (id && kindOf(id, BA).times) || BA.times;
    if (u < T.hold) return smooth(u / T.wind);
    return 1 - smooth((u - T.hold) / (T.home - T.hold));
  }
  // Pistols (2026-11-12, Laurent: the Halo magnum melee): the left hand lets go of the gun for the strike and drops
  // to a guard by the chest (camera space), so the right arm swings alone. Called after the view is fully posed.
  function freeHand(view, camera, u) {
    var va = view.userData.va, B = C().bash.pistol; if (!va || !B.freeLeft || (C().sprint.kind[va.id] || 'long') !== 'pistol') return;
    var w = bashWeight(freezeBash !== null ? freezeBash : u, va.id); if (w <= 0) return;
    var hl = va.hl, par = hl.parent; camera.updateMatrixWorld(true); par.updateMatrixWorld(true);
    var wp = par.worldToLocal(camera.localToWorld(V(B.guard)));
    var pq = par.getWorldQuaternion(new Q()).invert(), cq = camera.getWorldQuaternion(new Q());
    var q = pq.multiply(cq).multiply(new Q().setFromEuler(new THREE.Euler(B.guardRot[0], B.guardRot[1], B.guardRot[2])));
    hl.position.lerp(wp, w); hl.quaternion.slerp(q, w);
    va.joints.forEach(function (j) { j.o.quaternion.copy(j.rest).slerp(j.curl, w * 0.8); }); // a loose fist
  }

  // Off-hand Shiv (2026-11-12): the left hand lets go of any gun and drops below the screen (CONFIG.anim.viewmodel.offhand.drop,
  // camera space) by weight w (0..1), and is hidden once it is all the way down (the Shiv hand takes over from there).
  // Called after the view is fully posed; w = 0 shows the hand again.
  function dropHand(view, camera, w) {
    var va = view.userData.va; if (!va) return;
    va.hl.visible = w < 0.98; if (w <= 0) return;
    var hl = va.hl, par = hl.parent; camera.updateMatrixWorld(true); par.updateMatrixWorld(true);
    var wp = par.worldToLocal(camera.localToWorld(V(C().offhand.drop)));
    hl.position.lerp(wp, w);
    va.joints.forEach(function (j) { j.o.quaternion.copy(j.rest).slerp(j.curl, w * 0.8); });
  }

  // ---- 2026-11-18 (Laurent): idle sway with an irregular wiggle (CONFIG.anim.viewmodel.idle) ----
  // Six channels (x, y, z, pitch, yaw, roll), each two layers of smooth noise: it eases from one random value to the next
  // over a stretch of random length, so the motion never loops. A breath on top changes its length every breath.
  // idle(dt, id, k): k = the share wanted now (0..1; eased); returns [px, py, pz, pitch, yaw, roll].
  var idleS = null;
  function noiseCh() { return { a: 0, b: Math.random() * 2 - 1, t: 0, len: 1 }; }
  function noiseStep(n, dt, rate) {
    n.t += dt * rate / n.len;
    while (n.t >= 1) { n.t -= 1; n.a = n.b; n.b = Math.random() * 2 - 1; n.len = 0.6 + Math.random(); }
    return n.a + (n.b - n.a) * smooth(n.t);
  }
  function idle(dt, id, k) {
    var I = C().idle; if (!I) return [0, 0, 0, 0, 0, 0];
    if (!idleS) { idleS = { slow: [], fine: [], k: 0, ph: Math.random(), per: I.breath.period[0], dep: 1 }; for (var c = 0; c < 6; c++) { idleS.slow.push(noiseCh()); idleS.fine.push(noiseCh()); } }
    var S = idleS, wt = (I.weight && I.weight[id]) || 1, rs = 1 / Math.sqrt(wt);
    S.k += (k - S.k) * Math.min(1, dt * I.ease);
    S.ph += dt / S.per;
    if (S.ph >= 1) { S.ph -= 1; var P = I.breath.period, D = I.breath.depth || [1, 1]; S.per = P[0] + Math.random() * (P[1] - P[0]); S.dep = D[0] + Math.random() * (D[1] - D[0]); }
    var amp = I.pos.concat(I.rot), out = [];
    for (var i = 0; i < 6; i++) {
      var v = noiseStep(S.slow[i], dt, I.rate * rs) * (1 - I.fine) + noiseStep(S.fine[i], dt, I.fineRate * rs) * I.fine;
      out.push(v * amp[i] * wt * S.k);
    }
    var br = Math.sin(S.ph * Math.PI * 2) * S.dep * S.k * wt;
    out[1] += br * I.breath.up; out[3] += br * I.breath.pitch;
    return out;
  }

  return { setup: setup, snapGrip: snapGrip, useGrip: useGrip, start: start, kick: kick, reset: reset, update: update, jolt: jolt, sprintPose: sprintPose, walkPose: walkPose, bashPose: bashPose,
    bashWeight: bashWeight, freeHand: freeHand, dropHand: dropHand, idle: idle,
    freezeBash: function (u) { freezeBash = u === undefined ? null : u; },
    events: function () { return log.slice(); }, onEvent: function (fn) { listener = fn || null; },
    freeze: function (u, empty) { freeze = u === null || u === undefined ? null : { u: u, empty: !!empty }; } };
})();
