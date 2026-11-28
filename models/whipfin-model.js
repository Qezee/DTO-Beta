// Whipfin Shrimp model (2026-11-27, Depot; whipfin-build-plan.md F1). Laurent's second direction (same day): "Forget about the big
// eyes, it makes the creature look goofy and no terrifying at all. The creature should inspire fear and look like it would rip the
// player to shreds", with two pictures (sketches/depot/whipfin-refs/ 4 and 5). Looks A to C (soft, bulbous eyes) are retired
// (copy in history/whipfin-model-looks-ABC-2026-11-27.js). Three looks to pick, all armoured, small hard eyes, serrated claws:
//   D Raptor: picture 4's olive armoured shrimp: a spine crest, long serrated raptorial claws (red teeth) folded under the head,
//             long jointed legs, plated tail with a red-edged fan.
//   E Sickle: picture 5's arched plated body in steel blue and pink, red bristle tufts down its sides, red sickle fangs, hooked
//             forelegs, long red whips off the tail.
//   F Shredder: near black with orange (the first picture's colours): spines in rows over the whole back, heavy serrated claws and a
//             cage of hooked feeding arms round the mouth, a short thick tail and fan.
// Our own shapes, made in code; the pictures set the mood. Colours in CONFIG.whipfins.model.looks.
// 2026-11-27 L and M (Laurent, picture 14: "a different variation of the Whipfin ... with this look instead. make the tail smooth"): a crab-shelled
// Whipfin with one smooth skinned tail; K's jaws, grabbers, folded legs and motion (crabL below). M: L in K's matte black.
//
// WhipfinModel.make(look) -> THREE.Group, built 1 m long and scaled to CONFIG.whipfins.length; head toward +z, back toward +y,
//   origin at the middle of the body. userData: { look, body, tail: [joints], tailAxis 'x', whips: [[joints]], wings: [],
//   claws: [{ arm, fold, rest: [arm, fold], open: [arm, fold] }], arms: [{ g, rest, open }] (mouth hooks), eyes, mats, tris }
// WhipfinModel.setAlpha(model, a)   fades every material (the dead sink, R1702)
// WhipfinModel.looks()              [{ id, name }]
var WhipfinModel = (function () {
  var PI = Math.PI;
  function M() { return CONFIG.whipfins.model; }
  function looks() { var L = M().looks; return Object.keys(L).map(function (k) { return { id: k, name: L[k].name }; }); }
  function mat(hex, o) {
    o = o || {};
    var m = new THREE.MeshStandardMaterial({ color: hex, roughness: o.rough != null ? o.rough : M().roughness, metalness: o.metal || 0.05,
      flatShading: o.flat !== false, side: o.side || THREE.FrontSide });
    if (o.glow) { m.emissive = new THREE.Color(o.glow); m.emissiveIntensity = o.glowK || 1; }
    return m;
  }
  function count(g) { var n = 0; g.traverse(function (o) { if (o.isMesh) n += (o.geometry.index ? o.geometry.index.count : o.geometry.attributes.position.count) / 3; }); return n; }
  function ell(rx, ry, rz, m, x, y, z, w, h) { var me = new THREE.Mesh(new THREE.SphereGeometry(1, w || 10, h || 6), m); me.scale.set(rx, ry, rz); me.position.set(x || 0, y || 0, z || 0); return me; }
  // a tube from the origin along -z, len long, radius r0 at the origin, r1 at the end
  function tubeGeo(len, r0, r1, sides) {
    var g = new THREE.CylinderGeometry(Math.max(r1, 0.0008), r0, len, sides || 5, 1);
    g.translate(0, len / 2, 0); g.rotateX(-PI / 2); return g;
  }
  // a pivot at (x, y, z) whose -z points: yaw PI = forward (+z), 0 = back; pitch > 0 = up (order YXZ)
  function aimed(x, y, z, yaw, pitch) { var g = new THREE.Group(); g.position.set(x, y, z); g.rotation.order = 'YXZ'; g.rotation.y = yaw; g.rotation.x = pitch || 0; return g; }
  // a spine: a cone from the origin pointing along +y, h tall
  function spine(h, r, m) { var c = new THREE.Mesh(new THREE.ConeGeometry(r, h, 4), m); c.position.y = h / 2; var g = new THREE.Group(); g.add(c); return g; }
  // a chain of n joints along -z; each joint holds its tube and the next joint
  function chain(n, segLen, r0, r1, m, tipMat, sides) {
    var joints = [], parent = null, root = null;
    for (var i = 0; i < n; i++) {
      var j = new THREE.Group(), a = r0 + (r1 - r0) * i / n, b = r0 + (r1 - r0) * (i + 1) / n;
      j.add(new THREE.Mesh(tubeGeo(segLen, a, b, sides), i === n - 1 && tipMat ? tipMat : m));
      if (parent) { j.position.z = -segLen; parent.add(j); } else root = j;
      joints.push(j); parent = j;
    }
    return { root: root, joints: joints, end: parent };
  }
  // a row of teeth along a tube's underside (local -y), pointing down and a little back, from k0 to k1 of its length
  function teeth(seg, len, r, n, h, m, k0, k1) {
    for (var i = 0; i < n; i++) {
      var k = k0 + (k1 - k0) * i / Math.max(1, n - 1), t = new THREE.Mesh(new THREE.ConeGeometry(h * 0.35, h, 3), m);
      t.rotation.x = PI + 0.5; t.position.set(0, -r - h * 0.35, -len * k); seg.add(t);
    }
  }
  // plated tail: n armour rings along -z, each a flat-shaded shell over a softer underside, a dorsal spike on each when spikeMat
  function plated(n, segLen, w0, w1, h0, h1, shell, under, spikeMat, spikeH) {
    var c = chain(n, segLen, 0.001, 0.001, shell);
    c.joints.forEach(function (j, i) {
      j.remove(j.children[0]);
      var k = i / Math.max(1, n - 1), w = w0 + (w1 - w0) * k, h = h0 + (h1 - h0) * k;
      j.add(ell(w, h, segLen * 0.68, shell, 0, h * 0.1, -segLen * 0.48, 9, 5));                  // the plate
      j.add(ell(w * 0.78, h * 0.55, segLen * 0.55, under, 0, -h * 0.4, -segLen * 0.5, 7, 4));    // the underside
      if (spikeMat && spikeH) { var s = spine(spikeH * (1 - 0.4 * k), w * 0.18, spikeMat); s.position.set(0, h * 1.0, -segLen * 0.35); s.rotation.x = -0.6; j.add(s); }
    });
    return c;
  }
  function fan(parent, n, len, wid, m, spread) {
    for (var i = 0; i < n; i++) {
      var a = (i / (n - 1) - 0.5) * spread, b = new THREE.Group(), me = new THREE.Mesh(new THREE.SphereGeometry(1, 7, 3), m);
      me.scale.set(wid, 0.008, len); me.position.z = -len; b.add(me); b.rotation.y = a; b.rotation.x = 0.12; b.position.z = -0.03; parent.add(b);
    }
  }
  // small hard eyes, deep-set (no big bulbs): on short stalks pointing forward and out
  function eyes(L, root, mats, shell, x, y, z, r, stalk) {
    var em = mat(L.eye, { rough: 0.1, metal: 0.3, flat: false, glow: L.eyeGlow || null, glowK: 0.8 }), out = [];
    mats.push(em);
    [-1, 1].forEach(function (s) {
      var g = aimed(s * x, y, z, PI + s * 0.7, 0.35);
      if (stalk) g.add(new THREE.Mesh(tubeGeo(stalk, r * 0.6, r * 0.55, 5), shell));
      var ball = ell(r, r, r, em, 0, 0, -stalk, 8, 6); g.add(ball); root.add(g); out.push(ball);
    });
    return out;
  }
  // a raptorial claw: the arm out from the shoulder, the serrated blade folded back under it (a mantis strike).
  // rest / open: [arm pitch, fold] in rad; the anim snaps between them while it holds you
  function claw(root, ud, s, at, armLen, bladeLen, r, shell, red, rest, open, armTeeth) {
    var p = aimed(s * at[0], at[1], at[2], PI - s * 0.18, rest[0]);
    p.add(new THREE.Mesh(tubeGeo(armLen, r, r * 0.8, 6), shell));
    if (armTeeth) teeth(p, armLen, r * 0.8, armTeeth, r * 1.3, red, 0.3, 0.95);
    var f = new THREE.Group(); f.position.z = -armLen; f.rotation.x = rest[1]; p.add(f);
    f.add(ell(r * 1.05, r * 1.05, r * 1.05, shell, 0, 0, 0, 6, 4));
    f.add(new THREE.Mesh(tubeGeo(bladeLen, r * 0.75, r * 0.12, 5), red));
    teeth(f, bladeLen, r * 0.5, 7, r * 1.6, red, 0.12, 0.9);
    root.add(p);
    ud.claws.push({ arm: p, fold: f, rest: rest, open: open });
  }
  // 2026-11-27 (Laurent: "The smaller legs on the bottom of the body plan should fold horizontally along the body of the whipfin lenght
  // wise, ends towards the tail of the creature"): J's legs lie flat under the belly, pointing back, nested side by side (the front pair
  // longest and innermost), each with a slight curve in along the body; all on the rigid front half, ending at the tail's root, so the
  // swinging tail never sweeps through them. o: { n, z0 (first pivot), dz, len [per pair], x [per pair], y, r, out (rad), curve (rad) }
  function foldedLegs(root, o, m) {
    var n = o.n || 3, lens = o.len || [0.15, 0.13, 0.11], xs = o.x || [0.04, 0.05, 0.06];
    for (var i = 0; i < n; i++) [-1, 1].forEach(function (s) {
      var len = lens[i] || lens[lens.length - 1], l = chain(3, len / 3, o.r || 0.01, (o.r || 0.01) * 0.35, m);
      var p = aimed(s * (xs[i] || xs[xs.length - 1]), o.y != null ? o.y : -0.075, (o.z0 != null ? o.z0 : 0.08) + i * (o.dz != null ? o.dz : -0.03), -s * (o.out || 0.06), -0.06);
      l.joints[1].rotation.y = s * (o.curve || 0.12); l.joints[2].rotation.y = s * (o.curve || 0.12); l.joints[2].rotation.x = 0.08; // in along the body, the tip tucked up
      p.add(l.root); root.add(p);
    });
  }
  // walking legs: n pairs, long and jointed, out to the sides and down
  function legs(root, n, z0, dz, len, r, m, spread) {
    for (var i = 0; i < n; i++) [-1, 1].forEach(function (s) {
      var l = chain(3, len / 3, r, r * 0.3, m), p = aimed(s * 0.055, -0.05, z0 + i * dz, -s * (PI / 2) - (spread || 0) * s, -1.05);
      l.joints[1].rotation.x = -0.55; l.joints[2].rotation.x = -0.35; p.add(l.root); root.add(p);
    });
  }

  function raptor(L, g, ud) { // D (picture 4)
    var shell = mat(L.body, { rough: 0.38, metal: 0.1 }), under = mat(L.belly), red = mat(L.accent, { rough: 0.45 }), dark = mat(L.dark || 0x101010);
    ud.mats.push(shell, under, red, dark);
    g.add(ell(0.085, 0.08, 0.17, shell, 0, 0.015, 0.13, 10, 6));          // carapace
    g.add(ell(0.065, 0.05, 0.13, under, 0, -0.035, 0.13, 8, 5));
    var ro = aimed(0, 0.035, 0.29, PI, 0.05); ro.add(new THREE.Mesh(tubeGeo(0.11, 0.018, 0.002, 4), shell)); g.add(ro); // rostrum spike
    for (var i = 0; i < 10; i++) { var sp = spine(0.05 + 0.05 * Math.sin(i / 9 * PI), 0.008, shell); sp.position.set((i % 2 ? 1 : -1) * 0.018, 0.085, 0.03 + i * 0.026); sp.rotation.x = -0.35; sp.rotation.z = (i % 2 ? -1 : 1) * 0.25; g.add(sp); }
    ud.eyes = eyes(L, g, ud.mats, shell, 0.05, 0.05, 0.27, 0.016, 0.022);
    [-1, 1].forEach(function (s) { // long antennae, forward then down
      var w = chain(7, 0.11, 0.006, 0.0012, dark), p = aimed(s * 0.03, 0.02, 0.3, PI + s * 0.35, -0.35); p.add(w.root); g.add(p); ud.whips.push(w.joints);
      claw(g, ud, s, [0.05, -0.045, 0.24], 0.15, 0.17, 0.02, shell, red, [-0.95, -2.75], [0.3, -1.5], 6);
    });
    legs(g, 4, 0.02, 0.05, 0.27, 0.011, shell, 0.35);
    var t = plated(6, 0.075, 0.075, 0.034, 0.07, 0.03, shell, under, red, 0.045); g.add(t.root);
    ud.tail = t.joints; ud.tailAxis = 'x';
    t.joints.forEach(function (j, i) { if (i < 5) [-1, 1].forEach(function (s) { var sw = aimed(s * 0.04, -0.04, -0.04, -s * 1.2, -1.2), b = new THREE.Mesh(new THREE.SphereGeometry(1, 5, 3), red); b.scale.set(0.012, 0.004, 0.035); b.position.z = -0.035; sw.add(b); j.add(sw); }); });
    fan(t.end, 5, 0.1, 0.035, red, 1.3);
  }
  function sickle(L, g, ud) { // E (picture 5)
    var shell = mat(L.body, { rough: 0.3, metal: 0.25 }), under = mat(L.belly, { rough: 0.5 }), red = mat(L.accent, { rough: 0.5 }), dark = mat(L.dark || 0x1a1418);
    ud.mats.push(shell, under, red, dark);
    g.add(ell(0.07, 0.07, 0.12, shell, 0, 0.02, 0.2, 10, 6));             // head shield
    for (var i = 0; i < 5; i++) { var cr = ell(0.06 - i * 0.008, 0.012, 0.03, shell, 0, 0.085 - i * 0.004, 0.27 - i * 0.03, 6, 3); cr.rotation.x = 0.5; g.add(cr); } // the crest of plates
    [-1, 1].forEach(function (s) { // red bristle tufts off the head
      for (var k = 0; k < 4; k++) { var b = spine(0.06 + k * 0.01, 0.003, red); b.position.set(s * 0.05, 0.06, 0.2 - k * 0.02); b.rotation.z = -s * (0.9 + k * 0.1); b.rotation.x = -0.4; g.add(b); }
    });
    ud.eyes = eyes(L, g, ud.mats, shell, 0.045, 0.04, 0.28, 0.014, 0.015);
    [-1, 1].forEach(function (s) {
      var fang = chain(4, 0.065, 0.016, 0.002, red), p = aimed(s * 0.03, -0.03, 0.29, PI - s * 0.1, -0.5); fang.joints.forEach(function (j, n) { if (n) j.rotation.x = -0.35; }); p.add(fang.root); g.add(p); // sickle fangs curving down
      claw(g, ud, s, [0.05, -0.04, 0.17], 0.12, 0.15, 0.016, shell, red, [-1.1, -2.6], [0.25, -1.4], 0);
    });
    legs(g, 3, 0.03, 0.05, 0.2, 0.009, shell, 0.2);
    g.add(ell(0.075, 0.07, 0.1, shell, 0, 0.0, 0.06, 10, 6));             // thorax
    var t = plated(8, 0.065, 0.075, 0.03, 0.068, 0.028, shell, under, null, 0); t.root.position.set(0, 0.0, -0.01); g.add(t.root);
    ud.tail = t.joints; ud.tailAxis = 'x';
    t.joints.forEach(function (j, i) { [-1, 1].forEach(function (s) { var b = spine(0.045 - i * 0.003, 0.003, red); b.position.set(s * 0.06, -0.01, -0.03); b.rotation.z = -s * 1.7; b.rotation.y = s * 0.4; j.add(b); }); });
    for (var w = 0; w < 4; w++) { // long red whips off the tail
      var wh = chain(6, 0.08, 0.006, 0.001, red), p2 = aimed((w - 1.5) * 0.02, -0.01, -0.03, (w - 1.5) * 0.25, -0.2 - w * 0.05); p2.add(wh.root); t.end.add(p2); ud.whips.push(wh.joints);
    }
    [-1, 1].forEach(function (s) { var h = chain(2, 0.06, 0.01, 0.002, under), p3 = aimed(s * 0.03, -0.02, -0.02, s * 0.6, -0.5); h.joints[1].rotation.x = 0.8; p3.add(h.root); t.end.add(p3); }); // tail hooks
  }
  function shredder(L, g, ud) { // F
    var shell = mat(L.body, { rough: 0.32, metal: 0.15 }), under = mat(L.belly), red = mat(L.accent, { rough: 0.45 }), bone = mat(L.bone || 0xb8a888, { rough: 0.4 });
    ud.mats.push(shell, under, red, bone);
    g.add(ell(0.1, 0.09, 0.16, shell, 0, 0.015, 0.12, 10, 6));
    g.add(ell(0.08, 0.055, 0.13, under, 0, -0.04, 0.12, 8, 5));
    for (var row = -1; row <= 1; row++) for (var i = 0; i < 7; i++) { var sp = spine(0.04 + 0.03 * Math.sin(i / 6 * PI) + (row ? 0 : 0.02), 0.009, row ? shell : bone); sp.position.set(row * 0.05, 0.08 - Math.abs(row) * 0.015, 0.0 + i * 0.035); sp.rotation.x = -0.45; sp.rotation.z = -row * 0.45; g.add(sp); }
    ud.eyes = eyes(L, g, ud.mats, shell, 0.05, 0.04, 0.26, 0.013, 0.01);
    // the cage: hooked feeding arms round the mouth, curled in
    for (var k = 0; k < 6; k++) {
      var a = (k / 5 - 0.5) * 1.8, h = chain(3, 0.05, 0.009, 0.002, bone);
      var p = aimed(Math.sin(a) * 0.04, -0.035 + Math.abs(a) * 0.01, 0.26, PI + a * 0.4, -0.2); h.joints[1].rotation.x = -0.7; h.joints[2].rotation.x = -0.9; p.add(h.root); g.add(p);
      ud.arms.push({ g: p, rest: -0.2, open: 0.35 });
    }
    [-1, 1].forEach(function (s) {
      claw(g, ud, s, [0.065, -0.04, 0.2], 0.16, 0.16, 0.026, shell, red, [-0.9, -2.7], [0.35, -1.5], 5);
      var w = chain(6, 0.1, 0.005, 0.001, shell), pw = aimed(s * 0.035, 0.02, 0.27, PI + s * 0.6, 0.1); pw.add(w.root); g.add(pw); ud.whips.push(w.joints);
    });
    legs(g, 4, 0.0, 0.05, 0.24, 0.012, shell, 0.3);
    var t = plated(5, 0.07, 0.085, 0.045, 0.075, 0.04, shell, under, bone, 0.055); t.root.position.set(0, 0.01, -0.02); g.add(t.root);
    ud.tail = t.joints; ud.tailAxis = 'x';
    fan(t.end, 5, 0.09, 0.04, red, 1.2);
  }

  // ---- Loop 1 (2026-11-27, G): the Shredder grown after the third round of pictures (sketches/depot/whipfin-refs/ 8 to 10): a long
  // armoured head, a maw ringed with bone teeth inside a cage of hooked arms, two big hooked side mandibles (serrated inner edges) that
  // open wide, tall dorsal spines, two blade fins swept back, raptorial claws under the head (they hold your legs), a plated tail. ----
  // the mouth: a dark throat, a ring of teeth pointing in, hooked cage arms, and two side mandibles; ud.mouth lists what opens
  function maw(g, ud, L, z, r, shell, bone, throat, nTeeth, mandLen) {
    var M2 = { teeth: [], mands: [] };
    g.add(ell(r * 0.9, r * 0.8, r * 0.5, throat, 0, -0.01, z - r * 0.2, 8, 5));
    for (var i = 0; i < nTeeth; i++) { // the tooth ring, pointing in and forward
      var a = i / nTeeth * PI * 2, t = new THREE.Group(); t.position.set(Math.cos(a) * r, -0.01 + Math.sin(a) * r * 0.85, z);
      t.rotation.z = a + PI / 2; var c = new THREE.Mesh(new THREE.ConeGeometry(r * 0.13, r * 0.7, 3), bone); c.position.y = r * 0.3; c.rotation.x = 0.5; t.add(c);
      g.add(t); M2.teeth.push({ g: t, a: a });
    }
    [-1, 1].forEach(function (s) { // side mandibles: forward, curving in, teeth on the inner edge
      var m = aimed(s * r * 1.05, -0.005, z - 0.01, PI + s * 0.35, 0.02); m.rotation.z = s * PI / 2;
      var c = chain(3, mandLen / 3, r * 0.42, r * 0.06, shell, bone, 6); c.joints[1].rotation.x = 0.28; c.joints[2].rotation.x = 0.4;
      c.joints.forEach(function (j) { teeth(j, mandLen / 3, r * 0.3, 3, r * 0.45, bone, 0.15, 0.85); });
      m.add(c.root); g.add(m); M2.mands.push({ g: m, s: s, rest: PI + s * 0.12, open: PI + s * 0.85 });
    });
    ud.mouth = M2;
  }
  function shredderG(L, g, ud) { // G (loop 1)
    var shell = mat(L.body, { rough: 0.34, metal: 0.15 }), under = mat(L.belly), red = mat(L.accent, { rough: 0.45 }),
      bone = mat(L.bone, { rough: 0.35, glow: L.bone, glowK: L.boneGlow || 0 }), throat = mat(L.throat || 0x2a0606, { rough: 0.6 });
    ud.mats.push(shell, under, red, bone, throat);
    g.add(ell(0.095, 0.085, 0.2, shell, 0, 0.01, 0.16, 12, 7));             // the long head
    g.add(ell(0.075, 0.05, 0.16, under, 0, -0.045, 0.16, 9, 5));
    [-1, 1].forEach(function (s) { var br = ell(0.03, 0.018, 0.07, shell, s * 0.06, 0.06, 0.26, 6, 4); br.rotation.z = s * 0.4; g.add(br); }); // brow plates
    maw(g, ud, L, 0.34, 0.05, shell, bone, throat, 10, 0.17);
    ud.eyes = eyes(L, g, ud.mats, shell, 0.07, 0.035, 0.27, 0.012, 0.004);
    for (var k = 0; k < 6; k++) { // the cage: hooked arms under the maw
      var a = (k / 5 - 0.5) * 1.6, h = chain(3, 0.045, 0.008, 0.002, bone);
      var p = aimed(Math.sin(a) * 0.045, -0.055, 0.31, PI + a * 0.35, -0.35); h.joints[1].rotation.x = -0.7; h.joints[2].rotation.x = -0.9; p.add(h.root); g.add(p);
      ud.arms.push({ g: p, rest: -0.35, open: 0.25 });
    }
    for (var d = 0; d < 7; d++) { var sp = spine(0.16 - d * 0.017, 0.012, bone); sp.position.set(0, 0.075, 0.12 - d * 0.05); sp.rotation.x = -0.55; g.add(sp); } // tall dorsal spines
    [-1, 1].forEach(function (s) {
      var fin = aimed(s * 0.08, -0.03, 0.06, -s * 0.35, -0.25); var fm = ell(0.035, 0.008, 0.16, shell, 0, 0, -0.15, 7, 4); fin.add(fm);
      var edge = ell(0.012, 0.009, 0.15, red, s * 0.03, 0, -0.16, 5, 3); fin.add(edge); g.add(fin); ud.wings.push(fin); // blade fins swept back
      claw(g, ud, s, [0.06, -0.06, 0.2], 0.15, 0.15, 0.022, shell, red, [-0.9, -2.7], [0.3, -1.5], 5);
    });
    legs(g, 3, 0.02, 0.05, 0.2, 0.01, shell, 0.3);
    g.add(ell(0.08, 0.075, 0.1, shell, 0, 0.0, 0.0, 10, 6));
    var t = plated(7, 0.065, 0.075, 0.03, 0.07, 0.03, shell, under, bone, 0.04); t.root.position.set(0, 0.005, -0.06); g.add(t.root);
    ud.tail = t.joints; ud.tailAxis = 'x';
    fan(t.end, 3, 0.11, 0.035, red, 1.0);
  }

  // ---- Loop 2 (2026-11-27, H): G refined after its look in the viewer and the game: blood-red armour over a slate-blue underside (his
  // pictures 9 and 10), the mandibles thick, slate blue and hooked hard inward (G's read as flat sticks), a wider maw with two rings of
  // bone teeth and a faint red glow in the throat so the mouth reads in the dark, a wedge head with cheek plates, bigger blade fins. ----
  function shredderH(L, g, ud) { // H (loop 2)
    var shell = mat(L.body, { rough: 0.32, metal: 0.15 }), under = mat(L.belly, { rough: 0.4, metal: 0.2 }), red = mat(L.accent, { rough: 0.45 }),
      bone = mat(L.bone, { rough: 0.35, glow: L.bone, glowK: L.boneGlow || 0 }), throat = mat(L.throat, { rough: 0.6, glow: L.throat, glowK: L.throatGlow || 0 }),
      steel = mat(L.mandible || L.belly, { rough: 0.28, metal: 0.35 });
    ud.mats.push(shell, under, red, bone, throat, steel);
    var head = ell(0.1, 0.08, 0.2, shell, 0, 0.012, 0.15, 12, 7); g.add(head);       // wedge head
    g.add(ell(0.085, 0.05, 0.17, under, 0, -0.045, 0.15, 9, 5));
    [-1, 1].forEach(function (s) {
      var ch = ell(0.035, 0.05, 0.09, shell, s * 0.085, -0.005, 0.24, 6, 4); ch.rotation.y = -s * 0.35; g.add(ch);   // cheek plates
      var br = ell(0.032, 0.016, 0.075, shell, s * 0.06, 0.065, 0.25, 6, 4); br.rotation.z = s * 0.45; g.add(br);     // brow ridges
    });
    // the maw: a red-lit throat and two rings of bone teeth
    var z = 0.335, r = 0.062, M2 = { teeth: [], mands: [] };
    g.add(ell(r * 0.95, r * 0.85, r * 0.6, throat, 0, -0.01, z - r * 1.0, 9, 6)); // recessed behind the teeth
    [[14, r, 0.75, 0.55], [9, r * 0.6, 0.55, 0.9]].forEach(function (ring) {
      for (var i = 0; i < ring[0]; i++) {
        var a2 = i / ring[0] * PI * 2 + ring[3], t = new THREE.Group(); t.position.set(Math.cos(a2) * ring[1], -0.01 + Math.sin(a2) * ring[1] * 0.85, z - (ring[1] < r ? 0.02 : 0));
        t.rotation.z = a2 + PI / 2; var c = new THREE.Mesh(new THREE.ConeGeometry(r * 0.12, r * ring[2], 3), bone); c.position.y = r * ring[2] * 0.45; c.rotation.x = 0.45; t.add(c);
        g.add(t); M2.teeth.push({ g: t, a: a2 });
      }
    });
    [-1, 1].forEach(function (s) { // the mandibles: thick at the root, hooked hard inward, bone teeth on the inner edge
      var m = aimed(s * r * 1.15, -0.01, z - 0.02, PI + s * 0.2, 0.0); m.rotation.z = s * PI / 2;
      var c = chain(4, 0.055, r * 0.55, r * 0.08, steel, steel, 6); c.joints[1].rotation.x = 0.22; c.joints[2].rotation.x = 0.42; c.joints[3].rotation.x = 0.7;
      c.joints.forEach(function (j, n) { teeth(j, 0.055, r * 0.4 * (1 - n * 0.2), 3, r * 0.5, bone, 0.15, 0.85); });
      m.add(c.root); g.add(m); M2.mands.push({ g: m, s: s, rest: PI - s * 0.05, open: PI + s * 0.62 });
    });
    ud.mouth = M2;
    ud.eyes = eyes(L, g, ud.mats, shell, 0.078, 0.03, 0.265, 0.013, 0.004);
    for (var k = 0; k < 4; k++) { // four hooked arms under the maw
      var a = (k / 3 - 0.5) * 1.3, h = chain(3, 0.045, 0.009, 0.002, bone);
      var p = aimed(Math.sin(a) * 0.04, -0.06, 0.31, PI + a * 0.35, -0.35); h.joints[1].rotation.x = -0.7; h.joints[2].rotation.x = -0.9; p.add(h.root); g.add(p);
      ud.arms.push({ g: p, rest: -0.35, open: 0.25 });
    }
    for (var d = 0; d < 7; d++) { var sp = spine(0.17 - d * 0.018, 0.012, bone); sp.position.set(0, 0.07, 0.12 - d * 0.05); sp.rotation.x = -0.55; g.add(sp); } // tall dorsal spines
    [-1, 1].forEach(function (s) {
      var fin = aimed(s * 0.085, -0.035, 0.05, -s * 0.4, -0.35); fin.add(ell(0.045, 0.009, 0.2, shell, 0, 0, -0.19, 8, 4)); fin.add(ell(0.014, 0.01, 0.19, red, s * 0.04, 0, -0.2, 5, 3));
      g.add(fin); ud.wings.push(fin); // blade fins swept back and down
      claw(g, ud, s, [0.06, -0.065, 0.2], 0.15, 0.16, 0.023, shell, bone, [-0.9, -2.7], [0.35, -1.5], 5);
    });
    legs(g, 3, 0.02, 0.05, 0.2, 0.01, under, 0.3);
    g.add(ell(0.085, 0.078, 0.1, shell, 0, 0.0, 0.0, 10, 6));
    var t = plated(7, 0.065, 0.078, 0.03, 0.072, 0.03, shell, under, bone, 0.045); t.root.position.set(0, 0.005, -0.06); g.add(t.root);
    ud.tail = t.joints; ud.tailAxis = 'x';
    fan(t.end, 3, 0.12, 0.04, red, 1.1);
  }

  // ---- I (2026-11-27, Laurent: "Remove the large gray tentacles around its mouth, remove the white dangly beard-like tentacles under
  // its mouth as well. and reuse its scythe appendages as grabbers, bending horizontally instead of vertically to grab the player from
  // both sides ... The whipfin should also be white/beige"): H without its mandibles and the four hooked arms under the maw, in white
  // and beige; the two scythes now swing side to side. Each grabber: a shoulder at the side of the head, the arm, an elbow and a
  // two-piece blade hooked at its tip, teeth on its inner edge. Rolled a quarter turn so its hinges stand upright: arm rotation.x > 0
  // swings it out, fold rotation.x < 0 bends the blade in toward the other one. Poses [arm, fold]: rest (arm swept back along the head,
  // blade folded forward against it, a mantis fold on its side), open (spread wide), grab (closed round your legs in front of the mouth).
  function grabber(root, ud, s, at, armLen, bladeLen, r, shell, blade, toothM, rest, open, grab) {
    var o = aimed(s * at[0], at[1], at[2], PI, 0), roll = new THREE.Group(); roll.rotation.z = s * PI / 2; o.add(roll); root.add(o);
    o.add(ell(r * 1.3, r * 1.3, r * 1.3, shell, 0, 0, 0, 7, 5));                                  // the shoulder
    var p = new THREE.Group(); p.rotation.x = rest[0]; roll.add(p);
    p.add(new THREE.Mesh(tubeGeo(armLen, r, r * 0.8, 6), shell));
    teeth(p, armLen, r * 0.8, 4, r * 1.1, toothM, 0.35, 0.95);
    var f = new THREE.Group(); f.position.z = -armLen; f.rotation.x = rest[1]; p.add(f);
    f.add(ell(r * 1.05, r * 1.05, r * 1.05, shell, 0, 0, 0, 6, 4));                                // the elbow
    var b1 = bladeLen * 0.6, b2 = bladeLen * 0.4;
    f.add(new THREE.Mesh(tubeGeo(b1, r * 0.8, r * 0.45, 5), blade)); teeth(f, b1, r * 0.55, 5, r * 1.5, toothM, 0.12, 0.95);
    var hook = new THREE.Group(); hook.position.z = -b1; hook.rotation.x = -0.55; f.add(hook);    // the hooked tip
    hook.add(new THREE.Mesh(tubeGeo(b2, r * 0.45, r * 0.06, 5), blade)); teeth(hook, b2, r * 0.35, 3, r * 1.2, toothM, 0.1, 0.7);
    ud.claws.push({ arm: p, fold: f, rest: rest, open: open, grab: grab, horiz: true });
  }
  function shredderI(L, g, ud) { // I (white and beige, side grabbers)
    var shell = mat(L.body, { rough: 0.36, metal: 0.08 }), under = mat(L.belly, { rough: 0.45, metal: 0.05 }), tan = mat(L.accent, { rough: 0.45 }),
      bone = mat(L.bone, { rough: 0.35, glow: L.bone, glowK: L.boneGlow || 0 }), throat = mat(L.throat, { rough: 0.6, glow: L.throat, glowK: L.throatGlow || 0 }),
      spineM = mat(L.spine || L.bone, { rough: 0.35 }), blade = mat(L.blade || L.belly, { rough: 0.3, metal: 0.15 });
    ud.mats.push(shell, under, tan, bone, throat, spineM, blade);
    g.add(ell(0.1, 0.08, 0.2, shell, 0, 0.012, 0.15, 12, 7));                       // wedge head
    g.add(ell(0.085, 0.05, 0.17, under, 0, -0.045, 0.15, 9, 5));
    [-1, 1].forEach(function (s) {
      var ch = ell(0.035, 0.05, 0.09, shell, s * 0.085, -0.005, 0.24, 6, 4); ch.rotation.y = -s * 0.35; g.add(ch);   // cheek plates
      var br = ell(0.032, 0.016, 0.075, shell, s * 0.06, 0.065, 0.25, 6, 4); br.rotation.z = s * 0.45; g.add(br);     // brow ridges
    });
    var z = 0.335, r = 0.062, M2 = { teeth: [], mands: [] };                          // the maw: a red-lit throat, two rings of teeth
    g.add(ell(r * 0.95, r * 0.85, r * 0.6, throat, 0, -0.01, z - r * 1.0, 9, 6));
    [[14, r, 0.75, 0.55], [9, r * 0.6, 0.55, 0.9]].forEach(function (ring) {
      for (var i = 0; i < ring[0]; i++) {
        var a2 = i / ring[0] * PI * 2 + ring[3], t = new THREE.Group(); t.position.set(Math.cos(a2) * ring[1], -0.01 + Math.sin(a2) * ring[1] * 0.85, z - (ring[1] < r ? 0.02 : 0));
        t.rotation.z = a2 + PI / 2; var c = new THREE.Mesh(new THREE.ConeGeometry(r * 0.12, r * ring[2], 3), bone); c.position.y = r * ring[2] * 0.45; c.rotation.x = 0.45; t.add(c);
        g.add(t); M2.teeth.push({ g: t, a: a2 });
      }
    });
    ud.mouth = M2;
    ud.eyes = eyes(L, g, ud.mats, shell, 0.078, 0.03, 0.265, 0.013, 0.004);
    for (var d = 0; d < 7; d++) { var sp = spine(0.17 - d * 0.018, 0.012, spineM); sp.position.set(0, 0.07, 0.12 - d * 0.05); sp.rotation.x = -0.55; g.add(sp); } // tall dorsal spines
    [-1, 1].forEach(function (s) {
      var fin = aimed(s * 0.085, -0.035, 0.05, -s * 0.4, -0.35); fin.add(ell(0.045, 0.009, 0.2, shell, 0, 0, -0.19, 8, 4)); fin.add(ell(0.014, 0.01, 0.19, tan, s * 0.04, 0, -0.2, 5, 3));
      g.add(fin); ud.wings.push(fin);
      grabber(g, ud, s, [0.08, -0.03, 0.22], 0.15, 0.17, 0.022, shell, blade, bone, [2.9, -2.6], [0.95, -0.55], [0.5, -1.45]);
    });
    legs(g, 3, 0.02, 0.05, 0.2, 0.01, under, 0.3);
    g.add(ell(0.085, 0.078, 0.1, shell, 0, 0.0, 0.0, 10, 6));
    var t = plated(7, 0.065, 0.078, 0.03, 0.072, 0.03, shell, under, spineM, 0.045); t.root.position.set(0, 0.005, -0.06); g.add(t.root);
    ud.tail = t.joints; ud.tailAxis = 'x';
    fan(t.end, 3, 0.12, 0.04, tan, 1.1);
  }

  // ---- J (2026-11-27, Laurent, with a picture of a huge-jawed sea creature lunging at a diver: "It needs a big mouth, that opens during
  // the lunge animations and clamps down with the side grabbers. It's movement animations should be more swimlike, where it's head leads
  // the motion ... and then the body follows, undulating as it swims and snakes and curls to follow the head's lead"): I's colours and
  // side grabbers on a long, hinged pair of jaws (about 0.85 m) lined with long teeth, a red-lit mouth inside, a longer, thinner tail of
  // eight plates that bends side to side and up and down. ud.jaw = { up, lo, open: [up, lo] }: up lifts the snout and skull front (its
  // eyes ride on it), lo drops the lower jaw; both turn about the hinge under the eyes. ud.snake: the swim follows the head (anim). ----
  // a row of teeth along a jaw's rim: n each side and k across the tip; dir -1 down (upper jaw), +1 up (lower); rim(u) -> [x half-width, y, z]
  function jawTeeth(grp, n, k, rim, dir, len, m, shift) {
    function tooth(x, y, z, l, lean) {
      var c = new THREE.Mesh(new THREE.ConeGeometry(l * 0.2, l, 4), m), t = new THREE.Group();
      c.position.y = dir * l * 0.45; if (dir < 0) c.rotation.x = PI; t.add(c); t.position.set(x, y, z); t.rotation.z = lean; grp.add(t);
    }
    for (var i = 0; i < n; i++) {
      var u = (i + (shift || 0)) / n, r = rim(u), l = len * (0.55 + 0.45 * u + (i % 3 === 2 ? 0.35 : 0)); // every third a fang
      [-1, 1].forEach(function (s) { tooth(s * r[0], r[1], r[2], l, -s * dir * 0.18); });
    }
    for (var j = 0; j < k; j++) { var r2 = rim(1), x = (j / Math.max(1, k - 1) - 0.5) * 2 * r2[0] * 0.8; tooth(x, r2[1], r2[2] + 0.004, len * 1.05, 0); }
  }
  function shredderJ(L, g, ud) { // J (big jaws, snake body)
    var shell = mat(L.body, { rough: 0.36, metal: 0.08 }), under = mat(L.belly, { rough: 0.45, metal: 0.05 }), tan = mat(L.accent, { rough: 0.45 }),
      bone = mat(L.bone, { rough: 0.35, glow: L.bone, glowK: L.boneGlow || 0 }), throat = mat(L.throat, { rough: 0.6, glow: L.throat, glowK: L.throatGlow || 0, side: THREE.DoubleSide }),
      spineM = mat(L.spine || L.bone, { rough: 0.35 }), blade = mat(L.blade || L.belly, { rough: 0.3, metal: 0.15 });
    ud.mats.push(shell, under, tan, bone, throat, spineM, blade);
    var J = L.jaw || {}, hz = J.hinge != null ? J.hinge : 0.1, jl = J.len || 0.34, jw = J.wide || 0.085;
    // the skull behind the hinge and the neck (rigid)
    g.add(ell(0.095, 0.08, 0.11, shell, 0, 0.025, 0.05, 12, 7));
    g.add(ell(0.08, 0.05, 0.1, under, 0, -0.04, 0.05, 9, 5));
    g.add(ell(0.06, 0.055, 0.035, throat, 0, -0.012, hz - 0.005, 9, 6));                  // the throat at the back of the mouth
    // the upper jaw: snout, palate, brow ridges, eyes, teeth pointing down
    var up = new THREE.Group(); up.position.set(0, -0.01, hz); g.add(up);
    up.add(ell(jw, 0.045, jl * 0.53, shell, 0, 0.022, jl * 0.47, 12, 7));
    up.add(ell(jw * 0.82, 0.006, jl * 0.47, throat, 0, -0.016, jl * 0.45, 9, 4));
    [-1, 1].forEach(function (s) { var br = ell(0.03, 0.016, 0.08, shell, s * 0.055, 0.06, 0.13, 6, 4); br.rotation.z = s * 0.45; up.add(br); });
    var rimU = function (u) { var z = 0.02 + u * (jl - 0.03); return [jw * 0.9 * Math.sqrt(Math.max(0.04, 1 - Math.pow(u, 2.4))), -0.016, z]; };
    jawTeeth(up, J.teeth || 10, 4, rimU, -1, J.tooth || 0.042, bone, 0);
    ud.eyes = eyes(L, up, ud.mats, shell, 0.07, 0.045, 0.14, 0.013, 0.004);
    // the lower jaw: heavy, beige underneath, a red-lit tongue, teeth pointing up between the upper ones
    var lo = new THREE.Group(); lo.position.set(0, -0.01, hz); g.add(lo);
    lo.add(ell(jw * 0.95, 0.034, jl * 0.5, under, 0, -0.03, jl * 0.46, 12, 6));
    lo.add(ell(jw * 0.78, 0.006, jl * 0.44, throat, 0, -0.004, jl * 0.43, 9, 4));
    [-1, 1].forEach(function (s) { var ch = ell(0.03, 0.03, 0.09, shell, s * jw * 0.85, -0.025, 0.07, 6, 4); ch.rotation.y = -s * 0.25; lo.add(ch); }); // jaw muscles
    var rimL = function (u) { var r = rimU(u); return [r[0] * 0.93, -0.004, r[2] - 0.004]; };
    jawTeeth(lo, J.teeth || 10, 3, rimL, 1, (J.tooth || 0.042) * 0.85, bone, 0.5);
    ud.jaw = { up: up, lo: lo, open: J.open || [-0.35, 1.0] };
    ud.mouth = null;
    jBody(g, ud, J, { shell: shell, under: under, tan: tan, bone: bone, spineM: spineM, blade: blade });
  }

  // J and K's body behind the head: neck spines, blade fins, the side grabbers (J.grab), folded legs (J.legs), the thorax and the
  // snaking tail (J.tail). m: { shell, under, tan, bone, spineM, blade }. J.spines false: no dorsal spines on the neck or tail
  function jBody(g, ud, J, m) {
    if (J.spines !== false) for (var d = 0; d < 3; d++) { var sp = spine(0.16 - d * 0.02, 0.012, m.spineM); sp.position.set(0, 0.085 - d * 0.005, 0.07 - d * 0.05); sp.rotation.x = -0.55; g.add(sp); } // dorsal spines on the neck
    [-1, 1].forEach(function (s) {
      var Fn = J.fins || { at: [0.08, -0.035, -0.01], yaw: 0.45, pitch: -0.35 }; // roll: K (2026-11-27) twists them at the root, upright like its tail
      var fin = aimed(s * Fn.at[0], Fn.at[1], Fn.at[2], -s * Fn.yaw, Fn.pitch); fin.rotation.z = s * (Fn.roll || 0); fin.add(ell(0.045, 0.009, 0.2, m.shell, 0, 0, -0.19, 8, 4)); fin.add(ell(0.014, 0.01, 0.19, m.tan, s * 0.04, 0, -0.2, 5, 3));
      g.add(fin); ud.wings.push(fin);
      var G = J.grab || {};
      grabber(g, ud, s, G.at || [0.1, -0.05, 0.12], G.arm || 0.22, G.blade || 0.26, 0.024, m.shell, m.blade, m.bone, G.rest || [3.0, -2.75], G.open || [1.1, -0.5], G.shut || [0.45, -1.15]);
    });
    foldedLegs(g, J.legs || {}, m.under);
    g.add(ell(0.08, 0.072, 0.1, m.shell, 0, 0.0, -0.02, 10, 6));
    var tl = J.tail || { n: 8, seg: 0.062, w0: 0.074, w1: 0.024, h0: 0.068, h1: 0.024, at: -0.07 };
    var t = plated(tl.n, tl.seg, tl.w0, tl.w1, tl.h0, tl.h1, m.shell, m.under, J.spines === false ? null : m.spineM, 0.05); t.root.position.set(0, 0.0, tl.at); g.add(t.root); // J.spines false: no dorsal spines (K, 2026-11-27)
    ud.tail = t.joints; ud.tailAxis = 'x'; ud.snake = { at: -tl.at, seg: tl.seg };
    if (J.tailFin === 'shark') sharkTail(t.end, J.shark || {}, m.tan); else fan(t.end, 3, 0.12, 0.04, m.tan, 1.1);
  }
  // 2026-11-27 (Laurent: "turn its tailfin sideways like a shark's"): an upright tail, flat side to side, the upper lobe long and swept up
  // and back, the lower lobe shorter and swept down; it beats side to side with the snake wave. o: { up, low (lobe lengths), upA, lowA (rad
  // from straight back), h (lobe height), w (thickness) }
  function sharkTail(parent, o, m) {
    [[o.up || 0.2, o.upA || 0.75], [o.low || 0.12, -(o.lowA || 0.65)]].forEach(function (q) {
      var lobe = new THREE.Group(); lobe.position.z = -0.05; lobe.rotation.x = q[1]; parent.add(lobe);
      lobe.add(ell(o.w || 0.006, o.h || 0.026, q[0] / 2, m, 0, 0, -q[0] / 2, 6, 6));
    });
    parent.add(ell(o.w || 0.006, 0.03, 0.03, m, 0, 0, -0.045, 6, 4)); // the root, where the lobes meet
  }

  // ---- K (2026-11-27, Laurent, with a picture of an eyeless creature whose mouth is ringed with needle teeth and hooked jaw tips, drool
  // between its jaws and two long whip antennae: "Make a version K Remove the eyes and make the face look more like this, while keeping
  // the jaws shape, but much shorter"): J's body, colours and grabbers; an eyeless, bulbous, plated skull with lumps on the crown; J's two
  // hinged jaws at about half the length, crowded with needle teeth, two hooked fangs at each jaw's tip curling back into the mouth, a
  // red-lit mouth, drool strands that stretch between the jaws as they open (ud.strands, set by the anim), two long whip antennae off the
  // crown sweeping up and back (ud.whips). Our own shapes; the picture sets the face's mood. ----
  // a hooked fang: dir -1 hangs from the upper jaw, +1 stands on the lower; its tip curls back toward the throat
  function hookFang(grp, x, y, z, dir, len, r, m) {
    var c = chain(2, len / 2, r, r * 0.15, m), p = aimed(x, y, z, PI, dir * 1.35);
    c.joints[1].rotation.x = dir * 0.85; p.add(c.root); grp.add(p);
  }
  function shredderK(L, g, ud) {
    var R = L.matte; // 2026-11-27 (Laurent: "Make the black more matte and less light reflective"): one roughness, no metal, for every black part
    var shell = mat(L.body, { rough: R || 0.36, metal: R ? 0.001 : 0.08 }), under = mat(L.belly, { rough: R || 0.45, metal: R ? 0.001 : 0.05 }), tan = mat(L.accent, { rough: R || 0.45, metal: 0.001 }),
      bone = mat(L.bone, { rough: 0.35, glow: L.bone, glowK: L.boneGlow || 0 }), throat = mat(L.throat, { rough: 0.6, glow: L.throat, glowK: L.throatGlow || 0, side: THREE.DoubleSide }),
      spineM = mat(L.spine || L.bone, { rough: R || 0.35, metal: 0.001 }), blade = mat(L.blade || L.belly, { rough: R || 0.3, metal: R ? 0.001 : 0.15 });
    ud.mats.push(shell, under, tan, bone, throat, spineM, blade);
    var J = L.jaw || {}, hz = J.hinge != null ? J.hinge : 0.14, jl = J.len || 0.15, jw = J.wide || 0.085, F = J.face || {};
    // the skull: no eyes. 2026-11-27 (Laurent: "flatten the head so the highlighted part is removed", his screenshot boxing the crown): a low,
    // flat skull no higher than the back (was a dome with ridges and lumps on the crown, history/whipfin-model-K-domed-2026-11-27.js); two
    // low lumps on its flanks only
    var sk = J.skull || { w: 0.105, h: 0.065, l: 0.12, y: 0.015 };
    g.add(ell(sk.w, sk.h, sk.l, shell, 0, sk.y, 0.07, 12, 8));
    g.add(ell(0.085, 0.05, 0.11, under, 0, -0.045, 0.07, 9, 5));
    [[0.078, 0.035, 0.04], [-0.078, 0.035, 0.04]].forEach(function (q) { g.add(ell(0.018, 0.014, 0.024, shell, q[0], q[1], q[2], 6, 4)); });
    g.add(ell(0.065, 0.06, 0.035, throat, 0, -0.012, hz - 0.01, 9, 6));
    // the upper jaw: short and heavy, needle teeth, two hooked fangs at the tip
    var up = new THREE.Group(); up.position.set(0, -0.01, hz); g.add(up);
    up.add(ell(jw, 0.05, jl * 0.62, shell, 0, 0.026, jl * 0.45, 12, 7));
    up.add(ell(jw * 0.82, 0.006, jl * 0.52, throat, 0, -0.016, jl * 0.45, 9, 4));
    var rimU = function (u) { var z = 0.01 + u * (jl - 0.01); return [jw * 0.92 * Math.sqrt(Math.max(0.06, 1 - Math.pow(u, 2.2))), -0.016, z]; };
    jawTeeth(up, J.teeth || 8, 3, rimU, -1, J.tooth || 0.036, bone, 0);
    [-1, 1].forEach(function (s) { hookFang(up, s * (F.fangX || 0.03), -0.014, jl * 0.93, -1, F.fang || 0.07, 0.008, bone); });
    // the lower jaw
    var lo = new THREE.Group(); lo.position.set(0, -0.01, hz); g.add(lo);
    lo.add(ell(jw * 0.95, 0.042, jl * 0.6, under, 0, -0.032, jl * 0.42, 12, 6));
    lo.add(ell(jw * 0.78, 0.006, jl * 0.5, throat, 0, -0.004, jl * 0.42, 9, 4));
    [-1, 1].forEach(function (s) { var ch = ell(0.032, 0.032, 0.07, shell, s * jw * 0.85, -0.025, 0.03, 6, 4); ch.rotation.y = -s * 0.25; lo.add(ch); });
    var rimL = function (u) { var r = rimU(u); return [r[0] * 0.93, -0.004, r[2] - 0.004]; };
    jawTeeth(lo, J.teeth || 8, 3, rimL, 1, (J.tooth || 0.036) * 0.9, bone, 0.5);
    [-1, 1].forEach(function (s) { hookFang(lo, s * (F.fangX || 0.03) * 0.85, -0.006, jl * 0.88, 1, (F.fang || 0.07) * 0.85, 0.007, bone); });
    ud.jaw = { up: up, lo: lo, open: J.open || [-0.45, 1.15] };
    ud.mouth = null; ud.eyes = [];
    // drool strands between the jaws (not in ud.mats: their own see-through look; hidden once it dies)
    var drool = new THREE.MeshStandardMaterial({ color: F.drool || 0xe6dcc8, roughness: 0.15, metalness: 0, transparent: true, opacity: 0.5, depthWrite: false });
    var sg = new THREE.CylinderGeometry(1, 1, 1, 4, 1); sg.translate(0, 0.5, 0);
    ud.strands = [[0.04, 0.5, 0.035, 0.45], [-0.045, 0.55, -0.03, 0.5], [0.012, 0.78, 0.0, 0.7], [-0.02, 0.3, -0.03, 0.28]].map(function (q) {
      var me = new THREE.Mesh(sg, drool); me.visible = false; g.add(me);
      return { u: [q[0], -0.016, jl * q[1]], l: [q[2], -0.004, jl * q[3]], mesh: me, r: 0.0022 };
    });
    // the antennae were taken off (2026-11-27, Laurent: "Remove the dorsal spikes and the antenna's. Make the Whipfin black"); F.antennae true puts them back
    if (F.antennae) [-1, 1].forEach(function (s) {
      var w = chain(F.antSegs || 7, F.antSeg || 0.085, 0.0055, 0.001, tan), p = aimed(s * 0.035, 0.11, 0.11, -s * 0.35, F.antUp || 0.6);
      w.joints.forEach(function (j, n) { if (n) j.rotation.x = -0.1; });
      p.add(w.root); g.add(p); ud.whips.push(w.joints);
    });
    jBody(g, ud, J, { shell: shell, under: under, tan: tan, bone: bone, spineM: spineM, blade: blade });
  }

  // ---- L and M (2026-11-27, Laurent, with a picture of a crab-bodied creature on a long smooth tail (sketches/depot/whipfin-refs/14):
  // "Let's try a different variation of the Whipfin, using the same types of animations and positioning rules as the previous iteration,
  // but with this look instead. make the tail smooth, not segmented, if possible."): a crab's domed carapace in two plates with a dark gap,
  // a cluster of dark pits on the front plate (no eyes), K's short toothed jaws and hooked fangs under the shell's front edge, the side
  // grabbers as the front pair of pincer legs, three pairs of pincer legs folded back along the belly, and one smooth skinned tail (no
  // plates): thick at the root, a thin stalk at the end, an upright leaf fin and a small hooked tendril under it. The tail's bones are
  // ud.tail, so K's snake swim, the grab, the hang and the hit spheres all work unchanged. M: the same shape in K's matte black.
  // Our own shapes; the picture sets the mood. Numbers in CONFIG.whipfins.model.looks.L.crab ----
  // the smooth tail: one tube skinned to a chain of n bones along -z (seg apart); radius from the profile [[u, rx, ry] ...] (u 0..1 of
  // its length); each vertex blends its two nearest bones so it bends as one smooth body. Vertex colours: mottled, darker underneath.
  function smoothTail(T, m) {
    var n = T.n, seg = T.seg, len = n * seg, rings = T.rings || 48, sides = T.sides || 12, prof = T.profile;
    function rad(u) {
      for (var i = 1; i < prof.length; i++) if (u <= prof[i][0]) { var a = prof[i - 1], b = prof[i], k = (u - a[0]) / (b[0] - a[0]); k = k * k * (3 - 2 * k); return [a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k]; }
      var l = prof[prof.length - 1]; return [l[1], l[2]];
    }
    var pos = [], col = [], idx = [], si = [], sw = [], base = new THREE.Color(T.colour), under = new THREE.Color(T.under || T.colour);
    function noise(a, b) { var s = Math.sin(a * 12.9898 + b * 78.233) * 43758.5453; return s - Math.floor(s); }
    for (var r = 0; r <= rings; r++) {
      var u = r / rings, R = rad(u), z = -u * len, f = Math.min(n - 1e-6, u * n), i0 = Math.floor(f), w = f - i0;
      // weights: the middle of a bone's span all its own, blended half and half at each joint
      var bi, bj, wi, wj; if (w < 0.5) { bi = i0; bj = Math.max(0, i0 - 1); wi = 0.5 + w; wj = 0.5 - w; } else { bi = i0; bj = Math.min(n - 1, i0 + 1); wi = 1.5 - w; wj = w - 0.5; }
      if (bj === bi) { wi = 1; wj = 0; }
      for (var s = 0; s <= sides; s++) {
        var a = s / sides * PI * 2, x = Math.cos(a) * R[0], y = Math.sin(a) * R[1] + (T.sag || 0) * u * u;
        pos.push(x, y, z);
        var dn = 0.5 - 0.5 * Math.sin(a), k = 0.86 + 0.22 * noise(r * 0.37 + Math.floor(s / 2), Math.floor(r / 3)), c = base.clone().lerp(under, dn * 0.85).multiplyScalar(k);
        col.push(c.r, c.g, c.b); si.push(bi, bj, 0, 0); sw.push(wi, wj, 0, 0);
      }
    }
    for (r = 0; r < rings; r++) for (var s2 = 0; s2 < sides; s2++) { var p0 = r * (sides + 1) + s2, p1 = p0 + sides + 1; idx.push(p0, p1, p0 + 1, p0 + 1, p1, p1 + 1); }
    var cap = pos.length / 3; pos.push(0, (T.sag || 0), -len - 0.004); col.push(base.r, base.g, base.b); si.push(n - 1, 0, 0, 0); sw.push(1, 0, 0, 0); // the tip
    for (s2 = 0; s2 < sides; s2++) idx.push(rings * (sides + 1) + s2, cap, rings * (sides + 1) + s2 + 1);
    var geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    geo.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(si, 4)); geo.setAttribute('skinWeight', new THREE.Float32BufferAttribute(sw, 4));
    geo.setIndex(idx); geo.computeVertexNormals();
    var bones = [], parent = null;
    for (var b = 0; b < n; b++) { var bn = new THREE.Bone(); if (parent) { bn.position.z = -seg; parent.add(bn); } bones.push(bn); parent = bn; }
    var end = new THREE.Group(); end.position.z = -seg; parent.add(end); // the stalk's tip, past the last bone
    var mesh = new THREE.SkinnedMesh(geo, m); mesh.add(bones[0]); mesh.frustumCulled = false;
    mesh.updateMatrixWorld(true); mesh.bind(new THREE.Skeleton(bones));
    return { mesh: mesh, joints: bones, end: end };
  }
  // an upright leaf: a flat outline in the y-z plane, pointed at both ends, wider above its rib; double sided
  function leaf(len, up, down, m) {
    var sh = new THREE.Shape(); sh.moveTo(0, 0);
    sh.bezierCurveTo(len * 0.25, up, len * 0.75, up * 0.9, len, 0); sh.bezierCurveTo(len * 0.7, -down, len * 0.25, -down * 0.8, 0, 0);
    var g = new THREE.ShapeGeometry(sh, 6); g.rotateY(PI / 2); // its x (length) runs along -z
    return new THREE.Mesh(g, m);
  }
  // a pincer tip: two hooked fingers off a joint, opening along local y; spread rad between them
  function pincer(grp, len, r, spread, m) {
    [-1, 1].forEach(function (s) {
      var c = chain(2, len / 2, r, r * 0.12, m), p = aimed(0, s * r * 0.4, 0, 0, s * spread / 2); c.joints[1].rotation.x = -s * 0.55; p.add(c.root); grp.add(p);
    });
  }
  // the cluster of pits on a shell: dark hollows set into the surface of an ellipsoid (half sizes a, b, c) at directions dirs [[x, y, z, size]]
  function pits(grp, a, b, c, dirs, m, rim) {
    var Z = new THREE.Vector3(0, 0, 1);
    dirs.forEach(function (d) {
      var v = new THREE.Vector3(d[0], d[1], d[2]).normalize(), p = new THREE.Vector3(v.x * a, v.y * b, v.z * c), nrm = new THREE.Vector3(p.x / (a * a), p.y / (b * b), p.z / (c * c)).normalize();
      var q = new THREE.Quaternion().setFromUnitVectors(Z, nrm), r = d[3];
      if (rim) { var rm = ell(r * 1.3, r * 1.05, r * 0.3, rim, 0, 0, 0, 6, 3); rm.position.copy(p).addScaledVector(nrm, -r * 0.12); rm.quaternion.copy(q); grp.add(rm); } // a lip round it, sunk nearly flush
      var h = ell(r, r * (d[4] || 0.8), r * 0.3, m, 0, 0, 0, 7, 3); h.position.copy(p).addScaledVector(nrm, r * 0.06); h.quaternion.copy(q); if (d[5]) h.rotateZ(d[5]); grp.add(h);
    });
  }
  function crabL(L, g, ud) {
    var Cr = L.crab, R = L.matte;
    var shell = mat(L.body, { rough: R || 0.62, metal: 0.001 }), plate = mat(L.plate || L.body, { rough: R || 0.6, metal: 0.001 }),
      flesh = mat(L.belly, { rough: R ? Math.min(R, 0.55) : 0.42, metal: 0.001 }), leg = mat(L.leg || L.body, { rough: R || 0.55, metal: 0.001 }),
      bone = mat(L.bone, { rough: 0.35, glow: L.bone, glowK: L.boneGlow || 0 }), throat = mat(L.throat, { rough: 0.6, glow: L.throat, glowK: L.throatGlow || 0, side: THREE.DoubleSide }),
      pitM = mat(L.pit || 0x120a08, { rough: 0.9, metal: 0 }), fin = mat(L.fin || L.accent, { rough: R || 0.55, metal: 0.001, side: THREE.DoubleSide }),
      tailM = new THREE.MeshStandardMaterial({ color: 0xffffff, vertexColors: true, roughness: R || 0.72, metalness: 0.001, flatShading: false });
    ud.mats.push(shell, plate, flesh, leg, bone, throat, pitM, fin, tailM);
    var S = Cr.shell, F = Cr.front;
    // the soft underside under the shell: dark wet flesh, seen between the legs and in the gap
    g.add(ell(S.w * 0.8, 0.05, S.l * 1.1, flesh, 0, -0.035, S.z + 0.02, 10, 6));
    // the back plate: the big dome, low at the back where the tail comes out from under it
    var back = ell(S.w, S.h, S.l, shell, 0, S.y, S.z, 14, 8); back.rotation.x = -0.06; g.add(back);
    // the front plate: overlapping the back plate's front edge, tipped nose down, a dark gap under its back edge; the pits on its face
    var fg = new THREE.Group(); fg.position.set(0, F.y, F.z); fg.rotation.x = F.tip; g.add(fg);
    fg.add(ell(F.w, F.h, F.l, plate, 0, 0, 0, 14, 8));
    g.add(ell(S.w * 0.9, S.h * 0.42, 0.012, pitM, 0, S.y + S.h * 0.05, F.z - F.l * 0.82, 10, 4)); // the dark gap between the plates (kept under the top line)
    pits(fg, F.w, F.h, F.l, Cr.pits, pitM, Cr.pitRim ? flesh : null);
    // the front edge: a lip of shell over the mouth, turned down
    if (Cr.lip) { var lip = ell(F.w * 0.78, 0.022, 0.05, plate, 0, F.y - F.h * 0.55, F.z + F.l * 0.72, 10, 4); lip.rotation.x = 0.5; g.add(lip); }
    // the mouth under the lip: K's short jaws, needle teeth and hooked fangs, the throat behind them
    var J = Cr.jaw, hz = J.hinge, jl = J.len, jw = J.wide, jy = J.y;
    g.add(ell(jw * 0.75, 0.04, 0.03, throat, 0, jy, hz - 0.01, 9, 6));
    var up = new THREE.Group(); up.position.set(0, jy, hz); g.add(up);
    up.add(ell(jw, 0.03, jl * 0.6, plate, 0, 0.012, jl * 0.45, 12, 6));
    up.add(ell(jw * 0.82, 0.005, jl * 0.5, throat, 0, -0.014, jl * 0.45, 9, 4));
    var rimU = function (u) { var z = 0.01 + u * (jl - 0.01); return [jw * 0.92 * Math.sqrt(Math.max(0.06, 1 - Math.pow(u, 2.2))), -0.014, z]; };
    jawTeeth(up, J.teeth, 3, rimU, -1, J.tooth, bone, 0);
    [-1, 1].forEach(function (s) { hookFang(up, s * J.fangX, -0.012, jl * 0.93, -1, J.fang, 0.007, bone); });
    var lo = new THREE.Group(); lo.position.set(0, jy, hz); g.add(lo);
    lo.add(ell(jw * 0.95, 0.032, jl * 0.6, flesh, 0, -0.026, jl * 0.42, 12, 6));
    lo.add(ell(jw * 0.78, 0.005, jl * 0.5, throat, 0, -0.004, jl * 0.42, 9, 4));
    var rimL = function (u) { var r = rimU(u); return [r[0] * 0.93, -0.004, r[2] - 0.004]; };
    jawTeeth(lo, J.teeth, 3, rimL, 1, J.tooth * 0.9, bone, 0.5);
    [-1, 1].forEach(function (s) { hookFang(lo, s * J.fangX * 0.85, -0.005, jl * 0.88, 1, J.fang * 0.85, 0.006, bone); });
    ud.jaw = { up: up, lo: lo, open: J.open };
    ud.mouth = null; ud.eyes = [];
    // the grabbers: the front pair of pincer legs, folded back along the shell's sides until the lunge (K's poses)
    var G = Cr.grab;
    [-1, 1].forEach(function (s) {
      grabber(g, ud, s, G.at, G.arm, G.blade, G.r, leg, leg, bone, G.rest, G.open, G.shut);
      var c = ud.claws[ud.claws.length - 1]; // a second finger beside the hooked tip makes it a pincer
      var f2 = new THREE.Group(); f2.position.z = -G.blade * 0.6; f2.rotation.x = -0.55; f2.rotation.y = s * 0.45; c.fold.add(f2);
      f2.add(new THREE.Mesh(tubeGeo(G.blade * 0.32, G.r * 0.4, G.r * 0.06, 5), bone));
      [0.3, 0.62].forEach(function (k) { c.fold.add(ell(G.r * 1.15, G.r * 1.0, G.r * 1.25, leg, 0, 0, -G.blade * k * 0.6, 6, 4)); }); // knobbed joints along the blade
    });
    // three pairs of walking legs folded flat back along the belly, ends toward the tail (T15), each ending in a small pincer
    var LG = Cr.legs;
    for (var i = 0; i < LG.n; i++) [-1, 1].forEach(function (s) {
      var len = LG.len[i], l = chain(3, len / 3, LG.r, LG.r * 0.5, leg);
      var p = aimed(s * LG.x[i], LG.y, LG.z0 + i * LG.dz, -s * LG.out, -0.05);
      l.joints[1].rotation.y = s * LG.curve; l.joints[2].rotation.y = s * LG.curve; l.joints[2].rotation.x = 0.1;
      l.joints.forEach(function (j, k) { if (k) j.add(ell(LG.r * 1.2, LG.r * 1.1, LG.r * 1.3, leg, 0, 0, 0, 5, 3)); }); // knobbed knees
      var pt = new THREE.Group(); pt.position.z = -len / 3; l.end.add(pt); pincer(pt, LG.r * 4.2, LG.r * 0.55, 0.5, bone);
      p.add(l.root); g.add(p);
    });
    // the tail: one smooth skinned body out from under the back plate
    var T = Cr.tail, tl = smoothTail({ n: T.n, seg: T.seg, profile: T.profile, colour: L.tail, under: L.tailUnder, sag: T.sag, rings: T.rings, sides: T.sides }, tailM);
    tl.joints[0].position.set(0, T.y, T.at); g.add(tl.mesh);
    ud.tail = tl.joints; ud.tailAxis = 'x'; ud.snake = { at: -T.at, seg: T.seg };
    // the leaf fin, upright like K's shark tail (T20), swept up and back, and the small hooked tendril hanging under the stalk before it
    var Fn = Cr.fin, lf = leaf(Fn.len, Fn.up, Fn.down, fin); lf.rotation.x = Fn.tilt; lf.position.set(0, T.sag || 0, -0.004); tl.end.add(lf);
    var rib = new THREE.Mesh(tubeGeo(Fn.len * 0.85, 0.004, 0.001, 4), shell); rib.rotation.x = Fn.tilt; rib.position.y = T.sag || 0; tl.end.add(rib);
    var Td = Cr.tendril, td = chain(Td.n, Td.seg, 0.0035, 0.0012, fin), tp = aimed(0, (T.sag || 0) - 0.004, Td.at, 0, -Td.drop);
    td.joints.forEach(function (j, k) { if (k) j.rotation.x = Td.curl; });
    var barb = new THREE.Mesh(new THREE.ConeGeometry(0.006, 0.022, 4), bone); barb.rotation.x = -PI / 2 - 0.9; barb.position.z = -Td.seg; td.end.add(barb);
    tp.add(td.root); tl.joints[tl.joints.length - 1].add(tp); ud.whips.push(td.joints);
  }

  function make(look) {
    var Ls = M().looks; if (!Ls[look]) look = Object.keys(Ls)[0];
    var L = Ls[look], root = new THREE.Group(), g = new THREE.Group();
    root.name = 'whipfin-' + look; root.add(g);
    var ud = { look: look, tail: [], whips: [], wings: [], claws: [], arms: [], eyes: [], mats: [], mouth: null };
    ({ D: raptor, E: sickle, F: shredder, G: shredderG, H: shredderH, I: shredderI, J: shredderJ, K: shredderK, L: crabL, M: crabL })[look](L, g, ud);
    g.scale.setScalar(CONFIG.whipfins.length);
    ud.body = g; ud.tris = count(root);
    root.userData = ud;
    return root;
  }
  function setAlpha(model, a) {
    model.userData.mats.forEach(function (m) { var t = a < 0.999; if (m.transparent !== t) { m.transparent = t; m.needsUpdate = true; } m.opacity = a; m.depthWrite = !t; });
  }
  return { make: make, setAlpha: setAlpha, looks: looks };
})();
