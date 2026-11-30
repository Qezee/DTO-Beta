// The Raptor (2026-11-29, Laurent's second picture: a compact integrally suppressed marksman rifle with a ribbed receiver cover, a box
// magazine and a skeleton thumbhole stock). An Epic Light Rounds gun that fires two bullets at once from two barrels (CONFIG.weapons.raptor).
// From the picture: a long round suppressor tube (here two, side by side [FIXED: Laurent 2026-11-29, "Side by side"]) with a sight post at
// the muzzle; a short tapered nose under the barrels into the receiver; a boxy receiver with a raised ribbed cover and a rear sight block on
// its front; a box magazine under it; a trigger and a slim guard; a skeleton thumbhole stock with a ribbed butt pad. The picture's wood is
// brown bakelite (no wood, memory rule). The tubes are only a look: the gun is loud [FIXED: "Look only, loud"].
// Same rules as t00b.js: real size (1 unit = 1 m), forward = -z, up = +y, origin at the top of the pistol grip (the P-9's grip outline, so
// the right hand uses P9Model.grip().right). Bore y 0.05 (the tubes' centres). Sight line y TOP (rear notch and front post).
// Pivots: mag (the box magazine), slide (the charging handle, right side), stock, trigger, muzzle (between the two tubes).
//   A  "Picture": black steel and polymer, brown bakelite stock and grip. In game until Laurent picks.
//   B  "All black": the same gun with black polymer furniture.
var RaptorModel = (function () {
  var K = WeaponKit, PI = Math.PI, Y = 0.05, TR = 0.017, TX = 0.0185, TOP = 0.108, SIDE = [0, PI / 2, 0], UPR = [PI / 2, 0, 0];
  var GRIP = [[0.040, 0.0], [-0.010, 0.0], [-0.008, -0.014], [0.022, -0.106], [0.072, -0.103], [0.044, 0.0]];
  var TRIG = [[0.004, 0.0], [0.0, -0.012], [0.003, -0.022], [0.007, -0.022], [0.005, -0.012], [0.008, 0.0]];
  var RZ0 = 0.03, RZ1 = -0.2;           // the receiver's back and front
  var MZ = -0.64;                       // the tubes' front end
  var LOOKS = {
    A: { furn: 'raptorBrown', furnKind: 'bakelite', metal: 'raptorBlack', dark: 'raptorDark', rubber: 'raptorRubber' },
    B: { furn: 'raptorPolyBlack', furnKind: 'polymer', metal: 'raptorBlack', dark: 'raptorDark', rubber: 'raptorRubber' }
  };
  var OPTIONS = {
    A: { name: 'A. Picture', note: 'Laurent\'s second picture with a second barrel: two suppressor tubes side by side with a sight post at the muzzle, a tapered nose into a boxy receiver with a raised ribbed cover and a rear sight block, a box magazine, a slim trigger guard, and a skeleton thumbhole stock with a ribbed butt pad. The picture\'s wood is brown bakelite.' },
    B: { name: 'B. All black', note: 'The same gun with black polymer furniture.' }
  };
  function both(fn) { fn(1); fn(-1); }
  function rod(b, pv, kind, col, a, c, r, sides) {
    var d = new THREE.Vector3(c[0] - a[0], c[1] - a[1], c[2] - a[2]), len = d.length();
    var g = K.cyl(r, len, sides || 6), q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), d.normalize());
    var e = new THREE.Euler().setFromQuaternion(q);
    b.add(pv, kind, col, g, [(a[0] + c[0]) / 2, (a[1] + c[1]) / 2, (a[2] + c[2]) / 2], [e.x, e.y, e.z]);
  }

  function make(name, look) {
    var L = LOOKS[look] || LOOKS.A, b = K.builder(), F = L.furn, FK = L.furnKind, i;
    b.pivot('trigger', 'root', [0, -0.006, -0.026]);
    b.add('trigger', 'steel', L.dark, K.profile(TRIG, 0.006, 0.001));

    // ---- Receiver: a box from the grip forward, a raised cover with five ribs on top, a rear sight block on the cover's front ----
    var RL = RZ0 - RZ1, RC = (RZ0 + RZ1) / 2;
    b.add('root', 'polymer', L.metal, K.box(0.044, 0.078, RL, 0.004), [0, 0.035, RC]);
    var CZ0 = RZ0 - 0.005, CZ1 = -0.15, CL = CZ0 - CZ1;                                                    // the cover's back and front
    b.add('root', 'polymer', L.metal, K.box(0.046, 0.022, CL, 0.006), [0, 0.083, (CZ0 + CZ1) / 2]);
    for (i = 0; i < 5; i++) b.add('root', 'polymer', L.metal, K.box(0.047, 0.006, 0.008, 0.002), [0, 0.095, CZ0 - 0.02 - i * (CL - 0.03) / 4]);
    both(function (s) { for (i = 0; i < 5; i++) b.add('root', 'polymer', 'carbHole', K.box(0.0008, 0.012, 0.016), [s * 0.0234, 0.083, CZ0 - 0.03 - i * 0.034], null, { noWear: true }); });
    // the rear sight block on the receiver's front top, with a notch at the sight line
    b.add('root', 'steel', L.dark, K.box(0.024, TOP - 0.006 - 0.074, 0.03, 0.002), [0, (TOP - 0.006 + 0.074) / 2, CZ1 - 0.018]);
    both(function (s) { b.add('root', 'steel', L.dark, K.box(0.006, 0.01, 0.008, 0.0008), [s * 0.0065, TOP - 0.004, CZ1 - 0.02]); });
    b.add('root', 'steel', L.dark, K.box(0.03, 0.006, 0.05, 0.001), [0, 0.077, CZ1 - 0.02]);                // its base
    // the charging handle on the right (slide pivot), the safety lever and a pin
    b.pivot('slide', 'root', [0.024, 0.06, -0.07]);
    b.add('slide', 'steel', L.dark, K.box(0.008, 0.008, 0.02, 0.002), [0.004, 0, 0]);
    b.add('slide', 'steel', L.dark, K.cyl(0.005, 0.014, 8), [0.012, 0, 0.004], SIDE);
    b.add('root', 'steel', L.dark, K.box(0.0035, 0.01, 0.05, 0.001), [0.0235, 0.022, -0.02], [0.18, 0, 0]);   // the safety lever
    both(function (s) { b.add('root', 'steel', L.dark, K.cyl(0.0035, 0.0015, 8), [s * 0.0225, 0.01, -0.13], SIDE); });

    // ---- The nose: tapers down from the receiver's front under the tubes ----
    var NOSE = [[RZ1 + 0.002, 0.074], [RZ1 + 0.002, -0.004], [RZ1 - 0.07, Y - 0.012], [RZ1 - 0.09, Y - 0.012], [RZ1 - 0.09, 0.074]];
    b.add('root', 'polymer', L.metal, K.profile(NOSE, 0.05, 0.004));

    // ---- Two suppressor tubes side by side, from the nose to the muzzle; a joint band near the back, a web between them, dark end caps ----
    var TZ0 = RZ1 - 0.06, TL = TZ0 - MZ, TC = (TZ0 + MZ) / 2;
    both(function (s) {
      var x = s * TX;
      b.add('root', 'polymer', L.metal, K.cyl(TR, TL, 16), [x, Y, TC]);
      b.add('root', 'steel', L.dark, K.cyl(TR + 0.0015, 0.012, 16), [x, Y, TZ0 - 0.04]);                    // the joint band
      b.add('root', 'steel', L.dark, K.cyl(TR + 0.001, 0.02, 16, TR - 0.001), [x, Y, MZ + 0.01]);            // the end cap
      b.add('root', 'polymer', 'carbHole', K.cyl(0.0045, 0.002, 10), [x, Y, MZ - 0.0005], null, { noWear: true }); // the bore
    });
    b.add('root', 'polymer', L.metal, K.box(0.014, 0.02, TL - 0.02), [0, Y, TC]);                            // the web between the tubes
    [-0.1, -0.24, -0.38].forEach(function (z) { b.add('root', 'steel', L.dark, K.box(2 * (TX + TR) + 0.002, 0.008, 0.01, 0.002), [0, Y + TR - 0.002, z]); }); // straps over the pair
    // the front sight post on the muzzle, between the tubes, up to the sight line
    var FZ = MZ + 0.03;
    b.add('root', 'steel', L.dark, K.box(0.016, TOP - 0.008 - (Y + TR - 0.003), 0.016, 0.002), [0, (TOP - 0.008 + Y + TR - 0.003) / 2, FZ]);
    b.add('root', 'steel', L.dark, K.box(0.003, 0.01, 0.003, 0.0005), [0, TOP - 0.004, FZ]);
    both(function (s) { b.add('root', 'steel', L.dark, K.box(0.003, 0.012, 0.006, 0.0006), [s * 0.008, TOP - 0.006, FZ]); }); // its ears
    b.pivot('muzzle', 'root', [0, Y, MZ - 0.004]);

    // ---- Box magazine under the receiver, a little forward of the guard ----
    var MGZ = -0.13;
    b.pivot('mag', 'root', [0, -0.004, MGZ]);
    b.add('mag', 'polymer', L.dark, K.box(0.026, 0.07, 0.05, 0.003), [0, -0.035, 0], [0.06, 0, 0]);
    for (i = 0; i < 3; i++) both(function (s) { b.add('mag', 'polymer', L.metal, K.box(0.001, 0.05, 0.004), [s * 0.0135, -0.035, -0.015 + i * 0.015], [0.06, 0, 0], { noWear: true }); });
    b.add('mag', 'polymer', L.metal, K.box(0.03, 0.008, 0.056, 0.002), [0, -0.072, -0.003]);                // the floor plate
    b.add('root', 'steel', L.dark, K.box(0.03, 0.008, 0.058, 0.002), [0, -0.004, MGZ]);                     // the magwell lip

    // ---- Trigger guard: a slim bar from the grip's front forward and up to the receiver ----
    b.add('root', 'steel', L.dark, K.box(0.01, 0.005, 0.052, 0.002), [0, -0.038, -0.036]);
    rod(b, 'root', 'steel', L.dark, [0, -0.038, -0.062], [0, -0.004, -0.074], 0.0035, 6);
    b.add('root', 'steel', L.dark, K.box(0.012, 0.012, 0.03, 0.002), [0, 0.0, -0.06]);                     // the trigger housing under the receiver

    // ---- Pistol grip (bakelite): the front of the thumbhole stock ----
    b.add('root', FK, F, K.profile(GRIP, 0.032, 0.007));
    for (i = 0; i < 4; i++) both(function (s) { b.add('root', FK, F, K.box(0.0012, 0.004, 0.026), [s * 0.0163, -0.03 - i * 0.018, 0.032 + i * 0.006], [-0.28, 0, 0]); });

    // ---- Skeleton thumbhole stock: a comb bar from the receiver's back to the butt, a lower bar from the grip's heel, a front strut;
    // a ribbed rubber butt pad ----
    b.pivot('stock', 'root', [0, 0, 0]);
    var BZ = 0.33, BT = 0.068, BB = -0.068;                                                                // the butt's back, top and bottom
    b.add('stock', FK, F, K.box(0.032, 0.03, BZ - RZ0 + 0.004, 0.006), [0, 0.052, (RZ0 + BZ) / 2]);        // the comb bar (top of the thumbhole)
    b.add('stock', FK, F, K.box(0.034, BT - BB, 0.05, 0.008), [0, (BT + BB) / 2, BZ - 0.022]);             // the butt upright
    rod(b, 'stock', FK, F, [0, -0.096, 0.066], [0, BB + 0.012, BZ - 0.04], 0.011, 8);                        // the lower bar from the grip's heel
    b.add('stock', FK, F, K.box(0.028, 0.118, 0.026, 0.006), [0, -0.018, 0.19]);                            // the strut between the comb and the lower bar
    b.add('stock', 'polymer', L.rubber, K.box(0.036, BT - BB + 0.004, 0.012, 0.004), [0, (BT + BB) / 2, BZ + 0.008]); // the pad
    for (i = 0; i < 6; i++) b.add('stock', 'polymer', L.rubber, K.box(0.038, 0.004, 0.014, 0.001), [0, BB + 0.012 + i * 0.022, BZ + 0.01]);
    both(function (s) { b.add('stock', 'steel', L.dark, K.cyl(0.004, 0.0015, 8), [s * 0.0172, 0.0, BZ - 0.03], SIDE); }); // the sling swivel stud

    var g = b.build(name); g.userData.muzzle = g.userData.parts.muzzle;
    return g;
  }

  // ---- Looks C to F (2026-11-29, Laurent: "Let's make the Raptor look like the weapon concepts in this image", a sheet of four rifle
  // concepts, sketches/raptor/raptor-ref-ar-concepts-2026-11-29.webp). One look per concept, top to bottom; every one keeps the two
  // barrels side by side [FIXED: R1996]. The four share the sheet's receiver: a dark stamped lower, a light grey top cover with a silver
  // bolt window, a long top rail, a boxy handguard with a dark vented block at its front, a curved magazine (F: a straight one) and an
  // AK-style grip; the colours, muzzle end, stock and optic differ. Original shapes in the sheet's style, not a copy [CLAUDE: sizes].
  //   C  "Compact green": olive body, bright green curved magazine and vertical foregrip, short twin muzzle block, red-dot box, folding tube stock.
  //   D  "Brown stock": dark body, long box shroud with a red stripe round the two bores, open red-dot, solid brown bakelite stock and grip.
  //   E  "Tan skeleton": tan handguard and skeleton stock, a long brown twin shroud with white straps, a laser box under it, a tall sight block.
  //   F  "Marksman": dark body, long twin barrels with a white band, a scope, a folded bipod, a red block on the receiver, a straight orange
  //      magazine, an adjustable stock with a cheek riser.
  var AR = {
    C: { body: 'arOlive', hg: 'arOlive', hgK: 'polymer', mag: 'arGreen', magK: 'plastic', grip: 'arOlive', gripK: 'polymer', stock: 'arBlack', front: 'short', optic: 'box', stockKind: 'fold', foregrip: 'arGreen', magShape: 'curvedLong' },
    D: { body: 'arBlack', hg: 'arBlack', hgK: 'polymer', mag: 'arBlack', magK: 'polymer', grip: 'arBrown', gripK: 'bakelite', stock: 'arBrown', front: 'box', optic: 'dot', stockKind: 'solid', magShape: 'curved' },
    E: { body: 'arMud', hg: 'arTan', hgK: 'polymer', mag: 'arBlack', magK: 'polymer', grip: 'arTan', gripK: 'polymer', stock: 'arTan', front: 'straps', optic: 'post', stockKind: 'skeleton', laser: true, magShape: 'curved' },
    // F: no built-in optic (2026-11-30, Laurent: "use F, but have no base Sight applies on the weapon"; was a scope); the rail's iron sights stay
    F: { body: 'arBlack', hg: 'arBlack', hgK: 'polymer', mag: 'arOrange', magK: 'plastic', grip: 'arBlack', gripK: 'polymer', stock: 'arBlack', front: 'long', optic: null, stockKind: 'adjust', bipod: true, redBlock: true, magShape: 'straight' }
  };
  // ---- Texture loops on F (2026-11-30, Laurent: "loop on the textures so they feel closer to the inspiration image", a photo of a short
  // two-tone FDE rifle, sketches/raptor/raptor-ref-fde-photo-2026-11-30.png). F's shape, no optic.
  //   G  loop 1: the photo's palette and finish. Bronze anodized front (handguard, vented block, barrels), sand anodized receiver, cover
  //      and rail, a sand polymer magazine, grip and stock, black small parts (trigger, selector, sights, muzzle caps, buffer tube, bipod).
  //      No red, white or orange (the photo has none). Material 'anodized' (weapon-kit.js): satin, fine grain, paler rubs, no bare silver.
  //   H  loop 2, from looking at G next to the photo: the two tones meet in one line on the receiver as in the photo (the upper's front
  //      third bronze), slotted handguard sides (long M-LOK slots, two rows), a recessed panel with engraved marks on the lower, a
  //      flared magwell with a raised logo square, a stippled patch on the grip, the magazine's ribbed panels and its base plate.
  var FDE = { body: 'arSand', cover: 'arSand', rail: 'arSand', vent: 'arBronze', hg: 'arBronze', hgK: 'anodized', metalK: 'anodized', barrel: 'arBronze',
    band: false, bolt: 'arSand', knob: 'arBlack', accent: 'arBlack', redBlock: false, mag: 'arSandPoly', magK: 'plastic', grip: 'arSandPoly', gripK: 'polymer',
    stock: 'arSandPoly', stockK: 'plastic', front: 'long', optic: null, stockKind: 'adjust', bipod: true, magShape: 'straight' };
  AR.G = Object.assign({}, FDE);
  // H also warms the palette (G's sand read grey-green under the viewer's light next to the photo's rose tan) and makes the grip
  // smooth moulded polymer like the photo's, the stippling only on its patch
  AR.H = Object.assign({}, FDE, { details: true, body: 'arSandW', cover: 'arSandW', rail: 'arSandW', bolt: 'arSandW', vent: 'arBronzeW', hg: 'arBronzeW', barrel: 'arBronzeW',
    mag: 'arSandPolyW', grip: 'arSandPolyW', gripK: 'plastic', stock: 'arSandPolyW' });
  // 2026-11-30 (Laurent: "I like H, but let's change the Mag and the barrels to black, and add some ribs around the main body on the weapon to add
  // some texture to it"): black magazine (dark grey ribs) and black barrels and web; raised ribs wrapping the receiver in two groups, behind the
  // engraved panel and in front of the magwell, clear of the bolt window and the magwell flare [CLAUDE: counts and places]
  Object.assign(AR.H, { mag: 'arBlack', magRib: 'arGreyDark', barrel: 'arBlack', ribs: true });
  OPTIONS.G = { name: 'G. FDE loop 1', note: 'F without its scope, in the photo\'s two tones: bronze anodized handguard and barrels, sand anodized receiver and rail, sand polymer magazine, grip and stock, black small parts; satin anodized finish, no red, white or orange.' };
  OPTIONS.H = { name: 'H. FDE loop 2', note: 'Loop 1 with the photo\'s details: the bronze runs back over the upper\'s front third, long slots in the handguard sides, engraved marks in a recessed panel, a flared magwell with a raised logo square, a stippled grip patch, ribbed magazine panels and base plate.' };
  // H's extra details (loop 2), all painted parts or thin plates on the existing shapes
  function arDetails(b, L, HC, HL, VZ0) {
    var i;
    if (L.ribs) [0.024, 0.016, 0.008, -0.172, -0.18, -0.188].forEach(function (z) { // raised bands round the receiver, under the rail
      b.add('root', 'anodized', L.body, K.box(0.0465, 0.088, 0.004, 0.0012), [0, 0.0415, z]);
    });
    both(function (s) {
      for (var r = 0; r < 2; r++) for (var c = 0; c < 2; c++) b.add('root', 'polymer', 'arBlack', K.box(0.0008, 0.008, 0.05), [s * 0.0232, 0.045 + r * 0.02, AZ1 - 0.035 - c * 0.07], null, { noWear: true }); // M-LOK slots
      b.add('root', 'anodized', L.hg, K.box(0.0006, 0.026, 0.075), [s * 0.0213, 0.072, AZ1 + 0.04], null, { noWear: true });   // the bronze over the upper's front third
      b.add('root', 'anodized', 'arSandDark', K.box(0.0006, 0.03, 0.06, 0.002), [s * 0.0203, 0.034, -0.02], null, { noWear: true }); // the recessed panel
      for (i = 0; i < 3; i++) b.add('root', 'polymer', 'arBlack', K.box(0.0004, 0.0016, 0.03 - i * 0.006), [s * 0.0207, 0.042 - i * 0.006, -0.02], null, { noWear: true }); // engraved lines
      b.add('root', 'anodized', L.body, K.box(0.003, 0.03, 0.03, 0.002), [s * 0.0215, 0.002, MW], null, { noWear: true });        // the magwell's flare
      b.add('root', 'anodized', 'arSandDark', K.box(0.0006, 0.014, 0.014, 0.001), [s * 0.0232, 0.002, MW], null, { noWear: true }); // its logo square
      for (i = 0; i < 4; i++) b.add('root', 'polymer', 'arSandDark', K.box(0.0006, 0.004, 0.012), [s * 0.0166, -0.05 - i * 0.008, 0.042 + i * 0.002], [-0.28, 0, 0], { noWear: true }); // grip stippling
    });
  }
  OPTIONS.C = { name: 'C. Compact green', note: 'Concept sheet, first gun: olive body, a bright green curved magazine and ribbed vertical foregrip, the two bores in a short dark block at the front of the vented handguard, a boxy red-dot sight, a folding tube stock.' };
  OPTIONS.D = { name: 'D. Brown stock', note: 'Concept sheet, second gun: dark body, a long box shroud with a red stripe and the two bores in its face, an open red-dot on a riser, a solid brown bakelite stock and grip, a black curved magazine.' };
  OPTIONS.E = { name: 'E. Tan skeleton', note: 'Concept sheet, third gun: tan handguard, grip and skeleton stock over a brown lower, a long brown twin shroud held by white straps, a laser box hanging under it, a tall sight block, a black curved magazine.' };
  OPTIONS.F = { name: 'F. Marksman', note: 'Concept sheet, fourth gun: dark body with a red block on the receiver, long twin barrels with a white band, a scope, a folded bipod, a straight orange magazine, an adjustable stock with a cheek riser.' };
  var AZ0 = 0.03, AZ1 = -0.2, HZ1 = -0.38, MW = -0.14; // the receiver's back and front, the handguard's front, the magwell

  // a curved magazine on the 'mag' pivot (top at the pivot), bending forward as it goes down; len, the drop; bend, the forward reach at the foot
  function curvedMag(b, kind, col, len, bend) {
    var n = 6, front = [], back = [], i;
    for (i = 0; i <= n; i++) { var t = i / n, y = -t * len, z = -bend * t * t, w = 0.05 + 0.006 * t; front.push([z - w / 2, y]); back.push([z + w / 2, y]); }
    var pts = front.concat(back.reverse());
    b.add('mag', kind, col, K.profile(pts, 0.026, 0.003));
    for (i = 1; i < 4; i++) { var tt = i / 4.5; both(function (s) { b.add('mag', 'polymer', 'carbHole', K.box(0.0008, 0.004, 0.036), [s * 0.0131, -tt * len, -bend * tt * tt], [-2 * bend * tt / len, 0, 0], { noWear: true }); }); }
    b.add('mag', kind, col, K.box(0.03, 0.008, 0.06, 0.002), [0, -len - 0.002, -bend - 0.002], [-2 * bend / len, 0, 0]); // the floor plate
  }

  function makeAR(name, look) {
    var L = AR[look], b = K.builder(), i, BODY = L.body, MK = L.metalK || 'steel', ACC = L.accent || 'arRed';
    b.pivot('trigger', 'root', [0, -0.006, -0.026]);
    b.add('trigger', 'steel', 'arBlack', K.profile(TRIG, 0.006, 0.001));
    // ---- receiver: the dark stamped lower, the light grey top cover with the silver bolt window and the charging knob ----
    var RL = AZ0 - AZ1, RCZ = (AZ0 + AZ1) / 2;
    b.add('root', MK, BODY, K.box(0.04, 0.062, RL, 0.003), [0, 0.029, RCZ]);
    b.add('root', MK, L.cover || 'arGreyLight', K.box(0.042, 0.026, RL + 0.006, 0.004), [0, 0.072, RCZ - 0.003]);
    b.add('root', 'steel', 'arBlack', K.box(0.002, 0.016, 0.08), [0.021, 0.064, -0.07]);                      // the ejection window
    b.add('root', MK, L.bolt || 'arSilver', K.box(0.003, 0.01, 0.06), [0.0215, 0.064, -0.07]);                      // the bolt in it
    b.add('root', 'steel', L.knob || 'arSilver', K.box(0.012, 0.006, 0.016, 0.002), [0.028, 0.066, -0.11]);              // the charging knob
    b.add('root', 'steel', 'arBlack', K.box(0.003, 0.008, 0.045, 0.001), [0.021, 0.025, -0.02], [0.15, 0, 0]); // the selector
    if (L.redBlock) b.add('root', L.redBlock === true ? 'paint' : MK, L.redBlock === true ? 'arRed' : L.redBlock, K.box(0.043, 0.022, 0.05, 0.003), [0, 0.04, -0.095]);    // F: the red block over the magwell
    // ---- the long top rail from the receiver's back to the handguard's front, iron sights folded at its ends ----
    var RAILZ0 = AZ0 - 0.005, RAILZ1 = HZ1 + 0.01, RAILY = 0.089;
    b.add('root', MK, L.rail || 'arBlack', K.box(0.022, 0.008, RAILZ0 - RAILZ1, 0.001), [0, RAILY, (RAILZ0 + RAILZ1) / 2]);
    for (i = 0; i < 22; i++) b.add('root', 'polymer', 'carbHole', K.box(0.0225, 0.0012, 0.004), [0, RAILY + 0.0035, RAILZ0 - 0.012 - i * 0.018], null, { noWear: true });
    b.add('root', 'steel', 'arBlack', K.box(0.02, TOP - 0.004 - RAILY, 0.01, 0.001), [0, (TOP - 0.004 + RAILY) / 2 + 0.002, RAILZ0 - 0.01]);   // the rear sight
    b.add('root', 'steel', 'arBlack', K.box(0.004, TOP - 0.002 - RAILY, 0.008, 0.001), [0, (TOP - 0.002 + RAILY) / 2 + 0.002, RAILZ1 + 0.012]); // the front post
    // ---- handguard: a boxy colour shell with ribs underneath, a dark vented block on its front half ----
    var HL = AZ1 - HZ1, HC = (AZ1 + HZ1) / 2, VZ0 = HC - 0.01;
    b.add('root', L.hgK, L.hg, K.box(0.046, 0.058, HL, 0.005), [0, 0.054, HC]);
    if (L.details) arDetails(b, L, HC, HL, VZ0);
    for (i = 0; i < 5; i++) b.add('root', L.hgK, L.hg, K.box(0.04, 0.005, 0.01, 0.002), [0, 0.023, AZ1 - 0.02 - i * 0.034]);
    b.add('root', MK, L.vent || 'arBlack', K.box(0.048, 0.05, VZ0 - HZ1, 0.004), [0, 0.058, (VZ0 + HZ1) / 2]);
    both(function (s) { for (var r = 0; r < 3; r++) for (var c = 0; c < 5; c++) b.add('root', 'polymer', 'carbHole', K.box(0.0008, 0.008, 0.01), [s * 0.0242, 0.043 + r * 0.012, VZ0 - 0.012 - c * 0.016], null, { noWear: true }); });
    // ---- the two barrels side by side, per look ----
    var TX2 = 0.014, MZ2;
    function bores(z, r) { both(function (s) { b.add('root', 'polymer', 'carbHole', K.cyl(r || 0.0045, 0.002, 10), [s * TX2, Y, z], null, { noWear: true }); }); }
    if (L.front === 'short') {           // C: a short dark block, the bores in its face
      MZ2 = HZ1 - 0.035;
      b.add('root', 'steel', 'arBlack', K.box(0.05, 0.044, 0.035, 0.004), [0, Y, HZ1 - 0.0175]);
      bores(MZ2 - 0.001);
    } else if (L.front === 'box') {      // D: a long rectangular shroud, a red stripe round it, a dark end frame
      MZ2 = HZ1 - 0.2;
      b.add('root', 'steel', 'arGreyDark', K.box(0.054, 0.046, 0.2, 0.004), [0, Y, HZ1 - 0.1]);
      b.add('root', 'paint', 'arRed', K.box(0.055, 0.047, 0.006), [0, Y, HZ1 - 0.12], null, { noWear: true });
      b.add('root', 'steel', 'arBlack', K.box(0.058, 0.05, 0.016, 0.004), [0, Y, MZ2 + 0.008]);
      b.add('root', 'steel', 'arBlack', K.box(0.01, 0.008, 0.2), [0, Y - 0.028, HZ1 - 0.1]);                // the strip under it
      bores(MZ2 - 0.001, 0.007);
    } else if (L.front === 'straps') {   // E: two brown tubes in white straps, a dark ring at the front
      MZ2 = HZ1 - 0.23;
      both(function (s) { b.add('root', 'steel', 'arBrownShroud', K.cyl(0.019, 0.23, 16), [s * TX2, Y, HZ1 - 0.115]); });
      [-0.03, -0.07, -0.11, -0.2].forEach(function (dz) { b.add('root', 'paint', 'arWhite', K.box(0.068, 0.04, 0.008, 0.003), [0, Y, HZ1 + dz]); });
      both(function (s) { b.add('root', 'steel', 'arBlack', K.cyl(0.02, 0.014, 16), [s * TX2, Y, MZ2 + 0.007]); });
      bores(MZ2 - 0.001, 0.006);
    } else {                              // F: two long barrels with a white band near the muzzle
      MZ2 = HZ1 - 0.34;
      both(function (s) {
        b.add('root', MK, L.barrel || 'arGreyDark', K.cyl(0.015, 0.34, 14), [s * TX2, Y, HZ1 - 0.17]);
        if (L.band !== false) b.add('root', 'paint', L.band || 'arWhite', K.cyl(0.0155, 0.03, 14), [s * TX2, Y, MZ2 + 0.06], null, { noWear: true });
        b.add('root', 'steel', 'arBlack', K.cyl(0.016, 0.012, 14), [s * TX2, Y, MZ2 + 0.006]);
      });
      b.add('root', MK, L.barrel || 'arGreyDark', K.box(0.008, 0.02, 0.32), [0, Y, HZ1 - 0.16]);                    // the web between them
      bores(MZ2 - 0.001, 0.005);
    }
    b.pivot('muzzle', 'root', [0, Y, MZ2 - 0.004]);
    // ---- under the handguard: C's vertical foregrip, E's laser box, F's folded bipod ----
    if (L.foregrip) {
      var FGZ = HZ1 + 0.05;
      b.add('root', 'steel', 'arBlack', K.box(0.02, 0.008, 0.04, 0.002), [0, 0.022, FGZ]);
      b.add('root', 'plastic', L.foregrip, K.box(0.026, 0.08, 0.028, 0.006), [0, -0.022, FGZ]);
      for (i = 0; i < 5; i++) b.add('root', 'plastic', L.foregrip, K.box(0.028, 0.004, 0.03, 0.001), [0, -0.05 + i * 0.013, FGZ]);
    }
    if (L.laser) {
      b.add('root', 'steel', 'arBlack', K.box(0.012, 0.03, 0.012, 0.002), [0, Y - 0.035, HZ1 - 0.06]);
      b.add('root', 'steel', 'arBlack', K.box(0.03, 0.026, 0.05, 0.004), [0, Y - 0.062, HZ1 - 0.06]);
      b.add('root', 'ember', 'arRed', K.cyl(0.004, 0.002, 8), [0.006, Y - 0.062, HZ1 - 0.086], null, { noWear: true });
    }
    if (L.bipod) {
      b.add('root', 'steel', 'arBlack', K.box(0.03, 0.012, 0.03, 0.003), [0, 0.02, HZ1 + 0.02]);
      both(function (s) { rod(b, 'root', 'steel', 'arBlack', [s * 0.01, 0.014, HZ1 + 0.02], [s * 0.012, 0.012, HZ1 - 0.2], 0.0035, 6); });
      b.add('root', 'paint', ACC, K.box(0.032, 0.006, 0.014, 0.001), [0, 0.012, HZ1 - 0.19]);              // the feet's red clamp
    }
    // ---- magazine ----
    b.pivot('mag', 'root', [0, -0.002, MW]);
    if (L.magShape === 'straight') {
      b.add('mag', L.magK, L.mag, K.box(0.026, 0.07, 0.05, 0.003), [0, -0.035, 0], [0.05, 0, 0]);
      b.add('mag', L.magK, L.mag, K.box(0.03, 0.008, 0.054, 0.002), [0, -0.072, -0.004]);
      if (L.details) both(function (sd) { for (var q = 0; q < 3; q++) b.add('mag', L.magK, L.magRib || 'arSandDark', K.box(0.0008, 0.016, 0.036, 0.001), [sd * 0.0133, -0.016 - q * 0.02, -0.001 - q * 0.001], [0.05, 0, 0], { noWear: true }); }); // H: ribbed panels
    } else curvedMag(b, L.magK, L.mag, L.magShape === 'curvedLong' ? 0.15 : 0.12, L.magShape === 'curvedLong' ? 0.06 : 0.045);
    b.add('root', 'steel', BODY, K.box(0.032, 0.01, 0.058, 0.002), [0, -0.003, MW]);                      // the magwell lip
    // ---- trigger guard and grip ----
    b.add('root', 'steel', 'arBlack', K.box(0.01, 0.005, 0.052, 0.002), [0, -0.036, -0.036]);
    rod(b, 'root', 'steel', 'arBlack', [0, -0.036, -0.062], [0, -0.004, -0.074], 0.0035, 6);
    b.add('root', L.gripK, L.grip, K.profile(GRIP, 0.032, 0.007));
    for (i = 0; i < 4; i++) both(function (s) { b.add('root', L.gripK, L.grip, K.box(0.0012, 0.004, 0.026), [s * 0.0163, -0.03 - i * 0.018, 0.032 + i * 0.006], [-0.28, 0, 0]); });
    // ---- optic on the rail ----
    var OY = RAILY + 0.004;
    if (L.optic === 'box') {             // C: a boxy red-dot
      b.add('root', 'steel', 'arBlack', K.box(0.02, 0.008, 0.03, 0.002), [0, OY + 0.004, -0.08]);
      b.add('root', 'steel', 'arGreyDark', K.box(0.034, 0.032, 0.036, 0.005), [0, OY + 0.024, -0.08]);
      b.add('root', 'glass', 0x6fb0ff, K.box(0.022, 0.02, 0.002), [0, OY + 0.026, -0.0985]);
      b.add('root', 'steel', 'arBlack', K.cyl(0.004, 0.004, 8), [0.019, OY + 0.03, -0.075], SIDE);
    } else if (L.optic === 'dot') {      // D: an open red-dot on a riser
      b.add('root', 'steel', 'arBlack', K.box(0.02, 0.016, 0.03, 0.002), [0, OY + 0.008, -0.08]);
      b.add('root', 'steel', 'arGreyDark', K.box(0.03, 0.006, 0.04, 0.002), [0, OY + 0.019, -0.08]);
      both(function (s) { b.add('root', 'steel', 'arGreyDark', K.box(0.004, 0.022, 0.006, 0.001), [s * 0.013, OY + 0.033, -0.095]); });
      b.add('root', 'steel', 'arGreyDark', K.box(0.03, 0.004, 0.006, 0.001), [0, OY + 0.045, -0.095]);
      b.add('root', 'paint', 'arRed', K.box(0.01, 0.006, 0.01, 0.001), [0.01, OY + 0.025, -0.07]);
    } else if (L.optic === 'post') {     // E: a tall sight block with red marks
      b.add('root', 'steel', 'arBlack', K.box(0.02, 0.036, 0.03, 0.003), [0, OY + 0.018, -0.12]);
      b.add('root', 'paint', 'arRed', K.box(0.021, 0.004, 0.012, 0.001), [0, OY + 0.034, -0.12]);
    } else if (L.optic === 'scope') {    // F: a scope in two rings
      var SY = OY + 0.034;
      [-0.03, -0.11].forEach(function (z) { b.add('root', 'steel', 'arBlack', K.box(0.02, SY - OY, 0.012, 0.002), [0, (SY + OY) / 2, z]); });
      b.add('root', 'steel', 'arGreyDark', K.cyl(0.013, 0.16, 14), [0, SY, -0.07]);
      b.add('root', 'steel', 'arGreyDark', K.cyl(0.02, 0.05, 16, 0.02), [0, SY, -0.175]);
      b.add('root', 'steel', 'arGreyDark', K.cyl(0.016, 0.03, 14, 0.013), [0, SY, -0.15]);
      b.add('root', 'steel', 'arBlack', K.cyl(0.016, 0.04, 14), [0, SY, 0.03]);
      b.add('root', 'glass', 0x6fb0ff, K.cyl(0.017, 0.002, 16), [0, SY, -0.201]);
      b.add('root', 'steel', 'arBlack', K.cyl(0.006, 0.014, 8), [0, SY + 0.018, -0.07], UPR);
      b.add('root', 'paint', 'arRed', K.cyl(0.0062, 0.003, 8), [0, SY + 0.026, -0.07], UPR);
    }
    // ---- stock ----
    b.pivot('stock', 'root', [0, 0, 0]);
    var SC = L.stock, BZ = 0.31;
    if (L.stockKind === 'fold') {        // C: a folding frame of tubes, a flat butt plate
      rod(b, 'stock', 'steel', SC, [0, 0.062, AZ0], [0, 0.058, BZ], 0.007, 8);
      rod(b, 'stock', 'steel', SC, [0, 0.0, AZ0 + 0.01], [0, -0.035, BZ - 0.01], 0.006, 8);
      rod(b, 'stock', 'steel', SC, [0, 0.058, BZ - 0.08], [0, -0.028, BZ - 0.07], 0.005, 8);
      b.add('stock', 'steel', SC, K.box(0.02, 0.016, 0.02, 0.003), [0, 0.03, AZ0 + 0.01]);                   // the hinge block
      b.add('stock', 'polymer', 'arBlack', K.box(0.03, 0.11, 0.012, 0.004), [0, 0.015, BZ]);
    } else if (L.stockKind === 'solid') { // D: a solid bakelite stock, a dark plate on its side
      b.add('stock', 'bakelite', SC, K.profile([[AZ0 - 0.002, 0.07], [AZ0 - 0.002, 0.004], [BZ, -0.075], [BZ + 0.01, -0.075], [BZ + 0.01, 0.066], [BZ - 0.1, 0.07]], 0.036, 0.005));
      both(function (s) { b.add('stock', 'steel', 'arBlack', K.box(0.002, 0.024, 0.03, 0.001), [s * 0.0182, 0.02, BZ - 0.08]); });
      b.add('stock', 'polymer', 'arBlack', K.box(0.038, 0.144, 0.01, 0.003), [0, -0.004, BZ + 0.015]);
    } else if (L.stockKind === 'skeleton') { // E: a skeleton stock, top bar, butt, a diagonal and a curved lower strut
      b.add('stock', 'polymer', SC, K.box(0.03, 0.022, BZ - AZ0, 0.005), [0, 0.06, (AZ0 + BZ) / 2]);
      b.add('stock', 'polymer', SC, K.box(0.032, 0.14, 0.04, 0.006), [0, 0.0, BZ - 0.02]);
      rod(b, 'stock', 'polymer', SC, [0, 0.005, AZ0 + 0.005], [0, -0.06, BZ - 0.04], 0.009, 8);
      rod(b, 'stock', 'polymer', 'arBlack', [0, 0.05, 0.12], [0, -0.03, 0.17], 0.005, 6);
      rod(b, 'stock', 'polymer', 'arBlack', [0, 0.05, 0.2], [0, -0.045, 0.22], 0.005, 6);
      b.add('stock', 'polymer', 'arBlack', K.box(0.034, 0.142, 0.01, 0.003), [0, 0.0, BZ + 0.004]);
    } else {                              // F: a buffer tube, an adjustable body with a cheek riser
      b.add('stock', 'steel', 'arBlack', K.cyl(0.014, 0.2, 12), [0, 0.055, AZ0 + 0.1]);
      b.add('stock', L.stockK || 'polymer', SC, K.box(0.036, 0.05, 0.16, 0.006), [0, 0.04, BZ - 0.08]);
      b.add('stock', L.stockK || 'polymer', SC, K.box(0.03, 0.016, 0.1, 0.004), [0, 0.072, BZ - 0.07]);              // the cheek riser
      b.add('stock', 'paint', ACC, K.box(0.006, 0.01, 0.01, 0.001), [0.019, 0.04, BZ - 0.12]);        // the release lever
      b.add('stock', L.stockK || 'polymer', SC, K.box(0.036, 0.13, 0.03, 0.006), [0, -0.005, BZ - 0.005]);
      b.add('stock', 'polymer', 'arBlack', K.box(0.038, 0.134, 0.01, 0.003), [0, -0.005, BZ + 0.014]);
    }
    var g = b.build(name); g.userData.muzzle = g.userData.parts.muzzle;
    return g;
  }

  // the left hand under the two tubes, a little in front of the nose (PirateKit.leftHand: a hand round a cylinder along z);
  // C: round its vertical foregrip; D to F: under the handguard's vented block
  function grip(id) {
    if (id === 'C' && window.NewWeaponsC) return { right: P9Model.grip().right, left: NewWeaponsC.vGrip([0, 0.018, HZ1 + 0.05], [-0.36, -0.34, 0.12]) };
    var Lh = AR[id] ? PirateKit.leftHand(0.054, 0.03, HZ1 + 0.05) : PirateKit.leftHand(Y, TX + TR, RZ1 - 0.17); Lh.elbow = [-0.4, -0.3, 0.05];
    return { right: P9Model.grip().right, left: Lh };
  }
  return { options: OPTIONS, make: function (id) { return AR[id] ? makeAR('raptor-' + id, id) : make('raptor-' + (LOOKS[id] ? id : 'A'), id); }, grip: grip, sightLine: TOP, bore: Y, tubes: TX };
})();
