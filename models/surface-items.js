// SurfaceItems (F1 of the furnishing plan, 2026-11-18): the small things on tables, desks, counters and shelves (surface sets
// C1 to C8, C13 to C16). Code models with WeaponKit's painted textures, colours in CONFIG.propModels.colours, sizes in
// CONFIG.propModels.surface.items. Never solid, never looted, no flashlight shadow. Few colours on purpose: each colour is a
// material, and a room's merged props cost one draw call per material (src/batch.js).
//   SurfaceItems.add(b, id, at, v)      adds item `id` (variant v) to a WeaponKit builder with its base centre at `at` [x, y, z]
//                                        (front = +z); the furniture models use it for their built-in monitor and keyboard
//   SurfaceItems.template(id, v, lit)   -> a cached THREE.Group (one item at the origin); lit: a monitor with a lit screen
//   SurfaceItems.fill(plan, seedKey)    -> THREE.Group of clones placed by SurfaceFill.plan (model space of the prop)
//   SurfaceItems.ids, SurfaceItems.options[id] = { name, note } for the prop viewer
var SurfaceItems = (function () {
  var PI = Math.PI, cache = {};
  function K() { return PropLook.kit; }
  function C(k) { return CONFIG.propModels.colours[k]; }
  function bx(w, h, d, ch) { return K().bx(w, h, d, ch); }
  function cylY(r, h, n) { return K().cylY(r, h, n); }
  function P(at, x, y, z) { return [at[0] + x, at[1] + y, at[2] + z]; }

  var options = {
    monitorFlat: { name: 'C1 Slim display', note: 'A thin edge-lit panel on a leaning blade stand, a cyan light line under the glass (dead). The screen is dead glass (a few are lit dimly). 2026-11-18: was a plain office monitor.' },
    monitorOld:  { name: 'C2 Terminal', note: 'A wedge terminal: pale ship-panel base, a gunmetal housing with its screen sloped back, a glass touch deck in front, a light line along the front (dead). A few screens are lit dimly. 2026-11-18: was a yellowed tube monitor.' },
    keyboard:    { name: 'C3 Touch deck', note: 'A thin gunmetal slab with a glass key field and a dead cyan light line along its back edge (R707, 2026-11-18: was a plain keyboard).' },
    radio:       { name: 'C4 Comms unit', note: 'A drab slab, its top sloping up to the back: a slot display, a speaker grille, a stubby rubber antenna and a hand mic clipped to its side. 2026-11-18: was an olive radio with knobs.' },
    deskLamp:    { name: 'C5 Task light', note: 'A blade light: a flat foot, a slim upright leaning back and a flat bar reaching over the desk with a light strip underneath (dead). 2026-11-18: was a jointed enamel lamp.' },
    datapad:     { name: 'C6 Datapad', note: 'A thin black tablet with a dead screen.' },
    sheets:      { name: 'C6 Sheet stack', note: 'Two or three loose sheets (synthetic paper, R685), slightly fanned.' },
    binders:     { name: 'C7 Binders', note: 'Two to four ring binders standing in a row, in blue, red and grey.' },
    mug:         { name: 'C8 Mug', note: 'A plain mug with a handle, pale or blue-grey. May lie tipped over.' },
    tins:        { name: 'C9 Tins', note: 'Two dull steel tins, one taller.' },
    books:       { name: 'C13 Books', note: 'A few unlootable books, some standing, one lying flat (R686).' },
    cups:        { name: 'C14 Cups', note: 'Two plain cups. May lie tipped over (R687: may look like loot).' },
    bottle:      { name: 'C15 Bottle', note: 'A green polymer bottle with a black cap. May lie on its side.' },
    foodPack:    { name: 'C16 Food pack', note: 'A ration box in printed card (R685), or two stacked.' },
    // 2026-11-25: the medical set (asclepius-hospital-set-plan.md H2; CONFIG.propModels.surface.sets.medical)
    vials:       { name: 'M1 Vials', note: 'A small steel rack of three capped vials (a fourth slot empty); b: one vial lying in front of the rack.' },
    pillBottles: { name: 'M2 Pill bottles', note: 'Amber polymer bottles with white caps: a two standing, b one standing and one lying without its cap.' },
    kidneyTray:  { name: 'M3 Kidney tray', note: 'A steel kidney dish; b with a used swab in it.' },
    syringeTray: { name: 'M4 Syringe tray', note: 'A flat steel tray with a raised rim on its long sides and two syringes.' },
    clipboard:   { name: 'M5 Clipboard', note: 'A dark polymer clipboard, a sheet under the steel clip.' },
    glovesBox:   { name: 'M6 Glove box', note: 'A white card box of gloves, a teal glove pulled half out of the slot.' },
    gauzePack:   { name: 'M7 Gauze packs', note: 'Sealed white packs: a two stacked, b one torn open with its pad beside it.' }
  };

  var MAKE = {
    // 2026-11-18 (Laurent: "more futuristic"): a slim edge-lit panel on a blade stand. Was a black office monitor on a neck.
    monitorFlat: function (b, at, v, lit) {
      var w = 0.5, h = 0.28, t = 0.014, y = 0.12 + h / 2, z = -0.05, tilt = v ? -0.12 : -0.05;
      b.add('root', 'polymer', C('sciTrim'), bx(0.24, 0.01, 0.12), P(at, 0, 0.005, -0.03));                         // blade foot
      b.add('root', 'polymer', C('sciTrim'), bx(0.035, 0.16, 0.012), P(at, 0, 0.085, -0.075), [0.22, 0, 0]);        // leaning stem
      b.add('root', 'polymer', C('monitor'), bx(w, h, t), P(at, 0, y, z), [tilt, 0, 0]);                            // thin panel
      b.add('root', 'polymer', C('glass'), bx(w - 0.016, h - 0.03, 0.003), P(at, 0, y + 0.006, z + t / 2), [tilt, 0, 0], { noWear: true }); // dead screen, thin bezel
      if (!lit) b.add('root', 'paint', C('accent'), bx(w * (v ? 0.3 : 0.62), 0.006, 0.004), P(at, 0, y - h / 2 + 0.008, z + t / 2 + 0.001), [tilt, 0, 0], { noWear: true }); // light line under the glass (dead)
    },
    // 2026-11-18 (Laurent: "the computer"): a wedge terminal with its screen sloped back and a glass touch deck in front.
    // Was a deep yellowed tube monitor. Still id monitorOld, so maps and Contents sets keep working.
    monitorOld: function (b, at, v, lit) {
      var W = 0.38, D = 0.4;
      b.add('root', 'plastic', C('sciShell'), WeaponKit.profile([[D / 2, 0], [D / 2, 0.035], [-D / 2, 0.07], [-D / 2, 0]], W), P(at, 0, 0, 0), null, { noWear: true }); // low wedge base, rising to the back
      b.add('root', 'plastic', C('sciTrim'), WeaponKit.profile([[0.04, 0], [-0.07, 0.27], [-0.13, 0.27], [-0.1, 0]], W - 0.02), P(at, 0, 0.055, -0.04), null, { noWear: true }); // housing, front sloped back
      b.add('root', 'polymer', C('glass'), bx(W - 0.07, 0.2, 0.004), P(at, 0, 0.1915, -0.051), [-0.39, 0, 0], { noWear: true }); // dead screen
      b.add('root', 'polymer', C('glass'), bx(W - 0.08, 0.004, 0.12), P(at, 0, 0.044, 0.12), [0.087, 0, 0], { noWear: true });   // glass touch deck
      if (!lit) b.add('root', 'paint', C('accent'), bx(W - 0.04, 0.008, 0.004), P(at, 0, 0.018, D / 2 + 0.002), null, { noWear: true });  // light line along the front (a lit screen leaves it out: budget)
    },
    // 2026-11-18 (Laurent, R707): a flat touch deck, as on the terminal: a thin gunmetal slab with a glass key field and a dead
    // light line along its back edge. Was a low black keyboard with a grey key field.
    keyboard: function (b, at) {
      b.add('root', 'polymer', C('sciTrim'), bx(0.44, 0.014, 0.15), P(at, 0, 0.007, 0), [0.04, 0, 0]);
      b.add('root', 'polymer', C('glass'), bx(0.4, 0.003, 0.1), P(at, 0, 0.0155, 0.01), [0.04, 0, 0], { noWear: true });          // glass key field
      b.add('root', 'paint', C('accent'), bx(0.36, 0.004, 0.006), P(at, 0, 0.016, -0.058), [0.04, 0, 0], { noWear: true });      // light line along the back
    },
    // 2026-11-18 (Laurent: "more futuristic"): a comms unit: a slab with a sloped top, a slot display, a speaker grille, a stubby
    // rubber antenna and a hand mic clipped to its side. Was an olive drab radio box with knobs and a whip antenna.
    radio: function (b, at) {
      b.add('root', 'paint', C('radio'), WeaponKit.profile([[0.1, 0], [0.1, 0.12], [-0.1, 0.15], [-0.1, 0]], 0.3), P(at, -0.02, 0, 0), null, { noWear: true }); // slab, its top sloping up to the back
      b.add('root', 'polymer', C('glass'), bx(0.15, 0.028, 0.004), P(at, -0.07, 0.08, 0.102), null, { noWear: true });     // slot display
      b.add('root', 'polymer', C('keys'), bx(0.08, 0.06, 0.004), P(at, 0.07, 0.065, 0.102), null, { noWear: true });       // speaker grille
      b.add('root', 'polymer', C('black'), bx(0.016, 0.08, 0.016), P(at, -0.13, 0.18, -0.06));                               // stubby antenna
      b.add('root', 'polymer', C('black'), bx(0.035, 0.09, 0.03), P(at, 0.15, 0.075, 0.02), [0, 0, 0.08]);                 // hand mic on the side
    },
    // 2026-11-18 (Laurent: "more futuristic"): a blade task light: a slim upright and a flat light bar reaching over the desk,
    // its light strip underneath (dead). Was a jointed enamel lamp with a cone shade.
    deskLamp: function (b, at, v) {
      b.add('root', 'steel', C('sciTrim'), bx(0.12, 0.014, 0.1), P(at, 0, 0.007, -0.08));                                // flat foot
      b.add('root', 'paint', C('lampShade'), bx(0.022, 0.38, 0.014), P(at, 0, 0.19, -0.1), [-0.12, 0, 0]);              // upright blade, leaning back
      b.add('root', 'paint', C('lampShade'), bx(0.05, 0.016, 0.3), P(at, 0, 0.39, 0.02), [0.08, 0, 0]);                 // light bar over the desk
      b.add('root', 'paint', C('accent'), bx(0.03, 0.003, 0.25), P(at, 0, 0.38, 0.035), [0.08, 0, 0], { noWear: true }); // light strip underneath
    },
    datapad: function (b, at) {
      b.add('root', 'polymer', C('black'), bx(0.18, 0.01, 0.25, 0.003), P(at, 0, 0.005, 0));
      b.add('root', 'polymer', C('glass'), bx(0.15, 0.002, 0.2), P(at, 0, 0.011, 0), null, { noWear: true });
    },
    sheets: function (b, at, v) {
      var n = 2 + (v % 2);
      for (var i = 0; i < n; i++) b.add('root', 'paint', i % 2 ? C('paperB') : C('paper'), bx(0.21, 0.003, 0.297), P(at, (i - 1) * 0.012, 0.002 + i * 0.003, (i - 1) * 0.008), [0, (i - 1) * 0.18 + v * 0.1, 0], { noWear: true });
    },
    binders: function (b, at, v) {
      var n = 2 + v, cols = [C('binderA'), C('binderB'), C('binderC')], w = 0.065;
      for (var i = 0; i < n; i++) {
        var lean = i === n - 1 && v === 2 ? 0.3 : 0;
        b.add('root', 'plastic', cols[(i + v) % 3], bx(w, 0.3, 0.28), P(at, -0.1 + i * (w + 0.004) + lean * 0.05, 0.15 - lean * 0.02, 0), [0, 0, -lean]);
      }
    },
    mug: function (b, at, v) {
      b.add('root', 'plastic', v ? C('mugB') : C('mug'), cylY(0.04, 0.095, 8), P(at, 0, 0.0475, 0));
      b.add('root', 'plastic', v ? C('mugB') : C('mug'), bx(0.035, 0.05, 0.012), P(at, 0.05, 0.05, 0));
    },
    tins: function (b, at) {
      b.add('root', 'steel', C('tin'), cylY(0.045, 0.12, 7), P(at, -0.045, 0.06, 0));
      b.add('root', 'steel', C('tin'), cylY(0.04, 0.07, 7), P(at, 0.05, 0.035, 0.01));
    },
    books: function (b, at, v) {
      var cols = [C('binderA'), C('binderB'), C('binderC')];
      for (var i = 0; i < 2 + v; i++) b.add('root', 'paint', cols[(i * 2 + v) % 3], bx(0.035 + (i % 2) * 0.01, 0.22 - (i % 3) * 0.02, 0.16), P(at, -0.12 + i * 0.05, 0.11 - (i % 3) * 0.01, 0));
      b.add('root', 'paint', cols[(v + 1) % 3], bx(0.16, 0.035, 0.22), P(at, 0.07, 0.0175, 0), [0, 0.3, 0]); // one lying flat
    },
    cups: function (b, at) {
      b.add('root', 'plastic', C('mug'), cylY(0.035, 0.09, 6), P(at, -0.045, 0.045, 0));
      b.add('root', 'plastic', C('mug'), cylY(0.035, 0.09, 6), P(at, 0.045, 0.045, 0.01));
    },
    bottle: function (b, at) {
      b.add('root', 'plastic', C('bottle'), cylY(0.035, 0.2, 6), P(at, 0, 0.1, 0));
      b.add('root', 'plastic', C('bottle'), cylY(0.016, 0.06, 5), P(at, 0, 0.23, 0));
      b.add('root', 'polymer', C('cap'), cylY(0.018, 0.02, 4), P(at, 0, 0.27, 0));
    },
    foodPack: function (b, at, v) {
      b.add('root', 'plastic', C('food'), bx(0.22, 0.06, 0.15), P(at, 0, 0.03, 0));
      b.add('root', 'paint', C('paper'), bx(0.12, 0.002, 0.08), P(at, -0.03, 0.061, 0), null, { noWear: true }); // label
      if (v) b.add('root', 'plastic', C('cardboard'), bx(0.2, 0.05, 0.14), P(at, 0.01, 0.085, 0.005), [0, 0.25, 0]);
    },
    // ---- 2026-11-25: medical items (hospital set H2). Colours shared with the Asclepius props (steel, cabGlass, bottle, pillBox,
    // sheet, medTeal, paper, black): no new materials. 20 to 60 triangles each.
    vials: function (b, at, v) {
      b.add('root', 'steel', C('steel'), bx(0.15, 0.03, 0.05), P(at, 0, 0.015, -0.01));                                   // the rack
      for (var i = 0; i < 3; i++) b.add('root', 'plastic', C('cabGlass'), bx(0.018, 0.075, 0.018), P(at, -0.05 + i * 0.033, 0.045, -0.01), [0, 0.785, 0]); // vials (square bodies turned: they read round at counter distance)
      if (v) b.add('root', 'plastic', C('cabGlass'), bx(0.075, 0.018, 0.018), P(at, 0.03, 0.009, 0.05), [0, 0.5, 0]);       // b: one lying in front
      else b.add('root', 'plastic', C('redCross'), bx(0.08, 0.012, 0.022), P(at, -0.017, 0.088, -0.01), null, { noWear: true }); // a: their caps
    },
    pillBottles: function (b, at, v) {
      b.add('root', 'plastic', C('bottle'), cylY(0.024, 0.075, 4), P(at, -0.035, 0.0375, 0));
      b.add('root', 'plastic', C('pillBox'), bx(0.05, 0.016, 0.05), P(at, -0.035, 0.083, 0));
      if (!v) { b.add('root', 'plastic', C('bottle'), cylY(0.02, 0.06, 4), P(at, 0.03, 0.03, 0.02)); b.add('root', 'plastic', C('pillBox'), bx(0.042, 0.014, 0.042), P(at, 0.03, 0.067, 0.02)); }
      else b.add('root', 'plastic', C('bottle'), bx(0.06, 0.04, 0.04), P(at, 0.04, 0.02, 0.02), [0, 0.6, 0]);             // b: one lying, no cap
    },
    kidneyTray: function (b, at, v) {
      var s = new THREE.Shape();                                                                                             // a bean, 0.25 x 0.12
      [[-0.125, 0], [-0.1, 0.055], [-0.03, 0.06], [0, 0.03], [0.03, 0.06], [0.1, 0.055], [0.125, 0], [0.09, -0.05], [0, -0.06], [-0.09, -0.05]]
        .forEach(function (q, i) { if (i) s.lineTo(q[0], q[1]); else s.moveTo(q[0], q[1]); });
      var g = new THREE.ExtrudeGeometry(s, { depth: 0.03, bevelEnabled: false }); g.rotateX(PI / 2); g.translate(0, 0.03, 0); g = g.index ? g.toNonIndexed() : g;
      b.add('root', 'steel', C('steel'), g, P(at, 0, 0, 0));
      if (v) b.add('root', 'cloth', C('sheet'), bx(0.05, 0.02, 0.04), P(at, 0.04, 0.035, -0.01), [0, 0.4, 0]);             // b: a used swab
    },
    syringeTray: function (b, at) {
      b.add('root', 'steel', C('steel'), bx(0.3, 0.01, 0.2), P(at, 0, 0.005, 0));
      [-1, 1].forEach(function (k) { b.add('root', 'steel', C('steel'), bx(0.3, 0.02, 0.008), P(at, 0, 0.012, k * 0.096)); }); // rims on the long sides
      [[-0.02, -0.03, 0.1], [0.03, 0.04, -0.15]].forEach(function (q) { b.add('root', 'plastic', C('cabGlass'), bx(0.15, 0.016, 0.016), P(at, q[0], 0.018, q[1]), [0, q[2], 0]); }); // syringes
    },
    clipboard: function (b, at) {
      b.add('root', 'polymer', C('black'), bx(0.23, 0.008, 0.32), P(at, 0, 0.004, 0));
      b.add('root', 'paint', C('paper'), bx(0.21, 0.002, 0.28), P(at, 0, 0.009, 0.01), [0, 0.03, 0], { noWear: true });
      b.add('root', 'steel', C('steel'), bx(0.1, 0.012, 0.035), P(at, 0, 0.014, -0.14));                                   // the clip
    },
    glovesBox: function (b, at) {
      b.add('root', 'plastic', C('pillBox'), bx(0.24, 0.09, 0.12), P(at, 0, 0.045, 0));
      b.add('root', 'plastic', C('medTeal'), bx(0.1, 0.004, 0.03), P(at, 0, 0.091, 0), null, { noWear: true });            // the slot
      b.add('root', 'plastic', C('medTeal'), bx(0.07, 0.02, 0.09), P(at, 0.01, 0.1, 0.02), [0.5, 0.3, 0]);                 // a glove half out
    },
    gauzePack: function (b, at, v) {
      b.add('root', 'paint', C('sheet'), bx(0.12, 0.02, 0.16), P(at, -0.02, 0.01, 0), [0, 0.1, 0]);
      if (!v) b.add('root', 'paint', C('sheet'), bx(0.12, 0.02, 0.16), P(at, -0.01, 0.03, 0.01), [0, -0.15, 0]);
      else { b.add('root', 'paint', C('paper'), bx(0.12, 0.004, 0.16), P(at, 0.1, 0.002, 0.02), [0, 0.4, 0]); b.add('root', 'cloth', C('sheet'), bx(0.08, 0.01, 0.08), P(at, 0.06, 0.025, -0.05), [0, -0.3, 0]); } // b: torn open, its pad out
    }
  };

  // Where a lit screen goes: [w, h, pos, rot] (model space of the item), just in front of the dead glass
  var LIT = {
    monitorFlat: function (v) { var tilt = v ? -0.12 : -0.05; return [0.47, 0.24, [0, 0.12 + 0.14 + 0.006, -0.05 + 0.0105], [tilt, 0, 0]]; },
    monitorOld:  function () { return [0.3, 0.19, [0, 0.193, -0.0475], [-0.39, 0, 0]]; }
  };
  function add(b, id, at, v) { if (MAKE[id]) MAKE[id](b, at || [0, 0, 0], v || 0); }
  function template(id, v, lit) {
    var key = id + '|' + (v || 0) + (lit ? '|lit' : '');
    if (cache[key]) return cache[key];
    var b = WeaponKit.builder({ texelsPerMetre: CONFIG.propModels.texelsPerMetre, smooth: CONFIG.propModels.smooth, edge: CONFIG.propModels.edge }); // 2026-11-23 (R1381)
    MAKE[id](b, [0, 0, 0], v || 0, !!(lit && LIT[id]));
    var g = b.build('item:' + id); delete g.userData.parts; // clone() copies userData as JSON (parts are groups)
    if (lit && LIT[id]) { // a dim lit screen in front of the dead glass
      var SC = CONFIG.propModels.screens, q = LIT[id](v || 0);
      var f = K().face(g, K().textScreen(60 + (v || 0) + (id === 'monitorOld' ? 7 : 0)), SC.litColour, q[0], q[1], q[2], q[3]);
      f.name = 'screen';
    }
    g.traverse(function (m) { if (m.isMesh) { m.castShadow = false; m.receiveShadow = true; } });
    return (cache[key] = g);
  }
  // Clones placed by a SurfaceFill plan (model space of the prop); lit monitors chosen by the seed
  function fill(plan, seedKey) {
    var out = new THREE.Group(), SC = CONFIG.propModels.screens || {}, r = SurfaceFill.rng(SurfaceFill.hash('lit:' + seedKey) || 1);
    out.name = 'contents';
    plan.forEach(function (q) {
      var lit = !!LIT[q.item] && r() < (SC.litShare || 0);
      var g = template(q.item, q.v, lit).clone(), it = CONFIG.propModels.surface.items[q.item];
      var holder = new THREE.Group(); holder.position.set(q.x, q.y, q.z); holder.rotation.y = q.yaw; holder.add(g);
      if (q.tip) { g.rotation.z = PI / 2; g.position.set(it.h / 2, Math.min(it.w, it.d) / 2, 0); } // on its side, lying along x
      out.add(holder);
    });
    return out;
  }
  return { add: add, template: template, fill: fill, options: options, ids: Object.keys(MAKE), litIds: Object.keys(LIT) };
})();
