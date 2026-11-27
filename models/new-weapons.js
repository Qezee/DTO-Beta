// The eight weapons of 2026-11-21 (Laurent's list): two look options each for Laurent to pick from (3D Assets). Code models.
// Shapes are Claude's proposals within his words; colours are keys of CONFIG.weaponModels.colours (placeholders).
// Every model: real size (1 unit = 1 m), forward = -z, up = +y, origin at the top of the pistol grip (the P-9's grip outline,
// so the right hand uses P9Model.grip().right). Each XModel.make(id) -> THREE.Group with userData.parts; .grip(id) -> { right, left };
// .options -> labels for the weapon viewer.
//
// Plasma (Laurent: "using the Plasma Charge model"; "Blaster like P-9", "Plasma Welder like Cutting Torch", "Pulse Cannon like
// Bulkhead"): built on the gun they look like (the P-9 magnum, the Cutting Torch D, the Bulkhead B), repainted, with the Plasma
// Charge cell (WeaponKit.plasmaCell) as the part that comes out on a reload and glowing 'plasma' parts (tinted by the Charge loaded).
//   BlasterModel      A on the P-9 R, B on the P-9 S. Pivots as the P-9 magnum plus mag (the full-size cell in a well in front of the guard, like the Arc Pistol).
//   WelderModel       A and B on the Torch D. Pivots as the Torch: tank (here the cell lying on top) comes off on a reload.
//   PulseCannonModel  A and B on the Bulkhead B. Pivots as the Bulkhead plus mag (the cell under the receiver, in front of the guard).
// Ballistic:
//   SmgModel          slide (charging handle), mag (the Mag model: CONFIG.attachments.looks.mag), stock, trigger, muzzle
//   RifleModel        slide (the bolt handle), shell (one loose round at the top port, shown on a reload), stock, trigger, muzzle
//   BullpupModel      slide (charging handle), mag (behind the grip), trigger, muzzle
//   SimplePistolModel slide, mag (the Clip, Mag model look), trigger, muzzle
//   PocketShotgunModel barrel (break-open, hinged under the breech like the Flare Pistol C), round (both shells), trigger, muzzle
var NewWeapons = (function () {
  var K = WeaponKit, PI = Math.PI;
  var GRIP = [[0.040, 0.0], [-0.010, 0.0], [-0.008, -0.014], [0.022, -0.106], [0.072, -0.103], [0.044, 0.0]];
  function hex(key) { return typeof key === 'number' ? key : CONFIG.weaponModels.colours[key]; }
  function finish(b, name) { var g = b.build(name); g.userData.muzzle = g.userData.parts.muzzle; return g; }
  function pistolGrip() { return P9Model.grip(); }
  function longGrip(y, a, z, elbow) { var L = PirateKit.leftHand(y, a, z); if (elbow) L.elbow = elbow; return { right: P9Model.grip().right, left: L }; }

  // ---- Repainting and adding parts to a model built elsewhere ----
  // repaint(gun, map, hideDecals): map = { colourKey: [kind, colourKey] | null (hide) }; colours not in the map keep their look
  function repaint(gun, map, hideDecals) {
    var byHex = {};
    for (var k in map) byHex[hex(k)] = map[k];
    gun.traverse(function (o) {
      if (!o.isMesh || !o.material || !o.material.userData) return;
      var kind = o.material.userData.kind, h = o.material.userData.hex;
      if (hideDecals && kind && kind.indexOf('decal:') === 0) { o.visible = false; return; } // painted marks (red hands, smears, LysCo)
      if (h === undefined || !(h in byHex)) return;
      var to = byHex[h];
      if (!to) { o.visible = false; return; }
      o.material = K.material(to[0], hex(to[1]));
      o.name = o.name.split(':')[0] + ':' + to[0];
    });
    return gun;
  }
  // graft(gun, fn): fn(b) adds parts with a builder whose pivots copy the gun's (same names, places), and may add pivots;
  // the new meshes join the gun's pivots, new pivots join the gun.
  function graft(gun, fn) {
    var P = gun.userData.parts, b = K.builder(), names = [];
    function parentName(g) { for (var n in P) if (P[n] === g.parent) return n === gun.name ? 'root' : n; return 'root'; }
    for (var n in P) if (P[n] !== gun && n !== 'root') { b.pivot(n, parentName(P[n]), P[n].position.toArray()); names.push(n); }
    fn(b);
    var g2 = b.build('graft'), Q = g2.userData.parts;
    Object.keys(Q).forEach(function (n) {
      var src = Q[n];
      if (n === 'root' || src === g2) { src.children.slice().forEach(function (c) { if (c.isMesh) gun.add(c); }); return; }
      if (P[n]) { src.children.slice().forEach(function (c) { if (c.isMesh) P[n].add(c); }); return; }
      var par = src.parent === g2 ? gun : P[src.parent.name] || gun; // a new pivot
      par.add(src); P[n] = src;
    });
    return gun;
  }
  function hideMeshes(group) { group.children.forEach(function (c) { if (c.isMesh) c.visible = false; }); }

  // ---- The Mag model (the Ext. Mag attachment's look: CONFIG.attachments.looks.mag): a ribbed body with a steel floor plate ----
  // top: the magazine's top centre in the pivot's space; h: length down its axis; rot: lean about x (+ = the bottom goes forward).
  // Returns the bottom face centre in the pivot's space (for the magwell mount).
  function mag(b, pivot, top, w, h, d, rot, accent) {
    var Co = CONFIG.attachments.looks.mag, r = rot || 0, c = Math.cos(r), s = Math.sin(r);
    function at(y, z) { return [top[0], top[1] + y * c - z * s, top[2] + y * s + z * c]; } // a point y down / z along, leaned
    b.add(pivot, 'polymer', Co.body, K.box(w, h, d, 0.0015), at(-h / 2, 0), [r, 0, 0]);
    for (var i = 0; i < 3; i++) b.add(pivot, 'polymer', Co.body, K.box(w + 0.0016, 0.0035, d - 0.006, 0.0005), at(-h + 0.012 + i * 0.009, 0), [r, 0, 0], { noWear: true });
    b.add(pivot, 'steel', Co.trim, K.box(w + 0.004, 0.006, d + 0.004, 0.0015), at(-h - 0.003, 0), [r, 0, 0]);
    if (accent) b.add(pivot, 'paint', accent, K.box(w + 0.0045, 0.0025, d + 0.0045, 0.0005), at(-h - 0.0015, 0), [r, 0, 0], { noWear: true });
    return at(-h - 0.006, 0);
  }
  function sightsPost(b, pivot, kind, colour, frontZ, rearZ, top, glow) {
    b.add(pivot, kind, colour, K.box(0.004, 0.007, 0.007, 0.001), [0, top - 0.0035, frontZ]);
    [1, -1].forEach(function (s) { b.add(pivot, kind, colour, K.box(0.0065, 0.007, 0.008, 0.001), [s * 0.0068, top - 0.0035, rearZ]); });
    if (glow) b.add(pivot, 'plasma', 'plasma', K.box(0.0016, 0.0016, 0.0016), [0, top - 0.0012, frontZ - 0.0036], null, { noWear: true });
  }
  function bore(b, pivot, y, z, r, x) { b.add(pivot, 'polymer', 'polymer', K.cyl(r, 0.003, 10), [x || 0, y, z], null, { noWear: true }); }

  // =================================================================== Blaster
  var Blaster = (function () {
    var OPTIONS = {
      A: { name: 'A. Plasma magnum', note: 'The P-9 magnum as it is (heavy barrel, fluted cylinder, bakelite grip), with glowing chamber mouths, a glowing emitter in the muzzle and a full-size Plasma Charge in a well in front of the trigger guard.' },
      B: { name: 'B. Sci magnum', note: 'The P-9 shrouded magnum (option S) in off-white and dark grey: the frame band glows, glowing chamber mouths and emitter, a full-size Plasma Charge in a well in front of the trigger guard.' }
    };
    // The Plasma Charge at full size (r 1.7 cm, 6.8 cm) in a well in front of the trigger guard, as on the Arc Pistol since its
    // 2026-11-21 rework (Laurent: the Charge "in its actual size"), so the Arc's reload (CONFIG.weaponAnim) fits: it drops straight down
    var WELL = [0, -0.009, -0.095], CR = 0.017, CH = 0.068;
    function plasmaBits(b, muzzleZ) {
      b.pivot('mag', 'root', WELL);
      b.add('root', 'steel', 'sciDark', K.box(0.026, 0.012, 0.05, 0.002), [0, 0.0, WELL[2]]);                    // fills the gap up to the barrel's underside
      b.add('root', 'steel', 'sciDark', K.box(0.03, 0.01, 0.046, 0.002), [0, WELL[1] + 0.003, WELL[2]]);        // the well block
      b.add('root', 'steel', 'sciDark', K.cyl(CR + 0.0035, 0.012, 14), [0, WELL[1] - 0.007, WELL[2]], [PI / 2, 0, 0]); // collar
      b.add('root', 'steel', 'steel', K.box(0.008, 0.007, 0.005, 0.001), [0, WELL[1] - 0.007, WELL[2] - CR - 0.005]); // release latch
      K.plasmaCell(b, 'mag', [0, 0.004 - CH / 2, 0], CR, CH);
      b.add('root', 'plasma', 'plasma', K.cyl(0.0058, 0.002, 10), [0, 0.03, muzzleZ + 0.0012], null, { noWear: true }); // emitter in the bore
      for (var i = 0; i < 6; i++) { var a = i * PI / 3 + PI / 2; b.add('cylinder', 'plasma', 'plasma', K.cyl(0.0038, 0.002, 8), [Math.cos(a) * 0.012, Math.sin(a) * 0.012, -0.0222], null, { noWear: true }); }
    }
    function A() { var g = P9Model.make('R'); g.name = 'blaster-A'; return graft(g, function (b) { plasmaBits(b, -0.205); }); }
    function B() {
      var g = repaint(P9Model.make('S'), { frame: ['plastic', 'sciWhite'], polymer: ['polymer', 'sciDark'], accent: ['plasma', 'plasma'], slide: ['steel', 'sciDark'] });
      g.name = 'blaster-B';
      return graft(g, function (b) {
        plasmaBits(b, -0.19);
        [1, -1].forEach(function (s) { b.add('root', 'plasma', 'plasma', K.box(0.0012, 0.003, 0.09), [s * 0.0136, 0.032, -0.135], null, { noWear: true }); }); // strips along the shroud
      });
    }
    var made = { A: A, B: B };
    return { make: function (id) { return (made[id] || A)(); }, grip: pistolGrip, options: OPTIONS };
  })();

  // =================================================================== Plasma Welder
  var Welder = (function () {
    var OPTIONS = {
      A: { name: 'A. Sci welder', note: 'The Cutting Torch D in off-white and dark grey, glowing bands, a blue pilot glow, and the Plasma Charge lying in a cradle on top where the fuel bottle was.' },
      B: { name: 'B. LysCo welder', note: 'The Cutting Torch D in its LysCo slate with the LysCo marks, blue bands instead of orange, a blue pilot glow, and the Plasma Charge on top in the bottle\'s straps.' }
    };
    function cell(b) {
      // the Plasma Charge at the size every Plasma gun uses (r 1.7 cm, 6.8 cm: Repeater, Coil, Arc), lying in a cradle where the bottle was,
      // terminal forward into the regulator
      b.add('tank', 'steel', 'sciDark', K.box(0.03, 0.02, 0.09, 0.002), [0, -0.026, 0.0]);                           // cradle down to the saddle
      K.plasmaCell(b, 'tank', [0, 0, 0.0], 0.017, 0.068, [-PI / 2, 0, 0]);
      [-0.022, 0.026].forEach(function (z) { b.add('tank', 'steel', 'sciDark', K.cyl(0.0195, 0.006, 12), [0, 0, z], null, { noWear: true }); }); // the straps
    }
    function make(sci) {
      var g = TorchModel.make('D'); g.name = sci ? 'welder-A' : 'welder-B';
      hideMeshes(g.userData.parts.tank);
      repaint(g, sci ? { lysBody: ['plastic', 'sciWhite'], lysSafety: ['plasma', 'plasma'], soot: ['steel', 'sciDark'], copper: ['steel', 'steel'], ember: ['plasma', 'plasma'] }
                     : { lysSafety: ['paint', 'cableBlue'], ember: ['plasma', 'plasma'] }, sci);
      g.userData.parts.tank.children.forEach(function (c) { c.visible = false; }); // repaint may have shown none; keep the bottle hidden
      return graft(g, function (b) {
        cell(b);
        if (!sci) b.add('root', 'plasma', 'plasma', K.box(0.0405, 0.0025, 0.2, 0.0005), [0, 0.0045, -0.035], null, { noWear: true }); // a glow line in the band
        [-0.2, -0.29].forEach(function (z) { b.add('root', 'plasma', 'plasma', K.cyl(0.0246, 0.004, 10), [0, 0.03, z], null, { noWear: true }); }); // glowing rings on the shroud
      });
    }
    var made = { A: function () { return make(true); }, B: function () { return make(false); } };
    return { make: function (id) { return (made[id] || made.A)(); }, grip: function () { return TorchModel.grip('D'); }, options: OPTIONS };
  })();

  // =================================================================== Pulse Cannon
  var PulseCannon = (function () {
    var OPTIONS = {
      A: { name: 'A. Sci cannon', note: 'The Bulkhead B shape in off-white and dark grey: the door slabs become clean panels, glowing stripes, three glowing rings round the shroud, a glowing emitter at the muzzle, the Plasma Charge cell under the receiver.' },
      B: { name: 'B. Hull cannon', note: 'The Bulkhead B shape in slate ship paint and dark steel: glowing stripes where the hazard stripes were, a glowing line along the shroud, the emitter and the Plasma Charge cell under the receiver.' }
    };
    function make(sci) {
      var g = BulkheadModel.make('B'); g.name = sci ? 'pulseCannon-A' : 'pulseCannon-B';
      var map = sci ? { soot: ['steel', 'sciDark'], darkRed: ['plastic', 'sciWhite'], scrap: ['steel', 'sciDark'], hazard: ['plasma', 'plasma'], oxblood: ['plastic', 'sciWhite'], slide: ['steel', 'sciDark'] }
                    : { soot: ['steel', 'sciDark'], darkRed: ['paint', 'lysBody'], scrap: ['paint', 'black'], hazard: ['plasma', 'plasma'], oxblood: ['paint', 'lysBody'] };
      repaint(g, map, true);
      if (g.userData.parts.charm) g.userData.parts.charm.visible = false;
      return graft(g, function (b) {
        var Y = 0.046;
        b.pivot('mag', 'root', [0, -0.03, -0.1]);
        K.plasmaCell(b, 'mag', [0, -0.034, 0], 0.017, 0.068); // terminal up into the receiver (the size every Plasma gun uses)
        b.add('root', 'plasma', 'plasma', K.cyl(0.0098, 0.002, 10), [0, Y, -0.5545], null, { noWear: true }); // emitter in the bore
        if (sci) [-0.31, -0.38, -0.45].forEach(function (z) { b.add('root', 'plasma', 'plasma', K.box(0.0352, 0.0352, 0.006), [0, Y, z], null, { noWear: true }); }); // rings round the square shroud
        else b.add('root', 'plasma', 'plasma', K.box(0.004, 0.0015, 0.24), [0, Y + 0.0175, -0.4], null, { noWear: true });
      });
    }
    var made = { A: function () { return make(true); }, B: function () { return make(false); } };
    return { make: function (id) { return (made[id] || made.A)(); }, grip: function () { return BulkheadModel.grip('B'); }, options: OPTIONS };
  })();

  // =================================================================== Kestrel
  // Bore y 0.04. Receiver z +0.07 .. -0.19, shroud to -0.28. Mag in front of the guard. Sight line 0.082 (aim y -0.07).
  var Smg = (function () {
    var OPTIONS = {
      A: { name: 'A. Stamped', note: 'Black stamped steel box receiver, a vented barrel shroud, a straight Mag-model magazine in front of the guard, a folding wire stock, the charging handle on the right.' },
      B: { name: 'B. Polymer', note: 'Olive polymer body over a black receiver, a solid shroud with a short rail under it, a buff band on the magazine, a sliding polymer stock with a rubber pad.' }
    };
    var BY = 0.04;
    function common(b, o) {
      PirateKit.lower(b, { grip: o.grip, guard: o.guard });
      b.pivot('slide', 'root', [0, 0, 0]);
      b.pivot('mag', 'root', [0, -0.05, -0.09]);
      b.pivot('muzzle', 'root', [0, BY, -0.285]);
      b.pivot('stock', 'root', [0, 0, 0]);
      mag(b, 'mag', [0, 0.03, 0], 0.024, 0.138, 0.036, 0, o.band);
      b.add('slide', 'steel', 'steel', K.box(0.012, 0.008, 0.014, 0.002), [0.023, 0.05, -0.04]);   // charging handle, right side
      b.add('root', 'steel', 'black', K.box(0.032, 0.038, 0.05, 0.003), [0, -0.012, -0.09]);        // magwell housing
      sightsPost(b, 'root', 'steel', 'black', -0.18, 0.05, 0.082);
      b.add('root', 'steel', 'black', K.box(0.008, 0.016, 0.01, 0.001), [0, 0.068, -0.18]);         // front sight base
      b.add('root', 'steel', 'black', K.box(0.02, 0.012, 0.014, 0.001), [0, 0.066, 0.05]);          // rear sight base
      b.add('root', 'steel', 'black', K.box(0.016, 0.005, 0.15, 0.001), [0, 0.064, -0.06]);         // top rail
      for (var i = 0; i < 7; i++) b.add('root', 'steel', 'black', K.box(0.018, 0.0025, 0.006), [0, 0.0675, -0.12 + i * 0.02]);
      bore(b, 'root', BY, -0.2845, 0.0045);
    }
    function A() {
      var b = K.builder(), i;
      common(b, { grip: ['polymer', 'polymer'], guard: ['steel', 'black'] });
      b.add('root', 'steel', 'black', K.box(0.034, 0.05, 0.26, 0.003), [0, 0.036, -0.06]);          // box receiver
      b.add('root', 'polymer', 'polymer', K.box(0.0015, 0.012, 0.03), [0.0172, 0.044, -0.01], null, { noWear: true }); // ejection port
      b.add('root', 'steel', 'black', K.cyl(0.016, 0.09, 10), [0, BY, -0.235]);                     // shroud
      for (i = 0; i < 4; i++) PirateKit.holes(b, 'root', 0.0162, BY, [-0.205 - i * 0.02], 0.0035);
      b.add('root', 'steel', 'steel', K.cyl(0.008, 0.012, 8), [0, BY, -0.28]);
      // Folding wire stock: two rods and a butt loop
      [1, -1].forEach(function (s) { b.add('stock', 'steel', 'black', K.cyl(0.0035, 0.22, 6), [s * 0.012, 0.03, 0.18]); });
      b.add('stock', 'steel', 'black', K.box(0.03, 0.09, 0.006, 0.002), [0, -0.005, 0.29]);
      b.add('stock', 'steel', 'black', K.cyl(0.0035, 0.12, 6), [0, -0.03, 0.235], [0.45, 0, 0]);
      return finish(b, 'smg-A');
    }
    function B() {
      var b = K.builder(), i;
      common(b, { grip: ['polymer', 'od'], guard: ['plastic', 'od'], band: 'stencil' });
      b.add('root', 'steel', 'black', K.box(0.03, 0.03, 0.26, 0.003), [0, 0.05, -0.06]);            // upper receiver
      b.add('root', 'plastic', 'od', K.box(0.036, 0.034, 0.24, 0.004), [0, 0.02, -0.05]);           // polymer lower body
      b.add('root', 'polymer', 'polymer', K.box(0.0015, 0.012, 0.03), [0.0157, 0.052, -0.01], null, { noWear: true });
      b.add('root', 'plastic', 'od', K.box(0.034, 0.03, 0.1, 0.004), [0, BY, -0.23]);              // solid shroud
      for (i = 0; i < 4; i++) b.add('root', 'steel', 'black', K.box(0.016, 0.003, 0.006), [0, BY - 0.0165, -0.2 - i * 0.016]); // short rail under it
      b.add('root', 'steel', 'steel', K.cyl(0.008, 0.012, 8), [0, BY, -0.282]);
      // Sliding polymer stock with a rubber pad
      b.add('stock', 'plastic', 'od', K.box(0.03, 0.03, 0.2, 0.004), [0, 0.03, 0.17]);
      b.add('stock', 'plastic', 'od', K.box(0.03, 0.1, 0.03, 0.004), [0, -0.005, 0.27]);
      b.add('stock', 'polymer', 'polymer', K.box(0.034, 0.11, 0.012, 0.003), [0, -0.005, 0.29]);
      return finish(b, 'smg-B');
    }
    var made = { A: A, B: B };
    return { make: function (id) { return (made[id] || A)(); }, grip: function () { return longGrip(0.022, 0.018, -0.165, [-0.38, -0.3, 0.2]); }, options: OPTIONS };
  })();

  // =================================================================== Semi-auto rifle
  // "Like an all metal Mosin Nagant. No mags, load a bullet one at a time." Bore y 0.035; muzzle z -0.78; sight line 0.06 (aim y -0.051).
  var Rifle = (function () {
    var OPTIONS = {
      A: { name: 'A. Steel Nagant', note: 'All dark steel: a full-length steel forend with lightening slots, a round receiver, the bolt handle bent down on the right, a solid steel plate stock with a semi-pistol wrist, barrel bands, a hooded front post.' },
      B: { name: 'B. Skeleton', note: 'Olive painted steel: an exposed barrel held by three bands, a short slotted forend, a tube skeleton stock with a steel butt plate, a straight bolt handle with a ball knob.' }
    };
    var BY = 0.035;
    function shellHidden(g) { g.userData.parts.shell.visible = false; return g; }
    function common(b, o) {
      b.pivot('trigger', 'root', [0, -0.006, -0.026]);
      b.add('trigger', 'steel', 'steel', K.profile([[0.004, 0.0], [0.0, -0.012], [0.003, -0.022], [0.007, -0.022], [0.005, -0.012], [0.008, 0.0]], 0.006, 0.001));
      b.add('root', 'steel', o.c, K.box(0.012, 0.007, 0.06, 0.0015), [0, -0.036, -0.036]);             // guard
      b.add('root', 'steel', o.c, K.box(0.012, 0.036, 0.008, 0.0015), [0, -0.02, -0.066]);
      b.pivot('slide', 'root', [0, 0, 0]);
      b.pivot('shell', 'root', [0, 0.05, -0.04]);
      b.pivot('muzzle', 'root', [0, BY, -0.78]);
      b.pivot('stock', 'root', [0, 0, 0]);
      b.add('root', 'steel', o.c, K.cyl(0.017, 0.17, 12), [0, BY, -0.04]);                          // round receiver
      b.add('root', 'polymer', 'polymer', K.box(0.012, 0.0015, 0.05), [0, BY + 0.0172, -0.04], null, { noWear: true }); // the top loading port
      b.add('root', 'steel', o.c, K.box(0.026, 0.04, 0.07, 0.003), [0, 0.0, -0.06]);                // fixed magazine box under it
      b.add('root', 'steel', 'steel', K.cyl(0.0085, 0.62, 10), [0, BY, -0.47]);                     // barrel
      bore(b, 'root', BY, -0.7795, 0.004);
      // Sights: a leaf on the barrel, a hooded post at the muzzle (both top at 0.06)
      b.add('root', 'steel', o.c, K.box(0.016, 0.012, 0.03, 0.002), [0, 0.05, -0.2]);
      sightsPost(b, 'root', 'steel', o.c, -0.76, -0.2, 0.062);
      b.add('root', 'steel', o.c, K.box(0.014, 0.016, 0.02, 0.002), [0, 0.05, -0.76]);
      // Loose round for the reload (hidden until needed)
      b.add('shell', 'steel', 'brass', K.cyl(0.0048, 0.05, 8), [0, 0, 0.0]);
      b.add('shell', 'steel', 'copper', K.cyl(0.0042, 0.012, 8, 0.0015), [0, 0, -0.03]);
      // Semi-pistol wrist (the hand's grip outline); stays when a Stock attachment replaces the butt
      b.add('root', 'steel', o.c, K.profile(GRIP, 0.03, 0.003));
    }
    function A() {
      var b = K.builder(), c = 'black', i;
      common(b, { c: c });
      b.add('root', 'steel', c, K.box(0.036, 0.034, 0.5, 0.004), [0, 0.012, -0.36]);              // full-length steel forend
      for (i = 0; i < 6; i++) [1, -1].forEach(function (s) { b.add('root', 'polymer', 'polymer', K.box(0.0012, 0.01, 0.03), [s * 0.0182, 0.014, -0.2 - i * 0.055], null, { noWear: true }); });
      [-0.35, -0.6].forEach(function (z) { b.add('root', 'steel', 'steel', K.box(0.04, 0.044, 0.012, 0.002), [0, 0.02, z]); }); // barrel bands
      b.add('slide', 'steel', 'steel', K.box(0.034, 0.006, 0.006, 0.001), [0.028, 0.022, 0.01], [0, 0, -0.7]); // bolt handle, bent down
      b.add('slide', 'steel', 'steel', K.cyl(0.008, 0.012, 8), [0.04, 0.01, 0.01]);
      b.add('stock', 'steel', c, K.profile([[0.04, 0.02], [0.04, 0.045], [0.42, 0.035], [0.42, -0.1], [0.38, -0.1], [0.12, -0.02], [0.07, -0.01]], 0.03, 0.004)); // plate stock
      b.add('stock', 'polymer', 'polymer', K.box(0.032, 0.14, 0.01, 0.002), [0, -0.032, 0.425]);
      return shellHidden(finish(b, 'rifle-A'));
    }
    function B() {
      var b = K.builder(), c = 'od';
      common(b, { c: c });
      b.add('root', 'paint', c, K.box(0.032, 0.03, 0.22, 0.004), [0, 0.012, -0.22]);              // short slotted forend
      for (var i = 0; i < 4; i++) [1, -1].forEach(function (s) { b.add('root', 'polymer', 'polymer', K.box(0.0012, 0.008, 0.03), [s * 0.0162, 0.012, -0.15 - i * 0.045], null, { noWear: true }); });
      [-0.33, -0.5, -0.67].forEach(function (z) { b.add('root', 'steel', 'steel', K.cyl(0.0125, 0.01, 10), [0, BY, z]); }); // three bands on the bare barrel
      b.add('slide', 'steel', 'steel', K.box(0.04, 0.006, 0.006, 0.001), [0.035, BY, 0.02]);          // straight bolt handle
      b.add('slide', 'steel', 'steel', K.cyl(0.0075, 0.012, 8), [0.056, BY, 0.02]);
      // Tube skeleton stock
      b.add('stock', 'steel', c, K.cyl(0.007, 0.36, 8), [0, 0.035, 0.24]);
      b.add('stock', 'steel', c, K.cyl(0.007, 0.34, 8), [0, -0.035, 0.24], [0.2, 0, 0]);
      b.add('stock', 'steel', 'steel', K.box(0.032, 0.14, 0.012, 0.002), [0, -0.025, 0.42]);
      return shellHidden(finish(b, 'rifle-B'));
    }
    var made = { A: A, B: B };
    return { make: function (id) { return (made[id] || A)(); }, grip: function () { return longGrip(0.01, 0.019, -0.3, [-0.42, -0.3, 0.1]); }, options: OPTIONS };
  })();

  // =================================================================== Gremlin
  // Bore y 0.045. The mag sits behind the grip (z 0.13); the body runs back to the butt at z 0.36. Sight line 0.095 (aim y -0.081).
  var Gremlin = (function () {
    var OPTIONS = {
      A: { name: 'A. Issue bullpup', note: 'One olive polymer body from the handguard to the butt, a black rail and folding irons on top, the Mag-model magazine behind the grip with a buff band, a black rubber butt pad.' },
      B: { name: 'B. Sci bullpup', note: 'An off-white sci-fi shell with dark grey panels and handguard, a short carry rail, the magazine behind the grip, a dark butt pad and a slim barrel with a small brake.' }
    };
    var BY = 0.045;
    function body(b, kind, colour) {
      b.add('root', kind, colour, K.profile([[0.36, 0.072], [-0.16, 0.072], [-0.17, 0.06], [-0.17, -0.008], [-0.07, -0.012], [-0.07, 0.0], [0.08, 0.0], [0.08, -0.02], [0.2, -0.02], [0.2, -0.004], [0.24, -0.11], [0.36, -0.11]], 0.044, 0.005));
    }
    function common(b, o) {
      PirateKit.lower(b, { grip: o.grip, guard: o.guard });
      b.pivot('slide', 'root', [0, 0, 0]);
      b.pivot('mag', 'root', [0, -0.05, 0.14]);
      b.pivot('muzzle', 'root', [0, BY, -0.31]);
      mag(b, 'mag', [0, 0.045, 0], 0.024, 0.13, 0.036, 0.12, o.band);
      b.add('slide', 'steel', 'steel', K.box(0.01, 0.01, 0.016, 0.002), [0.024, 0.06, -0.08]);    // charging handle, right front
      b.add('root', 'steel', 'steel', K.cyl(0.0085, 0.15, 10), [0, BY, -0.235]);
      bore(b, 'root', BY, -0.3095, 0.004);
    }
    function A() {
      var b = K.builder(), i;
      common(b, { grip: ['polymer', 'od'], guard: ['plastic', 'od'], band: 'stencil' });
      body(b, 'plastic', 'od');
      b.add('root', 'steel', 'black', K.box(0.018, 0.006, 0.36, 0.001), [0, 0.075, 0.05]);         // top rail
      for (i = 0; i < 12; i++) b.add('root', 'steel', 'black', K.box(0.02, 0.0025, 0.007), [0, 0.0785, -0.11 + i * 0.03]);
      sightsPost(b, 'root', 'steel', 'black', -0.12, 0.2, 0.095);
      b.add('root', 'steel', 'black', K.box(0.01, 0.016, 0.012, 0.001), [0, 0.083, -0.12]);
      b.add('root', 'steel', 'black', K.box(0.022, 0.014, 0.016, 0.001), [0, 0.082, 0.2]);
      b.add('root', 'polymer', 'polymer', K.box(0.046, 0.18, 0.014, 0.003), [0, -0.019, 0.362]);  // butt pad
      b.add('root', 'polymer', 'polymer', K.box(0.0015, 0.014, 0.04), [0.0225, 0.04, 0.17], null, { noWear: true }); // ejection port
      b.add('root', 'steel', 'black', K.cyl(0.011, 0.04, 8), [0, BY, -0.29]);                     // flash hider
      return finish(b, 'bullpup-A');
    }
    function B() {
      var b = K.builder();
      common(b, { grip: ['polymer', 'sciDark'], guard: ['steel', 'sciDark'] });
      body(b, 'plastic', 'sciWhite');
      [1, -1].forEach(function (s) { b.add('root', 'paint', 'sciDark', K.box(0.003, 0.04, 0.2, 0.002), [s * 0.022, 0.03, 0.24]); }); // dark side panels
      b.add('root', 'paint', 'sciDark', K.box(0.046, 0.05, 0.12, 0.004), [0, 0.03, -0.12]);         // dark handguard
      b.add('root', 'steel', 'sciDark', K.box(0.018, 0.006, 0.16, 0.001), [0, 0.075, 0.08]);         // carry rail
      sightsPost(b, 'root', 'steel', 'sciDark', -0.02, 0.15, 0.095, true);
      b.add('root', 'steel', 'sciDark', K.box(0.01, 0.016, 0.012, 0.001), [0, 0.083, -0.02]);
      b.add('root', 'steel', 'sciDark', K.box(0.022, 0.014, 0.016, 0.001), [0, 0.082, 0.15]);
      b.add('root', 'polymer', 'sciDark', K.box(0.046, 0.18, 0.014, 0.003), [0, -0.019, 0.362]);
      b.add('root', 'steel', 'sciDark', K.box(0.016, 0.016, 0.03, 0.002), [0, BY, -0.295]);       // small brake
      return finish(b, 'bullpup-B');
    }
    var made = { A: A, B: B };
    return { make: function (id) { return (made[id] || A)(); }, grip: function () { return longGrip(0.006, 0.023, -0.12, [-0.36, -0.32, 0.22]); }, options: OPTIONS };
  })();

  // =================================================================== Simple pistol
  // The P-9 pistol layout: bore y 0.028, slide top 0.045, sights at 0.054 (aim y -0.046). The Clip: the Mag model in the grip.
  var SimplePistol = (function () {
    var OPTIONS = {
      A: { name: 'A. Plain slab', note: 'Plain service pistol: a black slab-sided steel slide with rear serrations, a black polymer frame and grip, a rail under the dust cover, the Mag-model clip with its steel floor plate under the grip.' },
      B: { name: 'B. Ribbed issue', note: 'Military issue: an olive frame and grip, a dark steel slide with front and rear serrations and a raised rib, a buff band on the dust cover and on the clip.' }
    };
    var Y = 0.028;
    function common(b, o) {
      b.pivot('slide', 'root', [0, 0, 0]);
      b.pivot('trigger', 'root', [0, -0.006, -0.026]);
      b.pivot('mag', 'root', [0, -0.05, 0.03]);
      b.pivot('muzzle', 'root', [0, Y, -0.168]);
      b.add('trigger', 'steel', 'steel', K.profile([[0.004, 0.0], [0.0, -0.012], [0.003, -0.022], [0.007, -0.022], [0.005, -0.012], [0.008, 0.0]], 0.006, 0.001));
      // The Clip (Mag model) in the grip, along its slant; its floor plate shows under the grip
      mag(b, 'mag', [0, 0.05, -0.012], 0.024, 0.112, 0.034, -0.29, o.band); // bottom face at gun [0, -0.113, 0.052]
      b.add('root', 'polymer', o.frame, K.profile(GRIP, 0.031, 0.003));
      b.add('root', 'paint', o.frame, K.profile([[0.040, -0.002], [0.040, 0.012], [-0.150, 0.012], [-0.150, -0.008], [-0.072, -0.012], [-0.012, -0.012]], 0.026, 0.002)); // dust cover
      for (var i = 0; i < 3; i++) b.add('root', 'paint', o.frame, K.box(0.02, 0.004, 0.01, 0.001), [0, -0.011, -0.1 - i * 0.017]); // rail
      b.add('root', 'paint', o.frame, K.box(0.011, 0.006, 0.058, 0.0015), [0, -0.034, -0.036]);
      b.add('root', 'paint', o.frame, K.box(0.011, 0.028, 0.007, 0.0015), [0, -0.022, -0.066], [0.12, 0, 0]);
      b.add('slide', 'steel', 'steel', K.cyl(0.0068, 0.012, 8), [0, Y, -0.163]);
      bore(b, 'slide', Y, -0.1675, 0.0042);
      sightsPost(b, 'slide', 'steel', 'polymer', -0.152, 0.029, 0.054);
      b.add('slide', 'polymer', 'polymer', K.box(0.002, 0.012, 0.032), [0.0136, 0.036, -0.032]); // ejection port
    }
    function A() {
      var b = K.builder();
      common(b, { frame: 'polymer' });
      b.add('slide', 'steel', 'black', K.profile([[0.036, 0.012], [0.036, 0.040], [0.031, 0.045], [-0.150, 0.045], [-0.166, 0.036], [-0.166, 0.012]], 0.028, 0.0025));
      for (var i = 0; i < 6; i++) b.add('slide', 'steel', 'black', K.box(0.0295, 0.022, 0.0022), [0, 0.03, 0.03 - i * 0.0048]);
      return finish(b, 'simplePistol-A');
    }
    function B() {
      var b = K.builder(), i;
      common(b, { frame: 'od', band: 'stencil' });
      b.add('slide', 'steel', 'slide', K.box(0.028, 0.033, 0.2, 0.003), [0, 0.0285, -0.064]);
      b.add('slide', 'steel', 'slide', K.box(0.008, 0.005, 0.15, 0.001), [0, 0.047, -0.07]);   // raised rib
      for (i = 0; i < 5; i++) { b.add('slide', 'steel', 'slide', K.box(0.0295, 0.022, 0.0022), [0, 0.03, 0.03 - i * 0.0048]); b.add('slide', 'steel', 'slide', K.box(0.0295, 0.022, 0.0022), [0, 0.03, -0.12 - i * 0.0048]); }
      b.add('root', 'paint', 'stencil', K.box(0.0265, 0.0045, 0.03, 0.0008), [0, 0.0055, -0.11], null, { noWear: true });
      return finish(b, 'simplePistol-B');
    }
    var made = { A: A, B: B };
    return { make: function (id) { return (made[id] || A)(); }, grip: pistolGrip, options: OPTIONS };
  })();

  // =================================================================== Pocket shotgun
  // Two short barrels that break open forward and down from a hinge under the breech (the Flare Pistol C's way), both shells in
  // the 'round' pivot. Sight line 0.066 (aim y -0.056). Muzzle between the two bores.
  var PocketShotgun = (function () {
    var OPTIONS = {
      A: { name: 'A. Over-under', note: 'A derringer: two stacked steel barrels with a flat top rib, a squared steel frame with a spur hammer, a brown bakelite bird\'s-head grip.' },
      B: { name: 'B. Side by side', note: 'A stubby coach gun cut down to a pocket gun: two barrels side by side under a raised rib, black paint, a black polymer grip with a lanyard ring.' }
    };
    var H = [0, 0.006, 0.012];
    function shellAt(b, x, y, R) {
      b.add('round', 'steel', 'brass', K.cyl(R + 0.0018, 0.003, 10), [x, y, -0.0012]);
      b.add('round', 'rusty', 'oxblood', K.cyl(R, 0.05, 10), [x, y, -0.028]);
    }
    function common(b, o) {
      PirateKit.lower(b, { grip: o.grip, guard: o.guard });
      b.pivot('barrel', 'root', H);
      b.pivot('muzzle', 'barrel', [0, o.my - H[1], -0.09 - H[2]]);
      b.pivot('round', 'barrel', [0, 0, 0.02 - H[2]]);
      b.add('root', 'steel', 'steel', K.cyl(0.0035, 0.036, 6), H, [0, PI / 2, 0]);                  // hinge pin
      b.add('barrel', 'steel', o.c, K.box(0.026, 0.016, 0.026, 0.002), [0, -0.0, -0.01]);            // hinge lug
    }
    function A() {
      var b = K.builder(), R = 0.0095, L = 0.1, c = 'steel';
      common(b, { grip: ['bakelite', 'p9Wood'], guard: ['steel', 'steel'], c: c, my: 0.038 });
      [0.026, 0.05].forEach(function (y) {
        b.add('barrel', 'steel', c, K.cyl(R + 0.003, L, 12), [0, y - H[1], 0.02 - H[2] - L / 2]);
        bore(b, 'barrel', y - H[1], -0.08 - H[2] + 0.0005, R);
        shellAt(b, 0, y - H[1], R - 0.001);
      });
      b.add('barrel', 'steel', c, K.box(0.008, 0.004, L, 0.001), [0, 0.064 - H[1], 0.02 - H[2] - L / 2]); // top rib
      b.add('barrel', 'steel', c, K.box(0.004, 0.004, 0.005, 0.001), [0, 0.068 - H[1], -0.075 - H[2]]);   // bead
      b.add('root', 'steel', c, K.box(0.03, 0.06, 0.03, 0.003), [0, 0.026, 0.035]);                 // squared frame behind the breech
      b.pivot('hammer', 'root', [0, 0.05, 0.05]);
      b.add('hammer', 'steel', 'steel', K.profile([[0.0, 0.0], [0.0, 0.018], [0.012, 0.026], [0.02, 0.024], [0.008, 0.0]], 0.008, 0.001));
      return finish(b, 'pocketShotgun-A');
    }
    function B() {
      var b = K.builder(), R = 0.0095, L = 0.095, c = 'black', y = 0.034;
      common(b, { grip: ['polymer', 'polymer'], guard: ['steel', 'black'], c: c, my: y });
      [-0.0115, 0.0115].forEach(function (x) {
        b.add('barrel', 'steel', c, K.cyl(R + 0.0025, L, 12), [x, y - H[1], 0.02 - H[2] - L / 2]);
        bore(b, 'barrel', y - H[1], -0.075 - H[2] + 0.0005, R, x);
        shellAt(b, x, y - H[1], R - 0.001);
      });
      b.add('barrel', 'steel', c, K.box(0.01, 0.01, L, 0.002), [0, y + 0.012 - H[1], 0.02 - H[2] - L / 2]); // raised rib between them
      b.add('barrel', 'steel', 'steel', K.box(0.004, 0.006, 0.005, 0.001), [0, y + 0.0195 - H[1], -0.07 - H[2]]);
      b.add('root', 'steel', c, K.box(0.044, 0.05, 0.03, 0.003), [0, 0.026, 0.035]);
      b.add('root', 'steel', 'steel', new THREE.TorusGeometry(0.007, 0.0016, 4, 8).toNonIndexed(), [0, -0.112, 0.05], [0, PI / 2, 0]); // lanyard ring
      return finish(b, 'pocketShotgun-B');
    }
    var made = { A: A, B: B };
    return { make: function (id) { return (made[id] || A)(); }, grip: pistolGrip, options: OPTIONS };
  })();

  return { repaint: repaint, graft: graft, mag: mag, Blaster: Blaster, Welder: Welder, PulseCannon: PulseCannon, Smg: Smg, Rifle: Rifle, Gremlin: Gremlin, SimplePistol: SimplePistol, PocketShotgun: PocketShotgun };
})();
var BlasterModel = NewWeapons.Blaster, WelderModel = NewWeapons.Welder, PulseCannonModel = NewWeapons.PulseCannon, SmgModel = NewWeapons.Smg,
  RifleModel = NewWeapons.Rifle, BullpupModel = NewWeapons.Gremlin, SimplePistolModel = NewWeapons.SimplePistol, PocketShotgunModel = NewWeapons.PocketShotgun;
