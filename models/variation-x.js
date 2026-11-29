// Variation X (2026-11-21, Laurent: "Rework the other weapons to match that benchmark (make a variation in the weapon
// viewer called Variation X)"). The benchmark is the Coil Rifle look G: the finish of its non-coil parts (two-tone
// bodies with seams, ports, levers and screws, ribbed rails, shaped stocks with pads, vented guards, finned parts,
// pipes bent between parts, muzzles with collars).
//
// Each X keeps the weapon's in-game look (its shape, colours and hand places, most of them from Laurent's references)
// and adds that level of detail on top: X = the in-game option, plus a detail layer built on the same pivots, so the
// slide, mag, hammer, pump and muzzle still move. Viewer only: CONFIG.weaponModels.views is unchanged, so the game
// still shows the old looks until Laurent picks.
//
// Load after every weapon model file. Adds options.X to each model and routes make('X') / grip('X').
var VariationX = (function () {
  var K = WeaponKit, PK = PirateKit, PI = Math.PI, UP = [PI / 2, 0, 0], SIDE = [0, PI / 2, 0];

  // ---- The detail layer: a builder whose pivots copy the base model's, so parts land in the same moving groups ----
  function start(M, id) {
    var base = M.make(id), parts = base.userData.parts, b = K.builder(), names = Object.keys(parts).filter(function (n) { return n !== 'root'; });
    function depth(n) { var d = 0, o = parts[n]; while (o.parent && o.parent !== base) { d++; o = o.parent; } return d; }
    names.sort(function (a, c) { return depth(a) - depth(c); });
    names.forEach(function (n) {
      var p = parts[n].parent, pn = !p || p === base ? 'root' : p.name;
      // a pivot's position is relative to its parent; the builder wants the same
      b.pivot(n, parts[pn] ? pn : 'root', parts[n].position.toArray());
    });
    return {
      b: b, base: base,
      done: function (name) {
        var d = b.build(name + '-detail'), dp = d.userData.parts;
        Object.keys(dp).forEach(function (n) {
          var dst = n === 'root' ? base : parts[n];
          dp[n].children.filter(function (o) { return o.isMesh; }).forEach(function (m) { dst.add(m); });
        });
        base.name = name;
        return base;
      }
    };
  }
  function round(g) { g = g.index ? g.toNonIndexed() : g; g.userData.round = true; return g; }
  function torus(R, r, rs, ts) { return round(new THREE.TorusGeometry(R, r, rs || 4, ts || 10)); }
  function ball(r) { return round(new THREE.IcosahedronGeometry(r, 0)); }
  function bent(b, pivot, kind, colour, pts, r, segs) {
    var curve = new THREE.CatmullRomCurve3(pts.map(function (p) { return new THREE.Vector3(p[0], p[1], p[2]); }));
    b.add(pivot, kind, colour, round(new THREE.TubeGeometry(curve, segs || 6, r, 4, false)));
  }
  // Small kit pieces, all on one pivot
  function screw(b, pv, x, y, z, r, col) { // a screw head on a side face (x = the face), slot cut
    var s = x < 0 ? -1 : 1;
    b.add(pv, 'steel', col || 'steel', K.cyl(r || 0.0022, 0.0012, 6), [x + s * 0.0006, y, z], SIDE); // (the slot cut dropped 2026-11-21 to save triangles)
  }
  function screws(b, pv, x, pts, r, col) { pts.forEach(function (p) { screw(b, pv, x, p[0], p[1], r, col); screw(b, pv, -x, p[0], p[1], r, col); }); }
  function seam(b, pv, x, y, z, h, d, rot) { // a dark panel line on a side face, both sides
    [1, -1].forEach(function (s) { b.add(pv, 'polymer', 'polymer', K.box(0.0006, h, d), [s * (x + 0.0002), y, z], rot || null, { noWear: true }); });
  }
  function rail(b, pv, y, z0, z1, w, col) { // a ribbed top rail from z0 (back) to z1 (front), its base at y
    var len = z0 - z1, n = Math.max(2, Math.round(len / 0.012));
    b.add(pv, 'steel', col || 'sciDark', K.box(w || 0.016, 0.004, len, 0.0008), [0, y + 0.002, (z0 + z1) / 2]);
    for (var i = 0; i < n; i++) b.add(pv, 'steel', col || 'sciDark', K.box((w || 0.016) + 0.002, 0.0025, 0.005), [0, y + 0.005, z0 - 0.004 - i * (len - 0.008) / (n - 1)]);
  }
  function vents(b, pv, x, y, zs, h, d, rot) { zs.forEach(function (z) { seam(b, pv, x, y, z, h || 0.004, d || 0.012, rot); }); }
  function fins(b, pv, pos, r, n, step, sides, col, kind) { // fins along z (a finned barrel or block)
    for (var i = 0; i < n; i++) b.add(pv, kind || 'steel', col || 'steel', K.cyl(r, 0.0025, sides || 10), [pos[0], pos[1], pos[2] - i * step]);
  }
  function collar(b, pv, y, z, r, len, col) { b.add(pv, 'steel', col || 'steel', K.cyl(r, len, 10), [0, y, z]); }
  function lanyard(b, pv, y, z) { var t = torus(0.006, 0.0012, 4, 8); t.rotateY(PI / 2); b.add(pv, 'steel', 'steel', t, [0, y, z]); }
  function stipple(b, pv, x, y0, z0, rows, cols, dy, dz, slant, kc) { // grip texture: raised pads in the grip's own colour, both sides
    kc = kc || ['polymer', 'polymer'];
    for (var r = 0; r < rows; r++) for (var c = 0; c < cols; c++) {
      var y = y0 - r * dy, z = z0 + c * dz + (y0 - y) * (slant || 0);
      [1, -1].forEach(function (s) { b.add(pv, kc[0], kc[1], K.box(0.0016, dy * 0.7, dz * 0.7, 0.0005), [s * x, y, z]); });
    }
  }
  function dot(b, pv, p, r, col) { b.add(pv, 'paint', col || 'lysWhite', K.cyl(r || 0.0012, 0.0008, 6), p, null, { noWear: true }); }

  // ---- Registration ----
  var X = {};
  // key / label: 'X' and 'X. Variation X' unless a model carries two weapons (the Torch: X for the LysCo one, XP for the Pirate one)
  function reg(M, baseId, note, build, key, label) {
    key = key || 'X';
    if (!M || M.options[key]) return;
    var make = M.make, grip = M.grip;
    M.options[key] = { name: label || 'X. Variation X', note: 'Variation X (the Coil G benchmark) on look ' + baseId + ': ' + note };
    M.make = function (id) { return id === key ? build(function () { return start({ make: make }, baseId); }) : make(id); };
    M.grip = function (id) { return grip(id === key ? baseId : id); };
  }

  // =====================================================================================================
  // P-9 (look R, the magnum revolver). Bore y 0.03, cylinder axis y 0.018, frame side faces at x 0.015.
  reg(typeof P9Model !== 'undefined' && P9Model, 'R', 'frame screws and seams, a cylinder latch and a recoil shield ring, a barrel collar, a white-dot front sight, a serrated hammer spur, a stippled bakelite grip with a medallion screw, a steel butt cap and a lanyard ring.', function (s) {
    var x = s(), b = x.b, i;
    screws(b, 'root', 0.015, [[0.036, 0.034], [0.006, 0.006], [0.03, -0.006]], 0.0021);
    seam(b, 'root', 0.015, 0.02, 0.008, 0.026, 0.0008);                         // side plate line behind the cylinder window
    seam(b, 'root', 0.015, -0.004, 0.02, 0.0008, 0.044);
    b.add('root', 'steel', 'sciDark', K.box(0.004, 0.006, 0.012, 0.0008), [-0.0165, 0.018, 0.0]);   // cylinder latch (left)
    for (i = 0; i < 3; i++) b.add('root', 'steel', 'sciDark', K.box(0.0045, 0.0062, 0.0012), [-0.0168, 0.018, 0.004 - i * 0.004]);
    b.add('cylinder', 'steel', 'sciDark', K.cyl(0.0208, 0.003, 12), [0, 0, 0.0195]);                 // recoil ring at the back
    b.add('cylinder', 'steel', 'sciDark', K.cyl(0.0208, 0.002, 12), [0, 0, -0.0198]);
    collar(b, 'root', 0.03, -0.06, 0.0122, 0.01, 'sciDark');                                         // barrel collar at the frame
    b.add('root', 'steel', 'sciDark', K.box(0.0006, 0.004, 0.11), [0.0108, 0.017, -0.13], null, { noWear: true }); // underlug line
    b.add('root', 'steel', 'sciDark', K.box(0.0006, 0.004, 0.11), [-0.0108, 0.017, -0.13], null, { noWear: true });
    dot(b, 'root', [0, 0.053, -0.186], 0.0014, 'lysWhite');                                          // front sight dot (faces back)
    for (i = 0; i < 4; i++) b.add('hammer', 'steel', 'sciDark', K.box(0.0085, 0.0012, 0.0016), [0, 0.025, 0.014 + i * 0.0028]); // spur serrations
    stipple(b, 'root', 0.0166, -0.03, 0.012, 4, 3, 0.014, 0.011, 0.3, ['bakelite', 'p9Wood']);                  // stippled grip panels
    screw(b, 'root', 0.0165, -0.05, 0.03, 0.0035, 'brass');                                           // medallion screw
    b.add('root', 'steel', 'steel', K.box(0.033, 0.006, 0.042, 0.0015), [0, -0.108, 0.045], [-0.1, 0, 0]); // butt cap
    lanyard(b, 'root', -0.114, 0.058);
    return x.done('p9-X');
  });

  // Grip pads on the P-9 grip outline (most pistols share it); x = the grip's half width
  function gripPads(b, x, kc) { stipple(b, 'root', x, -0.03, 0.012, 4, 3, 0.014, 0.011, 0.3, kc); }

  // =====================================================================================================
  // Mulcher (the P-9 B built 1.3 wide, brown). Colours from CONFIG.weaponModels.muncher.
  reg(typeof MuncherModel !== 'undefined' && MuncherModel, 'A', 'slide panel lines and screws, forward serrations, a crowned muzzle collar, an a dot front sight, a takedown lever, a beavertail, pads on the grip ribs, a steel mag base with a lanyard loop.', function (s) {
    var x = s(), b = x.b, M = CONFIG.weaponModels.muncher, W = M.wide, c = M.colours, hw = 0.015 * W, i;
    seam(b, 'slide', hw, 0.029, -0.1, 0.026, 0.0008);                                  // slide panel lines
    seam(b, 'slide', hw, 0.017, -0.06, 0.0008, 0.15);
    screws(b, 'slide', hw, [[0.038, 0.008], [0.038, -0.12]], 0.0019);
    for (i = 0; i < 4; i++) b.add('slide', 'steel', c.slide, K.box(0.0315 * W, 0.016, 0.0022), [0, 0.032, -0.13 - i * 0.006]); // forward serrations
    collar(b, 'slide', 0.028, -0.158, 0.0098 * W, 0.006, 'sciDark');
    dot(b, 'slide', [0, 0.054, -0.1505], 0.0013, 'lysWhite');
    b.add('root', 'steel', 'steel', K.box(0.003, 0.007, 0.018, 0.001), [-0.0145 * W - 0.0015, 0.006, -0.03]); // takedown lever
    b.add('root', 'paint', c.frame, K.box(0.026 * W, 0.006, 0.02, 0.002), [0, 0.006, 0.05], [-0.2, 0, 0]); // beavertail
    gripPads(b, 0.0168 * M.gripWide, ['polymer', c.grip]);
    b.add('mag', 'steel', 'steel', K.box(0.035 * M.gripWide, 0.003, 0.054, 0.001), [0, -0.064, 0.02], [-0.07, 0, 0]);
    lanyard(b, 'mag', -0.069, 0.04);
    return x.done('muncher-X');
  });

  // Whisper (look A, issue tube): receiver tube r 0.0135 at y 0.026, can r 0.0165 from z -0.088 to -0.3
  // 2026-11-28: the same layer on look N (the Bellow, no can) as key XN, without the can's bands and vented cap
  function whisperX(s, noCan) {
    var x = s(), b = x.b, Y = 0.026, i;
    rail(b, 'root', 0.043, 0.022, -0.05, 0.01, 'black'); // tops at 0.0495, under the sight line
    [1, -1].forEach(function (sd) { [0.03, -0.05].forEach(function (z) { b.add('root', 'steel', 'steel', K.cyl(0.002, 0.0015, 6), [sd * 0.0138, Y + 0.004, z], SIDE); }); });
    b.add('root', 'polymer', 'polymer', K.cyl(0.0137, 0.0008, 10), [0, Y, -0.03], null, { noWear: true });
    [1, -1].forEach(function (sd) { b.add('slide', 'steel', 'steel', K.cyl(0.0055, 0.006, 8), [sd * 0.017, Y + 0.004, 0.062], SIDE); }); // knurled ear caps
    if (!noCan) [-0.12, -0.16, -0.2].forEach(function (z) { b.add('root', 'steel', 'steel', K.cyl(0.0168, 0.0025, 12), [0, Y, z]); });
    if (!noCan) for (i = 0; i < 6; i++) { var a = i * PI / 3; b.add('root', 'polymer', 'polymer', K.box(0.0025, 0.0025, 0.006), [Math.cos(a) * 0.0145, Y + Math.sin(a) * 0.0145, -0.296], null, { noWear: true }); }
    gripPads(b, 0.0166, ['polymer', 'black']);
    screws(b, 'root', 0.0162, [[-0.02, 0.012], [-0.085, 0.04]], 0.0018);
    b.add('root', 'steel', 'black', K.cyl(0.0035, 0.004, 8), [-0.0145, -0.008, -0.012], SIDE);                         // mag release
    lanyard(b, 'root', -0.108, 0.064);
    return x.done(noCan ? 'whisper-XN' : 'whisper-X');
  }
  reg(typeof WhisperModel !== 'undefined' && WhisperModel, 'A', 'a short ribbed rail on the top rib, receiver screws and a ring seam, knurled bolt ears, three bands and a vented front cap on the can, pads and screws on the grip panels, a mag release button, a lanyard ring.', function (s) { return whisperX(s, false); });
  reg(typeof WhisperModel !== 'undefined' && WhisperModel, 'N', 'the Whisper X detail without the can (the Bellow, 2026-11-28).', function (s) { return whisperX(s, true); }, 'XN', 'XN. Bellow (Variation X, no can)');

  // Flare Pistol (look C, orange plastic): frame block at z 0.033, barrel r 0.021 on the barrel pivot (hinge at the grip end)
  reg(typeof FlareModel !== 'undefined' && FlareModel, 'C', 'a ribbed top sight rib and a front blade, three moulded rings and a steel crown on the barrel, a steel break latch and screws on the frame, a white warning plate, pads on the grip.', function (s) {
    var x = s(), b = x.b, H = [0, 0.006, 0.01], by = 0.03 - H[1], i;
    function bz(z) { return z - H[2]; } // gun z -> barrel space
    rail(b, 'barrel', by + 0.0195, bz(0.012), bz(-0.07), 0.006, 'steel');
    b.add('barrel', 'steel', 'steel', K.box(0.003, 0.008, 0.006, 0.0006), [0, by + 0.027, bz(-0.074)]);
    [-0.02, -0.04, -0.06].forEach(function (z) { b.add('barrel', 'plastic', 'flareOrange', K.cyl(0.0222, 0.004, 12), [0, by, bz(z)]); });
    b.add('barrel', 'steel', 'steel', K.cyl(0.0262, 0.004, 12), [0, by, bz(-0.088)]);
    b.add('root', 'steel', 'steel', K.box(0.004, 0.012, 0.016, 0.001), [-0.0195, 0.03, 0.03]);                     // break latch
    b.add('root', 'steel', 'steel', K.cyl(0.0028, 0.006, 6), [-0.022, 0.034, 0.026], SIDE);
    screws(b, 'root', 0.018, [[0.044, 0.044], [0.008, 0.044], [0.044, 0.022]], 0.0019);
    b.add('root', 'paint', 'lysWhite', K.box(0.0012, 0.01, 0.018, 0.0004), [0.0184, 0.028, 0.022], null, { noWear: true });
    b.add('root', 'paint', 'flareRed', K.box(0.0013, 0.0025, 0.018), [0.0186, 0.031, 0.022], null, { noWear: true });
    gripPads(b, 0.0166, ['plastic', 'flareOrange']);
    return x.done('flare-X');
  });

  // Arc Pistol (look C, white sci body 0.034 wide, rings on the barrel at y 0.028)
  reg(typeof ArcModel !== 'undefined' && ArcModel, 'C', 'panel lines and screws on the white body, a dark vent grille each side, a copper pipe from the body into the first ring, a finned muzzle collar, pads on the grip.', function (s) {
    var x = s(), b = x.b, Y = 0.028, hw = 0.017;
    seam(b, 'root', hw, 0.02, 0.01, 0.06, 0.0008); seam(b, 'root', hw, 0.044, -0.03, 0.0008, 0.11); seam(b, 'root', hw, 0.004, -0.05, 0.0008, 0.08);
    screws(b, 'root', hw, [[0.044, 0.034], [0.004, 0.034], [0.044, -0.085], [0.0, -0.085]], 0.0018);
    vents(b, 'root', hw, 0.028, [-0.078, -0.084, -0.09], 0.016, 0.0028);
    bent(b, 'root', 'steel', 'copper', [[0.0175, 0.012, -0.07], [0.022, 0.012, -0.095], [0.016, 0.018, -0.11]], 0.0022, 6);
    fins(b, 'root', [0, Y, -0.184], 0.0125, 3, 0.004, 10, 'sciDark');
    gripPads(b, 0.0166, ['polymer', 'polymer']);
    return x.done('arc-X');
  });

  // Blaster (look C, the Halo): graphite slab 0.032 wide, halo at z -0.186
  reg(typeof BlasterModel !== 'undefined' && BlasterModel, 'C', 'panel lines and screws on the graphite body, a copper pipe from the capacitor round into the nose, a ribbed copper band on the emitter, a cocking lever on the right, pads on the grip.', function (s) {
    var x = s(), b = x.b, Y = 0.028, hw = 0.016;
    seam(b, 'root', hw, 0.02, 0.0, 0.05, 0.0008); seam(b, 'root', hw, 0.046, -0.06, 0.0008, 0.09);
    screws(b, 'root', hw, [[0.04, 0.04], [0.0, 0.04], [0.04, -0.1], [0.002, -0.11]], 0.0018);
    bent(b, 'root', 'steel', 'copper', [[0.009, 0.026, 0.06], [0.019, 0.022, 0.04], [0.019, 0.04, -0.02], [0.018, 0.04, -0.09], [0.01, 0.036, -0.12]], 0.0022, 10);
    fins(b, 'root', [0, Y, -0.142], 0.0108, 4, 0.0045, 10, 'copper');
    b.add('root', 'steel', 'steel', K.box(0.004, 0.005, 0.022, 0.001), [0.018, 0.045, 0.02], [0.2, 0, 0]);   // cocking lever
    b.add('root', 'polymer', 'polymer', K.cyl(0.004, 0.008, 6), [0.022, 0.048, 0.03], SIDE);
    gripPads(b, 0.0166, ['polymer', 'polymer']);
    return x.done('blaster-X');
  });

  // Slate-1 (look C): slate housing 0.036 wide on the slide, light slide behind, frame 0.031 wide
  reg(typeof SimplePistolModel !== 'undefined' && SimplePistolModel, 'C', 'forward serrations and screws on the slate housing, a slide-stop lever and takedown pin, frame panel lines, a flared steel magwell, a lanyard loop.', function (s) {
    var x = s(), b = x.b, i;
    for (i = 0; i < 4; i++) [1, -1].forEach(function (sd) { b.add('slide', 'steel', 'slateDark', K.box(0.001, 0.02, 0.0022), [sd * 0.0185, 0.038, -0.142 - i * 0.005], null, { noWear: true }); });
    screws(b, 'slide', 0.018, [[0.022, -0.06], [0.022, -0.17]], 0.0018);
    b.add('root', 'steel', 'steel', K.box(0.003, 0.006, 0.026, 0.001), [-0.0172, 0.004, -0.02]);       // slide stop
    b.add('root', 'steel', 'steel', K.cyl(0.003, 0.034, 8), [0, 0.004, -0.06], SIDE);                  // takedown pin
    seam(b, 'root', 0.0155, -0.02, -0.12, 0.0008, 0.09);
    b.add('root', 'steel', 'steel', K.box(0.036, 0.006, 0.05, 0.0015), [0, -0.105, 0.048], [-0.07, 0, 0]); // flared magwell
    lanyard(b, 'root', -0.112, 0.068);
    return x.done('simplePistol-X');
  });

  // =====================================================================================================
  // Long guns
  // Military Carbine (look L, olive AK): receiver 0.034 wide (z 0.05 to -0.2), handguard 0.042 wide (z -0.2 to -0.385), bore y 0.045
  reg(typeof CarbineModel !== 'undefined' && CarbineModel, 'L', 'stamped panel lines and trunnion rivets, selector notches, vent slots on the handguard, a cleaning rod under the barrel, ports in the gas tube, slots in the brake, a rubber butt pad and a sling swivel, pads on the grip.', function (s) {
    var x = s(), b = x.b, Y = 0.045, i;
    seam(b, 'root', 0.017, 0.03, -0.075, 0.0008, 0.24);
    seam(b, 'root', 0.017, 0.018, -0.135, 0.022, 0.0008); seam(b, 'root', 0.017, 0.018, -0.075, 0.022, 0.0008);
    screws(b, 'root', 0.017, [[0.024, 0.02], [0.024, -0.15], [0.034, -0.16], [0.014, -0.16]], 0.0019, 'black');
    for (i = 0; i < 3; i++) b.add('root', 'paint', 'stencil', K.box(0.0008, 0.0015, 0.004), [0.0175, 0.054, -0.012 - i * 0.012], null, { noWear: true }); // selector marks
    for (i = 0; i < 4; i++) [0.052, 0.04].forEach(function (y) { seam(b, 'root', 0.021, y, -0.235 - i * 0.03 - 0.015, 0.004, 0.012); });
    b.add('root', 'steel', 'steel', K.cyl(0.0024, 0.18, 6), [0, 0.03, -0.47]);                          // cleaning rod
    b.add('root', 'steel', 'black', K.box(0.008, 0.008, 0.008, 0.001), [0, 0.033, -0.528]);
    collar(b, 'root', 0.03, -0.563, 0.0034, 0.006, 'steel');
    for (i = 0; i < 3; i++) seam(b, 'root', 0.011, 0.072, -0.47 - i * 0.012, 0.004, 0.006);              // gas tube ports
    for (i = 0; i < 3; i++) seam(b, 'root', 0.0116, Y, -0.562 - i * 0.012, 0.006, 0.0045);              // brake slots
    b.add('stock', 'polymer', 'polymer', K.box(0.037, 0.112, 0.014, 0.004), [0, -0.04, 0.342]);          // rubber butt pad
    for (i = 0; i < 4; i++) b.add('stock', 'polymer', 'polymer', K.box(0.0375, 0.002, 0.0145), [0, -0.08 + i * 0.024, 0.342], null, { noWear: true });
    var t = torus(0.008, 0.0016, 4, 8); t.rotateY(PI / 2); b.add('stock', 'steel', 'black', t, [0, -0.076, 0.25]);
    b.add('stock', 'steel', 'black', K.box(0.01, 0.008, 0.014, 0.001), [0, -0.068, 0.25]);
    gripPads(b, 0.0156, ['paint', 'od']);
    return x.done('carbine-X');
  });

  // Bulkhead 12 (look B, pirate door slab): receiver 0.046 wide with slabs at x 0.023, shroud 0.034 square at y 0.046
  reg(typeof BulkheadModel !== 'undefined' && BulkheadModel, 'B', 'a scavenged rail welded on top, a side saddle of four shells on the left, a rubber hose from the receiver to the shroud, a finned shroud end, rubber strips on the pump, a sling ring on the stock.', function (s) {
    var x = s(), b = x.b, Y = 0.046, i;
    rail(b, 'root', 0.062, 0.03, -0.09, 0.014, 'soot'); // tops at 0.0695, under the sight line
    PK.weld(b, 'root', [0, 0.064, 0.03], 0.016, [0, 0, PI / 2]); PK.weld(b, 'root', [0, 0.064, -0.09], 0.016, [0, 0, PI / 2]);
    b.add('root', 'steel', 'soot', K.box(0.006, 0.03, 0.07, 0.0015), [-0.0295, 0.03, -0.07]);            // side saddle
    for (i = 0; i < 4; i++) {
      b.add('root', 'plastic', 'flareRed', K.cyl(0.0095, 0.05, 8), [-0.0405, 0.032, -0.044 - i * 0.017], UP);
      b.add('root', 'steel', 'brass', K.cyl(0.0102, 0.008, 8), [-0.0405, 0.012, -0.044 - i * 0.017], UP);
    }
    bent(b, 'root', 'polymer', 'polymer', [[0.024, 0.06, 0.04], [0.03, 0.074, -0.04], [0.026, 0.07, -0.18], [0.019, 0.058, -0.3]], 0.0032, 10);
    collar(b, 'root', Y + 0.017, -0.3, 0.004, 0.006, 'brass');
    fins(b, 'root', [0, Y, -0.53], 0.021, 3, 0.006, 8, 'soot');
    [1, -1].forEach(function (sd) { b.add('pump', 'polymer', 'polymer', K.box(0.002, 0.02, 0.1, 0.0006), [sd * 0.0225, 0.0, 0]); });
    lanyard(b, 'stock', -0.06, 0.29);
    return x.done('bulkhead-X');
  });

  // Pulse Cannon (look C, white coil cannon): body 0.046 wide, window z -0.1 to -0.31, coil at y 0.034, stock 0.07 to 0.27
  reg(typeof PulseCannonModel !== 'undefined' && PulseCannonModel, 'C', 'panel lines and screws on the white body, copper pipes from the receiver into the coil cone, a finned muzzle collar, a black cheek pad and a ribbed butt, a sling ring, pads on the grip.', function (s) {
    var x = s(), b = x.b, BY = 0.046, hw = 0.023, i;
    seam(b, 'root', hw, 0.035, 0.03, 0.06, 0.0008); seam(b, 'root', hw, 0.074, -0.02, 0.0008, 0.15);
    seam(b, 'root', hw, 0.035, -0.37, 0.07, 0.0008);
    screws(b, 'root', hw, [[0.065, 0.06], [0.004, 0.06], [0.065, -0.09], [0.004, -0.09], [0.07, -0.32], [0.0, -0.44]], 0.002);
    [1, -1].forEach(function (sd) { bent(b, 'root', 'steel', 'copper', [[sd * 0.016, 0.05, -0.095], [sd * 0.017, 0.05, -0.11], [sd * 0.008, 0.042, -0.125]], 0.0022, 6); });
    fins(b, 'root', [0, BY, -0.469], 0.0145, 3, 0.004, 10, 'sciDark');
    b.add('root', 'polymer', 'sciDark', K.box(0.042, 0.004, 0.11, 0.0015), [0, 0.052, 0.17]);           // cheek pad on the top bar
    for (i = 0; i < 5; i++) b.add('root', 'polymer', 'polymer', K.box(0.045, 0.002, 0.0165), [0, -0.06 + i * 0.024, 0.266], null, { noWear: true });
    lanyard(b, 'root', -0.078, 0.17);
    gripPads(b, 0.0172, ['plastic', 'sciWhite']);
    return x.done('pulseCannon-X');
  });

  // Pocket shotgun (look C, twin-shot): barrel pivot at the hinge H; shroud 0.044 wide from z -0.065 to -0.236
  reg(typeof PocketShotgunModel !== 'undefined' && PocketShotgunModel, 'C', 'a vented rib on the shroud, panel lines and screws, a steel break lever and screws on the breech drum, pads on the grip, a lanyard ring.', function (s) {
    var x = s(), b = x.b, H = (NewWeaponsC && NewWeaponsC.PS ? NewWeaponsC.PS.H : [0, 0.006, 0.012]);
    function bp(p) { return [p[0], p[1] - H[1], p[2] - H[2]]; }
    rail(b, 'barrel', 0.066 - H[1], -0.075 - H[2], -0.19 - H[2], 0.008, 'pocketSteel'); // grounded colours 2026-11-21
    seam(b, 'barrel', 0.022, 0.05 - H[1], -0.105 - H[2], 0.036, 0.0008);
    [1, -1].forEach(function (sd) { [[0.032, -0.08], [0.032, -0.225]].forEach(function (p) { screw(b, 'barrel', sd * 0.022, p[0] - H[1], p[1] - H[2], 0.0018); }); });
    b.add('root', 'paint', 'sciRed', K.box(0.004, 0.006, 0.028, 0.001), [0.0235, 0.03, 0.04], [0.25, 0, 0]);  // break lever (red, Laurent's reference 2026-11-21)
    b.add('root', 'polymer', 'polymer', K.cyl(0.0035, 0.008, 6), [0.026, 0.026, 0.054], SIDE);
    screws(b, 'root', 0.022, [[0.03, 0.05], [0.012, 0.03]], 0.0018);
    gripPads(b, 0.0164, ['plastic', 'pocketBrown']);
    lanyard(b, 'root', -0.112, 0.07);
    return x.done('pocketShotgun-X');
  });

  // Gremlin (look C, black PDW): receiver 0.034 wide, stock arms 0.09 to 0.34
  reg(typeof BullpupModel !== 'undefined' && BullpupModel, 'C', 'panel lines on the receiver, more vent slots on the handguard, a finned muzzle collar, a rubber butt pad and a black cheek pad, sling loops front and back, pads on the grip.', function (s) {
    var x = s(), b = x.b, BY = 0.045, i;
    seam(b, 'root', 0.0172, 0.064, -0.06, 0.0008, 0.28); seam(b, 'root', 0.0182, 0.016, 0.05, 0.034, 0.0008);
    for (i = 0; i < 4; i++) seam(b, 'root', 0.0182, 0.018, -0.13 - i * 0.03, 0.006, 0.016);
    fins(b, 'root', [0, BY, -0.338], 0.0112, 3, 0.004, 10, 'black');
    b.add('root', 'polymer', 'polymer', K.box(0.038, 0.13, 0.012, 0.004), [0, -0.023, 0.34], [-0.12, 0, 0]);
    b.add('root', 'polymer', 'polymer', K.box(0.03, 0.004, 0.12, 0.0015), [0, 0.048, 0.2]);
    lanyard(b, 'root', -0.032, -0.268); lanyard(b, 'root', -0.07, 0.25);
    gripPads(b, 0.0164, ['polymer', 'black']);
    return x.done('bullpup-X');
  });

  // Kestrel (look C, sand PDW): receiver 0.04 wide from z 0.12 to -0.19, folding stock on 'stock'
  reg(typeof SmgModel !== 'undefined' && SmgModel, 'C', 'panel lines on the sand receiver, a hinge pin and screws on the folding stock, ribs on the barrel end, a steel mag base, a sling loop, a ribbed rubber butt pad.', function (s) {
    var x = s(), b = x.b, BY = 0.04, i;
    seam(b, 'root', 0.0204, 0.068, -0.03, 0.0008, 0.26); seam(b, 'root', 0.0204, 0.03, 0.065, 0.06, 0.0008);
    b.add('stock', 'steel', 'black', K.cyl(0.004, 0.034, 8), [0, 0.025, 0.13], SIDE);
    screws(b, 'stock', 0.013, [[0.033, 0.2], [0.033, 0.28], [-0.03, 0.22]], 0.0016);
    for (i = 0; i < 3; i++) b.add('root', 'steel', 'steel', K.box(0.0275, 0.0275, 0.003, 0.002), [0, BY, -0.196 - i * 0.008]);
    for (i = 0; i < 5; i++) b.add('stock', 'polymer', 'polymer', K.box(0.035, 0.002, 0.0165), [0, -0.08 + i * 0.026, 0.329], null, { noWear: true });
    lanyard(b, 'root', 0.02, 0.118);
    return x.done('smg-X');
  });

  // Ironwood (look C, field rifle): receiver 0.034 wide, brown stock on 'stock', forend to z -0.58
  var RIFLE_X_NOTE = 'a black cheek riser (kept low), stock screws and a spacer line at the butt, a front sling swivel, receiver screws and panel lines, a knurled bolt shroud, chequered pads on the forend, extra brake ports on top.';
  function rifleX(s) {
    var x = s(), b = x.b, BY = 0.035, i;
    b.add('stock', 'polymer', 'polymer', K.box(0.03, 0.004, 0.12, 0.0015), [0, 0.047, 0.32]);
    b.add('stock', 'polymer', 'lysWhite', K.box(0.0372, 0.142, 0.0015), [0, -0.025, 0.4085], null, { noWear: true });   // white spacer line
    screws(b, 'stock', 0.017, [[0.0, 0.12], [-0.04, 0.12]], 0.0018);
    seam(b, 'root', 0.017, 0.045, -0.06, 0.0008, 0.18);
    screws(b, 'root', 0.017, [[0.02, 0.025], [0.02, -0.145], [0.0, -0.08]], 0.0018);
    fins(b, 'slide', [0, 0, 0.041], 0.0125, 3, 0.003, 10, 'steel');
    for (i = 0; i < 4; i++) for (var j = 0; j < 2; j++) [1, -1].forEach(function (sd) { b.add('root', 'bakelite', 'rifleBrown', K.box(0.0016, 0.007, 0.012, 0.0005), [sd * 0.0172, -0.004 - j * 0.01, -0.26 - i * 0.03]); });
    var t = torus(0.008, 0.0016, 4, 8); t.rotateY(PI / 2); b.add('root', 'steel', 'steel', t, [0, -0.022, -0.5]);
    b.add('root', 'steel', 'black', K.box(0.008, 0.008, 0.014, 0.001), [0, -0.014, -0.5]);
    for (i = 0; i < 3; i++) b.add('root', 'polymer', 'polymer', K.box(0.006, 0.0012, 0.005), [0, BY + 0.0122, -0.78 - i * 0.01], null, { noWear: true });
    return x.done('rifle-X');
  }
  reg(typeof RifleModel !== 'undefined' && RifleModel, 'C', RIFLE_X_NOTE, rifleX);
  // 2026-11-29 (Laurent: "Keep the Ironwood the old model but with the new colours"): the same layer on look R (look C in the Red
  // Lance colours, models/ironwood-slate-d.js) as key XR, its forend pads repainted red
  reg(typeof RifleModel !== 'undefined' && RifleModel, 'R', RIFLE_X_NOTE + ' In the Red Lance colours: red handguard and forend with white pips, black body and stock, red levers and bolt knob.', function (s) {
    var g = rifleX(s); NewWeapons.repaint(g, { rifleBrown: ['paint', 'spearRed'], black: ['steel', 'spearBlack'] }); g.name = 'rifle-XR'; return g;
  }, 'XR', 'XR. Red Lance colours (Variation X)');

  // =====================================================================================================
  // Tools
  // Cutting Torch (look D, LysCo) and the Pirate Cutting Torch (look P, the same shape in Pirate materials).
  // Receiver 0.04 wide (z 0.075 to -0.145), shroud r 0.024 at y 0.03 (z -0.145 to -0.345), regulator at [0, 0.1, -0.112]
  function torchX(pir) {
    return function (s) {
      var x = s(), b = x.b, D = 0.03, sc = pir ? 'soot' : 'steel', pipe = pir ? ['rusty', 'scrap'] : ['steel', 'copper'];
      seam(b, 'root', 0.02, 0.04, -0.035, 0.0008, 0.2); seam(b, 'root', 0.02, 0.026, 0.04, 0.05, 0.0008);
      screws(b, 'root', 0.02, [[0.046, 0.06], [0.008, 0.06], [0.046, -0.135], [0.008, -0.135]], 0.002, sc);
      vents(b, 'root', 0.02, 0.012, [-0.09, -0.1, -0.11], 0.012, 0.0028);
      fins(b, 'root', [0, D, -0.18], 0.0275, 4, 0.009, 10, pir ? 'soot' : 'steel', pir ? 'scorch' : 'steel');
      var bz = torus(0.009, 0.0018, 4, 10); bz.rotateY(PI / 2);                                           // gauge on the regulator (left)
      b.add('root', 'steel', pir ? 'brass' : 'steel', bz, [-0.0135, 0.1, -0.112]);
      b.add('root', 'porcelain', 'porcelain', K.cyl(0.008, 0.001, 10), [-0.0128, 0.1, -0.112], SIDE, { noWear: true });
      b.add('root', 'polymer', 'polymer', K.box(0.0006, 0.0012, 0.007), [-0.0136, 0.1015, -0.113], [0.6, 0, 0], { noWear: true });
      bent(b, 'root', pipe[0], pipe[1], [[0.02, 0.012, -0.12], [0.026, 0.012, -0.15], [0.027, 0.02, -0.2], [0.02, 0.012, -0.25]], 0.0026, 8);
      if (!pir) b.add('root', 'paint', 'lysWhite', K.box(0.0012, 0.012, 0.026, 0.0004), [-0.0206, 0.03, 0.03], null, { noWear: true }); // spec plate (left)
      else b.add('root', 'rusty', 'scrap', K.box(0.0015, 0.02, 0.03, 0.0005), [-0.0206, 0.03, 0.03]);
      fins(b, 'tank', [0, 0, 0.064], 0.0352, 2, 0.006, 12, pir ? 'soot' : 'steel');
      gripPads(b, 0.0166, pir ? ['polymer', 'polymer'] : ['polymer', 'polymer']);
      return x.done(pir ? 'torchPirate-X' : 'torch-X');
    };
  }
  if (typeof TorchModel !== 'undefined') {
    reg(TorchModel, 'D', 'receiver panel lines, screws and vent slots, heat fins at the back of the shroud, a gauge on the regulator, a copper pipe along the shroud, a white spec plate, a ribbed bottle cap, pads on the grip.', torchX(false));
    reg(TorchModel, 'P', 'the Pirate Torch: panel lines, sooty screws and vent slots, scorched heat fins, a brass gauge on the regulator, a scrap pipe along the shroud, a scrap patch, a ribbed bottle cap, pads on the grip.', torchX(true), 'XP', 'XP. Variation X (Pirate)');
  }

  // Furnace (look A, pirate): scrap receiver 0.044 wide, barrel r 0.018 at y 0.04, octagon shroud z -0.295 to -0.445, canister on 'tank'
  reg(typeof FurnaceModel !== 'undefined' && FurnaceModel, 'A', 'a scavenged rail welded on the receiver, a brass gauge on the left, heat fins on the barrel, a second hose, steel straps and a bent carry handle on the canister, a sling ring, pads on the grip.', function (s) {
    var x = s(), b = x.b, Y = 0.04;
    rail(b, 'root', 0.056, 0.03, -0.07, 0.016, 'soot');
    PK.weld(b, 'root', [0, 0.058, 0.03], 0.018, [0, 0, PI / 2]);
    var bz = torus(0.011, 0.002, 4, 10); bz.rotateY(PI / 2);
    b.add('root', 'steel', 'brass', bz, [-0.0235, 0.03, -0.04]);
    b.add('root', 'porcelain', 'porcelain', K.cyl(0.0098, 0.001, 10), [-0.0228, 0.03, -0.04], SIDE, { noWear: true });
    b.add('root', 'polymer', 'polymer', K.box(0.0006, 0.0014, 0.009), [-0.0236, 0.032, -0.041], [-0.7, 0, 0], { noWear: true });
    fins(b, 'root', [0, Y, -0.258], 0.023, 4, 0.009, 10, 'soot', 'scorch');
    PK.hose(b, 'root', [[-0.03, 0.04, 0.15], [-0.045, 0.02, 0.06], [-0.03, 0.012, -0.03], [-0.016, 0.03, -0.085]], 0.005);
    [-0.03, 0.03].forEach(function (z) { b.add('tank', 'steel', 'soot', K.cyl(0.0495, 0.008, 12), [0, 0, z]); });
    bent(b, 'tank', 'steel', 'soot', [[0, 0.048, -0.05], [0, 0.072, -0.03], [0, 0.072, 0.03], [0, 0.048, 0.05]], 0.0045, 8);
    lanyard(b, 'tank', -0.054, 0.0);
    gripPads(b, 0.0166, ['polymer', 'polymer']);
    return x.done('furnace-X');
  });

  // Plasma Welder (look C, blue swan-neck): body 0.05 wide (z 0.075 to -0.16), socket on top at the back
  reg(typeof WelderModel !== 'undefined' && WelderModel, 'C', 'panel lines and screws on the blue body, vent slots at the back, a copper pipe from the cell socket along the body into the neck, a knurled neck collar, a sling ring, pads on the grip.', function (s) {
    var x = s(), b = x.b, i;
    seam(b, 'root', 0.025, 0.048, -0.04, 0.0008, 0.18); seam(b, 'root', 0.025, 0.03, -0.12, 0.05, 0.0008);
    screws(b, 'root', 0.025, [[0.054, 0.05], [0.006, 0.05], [0.054, -0.13], [0.006, -0.13]], 0.002);
    vents(b, 'root', 0.025, 0.02, [0.02, 0.03, 0.04], 0.018, 0.003);
    bent(b, 'root', 'steel', 'copper', [[0.014, 0.068, 0.014], [0.026, 0.06, -0.01], [0.027, 0.054, -0.1], [0.02, 0.04, -0.15], [0.01, 0.03, -0.165]], 0.0024, 10);
    for (i = 0; i < 4; i++) b.add('root', 'steel', 'black', K.cyl(0.0128, 0.002, 10), [0, 0.026, -0.163 - i * 0.0035]);
    lanyard(b, 'root', -0.006, 0.085);
    gripPads(b, 0.0166, ['polymer', 'polymer']);
    return x.done('welder-X');
  });

  // Plasma Repeater (look B, torn cyborg arm): arm at y 0.045 from the elbow (z 0.11) to the wrist (z -0.29)
  reg(typeof PulseModel !== 'undefined' && PulseModel, 'B', 'riveted steel side plates strapped to the forearm (the top is left clear for the sight), screws on the bands, a copper pipe from the cell into the tear, finned heat sink on the barrel, steel knuckle caps, pads on the grip.', function (s) {
    var x = s(), b = x.b, Y = 0.045, WR = -0.29, i;
    [1, -1].forEach(function (sd) {
      b.add('root', 'scorch', 'soot', K.box(0.003, 0.03, 0.06, 0.001), [sd * 0.0365, Y - 0.004, 0.04], [0, 0, sd * 0.12]);
      [[0.005, 0.062], [0.005, 0.018], [-0.013, 0.062], [-0.013, 0.018]].forEach(function (p) { screw(b, 'root', sd * 0.0385, Y + p[0], p[1], 0.0017); });
      b.add('root', 'scorch', 'soot', K.box(0.003, 0.026, 0.05, 0.001), [sd * 0.033, Y - 0.004, -0.215], [0, 0, sd * 0.12]);
    });
    [-0.035, 0.02].forEach(function (z) { screw(b, 'root', 0.038, Y, z, 0.002); screw(b, 'root', -0.038, Y, z, 0.002); });
    bent(b, 'root', 'steel', 'copper', [[0.008, 0.0, -0.1], [0.022, 0.012, -0.11], [0.026, 0.04, -0.12], [0.012, 0.052, -0.135]], 0.0024, 8);
    fins(b, 'root', [0, Y, WR - 0.075], 0.0155, 3, 0.008, 8, 'soot', 'scorch');
    for (i = 0; i < 4; i++) b.add('root', 'steel', 'steel', K.box(0.0135, 0.004, 0.016, 0.001), [-0.021 + i * 0.014, Y + 0.024, WR - 0.078]);
    gripPads(b, 0.0166, ['polymer', 'polymer']);
    return x.done('pulse-X');
  });

  // =====================================================================================================
  // Melee (built upright: the grip at the origin, up = +y)
  function band(b, pv, y, r, h, kc, scale) { b.add(pv, kc[0], kc[1], K.cyl(r, h, 10), [0, y, 0], UP, scale ? { scale: scale } : null); }

  // Shiv (look A, folded scrap strip): handle y -0.095 to 0.03, flat in x-y, about 0.012 thick
  reg(typeof ShivModel !== 'undefined' && ShivModel, 'A', 'a galvanised wire wrap and a strip of black tape on the folded handle, two rivets through the fold, a cord loop at the butt, a bright ground bevel along the blade.', function (s) {
    var x = s(), b = x.b, i;
    for (i = 0; i < 6; i++) b.add('root', 'steel', 'galv', K.box(0.031, 0.0022, 0.016, 0.0008), [0, -0.07 + i * 0.006, 0], [0, 0, 0.08]);
    b.add('root', 'polymer', 'polymer', K.box(0.031, 0.03, 0.0145, 0.002), [0, -0.01, 0]);
    [[0, -0.088], [0, 0.018]].forEach(function (p) { [1, -1].forEach(function (sd) { b.add('root', 'steel', 'steel', K.cyl(0.0028, 0.0015, 6), [p[0], p[1], sd * 0.0072]); }); });
    bent(b, 'root', 'polymer', 'cableRed', [[0.004, -0.092, 0], [0.012, -0.112, 0.004], [0.0, -0.125, 0.006], [-0.01, -0.11, 0.002], [-0.004, -0.092, 0]], 0.0016, 8);
    b.add('upper', 'steel', 'galv', K.box(0.0022, 0.09, 0.0038), [0.0095, 0.05, 0], [0, 0, 0.06], { noWear: true });
    return x.done('shiv-X');
  });

  // Axe (look B, yellow handle and red poll head): handle oval to y 0.37, rubber grip y -0.16 to 0.035, head at y 0.39
  reg(typeof AxeModel !== 'undefined' && AxeModel, 'B', 'a steel ferrule and a wedge pin at the head, ribbed rubber rings and a steel butt cap on the grip, a red safety band and a stencil band on the handle, bolts through the head\'s eye, a white edge-guard line.', function (s) {
    var x = s(), b = x.b, i, OV = [1, 1, 1.3];
    band(b, 'root', 0.352, 0.0168, 0.022, ['steel', 'steel'], OV);                                     // ferrule under the head
    for (i = 0; i < 4; i++) band(b, 'root', -0.14 + i * 0.045, 0.0194, 0.006, ['polymer', 'polymer'], [1, 1, 1.25]);
    band(b, 'root', -0.17, 0.0225, 0.006, ['steel', 'steel'], [1, 1, 1.25]);                          // butt cap
    band(b, 'root', 0.08, 0.0162, 0.02, ['paint', 'axeRed'], OV);
    band(b, 'root', 0.105, 0.0162, 0.006, ['paint', 'stencil'], OV);
    [1, -1].forEach(function (sd) { [0.018, -0.018].forEach(function (y) { b.add('head', 'steel', 'steel', K.cyl(0.003, 0.0015, 6), [sd * 0.0158, y, 0.0], SIDE); }); });
    b.add('head', 'steel', 'steel', K.box(0.006, 0.004, 0.03), [0, 0.0395, 0.0]);                    // wedge
    [1, -1].forEach(function (sd) { b.add('head', 'paint', 'lysWhite', K.box(0.0008, 0.11, 0.0025), [sd * 0.0084, -0.008, -0.121], null, { noWear: true }); });
    return x.done('axe-X');
  });

  // Hammer (look A, LysCo sledge): polymer grip to y 0.05, safety-orange shaft, octagon head at y 0.46
  reg(typeof HammerModel !== 'undefined' && HammerModel, 'A', 'ribbed rubber rings and a steel butt cap on the grip, a steel collar at the grip top, a black stencil band on the shaft, bolts and a wedge plate on the head, bright worn rims on the striking faces.', function (s) {
    var x = s(), b = x.b, i;
    for (i = 0; i < 5; i++) band(b, 'root', -0.13 + i * 0.036, 0.0198, 0.006, ['polymer', 'polymer']);
    band(b, 'root', -0.168, 0.0225, 0.006, ['steel', 'steel']);
    band(b, 'root', 0.054, 0.0195, 0.012, ['steel', 'steel']);
    band(b, 'root', 0.2, 0.0154, 0.024, ['paint', 'black']);
    [1, -1].forEach(function (sd) { [0.024, -0.024].forEach(function (z) { b.add('head', 'steel', 'sciDark', K.cyl(0.0035, 0.002, 6), [sd * 0.0425, 0.0, z], SIDE); }); });
    b.add('head', 'steel', 'sciDark', K.box(0.03, 0.004, 0.05, 0.001), [0, 0.0432, 0.0]);
    [0.081, -0.081].forEach(function (z) { b.add('head', 'steel', 'galv', K.cyl(0.035, 0.002, 8), [0, 0, z], null, { noWear: true }); });
    return x.done('hammer-X');
  });

  // Crowbar (look C, from Laurent's photo: blue paint chipped to rust): bar radius 0.0105, grip at the origin
  reg(typeof CrowbarModel !== 'undefined' && CrowbarModel, 'C', 'a black friction-tape wrap over the grip with ridged turns, a steel ring above it, stamped size marks on the shaft, a cord loop through a hole near the chisel bend.', function (s) {
    var x = s(), b = x.b, R = 0.0105, i;
    band(b, 'root', 0.0, R + 0.0014, 0.12, ['polymer', 'polymer']);
    for (i = 0; i < 7; i++) band(b, 'root', -0.055 + i * 0.018, R + 0.0022, 0.0025, ['polymer', 'polymer']);
    band(b, 'root', 0.068, R + 0.0018, 0.006, ['steel', 'steel']);
    for (i = 0; i < 3; i++) b.add('root', 'steel', 'galv', K.box(0.0006, 0.004, 0.0016), [R + 0.0003, 0.17 + i * 0.007, 0], null, { noWear: true });
    bent(b, 'root', 'polymer', 'cableRed', [[0, -0.15, 0.0], [0.016, -0.17, 0.004], [0.006, -0.195, 0.008], [-0.012, -0.178, 0.004], [0, -0.15, 0.0]], 0.0016, 8);
    return x.done('crowbar-X');
  });

  return { start: start, reg: reg, kit: { screw: screw, screws: screws, seam: seam, rail: rail, vents: vents, fins: fins, collar: collar, lanyard: lanyard, stipple: stipple, dot: dot, bent: bent, torus: torus, ball: ball } };
})();
