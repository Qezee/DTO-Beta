// Flea model (2026-11-29; AstropodDesign round 1, viewer only). Laurent: "Small tick-looking creatures that emerge from the floor ... They can
// spawn anywhere, at any time, burrowing out of the ground, the walls, or the ceilings. They are relatively slow, but they can get overwhelming in
// numbers. They attack by whistling, then leaping at the player. If they hit the player with their leap, they deal 5 damage and apply 2 stacks of
// bleed." "Make a version per visual inspiration" (look/flea-refs/1 to 3). One look per picture, each a different fear; our own shapes made in code,
// mixed from the pictures and real animals (tick, flea, camel cricket, camel spider, harvestman, assassin bug):
//   A Maw (picture 1): a round pale spotted body under a dark hood of shell plates, a rust ribbed belly, the whole front a hooked mouth with a dark
//     throat, hooked mandibles at its corners; thick spiked forearms in front, four long thin scythe legs. "It opens its whole front and lands on your face with it."
//   B Spring (picture 2): a low wedge of spined shell with no face but a slit and two red-tipped hooks, two red-hooked forelegs held up round the
//     face, two great folded jump legs over the back, a short ribbed tail tucked under. "It sits coiled; when it springs it is in your face, hooks first."
//   C Engorged (picture 3): a small hard head low at the front with a barbed needle and two hooked jaws beside it, a swollen belly of glossy dark
//     plates with blood showing in the seams, eight thin legs, the front pair raised and feeling for you. "It wants your blood: the needle goes in and the belly fills."
// Colours and sizes in CONFIG.fleas.model.looks (placeholders until Laurent picks and Art Direction sets the palette).
//
// FleaModel.make(look, opts) -> THREE.Group, built 1 m long and scaled to CONFIG.fleas.length (or opts.length); head toward +z, back toward +y,
//   feet on y 0, origin under the middle of the body. opts: { length, scale (individual size, 1 = config) }. userData: { look, spec, length,
//   rig (whole-body group: the leap, the flip), body (pivot: bob, pitch, shudder), head (pivot: look at), jaws: [{ g, ax, rest, open }],
//   abd (pivot: pump and sway), legs: [{ hip, knee, L1, L2, hip0: [x, y, z], foot: [x, y, z], kind, s, pair }], mats, tris, meshes }
// FleaModel.ik(leg, x, y, z)   solves hip and knee so the leg's tip reaches (x, y, z) in the rig's space, knee up (leg.kneeDown: down)
// FleaModel.setAlpha(model, a) / FleaModel.setClip(model, planes) / FleaModel.looks()
var FleaModel = (function () {
  var PI = Math.PI, texCache = {};
  function M() { return CONFIG.fleas.model; }
  function looks() { var L = M().looks; return Object.keys(L).map(function (k) { return { id: k, name: L[k].name }; }); }
  // a grey speckle the material's colour multiplies: crisp 64 px pixels like the ship's textures (look/ship-look.md)
  function speckTex(seed, dens) {
    var key = seed + ':' + dens; if (texCache[key]) return texCache[key];
    var c = document.createElement('canvas'); c.width = c.height = 64; var x = c.getContext('2d'), r = seed;
    function rnd() { r = (r * 9301 + 49297) % 233280; return r / 233280; }
    x.fillStyle = '#ffffff'; x.fillRect(0, 0, 64, 64);
    for (var i = 0; i < dens; i++) { var g = Math.floor(40 + rnd() * 90); x.fillStyle = 'rgb(' + g + ',' + g + ',' + g + ')'; var w = 1 + Math.floor(rnd() * 2.2); x.fillRect(Math.floor(rnd() * 64), Math.floor(rnd() * 64), w, w); }
    var t = new THREE.CanvasTexture(c); t.magFilter = THREE.NearestFilter; t.minFilter = THREE.NearestFilter; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(2, 2);
    texCache[key] = t; return t;
  }
  function mat(hex, o, list) {
    o = o || {};
    var m = new THREE.MeshStandardMaterial({ color: hex, roughness: o.rough != null ? o.rough : 0.55, metalness: o.metal || 0.04, flatShading: o.flat !== false });
    if (o.speck) m.map = speckTex(o.speck, o.dens || 260);
    list.push(m); return m;
  }
  function ell(rx, ry, rz, m, x, y, z, w, h) { var me = new THREE.Mesh(new THREE.SphereGeometry(1, w || 10, h || 6), m); me.scale.set(rx, ry, rz); me.position.set(x || 0, y || 0, z || 0); return me; }
  function dome(rx, ry, rz, m, x, y, z, w) { var me = new THREE.Mesh(new THREE.SphereGeometry(1, w || 10, 4, 0, PI * 2, 0, PI / 2), m); me.scale.set(rx, ry, rz); me.position.set(x || 0, y || 0, z || 0); return me; }
  // a tube along +z from 0 to len, radius r0 at 0 and r1 at len
  function tubeZ(len, r0, r1, sides) { var g = new THREE.CylinderGeometry(Math.max(r1, 0.0008), r0, len, sides || 5, 1); g.translate(0, len / 2, 0); g.rotateX(PI / 2); return g; }
  function tube(len, r0, r1, m, sides) { return new THREE.Mesh(tubeZ(len, r0, r1, sides), m); }
  // a cone whose point is toward +z from its base at the origin
  function spike(r, len, m, sides) { var g = new THREE.ConeGeometry(r, len, sides || 4); g.translate(0, len / 2, 0); g.rotateX(PI / 2); return new THREE.Mesh(g, m); }
  // a hook: two tube pieces along +z bending by `bend` (rad, about x: + curls down), ending in a point
  function hook(len, r, bend, m, tipM) {
    var g = new THREE.Group(), a = tube(len * 0.55, r, r * 0.7, m, 4); g.add(a);
    var j = new THREE.Group(); j.position.z = len * 0.55; j.rotation.x = bend; g.add(j);
    j.add(spike(r * 0.7, len * 0.5, tipM || m, 4)); return g;
  }
  function count(g) { var n = 0, me = 0; g.traverse(function (o) { if (o.isMesh) { me++; n += (o.geometry.index ? o.geometry.index.count : o.geometry.attributes.position.count) / 3; } }); return [n, me]; }

  // ---- legs: a hip pivot (order YXZ, the femur along +z), a knee pivot at the femur's end, the tibia along +z to the tip ----
  function makeLeg(rig, L, row, s, pair, mats, P) {
    var hx = row[0], hz = row[1], fx = row[2], fz = row[3], L1 = row[4], L2 = row[5], r = row[6], kind = row[7];
    var hip = new THREE.Group(); hip.rotation.order = 'YXZ'; rig.add(hip);
    var knee = new THREE.Group(); knee.rotation.order = 'YXZ'; knee.position.z = L1; hip.add(knee);
    var look = P.look;
    if (look === 'A') {
      if (pair === 0) { // thick spiked forearms (picture 1's front arms): pale spotted, three spines swept toward the hook, a dark hook at the tip
        hip.add(tube(L1, r * 1.1, r * 0.9, P.skinM, 5)); knee.add(ell(r * 1.0, r * 1.0, r * 1.0, P.skinM, 0, 0, 0, 5, 4));
        var fore = tube(L2 * 0.86, r * 1.05, r * 0.55, P.skinM, 5); fore.scale.y = 1.25; knee.add(fore);
        for (var q = 0; q < 4; q++) { var sp = spike(r * 0.32, r * (1.6 - q * 0.2), P.clawM, 3); sp.position.set(0, -r * 0.8, L2 * (0.18 + q * 0.18)); sp.rotation.x = 2.3; knee.add(sp); } // under-spines swept toward the hand
        var h = hook(L2 * 0.2, r * 0.5, 0.9, P.clawM); h.position.z = L2 * 0.82; h.rotation.x = 0.3; knee.add(h);
      } else { // long thin scythe legs: a pale femur, a dark flattened blade of a tibia tapering to a point
        hip.add(tube(L1, r * 1.1, r * 0.85, P.skinM, 4)); knee.add(ell(r * 1.1, r * 1.1, r * 1.1, P.clawM, 0, 0, 0, 5, 3));
        var bl = tube(L2, r * 1.15, r * 0.12, P.clawM, 4); bl.scale.set(0.55, 1.5, 1); knee.add(bl);
        var sp2 = spike(r * 0.35, r * 2.2, P.clawM, 3); sp2.position.set(0, r * 0.9, L2 * 0.35); sp2.rotation.x = -2.6; knee.add(sp2); // one backward spur
      }
    } else if (look === 'B') {
      if (kind === 'jump') { // the spring: a bulging thigh, a thin saw-backed shin, red hooks at the foot
        var th = ell(r * 1.25, r * 2.0, L1 * 0.52, P.shellM, 0, 0, L1 * 0.5, 8, 5); hip.add(th);
        for (var rb = 0; rb < 4; rb++) { var rg = ell(r * 1.32, r * 0.3, L1 * 0.04, P.bellyM, 0, -r * 0.9, L1 * (0.28 + rb * 0.13), 5, 2); hip.add(rg); } // pale ribs under the thigh
        knee.add(ell(r * 0.8, r * 0.8, r * 0.8, P.shellM, 0, 0, 0, 5, 3));
        knee.add(tube(L2, r * 0.6, r * 0.3, P.shellM, 4));
        for (var sw = 0; sw < 6; sw++) { var ts = spike(r * 0.22, r * (1.1 + (sw % 2) * 0.5), sw > 3 ? P.clawM : P.shellM, 3); ts.position.set(0, r * 0.4, L2 * (0.2 + sw * 0.13)); ts.rotation.x = -2.5; knee.add(ts); }
        var fh = hook(L2 * 0.12, r * 0.35, 1.0, P.clawM); fh.position.z = L2 * 0.94; knee.add(fh);
      } else if (kind === 'arm') { // raised hooks round the face: dark shell, a saw edge, the red point
        hip.add(tube(L1, r * 1.0, r * 0.8, P.shellM, 4)); knee.add(ell(r * 0.85, r * 0.85, r * 0.85, P.shellM, 0, 0, 0, 5, 3));
        knee.add(tube(L2 * 0.7, r * 0.85, r * 0.55, P.shellM, 4));
        for (var sa = 0; sa < 3; sa++) { var st = spike(r * 0.22, r * 1.0, P.shellM, 3); st.position.set(0, -r * 0.5, L2 * (0.2 + sa * 0.16)); st.rotation.x = 2.4; knee.add(st); }
        var ah = hook(L2 * 0.34, r * 0.55, 1.1, P.shellM, P.clawM); ah.position.z = L2 * 0.66; knee.add(ah);
      } else { // thin walking legs
        hip.add(tube(L1, r, r * 0.8, P.shellM, 4)); knee.add(tube(L2, r * 0.8, r * 0.2, P.shellM, 4));
        var wh = spike(r * 0.4, r * 1.6, P.clawM, 3); wh.position.z = L2 * 0.9; wh.rotation.x = 0.8; knee.add(wh);
      }
    } else { // C: eight thin glossy legs, a pale joint, a hooked tip
      hip.add(tube(L1, r * 1.15, r * 0.9, P.shellM, 4)); knee.add(ell(r * 1.0, r * 1.0, r * 1.0, P.fleshM, 0, 0, 0, 4, 3));
      knee.add(tube(L2 * 0.9, r * 0.9, r * 0.45, P.shellM, 4));
      var ch = hook(L2 * 0.14, r * 0.45, 1.0, P.clawM); ch.position.z = L2 * 0.88; knee.add(ch);
    }
    var hy = kind === 'arm' || kind === 'quest' ? 0.03 : kind === 'jump' ? 0.02 : 0;
    var fy = kind === 'arm' ? 0.14 : kind === 'quest' ? 0.2 : 0; // raised legs: the tip's rest height over the hip line
    return { hip: hip, knee: knee, L1: L1, L2: L2, hip0: [s * hx, hy, hz], foot: [s * fx, fy, fz], kind: kind, s: s, pair: pair };
  }

  // two-bone solve: the tip of the leg to (x, y, z) in the rig's space; the knee stays up
  function ik(leg, x, y, z) {
    var hp = leg.hip.position, dx = x - hp.x, dy = y - hp.y, dz = z - hp.z, h = Math.sqrt(dx * dx + dz * dz), L1 = leg.L1, L2 = leg.L2;
    var d = Math.min(L1 + L2 - 1e-4, Math.max(Math.abs(L1 - L2) + 1e-4, Math.sqrt(h * h + dy * dy)));
    var phi = Math.atan2(dy, h), a = Math.acos(Math.max(-1, Math.min(1, (L1 * L1 + d * d - L2 * L2) / (2 * L1 * d))));
    var b = Math.acos(Math.max(-1, Math.min(1, (L1 * L1 + L2 * L2 - d * d) / (2 * L1 * L2))));
    var dn = leg.kneeDown ? -1 : 1; // kneeDown: the knee bends to the rig's underside (a dead Flea on its back: up, over its belly)
    leg.hip.rotation.y = Math.atan2(dx, dz); leg.hip.rotation.x = -(phi + a * dn); leg.knee.rotation.x = (PI - b) * dn;
  }

  function make(look, opts) {
    opts = opts || {};
    var L = M().looks[look] || M().looks.A, mats = [], root = new THREE.Group(), rig = new THREE.Group(), body = new THREE.Group();
    root.add(rig); rig.add(body); body.position.y = L.hipY;
    var P = { look: look in M().looks ? look : 'A' };
    P.skinM = mat(L.skin, { rough: L.rough, speck: 11 + look.charCodeAt(0), dens: look === 'A' ? 420 : 200 }, mats);
    P.shellM = mat(L.shell, { rough: look === 'C' ? 0.22 : L.rough + 0.15, metal: look === 'C' ? 0.12 : 0.04, speck: look === 'B' ? 77 : 0, dens: 160 }, mats);
    P.bellyM = mat(L.belly, { rough: 0.38 }, mats);
    P.fleshM = mat(L.flesh, { rough: 0.25 }, mats);
    P.teethM = mat(L.teeth, { rough: 0.35 }, mats);
    P.clawM = mat(L.claw, { rough: 0.35 }, mats);
    var darkM = mat(0x050303, { rough: 0.9 }, mats);
    if (P.look === 'C') { P.eggM = mat(L.shell, { rough: 0.1, metal: 0.05, flat: false }, mats); P.eggM.transparent = true; P.eggM.opacity = L.skinAlpha || 0.72; P.eggM.depthWrite = false; P.eggM.userData.alpha0 = P.eggM.opacity; } // the belly's skin: smooth, wet, see-through
    var head = new THREE.Group(), jaws = [], abd = new THREE.Group(), b = L.body, ud0 = { headRestX: 0 };
    body.add(head); body.add(abd);

    if (P.look === 'A') {
      // the round body, pale and spotted, the ribbed rust belly under its front, the hood of three dark plates over the back rising behind
      body.add(ell(b[0] * 0.9, b[1] * 0.85, b[2] * 0.95, P.skinM, 0, 0, -0.08, 12, 8));
      for (var i = 0; i < 5; i++) { var rr = 1 - i * 0.12; body.add(ell(b[0] * 0.72 * rr, 0.055, 0.05, P.bellyM, 0, -b[1] * 0.62 + i * 0.012, 0.13 - i * 0.075, 10, 4)); }
      abd.position.set(0, 0.02, -0.1); body.add(abd);
      var hood = [[0.27, 0.19, 0.16, 0.08, 0.02, 0.3], [0.29, 0.25, 0.17, 0.09, -0.11, 0.55], [0.26, 0.3, 0.16, 0.08, -0.23, 0.85]]; // loop 1: shorter, taller, the back plates leaning up like a cape (was a flat capsule)
      hood.forEach(function (p, j) { var d = dome(p[0], p[1], p[2], P.shellM, 0, p[3], p[4], 12); d.rotation.x = p[5]; abd.add(d); });
      [[0.0, 0.2, -0.33, 0.09], [0.09, 0.17, -0.31, 0.06], [-0.1, 0.17, -0.3, 0.075], [0.0, 0.27, -0.13, 0.05]].forEach(function (p) { // ridge spines swept back off the hood's rim (loop 2: were floating behind it)
        var sp = spike(0.02, p[3], P.shellM, 3); sp.position.set(p[0], p[1], p[2]); sp.rotation.x = -2.55; sp.rotation.y = p[0] * 3; abd.add(sp); });
      // the maw: the head is only a mouth. A pale hooked upper jaw, a lower jaw with hooked fangs, needle teeth on both, a dark red throat
      head.position.set(0, 0.07, 0.22); head.scale.setScalar(1.45); ud0.headRestX = -0.18; body.add(head); // loop 1: the maw x1.45 and tipped up (it was not the first read)
      head.add(ell(0.16, 0.15, 0.12, P.skinM, 0, -0.01, 0.0, 10, 6));
      head.add(ell(0.1, 0.09, 0.07, P.fleshM, 0, -0.02, 0.1, 8, 5)); head.add(ell(0.06, 0.055, 0.04, darkM, 0, -0.02, 0.14, 6, 4)); // throat, and the dark in it
      var up = new THREE.Group(); up.position.set(0, 0.06, 0.06); head.add(up);
      var beak = tube(0.26, 0.12, 0.03, P.skinM, 7); beak.scale.set(1.0, 0.6, 1); up.add(beak);
      var btip = hook(0.12, 0.03, 1.3, P.skinM, P.teethM); btip.position.z = 0.25; btip.rotation.x = 0.35; up.add(btip);
      for (var t = 0; t < 7; t++) { var side = t % 2 ? 1 : -1, tk = Math.floor(t / 2) / 3, tt = spike(0.012, 0.05 + 0.025 * ((t * 5) % 3), P.teethM, 3);
        tt.position.set(side * (0.085 - tk * 0.06), -0.02, 0.04 + tk * 0.18); tt.rotation.x = 1.9; up.add(tt); }
      var lo = new THREE.Group(); lo.position.set(0, -0.08, 0.05); head.add(lo);
      var jaw = tube(0.2, 0.1, 0.04, P.skinM, 7); jaw.scale.set(1.0, 0.5, 1); lo.add(jaw);
      [-1, 1].forEach(function (sd) { var fg = hook(0.12, 0.02, -1.1, P.teethM); fg.position.set(sd * 0.045, 0.01, 0.17); fg.rotation.x = -0.6; lo.add(fg); });
      for (var t2 = 0; t2 < 6; t2++) { var sd2 = t2 % 2 ? 1 : -1, k2 = Math.floor(t2 / 2) / 3, tl = spike(0.011, 0.045 + 0.02 * (t2 % 3), P.teethM, 3);
        tl.position.set(sd2 * (0.075 - k2 * 0.04), 0.015, 0.03 + k2 * 0.14); tl.rotation.x = -1.85; lo.add(tl); }
      jaws.push({ g: up, ax: 'x', rest: -0.05, open: -0.55 }, { g: lo, ax: 'x', rest: 0.05, open: 0.75 });
      [-1, 1].forEach(function (sd) { // hooked mandibles at the mouth's corners, swinging out to the sides
        var mg = new THREE.Group(); mg.position.set(sd * 0.12, -0.04, 0.08); mg.rotation.order = 'YXZ'; head.add(mg);
        var hk = hook(0.16, 0.022, 0.0, P.clawM, P.teethM); hk.rotation.y = -sd * 0.0; mg.add(hk);
        var hk2 = spike(0.016, 0.08, P.teethM, 3); hk2.position.set(-sd * 0.02, 0, 0.14); hk2.rotation.y = -sd * 1.2; mg.add(hk2);
        jaws.push({ g: mg, ax: 'y', rest: -sd * 0.35, open: sd * 0.45 });
      });
    } else if (P.look === 'B') {
      // a low belly, three spined shell plates over it like a wedge, the front plate blunt with a mouth slit and two red-tipped hooks
      body.add(ell(b[0] * 0.6, b[1] * 0.6, b[2] * 0.88, P.skinM, 0, -0.02, -0.02, 10, 6)); // loop 1: dark and narrower (a pale rim read as a dish)
      [[0.15, 0.12, 0.16, 0.24, 0.02, 0.35], [0.2, 0.16, 0.19, 0.04, 0.02, 0.08], [0.18, 0.14, 0.17, -0.16, 0.0, -0.15]].forEach(function (p) {
        var d = dome(p[0], p[1], p[2], P.shellM, 0, p[4], p[3], 10); d.rotation.x = p[5]; body.add(d); });
      [[0, 0.135, 0.3, 0.06], [0, 0.17, 0.12, 0.1], [0.07, 0.15, 0.06, 0.07], [-0.08, 0.15, 0.08, 0.06], [0, 0.16, -0.08, 0.12], [0.08, 0.12, -0.14, 0.08], [-0.07, 0.13, -0.18, 0.09], [0, 0.11, -0.27, 0.06]].forEach(function (p, j) {
        var sp = spike(0.018, p[3], P.shellM, 3); sp.position.set(p[0], p[1], p[2]); sp.rotation.order = 'YXZ'; sp.rotation.y = PI + p[0] * 4; sp.rotation.x = -0.95 - (j % 3) * 0.12; body.add(sp); }); // swept back, uneven
      [-1, 1].forEach(function (sd) { [[0.17, 0.05, 0.2], [0.2, 0.06, 0.0], [0.18, 0.05, -0.17]].forEach(function (p, j) { // side spines swept out and back
        var ss = spike(0.016, 0.06 + j * 0.015, P.shellM, 3); ss.position.set(sd * p[0], p[1], p[2]); ss.rotation.order = 'YXZ'; ss.rotation.y = PI - sd * 1.0; body.add(ss); }); });
      head.position.set(0, -0.02, 0.34); body.add(head);
      head.add(ell(0.08, 0.035, 0.04, P.fleshM, 0, -0.01, 0.04, 8, 4)); head.add(ell(0.05, 0.02, 0.03, darkM, 0, -0.01, 0.07, 6, 3));
      [-1, 1].forEach(function (sd) { var mg = new THREE.Group(); mg.position.set(sd * 0.06, -0.02, 0.05); mg.rotation.order = 'YXZ'; head.add(mg);
        var hk = hook(0.2, 0.024, 0.0, P.shellM, P.clawM); mg.add(hk); var hk2 = spike(0.016, 0.07, P.clawM, 3); hk2.position.set(-sd * 0.014, 0, 0.17); hk2.rotation.y = -sd * 1.3; mg.add(hk2);
        jaws.push({ g: mg, ax: 'y', rest: -sd * 0.3, open: sd * 0.55 });
        var pg = new THREE.Group(); pg.position.set(sd * 0.05, -0.045, 0.03); pg.rotation.order = 'YXZ'; head.add(pg); // loop 1: a second pair of red hooks below (picture 2's cage of red points round the face)
        var ph = hook(0.12, 0.014, 0.9, P.shellM, P.clawM); ph.rotation.x = -0.2; pg.add(ph); jaws.push({ g: pg, ax: 'y', rest: -sd * 0.15, open: sd * 0.7 }); });
      // the short ribbed tail tucked under the back
      abd.position.set(0, -0.02, -0.28); body.add(abd); var par = abd;
      for (var r2 = 0; r2 < 4; r2++) { var seg = new THREE.Group(); seg.position.z = r2 ? -0.06 : 0; seg.rotation.x = 0.28; par.add(seg);
        seg.add(ell(0.11 - r2 * 0.02, 0.07 - r2 * 0.012, 0.045, P.bellyM, 0, 0, -0.02, 8, 4)); par = seg; }
      var tip = spike(0.02, 0.07, P.clawM, 3); tip.position.z = -0.05; tip.rotation.y = PI; par.add(tip);
    } else {
      // C: a small hard head low at the front: a needle with barbs swept back and blood on its last third, two hooked jaws and two palps beside it
      body.add(ell(0.14, 0.08, 0.16, P.shellM, 0, 0.0, 0.1, 10, 6));             // the front body (scutum)
      body.add(dome(0.15, 0.06, 0.15, P.shellM, 0, 0.04, 0.1, 10));
      head.position.set(0, -0.03, 0.25); head.rotation.order = 'YXZ'; body.add(head);
      head.add(ell(0.08, 0.055, 0.08, P.shellM, 0, 0, 0.02, 8, 5));
      var nd = new THREE.Group(); nd.position.set(0, -0.01, 0.07); head.add(nd);
      nd.add(tube(0.26, 0.032, 0.01, P.teethM, 5)); var bloody = tube(0.11, 0.012, 0.002, P.fleshM, 4); bloody.position.z = 0.23; nd.add(bloody); // loop 1: longer and thicker (unseen from the side)
      for (var bb = 0; bb < 6; bb++) { var sdb = bb % 2 ? 1 : -1, bk = spike(0.007, 0.034, P.teethM, 3); bk.position.set(sdb * 0.012 * (1 - bb / 8), 0, 0.04 + bb * 0.026); bk.rotation.y = PI + sdb * 0.5; nd.add(bk); }
      jaws.push({ g: nd, ax: 'x', rest: 0.42, open: -0.05 });               // the needle: hangs down, comes level to stab
      [-1, 1].forEach(function (sd) {
        var cg = new THREE.Group(); cg.position.set(sd * 0.03, 0.0, 0.07); cg.rotation.order = 'YXZ'; head.add(cg);
        var hk = hook(0.11, 0.016, 0.0, P.shellM, P.teethM); cg.add(hk); var hk2 = spike(0.01, 0.05, P.teethM, 3); hk2.position.set(-sd * 0.008, 0, 0.1); hk2.rotation.y = -sd * 1.3; cg.add(hk2);
        jaws.push({ g: cg, ax: 'y', rest: -sd * 0.12, open: sd * 0.6 });
        var pg = new THREE.Group(); pg.position.set(sd * 0.055, 0.0, 0.05); pg.rotation.order = 'YXZ'; head.add(pg);
        var pl = ell(0.022, 0.03, 0.075, P.shellM, 0, 0, 0.06, 6, 4); pg.add(pl);
        jaws.push({ g: pg, ax: 'y', rest: -sd * 0.08, open: sd * 0.9 });
      });
      // the swollen belly: a wet blood-red core under seven glossy plates with gaps between them (the blood shows in the seams, no glow)
      abd.position.set(0, 0.14, -0.06); abd.rotation.x = 0.45; body.add(abd); // loop 1: taller, tipped up more
      var egg = function (rx, ry, rz, m, w, h, phiStart, phiLen) { var g = new THREE.SphereGeometry(1, w, h, phiStart || 0, phiLen || PI * 2); g.rotateX(PI / 2);
        var p = g.attributes.position; for (var vi = 0; vi < p.count; vi++) { var z = p.getZ(vi), f = z < 0 ? 1 + 0.22 * -z : 1 - 0.18 * z; p.setX(vi, p.getX(vi) * f); p.setY(vi, p.getY(vi) * f); }
        g.computeVertexNormals(); var me = new THREE.Mesh(g, m); me.scale.set(rx, ry, rz); return me; };
      // loop 1: even gaps between plates read as a black widow's stripes; loop 2: offset plates made a red cross. Loop 3, from picture 3 itself: one smooth
      // translucent dark skin stretched over the blood (the blood is seen through it, never lit from inside: no glow, R1790), six uneven dark ridges
      // running back along it and gathering at the swollen end
      var core = egg(b[0] * 0.82, b[1] * 0.9, b[2] * 0.82, P.fleshM, 12, 8); core.position.z = -0.2; abd.add(core);
      var skinE = egg(b[0] * 0.92, b[1] * 0.98, b[2] * 0.92, P.eggM, 14, 9); skinE.position.z = -0.2; skinE.renderOrder = 2; abd.add(skinE);
      [0.2, 1.15, 1.75, 2.9, 3.9, 5.2].forEach(function (a0, ri) { var rgg = egg(b[0] * 0.94, b[1] * 1.0, b[2] * 0.94, P.shellM, 2, 8, a0, 0.1 + 0.03 * (ri % 2)); rgg.position.z = -0.2; abd.add(rgg); });
    }
    // legs
    var legs = [];
    L.legs.forEach(function (row, pair) { [-1, 1].forEach(function (s) { legs.push(makeLeg(rig, L, row, s, pair, mats, P)); }); });
    head.rotation.order = 'YXZ';
    // built near 1 m; measured nose to tail on the body alone (legs left out) so CONFIG.fleas.length is the body's length
    rig.updateMatrixWorld(true); var bx = new THREE.Box3().setFromObject(body), unit = 1 / Math.max(0.2, bx.max.z - bx.min.z);
    var sc = (opts.length || CONFIG.fleas.length) * (opts.scale || 1) * unit; root.scale.setScalar(sc);
    var ct = count(root);
    root.userData = { look: P.look, spec: L, headRestX: ud0.headRestX, length: sc, unit: unit, reach: [bx.min.z, bx.max.z], topY: bx.max.y, bottomY: bx.min.y - L.hipY, legReach: Math.max.apply(null, L.legs.map(function (r) { return r[4] + r[5]; })), rig: rig, body: body, head: head, jaws: jaws, abd: abd, legs: legs, mats: mats, tris: ct[0], meshes: ct[1] };
    rest(root);
    return root;
  }
  // the standing pose (feet on their rest points)
  function rest(m) {
    var u = m.userData, by = u.spec.hipY;
    u.legs.forEach(function (lg) { lg.hip.position.set(lg.hip0[0], by + lg.hip0[1], lg.hip0[2]); ik(lg, lg.foot[0], lg.foot[1] ? by + lg.foot[1] : 0, lg.foot[2]); });
  }
  function setAlpha(m, a) { m.userData.mats.forEach(function (mt) { var a0 = mt.userData.alpha0 || 1; mt.transparent = a0 < 1 || a < 0.999; mt.opacity = a * a0; mt.depthWrite = a0 >= 1 && a > 0.5; }); }
  function setClip(m, planes) { m.userData.mats.forEach(function (mt) { mt.clippingPlanes = planes && planes.length ? planes : null; mt.clipShadows = true; mt.needsUpdate = true; }); }
  return { make: make, looks: looks, ik: ik, rest: rest, setAlpha: setAlpha, setClip: setClip };
})();
