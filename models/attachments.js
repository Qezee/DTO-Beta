// Weapon attachment models (2026-11-17, Laurent; sixteen items since 2026-11-21): code models built with WeaponKit, mounted on the gun models.
//   AttachModels.make(attId, { riser, len, w, d, r }) -> THREE.Group built for that item (see each maker's origin below).
//        Sights: origin at the middle of the bottom of the base (or riser), forward -z, up +y; userData.centre = height of the sight window's
//        middle above the origin; userData.dot = the dot / reticle group (shown only while aiming).
//        Muzzle devices: origin at the rear face on the barrel axis, extends toward -z (userData.len). Mag items: origin at the bottom face of the
//        magazine, extends toward -y (w, d = that face). Foregrip, Laser Tip: origin on the rail, hang toward -y. Stocks: origin at the front
//        joint, extend toward +z (len).
//   AttachModels.centre(attId, riser)  -> the sight window's height above the mount without building anything (for the aim point)
//   AttachModels.mountOn(gun, weaponId, attach) -> puts the attachments of `attach` on a gun model (WeaponKit group with userData.parts),
//        removes the others; cached per gun. Hides the built-in stock while a stock is on, moves the muzzle point forward by a muzzle device.
//        Returns the gun-space middle of the sight window, or null.
//   AttachModels.aimFor(V, weaponId, attach) -> the view's aim [x, y, z] with that sight (V = CONFIG.weaponModels.views[id]), or null
//   AttachModels.showDot(gun, k)       -> the dot shows when k (0 hip .. 1 aimed) reaches CONFIG.attachments.redDot.showFrom
//   AttachModels.leftGrip(weaponId, attach) -> the left hand's grip spec (Hands.grip) on a Foregrip, or null (the gun's own grip)
//   AttachModels.laserOrigin(gun)      -> the Laser Tip's lens object on the gun, or null
//   AttachModels.lightLens(gun)        -> the lens of a flashlight on the gun (2026-11-21), or null
//   AttachModels.item(attId)           -> the attachment alone for the grid picture and the floor (resting on its base)
// Numbers: CONFIG.attachments (items, mounts per gun and model option, looks, dots, Red Dot sizes and lens).
var AttachModels = (function () {
  var K = WeaponKit, PI = Math.PI;
  function AC() { return CONFIG.attachments; }
  function def(attId) { return AC().items[attId] || null; }
  function C(d) { var L = AC().looks; return L[d.look] || L[d.slot] || L.gds; }
  // The window's middle above the bottom of the base (no riser), per sight model; must match the geometry below
  var CENTRE = { Reflex: 0.02, Tube: 0.026, Scope: 0.03, Holo: 0.03 };
  var LEN = { Suppressor: 0.2, Muffle: 0.17, Silencer: 0.21, Compensator: 0.045, FlashHider: 0.05, Choke: 0.05, Booster: 0.071 }; // muzzle devices, m

  function lensMat(tint, opacity) {
    var L = AC().redDot.lens;
    return new THREE.MeshPhongMaterial({ color: tint || L.tint, transparent: true, opacity: opacity === undefined ? L.opacity : opacity, shininess: L.shine, specular: 0xffffff, depthWrite: false });
  }
  function dotGroup(r, colour) {
    var D = AC().redDot.dot, g = new THREE.Group();
    var core = new THREE.Mesh(new THREE.CircleGeometry(r, 12), new THREE.MeshBasicMaterial({ color: colour, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
    var halo = new THREE.Mesh(new THREE.CircleGeometry(r * D.halo, 16), new THREE.MeshBasicMaterial({ color: colour, transparent: true, opacity: D.haloAlpha, depthWrite: false, blending: THREE.AdditiveBlending }));
    core.renderOrder = 12; halo.renderOrder = 11; core.name = 'dotCore'; halo.name = 'dotHalo';
    g.add(halo); g.add(core); g.name = 'dot'; g.visible = false;
    return g;
  }
  function ring(rOut, rIn, len, sides) { // a hollow tube along z (the window stays clear)
    var s = new THREE.Shape(), hole = new THREE.Path(), n = sides || 10;
    for (var i = 0; i <= n; i++) { var a = i / n * PI * 2; if (i) s.lineTo(Math.cos(a) * rOut, Math.sin(a) * rOut); else s.moveTo(rOut, 0); }
    for (i = 0; i <= n; i++) { var b = -i / n * PI * 2; if (i) hole.lineTo(Math.cos(b) * rIn, Math.sin(b) * rIn); else hole.moveTo(rIn, 0); }
    s.holes.push(hole);
    var g = new THREE.ExtrudeGeometry(s, { depth: len, bevelEnabled: false, curveSegments: 1 });
    g.translate(0, 0, -len / 2);
    if (g.index) g = g.toNonIndexed();
    g.userData.round = true;
    return g;
  }
  function colour(d) { return AC().dots[d.dot] || AC().dots.green; }

  // Riser block under the sight (CONFIG.attachments.mounts[..].riser), drawn from y 0 to y r
  function riser(b, r, C) {
    if (!r) return;
    b.add('root', 'paint', C.mount, K.box(0.022, r, 0.036, 0.0015), [0, r / 2, 0]);
    b.add('root', 'paint', C.mount, K.box(0.026, 0.006, 0.03, 0.001), [0, 0.003, 0]);           // the clamp that grips the gun
    b.add('root', 'steel', C.knob, K.cyl(0.0035, 0.004, 8), [0.0145, 0.004, -0.008], [0, PI / 2, 0]); // clamp nuts
    b.add('root', 'steel', C.knob, K.cyl(0.0035, 0.004, 8), [0.0145, 0.004, 0.008], [0, PI / 2, 0]);
    b.add('root', 'paint', C.mount, K.box(0.0225, r * 0.45, 0.012, 0.001), [0, r * 0.55, 0], null, { noWear: true }); // lightening cut (a darker band)
  }

  // ---- Sights ----
  // Hoverdot (Laurent 2026-11-21): no frame, no glass: a low base plate and emitter under the line of sight; the dot just appears in the view
  function reflex(d, r) {
    var b = K.builder(), Co = C(d), y = r || 0;
    riser(b, y, Co);
    b.add('root', 'paint', Co.body, K.box(0.026, 0.004, 0.04, 0.001), [0, y + 0.002, 0]);                            // base plate
    b.add('root', 'paint', Co.body, K.box(0.016, 0.007, 0.02, 0.0012), [0, y + 0.0075, 0.006]);                      // the emitter housing, low and behind
    b.add('root', 'polymer', 'polymer', K.box(0.006, 0.0025, 0.004, 0.0005), [0, y + 0.0118, -0.002]);               // the emitter lens
    b.add('root', 'steel', Co.knob, K.cyl(0.0035, 0.004, 8), [0.0105, y + 0.0075, 0.008], [0, PI / 2, 0]);          // battery cap
    b.add('root', 'steel', Co.trim, K.cyl(0.0022, 0.03, 8), [0, y + 0.0025, -0.012], [0, PI / 2, 0]);               // cross bolt
    var g = b.build('hoverdot');
    var dot = dotGroup(AC().redDot.dot.size, colour(d)); dot.position.set(0, y + CENTRE.Reflex, -0.004); g.add(dot); // floats above the emitter
    g.userData.dot = dot; g.userData.centre = y + CENTRE.Reflex;
    return g;
  }
  // GDS: the enclosed tube (the old look B), reworked 2026-11-22 (Laurent: "the GDS looks out of place with the new gun and attachment models") to the Apex's
  // level of finish: a sealed tube on a ring mount with a rail clamp plate, two screwed clamp rings, panel seams, a flared front hood with a bright rim and a
  // green band, a knurled focus ring and a flared eyepiece at the back, knurled windage and elevation turrets on bosses with slotted caps, a coin-slot battery
  // cap on the left, a quick-release lever, a hinged lens cap on top, a flat ribbon on the mount. Same idea as before (a short sealed tube, round window both
  // ends, green dot); nothing in the view line (a radius of 0.0128 m about the tube's axis stays clear). Colours: CONFIG.attachments.looks.gds [CLAUDE: the shades]
  function tubeRound(d, r) {
    var b = K.builder(), Co = C(d), y = r || 0, cy = y + CENTRE.Tube, i;
    var body = Co.body, trim = Co.trim, knob = Co.knob, acc = Co.accent || 'accent', lever = Co.lever || trim;
    riser(b, y, Co);
    // Base: rail clamp plate, saddle block, screws, quick-release lever on the left
    b.add('root', 'paint', trim, K.box(0.026, 0.0035, 0.05, 0.0010), [0, y + 0.00175, 0.001]);                          // clamp plate
    b.add('root', 'paint', body, K.box(0.022, 0.0045, 0.036, 0.0014), [0, y + 0.0058, 0.001]);                          // ring mount base
    b.add('root', 'paint', body, K.box(0.0125, 0.0075, 0.026, 0.0012), [0, y + 0.0110, 0.001]);                         // neck
    b.add('root', 'paint', trim, K.box(0.0132, 0.0012, 0.027, 0.0003), [0, y + 0.0083, 0.001], null, { noWear: true });  // seam between base and neck
    [-0.017, 0.019].forEach(function (z) { b.add('root', 'steel', knob, K.cyl(0.0026, 0.0035, 8), [0.0128, y + 0.0035, z], [0, PI / 2, 0]); b.add('root', 'steel', trim, K.box(0.0006, 0.0034, 0.0006, 0.0001), [0.0147, y + 0.0035, z], null, { noWear: true }); }); // clamp screws with a slot
    b.add('root', 'steel', lever, K.box(0.0032, 0.0035, 0.018, 0.0006), [-0.0148, y + 0.0030, -0.003]);                  // the quick-release lever
    knurl(b, knob, -0.0148, y + 0.0030, 0.0085, 0.0026, 0.0045, 'x', 6);                                                  // its knurled end
    b.add('root', 'steel', knob, K.cyl(0.0013, 0.0074, 8), [-0.0125, y + 0.0030, -0.011], [0, PI / 2, 0]);               // its pivot pin
    // The tube: main body, flared front hood, flared eyepiece, seams, clamp rings with ears and bolts
    b.add('root', 'paint', body, ring(0.0158, 0.0128, 0.046, 12), [0, cy, 0.0]);                                         // the tube
    b.add('root', 'paint', body, ring(0.0180, 0.0128, 0.012, 12), [0, cy, -0.0245]);                                     // front hood (flared)
    b.add('root', 'steel', trim, ring(0.0188, 0.0170, 0.0030, 12), [0, cy, -0.0320], null, { noWear: true });             // its bright rim
    b.add('root', 'paint', acc, ring(0.0183, 0.0176, 0.0016, 8), [0, cy, -0.0285], null, { noWear: true });              // the green band
    b.add('root', 'paint', body, ring(0.0172, 0.0128, 0.010, 12), [0, cy, 0.0245]);                                      // eyepiece
    b.add('root', 'paint', trim, ring(0.0178, 0.0160, 0.0025, 8), [0, cy, 0.0305], null, { noWear: true });              // eyepiece rim
    for (i = 0; i < 6; i++) { var fa = i / 6 * PI * 2; b.add('root', 'polymer', 'polymer', K.box(0.0011, 0.0011, 0.0058, 0.0001), [Math.cos(fa) * 0.0182, cy + Math.sin(fa) * 0.0182, 0.0165], [0, 0, fa], { noWear: true }); } // focus ring ribs
    b.add('root', 'paint', trim, ring(0.0176, 0.0158, 0.0018, 8), [0, cy, 0.0128], null, { noWear: true });             // seam bands either side of the ribs
    b.add('root', 'paint', trim, ring(0.0176, 0.0158, 0.0018, 8), [0, cy, 0.0202], null, { noWear: true });
    b.add('root', 'paint', trim, ring(0.0163, 0.0157, 0.0014, 8), [0, cy, -0.0175], null, { noWear: true });             // panel seam on the tube
    [-0.0075, 0.0055].forEach(function (z, k) {
      b.add('root', 'paint', trim, ring(0.0172, 0.0156, 0.0065, 12), [0, cy, z]);                                           // the clamp rings
      b.add('root', 'paint', trim, K.box(0.0055, 0.006, 0.0065, 0.0008), [0.0178, cy - 0.0075, z]);                         // clamp ear, right
      b.add('root', 'steel', knob, K.cyl(0.0015, 0.0075, 8), [0.0178, cy - 0.0075, z], [0, PI / 2, 0], { noWear: true });   // clamp bolt
    });
    // Turrets: windage on the right, elevation on top; each on a boss with a knurled cap and a slot
    b.add('root', 'paint', body, K.cyl(0.0068, 0.004, 10), [0.0175, cy, 0.0010], [0, PI / 2, 0]);                        // right boss
    knurl(b, knob, 0.0212, cy, 0.0010, 0.0055, 0.0045, 'x', 6);
    b.add('root', 'steel', trim, K.box(0.0006, 0.0012, 0.0066, 0.0002), [0.0236, cy, 0.0010], null, { noWear: true });   // cap slot
    b.add('root', 'paint', body, K.cyl(0.0068, 0.004, 10), [0, cy + 0.0175, 0.0010], [PI / 2, 0, 0]);                    // top boss
    knurl(b, knob, 0, cy + 0.0212, 0.0010, 0.0055, 0.0045, 'y', 6);
    b.add('root', 'steel', trim, K.box(0.0066, 0.0006, 0.0012, 0.0002), [0, cy + 0.0236, 0.0010], null, { noWear: true });
    // Left side: the coin-slot battery cap and a recessed panel with two screws
    b.add('root', 'paint', body, K.cyl(0.0062, 0.003, 10), [-0.0172, cy, 0.0010], [0, PI / 2, 0]);
    b.add('root', 'steel', knob, K.cyl(0.0052, 0.0018, 10), [-0.0194, cy, 0.0010], [0, PI / 2, 0]);
    b.add('root', 'steel', trim, K.box(0.0006, 0.0008, 0.0092, 0.0002), [-0.0204, cy, 0.0010], null, { noWear: true });
    [-0.011, 0.012].forEach(function (z) { b.add('root', 'steel', knob, K.cyl(0.0011, 0.0016, 6), [-0.0164, cy + 0.0035, z], [0, PI / 2, 0]); });
    // Top front: the lens cap hinge, with a pin and a tab
    b.add('root', 'polymer', 'polymer', K.box(0.007, 0.0035, 0.007, 0.0006), [0, cy + 0.0184, -0.0250]);
    b.add('root', 'steel', knob, K.cyl(0.0012, 0.0085, 6), [0, cy + 0.0206, -0.0262], [0, PI / 2, 0]);
    b.add('root', 'polymer', 'polymer', K.box(0.0045, 0.0012, 0.005, 0.0004), [0, cy + 0.0184, -0.0300], null, { noWear: true });
    // A flat ribbon along the left of the mount to the battery cap
    b.add('root', 'paint', 0x26292c, K.box(0.0008, 0.0052, 0.03, 0.0001), [-0.0118, y + 0.0070, -0.002], null, { noWear: true });
    b.add('root', 'paint', acc, K.box(0.0009, 0.0054, 0.0016, 0.0001), [-0.0119, y + 0.0070, -0.011], null, { noWear: true });
    var g = b.build('gds');
    [-0.0305, 0.0305].forEach(function (z) {
      var lens = new THREE.Mesh(new THREE.CircleGeometry(0.0128, 16), lensMat()); lens.name = 'lens';
      lens.position.set(0, cy, z); if (z > 0) lens.rotation.y = PI; lens.renderOrder = 10; g.add(lens);
    });
    var dot = dotGroup(AC().redDot.dot.size * (d.dotScale || 1), colour(d)); dot.position.set(0, cy, -0.0302); g.add(dot); // behind the front glass, seen down the tube
    g.userData.dot = dot; g.userData.centre = cy;
    return g;
  }
  // GDS option 'rect' (2026-11-22, Laurent's four pictures of a small enclosed rectangular-window reflex sight): a solid hood (flat top, clipped upper corners)
  // round a rounded-rectangle window that is open through, a pane in the front face; a low base with a taller rear block that has a notch and a pale slot
  // (the picture's rear sight); a rounded side plate on the right with a round button and a triangle mark; 
  // a dark emitter hole on the left; rail clamp plate with screws. Window centre = CENTRE.Tube so the aim point is unchanged. CONFIG.attachments.gdsOption: 'rect' | 'tube'.
  function rrPts(cx, cy, hw, hh, rad, n) { // a rounded rectangle outline, counter-clockwise
    var P = [], k, a, cs = [[cx + hw - rad, cy + hh - rad, 0], [cx - hw + rad, cy + hh - rad, PI / 2], [cx - hw + rad, cy - hh + rad, PI], [cx + hw - rad, cy - hh + rad, PI * 1.5]];
    cs.forEach(function (c) { for (k = 0; k <= n; k++) { a = c[2] + k / n * PI / 2; P.push([c[0] + Math.cos(a) * rad, c[1] + Math.sin(a) * rad]); } });
    return P;
  }
  function tubeRect(d, r) {
    var b = K.builder(), Co = C(d), y = r || 0, cy = y + CENTRE.Tube, i;
    var body = Co.body, trim = Co.trim, knob = Co.knob, lever = Co.lever || trim;
    riser(b, y, Co);
    // Base: clamp plate with cross screws, the low base, the taller rear block with its notch and pale slot
    b.add('root', 'paint', trim, K.box(0.030, 0.0035, 0.048, 0.0010), [0, y + 0.00175, 0.005]);
    [-0.012, 0.016].forEach(function (z) { b.add('root', 'steel', knob, K.cyl(0.0026, 0.0035, 8), [0.0158, y + 0.0035, z], [0, PI / 2, 0]); b.add('root', 'steel', trim, K.box(0.0006, 0.0034, 0.0006, 0.0001), [0.0177, y + 0.0035, z], null, { noWear: true }); });
    b.add('root', 'paint', body, K.box(0.034, 0.0075, 0.042, 0.0015), [0, y + 0.0073, -0.001]);                                           // the low base
    b.add('root', 'paint', body, K.box(0.036, 0.0075, 0.016, 0.0018), [0, y + 0.0113, 0.021]);                                            // rear block
    b.add('root', 'polymer', 0xd9dedb, K.box(0.0028, 0.0075, 0.0008, 0.0003), [0, y + 0.0105, 0.0292], null, { noWear: true });            // the pale slot
    b.add('root', 'paint', trim, K.box(0.0366, 0.0010, 0.0166, 0.0002), [0, y + 0.0076, 0.021], null, { noWear: true });                 // seam under the rear block
    // The hood: outline with clipped upper corners, rounded-rectangle window cut through, extruded along z
    var oy = 0.0065, ty = 0.0435, hw = 0.0195, ch = 0.0055, out = [[-hw, oy], [hw, oy], [hw, ty - ch], [hw - ch, ty], [-hw + ch, ty], [-hw, ty - ch]].map(function (p) { return [p[0], y + p[1]]; });
    var hole = rrPts(0, CENTRE.Tube, 0.0148, 0.0110, 0.0045, 4).map(function (p) { return [p[0], y + p[1]]; });
    b.add('root', 'paint', body, frameGeo(out, hole, 0.018), [0, 0, -0.001]);
    b.add('root', 'paint', trim, frameGeo(out.map(function (p) { return [p[0] * 1.02, y + (p[1] - y) * 1.0]; }), rrPts(0, CENTRE.Tube, 0.0156, 0.0118, 0.005, 4).map(function (p) { return [p[0], y + p[1]]; }), 0.0022), [0, 0, 0.0085], null, { noWear: true }); // rear lip
    [[-0.0135, ty - 0.0035], [0.0135, ty - 0.0035]].forEach(function (p) { b.add('root', 'steel', knob, K.cyl(0.0014, 0.002, 6), [p[0], y + p[1], 0.0089], [PI / 2, 0, 0]); }); // rear screws
    // Right: a rounded plate with a round button and a triangle mark
    b.add('root', 'paint', trim, K.box(0.0016, 0.0185, 0.0135, 0.0005), [0.0202, cy + 0.0005, -0.0025]);
    b.add('root', 'polymer', 0x1a1c1e, K.cyl(0.0046, 0.0026, 14), [0.0217, cy + 0.0005, -0.0025], [0, PI / 2, 0]);
    // Left: a dark emitter hole, and a slim rim round it
    b.add('root', 'steel', trim, K.cyl(0.0040, 0.0012, 12), [-0.0188, y + 0.0105, 0.004], [0, PI / 2, 0], { noWear: true });
    b.add('root', 'paint', 0x0c0d0e, K.cyl(0.0027, 0.0013, 12), [-0.0192, y + 0.0105, 0.004], [0, PI / 2, 0], { noWear: true });
    // Front: two grip ribs on the base sides
    for (i = 0; i < 2; i++) b.add('root', 'paint', trim, K.box(0.0356, 0.0008, 0.0014, 0.0001), [0, y + 0.0073, -0.0145 - i * 0.0035], null, { noWear: true });
    var g = b.build('gds');
    var tri = new THREE.Shape(); tri.moveTo(-0.0022, -0.002); tri.lineTo(0.0022, -0.002); tri.lineTo(0, 0.0024); tri.lineTo(-0.0022, -0.002);
    var tm = new THREE.Mesh(new THREE.ShapeGeometry(tri), new THREE.MeshLambertMaterial({ color: 0x3a3e42, side: THREE.DoubleSide })); tm.rotation.y = PI / 2; tm.position.set(0.0232, cy + 0.0005, -0.0025); tm.name = 'gdsMark'; g.add(tm);
    var sh = new THREE.Shape(); rrPts(0, 0, 0.0148, 0.0110, 0.0045, 4).forEach(function (p, k) { if (k) sh.lineTo(p[0], p[1]); else sh.moveTo(p[0], p[1]); });
    var lens = new THREE.Mesh(new THREE.ShapeGeometry(sh), lensMat()); lens.name = 'lens'; lens.material.side = THREE.DoubleSide; lens.position.set(0, cy, -0.0105); lens.renderOrder = 10; g.add(lens);
    var dot = dotGroup(AC().redDot.dot.size * (d.dotScale || 1), colour(d)); dot.position.set(0, cy, -0.0102); g.add(dot);
    g.userData.dot = dot; g.userData.centre = cy;
    return g;
  }
  function tube(d, r) { return (AC().gdsOption || 'rect') === 'tube' ? tubeRound(d, r) : tubeRect(d, r); }

  // Longsight (Laurent 2026-11-21: a long thin scope, like a Vudu): a slim tube on two ring mounts, a wide objective bell in front, a ribbed eyepiece behind,
  // a turret on top and a side knob. Aimed, the model is hidden (userData.hideAimed) and Look draws a big zoomed circle with a reticle instead.
  function scope(d, r) {
    if (d.look === 'lowlight') return lowlightScope(d, r); // 2026-11-29: its own housing (Laurent's picture)
    var b = K.builder(), Co = C(d), y = r || 0, cy = y + CENTRE.Scope, i;
    riser(b, y, Co);
    b.add('root', 'paint', Co.mount, K.box(0.024, 0.008, 0.11, 0.0015), [0, y + 0.004, 0.0]);                      // the mount rail
    [-0.035, 0.035].forEach(function (z) {                                                                           // two ring mounts
      b.add('root', 'paint', Co.mount, K.box(0.014, 0.012, 0.016, 0.001), [0, y + 0.014, z]);
      b.add('root', 'paint', Co.mount, ring(0.0185, 0.0152, 0.016), [0, cy, z]);
    });
    b.add('root', 'paint', Co.body, ring(0.0152, 0.0125, 0.15), [0, cy, 0.0]);                                     // the long slim tube
    b.add('root', 'paint', Co.body, ring(0.0215, 0.0125, 0.045), [0, cy, -0.0975]);                                // the wide objective bell
    b.add('root', 'steel', Co.trim, ring(0.0222, 0.0205, 0.004), [0, cy, -0.118]);                                 // its rim
    b.add('root', 'paint', Co.body, ring(0.0205, 0.0125, 0.03), [0, cy, 0.09]);                                    // the eyepiece
    for (i = 0; i < 6; i++) b.add('root', 'polymer', 'polymer', ring(0.0212, 0.0198, 0.003), [0, cy, 0.079 + i * 0.005], null, { noWear: true }); // its grip ribs
    b.add('root', 'paint', Co.body, K.cyl(0.0105, 0.012, 12), [0, cy + 0.0215, -0.012]);                           // the elevation turret
    b.add('root', 'steel', Co.knob, K.cyl(0.0112, 0.004, 12), [0, cy + 0.029, -0.012], [PI / 2, 0, 0]);
    b.add('root', 'steel', Co.knob, K.cyl(0.0085, 0.01, 10), [0.0235, cy, -0.012], [0, PI / 2, 0]);                // the side knob
    b.add('root', 'paint', Co.accent, K.box(0.004, 0.0015, 0.03, 0.0004), [0, cy + 0.0172, 0.04], null, { noWear: true }); // an index stripe
    var g = b.build('longsight');
    [[-0.12, 0.0205], [0.105, 0.0125]].forEach(function (zr) {
      var lens = new THREE.Mesh(new THREE.CircleGeometry(zr[1], 16), lensMat(0x9fb8a8, 0.1)); lens.name = 'lens';
      lens.position.set(0, cy, zr[0]); if (zr[0] > 0) lens.rotation.y = PI; lens.renderOrder = 10; g.add(lens);
    });
    g.userData.centre = cy; g.userData.hideAimed = true; g.userData.scope = true;
    return g;
  }
  // 2026-11-29 (Laurent's picture of a boxy electronic rifle sight): the Lowlight Scope. A long dark housing with a hood that overhangs the front round a
  // big ringed lens (cyan-tinted glass), a ribbed lower band on both sides, + and - buttons under the lens, a knurled wheel under the front, a sheet-metal
  // cradle with side plates and screws on the rail, a blank pale label plate on the right (no lettering), a top button, an oval slot, a rubber eyepiece,
  // a braided cable out of a grommet on the right running back down to the gun, a small green power light. Window middle at CENTRE.Scope (cy) [CLAUDE: sizes]
  function lowlightScope(d, r) {
    var b = K.builder(), Co = C(d), y = r || 0, cy = y + CENTRE.Scope, i;
    var W = 0.036, H = 0.034, zf = -0.064, zr = 0.054, L = zr - zf, zc = (zf + zr) / 2, hy = cy + 0.003; // the housing: front, rear, middle; its middle height
    riser(b, y, Co);
    // The cradle: a rail clamp, two sheet-metal side plates up to the housing, cross bars, screws, a locking lever at the front
    b.add('root', 'steel', Co.mount, K.box(0.03, 0.007, 0.1, 0.0012), [0, y + 0.0035, -0.004]);
    [1, -1].forEach(function (sx) {
      b.add('root', 'steel', Co.mount, K.box(0.0022, 0.016, 0.07, 0.0005), [sx * 0.0158, y + 0.013, -0.004]);
      b.add('root', 'steel', Co.mount, K.box(0.0022, 0.006, 0.02, 0.0005), [sx * 0.0158, y + 0.018, -0.052]); // its front tab
      [-0.03, 0.0, 0.024].forEach(function (z) { b.add('root', 'steel', Co.trim, K.cyl(0.0021, 0.0012, 6), [sx * 0.0172, y + 0.012, z], [0, PI / 2, 0]); });
    });
    [-0.036, 0.028].forEach(function (z) { b.add('root', 'steel', Co.mount, K.box(0.03, 0.004, 0.008, 0.0006), [0, y + 0.02, z]); });
    b.add('root', 'steel', Co.trim, K.box(0.006, 0.004, 0.028, 0.0008), [0.019, y + 0.006, 0.03]);                     // the lock lever
    b.add('root', 'steel', Co.trim, K.cyl(0.0035, 0.003, 8), [0.0205, y + 0.006, 0.042], [0, PI / 2, 0]);
    knurl(b, Co.trim, 0, y + 0.012, -0.04, 0.0105, 0.005, 'y', 14);                                                     // the knurled wheel under the front
    // The housing: the box, the hood plate over it that runs past the front, its cheeks round the lens
    b.add('root', 'plastic', Co.body, K.box(W, H, L, 0.004), [0, hy, zc], null, { noWear: true });
    b.add('root', 'plastic', Co.body, K.box(W + 0.003, 0.006, L + 0.016, 0.0025), [0, hy + H / 2 + 0.002, zc - 0.007], null, { noWear: true });
    [1, -1].forEach(function (sx) { b.add('root', 'plastic', Co.body, K.profile([[0, 0], [-0.016, 0.004], [-0.016, 0.022], [0, 0.022]], 0.0028, 0.0004), [sx * (W / 2 + 0.0002), hy - 0.002, zf + 0.0005], null, { noWear: true }); });
    // The ribbed band low on both sides, a groove over it
    [1, -1].forEach(function (sx) {
      for (i = 0; i < 14; i++) b.add('root', 'paint', Co.trim, K.box(0.0012, 0.011, 0.0018, 0.0002), [sx * (W / 2 + 0.0005), hy - 0.01, zf + 0.012 + i * 0.0036], null, { noWear: true });
      b.add('root', 'paint', Co.groove || Co.mount, K.box(0.0008, 0.0012, L - 0.01, 0.0002), [sx * (W / 2 + 0.0003), hy - 0.0025, zc], null, { noWear: true });
    });
    // The lens: a bezel ring, an inner ring, a deep barrel; + and - buttons under it on the front face
    b.add('root', 'steel', Co.trim, ring(0.0142, 0.0108, 0.01, 18), [0, cy + 0.001, zf - 0.004]);
    b.add('root', 'steel', Co.knob, ring(0.0112, 0.0085, 0.006, 18), [0, cy + 0.001, zf - 0.006]);
    for (i = 0; i < 12; i++) { var a = i / 12 * PI * 2; b.add('root', 'steel', Co.knob, K.box(0.0014, 0.0014, 0.009, 0.0002), [Math.cos(a) * 0.0145, cy + 0.001 + Math.sin(a) * 0.0145, zf - 0.004], null, { noWear: true }); } // grip ridges on the bezel
    [[-0.0135, 1], [0.0135, 0]].forEach(function (bt) {
      b.add('root', 'polymer', Co.mount, K.cyl(0.0034, 0.0025, 10), [bt[0], hy - 0.0135, zf - 0.0012]);
      b.add('root', 'paint', Co.label, K.box(0.003, 0.0006, 0.0004, 0.0001), [bt[0], hy - 0.0135, zf - 0.0026], null, { noWear: true });              // the - bar
      if (bt[1]) b.add('root', 'paint', Co.label, K.box(0.0006, 0.003, 0.0004, 0.0001), [bt[0], hy - 0.0135, zf - 0.0026], null, { noWear: true }); // the + bar
    });
    // The rear: the eyepiece, a top button, an oval slot on each side
    b.add('root', 'polymer', 'polymer', ring(0.0128, 0.0095, 0.012, 14), [0, cy + 0.001, zr + 0.006]);
    b.add('root', 'paint', Co.trim, K.box(0.008, 0.0025, 0.006, 0.0005), [0.004, hy + H / 2 + 0.0055, -0.016]);
    [1, -1].forEach(function (sx) { b.add('root', 'paint', Co.groove || Co.mount, K.box(0.0008, 0.004, 0.011, 0.0018), [sx * (W / 2 + 0.0003), hy + 0.008, zr - 0.009], null, { noWear: true }); });
    // The label plate on the right, blank: a pale plate, a dark border, a dot and lines where text would be
    b.add('root', 'paint', Co.label, K.box(0.0005, 0.016, 0.03, 0.0002), [W / 2 + 0.0004, hy + 0.003, zr - 0.03], null, { noWear: true });
    b.add('root', 'paint', Co.mount, K.cyl(0.0012, 0.0004, 8), [W / 2 + 0.0008, hy + 0.0075, zr - 0.042], [0, PI / 2, 0], { noWear: true });
    [0.0075, 0.002, -0.001, -0.004].forEach(function (dy, k) { b.add('root', 'paint', Co.mount, K.box(0.0003, k ? 0.0007 : 0.0022, k ? 0.022 : 0.016, 0.0001), [W / 2 + 0.0008, hy + 0.003 + dy, zr - 0.029 + (k ? 0 : 0.003)], null, { noWear: true }); });
    // The cable: a grommet low on the right, a braided cable that bends down and back along the gun
    b.add('root', 'polymer', 'polymer', K.cyl(0.0042, 0.007, 10), [W / 2 + 0.003, hy - 0.006, -0.012], [0, PI / 2, 0]);
    var curve = new THREE.CatmullRomCurve3([new THREE.Vector3(W / 2 + 0.006, hy - 0.006, -0.012), new THREE.Vector3(W / 2 + 0.012, hy - 0.01, -0.004),
      new THREE.Vector3(W / 2 + 0.012, y + 0.002, 0.016), new THREE.Vector3(W / 2 + 0.008, y - 0.004, 0.05), new THREE.Vector3(W / 2 + 0.006, y - 0.006, 0.09)]);
    var cab = new THREE.TubeGeometry(curve, 24, 0.0026, 6, false).toNonIndexed(); cab.userData.round = true;
    b.add('root', 'polymer', Co.cable, cab, [0, 0, 0]);
    var g = b.build('lowlight');
    var deep = new THREE.Mesh(new THREE.CircleGeometry(0.0088, 18), new THREE.MeshBasicMaterial({ color: 0x06090a })); deep.position.set(0, cy + 0.001, zf - 0.0032); deep.rotation.y = PI; g.add(deep); // the dark inside behind the glass
    var iris = new THREE.Mesh(new THREE.RingGeometry(0.0034, 0.0056, 18), new THREE.MeshBasicMaterial({ color: Co.lens || 0x2f8a92, transparent: true, opacity: 0.55 })); iris.position.set(0, cy + 0.001, zf - 0.0036); iris.rotation.y = PI; g.add(iris); // a cyan ring deep in the lens
    var glass = new THREE.Mesh(new THREE.CircleGeometry(0.0086, 18), lensMat(Co.lens || 0x2f7f86, 0.45)); glass.name = 'lens'; glass.position.set(0, cy + 0.001, zf - 0.0072); glass.rotation.y = PI; glass.renderOrder = 10; g.add(glass);
    var rear = new THREE.Mesh(new THREE.CircleGeometry(0.0095, 16), lensMat(0x9fb8a8, 0.1)); rear.name = 'lens'; rear.position.set(0, cy + 0.001, zr + 0.0115); rear.rotation.y = PI; rear.renderOrder = 10; g.add(rear);
    if (Co.glow) litBox(g, Co.glow, 0.0006, 0.0025, 0.004, -(W / 2 + 0.0004), hy + 0.008, zr - 0.016, 'powerLight');
    g.userData.centre = cy; g.userData.hideAimed = true; g.userData.scope = true;
    return g;
  }
  // Apex Sight. 2026-11-21 (Laurent: "doesn't feel sci-fi enough", his reference picture of a sci-fi reflex sight): a thick angular hood (wide
  // top with clipped corners, sides narrowing to the base) round a big round orange-tinted window, a second thinner frame layered on its rear face,
  // corner screws; on the rear face under the window a recessed mode panel (dial, three mode marks, the chosen one lit blue) and a yellow warning
  // triangle; in front a rail clamp block with a sliding lock and a bright rail-release lever on the right; at the front an emitter module with a
  // ringed aperture, a knurled power knob and a yellow label; on the left a yellow connector tab with a flat ribbon cable along the base. No
  // lettering or brand. The blue dot floats in the window as before (you must see out of it). Colours: CONFIG.attachments.looks.apex [CLAUDE: the details].
  function hoodGeo(sc, depth) { // the hood's outline across x / y (base at y 0), with the round window cut out; extruded along z, centred
    var P = [[-0.016, 0.003], [0.016, 0.003], [0.02, 0.012], [0.0255, 0.036], [0.0255, 0.047], [0.02, 0.053], [-0.02, 0.053], [-0.0255, 0.047], [-0.0255, 0.036], [-0.02, 0.012]];
    var cyc = 0.03, sh = new THREE.Shape(), hole = new THREE.Path(), n = 20, i;
    P.forEach(function (p, k) { var x = p[0] * sc, y = cyc + (p[1] - cyc) * sc; if (k) sh.lineTo(x, y); else sh.moveTo(x, y); });
    for (i = 0; i <= n; i++) { var a = -i / n * PI * 2, r = 0.0165; if (i) hole.lineTo(Math.cos(a) * r, cyc + Math.sin(a) * r); else hole.moveTo(r, cyc); }
    sh.holes.push(hole);
    var g = new THREE.ExtrudeGeometry(sh, { depth: depth, bevelEnabled: false, curveSegments: 1 });
    g.translate(0, 0, -depth / 2); if (g.index) g = g.toNonIndexed();
    return g;
  }
  function holoA(d, r) {
    var b = K.builder(), Co = C(d), y = r || 0, cy = y + CENTRE.Holo, i;
    var body = Co.body, trim = Co.trim || 'steel', knob = Co.knob || trim, acc = Co.accent || 'accent', lever = Co.lever || 'steel';
    riser(b, y, Co);
    // Base: the rail clamp plate under it all
    b.add('root', 'paint', trim, K.box(0.03, 0.005, 0.066, 0.0012), [0, y + 0.0025, -0.012]);
    // The hood and its layered rear frame, corner screws
    b.add('root', 'paint', body, hoodGeo(1, 0.012), [0, y, 0.012]);
    b.add('root', 'paint', trim, hoodGeo(1.05, 0.003), [0, y - 0.0015, 0.0195], null, { noWear: true });
    [[-0.0205, 0.048], [0.0205, 0.048], [-0.0175, 0.012], [0.0175, 0.012]].forEach(function (p) { b.add('root', 'steel', knob, K.cyl(0.0012, 0.002, 6), [p[0], y + p[1], 0.0215]); });
    b.add('root', 'paint', 0x15171a, ring(0.0185, 0.0163, 0.004, 24), [0, cy, 0.004], null, { noWear: true }); // the window's inner rim (a ring: the window stays clear)
    // Mode panel under the window (rear face): a dark recess, the dial, three marks
    b.add('root', 'paint', 0x15171a, K.box(0.021, 0.0075, 0.0015, 0.0005), [0, y + 0.0078, 0.0216], null, { noWear: true });
    b.add('root', 'steel', knob, K.cyl(0.0028, 0.0022, 10), [-0.005, y + 0.0078, 0.0222]);
    b.add('root', 'steel', trim, K.box(0.0034, 0.0007, 0.0008, 0.0001), [-0.005, y + 0.0078, 0.0234], null, { noWear: true }); // the dial's grip bar
    for (i = 1; i < 3; i++) b.add('root', 'paint', 0xb8bcc0, K.box(0.0012, 0.0012, 0.0006, 0.0001), [0.0004 + i * 0.0036, y + 0.0078, 0.0226], null, { noWear: true });
    // Rail clamp block in front of the hood: a sliding lock on top, two screws
    b.add('root', 'paint', body, K.box(0.027, 0.008, 0.026, 0.0015), [0, y + 0.009, -0.007]); // kept below the window's bottom edge so it never blocks the view
    b.add('root', 'steel', knob, K.box(0.008, 0.0025, 0.012, 0.0006), [0.008, y + 0.0138, -0.006]);
    for (i = 0; i < 3; i++) b.add('root', 'steel', trim, K.box(0.0085, 0.0008, 0.0012, 0.0001), [0.008, y + 0.0154, -0.0105 + i * 0.0035], null, { noWear: true }); // its grip ribs
    [[-0.008, -0.014], [-0.008, 0.0]].forEach(function (p) { b.add('root', 'steel', knob, K.cyl(0.0013, 0.0015, 6), [p[0], y + 0.0133, p[1]], [PI / 2, 0, 0]); });
    // Rail-release lever on the right: a bright bent arm with its spring
    b.add('root', 'steel', lever, K.box(0.0032, 0.004, 0.02, 0.0006), [0.0155, y + 0.0055, -0.012], [0, -0.35, 0]);
    b.add('root', 'steel', lever, K.box(0.006, 0.003, 0.004, 0.0006), [0.0205, y + 0.0055, -0.0215]);
    b.add('root', 'steel', knob, K.cyl(0.0018, 0.008, 8), [0.0148, y + 0.0055, -0.002]);
    // Emitter module at the front: chamfered block, ringed aperture and power knob on its face, a yellow label on top
    var fz = -0.034;
    b.add('root', 'paint', body, K.box(0.03, 0.011, 0.022, 0.0025), [0, y + 0.0105, fz]);
    b.add('root', 'paint', trim, K.box(0.031, 0.003, 0.016, 0.0008), [0, y + 0.0045, fz], null, { noWear: true });              // its foot
    b.add('root', 'steel', 0xd8dadc, K.cyl(0.0048, 0.002, 16), [0.005, y + 0.0105, fz - 0.0115]);                               // the aperture ring
    b.add('root', 'paint', 0x0c0d0e, K.cyl(0.0022, 0.0022, 12), [0.005, y + 0.0105, fz - 0.0122], null, { noWear: true });     // its dark eye
    b.add('root', 'polymer', 0x1a1c1e, K.cyl(0.0032, 0.0035, 10), [-0.0075, y + 0.0105, fz - 0.012]);                           // power knob
    for (i = 0; i < 8; i++) { var ka = i / 8 * PI * 2; b.add('root', 'polymer', 0x2a2d30, K.box(0.0009, 0.0009, 0.0034, 0.0001), [-0.0075 + Math.cos(ka) * 0.0033, y + 0.0105 + Math.sin(ka) * 0.0033, fz - 0.012], null, { noWear: true }); }
    b.add('root', 'paint', acc, K.box(0.009, 0.0006, 0.004, 0.0001), [-0.007, y + 0.0163, fz - 0.006], null, { noWear: true }); // yellow label
    // Left side: the yellow connector tab and a flat ribbon cable along the base to the module
    b.add('root', 'paint', acc, K.box(0.0045, 0.006, 0.008, 0.0008), [-0.0175, y + 0.009, 0.009]);
    b.add('root', 'paint', 0x26292c, K.box(0.0008, 0.005, 0.034, 0.0001), [-0.0154, y + 0.0055, -0.012], null, { noWear: true });
    b.add('root', 'paint', acc, K.box(0.0009, 0.0052, 0.0016, 0.0001), [-0.0154, y + 0.0055, -0.024], null, { noWear: true });  // a stripe on the ribbon
    var g = b.build('apex');
    // Warning triangle on the rear face (lower left) and the lit mode mark (unlit materials)
    var tri = new THREE.Shape(); tri.moveTo(-0.003, 0); tri.lineTo(0.003, 0); tri.lineTo(0, 0.0052); tri.lineTo(-0.003, 0);
    var tm = new THREE.Mesh(new THREE.ShapeGeometry(tri), new THREE.MeshLambertMaterial({ color: new THREE.Color(AC().looks.apex.warn || 0xe0b020) }));
    tm.position.set(-0.0145, y + 0.016, 0.0212); tm.name = 'apexWarn'; g.add(tm);
    var lit = new THREE.Mesh(new THREE.BoxGeometry(0.0013, 0.0013, 0.0006), new THREE.MeshBasicMaterial({ color: AC().dots.blue })); lit.position.set(0.0004, y + 0.0078, 0.0227); lit.name = 'apexMode'; g.add(lit);
    var lens = (AC().looks.apex.lens) || [0xff8a2a, 0.12];
    var glass = new THREE.Mesh(new THREE.CircleGeometry(0.0168, 28), lensMat(lens[0], lens[1])); glass.name = 'lens';
    glass.position.set(0, cy, 0.012); glass.renderOrder = 10; g.add(glass);                                        // the orange-tinted window
    var dot = dotGroup(AC().redDot.dot.size * 1.15, colour(d)); dot.position.set(0, cy, 0.0125); g.add(dot);
    g.userData.dot = dot; g.userData.centre = cy;
    return g;
  }

  // The Apex Sight's version: CONFIG.attachments.apexOption ('A', 'B' or 'C'; the tool page tools/apex-options.html shows all three)
  function holo(d, r) { var o = AC().apexOption || 'A'; return o === 'B' ? holoB(d, r) : o === 'C' ? holoC(d, r) : holoA(d, r); }
  // A frame across x / y (base at y 0) with a hole cut out, extruded along z and centred. pts, hole: [[x, y], ..] (the hole is wound the other way here)
  function frameGeo(pts, hole, depth) {
    var sh = new THREE.Shape(), hp = new THREE.Path();
    pts.forEach(function (p, k) { if (k) sh.lineTo(p[0], p[1]); else sh.moveTo(p[0], p[1]); });
    hole.slice().reverse().forEach(function (p, k) { if (k) hp.lineTo(p[0], p[1]); else hp.moveTo(p[0], p[1]); });
    sh.holes.push(hp);
    var g = new THREE.ExtrudeGeometry(sh, { depth: depth, bevelEnabled: false, curveSegments: 1 });
    g.translate(0, 0, -depth / 2); if (g.index) g = g.toNonIndexed();
    return g;
  }
  function octo(cx, cy, hw, hh, ch) { return [[cx - hw + ch, cy - hh], [cx + hw - ch, cy - hh], [cx + hw, cy - hh + ch], [cx + hw, cy + hh - ch], [cx + hw - ch, cy + hh], [cx - hw + ch, cy + hh], [cx - hw, cy + hh - ch], [cx - hw, cy - hh + ch]]; }
  function knurl(b, colour, x, y, z, rad, len, axis, n) { // a knurled knob: a cylinder ringed with small ridges; axis 'x', 'y' or 'z'
    var rot = axis === 'x' ? [0, PI / 2, 0] : axis === 'y' ? [PI / 2, 0, 0] : null;
    b.add('root', 'polymer', colour, K.cyl(rad, len, 16), [x, y, z], rot);
    for (var i = 0; i < (n || 12); i++) {
      var a = i / (n || 12) * PI * 2, c = Math.cos(a) * rad, s2 = Math.sin(a) * rad, p, rr;
      if (axis === 'x') { p = [x, y + c, z + s2]; rr = [a, 0, 0]; } else if (axis === 'y') { p = [x + c, y, z + s2]; rr = [0, -a, 0]; } else { p = [x + c, y + s2, z]; rr = [0, 0, a]; }
      b.add('root', 'polymer', colour, axis === 'x' ? K.box(len * 0.9, 0.0009, 0.0009, 0.0001) : axis === 'y' ? K.box(0.0009, len * 0.9, 0.0009, 0.0001) : K.box(0.0009, 0.0009, len * 0.9, 0.0001), p, rr, { noWear: true });
    }
  }
  function litBox(g, colour, w, h, dd, x, y, z, name) { var m = new THREE.Mesh(new THREE.BoxGeometry(w, h, dd), new THREE.MeshBasicMaterial({ color: colour })); m.position.set(x, y, z); m.name = name; g.add(m); return m; }
  function apexLens(g, Co, geo, x, y, z, def) {
    var L = Co.lens || def, gl = new THREE.Mesh(geo, lensMat(L[0], L[1])); gl.material.side = THREE.DoubleSide; gl.name = 'lens'; gl.position.set(x, y, z); gl.renderOrder = 10; g.add(gl); return gl;
  }

  // Apex B (2026-11-21, Laurent's second reference: a long armoured box sight). The window housing at the rear: a deep box with clipped top corners
  // round a tall eight-sided window tunnel, orange-tinted glass at its front; on its rear face a lit blue readout screen, + and - buttons, two flat
  // buttons, a small knob; a big knurled knob on the right. In front a long battery block with a lit cyan ring dial on top, a knurled side knob
  // with a cyan mark, a round push button, cut panel lines and slashes; two quick-detach levers with knurled ends and lock blocks on the left of the
  // base. The front block stays under the window's bottom edge so the view is clear (the reference's block is taller). No lettering.
  function holoB(d, r) {
    var b = K.builder(), Co = C({ look: 'apexB', slot: 'sight' }), y = r || 0, cy = y + CENTRE.Holo, i;
    var body = Co.body, trim = Co.trim, knob = Co.knob;
    riser(b, y, Co);
    b.add('root', 'steel', trim, K.box(0.028, 0.005, 0.09, 0.0012), [0, y + 0.0025, -0.025]);                                  // the base rail clamp
    // Window housing (rear): outer outline with clipped top corners, eight-sided tunnel
    var out = [[-0.02, 0.004], [0.02, 0.004], [0.02, 0.043], [0.013, 0.051], [-0.013, 0.051], [-0.02, 0.043]].map(function (p) { return [p[0], y + p[1]]; });
    b.add('root', 'steel', body, frameGeo(out, octo(0, cy, 0.0135, 0.0165, 0.005), 0.032), [0, 0, 0.004]);
    b.add('root', 'steel', trim, frameGeo(out.map(function (p) { return [p[0] * 1.04, y + (p[1] - y) * 1.0]; }), octo(0, cy, 0.0145, 0.0175, 0.0055), 0.002), [0, 0, 0.0205], null, { noWear: true }); // rear lip
    for (i = 0; i < 3; i++) b.add('root', 'steel', trim, K.box(0.0006, 0.0018, 0.008, 0.0002), [0.0203, y + 0.04 - i * 0.0028, -0.004], [0.5, 0, 0], { noWear: true }); // slashes on the right
    // Rear face under the window: buttons and a small knob (the screen is lit, below)
    [-1, 1].forEach(function (s2, k) { b.add('root', 'polymer', knob, K.box(0.0045, 0.0028, 0.0016, 0.0004), [0.0145, y + 0.0098 + k * 0.0034, 0.0212]); });
    b.add('root', 'paint', 0xd0d3d6, K.box(0.0026, 0.0005, 0.0004, 0.0001), [0.0145, y + 0.0098, 0.0221], null, { noWear: true });   // the - mark
    b.add('root', 'paint', 0xd0d3d6, K.box(0.0026, 0.0005, 0.0004, 0.0001), [0.0145, y + 0.0132, 0.0221], null, { noWear: true });   // the + mark
    b.add('root', 'paint', 0xd0d3d6, K.box(0.0005, 0.0026, 0.0004, 0.0001), [0.0145, y + 0.0132, 0.0221], null, { noWear: true });
    [-0.008, -0.0015].forEach(function (x) { b.add('root', 'polymer', knob, K.box(0.0055, 0.0026, 0.0016, 0.0005), [x, y + 0.0068, 0.0212]); });
    knurl(b, knob, -0.0145, y + 0.0128, 0.022, 0.0028, 0.004, 'z', 10);
    knurl(b, knob, 0.0225, y + 0.012, 0.012, 0.0075, 0.005, 'x', 16);                                                          // big right knob
    // Front battery block (under the window line)
    var fz0 = -0.012, fz1 = -0.07, fm = (fz0 + fz1) / 2;
    b.add('root', 'steel', body, K.box(0.03, 0.0095, fz0 - fz1, 0.0018), [0, y + 0.0092, fm]);
    b.add('root', 'steel', trim, K.box(0.0305, 0.0016, 0.004, 0.0003), [0, y + 0.0102, -0.04], null, { noWear: true });          // a panel seam
    b.add('root', 'steel', trim, K.box(0.0305, 0.009, 0.0012, 0.0003), [0, y + 0.0102, -0.025], null, { noWear: true });
    for (i = 0; i < 2; i++) b.add('root', 'steel', trim, K.box(0.0006, 0.0018, 0.008, 0.0002), [-0.0153, y + 0.011 - i * 0.003, -0.058], [0.5, 0, 0], { noWear: true }); // slashes, left
    knurl(b, knob, -0.0172, y + 0.0095, -0.05, 0.0058, 0.0035, 'x', 16);                                                        // the ringed dial, on the left side (on top it showed in the window)
    knurl(b, knob, 0.0168, y + 0.0105, -0.03, 0.0048, 0.0035, 'x', 12);                                                         // side knob
    b.add('root', 'polymer', knob, K.cyl(0.0034, 0.003, 14), [0.0162, y + 0.009, -0.018], [0, PI / 2, 0]);                      // round push button
    b.add('root', 'steel', trim, K.cyl(0.0041, 0.0015, 14), [0.0153, y + 0.009, -0.018], [0, PI / 2, 0]);
    // Quick-detach levers on the left of the base
    [-0.004, -0.056].forEach(function (z) {
      b.add('root', 'steel', trim, K.box(0.004, 0.004, 0.016, 0.0006), [-0.0158, y + 0.002, z]);
      knurl(b, Co.lever || knob, -0.0158, y + 0.002, z + 0.009, 0.003, 0.006, 'x', 10);
      b.add('root', 'steel', Co.lever || trim, K.box(0.006, 0.0035, 0.008, 0.0006), [-0.014, y + 0.002, z - 0.011]);           // the lock block
    });
    var g = b.build('apexB');
    // Lights: cyan ring on the top dial and the side knob's mark, the blue readout screen
    var ring2 = new THREE.Mesh(new THREE.TorusGeometry(0.0058, 0.0007, 6, 24), new THREE.MeshBasicMaterial({ color: Co.glow })); ring2.rotation.y = PI / 2; ring2.position.set(-0.0192, y + 0.0095, -0.05); ring2.name = 'apexDialRing'; g.add(ring2);
    litBox(g, Co.glow, 0.0012, 0.0032, 0.0016, 0.0188, y + 0.0118, -0.03, 'apexKnobMark');
    litBox(g, Co.screen, 0.0155, 0.0052, 0.0006, -0.0005, y + 0.0118, 0.0212, 'apexScreen');
    litBox(g, Co.screenLine, 0.0155, 0.0006, 0.0007, -0.0005, y + 0.0088, 0.0212, 'apexScreenLine');
    litBox(g, 0xe8f0ff, 0.0005, 0.0036, 0.0007, 0.003, y + 0.0118, 0.0213, 'apexScreenBar');
    for (i = 0; i < 3; i++) litBox(g, 0xe8f0ff, 0.0018, 0.0012, 0.0007, -0.0065 + i * 0.0024, y + 0.0118, 0.0213, 'apexScreenCell' + i);
    apexLens(g, Co, new THREE.ShapeGeometry((function () { var sh = new THREE.Shape(); octo(0, 0, 0.0135, 0.0165, 0.005).forEach(function (p, k) { if (k) sh.lineTo(p[0], p[1]); else sh.moveTo(p[0], p[1]); }); return sh; })()), 0, cy, -0.0105, [0xff6a20, 0.14]);
    var dot = dotGroup(AC().redDot.dot.size * 1.15, colour(d)); dot.position.set(0, cy, -0.0103); g.add(dot);
    g.userData.dot = dot; g.userData.centre = cy;
    return g;
  }

  // Apex C (2026-11-21, Laurent's third reference: a holographic sight with a wide curved glass). The glass is a curved panel at the front (its ends
  // bend back toward the eye) in a dark tray: a curved ledge under it, posts at both ends, a thin rim on top; a slab joins it to the base. Behind it, low
  // under the window line, the emitter body: a vent grille next to the glass, a top box with a screw and a button and a yellow warning triangle, a
  // big knurled range dial on the right with a lit mark, an orange flex ribbon and a yellow label, a port on the rear face; on the left a lock
  // knob and a rail-release lever with a brass screw. No lettering.
  function holoC(d, r) {
    var b = K.builder(), Co = C({ look: 'apexC', slot: 'sight' }), y = r || 0, cy = y + CENTRE.Holo, i;
    var body = Co.body, trim = Co.trim, knob = Co.knob, acc = Co.accent;
    riser(b, y, Co);
    b.add('root', 'paint', trim, K.box(0.026, 0.005, 0.062, 0.0012), [0, y + 0.0025, -0.011]);                                  // base clamp
    // The curved tray round the glass: arc of radius RA about a point behind the glass (toward the eye)
    var RA = 0.036, zc = 0.006, half = 0.85, N = 9, gh = 0.032, by = cy - gh / 2;
    function arcPt(t) { var a = -half + t * 2 * half; return [Math.sin(a) * RA, zc - Math.cos(a) * RA, a]; }
    for (i = 0; i < N; i++) {
      var p0 = arcPt(i / N), p1 = arcPt((i + 1) / N), mx = (p0[0] + p1[0]) / 2, mz = (p0[1] + p1[1]) / 2, len = Math.hypot(p1[0] - p0[0], p1[1] - p0[1]) + 0.0006, ang = -(p0[2] + p1[2]) / 2;
      b.add('root', 'paint', body, K.box(len, 0.0045, 0.0075, 0.0008), [mx * 1.02, by - 0.0022, mz - 0.001], [0, ang, 0]);     // the ledge under the glass
      b.add('root', 'paint', body, K.box(len, 0.0022, 0.0035, 0.0004), [mx * 1.02, by + gh + 0.0011, mz - 0.0012], [0, ang, 0], { noWear: true }); // the top rim
    }
    [0, 1].forEach(function (t) { var p = arcPt(t); b.add('root', 'paint', body, K.box(0.004, gh + 0.008, 0.007, 0.0012), [p[0] * 1.03, cy, p[1] - 0.0008], [0, -p[2], 0]); }); // end posts
    b.add('root', 'paint', body, K.box(0.03, by - 0.0045 - y - 0.004, 0.012, 0.0015), [0, y + 0.004 + (by - 0.0045 - y - 0.004) / 2, zc - RA + 0.004]); // the slab down to the base
    // Emitter body behind, under the window line
    var ez0 = 0.021, ez1 = -0.022, em = (ez0 + ez1) / 2;
    b.add('root', 'paint', body, K.box(0.028, 0.0095, ez0 - ez1, 0.0018), [0, y + 0.0095, em]);
    for (i = 0; i < 7; i++) b.add('root', 'polymer', 0x101214, K.box(0.0013, 0.0008, 0.012, 0.0001), [-0.009 + i * 0.003, y + 0.0143, -0.015], null, { noWear: true }); // vent grille
    b.add('root', 'paint', body, K.box(0.017, 0.0032, 0.016, 0.001), [-0.002, y + 0.0155, 0.007]);                           // top box
    b.add('root', 'steel', knob, K.cyl(0.0021, 0.0012, 10), [-0.006, y + 0.0175, 0.008], [PI / 2, 0, 0]);                     // its screw
    b.add('root', 'steel', trim, K.box(0.0034, 0.0005, 0.0006, 0.0001), [-0.006, y + 0.0182, 0.008], null, { noWear: true });
    b.add('root', 'polymer', knob, K.cyl(0.0018, 0.0012, 10), [0.0015, y + 0.0175, 0.008], [PI / 2, 0, 0]);                   // its button
    knurl(b, knob, 0.0105, y + 0.0128, 0.012, 0.0082, 0.006, 'y', 18);                                                          // the range dial
    b.add('root', 'steel', trim, K.cyl(0.0058, 0.0012, 18), [0.0105, y + 0.0164, 0.012], [PI / 2, 0, 0]);
    b.add('root', 'paint', Co.ribbon, K.box(0.006, 0.0006, 0.009, 0.0001), [0.0115, y + 0.0143, -0.002], [0, 0, 0.12], { noWear: true }); // flex ribbon
    b.add('root', 'paint', acc, K.box(0.009, 0.0026, 0.0006, 0.0001), [0.0085, y + 0.009, 0.0213], null, { noWear: true });          // yellow label, rear face
    b.add('root', 'steel', 0xb8bcc0, K.box(0.0042, 0.0018, 0.0012, 0.0003), [0.0095, y + 0.0062, 0.0212]);                     // the port
    b.add('root', 'polymer', 0x0c0d0e, K.box(0.003, 0.0008, 0.0012, 0.0001), [0.0095, y + 0.0062, 0.0217], null, { noWear: true });
    // Left side: lock knob, rail-release lever with a brass screw
    knurl(b, knob, -0.0158, y + 0.009, 0.012, 0.0028, 0.004, 'x', 10);
    b.add('root', 'steel', trim, K.box(0.0035, 0.009, 0.006, 0.0008), [-0.0158, y + 0.006, -0.004], [0.25, 0, 0]);
    b.add('root', 'steel', Co.brass, K.cyl(0.0016, 0.0016, 10), [-0.0178, y + 0.0062, -0.012], [0, PI / 2, 0]);
    var g = b.build('apexC');
    var tri = new THREE.Shape(); tri.moveTo(-0.0026, 0); tri.lineTo(0.0026, 0); tri.lineTo(0, 0.0045); tri.lineTo(-0.0026, 0);
    var tm = new THREE.Mesh(new THREE.ShapeGeometry(tri), new THREE.MeshLambertMaterial({ color: new THREE.Color(acc) })); tm.rotation.x = -PI / 2; tm.position.set(0.0035, y + 0.0172, 0.0115); tm.name = 'apexWarn'; g.add(tm);
    litBox(g, Co.glow, 0.0012, 0.0006, 0.003, 0.0105, y + 0.0171, 0.0065, 'apexDialMark');
    // The curved glass (open cylinder part, both faces drawn), the dot on it
    var glass = new THREE.CylinderGeometry(RA, RA, gh, 24, 1, true, PI - half, 2 * half);
    apexLens(g, Co, glass, 0, cy, zc, [0x9be08a, 0.12]);
    var dot = dotGroup(AC().redDot.dot.size * 1.15, colour(d)); dot.position.set(0, cy, zc - RA + 0.0006); g.add(dot);
    g.userData.dot = dot; g.userData.centre = cy;
    return g;
  }

  // ---- Muzzle devices (origin at the rear face, forward -z) ----
  function suppressor(d, o) { // 2026-11-21 (Laurent): a long black rectangle
    var b = K.builder(), L = LEN.Suppressor, W = 0.03, H = 0.032;
    b.add('root', 'steel', 'black', K.box(W, H, L, 0.002), [0, 0, -L / 2]);
    var g = b.build('suppressor'); g.userData.len = L; return g;
  }
  // 2026-11-29 (Laurent's picture): the Muffle: a plain matte black can, a narrow threaded neck at the rear, a flat front cap with a shallow
  // recessed disk and a small bore. 0.17 m long, 18 mm radius [CLAUDE: sizes]
  function muffle(d) {
    var b = K.builder(), L = LEN.Muffle, R = 0.018, NL = 0.02, NR = 0.0095;
    b.add('root', 'paint', 'black', K.cyl(NR, NL, 12), [0, 0, -NL / 2]);                                   // the neck onto the barrel
    b.add('root', 'paint', 'black', K.cyl(R, L - NL, 16), [0, 0, -NL - (L - NL) / 2]);                     // the can
    b.add('root', 'paint', 0x2a2b2d, K.cyl(R * 0.62, 0.0016, 16), [0, 0, -L - 0.0002], null, { noWear: true }); // the recessed disk on the front face, a shade lighter
    b.add('root', 'steel', 0x0a0a0b, K.cyl(0.0032, 0.003, 10), [0, 0, -L - 0.0006], null, { noWear: true }); // the bore
    var g = b.build('muffle'); g.userData.len = L; return g;
  }
  // 2026-11-21 (Laurent): the Silencer: round instead of rectangular, a hardcore cyberpunk look. A matte black can in three segments split by
  // gunmetal seam rings with hot magenta light bands, a knurled gunmetal mount collar, a finned heat-sink spine on top, a dampener module on the
  // right side with a cyan readout (dashes and a status light), an amber warning plate on the left, and a gunmetal crown cap with six notches and
  // a magenta ring lit round the bore. Lights are unlit materials so they read in the dark. Colours: CONFIG.attachments.looks.silencerCyber [CLAUDE: the design].
  // 2026-11-29 (Laurent's picture of a triangular silencer: "lets make the Silencer's look based off of this"): look 'tri' in game
  // (CONFIG.attachments.silencerOption; the cyberpunk can above stays as 'cyber'). A matte black can with a rounded-triangle section, flat face
  // on top and a corner underneath, the bore at its middle; a round collar on the barrel and a short taper into the triangle at the rear; three
  // cross grooves on the top face and three slanted grooves on each lower face; a flat front with the bore in a ring and six small holes round it
  // [CLAUDE: sizes, groove count].
  function roundTri(Rc, rc, len) { // a rounded triangle along z, corner circles at Rc from the middle with radius rc, one corner down
    var s = new THREE.Shape(), i, k, first = true;
    for (i = 0; i < 3; i++) {
      var a = -PI / 2 + i * PI * 2 / 3, cx = Math.cos(a) * Rc, cy = Math.sin(a) * Rc;
      for (k = 0; k <= 4; k++) { var t = a - PI / 3 + k / 4 * (PI * 2 / 3), x = cx + Math.cos(t) * rc, y = cy + Math.sin(t) * rc; if (first) { s.moveTo(x, y); first = false; } else s.lineTo(x, y); }
    }
    var g = new THREE.ExtrudeGeometry(s, { depth: len, bevelEnabled: false, curveSegments: 1 });
    g.translate(0, 0, -len / 2);
    return g.index ? g.toNonIndexed() : g;
  }
  function silencerTri(d) {
    var b = K.builder(), Co = C(d), L = LEN.Silencer, i, j;
    var Rc = 0.0135, rc = 0.0075, inR = Rc / 2 + rc;          // corner circles; inR: the flat faces' distance from the bore
    var CL = 0.016, TL = 0.026, z0 = -CL - TL, z1 = -L;        // collar, taper, then the can from z0 to the front
    b.add('root', 'plastic', Co.body, K.cyl(0.0125, CL, 16), [0, 0, -CL / 2]);                                   // the round collar on the barrel
    b.add('root', 'plastic', Co.body, K.cyl(0.0135, TL, 3, Rc + rc * 1.15), [0, 0, -CL - TL / 2], [0, 0, PI / 2]); // the taper, one corner down
    b.add('root', 'plastic', Co.body, roundTri(Rc, rc, z0 - z1), [0, 0, (z0 + z1) / 2]);                          // the can
    var dark = Co.groove || 0x0b0b0c, mid = z0 - (z0 - z1) * 0.28;
    for (i = 0; i < 3; i++) b.add('root', 'plastic', dark, K.box(0.018, 0.0008, 0.0016, 0.0002), [0, inR + 0.0002, mid + 0.012 - i * 0.012], null, { noWear: true }); // top cross grooves
    [-1, 1].forEach(function (sd) { // each lower face: three grooves slanted along it
      var fa = sd > 0 ? -PI / 6 : -5 * PI / 6, nx = Math.cos(fa), ny = Math.sin(fa);
      for (j = 0; j < 3; j++) {
        var geo = K.box(0.0008, 0.014, 0.0016, 0.0002); geo.rotateX(sd * 0.7); geo.rotateZ(fa);
        b.add('root', 'plastic', dark, geo, [nx * (inR + 0.0002), ny * (inR + 0.0002), z0 - (z0 - z1) * 0.55 - j * 0.014], null, { noWear: true });
      }
    });
    b.add('root', 'steel', Co.trim || 'steel', K.cyl(0.0046, 0.0012, 14), [0, 0, z1 - 0.0004], null, { noWear: true });  // the bore's ring
    b.add('root', 'plastic', dark, K.cyl(0.0028, 0.0014, 12), [0, 0, z1 - 0.0006], null, { noWear: true });                // the bore
    for (i = 0; i < 6; i++) { var a2 = i / 6 * PI * 2 + PI / 6; b.add('root', 'plastic', dark, K.cyl(0.0011, 0.0012, 8), [Math.cos(a2) * 0.0095, Math.sin(a2) * 0.0095, z1 - 0.0004], null, { noWear: true }); } // six small holes
    var g = b.build('silencer'); g.userData.len = L; return g;
  }
  function silencer(d) { return (AC().silencerOption || 'tri') === 'tri' ? silencerTri(d) : silencerCyber(d); }
  function silencerCyber(d) {
    var b = K.builder(), Co = C(d), L = LEN.Silencer, R = 0.0165, i;
    var trim = Co.trim || 'steel', knob = Co.knob || trim, CL = 0.024, CAP = 0.018, z0 = -CL, z1 = -(L - CAP); // can from z0 to z1
    // Mount collar: twelve-sided gunmetal, knurled ribs, a rear lip
    b.add('root', 'steel', trim, K.cyl(R + 0.0022, CL, 12), [0, 0, -CL / 2]);
    b.add('root', 'steel', knob, K.cyl(R + 0.0028, 0.004, 12), [0, 0, -0.002]);
    for (i = 0; i < 12; i++) { var a = i / 12 * PI * 2 + PI / 12; b.add('root', 'steel', knob, K.box(0.0024, 0.0016, CL - 0.01, 0.0003), [Math.cos(a) * (R + 0.0026), Math.sin(a) * (R + 0.0026), -CL / 2 - 0.002], [0, 0, a + PI / 2], { noWear: true }); }
    // The can: matte black, 24 sides
    b.add('root', 'polymer', Co.body, K.cyl(R, z0 - z1, 24), [0, 0, (z0 + z1) / 2]);
    var seams = [z0 + (z1 - z0) / 3, z0 + (z1 - z0) * 2 / 3];
    seams.forEach(function (z, k) { (k ? [-0.0042, 0.0042] : [0]).forEach(function (dz) { b.add('root', 'steel', trim, K.cyl(R + 0.0013, 0.0034, 24), [0, 0, z + dz]); }); }); // twin seam rings round the front light line; one plain ring at the rear seam (2026-11-22)
    // Heat-sink spine on top: a flat bar with seven fins
    var sz = (z0 + z1) / 2, sl = (z0 - z1) * 0.72;
    b.add('root', 'steel', trim, K.box(0.007, 0.003, sl, 0.0006), [0, R + 0.0012, sz]);
    for (i = 0; i < 7; i++) b.add('root', 'steel', knob, K.box(0.011, 0.0042, 0.0022, 0.0004), [0, R + 0.0036, sz - sl / 2 + 0.008 + i * (sl - 0.016) / 6], null, { noWear: true });
    // Dampener module on the right side: a gunmetal block with two bolts and a cable into the collar
    var mz = seams[0] + (seams[1] - seams[0]) / 2, ml = (seams[0] - seams[1]) - 0.014;
    b.add('root', 'steel', trim, K.box(0.006, 0.013, ml, 0.0012), [R + 0.0018, 0, mz]);
    [-1, 1].forEach(function (s2) { b.add('root', 'steel', knob, K.cyl(0.0016, 0.002, 6), [R + 0.0049, 0.0042, mz + s2 * (ml / 2 - 0.004)], [0, PI / 2, 0]); });
    var cr = mz + ml / 2, cf = -CL; b.add('root', 'polymer', 'polymer', K.cyl(0.0014, cf - cr, 6), [R + 0.0012, -0.0048, (cf + cr) / 2], null, { noWear: true }); // the cable from the collar to the module
    // Warning plate on the left: amber with three dark slashes
    b.add('root', 'paint', Co.accent || 'accent', K.box(0.0012, 0.009, 0.03, 0.0003), [-R - 0.0003, 0, seams[1] - 0.022], null, { noWear: true });
    for (i = 0; i < 3; i++) b.add('root', 'polymer', 'polymer', K.box(0.0013, 0.0094, 0.0025, 0.0002), [-R - 0.0004, 0, seams[1] - 0.012 - i * 0.009], [0.6, 0, 0], { noWear: true });
    // Crown cap: gunmetal, chamfered toward the mouth, six notches, a dark bore
    b.add('root', 'steel', trim, K.cyl(R + 0.0008, CAP, 24, R - 0.0035), [0, 0, z1 - CAP / 2]);
    for (i = 0; i < 6; i++) { var c = i / 6 * PI * 2; b.add('root', 'polymer', 'polymer', K.box(0.0034, 0.003, 0.007, 0.0004), [Math.cos(c) * (R - 0.0028), Math.sin(c) * (R - 0.0028), -L + 0.003], [0, 0, c + PI / 2], { noWear: true }); }
    b.add('root', 'polymer', 'polymer', K.cyl(0.0052, 0.002, 12), [0, 0, -L - 0.0002], null, { noWear: true });
    var g = b.build('silencer');
    // The lights (unlit). 2026-11-22 (Laurent: "a bit too much visually, tone it down with the light elements"): one thin dim magenta line in the
    // front seam only (the rear seam is plain), no ring round the bore, three short dim cyan dashes and a tiny status light (colours: look silencerCyber)
    var mag = new THREE.MeshBasicMaterial({ color: Co.glow || 0x8a2048 }), cyan = new THREE.MeshBasicMaterial({ color: Co.glow2 || 0x256f78 });
    function lit(geo, m, x, y, z, name) { var me = new THREE.Mesh(geo, m); me.position.set(x, y, z); me.name = name; g.add(me); return me; }
    lit(K.cyl(R + 0.0004, 0.0014, 24), mag, 0, 0, seams[1], 'silencerBand');
    for (i = 0; i < 3; i++) lit(new THREE.BoxGeometry(0.0005, 0.0012, 0.0028), cyan, R + 0.0049, -0.0024, mz + ml / 2 - 0.008 - i * 0.0045, 'silencerReadout' + i);
    lit(new THREE.BoxGeometry(0.0005, 0.0014, 0.0014), mag, R + 0.0049, 0.0002, mz - ml / 2 + 0.006, 'silencerStatus');
    g.userData.len = L; return g;
  }
  function compensator(d) {
    var b = K.builder(), Co = C(d), L = LEN.Compensator, R = 0.0145;
    b.add('root', 'steel', Co.body, K.cyl(R, L, 10), [0, 0, -L / 2]);
    [-1, 1].forEach(function (s) { // side ports
      [0.012, 0.026].forEach(function (z) { b.add('root', 'polymer', 'polymer', K.box(0.003, 0.012, 0.008, 0.0005), [s * R, 0, -z], null, { noWear: true }); });
    });
    [0.012, 0.026].forEach(function (z) { b.add('root', 'polymer', 'polymer', K.box(0.012, 0.003, 0.008, 0.0005), [0, R, -z], null, { noWear: true }); }); // top vents
    b.add('root', 'steel', Co.trim, K.cyl(R + 0.0006, 0.005, 10), [0, 0, -L + 0.0025]);                         // front lip
    var g = b.build('compensator'); g.userData.len = L; return g;
  }
  function flashHider(d) {
    var b = K.builder(), Co = C(d), L = LEN.FlashHider, R = 0.0128;
    b.add('root', 'steel', Co.body, K.cyl(R, 0.016, 10), [0, 0, -0.008]);                                         // the base ring
    b.add('root', 'steel', Co.trim, K.cyl(R + 0.0005, 0.005, 10), [0, 0, -L + 0.0025]);                          // the front ring
    for (var i = 0; i < 4; i++) { var a = i * PI / 2 + PI / 4; b.add('root', 'steel', Co.body, K.box(0.0045, 0.0045, L - 0.018, 0.0006), [Math.cos(a) * 0.0105, Math.sin(a) * 0.0105, -0.016 - (L - 0.018) / 2]); } // the prongs
    var g = b.build('flashHider'); g.userData.len = L; return g;
  }
  function choke(d) {
    var b = K.builder(), Co = C(d), L = LEN.Choke;
    b.add('root', 'steel', Co.body, K.cyl(0.0145, L, 12, 0.0118), [0, 0, -L / 2]);                                 // wide at the barrel, narrowing at the mouth
    b.add('root', 'steel', Co.trim, K.cyl(0.0152, 0.008, 12), [0, 0, -0.004]);                                    // the knurled nut
    for (var i = 0; i < 6; i++) b.add('root', 'polymer', 'polymer', K.box(0.0025, 0.0025, 0.007, 0.0004), [Math.cos(i * PI / 3) * 0.0152, Math.sin(i * PI / 3) * 0.0152, -0.004], null, { noWear: true });
    b.add('root', 'steel', Co.trim, K.cyl(0.0124, 0.004, 12, 0.0124), [0, 0, -L + 0.002]);                       // the mouth ring
    var g = b.build('choke'); g.userData.len = L; return g;
  }

  // ---- Mag / Grip ----
  // A box that leans: the top stays, the bottom moves back by k per unit of height (a pistol magazine's slanted body)
  function lean(g, k) {
    if (!k) return g;
    var pa = g.attributes.position; g.computeBoundingBox(); var top = g.boundingBox.max.y;
    for (var i = 0; i < pa.count; i++) pa.setZ(i, pa.getZ(i) + k * (top - pa.getY(i)));
    return g;
  }
  function magExt(d, o) { // origin at the bottom face of the magazine, extends down 0.03 m (five more rounds)
    var b = K.builder(), Co = C(d), w = (o && o.w) || 0.028, dd = (o && o.d) || 0.044, L = 0.03, k = (o && o.slope) || 0;
    b.add('root', 'polymer', Co.body, lean(K.box(w, L, dd, 0.0015), k), [0, -L / 2, 0]);
    for (var i = 0; i < 3; i++) b.add('root', 'polymer', Co.body, lean(K.box(w + 0.0016, 0.0035, dd - 0.006, 0.0005), k * 0), [0, -0.006 - i * 0.009, k * (0.006 + i * 0.009)], null, { noWear: true }); // ribs
    b.add('root', 'steel', Co.trim, K.box(w + 0.004, 0.006, dd + 0.004, 0.0015), [0, -L - 0.003, k * (L + 0.003)]);             // the floor plate
    var g = b.build('extMag'); g.userData.len = L + 0.006; return g;
  }
  // 2026-11-21 (Laurent, three photos of drum magazines): the Drum Mag replaces the gun's magazine (replacesMag). Origin at the top of the magazine in
  // the magwell, down -y, forward -z. Silhouette from the photos: a short straight feed tower, a saddle block, a big round drum lying along the gun (axis
  // on z) with its flat end cap facing forward. Same day (Laurent: "a bit more like a sci-fi weapon attachment"), dressed in the game's sci-fi set: the
  // drum in three segments split by gunmetal seam rings, pale ship-panel inlays on the caps round a six-sided gunmetal hub, a gunmetal collar on the feed
  // tower with a lit cyan indicator, a lit cyan light line along the drum's right side (a round-count window look, not a working gauge), an angular
  // release tab on top and three vent slots by the saddle. Colours: CONFIG.attachments.looks.drumSci.
  function magDrum(d, o) { var k = AC().drumOption || 'front'; return k === 'front' ? magDrumFront(d, o) : k === 'side' ? magDrumSide(d, o) : magDrumSci(d, o); }
  function magDrumSci(d, o) {
    var b = K.builder(), Co = C(d), i;
    var TW = 0.024, TD = 0.044, TH = 0.05;                  // feed tower: width, depth, height
    var R = 0.056, DL = 0.1, zc = -0.022, yc = -TH - R + 0.012; // drum: radius, length along z, centre
    var zf = zc - DL / 2, zr = zc + DL / 2;                 // front (-z) and rear ends
    var trim = Co.trim || 'frame', panel = Co.panel || 'steel', knob = Co.knob || trim;
    // Feed tower: plain moulding, a chamfered gunmetal collar halfway down, the saddle block at its foot
    b.add('root', 'plastic', Co.body, K.box(TW, TH, TD, 0.002), [0, -TH / 2, 0]);
    b.add('root', 'steel', trim, K.box(TW + 0.004, 0.01, TD + 0.004, 0.0025), [0, -0.02, 0]);                                 // the collar
    b.add('root', 'plastic', Co.body, K.box(TW + 0.014, 0.022, TD + 0.012, 0.005), [0, -TH + 0.004, 0.002]);                // the saddle block
    b.add('root', 'plastic', Co.body, K.box(0.05, 0.016, 0.07, 0.006), [0, yc + R - 0.004, zc + 0.006]);                    // the shoulder on the drum's top
    for (i = 0; i < 3; i++) b.add('root', 'steel', trim, K.box(0.0015, 0.004, 0.012, 0.0004), [0.0256, yc + R - 0.006, zc + 0.022 - i * 0.008], null, { noWear: true }); // vent slots
    // The drum: three segments, gunmetal seam rings between them, chamfered caps
    b.add('root', 'plastic', Co.body, K.cyl(R, DL - 0.016, 24), [0, yc, zc]);
    [-1, 1].forEach(function (s) { b.add('root', 'steel', trim, K.cyl(R + 0.0018, 0.005, 24), [0, yc, zc + s * DL / 6]); });     // the seam rings
    b.add('root', 'steel', trim, K.cyl(R, 0.008, 24, R - 0.006), [0, yc, zf + 0.004]);                                          // front cap, gunmetal, chamfered
    b.add('root', 'steel', trim, K.cyl(R - 0.006, 0.008, 24, R), [0, yc, zr - 0.004]);                                          // rear cap
    [[zf - 0.0005, -1], [zr + 0.0005, 1]].forEach(function (e) {
      b.add('root', 'paint', panel, K.cyl(R * 0.72, 0.002, 24), [0, yc, e[0]], null, { noWear: true });                         // the pale panel inlay
      b.add('root', 'steel', knob, K.cyl(R * 0.3, 0.004, 6), [0, yc, e[0] + e[1] * 0.0015], [0, 0, PI / 6]);                   // the six-sided hub
      for (var k = 0; k < 6; k++) { var a = k * PI / 3; b.add('root', 'steel', trim, K.box(0.0025, R * 0.4, 0.0026, 0.0003), [Math.cos(a) * R * 0.51, yc + Math.sin(a) * R * 0.51, e[0] + e[1] * 0.0004], [0, 0, a - PI / 2], { noWear: true }); } // panel seams
    });
    // Release tab on top by the front cap: an angular wedge on a short hinge
    b.add('root', 'steel', trim, K.cyl(0.0035, 0.02, 6), [0.004, yc + R + 0.002, zf + 0.018], [0, PI / 2, 0]);
    b.add('root', 'steel', knob, K.profile([[0, 0], [0.024, 0], [0.02, 0.007], [0.004, 0.008]], 0.016, 0.001), [0.004, yc + R + 0.001, zf + 0.016]); // a side-view outline, made across x
    // Light line housing on the right side (the glow strip goes in it, below)
    b.add('root', 'steel', trim, K.box(0.005, 0.012, DL - 0.03, 0.001), [R - 0.0005, yc, zc]);
    var g = b.build('drumMag');
    var glowM = new THREE.MeshBasicMaterial({ color: Co.glow || 0x3fd0dc });
    // The light line is the gauge (drumGauge below): its geometry starts at the rear end and runs forward, so scaling z shortens it toward the rear
    var LL = DL - 0.038, lineG = new THREE.BoxGeometry(0.0012, 0.005, LL); lineG.translate(0, 0, -LL / 2);
    var line = new THREE.Mesh(lineG, glowM); line.name = 'drumLight'; line.position.set(R + 0.0024, yc, zc + LL / 2); g.add(line);
    g.userData.gauge = line;
    var dot = new THREE.Mesh(new THREE.BoxGeometry(0.0012, 0.004, 0.006), glowM); dot.name = 'drumIndicator'; dot.position.set(TW / 2 + 0.0026, -0.02, TD / 2 - 0.008); g.add(dot);
    g.userData.len = -(yc - R); return g;
  }
  function magFast(d, o) { // a floor plate with a pull tab and a bright band: the same length as the magazine
    var b = K.builder(), Co = C(d), w = (o && o.w) || 0.028, dd = (o && o.d) || 0.044;
    b.add('root', 'steel', Co.trim, K.box(w + 0.004, 0.008, dd + 0.004, 0.0015), [0, -0.004, 0]);                 // the floor plate
    b.add('root', 'polymer', Co.accent, K.box(w + 0.0016, 0.006, dd + 0.0016, 0.0006), [0, 0.012, 0], null, { noWear: true }); // the band (the accent colour)
    b.add('root', 'polymer', Co.accent, K.box(0.004, 0.006, 0.02, 0.0006), [0, -0.011, dd / 2 - 0.002], null, { noWear: true }); // the pull tab: a loop of three bars
    b.add('root', 'polymer', Co.accent, K.box(w * 0.55, 0.0035, 0.004, 0.0004), [0, -0.0155, dd / 2 + 0.008], null, { noWear: true });
    b.add('root', 'polymer', Co.accent, K.box(0.004, 0.006, 0.02, 0.0006), [0, -0.011, dd / 2 - 0.002 + 0.0], null, { noWear: true });
    var g = b.build('fastMag'); g.userData.len = 0.01; return g;
  }
  function foregrip(d) { // origin on the rail; the grip hangs 0.085 m
    var b = K.builder(), Co = C(d), i;
    b.add('root', 'paint', Co.body, K.box(0.024, 0.008, 0.036, 0.0012), [0, -0.004, 0]);                          // the rail clamp
    b.add('root', 'steel', Co.trim, K.cyl(0.003, 0.028, 8), [0, -0.004, 0.0], [0, PI / 2, 0]);                    // its bolt
    b.add('root', 'polymer', 'polymer', K.box(0.026, 0.07, 0.026, 0.006), [0, -0.0455, 0]);                       // the grip, a rounded block
    for (i = 0; i < 3; i++) b.add('root', 'polymer', Co.body, K.box(0.0275, 0.004, 0.0275, 0.001), [0, -0.025 - i * 0.017, 0], null, { noWear: true }); // finger grooves
    b.add('root', 'steel', Co.trim, K.box(0.028, 0.006, 0.028, 0.0015), [0, -0.0825, 0]);                         // the end cap
    var g = b.build('foregrip'); g.userData.len = 0.085; return g;
  }
  // 2026-11-29 (Laurent): three more Grip items, all on the Foregrip's rail point (mount 'foregrip'; the left hand moves to them the same way).
  // Shapes [CLAUDE]; the Side Grip from his reference (a polymer grip with a thumb shelf, on a short rail block under the handguard).
  function angledGrip(d) { return (AC().angledOption || 'loop') === 'loop' ? angledLoop(d) : angledWedge(d); }
  function angledWedge(d) { // origin on the rail; a long wedge under the rail, sloping down toward the muzzle (-z), a lip at its front
    var b = K.builder(), Co = C(d), i, T = -0.32;
    b.add('root', 'paint', Co.body, K.box(0.024, 0.008, 0.07, 0.0012), [0, -0.004, 0]);                            // the rail clamp, long
    b.add('root', 'steel', Co.trim, K.cyl(0.003, 0.028, 8), [0, -0.004, 0.024], [0, PI / 2, 0]);                     // its bolt
    b.add('root', 'polymer', 'polymer', K.box(0.024, 0.024, 0.072, 0.005), [0, -0.019, 0.002], [T, 0, 0]);          // the sloped body
    for (i = 0; i < 4; i++) b.add('root', 'polymer', Co.body, K.box(0.0255, 0.003, 0.008, 0.0008), [0, -0.024 - i * 0.0052, 0.016 - i * 0.016], [T, 0, 0], { noWear: true }); // grip ribs on the underside
    b.add('root', 'polymer', 'polymer', K.box(0.024, 0.02, 0.012, 0.004), [0, -0.04, -0.03]);                       // the lip at the front
    b.add('root', 'steel', Co.trim, K.box(0.0255, 0.004, 0.012, 0.001), [0, -0.0505, -0.03]);                       // its steel toe plate
    var g = b.build('angledGrip'); g.userData.len = 0.052; return g;
  }
  function weightedGrip(d) { // origin on the rail; a thick steel grip with weight rings, hangs 0.09 m
    var b = K.builder(), Co = C(d), i;
    b.add('root', 'steel', Co.trim, K.box(0.028, 0.01, 0.04, 0.0015), [0, -0.005, 0]);                              // the steel clamp
    [0.014, -0.014].forEach(function (z) { b.add('root', 'steel', Co.body, K.cyl(0.0035, 0.032, 8), [0, -0.005, z], [0, PI / 2, 0]); }); // two bolts
    b.add('root', 'steel', Co.body, K.cyl(0.0145, 0.074, 12), [0, -0.047, 0], [PI / 2, 0, 0]);                                       // the round steel body
    for (i = 0; i < 4; i++) b.add('root', 'steel', Co.trim, K.cyl(0.0158, 0.005, 12), [0, -0.022 - i * 0.016, 0], [PI / 2, 0, 0]);   // the weight rings
    b.add('root', 'steel', Co.trim, K.cyl(0.0175, 0.012, 12), [0, -0.086, 0], [PI / 2, 0, 0]);                                        // the heavy end cap
    b.add('root', 'paint', Co.accent, K.cyl(0.0177, 0.002, 12), [0, -0.0805, 0], [PI / 2, 0, 0], { noWear: true });            // a band on the cap
    var g = b.build('weightedGrip'); g.userData.len = 0.092; return g;
  }
  function sideGrip(d) { // origin on the rail; a short rail block, then a polymer grip with a thumb shelf at the front, its foot leaning back
    var b = K.builder(), Co = C(d), i;
    b.add('root', 'paint', Co.body, K.box(0.026, 0.012, 0.07, 0.0015), [0, -0.006, 0]);                             // the rail block under the handguard
    for (i = 0; i < 5; i++) b.add('root', 'paint', Co.trim, K.box(0.027, 0.003, 0.004, 0.0005), [0, -0.0125, -0.026 + i * 0.013], null, { noWear: true }); // its rail slots
    b.add('root', 'polymer', Co.panel, K.box(0.03, 0.007, 0.05, 0.003), [0, -0.016, -0.006]);                        // the thumb shelf, flaring to the front
    b.add('root', 'polymer', Co.panel, K.box(0.024, 0.066, 0.028, 0.006), [0, -0.052, 0.002], [0.12, 0, 0]);         // the grip
    b.add('root', 'polymer', Co.panel, K.box(0.0245, 0.012, 0.01, 0.003), [0, -0.03, -0.014], [0.12, 0, 0]);         // the index ridge at the front
    for (i = 0; i < 4; i++) b.add('root', 'polymer', Co.body, K.box(0.0248, 0.0025, 0.0285, 0.0006), [0, -0.04 - i * 0.012, 0.004 + i * 0.0015], [0.12, 0, 0], { noWear: true }); // the grip texture bands
    b.add('root', 'polymer', Co.body, K.box(0.028, 0.006, 0.032, 0.002), [0, -0.086, 0.007], [0.12, 0, 0]);          // the flared foot
    var g = b.build('sideGrip'); g.userData.len = 0.09; return g;
  }
  function laser(d) { // origin on the rail; the module hangs 0.024 m and points forward (-z)
    var b = K.builder(), Co = C(d);
    b.add('root', 'paint', Co.body, K.box(0.018, 0.022, 0.044, 0.0018), [0, -0.012, 0]);                         // the module
    b.add('root', 'steel', Co.trim, K.box(0.022, 0.004, 0.03, 0.0008), [0, -0.002, 0]);                         // the rail clamp
    b.add('root', 'steel', Co.trim, K.cyl(0.0058, 0.006, 10), [0, -0.012, -0.0245]);                           // the lens barrel
    b.add('root', 'steel', Co.knob, K.box(0.0025, 0.005, 0.012, 0.0006), [0.0098, -0.012, 0.008]);              // pressure switch lead
    b.add('root', 'paint', Co.accent, K.box(0.004, 0.003, 0.014, 0.0006), [0, -0.0235, 0.008], null, { noWear: true }); // a red index mark
    if (d.laserColour !== undefined) [1, -1].forEach(function (sx) { b.add('root', 'paint', Co.accent, K.box(0.0008, 0.006, 0.03, 0.0003), [sx * 0.0092, -0.013, -0.002], null, { noWear: true }); }); // 2026-11-29: a band of the laser's colour down each side
    var g = b.build('laserTip');
    var lens = new THREE.Mesh(new THREE.CircleGeometry(0.0042, 12), new THREE.MeshBasicMaterial({ color: d.laserColour !== undefined ? d.laserColour : AC().laser.colour })); lens.name = 'laserLens'; // 2026-11-29: the Blue and Red Laser Tips' lens
    lens.position.set(0, -0.012, -0.0281); lens.rotation.y = PI; g.add(lens);
    g.userData.len = 0.024; g.userData.lens = lens;
    return g;
  }

  // 2026-11-21 (Laurent): a flashlight on the gun (Scavenger Light, XLS-5 Narrow, XLS-5 Wide): the item's own model (ItemModels, the picked look),
  // turned to point down the gun (-z), shrunk (CONFIG.attachments.gunLight.scale) and hung under the rail from a small clamp; its rear is gunLight.rearZ
  // behind the rail point (the Laser Tip's rear) and it reaches forward. userData.lens: an empty at the lens middle (the beam starts there); userData.len: how far it hangs.
  function light(d) {
    var G = AC().gunLight, id = d.mods && d.mods.light, Co = C(d), b = K.builder();
    var g = new THREE.Group(); g.name = 'gunLight';
    var sp = { kind: 'loot', cat: 'light', item: (G.borrow && G.borrow[id]) || id }; // a gun-only light borrows a model (placeholder)
    var inner = window.ItemModels && ItemModels.has(sp) ? ItemModels.make(sp) : null;
    var k = (G.scale && G.scale[id]) || 0.5, lensP = (G.lens && G.lens[id]) || [0.1, 0.02];
    var hold = new THREE.Group(); g.add(hold);
    var blk = G.blacken && G.blacken[id];
    if (inner && blk !== undefined) { // R1080: all black but the lens; no stencil (it would say XLS-5)
      var drop = [];
      inner.traverse(function (o) {
        if (!o.isMesh) return;
        if (o.name === 'label') { drop.push(o); return; }
        if (/porcelain/.test(o.name)) return; // the lens
        o.material = o.material.clone(); o.material.color.setHex(blk); o.material.map = null; o.material.vertexColors = false; o.material.needsUpdate = true; // flat black, no olive band
      });
      drop.forEach(function (o) { o.parent.remove(o); });
    }
    if (inner) {
      inner.rotation.y = PI / 2; inner.scale.setScalar(k); hold.add(inner); hold.updateMatrixWorld(true);
      var box = new THREE.Box3().setFromObject(hold);
      hold.position.set(-(box.min.x + box.max.x) / 2, -G.drop - box.max.y, (G.rearZ || 0) - box.max.z); // the top just under the clamp; the rear where the Laser Tip's is, the rest forward (clear of the trigger guard)
      g.userData.len = G.drop + (box.max.y - box.min.y);
    } else { // no item model: a grey box
      hold.add(new THREE.Mesh(new THREE.BoxGeometry(0.025, 0.025, 0.09), new THREE.MeshStandardMaterial({ color: 0x777777 }))); hold.position.y = -G.drop - 0.0125; g.userData.len = G.drop + 0.025;
    }
    var reach = G.drop; // the clamp reaches down to the light's body under the rail point (a flared head can make the top of the box higher than the body)
    if (inner) {
      hold.updateMatrixWorld(true); var ms = []; inner.traverse(function (o) { if (o.isMesh) ms.push(o); });
      var hit = new THREE.Raycaster(new THREE.Vector3(0, 0.2, 0), new THREE.Vector3(0, -1, 0)).intersectObjects(ms, false)[0];
      if (hit) reach = Math.max(G.drop, -hit.point.y + 0.002);
    }
    b.add('root', 'paint', Co.body, K.box(0.02, reach + 0.004, 0.03, 0.0012), [0, -(reach + 0.004) / 2, 0]);   // the rail clamp
    b.add('root', 'steel', Co.trim, K.cyl(0.0026, 0.024, 8), [0, -0.003, 0], [0, PI / 2, 0]);                    // its bolt
    g.add(b.build('gunLightClamp'));
    var lens = new THREE.Object3D(); lens.name = 'gunLightLens';
    lens.position.set(lensP[0], lensP[1], 0); lens.rotation.y = -PI / 2; // in the item model's space (beam end +x); turned so the lens's own -z is the beam
    if (inner) inner.add(lens); else { lens.position.set(0, 0, -0.045); hold.add(lens); }
    g.userData.lens = lens;
    var ls = G.laserSide && G.laserSide[id];
    if (ls && inner) { // 2026-11-21: the XLS-6 Red Laser: a laser module on the side of the light, beside the lens
      g.updateMatrixWorld(true); var lp = lens.getWorldPosition(new THREE.Vector3()), lm = laser(d), lk = (G.laserScale && G.laserScale[id]) || 1;
      lm.scale.setScalar(lk); lm.position.set(lp.x + ls[0], lp.y + ls[1] + 0.012 * lk, lp.z + ls[2] + 0.022 * lk); g.add(lm); g.userData.laserLens = lm.userData.lens;
    }
    return g;
  }

  // ---- Stocks (origin at the front joint, extends back +z by len) ----
  // ---- Shared stock parts (2026-11-21, the Coil G benchmark polish on every stock) ----
  var SIDEX = [0, PI / 2, 0];
  function sScrew(b, Co, x, y, z, r) { [1, -1].forEach(function (s) { b.add('root', 'steel', Co.trim, K.cyl(r || 0.0022, 0.0012, 6), [s * x, y, z], SIDEX); }); }
  // the steel hinge block at the front joint (y: its centre, h: its height), four screws, a QD sling socket on the left
  function sHinge(b, Co, y, h) {
    b.add('root', 'steel', Co.trim, K.box(0.036, h, 0.02, 0.003), [0, y, 0.008]);
    [0.004, 0.013].forEach(function (z) { sScrew(b, Co, 0.0186, y + h * 0.25, z); sScrew(b, Co, 0.0186, y - h * 0.25, z); });
    b.add('root', 'steel', Co.trim, K.cyl(0.0055, 0.003, 10), [-0.0175, y - h * 0.5 + 0.007, 0.03], SIDEX);
    b.add('root', 'polymer', 'polymer', K.cyl(0.003, 0.001, 8), [-0.0192, y - h * 0.5 + 0.007, 0.03], SIDEX, { noWear: true });
  }
  // a ribbed rubber butt pad on a steel spacer, two screws in its back; z0: the pad's front face, w / h / t its size, y its centre
  function sButt(b, Co, z0, y, w, h, t) {
    b.add('root', 'steel', Co.trim, K.box(w - 0.003, h - 0.002, 0.003, 0.0008), [0, y, z0 + 0.0015]);
    b.add('root', 'polymer', Co.pad, K.box(w, h, t, 0.003), [0, y, z0 + 0.003 + t / 2]);
    var n = Math.max(3, Math.round(h / 0.021));
    for (var i = 0; i < n; i++) b.add('root', 'polymer', Co.pad, K.box(w + 0.001, 0.0025, t + 0.001, 0.0006), [0, y + h / 2 - (i + 0.5) * h / n, z0 + 0.003 + t / 2], null, { noWear: true });
    [h * 0.3, -h * 0.3].forEach(function (dy) { b.add('root', 'steel', Co.trim, K.cyl(0.0025, 0.0015, 6), [0, y + dy, z0 + 0.0035 + t]); });
  }
  function sLoop(b, Co, y, z) {
    var t = new THREE.TorusGeometry(0.008, 0.0016, 4, 8).toNonIndexed(); t.userData.round = true; t.rotateY(PI / 2);
    b.add('root', 'steel', Co.trim, t, [0, y - 0.01, z]);
    b.add('root', 'steel', Co.trim, K.box(0.008, 0.01, 0.012, 0.001), [0, y, z]);
  }
  function sLine(b, x, y, z, len, rot) { [1, -1].forEach(function (s) { b.add('root', 'polymer', 'polymer', K.box(0.0006, 0.0008, len), [s * x, y, z], rot ? [rot, 0, 0] : null, { noWear: true }); }); }

  // Elbow Lock (2026-11-21 polish): a padded buffer stock with an elbow hook under the pad. Hinge block, a ribbed buffer body with panel
  // lines and an amber line, a release latch underneath, twin buffer rods with end caps and a bridging clamp, a screwed collar, a ribbed
  // rubber butt pad on a spacer, a rubber-capped hook bolted to the pad, a sling loop.
  function stockElbow(d, o) {
    var b = K.builder(), Co = C(d), L = (o && o.len) || 0.24, i;
    sHinge(b, Co, -0.012, 0.04);
    b.add('root', 'polymer', Co.body, K.box(0.028, 0.036, L - 0.05, 0.004), [0, -0.012, 0.018 + (L - 0.05) / 2]);  // the buffer body
    for (i = 0; i < 4; i++) b.add('root', 'polymer', Co.body, K.box(0.0295, 0.0375, 0.005, 0.0015), [0, -0.012, 0.05 + i * (L - 0.1) / 4]); // grip rings
    sLine(b, 0.0142, -0.004, L * 0.5, L - 0.08);
    if (Co.accent) [1, -1].forEach(function (s) { b.add('root', 'paint', Co.accent, K.box(0.0008, 0.0016, L * 0.4, 0.0003), [s * 0.0143, -0.022, L * 0.5], null, { noWear: true }); });
    b.add('root', 'steel', Co.trim, K.box(0.008, 0.006, 0.03, 0.0012), [0, -0.033, L * 0.35]);                  // release latch
    b.add('root', 'steel', Co.trim, K.cyl(0.0022, 0.012, 6), [0, -0.033, L * 0.35 - 0.012], SIDEX);
    [-1, 1].forEach(function (s) {
      b.add('root', 'steel', Co.trim, K.cyl(0.0042, L * 0.8, 8), [s * 0.0085, 0.0075, 0.02 + L * 0.38]);       // twin buffer rods
      b.add('root', 'steel', Co.trim, K.cyl(0.0052, 0.008, 8), [s * 0.0085, 0.0075, 0.024]);                   // front caps
    });
    b.add('root', 'steel', Co.trim, K.box(0.03, 0.007, 0.012, 0.0015), [0, 0.0075, L * 0.55]);                 // the bridging clamp
    sScrew(b, Co, 0.0152, 0.0075, L * 0.55, 0.0018);
    b.add('root', 'steel', Co.trim, K.box(0.03, 0.04, 0.012, 0.002), [0, -0.012, L - 0.038]);                   // collar
    sScrew(b, Co, 0.0152, -0.002, L - 0.038, 0.0018); sScrew(b, Co, 0.0152, -0.022, L - 0.038, 0.0018);
    sButt(b, Co, L - 0.032, -0.034, 0.036, 0.1, 0.027);
    b.add('root', 'steel', Co.trim, K.box(0.012, 0.03, 0.012, 0.002), [0, -0.095, L - 0.012]);                   // the hook's neck
    sScrew(b, Co, 0.0062, -0.09, L - 0.012, 0.0018);
    b.add('root', 'steel', Co.trim, K.box(0.012, 0.05, 0.012, 0.002), [0, -0.1, L - 0.006]);                     // the hook, down
    b.add('root', 'steel', Co.trim, K.box(0.014, 0.012, 0.05, 0.002), [0, -0.12, L - 0.03]);                     // and forward under the elbow
    b.add('root', 'polymer', Co.pad, K.box(0.016, 0.015, 0.03, 0.004), [0, -0.12, L - 0.044]);                  // rubber cap on its tip
    sLoop(b, Co, -0.031, L * 0.7);
    var g = b.build('elbowLock'); g.userData.len = L; return g;
  }
  // A side silhouette with a hole (like K.profile: points [z, y], extruded across x, centred). 2026-11-21: the Ergo Grip's window
  function holeProfile(pts, hole, width, ch) {
    var s = new THREE.Shape(), h = new THREE.Path(), i;
    pts.forEach(function (p, k) { if (k) s.lineTo(p[0], p[1]); else s.moveTo(p[0], p[1]); });
    hole.forEach(function (p, k) { if (k) h.lineTo(p[0], p[1]); else h.moveTo(p[0], p[1]); });
    s.holes.push(h);
    var g = new THREE.ExtrudeGeometry(s, { depth: width - 2 * ch, bevelEnabled: ch > 0, bevelThickness: ch, bevelSize: ch, bevelOffset: -ch, bevelSegments: 1 });
    g.translate(0, 0, -(width - 2 * ch) / 2); g = g.index ? g.toNonIndexed() : g;
    var pos = g.attributes.position;
    for (i = 0; i < pos.count; i++) { var x = pos.getX(i); pos.setXYZ(i, pos.getZ(i), pos.getY(i), x); }
    for (i = 0; i < pos.count; i += 3) { var ax = pos.getX(i + 1), ay = pos.getY(i + 1), az = pos.getZ(i + 1); pos.setXYZ(i + 1, pos.getX(i + 2), pos.getY(i + 2), pos.getZ(i + 2)); pos.setXYZ(i + 2, ax, ay, az); }
    return g;
  }
  // 2026-11-21 (Laurent: "Apply the same level of polish and texturing to the Ergo Grip", the Coil G benchmark): a sculpted stock with a
  // lightening window, dark inset panels with raised grip texture on the rear upright, a rubber cheek riser on two steel posts with a
  // knob (its top kept at 0.038, low for the aimed view), a steel hinge block with screws and a QD sling socket at the front joint, panel
  // lines, a ribbed rail under the belly, a ribbed rubber butt pad on a steel spacer, a sling loop. Colours: the 'ergo' look.
  function stockErgo(d, o) { return (AC().ergoOption || 'open') === 'open' ? stockErgoOpen(d, o) : stockErgoSculpt(d, o); }
  function stockErgoSculpt(d, o) {
    var b = K.builder(), Co = C(d), L = (o && o.len) || 0.24, i, j, SIDE = [0, PI / 2, 0], panel = Co.panel || 'sciDark';
    b.add('root', 'polymer', Co.body, holeProfile(
      [[0.016, 0.016], [0.016, -0.03], [L * 0.3, -0.044], [L * 0.62, -0.054], [L - 0.014, -0.088], [L - 0.014, 0.014], [L * 0.8, 0.03], [L * 0.45, 0.026], [L * 0.2, 0.019]],
      [[L * 0.28, 0.006], [L * 0.68, 0.009], [L * 0.76, -0.016], [L * 0.7, -0.044], [L * 0.38, -0.034], [L * 0.27, -0.016]], 0.032, 0.004));
    // dark inset panels on the rear upright, raised grip texture on them (both sides)
    b.add('root', 'polymer', panel, K.profile([[L * 0.82, 0.018], [L - 0.02, 0.01], [L - 0.02, -0.078], [L * 0.86, -0.062], [L * 0.8, -0.03]], 0.0345, 0.001));
    for (i = 0; i < 4; i++) for (j = 0; j < 3; j++) [1, -1].forEach(function (s) {
      b.add('root', 'polymer', panel, K.box(0.0014, 0.007, 0.007, 0.0005), [s * 0.0176, 0.0 - i * 0.016, L * 0.86 + j * 0.011 - i * 0.002]);
    });
    // panel lines along the body
    [1, -1].forEach(function (s) {
      b.add('root', 'polymer', 'polymer', K.box(0.0006, 0.0008, L * 0.5), [s * 0.0162, 0.016, L * 0.45], [-0.03, 0, 0], { noWear: true });
      b.add('root', 'polymer', 'polymer', K.box(0.0006, 0.0008, L * 0.4), [s * 0.0162, -0.038, L * 0.42], [0.06, 0, 0], { noWear: true });
    });
    // front hinge block with screws, QD sling socket on the left
    b.add('root', 'steel', Co.trim, K.box(0.036, 0.044, 0.02, 0.003), [0, -0.007, 0.008]);
    [[0.006, 0.004], [-0.02, 0.004], [0.006, 0.013], [-0.02, 0.013]].forEach(function (p) { [1, -1].forEach(function (s) { b.add('root', 'steel', Co.trim, K.cyl(0.0022, 0.0012, 6), [s * 0.0186, p[0], p[1]], SIDE); }); });
    b.add('root', 'steel', Co.trim, K.cyl(0.0055, 0.003, 10), [-0.0175, -0.022, 0.03], SIDE);
    b.add('root', 'polymer', 'polymer', K.cyl(0.003, 0.001, 8), [-0.0192, -0.022, 0.03], SIDE, { noWear: true });
    // rubber cheek riser on two posts, adjust knob
    b.add('root', 'polymer', Co.pad, K.box(0.034, 0.009, L * 0.3, 0.003), [0, 0.0335, L * 0.66]);  // sits on the body (top 0.038)
    for (i = 0; i < 4; i++) b.add('root', 'polymer', Co.pad, K.box(0.0345, 0.0012, 0.004), [0, 0.0384, L * 0.54 + i * L * 0.08], null, { noWear: true });
    if (Co.accent) b.add('root', 'paint', Co.accent, K.box(0.0348, 0.0016, L * 0.28, 0.0004), [0, 0.031, L * 0.66], null, { noWear: true }); // amber line along the riser's foot
    [L * 0.56, L * 0.76].forEach(function (z) { b.add('root', 'steel', Co.trim, K.cyl(0.0028, 0.008, 6), [0, 0.027, z], [PI / 2, 0, 0]); });
    b.add('root', 'steel', Co.trim, K.cyl(0.005, 0.006, 8), [-0.0185, 0.022, L * 0.56], SIDE);
    for (i = 0; i < 6; i++) b.add('root', 'steel', Co.trim, K.box(0.0062, 0.0012, 0.0012), [-0.0185, 0.022 + Math.cos(i * PI / 3) * 0.005, L * 0.56 + Math.sin(i * PI / 3) * 0.005], null, { noWear: true });
    // ribbed rail under the belly (follows its slope)
    var ra = Math.atan2(0.01, L * 0.32);
    b.add('root', 'steel', Co.trim, K.box(0.016, 0.004, L * 0.26, 0.0008), [0, -0.0505, L * 0.46], [ra, 0, 0]);
    for (i = 0; i < 6; i++) b.add('root', 'steel', Co.trim, K.box(0.018, 0.0025, 0.005), [0, -0.0535 - i * 0.0013, L * 0.35 + i * L * 0.044], [ra, 0, 0]);
    // butt: steel spacer, ribbed rubber pad, two screws on its back, a sling loop under the heel
    b.add('root', 'steel', Co.trim, K.box(0.034, 0.104, 0.003, 0.0008), [0, -0.037, L - 0.0125]);
    b.add('root', 'polymer', Co.pad, K.box(0.037, 0.106, 0.011, 0.003), [0, -0.037, L - 0.0055]);
    for (i = 0; i < 5; i++) b.add('root', 'polymer', Co.pad, K.box(0.038, 0.0025, 0.012, 0.0006), [0, 0.006 - i * 0.021, L - 0.0055], null, { noWear: true });
    [0.0, -0.07].forEach(function (y) { b.add('root', 'steel', Co.trim, K.cyl(0.0025, 0.0015, 6), [0, y, L + 0.0005]); });
    var t = new THREE.TorusGeometry(0.008, 0.0016, 4, 8).toNonIndexed(); t.userData.round = true; t.rotateY(PI / 2);
    b.add('root', 'steel', Co.trim, t, [0, -0.1, L - 0.03]);
    b.add('root', 'steel', Co.trim, K.box(0.008, 0.012, 0.012, 0.001), [0, -0.09, L - 0.03]);
    var g = b.build('ergoGrip'); g.userData.len = L; return g;
  }
  // ---- 2026-11-29 (Laurent's photo of a compact rifle: "Have the angled grip look like this grip, the drum mag look like this mag, and the ergo grip
  // stock look like this stock"). The old looks stay behind CONFIG.attachments.angledOption / drumOption / ergoOption. Shapes [CLAUDE, from the photo] ----
  // Angled Grip: a closed loop under the rail. A front post (where the left hand holds, on the rail point), a hooked lip at its foot, a long stippled
  // bottom bar running back, a rear leg sloping up to the rail; an open window in the middle; a QD socket on the post; a rail clamp on top.
  function angledLoop(d) {
    var b = K.builder(), Co = C(d), i;
    b.add('root', 'plastic', Co.body, holeProfile(
      [[-0.008, 0], [0.055, 0], [0.055, -0.008], [0.036, -0.062], [0.032, -0.076], [0.02, -0.083], [-0.008, -0.088], [-0.018, -0.085], [-0.019, -0.073], [-0.009, -0.068], [-0.008, -0.01]],
      [[0.008, -0.012], [0.04, -0.012], [0.024, -0.058], [0.018, -0.066], [0.008, -0.068]], 0.022, 0.003));
    b.add('root', 'paint', Co.body, K.box(0.024, 0.007, 0.066, 0.0012), [0, -0.0035, 0.023]);                                // the rail clamp along the top
    [0.004, 0.044].forEach(function (z) { b.add('root', 'steel', Co.trim, K.cyl(0.0026, 0.026, 8), [0, -0.004, z], [0, PI / 2, 0]); }); // its two bolts
    // stippled panels on the bottom bar's sides and a ribbed belly under it
    [1, -1].forEach(function (sx) {
      b.add('root', 'polymer', Co.panel || 'polymer', K.profile([[-0.004, -0.072], [0.024, -0.069], [0.026, -0.079], [-0.004, -0.083]], 0.0012, 0.0002), [sx * 0.0112, 0, 0], null, { noWear: true });
      for (i = 0; i < 5; i++) b.add('root', 'polymer', 'polymer', K.box(0.0014, 0.0016, 0.0016, 0.0002), [sx * 0.0119, -0.0745 - (i % 2) * 0.004, -0.001 + i * 0.0055], null, { noWear: true });
      b.add('root', 'steel', Co.trim, K.cyl(0.0042, 0.0014, 10), [sx * 0.0112, -0.04, 0], [0, PI / 2, 0]);                    // the QD socket on the post
      b.add('root', 'polymer', 'polymer', K.cyl(0.0024, 0.0016, 8), [sx * 0.0116, -0.04, 0], [0, PI / 2, 0], { noWear: true });
    });
    for (i = 0; i < 6; i++) b.add('root', 'polymer', 'polymer', K.box(0.02, 0.0012, 0.0024, 0.0003), [0, -0.0885 + i * 0.0009, -0.003 + i * 0.0045], [-0.18, 0, 0], { noWear: true }); // grip ribs under the bar
    var g = b.build('angledGrip'); g.userData.len = 0.088; return g;
  }
  // Drum Mag: a fat drum lying side-on across the gun (its flat faces left and right) under a short feed tower; a stepped block over the drum's top,
  // a raised rim and a big winding knob with a cap on the left face, two seam bands, a latch at the front foot. The cyan light line (the rounds-left
  // gauge, drumGauge) stays, along the left face under the knob. Origin at the top of the magazine in the magwell, down -y, forward -z.
  function magDrumSide(d, o) {
    var b = K.builder(), Co = C(d), i;
    var TW = 0.024, TD = 0.044, TH = 0.046, R = 0.058, DW = 0.078, zc = -0.012, yc = -TH - R + 0.016;
    var trim = Co.trim || 'frame', knob = Co.knob || trim, SX = [0, PI / 2, 0];
    b.add('root', 'plastic', Co.body, K.box(TW, TH, TD, 0.002), [0, -TH / 2, 0]);                                              // the feed tower
    b.add('root', 'steel', trim, K.box(TW + 0.004, 0.008, TD + 0.004, 0.002), [0, -0.016, 0]);                                 // its collar
    b.add('root', 'plastic', Co.body, K.cyl(R, DW, 28), [0, yc, zc], SX);                                                      // the drum
    [-1, 1].forEach(function (sx) {
      b.add('root', 'plastic', Co.body, K.cyl(R - 0.004, 0.004, 28), [sx * (DW / 2 + 0.002), yc, zc], SX);                     // the face plates
      b.add('root', 'plastic', Co.body, ring(R - 0.004, R - 0.011, 0.004, 28), [sx * (DW / 2 + 0.005), yc, zc], SX);            // their raised rims
      b.add('root', 'steel', trim, K.cyl(R + 0.0012, 0.004, 28), [sx * DW / 4, yc, zc], SX, { noWear: true });                  // the seam bands
    });
    // the winding knob on the left face: a hub, a ridged knob, a cap
    b.add('root', 'plastic', Co.body, K.cyl(0.02, 0.006, 20), [-(DW / 2 + 0.007), yc, zc], SX);
    knurl(b, knob, -(DW / 2 + 0.014), yc, zc, 0.012, 0.01, 'x', 16);
    b.add('root', 'steel', trim, K.cyl(0.0065, 0.004, 12), [-(DW / 2 + 0.021), yc, zc], SX);
    // the stepped block over the drum's top, joining the tower
    b.add('root', 'plastic', Co.body, K.box(DW * 0.86, 0.026, 0.066, 0.004), [0, yc + R - 0.006, zc + 0.006]);
    b.add('root', 'plastic', Co.body, K.box(DW * 0.62, 0.012, 0.046, 0.003), [0, yc + R + 0.012, zc + 0.012]);
    [-1, 1].forEach(function (sx) { b.add('root', 'steel', trim, K.box(0.0012, 0.01, 0.05, 0.0004), [sx * DW * 0.43, yc + R - 0.006, zc + 0.006], null, { noWear: true }); }); // its side grooves
    // the latch at the front foot
    b.add('root', 'steel', trim, K.box(0.03, 0.012, 0.014, 0.002), [0, yc - R + 0.012, zc - R + 0.006]);
    b.add('root', 'steel', knob, K.cyl(0.0035, 0.034, 8), [0, yc - R + 0.012, zc - R - 0.002], SX);
    var g = b.build('drumMag');
    var glowM = new THREE.MeshBasicMaterial({ color: Co.glow || 0x3fd0dc });
    var LL = 0.064, lineG = new THREE.BoxGeometry(0.0012, 0.004, LL); lineG.translate(0, 0, -LL / 2);
    var line = new THREE.Mesh(lineG, glowM); line.name = 'drumLight'; line.position.set(-(DW / 2 + 0.0047), yc - 0.036, zc + LL / 2); g.add(line);
    g.userData.gauge = line;
    g.userData.len = -(yc - R); return g;
  }
  // 2026-11-29 (Laurent, a photo of a gold compact rifle: "the drum's cylindrical shape should be rotate 90 degrees so it circular shape is aligned
  // with the barrel of the gun, not perpendicular to it"): look 'side' turned a quarter turn about the vertical, its round faces front and back.
  // The feed tower stays in the magwell; the knob and its hub on the front face (toward the muzzle, like the photo's hub), the seam bands round
  // the drum, the stepped block over its top running along the gun, the latch under the front face. The cyan light line (the rounds-left gauge,
  // drumGauge, scales z) runs along the drum's left side, shortening toward the rear. Origin at the top of the magazine in the magwell, down -y,
  // forward -z.
  function magDrumFront(d, o) {
    var b = K.builder(), Co = C(d);
    var TW = 0.024, TD = 0.044, TH = 0.046, R = 0.058, DW = 0.078, zc = -0.012, yc = -TH - R + 0.016;
    var trim = Co.trim || 'frame', knob = Co.knob || trim, SX = [0, PI / 2, 0], fz = zc - DW / 2; // fz: the front face
    b.add('root', 'plastic', Co.body, K.box(TW, TH, TD, 0.002), [0, -TH / 2, 0]);                                              // the feed tower
    b.add('root', 'steel', trim, K.box(TW + 0.004, 0.008, TD + 0.004, 0.002), [0, -0.016, 0]);                                 // its collar
    b.add('root', 'plastic', Co.body, K.cyl(R, DW, 28), [0, yc, zc]);                                                          // the drum, axis along the barrel
    [-1, 1].forEach(function (sz) {
      b.add('root', 'plastic', Co.body, K.cyl(R - 0.004, 0.004, 28), [0, yc, zc + sz * (DW / 2 + 0.002)]);                     // the face plates
      b.add('root', 'plastic', Co.body, ring(R - 0.004, R - 0.011, 0.004, 28), [0, yc, zc + sz * (DW / 2 + 0.005)]);            // their raised rims
      b.add('root', 'steel', trim, K.cyl(R + 0.0012, 0.004, 28), [0, yc, zc + sz * DW / 4], null, { noWear: true });            // the seam bands
    });
    // the winding knob on the front face: a hub, a ridged knob, a cap
    b.add('root', 'plastic', Co.body, K.cyl(0.02, 0.006, 20), [0, yc, fz - 0.007]);
    knurl(b, knob, 0, yc, fz - 0.014, 0.012, 0.01, 'z', 16);
    b.add('root', 'steel', trim, K.cyl(0.0065, 0.004, 12), [0, yc, fz - 0.021]);
    // the stepped block over the drum's top, joining the tower, running along the gun
    b.add('root', 'plastic', Co.body, K.box(0.066, 0.026, DW * 0.86, 0.004), [0, yc + R - 0.006, zc]);
    b.add('root', 'plastic', Co.body, K.box(0.046, 0.012, DW * 0.62, 0.003), [0, yc + R + 0.012, zc]);
    [-1, 1].forEach(function (sx) { b.add('root', 'steel', trim, K.box(0.0012, 0.01, DW * 0.64, 0.0004), [sx * 0.0332, yc + R - 0.006, zc], null, { noWear: true }); }); // its side grooves
    // the latch under the front face
    b.add('root', 'steel', trim, K.box(0.03, 0.012, 0.014, 0.002), [0, yc - R + 0.01, fz - 0.002]);
    b.add('root', 'steel', knob, K.cyl(0.0035, 0.034, 8), [0, yc - R + 0.01, fz - 0.01], SX);
    var g = b.build('drumMag');
    var glowM = new THREE.MeshBasicMaterial({ color: Co.glow || 0x3fd0dc });
    var LL = 0.064, lineG = new THREE.BoxGeometry(0.0012, 0.004, LL); lineG.translate(0, 0, -LL / 2);
    var line = new THREE.Mesh(lineG, glowM); line.name = 'drumLight'; line.position.set(-(R + 0.0026), yc - 0.012, zc + LL / 2); g.add(line);
    g.userData.gauge = line;
    g.userData.len = -(yc - R); return g;
  }
  // Ergo Grip: a big fixed stock with an open triangle. A straight comb from the joint to the butt, a tall butt with a rubber pad, a lower leg
  // that runs from the heel forward and down to a foot just behind the gun's grip, a large window between them; a QD socket, a sling slot near
  // the butt, a dark inset on the butt's side, the steel hinge block at the joint.
  function stockErgoOpen(d, o) {
    var b = K.builder(), Co = C(d), L = (o && o.len) || 0.24, i, SIDE = [0, PI / 2, 0], panel = Co.panel || 'sciDark';
    b.add('root', 'plastic', Co.body, holeProfile(
      [[0.016, 0.018], [L - 0.012, 0.024], [L - 0.012, -0.1], [L - 0.03, -0.106], [0.07, -0.15], [0.05, -0.158], [0.03, -0.152], [0.026, -0.13], [0.03, -0.04], [0.016, -0.028]],
      [[0.05, 0.0], [L - 0.04, 0.004], [L - 0.04, -0.075], [0.07, -0.126], [0.05, -0.122]], 0.032, 0.004));
    b.add('root', 'steel', Co.trim, K.box(0.036, 0.046, 0.02, 0.003), [0, -0.005, 0.008]);                                      // the hinge block
    [[0.008, 0.004], [-0.018, 0.004], [0.008, 0.013], [-0.018, 0.013]].forEach(function (p) { [1, -1].forEach(function (s) { b.add('root', 'steel', Co.trim, K.cyl(0.0022, 0.0012, 6), [s * 0.0186, p[0], p[1]], SIDE); }); });
    [1, -1].forEach(function (s) {
      b.add('root', 'polymer', panel, K.profile([[L - 0.046, 0.016], [L - 0.018, 0.018], [L - 0.018, -0.03], [L - 0.04, -0.014]], 0.0012, 0.0002), [s * 0.0162, 0, 0], null, { noWear: true }); // the dark inset on the butt
      b.add('root', 'steel', Co.trim, K.cyl(0.0055, 0.003, 10), [s * 0.0165, -0.012, 0.03], SIDE);                             // QD sockets by the joint
      b.add('root', 'polymer', 'polymer', K.cyl(0.003, 0.0034, 8), [s * 0.0165, -0.012, 0.03], SIDE, { noWear: true });
      b.add('root', 'polymer', 'polymer', K.box(0.0006, 0.0008, L - 0.09), [s * 0.0162, 0.016, L * 0.5], [-0.02, 0, 0], { noWear: true }); // a panel line along the comb
      b.add('root', 'polymer', 'polymer', K.box(0.0006, 0.0008, L - 0.12), [s * 0.0162, -0.126, (L + 0.06) / 2], [-Math.atan2(0.044, L - 0.1), 0, 0], { noWear: true }); // and along the diagonal leg
    });
    b.add('root', 'polymer', 'polymer', K.box(0.034, 0.005, 0.014, 0.002), [0, -0.05, L - 0.026], null, { noWear: true });   // the sling slot through the butt
    b.add('root', 'polymer', Co.pad, K.box(0.034, 0.008, 0.03, 0.003), [0, -0.153, 0.049], [0.1, 0, 0]);                       // a rubber foot under the pillar
    for (i = 0; i < 4; i++) b.add('root', 'polymer', 'polymer', K.box(0.033, 0.0015, 0.016, 0.0003), [0, -0.08 - i * 0.014, 0.0285], [0, 0, 0], { noWear: true }); // grip ribs on the pillar's front
    // the butt: a steel spacer, a ribbed rubber pad, two screws
    b.add('root', 'steel', Co.trim, K.box(0.034, 0.132, 0.003, 0.0008), [0, -0.044, L - 0.0105]);
    b.add('root', 'polymer', Co.pad, K.box(0.037, 0.134, 0.01, 0.003), [0, -0.044, L - 0.004]);
    for (i = 0; i < 6; i++) b.add('root', 'polymer', Co.pad, K.box(0.038, 0.0025, 0.011, 0.0006), [0, 0.012 - i * 0.022, L - 0.004], null, { noWear: true });
    [0.004, -0.09].forEach(function (y) { b.add('root', 'steel', Co.trim, K.cyl(0.0025, 0.0015, 6), [0, y, L + 0.0015]); });
    var g = b.build('ergoGrip'); g.userData.len = L; return g;
  }
  // Predator Stock (2026-11-21 polish): an angular wedge frame. Hinge block, a top bar with a dark inset panel, grip texture and an amber
  // line, a low rubber cheek pad at its rear, a front web with lightening holes and screws, steel gussets bolted at the joints, a lower
  // strut with a ribbed rail and a sling loop, panel lines, a ribbed rubber butt pad on a spacer.
  function stockPredator(d, o) {
    var b = K.builder(), Co = C(d), L = (o && o.len) || 0.24, i, panel = Co.panel || 'sciDark', ta = -0.06, sa = 0.2;
    function onTop(z) { return 0.012 - Math.tan(-ta) * (z - L / 2); }   // the top bar's centre height at z (it slopes down to the rear)
    function onStrut(z) { return -0.038 - Math.tan(sa) * (z - L * 0.48); }
    sHinge(b, Co, -0.01, 0.044);
    b.add('root', 'paint', Co.body, K.box(0.03, 0.014, L, 0.0025), [0, 0.012, L / 2], [ta, 0, 0]);               // the top bar
    b.add('root', 'paint', panel, K.box(0.031, 0.008, L * 0.5, 0.001), [0, onTop(L * 0.45), L * 0.45], [ta, 0, 0]);
    for (i = 0; i < 6; i++) [1, -1].forEach(function (s) { b.add('root', 'paint', panel, K.box(0.0014, 0.005, 0.009, 0.0005), [s * 0.0158, onTop(L * 0.26 + i * L * 0.075), L * 0.26 + i * L * 0.075]); });
    if (Co.accent) [1, -1].forEach(function (s) { b.add('root', 'paint', Co.accent, K.box(0.0008, 0.0016, L * 0.7, 0.0003), [s * 0.0153, onTop(L / 2) - 0.0055, L / 2], [ta, 0, 0], { noWear: true }); });
    b.add('root', 'polymer', Co.pad, K.box(0.03, 0.006, L * 0.26, 0.002), [0, onTop(L * 0.78) + 0.009, L * 0.78], [ta, 0, 0]); // low cheek pad
    b.add('root', 'paint', Co.body, K.box(0.024, 0.012, L * 0.95, 0.002), [0, -0.038, L * 0.48], [sa, 0, 0]);     // the lower strut
    for (i = 0; i < 5; i++) b.add('root', 'steel', Co.trim, K.box(0.026, 0.003, 0.006), [0, onStrut(L * 0.3 + i * L * 0.06) - 0.0075, L * 0.3 + i * L * 0.06], [sa, 0, 0]);
    sLine(b, 0.0122, -0.038, L * 0.48, L * 0.8, sa);
    b.add('root', 'paint', Co.body, K.box(0.026, 0.07, 0.012, 0.002), [0, -0.012, L * 0.28]);                     // the front web
    [0.004, -0.026].forEach(function (y) { b.add('root', 'polymer', 'polymer', K.cyl(0.0065, 0.0262, 10), [0, y, L * 0.28], SIDEX, { noWear: true }); });
    sScrew(b, Co, 0.0135, -0.04, L * 0.28, 0.0018);
    [[onTop(L * 0.28) - 0.012, L * 0.28 + 0.012], [onStrut(L * 0.28) + 0.01, L * 0.28 + 0.012], [onTop(L - 0.024) - 0.01, L - 0.024], [onStrut(L - 0.04) + 0.008, L - 0.024]].forEach(function (p) {
      b.add('root', 'steel', Co.trim, K.box(0.0275, 0.016, 0.012, 0.001), [0, p[0], p[1]]);                  // flat gusset plates at the joints
      sScrew(b, Co, 0.0142, p[0], p[1], 0.0018);
    });
    sButt(b, Co, L - 0.017, -0.036, 0.036, 0.098, 0.013);
    sLoop(b, Co, onStrut(L * 0.62) - 0.008, L * 0.62);
    var g = b.build('predator'); g.userData.len = L; return g;
  }
  // Light Stock (2026-11-21 polish): two thin rods and a small plate. Hinge block, knurled bands and end ferrules on the rods, a cord wrap
  // on the upper rod, a screwed cross brace, a steel butt plate with lightening holes and a ribbed rubber pad, a sling loop.
  function stockLight(d, o) {
    var b = K.builder(), Co = C(d), L = (o && o.len) || 0.24, ang = Math.atan2(0.07, L), i;
    function lowY(z) { return -0.03 - 0.07 * (z - L / 2) / L; }
    sHinge(b, Co, -0.012, 0.044);
    b.add('root', 'steel', Co.body, K.cyl(0.0042, L, 8), [0, 0.006, L / 2]);                                       // the upper rod
    b.add('root', 'steel', Co.body, K.cyl(0.0042, Math.hypot(L, 0.07), 8), [0, -0.03, L / 2], [ang, 0, 0]);        // the lower rod
    b.add('root', 'steel', Co.trim, K.cyl(0.0048, 0.014, 8), [0, 0.006, 0.024], [0, PI / 2, 0]);                  // the joint
    [0.03, L - 0.03].forEach(function (z) { b.add('root', 'steel', Co.trim, K.cyl(0.0052, 0.008, 8), [0, 0.006, z]); b.add('root', 'steel', Co.trim, K.cyl(0.0052, 0.008, 8), [0, lowY(z), z], [ang, 0, 0]); });
    for (i = 0; i < 8; i++) b.add('root', 'polymer', 'polymer', K.cyl(0.0052, 0.004, 8), [0, 0.006, L * 0.42 + i * 0.006]); // cord wrap
    for (i = 0; i < 3; i++) b.add('root', 'steel', Co.trim, K.cyl(0.0048, 0.002, 8), [0, lowY(L * 0.35 + i * 0.006), L * 0.35 + i * 0.006], [ang, 0, 0]); // knurled band
    var bz = L * 0.66, by0 = 0.006, by1 = lowY(bz);                                                                  // cross brace
    b.add('root', 'steel', Co.trim, K.box(0.006, by0 - by1, 0.008, 0.001), [0, (by0 + by1) / 2, bz]);
    sScrew(b, Co, 0.0035, by0 - 0.004, bz, 0.0015); sScrew(b, Co, 0.0035, by1 + 0.004, bz, 0.0015);
    b.add('root', 'steel', Co.trim, K.box(0.026, 0.088, 0.003, 0.0008), [0, -0.034, L - 0.012]);                 // steel butt plate
    [-0.012, -0.05].forEach(function (y) { b.add('root', 'polymer', 'polymer', K.box(0.012, 0.012, 0.0032, 0.003), [0, y, L - 0.012], null, { noWear: true }); });
    sButt(b, Co, L - 0.0105, -0.034, 0.026, 0.085, 0.008);
    sLoop(b, Co, lowY(L - 0.05) - 0.006, L - 0.05);
    var g = b.build('lightStock'); g.userData.len = L; return g;
  }


  // ---- 2026-11-29 (Laurent picked them from Claude's proposals): Booster, Twin Clip, Stub Grip, Bracer Stock. Shapes [CLAUDE] ----
  // 2026-11-29 (Laurent's picture): the Booster is a white can: a black base with a flange on the barrel, a thin red line, a white body with two
  // staggered rows of round holes, a domed front cap with a seam, a dark bore in the dome, a small warning triangle and two dark lines where the
  // stencil text would be (no lettering). Origin at the rear face on the barrel axis, toward -z [CLAUDE: sizes]
  function radial(geo, a) { geo.rotateY(PI / 2); geo.rotateZ(a); return geo; } // a part along z turned to stand out from the can at angle a
  function booster(d) {
    var b = K.builder(), Co = C(d), L = LEN.Booster, R = 0.0165, i, k;
    var zb = -0.022, zw = -0.061;                                                                                          // the base's front, the white body's front
    b.add('root', 'steel', Co.trim, K.cyl(R + 0.0018, 0.004, 18), [0, 0, -0.002]);                                         // the flange
    b.add('root', 'steel', Co.trim, K.cyl(R, -zb - 0.004, 18), [0, 0, (zb - 0.004) / 2]);                                  // the black base
    b.add('root', 'steel', Co.knob, K.cyl(R + 0.0002, 0.0012, 18), [0, 0, -0.012], null, { noWear: true });                // a groove round it
    b.add('root', 'paint', Co.accent, K.cyl(R + 0.0003, 0.0022, 18), [0, 0, zb - 0.0011], null, { noWear: true });        // the red line
    b.add('root', 'plastic', Co.body, K.cyl(R, zb - zw - 0.0022, 18), [0, 0, (zb - 0.0022 + zw) / 2], null, { noWear: true });                       // the white body
    b.add('root', 'paint', Co.knob, K.cyl(R + 0.0002, 0.0008, 18), [0, 0, zw + 0.0004], null, { noWear: true });           // the dome's seam
    var dome = new THREE.SphereGeometry(R, 18, 6, 0, PI * 2, 0, PI / 2); dome.rotateX(-PI / 2); dome.scale(1, 1, 0.62); dome = dome.toNonIndexed(); dome.userData.round = true;
    b.add('root', 'plastic', Co.body, dome, [0, 0, zw], null, { noWear: true });                                                                     // the domed front cap
    b.add('root', 'steel', Co.knob, K.cyl(0.0052, 0.003, 12), [0, 0, zw - R * 0.62 + 0.0008]);                              // the bore in the dome
    for (k = 0; k < 2; k++) for (i = 0; i < 6; i++) {                                                                     // two staggered rows of holes
      var a = (i + k * 0.5) / 6 * PI * 2, rr = R - 0.0004;
      b.add('root', 'paint', Co.knob, radial(K.cyl(k ? 0.0031 : 0.0026, 0.0012, 10), a), [Math.cos(a) * rr, Math.sin(a) * rr, zw + 0.011 + k * 0.011], null, { noWear: true });
    }
    var tri = new THREE.CylinderGeometry(0.0028, 0.0028, 0.0006, 3).toNonIndexed(); tri.rotateY(PI / 6); tri.rotateZ(-PI / 2); tri.rotateX(0); // a flat triangle facing +x
    b.add('root', 'paint', Co.warn, tri, [R + 0.0001, -0.004, zb - 0.0065], [0, 0, 0], { noWear: true });                 // the warning triangle
    [0, 0.0024].forEach(function (dy) { b.add('root', 'paint', Co.knob, K.box(0.0003, 0.0007, 0.009, 0.0001), [R + 0.0001, 0.0035 + dy, zb - 0.0075], null, { noWear: true }); }); // the stencil lines
    var g = b.build('booster'); g.userData.len = L; return g;
  }
  function magTwin(d, o) { // origin at the bottom face of the magazine: a steel coupler round the gun's clip and a second clip beside it, to the right (+x)
    var b = K.builder(), Co = C(d), w = (o && o.w) || 0.028, dd = (o && o.d) || 0.04, H = 0.068, gap = 0.004, x2 = w + gap, i;
    b.add('root', 'polymer', Co.body, K.box(w, H, dd, 0.0015), [x2, H / 2 - 0.006, 0]);                                   // the second clip, its feed lips level with the first one's body
    for (i = 0; i < 3; i++) b.add('root', 'polymer', Co.body, K.box(w + 0.0012, 0.003, dd - 0.006, 0.0005), [x2, 0.008 + i * 0.016, 0], null, { noWear: true }); // its ribs
    b.add('root', 'steel', 'brass', K.box(w * 0.5, 0.004, dd * 0.7, 0.001), [x2, H - 0.004, 0.002]);                        // the top round
    b.add('root', 'steel', Co.trim, K.box(w + 0.003, 0.005, dd + 0.003, 0.0012), [x2, -0.0085, 0]);                         // its floor plate
    b.add('root', 'steel', Co.trim, K.box(w + 0.003, 0.005, dd + 0.003, 0.0012), [0, -0.0025, 0]);                          // the gun's clip's floor plate
    [0.012, 0.042].forEach(function (y) { b.add('root', 'steel', Co.trim, K.box(w * 2 + gap + 0.006, 0.008, dd * 0.5, 0.0015), [x2 / 2, y, 0]); }); // the two coupler clamps
    [0.012, 0.042].forEach(function (y) { b.add('root', 'steel', Co.knob || Co.trim, K.cyl(0.0028, 0.004, 8), [x2 + w / 2 + 0.004, y, 0], [0, PI / 2, 0]); }); // their screws
    if (Co.accent) b.add('root', 'polymer', Co.accent, K.box(w + 0.0014, 0.005, dd + 0.0014, 0.0005), [x2, 0.027, 0], null, { noWear: true }); // a band on the spare
    var g = b.build('twinClip'); g.userData.len = 0.011; return g;
  }
  function stubGrip(d) { // origin on the rail; a short fat stub, hangs 0.05 m
    var b = K.builder(), Co = C(d), i;
    b.add('root', 'paint', Co.body, K.box(0.024, 0.008, 0.032, 0.0012), [0, -0.004, 0]);                                   // the rail clamp
    b.add('root', 'steel', Co.trim, K.cyl(0.003, 0.028, 8), [0, -0.004, 0.0], [0, PI / 2, 0]);                             // its bolt
    b.add('root', 'polymer', 'polymer', K.box(0.03, 0.038, 0.03, 0.009), [0, -0.027, 0]);                                  // the stub
    for (i = 0; i < 3; i++) b.add('root', 'polymer', Co.body, K.box(0.031, 0.0025, 0.031, 0.0008), [0, -0.017 - i * 0.009, 0], null, { noWear: true }); // grip bands
    b.add('root', 'steel', Co.trim, K.cyl(0.0125, 0.006, 10), [0, -0.047, 0], [PI / 2, 0, 0]);                              // the round end cap
    if (Co.accent) b.add('root', 'paint', Co.accent, K.cyl(0.0127, 0.0016, 10), [0, -0.0445, 0], [PI / 2, 0, 0], { noWear: true }); // a band on it
    var g = b.build('stubGrip'); g.userData.len = 0.05; return g;
  }
  // The Bracer Stock: a skeleton frame (top and bottom bars), a tall cheek rest on two posts with a knurled lock, a wide butt pad with
  // brace plates on its sides that wrap the shoulder, a sling loop
  function stockBracer(d, o) {
    var b = K.builder(), Co = C(d), L = (o && o.len) || 0.24;
    sHinge(b, Co, -0.012, 0.04);
    b.add('root', 'polymer', Co.body, K.box(0.026, 0.014, L - 0.03, 0.004), [0, 0.004, 0.015 + (L - 0.03) / 2]);          // the top bar
    b.add('root', 'polymer', Co.body, K.box(0.024, 0.012, L - 0.05, 0.004), [0, -0.05, 0.03 + (L - 0.05) / 2], [0.08, 0, 0]); // the bottom bar, sloping down to the pad
    b.add('root', 'polymer', Co.body, K.box(0.024, 0.06, 0.014, 0.003), [0, -0.022, 0.03]);                                // the front upright
    sLine(b, 0.0132, 0.004, L * 0.5, L - 0.08);
    if (Co.accent) [1, -1].forEach(function (s) { b.add('root', 'paint', Co.accent, K.box(0.0008, 0.0016, L * 0.35, 0.0003), [s * 0.0133, 0.0, L * 0.5], null, { noWear: true }); });
    [-0.02, 0.02].forEach(function (dz) { b.add('root', 'steel', Co.trim, K.cyl(0.003, 0.026, 8), [0, 0.022, L * 0.5 + dz], [PI / 2, 0, 0]); }); // the cheek rest's posts
    b.add('root', 'polymer', Co.pad, K.box(0.03, 0.012, 0.085, 0.005), [0, 0.04, L * 0.5]);                                 // the cheek rest
    knurl(b, Co.trim, 0.016, 0.022, L * 0.5, 0.005, 0.008, 'x', 8);                                                          // its lock knob
    b.add('root', 'steel', Co.trim, K.box(0.03, 0.08, 0.012, 0.002), [0, -0.022, L - 0.036]);                                // the rear frame
    sButt(b, Co, L - 0.03, -0.026, 0.04, 0.11, 0.028);
    [1, -1].forEach(function (s) { b.add('root', 'polymer', Co.pad, K.box(0.006, 0.07, 0.03, 0.002), [s * 0.022, -0.026, L - 0.006], [0, s * 0.35, 0]); }); // the brace plates
    sLoop(b, Co, -0.056, L * 0.6);
    var g = b.build('bracer'); g.userData.len = L; return g;
  }

  var MAKERS = { Reflex: reflex, Tube: tube, Scope: scope, Holo: holo, Suppressor: suppressor, Silencer: silencer, Muffle: muffle, Compensator: compensator, FlashHider: flashHider, Choke: choke,
    MagExt: magExt, MagDrum: magDrum, MagFast: magFast, Foregrip: foregrip, AngledGrip: angledGrip, WeightedGrip: weightedGrip, SideGrip: sideGrip, Laser: laser, Light: light, StockElbow: stockElbow, StockErgo: stockErgo, StockPredator: stockPredator, StockLight: stockLight,
    Booster: booster, MagTwin: magTwin, StubGrip: stubGrip, StockBracer: stockBracer }; // 2026-11-29
  var SIGHTS = { Reflex: 1, Tube: 1, Scope: 1, Holo: 1 };
  function make(attId, o) {
    var d = def(attId); if (!d || !MAKERS[d.model]) return null;
    var g = SIGHTS[d.model] ? MAKERS[d.model](d, o && o.riser) : MAKERS[d.model](d, o || {});
    g.userData.attId = attId;
    if (o && o.sy) g.scale.y = o.sy; // a short brace on a pistol: the same stock, less tall and narrower
    if (o && o.sx) g.scale.x = o.sx;
    return g;
  }
  function centre(attId, r) { var d = def(attId); return (CENTRE[d && d.model] || CENTRE.Tube) + (r || 0); }
  function muzzleLen(attId) { var d = def(attId); return d && LEN[d.model] || 0; }

  // ---- Mounting on a gun ----
  function pivotOf(gun, p) { var P = gun.userData.parts || {}; return p && p !== 'root' && P[p] ? P[p] : gun; }
  function restOffset(gun, node) {
    var o = new THREE.Vector3(), n = node;
    while (n && n !== gun) { // the pivot's rest place, kept the first time (a slide may be moving later on)
      if (!n.userData.restPos) n.userData.restPos = n.position.clone();
      o.add(n.userData.restPos); n = n.parent;
    }
    return o;
  }
  function mountOn(gun, id, attach) {
    var A = AC(), V = CONFIG.weaponModels.views, ud = gun.userData, have = ud.attachObjs || (ud.attachObjs = {}), sightAt = null;
    attach = AttachRules.fix(A, attach); // an older save's laser or light in 'mag' goes to 'tactical' (2026-11-21)
    if (!ud.restKept) { for (var pk in ud.parts || {}) { var pn = ud.parts[pk]; if (pn !== gun && !pn.userData.restPos) pn.userData.restPos = pn.position.clone(); } ud.restKept = true; } // call once right after the build
    var P = ud.parts || {}, muzzleExtra = 0;
    A.slots.forEach(function (slot) {
      var want = attach && attach[slot], m = want ? AttachRules.mount(A, V, id, slot, want) : null, cur = have[slot], ok = !!m && AttachRules.fits(A, V, id, want);
      var token = ok ? want + '|' + (m.riser || 0) + '|' + (m.len || 0) + '|' + (m.w || 0) : '';
      if (cur && (!ok || cur.userData.token !== token)) { cur.parent.remove(cur); delete have[slot]; cur = null; }
      var hb = ud.hiddenBy || (ud.hiddenBy = {}), hp = hb[slot] && P[hb[slot]];         // a part hidden by this slot's item (a stock, the Carbine P/Q rear sight): show it
      if (hp && (!ok || m.hide !== hb[slot])) { hp.visible = true; delete hb[slot]; if (slot === 'stock') ud.stockHidden = null; } // again unless an item that hides it is still on
      if (!ok) return;
      var d = def(want), par = pivotOf(gun, m.parent), off = restOffset(gun, par);
      if (!cur) {
        var opts = { riser: m.riser, len: m.len, r: m.r, sy: m.sy, sx: m.sx };
        if (d.mount === 'magwell') { // the magazine's bottom face (CONFIG.attachments.mounts), riding the magazine pivot
          opts.w = m.w; opts.d = m.d; opts.slope = m.slope || 0;
          cur = make(want, opts); if (!cur) return;
          cur.rotation.x = m.rot || 0;
          cur.position.set(m.at[0] - off.x, m.at[1] - off.y, m.at[2] - off.z);
        } else if (m.side) { // 2026-11-21 (Laurent): a Tactical item (laser, flashlight) on the gun's side: its clamp top (+y) turned to face the gun,
          var sd = A.tacticalSide === 1 ? 1 : -1;                                      // so the body stands out sideways; -1 = the left face
          cur = make(want, opts); if (!cur) return;
          cur.rotation.z = sd * PI / 2;
          cur.position.set(sd * Math.abs(m.at[0]) - off.x, m.at[1] - off.y, m.at[2] - off.z);
        } else {
          cur = make(want, opts); if (!cur) return;
          if (d.cant) cur.rotation.z = -d.cant; // 2026-11-29: a canted grip (the Side Grip): its foot leans toward the gun's left
          cur.position.set(m.at[0] - off.x, m.at[1] - off.y, m.at[2] - off.z);
        }
        cur.userData.token = token;
        cur.traverse(function (o) { o.layers.mask = gun.layers.mask; if (o.isMesh) { o.castShadow = ud.shadows !== false; } });
        par.add(cur); have[slot] = cur;
      }
      if (slot === 'sight') sightAt = [m.at[0], m.at[1] + cur.userData.centre, m.at[2]];
      if (slot === 'muzzle') muzzleExtra = cur.userData.len || 0;
      if (m.hide && P[m.hide]) { P[m.hide].visible = false; hb[slot] = m.hide; if (slot === 'stock') ud.stockHidden = { pivot: m.hide }; }
    });
    // 2026-11-21: a Mag item that replaces the magazine (the Drum Mag): the mag pivot's own meshes hide while it is on; the item rides the same pivot
    if (P.mag && P.mag !== gun) {
      var md = attach && attach.mag ? def(attach.mag) : null, swap = !!(md && md.replacesMag && have.mag);
      P.mag.children.forEach(function (c) { if (c.isMesh) c.visible = !swap; });
    }
    if (P.muzzle) { // the flash and the tracer start at the end of a muzzle device
      if (!ud.muzzleRest) ud.muzzleRest = P.muzzle.position.clone();
      P.muzzle.position.z = ud.muzzleRest.z - muzzleExtra;
    }
    return sightAt;
  }
  function aimFor(V, id, attach) {
    var A = AC(), sid = attach && attach.sight, m = sid ? AttachRules.mount(A, CONFIG.weaponModels.views, id, 'sight', sid) : null;
    if (!m || !AttachRules.fits(A, CONFIG.weaponModels.views, id, sid)) return null;
    var s = V.scale || 1;
    var E = AC().eyeDist && AC().eyeDist[def(sid).model], z = V.aim[2];
    if (E) z = -E - (m.at[2] + (AC().rearZ[def(sid).model] || 0)) * s;     // the sight's rear edge this far from the eye, so its window fills more of the view
    return [-m.at[0] * s, -(m.at[1] + centre(sid, m.riser)) * s, z];
  }
  // 2026-11-21 (Laurent, five steps): the Drum Mag's light line shows the ammo check's state of the magazine (Full, Over Half, Below Half,
  // Almost Empty, Empty), never the exact count. Called every frame for the gun in hand; cheap when nothing changed.
  function drumGauge(gun, mag, size) {
    var s = gun && gun.userData.attachObjs && gun.userData.attachObjs.mag, line = s && s.userData.gauge; if (!line || !window.AmmoCheckRules) return;
    var st = AmmoCheckRules.state(mag, size, CONFIG.ammoCheck), k = (AC().drumGauge || {})[st];
    if (k === undefined) k = 1;
    if (line.userData.st === st) return;
    line.userData.st = st; line.visible = k > 0; line.scale.z = Math.max(0.001, k);
  }
  function showDot(gun, k) {
    var s = gun && gun.userData.attachObjs && gun.userData.attachObjs.sight;
    if (s && s.userData.dot) s.userData.dot.visible = k >= AC().redDot.showFrom && !s.userData.dead; // dead: an Apex Sight with no battery (2026-11-28)
    if (s && s.userData.hideAimed) s.visible = k < AC().redDot.showFrom; // the Longsight is drawn as a screen overlay once you aim
    // 2026-11-22 (Laurent: "reduce the shine of the glass when aiming to 0"): the window's highlight fades to lens.aimShine of itself as you aim
    if (s) {
      var L = AC().redDot.lens, sf = AC().redDot.showFrom, f = Math.max(0, Math.min(1, (k - sf) / Math.max(0.001, 1 - sf))), m = 1 - f * (1 - (L.aimShine == null ? 1 : L.aimShine));
      var lenses = s.userData.lenses || (s.userData.lenses = []);
      if (!s.userData.lensesFound) { s.traverse(function (o) { if (o.name === 'lens' && o.material && o.material.specular) { o.userData.spec0 = o.material.specular.clone(); lenses.push(o); } }); s.userData.lensesFound = true; }
      lenses.forEach(function (o) { o.material.specular.copy(o.userData.spec0).multiplyScalar(m); });
    }
  }
  // The left hand on a Foregrip: the pistol's left-hand spec moved to the grip (a vertical grip below the rail), the elbow as the gun's own
  function leftGrip(id, attach) {
    var A = AC(), V = CONFIG.weaponModels.views, aid = attach && attach.grip, d = aid ? def(aid) : null; // the Grip slot (its own since 2026-11-29)
    if (!d || d.mount !== 'foregrip' || !AttachRules.fits(A, V, id, aid)) return null;
    var m = AttachRules.mount(A, V, id, 'grip', aid), view = V[id], M = window[view.model], own = M.grip(view.option).left, base = P9Model.grip().left;
    var top = [m.at[0], m.at[1] - 0.01, m.at[2]], ref = base.grip.top, dl = [top[0] - ref[0], top[1] - ref[1], top[2] - ref[2]];
    function sh(p) { return [p[0] + dl[0], p[1] + dl[1], p[2] + dl[2]]; }
    var y = top[1], hx = 0.0135, hf = 0.0135;
    if (d.cant) { // 2026-11-29: a canted grip (the Side Grip): the same hold turned with it about the grip's top (rows measured along the tilted axis)
      var c = Math.cos(d.cant), s = Math.sin(d.cant);
      function rz(p) { var dx = p[0] - top[0], dy = p[1] - top[1]; return [top[0] + dx * c + dy * s, top[1] - dx * s + dy * c, p[2]]; }
      function rv(v) { return [v[0] * c + v[1] * s, -v[0] * s + v[1] * c, v[2]]; }
      return { grip: { top: top, down: [-s, -c, 0], hx: hx, hf: hf, r: 0.006, along: true }, rows: [0.012, 0.029, 0.046, 0.062], side: 'left', off: 0, knuckleBack: 0.02,
        palm: rv([0.97, 0, -0.05]), thumb: base.thumb.map(sh).map(rz), thumbUp: rv([-0.7, 1, 0]), elbow: own.elbow };
    }
    return { grip: { top: top, down: [0, -1, 0], hx: hx, hf: hf, r: 0.006 }, rows: [y - 0.012, y - 0.029, y - 0.046, y - 0.062], side: 'left', off: 0, knuckleBack: 0.02,
      palm: [0.97, 0, -0.05], thumb: base.thumb.map(sh), thumbUp: [-0.7, 1, 0], elbow: own.elbow };
  }
  function laserOrigin(gun) { var s = gun && gun.userData.attachObjs && gun.userData.attachObjs.tactical; return s && s.userData.lens ? s : null; }
  // 2026-11-21 (Laurent, R1079): the lens a laser comes out of (the Laser Tip's, or the laser module on an XLS-6 Red Laser), or null.
  // Its parent's -z is the way the laser points (down the gun).
  function laserLens(gun) {
    var s = gun && gun.userData.attachObjs && gun.userData.attachObjs.tactical; if (!s) return null;
    return s.name === 'gunLight' ? s.userData.laserLens || null : s.userData.lens || null;
  }
  // 2026-11-21: the lens of a flashlight on the gun (an Object3D; the beam starts there and points down the gun's -z), or null
  function lightLens(gun) { var s = gun && gun.userData.attachObjs && gun.userData.attachObjs.tactical; return s && s.name === 'gunLight' ? s.userData.lens : null; }
  // On the shelf: the attachment alone, resting on the floor, centred
  // 2026-11-21 (Laurent): a Mag or Clip on the shelf is the gun's own magazine with the attachment on it: Mags look like the
  // Carbine's, Clips like the Whisper's (the first gun in its fits list, in the look Laurent picked), lying on its side
  function magItem(attId, d) {
    var wid = d.fits && d.fits[0], v = wid && CONFIG.weaponModels.views[wid], M = v && window[v.model];
    if (!M) return null;
    var gun = M.make(v.option), att = {}; att[d.slot] = attId;
    mountOn(gun, wid, att);
    var mag = gun.userData.parts && gun.userData.parts.mag; if (!mag || mag === gun) return null;
    mag.parent.remove(mag); mag.position.set(0, 0, 0); mag.rotation.set(0, 0, 0);
    var out = new THREE.Group(), inner = new THREE.Group();
    inner.add(mag); inner.rotation.z = PI / 2;                                             // on its side
    out.add(inner); out.updateMatrixWorld(true);
    var box = new THREE.Box3().setFromObject(inner), c = box.getCenter(new THREE.Vector3());
    inner.position.set(-c.x, -box.min.y, -c.z);
    return out;
  }
  function item(attId) {
    var d0 = def(attId);
    if (d0 && d0.mount === 'magwell' && !d0.replacesMag) { var mi = magItem(attId, d0); if (mi) return mi; }
    var g = make(attId); if (!g) return null;
    if (g.userData.dot) g.remove(g.userData.dot); // no dot on the shelf
    var d = def(attId), out = new THREE.Group(), inner = new THREE.Group();
    inner.add(g);
    if (d.mount === 'magwell') g.rotation.x = PI;                                          // a magazine piece stands on its plate
    if (d.shelfRot) g.rotation.set(d.shelfRot[0] * PI / 180, d.shelfRot[1] * PI / 180, d.shelfRot[2] * PI / 180); // 2026-11-29: an item turned to show its face on its own (the Drum Mag)
    out.add(inner); out.updateMatrixWorld(true);
    var box = new THREE.Box3().setFromObject(inner), c = box.getCenter(new THREE.Vector3());
    inner.position.set(-c.x, -box.min.y, -c.z);
    return out;
  }
  return { make: make, centre: centre, mountOn: mountOn, aimFor: aimFor, showDot: showDot, drumGauge: drumGauge, item: item, leftGrip: leftGrip, laserOrigin: laserOrigin, laserLens: laserLens, lightLens: lightLens, muzzleLen: muzzleLen };
})();
