// HelmetModels (2026-11-21, Laurent, helmets-build-plan.md step 8, R1111): the helmets and the Welder Mask as items.
//   HelmetModels.build(id, maskId) -> THREE.Group, real size (1 unit = 1 m), standing as worn, front (face) toward +z, origin at the bottom
//        centre. maskId (2026-11-26, one HEADGEAR item): that mask mounted on the helmet's front (CONFIG.helmets.maskMount)
//   HelmetModels.ids       -> every id it builds
// Looks: Worker Helmet = Laurent's photo (look/helmets/worker-helmet-ref.png): a yellow hard hat with a centre ridge, a short peak,
// vent slots, a grey ratchet band with a red knob at the back and a black chin strap. Security Helmet = the same in white.
// Welder Mask = Laurent's picture (look/helmets/welder-mask-ref.webp): a bare riveted steel mask over the whole head, a wide dark window
// in a riveted frame, a ribbed knob on the side. EVA Helmet = the helmets on the EVA rack props (models/ring-props.js): an off-white
// eight-sided can with a dark visor. Military, Raider and Rogue = the Pirate helmets (PirateModel.headgear). Shapes and shades [CLAUDE].
var HelmetModels = (function () {
  var K = WeaponKit, PI = Math.PI, UP = [PI / 2, 0, 0];
  var COL = { worker: 0xe0a91c, security: 0xe6e6e0, strap: 0x17181a, band: 0x8c9094, knob: 0xb3261e, vent: 0x2a2a2a,
              weld: 0x9ea3a6, weldDark: 0x5c6165, weldGlass: 0x1a1220, weldKnob: 0x1d2224,
              eva: 0xb0ab9b, evaVisor: 0x0e1416, evaRing: 0x3a3f43,
              // 2026-11-30 (Laurent): Black EVA, Officer (black and purple), Poacher's Mask (a gas mask) [CLAUDE: shades]
              blackEva: 0x1c1d1f, blackEvaVisor: 0x1a2430, blackEvaRing: 0x55595e,
              officer: 0x1a1a1c, officerTrim: 0x5b2a86,
              gasRubber: 0x232523, gasRubberDark: 0x141514, gasLens: 0x1d2a26, gasRim: 0x4a4e50, gasCan: 0x5a5f4c, gasCanEnd: 0x2e302a };
  function sph(r, ws, hs, tl) { var g = new THREE.SphereGeometry(r, ws || 10, hs || 7, 0, PI * 2, 0, tl || PI).toNonIndexed(); g.userData.round = true; return g; }
  function box(w, h, d, ch) { return K.box(w, h, d, ch); }
  function cyl(r, len, sides, rTop) { return K.cyl(r, len, sides || 10, rTop); }

  // ---- Worker / Security hard hat ----
  function hardHat(b, shell, trim) { // trim (2026-11-30, the Officer): ridge, rim and peak in a second colour
    var y0 = 0.05; // the brim's height above the strap's lowest point
    b.add('root', 'plastic', shell, sph(0.125, 14, 8, PI * 0.5), [0, y0, 0], null, { scale: [1.0, 1.0, 1.18] });         // dome
    b.add('root', 'plastic', trim || shell, sph(0.125, 8, 8, PI * 0.5), [0, y0, 0], null, { scale: [0.16, 1.09, 1.21] });             // centre ridge, a fin along the dome
    b.add('root', 'plastic', trim || shell, cyl(0.133, 0.012, 16), [0, y0 + 0.004, 0], UP, { scale: [1.0, 1.18, 1.0] });          // rim all round
    b.add('root', 'plastic', trim || shell, box(0.17, 0.01, 0.05, 0.004), [0, y0 + 0.002, 0.157], [0.22, 0, 0]);                   // the peak, front, tipped down
    [1, -1].forEach(function (x) {
      for (var i = 0; i < 3; i++) b.add('root', 'polymer', COL.vent, box(0.006, 0.006, 0.022), [x * 0.09, y0 + 0.085, -0.02 + i * 0.03], [0, 0, x * 0.75], { noWear: true }); // vent slots
      b.add('root', 'polymer', COL.strap, box(0.008, 0.075, 0.014), [x * 0.1, y0 - 0.035, 0.035], [0.25, 0, x * 0.08]);   // chin strap, front leg
      b.add('root', 'polymer', COL.strap, box(0.008, 0.075, 0.014), [x * 0.1, y0 - 0.035, -0.035], [-0.25, 0, x * 0.08]); // back leg
    });
    b.add('root', 'polymer', COL.strap, box(0.16, 0.008, 0.016), [0, y0 - 0.07, 0], [0, 0, 0]);                             // under the chin
    b.add('root', 'polymer', COL.band, cyl(0.112, 0.022, 14), [0, y0 - 0.005, -0.005], UP, { scale: [1, 1.15, 1] });       // the head band inside
    b.add('root', 'polymer', COL.band, box(0.07, 0.03, 0.02, 0.006), [0, y0 - 0.006, -0.135]);                             // ratchet housing
    b.add('root', 'plastic', COL.knob, cyl(0.02, 0.016, 12), [0, y0 - 0.006, -0.149], null, { noWear: true });              // red knob
  }
  // ---- Welder Mask ----
  function welder(b) { // 2026-11-23 (Laurent): only a mask, not a whole head shape: face plate, two wrap-round cheek panels, window, rivets, side knobs
    var cy = 0.15;
    b.add('root', 'steel', COL.weld, box(0.19, 0.2, 0.04, 0.035), [0, cy - 0.02, 0.098]);                                   // the flat face plate
    [1, -1].forEach(function (x) { b.add('root', 'steel', COL.weld, box(0.022, 0.2, 0.09, 0.012), [x * 0.1, cy - 0.02, 0.06], [0, x * 0.5, 0]); }); // cheek panels wrapping back
    b.add('root', 'steel', COL.weld, box(0.2, 0.02, 0.05, 0.008), [0, cy + 0.088, 0.095]);                                  // brow lip
    b.add('root', 'steel', COL.weldDark, box(0.19, 0.085, 0.014, 0.006), [0, cy + 0.025, 0.128]);                          // window frame
    b.add('root', 'polymer', COL.weldGlass, box(0.15, 0.05, 0.006), [0, cy + 0.025, 0.136], null, { noWear: true });         // dark window
    for (var i = 0; i < 6; i++) [cy + 0.077, cy - 0.027].forEach(function (y) {                                              // rivets above and below
      b.add('root', 'steel', COL.weldDark, sph(0.005, 6, 4), [-0.075 + i * 0.03, y, 0.131], null, { noWear: true });
    });
    [1, -1].forEach(function (x) { b.add('root', 'steel', COL.weldDark, cyl(0.022, 0.03, 10), [x * 0.125, cy + 0.03, 0.03], [0, PI / 2, 0]); }); // pivot knobs
    b.add('root', 'polymer', COL.weldKnob, cyl(0.016, 0.03, 8), [0.148, cy + 0.03, 0.03], [0, PI / 2, 0]);                  // ribbed adjuster, right side
  }
  // ---- EVA Helmet (the rack's helmet); the Black EVA (2026-11-30) the same in black ----
  function eva(b, shell, visor, ring) {
    var hr = 0.15, hh = 0.26;
    b.add('root', 'paint', shell || COL.eva, cyl(hr, hh, 8), [0, hh / 2 + 0.025, 0], UP);                                 // the can
    b.add('root', 'paint', shell || COL.eva, cyl(hr, 0.05, 8, hr * 0.72), [0, hh + 0.025 + 0.025, 0], UP);                // bevelled top
    b.add('root', 'polymer', visor || COL.evaVisor, box(0.2, hh * 0.5, 0.03), [0, hh * 0.55 + 0.025, hr - 0.005], null, { noWear: true }); // dark visor
    b.add('root', 'steel', ring || COL.evaRing, cyl(hr * 1.04, 0.025, 8), [0, 0.0125, 0], UP);                            // collar ring
  }
  // ---- Poacher's Mask (2026-11-30, Laurent: "should look like a gasmask"): a rubber face piece over the face only (like the Welder
  // Mask, no whole head), two round eye lenses in metal rims, a filter can on the snout, cheek straps going back [CLAUDE: shapes] ----
  function gasMask(b) {
    var cy = 0.15;
    var face = new THREE.SphereGeometry(0.1, 12, 8, 0, PI).toNonIndexed(); face.userData.round = true;                       // front half only: a mask, not a head
    b.add('root', 'polymer', COL.gasRubber, face, [0, cy, 0.04], null, { scale: [1.0, 1.12, 0.75] });                         // the rubber face piece
    [1, -1].forEach(function (x) {
      b.add('root', 'steel', COL.gasRim, cyl(0.03, 0.016, 14), [x * 0.043, cy + 0.035, 0.105], [0, x * 0.15, 0]);   // lens rim
      b.add('root', 'polymer', COL.gasLens, cyl(0.024, 0.006, 14), [x * 0.043, cy + 0.035, 0.114], [0, x * 0.15, 0], { noWear: true }); // lens
      b.add('root', 'polymer', COL.gasRubberDark, box(0.012, 0.022, 0.09), [x * 0.092, cy + 0.03, 0.0], [0, x * 0.25, 0]);   // head strap, upper
      b.add('root', 'polymer', COL.gasRubberDark, box(0.012, 0.022, 0.09), [x * 0.088, cy - 0.04, 0.0], [0, x * 0.25, 0]);   // head strap, lower
      b.add('root', 'polymer', COL.gasRubberDark, cyl(0.016, 0.02, 8), [x * 0.07, cy - 0.04, 0.075], [0, x * 0.4, 0]);       // exhale valves either side of the snout
    });
    b.add('root', 'polymer', COL.gasRubberDark, cyl(0.032, 0.04, 12, 0.026), [0, cy - 0.045, 0.1], null);         // the snout
    b.add('root', 'steel', COL.gasCanEnd, cyl(0.036, 0.012, 14), [0, cy - 0.05, 0.126], null);                  // threaded collar
    b.add('root', 'paint', COL.gasCan, cyl(0.04, 0.06, 14), [0, cy - 0.055, 0.162], null);                      // filter can
    b.add('root', 'steel', COL.gasCanEnd, cyl(0.03, 0.006, 14), [0, cy - 0.055, 0.194], null, { noWear: true }); // can's end cap
  }

  var BUILD = { workerHelmet: function (b) { hardHat(b, COL.worker); }, securityHelmet: function (b) { hardHat(b, COL.security); }, weldingMask: welder, evaHelmet: function (b) { eva(b); },
                blackEvaHelmet: function (b) { eva(b, COL.blackEva, COL.blackEvaVisor, COL.blackEvaRing); },
                officerHelmet: function (b) { hardHat(b, COL.officer, COL.officerTrim); }, poacherMask: gasMask };
  var PIRATE = { militaryHelmet: 'military', raiderHelmet: 'raider', marineHelmet: 'marine', rogueHelmet: 'rogue' }; // marineHelmet 2026-11-22: the Raider's in white
  function one(id) {
    if (PIRATE[id] && window.PirateModel && PirateModel.headgear) return PirateModel.headgear(PIRATE[id]);
    var b = K.builder(); (BUILD[id] || BUILD.workerHelmet)(b); return b.build('helmet-' + id);
  }
  // The mask on the helmet's front: its top edge at `top` of the helmet's height, its face plate `front` m past the helmet's front
  function mountMask(g, maskId, helmetId) {
    var MM = (typeof CONFIG !== 'undefined' && CONFIG.helmets && CONFIG.helmets.maskMount) || {}, mm = MM[helmetId] || MM['default'] || { top: 0.45, front: 0, scale: 1 };
    var m = one(maskId), hb = new THREE.Box3().setFromObject(g);
    m.scale.setScalar(mm.scale || 1); m.updateMatrixWorld(true);
    var mb = new THREE.Box3().setFromObject(m), mc = mb.getCenter(new THREE.Vector3());
    m.position.set(-mc.x + (hb.min.x + hb.max.x) / 2, hb.min.y + (hb.max.y - hb.min.y) * mm.top - mb.max.y, hb.max.z + (mm.front || 0) - mb.max.z);
    m.name = 'mask-' + maskId;
    var pair = new THREE.Group(); pair.add(g); pair.add(m); return pair;
  }
  function build(id, maskId) {
    var g = one(id);
    if (maskId && maskId !== id) { g.updateMatrixWorld(true); g = mountMask(g, maskId, id); }
    // standing on the floor, centred
    var wrap = new THREE.Group(); wrap.add(g); wrap.updateMatrixWorld(true);
    var bb = new THREE.Box3().setFromObject(g), c = bb.getCenter(new THREE.Vector3());
    g.position.set(-c.x, -bb.min.y, -c.z);
    wrap.name = 'helmet-' + id;
    return wrap;
  }
  return { build: build, ids: Object.keys(BUILD).concat(Object.keys(PIRATE)) };
})();
