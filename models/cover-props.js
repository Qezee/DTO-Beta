// CoverProps (2026-11-19, Laurent: "create 7 variations of cover, some can be larger/longer"): props made for the player and Pirates
// to crouch behind, added to PropLook with PropLook.define (same build rules as office-look.js and ring-props.js: built at the origin,
// front = +z, floor = y 0, sized from the BluuPrints footprint, turned by facing or yaw; solid = the footprint box; never looted).
// The front (facing) is the side that takes the fire; you crouch behind the back (-z). Laurent named each one; the looks are
// Claude's proposal in the game's sci-fi style (pale ship panel, gunmetal, dead cyan light lines, no wood). Heights 0.95 to 1.2 m,
// so a crouched body is hidden (CONFIG.pirates.tactics.coverCrouch). Colours CONFIG.propModels.colours, budget CONFIG.propModels.budget.
// Their collision box carries cover: true (world.js, CONFIG.propModels.coverTypes): Pirates prefer them.
//   coverTable   fallen table, the two legs of one side gone (snapped stubs); the top stands on its edge, the other pair sticks out the back
//   coverCouch   sci-fi metal couch, seat to the front, tall padded back
//   coverFridge  the cold store (fridge look B) fallen on its side, doors to the front, one door sprung
//   coverServer  server rack fallen on its back, units up, two slid out and one on the floor
//   coverDrums   two metal drums side by side, strapped together
//   coverCabinet tall cabinet fallen on its side, the lower door hanging open
//   coverPile    pile of crates, totes, a ration box and garbage bags, a bent panel leaning on it
// Second batch (2026-11-19, Laurent: "Build those five", from Claude's list): tall cover you lean out from, a narrow one for corridors, retro pieces.
//   coverContainer  cargo container, 2.1 m (tall: Pirates step out past its edge)
//   coverBlastDoor  a blast door torn off its frame, leaning back on a crate and a pipe, 1.8 m (tall)
//   coverCheckpoint security checkpoint barrier, 0.45 m deep: solid to the sill, real glass panes above (CONFIG.propModels.panes)
//   coverVending    vending unit toppled on its side, sealed drink tubes spilled (sci-fi look since 2026-11-21; was retro)
//   coverTerminal   retro console bank tipped over backwards, its CRT monitors on the floor behind
//   coverVendingBack the vending unit fallen on its back, glass front up (2026-11-21, Laurent: a variation of coverVending)
(function () {
  if (typeof PropLook === 'undefined' || !PropLook.define) return;
  var PI = Math.PI, K = PropLook.kit, C = K.C, bx = K.bx, cylY = K.cylY, cylX = K.cylX, cylZ = K.cylZ, torus = K.torus;
  function lump(r, seed) { // a garbage bag: a squashed, dented low-poly ball
    var g = new THREE.IcosahedronGeometry(r, 0), p = g.attributes.position, rnd = K.seeded(seed);
    for (var i = 0; i < p.count; i++) { var k = 0.85 + rnd() * 0.3; p.setXYZ(i, p.getX(i) * k, p.getY(i) * k * 0.7, p.getZ(i) * k); }
    g = g.index ? g.toNonIndexed() : g; g.computeVertexNormals(); return g;
  }
  function deadLine(b, w, pos, rot, alongZ) { // a dead cyan light line (accent), like the surface items
    b.add('root', 'paint', C('accent'), alongZ ? bx(0.012, 0.012, w) : bx(w, 0.012, 0.012), pos, rot, { noWear: true });
  }
  function ledFace(seed, rows) { // server units seen from above: dark with a few lights still on
    return K.canvasTex('cvled' + seed, 64, 32, function (x, w, h) {
      var r = K.seeded(seed); x.fillStyle = '#0b0d0e'; x.fillRect(0, 0, w, h);
      for (var i = 0; i < w; i += Math.floor(w / rows)) {
        x.fillStyle = '#1a1e20'; x.fillRect(i + 1, 1, Math.floor(w / rows) - 2, h - 2);
        for (var y = 3; y < 12; y += 2) if (r() > 0.6) { x.fillStyle = r() > 0.8 ? '#ffb030' : '#39ff88'; x.fillRect(i + 2, y, 1, 1); }
        x.fillStyle = '#2a2f31'; x.fillRect(i + 2, 16, 1, 13);
      }
    });
  }

  // ---------- 1. Fallen table, one pair of legs gone ----------
  // The table lies on its long edge, the top standing up as a shield (front, +z). The pair of legs that stayed sticks out level along the
  // floor at the back; the snapped stubs are at the top edge (2026-11-19, Laurent: legs at the bottom, not the top, so nothing sticks out
  // where you move round its ends), an apron rail sagging from the top.
  PropLook.define('coverTable', function (b, W, H, D) {
    var t = 0.05, zt = D / 2 - t / 2, legL = D - t - 0.03, legY = 0.07, stubY = H - 0.08;
    b.add('root', 'paint', C('tableTop'), bx(W, H, t, 0.01), [0, H / 2, zt], [-0.035, 0, 0]);               // the top on its edge
    b.add('root', 'steel', C('sciTrim'), bx(W + 0.01, 0.03, t + 0.01), [0, H - 0.015, zt - 0.02]);          // edge banding (the top's far edge, up)
    deadLine(b, W - 0.2, [0, H - 0.06, zt + t / 2 + 0.002], [-0.035, 0, 0]);
    b.add('root', 'steel', C('frame'), bx(W - 0.14, 0.05, 0.03), [0, legY, zt - t / 2 - 0.03]);              // apron rail by the legs that stayed
    b.add('root', 'steel', C('frame'), bx(W * 0.55, 0.05, 0.03), [-W * 0.18, H - 0.16, zt - t / 2 - 0.03], [0, 0, -0.08]); // the other rail, half torn off and sagging
    [-1, 1].forEach(function (s) {
      var x = s * (W / 2 - 0.07);
      b.add('root', 'steel', C('frame'), bx(0.05, 0.05, legL), [x, legY, zt - t / 2 - legL / 2]);           // a leg that stayed, level along the floor at the back
      b.add('root', 'polymer', C('dark'), cylZ(0.03, 0.02, 6), [x, legY, zt - t / 2 - legL - 0.005]);      // its foot
      b.add('root', 'steel', C('frame'), bx(0.05, 0.05, 0.09), [x, stubY, zt - t / 2 - 0.045]);             // snapped stub at the top edge
      b.add('root', 'steel', C('steelBright'), bx(0.052, 0.03, 0.03), [x, stubY, zt - t / 2 - 0.1], [0.5, 0.3, 0.2]); // its torn end
    });
  }, { name: 'Cover: fallen table, two legs gone', note: 'Cover prop. A table that fell when both legs of one side snapped: the top stands on its edge facing the way set in BluuPrints (a pale banding and a dead cyan line on the top edge), the snapped stubs and a sagging torn rail at the top edge, the other two legs lying level along the floor at the back (nothing sticks out at head height).' });

  // ---------- 2. Sci-fi metal couch ----------
  PropLook.define('coverCouch', function (b, W, H, D) {
    var plinth = 0.12, seatY = 0.46, armW = 0.16, backD = 0.2, z0 = -D / 2, inner = W - 2 * armW;
    b.add('root', 'steel', C('sciTrim'), bx(W - 0.12, plinth, D - 0.16), [0, plinth / 2, 0.02]);                     // recessed plinth
    deadLine(b, W - 0.3, [0, plinth * 0.5, D / 2 - 0.059]);
    b.add('root', 'paint', C('sciShell'), bx(inner, seatY - 0.14 - plinth, D - backD, 0.01), [0, plinth + (seatY - 0.14 - plinth) / 2, backD / 2]); // seat shell
    b.add('root', 'paint', C('sciShell'), bx(W, H - plinth, backD, 0.015), [0, plinth + (H - plinth) / 2, z0 + backD / 2]); // back shell
    b.add('root', 'steel', C('sciTrim'), bx(W + 0.01, 0.04, backD + 0.01), [0, H - 0.02, z0 + backD / 2]);           // back cap
    [-1, 1].forEach(function (s) {
      var x = s * (W / 2 - armW / 2);
      b.add('root', 'paint', C('sciShell'), bx(armW, 0.66 - plinth, D - 0.02, 0.015), [x, plinth + (0.66 - plinth) / 2, 0]); // armrest blocks
      b.add('root', 'steel', C('sciTrim'), bx(armW + 0.01, 0.03, D), [x, 0.675, 0]);
      b.add('root', 'steel', C('sciTrim'), bx(0.006, 0.3, D * 0.6), [s * (W / 2 + 0.002), 0.38, 0]);             // grip channel on the outside
    });
    var n = 3, cw = inner / n;
    for (var i = 0; i < n; i++) {
      var x = -inner / 2 + cw * (i + 0.5), gone = i === 2;                                                         // one seat cushion knocked half off
      b.add('root', 'polymer', C('surgPad'), bx(cw - 0.03, 0.14, D - backD - 0.06, 0.03), gone ? [x + 0.04, seatY - 0.07, backD / 2 - 0.03] : [x, seatY - 0.07, backD / 2 + 0.01], gone ? [0.22, 0.15, -0.08] : null);
      b.add('root', 'polymer', C('surgPad'), bx(cw - 0.04, H - seatY - 0.12, 0.1, 0.03), [x, seatY + (H - seatY - 0.12) / 2 + 0.01, z0 + backD + 0.04], [-0.08, 0, 0]); // back cushions
    }
  }, { name: 'Cover: metal couch', note: 'Cover prop. A long sci-fi lounge couch: pale ship-panel shell on a gunmetal plinth with a dead cyan line, chunky armrest blocks with gunmetal caps, dark vinyl seat and back cushions, one seat cushion knocked half off. The seat faces the way set in BluuPrints; you crouch behind its tall back.' });

  // ---------- 3. Fridge fallen on its side (the cold store, fridge look B) ----------
  // Upright it is 1.9 m high: lying on its side its height runs along x (top cap at +x, vented plinth at -x), doors to the front.
  PropLook.define('coverFridge', function (b, W, H, D) {
    var plinth = 0.1, cap = 0.08, z0 = D / 2 - 0.1, body = W - plinth - cap;
    b.add('root', 'steel', C('sciTrim'), bx(body, H - 0.02, D - 0.14, 0.01), [-W / 2 + plinth + body / 2, H / 2, -0.07]); // gunmetal frame (set back: the sprung door stays inside the footprint)
    b.add('root', 'steel', C('dark'), bx(plinth, H - 0.1, D - 0.08), [-W / 2 + plinth / 2, H / 2, -0.04]);                // vented plinth
    for (var v = 0; v < 4; v++) b.add('root', 'polymer', C('black'), bx(0.004, H * 0.6, 0.012), [-W / 2 - 0.002, H / 2, -D * 0.25 + v * 0.1], null, { noWear: true });
    b.add('root', 'steel', C('sciTrim'), bx(cap, H - 0.06, D - 0.1, 0.02), [W / 2 - cap / 2, H / 2, -0.05], [0, 0.12, 0]); // the sloped top cap, now an end
    var upper = body * 0.3, main = body - upper - 0.02, x0 = -W / 2 + plinth + 0.01;
    // main door, sprung a little open on its hinge (the floor-side edge)
    b.pivot('door', 'root', [x0 + main / 2, 0.04, z0 - 0.02]);
    b.add('door', 'paint', C('sciShell'), bx(main - 0.02, H - 0.1, 0.04, 0.01), [0, (H - 0.1) / 2, 0], [0, 0, 0]);
    b.add('door', 'steel', C('sciTrim'), bx(0.04, H * 0.5, 0.015), [main * 0.3, H * 0.45, 0.026]);                         // gunmetal rib
    b.add('door', 'polymer', C('black'), bx(main * 0.4, 0.025, 0.012), [-main * 0.05, H - 0.15, 0.026], null, { noWear: true }); // grip channel at the free edge
    b.add('root', 'paint', C('sciShell'), bx(upper - 0.02, H - 0.1, 0.04, 0.01), [x0 + main + 0.02 + upper / 2, H / 2, z0 - 0.02]); // upper door
    b.add('root', 'polymer', C('black'), bx(0.012, H * 0.5, 0.004), [x0 + main + 0.01, H / 2, z0 + 0.002], null, { noWear: true });  // door seam
    deadLine(b, H * 0.7, [x0 + main + 0.01, H / 2, z0 + 0.008], [0, 0, PI / 2]);                                       // the cold line along the seam, dead
    b.add('root', 'steel', C('dark'), bx(0.16, 0.1, 0.01), [x0 + main + 0.02 + upper * 0.5, H * 0.3, z0 + 0.004]);       // dead status panel
    for (var c = 0; c < 5; c++) b.add('root', 'steel', C('black'), cylX(0.008, body * 0.8, 4), [-W / 2 + plinth + body / 2, 0.15 + c * (H - 0.3) / 4, -D / 2 - 0.01]); // condenser coils on the back
    return { after: function (model) { var d = model.userData.parts && model.userData.parts.door; if (d) d.rotation.x = 0.12; } };
  }, { name: 'Cover: fallen fridge', note: 'Cover prop. The cold store (fridge look B) fallen on its side: gunmetal frame, vented plinth at one end and the sloped cap at the other, pale doors to the front, the main door sprung a little open, the dead cyan cold line along the seam, condenser coils on the back.' });

  // ---------- 4. Server rack fallen on its back ----------
  // Upright 2.0 m high and 1.0 m deep: lying on its back the units face up, the vented top at +x, the plinth at -x.
  PropLook.define('coverServer', function (b, W, H, D) {
    var t = 0.03, plinth = 0.08, tail = 0.2, L = W - tail, cx = tail / 2; // the rack is W - tail long; the cable lies in the last tail m at the plinth end
    [-1, 1].forEach(function (s) { b.add('root', 'paint', C('rack'), bx(L - plinth, H, t, 0.008), [cx + plinth / 2, H / 2, s * (D / 2 - t / 2)]); }); // the side panels
    b.add('root', 'steel', C('dark'), bx(L - plinth, t, D - 2 * t), [cx + plinth / 2, t / 2, 0]);               // its back, on the floor
    b.add('root', 'paint', C('rack'), bx(t, H, D, 0.008), [W / 2 - t / 2, H / 2, 0]);                          // the top, now an end
    for (var v = 0; v < 4; v++) b.add('root', 'polymer', C('black'), bx(0.004, H * 0.5, 0.012), [W / 2 + 0.002, H / 2, -D * 0.3 + v * D * 0.2], null, { noWear: true });
    b.add('root', 'steel', C('dark'), bx(plinth, H - 0.04, D - 0.04), [cx - L / 2 + plinth / 2, H / 2, 0]);    // plinth
    [-1, 1].forEach(function (s) { b.add('root', 'steel', C('steel'), bx(L - plinth - 0.06, 0.03, 0.04), [cx + plinth / 2, H - 0.04, s * (D / 2 - t - 0.02)]); }); // front posts
    var uw = L - plinth - 0.1, ux = cx + plinth / 2;
    var uTop = H - 0.07;
    b.add('root', 'steel', C('black'), bx(uw, uTop - t, D - 2 * t - 0.08), [ux, t + (uTop - t) / 2, 0]);        // the units inside, their fronts just under the frame
    b.add('root', 'steel', C('black'), bx(0.12, 0.06, D - 0.14), [ux + uw * 0.18, H - 0.02, 0], [0, 0, -0.35]); // two slid half out
    b.add('root', 'steel', C('black'), bx(0.12, 0.06, D - 0.14), [ux - uw * 0.22, H - 0.03, 0.01], [0.1, 0, 0.5]);
    b.add('root', 'polymer', C('black'), cylZ(0.035, D * 0.8, 6), [-W / 2 + 0.08, 0.035, 0], [0, 0.3, 0]);    // the cable bundle, out of the bottom and along the floor
    b.add('root', 'polymer', C('cable'), cylZ(0.022, D * 0.6, 6), [-W / 2 + 0.14, 0.022, 0.05], [0, -0.4, 0]);
    return { after: function (model) { K.face(model, ledFace(11, 8), null, uw - 0.02, D - 2 * t - 0.1, [ux, uTop + 0.002, 0], [-PI / 2, 0, 0]); } };
  }, { name: 'Cover: fallen server rack', note: 'Cover prop. A server rack fallen on its back: its units face up with a few lights still on, two units slid half out, the vented top and the plinth at the ends, a cable bundle trailing from the bottom. The same rack look as the standing Server rack.' });

  // ---------- 5. Two metal drums side by side ----------
  PropLook.define('coverDrums', function (b, W, H, D) {
    var r = Math.min(W / 2, D) / 2 - 0.01;
    [-1, 1].forEach(function (s, i) {
      var x = s * (W / 4), h = H - 0.02 - i * 0.03; // the second one a little lower (a dented lid)
      b.add('root', 'paint', C('drumPaint'), cylY(r, h, 10), [x, h / 2, s * 0.01], [0, i * 0.6, 0]);
      b.add('root', 'paint', i ? C('hazard') : C('drumBand'), cylY(r + 0.003, h * 0.22, 10), [x, h * 0.5, s * 0.01], null, i ? { noWear: true } : null);
      [h * 0.3, h * 0.7].forEach(function (y) { b.add('root', 'steel', C('hoop'), cylY(r + 0.008, 0.025, 8), [x, y, s * 0.01]); }); // rolling hoops (rings, cheaper than tori)
      b.add('root', 'steel', C('steel'), cylY(0.03, 0.02, 6), [x + r * 0.5, h + 0.005, -r * 0.2]);           // bung cap
    });
    // a rubber ratchet strap round both
    var sy = H * 0.82;
    [-1, 1].forEach(function (s) { b.add('root', 'polymer', C('black'), bx(W / 2 + 0.02, 0.05, 0.008), [0, sy, s * (r + 0.008)]); });
    b.add('root', 'steel', C('steelBright'), bx(0.08, 0.06, 0.03), [0.05, sy, r + 0.02]);                     // its buckle
  }, { name: 'Cover: two metal drums', note: 'Cover prop. Two closed steel drums side by side, one blue-grey with the pale band, one with a hazard-yellow band and a dent of a lower lid, strapped together by a black rubber ratchet strap with a steel buckle.' });

  // ---------- 6. Tall cabinet fallen on its side ----------
  // Upright 2.0 m high and 0.9 m wide: on its side the height runs along x (plinth at -x, top lip at +x), the doors face the front, the lower
  // door (hinged at the floor edge now) hangs open.
  PropLook.define('coverCabinet', function (b, W, H, D) {
    var plinth = 0.07, z0 = D / 2 - 0.17, body = W - plinth - 0.04, cd = D - 0.2;
    b.add('root', 'paint', C('cabinetTall'), bx(body, H - 0.02, cd, 0.01), [-W / 2 + plinth + body / 2, H / 2, z0 - cd / 2]); // the body
    b.add('root', 'steel', C('dark'), bx(plinth, H - 0.06, cd - 0.04), [-W / 2 + plinth / 2, H / 2, z0 - cd / 2]);             // plinth
    b.add('root', 'paint', C('cabinetTall'), bx(0.04, H, cd + 0.01, 0.008), [W / 2 - 0.02, H / 2, z0 - cd / 2]);               // top lip
    var dh = H / 2 - 0.02, dl = body - 0.06, dx = -W / 2 + plinth + 0.03 + dl / 2;
    b.add('root', 'paint', C('cabinetTall'), bx(dl, dh, 0.02, 0.006), [dx, H - 0.01 - dh / 2, z0 + 0.005]);                     // upper door, shut
    b.add('root', 'steel', C('steel'), bx(0.22, 0.018, 0.02, 0.004), [dx + dl * 0.05, H / 2 + 0.04, z0 + 0.02]);                 // its handle by the meeting edge
    for (var k = 0; k < 4; k++) b.add('root', 'polymer', C('black'), bx(0.01, dh * 0.55, 0.004), [-W / 2 + plinth + 0.15 + k * 0.03, H - 0.01 - dh / 2, z0 + 0.016], null, { noWear: true }); // vents
    b.add('root', 'steel', C('dark'), bx(dl, dh - 0.02, 0.01), [dx, 0.02 + dh / 2, z0 - 0.03]);                                // the dark inside behind the open door
    b.add('root', 'steel', C('black'), bx(dl * 0.9, 0.02, cd * 0.8), [dx, H / 2 - 0.01, z0 - cd / 2]);                          // a shelf seen inside
    b.pivot('door', 'root', [dx, 0.03, z0 + 0.01]);
    b.add('door', 'paint', C('cabinetTall'), bx(dl, dh, 0.02, 0.006), [0, dh / 2, 0]);                                         // lower door, hanging open
    b.add('door', 'steel', C('steel'), bx(0.22, 0.018, 0.02, 0.004), [dl * 0.05, dh - 0.06, 0.015]);
    return { after: function (model) { var d = model.userData.parts && model.userData.parts.door; if (d) d.rotation.x = 0.35; } };
  }, { name: 'Cover: fallen cabinet', note: 'Cover prop. The grey tall cabinet fallen on its side: plinth at one end and the top lip at the other, doors to the front, the upper door shut with its handle and vents, the lower door hanging open over the floor showing the dark inside and a shelf.' });

  // ---------- 7. Pile of boxes and garbage ----------
  PropLook.define('coverPile', function (b, W, H, D) {
    function crate(w, h, d, x, y, z, ry, col) { // a polymer crate with a rim and two grip slots
      b.add('root', 'polymer', col, bx(w, h, d), [x, y + h / 2, z], [0, ry, 0]);
      b.add('root', 'steel', C('sciTrim'), bx(w + 0.02, 0.035, d + 0.02), [x, y + h - 0.02, z], [0, ry, 0]);
      [-1, 1].forEach(function (s) { var o = s * (d / 2 + 0.002); b.add('root', 'polymer', C('black'), bx(0.12, 0.03, 0.004), [x + Math.sin(ry) * o, y + h * 0.7, z + Math.cos(ry) * o], [0, ry, 0], { noWear: true }); }); // grip slots front and back
    }
    var low = 0.6;
    crate(0.85, low, 0.6, -W * 0.18, 0, -0.08, 0.05, C('drumPaint'));                  // bottom row: two big crates
    crate(0.8, low - 0.05, 0.58, W * 0.14, 0, 0.0, -0.12, C('cabinetTall'));
    crate(0.7, 0.42, 0.5, -W * 0.1, low, -0.05, 0.3, C('sciShell'));                // one on top, turned
    b.add('root', 'paint', C('cardboard'), bx(0.42, 0.3, 0.34, 0.01), [W * 0.17, low - 0.05, 0.02], [0, -0.4, 0.06]); // a ration box on the right crate
    b.add('root', 'paint', C('tin'), bx(0.4, 0.3, 0.32), [W * 0.17, low - 0.05 + 0.15, 0.02], [0, -0.4, 0.06]);       // its tin liner showing
    // garbage bags round the foot and on top
    [[-W * 0.38, 0.22, 0.15, 0.3], [W * 0.36, 0.2, 0.2, 0.28], [-W * 0.02, 0.18, D * 0.28, 0.26], [W * 0.28, 0.2, -D * 0.27, 0.28], [-W * 0.3, 0.2, -D * 0.28, 0.27],
     [-W * 0.12, low + 0.42 + 0.12, 0.06, 0.2]].forEach(function (g, i) {
      b.add('root', 'polymer', i % 2 ? C('black') : C('dark'), lump(g[3], 7 + i * 13), [g[0], g[1], g[2]], [0, i * 0.9, 0]);
    });
    b.add('root', 'rusty', C('frame'), bx(0.6, 0.55, 0.02), [W * 0.32, 0.26, D * 0.32], [-0.5, 0.3, 0.12]);   // a bent panel leaning on the pile
    b.add('root', 'steel', C('sciTrim'), bx(0.6, 0.04, 0.025), [W * 0.32, 0.5, D * 0.2], [-0.5, 0.3, 0.12]);
    [[W * 0.45, -D * 0.05, 0.2], [-W * 0.45, -D * 0.12, 1.7]].forEach(function (c) {                             // cans on the floor
      b.add('root', 'steel', C('tin'), cylX(0.035, 0.11, 6), [c[0], 0.035, c[1]], [0, c[2], 0]);
    });
    // 2026-11-19 (Laurent: loose loot on the trash pile, CONFIG.loot.propSpawn): three spots: the back of the turned crate on top (clear of
    // its garbage bag), the ration box, and the strip of the left crate the top one leaves bare
    return { lootTops: [{ x: -W * 0.1 + 0.16, y: low + 0.42, z: -0.2, w: 0.2, d: 0.2 }, { x: W * 0.17, y: low + 0.26, z: 0.02, w: 0.2, d: 0.2 },
      { x: -W * 0.18 - 0.3, y: low, z: -0.1, w: 0.2, d: 0.3 }] };
  }, { name: 'Cover: pile of boxes and garbage', note: 'Cover prop. A heap against which you crouch: two big polymer crates with gunmetal rims, a pale one turned on top, a ration box with its tin liner, black and dark garbage bags round the foot and on top, a bent steel panel leaning on the front, two cans on the floor.' });

  // ---------- 8. Cargo container (tall) ----------
  function stencil(key, lines) { // faded stencil marks: an ID and a hazard diamond
    return K.canvasTex(key, 128, 64, function (x, w, h) {
      x.clearRect(0, 0, w, h); x.fillStyle = 'rgba(220,214,196,0.8)'; x.font = 'bold 18px Verdana, sans-serif'; x.fillText(lines[0], 4, 24);
      x.font = 'bold 11px Verdana, sans-serif'; x.fillText(lines[1], 4, 42);
      x.fillStyle = 'rgba(224,181,42,0.85)'; x.beginPath(); x.moveTo(108, 6); x.lineTo(124, 22); x.lineTo(108, 38); x.lineTo(92, 22); x.closePath(); x.fill();
      x.fillStyle = 'rgba(30,30,30,0.9)'; x.fillRect(106, 14, 4, 10); x.fillRect(106, 27, 4, 4);
      var r = K.seeded(9); for (var i = 0; i < 160; i++) { x.clearRect(r() * w | 0, r() * h | 0, 2, 1); } // worn
    });
  }
  function chevrons(key) { // a hazard chevron strip
    return K.canvasTex(key, 64, 8, function (x, w, h) {
      x.fillStyle = '#c9a22a'; x.fillRect(0, 0, w, h); x.fillStyle = '#161616';
      for (var i = -8; i < w; i += 8) { x.beginPath(); x.moveTo(i, h); x.lineTo(i + 4, h); x.lineTo(i + 8, 0); x.lineTo(i + 4, 0); x.closePath(); x.fill(); }
    });
  }
  PropLook.define('coverContainer', function (b, W, H, D) {
    var t = 0.08, fz = D / 2 - t;
    b.add('root', 'paint', C('cargo'), bx(W - 2 * t, H - 2 * t, D - 2 * t), [0, H / 2, 0]);                                   // the box
    [-1, 1].forEach(function (sx) { [-1, 1].forEach(function (sz) { b.add('root', 'steel', C('sciTrim'), bx(0.1, H, 0.1), [sx * (W / 2 - 0.05), H / 2, sz * (D / 2 - 0.05)]); }); }); // corner posts
    [-1, 1].forEach(function (sz) { [0.04, H - 0.04].forEach(function (y) { b.add('root', 'steel', C('sciTrim'), bx(W - 0.2, 0.08, 0.06), [0, y, sz * (D / 2 - 0.04)]); }); }); // rails
    var n = 6;
    [-1, 1].forEach(function (sz) { for (var i = 0; i < n; i++) b.add('root', 'paint', C('cargo'), bx(0.06, H - 0.28, 0.03), [-W / 2 + 0.25 + i * (W - 0.5) / (n - 1), H / 2, sz * (fz + 0.015)]); }); // corrugation ribs
    var ex = W / 2 - t;                                                                                                       // doors at the +x end
    [-1, 1].forEach(function (s) {
      b.add('root', 'paint', C('cargo'), bx(0.02, H - 0.26, D / 2 - 0.12), [ex + 0.01, H / 2, s * (D / 4 - 0.02)]);
      b.add('root', 'steel', C('steel'), cylY(0.016, H - 0.32, 5), [ex + 0.04, H / 2, s * D * 0.16]);                           // locking bars
      b.add('root', 'steel', C('steelBright'), bx(0.03, 0.05, 0.12), [ex + 0.05, H * 0.45, s * D * 0.16 - s * 0.05]);           // handles
    });
    return { after: function (model) {
      K.face(model, stencil('cvsten1', ['CRG-4471', 'MAX GROSS 24T']), null, 0.9, 0.45, [-W * 0.2, H * 0.62, fz + 0.032], null, true);
      K.face(model, chevrons('cvchev'), null, W - 0.3, 0.07, [0, 0.16, fz + 0.032], null, true);
    } };
  }, { name: 'Cover: cargo container', note: 'Tall cover prop: Pirates step out past its edge to shoot. A short cargo container in faded ochre: gunmetal corner posts and rails, corrugation ribs, double doors with locking bars at one end, a worn ID stencil with a hazard diamond and a chevron strip low on the long sides.' });

  // ---------- 9. Torn-off blast door (tall) ----------
  // The slab leans back on a crate and a pipe; built in its own frame (pivot 'slab': y up the door, z out of its face) and tilted in after().
  PropLook.define('coverBlastDoor', function (b, W, H, D) {
    var a = 0.42, t = 0.22, lift = t * Math.sin(a), L = (H - lift) / Math.cos(a), z0 = D / 2 - 0.02, dw = W - 0.08;
    b.pivot('slab', 'root', [0, lift, z0]);
    b.add('slab', 'steel', C('frame'), bx(dw, L, t, 0.03), [0, L / 2, -t / 2]);                                               // the slab
    [0.22, 0.5, 0.78].forEach(function (f) { b.add('slab', 'steel', C('sciTrim'), bx(dw - 0.3, 0.12, 0.05), [0, L * f, 0.025]); }); // ribs
    [-1, 1].forEach(function (s) { b.add('slab', 'steel', C('sciTrim'), bx(0.1, L - 0.1, 0.05), [s * (dw / 2 - 0.08), L / 2, 0.025]); }); // edge bands
    b.add('slab', 'steel', C('steel'), torus(0.17, 0.03, 4, 10), [dw * 0.25, L * 0.64, 0.03]);                                 // porthole ring
    b.add('slab', 'glass', C('glass'), cylZ(0.15, 0.04, 10), [dw * 0.25, L * 0.64, 0.01]);                                    // cracked dark glass
    [0.2, 0.75].forEach(function (f, i) { b.add('slab', 'steel', C('steelBright'), bx(0.16, 0.18, 0.08), [-dw / 2 + 0.03, L * f, -t / 2], [0.3 * i, 0.4, 0.5 - i]); }); // torn hinge brackets
    var cz = z0 - t * Math.cos(a) - 0.55 * Math.tan(a) - 0.23;                                                                  // the crate it rests on
    b.add('root', 'polymer', C('drumPaint'), bx(0.7, 0.55, 0.45), [W * 0.18, 0.275, cz], [0, 0.15, 0]);
    b.add('root', 'steel', C('sciTrim'), bx(0.72, 0.035, 0.47), [W * 0.18, 0.54, cz], [0, 0.15, 0]);
    b.add('root', 'rusty', C('pipe'), cylX(0.09, 0.8, 6), [-W * 0.25, 0.09, cz + 0.05], [0, 0.25, 0]);                       // a pipe section under it
    return { after: function (model) {
      var sl = model.userData.parts && model.userData.parts.slab; if (!sl) return;
      sl.rotation.x = -a;
      K.face(sl, chevrons('cvchev'), null, dw - 0.3, 0.08, [0, 0.08, 0.052], null, true);
      K.face(sl, chevrons('cvchev'), null, dw - 0.3, 0.08, [0, L - 0.08, 0.052], null, true);
    } };
  }, { name: 'Cover: torn-off blast door', note: 'Tall cover prop: a heavy riveted blast door torn off its frame, leaning back on a polymer crate and a pipe section. Gunmetal ribs and edge bands, hazard chevrons top and bottom, a round porthole of cracked dark glass, the hinge brackets torn and bent on one side.' });

  // ---------- 10. Security checkpoint barrier (narrow) ----------
  // Solid to the sill; the glass panes above are real panes (map-loader.js propPanes, glass.js); only the posts and rails are drawn here.
  PropLook.define('coverCheckpoint', function (b, W, H, D) {
    var S = (PropLook.kit.PM().panes || {}).coverCheckpoint || { y0: 1.02, y1: 1.54, spans: [[0.04, 0.48], [0.52, 0.96]] }, sill = S.y0, bd = D - 0.1;
    b.add('root', 'steel', C('sciTrim'), bx(W - 0.04, sill - 0.04, bd, 0.01), [0, (sill - 0.04) / 2, 0]);                      // the lower wall
    b.add('root', 'paint', C('sciShell'), bx(W - 0.3, 0.52, 0.02), [0, 0.5, bd / 2 + 0.01]);                                  // front panel
    b.add('root', 'steel', C('worktop'), bx(W, 0.04, D, 0.006), [0, sill - 0.02, 0]);                                         // the sill ledge
    var pw = S.spans[0][0] * W, posts = [-W / 2 + pw / 2, W / 2 - pw / 2];                                                     // posts between the panes, their width the gap
    for (var g = 1; g < S.spans.length; g++) posts.push(-W / 2 + (S.spans[g - 1][1] + S.spans[g][0]) / 2 * W);
    posts.forEach(function (x) { b.add('root', 'steel', C('sciTrim'), bx(pw, H - sill, bd), [x, sill + (H - sill) / 2, 0]); });
    b.add('root', 'steel', C('sciTrim'), bx(W, H - S.y1, bd), [0, (H + S.y1) / 2, 0]);                                       // top rail
    b.add('root', 'steel', C('dark'), bx(0.18, 0.12, 0.02), [W * 0.3, 0.82, bd / 2 + 0.015]);                                 // intercom
    for (var k = 0; k < 4; k++) b.add('root', 'polymer', C('black'), bx(0.14, 0.008, 0.004), [W * 0.3, 0.78 + k * 0.025, bd / 2 + 0.027], null, { noWear: true });
    b.add('root', 'paint', C('valve'), cylY(0.04, 0.06, 8), [-W / 2 + pw / 2, H + 0.03, 0]);                                  // a dead red lamp on the end post
    var solids = [{ x: 0, z: 0, w: W, d: D, h: sill, noOver: true }].concat(posts.map(function (x) { return { x: x, z: 0, w: pw, d: bd, h: H }; })); // the posts stop shots and sight too
    return { solids: solids, after: function (model) { K.face(model, chevrons('cvchev'), null, W - 0.1, 0.07, [0, 0.12, bd / 2 + 0.002], null, true); } };
  }, { name: 'Cover: checkpoint barrier', note: 'Narrow cover prop for corridors: a security checkpoint barrier, a gunmetal lower wall with a pale front panel, a chevron strip and an intercom grille, a steel sill, and two real glass panes above between three posts (see-through; Ballistic rounds shatter them, other shots stop, as on glass walls), a dead red lamp on one post. Solid to the sill.' });

  // ---------- 11. Vending machine on its side ----------
  // 2026-11-21 (Laurent: "make the toppled vending machine more sci fi looking"; look [CLAUDE]): the retro look (oxblood panel, CRT price
  // screen, bakelite buttons, cans) replaced by the game's sci-fi kit: pale ship panel shell with gunmetal end caps and a plinth, a dark
  // glass front over a grid of lit-less ration pods in their cells, a flat control strip with a dead display, a card reader and a dead
  // cyan light line, a recessed dispensing bay, side vents, sealed drink tubes spilled on the floor.
  function podGrid() { // the dark glass front: a grid of cells, sealed pods in most, some gone, a faint dead grid line and a crack
    return K.canvasTex('cvpods', 128, 48, function (x, w, h) {
      var r = K.seeded(9), cols = ['#a9ada5', '#5f7f86', '#8a8e8a', '#2f7d86'];
      x.fillStyle = '#0a1012'; x.fillRect(0, 0, w, h);
      for (var row = 0; row < 4; row++) for (var c = 0; c < 10; c++) {
        var cx = 2 + c * 12.6, cy = 2 + row * 11.5;
        x.globalAlpha = 1; x.fillStyle = '#111a1d'; x.fillRect(cx, cy, 11, 10);                       // the cell
        x.globalAlpha = 0.55; x.strokeStyle = '#1f3a40'; x.lineWidth = 1; x.strokeRect(cx + 0.5, cy + 0.5, 10, 9);
        if (r() < 0.35) continue;                                                                        // empty cell
        x.globalAlpha = 0.22 + r() * 0.12; x.fillStyle = cols[(row + c) % cols.length];
        x.beginPath(); x.ellipse(cx + 5.5, cy + 5, 3.2, 4, 0, 0, Math.PI * 2); x.fill();                  // a sealed pod
        x.globalAlpha = 0.3; x.fillStyle = '#cfe0e4'; x.fillRect(cx + 4, cy + 2, 1, 2);                 // its glint
      }
      x.globalAlpha = 0.1; x.fillStyle = '#cfe0e4'; x.beginPath(); x.moveTo(0, h); x.lineTo(22, 0); x.lineTo(36, 0); x.lineTo(14, h); x.fill(); // reflection
      x.globalAlpha = 0.7; x.strokeStyle = '#9fb4b8'; x.lineWidth = 1; x.beginPath(); x.moveTo(84, 0); x.lineTo(96, 18); x.lineTo(90, 48); x.moveTo(96, 18); x.lineTo(120, 24); x.stroke(); x.globalAlpha = 1;
    });
  }
  PropLook.define('coverVending', function (b, W, H, D) {
    var bodyD = Math.min(0.8, D - 0.2), zc = D / 2 - 0.2 - bodyD / 2, zf = zc + bodyD / 2, cap = 0.12;          // the tubes spill into the front 0.2 m
    b.add('root', 'paint', C('sciShell'), bx(W - 2 * cap, H - 0.08, bodyD, 0.02), [0, H / 2, zc]);              // the shell, on its side
    [-1, 1].forEach(function (s) { b.add('root', 'steel', C('sciTrim'), bx(cap, H, bodyD + 0.02), [s * (W / 2 - cap / 2), H / 2, zc]); }); // gunmetal end caps (top and base upright)
    b.add('root', 'steel', C('sciTrim'), bx(W - 2 * cap, 0.06, bodyD - 0.1), [0, 0.03, zc]);                    // the back edge it lies on
    var gx0 = -W / 2 + cap + 0.06, gw = W - 2 * cap - 0.52, gy0 = 0.1, gh = H - 0.42;                           // the glass front
    b.add('root', 'steel', C('dark'), bx(gw + 0.04, gh + 0.04, 0.02), [gx0 + gw / 2, gy0 + gh / 2, zf + 0.005]);
    b.add('root', 'paint', C('sciTrim'), bx(W - 2 * cap, 0.2, 0.03), [0, H - 0.14, zf + 0.01]);                 // control strip along the top
    b.add('root', 'glass', C('glass'), bx(0.42, 0.11, 0.012), [gx0 + 0.3, H - 0.14, zf + 0.03]);               // dead flat display
    b.add('root', 'steel', C('dark'), bx(0.12, 0.08, 0.02), [gx0 + 0.66, H - 0.14, zf + 0.03]);                // card reader
    b.add('root', 'paint', C('ledRed'), bx(0.015, 0.015, 0.01), [gx0 + 0.74, H - 0.11, zf + 0.04], null, { noWear: true }); // its standby light
    deadLine(b, W - 2 * cap - 0.1, [0, H - 0.035, zf + 0.027]);                                                 // dead cyan light line
    var bx0 = gx0 + gw + 0.06, bw = W / 2 - cap - 0.04 - bx0;                                                   // the dispensing bay at the end
    b.add('root', 'steel', C('black'), bx(bw, gh * 0.7, 0.02), [bx0 + bw / 2, gy0 + gh * 0.35 + 0.04, zf + 0.004]);
    deadLine(b, gh * 0.7, [bx0 + 0.02, gy0 + gh * 0.35 + 0.04, zf + 0.016], [0, 0, PI / 2]);
    [0.3, 0.45].forEach(function (y) { b.add('root', 'polymer', C('black'), bx(W * 0.4, 0.025, 0.004), [-0.1, y, zc - bodyD / 2 - 0.002], null, { noWear: true }); }); // vents on the back
    var cols = [C('sciShell'), C('accent'), C('tin'), C('sciShell')];
    [[-0.1, 0.07, 0.3], [0.3, 0.11, 1.9], [0.6, 0.05, 0.8], [-0.5, 0.12, 2.6]].forEach(function (c, i) {        // sealed drink tubes spilled
      b.add('root', 'polymer', cols[i], cylX(0.03, 0.16, 6), [c[0], 0.03, zf + c[1]], [0, c[2], 0]);
    });
    return { after: function (model) { K.face(model, podGrid(), null, gw, gh, [gx0 + gw / 2, gy0 + gh / 2, zf + 0.017], null, false); } };
  }, { name: 'Cover: toppled vending machine', note: 'Sci-fi cover prop: a vending unit fallen on its side, pale ship-panel shell with gunmetal end caps, a cracked dark glass front over a grid of cells with sealed ration pods (some gone), a gunmetal control strip with a dead flat display, a card reader with a red standby light and a dead cyan light line, a recessed dispensing bay edged with cyan, vents on the back, sealed drink tubes spilled on the floor in front.' });

  // ---------- 11b. Vending machine fallen on its back (2026-11-21, Laurent: "a variation of the fallen vending machine that is fallen with
  // its vending side on top"; look [CLAUDE], the sci-fi kit of no. 11) ----------
  // Upright 1.9 m tall: on its back the height runs along x (the gunmetal plinth at -x, the top cap at +x), its width along z, the glass
  // front faces up. The control strip lies along the back edge of the top, the dispensing bay at the plinth end; the shield (front, +z)
  // is a side panel with vents; one pane corner broken, shards and sealed tubes spilled on the floor in front.
  PropLook.define('coverVendingBack', function (b, W, H, D) {
    var cap = 0.12, bw = Math.min(0.95, D - 0.15), zc = D / 2 - 0.15 - bw / 2, zf = zc + bw / 2, zb = zc - bw / 2, top = H - 0.01;
    b.add('root', 'paint', C('sciShell'), bx(W - 2 * cap, top - 0.03, bw, 0.02), [0, 0.03 + (top - 0.03) / 2, zc]);   // the shell, on its back
    b.add('root', 'steel', C('sciTrim'), bx(W - 2 * cap - 0.1, 0.03, bw - 0.1), [0, 0.015, zc]);                     // the back it lies on
    [-1, 1].forEach(function (s) { b.add('root', 'steel', C('sciTrim'), bx(cap, H, bw + 0.02), [s * (W / 2 - cap / 2), H / 2, zc]); }); // plinth (-x) and top cap (+x)
    var gx0 = -W / 2 + cap + 0.5, gx1 = W / 2 - cap - 0.06, gz0 = zb + 0.26, gz1 = zf - 0.06;                   // the glass, facing up
    b.add('root', 'steel', C('dark'), bx(gx1 - gx0 + 0.04, 0.02, gz1 - gz0 + 0.04), [(gx0 + gx1) / 2, top + 0.002, (gz0 + gz1) / 2]);
    b.add('root', 'paint', C('sciTrim'), bx(W - 2 * cap, 0.03, 0.2), [0, top + 0.004, zb + 0.12]);                  // control strip along the back edge
    b.add('root', 'glass', C('glass'), bx(0.42, 0.012, 0.11), [gx0 + 0.3, top + 0.024, zb + 0.12]);               // dead flat display
    b.add('root', 'steel', C('dark'), bx(0.12, 0.02, 0.08), [gx0 + 0.66, top + 0.024, zb + 0.12]);                // card reader
    b.add('root', 'paint', C('ledRed'), bx(0.015, 0.01, 0.015), [gx0 + 0.74, top + 0.036, zb + 0.09], null, { noWear: true }); // standby light
    deadLine(b, W - 2 * cap - 0.1, [0, top + 0.022, zb + 0.025]);                                                // dead cyan light line
    b.add('root', 'steel', C('black'), bx(0.36, 0.02, gz1 - gz0), [-W / 2 + cap + 0.24, top + 0.001, (gz0 + gz1) / 2]); // dispensing bay at the plinth end
    deadLine(b, gz1 - gz0, [-W / 2 + cap + 0.43, top + 0.013, (gz0 + gz1) / 2], null, true);
    [0.25, 0.45, 0.65].forEach(function (y) { b.add('root', 'polymer', C('black'), bx(W * 0.35, 0.025, 0.004), [0.2, y, zf + 0.002], null, { noWear: true }); }); // side vents (the shield)
    [[0.45, 0.06, 0.4], [0.62, 0.1, 1.3], [0.2, 0.08, 2.2]].forEach(function (g) {                               // glass shards on the floor
      b.add('root', 'glass', C('glass'), bx(0.12, 0.006, 0.08), [g[0], 0.004, zf + g[1]], [0, g[2], 0]);
    });
    var cols = [C('accent'), C('sciShell'), C('tin')];
    [[-0.3, 0.08, 0.5], [0.0, 0.11, 2.0], [-0.65, 0.07, 1.2]].forEach(function (c, i) {                          // sealed drink tubes
      b.add('root', 'polymer', cols[i], cylX(0.03, 0.16, 6), [c[0], 0.03, zf + c[1]], [0, c[2], 0]);
    });
    return { after: function (model) { K.face(model, podGrid(), null, gx1 - gx0, gz1 - gz0, [(gx0 + gx1) / 2, top + 0.013, (gz0 + gz1) / 2], [-PI / 2, 0, 0], false); } };
  }, { name: 'Cover: vending machine on its back', note: 'Sci-fi cover prop, the variation of the toppled vending machine: the same vending unit fallen on its back, the cracked glass front facing up over the grid of sealed ration pods, the gunmetal control strip with the dead display, card reader, red standby light and cyan line along the top edge, the dispensing bay at the plinth end; the side panel with vents faces the front, glass shards and sealed drink tubes on the floor.' });

  // ---------- 12. Console bank tipped over backwards (retro CRT terminals) ----------
  // Upright: a 1.0 m deep console with CRTs on its back edge. Tipped back: its underside faces the front (feet, kick plate), its knee panel is
  // the top, the desk with keyboards and knobs faces the back (you crouch facing it), the CRTs lie on the floor behind.
  function crt(b, name, pos) {
    b.pivot(name, 'root', pos);
    b.add(name, 'paint', C('phone'), bx(0.46, 0.4, 0.2), [0, 0, 0]);                                                  // beige casing
    b.add(name, 'paint', C('phone'), bx(0.34, 0.3, 0.22), [0, 0.01, -0.21]);                                          // tapered back
    b.add(name, 'glass', C('glass'), bx(0.36, 0.29, 0.012), [-0.02, 0.01, 0.103]);                                            // screen
    b.add(name, 'polymer', C('bakelite'), cylZ(0.018, 0.02, 5), [0.19, -0.15, 0.105]);                                       // knob
  }
  PropLook.define('coverTerminal', function (b, W, H, D) {
    var bodyD = 0.8, zf = D / 2 - 0.03, zb = zf - bodyD, zc = (zf + zb) / 2;
    b.add('root', 'paint', C('console'), bx(W, H - 0.02, bodyD, 0.015), [0, (H - 0.02) / 2, zc]);                             // the console body
    b.add('root', 'steel', C('dark'), bx(W - 0.1, H * 0.55, 0.02), [0, H * 0.45, zf + 0.005]);                                // its underside: kick plate
    [-1, 1].forEach(function (s) { b.add('root', 'steel', C('steel'), cylZ(0.04, 0.05, 6), [s * (W / 2 - 0.2), H * 0.82, zf + 0.025]); }); // levelling feet
    b.add('root', 'paint', C('sciShell'), bx(W - 0.06, 0.02, bodyD - 0.1), [0, H - 0.01, zc]);                               // knee panel, now the top
    b.add('root', 'paint', C('hazard'), bx(W - 0.06, 0.012, 0.03), [0, H + 0.002, zf - 0.08], null, { noWear: true });
    b.add('root', 'steel', C('worktop'), bx(W + 0.02, H - 0.04, 0.04), [0, (H - 0.04) / 2, zb - 0.02]);                       // the desk, facing back
    [-0.6, 0.1].forEach(function (x) { b.add('root', 'polymer', C('black'), bx(0.5, 0.17, 0.025), [x, 0.6, zb - 0.05]); });  // keyboards
    for (var k = 0; k < 4; k++) b.add('root', 'polymer', C('bakelite'), cylZ(0.026, 0.03, 5), [0.7 + k * 0.11, 0.32, zb - 0.055]); // bakelite knobs
    b.add('root', 'polymer', C('black'), cylX(0.015, 0.9, 5), [-0.2, 0.02, zb - 0.25], [0, 0.35, 0]);                         // a cable to the CRTs
    crt(b, 'crtA', [-0.6, 0.32, zb - 0.22]);
    crt(b, 'crtB', [0.55, 0.22, zb - 0.25]);
    return { after: function (model) {
      var P = model.userData.parts || {};
      if (P.crtA) { P.crtA.rotation.x = -PI / 2; K.face(P.crtA, K.textScreen(61), C('screen'), 0.3, 0.24, [-0.02, 0.01, 0.111]); } // on its back, screen up, still faintly lit
      if (P.crtB) { P.crtB.rotation.set(0, 1.3, 0.08); }
    } };
  }, { name: 'Cover: tipped-over terminal bank', note: 'Retro cover prop: a console bank tipped over backwards. Its underside with the kick plate and levelling feet faces the front, the pale knee panel with a hazard line is now the top; the desk with two keyboards and bakelite knobs faces the back, where you crouch, and two beige CRT monitors lie on the floor behind it, one still faintly lit.' });

  // ---------- 13. Pile of filing drawers (2026-11-21, Laurent: "Drawer pile", so offices are not all fallen cabinets) ----------
  // Filing drawers pulled out of their cabinets and heaped up as a barricade: three on the floor, two on them, one on top (the top at H),
  // turned a little each, so the drawer sides and fronts make the shield (front, +z). The open drawers show their dark inside and folders;
  // one more leans at the right end, folders and loose sheets spill on the floor in front and behind. Look [CLAUDE], grey office steel as
  // the cabinets, no wood.
  PropLook.define('coverDrawers', function (b, W, H, D) {
    var h = H / 3, L = Math.min(0.6, W / 3), w = Math.min(0.42, D - 0.3), fol = [C('binderA'), C('binderB'), C('binderC')];
    function drawer(x, y, z, ry, o) { // a drawer box, its long axis along local x, the front panel and handle at local +x
      var cs = Math.cos(ry), sn = Math.sin(ry), tilt = o.tilt || 0;
      function at(lx, ly, lz) { return [x + cs * lx + sn * lz, y + ly, z - sn * lx + cs * lz]; }
      var rot = [0, ry, tilt];
      b.add('root', 'paint', C('cabinetTall'), bx(L, h, w), at(0, h / 2, 0), rot);                                        // the drawer box
      b.add('root', 'paint', C('cabinetTall'), bx(0.025, h + 0.02, w + 0.03), at(L / 2 + 0.012, h / 2, 0), rot);           // its front panel
      b.add('root', 'steel', C('steel'), bx(0.02, 0.03, 0.18), at(L / 2 + 0.034, h * 0.6, 0), rot);                       // handle
      if (o.label) b.add('root', 'paint', C('paper'), bx(0.004, 0.05, 0.1), at(L / 2 + 0.026, h * 0.84, 0), rot, { noWear: true }); // card label
      if (o.open) {                                                                                                         // seen from above: dark inside, folders standing in it
        b.add('root', 'steel', C('dark'), bx(L - 0.05, 0.006, w - 0.05), at(0, h + 0.002, 0), rot);
        b.add('root', 'paint', fol[o.open % 3], bx(L * 0.55, 0.06, w - 0.1), at(-0.04, h + 0.03, 0), rot);
      }
    }
    var z0 = 0.02;
    drawer(-L - 0.01, 0, z0 + 0.02, 0.06, { label: 1 });                  // bottom row
    drawer(0, 0, z0 - 0.02, PI - 0.04, {});
    drawer(L + 0.01, 0, z0 + 0.01, 0.1, {});
    drawer(-L * 0.5, h, z0, PI + 0.12, { open: 1 });            // middle row, turned
    drawer(L * 0.52, h, z0 - 0.03, -0.14, { open: 2 });
    drawer(-0.04, 2 * h, z0 + 0.01, 0.28, { label: 1, open: 3 });         // top
    b.add('root', 'paint', C('cabinetTall'), bx(w, h, L * 0.9), [W / 2 - w / 2 - 0.02, h / 2 + 0.03, -D / 2 + L * 0.45 + 0.02], [0.22, 0.15, 0]); // one leaning at the back right
    // spilled folders and loose sheets, front and back
    [[-0.55, D / 2 - 0.12, 0.4, 0], [0.2, D / 2 - 0.1, -0.7, 1], [0.7, -D / 2 + 0.15, 2.1, 2], [-0.3, -D / 2 + 0.12, 1.2, 0]].forEach(function (f) {
      b.add('root', 'paint', fol[f[3]], bx(0.24, 0.014, 0.31), [f[0], 0.007, f[1]], [0, f[2], 0]);
    });
    [[-0.1, D / 2 - 0.08, 0.9, 'paper'], [0.1, -D / 2 + 0.08, 1.7, 'paperB']].forEach(function (s) {
      b.add('root', 'paint', C(s[3]), bx(0.21, 0.003, 0.297), [s[0], 0.002, s[1]], [0, s[2], 0], { noWear: true });
    });
  }, { name: 'Cover: pile of filing drawers', note: 'Cover prop for offices: grey steel filing drawers pulled out and heaped into a barricade, three on the floor, two turned on them and one on top, each with its front panel and steel handle, two with a card label; the open ones show the dark inside and a stack of folders. One more drawer leans at the back, and blue, oxblood and grey folders and loose sheets are spilled on the floor in front and behind.' });
})();
