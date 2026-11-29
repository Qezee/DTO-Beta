// Plasma Welder look D (2026-11-21, Laurent: "redesign plasma welder to look like this", two pictures of an orange flame
// pistol). Code model, same rules as new-weapons-c.js: real size (1 unit = 1 m), forward = -z, up = +y, origin at the top of
// the pistol grip (the P-9's grip outline, so the right hand uses P9Model.grip().right). Colours: CONFIG.weaponModels.colours
// welderOrange .. welderYellow.
//   A chunky dark pistol grip with a ribbed back strap; an angular orange armoured shroud over the frame with a big window in
//   each side (a dark core and a coiled black hose inside), a dark rubber panel with a yellow triangle and two hexagon marks
//   behind it, a knurled dial at the back; a fat brushed-steel barrel with two screwed collars, a slotted front cage and a
//   muzzle face with a ring of holes round the bore and the blue pilot glow; a dark canister hanging under the barrel with
//   a domed top, five short pipe stubs, rubber straps, a grey label with orange stripes and warning marks, a clamp to the frame;
//   two black braided hoses, one from the barrel into the canister, one from the canister into the shroud.
//   The canister is the Plasma Charge (since 2026-11-21 every Plasma Charge is this canister: WeaponKit.canister); it hangs in a
//   steel collar and drops out on a reload (CONFIG.anim.viewmodel.reload.guns.welder axis); the hoses run into the collar.
// Pivots: tank (the cell), trigger, pilot, muzzle.
(function () {
  if (typeof WelderModel === 'undefined') return;
  var K = WeaponKit, PI = Math.PI, SIDE = [0, PI / 2, 0], UP = [PI / 2, 0, 0];
  var BY = 0.056;                                   // bore axis height
  var CZ = -0.168, CR = 0.04, CT = 0.003, CB = -0.112; // canister: axis z, radius, top and bottom y
  var CELL = [0, (CT + CB) / 2, CZ];                // the Plasma Charge canister's centre (terminal up)
  var O = 'welderShroud', D = 'welderDark', H = 'welderHose'; // 2026-11-29 (Laurent): the shroud blue (was welderOrange)
  var GRIP = [[0.040, 0.0], [-0.010, 0.0], [-0.008, -0.014], [0.022, -0.106], [0.026, -0.112], [0.078, -0.11], [0.072, -0.096], [0.044, 0.0]];
  var TRIG = [[0.004, 0.0], [0.0, -0.012], [0.003, -0.022], [0.007, -0.022], [0.005, -0.012], [0.008, 0.0]];

  function round(g) { g = g.index ? g.toNonIndexed() : g; g.userData.round = true; return g; }
  function torus(R, r, rs, ts) { return round(new THREE.TorusGeometry(R, r, rs || 6, ts || 16)); }
  function flip(g) { // turn the faces inward (the inside of an open shell)
    var p = g.attributes.position;
    for (var i = 0; i < p.count; i += 3) { var x = p.getX(i + 1), y = p.getY(i + 1), z = p.getZ(i + 1); p.setXYZ(i + 1, p.getX(i + 2), p.getY(i + 2), p.getZ(i + 2)); p.setXYZ(i + 2, x, y, z); }
    return g;
  }
  // an upright open tube from angle t0 over tl (three.js: angle 0 = +z, PI/2 = +x), height h
  function shell(r, h, t0, tl, segs, inside) { var g = round(new THREE.CylinderGeometry(r, r, h, segs, 1, true, t0, tl)); return inside ? flip(g) : g; }
  function bent(b, pivot, kind, colour, pts, r, segs, sides) {
    var curve = new THREE.CatmullRomCurve3(pts.map(function (p) { return new THREE.Vector3(p[0], p[1], p[2]); }));
    b.add(pivot, kind, colour, round(new THREE.TubeGeometry(curve, segs || 10, r, sides || 6, false)));
  }
  var up = new THREE.Vector3(0, 0, 1), q = new THREE.Quaternion(), e = new THREE.Euler();
  function rotTo(d) { q.setFromUnitVectors(up, new THREE.Vector3().fromArray(d).normalize()); e.setFromQuaternion(q); return [e.x, e.y, e.z]; }
  function both(fn) { [1, -1].forEach(fn); }
  function stud(b, kind, colour, r, p, s) { b.add('root', kind, colour, round(new THREE.CircleGeometry(r, 6)), p, [0, s * PI / 2, 0]); } // flat head on a side face
  // a side silhouette with a hole, like K.profile: points [z, y], extruded across x, centred (Coil G's holeProfile)
  function holeProfile(pts, hole, width, ch) {
    var s = new THREE.Shape(), h = new THREE.Path();
    pts.forEach(function (p, i) { if (i) s.lineTo(p[0], p[1]); else s.moveTo(p[0], p[1]); });
    hole.forEach(function (p, i) { if (i) h.lineTo(p[0], p[1]); else h.moveTo(p[0], p[1]); });
    s.holes.push(h);
    var g = new THREE.ExtrudeGeometry(s, { depth: width - 2 * ch, bevelEnabled: ch > 0, bevelThickness: ch, bevelSize: ch, bevelOffset: -ch, bevelSegments: 1 });
    g.translate(0, 0, -(width - 2 * ch) / 2);
    g = g.index ? g.toNonIndexed() : g;
    var pos = g.attributes.position, i;
    for (i = 0; i < pos.count; i++) { var x = pos.getX(i); pos.setXYZ(i, pos.getZ(i), pos.getY(i), x); }
    return flip(g); // the swap mirrors the mesh
  }
  // a thin bar on a side face (x = sx) from point a to point c, both [z, y]
  function bar(b, kind, colour, sx, a, c, t, w) {
    var dz = c[0] - a[0], dy = c[1] - a[1], L = Math.sqrt(dz * dz + dy * dy);
    b.add('root', kind, colour, K.box(t, w, L + w * 0.6), [sx, (a[1] + c[1]) / 2, (a[0] + c[0]) / 2], [Math.atan2(-dy, dz), 0, 0], { noWear: true });
  }

  function welderD() {
    var b = K.builder(), i;
    var tip = [0, BY, -0.298];
    b.pivot('muzzle', 'root', tip);
    b.pivot('pilot', 'root', tip);
    b.pivot('tank', 'root', CELL);

    // ---- Grip, trigger and guard: chunky dark polymer, a ribbed back strap, round-marked pads, a flared heel ----
    b.pivot('trigger', 'root', [0, -0.006, -0.026]);
    b.add('trigger', 'steel', D, K.profile(TRIG, 0.006, 0.001));
    b.add('root', 'polymer', D, K.profile(GRIP, 0.034, 0.004));
    for (i = 0; i < 6; i++) { var gu = 0.12 + i * 0.15; b.add('root', 'polymer', D, K.box(0.03, 0.005, 0.008), [0, -gu * 0.1, 0.044 + gu * 0.03 + 0.002], [-0.29, 0, 0]); }
    both(function (s) {
      b.add('root', 'polymer', H, K.box(0.003, 0.05, 0.03, 0.006), [s * 0.0172, -0.052, 0.027], [-0.29, 0, 0]);
      b.add('root', 'polymer', D, K.cyl(0.006, 0.002, 10), [s * 0.0188, -0.044, 0.024], SIDE, { noWear: true });
    });
    b.add('root', 'steel', D, K.box(0.012, 0.006, 0.06, 0.0018), [0, -0.034, -0.036]);
    b.add('root', 'steel', D, K.box(0.012, 0.032, 0.008, 0.0018), [0, -0.02, -0.066], [0.15, 0, 0]);

    // ---- Frame under the shroud, dark steel ----
    b.add('root', 'steel', D, K.profile([[0.064, -0.004], [0.064, 0.03], [-0.116, 0.03], [-0.116, 0.012], [-0.09, -0.012], [-0.012, -0.012], [0.044, -0.004]], 0.04, 0.003));

    // ---- The armoured shroud (blue since 2026-11-29, was orange): an angular block with a window in each side ----
    b.add('root', 'plastic', O, holeProfile(
      [[0.072, 0.026], [0.072, 0.074], [0.05, 0.098], [-0.03, 0.1], [-0.098, 0.094], [-0.12, 0.078], [-0.12, 0.03], [-0.092, 0.016], [0.034, 0.016]],
      [[-0.004, 0.05], [-0.016, 0.082], [-0.07, 0.086], [-0.094, 0.068], [-0.08, 0.044]], 0.074, 0.007));
    // a narrower raised top, so the shroud reads as faceted
    b.add('root', 'plastic', O, K.profile([[0.064, 0.09], [0.044, 0.11], [-0.03, 0.113], [-0.09, 0.106], [-0.108, 0.09]], 0.05, 0.008));
    // inside the window: a dark core and a coiled hose each side
    b.add('root', 'steel', D, K.box(0.046, 0.054, 0.11, 0.003), [0, 0.066, -0.05]);
    both(function (s) {
      bent(b, 'root', 'winding', H, [[s * 0.026, 0.046, -0.002], [s * 0.028, 0.08, -0.02], [s * 0.029, 0.084, -0.055], [s * 0.028, 0.056, -0.075], [s * 0.026, 0.05, -0.098]], 0.0055, 9, 5);
      // seams and screws on the shroud's sides
      b.add('root', 'polymer', 'black', K.box(0.0012, 0.07, 0.0016), [s * 0.0372, 0.062, 0.036], [0.12, 0, 0], { noWear: true });
      b.add('root', 'polymer', 'black', K.box(0.0012, 0.0016, 0.05), [s * 0.0372, 0.024, -0.1], null, { noWear: true });
      [[0.066, 0.062], [0.03, 0.098], [-0.11, 0.084], [-0.11, 0.036]].forEach(function (p) { stud(b, 'steel', 'steel', 0.0024, [s * 0.0374, p[1], p[0]], s); });
    });

    // ---- Rubber panel with the yellow triangle and two hexagon marks, behind the window, each side ----
    both(function (s) {
      var x = s * 0.0372;
      b.add('root', 'polymer', D, K.profile([[0.064, 0.03], [0.066, 0.07], [0.04, 0.088], [0.006, 0.082], [0.008, 0.052], [0.03, 0.026]], 0.004, 0.0012), [x, 0, 0]);
      var tA = [0.012, 0.074], tB = [0.058, 0.074], tC = [0.036, 0.034], xs = s * 0.0395;
      bar(b, 'paint', 'welderYellow', xs, tA, tB, 0.0012, 0.0028);
      bar(b, 'paint', 'welderYellow', xs, tB, tC, 0.0012, 0.0028);
      bar(b, 'paint', 'welderYellow', xs, tC, tA, 0.0012, 0.0028);
      b.add('root', 'paint', 'sciWhite', K.cyl(0.0045, 0.0012, 6), [xs, 0.062, 0.03], [0, PI / 2, PI / 6], { noWear: true });
      b.add('root', 'paint', 'sciWhite', K.cyl(0.0045, 0.0012, 6), [xs, 0.062, 0.042], [0, PI / 2, PI / 6], { noWear: true });
      b.add('root', 'paint', D, K.cyl(0.0032, 0.0016, 6), [s * 0.0398, 0.062, 0.042], [0, PI / 2, PI / 6], { noWear: true }); // the second one is an outline
      [[0.062, 0.034], [0.062, 0.068], [0.01, 0.078]].forEach(function (p) { stud(b, 'steel', 'steel', 0.0018, [s * 0.0398, p[1], p[0]], s); });
    });

    // ---- Knurled dial at the back, a capped valve on top at the front ----
    b.add('root', 'winding', D, K.cyl(0.015, 0.014, 14), [0.024, 0.074, 0.074]);
    b.add('root', 'steel', 'steel', K.cyl(0.006, 0.004, 10), [0.024, 0.074, 0.083]);
    b.add('root', 'steel', 'steel', K.cyl(0.0085, 0.014, 10), [0, 0.112, -0.096], UP);
    b.add('root', 'steel', 'brassCase', K.cyl(0.0095, 0.005, 10), [0, 0.121, -0.096], UP);

    // ---- Barrel: a fat brushed-steel tube, two screwed collars, a slotted cage, a muzzle face with a ring of holes ----
    b.add('root', 'steel', 'steel', K.cyl(0.031, 0.13, 16), [0, BY, -0.18]);
    [-0.132, -0.236].forEach(function (z) {
      b.add('root', 'steel', 'steel', K.cyl(0.0338, 0.016, 12), [0, BY, z]);
      [PI / 4, 3 * PI / 4, 5 * PI / 4, 7 * PI / 4].forEach(function (a) { // flat screw heads facing out
        b.add('root', 'steel', 'galv', round(new THREE.CircleGeometry(0.0036, 6)).rotateY(PI / 2), [Math.cos(a) * 0.0342, BY + Math.sin(a) * 0.0342, z], [0, 0, a]);
      });
    });
    b.add('root', 'steel', 'steel', K.cyl(0.0305, 0.05, 16), [0, BY, -0.268]);           // the cage
    [0, PI / 3, 2 * PI / 3, PI, 4 * PI / 3, 5 * PI / 3].forEach(function (a) {
      b.add('root', 'polymer', 'black', new THREE.PlaneGeometry(0.03, 0.013).toNonIndexed().rotateY(PI / 2), [Math.cos(a) * 0.0313, BY + Math.sin(a) * 0.0313, -0.266], [0, 0, a], { noWear: true }); // faces out, long side along the barrel
    });
    b.add('root', 'steel', 'steel', K.box(0.004, 0.016, 0.034, 0.001), [0, BY + 0.036, -0.268]); // a fin on top
    b.add('root', 'steel', 'steel', torus(0.0285, 0.0042, 4, 16), [0, BY, -0.293]);
    b.add('root', 'steel', 'galv', K.cyl(0.028, 0.004, 16), [0, BY, -0.291]);
    for (i = 0; i < 8; i++) { var ha = i / 8 * 2 * PI; b.add('root', 'polymer', 'black', round(new THREE.CircleGeometry(0.0045, 6)), [Math.cos(ha) * 0.0185, BY + Math.sin(ha) * 0.0185, -0.2952], [0, PI, 0], { noWear: true }); }
    b.add('root', 'polymer', 'black', round(new THREE.CircleGeometry(0.008, 10)), [0, BY, -0.2952], [0, PI, 0], { noWear: true });
    b.add('pilot', 'plasma', 'plasma', K.cyl(0.0055, 0.002, 10), [0, 0, 0.0], null, { noWear: true }); // flickers: weapons.js P.pilot

    // ---- The canister under the barrel is the Plasma Charge itself (WeaponKit.canister, 2026-11-21); it drops out of a steel
    // collar on a reload. The collar and its bracket to the frame stay; the hoses run into the collar ----
    var CH = CT - CB, CY = CT - CH * 0.1, CC = CR * 1.04 + 0.003;
    b.add('root', 'steel', 'steel', shell(CC, 0.014, 0, 2 * PI, 14), [0, CY, CZ]);
    b.add('root', 'polymer', D, shell(CC - 0.0015, 0.014, 0, 2 * PI, 10, true), [0, CY, CZ], null, { noWear: true });
    b.add('root', 'steel', D, K.box(0.016, 0.026, 0.03, 0.002), [0, 0.008, CZ + CC + 0.002]);
    b.add('root', 'steel', 'steel', K.cyl(0.0035, 0.024, 8), [0, 0.006, CZ + CC + 0.006], SIDE);
    var stubs = [-0.75 * PI, -0.35 * PI, 0.05 * PI, 0.45 * PI].map(function (a) { return [Math.sin(a) * (CC + 0.003), CZ + Math.cos(a) * (CC + 0.003)]; }); // hose ends on the collar
    stubs.forEach(function (p) { b.add('root', 'steel', 'steel', K.cyl(0.0068, 0.012, 8), [p[0], CY + 0.004, p[1]], UP); });
    K.plasmaCell(b, 'tank', [0, 0, 0], CR, CH);

    // ---- Black braided hoses: barrel top into the front stub, the back stub into the shroud ----
    bent(b, 'root', 'winding', H, [[-0.012, BY + 0.028, -0.152], [-0.026, BY + 0.042, -0.18], [-0.044, BY + 0.01, -0.21], [-0.046, 0.0, -0.205], [stubs[0][0], CY + 0.008, stubs[0][1]]], 0.0055, 10, 5);
    b.add('root', 'steel', 'steel', K.cyl(0.0072, 0.012, 8), [-0.01, BY + 0.03, -0.152], rotTo([-0.4, 0.5, -0.6]));
    bent(b, 'root', 'winding', H, [[stubs[1][0], CY + 0.008, stubs[1][1]], [-0.034, 0.03, -0.13], [-0.036, 0.03, -0.1], [-0.034, 0.024, -0.075]], 0.005, 8, 5);
    bent(b, 'root', 'winding', H, [[stubs[3][0], CY + 0.008, stubs[3][1]], [0.036, 0.028, -0.18], [0.036, 0.026, -0.13], [0.032, 0.022, -0.105]], 0.005, 8, 5);

    var g = b.build('welder-D'); g.userData.muzzle = g.userData.parts.muzzle; return g;
  }

  // The left hand round the canister: the C front-grip hand, opened to the canister's width
  function grip() {
    var l = NewWeaponsC.vGrip([0, -0.03, CZ], [-0.34, -0.36, 0.12]);
    l.grip.hx = CR + 0.002; l.grip.hf = CR + 0.002; l.grip.r = 0.012;
    return { right: P9Model.grip().right, left: l };
  }

  var mk = WelderModel.make, gr = WelderModel.grip;
  WelderModel.options.D = { name: 'D. Flame pistol', note: 'From Laurent\'s two pictures: an angular orange armoured shroud with a big window each side (a coiled black hose inside), dark rubber panels with a yellow triangle and hexagon marks, a fat brushed-steel barrel with screwed collars, a slotted cage and a muzzle face ringed with holes round the blue pilot glow; a dark canister hangs under the barrel (domed top, pipe stubs, rubber straps, a grey label with orange stripes and warning marks) with the Plasma Charge seen through its windows; black braided hoses; a chunky dark grip.' };
  WelderModel.make = function (id) { return id === 'D' ? welderD() : mk(id); };
  WelderModel.grip = function (id) { return id === 'D' ? grip() : gr(id); };
  WelderModel.D = { BY: BY, CZ: CZ, CELL: CELL };
})();
