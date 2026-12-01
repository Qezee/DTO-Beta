// Item models (3D Assets, Round 49, 2026-11-11): meds, ammo and keys, three look options per group for Laurent to pick.
// Laurent (R192): "it would all have a military look, but some meds can have pirate and LysCo motifs".
// Shapes, motifs per rarity and colours are Claude's proposals within that (placeholders in CONFIG.weaponModels.colours).
//
// ItemModels.make(spec, option) -> THREE.Group, real size (1 unit = 1 m), resting on the floor: origin at the bottom
// centre, y up, the long side along x, the front (labels) toward +z.
//   spec: { kind: 'med', rarity, med: 'instant' | 'overTime' } | { kind: 'ammo', fam: 'light' | 'heavy' | 'shells' | 'fuel' | 'plasma' }
//       | { kind: 'key', level: 1 | 2 | 3 } | { kind: 'key', unique: 'CLOSET KEY' }
//   option: 'A' | 'B' | 'C' (per group, ItemModels.options[group])
// ItemModels.list() -> every spec there is (10 meds, 3 ammo, 3 level keys, 1 unique key example)
// ItemModels.name(spec) -> short label for the viewer
// userData.parts: pivots (root, and 'lid' / 'cap' where a part could move later); userData.spec
//
// Med motifs by rarity (Claude's proposal, R192 "some meds"): Common = Pirate (salvaged and patched), Uncommon and Rare =
// Military issue, Epic = LysCo (slate, safety orange, wordmark), Prime = Military black with gold. The cap or band is
// always the rarity colour, so rarity reads at a glance. Rare, Epic and Prime meds are bigger (1x2 in the grid).
var ItemModels = (function () {
  var K = WeaponKit, PI = Math.PI;
  function IM() { return CONFIG.itemModels; }
  var OPTIONS = {
    quest: { A: { name: 'A. Clipboard / Logbook', note: 'Supply Document (2026-11-23): a dark bakelite clipboard, a steel clip, printed sheets. Captain\'s Journal (2026-11-27): a navy hardback logbook, brass corner caps and a name plate, an elastic strap, a red ribbon.' },
      B: { name: 'B. Field log', note: 'Captain\'s Journal only (2026-11-27): a black rubber field log, a flap from the back snapped shut on the front, an orange spine label. Other quest items look the same in every option.' },
      C: { name: 'C. Datalog slate', note: 'Captain\'s Journal only (2026-11-27): a closed slate polymer folio on a steel hinge, a steel clasp, a thin cyan status light. Other quest items look the same in every option.' } }, // quest items: one look each, but the Captain's Journal has three to pick from
    med: {
      A: { name: 'A. Injector and bottle', note: 'Instant: an auto-injector pen with a rarity-colour cap (bigger ones get grip rings and a clip). Over time: a pill bottle with a cross label (bigger ones get a dosing cup on the cap). Bleed meds (2026-11-28), Field issue: Bandages two taped gauze rolls; Tourniquet a black strap loop, windlass rod with rarity caps, clip and time tab; Hemoband an olive elastic roll with its pad and pressure bar; Coagulant a slate LysCo pen with a dark red window.' },
      B: { name: 'B. Spray and dressing', note: 'Instant: a spray can of wound foam with a rarity-colour nozzle (bigger ones get a side grip). Over time: a flat dressing pouch with a snap (bigger ones carry two bandage rolls strapped on top). Bleed meds (2026-11-28), Sealed packs: Bandages a vacuum-packed gauze brick in clear film; Tourniquet a black rubber sleeve with the strap and rod showing; Hemoband an olive vacuum pack with a cross label; Coagulant a slate case with a glass ampoule and an orange latch.' },
      C: { name: 'C. Pistol injector and drip', note: 'Instant: a pistol-grip injector with a glass vial of rarity-colour fluid (bigger ones take two vials). Over time: a drip bag with a coiled tube (bigger ones sit in a hard frame). Bleed meds (2026-11-28), Salvage tech: Bandages a rusty gauze dispenser can; Tourniquet a rubber hose coil with a steel cam buckle and a rarity pull ring; Hemoband a hinged cuff with a dark gel pad and a rarity dial; Coagulant a plunger applicator with clot pellets.' },
      D: { name: "D. Big dressing: strapped rolls", note: "Your picks (injector, dressing) with Rare, Epic and Prime dressings as the flat pouch with two slim bandage rolls held across its left half by two straps in the rarity colour; the cross stays in view on the right." },
      E: { name: "E. Big dressing: trauma pouch", note: "Your picks with Rare, Epic and Prime dressings as a deeper pouch: webbing bands, a front pocket, a zip with a rarity-colour pull, a carry loop and a big cross on top." },
      F: { name: "F. Big dressing: open kit", note: "Your picks with Rare, Epic and Prime dressings as a soft case lying open: two bandage rolls under a rarity-colour elastic and a dressing packet inside, the lid flat behind with its cross." }
    },
    ammo: {
      A: { name: 'A. Cans', note: 'Ballistics Rounds in a steel ammo can with a handle and latch; Fuel Cells in a ribbed fuel canister with a spout; Plasma Charges in a cell with a glowing window.' },
      B: { name: 'B. Boxes and bottles', note: 'Ballistics Rounds in an open card box showing the brass; Fuel Cells in a pressure bottle with a valve; Plasma Charges in a flat battery brick with a glowing strip.' },
      C: { name: 'C. Pouches and racks', note: 'Ballistics Rounds in a canvas pouch with case tops showing; Fuel Cells as three cartridges strapped together; Plasma Charges as three small cells in a rack.' }
,
      // 2026-11-16 (Laurent: Rounds should match the other rounds): the AP / Frag clip look (ammoKind C) with plain copper tips.
      // Ballistics Rounds only; Shells, Fuel and Plasma show their B look here.
      D: { name: 'D. Stripper clips', note: 'Ballistics Rounds as two stripper clips of five rounds lying together, plain copper tips, like the AP and Frag clips. Scrap Shells as four red shells in an olive carrier strip, crimped ends showing, like the Slugs and Razor Shells. Fuel Cells and Plasma Charges show their B look.' }
    },
    // R401 (2026-11-16, Laurent: proper models, picked in the viewer). Claude's proposal: three looks for the special ammo
    // kinds (AP and Frag Rounds, Scrap Slugs and Razor Shells), each built on the regular look you picked (card box,
    // loose shells). Kind colours: CONFIG.ammoKinds[type][kind].colour (placeholders: AP green, Frag orange, Slug navy, Razor grey).
    ammoKind: {
      A: { name: 'A. Marked', note: 'The regular look with the kind marked on it. Rounds: your card box with a band in the kind colour and the kind stencilled (AP, FRAG). Shells: your loose shells with hulls in the kind colour.' },
      B: { name: 'B. Loads showing', note: 'You see what is loaded. Rounds: a low tray of rounds standing tip up, the tips painted the kind colour. Shells: oxblood shells with open ends: a lead slug nose, or a star of steel blades for Razor; a kind-colour band near the base.' },
      C: { name: 'C. Clips and carriers', note: 'Rounds: two stripper clips of five rounds; Frag red cases with white tips, AP black cases with green tips. Shells: four shells in an elastic carrier strip in the kind colour, the loads showing at the open ends; Slugs blue shells, Razor black shells.' }
    },
    // Round 54 batch 2 (Claude's proposal, R221): three looks for the Upgrade items, picked per item like the ammo
    upgrade: {
      A: { name: 'A. Issue stock', note: 'Parts as the ship stores issued them, olive drab and stencilled: a bare steel bolt with an olive head, three plates strapped together, a single olive cell, wire on a spool, a capped pipe.' },
      B: { name: 'B. Salvaged', note: 'Torn out of the ship, rusty and loose: a bent rusty bolt with its nut on, two bent plates with rivet holes, a single rusty cell with a tape wrap, a tangle of cut cable, a pipe with a flange and a broken end.' },
      C: { name: 'C. LysCo kit', note: 'LysCo spare parts in slate and safety orange with the wordmark: a slate bolt with an orange flange, composite panels with orange trim, a single slate cell with an orange band, an orange cable reel, a conduit with couplers.' }
    },
    // Round 54 batch 4 (Claude's proposal, R221): Bio items in the Astropod's own Dust chitin materials (AstropodSkin 'A')
    bio: {
      A: { name: 'A. Raw', note: 'Straight off the kill: the part as it came away, with torn flesh still on it.' },
      B: { name: 'B. Field-dressed', note: 'Cleaned and bundled for carrying: plates tied together with cord, soft parts wrapped in rag and tied.' },
      C: { name: 'C. Specimen', note: 'Sealed in clear military specimen bags with a white seal strip and a BIO tag.' }
    },
    // Round 54 batch 5 (Claude's proposal within Laurent's R222 looks): crew belongings in three states
    valuable: {
      A: { name: 'A. Issue', note: 'Crew issue, kept in good order: olive and black, stencilled. MRE sealed; canteen; rugged frame; olive cloth book; polished gold amulet on a fine chain.' },
      B: { name: 'B. Worn', note: 'Old and well used: scuffed, dented, patched. MRE torn open with a spoon; dented steel bottle; cracked frame, the picture dim; oxblood book with dog-eared pages; tarnished amulet on a cord.' },
      C: { name: 'C. LysCo', note: 'LysCo consumer goods in slate and orange where it fits: a LysCo handheld; MRE with a heater pack strapped on; clear bottle with an orange cap; slate frame; navy book; the amulet in an open keepsake box.' }
    },
    // 2026-11-16 (R370c, Claude's proposal): flashlights, one shape per light from its name, in two sets. The Scavenger Light is
    // Pirate salvage in both. Lens colour: warm white; Blue Tint blue; Darksights a dark green night-vision objective.
    // 2026-11-16 (Laurent, R415: "salvaged plates, pirates and military in nature"; Claude's two looks). One armour per rarity,
    // lying flat; the higher the rarity, the more of the body it covers: chest plate, side plates, pouches, shoulder plates, a top layer.
    // 2026-11-16 (Storage items, R403 to R406 and the Black Bag; Claude's two looks, the same split as the armour)
    storage: {
      A: { name: 'A. Military issue', note: 'Olive drab and black, steel latches, stencil bands. Leather Pouch: brown leather with olive belt loops and a press stud. Metal Case: bare steel with black corner guards. Rook Bag and Black Bag: rucksacks lying on their back with webbing and buckles. Weapon Box: ribbed olive crate, four latches. Large Case: olive footlocker with corner caps and side handles.' },
      B: { name: 'B. Pirate salvage', note: 'Patched and reused: rusty scrap and oxblood paint, brass fittings, red cord lashing, rag patches, the red hand. Leather Pouch: brass buckle and red stitching. Metal Case: rusty, a welded-on plate. Rook Bag and Black Bag: leather trim and sewn-on patches. Weapon Box: a wooden plank crate with iron bands. Large Case: rusty trunk with brass corners.' },
      C: { name: 'C. Branded, loop 1', note: 'Each item its own muted colour, none green; Military ones have black hardware and a buff stencil band with the name, LysCo ones safety-orange handles and the white wordmark. Military: Leather Pouch tan, Rook Bag khaki, Weapon Box muted maroon. LysCo: Metal Case slate blue, Large Case ochre, Black Bag black.' },
      D: { name: 'D. Branded, loop 2', note: 'The brands swapped, new muted colours. LysCo: Leather Pouch dark brown, Rook Bag dusty plum, Weapon Box blue-grey. Military: Metal Case sand grey, Large Case muted rust, Black Bag black.' }
    },
    grenade: { // 2026-11-17: three looks for the grenades; pick one per grenade (CONFIG.itemModels.pick.grenade)
      A: { name: 'A. Military issue', note: 'A painted can in each grenade\'s colour with its band, a domed top, the lever and pull ring. Nail: rows of nail-head studs. Flame: orange bands and a vent cap. Noise: two rings of sound holes.' },
      B: { name: 'B. Scrap-made', note: 'Improvised. Nail: a rusty pipe with end caps, wire wraps and nails pushed under them, a fuse cord. Flame: a dented orange fuel can with a rag wick and tape. Noise: a tin can with bolts under a band of duct tape.' },
      C: { name: 'C. LysCo industrial', note: 'Slate grey company issue. Nail: a stack of steel ribs. Flame: a taller can with orange and black hazard stripes. Noise: a squat puck with grille slots and a yellow ring.' }
    },
    armour: {
      A: { name: 'A. Military salvage', note: 'An olive and black military plate carrier fitted with salvaged steel plates: black-painted plates with chipped edges, a rarity-colour band on the chest plate, Roman-numeral stencil; higher rarities add side plates, pouches, shoulder plates and a second layer.' },
      B: { name: 'B. Pirate scrap', note: 'Rusty hull plates riveted and wired onto leather straps, oxblood and grey-green scrap paint, brass rivets, red cord lashing, the red hand on the chest plate; higher rarities add more plates up to a heavy layered rig.' }
    },
    light: {
      A: { name: 'A. Military issue', note: 'Olive drab and black, stencilled. Scav: a pipe torch with rag wraps. XLS-5 Narrow and Wide: a flat black twin-lens block light (from a reference photo, 2026-11-21), the Wide with a broader head and bigger lenses. Blue Tint: an angle-head army torch. HD Worklite: a hazard-yellow flood panel with a carry handle. DSS: a lantern spotlight with a top handle. Darksights: a monocular on a head strap, gold band.' },
      C: { name: 'C. Darksights loop 1', note: 'Darksights only (the others show B): sci-fi goggles. A low slate visor block with a white brow plate, two hexagonal lens pods with dark lenses in glowing green rims, soft eyecups, a side power cell with a status light, an orange flip mount, a gold band, the strap.' },
      D: { name: 'D. Darksights loop 2', note: 'Darksights only (the others show B): loop 1 refined. A wraparound visor with angled cheek plates, a glowing sensor slit across the brow, stepped lens rings, cooling fins on top, a cable to the side cell, the LysCo mark.' },
      B: { name: 'B. LysCo line', note: 'Slate and safety orange with the wordmark. Scav: a lamp head taped onto a rusty cell. XLS-5 Narrow and Wide: slate torches with orange rings. Blue Tint: slate torch with a blue band. HD Worklite: slate panel in an orange cage on fold-out feet. DSS: slate spotlight with an orange pistol grip. Darksights: binocular goggles on a flip mount.' }
    },
    key: {
      A: { name: 'A. Keycard', note: 'A flat card: a rarity-colour stripe, a chip and LEVEL 1 / 2 / 3 printed on it; a unique key is a card with a green stripe and its name.' },
      B: { name: 'B. Key and tag', note: 'A heavy metal key with one tooth per level, on a ring with a painted tag (rarity colour, the level or the name stencilled on it).' },
      C: { name: 'C. Key fob', note: 'A rugged plug-in fob with one glowing light per level in the rarity colour; a unique fob has one green light and its name on top.' }
    }
  };
  // 2026-11-17 (R476): the new items in each look (NEWITEMS below)
  OPTIONS.upgrade.A.note += ' New items: a steel multitool with olive grips and a lanyard ring; an olive Sealing Gel can, black cap; the EMC with olive end caps; black fibre cable with an olive tie.';
  OPTIONS.upgrade.B.note += ' New items: a rusty multitool taped shut with a bent bit; a dented hazard-yellow gel can, cap gone; the EMC with rusty caps, a rod torn off, wire and tape; a tangled cable with one connector cut off.';
  OPTIONS.upgrade.C.note += ' New items: a slate multitool with orange grips; a slate gel can with orange cap and bands; the EMC in slate and orange with a status light; an orange patch cable with a LysCo tag.';
  OPTIONS.valuable.A.note += ' New items: olive Ration Crackers; a steel Alcohol Flask in a plain olive canvas sleeve; a plain glass; a full bottle, cream label; olive coffee brick; the soil jar with an olive lid; a green dinosaur with yellow spikes.';
  OPTIONS.valuable.B.note += ' New items: crackers torn open and spilling; a dented, scratched pewter flask, its cap on a chain; a chipped glass on its side; a half-drunk bottle with a rubber stopper and a torn label; coffee torn at a corner, beans out; a rusty taped lid, cracked jar; a grey dinosaur, one eye stitched over, two patches.';
  OPTIONS.valuable.C.note += ' New items: slate LysCo crackers, a slate enamel flask with an orange cap, a glass with an orange band, a bottle with a slate label and orange cap, a slate coffee brick, an orange lid on the soil jar, a blue LysCo dinosaur with orange spikes and a sewn-in tag.';
  OPTIONS.medical = { // 2026-11-17 (R476): the Medical items that cannot be used
    A: { name: 'A. Military medical', note: 'Olive and cream with the red cross: test tubes in an olive rack with black stoppers; blood tubes with red caps; tools on an olive canvas wrap; an amber pill bottle with a white cap.' },
    B: { name: 'B. Field-worn', note: 'Used and patched: a rusty rack with metal caps, one tube cracked and empty; blood tubes in a taped specimen bag with a smear; rusty tools on a stained rag; a scuffed bottle, taped cap, pills spilled.' },
    C: { name: 'C. LysCo medical', note: 'Slate and safety orange with the wordmark: a slate rack with orange stoppers; blood tubes set in a slate holder; tools in a slate hard tray with an orange latch; a slate bottle, orange cap.' }
  };
  function rarityHex(r) { return parseInt(CONFIG.loot.rarityColour[r].slice(1), 16); }
  function motif(r) {
    if (r === 'common') return { body: 'rusty', col: 'scrap', acc: 'cloth', accCol: 'shivRag', id: 'pirate' };
    if (r === 'epic') return { body: 'paint', col: 'lysBody', acc: 'paint', accCol: 'lysSafety', id: 'lysco' };
    if (r === 'prime') return { body: 'paint', col: 'black', acc: 'paint', accCol: rarityHex('prime'), id: 'prime' };
    return { body: 'paint', col: 'od', acc: 'paint', accCol: 'stencil', id: 'military' };
  }
  var X = [0, PI / 2, 0], UP = [PI / 2, 0, 0]; // turn a K.cyl (along z) to lie along x / stand up along y

  // ---- Labels: crisp-pixel canvas text or a medical cross, on a small plane facing +z (added after the build) ----
  var labelCache = {};
  function labelMat(text, fg, bg, cross) {
    var key = text + fg + bg + cross;
    if (labelCache[key]) return labelCache[key];
    var px = IM().labelPx, cv = document.createElement('canvas'), g = cv.getContext('2d');
    g.font = 'bold ' + (px - 6) + 'px "Helvetica Neue", Arial, sans-serif';
    var tw = Math.ceil(g.measureText(text).width); // measure before resizing: resizing the canvas resets the font
    cv.height = px; cv.width = cross ? px : Math.max(px, tw + 8);
    g = cv.getContext('2d');
    if (bg != null) { g.fillStyle = '#' + bg.toString(16).padStart(6, '0'); g.fillRect(0, 0, cv.width, cv.height); }
    g.fillStyle = '#' + fg.toString(16).padStart(6, '0');
    if (cross) { var u = px / 6; g.fillRect(u * 2, u * 0.6, u * 2, u * 4.8); g.fillRect(u * 0.6, u * 2, u * 4.8, u * 2); }
    else { g.font = 'bold ' + (px - 6) + 'px "Helvetica Neue", Arial, sans-serif'; g.textBaseline = 'middle'; g.textAlign = 'center'; g.fillText(text, cv.width / 2, px / 2 + 1); }
    var t = new THREE.CanvasTexture(cv); t.magFilter = THREE.NearestFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.anisotropy = 4;
    var m = new THREE.MeshPhongMaterial({ map: t, transparent: bg == null, shininess: 10, polygonOffset: true, polygonOffsetFactor: -2 });
    m.userData.aspect = cv.width / cv.height;
    return (labelCache[key] = m);
  }
  function colourOf(c) { return typeof c === 'number' ? c : CONFIG.weaponModels.colours[c]; }
  // L.push(label(...)): h metres tall (width from the text), at pos, turned by rot ([x, y, z]); 'up' = rot [-PI/2, 0, 0]
  function label(text, h, pos, rot, fg, bg, cross) {
    var m = labelMat(text, colourOf(fg), bg == null ? null : colourOf(bg), !!cross);
    var mesh = new THREE.Mesh(new THREE.PlaneGeometry(h * m.userData.aspect, h), m);
    mesh.position.fromArray(pos); if (rot) mesh.rotation.set(rot[0], rot[1], rot[2]);
    mesh.name = 'label'; return mesh;
  }
  var FLAT = [-PI / 2, 0, 0];

  // Pirate patching: two rag wraps round a tube along x, and the red hand
  function pirateWraps(b, r, xs, y) { xs.forEach(function (x, i) { b.add('root', 'cloth', 'shivRag', K.cyl(r * 1.12, 0.012, 7), [x, y, 0], [i * 0.2, PI / 2, 0], { noWear: true }); }); }
  function hand(b, w, pos, rot) { b.add('root', 'decal:hand', 'handRed', K.decal(w, w), pos, rot || [0, 0, 0], { noWear: true }); }

  // ================= MEDS =================
  function medA(b, L, sp, M, s, big) {
    if (sp.med === 'instant') { // auto-injector pen
      var r = 0.011 * s, len = 0.12 * s, y = r * 1.1;
      b.add('root', M.body, M.col, K.cyl(r, len, 10), [0, y, 0], X);
      b.pivot('cap', 'root', [len / 2 + 0.011 * s, y, 0]);
      b.add('cap', 'plastic', rarityHex(sp.rarity), K.cyl(r * 1.14, 0.022 * s, 10), [0, 0, 0], X);
      b.add('root', 'plastic', M.id === 'pirate' ? 'scrap' : 'stencil', K.cyl(r * 0.8, 0.018 * s, 8, r * 0.6), [-len / 2 - 0.009 * s, y, 0], [0, -PI / 2, 0]);
      if (M.id === 'pirate') { pirateWraps(b, r, [-0.02 * s, 0.03 * s], y); hand(b, 0.016 * s, [0.005 * s, y, r + 0.0008], [0, 0, 0]); }
      else b.add('root', M.acc, M.accCol, K.cyl(r * 1.04, 0.04 * s, 10), [-0.01 * s, y, 0], X, { noWear: true });
      if (big) {
        [0.028, 0.036, 0.044].forEach(function (x) { b.add('root', 'polymer', 'polymer', K.cyl(r * 1.08, 0.003 * s, 10), [x * s, y, 0], X); });
        b.add('root', 'steel', 'steel', K.box(0.05 * s, 0.003 * s, 0.006 * s), [0.005 * s, y + r + 0.002 * s, 0]);
      }
      if (M.id === 'lysco') LysKit.mark(b, 'root', 'up', y + r * 1.05, 0, 0, 0.008 * s);
      else L.push(label('', 0.012 * s, [-0.01 * s, y, r * 1.05 + 0.0006], null, 'medRed', 'medCream', true));
    } else { // pill bottle
      var R = 0.024 * s, h = 0.065 * s;
      b.add('root', M.body === 'rusty' ? 'plastic' : 'plastic', M.id === 'pirate' ? 'scrap' : (M.id === 'lysco' ? 'lysBody' : M.id === 'prime' ? 'black' : 'od'), K.cyl(R, h, 12), [0, h / 2, 0], UP);
      b.add('root', 'paint', M.id === 'lysco' ? 'lysSafety' : 'medCream', K.cyl(R * 1.02, h * 0.5, 12), [0, h * 0.45, 0], UP, { noWear: true });
      b.pivot('cap', 'root', [0, h, 0]);
      b.add('cap', 'plastic', rarityHex(sp.rarity), K.cyl(R * 0.86, 0.018 * s, 12), [0, 0.009 * s, 0], UP);
      if (big) b.add('cap', 'plastic', M.id === 'pirate' ? 'scrap' : 'stencil', K.cyl(R * 0.6, 0.012 * s, 10, R * 0.7), [0, 0.024 * s, 0], UP);
      if (M.id === 'pirate') { b.add('root', 'cloth', 'shivRag', K.cyl(R * 1.06, 0.01 * s, 9), [0, h * 0.8, 0], [PI / 2, 0, 0.15]); hand(b, 0.02 * s, [0, h * 0.45, R * 1.03 + 0.0008]); }
      else if (M.id === 'lysco') { LysKit.mark(b, 'root', 1, R * 1.03, h * 0.25, 0, 0.007 * s, 0, true); L.push(label('', 0.02 * s, [0, h * 0.45, R * 1.03 + 0.0008], null, 'medRed', 'lysWhite', true)); }
      else L.push(label('', 0.022 * s, [0, h * 0.45, R * 1.03 + 0.0008], null, 'medRed', 'medCream', true));
    }
  }
  function medB(b, L, sp, M, s, big) {
    if (sp.med === 'instant') { // spray can of wound foam, standing
      var R = 0.022 * s, h = 0.09 * s;
      b.add('root', M.body, M.col, K.cyl(R, h, 12), [0, h / 2, 0], UP);
      b.add('root', M.body, M.col, K.cyl(R, 0.014 * s, 12, R * 0.55), [0, h + 0.007 * s, 0], UP);
      b.pivot('cap', 'root', [0, h + 0.014 * s, 0]);
      b.add('cap', 'plastic', rarityHex(sp.rarity), K.cyl(R * 0.55, 0.02 * s, 10), [0, 0.01 * s, 0], UP);
      b.add('cap', 'plastic', rarityHex(sp.rarity), K.box(0.007 * s, 0.007 * s, 0.012 * s), [0, 0.016 * s, R * 0.55], null);
      if (M.id === 'pirate') { b.add('root', 'cloth', 'shivRag', K.cyl(R * 1.08, 0.014 * s, 9), [0, h * 0.25, 0], [PI / 2, 0, -0.12]); hand(b, 0.024 * s, [0, h * 0.62, R + 0.0008]); }
      else {
        b.add('root', 'paint', M.id === 'lysco' ? 'lysSafety' : 'medCream', K.cyl(R * 1.02, h * 0.4, 12), [0, h * 0.55, 0], UP, { noWear: true });
        L.push(label('', 0.022 * s, [0, h * 0.55, R * 1.02 + 0.0008], null, 'medRed', M.id === 'lysco' ? 'lysWhite' : 'medCream', true));
        if (M.id === 'lysco') LysKit.mark(b, 'root', 1, R * 0.99, h * 0.25, 0, 0.007 * s, PI / 2);
      }
      if (big) { // side grip strap with a finger loop
        b.add('root', 'polymer', 'polymer', K.box(0.008 * s, h * 0.7, 0.014 * s, 0.002), [R + 0.004 * s, h * 0.45, 0]);
        b.add('root', 'polymer', 'polymer', K.box(0.012 * s, 0.006 * s, 0.014 * s), [R - 0.002 * s, h * 0.82, 0]);
        b.add('root', 'polymer', 'polymer', K.box(0.012 * s, 0.006 * s, 0.014 * s), [R - 0.002 * s, h * 0.1, 0]);
      }
    } else { // flat dressing pouch
      if (big && sp.bigDressing) { BIG[sp.bigDressing](b, L, sp, M, s); return; }
      var w = 0.12 * s, t = 0.03 * s, d = 0.085 * s;
      var kind = M.id === 'pirate' ? 'cloth' : 'cloth', col = M.id === 'pirate' ? 'shivRag' : M.col;
      b.add('root', kind, col, K.box(w, t, d, 0.006 * s), [0, t / 2, 0]);
      b.pivot('lid', 'root', [0, t, -d / 2]);
      b.add('lid', kind, col, K.box(w * 1.02, 0.006 * s, d * 0.55, 0.002), [0, 0.002 * s, d * 0.27]);
      b.add('lid', 'plastic', rarityHex(sp.rarity), K.cyl(0.006 * s, 0.004 * s, 8), [0, 0.006 * s, d * 0.5], UP);
      var top = t + 0.0062 * s;
      if (M.id === 'lysco') { b.add('root', 'paint', 'lysSafety', K.box(w * 1.03, t * 0.4, 0.012 * s), [0, t * 0.5, d * 0.25], null, { noWear: true }); LysKit.mark(b, 'root', 'up', top, d * 0.05, 0, 0.008 * s); }
      if (M.id === 'pirate') hand(b, 0.026 * s, [-w * 0.3, t + 0.0008, d * 0.25], FLAT);
      L.push(label('', 0.026 * s, [w * 0.28, top + 0.0012, d * 0.05], FLAT, 'medRed', M.id === 'lysco' ? 'lysWhite' : 'medCream', true));
      if (big) [-0.028, 0.028].forEach(function (z) {
        b.add('root', 'cloth', 'medCream', K.cyl(0.016 * s, w * 0.8, 10), [0, top + 0.016 * s, z * s], X);
        b.add('root', 'cloth', M.id === 'pirate' ? 'shivRag' : 'polymer', K.box(0.01 * s, 0.002 * s, 0.075 * s), [w * 0.25, top + 0.032 * s, 0]);
      });
    }
  }
  // ---- Round 51: Rare, Epic and Prime over-time dressings, three new versions (R210: "need some work") ----
  // Every version keeps the cross label in view and shows the rarity colour on the snap, tab or straps.
  function crossOn(L, M, h, pos) { L.push(label('', h, pos, FLAT, 'medRed', M.id === 'lysco' ? 'lysWhite' : 'medCream', true)); }
  function bodyCol(M) { return M.id === 'pirate' ? 'shivRag' : M.col; }
  // A bandage roll along z: the wound body, two ends a shade darker set in, and a loose tail lying flat
  function roll(b, r, len, pos, tail) {
    b.add('root', 'cloth', 'medCream', K.cyl(r, len, 8), pos, null);
    [-1, 1].forEach(function (k) { b.add('root', 'cloth', 'stencil', K.cyl(r * 0.55, 0.002, 6), [pos[0], pos[1], pos[2] + k * len / 2], null, { noWear: true }); });
    if (tail) b.add('root', 'cloth', 'medCream', K.box(len * 0.8, 0.0015, 0.03), [pos[0] + r * 0.9, pos[1] - r * 0.85, pos[2]], [0, PI / 2, -0.25]);
  }
  // D. Strapped rolls: the flat pouch, two slim rolls across its left half held by real straps; cross on the right half
  function bigD(b, L, sp, M, s) {
    var w = 0.12 * s, t = 0.03 * s, d = 0.085 * s, col = bodyCol(M), r = 0.011 * s;
    b.add('root', 'cloth', col, K.box(w, t, d, 0.006 * s), [0, t / 2, 0]);
    b.pivot('lid', 'root', [w * 0.2, t, -d / 2]);
    b.add('lid', 'cloth', col, K.box(w * 0.6, 0.006 * s, d * 0.6, 0.002), [0, 0.002 * s, d * 0.3]);
    b.add('lid', 'plastic', rarityHex(sp.rarity), K.cyl(0.006 * s, 0.004 * s, 8), [0, 0.006 * s, d * 0.56], UP);
    var top = t + 0.0062 * s;
    crossOn(L, M, 0.03 * s, [w * 0.2, top + 0.0012, -d * 0.12]);
    [-0.04, -0.017].forEach(function (x) { roll(b, r, d * 0.85, [x * s, t + r, 0], x < -0.03); });
    var sc = M.id === 'pirate' ? 'shivRag' : rarityHex(sp.rarity), y2 = t + r * 2 + 0.0015 * s;
    [-0.022, 0.022].forEach(function (z) { // each strap: over the rolls, down both sides into the pouch
      b.add('root', 'cloth', sc, K.box(0.05 * s, 0.002 * s, 0.009 * s), [-0.0285 * s, y2, z * s], null, { noWear: true });
      [-0.054, -0.003].forEach(function (x) { b.add('root', 'cloth', sc, K.box(0.002 * s, r * 2 + 0.003 * s, 0.009 * s), [x * s, t + r, z * s], null, { noWear: true }); });
      b.add('root', 'steel', 'steel', K.box(0.006 * s, 0.003 * s, 0.011 * s, 0.0005), [-0.0285 * s, y2 + 0.0015 * s, z * s]);
    });
    if (M.id === 'lysco') LysKit.mark(b, 'root', 1, w / 2, t * 0.5, 0, 0.007 * s, 0);
    if (M.id === 'pirate') hand(b, 0.02 * s, [w * 0.3, top + 0.0012, d * 0.28], FLAT);
  }
  // E. Trauma pouch: a deeper pouch with webbing bands, a zip with a rarity-colour pull, a carry loop and a big cross
  function bigE(b, L, sp, M, s) {
    var w = 0.12 * s, t = 0.05 * s, d = 0.085 * s, col = bodyCol(M);
    b.add('root', 'cloth', col, K.box(w, t, d, 0.009 * s), [0, t / 2, 0]);
    b.add('root', 'cloth', col, K.box(w * 0.7, t * 0.55, 0.014 * s, 0.004 * s), [0, t * 0.35, d / 2 + 0.006 * s]); // front pocket
    b.add('root', 'polymer', 'black', K.box(w * 0.92, 0.0025 * s, 0.004 * s), [0, t + 0.0005, d * 0.32], null, { noWear: true }); // zip
    b.pivot('cap', 'root', [w * 0.42, t, d * 0.32]);
    b.add('cap', 'plastic', rarityHex(sp.rarity), K.box(0.006 * s, 0.003 * s, 0.016 * s, 0.001), [0, 0.002 * s, 0.009 * s]);
    var web = M.id === 'pirate' ? 'shivTape' : 'black';
    [-0.032, 0.032].forEach(function (x) { // webbing round the pouch
      b.add('root', 'cloth', web, K.box(0.012 * s, 0.002 * s, d + 0.003 * s), [x * s, t + 0.001 * s, 0], null, { noWear: true });
      [-1, 1].forEach(function (k) { b.add('root', 'cloth', web, K.box(0.012 * s, t * 0.95, 0.002 * s), [x * s, t / 2, k * (d / 2 + 0.001 * s)], null, { noWear: true }); });
    });
    b.add('root', 'cloth', web, K.box(0.04 * s, 0.008 * s, 0.006 * s), [0, t + 0.004 * s, -d * 0.4]); // carry loop
    [-1, 1].forEach(function (k) { b.add('root', 'cloth', web, K.box(0.004 * s, 0.006 * s, 0.006 * s), [k * 0.018 * s, t + 0.002 * s, -d * 0.4]); });
    crossOn(L, M, 0.034 * s, [0, t + 0.0018, -d * 0.04]);
    if (M.id === 'lysco') LysKit.mark(b, 'root', 1, w / 2, t * 0.5, 0, 0.008 * s, 0);
    if (M.id === 'pirate') hand(b, 0.022 * s, [0, t * 0.4, d / 2 + 0.0132 * s]);
  }
  // F. Open kit: a soft case lying open, its lid flat behind it; inside, two rolls under elastic and a dressing packet
  function bigF(b, L, sp, M, s) {
    var w = 0.12 * s, t = 0.024 * s, d = 0.075 * s, col = bodyCol(M), wall = 0.005 * s;
    b.add('root', 'cloth', col, K.box(w, 0.004 * s, d, 0.001), [0, 0.002 * s, 0]);              // floor of the case
    [-1, 1].forEach(function (k) { b.add('root', 'cloth', col, K.box(w, t, wall, 0.002), [0, t / 2, k * (d / 2 - wall / 2)]); });
    [-1, 1].forEach(function (k) { b.add('root', 'cloth', col, K.box(wall, t, d, 0.002), [k * (w / 2 - wall / 2), t / 2, 0]); });
    b.pivot('lid', 'root', [0, 0, -d / 2]);
    b.add('lid', 'cloth', col, K.box(w, 0.006 * s, d, 0.003 * s), [0, 0.003 * s, -d / 2]);    // lid lying open behind
    crossOn(L, M, 0.03 * s, [0, 0.0062 * s + 0.0006, -d / 2 - d / 2]);
    b.add('lid', 'polymer', rarityHex(sp.rarity), K.box(0.018 * s, 0.003 * s, 0.008 * s), [0, 0.006 * s, -d + 0.002 * s]); // pull tab
    [-0.035, -0.012].forEach(function (x) { roll(b, 0.0095 * s, d * 0.8, [x * s, 0.004 * s + 0.0095 * s, 0], false); });
    b.add('root', 'cloth', rarityHex(sp.rarity), K.box(0.04 * s, 0.002 * s, 0.006 * s), [-0.0235 * s, 0.004 * s + 0.019 * s + 0.001 * s, 0], null, { noWear: true }); // elastic over the rolls
    b.add('root', 'paint', 'medCream', K.box(0.042 * s, 0.006 * s, d * 0.75, 0.001), [0.03 * s, 0.007 * s, 0]);  // dressing packet
    crossOn(L, M, 0.022 * s, [0.03 * s, 0.0102 * s + 0.0006, 0]);
    if (M.id === 'lysco') LysKit.mark(b, 'root', 1, w / 2, t * 0.5, 0, 0.007 * s, 0);
    if (M.id === 'pirate') hand(b, 0.02 * s, [0.03 * s, 0.0062 * s + 0.0008, -d * 1.25], FLAT);
  }
  var BIG = { D: bigD, E: bigE, F: bigF };

  function medC(b, L, sp, M, s, big) {
    if (sp.med === 'instant') { // pistol-grip injector, standing on its grip
      var gh = 0.06 * s, y = gh + 0.012 * s, r = 0.014 * s, len = 0.09 * s;
      b.add('root', 'polymer', 'polymer', K.box(0.03 * s, gh, 0.022 * s, 0.004 * s), [0.02 * s, gh / 2, 0], [0, 0, -0.25]);
      b.add('root', M.body, M.col, K.cyl(r, len, 10), [0, y, 0], X);
      b.add('root', 'steel', 'steel', K.cyl(r * 0.45, 0.022 * s, 8, r * 0.2), [-len / 2 - 0.011 * s, y, 0], [0, -PI / 2, 0]);
      b.add('root', 'polymer', 'polymer', K.box(0.006 * s, 0.016 * s, 0.006 * s), [0.0 * s, y - r - 0.006 * s, 0], [0, 0, -0.3]);
      (big ? [-0.016, 0.016] : [0]).forEach(function (x) {
        b.add('root', 'glass', 'glass', K.cyl(0.009 * s, 0.032 * s, 8), [x * s, y + r + 0.014 * s, 0], UP);
        b.add('root', 'plasma', rarityHex(sp.rarity), K.cyl(0.0065 * s, 0.024 * s, 8), [x * s, y + r + 0.012 * s, 0], UP);
        b.add('root', 'steel', 'steel', K.cyl(0.0095 * s, 0.004 * s, 8), [x * s, y + r + 0.031 * s, 0], UP);
      });
      if (M.id === 'pirate') { pirateWraps(b, r, [0.03 * s], y); hand(b, 0.016 * s, [-0.015 * s, y, r + 0.0008]); }
      else { b.add('root', M.acc, M.accCol, K.cyl(r * 1.04, 0.012 * s, 10), [0.03 * s, y, 0], X, { noWear: true }); L.push(label('', 0.014 * s, [-0.012 * s, y, r * 1.04 + 0.0006], null, 'medRed', M.id === 'lysco' ? 'lysWhite' : 'medCream', true)); }
      if (M.id === 'lysco') LysKit.mark(b, 'root', 'up', y + r * 1.02, 0.0, 0, 0.007 * s);
    } else { // drip bag lying flat, coiled tube beside it
      var w = 0.09 * s, t = 0.02 * s, d = 0.13 * s;
      b.add('root', 'glass', 'glass', K.box(w, t, d, 0.008 * s), [0, t / 2 + 0.001, 0]);
      b.add('root', 'plastic', rarityHex(sp.rarity), K.box(w * 0.8, t * 0.6, d * 0.75, 0.005 * s), [0, t / 2, 0.006 * s]);
      b.add('root', 'plastic', 'medCream', K.cyl(0.005 * s, 0.022 * s, 6), [0, t / 2, -d / 2 - 0.009 * s], null);
      var tube = new THREE.TorusGeometry(0.026 * s, 0.0028 * s, 4, 12).toNonIndexed();
      b.add('root', 'plastic', 'shivTape', tube, [w / 2 + 0.03 * s, 0.003 * s, -d * 0.2], [PI / 2, 0, 0]);
      var top = t + 0.0012;
      L.push(label('', 0.03 * s, [0, top, d * 0.12], FLAT, 'medRed', M.id === 'lysco' ? 'lysWhite' : 'medCream', true));
      if (M.id === 'pirate') { b.add('root', 'polymer', 'shivTape', K.box(w * 1.05, t * 1.1, 0.012 * s), [0, t / 2, -d * 0.25]); hand(b, 0.022 * s, [w * 0.25, top, -d * 0.1], FLAT); }
      if (big || M.id !== 'pirate') { // hard frame rails (bigger ones), a hanger tab on every non-pirate bag
        if (big) [-1, 1].forEach(function (sx) { b.add('root', M.body, M.col, K.box(0.008 * s, t * 1.3, d * 1.08), [sx * (w / 2 + 0.004 * s), t * 0.65, 0]); });
        if (big) [-1, 1].forEach(function (sz) { b.add('root', M.body, M.col, K.box(w + 0.016 * s, t * 1.3, 0.008 * s), [0, t * 0.65, sz * (d * 0.54)]); });
        b.add('root', M.acc, M.accCol, K.box(0.03 * s, 0.003 * s, 0.014 * s), [0, t * 0.6, d / 2 + 0.006 * s]);
      }
      if (M.id === 'lysco') LysKit.mark(b, 'root', 'up', t * 1.3 + 0.0005, -d * 0.25, 0, 0.008 * s);
    }
  }

  // ================= AMMO (military look) =================
  function stencil(L, text, h, pos, rot) { L.push(label(text, h, pos, rot, 'stencil', null)); }
  function famWord(f) { return f === 'light' ? 'LIGHT' : f === 'heavy' ? 'HEAVY' : f === 'shells' ? 'SHELLS' : f === 'fuel' ? 'FUEL' : f === 'flare' ? 'FLARE' : f === 'nails' ? 'NAILS' : 'PLASMA'; }
  // 2026-11-21 (Laurent: Flares, the Flare Pistol's own ammo, five colours): two flare cartridges lying side by side, the one the
  // Flare Pistol loads (models/flare.js: brass rim, plastic case), the case in the Flare's colour (CONFIG.ammoKinds.flare[kind].colour),
  // a pale cap on the front end and a buff label band. One look for every option [CLAUDE].
  // 2026-11-29 (Laurent: "nail racks that look like the second image", a picture of three glued strips of brad nails): one Nail Rack,
  // the Nail Gun's ammo, lying flat: a thin galvanised sheet of 20 nails side by side (the glued strip), each nail a ridge on top,
  // a flat head row along one end and the chisel points along the other. One look for every option; shades [CLAUDE].
  function nailRack(b) {
    var N = CONFIG.nailGun || {}, n = N.rackModelNails || 20, R = 0.0016, LEN = 0.064, gap = 0.0034, W = n * gap, galv = 0x9ea4a8;
    b.add('root', 'steel', galv, K.box(LEN, R * 1.2, W, 0.0004), [0, R * 0.6, 0]); // the glued sheet
    for (var i = 0; i < n; i++) {
      var z = -W / 2 + gap / 2 + i * gap;
      b.add('root', 'steel', i % 2 ? galv : 0xb0b5b8, K.cyl(R, LEN, 5), [0, R * 1.3, z], X, { noWear: true }); // a nail's shank (a ridge)
    }
    b.add('root', 'steel', 0x868c90, K.box(0.0028, R * 2.6, W + 0.0008, 0.0004), [LEN / 2 + 0.0012, R * 1.3, 0], null, { noWear: true }); // the head row
    b.add('root', 'steel', 0x74797c, K.box(0.004, R * 1.4, W, 0.0004), [-LEN / 2 - 0.0015, R * 0.9, 0], null, { noWear: true }); // the points
  }
  function flareAmmo(b, L, sp) {
    var d = (CONFIG.ammoKinds.flare || {})[sp.variant || ''] || {}, col = d.colour !== undefined ? d.colour : 'flareRed', R = 0.0115, LEN = 0.075;
    [-0.0125, 0.0125].forEach(function (z, i) {
      var x0 = i ? 0.006 : -0.004;
      b.add('root', 'plastic', col, K.cyl(R, LEN, 10), [x0, R, z], X);
      b.add('root', 'steel', 'brass', K.cyl(R + 0.0022, 0.005, 10), [x0 + LEN / 2 + 0.0025, R, z], X);
      b.add('root', 'paint', 'stencil', K.cyl(R * 1.03, 0.022, 10), [x0 - 0.004, R, z], X, { noWear: true });
      b.add('root', 'plastic', d.core !== undefined ? d.core : 0xe8e0d0, K.cyl(R * 0.98, 0.003, 10), [x0 - LEN / 2 - 0.0015, R, z], X);
    });
  }
  // R388 (2026-11-16, Laurent picked A): Shells as a few loose shells lying together, the same shell the Bulkhead loads
  // (models/bulkhead.js: oxblood hull, brass base). Three on the bottom, two in the grooves on top, heads and bases mixed.
  // Only A is modelled; options B and C show A.
  function shellsA(b) {
    var R = 0.0095, RB = 0.0102, HULL = 0.05, BASE = 0.012, gap = 2 * R, up = Math.sqrt(gap * gap - R * R);
    [ { z: -gap, y: RB, a: PI / 2 + 0.05, s: 1 }, { z: 0, y: RB, a: PI / 2 - 0.04, s: -1 }, { z: gap, y: RB, a: PI / 2 + 0.02, s: 1 },
      { z: -R, y: RB + up, a: PI / 2 - 0.12, s: -1, x: 0.006 }, { z: R, y: RB + up, a: PI / 2 + 0.09, s: 1, x: -0.004 } ].forEach(function (o) {
      var dx = Math.sin(o.a) * o.s, dz = Math.cos(o.a) * o.s, x0 = o.x || 0;
      // the hull runs from -HULL/2 to +HULL/2 along the shell; the base sits on the +end, a little wider
      b.add('root', 'rusty', 'oxblood', K.cyl(R, HULL, 8), [x0, o.y, o.z], [0, o.a, 0]);
      var off = HULL / 2 + BASE / 2 - 0.004;
      b.add('root', 'steel', 'brass', K.cyl(RB, BASE, 8), [x0 + dx * off, o.y, o.z + dz * off], [0, o.a, 0]);
    });
  }
  // ---- R401: special ammo kinds (group 'ammoKind'), spec { kind: 'ammo', fam: 'light' | 'heavy' | 'shells', variant } ----
  function kindDef(sp) { return CONFIG.ammoKinds[sp.fam][sp.variant] || {}; }
  function kindCol(sp) { return kindDef(sp).colour || 0x888888; }
  // One rifle round standing on its base at (x, 0, z): brass case, copper bullet, the tip painted the kind colour
  // (two parts, 5 sides: the bullet is painted the kind colour, to stay inside the item triangle budget)
  function roundUp(b, x, y, z, col) {
    b.add('root', 'steel', 'brassCase', K.cyl(0.0052, 0.024, 5), [x, y + 0.012, z], UP);
    b.add('root', 'paint', col, K.cyl(0.0046, 0.011, 5, 0.0012), [x, y + 0.0295, z], UP, { noWear: true });
  }
  // One round lying along x (base at -x)
  function roundFlat(b, x, y, z, col, caseCol) { // caseCol: a painted case (Frag red, AP black); none = brass
    if (caseCol !== undefined) b.add('root', 'paint', caseCol, K.cyl(0.0052, 0.024, 5), [x, y, z], X);
    else b.add('root', 'steel', 'brassCase', K.cyl(0.0052, 0.024, 5), [x, y, z], X);
    b.add('root', 'paint', col, K.cyl(0.0012, 0.011, 5, 0.0046), [x + 0.0175, y, z], X, { noWear: true });
  }
  // The load at a shell's open end: a lead slug nose, or Razor's star of steel blades (pos: the end's centre, a: the shell's yaw, s: which way out)
  function shellLoad(b, sp, pos, a, s, R) {
    var dx = -Math.sin(a) * s, dz = -Math.cos(a) * s;
    if (!sp.variant) { b.add('root', 'paint', 0x3a1612, K.cyl(R * 0.92, 0.003, 8), [pos[0] + dx * 0.0005, pos[1], pos[2] + dz * 0.0005], [0, a + (s > 0 ? PI : 0), 0], { noWear: true }); return; } // regular: a closed crimp
    if (sp.variant === 'slug') b.add('root', 'steel', 0x6c6c66, K.cyl(R * 0.85, 0.008, 6, R * 0.55), [pos[0] + dx * 0.003, pos[1], pos[2] + dz * 0.003], [0, a + (s > 0 ? PI : 0), 0]);
    else for (var i = 0; i < 2; i++) b.add('root', 'steel', 'steel', K.box(0.0015, R * 1.6, 0.009), [pos[0] + dx * 0.003, pos[1], pos[2] + dz * 0.003], [i * PI / 2 + PI / 4, a, 0]);
  }
  // The loose shell pile (R388 shellsA) with a hull colour, and optionally the loads and a band showing
  function shellPile(b, sp, hull, loads, band, n) {
    var R = 0.0095, RB = 0.0102, HULL = 0.05, BASE = 0.012, gap = 2 * R, up = Math.sqrt(gap * gap - R * R);
    [ { z: -gap, y: RB, a: PI / 2 + 0.05, s: 1 }, { z: 0, y: RB, a: PI / 2 - 0.04, s: -1 }, { z: gap, y: RB, a: PI / 2 + 0.02, s: 1 },
      { z: -R, y: RB + up, a: PI / 2 - 0.12, s: -1, x: 0.006 }, { z: R, y: RB + up, a: PI / 2 + 0.09, s: 1, x: -0.004 } ].slice(0, n || 5).forEach(function (o) {
      var dx = Math.sin(o.a) * o.s, dz = Math.cos(o.a) * o.s, x0 = o.x || 0;
      b.add('root', 'rusty', hull, K.cyl(R, HULL, 8), [x0, o.y, o.z], [0, o.a, 0]);
      var off = HULL / 2 + BASE / 2 - 0.004;
      b.add('root', 'steel', 'brass', K.cyl(RB, BASE, 8), [x0 + dx * off, o.y, o.z + dz * off], [0, o.a, 0]);
      if (band) b.add('root', 'paint', band, K.cyl(R * 1.04, 0.006, 6), [x0 + dx * (HULL / 2 - 0.01), o.y, o.z + dz * (HULL / 2 - 0.01)], [0, o.a, 0], { noWear: true });
      if (loads) shellLoad(b, sp, [x0 - dx * HULL / 2, o.y, o.z - dz * HULL / 2], o.a, o.s, R);
    });
  }
  // 2026-11-28 (Laurent: Light and Heavy Rounds): Heavy Rounds are individual, bigger rounds, still one cell. Three loose rounds lying
  // side by side, about twice the Light round's size: a case with a rim, a long tapered bullet. caseCol: a painted case (none = brass);
  // tipCol: the bullet (copper when none); band: a painted ring at the neck. Every ammo look shows this for fam 'heavy' [CLAUDE].
  function heavyRounds(b, sp) {
    var d = sp.variant ? kindDef(sp) : {}, R = 0.0085, LEN = 0.042, tip = d.tipCol, cc = d.caseCol, band = sp.variant ? d.colour : undefined;
    [{ z: -0.021, x: -0.004, a: 0.05 }, { z: 0, x: 0.006, a: -0.03 }, { z: 0.021, x: -0.002, a: 0.04 }].forEach(function (o) {
      var c = Math.cos(o.a), sn = Math.sin(o.a), at = function (dx) { return [o.x + dx * c, R, o.z - dx * sn]; };
      if (cc !== undefined) b.add('root', 'paint', cc, K.cyl(R, LEN, 7), at(0), [0, PI / 2 + o.a, 0]);
      else b.add('root', 'steel', 'brassCase', K.cyl(R, LEN, 7), at(0), [0, PI / 2 + o.a, 0]);
      b.add('root', 'steel', 'steel', K.cyl(R * 1.12, 0.004, 7), at(-LEN / 2 - 0.002), [0, PI / 2 + o.a, 0]); // the rim
      if (band !== undefined) b.add('root', 'paint', band, K.cyl(R * 1.04, 0.006, 7), at(LEN / 2 - 0.006), [0, PI / 2 + o.a, 0], { noWear: true });
      if (tip !== undefined) b.add('root', 'paint', tip, K.cyl(0.0022, 0.026, 7, R * 0.92), at(LEN / 2 + 0.013), [0, PI / 2 + o.a, 0], { noWear: true });
      else b.add('root', 'steel', 'copper', K.cyl(0.0022, 0.026, 7, R * 0.92), at(LEN / 2 + 0.013), [0, PI / 2 + o.a, 0]);
    });
  }
  function kindA(b, L, sp) {
    if (sp.fam === 'heavy') return heavyRounds(b, sp);
    if (sp.fam === 'plasma') return plasmaKind(b, L, sp);
    var col = kindCol(sp);
    if (sp.fam === 'shells') return shellPile(b, sp, col, false, null);
    var w = 0.15, h = 0.07, d = 0.1; // your card box (ammo B) with the band in the kind colour
    b.add('root', 'paint', 'cardboard', K.box(w, h, d, 0.002), [0, h / 2, 0]);
    b.pivot('lid', 'root', [0, h, -d / 2]);
    b.add('lid', 'paint', 'cardboard', K.box(w, 0.003, d * 0.9), [0, d * 0.4, -d * 0.2], [-PI / 2 - 0.45, 0, 0]);
    for (var i = 0; i < 4; i++) for (var j = 0; j < 3; j++)
      b.add('root', 'steel', 'brassCase', K.cyl(0.008, 0.012, 6), [-0.045 + i * 0.03, h + 0.002, -0.028 + j * 0.028], UP);
    b.add('root', 'paint', col, K.box(w + 0.002, 0.02, d + 0.002), [0, h * 0.45, 0], null, { noWear: true });
    stencil(L, kindDef(sp).short || '', 0.016, [0, h * 0.45, d / 2 + 0.0016]);
  }
  function kindB(b, L, sp) {
    if (sp.fam === 'heavy') return heavyRounds(b, sp);
    if (sp.fam === 'plasma') return plasmaKind(b, L, sp);
    var col = kindCol(sp);
    if (sp.fam === 'shells') return shellPile(b, sp, 'oxblood', true, col, 4);
    var w = 0.09, h = 0.016, d = 0.05; // low card tray, rounds standing tip up
    b.add('root', 'paint', 'cardboard', K.box(w, h, d, 0.002), [0, h / 2, 0]);
    b.add('root', 'paint', col, K.box(w + 0.002, 0.008, d + 0.002), [0, h * 0.5, 0], null, { noWear: true });
    for (var i = 0; i < 4; i++) for (var j = 0; j < 2; j++) roundUp(b, -0.03 + i * 0.02, h - 0.012, -0.011 + j * 0.022, col);
    stencil(L, kindDef(sp).short || '', 0.007, [0, h * 0.5, d / 2 + 0.0016]);
  }
  function kindC(b, L, sp) {
    if (sp.fam === 'heavy') return heavyRounds(b, sp);
    if (sp.fam === 'plasma') return plasmaKind(b, L, sp);
    var col = kindCol(sp);
    var d = kindDef(sp);
    if (sp.fam === 'shells') return carrier(b, sp, d.hullCol !== undefined ? d.hullCol : 'oxblood', col);
    clips(b, d.tipCol !== undefined ? d.tipCol : col, d.caseCol); // Laurent 2026-11-16: Frag red cases / white tips, AP black / green
  }
  // Elastic carrier strip (colour strip), four shells (colour hull), loads showing at the open ends (a crimp for regular Shells)
  function carrier(b, sp, hull, strip) {
    var R = 0.0095, HULL = 0.05;
    b.add('root', 'cloth', strip, K.box(0.012, 0.004, 0.1, 0.001), [0.006, 0.002, 0], null, { noWear: true });
    [-0.03, -0.01, 0.01, 0.03].forEach(function (z) {
      b.add('root', 'rusty', hull, K.cyl(R, HULL, 8), [0, R + 0.002, z], X);
      b.add('root', 'steel', 'brass', K.cyl(R * 1.07, 0.012, 8), [HULL / 2 + 0.002, R + 0.002, z], X);
      b.add('root', 'cloth', strip, K.box(0.012, R * 2.3, 0.004), [0.006, R + 0.002, z + R + 0.001], null, { noWear: true });
      shellLoad(b, sp, [-HULL / 2, R + 0.002, z], PI / 2, -1, R);
    });
  }
  function clips(b, col, caseCol) {
    [-0.012, 0.012].forEach(function (z, c) { // two stripper clips of five, lying side by side
      b.add('root', 'steel', 'steel', K.box(0.004, 0.003, 0.052, 0.001), [-0.014, 0.0015, z * 1.0 + c * 0.004], null);
      for (var i = 0; i < 5; i++) roundFlat(b, 0, 0.0052 + 0.003, z + c * 0.004 - 0.02 + i * 0.01, col, caseCol);
    });
  }
  // Ammo D: regular Ballistics Rounds in the AP / Frag clips, copper tips (the other ammo types use their B look)
  function ammoD(b, L, sp) {
    if (sp.fam === 'heavy') return heavyRounds(b, sp);
    if (sp.fam === 'light') return clips(b, 'copper');
    if (sp.fam === 'shells') return carrier(b, { fam: 'shells', variant: '' }, 'oxblood', (CONFIG.ammoKinds.shells[''] || {}).colour || 'od'); // Laurent 2026-11-16: like Slugs and Razor
    return ammoB(b, L, sp);
  }

  function ammoA(b, L, sp) {
    if (sp.fam === 'heavy') return heavyRounds(b, sp);
    if (sp.fam === 'shells') return shellsA(b);
    if (sp.fam === 'light') { // steel ammo can
      var w = 0.2, h = 0.1, d = 0.09;
      b.add('root', 'paint', 'od', K.box(w, h, d, 0.004), [0, h / 2, 0]);
      b.pivot('lid', 'root', [0, h, -d / 2]);
      b.add('lid', 'paint', 'od', K.box(w + 0.006, 0.016, d + 0.006, 0.003), [0, 0.004, d / 2]);
      b.add('lid', 'steel', 'steel', K.box(0.07, 0.006, 0.012, 0.002), [0, 0.016, d / 2]);
      [-0.035, 0.035].forEach(function (x) { b.add('lid', 'steel', 'steel', K.box(0.006, 0.012, 0.01), [x, 0.012, d / 2]); });
      b.add('root', 'steel', 'steel', K.box(0.03, 0.03, 0.006, 0.002), [w / 2 + 0.003, h - 0.012, 0], [0, PI / 2, 0]);
      stencil(L, famWord(sp.fam), 0.022, [0, h * 0.5, d / 2 + 0.0006]);
    } else if (sp.fam === 'fuel') { // ribbed fuel canister, standing
      var w2 = 0.14, h2 = 0.16, d2 = 0.07;
      b.add('root', 'paint', 'od', K.box(w2, h2, d2, 0.01), [0, h2 / 2, 0]);
      [-1, 1].forEach(function (k) { b.add('root', 'paint', 'od', K.box(0.13, 0.008, d2 + 0.006, 0.002), [0, h2 * 0.48, 0], [0, 0, k * 0.85]); });
      [-0.03, 0, 0.03].forEach(function (x) { b.add('root', 'steel', 'steel', K.box(0.012, 0.03, 0.014, 0.002), [x - 0.02, h2 + 0.012, 0]); });
      b.add('root', 'steel', 'steel', K.box(0.075, 0.008, 0.014, 0.002), [-0.02, h2 + 0.028, 0]);
      b.pivot('cap', 'root', [0.05, h2 + 0.008, 0]);
      b.add('cap', 'paint', 'lysSafety', K.cyl(0.013, 0.02, 8), [0, 0, 0], [PI / 2 - 0.4, 0, 0]);
      stencil(L, famWord(sp.fam), 0.02, [0, h2 * 0.3, d2 / 2 + 0.0006]);
    } else cellA(b, L, 'plasma', 'stencil', famWord(sp.fam)); // power cell with a glowing window ring, standing
  }
  // The Plasma Charge cell (ammo A): glow = the window colour, band = the stripes and marks, word = the stencil.
  // 2026-11-21 (Laurent): the Plasma Welder D's canister (WeaponKit.canister), standing; the regular one has orange stripes.
  function cellA(b, L, glow, band, word) {
    var R = 0.034, hh = 0.1;
    K.canister(b, 'root', [0, hh / 2, 0], R, hh, null, { glow: glow, band: band === 'stencil' ? 'flareOrange' : band });
    stencil(L, word, 0.009, [0, hh * 0.48, R * 1.02 + 0.0024]);
  }
  // 2026-11-21 (Plasma Charge kinds): Powered, Ionized and Quantum cells: the regular cell with the windows glowing and the stripes
  // and marks painted in the kind colour (green, orange, magenta) and the kind stencilled. The same in every ammoKind look.
  function plasmaKind(b, L, sp) { var c = kindCol(sp); cellA(b, L, c, c, kindDef(sp).short || ''); }
  function ammoB(b, L, sp) {
    if (sp.fam === 'heavy') return heavyRounds(b, sp);
    if (sp.fam === 'shells') return shellsA(b);
    if (sp.fam === 'light') { // open card box showing brass case heads
      var w = 0.15, h = 0.07, d = 0.1;
      b.add('root', 'paint', 'cardboard', K.box(w, h, d, 0.002), [0, h / 2, 0]);
      b.pivot('lid', 'root', [0, h, -d / 2]);
      b.add('lid', 'paint', 'cardboard', K.box(w, 0.003, d * 0.9), [0, d * 0.4, -d * 0.2], [-PI / 2 - 0.45, 0, 0]);
      for (var i = 0; i < 4; i++) for (var j = 0; j < 3; j++)
        b.add('root', 'steel', 'brassCase', K.cyl(0.008, 0.012, 6), [-0.045 + i * 0.03, h + 0.002, -0.028 + j * 0.028], UP);
      b.add('root', 'paint', 'od', K.box(w + 0.002, 0.02, d + 0.002), [0, h * 0.45, 0], null, { noWear: true });
      stencil(L, famWord(sp.fam), 0.016, [0, h * 0.45, d / 2 + 0.0016]);
    } else if (sp.fam === 'fuel') { // pressure bottle lying along x with a valve
      var R = 0.035, len = 0.15;
      b.add('root', 'paint', 'od', K.cyl(R, len, 10), [0, R, 0], X);
      b.add('root', 'paint', 'od', K.cyl(R, 0.02, 10, R * 0.45), [len / 2 + 0.01, R, 0], [0, -PI / 2, 0]);
      b.add('root', 'paint', 'od', K.cyl(R * 0.98, 0.012, 10, R * 0.7), [-len / 2 - 0.006, R, 0], [0, PI / 2, 0]);
      b.pivot('cap', 'root', [len / 2 + 0.03, R, 0]);
      b.add('cap', 'steel', 'brass', K.cyl(0.008, 0.024, 8), [0, 0, 0], X);
      b.add('cap', 'paint', 'lysSafety', K.cyl(0.013, 0.006, 8), [0.006, 0.016, 0], UP);
      b.add('cap', 'steel', 'brass', K.cyl(0.003, 0.016, 6), [0.006, 0.008, 0], UP);
      b.add('root', 'paint', 'stencil', K.cyl(R * 1.02, 0.03, 10), [-0.03, R, 0], X, { noWear: true });
      stencil(L, famWord(sp.fam), 0.016, [0.035, R, R * 1.0 + 0.0008]);
    } else { // flat battery brick with a glowing strip
      var w3 = 0.14, h3 = 0.045, d3 = 0.08;
      b.add('root', 'paint', 'black', K.box(w3, h3, d3, 0.005), [0, h3 / 2, 0]);
      b.add('root', 'plasma', 'plasma', K.box(w3 * 0.7, 0.004, 0.012), [0, h3 + 0.001, 0.015]);
      [-0.04, 0.04].forEach(function (x) { b.add('root', 'steel', 'steel', K.cyl(0.006, 0.01, 8), [x, h3 + 0.005, -0.022], UP); });
      b.add('root', 'paint', 'stencil', K.box(w3 + 0.002, 0.01, d3 + 0.002), [0, h3 * 0.3, 0], null, { noWear: true });
      stencil(L, famWord(sp.fam), 0.014, [-0.02, h3 + 0.0012, -0.012], FLAT);
    }
  }
  function ammoC(b, L, sp) {
    if (sp.fam === 'heavy') return heavyRounds(b, sp);
    if (sp.fam === 'shells') return shellsA(b);
    if (sp.fam === 'light') { // canvas pouch, case tops peeking out
      var w = 0.13, h = 0.085, d = 0.05;
      b.add('root', 'cloth', 'od', K.box(w, h, d, 0.008), [0, h / 2, 0]);
      for (var i = 0; i < 5; i++) b.add('root', 'steel', 'brassCase', K.cyl(0.0065, 0.016, 6), [-0.04 + i * 0.02, h + 0.004, -0.008], UP);
      b.pivot('lid', 'root', [0, h, -d / 2]);
      b.add('lid', 'cloth', 'od', K.box(w * 1.02, 0.006, d * 0.7, 0.002), [0, -d * 0.3, -0.004], [PI / 2 - 0.15, 0, 0]);
      b.add('root', 'cloth', 'black', K.box(0.02, h * 1.15, 0.004), [0, h * 0.55, -d / 2 - 0.002], null, { noWear: true });
      b.add('root', 'steel', 'steel', K.cyl(0.005, 0.004, 8), [0, h * 0.72, d / 2 + 0.002], null);
      stencil(L, famWord(sp.fam), 0.014, [0, h * 0.35, d / 2 + 0.0008]);
    } else if (sp.fam === 'fuel') { // three cartridges strapped together
      [-0.042, 0, 0.042].forEach(function (x) {
        b.add('root', 'paint', 'od', K.cyl(0.02, 0.1, 10), [x, 0.05, 0], UP);
        b.add('root', 'paint', 'lysSafety', K.cyl(0.012, 0.012, 8, 0.009), [x, 0.106, 0], UP);
      });
      [0.03, 0.07].forEach(function (y) { b.add('root', 'cloth', 'black', K.box(0.13, 0.012, 0.044, 0.004), [0, y, 0], null, { noWear: true }); });
      stencil(L, famWord(sp.fam), 0.009, [0, 0.03, 0.0236]);
    } else { // three small cells standing in a rack
      b.add('root', 'paint', 'black', K.box(0.12, 0.02, 0.05, 0.003), [0, 0.01, 0]);
      b.add('root', 'paint', 'black', K.box(0.12, 0.012, 0.004), [0, 0.06, -0.02]);
      [-0.035, 0, 0.035].forEach(function (x) {
        b.add('root', 'paint', 'black', K.cyl(0.015, 0.08, 10), [x, 0.06, 0], UP);
        b.add('root', 'plasma', 'plasma', K.cyl(0.0156, 0.024, 10), [x, 0.07, 0], UP);
        b.add('root', 'steel', 'steel', K.cyl(0.006, 0.008, 6), [x, 0.104, 0], UP);
      });
      stencil(L, famWord(sp.fam), 0.012, [0, 0.01, 0.0256]);
    }
  }

  // ================= KEYS (military look) =================
  function keyText(sp) { return sp.unique ? sp.unique : 'LEVEL ' + sp.level; }
  function keyHex(sp) { return rarityHex(sp.unique ? 'unique' : ['uncommon', 'rare', 'epic'][sp.level - 1]); }
  function keyA(b, L, sp) { // keycard lying flat
    var w = 0.086, t = 0.0025, d = 0.054;
    b.add('root', 'plastic', 'black', K.box(w, t, d, 0.0008), [0, t / 2, 0]);
    b.add('root', 'plastic', keyHex(sp), K.box(w + 0.0004, t + 0.0004, 0.012), [0, t / 2, -d * 0.3]);
    b.add('root', 'steel', 'brass', K.box(0.012, t + 0.0006, 0.01), [-w * 0.3, t / 2, d * 0.12]);
    L.push(label(keyText(sp), sp.unique ? 0.009 : 0.011, [w * 0.12, t + 0.0005, d * 0.18], FLAT, 'stencil', null));
  }
  function keyB(b, L, sp) { // heavy key on a ring with a painted tag, lying flat
    var y = 0.003, teeth = sp.unique ? 4 : sp.level;
    b.add('root', 'steel', 'steel', new THREE.TorusGeometry(0.012, 0.0035, 5, 12).toNonIndexed(), [-0.03, y, 0], [PI / 2, 0, 0]);
    b.add('root', 'steel', 'steel', K.box(0.05, 0.005, 0.007, 0.001), [0.005, y, 0]);
    for (var i = 0; i < teeth; i++) b.add('root', 'steel', 'steel', K.box(0.006, 0.005, sp.unique ? 0.004 + (i % 2) * 0.004 : 0.006), [0.026 - i * 0.009, y, 0.006], null);
    b.add('root', 'steel', 'steel', new THREE.TorusGeometry(0.008, 0.0012, 4, 10).toNonIndexed(), [-0.046, 0.0015, -0.006], [PI / 2, 0, 0]);
    var tw = sp.unique ? 0.055 : 0.04;
    b.add('root', 'paint', keyHex(sp), K.box(tw, 0.0025, 0.022, 0.001), [-0.06 - tw / 2, 0.00125, -0.016], [0, 0.25, 0]);
    var lb = label(keyText(sp), sp.unique ? 0.008 : 0.009, [-0.06 - tw / 2, 0.0031, -0.016], [-PI / 2, 0, 0.25], 'black', null);
    L.push(lb);
  }
  function keyC(b, L, sp) { // rugged plug-in fob
    var w = 0.05, h = 0.016, d = 0.026, n = sp.unique ? 1 : sp.level;
    b.add('root', 'polymer', 'black', K.box(w, h, d, 0.004), [0, h / 2, 0]);
    b.add('root', 'paint', 'od', K.box(w * 0.6, h + 0.002, d + 0.002, 0.002), [0.004, h / 2, 0], null, { noWear: true });
    b.add('root', 'steel', 'steel', K.box(0.016, 0.005, 0.012, 0.001), [-w / 2 - 0.008, h / 2, 0]);
    b.add('root', 'steel', 'steel', new THREE.TorusGeometry(0.006, 0.0015, 4, 8).toNonIndexed(), [w / 2 + 0.004, h / 2, 0], [PI / 2, 0, 0]);
    for (var i = 0; i < n; i++) b.add('root', 'plasma', keyHex(sp), K.box(0.004, 0.002, 0.004), [w * 0.32 - i * 0.008, h + 0.001, d * 0.25], null);
    L.push(label(sp.unique ? sp.unique : 'L' + sp.level, 0.0065, [0.004, h + 0.0022, -d * 0.12], FLAT, 'stencil', null));
  }

  // ================= UPGRADE ITEMS (Round 54 batch 2) =================
  // spec { kind: 'loot', cat: 'upgrade', item: id } (ids from CONFIG.loot.items.upgrade). Sizes follow the grid (a cell is 22 cm):
  // Bolts, Batteries, Wires 1x1; Metal Plates 2x2; Pipe 3x1 (long side along x).
  // A bolt lying on the floor along the yaw angle a (0 = along +z), or standing head up (stand: true)
  function bolt(b, kind, col, pos, a, sc, stand) {
    var r = 0.0045 * sc, len = 0.034 * sc, hr = 0.0085 * sc, hl = 0.006 * sc;
    if (stand) { // head only: the shank is hidden in the tin or case
      b.add('root', kind, col, K.cyl(hr, hl, 6), [pos[0], pos[1] + hl / 2, pos[2]], UP);
      return;
    }
    // Head and shank share one axis at the head's half-height; the hex is turned (PI / 6 about its axis) so a flat lies on the floor
    var dx = Math.sin(a), dz = Math.cos(a), y = pos[1] + boltAxis(sc);
    b.add('root', kind, col, K.cyl(hr, hl, 6), [pos[0] - dx * len / 2, y, pos[2] - dz * len / 2], [0, a, PI / 6]);
    b.add('root', kind, col, K.cyl(r, len, sc > 1.5 ? 8 : 6), [pos[0] + dx * hl / 2, y, pos[2] + dz * hl / 2], [0, a, 0]); // a single big bolt gets a rounder shank
  }
  function boltAxis(sc) { return 0.0085 * sc * Math.cos(PI / 6); } // height of a lying bolt's axis: half the head across its flats
  function nut(b, kind, col, pos, sc) { b.add('root', kind, col, K.cyl(0.0085 * sc, 0.006 * sc, 6, 0.0085 * sc), [pos[0], 0.003 * sc, pos[2]], UP); }
  // A cell (battery) lying along x (or standing: up), brass + tip
  function cell(b, body, col, pos, up, r, len) {
    r = r || 0.016; len = len || 0.058;
    b.add('root', body, col, K.cyl(r, len, 8), up ? [pos[0], len / 2, pos[2]] : [pos[0], r, pos[2]], up ? UP : X);
    b.add('root', 'steel', 'brass', K.cyl(r * 0.35, 0.005, 6), up ? [pos[0], len + 0.0025, pos[2]] : [pos[0] + len / 2 + 0.0025, r, pos[2]], up ? UP : X);
    return r;
  }
  function torus(R, r, rad, tub) { return new THREE.TorusGeometry(R, r, rad || 5, tub || 14).toNonIndexed(); }

  // ================= UPGRADE ITEMS, high tier (Round 54 batch 3) =================
  // Small Electric Panel 1x1 and Holoscreen Chip 1x1, Toolbox 2x1, Holographic Screen and Motherboard 2x2 (a cell is 22 cm).
  // Glowing parts (holo screens, status lights, the chip core) use the emissive 'plasma' kind in the Plasma colour.
  var HIGH = ['electricPanel', 'toolbox', 'holoScreen', 'holoChip', 'motherboard'];
  function cap(b, kind, col, x, z, y0, r, h) { b.add('root', kind, col, K.cyl(r, h, 6), [x, y0 + h / 2, z], UP); } // a capacitor standing on a board
  function highA(b, L, it) { // Issue stock: olive drab, black fittings, stencilled
    if (it === 'electricPanel') { // breaker panel lying face up: four toggles, a terminal strip, a cable gland
      var w = 0.16, h = 0.04, d = 0.12;
      b.add('root', 'paint', 'od', K.box(w, h, d, 0.004), [0, h / 2, 0]);
      b.add('root', 'paint', 'black', K.box(w * 0.8, 0.004, 0.035), [0, h + 0.002, -0.015]);
      for (var i = 0; i < 4; i++) b.add('root', 'polymer', 'black', K.box(0.012, 0.012, 0.018, 0.002), [-0.045 + i * 0.03, h + 0.008, -0.015], [i === 2 ? -0.4 : 0.4, 0, 0]);
      for (i = 0; i < 5; i++) b.add('root', 'steel', 'brass', K.cyl(0.003, 0.004, 6), [-0.05 + i * 0.025, h + 0.002, 0.03], UP);
      b.add('root', 'steel', 'steel', K.cyl(0.009, 0.02, 8), [w / 2 + 0.008, h / 2, 0.02], X);
      stencil(L, 'PANEL', 0.012, [0, h * 0.5, d / 2 + 0.0006]);
    } else if (it === 'toolbox') { // steel toolbox with a carry handle and two latches
      var tw = 0.4, th = 0.14, td = 0.17;
      b.add('root', 'paint', 'od', K.box(tw, th * 0.72, td, 0.004), [0, th * 0.36, 0]);
      b.pivot('lid', 'root', [0, th * 0.72, -td / 2]);
      b.add('lid', 'paint', 'od', K.box(tw + 0.004, th * 0.28, td + 0.004, 0.006), [0, th * 0.14, td / 2]);
      b.add('lid', 'steel', 'black', K.box(0.16, 0.012, 0.016, 0.004), [0, th * 0.28 + 0.03, td / 2]);
      [-0.07, 0.07].forEach(function (x) { b.add('lid', 'steel', 'black', K.box(0.012, 0.032, 0.012), [x, th * 0.28 + 0.014, td / 2]); });
      [-0.13, 0.13].forEach(function (x) { b.add('root', 'steel', 'steel', K.box(0.024, 0.03, 0.006, 0.002), [x, th * 0.72, td / 2 + 0.004]); });
      stencil(L, 'TOOLS', 0.024, [0, th * 0.36, td / 2 + 0.0006]);
    } else if (it === 'holoScreen') { // rugged slate of a screen lying face up, a glowing emitter bar, corner bumpers
      var sw = 0.38, sh = 0.025, sd = 0.3;
      b.add('root', 'paint', 'od', K.box(sw, sh, sd, 0.006), [0, sh / 2, 0]);
      b.add('root', 'plastic', 'black', K.box(sw * 0.86, 0.003, sd * 0.78), [0, sh + 0.0015, 0.01]);
      b.add('root', 'plasma', 'plasma', K.box(sw * 0.82, 0.002, sd * 0.72), [0, sh + 0.0032, 0.01]);
      b.add('root', 'plasma', 'plasma', K.box(sw * 0.6, 0.006, 0.008), [0, sh + 0.002, -sd / 2 + 0.014]);
      [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(function (q) { b.add('root', 'polymer', 'black', K.box(0.04, sh + 0.008, 0.04, 0.006), [q[0] * (sw / 2 - 0.012), (sh + 0.008) / 2, q[1] * (sd / 2 - 0.012)]); });
      stencil(L, 'HOLO', 0.014, [0, sh * 0.5, sd / 2 + 0.0006]);
    } else if (it === 'holoChip') { // chip in a small olive anti-static case, lid open
      var cw = 0.08, ch = 0.016, cd = 0.06;
      b.add('root', 'plastic', 'od', K.box(cw, ch, cd, 0.003), [0, ch / 2, 0]);
      b.pivot('lid', 'root', [0, ch, -cd / 2]);
      b.add('lid', 'plastic', 'od', K.box(cw, 0.004, cd), [0, cd * 0.45, -0.004], [-PI / 2 - 0.3, 0, 0]);
      b.add('root', 'plastic', 'black', K.box(0.04, 0.005, 0.03), [0, ch + 0.0025, 0.004]);
      b.add('root', 'plasma', 'plasma', K.box(0.014, 0.0015, 0.014), [0, ch + 0.0055, 0.004]);
      [-1, 1].forEach(function (sz) { b.add('root', 'steel', 'brass', K.box(0.034, 0.002, 0.004), [0, ch + 0.002, 0.004 + sz * 0.017]); });
      stencil(L, 'CHIP', 0.008, [0, ch * 0.5, cd / 2 + 0.0006]);
    } else { // motherboard lying flat: olive board, black chips, a finned heatsink, brass slots
      var mw = 0.32, mt = 0.004, md = 0.26;
      b.add('root', 'paint', 'od', K.box(mw, mt, md), [0, mt / 2, 0]);
      b.add('root', 'steel', 'steel', K.box(0.08, 0.01, 0.08), [-0.06, mt + 0.005, -0.03]);
      for (var f = 0; f < 5; f++) b.add('root', 'steel', 'steel', K.box(0.08, 0.022, 0.004), [-0.06, mt + 0.02, -0.062 + f * 0.016]);
      [[0.06, -0.06], [0.1, 0.0], [0.04, 0.05]].forEach(function (c) { b.add('root', 'plastic', 'black', K.box(0.04, 0.006, 0.04), [c[0], mt + 0.003, c[1]]); });
      [0.08, 0.1].forEach(function (z) { b.add('root', 'steel', 'brass', K.box(0.2, 0.008, 0.008), [0.02, mt + 0.004, z]); });
      [[-0.13, 0.08], [-0.12, 0.1], [-0.13, 0.11]].forEach(function (c) { cap(b, 'steel', 'black', c[0], c[1], mt, 0.006, 0.018); });
      L.push(label('PRIME', 0.012, [0.09, mt + 0.0008, -0.1], FLAT, 'stencil', null));
    }
  }
  function highB(b, L, it) { // Salvaged: torn out of the ship, rusty, scorched, cut wires
    if (it === 'electricPanel') { // breaker panel ripped off a wall: bent cover, one toggle gone, cut wires hanging out
      var w = 0.16, h = 0.04, d = 0.12;
      b.add('root', 'rusty', 'scrap', K.box(w, h, d, 0.002), [0, h / 2, 0]);
      b.add('root', 'mangled', 'scrap', K.box(w * 0.9, 0.003, d * 0.6), [-0.005, h + 0.012, -0.012], [0.25, 0.05, 0.06]); // the bent-up cover
      for (var i = 0; i < 4; i++) if (i !== 1) b.add('root', 'polymer', 'black', K.box(0.012, 0.012, 0.018, 0.002), [-0.045 + i * 0.03, h + 0.006, 0.025], [0.4, 0, 0]);
      [['cableRed', 0.4], ['cableBlue', 0.9], ['black', 1.4]].forEach(function (c, k) {
        b.add('root', 'plastic', c[0], K.cyl(0.0035, 0.06, 6), [w / 2 + 0.025, 0.006, -0.03 + k * 0.025], [0, PI / 2 + (k - 1) * 0.35, 0]);
        b.add('root', 'steel', 'copper', K.cyl(0.002, 0.01, 5), [w / 2 + 0.058, 0.006, -0.03 + k * 0.025 + (k - 1) * 0.012], [0, PI / 2 + (k - 1) * 0.35, 0]);
      });
    } else if (it === 'toolbox') { // old red toolbox: dented lid ajar, one latch gone, a wrench sticking out
      var tw = 0.4, th = 0.14, td = 0.17;
      b.add('root', 'rusty', 'axeRed', K.box(tw, th * 0.72, td, 0.003), [0, th * 0.36, 0]);
      b.pivot('lid', 'root', [0, th * 0.72, -td / 2]);
      b.add('lid', 'rusty', 'axeRed', K.box(tw + 0.004, th * 0.28, td + 0.004, 0.005), [0, th * 0.14 + 0.008, td / 2], [-0.12, 0, 0.02]);
      b.add('lid', 'steel', 'steel', K.box(0.16, 0.012, 0.016, 0.004), [0, th * 0.28 + 0.035, td / 2 + 0.01], [-0.12, 0, 0]);
      b.add('root', 'steel', 'steel', K.box(0.024, 0.03, 0.006, 0.002), [-0.13, th * 0.72, td / 2 + 0.004]);
      b.add('root', 'steel', 'steel', K.box(0.14, 0.006, 0.016), [0.1, th * 0.72 + 0.012, td / 2 - 0.02], [0, 0.3, 0.25]); // wrench handle
      b.add('root', 'steel', 'steel', K.box(0.03, 0.008, 0.03), [0.165, th * 0.72 + 0.03, td / 2 - 0.04], [0, 0.3, 0.25]); // wrench jaw
      b.add('root', 'cloth', 'shivTape', K.box(0.06, th * 0.5, td + 0.006), [-0.06, th * 0.3, 0], null, { noWear: true });
    } else if (it === 'holoScreen') { // cracked screen pulled from a console: two halves, one still glowing, cut cable
      var sw = 0.38, sh = 0.022, sd = 0.3;
      b.add('root', 'scorch', 'soot', K.box(sw * 0.55, sh, sd, 0.003), [-sw * 0.22, sh / 2, 0]);
      b.add('root', 'scorch', 'soot', K.box(sw * 0.43, sh, sd * 0.95, 0.003), [sw * 0.29, sh / 2 + 0.01, 0.006], [0.02, -0.06, 0.12]);
      b.add('root', 'plasma', 'plasma', K.box(sw * 0.46, 0.002, sd * 0.78), [-sw * 0.22, sh + 0.0012, 0.01]);
      b.add('root', 'plastic', 'black', K.box(sw * 0.36, 0.002, sd * 0.74), [sw * 0.29, sh + 0.012, 0.016], [0.02, -0.06, 0.12]);
      b.add('root', 'plastic', 'black', K.cyl(0.005, 0.12, 6), [-sw / 2 - 0.05, 0.006, -0.08], [0, PI / 2 - 0.4, 0]);
      b.add('root', 'steel', 'copper', K.cyl(0.003, 0.012, 5), [-sw / 2 - 0.105, 0.006, -0.105], [0, PI / 2 - 0.4, 0]);
    } else if (it === 'holoChip') { // chip pried out of a board: a jagged scrap of board, bent pins, the core still glowing
      b.add('root', 'mangled', 'od', K.box(0.075, 0.004, 0.055, 0.001), [0, 0.002, 0], [0, 0.2, 0]);
      b.add('root', 'plastic', 'black', K.box(0.04, 0.006, 0.03), [0.004, 0.007, 0.002], [0, 0.2, 0.05]);
      b.add('root', 'plasma', 'plasma', K.box(0.013, 0.0015, 0.013), [0.004, 0.0108, 0.002], [0, 0.2, 0.05]);
      for (var i = 0; i < 4; i++) b.add('root', 'steel', 'brass', K.box(0.002, 0.002, 0.01), [-0.012 + i * 0.008, 0.006, 0.022 + (i % 2) * 0.003], [0.5 * (i % 2 ? 1 : -1), 0.2, 0]);
    } else { // scorched motherboard: burnt corner, chips missing, swollen capacitors
      var mw = 0.32, mt = 0.004, md = 0.26;
      b.add('root', 'paint', 'od', K.box(mw * 0.78, mt, md), [-mw * 0.11, mt / 2, 0]);
      b.add('root', 'scorch', 'soot', K.box(mw * 0.24, mt, md * 0.7), [mw * 0.38, mt / 2, -md * 0.15]); // burnt corner, the rest broken off
      b.add('root', 'scorch', 'soot', K.box(0.08, 0.01, 0.08), [-0.06, mt + 0.005, -0.03]);
      for (var f = 0; f < 4; f++) b.add('root', 'rusty', 'scrap', K.box(0.08, 0.018, 0.004), [-0.06, mt + 0.018, -0.062 + f * 0.02], [0, 0, f === 2 ? 0.3 : 0]);
      b.add('root', 'plastic', 'black', K.box(0.04, 0.006, 0.04), [0.06, mt + 0.003, 0.05]);
      b.add('root', 'paint', 'black', K.box(0.04, 0.0012, 0.04), [0.08, mt + 0.0006, -0.04], null, { noWear: true }); // where a chip was
      [[-0.13, 0.08], [-0.11, 0.1], [-0.13, 0.11], [0.0, 0.1]].forEach(function (c) { cap(b, 'rusty', 'scrap', c[0], c[1], mt, 0.0065, 0.02); });
      b.add('root', 'steel', 'brass', K.box(0.16, 0.008, 0.008), [-0.02, mt + 0.004, 0.08]);
    }
  }
  function highC(b, L, it) { // LysCo kit: slate and safety orange, the wordmark, a glowing status light
    if (it === 'electricPanel') { // LysCo control module: orange toggles, a glowing status strip
      var w = 0.16, h = 0.035, d = 0.12;
      b.add('root', 'plastic', 'lysBody', K.box(w, h, d, 0.006), [0, h / 2, 0]);
      for (var i = 0; i < 4; i++) b.add('root', 'plastic', 'lysSafety', K.box(0.012, 0.01, 0.016, 0.003), [-0.045 + i * 0.03, h + 0.005, 0.015], [0.4, 0, 0]);
      b.add('root', 'plasma', 'plasma', K.box(0.1, 0.002, 0.008), [0, h + 0.001, -0.03]);
      b.add('root', 'steel', 'steel', K.box(0.02, 0.014, 0.03, 0.003), [w / 2 + 0.008, h / 2, 0]);
      LysKit.mark(b, 'root', 'up', h, 0.045, 0, 0.01, 0);
    } else if (it === 'toolbox') { // LysCo hard case: rounded slate shell, orange latches and handle, the wordmark
      var tw = 0.4, th = 0.13, td = 0.17;
      b.add('root', 'plastic', 'lysBody', K.box(tw, th * 0.6, td, 0.012), [0, th * 0.3, 0]);
      b.pivot('lid', 'root', [0, th * 0.6, -td / 2]);
      b.add('lid', 'plastic', 'lysBody', K.box(tw, th * 0.4, td, 0.012), [0, th * 0.2, td / 2]);
      b.add('lid', 'plastic', 'lysSafety', K.box(0.15, 0.014, 0.02, 0.006), [0, th * 0.4 + 0.022, td / 2]);
      [-0.06, 0.06].forEach(function (x) { b.add('lid', 'plastic', 'lysSafety', K.box(0.014, 0.026, 0.014), [x, th * 0.4 + 0.01, td / 2]); });
      [-0.12, 0.12].forEach(function (x) { b.add('root', 'plastic', 'lysSafety', K.box(0.034, 0.03, 0.01, 0.003), [x, th * 0.6, td / 2 + 0.004]); });
      LysKit.mark(b, 'root', 1, tw / 2, th * 0.3, 0, 0.022, 0);
    } else if (it === 'holoScreen') { // LysCo holo display: a slim slate base with an orange emitter, the screen floating as light above it
      var sw = 0.38, sh = 0.016, sd = 0.3;
      b.add('root', 'plastic', 'lysBody', K.box(sw, sh, sd, 0.008), [0, sh / 2, 0]);
      b.add('root', 'plastic', 'lysSafety', K.box(sw * 0.7, 0.006, 0.014, 0.002), [0, sh + 0.003, -sd / 2 + 0.02]);
      b.add('root', 'plasma', 'plasma', K.box(sw * 0.84, 0.0015, sd * 0.76), [0, sh + 0.012, 0.012]);
      b.add('root', 'plasma', 'plasma', K.box(sw * 0.7, 0.003, 0.004), [0, sh + 0.0045, -sd / 2 + 0.02]);
      LysKit.mark(b, 'root', 1, sw / 2, sh / 2, 0, 0.009, 0);
    } else if (it === 'holoChip') { // LysCo chip carrier: slate tray, orange pull tab, the core glowing through a window
      b.add('root', 'plastic', 'lysBody', K.box(0.07, 0.01, 0.05, 0.003), [0, 0.005, 0]);
      b.add('root', 'plastic', 'lysSafety', K.box(0.018, 0.004, 0.02, 0.002), [0.044, 0.004, 0]);
      b.add('root', 'plasma', 'plasma', K.box(0.022, 0.002, 0.022), [-0.004, 0.0105, 0]);
      b.add('root', 'glass', 'sciWhite', K.box(0.03, 0.004, 0.03, 0.001), [-0.004, 0.012, 0]);
      LysKit.mark(b, 'root', 'up', 0.01, -0.019, 0, 0.006, 0);
    } else { // LysCo motherboard: slate board, orange connectors, glowing traces, wordmark
      var mw = 0.32, mt = 0.005, md = 0.26;
      b.add('root', 'plastic', 'sciDark', K.box(mw, mt, md), [0, mt / 2, 0]);
      b.add('root', 'plastic', 'lysBody', K.box(0.09, 0.016, 0.09, 0.004), [-0.06, mt + 0.008, -0.03]);
      b.add('root', 'plasma', 'plasma', K.box(0.05, 0.002, 0.05), [-0.06, mt + 0.017, -0.03]);
      [[0.06, -0.07], [0.1, 0.0]].forEach(function (c) { b.add('root', 'plastic', 'black', K.box(0.04, 0.006, 0.04), [c[0], mt + 0.003, c[1]]); });
      [0.08, 0.1].forEach(function (z) { b.add('root', 'plastic', 'lysSafety', K.box(0.2, 0.009, 0.008), [0.02, mt + 0.0045, z]); });
      [-0.02, 0.0, 0.02].forEach(function (z, k) { b.add('root', 'plasma', 'plasma', K.box(0.12, 0.0012, 0.002), [0.05 + k * 0.01, mt + 0.0006, z + 0.04]); });
      LysKit.mark(b, 'root', 'up', mt, -0.1, 0, 0.012, 0);
    }
  }

  function upgradeA(b, L, sp) { // Issue stock: olive drab, stencilled
    if (HIGH.indexOf(sp.item) >= 0) return highA(b, L, sp.item); // batch 3
    var it = sp.item;
    if (it === 'bolts') { // one issue bolt: bare steel, an olive drab painted head (Laurent: found and held one at a time)
      bolt(b, 'steel', 'steel', [0, 0, 0], PI / 2, 2.2);
      b.add('root', 'paint', 'od', K.cyl(0.0085 * 2.2 * 1.02, 0.006 * 2.2 * 1.05, 6), [-0.0374, boltAxis(2.2), 0], [0, PI / 2, PI / 6]); // the painted head over the steel one
    } else if (it === 'metalPlates') { // three plates strapped together
      var pw = 0.38, pt = 0.01, pd = 0.36;
      [0, 1, 2].forEach(function (k) { b.add('root', 'steel', 'steel', K.box(pw, pt, pd, 0.002), [k * 0.006 - 0.006, pt / 2 + k * pt, (k % 2) * 0.008 - 0.004], [0, k * 0.03 - 0.03, 0]); });
      [-0.11, 0.11].forEach(function (x) {
        b.add('root', 'cloth', 'od', K.box(0.03, 0.004, pd + 0.012), [x, pt * 3 + 0.002, 0], null, { noWear: true });
        b.add('root', 'cloth', 'od', K.box(0.03, pt * 3 + 0.006, 0.004), [x, pt * 1.5 + 0.001, pd / 2 + 0.006], null, { noWear: true });
        b.add('root', 'cloth', 'od', K.box(0.03, pt * 3 + 0.006, 0.004), [x, pt * 1.5 + 0.001, -pd / 2 - 0.006], null, { noWear: true });
      });
      b.add('root', 'steel', 'steel', K.box(0.034, 0.008, 0.02, 0.002), [0.11, pt * 3 + 0.006, 0.05]);
      stencil(L, 'PLATE STOCK', 0.026, [-0.005, pt * 3 + 0.0008, 0.1], FLAT);
    } else if (it === 'batteries') { // one issue cell lying down: olive drab, a stencil band, black base cap (found one at a time)
      cell(b, 'paint', 'od', [0, 0, 0], false, 0.02, 0.075);
      b.add('root', 'paint', 'stencil', K.cyl(0.0202, 0.014, 8), [0.008, 0.02, 0], X, { noWear: true });
      b.add('root', 'steel', 'black', K.cyl(0.0195, 0.004, 8), [-0.0395, 0.02, 0], X);
      stencil(L, 'CELL', 0.011, [-0.016, 0.02, 0.0202]);
    } else if (it === 'wires') { // wire spool on its side
      var R = 0.055, cw = 0.07;
      [-1, 1].forEach(function (sx) { b.add('root', 'paint', 'od', K.cyl(R, 0.008, 12), [sx * cw / 2, R, 0], X); });
      b.add('root', 'winding', 'wire', K.cyl(R * 0.78, cw - 0.008, 12), [0, R, 0], X);
      b.add('root', 'steel', 'steel', K.cyl(0.012, cw + 0.012, 8), [0, R, 0], X);
      b.add('root', 'steel', 'copper', K.cyl(0.0025, 0.05, 5), [0.012, R * 1.78 - 0.002, 0.02], [0, 0.3, 0]); // the loose end
      L.push(label('WIRE', 0.014, [cw / 2 + 0.0045, R, 0], [0, PI / 2, 0], 'stencil', null));
    } else { // pipe with threaded caps
      var pr = 0.024, pl = 0.56;
      b.add('root', 'steel', 'steel', K.cyl(pr, pl, 10), [0, pr * 1.15, 0], X);
      [-1, 1].forEach(function (sx) {
        b.add('root', 'paint', 'od', K.cyl(pr * 1.15, 0.03, 10), [sx * (pl / 2 + 0.01), pr * 1.15, 0], X);
        b.add('root', 'paint', 'od', K.cyl(pr * 0.9, 0.006, 10), [sx * (pl / 2 + 0.028), pr * 1.15, 0], X);
      });
      b.add('root', 'paint', 'stencil', K.cyl(pr * 1.02, 0.05, 10), [-0.12, pr * 1.15, 0], X, { noWear: true });
      stencil(L, 'PIPE', 0.016, [0.05, pr * 1.15, pr * 1.0 + 0.0008]);
    }
  }
  function upgradeB(b, L, sp) { // Salvaged: rusty, loose, torn out of the ship
    if (HIGH.indexOf(sp.item) >= 0) return highB(b, L, sp.item); // batch 3
    var it = sp.item;
    if (it === 'bolts') { // one rusty bolt with its nut still on, slightly bent
      var ba = PI / 2 + 0.06, nt = 0.02; // the nut sits nt along the bolt's axis from its middle
      bolt(b, 'rusty', 'scrap', [0, 0, 0], ba, 2.2);
      b.add('root', 'rusty', 'scrap', K.cyl(0.0085 * 2.2 * 0.95, 0.012, 6), [Math.sin(ba) * nt, boltAxis(2.2), Math.cos(ba) * nt], [0, ba, PI / 6]);
    } else if (it === 'metalPlates') { // two bent plates, one leaning on the other, rivet holes along the edges
      var pw = 0.36, pt = 0.008, pd = 0.34;
      var SG = SCRAP_GREYS; // 2026-11-17 (Laurent): the Scrap Armour's greys and finishes (was scrap grey and an olive plate)
      b.add('root', 'rusty', SG.plate1, K.box(pw * 0.62, pt, pd, 0.001), [-pw * 0.19, pt / 2, 0]);
      b.add('root', 'mangled', SG.strip, K.box(pw * 0.4, pt, pd, 0.001), [pw * 0.29, pt / 2 + 0.018, 0], [0, 0, 0.2]); // the bent-up end
      b.add('root', 'paint', SG.plate2, K.box(0.3, pt, 0.28, 0.001), [-0.02, 0.03, 0.01], [0.06, 0.4, -0.1]);
      for (var i = 0; i < 6; i++) b.add('root', 'paint', SG.side1, K.cyl(0.006, 0.0016, 6), [-0.15 + i * 0.03, pt + 0.0008, pd / 2 - 0.018], UP, { noWear: true });
      for (i = 0; i < 4; i++) b.add('root', 'steel', SG.bolt, K.cyl(0.006, 0.004, 6), [-0.15 + i * 0.03, pt + 0.002, -pd / 2 + 0.018], UP);
    } else if (it === 'batteries') { // one salvaged cell lying down: rusty, a tape wrap, a scorched base (found one at a time)
      // 2026-11-17 (Laurent): slimmer and neon teal, so it reads apart from the Bolts in the grid (was r 0.02, rusty grey, a tape wrap)
      cell(b, 'paint', 'battTeal', [0, 0, 0], false, 0.012, 0.08);
      b.add('root', 'plasma', 'battTeal', K.cyl(0.0126, 0.008, 8), [0.012, 0.012, 0], X, { noWear: true }); // a glowing charge band
      b.add('root', 'scorch', 'soot', K.cyl(0.0122, 0.006, 8), [-0.041, 0.012, 0], X);
    } else if (it === 'wires') { // a tangle of cut cable, bare copper ends
      [[0.045, 0.006, 'cableRed', 0, 0, 0], [0.038, 0.005, 'cableBlue', 0.01, 0.012, 0.25], [0.05, 0.005, 'black', -0.006, 0.006, -0.3]].forEach(function (c) {
        b.add('root', 'plastic', c[2], torus(c[0], c[1], 4, 11), [c[3], c[1] + c[4] * 0.6, c[4] - 0.006], [PI / 2 + c[5], c[5] * 0.6, 0]);
      });
      [[0.05, 0.01, 0.4], [-0.052, -0.012, 2.7], [0.02, 0.05, 1.3]].forEach(function (e) {
        b.add('root', 'plastic', 'black', K.cyl(0.005, 0.025, 6), [e[0], 0.006, e[1]], [0, e[2], 0]);
        b.add('root', 'steel', 'copper', K.cyl(0.0025, 0.012, 5), [e[0] + Math.sin(e[2]) * 0.018, 0.006, e[1] + Math.cos(e[2]) * 0.018], [0, e[2], 0]);
      });
    } else { // rusty pipe: a bolted flange at one end, a broken end at the other
      var pr = 0.025, pl = 0.56;
      b.add('root', 'rusty', 'scrap', K.cyl(pr, pl, 10), [0, 0.048, 0], X);
      b.add('root', 'rusty', 'scrap', K.cyl(0.048, 0.012, 10), [-pl / 2, 0.048, 0], X);
      for (var k = 0; k < 6; k++) { var a = k * PI / 3; b.add('root', 'steel', 'steel', K.cyl(0.005, 0.02, 6), [-pl / 2, 0.048 + Math.sin(a) * 0.036, Math.cos(a) * 0.036], X); }
      b.add('root', 'mangled', 'scrap', K.cyl(pr * 1.02, 0.03, 10, pr * 0.7), [pl / 2 + 0.01, 0.045, 0.004], [0.3, -PI / 2 + 0.2, 0]); // the torn end
      b.add('root', 'cloth', 'shivRag', K.cyl(pr * 1.12, 0.04, 9), [0.1, 0.048, 0], [0.2, PI / 2, 0], { noWear: true });
    }
  }
  function upgradeC(b, L, sp) { // LysCo kit: slate and safety orange, wordmark
    if (HIGH.indexOf(sp.item) >= 0) return highC(b, L, sp.item); // batch 3
    var it = sp.item;
    if (it === 'bolts') { // one LysCo bolt: slate, a safety-orange flange under the head
      bolt(b, 'paint', 'lysBody', [0, 0, 0], PI / 2, 2.2);
      b.add('root', 'paint', 'lysSafety', K.cyl(0.0085 * 2.2 * 0.87, 0.003, 10), [-0.0374 + 0.0066 + 0.0015, boltAxis(2.2), 0], [0, PI / 2, 0], { noWear: true });
    } else if (it === 'metalPlates') { // two composite panels with orange edge trim
      var pw = 0.38, pt = 0.014, pd = 0.36;
      [0, 1].forEach(function (k) {
        var y = pt / 2 + k * (pt + 0.001), r = k ? 0.06 : 0;
        b.add('root', 'paint', 'lysBody', K.box(pw, pt, pd, 0.003), [k * 0.01, y, -k * 0.008], [0, r, 0]);
        b.add('root', 'paint', 'lysSafety', K.box(pw + 0.004, pt * 0.5, 0.02), [k * 0.01, y, -k * 0.008 + pd / 2 - 0.01], [0, r, 0], { noWear: true });
      });
      LysKit.mark(b, 'root', 'up', pt * 2 + 0.002, -0.03, 0, 0.03, 0.06);
      [[-0.16, -0.15], [0.16, -0.15], [-0.16, 0.12], [0.16, 0.12]].forEach(function (p) { b.add('root', 'steel', 'steel', K.cyl(0.006, 0.003, 6), [p[0] + 0.01, pt * 2 + 0.003, p[1]], UP); });
    } else if (it === 'batteries') { // one LysCo cell lying down (found one at a time)
      // 2026-11-22 (Laurent): LysCo's logo and branding. Slim like look B, slate LysCo paint, a safety-orange base band with a
      // black rubber end cap, a flat label strip carrying the two-tone logo, a steel shoulder and brass tip, and B's glowing teal
      // charge band kept so it still reads apart from the Bolts [CLAUDE: the layout]
      var br = 0.013, bl = 0.078, by = br;
      b.add('root', 'paint', 'lysBody', K.cyl(br, bl, 12), [0, by, 0], X);
      b.add('root', 'paint', 'lysSafety', K.cyl(br * 1.02, 0.016, 12), [-bl / 2 + 0.012, by, 0], X, { noWear: true });      // base band
      b.add('root', 'polymer', 'black', K.cyl(br * 1.03, 0.004, 12), [-bl / 2 + 0.002, by, 0], X);                           // rubber end cap
      b.add('root', 'paint', 'lysWhite', K.cyl(br * 1.021, 0.0015, 12), [-bl / 2 + 0.021, by, 0], X, { noWear: true });    // a thin white pinstripe
      b.add('root', 'plasma', 'battTeal', K.cyl(br * 1.02, 0.006, 12), [bl / 2 - 0.011, by, 0], X, { noWear: true });     // glowing charge band
      b.add('root', 'steel', 'steel', K.cyl(br * 0.8, 0.005, 10), [bl / 2 + 0.0025, by, 0], X);                             // shoulder
      b.add('root', 'steel', 'brass', K.cyl(br * 0.35, 0.004, 8), [bl / 2 + 0.007, by, 0], X);                              // + tip
      b.add('root', 'paint', 'lysBody', K.box(0.042, 0.002, 0.0135, 0.0005), [0.003, by * 2 - 0.0004, 0], null, { noWear: true }); // flat label strip
      var lh = 0.011;
      b.add('root', 'decal:lysco', 'lysWhite', K.decal(lh * K.lyscoAspect, lh), [0.003, by * 2 + 0.0012, 0], [-PI / 2, 0, 0], { noWear: true });
    } else if (it === 'wires') { // orange cable reel round a slate hub, plug on the end
      var R = 0.05;
      b.add('root', 'plastic', 'lysBody', K.cyl(0.024, 0.05, 8), [0, 0.025, 0], UP);
      [0.0105, 0.0215, 0.0325].forEach(function (y, i) { b.add('root', 'plastic', 'lysSafety', torus(R - (i % 2) * 0.004, 0.0055, 4, 10), [0, y, 0], [PI / 2, 0, 0]); });
      b.add('root', 'plastic', 'lysBody', K.cyl(R + 0.01, 0.005, 10), [0, 0.0025, 0], UP);
      b.add('root', 'plastic', 'lysSafety', K.cyl(0.0055, 0.04, 6), [R + 0.004, 0.006, 0.02], [0, 0, 0]);
      b.add('root', 'plastic', 'black', K.box(0.016, 0.014, 0.024, 0.003), [R + 0.004, 0.008, 0.05]);
      [-0.004, 0.004].forEach(function (x) { b.add('root', 'steel', 'brass', K.box(0.002, 0.006, 0.01), [R + 0.004 + x, 0.008, 0.066]); });
      LysKit.mark(b, 'root', 'up', 0.05, 0, 0, 0.009, 0);
    } else { // slate conduit with orange-banded couplers
      var pr = 0.022, pl = 0.54;
      b.add('root', 'paint', 'lysBody', K.cyl(pr, pl, 10), [0, pr * 1.3, 0], X);
      [-1, 1].forEach(function (sx) {
        b.add('root', 'steel', 'steel', K.cyl(pr * 1.3, 0.04, 8), [sx * (pl / 2 + 0.012), pr * 1.3, 0], X);
        b.add('root', 'paint', 'lysSafety', K.cyl(pr * 1.06, 0.03, 10), [sx * (pl / 2 - 0.03), pr * 1.3, 0], X, { noWear: true });
      });
      LysKit.mark(b, 'root', 'up', pr * 2.3, 0, 0, 0.012, 0);
    }
  }

  // ================= BIO ITEMS (Round 54 batch 4) =================
  // Made of the Astropod's own Dust chitin materials (AstropodSkin.mats('A', size)) so they match the creature: carapace
  // plates, pale under-shell, flesh, mandible. These meshes go in L (added after the build), like labels.
  // Sizes: Mandible 2x1 (34 cm hook), Chitin Piece 1x1 (14 cm plate), Chitin Chunk 2x2, Astropod Flesh 2x1, Astropod Organ 2x1, Brood Gland 2x2.
  var podMatCache = {};
  function podMat(part, size) {
    var k = part + size;
    if (!podMatCache[k]) podMatCache[k] = typeof AstropodSkin !== 'undefined' ? AstropodSkin.mats('A', size)[part] : new THREE.MeshPhongMaterial({ color: 0x8a6a4a, flatShading: true });
    return podMatCache[k];
  }
  function mesh(L, geo, mat, pos, rot, scl) {
    var m = new THREE.Mesh(geo, mat); m.position.fromArray(pos || [0, 0, 0]);
    if (rot) m.rotation.set(rot[0], rot[1], rot[2]); if (scl) m.scale.fromArray(scl);
    m.name = 'bio'; L.push(m); return m;
  }
  function hash(x, y, z, seed) { var h = Math.sin(x * 12.9898 + y * 78.233 + z * 37.719 + seed * 4.1) * 43758.5453; return h - Math.floor(h); }
  // A lumpy blob: an icosahedron pushed in and out (same amount on shared corners), radii rx, ry, rz, resting on the floor
  function blob(rx, ry, rz, detail, rough, seed) {
    var g = new THREE.IcosahedronGeometry(1, detail), p = g.attributes.position;
    for (var i = 0; i < p.count; i++) {
      var x = p.getX(i), y = p.getY(i), z = p.getZ(i), k = 1 + rough * (hash(+x.toFixed(3), +y.toFixed(3), +z.toFixed(3), seed) - 0.5);
      p.setXYZ(i, x * rx * k, Math.max(-ry * 0.75, y * ry * k), z * rz * k); // the underside flattens on the floor
    }
    g.translate(0, ry * 0.75, 0); g.computeVertexNormals();
    return g;
  }
  // ---- Soft parts (Bio loop 1, Laurent 2026-11-12: "the flesh parts are not right") ----
  // Smooth value noise in 3D (trilinear over a hashed lattice), about -0.5..0.5
  function vnoise(x, y, z, seed) {
    var xi = Math.floor(x), yi = Math.floor(y), zi = Math.floor(z), xf = x - xi, yf = y - yi, zf = z - zi;
    function s3(t) { return t * t * (3 - 2 * t); }
    var u = s3(xf), v = s3(yf), w = s3(zf), out = 0;
    for (var dx = 0; dx < 2; dx++) for (var dy = 0; dy < 2; dy++) for (var dz = 0; dz < 2; dz++)
      out += hash(xi + dx, yi + dy, zi + dz, seed) * (dx ? u : 1 - u) * (dy ? v : 1 - v) * (dz ? w : 1 - w);
    return out - 0.5;
  }
  // Meat: a smooth (indexed) sphere pushed out by two octaves of noise, radii rx, ry, rz, the underside slumped flat on the floor.
  // shape(p) can move each unit-sphere point first (kidney notch, torn edge). Smooth normals, unlike blob().
  // Loop 2: the sphere's poles are turned to the ends (x) so they don't pinch on top, and each vertex gets a colour from a
  // palette (see PALETTE) instead of the creature's flesh texture, which stretched into zigzags over these shapes.
  function meat(rx, ry, rz, seg, rough, seed, shape, pal) {
    var g = new THREE.SphereGeometry(1, seg, Math.max(4, Math.round(seg * 0.6))); g.rotateZ(PI / 2);
    var p = g.attributes.position, v = new THREE.Vector3(), col = new Float32Array(p.count * 3), c = new THREE.Color();
    for (var i = 0; i < p.count; i++) {
      v.fromBufferAttribute(p, i); if (shape) shape(v);
      var n1 = vnoise(v.x * 1.6 + seed, v.y * 1.6, v.z * 1.6, seed), n2 = vnoise(v.x * 4.2, v.y * 4.2 + seed, v.z * 4.2, seed + 7);
      var k = 1 + rough * (n1 * 1.4 + n2 * 0.6);
      p.setXYZ(i, v.x * rx * k, Math.max(-ry * 0.7, v.y * ry * k), v.z * rz * k);
      paint(c, pal || 'meat', n1, n2, vnoise(v.x * 9, v.y * 9, v.z * 9 + seed, seed + 3), v.y);
      col[i * 3] = c.r; col[i * 3 + 1] = c.g; col[i * 3 + 2] = c.b;
    }
    g.translate(0, ry * 0.7, 0); g.computeVertexNormals();
    g.setAttribute('color', new THREE.BufferAttribute(col, 3));
    var uv = g.attributes.uv; for (var u = 0; u < uv.count; u++) uv.setXY(u, uv.getX(u) * 3, uv.getY(u) * 2); // the fibre grain repeats
    return g;
  }
  // Palettes for loose soft parts (placeholders in the Astropod's flesh family; Art Direction can retune them here)
  var PALETTE = {
    meat:  { base: 0x4e120e, fat: 0xa86a58, dark: 0x1e0504, shine: 18, spec: 0x1e1210 }, // torn meat: dark red, pale fat streaks, blood in the dips
    organ: { base: 0x3a0e16, fat: 0x5e2030, dark: 0x16040a, shine: 45, spec: 0x2a181c }, // an organ: glossy maroon, a lighter sheen on the lobes
    sac:   { base: 0x9a6a64, fat: 0xc09488, dark: 0x3a0c12, shine: 35, spec: 0x2a2020 }, // the gland sac: pale membrane, dark veins
    egg:   { base: 0xe6d8bc, fat: 0xf4ecd8, dark: 0xb8a080, shine: 80, spec: 0x504840 }  // eggs: cream, glossy
  };
  function paint(c, pal, n1, n2, n3, up) {
    var P = PALETTE[pal]; c.setHex(P.base);
    if (pal === 'sac') { var vein = Math.abs(n2) < 0.05 || Math.abs(n3) < 0.03; if (vein) c.setHex(P.dark); else c.lerp(new THREE.Color(P.fat), Math.max(0, n1 + 0.2)); return; }
    if (n2 > 0.18) c.lerp(new THREE.Color(P.fat), Math.min(1, (n2 - 0.18) * 4)); // streaks
    if (n1 < -0.15) c.lerp(new THREE.Color(P.dark), Math.min(1, (-0.15 - n1) * 3)); // dips
    if (up < -0.4) c.lerp(new THREE.Color(P.dark), 0.5); // the underside, on the floor
    c.multiplyScalar(0.92 + n3 * 0.3);
  }
  // A fine grain in crisp pixels (like the rest of the game's textures): fibre streaks along u and speckles, near white so the
  // vertex colours show through (colour only: a bump from it embossed the streaks into hard rectangles)
  var grainTex = null;
  function grain() {
    if (grainTex) return grainTex;
    var cv = document.createElement('canvas'); cv.width = cv.height = 64; var g = cv.getContext('2d'), r = 0;
    g.fillStyle = '#e8e8e8'; g.fillRect(0, 0, 64, 64);
    function rnd() { r = (r * 9301 + 49297) % 233280; return r / 233280; }
    for (var i = 0; i < 140; i++) { var x = rnd() * 64 | 0, y = rnd() * 64 | 0, l = 3 + rnd() * 9 | 0, c = rnd() < 0.5 ? 218 : 250; g.fillStyle = 'rgb(' + c + ',' + c + ',' + c + ')'; g.fillRect(x, y, l, 1); }
    for (i = 0; i < 90; i++) { var c2 = 196 + (rnd() * 36 | 0); g.fillStyle = 'rgb(' + c2 + ',' + c2 + ',' + c2 + ')'; g.fillRect(rnd() * 64 | 0, rnd() * 64 | 0, 1, 1); }
    grainTex = new THREE.CanvasTexture(cv); grainTex.magFilter = THREE.NearestFilter; grainTex.wrapS = grainTex.wrapT = THREE.RepeatWrapping;
    return grainTex;
  }
  var meatMats = {};
  function meatMat(pal) {
    if (meatMats[pal]) return meatMats[pal];
    var P = PALETTE[pal];
    return (meatMats[pal] = new THREE.MeshPhongMaterial({ color: 0xffffff, vertexColors: true, map: grain(), shininess: P.shine, specular: P.spec, flatShading: false }));
  }
  // A plain shape (vessel, vein) in one palette colour, so it can share the meat material
  function tint(g, pal, which) { var c = new THREE.Color(PALETTE[pal][which || 'dark']), n = g.attributes.position.count, a = new Float32Array(n * 3); for (var i = 0; i < n; i++) { a[i * 3] = c.r; a[i * 3 + 1] = c.g; a[i * 3 + 2] = c.b; } g.setAttribute('color', new THREE.BufferAttribute(a, 3)); return g; }
  // ---- Chitin shards (Laurent 2026-11-17: the old curved plates read as wood planks or sandstone) ----
  // A broken-off piece of Astropod exoskeleton: a domed shell fragment ridged like the creature's back (each plate rises to
  // a pale worn crest, then steps down to a dark lip under the next), a raised keel down the middle with small spikes
  // raking back off the crests, jagged broken edges, and a pale inner layer showing at the broken rim and in the hollow
  // underneath. Hard and hollow, no meat. Vertex colours, flat facets, a waxy sheen and a fine pitting (not a grain).
  var SHELL0, SHELL = { // placeholders from the Astropod's own colours (big carapace, its dark plate lips, worn spike tips, pale under-shell)
    base: 0x24150b, lip: 0x0c0603, crest: 0x6a5032, inner: 0x8a7258, innerDark: 0x4a3622, stain: 0x2a0806, shine: 34, spec: 0x3a3229
  };
  SHELL0 = SHELL;
  var shellMatC = {}, pitTexC = null;
  // 2026-11-25: the Dark Chitin Piece's palette (the Dark Chitin Chunk's since 2026-11-29) (CONFIG.centipedes.game.loot.chitinLook), the Centipede's colours on the same shard
  function darkShell() { return (CONFIG.centipedes && CONFIG.centipedes.game && CONFIG.centipedes.game.loot && CONFIG.centipedes.game.loot.chitinLook) || SHELL; }
  function shellMat(P) {
    P = P || SHELL; var key = P === SHELL ? 'pod' : 'dark';
    if (shellMatC[key]) return shellMatC[key];
    if (pitTexC) return (shellMatC[key] = new THREE.MeshPhongMaterial({ color: 0xffffff, vertexColors: true, map: pitTexC, flatShading: true, shininess: P.shine, specular: P.spec, side: THREE.DoubleSide }));
    var cv = document.createElement('canvas'); cv.width = cv.height = 32; var g = cv.getContext('2d'), r = 7; // pits and pale specks
    function rnd() { r = (r * 9301 + 49297) % 233280; return r / 233280; }
    g.fillStyle = '#ececec'; g.fillRect(0, 0, 32, 32);
    for (var i = 0; i < 30; i++) { var c = 160 + (rnd() * 50 | 0); g.fillStyle = 'rgb(' + c + ',' + c + ',' + c + ')'; g.fillRect(rnd() * 32 | 0, rnd() * 32 | 0, 1, 1); }
    for (i = 0; i < 18; i++) { g.fillStyle = '#ffffff'; g.fillRect(rnd() * 32 | 0, rnd() * 32 | 0, 1, 1); }
    pitTexC = new THREE.CanvasTexture(cv); pitTexC.magFilter = THREE.NearestFilter; pitTexC.wrapS = pitTexC.wrapT = THREE.RepeatWrapping;
    return (shellMatC[key] = new THREE.MeshPhongMaterial({ color: 0xffffff, vertexColors: true, map: pitTexC, flatShading: true, shininess: P.shine, specular: P.spec, side: THREE.DoubleSide }));
  }
  // A point on a shard's outer surface at grid (u, v), both -1..1 (v: -1 = rear edge, 1 = front edge).
  // o: { w, d, h dome height, t thickness, segs plates, ridge step height, keel, jag broken-edge depth, bite, biteAt, seed }
  function shardPt(o, u, v, ridged) {
    var e = Math.max(Math.abs(u), Math.abs(v)), a = Math.atan2(v, u);
    var k = 1 - o.jag * Math.pow(e, 4) * (0.3 + 0.7 * hash(+u.toFixed(3), +v.toFixed(3), 1, o.seed)) - (o.bite || 0) * Math.pow(e, 2) * Math.pow(Math.max(0, Math.cos(a - (o.biteAt || 0))), 6);
    var x = u * Math.sqrt(1 - v * v / 2) * o.w / 2 * k, z = v * Math.sqrt(1 - u * u / 2) * o.d / 2 * k, ux = x / (o.w / 2), vz = z / (o.d / 2);
    var y = o.h * Math.max(0, 1 - 0.8 * ux * ux) * (1 - 0.3 * vz * vz);
    var sg = (v + 1) / 2 * o.segs, s = Math.min(o.segs - 1, Math.floor(sg + 1e-6)), t = sg - s, rise = Math.pow(Math.min(1, t / 0.88), 1.4);
    if (ridged) y += o.ridge * rise * (1 - 0.5 * ux * ux) + o.keel * Math.exp(-ux * ux * 30) * (0.45 + 0.55 * rise);
    return { p: new THREE.Vector3(x, y, z), t: t, e: e, ux: ux, v: v };
  }
  // Build one shard (plus its spikes) as a single non-indexed geometry with vertex colours
  function shard(o, raw) {
    var SHELL = o.pal || SHELL0, U = o.cols, Vr = [], i, j, s, F = o.rows || [0, 0.55, 0.88];
    for (s = 0; s < o.segs; s++) F.forEach(function (f) { Vr.push(-1 + 2 * (s + f) / o.segs); }); Vr.push(1);
    var pos = [], col = [], c = new THREE.Color(), LIP = new THREE.Color(SHELL.lip), CREST = new THREE.Color(SHELL.crest), IN = new THREE.Color(SHELL.inner), IND = new THREE.Color(SHELL.innerDark), ST = new THREE.Color(SHELL.stain);
    function outerCol(q) {
      c.setHex(SHELL.base); c.multiplyScalar(0.82 + vnoise(q.p.x * 45, q.p.z * 45, o.seed, o.seed) * 0.6); // mottling
      if (q.t < 0.04 && q.v > -0.999) c.lerp(LIP, 0.8); // the foot of each step: the dark lip under the next plate
      else if (q.t > 0.7) c.lerp(CREST, 0.4 * (q.t - 0.7) / 0.3 * (1 - 0.5 * q.ux * q.ux)); // a worn crest
      c.lerp(CREST, 0.22 * Math.exp(-q.ux * q.ux * 30)); // the keel, worn paler
      if (q.e > 0.97) c.lerp(IN, 0.35); // the broken edge
      return c.clone();
    }
    function innerCol(p, rim) {
      c.copy(IN).lerp(IND, Math.max(0, Math.min(1, 0.4 + vnoise(p.x * 30, p.z * 30, o.seed + 2, o.seed + 2) * 1.6)) * (rim ? 0.3 : 1));
      if (raw && !rim) { var n = vnoise(p.x * 22, p.z * 22 + 5, o.seed, o.seed + 9); if (n > 0.08) c.lerp(ST, Math.min(0.75, (n - 0.08) * 4)); } // dried residue in the hollow
      return c.clone();
    }
    function tri(a, b, d, ca, cb, cd) { [a, b, d].forEach(function (p) { pos.push(p.x, p.y, p.z); }); [ca, cb, cd].forEach(function (k) { col.push(k.r, k.g, k.b); }); }
    var Q = [], C = [];
    for (j = 0; j < Vr.length; j++) { Q.push([]); C.push([]); for (i = 0; i < U.length; i++) { var q = shardPt(o, U[i], Vr[j], true); Q[j].push(q); C[j].push(outerCol(q)); } }
    for (j = 0; j < Vr.length - 1; j++) for (i = 0; i < U.length - 1; i++) {
      tri(Q[j][i].p, Q[j][i + 1].p, Q[j + 1][i + 1].p, C[j][i], C[j][i + 1], C[j + 1][i + 1]);
      tri(Q[j][i].p, Q[j + 1][i + 1].p, Q[j + 1][i].p, C[j][i], C[j + 1][i + 1], C[j + 1][i]);
    }
    // The rim and the hollow: walk the outer edge, drop an inner edge under it, then a middle ring and a centre
    var ring = [], nu = U.length, nv = Vr.length;
    for (i = 0; i < nu - 1; i++) ring.push([0, i]);
    for (j = 0; j < nv - 1; j++) ring.push([j, nu - 1]);
    for (i = nu - 1; i > 0; i--) ring.push([nv - 1, i]);
    for (j = nv - 1; j > 0; j--) ring.push([j, 0]);
    var outer = [], inner = [], mid = [], cen = shardPt(o, 0, 0, false).p; cen.y -= o.t * 1.2;
    ring.forEach(function (r) {
      var q = Q[r[0]][r[1]], h = new THREE.Vector3(-q.p.x, 0, -q.p.z).normalize().multiplyScalar(o.t * 0.7);
      outer.push(q.p); inner.push(q.p.clone().add(h).setY(q.p.y - o.t));
      var m = shardPt(o, U[r[1]] * 0.55, Vr[r[0]] * 0.55, false).p; m.y -= o.t * 1.1; mid.push(m);
    });
    var n = ring.length, cc = innerCol(cen, false);
    for (i = 0; i < n; i++) {
      var i2 = (i + 1) % n, ro = IN.clone().multiplyScalar(1.04), ri = innerCol(inner[i], true), ri2 = innerCol(inner[i2], true);
      tri(outer[i], outer[i2], inner[i2], ro, ro, ri2); tri(outer[i], inner[i2], inner[i], ro, ri2, ri); // the broken rim: the shell's pale inner layer
      var a1 = innerCol(inner[i], false), a2 = innerCol(inner[i2], false), m1 = innerCol(mid[i], false), m2 = innerCol(mid[i2], false);
      if (o.noMid) { tri(inner[i], inner[i2], cen, a1, a2, cc); continue; } // small shards: the hollow is one fan
      tri(inner[i], inner[i2], mid[i2], a1, a2, m2); tri(inner[i], mid[i2], mid[i], a1, m2, m1);
      tri(mid[i], mid[i2], cen, m1, m2, cc);
    }
    // Spikes raking back off the keel crests (and the side crests when o.side), dark at the root, pale at the tip
    var up = new THREE.Vector3(0, 1, 0), ic = U.indexOf(0);
    for (j = 0; j < nv; j++) {
      var q2 = Q[j][ic]; if (q2.t < 0.8 || q2.t > 0.95 || q2.e > 0.9) continue;
      var at = [ic]; if (o.side) at.push(1, nu - 2);
      at.forEach(function (ci) {
        var qq = Q[j][ci], sz = ci === ic ? o.spike : o.spike * 0.6, g = new THREE.ConeGeometry(sz * 0.32, sz, 4, 1, true).toNonIndexed();
        g.translate(0, sz / 2, 0);
        var dir = new THREE.Vector3(ci === ic ? 0 : (ci < ic ? -0.5 : 0.5), 1, -0.75).normalize();
        g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(up, dir)); g.translate(qq.p.x, qq.p.y - sz * 0.08, qq.p.z);
        var gp = g.attributes.position;
        for (var k = 0; k < gp.count; k++) { var tip = (gp.getY(k) - qq.p.y) / sz; var sc = new THREE.Color(SHELL.base).multiplyScalar(0.7).lerp(CREST, Math.max(0, Math.min(1, tip * 1.1))); pos.push(gp.getX(k), gp.getY(k), gp.getZ(k)); col.push(sc.r, sc.g, sc.b); }
      });
    }
    var geo = new THREE.BufferGeometry(), uv = [];
    for (i = 0; i < pos.length; i += 3) uv.push(pos[i] * 16, pos[i + 2] * 16 + pos[i + 1] * 8); // the pitting, at a fixed real size
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    geo.computeVertexNormals();
    return geo;
  }
  // Place a shard mesh and drop it so its lowest point rests on the floor (y = 0)
  function shardMesh(L, o, raw, pos, rot) {
    var m = mesh(L, shard(o, raw), shellMat(o.pal), pos, rot); m.updateMatrix();
    var bb = new THREE.Box3().setFromBufferAttribute(m.geometry.attributes.position.clone().applyMatrix4(m.matrix));
    m.position.y -= bb.min.y; return m;
  }
  function bounds(L) { var bb = new THREE.Box3(); L.forEach(function (m) { if (m.name === 'bio') { m.updateMatrixWorld(true); bb.expandByObject(m); } }); return bb; }
  // A tapered segmented hook (the mandible) lying on the floor along x, curving toward -z at the tip
  function hook(L, mat, len, r0, r1, segs) {
    var pts = [], i;
    for (i = 0; i <= segs; i++) { var t = i / segs; pts.push(new THREE.Vector3(-len / 2 + len * t, 0, -0.07 * len * Math.pow(t, 2.2) * 2)); }
    for (i = 0; i < segs; i++) {
      var a = pts[i], b2 = pts[i + 1], ra = r0 + (r1 - r0) * i / segs, rb = r0 + (r1 - r0) * (i + 1) / segs, dir = b2.clone().sub(a), l = dir.length();
      var g = new THREE.CylinderGeometry(rb, ra * 1.04, l * 1.04, 6, 1); var m = mesh(L, g, mat, [(a.x + b2.x) / 2, ra * 0.9, (a.z + b2.z) / 2]);
      m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize());
    }
    for (i = 1; i < segs; i++) { var q = pts[i], rr = r0 + (r1 - r0) * i / segs; // teeth on the inner (-z) edge
      var tg = new THREE.ConeGeometry(rr * 0.45, rr * 1.4, 4); var tm = mesh(L, tg, mat, [q.x, rr * 0.9, q.z - rr * 1.2], [-PI / 2, 0, 0]); }
    return pts;
  }
  // The six Bio parts, built raw; B and C add their wrapping or bag around the same part. Returns the part's size [x, y, z].
  // Roach Head (brief v1.66, R614): the Roach's own glossy black (RoachModel.mats) and the green of its death blast
  var roachMatCache = {};
  function roachMat(k) {
    if (roachMatCache[k]) return roachMatCache[k];
    var m;
    if (k === 'goo') { var B = CONFIG.roaches.anim.burst; m = new THREE.MeshStandardMaterial({ color: B.colour, emissive: B.glow, roughness: 0.3, flatShading: true }); }
    else if (typeof RoachModel !== 'undefined') m = RoachModel.mats(CONFIG.roaches.model.finish)[k];
    else { // tool pages without roach-model.js: the same glossy black from CONFIG.roaches.model
      var R = CONFIG.roaches.model, F = R.finishes[R.finish] || R.finishes.glossy;
      m = new THREE.MeshPhysicalMaterial({ flatShading: true, metalness: 0, color: R.colours[k], side: k === 'shell' || k === 'under' ? THREE.DoubleSide : THREE.FrontSide,
        roughness: k === 'eye' ? Math.min(F.roughness, 0.25) : k === 'under' ? Math.min(1, F.roughness + 0.2) : F.roughness,
        clearcoat: k === 'eye' ? 1 : k === 'under' ? F.clearcoat * 0.4 : F.clearcoat, clearcoatRoughness: F.clearcoatRoughness });
    }
    return (roachMatCache[k] = m);
  }
  // 2026-11-24 (Laurent: "make a model for the missing Roach Head"): the head shield of the live Roach (CONFIG.roaches.model,
  // look C Half and half) at the creature's own size: the front cap of its oval shell, cut where the live model's head plate
  // ends (S.head of the length), with the same outline (nFront), height (hExp) and cross dome (domeExp). The raised centre
  // lobe, two crescent eyes where the live Roach has them, genal spines off the back corners, hooked mandibles under the
  // nose, one antenna and one snapped stub. Hollow (item text: "A hollow head"): a thin shell, its paler inside seen
  // through the torn neck, green goo from the death blast in the opening. Nose toward +z. About 390 triangles.
  function roachSup(e, n) { return Math.pow(Math.max(0, 1 - Math.pow(Math.min(1, Math.abs(e)), n)), 1 / n); }
  function roachShield(S, K, len, t) {
    var W = S.width * K, H = S.height * K, half = len / 2, e0 = 1 - 2 * S.head, lobe = 0.022 * (S.lobes || 0.5) / 0.5;
    var brimU = 0.84, brimH = (S.lip || 0.08) * K * 0.4, ridge = (S.ribDepth || 0.16) * K * 0.12; // the flat border and the plate's raised back rim
    var ROWS = [0, 0.08, 0.3, 0.55, 0.75, 0.9, 1], IN_ROWS = [0, 0.3, 0.6, 1], COLS = [-1, -brimU, -0.6, -0.3, 0, 0.3, 0.6, brimU, 1];
    var out = [], inn = [], pos;
    function wAt(e) { return W / 2 * roachSup(e, S.nFront); }
    function cAt(e) { return H * roachSup(e, S.hExp); }
    function prof(u, c) { var a = Math.abs(u); return a >= brimU ? Math.min(c, brimH) * (1 - a) / (1 - brimU) : Math.min(c, brimH) + Math.max(0, c - brimH) * roachSup(a / brimU, S.domeExp); }
    function lobeAt(e, u) { return lobe * Math.exp(-Math.pow(u / 0.35, 2)) * Math.pow(Math.sin(PI * (e - e0) / (1 - e0)), 0.8) * roachSup(e, S.hExp); }
    function h(x, z) { var e = e0 + z / half, w = wAt(e), u = w > 0 ? x / w : 0; return prof(u, cAt(e)) + lobeAt(e, u); }
    function pt(f, u, inner) { // f: 0 at the neck to 1 at the nose; u: -1 to 1 across
      var e = e0 + (1 - e0) * f, w = wAt(e), z = f * (1 - e0) * half, c = cAt(e);
      if (!inner) return [u * w, prof(u, c) + lobeAt(e, u) + (f === 0 && Math.abs(u) < 1 ? ridge * roachSup(u, 2) : 0), z];
      return [u * Math.max(0, w - t), Math.max(0, prof(u, c - t) + lobeAt(e, u)), z - t * f];
    }
    function tri(a, b, c) { pos.push(a[0], a[1], a[2], b[0], b[1], b[2], c[0], c[1], c[2]); }
    function quad(a, b, c, d) { tri(a, b, c); tri(a, c, d); }
    [false, true].forEach(function (inner) {
      var R = inner ? IN_ROWS : ROWS; pos = inner ? inn : out;
      for (var i = 0; i < R.length - 1; i++) for (var j = 0; j < COLS.length - 1; j++)
        quad(pt(R[i], COLS[j], inner), pt(R[i + 1], COLS[j], inner), pt(R[i + 1], COLS[j + 1], inner), pt(R[i], COLS[j + 1], inner));
    });
    for (var j = 0; j < COLS.length - 1; j++) quad(pt(0, COLS[j], false), pt(0, COLS[j + 1], false), pt(0, COLS[j + 1], true), pt(0, COLS[j], true)); // the neck's cut edge
    function geo(a) { var g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(a, 3)); g.computeVertexNormals(); return g; }
    return { outer: geo(out), inner: geo(inn), h: h, W: W, D: (1 - e0) * half, H: cAt(e0), wAt: function (z) { return wAt(e0 + z / half); } };
  }
  function roachRod(L, mat, a, b, r0, r1) { // a 4-sided tapered rod from a to b
    var A = new THREE.Vector3().fromArray(a), B = new THREE.Vector3().fromArray(b), dir = B.clone().sub(A), len = dir.length();
    var m = mesh(L, new THREE.CylinderGeometry(r1, r0, len, 4, 1, true), mat, A.clone().add(B).multiplyScalar(0.5).toArray());
    m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize()); return m;
  }
  function roachHeadPart(L, clean) {
    var RM = CONFIG.roaches.model, S = RM.shapes[RM.look] || RM.shapes.C, K = RM.length / 2.25, mine = []; // the shapes are given at 2.25 m
    var M = function (geo, k, pos, rot, scl) { var m = mesh(L, geo, roachMat(k), pos, rot, scl); mine.push(m); return m; };
    var R = function (k, a, b, r0, r1) { mine.push(roachRod(L, roachMat(k), a, b, r0, r1)); };
    var sh = roachShield(S, K, RM.length, 0.006), W = sh.W, D = sh.D, H = sh.H;
    M(sh.outer, 'shell');
    M(sh.inner, 'under'); // the inside and the cut edge in the paler underside black, seen through the neck
    [-1, 1].forEach(function (s) {
      var ez = 0.58 * D, ex = s * 0.46 * sh.wAt(ez); // where the live Roach has its eyes (42% of the head back from the nose, u 0.46)
      M(new THREE.IcosahedronGeometry(0.021, 0), 'eye', [ex, sh.h(ex, ez) + 0.006, ez], [0, -s * 0.3, 0], [0.75, 0.55, 1.35]);
      var cx = s * sh.wAt(0) * 0.96; R('shell', [cx, 0.012, 0.014], [cx + s * 0.025, 0.008, -(S.genal || 0.26) * K * 0.95], 0.013, 0); // genal spine
      var m0 = [s * 0.026, 0.012, D - 0.03], m1 = [s * 0.044, 0.01, D + 0.018], m2 = [s * 0.01, 0.008, D + 0.04]; // hooked mandible
      R('leg', m0, m1, 0.009, 0.007); R('leg', m1, m2, 0.007, 0.0015);
    });
    var a0 = [-0.03, 0.02, D - 0.02], a1 = [-0.08, 0.03, D + 0.05], a2 = [-0.16, 0.01, D + 0.12]; // one antenna, bent and lying
    R('leg', a0, a1, 0.0045, 0.0035); R('leg', a1, a2, 0.0035, 0.0015);
    R('leg', [0.03, 0.02, D - 0.02], [0.05, 0.03, D + 0.016], 0.0045, 0.0038); // the other snapped off short
    if (!clean) { // green goo from the blast in the torn neck, a lip of it spilling out behind
      M(blob(W * 0.15, 0.016, 0.04, 1, 0.45, 32), 'goo', [0, 0, 0.03]); // a pool on the floor of the hollow, the dark inside open above it
      M(blob(0.03, 0.006, 0.022, 0, 0.3, 33), 'goo', [W * 0.08, 0, -0.016]); // a lip of it spilled out behind
    }
    var bb = new THREE.Box3(); mine.forEach(function (m) { m.updateMatrixWorld(true); bb.expandByObject(m); });
    var cx = (bb.min.x + bb.max.x) / 2, cz = (bb.min.z + bb.max.z) / 2; // centred on the floor
    mine.forEach(function (m) { m.position.x -= cx; m.position.z -= cz; });
    var keep = new THREE.Group(); keep.userData.book = true; keep.name = 'portrait'; L.push(keep); // item-look.js: no long-side turn, the face toward the picture's camera
    return [bb.max.x - bb.min.x, bb.max.y, bb.max.z - bb.min.z];
  }
  // Hybrid Chitin Piece (2026-11-25, Laurent: "a Mangler piece of flesh ... make it look like a piece of the mangler's
  // model"): a torn-off piece of the Mangler's back in its own ghoul materials (AstropodModel.manglerMats, the colours in
  // CONFIG.astropods.mangler.look.ghoul): a pale glossy plate and the next plate's lip, red flesh in the crease between
  // them and under the torn edge, one bone rib curling down the side. Smooth shaded like the creature.
  var hybMats = null;
  function hybridMats() {
    if (hybMats) return hybMats;
    if (typeof AstropodModel !== 'undefined' && AstropodModel.manglerMats) return (hybMats = AstropodModel.manglerMats());
    var G = (CONFIG.astropods && CONFIG.astropods.mangler && CONFIG.astropods.mangler.look.ghoul) || { skin: 0xd5dccd, bone: 0xcdd4c4, flesh: 0x7a1912, under: 0x8f3027, spec: 0x9aa896, shine: 70 };
    function m(c, sh) { return new THREE.MeshPhongMaterial({ color: c, specular: G.spec, shininess: sh }); }
    return (hybMats = { carapace: m(G.skin, G.shine), leg: m(G.bone, G.shine), flesh: m(G.flesh, 55), under: m(G.under, 45) });
  }
  function hybridPart(L, clean) {
    var M = hybridMats(), mine = [], HALF = Math.PI / 2; // plates are half domes (their open bottom sits in the body): under budget
    function sph(mat, c, r, rot, seg, half) {
      var g = new THREE.SphereGeometry(1, seg[0], seg[1], 0, Math.PI * 2, 0, half ? HALF : Math.PI);
      var m = mesh(L, g, mat, c, rot, r); mine.push(m); return m;
    }
    sph(M.under, [0, 0.022, 0.004], [0.062, 0.022, 0.066], null, [8, 4]);                         // the dark red underside
    sph(M.carapace, [0, 0.03, 0.012], [0.066, 0.03, 0.05], [-0.12, 0, 0], [10, 4], true);          // the main plate
    [-1, 1].forEach(function (sd) {                                                                 // its lumpy side plates
      sph(M.carapace, [sd * 0.03, 0.046, 0.016], [0.024, 0.014, 0.034], [-0.12, sd * 0.2, sd * -0.25], [7, 3], true);
    });
    sph(M.flesh, [0, 0.03, -0.034], [0.06, 0.02, 0.014], [-0.1, 0, 0], [8, 4]);                    // red in the crease
    sph(M.carapace, [0, 0.022, -0.052], [0.054, 0.024, 0.024], [0.25, 0, 0], [10, 4], true);       // the next plate's lip, torn short
    var rib = [[-0.058, 0.036, 0.02], [-0.07, 0.02, 0.026], [-0.054, 0.003, 0.03]];                 // one bone rib down the side
    for (var i = 0; i < rib.length - 1; i++) {
      var A = new THREE.Vector3().fromArray(rib[i]), B = new THREE.Vector3().fromArray(rib[i + 1]), d = B.clone().sub(A);
      var t = mesh(L, new THREE.CylinderGeometry(0.0035 - i * 0.001, 0.0045 - i * 0.001, d.length() + 0.004, 6, 1, true), M.leg, A.clone().add(B).multiplyScalar(0.5).toArray());
      t.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize()); mine.push(t);
    }
    if (!clean) sph(M.flesh, [0.052, 0.014, -0.006], [0.024, 0.014, 0.03], [0.2, 0.3, 0.15], [7, 4]); // torn flesh at the broken edge
    var bb = new THREE.Box3(); mine.forEach(function (m) { m.updateMatrixWorld(true); bb.expandByObject(m); });
    var cx = (bb.min.x + bb.max.x) / 2, cz = (bb.min.z + bb.max.z) / 2;
    mine.forEach(function (m) { m.position.x -= cx; m.position.z -= cz; m.position.y -= bb.min.y; });
    return [bb.max.x - bb.min.x, bb.max.y - bb.min.y, bb.max.z - bb.min.z];
  }
  function bioPart(L, it, clean) {
    if (it === 'roachHead') return roachHeadPart(L, clean);
    if (it === 'hybridChitin') return hybridPart(L, clean);
    if (it === 'mandible') {
      hook(L, podMat('mandible', 1.0), 0.34, 0.026, 0.005, 4);
      mesh(L, blob(0.034, 0.03, 0.034, 1, 0.3, 1), podMat('carapace', 1.0), [-0.175, 0, 0]); // the joint knob
      if (!clean) mesh(L, blob(0.03, 0.022, 0.028, 1, 0.5, 2), podMat('flesh', 1.0), [-0.2, 0, 0.004]);
      return [0.42, 0.06, 0.1];
    }
    if (it === 'chitinPiece') { // one shard of three plates, tipped up on one broken edge so the rim and the hollow show
      shardMesh(L, { w: 0.13, d: 0.12, h: 0.022, t: 0.006, segs: 3, ridge: 0.007, keel: 0.006, jag: 0.22, bite: 0.25, biteAt: 2.2, seed: 3, spike: 0.013,
        cols: [-1, -0.62, -0.28, 0, 0.28, 0.62, 1] }, !clean, [0, 0, 0], [0, 0.5, -0.32]);
      var bp = bounds(L); return [bp.max.x - bp.min.x, bp.max.y, bp.max.z - bp.min.z];
    }
    if (it === 'chitinChunk' || it === 'darkChitin') { // a big piece of back shell: four plates, spikes on the keel
      // darkChitin (2026-11-29, Laurent): the Dark Chitin Chunk, exactly the Chitin Chunk, in black (was the Chitin Piece shard)
      shardMesh(L, { pal: it === 'darkChitin' ? darkShell() : null, w: 0.3, d: 0.27, h: 0.06, t: 0.011, segs: 4, ridge: 0.014, keel: 0.012, jag: 0.22, bite: 0.38, biteAt: -0.7, seed: 4, spike: 0.022, noMid: true, // its hollow faces the floor
        cols: [-1, -0.62, -0.28, 0, 0.28, 0.62, 1], rows: [0, 0.88] }, !clean, [0, 0, 0], [0, 0.25, 0]);
      var bc = bounds(L); return [bc.max.x - bc.min.x, bc.max.y, bc.max.z - bc.min.z];
    }
    if (it === 'podFlesh') {
      mesh(L, meat(0.13, 0.045, 0.08, 12, 0.6, 5, function (v) { if (v.x > 0.4) v.y *= 0.65; v.z += 0.15 * Math.sin(v.x * 2.5); }), meatMat('meat'), [0, 0, 0]); // a slab of meat, thinner where it was torn
      mesh(L, meat(0.07, 0.014, 0.05, 10, 0.35, 6, null, 'sac'), meatMat('sac'), [-0.045, 0.05, 0.012], [0, 0, 0.08]); // a strip of pale under-shell skin still on it
      return [0.28, 0.09, 0.15];
    }
    if (it === 'podOrgan') { // a dark kidney-shaped organ with vessel stubs
      mesh(L, meat(0.12, 0.05, 0.065, 12, 0.32, 7, function (v) { if (v.z < 0) v.z *= 1 - 0.55 * Math.exp(-v.x * v.x * 6); v.z += 0.12 * (v.x * v.x - 0.3); }, 'organ'), meatMat('organ'), [0, 0, 0.01]); // one smooth kidney, notched on its inner side
      [[-0.015, 0.35, 0.012], [0.02, -0.25, 0.009]].forEach(function (v) {
        var g = tint(new THREE.CylinderGeometry(v[2], v[2] * 1.3, 0.06, 8, 1, true), 'organ', 'fat'); mesh(L, g, meatMat('organ'), [v[0], 0.05, -0.045], [PI / 2 - 0.4, v[1], 0]); // vessels from the notch
      });
      return [0.27, 0.1, 0.14];
    }
    // broodGland: a big pale sac with a cluster of eggs on it and dark veins
    mesh(L, meat(0.15, 0.075, 0.13, 12, 0.22, 9, null, 'sac'), meatMat('sac'), [0, 0, 0]); // a membrane sac of pale flesh with dark veins
    for (var e = 0; e < 5; e++) { var a = e * 1.25, rr = 0.05 + (e % 3) * 0.018; // eggs half sunk in the top of the sac
      mesh(L, meat(0.026, 0.022, 0.026, 6, 0.1, 30 + e, null, 'egg'), meatMat('egg'), [Math.cos(a) * rr, 0.085 + (e % 2) * 0.008, Math.sin(a) * rr * 0.85]); } // sunk deeper into the sac
    [[0.4, -0.08], [2.2, 0.06], [4.0, 0.02]].forEach(function (v) { // dark veins over the sac
      var g = tint(new THREE.CylinderGeometry(0.004, 0.006, 0.12, 5, 1), 'sac'); mesh(L, g, meatMat('sac'), [Math.cos(v[0]) * 0.1, 0.06, Math.sin(v[0]) * 0.09], [PI / 2, 0, v[0] + PI / 2]); // veins over the sac's flank
    });
    return [0.32, 0.16, 0.28];
  }
  // Merge the creature-material meshes in L per material (one draw call each), leaving labels as they are
  function mergeBio(L) {
    var groups = {}, rest = [];
    L.forEach(function (m) {
      if (m.name !== 'bio') { rest.push(m); return; }
      m.updateMatrix(); var g = m.geometry.index ? m.geometry.toNonIndexed() : m.geometry.clone(); g.applyMatrix4(m.matrix);
      (groups[m.material.uuid] = groups[m.material.uuid] || { mat: m.material, geos: [] }).geos.push(g);
    });
    L.length = 0; rest.forEach(function (m) { L.push(m); });
    Object.keys(groups).forEach(function (k) {
      var G = groups[k], out = new THREE.BufferGeometry();
      var hasCol = G.geos.some(function (g) { return g.attributes.color; });
      if (hasCol) G.geos.forEach(function (g) { if (!g.attributes.color) g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(g.attributes.position.count * 3).fill(1), 3)); });
      ['position', 'normal', 'uv'].concat(hasCol ? ['color'] : []).forEach(function (nm) {
        var total = 0, off = 0; G.geos.forEach(function (g) { total += g.attributes[nm] ? g.attributes[nm].count * g.attributes[nm].itemSize : 0; });
        var size = nm === 'uv' ? 2 : 3, arr = new Float32Array(G.geos.reduce(function (n, g) { return n + g.attributes.position.count * size; }, 0));
        G.geos.forEach(function (g) { var a = g.attributes[nm]; if (a) arr.set(a.array, off); off += g.attributes.position.count * size; });
        out.setAttribute(nm, new THREE.BufferAttribute(arr, size));
      });
      var m = new THREE.Mesh(out, G.mat); m.name = 'bio'; L.push(m); // normals kept: smooth meat stays smooth, flat-shaded chitin ignores them
    });
  }
  function bioA(b, L, sp) { bioPart(L, sp.item, false); mergeBio(L); }
  function bioB(b, L, sp) { // field-dressed: cleaned (no torn flesh), plates tied with cord, soft parts in a rag wrap tied round
    var it = sp.item, sz = bioPart(L, it, true); mergeBio(L); var hard = it === 'mandible' || it === 'chitinPiece' || it === 'darkChitin' || it === 'chitinChunk';
    if (!hard) b.add('root', 'cloth', 'medCream', blob(sz[0] * 0.3, sz[1] * 0.62, sz[2] * 0.58, 1, 0.18, 21), [-sz[0] * 0.17, -sz[1] * 0.05, 0], null, { noWear: true }); // the rag wrapped round half of it
    var xs = it === 'chitinPiece' ? [0] : it === 'broodGland' ? [sz[0] * 0.02] : [-sz[0] * 0.22, sz[0] * 0.22]; // one cord on the Gland keeps it under budget
    xs.forEach(function (x) { b.add('root', 'cloth', 'shivRag', new THREE.TorusGeometry(1, 0.07, 3, 8).toNonIndexed(), [x, sz[1] * 0.5, 0], [0, PI / 2, 0], { noWear: true, scale: [sz[2] * 0.54, sz[1] * 0.56, 0.12] }); }); // a cord about 1.7 cm wide
  }
  function bioC(b, L, sp) { // specimen: a clear sealed bag round the part, a white seal strip, a BIO tag
    var it = sp.item, sz = bioPart(L, it, false); mergeBio(L); var w = sz[0] + 0.03, h = sz[1] + 0.012, d = sz[2] + 0.03;
    b.add('root', 'glass', 'sciWhite', K.box(w, h, d, Math.min(0.02, h / 3)), [0, h / 2, 0]);
    b.add('root', 'plastic', 'lysWhite', K.box(0.02, h * 0.7, d + 0.004, 0.002), [w / 2 - 0.012, h * 0.35, 0]);
    b.add('root', 'paint', 'lysWhite', K.box(0.06, 0.002, 0.03), [-w * 0.2, h + 0.001, d * 0.25]);
    L.push(label('BIO', 0.016, [-w * 0.2, h + 0.0025, d * 0.25], FLAT, 'medRed', null));
  }

  // ================= VALUABLES (Round 54 batch 5) =================
  // Looks from Laurent (R222): the Sun Amulet is a golden alchemical sun-shaped medallion; the LED Picture shows the vague
  // silhouettes of a man, a wife and a child; the Book has a plain-colour cover; the MRE packaging is green, military style.
  // Sizes: BPHS 1x1 (13 x 8 cm handheld), MRE 1x2 (26 x 17 cm pouch), Water Bottle 1x2 (26 cm), LED Picture 1x1 (15 x 12 cm),
  // Book 1x1 (18 x 13 cm), Sun Amulet 1x1 (6 cm medallion with its chain or cord).
  var photoCache = {};
  // The LED picture: three dark, soft silhouettes (a man, a woman, a child) against a glowing screen; dim = the B frame's tired LEDs
  function photoMat(dim) {
    var k = dim ? 'dim' : 'lit'; if (photoCache[k]) return photoCache[k];
    var cv = document.createElement('canvas'); cv.width = 64; cv.height = 48; var g = cv.getContext('2d');
    var gr = g.createLinearGradient(0, 0, 0, 48); gr.addColorStop(0, dim ? '#3a5a68' : '#9fd8e8'); gr.addColorStop(1, dim ? '#1c2c34' : '#4f8aa0');
    g.fillStyle = gr; g.fillRect(0, 0, 64, 48);
    g.fillStyle = dim ? 'rgba(10,14,18,0.8)' : 'rgba(14,22,28,0.85)';
    function fig(x, head, h, w, hair) { // a head and shoulders-and-body shape, bottom at the frame's foot
      g.beginPath(); g.arc(x, 48 - h, head, 0, Math.PI * 2); g.fill();
      g.beginPath(); g.ellipse(x, 48 - h * 0.42, w, h * 0.5, 0, 0, Math.PI * 2); g.fill();
      if (hair) { g.beginPath(); g.ellipse(x, 48 - h + head * 0.9, head * 1.2, head * 1.5, 0, 0, Math.PI * 2); g.fill(); }
    }
    fig(20, 5, 38, 9, false); fig(36, 4.5, 33, 8, true); fig(49, 3.5, 22, 5.5, false); // man, wife, child
    var t = new THREE.CanvasTexture(cv); t.magFilter = THREE.NearestFilter;
    var m = new THREE.MeshBasicMaterial({ map: t, polygonOffset: true, polygonOffsetFactor: -2 }); // glows: unlit
    return (photoCache[k] = m);
  }
  function screenPlane(L, mat, w, h, pos, rot) { var m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat); m.position.fromArray(pos); if (rot) m.rotation.set(rot[0], rot[1], rot[2]); m.name = 'screen'; L.push(m); return m; }
  // The alchemical sun: a disc, a raised ring and a centre dot (the sun sign), and 12 rays round it, lying face up
  function sunAmulet(b, L, kind, col, r) {
    var y = 0.003;
    b.add('root', kind, col, K.cyl(r, 0.004, 10), [0, y, 0], UP);
    b.add('root', kind, col, new THREE.TorusGeometry(r * 0.72, r * 0.08, 3, 12).toNonIndexed(), [0, y + 0.002, 0], [PI / 2, 0, 0]);
    b.add('root', kind, col, K.cyl(r * 0.18, 0.003, 6), [0, y + 0.003, 0], UP);
    for (var i = 0; i < 12; i++) { var a = i * PI / 6, len = i % 2 ? r * 0.45 : r * 0.7;
      b.add('root', kind, col, K.box(len, 0.003, r * 0.16), [Math.cos(a) * (r + len / 2 - 0.002), y, Math.sin(a) * (r + len / 2 - 0.002)], [0, -a, 0]); }
    b.add('root', kind, col, new THREE.TorusGeometry(r * 0.16, r * 0.05, 3, 6).toNonIndexed(), [0, y, -r - r * 0.85], [PI / 2, 0, 0]); // the bail
  }
  function valuableA(b, L, sp) { // Issue: olive and black, stencilled, in good order
    var it = sp.item;
    if (it === 'brokenHolo') { // rugged olive handheld, face up, its screen cracked and dead
      b.add('root', 'polymer', 'od', K.box(0.13, 0.018, 0.08, 0.006), [0, 0.009, 0]);
      b.add('root', 'plastic', 'black', K.box(0.09, 0.002, 0.06), [-0.012, 0.0185, 0]);
      b.add('root', 'paint', 'sciWhite', K.box(0.07, 0.0006, 0.0015), [-0.015, 0.0198, 0.005], [0, 0.6, 0], { noWear: true }); // crack lines
      b.add('root', 'paint', 'sciWhite', K.box(0.04, 0.0006, 0.0015), [-0.03, 0.0198, -0.01], [0, -0.9, 0], { noWear: true });
      [-0.012, 0.012].forEach(function (z) { b.add('root', 'polymer', 'black', K.cyl(0.006, 0.004, 8), [0.05, 0.02, z], UP); });
    } else if (it === 'mre') { // sealed ration pouch, military green, stencilled
      b.add('root', 'plastic', 'mreGreen', K.box(0.26, 0.02, 0.17, 0.008), [0, 0.01, 0]);
      b.add('root', 'plastic', 'mreGreen', K.box(0.012, 0.004, 0.172), [0.124, 0.002, 0]); [-0.124].forEach(function (x) { b.add('root', 'plastic', 'mreGreen', K.box(0.012, 0.004, 0.172), [x, 0.002, 0]); });
      stencil(L, 'MEAL, READY-TO-EAT', 0.012, [0, 0.0212, -0.02], FLAT); stencil(L, 'MRE', 0.026, [0, 0.0212, 0.035], FLAT);
    } else if (it === 'waterBottle') { // olive canteen lying down, black cap on a strap
      b.add('root', 'paint', 'od', K.cyl(0.042, 0.2, 10), [0, 0.042, 0], X);
      b.add('root', 'paint', 'od', K.cyl(0.042, 0.03, 10, 0.016), [0.115, 0.042, 0], [0, -PI / 2, 0]);
      b.pivot('cap', 'root', [0.14, 0.042, 0]); b.add('cap', 'polymer', 'black', K.cyl(0.018, 0.02, 8), [0, 0, 0], X); // 2026-11-28: the cap on its own pivot (food.js twists it off)
      b.add('root', 'cloth', 'black', K.box(0.15, 0.002, 0.012), [0.06, 0.0855, 0], null, { noWear: true });
      stencil(L, 'WATER', 0.016, [-0.03, 0.042, 0.0424]);
    } else if (it === 'ledPicture') { // rugged olive frame standing on its foot, the picture lit
      b.add('root', 'polymer', 'od', K.box(0.15, 0.12, 0.016, 0.004), [0, 0.065, 0], [-0.12, 0, 0]);
      b.add('root', 'polymer', 'black', K.box(0.04, 0.012, 0.05), [0, 0.006, -0.01]);
      screenPlane(L, photoMat(false), 0.13, 0.1, [0, 0.0655, 0.0091], [-0.12, 0, 0]);
    } else if (it === 'book') { // olive cloth-covered book lying flat, plain cover
      b.add('root', 'cloth', 'od', K.box(0.18, 0.032, 0.13, 0.002), [0, 0.016, 0]);
      b.add('root', 'plastic', 'medCream', K.box(0.172, 0.026, 0.124), [0.004, 0.016, 0], null, { noWear: true }); // the page block
      b.add('root', 'cloth', 'od', K.box(0.18, 0.003, 0.13), [0, 0.0315, 0]); b.add('root', 'cloth', 'od', K.box(0.18, 0.003, 0.13), [0, 0.0015, 0]);
      b.add('root', 'cloth', 'od', K.box(0.006, 0.032, 0.132, 0.002), [-0.088, 0.016, 0]); // the spine
    } else { // polished gold medallion on a fine chain, coiled
      sunAmulet(b, L, 'steel', 'gold', 0.022);
      b.add('root', 'steel', 'gold', new THREE.TorusGeometry(0.04, 0.0009, 3, 12).toNonIndexed(), [0, 0.0009, -0.062], [PI / 2, 0, 0], { scale: [1, 0.7, 1] }); // the fine chain, lying in a loop
    }
  }
  function valuableB(b, L, sp) { // Worn: old and used, scuffed, patched
    var it = sp.item;
    if (it === 'brokenHolo') { // salvaged handheld: split case, one corner of the screen still flickering, a cut lead (like the Holographic Screen B)
      b.add('root', 'scorch', 'soot', K.box(0.13, 0.018, 0.08, 0.004), [0, 0.009, 0]);
      b.add('root', 'plastic', 'black', K.box(0.09, 0.002, 0.06), [-0.012, 0.0185, 0]);
      b.add('root', 'plasma', 'plasma', K.box(0.035, 0.0015, 0.028), [-0.035, 0.0196, -0.014]);
      b.add('root', 'mangled', 'scrap', K.box(0.05, 0.006, 0.08, 0.001), [0.05, 0.02, 0], [0, 0, 0.25]); // the back cover sprung loose
      b.add('root', 'plastic', 'cableRed', K.cyl(0.002, 0.05, 5), [0.085, 0.004, 0.02], [0, PI / 2 + 0.5, 0]);
    } else if (it === 'mre') { // torn-open pouch, the inner bag showing, a plastic spoon
      b.add('root', 'plastic', 'mreGreen', K.box(0.22, 0.022, 0.17, 0.008), [-0.02, 0.011, 0]);
      b.add('root', 'mangled', 'mreGreen', K.box(0.05, 0.004, 0.17, 0.001), [0.11, 0.016, 0], [0, 0, -0.5]); // the torn flap
      b.add('root', 'plastic', 'cardboard', K.box(0.1, 0.016, 0.1, 0.004), [0.07, 0.012, -0.01], [0, 0.2, 0]); // the inner bag sliding out
      b.add('root', 'plastic', 'sciWhite', K.box(0.13, 0.003, 0.012, 0.001), [0.0, 0.024, 0.05], [0, -0.3, 0]); // the spoon handle
      b.add('root', 'plastic', 'sciWhite', K.box(0.03, 0.004, 0.02, 0.003), [0.07, 0.025, 0.07], [0, -0.3, 0]); // its bowl
      stencil(L, 'MRE', 0.024, [-0.06, 0.0222, 0.0], FLAT);
    } else if (it === 'waterBottle') { // dented steel bottle, tape on it, a steel cap
      b.add('root', 'steel', 'steel', K.cyl(0.036, 0.2, 9), [0, 0.036, 0], [0, PI / 2, 0.15]);
      b.add('root', 'steel', 'steel', K.cyl(0.036, 0.03, 9, 0.015), [0.115, 0.036, 0], [0, -PI / 2, 0]);
      b.pivot('cap', 'root', [0.14, 0.036, 0]); b.add('cap', 'steel', 'black', K.cyl(0.016, 0.022, 8), [0, 0, 0], X); // 2026-11-28: the cap on its own pivot (food.js twists it off)
      b.add('root', 'cloth', 'shivTape', K.cyl(0.0375, 0.03, 9), [-0.04, 0.036, 0], X, { noWear: true });
    } else if (it === 'ledPicture') { // frame lying face up, glass cracked, the picture dim
      b.add('root', 'rusty', 'scrap', K.box(0.15, 0.014, 0.12, 0.003), [0, 0.007, 0]);
      screenPlane(L, photoMat(true), 0.13, 0.1, [0, 0.0145, 0], [-PI / 2, 0, 0]);
      b.add('root', 'glass', 'sciWhite', K.box(0.13, 0.002, 0.1), [0, 0.0155, 0]);
      b.add('root', 'paint', 'sciWhite', K.box(0.09, 0.0006, 0.0012), [0.01, 0.0168, 0.01], [0, 0.7, 0], { noWear: true });
    } else if (it === 'book') { // oxblood cover, worn corners, dog-eared pages
      b.add('root', 'cloth', 'oxblood', K.box(0.18, 0.003, 0.13), [0, 0.0315, 0], [0, 0, 0.02]);
      b.add('root', 'plastic', 'medCream', K.box(0.172, 0.026, 0.124), [0.004, 0.016, 0], null, { noWear: true });
      b.add('root', 'cloth', 'oxblood', K.box(0.18, 0.003, 0.13), [0, 0.0015, 0]);
      b.add('root', 'cloth', 'oxblood', K.box(0.006, 0.032, 0.132, 0.002), [-0.088, 0.016, 0]);
      b.add('root', 'plastic', 'medCream', K.box(0.02, 0.002, 0.02), [0.08, 0.029, 0.052], [0.3, 0.78, 0], { noWear: true }); // a folded corner
    } else { // tarnished gold medallion on a knotted cord
      sunAmulet(b, L, 'rusty', 'gold', 0.022);
      b.add('root', 'cloth', 'cardboard', new THREE.TorusGeometry(0.04, 0.0018, 3, 12).toNonIndexed(), [0, 0.0018, -0.062], [PI / 2, 0, 0], { noWear: true, scale: [1, 0.7, 1] });
    }
  }
  function valuableC(b, L, sp) { // LysCo consumer goods where they fit (slate, orange, wordmark); the MRE stays green, the Book a plain colour
    var it = sp.item;
    if (it === 'brokenHolo') { // slim slate LysCo handheld, the screen cracked with a flickering band
      b.add('root', 'plastic', 'lysBody', K.box(0.13, 0.012, 0.08, 0.008), [0, 0.006, 0]);
      b.add('root', 'plastic', 'black', K.box(0.11, 0.002, 0.066), [0, 0.0125, 0]);
      b.add('root', 'plasma', 'plasma', K.box(0.1, 0.0015, 0.008), [0, 0.0136, 0.012]);
      b.add('root', 'paint', 'sciWhite', K.box(0.06, 0.0006, 0.0012), [0.02, 0.0142, -0.01], [0, 0.5, 0], { noWear: true });
      b.add('root', 'plastic', 'lysSafety', K.box(0.004, 0.008, 0.02), [-0.066, 0.006, 0]);
      LysKit.mark(b, 'root', 1, 0.065, 0.006, 0, 0.005, 0);
    } else if (it === 'mre') { // the green pouch with a flameless heater pack strapped to it
      b.add('root', 'plastic', 'mreGreen', K.box(0.26, 0.02, 0.17, 0.008), [0, 0.01, 0]);
      b.add('root', 'paint', 'cardboard', K.box(0.12, 0.012, 0.07, 0.003), [0.04, 0.026, -0.03]);
      b.add('root', 'cloth', 'black', K.box(0.012, 0.036, 0.175), [0.04, 0.018, 0], null, { noWear: true });
      stencil(L, 'MRE', 0.026, [-0.07, 0.0212, 0.04], FLAT); L.push(label('HEATER', 0.01, [0.04, 0.0322, -0.03], FLAT, 'black', null));
    } else if (it === 'waterBottle') { // clear LysCo bottle of water, orange cap, slate sleeve
      b.add('root', 'glass', 'sciWhite', K.cyl(0.035, 0.2, 10), [0, 0.035, 0], X);
      b.add('root', 'plastic', 'water', K.cyl(0.031, 0.17, 10), [-0.012, 0.031, 0], X);
      b.add('root', 'glass', 'sciWhite', K.cyl(0.035, 0.025, 10, 0.014), [0.112, 0.035, 0], [0, -PI / 2, 0]);
      b.pivot('cap', 'root', [0.135, 0.035, 0]); b.add('cap', 'plastic', 'lysSafety', K.cyl(0.016, 0.02, 8), [0, 0, 0], X); // 2026-11-28: the cap on its own pivot
      b.add('root', 'plastic', 'lysBody', K.cyl(0.0355, 0.06, 10), [-0.04, 0.035, 0], X);
      LysKit.mark(b, 'root', 'up', 0.0712, 0, 0, 0.009, PI / 2);
    } else if (it === 'ledPicture') { // slate LysCo frame on a stand, the picture lit
      b.add('root', 'plastic', 'lysBody', K.box(0.15, 0.12, 0.01, 0.006), [0, 0.064, 0], [-0.15, 0, 0]);
      b.add('root', 'plastic', 'lysBody', K.box(0.012, 0.07, 0.006), [0, 0.034, -0.03], [0.5, 0, 0]);
      screenPlane(L, photoMat(false), 0.136, 0.104, [0, 0.0645, 0.0056], [-0.15, 0, 0]);
      b.add('root', 'plastic', 'lysSafety', K.box(0.02, 0.004, 0.004), [0.055, 0.0105, 0.0105]);
    } else if (it === 'book') { // navy cover, plain, a ribbon marker
      b.add('root', 'cloth', 'cableBlue', K.box(0.18, 0.003, 0.13), [0, 0.0315, 0]);
      b.add('root', 'plastic', 'medCream', K.box(0.172, 0.026, 0.124), [0.004, 0.016, 0], null, { noWear: true });
      b.add('root', 'cloth', 'cableBlue', K.box(0.18, 0.003, 0.13), [0, 0.0015, 0]);
      b.add('root', 'cloth', 'cableBlue', K.box(0.006, 0.032, 0.132, 0.002), [-0.088, 0.016, 0]);
      b.add('root', 'cloth', 'lysSafety', K.box(0.006, 0.0015, 0.024), [0.02, 0.001, 0.075], null, { noWear: true }); // the ribbon marker's end
    } else { // the gold medallion in an open keepsake box
      b.add('root', 'plastic', 'lysBody', K.box(0.075, 0.018, 0.075, 0.004), [0, 0.009, 0]);
      b.pivot('lid', 'root', [0, 0.018, -0.0375]);
      b.add('lid', 'plastic', 'lysBody', K.box(0.075, 0.006, 0.075, 0.003), [0, 0.035, -0.003], [-PI / 2 - 0.25, 0, 0]);
      b.add('root', 'cloth', 'black', K.box(0.066, 0.002, 0.066), [0, 0.0185, 0], null, { noWear: true });
      b.pivot('sun', 'root', [0, 0.0185, 0.004]);
      var sb = { add: function (pv, kd, cl, geo, pos, rot, o) { b.add('sun', kd, cl, geo, pos, rot, o); } };
      sunAmulet(sb, L, 'steel', 'gold', 0.019);
    }
  }


  // ================= FLASHLIGHTS (R370c) =================
  // Lying on the floor, the beam end toward +x. XR turns a K.cyl to lie along x with its rTop end at +x.
  var XR = [0, -PI / 2, 0];
  function lensCol(it) { return it === 'blueTint' ? 0x6f9ee8 : it === 'darksights' ? 0x2c4a3a : 0xf3e7c4; }
  // A round torch: body from x0 to x1 (radius r), a head from x1 to x2 flaring to rh, a lens, a tail cap. y = axis height.
  function torch(b, o) {
    var y = o.y, mid = (o.x0 + o.x1) / 2;
    b.add('root', o.kind, o.col, K.cyl(o.r, o.x1 - o.x0, 10), [mid, y, 0], XR);
    b.add('root', o.kind, o.headCol || o.col, K.cyl(o.r, o.x2 - o.x1, 12, o.rh), [(o.x1 + o.x2) / 2, y, 0], XR);
    b.add('root', o.ringKind || 'steel', o.ringCol || 'steel', K.cyl(o.rh * 1.04, 0.008, 12), [o.x2 - 0.004, y, 0], XR);
    b.add('root', 'porcelain', o.lens, K.cyl(o.rh * 0.9, 0.003, 12), [o.x2 + 0.0005, y, 0], XR, { noWear: true });
    b.add('root', 'polymer', 'black', K.cyl(o.r * 1.08, 0.022, 10), [o.x0 - 0.009, y, 0], XR);
    if (o.grip) b.add('root', o.grip[0], o.grip[1], K.cyl(o.r * 1.06, o.grip[2], 10), [o.grip[3], y, 0], XR);
    b.add('root', 'polymer', o.switchCol || 'black', K.box(0.016, 0.006, 0.01, 0.002), [mid + 0.01, y + o.r, 0]);
  }
  function scavPipe(b, L, it) { // a pipe torch: rusty pipe, a can for a head, rag wraps, the red hand
    torch(b, { y: 0.03, x0: -0.11, x1: 0.05, x2: 0.1, r: 0.019, rh: 0.03, kind: 'rusty', col: 'scrap', headCol: 'soot', ringKind: 'rusty', ringCol: 'scrap', lens: lensCol(it) });
    pirateWraps(b, 0.019, [-0.06, 0.0], 0.03);
    hand(b, 0.024, [0.075, 0.03, 0.0255], [0, 0, 0]);
  }
  function scavCell(b, L, it) { // a lamp head taped onto a rusty cell, a loop of wire between them
    b.add('root', 'rusty', 'scrap', K.box(0.12, 0.05, 0.05, 0.004), [-0.03, 0.025, 0]);
    b.add('root', 'steel', 'steel', K.cyl(0.008, 0.01, 8), [-0.095, 0.025, 0], XR);
    b.add('root', 'paint', 'soot', K.cyl(0.026, 0.05, 12, 0.032), [0.055, 0.032, 0], XR);
    b.add('root', 'porcelain', lensCol(it), K.cyl(0.029, 0.003, 12), [0.081, 0.032, 0], XR, { noWear: true });
    [-0.01, 0.045].forEach(function (x) { b.add('root', 'cloth', 'shivTape', K.box(0.016, 0.066, 0.066), [x, 0.03, 0], null, { noWear: true }); });
    b.add('root', 'polymer', 'cableRed', K.box(0.07, 0.004, 0.004), [-0.02, 0.054, 0.012], [0, 0, 0.12]);
    hand(b, 0.022, [-0.05, 0.025, 0.0255], [0, 0, 0]);
  }
  // 2026-11-21 (Laurent, a reference photo of a boxy tactical light): the XLS-5 Narrow and Wide as a flat black block lying on its back, beam end +x:
  // a long body with three ribs on top, a deeper head at the front with two round lenses side by side, a mode slider plate with three marks
  // on the head's top, a round side button, a port cover, a rear switch block and a clip loop at the back. The Wide has a broader head and
  // bigger lenses, the Narrow smaller, deeper-set lenses [CLAUDE: sizes]. No maker's name (the stencil is the game's XLS-5).
  // The lens middle (between the two lenses) is CONFIG.attachments.gunLight.lens for the gun light.
  function xlsBox(b, L, it, ln) {
    var wide = it === 'xls5Wide', X = XLSBOX, hw = wide ? X.headWide : X.head, lr = wide ? X.lensWide : X.lens;
    var y = X.h / 2, x0 = -X.len / 2, xh = X.len / 2 - X.headLen;           // body from x0, the head from xh to the front
    var dark = 0x2a2c2e, mark = 0x8c9296;
    b.add('root', 'paint', 'black', K.box(X.len - X.headLen, X.h, X.w, 0.004), [(x0 + xh) / 2, y, 0]);                       // the body
    b.add('root', 'paint', 'black', K.box(X.headLen, X.hh, hw, 0.004), [xh + X.headLen / 2, X.hh / 2, 0]);                   // the head, a little taller and wider
    b.add('root', 'steel', dark, K.box(0.004, X.hh * 0.82, hw * 0.92, 0.001), [X.len / 2 + 0.001, X.hh / 2, 0]);               // the front face plate
    [-1, 1].forEach(function (sz) {                                                                                             // two lenses side by side
      var z = sz * hw * 0.25;
      b.add('root', 'steel', 'steel', K.cyl(lr * 1.18, 0.004, 14), [X.len / 2 + 0.003, X.hh / 2, z], XR);                       // bezel
      b.add('root', 'paint', dark, K.cyl(lr, wide ? 0.002 : 0.004, 14), [X.len / 2 + 0.004, X.hh / 2, z], XR);                   // reflector well (deeper on the Narrow)
      b.add('root', 'porcelain', ln, K.cyl(lr * 0.92, 0.002, 14), [X.len / 2 + (wide ? 0.0052 : 0.0042), X.hh / 2, z], XR, { noWear: true }); // the lens
    });
    [-0.008, 0, 0.008].forEach(function (z) { b.add('root', 'paint', 'black', K.box(0.05, 0.003, 0.0035, 0.001), [x0 + 0.035, X.h + 0.0012, z]); }); // three ribs on top
    b.add('root', 'steel', dark, K.box(0.026, 0.003, X.w * 0.5, 0.001), [xh - 0.016, X.h + 0.0012, -X.w * 0.12]);               // mode slider plate
    b.add('root', 'polymer', 'black', K.box(0.006, 0.004, 0.006, 0.001), [xh - 0.022, X.h + 0.003, -X.w * 0.12]);              // its knob
    [-0.024, -0.017, -0.01].forEach(function (dx) { b.add('root', 'paint', mark, K.box(0.0035, 0.0008, 0.0035), [xh + dx, X.h + 0.0029, X.w * 0.2], null, { noWear: true }); }); // three mode marks
    b.add('root', 'paint', mark, K.box(0.008, 0.0008, 0.0012), [xh + X.headLen * 0.5, X.hh + 0.0004, 0], null, { noWear: true }); // a warning mark on the head
    b.add('root', 'polymer', 'black', K.cyl(0.0055, 0.004, 12), [xh - 0.004, y, X.w / 2 + 0.002], [PI / 2, 0, 0]);              // round side button
    b.add('root', 'steel', 'steel', K.cyl(0.0062, 0.0015, 12), [xh - 0.004, y, X.w / 2 + 0.0005], [PI / 2, 0, 0]);              // its ring
    b.add('root', 'steel', dark, K.box(0.022, X.h * 0.55, 0.002, 0.0008), [xh + X.headLen * 0.45, X.hh * 0.42, hw / 2 + 0.0008]); // port cover on the head's side
    b.add('root', 'steel', dark, K.box(0.016, X.h * 0.6, 0.003, 0.001), [x0 + 0.014, y, -X.w / 2 - 0.0012]);                   // rear switch block
    [-0.003, 0.003].forEach(function (dx) { b.add('root', 'polymer', 'black', K.box(0.004, 0.004, 0.002), [x0 + 0.014 + dx, y, -X.w / 2 - 0.003]); });
    b.add('root', 'steel', 'steel', K.box(0.004, 0.006, X.w * 0.6, 0.001), [x0 + 0.004, X.h + 0.002, 0]);                     // clip loop at the back
    b.add('root', 'paint', 'black', K.box(0.004, X.h * 0.8, X.w * 0.86, 0.002), [x0 - 0.0015, y, 0]);                         // the tail plate
    stencil(L, wide ? 'XLS-5 W' : 'XLS-5', 0.007, [x0 + X.len * 0.42, y, X.w / 2 + 0.0006], null);
  }
  var XLSBOX = { len: 0.13, w: 0.044, h: 0.026, headLen: 0.032, hh: 0.03, head: 0.048, headWide: 0.056, lens: 0.0085, lensWide: 0.0115 };
  function lightA(b, L, sp) { // Military issue
    var it = sp.item, ln = lensCol(it);
    if (it === 'scavLight') scavPipe(b, L, it);
    else if (it === 'xls5Narrow' || it === 'xls5Wide') { xlsBox(b, L, it, ln); } // 2026-11-21 (Laurent's reference photo): a flat boxy twin-lens light, no longer a torch
    else if (it === 'blueTint') { // angle-head army torch lying on its back, the head and blue lens facing up
      b.add('root', 'paint', 'btGrey', K.box(0.13, 0.04, 0.045, 0.005), [0, 0.02, 0]); // 2026-11-17 (Laurent): dark grey, was olive drab
      b.add('root', 'paint', 'btGrey', K.cyl(0.024, 0.03, 10), [0.045, 0.055, 0], UP);
      b.add('root', 'steel', 'steel', K.cyl(0.026, 0.006, 10), [0.045, 0.071, 0], UP);
      b.add('root', 'porcelain', ln, K.cyl(0.022, 0.003, 10), [0.045, 0.0745, 0], UP, { noWear: true });
      b.add('root', 'steel', 'black', K.box(0.07, 0.004, 0.012), [-0.02, 0.042, -0.012]);
      b.add('root', 'polymer', 'black', K.box(0.014, 0.008, 0.014, 0.002), [-0.02, 0.043, 0.012]);
      stencil(L, 'US-BT', 0.01, [-0.03, 0.02, 0.0226], null);
    } else if (it === 'hdWorklite') { // hazard-yellow flood panel face up, black carry handle
      b.add('root', 'paint', 'hazard', K.box(0.18, 0.045, 0.12, 0.006), [0, 0.0225, 0]);
      b.add('root', 'porcelain', ln, K.box(0.15, 0.003, 0.09), [0, 0.0465, 0], null, { noWear: true });
      b.add('root', 'steel', 'black', K.box(0.16, 0.004, 0.006), [0, 0.0475, 0.015]); b.add('root', 'steel', 'black', K.box(0.16, 0.004, 0.006), [0, 0.0475, -0.015]);
      [-0.08, 0.08].forEach(function (x) { b.add('root', 'polymer', 'black', K.box(0.012, 0.03, 0.014), [x, 0.06, -0.05]); });
      b.add('root', 'polymer', 'black', K.box(0.172, 0.012, 0.016, 0.004), [0, 0.078, -0.05]);
      stencil(L, 'HD', 0.016, [0.06, 0.0225, 0.0605], null);
    } else if (it === 'dssSpot') { // lantern spotlight: a big round head, a box body, a top handle
      b.add('root', 'paint', 'black', K.box(0.1, 0.08, 0.09, 0.008), [-0.03, 0.04, 0]);
      b.add('root', 'paint', 'od', K.cyl(0.045, 0.06, 14, 0.06), [0.05, 0.06, 0], XR);
      b.add('root', 'steel', 'steel', K.cyl(0.062, 0.01, 14), [0.078, 0.06, 0], XR);
      b.add('root', 'porcelain', ln, K.cyl(0.055, 0.003, 14), [0.0835, 0.06, 0], XR, { noWear: true });
      [-0.07, 0.01].forEach(function (x) { b.add('root', 'polymer', 'black', K.box(0.012, 0.03, 0.02), [x, 0.095, 0]); });
      b.add('root', 'polymer', 'black', K.box(0.1, 0.014, 0.022, 0.004), [-0.03, 0.115, 0]);
      stencil(L, 'DSS', 0.016, [-0.03, 0.04, 0.0455], null);
    } else { // Darksights: a monocular on a head strap, a gold band
      b.add('root', 'polymer', 'black', K.cyl(0.02, 0.1, 10), [0, 0.022, 0], XR);
      b.add('root', 'polymer', 'black', K.cyl(0.02, 0.03, 10, 0.026), [0.065, 0.026, 0], XR);
      b.add('root', 'glass', 'sciDark', K.cyl(0.024, 0.004, 10), [0.081, 0.026, 0], XR);
      b.add('root', 'porcelain', ln, K.cyl(0.022, 0.002, 10), [0.0795, 0.026, 0], XR, { noWear: true });
      b.add('root', 'cloth', 'black', K.cyl(0.022, 0.025, 10, 0.017), [-0.062, 0.022, 0], XR, { noWear: true });
      b.add('root', 'paint', rarityHex('prime'), K.cyl(0.0205, 0.012, 10), [0.02, 0.022, 0], XR);
      b.add('root', 'cloth', 'od', K.box(0.012, 0.004, 0.16), [-0.02, 0.002, 0], null, { noWear: true });
      b.add('root', 'cloth', 'od', K.box(0.14, 0.004, 0.012), [-0.02, 0.002, 0.075], null, { noWear: true });
      b.add('root', 'cloth', 'od', K.box(0.14, 0.004, 0.012), [-0.02, 0.002, -0.075], null, { noWear: true });
    }
  }
  function lightB(b, L, sp) { // LysCo line
    var it = sp.item, ln = lensCol(it);
    if (it === 'scavLight') scavCell(b, L, it);
    else if (it === 'xls5Narrow' || it === 'xls5Wide') {
      var wide = it === 'xls5Wide';
      torch(b, wide ? { y: 0.036, x0: -0.1, x1: 0.03, x2: 0.09, r: 0.016, rh: 0.036, kind: 'paint', col: 'lysBody', ringKind: 'paint', ringCol: 'lysSafety', lens: ln, grip: ['polymer', 'black', 0.05, -0.05], switchCol: 'lysSafety' }
                    : { y: 0.02, x0: -0.13, x1: 0.09, x2: 0.12, r: 0.014, rh: 0.019, kind: 'paint', col: 'lysBody', ringKind: 'paint', ringCol: 'lysSafety', lens: ln, grip: ['polymer', 'black', 0.07, -0.06], switchCol: 'lysSafety' });
      LysKit.mark(b, 'root', 'up', wide ? 0.052 : 0.034, 0.0, 0, 0.008, PI / 2);
    } else if (it === 'blueTint') { // slate torch with a blue band and a blue lens
      torch(b, { y: 0.024, x0: -0.1, x1: 0.06, x2: 0.1, r: 0.017, rh: 0.024, kind: 'paint', col: 'lysBody', ringKind: 'paint', ringCol: 'cableBlue', lens: ln, grip: ['paint', 'cableBlue', 0.02, -0.02], switchCol: 'lysSafety' });
      LysKit.mark(b, 'root', 'up', 0.041, 0, 0, 0.008, PI / 2);
    } else if (it === 'hdWorklite') { // slate panel in an orange cage, on fold-out feet
      b.add('root', 'paint', 'lysBody', K.box(0.17, 0.04, 0.11, 0.006), [0, 0.032, 0]);
      b.add('root', 'porcelain', ln, K.box(0.14, 0.003, 0.08), [0, 0.0535, 0], null, { noWear: true });
      [-0.05, 0, 0.05].forEach(function (x) { b.add('root', 'paint', 'lysSafety', K.box(0.006, 0.008, 0.11), [x, 0.058, 0]); });
      b.add('root', 'paint', 'lysSafety', K.box(0.17, 0.008, 0.006), [0, 0.058, 0.052]); b.add('root', 'paint', 'lysSafety', K.box(0.17, 0.008, 0.006), [0, 0.058, -0.052]);
      [-0.07, 0.07].forEach(function (x) { b.add('root', 'steel', 'steel', K.box(0.012, 0.012, 0.13), [x, 0.006, 0]); });
      LysKit.mark(b, 'root', 1, 0.0855, 0.032, 0, 0.012, 0);
    } else if (it === 'dssSpot') { // slate spotlight with an orange pistol grip
      b.add('root', 'paint', 'lysBody', K.cyl(0.035, 0.1, 12), [-0.02, 0.06, 0], XR);
      b.add('root', 'paint', 'lysBody', K.cyl(0.035, 0.05, 14, 0.06), [0.055, 0.06, 0], XR);
      b.add('root', 'paint', 'lysSafety', K.cyl(0.062, 0.01, 14), [0.083, 0.06, 0], XR);
      b.add('root', 'porcelain', ln, K.cyl(0.055, 0.003, 14), [0.0885, 0.06, 0], XR, { noWear: true });
      b.add('root', 'polymer', 'lysSafety', K.box(0.03, 0.05, 0.026, 0.006), [-0.035, 0.025, 0], [0, 0, -0.25]);
      b.add('root', 'polymer', 'black', K.box(0.008, 0.016, 0.01), [-0.012, 0.03, 0]);
      LysKit.mark(b, 'root', 'up', 0.0955, 0, 0, 0.01, PI / 2);
    } else { // Darksights: binocular goggles on a flip mount
      [-0.024, 0.024].forEach(function (z) {
        b.add('root', 'polymer', 'black', K.cyl(0.016, 0.07, 10), [0, 0.018, z], XR);
        b.add('root', 'glass', 'sciDark', K.cyl(0.018, 0.004, 10), [0.036, 0.018, z], XR);
        b.add('root', 'porcelain', ln, K.cyl(0.016, 0.002, 10), [0.0345, 0.018, z], XR, { noWear: true });
        b.add('root', 'cloth', 'black', K.cyl(0.017, 0.016, 10, 0.014), [-0.042, 0.018, z], XR, { noWear: true });
      });
      b.add('root', 'paint', 'lysBody', K.box(0.04, 0.02, 0.03, 0.004), [0, 0.03, 0]);
      b.add('root', 'paint', 'lysSafety', K.box(0.012, 0.03, 0.02, 0.003), [-0.02, 0.05, 0]);
      b.add('root', 'paint', rarityHex('prime'), K.box(0.042, 0.004, 0.032), [0, 0.0405, 0]);
      LysKit.mark(b, 'root', 1, 0.0201, 0.03, 0, 0.007, 0);
    }
  }

  // ---- Darksights loops (R371, Laurent: "loop twice", more sci-fi). Lying on the floor, lenses toward +x, the strap behind. ----
  var NVG = 0x5ee08c; // night-vision green glow [CLAUDE]
  function nvLens(b, x, y, z, r, lean) { // a glowing rim round a dark lens: an emissive disk, the dark lens just in front (lean: one disk less)
    b.add('root', 'plasma', NVG, K.cyl(r, 0.002, 6), [x, y, z], XR, { noWear: true });
    b.add('root', lean ? 'porcelain' : 'glass', lean ? 0x1e3328 : 'sciDark', K.cyl(r * 0.78, 0.003, 6), [x + 0.0015, y, z], XR, lean ? { noWear: true } : undefined);
    if (!lean) b.add('root', 'porcelain', 0x1e3328, K.cyl(r * 0.7, 0.002, 6), [x + 0.001, y, z], XR, { noWear: true });
  }
  function strap(b, y) {
    [-0.045, 0.045].forEach(function (z) { b.add('root', 'cloth', 'black', K.box(0.09, 0.004, 0.014), [-0.075, 0.002, z], [0, z > 0 ? -0.35 : 0.35, 0], { noWear: true }); });
    b.add('root', 'cloth', 'black', K.box(0.014, 0.004, 0.08), [-0.12, 0.002, 0], null, { noWear: true });
  }
  function nvLoop1(b, L) {
    var y = 0.022;
    b.add('root', 'paint', 'lysBody', K.box(0.05, 0.032, 0.11, 0.006), [0, y, 0]);
    b.add('root', 'paint', 'sciWhite', K.box(0.02, 0.01, 0.112), [0.016, y + 0.018, 0]);
    [-0.026, 0.026].forEach(function (z) {
      b.add('root', 'polymer', 'sciDark', K.cyl(0.017, 0.03, 6, 0.019), [0.038, y, z], XR);
      nvLens(b, 0.054, y, z, 0.019);
      b.add('root', 'cloth', 'black', K.cyl(0.017, 0.014, 6, 0.02), [-0.031, y, z], XR, { noWear: true });
    });
    b.add('root', 'paint', 'lysBody', K.box(0.034, 0.022, 0.016), [-0.004, y - 0.004, 0.063]);
    b.add('root', 'plasma', NVG, K.box(0.006, 0.004, 0.002), [0.008, y + 0.002, 0.0715], null, { noWear: true });
    b.add('root', 'paint', 'lysSafety', K.box(0.016, 0.026, 0.022), [-0.01, y + 0.026, 0]);
    b.add('root', 'steel', 'steel', K.cyl(0.005, 0.03, 6), [-0.01, y + 0.036, 0]);
    b.add('root', 'paint', rarityHex('prime'), K.box(0.052, 0.003, 0.012), [0, y + 0.0165, 0.04]);
    strap(b, y);
  }
  function nvLoop2(b, L) {
    var y = 0.024;
    // wraparound visor: a centre block and two cheek plates turned back
    b.add('root', 'paint', 'lysBody', K.box(0.048, 0.034, 0.06, 0.007), [0, y, 0]);
    [-1, 1].forEach(function (sd) {
      b.add('root', 'paint', 'lysBody', K.box(0.044, 0.03, 0.04), [-0.004, y - 0.001, sd * 0.045], [0, sd * 0.28, 0]);
      b.add('root', 'paint', 'sciWhite', K.box(0.03, 0.004, 0.034), [-0.004, y + 0.0155, sd * 0.045], [0, sd * 0.28, 0]);
      var z = sd * 0.028;
      b.add('root', 'polymer', 'sciDark', K.cyl(0.016, 0.022, 6, 0.019), [0.034, y, z], XR);
      b.add('root', 'steel', 'steel', K.cyl(0.0205, 0.005, 6), [0.047, y, z], XR);
      nvLens(b, 0.0505, y, z, 0.018, true);
      b.add('root', 'cloth', 'black', K.box(0.014, 0.03, 0.03, 0), [-0.031, y, z], null, { noWear: true });
    });
    // brow: white plate with a glowing sensor slit
    b.add('root', 'paint', 'sciWhite', K.box(0.016, 0.012, 0.07), [0.02, y + 0.018, 0]);
    b.add('root', 'plasma', NVG, K.box(0.002, 0.003, 0.05), [0.0285, y + 0.018, 0], null, { noWear: true });
    // cooling fins and the orange flip mount
    [-0.01, 0.0].forEach(function (x) { b.add('root', 'steel', 'sciDark', K.box(0.003, 0.008, 0.04), [x, y + 0.021, 0]); });
    b.add('root', 'paint', 'lysSafety', K.box(0.014, 0.022, 0.024), [-0.022, y + 0.026, 0]);
    b.add('root', 'steel', 'steel', K.box(0.008, 0.008, 0.034), [-0.022, y + 0.034, 0]);
    // side power cell with a status light
    b.add('root', 'paint', 'lysBody', K.box(0.034, 0.02, 0.014), [-0.02, y - 0.008, 0.08]);
    b.add('root', 'plasma', NVG, K.box(0.006, 0.004, 0.002), [-0.008, y - 0.004, 0.0875], null, { noWear: true });
    b.add('root', 'paint', rarityHex('prime'), K.box(0.05, 0.0025, 0.01), [0, y + 0.0175, -0.022]);
    LysKit.mark(b, 'root', 1, 0.024, y - 0.004, 0, 0.007, 0);
    strap(b, y);
  }
  function lightC(b, L, sp) { if (sp.item === 'darksights') nvLoop1(b, L); else lightB(b, L, sp); }
  function lightD(b, L, sp) { if (sp.item === 'darksights') nvLoop2(b, L); else lightB(b, L, sp); }
  // ---- 2026-11-16 (R415): armour, lying flat (x across the shoulders, z from the collar at -z to the hem at +z) ----
  var ARMOUR_TIER = { armourCommon: 0, armourUncommon: 1, armourRare: 2, armourEpic: 3, armourPrime: 4, pirateArmour1: 1, pirateArmour2: 2 };
  var PIRATE_ARMOUR = { pirateArmour1: true, pirateArmour2: true }; // 2026-11-16 (Laurent): always the B Pirate scrap look
  // 2026-11-16 (Laurent): Pirate Armour Level 2 in black, red and grey [CLAUDE split: black straps and chest plate, red pouches,
  // cord and top layer, grey steel side plates and studs; the rarity band and the red hand stay]. Missing keys = the usual B colours.
  // 2026-11-16 (Laurent): the Level 1 regular armours (TODO Common, TODO Uncommon) have a grey carrier instead of olive green
  var ARMOUR_COLOURS = { armourCommon: { strap: 0x55595b }, armourUncommon: { strap: 0x55595b },
    pirateArmour2: { strap: 0x141414, plate: 0x0f1011, side: 0x44484a, pouch: 0x7a1c16, cord: 0x8e2119, stud: 0x9a9fa2, top: 0x6e1a14 } };
  // R420 (Laurent): Scrap Armour, "made from mismatched pieces of scrap metal"; Scorched Iron, "made from melted metal". One look each
  // (options A and B show the same); the rarity colour is a small tag on a strap.
  // 2026-11-16 (Laurent): Scrap Armour in shades of grey only (was grey-green, hazard yellow, red, olive and brass); the rarity tag stays
  var SCRAP_GREYS = { rag: 0x262626, plate1: 0x3c3c3c, plate2: 0x666666, strip: 0x525252, side1: 0x1e1e1e, patch: 0x7c7c7c, side2: 0x2e2e2e, wire: 0x8a8a8a, bolt: 0x4a4a4a };
  function scrapRig(b, L, sp) {
    var rc = rarityHex(sp.rarity), G = SCRAP_GREYS;
    [-0.1, 0, 0.1].forEach(function (z, i) { b.add('root', 'cloth', G.rag, K.box(0.38, 0.01, 0.04), [0, 0.005, z], [0, (i - 1) * 0.06, 0]); });
    [-0.1, 0.1].forEach(function (x) { b.add('root', 'cloth', G.rag, K.box(0.06, 0.01, 0.12), [x, 0.008, -0.2]); });
    b.add('root', 'rusty', G.plate1, K.box(0.14, 0.018, 0.16, 0.004), [-0.06, 0.022, -0.01], [0, 0.12, 0.03]);       // mid-grey hull plate
    b.add('root', 'paint', G.plate2, K.box(0.12, 0.016, 0.12, 0.003), [0.07, 0.026, -0.04], [0.04, -0.2, -0.05]);  // a light grey panel
    b.add('root', 'mangled', G.strip, K.box(0.21, 0.014, 0.07, 0.003), [0.0, 0.02, 0.11], [0, 0.06, 0]);           // torn bare steel strip
    b.add('root', 'rusty', G.side1, K.box(0.06, 0.014, 0.13, 0.003), [-0.165, 0.016, 0.03], [0, -0.15, 0.1]);    // a dark grey side plate
    b.add('root', 'paint', G.patch, K.box(0.075, 0.012, 0.06, 0.003), [0.11, 0.038, 0.07], [0, 0.5, 0]);               // a pale grey patch on top
    b.add('root', 'rusty', G.side2, K.box(0.07, 0.012, 0.09, 0.003), [0.16, 0.016, -0.02], [0, 0.25, -0.12]);        // another side scrap
    [[-0.01, -0.06, 0.6], [0.04, 0.06, -0.5], [-0.09, 0.08, 0.3]].forEach(function (w) { b.add('root', 'steel', G.wire, K.box(0.09, 0.004, 0.004), [w[0], 0.036, w[1]], [0, w[2], 0]); }); // wire lashings
    [[-0.11, -0.07], [0.02, 0.06], [0.12, -0.08], [-0.03, 0.12]].forEach(function (q) { b.add('root', 'steel', G.bolt, K.box(0.01, 0.006, 0.01), [q[0], 0.036, q[1]]); }); // odd bolts
    b.add('root', 'paint', rc, K.box(0.03, 0.004, 0.014), [0.1, 0.012, -0.2], null, { noWear: true });
  }
  // 2026-11-16 (Laurent): Scorched Iron in darker grey with a damascus steel pattern on the plates (was sooty heat-marked steel);
  // the drips stay plain dark scorched steel and the glowing seams stay
  var SI = { plate: 0x2a2c2e, side: 0x232527, lump: 0x27292b, drip: 0x1a1b1c, strap: 0x121212 };
  function scorchedRig(b, L, sp) {
    var rc = rarityHex(sp.rarity);
    [-0.1, 0.1].forEach(function (x) { b.add('root', 'glove', SI.strap, K.box(0.065, 0.012, 0.12), [x, 0.008, -0.2]); }); // charred straps
    b.add('root', 'glove', SI.strap, K.box(0.36, 0.012, 0.05), [0, 0.006, 0.0]);
    b.add('root', 'damascus', SI.plate, K.box(0.25, 0.026, 0.21, 0.018), [0, 0.03, -0.01], [0.03, 0, -0.03]);           // the slumped chest plate
    b.add('root', 'damascus', SI.plate, K.box(0.2, 0.02, 0.06, 0.016), [0.01, 0.022, 0.11], [0.3, 0.05, 0]);            // its lower lip, sagged over
    [-1, 1].forEach(function (sd) { b.add('root', 'damascus', SI.side, K.box(0.08, 0.02, 0.13, 0.016), [sd * 0.16, 0.022, 0.0], [0, sd * 0.1, sd * 0.18]); }); // side plates fused on
    // drips of once-molten metal running down toward the hem, a few puddled blobs
    [[-0.08, 0.17, 0.07], [-0.01, 0.18, 0.09], [0.06, 0.165, 0.06], [0.11, 0.16, 0.05], [-0.17, 0.1, 0.06]].forEach(function (d) { // hanging past the hem
      b.add('root', 'scorch', SI.drip, K.cyl(0.015, d[2], 6, 0.007), [d[0], 0.012, d[1]], [0.25, 0, 0]);
    });
    [[0.08, 0.215], [-0.04, 0.23], [-0.1, 0.205]].forEach(function (q) { b.add('root', 'scorch', SI.drip, K.box(0.04, 0.008, 0.03), [q[0], 0.004, q[1]]); }); // puddled where it dripped
    [[-0.06, -0.04, 0.05], [0.07, 0.02, 0.04], [0.0, 0.06, 0.035]].forEach(function (q) { b.add('root', 'damascus', SI.lump, K.box(q[2], 0.012, q[2] * 0.8), [q[0], 0.046, q[1]], [0, q[0] * 6, 0]); }); // lumps on the plate
    // still-hot seams where the plates melted together
    b.add('root', 'ember', 'ember', K.box(0.004, 0.004, 0.14), [-0.12, 0.044, -0.01], [0, 0.1, 0], { noWear: true });
    b.add('root', 'ember', 'ember', K.box(0.12, 0.004, 0.004), [0.03, 0.044, 0.07], [0, -0.15, 0], { noWear: true });
    b.add('root', 'paint', rc, K.box(0.03, 0.004, 0.014), [0.1, 0.016, -0.2], null, { noWear: true });
  }
  function armourRig(b, L, sp, look) {
    if (sp.item === 'scrapArmour') return scrapRig(b, L, sp);
    if (sp.item === 'scorchedIron') return scorchedRig(b, L, sp);
    var t = ARMOUR_TIER[sp.item] || 0, rc = rarityHex(sp.rarity), pir = look === 'B' || !!PIRATE_ARMOUR[sp.item], TOP = [-PI / 2, 0, 0];
    var oc = ARMOUR_COLOURS[sp.item] || {};
    var strapK = pir ? 'glove' : 'cloth', strapC = oc.strap || (pir ? 'wrap' : (t >= 3 ? 'black' : 'od'));
    var plateK = pir ? 'rusty' : 'paint', plateC = oc.plate || (pir ? (t % 2 ? 'oxblood' : 'scrap') : 'black');
    var studC = oc.stud || 'brass';
    // carrier: a body panel (pirate: three leather straps across) and two shoulder straps toward the collar
    if (pir) { [-0.09, 0, 0.09].forEach(function (z) { b.add('root', strapK, strapC, K.box(0.4, 0.012, 0.045), [0, 0.006, z]); }); }
    else b.add('root', strapK, strapC, K.box(0.36, 0.024, 0.3, 0.008), [0, 0.012, 0]);
    [-0.1, 0.1].forEach(function (x) { b.add('root', strapK, strapC, K.box(0.07, pir ? 0.012 : 0.02, 0.12), [x, 0.01, -0.2]); });
    // chest plate, a band in the rarity colour along its top edge
    var py = pir ? 0.024 : 0.034;
    b.add('root', plateK, plateC, K.box(0.24, 0.02, 0.21, 0.012), [0, py, 0.01]);
    b.add('root', 'paint', rc, K.box(0.22, 0.004, 0.016), [0, py + 0.012, -0.075], null, { noWear: true });
    if (pir) {
      [[-0.1, -0.07], [0.1, -0.07], [-0.1, 0.09], [0.1, 0.09]].forEach(function (q) { b.add('root', 'steel', studC, K.box(0.012, 0.008, 0.012), [q[0], py + 0.012, q[1]]); });
      hand(b, 0.07, [0.03, py + 0.0105, 0.02], TOP);
      b.add('root', 'cloth', oc.cord || 'wrap', K.box(0.006, 0.026, 0.23), [-0.125, py, 0.01], null, { noWear: true });
    } else stencil(L, ['I', 'II', 'III', 'IV', 'V'][t], 0.03, [-0.06, py + 0.0105, 0.04], TOP);
    if (t >= 1) [-1, 1].forEach(function (sd) { // side plates
      b.add('root', plateK, oc.side || (pir ? 'scrap' : plateC), K.box(0.07, 0.016, 0.15, 0.008), [sd * 0.165, py - 0.004, 0.03], [0, 0, sd * 0.12]);
      if (pir) b.add('root', 'steel', studC, K.box(0.011, 0.006, 0.011), [sd * 0.165, py + 0.008, 0.03]);
    });
    if (t >= 2) [-0.09, 0, 0.09].forEach(function (x, i) { // pouches along the hem (pirate: a cord-tied scrap pouch)
      if (pir && i === 1) return;
      b.add('root', pir ? 'glove' : 'cloth', oc.pouch || (pir ? 'wrap' : 'od'), K.box(0.07, 0.045, 0.05, 0.006), [x, 0.03, 0.15]);
      if (!pir) b.add('root', 'cloth', 'black', K.box(0.072, 0.006, 0.02), [x, 0.054, 0.14], null, { noWear: true });
    });
    if (t >= 3) [-1, 1].forEach(function (sd) { // shoulder plates on the straps
      b.add('root', plateK, plateC, K.box(0.1, 0.016, 0.09, 0.01), [sd * 0.11, 0.03, -0.2], [0, sd * 0.15, sd * 0.1]);
      if (!pir) b.add('root', 'paint', rc, K.box(0.08, 0.004, 0.01), [sd * 0.11, 0.04, -0.16], [0, sd * 0.15, 0], { noWear: true }); // B stays under the 400-triangle budget
    });
    if (t >= 4) { // a second, heavier layer over the chest plate
      b.add('root', plateK, oc.top || (pir ? 'darkRed' : 'black'), K.box(0.18, 0.016, 0.11, 0.01), [0, py + 0.02, 0.05]);
      b.add('root', 'paint', rc, K.box(0.182, 0.004, 0.012), [0, py + 0.029, 0.005], null, { noWear: true });
    }
  }
  function armourA(b, L, sp) { armourRig(b, L, sp, 'A'); }
  function armourB(b, L, sp) { armourRig(b, L, sp, 'B'); }
  // ---- 2026-11-16 (Storage items, R403 to R406 + Black Bag): Claude's two looks, A Military issue and B Pirate salvage.
  // Sizes follow the grid footprint (CONFIG.loot.dropCell per cell), long side along x, front (latches, flaps) toward +z.
  // Every one carries a small tag or band in its rarity colour.
  function latch(b, x, y, z, pir) { // a draw latch on the front face (+z)
    b.add('root', pir ? 'steel' : 'steel', pir ? 'brass' : 'steel', K.box(0.03, 0.026, 0.008, 0.003), [x, y, z + 0.004]);
    b.add('root', pir ? 'rusty' : 'paint', pir ? 'scrap' : 'black', K.box(0.012, 0.014, 0.01), [x, y + 0.016, z + 0.003]);
  }
  function grip(b, x, y, z, w, pir) { // a carry handle lying along x on top of a lid at height y
    var k = pir ? 'glove' : 'polymer', c = pir ? 'wrap' : 'black';
    b.add('root', k, c, K.box(w, 0.016, 0.02, 0.006), [x, y + 0.026, z]);
    [-1, 1].forEach(function (sd) { b.add('root', 'steel', pir ? 'brass' : 'steel', K.box(0.014, 0.026, 0.016), [x + sd * (w / 2 - 0.004), y + 0.012, z]); });
  }
  function tagRarity(b, sp, w, pos, rot) { b.add('root', 'paint', rarityHex(sp.rarity), K.box(w, 0.004, 0.014), pos, rot, { noWear: true }); }
  function storageLook(b, L, sp, look) {
    var pir = look === 'B', it = sp.item, TOP = [-PI / 2, 0, 0];
    b.pivot('lid', 'root', [0, 0, 0]); // lid, flap or top parts (built in the item's own space; nothing moves them yet)
    if (it === 'leatherPouch') { // a flat leather pouch with a fold-over flap and a fastener
      var W = 0.34, H = 0.06, D = 0.17;
      b.add('root', 'glove', 'leather', K.box(W, H, D, 0.018), [0, H / 2, 0]);
      b.add('lid', 'glove', 'leather', K.box(W - 0.01, 0.008, D * 0.75, 0.004), [0, H + 0.004, 0.015]); // the flap over the top
      b.add('lid', 'glove', 'leather', K.box(W * 0.5, 0.034, 0.008, 0.004), [0, H - 0.014, D / 2 + 0.004]); // and down the front
      if (pir) {
        b.add('lid', 'steel', 'brass', K.box(0.034, 0.024, 0.006, 0.003), [0, H - 0.022, D / 2 + 0.009]); // brass buckle
        b.add('root', 'cloth', 'wrap', K.box(W + 0.004, 0.004, 0.006), [0, H * 0.35, D / 2 + 0.001], null, { noWear: true }); // red cord stitching
        b.add('root', 'cloth', 'shivRag', K.box(0.07, 0.006, 0.06), [-W * 0.3, H + 0.009, 0.02], [0, 0.3, 0]); // a patch
        hand(b, 0.04, [W * 0.28, H + 0.0095, 0.02], TOP);
        tagRarity(b, sp, 0.05, [W * 0.36, H * 0.6, D / 2 + 0.002], [PI / 2, 0, 0]);
      } else {
        b.add('lid', 'steel', 'steel', K.cyl(0.011, 0.006, 8), [0, H - 0.022, D / 2 + 0.009]); // press stud
        b.add('root', 'cloth', 'od', K.box(0.03, H + 0.004, D + 0.004), [-W * 0.32, H / 2, 0]); // belt loop band
        b.add('root', 'cloth', 'od', K.box(0.03, H + 0.004, D + 0.004), [W * 0.32, H / 2, 0]);
        tagRarity(b, sp, 0.05, [0, H + 0.0085, -0.03]);
      }
    } else if (it === 'metalCase') { // a hard metal case, two halves, two latches, a handle on the lid
      var W2 = 0.4, H2 = 0.13, D2 = 0.32;
      b.add('root', pir ? 'rusty' : 'steel', pir ? 'scrap' : 'steel', K.box(W2, H2 * 0.55, D2, 0.012), [0, H2 * 0.275, 0]);
      b.add('lid', pir ? 'rusty' : 'steel', pir ? 'oxblood' : 'steel', K.box(W2, H2 * 0.45, D2, 0.012), [0, H2 * 0.775, 0]);
      b.add('root', pir ? 'rusty' : 'paint', pir ? 'scrap' : 'black', K.box(W2 + 0.006, 0.008, D2 + 0.006), [0, H2 * 0.55, 0]); // seam rim
      [-1, 1].forEach(function (sd) { latch(b, sd * W2 * 0.3, H2 * 0.55, D2 / 2, pir); });
      grip(b, 0, H2, 0, 0.13, pir);
      if (pir) { hand(b, 0.07, [W2 * 0.28, H2 + 0.0015, 0.06], TOP); b.add('root', 'steel', 'steel', K.box(0.1, 0.006, 0.08), [-W2 * 0.27, H2 + 0.002, -0.06], [0, 0.4, 0]); } // a welded-on patch plate
      else [[-1, -1], [-1, 1], [1, -1], [1, 1]].forEach(function (c) { b.add('root', 'paint', 'black', K.box(0.04, H2 + 0.004, 0.04, 0.008), [c[0] * (W2 / 2 - 0.016), H2 / 2, c[1] * (D2 / 2 - 0.016)]); }); // corner guards
      tagRarity(b, sp, 0.12, [0, H2 + 0.0025, -D2 * 0.35]);
    } else if (it === 'rookBag' || it === 'blackBag') { // a soft rucksack lying on its back: main body, top flap, front pocket, side pockets, straps
      var black = it === 'blackBag', W3 = black ? 0.6 : 0.58, H3 = black ? 0.22 : 0.19, D3 = 0.36;
      var bk = pir ? 'glove' : 'cloth', bc = black ? 'black' : pir ? 'leather' : 'od', sc = black ? (pir ? 'leather' : 'od') : pir ? 'wrap' : 'black';
      b.add('root', bk, bc, K.box(W3, H3, D3, 0.05), [0, H3 / 2, 0]);
      b.add('lid', bk, bc, K.box(W3 * 0.3, H3 * 0.6, D3 * 0.9, 0.03), [W3 * 0.42, H3 * 0.45, 0]); // top flap (the bag's top end at +x)
      b.add('root', bk, bc, K.box(W3 * 0.42, 0.06, D3 * 0.6, 0.025), [-W3 * 0.05, H3 + 0.02, 0]); // front pocket (facing up)
      [-1, 1].forEach(function (sd) { b.add('root', bk, bc, K.box(W3 * 0.36, H3 * 0.6, 0.05, 0.02), [-W3 * 0.05, H3 * 0.4, sd * (D3 / 2 + 0.018)]); }); // side pockets
      [-0.09, 0.09].forEach(function (z) { b.add('root', 'cloth', sc, K.box(W3 * 0.5, 0.008, 0.035), [W3 * 0.1, H3 + 0.052, z]); }); // compression straps over the pocket and flap
      [-0.09, 0.09].forEach(function (z) { b.add('root', 'steel', pir ? 'brass' : 'black', K.box(0.03, 0.012, 0.04), [W3 * 0.33, H3 + 0.056, z]); }); // buckles
      grip(b, W3 * 0.45, H3 * 0.92, 0, 0.1, pir); // drag handle at the top end
      if (pir) {
        b.add('root', 'cloth', black ? 'scrap' : 'shivRag', K.box(0.1, 0.008, 0.09), [-W3 * 0.33, H3 + 0.004, 0.06], [0, 0.25, 0]); // sewn-on patches
        b.add('root', 'cloth', 'wrap', K.box(0.006, 0.006, D3 * 0.5), [-W3 * 0.33, H3 + 0.009, 0.06], [0, 0.25, 0], { noWear: true });
        hand(b, 0.07, [-W3 * 0.06, H3 + 0.051, -0.0], TOP);
        b.add('root', 'steel', 'brass', K.cyl(0.012, 0.004, 8), [-W3 * 0.4, H3 + 0.003, -0.08], UP); // a brass ring
      } else {
        b.add('root', 'cloth', black ? 'black' : 'stencil', K.box(0.012, 0.004, D3 * 0.5), [-W3 * 0.27, H3 + 0.001, 0], null, { noWear: true }); // MOLLE webbing rows
        b.add('root', 'cloth', black ? 'black' : 'stencil', K.box(0.012, 0.004, D3 * 0.5), [-W3 * 0.37, H3 + 0.001, 0], null, { noWear: true });
      }
      tagRarity(b, sp, 0.06, [-W3 * 0.05, H3 + 0.0505, D3 * 0.22]); // rarity pull tab on the pocket zip
    } else if (it === 'weaponBox') { // a long low crate: ribbed lid, four latches, end handles
      var W4 = 0.86, H4 = 0.16, D4 = 0.36;
      var k4 = pir ? 'rusty' : 'paint', c4 = pir ? 'scrap' : 'od'; // 2026-11-17: no wood, the Pirate crate is scrap plate
      b.add('root', k4, c4, K.box(W4, H4 * 0.6, D4, 0.01), [0, H4 * 0.3, 0]);
      b.add('lid', k4, c4, K.box(W4, H4 * 0.4, D4, 0.01), [0, H4 * 0.8, 0]);
      if (pir) { // scrap plates with rusty iron bands, brass corners, the red hand
        [-0.12, 0, 0.12].forEach(function (z) { b.add('root', 'rusty', 'soot', K.box(W4 - 0.01, 0.004, 0.004), [0, H4 + 0.001, z + 0.06]); }); // plate seams
        [-0.3, 0.3].forEach(function (x) { b.add('root', 'rusty', 'soot', K.box(0.04, H4 + 0.006, D4 + 0.006), [x, H4 / 2, 0]); });
        [-1, 1].forEach(function (sd) { b.add('root', 'steel', 'brass', K.box(0.03, H4 + 0.008, D4 + 0.008), [sd * (W4 / 2 - 0.012), H4 / 2, 0]); });
        [-0.15, 0.15].forEach(function (x) { latch(b, x, H4 * 0.6, D4 / 2, true); });
        hand(b, 0.1, [0, H4 + 0.0015, -0.02], TOP);
      } else { // ribs across the lid, latches, stencil band
        [-0.33, -0.11, 0.11, 0.33].forEach(function (x) { b.add('lid', 'paint', 'od', K.box(0.02, 0.012, D4 - 0.04), [x, H4 + 0.006, 0]); });
        [-0.33, -0.11, 0.11, 0.33].forEach(function (x) { latch(b, x, H4 * 0.6, D4 / 2, false); });
        b.add('root', 'paint', 'stencil', K.box(0.16, 0.004, 0.05), [-0.22, H4 + 0.002, -0.08], null, { noWear: true });
      }
      [-1, 1].forEach(function (sd) { b.add('root', pir ? 'glove' : 'polymer', pir ? 'wrap' : 'black', K.box(0.016, 0.02, 0.1, 0.006), [sd * (W4 / 2 + 0.012), H4 * 0.65, 0]); }); // end handles
      tagRarity(b, sp, 0.12, [W4 * 0.28, H4 + 0.004, -D4 * 0.32]);
    } else if (it === 'largeCase') { // a big footlocker: deep body, lid, three latches, side handles, corner caps
      var W5 = 0.62, H5 = 0.4, D5 = 0.56;
      var k5 = pir ? 'rusty' : 'paint', c5 = pir ? 'scrap' : 'od';
      b.add('root', k5, c5, K.box(W5, H5 * 0.75, D5, 0.015), [0, H5 * 0.375, 0]);
      b.add('lid', k5, pir ? 'oxblood' : c5, K.box(W5 + 0.01, H5 * 0.25, D5 + 0.01, 0.015), [0, H5 * 0.875, 0]);
      [-0.18, 0, 0.18].forEach(function (x) { latch(b, x, H5 * 0.75, D5 / 2 + 0.005, pir); });
      [-1, 1].forEach(function (sd) {
        b.add('root', pir ? 'glove' : 'polymer', pir ? 'wrap' : 'black', K.box(0.02, 0.022, 0.14, 0.006), [sd * (W5 / 2 + 0.014), H5 * 0.6, 0]);
        [-1, 1].forEach(function (sz) { b.add('root', pir ? 'steel' : 'paint', pir ? 'brass' : 'black', K.box(0.06, H5 + 0.006, 0.06), [sd * (W5 / 2 - 0.022), H5 / 2, sz * (D5 / 2 - 0.022)]); });
      });
      if (pir) {
        b.add('root', 'steel', 'steel', K.box(0.2, 0.008, 0.14), [-0.12, H5 + 0.004, 0.08], [0, -0.3, 0]); // welded patch plate
        [[-0.2, 0.02], [-0.04, 0.14]].forEach(function (q) { b.add('root', 'steel', 'brass', K.cyl(0.009, 0.008, 6), [q[0], H5 + 0.009, q[1]], UP); });
        hand(b, 0.14, [0.14, H5 + 0.0015, -0.08], TOP);
        b.add('root', 'cloth', 'wrap', K.box(W5 + 0.03, 0.01, 0.02), [0, H5 * 0.4, D5 / 2 + 0.004], null, { noWear: true }); // red cord lashing round the front
      } else {
        [-0.16, 0.16].forEach(function (z) { b.add('lid', 'paint', c5, K.box(W5 - 0.08, 0.014, 0.03), [0, H5 + 0.007, z]); }); // lid ribs
        b.add('root', 'paint', 'stencil', K.box(0.22, 0.004, 0.07), [0, H5 * 0.4, D5 / 2 + 0.002], [PI / 2, 0, 0], { noWear: true }); // stencil band
      }
      tagRarity(b, sp, 0.16, [0, H5 + 0.003, -D5 * 0.36]);
    }
  }
  function storageA(b, L, sp) { storageLook(b, L, sp, 'A'); }
  function storageB(b, L, sp) { storageLook(b, L, sp, 'B'); }
  // ---- 2026-11-16 (Laurent: "new loops where the items either have military or Lysco branding, and are not green.
  // They should all have a unique color, but avoid being too saturated"). C and D swap each item's branding, so every item
  // can be seen both ways; every item has its own muted colour per loop (CONFIG.itemModels.storageLoops).
  // the LysCo logo (two tones, 2026-11-22); ink: 'lysInk' for the black Lys on light surfaces
  function lysMark(b, pv, h, pos, front, ink) { b.add(pv, 'decal:lysco', ink || 'lysWhite', K.decal(h * K.lyscoAspect, h), pos, front ? [0, 0, 0] : [-PI / 2, 0, 0], { noWear: true }); }
  function storageBrand(b, L, sp, loop) {
    var S = (IM().storageLoops[loop] || {})[sp.item] || { brand: 'mil', colour: 0x6a6a66 };
    var lys = S.brand === 'lys', it = sp.item, TOP = [-PI / 2, 0, 0], body = S.colour, nm = ItemModels.name(sp).replace(/ \(.*\)$/, '');
    var hwK = lys ? 'paint' : 'paint', hwC = lys ? 'lysSafety' : 'black';      // handles, latch keepers, buckles
    var trimC = lys ? 'lysBody' : 'black';                                       // corner guards, rims, straps
    b.pivot('lid', 'root', [0, 0, 0]);
    function lt(x, y, z) { // a latch: steel body, a keeper in the brand's hardware colour
      b.add('root', 'steel', 'steel', K.box(0.03, 0.026, 0.008, 0.003), [x, y, z + 0.004]);
      b.add('root', hwK, hwC, K.box(0.012, 0.014, 0.01), [x, y + 0.016, z + 0.003], null, { noWear: lys });
    }
    function handle(x, y, z, w) {
      b.add('root', lys ? 'paint' : 'polymer', lys ? 'lysSafety' : 'black', K.box(w, 0.016, 0.02, 0.006), [x, y + 0.026, z]);
      [-1, 1].forEach(function (sd) { b.add('root', 'steel', 'steel', K.box(0.014, 0.026, 0.016), [x + sd * (w / 2 - 0.004), y + 0.012, z]); });
    }
    // Brand on a top face: Military = buff stencil band with the item's name; LysCo = safety-orange band and the wordmark
    function brandTop(x, y, z, w) {
      if (lys) { b.add('root', 'paint', 'lysSafety', K.box(w, 0.003, 0.012), [x, y + 0.0015, z + w * 0.16], null, { noWear: true }); lysMark(b, 'root', w * 0.16, [x, y + 0.0035, z - 0.004]); }
      else { b.add('root', 'paint', 'stencil', K.box(w, 0.003, w * 0.22), [x, y + 0.0015, z], null, { noWear: true }); L.push(label(nm.toUpperCase(), w * 0.12, [x, y + 0.0035, z], TOP, 'black', null)); }
    }
    function brandFront(x, y, z, w) {
      if (lys) lysMark(b, 'root', w * 0.18, [x, y, z + 0.001], true);
      else stencil(L, nm.toUpperCase(), w * 0.14, [x, y, z + 0.001]);
    }
    if (it === 'leatherPouch') {
      var W = 0.34, H = 0.06, D = 0.17;
      b.add('root', 'glove', body, K.box(W, H, D, 0.018), [0, H / 2, 0]);
      b.add('lid', 'glove', body, K.box(W - 0.01, 0.008, D * 0.75, 0.004), [0, H + 0.004, 0.015]);
      b.add('lid', 'glove', body, K.box(W * 0.5, 0.034, 0.008, 0.004), [0, H - 0.014, D / 2 + 0.004]);
      b.add('lid', hwK, hwC, K.box(0.034, 0.02, 0.006, 0.003), [0, H - 0.022, D / 2 + 0.009], null, { noWear: lys }); // tab
      [-1, 1].forEach(function (sd) { b.add('root', 'cloth', trimC, K.box(0.03, H + 0.004, D + 0.004), [sd * W * 0.36, H / 2, 0]); }); // belt loops
      brandTop(-0.01, H + 0.008, 0.01, 0.16);
      tagRarity(b, sp, 0.04, [W * 0.36, H + 0.0035, -0.05]);
    } else if (it === 'metalCase') {
      var W2 = 0.4, H2 = 0.13, D2 = 0.32;
      b.add('root', 'paint', body, K.box(W2, H2 * 0.55, D2, 0.012), [0, H2 * 0.275, 0]);
      b.add('lid', 'paint', body, K.box(W2, H2 * 0.45, D2, 0.012), [0, H2 * 0.775, 0]);
      b.add('root', 'paint', trimC, K.box(W2 + 0.006, 0.008, D2 + 0.006), [0, H2 * 0.55, 0]);
      [-1, 1].forEach(function (sd) { lt(sd * W2 * 0.3, H2 * 0.55, D2 / 2); });
      [[-1, -1], [-1, 1], [1, -1], [1, 1]].forEach(function (c) { b.add('root', 'paint', trimC, K.box(0.04, H2 + 0.004, 0.04), [c[0] * (W2 / 2 - 0.016), H2 / 2, c[1] * (D2 / 2 - 0.016)]); });
      handle(0, H2, -0.07, 0.13);
      brandTop(0, H2, 0.06, 0.22);
      tagRarity(b, sp, 0.06, [W2 * 0.36, H2 + 0.0025, -D2 * 0.3]);
    } else if (it === 'rookBag' || it === 'blackBag') {
      var black = it === 'blackBag', W3 = black ? 0.6 : 0.58, H3 = black ? 0.22 : 0.19, D3 = 0.36;
      b.add('root', 'cloth', body, K.box(W3, H3, D3, 0.05), [0, H3 / 2, 0]);
      b.add('lid', 'cloth', body, K.box(W3 * 0.3, H3 * 0.6, D3 * 0.9, 0.03), [W3 * 0.42, H3 * 0.45, 0]);
      b.add('root', 'cloth', body, K.box(W3 * 0.42, 0.06, D3 * 0.6, 0.025), [-W3 * 0.05, H3 + 0.02, 0]);
      [-1, 1].forEach(function (sd) { b.add('root', 'cloth', body, K.box(W3 * 0.36, H3 * 0.6, 0.05, 0.02), [-W3 * 0.05, H3 * 0.4, sd * (D3 / 2 + 0.018)]); });
      [-0.09, 0.09].forEach(function (z) {
        b.add('root', 'cloth', trimC, K.box(W3 * 0.5, 0.008, 0.035), [W3 * 0.1, H3 + 0.052, z]);
        b.add('root', hwK, hwC, K.box(0.03, 0.012, 0.04), [W3 * 0.33, H3 + 0.056, z], null, { noWear: lys });
      });
      handle(W3 * 0.45, H3 * 0.92, 0, 0.1);
      brandTop(-W3 * 0.05, H3 + 0.05, 0, 0.16);
      tagRarity(b, sp, 0.05, [-W3 * 0.05, H3 + 0.0505, D3 * 0.24]);
    } else if (it === 'weaponBox') {
      var W4 = 0.86, H4 = 0.16, D4 = 0.36;
      b.add('root', 'paint', body, K.box(W4, H4 * 0.6, D4, 0.01), [0, H4 * 0.3, 0]);
      b.add('lid', 'paint', body, K.box(W4, H4 * 0.4, D4, 0.01), [0, H4 * 0.8, 0]);
      [-0.33, 0.33].forEach(function (x) { b.add('lid', 'paint', trimC, K.box(0.02, 0.012, D4 - 0.04), [x, H4 + 0.006, 0]); });
      [-0.3, -0.1, 0.1, 0.3].forEach(function (x) { lt(x, H4 * 0.6, D4 / 2); });
      [-1, 1].forEach(function (sd) { b.add('root', lys ? 'paint' : 'polymer', lys ? 'lysSafety' : 'black', K.box(0.016, 0.02, 0.1, 0.006), [sd * (W4 / 2 + 0.012), H4 * 0.65, 0]); });
      brandTop(-0.1, H4, 0, 0.34);
      tagRarity(b, sp, 0.1, [0.22, H4 + 0.002, -D4 * 0.32]);
    } else if (it === 'largeCase') {
      var W5 = 0.62, H5 = 0.4, D5 = 0.56;
      b.add('root', 'paint', body, K.box(W5, H5 * 0.75, D5, 0.015), [0, H5 * 0.375, 0]);
      b.add('lid', 'paint', body, K.box(W5 + 0.01, H5 * 0.25, D5 + 0.01, 0.015), [0, H5 * 0.875, 0]);
      [-0.18, 0, 0.18].forEach(function (x) { lt(x, H5 * 0.75, D5 / 2 + 0.005); });
      [-1, 1].forEach(function (sd) {
        b.add('root', lys ? 'paint' : 'polymer', lys ? 'lysSafety' : 'black', K.box(0.02, 0.022, 0.14, 0.006), [sd * (W5 / 2 + 0.014), H5 * 0.6, 0]);
        [-1, 1].forEach(function (sz) { b.add('root', 'paint', trimC, K.box(0.06, H5 + 0.006, 0.06), [sd * (W5 / 2 - 0.022), H5 / 2, sz * (D5 / 2 - 0.022)]); });
      });
      brandTop(0, H5, 0.02, 0.3);
      brandFront(0, H5 * 0.4, D5 / 2, 0.3);
      tagRarity(b, sp, 0.12, [0, H5 + 0.003, -D5 * 0.36]);
    } else if (it === 'craftsman') {
      // 2026-11-26 [CLAUDE look, until Laurent gives one]: a flat parts organiser. A tray split into 5 x 5 compartments by dark
      // polymer dividers, a few Bolts lying in them, a see-through glass lid in a frame of the body colour, two latches on the front,
      // a fold-down handle on the left side, the brand on the front face
      var W6 = 0.4, H6 = 0.075, D6 = 0.4, F6 = 0.018, n6 = 5;
      b.add('root', 'paint', body, K.box(W6, H6 * 0.3, D6), [0, H6 * 0.15, 0]);                 // floor of the tray
      [-1, 1].forEach(function (sd) {                                                                    // tray walls
        b.add('root', 'paint', body, K.box(W6, H6 * 0.8, F6), [0, H6 * 0.4, sd * (D6 / 2 - F6 / 2)]);
        b.add('root', 'paint', body, K.box(F6, H6 * 0.8, D6 - 2 * F6), [sd * (W6 / 2 - F6 / 2), H6 * 0.4, 0]);
      });
      for (var c6 = 1; c6 < n6; c6++) { var t6 = -0.5 + c6 / n6;                                       // the 4 + 4 dividers
        b.add('root', 'polymer', 'black', K.box(0.004, H6 * 0.5, D6 - 2 * F6), [t6 * (W6 - 2 * F6), H6 * 0.5, 0]);
        b.add('root', 'polymer', 'black', K.box(W6 - 2 * F6, H6 * 0.5, 0.004), [0, H6 * 0.5, t6 * (D6 - 2 * F6)]);
      }
      [[0, 0], [1, 3], [4, 2]].forEach(function (cr, i) {                                     // a few Bolts in the compartments
        var x6 = (-0.5 + (cr[0] + 0.5) / n6) * (W6 - 2 * F6), z6 = (-0.5 + (cr[1] + 0.5) / n6) * (D6 - 2 * F6);
        b.add('root', 'steel', 0x646b6e, K.cyl(0.006, 0.05, 6), [x6, H6 * 0.3 + 0.006, z6], [0, i * 0.9, 0]);
      });
      b.add('lid', 'glass', 'glass', K.box(W6 - 0.02, 0.004, D6 - 0.02), [0, H6 + 0.002, 0]);       // the see-through lid
      [-1, 1].forEach(function (sd) {                                                                    // its frame
        b.add('lid', 'paint', trimC, K.box(W6 + 0.004, 0.01, 0.014), [0, H6 + 0.004, sd * (D6 / 2 - 0.005)]);
        b.add('lid', 'paint', trimC, K.box(0.014, 0.01, D6 - 0.02), [sd * (W6 / 2 - 0.005), H6 + 0.004, 0]);
      });
      [-1, 1].forEach(function (sd) { lt(sd * W6 * 0.32, H6 * 0.7, D6 / 2); });
      b.add('root', lys ? 'paint' : 'polymer', lys ? 'lysSafety' : 'black', K.box(0.016, 0.012, 0.11), [-(W6 / 2 + 0.01), H6 * 0.5, 0]); // the folded handle, on the left side
      brandFront(-W6 * 0.02, H6 * 0.45, D6 / 2, 0.16);
      tagRarity(b, sp, 0.05, [W6 * 0.36, H6 + 0.0095, D6 / 2 - 0.005]);
    } else if (it === 'medCase') {
      // 2026-11-28 [CLAUDE look, until Laurent gives one]: a hard medical case, two halves, a raised plus on the lid, a rubber
      // seal line, two latches and a top handle
      var W7 = 0.38, H7 = 0.14, D7 = 0.34;
      b.add('root', 'paint', body, K.box(W7, H7 * 0.6, D7, 0.02), [0, H7 * 0.3, 0]);
      b.add('lid', 'paint', body, K.box(W7, H7 * 0.4, D7, 0.02), [0, H7 * 0.8, 0]);
      b.add('root', 'polymer', 'black', K.box(W7 + 0.004, 0.008, D7 + 0.004), [0, H7 * 0.6, 0]);              // the seal
      b.add('lid', 'paint', 'stencil', K.box(0.11, 0.006, 0.032), [-W7 * 0.22, H7 + 0.003, 0.04], null, { noWear: true }); // the plus
      b.add('lid', 'paint', 'stencil', K.box(0.032, 0.006, 0.11), [-W7 * 0.22, H7 + 0.003, 0.04], null, { noWear: true });
      [-1, 1].forEach(function (sd) { lt(sd * W7 * 0.3, H7 * 0.6, D7 / 2); });
      handle(W7 * 0.1, H7, -0.09, 0.12);
      brandFront(0, H7 * 0.3, D7 / 2, 0.16);
      tagRarity(b, sp, 0.05, [W7 * 0.36, H7 + 0.0025, D7 * 0.3]);
    } else if (it === 'portableWardrobe') {
      // 2026-11-28 [CLAUDE look, until Laurent gives one]: a long hard-shell gear trunk, ribbed lid, corner guards, three latches,
      // side handles
      var W8 = 0.48, H8 = 0.24, D8 = 0.72;
      b.add('root', 'paint', body, K.box(W8, H8 * 0.7, D8, 0.015), [0, H8 * 0.35, 0]);
      b.add('lid', 'paint', body, K.box(W8 + 0.008, H8 * 0.3, D8 + 0.008, 0.015), [0, H8 * 0.85, 0]);
      [-0.22, 0, 0.22].forEach(function (z) { b.add('lid', 'paint', trimC, K.box(W8 - 0.06, 0.012, 0.024), [0, H8 + 0.006, z]); }); // lid ribs
      [-1, 1].forEach(function (sx) { [-1, 1].forEach(function (sz) { b.add('root', 'paint', trimC, K.box(0.05, H8 + 0.006, 0.05), [sx * (W8 / 2 - 0.018), H8 / 2, sz * (D8 / 2 - 0.018)]); }); });
      [-0.14, 0, 0.14].forEach(function (x) { lt(x, H8 * 0.7, D8 / 2); });                                    // latches on the front
      [-1, 1].forEach(function (sd) { b.add('root', lys ? 'paint' : 'polymer', lys ? 'lysSafety' : 'black', K.box(0.02, 0.022, 0.14, 0.006), [sd * (W8 / 2 + 0.014), H8 * 0.6, 0]); }); // side handles
      brandTop(-W8 * 0.12, H8, -0.11, 0.2);
      tagRarity(b, sp, 0.08, [-W8 * 0.12, H8 + 0.003, 0.11]);
    } else if (it === 'trashCase') {
      // 2026-11-28 [CLAUDE look, until Laurent gives one]: a square polymer scrap bin, ribbed sides, a rim, a flip lid in two
      // halves, grab slots at the ends, the brand on the front
      var W9 = 0.56, H9 = 0.44, D9 = 0.56;
      b.add('root', 'polymer', body, K.box(W9, H9 * 0.9, D9, 0.02), [0, H9 * 0.45, 0]);
      b.add('root', 'polymer', trimC, K.box(W9 + 0.02, 0.03, D9 + 0.02, 0.008), [0, H9 * 0.9, 0]);       // the rim
      [-1, 1].forEach(function (sd) {
        [-0.15, 0, 0.15].forEach(function (t) {                                                           // ribs, front and back
          b.add('root', 'polymer', body, K.box(0.022, H9 * 0.72, 0.012), [t, H9 * 0.44, sd * (D9 / 2 + 0.005)]);
        });
        b.add('root', 'polymer', 'black', K.box(0.006, 0.03, 0.12), [sd * (W9 / 2 + 0.001), H9 * 0.78, 0]); // grab slots at the ends
        b.add('lid', 'polymer', body, K.box(W9 / 2 - 0.006, 0.026, D9 + 0.01, 0.008), [sd * (W9 / 4), H9 * 0.9 + 0.028, 0]); // lid halves
      });
      b.add('lid', 'polymer', trimC, K.box(0.016, 0.03, D9 + 0.012), [0, H9 * 0.9 + 0.03, 0]);            // the hinge bar
      brandFront(0, H9 * 0.5, D9 / 2 + 0.012, 0.26);
      tagRarity(b, sp, 0.08, [W9 * 0.25, H9 * 0.9 + 0.0425, -D9 * 0.3]);
    } else if (it === 'ammoCase') {
      // 2026-11-28 [CLAUDE look, until Laurent gives one]: a steel ammo can, a lid with a lip and a cam lever on one end, a
      // folding top handle, pressed ribs on the sides
      var WA = 0.3, HA = 0.2, DA = 0.16;
      b.add('root', 'paint', body, K.box(WA, HA * 0.82, DA, 0.006), [0, HA * 0.41, 0]);
      b.add('lid', 'paint', body, K.box(WA + 0.012, HA * 0.18, DA + 0.012, 0.006), [0, HA * 0.91, 0]);
      [-1, 1].forEach(function (sd) { b.add('root', 'paint', body, K.box(WA - 0.06, 0.012, 0.006), [0, HA * 0.45, sd * (DA / 2 + 0.002)]); }); // pressed ribs
      b.add('lid', 'steel', 'steel', K.box(0.014, HA * 0.5, 0.05, 0.004), [WA / 2 + 0.01, HA * 0.72, 0]);      // the cam lever
      b.add('lid', hwK, hwC, K.box(0.016, 0.016, 0.054), [WA / 2 + 0.012, HA * 0.98, 0], null, { noWear: lys });
      handle(-0.01, HA, 0, 0.12);
      brandFront(-0.02, HA * 0.42, DA / 2 + 0.003, 0.18);
      tagRarity(b, sp, 0.04, [WA * 0.3, HA + 0.002, DA * 0.25]);
    }
  }
  // ---- 2026-11-17 Grenades (R446 to R454): three looks to pick from in the item viewer (Grenades tab). Every look tells the three
  // apart at a glance: Nail = studded / nails, Flame = orange and fuel, Noise = holes, bolts or a grille. All share the fuse head,
  // the lever down one side and the pull ring on top (fuseTop). Built standing, about 11 cm tall.
  function fuseTop(b, r, h, lever) {
    b.add('root', 'steel', 0x3a3d40, K.cyl(r * 0.42, 0.024, 6), [0, h + 0.012, 0], UP);
    b.add('root', 'steel', 0x5c6166, K.cyl(r * 0.22, 0.012, 6), [0, h + 0.03, 0], UP);
    b.add('root', 'steel', lever || 0x80868c, K.box(0.012, h * 0.8, 0.006, 0.002), [r + 0.004, h * 0.58, 0], [0, 0, 0.05]);
    b.add('root', 'steel', lever || 0x80868c, K.box(0.018, 0.006, 0.012, 0.002), [r * 0.5, h + 0.022, 0]);
    b.add('root', 'steel', 0xb8bcc0, K.cyl(0.0095, 0.002, 8), [-r * 0.9, h + 0.008, 0], [UP[0], 0, 0.5], { noWear: true }); // the pull ring, lying against the head
  }
  function around(n, fn) { for (var i = 0; i < n; i++) { var a = i / n * PI * 2; fn(Math.sin(a), Math.cos(a), a, i); } }
  // A. Military issue: a painted can in the type colour, a domed shoulder, the type band; Nail: rows of nail-head studs;
  // Flame: two orange bands and a vent cap; Noise: two rings of sound holes
  function grenadeA(b, L, sp) {
    var t = CONFIG.grenades.types[sp.item] || {}, r = 0.03, h = 0.085, it = sp.item;
    b.add('root', 'paint', t.colour || 'od', K.cyl(r, h * 0.82, 8), [0, h * 0.41, 0], UP);
    b.add('root', 'paint', t.colour || 'od', K.cyl(r, h * 0.18, 8, r * 0.62), [0, h * 0.91, 0], UP);
    b.add('root', 'paint', t.band || 'stencil', K.cyl(r * 1.03, 0.013, 8), [0, h * 0.58, 0], UP, { noWear: true });
    if (it === 'nailGrenade') [0.25, 0.72].forEach(function (y, row) {
      around(5, function (x, z, a) { b.add('root', 'steel', 0xa6abb0, K.cyl(0.004, 0.004, 4), [x * (r + 0.0015), h * y, z * (r + 0.0015)], [0, a + row * 0.63, 0]); });
    });
    if (it === 'flameGrenade') {
      b.add('root', 'paint', 'lysSafety', K.cyl(r * 1.03, 0.008, 8), [0, h * 0.2, 0], UP, { noWear: true });
      b.add('root', 'steel', 0x3a3d40, K.cyl(0.006, 0.01, 8), [r * 0.55, h * 0.99, -r * 0.3], UP);
    }
    if (it === 'noiseGrenade') [0.25, 0.4].forEach(function (y, row) {
      around(5, function (x, z, a) { b.add('root', 'paint', 0x15161a, K.cyl(0.0045, 0.003, 4), [x * (r + 0.0008), h * y, z * (r + 0.0008)], [0, a + row * 0.63, 0], { noWear: true }); });
    });
    fuseTop(b, r * 0.7, h);
  }
  // B. Scrap-made (improvised): Nail: a rusty pipe bomb with end caps, wire wraps and nails stuck out under them;
  // Flame: a dented orange fuel can with a rag wick and tape; Noise: a tin can with bolts taped round it
  function grenadeB(b, L, sp) {
    var it = sp.item, r = 0.029, h = 0.085;
    if (it === 'nailGrenade') {
      b.add('root', 'rusty', 'scrap', K.cyl(r * 0.85, h * 0.8, 8), [0, h * 0.5, 0], UP);
      [0.08, 0.92].forEach(function (y) { b.add('root', 'steel', 0x6a6560, K.cyl(r * 1.0, h * 0.16, 8), [0, h * y, 0], UP); });
      [0.35, 0.65].forEach(function (y) { b.add('root', 'steel', 0x2e2c2a, K.cyl(r * 0.9, 0.006, 8), [0, h * y, 0], UP, { noWear: true }); });
      around(6, function (x, z, a, i) { // nails pushed under the wire, heads out, at odd angles
        var y = h * (i % 2 ? 0.36 : 0.64), tilt = (i % 3 - 1) * 0.25;
        b.add('root', 'steel', 0x9a9ea2, K.cyl(0.0014, 0.05, 3), [x * r * 0.95, y, z * r * 0.95], [PI / 2 + tilt, a, 0]);
        b.add('root', 'steel', 0x9a9ea2, K.cyl(0.003, 0.0015, 4), [x * r * 0.95, y + 0.025, z * r * 0.95], UP);
      });
      b.add('root', 'cloth', 0x2a2420, K.cyl(0.0018, 0.03, 5), [0.006, h + 0.02, 0], [UP[0] + 0.3, 0, 0]); // the fuse cord
      return;
    }
    if (it === 'flameGrenade') {
      b.add('root', 'paint', 'lysSafety', K.box(0.05, h * 0.85, 0.036, 0.006), [0, h * 0.43, 0], [0, 0, 0.03]);
      b.add('root', 'steel', 0x6a6560, K.cyl(0.008, 0.016, 8), [0.012, h * 0.9, 0], UP);
      b.add('root', 'cloth', 'shivRag', K.cyl(0.005, 0.04, 6), [0.012, h + 0.012, 0], [UP[0] - 0.25, 0, 0]); // the rag wick
      b.add('root', 'cloth', 0x8f8a7c, K.box(0.052, 0.014, 0.038, 0.002), [0, h * 0.5, 0], [0, 0, 0.03], { noWear: true }); // tape
      b.add('root', 'paint', 0x1c1a18, K.box(0.03, 0.02, 0.002), [0.0, h * 0.3, 0.019], [0, 0, 0.03], { noWear: true }); // a black flame mark
      return;
    }
    b.add('root', 'steel', 0x8c9196, K.cyl(r, h * 0.85, 8), [0, h * 0.43, 0], UP);
    b.add('root', 'cloth', 0x5a5a56, K.cyl(r * 1.04, 0.022, 8), [0, h * 0.45, 0], UP, { noWear: true }); // duct tape
    around(6, function (x, z, a) { b.add('root', 'steel', 0x6e7276, K.cyl(0.006, 0.01, 6), [x * (r + 0.004), h * 0.45, z * (r + 0.004)], [0, a, 0]); }); // bolts under the tape
    b.add('root', 'paint', 'stencil', K.cyl(r * 1.02, 0.006, 8), [0, h * 0.85, 0], UP, { noWear: true });
    fuseTop(b, r * 0.75, h * 0.85, 0x6e7276);
  }
  // C. LysCo industrial: slate grey, ribbed bodies, safety markings; Nail: a stack of steel ribs; Flame: a tall can with
  // orange and black hazard stripes; Noise: a squat puck with grille slots and a yellow ring
  function grenadeC(b, L, sp) {
    var it = sp.item, r = 0.03, h = 0.085;
    if (it === 'nailGrenade') {
      for (var i = 0; i < 6; i++) b.add('root', i % 2 ? 'paint' : 'steel', i % 2 ? 'lysBody' : 0x8a9096, K.cyl(r * (i % 2 ? 0.92 : 1.04), h * 0.13, 8), [0, h * (0.08 + i * 0.13), 0], UP);
      b.add('root', 'paint', 'lysBody', K.cyl(r * 0.92, h * 0.12, 8, r * 0.6), [0, h * 0.89, 0], UP);
      b.add('root', 'paint', CONFIG.grenades.types.nailGrenade.band, K.cyl(r * 0.93, 0.004, 8), [0, h * 0.95, 0], UP, { noWear: true });
      fuseTop(b, r * 0.6, h, 0x5c6166);
      return;
    }
    if (it === 'flameGrenade') {
      var H = h * 1.12;
      b.add('root', 'paint', 'lysBody', K.cyl(r * 0.9, H, 8), [0, H / 2, 0], UP);
      for (var j = 0; j < 3; j++) b.add('root', 'paint', j % 2 ? 0x18181a : 'lysSafety', K.cyl(r * 0.92, 0.009, 8), [0, H * 0.3 + j * 0.009, 0], UP, { noWear: true });
      b.add('root', 'paint', 'lysSafety', K.cyl(r * 0.92, 0.006, 8), [0, H * 0.9, 0], UP, { noWear: true });
      fuseTop(b, r * 0.6, H, 0x5c6166);
      return;
    }
    var R = 0.04, hh = 0.05;
    b.add('root', 'paint', 'lysBody', K.cyl(R, hh, 8), [0, hh / 2, 0], UP);
    around(8, function (x, z, a) { b.add('root', 'paint', 0x15161a, K.box(0.005, hh * 0.6, 0.003), [x * (R + 0.0005), hh * 0.5, z * (R + 0.0005)], [0, a, 0], { noWear: true }); });
    b.add('root', 'paint', CONFIG.grenades.types.noiseGrenade.band, K.cyl(R * 1.01, 0.006, 8), [0, hh * 0.95, 0], UP, { noWear: true });
    fuseTop(b, R * 0.5, hh, 0x5c6166);
  }
  function storageC(b, L, sp) { storageBrand(b, L, sp, 'C'); }
  function storageD(b, L, sp) { storageBrand(b, L, sp, 'D'); }
  // ================= 2026-11-17: new Upgrades, Valuables, Medical items (R472 to R477) and the Stash Key =================
  // Three looks each (R476), the same split as the other items of their group: Upgrades A Issue stock / B Salvaged / C LysCo kit;
  // Valuables A Issue / B Worn / C LysCo; Medical items A Military medical / B Field-worn / C LysCo medical.
  // Lying on the floor, long side along x, a grid cell is 22 cm. Shapes and colours Laurent did not give are [CLAUDE].
  function sph(r, w, h) { var g = new THREE.SphereGeometry(r, w || 6, h || 4).toNonIndexed(); g.userData.round = true; return g; }
  function cone(r, h, s) { var g = new THREE.ConeGeometry(r, h, s || 4).toNonIndexed(); g.userData.round = true; return g; }
  var EMC_GLOW = 0x9b5cff, FIBER_GLOW = 0x6fe0ff; // exotic matter violet, fibre tip cyan [CLAUDE]
  var INK = { A: 'stencil', B: 'medCream', C: 'lysWhite' };  // label ink per look
  function ink(L, k, text, h, pos, rot) { L.push(label(text, h, pos, rot, INK[k], null)); }
  function tapeX(b, r, len, x, y, z) { b.add('root', 'cloth', 'shivTape', K.cyl(r * 1.04, len, 8), [x, y, z || 0], X, { noWear: true }); } // tape round a tube along x
  function crossFront(L, h, pos) { L.push(label('', h, pos, null, 'medRed', 'medCream', true)); }

  // ---- Upgrades ----
  function multitool(b, L, k) { // folded pliers multitool: two handles, the jaws open at one end, a blade (A, C) or a bent bit (B) at the other
    var s = 1.35, hk = k === 'B' ? 'rusty' : k === 'C' ? 'paint' : 'steel', hc = k === 'B' ? 'scrap' : k === 'C' ? 'lysBody' : 'steel';
    [-1, 1].forEach(function (q) {
      b.add('root', hk, hc, K.box(0.085 * s, 0.012 * s, 0.014 * s, 0.002), [-0.01 * s, 0.006 * s, q * 0.0085 * s]);
      if (k !== 'B') b.add('root', 'polymer', k === 'A' ? 'od' : 'lysSafety', K.box(0.055 * s, 0.003 * s, 0.012 * s), [-0.016 * s, 0.0135 * s, q * 0.0085 * s]);
      b.add('root', k === 'B' ? 'rusty' : 'steel', k === 'B' ? 'scrap' : 'steel', K.box(0.036 * s, 0.008 * s, 0.007 * s, 0.001), [0.047 * s, 0.005 * s, q * 0.009 * s], [0, -q * (k === 'B' ? 0.5 : 0.3), 0]); // a jaw
    });
    b.add('root', 'steel', 'black', K.cyl(0.006 * s, 0.032 * s, 8), [0.032 * s, 0.006 * s, 0]); // the pivot pin across
    if (k === 'B') {
      b.add('root', 'cloth', 'shivTape', K.box(0.022 * s, 0.0165 * s, 0.033 * s), [-0.03 * s, 0.0068 * s, 0], null, { noWear: true }); // tape holding it shut
      b.add('root', 'rusty', 'scrap', K.box(0.045 * s, 0.003 * s, 0.005 * s), [-0.074 * s, 0.004 * s, 0.014 * s], [0, -0.6, 0.12]); // a bent screwdriver bit
    } else b.add('root', 'steel', 'steel', K.box(0.05 * s, 0.0025 * s, 0.012 * s, 0.0008), [-0.078 * s, 0.006 * s, 0.016 * s], [0, -0.35, 0]); // the blade
    if (k === 'A') b.add('root', 'steel', 'steel', torus(0.006 * s, 0.0012 * s, 4, 8), [-0.06 * s, 0.006 * s, -0.016 * s], [PI / 2, 0, 0]); // lanyard ring
    if (k === 'C') lysMark(b, 'root', 0.0075, [-0.016 * s, 0.0152 * s + 0.0003, 0.0085 * s]);
  }
  function sealingGel(b, L, k) { // a pressurised can of sealing gel lying down: A olive, B a dented hazard-yellow can with no cap, C slate and orange
    var r = 0.034, len = 0.13, bk = k === 'B' ? 'rusty' : 'paint', bc = k === 'A' ? 'gelPurple' : k === 'B' ? 'hazard' : 'lysBody', band = k === 'C' ? 'lysSafety' : k === 'A' ? 'gelWhite' : 'black'; // 2026-11-17 (Laurent): A bright purple, white accents (was olive, black)
    b.add('root', bk, bc, K.cyl(r, len, 12), [0, r, 0], X);
    [-0.04, 0.04].forEach(function (x) { b.add('root', 'paint', band, K.cyl(r * 1.01, 0.012, 12), [x, r, 0], X, { noWear: true }); });
    b.add('root', 'steel', 'steel', K.cyl(r * 0.92, 0.012, 12, r * 0.6), [len / 2 + 0.006, r, 0], [0, -PI / 2, 0]);
    if (k === 'B') {
      b.add('root', 'steel', 'steel', K.cyl(0.005, 0.016, 6), [len / 2 + 0.02, r + 0.002, 0], [0, PI / 2, 0.3]); // bare nozzle, the cap long gone
      b.add('root', 'mangled', 'hazard', K.box(0.03, 0.006, 0.03), [-0.01, r * 1.85, 0.008], [0.1, 0, 0.05]); // a dent
      tapeX(b, r, 0.028, -0.012, r);
      ink(L, k, 'SEAL GEL', 0.01, [0.018, r, r + 0.0012]);
    } else {
      b.add('root', 'plastic', k === 'A' ? 'gelWhite' : 'lysSafety', K.cyl(0.012, 0.02, 8), [len / 2 + 0.022, r, 0], X);
      b.add('root', 'plastic', k === 'A' ? 'gelWhite' : 'lysSafety', K.box(0.008, 0.006, 0.012), [len / 2 + 0.03, r + 0.006, 0]);
      ink(L, k, 'SEALING GEL', 0.011, [-0.002, r, r + 0.0008]);
      if (k === 'C') lysMark(b, 'root', 0.008, [-0.002, r * 2 + 0.0005, 0]);
    }
  }
  function emc(b, L, k) { // Exotic Matter Canister: a glowing violet core in a glass tube, end caps, guard rods
    var y = 0.052, len = 0.26, ck = k === 'B' ? 'rusty' : 'paint', cc = k === 'A' ? 'od' : k === 'B' ? 'scrap' : 'lysBody', bandC = k === 'C' ? 'lysSafety' : 'hazard';
    b.add('root', 'plasma', EMC_GLOW, K.cyl(0.024, len - 0.02, 10), [0, y, 0], X);
    b.add('root', 'glass', 'glass', K.cyl(0.036, len, 12), [0, y, 0], X);
    [-1, 1].forEach(function (s) {
      b.add('root', ck, cc, K.cyl(0.05, 0.045, 8), [s * (len / 2 + 0.018), y, 0], X);
      b.add('root', 'steel', 'steel', K.cyl(0.042, 0.012, 8), [s * (len / 2 + 0.046), y, 0], X);
      b.add('root', 'paint', bandC, K.cyl(0.0505, 0.01, 8), [s * (len / 2 + 0.008), y, 0], X, { noWear: true });
    });
    for (var i = 0; i < 4; i++) { if (k === 'B' && i === 1) continue; var a = PI / 4 + i * PI / 2; b.add('root', k === 'B' ? 'rusty' : 'steel', k === 'B' ? 'scrap' : 'steel', K.cyl(0.004, len, 5), [0, y + Math.sin(a) * 0.043, Math.cos(a) * 0.043], X); } // B: one rod torn off
    if (k === 'B') { b.add('root', 'winding', 'wire', K.cyl(0.052, 0.02, 6), [len / 2 + 0.03, y, 0], X); tapeX(b, 0.036, 0.03, 0.05, y); }
    if (k === 'C') { b.add('root', 'plasma', EMC_GLOW, K.box(0.008, 0.004, 0.008), [-(len / 2 + 0.018), y + 0.05, 0.015]); lysMark(b, 'root', 0.012, [len / 2 + 0.018, y, 0.0505], true); }
    ink(L, k, 'EMC', 0.016, [-(len / 2 + 0.018), y, 0.0505]);
  }
  function fiberOptic(b, L, k) { // a coil of fibre optic cable with a tie and connectors with glowing cyan tips: A black, B tangled and cut, C orange patch cable
    var jk = k === 'C' ? 'plastic' : 'polymer', jc = k === 'C' ? 'lysSafety' : 'black';
    for (var i = 0; i < 3; i++) b.add('root', jk, jc, torus(0.062 - i * 0.004, 0.0055, 4, 10), [i * 0.004, (k === 'B' ? 0.012 : 0.0055) + i * 0.008, i * 0.003], k === 'B' ? [PI / 2 + (i - 1) * 0.22, 0, (i - 1) * 0.18] : [PI / 2, 0, 0]);
    b.add('root', k === 'B' ? 'cloth' : k === 'A' ? 'cloth' : 'paint', k === 'B' ? 'shivTape' : k === 'A' ? 'od' : 'lysBody', K.box(0.012, 0.034, 0.016), [0.06, 0.014, 0], null, { noWear: true }); // the tie
    [[-0.035, 0.07, 0.3], [0.01, 0.08, -0.2]].forEach(function (c, n) {
      b.add('root', jk, jc, K.cyl(0.004, 0.04, 6), [c[0] - 0.02, 0.005, c[1] - 0.005], [0, PI / 2 + c[2], 0]);
      if (k === 'B' && n === 1) return; // cut off: a bare end
      b.add('root', 'steel', k === 'C' ? 'lysBody' : 'steel', K.box(0.022, 0.009, 0.009, 0.001), [c[0], 0.0045, c[1]], [0, c[2], 0]);
      b.add('root', 'plasma', FIBER_GLOW, K.box(0.004, 0.004, 0.004), [c[0] + Math.cos(c[2]) * 0.013, 0.0045, c[1] - Math.sin(c[2]) * 0.013]);
    });
    if (k === 'C') { b.add('root', 'paint', 'lysBody', K.box(0.03, 0.003, 0.018), [-0.06, 0.0015, -0.045]); lysMark(b, 'root', 0.007, [-0.06, 0.0035, -0.045]); } // a tag
    if (k === 'A') stencil(L, 'FIBER', 0.008, [0.06, 0.0312, 0], FLAT);
  }

  // ---- Valuables ----
  function rationCrackers(b, L, k) { // a sealed pack of crackers: A olive, stencilled; B torn open, crackers spilling; C slate LysCo pack
    var col = k === 'A' ? 'od' : k === 'B' ? 0xb3a274 : 'lysBody';
    if (k === 'B') {
      b.add('root', 'plastic', col, K.box(0.1, 0.022, 0.085, 0.008), [-0.015, 0.011, 0]);
      b.add('root', 'plastic', col, K.box(0.012, 0.004, 0.087), [-0.067, 0.002, 0]);
      b.add('root', 'mangled', col, K.box(0.03, 0.004, 0.085, 0.001), [0.05, 0.016, 0], [0, 0, -0.5]); // the torn end
      [[0.07, -0.02, 0.3], [0.09, 0.015, -0.4], [0.06, 0.03, 0.9]].forEach(function (c) { b.add('root', 'plastic', 0xc8a868, K.box(0.034, 0.005, 0.034, 0.002), [c[0], 0.0025, c[1]], [0, c[2], 0]); });
      L.push(label('CRACKERS', 0.012, [-0.015, 0.0222, 0], FLAT, 'black', null));
      return;
    }
    b.add('root', 'plastic', col, K.box(0.13, 0.022, 0.085, 0.008), [0, 0.011, 0]);
    [-1, 1].forEach(function (s) { b.add('root', 'plastic', col, K.box(0.012, 0.004, 0.087), [s * 0.067, 0.002, 0]); });
    if (k === 'C') { b.add('root', 'paint', 'lysSafety', K.box(0.02, 0.023, 0.0865), [0.04, 0.011, 0], null, { noWear: true }); lysMark(b, 'root', 0.01, [-0.02, 0.0224, -0.022]); }
    ink(L, k, 'RATION', 0.013, [k === 'C' ? -0.012 : 0, 0.0222, k === 'C' ? 0.004 : -0.012], FLAT); ink(L, k, 'CRACKERS', 0.012, [k === 'C' ? -0.012 : 0, 0.0222, k === 'C' ? 0.024 : 0.014], FLAT);
  }
  // A hip flask's body: a rounded outline with curved shoulders into the neck (+x), soft edges, curved slightly across its width
  function flaskBody(len, wid, th) {
    var x0 = -len / 2, x1 = len / 2 - 0.02, xn = len / 2, n = 0.009, R = 0.018, D = wid / 2, sh = new THREE.Shape(), bt = 0.0045;
    sh.moveTo(x0 + R, -D); sh.lineTo(x1, -D); sh.quadraticCurveTo(xn, -D, xn, -n); sh.lineTo(xn, n); sh.quadraticCurveTo(xn, D, x1, D);
    sh.lineTo(x0 + R, D); sh.quadraticCurveTo(x0, D, x0, D - R); sh.lineTo(x0, -D + R); sh.quadraticCurveTo(x0, -D, x0 + R, -D);
    var g = new THREE.ExtrudeGeometry(sh, { depth: th - 2 * bt, bevelEnabled: true, bevelThickness: bt, bevelSize: bt, bevelOffset: -bt, bevelSegments: 1, curveSegments: 4 });
    g.rotateX(-PI / 2); g.translate(0, bt, 0);
    g = g.index ? g.toNonIndexed() : g;
    var pa = g.attributes.position; for (var q = 0; q < pa.count; q++) { var z = pa.getZ(q) / D; pa.setY(q, pa.getY(q) + 0.004 * z * z); } // curved to sit against a hip
    return g;
  }
  function flask(b, L, k) { // 2026-11-17 (Laurent: the water pouch becomes a metal alcohol flask): a hip flask lying flat, the neck and screw cap toward +x
    // A Issue: steel in an olive canvas sleeve (no stencil: Laurent 2026-11-17); B Worn: dented dull pewter, scratched, the cap on a little chain; C LysCo: slate enamel, orange cap, the wordmark
    var len = 0.12, wid = 0.085, h = 0.022, bk = k === 'B' ? 'mangled' : k === 'C' ? 'paint' : 'steel', bc = k === 'B' ? 0x8a8c88 : k === 'C' ? 'lysBody' : 'steel';
    b.add('root', bk, bc, flaskBody(len, wid, h), [0, 0, 0]);
    var ny = h / 2 + 0.002;
    b.add('root', 'steel', 'steel', K.cyl(0.0075, 0.012, 8), [len / 2 + 0.005, ny, 0], X); // the neck
    var capK = k === 'C' ? 'paint' : 'steel', capC = k === 'A' ? 'black' : k === 'B' ? 0x8a8c88 : 'lysSafety';
    b.add('root', capK, capC, K.cyl(0.0095, 0.014, 10), [len / 2 + 0.017, ny, 0], X); // the screw cap
    if (k === 'A') {
      b.add('root', 'cloth', 'black', K.box(0.05, h + 0.006, wid + 0.002, 0.004), [-0.018, h / 2 + 0.002, 0], null, { noWear: true }); // the canvas sleeve (2026-11-17, Laurent: black, was olive)
    } else if (k === 'B') {
      b.add('root', 'mangled', bc, K.box(0.026, 0.004, 0.024, 0.002), [-0.025, h + 0.002, 0.014], [0.08, 0.3, 0.06]); // a dent
      [[-0.03, -0.02, 0.5], [0.01, 0.015, -0.3], [0.025, -0.022, 1.0]].forEach(function (c) { b.add('root', 'paint', 'sciWhite', K.box(0.028, 0.0008, 0.001), [c[0], h + 0.0025 + 0.004 * Math.pow(c[1] / (wid / 2), 2), c[1]], [0, c[2], 0], { noWear: true }); }); // scratches
      [0, 1, 2].forEach(function (n) { b.add('root', 'steel', 'steel', torus(0.003, 0.0008, 3, 6), [len / 2 + 0.012 - n * 0.006, h + 0.0008, 0.012 + n * 0.003], [PI / 2, 0, n % 2 ? PI / 2 : 0]); }); // the cap's chain
    } else {
      b.add('root', 'paint', 'lysSafety', K.box(0.012, h + 0.006, wid + 0.002, 0.004), [-0.03, h / 2 + 0.002, 0], null, { noWear: true }); // an orange band
      lysMark(b, 'root', 0.012, [0.012, h + 0.0012, 0]);
    }
  }
  function drinkingGlass(b, L, k) { // a tumbler: A plain, standing; B chipped and lying on its side, a dried stain; C with an orange band, a slate base and the wordmark
    if (k === 'B') {
      b.add('root', 'glass', 'glass', K.cyl(0.032, 0.095, 12, 0.036), [0, 0.035, 0], [0, -PI / 2, 0]);
      b.add('root', 'glass', 'glass', K.cyl(0.031, 0.012, 12), [-0.042, 0.035, 0], X);
      b.add('root', 'plastic', 0x6a4a2a, K.box(0.05, 0.002, 0.03), [-0.01, 0.0045, 0]); // the dried stain inside
      b.add('root', 'paint', 'sciWhite', K.box(0.04, 0.0012, 0.0012), [0.02, 0.06, 0.02], [0, 0.6, 0.3], { noWear: true }); // a crack
      return;
    }
    b.add('root', 'glass', 'glass', K.cyl(0.032, 0.095, 12, 0.036), [0, 0.0475, 0], UP);
    b.add('root', k === 'C' ? 'paint' : 'glass', k === 'C' ? 'lysBody' : 'glass', K.cyl(0.031, 0.012, 12), [0, 0.006, 0], UP);
    if (k === 'C') { b.add('root', 'paint', 'lysSafety', K.cyl(0.0345, 0.012, 12), [0, 0.06, 0], UP, { noWear: true }); lysMark(b, 'root', 0.01, [0, 0.035, 0.0335], true); }
  }
  function liquor(b, L, k) { // a bottle lying down, amber spirit: A full, cream label, black cap; B half drunk, a torn label, a rubber stopper, tape; C slate label, orange cap, the wordmark
    var r = 0.04, y = r;
    b.add('root', 'glass', 'glass', K.cyl(r, 0.19, 12), [-0.03, y, 0], X);
    b.add('root', 'plastic', 0x9a5418, k === 'B' ? K.box(0.17, 0.034, 0.06) : K.cyl(r * 0.88, 0.17, 12), k === 'B' ? [-0.035, 0.022, 0] : [-0.035, y - 0.002, 0], k === 'B' ? null : X); // B: half full, lying low
    b.add('root', 'glass', 'glass', K.cyl(r, 0.04, 12, 0.015), [0.085, y, 0], [0, -PI / 2, 0]);
    b.add('root', 'glass', 'glass', K.cyl(0.015, 0.06, 10), [0.135, y, 0], X);
    if (k === 'B') {
      b.add('root', 'polymer', 'black', K.cyl(0.013, 0.025, 8), [0.172, y, 0], X); // a rubber stopper (2026-11-17: no wood)
      tapeX(b, 0.015, 0.02, 0.135, y);
      b.add('root', 'paint', 'cardboard', K.cyl(r * 1.01, 0.05, 12), [-0.05, y, 0], [0.4, PI / 2, 0], { noWear: true }); // what is left of the label
    } else {
      b.add('root', 'paint', k === 'A' ? 'black' : 'lysSafety', K.cyl(0.017, 0.025, 10), [0.175, y, 0], X);
      b.add('root', 'paint', k === 'A' ? 'medCream' : 'lysBody', K.cyl(r * 1.01, 0.08, 12), [-0.04, y, 0], X, { noWear: true });
      if (k === 'C') lysMark(b, 'root', 0.012, [-0.04, y, r * 1.02 + 0.0005], true);
    }
  }
  function coffee(b, L, k) { // a vacuum-sealed brick of coffee (Laurent): A olive, B dark foil torn at a corner with beans out, C slate and orange
    var w = 0.11, h = 0.05, d = 0.07, col = k === 'A' ? 'od' : k === 'B' ? 0x3a2618 : 'lysBody';
    b.add('root', 'plastic', col, K.box(w, h, d, 0.004), [0, h / 2, 0]);
    [-0.03, 0.005, 0.035].forEach(function (x, i) { b.add('root', 'plastic', 0x22180f, K.box(0.003, 0.0015, d * 0.8), [x, h + 0.0005, 0], [0, 0.2 - i * 0.2, 0], { noWear: true }); }); // creases
    b.add('root', 'plastic', col, K.box(0.018, 0.004, d + 0.004), [w / 2 + 0.006, h - 0.004, 0]); // the folded seam
    b.add('root', 'plastic', k === 'C' ? 'lysSafety' : 'black', K.cyl(0.007, 0.002, 10), [-0.035, h + 0.001, -0.018], UP); // the valve
    if (k === 'B') {
      b.add('root', 'mangled', col, K.box(0.03, 0.004, 0.025, 0.001), [-0.05, h + 0.004, 0.03], [0.4, 0.5, 0.3]); // the torn corner
      [[-0.07, 0.04], [-0.078, 0.052], [-0.064, 0.058], [-0.085, 0.034]].forEach(function (c) { b.add('root', 'plastic', 0x2a1a10, sph(0.006, 4, 3), [c[0], 0.005, c[1]], null, { scale: [1.3, 0.8, 1] }); });
    }
    if (k === 'C') { b.add('root', 'paint', 'lysSafety', K.box(0.016, h + 0.001, d + 0.001), [0.035, h / 2, 0], null, { noWear: true }); lysMark(b, 'root', 0.01, [-0.01, h + 0.0012, -0.018]); }
    ink(L, k, 'COFFEE', 0.016, [k === 'C' ? -0.01 : 0.005, h + 0.0012, 0.012], FLAT);
  }
  function soilJar(b, L, k) { // a glass jar of dark soil, a screw lid, a paper label KANSAS 2077 (Laurent): A olive lid, B rusty taped lid, cracked glass, C orange lid, the wordmark
    var r = 0.04, h = 0.1;
    b.add('root', 'glass', 'glass', K.cyl(r, h, 12), [0, h / 2, 0], UP);
    b.add('root', 'plastic', 0x3e2a1a, K.cyl(r * 0.9, h * 0.72, 12), [0, h * 0.36 + 0.003, 0], UP);
    b.add('root', k === 'B' ? 'rusty' : 'paint', k === 'A' ? 'od' : k === 'B' ? 'scrap' : 'lysSafety', K.cyl(r * 1.04, 0.016, 12), [0, h + 0.008, 0], UP);
    var tilt = k === 'B' ? 0.12 : 0;
    b.add('root', 'paint', 'medCream', K.box(0.056, 0.032, 0.002), [0, h * 0.45, r + 0.0005], [0, 0, tilt], { noWear: true });
    L.push(label('KANSAS', 0.011, [0, h * 0.45 + 0.007, r + 0.002], [0, 0, tilt], 'black', null)); L.push(label('2077', 0.011, [0, h * 0.45 - 0.007, r + 0.002], [0, 0, tilt], 'black', null));
    if (k === 'B') {
      b.add('root', 'cloth', 'shivTape', K.box(0.02, 0.003, r * 2.2), [0.01, h + 0.017, 0], null, { noWear: true }); // tape over the lid
      b.add('root', 'paint', 'sciWhite', K.box(0.0012, 0.04, 0.0012), [-r * 0.7, h * 0.7, r * 0.72], [0, 0, 0.4], { noWear: true }); // a crack
    }
    if (k === 'C') lysMark(b, 'root', 0.012, [0, h + 0.0165, 0]);
  }
  function plushie(b, L, k) { // R475 (Laurent): a worn plush dinosaur on four stubby legs, a long raised neck, a tapering tail, soft back spikes, button eyes, patches
    var C = k === 'A' ? 0x6b8250 : k === 'B' ? 0x7a8790 : 0x56688a, S = k === 'A' ? 0xc8b88a : k === 'B' ? 0xa8a49a : 0xc8c4b8, P = k === 'A' ? 0xd0a038 : k === 'B' ? 0x8a6a5a : 'lysSafety';
    b.add('root', 'cloth', C, sph(0.1, 6, 5), [0, 0.1, 0], null, { scale: [1.3, 0.85, 0.8] });
    b.add('root', 'cloth', C, sph(0.042, 4, 3), [0.11, 0.165, 0], null, { scale: [1, 1.4, 1] }); // the neck
    b.add('root', 'cloth', C, sph(0.036, 4, 3), [0.145, 0.225, 0], null, { scale: [1, 1.4, 1] });
    b.add('root', 'cloth', C, sph(0.05, 5, 4), [0.18, 0.285, 0], null, { scale: [1.35, 0.9, 0.85] }); // the head
    b.add('root', 'cloth', S, sph(0.028, 4, 3), [0.235, 0.275, 0]); // the snout
    [[-0.15, 0.09, 0, 0.05], [-0.21, 0.065, 0.015, 0.038], [-0.255, 0.045, 0.03, 0.027], [-0.29, 0.03, 0.045, 0.018]].forEach(function (t) { b.add('root', 'cloth', C, sph(t[3], 4, 3), [t[0], t[1], t[2]]); }); // the tail
    [[0.07, 0.055], [0.07, -0.055], [-0.07, 0.055], [-0.07, -0.055]].forEach(function (l) { b.add('root', 'cloth', S, sph(0.034, 4, 3), [l[0], 0.03, l[1]], null, { scale: [1, 0.9, 1] }); }); // the legs
    [[-0.19, 0.095], [-0.12, 0.16], [-0.05, 0.19], [0.02, 0.192], [0.085, 0.2]].forEach(function (q, n) { var h = n === 0 ? 0.03 : 0.048; b.add('root', 'cloth', P, cone(0.02, h, 4), [q[0], q[1] + h / 2 - 0.006, 0], [0, PI / 4, 0.25]); }); // soft spikes along the back
    [-1, 1].forEach(function (s) {
      if (k === 'B' && s > 0) { [0.5, -0.5].forEach(function (a) { b.add('root', 'cloth', 'black', K.box(0.016, 0.003, 0.003), [0.2, 0.3, s * 0.036], [0, -s * 0.5, a], { noWear: true }); }); return; } // B: one eye gone, stitched over
      b.add('root', 'plastic', 'black', sph(0.008, 4, 3), [0.2, 0.3, s * 0.034]);
    });
    b.add('root', 'cloth', S, K.box(0.04, 0.035, 0.004), [0.02, 0.1, 0.079], [0, 0.1, 0.15], { noWear: true }); // a patch
    if (k === 'B') { b.add('root', 'cloth', 0x6a5a4a, K.box(0.03, 0.03, 0.004), [-0.06, 0.12, -0.075], [0, -0.2, -0.2], { noWear: true }); b.add('root', 'cloth', 0xe8e4dc, sph(0.016, 4, 3), [-0.02, 0.07, -0.078]); } // a second patch, stuffing poking out
    if (k === 'C') { b.add('root', 'cloth', 'lysWhite', K.box(0.03, 0.02, 0.002), [-0.08, 0.085, 0.073], [0, -0.3, 0], { noWear: true }); lysMark(b, 'root', 0.008, [-0.08, 0.085, 0.0745], true, 'lysInk'); } // the LysCo sewn-in tag (white tag: black Lys) (C: a LysCo toy)
  }

  // ---- Medical items (cannot be used) ----
  function testTubes(b, L, k) { // three stoppered test tubes in a small rack: A olive rack, red cross; B rusty rack, metal caps, one tube cracked and empty; C slate rack, orange stoppers
    var rk = k === 'B' ? 'rusty' : 'paint', rc = k === 'A' ? 'od' : k === 'B' ? 'scrap' : 'lysBody';
    b.add('root', rk, rc, K.box(0.1, 0.006, 0.035, 0.001), [0, 0.003, 0]);
    b.add('root', rk, rc, K.box(0.1, 0.004, 0.035, 0.001), [0, 0.06, 0]);
    [-1, 1].forEach(function (s) { b.add('root', rk, rc, K.box(0.004, 0.06, 0.035), [s * 0.048, 0.032, 0]); });
    [[-0.028, 0xc8d870], [0, 0xd88a7a], [0.028, 0x8ac8d8]].forEach(function (t, n) {
      b.add('root', 'glass', 'glass', K.cyl(0.008, 0.1, 8), [t[0], 0.056, 0], UP);
      if (!(k === 'B' && n === 1)) b.add('root', 'plastic', t[1], K.cyl(0.0068, 0.05, 8), [t[0], 0.032, 0], UP);
      b.add('root', k === 'B' ? 'rusty' : 'polymer', k === 'A' ? 'black' : k === 'B' ? 'scrap' : 'lysSafety', K.cyl(0.0085, 0.012, 8), [t[0], 0.11, 0], UP);
    });
    if (k === 'A') crossFront(L, 0.014, [0.03, 0.03, 0.0182]);
    if (k === 'B') { b.add('root', 'paint', 'sciWhite', K.box(0.0012, 0.03, 0.0012), [0.002, 0.07, 0.0085], [0, 0, 0.5], { noWear: true }); b.add('root', 'cloth', 'shivTape', K.box(0.03, 0.012, 0.002), [-0.02, 0.06, 0.0185], null, { noWear: true }); }
    if (k === 'C') lysMark(b, 'root', 0.008, [0, 0.0605, 0.0182], true);
  }
  function bloodSample(b, L, k) { // two blood tubes lying side by side: A red caps, white labels; B in a taped clear specimen bag, a stain; C set in a slate holder, orange caps
    var y = k === 'C' ? 0.016 : 0.008;
    if (k === 'C') { b.add('root', 'paint', 'lysBody', K.box(0.1, 0.012, 0.05, 0.002), [0, 0.006, 0]); lysMark(b, 'root', 0.008, [-0.02, 0.006, 0.0255], true); }
    [-0.012, 0.012].forEach(function (z, i) {
      var x0 = k === 'C' ? 0 : i * 0.006;
      b.add('root', 'glass', 'glass', K.cyl(0.008, 0.08, 8), [x0, y, z], X);
      b.add('root', 'plastic', 0x4a0c0a, K.cyl(0.0068, 0.06, 8), [x0 - 0.008, y, z], X);
      b.add('root', 'plastic', k === 'A' ? 0xa82a22 : k === 'B' ? 0x7a3a30 : 'lysSafety', K.cyl(0.0095, 0.018, 8), [x0 + 0.048, y, z], X);
      b.add('root', 'paint', 'sciWhite', K.cyl(0.0083, 0.03, 8), [x0 - 0.005, y, z], X, { noWear: true });
    });
    if (k === 'B') {
      b.add('root', 'glass', 'glass', K.box(0.12, 0.022, 0.06, 0.004), [0.005, 0.011, 0]); // the bag
      b.add('root', 'cloth', 'shivTape', K.box(0.014, 0.0225, 0.062), [-0.05, 0.011, 0], null, { noWear: true });
      b.add('root', 'paint', 'blood', K.box(0.03, 0.0012, 0.02), [0.02, 0.0226, -0.01], [0, 0.4, 0], { noWear: true }); // a smear on the bag
    }
    L.push(label('BLOOD', 0.006, [k === 'C' ? -0.011 : -0.005, y + 0.0088, -0.012], FLAT, 'black', null));
  }
  function surgeryTools(b, L, k) { // a scalpel, scissors, forceps and a clamp: A on an olive canvas wrap, B on a stained rag, tools rusty; C in a slate hard tray
    var ik = k === 'B' ? 'rusty' : 'steel', ic = k === 'B' ? 'scrap' : 'steel', y = 0.009;
    if (k === 'C') {
      b.add('root', 'paint', 'lysBody', K.box(0.38, 0.008, 0.17, 0.003), [0, 0.004, 0]);
      [[0, 0.083, 0.38, 0.004], [0, -0.083, 0.38, 0.004]].forEach(function (e) { b.add('root', 'paint', 'lysBody', K.box(e[2], 0.016, e[3]), [e[0], 0.008, e[1]]); });
      [-0.188, 0.188].forEach(function (x) { b.add('root', 'paint', 'lysBody', K.box(0.004, 0.016, 0.17), [x, 0.008, 0]); });
      b.add('root', 'paint', 'lysSafety', K.box(0.03, 0.01, 0.006), [0, 0.012, 0.086]); // the latch
      lysMark(b, 'root', 0.014, [-0.12, 0.0085, 0.055]);
      y = 0.011;
    } else {
      var wc = k === 'A' ? 'od' : 'shivRag';
      b.add('root', 'cloth', wc, K.box(0.38, 0.004, 0.17), [0, 0.002, 0], null, { noWear: true });
      b.add('root', 'cloth', wc, K.box(0.38, 0.004, 0.05), [0, 0.006, 0.065], null, { noWear: true }); // the pocket flap
      if (k === 'B') [[0.12, 0.02, 0.05], [-0.15, -0.05, 0.035]].forEach(function (s) { b.add('root', 'paint', 'blood', K.box(s[2], 0.001, s[2] * 0.7), [s[0], 0.0045, s[1]], [0, s[0] * 4, 0], { noWear: true }); });
      if (k === 'A') crossFront(L, 0.02, [0.15, 0.0085, 0.08]);
    }
    b.add('root', ik, ic, K.box(0.1, 0.004, 0.008, 0.001), [-0.12, y, -0.02]); // scalpel handle
    b.add('root', 'steel', 'steel', K.box(0.025, 0.002, 0.009), [-0.058, y, -0.02], [0, 0.1, 0]); // its blade
    [-1, 1].forEach(function (s) {
      b.add('root', ik, ic, K.box(0.08, 0.003, 0.005), [-0.005, y, -0.01 + s * 0.006], [0, s * 0.12, 0]); // scissor blades
      b.add('root', ik, ic, torus(0.011, 0.0022, 4, 8), [-0.055, y, -0.01 + s * 0.016], [PI / 2, 0, 0]); // finger rings
      b.add('root', ik, ic, K.box(0.1, 0.003, 0.004), [0.09, y, -0.015 + s * 0.008], [0, s * 0.06, 0]); // forceps arms
    });
    b.add('root', ik, ic, K.box(0.09, 0.004, 0.006), [0.11, y, -0.05]); // the clamp
    b.add('root', ik, ic, torus(0.009, 0.002, 4, 8), [0.06, y, -0.05], [PI / 2, 0, 0]);
  }
  function antibiotics(b, L, k) { // a pill bottle standing up, no label (Laurent 2026-11-17: removed): A amber, white cap; B scuffed, taped cap, pills spilled; C slate LysCo bottle, orange cap
    var r = 0.026, h = 0.072, glass = k !== 'C';
    b.add('root', glass ? 'glass' : 'plastic', glass ? 0xc87a20 : 'lysBody', K.cyl(r, h, 12), [0, h / 2, 0], UP);
    if (glass) b.add('root', 'plastic', 0xd0d4c8, K.cyl(r * 0.85, h * (k === 'B' ? 0.3 : 0.6), 10), [0, h * (k === 'B' ? 0.15 : 0.3) + 0.002, 0], UP); // the pills inside
    b.add('root', 'plastic', k === 'C' ? 'lysSafety' : 'sciWhite', K.cyl(r * 1.08, 0.02, 12), [0, h + 0.01, 0], UP);
    if (k === 'B') {
      b.add('root', 'cloth', 'shivTape', K.box(0.012, 0.026, r * 2.3), [0, h + 0.01, 0], null, { noWear: true });
      [[0.045, 0.01], [0.052, -0.012], [0.038, 0.028]].forEach(function (p) { b.add('root', 'plastic', 0xd0d4c8, K.cyl(0.005, 0.004, 6), [p[0], 0.002, p[1]], UP); });
      return;
    }
    if (k === 'C') lysMark(b, 'root', 0.008, [0, h * 0.48, r + 0.0008], true);
  }
  // ---- 2026-11-25 (Laurent): five more Valuables and the Small Fuel Canister (Hardware). Shapes, colours and the three looks [CLAUDE] ----
  function foodPaste(b, L, k) { // a squeezed food paste tube lying along x: crimped flat end, round shoulder, screw cap. A olive, B rolled up from the end, nearly empty; C slate LysCo
    var col = k === 'A' ? 'od' : k === 'B' ? 0x8f8a78 : 'lysBody', r = 0.017, len = k === 'B' ? 0.075 : 0.11;
    var body = K.cyl(r, len, 10); body.scale(1, 0.62, 1);
    b.add('root', 'plastic', col, body, [0.005, r * 0.62, 0], X);
    b.add('root', 'plastic', col, K.box(0.016, 0.003, r * 2.2), [0.005 - len / 2 - 0.006, 0.004, 0]); // the crimped end
    if (k === 'B') b.add('root', 'plastic', col, K.cyl(0.009, r * 2.1, 8), [0.005 - len / 2 - 0.012, 0.009, 0]); // rolled up
    b.add('root', 'plastic', col, K.cyl(r * 0.55, 0.012, 10, r * 0.9), [0.005 + len / 2 + 0.005, r * 0.62, 0], [0, -PI / 2, 0]); // the shoulder
    b.pivot('cap', 'root', [0.005 + len / 2 + 0.016, r * 0.62, 0]); b.add('cap', 'plastic', k === 'C' ? 'lysSafety' : 'black', K.cyl(0.0075, 0.012, 8), [0, 0, 0], X); // cap (2026-11-28: on its own pivot, food.js twists it off)
    if (k !== 'C') ink(L, k, k === 'B' ? 'PASTE' : 'FOOD PASTE', 0.008, [0.005, r * 1.24 + 0.0006, 0], FLAT); // C: no words (Laurent 2026-11-25), only the LysCo mark
    if (k === 'C') lysMark(b, 'root', 0.007, [0.032, r * 1.24 + 0.0008, 0]);
  }
  function pillBottle(b, L, k) { // an empty pill bottle lying on its side, the cap off beside it: A amber, B scuffed and cracked, C slate LysCo
    var r = 0.022, h = 0.062, glass = k !== 'C';
    b.add('root', glass ? 'glass' : 'plastic', glass ? (k === 'B' ? 0x9a6a2a : 0xc87a20) : 'lysBody', K.cyl(r, h, 12), [0, r, 0], X);
    b.add('root', glass ? 'glass' : 'plastic', glass ? 0xb87020 : 'lysBody', K.cyl(r * 0.75, 0.006, 10), [h / 2 + 0.003, r, 0], X); // the neck
    b.add('root', 'plastic', k === 'C' ? 'lysSafety' : 'sciWhite', K.cyl(r * 1.05, 0.016, 12), [h / 2 + 0.03, 0.008, 0.02], UP); // the cap, off, standing on its top
    if (k === 'B') b.add('root', 'mangled', 0x6a4a1a, K.box(0.03, 0.002, 0.004), [-0.005, r * 1.9, 0.004], [0, 0.4, 0], { noWear: true }); // a crack
    if (k === 'C') lysMark(b, 'root', 0.008, [0, r * 2 + 0.0005, 0]);
  }
  function rags(b, L, k) { // a crumpled bundle of rags: a few folded layers askew, a loose end. A olive and grey, B oil-stained, C LysCo orange shop rags
    var cols = k === 'A' ? ['od', 0x7d7f78, 0x5f6156] : k === 'B' ? ['shivRag', 0x4a4236, 0x6b5d48] : ['lysSafety', 0xc8642a, 'lysBody'];
    [[0, 0.006, 0, 0.13, 0.1, 0.2], [0.01, 0.016, 0.008, 0.11, 0.085, -0.45], [-0.012, 0.025, -0.006, 0.09, 0.07, 0.9]].forEach(function (p, i) {
      b.add('root', 'cloth', cols[i], K.box(p[3], 0.011, p[4], 0.004), [p[0], p[1], p[2]], [0.06 * (i - 1), p[5], 0.05 * i]);
    });
    b.add('root', 'cloth', cols[0], K.box(0.07, 0.005, 0.03, 0.002), [0.085, 0.003, -0.03], [0, -0.3, 0.08]); // a loose end on the floor
    if (k === 'B') [[0.02, -0.02], [-0.03, 0.025]].forEach(function (p) { b.add('root', 'cloth', 0x1c1a16, K.cyl(0.014, 0.0012, 8), [p[0], 0.0315, p[1]], UP, { noWear: true }); }); // oil stains
    if (k === 'C') lysMark(b, 'root', 0.01, [-0.012, 0.0312, -0.006]);
  }
  function utensil(b, L, k) { // a spork lying flat: the bowl with three short tines, a long handle. A steel, B bent and rusty, C slate polymer with an orange grip
    var mk = k === 'B' ? 'rusty' : k === 'C' ? 'polymer' : 'steel', mc = k === 'B' ? 'scrap' : k === 'C' ? 'lysBody' : 'steel', y = 0.004;
    var bowl = K.cyl(0.018, 0.005, 12); bowl.scale(1.35, 1, 1);
    b.add('root', mk, mc, bowl, [0.045, y, 0], UP);
    [-1, 0, 1].forEach(function (q) { b.add('root', mk, mc, K.box(0.012, 0.004, 0.005), [0.074, y, q * 0.0095]); }); // tines
    b.add('root', mk, mc, K.box(0.11, 0.004, 0.011, 0.002), [-0.03, y + (k === 'B' ? 0.006 : 0), 0], k === 'B' ? [0, 0.12, 0.12] : null); // the handle (B: bent up)
    if (k === 'C') b.add('root', 'plastic', 'lysSafety', K.box(0.05, 0.006, 0.0125, 0.002), [-0.06, y + 0.001, 0], null, { noWear: true });
    if (k === 'A') stencil(L, 'ISSUE', 0.005, [-0.04, y + 0.0022, 0], FLAT);
  }
  function feralTomato(b, L, k) { // a lumpy, misshapen tomato grown wild: lobes, a dark green calyx and stalk. A red, B overripe and split, C pale and mottled
    var red = k === 'A' ? 0xb0261a : k === 'B' ? 0x7a1812 : 0xc0602c, R = 0.04;
    var core = sph(R, 9, 6); core.scale(1, 0.78, 1);
    b.add('root', 'plastic', red, core, [0, R * 0.78, 0], null, { noWear: true });
    [[0.022, 0.012, 0.6], [-0.018, 0.02, 2.4], [0.004, -0.026, 4.2]].forEach(function (l) { var g = sph(R * 0.62, 6, 4); g.scale(1, 0.75, 1); b.add('root', 'plastic', red, g, [l[0], R * 0.62, l[1]], null, { noWear: true }); }); // the lobes
    for (var i = 0; i < 5; i++) { var a = i * PI * 2 / 5; b.add('root', 'plastic', 0x2f4a1e, K.box(0.016, 0.002, 0.005), [Math.cos(a) * 0.008, R * 1.56, Math.sin(a) * 0.008], [0, -a, 0.15], { noWear: true }); } // calyx
    b.add('root', 'plastic', 0x3a5424, K.cyl(0.0025, 0.012, 5), [0, R * 1.56 + 0.006, 0], UP, { noWear: true }); // stalk
    if (k === 'B') b.add('root', 'plastic', 0xd8a050, K.box(0.03, 0.003, 0.006), [0.014, R * 1.42, 0.012], [0.2, 0.5, 0], { noWear: true }); // the split
    if (k === 'C') [[0.02, 0.01], [-0.012, -0.018], [0.004, 0.024]].forEach(function (p) { b.add('root', 'plastic', 0x8a8a3a, K.cyl(0.007, 0.001, 8), [p[0], R * 1.5, p[1]], UP, { noWear: true }); }); // mottling
  }
  function fuelCanister(b, L, k) { // the Fuel Can prop made small: a polymer jerry can standing up, an X pressed in each side, a handle, a spout cap. A red, B scuffed and taped, C slate LysCo
    var W = 0.13, H = 0.15, D = 0.06, bh = H - 0.03;
    var col = k === 'C' ? 'lysBody' : k === 'B' ? 0x7e2a1e : 0x9c2a1e, dark = k === 'C' ? 0x2a2e33 : 0x6a1c14;
    b.add('root', 'polymer', col, K.box(W, bh, D, 0.008), [0, bh / 2, 0]);
    [-1, 1].forEach(function (s) { [-1, 1].forEach(function (q) { b.add('root', 'polymer', dark, K.box(W * 0.9, 0.007, 0.003), [0, bh / 2, s * (D / 2 + 0.001)], [0, 0, q * 0.75], { noWear: true }); }); });
    [-0.03, 0.01].forEach(function (x) { b.add('root', 'polymer', col, K.box(0.01, 0.025, 0.012), [x, bh + 0.0125, 0]); }); // handle posts
    b.add('root', 'polymer', col, K.box(0.07, 0.01, 0.014), [-0.01, bh + 0.025, 0]); // the handle
    b.add('root', 'polymer', k === 'C' ? 'lysSafety' : 'black', K.cyl(0.011, 0.016, 8), [W / 2 - 0.018, bh + 0.006, 0], [0, 0, -0.5]); // spout cap
    if (k === 'B') b.add('root', 'cloth', 'shivTape', K.box(0.03, 0.04, D + 0.003), [-W / 2 + 0.025, bh * 0.35, 0], [0, 0, 0.2], { noWear: true });
    if (k === 'C') lysMark(b, 'root', 0.012, [0, bh * 0.75, D / 2 + 0.002], true);
    else ink(L, k, 'FUEL', 0.012, [0, bh * 0.8, D / 2 + 0.002]);
  }
  var NEWITEMS = { multitool: multitool, sealingGel: sealingGel, emc: emc, fiberOptic: fiberOptic,
    foodPaste: foodPaste, pillBottle: pillBottle, rags: rags, utensil: utensil, feralTomato: feralTomato, fuelCanister: fuelCanister,
    rationCrackers: rationCrackers, flask: flask, drinkingGlass: drinkingGlass, liquor: liquor, coffee: coffee, soilJar: soilJar, plushie: plushie,
    testTubes: testTubes, bloodSample: bloodSample, surgeryTools: surgeryTools, antibiotics: antibiotics };
  function stashKey(b, L) { // 2026-11-17 (Laurent): an actual metal key, short, with a round head, lying flat
    var y = 0.004;
    b.add('root', 'steel', 'steel', torus(0.014, 0.0045, 6, 14), [-0.028, y, 0], [PI / 2, 0, 0]);
    b.add('root', 'steel', 'steel', K.cyl(0.0055, 0.008, 8), [-0.01, y, 0], X); // the collar
    b.add('root', 'steel', 'steel', K.cyl(0.0035, 0.032, 8), [0.01, y, 0], X); // the short shank
    b.add('root', 'steel', 'steel', K.box(0.007, 0.004, 0.01), [0.018, y, 0.006]); // the bit
    b.add('root', 'steel', 'steel', K.box(0.005, 0.004, 0.006), [0.007, y, 0.005]);
  }
  // 2026-11-23 (Laurent): the Supply Document (quest item, 1x1): "a clipboard with some papers on it". Lying flat, portrait, the clip
  // away from the picture's camera (-z). [CLAUDE] look: dark bakelite board (nothing is wood), a steel spring clip, four sheets a little
  // out of line under the top one, printed rows, a SUPPLY heading and a small LysCo mark (The RIG is a LysCo outpost). ~150 triangles.
  function supplyDocument(b, L) {
    var W = 0.16, D = 0.22, T = 0.005, y = T;
    b.add('root', 'bakelite', 0x4a3426, K.box(W, T, D), [0, T / 2, 0]); // the board
    [[0.006, 0.004, 0.05], [-0.005, 0.002, -0.035], [0.003, -0.003, 0.02]].forEach(function (q, i) { // sheets under the top one, a little skewed
      b.add('root', 'synth', i % 2 ? 0xe9e4d4 : 0xdcd6c2, K.box(0.142, 0.0008, 0.192), [q[0], y + 0.0005 + i * 0.0009, 0.008 + q[1]], [0, q[2], 0], { noWear: true });
    });
    var top = y + 0.0004 + 3 * 0.0009 + 0.0004;
    b.add('root', 'synth', 0xf0ead8, K.box(0.142, 0.0008, 0.192), [0, top, 0.01], null, { noWear: true }); // the top sheet
    var ink = 0x2c2f33, py = top + 0.0006;
    L.push(label('SUPPLY', 0.014, [-0.024, py, -0.058], FLAT, 'black', null));
    lysMark(b, 'root', 0.01, [0.046, py, -0.058], false, 'black');
    b.add('root', 'synth', ink, K.box(0.12, 0.0004, 0.0016), [0, py, -0.046], null, { noWear: true }); // rule under the heading
    for (var r = 0; r < 8; r++) { var len = r % 3 === 2 ? 0.07 : 0.11 - (r % 2) * 0.02; // printed rows, a short column of figures on the right
      b.add('root', 'synth', ink, K.box(len, 0.0003, 0.0022), [-0.06 + len / 2, py, -0.034 + r * 0.0125], null, { noWear: true });
      b.add('root', 'synth', ink, K.box(0.016, 0.0003, 0.0022), [0.052, py, -0.034 + r * 0.0125], null, { noWear: true });
    }
    b.add('root', 'synth', 0x3a5c8a, K.box(0.03, 0.0003, 0.008), [0.035, py, 0.085], [0, 0.15, 0], { noWear: true }); // a signature scrawl in blue
    // the clip: a steel plate riveted to the board, a curled lever across it
    var cz = -D / 2 + 0.022;
    b.add('root', 'steel', 'steel', K.box(0.075, 0.003, 0.034), [0, top + 0.002, cz]);
    b.add('root', 'steel', 'steel', K.cyl(0.0045, 0.06, 8), [0, top + 0.007, cz - 0.01], X);
    b.add('root', 'steel', 'steel', K.box(0.05, 0.002, 0.016), [0, top + 0.009, cz + 0.004], [0.35, 0, 0]);
    [-0.028, 0.028].forEach(function (x) { b.add('root', 'steel', 'steel', K.cyl(0.003, 0.002, 6), [x, top + 0.0045, cz + 0.008], UP); });
    var keep = new THREE.Group(); keep.userData.book = true; keep.name = 'portrait'; L.push(keep); // item-look.js: keep it portrait, the clip away
  }
  // 2026-11-26 (Laurent, R1553): the Doctor's Note, a quest item on the desk of Room 230C, Asclepius. Laurent gave no look: [CLAUDE]
  // placeholder, a sheet of paper folded once and lying half open, a few lines of blue handwriting on the top half. About 30 triangles.
  function doctorsNote(b, L) {
    var W = 0.15, D = 0.1, T = 0.0008, lift = 0.22; // lift: how far the upper half stands open at the fold (radians)
    b.add('root', 'synth', 0xe9e4d4, K.box(W, T, D), [0, T / 2, D / 2], null, { noWear: true });                     // the lower half, flat
    b.add('root', 'synth', 0xf0ead8, K.box(W, T, D), [0, T + Math.sin(lift) * D / 2, -Math.cos(lift) * D / 2], [lift, 0, 0], { noWear: true }); // the upper half, raised at its far edge
    for (var r = 0; r < 5; r++) { var len = r === 4 ? 0.05 : 0.1 - (r % 2) * 0.015; // blue handwriting on the lower half
      b.add('root', 'synth', 0x2f4f86, K.box(len, 0.0003, 0.0018), [-0.055 + len / 2, T + 0.0003, 0.02 + r * 0.013], [0, (r % 3 - 1) * 0.03, 0], { noWear: true }); }
  }
  // 2026-11-26 (Laurent, R1554): "the apple", "a round red container with a biohazard symbol" (quest item, The Doctor's Apple). [CLAUDE]
  // shapes: a sealed red polymer sphere about 13 cm across, a darker seam round its middle, a grey screw cap on top, a white
  // biohazard mark on the front and the back (decal:biohazard, models/weapon-kit.js). About 330 triangles.
  function doctorsApple(b, L) {
    var R = 0.064, sy = 0.94, cy = R * sy, red = 0xb01e1a, up = 0.4; // up: the mark sits this far (radians) above the seam
    var ball = sph(R, 12, 8); ball.scale(1, sy, 1);
    b.add('root', 'polymer', red, ball, [0, cy, 0]);
    b.add('root', 'polymer', 0x7a1210, K.cyl(R * 1.015, 0.008, 18), [0, cy, 0], UP);                                 // the seam
    b.add('root', 'polymer', 0x6a6e73, K.cyl(0.024, 0.016, 12), [0, cy + R * sy - 0.002, 0], UP);                     // the screw cap
    b.add('root', 'polymer', 0x55595e, K.cyl(0.026, 0.004, 12), [0, cy + R * sy - 0.008, 0], UP);                     // its collar
    [1, -1].forEach(function (f) {
      // on the upper half, tilted back to lie on the curve; turned half round (z) so the lone blade points up
      b.add('root', 'decal:biohazard', 0xf2f2f2, K.decal(0.044, 0.044), [0, cy + Math.sin(up) * R * sy * 1.02, f * Math.cos(up) * R * 1.02], f > 0 ? [-up, 0, PI] : [up, PI, PI], { noWear: true });
    });
  }
  // 2026-11-27 (Laurent, R1578: "the Captain's journal could have its own look"; no look given): three [CLAUDE] placeholder looks to pick
  // from in tools/item-viewer.html (Quest items, options A, B, C); the game uses CONFIG.itemModels.pick.quest.captainsJournal.
  // A book lying flat, the spine at -x, about the Recipe Book's size (18 x 13 cm). Each under 200 triangles.
  var JOURNAL = {
    A: function (b) { // navy hardback logbook: brass corner caps, a brass name plate, a black elastic strap, a red ribbon out the bottom
      var W = 0.17, D = 0.125, T = 0.003, P = 0.024, navy = 0x1f2a44, brass = 0xa8873e;
      b.add('root', 'cloth', navy, K.box(W, T, D), [0, T / 2, 0]);                                                   // back cover
      b.add('root', 'plastic', 0xe6dec6, K.box(W - 0.008, P, D - 0.006), [0.003, T + P / 2, 0], null, { noWear: true }); // pages
      b.add('root', 'cloth', navy, K.box(W, T, D), [0, T * 1.5 + P, 0]);                                             // front cover
      b.add('root', 'cloth', navy, K.box(0.007, P + 2 * T, D + 0.002, 0.002), [-W / 2 + 0.003, (P + 2 * T) / 2, 0]); // spine
      [[1, 1], [1, -1]].forEach(function (c) { // brass caps on the two open-edge corners, top and bottom cover
        [T / 2, T * 1.5 + P].forEach(function (y) { b.add('root', 'steel', brass, K.box(0.016, T + 0.001, 0.016), [c[0] * (W / 2 - 0.007), y, c[1] * (D / 2 - 0.007)]); });
      });
      b.add('root', 'steel', brass, K.box(0.05, 0.0012, 0.022, 0.002), [-0.01, T * 2 + P + 0.0006, -0.022]);         // name plate
      b.add('root', 'cloth', 0x121212, K.box(0.007, P + 2 * T + 0.003, D + 0.003), [W / 2 - 0.03, (P + 2 * T) / 2, 0], null, { noWear: true }); // the strap round the book
      b.add('root', 'cloth', 0x9a1f1f, K.box(0.006, 0.0008, 0.03), [0.02, T + 0.002, D / 2 + 0.012], null, { noWear: true }); // ribbon
    },
    B: function (b) { // black rubber field log: a flap from the back snapped onto the front, an orange spine label, grey pages
      var W = 0.165, D = 0.12, T = 0.005, P = 0.022, blk = 0x1b1c1e;
      b.add('root', 'polymer', blk, K.box(W, T, D, 0.002), [0, T / 2, 0]);
      b.add('root', 'plastic', 0xd2cdbd, K.box(W - 0.01, P, D - 0.008), [0.002, T + P / 2, 0], null, { noWear: true });
      b.add('root', 'polymer', blk, K.box(W, T, D, 0.002), [0, T * 1.5 + P, 0]);
      b.add('root', 'polymer', blk, K.box(0.009, P + 2 * T, D, 0.003), [-W / 2 + 0.004, (P + 2 * T) / 2, 0]);        // spine
      b.add('root', 'paint', 0xd8641e, K.box(0.0012, 0.014, 0.06), [-W / 2 - 0.0002, (P + 2 * T) / 2, 0], null, { noWear: true }); // spine label
      b.add('root', 'polymer', 0x26282b, K.box(0.004, P + 2 * T + 0.002, 0.034, 0.0015), [W / 2 + 0.002, (P + 2 * T) / 2, 0]); // the flap round the open edge
      b.add('root', 'polymer', 0x26282b, K.box(0.04, 0.0025, 0.034, 0.0012), [W / 2 - 0.018, T * 2 + P + 0.0012, 0]); // ...lying on the front
      b.add('root', 'steel', 0x8a8f94, K.cyl(0.0055, 0.003, 10), [W / 2 - 0.03, T * 2 + P + 0.0035, 0], UP);           // the snap
    },
    C: function (b) { // slate datalog folio, closed: two hard shells on a steel hinge, a steel clasp, a thin cyan status light
      var W = 0.17, D = 0.12, H = 0.011, slate = 0x2c3238;
      b.add('root', 'polymer', slate, K.box(W, H, D, 0.003), [0, H / 2, 0]);                                         // lower shell
      b.add('root', 'polymer', 0x353c43, K.box(W, H, D, 0.003), [0, H * 1.5 + 0.001, 0]);                             // upper shell
      b.add('root', 'paint', 0x15181b, K.box(W - 0.004, 0.0012, D - 0.004), [0, H + 0.0005, 0], null, { noWear: true }); // the seam
      b.add('root', 'steel', 0x7d848b, K.cyl(0.0055, D - 0.02, 10), [-W / 2 + 0.001, H + 0.0005, 0]);                 // hinge
      b.add('root', 'steel', 0x7d848b, K.box(0.008, H * 2 + 0.004, 0.026, 0.0015), [W / 2 + 0.001, H + 0.001, 0]);    // clasp
      b.add('root', 'plasma', 0x5fd0e0, K.box(0.05, 0.0008, 0.0025), [0.02, H * 2 + 0.0015, D / 2 - 0.012], null, { noWear: true }); // status light
      b.add('root', 'steel', 0x8b9096, K.box(0.04, 0.0008, 0.016, 0.0015), [-0.03, H * 2 + 0.0015, -0.02]);          // plate
    }
  };
  // 2026-11-23 (Laurent): the Gift Box a trader holds when your stash is full (CONFIG.hub.gift): "a 1x1 box with a bow". A cell is 22 cm.
  // [CLAUDE] look: a pale polymer box with a lid, a ribbon band both ways over the lid, and a bow of two loops and a knot on top.
  // Colours are placeholders (a pale box, a red ribbon). About 170 triangles.
  function giftBox(b, L) {
    var W = 0.17, H = 0.1, LH = 0.03, rib = 0xc2362e, bx = 0xe6e0d0, rw = 0.028;
    b.add('root', 'polymer', bx, K.box(W, H, W), [0, H / 2, 0]); // the box
    b.add('root', 'polymer', 0xd8d1be, K.box(W + 0.01, LH, W + 0.01), [0, H + LH / 2, 0]); // the lid, a little wider
    b.add('root', 'synth', rib, K.box(rw, H + LH + 0.002, W + 0.012), [0, (H + LH) / 2 + 0.001, 0], null, { noWear: true }); // ribbon front to back
    b.add('root', 'synth', rib, K.box(W + 0.012, H + LH + 0.002, rw), [0, (H + LH) / 2 + 0.001, 0], null, { noWear: true }); // ribbon side to side (same colour, one block each way)
    var top = H + LH + 0.001;
    [-1, 1].forEach(function (sd) { // the two loops of the bow, standing up and leaning out
      b.add('root', 'synth', rib, torus(0.026, 0.0065, 5, 12), [sd * 0.027, top + 0.022, 0], [0, 0, sd * 0.35], { noWear: true });
      b.add('root', 'synth', rib, K.box(0.014, 0.003, 0.034), [sd * 0.014, top + 0.0035, 0], [0, 0, sd * 0.35], { noWear: true }); // the tail under each loop
    });
    b.add('root', 'synth', rib, K.box(0.018, 0.018, 0.022), [0, top + 0.009, 0], null, { noWear: true }); // the knot
  }
  var MAKERS = { quest: { A: supplyDocument }, med: { A: medA, B: medB, C: medC }, ammo: { A: ammoA, B: ammoB, C: ammoC, D: ammoD }, ammoKind: { A: kindA, B: kindB, C: kindC }, key: { A: keyA, B: keyB, C: keyC },
    upgrade: { A: upgradeA, B: upgradeB, C: upgradeC }, bio: { A: bioA, B: bioB, C: bioC }, valuable: { A: valuableA, B: valuableB, C: valuableC },
    light: { A: lightA, B: lightB, C: lightC, D: lightD }, armour: { A: armourA, B: armourB }, helmet: { A: helmetA }, storage: { A: storageA, B: storageB, C: storageC, D: storageD }, grenade: { A: grenadeA, B: grenadeB, C: grenadeC } }; // Storage items // R415 armour // R370c; C, D: Darksights loops (R371)
  // Round 54: the named items modelled so far, per batch (batch 2: low-tier Upgrades)
  // 2026-11-26 (Laurent, Recipes for Lost Souls): the Recipe Books use the old plain Book, the one the ten named novels replaced (valuable look B)
  function recipeBook(b, L) { valuableB(b, L, { item: 'book' }); }
  var QUEST_LOOKS = { importantDocument: supplyDocument, doctorsNote: doctorsNote, doctorsApple: doctorsApple, recipeBookRig: recipeBook, recipeBookAsclepius: recipeBook, captainsJournal: JOURNAL.B /* 2026-11-27: its looks are picked by option (make0); Laurent's pick B, the Field Log (R1580) */ }; // 2026-11-26: quest item id -> its one look
  var MODELLED = { quest: ['importantDocument', 'doctorsNote', 'doctorsApple', 'recipeBookRig', 'recipeBookAsclepius', 'captainsJournal'], // 2026-11-26: the Recipe Books; 2026-11-27: the Captain's Journal
    // 2026-11-23: the Supply Document; 2026-11-26: the Doctor's Note, The Apple
    upgrade: ['bolts', 'metalPlates', 'batteries', 'wires', 'pipe', 'electricPanel', 'toolbox', 'holoScreen', 'holoChip', 'motherboard', 'multitool', 'sealingGel', 'emc', 'fiberOptic', 'brokenHolo', 'lightstick', 'fuelCanister'], // 2026-11-25: Small Fuel Canister // 2026-11-23: BPHS and Light Stick moved here from Valuables (Hardware) // 2026-11-17: four more (NEWITEMS, three looks) // batch 3 added the high tier
    bio: ['mandible', 'chitinPiece', 'chitinChunk', 'podFlesh', 'podOrgan', 'broodGland', 'roachHead', 'darkChitin', 'hybridChitin'], // batch 4; Roach Head 2026-11-17; Dark Chitin Piece 2026-11-25 (Chunk 2026-11-29)
    valuable: ['mre', 'waterBottle', 'ledPicture', 'bookDawn', 'bookBirds', 'bookTree', 'bookStar', 'bookArmoury', 'bookTides', 'bookEngine', 'bookNight', 'bookRings', 'bookAstropod', 'sunAmulet', 'cigarette', 'contraband', 'springStick', 'per4m',
      'rationCrackers', 'flask', 'drinkingGlass', 'liquor', 'coffee', 'soilJar', 'plushie', 'redEpsis', 'blueEpsis', 'dietEpsis', 'superEpsis', 'liteEpsis', 'foodPaste', 'pillBottle', 'rags', 'utensil', 'feralTomato'], // 2026-11-25: five more (NEWITEMS); 2026-11-17: seven more (NEWITEMS); 2026-11-21 Epsis Cola
    med: ['testTubes', 'bloodSample', 'surgeryTools', 'antibiotics'], // 2026-11-17: unusable Medical items (NEWITEMS; viewer group 'medical') // batch 5; cigarette 2026-11-16 (R422); Contraband, Spring Stick 2026-11-16
    light: ['scavLight', 'xls5Narrow', 'blueTint', 'xls5Wide', 'hdWorklite', 'dssSpot', 'darksights'],
    armour: ['armourCommon', 'armourUncommon', 'armourRare', 'armourEpic', 'armourPrime', 'scrapArmour', 'scorchedIron', 'pirateArmour1', 'pirateArmour2'],
    helmet: ['workerHelmet', 'securityHelmet', 'weldingMask', 'evaHelmet', 'blackEvaHelmet', 'officerHelmet', 'poacherMask', 'militaryHelmet', 'raiderHelmet', 'marineHelmet', 'rogueHelmet'], // 2026-11-21 (models/helmets.js); marineHelmet 2026-11-22; three more 2026-11-30
    storage: ['leatherPouch', 'metalCase', 'rookBag', 'weaponBox', 'largeCase', 'blackBag', 'keyWallet', 'giftBox', 'craftsman', 'medCase', 'portableWardrobe', 'trashCase', 'ammoCase'], // trashCase, ammoCase 2026-11-28 // medCase, portableWardrobe 2026-11-28 // craftsman 2026-11-26 // keyWallet 2026-11-22 (models/keycards.js)
    grenade: ['nailGrenade', 'flameGrenade', 'noiseGrenade'] }; // 2026-11-17 (three looks, R446 to R454) // Storage items // R415 // R370c flashlights
  function has(sp) { return !!(sp && sp.kind === 'loot' && MODELLED[sp.cat] && MODELLED[sp.cat].indexOf(sp.item) >= 0); }
  function group(sp) { return sp.kind === 'loot' ? (sp.cat === 'med' ? 'medical' : sp.cat) : sp.kind === 'ammo' && sp.variant ? 'ammoKind' : sp.kind; } // R401: special ammo kinds // Round 54: named loot items group by category
  // The option Laurent picked for this item (CONFIG.itemModels.pick); "picked" or no option = the picks
  function pickedOption(sp) {
    var P = IM().pick;
    if (sp.kind === "med") return P.med[sp.med];
    if (sp.kind === "ammo") return sp.variant ? P.ammo[sp.fam + ':' + sp.variant] || 'A' : P.ammo[sp.fam]; // R401: A until picked
    if (sp.kind === "loot") return (P[sp.cat] || {})[sp.item] || 'A'; // Round 54: picks per item, A until picked
    return P.key;
  }
  function make(sp, option) {
    if (!option || option === "picked") option = pickedOption(sp);
    if (sp.kind === "med" && BIG[option]) { // Round 51: the picks with big dressing D, E or F
      sp = Object.assign({}, sp, { bigDressing: option });
      return tag(make0(sp, sp.med === "instant" ? IM().pick.med.instant : IM().pick.med.overTime), sp, option);
    }
    if (sp.kind === "med" && sp.med === "overTime" && option === IM().pick.med.overTime && IM().pick.med.bigDressing) sp = Object.assign({}, sp, { bigDressing: IM().pick.med.bigDressing });
    return tag(make0(sp, option), sp, option);
  }
  function tag(g, sp, option) { g.userData.spec = sp; g.userData.option = option; return g; }
  // 2026-11-16 (R422): a single Cigarette lying down: tan filter, white paper, a grey unlit end (one look for every option)
  // 2026-11-16: Contraband and Spring Stick share it, with the paper colour from CONFIG.smoking.kinds
  function cigarette(b, L, sp) {
    var r = 0.0042, k = sp && CONFIG.smoking.kinds && CONFIG.smoking.kinds[sp.item];
    b.add('root', 'paint', 0xc8874a, K.cyl(r, 0.022, 10), [-0.032, r, 0], X);
    b.add('root', 'paint', k && k.paper != null ? k.paper : 0xece8e0, K.cyl(r, 0.066, 10), [0.012, r, 0], X); // never lit: the paper runs to the end (2026-11-16, Laurent: no grey tip)
  }
  // 2026-11-25 (Laurent, Smoke Sensitive mode): the candy bar lying flat, sealed in its wrapper (the kind's paper colour), crimped ends
  // R1467 (Laurent): no design on the wrapper, pure colour
  function candyBar(b, L, sp) {
    var Z = CONFIG.smoking.candy.size, k = sp && CONFIG.smoking.kinds && CONFIG.smoking.kinds[sp.item], col = k && k.paper != null ? k.paper : 0xece8e0;
    b.add('root', 'plastic', col, K.box(Z.len, Z.d + 0.002, Z.w + 0.002, 0.002), [0, (Z.d + 0.002) / 2, 0]);
    [1, -1].forEach(function (f) { b.add('root', 'plastic', col, K.box(0.008, 0.0015, Z.w + 0.004, 0.0005), [f * (Z.len / 2 + 0.004), (Z.d + 0.002) / 2, 0]); });
  }
  // 2026-11-17 (Laurent): the Rare Injector (no heal, stamina boost, slow resist): white, lab-made. One look for every option.
  // White plastic pen with a clear window over pale cyan fluid [CLAUDE shade], grey bands, the rarity-colour cap, a steel button.
  function injector(b, L, sp) {
    var s = IM().bigScale || 1, r = 0.012 * s, len = 0.13 * s, y = r * 1.1, white = 0xf1f2ee, grey = 0x9aa0a6;
    b.add('root', 'plastic', white, K.cyl(r, len, 12), [0, y, 0], X);
    b.add('root', 'paint', 0x7fe6f2, K.cyl(r * 0.78, 0.04 * s, 10), [-0.005 * s, y, 0], X, { noWear: true });   // fluid
    b.add('root', 'glass', 'glass', K.cyl(r * 1.04, 0.044 * s, 12), [-0.005 * s, y, 0], X, { noWear: true });   // window
    [-0.029, 0.019].forEach(function (x) { b.add('root', 'polymer', grey, K.cyl(r * 1.08, 0.005 * s, 12), [x * s, y, 0], X); });
    b.pivot('cap', 'root', [len / 2 + 0.012 * s, y, 0]);
    b.add('cap', 'plastic', rarityHex(sp.rarity), K.cyl(r * 1.12, 0.024 * s, 12), [0, 0, 0], X);
    b.add('root', 'steel', 'steel', K.cyl(r * 0.6, 0.01 * s, 10), [-len / 2 - 0.005 * s, y, 0], X);
    b.add('root', 'polymer', grey, K.box(0.03 * s, 0.002 * s, r * 0.9), [0.038 * s, y + r * 0.98, 0]); // a flat grey grip strip on top
  }
  // 2026-11-28 Bleeds: the four Bleed meds, three looks [CLAUDE] for Laurent to pick (CONFIG.itemModels.pick.med.<kind>;
  // options D to F show A). Motifs as the other meds: Bandages Common = Pirate (salvaged, rag and the red hand), Tourniquet
  // Uncommon and Hemoband Rare = Military (olive, black, buff), Coagulant Epic = LysCo (slate, safety orange, the mark).
  // The rarity colour shows on a cap, tab or band on each. All 1 x 1 cells, lying long side along x, front toward +z.
  //   A. Field issue: two taped gauze rolls / a strap loop with its windlass and clip / an elastic roll with its pad and bar / a slate pen injector
  //   B. Sealed packs: a vacuum-packed gauze brick / a rubber sleeve with the strap and rod showing / an olive vacuum pack / a slate case with a glass ampoule
  //   C. Salvage tech: a rusty gauze dispenser can / a rubber hose with a cam buckle and a pull ring / a hinged cuff with a gel pad and a dial / a plunger applicator with clot pellets
  var BLEED_MEDS = { bandage: 1, tourniquet: 1, hemoband: 1, coagulant: 1 };
  var BLEED_COL = { gauze: 0xe2dccb, gauzeDark: 0xb9ae94, black: 0x1c1d1f, rubber: 0x2a2b2d, clot: 0x5e0b0b, gel: 0x4a2622, film: 0xcfd4d2 };
  function BC() { return (IM().bleedBand) || 0x6a0c12; } // 2026-11-28 (Laurent): a deep red band on every Bleed med, so they read as Bleed meds
  function torusGeo(R, r, rs, ts, arc) { var g = new THREE.TorusGeometry(R, r, rs, ts, arc).toNonIndexed(); g.userData.round = true; return g; }
  function gauzeRoll(b, r, len, pos) { // a gauze roll along z, its ends a shade darker
    b.add('root', 'cloth', BLEED_COL.gauze, K.cyl(r, len, 12), pos);
    [-1, 1].forEach(function (k) { b.add('root', 'cloth', BLEED_COL.gauzeDark, K.cyl(r * 0.6, 0.002, 10), [pos[0], pos[1], pos[2] + k * len / 2], null, { noWear: true }); });
  }
  function loop(b, kind, col, a, c, h, t, y, n) { // a flat strap loop standing on edge: ellipse a (x) by c (z), h tall, t thick
    var per = Math.PI * (3 * (a + c) - Math.sqrt((3 * a + c) * (a + 3 * c))), seg = per / n * 1.08;
    for (var i = 0; i < n; i++) {
      var q = i / n * PI * 2, dx = -a * Math.sin(q), dz = c * Math.cos(q);
      b.add('root', kind, col, K.box(seg, h, t), [Math.cos(q) * a, y, Math.sin(q) * c], [0, Math.atan2(-dz, dx), 0]);
    }
  }
  var BLEED_LOOKS = {
    A: {
      bandage: function (b, L, sp, rc) { // two gauze rolls, the small one unrolling, bound with grey tape, the red hand on top
        var r = 0.024, r2 = 0.019;
        gauzeRoll(b, r, 0.05, [-0.02, r, 0]);
        gauzeRoll(b, r2, 0.046, [0.026, r2, -0.004]);
        b.add('root', 'cloth', BLEED_COL.gauze, K.box(0.05, 0.0015, 0.044), [0.062, 0.001, 0.0], [0, 0.18, 0], { noWear: true });       // the loose tail
        b.add('root', 'cloth', 'shivTape', K.cyl(r * 1.05, 0.014, 12), [-0.02, r, 0], null, { noWear: true });                         // tape round the big roll
        b.add('root', 'cloth', 'shivRag', K.box(0.012, 0.002, 0.03), [0.026, r2 * 2 + 0.0005, -0.004], null, { noWear: true });          // a rag tie on the small one
        b.add('root', 'plastic', rc, K.box(0.012, 0.004, 0.008, 0.001), [0.084, 0.002, 0.004]);                                      // the rarity clip on the tail
        b.add('root', 'cloth', BC(), K.cyl(r2 * 1.06, 0.012, 12), [0.026, r2, -0.004], null, { noWear: true });                      // the Bleed band round the small roll
      },
      tourniquet: function (b, L, sp, rc) { // a black strap rolled into a loop, the windlass rod across it, its clip and white time tab in front
        loop(b, 'polymer', BLEED_COL.black, 0.05, 0.03, 0.026, 0.003, 0.013, 14);
        loop(b, 'polymer', BLEED_COL.rubber, 0.045, 0.025, 0.024, 0.003, 0.012, 12);                                                // the inner turn
        b.add('root', 'polymer', BLEED_COL.black, K.cyl(0.0055, 0.104, 8), [0, 0.03, 0], X);                                         // the windlass
        [-1, 1].forEach(function (k) { b.add('root', 'plastic', rc, K.cyl(0.0068, 0.008, 8), [k * 0.054, 0.03, 0], X); });          // rarity end caps
        b.add('root', 'polymer', BC(), K.cyl(0.0064, 0.034, 8), [0, 0.03, 0], X, { noWear: true });                                  // the Bleed sleeve on the windlass
        b.add('root', 'polymer', BLEED_COL.black, K.box(0.032, 0.022, 0.012, 0.002), [0, 0.012, 0.036]);                             // the windlass clip
        [-1, 1].forEach(function (k) { b.add('root', 'polymer', BLEED_COL.black, K.box(0.006, 0.01, 0.012, 0.001), [k * 0.013, 0.028, 0.036]); }); // its two prongs
        b.add('root', 'paint', 'medCream', K.box(0.024, 0.011, 0.001), [0, 0.012, 0.0425], null, { noWear: true });                  // the time tab
        b.add('root', 'steel', 'steel', K.box(0.02, 0.02, 0.008, 0.002), [0, 0.012, -0.034]);                                        // the buckle
      },
      hemoband: function (b, L, sp, rc) { // an olive elastic roll, its white pad laid out with the elastic over it and the pressure bar on top
        var r = 0.022;
        b.add('root', 'cloth', 'od', K.cyl(r, 0.058, 14), [-0.03, r, 0]);
        [-1, 1].forEach(function (k) { b.add('root', 'cloth', rc, K.cyl(r * 1.02, 0.005, 14), [-0.03, r, k * 0.0265], null, { noWear: true }); }); // rarity edges
        b.add('root', 'cloth', BC(), K.cyl(r * 1.02, 0.012, 14), [-0.03, r, 0], null, { noWear: true });                          // the Bleed band
        b.add('root', 'cloth', 'medCream', K.box(0.052, 0.012, 0.058, 0.003), [0.03, 0.006, 0]);                                     // the pad
        b.add('root', 'cloth', 'od', K.box(0.074, 0.0025, 0.03), [0.018, 0.0128, 0]);                                                // elastic over the pad
        b.add('root', 'polymer', BLEED_COL.black, K.box(0.012, 0.009, 0.034, 0.002), [0.034, 0.018, 0]);                             // the pressure bar
        b.add('root', 'polymer', 'polymer', K.box(0.004, 0.004, 0.026), [0.034, 0.0235, 0]);                                         // its slot ridge
        L.push(label('', 0.012, [0.03, 0.0122, 0.022], FLAT, 'medRed', 'medCream', true));
      },
      coagulant: function (b, L, sp, rc) { // a slate LysCo pen: dark red window, orange safety collar, ribbed grip, rarity cap
        var pr = 0.012, len = 0.12, y = pr * 1.1;
        b.add('root', 'paint', 'lysBody', K.cyl(pr, len, 12), [0, y, 0], X);
        b.add('root', 'paint', BLEED_COL.clot, K.cyl(pr * 0.78, 0.04, 10), [-0.006, y, 0], X, { noWear: true });
        b.add('root', 'glass', 'glass', K.cyl(pr * 1.04, 0.044, 12), [-0.006, y, 0], X, { noWear: true });
        b.add('root', 'paint', 'lysSafety', K.cyl(pr * 1.06, 0.012, 12), [-0.045, y, 0], X, { noWear: true });
        b.add('root', 'paint', BC(), K.cyl(pr * 1.06, 0.008, 12), [0.016, y, 0], X, { noWear: true });                                // the Bleed band
        [0.026, 0.033, 0.04].forEach(function (x) { b.add('root', 'polymer', 'polymer', K.cyl(pr * 1.07, 0.003, 12), [x, y, 0], X); });
        b.pivot('cap', 'root', [len / 2 + 0.011, y, 0]);
        b.add('cap', 'plastic', rc, K.cyl(pr * 1.12, 0.022, 12), [0, 0, 0], X);
        b.add('root', 'steel', 'steel', K.cyl(pr * 0.6, 0.01, 10), [-len / 2 - 0.005, y, 0], X);
        LysKit.mark(b, 'root', 'up', y + pr * 1.02, 0, 0, 0.008, 0);
      }
    },
    B: {
      bandage: function (b, L, sp, rc) { // a vacuum-packed gauze brick in clear film, crimped ends, a rag tie, the red hand, a rarity tear tab
        b.add('root', 'cloth', BLEED_COL.gauze, K.box(0.07, 0.024, 0.05, 0.007), [0, 0.012, 0]);
        b.add('root', 'glass', 'glass', K.box(0.074, 0.027, 0.054, 0.008), [0, 0.0135, 0], null, { noWear: true });
        [-1, 1].forEach(function (k) { b.add('root', 'plastic', BLEED_COL.film, K.box(0.008, 0.002, 0.054), [k * 0.04, 0.012, 0], null, { noWear: true }); });
        b.add('root', 'cloth', 'shivRag', K.box(0.014, 0.029, 0.056), [-0.014, 0.0145, 0], [0, 0, 0.05], { noWear: true });
        b.add('root', 'plastic', rc, K.box(0.01, 0.002, 0.014), [0.046, 0.012, 0.016], null, { noWear: true });
        b.add('root', 'cloth', BC(), K.box(0.012, 0.0285, 0.0565), [0.018, 0.01425, 0], null, { noWear: true });                      // the Bleed band round the brick
      },
      tourniquet: function (b, L, sp, rc) { // a black rubber sleeve, the strap end out one side, the rod and its cap out the other, a blank tab and cross
        b.add('root', 'polymer', BLEED_COL.rubber, K.box(0.09, 0.03, 0.042, 0.009), [0, 0.015, 0]);
        b.add('root', 'polymer', BLEED_COL.black, K.box(0.03, 0.003, 0.026, 0.001), [0.055, 0.004, 0.004], [0, 0.12, 0]);          // the strap's end
        b.add('root', 'polymer', BLEED_COL.black, K.cyl(0.0055, 0.03, 8), [-0.052, 0.022, 0], X);                                   // the rod
        b.add('root', 'plastic', rc, K.cyl(0.0068, 0.008, 8), [-0.068, 0.022, 0], X);
        b.add('root', 'polymer', BLEED_COL.black, K.box(0.07, 0.004, 0.008), [0, 0.031, -0.012], null, { noWear: true });            // a moulded rib
        b.add('root', 'paint', 'medCream', K.box(0.03, 0.001, 0.016), [0.012, 0.0305, 0.008], null, { noWear: true });
        b.add('root', 'polymer', BC(), K.box(0.012, 0.0315, 0.0435, 0.002), [0.034, 0.015, 0], null, { noWear: true });              // the Bleed band
        L.push(label('', 0.012, [-0.018, 0.031, 0.008], FLAT, 'medRed', 'medCream', true));
      },
      hemoband: function (b, L, sp, rc) { // an olive vacuum pack, crimped ends, a cream label with the cross, a buff stripe, a rarity tear notch
        b.add('root', 'plastic', 'od', K.box(0.09, 0.016, 0.07, 0.006), [0, 0.008, 0]);
        [-1, 1].forEach(function (k) { b.add('root', 'plastic', 'od', K.box(0.012, 0.003, 0.074), [k * 0.05, 0.004, 0]); });
        b.add('root', 'paint', 'medCream', K.box(0.044, 0.001, 0.036), [0.006, 0.0162, 0.004], null, { noWear: true });
        b.add('root', 'paint', 'stencil', K.box(0.088, 0.001, 0.006), [0, 0.0162, -0.026], null, { noWear: true });
        b.add('root', 'plastic', BC(), K.box(0.012, 0.0165, 0.0705), [-0.032, 0.0083, 0], null, { noWear: true });                   // the Bleed band
        b.add('root', 'plastic', rc, K.box(0.012, 0.0035, 0.01), [0.05, 0.004, 0.032]);
        L.push(label('', 0.022, [0.006, 0.0166, 0.004], FLAT, 'medRed', 'medCream', true));
      },
      coagulant: function (b, L, sp, rc) { // a slate hard case, a glass top showing a dark red ampoule, an orange latch, a rarity stripe
        b.add('root', 'paint', 'lysBody', K.box(0.1, 0.022, 0.046, 0.004), [0, 0.011, 0]);
        b.pivot('lid', 'root', [0, 0.022, -0.023]);
        b.add('lid', 'paint', 'lysBody', K.box(0.1, 0.006, 0.046, 0.002), [0, 0.003, 0.023]);
        b.add('root', 'paint', BLEED_COL.clot, K.cyl(0.006, 0.05, 10), [-0.006, 0.028, 0.004], X, { noWear: true });              // the fluid
        b.add('root', 'glass', 'glass', K.cyl(0.007, 0.064, 10, 0.003), [-0.006, 0.028, 0.004], [0, -PI / 2, 0], { noWear: true }); // the ampoule
        b.add('lid', 'glass', 'glass', K.box(0.07, 0.002, 0.02), [-0.006, 0.0062, 0.027], null, { noWear: true });                  // the window
        b.add('root', 'paint', 'lysSafety', K.box(0.016, 0.014, 0.004, 0.001), [0, 0.02, 0.025], null, { noWear: true });          // the latch
        b.add('root', 'paint', BC(), K.box(0.1005, 0.006, 0.0465), [0, 0.006, 0], null, { noWear: true });                           // the Bleed band round the case
        b.add('lid', 'plastic', rc, K.box(0.1, 0.0015, 0.005), [0, 0.0062, 0.008], null, { noWear: true });
        LysKit.mark(b, 'lid', 'up', 0.0062, 0.039, 0, 0.007, 0);
      }
    },
    C: {
      bandage: function (b, L, sp, rc) { // a rusty salvaged dispenser can on its side, gauze feeding out of a slot and down the front, the red hand
        var R = 0.026, len = 0.07, y = R;
        b.add('root', 'rusty', 'scrap', K.cyl(R, len, 14), [0, y, 0], X);
        [-1, 1].forEach(function (k) { b.add('root', 'steel', 'steel', K.cyl(R * 1.05, 0.004, 14), [k * len / 2, y, 0], X); });
        b.add('root', 'steel', 'steel', K.box(0.046, 0.004, 0.008), [0, y * 2 - 0.001, 0.006]);                                       // the slot lip
        b.add('root', 'cloth', BLEED_COL.gauze, K.box(0.04, 0.0015, 0.024), [0, y * 2 + 0.002, 0.018], [0.5, 0, 0], { noWear: true }); // gauze out of the slot
        b.add('root', 'cloth', BLEED_COL.gauze, K.box(0.04, 0.0015, 0.03), [0, 0.016, R + 0.004], [-1.25, 0, 0], { noWear: true });   // and down the front
        b.add('root', 'cloth', 'shivRag', K.cyl(R * 1.08, 0.012, 10), [-0.024, y, 0], [0.15, PI / 2, 0], { noWear: true });
        b.add('root', 'plastic', rc, K.cyl(0.006, 0.006, 8), [len / 2 + 0.004, y, 0], X);                                           // a rarity knob on the end
        b.add('root', 'paint', BC(), K.cyl(R * 1.03, 0.014, 14), [0.014, y, 0], X, { noWear: true });                               // the Bleed band round the can
      },
      tourniquet: function (b, L, sp, rc) { // a black rubber hose coiled flat, a steel cam buckle, a rarity pull ring
        b.add('root', 'polymer', BLEED_COL.rubber, torusGeo(0.04, 0.006, 5, 16), [0, 0.006, 0], [PI / 2, 0, 0]);
        b.add('root', 'polymer', BLEED_COL.rubber, torusGeo(0.031, 0.006, 5, 12, PI * 1.5), [0, 0.0105, 0], [PI / 2, 0, 0.6]);        // the second turn
        b.add('root', 'steel', 'steel', K.box(0.03, 0.014, 0.018, 0.002), [0, 0.012, 0.04]);                                         // the cam buckle
        b.add('root', 'steel', 'steel', K.cyl(0.004, 0.034, 8), [0, 0.02, 0.04], X);                                                // its pin
        b.add('root', 'polymer', BC(), torusGeo(0.04, 0.0066, 5, 16, 0.5), [0, 0.006, 0], [PI / 2, 0, -1.0]);                         // the Bleed sleeve on the hose
        b.add('root', 'plastic', rc, torusGeo(0.011, 0.0022, 5, 14), [0.022, 0.003, 0.058], [PI / 2, 0, 0]);                        // the pull ring
        b.add('root', 'polymer', BLEED_COL.rubber, K.box(0.012, 0.004, 0.012), [0.014, 0.004, 0.05]);                               // the ring's tab
      },
      hemoband: function (b, L, sp, rc) { // a rigid hinged cuff standing open like a C, a dark gel pad inside, a rarity ratchet dial at the back
        var n = 8, R = 0.038, a0 = 0.7, a1 = PI * 2 - 0.7;
        for (var i = 0; i < n; i++) {
          var a = a0 + (a1 - a0) * (i + 0.5) / n, seg = (a1 - a0) / n * R * 1.12;
          b.add('root', 'polymer', 'od', K.box(seg, 0.032, 0.006), [Math.cos(a) * R, 0.016, Math.sin(a) * R], [0, -a - PI / 2, 0]);
          b.add('root', 'plastic', BLEED_COL.gel, K.box(seg, 0.024, 0.004), [Math.cos(a) * (R - 0.005), 0.016, Math.sin(a) * (R - 0.005)], [0, -a - PI / 2, 0]);
        }
        [a0, a1].forEach(function (a) { b.add('root', 'steel', 'steel', K.cyl(0.004, 0.034, 8), [Math.cos(a) * R, 0.017, Math.sin(a) * R], UP); }); // the latch pins
        b.add('root', 'steel', 'steel', K.cyl(0.011, 0.006, 10), [-R - 0.006, 0.016, 0], [0, PI / 2, 0]);                            // the ratchet housing
        b.add('root', 'plastic', rc, K.cyl(0.009, 0.006, 10), [-R - 0.011, 0.016, 0], [0, PI / 2, 0]);                                // the dial
        for (var j = 0; j < n; j++) { var aj = a0 + (a1 - a0) * (j + 0.5) / n; b.add('root', 'plastic', BC(), K.box((a1 - a0) / n * R * 1.12, 0.006, 0.0065), [Math.cos(aj) * R, 0.016, Math.sin(aj) * R], [0, -aj - PI / 2, 0], { noWear: true }); } // the Bleed band round the cuff
      },
      coagulant: function (b, L, sp, rc) { // a slate plunger applicator: dark red clot pellets in a window, an orange flange and thumb disc, a rarity nozzle
        var r = 0.013, len = 0.08, y = 0.016;
        b.add('root', 'paint', 'lysBody', K.cyl(r, len, 12), [0, y, 0], X);
        for (var i = 0; i < 5; i++) b.add('root', 'paint', BLEED_COL.clot, K.box(0.006, 0.007, 0.007, 0.002), [-0.004 + i * 0.008, y + 0.002, 0.004 * (i % 2 ? 1 : -1)], [0.4 * i, 0.3, 0], { noWear: true });
        b.add('root', 'glass', 'glass', K.cyl(r * 1.04, 0.044, 12), [0.012, y, 0], X, { noWear: true });
        b.add('root', 'plastic', rc, K.cyl(r * 0.8, 0.022, 10, r * 0.35), [len / 2 + 0.011, y, 0], [0, -PI / 2, 0]);                  // the nozzle
        b.add('root', 'paint', BC(), K.cyl(r * 1.05, 0.01, 12), [-0.022, y, 0], X, { noWear: true });                                // the Bleed band
        b.add('root', 'paint', 'lysSafety', K.box(0.006, 0.03, 0.006, 0.001), [-len / 2 + 0.004, y, 0], null, { noWear: true });      // the finger flange
        b.add('root', 'steel', 'steel', K.cyl(0.003, 0.026, 8), [-len / 2 - 0.013, y, 0], X);                                       // the plunger rod
        b.add('root', 'paint', 'lysSafety', K.cyl(0.01, 0.004, 12), [-len / 2 - 0.027, y, 0], X, { noWear: true });                  // the thumb disc
        LysKit.mark(b, 'root', 'up', y + r * 1.02, 0, -0.024, 0.007, 0);
      }
    }
  };
  function bleedMed(b, L, sp, option) {
    var look = BLEED_LOOKS[option] || BLEED_LOOKS.A;
    look[sp.med](b, L, sp, rarityHex(sp.rarity));
  }
  // 2026-11-21 (Laurent): an Epsis Cola can lying on its side, the lid at +x, the label's logo facing up (models/cola-can.js)
  function colaCan(b, L, sp) {
    var lie = new THREE.Group(), c = ColaCan.build(sp.item); c.rotation.y = -PI / 2; lie.add(c); // the label's front (u 0.25) faces up
    lie.rotation.z = -PI / 2; lie.position.set(-ColaCan.size.h / 2, 0, 0);
    // rolled on its axis so the label faces the grid picture's camera (it looks down at IM().picture.pitch from the front)
    var roll = new THREE.Group(); roll.position.y = ColaCan.size.r; roll.rotation.x = PI / 2 - ((IM().picture && IM().picture.pitch) || PI / 2); roll.add(lie); roll.name = 'cola';
    L.push(roll);
  }
  // 2026-11-22 (Laurent): a Light Stick lying flat in the wardrobe colour (models/lightstick.js), long side along x
  function lightStickItem(b, L, sp) { if (window.LightStick) L.push(LightStick.build(LightStick.colour())); }
  // 2026-11-21: helmets and the Welder Mask (HelmetModels, one look each), standing as worn, face toward +z (the picture's camera)
  // Tipped back so its front faces the grid picture's camera (it looks down at IM().picture.pitch from the front) and on the floor
  // it lies on its back, face up [CLAUDE]; set back on the floor after the tip
  function helmetA(b, L, sp) {
    if (!window.HelmetModels) return;
    var hm = HelmetModels.build(sp.item, sp.mask), tip = new THREE.Group(); tip.add(hm); // 2026-11-26: sp.mask, the mask on it
    tip.rotation.x = -((IM().picture && IM().picture.pitch) || 0.95) * (IM().helmetTip === undefined ? 0.85 : IM().helmetTip);
    var w = new THREE.Group(); w.add(tip); w.updateMatrixWorld(true);
    var bb = new THREE.Box3().setFromObject(tip); tip.position.y = -bb.min.y; tip.position.z = -(bb.min.z + bb.max.z) / 2;
    w.name = 'helmet'; L.push(w);
  }
  // 2026-11-21 (Laurent): the ten named books (models/book-covers.js), lying flat, cover up, the title away from the
  // picture's camera (item-look.js keeps a book upright: no long-side turn)
  var BOOKS = null;
  function bookCover(id) { if (!BOOKS) { BOOKS = {}; ((CONFIG.loot.items || {}).valuable || []).forEach(function (d) { if (d.cover) BOOKS[d.id] = d.cover; }); } return BOOKS[id]; }
  function book(b, L, sp) { if (window.BookCovers) { L.push(BookCovers.build(bookCover(sp.item))); } else valuableB(b, L, { item: 'book' }); } // without the cover file: the old plain Book
  function make0(sp, option) {
    var b = K.builder(), L = [], gr = (sp.kind === 'loot' && sp.item === 'brokenHolo' ? MAKERS.valuable : MAKERS[group(sp)]) || {}, fn = gr[option] || gr.A; // 2026-11-23: the BPHS is Hardware now, its looks stay in the valuable makers
    if (sp.kind === 'loot' && CONFIG.smoking.kinds && CONFIG.smoking.kinds[sp.item]) fn = sp.candy ? candyBar : cigarette; // 2026-11-25: sp.candy = Smoke Sensitive mode
    if (sp.kind === 'loot' && CONFIG.cola && CONFIG.cola.kinds[sp.item]) fn = colaCan;
    if (sp.kind === 'loot' && sp.item === 'lightstick') fn = lightStickItem; // 2026-11-22
    if (sp.kind === 'loot' && bookCover(sp.item)) fn = book; // 2026-11-21: the named books (one look for every option) // 2026-11-21: Epsis Cola (one look for every option)
    if (sp.kind === 'loot' && NEWITEMS[sp.item]) { var look = 'ABC'.indexOf(option) >= 0 ? option : 'A'; fn = function (b2, L2) { NEWITEMS[sp.item](b2, L2, look); }; } // 2026-11-17: three looks (R476)
    if (sp.kind === 'ammo' && sp.fam === 'nails') fn = nailRack; // 2026-11-29: the Nail Rack (one look)
    if (sp.kind === 'ammo' && sp.fam === 'flare') fn = flareAmmo; // 2026-11-21: Flares (one look, every colour)
    if (sp.kind === 'key' && sp.unique && sp.unique === CONFIG.loot.containers.stash.needsKey) fn = stashKey; // 2026-11-17 (Laurent): the Stash Key's own model
    if (sp.kind === 'loot' && sp.item === 'bolts' && window.BoltMoney && IM().boltMoney && IM().boltMoney.looks[option]) fn = function (b2) { BoltMoney.build(b2, option, sp.pile); }; // 2026-11-26: the currency looks D, E, F (models/bolt-money.js)
    if (sp.kind === 'loot' && sp.item === 'giftBox') fn = giftBox; // 2026-11-23: the trader's Gift Box
    if (sp.kind === 'loot' && sp.cat === 'quest' && QUEST_LOOKS[sp.item]) fn = QUEST_LOOKS[sp.item]; // 2026-11-26: each quest item its own model
    if (sp.kind === 'loot' && sp.cat === 'quest' && sp.item === 'captainsJournal') fn = JOURNAL[option] || JOURNAL.A; // 2026-11-27: three looks (R1578)
    if (sp.kind === 'loot' && sp.item === 'keyWallet' && window.Keycards) fn = function (b2, L2) { L2.push(Keycards.buildWallet(CONFIG.keycards.walletPick, false)); }; // 2026-11-22: the Keycard Wallet (R1271 Rubber pouch)
    if (sp.kind === 'key' && sp.card && window.Keycards && Keycards.SETS[sp.card]) fn = function (b2, L2) { L2.push(Keycards.build(sp.card, null, sp.unique, sp.hex)); }; // 2026-11-22: the map's keycard (models/keycards.js)
    if (sp.kind === 'med' && sp.med === 'injector') injector(b, L, sp);
    else if (sp.kind === 'med' && BLEED_MEDS[sp.med]) bleedMed(b, L, sp, option); // 2026-11-28 Bleeds: looks A, B, C (BLEED_LOOKS)
    else if (sp.kind === 'med') { var big = ['rare', 'epic', 'prime'].indexOf(sp.rarity) >= 0; fn(b, L, sp, motif(sp.rarity), big ? IM().bigScale : 1, big); }
    else fn(b, L, sp);
    var g = b.build('item-' + (sp.item || sp.kind) + '-' + option);
    L.forEach(function (m) { g.add(m); });
    return g;
  }
  function list() {
    var out = [];
    CONFIG.loot.rarities.forEach(function (r) { Object.keys(CONFIG.meds[r] || {}).filter(function (k) { var e = CONFIG.meds[r][k]; return e && typeof e === 'object' && !Array.isArray(e); }).forEach(function (m) { out.push({ kind: 'med', rarity: r, med: m }); }); }); // 2026-11-17: + the Rare Injector
    Object.keys(CONFIG.loot.ammoFound).forEach(function (f) { out.push({ kind: 'ammo', fam: f }); }); // R386: Shells too
    Object.keys(CONFIG.ammoKinds || {}).forEach(function (f) { Object.keys(CONFIG.ammoKinds[f]).forEach(function (k) { if (k) out.push({ kind: 'ammo', fam: f, variant: k }); }); }); // R401
    [1, 2, 3].forEach(function (l) { out.push({ kind: 'key', level: l }); });
    out.push({ kind: 'key', unique: 'CLOSET KEY' }); // one of Laurent's example names (R201)
    out.push({ kind: 'key', unique: CONFIG.loot.containers.stash.needsKey }); // 2026-11-17: the Stash Key (own model)
    Object.keys(MODELLED).forEach(function (cat) { // Round 54: named loot items that have models
      ((CONFIG.loot.items || {})[cat] || []).forEach(function (d) { if (MODELLED[cat].indexOf(d.id) >= 0) out.push({ kind: 'loot', cat: cat, item: d.id, rarity: d.rarity }); });
    });
    return out;
  }
  function name(sp) {
    if (sp.kind === 'med') return (CONFIG.meds[sp.rarity][sp.med].name ? CONFIG.meds[sp.rarity][sp.med].name.toUpperCase() + ' - ' : '') + sp.rarity.toUpperCase() + ' ' + (sp.med === 'instant' ? 'INSTANT' : sp.med === 'overTime' ? 'OVER TIME' : sp.med.toUpperCase()) + (sp.med === 'injector' || BLEED_MEDS[sp.med] ? '' : ' (' + motif(sp.rarity).id + ')');
    if (sp.kind === 'ammo') return sp.variant ? CONFIG.ammoKinds[sp.fam][sp.variant].name : CONFIG.loot.ammoName[sp.fam];
    if (sp.kind === 'loot') return ((CONFIG.loot.items[sp.cat] || []).filter(function (d) { return d.id === sp.item; })[0] || { name: sp.item }).name.toUpperCase() + ' (' + sp.rarity + ')';
    return sp.unique ? sp.unique + ' (unique)' : 'LEVEL ' + sp.level + ' KEY';
  }
  return { make: make, list: list, name: name, options: OPTIONS, motif: motif, group: group, has: has };
})();
