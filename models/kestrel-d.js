// Kestrel D (3D Assets, 2026-11-29): from Laurent's picture of a grey and black compact PDW. Code model. In game since
// 2026-11-29 as look F (Orange PDW; CONFIG.weaponModels.views.smg.option); D, E and G stay in the viewer.
// Laurent's rules for it [FIXED]: no stock on the base gun (the picture's folding stock is left out; the Stock attachments
// fill that spot through the 'stock' mount at the back plate), the base magazine is the regular Clip model (the pistols'
// Clip: the Mag model, 2.4 by 3.4 by 11.2 cm, leaned 0.29 rad), and no grip attachment (no 'foregrip' mount).
// Shape [CLAUDE, from the picture]: an upper receiver with a long top rail, a slotted front block with three ports on top; a
// lower frame that drops in front into a magwell housing ahead of the trigger guard (the Clip loads there, leaning back like
// a pistol's) with a nose and hexagon recess, a wide guard joined to the housing, a steel bolt in the port.
// Colours (2026-11-29, Laurent's second picture, a white medical injector): gloss white upper with red chevrons along its top
// edge, satin steel lower and grip, a dark front block with two green glow bars on its face, a capsule window with a red and
// white cap, a red round button, a teal pill button, red lever and selector, a dark trigger.
// Same layout as look C: origin at the top of the pistol grip, bore y 0.048, rail top 0.084 (C's), sight line 0.095.
// Pivots: slide (bolt and charging knob), mag, stock (empty: the base gun has none), trigger, muzzle.
// Load after new-weapons-c.js (uses NewWeaponsC.vGrip) and before variation-x.js.
var KestrelD = (function () {
  var K = WeaponKit, PI = Math.PI, SIDE = [0, PI / 2, 0];
  var GRIP = [[0.040, 0.0], [-0.010, 0.0], [-0.008, -0.014], [0.022, -0.106], [0.072, -0.103], [0.044, 0.0]];
  var TRIG = [[0.004, 0.0], [0.0, -0.012], [0.003, -0.022], [0.007, -0.022], [0.005, -0.012], [0.008, 0.0]];
  var BY = 0.048, MUZ = -0.261;
  var MAGP = [0, -0.05, -0.11], MAGTOP = [0, 0.05, -0.015], LEAN = -0.29; // the Clip's top at gun [0, 0, -0.125]
  // 2026-11-29 recolour (Laurent's white medical injector picture): gloss white upper with red chevrons, satin steel lower and grip,
  // dark front block with two green glow bars, a capsule window, a red and a teal button
  var Bk = 'kesSteel', Dk = 'kesDark', Mr = 'sciRed';

  function torus(R, r) { var g = new THREE.TorusGeometry(R, r, 4, 10).toNonIndexed(); g.userData.round = true; return g; }
  function screws(b, pv, x, pts) { pts.forEach(function (p) { [1, -1].forEach(function (s) { b.add(pv, 'steel', 'steel', K.cyl(0.0022, 0.0015, 6), [s * x, p[1], p[0]], SIDE, { noWear: true }); }); }); }
  // a point y along the Clip's axis (down) from its top, in gun space
  function onClip(t) { var c = Math.cos(LEAN), s = Math.sin(LEAN); return [0, MAGP[1] + MAGTOP[1] - t * c, MAGP[2] + MAGTOP[2] - t * s]; }

  function make(o) { // o: { id, body (the upper's colour), mark (chevrons, buttons, capsule cap, lever) }
    var G = o.body, Mk = o.mark;
    var b = K.builder(), i;
    b.pivot('trigger', 'root', [0, -0.006, -0.026]);
    b.pivot('slide', 'root', [0, 0, 0]);
    b.pivot('mag', 'root', MAGP);
    b.pivot('muzzle', 'root', [0, BY, MUZ]);
    b.pivot('stock', 'root', [0, 0, 0]); // nothing on it: Stock attachments go on the back plate

    // The Clip (the pistols' Clip, Mag model look) in the magwell ahead of the guard
    NewWeapons.mag(b, 'mag', MAGTOP, 0.024, 0.112, 0.034, LEAN, null);

    // Grip: smooth satin steel
    b.add('root', 'steel', Bk, K.profile(GRIP, 0.032, 0.003));
    b.add('root', 'steel', Bk, K.box(0.034, 0.006, 0.05, 0.002), [0, -0.105, 0.047], [-0.05, 0, 0]); // flared base

    // Trigger (dark) and a wide guard joined forward to the magwell housing
    b.add('trigger', 'steel', Dk, K.profile(TRIG, 0.006, 0.001));
    b.add('root', 'steel', Bk, K.box(0.014, 0.007, 0.07, 0.002), [0, -0.038, -0.045]);
    b.add('root', 'steel', Bk, K.box(0.014, 0.034, 0.008, 0.002), [0, -0.022, -0.079], [0.12, 0, 0]);

    // Lower frame: satin steel, drops in front into the magwell housing, a nose with a hexagon recess
    b.add('root', 'steel', Bk, K.profile([[0.075, 0.034], [0.075, 0.004], [0.05, -0.008], [-0.072, -0.008], [-0.082, -0.03], [-0.168, -0.03], [-0.205, 0.0], [-0.205, 0.034]], 0.036, 0.003));
    b.add('root', 'steel', Bk, K.profile([[-0.08, -0.028], [-0.086, -0.054], [-0.15, -0.054], [-0.166, -0.028]], 0.038, 0.003)); // magwell housing
    b.add('root', 'steel', Bk, K.box(0.04, 0.008, 0.05, 0.002), onClip(0.06), [LEAN, 0, 0]);                                  // its flared lip
    b.add('root', 'steel', Bk, K.profile([[-0.162, -0.03], [-0.2, 0.0], [-0.214, -0.012], [-0.19, -0.046], [-0.162, -0.046]], 0.03, 0.003)); // nose
    [1, -1].forEach(function (s) {
      b.add('root', 'polymer', 'polymer', K.cyl(0.0085, 0.0012, 6), [s * 0.0152, -0.024, -0.186], SIDE, { noWear: true });   // hexagon recess
      b.add('root', 'polymer', 'polymer', K.box(0.0012, 0.004, 0.05), [s * 0.0186, -0.016, -0.12], null, { noWear: true });  // seam over the magwell
    });
    screws(b, 'root', 0.0185, [[0.06, 0.018], [-0.04, 0.016], [-0.1, -0.04], [-0.14, -0.04], [-0.19, 0.016]]);
    b.add('root', 'paint', Mr, K.box(0.004, 0.006, 0.012, 0.001), [-0.0195, 0.012, 0.012]);                                     // selector (left)

    // Upper receiver: light grey over the black lower, chamfered at the front top, stepped down to a slim tail behind the grip
    b.add('root', 'steel', G, K.profile([[0.12, 0.034], [0.12, 0.066], [0.07, 0.068], [0.055, 0.078], [-0.185, 0.078], [-0.2, 0.066], [-0.2, 0.034]], 0.038, 0.003));
    b.add('root', 'steel', Bk, K.box(0.034, 0.012, 0.05, 0.002), [0, 0.03, 0.098]); // the lower's tail under it
    [1, -1].forEach(function (s) {
      var x = s * 0.0195;
      // a capsule window (a steel capsule with a red and white cap in a dark slot), red chevrons along the top edge pointing
      // forward, a red round button and a teal pill button, panel lines
      b.add('root', 'polymer', 'polymer', K.box(0.0012, 0.016, 0.07), [x, 0.054, -0.12], null, { noWear: true });
      b.add('root', 'steel', 'steel', K.cyl(0.0062, 0.05, 10), [s * 0.0158, 0.054, -0.116]);
      b.add('root', 'paint', 'lysWhite', K.cyl(0.0064, 0.008, 10), [s * 0.0158, 0.054, -0.145]);
      b.add('root', 'paint', Mk, K.cyl(0.0065, 0.0025, 10), [s * 0.0158, 0.054, -0.145]);
      for (var c = 0; c < 9; c++) [1, -1].forEach(function (u) {
        b.add('root', 'paint', Mk, K.box(0.0012, 0.0028, 0.011), [x, 0.069 + u * 0.0034, -0.17 + c * 0.022], [-u * 0.55, 0, 0], { noWear: true });
      });
      b.add('root', 'paint', Mk, K.cyl(0.0042, 0.003, 10), [x, 0.046, -0.05], SIDE);
      b.add('root', 'ember', 'kesTeal', K.box(0.0016, 0.006, 0.016, 0.003), [x, 0.04, -0.165], null, { noWear: true });
      b.add('root', 'polymer', 'polymer', K.box(0.0012, 0.0008, 0.24), [x, 0.044, -0.06], null, { noWear: true });
      b.add('root', 'polymer', 'polymer', K.box(0.0012, 0.03, 0.0008), [x, 0.05, 0.05], null, { noWear: true });
    });
    screws(b, 'root', 0.0195, [[0.1, 0.05], [0.03, 0.07], [-0.03, 0.07], [-0.185, 0.044]]);
    // Ejection port (right) with the steel bolt in it; charging knob (right); red lever (left)
    b.add('root', 'polymer', 'polymer', K.box(0.0014, 0.016, 0.044), [0.0193, 0.056, -0.02], null, { noWear: true });
    b.add('slide', 'steel', 'steel', K.cyl(0.0065, 0.04, 10), [0.014, 0.056, -0.02]);
    b.add('slide', 'steel', 'steel', K.box(0.01, 0.009, 0.016, 0.002), [0.024, 0.066, 0.045]);
    b.add('root', 'paint', Mk, K.box(0.004, 0.006, 0.02, 0.001), [-0.0215, 0.07, -0.005], [0.25, 0, 0]);

    // Front block: dark, three ports on top and slots on the sides, two green glow bars on its face, the barrel crown out front
    b.add('root', 'steel', Dk, K.box(0.034, 0.034, 0.058, 0.003), [0, 0.05, -0.228]);
    [1, -1].forEach(function (s) { b.add('root', 'ember', 'kesGlow', K.box(0.004, 0.026, 0.002), [s * 0.0115, 0.05, -0.2575], null, { noWear: true }); });
    for (i = 0; i < 3; i++) {
      b.add('root', 'polymer', 'polymer', K.box(0.009, 0.0012, 0.009), [0, 0.0672, -0.212 - i * 0.016], null, { noWear: true });
      [1, -1].forEach(function (s) { b.add('root', 'polymer', 'polymer', K.box(0.0012, 0.006, 0.01), [s * 0.0172, 0.042, -0.212 - i * 0.016], null, { noWear: true }); });
    }
    b.add('root', 'steel', 'steel', K.cyl(0.0085, 0.006, 10), [0, BY, -0.259]);
    b.add('root', 'polymer', 'polymer', K.cyl(0.0045, 0.003, 10), [0, BY, MUZ], null, { noWear: true });

    // Top rail (top 0.084, as look C), its teeth, sights (line 0.095)
    b.add('root', 'steel', Dk, K.box(0.018, 0.006, 0.27, 0.001), [0, 0.081, -0.035]);
    for (i = 0; i < 10; i++) b.add('root', 'steel', Dk, K.box(0.02, 0.0025, 0.007), [0, 0.0845, 0.085 - i * 0.026]);
    b.add('root', 'steel', Dk, K.box(0.004, 0.011, 0.007, 0.001), [0, 0.0895, -0.165]);
    [1, -1].forEach(function (s) { b.add('root', 'steel', Dk, K.box(0.0065, 0.011, 0.008, 0.001), [s * 0.0068, 0.0895, 0.09]); });

    // Back plate: where a Stock attachment clamps on; a sling loop under it
    b.add('root', 'steel', Bk, K.box(0.04, 0.046, 0.008, 0.002), [0, 0.046, 0.124]);
    b.add('root', 'steel', Bk, K.box(0.026, 0.022, 0.012, 0.002), [0, 0.03, 0.132]);
    var t = torus(0.007, 0.0016); t.rotateY(PI / 2); b.add('root', 'steel', 'steel', t, [0, 0.01, 0.13]);

    var g = b.build('smg-' + o.id); g.userData.muzzle = g.userData.parts.muzzle; return g;
  }

  // The left hand round the magwell housing (no front handle, no grip attachment)
  function grip() { return { right: P9Model.grip().right, left: NewWeaponsC.vGrip([0, -0.03, -0.12], [-0.36, -0.34, 0.14]) }; }

  var M = SmgModel, mk = M.make, gr = M.grip;
  var LOOKS = {
    D: { body: 'kesWhite', mark: 'sciRed' },
    // 2026-11-29 (Laurent: "One Red, one orange, and one of a colour of your choosing") [CLAUDE: shades, the third colour, the mark colours]
    E: { body: 'kesRed', mark: 'kesWhite' },
    F: { body: 'kesOrange', mark: 'kesDark' },
    G: { body: 'kesCobalt', mark: 'kesOrange' }
  };
  M.options.D = { name: 'D. White PDW', note: 'From Laurent\'s two pictures (the PDW\'s shape, the medical injector\'s colours): a gloss white upper with red chevrons along its top edge and a dark top rail, a capsule window, a red and a teal button; a dark front block with two green glow bars; a satin steel lower that drops into a magwell ahead of the guard holding the regular Clip, a smooth steel grip. No stock (the Stock attachments go on the back plate), no grip attachment.' };
  M.options.E = { name: 'E. Red PDW', note: 'Look D in red: a gloss red upper with white chevrons, white capsule cap, button and lever; the same satin steel lower, dark front block with green glow bars and teal button.' };
  M.options.F = { name: 'F. Orange PDW', note: 'Look D in orange: a safety-orange upper with dark chevrons, a dark capsule cap, button and lever; the same satin steel lower, dark front block with green glow bars and teal button.' };
  M.options.G = { name: 'G. Cobalt PDW', note: 'Look D in cobalt blue (Claude\'s pick): a deep blue upper with orange chevrons, an orange capsule cap, button and lever; the same satin steel lower, dark front block with green glow bars and teal button.' };
  M.make = function (id) { if (LOOKS[id]) { var o = Object.assign({ id: id }, LOOKS[id]); return make(o); } return mk(id); };
  M.grip = function (id) { return LOOKS[id] ? grip() : gr(id); };
  return { make: make, grip: grip, clipBottom: function () { var p = onClip(0.118); return p; } };
})();
