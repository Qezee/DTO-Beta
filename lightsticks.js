// Light sticks in the raid (2026-11-22, Laurent; plan lightstick-plan.md, milestone 3). Rules: rules/lightsticks.js; numbers:
// CONFIG.lightsticks; the model: models/lightstick.js. The LEFT hand only: the gun stays up in the right.
//   LightSticks.init(camera, scene, ctx)   ctx: { hit() -> the throw segment test (game.js throwHit(false)), inSpace(x, z) -> bool,
//                                          floorY(x, z) -> the floor height there }
//   LightSticks.step(dt, down, st)         the key state and what the game allows. st: { can, has, x, y, z, yaw, dir:{x,y,z}, time, hide }
//                                          (hide: the hand is not drawn this frame: a pull-up, the watch up)
//                                          returns events: { type: 'noStick' } (pressed with none), { type: 'placed', how: 'drop'|'toss' }
//                                          (the game takes one stick from the pack), { type: 'landed', x, y, z } (a toss came to rest)
//   LightSticks.busy()                     the left hand is in use (the watch stays down)
//   LightSticks.share()                    0..1 how far the left hand is up (the gun's left hand lets go by that much)
//   LightSticks.list()                     the placed sticks (oldest first): { x, y, z, colour, t }
//   LightSticks.points()                   the sticks as light points for enemy sight (rules/lightsticks.js)
//   LightSticks.update(dt, px, pz)         flights, glow dimming, the real-light pool (the nearest few)
//   LightSticks.reset()                    a new raid: no sticks, hand down
var LightSticks = (function () {
  var camera = null, scene = null, ctx = null, rig = null, pool = [], placed = [], flights = [], root = null;
  var phase = 'idle', pt = 0, heldT = 0, relKind = 'drop', relPower = 0, released = false, backFrom = 'ready';
  function C() { return CONFIG.lightsticks; }
  var V = function (a) { return new THREE.Vector3(a[0], a[1], a[2]); };

  // Camera-space poses of the left wrist: at, forearm (wrist toward the elbow), palm (the way the palm faces), curl 0 open .. 1 closed
  var POSE = {
    rest:  { at: [-0.30, -0.56, -0.10], f: [-0.5, -0.7, 0.5],   p: [0.3, 0.9, 0.3],   curl: 1 },
    ready: { at: [-0.17, -0.22, -0.36], f: [-0.35, -0.35, 0.87], p: [0.55, 0.8, -0.2], curl: 1 },
    wind:  { at: [-0.22, -0.18, -0.22], f: [-0.4, -0.2, 0.9],   p: [0.4, 0.8, 0.2],   curl: 1 },
    drop:  { at: [-0.12, -0.46, -0.46], f: [-0.25, -0.65, 0.7], p: [0, -1, 0],         curl: 0.1 },
    toss:  { at: [-0.10, -0.14, -0.62], f: [-0.15, -0.2, 0.97], p: [0, -0.8, 0.2],     curl: 0.1 }
  };
  function mixPose(a, b, k) {
    return { at: V(a.at).lerp(V(b.at), k), f: V(a.f).normalize().lerp(V(b.f).normalize(), k).normalize(), p: V(a.p).normalize().lerp(V(b.p).normalize(), k).normalize(), curl: a.curl + (b.curl - a.curl) * k };
  }
  function ease(k) { k = Math.max(0, Math.min(1, k)); return k * k * (3 - 2 * k); }
  var mB = new THREE.Matrix4(), qT = new THREE.Quaternion();
  function handQuat(f, p, out) { // the hand's +z along the forearm f, its palm (-y) facing p
    var z = f.clone().normalize(), y = p.clone().negate(); y.addScaledVector(z, -y.dot(z)).normalize();
    var x = new THREE.Vector3().crossVectors(y, z);
    mB.makeBasis(x, y, z); return out.setFromRotationMatrix(mB);
  }

  function init(cam, sc, c) {
    camera = cam; scene = sc; ctx = c;
    root = new THREE.Group(); scene.add(root);
    for (var i = 0; i < C().realLights; i++) { var l = new THREE.PointLight(0xffffff, 0, C().realDistance, C().realDecay); l.position.set(0, -50, 0); scene.add(l); pool.push(l); }
    buildRig();
  }
  function buildRig() {
    var WM = CONFIG.weaponModels, g = new THREE.Group(), hand = Hands.make('left'), arms = WM.arms ? [Hands.upperArm(hand, g, true)] : [];
    g.add(hand); hand.scale.setScalar((CONFIG.watch && CONFIG.watch.rigScale) || 0.85);
    g.visible = false; camera.add(g);
    rig = { g: g, hand: hand, parts: hand.userData.parts, upper: arms, stick: null };
    g.traverse(function (o) { o.layers.set(WM.layer); });
  }
  function curlTo(k) { // 1 = a loose fist round the stick, 0 = open
    var cu = CONFIG.watch.curl, P = rig.parts;
    for (var i = 0; i < 4; i++) for (var j = 0; j < 3; j++) if (P['f' + i + '_' + j]) P['f' + i + '_' + j].rotation.x = cu[j] * (0.12 + 0.88 * k);
    if (P.th0) P.th0.rotation.set(-0.5, -0.3, 0);
  }
  function showStick(on) {
    if (rig.stick) { rig.hand.remove(rig.stick); rig.stick = null; }
    if (!on) return;
    var s = LightStick.build(LightStick.colour()); s.position.set(0, -0.034, -0.05); s.rotation.y = 0.12;
    s.traverse(function (o) { o.layers.set(CONFIG.weaponModels.layer); });
    rig.hand.add(s); rig.stick = s;
  }
  function pose(P) {
    rig.hand.quaternion.copy(handQuat(P.f, P.p, qT));
    rig.hand.position.copy(P.at);
    curlTo(P.curl);
    Hands.updateArms(rig.upper, camera, 0);
  }

  // A soft glow round each stick so a trail of them reads from far off (a 10 cm stick is a few pixels at 6 m). CONFIG.lightsticks.halo: { size m, opacity }; size 0 = none
  var haloTex = null;
  function haloMap() {
    if (haloTex) return haloTex;
    var cv = document.createElement('canvas'); cv.width = cv.height = 64; var g = cv.getContext('2d'), gr = g.createRadialGradient(32, 32, 1, 32, 32, 31);
    gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.25, 'rgba(255,255,255,0.45)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = gr; g.fillRect(0, 0, 64, 64); return (haloTex = new THREE.CanvasTexture(cv));
  }
  function place(x, y, z, colour, time) {
    var f = LightStick.flat(colour), m = f.mesh, H = C().halo, set = f.set, halo = null;
    m.position.set(x, y + 0.001, z); m.rotation.y = Math.random() * Math.PI * 2; root.add(m);
    if (H && H.size > 0) {
      halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: haloMap(), color: m.userData.light.clone(), transparent: true, opacity: H.opacity, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }));
      halo.scale.setScalar(H.size); halo.position.set(x, y + 0.03, z); root.add(halo);
      set = function (k) { f.set(k); halo.material.opacity = H.opacity * k; };
    }
    placed.push({ x: x, y: y, z: z, colour: colour, t: time || 0, mesh: m, halo: halo, set: set });
    var w = ctx && ctx.water ? ctx.water(x, z) : null; // 2026-11-29: dropped over or in deep water, it sinks to the bottom (still glowing)
    if (w && y > w.bottom + 0.001) placed[placed.length - 1].sink = w;
    regrade();
    return placed[placed.length - 1];
  }
  function regrade() { var n = placed.length; placed.forEach(function (s, i) { s.set(LightStickRules.glow(C(), n, i)); }); }

  function dropSpot(st) {
    var a = C(), fx = -Math.sin(st.yaw), fz = -Math.cos(st.yaw), rx = Math.cos(st.yaw), rz = -Math.sin(st.yaw);
    var x = st.x + fx * a.dropAhead - rx * a.dropAside, z = st.z + fz * a.dropAhead - rz * a.dropAside;
    if (!ctx.inSpace(x, z)) { x = st.x; z = st.z; }
    return { x: x, y: st.y, z: z };
  }
  function doRelease(st, ev) {
    var colour = LightStick.colour(), T = CONFIG.throwing;
    if (relKind === 'drop') {
      var d = dropSpot(st); place(d.x, d.y, d.z, colour, st.time); ev.push({ type: 'placed', how: 'drop', x: d.x, y: d.y, z: d.z }); return;
    }
    var rx = Math.cos(st.yaw), rz = -Math.sin(st.yaw), o = { x: st.x - rx * 0.14, y: st.y + (st.eye || 1.6), z: st.z - rz * 0.14 };
    var p = ThrowRules.launch(T, o, st.dir, LightStickRules.tossSpeed(C(), relPower)), f = LightStick.flat(colour);
    f.mesh.position.set(p.x, p.y, p.z); root.add(f.mesh);
    flights.push({ p: p, mesh: f.mesh, colour: colour, spin: 14, t: st.time });
    ev.push({ type: 'placed', how: 'toss' });
  }

  function step(dt, down, st) {
    var ev = [], A = C().animTime;
    var can = !!(st && st.can);
    if (phase === 'idle') {
      if (down && !relDown && can) {
        if (!st.has) { ev.push({ type: 'noStick' }); }
        else { phase = 'raise'; pt = 0; heldT = 0; released = false; showStick(true); rig.g.visible = true; }
      }
    } else if (phase === 'raise' || phase === 'ready') {
      heldT += dt;
      if (!can || !st.has) { phase = 'back'; pt = 0; backFrom = 'ready'; }
      else if (phase === 'raise') { pt += dt; if (pt >= A.raise) { phase = 'ready'; pt = 0; } }
      if (!down && (phase === 'raise' || phase === 'ready')) { // let go: tap = drop, hold = toss
        relKind = LightStickRules.action(C(), heldT); relPower = LightStickRules.power(C(), heldT);
        phase = 'rel'; pt = 0; released = false;
      }
    } else if (phase === 'rel') {
      pt += dt; var dur = relKind === 'drop' ? A.drop : A.toss, at = relKind === 'drop' ? 0.7 : 0.62;
      if (!released && pt / dur >= at) { released = true; doRelease(st, ev); showStick(false); }
      if (pt >= dur) { phase = 'back'; pt = 0; backFrom = relKind; }
    } else if (phase === 'back') {
      pt += dt; if (pt >= A.back) { phase = 'idle'; rig.g.visible = false; showStick(false); }
    }
    relDown = down;
    if (phase !== 'idle') { drawHand(dt); rig.g.visible = !(st && st.hide); } // st.hide (2026-11-29): a pull-up or the watch up, no third arm
    return ev;
  }
  var relDown = false;
  function drawHand(dt) {
    var A = C().animTime, P;
    if (phase === 'raise') P = mixPose(POSE.rest, POSE.ready, ease(pt / A.raise));
    else if (phase === 'ready') { P = mixPose(POSE.ready, POSE.ready, 0); P.at.y += Math.sin(heldT * 5) * 0.003; }
    else if (phase === 'rel') {
      var dur = relKind === 'drop' ? A.drop : A.toss, k = pt / dur;
      if (relKind === 'drop') P = k < 0.7 ? mixPose(POSE.ready, POSE.drop, ease(k / 0.7)) : mixPose(POSE.drop, POSE.drop, 0);
      else P = k < 0.3 ? mixPose(POSE.ready, POSE.wind, ease(k / 0.3)) : mixPose(POSE.wind, POSE.toss, ease((k - 0.3) / 0.35));
      if (k >= (relKind === 'drop' ? 0.7 : 0.62)) P.curl = 0.1; else if (relKind === 'toss' && k < 0.62) P.curl = 1;
    } else { // back: from where the release ended down to rest
      P = mixPose(POSE[backFrom], POSE.rest, ease(pt / A.back));
    }
    pose(P);
  }

  function update(dt, px, pz) {
    var T = CONFIG.throwing, a = C();
    var WL = CONFIG.swim && CONFIG.swim.lights;
    flights = flights.filter(function (f) {
      var fw = ctx.water && WL ? ctx.water(f.p.x, f.p.z) : null; // 2026-11-29: tossed under the water, it slows and drifts down
      if (fw && f.p.y < fw.surface) SwimRules.waterDrag(f.p, dt, WL.sink.drag, T.gravity, 0.15);
      var h = ThrowRules.step(f.p, T, dt, ctx.hit());
      f.mesh.position.set(f.p.x, f.p.y, f.p.z); f.mesh.rotation.z += f.spin * dt; f.mesh.rotation.y += f.spin * 0.4 * dt;
      if (!h) return true;
      var land = ThrowRules.landing(T, h, f.p.vx, f.p.vz);
      if (!ctx.inSpace(land.x, land.z)) { land.x = f.p.x - f.p.vx * 0.05; land.z = f.p.z - f.p.vz * 0.05; land.y = ctx.floorY(land.x, land.z); }
      root.remove(f.mesh); f.mesh.geometry.dispose();
      var s = place(land.x, land.y, land.z, f.colour, f.t);
      landedEv.push({ type: 'landed', x: land.x, y: land.y, z: land.z, stick: s });
      return false;
    });
    placed.forEach(function (s) { // 2026-11-29: sinking to the bottom of deep water
      if (!s.sink) return;
      var ny = SwimRules.sinkY(s.y, s.sink.surface, s.sink.bottom, WL.sink.stick, dt);
      s.mesh.position.y += ny - s.y; if (s.halo) s.halo.position.y += ny - s.y; s.y = ny;
      s.mesh.rotation.y += dt * 0.6;
      if (ny <= s.sink.bottom) s.sink = null;
    });
    var idx = LightStickRules.realLights(a, placed, px, pz), n = placed.length;
    pool.forEach(function (l, i) {
      var s = idx[i] !== undefined ? placed[idx[i]] : null;
      if (!s) { l.intensity = 0; return; }
      var g = LightStickRules.glow(a, n, idx[i]);
      l.color.copy(s.mesh.userData.light); l.position.set(s.x, s.y + 0.12, s.z); l.intensity = a.realIntensity * g;
    });
  }
  var landedEv = [];
  function takeLanded() { var o = landedEv; landedEv = []; return o; }
  function reset() {
    placed.forEach(function (s) { root.remove(s.mesh); s.mesh.geometry.dispose(); if (s.halo) { root.remove(s.halo); s.halo.material.dispose(); } }); placed = [];
    flights.forEach(function (f) { root.remove(f.mesh); f.mesh.geometry.dispose(); }); flights = [];
    pool.forEach(function (l) { l.intensity = 0; });
    phase = 'idle'; relDown = false; landedEv = []; if (rig) { rig.g.visible = false; showStick(false); }
  }
  return {
    init: init, step: step, update: update, reset: reset, takeLanded: takeLanded,
    busy: function () { return phase !== 'idle'; },
    // 2026-11-29 (no third arm): how far the left hand is up, 0 down .. 1 up; the gun's left hand lets go by this much (weapons.js)
    share: function () { var A = C().animTime; return phase === 'idle' ? 0 : phase === 'raise' ? ease(pt / A.raise) : phase === 'back' ? 1 - ease(pt / A.back) : 1; },
    list: function () { return placed; },
    points: function () { return LightStickRules.points(C(), placed); },
    place: function (x, y, z, colour, time) { return place(x, y, z, colour || LightStick.colour(), time); }, // test hook and the debug panel
    flights: function () { return flights.length; }
  };
})();
