// Roach motion (R1, 2026-11-17). Numbers in CONFIG.roaches.anim. Works on RoachModel's bones (see roach-model.js).
//   RoachAnim.pose(roach, name, t, seed, opt)   name: 'hide' | 'alert' | 'run' | 'die'
//     hide:  sunk low, feet drawn in, antennae sweeping slowly with a twitch now and then
//     alert: the front lifts, antennae up and quivering (the moment it sees you, before it bolts)
//     run:   alternating tripods (three feet down at a time), body bouncing and rolling, antennae swept back.
//            opt.dist = metres travelled (drives the gait so the feet don't slide); without it t x CONFIG runSpeed.
//     die:   t = seconds since death: swells and shivers for CONFIG popTime, then returns false: hide it and start
//            RoachAnim.burst(parent, middle, scale), the blast of green particles (Laurent 2026-11-17)
//   Feet are solved with two-bone IK in body space (hip, knee, ankle) and the foot is laid toward the floor.
var RoachAnim = (function () {
  var PI = Math.PI, V = function (x, y, z) { return new THREE.Vector3(x, y, z); };
  var qa = new THREE.Quaternion(), qb = new THREE.Quaternion(), tmp = new THREE.Vector3(), tmp2 = new THREE.Vector3();
  var inv = new THREE.Matrix4();
  function A() { return CONFIG.roaches.anim; }
  function ease(k) { k = Math.max(0, Math.min(1, k)); return k * k * (3 - 2 * k); }

  // Two-bone IK: put the ankle at T (body space), knee bending up and out; lay the foot along 'footDir' (body space)
  function solve(l, T, footDir) {
    var H = l.hipP, d = tmp.copy(T).sub(H), dist = d.length();
    dist = Math.max(Math.abs(l.a - l.b) + 1e-3, Math.min(l.a + l.b - 1e-3, dist));
    var dir = d.normalize().clone();
    var hint = V(l.side, 1.2, 0).normalize(), perp = hint.sub(dir.clone().multiplyScalar(hint.dot(dir)));
    if (perp.lengthSq() < 1e-6) perp.set(0, 1, 0); perp.normalize();
    var cosA = (l.a * l.a + dist * dist - l.b * l.b) / (2 * l.a * dist), sinA = Math.sqrt(Math.max(0, 1 - cosA * cosA));
    var Kp = H.clone().addScaledVector(dir, l.a * cosA).addScaledVector(perp, l.a * sinA);
    var Tc = H.clone().addScaledVector(dir, dist);
    l.hip.quaternion.setFromUnitVectors(l.rest.f, tmp2.copy(Kp).sub(H).normalize());
    qa.copy(l.hip.quaternion).invert();
    l.knee.quaternion.setFromUnitVectors(l.rest.t, tmp2.copy(Tc).sub(Kp).normalize().applyQuaternion(qa));
    qb.copy(l.hip.quaternion).multiply(l.knee.quaternion).invert();
    l.foot.quaternion.setFromUnitVectors(l.rest.s, tmp2.copy(footDir || l.rest.s).normalize().applyQuaternion(qb));
  }
  // A target given in root space (feet on the floor) to body space, after the body bone has been moved
  function toBody(U, p) { U.body.updateMatrix(); inv.copy(U.body.matrix).invert(); return p.clone().applyMatrix4(inv); }
  function restAnkleRoot(U, l) { return l.ankle.clone().add(U.bodyRest); }

  function reset(U) {
    U.bones.forEach(function (b) { b.quaternion.identity(); });
    U.body.position.copy(U.bodyRest); U.body.scale.set(1, 1, 1);
  }
  function antennae(U, yaw, pitch, curl, t, ph, quiver) {
    U.antennae.forEach(function (an) {
      var s = an.side, w = Math.sin(t * 1.3 + ph + s) * 0.18 + Math.sin(t * 0.47 + ph * 2) * 0.12;
      an.bones.forEach(function (b, i) {
        if (i === 0) b.rotation.set(-pitch, s * (yaw + w), 0);
        else b.rotation.set(curl * (0.6 + 0.2 * i) + (quiver ? Math.sin(t * 38 + i + s) * quiver : 0), s * w * 0.3, 0);
      });
    });
  }

  function pose(o, name, t, seed, opt) {
    var U = o.userData, a = A(), ph = (seed || 0) * 2.3, K = U.scale;
    reset(U);
    if (name === 'die') {
      // Laurent 2026-11-17: "explode in a blast of green particles". It swells and shivers for popTime, legs flaring;
      // returns false once it has burst (hide it then and start RoachAnim.burst at its middle)
      var k = Math.min(1, t / a.popTime), sw = 1 + a.swell * k * k;
      U.body.scale.set(sw, 1 + a.swell * 1.4 * k * k, sw);
      U.body.position.y += Math.sin(t * 90) * 0.006 * K * k;
      U.legs.forEach(function (l) { var T = restAnkleRoot(U, l); T.x += l.side * 0.12 * K * k; T.y += 0.1 * K * k; solve(l, toBody(U, T), V(l.side, 0.2, l.fz)); });
      antennae(U, -0.2, 0.6 * k, -0.1, t * 4, ph, 0.12);
      return t < a.popTime;
    }
    if (name === 'run') {
      var dist = opt && opt.dist !== undefined ? opt.dist : t * a.runSpeed, cyc = dist / (a.stride * K);
      U.body.position.y += Math.abs(Math.sin(2 * PI * cyc)) * a.bob * K;
      U.body.rotation.z = Math.sin(2 * PI * cyc) * a.roll;
      U.body.rotation.x = -0.02;
      U.legs.forEach(function (l) {
        var off = ((l.pair + (l.side > 0 ? 0 : 1)) % 2) * 0.5, p = (cyc + off) % 1;
        var T = restAnkleRoot(U, l), half = a.stride * K * 0.5;
        if (p < 0.5) T.z += half - (p / 0.5) * 2 * half;                    // stance: foot on the floor, sweeping back
        else { var q = (p - 0.5) / 0.5; T.z += -half + q * 2 * half; T.y += Math.sin(PI * q) * a.lift * K; } // swing forward, lifted
        T.x += l.side * 0.04 * K;
        solve(l, toBody(U, T), V(l.side, -0.15, l.fz * 0.9 - 0.15));
      });
      antennae(U, a.antennaSweep, 0.12, 0.15, t * 3, ph, 0.03);
      U.head.rotation.x = Math.sin(2 * PI * cyc * 2) * 0.03;
      return;
    }
    if (name === 'alert') {
      U.body.position.y += a.alertRise * K;
      U.body.rotation.x = -a.alertPitch;
      U.legs.forEach(function (l) { var T = restAnkleRoot(U, l); T.x += l.side * 0.05 * K; solve(l, toBody(U, T), V(l.side, -0.15, l.fz * 0.9 - 0.15)); });
      antennae(U, -0.1, 0.45, -0.05, t * 2.5, ph, 0.06);
      U.head.rotation.x = -0.08;
      return;
    }
    // hide: sunk low, feet drawn in toward the body, antennae sweeping slowly, a twitch now and then
    U.body.position.y -= a.crouch * K + Math.sin(t * 1.1 + ph) * 0.004 * K;
    U.legs.forEach(function (l) {
      var T = restAnkleRoot(U, l), hp = l.hipP.clone().add(U.bodyRest);
      T.x += (hp.x - T.x) * a.tuck; T.z += (hp.z - T.z) * a.tuck * 0.6;
      solve(l, toBody(U, T), V(l.side, -0.15, l.fz * 0.9 - 0.15));
    });
    var twitch = Math.max(0, Math.sin(t * 0.8 + ph) - 0.9) * 10;
    antennae(U, 0.05, 0.05, 0.1, t, ph, 0.05 * twitch);
  }

  // The death blast: green chunks flung out and up (falling, bouncing once or twice on the floor, shrinking away) and a
  // fine green spray. RoachAnim.burst(parent, at, scale, floorY) -> { update(dt) -> false when done } (floorY: where the chunks land, 2026-11-20). Numbers: CONFIG.roaches.anim.burst
  // 2026-11-28 (Laurent: "Killing roaches sometimes creates dips in frames"): the chunk geometry and material are made once and
  // shared by every burst (they were made and thrown away per kill), and warmGroup() puts one of each in the run start's warm-up
  // (Roaches.warmProbes), so the first kill no longer compiles shaders mid-fight.
  var shared = null;
  function sharedParts() {
    if (!shared) { var B = A().burst; shared = { geo: new THREE.IcosahedronGeometry(1, 0), mat: new THREE.MeshStandardMaterial({ color: B.colour, emissive: B.glow, roughness: 0.35, metalness: 0, flatShading: true }) }; }
    return shared;
  }
  function mistMat(K) { var B = A().burst; return new THREE.PointsMaterial({ color: B.mistColour, size: 0.05 * K, transparent: true, opacity: 0.9, depthWrite: false }); }
  function warmGroup() {
    var S = sharedParts(), g = new THREE.Group(), mesh = new THREE.InstancedMesh(S.geo, S.mat, 1), pg = new THREE.BufferGeometry();
    mesh.setMatrixAt(0, new THREE.Matrix4().makeScale(0.05, 0.05, 0.05)); mesh.frustumCulled = false;
    pg.setAttribute('position', new THREE.BufferAttribute(new Float32Array(3), 3));
    var pts = new THREE.Points(pg, mistMat(1)); pts.frustumCulled = false;
    g.add(mesh); g.add(pts); g.userData.warmProbe = true;
    return g;
  }
  function burst(parent, at, scale, floorY) {
    var fy = floorY || 0, B = A().burst, K = scale || 1, n = B.chunks, m = B.mist, rnd = Math.random;
    var S = sharedParts(), mat = S.mat, geo = S.geo;
    var mesh = new THREE.InstancedMesh(geo, mat, n); mesh.frustumCulled = false;
    var P = [], dummy = new THREE.Object3D();
    for (var i = 0; i < n; i++) {
      var dir = V(rnd() - 0.5, 0.35 + rnd() * 0.8, rnd() - 0.5).normalize(), sp = (B.speed[0] + rnd() * (B.speed[1] - B.speed[0])) * Math.sqrt(K);
      P.push({ p: at.clone().add(V((rnd() - 0.5) * 0.5 * K, (rnd() - 0.2) * 0.2 * K, (rnd() - 0.5) * 0.7 * K)), v: dir.multiplyScalar(sp),
        r: (B.chunkSize[0] + rnd() * (B.chunkSize[1] - B.chunkSize[0])) * K, spin: V(rnd(), rnd(), rnd()).multiplyScalar(12), rot: V(0, 0, 0), die: B.life * (0.55 + rnd() * 0.45) });
    }
    var mpos = new Float32Array(m * 3), mv = [];
    for (var q = 0; q < m; q++) {
      mv.push(V(rnd() - 0.5, rnd() * 0.9 - 0.1, rnd() - 0.5).normalize().multiplyScalar((1.5 + rnd() * 4) * Math.sqrt(K)));
      mpos[q * 3] = at.x; mpos[q * 3 + 1] = at.y; mpos[q * 3 + 2] = at.z;
    }
    var mg = new THREE.BufferGeometry(); mg.setAttribute('position', new THREE.BufferAttribute(mpos, 3));
    var mm = mistMat(K);
    var mist = new THREE.Points(mg, mm); mist.frustumCulled = false;
    parent.add(mesh); parent.add(mist);
    var age = 0;
    return {
      update: function (dt) {
        age += dt;
        for (var i = 0; i < n; i++) {
          var c = P[i];
          c.v.y -= B.gravity * dt; c.v.multiplyScalar(Math.pow(B.drag, dt));
          c.p.addScaledVector(c.v, dt);
          if (c.p.y < fy + c.r * 0.5) { c.p.y = fy + c.r * 0.5; c.v.y = -c.v.y * B.bounce; c.v.x *= 0.6; c.v.z *= 0.6; c.spin.multiplyScalar(0.5); }
          c.rot.addScaledVector(c.spin, dt);
          var life = Math.max(0, 1 - Math.max(0, age - c.die * 0.6) / (c.die * 0.4));
          dummy.position.copy(c.p); dummy.rotation.set(c.rot.x, c.rot.y, c.rot.z); dummy.scale.setScalar(Math.max(0.0001, c.r * life));
          dummy.updateMatrix(); mesh.setMatrixAt(i, dummy.matrix);
        }
        mesh.instanceMatrix.needsUpdate = true;
        for (var q = 0; q < m; q++) {
          var v = mv[q]; v.multiplyScalar(Math.pow(0.05, dt)); v.y -= 1.2 * dt;
          mpos[q * 3] += v.x * dt; mpos[q * 3 + 1] += v.y * dt; mpos[q * 3 + 2] += v.z * dt;
        }
        mg.attributes.position.needsUpdate = true;
        mm.opacity = 0.9 * Math.max(0, 1 - age / (B.life * 0.6));
        if (age >= B.life) { parent.remove(mesh); parent.remove(mist); mesh.dispose(); mg.dispose(); mm.dispose(); return false; } // geo, mat: shared, kept
        return true;
      }
    };
  }

  return { pose: pose, solve: solve, burst: burst, warmGroup: warmGroup };
})();
