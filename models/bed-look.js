// BedLook (2026-11-19, Laurent: "Let's make a prop for a bunk bed, and another for a regular bed"). Models for the BluuPrints
// "Bed" prop (type 'bed', 1.0 x 2.1 x 0.6 m; the Brig's 1.2 x 1.6 x 0.5) and a new "Bunk bed" prop (type 'bunkBed',
// 1.0 x 2.0 x 1.7 m, furnishing plan A1: "Bunk bed, metal frame, ladder", refs 9 and 13). Before this the game drew every
// bed as a plain box. Three looks each to pick from (R813), Claude's proposal in the station's style (pale ship panel,
// gunmetal, dead cyan lines, worn fabric; no wood):
//   bed A  crew berth: a closed steel base with two drawers, a low headboard panel, mattress, blanket, pillow
//   bed B  tubular cot: a steel tube frame on four legs with castors, a half side rail, mattress, folded blanket
//   bed C  bunker cot: an angle-iron frame with webbing straps, the mattress slid half off, a blanket down to the floor
//   bunk A tubular bunk: four round posts, two decks, a guard rail on the top deck, a ladder at the foot
//   bunk B enclosed berth: pale panel ends and roof round two decks, a reading light, a half-drawn curtain on the lower berth
//   bunk C bunker bunk: square angle-iron posts, webbing decks, the top deck bare, a ladder welded to the head end
// Which look: def.look ('A', 'B', 'C'), else CONFIG.propModels.bedLook / bunkLook. Same build rules as cover-props.js (origin at
// the floor, front = +z = the foot end, sized from the footprint, turned by facing or yaw; solid = the footprint box). A
// footprint wider than long (the Brig's beds) is drawn along x. Budget CONFIG.propModels.budget.
(function () {
  if (typeof PropLook === 'undefined' || !PropLook.define) return;
  var PI = Math.PI, K = PropLook.kit, C = K.C, bx = K.bx, cylY = K.cylY, cylX = K.cylX, cylZ = K.cylZ;
  function seedOf(def) { var s = 0; String((def && def.id) || '').split('').forEach(function (ch) { s = (s * 31 + ch.charCodeAt(0)) % 997; }); return s; }
  function deadLine(b, w, pos, alongZ) { b.add('root', 'paint', C('accent'), alongZ ? bx(0.012, 0.012, w) : bx(w, 0.012, 0.012), pos, null, { noWear: true }); }
  // soft things: mattress (top at y), blanket over the foot part with one side hanging down, pillow at the head
  function mattress(b, w, len, t, y, z, col, rot) { b.add('root', 'cloth', C(col || 'mattress'), bx(w, t, len, Math.min(0.04, t * 0.3)), [0, y - t / 2, z || 0], rot); }
  function blanket(b, w, len, y, z, side, drop, col) {
    var t = 0.025;
    b.add('root', 'cloth', C(col || 'blanket'), bx(w + 0.04, t, len, 0.01), [0, y + t / 2, z], [0.0, 0.03 * side, 0]);
    if (drop > 0.05) b.add('root', 'cloth', C(col || 'blanket'), bx(0.02, drop, len * 0.9, 0.008), [side * (w / 2 + 0.03), y - drop / 2 + 0.01, z], [0, 0, 0.06 * side]);
  }
  function pillow(b, w, y, z, rot) { b.add('root', 'cloth', C('pillow'), bx(Math.min(0.6, w * 0.65), 0.1, 0.36, 0.04), [0, y + 0.05, z], rot || [0.12, 0.05, 0]); }
  function ladder(b, x, z0, y0, y1, n, colour, square) { // an upright ladder across an end of the bed (rails at x +- 0.18, in the plane z0), rungs from y0 to y1
    [-1, 1].forEach(function (s) {
      var g = square ? bx(0.035, y1 - y0, 0.035) : cylY(0.016, y1 - y0, 5);
      b.add('root', 'steel', C(colour), g, [x + s * 0.18, y0 + (y1 - y0) / 2, z0]);
    });
    for (var i = 1; i <= n; i++) b.add('root', 'steel', C(colour), square ? bx(0.36, 0.025, 0.025) : cylX(0.012, 0.36, 4), [x, y0 + i * (y1 - y0) / (n + 1), z0]);
  }
  // A footprint wider than it is long (W > D) is built along z with the sizes swapped and turned a quarter in after()
  function frame(W, D) { return W > D * 1.05 ? { w: D, len: W, turn: true } : { w: W, len: D, turn: false }; }
  function done(f, after) { return { after: function (model) { if (after) after(model); if (f.turn) model.rotation.y = PI / 2; } }; }

  var BED = {
    // ---------- A: crew berth, closed base with drawers ----------
    A: function (b, w, len, H, seed) {
      var deck = Math.max(0.24, H * 0.62), mt = Math.min(0.14, H - deck - 0.02), hz = -len / 2;
      b.add('root', 'steel', C('dark'), bx(w - 0.08, 0.07, len - 0.1), [0, 0.035, 0.02]);                          // recessed plinth
      b.add('root', 'paint', C('cabinetTall'), bx(w - 0.02, deck - 0.1, len - 0.08, 0.01), [0, 0.07 + (deck - 0.1) / 2, 0.02]); // storage base
      [0.25, -0.25].forEach(function (k) {                                                                          // two drawers on the +x side
        b.add('root', 'paint', C('cabinetTall'), bx(0.012, deck - 0.16, len * 0.42, 0.004), [w / 2 + 0.002, 0.07 + (deck - 0.1) / 2, k * len + 0.02]);
        b.add('root', 'steel', C('steel'), bx(0.02, 0.02, 0.2), [w / 2 + 0.014, deck - 0.08, k * len + 0.02]);
      });
      b.add('root', 'steel', C('sciTrim'), bx(w, 0.03, len - 0.04), [0, deck - 0.015, 0.02]);                     // deck
      b.add('root', 'paint', C('sciShell'), bx(w + 0.02, H - 0.02, 0.06, 0.012), [0, (H - 0.02) / 2, hz + 0.03]);  // headboard panel
      b.add('root', 'steel', C('sciTrim'), bx(w + 0.03, 0.03, 0.07), [0, H - 0.015, hz + 0.03]);                   // its cap
      deadLine(b, w - 0.1, [0, H * 0.55, hz + 0.062]);
      mattress(b, w - 0.06, len - 0.12, mt, deck + mt, 0.04);
      blanket(b, w - 0.06, len * 0.55, deck + mt, len * 0.2, seed % 2 ? 1 : -1, mt + 0.14);
      pillow(b, w, deck + mt, hz + 0.3);
    },
    // ---------- B: tubular cot on castors ----------
    B: function (b, w, len, H, seed) {
      var deck = Math.max(0.26, H * 0.66), mt = Math.min(0.12, H - deck - 0.01), r = 0.022, hz = -len / 2, legH = deck - 0.06;
      [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(function (q) {
        var x = q[0] * (w / 2 - 0.04), z = q[1] * (len / 2 - 0.04);
        b.add('root', 'steel', C('steelBright'), cylY(r, legH - 0.08, 5), [x, 0.08 + (legH - 0.08) / 2, z]);       // leg
        b.add('root', 'polymer', C('black'), bx(0.03, 0.08, 0.08), [x, 0.04, z]);                                    // castor wheel
      });
      [-1, 1].forEach(function (s) { b.add('root', 'steel', C('steelBright'), cylZ(r, len - 0.04, 5), [s * (w / 2 - 0.04), legH, 0]); }); // side rails
      [-1, 1].forEach(function (s) { b.add('root', 'steel', C('steelBright'), cylX(r, w - 0.04, 5), [0, legH, s * (len / 2 - 0.04)]); });  // end rails
      b.add('root', 'steel', C('frame'), bx(w - 0.1, 0.02, len - 0.1), [0, legH + 0.01, 0]);                       // deck plate
      b.add('root', 'paint', C('sciShell'), bx(w - 0.04, H - legH - 0.02, 0.04, 0.01), [0, legH + (H - legH) / 2, hz + 0.04]); // head panel
      var rs = seed % 2 ? 1 : -1, rl = len * 0.45, ry = deck + mt + 0.05;                                         // half side rail, head half, one side
      b.add('root', 'steel', C('steelBright'), cylZ(0.015, rl, 5), [rs * (w / 2 - 0.03), Math.min(H, ry), hz + 0.12 + rl / 2]);
      [0.2, 0.8].forEach(function (k) { b.add('root', 'steel', C('steelBright'), cylY(0.012, Math.min(H, ry) - legH, 4), [rs * (w / 2 - 0.03), (legH + Math.min(H, ry)) / 2, hz + 0.12 + rl * k]); });
      mattress(b, w - 0.1, len - 0.12, mt, deck + mt, 0, 'mattress');
      b.add('root', 'cloth', C('blanket'), bx(w - 0.16, 0.08, 0.36, 0.02), [0, deck + mt + 0.04, len / 2 - 0.3]);     // folded blanket at the foot
      pillow(b, w, deck + mt, hz + 0.3, [0.08, 0, 0]);
    },
    // ---------- C: bunker cot, angle iron and webbing, the mattress slid half off ----------
    C: function (b, w, len, H, seed) {
      var deck = Math.max(0.24, H * 0.6), side = seed % 2 ? 1 : -1;
      [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(function (q) { b.add('root', 'rusty', C('frame'), bx(0.04, deck, 0.04), [q[0] * (w / 2 - 0.02), deck / 2, q[1] * (len / 2 - 0.02)]); });
      [-1, 1].forEach(function (s) {
        b.add('root', 'rusty', C('frame'), bx(0.04, 0.04, len), [s * (w / 2 - 0.02), deck - 0.02, 0]);             // long angle irons
        b.add('root', 'rusty', C('frame'), bx(w, 0.04, 0.04), [0, deck - 0.02, s * (len / 2 - 0.02)]);
        b.add('root', 'rusty', C('frame'), bx(0.03, 0.03, len - 0.08), [s * (w / 2 - 0.02), 0.12, 0]);             // low stretcher
      });
      for (var i = 0; i < 6; i++) b.add('root', 'cloth', C('webbing'), bx(w - 0.08, 0.008, 0.07), [0, deck - 0.01, -len / 2 + 0.2 + i * (len - 0.4) / 5]); // webbing straps
      var mt = Math.min(0.1, H - deck), mz = 0.08;
      mattress(b, w - 0.12, len - 0.2, mt, deck + mt, mz, 'blanketB', [0, 0.06 * side, -0.05 * side]);             // olive mattress, slid and tilted
      b.add('root', 'cloth', C('blanket'), bx(0.02, deck + mt - 0.02, len * 0.5, 0.008), [side * (w / 2 + 0.06), (deck + mt) / 2, 0.15], [0, 0.08, 0.1 * side]); // blanket down to the floor
      b.add('root', 'cloth', C('blanket'), bx(w * 0.4, 0.03, len * 0.5, 0.01), [side * w * 0.12, deck + mt + 0.01, 0.15], [0, 0.1, 0]);
      pillow(b, w, deck + mt, -len / 2 + 0.3, [0.2, 0.3 * side, 0.1]);
    }
  };

  var BUNK = {
    // ---------- A: tubular bunk, ladder at the foot ----------
    A: function (b, w, len, H, seed) {
      var r = 0.024, lo = 0.32, hi = Math.max(lo + 0.75, H - 0.42), mt = 0.12;
      [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(function (q) { b.add('root', 'steel', C('steelBright'), cylY(r, H, 5), [q[0] * (w / 2 - 0.03), H / 2, q[1] * (len / 2 - 0.03)]); }); // posts
      [lo, hi].forEach(function (y) {
        [-1, 1].forEach(function (s) { b.add('root', 'steel', C('steelBright'), cylZ(r * 0.8, len - 0.06, 5), [s * (w / 2 - 0.03), y, 0]); });
        b.add('root', 'steel', C('frame'), bx(w - 0.08, 0.025, len - 0.08), [0, y + 0.012, 0]);                     // deck plates
      });
      [-1, 1].forEach(function (s) { b.add('root', 'steel', C('steelBright'), cylX(r * 0.8, w - 0.06, 5), [0, H - 0.03, s * (len / 2 - 0.03)]); }); // top end bars
      var gs = seed % 2 ? 1 : -1;
      b.add('root', 'steel', C('steelBright'), cylZ(0.016, len * 0.55, 5), [gs * (w / 2 - 0.03), hi + 0.26, -len * 0.2]); // guard rail, head half
      b.add('root', 'steel', C('steelBright'), cylY(0.014, 0.26, 4), [gs * (w / 2 - 0.03), hi + 0.13, len * 0.07]);
      ladder(b, 0, len / 2 - 0.03, lo - 0.25, hi + 0.12, 3, 'steelBright');                                    // ladder at the foot end
      mattress(b, w - 0.1, len - 0.12, mt, lo + 0.025 + mt, 0);
      mattress(b, w - 0.1, len - 0.12, mt, hi + 0.025 + mt, 0);
      blanket(b, w - 0.1, len * 0.55, lo + 0.025 + mt, len * 0.15, -gs, 0.18);
      b.add('root', 'cloth', C('blanketB'), cylX(0.08, w - 0.2, 5), [0, hi + 0.025 + mt + 0.08, len / 2 - 0.3]);    // rolled blanket up top
      pillow(b, w, lo + 0.025 + mt, -len / 2 + 0.3); pillow(b, w, hi + 0.025 + mt, -len / 2 + 0.3, [0.05, -0.1, 0]);
    },
    // ---------- B: enclosed berth, panel ends and roof ----------
    B: function (b, w, len, H, seed) {
      var t = 0.05, lo = 0.3, hi = Math.max(lo + 0.75, H * 0.58), mt = 0.12;
      [-1, 1].forEach(function (s) { b.add('root', 'paint', C('sciShell'), bx(w, H, t, 0.012), [0, H / 2, s * (len / 2 - t / 2)]); }); // end panels
      b.add('root', 'paint', C('sciShell'), bx(w, t, len, 0.012), [0, H - t / 2, 0]);                              // roof
      b.add('root', 'steel', C('sciTrim'), bx(w - 0.02, lo, len - 2 * t), [0, lo / 2, 0]);                        // base
      b.add('root', 'steel', C('sciTrim'), bx(w - 0.02, 0.06, len - 2 * t), [0, hi - 0.03, 0]);                   // upper deck
      b.add('root', 'steel', C('sciTrim'), bx(0.06, H - lo - 0.05, len - 2 * t, 0.01), [-(w / 2 - 0.03), lo + (H - lo - 0.05) / 2, 0]); // back panel (the wall side, -x)
      [lo, hi].forEach(function (y) { deadLine(b, len - 2 * t - 0.1, [w / 2 - 0.01, y - 0.04, 0], true); });       // dead cyan line on each deck edge
      b.add('root', 'polymer', C('lampShade'), bx(0.12, 0.04, 0.08), [-(w / 2 - 0.1), hi - 0.1, -len / 2 + 0.25]);  // reading light under the top deck
      mattress(b, w - 0.12, len - 2 * t - 0.04, mt, lo + mt, 0);
      mattress(b, w - 0.12, len - 2 * t - 0.04, mt, hi + mt, 0);
      blanket(b, w - 0.12, len * 0.5, hi + mt, len * 0.15, 1, 0.1, 'blanketB');
      pillow(b, w, lo + mt, -len / 2 + 0.3); pillow(b, w, hi + mt, -len / 2 + 0.3);
      // curtain on the lower berth, half drawn toward the head (+x front edge), on a rod under the top deck
      b.add('root', 'steel', C('steel'), cylZ(0.008, len - 2 * t, 5), [w / 2 - 0.02, hi - 0.08, 0]);
      b.add('root', 'cloth', C('curtain'), bx(0.015, hi - lo - 0.12, len * 0.4, 0.004), [w / 2 - 0.02, lo + (hi - lo) / 2 - 0.02, -len * 0.27], [0, 0, 0.02]);
    },
    // ---------- C: bunker bunk, square angle-iron posts, top deck bare ----------
    C: function (b, w, len, H, seed) {
      var lo = 0.3, hi = Math.max(lo + 0.75, H - 0.4), p = 0.045;
      [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(function (q) { b.add('root', 'rusty', C('frame'), bx(p, H, p), [q[0] * (w / 2 - p / 2), H / 2, q[1] * (len / 2 - p / 2)]); });
      [lo, hi].forEach(function (y) {
        [-1, 1].forEach(function (s) {
          b.add('root', 'rusty', C('frame'), bx(0.04, 0.04, len), [s * (w / 2 - 0.02), y - 0.02, 0]);
          b.add('root', 'rusty', C('frame'), bx(w, 0.04, 0.04), [0, y - 0.02, s * (len / 2 - 0.02)]);
        });
        for (var i = 0; i < 5; i++) b.add('root', 'cloth', C('webbing'), bx(w - 0.08, 0.008, 0.07), [0, y - 0.01, -len / 2 + 0.22 + i * (len - 0.44) / 4]);
      });
      ladder(b, 0, -len / 2 + p / 2, 0.1, H - 0.05, 4, 'frame', true);                                          // welded to the head end
      var mt = 0.1, side = seed % 2 ? 1 : -1;
      mattress(b, w - 0.1, len - 0.12, mt, lo + mt, 0.02, 'blanketB', [0, 0.04 * side, 0]);
      b.add('root', 'cloth', C('blanket'), bx(w * 0.8, 0.05, len * 0.35, 0.02), [side * 0.05, lo + mt + 0.025, len * 0.18], [0, 0.25, 0.05]); // crumpled blanket
      b.add('root', 'cloth', C('blanket'), bx(0.02, 0.25, len * 0.3, 0.008), [side * (w / 2 + 0.03), lo + mt - 0.1, len * 0.2], [0, 0.1, 0.08 * side]);
      pillow(b, w, lo + mt, -len / 2 + 0.32, [0.15, 0.25, 0]);
      b.add('root', 'cloth', C('blanketB'), bx(w * 0.55, 0.06, 0.4, 0.02), [-side * 0.1, hi + 0.03, len / 2 - 0.35], [0, -0.3, 0]); // a folded blanket left on the bare top deck
    }
  };

  function make(table, cfgKey) {
    return function (b, W, H, D, def) {
      var look = String((def && def.look) || (CONFIG.propModels && CONFIG.propModels[cfgKey]) || 'A').toUpperCase().charAt(0), f = frame(W, D);
      (table[look] || table.A)(b, f.w, f.len, H, seedOf(def));
      return done(f);
    };
  }
  PropLook.define('bed', make(BED, 'bedLook'), { name: 'Bed', note: 'A single bed (three looks to pick from, R813): A crew berth with a closed drawer base and a low headboard panel, B tubular cot on castors with a half side rail, C bunker cot of angle iron and webbing with the mattress slid half off. Head at the back, foot at the front. The look comes from def.look, else CONFIG.propModels.bedLook.' });
  PropLook.define('bunkBed', make(BUNK, 'bunkLook'), { name: 'Bunk bed', note: 'Two beds stacked (furnishing plan A1; three looks to pick from, R813): A tubular bunk with a ladder at the foot and a guard rail on the top deck, B enclosed berth with panel ends, roof, a reading light and a half-drawn curtain, C bunker bunk of square angle iron with webbing decks, the top deck bare and a ladder welded to the head end. The look comes from def.look, else CONFIG.propModels.bunkLook.' });
  // ---------- Bunk bed on its side (2026-11-20, Laurent: "A sideways bunkbed, with the mattress on the floor") ----------
  // The bunk (same look as the standing ones: def.look, else bunkLook) knocked over onto its long side, built bare and turned a
  // quarter on a 'frame' pivot; its mattress, a blanket and the pillow lie on the floor beside its top end. Footprint W x D x H
  // (default 2.7 x 2.1 x 1.0): the frame takes the -x end (the bunk's height along x, its width = H up), the bedding the rest.
  // Solid: the frame only (the mattress on the floor is walked over). Bedding dropped from the frame: the 'cloth' parts except webbing and curtain.
  PropLook.define('bunkBedFallen', function (b, W, H, D, def) {
    var look = String((def && def.look) || (CONFIG.propModels && CONFIG.propModels.bunkLook) || 'A').toUpperCase().charAt(0), seed = seedOf(def);
    var bw = Math.min(1.0, H), len = Math.min(2.0, D - 0.06), bh = Math.max(1.3, Math.min(1.7, W - 0.95)), x0 = -W / 2;
    b.pivot('frame', 'root', [x0, bw / 2, 0]);
    var keep = [C('webbing'), C('curtain')], bare = {
      add: function (pv, kind, col, g, pos, rot, o) { if (kind === 'cloth' && keep.indexOf(col) < 0) return; b.add('frame', kind, col, g, pos, rot, o); },
      pivot: b.pivot
    };
    (BUNK[look] || BUNK.A)(bare, bw, len, bh, seed);
    // bedding on the floor beside the frame's top end
    var mx = x0 + bh + 0.04 + (W - bh - 0.04) / 2, mw = Math.min(0.9, W - bh - 0.1), side = seed % 2 ? 1 : -1, mcol = look === 'C' ? 'blanketB' : 'mattress';
    b.add('root', 'cloth', C(mcol), bx(mw, 0.1, len - 0.2, 0.03), [mx, 0.05, 0.04 * side], [0, 0.1 * side, 0]);                       // mattress, a little askew
    b.add('root', 'cloth', C('blanket'), bx(mw * 0.7, 0.035, len * 0.4, 0.012), [mx + 0.06 * side, 0.115, len * 0.18], [0, -0.3 * side, 0.04]); // crumpled blanket on it
    b.add('root', 'cloth', C('blanket'), bx(0.02, 0.1, len * 0.3, 0.008), [mx + (mw / 2 + 0.03), 0.05, len * 0.2], [0, 0.15, -0.5]);  // its edge down to the floor
    b.add('root', 'cloth', C('pillow'), bx(0.5, 0.1, 0.34, 0.04), [mx - 0.08 * side, 0.15, -len / 2 + 0.34], [0.06, 0.4 * side, 0]);      // pillow at the mattress's head
    return { solids: [{ x: x0 + bh / 2, z: 0, w: bh, d: len, h: bw }],
      after: function (model) { var f = model.userData.parts && model.userData.parts.frame; if (f) f.rotation.z = -PI / 2; } }; // the bunk's +x side down, its top end towards +x
  }, { name: 'Bunk bed on its side', note: 'A bunk bed knocked over onto its long side (same look as the standing bunks: def.look, else CONFIG.propModels.bunkLook), its decks standing upright; the mattress has fallen out onto the floor beside its top end, a crumpled blanket on it, one edge down to the floor, and the pillow at its head. Only the frame is solid (about 1 m high).' });

  PropLook.bedLooks = Object.keys(BED);
})();
