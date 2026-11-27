// Fists (Animation, 2026-11-27, Laurent: "a melee animation for fists (no weapon equipped). It deals the same damage as a
// melee while holding a non-melee weapon"). Empty hands (no weapon at all, or the Shiv thrown and nothing else in hand):
// F throws a punch. The fist comes up from below the screen, is drawn back by the chin, drives forward to the centre of the
// view (the hit), holds a moment and drops back out of view. With `alternate` the punches go right, left, right...
// Damage, reach, cooldown and noise are bare melee's (CONFIG.melee), the same as the gun-butt (Weapons.update).
// Numbers: CONFIG.anim.viewmodel.fists.
//
// Fists.build(camera)                 once (Weapons.init): a right and a left gloved fist, each on its own rig on the camera
// Fists.place(rigs, u, side, dt)      each frame: u = share of the punch (0..1), or < 0 for none (both hidden); side 0 right, 1 left
// Fists.jolt(rigs, side, 'flesh'|'hard', u) the hit landed: hit-stop, sink or rebound, a tremble (CONFIG.anim.viewmodel.impact.fist)
var Fists = (function () {
  function C() { return CONFIG.anim.viewmodel.fists; }
  function smooth(t) { t = t < 0 ? 0 : t > 1 ? 1 : t; return t * t * (3 - 2 * t); }
  function lerp(a, b, f) { var r = []; for (var i = 0; i < a.length; i++) r.push(a[i] + (b[i] - a[i]) * f); return r; }
  function share(u, a, b) { return Math.max(0, Math.min(1, (u - a) / (b - a))); }

  // Close the gloved hand into a fist: each finger joint turns toward the palm (-y); the thumb folds across the front
  function curl(hand) {
    var P = hand.userData.parts, F = C().curl, m = hand.userData.side === 'left' ? -1 : 1;
    for (var i = 0; i < 4; i++) for (var j = 0; j < 3; j++) P['f' + i + '_' + j].rotation.set(-F.fingers[j] * (F.spread[i] || 1), 0, 0);
    var T = F.thumb;
    P.th0.rotation.set(T[0][0], T[0][1] * m, T[0][2] * m);
    P.th1.rotation.set(T[1][0], T[1][1] * m, T[1][2] * m);
    P.th2.rotation.set(T[2][0], T[2][1] * m, T[2][2] * m);
  }

  function one(camera, side) {
    var WM = CONFIG.weaponModels;
    var g = new THREE.Group(), pose = new THREE.Group();
    g.add(pose);
    var h = Hands.make(side); curl(h);
    h.position.set(0, 0, C().wristBack); // the knuckles at the rig's origin, so `at` is where the fist is
    pose.add(h);
    pose.scale.setScalar(C().scale);
    var upper = WM.arms ? [Hands.upperArm(h, g)] : [];
    g.traverse(function (o) { o.layers.set(WM.layer); });
    g.visible = false;
    camera.add(g);
    return { g: g, pose: pose, hand: h, upper: upper, side: side, stop: null, last: -1,
      jt: { z: 0, vz: 0, y: 0, vy: 0, p: 0, vp: 0, amp: 0, t: 0, dur: 0 } };
  }
  function build(camera) { return [one(camera, 'right'), one(camera, 'left')]; }

  // Hit-stop: the visual share holds at the hit for D.stop s, then the rest plays a little faster to end on time
  function visual(rig, u) {
    var st = rig.stop; if (!st || u <= st.at) return u;
    if (u < st.at + st.dur) return st.at;
    return st.at + (u - st.at - st.dur) * (1 - st.at) / Math.max(1e-6, 1 - st.at - st.dur);
  }

  // A key's turn: in the hand, the knuckles face -z (forward) once curled and the back of the hand is +y
  var qCache = {};
  function quatOf(P, m) {
    var key = m + '|' + P.aim.join() + '|' + P.back.join(); if (qCache[key]) return qCache[key];
    var z = new THREE.Vector3(-P.aim[0] * m, -P.aim[1], -P.aim[2]).normalize(); // hand +z = away from where the knuckles face
    var y = new THREE.Vector3(P.back[0] * m, P.back[1], P.back[2]);
    y.addScaledVector(z, -y.dot(z)).normalize();
    var x = new THREE.Vector3().crossVectors(y, z);
    return (qCache[key] = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, y, z)));
  }
  function ease(kind, f) {
    if (kind === 'in') return f * f;
    if (kind === 'out') return 1 - (1 - f) * (1 - f);
    if (kind === 'linear') return f;
    return smooth(f);
  }
  function poseAt(u, m) {
    var K = C().path, i = 1;
    while (i < K.length - 1 && u >= K[i].u) i++;
    var a = K[i - 1], b = K[i], f = ease(b.ease, share(u, a.u, b.u)), at = lerp(a.at, b.at, f);
    at[0] *= m;
    return { at: at, q: quatOf(a, m).clone().slerp(quatOf(b, m), f) };
  }
  var tmpQ = new THREE.Quaternion(), tmpE = new THREE.Euler();

  function spring(o, x, v, k, c, dt) {
    var n = Math.max(1, Math.ceil(dt * 120)), h = dt / n;
    for (var i = 0; i < n; i++) { o[v] += (-k * o[x] - c * o[v]) * h; o[x] += o[v] * h; }
  }

  function placeOne(rig, u, dt) {
    var J = CONFIG.anim.viewmodel.impact, jt = rig.jt, m = rig.side === 'left' ? -1 : 1;
    if (u < rig.last) rig.stop = null; // a new punch
    rig.last = u;
    if (!(u >= 0)) { rig.g.visible = false; rig.stop = null; rig.last = -1; return false; }
    ['z', 'y', 'p'].forEach(function (n) { spring(jt, n, 'v' + n, J.stiffness, J.damping, dt || 0); });
    var vu = visual(rig, u), K = C().path;
    if (vu < K[0].u || vu >= K[K.length - 1].u) { rig.g.visible = false; return false; }
    var p = poseAt(vu, m), sh = 0;
    if (jt.t > 0) { jt.t -= dt || 0; sh = jt.amp * Math.max(0, jt.t / jt.dur); }
    var r = function () { return (Math.random() - 0.5) * 2 * sh; };
    rig.g.visible = true;
    rig.g.position.set(p.at[0] + r(), p.at[1] + jt.y + r(), p.at[2] + jt.z);
    tmpQ.setFromEuler(tmpE.set(jt.p + r() * 6, r() * 6, 0));
    rig.pose.quaternion.copy(tmpQ).multiply(p.q);
    return true;
  }
  // Returns the upper arms to solve this frame (the one fist that shows), or null
  function place(rigs, u, side, dt) {
    if (!rigs) return null;
    var out = null;
    for (var i = 0; i < rigs.length; i++) if (placeOne(rigs[i], i === side ? u : -1, dt)) out = rigs[i].upper;
    return out;
  }

  function jolt(rigs, side, kind, u) {
    var rig = rigs && rigs[side]; if (!rig) return;
    var J = CONFIG.anim.viewmodel.impact, D = (J.fist || J.bare)[kind]; if (!D) return;
    var jt = rig.jt, w = Math.sqrt(J.stiffness) * 2, O = C();
    if (kind === 'flesh') jt.vz += D.sink * w * 0.4; // a fist doesn't go in: it stops dead and comes back a little
    else { jt.vz += D.back * w; jt.vy += (D.up || 0) * w; jt.vp += (D.pitch || 0) * w; }
    jt.amp = D.tremble; jt.t = jt.dur = D.trembleTime;
    rig.stop = { at: u !== undefined ? u : O.hitAt, dur: D.stop / CONFIG.melee.cooldown };
  }

  return { build: build, place: place, jolt: jolt, curl: curl };
})();
