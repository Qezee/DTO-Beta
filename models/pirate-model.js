// Pirate model (3D Assets, 2026-11-13). Contract: pirate-build-plan.md ("Code contract").
// PirateModel.make(option, { type, weapon, flashlight, typeMarks }) -> THREE.Group
//   about 1.8 m tall, feet on y = 0, facing +z, rest pose: every pivot has zero rotation (arms hang, legs straight).
//   type: 'rat' | 'bandit' | 'seeker' | 'hunter' | 'raider'; weapon: 'muncher' (the Mulcher) | 'bulkhead' (the Hunter's) | 'torch'| 'torch' (Pirate Cutting
//   Torch, TorchModel option P); flashlight: a worn lamp (DEFAULTS.lampMount: helmet or right shoulder); typeMarks: the small per-type difference (R350).
//   group.userData: { muzzle (shot origin), lamp (flashlight origin, aims +z, or null), eye (head height for sight),
//                     hitHeight (m), parts (named pivots), gun, soles (floor contact markers), tris, option, type, ... }
// PirateModel.options() -> [{ id, name, refs }]
// Look (R349, R350): red armour in ref A's pattern, ref B's hair, leather and glowing cyber eyes, ref C's robotic jaw
// and red accent. Raider: the same body, a closed helmet, the Pirates' red hand (PirateKit decal, R152) on the helmet
// and the chest plate, placed as ref D places its mark (upper left chest). Ref D's own emblem is never used.
// Every part is grouped per pivot and material and merged (WeaponKit.builder), as the Astropod model.
// Pivots (userData.parts): hips > spine > head > eye; spine > armR/L > foreR/L > handR/L; hips > legR/L > shinR/L > footR/L.
//   R = the Pirate's right (-x), L = its left (+x). The weapon hangs in handR, the flashlight in handL (pivot lightL > lamp).
// Numbers below (DEFAULTS) move to CONFIG.pirateLook when the picked look is joined into the game.
var PirateModel = (function () {
  var DEFAULTS = {
    texelsPerMetre: 128,    // painted texture density (ship 32 px/m, containers 96, weapons 400): seen from 2 to 15 m
    sides: 7,               // edges round an arm or a leg
    weaponScale: 1.15,      // held weapons a little over real size so they read at gameplay distance [CLAUDE]
    weaponAt: [0, -0.05, 0.02], // top of the weapon's grip in the right hand (wrist space, m)
    lampAt: [0, -0.07, 0.02],   // flashlight in the left hand (wrist space, m), when lampMount is 'hand'
    // 2026-11-17 (Laurent): flashlights are worn, not held: on the helmet (Raider) or on the right shoulder (Seeker, Hunter,
    // Mercenary). 'hand' brings back the old hand-held lamp. Mount points [CLAUDE]: shoulder = spine space, front of the right
    // shoulder strap; head = head space, the right side of the helmet or mask (R = -x)
    lampMount: { raider: 'head', exMarine: 'head', other: 'shoulder' }, // exMarine (2026-11-22): on its helmet like the Raider's
    lampShoulderAt: [-0.19, 0.44, 0.13],
    lampHeadAt: [-0.15, 0.15, 0.03],
    // Small cutter for Mulcher Pirates (R351, flavour): held in the right hand while cutting a door, otherwise on the right hip
    cutter: { scale: 1.15, holsterAt: [-0.2, -0.1, 0.05] }, // holsterAt: hips space (m), R = -x
    // Joints (m, each from its parent pivot). Feet: ankle 0.09 above the floor, soles on y = 0.
    joints: { hips: 0.98, spine: 0.08, neck: 0.46, eyeY: 0.155, eyeZ: 0.105, shoulderX: 0.2, shoulderY: 0.37,
              upperArm: 0.29, foreArm: 0.26, hipX: 0.1, hipDrop: 0.06, thigh: 0.42, shin: 0.41 },
    // Colours: placeholders for Laurent to tune (red armour picked from ref A, R349)
    colours: {
      armour: 0x9e2a1e,     // red armour plates (ref A)
      armourDark: 0x561611, // darker red trim and second layers
      leather: 0x2c2826,    // under-suit leather (ref B)
      leatherBrown: 0x45301f, // belts, straps, pouches
      underArmour: 0x1f2022, // option C: black segmented under-armour (ref C)
      boot: 0x1c1a18,
      skin: 0xb38a74,
      hair: 0x9d9b96,       // ref B's silver-grey hair
      steel: 0x6d7275,      // jaw piece, buckles
      darkSteel: 0x2e3235,  // eye band, mask, visor, slots
      eye: 0xff2a1a,        // glowing cyber eyes and red accent lights (ref B, ref C)
      goggle: 0x39ff5a,     // 2026-11-17 (Laurent): the Mercenary's green goggle lenses (instead of the red eyes)
      // 2026-11-17 (Laurent, R571): the Mercenary wears the Security Plate's look (item look A, Uncommon) instead of the red Pirate armour:
      // these replace the keys of the same name while a Mercenary is built (see col)
      // 2026-11-17 (Laurent): "way too dark to be the Security Plate": mid grey plates, darker grey trim (was 0x1c1d1f / 0x55595b)
      merc: { armour: 0x6b7073,     // grey painted steel plates
              armourDark: 0x484c4e, // darker grey trim and second layers
              eye: 0x39ff5a,        // its accent lights green like the goggles
              band: 0x3f7fd8 },     // the Uncommon rarity band along the top of the chest plate (CONFIG.loot.rarityColour.uncommon)
      // 2026-11-17 (Laurent): what each type wears (TYPE_LOOK below). Pirate Armour Level 1 (Bandit, Raider, Hunter): the item's
      // colours (item-models PIRATE_ARMOUR, tier 1: oxblood plates, grey-green scrap sides)
      pirate1: { armour: 0x6e2a1e, armourDark: 0x59594f },
      // Pirate Armour Level 2 (Rogue): black armour, grey sides (ARMOUR_COLOURS.pirateArmour2), a black helmet and a near-black
      // visor (the red seam still outlines it); red belt and pouch as the item's red pouches
      pirate2: { armour: 0x161718, armourDark: 0x44484a, domeShell: 0x141516, domeVisor: 0x0d0607, leatherBrown: 0x7a1c16 },
      // No armour (Rat, Seeker): black suit, no plates (the plates are left off, see BARE)
      bare: { leather: 0x18181a, leatherBrown: 0x232221, underArmour: 0x131315, boot: 0x111112, armour: 0x202123, armourDark: 0x18181a },
      ratCloth: 0x3a3632,   // 2026-11-17 [CLAUDE]: the Rat's headpiece cloth, charcoal so it reads against the black mask
      mask: 0x151516,       // 2026-11-17 (Laurent): the black ski mask every Pirate head wears (not the Raider's or Rogue's helmets)
      domeShell: 0x8a1c14,  // 2026-11-17 (Laurent): the Rogue's dome helmet, red (refs in sketches/pirate-refs/rogue/)
      domeVisor: 0x1e0403,  // its glossy full-face visor, a deep red glass, near black (ref 1 to 3) so the shell reads around it
      domeLine: 0xff3a22,   // the thin glowing seam round the visor (ref 2's lit trim, in red)
      scarf: 0xc8361f,      // option C: ref C's red scarf
      lens: 0xfff1d8,       // flashlight lens (the game's flashlight colour)
      chitin: 0x5a3a24,     // Hunter's trophy (Astropod mandible)
      bone: 0xcabf9f
    },
    // 2026-11-17 (Laurent): the Rat's headpiece to try: 'A' hood (open front, pointed, draped over the shoulders), 'B' knit
    // beanie with a folded cuff, 'C' cloth wrap round the head with a neck scarf. Viewer: RAT HEADPIECE buttons, ?shot={"ratHead":"B"}
    ratHead: 'B',          // 2026-11-17: Laurent picked B, the knit beanie
    // 2026-11-24 (Laurent, remodel from refs sketches/pirate-refs/rogue-2/): the Rogue's look, body and helmet (and the Rogue
    // Helmet item). Laurent picked A (R1417); null = the old black dome. Viewer: ROGUE LOOK buttons, ?shot={"rogueLook":"B"}; helmet viewer: Rogue look row
    rogueLook: 'A',
    // 2026-11-24 (Laurent, R1417): the visor glass is almost opaque, the face barely seen under it (0 clear, 1 solid); the Rogue Helmet
    // item matches (Laurent, 2026-11-24: "make the item's opacity and colour match")
    rogueVisorOpacity: 0.86,
    budget: { body: 3000, weapon: 1500, lamp: 120 } // triangles (3D Assets: creature 800 to 1,500; a humanoid with armour plates, two looks per part, gets 3,000)
  };
  var OPTIONS = [
    { id: 'A', name: 'Heavy plate, long hair, eye band', refs: 'A, B, C' },
    { id: 'B', name: 'Leather coat, eye mask', refs: 'B, A, C' },
    { id: 'C', name: 'Black under-armour, red scarf, ponytail', refs: 'C, A, B' }
  ];
  // What each option takes (all: red armour, leather, B's hair and glowing eyes, C's jaw piece)
  var LOOKS = {
    A: { suit: 'leather', pauldron: 'big', chest: 'segmented', thigh: true, shin: true, knee: 'disc', tassets: true, vambrace: true, coat: false, scarf: false, hair: 'long', face: 'band' },
    B: { suit: 'leather', pauldron: 'cap', chest: 'plate', thigh: false, shin: true, knee: 'pad', tassets: false, vambrace: true, coat: true, scarf: false, hair: 'side', face: 'mask' },
    C: { suit: 'under', pauldron: 'layered', chest: 'banded', thigh: true, shin: false, knee: 'pad', tassets: false, vambrace: false, coat: false, scarf: true, hair: 'tail', face: 'open' }
  };
  var TYPES = ['rat', 'bandit', 'seeker', 'hunter', 'raider', 'rogue', 'mercenary', 'exMarine'];
  var MARKS = { rat: 'Headpiece over the ski mask (DEFAULTS.ratHead: hood, beanie or wrap)', bandit: 'Bandolier with pouches', seeker: 'Scanner eyepiece and antenna', hunter: 'Astropod mandible trophies on the belt', raider: 'none (the helmet and red hands are the Raider look)',
    rogue: 'look A (2026-11-24, R1417): a black padded hood round an almost opaque red-orange visor, a padded collar with glowing slashes', mercenary: 'green goggles over the eyes (always on, R569)',
    exMarine: 'the Raider helmet in white over the Mercenary gear (2026-11-22)' };

  var K = WeaponKit, PI = Math.PI, UP = [PI / 2, 0, 0];
  var PAL = null; // 2026-11-17: a colour set over the defaults while one model is built (the Mercenary's, R571)
  var RAT_HEAD = 'A'; // set per model in make()
  var RAT_HEADS = { A: 'Hood', B: 'Knit beanie', C: 'Cloth wrap and scarf' };
  var TYPE_LOOK = { bandit: 'pirate1', raider: 'pirate1', hunter: 'pirate1', rogue: 'pirate2', rat: 'bare', seeker: 'bare', mercenary: 'merc', exMarine: 'merc' }; // 2026-11-17 (Laurent); exMarine 2026-11-22: the Mercenary's gear
  var BARE = { pauldron: 'none', chest: 'none', thigh: false, shin: false, knee: 'pad', tassets: false, vambrace: 'none' }; // replaces these LOOKS keys for 'bare'
  function col(k) { return PAL && PAL[k] !== undefined ? PAL[k] : DEFAULTS.colours[k]; }
  function box(w, h, d, ch) { return K.box(w, h, d, ch); }
  function cyl(r, len, sides, rTop) { return K.cyl(r, len, sides || DEFAULTS.sides, rTop); } // along z; rot UP stands it up (rTop at the top)
  function sph(r, ws, hs, thetaLen) { var g = new THREE.SphereGeometry(r, ws || 8, hs || 6, 0, PI * 2, 0, thetaLen || PI).toNonIndexed(); g.userData.round = true; return g; }
  function disc(r, n) { return new THREE.CircleGeometry(r, n || 8).toNonIndexed(); } // faces +z

  // ---- Legs ----
  function leg(b, n, x, L) {
    var suit = L.suit === 'under' ? col('underArmour') : col('leather'), red = col('armour'), dk = col('armourDark');
    b.add('leg' + n, 'glove', suit, cyl(0.066, 0.42, 7, 0.084), [0, -0.21, 0], UP);
    b.add('shin' + n, 'glove', suit, cyl(0.052, 0.3, 7, 0.064), [0, -0.15, 0], UP);
    // Boots
    b.add('shin' + n, 'glove', col('boot'), cyl(0.057, 0.15, 7, 0.06), [0, -0.335, 0], UP);
    b.add('foot' + n, 'glove', col('boot'), box(0.105, 0.085, 0.25, 0.012), [0, -0.035, 0.04]);
    b.add('foot' + n, 'steel', col('darkSteel'), box(0.112, 0.018, 0.262), [0, -0.081, 0.042]);
    if (L.suit === 'under') { // ref C: black segmented bands down the leg
      [-0.1, -0.2, -0.3].forEach(function (y) { b.add('leg' + n, 'paint', col('underArmour'), cyl(0.074, 0.035, 7), [0, y, 0], UP); });
      [-0.08, -0.17].forEach(function (y) { b.add('shin' + n, 'paint', col('underArmour'), cyl(0.06, 0.035, 7), [0, y, 0], UP); });
    }
    if (L.thigh) { // front and outer thigh plates (ref A)
      b.add('leg' + n, 'paint', red, box(0.12, 0.22, 0.035, 0.008), [x * 0.005, -0.17, 0.072], [-0.06, 0, 0]);
      b.add('leg' + n, 'paint', dk, box(0.03, 0.19, 0.11, 0.006), [x * 0.078, -0.16, 0.005], [0, 0, x * 0.06]);
    }
    if (L.knee === 'disc') { // ref A: round knee plate with a dark ring
      b.add('shin' + n, 'paint', red, cyl(0.058, 0.04, 8), [0, -0.005, 0.06]);
      b.add('shin' + n, 'steel', col('darkSteel'), cyl(0.032, 0.046, 8), [0, -0.005, 0.064]);
    } else {
      b.add('shin' + n, 'paint', red, box(0.1, 0.1, 0.05, 0.012), [0, -0.01, 0.055]);
    }
    if (L.shin) b.add('shin' + n, 'paint', red, box(0.095, 0.24, 0.03, 0.008), [0, -0.19, 0.052], [0.04, 0, 0]);
    // Floor contact markers for the animator (no geometry): heel, toe, knee front
    b.pivot('heel' + n, 'foot' + n, [0, -0.09, -0.09]);
    b.pivot('toe' + n, 'foot' + n, [0, -0.09, 0.173]);
    b.pivot('knee' + n, 'shin' + n, [0, 0, 0.085]);
  }

  // ---- Arms ----
  function arm(b, n, x, L) {
    var suit = L.suit === 'under' ? col('underArmour') : col('leather'), red = col('armour'), dk = col('armourDark');
    b.add('arm' + n, 'glove', suit, cyl(0.05, 0.29, 7, 0.06), [0, -0.14, 0], UP);
    b.add('fore' + n, 'glove', suit, cyl(0.042, 0.25, 7, 0.048), [0, -0.125, 0], UP);
    b.add('hand' + n, 'glove', col('boot'), box(0.072, 0.1, 0.095, 0.012), [0, -0.075, 0.012]);
    b.add('hand' + n, 'glove', col('boot'), box(0.026, 0.05, 0.03, 0.006), [-x * 0.036, -0.055, 0.045]); // thumb
    // Shoulder plates: tilted so the outer edge runs down (rot z = -x * a)
    if (L.pauldron === 'big') { // ref A: one big layered plate (left) with three holes, a smaller one (right)
      var big = x > 0, s = big ? 1.15 : 0.9;
      b.add('arm' + n, 'paint', red, box(0.17 * s, 0.09, 0.19 * s, 0.014), [x * 0.035, 0.035, 0], [0, 0, -x * 0.38]);
      b.add('arm' + n, 'paint', red, box(0.15 * s, 0.07, 0.17 * s, 0.012), [x * 0.065, -0.04, 0], [0, 0, -x * 0.62]);
      if (big) [[0.02, 0.03], [0.005, -0.02], [-0.012, 0.02]].forEach(function (p) {
        b.add('arm' + n, 'steel', col('darkSteel'), disc(0.011, 6), [x * 0.125, p[0] - 0.02, p[1]], [0, x * PI / 2, 0], { noWear: true });
      });
    } else if (L.pauldron === 'cap') {
      b.add('arm' + n, 'paint', red, box(0.14, 0.08, 0.15, 0.014), [x * 0.03, 0.03, 0], [0, 0, -x * 0.42]);
    } else if (L.pauldron !== 'none') { // layered: three narrow lames (ref C's segmented shoulder, in red)
      for (var i = 0; i < 3; i++) b.add('arm' + n, 'paint', i ? red : dk, box(0.15 - i * 0.012, 0.05, 0.16 - i * 0.01, 0.01), [x * (0.03 + i * 0.022), 0.045 - i * 0.045, 0], [0, 0, -x * (0.35 + i * 0.18)]);
    }
    if (L.vambrace === 'none') { /* no armour (Rat, Seeker) */ }
    else if (L.vambrace) b.add('fore' + n, 'paint', red, box(0.095, 0.15, 0.095, 0.012), [0, -0.15, 0.004]);
    else { // ref C: black bands, a red line
      b.add('fore' + n, 'paint', col('underArmour'), box(0.09, 0.13, 0.09, 0.01), [0, -0.15, 0]);
      b.add('fore' + n, 'plasma', col('eye'), box(0.004, 0.1, 0.012), [x * 0.046, -0.15, 0.02], null, { noWear: true });
    }
    b.add('fore' + n, 'paint', dk, cyl(0.048, 0.03, 7), [0, -0.005, 0], UP); // elbow cuff
  }

  // ---- Torso and pelvis ----
  function torso(b, L) {
    var suit = L.suit === 'under' ? col('underArmour') : col('leather'), red = col('armour'), dk = col('armourDark');
    b.add('spine', 'glove', suit, box(0.27, 0.2, 0.18, 0.025), [0, 0.08, 0]);
    b.add('spine', 'glove', suit, box(0.36, 0.24, 0.22, 0.03), [0, 0.27, 0]);
    b.add('spine', 'glove', col('leather'), cyl(0.085, 0.07, 8, 0.072), [0, 0.42, -0.005], UP); // high collar (ref A)
    // Back plate
    if (L.chest !== 'none') b.add('spine', 'paint', red, box(0.32, 0.26, 0.04, 0.012), [0, 0.27, -0.118]);
    if (L.chest === 'none') { /* no armour (Rat, Seeker) */ }
    else if (L.chest === 'segmented') { // ref A: big upper plate with a ridge, three belly bands
      b.add('spine', 'paint', red, box(0.38, 0.17, 0.05, 0.014), [0, 0.305, 0.1]);
      b.add('spine', 'paint', dk, box(0.035, 0.16, 0.03, 0.006), [0, 0.305, 0.128]);
      for (var i = 0; i < 3; i++) b.add('spine', 'paint', i % 2 ? dk : red, box(0.26 - i * 0.025, 0.05, 0.04, 0.008), [0, 0.18 - i * 0.055, 0.09 - i * 0.004]);
    } else if (L.chest === 'plate') {
      b.add('spine', 'paint', red, box(0.33, 0.2, 0.045, 0.016), [0, 0.29, 0.1]);
      b.add('spine', 'paint', dk, box(0.22, 0.05, 0.035, 0.008), [0, 0.155, 0.088]);
    } else { // banded: ref C's horizontal plates and three holes on the chest, red
      for (var j = 0; j < 4; j++) b.add('spine', 'paint', j === 3 ? dk : red, box(0.34 - j * 0.03, 0.055, 0.045, 0.008), [0, 0.355 - j * 0.06, 0.1 - j * 0.005]);
      [[-0.035, 0.29], [0.035, 0.29], [0, 0.25]].forEach(function (p) {
        b.add('spine', 'steel', col('darkSteel'), disc(0.012, 6), [p[0], p[1], 0.1180], null, { noWear: true });
      });
      for (j = 0; j < 2; j++) b.add('spine', 'paint', col('underArmour'), box(0.25, 0.05, 0.03, 0.008), [0, 0.13 - j * 0.055, 0.088]);
    }
    if (L.scarf) { // ref C: red scarf round the neck, one end over the left shoulder, front and back
      b.add('spine', 'cloth', col('scarf'), cyl(0.105, 0.075, 8, 0.095), [0, 0.415, 0], UP);
      b.add('spine', 'cloth', col('scarf'), box(0.13, 0.26, 0.02), [0.1, 0.27, 0.132], [0.05, 0, -0.12]);
      b.add('spine', 'cloth', col('scarf'), box(0.15, 0.32, 0.02), [0.06, 0.24, -0.145], [-0.06, 0, 0.1]);
    }
    if (L.coat) { // ref B: leather coat collar
      b.add('spine', 'glove', col('leather'), box(0.3, 0.09, 0.04), [0, 0.44, -0.09], [-0.25, 0, 0]);
    }
  }
  function pelvis(b, L) {
    var suit = L.suit === 'under' ? col('underArmour') : col('leather'), red = col('armour'), dk = col('armourDark');
    b.add('hips', 'glove', suit, box(0.3, 0.17, 0.2, 0.025), [0, -0.035, 0]);
    b.add('hips', 'glove', col('leatherBrown'), box(0.32, 0.05, 0.215, 0.006), [0, 0.03, 0]);
    b.add('hips', 'steel', col('steel'), box(0.05, 0.035, 0.012, 0.003), [0, 0.03, 0.11]);
    b.add('hips', 'glove', col('leatherBrown'), box(0.06, 0.08, 0.04, 0.008), [-0.135, -0.01, 0.06]); // pouch
    if (L.tassets) [1, -1].forEach(function (x) { // ref A: hip plates
      b.add('hips', 'paint', red, box(0.12, 0.14, 0.03, 0.008), [x * 0.095, -0.06, 0.112], [-0.18, 0, 0]);
      b.add('hips', 'paint', dk, box(0.03, 0.13, 0.13, 0.008), [x * 0.163, -0.05, 0], [0, 0, x * 0.14]);
    });
    if (L.coat) { // ref B: long leather coat tails, back and sides
      b.add('hips', 'glove', col('leather'), box(0.3, 0.46, 0.025, 0.006), [0, -0.22, -0.112], [0.1, 0, 0]);
      [1, -1].forEach(function (x) { b.add('hips', 'glove', col('leather'), box(0.025, 0.4, 0.14, 0.006), [x * 0.162, -0.2, -0.04], [0, 0, x * 0.1]); });
    }
  }

  // ---- Head ----
  function head(b, L, raider, type) {
    var J = DEFAULTS.joints, ey = J.eyeY;
    if (raider) { b.add('head', 'cloth', col('mask'), cyl(0.05, 0.12, 7), [0, 0.02, 0], UP); return helmet(b); } // neck in the black mask under the gas mask (2026-11-17)
    if (type === 'exMarine') { // 2026-11-22 (Laurent): the Raider's helmet in white (MARINE colours over the Mercenary's)
      b.add('head', 'cloth', col('mask'), cyl(0.05, 0.12, 7), [0, 0.02, 0], UP);
      var keep = PAL; PAL = Object.assign({}, PAL || {}, MARINE); helmet(b); PAL = keep; return;
    }
    if (type === 'rogue' && ROGUE_LOOK) { rogueFace(b); return rogueHelmet(b, ROGUE_LOOK, false); }
    if (type === 'rogue') { b.add('head', 'synth', col('skin'), cyl(0.05, 0.12, 7), [0, 0.02, 0], UP); return dome(b); }
    // 2026-11-17 (Laurent): every other Pirate wears a black ski mask (head and neck) and goggles with red lenses (the
    // Mercenary's stay green). Replaces the bare face, jaw piece, cyber eyes and hair; the old face is kept below, unused.
    if (!OLD_FACE) {
      b.add('head', 'cloth', col('mask'), cyl(0.054, 0.13, 8), [0, 0.025, 0], UP);                                       // neck
      b.add('head', 'cloth', col('mask'), sph(0.106, 10, 7), [0, 0.15, 0.005], null, { scale: [0.92, 1.1, 1.0] });       // head
      b.add('head', 'cloth', col('mask'), cyl(0.07, 0.03, 8, 0.058), [0, -0.025, 0], UP);                                // rolled hem at the collar
      goggles(b, type === 'mercenary' ? col('goggle') : col('eye'));
      return;
    }
    b.add('head', 'synth', col('skin'), cyl(0.05, 0.12, 7), [0, 0.02, 0], UP);
    b.add('head', 'synth', col('skin'), sph(0.102, 8, 6), [0, 0.15, 0.005], null, { scale: [0.92, 1.1, 1.0] });
    // Ref C: robotic jaw and mouth piece (steel) with vent slots and two red accent lights
    b.add('head', 'steel', col('steel'), box(0.15, 0.075, 0.06, 0.01), [0, 0.088, 0.072]);
    [1, -1].forEach(function (x) { b.add('head', 'steel', col('steel'), box(0.022, 0.065, 0.09, 0.005), [x * 0.08, 0.1, 0.03]); });
    for (var i = 0; i < 3; i++) b.add('head', 'steel', col('darkSteel'), box(0.09, 0.007, 0.004), [0, 0.072 + i * 0.016, 0.1025], null, { noWear: true });
    [1, -1].forEach(function (x) { b.add('head', 'plasma', col('eye'), box(0.012, 0.012, 0.006), [x * 0.058, 0.088, 0.101], null, { noWear: true }); });
    // Ref B: glowing cyber eyes
    if (L.face === 'band') { // a dark band across the eyes with two red lenses
      b.add('head', 'steel', col('darkSteel'), box(0.2, 0.036, 0.04), [0, ey, 0.085]);
      [1, -1].forEach(function (x) { b.add('head', 'plasma', col('eye'), box(0.04, 0.017, 0.008), [x * 0.04, ey, 0.106], null, { noWear: true }); });
    } else if (L.face === 'mask') { // a half mask over the eyes and nose, two round red eyes
      b.add('head', 'steel', col('darkSteel'), box(0.18, 0.06, 0.05, 0.01), [0, ey + 0.004, 0.08]);
      [1, -1].forEach(function (x) { b.add('head', 'plasma', col('eye'), cyl(0.017, 0.01, 7), [x * 0.04, ey, 0.105], null, { noWear: true }); });
    } else { // open face: two small glowing implants, a steel plate on the temple
      [1, -1].forEach(function (x) { b.add('head', 'plasma', col('eye'), box(0.026, 0.011, 0.008), [x * 0.034, ey, 0.098], null, { noWear: true }); });
      b.add('head', 'steel', col('steel'), box(0.03, 0.07, 0.07, 0.006), [0.085, ey + 0.01, 0.03]);
    }
    hair(b, L.hair);
  }
  var OLD_FACE = false; // 2026-11-17: true brings back the bare face (jaw piece, cyber eyes, hair) under the old looks
  // 2026-11-17 (Laurent, R569): goggles: a strap round the head, two round frames over the eyes, glowing lenses. First the Mercenary's
  // (green); since 2026-11-17 every ski-masked Pirate wears them, red lenses. The strap is steel grey so it reads on the black mask.
  function goggles(b, lens) {
    var ey = DEFAULTS.joints.eyeY;
    b.add('head', 'cloth', col('steel'), cyl(0.113, 0.024, 10), [0, ey + 0.004, -0.004], UP, { scale: [0.95, 1, 1.1] }); // strap
    [1, -1].forEach(function (x) {
      b.add('head', 'steel', col('darkSteel'), cyl(0.03, 0.04, 9), [x * 0.043, ey + 0.002, 0.112]);              // frame
      b.add('head', 'plasma', lens, cyl(0.023, 0.004, 9), [x * 0.043, ey + 0.002, 0.133], null, { noWear: true }); // lens
    });
    b.add('head', 'steel', col('darkSteel'), box(0.03, 0.014, 0.02), [0, ey + 0.004, 0.118]); // bridge
  }
  // 2026-11-17 (Laurent, R569): the Rogue's dome helmet, after refs 1 to 3 in sketches/pirate-refs/rogue/ but red: a smooth round
  // shell, a glossy full-face visor of deep red glass with a thin glowing seam, a high dark collar. No hair, no eyes showing.
  function dome(b, item) { // item (2026-11-21): the Rogue Helmet on its own, no collar
    var ey = DEFAULTS.joints.eyeY;
    b.add('head', 'paint', col('domeShell'), sph(0.14, 12, 9), [0, 0.15, -0.008], null, { scale: [0.97, 1.04, 1.04] });  // shell
    b.add('head', 'steel', col('domeVisor'), sph(0.128, 12, 7, PI * 0.62), [0, 0.15, 0.03], [PI / 2 - 0.15, 0, 0], { scale: [0.98, 1.0, 1.06], noWear: true }); // visor (the front of the dome)
    b.add('head', 'plasma', col('domeLine'), box(0.2, 0.006, 0.006), [0, ey - 0.052, 0.112], [0.25, 0, 0], { noWear: true });   // lit seam under the visor
    [1, -1].forEach(function (x) {
      b.add('head', 'plasma', col('domeLine'), box(0.006, 0.09, 0.006), [x * 0.118, ey + 0.0, 0.07], [0, 0, x * 0.12], { noWear: true }); // and up its sides
      b.add('head', 'steel', col('darkSteel'), cyl(0.03, 0.03, 8), [x * 0.133, 0.13, -0.01], [0, 0, PI / 2]);  // ear pods
    });
    if (!item) b.add('head', 'glove', col('underArmour'), cyl(0.115, 0.1, 10, 0.1), [0, 0.03, -0.01], UP);       // high collar
  }
  // ---- 2026-11-24 (Laurent): Rogue remodel, three looks to try, one per ref in sketches/pirate-refs/rogue-2/ ----
  // A: ref 1, a black padded hood round a red-orange glass visor, the face inside lit red (Laurent picked A, R1417: no triangles,
  //    the visor almost opaque on the Rogue), a thick padded collar with three glowing slashes. B: ref 2, a clear amber glass bubble on a grey frame, a
  //    fabric hood at the back, two LED strips and a face light inside, a padded neck brace, a grey carbon suit.
  // C: ref 3, a green dome with an orange visor band over a clear front, the face lit green, round shoulder pads, a pack
  //    with a red light, red hoses round the waist, green and black. Every look shows the face through the glass. Shapes and
  //    shades [CLAUDE] from the refs; ROGUE_PAL[look] goes over pirate2 (the Rogue's colours) while one is built.
  var ROGUE_LOOK = null; // set per model in make()
  var ROGUE_LOOKS = { A: 'Hood and red visor (ref 1)', B: 'Clear bubble (ref 2)', C: 'Green bulk suit (ref 3)' };
  var ROGUE_PAL = {
    A: { armour: 0x18191a, armourDark: 0x2a2c2e, leather: 0x141516, leatherBrown: 0x1d1e1f, underArmour: 0x111213, boot: 0x0f1011,
         hood: 0x161718, glassTint: 0x7a1410,  // 2026-11-24 (Laurent): a darker red (was 0xff5a26 red-orange) [CLAUDE: shade]
         accent: 0xff5216, accentHot: 0xff2a14, hudPale: 0xffc890,
         faceSkin: 0xc06a52, faceLight: 0xff3a1a, faceGlow: 0.28, eye: 0xff7a2a },
    B: { armour: 0x55595c, armourDark: 0x3c4043, leather: 0x6a6e70, leatherBrown: 0x2c2e30, underArmour: 0x4a4e50, boot: 0x26282a,
         hood: 0x9a9e9c, frame: 0x8c9093, brace: 0x777b7c, glassTint: 0xe0bd78, accent: 0xfff0c8, accentHot: 0xffb648,
         faceSkin: 0xb98a72, faceLight: 0xffb050, faceGlow: 0.14, eye: 0xfff0c8 },
    C: { armour: 0x3d6e2c, armourDark: 0x24341f, leather: 0x1a1b1c, leatherBrown: 0x1f2021, underArmour: 0x161718, boot: 0x121314,
         hood: 0x2f5a24, band: 0xc85a1c, glassTint: 0xb8d0c0, accent: 0xff2a30, hose: 0x6a1c18, hoseDark: 0x1c1c1e, pack: 0x202224,
         faceSkin: 0xb47a62, faceLight: 0x50ff60, faceGlow: 0.14, eye: 0xff2a30 }
  };
  // A part of a sphere: phi round y (PI/2 = front, +z), theta down from the top
  function sphP(r, ws, hs, phi0, phiLen, th0, thLen) { var g = new THREE.SphereGeometry(r, ws, hs, phi0, phiLen, th0, thLen).toNonIndexed(); g.userData.round = true; return g; }
  function ring(R, t, arc, segs, rad) { var g = new THREE.TorusGeometry(R, t, rad || 6, segs || 16, arc || PI * 2).toNonIndexed(); g.userData.round = true; return g; } // in the xy plane
  function tri(r) { return new THREE.CircleGeometry(r, 3).toNonIndexed(); } // faces +z, a corner toward +x
  // rot that turns a +z-facing flat part to face the outward normal n (Euler XYZ), with a spin rz in its own plane first
  function faceOut(n, rz) { var ry = Math.asin(Math.max(-1, Math.min(1, n[0]))), c = Math.cos(ry) || 1e-6; return [Math.asin(Math.max(-1, Math.min(1, -n[1] / c))), ry, rz || 0]; }
  // a point on a sphere (centre c, radius r) and its normal, from phi (PI/2 = front) and theta (0 = top)
  function onSph(c, r, phi, th) { var n = [-Math.cos(phi) * Math.sin(th), Math.cos(th), Math.sin(phi) * Math.sin(th)]; return { p: [c[0] + n[0] * r, c[1] + n[1] * r, c[2] + n[2] * r], n: n }; }
  // The face under the glass: a low head, brow, nose, jaw, two glowing eyes (ref 1's lit eye); lit by the helmet (make: faceGlow)
  function rogueFace(b) {
    var s = col('faceSkin'), ey = DEFAULTS.joints.eyeY;
    b.add('head', 'synth', s, cyl(0.05, 0.12, 7), [0, 0.02, 0], UP);                                                   // neck
    b.add('head', 'synth', s, sph(0.095, 10, 8), [0, 0.15, 0.0], null, { scale: [0.88, 1.08, 0.98] });                 // head
    b.add('head', 'synth', s, box(0.13, 0.022, 0.03, 0.006), [0, ey + 0.02, 0.083]);                                   // brow
    b.add('head', 'synth', s, box(0.024, 0.05, 0.03, 0.006), [0, ey - 0.022, 0.095], [-0.25, 0, 0]);                   // nose
    b.add('head', 'synth', s, box(0.085, 0.045, 0.05, 0.012), [0, 0.088, 0.068]);                                      // jaw and chin
    b.add('head', 'steel', col('darkSteel'), box(0.04, 0.005, 0.004), [0, 0.098, 0.094], null, { noWear: true });       // mouth
    [1, -1].forEach(function (x) {
      b.add('head', 'steel', col('darkSteel'), box(0.03, 0.016, 0.006), [x * 0.034, ey, 0.086], null, { noWear: true }); // eye socket
      b.add('head', 'plasma', col('eye'), disc(0.0065, 6), [x * 0.034, ey, 0.0895], null, { noWear: true });              // eye
    });
  }
  // The helmet of a look. item: the Rogue Helmet on its own (no face, no suit collar; a neck ring so it stands)
  function rogueHelmet(b, k, item) {
    var C0 = [0, 0.155, 0];
    if (k === 'A') {
      // the hood: a padded black shell round the back and top, open at the face
      var hc = [0, 0.165, -0.025], hr = 0.172, ho = 0.9;
      b.add('head', 'glove', col('hood'), sphP(hr, 14, 10, PI / 2 + ho, PI * 2 - ho * 2, 0, PI * 0.8), hc);
      [1, -1].forEach(function (x) { b.add('head', 'glove', col('hood'), ring(hr, 0.02, PI * 0.8, 8, 5), hc, [0, PI / 2 + x * ho + PI, -PI * 0.3]); }); // padded rims down the opening
      // the visor: red-orange glass over the face
      b.add('head', 'glass', col('glassTint'), sphP(0.158, 14, 9, PI / 2 - 1.0, 2.0, PI * 0.03, PI * 0.79), [0, 0.16, -0.012], null, { noWear: true });
      // 2026-11-24 (Laurent, R1417): ref 1's row of glowing triangles across the visor is gone
      var red = onSph([0, 0.16, -0.012], 0.156, PI / 2 + 0.92, PI * 0.42); // a red light at the visor's left edge (ref 1, seen from the front: right)
      b.add('head', 'plasma', col('accentHot'), disc(0.008, 6), red.p, faceOut(red.n), { noWear: true });
      if (item) b.add('head', 'glove', col('hood'), ring(0.1, 0.03, PI * 2, 14), [0, 0.03, -0.01], UP);
      return;
    }
    if (k === 'B') {
      var c = [0, 0.16, 0], R = 0.155, open = 1.3; // the glass covers the front and top, the fabric the back; the frame on the seam
      b.add('head', 'glass', col('glassTint'), sphP(R, 16, 10, PI / 2 - open, open * 2, 0, PI * 0.8), c, null, { noWear: true });
      b.add('head', 'cloth', col('hood'), sphP(R - 0.004, 12, 9, PI / 2 + open, PI * 2 - open * 2, 0, PI * 0.82), c, null, { noWear: true });
      [1, -1].forEach(function (x) { // the grey support frame down each seam, from the crown to the neck
        var phi = PI / 2 + x * open;
        b.add('head', 'polymer', col('frame'), ring(R + 0.004, 0.009, PI * 0.82, 14), c, [0, phi + PI, -PI * 0.32]);
      });
      b.add('head', 'polymer', col('frame'), ring(R * Math.sin(PI * 0.8), 0.008, open * 2, 14), [0, c[1] + R * Math.cos(PI * 0.8), 0], [PI / 2, 0, PI / 2 - open]); // lower rim of the glass
      [1, -1].forEach(function (x) { // two LED strips high on the glass, slanting out like ref 2, with a thin tail
        var a = onSph(c, R - 0.008, PI / 2 + x * 0.42, PI * 0.2), t = onSph(c, R - 0.008, PI / 2 + x * 0.62, PI * 0.36);
        b.add('head', 'plasma', col('accent'), box(0.012, 0.06, 0.006), a.p, faceOut(a.n, -x * 0.35), { noWear: true });
        b.add('head', 'plasma', col('accent'), box(0.003, 0.05, 0.003), t.p, faceOut(t.n, -x * 0.9), { noWear: true });
      });
      b.add('head', 'plasma', col('accentHot'), ring(0.108, 0.004, 1.6, 10), [0, 0.045, 0.0], [PI / 2, 0, PI / 2 - 0.8], { noWear: true }); // face light round the chin
      if (item) b.add('head', 'glove', col('brace'), ring(0.1, 0.03, PI * 2, 14), [0, 0.03, 0], UP);
      return;
    }
    // C: green dome, orange visor band over a clear front window, a dark trim under the window, ear pods
    var cc = [0, 0.155, -0.008], RC = 0.16, w = 0.95;
    b.add('head', 'paint', col('hood'), sphP(RC, 14, 10, PI / 2 + w, PI * 2 - w * 2, 0, PI * 0.86), cc, null, { scale: [0.98, 1.02, 1.04] });   // shell, back and sides
    b.add('head', 'paint', col('hood'), sphP(RC, 10, 3, PI / 2 - w, w * 2, PI * 0.74, PI * 0.12), cc, null, { scale: [0.98, 1.02, 1.04] });      // chin piece under the window
    b.add('head', 'plastic', col('band'), sphP(RC + 0.004, 12, 5, PI / 2 - w - 0.05, w * 2 + 0.1, 0, PI * 0.36), cc, null, { scale: [0.98, 1.02, 1.04] }); // orange visor band across the brow
    b.add('head', 'glass', col('glassTint'), sphP(RC - 0.002, 12, 7, PI / 2 - w, w * 2, PI * 0.34, PI * 0.4), cc, null, { scale: [0.98, 1.02, 1.04], noWear: true }); // the clear window
    b.add('head', 'steel', col('darkSteel'), ring(RC * 0.99, 0.007, w * 2, 12), [cc[0], cc[1] + Math.cos(PI * 0.36) * RC, cc[2]], [PI / 2, 0, PI / 2 - w], { scale: [Math.sin(PI * 0.36), Math.sin(PI * 0.36), 1] }); // dark edge under the band
    [1, -1].forEach(function (x) { b.add('head', 'paint', col('armourDark'), cyl(0.038, 0.03, 9), [x * 0.155, 0.14, -0.02], [0, 0, PI / 2]); }); // ear pods
    if (item) b.add('head', 'glove', col('armourDark'), ring(0.105, 0.032, PI * 2, 14), [0, 0.03, -0.01], UP);
  }
  // The suit's own parts for a look (spine and hips space)
  function rogueBody(b, k) {
    if (k === 'A') {
      b.add('spine', 'glove', col('hood'), ring(0.13, 0.05, PI * 2, 14, 5), [0, 0.455, -0.01], UP, { scale: [1.05, 1, 1] });     // thick padded collar
      for (var i = 0; i < 3; i++) b.add('spine', 'plasma', col('accent'), box(0.011, 0.052, 0.006), [0.075 + i * 0.024, 0.43, 0.165 - i * 0.004], [-0.3, 0.35, -0.45], { noWear: true }); // three slashes, left
      for (i = 0; i < 3; i++) b.add('spine', 'plasma', col('accent'), box(0.006, 0.03, 0.005), [-0.09 - i * 0.014, 0.44, 0.162], [-0.3, -0.35, 0], { noWear: true }); // and III on the right
      return;
    }
    if (k === 'B') {
      b.add('spine', 'glove', col('brace'), cyl(0.12, 0.09, 12, 0.105), [0, 0.45, -0.012], [PI / 2 - 0.22, 0, 0]);           // padded neck brace, high at the back
      b.add('spine', 'cloth', col('hood'), cyl(0.11, 0.07, 12, 0.07), [0, 0.5, -0.03], [PI / 2 - 0.3, 0, 0]);                // the fabric hood falling into it
      return;
    }
    // C: big round shoulders, elbow and knee pads, a pack with a red light, red hoses round the waist
    [['R', -1], ['L', 1]].forEach(function (s) {
      b.add('arm' + s[0], 'paint', col('armour'), sph(0.09, 10, 7), [s[1] * 0.03, 0.0, 0], null, { scale: [1, 0.95, 1.05] });
      b.add('fore' + s[0], 'paint', col('armour'), sph(0.05, 8, 6), [0, 0.0, -0.01]);
      b.add('shin' + s[0], 'paint', col('armour'), sph(0.06, 8, 6), [0, -0.005, 0.03], null, { scale: [1, 1, 0.9] });
    });
    b.add('spine', 'glove', col('armourDark'), ring(0.125, 0.045, PI * 2, 16), [0, 0.45, -0.01], UP);                     // collar ring
    b.add('spine', 'paint', col('pack'), box(0.3, 0.34, 0.14, 0.03), [0, 0.28, -0.2]);                                     // pack
    b.add('spine', 'paint', col('armour'), box(0.24, 0.2, 0.02, 0.008), [0, 0.3, -0.272]);                                 // its green lid
    b.add('spine', 'plasma', col('accent'), box(0.03, 0.02, 0.012), [-0.1, 0.41, -0.278], null, { noWear: true });           // red light, upper right
    [[0.19, 0.0, 0.02, 'hose'], [0.18, -0.04, 0.016, 'hoseDark'], [0.2, 0.035, 0.014, 'hose']].forEach(function (h, j) {   // hoses round the waist
      b.add('hips', 'glove', col(h[3]), ring(h[0], h[2], PI * 2, 18), [0, h[1], 0], [PI / 2 + (j - 1) * 0.12, 0, 0], { scale: [1, 0.78, 1] });
    });
  }
  function hair(b, style) { // ref B's silver hair: a cap and strands
    var h = col('hair');
    b.add('head', 'glove', h, sph(0.106, 8, 4, PI * 0.56), [0, 0.16, -0.012], [-0.3, 0, 0], { scale: [0.98, 1.1, 1.07] });
    if (style === 'long') { // to the shoulders, a lock over the right eye (ref B)
      b.add('head', 'glove', h, box(0.2, 0.22, 0.05), [0, 0.07, -0.085], [0.12, 0, 0]);
      [1, -1].forEach(function (x) { b.add('head', 'glove', h, box(0.035, 0.18, 0.08), [x * 0.098, 0.09, -0.01], [0, 0, x * 0.06]); });
      b.add('head', 'glove', h, box(0.035, 0.12, 0.02), [-0.06, 0.19, 0.1], [0.15, 0, 0.3]);
    } else if (style === 'side') { // swept to one side, long on the left
      b.add('head', 'glove', h, box(0.19, 0.16, 0.045), [0, 0.1, -0.088], [0.1, 0, 0]);
      b.add('head', 'glove', h, box(0.04, 0.24, 0.09), [0.1, 0.07, 0.0], [0, 0, 0.08]);
      b.add('head', 'glove', h, box(0.12, 0.035, 0.05), [0.04, 0.245, 0.06], [0.2, 0, -0.3]);
    } else { // tail: tied back (ref C's ponytail, in ref B's silver)
      b.add('head', 'cloth', col('leatherBrown'), cyl(0.024, 0.025, 6), [0, 0.14, -0.112]);
      b.add('head', 'glove', h, cyl(0.016, 0.26, 6, 0.032), [0, 0.02, -0.15], [PI / 2 + 0.28, 0, 0]);
    }
  }
  // open (2026-11-21, Laurent R1111): the Military Helmet: the Raider's shell, ear plates and neck guard only (no gas mask, visor or hand),
  // its shell a dome open at the bottom
  function neckRing(b) { var g = new THREE.TorusGeometry(0.062, 0.015, 6, 16).toNonIndexed(); g.userData.round = true; b.add('head', 'glove', 0x0b0b0c, g, [0, 0.03, 0.0], UP); } // black ring on the neck
  function helmet(b, open) { // Raider: closed helmet (round dome like ref C's red troopers), visor, glowing eyes, red hand on the left side
    var red = col('armour'), dk = col('armourDark'), ey = DEFAULTS.joints.eyeY;
    if (open) {
      b.add('head', 'paint', red, sph(0.13, 12, 7, PI * 0.6), [0, 0.135, 0.0], null, { scale: [0.96, 1.05, 1.06] });
      [1, -1].forEach(function (x) { b.add('head', 'paint', red, box(0.022, 0.09, 0.11, 0.006), [x * 0.122, 0.12, 0.0]); }); // ear plates
      b.add('head', 'steel', col('darkSteel'), box(0.2, 0.014, 0.03, 0.004), [0, 0.142, 0.118]); // brow rim
      return;
    }
    b.add('head', 'paint', red, sph(0.13, 10, 7), [0, 0.155, 0.0], null, { scale: [0.96, 1.05, 1.06] });
    // 2026-11-17 (Laurent): the boxy face guard "is jarring": now a gas mask. A rounded rubber snout under the visor, a round filter
    // on its front tilted down, a small exhale valve under it and a cheek strap each side [CLAUDE: shapes and colours]
    var rub = col('darkSteel');
    b.add('head', 'glove', rub, sph(0.07, 10, 7), [0, 0.08, 0.075], null, { scale: [1.0, 0.82, 0.95] });                  // snout
    b.add('head', 'steel', col('steel'), cyl(0.036, 0.05, 10), [0, 0.064, 0.148], [0.35, 0, 0]);                              // filter
    b.add('head', 'steel', rub, cyl(0.03, 0.006, 10), [0, 0.056, 0.173], [0.35, 0, 0], { noWear: true });                    // filter grille face
    b.add('head', 'steel', col('steel'), cyl(0.04, 0.012, 10), [0, 0.072, 0.126], [0.35, 0, 0]);                              // threaded ring
    b.add('head', 'glove', rub, cyl(0.016, 0.022, 7), [0, 0.03, 0.115], [1.1, 0, 0]);                                       // exhale valve
    [1, -1].forEach(function (x) { b.add('head', 'glove', rub, box(0.016, 0.03, 0.08), [x * 0.075, 0.085, 0.05], [0, x * 0.35, 0]); }); // cheek straps
    neckRing(b); // 2026-11-23 (Laurent): the back neck guard rectangle is gone, a black ring round the neck instead
    b.add('head', 'steel', col('darkSteel'), box(0.18, 0.045, 0.04, 0.008), [0, ey, 0.115]); // visor
    [1, -1].forEach(function (x) {
      b.add('head', 'plasma', col('eye'), cyl(0.019, 0.01, 8), [x * 0.042, ey, 0.136], null, { noWear: true });
      b.add('head', 'paint', red, box(0.022, 0.1, 0.11, 0.006), [x * 0.124, 0.13, 0.0]); // ear plates
    });
    // the red hand on a pale painted disc (the pale circle of ref C's troopers) so it reads on red armour
    b.add('head', 'paint', col('bone'), disc(0.045, 10), [0.1352, 0.13, 0.0], [0, PI / 2, 0], { noWear: true });
    if (col('logo') === 'crosshair') { // 2026-11-22 (R1285): the Marine Helmet's crosshair: a ring, four ticks through it, a centre dot
      var ink = col('logoInk'), lx = 0.1357, sid = [0, PI / 2, 0];
      b.add('head', 'paint', ink, new THREE.RingGeometry(0.021, 0.027, 16).toNonIndexed(), [lx, 0.13, 0.0], sid, { noWear: true });
      [[0, 1], [0, -1], [1, 0], [-1, 0]].forEach(function (d) {
        b.add('head', 'paint', ink, box(0.002, d[0] ? 0.006 : 0.024, d[0] ? 0.024 : 0.006), [lx, 0.13 + d[1] * 0.026, d[0] * 0.026], null, { noWear: true });
      });
      b.add('head', 'paint', ink, disc(0.004, 8), [lx + 0.0002, 0.13, 0.0], sid, { noWear: true });
    } else PirateKit.hand(b, 'head', 1, 0.1355, 0.13, 0.0, 0.07, 0);
  }

  // ---- Per-type marks (R350, Claude's proposal: small, one each) ----
  // 2026-11-17 (Laurent): Rat headpieces to try (see DEFAULTS.ratHead). All over the black ski mask and goggles.
  function ratHead(b, k) {
    var c = col('ratCloth'), ey = DEFAULTS.joints.eyeY;
    function ring(R, t, arc) { var g = new THREE.TorusGeometry(R, t, 6, 16, arc || PI * 2).toNonIndexed(); g.userData.round = true; return g; } // in the xy plane
    if (k === 'B') { // knit beanie: a snug crown above the goggles, a folded cuff, a small seam knot on top
      var cap = new THREE.SphereGeometry(0.112, 12, 6, 0, PI * 2, 0, PI * 0.5).toNonIndexed(); cap.userData.round = true;
      b.add('head', 'cloth', c, cap, [0, 0.19, 0.0], null, { scale: [0.96, 1.05, 1.04] });
      b.add('head', 'cloth', c, cyl(0.112, 0.045, 12), [0, 0.205, 0.0], UP, { scale: [0.98, 1, 1.06] }); // cuff
      b.add('head', 'cloth', c, sph(0.018, 6, 4), [0, 0.31, -0.005]);                                    // knot
      return;
    }
    if (k === 'C') { // cloth wrap: rolled bands wound round the crown at different tilts, a scarf round the neck, a tail down the back
      b.add('head', 'cloth', c, sph(0.112, 10, 5, PI * 0.45), [0, 0.165, -0.008], [-0.12, 0, 0], { scale: [0.95, 1.08, 1.05] });
      [[0.2, 0.2, 0.06, 0.104], [0.232, -0.16, -0.1, 0.094], [0.258, 0.3, 0.12, 0.072]].forEach(function (w) {
        b.add('head', 'cloth', c, ring(w[3], 0.02), [0, w[0], -0.008], [PI / 2 + w[1], 0, w[2]], { scale: [0.98, 1.08, 1] });
      });
      b.add('head', 'cloth', c, cyl(0.078, 0.1, 10, 0.064), [0, 0.035, 0.005], UP);                            // scarf round the neck
      b.add('head', 'cloth', c, cyl(0.1, 0.05, 10, 0.084), [0, -0.035, 0.005], UP);                            // and its lower fold
      b.add('head', 'cloth', c, box(0.07, 0.24, 0.02), [0.03, -0.1, -0.11], [0.15, 0, -0.1]);                  // tail down the back
      b.add('head', 'cloth', c, box(0.05, 0.08, 0.025), [0.075, 0.245, -0.08], [0.5, 0.3, 0.5]);               // tucked end at the crown
      return;
    }
    // A, hood: a loose shell round the head, open wide at the face, a soft point drooping back, a rolled rim framing the face,
    // draped over the shoulders and falling down the back
    var shell = new THREE.SphereGeometry(0.158, 14, 9, PI / 2 + 0.85, PI * 2 - 1.7, 0, PI * 0.8).toNonIndexed(); shell.userData.round = true;
    b.add('head', 'cloth', c, shell, [0, 0.16, -0.025], [-0.12, 0, 0], { scale: [0.98, 1.12, 1.08] });
    b.add('head', 'cloth', c, cyl(0.05, 0.11, 7, 0.01), [0, 0.3, -0.1], [-2.4, 0, 0]);                            // the point, drooping back
    b.add('head', 'cloth', c, cyl(0.18, 0.13, 12, 0.11), [0, -0.035, -0.02], UP, { scale: [1, 1, 0.85] });      // drape over the shoulders
    b.add('head', 'cloth', c, box(0.2, 0.16, 0.035), [0, 0.02, -0.15], [0.18, 0, 0]);                           // back of the hood falling to the neck
  }
  function marks(b, type) {
    if (type === 'rat') ratHead(b, RAT_HEAD); // 2026-11-17 (Laurent): the old hood "doesn't look like a hood at all": three headpieces to try
    else if (type === 'bandit') { // bandolier across the chest and back with pouches
      b.add('spine', 'glove', col('leatherBrown'), box(0.05, 0.56, 0.02), [0, 0.26, 0.137], [0, 0, 0.72]);
      b.add('spine', 'glove', col('leatherBrown'), box(0.05, 0.56, 0.02), [0, 0.26, -0.145], [0, 0, -0.72]);
      for (var i = 0; i < 4; i++) {
        var k = -0.15 + i * 0.1;
        b.add('spine', 'glove', col('leatherBrown'), box(0.045, 0.055, 0.03, 0.006), [-Math.sin(0.72) * k * 1.0, 0.26 + Math.cos(0.72) * k, 0.155], [0, 0, 0.72]);
      }
    } else if (type === 'seeker') { // scanner eyepiece over the right eye and a short antenna
      var ey = DEFAULTS.joints.eyeY;
      b.add('head', 'steel', col('darkSteel'), box(0.02, 0.022, 0.1), [-0.105, ey, 0.05]);
      // 2026-11-17: moved forward so it sits clipped onto the right goggle lens (ski mask look)
      b.add('head', 'steel', col('darkSteel'), cyl(0.024, 0.04, 8), [-0.045, ey + 0.002, 0.15]);
      b.add('head', 'plasma', col('eye'), cyl(0.014, 0.004, 8), [-0.045, ey + 0.002, 0.171], null, { noWear: true });
      b.add('head', 'steel', col('steel'), cyl(0.004, 0.13, 5), [-0.1, ey + 0.11, -0.03], UP);
    } else if (type === 'hunter') { // two Astropod mandibles hanging from the belt (left hip, clear of the weapon) on a cord
      b.add('hips', 'cloth', col('leatherBrown'), box(0.006, 0.07, 0.006), [0.168, -0.0, 0.04]);
      [[0.05, 0.25], [-0.01, -0.25]].forEach(function (m) {
        b.add('hips', 'bone', col('chitin'), cyl(0.02, 0.15, 5, 0.01), [0.178, -0.09, 0.04 + m[0]], [PI / 2 + m[1], 0, 0]);
        b.add('hips', 'bone', col('chitin'), cyl(0.01, 0.09, 5, 0.002), [0.178, -0.18, 0.058 + m[0] * 1.6], [PI / 2 - 0.9 + m[1], 0, 0]);
      });
    }
  }

  // ---- Small cutter (R351: Mulcher Pirates, for flavour) ----
  // A pocket cutting torch: pistol grip, short body, red fuel canister underneath, thin nozzle with a glowing tip.
  // Built along +z with the grip top at the pivot. down: true turns it nozzle-down (holstered on the right hip).
  function cutter(b, pivot, down) {
    var C = DEFAULTS.cutter, s = C.scale;
    function at(p) { // optional quarter turn about x (nozzle +z -> -y)
      p = [p[0] * s, p[1] * s, p[2] * s];
      return down ? [p[0], -p[2], p[1]] : p;
    }
    function rx(a) { return [(a || 0) + (down ? PI / 2 : 0), 0, 0]; }
    b.add(pivot, 'glove', col('leatherBrown'), box(0.028 * s, 0.085 * s, 0.034 * s, 0.006), at([0, -0.045, -0.005]), rx(-0.25));
    b.add(pivot, 'steel', col('darkSteel'), box(0.04 * s, 0.048 * s, 0.13 * s, 0.006), at([0, 0.02, 0.045]), rx(0));
    b.add(pivot, 'paint', col('armourDark'), cyl(0.02 * s, 0.085 * s, 7), at([0, -0.022, 0.07]), rx(0));
    b.add(pivot, 'steel', col('steel'), cyl(0.011 * s, 0.1 * s, 6, 0.006 * s), at([0, 0.026, 0.16]), rx(0));
    b.add(pivot, 'plasma', col('eye'), cyl(0.0065 * s, 0.004 * s, 6), at([0, 0.026, 0.212]), rx(0), { noWear: true });
  }

  // ---- Flashlight (left hand) ----
  function lamp(b, mount) {
    if (mount === 'hand') {
      b.pivot('lightL', 'handL', DEFAULTS.lampAt);
      b.add('lightL', 'steel', col('darkSteel'), cyl(0.018, 0.16, 7), [0, 0, 0.02]);
      b.add('lightL', 'steel', col('darkSteel'), cyl(0.03, 0.05, 8, 0.02), [0, 0, 0.125]);
      b.add('lightL', 'plasma', col('lens'), cyl(0.025, 0.004, 8), [0, 0, 0.151], null, { noWear: true });
      b.pivot('lamp', 'lightL', [0, 0, 0.156]);
      return;
    }
    // 2026-11-17: a short worn lamp on a clamp (the pivot keeps the name lightL; the animator turns it toward the aim)
    var head = mount === 'head';
    b.pivot('lightL', head ? 'head' : 'spine', head ? DEFAULTS.lampHeadAt : DEFAULTS.lampShoulderAt);
    b.add(head ? 'head' : 'spine', 'steel', col('darkSteel'), box(0.03, 0.04, 0.05, 0.006), [DEFAULTS[head ? 'lampHeadAt' : 'lampShoulderAt'][0] + (head ? 0.018 : 0), DEFAULTS[head ? 'lampHeadAt' : 'lampShoulderAt'][1] - 0.012, DEFAULTS[head ? 'lampHeadAt' : 'lampShoulderAt'][2] - 0.02]); // clamp
    b.add('lightL', 'steel', col('darkSteel'), cyl(0.02, 0.09, 7), [0, 0, 0.0]);
    b.add('lightL', 'steel', col('darkSteel'), cyl(0.028, 0.035, 8, 0.02), [0, 0, 0.055]);
    b.add('lightL', 'plasma', col('lens'), cyl(0.024, 0.004, 8), [0, 0, 0.074], null, { noWear: true });
    b.pivot('lamp', 'lightL', [0, 0, 0.078]);
  }

  // A held weapon from the weapon models (forward -z, origin at the grip top), turned to face +z
  function weaponModel(id) {
    try {
      if (id === 'torch' && window.TorchModel) return TorchModel.make('P');
      if (id === 'bulkhead' && window.BulkheadModel) return BulkheadModel.make(((CONFIG.weaponModels || {}).bulkhead || {}).option || 'B'); // the Hunter's gun: the same look as the player's Bulkhead
      if (id === 'muncher' && window.MuncherModel) return MuncherModel.make();
      var V = ((CONFIG.weaponModels || {}).views || {})[id]; // 2026-11-17: the Mercenary's P-9, Whisper or Carbine: the player's look
      if (V && window[V.model]) return window[V.model].make(V.option);
    } catch (e) { if (window.console) console.warn('PirateModel: weapon model failed', e); }
    var g = new THREE.Group(), m = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.05, 0.22), new THREE.MeshLambertMaterial({ color: 0x555555 }));
    m.position.set(0, 0.02, -0.08); g.add(m);
    var mz = new THREE.Object3D(); mz.position.set(0, 0.03, -0.2); g.add(mz); g.userData.muzzle = mz;
    return g;
  }

  // 2026-11-24 (Laurent, R1417): the Rogue visor's glass almost opaque (its own copy of the shared glass material)
  function visorGlass(root) {
    if (DEFAULTS.rogueVisorOpacity == null) return;
    root.traverse(function (m) {
      if (!m.isMesh || !m.material || m.material.userData.kind !== 'glass') return;
      m.material = m.material.clone(); m.material.opacity = DEFAULTS.rogueVisorOpacity;
    });
  }
  function make(option, o) {
    o = o || {};
    var id = LOOKS[option] ? option : 'A', L = LOOKS[id], type = TYPES.indexOf(o.type) >= 0 ? o.type : 'bandit', raider = type === 'raider';
    if (TYPE_LOOK[type] === 'bare') L = Object.assign({}, L, BARE); // 2026-11-17 (Laurent): Rat and Seeker wear no armour
    var weapon = ['torch', 'bulkhead', 'p9', 'whisper', 'carbine', 'carbineQ', 'simplePistol', 'smg', 'bullpup', 't00b', 'vulcan', 'rifle', 'pocketShotgun'].indexOf(o.weapon) >= 0 ? o.weapon : 'muncher', J = DEFAULTS.joints; // 2026-11-24: the Rogue's Slate-1, Kestrel, Gremlin; 2026-11-30: The Circle's T-00B, Vulcan-4, Ironwood, Pocket Shotgun (their own holds, pirate-anim.js) // p9, whisper, carbine: the Mercenary's (2026-11-17)
    var gunId = weapon; if (weapon === 'carbineQ') weapon = 'carbine'; // 2026-11-22: the Ex-Marine's Marine Carbine: look Q, held and animated as the Carbine
    var b = K.builder({ texelsPerMetre: DEFAULTS.texelsPerMetre });
    RAT_HEAD = RAT_HEADS[o.ratHead] ? o.ratHead : RAT_HEADS[DEFAULTS.ratHead] ? DEFAULTS.ratHead : 'A';
    PAL = DEFAULTS.colours[TYPE_LOOK[type]] || null; // 2026-11-17: each type's armour colours (merc, pirate1, pirate2, bare)
    ROGUE_LOOK = null;
    if (type === 'rogue') { // 2026-11-24: a Rogue look to try (DEFAULTS.rogueLook, or o.rogueLook from the viewer; 'old' = the current dome)
      var rk = o.rogueLook !== undefined ? o.rogueLook : DEFAULTS.rogueLook;
      if (ROGUE_LOOKS[rk]) { ROGUE_LOOK = rk; PAL = Object.assign({}, PAL || {}, ROGUE_PAL[rk]); if (rk === 'C') L = Object.assign({}, L, { pauldron: 'none' }); }
    }
    b.pivot('hips', 'root', [0, J.hips, 0]);
    b.pivot('spine', 'hips', [0, J.spine, 0]);
    b.pivot('head', 'spine', [0, J.neck, 0]);
    b.pivot('eye', 'head', [0, J.eyeY, J.eyeZ]);
    [['R', -1], ['L', 1]].forEach(function (s) {
      var n = s[0], x = s[1];
      b.pivot('arm' + n, 'spine', [x * J.shoulderX, J.shoulderY, 0]);
      b.pivot('fore' + n, 'arm' + n, [0, -J.upperArm, 0]);
      b.pivot('hand' + n, 'fore' + n, [0, -J.foreArm, 0]);
      b.pivot('leg' + n, 'hips', [x * J.hipX, -J.hipDrop, 0]);
      b.pivot('shin' + n, 'leg' + n, [0, -J.thigh, 0]);
      b.pivot('foot' + n, 'shin' + n, [0, -J.shin, 0]);
      leg(b, n, x, L); arm(b, n, x, L);
    });
    b.pivot('weapon', 'handR', DEFAULTS.weaponAt);
    torso(b, L); pelvis(b, L); head(b, L, raider, type);
    if (o.typeMarks && !raider) marks(b, type);
    if (ROGUE_LOOK) rogueBody(b, ROGUE_LOOK);
    var lampMount = o.flashlight ? (DEFAULTS.lampMount[type] || DEFAULTS.lampMount.other) : null;
    if (o.flashlight) lamp(b, lampMount);
    if (weapon !== 'torch') { // R351: a small cutter (Mulcher and Bulkhead Pirates), holstered; the animator swaps it into the hand for cutDoor
      b.pivot('cutter', 'handR', DEFAULTS.weaponAt); cutter(b, 'cutter', false);
      b.pivot('cutterHip', 'hips', DEFAULTS.cutter.holsterAt); cutter(b, 'cutterHip', true);
    }
    if (TYPE_LOOK[type] === 'merc') { // the Security Plate's rarity band along the top of the chest plate (R571)
      var bz = L.chest === 'segmented' ? 0.126 : 0.1235, by = L.chest === 'banded' ? 0.38 : L.chest === 'segmented' ? 0.38 : 0.375;
      b.add('spine', 'paint', col('band'), box(0.3, 0.016, 0.004), [0, by, bz], null, { noWear: true });
    }
    if (raider) { // the red hand on the upper left chest plate (ref D's placement), facing +z
      var chestZ = L.chest === 'plate' ? 0.1225 : L.chest === 'segmented' ? 0.125 : 0.1225;
      var chestY = L.chest === 'banded' ? 0.355 : 0.315;
      b.add('spine', 'paint', col('bone'), disc(0.048, 10), [0.095, chestY, chestZ + 0.001], null, { noWear: true });
      b.add('spine', 'decal:hand', 'handRed', K.decal(0.075 * 24 / 28, 0.075), [0.095, chestY, chestZ + 0.0025], [0, 0, 0], { noWear: true });
    }
    var g = b.build('pirate-' + id + '-' + type + (ROGUE_LOOK ? '-' + ROGUE_LOOK : '')), P = g.userData.parts;
    var faceLight = ROGUE_LOOK ? col('faceLight') : null, faceGlow = ROGUE_LOOK ? col('faceGlow') : 0, rogueLook = ROGUE_LOOK;
    PAL = null; ROGUE_LOOK = null;
    var gun = weaponModel(gunId);
    if (o.attach && window.AttachModels) { try { AttachModels.mountOn(gun, gunId, o.attach); } catch (e) { if (window.console) console.warn('PirateModel: attachments failed', e); } } // 2026-11-24: the Rogue's rolled attachment set
    gun.rotation.y = PI; gun.scale.setScalar(DEFAULTS.weaponScale);
    P.weapon.add(gun);
    var bodyTris = 0;
    g.traverse(function (m) { if (m.isMesh) bodyTris += m.geometry.attributes.position.count / 3; });
    var gunTris = K.tris(gun), lampTris = 0;
    if (P.lightL) lampTris = K.tris(P.lightL);
    if (P.cutter) P.cutter.visible = false; // shown only while cutting a door
    // 2026-11-20 (V2, pirate-look-build-plan.md): the head's glowing parts (goggle lenses, the Raider helmet's eyes, the Rogue's visor
    // seam, the Seeker eyepiece) get this Pirate's own material copy, so its alert glow (setGlow) lights only it; the head lamp is left out
    var glow = [];
    if (P.head) P.head.traverse(function (m) {
      if (!m.isMesh || !m.material || m.material.userData.kind !== 'plasma') return;
      for (var q = m.parent; q; q = q.parent) { if (q === P.lightL || q === P.lamp) return; if (q === P.head) break; }
      m.material = m.material.clone(); glow.push({ mat: m.material, base: m.material.emissiveIntensity });
    });
    // 2026-11-24 (Laurent, R1417): the Rogue's visor almost opaque on its model (its own copy of the glass material)
    if (rogueLook && P.head) visorGlass(P.head);
    // 2026-11-24: the Rogue looks' face, lit by its helmet (its own copy, in the glow list so the alert glow brightens it too)
    if (faceLight !== null && P.head) P.head.traverse(function (m) {
      if (!m.isMesh || !m.material || m.material.userData.kind !== 'synth') return;
      m.material = m.material.clone(); m.material.emissive = new THREE.Color(faceLight); m.material.emissiveIntensity = faceGlow; glow.push({ mat: m.material, base: faceGlow });
    });
    var bbox = new THREE.Box3().setFromObject(g);
    g.userData = {
      option: id, type: type, rogueLook: rogueLook, weapon: weapon, gunId: gunId, flashlight: !!o.flashlight, lampMount: lampMount, typeMarks: !!o.typeMarks,
      parts: P, gun: gun, muzzle: gun.userData.muzzle || gun.userData.parts && gun.userData.parts.muzzle || gun,
      lamp: P.lamp || null, eye: P.eye, hitHeight: Math.round(bbox.max.y * 100) / 100,
      soles: [P.heelL, P.toeL, P.kneeL, P.heelR, P.toeR, P.kneeR],
      tris: { body: Math.round(bodyTris - gunTris - lampTris), weapon: gunTris, lamp: lampTris, total: Math.round(bodyTris) },
      meshes: K.meshes(g), glow: glow
    };
    return g;
  }

  // 2026-11-21 (helmets-build-plan.md): a Pirate helmet on its own, as an item: 'raider', 'rogue' or 'military' (the Raider's in black,
  // no face cover, R1111). Built round the head pivot (neck at y 0), like on the body.
  var MILITARY = { armour: 0x1b1d1f, armourDark: 0x2d3134 }; // black [CLAUDE shades]
  // 2026-11-22 (Laurent): the Marine Helmet, the Raider's in white [CLAUDE: shades]; green eyes and a crosshair logo instead of the hand
  // (Laurent, R1285). logoInk: the crosshair, green like the eyes (Laurent, R1286; was dark)
  var MARINE = { armour: 0xd9dcdd, armourDark: 0xa7abad, eye: 0x39ff5a, logo: 'crosshair', logoInk: 0x39ff5a };
  function headgear(kind, look) { // look (2026-11-24): a Rogue look to try for the Rogue Helmet (default DEFAULTS.rogueLook)
    var b = K.builder({ texelsPerMetre: DEFAULTS.texelsPerMetre });
    b.pivot('head', 'root', [0, 0, 0]);
    var rk = look !== undefined ? look : DEFAULTS.rogueLook;
    if (kind === 'rogue' && ROGUE_LOOKS[rk]) { PAL = Object.assign({}, DEFAULTS.colours[TYPE_LOOK.rogue] || {}, ROGUE_PAL[rk]); rogueHelmet(b, rk, true); }
    else if (kind === 'rogue') { PAL = DEFAULTS.colours[TYPE_LOOK.rogue] || null; dome(b, true); }
    else { PAL = Object.assign({}, DEFAULTS.colours[TYPE_LOOK.raider] || {}, kind === 'military' ? MILITARY : kind === 'marine' ? MARINE : {}); helmet(b, kind === 'military'); }
    var g = b.build('headgear-' + kind); PAL = null;
    if (kind === 'rogue' && ROGUE_LOOKS[rk]) visorGlass(g); // 2026-11-24 (Laurent): the item's glass as opaque as the Rogue's
    return g;
  }

  // 2026-11-30 The Circle C3: a bot draws its sidearm (or the main gun again). The gun in the right hand is replaced by the model of `id`
  // (with its attachments); the animator holds it as `anim` (a weapon it knows: the gun's own id when it is one, else one like it).
  var ANIM_GUNS = ['torch', 'bulkhead', 'p9', 'whisper', 'carbine', 'simplePistol', 'smg', 'bullpup', 't00b', 'vulcan', 'rifle', 'pocketShotgun', 'muncher'];
  function animKey(id) {
    if (id === 'carbineQ') return 'carbine';
    if (ANIM_GUNS.indexOf(id) >= 0) return id;
    var d = (CONFIG.weapons || {})[id] || {};
    if (d.like && ANIM_GUNS.indexOf(d.like) >= 0) return d.like; // the Bellow: held as the Whisper
    return d.family === 'melee' || d.fireMode === 'flare' ? 'p9' : 'muncher'; // one hand: a Pipe, Crowbar, Shiv or the Flare Pistol held as a pistol [CLAUDE]
  }
  function swapGun(g, id, attach) {
    var u = g && g.userData, P = u && u.parts; if (!P || !P.weapon) return false;
    if (u.gun) P.weapon.remove(u.gun); // not disposed: weapon models may share cached geometry
    var gun = weaponModel(id);
    if (attach && window.AttachModels) { try { AttachModels.mountOn(gun, id, attach); } catch (e) {} }
    gun.rotation.y = PI; gun.scale.setScalar(DEFAULTS.weaponScale);
    P.weapon.add(gun);
    u.gun = gun; u.gunId = id; u.weapon = animKey(id); u.muzzle = gun.userData.muzzle || gun.userData.parts && gun.userData.parts.muzzle || gun;
    if (u.flame) { u.flame.parent && u.flame.parent.remove(u.flame); u.muzzle.add(u.flame); }
    return true;
  }
  return {
    make: make, headgear: headgear, swapGun: swapGun,
    // 2026-11-20 (V2): the head glow at level x its normal strength (1 = as built)
    setGlow: function (g, level) { var gl = g && g.userData && g.userData.glow; if (gl) for (var i = 0; i < gl.length; i++) gl[i].mat.emissiveIntensity = gl[i].base * level; },
    options: function () { return OPTIONS.map(function (x) { return { id: x.id, name: x.name, refs: x.refs }; }); },
    types: function () { return TYPES.slice(); },
    marks: function () { return JSON.parse(JSON.stringify(MARKS)); },
    ratHeads: function () { return JSON.parse(JSON.stringify(RAT_HEADS)); },
    rogueLooks: function () { return JSON.parse(JSON.stringify(ROGUE_LOOKS)); },
    DEFAULTS: DEFAULTS
  };
})();
