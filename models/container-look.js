// ContainerLook: models for the container types of 2026-11-12, each with a closed and an opened state.
//   ContainerLook.build(type, def, option) -> { group, set(amount), dark(on), model }
//     group  THREE.Group at the container's floor position, turned to face def.facing (s = +z, n = -z, e = +x, w = -x)
//     set(a) 0..1: how far the lid / door / drawer is open (animated by loot.js); 1 = CONFIG.containerModels.openMax of the motion
//     lamp {x, y, z, front}: where loot.js puts the search lamp (group space; front = flat on the front face)
//     dark(on): the opened state (CONFIG.loot.openedDarken x every colour; a panel's screen goes dead, a keypad light turns green)
//   option: '0' (the grey-box placeholder of 2026-11-12), 'A' or 'B' (2026-11-13: textured models, Claude's proposals, made
//   with WeaponKit's painted textures at CONFIG.containerModels.texelsPerMetre). Without option: CONFIG.containerModels.pick[type].
//   ContainerLook.options[type] = { A: { name, note }, B: { ... } } for the viewer (tools/container-viewer.html).
// The footprint is def.w x def.d (a container facing east or west is turned, so its depth is def.w). Every part is sized from
// W, H, D, so any size placed in BluuPrints works. Types: drawer, lockers, trash, safe, panel, stash (CONFIG.loot.containers[type].look).
// 2026-11-13: also A and B for the three original loot containers (locker = Small Locker, crate, bigBox); their '0' is today's
// textured box. ContainerLook.lookFor(type): the look the game draws with ContainerLook, or null (world.js draws the box).
// Named pivots that move: drawer0..2, doorL, doorR, door, hatch, lid, lidL, lidR, heap.
var ContainerLook = (function () {
  var PI = Math.PI;
  var COL = {
    drawer: { body: 0x59635c, accent: 0x8a948c }, lockers: { body: 0x4f6573, accent: 0x9ab3c2 }, trash: { body: 0x4a3b2c, accent: 0x6b5a45 },
    safe: { body: 0x2b2f33, accent: 0xd0a63a }, panel: { body: 0x30363a, accent: 0x39ff88 }, stash: { body: 0x1f1414, accent: 0x9a2a2a },
    desk: { body: 0x56605b, accent: 0x8a948c }, drum: { body: 0x4f3524, accent: 0x6b5a45 }
  };
  function CM() { return CONFIG.containerModels || { pick: {}, colours: {} }; }
  function C(k) { return CM().colours[k]; }

  var options = {
    filing:   { A: { name: 'A  Filing cabinet, 4 drawers', note: 'F1 (Admin): a tall pale grey office cabinet, four drawers with cup pulls and label cards, a lock button. Opened: the bottom drawer slides far out, the second a little, a folder sticking up inside. Instant.' } },
    wallCab:  { A: { name: 'A  Wall cabinet', note: 'F1 (Admin, Residential): the grey steel upper cabinet of the wall pieces (B6), hung on a wall at 1.5 m. Opened: both doors swing out on a shelf. Instant.' } },
    fridge:   { A: { name: 'A  Fridge', note: 'F1 (Admin break room, Residential kitchen): an off-white enamel fridge on feet, freezer door over the main door, tall steel handles, black seals; dead inside (no light). Opened: the main door swings wide, the freezer door ajar. Instant.' },
                B: { name: 'B  Cold store', note: '2026-11-18 (Laurent: sci-fi the fridge): a gunmetal frame on a dark vented plinth with a sloped top cap and a vent, pale ship-panel doors inset in the frame with a gunmetal rib and grip channels instead of handles, a dead status panel at eye height, a cyan cold line along the seam between the upper and main doors (dead), a vent bar on top. Opened like A: the main door swings wide, the upper door ajar. Instant.' } },
    vending:  { A: { name: 'A  Vending machine', note: '2026-11-21 (Laurent): sci-fi vending unit, pale ship-panel sides on a gunmetal plinth and cap, a dark glass door over four shelves of sealed ration pods, a gunmetal control column with a dead display, card reader, red standby light and a cyan line, the dispensing bay across the bottom. Opened: the glass door swings out. Instant.' } },
    firstAid: { A: { name: 'A  First aid box', note: 'F1 (every Sector): the green first aid box with the white cross (B2), on a wall at 1.35 m. Opened: the lid swings left on a divided inside. Instant.' } },
    drawer: {
      A: { name: 'A  Filing cabinet', note: 'Grey-green office steel, three drawers with pull handles and label cards. The top drawer slides out, the middle one a little.' },
      B: { name: 'B  Crew cabinet', note: 'Faded beige crew-quarters cabinet on feet: one drawer over two doors and a shelf. The drawer slides out and both doors swing open.' }
    },
    lockers: {
      A: { name: 'A  Slate locker', note: 'School locker in slate blue: louvre slits top and bottom, a lift handle, a number plate. Inside: a shelf and a coat hook.' },
      B: { name: 'B  Drab locker', note: 'School locker in olive drab: louvre slits at the top, a padlock hasp (no padlock), a name-card slot and a rusted kick plate.' }
    },
    trash: {
      A: { name: 'A  Loose heap', note: 'A pile on the floor: a dented bin on its side, scrap plates, crumpled boxes, a rag bag, a pipe. Opened, it is picked over and flatter.' },
      B: { name: 'B  Overflowing bin', note: 'A square bin, its lid propped on the junk inside, a bag beside it. Opened, the lid falls back and the junk sinks.' }
    },
    safe: {
      A: { name: 'A  Dial safe', note: 'Heavy near-black steel: a brass dial, a three-spoke handle, two hinge barrels on the left. The thick door swings out.' },
      B: { name: 'B  Keypad strongbox', note: 'Grey strongbox (the regular Safe since 2026-11-21): a keypad with a red light (green once opened) and a lever handle. The door swings out.' }
    },
    panel: {
      A: { name: 'A  Terminal', note: 'Upright terminal: a green text screen, a keyboard ledge, side vents, a cable to the floor. Opened: the screen dies and the lower hatch drops open on a circuit board.' },
      B: { name: 'B  Rack cabinet', note: 'Tall rack cabinet with a small screen and a windowed door over stacked boards. Opened: the screen dies and the door swings out.' }
    },
    // 2026-11-13: revised versions of the three original loot containers (Small Locker, Crate, Big Loot Box); '0' is their current textured box
    locker: {
      A: { name: 'A  Footlocker', note: 'A low steel footlocker in the current brown: a lid hinged at the back, steel corner strips, two front latches, side handles, a stencil plate and the brass trim band.' },
      B: { name: 'B  Utility locker', note: 'A low utility locker in the current brown: a front door hinged at the bottom with louvre slits drops open on a shelf; the brass trim band along the top.' }
    },
    crate: {
      A: { name: 'A  Ribbed cargo crate', note: 'Brown steel crate with pressed ribs on every side, steel corner caps, a stencil band, two ribs on a lid hinged at the back.' },
      B: { name: 'B  Transit case', note: 'A dark grey hard plastic case with rounded edges, two latches, a carry handle and dark foam inside; the deep lid swings up.' }
    },
    bigBox: {
      A: { name: 'A  Armoured cargo box', note: 'A large brown box with heavy steel rails, corner posts and the glowing amber band of today (it dims once opened); two lids open to the sides.' },
      B: { name: 'B  Cargo container', note: 'A small rusty shipping container: corrugated walls, double doors with locking bars, an amber light on top (dims once opened).' }
    },
    // 2026-11-16 (Laurent: Office Desk, Open Metal Drum). Shapes and colours are Claude's proposals; Laurent picks one each
    desk: {
      A: { name: 'A  Duty station', note: 'Gunmetal desk on two tapered leg frames with pale inset panels, a chamfered top with a dead touch panel, a built-in screen riser at the back and a hanging drawer module. Its handleless drawer slides out.' },
      B: { name: 'B  Console desk', note: 'A sloped-back ship console: gunmetal side frames, a pale work slab with a safety stripe, a key row, a dead display on the sloped face, a back panel. The drawer under the slab slides out.' }
    },
    drum: {
      A: { name: 'A  Rusty drum', note: 'A rusted steel drum with no lid: you see its inner wall, two rolling hoops, and junk half way down inside with a rod leaning out. Searched, the junk sinks to the bottom.' },
      B: { name: 'B  Burn barrel', note: 'A sooty open drum with a bent rim and a ring of punched air holes near the bottom; charred junk inside. Searched, the junk sinks to the bottom.' }
    },
    stash: {
      A: { name: 'A  Salvage crate', note: 'Pirate look: an oxblood crate with welded straps, the red hand on the front, a bone sigil on each side, a padlock (the Stash Key) and a bone charm.' },
      B: { name: 'B  Scrap footlocker', note: 'Pirate look: a patchwork of scrap plates, hazard stripes on the lid, a chain round it, the red hand on the lid and a padlock. Lower and longer.' }
    },
    // 2026-11-21 (Laurent): hand-placed containers. Placeholder shapes and colours (Claude) until Laurent picks
    blackSafe:  { A: { name: 'A  Black safe', note: 'The dial safe: heavy near-black steel, a brass dial, a three-spoke handle. Its own loot pool. Only Laurent places it.' } },
    vaultbox:   { A: { name: 'A  Vaultbox', note: 'A large safe on a plinth: a thick gunmetal door with a locking wheel, four edge bolts, a keypad with a red light (green once opened), two shelves inside.' } },
    luggage:    { A: { name: 'A  Sci-fi luggage', note: 'A pale hard-shell case lying flat: a black rubber seam band and corner bumpers, two latches, a ribbed lid, an amber status strip (off once opened). The lid lifts at the back.' } },
    rogueStash: { A: { name: 'A  Rogue footlocker', note: 'A rare container (not a Pirate Stash): a dark olive footlocker with steel end caps, two straps over the lid, a combination lock and a blank stencil plate.' } }
  };

  // ---------- Geometry helpers ----------
  function K() { return WeaponKit; }
  function bx(w, h, d, ch) { return K().box(w, h, d, ch); }
  // a box open at the front (+z): back, two sides, top, bottom; wall thickness t; an inside lining one shade darker
  function shell(b, pv, kind, col, W, H, D, t, y0) {
    y0 = y0 || 0;
    b.add(pv, kind, col, bx(W, H, t, t * 0.4), [0, y0 + H / 2, -D / 2 + t / 2]);
    b.add(pv, kind, col, bx(t, H, D, t * 0.4), [-W / 2 + t / 2, y0 + H / 2, 0]);
    b.add(pv, kind, col, bx(t, H, D, t * 0.4), [W / 2 - t / 2, y0 + H / 2, 0]);
    b.add(pv, kind, col, bx(W, t, D, t * 0.4), [0, y0 + H - t / 2, 0]);
    b.add(pv, kind, col, bx(W, t, D, t * 0.4), [0, y0 + t / 2, 0]);
    b.add(pv, 'steel', C('inside'), bx(W - 2 * t, H - 2 * t, 0.004), [0, y0 + H / 2, -D / 2 + t + 0.002], null, { noWear: true });
  }
  // a box open at the top (+y): four walls, a floor and a dark lining
  function tub(b, pv, kind, col, W, H, D, t) {
    b.add(pv, kind, col, bx(W, H, t, t * 0.4), [0, H / 2, D / 2 - t / 2]);
    b.add(pv, kind, col, bx(W, H, t, t * 0.4), [0, H / 2, -D / 2 + t / 2]);
    b.add(pv, kind, col, bx(t, H, D - 2 * t, t * 0.4), [-W / 2 + t / 2, H / 2, 0]);
    b.add(pv, kind, col, bx(t, H, D - 2 * t, t * 0.4), [W / 2 - t / 2, H / 2, 0]);
    b.add(pv, kind, col, bx(W, t, D, t * 0.4), [0, t / 2, 0]);
    b.add(pv, 'steel', C('inside'), bx(W - 2 * t, 0.004, D - 2 * t), [0, t + 0.002, 0], null, { noWear: true });
  }
  function slits(b, pv, W, ys, z, w) { ys.forEach(function (y) { b.add(pv, 'polymer', C('black'), bx(w, 0.012, 0.006), [W, y, z], null, { noWear: true }); }); }
  function decalFront(b, pv, kind, col, w, h, p) { b.add(pv, kind, col, K().decal(w, h), p, null, { noWear: true }); }
  function cylY(r, h, n) { var g = K().cyl(r, h, n); g.rotateX(PI / 2); return g; } // upright cylinder
  function cylZ(r, h, n) { return K().cyl(r, h, n); }                               // along z (faces the front)
  // an open-ended upright tube (no caps); inward: faces point in (the inside wall of a drum)
  function tube(r, h, n, inward) {
    var g = new THREE.CylinderGeometry(r, r, h, n, 1, true).toNonIndexed(), pa = g.attributes.position;
    if (inward) for (var i = 0; i < pa.count; i += 3) { var x = pa.getX(i + 1), y = pa.getY(i + 1), z = pa.getZ(i + 1); pa.setXYZ(i + 1, pa.getX(i + 2), pa.getY(i + 2), pa.getZ(i + 2)); pa.setXYZ(i + 2, x, y, z); }
    g.userData.round = true; return g;
  }
  function cylX(r, h, n) { var g = K().cyl(r, h, n); g.rotateY(PI / 2); return g; }
  function padlock(b, pv, x, y, z, s) {
    b.add(pv, 'steel', C('steel'), bx(0.06 * s, 0.05 * s, 0.022 * s, 0.006 * s), [x, y, z]);
    var t = new THREE.TorusGeometry(0.018 * s, 0.004 * s, 4, 8, PI).toNonIndexed(); t.userData.round = true;
    b.add(pv, 'steel', C('steel'), t, [x, y + 0.025 * s, z]);
  }

  // A canvas screen: dark green with rows of text pixels (crisp), one per colour
  var screenTex = null;
  function screenMat() {
    if (!screenTex) {
      var n = 64, cv = document.createElement('canvas'); cv.width = n; cv.height = 40;
      var x = cv.getContext('2d'), seed = 11; function r() { seed = (seed * 16807) % 2147483647; return seed / 2147483647; }
      x.fillStyle = '#04140a'; x.fillRect(0, 0, n, 40); x.fillStyle = '#ffffff';
      for (var y = 3; y < 37; y += 4) { var len = 8 + Math.floor(r() * 46); for (var i = 3; i < 3 + len; i++) if (r() > 0.25) x.fillRect(i, y, 1, 2); }
      x.fillRect(3, 35, 3, 2); // the cursor
      screenTex = new THREE.CanvasTexture(cv); screenTex.magFilter = THREE.NearestFilter; screenTex.minFilter = THREE.LinearFilter;
    }
    return new THREE.MeshBasicMaterial({ map: screenTex, color: C('screen') });
  }

  // ---------- The models (each: (b, W, H, D) -> { set(parts, a), extra(parts, model) -> { dark(on) } }) ----------
  var MODELS = {
    // F1 of the furnishing plan (2026-11-18, R691): Admin containers, one look each so far (Claude's proposal). Wall ones (wallCab,
    // firstAid) are built from their own bottom up: the group sits at def.y above the floor (CONFIG.loot.containers[type].y).
    filing: {
      A: function (b, W, H, D) {
        var z0 = D / 2, plinth = 0.04, n = 4, fh = (H - plinth - 0.03) / n;
        b.add('root', 'steel', C('dark'), bx(W * 0.94, plinth, D * 0.94), [0, plinth / 2, 0]);
        b.add('root', 'paint', C('filing'), bx(W, H - plinth, D - 0.03, 0.01), [0, plinth + (H - plinth) / 2, -0.015]);
        b.add('root', 'steel', C('steel'), cylZ(0.012, 0.02, 6), [W * 0.32, H - 0.03, z0 - 0.02]);                    // lock button
        for (var i = 0; i < n; i++) {
          var y = plinth + 0.012 + fh * (i + 0.5), pv = 'drawer' + i;
          b.pivot(pv, 'root', [0, y, z0 - 0.03]);
          b.add(pv, 'paint', C('filing'), bx(W * 0.94, fh * 0.92, 0.03, 0.006), [0, 0, 0.015]);
          b.add(pv, 'steel', C('inside'), bx(W * 0.84, 0.01, D * 0.8), [0, -fh * 0.38, -D * 0.4]);
          b.add(pv, 'steel', C('inside'), bx(0.01, fh * 0.6, D * 0.8), [-W * 0.42, -fh * 0.1, -D * 0.4]);
          b.add(pv, 'steel', C('inside'), bx(0.01, fh * 0.6, D * 0.8), [W * 0.42, -fh * 0.1, -D * 0.4]);
          b.add(pv, 'steel', C('inside'), bx(W * 0.84, fh * 0.6, 0.01), [0, -fh * 0.1, -D * 0.8]);
          b.add(pv, 'steel', C('steel'), bx(W * 0.36, 0.022, 0.02, 0.005), [0, fh * 0.12, 0.045]);                 // cup pull
          b.add(pv, 'steel', C('steel'), bx(W * 0.22, fh * 0.16, 0.005), [0, fh * 0.3, 0.032]);                    // label holder
          b.add(pv, 'paint', C('paper'), bx(W * 0.19, fh * 0.11, 0.003), [0, fh * 0.3, 0.035], null, { noWear: true });
          if (i === 1) b.add(pv, 'paint', C('paper'), bx(W * 0.7, 0.003, D * 0.55), [0, fh * 0.2, -D * 0.4], [0.05, 0.1, 0], { noWear: true }); // a folder sticking up
        }
        return { set: function (p, a) { p.drawer3.position.z = z0 - 0.03 + a * D * 0.65; p.drawer1.position.z = z0 - 0.03 + a * D * 0.2; } };
      }
    },
    wallCab: {
      A: function (b, W, H, D) {
        var z0 = D / 2, t = 0.018;
        shell(b, 'root', 'paint', C('wallCab'), W, H, D, t, 0);
        b.add('root', 'paint', C('wallCab'), bx(W - 2 * t, t, D - t - 0.01), [0, H * 0.5, -0.005]);                 // shelf
        b.add('root', 'paint', C('wallCab'), bx(W + 0.02, 0.025, D + 0.01, 0.006), [0, 0.0125, 0]);                  // bottom lip
        var dw = W / 2 - 0.012, dh = H - 0.05;
        b.pivot('doorL', 'root', [-W / 2 + 0.004, H / 2 + 0.01, z0]); b.pivot('doorR', 'root', [W / 2 - 0.004, H / 2 + 0.01, z0]);
        b.add('doorL', 'paint', C('wallCab'), bx(dw, dh, 0.018, 0.005), [dw / 2, 0, 0.009]);
        b.add('doorR', 'paint', C('wallCab'), bx(dw, dh, 0.018, 0.005), [-dw / 2, 0, 0.009]);
        b.add('doorL', 'steel', C('steel'), bx(0.016, 0.1, 0.018, 0.004), [dw - 0.035, -dh * 0.1, 0.026]);
        b.add('doorR', 'steel', C('steel'), bx(0.016, 0.1, 0.018, 0.004), [-dw + 0.035, -dh * 0.1, 0.026]);
        return { set: function (p, a) { p.doorL.rotation.y = -a * 1.7; p.doorR.rotation.y = a * 1.5; } };
      }
    },
    fridge: {
      A: function (b, W, H, D) {
        var z0 = D / 2, t = 0.03, fz = H * 0.3, mainH = H - fz - 0.06, feet = 0.04;
        shell(b, 'root', 'paint', C('fridge'), W, H - feet, D, t, feet);
        b.add('root', 'paint', C('fridgeIn'), bx(W - 2 * t, H - feet - 2 * t, 0.006), [0, feet + (H - feet) / 2, -D / 2 + t + 0.004], null, { noWear: true }); // pale inside back
        b.add('root', 'paint', C('fridge'), bx(W - 2 * t, 0.025, D - t), [0, H - fz - 0.02, 0]);                     // freezer floor
        [0.3, 0.55].forEach(function (f) { b.add('root', 'steel', C('steel'), bx(W - 2 * t - 0.01, 0.008, D * 0.8), [0, feet + mainH * f, -0.03]); }); // wire shelves
        [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(function (k) { b.add('root', 'polymer', C('black'), bx(0.04, feet, 0.04), [k[0] * (W / 2 - 0.05), feet / 2, k[1] * (D / 2 - 0.05)]); });
        b.add('root', 'polymer', C('seal'), bx(W - 0.01, 0.012, 0.02), [0, H - fz - 0.03, z0 + 0.004], null, { noWear: true }); // door gap
        b.pivot('door', 'root', [-W / 2 + 0.01, feet + mainH / 2, z0]);                                             // main door, hinged on the left
        b.add('door', 'paint', C('fridge'), bx(W - 0.01, mainH, 0.05, 0.012), [W / 2 - 0.005, 0, 0.025]);
        b.add('door', 'polymer', C('seal'), bx(W - 0.05, mainH - 0.04, 0.006), [W / 2 - 0.005, 0, -0.002], null, { noWear: true });
        b.add('door', 'steel', C('steel'), bx(0.025, mainH * 0.45, 0.03, 0.006), [W - 0.06, mainH * 0.2, 0.065]);  // tall handle
        b.add('door', 'paint', C('fridgeIn'), bx(W - 0.1, 0.06, 0.06), [W / 2, -mainH * 0.2, -0.03]);              // door shelf
        b.pivot('hatch', 'root', [-W / 2 + 0.01, H - fz / 2 - 0.01, z0]);                                           // freezer door
        b.add('hatch', 'paint', C('fridge'), bx(W - 0.01, fz - 0.03, 0.05, 0.012), [W / 2 - 0.005, 0, 0.025]);
        b.add('hatch', 'steel', C('steel'), bx(0.025, fz * 0.5, 0.03, 0.006), [W - 0.06, -fz * 0.1, 0.065]);
        return { set: function (p, a) { p.door.rotation.y = -a * 1.8; p.hatch.rotation.y = -a * 0.5; } };
      }      ,
      // 2026-11-18 (Laurent): the sci-fi fridge. Same pivots and motion as A; colours of the Console desk (deskSci, deskTrim, deskGlass)
      B: function (b, W, H, D) {
        var z0 = D / 2, t = 0.035, base = 0.08, cap = 0.07, top = H - cap, fz = (top - base) * 0.3, mainH = top - base - fz - 0.05, f = 0.035, dw = W - 2 * f;
        b.add('root', 'steel', C('deskTrim'), bx(W - 0.06, base, D - 0.06), [0, base / 2, -0.03]);                    // plinth, set back
        for (var i = 0; i < 4; i++) b.add('root', 'polymer', C('seal'), bx(W * 0.14, 0.012, 0.004), [-W * 0.27 + i * W * 0.18, base / 2, z0 - 0.058], null, { noWear: true }); // vent slots
        shell(b, 'root', 'steel', C('deskTrim'), W, top - base, D, t, base);                                          // gunmetal frame
        b.add('root', 'steel', C('deskTrim'), WeaponKit.profile([[z0, 0], [z0 - 0.06, cap], [-z0, cap], [-z0, 0]], W), [0, top, 0], null, { noWear: true }); // top cap, sloped front
        b.add('root', 'polymer', C('seal'), bx(W * 0.6, 0.006, 0.05), [0, top + cap * 0.55, z0 - 0.028], [0.86, 0, 0], { noWear: true }); // vent on the slope
        b.add('root', 'paint', C('fridgeIn'), bx(W - 2 * t, top - base - 2 * t, 0.006), [0, (base + top) / 2, -D / 2 + t + 0.004], null, { noWear: true }); // pale inside back
        b.add('root', 'steel', C('deskTrim'), bx(W - 2 * t, 0.025, D - t), [0, top - fz - 0.025, 0]);                 // upper compartment floor
        [0.3, 0.58].forEach(function (q) { b.add('root', 'polymer', C('deskGlass'), bx(W - 2 * t - 0.01, 0.008, D * 0.8), [0, base + mainH * q, -0.03]); }); // dark glass shelves
        b.add('root', 'paint', C('coldLine'), bx(dw, 0.012, 0.012), [0, top - fz - 0.035, z0 + 0.006], null, { noWear: true }); // cold line on the seam
        b.pivot('door', 'root', [-W / 2 + f, base + 0.02 + mainH / 2, z0]);                                          // main door, hinged on the left, inset in the frame
        b.add('door', 'plastic', C('deskSci'), bx(dw, mainH, 0.045, 0.008), [dw / 2, 0, 0.0225]);              // polymer door (smooth, not enamel)
        b.add('door', 'polymer', C('seal'), bx(dw - 0.04, mainH - 0.04, 0.006), [dw / 2, 0, -0.002], null, { noWear: true });
        b.add('door', 'steel', C('deskTrim'), bx(dw, 0.05, 0.012), [dw / 2, -mainH * 0.22, 0.05]);                   // rib across the door
        b.add('door', 'steel', C('deskTrim'), bx(0.03, mainH * 0.55, 0.012), [dw - 0.045, mainH * 0.12, 0.05]);      // grip channel by the opening edge
        b.add('door', 'polymer', C('deskGlass'), bx(0.15, 0.09, 0.006), [dw - 0.18, mainH * 0.3, 0.048], null, { noWear: true }); // status panel (dead)
        b.add('door', 'paint', C('coldLine'), bx(0.11, 0.008, 0.004), [dw - 0.18, mainH * 0.3 - 0.06, 0.048], null, { noWear: true });
        b.add('door', 'paint', C('fridgeIn'), bx(dw - 0.08, 0.06, 0.06), [dw / 2, -mainH * 0.2, -0.03]);           // door shelf
        b.pivot('hatch', 'root', [-W / 2 + f, top - fz / 2 - 0.01, z0]);                                            // upper door
        b.add('hatch', 'plastic', C('deskSci'), bx(dw, fz - 0.03, 0.045, 0.008), [dw / 2, 0, 0.0225]);
        b.add('hatch', 'steel', C('deskTrim'), bx(dw * 0.6, 0.026, 0.012), [dw / 2 + dw * 0.12, -fz / 2 + 0.06, 0.05]); // grip channel along the bottom
        return { set: function (p, a) { p.door.rotation.y = -a * 1.8; p.hatch.rotation.y = -a * 0.5; } };
      }
    },
    // 2026-11-21 (Laurent: "add a standing vending machine to the containers"; look [CLAUDE], the sci-fi kit of the cover vending
    // machines): pale ship-panel sides on a gunmetal plinth under a gunmetal cap; the glass door on the left over four shelves of sealed
    // ration pods, a gunmetal control column on the right (dead display, card reader, red standby light, cyan line), the dispensing bay
    // across the bottom. Opened: the glass door swings out on its left hinge.
    vending: {
      A: function (b, W, H, D) {
        var z0 = D / 2, t = 0.03, base = 0.08, cap = 0.08, top = H - cap, col = 0.26, bayH = 0.3, f = 0.04;
        b.add('root', 'steel', C('deskTrim'), bx(W - 0.04, base, D - 0.06), [0, base / 2, -0.03]);                    // plinth, set back
        b.add('root', 'steel', C('deskTrim'), bx(W + 0.02, cap, D + 0.02), [0, top + cap / 2, 0]);                     // top cap
        shell(b, 'root', 'paint', C('deskSci'), W, top - base, D, t, base);                                            // pale body, open at the front
        var cx = W / 2 - col / 2 - t;                                                                                // the control column
        b.add('root', 'steel', C('deskTrim'), bx(col, top - base - bayH - 2 * t, 0.03), [cx, base + bayH + (top - base - bayH) / 2, z0 - 0.015]);
        b.add('root', 'polymer', C('deskGlass'), bx(col - 0.08, 0.14, 0.006), [cx, top - 0.3, z0 + 0.003], null, { noWear: true }); // dead display
        b.add('root', 'polymer', C('seal'), bx(0.1, 0.07, 0.02), [cx, top - 0.52, z0 + 0.01]);                        // card reader
        b.add('root', 'paint', C('vendLed'), bx(0.015, 0.015, 0.01), [cx + 0.07, top - 0.47, z0 + 0.012], null, { noWear: true }); // standby light
        b.add('root', 'paint', C('coldLine'), bx(0.012, top - base - bayH - 0.2, 0.006), [cx - col / 2 + 0.03, base + bayH + (top - base - bayH) / 2, z0 + 0.003], null, { noWear: true }); // cyan line
        b.add('root', 'steel', C('deskTrim'), bx(W - 2 * t, bayH, 0.03), [0, base + bayH / 2, z0 - 0.015]);           // the bay panel
        b.add('root', 'polymer', C('seal'), bx(W * 0.55, bayH * 0.5, 0.02), [-0.08, base + bayH * 0.5, z0 + 0.002], null, { noWear: true }); // dispensing bay
        var sx0 = -W / 2 + t, sw = W - 2 * t - col, sy0 = base + bayH, sh = top - t - sy0, pods = [C('deskSci'), C('coldLine'), C('fridgeIn')];
        for (var r = 0; r < 4; r++) {                                                                                // four shelves with pods
          var y = sy0 + 0.05 + r * sh / 4;
          b.add('root', 'steel', C('deskTrim'), bx(sw, 0.015, D - 0.12), [sx0 + sw / 2, y, -0.04]);
          for (var c = 0; c < 3; c++) if ((r + c) % 4 !== 1) b.add('root', 'plastic', pods[(r + c) % 3], bx(0.13, 0.17, 0.13), [sx0 + 0.12 + c * (sw - 0.24) / 2, y + 0.095, z0 - 0.2]);
        }
        var dw = sw, dh = sh + 0.01;
        b.pivot('door', 'root', [sx0, sy0 + dh / 2, z0]);                                                           // the glass door, hinged on the left
        b.add('door', 'polymer', C('deskGlass'), bx(dw - 2 * f, dh - 2 * f, 0.01), [dw / 2, 0, 0.01]);              // dark glass
        b.add('door', 'steel', C('deskTrim'), bx(dw, f, 0.035), [dw / 2, dh / 2 - f / 2, 0.018]);                   // frame
        b.add('door', 'steel', C('deskTrim'), bx(dw, f, 0.035), [dw / 2, -dh / 2 + f / 2, 0.018]);
        b.add('door', 'steel', C('deskTrim'), bx(f, dh - 2 * f, 0.035), [f / 2, 0, 0.018]);
        b.add('door', 'steel', C('deskTrim'), bx(f, dh - 2 * f, 0.035), [dw - f / 2, 0, 0.018]);
        b.add('door', 'paint', C('fridgeIn'), bx(0.05, dh * 0.7, 0.006), [dw * 0.3, dh * 0.05, 0.017], [0, 0, 0.35], { noWear: true }); // a pale reflection streak
        return { lamp: [cx, top - 0.75], set: function (p, a) { p.door.rotation.y = -a * 1.7; } };
      }
    },
    firstAid: {
      A: function (b, W, H, D) {
        var z0 = D / 2, t = 0.012;
        shell(b, 'root', 'paint', C('firstAid'), W, H, D, t, 0);
        b.add('root', 'paint', C('cross'), bx(t * 0.6, H - 2 * t, D * 0.6), [0, H / 2, -0.01]);                      // divider
        b.pivot('door', 'root', [-W / 2 + 0.003, H / 2, z0]);                                                        // lid, hinged on the left
        b.add('door', 'paint', C('firstAid'), bx(W - 0.006, H - 0.006, 0.018, 0.005), [W / 2, 0, 0.009]);
        b.add('door', 'paint', C('cross'), bx(W * 0.3, W * 0.09, 0.004), [W / 2, 0, 0.02], null, { noWear: true });
        b.add('door', 'paint', C('cross'), bx(W * 0.09, W * 0.3, 0.004), [W / 2, 0, 0.02], null, { noWear: true });
        b.add('door', 'steel', C('steel'), bx(0.02, 0.05, 0.02), [W - 0.03, 0, 0.024]);                             // latch
        return { set: function (p, a) { p.door.rotation.y = -a * 1.9; } };
      }
    },
    drawer: {
      A: function (b, W, H, D) {
        var z0 = D / 2, plinth = 0.05, fh = (H - plinth - 0.02) / 3;
        b.add('root', 'steel', C('dark'), bx(W * 0.94, plinth, D * 0.94), [0, plinth / 2, 0]);
        b.add('root', 'paint', C('cabinet'), bx(W, H - plinth, D - 0.03, 0.012), [0, plinth + (H - plinth) / 2, -0.015]);
        for (var i = 0; i < 3; i++) {
          var y = plinth + 0.01 + fh * (i + 0.5), pv = 'drawer' + i;
          b.pivot(pv, 'root', [0, y, z0 - 0.03]);
          b.add(pv, 'paint', C('cabinet'), bx(W * 0.94, fh * 0.92, 0.03, 0.007), [0, 0, 0.015]);
          b.add(pv, 'steel', C('inside'), bx(W * 0.84, 0.01, D * 0.82), [0, -fh * 0.36, -D * 0.41]);            // tray floor
          b.add(pv, 'steel', C('inside'), bx(0.01, fh * 0.55, D * 0.82), [-W * 0.42, -fh * 0.1, -D * 0.41]);
          b.add(pv, 'steel', C('inside'), bx(0.01, fh * 0.55, D * 0.82), [W * 0.42, -fh * 0.1, -D * 0.41]);
          b.add(pv, 'steel', C('inside'), bx(W * 0.84, fh * 0.55, 0.01), [0, -fh * 0.1, -D * 0.82]);
          b.add(pv, 'steel', C('steel'), bx(W * 0.32, 0.018, 0.016, 0.004), [0, fh * 0.14, 0.05]);           // pull bar
          b.add(pv, 'steel', C('steel'), bx(0.016, 0.018, 0.02), [-W * 0.15, fh * 0.14, 0.038]);
          b.add(pv, 'steel', C('steel'), bx(0.016, 0.018, 0.02), [W * 0.15, fh * 0.14, 0.038]);
          b.add(pv, 'steel', C('steel'), bx(W * 0.2, fh * 0.17, 0.006), [0, -fh * 0.16, 0.032]);             // label holder
          b.add(pv, 'paint', C('bone'), bx(W * 0.17, fh * 0.12, 0.004), [0, -fh * 0.16, 0.035], null, { noWear: true }); // label card
        }
        return { set: function (p, a) { p.drawer2.position.z = z0 - 0.03 + a * D * 0.6; p.drawer1.position.z = z0 - 0.03 + a * D * 0.22; } };
      },
      B: function (b, W, H, D) {
        var z0 = D / 2, feet = 0.08, bodyH = H - feet, dh = bodyH * 0.24, t = 0.02;
        [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(function (s) { b.add('root', 'steel', C('dark'), cylY(0.022, feet, 6), [s[0] * (W / 2 - 0.05), feet / 2, s[1] * (D / 2 - 0.05)]); });
        shell(b, 'root', 'paint', C('cabinetB'), W, bodyH, D, t, feet);
        b.add('root', 'paint', C('cabinetB'), bx(W - 2 * t, t, D - t), [0, feet + bodyH - dh - t / 2, 0]);           // under the drawer
        b.add('root', 'paint', C('cabinetB'), bx(W - 2 * t, t * 0.8, D * 0.8), [0, feet + (bodyH - dh) * 0.5, -D * 0.08]); // shelf
        b.add('root', 'paint', C('cabinetB'), bx(W + 0.02, 0.025, D + 0.02, 0.006), [0, H + 0.012, 0]);               // top
        b.pivot('drawer0', 'root', [0, feet + bodyH - dh / 2, z0]);
        b.add('drawer0', 'paint', C('cabinetB'), bx(W - 0.03, dh - 0.02, 0.025, 0.006), [0, 0, 0.0125]);
        b.add('drawer0', 'steel', C('inside'), bx(W * 0.86, 0.01, D * 0.8), [0, -dh * 0.35, -D * 0.4]);
        b.add('drawer0', 'steel', C('inside'), bx(0.01, dh * 0.5, D * 0.8), [-W * 0.43, -dh * 0.1, -D * 0.4]);
        b.add('drawer0', 'steel', C('inside'), bx(0.01, dh * 0.5, D * 0.8), [W * 0.43, -dh * 0.1, -D * 0.4]);
        b.add('drawer0', 'steel', C('steel'), bx(W * 0.25, 0.02, 0.02, 0.005), [0, 0, 0.035]);
        var dH = bodyH - dh - 0.03, dW = W / 2 - 0.02, yC = feet + 0.01 + dH / 2;
        b.pivot('doorL', 'root', [-W / 2 + 0.005, yC, z0]); b.pivot('doorR', 'root', [W / 2 - 0.005, yC, z0]);
        b.add('doorL', 'paint', C('cabinetB'), bx(dW, dH, 0.02, 0.005), [dW / 2, 0, 0.01]);
        b.add('doorR', 'paint', C('cabinetB'), bx(dW, dH, 0.02, 0.005), [-dW / 2, 0, 0.01]);
        b.add('doorL', 'steel', C('steel'), bx(0.018, 0.09, 0.018, 0.004), [dW - 0.04, dH * 0.3, 0.03]);
        b.add('doorR', 'steel', C('steel'), bx(0.018, 0.09, 0.018, 0.004), [-dW + 0.04, dH * 0.3, 0.03]);
        return { set: function (p, a) { p.drawer0.position.z = z0 + a * D * 0.45; p.doorL.rotation.y = -a * 1.6; p.doorR.rotation.y = a * 1.45; } };
      }
    },

    lockers: {
      A: function (b, W, H, D) {
        var z0 = D / 2, t = 0.018, base = 0.06;
        b.add('root', 'steel', C('dark'), bx(W - 0.01, base, D - 0.02), [0, base / 2, -0.01]);
        shell(b, 'root', 'paint', C('locker'), W, H - base, D, t, base);
        b.add('root', 'paint', C('locker'), bx(W - 2 * t, t, D - 2 * t), [0, H * 0.8, 0]);                       // hat shelf
        b.add('root', 'steel', C('steel'), cylZ(0.006, 0.06, 5), [0, H * 0.74, -D / 2 + t + 0.03]);              // coat hook
        b.pivot('door', 'root', [-W / 2 + 0.004, base, z0]);
        var dw = W - 0.012, dh = H - base - 0.012;
        b.add('door', 'paint', C('locker'), bx(dw, dh, 0.016, 0.004), [dw / 2, dh / 2, 0.008]);
        var ys = []; for (var i = 0; i < 5; i++) { ys.push(dh * 0.9 - i * 0.035); ys.push(dh * 0.1 + i * 0.035); }
        slits(b, 'door', dw / 2, ys, 0.018, dw * 0.6);
        b.add('door', 'steel', C('steel'), bx(0.03, 0.11, 0.025, 0.005), [dw * 0.82, dh * 0.5, 0.025]);           // lift handle
        b.add('door', 'polymer', C('black'), bx(0.02, 0.07, 0.006), [dw * 0.82, dh * 0.5, 0.039], null, { noWear: true });
        b.add('door', 'paint', C('brass'), bx(dw * 0.3, 0.04, 0.004, 0.001), [dw / 2, dh * 0.74, 0.018]);          // number plate
        [0.2, 0.5, 0.8].forEach(function (f) { b.add('root', 'steel', C('steel'), cylY(0.008, 0.06, 5), [-W / 2 + 0.002, base + dh * f, z0 + 0.008]); }); // hinge knuckles
        return { set: function (p, a) { p.door.rotation.y = -a * 1.75; } };
      },
      B: function (b, W, H, D) {
        var z0 = D / 2, t = 0.018, base = 0.06;
        b.add('root', 'steel', C('dark'), bx(W - 0.01, base, D - 0.02), [0, base / 2, -0.01]);
        shell(b, 'root', 'paint', C('lockerB'), W, H - base, D, t, base);
        b.add('root', 'paint', C('lockerB'), bx(W - 2 * t, t, D - 2 * t), [0, H * 0.8, 0]);
        b.pivot('door', 'root', [-W / 2 + 0.004, base, z0]);
        var dw = W - 0.012, dh = H - base - 0.012, ys = [];
        b.add('door', 'paint', C('lockerB'), bx(dw, dh * 0.86, 0.016, 0.004), [dw / 2, dh * 0.14 + dh * 0.43, 0.008]);
        b.add('door', 'rusty', C('lockerB'), bx(dw, dh * 0.14, 0.017, 0.004), [dw / 2, dh * 0.07, 0.0085]);     // rusted kick plate
        for (var i = 0; i < 6; i++) ys.push(dh * 0.92 - i * 0.032);
        slits(b, 'door', dw / 2, ys, 0.018, dw * 0.66);
        b.add('door', 'steel', C('steel'), bx(dw * 0.5, 0.05, 0.005, 0.001), [dw / 2, dh * 0.66, 0.018]);          // name-card slot
        b.add('door', 'paint', C('bone'), bx(dw * 0.42, 0.034, 0.004), [dw / 2, dh * 0.66, 0.02], null, { noWear: true });
        b.add('door', 'steel', C('steel'), bx(0.07, 0.03, 0.012, 0.003), [dw * 0.85, dh * 0.5, 0.022]);          // hasp plate
        var t2 = new THREE.TorusGeometry(0.015, 0.004, 4, 8).toNonIndexed(); t2.userData.round = true;
        b.add('door', 'steel', C('steel'), t2, [dw * 0.85, dh * 0.5 - 0.035, 0.03]);                              // hasp loop
        b.add('door', 'steel', C('steel'), bx(0.03, 0.06, 0.02, 0.004), [dw * 0.7, dh * 0.5, 0.026]);              // handle
        [0.2, 0.5, 0.8].forEach(function (f) { b.add('root', 'steel', C('steel'), cylY(0.008, 0.06, 5), [-W / 2 + 0.002, base + dh * f, z0 + 0.008]); });
        return { set: function (p, a) { p.door.rotation.y = -a * 1.75; } };
      }
    },

    trash: {
      A: function (b, W, H, D) {
        b.pivot('heap', 'root', [0, 0, 0]);
        b.add('heap', 'rusty', C('bin'), cylX(H * 0.36, W * 0.45, 9), [-W * 0.18, H * 0.36, -D * 0.12], [0, 0.4, 0]);   // bin on its side
        b.add('heap', 'mangled', C('junk3'), bx(W * 0.5, 0.02, D * 0.45), [W * 0.18, H * 0.2, D * 0.05], [0.35, 0.3, -0.2]); // scrap plates
        b.add('heap', 'mangled', C('junk3'), bx(W * 0.38, 0.02, D * 0.3), [-W * 0.05, H * 0.08, D * 0.25], [-0.15, -0.6, 0.12]);
        b.add('heap', 'plastic', C('junk1'), bx(W * 0.24, H * 0.32, D * 0.26, 0.02), [W * 0.28, H * 0.16, -D * 0.22], [0.1, 0.5, 0.12]); // crumpled boxes
        b.add('heap', 'plastic', C('junk1'), bx(W * 0.2, H * 0.2, D * 0.2, 0.02), [W * 0.05, H * 0.45, -D * 0.05], [0.4, 1.0, 0.3]);
        b.add('heap', 'cloth', C('rag'), bx(W * 0.3, H * 0.3, D * 0.3, 0.06), [W * 0.32, H * 0.15, D * 0.24], [0, 0.8, 0.1]);      // rag bag
        b.add('heap', 'steel', C('steel'), cylX(0.03, W * 0.8, 6), [0, H * 0.05, D * 0.36], [0, -0.25, 0.04]);                   // pipe
        b.add('heap', 'polymer', C('black'), bx(W * 0.14, 0.05, D * 0.2, 0.01), [-W * 0.36, H * 0.03, D * 0.3], [0, 0.4, 0]);
        return { set: function (p, a) { p.heap.scale.y = 1 - 0.5 * a; p.heap.rotation.y = a * 0.15; } };
      },
      B: function (b, W, H, D) {
        var bw = W * 0.7, bd = D * 0.85, bh = H, t = 0.025, x0 = -W * 0.13;
        b.add('root', 'rusty', C('bin'), bx(bw, bh, t, 0.006), [x0, bh / 2, -bd / 2 + t / 2]);
        b.add('root', 'rusty', C('bin'), bx(bw, bh, t, 0.006), [x0, bh / 2, bd / 2 - t / 2]);
        b.add('root', 'rusty', C('bin'), bx(t, bh, bd, 0.006), [x0 - bw / 2 + t / 2, bh / 2, 0]);
        b.add('root', 'rusty', C('bin'), bx(t, bh, bd, 0.006), [x0 + bw / 2 - t / 2, bh / 2, 0]);
        b.add('root', 'rusty', C('bin'), bx(bw, t, bd), [x0, t / 2, 0]);
        b.add('root', 'steel', C('steel'), bx(bw + 0.03, 0.03, 0.03, 0.006), [x0, bh * 0.7, bd / 2 + 0.01]);           // front grab bar
        b.pivot('heap', 'root', [x0, 0, 0]);
        b.add('heap', 'mangled', C('junk2'), bx(bw * 0.8, 0.02, bd * 0.6), [0, bh * 0.98, 0.02], [0.3, 0.2, 0.2]);
        b.add('heap', 'plastic', C('junk1'), bx(bw * 0.4, bh * 0.4, bd * 0.4, 0.02), [-bw * 0.15, bh * 0.85, -bd * 0.1], [0.2, 0.6, 0.15]);
        b.add('heap', 'cloth', C('rag'), bx(bw * 0.45, bh * 0.35, bd * 0.4, 0.05), [bw * 0.18, bh * 0.85, bd * 0.1], [0, 0.3, 0.2]);
        b.add('heap', 'steel', C('steel'), cylX(0.025, bw * 0.9, 6), [0, bh * 1.02, -bd * 0.2], [0.1, 0.5, 0.3]);
        b.pivot('lid', 'root', [x0, bh, -bd / 2]);
        b.add('lid', 'rusty', C('bin'), bx(bw + 0.02, 0.025, bd + 0.02, 0.006), [0, 0.012, bd / 2 + 0.01]);
        b.add('root', 'cloth', C('black'), bx(W * 0.25, H * 0.42, D * 0.32, 0.06), [W * 0.36, H * 0.21, D * 0.18], [0, 0.5, 0.15]); // a bag beside it
        return {
          lamp: [x0 + bw * 0.3, bh * 0.85], set: function (p, a) { p.lid.rotation.x = -0.4 - a * 1.45; p.heap.position.y = -a * bh * 0.32; } // closed: propped on the junk
        };
      }
    },

    safe: {
      A: function (b, W, H, D) {
        var z0 = D / 2, t = 0.06, base = 0.04;
        b.add('root', 'steel', C('dark'), bx(W - 0.04, base, D - 0.04), [0, base / 2, 0]);
        shell(b, 'root', 'steel', C('safe'), W, H - base, D - 0.02, t, base);
        b.add('root', 'steel', C('safe'), bx(W - 2 * t, 0.02, D * 0.7), [0, base + (H - base) * 0.45, -D * 0.08]); // shelf
        b.pivot('door', 'root', [-W / 2 + 0.01, base, z0 - 0.01]);
        var dw = W - 0.02, dh = H - base - 0.02;
        b.add('door', 'steel', C('safe'), bx(dw, dh, 0.07, 0.014), [dw / 2, dh / 2, 0.035]);
        b.add('door', 'steel', C('safe'), bx(dw * 0.8, dh * 0.8, 0.012, 0.006), [dw / 2, dh / 2, 0.074]);       // raised face
        b.add('door', 'steel', C('brass'), cylZ(0.075, 0.03, 16), [dw * 0.42, dh * 0.6, 0.09]);                  // dial
        b.add('door', 'paint', C('bone'), cylZ(0.085, 0.012, 16), [dw * 0.42, dh * 0.6, 0.08], null, { noWear: true }); // dial ring
        b.add('door', 'steel', C('brass'), bx(0.012, 0.03, 0.02), [dw * 0.42, dh * 0.6 + 0.07, 0.1]);             // dial knob
        b.add('door', 'steel', C('steel'), cylZ(0.025, 0.04, 8), [dw * 0.42, dh * 0.28, 0.095]);                 // handle hub
        for (var i = 0; i < 3; i++) b.add('door', 'steel', C('steel'), bx(0.016, 0.12, 0.016, 0.004), [dw * 0.42 + Math.sin(i * 2.094) * 0.06, dh * 0.28 + Math.cos(i * 2.094) * 0.06, 0.11], [0, 0, -i * 2.094]);
        [0.25, 0.75].forEach(function (f) { b.add('root', 'steel', C('steel'), cylY(0.022, dh * 0.2, 8), [-W / 2 + 0.012, base + dh * f, z0 + 0.025]); }); // hinge barrels
        return { set: function (p, a) { p.door.rotation.y = -a * 1.7; } };
      },
      B: function (b, W, H, D) {
        var z0 = D / 2, t = 0.045, feet = 0.05;
        [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(function (s) { b.add('root', 'steel', C('dark'), bx(0.06, feet, 0.06), [s[0] * (W / 2 - 0.05), feet / 2, s[1] * (D / 2 - 0.05)]); });
        shell(b, 'root', 'paint', C('safeB'), W, H - feet, D - 0.02, t, feet);
        b.add('root', 'paint', C('safeB'), bx(W + 0.01, 0.03, D - 0.01, 0.008), [0, H, -0.01]);                      // top lip
        b.pivot('door', 'root', [-W / 2 + t * 0.5, feet + t * 0.5, z0 - 0.01]);
        var dw = W - t, dh = H - feet - t;
        b.add('door', 'paint', C('safeB'), bx(dw, dh, 0.05, 0.008), [dw / 2, dh / 2, 0.025]);
        b.add('door', 'polymer', C('black'), bx(0.15, 0.2, 0.02, 0.006), [dw * 0.62, dh * 0.62, 0.06]);          // keypad
        for (var r = 0; r < 4; r++) for (var c = 0; c < 3; c++) b.add('door', 'steel', C('steel'), bx(0.032, 0.03, 0.008), [dw * 0.62 + (c - 1) * 0.042, dh * 0.62 + 0.055 - r * 0.04, 0.073]);
        b.add('door', 'steel', C('steel'), cylZ(0.022, 0.03, 8), [dw * 0.62, dh * 0.3, 0.065]);                  // lever hub
        b.add('door', 'steel', C('steel'), bx(0.16, 0.025, 0.025, 0.006), [dw * 0.62 - 0.06, dh * 0.3, 0.085]);  // lever
        return {
          set: function (p, a) { p.door.rotation.y = -a * 1.7; },
          extra: function (p) { // the keypad light: red, green once opened
            var led = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.012, 0.006), new THREE.MeshBasicMaterial({ color: C('led') }));
            led.position.set(dw * 0.62, dh * 0.62 + 0.085, 0.07); p.door.add(led);
            return { dark: function (on) { led.material.color.setHex(on ? C('ledOpen') : C('led')); } };
          }
        };
      }
    },

    panel: {
      A: function (b, W, H, D) {
        var z0 = D / 2, sy = H * 0.72, sw = W * 0.7, sh = H * 0.26, ledge = H * 0.5, hh = H * 0.28, hy = H * 0.06, bd = D * 0.75, bz = -D * 0.125;
        // the body has a hole for the lower hatch: top block, base, two side columns
        b.add('root', 'paint', C('console'), bx(W, H - hy - hh, bd, 0.012), [0, hy + hh + (H - hy - hh) / 2, bz]);
        b.add('root', 'paint', C('console'), bx(W, hy, bd, 0.006), [0, hy / 2, bz]);
        [-1, 1].forEach(function (s) { b.add('root', 'paint', C('console'), bx(W * 0.13, hh, bd, 0.004), [s * W * 0.435, hy + hh / 2, bz]); });
        b.add('root', 'paint', C('console'), bx(W * 0.74, hh, 0.02), [0, hy + hh / 2, -D / 2 + 0.01]);
        b.add('root', 'polymer', C('black'), bx(sw + 0.06, sh + 0.06, 0.03, 0.01), [0, sy, z0 - D * 0.25 + 0.01]);  // screen bezel
        b.add('root', 'paint', C('console'), bx(W * 0.9, 0.04, D * 0.28, 0.008), [0, ledge, z0 - D * 0.14], [0.25, 0, 0]); // keyboard ledge
        b.add('root', 'polymer', C('black'), bx(W * 0.7, 0.02, D * 0.18, 0.004), [0, ledge + 0.03, z0 - D * 0.12], [0.25, 0, 0]); // keyboard
        [-1, 1].forEach(function (s) { for (var i = 0; i < 5; i++) b.add('root', 'polymer', C('black'), bx(0.006, 0.012, D * 0.4), [s * (W / 2 + 0.001), H * 0.3 + i * 0.03, -D * 0.12], null, { noWear: true }); });
        var bzB = -D * 0.15;                                                                                           // the board stands inside the hole
        b.add('root', 'steel', C('inside'), bx(W * 0.72, hh, 0.01), [0, hy + hh / 2, bzB - 0.02]);
        b.add('root', 'paint', C('board'), bx(W * 0.6, hh * 0.8, 0.008), [0, hy + hh / 2, bzB - 0.01]);                // circuit board
        for (var k = 0; k < 4; k++) b.add('root', 'polymer', C('black'), bx(0.05, 0.03, 0.02), [-W * 0.2 + k * W * 0.13, hy + hh * (0.35 + (k % 2) * 0.3), bzB]);
        b.pivot('hatch', 'root', [0, hy, z0 - D * 0.25]);
        b.add('hatch', 'paint', C('console'), bx(W * 0.74, hh, 0.02, 0.005), [0, hh / 2, 0.01]);
        b.add('hatch', 'steel', C('steel'), bx(0.1, 0.02, 0.02, 0.004), [0, hh * 0.85, 0.028]);
        b.add('root', 'polymer', C('black'), cylZ(0.02, D * 0.3, 6), [W * 0.35, 0.01 + 0.02, -D / 2 - D * 0.1]); // cable to the floor
        return {
          set: function (p, a) { p.hatch.rotation.x = a * 1.4; },
          extra: function (p, model) {
            var scr = new THREE.Mesh(new THREE.PlaneGeometry(sw, sh), screenMat()); scr.position.set(0, sy, z0 - D * 0.25 + 0.026); model.add(scr);
            return { dark: function (on) { scr.material.color.setHex(on ? CM().screenDead : C('screen')); } };
          }
        };
      },
      B: function (b, W, H, D) {
        var z0 = D / 2, t = 0.025, sw = W * 0.4, sh = H * 0.1, sy = H * 0.9;
        shell(b, 'root', 'paint', C('consoleB'), W, H, D, t, 0);
        for (var r = 0; r < 5; r++) {   // stacked boards with little lights
          var y = H * 0.12 + r * H * 0.13;
          b.add('root', 'steel', C('steel'), bx(W - 2 * t, 0.012, D * 0.8), [0, y, -D * 0.05]);
          b.add('root', 'paint', C('board'), bx(W * 0.8, H * 0.09, 0.012), [0, y + H * 0.055, D * 0.2]);
          b.add('root', 'polymer', C('black'), bx(W * 0.3, 0.02, 0.01), [-W * 0.18, y + H * 0.06, D * 0.21]);
        }
        b.pivot('door', 'root', [-W / 2 + 0.005, 0, z0]);
        var dw = W - 0.01, fr = 0.07;
        b.add('door', 'paint', C('consoleB'), bx(dw, fr * 1.2, 0.025, 0.004), [dw / 2, fr * 0.6, 0.0125]);              // frame bottom
        b.add('door', 'paint', C('consoleB'), bx(dw, H * 0.22, 0.025, 0.004), [dw / 2, H - H * 0.11, 0.0125]);          // top (screen panel)
        b.add('door', 'paint', C('consoleB'), bx(fr, H * 0.7, 0.025, 0.004), [fr / 2, H * 0.43, 0.0125]);
        b.add('door', 'paint', C('consoleB'), bx(fr, H * 0.7, 0.025, 0.004), [dw - fr / 2, H * 0.43, 0.0125]);
        b.add('door', 'glass', C('steel'), bx(dw - 2 * fr, H * 0.68, 0.006), [dw / 2, H * 0.43, 0.012], null, { noWear: true }); // window
        b.add('door', 'steel', C('steel'), bx(0.02, 0.14, 0.025, 0.005), [dw - fr / 2, H * 0.5, 0.035]);             // handle
        b.add('door', 'polymer', C('black'), bx(sw + 0.04, sh + 0.04, 0.012, 0.004), [dw / 2, sy, 0.03]);
        return {
          set: function (p, a) { p.door.rotation.y = -a * 1.75; },
          extra: function (p) {
            var scr = new THREE.Mesh(new THREE.PlaneGeometry(sw, sh), screenMat()); scr.position.set(dw / 2, sy, 0.037); p.door.add(scr);
            return { dark: function (on) { scr.material.color.setHex(on ? CM().screenDead : C('screen')); } };
          }
        };
      }
    },

    locker: {
      A: function (b, W, H, D) {
        var z0 = D / 2, bh = H * 0.78, lh = H - bh;
        tub(b, 'root', 'paint', C('box'), W, bh, D, 0.03);
        b.add('root', 'paint', C('trim'), bx(W + 0.012, 0.06, D + 0.012, 0.006), [0, bh - 0.06, 0]);             // the brass trim band
        [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(function (q) { b.add('root', 'steel', C('steel'), bx(0.04, bh, 0.04, 0.006), [q[0] * (W / 2 - 0.012), bh / 2, q[1] * (D / 2 - 0.012)]); });
        [-1, 1].forEach(function (q) { b.add('root', 'steel', C('steel'), bx(0.02, 0.03, 0.18, 0.006), [q * (W / 2 + 0.02), bh * 0.6, 0]); }); // side handles
        b.add('root', 'paint', C('bone'), bx(W * 0.3, bh * 0.22, 0.004), [0, bh * 0.4, z0 + 0.003], null, { noWear: true }); // stencil plate
        b.pivot('lid', 'root', [0, bh, -D / 2]);
        b.add('lid', 'paint', C('box'), bx(W + 0.01, lh, D + 0.01, 0.01), [0, lh / 2, D / 2]);
        [-0.3, 0.3].forEach(function (f) { b.add('lid', 'steel', C('steel'), bx(0.06, 0.08, 0.02, 0.005), [W * f, -0.01, D + 0.012]); }); // latches
        return { lamp: [W * 0.36, bh - 0.13], set: function (p, a) { p.lid.rotation.x = -a * 1.85; } };
      },
      B: function (b, W, H, D) {
        var z0 = D / 2, t = 0.025, base = 0.05;
        b.add('root', 'steel', C('dark'), bx(W - 0.02, base, D - 0.02), [0, base / 2, 0]);
        shell(b, 'root', 'paint', C('box'), W, H - base, D, t, base);
        b.add('root', 'paint', C('box'), bx(W - 2 * t, t, D * 0.8), [0, base + (H - base) * 0.5, -D * 0.08]);       // shelf
        b.add('root', 'paint', C('trim'), bx(W + 0.012, 0.06, D + 0.012, 0.006), [0, H - 0.06, 0]);
        var dh = H - base - 0.1, dw = W - 0.03;
        b.pivot('door', 'root', [0, base + 0.005, z0]);
        b.add('door', 'paint', C('box'), bx(dw, dh, 0.02, 0.005), [0, dh / 2, 0.01]);
        var ys = []; for (var i = 0; i < 4; i++) ys.push(dh * 0.25 + i * 0.035);
        slits(b, 'door', 0, ys, 0.022, dw * 0.6);
        b.add('door', 'steel', C('steel'), bx(dw * 0.3, 0.025, 0.025, 0.006), [0, dh * 0.85, 0.03]);               // handle
        return { set: function (p, a) { p.door.rotation.x = a * 1.45; } };
      }
    },
    crate: {
      A: function (b, W, H, D) {
        var bh = H * 0.82, lh = H - bh;
        tub(b, 'root', 'paint', C('box'), W, bh, D, 0.03);
        [0.25, 0.5, 0.75].forEach(function (f) {                                                                 // pressed ribs
          b.add('root', 'paint', C('box'), bx(W + 0.016, 0.03, 0.016), [0, bh * f, D / 2]);
          b.add('root', 'paint', C('box'), bx(W + 0.016, 0.03, 0.016), [0, bh * f, -D / 2]);
          b.add('root', 'paint', C('box'), bx(0.016, 0.03, D), [W / 2, bh * f, 0]);
          b.add('root', 'paint', C('box'), bx(0.016, 0.03, D), [-W / 2, bh * f, 0]);
        });
        b.add('root', 'paint', C('trim'), bx(W * 0.5, bh * 0.14, 0.006), [0, bh * 0.375, D / 2 + 0.01], null, { noWear: true }); // stencil band
        [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(function (q) { b.add('root', 'steel', C('steel'), bx(0.07, 0.07, 0.07, 0.01), [q[0] * (W / 2 - 0.02), 0.035, q[1] * (D / 2 - 0.02)]); });
        b.pivot('lid', 'root', [0, bh, -D / 2]);
        b.add('lid', 'paint', C('box'), bx(W + 0.016, lh, D + 0.016, 0.01), [0, lh / 2, D / 2]);
        [0.3, 0.7].forEach(function (f) { b.add('lid', 'paint', C('box'), bx(W * 0.9, 0.02, 0.04, 0.006), [0, lh + 0.008, D * f]); });
        [[-1, 0], [1, 0], [-1, 1], [1, 1]].forEach(function (q) { b.add('lid', 'steel', C('steel'), bx(0.07, lh + 0.01, 0.07, 0.01), [q[0] * (W / 2 - 0.02), lh / 2, q[1] ? D - 0.02 : 0.02]); });
        return { lamp: [W * 0.3, bh * 0.62], set: function (p, a) { p.lid.rotation.x = -a * 1.8; } };
      },
      B: function (b, W, H, D) {
        var z0 = D / 2, bh = H * 0.62, lh = H - bh;
        tub(b, 'root', 'plastic', C('case'), W, bh, D, 0.035);
        b.add('root', 'cloth', C('dark'), bx(W - 0.08, 0.05, D - 0.08, 0.01), [0, bh - 0.06, 0], null, { noWear: true }); // foam
        b.add('root', 'plastic', C('case'), bx(W + 0.02, 0.03, D + 0.02, 0.01), [0, 0.06, 0]);                    // bumper rim
        b.add('root', 'plastic', C('case'), bx(W + 0.02, 0.03, D + 0.02, 0.01), [0, bh - 0.02, 0]);
        [-0.32, 0.32].forEach(function (f) { b.add('root', 'steel', C('steel'), bx(0.06, 0.08, 0.025, 0.006), [W * f, bh - 0.02, z0 + 0.018]); }); // latches
        b.pivot('lid', 'root', [0, bh, -D / 2]);
        b.add('lid', 'plastic', C('case'), bx(W, lh, D, 0.05), [0, lh / 2, D / 2]);
        b.add('lid', 'plastic', C('case'), bx(W * 0.3, 0.035, 0.035, 0.012), [0, lh * 0.45, D + 0.03]);           // carry handle
        [-1, 1].forEach(function (q) { b.add('lid', 'plastic', C('case'), bx(0.03, 0.035, 0.04, 0.008), [q * W * 0.14, lh * 0.45, D + 0.012]); });
        return { lamp: [0, bh - 0.09], set: function (p, a) { p.lid.rotation.x = -a * 1.7; } };
      }
    },
    bigBox: {
      A: function (b, W, H, D) {
        var bh = H * 0.84, lh = H - bh;
        tub(b, 'root', 'paint', C('box'), W, bh, D, 0.035);
        [0.04, bh - 0.04].forEach(function (y) {                                                                 // heavy rails
          b.add('root', 'steel', C('steel'), bx(W + 0.03, 0.06, 0.03, 0.01), [0, y, D / 2 + 0.005]);
          b.add('root', 'steel', C('steel'), bx(W + 0.03, 0.06, 0.03, 0.01), [0, y, -D / 2 - 0.005]);
          b.add('root', 'steel', C('steel'), bx(0.03, 0.06, D, 0.01), [W / 2 + 0.005, y, 0]);
          b.add('root', 'steel', C('steel'), bx(0.03, 0.06, D, 0.01), [-W / 2 - 0.005, y, 0]);
        });
        [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(function (q) { b.add('root', 'steel', C('steel'), bx(0.06, bh, 0.06, 0.01), [q[0] * (W / 2 - 0.01), bh / 2, q[1] * (D / 2 - 0.01)]); });
        b.pivot('lidL', 'root', [-W / 2, bh, 0]); b.pivot('lidR', 'root', [W / 2, bh, 0]);
        b.add('lidL', 'paint', C('box'), bx(W / 2, lh, D + 0.01, 0.01), [W / 4, lh / 2, 0]);
        b.add('lidR', 'paint', C('box'), bx(W / 2, lh, D + 0.01, 0.01), [-W / 4, lh / 2, 0]);
        b.add('lidL', 'steel', C('steel'), bx(0.12, 0.03, 0.03, 0.008), [W / 2 - 0.08, lh + 0.015, 0]);
        b.add('lidR', 'steel', C('steel'), bx(0.12, 0.03, 0.03, 0.008), [-W / 2 + 0.08, lh + 0.015, 0]);
        return {
          lamp: [W * 0.3, bh * 0.72], set: function (p, a) { p.lidL.rotation.z = a * 1.9; p.lidR.rotation.z = -a * 1.9; },
          extra: function (p, model) { // the amber band of today's Big Loot Box: dims once opened
            var glow = new THREE.MeshBasicMaterial({ color: C('glow') });
            [[W + 0.01, D / 2 + 0.006, 0], [W + 0.01, -D / 2 - 0.006, 0]].forEach(function (g) { var m = new THREE.Mesh(new THREE.BoxGeometry(W * 0.86, 0.04, 0.012), glow); m.position.set(0, bh * 0.5, g[1]); model.add(m); });
            [-1, 1].forEach(function (q) { var m = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.04, D * 0.8), glow); m.position.set(q * (W / 2 + 0.006), bh * 0.5, 0); model.add(m); });
            return { dark: function (on) { glow.color.setHex(C('glow')).multiplyScalar(on ? 0.25 : 1); } };
          }
        };
      },
      B: function (b, W, H, D) {
        var z0 = D / 2, t = 0.03, ribs = Math.max(4, Math.round(W / 0.14));
        shell(b, 'root', 'rusty', C('cargo'), W, H, D, t, 0);
        for (var i = 0; i < ribs; i++) { var x = -W / 2 + (i + 0.5) * W / ribs;                                   // corrugation: back and top
          b.add('root', 'rusty', C('cargo'), bx(W / ribs * 0.45, H - 0.08, 0.02), [x, H / 2, -D / 2 - 0.008]); }
        var sr = Math.max(3, Math.round(D / 0.14));
        for (i = 0; i < sr; i++) { var z = -D / 2 + (i + 0.5) * D / sr;                                            // and the sides
          b.add('root', 'rusty', C('cargo'), bx(0.02, H - 0.08, D / sr * 0.45), [W / 2 + 0.008, H / 2, z]);
          b.add('root', 'rusty', C('cargo'), bx(0.02, H - 0.08, D / sr * 0.45), [-W / 2 - 0.008, H / 2, z]); }
        [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(function (q) { b.add('root', 'steel', C('steel'), bx(0.07, 0.07, 0.07, 0.008), [q[0] * (W / 2 - 0.01), q[1] > 0 ? H - 0.03 : 0.03, z0 - 0.02]); });
        var dw = W / 2 - 0.01, dh = H - 0.04;
        b.pivot('doorL', 'root', [-W / 2 + 0.005, 0.02, z0]); b.pivot('doorR', 'root', [W / 2 - 0.005, 0.02, z0]);
        b.add('doorL', 'rusty', C('cargo'), bx(dw, dh, 0.025, 0.005), [dw / 2, dh / 2, 0.0125]);
        b.add('doorR', 'rusty', C('cargo'), bx(dw, dh, 0.025, 0.005), [-dw / 2, dh / 2, 0.0125]);
        [0.3, 0.75].forEach(function (f) {                                                                       // locking bars and handles
          b.add('doorL', 'steel', C('steel'), cylY(0.012, dh * 0.95, 6), [dw * f, dh / 2, 0.04]);
          b.add('doorR', 'steel', C('steel'), cylY(0.012, dh * 0.95, 6), [-dw * f, dh / 2, 0.04]);
          b.add('doorL', 'steel', C('steel'), bx(0.02, 0.1, 0.03, 0.005), [dw * f + 0.03, dh * 0.45, 0.045]);
          b.add('doorR', 'steel', C('steel'), bx(0.02, 0.1, 0.03, 0.005), [-dw * f - 0.03, dh * 0.45, 0.045]);
        });
        return {
          set: function (p, a) { p.doorL.rotation.y = -a * 1.7; p.doorR.rotation.y = a * 1.7; },
          extra: function (p, model) { // an amber light on top: dims once opened
            var glow = new THREE.MeshBasicMaterial({ color: C('glow') }), m = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.05, 0.08), glow);
            m.position.set(-W * 0.3, H + 0.025, z0 - 0.08); model.add(m);
            return { dark: function (on) { glow.color.setHex(C('glow')).multiplyScalar(on ? 0.25 : 1); } };
          }
        };
      }
    },
    desk: {
      // 2026-11-16 (Laurent: "too modern and not futuristic enough"). Loop 2: shaped side frames (WeaponKit.profile, points are [z, y])
      // give a ship-console silhouette; gunmetal bodies with pale inset panels; dead screens are opaque
      A: function (b, W, H, D) {
        var z0 = D / 2, fw = 0.06, fx = W / 2 - fw / 2;
        [-1, 1].forEach(function (sd) {                                                                               // tapered leg frames
          b.add('root', 'steel', C('deskTrim'), K().profile([[z0 - 0.16, 0], [z0, H - 0.07], [z0, H - 0.04], [-z0, H - 0.04], [-z0, H - 0.07], [-z0 + 0.16, 0]], fw, 0), [sd * fx, 0, 0]);
          b.add('root', 'paint', C('deskSci'), K().profile([[z0 - 0.2, 0.08], [z0 - 0.06, H - 0.12], [-z0 + 0.06, H - 0.12], [-z0 + 0.2, 0.08]], 0.008), [sd * (fx + fw / 2 + 0.002), 0, 0], null, { noWear: true }); // pale inset
        });
        b.add('root', 'steel', C('deskTrim'), K().profile([[z0, H - 0.045], [z0 - 0.035, H], [-z0, H], [-z0, H - 0.045]], W, 0.006), [0, 0, 0]); // chamfered top
        b.add('root', 'paint', C('deskSci'), bx(W - 0.16, 0.006, D - 0.14), [0, H + 0.003, -0.01], null, { noWear: true }); // pale top inset
        b.add('root', 'polymer', C('deskGlass'), bx(W * 0.3, 0.008, D * 0.35), [-W * 0.15, H + 0.006, z0 * 0.15], null, { noWear: true }); // dead touch panel
        b.add('root', 'steel', C('deskTrim'), bx(W - 2 * fw, 0.05, 0.05, 0.012), [0, 0.18, -z0 + 0.2]);           // foot bar
        b.add('root', 'steel', C('deskTrim'), K().profile([[-z0 + 0.2, H], [-z0, H], [-z0, H + 0.36], [-z0 + 0.09, H + 0.36]], W * 0.62, 0.008), [-W * 0.12, 0, 0]); // screen riser
        b.add('root', 'polymer', C('deskGlass'), bx(W * 0.56, 0.3, 0.006), [-W * 0.12, H + 0.19, -z0 + 0.15], [-0.42, 0, 0], { noWear: true }); // its dead screen
        var mw = W * 0.34, mx = W / 2 - fw - mw / 2, mh = 0.2;                                                         // hanging drawer module
        b.add('root', 'steel', C('deskTrim'), bx(mw, mh, D - 0.12, 0.012), [mx, H - 0.045 - mh / 2, -0.02]);
        b.pivot('drawer0', 'root', [mx, H - 0.045 - mh / 2, z0 - 0.07]);
        b.add('drawer0', 'paint', C('deskSci'), bx(mw * 0.9, mh * 0.8, 0.025, 0.01), [0, 0, 0.0125]);
        b.add('drawer0', 'steel', C('deskTrim'), bx(mw * 0.55, 0.018, 0.012), [0, mh * 0.28, 0.027]);               // finger groove
        b.add('drawer0', 'steel', C('inside'), bx(mw * 0.82, 0.01, D * 0.68), [0, -mh * 0.3, -D * 0.34]);
        b.add('drawer0', 'steel', C('inside'), bx(0.01, mh * 0.55, D * 0.68), [-mw * 0.41, -mh * 0.05, -D * 0.34]);
        b.add('drawer0', 'steel', C('inside'), bx(0.01, mh * 0.55, D * 0.68), [mw * 0.41, -mh * 0.05, -D * 0.34]);
        return { set: function (p, a) { p.drawer0.position.z = z0 - 0.07 + a * D * 0.55; } };
      },
      B: function (b, W, H, D) {
        var z0 = D / 2, fw = 0.05, fx = W / 2 - fw / 2, bk = -z0 + 0.28, top = H + 0.32;
        var frame = [[z0 - 0.12, 0], [z0 - 0.02, H - 0.1], [z0, H], [bk, H], [-z0 + 0.04, top], [-z0, top], [-z0, 0]];
        [-1, 1].forEach(function (sd) { b.add('root', 'steel', C('deskTrim'), K().profile(frame, fw, 0.01), [sd * fx, 0, 0]); }); // console side frames
        var iw = W - 2 * fw;
        b.add('root', 'paint', C('deskSci'), bx(iw, 0.04, z0 - bk, 0.008), [0, H - 0.02, (z0 + bk) / 2]);          // work slab
        b.add('root', 'paint', C('stripe'), bx(iw, 0.012, 0.01), [0, H - 0.03, z0 + 0.002], null, { noWear: true }); // safety stripe on the lip
        var sl = Math.hypot(bk - (-z0 + 0.04), top - H), an = Math.atan2(top - H, bk - (-z0 + 0.04));
        var cz = (bk + (-z0 + 0.04)) / 2, cy = (H + top) / 2;
        b.add('root', 'steel', C('deskTrim'), bx(iw, 0.03, sl, 0.006), [0, cy, cz], [an, 0, 0]);                  // sloped console face
        var nz = Math.sin(an) * 0.017, ny = Math.cos(an) * 0.017;
        b.add('root', 'polymer', C('deskGlass'), bx(iw * 0.72, 0.006, sl * 0.62), [0, cy + ny, cz + nz + 0.02], [an, 0, 0], { noWear: true }); // dead display
        for (var k = 0; k < 8; k++) b.add('root', 'polymer', C('black'), bx(0.035, 0.012, 0.028), [-iw * 0.35 + k * iw * 0.1, H + 0.006, bk + 0.05]); // key row
        b.add('root', 'steel', C('deskTrim'), bx(iw, top - 0.12, 0.02), [0, 0.12 + (top - 0.12) / 2, -z0 + 0.01]);   // back panel
        b.add('root', 'steel', C('deskTrim'), bx(iw, 0.05, 0.05, 0.012), [0, 0.12, z0 * 0.1]);                       // foot rail
        var mw = iw * 0.4, mh = 0.2;                                                                                   // drawer module under the slab, right
        b.add('root', 'steel', C('deskTrim'), bx(mw, mh, z0 - bk - 0.06, 0.012), [iw / 2 - mw / 2, H - 0.04 - mh / 2, (z0 + bk) / 2 - 0.03]);
        b.pivot('drawer0', 'root', [iw / 2 - mw / 2, H - 0.04 - mh / 2, z0 - 0.06]);
        b.add('drawer0', 'paint', C('deskSci'), bx(mw * 0.9, mh * 0.8, 0.025, 0.01), [0, 0, 0.0125]);
        b.add('drawer0', 'paint', C('stripe'), bx(mw * 0.5, 0.014, 0.005), [0, mh * 0.3, 0.027], null, { noWear: true });
        b.add('drawer0', 'steel', C('inside'), bx(mw * 0.82, 0.01, (z0 - bk) * 0.8), [0, -mh * 0.3, -(z0 - bk) * 0.4]);
        b.add('drawer0', 'steel', C('inside'), bx(mw * 0.82, mh * 0.5, 0.01), [0, -mh * 0.05, -(z0 - bk) * 0.8]);
        return { set: function (p, a) { p.drawer0.position.z = z0 - 0.06 + a * (z0 - bk) * 0.7; } };
      }
    },

    drum: {
      // 2026-11-16 loop 1 (Laurent: "the drums are not open"): a hollow tube with an inner wall and a floor; the junk sits inside below the rim
      A: function (b, W, H, D) {
        var r = Math.min(W, D) / 2 - 0.01, t = 0.012;
        b.add('root', 'rusty', C('drum'), tube(r, H, 14), [0, H / 2, 0]);
        b.add('root', 'rusty', C('drumIn'), tube(r - t, H - 0.01, 14, true), [0, H / 2, 0]);
        b.add('root', 'rusty', C('drumIn'), cylY(r - t, 0.01, 14), [0, 0.03, 0]);                                    // floor
        var rim = new THREE.TorusGeometry(r - t / 2, 0.012, 4, 12).toNonIndexed(); rim.rotateX(PI / 2); rim.userData.round = true;
        b.add('root', 'rusty', C('drum'), rim, [0, H, 0]);
        [0.33, 0.66].forEach(function (f) { var h = new THREE.TorusGeometry(r + 0.008, 0.012, 4, 12).toNonIndexed(); h.rotateX(PI / 2); h.userData.round = true; b.add('root', 'steel', C('hoop'), h, [0, H * f, 0]); });
        b.pivot('heap', 'root', [0, 0, 0]);
        // loop 2: the junk sits lower and steeper, so nothing reads as a lid
        b.add('heap', 'mangled', C('junk3'), bx(r * 1.1, 0.02, r * 0.7), [-r * 0.15, H * 0.6, -r * 0.1], [1.0, 0.3, 0.2]); // a plate standing on edge
        b.add('heap', 'plastic', C('junk1'), bx(r * 0.6, r * 0.5, r * 0.5, 0.02), [-r * 0.3, H * 0.48, r * 0.25], [0.2, 0.7, 0.3]);
        b.add('heap', 'cloth', C('rag'), bx(r * 0.8, r * 0.4, r * 0.7, 0.05), [r * 0.3, H * 0.45, 0], [0, 0.4, 0.2]);
        b.add('heap', 'steel', C('steel'), cylX(0.018, r * 2.4, 6), [r * 0.1, H * 0.78, 0], [0, 0.5, 0.75]);         // a rod leaning out over the rim
        return { set: function (p, a) { p.heap.position.y = -a * H * 0.35; } };
      },
      B: function (b, W, H, D) {
        var r = Math.min(W, D) / 2 - 0.01, t = 0.012;
        b.add('root', 'scorch', C('drumB'), tube(r, H, 14), [0, H / 2, 0]);
        b.add('root', 'scorch', C('soot'), tube(r - t, H - 0.01, 14, true), [0, H / 2, 0]);
        b.add('root', 'scorch', C('soot'), cylY(r - t, 0.01, 14), [0, 0.03, 0]);
        var rim = new THREE.TorusGeometry(r - t / 2, 0.01, 4, 12).toNonIndexed(); rim.rotateX(PI / 2); rim.userData.round = true;
        b.add('root', 'scorch', C('drumB'), rim, [0, H, 0], [0.05, 0, -0.03]);                                        // a bent rim
        for (var i = 0; i < 10; i++) { var an = i / 10 * PI * 2; // punched air holes, a ring near the bottom
          b.add('root', 'steel', C('inside'), cylZ(0.032, 0.006, 6), [Math.sin(an) * (r + 0.001), H * 0.16, Math.cos(an) * (r + 0.001)], [0, an, 0], { noWear: true }); }
        b.pivot('heap', 'root', [0, 0, 0]);
        b.add('heap', 'scorch', C('soot'), bx(r * 1.0, r * 0.45, r * 0.8, 0.03), [-r * 0.15, H * 0.45, 0], [0.2, 0.5, 0.25]); // charred junk (loop 2: lower, darker)
        b.add('heap', 'mangled', C('junk3'), bx(r * 1.0, 0.02, r * 0.6), [r * 0.15, H * 0.58, r * 0.1], [-0.9, 0.9, 0.2]); // a burnt plate on edge
        b.add('heap', 'scorch', C('junk3'), bx(r * 0.5, r * 0.3, r * 0.5, 0.03), [r * 0.35, H * 0.5, -r * 0.3], [0.1, 0.3, 0]);
        b.add('heap', 'steel', C('dark'), cylX(0.015, r * 2.2, 6), [-r * 0.1, H * 0.75, 0], [0, -0.4, -0.8]);         // a poker leaning out
        return { set: function (p, a) { p.heap.position.y = -a * H * 0.35; } };
      }
    },

    stash: {
      A: function (b, W, H, D) {
        var z0 = D / 2, bh = H * 0.72, lh = H - bh;
        tub(b, 'root', 'filthy', C('oxblood'), W, bh, D, 0.03);
        [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(function (s) {           // welded corner straps
          b.add('root', 'rusty', C('scrap'), bx(0.05, bh + 0.01, 0.05, 0.006), [s[0] * (W / 2 - 0.015), bh / 2, s[1] * (D / 2 - 0.015)]);
        });
        b.add('root', 'rusty', C('soot'), cylX(0.008, W * 0.9, 5), [0, bh * 0.5, z0 + 0.003]);                   // weld seam
        decalFront(b, 'root', 'decal:hand', C('handRed'), bh * 0.5 * 24 / 28, bh * 0.5, [-W * 0.22, bh * 0.5, z0 + 0.004]);
        PirateKit.sigil(b, 'root', C('bone'), 1, W / 2, bh * 0.5, 0, bh * 0.22, 'eye');
        PirateKit.sigil(b, 'root', C('bone'), -1, W / 2, bh * 0.5, 0, bh * 0.22, 'wheel');
        b.add('root', 'steel', C('steel'), bx(0.08, 0.06, 0.012, 0.003), [W * 0.12, bh - 0.04, z0 + 0.006]);      // hasp staple
        padlock(b, 'root', W * 0.12, bh - 0.1, z0 + 0.02, 1.4);
        b.pivot('lid', 'root', [0, bh, -D / 2]);
        b.add('lid', 'rusty', C('scrap'), bx(W + 0.02, lh, D + 0.02, 0.012), [0, lh / 2, D / 2]);
        b.add('lid', 'rusty', C('soot'), bx(0.1, 0.04, 0.02, 0.004), [W * 0.12, lh * 0.2, D + 0.02]);             // hasp
        b.add('lid', 'cloth', C('wrap'), bx(0.004, 0.14, 0.004), [-W * 0.38, -0.05, D + 0.016], null, { noWear: true }); // bone charm on a cord
        b.add('lid', 'bone', C('bone'), bx(0.04, 0.055, 0.012, 0.004), [-W * 0.38, -0.14, D + 0.018], [0, 0, 0.2]);
        return { lamp: [W * 0.34, bh * 0.3], set: function (p, a) { p.lid.rotation.x = -a * 1.85; } };
      },
      B: function (b, W, H, D) {
        var z0 = D / 2, bh = H * 0.62, lh = H * 0.16;
        tub(b, 'root', 'rusty', C('scrap'), W, bh, D, 0.03);
        b.add('root', 'mangled', C('soot'), bx(W * 0.4, bh * 0.45, 0.012, 0.003), [W * 0.22, bh * 0.55, z0 + 0.005], [0, 0, 0.08]); // patches
        b.add('root', 'filthy', C('oxblood'), bx(W * 0.3, bh * 0.45, 0.012, 0.003), [-W * 0.25, bh * 0.55, z0 + 0.005], [0, 0, -0.05]);
        b.add('root', 'mangled', C('soot'), bx(0.012, bh * 0.6, D * 0.5, 0.003), [W / 2 + 0.005, bh * 0.45, D * 0.1]);
        [-0.42, -0.14, 0.14, 0.42].forEach(function (f) { b.add('root', 'steel', C('steel'), cylZ(0.012, 0.012, 6), [W * f, bh * 0.85, z0 + 0.008]); }); // bolts
        for (var i = 0; i < 9; i++) {   // the chain round the body: flat links
          var tl = new THREE.TorusGeometry(0.03, 0.008, 3, 5).toNonIndexed(); tl.userData.round = true; tl.scale(1.5, 1, 1);
          b.add('root', 'steel', C('steel'), tl, [-W * 0.44 + i * W * 0.11, bh * 0.16, z0 + (i % 2 ? 0.012 : 0.026)], [i % 2 ? PI / 2 : 0, 0, 0]);
        }
        padlock(b, 'root', W * 0.0, bh - 0.08, z0 + 0.02, 1.4);
        b.pivot('lid', 'root', [0, bh, -D / 2]);
        b.add('lid', 'rusty', C('scrap'), bx(W + 0.03, lh, D + 0.03, 0.012), [0, lh / 2, D / 2]);
        for (var s = 0; s < 8; s++) b.add('lid', 'paint', s % 2 ? C('dark') : C('hazard'), bx(W / 8, 0.035, 0.006), [-W / 2 + W / 16 + s * W / 8, lh * 0.5, D + 0.018], null, { noWear: true }); // hazard stripes
        b.add('lid', 'decal:hand', C('handRed'), K().decal(D * 0.55 * 24 / 28, D * 0.55), [W * 0.18, lh + 0.003, D / 2], [-PI / 2, 0, 0.3], { noWear: true });
        b.add('lid', 'decal:smear', C('blood'), K().decal(W * 0.35, W * 0.17), [-W * 0.22, lh + 0.003, D * 0.6], [-PI / 2, 0, -0.2], { noWear: true });
        b.add('lid', 'steel', C('steel'), bx(0.08, 0.05, 0.012, 0.003), [0, 0, D + 0.02]);                         // hasp
        return { lamp: [W * 0.28, bh * 0.68], set: function (p, a) { p.lid.rotation.x = -a * 1.85; } };
      }
    },

    // 2026-11-21 (Laurent: hand-placed containers, never placed by the furnishing tool). Shapes and colours are Claude's placeholders.
    // Sci-fi luggage: a hard-shell case lying flat, the lid hinged at the back
    luggage: {
      A: function (b, W, H, D) {
        var z0 = D / 2, bh = H * 0.5, lh = H - bh, t = 0.02;
        tub(b, 'root', 'polymer', C('luggage'), W, bh, D, t);
        b.add('root', 'polymer', C('black'), bx(W + 0.012, 0.03, D + 0.012, 0.01), [0, bh - 0.015, 0]);              // rubber seam band
        [-1, 1].forEach(function (s) {
          b.add('root', 'polymer', C('black'), bx(0.06, bh * 0.8, 0.06, 0.02), [s * (W / 2 - 0.02), bh * 0.42, z0 - 0.02]); // corner bumpers
          b.add('root', 'polymer', C('black'), bx(0.06, bh * 0.8, 0.06, 0.02), [s * (W / 2 - 0.02), bh * 0.42, -z0 + 0.02]);
          b.add('root', 'steel', C('steel'), bx(0.05, 0.035, 0.014, 0.004), [s * W * 0.3, bh - 0.025, z0 + 0.006]);      // latches
        });
        b.add('root', 'polymer', C('dark'), bx(W * 0.28, 0.025, 0.03, 0.01), [0, bh * 0.45, z0 + 0.012]);             // carry handle
        b.pivot('lid', 'root', [0, bh, -D / 2]);
        b.add('lid', 'polymer', C('luggage'), bx(W, lh, D, 0.03), [0, lh / 2, D / 2]);
        for (var i = 0; i < 4; i++) b.add('lid', 'polymer', C('luggageB'), bx(W * 0.82, 0.006, 0.03), [0, lh + 0.002, D * 0.2 + i * D * 0.2]); // ribs on the lid
        return {
          set: function (p, a) { p.lid.rotation.x = -a * 1.8; },
          extra: function (p) { // a small status strip on the front: amber, off once opened
            var led = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.008, 0.004), new THREE.MeshBasicMaterial({ color: C('luggageLed') }));
            led.position.set(0, bh * 0.75, z0 + 0.012); p.root.add(led);
            return { dark: function (on) { led.material.color.setHex(on ? C('dark') : C('luggageLed')); } };
          }
        };
      }
    },
    // Vaultbox: a large safe on a plinth, a thick door with a locking wheel and bolts along its edge
    vaultbox: {
      A: function (b, W, H, D) {
        var z0 = D / 2, t = 0.09, base = 0.08;
        b.add('root', 'steel', C('dark'), bx(W + 0.04, base, D + 0.02), [0, base / 2, 0]);
        shell(b, 'root', 'steel', C('vault'), W, H - base, D - 0.03, t, base);
        [0.35, 0.65].forEach(function (f) { b.add('root', 'steel', C('vault'), bx(W - 2 * t, 0.025, D * 0.7), [0, base + (H - base) * f, -D * 0.08]); }); // shelves
        b.pivot('door', 'root', [-W / 2 + 0.01, base, z0 - 0.015]);
        var dw = W - 0.02, dh = H - base - 0.02;
        b.add('door', 'steel', C('vault'), bx(dw, dh, 0.13, 0.02), [dw / 2, dh / 2, 0.065]);
        b.add('door', 'steel', C('vault'), bx(dw * 0.84, dh * 0.86, 0.014, 0.006), [dw / 2, dh / 2, 0.137]);           // raised face
        for (var i = 0; i < 4; i++) b.add('door', 'steel', C('steel'), cylX(0.025, 0.06, 6), [dw + 0.02, dh * (0.15 + i * 0.233), 0.065]); // locking bolts
        var wh = new THREE.TorusGeometry(0.16, 0.018, 4, 10).toNonIndexed(); wh.userData.round = true;
        b.add('door', 'steel', C('steel'), wh, [dw * 0.55, dh * 0.52, 0.18]);                                          // locking wheel
        b.add('door', 'steel', C('steel'), cylZ(0.04, 0.05, 6), [dw * 0.55, dh * 0.52, 0.17]);                         // wheel hub
        for (var s = 0; s < 4; s++) b.add('door', 'steel', C('steel'), bx(0.02, 0.3, 0.02), [dw * 0.55, dh * 0.52, 0.18], [0, 0, s * PI / 4]);
        b.add('door', 'polymer', C('black'), bx(0.12, 0.16, 0.02), [dw * 0.55, dh * 0.8, 0.152]);               // keypad
        [0.15, 0.5, 0.85].forEach(function (f) { b.add('root', 'steel', C('steel'), cylY(0.03, dh * 0.14, 6), [-W / 2 + 0.015, base + dh * f, z0 + 0.03]); }); // hinge barrels
        return {
          set: function (p, a) { p.door.rotation.y = -a * 1.6; },
          extra: function (p) {
            var led = new THREE.Mesh(new THREE.BoxGeometry(0.025, 0.012, 0.006), new THREE.MeshBasicMaterial({ color: C('led') }));
            led.position.set(dw * 0.55, dh * 0.8 + 0.1, 0.152); p.door.add(led);
            return { dark: function (on) { led.material.color.setHex(on ? C('ledOpen') : C('led')); } };
          }
        };
      }
    },
    // Rogue Stash: a plain rare container (not a Pirate Stash: no key, every spot exists). A dark footlocker with a strap and a combination lock
    rogueStash: {
      A: function (b, W, H, D) {
        var z0 = D / 2, bh = H * 0.72, lh = H - bh;
        tub(b, 'root', 'paint', C('rogue'), W, bh, D, 0.025);
        [-1, 1].forEach(function (s) {
          b.add('root', 'steel', C('dark'), bx(0.04, bh, D + 0.01, 0.006), [s * (W / 2 - 0.02), bh / 2, 0]);             // end caps
          b.add('root', 'steel', C('steel'), bx(0.1, 0.03, 0.04, 0.008), [s * (W / 2 + 0.012), bh * 0.7, 0]);           // side handles
          b.add('root', 'cloth', C('rogueStrap'), bx(0.05, 0.006, D + 0.02), [s * W * 0.28, bh + lh + 0.004, 0], null, { noWear: true }); // straps over the lid
          b.add('root', 'cloth', C('rogueStrap'), bx(0.05, bh + lh, 0.006), [s * W * 0.28, (bh + lh) / 2, z0 + 0.006], null, { noWear: true });
        });
        b.add('root', 'steel', C('steel'), bx(0.1, 0.07, 0.02, 0.004), [0, bh - 0.05, z0 + 0.01]);                       // lock body
        [-0.025, 0, 0.025].forEach(function (x) { b.add('root', 'steel', C('brass'), cylX(0.009, 0.012, 8), [x, bh - 0.05, z0 + 0.024]); }); // number wheels
        b.pivot('lid', 'root', [0, bh, -D / 2]);
        b.add('lid', 'paint', C('rogue'), bx(W + 0.01, lh, D + 0.01, 0.01), [0, lh / 2, D / 2]);
        b.add('lid', 'paint', C('bone'), bx(W * 0.3, 0.004, D * 0.3), [-W * 0.2, lh + 0.002, D / 2], null, { noWear: true }); // stencil plate (blank)
        return { set: function (p, a) { p.lid.rotation.x = -a * 1.8; } };
      }
    }
  };
  // The Black Safe is the dial safe (Safe A); the regular Safe keeps the grey keypad strongbox (Safe B). Laurent, 2026-11-21
  MODELS.blackSafe = { A: MODELS.safe.A };

  // ---------- The grey-box placeholder (option '0', 2026-11-12) ----------
  function lam(c) { return new THREE.MeshLambertMaterial({ color: c }); }
  function box(parent, mat, w, h, d, x, y, z) { var m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat); m.position.set(x, y, z); parent.add(m); return m; }
  function hinge(parent, x, y, z) { var g = new THREE.Group(); g.position.set(x, y, z); parent.add(g); return g; }
  function localUV(geo, metres) { // box UVs in metres, like Textures.boxUV, from the box's own size
    var pos = geo.attributes.position, nor = geo.attributes.normal, uv = geo.attributes.uv;
    for (var i = 0; i < pos.count; i++) {
      var x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i), nx = Math.abs(nor.getX(i)), ny = Math.abs(nor.getY(i));
      if (nx > 0.5) uv.setXY(i, z / metres, y / metres); else if (ny > 0.5) uv.setXY(i, x / metres, z / metres); else uv.setXY(i, x / metres, y / metres);
    }
  }
  function currentLook(type, group, W, H, D) { // the original containers as the game draws them now (world.js), for the viewer
    var P = CONFIG.palette, LK = CONFIG.look, mats = [];
    function m(kind, hex) { var mm = typeof TextureVariants !== 'undefined' ? TextureVariants.material(LK.textureSet, kind, hex).clone() : lam(hex); mats.push({ m: mm, c: mm.color.clone() }); return mm; }
    var body = new THREE.BoxGeometry(W, H, D); localUV(body, LK.texture.metres);
    var mb = new THREE.Mesh(body, m('crate', P.container)); mb.position.y = H / 2; group.add(mb);
    var band = new THREE.BoxGeometry(W + 0.04, 0.08, D + 0.04); localUV(band, LK.texture.metres);
    var bm = type === 'bigBox' ? new THREE.MeshLambertMaterial({ color: 0x222222, emissive: new THREE.Color(P.lightAirlock) }) : m('crate', P.trim);
    var mbd = new THREE.Mesh(band, bm); mbd.position.y = H - 0.1; group.add(mbd);
    return { set: function () {}, dark: function () {} }; // today they neither open nor darken
  }
  function placeholder(type, group, W, H, D) {
    if (type === 'locker' || type === 'crate' || type === 'bigBox') return currentLook(type, group, W, H, D);
    var c = COL[type] || COL.drawer, body = lam(c.body), acc = lam(c.accent), glow = null, z0 = D / 2, set = function () {};
    if (type === 'drawer') {
      box(group, body, W, H, D, 0, H / 2, 0);
      var drs = [];
      [0.18, 0.5, 0.82].forEach(function (f) { drs.push(box(group, acc, W * 0.9, H * 0.28, 0.03, 0, H * f, z0 + 0.015)); box(group, body, W * 0.3, 0.03, 0.04, 0, H * f + H * 0.06, z0 + 0.045); });
      set = function (a) { drs[2].position.z = z0 + 0.015 + a * D * 0.55; drs[1].position.z = z0 + 0.015 + a * D * 0.25; };
    } else if (type === 'lockers') {
      box(group, body, W, H, D, 0, H / 2, 0);
      var h1 = hinge(group, -W / 2, 0, z0), door = box(h1, acc, W * 0.94, H * 0.96, 0.025, W * 0.47, H / 2, 0.0125), slit = lam(0x14191c);
      for (var v = 0; v < 4; v++) { box(door, slit, W * 0.62, 0.012, 0.01, 0, H * 0.4 - v * 0.035, 0.015); box(door, slit, W * 0.62, 0.012, 0.01, 0, -H * 0.4 + v * 0.035, 0.015); }
      box(door, slit, 0.025, 0.1, 0.03, W * 0.3, 0, 0.025);
      set = function (a) { h1.rotation.y = -a * 1.75; };
    } else if (type === 'desk') { // 2026-11-16 grey box: a top, a pedestal, a drawer that slides out
      box(group, body, W, 0.04, D, 0, H - 0.02, 0); box(group, body, W * 0.34, H - 0.04, D * 0.9, W * 0.33, (H - 0.04) / 2, 0); box(group, body, 0.04, H - 0.04, D * 0.9, -W / 2 + 0.02, (H - 0.04) / 2, 0);
      var dd = box(group, acc, W * 0.3, H * 0.22, 0.03, W * 0.33, H * 0.78, z0 + 0.015);
      set = function (a) { dd.position.z = z0 + 0.015 + a * D * 0.55; };
    } else if (type === 'drum') { // 2026-11-16 grey box: an open drum with junk that sinks once searched
      body.side = THREE.DoubleSide; // open top: the inside wall shows (Laurent 2026-11-16: "the drums are not open")
      var dr = new THREE.Mesh(new THREE.CylinderGeometry(Math.min(W, D) / 2, Math.min(W, D) / 2, H, 12, 1, true), body); dr.position.y = H / 2; group.add(dr);
      box(group, lam(0x2a1d14), Math.min(W, D) * 0.68, 0.02, Math.min(W, D) * 0.68, 0, 0.03, 0).rotation.y = 0.4; // the bottom
      var jk = box(group, acc, W * 0.5, 0.15, D * 0.5, 0, H * 0.55, 0); jk.rotation.set(0.5, 0.5, 0.2);
      set = function (a) { jk.position.y = H * 0.55 - a * H * 0.35; };
    } else if (type === 'trash') {
      var heap = new THREE.Group(); group.add(heap);
      [[-0.28, 0.0, -0.1, 0.5, 0.35, 0.4, 0.2], [0.2, 0.05, 0.12, 0.45, 0.5, 0.35, -0.4], [0.0, 0.2, 0.0, 0.4, 0.3, 0.45, 0.7], [-0.1, 0.0, 0.25, 0.35, 0.22, 0.3, 0.1], [0.32, 0.0, -0.25, 0.3, 0.25, 0.3, 1.0]].forEach(function (p, i) {
        var m = box(heap, i % 2 ? acc : body, p[3] * W, p[4] * H, p[5] * D, p[0] * W, p[4] * H / 2 + p[1] * H, p[2] * D); m.rotation.y = p[6];
      });
      set = function (a) { heap.scale.y = 1 - 0.45 * a; };
    } else if (type === 'safe') {
      box(group, body, W, H, D, 0, H / 2, 0);
      var h2 = hinge(group, -W / 2, 0, z0), sd = box(h2, lam(0x3b4147), W * 0.9, H * 0.9, 0.06, W * 0.45, H / 2, 0.03);
      var dial = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 0.04, 14), acc); dial.rotation.x = PI / 2; dial.position.set(W * 0.4, 0, 0.06); sd.add(dial);
      set = function (a) { h2.rotation.y = -a * 1.7; };
    } else if (type === 'panel') {
      box(group, body, W, H, D, 0, H / 2, 0);
      glow = new THREE.MeshBasicMaterial({ color: c.accent });
      box(group, glow, W * 0.7, H * 0.3, 0.02, 0, H * 0.7, z0 + 0.01);
      var h3 = hinge(group, 0, H * 0.35, z0); box(h3, acc, W * 0.7, H * 0.3, 0.03, 0, -H * 0.15, 0.015);
      set = function (a) { h3.rotation.x = a * 1.5; glow.color.setHex(a > 0.5 ? 0x0c2a18 : c.accent); };
    } else {
      box(group, body, W, H * 0.7, D, 0, H * 0.35, 0); box(group, acc, W + 0.02, 0.07, D + 0.02, 0, H * 0.35, 0);
      var h4 = hinge(group, 0, H * 0.7, -D / 2), lid = box(h4, lam(0x2a1a1a), W, H * 0.3, D, 0, H * 0.15, D / 2);
      box(lid, acc, W * 0.2, 0.05, 0.05, 0, 0, D * 0.5);
      set = function (a) { h4.rotation.x = -a * 1.9; };
    }
    var dk = CONFIG.loot.openedDarken;
    return { set: set, dark: function (on) { body.color.setHex(c.body).multiplyScalar(on ? dk : 1); acc.color.setHex(c.accent).multiplyScalar(on ? 0.5 : 1); } };
  }

  var built = new Map(); // type|look|W|H|D -> { spec, model } (the untouched first build) or null
  function build(type, def, option) {
    var opt = option || (CM().pick && CM().pick[type]) || '0';
    var fac = def.facing || 's', turn = { s: 0, n: PI, e: PI / 2, w: -PI / 2 }[fac] || 0, side = fac === 'e' || fac === 'w';
    var W = side ? def.d : def.w, D = side ? def.w : def.d, H = def.h;
    var group = new THREE.Group(); group.position.set(def.x || 0, (def.base || 0) + (def.y || 0), def.z || 0); group.rotation.y = turn; // 2026-11-18: base, a sunk room's floor; F1: y, a wall container's height
    var make = MODELS[type] && MODELS[type][opt];
    if (opt === '0' || !make || typeof WeaponKit === 'undefined') {
      var ph = placeholder(type, group, W, H, D);
      group.traverse(function (m) { if (m.isMesh) { m.castShadow = true; m.receiveShadow = true; } });
      return { group: group, set: ph.set, dark: ph.dark, model: group, option: '0' };
    }
    // 2026-11-26 load time: a container of a type, look and size already built is a copy of that model (ModelCopy: shared
    // geometry and source materials; each still gets its own material copies below, its own extra() lights and screens, its own
    // still). Asclepius: 1,723 containers in 28 shapes, built part by part each time before. CONFIG.containerModels.share false = always built.
    var ck = CM().share !== false && typeof ModelCopy !== 'undefined' ? [type, opt, W, H, D].join('|') : null, hit = ck ? built.get(ck) : undefined, spec, model;
    if (hit) { spec = hit.spec; model = ModelCopy.clone(hit.model); }
    else {
      var b = WeaponKit.builder({ texelsPerMetre: CM().texelsPerMetre, smooth: CONFIG.propModels.smooth, edge: CONFIG.propModels.edge }); // 2026-11-23 (R1381)
      spec = make(b, W, H, D); model = b.build(type + opt);
      if (ck && hit === undefined) built.set(ck, ModelCopy.ok(model) ? { spec: spec, model: ModelCopy.clone(model) } : null); // null: never copied
    }
    var parts = model.userData.parts;
    group.add(model);
    var more = spec.extra ? spec.extra(parts, model) || {} : {}, extraDarks = more.dark ? [more.dark] : [];
    // each container gets its own copies of the materials (the textures stay shared) so one can go dark alone. 2026-11-19: one
    // copy per material of the model, not per part (parts that shared a material still do), so the still copy below can merge them
    var mats = [], copies = {};
    model.traverse(function (m) {
      if (!m.isMesh) return;
      m.castShadow = true; m.receiveShadow = true;
      if (m.material.isMeshBasicMaterial) return; // screens and lights: their extra() handles them
      var src = m.material, cp = copies[src.uuid];
      if (!cp) { cp = copies[src.uuid] = src.clone(); cp.userData.batchKey = src.uuid; mats.push({ m: cp, c: cp.color.clone() }); } // batchKey: ContainerBatch merges copies of one source
      m.material = cp;
    });
    var dk = CONFIG.loot.openedDarken;
    var isDark = false, held = false, curKey = null;
    function dark(on) {
      isDark = !!on;
      mats.forEach(function (o) { o.m.color.copy(o.c); if (on) o.m.color.multiplyScalar(dk); });
      extraDarks.forEach(function (f) { f(on); }); // the first build's extras (in the still copies) and a rebuilt model's own
    }
    var openMax = CM().openMax == null ? 1 : CM().openMax;
    // 2026-11-19 (Laurent R887 A: "merge containers"): a container drawn part by part cost a draw call per part and material (a
    // filing cabinet about 9). While it stands still, shut (a = 0) or fully open (a = 1), a still copy is drawn instead: every
    // part merged into one mesh per material (StaticBatch.fold), sharing the model's materials, so dark() still recolours it.
    // While a lid, door or drawer moves, the parts are drawn. The open copy is made the first time it opens.
    // CONFIG.containerModels.still: false turns it off.
    var stills = {}, useStill = CM().still !== false && typeof StaticBatch !== 'undefined';
    function stillFor(key) {
      if (stills[key]) return stills[key];
      var st = new THREE.Group(), inv = new THREE.Matrix4(), rel = new THREE.Matrix4();
      st.name = 'still'; group.add(st); group.updateMatrixWorld(true); inv.copy(group.matrixWorld).invert();
      model.traverse(function (m) {
        if (!m.isMesh) return;
        for (var p = m; p && p !== model; p = p.parent) if (!p.visible) return;
        var c = new THREE.Mesh(m.geometry, m.material);
        rel.multiplyMatrices(inv, m.matrixWorld); c.matrixAutoUpdate = false; c.matrix.copy(rel);
        c.castShadow = m.castShadow; c.receiveShadow = m.receiveShadow; c.renderOrder = m.renderOrder; c.layers.mask = m.layers.mask;
        st.add(c);
      });
      StaticBatch.fold(st);
      st.traverse(function (o) { o.userData.still = true; });
      return (stills[key] = st);
    }
    function set(a) {
      if (!model) { if (a <= 0) { setStill('shut'); return; } materialise(); }
      spec.set(parts, a * openMax); // fully opened stops at openMax of the motion (Laurent, 2026-11-13)
      if (!useStill) return;
      var key = a <= 0 ? 'shut' : a >= 1 ? 'open' : null;
      if (key) stillFor(key);
      curKey = key; model.visible = !key;
      Object.keys(stills).forEach(function (k) { stills[k].visible = k === key && !(held && k === 'shut'); });
    }
    function setStill(key) { curKey = key; Object.keys(stills).forEach(function (k) { stills[k].visible = k === key && !(held && k === 'shut'); }); }
    // 2026-11-28 memory (Asclepius stutter, Laurent: "Containers on demand"): a shut container is drawn by its still copy or its
    // room's batch, never by its jointed model, so the model is let go once the shut copy is made and built again (a copy of the
    // shape's model, this container's own material copies swapped in, its extras made again) the first time it moves. About
    // 1,900 models on Asclepius, roughly 2.5 million fewer live objects for the garbage collector. CONFIG.containerModels.lazyModel.
    function materialise() {
      var tpl = ck ? built.get(ck) : null;
      model = ModelCopy.clone(tpl.model); parts = model.userData.parts; group.add(model);
      var m2 = spec.extra ? spec.extra(parts, model) || {} : {};
      model.traverse(function (m) {
        if (!m.isMesh) return;
        m.castShadow = true; m.receiveShadow = true;
        if (m.material.isMeshBasicMaterial) return;
        var src = m.material, cp = copies[src.uuid];
        if (!cp) { cp = copies[src.uuid] = src.clone(); cp.userData.batchKey = src.uuid; mats.push({ m: cp, c: cp.color.clone() }); if (isDark) cp.color.multiplyScalar(dk); }
        m.material = cp;
      });
      if (m2.dark) { extraDarks.push(m2.dark); if (isDark) m2.dark(true); }
      model.visible = false;
      if (window.AimGlow && AimGlow.refresh && AimGlow.target() === group) AimGlow.refresh(); // the glow's shells go on the new parts too
    }
    set(0);
    // The search lamp's spot (in the group's space; 2026-11-13: never on a part that moves). A lid model gives spec.lamp = [x, y]:
    // the lamp sits flat on the body's front face. Otherwise it sits on the highest point of the closed model (doors and drawers
    // leave the top still).
    var lamp;
    if (spec.lamp) lamp = { x: spec.lamp[0], y: spec.lamp[1], z: D / 2 + 0.025, front: true };
    else { group.updateMatrixWorld(true); var bb = new THREE.Box3().setFromObject(model), inv = new THREE.Matrix4().copy(group.matrixWorld).invert();
      bb.applyMatrix4(inv); lamp = { x: 0, y: bb.max.y + 0.025, z: 0, front: false }; }
    // ContainerBatch (container-batch.js, 2026-11-19): a shut, still, unsearched container can be drawn in its room's batch;
    // hold(true) then hides its own shut copy (it shows again on hold(false), or as soon as it opens: the parts move)
    function hold(on) { held = !!on; if (stills.shut) stills.shut.visible = curKey === 'shut' && !held; }
    if (useStill && CM().lazyModel !== false && ck && built.get(ck) && stills.shut) { group.remove(model); model = null; parts = null; }
    return { group: group, set: set, dark: dark, get model() { return model; }, option: opt, lamp: lamp, hold: hold,
      stillShut: function () { return useStill && curKey === 'shut' ? stills.shut || null : null; }, isDark: function () { return isDark; } };
  }
  // The look type ContainerLook draws for a container type in the game, or null when world.js draws it (the original three, until picked)
  function lookFor(type) {
    var ct = CONFIG.loot.containers[type] || {};
    if (ct.look) return ct.look;
    var p = CM().pick && CM().pick[type];
    return p && p !== '0' && MODELS[type] ? type : null;
  }
  // A container placed without a facing (the original three: level.js and BluuPrints give them none) faces the most open side of
  // the space it stands in, so its lid, door and lamp never face a wall. The footprint stays the same (build swaps w and d back).
  // (CLAUDE, 2026-11-13.) Returns 's', 'n', 'e' or 'w'; 's' when it stands in no space.
  function autoFacing(c, spaces) {
    var sp = (spaces || []).filter(function (q) { return c.x >= q.x0 && c.x <= q.x1 && c.z >= q.z0 && c.z <= q.z1; })[0];
    if (!sp) return 's';
    var room = { s: sp.z1 - (c.z + c.d / 2), n: (c.z - c.d / 2) - sp.z0, e: sp.x1 - (c.x + c.w / 2), w: (c.x - c.w / 2) - sp.x0 }, best = 's';
    ['s', 'e', 'w', 'n'].forEach(function (k) { if (room[k] > room[best] + 0.01) best = k; });
    return best;
  }
  return { build: build, options: options, types: Object.keys(MODELS), lookFor: lookFor, autoFacing: autoFacing };
})();
