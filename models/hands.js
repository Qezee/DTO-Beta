// Simple low-poly gloved hands and forearms for the first-person weapons (3D Assets, 2026-11-10).
// Hands.make('right' | 'left') -> THREE.Group. The wrist is at the origin; in the hand's own space the
// fingers point along -z, the palm faces -y, the thumb is on -x for the right hand and +x for the left
// (the left hand is built mirrored, not scaled by -1, so joints can be aimed with lookAt).
// Named pivots (userData.parts): arm, f0_0 .. f3_2 (index .. pinky, three joints each), th0, th1, th2.
//
// Hands.grip(hand, spec) places a hand on a weapon by aiming every joint at points around the grip.
// The hand's parent must be at the weapon's origin with no rotation while this runs (the viewer and
// the game call it once, before the weapon is placed). All points are in the weapon's space (metres).
// spec = {
//   grip: { top: [x,y,z] (centre of the grip's cross-section at y = 0), down: [x,y,z] (grip axis, downward),
//           hx: half width, hf: half depth (front to back), r: corner radius,
//           along: true = rows are distances along 'down' from 'top' (for a grip that isn't upright, like a handguard),
//           fw: [x,y,z] the grip's "front" (fingers wrap toward it); left out, it is the forward side of an upright grip },
//   rows: [4 y values] finger heights (index .. pinky), or distances along the axis with 'along', side: 'right' | 'left' (where the knuckles sit),
//   off: extra gap from the grip surface (the left hand wraps over the right hand's fingers),
//   knuckleBack: how far behind the front edge the knuckles sit, palm: [x,y,z] palm normal (into the grip),
//   knuckleSide: +1 / -1 puts the knuckles on +X / -X of the grip (default: the hand's own side),
//   walk: +1 / -1 the way the fingers wrap the outline (default: the hand's own side),
//   fingers: { i: [[x,y,z] x 3] } explicit targets for a finger (the index on the trigger),
//   thumb: [[x,y,z] x 3] targets for the three thumb joints, elbow: [x,y,z] where the forearm points }
var Hands = (function () {
  var FINGER_X = [-0.028, -0.0095, 0.0095, 0.027]; // index .. pinky across the knuckles (right hand)
  var FINGER_LEN = [0.042, 0.026, 0.021], FINGER_SCALE = [0.95, 1.0, 0.95, 0.78];
  var PALM = { w: 0.082, t: 0.027, l: 0.085 }, KNUCKLE_Z = -PALM.l + 0.004;
  var FINGER_HALF = 0.009;

  function make(side) {
    var K = WeaponKit, b = K.builder(), m = side === 'left' ? -1 : 1, i, j;
    b.add('root', 'glove', 'glove', K.box(PALM.w, PALM.t, PALM.l, 0.006), [0, 0, -PALM.l / 2]);
    b.add('root', 'glove', 'glove', K.box(PALM.w * 0.9, PALM.t * 0.8, 0.02, 0.005), [0.002 * m, 0.002, -0.004]);
    for (i = 0; i < 4; i++) {
      var s = FINGER_SCALE[i], w = i === 3 ? 0.016 : 0.0185, prev = 'root';
      for (j = 0; j < 3; j++) {
        var name = 'f' + i + '_' + j, len = FINGER_LEN[j] * s;
        b.pivot(name, prev, j ? [0, 0, -FINGER_LEN[j - 1] * s] : [FINGER_X[i] * m, -0.001, KNUCKLE_Z]);
        b.add(name, 'glove', 'glove', K.box(w * (1 - j * 0.06), 0.018 * (1 - j * 0.08), len + 0.004, 0.004), [0, 0, -len / 2]);
        prev = name;
      }
    }
    b.pivot('th0', 'root', [-0.03 * m, -0.008, -0.026]);
    b.add('th0', 'glove', 'glove', K.box(0.024, 0.024, 0.04, 0.006), [0, 0, -0.018]);
    b.pivot('th1', 'th0', [0, 0, -0.038]);
    b.add('th1', 'glove', 'glove', K.box(0.021, 0.02, 0.032, 0.004), [0, 0, -0.015]);
    b.pivot('th2', 'th1', [0, 0, -0.03]);
    b.add('th2', 'glove', 'glove', K.box(0.019, 0.018, 0.026, 0.004), [0, 0, -0.012]);
    b.pivot('arm', 'root', [0, 0.001, 0]);
    b.add('arm', 'glove', 'cuff', K.cyl(0.032, 0.05, 8, 0.03), [0, 0, 0.02], null, { scale: [1.15, 0.8, 1] });
    b.add('arm', 'cloth', 'sleeve', K.cyl(0.041, 0.3, 8, 0.035), [0, 0, 0.19], null, { scale: [1.1, 0.86, 1] });
    b.add('arm', 'cloth', 'sleeve', K.cyl(0.038, 0.02, 8, 0.038), [0, 0, 0.05], null, { scale: [1.12, 0.86, 1] });
    var g = b.build('hand-' + side);
    g.userData.side = side;
    if (side === 'left' && window.Watch && window.CONFIG && CONFIG.watch) Watch.attach(g); // 2026-11-18 (Laurent): the wrist watch on every left forearm
    return g;
  }

  var V = function (a) { return new THREE.Vector3(a[0], a[1], a[2]); };

  // Point a joint so its -z runs toward the target and its back (+y) faces 'up' (all in weapon space)
  function aim(o, target, up) {
    o.updateWorldMatrix(true, false);
    var p = new THREE.Vector3().setFromMatrixPosition(o.matrixWorld);
    o.up.copy(up);
    o.lookAt(p.clone().multiplyScalar(2).sub(target)); // lookAt turns +z toward the point: aim at the mirror
    o.updateMatrixWorld(true);
  }

  // Rounded-rectangle outline of the grip's cross-section at height y, pushed out by 'grow'.
  // Returns points in order going forward along the right side, across the front, back along the left side,
  // across the back (a closed loop), each with its outward normal.
  function outline(G, y, grow) {
    var down = V(G.down).normalize(), top = V(G.top), t = G.along ? y : y / down.y, c = top.clone().addScaledVector(down, t);
    var X, Fw;
    if (G.fw) { // any axis (a handguard): G.fw is the grip's "front", where the fingers wrap to
      Fw = V(G.fw); Fw.addScaledVector(down, -Fw.dot(down)).normalize(); X = new THREE.Vector3().crossVectors(Fw, down).normalize();
    } else {
      X = new THREE.Vector3(1, 0, 0); Fw = new THREE.Vector3().crossVectors(down, X).normalize(); // forward, square to the axis
      if (Fw.z > 0) Fw.negate();
    }
    var hx = G.hx + grow, hf = G.hf + grow, r = Math.min(G.r + grow, hx, hf), pts = [], k;
    // corners: front-right, front-left, back-left, back-right (angles of the arcs around each corner)
    var corners = [[hx - r, hf - r, -0.5 * Math.PI, 0], [-(hx - r), hf - r, 0, 0.5 * Math.PI], [-(hx - r), -(hf - r), 0.5 * Math.PI, Math.PI], [hx - r, -(hf - r), Math.PI, 1.5 * Math.PI]];
    corners.forEach(function (cn) {
      for (k = 0; k <= 4; k++) {
        // a = 0: the normal points forward; a > 0 turns it toward -x
        var a = cn[2] + (cn[3] - cn[2]) * k / 4, nx = -Math.sin(a), nf = Math.cos(a);
        var px = cn[0] + nx * r, pf = cn[1] + nf * r;
        pts.push({ p: c.clone().addScaledVector(X, px).addScaledVector(Fw, pf), n: X.clone().multiplyScalar(nx).addScaledVector(Fw, nf).normalize() });
      }
    });
    // start of the loop: the back-right corner's end (normal +x), so walking forward starts on the right side
    return { pts: pts.slice(-1).concat(pts.slice(0, -1)), centre: c, X: X, Fw: Fw, down: down };
  }
  // Walk the outline from the point nearest 'from' in the given direction (+1 forward on the right side)
  function walk(O, from, dist, dir) {
    var P = O.pts, n = P.length, best = 0, bd = 1e9, i;
    for (i = 0; i < n; i++) { var d = P[i].p.distanceTo(from); if (d < bd) { bd = d; best = i; } }
    var left = dist, cur = P[best].p.clone(), idx = best;
    for (var guard = 0; guard < n * 2; guard++) {
      var nxt = (idx + dir + n) % n, seg = P[nxt].p.distanceTo(cur);
      if (seg >= left) { var q = cur.clone().lerp(P[nxt].p, left / seg); return { p: q, n: P[idx].n.clone().lerp(P[nxt].n, left / seg).normalize() }; }
      left -= seg; cur = P[nxt].p.clone(); idx = nxt;
    }
    return { p: cur, n: P[idx].n.clone() };
  }

  function grip(hand, s) {
    var P = hand.userData.parts, side = hand.userData.side, G = s.grip, m = side === 'left' ? -1 : 1, i, j;
    var down = V(G.down).normalize(), up = down.clone().negate();
    // Hand frame: index side toward the top of the grip, palm toward the grip, fingers forward
    var N = V(s.palm).normalize(); N.addScaledVector(up, -N.dot(up)).normalize();
    var Xh = up.clone().multiplyScalar(-m), Yh = N.clone().negate(), Zh = new THREE.Vector3().crossVectors(Xh, Yh).normalize();
    Yh.crossVectors(Zh, Xh).normalize();
    hand.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(Xh, Yh, Zh));
    // Knuckles: on the start side of the grip, between the middle and ring rows, knuckleBack behind the front
    var hMid = (s.rows[1] + s.rows[2]) / 2, O = outline(G, hMid, FINGER_HALF + (s.off || 0));
    var hx = G.hx + FINGER_HALF + (s.off || 0), hf = G.hf + FINGER_HALF + (s.off || 0);
    var ks = s.knuckleSide || (side === 'left' ? -1 : 1); // which side of X the knuckles sit on
    var knuck = O.centre.clone().addScaledVector(O.X, hx * ks).addScaledVector(O.Fw, hf - s.knuckleBack);
    var local = new THREE.Vector3(0, -0.001, KNUCKLE_Z).applyQuaternion(hand.quaternion);
    hand.position.copy(knuck).sub(local);
    hand.updateMatrixWorld(true);
    // Fingers wrap the outline from the knuckle side toward the front
    var dir = s.walk || (side === 'left' ? -1 : 1);
    for (i = 0; i < 4; i++) {
      var ex = s.fingers && s.fingers[i], Oi = outline(G, s.rows[i], FINGER_HALF + (s.off || 0)), along = 0;
      for (j = 0; j < 3; j++) {
        var joint = P['f' + i + '_' + j], len = FINGER_LEN[j] * FINGER_SCALE[i], tgt, nrm;
        joint.rotation.set(0, 0, 0); joint.updateMatrixWorld(true);
        var at = new THREE.Vector3().setFromMatrixPosition(joint.matrixWorld);
        if (ex) { tgt = V(ex[j]); nrm = ex.up ? V(ex.up) : new THREE.Vector3(m, 0.2, 0).normalize(); }
        else { var w = walk(Oi, at, len, dir); tgt = w.p; nrm = w.n; }
        aim(joint, tgt, nrm);
      }
    }
    // Thumb: explicit targets
    if (s.thumb) ['th0', 'th1', 'th2'].forEach(function (nm, k) {
      P[nm].rotation.set(0, 0, 0); P[nm].updateMatrixWorld(true);
      aim(P[nm], V(s.thumb[k]), V(s.thumbUp || [0, 1, 0]).normalize());
    });
    // Forearm toward the elbow: +z of the arm pivot runs along the forearm
    if (s.elbow) {
      var arm = P.arm; arm.rotation.set(0, 0, 0); arm.updateWorldMatrix(true, false);
      arm.up.copy(up); arm.lookAt(V(s.elbow)); arm.updateMatrixWorld(true);
    }
  }

  // ---- Upper arms (2026-11-12): the forearm sleeve ends at the elbow (arm-local z ~0.34), which showed in big melee
  // swings and sprint poses. upperArm(hand, holder) adds a sleeve from the elbow to a shoulder point fixed in the
  // camera's space (CONFIG.weaponModels.arms), behind the screen plane, so the arm always runs off screen.
  // holder: the viewmodel group on the camera (the sleeve lives there, so the hand's own pose never bends it).
  // animated: the hand's arm is posed by something else every frame (the left hand of a gun, by ViewAnim), so its
  // forearm is not put back to the grip's rest direction before the elbow solve
  function upperArm(hand, holder, animated) {
    var K = WeaponKit, b = K.builder(), A = CONFIG.weaponModels.arms;
    // length 1 along +z (scaled each frame), thin end (elbow) at z = 0
    b.add('root', 'cloth', 'sleeve', K.cyl(A.shoulderRadius, 1, 8, A.elbowRadius), [0, 0, 0.5], null, { scale: [1.1, 0.88, 1] });
    var m = b.build('upper-' + hand.userData.side);
    m.traverse(function (o) { if (o.material && hand.userData.noDepth) { o.material.depthTest = false; o.renderOrder = 10; } });
    holder.add(m);
    return { hand: hand, mesh: m, side: hand.userData.side, rest: hand.userData.parts.arm.quaternion.clone(), animated: !!animated };
  }
  var tmpE = new THREE.Vector3(), tmpS = new THREE.Vector3(), tmpL = new THREE.Vector3(), tmpW = new THREE.Vector3(), tmpP = new THREE.Vector3();
  // Each frame, after the viewmodel is posed. arms: [upperArm(...)], camera: the eye camera.
  // ik (0..1, 2026-11-12): how much the forearm turns toward a solved elbow instead of staying rigid with the hand.
  // Two-bone solve: wrist (fixed by the hand) and shoulder (camera space), forearm length as modelled, upper arm
  // A.upper; the elbow bends toward A.pole (down and out). A rigid forearm swung the elbow far out in big swings.
  function updateArms(arms, camera, ik) {
    if (!arms || !arms.length) return;
    var A = CONFIG.weaponModels.arms;
    camera.updateMatrixWorld(true);
    arms.forEach(function (u) {
      var arm = u.hand.userData.parts.arm, show = u.hand.visible && u.mesh.parent && u.mesh.parent.visible;
      u.mesh.visible = !!show; if (!show) return;
      if (!u.animated) arm.quaternion.copy(u.rest);
      var left = u.side === 'left';
      camera.localToWorld(tmpS.fromArray(left ? A.left : A.right));
      if (ik > 0) {
        arm.updateMatrixWorld(true);
        arm.getWorldPosition(tmpW); arm.localToWorld(tmpE.set(0, 0, A.elbow));
        var L1 = tmpW.distanceTo(tmpE), L2 = A.upper, d = tmpW.distanceTo(tmpS);
        var dir = tmpS.clone().sub(tmpW).normalize(), el;
        if (d >= L1 + L2 - 1e-6) el = tmpW.clone().addScaledVector(dir, L1);
        else {
          var a = (L1 * L1 - L2 * L2 + d * d) / (2 * d), h = Math.sqrt(Math.max(0, L1 * L1 - a * a));
          var pole = tmpP.fromArray(left ? A.poleLeft : A.poleRight).transformDirection(camera.matrixWorld);
          pole.addScaledVector(dir, -pole.dot(dir)).normalize();
          el = tmpW.clone().addScaledVector(dir, a).addScaledVector(pole, h);
        }
        arm.lookAt(tmpE.lerp(el, Math.min(1, ik))); // +z of the arm pivot runs along the forearm
        arm.updateMatrixWorld(true);
      }
      arm.localToWorld(tmpE.set(0, 0, A.elbow));
      var holder = u.mesh.parent;
      u.mesh.position.copy(holder.worldToLocal(tmpL.copy(tmpE)));
      var far = holder.worldToLocal(tmpS.clone());
      u.mesh.scale.set(1, 1, Math.max(0.01, u.mesh.position.distanceTo(far)));
      u.mesh.lookAt(tmpS); // +z toward the shoulder (world point)
    });
  }

  return { make: make, grip: grip, upperArm: upperArm, updateArms: updateArms };
})();
