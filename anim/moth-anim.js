// Moth motion (M1, redesigned 2026-11-17). Numbers in CONFIG.moths.anim. Works on MothModel's bones (see moth-model.js).
//   MothAnim.pose(moth, name, t, seed)  name: 'fly' | 'swarm' | 'rest'; seed puts each Moth out of step with the others
//     fly:   legs dangling (E), mandibles working slowly, fast wing beat
//     swarm: hanging upright facing the light, wings open (C), mandibles snapping and legs reaching and clawing at it
//     rest:  legs splayed gripping, wings folded back over the tail; body space only: place it with onWall (walls only)
//   MothAnim.onWall(moth, at, normal)   rest on a wall: belly to the wall at 'at', head up the wall
//   MothAnim.hover(t, seed) -> Vector3  flitting round a hover point
//   MothAnim.face(moth, from, to)       turn the Moth (its +z) toward a point on the ground plane
//   MothAnim.dust(parent, at, hex, wingspan) -> { update(dt) -> false when done }   the burst of dust on death (R545)
var MothAnim = (function () {
  var PI = Math.PI, V = function (x, y, z) { return new THREE.Vector3(x, y, z); };
  var qa = new THREE.Quaternion(), qb = new THREE.Quaternion(), tmp = new THREE.Vector3();
  function A() { return CONFIG.moths.anim; }
  function n(x, y, z) { return V(x, y, z).normalize(); }

  // Aim a leg: wanted directions (body space) for femur, tibia and foot
  function aimLeg(l, f, t, s) {
    l.hip.quaternion.setFromUnitVectors(l.rest.f, f);
    qa.copy(l.hip.quaternion).invert();
    l.knee.quaternion.setFromUnitVectors(l.rest.t, tmp.copy(t).applyQuaternion(qa).normalize());
    qb.copy(l.hip.quaternion).multiply(l.knee.quaternion).invert();
    l.foot.quaternion.setFromUnitVectors(l.rest.s, tmp.copy(s).applyQuaternion(qb).normalize());
  }
  function lerpDir(a, b, k) { return a.clone().lerp(b, k).normalize(); }

  function reset(U) { U.bones.forEach(function (b) { b.quaternion.identity(); }); }

  // cyc (optional): wing cycles counted by the caller, so the beat can speed up without the wings jumping (2026-11-21)
  function wingsBeat(U, f, amp, bias, t, ph, swarm, cyc) {
    var x = cyc != null ? 2 * PI * cyc : 2 * PI * f * t;
    var b = Math.sin(x + ph), flap = bias + amp * (b > 0 ? b : b * 0.8);
    [['L', 1], ['R', -1]].forEach(function (w) {
      var s = w[1];
      // swarm: raised and swept back into a V behind the body (D, E), beating from there
      U.wings['F' + w[0]].rotation.set(0, swarm ? s * 0.3 : 0, s * flap);
      U.wings['H' + w[0]].rotation.set(0, swarm ? s * 0.42 : 0, s * (Math.sin(x + ph - 0.35) * amp * 0.85 + bias * 0.8));
    });
    return b;
  }

  // o (optional, the game): { cyc: wing cycles so far, amp: wing swing in place of swarmAmp / flapAmp }
  function pose(m, name, t, seed, o) {
    var U = m.userData, a = A(), ph = (seed || 0) * 1.7, cyc = o && o.cyc != null ? o.cyc : null;
    reset(U);
    if (name === 'rest') {
      // Wings folded back flat over the tail, legs splayed and gripping, jaws working slowly; a shiver now and then
      [['L', 1], ['R', -1]].forEach(function (w) {
        var s = w[1];
        U.wings['F' + w[0]].rotation.set(0, s * 1.42, -s * 0.06);
        U.wings['H' + w[0]].rotation.set(0, s * 1.36, -s * 0.1);
      });
      var tw = Math.max(0, Math.sin(t * 0.9 + ph) - 0.93) * 6;
      U.wings.FL.rotation.z += tw * 0.2 * Math.sin(t * 60); U.wings.FR.rotation.z -= tw * 0.2 * Math.sin(t * 60);
      U.legs.forEach(function (l) {
        var s = l.side, fz = 1 - l.pair;   // 1 front, 0 middle, -1 hind
        aimLeg(l, n(s * 0.85, 0.3, fz * 0.55), n(s * 0.45, -0.8, fz * 0.45), n(s * 0.25, -0.35, fz * 0.9));
      });
      U.mandibles.forEach(function (md) { md.bone.rotation.y = md.side * (0.12 + 0.1 * Math.sin(t * 1.6 + ph)); });
      U.head.rotation.x = 0.05 * Math.sin(t * 0.7 + ph);
      return;
    }
    if (name === 'swarm') {
      var wb = wingsBeat(U, a.swarmBeat, o && o.amp != null ? o.amp : a.swarmAmp, a.swarmLift, t, ph, true, cyc);
      U.body.rotation.x = -a.pitchSwarm + 0.06 * wb;   // hangs upright, belly to the light
      U.head.rotation.x = 0.5;                                                                // face and jaws toward you
      U.abdomen.rotation.x = -0.3; U.abdomen2.rotation.x = -0.35 + 0.08 * Math.sin(t * 2.3 + ph); // tail curled under (D, E)
      // Mandibles snap: wide open, then shut hard
      var sn = (t * a.snap + ph * 0.3) % 1, open = sn < 0.75 ? 0.75 * Math.sin(sn / 0.75 * PI * 0.5) : 0.75 * (1 - (sn - 0.75) / 0.25) - 0.15;
      U.mandibles.forEach(function (md) { md.bone.rotation.y = md.side * open; });
      // Legs: body space while swarming, -y = toward the light, +z = up. Front and middle legs reach for it and claw
      U.legs.forEach(function (l, i) {
        var s = l.side, k = l.pair, c = 0.5 + 0.5 * Math.sin(t * 2 * PI * a.claw + ph + k * 1.3 + (s > 0 ? 0 : 1.1));
        if (k === 0) aimLeg(l, n(s * 0.45, -0.55, 0.65), lerpDir(n(s * 0.1, -0.85, 0.5), n(s * 0.25, -0.95, 0.05), c), lerpDir(n(-s * 0.1, -0.75, 0.6), n(-s * 0.5, 0.2, -0.8), c));
        else if (k === 1) aimLeg(l, n(s * 0.75, -0.6, 0.2), lerpDir(n(s * 0.25, -0.95, 0.15), n(s * 0.2, -0.7, -0.6), c), lerpDir(n(-s * 0.2, -0.9, 0.3), n(-s * 0.6, 0.1, -0.7), c));
        else aimLeg(l, n(s * 0.55, -0.35, -0.75), n(s * 0.15, -0.2, -1), n(-s * 0.2, -0.3, -0.9));                 // hind legs hang
      });
      return;
    }
    // fly
    var b = wingsBeat(U, a.flyBeat, o && o.amp != null ? o.amp : a.flapAmp, 0.25, t, ph, false, cyc);
    U.body.rotation.x = -0.15 + 0.05 * b;
    U.abdomen.rotation.x = -0.1 + 0.04 * Math.sin(2 * PI * a.flyBeat * t + ph + 1);
    U.mandibles.forEach(function (md) { md.bone.rotation.y = md.side * (0.2 + 0.15 * Math.sin(t * 3 + ph)); });
    U.legs.forEach(function (l) {   // dangling under it (E), swaying a little
      var s = l.side, fz = 1 - l.pair, sw = 0.12 * Math.sin(t * 2.4 + ph + l.pair);
      aimLeg(l, n(s * 0.6, -0.75, fz * 0.3 + sw), n(s * 0.12, -1, -0.25 + sw), n(-s * 0.3, -0.8, 0.25));
    });
  }

  // Rest on a wall (the only place they rest): belly against the wall, head up the wall
  var mtx = new THREE.Matrix4();
  function onWall(m, at, normal) {
    var y = normal.clone().normalize(), up = Math.abs(y.y) > 0.9 ? V(0, 0, -1) : V(0, 1, 0);
    var z = up.clone().addScaledVector(y, -up.dot(y)).normalize(), x = new THREE.Vector3().crossVectors(y, z);
    m.quaternion.setFromRotationMatrix(mtx.makeBasis(x, y, z));
    m.position.copy(at).addScaledVector(y, A().wallGap * m.userData.scale);
  }

  function hover(t, seed) {
    var j = A().jitter, s = seed || 0;
    var dart = Math.pow(Math.max(0, Math.sin(t * 1.3 + s * 4.1)), 12);
    return V(
      j * (Math.sin(t * 1.7 + s) + 0.5 * Math.sin(t * 4.3 + s * 2) + 1.2 * dart * Math.sin(s * 7)),
      j * (0.8 * Math.sin(t * 2.1 + s * 3) + 0.4 * Math.sin(t * 5.9 + s)),
      j * (0.7 * Math.sin(t * 1.3 + s * 5) + 0.9 * dart * Math.cos(s * 7)));
  }

  function face(m, from, to) { m.quaternion.identity(); m.rotation.set(0, Math.atan2(to.x - from.x, to.z - from.z), 0); }

  function dust(parent, at, hex, wingspan) {
    var a = A(), cnt = a.dustCount, span = wingspan || 0.25, pos = new Float32Array(cnt * 3), vel = [];
    for (var i = 0; i < cnt; i++) {
      vel.push(V(Math.random() - 0.5, Math.random() - 0.35, Math.random() - 0.5).normalize().multiplyScalar(span * (0.8 + Math.random() * 2.2)));
      pos[i * 3] = at.x + (Math.random() - 0.5) * span * 0.3; pos[i * 3 + 1] = at.y + (Math.random() - 0.5) * span * 0.2; pos[i * 3 + 2] = at.z + (Math.random() - 0.5) * span * 0.3;
    }
    var g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    var mat = new THREE.PointsMaterial({ color: hex, size: span * 0.09, transparent: true, opacity: 0.95, depthWrite: false });
    var pts = new THREE.Points(g, mat); parent.add(pts);
    var age = 0;
    return {
      update: function (dt) {
        age += dt;
        var k = age / a.dustTime;
        for (var i = 0; i < cnt; i++) {
          var v = vel[i]; v.multiplyScalar(Math.pow(0.04, dt)); v.y -= 0.05 * dt;
          pos[i * 3] += v.x * dt; pos[i * 3 + 1] += v.y * dt; pos[i * 3 + 2] += v.z * dt;
        }
        g.attributes.position.needsUpdate = true;
        mat.opacity = 0.95 * Math.max(0, 1 - k * k);
        mat.size = span * (0.09 + 0.08 * k);
        if (k >= 1) { parent.remove(pts); g.dispose(); mat.dispose(); return false; }
        return true;
      }
    };
  }

  return { pose: pose, onWall: onWall, hover: hover, face: face, dust: dust };
})();
