// Climb hands (Animation, 2026-11-28, Laurent: "make an animation only seen from player's POV for the mantling interaction").
// During a ledge grab's pull-up (rules/climb.js, Player pullStep) both gloved hands come up from under the view and slap onto
// the edge, stay planted on the top while you rise, push you over it (so they slide away under the view as you go), lift off
// and drop out of sight. They are placed in the world (the edge the rules found, pull.edge) and drawn in the weapon pass
// (CONFIG.weaponModels.layer), so they never sink into the ledge. Numbers: CONFIG.climb.view.hands.
//
// ClimbHands.build(camera)                          once: a right and a left open gloved hand, each on its own rig on the camera
// ClimbHands.place(rigs, camera, pull, C, dt) -> the upper arms to solve this frame (Hands.updateArms), or null (both hidden)
var ClimbHands = (function () {
  function smooth(t) { t = t < 0 ? 0 : t > 1 ? 1 : t; return t * t * (3 - 2 * t); }
  function share(u, a, b) { return Math.max(0, Math.min(1, (u - a) / (b - a))); }

  function one(camera, side) {
    var WM = CONFIG.weaponModels, g = new THREE.Group(), h = Hands.make(side);
    g.add(h);
    var upper = WM.arms ? [Hands.upperArm(h, g)] : [];
    g.traverse(function (o) { o.layers.set(WM.layer); });
    g.visible = false;
    camera.add(g);
    return { g: g, hand: h, upper: upper, side: side, pressed: null };
  }
  function build(camera) { return [one(camera, 'right'), one(camera, 'left')]; }

  // Fingers flat on the top, each joint bent a little (the fingertips press down: -x turns toward the palm)
  function press(rig, a) {
    if (rig.pressed === a) return;
    var P = rig.hand.userData.parts;
    for (var i = 0; i < 4; i++) for (var j = 0; j < 3; j++) P['f' + i + '_' + j].rotation.set(-a, 0, 0);
    rig.pressed = a;
  }

  var vA = new THREE.Vector3(), vS = new THREE.Vector3(), vX = new THREE.Vector3(), vY = new THREE.Vector3(0, 1, 0), vZ = new THREE.Vector3();
  var mB = new THREE.Matrix4(), qW = new THREE.Quaternion(), qC = new THREE.Quaternion();

  function hideAll(rigs) { rigs.forEach(function (r) { r.g.visible = false; }); return null; }

  function place(rigs, camera, pull, C, dt) {
    if (!rigs) return null;
    var V = C && C.view, H = V && V.hands, e = pull && pull.edge;
    if (!V || !V.on || !H || !e) return hideAll(rigs);
    var u = Math.max(0, Math.min(1, pull.t / pull.time));
    if (u >= H.gone) return hideAll(rigs);
    camera.updateMatrixWorld(true);
    camera.getWorldQuaternion(qC).invert();
    var nx = e.nx, nz = e.nz, rx = -nz, rz = nx, top = pull.to.y, out = [];
    if (pull.handIn === undefined) { // once, at the grab: how far onto the top the hands reach, and how far the view tips down to see them
      var f = pull.from, eye = f.y + CONFIG.player.eyeHeight, d0 = (e.x - f.x) * nx + (e.z - f.z) * nz;
      var v = eye - H.shoulderDrop - top, hz = v < H.armReach ? Math.sqrt(H.armReach * H.armReach - v * v) : 0;
      pull.handIn = Math.max(H.inset, Math.min(H.maxIn, hz - d0));
      var HD = V.head, below = Math.atan2(eye - top, Math.max(0.05, d0 + pull.handIn)), half = camera.fov * Math.PI / 360;
      pull.nod = HD ? Math.max(0, Math.min(HD.maxNod, below - (half - HD.margin))) : 0; // game.js climbHead
    }
    rigs.forEach(function (rig) {
      var m = rig.side === 'left' ? -1 : 1;
      // Where the heel of the hand sits: past the edge on the top, apart to its side, kept on the box's top
      var ax = e.x + nx * pull.handIn + rx * m * H.apart, az = e.z + nz * pull.handIn + rz * m * H.apart, B = e.box;
      if (B) { ax = Math.max(B.minX + 0.03, Math.min(B.maxX - 0.03, ax)); az = Math.max(B.minZ + 0.03, Math.min(B.maxZ - 0.03, az)); }
      vA.set(ax, top + 0.014, az);
      // Coming up from under the view, and dropping back there after the release
      vS.fromArray(H.start); vS.x *= m; camera.localToWorld(vS);
      var land = smooth(share(u, 0, H.reach)), off = smooth(share(u, H.release, H.gone));
      if (u < H.reach) vA.lerpVectors(vS, vA, 1 - (1 - land) * (1 - land));                       // eased out onto the edge
      else if (u > H.release) { vA.y += H.lift * Math.min(1, off * 2); vA.lerp(vS, off * off); } // lift off, then away under the view
      if (u >= H.reach && u < H.reach + 0.08) vA.y -= H.slap * Math.sin(Math.PI * share(u, H.reach, H.reach + 0.08)); // the slap
      // Turn: fingers forward onto the top, turned in a little; back of the hand up. Hand -z = the fingers, +y = its back.
      var ti = H.turnIn * m, c = Math.cos(ti), s = Math.sin(ti);
      var fx = nx * c - rx * s, fz = nz * c - rz * s;
      vZ.set(-fx, 0, -fz); vX.crossVectors(vY, vZ);
      qW.setFromRotationMatrix(mB.makeBasis(vX, vY, vZ));
      rig.g.visible = true;
      rig.g.position.copy(camera.worldToLocal(vA));
      rig.g.quaternion.copy(qC).multiply(qW);
      press(rig, H.press);
      out = out.concat(rig.upper);
    });
    return out;
  }

  return { build: build, place: place };
})();
