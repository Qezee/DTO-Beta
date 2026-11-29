// Food in first person (2026-11-28, Laurent: "animations to eat all the different types of food. Most of them use a twist cap
// feature, like the water bottle and the food paste, which can reuse part of the Cola drinking animation"). The food's own picked
// model in the right hand; Fire starts the eating; the rules are the Cola's states (rules/food.js FoodRules on ColaRules).
//   twist (Water Bottle, Food Paste Tube): the Cola's twist hand over the cap, turning it off in strokes, then it lifts the cap
//          away; then the Cola's drink (sips, the head tipped back) or, for the tube, squeezes; the empty one is tossed like a can.
//   tear  (Ration Crackers, MRE): the left hand takes the top corner like the Cola's tab and tears a strip off; then bites.
//   bite  (Feral Tomato): up to the mouth and bitten, smaller with each bite; the empty hand goes down.
// Food.init(camera, scene) once. start(id) when a food is taken in hand; begin() on Fire; step(dt) -> rule events; interrupt();
// stop(); update(dt, ctx) every frame -> landings [{ x, y, z, v }] (ctx: { floorY, cast(o, d, dist) -> hit distance }); shake().
// Numbers: CONFIG.food. Draws in the weapon pass (CONFIG.weaponModels.layer) like the Cola.
var Food = (function () {
  'use strict';
  var camera = null, scene = null, layer = 1, rigs = {}, R = null, st = null, t = 0, tilt = 0, nod = 0, bump = 9, bites = 0;
  var thrown = [], V3 = null, E1 = null;
  function C() { return CONFIG.food; }
  function CC() { return CONFIG.cola; }
  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
  function ease(x) { x = clamp(x, 0, 1); return x * x * x * (x * (x * 6 - 15) + 10); }
  function onLayer(g) { g.traverse(function (o) { o.layers.set(layer); if (o.isMesh) o.frustumCulled = false; }); }
  function kindOf(id) { return FoodRules.kind(C(), id) || {}; }
  function T() { return FoodRules.timing(C(), st.kind); }
  function V() { var k = kindOf(R.id); return C().view[k.use === 'squeeze' ? 'squeeze' : k.style] || C().view[k.style]; }

  // ---- The food's picked model (ItemLook), laid along +x, its cap (if any) on userData.parts.cap ----
  function itemOf(id) {
    var v = (CONFIG.loot.items.valuable || []).filter(function (o) { return o.id === id; })[0] || {};
    return { kind: 'loot', cat: 'valuable', item: id, rarity: v.rarity || 'common' };
  }
  function model(id) {
    var s = window.ItemLook && ItemLook.spec(itemOf(id)), m = s && ItemLook.model(s);
    if (!m) { m = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.03, 0.06), new THREE.MeshLambertMaterial({ color: 0x777777 })); m.position.y = 0.015; var g0 = new THREE.Group(); g0.add(m); m = g0; } // grey box: no model
    m.traverse(function (o) { if (o.name === 'glow') o.visible = false; });
    var parts = null; m.traverse(function (o) { if (o.userData && o.userData.parts && !parts) parts = o.userData.parts; });
    m.updateMatrixWorld(true);
    var box = new THREE.Box3().setFromObject(m);
    return { m: m, cap: parts && parts.cap && parts.cap !== m ? parts.cap : null, size: box.getSize(new THREE.Vector3()), centre: box.getCenter(new THREE.Vector3()), body: body(m) }; // boxes in the model's own space (before it is placed)
  }
  function body(m) { // the biggest mesh of a model: its box (model space) and colour
    var best = null, bv = -1, bx = new THREE.Box3(), v = new THREE.Vector3();
    m.updateMatrixWorld(true);
    m.traverse(function (o) { if (!o.isMesh || o.name === 'label' || o.name === 'glow') return; bx.setFromObject(o); bx.getSize(v); var vol = v.x * v.y * v.z; if (vol > bv) { bv = vol; best = { box: bx.clone(), colour: o.material && o.material.color ? o.material.color.getHex() : 0x667055 }; } });
    return best || { box: new THREE.Box3().setFromObject(m), colour: firstColour(m) };
  }
  function firstColour(m) { var c = null; m.traverse(function (o) { if (!c && o.isMesh && o.material && o.material.color) c = o.material.color.getHex(); }); return c != null ? c : 0x667055; }

  // ---- Hands (as the Cola's: cola.js gripRight and makeLeft; HeldView's edge grip for the packs) ----
  // rows: finger heights as offsets below grip.top (Hands' outline reads them from the top); thumb and elbow are rig points
  function gripRound(h, hx, hf, gy) {
    Hands.grip(h, {
      grip: { top: [0, gy + 0.004, 0], down: [0, -1, 0], hx: hx, hf: hf, r: Math.min(hx, hf) * 0.95 },
      rows: [-0.002, -0.019, -0.036, -0.051].map(function (d) { return d - 0.004; }), side: 'right', knuckleBack: hf * 2 + 0.008, palm: [-0.7, 0, 0.7],
      thumb: [[hx * 0.6, gy - 0.025, hf * 0.9], [hx * 0.2, gy - 0.005, hf * 1.1], [-hx * 0.3, gy + 0.008, hf * 1.05]], thumbUp: [0, 1, 0],
      elbow: [0.14, gy - 0.12, 0.34]
    });
  }
  function gripEdge(h, hx, hf, gy) {
    Hands.grip(h, {
      grip: { top: [0, gy + 0.004, 0], down: [0, -1, 0], hx: hx, hf: hf, r: Math.min(hx, hf) * 0.6 },
      rows: [-0.002, -0.018, -0.034, -0.048].map(function (d) { return d - 0.004; }), side: 'right', knuckleBack: hf * 2 + 0.012, palm: [-0.95, 0, -0.2],
      thumb: [[-hx - 0.004, gy + 0.012, hf + 0.008], [-hx - 0.012, gy + 0.008, -0.004], [-hx * 0.5, gy + 0.006, -hf - 0.012]], thumbUp: [-0.3, 1, 0],
      elbow: [0.1, gy - 0.14, 0.36]
    });
  }
  function makeLeft() {
    var h = Hands.make('left'), P = h.userData.parts || {};
    var curl = { f0: [-0.35, -1.0, -0.8], f1: [-1.3, -1.4, -0.9], f2: [-1.35, -1.4, -0.9], f3: [-1.35, -1.35, -0.9] }; // the Cola's: index hooked, the rest a loose fist
    for (var i = 0; i < 4; i++) for (var j = 0; j < 3; j++) { var pv = P['f' + i + '_' + j]; if (pv) pv.rotation.x = curl['f' + i][j]; }
    if (P.th0) P.th0.rotation.set(-0.5, -0.5, 0); if (P.th1) P.th1.rotation.x = -0.5;
    if (P.arm) P.arm.rotation.set(0, 0, 0);
    var g = new THREE.Group(); g.add(h); g.userData.hand = h; g.userData.curl = curl;
    return g;
  }
  function curlLeft(grip) { // the Cola's twist fingers: 0 open, 1 gripping the cap
    var P = R.left.userData.hand.userData.parts, F = CC().twist.fingers, i, j;
    for (i = 0; i < 4; i++) for (j = 0; j < 3; j++) { var pv = P['f' + i + '_' + j]; if (pv) pv.rotation.x = F.open[j] + (F.grip[j] - F.open[j]) * grip; }
    function th(n) { return F.thumbOpen[n] + (F.thumbGrip[n] - F.thumbOpen[n]) * grip; }
    if (P.th0) P.th0.rotation.set(th(0), th(1), 0); if (P.th1) P.th1.rotation.x = th(2); if (P.th2) P.th2.rotation.x = th(3);
  }
  function hookLeft() { // the Cola's tab hand (index hooked)
    var P = R.left.userData.hand.userData.parts, cu = R.left.userData.curl;
    for (var i = 0; i < 4; i++) for (var j = 0; j < 3; j++) { var pv = P['f' + i + '_' + j]; if (pv) pv.rotation.x = cu['f' + i][j]; }
    if (P.th0) P.th0.rotation.set(-0.5, -0.5, 0); if (P.th1) P.th1.rotation.x = -0.5; if (P.th2) P.th2.rotation.x = 0;
  }

  // ---- The rig: rig (placed in camera space) > turn (stands the food up, its anchor at the rig's origin) > squash (at the
  // model's middle: flattened, shortened, shrunk) > the model. Hands in the rig. ----
  function build(id) {
    var k = kindOf(id), M = model(id), sz = M.size, rig = new THREE.Group(), turn = new THREE.Group(), squash = new THREE.Group();
    rig.visible = false; rig.add(turn); turn.add(squash); squash.add(M.m); M.m.position.copy(M.centre).negate();
    var len = sz.x, rec = { id: id, rig: rig, turn: turn, squash: squash, m: M.m, cap: M.cap, size: sz, len: len, strip: null };
    var qz = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 0, 1), Math.PI / 2); // the long side (x) up, the cap end on top
    var hand = Hands.make('right'); rig.add(hand);
    if (k.style === 'twist' && k.use === 'squeeze') { // the tube: its flat face to you
      turn.quaternion.copy(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), Math.PI / 2).multiply(qz));
      turn.position.set(0, -len / 2, 0);
      gripRound(hand, sz.z / 2, sz.y / 2, -len * V0(k).gripAt);
    } else if (k.style === 'twist') {
      turn.quaternion.copy(qz); turn.position.set(0, -len / 2, 0);
      var r = Math.max(sz.y, sz.z) / 2; gripRound(hand, r, r, -len * V0(k).gripAt);
    } else if (k.style === 'tear') { // edge-on like HeldView's packs, gripped by the near edge; the face comes round with the pose
      var H = CONFIG.held, hf = Math.min(sz.z / 2, H.edgeDepth), hx = Math.max(0.006, Math.min(sz.y / 2, H.edgeWidth));
      turn.quaternion.copy(qz); turn.position.set(0, -len / 2, hf - sz.z / 2);
      gripEdge(hand, hx, hf, -len * V0(k).gripAt);
      // the strip: across the top of the pack's body (its biggest piece, not the crackers spilling out of look B), in its colour
      var bd = M.body, bb = bd.box, sh = C().tear.strip, zo = hf - sz.z / 2 - M.centre.z, top = bb.max.x - M.centre.x - len / 2;
      var strip = new THREE.Mesh(new THREE.BoxGeometry(bb.max.y - bb.min.y + 0.002, sh, bb.max.z - bb.min.z + 0.001), new THREE.MeshLambertMaterial({ color: bd.colour }));
      strip.position.set(-((bb.max.y + bb.min.y) / 2 - M.centre.y), top - sh / 2, (bb.max.z + bb.min.z) / 2 + zo); rig.add(strip); rec.strip = strip; rec.stripHome = strip.position.clone();
      rec.corner = new THREE.Vector3(strip.position.x, top - 0.004, bb.min.z + zo + 0.012); // the far top corner the left hand takes
    } else { // bite: as it lies, its middle at the rig's origin, in the palm
      var rb = Math.max(sz.x, sz.z) / 2; gripRound(hand, rb, rb, sz.y * 0.05); rec.rb = rb;
    }
    var left = makeLeft(); left.visible = false; rig.add(left);
    var armBox = new THREE.Group(); armBox.visible = false;
    rec.hand = hand; rec.left = left; rec.armBox = armBox; rec.arms = [Hands.upperArm(hand, armBox), Hands.upperArm(left.userData.hand, armBox)];
    if (M.cap) { rec.capParent = M.cap.parent; rec.capPos = M.cap.position.clone(); rec.capQuat = M.cap.quaternion.clone(); }
    onLayer(rig); onLayer(armBox);
    return rec;
  }
  function V0(k) { return C().view[k.use === 'squeeze' ? 'squeeze' : k.style]; }
  function init(cam, sc) { camera = cam; scene = sc; layer = CONFIG.weaponModels.layer; V3 = new THREE.Vector3(); E1 = new THREE.Euler(); }
  function hideRig() { if (R) { R.rig.visible = false; R.armBox.visible = false; } }
  function reset() { st = null; tilt = 0; nod = 0; hideRig(); thrown.forEach(function (c) { scene.remove(c.g); }); thrown = []; }
  function restore() { // a whole food again: the cap back on, the strip back, full size
    if (R.cap) { R.capParent.add(R.cap); R.cap.position.copy(R.capPos); R.cap.quaternion.copy(R.capQuat); R.cap.visible = true; R.capRest = R.cap.rotation.x; } // capRest: the pivot's own turn (the twist adds to it)
    if (R.strip) { R.rig.add(R.strip); R.strip.position.copy(R.stripHome); R.strip.quaternion.identity(); R.strip.visible = true; }
    R.squash.scale.set(1, 1, 1); R.squash.position.set(0, 0, 0); R.m.visible = true; R.left.visible = false;
  }

  // ---- The player's food ----
  function start(id) {
    if (!FoodRules.kind(C(), id)) return null;
    st = FoodRules.create(C(), id); t = 0; bites = 0; bump = 9;
    if (R && R.id !== id) { camera.remove(R.rig); camera.remove(R.armBox); R = null; }
    if (!R) { R = rigs[id] || (rigs[id] = build(id)); camera.add(R.rig); camera.add(R.armBox); }
    restore();
    var p = V().hold; place(p, p, 0); follow(0, true, false, 0); R.rig.position.y -= 0.25; // it comes up from below
    R.rig.visible = true;
    return st;
  }
  function stop() { st = null; hideRig(); }
  function begin() { return FoodRules.begin(st); }
  function interrupt() { return FoodRules.interrupt(st); }
  function step(dt) {
    if (!st) return [];
    var ev = FoodRules.step(st, C(), dt), sty = st.style;
    ev.forEach(function (e) {
      if (e.type === 'pop') {
        if (sty === 'twist' && R.cap) R.left.attach(R.cap);           // the cap comes off in the left hand
        if (sty === 'tear' && R.strip) { R.left.attach(R.strip); var L = R.len; R.squash.scale.x = 1 - C().tear.strip / L; R.squash.position.x = -C().tear.strip / 2; } // the strip goes with the hand; the pack is that much shorter
        if (sty === 'bite') { bites++; bump = 0; }
        nod = 0.6;
      }
      if (e.type === 'gulp') { nod = sty === 'twist' ? 1 : C().bite.nod; if (sty !== 'twist' || kindOf(st.kind).use === 'squeeze') { bump = 0; bites++; } }
      if (e.type === 'drinkStart') nod = 1.1;
      if (e.type === 'release') toss();
    });
    return ev;
  }

  // ---- Poses and the follow (cola.js place / follow, with this food's weight) ----
  var tp = null, tq = null, qa = null, qb = null, vel = null;
  function quat(p, out) { return out.setFromEuler(E1.set(p.rot[0], p.rot[1], p.rot[2])); }
  function place(a, b, k) {
    tp = tp || new THREE.Vector3(); tq = tq || new THREE.Quaternion(); qa = qa || new THREE.Quaternion(); qb = qb || new THREE.Quaternion();
    tp.set(a.pos[0] + (b.pos[0] - a.pos[0]) * k, a.pos[1] + (b.pos[1] - a.pos[1]) * k, a.pos[2] + (b.pos[2] - a.pos[2]) * k);
    quat(a, qa); quat(b, qb); tq.copy(qa).slerp(qb, k);
  }
  function follow(rate, snap, spring, dt) {
    var rig = R.rig; vel = vel || new THREE.Vector3();
    if (snap) { rig.position.copy(tp); rig.quaternion.copy(tq); vel.set(0, 0, 0); return; }
    if (spring) { // the Cola's damped spring (CONFIG.cola.view.weight and intensity)
      var W = CC().view.weight, h = Math.min(dt, 1 / 30), ci = Math.min(1, CC().view.intensity.can), dmp = 2 * Math.sqrt(W.k) + (W.damp - 2 * Math.sqrt(W.k)) * ci;
      vel.addScaledVector(V3.copy(tp).sub(rig.position), W.k * h).multiplyScalar(Math.max(0, 1 - dmp * h));
      rig.position.addScaledVector(vel, h); rig.quaternion.slerp(tq, 1 - Math.exp(-W.turn * h));
      return;
    }
    vel.set(0, 0, 0); var k = 1 - Math.exp(-rate);
    rig.position.lerp(tp, k); rig.quaternion.slerp(tq, k);
  }

  // ---- The left hand: the twist (cola.js orientLeft B, in strokes) and the tear (orientLeft A at the corner) ----
  var lS = null, tR = null, tF = null, tX = null, tU = null, tQ = null, tM = null, tB = null;
  function leftAt() {
    var Tm = T(), s = st.t, pop = Tm.popAt, e;
    lS = null;
    if (st.style === 'twist') {
      var t0 = pop - Tm.twistLead, reach = t0 - 0.25, gone = pop + 0.4, K = C().cap, n = (K.regrips || 0) + 1;
      if (s >= reach && s < t0) lS = { back: 1 - ease((s - reach) / (t0 - reach)), grip: 0, yaw: -0.5, lift: 0 };
      else if (s >= t0 && s < pop) {
        var u = (s - t0) / (pop - t0) * n, i = Math.min(n - 1, Math.floor(u)), f = u - i, turnF = 0.72; // each stroke: turn (gripping), then back (loosened, a touch up)
        if (f < turnF) { var p = ease(f / turnF); lS = { back: 0, grip: 1, yaw: -0.5 + p, lift: 0 }; R.cap.rotation.x = R.capRest + (i + p) / n * K.turns; }
        else { var b = ease((f - turnF) / (1 - turnF)); lS = { back: 0, grip: 1 - 0.6 * Math.sin(b * Math.PI), yaw: 0.5 - b, lift: 0.006 * Math.sin(b * Math.PI) }; R.cap.rotation.x = R.capRest + (i + 1) / n * K.turns; }
        R.cap.position.copy(R.capPos); R.cap.position.x += K.rise * (s - t0) / (pop - t0); // it climbs the thread (the cap's x is the bottle's long side)
      } else if (s >= pop && s < gone) { e = ease((s - pop) / (gone - pop)); lS = { back: e, grip: 1, yaw: 0.5, lift: K.lift * ease(Math.min(1, (s - pop) / 0.15)) }; }
    } else if (st.style === 'tear') {
      var r0 = pop - 0.3, g0 = pop - 0.1, out = pop + 0.38;
      if (s >= r0 && s < g0) lS = { back: 1 - ease((s - r0) / (g0 - r0)), pull: 0 };
      else if (s >= g0 && s < pop + 0.08) lS = { back: 0, pull: ease((s - g0) / (pop + 0.08 - g0)) };
      else if (s >= pop + 0.08 && s < out) { e = ease((s - pop - 0.08) / (out - pop - 0.08)); lS = { back: e, pull: 1 }; }
    }
    R.left.visible = !!lS;
  }
  function orientLeft() {
    if (!lS || !R.left.visible) return;
    var L = CC().left, TW = CC().twist, rig = R.rig, inv = rig.quaternion.clone().invert();
    tR = tR || new THREE.Vector3(); tF = tF || new THREE.Vector3(); tX = tX || new THREE.Vector3(); tU = tU || new THREE.Vector3();
    tQ = tQ || new THREE.Quaternion(); tM = tM || new THREE.Matrix4(); tB = tB || new THREE.Vector3();
    tU.set(0, 1, 0).applyQuaternion(rig.quaternion);
    if (st.style === 'twist') { // the Cola's whole hand over the lid, turning with the cap
      tR.set(0, TW.hand.lidY - 0.061, 0).applyQuaternion(rig.quaternion).add(rig.position); // lidY is from the can's middle (its top at 0.061); here the top is the origin
      tB.fromArray(C().cap.aim || L.aim).sub(tR).normalize();                      // the forearm toward the shoulder
      tF.copy(tB).addScaledVector(tU, -tB.dot(tU)).normalize().lerp(tB, C().cap.tilt || 0).normalize(); // flat on the lid as the Cola's, tilted down by cap.tilt (a small cap is taken by the fingertips)
      tX.copy(tU).addScaledVector(tF, -tU.dot(tF)).normalize();                    // the back of the hand
      tB.copy(tX); tX.crossVectors(tB, tF).normalize();
      tQ.setFromRotationMatrix(tM.makeBasis(tX, tB, tF));
      tQ.premultiply(new THREE.Quaternion().setFromAxisAngle(tU, lS.yaw * C().cap.handTurn + TW.hand.yaw));
      tF.set(0, 0, 1).applyQuaternion(tQ);
      tR.addScaledVector(tF, TW.hand.back + L.away * lS.back).addScaledVector(tU, TW.hand.lift + TW.hand.hover * lS.back + lS.lift);
      curlLeft(lS.grip * (1 - lS.back));
    } else { // the tear: the Cola's tab hand, at the far top corner, then pulled up and out to the left
      var Tr = C().tear;
      tR.copy(R.corner).applyQuaternion(rig.quaternion).add(rig.position);
      tF.fromArray(Tr.aim || L.aim).sub(tR).normalize();
      tX.set(0, 1, 0).cross(tF).normalize(); tB.copy(tF).cross(tX);
      tQ.setFromRotationMatrix(tM.makeBasis(tX, tB, tF));
      tQ.multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 0, 1), L.roll + Tr.twist * lS.pull));
      tX.set(1, 0, 0).applyQuaternion(tQ);
      tR.addScaledVector(tF, L.reach + L.away * lS.back).addScaledVector(tX, -L.xoff);
      tR.x -= Tr.pull[1] * lS.pull; tR.y += Tr.pull[0] * lS.pull;
      hookLeft();
    }
    R.left.position.copy(tR).sub(rig.position).applyQuaternion(inv);
    R.left.quaternion.copy(inv).multiply(tQ);
  }

  function update(dt, ctx) {
    t += dt;
    var landed = stepThrown(dt, ctx || {});
    nod = Math.max(0, nod - dt * 4);
    var wantTilt = 0;
    if (!st || !R) { tilt += (0 - tilt) * Math.min(1, dt * 6); return landed; }
    var Vw = V(), Tm = T(), s = st, sty = s.style, k, B = C().bite, rate = CC().view.smooth.hand;
    bump += dt;
    var push = bump < B.time ? Math.sin(Math.PI * bump / B.time) : 0; // a bite: in toward you and back
    if (s.state === 'held') { place(Vw.hold, Vw.hold, 0); tp.y += Math.sin(t * 1.7) * CC().view.idleBob; R.left.visible = false; }
    else if (s.state === 'open') {
      k = s.t / Tm.openTime;
      if (sty === 'twist') { if (k < 0.8) place(Vw.hold, Vw.open, ease(k / 0.25)); else place(Vw.open, Vw.mouth, ease((k - 0.8) / 0.2)); }
      else if (sty === 'tear') { if (k < 0.8) place(Vw.hold, Vw.open, ease(k / 0.35)); else place(Vw.open, Vw.mouth, ease((k - 0.8) / 0.2)); }
      else { if (k < 0.55) place(Vw.hold, Vw.open, ease(k / 0.55)); else place(Vw.open, Vw.mouth, ease((k - 0.55) / 0.45)); }
      if (sty !== 'bite') leftAt(); else R.left.visible = false;
    } else if (s.state === 'drink') {
      R.left.visible = false;
      if (sty === 'twist' && kindOf(s.kind).use !== 'squeeze') { // the Cola's sips
        var Sp = Vw.sip, sip = s.t < Tm.gulpFirst ? 1 : 0.5 + 0.5 * Math.cos(2 * Math.PI * (s.t - Tm.gulpFirst) / Tm.gulpEvery);
        place(Vw.mouthDip, Vw.mouth, ease(Math.min(1, s.t / 0.3)) * (1 - Sp.dip * CC().view.intensity.can * (1 - sip)));
        wantTilt = Vw.headTilt * ease(s.t / 0.35) * (1 - Sp.head * CC().view.intensity.cam * (1 - sip));
      } else {
        place(Vw.mouth, Vw.mouth, 0); wantTilt = Vw.headTilt * ease(s.t / 0.35);
      }
    } else if (s.state === 'toss') {
      var f = s.t / Tm.tossTime, rel = Tm.tossRelease; R.left.visible = false;
      if (sty === 'twist') {
        if (f < rel * 0.8) place(s.cut ? Vw.hold : Vw.mouth, Vw.cock, ease(f / (rel * 0.8)));
        else place(Vw.cock, Vw.toss, ease((f - rel * 0.8) / (1 - rel * 0.8)));
        rate = CC().view.smooth.toss;
        if (s.released) tp.y -= 0.3 * ease((f - rel) / (1 - rel));
      } else place(s.cut ? Vw.hold : Vw.mouth, Vw.toss, ease(f));
      R.m.visible = !s.released;
    } else if (s.state === 'done') R.rig.visible = false;
    if (push && (s.state === 'drink' || s.state === 'open')) { // toward the camera (+z) and a touch up
      tp.z += B.in * push; tp.y += B.in * 0.3 * push;
    }
    shape(s, Tm, dt);
    follow(rate * dt, false, s.state !== 'toss', dt);
    if (s.state === 'open') orientLeft();
    R.rig.visible = s.state !== 'done' && !(ctx && ctx.hide); // ctx.hide (2026-11-29): a pull-up, both hands on the ledge (no third arm)
    R.armBox.visible = R.rig.visible; R.left.userData.hand.visible = R.left.visible;
    if (R.rig.visible) { R.rig.updateMatrixWorld(true); Hands.updateArms(R.arms, camera, 1); }
    tilt += (wantTilt - tilt) * Math.min(1, dt * 5);
    return landed;
  }
  // The food's shape as it is eaten: the tube flattens with each squeeze; the tomato gets smaller with each bite
  function shape(s, Tm, dt) {
    var k = kindOf(s.kind), q;
    if (k.use === 'squeeze') {
      var Q = C().squeeze, prog = s.state === 'drink' ? clamp(s.t / Tm.drinkTime, 0, 1) : s.state === 'toss' || s.state === 'done' ? 1 : 0;
      var pulse = bump < Q.time ? Math.sin(Math.PI * bump / Q.time) : 0;
      q = 1 - (1 - Q.flat) * prog - Q.pulse * pulse;
      R.squash.scale.y += (Math.max(0.1, q) - R.squash.scale.y) * Math.min(1, dt * 25); // the model's y is the tube's flat side
    } else if (k.style === 'bite') {
      var n = Math.max(1, Math.floor((Tm.drinkTime - Tm.gulpFirst) / Tm.gulpEvery) + 2); // the bite at the pop, then the drink's
      q = 1 - (1 - C().bite.shrink) * Math.min(1, bites / n);
      var sc = R.squash.scale.x + (q - R.squash.scale.x) * Math.min(1, dt * 14);
      R.squash.scale.set(sc, sc, sc); R.squash.position.x = (1 - sc) * (R.rb || 0) * 0.85; // it stays against the fingers (the hand is on its right)
    }
  }
  function shake() { var ci = CC().view.intensity.cam; return { pitch: tilt + nod * CC().view.gulpBob * ci * (tilt > 0.02 || (st && st.state === 'drink') ? 1 : 0), roll: tilt * 0.12 * Math.sin(t * 1.3) * ci }; }

  // ---- The tossed bottle or tube (cola.js toss and stepThrown, for any shape): it tumbles, bounces, then lies on the floor as
  // its model lies, turned the way it slid ----
  function toss() {
    if (st.style !== 'twist') return; // a torn pack and an eaten tomato are not thrown (they go away out of view)
    var M = model(st.kind); if (M.cap) M.cap.visible = false;
    var g = new THREE.Group(), inner = new THREE.Group(); g.add(inner); inner.add(M.m); M.m.position.copy(M.centre).negate();
    inner.scale.copy(R.squash.scale);
    scene.add(g);
    R.squash.updateWorldMatrix(true, false); R.squash.getWorldPosition(g.position); R.squash.getWorldQuaternion(g.quaternion);
    var K = C().toss; camera.getWorldDirection(V3);
    var fx = V3.x, fz = V3.z, l = Math.hypot(fx, fz) || 1; fx /= l; fz /= l;
    var rx = -fz, rz = fx;
    var c = { g: g, vx: fx * K.speed + rx * K.side, vy: K.up + V3.y * K.speed * 0.5, vz: fz * K.speed + rz * K.side, wx: K.spin * (0.6 + Math.random() * 0.6), wz: K.spin * (Math.random() - 0.5),
      t: 0, hits: 0, rest: false, lying: false, low: M.centre.y * R.squash.scale.y, r: Math.max(M.size.y, 0.02) / 2, land: kindOf(st.kind).land };
    thrown.push(c);
    while (thrown.length > 8) { scene.remove(thrown[0].g); thrown.shift(); }
  }
  function stepThrown(dt, ctx) {
    var out = [], K = C().toss, fy = ctx.floorY != null ? ctx.floorY : 0;
    for (var i = thrown.length - 1; i >= 0; i--) {
      var c = thrown[i], g = c.g; c.t += dt;
      if (c.rest) { if (c.t > K.stay) { scene.remove(g); thrown.splice(i, 1); } continue; }
      var dx = c.vx * dt, dz = c.vz * dt, hl = Math.hypot(dx, dz);
      if (hl > 1e-5 && ctx.cast) {
        var o = { x: g.position.x, y: Math.max(g.position.y, fy + 0.05), z: g.position.z }, d = ctx.cast(o, { x: dx / hl, y: 0, z: dz / hl }, hl + c.r);
        if (d < hl + c.r) { c.vx *= -0.3; c.vz *= -0.3; dx = 0; dz = 0; if (!c.lying && c.land === 'can') out.push({ x: o.x, y: o.y, z: o.z, v: 0.5 }); }
      }
      g.position.x += dx; g.position.z += dz;
      if (!c.lying) {
        c.vy -= 9.8 * dt; g.position.y += c.vy * dt;
        g.rotateX(c.wx * dt); g.rotateZ(c.wz * dt);
        var low = fy + c.r;
        if (g.position.y <= low && c.vy < 0) {
          g.position.y = low; c.hits++;
          if (c.hits === 1 && c.land === 'can') out.push({ x: g.position.x, y: g.position.y, z: g.position.z, v: 1 });
          c.vy = -c.vy * K.bounce; c.vx *= 0.6; c.vz *= 0.6; c.wx *= 0.5;
          if (c.vy < 0.6 || c.hits >= 3) { // it lies down as its model lies, turned along the way it slides
            c.lying = true; c.yaw = Math.atan2(-c.vz, c.vx) + (Math.random() - 0.5) * 0.6;
            c.from = g.quaternion.clone(); c.to = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), c.yaw); c.lt = 0;
          }
        }
      } else {
        c.lt += dt; g.quaternion.copy(c.from).slerp(c.to, ease(c.lt / 0.18));
        g.position.y += (fy + c.low - g.position.y) * Math.min(1, dt * 20);
        var sp = Math.hypot(c.vx, c.vz), ns = Math.max(0, sp - K.slide * dt);
        if (sp > 0) { c.vx *= ns / sp; c.vz *= ns / sp; }
        if (ns <= 0 && c.lt > 0.18) { c.rest = true; c.t = 0; g.quaternion.copy(c.to); g.position.y = fy + c.low; }
      }
    }
    return out;
  }
  // debug: forget the built rigs (after a pose or grip number changes), then take the food in hand again
  function rebuild() { var id = R && R.id, was = st; if (R) { camera.remove(R.rig); camera.remove(R.armBox); } R = null; rigs = {}; if (was && id) { start(id); } }
  return { init: init, reset: reset, rebuild: rebuild, start: start, stop: stop, begin: begin, interrupt: interrupt, step: step, update: update, shake: shake,
    state: function () { return st; }, busy: function () { return FoodRules.busy(st); }, rig: function () { return R && R.rig; }, thrown: function () { return thrown; } };
})();
