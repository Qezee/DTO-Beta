// HeldView (Round 49 step 3, 2026-11-11): the item you hold, in your right hand, in first person.
// HeldView.init(camera) once; show(it) builds the item's picked model with a gloved right hand; hide(); update(dt, use, turn)
// where use is 0..1 through a med's use time (or -1 when not using). Draws in the weapon pass (camera layer
// CONFIG.weaponModels.layer), like the weapons, so it never pokes into walls and the R143 fill light reaches it.
// Two holds (CONFIG.held): "fist" for slim items (injectors, bottles, cells, keycards): the item stands up in a closed
// hand like the Shiv; "edge" for wide ones (pouches, ammo boxes): it stands up too, gripped by its near edge like a book.
var HeldView = (function () {
  var camera = null, rig = null, item = null, hold = 'fist', t = 0, raise = 0;
  function H() { return CONFIG.held; }

  function build(it) {
    var s = ItemLook.spec(it); if (!s) return null;
    var m = ItemLook.model(s); if (!m) return null;
    m.traverse(function (o) { if (o.name === 'glow') o.visible = false; });
    var g = new THREE.Group(), inner = new THREE.Group(); g.add(inner);
    var box = new THREE.Box3().setFromObject(m), sz = box.getSize(new THREE.Vector3()), c = box.getCenter(new THREE.Vector3());
    var hand = Hands.make('right');
    hold = Math.max(sz.y, sz.z) >= H().bigMin ? "big" : Math.min(sz.y, sz.z) <= H().fistMax ? "fist" : "edge"; // big: a wide flat item (Metal Plates), gripped by its edge, held low and turned edge-on
    {
      // Stand it up: the long side (x) goes up; the hand closes round it a third of the way up from the bottom.
      // A wide item (edge hold) is gripped by its near edge, like a book: it reaches forward past the fingers.
      var edge = hold === "edge" || hold === "big", hf = edge ? Math.min(sz.z / 2, H().edgeDepth) : Math.max(0.006, sz.z / 2);
      var up = new THREE.Group(); up.add(m); m.position.set(-c.x, -c.y, edge ? -c.z + hf - sz.z / 2 : -c.z); up.rotation.z = Math.PI / 2; inner.add(up);
      var len = sz.x, hx = Math.max(0.006, Math.min(sz.y / 2, H().edgeWidth)), gy = -len * 0.5 + len * H().fistAt;
      inner.add(hand);
      var rows = [-0.002, -0.018, -0.034, -0.048].map(function (d) { return gy + d; });
      Hands.grip(hand, {
        grip: { top: [0, gy + 0.004, 0], down: [0, -1, 0], hx: hx, hf: hf, r: Math.min(hx, hf) * 0.6 },
        rows: rows, side: 'right', knuckleBack: hf * 2 + 0.012, palm: [-0.95, 0, -0.2],
        thumb: [[-hx - 0.004, gy + 0.012, hf + 0.008], [-hx - 0.012, gy + 0.008, -0.004], [-hx * 0.5, gy + 0.006, -hf - 0.012]], thumbUp: [-0.3, 1, 0],
        elbow: [0.1, gy - 0.14, 0.36]
      });
    }
    g.traverse(function (o) { o.layers.set(CONFIG.weaponModels.layer); if (o.isMesh) o.frustumCulled = false; });
    g.userData = { hold: hold, size: sz };
    return g;
  }
  function pose(name) { return H().poses[hold][name]; }
  function place(p, k) { // p: { pos, rot } in camera space
    rig.position.fromArray(p.pos); rig.rotation.set(p.rot[0], p.rot[1], p.rot[2]);
  }
  function lerpPose(a, b, k) {
    return { pos: a.pos.map(function (v, i) { return v + (b.pos[i] - v) * k; }), rot: a.rot.map(function (v, i) { return v + (b.rot[i] - v) * k; }) };
  }

  return {
    init: function (cam) { camera = cam; },
    show: function (it) {
      this.hide();
      rig = build(it); item = it; t = 0; raise = 0;
      if (!rig) return false;
      camera.add(rig); place(pose('hip'));
      return true;
    },
    hide: function () { if (rig) { camera.remove(rig); rig.traverse(function (o) { if (o.isMesh) o.geometry.dispose(); }); } rig = null; item = null; },
    // use: 0..1 through a med (the item comes up to the chest and turns in), -1 otherwise; turn: 0..1 through a keycard unlocking a door (the swipe), -1 otherwise
    // work (2026-11-28, R1875): seconds into a Multitool repair (the tool reaches forward and works), -1 otherwise
    update: function (dt, use, turn, work, hidden) {
      if (!rig) return;
      rig.visible = !hidden; if (hidden) { raise = 0; return; } // hidden (2026-11-29): a pull-up, both hands on the ledge (no third arm); it comes back up after
      t += dt; raise = Math.min(1, raise + dt / H().raiseTime);
      var e = 1 - Math.pow(1 - raise, 3), from = pose('hip');
      var base = { pos: from.pos.map(function (v, i) { return i === 1 ? v - (1 - e) * 0.14 : v; }), rot: from.rot };
      if (use >= 0) {
        var k = Math.min(1, use / 0.25), back = use > 0.85 ? (use - 0.85) / 0.15 : 0, ku = (1 - Math.cos(Math.PI * k)) / 2;
        base = lerpPose(base, pose('use'), ku * (1 - back * 0.6));
      }
      if (turn >= 0) { // a keycard unlocking a door: it reaches up to the reader, swipes down, waits for the lock
        var K = H().keySwipe, ts = turn * CONFIG.doors.keyTime, ease = function (x) { x = Math.max(0, Math.min(1, x)); return (1 - Math.cos(Math.PI * x)) / 2; };
        var ke = ease(ts / K.reachTime), ks = ease((ts - K.reachTime) / K.swipeTime);
        var y = K.top * ke + (K.bottom - K.top) * ks;
        base = { pos: [base.pos[0] - K.left * ke, base.pos[1] + y, base.pos[2] - K.reach * ke],
          rot: base.rot.map(function (v, i) { return v + (K.rot[i] - v) * ke; }) };
      }
      if (work >= 0 && H().repairWork) { // a repair: reach in, then twist and jiggle
        var W = H().repairWork, kw = Math.min(1, work / W.inTime), ew = (1 - Math.cos(Math.PI * kw)) / 2;
        var tw = Math.sin(work * W.twistRate) * W.twist * kw, jg = Math.sin(work * W.jiggleRate) * W.jiggle * kw;
        base = { pos: [base.pos[0] - W.left * ew + jg, base.pos[1] + W.up * ew + jg * 0.6, base.pos[2] - W.reach * ew],
          rot: base.rot.map(function (v, i) { return v + W.rot[i] * ew + (i === 2 ? tw : 0); }) };
      }
      var bob = Math.sin(t * 1.7) * H().idleBob;
      rig.position.set(base.pos[0], base.pos[1] + bob, base.pos[2]); rig.rotation.set(base.rot[0], base.rot[1], base.rot[2]);
    },
    holding: function () { return item; },
    hold: function () { return rig ? rig.userData.hold : null; },
    rig: function () { return rig; }
  };
})();
