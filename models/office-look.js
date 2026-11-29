// OfficeLook (F1 of the furnishing plan, 2026-11-18): the Admin kit, added to PropLook with PropLook.define (same build rules:
// built at the origin, front = +z, floor = y 0, sized from the BluuPrints footprint, turned by facing or yaw). One look each,
// Claude's proposal from refs 5, 8, 10, 12; colours CONFIG.propModels.colours; no wood (painted steel, polymer, laminate on a
// polymer core, synthetic paper).
//   Large (solid): officeChair (A2), officeChairFallen (A2 knocked over), workDesk (A3, monitor and keyboard built in),
//     lDesk (A4, two collision boxes), roundTable (A5, def.ring 'ring' draws the floor ring), galley (A6), tallCabinet (A19)
//   Wall pieces (fixtures, y = bottom above the floor): extinguisher (B1), firstAidBox (B2), wallPhone (B3), board (B4,
//     def.board = CONFIG.propModels.office.boards id), notes (B5, seeded by id), wallCabinet (B6), clock (B9, a wall chronometer since 2026-11-18), sign (B12,
//     def.sign = CONFIG.propModels.office.signs id, placeholder text)
//   Tops that the Contents field fills: each model's surfaces (model space)
(function () {
  if (typeof PropLook === 'undefined' || !PropLook.define) return;
  var PI = Math.PI, K = PropLook.kit, C = K.C, bx = K.bx, cylY = K.cylY, cylX = K.cylX, cylZ = K.cylZ;
  function O() { return CONFIG.propModels.office || {}; }
  function seedOf(def, salt) { var h = 0, s = String(def.id || 'x') + (salt || ''); for (var i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) % 2147483647; return K.seeded(h + 7); }

  // ---------- A2 Office chair ----------
  function chair(b) {
    for (var i = 0; i < 5; i++) {                                                                      // five-star base on castors
      var a = i / 5 * PI * 2 + 0.3, ca = Math.cos(a), sa = Math.sin(a), L = 0.28;
      b.add('root', 'polymer', C('black'), bx(L, 0.03, 0.045), [ca * L / 2, 0.075, -sa * L / 2], [0, a, -0.12]);
      b.add('root', 'polymer', C('dark'), bx(0.045, 0.045, 0.03), [ca * L, 0.0225, -sa * L], [0, a, 0]);
    }
    b.add('root', 'steel', C('steel'), cylY(0.024, 0.32, 6), [0, 0.25, 0]);                            // gas column
    b.add('root', 'polymer', C('black'), bx(0.3, 0.03, 0.3), [0, 0.42, 0]);                            // seat pan
    b.add('root', 'cloth', C('chairSeat'), bx(0.48, 0.07, 0.46, 0.025), [0, 0.47, 0.01]);              // seat cushion
    b.add('root', 'polymer', C('black'), bx(0.06, 0.3, 0.03), [0, 0.6, -0.22], [-0.1, 0, 0]);          // spine
    b.add('root', 'polymer', C('chairShell'), bx(0.44, 0.42, 0.03, 0.01), [0, 0.77, -0.255], [-0.12, 0, 0]); // back shell
    b.add('root', 'cloth', C('chairSeat'), bx(0.42, 0.38, 0.04, 0.015), [0, 0.77, -0.225], [-0.12, 0, 0]);   // back cushion
    [-1, 1].forEach(function (s) {
      b.add('root', 'polymer', C('black'), bx(0.03, 0.18, 0.03), [s * 0.25, 0.56, -0.02]);              // arm posts
      b.add('root', 'polymer', C('chairShell'), bx(0.055, 0.025, 0.24, 0.006), [s * 0.25, 0.66, 0.0]);  // arm pads
    });
  }
  PropLook.define('officeChair', function (b, W, H, D, def) {
    chair(b);
    var r = seedOf(def, 'turn'), turn = (r() * 2 - 1) * (O().chairTurn || 0);
    return { after: function (model) { model.rotation.y = turn; } };
  }, { name: 'A2 Office chair', note: 'A swivel chair on a five-star base with castors: dark grey fabric seat and back on a polymer shell, arm pads, a steel gas column. Each one stands turned a little off its facing (abandoned, R693), the same every load.' });
  PropLook.define('officeChairFallen', function (b, W, H, D, def) {
    chair(b);
    var r = seedOf(def, 'fall'), spin = (r() - 0.5) * 0.6;
    return { settle: true, after: function (model) { model.rotation.order = 'ZYX'; model.rotation.y = spin; model.rotation.z = PI / 2 - 0.12; } };
  }, { name: 'A2 Office chair, knocked over', note: 'The same chair lying on its side, the base sticking out (R693: everything is abandoned).' });

  // ---------- A3 Workstation desk ----------
  function deskPanels(b, W, H, D) {
    b.add('root', 'paint', C('deskTop'), bx(W, 0.03, D, 0.006), [0, H - 0.015, 0]);                    // laminate top
    [-1, 1].forEach(function (s) { b.add('root', 'paint', C('deskBody'), bx(0.03, H - 0.03, D - 0.06), [s * (W / 2 - 0.04), (H - 0.03) / 2, 0]); }); // side panels
    b.add('root', 'paint', C('deskBody'), bx(W - 0.11, 0.34, 0.02), [0, H - 0.22, -D / 2 + 0.08]);      // modesty panel
  }
  function pedestal(b, x, z, d, top) { // a three-drawer pedestal, drawers facing +z (not opening: the desk is not lootable)
    var ph = top - 0.04, pw = 0.4, zf = z + d / 2;
    b.add('root', 'paint', C('deskBody'), bx(pw, ph, d), [x, ph / 2, z]);
    var dh = (ph - 0.06) / 3;
    for (var i = 0; i < 3; i++) {
      var y = 0.05 + dh * (i + 0.5);
      b.add('root', 'paint', C('deskBody'), bx(pw - 0.03, dh - 0.015, 0.015), [x, y, zf + 0.0075]);
      b.add('root', 'steel', C('steel'), bx(0.12, 0.014, 0.014), [x, y + dh * 0.28, zf + 0.022]);
    }
  }
  PropLook.define('workDesk', function (b, W, H, D) {
    deskPanels(b, W, H, D);
    var px = W / 2 - 0.27; pedestal(b, px, -0.02, D - 0.12, H - 0.03);
    var mx = -W * 0.1;
    SurfaceItems.add(b, 'monitorFlat', [mx, H, -D / 2 + 0.16], 0);
    SurfaceItems.add(b, 'keyboard', [mx, H, D / 2 - 0.16], 0);
    b.add('root', 'polymer', C('black'), cylY(0.008, H - 0.05, 4), [mx + 0.05, (H - 0.05) / 2, -D / 2 + 0.05]); // cable down the back
    var e = 0.04, l0 = -W / 2 + e, l1 = mx - 0.27, r0 = mx + 0.27, r1 = W / 2 - e;
    var skip = ['keyboard', 'monitorFlat', 'monitorOld']; // it has its own
    return { surfaces: [{ x: (r0 + r1) / 2, y: H, z: 0, w: r1 - r0, d: D - 0.06, skip: skip }, { x: (l0 + l1) / 2, y: H, z: 0, w: Math.max(0, l1 - l0), d: D - 0.06, skip: skip }].filter(function (q) { return q.w > 0.12; }) };
  }, { name: 'A3 Workstation desk', note: 'Not lootable (the Office desk container is). A pale grey laminate top on painted steel side panels and a modesty panel, a three-drawer pedestal on the right, a flat monitor and keyboard built in, a cable down the back. Contents fills the free top.' });

  // ---------- A4 L-shaped desk ----------
  PropLook.define('lDesk', function (b, W, H, D) {
    var rd = Math.min(0.75, D * 0.5), rw = Math.min(0.75, W * 0.45), zb = -D / 2 + rd / 2, xr = -W / 2 + rw / 2, rz0 = -D / 2 + rd, rlen = D - rd;
    b.add('root', 'paint', C('deskTop'), bx(W, 0.03, rd, 0.006), [0, H - 0.015, zb]);                   // main run along the back
    b.add('root', 'paint', C('deskTop'), bx(rw, 0.03, rlen, 0.006), [xr, H - 0.015, rz0 + rlen / 2]);   // the return, on the left
    b.add('root', 'paint', C('deskBody'), bx(0.03, H - 0.03, rd - 0.06), [W / 2 - 0.04, (H - 0.03) / 2, zb]);  // right end panel
    b.add('root', 'steel', C('frame'), bx(0.05, H - 0.03, 0.05), [-W / 2 + rw - 0.04, (H - 0.03) / 2, rz0 - 0.02]); // inner corner leg
    b.add('root', 'paint', C('deskBody'), bx(W - rw - 0.05, 0.34, 0.02), [rw / 2, H - 0.22, -D / 2 + 0.05]);   // modesty panel
    b.add('root', 'paint', C('deskBody'), bx(0.02, 0.34, rlen - 0.05), [-W / 2 + 0.05, H - 0.22, rz0 + rlen / 2]);
    pedestal(b, xr, D / 2 - 0.34, 0.6, H - 0.03);                                                      // under the return's front end (its leg)
    b.add('root', 'steel', C('frame'), bx(W - rw - 0.1, 0.04, 0.04), [rw / 2, 0.2, zb - 0.1]);         // foot bar
    var e = 0.03;
    return {
      surfaces: [{ x: rw / 2, y: H, z: zb, w: W - rw - e * 2, d: rd - e * 2 }, { x: xr, y: H, z: 0, w: rw - e * 2, d: D - e * 2 }],
      solids: [{ x: 0, z: zb, w: W, d: rd, h: H }, { x: xr, z: rz0 + rlen / 2, w: rw, d: rlen, h: H }]
    };
  }, { name: 'A4 L-shaped desk', note: 'A workbench desk (ref 10): a run along the back and a return on the left, laminate tops on painted steel panels, a drawer pedestal under the return, a corner leg. The inside corner is free floor (two collision boxes). Contents fills both tops.' });

  // ---------- A5 Round conference table ----------
  PropLook.define('roundTable', function (b, W, H, D, def) {
    var r = Math.min(W, D) / 2 - 0.02;
    b.add('root', 'paint', C('tableRound'), cylY(r, 0.04, 20), [0, H - 0.02, 0]);                      // top
    b.add('root', 'steel', C('frame'), cylY(r - 0.03, 0.03, 20), [0, H - 0.055, 0]);                   // dark rim under it
    b.add('root', 'polymer', C('black'), cylY(0.07, 0.006, 8), [0, H + 0.003, 0]);                     // cable grommet
    b.add('root', 'steel', C('deskBody'), cylY(r * 0.28, H - 0.12, 10), [0, 0.04 + (H - 0.12) / 2, 0]); // pedestal drum
    b.add('root', 'steel', C('frame'), cylY(r * 0.45, 0.04, 12), [0, 0.02, 0]);                        // foot disc
    if (def.ring === 'ring') {                                                                         // R700 option B: the floor ring of ref 5
      var R = O().ringR || [2.1, 2.25], ring = new THREE.RingGeometry(R[0], R[1], 40).toNonIndexed(); ring.rotateX(-PI / 2); ring.userData.round = true;
      b.add('root', 'paint', C('floorRing'), ring, [0, 0.004, 0], null, { noWear: true });
    }
    var s = r * 1.3;
    return { surfaces: [{ x: 0, y: H, z: 0, w: s, d: s }] };
  }, { name: 'A5 Round conference table', note: 'A 3 m round grey laminate top on a dark rim, one steel pedestal drum on a foot disc, a cable grommet in the middle. Floor ring (BluuPrints "Floor ring": the ring pattern of ref 5 drawn round the table, option B of R700). Chairs are placed round it in BluuPrints.' });

  // ---------- A6 Galley wall unit ----------
  PropLook.define('galley', function (b, W, H, D) {
    var ch = 0.92, kick = 0.08, ct = 0.04, z0 = -D / 2, hobW = Math.min(0.6, W * 0.25), hobX = W / 2 - hobW / 2 - 0.05;
    b.add('root', 'steel', C('dark'), bx(W - 0.04, kick, D - 0.08), [0, kick / 2, -0.04]);              // kick plate
    b.add('root', 'paint', C('galley'), bx(W - 0.02, ch - ct - kick, D - 0.04), [0, kick + (ch - ct - kick) / 2, -0.02]); // base cabinets
    var n = Math.max(1, Math.round(W / 0.6)), dw = (W - 0.04) / n;
    for (var i = 0; i < n; i++) {
      var x = -W / 2 + 0.02 + dw * (i + 0.5);
      b.add('root', 'paint', C('galley'), bx(dw - 0.012, ch - ct - kick - 0.03, 0.02), [x, kick + (ch - ct - kick) / 2, D / 2 - 0.02]);
      b.add('root', 'steel', C('steel'), bx(0.12, 0.016, 0.02), [x, ch - ct - 0.07, D / 2 + 0.002]);  // bar pull
    }
    b.add('root', 'steel', C('galleyTop'), bx(W, ct, D), [0, ch - ct / 2, 0]);                  // steel worktop
    b.add('root', 'steel', C('hob'), bx(hobW, 0.012, D * 0.75), [hobX, ch + 0.006, -0.02]);              // hob
    [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(function (k) { b.add('root', 'steel', C('frame'), cylY(0.075, 0.006, 6), [hobX + k[0] * hobW * 0.24, ch + 0.015, -0.02 + k[1] * D * 0.18]); });
    for (var d = 0; d < 4; d++) b.add('root', 'polymer', C('black'), bx(0.035, 0.035, 0.022), [hobX - hobW * 0.36 + d * hobW * 0.24, ch - ct - 0.04, D / 2 + 0.012]); // cooker dials
    b.add('root', 'steel', C('steel'), bx(W, 0.5, 0.015), [0, ch + 0.25, z0 + 0.008]);                 // splash back
    var sh = [1.5, 1.88].filter(function (y) { return y < H - 0.04; }), sd = 0.3;                      // upper shelves
    sh.forEach(function (y) { b.add('root', 'paint', C('galley'), bx(W, 0.025, sd), [0, y, z0 + sd / 2 + 0.01]); });
    [-1, 1].forEach(function (s) { b.add('root', 'paint', C('galley'), bx(0.025, H - 1.42, sd), [s * (W / 2 - 0.0125), 1.42 + (H - 1.42) / 2, z0 + sd / 2 + 0.01]); }); // shelf ends
    b.add('root', 'paint', C('galley'), bx(W, 0.03, sd + 0.02), [0, H - 0.015, z0 + sd / 2 + 0.01]);  // top board
    var mwX = -W / 2 + 0.32;                                                                          // microwave on the worktop
    b.add('root', 'paint', C('mug'), bx(0.5, 0.29, 0.36), [mwX, ch + 0.145, -0.06]);
    b.add('root', 'polymer', C('glass'), bx(0.3, 0.19, 0.006), [mwX - 0.05, ch + 0.15, 0.123], null, { noWear: true }); // dark window
    b.add('root', 'polymer', C('black'), bx(0.1, 0.22, 0.008), [mwX + 0.18, ch + 0.15, 0.123], null, { noWear: true }); // control strip
    var wl = -W / 2 + 0.6, wr = hobX - hobW / 2 - 0.03, out = [{ x: (wl + wr) / 2, y: ch, z: 0.02, w: wr - wl, d: D - 0.1, only: ['mug', 'cups', 'bottle', 'tins', 'foodPack', 'sheets', 'radio'] }];
    sh.forEach(function (y, k) { var top = k + 1 < sh.length ? sh[k + 1] - 0.03 : H - 0.03; out.push({ x: 0, y: y + 0.0125, z: z0 + sd / 2 + 0.01, w: W - 0.06, d: sd - 0.04, h: top - y - 0.02, only: ['tins', 'mug', 'cups', 'bottle', 'foodPack', 'books', 'binders'] }); });
    return { surfaces: out, lootTops: [{ x: out[0].x, y: ch, z: out[0].z, w: out[0].w, d: out[0].d }] }; // R820 (2026-11-19): Counter loot on the worktop between the microwave and the hob, not the shelves
  }, { name: 'A6 Galley wall unit', note: 'Ref 6: grey-green base cabinets with bar pulls under a steel worktop, a black hob with four rings and four cooker dials, a steel splash back, two open upper shelves under a top board, a microwave with a dark window on the worktop. Contents fills the worktop and the shelves (cups, tins, bottles, books).' });

  // ---------- A19 Tall cabinet ----------
  PropLook.define('tallCabinet', function (b, W, H, D) {
    var plinth = 0.07, z0 = D / 2;
    b.add('root', 'steel', C('dark'), bx(W - 0.04, plinth, D - 0.04), [0, plinth / 2, 0]);
    b.add('root', 'paint', C('cabinetTall'), bx(W, H - plinth - 0.04, D - 0.02, 0.01), [0, plinth + (H - plinth - 0.04) / 2, -0.01]);
    b.add('root', 'paint', C('cabinetTall'), bx(W + 0.02, 0.04, D + 0.01, 0.008), [0, H - 0.02, 0]);    // top lip
    var dw = W / 2 - 0.015, dh = H - plinth - 0.1;
    [-1, 1].forEach(function (s) {
      var x = s * (dw / 2 + 0.005);
      b.add('root', 'paint', C('cabinetTall'), bx(dw, dh, 0.02, 0.006), [x, plinth + 0.03 + dh / 2, z0 - 0.005]);  // doors
      b.add('root', 'steel', C('steel'), bx(0.018, 0.22, 0.02, 0.004), [s * 0.04, plinth + dh * 0.55, z0 + 0.012]); // handles by the meeting edge
      for (var k = 0; k < 4; k++) b.add('root', 'polymer', C('black'), bx(dw * 0.55, 0.01, 0.004), [x, plinth + 0.12 + k * 0.03, z0 + 0.006], null, { noWear: true }); // vents
    });
    b.add('root', 'steel', C('steel'), bx(0.1, 0.05, 0.004), [W * 0.25, plinth + dh * 0.85, z0 + 0.006]); // label holder
    b.add('root', 'paint', C('paper'), bx(0.085, 0.035, 0.002), [W * 0.25, plinth + dh * 0.85, z0 + 0.009], null, { noWear: true });
  }, { name: 'A19 Tall cabinet', note: 'Not lootable (the Crew locker is). A grey steel double-door wardrobe on a dark plinth: two flat doors with handles at the meeting edge, vent slits low on each door, a label card at the top right.' });

  // ---------- Wall pieces: back at -D/2, bottom at y 0 ----------
  PropLook.define('extinguisher', function (b, W, H, D) {
    var z0 = -D / 2, r = 0.07, zc = z0 + 0.012 + r;
    b.add('root', 'steel', C('camDark'), bx(0.1, 0.24, 0.012), [0, 0.3, z0 + 0.006]);                   // bracket plate
    b.add('root', 'steel', C('camDark'), bx(0.16, 0.03, 0.03), [0, 0.32, zc - 0.03]);                  // strap
    b.add('root', 'paint', C('extinguisher'), cylY(r, 0.42, 8), [0, 0.23, zc]);                        // body
    b.add('root', 'paint', C('extinguisher'), cylY(r * 0.75, 0.04, 6), [0, 0.46, zc]);                 // shoulder
    b.add('root', 'steel', C('steel'), bx(0.035, 0.05, 0.035), [0, 0.5, zc]);                          // valve head
    b.add('root', 'steel', C('steel'), bx(0.11, 0.014, 0.025), [0.02, 0.535, zc], [0, 0, -0.18]);      // lever
    b.add('root', 'polymer', C('black'), cylY(0.011, 0.3, 4), [r + 0.012, 0.34, zc]);                  // hose
    b.add('root', 'polymer', C('black'), bx(0.03, 0.05, 0.03), [r + 0.012, 0.17, zc]);                 // nozzle
    b.add('root', 'paint', C('paper'), bx(0.08, 0.1, 0.003), [0, 0.24, zc + r + 0.001], null, { noWear: true }); // label
    return { noShadow: true };
  }, { name: 'B1 Fire extinguisher', note: 'A red extinguisher in a dark bracket on the wall: valve head and lever, a black hose down its side, a pale instruction label.' });
  PropLook.define('firstAidBox', function (b, W, H, D) {
    var z0 = -D / 2, d = D - 0.01;
    b.add('root', 'paint', C('firstAid'), bx(W, H, d, 0.012), [0, H / 2, z0 + d / 2]);
    b.add('root', 'steel', C('camDark'), bx(W + 0.004, 0.008, d + 0.004), [0, H * 0.82, z0 + d / 2], null, { noWear: true }); // lid seam
    b.add('root', 'paint', C('cross'), bx(W * 0.3, W * 0.09, 0.004), [0, H * 0.45, z0 + d + 0.002], null, { noWear: true }); // white cross
    b.add('root', 'paint', C('cross'), bx(W * 0.09, W * 0.3, 0.004), [0, H * 0.45, z0 + d + 0.002], null, { noWear: true });
    b.add('root', 'steel', C('steel'), bx(0.05, 0.03, 0.02), [W * 0.35, H * 0.82, z0 + d + 0.008]);    // latch
    return { noShadow: true };
  }, { name: 'B2 First aid box', note: 'Dressing only (the lootable one is the First aid box container): a green box with a white cross on the front, a lid seam and a latch.' });
  PropLook.define('wallPhone', function (b, W, H, D) {
    var z0 = -D / 2;
    b.add('root', 'steel', C('camDark'), bx(W, H, 0.012), [0, H / 2, z0 + 0.006]);                     // wall plate
    b.add('root', 'plastic', C('phone'), bx(W * 0.8, H * 0.8, 0.05), [0, H * 0.45, z0 + 0.037]); // body
    b.add('root', 'polymer', C('black'), bx(W * 0.45, H * 0.32, 0.004), [W * 0.1, H * 0.35, z0 + 0.064], null, { noWear: true }); // keypad
    b.add('root', 'plastic', C('phone'), bx(0.05, H * 0.85, 0.045, 0.01), [-W * 0.3, H * 0.47, z0 + 0.085]); // handset
    b.add('root', 'plastic', C('phone'), bx(0.06, 0.05, 0.05), [-W * 0.3, H * 0.86, z0 + 0.095]);
    b.add('root', 'plastic', C('phone'), bx(0.06, 0.05, 0.05), [-W * 0.3, H * 0.08, z0 + 0.095]);
    for (var i = 0; i < 4; i++) b.add('root', 'polymer', C('black'), bx(0.03, 0.012, 0.012), [-W * 0.3 + (i % 2 ? 0.01 : -0.01), -0.02 - i * 0.025, z0 + 0.07]); // coiled cord
    return { noShadow: true };
  }, { name: 'B3 Wall phone', note: 'An intercom phone on a dark wall plate: a pale polymer body with a black keypad, the handset in its cradle, a coiled cord hanging below.' });

  // Boards (B4): the design is picked per piece in BluuPrints (R690)
  function boardTex(kind) {
    return K.canvasTex('board-' + kind, 128, 96, function (x, w, h) {
      var white = kind === 'white' || kind === 'drawn';
      x.fillStyle = white ? '#dedcd2' : '#5a6266'; x.fillRect(0, 0, w, h);
      var r = K.seeded(kind.length * 97 + 5);
      if (white) { x.fillStyle = 'rgba(80,90,100,0.12)'; for (var i = 0; i < 6; i++) x.fillRect(r() * w, r() * h, 20 + r() * 40, 2 + r() * 4); } // ghost smears
      else { x.fillStyle = 'rgba(0,0,0,0.25)'; for (i = 0; i < 300; i++) x.fillRect(r() * w, r() * h, 1, 1); }           // felt
      if (kind === 'drawn') { // diagrams: boxes, arrows and scribble lines (no words)
        x.strokeStyle = '#2a4a8a'; x.lineWidth = 2;
        [[12, 14, 28, 16], [60, 12, 30, 18], [36, 52, 34, 16], [92, 54, 24, 18]].forEach(function (q) { x.strokeRect(q[0], q[1], q[2], q[3]); });
        x.beginPath(); x.moveTo(40, 22); x.lineTo(60, 21); x.moveTo(75, 30); x.lineTo(56, 52); x.moveTo(70, 60); x.lineTo(92, 62); x.stroke();
        x.strokeStyle = '#8a2a22'; x.beginPath(); x.arc(100, 24, 10, 0, 6.3); x.stroke();
        x.strokeStyle = '#2a2a2a'; x.lineWidth = 1;
        for (var k = 0; k < 7; k++) { x.beginPath(); var y = 76 + k * 2.6, x0 = 10 + r() * 6; x.moveTo(x0, y); for (var j = 0; j < 10; j++) x.lineTo(x0 + j * (4 + r() * 4), y + (r() - 0.5) * 2); x.stroke(); }
      }
    });
  }
  PropLook.define('board', function (b, W, H, D, def) {
    var z0 = -D / 2, kind = def.board || 'white', fr = 0.03, pin = kind === 'pin' || kind === 'pinned';
    b.add('root', 'paint', pin ? C('boardFelt') : C('boardWhite'), bx(W - 0.02, H - 0.02, 0.012), [0, H / 2, z0 + 0.008], null, { noWear: true });
    b.add('root', 'steel', C('boardFrame'), bx(W, fr, 0.03), [0, H - fr / 2, z0 + 0.015]);
    b.add('root', 'steel', C('boardFrame'), bx(W, fr, 0.03), [0, fr / 2, z0 + 0.015]);
    b.add('root', 'steel', C('boardFrame'), bx(fr, H - 2 * fr, 0.03), [-W / 2 + fr / 2, H / 2, z0 + 0.015]);
    b.add('root', 'steel', C('boardFrame'), bx(fr, H - 2 * fr, 0.03), [W / 2 - fr / 2, H / 2, z0 + 0.015]);
    if (!pin) b.add('root', 'steel', C('boardFrame'), bx(W * 0.4, 0.02, 0.05), [W * 0.2, 0.01, z0 + 0.04]); // marker tray
    if (kind === 'pinned') {
      var r = seedOf(def, 'pin');
      for (var i = 0; i < 9; i++) {
        var px = (r() - 0.5) * (W - 0.3), py = 0.15 + r() * (H - 0.35), turn = (r() - 0.5) * 0.25;
        b.add('root', 'paint', i % 3 ? C('paper') : C('paperB'), bx(0.21, 0.28, 0.002), [px, py, z0 + 0.016 + i * 0.0006], [0, 0, turn], { noWear: true });
        b.add('root', 'paint', C('extinguisher'), bx(0.012, 0.012, 0.008), [px, py + 0.12, z0 + 0.02 + i * 0.0006], null, { noWear: true });
      }
    }
    return { noShadow: true, after: function (model) { if (kind !== 'pinned') K.face(model, boardTex(kind), null, W - 2 * fr, H - 2 * fr, [0, H / 2, z0 + 0.0145], null, true); } };
  }, { name: 'B4 Board', note: 'A board on the wall in a steel frame. Design picked per piece in BluuPrints (R690): whiteboard wiped (ghost smears, a marker tray), whiteboard with diagrams (boxes, arrows, scribble lines, no words), pin board bare (grey felt), pin board covered in sheets.' });

  function noteTex(v) {
    return K.canvasTex('note' + v, 32, 44, function (x, w, h) {
      var r = K.seeded(v * 131 + 11); x.fillStyle = '#d0cab8'; x.fillRect(0, 0, w, h); x.fillStyle = '#3a3a3a';
      if (v === 2) { x.strokeStyle = '#2a4a8a'; x.strokeRect(6, 6, 12, 8); x.strokeRect(14, 24, 12, 8); x.beginPath(); x.moveTo(12, 14); x.lineTo(20, 24); x.stroke(); return; }
      for (var y = 4; y < h - 4; y += 3) { var len = 8 + Math.floor(r() * 18); for (var i = 3; i < 3 + len; i++) if (r() > 0.35) x.fillRect(i, y, 1, 1); }
      if (v === 1) { x.fillStyle = '#8a2a22'; x.fillRect(4, 4, 10, 2); }
    });
  }
  PropLook.define('notes', function (b, W, H, D, def) {
    var z0 = -D / 2, r = seedOf(def, 'notes'), n = 6 + Math.floor(r() * 4), sheets = [];
    for (var i = 0; i < n; i++) {
      var sw = 0.16 + r() * 0.06, sh = sw * 1.38, px = (r() - 0.5) * (W - sw), py = sh / 2 + r() * (H - sh), turn = (r() - 0.5) * 0.3;
      b.add('root', 'paint', i % 3 === 1 ? C('paperB') : C('paper'), bx(sw, sh, 0.002), [px, py, z0 + 0.002 + i * 0.0008], [0, 0, turn], { noWear: true });
      if (i % 3 === 0) b.add('root', 'polymer', C('tape'), bx(0.04, 0.015, 0.001), [px, py + sh / 2 - 0.01, z0 + 0.004 + i * 0.0008], [0, 0, turn + 0.4], { noWear: true });
      sheets.push([sw, sh, px, py, turn, i]);
    }
    return { noShadow: true, after: function (model) {
      sheets.forEach(function (q) { if (q[5] % 2) return; K.face(model, noteTex(q[5] % 3), null, q[0] * 0.9, q[1] * 0.9, [q[2], q[3], z0 + 0.0045 + q[5] * 0.0008], [0, 0, q[4]], true); });
    } };
  }, { name: 'B5 Notes and diagrams', note: 'Ref 12: six to ten sheets taped to the wall, overlapping and a little crooked, some with lines of writing, one with a red heading, one with a box diagram. Each cluster is laid out from its id (the same every load).' });

  function wallCabinetBody(b, W, H, D) {
    var z0 = -D / 2;
    b.add('root', 'paint', C('cabinetTall'), bx(W, H, D - 0.02, 0.008), [0, H / 2, z0 + (D - 0.02) / 2]);
    b.add('root', 'paint', C('cabinetTall'), bx(W + 0.02, 0.025, D, 0.006), [0, 0.0125, z0 + D / 2]);  // bottom lip
  }
  PropLook.define('wallCabinet', function (b, W, H, D) {
    wallCabinetBody(b, W, H, D);
    var zf = D / 2 - 0.02, dw = W / 2 - 0.012;
    [-1, 1].forEach(function (s) {
      b.add('root', 'paint', C('cabinetTall'), bx(dw, H - 0.05, 0.018), [s * (dw / 2 + 0.004), H / 2 + 0.01, zf + 0.009]);
      b.add('root', 'steel', C('steel'), bx(0.016, 0.1, 0.018), [s * 0.035, H * 0.4, zf + 0.026]);
    });
    return { noShadow: true };
  }, { name: 'B6 Upper wall cabinet', note: 'Dressing only (the lootable one is the Wall cabinet container): a grey steel cabinet on the wall, two doors with short handles, a bottom lip.' });

  // B9 (2026-11-18, Laurent: the round wall clock did not fit the sci-fi theme): a wall chronometer, a slim gunmetal panel with a
  // seven-segment readout stopped at a time of its own (from its id), a row of dead status ticks under it. Still type 'clock'.
  var SEG = { 0: 'abcdef', 1: 'bc', 2: 'abdeg', 3: 'abcdg', 4: 'bcfg', 5: 'acdfg', 6: 'acdefg', 7: 'abc', 8: 'abcdefg', 9: 'abcdfg' };
  function digit(x, n, ox, oy, w, h, t) { // seven segments, lit ones bright, the rest a faint ghost (as on a real readout)
    var on = SEG[n], R = { a: [ox + t, oy, w - 2 * t, t], b: [ox + w - t, oy + t, t, h / 2 - 1.5 * t], c: [ox + w - t, oy + h / 2 + t / 2, t, h / 2 - 1.5 * t],
      d: [ox + t, oy + h - t, w - 2 * t, t], e: [ox, oy + h / 2 + t / 2, t, h / 2 - 1.5 * t], f: [ox, oy + t, t, h / 2 - 1.5 * t], g: [ox + t, oy + h / 2 - t / 2, w - 2 * t, t] };
    'abcdefg'.split('').forEach(function (k) { x.fillStyle = on.indexOf(k) >= 0 ? '#ffb43a' : 'rgba(255,180,58,0.08)'; var q = R[k]; x.fillRect(q[0], q[1], q[2], q[3]); });
  }
  function chronoTex(hh, mm) {
    return K.canvasTex('chrono' + hh + ':' + mm, 128, 48, function (x, w, h) {
      x.fillStyle = '#060a0a'; x.fillRect(0, 0, w, h);
      var d = [Math.floor(hh / 10), hh % 10, Math.floor(mm / 10), mm % 10], dw = 18, dh = 30, oy = 5;
      d.forEach(function (n, i) { digit(x, n, 14 + i * 24 + (i > 1 ? 10 : 0), oy, dw, dh, 3); });
      x.fillStyle = '#ffb43a'; x.fillRect(63, oy + 8, 3, 3); x.fillRect(63, oy + 19, 3, 3);                        // colon
      for (var i = 0; i < 12; i++) { x.fillStyle = i < 3 ? 'rgba(57,216,255,0.55)' : 'rgba(57,216,255,0.12)'; x.fillRect(14 + i * 8.5, 40, 6, 3); } // status ticks
    });
  }
  PropLook.define('clock', function (b, W, H, D, def) {
    var z0 = -D / 2, pw = W, ph = Math.min(H, W * 0.4), cy = H / 2, sr = seedOf(def, 'time'), hh = Math.floor(sr() * 24), mm = Math.floor(sr() * 60); // stopped at a time of its own
    b.add('root', 'steel', C('sciTrim'), bx(pw, ph, 0.03, 0.006), [0, cy, z0 + 0.015]);                          // housing
    b.add('root', 'polymer', C('black'), bx(pw - 0.03, ph - 0.03, 0.004), [0, cy, z0 + 0.031], null, { noWear: true }); // recessed face
    b.add('root', 'paint', C('accent'), bx(pw * 0.3, 0.005, 0.004), [-pw * 0.25, cy - ph / 2 + 0.005, z0 + 0.031], null, { noWear: true }); // light line on the lower lip
    return { noShadow: true, after: function (model) { K.face(model, chronoTex(hh, mm), C('chronoGlow'), pw - 0.04, (pw - 0.04) * 48 / 128, [0, cy, z0 + 0.0335]); } };
  }, { name: 'B9 Wall chronometer', note: 'Replaces the round wall clock (2026-11-18, Laurent: did not fit the sci-fi theme). A slim gunmetal panel with an amber seven-segment readout stopped at a time of its own (from its id), the unlit segments a faint ghost, a row of status ticks under it, a cyan light line on the lower lip. The readout glows faintly.' });

  // 2026-11-22: Laurent's Asclepius logo (assets/logos/asclepius-black.png) cut to a 160-pixel grid (sketches/logos/png-grid.py),
  // L = ink. A sign design with logo: 'asclepius' paints it in black on a pale plate, its canvas sized to the plate (W x H m).
  var LOGOS = { asclepius: [
    '.................LLLLL..........................................................................................................................................',
    '................LLLLLL..........................................................................................................................................',
    '...............LLLLLLL..........................................................................................................................................',
    '..............LLLLLLLL..........................................................................................................................................',
    '.............LLLLLLLLL....LLLLLLLLLLLL.......LLLLLLLLLLLLLLL..LLLL...............LLLLLLLLLLLLLLLL.LLLLLLLLLLLLLLL....LLLLL.LLLL.........LLLLL....LLLLLLLLLLLL...',
    '.............LLLLLLLLL...LLLLLLLLLLLLLLL....LLLLLLLLLLLLLLLL.LLLLL...............LLLLLLLLLLLLLLLL.LLLLLLLLLLLLLLLLL..LLLLL.LLLLL........LLLLL..LLLLLLLLLLLLLLLL.',
    '............LLLLLLLLLL..LLLLLLLLLLLLLLLLL..LLLLLLLLLLLLLLLLL.LLLLL...............LLLLLLLLLLLLLLLL.LLLLLLLLLLLLLLLLL..LLLLL.LLLLL........LLLLL..LLLLLLLLLLLLLLLL.',
    '...........LLLLLLLLLLL.LLLLLLLLLLLLLLLLLL.LLLLLLLLLLLLLLLLLL.LLLLL...............LLLLLLLLLLLLLLLL.LLLLLLLLLLLLLLLLLL.LLLLL.LLLLL........LLLLL.LLLLLLLLLLLLLLLLLL',
    '..........LLLLLL.LLLLL.LLLLLLLLLLLLLLLLLL.LLLLLLLLLLLLLLLLLL.LLLLL...............LLLLLLLLLLLLLLLL.LLLLLLLLLLLLLLLLLL.LLLLL.LLLLL........LLLLL.LLLLLLLLLLLLLLLLLL',
    '.........LLLLLLL.LLLLL.LLLLL.........LLLL.LLLLL..............LLLLL...............LLLL.............LLLLL........LLLLL.LLLLL.LLLLL........LLLLL.LLLLL.........LLLL',
    '........LLLLLLL..LLLLL.LLLLL..............LLLLL..............LLLLL...............LLLLL............LLLLL........LLLLL.LLLLL.LLLLL........LLLLL.LLLLL.............',
    '........LLLLLL...LLLLL.LLLLLLLLLLLLLLLL...LLLLL..............LLLLL...............LLLLLLLLLLLLL....LLLLL........LLLLL.LLLLL.LLLLL........LLLLL.LLLLLLLLLLLLLLLL..',
    '.......LLLLLLLLLLLLLLL.LLLLLLLLLLLLLLLLL..LLLLL..............LLLLL...............LLLLLLLLLLLLL....LLLLLLLLLLLLLLLLLL.LLLLL.LLLLL........LLLLL.LLLLLLLLLLLLLLLLL.',
    '......LLLLLLLLLLLLLLLL..LLLLLLLLLLLLLLLLL.LLLLL..............LLLLL...............LLLLLLLLLLLLL....LLLLLLLLLLLLLLLLLL.LLLLL.LLLLL........LLLLL..LLLLLLLLLLLLLLLLL',
    '.....LLLLLLLLLLLLLLLLL...LLLLLLLLLLLLLLLL.LLLLL..............LLLLL...............LLLLLLLLLLLLL....LLLLLLLLLLLLLLLLLL.LLLLL.LLLLL........LLLLL...LLLLLLLLLLLLLLLL',
    '....LLLLLLLLLLLLLLLLLL.....LLLLLLLLLLLLLL.LLLLL..............LLLLL...............LLLLLLLLLLLLL....LLLLLLLLLLLLLLLLL..LLLLL.LLLLL........LLLLL.....LLLLLLLLLLLLLL',
    '...LLLLLLLLLLLLLLLLLLL..............LLLLL.LLLLL..............LLLLL...............LLLL.............LLLLLLLLLLLLLLL....LLLLL.LLLLL........LLLLL..............LLLLL',
    '...LLLLLL........LLLLL.LLLLLLLLLLLLLLLLLL.LLLLLLLLLLLLLLLLLL.LLLLLLLLLLLLLLLLLL..LLLLLLLLLLLLLLLL.LLLLL..............LLLLL.LLLLLLLLLLLLLLLLLL.LLLLLLLLLLLLLLLLLL',
    '..LLLLLL.........LLLLL.LLLLLLLLLLLLLLLLLL.LLLLLLLLLLLLLLLLLL.LLLLLLLLLLLLLLLLLLL.LLLLLLLLLLLLLLLL.LLLLL..............LLLLL.LLLLLLLLLLLLLLLLLL.LLLLLLLLLLLLLLLLLL',
    '.LLLLLL..........LLLLL.LLLLLLLLLLLLLLLLLL..LLLLLLLLLLLLLLLLL.LLLLLLLLLLLLLLLLLLL.LLLLLLLLLLLLLLLL.LLLLL..............LLLLL.LLLLLLLLLLLLLLLLLL.LLLLLLLLLLLLLLLLLL',
    'LLLLLL...........LLLLL..LLLLLLLLLLLLLLLL...LLLLLLLLLLLLLLLLL.LLLLLLLLLLLLLLLLLLL.LLLLLLLLLLLLLLLL.LLLLL..............LLLLL..LLLLLLLLLLLLLLLL...LLLLLLLLLLLLLLLL.',
    'LLLLL............LLLLL...LLLLLLLLLLLLLL......LLLLLLLLLLLLLLL.LLLLLLLLLLLLLLLLLLL.LLLLLLLLLLLLLLLL.LLLLL..............LLLLL...LLLLLLLLLLLLLL.....LLLLLLLLLLLLLL..'
  ] };
  // 2026-11-29 (Laurent: Asclepius renamed Lazarus): a placeholder text logo, the words in a plain font, until his new logo file arrives
  var LOGO_TEXT = { lazarus: 'LAZARUS' };
  function textLogoTex(S, W, H) {
    var T = LOGO_TEXT[S.logo], P = O().logoPlate || {}, cw = 512, ch = Math.max(32, Math.round(cw * H / W));
    return K.canvasTex('sign-' + S.id + '-text-' + ch, cw, ch, function (x, w, h) {
      x.fillStyle = P.plate || '#d6d4cc'; x.fillRect(0, 0, w, h);
      x.fillStyle = P.ink || '#141414'; x.textAlign = 'center'; x.textBaseline = 'middle';
      var fs = 100; x.font = 'bold ' + fs + 'px Arial, Helvetica, sans-serif';
      fs = Math.min(h * 0.62, fs * (w * 0.84) / (x.measureText(T).width || 1));
      x.font = 'bold ' + fs.toFixed(1) + 'px Arial, Helvetica, sans-serif'; x.fillText(T, w / 2, h / 2);
    });
  }
  function logoTex(S, W, H) {
    if (LOGO_TEXT[S.logo]) return textLogoTex(S, W, H);
    var G = LOGOS[S.logo], gw = G[0].length, cw = gw + 20, ch = Math.max(G.length + 4, Math.round(cw * H / W)), P = O().logoPlate || {};
    return K.canvasTex('sign-' + S.id + '-' + ch, cw, ch, function (x, w, h) {
      var r = seedOf({ id: S.id }, 'logo'), ox = Math.floor((w - gw) / 2), oy = Math.floor((h - G.length) / 2);
      x.fillStyle = P.plate || '#d6d4cc'; x.fillRect(0, 0, w, h);
      x.fillStyle = P.ink || '#141414';
      for (var y = 0; y < G.length; y++) for (var i = 0; i < gw; i++) if (G[y][i] === 'L' && r() > 0.012) x.fillRect(ox + i, oy + y, 1, 1); // a few worn pixels
    });
  }
  function signTex(id, W, H, text) { // 2026-11-23: text = the piece's own words (def.text, e.g. a room number); empty = the design's placeholder
    var S = (O().signs || []).filter(function (q) { return q.id === id; })[0] || (O().signs || [{ id: 'name', text: 'ROOM NAME' }])[0];
    if (S.logo && (LOGOS[S.logo] || LOGO_TEXT[S.logo])) return logoTex(S, W, H);
    var T = text != null && String(text) !== '' ? String(text) : S.text, big = T !== S.text && T.length <= 5; // a short own text (a room number) is set larger
    return K.canvasTex('sign-' + S.id + (T !== S.text ? '-' + T : ''), 128, 48, function (x, w, h) {
      var hazard = S.id === 'hazard', notice = S.id === 'notice';
      x.fillStyle = hazard ? '#d8b024' : notice ? '#2a5a8a' : '#2a2f31'; x.fillRect(0, 0, w, h);
      x.strokeStyle = hazard ? '#141414' : '#d8d4c4'; x.lineWidth = 2; x.strokeRect(3, 3, w - 6, h - 6);
      x.fillStyle = hazard ? '#141414' : '#d8d4c4'; x.font = 'bold ' + (big ? 30 : 14) + 'px Verdana, sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle';
      var tx = w / 2;
      if (S.id === 'left' || S.id === 'right') { var ax = S.id === 'left' ? 20 : w - 20, dir = S.id === 'left' ? -1 : 1; x.beginPath(); x.moveTo(ax + dir * 10, h / 2); x.lineTo(ax - dir * 6, h / 2 - 11); x.lineTo(ax - dir * 6, h / 2 + 11); x.closePath(); x.fill(); tx = w / 2 - dir * 10; }
      if (hazard) { x.beginPath(); x.moveTo(22, 9); x.lineTo(36, 38); x.lineTo(8, 38); x.closePath(); x.fill(); x.fillStyle = '#d8b024'; x.fillText('!', 22, 28); x.fillStyle = '#141414'; tx = w / 2 + 12; }
      if (notice) { x.beginPath(); x.arc(20, h / 2, 10, 0, 7); x.fill(); x.fillStyle = '#2a5a8a'; x.fillText('i', 20, h / 2 + 1); x.fillStyle = '#d8d4c4'; tx = w / 2 + 12; }
      x.fillText(T, tx, h / 2 + 1, w - 50);
    });
  }
  PropLook.define('sign', function (b, W, H, D, def) {
    var z0 = -D / 2;
    b.add('root', 'steel', C('camDark'), bx(W, H, 0.012, 0.003), [0, H / 2, z0 + 0.006]);
    [-1, 1].forEach(function (s) { b.add('root', 'steel', C('steel'), bx(0.012, 0.012, 0.004), [s * (W / 2 - 0.02), H / 2, z0 + 0.014]); }); // screws
    // 2026-11-28 (Laurent: "Make the EXIT plates glow"): a plate whose text is in office.glowText (EXIT) is unlit, so it glows in the dark
    var glow = (O().glowText || []).indexOf(def.text) >= 0, gv = O().glowLevel == null ? 1 : O().glowLevel;
    return { noShadow: true, after: function (model) { K.face(model, signTex(def.sign || 'name', W - 0.06, H - 0.02, def.text), glow ? new THREE.Color(gv, gv, gv) : null, W - 0.06, H - 0.02, [0, H / 2, z0 + 0.0125], null, !glow); } };
  }, { name: 'B12 Sign plate', note: 'A plate on the wall. Design picked per piece in BluuPrints (R690): room name, arrow left, arrow right, hazard, notice, deck number, Lazarus logo (2026-11-22); placeholder text (ROOM NAME, TEXT, DECK 00) until the words exist.' });

  // ---------- Open shelf (2026-11-18, Laurent: "Make shelves not full so I can place free loot inside") ----------
  // Steel posts at the corners (and every ~1.2 m along a long side) holding open boards: no back, no sides, so free loot
  // placed inside its footprint in BluuPrints lies on one of the boards (loot.js, level.shelves from world.js). Numbers in
  // CONFIG.propModels.shelf [CLAUDE]. Returns boards (each board's top, m above the floor) and surfaces (Contents fills them).
  // openShelf(b, W, H, D, pv): the posts and boards on pivot pv (2026-11-20: shared with the fallen shelf below)
  function openShelf(b, W, H, D, pv) {
    var S = CONFIG.propModels.shelf || {}, n = Math.max(2, S.boards || 4), post = S.post || 0.045, th = 0.03, y0 = S.bottom || 0.12;
    var nx = Math.max(1, Math.round(W / (S.span || 1.2))), nz = Math.max(1, Math.round(D / (S.span || 1.2)));
    for (var i = 0; i <= nx; i++) for (var k = 0; k <= nz; k++) {
      if (i > 0 && i < nx && k > 0 && k < nz) continue; // posts round the outside only
      b.add(pv, 'steel', C('frame'), bx(post, H, post), [-W / 2 + post / 2 + i * (W - post) / nx, H / 2, -D / 2 + post / 2 + k * (D - post) / nz]);
    }
    var boards = [], out = [];
    for (var j = 0; j < n; j++) {
      var y = y0 + j * (H - th - y0) / (n - 1);
      b.add(pv, 'steel', C('steel'), bx(W - 0.01, th, D - 0.01), [0, y + th / 2, 0]);                                     // board
      [-1, 1].forEach(function (s) { b.add(pv, 'steel', C('frame'), bx(W, 0.05, 0.015), [0, y + th - 0.025, s * (D / 2 - 0.0075)]); }); // lips along the long faces
      boards.push(y + th);
      var gap = j + 1 < n ? (H - th - y0) / (n - 1) - th : 0.35;
      out.push({ x: 0, y: y + th, z: 0, w: W - 0.08, d: D - 0.08, h: gap - 0.04 });
    }
    return { surfaces: out, boards: boards };
  }
  PropLook.define('shelf', function (b, W, H, D) {
    return openShelf(b, W, H, D, 'root');
  }, { name: 'Open shelf', note: '2026-11-18 (Laurent: shelves not full, so free loot can go inside): steel corner posts and open boards, no back or sides. Free loot placed inside its footprint in BluuPrints lies on one of the lower boards (picked at random each run). Contents, if set, fills the boards.' });

  // ---------- Fallen shelf (2026-11-20, Laurent: "Yes, make it", Claude's proposal) ----------
  // The open shelf tipped forward onto its front and lying flat: built standing on a 'frame' pivot and turned a quarter
  // about x, so its top end points at the front (+z) and its depth is now its height. Footprint W x D x H (default
  // 2.0 x 2.9 x 0.6): the shelf takes the back of it (its own height = D - spill), what fell off it lies on the floor in
  // the front strip (boxes, binders, tins, a bottle, papers; a different spill per id), two boxes are still caught between
  // the boards. Solid: the shelf only; the spill is walked over. Numbers in CONFIG.propModels.shelfFallen [CLAUDE].
  PropLook.define('shelfFallen', function (b, W, H, D, def) {
    var F = CONFIG.propModels.shelfFallen || {}, spill = Math.min(D * 0.4, F.spill == null ? 0.7 : F.spill);
    var sh = Math.max(1.0, D - spill), sd = Math.min(H, 0.8), z0 = -D / 2;
    b.pivot('frame', 'root', [0, sd / 2, z0]);
    var S = openShelf(b, W, sh, sd, 'frame');
    var seed = 7; String((def && def.id) || '').split('').forEach(function (ch) { seed = (seed * 31 + ch.charCodeAt(0)) % 2147483647; });
    var r = K.seeded(seed + 1);
    function rnd(a, c) { return a + (c - a) * r(); }
    // two boxes still between the boards (the boards stand upright now, at z0 + board height)
    var bz = S.boards;
    [0, 1].forEach(function (k) {
      var j = k === 0 ? 0 : Math.max(1, bz.length - 3), za = z0 + bz[j], zb = j + 1 < bz.length ? z0 + bz[j + 1] - 0.03 : z0 + sh;
      var s = Math.min(0.34, zb - za - 0.04, sd - 0.06);
      if (s > 0.12) b.add('root', 'paint', C('cardboard'), bx(s, s * 0.85, s * 0.95, 0.01), [(k ? 1 : -1) * W * rnd(0.12, 0.3), s * 0.425, (za + zb) / 2], [0, rnd(-0.2, 0.2), 0]);
    });
    // the spill in front of the top end
    var fz0 = z0 + sh + 0.06, fz1 = D / 2 - 0.05, n = F.items || 9;
    function spot() { return [rnd(-W / 2 + 0.2, W / 2 - 0.2), rnd(fz0 + 0.1, fz1 - 0.1)]; }
    for (var i = 0; i < n; i++) {
      var p = spot(), yaw = rnd(-PI, PI), kind = i % 5;
      if (kind === 0 || kind === 3) { var s2 = rnd(0.24, 0.4), onSide = r() < 0.4;                           // cardboard box, some on their side
        b.add('root', 'paint', C('cardboard'), bx(s2, s2 * 0.8, s2 * 1.1, 0.01), [p[0], onSide ? s2 * 0.5 : s2 * 0.4, p[1]], [0, yaw, onSide ? PI / 2 : 0]); }
      else if (kind === 1) b.add('root', 'polymer', C(['binderA', 'binderB', 'binderC'][i % 3]), bx(0.06, 0.3, 0.26), [p[0], 0.03, p[1]], [0, yaw, PI / 2]); // binder lying flat
      else if (kind === 2) b.add('root', 'steel', C('tin'), cylX(0.05, 0.12, 6), [p[0], 0.05, p[1]], [0, yaw, 0]); // tin rolled away
      else b.add('root', 'paint', C('paper'), bx(0.21, 0.004, 0.3), [p[0], 0.003, p[1]], [0, yaw, 0], { noWear: true });          // papers
    }
    var bp = spot(); b.add('root', 'polymer', C('bottle'), cylX(0.04, 0.26, 6), [bp[0], 0.04, bp[1]], [0, rnd(-PI, PI), 0]);    // a bottle on its side
    return { solids: [{ x: 0, z: z0 + sh / 2, w: W, d: sh, h: sd }],
      after: function (model) { var f = model.userData.parts && model.userData.parts.frame; if (f) f.rotation.x = PI / 2; } }; // its top end towards +z, lying on its front
  }, { name: 'Shelf, fallen', note: 'The open shelf tipped forward onto its front and lying flat (2026-11-20): steel posts along the floor, its boards standing upright like ribs, two boxes still caught between them; what fell off lies in front of its top end: cardboard boxes (some on their side), binders, tins, a bottle and papers, a different spill each time it is placed. Only the shelf is solid (about 0.6 m high); the spill is walked over.' });
})();
