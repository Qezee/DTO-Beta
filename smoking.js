// Smoking (2026-11-16, Laurent; R422 to R432): the first-person cigarette and the red lighter, their light, the smoke,
// and the cigarette a Pirate puts to its lips. Rules (states, tolerance, Pirate cycle): rules/smoke.js. Numbers: CONFIG.smoking.
// Smoking.init(camera, scene) once. Player: start() when a Cigarette is held (unlit, R433), stop() when it goes,
// step(dt, fireHeld, smoked, lighterPressed) -> rule events, setLighter(on) for the lighter alone, update(dt) every frame, shake() for the cough kicks, detectLight() for
// Pirates (null or { r, level }). Pirates: attach(model), pirateView(model, s) every frame, puffAt(x, y, z, dx, dz, n).
// The view draws in the weapon pass (CONFIG.weaponModels.layer) like HeldView. One PointLight on the camera, always in the
// scene (no shader rebuilds), dark when nothing burns.
var Smoking = (function () {
  'use strict';
  var camera = null, scene = null, light = null, wpLayer = 1;
  var vg = null, cigRig = null, cig = null, lighterRig = null, flame = null, sparkM = null, freeHand = null; // freeHand: the right hand without the cigarette (R433)
  var st = null, lighterOn = false, lighterK = 0, cigK = 0, t = 0, sparkT = 0, wispT = 0, coughAt = -1, flickT = -1;
  var puffs = [], puffI = 0, tex = null, kicks = null, coughCandy = false, floorFn = null; // coughCandy: no smoke in this cough (2026-11-25); floorFn: the player's floor height (game.js) // kicks: this cough's hack times (from the recording), else the config's
  var V3 = null, Q = null;
  function C() { return CONFIG.smoking; }
  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
  function ease(x) { x = clamp(x, 0, 1); return x * x * x * (x * (x * 6 - 15) + 10); } // smootherstep: no jolt at either end
  function rnd(a, b) { return a + Math.random() * (b - a); }

  // ---- Models ----
  var CIG = { r: 0.0038, filter: 0.022, paper: 0.064 }; // m: a cigarette 86 mm long (filter 22 mm)
  var tipMats = [];
  function tipMat() { var m = new THREE.MeshBasicMaterial({ color: C().light.tipColour }); tipMats.push(m); return m; }
  // A cigarette along +y from the filter end (y = 0). userData: paper (scaled as it burns), tip (the ember), end (where the smoke rises)
  function makeCig(layer) {
    var g = new THREE.Group(), K = WeaponKit;
    var filter = new THREE.Mesh(new THREE.CylinderGeometry(CIG.r, CIG.r, CIG.filter, 8), new THREE.MeshLambertMaterial({ color: 0xc8874a }));
    filter.position.y = CIG.filter / 2; g.add(filter);
    var pg = new THREE.CylinderGeometry(CIG.r, CIG.r, 1, 8); pg.translate(0, 0.5, 0);
    var paper = new THREE.Mesh(pg, new THREE.MeshLambertMaterial({ color: 0xece8e0 })); paper.position.y = CIG.filter; paper.scale.y = CIG.paper; g.add(paper);
    var tg = new THREE.CylinderGeometry(CIG.r * 0.96, CIG.r * 0.8, 0.005, 8); tg.translate(0, 0.0025, 0);
    var tip = new THREE.Mesh(tg, tipMat()); g.add(tip);
    var end = new THREE.Object3D(); g.add(end);
    g.userData = { paper: paper, tip: tip, end: end };
    setBurn(g, 1);
    if (layer != null) g.traverse(function (o) { o.layers.set(layer); if (o.isMesh) o.frustumCulled = false; });
    return g;
  }
  // fresh (2026-11-16, Laurent): a cigarette never lit has no ember piece; its paper runs to the end in one colour
  function setFresh(g, on) { g.userData.fresh = !!on; g.userData.tip.visible = !on; setBurn(g, g.userData.left == null ? 1 : g.userData.left); }
  function setBurn(g, left) { // left 1..0: how much paper is left
    var u = g.userData, L = CIG.paper * (0.2 + 0.8 * clamp(left, 0, 1));
    u.left = left; u.paper.scale.y = L + (u.fresh ? 0.005 : 0); u.tip.position.y = CIG.filter + L; u.end.position.y = CIG.filter + L + 0.004;
  }
  function setGlow(g, k, lit) { // k 0..1: dull ember .. drawing hard
    var m = g.userData.tip.material;
    if (!lit) { m.color.setHex(0x8a8580); return; }
    var c = new THREE.Color(0x3a1408).lerp(new THREE.Color(C().light.tipColour), 0.45 + 0.55 * k);
    m.color.copy(c);
  }

  // The right hand holding a cigarette between the index and middle fingers (the filter on the palm side)
  var FILTER_AT = [-0.019, -0.014, -0.103]; // hand space: where the filter end sits (between the first finger joints)
  function makeCigHand(side, noCig) {
    var g = new THREE.Group(), hand = Hands.make(side), P = hand.userData.parts || {}, m = side === 'left' ? -1 : 1;
    var curl = { f0: [-0.25, -0.35, -0.2], f1: [-0.2, -0.3, -0.2], f2: [-1.2, -1.35, -0.9], f3: [-1.3, -1.35, -0.9] };
    for (var i = 0; i < 4; i++) for (var j = 0; j < 3; j++) { var pv = P['f' + i + '_' + j]; if (pv) pv.rotation.x = curl['f' + i][j]; }
    if (P.f0_0) P.f0_0.rotation.y = -0.08 * m; if (P.f1_0) P.f1_0.rotation.y = 0.08 * m; // index and middle part a little round the cigarette
    if (P.th0) { P.th0.rotation.set(-0.3, 0.5 * m, 0); } if (P.th1) P.th1.rotation.x = -0.4;
    g.add(hand);
    var at = [FILTER_AT[0] * m, FILTER_AT[1], FILTER_AT[2]];
    var c = null; if (!noCig) { c = makeCig(); c.position.fromArray(at); g.add(c); } // along +y = out of the back of the hand
    g.userData = { hand: hand, cig: c, at: at };
    return g;
  }

  // The red lighter (R432: "a simple red lighter" for now; customisation later in the hub): body, steel hood, flint wheel, gas lever
  var LIT = { w: 0.026, h: 0.08, d: 0.014 }; // a pocket lighter, 80 mm tall
  // look (2026-11-24): a CONFIG.smoking.colours entry { body, stripe? } (none = V.lighterColour, Gray); stripe = a band round its middle
  function makeLighter(look) {
    var K = WeaponKit, b = K.builder(), V = C().view, hy = LIT.h / 2;
    b.add('root', 'plastic', look ? look.body : V.lighterColour, K.box(LIT.w, LIT.h, LIT.d, 0.004), [0, 0, 0]);
    if (look && look.stripe !== undefined) b.add('root', 'plastic', look.stripe, K.box(LIT.w + 0.0008, LIT.h * 0.22, LIT.d + 0.0008, 0.003), [0, 0, 0]); // the two-tones' band
    if (look && look.tip !== undefined) b.add('root', 'plastic', look.tip, K.box(LIT.w + 0.0008, LIT.h * 0.26, LIT.d + 0.0008, 0.003), [0, hy - LIT.h * 0.13, 0]); // AP Round: the top in the tip colour
    if (look && look.cross !== undefined) [1, -1].forEach(function (f) { [0.62, -0.62].forEach(function (a) { // Razor Shell: a white X on each face
      b.add('root', 'plastic', look.cross, K.box(0.0034, LIT.w * 1.05, 0.0006), [0, -LIT.h * 0.08, f * (LIT.d / 2 + 0.0003)], [0, 0, a]); }); });
    b.add('root', 'steel', 'steel', K.box(LIT.w * 0.92, 0.014, LIT.d * 0.92, 0.0015), [0, hy + 0.006, 0]);           // the hood
    b.add('root', 'steel', 'black', K.cyl(0.0042, 0.006, 10), [-0.004, hy + 0.012, 0], [0, Math.PI / 2, 0]);      // flint wheel (along x)
    b.add('root', 'plastic', 'black', K.box(0.01, 0.004, LIT.d * 0.7, 0.001), [0.006, hy + 0.0005, 0]);             // gas lever
    if (look && look.lysco) [1, -1].forEach(function (f) { // 2026-11-24: Laurent's LysCo logo, two tones, running up each face
      var lw = LIT.h * 0.7, lh = lw / K.lyscoAspect;
      b.add('root', 'decal:lysco', 'lysWhite', K.decal(lw, lh), [0, -LIT.h * 0.04, f * (LIT.d / 2 + 0.0004)], [0, f < 0 ? Math.PI : 0, Math.PI / 2 * f], { noWear: true });
    });
    var g = b.build('lighter');
    if (look && look.epsis) logoDecals(g, look.epsis); // 2026-11-24: its Epsis can's logo (Laurent's label image) on both faces
    var top = new THREE.Object3D(); top.position.set(0.004, hy + 0.016, 0); g.add(top); g.userData.top = top;
    return g;
  }
  // 2026-11-24 (Laurent): an Epsis lighter carries its can's logo, from Laurent's label image (COLA_LABELS[id], textures/cola/<id>.jpg):
  // the label's background colour (a corner pixel) cut away, the ink kept as printed (white, Diet's black, the coloured dots), running
  // up the face lengthwise on both faces (look A, Laurent's pick; the label-panel look B was dropped). Canvas 128 x 394 px = the face
  // (26 x 80 mm); drawn when the image has loaded (init starts loading them).
  var logoTex = {}, logoImgs = {};
  function labelImg(id) {
    if (!logoImgs[id] && typeof COLA_LABELS !== 'undefined' && COLA_LABELS[id]) { logoImgs[id] = new Image(); logoImgs[id].src = COLA_LABELS[id]; }
    return logoImgs[id] || null;
  }
  function logoTexture(id) {
    if (logoTex[id]) return logoTex[id];
    var cv = document.createElement('canvas'); cv.width = 128; cv.height = 394;
    var t = new THREE.CanvasTexture(cv); t.anisotropy = 4; logoTex[id] = t;
    var im = labelImg(id); if (!im) return t;
    function paint() {
      var g = cv.getContext('2d'), W = cv.width, H = cv.height; g.clearRect(0, 0, W, H);
      var sc = document.createElement('canvas'); sc.width = im.naturalWidth; sc.height = im.naturalHeight; var sg = sc.getContext('2d');
      sg.drawImage(im, 0, 0); var px = sg.getImageData(0, 0, sc.width, sc.height), d = px.data, r0 = d[0], g0 = d[1], b0 = d[2];
      for (var i = 0; i < d.length; i += 4) { var df = Math.max(Math.abs(d[i] - r0), Math.abs(d[i + 1] - g0), Math.abs(d[i + 2] - b0)); d[i + 3] = Math.max(0, Math.min(255, (df - 30) * 255 / 50)); } // the background goes
      sg.putImageData(px, 0, 0);
      var lw = H * 0.78, lh = lw * im.naturalHeight / im.naturalWidth;
      g.save(); g.translate(W / 2, H * 0.46); g.rotate(-Math.PI / 2); g.drawImage(sc, -lw / 2, -lh / 2, lw, lh); g.restore(); // reads bottom to top
      t.needsUpdate = true;
    }
    if (im.complete && im.naturalWidth) paint(); else im.addEventListener('load', paint);
    return t;
  }
  function logoDecals(g, id) {
    var mat = new THREE.MeshPhongMaterial({ map: logoTexture(id), transparent: true, shininess: 30, specular: 0x222222, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 });
    [1, -1].forEach(function (f) {
      var m = new THREE.Mesh(new THREE.PlaneGeometry(LIT.w * 0.96, LIT.h * 0.96), mat);
      m.position.set(0, 0, f * (LIT.d / 2 + 0.0002)); if (f < 0) m.rotation.y = Math.PI; m.name = 'logo';
      g.add(m);
    });
  }
  function makeLighterHand(look) {
    var g = new THREE.Group(), inner = new THREE.Group(); g.add(inner);
    var lt = makeLighter(look); inner.add(lt);
    var hand = Hands.make('left'); inner.add(hand);
    // Held up to show its face (R432: the design must be clearly seen): the palm behind it, the fingers round its lower half,
    // the thumb up on the flint wheel
    var hx = LIT.w / 2, hf = LIT.d / 2, gy = -LIT.h * 0.1, top = LIT.h / 2;
    Hands.grip(hand, {
      grip: { top: [0, gy, 0], down: [0, -1, 0], hx: hx, hf: hf, r: 0.003 },
      rows: [gy - 0.002, gy - 0.017, gy - 0.03, gy - 0.041], side: 'left', knuckleBack: hf * 2 + 0.01, palm: [0, 0, 1],
      thumb: [[hx + 0.01, top - 0.035, -hf - 0.006], [hx + 0.004, top - 0.006, -0.006], [0.0, top + 0.014, -0.002]], thumbUp: [0, 1, 0.3],
      elbow: [-0.02, gy - 0.3, 0.06] // the forearm hangs straight down, out of the bottom of the view
    });
    // the flame: two cones (blue base, yellow body), additive, and the spark burst
    var fl = new THREE.Group(); fl.position.copy(lt.userData.top.position);
    var outer = new THREE.Mesh(new THREE.ConeGeometry(0.004, 0.022, 8, 1, true), new THREE.MeshBasicMaterial({ color: 0xffb040, transparent: true, opacity: 0.85, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }));
    outer.geometry.translate(0, 0.011, 0); fl.add(outer);
    var core = new THREE.Mesh(new THREE.ConeGeometry(0.0022, 0.009, 8, 1, true), new THREE.MeshBasicMaterial({ color: 0x5080ff, transparent: true, opacity: 0.7, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }));
    core.geometry.translate(0, 0.0045, 0); fl.add(core);
    fl.visible = false; inner.add(fl);
    var sp = new THREE.Mesh(new THREE.IcosahedronGeometry(0.008, 0), new THREE.MeshBasicMaterial({ color: 0xffe0a0, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }));
    sp.position.copy(lt.userData.top.position); sp.visible = false; inner.add(sp);
    g.userData = { flame: fl, outer: outer, spark: sp, lighter: lt, hand: hand };
    return g;
  }

  // ---- Smoke puffs: camera-facing planes, Lambert so they are lit by the lights around them ----
  function smokeTex() {
    if (tex) return tex;
    var cv = document.createElement('canvas'); cv.width = cv.height = 64;
    var g = cv.getContext('2d'), gr = g.createRadialGradient(32, 32, 2, 32, 32, 31);
    gr.addColorStop(0, 'rgba(255,255,255,0.9)'); gr.addColorStop(0.45, 'rgba(255,255,255,0.45)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = gr; g.fillRect(0, 0, 64, 64);
    tex = new THREE.CanvasTexture(cv);
    return tex;
  }
  function makePuffs() {
    var S = C().smoke, geo = new THREE.PlaneGeometry(1, 1);
    for (var i = 0; i < S.pool; i++) {
      var m = new THREE.Mesh(geo, new THREE.MeshLambertMaterial({ map: smokeTex(), color: S.colour, emissive: 0x161616, transparent: true, opacity: 0, depthWrite: false }));
      m.visible = false; m.frustumCulled = false; m.renderOrder = 5; scene.add(m);
      puffs.push({ m: m, t: 0, life: 1, vx: 0, vy: 0, vz: 0, s0: 0.1, s1: 0.4, op: 0 });
    }
  }
  // n puffs at (x, y, z) heading along (dx, dz) at speed; strength scales the opacity
  function puffAt(x, y, z, dx, dz, n, speed, strength) {
    var S = C().smoke; if (!puffs.length) return;
    for (var i = 0; i < n; i++) {
      var p = puffs[puffI++ % puffs.length], sp = (speed || 0) * rnd(0.5, 1.1), side = rnd(-0.35, 0.35);
      p.vx = dx * sp + -dz * side * sp + rnd(-0.03, 0.03); p.vz = dz * sp + dx * side * sp + rnd(-0.03, 0.03); p.vy = rnd(-0.02, 0.06);
      p.m.position.set(x + rnd(-0.01, 0.01), y + rnd(-0.01, 0.01), z + rnd(-0.01, 0.01));
      p.life = rnd(S.life[0], S.life[1]); p.t = -i * 0.015; p.m.scale.setScalar(0.001); p.s0 = S.size[0] * rnd(0.7, 1.3); p.s1 = S.size[1] * rnd(0.6, 1.2);
      p.op = S.opacity * (strength == null ? 1 : strength); p.m.visible = true; p.m.material.opacity = 0;
    }
  }
  function updatePuffs(dt) {
    var S = C().smoke;
    for (var i = 0; i < puffs.length; i++) {
      var p = puffs[i]; if (!p.m.visible) continue;
      p.t += dt; if (p.t < 0) continue;
      var k = p.t / p.life; if (k >= 1) { p.m.visible = false; continue; }
      var drag = Math.exp(-2.2 * dt); p.vx *= drag; p.vz *= drag; p.vy += (S.rise - p.vy) * Math.min(1, 1.5 * dt);
      p.vx += rnd(-1, 1) * S.drift * dt; p.vz += rnd(-1, 1) * S.drift * dt;
      p.m.position.x += p.vx * dt; p.m.position.y += p.vy * dt; p.m.position.z += p.vz * dt;
      var s = p.s0 + (p.s1 - p.s0) * Math.sqrt(k); p.m.scale.set(s, s, s);
      p.m.material.opacity = p.op * Math.min(1, p.t / 0.12) * (1 - k) * (1 - k);
      p.m.quaternion.copy(camera.quaternion);
    }
  }

  // ---- Poses (camera space). A cigarette pose: { at: where the filter end is, fwd: the fingers' direction, palm: the palm normal } ----
  var tmpM = null;
  function basis(fwd, palm, out) { // hand space: fingers -z, palm -y
    var z = new THREE.Vector3().fromArray(fwd).normalize().negate(), y = new THREE.Vector3().fromArray(palm).normalize().negate();
    y.sub(z.clone().multiplyScalar(y.dot(z))).normalize();
    var x = new THREE.Vector3().crossVectors(y, z);
    tmpM = tmpM || new THREE.Matrix4(); tmpM.makeBasis(x, y, z);
    return out.setFromRotationMatrix(tmpM);
  }
  var qa = null, qb = null, qc = null;
  function placeCig(a, b, k, rig) { // ease from pose a to pose b by k (rig: the right hand unless given)
    rig = rig || cigRig;
    qa = qa || new THREE.Quaternion(); qb = qb || new THREE.Quaternion(); qc = qc || new THREE.Quaternion();
    basis(a.fwd, a.palm, qa); basis(b.fwd, b.palm, qb); qc.copy(qa).slerp(qb, k);
    var at = a.at.map(function (v, i) { return v + (b.at[i] - v) * k; });
    var u = rig.userData; u.tq = u.tq || new THREE.Quaternion(); u.tp = u.tp || new THREE.Vector3();
    u.tq.copy(qc);
    V3 = V3 || new THREE.Vector3(); V3.fromArray(u.at).applyQuaternion(qc);
    u.tp.set(at[0] - V3.x, at[1] - V3.y, at[2] - V3.z);
  }
  // Smoothing (2026-11-16, Laurent: "smoothen each movement"): every rig follows its target with a damped ease, so a state
  // change never snaps; snap: jump there (the rig was hidden)
  function follow(rig, dt, rate, snap) {
    var u = rig.userData; if (!u.tp) return;
    var k = snap ? 1 : 1 - Math.exp(-rate * dt);
    rig.position.lerp(u.tp, k); rig.quaternion.slerp(u.tq, k);
  }
  // Along a low path a -> b -> c (b under the chin) so the hand never swings through the middle of the view; k 0..1
  function path(a, b, c, k) { k = clamp(k, 0, 1); if (k < 0.5) placeCig(a, b, ease(k * 2)); else placeCig(b, c, ease(k * 2 - 1)); }
  function below(p, dy) { return { at: [p.at[0], p.at[1] - (dy || 0.3), p.at[2]], fwd: p.fwd, palm: p.palm }; }

  function init(cam, sc) {
    camera = cam; scene = sc; wpLayer = CONFIG.weaponModels.layer;
    var L = C().light;
    light = new THREE.PointLight(L.colour, 0, L.flame.distance, 2); light.layers.enable(wpLayer); camera.add(light);
    cigRig = makeCigHand('right'); cig = cigRig.userData.cig; cigRig.traverse(function (o) { o.layers.set(wpLayer); if (o.isMesh) o.frustumCulled = false; });
    ['redEpsis', 'blueEpsis', 'dietEpsis', 'superEpsis', 'liteEpsis'].forEach(labelImg); // 2026-11-24: loaded early, so the first inventory picture has the logo
    vg = new THREE.Group(); camera.add(vg); // the view group: turned down during the light-up so it reads as looking at the lighter
    cigRig.visible = false; vg.add(cigRig);
    lighterRig = makeLighterHand(); lighterRig.traverse(function (o) { o.layers.set(wpLayer); if (o.isMesh) o.frustumCulled = false; });
    lighterRig.visible = false; vg.add(lighterRig); flame = lighterRig.userData.flame; sparkM = lighterRig.userData.spark;
    freeHand = makeCigHand('right', true); freeHand.traverse(function (o) { o.layers.set(wpLayer); if (o.isMesh) o.frustumCulled = false; });
    freeHand.visible = false; vg.add(freeHand);
    makePuffs();
    if (window.CandyView) CandyView.init(camera, scene, vg, wpLayer); // 2026-11-25: Smoke Sensitive mode's candy bar (candy-view.js)
  }
  function reset() { st = null; stream.left = 0; if (butt.g) { butt.g.visible = false; butt.on = false; } lighterOn = false; lighterK = 0; cigK = 0; coughAt = -1; flickT = -1; if (cigRig) cigRig.visible = false; if (freeHand) freeHand.visible = false; if (lighterRig) lighterRig.visible = false; puffs.forEach(function (p) { p.m.visible = false; }); if (light) light.intensity = 0; if (window.CandyView) CandyView.reset(); }

  // ---- The player ----
  // 2026-11-16 (Laurent): the paper takes the kind's colour (black Contraband, green Spring Stick)
  function setPaper(g, id) { var k = C().kinds && C().kinds[id]; g.userData.paper.material.color.setHex(k && k.paper != null ? k.paper : 0xece8e0); }
  // candy (2026-11-25, Smoke Sensitive mode): a candy bar instead (candy-view.js draws it; no lighter, light or smoke)
  function start(id, candy) { st = SmokeRules.create(C(), id, !!candy); if (st.candy && window.CandyView) CandyView.start(st.kind); setPaper(cig, st.kind); t = 0; cigK = 0; coughAt = -1; flickT = -1; setFresh(cig, true); setBurn(cig, 1); setGlow(cig, 0, false); lighterOn = false; return st; }
  function stop() { st = null; }
  // 2026-11-16 (Laurent): a lit cigarette put away early (weapon switch, another item, its slot key) is still seen thrown: the butt
  // leaves the fingers wherever the hand is, on the same arc as the flick, then lands and glows. Then it is gone like stop()
  function discard() {
    if (st && st.candy) { if (st.lit && window.CandyView) CandyView.discard(); st = null; return; } // 2026-11-25: an opened bar is thrown in its wrapper
    if (st && st.lit && cigRig && cigRig.visible && cig.visible) { cig.updateWorldMatrix(true, false); throwButt(); }
    st = null;
  }
  function step(dt, fireHeld, smoked, lighter) {
    if (!st) return [];
    var ev = SmokeRules.step(st, C(), dt, fireHeld, smoked, lighter);
    ev.forEach(function (e) {
      if (e.type === 'spark') sparkT = C().light.spark.time;
      if (e.type === 'exhale' && !st.candy) exhaleFx(e.len, false); // a candy bar: no smoke
      if (e.type === 'cough') { coughAt = 0; coughCandy = !!st.candy; }
      if (e.type === 'flick') flickT = 0;
    });
    return ev;
  }
  function mouth() { // world point just in front of the mouth, and the view's flat forward
    V3 = V3 || new THREE.Vector3(); Q = Q || new THREE.Vector3();
    camera.getWorldDirection(Q); var fx = Q.x, fz = Q.z, l = Math.hypot(fx, fz) || 1;
    camera.getWorldPosition(V3);
    return { x: V3.x + fx * 0.22, y: V3.y - 0.09 + Q.y * 0.2, z: V3.z + fz * 0.22, dx: fx / l, dz: fz / l };
  }
  // An exhale is a stream: puffs leave the mouth over most of the breath (a cough: a short hard burst), not one cloud
  var stream = { left: 0, every: 0, t: 0, speed: 0, op: 0 };
  function exhaleFx(len, cough) {
    var S = C().smoke, n = Math.round((cough ? S.coughPuffs : S.exhalePuffs) * clamp(0.35 + len / 2, 0.35, 1.4));
    var dur = cough ? 0.18 : SmokeRules.exhaleTime(C(), len) * 0.75;
    stream.left += n; stream.every = dur / n; stream.t = 0; stream.speed = cough ? 1.4 : 0.9; stream.op = clamp(0.5 + len / 3, 0.5, 1.2);
  }
  function streamStep(dt) {
    if (stream.left <= 0) return;
    stream.t -= dt;
    while (stream.left > 0 && stream.t <= 0) { var m = mouth(); puffAt(m.x, m.y, m.z, m.dx, m.dz, 1, stream.speed, stream.op); stream.left--; stream.t += stream.every; }
  }
  function setLighter(on) { lighterOn = !!on; }
  // 2026-11-29 (Laurent: "make sure you can't have three arms", opening containers, mantling): hide 'all' = the smoking hands are not
  // drawn (a pull-up: both hands are on the ledge); 'left' = the lighter hand is not drawn (the watch is up on the left arm). Nothing is
  // put away: the cigarette and the lighter come back where they were once it is lifted. '' = drawn as usual
  var hide = '';
  function setHide(h) { hide = h || ''; }
  // 2026-11-24 (Laurent): the lighter's colour (CONFIG.smoking.colours entry, from LighterRules.look): swaps the model in the hand
  var lookId = null;
  function setLook(look) {
    if (!lighterRig || !look || look.id === lookId) return;
    var old = lighterRig.userData.lighter, par = old.parent, nl = makeLighter(look), wpLayer = old.layers.mask;
    nl.position.copy(old.position); nl.quaternion.copy(old.quaternion); nl.scale.copy(old.scale);
    nl.traverse(function (o) { o.layers.mask = wpLayer; if (o.isMesh) o.frustumCulled = false; });
    par.remove(old); par.add(nl); lighterRig.userData.lighter = nl; lookId = look.id;
  }
  function curKicks() { return kicks || C().coughShake.kicks; }
  function coughKicks(arr) { kicks = arr && arr.length ? arr.slice() : null; } // 2026-11-16: the cough recording's hacks

  function update(dt) {
    t += dt;
    var V = C().view, L = C().light;
    if (coughAt >= 0) {
      var prev = coughAt; coughAt += dt;
      if (!coughCandy) curKicks().forEach(function (k) { if (prev < k && coughAt >= k) exhaleFx(0.7, true); });
      if (coughAt > 3) coughAt = -1;
    }
    if (sparkT > 0) sparkT -= dt;
    streamStep(dt); buttStep(dt);
    if (window.CandyView) CandyView.update(dt, st && st.candy ? st : null); // 2026-11-25: a candy bar is drawn there, never as a cigarette
    if (hide === 'all' && window.CandyView && CandyView.rigs) { var cr = CandyView.rigs(); if (cr.rig) cr.rig.visible = false; if (cr.left) cr.left.visible = false; } // 2026-11-29: nor during a pull-up
    // the cigarette
    var want = st && !st.candy && st.state !== 'done' ? 1 : 0;
    cigK += (want - cigK) * Math.min(1, dt / 0.12);
    var showCig = !!st && !st.candy && st.state !== 'done', wasShown = cigRig.visible, M = V.smooth;
    cigRig.visible = showCig; cigRig.userData.hand.visible = true;
    var flameOn = false, lighterUp = 0, lighterPose = V.lighterPose, look = 0, lighterSnap = false, free = null; // free: the free hand's target { a, b, k }
    if (showCig) {
      var s = st, hip = V.cigHip, lips = V.cigLips, bob = Math.sin(t * 1.7) * V.idleBob;
      if (s.state === 'unlit') { placeCig(hip, hip, 0); cigRig.userData.tp.y += bob; } // R433: held unlit until the lighter is pressed
      else if (s.state === 'toMouth') path(hip, V.cigRise, V.cigMouth, s.t / C().toMouthTime); // up the low path into the mouth
      else if (s.state === 'light') {
        // R424, R432: the cigarette is in your mouth; the lighter comes up face-on in clear view and is struck there; once it
        // catches it goes to the tip (the view tips down to it) and lights it; the flame goes out, the lighter goes down, and
        // the right hand comes up and takes the cigarette from your mouth
        var Cs = C(), last = Cs.sparkAt[Cs.sparkAt.length - 1];
        var toTip = ease((s.t - last) / Math.max(0.05, Cs.litAt - last)), away = ease((s.t - Cs.flameUntil) / (Cs.lightTime - Cs.flameUntil));
        var take = s.t >= Cs.flameUntil + (Cs.lightTime - Cs.flameUntil) * 0.35; // the hand reaches for it
        placeCig(take ? lips : V.cigMouth, take ? lips : V.cigMouth, 0); cigRig.userData.hand.visible = take;
        // R433: the right hand lets go and drops away, then comes back up for it (the free hand, no jump at either swap)
        var drop = V.handDrop, back = Cs.flameUntil + (Cs.lightTime - Cs.flameUntil) * 0.35;
        if (s.t < drop) free = { a: V.cigMouth, b: below(V.cigMouth, 0.35), k: ease(s.t / drop) };
        else if (!take && s.t >= back - V.handBack) free = { a: below(V.cigMouth, 0.35), b: V.cigMouth, k: ease((s.t - (back - V.handBack)) / V.handBack) };
        look = V.lookDown * toTip * (1 - away);
        lighterUp = ease(s.t / V.lighterRaise) * (1 - away);
        flameOn = s.t >= last && s.t < Cs.flameUntil;
        // the tip where the cigarette sits in the mouth (target pose, not the eased one)
        var u = cigRig.userData; cig.updateMatrix(); V3 = V3 || new THREE.Vector3(); V3.copy(cig.userData.end.position).applyMatrix4(cig.matrix);
        basis(V.cigMouth.fwd, V.cigMouth.palm, qc); var mq = qc.clone(), fa = new THREE.Vector3().fromArray(u.at).applyQuaternion(mq);
        V3.applyQuaternion(mq).add(new THREE.Vector3().fromArray(V.cigMouth.at).sub(fa));
        var top = lighterRig.userData.lighter.userData.top.position, lp = V.lighterPose, sh = V.lighterShow;
        var tipPos = [V3.x - top.x + lp.pos[0], V3.y - top.y - 0.014 + lp.pos[1], V3.z + lp.pos[2]];
        lighterPose = { pos: sh.pos.map(function (v, i) { return v + (tipPos[i] - v) * toTip; }), rot: sh.rot.map(function (v, i) { return v + (lp.rot[i] - v) * toTip; }) };
        if (!wasShown) lighterSnap = true;
      } else if (s.state === 'hold') {
        placeCig(hip, hip, 0); cigRig.userData.tp.y += bob;
      } else if (s.state === 'drag') path(hip, V.cigRise, lips, s.dragT / V.toLipsTime);
      else if (s.state === 'exhale') path(lips, V.cigRise, hip, s.t / V.fromLipsTime); // down the same low path, under the chin
      else if (s.state === 'cough') { // R427 (2026-11-16 change, Laurent): it stays in the right hand, held away and down while you hack
        var hacks = curKicks(), sway = 0;
        hacks.forEach(function (k) { var tt = s.t - k; if (tt > 0) sway += Math.exp(-tt * 6) * Math.sin(tt * 18); });
        path(lips, V.cigRise, V.cigCough, s.t / V.fromLipsTime); cigRig.userData.tp.y += sway * 0.03; cigRig.userData.tp.z += sway * 0.015; // away from the face, down the low path; each hack jolts the hand
      } else if (s.state === 'flick') { // a flick: the hand cocks back, snaps forward and lets the butt fly, then drops out of view
        var F = V.flick, ft = s.t / C().flickTime;
        if (ft < F.cock) placeCig(hip, V.cigCock, ease(ft / F.cock));
        else if (ft < F.snap) placeCig(V.cigCock, V.cigFlick, ease((ft - F.cock) / (F.snap - F.cock)));
        else placeCig(V.cigFlick, below(V.cigFlick, 0.35), ease((ft - F.snap) / (1 - F.snap)));
        if (ft >= F.release && cig.visible) throwButt();
        cig.visible = ft < F.release;
      }
      if (s.state !== 'flick') cig.visible = true;
      // the drag and the light-up hand-off use their own slower rate; the rest the hand rate
      var rate = s.state === 'drag' || s.state === 'exhale' || s.state === 'cough' ? M.toLips : s.state === 'flick' ? M.flick : M.hand;
      if (s.state !== 'flick') butt.thrown = false;
      follow(cigRig, dt, rate, !wasShown);
      setBurn(cig, s.paper); // R435: shortens while you draw on it
      var drawing = s.state === 'drag' ? ease(s.dragT / 0.6) : 0;
      if (!s.lit !== !!cig.userData.fresh) setFresh(cig, !s.lit); // not lit yet: one colour to the end; it catches: the ember appears
      setGlow(cig, drawing, s.lit);
    } else cigRig.visible = false;
    var fWas = freeHand.visible; freeHand.visible = !!free;
    if (free) {
      placeCig(free.a, free.b, free.k, freeHand);
      if (!fWas) { freeHand.position.copy(cigRig.position); freeHand.quaternion.copy(cigRig.quaternion); if (free.a !== V.cigMouth) follow(freeHand, dt, 0, true); }
      follow(freeHand, dt, M.hand * 2, false);
    }
    vg.rotation.x += (look - vg.rotation.x) * (1 - Math.exp(-M.view * dt));
    // the lighter alone (no cigarette): out and lit while lighterOn
    if (!showCig) { lighterK += ((lighterOn ? 1 : 0) - lighterK) * Math.min(1, dt / 0.1); lighterUp = ease(lighterK); flameOn = lighterOn && lighterK > 0.6; lighterPose = V.lighterAlone; }
    else lighterK = 0;
    var lWas = lighterRig.visible;
    lighterRig.visible = lighterUp > 0.02;
    if (lighterRig.visible) {
      var d = V.lighterDown, p = lighterPose, lu = lighterRig.userData;
      lu.tp = lu.tp || new THREE.Vector3(); lu.tq = lu.tq || new THREE.Quaternion(); lu.te = lu.te || new THREE.Euler();
      lu.tp.set(p.pos[0] + (d[0] - p.pos[0]) * (1 - lighterUp), p.pos[1] + (d[1] - p.pos[1]) * (1 - lighterUp) + Math.sin(t * 1.3) * V.idleBob, p.pos[2] + (d[2] - p.pos[2]) * (1 - lighterUp));
      lu.tq.setFromEuler(lu.te.set(p.rot[0], p.rot[1], p.rot[2]));
      follow(lighterRig, dt, V.smooth.lighter, !lWas || lighterSnap);
    }
    if (hide) { lighterRig.visible = false; if (hide === 'all') { cigRig.visible = false; freeHand.visible = false; } } // 2026-11-29: never three arms
    flame.visible = flameOn && lighterRig.visible;
    var fl = 1 + (Math.sin(t * 31) * 0.5 + Math.sin(t * 17.3) * 0.5) * L.flame.flicker;
    if (flame.visible) { flame.scale.set(1, fl, 1); lighterRig.userData.outer.material.opacity = 0.75 + 0.15 * fl; }
    sparkM.visible = sparkT > 0 && lighterRig.visible; if (sparkM.visible) { var sk = sparkT / L.spark.time; sparkM.scale.setScalar(0.6 + sk); sparkM.material.opacity = sk; }
    // the light: flame, spark flash, the tip
    var inten = 0, dist = L.tip.distance;
    if (flame.visible) { inten = L.flame.intensity * fl; dist = L.flame.distance; }
    if (sparkM.visible) { inten = Math.max(inten, L.spark.intensity * (sparkT / L.spark.time)); dist = Math.max(dist, L.spark.distance); }
    if (showCig && st.lit && cig.visible && cigRig.visible) { var tk = st.state === 'drag' ? L.tip.drag : L.tip.intensity; if (inten < tk) { inten = tk; dist = L.tip.distance; } }
    light.intensity = inten; light.distance = dist;
    if (flame.visible || sparkM.visible) { V3 = V3 || new THREE.Vector3(); lighterRig.userData.lighter.userData.top.getWorldPosition(V3); camera.worldToLocal(V3); light.position.copy(V3); }
    else if (showCig && cigRig.visible) { V3 = V3 || new THREE.Vector3(); cig.userData.end.getWorldPosition(V3); camera.worldToLocal(V3); light.position.copy(V3); }
    // a thin wisp off the lit tip now and then
    if (showCig && st.lit && cig.visible && st.state !== 'drag') {
      wispT -= dt;
      if (wispT <= 0) { wispT = C().smoke.wispEvery; cig.userData.end.getWorldPosition(V3); puffAt(V3.x, V3.y, V3.z, 0, 0, 1, 0, 0.35); }
    }
    updatePuffs(dt);
  }
  // The flicked butt (2026-11-16): flies off the fingers in an arc, tumbles, lands and glows on the floor a while, then goes
  var butt = { g: null, vx: 0, vy: 0, vz: 0, t: 0, on: false, thrown: false, landed: false, spin: 0 };
  function throwButt() {
    if (butt.thrown) return; butt.thrown = true;
    if (!butt.g) { butt.g = makeCig(); butt.g.visible = false; scene.add(butt.g); }
    var g = butt.g, B = C().view.butt;
    cig.getWorldPosition(g.position); cig.getWorldQuaternion(g.quaternion);
    setBurn(g, st.paper); setGlow(g, 0.3, true); setPaper(g, st.kind);
    V3 = V3 || new THREE.Vector3(); camera.getWorldDirection(V3);
    var rx = -V3.z, rz = V3.x, l = Math.hypot(rx, rz) || 1; rx /= l; rz /= l; // the view's right
    butt.vx = V3.x * B.speed + rx * B.side; butt.vz = V3.z * B.speed + rz * B.side; butt.vy = B.up + V3.y * B.speed;
    butt.t = 0; butt.on = true; butt.landed = false; butt.spin = B.spin; g.visible = true;
  }
  function buttStep(dt) {
    if (!butt.on) return;
    var g = butt.g, B = C().view.butt; butt.t += dt;
    if (!butt.landed) {
      butt.vy -= 9.8 * dt; g.position.x += butt.vx * dt; g.position.y += butt.vy * dt; g.position.z += butt.vz * dt;
      g.rotation.x += butt.spin * dt; g.rotation.z += butt.spin * 0.6 * dt;
      if (g.position.y <= 0.005) { g.position.y = 0.005; butt.landed = true; butt.t = 0; g.rotation.set(Math.PI / 2, g.rotation.y, 0); setGlow(g, 0, true); }
    } else if (butt.t > B.glow) { setGlow(g, 0, false); if (butt.t > B.glow + 2) { g.visible = false; butt.on = false; } }
  }

  // R427: each hack of the cough kicks the view (added in render, like the bite jolt)
  function shake() {
    var S = C().coughShake, o = { pitch: 0, roll: 0 };
    if (window.CandyView) { var ch = CandyView.shake(); o.pitch += ch.pitch; o.roll += ch.roll; } // 2026-11-25: the chewing bob
    if (coughAt < 0) return o;
    curKicks().forEach(function (k, i) {
      var tt = coughAt - k; if (tt < 0) return;
      var env = Math.exp(-tt * S.decay) * Math.sin(tt * S.freq * 2 * Math.PI);
      o.pitch += env * S.pitch; o.roll += env * S.roll * (i % 2 ? 1 : -1);
    });
    return o;
  }
  // The light Pirates see you by (R431): the flame, else the lit tip
  function detectLight() {
    var L = C().light;
    if (flame && flame.visible) return { r: L.flame.detectR, level: L.flame.detectLevel };
    if (st && st.candy) return null; // 2026-11-25: a candy bar gives no light
    if (st && st.lit && st.state !== 'done' && st.state !== 'flick') return { r: L.tip.detectR, level: L.tip.detectLevel };
    return null;
  }

  // ---- Pirates (R430): a cigarette on the lips, no light-up; it never leaves the mouth while exhaling ----
  function attach(model) {
    var u = model.userData, P = u.parts; if (!P || !P.head || u.cig) return u.cig || null;
    var J = PirateModel.DEFAULTS.joints, c = makeCig();
    c.position.set(0.012, J.eyeY - 0.088, J.eyeZ + 0.03); c.rotation.set(Math.PI / 2 + 0.15, 0, -0.3); // out of the mouth, a little down and to its left
    var K = CONFIG.smoking.kinds, pk = K && K[(C().pirate && C().pirate.item) || ''];
    if (pk && pk.paper !== undefined) c.userData.paper.material.color.setHex(pk.paper); // 2026-11-17: a Pirate smokes Contraband (black paper)
    c.visible = false; P.head.add(c); u.cig = c;
    var hand = makeCig(); if (pk && pk.paper !== undefined) hand.userData.paper.material.color.setHex(pk.paper); hand.position.set(0, -0.08, 0.03); hand.rotation.x = Math.PI / 2; hand.visible = false; if (P.handL) P.handL.add(hand); u.cigHand = hand;
    return c;
  }
  function pirateView(model, s, dt) {
    if (window.CandyView) { if (s && s.candy) { if (model.userData.cig) { model.userData.cig.visible = false; model.userData.cigHand.visible = false; } CandyView.pirateView(model, s); return; } CandyView.pirateHide(model); } // 2026-11-25: a Pirate's candy bar
    var u = model.userData; if (!u.cig) attach(model); if (!u.cig) return;
    var on = !!s && s.state !== 'done';
    u.cig.visible = on && s.onLips; u.cigHand.visible = on && !s.onLips && s.state === 'lift';
    if (!on) return;
    var drawing = s.state === 'drag' ? Math.min(1, s.t / 0.4) : 0;
    setGlow(u.cig, drawing, true); setBurn(u.cig, Math.max(0, s.burn) / C().pirate.burnTime);
    s.wispT = (s.wispT || 0) - (dt || 0);
    if (u.cig.visible && s.state !== 'drag' && s.wispT <= 0) { s.wispT = C().smoke.wispEvery * 1.5; V3 = V3 || new THREE.Vector3(); u.cig.userData.end.getWorldPosition(V3); puffAt(V3.x, V3.y, V3.z, 0, 0, 1, 0, 0.3); }
  }
  // A Pirate's exhale: from the mouth, along its facing
  function pirateExhale(model, yaw) {
    var u = model.userData; if (!u.cig) return;
    V3 = V3 || new THREE.Vector3(); u.cig.getWorldPosition(V3);
    puffAt(V3.x, V3.y, V3.z, Math.sin(yaw), Math.cos(yaw), C().smoke.exhalePuffs, 0.6, 0.9);
  }

  return { makeLighter: makeLighter, setLook: setLook, // 2026-11-24: the same lighter model is the inventory's LIGHTER slot picture (item-look.js)
    init: init, reset: reset, start: start, stop: stop, discard: discard, step: step, update: update, setLighter: setLighter, setHide: setHide, lighterOn: function () { return lighterOn; },
    state: function () { return st; }, shake: shake, coughKicks: coughKicks, coughHacks: curKicks,
    setFloor: function (fn) { floorFn = fn; }, floorY: function (p) { return floorFn ? floorFn(p) : 0; }, // 2026-11-25: where a thrown wrapper lands (game.js: the player's floor)
    flameLit: function () { return !!(flame && flame.visible && lighterRig && lighterRig.visible); }, detectLight: detectLight, attach: attach, pirateView: pirateView, pirateExhale: pirateExhale,
    // 2026-11-23 (R1361): the flicked butt while it is lit (flying, or glowing where it landed), for Fuel Can puddles; else null
    buttSpark: function () { if (!butt.on || !butt.g || (butt.landed && butt.t > C().view.butt.glow)) return null; var q = butt.g.position; return { x: q.x, y: q.y, z: q.z }; },
    puffAt: puffAt, rigs: function () { return { cig: cigRig, lighter: lighterRig, free: freeHand, light: light, butt: butt }; } };
})();
