// SwimAnim (2026-11-27, Depot; swim-build-plan.md W3, R1683 A, R1684 A): the first-person stroke. Two gloved forearms
// (models/hands.js) on the camera, drawn in the world pass (not the weapon pass) so the water's surface and murk cover what is
// under it. Breaststroke at swim pace, front crawl on Sprint, slow sculling while you float still, hands on the edge while you
// climb out. Each wrist is placed by keyframes in camera space; the forearm points back at its shoulder, the palm turned by a
// roll per keyframe. Sets player.swimView = { y, pitch, roll } (the stroke's bob and rock), read by Player.eyeHeight and game.js render.
// Numbers: CONFIG.swim.anim. SwimAnim.init(camera); SwimAnim.update(dt, player); SwimAnim.state() for checks.
var SwimAnim = (function () {
  var camera = null, rig = null, hands = null, k = 0, crawlOdd = 0, lastPhase = 0, idleT = 0, last = null;
  var SHOULDER = [0.2, -0.34, 0.12];
  function A() { return CONFIG.swim.anim; }

  function build() {
    rig = new THREE.Group(); rig.name = 'swim-arms';
    hands = { r: Hands.make('right'), l: Hands.make('left') };
    [hands.r, hands.l].forEach(function (h) {
      var P = h.userData.parts || {};
      for (var i = 0; i < 4; i++) for (var j = 1; j < 3; j++) { var f = P['f' + i + '_' + j]; if (f) f.rotation.x = -0.18; } // a little cupped, pulling water
      h.scale.setScalar(A().scale);
      h.traverse(function (o) { if (o.isMesh) { o.frustumCulled = false; o.layers.set(0); } });
      rig.add(h);
    });
    rig.visible = false;
    camera.add(rig);
  }

  function lerp(a, b, t) { return a + (b - a) * t; }
  function lerp3(a, b, t) { return [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)]; }
  function smooth(t) { return t * t * (3 - 2 * t); }
  // keys: [[u, pos, roll, pitch], ...] sorted, u in 0..1, the last wraps to the first
  function sample(keys, u) {
    u = u - Math.floor(u);
    for (var i = 0; i < keys.length; i++) {
      var a = keys[i], b = keys[(i + 1) % keys.length], ub = i + 1 < keys.length ? b[0] : 1 + b[0];
      if (u >= a[0] && u < ub) { var t = smooth((u - a[0]) / (ub - a[0])); return { pos: lerp3(a[1], b[1], t), roll: lerp(a[2], b[2], t), pitch: lerp(a[3], b[3], t) }; }
    }
    return { pos: keys[0][1], roll: keys[0][2], pitch: keys[0][3] };
  }
  function breastKeys() {
    var B = A().breast;
    return [[0, B.start, 0.3, 0.25], [0.2, B.glide, 0, 0], [0.42, [B.glide[0] + 0.06, B.glide[1], B.glide[2] + 0.02], 0.15, 0], [0.68, B.sweep, 1.1, -0.15], [0.86, B.tuck, 1.6, 0.4]];
  }
  function crawlKeys() {
    var C = A().crawl;
    return [[0, C.reach, 0.1, 0], [0.22, [C.reach[0] - 0.02, -0.3, -0.56], 0, -0.5], [0.45, C.pull, 0.3, -1.2], [0.58, [0.46, -0.32, 0.12], 1.2, -0.6], [0.8, C.over, 1.4, 0.3]];
  }
  function ledgePose(p) { // climbing out: both hands flat on the edge ahead, sinking down the view as you rise
    var u = Math.min(1, p.pull.t / p.pull.time);
    return { pos: [0.24, lerp(-0.08, -0.55, smooth(u)), lerp(-0.5, -0.3, u)], roll: 0, pitch: 0.1 };
  }
  var M = null, E = null, Q = null, QZ = null, QX = null, V0 = null, V1 = null, UP = null;
  function place(h, pose, mirror) {
    if (!M) { M = new THREE.Matrix4(); Q = new THREE.Quaternion(); QZ = new THREE.Quaternion(); QX = new THREE.Quaternion(); V0 = new THREE.Vector3(); V1 = new THREE.Vector3(); UP = new THREE.Vector3(0, 1, 0); E = new THREE.Vector3(); }
    var s = mirror ? -1 : 1, w = V0.set(pose.pos[0] * s, pose.pos[1], pose.pos[2]);
    var d = E.set(w.x - SHOULDER[0] * s, w.y - SHOULDER[1], w.z - SHOULDER[2]).normalize(); // fingers carry on from the forearm
    M.lookAt(w, V1.copy(w).add(d), UP); Q.setFromRotationMatrix(M); // +z = from the target back to the wrist: -z (fingers) along d
    QZ.setFromAxisAngle(V1.set(0, 0, 1), pose.roll * s); QX.setFromAxisAngle(V1.set(1, 0, 0), pose.pitch);
    h.quaternion.copy(Q).multiply(QZ).multiply(QX);
    h.position.copy(w);
  }

  function update(dt, p) {
    if (!camera) return;
    var on = !!(p && (p.swimming || (p.pull && p.pull.fromWater)) && !(p.waterArmed && !(p.pull && p.pull.fromWater)) && !p.under && !p.waterPistol); // 2026-11-29: no stroke arms with a pistol out (R2016); 2026-11-27 Whipfins: no stroke while held or with the melee weapon out
    k = Math.max(0, Math.min(1, k + (on ? 1 : -1) * A().blend * dt));
    if (!rig && on) build();
    if (!rig) { if (p) p.swimView = null; return; }
    rig.visible = k > 0.01;
    if (!rig.visible) { if (p) p.swimView = null; last = null; return; }
    var view = { y: 0, pitch: 0, roll: 0 }, R, L, sw = p.swim;
    if (p.pull && p.pull.fromWater) { R = L = ledgePose(p); }
    else if (sw && sw.moving && sw.style === 'crawl') {
      if (sw.phase < lastPhase - 0.5) crawlOdd = 1 - crawlOdd; // one arm's stroke ended: the other arm's turn
      var u = (crawlOdd + sw.phase) / 2, keys = crawlKeys();
      R = sample(keys, u); L = sample(keys, u + 0.5);
      view.roll = A().crawl.roll * Math.sin(u * Math.PI * 2); view.y = A().crawl.bob * Math.sin(u * Math.PI * 4);
    } else if (sw && sw.moving) {
      R = L = sample(breastKeys(), sw.phase);
      var B = A().breast; view.y = B.bob * Math.sin((sw.phase - 0.45) * Math.PI * 2); view.pitch = -B.pitch * Math.sin((sw.phase - 0.45) * Math.PI * 2); // the head lifts to breathe as the arms sweep
    } else {
      var I = A().idle; idleT += dt;
      var sx = Math.sin(idleT * Math.PI * 2 / I.period);
      R = { pos: [I.pos[0] + I.tread * sx, I.pos[1], I.pos[2]], roll: 0.5 * sx, pitch: 0 }; L = { pos: [I.pos[0] + I.tread * sx, I.pos[1], I.pos[2]], roll: 0.5 * sx, pitch: 0 };
      view.y = I.bob * Math.sin(idleT * Math.PI * 2 / I.period * 0.5);
    }
    if (sw) lastPhase = sw.moving ? sw.phase : 0;
    // coming in and going out: the arms rise from (sink to) under the view
    var drop = (1 - k) * 0.5;
    place(hands.r, { pos: [R.pos[0], R.pos[1] - drop, R.pos[2]], roll: R.roll, pitch: R.pitch }, false);
    place(hands.l, { pos: [L.pos[0], L.pos[1] - drop, L.pos[2]], roll: L.roll, pitch: L.pitch }, true);
    view.y *= k; view.pitch *= k; view.roll *= k;
    p.swimView = view;
    last = { r: R.pos.slice(), l: [-L.pos[0], L.pos[1], L.pos[2]], view: view, k: k };
  }

  return {
    init: function (cam) { camera = cam; },
    update: update,
    rig: function () { return rig; }, // checks: the arms' group (on the camera)
    state: function () { return last ? { k: +last.k.toFixed(2), r: last.r.map(function (v) { return +v.toFixed(3); }), l: last.l.map(function (v) { return +v.toFixed(3); }), viewY: +last.view.y.toFixed(3), roll: +last.view.roll.toFixed(3), visible: !!(rig && rig.visible) } : null; }
  };
})();
