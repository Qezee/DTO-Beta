// AsclepiusProps (2026-11-22, Laurent: "Let's make the Missing models for the Asclepius map"; asclepius-models-build-plan.md,
// R1160 order, R1328 to R1336 defaults, R1336 order A1, A3, A4, A2). Models for the grey labelled blocks on
// levels/maps/asclepius.json. Three looks each for the R1160 props (R1330 C), one look for the rest. Claude's proposals from
// Laurent's references (levels/asclepius-look.md, sketches/asclepius/refs/): the public floors are the grimy hospital (R1154,
// medical-01), white and teal from medical-05 gone grey with dirt. No wood: steel, polymer, vinyl, fabric, glass.
// A1 (wards and waiting):
//   hospitalBed     A ward bed (medical-05): white boards, teal bands, raised back, half rails, castors
//                   B tube-frame bed: chrome tubes, a foot crank, one rail folded down, an IV pole with a bag
//                   C left behind: the ward bed with a castor gone (it leans), back down, mattress slid, sheet to the floor
//   privacyCurtain  A drawn: a pleated pale-teal curtain on a ceiling rail, a faded red cross
//                   B pulled aside: bunched at one end, a torn strip hanging off the rail (only the bunch is solid)
//                   C folding screen: three dirty fabric panels in steel tube frames on castors, no rail
//   seatRow         A moulded teal polymer seats on one steel beam, armrests between, one back cracked off
//                   B padded oxblood vinyl seats on chrome legs, a split cushion
//                   C steel seats with slotted backs, one seat broken off and lying in front
//   medCabinet      A tall white cabinet: glass upper doors over bottles, three drawers, a dead teal strip (medical-05)
//                   B grey steel supply cabinet with a red cross, one door hanging open on its shelves
//                   C open wire rack of plastic bins, half emptied, one bin tipped on a shelf
// Which look: def.look ('A', 'B', 'C'), else CONFIG.propModels.asclepiusLook[type], else 'A'. Same build rules as bed-look.js
// (origin at the floor, front = +z, sized from the footprint, turned by facing). Colours: CONFIG.propModels.colours (Asclepius
// block) [CLAUDE].
(function () {
  if (typeof PropLook === 'undefined' || !PropLook.define) return;
  var PI = Math.PI, K = PropLook.kit, C = K.C, bx = K.bx, cylY = K.cylY, cylX = K.cylX, cylZ = K.cylZ;
  function seedOf(def) { var s = 0; String((def && def.id) || '').split('').forEach(function (ch) { s = (s * 31 + ch.charCodeAt(0)) % 997; }); return s; }
  function lookOf(def, type) { var P = (CONFIG.propModels && CONFIG.propModels.asclepiusLook) || {}; return String((def && def.look) || P[type] || 'A').toUpperCase().charAt(0); }
  // A footprint wider than long is built along z with the sizes swapped and turned a quarter in after() (as bed-look.js)
  function frame(W, D) { return W > D * 1.05 ? { w: D, len: W, turn: true } : { w: W, len: D, turn: false }; }
  function line(b, col, g, pos, rot) { b.add('root', 'paint', C(col), g, pos, rot, { noWear: true }); }

  // ================= Hospital bed (w across, len along z; head at -z, foot at +z) =================
  function castor(b, x, z) { b.add('root', 'steel', C('dark'), cylX(0.045, 0.035, 5), [x, 0.045, z]); b.add('root', 'steel', C('frame'), bx(0.03, 0.09, 0.03), [x, 0.12, z]); }
  // the ward bed's body (looks A and C): o.lean (castor gone), o.back (backrest angle), o.slide (mattress askew), o.rails ([left up, right up])
  function wardBed(b, w, len, H, seed, o) {
    var deckY = 0.46, side = seed % 2 ? 1 : -1;
    [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(function (q, i) { if (o.missing === i) return; castor(b, q[0] * (w / 2 - 0.1), q[1] * (len / 2 - 0.18)); });
    b.add('root', 'steel', C('frame'), bx(w - 0.16, 0.07, len - 0.3), [0, 0.2, 0]);                                     // base frame
    b.add('root', 'steel', C('steel'), bx(0.08, 0.2, 0.08), [0, 0.32, -len * 0.25]); b.add('root', 'steel', C('steel'), bx(0.08, 0.2, 0.08), [0, 0.32, len * 0.25]); // lift columns
    b.add('root', 'paint', C('medWhite'), bx(w - 0.04, 0.06, len - 0.12), [0, deckY - 0.03, 0]);                         // deck
    [-1, 1].forEach(function (s) { line(b, 'medTeal', bx(0.012, 0.045, len - 0.3), [s * (w / 2 - 0.014), deckY - 0.03, 0]); }); // teal side bands
    b.add('root', 'paint', C('medWhite'), bx(w, 0.52, 0.05), [0, deckY + 0.16, -len / 2 + 0.025]);                // headboard
    line(b, 'medTeal', bx(w * 0.8, 0.06, 0.008), [0, deckY + 0.3, -len / 2 + 0.054]);
    b.add('root', 'paint', C('medWhite'), bx(w, 0.36, 0.05), [0, deckY + 0.08, len / 2 - 0.025]);                 // footboard
    line(b, 'medTeal', bx(w * 0.8, 0.05, 0.008), [0, deckY + 0.16, len / 2 + 0.004]);
    var mt = 0.12, flatL = len * 0.58, backL = len - 0.16 - flatL, hingeZ = len / 2 - 0.08 - flatL, a = o.back;
    var sx = o.slide ? side * 0.08 : 0, sr = o.slide ? side * 0.08 : 0;
    b.add('root', 'cloth', C('medMattress'), bx(w - 0.12, mt, flatL), [sx, deckY + mt / 2, hingeZ + flatL / 2], [0, sr, 0]); // foot part
    b.add('root', 'cloth', C('medMattress'), bx(w - 0.12, mt, backL),                                                        // back part, raised by a
      [sx * 0.6, deckY + mt / 2 + Math.sin(a) * backL / 2, hingeZ - Math.cos(a) * backL / 2], [a, sr * 0.6, 0]);
    b.add('root', 'cloth', C('sheet'), bx(w - 0.08, 0.02, flatL * 0.85), [sx, deckY + mt + 0.01, hingeZ + flatL * 0.55], [0, sr, 0]); // sheet
    var drop = o.sheetDrop || 0.18;
    b.add('root', 'cloth', C('sheet'), bx(0.015, drop, flatL * 0.7), [sx + side * (w / 2 - 0.02), deckY + mt - drop / 2 + 0.01, hingeZ + flatL * 0.55], [0, 0, 0.05 * side]);
    if (o.stain) b.add('root', 'cloth', C('sheetStain'), bx(0.3, 0.004, 0.42), [sx - side * 0.1, deckY + mt + 0.022, hingeZ + flatL * 0.4], [0, 0.4, 0], { noWear: true });
    var py = deckY + mt + Math.sin(a) * backL * 0.75, pz = hingeZ - Math.cos(a) * backL * 0.75;                           // pillow on the back part
    b.add('root', 'cloth', C('pillow'), bx(w * 0.55, 0.1, 0.34, 0.04), [sx * 0.6, py + 0.05, pz], [a, 0.06 * side, 0]);
    [-1, 1].forEach(function (s, i) {                                                                                    // half rails, head half
      var up = o.rails[i], ry = up ? deckY + mt + 0.26 : deckY - 0.02, x = s * (w / 2 + 0.02), z0 = -len / 2 + 0.2, rl = len * 0.42;
      b.add('root', 'steel', C('steelBright'), cylZ(0.016, rl, 4), [x, ry, z0 + rl / 2]);
      b.add('root', 'steel', C('steelBright'), cylZ(0.012, rl, 4), [x, ry - 0.12, z0 + rl / 2]);
      if (up) [0.15, 0.85].forEach(function (f) { b.add('root', 'steel', C('steel'), cylY(0.012, ry - deckY + 0.02, 4), [x, deckY + (ry - deckY) / 2, z0 + rl * f]); });
    });
  }
  var BED = {
    A: function (b, w, len, H, seed) { wardBed(b, w, len, H, seed, { back: 0.55, rails: [true, true] }); },
    B: function (b, w, len, H, seed) {
      var deckY = 0.5, r = 0.02, side = seed % 2 ? 1 : -1;
      [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(function (q) {
        var x = q[0] * (w / 2 - 0.05), z = q[1] * (len / 2 - 0.06);
        b.add('root', 'steel', C('steelBright'), cylY(r, deckY - 0.08, 4), [x, 0.08 + (deckY - 0.08) / 2, z]);          // legs
        b.add('root', 'steel', C('dark'), cylX(0.04, 0.03, 5), [x, 0.04, z]);                                           // castors
      });
      [-1, 1].forEach(function (s) { b.add('root', 'steel', C('steelBright'), cylZ(r, len - 0.06, 4), [s * (w / 2 - 0.05), deckY, 0]); }); // long rails
      [-1, 1].forEach(function (s) { b.add('root', 'steel', C('steelBright'), cylX(r, w - 0.1, 4), [0, deckY, s * (len / 2 - 0.06)]); });
      b.add('root', 'steel', C('steelBright'), cylX(0.014, w - 0.1, 5), [0, 0.18, 0]);                                    // low cross tube
      b.add('root', 'steel', C('frame'), bx(w - 0.12, 0.025, len - 0.14), [0, deckY + 0.02, 0]);                          // spring deck
      [-1, 1].forEach(function (s) {                                                                                       // head and foot hoops
        var z = s * (len / 2 - 0.06), hh = s < 0 ? 0.42 : 0.26;
        [-1, 1].forEach(function (k) { b.add('root', 'steel', C('steelBright'), cylY(r, hh, 4), [k * (w / 2 - 0.05), deckY + hh / 2, z]); });
        b.add('root', 'steel', C('steelBright'), cylX(r, w - 0.1, 4), [0, deckY + hh, z]);
        b.add('root', 'paint', C('medTeal'), bx(w - 0.16, hh * 0.55, 0.02), [0, deckY + hh * 0.55, z]);                   // teal infill panel
      });
      b.add('root', 'steel', C('steel'), cylZ(0.012, 0.16, 5), [side * 0.25, deckY - 0.12, len / 2 + 0.02]);                // foot crank
      b.add('root', 'steel', C('steel'), bx(0.12, 0.018, 0.018), [side * 0.25 + 0.05, deckY - 0.12, len / 2 + 0.1]);
      var mt = 0.1, a = 0.25, backL = len * 0.32, hingeZ = -len / 2 + 0.07 + backL;
      b.add('root', 'cloth', C('medMattress'), bx(w - 0.14, mt, len - 0.14 - backL), [0, deckY + 0.03 + mt / 2, hingeZ + (len - 0.14 - backL) / 2]);
      b.add('root', 'cloth', C('medMattress'), bx(w - 0.14, mt, backL), [0, deckY + 0.03 + mt / 2 + Math.sin(a) * backL / 2, hingeZ - Math.cos(a) * backL / 2], [a, 0, 0]);
      b.add('root', 'cloth', C('sheet'), bx(w - 0.1, 0.02, len * 0.5), [0, deckY + 0.04 + mt, len * 0.14], [0, -0.04 * side, 0]);
      b.add('root', 'cloth', C('sheet'), bx(0.015, 0.32, len * 0.4), [-side * (w / 2 - 0.02), deckY + mt - 0.12, len * 0.14], [0, 0, -0.04 * side]);
      b.add('root', 'cloth', C('pillow'), bx(w * 0.55, 0.09, 0.32, 0.04), [0, deckY + 0.1 + mt + Math.sin(a) * backL * 0.6, -len / 2 + 0.3], [a, 0, 0]);
      var rx = side * (w / 2 + 0.02);                                                                                      // one side rail up, the other folded down
      b.add('root', 'steel', C('steelBright'), cylZ(0.014, len * 0.5, 4), [rx, deckY + 0.34, -len * 0.08]);
      [-0.3, 0.14].forEach(function (z) { b.add('root', 'steel', C('steel'), cylY(0.01, 0.3, 4), [rx, deckY + 0.19, len * z]); });
      b.add('root', 'steel', C('steelBright'), cylZ(0.014, len * 0.5, 4), [-rx, deckY - 0.08, -len * 0.08]);
      var ix = -side * (w / 2 - 0.05), iz = -len / 2 + 0.06, top = 1.95;                                                 // IV pole at the head corner
      b.add('root', 'steel', C('steelBright'), cylY(0.011, top - deckY, 5), [ix, deckY + (top - deckY) / 2, iz]);
      b.add('root', 'steel', C('steelBright'), cylX(0.008, 0.26, 4), [ix, top, iz]);
      b.add('root', 'polymer', C('cabGlass'), bx(0.11, 0.17, 0.035), [ix + 0.1, top - 0.13, iz]);                  // the bag
      b.add('root', 'polymer', C('dark'), cylY(0.003, 0.5, 3), [ix + 0.1, top - 0.47, iz + 0.01]);                         // its line
    },
    C: function (b, w, len, H, seed) { // a foot castor gone: the bed leans down to that corner
      var miss = (seed % 2) ? 3 : 2;
      wardBed(b, w, len, H, seed, { back: 0.05, rails: [seed % 3 === 0, false], slide: true, stain: true, sheetDrop: 0.44, missing: miss });
      return { tilt: [0.022, miss === 3 ? -0.04 : 0.04] };
    }
  };

  // ================= Privacy curtain (W along x, a thin panel; the rail at the top, H) =================
  function railTo(b, W, H, ceil) {
    b.add('root', 'steel', C('steel'), bx(W, 0.03, 0.04), [0, H + 0.015, 0]);                                           // the rail
    var top = ceil && ceil > H + 0.1 ? Math.min(ceil, H + 6) : H + 0.4;                                                  // drop rods to the ceiling
    [-1, 1].forEach(function (s) { b.add('root', 'steel', C('steel'), cylY(0.008, top - H, 4), [s * W * 0.4, H + (top - H) / 2, 0]); });
  }
  // pleats from x0 to x1 (n of them), zigzag `ang`, from y0 to y1; cross: index of the pleat with the cross (-1 = none)
  function pleats(b, x0, x1, n, ang, y0, y1, col, cross) {
    var pw = (x1 - x0) / n, len = pw / Math.cos(ang) + 0.004, h = y1 - y0;
    for (var i = 0; i < n; i++) {
      var r = i % 2 ? ang : -ang, x = x0 + pw * (i + 0.5);
      b.add('root', 'cloth', C(col), bx(len, h, 0.008), [x, y0 + h / 2, 0], [0, r, 0]);
      if (i === cross) {
        var nx = Math.sin(r) * 0.007, nz = Math.cos(r) * 0.007;
        line(b, 'curtainCross', bx(len * 0.22, h * 0.24, 0.004), [x + nx, y0 + h * 0.62, nz], [0, r, 0]);
        line(b, 'curtainCross', bx(len * 0.7, h * 0.07, 0.004), [x + nx, y0 + h * 0.62, nz], [0, r, 0]);
      }
    }
  }
  var CURTAIN = {
    A: function (b, W, H, D, def, seed, ceil) {
      railTo(b, W, H, ceil);
      var n = Math.max(4, Math.round(W / 0.3)); pleats(b, -W / 2 + 0.03, W / 2 - 0.03, n, 0.32, 0.25, H - 0.03, 'privCurtain', Math.floor(n / 2) + (seed % 2 ? 0 : -1));
      for (var i = 0; i < 3; i++) b.add('root', 'steel', C('steelBright'), bx(0.02, 0.03, 0.02), [-W / 2 + 0.1 + i * (W - 0.2) / 2, H - 0.01, 0]); // hooks
    },
    B: function (b, W, H, D, def, seed, ceil) {
      railTo(b, W, H, ceil);
      var s = seed % 2 ? 1 : -1, bw = Math.min(0.55, W * 0.25), bxC = s * (W / 2 - bw / 2 - 0.02);
      pleats(b, bxC - bw / 2, bxC + bw / 2, 8, 1.1, 0.2, H - 0.03, 'privCurtain', -1);                                  // the bunch
      var tw = 0.36, tx = -s * W * 0.12, th = H * 0.62;                                                                   // a torn strip on two hooks
      b.add('root', 'cloth', C('privCurtain'), bx(tw, th, 0.008), [tx, H - 0.03 - th / 2, 0], [0, 0.1 * s, 0.06 * s]);
      b.add('root', 'cloth', C('privCurtain'), bx(tw * 0.45, 0.22, 0.008), [tx + tw * 0.2, H - 0.03 - th - 0.09, 0.01], [0, 0.1 * s, 0.22 * s]); // the ragged end
      for (var i = 0; i < 4; i++) b.add('root', 'steel', C('steelBright'), bx(0.02, 0.03, 0.02), [-W / 2 + 0.15 + i * (W - 0.3) / 3, H - 0.01, 0]); // empty hooks
      return { solids: [{ x: bxC, z: 0, w: bw, d: 0.2, h: H }] };
    },
    C: function (b, W, H, D, def, seed) {
      var p = W / 3 - 0.02, a = 0.35, ph = H - 0.08;
      function panel(cx, cz, rot) {
        var cs = Math.cos(rot), sn = Math.sin(rot);
        function at(lx, y) { return [cx + lx * cs, y, cz - lx * sn]; }
        [-1, 1].forEach(function (k) {
          b.add('root', 'steel', C('steelBright'), cylY(0.014, ph, 4), at(k * p / 2, 0.08 + ph / 2));
          b.add('root', 'steel', C('dark'), cylX(0.03, 0.025, 5), at(k * p / 2, 0.03));                                 // castor
        });
        [0.25, ph + 0.04].forEach(function (y) { b.add('root', 'steel', C('steelBright'), cylX(0.012, p, 4), at(0, y), [0, rot, 0]); });
        b.add('root', 'cloth', C('privCurtainB'), bx(p - 0.03, ph - 0.25, 0.008), at(0, 0.27 + (ph - 0.25) / 2), [0, rot, 0]);
      }
      panel(0, 0, 0);
      [-1, 1].forEach(function (s) { var half = (p + 0.02) / 2; panel(s * (half + half * Math.cos(a)), half * Math.sin(a), -s * a); });
    }
  };

  // ================= Waiting-seat row (W along x, seats face +z) =================
  function beam(b, W, steelCol) {
    b.add('root', 'steel', C(steelCol || 'frame'), bx(W - 0.1, 0.06, 0.08), [0, 0.3, -0.06]);
    [-1, 1].forEach(function (s) {
      var x = s * (W / 2 - 0.35);
      b.add('root', 'steel', C(steelCol || 'frame'), bx(0.06, 0.28, 0.06), [x, 0.15, -0.06]);
      b.add('root', 'steel', C('dark'), bx(0.07, 0.03, 0.56), [x, 0.015, -0.04]);
    });
  }
  var SEATS = {
    A: function (b, W, H, D, def, seed) {
      var n = Math.max(2, Math.round(W / 0.6)), sw = W / n, broke = seed % n;
      beam(b, W);
      for (var i = 0; i < n; i++) {
        var x = -W / 2 + sw * (i + 0.5);
        b.add('root', 'plastic', C('seatShell'), bx(sw - 0.07, 0.04, 0.44), [x, 0.43, 0.02], [-0.06, 0, 0]);             // seat pan
        b.add('root', 'steel', C('frame'), bx(0.05, 0.1, 0.05), [x, 0.37, -0.06]);                                       // its bracket
        if (i !== broke) b.add('root', 'plastic', C('seatShell'), bx(sw - 0.07, 0.44, 0.035), [x, 0.7, -0.22], [-0.16, 0, 0]); // back
        else b.add('root', 'plastic', C('seatShell'), bx((sw - 0.07) * 0.55, 0.2, 0.035), [x - sw * 0.15, 0.56, -0.2], [-0.16, 0, 0.35]); // cracked stub
      }
      for (i = 1; i < n; i++) {
        var ax = -W / 2 + sw * i;
        b.add('root', 'steel', C('frame'), bx(0.035, 0.24, 0.035), [ax, 0.5, -0.02]);
        b.add('root', 'polymer', C('black'), bx(0.05, 0.03, 0.36), [ax, 0.63, 0.04]);
      }
    },
    B: function (b, W, H, D, def, seed) {
      var n = Math.max(2, Math.round(W / 0.6)), sw = W / n, torn = (seed + 2) % n;
      b.add('root', 'steel', C('steelBright'), bx(W - 0.04, 0.04, 0.5), [0, 0.36, 0]);                                    // chrome seat frame
      [-1, 1].forEach(function (s) { [-1, 1].forEach(function (k) { b.add('root', 'steel', C('steelBright'), cylY(0.02, 0.34, 5), [s * (W / 2 - 0.08), 0.17, k * 0.2]); }); });
      b.add('root', 'steel', C('steelBright'), bx(W - 0.04, 0.04, 0.04), [0, 0.86, -0.27]);                               // top back rail
      for (var i = 0; i < n; i++) {
        var x = -W / 2 + sw * (i + 0.5);
        b.add('root', 'glove', C('seatShellB'), bx(sw - 0.04, 0.1, 0.48, 0.03), [x, 0.43, 0.01]);                       // cushion
        b.add('root', 'glove', C('seatShellB'), bx(sw - 0.04, 0.42, 0.08), [x, 0.66, -0.25], [-0.1, 0, 0]);       // back cushion
        if (i === torn) b.add('root', 'cloth', C('medMattress'), bx(sw * 0.4, 0.008, 0.2), [x + 0.05, 0.483, 0.05], [0, 0.5, 0], { noWear: true }); // the split, foam showing
      }
      [-1, 1].forEach(function (s) { b.add('root', 'steel', C('steelBright'), bx(0.04, 0.3, 0.5), [s * (W / 2 - 0.02), 0.55, 0]); }); // end arms
    },
    C: function (b, W, H, D, def, seed) {
      var n = Math.max(2, Math.round(W / 0.6)), sw = W / n, gone = (seed + 1) % n;
      beam(b, W, 'steel');
      for (var i = 0; i < n; i++) {
        var x = -W / 2 + sw * (i + 0.5);
        b.add('root', 'steel', C('frame'), bx(0.05, 0.1, 0.05), [x, 0.37, -0.06]);
        if (i === gone) { // broken off: the seat lies on the floor in front, on its back
          b.add('root', 'paint', C('medGrey'), bx(sw - 0.06, 0.03, 0.44), [x + 0.06, 0.05, 0.36], [0.1, 0.3, 0.12]);
          b.add('root', 'paint', C('medGrey'), bx(sw - 0.06, 0.4, 0.03), [x + 0.1, 0.1, 0.55], [1.35, 0.3, 0.1]);
          continue;
        }
        b.add('root', 'paint', C('medGrey'), bx(sw - 0.06, 0.03, 0.44), [x, 0.43, 0.02], [-0.06, 0, 0]);
        b.add('root', 'paint', C('medGrey'), bx(sw - 0.06, 0.42, 0.03), [x, 0.69, -0.22], [-0.14, 0, 0]);
        [0.6, 0.72, 0.84].forEach(function (y) { line(b, 'dark', bx(sw - 0.18, 0.025, 0.006), [x, y, -0.22 + 0.018 + (y - 0.69) * 0.14], [-0.14, 0, 0]); }); // slots
      }
    }
  };

  // ================= Medical cabinet (W along the wall, D deep, back at -D/2) =================
  function bottles(b, W, D, ys, seed, n) {
    var r = K.seeded(seed + 7);
    ys.forEach(function (y, row) {
      for (var i = 0; i < n; i++) {
        if (r() < 0.35) continue;
        var x = -W / 2 + 0.12 + r() * (W - 0.24), z = -D * 0.15 + r() * D * 0.2;
        if (r() < 0.5) { var hgt = 0.12 + r() * 0.1; b.add('root', r() < 0.5 ? 'glass' : 'plastic', C(r() < 0.5 ? 'bottle' : 'bottleB'), cylY(0.03 + r() * 0.015, hgt, 5), [x, y + hgt / 2, z]); }
        else b.add('root', 'paint', C('pillBox'), bx(0.14 + r() * 0.1, 0.08, 0.1), [x, y + 0.04, z], [0, (r() - 0.5) * 0.4, 0]);
      }
    });
  }
  function carcass(b, W, H, D, col, ys) { // a hollow cabinet: back, sides, top, bottom, shelves at ys
    var t = 0.025, z0 = -D / 2;
    b.add('root', 'steel', C('dark'), bx(W - 0.06, 0.08, D - 0.06), [0, 0.04, -0.02]);                                     // kick plinth
    b.add('root', 'paint', C(col), bx(W - 2 * t, H - 0.08, t), [0, 0.08 + (H - 0.08) / 2, z0 + t / 2]);                   // back
    [-1, 1].forEach(function (s) { b.add('root', 'paint', C(col), bx(t, H - 0.08, D, 0.006), [s * (W / 2 - t / 2), 0.08 + (H - 0.08) / 2, 0]); });
    b.add('root', 'paint', C(col), bx(W, t, D, 0.006), [0, H - t / 2, 0]);
    (ys || []).forEach(function (y) { b.add('root', 'paint', C(col), bx(W - 2 * t, 0.02, D - t - 0.02), [0, y - 0.01, t / 2 - 0.01]); });
  }
  var CABINET = {
    A: function (b, W, H, D, def, seed) {
      var zf = D / 2, split = Math.min(1.0, H * 0.47);
      carcass(b, W, H, D, 'medWhite', [split, split + (H - split) * 0.33, split + (H - split) * 0.64]);
      for (var i = 0; i < 3; i++) {                                                                                        // drawers
        var dh = (split - 0.1) / 3, y = 0.09 + dh * (i + 0.5);
        b.add('root', 'paint', C('medWhite'), bx(W - 0.06, dh - 0.015, 0.02), [0, y, zf - 0.01]);
        b.add('root', 'steel', C('steel'), bx(W * 0.35, 0.02, 0.02), [0, y + dh * 0.2, zf + 0.01]);
      }
      var gh = H - split - 0.04;                                                                                           // glass doors in a thin frame
      b.add('root', 'glass', C('cabGlass'), bx(W - 0.06, gh - 0.04, 0.008), [0, split + gh / 2, zf - 0.01]);
      [split + 0.01, H - 0.04].forEach(function (y) { b.add('root', 'paint', C('medWhite'), bx(W - 0.05, 0.03, 0.025), [0, y, zf - 0.012]); });
      b.add('root', 'paint', C('medWhite'), bx(0.03, gh, 0.025), [0, split + gh / 2, zf - 0.012]);
      line(b, 'medTeal', bx(0.018, H - 0.25, 0.008), [W / 2 - 0.012, 0.1 + (H - 0.25) / 2, zf + 0.004]);                  // the dead teal strip
      bottles(b, W, D, [split + 0.01, split + (H - split) * 0.33, split + (H - split) * 0.64], seed, 3);
    },
    B: function (b, W, H, D, def, seed) {
      var zf = D / 2, ys = [0.45, 0.85, 1.25, 1.65], dw = W / 2 - 0.02, open = 1.9 + (seed % 5) * 0.1;
      carcass(b, W, H, D, 'medGrey', ys.concat([0.1]));
      bottles(b, W, D, ys, seed, 3);
      b.add('root', 'paint', C('medGrey'), bx(dw, H - 0.12, 0.025, 0.006), [-dw / 2 - 0.005, 0.08 + (H - 0.12) / 2, zf - 0.012]); // left door, shut
      line(b, 'redCross', bx(0.22, 0.07, 0.006), [-dw / 2, H * 0.68, zf + 0.004]); line(b, 'redCross', bx(0.07, 0.22, 0.006), [-dw / 2, H * 0.68, zf + 0.004]);
      b.add('root', 'steel', C('steel'), bx(0.02, 0.16, 0.025), [-0.05, H * 0.5, zf + 0.012]);
      [0.12, 0.17].forEach(function (y) { line(b, 'dark', bx(dw * 0.6, 0.012, 0.004), [-dw / 2, y, zf + 0.002]); });          // vents
      b.pivot('door', 'root', [W / 2 - 0.01, 0, zf - 0.012]);                                                             // right door, hanging open
      b.add('door', 'paint', C('medGrey'), bx(dw, H - 0.12, 0.025, 0.006), [-dw / 2, 0.08 + (H - 0.12) / 2, 0]);
      line(b, 'redCross', bx(0.22, 0.07, 0.006), [-dw / 2, H * 0.68, 0.016]);
      return { after: function (model) { var p = model.userData.parts && model.userData.parts.door; if (p) { p.rotation.y = open; p.rotation.z = 0.02; } } };
    },
    C: function (b, W, H, D, def, seed) {
      var p = 0.03, ys = [0.12, 0.5, 0.88, 1.26, 1.64, H - 0.03], r = K.seeded(seed + 3);
      [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(function (q) { b.add('root', 'steel', C('steelBright'), bx(p, H, p), [q[0] * (W / 2 - p / 2), H / 2, q[1] * (D / 2 - p / 2)]); });
      ys.forEach(function (y) { b.add('root', 'steel', C('steel'), bx(W - 0.02, 0.015, D - 0.02), [0, y, 0]); });
      ys.slice(0, 5).forEach(function (y, row) {
        for (var i = 0; i < 2; i++) {
          if (r() < 0.3) continue;                                                                                        // half emptied
          var col = r() < 0.6 ? 'medTeal' : 'medWhite', x = (i ? 1 : -1) * W * 0.23, bw = W * 0.42, bh = 0.2;
          if (row === 2 && i === seed % 2) b.add('root', 'plastic', C(col), bx(bw, bh, D * 0.8), [x, y + 0.11, 0.04], [0.3, 0.1, 0]); // tipped
          else b.add('root', 'plastic', C(col), bx(bw, bh, D * 0.8), [x, y + 0.0075 + bh / 2, 0]);
        }
      });
    }
  };

  function make(set, type, turnable) {
    return function (b, W, H, D, def, ceil) {
      var look = lookOf(def, type), seed = seedOf(def);
      if (!turnable) return (set[look] || set.A)(b, W, H, D, def || {}, seed, ceil) || {};
      var f = frame(W, D), r = (set[look] || set.A)(b, f.w, f.len, H, seed) || {};
      return { after: function (model) { // tilt [x, z]: rolled in the bed's own frame first, then turned
        if (r.tilt) { model.rotation.x = r.tilt[0]; model.rotation.z = r.tilt[1]; model.position.y = 0.03; }
        if (f.turn) model.rotation.y = PI / 2;
      } };
    };
  }
  var NOTE = ' The look comes from def.look, else CONFIG.propModels.asclepiusLook. Asclepius (2026-11-22), three looks to pick from.';
  PropLook.define('hospitalBed', make(BED, 'hospitalBed', true), { name: 'Hospital bed', note: 'A ward bed (R1160, R1328): A white and teal ward bed with a raised back, half rails up and castors (medical-05), B tube-frame bed with a foot crank, one rail folded down and an IV pole, C the ward bed left behind: a castor gone so it leans, back flat, mattress slid, a stained sheet to the floor. Head at the back.' + NOTE });
  PropLook.define('privacyCurtain', make(CURTAIN, 'privacyCurtain'), { name: 'Privacy curtain', note: 'A ward divider (R1160): A a pleated pale-teal curtain drawn along a ceiling rail with a faded red cross, B pulled aside and bunched at one end with a torn strip hanging (only the bunch is solid), C a folding screen of three dirty fabric panels in steel tube frames on castors.' + NOTE });
  PropLook.define('seatRow', make(SEATS, 'seatRow'), { name: 'Waiting-seat row', note: 'Joined seats on one frame (R1160, living-01, medical-01): A teal moulded polymer seats on a steel beam, armrests between, one back cracked off, B oxblood vinyl cushions on a chrome frame, one split, C steel seats with slotted backs, one broken off and lying in front.' + NOTE });
  PropLook.define('medCabinet', make(CABINET, 'medCabinet'), { name: 'Medical cabinet', note: 'A tall cabinet against a wall (R1160, medical-05): A white with glass upper doors over bottles and boxes, three drawers and a dead teal strip, B grey steel supply cabinet with red crosses, one door hanging open on its shelves, C an open wire rack of plastic bins, half emptied, one tipped.' + NOTE });

  // ======================================================================================================================
  // A3 (2026-11-23, Arrivals and lobby; asclepius-models-build-plan.md #8, #9, #11, #12, #16 to #18). Three looks for the R1160
  // props (departure board, door number light box, overgrown planter), one look for the rest (R1330 C). Planters in the Main
  // Lobby are dead (R1333 B); the board says CANCELLED on every line (R1158). Boards and light boxes are wall fixtures: the
  // lit parts glow while the floor's Fusebox is on (PropLook.glowMat, as the surgical lamp). Numbers in CONFIG.propModels.asclepiusA3.
  // ======================================================================================================================
  function A3() { return (CONFIG.propModels && CONFIG.propModels.asclepiusA3) || {}; }
  // A diamond leaf (an octahedron squashed flat), base at the origin, pointing along +z, raised by pitch, turned by yaw
  function leafGeo(len, wid, pitch, yaw) {
    var g = new THREE.OctahedronGeometry(0.5, 0); if (g.index) g = g.toNonIndexed();
    g.scale(wid, 0.035, len); g.translate(0, 0, len / 2); g.rotateX(-pitch); g.rotateY(yaw); return g;
  }
  function leaf(b, col, p, len, wid, pitch, yaw) { b.add('root', 'plastic', C(col), leafGeo(len, wid, pitch, yaw), p, null, { noWear: true }); }
  // a thin box from p0 to p1 (stems, vines)
  function seg(b, kind, col, p0, p1, t) {
    var d = new THREE.Vector3(p1[0] - p0[0], p1[1] - p0[1], p1[2] - p0[2]), L = d.length(); if (L < 1e-4) return;
    var g = bx(t, t, L), q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), d.clone().normalize());
    g.applyQuaternion(q); g.translate((p0[0] + p1[0]) / 2, (p0[1] + p1[1]) / 2, (p0[2] + p1[2]) / 2);
    b.add('root', kind, C(col), g, null, null, { noWear: true });
  }
  // a clump of n leaves rising from p, about `size` m long
  function clump(b, p, n, size, r, cols) {
    for (var i = 0; i < n; i++) {
      var yaw = i / n * PI * 2 + (r() - 0.5) * 0.8, pitch = 0.12 + r() * 0.6, len = size * (0.7 + r() * 0.5);
      leaf(b, cols[i % cols.length], [p[0], p[1], p[2]], len, len * (0.3 + r() * 0.12), pitch, yaw);
    }
  }
  // a vine through the points, a small leaf at every joint after the first
  function vine(b, pts, r, col) {
    for (var i = 1; i < pts.length; i++) {
      seg(b, 'plastic', 'vine', pts[i - 1], pts[i], 0.035);
      leaf(b, col || 'leafB', pts[i], 0.24 + r() * 0.1, 0.12, -0.2 + r() * 0.5, r() * PI * 2);
    }
  }
  // a trough: W x th x D body, a lip round the top, soil inset (x0..x1 limits the length when one end is broken)
  function trough(b, W, D, th, col, soil, kind) {
    var lip = 0.07;
    b.add('root', 'steel', C('dark'), bx(W - 0.12, 0.08, D - 0.12), [0, 0.04, 0]);                                       // recessed foot
    b.add('root', kind || 'polymer', C(col), bx(W - 0.04, th - 0.16, D - 0.04), [0, 0.08 + (th - 0.16) / 2, 0]);           // body (top 8 cm under the rim)
    [-1, 1].forEach(function (s) {
      b.add('root', kind || 'polymer', C(col), bx(W, 0.06, lip), [0, th - 0.03, s * (D / 2 - lip / 2)]);                  // lip, long sides
      b.add('root', kind || 'polymer', C(col), bx(lip, 0.06, D - 2 * lip), [s * (W / 2 - lip / 2), th - 0.03, 0]);       // lip, ends
    });
    b.add('root', 'cloth', C(soil), bx(W - 2 * lip, 0.05, D - 2 * lip), [0, th - 0.065, 0], null, { noWear: true });      // soil, 4 cm under the rim
  }
  var LIVE = ['leafA', 'leafB', 'leafDark'];
  // 2026-11-26 (Laurent): Feral Tomato free loot spots on a live planter's soil (CONFIG.loot.tomatoSpawn): perPlanter spots spread from
  // x0 to x1, depthOffset m off the middle of the depth toward the front (+z, the side the vines hang over; the back of a planter
  // against a wall is out of reach, CONFIG.loot.dropReach), at soil height y. Model space; world.js lists them
  function tomatoSpots(x0, x1, y) {
    var S = (CONFIG.loot && CONFIG.loot.tomatoSpawn) || null; if (!S || !S.perPlanter) return [];
    var out = []; for (var i = 0; i < S.perPlanter; i++) out.push({ x: x0 + (x1 - x0) * (i + 0.5) / S.perPlanter, y: y, z: S.depthOffset });
    return out;
  }
  // a mound of foliage over the soil from x0 to x1 (flattened octahedra, 8 triangles each), so the trough reads full
  function mound(b, x0, x1, y, D, r) {
    var n = Math.max(2, Math.round((x1 - x0) / 0.7));
    for (var i = 0; i < n; i++) {
      var g = new THREE.OctahedronGeometry(0.5, 0); if (g.index) g = g.toNonIndexed();
      var L = (x1 - x0) / n * (1.15 + r() * 0.3); g.scale(L, 0.28 + r() * 0.18, D * (0.75 + r() * 0.2)); g.rotateY((r() - 0.5) * 0.5);
      b.add('root', 'plastic', C(i % 2 ? 'leafDark' : 'leafA'), g, [x0 + (x1 - x0) * (i + 0.5) / n, y + 0.04, (r() - 0.5) * 0.1], null, { noWear: true });
    }
  }

  // ================= Overgrown planter (W along x, D deep, H with the plants; live plants, R1159, hydroponic-02) =================
  var OVERGROWN = {
    A: function (b, W, H, D, def, seed) { // a long polymer trough, a dense mound of leaves, vines over the front rim to the floor
      var r = K.seeded(seed + 11), th = Math.min(0.7, H * 0.58), n = Math.max(3, Math.round(W / 0.85));
      trough(b, W, D, th, 'planterTeal', 'soil');
      if (def.burnt) { deadFoliage(b, -W / 2, W / 2, th, D, r); return; } // 2026-11-26: burnt (planter-fire.js): the dead planter's foliage
      mound(b, -W / 2 + 0.1, W / 2 - 0.1, th - 0.05, D - 0.1, r);
      for (var i = 0; i < n; i++) clump(b, [-W / 2 + W * (i + 0.5) / n + (r() - 0.5) * 0.3, th + 0.02, (r() - 0.5) * D * 0.35], 5, 0.95, r, LIVE);
      for (var v = 0; v < 3; v++) {                                                                                    // over the front rim, down, onto the floor
        var x = -W / 2 + W * (v + 0.5) / 3 + (r() - 0.5) * 0.6, z = D / 2;
        vine(b, [[x, th - 0.02, z - 0.1], [x + 0.08, th + 0.02, z + 0.04], [x + 0.12, th * 0.45, z + 0.06], [x + 0.2, 0.02, z + 0.2 + r() * 0.25]], r);
      }
      return { tomatoSpots: tomatoSpots(-W / 2 + 0.3, W / 2 - 0.3, th - 0.04) };
    },
    B: function (b, W, H, D, def, seed) { // a steel trough on legs under a grow frame and a dead grow light, vines up the frame
      var r = K.seeded(seed + 13), legH = 0.32, th = 0.4, top = 1.85, n = Math.max(3, Math.round(W / 1.0));
      [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(function (q) { b.add('root', 'steel', C('frame'), bx(0.05, legH, 0.05), [q[0] * (W / 2 - 0.1), legH / 2, q[1] * (D / 2 - 0.1)]); });
      b.add('root', 'steel', C('medGrey'), bx(W, th, D - 0.1), [0, legH + th / 2, 0]);                                  // the trough
      [-1, 1].forEach(function (s) { b.add('root', 'steel', C('steel'), bx(W + 0.02, 0.04, 0.05), [0, legH + th, s * (D / 2 - 0.075)]); });
      b.add('root', 'cloth', C('soil'), bx(W - 0.08, 0.03, D - 0.2), [0, legH + th - 0.02, 0], null, { noWear: true });
      [-1, 1].forEach(function (s) {                                                                                     // the frame: two uprights and a top bar
        b.add('root', 'steel', C('steel'), bx(0.05, top - legH - th, 0.05), [s * (W / 2 - 0.05), legH + th + (top - legH - th) / 2, -D / 2 + 0.1]);
      });
      b.add('root', 'steel', C('steel'), bx(W, 0.05, 0.05), [0, top, -D / 2 + 0.1]);
      b.add('root', 'steel', C('dark'), bx(W * 0.8, 0.06, 0.22), [0, top - 0.06, 0], null);                              // the dead grow light
      b.add('root', 'plastic', C('growLamp'), bx(W * 0.78, 0.01, 0.16), [0, top - 0.095, 0], null, { noWear: true });
      [-1, 1].forEach(function (s) { seg(b, 'steel', 'dark', [s * W * 0.3, top - 0.03, 0], [s * W * 0.3, top, -D / 2 + 0.1], 0.012); }); // its hangers
      var soilY = legH + th - 0.01;
      if (def.burnt) { deadFoliage(b, -W / 2 + 0.05, W / 2 - 0.05, legH + th, D - 0.1, r); return; } // 2026-11-26: burnt (planter-fire.js)
      mound(b, -W / 2 + 0.1, W / 2 - 0.1, soilY - 0.03, D - 0.25, r);
      for (var i = 0; i < n; i++) clump(b, [-W / 2 + W * (i + 0.5) / n, soilY + 0.04, (r() - 0.5) * D * 0.3], 4, 0.85, r, LIVE);
      [-1, 1].forEach(function (s) {                                                                                     // vines up the uprights and along the bar
        var x = s * (W / 2 - 0.05), z = -D / 2 + 0.13;
        vine(b, [[x - s * 0.15, soilY, z], [x + 0.03, soilY + 0.4, z], [x - 0.03, soilY + 0.8, z], [x, top - 0.05, z + 0.03], [x - s * 0.7, top + 0.02, z]], r);
      });
      vine(b, [[W * 0.1, soilY, D / 2 - 0.1], [W * 0.12, legH + 0.1, D / 2 + 0.05], [W * 0.2, 0.02, D / 2 + 0.25]], r);  // one down the front
      return { tomatoSpots: tomatoSpots(-W / 2 + 0.3, W / 2 - 0.3, soilY + 0.005) };
    },
    C: function (b, W, H, D, def, seed) { // the trough cracked open at one end: soil spilled on the floor, plants rooted in the spill
      var r = K.seeded(seed + 17), th = Math.min(0.7, H * 0.58), s = seed % 2 ? 1 : -1, keep = W * 0.72, cx = -s * (W - keep) / 2;
      var lip = 0.07;
      b.add('root', 'steel', C('dark'), bx(keep - 0.1, 0.08, D - 0.12), [cx, 0.04, 0]);
      b.add('root', 'polymer', C('planterTeal'), bx(keep - 0.04, th - 0.16, D - 0.04), [cx, 0.08 + (th - 0.16) / 2, 0]);
      [-1, 1].forEach(function (k) { b.add('root', 'polymer', C('planterTeal'), bx(keep, 0.06, lip), [cx, th - 0.03, k * (D / 2 - lip / 2)]); });
      b.add('root', 'polymer', C('planterTeal'), bx(lip, 0.06, D - 2 * lip), [cx - s * (keep / 2 - lip / 2), th - 0.03, 0]); // the whole end
      b.add('root', 'polymer', C('planterTeal'), bx(lip * 1.6, th * 0.55, D * 0.5), [cx + s * keep / 2, th * 0.3, -D * 0.22], [0, 0, s * 0.08]); // a jagged stub at the break
      b.add('root', 'cloth', C('soil'), bx(keep - 2 * lip, 0.05, D - 2 * lip), [cx, th - 0.065, 0], null, { noWear: true });
      var ex = cx + s * keep / 2, gap = W - keep;                                                                          // the broken-off wall on the floor
      b.add('root', 'polymer', C('planterTeal'), bx(gap * 0.7, 0.05, th * 0.8), [ex + s * gap * 0.45, 0.06, D * 0.15], [0.15, s * 0.5, 0.1]);
      [[0.25, 0.9, 0.12], [0.55, 0.7, 0.08], [0.8, 0.5, 0.05]].forEach(function (q) {                                    // the spill, lower and wider out
        b.add('root', 'cloth', C('soil'), bx(gap * 0.45, q[2], D * q[1]), [ex + s * gap * q[0], q[2] / 2, (r() - 0.5) * 0.2], [0, r() * 0.6, 0], { noWear: true });
      });
      var n = Math.max(2, Math.round(keep / 0.9));
      if (def.burnt) { deadFoliage(b, cx - keep / 2, cx + keep / 2, th, D, r); return; } // 2026-11-26: burnt (planter-fire.js); the spill is bare soil
      mound(b, cx - keep / 2 + 0.1, cx + keep / 2 - 0.1, th - 0.05, D - 0.1, r);
      for (var i = 0; i < n; i++) clump(b, [cx - keep / 2 + keep * (i + 0.5) / n, th + 0.02, (r() - 0.5) * D * 0.3], 5, 0.95, r, LIVE);
      clump(b, [ex + s * gap * 0.35, 0.1, 0.05], 5, 0.6, r, LIVE);                                                       // rooted in the spill
      for (var v = 0; v < 3; v++) {                                                                                      // across the floor
        var x0 = ex + s * gap * (0.2 + v * 0.2), z0 = (v - 1) * 0.3;
        vine(b, [[x0, 0.08, z0], [x0 + s * 0.3, 0.02, z0 + 0.25], [x0 + s * 0.45, 0.02, z0 + 0.5 + r() * 0.2]], r);
      }
      vine(b, [[cx, th - 0.02, D / 2 - 0.1], [cx + 0.1, th * 0.5, D / 2 + 0.05], [cx + 0.18, 0.02, D / 2 + 0.3]], r);
      return { tomatoSpots: tomatoSpots(cx - keep / 2 + 0.3, cx + keep / 2 - 0.3, th - 0.04) }; // on the trough's unbroken part
    }
  };

  // ================= Planter, Main Lobby (dead, R1333 B): a low concrete-grey trough of dry stems =================
  function planterDead(b, W, H, D, def, seed) {
    var r = K.seeded(seed + 19), th = Math.max(0.3, H);
    trough(b, W, D, th, 'planterGrey', 'soilDry', 'paint');
    deadFoliage(b, -W / 2, W / 2, th, D, r);
  }
  // The dead planter's foliage over soil from x0 to x1 (y: the rim, stems rise from 5 cm under it; D deep): dry stems leaning
  // every way with a few drooping dead leaves, two collapsed clumps and one leaf fallen on the floor in front. Also a burnt
  // overgrown planter's (2026-11-26, Laurent: "the foliage turns into the same as the dead planters"; planter-fire.js)
  function deadFoliage(b, x0, x1, y, D, r) {
    var w = x1 - x0, cx = (x0 + x1) / 2, n = Math.max(4, Math.round(w * 3.5));
    for (var i = 0; i < n; i++) {                                                                                        // dry stems, leaning every way
      var x = x0 + 0.15 + r() * (w - 0.3), z = (r() - 0.5) * (D - 0.3), hgt = 0.35 + r() * 0.5, lean = 0.15 + r() * 0.35, a = r() * PI * 2;
      var tip = [x + Math.sin(a) * lean, y - 0.05 + hgt, z + Math.cos(a) * lean];
      seg(b, 'cloth', 'stemDry', [x, y - 0.05, z], tip, 0.018);
      if (r() < 0.55) leaf(b, r() < 0.5 ? 'leafDry' : 'stemDry', tip, 0.18 + r() * 0.12, 0.06, -0.9 - r() * 0.5, r() * PI * 2); // a drooping dead leaf
    }
    for (var k = 0; k < 2; k++) { var lx = x0 + 0.3 + r() * (w - 0.6); leaf(b, 'leafDry', [lx, y - 0.04, (r() - 0.5) * D * 0.4], 0.35, 0.1, -0.05, r() * PI * 2); } // a collapsed clump
    leaf(b, 'leafDry', [cx + (r() - 0.5) * w * 0.7, 0.01, D / 2 + 0.12], 0.22, 0.08, 0, r() * PI * 2);                 // fallen on the floor
  }

  // ================= Turnstile (W across, D along the lane; arms out to +x over the lane) =================
  function turnstile(b, W, H, D, def, seed) {
    var bodyH = H - 0.06, s = 1;
    b.add('root', 'steel', C('dark'), bx(W + 0.04, 0.04, D), [0, 0.02, 0]);                                              // floor plate
    b.add('root', 'paint', C('medGrey'), bx(W, bodyH - 0.1, D - 0.04, 0.01), [0, 0.04 + (bodyH - 0.1) / 2, 0]);           // cabinet
    b.add('root', 'steel', C('steelBright'), bx(W + 0.02, 0.05, D, 0.01), [0, bodyH - 0.035, 0]);                         // top cap
    b.add('root', 'paint', C('dark'), bx(W * 0.7, 0.05, 0.22), [0, bodyH + 0.01, D / 2 - 0.16], [-0.25, 0, 0]);           // card reader
    line(b, 'medTeal', bx(W * 0.4, 0.008, 0.05), [0, bodyH + 0.04, D / 2 - 0.12]);                                        // its dead light
    line(b, 'medTeal', bx(0.006, 0.03, D * 0.8), [s * (W / 2 + 0.002), bodyH - 0.12, 0]);                                // dead lane strip
    var hy = bodyH - 0.2, hx = s * (W / 2 + 0.06);
    b.add('root', 'steel', C('steelBright'), cylX(0.07, 0.12, 8), [hx, hy, 0]);                                          // the rotor hub
    var c = Math.SQRT1_2, broke = seed % 3, p0 = [hx + s * 0.06 * c, hy - 0.06 * c, 0];                                     // the axis points out and down at 45 degrees
    for (var i = 0; i < 3; i++) {                                                                                         // three arms on a 45-degree cone round that axis
      var a = i * PI * 2 / 3, L = i === broke ? 0.12 : 0.46, v = [s * (0.5 + 0.5 * Math.cos(a)), -0.5 + 0.5 * Math.cos(a), c * Math.sin(a)]; // arm 0: level across the lane
      seg(b, 'steel', 'steelBright', p0, [p0[0] + v[0] * L, p0[1] + v[1] * L, p0[2] + v[2] * L], 0.035);
    }
    seg(b, 'steel', 'steelBright', [s * (W / 2 + 0.25), 0.02, 0.15], [s * (W / 2 + 0.5), 0.03, -0.12], 0.035);           // the snapped arm on the floor
  }

  // ================= Display tower (Main Lobby centre; dead screens and the station map) =================
  var mapTex = null;
  function stationMapTex() { // a dim backlit floor plan (rectangles, no text), drawn once
    return mapTex || (mapTex = K.canvasTex('ascMap', 128, 256, function (x, w, h) {
      var r = K.seeded(4711); x.fillStyle = '#0c1514'; x.fillRect(0, 0, w, h); x.strokeStyle = '#4f8f88'; x.lineWidth = 2;
      for (var f = 0; f < 3; f++) {
        var y0 = 14 + f * 80; x.strokeRect(10, y0, w - 20, 66);
        for (var i = 0; i < 7; i++) { var rx = 12 + r() * (w - 50), ry = y0 + 3 + r() * 40, rw = 12 + r() * 30, rh = 8 + r() * 18; x.strokeRect(rx, ry, rw, rh); }
        x.fillStyle = '#c2843a'; x.fillRect(w / 2 - 3, y0 + 30, 6, 6);                                                     // you are here
      }
    }));
  }
  function displayTower(b, W, H, D, def, seed) {
    var cw = Math.min(W, D) * 0.52, plH = 0.35, capH = 0.3, colH = H - plH - capH;
    b.add('root', 'paint', C('medGrey'), bx(W, plH * 0.5, D), [0, plH * 0.25, 0]);                                       // stepped plinth
    b.add('root', 'paint', C('medWhite'), bx(W - 0.5, plH * 0.5, D - 0.5), [0, plH * 0.75, 0]);
    [-1, 1].forEach(function (s) {                                                                                         // planter rims round the column, dead
      b.add('root', 'paint', C('planterGrey'), bx(W - 0.6, 0.25, 0.3), [0, plH + 0.125, s * (D / 2 - 0.45)]);
      b.add('root', 'paint', C('planterGrey'), bx(0.3, 0.25, D - 1.2), [s * (W / 2 - 0.45), plH + 0.125, 0]);
    });
    var r = K.seeded(seed + 23);
    for (var i = 0; i < 10; i++) {
      var q = i % 4, t = (r() - 0.5) * (W - 1.0), ox = q < 2 ? t : (q === 2 ? 1 : -1) * (W / 2 - 0.45), oz = q < 2 ? (q ? 1 : -1) * (D / 2 - 0.45) : t;
      seg(b, 'cloth', 'stemDry', [ox, plH + 0.24, oz], [ox + (r() - 0.5) * 0.3, plH + 0.55 + r() * 0.3, oz + (r() - 0.5) * 0.3], 0.02);
    }
    b.add('root', 'paint', C('medGrey'), bx(cw, colH, cw), [0, plH + colH / 2, 0]);                                      // the column
    [0, 1, 2, 3].forEach(function (k) {                                                                                     // four faces: two screens each, a dead teal edge
      var a = k * PI / 2, n = [Math.sin(a), Math.cos(a)], o = cw / 2 + 0.012;
      [0.3, 0.72].forEach(function (f, j) {
        if (k === 0 && j === 1) return;                                                                                     // the map goes there
        var cracked = (seed + k + j) % 5 === 0;
        b.add('root', 'plastic', C(cracked ? 'glassCrack' : 'screenDead'), bx(cw - 0.12, colH * 0.36, 0.02), [n[0] * o, plH + colH * f, n[1] * o], [0, a, 0], { noWear: true });
      });
      [-1, 1].forEach(function (s) { b.add('root', 'paint', C('medTeal'), bx(0.03, colH, 0.03), [n[0] * o + Math.cos(a) * s * (cw / 2 - 0.015), plH + colH / 2, n[1] * o - Math.sin(a) * s * (cw / 2 - 0.015)], null, { noWear: true }); });
    });
    b.add('root', 'paint', C('medWhite'), bx(cw + 0.2, capH, cw + 0.2), [0, H - capH / 2, 0]);                            // cap
    line(b, 'medTeal', bx(cw + 0.22, 0.04, cw + 0.22), [0, H - capH * 0.5, 0]);
    var mh = colH * 0.36, my = plH + colH * 0.72;
    return { after: function (model) { K.face(model, stationMapTex(), 0x9a9a9a, cw - 0.12, mh, [0, my, cw / 2 + 0.024], null, true); } };
  }

  // ================= Curved bench (Main Lobby): a curved slab on a steel plinth, bulging to the back =================
  function curvedBench(b, W, H, D, def, seed) {
    var depth = Math.min(0.55, D * 0.55), sag = D - depth, Ro = (W * W / 4 + sag * sag) / (2 * sag), th = Math.asin(Math.min(1, W / 2 / Ro));
    var zc = -D / 2 + Ro, n = 7, rm = Ro - depth / 2, split = seed % n;
    for (var i = 0; i < n; i++) {
      var a = -th + (i + 0.5) * 2 * th / n, segL = 2 * Ro * Math.sin(th / n) + 0.02, x = rm * Math.sin(a), z = zc - rm * Math.cos(a);
      b.add('root', 'glove', C(i === split ? 'seatVinyl' : 'benchSlab'), bx(segL, 0.12, depth, 0.02), [x, H - 0.06, z], [0, -a, 0]);  // the seat
      var rp = rm + depth * 0.12;                                                                                         // plinth, set back
      b.add('root', 'steel', C('frame'), bx(segL * 0.95, H - 0.14, depth * 0.55), [rp * Math.sin(a), (H - 0.14) / 2 + 0.02, zc - rp * Math.cos(a)], [0, -a, 0]);
      if (i === split) b.add('root', 'cloth', C('medMattress'), bx(segL * 0.5, 0.006, 0.12), [x, H + 0.002, z], [0, -a + 0.4, 0], { noWear: true }); // foam through a split
    }
  }

  // ================= Departure board (Arrivals wall, R1329 A; every line CANCELLED, R1158) =================
  function codesFor(seed, n) { var r = K.seeded(seed + 29), out = []; for (var i = 0; i < n; i++) { var hh = 6 + Math.floor(r() * 16), mm = Math.floor(r() * 12) * 5; out.push({ code: 'AS-' + (100 + Math.floor(r() * 899)), time: (hh < 10 ? '0' : '') + hh + ':' + (mm < 10 ? '0' : '') + mm }); } return out; }
  function boardTex(look, seed, rows) {
    return K.canvasTex('depBoard' + look + seed, 512, 240, function (x, w, h) {
      var r = K.seeded(seed + 31), lines = codesFor(seed, rows), rh = (h - 44) / rows;
      x.fillStyle = look === 'B' ? '#1b1b1a' : '#070605'; x.fillRect(0, 0, w, h);
      if (look === 'B') { // split-flap: a grid of dark tiles, white letters, CANCELLED in orange
        x.fillStyle = '#d9d4c4'; x.font = 'bold 22px monospace'; x.fillText('DEPARTURES', 14, 28);
        lines.forEach(function (l, i) {
          var y = 44 + i * rh, s = (l.code + '  ' + l.time + '  ').split('').concat('CANCELLED'.split(''));
          var step = (w - 20) / s.length;
          s.forEach(function (ch, j) {
            var cx = 10 + j * step; x.fillStyle = '#0b0b0b'; x.fillRect(cx, y + 2, step - 2, rh - 4);
            x.fillStyle = '#262624'; x.fillRect(cx, y + rh / 2 - 0.5, step - 2, 1);
            x.fillStyle = j >= s.length - 9 ? '#e0662a' : '#e6e2d6'; x.font = 'bold ' + Math.floor(Math.min(rh * 0.62, step * 1.1)) + 'px monospace'; x.fillText(ch, cx + 2, y + rh * 0.74);
          });
        });
        return;
      }
      x.fillStyle = '#1d4f4c'; x.fillRect(0, 0, w, 36); x.fillStyle = '#d6e4dc'; x.font = 'bold 24px monospace'; x.fillText('DEPARTURES', 14, 27);
      x.fillStyle = '#d6e4dc'; x.fillText('--:--', w - 92, 27);
      x.font = 'bold ' + Math.floor(rh * 0.6) + 'px monospace';
      lines.forEach(function (l, i) {
        var y = 44 + i * rh + rh * 0.72;
        if (look === 'C' && r() < 0.45) return;                                                                          // dead rows
        x.fillStyle = '#ffae3a'; x.fillText(l.code, 14, y); x.fillText(l.time, 150, y); x.fillText('CANCELLED', 300, y);
        x.fillStyle = '#3a2a12'; x.fillRect(14, 44 + i * rh + rh - 2, w - 28, 1);
      });
      if (look === 'C') { // cracks from a corner
        x.strokeStyle = '#000'; x.lineWidth = 2; var ox = w * (0.2 + r() * 0.2), oy = h * (0.5 + r() * 0.3);
        for (var k = 0; k < 7; k++) { x.beginPath(); x.moveTo(ox, oy); var px = ox, py = oy; for (var j = 0; j < 4; j++) { px += (r() - 0.5) * 90; py += (r() - 0.5) * 70; x.lineTo(px, py); } x.stroke(); }
      }
    });
  }
  // the screen: a dim face (seen by flashlight) plus an additive glow layer while the floor is powered
  function boardFaces(parent, def, tex, w, h, pos, glow) {
    K.face(parent, tex, 0x6a6a6a, w, h, pos, null, true);
    if (!glow) return;
    var G = A3(), id = 'depBoard:' + (def.id || (def.x + ',' + def.z));
    var m = PropLook.glowMat(id, def.x || 0, function () {
      return new THREE.MeshBasicMaterial({ map: tex, color: new THREE.Color(0xffffff).multiplyScalar(G.boardLevel == null ? 0.85 : G.boardLevel), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: true });
    });
    var g = new THREE.Mesh(new THREE.PlaneGeometry(w, h), m); g.position.set(pos[0], pos[1], pos[2] + 0.003); g.name = 'glow'; parent.add(g);
  }
  var BOARD = {
    A: function (b, W, H, D, def, seed) { // a black LED panel in a steel frame, a teal header strip, amber lines
      b.add('root', 'steel', C('frame'), bx(W, H, D * 0.6, 0.02), [0, H / 2, -D * 0.2]);
      b.add('root', 'steel', C('steel'), bx(W + 0.06, 0.06, D), [0, H + 0.03, 0]); b.add('root', 'steel', C('steel'), bx(W + 0.06, 0.06, D), [0, -0.03, 0]);
      [-1, 1].forEach(function (s) { b.add('root', 'steel', C('steel'), bx(0.06, H + 0.12, D), [s * (W / 2 + 0.03), H / 2, 0]); });
      return { noShadow: true, after: function (model) { boardFaces(model, def, boardTex('A', seed, 7), W - 0.04, H - 0.04, [0, H / 2, D * 0.1 + 0.002], true); } };
    },
    B: function (b, W, H, D, def, seed) { // a mechanical split-flap board in a grey housing (no power needed), a flap clock on top
      b.add('root', 'paint', C('medGrey'), bx(W, H, D * 0.7, 0.03), [0, H / 2, -D * 0.15]);
      b.add('root', 'paint', C('medGrey'), bx(W + 0.08, 0.1, D), [0, H + 0.05, 0]); b.add('root', 'paint', C('medGrey'), bx(W + 0.08, 0.1, D), [0, -0.05, 0]);
      b.add('root', 'paint', C('medGrey'), bx(0.9, 0.3, D * 0.7), [W * 0.32, H + 0.25, -D * 0.15]);                       // the flap clock
      return { noShadow: true, after: function (model) {
        boardFaces(model, def, boardTex('B', seed, 7), W - 0.08, H - 0.08, [0, H / 2, D * 0.2 + 0.002], false);
        K.face(model, K.canvasTex('flapClock', 64, 24, function (x, w, h) { x.fillStyle = '#0b0b0b'; x.fillRect(0, 0, w, h); x.fillStyle = '#e6e2d6'; x.font = 'bold 18px monospace'; x.fillText('--:--', 6, 18); }), 0x8a8a8a, 0.8, 0.24, [W * 0.32, H + 0.25, D * 0.2 + 0.002], null, true);
      } };
    },
    C: function (b, W, H, D, def, seed) { // torn loose: hangs from one bracket, tilted, cracked glass, half the lines dead, cables out
      var s = seed % 2 ? 1 : -1, px = -s * (W / 2 - 0.2);
      b.pivot('board', 'root', [px, H, 0]);
      b.add('board', 'steel', C('frame'), bx(W, H, D * 0.6, 0.02), [-px, -H / 2, -D * 0.2]);
      b.add('board', 'steel', C('steel'), bx(W + 0.06, 0.06, D), [-px, 0.03, 0]); b.add('board', 'steel', C('steel'), bx(W + 0.06, 0.06, D), [-px, -H - 0.03, 0]);
      [-1, 1].forEach(function (k) { b.add('board', 'steel', C('steel'), bx(0.06, H + 0.12, D), [-px + k * (W / 2 + 0.03), -H / 2, 0]); });
      b.add('root', 'steel', C('dark'), bx(0.12, 0.25, D), [px, H + 0.12, -D * 0.3]);                                    // the bracket that held
      b.add('root', 'steel', C('dark'), bx(0.12, 0.25, D), [-px, H + 0.12, -D * 0.3]);                                   // the one that let go
      seg(b, 'polymer', 'black', [-px, H + 0.05, -D * 0.2], [-px + s * 0.1, H - 0.5, 0.05], 0.03);                        // cables hanging out
      seg(b, 'polymer', 'black', [-px + 0.06, H + 0.05, -D * 0.2], [-px + 0.02 * s, H - 0.75, 0.08], 0.022);
      return { noShadow: true, after: function (model) {
        var P = model.userData.parts.board; P.rotation.z = s * (A3().boardTilt == null ? 0.16 : A3().boardTilt);
        boardFaces(P, def, boardTex('C', seed, 7), W - 0.04, H - 0.04, [-px, -H / 2, D * 0.1 + 0.002], true);
      } };
    }
  };

  // ================= Door number light box (over a public room door, R1329 A; living-03, living-04) =================
  // def.code: the room's code ("1-07"); written by the map pass. Some are dead (CONFIG.propModels.asclepiusA3.doorDead share).
  function codeTex(look, code, dead) {
    return K.canvasTex('doorNo' + look + code + (dead ? 'x' : ''), 128, 56, function (x, w, h) {
      if (look === 'A') { x.fillStyle = dead ? '#6d6455' : '#f0b860'; x.fillRect(0, 0, w, h); x.fillStyle = '#17120a'; }
      else if (look === 'B') { x.fillStyle = '#060606'; x.fillRect(0, 0, w, h); x.fillStyle = dead ? '#2a2016' : '#ffa23a'; }
      else { x.fillStyle = dead ? '#6f7a76' : '#cfe7e0'; x.fillRect(0, 0, w, h); x.fillStyle = '#10201e'; x.fillRect(0, 0, 10, h); }
      x.font = 'bold 40px monospace'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(code, w / 2 + (look === 'C' ? 5 : 0), h / 2 + 2);
    });
  }
  function codeGlow(parent, def, tex, w, h, pos, rot, key) {
    var G = A3(), id = 'doorNo:' + key + ':' + (def.id || (def.x + ',' + def.z));
    var m = PropLook.glowMat(id, def.x || 0, function () {
      return new THREE.MeshBasicMaterial({ map: tex, color: new THREE.Color(0xffffff).multiplyScalar(G.doorLevel == null ? 0.7 : G.doorLevel), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: true });
    });
    var g = new THREE.Mesh(new THREE.PlaneGeometry(w, h), m); g.position.fromArray(pos); if (rot) g.rotation.set(rot[0], rot[1], rot[2]); g.name = 'glow'; parent.add(g);
  }
  function isDead(seed) { var s = A3().doorDead == null ? 0.25 : A3().doorDead; return (seed * 37 % 100) < s * 100; }
  var DOORNO = {
    A: function (b, W, H, D, def, seed) { // a steel box with a lit amber plate, dark numerals
      var code = String(def.code || '00'), dead = isDead(seed);
      b.add('root', 'steel', C('frame'), bx(W, H, D, 0.01), [0, H / 2, 0]);
      return { noShadow: true, after: function (model) {
        var t = codeTex('A', code, dead), p = [0, H / 2, D / 2 + 0.002];
        K.face(model, t, 0x7a7a7a, W - 0.06, H - 0.06, p, null, true);
        if (!dead) codeGlow(model, def, t, W - 0.06, H - 0.06, [p[0], p[1], p[2] + 0.002], null, 'f');
      } };
    },
    B: function (b, W, H, D, def, seed) { // a black box with amber LED numerals and a teal edge
      var code = String(def.code || '00'), dead = isDead(seed);
      b.add('root', 'steel', C('dark'), bx(W, H, D, 0.015), [0, H / 2, 0]);
      line(b, 'medTeal', bx(W - 0.02, 0.012, 0.006), [0, 0.02, D / 2 + 0.002]);
      return { noShadow: true, after: function (model) {
        var t = codeTex('B', code, dead), p = [0, H / 2 + 0.01, D / 2 + 0.002];
        K.face(model, t, 0x8a8a8a, W - 0.05, H - 0.07, p, null, true);
        if (!dead) codeGlow(model, def, t, W - 0.05, H - 0.07, [p[0], p[1], p[2] + 0.002], null, 'f');
      } };
    },
    C: function (b, W, H, D, def, seed) { // a blade sign sticking out from the wall, lit both sides
      var code = String(def.code || '00'), dead = isDead(seed), L = Math.max(0.4, W * 0.85), t = 0.05;
      b.add('root', 'steel', C('frame'), bx(0.16, H + 0.06, 0.03), [0, H / 2, -D / 2 + 0.015]);                           // wall plate
      b.add('root', 'steel', C('frame'), bx(t, H, L, 0.008), [0, H / 2, -D / 2 + 0.03 + L / 2]);                          // the blade
      return { noShadow: true, after: function (model) {
        var tx = codeTex('C', code, dead), z = -D / 2 + 0.03 + L / 2;
        [-1, 1].forEach(function (s) {
          var p = [s * (t / 2 + 0.002), H / 2, z], rot = [0, s * PI / 2, 0];
          var f = K.face(model, tx, 0x7a7a7a, L - 0.04, H - 0.05, p, rot, true);
          if (!dead) codeGlow(model, def, tx, L - 0.04, H - 0.05, [p[0] + s * 0.002, p[1], p[2]], rot, s > 0 ? 'r' : 'l');
        });
      } };
    }
  };

  var NOTE3 = ' The look comes from def.look, else CONFIG.propModels.asclepiusLook. Asclepius A3 (2026-11-23), three looks to pick from.';
  var ONE = ' Asclepius A3 (2026-11-23), one look (R1330 C).';
  PropLook.define('departureBoard', make(BOARD, 'departureBoard'), { name: 'Departure board (wall)', note: 'Arrivals (R1160, R1329 A, R1158: every line CANCELLED): A a black LED panel in a steel frame, a teal DEPARTURES strip, amber lines that glow while the floor is powered, B a mechanical split-flap board in a grey housing with a flap clock (no glow), C torn loose: hanging from one bracket, tilted, cracked, half the lines dead, cables out. A fixture: y = its bottom above the floor.' + NOTE3 });
  PropLook.define('doorNumber', make(DOORNO, 'doorNumber'), { name: 'Door number light box (wall)', note: 'Over a public room door (R1160, R1329 A): the room code (def.code, e.g. 1-07). A a steel box with a lit amber plate and dark numerals, B a black box with amber numerals and a teal edge, C a blade sign out from the wall, lit both sides. About one in four is dead. Glows while the floor is powered. A fixture.' + NOTE3 });
  PropLook.define('planterOvergrown', make(OVERGROWN, 'planterOvergrown'), { name: 'Overgrown planter', note: 'Live plants (R1160, R1159, hydroponic-02): A a long teal polymer trough, a mound of leaves, vines over the front rim to the floor, B a steel trough on legs under a grow frame with a dead grow light, vines climbing the frame, C the trough cracked open at one end, soil spilled on the floor and plants rooted in it, vines across the floor. Burnt (def.burnt, 2026-11-26): the same trough with the dead planter\'s dry stems.' + NOTE3 });
  PropLook.define('planter', function (b, W, H, D, def) { planterDead(b, W, H, D, def, seedOf(def)); }, { name: 'Planter (Main Lobby, dead)', note: 'A low concrete-grey trough of dry soil and dead stems, a few drooping dry leaves, one on the floor (R1333 B: only Hydroponics and its neighbours kept growing).' + ONE });
  PropLook.define('turnstile', function (b, W, H, D, def) { turnstile(b, W, H, D, def, seedOf(def)); }, { name: 'Turnstile', note: 'Main Lobby gates (lobby refs): a grey steel cabinet with a card reader and dead teal lights, a three-arm rotor reaching over the lane on its right, one arm snapped off and lying on the floor.' + ONE });
  PropLook.define('displayTower', function (b, W, H, D, def) { return displayTower(b, W, H, D, def, seedOf(def)); }, { name: 'Display tower', note: 'Main Lobby centre (lobby refs): a square column of dead screens on a stepped plinth ringed by dead planters, a dim backlit station map on the front, a white cap with a teal band.' + ONE });
  PropLook.define('curvedBench', function (b, W, H, D, def) { curvedBench(b, W, H, D, def, seedOf(def)); }, { name: 'Curved bench', note: 'Main Lobby seating (lobby refs): a curved dark vinyl slab in seven pieces on a set-back steel plinth, bulging to the back; one piece split.' + ONE });
  // ======================================================================================================================
  // A4 (2026-11-23, workshop, gym, chapel, store; asclepius-models-build-plan.md #10, #19 to #28). Three looks for the workshop
  // bench (R1160, R1330 C), one look for the rest. Claude's proposals from basement-01 (electronics workshop), gym-01 (treadmills,
  // power rack, red marks), gym-02 (orange benches on steel posts, suit booths with orange trim), chapel-01 (cream moulded pews,
  // a long slab altar; no wood) and the store list. Abandoned: things knocked about, most suit pods empty.
  // ======================================================================================================================
  // a few small loose things on a top (parts, boxes, bits): from x0..x1, z0..z1 at height y, on `parent`
  var BITS = ['dark', 'steel', 'gearCase', 'gripRed', 'binBlue', 'cardboard', 'black'];
  function bits(b, parent, x0, x1, z0, z1, y, n, r) {
    for (var i = 0; i < n; i++) {
      var w = 0.05 + r() * 0.16, d = 0.04 + r() * 0.12, h = 0.02 + r() * (r() < 0.3 ? 0.12 : 0.05);
      b.add(parent, r() < 0.5 ? 'steel' : 'plastic', C(BITS[Math.floor(r() * BITS.length)]), bx(w, h, d), [x0 + (x1 - x0) * r(), y + h / 2, z0 + (z1 - z0) * r()], [0, r() * PI, 0], { noWear: true });
    }
  }
  // a piece of test gear (basement-01): a beige or dark case with a dark face and a few knobs; w x h x d, its front at +z
  function testGear(b, parent, p, w, h, d, r) {
    var dark = r() < 0.4;
    b.add(parent, 'plastic', C(dark ? 'frame' : 'gearCase'), bx(w, h, d), [p[0], p[1] + h / 2, p[2]]);
    b.add(parent, 'plastic', C('screenDead'), bx(w * 0.45, h * 0.55, 0.006), [p[0] - w * 0.2, p[1] + h * 0.55, p[2] + d / 2 + 0.003], null, { noWear: true });
    for (var k = 0; k < 2; k++) b.add(parent, 'plastic', C('black'), bx(0.025, 0.025, 0.02), [p[0] + w * (0.12 + k * 0.12), p[1] + h * 0.45, p[2] + d / 2 + 0.01], null, { noWear: true });
  }
  // the pegboard on the back edge, with tool shapes hanging on it (wrench, hammer, pliers, a coil of wire)
  function pegboard(b, parent, W, D, H, r, pos, rot) {
    var pw = W - 0.1, ph = 0.8;
    b.pivot('peg', parent, pos || [0, H, -D / 2 + 0.03]);
    b.add('peg', 'steel', C('frame'), bx(pw + 0.06, ph + 0.06, 0.03), [0, ph / 2 + 0.06, -0.01]);
    b.add('peg', 'paint', C('pegboard'), bx(pw, ph, 0.012), [0, ph / 2 + 0.06, 0.008]);
    for (var i = 0; i < 7; i++) {
      if (r() < 0.25) continue;                                                                                     // gaps: tools gone
      var x = -pw / 2 + 0.12 + i * (pw - 0.24) / 6, y = 0.25 + r() * 0.45, kind = i % 4;
      if (kind === 0) { b.add('peg', 'steel', C('steelBright'), bx(0.025, 0.22, 0.012), [x, y, 0.024]); b.add('peg', 'steel', C('steelBright'), bx(0.06, 0.04, 0.012), [x, y + 0.12, 0.024]); } // wrench
      else if (kind === 1) { b.add('peg', 'plastic', C('gripRed'), bx(0.03, 0.18, 0.02), [x, y - 0.03, 0.026]); b.add('peg', 'steel', C('steel'), bx(0.11, 0.035, 0.025), [x, y + 0.08, 0.028]); } // hammer
      else if (kind === 2) { b.add('peg', 'plastic', C('gripYel'), bx(0.02, 0.15, 0.015), [x - 0.015, y, 0.024], [0, 0, 0.12]); b.add('peg', 'plastic', C('gripYel'), bx(0.02, 0.15, 0.015), [x + 0.015, y, 0.024], [0, 0, -0.12]); } // pliers
      else b.add('peg', 'polymer', C('cable'), torus(0.07, 0.014, 3, 8), [x, y, 0.03]);                                  // coil of wire
    }
    return ph;
  }
  function torus(r, t, a, n) { return K.torus(r, t, a, n); }
  // the vice on a front corner
  function vice(b, parent, x, y, z) {
    b.add(parent, 'steel', C('valve'), bx(0.14, 0.08, 0.16, 0.01), [x, y + 0.04, z]);
    b.add(parent, 'steel', C('valve'), bx(0.14, 0.07, 0.04), [x, y + 0.115, z - 0.05]); b.add(parent, 'steel', C('valve'), bx(0.14, 0.07, 0.04), [x, y + 0.115, z + 0.04]);
    b.add(parent, 'steel', C('steelBright'), cylZ(0.01, 0.2, 5), [x, y + 0.09, z + 0.16]); b.add(parent, 'steel', C('steelBright'), cylX(0.008, 0.14, 4), [x, y + 0.09, z + 0.26]);
  }
  // ================= Workshop bench (W along the wall, D deep, top at H; front +z; basement-01) =================
  var WORKBENCH = {
    A: function (b, W, H, D, def, seed) { // steel bench: drawer pedestal, lower shelf, pegboard and a shelf of test gear, a vice, parts
      var r = K.seeded(seed + 21), t = 0.05, s = seed % 2 ? 1 : -1, pw = Math.min(0.5, W * 0.25), px = s * (W / 2 - pw / 2 - 0.02);
      b.add('root', 'steel', C('benchTop'), bx(W, t, D), [0, H - t / 2, 0]);
      [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(function (q) { if (q[0] === s) return; b.add('root', 'steel', C('frame'), bx(0.05, H - t, 0.05), [q[0] * (W / 2 - 0.05), (H - t) / 2, q[1] * (D / 2 - 0.05)]); });
      b.add('root', 'steel', C('frame'), bx(W - pw - 0.08, 0.025, D - 0.1), [-s * pw / 2, 0.16, 0]);                    // lower shelf
      b.add('root', 'paint', C('deskBody'), bx(pw, H - t, D - 0.04, 0.006), [px, (H - t) / 2, 0]);                     // drawer pedestal
      for (var i = 0; i < 4; i++) {
        var dy = 0.1 + i * (H - t - 0.12) / 4 + (H - t - 0.12) / 8, out = i === (seed % 4) ? 0.18 : 0;                // one drawer pulled out
        b.add('root', 'paint', C('deskBody'), bx(pw - 0.04, (H - t - 0.12) / 4 - 0.02, 0.02), [px, dy, D / 2 - 0.01 + out]);
        b.add('root', 'steel', C('steelBright'), bx(0.12, 0.015, 0.02), [px, dy + 0.03, D / 2 + 0.01 + out]);
        if (out) b.add('root', 'paint', C('deskBody'), bx(pw - 0.06, 0.1, out), [px, dy - 0.02, D / 2 - 0.01 + out / 2]);
      }
      var ph = pegboard(b, 'root', W, D, H, r);
      b.add('root', 'steel', C('frame'), bx(W - 0.1, 0.025, 0.28), [0, H + 0.06 + ph + 0.05, -D / 2 + 0.17]);             // shelf over the pegboard
      for (var g = 0; g < 3; g++) if (r() < 0.8) testGear(b, 'root', [-W / 2 + 0.35 + g * (W - 0.6) / 2, H + 0.06 + ph + 0.065, -D / 2 + 0.18], 0.3 + r() * 0.12, 0.14 + r() * 0.08, 0.22, r);
      vice(b, 'root', -s * (W / 2 - 0.14), H, D / 2 - 0.12);
      testGear(b, 'root', [s * (W / 2 - 0.35), H, -D / 2 + 0.22], 0.36, 0.18, 0.26, r);                                 // a scope on the top
      b.add('root', 'plastic', C('binBlue'), bx(0.4, 0.2, 0.3), [-s * pw / 2 + (r() - 0.5) * 0.4, 0.27, 0.02]);      // a blue bin on the shelf
      bits(b, 'root', -W / 2 + 0.3, W / 2 - 0.3, -D / 2 + 0.25, D / 2 - 0.1, H, 6, r);
    },
    B: function (b, W, H, D, def, seed) { // rolling bench (basement-01 front): tube frame on castors, a lower shelf of bins, gear and a lamp on top
      var r = K.seeded(seed + 23), t = 0.04, s = seed % 2 ? 1 : -1;
      b.add('root', 'steel', C('worktop'), bx(W, t, D, 0.006), [0, H - t / 2, 0]);
      [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(function (q) {
        var x = q[0] * (W / 2 - 0.05), z = q[1] * (D / 2 - 0.05);
        b.add('root', 'steel', C('steelBright'), cylY(0.018, H - t - 0.09, 5), [x, 0.09 + (H - t - 0.09) / 2, z]);
        b.add('root', 'steel', C('dark'), cylX(0.04, 0.03, 6), [x, 0.04, z]);
      });
      b.add('root', 'steel', C('steel'), bx(W - 0.08, 0.02, D - 0.08), [0, 0.22, 0]);                                    // lower shelf
      [-1, 1].forEach(function (k) { b.add('root', 'steel', C('steelBright'), cylX(0.014, W - 0.1, 5), [0, H - t - 0.06, k * (D / 2 - 0.05)]); });
      for (var i = 0; i < 3; i++) if (r() < 0.75) b.add('root', i === 1 ? 'polymer' : 'plastic', C(i === 1 ? 'cardboard' : 'binBlue'), bx(0.45, 0.22, D * 0.6), [-W / 2 + 0.4 + i * (W - 0.8) / 2, 0.34, (r() - 0.5) * 0.1], [0, (r() - 0.5) * 0.3, 0]);
      testGear(b, 'root', [-s * (W / 2 - 0.4), H, -D / 2 + 0.2], 0.4, 0.2, 0.28, r);
      testGear(b, 'root', [-s * (W / 2 - 0.4), H + 0.2, -D / 2 + 0.2], 0.32, 0.12, 0.24, r);                          // stacked on it
      var lx = s * (W / 2 - 0.3), lz = -D / 2 + 0.15;                                                                   // a desk lamp on an arm
      b.add('root', 'steel', C('frame'), cylY(0.07, 0.025, 8), [lx, H + 0.012, lz]);
      seg(b, 'steel', 'steel', [lx, H + 0.02, lz], [lx, H + 0.38, lz + 0.12], 0.02); seg(b, 'steel', 'steel', [lx, H + 0.38, lz + 0.12], [lx - s * 0.05, H + 0.32, lz + 0.42], 0.02);
      b.add('root', 'steel', C('lampShade'), cylY(0.07, 0.1, 7), [lx - s * 0.05, H + 0.28, lz + 0.44], [0.4, 0, 0]);
      bits(b, 'root', -W / 2 + 0.2, W / 2 - 0.2, -D / 2 + 0.1, D / 2 - 0.1, H, 8, r);
      seg(b, 'polymer', 'black', [s * W * 0.1, H, D / 2 - 0.05], [s * W * 0.15, 0.01, D / 2 + 0.25], 0.012);          // a cable over the edge
    },
    C: function (b, W, H, D, def, seed) { // wrecked: a front leg buckled so the top slopes, pegboard hanging off one hook, tools and parts on the floor
      var r = K.seeded(seed + 25), t = 0.05, s = seed % 2 ? 1 : -1, drop = 0.22, tilt = Math.atan2(drop, W - 0.1);
      b.pivot('top', 'root', [-s * (W / 2 - 0.05), H, 0]);
      b.add('top', 'steel', C('benchTop'), bx(W, t, D, 0.008), [s * (W / 2 - 0.05), -t / 2, 0]);
      bits(b, 'top', s * 0.1, s * (W * 0.45), -D / 2 + 0.1, 0, 0, 4, r);
      [-1, 1].forEach(function (k) { b.add('root', 'steel', C('frame'), bx(0.05, H - t, 0.05), [-s * (W / 2 - 0.05), (H - t) / 2, k * (D / 2 - 0.05)]); }); // the good legs
      var lh = H - t - drop;
      b.add('root', 'steel', C('frame'), bx(0.05, lh * 0.55, 0.05), [s * (W / 2 - 0.05), lh * 0.275, -D / 2 + 0.05]);   // the back leg, kinked
      b.add('root', 'steel', C('frame'), bx(0.05, lh * 0.5, 0.05), [s * (W / 2 - 0.09), lh * 0.75, -D / 2 + 0.05], [0, 0, s * 0.3]);
      b.add('root', 'steel', C('frame'), bx(0.05, lh * 0.5, 0.05), [s * (W / 2 - 0.12), 0.06, D / 2 - 0.2], [0, 0.3, PI / 2 - 0.1]); // the front leg, snapped and on the floor
      b.add('root', 'steel', C('frame'), bx(0.05, lh * 0.5, 0.05), [s * (W / 2 - 0.05), lh * 0.6, D / 2 - 0.05], [0.25, 0, 0]);
      pegboard(b, 'root', W, D, H, r);
      for (var i = 0; i < 6; i++) {                                                                                     // tools and parts on the floor in front
        var x = (r() - 0.5) * W * 0.9, z = D / 2 + 0.05 + r() * 0.4;
        if (i % 3 === 0) b.add('root', 'steel', C('steelBright'), bx(0.22, 0.012, 0.025), [x, 0.006, z], [0, r() * PI, 0]);
        else if (i % 3 === 1) b.add('root', 'plastic', C('gripRed'), bx(0.2, 0.025, 0.03), [x, 0.013, z], [0, r() * PI, 0]);
      }
      bits(b, 'root', -W / 2 + 0.1, W / 2 - 0.1, D / 2 + 0.02, D / 2 + 0.45, 0, 7, r);
      testGear(b, 'root', [s * (W / 2 - 0.3), 0, D / 2 + 0.2], 0.36, 0.18, 0.26, r);                                    // the scope slid off the top
      return { after: function (model) {
        var P = model.userData.parts; if (P.top) P.top.rotation.z = -s * tilt;
        if (P.peg) { // slipped off its far hook: turned about the top corner over the good legs, the far end dropped onto the top
          var a = -s * 0.12, cx = -s * (W - 0.1) / 2, cy = 0.86 + 0.06, ca = Math.cos(a), sa = Math.sin(a);
          P.peg.rotation.z = a; P.peg.position.x += cx - (cx * ca - cy * sa); P.peg.position.y += cy - (cx * sa + cy * ca);
        }
      } };
    }
  };

  // ================= Mess bench (W long, D 0.45, seat at H; mess-01): a plain steel bench, slotted top, bolted feet =================
  function messBench(b, W, H, D, def, seed) {
    var n = 3, sw = (D - 0.04) / n;
    for (var i = 0; i < n; i++) b.add('root', 'steel', C('steel'), bx(W, 0.035, sw - 0.012), [0, H - 0.0175, -D / 2 + 0.02 + sw * (i + 0.5)]); // slats
    b.add('root', 'steel', C('frame'), bx(W - 0.2, 0.05, 0.05), [0, H - 0.06, 0]);                                     // the rail under
    var legs = W > 2.2 ? [-1, 0, 1] : [-1, 1];
    legs.forEach(function (k) {
      var x = k * (W / 2 - 0.2);
      b.add('root', 'steel', C('frame'), bx(0.05, 0.05, D - 0.06), [x, H - 0.06, 0]);
      b.add('root', 'steel', C('frame'), bx(0.06, H - 0.1, 0.06), [x, (H - 0.1) / 2 + 0.01, 0]);
      b.add('root', 'steel', C('dark'), bx(0.18, 0.012, D - 0.1), [x, 0.006, 0]);                                     // floor plate
      [-1, 1].forEach(function (q) { b.add('root', 'steel', C('steelBright'), cylY(0.012, 0.012, 5), [x + q * 0.06, 0.016, q * (D / 2 - 0.1)]); }); // bolts
    });
  }
  // ================= Gym bench (W long, D 0.5, pad at H; gym-02): an orange padded top on two steel posts =================
  function gymBench(b, W, H, D, def, seed) {
    var pt = 0.09;
    b.add('root', 'polymer', C('gymPad'), bx(W, pt, D - 0.04, 0.025), [0, H - pt / 2, 0]);
    b.add('root', 'steel', C('frame'), bx(W - 0.1, 0.03, D - 0.14), [0, H - pt - 0.015, 0]);
    if (seed % 3 === 0) b.add('root', 'polymer', C('gymPadSplit'), bx(0.36, 0.004, 0.05), [W * 0.18, H + 0.001, 0.04], [0, 0.3, 0], { noWear: true }); // a split in the pad
    [-1, 1].forEach(function (k) {
      var x = k * (W / 2 - 0.28);
      b.add('root', 'steel', C('steel'), bx(0.12, H - pt - 0.04, 0.08), [x, (H - pt - 0.04) / 2 + 0.01, 0]);
      b.add('root', 'steel', C('frame'), bx(0.16, 0.02, D - 0.12), [x, 0.01, 0]);
    });
  }
  // ================= Treadmill (W 0.9 wide, D 2.0 long, H 1.4; the console at the front +z; gym-01) =================
  function treadmill(b, W, H, D, def, seed) {
    var z0 = -D / 2 + 0.02, z1 = D / 2 - 0.32, dh = 0.2, bw = W - 0.22;
    [-1, 1].forEach(function (k) { b.add('root', 'paint', C('treadBody'), bx(0.11, dh, z1 - z0, 0.02), [k * (W / 2 - 0.055), dh / 2 + 0.02, (z0 + z1) / 2]); }); // side rails
    b.add('root', 'polymer', C('black'), bx(bw, 0.03, z1 - z0 - 0.08), [0, dh + 0.005, (z0 + z1) / 2]); // the belt
    b.add('root', 'steel', C('dark'), bx(bw + 0.02, dh - 0.04, z1 - z0 - 0.1), [0, (dh - 0.04) / 2 + 0.02, (z0 + z1) / 2]); // under the belt
    b.add('root', 'steel', C('dark'), cylX(0.04, bw, 7), [0, dh - 0.02, z0 + 0.04]);                                        // rear roller
    b.add('root', 'paint', C('treadBody'), bx(W - 0.04, 0.3, D / 2 - z1 + 0.02, 0.03), [0, 0.17, (z1 + D / 2) / 2]);   // motor hood
    line(b, 'gripRed', bx(W - 0.1, 0.02, 0.006), [0, 0.22, D / 2 + 0.002]);
    var top = H - 0.1, uz0 = z1 + 0.1, uz1 = z1 - 0.12;                                                                 // two uprights, leaning back a touch
    [-1, 1].forEach(function (k) {
      seg(b, 'steel', 'treadBody', [k * (W / 2 - 0.06), 0.3, uz0], [k * (W / 2 - 0.08), top, uz1], 0.06);
      seg(b, 'steel', 'steelBright', [k * (W / 2 - 0.05), 0.98, uz1 + 0.02], [k * (W / 2 - 0.05), 0.98, uz1 - 0.42], 0.035); // handrails
    });
    b.add('root', 'plastic', C('treadBody'), bx(W - 0.04, 0.1, 0.42, 0.02), [0, top - 0.02, uz1 + 0.02], [-0.5, 0, 0]);      // console
    b.add('root', 'plastic', C('screenDead'), bx(0.36, 0.005, 0.18), [0, top + 0.03, uz1 + 0.0], [-0.5, 0, 0], { noWear: true }); // dead screen
    b.add('root', 'polymer', C('black'), cylX(0.02, W - 0.2, 6), [0, top - 0.06, uz1 - 0.2]);                             // grip bar
  }
  // ================= Weight rack (W 2.4 along the wall, D 1.2, H 2.2; gym-01): a power rack, a loaded bar, plate pegs, plates on the floor =====
  function plate(b, col, r, p, axis) { b.add('root', 'steel', C(col), axis === 'y' ? cylY(r, 0.04, 8) : cylX(r, 0.04, 8), p); }
  function weightRack(b, W, H, D, def, seed) {
    var r = K.seeded(seed + 31), ux = Math.min(0.6, W / 2 - 0.5), uz = D / 2 - 0.12, t = 0.07;
    [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(function (q) { b.add('root', 'steel', C('frame'), bx(t, H - 0.02, t), [q[0] * ux, (H - 0.02) / 2, q[1] * uz]); });
    [-1, 1].forEach(function (k) {
      b.add('root', 'steel', C('frame'), bx(t, t, 2 * uz + t), [k * ux, H - t / 2, 0]);                                // top side bars
      b.add('root', 'steel', C('frame'), bx(0.1, 0.03, 2 * uz + 0.3), [k * ux, 0.015, 0]);                             // floor feet
      b.add('root', 'paint', C('gripRed'), bx(0.06, 0.08, 0.06), [k * ux, 1.38, uz + 0.06]);                           // J-hooks (red, gym-01)
    });
    [-1, 1].forEach(function (q) { b.add('root', 'steel', C('frame'), bx(2 * ux + t, t, t), [0, H - t / 2, q * uz]); }); // top cross bars
    b.add('root', 'steel', C('steelBright'), cylX(0.016, W - 0.15, 6), [0, 1.44, uz + 0.06]);                              // the bar
    [-1, 1].forEach(function (k) {
      plate(b, 'weightPlate', 0.22, [k * (ux + 0.18), 1.44, uz + 0.06]); if (r() < 0.6) plate(b, 'plateRed', 0.17, [k * (ux + 0.23), 1.44, uz + 0.06]);
      var px = k * (W / 2 - 0.06);                                                                                       // plate pegs on the outer side
      b.add('root', 'steel', C('frame'), bx(0.05, 0.9, 0.05), [px - k * 0.05, 0.45, -uz * 0.3]);
      b.add('root', 'steel', C('steel'), cylX(0.02, 0.14, 5), [px, 0.55, -uz * 0.3]);
      for (var i = 0; i < 2; i++) if (r() < 0.8) plate(b, i ? 'plateRed' : 'weightPlate', 0.22 - i * 0.04, [px - k * (0.02 + i * 0.045), 0.55, -uz * 0.3]);
    });
    for (var f = 0; f < 2; f++) plate(b, f ? 'plateRed' : 'weightPlate', 0.2, [(r() - 0.5) * W * 0.6, 0.02 + f * 0.04, uz + 0.25 + r() * 0.15], 'y'); // on the floor
    var dx = (r() - 0.5) * 0.6;                                                                                          // a dumbbell under the rack
    b.add('root', 'steel', C('steelBright'), cylX(0.014, 0.4, 5), [dx, 0.07, -uz * 0.2]);
    [-1, 1].forEach(function (k) { b.add('root', 'steel', C('weightPlate'), cylX(0.07, 0.06, 8), [dx + k * 0.15, 0.07, -uz * 0.2]); });
  }
  // ================= Suit pod (W 1.2, D 0.9, H 2.3; the open front +z; gym-02): a booth with orange trim, a suit frame, mostly empty =====
  function suitPod(b, W, H, D, def, seed) {
    var t = 0.06, base = 0.12;
    b.add('root', 'steel', C('frame'), bx(W, base, D, 0.01), [0, base / 2, 0]);                                         // plinth
    b.add('root', 'paint', C('suitShell'), bx(W, H - base, t, 0.01), [0, base + (H - base) / 2, -D / 2 + t / 2]);         // back
    [-1, 1].forEach(function (k) {
      b.add('root', 'paint', C('suitShell'), bx(t, H - base, D - t, 0.01), [k * (W / 2 - t / 2), base + (H - base) / 2, t / 2]); // sides
      line(b, 'suitTrim', bx(0.035, H - base - 0.5, 0.008), [k * (W / 2 - t - 0.02), base + 0.2 + (H - base - 0.5) / 2, -D / 2 + t + 0.004]); // orange strips on the back
      b.add('root', 'paint', C('suitTrim'), bx(t + 0.01, H - base - 0.1, 0.03), [k * (W / 2 - t / 2), base + (H - base) / 2, D / 2 - 0.015]); // orange front edges
    });
    b.add('root', 'paint', C('suitShell'), bx(W, 0.24, D, 0.01), [0, H - 0.12, 0]);                                     // header
    b.add('root', 'plastic', C('screenDead'), bx(W * 0.5, 0.12, 0.006), [0, H - 0.12, D / 2 + 0.003], null, { noWear: true }); // dead READY panel
    var cy = base, sz = -D / 2 + t + 0.12;                                                                              // the frame: spine, shoulder and hip bars
    b.add('root', 'steel', C('dark'), bx(0.06, 1.62, 0.06), [0, cy + 0.81, sz]);                                        // spine
    [-1, 1].forEach(function (k) { b.add('root', 'steel', C('dark'), bx(0.26, 0.045, 0.07), [k * 0.12, cy + 1.56, sz + 0.03], [0, 0, -k * 0.45]); }); // the hanger yoke
    b.add('root', 'steel', C('frame'), bx(0.14, 0.12, 0.08), [0, cy + 1.64, sz + 0.02]);                                 // its clamp head
    if (seed % 3 === 0) { // one in three still holds a suit (evaSuit, the Ring rack's colour)
      var z = sz + 0.15;
      b.add('root', 'cloth', C('evaSuit'), bx(0.46, 0.6, 0.28, 0.06), [0, cy + 1.3, z]);                                  // torso
      b.add('root', 'steel', C('frame'), bx(0.34, 0.3, 0.12, 0.02), [0, cy + 1.32, z - 0.18]);                            // pack
      b.add('root', 'polymer', C('evaSuit'), bx(0.3, 0.3, 0.3, 0.07), [0, cy + 1.77, z]);                                // helmet
      b.add('root', 'glass', C('glass'), bx(0.2, 0.12, 0.02), [0, cy + 1.8, z + 0.15], null, { noWear: true });
      [-1, 1].forEach(function (k) {
        b.add('root', 'cloth', C('evaSuit'), bx(0.12, 0.62, 0.14, 0.03), [k * 0.3, cy + 1.22, z], [0, 0, k * 0.08]);     // arms
        b.add('root', 'cloth', C('evaSuit'), bx(0.16, 0.9, 0.18, 0.03), [k * 0.12, cy + 0.5, z]);                       // legs
        b.add('root', 'steel', C('frame'), bx(0.16, 0.1, 0.26), [k * 0.12, cy + 0.05, z + 0.03]);                      // boots
      });
    } else if (seed % 3 === 1) { // a helmet left on the floor, visor up
      b.add('root', 'polymer', C('evaSuit'), bx(0.28, 0.28, 0.3, 0.07), [0.28, cy + 0.14, D / 2 - 0.28], [0, 0.5, 0]);
      b.add('root', 'glass', C('glass'), bx(0.2, 0.13, 0.02), [0.28 + Math.sin(0.5) * 0.15, cy + 0.16, D / 2 - 0.28 + Math.cos(0.5) * 0.15], [0, 0.5, 0], { noWear: true });
    }
  }
  // ================= Pew (W 3.0 long, D 0.7, H 0.95; seat faces +z; chapel-01, no wood): cream steel ends, slotted steel seat and back =====
  function pew(b, W, H, D, def, seed) {
    var sh = 0.45, et = 0.06;
    [-1, 1].forEach(function (k) {
      var x = k * (W / 2 - et / 2);
      b.add('root', 'paint', C('pewCream'), bx(et, H - 0.12, D - 0.06, 0.02), [x, (H - 0.12) / 2, -0.03]);               // end panel
      b.add('root', 'paint', C('pewCream'), cylX(0.12, et, 8), [x, H - 0.12, -D / 2 + 0.15]);                           // its rounded top at the back
      b.add('root', 'paint', C('pewCream'), bx(et, 0.12, 0.3), [x, H - 0.06 - 0.06, -0.05]);
    });
    for (var i = 0; i < 4; i++) b.add('root', 'steel', C('steel'), bx(W - 2 * et, 0.025, 0.1), [0, sh, D / 2 - 0.12 - i * 0.12]); // seat slats
    for (var j = 0; j < 3; j++) b.add('root', 'steel', C('steel'), bx(W - 2 * et, 0.1, 0.025), [0, sh + 0.16 + j * 0.13, -D / 2 + 0.1 - j * 0.025], [-0.18, 0, 0]); // back slats
    b.add('root', 'steel', C('frame'), bx(W - 2 * et, 0.05, 0.05), [0, sh - 0.05, 0]);                                  // rail under the seat
    b.add('root', 'paint', C('pewCream'), bx(0.05, sh - 0.05, D - 0.25), [0, (sh - 0.05) / 2, -0.05]);                 // middle support
    b.add('root', 'steel', C('frame'), bx(W - 2 * et, 0.03, 0.05), [0, 0.12, D / 2 - 0.08]);                            // kneeler bar
  }
  // ================= Altar (W 3.0 long, D 1.2, H 1.1; chapel-01): a long cream slab on a set-back plinth, a faded cloth runner =====
  function altar(b, W, H, D, def, seed) {
    var st = 0.1;
    b.add('root', 'paint', C('pewCream'), bx(W, st, D, 0.02), [0, H - st / 2, 0]);                                      // the slab
    b.add('root', 'steel', C('frame'), bx(W - 0.3, H - st - 0.08, D - 0.35, 0.01), [0, 0.08 + (H - st - 0.08) / 2, 0]); // plinth body
    b.add('root', 'paint', C('pewCream'), bx(W - 0.2, 0.08, D - 0.25, 0.01), [0, 0.04, 0]);                             // its base
    line(b, 'steelBright', bx(W - 0.32, 0.02, 0.006), [0, H - st - 0.12, (D - 0.35) / 2 + 0.004]);
    var rw = 0.5, hang = 0.45, rx = (seed % 2 ? 1 : -1) * 0.12;                                                         // the runner along the slab, over both ends
    b.add('root', 'cloth', C('altarRunner'), bx(W + 0.02, 0.008, rw), [rx * 0.2, H + 0.004, 0], null, { noWear: true });
    [-1, 1].forEach(function (k) { b.add('root', 'cloth', C('altarRunner'), bx(0.008, hang, rw), [k * (W / 2 + 0.006), H - hang / 2, 0], null, { noWear: true }); });
  }
  // ================= Portable generator (W 0.7, D 0.45, H 0.55; the hidden store): a tube cage, an engine, a red tank, pull start =====
  function portableGen(b, W, H, D, def, seed) {
    var c = 0.025;
    [-1, 1].forEach(function (k) {
      [-1, 1].forEach(function (q) { b.add('root', 'steel', C('frame'), bx(c, H - 0.02, c), [k * (W / 2 - c / 2), (H - 0.02) / 2, q * (D / 2 - c / 2)]); });
      b.add('root', 'steel', C('frame'), bx(c, c, D), [k * (W / 2 - c / 2), H - c / 2, 0]); b.add('root', 'steel', C('frame'), bx(c, c, D), [k * (W / 2 - c / 2), c / 2, 0]);
    });
    [-1, 1].forEach(function (q) { b.add('root', 'steel', C('frame'), bx(W, c, c), [0, H - c / 2, q * (D / 2 - c / 2)]); });
    b.add('root', 'steel', C('engine'), bx(W * 0.45, H * 0.45, D * 0.7, 0.02), [-W * 0.18, 0.03 + H * 0.225, 0]);       // engine block
    b.add('root', 'steel', C('electric'), bx(W * 0.3, H * 0.4, D * 0.7, 0.02), [W * 0.25, 0.03 + H * 0.2, 0]);         // alternator, sockets
    b.add('root', 'plastic', C('black'), bx(0.05, 0.05, 0.01), [W * 0.2, 0.03 + H * 0.25, D * 0.35 + 0.005]); b.add('root', 'plastic', C('black'), bx(0.05, 0.05, 0.01), [W * 0.32, 0.03 + H * 0.25, D * 0.35 + 0.005]);
    b.add('root', 'paint', C('genRed'), bx(W * 0.78, H * 0.28, D * 0.78, 0.04), [0, H * 0.67, 0]);                     // fuel tank
    b.add('root', 'steel', C('black'), cylY(0.035, 0.04, 7), [W * 0.15, H * 0.83, 0]);                                  // its cap
    b.add('root', 'steel', C('exhaust'), cylX(0.05, W * 0.3, 7), [-W * 0.18, H * 0.3, -D / 2 + 0.06]);                  // muffler
    b.add('root', 'plastic', C('black'), bx(0.08, 0.025, 0.025), [-W * 0.4, H * 0.32, D / 2 - 0.04]);                    // pull handle
  }
  // ================= Pallet jack (W 0.7, D 1.6, H 1.2; the forks to the back -z, the handle up at the front; the hidden store) =====
  function palletJack(b, W, H, D, def, seed) {
    var fz0 = -D / 2 + 0.02, fz1 = D / 2 - 0.42, fw = 0.16;
    [-1, 1].forEach(function (k) {
      var x = k * (W / 2 - fw / 2 - 0.02);
      b.add('root', 'paint', C('hazard'), bx(fw, 0.07, fz1 - fz0, 0.01), [x, 0.085, (fz0 + fz1) / 2]);                  // fork
      b.add('root', 'steel', C('dark'), cylX(0.035, 0.08, 6), [x, 0.035, fz0 + 0.1]);                                     // tip roller
    });
    b.add('root', 'paint', C('hazard'), bx(W - 0.04, 0.25, 0.2, 0.02), [0, 0.14, fz1 + 0.08]);                          // body
    b.add('root', 'steel', C('steelBright'), cylY(0.05, 0.3, 8), [0, 0.38, fz1 + 0.14]);                                 // hydraulic pump
    b.add('root', 'steel', C('dark'), cylX(0.08, 0.1, 8), [0, 0.08, fz1 + 0.22]);                                       // steer wheels
    var hz0 = fz1 + 0.16, hz1 = D / 2 - 0.05;                                                                           // the handle, raised and leaning out
    seg(b, 'steel', 'hazard', [0, 0.5, hz0], [0, H - 0.1, hz1], 0.04);
    seg(b, 'steel', 'hazard', [-0.18, H - 0.1, hz1], [0.18, H - 0.1, hz1], 0.035);
    [-1, 1].forEach(function (k) { seg(b, 'steel', 'hazard', [0, H - 0.25, hz1 - 0.04], [k * 0.18, H - 0.1, hz1], 0.03); });
    b.add('root', 'plastic', C('black'), cylX(0.022, 0.36, 6), [0, H - 0.1, hz1]);                                       // grips
  }
  // ================= Fuel can (W 0.35, D 0.2, H 0.45; the hidden store): a red polymer jerry can =====
  function fuelCan(b, W, H, D, def, seed) {
    var bh = H - 0.08;
    b.add('root', 'polymer', C('fuelRed'), bx(W, bh, D, 0.025), [0, bh / 2, 0]);
    [-1, 1].forEach(function (k) {                                                                                       // the X pressed in each side
      [-1, 1].forEach(function (q) { b.add('root', 'polymer', C('fuelRedDark'), bx(W * 0.9, 0.02, 0.006), [0, bh / 2, k * (D / 2 + 0.002)], [0, 0, q * 0.85]); });
    });
    [-0.09, 0, 0.09].forEach(function (x) { b.add('root', 'polymer', C('fuelRed'), bx(0.025, 0.07, 0.03), [x, bh + 0.035, 0]); }); // three handle bars
    b.add('root', 'polymer', C('fuelRed'), bx(0.2, 0.025, 0.035), [0, bh + 0.07, 0]);
    b.add('root', 'polymer', C('black'), cylY(0.025, 0.04, 6), [W / 2 - 0.05, bh + 0.02, 0], [0, 0, -0.5]);               // spout cap
  }

  var NOTE4 = ' The look comes from def.look, else CONFIG.propModels.asclepiusLook. Asclepius A4 (2026-11-23), three looks to pick from.';
  var ONE4 = ' Asclepius A4 (2026-11-23), one look (R1330 C).';
  function one(fn) { return function (b, W, H, D, def) { return fn(b, W, H, D, def || {}, seedOf(def)) || {}; }; }
  PropLook.define('workshopBench', make(WORKBENCH, 'workshopBench'), { name: 'Workshop bench', note: 'Workshops (R1160, basement-01): A a steel bench with a drawer pedestal (one drawer pulled out), a pegboard of tools with gaps, a shelf of test gear over it, a vice and loose parts, B a rolling tube-frame bench on castors, a lower shelf of blue bins, stacked test gear, a desk lamp, a cable over the edge, C wrecked: a front leg snapped so the top slopes to that end, the pegboard hanging off one hook, tools, parts and the scope on the floor.' + NOTE4 });
  PropLook.define('messBench', one(messBench), { name: 'Mess bench', note: 'Mess (mess-01): a plain steel bench, three slats, a rail under, T legs on floor plates with bolts.' + ONE4 });
  PropLook.define('gymBench', one(gymBench), { name: 'Gym bench', note: 'Gym and Suit-up Room (gym-02): a worn orange padded top on a steel frame and two steel posts with foot plates; some pads split.' + ONE4 });
  PropLook.define('treadmill', one(treadmill), { name: 'Treadmill', note: 'Gym (gym-01): a grey-white deck with a black belt, a motor hood with a red line, two uprights leaning back, handrails, a console with a dead screen. You face the console (the front).' + ONE4 });
  PropLook.define('weightRack', one(weightRack), { name: 'Weight rack', note: 'Gym (gym-01): a power rack of four steel posts, red J-hooks holding a loaded bar, plate pegs on the outer sides, plates and a dumbbell on the floor.' + ONE4 });
  PropLook.define('suitPod', one(suitPod), { name: 'Suit pod', note: 'Gym and Suit-up Room (gym-02): an open booth, pale shell with orange front edges and strips, a dead READY panel, a dark suit frame inside. One in three still holds a suit; some have a helmet on the floor; the rest are empty.' + ONE4 });
  PropLook.define('pew', one(pew), { name: 'Pew (metal)', note: 'Chapel (chapel-01, chapel-02; no wood): cream painted steel ends with a rounded back corner, a slotted steel seat and back, a kneeler bar. Faces the front.' + ONE4 });
  PropLook.define('altar', one(altar), { name: 'Altar', note: 'Chapel (chapel-01): a long cream slab on a set-back steel plinth with a bright line, a faded maroon runner along it hanging over both ends.' + ONE4 });
  PropLook.define('portableGen', one(portableGen), { name: 'Portable generator', note: 'Hidden store: a tube cage, a dark engine block, a grey alternator with two sockets, a red fuel tank and cap, a muffler at the back, a pull handle.' + ONE4 });
  PropLook.define('palletJack', one(palletJack), { name: 'Pallet jack', note: 'Hidden store: two yellow forks to the back, the pump body and steer wheels at the front, the handle raised and leaning out with a T grip.' + ONE4 });
  PropLook.define('fuelCan', one(fuelCan), { name: 'Fuel can', note: 'Hidden store: a red polymer jerry can, an X pressed in each side, three handle bars, a black spout cap.' + ONE4 });
  PropLook.asclepiusTypes = ['hospitalBed', 'privacyCurtain', 'seatRow', 'medCabinet', 'departureBoard', 'doorNumber', 'planterOvergrown', 'planter', 'turnstile', 'displayTower', 'curvedBench',
    'workshopBench', 'messBench', 'gymBench', 'treadmill', 'weightRack', 'suitPod', 'pew', 'altar', 'portableGen', 'palletJack', 'fuelCan'];
})();
