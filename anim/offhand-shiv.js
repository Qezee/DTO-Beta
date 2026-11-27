// Off-hand Shiv (Animation, 2026-11-12, Laurent: "Shiv in left hand becomes the Melee Attack and animation").
// F with a gun in hand and a Shiv in the other weapon slot: the gun's left hand lets go and drops out of view, the left
// hand comes back up with the Shiv in a reverse grip, is raised like a hammer, stabs forward and down into the blow,
// pulls back down out of view, and the left hand goes back onto the gun. The gun stays in the right hand, moved aside. Numbers: CONFIG.anim.viewmodel.offhand.
//
// OffhandShiv.build(camera)            once (Weapons.init): the Shiv and a left hand on their own rig on the camera
// OffhandShiv.place(rig, u, dt)        each frame: u = share of the strike (0..1), or < 0 for none (hidden)
// OffhandShiv.jolt(rig, 'flesh'|'hard') the hit landed: hit-stop, sink into flesh or rebound off a wall, a tremble
// OffhandShiv.away(u)                  0..1: how far the gun's left hand is off the gun (Weapons moves it with ViewAnim.dropHand)
// OffhandShiv.gunPose(id, u)           [x, y, z, pitch, yaw, roll] added to the gun while the left hand is away
var OffhandShiv = (function () {
  function C() { return CONFIG.anim.viewmodel.offhand; }
  function smooth(t) { t = t < 0 ? 0 : t > 1 ? 1 : t; return t * t * (3 - 2 * t); }
  function lerp(a, b, f) { var r = []; for (var i = 0; i < a.length; i++) r.push(a[i] + (b[i] - a[i]) * f); return r; }
  function share(u, a, b) { return Math.max(0, Math.min(1, (u - a) / (b - a))); }

  function build(camera) {
    var O = C(), WM = CONFIG.weaponModels, V = WM.views.shiv;
    var g = new THREE.Group(), pose = new THREE.Group(), rest = new THREE.Group();
    g.add(pose); pose.add(rest);
    var shiv = ShivModel.make(V.option), hl = Hands.make('left');
    rest.add(shiv); rest.add(hl);
    Hands.grip(hl, ShivModel.grip(V.option).reverseLeft); // the hand's parent is still at the origin, unturned
    rest.scale.setScalar(CONFIG.weapons.shiv.view.scale);
    var upper = WM.arms ? [Hands.upperArm(hl, g)] : [];
    g.traverse(function (o) { o.layers.set(WM.layer); });
    g.visible = false;
    camera.add(g);
    return { g: g, pose: pose, hand: hl, shiv: shiv, upper: upper, stop: null, last: -1,
      jt: { z: 0, vz: 0, y: 0, vy: 0, p: 0, vp: 0, amp: 0, t: 0, dur: 0 } };
  }

  // Hit-stop: the visual share holds at the hit for D.stop s, then the rest plays a little faster to end on time
  function visual(rig, u) {
    var st = rig.stop; if (!st || u <= st.at) return u;
    if (u < st.at + st.dur) return st.at;
    return st.at + (u - st.at - st.dur) * (1 - st.at) / Math.max(1e-6, 1 - st.at - st.dur);
  }

  // A pose's turn: in the rig, the blade is +y, the back of the hand +x, the forearm +z
  var qCache = {};
  function quatOf(P) {
    var key = P.blade.join() + '|' + P.knuckles.join(); if (qCache[key]) return qCache[key];
    var b = new THREE.Vector3().fromArray(P.blade).normalize(), k = new THREE.Vector3().fromArray(P.knuckles);
    k.addScaledVector(b, -k.dot(b)).normalize();
    var f = new THREE.Vector3().crossVectors(k, b);
    return (qCache[key] = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(k, b, f)));
  }
  function mix(a, b, f) { return { at: lerp(a.at, b.at, f), q: quatOf(a).clone().slerp(quatOf(b), f) }; }
  function ease(kind, f) {
    if (kind === 'in') return f * f;
    if (kind === 'out') return 1 - (1 - f) * (1 - f);
    if (kind === 'linear') return f;
    return smooth(f);
  }
  // The pose along the path at share u (inside the first and last keys)
  function shivPose(u) {
    var K = C().path, i = 1;
    while (i < K.length - 1 && u >= K[i].u) i++;
    return mix(K[i - 1], K[i], ease(K[i].ease, share(u, K[i - 1].u, K[i].u)));
  }
  var tmpQ = new THREE.Quaternion(), tmpE = new THREE.Euler();

  function spring(o, x, v, k, c, dt) {
    var n = Math.max(1, Math.ceil(dt * 120)), h = dt / n;
    for (var i = 0; i < n; i++) { o[v] += (-k * o[x] - c * o[v]) * h; o[x] += o[v] * h; }
  }

  function place(rig, u, dt) {
    if (!rig) return;
    var O = C(), T = O.times, J = CONFIG.anim.viewmodel.impact, jt = rig.jt;
    if (u < rig.last) rig.stop = null; // a new strike
    rig.last = u;
    if (!(u >= 0)) { rig.g.visible = false; rig.stop = null; rig.last = -1; return; }
    ['z', 'y', 'p'].forEach(function (n) { spring(jt, n, 'v' + n, J.stiffness, J.damping, dt || 0); });
    var vu = visual(rig, u), K = O.path;
    if (vu < K[0].u || vu >= K[K.length - 1].u) { rig.g.visible = false; return; }
    var p = shivPose(vu), sh = 0;
    if (jt.t > 0) { jt.t -= dt || 0; sh = jt.amp * Math.max(0, jt.t / jt.dur); }
    var r = function () { return (Math.random() - 0.5) * 2 * sh; };
    rig.g.visible = true;
    rig.g.position.set(p.at[0] + r(), p.at[1] + jt.y + r(), p.at[2] + jt.z);
    tmpQ.setFromEuler(tmpE.set(jt.p + r() * 6, r() * 6, 0)); // rebound and tremble, about the camera's axes
    rig.pose.quaternion.copy(tmpQ).multiply(p.q);
  }

  function jolt(rig, kind, u) {
    if (!rig) return;
    var J = CONFIG.anim.viewmodel.impact, D = (J.shiv || J.bare)[kind]; if (!D) return;
    var jt = rig.jt, w = Math.sqrt(J.stiffness) * 2, O = C();
    if (kind === 'flesh') jt.vz -= D.sink * w;
    else { jt.vz += D.back * w; jt.vy += (D.up || 0) * w; jt.vp += (D.pitch || 0) * w; }
    jt.vy -= (O.impactDown || 0) * w; jt.vp -= (O.impactDown || 0) * 4 * w; // the blow carries on down a little, the point dips
    jt.amp = D.tremble; jt.t = jt.dur = D.trembleTime;
    rig.stop = { at: u !== undefined ? u : O.hitAt, dur: D.stop / O.time };
  }

  // The gun's left hand: off over [0, drop], back over [away, home]
  function away(u) {
    if (!(u >= 0)) return 0;
    var T = C().times;
    if (u < T.away) return smooth(u / T.drop);
    return 1 - smooth(share(u, T.away, T.home));
  }
  function gunPose(id, u) {
    var O = C(), P = (CONFIG.anim.viewmodel.sprint.kind[id] || 'long') === 'pistol' ? O.gun.pistol : O.gun.long, w = away(u), o = [];
    for (var i = 0; i < 6; i++) o.push(P[i] * w);
    return o;
  }

  return { build: build, place: place, jolt: jolt, away: away, gunPose: gunPose };
})();
