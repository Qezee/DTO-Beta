// Candy bars in first person and on Pirates (2026-11-25, Laurent: Smoke Sensitive mode). The candy-bar side of smoking.js: the
// same rule states (SmokeRules with s.candy), drawn as a bar in a wrapper held in the right hand. The left hand tears the wrapper
// open (instead of the lighter), Fire held brings the bar to your mouth for bites, letting go munches (a small chewing bob), too
// many bites = the same cough, and the empty wrapper is thrown crumpled at the end. Pirates hold one in the left hand.
// Numbers and poses: CONFIG.smoking.candy (looks are placeholders [CLAUDE] until Laurent sets them).
// Smoking.init calls CandyView.init(camera, scene, vg, layer); Smoking.update calls update(dt, st) every frame (st null = none).
var CandyView = (function () {
  'use strict';
  var camera = null, scene = null, vg = null, layer = 1;
  var rig = null, bar = null, leftRig = null, torn = null, pinch = null, thrown = null;
  var t = 0, lastBites = 0, biteT = 9, chewT = -1, chewEnd = 0, coughBase = null, tossed = false;
  function K() { return CONFIG.smoking.candy; }
  function S() { return CONFIG.smoking; }
  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
  function ease(x) { x = clamp(x, 0, 1); return x * x * x * (x * (x * 6 - 15) + 10); }

  // ---- The bar (along +y, centred on y = 0): wrapper sealed, then the sleeve and the bar sticking out of it ----
  function dims() { var z = K().size; return { w: z.w, d: z.d, len: z.len, bottom: -z.len / 2, sleeve: -0.005 }; }
  function wrapColour(id) { var k = S().kinds && S().kinds[id]; return k && k.paper != null ? k.paper : 0xece8e0; }
  function box(w, h, d, col, phong) {
    var g = new THREE.BoxGeometry(w, h, d); g.translate(0, h / 2, 0);
    return new THREE.Mesh(g, phong ? new THREE.MeshPhongMaterial({ color: col, shininess: 40, specular: 0x333333 }) : new THREE.MeshLambertMaterial({ color: col }));
  }
  function makeBar(id) {
    var D = dims(), g = new THREE.Group(), wc = wrapColour(id), e = 0.0012;
    var sealed = box(D.w + e * 2, D.len + e * 2, D.d + e * 2, wc, true); sealed.position.y = D.bottom - e; g.add(sealed);
    var crimpTop = box(D.w + 0.004, 0.008, 0.0015, wc, true); crimpTop.position.y = -D.bottom + e; g.add(crimpTop);
    var crimpBot = box(D.w + 0.004, 0.008, 0.0015, wc, true); crimpBot.position.y = D.bottom - e - 0.008; g.add(crimpBot);
    var sleeve = box(D.w + e * 2, D.sleeve - D.bottom + e, D.d + e * 2, wc, true); sleeve.position.y = D.bottom - e; g.add(sleeve);
    var flaps = new THREE.Group(); flaps.position.y = D.sleeve; g.add(flaps); // the torn edge, peeled back front and back
    [1, -1].forEach(function (f) {
      var p = new THREE.Group(); p.position.z = f * (D.d / 2 + e); p.rotation.x = f * 0.55; flaps.add(p);
      var o = box(D.w + e * 2, 0.014, 0.0008, wc, true); o.position.z = f * 0.0004; p.add(o);
      var i = box(D.w + e * 2, 0.014, 0.0006, wc, true); i.position.z = -f * 0.0004; p.add(i); // the inside: the same pure colour (R1467)
    });
    var body = box(D.w, 1, D.d, K().bar); body.position.y = D.bottom; g.add(body);
    var nib = box(D.w * 0.6, 0.005, D.d * 0.92, K().bar); g.add(nib); // the bitten edge: a narrower step on top once bitten
    var top = new THREE.Object3D(); g.add(top);
    var ball = new THREE.Mesh(new THREE.IcosahedronGeometry(0.014, 0), new THREE.MeshPhongMaterial({ color: wc, shininess: 40, flatShading: true }));
    ball.scale.set(1.2, 0.8, 1); ball.visible = false; g.add(ball); // the empty wrapper, crumpled
    g.userData = { sealed: sealed, crimpTop: crimpTop, crimpBot: crimpBot, sleeve: sleeve, flaps: flaps, body: body, nib: nib, top: top, ball: ball, id: id };
    setLeft(g, 1, false); setOpen(g, false);
    return g;
  }
  function topY(left) { var D = dims(); return D.sleeve + (-D.bottom - D.sleeve) * clamp(left, 0, 1); }
  // left 1..0 of the bar; bitten: show the stepped edge
  function setLeft(g, left, bitten) {
    var u = g.userData, D = dims(), ty = topY(left), step = bitten && left > 0.02 ? 0.005 : 0;
    u.body.scale.y = Math.max(0.0005, ty - step - D.bottom); u.body.visible = left > 0.001;
    u.nib.visible = step > 0; u.nib.position.set(((u.nibX || 0)) * D.w * 0.2, ty - step, 0);
    u.top.position.y = ty; u.left = left;
  }
  function setOpen(g, open) {
    var u = g.userData; u.open = !!open;
    u.sealed.visible = !open; u.crimpTop.visible = !open; u.sleeve.visible = !!open; u.flaps.visible = !!open; u.body.visible = !!open && u.left > 0.001;
    if (!open) u.nib.visible = false;
  }
  function setColour(g, id) {
    var wc = wrapColour(id), u = g.userData; u.id = id;
    [u.sealed, u.crimpTop, u.crimpBot, u.sleeve, u.ball].forEach(function (m) { m.material.color.setHex(wc); });
    u.flaps.children.forEach(function (p) { p.children.forEach(function (m) { m.material.color.setHex(wc); }); });
  }
  function layered(o) { o.traverse(function (c) { c.layers.set(layer); if (c.isMesh) c.frustumCulled = false; }); return o; }

  // ---- The right hand round the wrapped lower half (the lighter's grip, mirrored), the bar's face to you ----
  function makeRig() {
    var g = new THREE.Group(), b = makeBar('cigarette'), hand = Hands.make('right'), D = dims();
    g.add(b); g.add(hand);
    var hx = D.w / 2, hf = D.d / 2, gy = -D.len * 0.14;
    Hands.grip(hand, {
      grip: { top: [0, gy, 0], down: [0, -1, 0], hx: hx, hf: hf, r: 0.003 },
      rows: [gy - 0.002, gy - 0.016, gy - 0.029, gy - 0.04], side: 'right', knuckleBack: hf * 2 + 0.01, palm: [0, 0, 1],
      thumb: [[-(hx + 0.01), gy - 0.01, -hf - 0.004], [-(hx + 0.004), gy + 0.016, hf * 0.3], [-hx * 0.35, gy + 0.03, hf + 0.004]], thumbUp: [0, 0.3, 1],
      elbow: [0.03, gy - 0.3, 0.06]
    });
    g.userData = { bar: b, hand: hand };
    return g;
  }
  // The left hand that tears the wrapper: a pinch, the torn-off end in its fingers
  function makeLeft() {
    var g = new THREE.Group(), hand = Hands.make('left'), P = hand.userData.parts || {};
    var curl = { f0: [-0.5, -0.6, -0.4], f1: [-0.9, -1.1, -0.8], f2: [-1.3, -1.4, -0.9], f3: [-1.35, -1.4, -0.9] };
    for (var i = 0; i < 4; i++) for (var j = 0; j < 3; j++) { var pv = P['f' + i + '_' + j]; if (pv) pv.rotation.x = curl['f' + i][j]; }
    if (P.th0) P.th0.rotation.set(-0.5, -0.6, 0); if (P.th1) P.th1.rotation.x = -0.35;
    g.add(hand);
    var tip = new THREE.Object3D(); tip.position.set(0, -0.006, -0.03); if (P.f0_2) P.f0_2.add(tip); else hand.add(tip);
    var D = dims(), piece = box(D.w + 0.004, 0.02, D.d + 0.003, 0xece8e0, true); piece.geometry.translate(0, -0.01, 0); piece.rotation.set(0.3, 0, 0.4); tip.add(piece);
    g.updateMatrixWorld(true);
    var at = new THREE.Vector3(); tip.getWorldPosition(at); g.worldToLocal(at);
    g.userData = { hand: hand, tip: tip, piece: piece, at: at };
    return g;
  }

  function init(cam, sc, viewGroup, wpLayer) {
    camera = cam; scene = sc; vg = viewGroup; layer = wpLayer;
    rig = layered(makeRig()); rig.visible = false; vg.add(rig); bar = rig.userData.bar;
    leftRig = layered(makeLeft()); leftRig.visible = false; vg.add(leftRig); torn = leftRig.userData.piece;
    thrown = { g: makeBar('cigarette'), vx: 0, vy: 0, vz: 0, t: 0, on: false, landed: false, spin: 0 };
    thrown.g.visible = false; scene.add(thrown.g);
  }
  function reset() { if (rig) rig.visible = false; if (leftRig) leftRig.visible = false; if (thrown) { thrown.on = false; thrown.g.visible = false; } chewT = -1; coughBase = null; }

  // ---- Poses: { pos: where the bar's top is (camera space), rot: Euler } ----
  var tq = null, te = null, tv = null;
  function target(o, pose, local) { // o.userData.tp / tq so that `local` (a point in o) lands on pose.pos
    tq = tq || new THREE.Quaternion(); te = te || new THREE.Euler(); tv = tv || new THREE.Vector3();
    var u = o.userData; u.tp = u.tp || new THREE.Vector3(); u.tq = u.tq || new THREE.Quaternion();
    u.tq.setFromEuler(te.set(pose.rot[0], pose.rot[1], pose.rot[2]));
    tv.copy(local).applyQuaternion(u.tq); u.tp.set(pose.pos[0] - tv.x, pose.pos[1] - tv.y, pose.pos[2] - tv.z);
  }
  function mix(a, b, k) { return { pos: a.pos.map(function (v, i) { return v + (b.pos[i] - v) * k; }), rot: a.rot.map(function (v, i) { return v + (b.rot[i] - v) * k; }) }; }
  function path(a, b, c, k) { k = clamp(k, 0, 1); return k < 0.5 ? mix(a, b, ease(k * 2)) : mix(b, c, ease(k * 2 - 1)); }
  function below(p, dy) { return { pos: [p.pos[0], p.pos[1] - dy, p.pos[2]], rot: p.rot }; }
  function follow(o, dt, rate, snap) { var u = o.userData; if (!u.tp) return; var k = snap ? 1 : 1 - Math.exp(-rate * dt); o.position.lerp(u.tp, k); o.quaternion.slerp(u.tq, k); }

  function start(id) {
    if (!rig) return;
    setColour(bar, id); setColour(thrown.g, id); torn.material.color.setHex(wrapColour(id));
    bar.userData.nibX = 0; setOpen(bar, false); setLeft(bar, 1, false); bar.userData.ball.visible = false;
    lastBites = 0; biteT = 9; chewT = -1; tossed = false;
  }

  function update(dt, st) {
    t += dt; throwStep(dt);
    if (chewT >= 0) { chewT += dt; if (chewT > chewEnd) chewT = -1; }
    var show = !!st && st.state !== 'done', was = rig.visible, V = K().view, M = S().view.smooth;
    rig.visible = show; leftRig.visible = false;
    if (!show) return;
    if (st.bites !== lastBites) { if (st.bites > lastBites) { biteT = 0; bar.userData.nibX = (Math.random() * 2 - 1); } lastBites = st.bites; }
    biteT += dt;
    var opened = st.state !== 'unlit' && (st.state !== 'open' || st.t >= K().tearAt);
    if (opened !== !!bar.userData.open) setOpen(bar, opened);
    setLeft(bar, st.paper, st.bites > 0);
    var pose = V.hip, bob = Math.sin(t * 1.7) * S().view.idleBob, rate = M.hand, SV = S().view;
    if (st.state === 'unlit' || st.state === 'hold') pose = below(V.hip, -bob);
    else if (st.state === 'open') {
      var k = st.t / K().openTime;
      pose = k < 0.25 ? mix(V.hip, V.open, ease(k / 0.25)) : k < 0.8 ? V.open : mix(V.open, V.hip, ease((k - 0.8) / 0.2));
      tearHand(st.t, dt, !was);
    } else if (st.state === 'drag') {
      pose = path(V.hip, V.rise, V.mouth, st.dragT / SV.toLipsTime); rate = M.toLips;
      if (biteT < 0.25) { var tug = Math.sin(Math.PI * biteT / 0.25) * 0.012; pose = { pos: [pose.pos[0], pose.pos[1] - tug * 0.6, pose.pos[2] - tug], rot: pose.rot }; } // pulled from the teeth
    } else if (st.state === 'exhale') {
      pose = path(V.mouth, V.rise, V.hip, st.t / SV.fromLipsTime); rate = M.toLips;
      if (st.lastBites > 0 && chewT < 0 && st.t < 0.05) { chewT = 0; chewEnd = SmokeRules.exhaleTime(S(), st.lastLen) - K().swallowLead; }
    } else if (st.state === 'cough') {
      var hacks = Smoking.coughHacks ? Smoking.coughHacks() : S().coughShake.kicks, sway = 0;
      hacks.forEach(function (kk) { var tt = st.t - kk; if (tt > 0) sway += Math.exp(-tt * 6) * Math.sin(tt * 18); });
      pose = path(V.mouth, V.rise, V.away, st.t / SV.fromLipsTime); pose = { pos: [pose.pos[0], pose.pos[1] + sway * 0.03, pose.pos[2] + sway * 0.015], rot: pose.rot }; rate = M.toLips;
    } else if (st.state === 'flick') { // the empty wrapper, crumpled, thrown; the hand drops away
      var ft = st.t / S().flickTime, at = V.tossAt;
      bar.userData.ball.visible = ft < at; [bar.userData.sleeve, bar.userData.flaps].forEach(function (m) { m.visible = false; }); bar.userData.body.visible = false; bar.userData.nib.visible = false;
      pose = ft < at ? mix(V.hip, V.toss, ease(ft / at)) : mix(V.toss, below(V.toss, 0.35), ease((ft - at) / (1 - at)));
      if (ft >= at && !tossed) { tossed = true; throwIt(true); }
      rate = M.flick;
    }
    if (st.state !== 'flick') { bar.userData.ball.visible = false; tossed = false; }
    target(rig, pose, bar.userData.top.position);
    follow(rig, dt, rate, !was);
  }
  // The left hand comes up, pinches the wrapper's end, tears it off at tearAt and takes it away down out of view
  var lv = null;
  function tearHand(s, dt, snap) {
    var T = K().tearAt, end = K().openTime * 0.8;
    if (s > end) return;
    leftRig.visible = true; torn.visible = s >= T;
    rig.updateMatrixWorld(true); lv = lv || new THREE.Vector3();
    bar.userData.top.getWorldPosition(lv); vg.worldToLocal(lv);
    var reach = [lv.x - 0.004, lv.y + 0.012, lv.z], from = [-0.12, -0.38, -0.24], away = [-0.08, lv.y + 0.07, lv.z - 0.02], gone = [-0.16, -0.42, -0.28];
    var p;
    if (s < T - 0.25) p = from.map(function (v, i) { return v + (reach[i] - v) * ease(s / Math.max(0.05, T - 0.25)); });
    else if (s < T) p = reach;
    else if (s < T + 0.3) p = reach.map(function (v, i) { return v + (away[i] - v) * ease((s - T) / 0.3); });
    else p = away.map(function (v, i) { return v + (gone[i] - v) * ease((s - T - 0.3) / Math.max(0.05, end - T - 0.3)); });
    target(leftRig, { pos: p, rot: [1.05, -0.55, 0.2] }, leftRig.userData.at); // fingers up toward the bar, the forearm down out of view
    follow(leftRig, dt, 18, snap || !leftRig.userData.shown); leftRig.userData.shown = true;
  }

  // ---- The thrown wrapper (or a bar put away early, still in its wrapper) ----
  function throwIt(crumpled) {
    var g = thrown.g, W = K().view.wrapper, u = g.userData, src = bar.userData;
    setColour(g, src.id); setOpen(g, true); setLeft(g, src.left, false);
    u.ball.visible = !!crumpled; u.sleeve.visible = !crumpled; u.flaps.visible = !crumpled; u.body.visible = !crumpled && src.left > 0.001; u.crimpBot.visible = !crumpled;
    (crumpled ? src.ball : rig).getWorldPosition(g.position); bar.getWorldQuaternion(g.quaternion);
    if (crumpled) g.position.sub(u.ball.position.clone().applyQuaternion(g.quaternion));
    var d = new THREE.Vector3(); camera.getWorldDirection(d);
    var rx = -d.z, rz = d.x, l = Math.hypot(rx, rz) || 1; rx /= l; rz /= l;
    thrown.vx = d.x * W.speed + rx * W.side; thrown.vz = d.z * W.speed + rz * W.side; thrown.vy = W.up + d.y * W.speed;
    thrown.t = 0; thrown.on = true; thrown.landed = false; thrown.spin = W.spin; g.visible = true;
  }
  function throwStep(dt) {
    if (!thrown || !thrown.on) return;
    var g = thrown.g, W = K().view.wrapper; thrown.t += dt;
    if (!thrown.landed) {
      thrown.vy -= 9.8 * dt; g.position.x += thrown.vx * dt; g.position.y += thrown.vy * dt; g.position.z += thrown.vz * dt;
      g.rotation.x += thrown.spin * dt; g.rotation.z += thrown.spin * 0.6 * dt;
      var floor = (typeof Smoking !== 'undefined' && Smoking.floorY) ? Smoking.floorY(g.position) : 0;
      if (g.position.y <= floor + 0.01) { g.position.y = floor + 0.01; thrown.landed = true; thrown.t = 0; g.rotation.set(Math.PI / 2, g.rotation.y, 0); }
    } else if (thrown.t > W.stay) { g.visible = false; thrown.on = false; }
  }
  // A bar put away once opened (weapon switch, another item): thrown in its wrapper, like a lit cigarette's butt
  function discard() { if (rig && rig.visible) { rig.updateMatrixWorld(true); throwIt(bar.userData.left <= 0.02); } rig.visible = false; leftRig.visible = false; }

  // The chewing bob while you munch (added to the view in render, like the cough shake), rad
  function shake() {
    if (chewT < 0) return { pitch: 0, roll: 0 };
    var k = Math.sin(Math.PI * 2 * chewT / K().munchEvery), fade = clamp((chewEnd - chewT) / 0.2, 0, 1);
    return { pitch: k * K().view.chew * fade, roll: 0 };
  }

  // ---- Pirates: the bar in the left hand; the hand comes up for bites (SmokeRules.pirateHand) ----
  function pirateAttach(model) {
    var u = model.userData, P = u.parts; if (!P || !P.handL) return null; if (u.candy) return u.candy;
    var id = (S().pirate && S().pirate.item) || S().item, g = makeBar(id);
    g.position.set(0, -0.075, 0.045); g.rotation.set(Math.PI / 2 - 0.3, 0, 0); g.scale.setScalar(1.15); // in the fist, its top toward the mouth when lifted [CLAUDE]
    setOpen(g, true); g.visible = false; P.handL.add(g); u.candy = g;
    return g;
  }
  function pirateView(model, s) {
    var u = model.userData; if (!u.candy) pirateAttach(model); if (!u.candy) return;
    var on = !!s && s.state !== 'done';
    u.candy.visible = on; if (!on) return;
    setLeft(u.candy, clamp(s.burn / S().pirate.burnTime, 0.15, 1), s.state !== 'lift');
  }
  function pirateHide(model) { if (model.userData.candy) model.userData.candy.visible = false; }

  return { init: init, reset: reset, start: start, update: update, discard: discard, shake: shake, makeBar: makeBar, setLeft: setLeft, setOpen: setOpen,
    pirateView: pirateView, pirateHide: pirateHide, chewing: function () { return chewT >= 0; },
    rigs: function () { return { rig: rig, left: leftRig, thrown: thrown }; } };
})();
