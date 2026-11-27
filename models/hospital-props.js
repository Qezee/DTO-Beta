// HospitalProps (2026-11-25, Laurent: the hospital prop set for Asclepius, asclepius-hospital-set-prompt.md and
// asclepius-hospital-set-plan.md; R1425 story: the Manglers got out, people fled, some barricaded and were broken through).
// H1, the flight set: gurney, wheelchair, IV stand, and their tipped or fallen versions (R1435 to R1444).
//   gurney           A transport stretcher: scissor frame on castors, white-teal deck, teal-grey pad, rails folded, push bar
//                    B tube trolley (medical-01): chrome legs on castors, a lower shelf with a folded blanket, a dark vinyl pad,
//                      the sheet bunched at the foot
//                    C left in flight: the stretcher with the pad slid askew, one rail up, a stained sheet hanging to the floor
//   gurneyTipped     the picked gurney look on its long side (the deck a low wall), a sheet on the floor; cover (R1444)
//   wheelchair       A steel hospital wheelchair: big rear wheels with spokes, black sling seat and back, armrests, footplates
//                    B teal transport chair: four small wheels, grey cushions, a push bar, one wide footplate
//                    C left behind: wheelchair A with a blanket over the seat and down to the floor, a footrest swung out,
//                      an armrest gone
//   wheelchairTipped the picked wheelchair look on its side, a wheel up; cover (R1444)
//   ivStand          five-leg castor base, a steel pole, a hook bar with a half-empty bag and its line, a small pump box
//                    (one look); not solid (R1439, a fixture)
//   ivStandFallen    the stand on the floor, its top end down, the bag burst beside it; an obstacle, not cover (R1444)
// Which look: def.look ('A', 'B', 'C'), else CONFIG.propModels.asclepiusLook[type]; a tipped version follows its standing
// type's pick. Performance (Laurent): no model reads def.id, so PropLook builds each look once and copies it (prop-look.js
// model cache). Colours: the Asclepius and Admin kit colours already in CONFIG.propModels.colours (shared materials, no new
// draw calls when a room's props merge). Origin at the floor, front = +z (the gurney's foot, the wheelchair's footrests).
(function () {
  if (typeof PropLook === 'undefined' || !PropLook.define) return;
  var PI = Math.PI, K = PropLook.kit, C = K.C, bx = K.bx, cylY = K.cylY, cylX = K.cylX, cylZ = K.cylZ, torus = K.torus;
  function lookOf(def, type) { var P = (CONFIG.propModels && CONFIG.propModels.asclepiusLook) || {}; return String((def && def.look) || P[type] || 'A').toUpperCase().charAt(0); }
  function seg(b, kind, col, p0, p1, t) { // a square bar from p0 to p1
    var d = new THREE.Vector3(p1[0] - p0[0], p1[1] - p0[1], p1[2] - p0[2]), L = d.length(); if (L < 1e-4) return;
    var g = bx(t, t, L), q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), d.clone().normalize());
    g.applyQuaternion(q); g.translate((p0[0] + p1[0]) / 2, (p0[1] + p1[1]) / 2, (p0[2] + p1[2]) / 2);
    b.add('root', kind, C(col), g, null, null, { noWear: true });
  }
  // A builder that turns everything added through it by `euler` ([x, y, z] rad), then sets it on the floor centred on the spot
  // (done(): call it before adding floor pieces straight to b in the final space). The tipped and fallen pieces are their
  // standing models rolled over this way: the same parts, one model per look.
  function tipper(b, euler) {
    var M = new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(euler[0], euler[1], euler[2])), list = [];
    var m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), one = new THREE.Vector3(1, 1, 1);
    return {
      add: function (pivot, kind, col, g, pos, rot, opts) {
        var p = pos || [0, 0, 0], r = rot || [0, 0, 0];
        m4.compose(new THREE.Vector3(p[0], p[1], p[2]), q.setFromEuler(e.set(r[0], r[1], r[2])), one);
        g.applyMatrix4(m4); g.applyMatrix4(M); list.push([pivot, kind, col, g, opts]);
      },
      done: function () {
        var box = new THREE.Box3(), gb = new THREE.Box3();
        list.forEach(function (a) { a[3].computeBoundingBox(); gb.copy(a[3].boundingBox); box.union(gb); });
        var cx = (box.min.x + box.max.x) / 2, cz = (box.min.z + box.max.z) / 2;
        list.forEach(function (a) { a[3].translate(-cx, -box.min.y, -cz); b.add(a[0], a[1], a[2], a[3], null, null, a[4]); });
        return { w: box.max.x - box.min.x, h: box.max.y - box.min.y, d: box.max.z - box.min.z };
      }
    };
  }
  function castor(b, x, z, top) { // a small dark wheel in a fork, its stem up to `top`
    b.add('root', 'steel', C('dark'), bx(0.035, 0.07, 0.065), [x, 0.035, z]);
    b.add('root', 'steel', C('frame'), bx(0.02, top - 0.07, 0.02), [x, 0.07 + (top - 0.07) / 2, z]);
  }

  // ================= Gurney (W across, D along z: head at -z, foot at +z; H to the push bar's top) =================
  function stretcher(b, W, H, D, o) { // looks A and C: o.slide (pad askew, sheet to the floor, stain), o.railUp
    var deckY = H - 0.16, side = o.side || 1;
    [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(function (k) { castor(b, k[0] * (W / 2 - 0.08), k[1] * (D / 2 - 0.2), 0.12); });
    [-1, 1].forEach(function (s) {
      b.add('root', 'steel', C('frame'), bx(0.04, 0.04, D - 0.3), [s * (W / 2 - 0.08), 0.13, 0]);                         // base rails
      b.add('root', 'steel', C('frame'), bx(W - 0.12, 0.03, 0.03), [0, 0.13, s * (D / 2 - 0.2)]);                         // base cross bars
      var x = s * (W / 2 - 0.12);                                                                                         // the scissor lift
      seg(b, 'steel', 'steel', [x, 0.15, -0.45], [x, deckY - 0.04, 0.45], 0.035);
      seg(b, 'steel', 'steel', [x, 0.15, 0.45], [x, deckY - 0.04, -0.45], 0.035);
      b.add('root', 'paint', C('medTeal'), bx(0.01, 0.03, D - 0.3), [s * (W / 2 - 0.035), deckY, 0], null, { noWear: true }); // teal side bands
    });
    b.add('root', 'paint', C('medWhite'), bx(W - 0.08, 0.05, D - 0.12), [0, deckY, 0]);                                  // the deck
    var top = deckY + 0.025, mt = 0.07, backL = 0.55, flatL = D - 0.2 - backL, hz = -D / 2 + 0.1 + backL;              // the pad: a flat foot part, a raised back part
    var a = o.slide ? 0.02 : 0.25, sx = o.slide ? side * 0.12 : 0, sr = o.slide ? side * 0.1 : 0;
    b.add('root', 'cloth', C('medMattress'), bx(W - 0.12, mt, flatL), [sx, top + mt / 2, hz + flatL / 2], [0, sr, 0]);
    b.add('root', 'cloth', C('medMattress'), bx(W - 0.12, mt, backL), [sx * 0.7, top + mt / 2 + Math.sin(a) * backL / 2, hz - Math.cos(a) * backL / 2], [a, sr * 0.7, 0]);
    b.add('root', 'cloth', C('sheet'), bx(W - 0.1, 0.015, flatL * 0.8), [sx, top + mt + 0.008, hz + flatL * 0.5], [0, sr, 0]);
    if (o.slide) {
      b.add('root', 'cloth', C('sheetStain'), bx(0.26, 0.004, 0.36), [sx - side * 0.05, top + mt + 0.018, hz + flatL * 0.35], [0, 0.5, 0], { noWear: true });
    }
    if (o.slide && !o.noDrape) { // not on the tipped gurney (its sheet lies on the floor beside it)
      var drop = top + mt - 0.12, ex = sx + side * (W / 2 + 0.02);                                                       // the sheet slipped off the side: a drape to the floor, a fold lying there
      b.add('root', 'cloth', C('sheet'), bx(0.012, drop, flatL * 0.45), [ex + side * 0.06, 0.12 + drop / 2, hz + flatL * 0.62], [0, sr * 0.5, -side * 0.13]);
      b.add('root', 'cloth', C('sheet'), bx(0.3, 0.014, flatL * 0.5), [ex + side * 0.2, 0.008, hz + flatL * 0.6], [0, 0.25 * side, 0]);
    }
    [-1, 1].forEach(function (s) {                                                                                       // side rails: folded down, one up in look C
      var up = o.railUp && s === -side, ry = up ? top + mt + 0.2 : deckY - 0.01, x = s * (W / 2 + 0.01);
      b.add('root', 'steel', C('steelBright'), cylZ(0.014, D * 0.55, 4), [x, ry, 0.05]);
      if (up) [-0.18, 0.28].forEach(function (z) { b.add('root', 'steel', C('steel'), cylY(0.01, ry - deckY, 4), [x, deckY + (ry - deckY) / 2, z]); });
    });
    pushBar(b, W, H, D, deckY);
  }
  function pushBar(b, W, H, D, deckY) { // the U bar at the head
    var z = -D / 2 + 0.03;
    [-1, 1].forEach(function (s) { b.add('root', 'steel', C('steelBright'), cylY(0.016, H - deckY, 4), [s * (W / 2 - 0.1), deckY + (H - deckY) / 2, z]); });
    b.add('root', 'steel', C('steelBright'), cylX(0.016, W - 0.2, 4), [0, H - 0.016, z]);
    b.add('root', 'plastic', C('black'), cylX(0.022, W * 0.4, 5), [0, H - 0.016, z]);                                   // the grip
  }
  var GURNEY = {
    A: function (b, W, H, D) { stretcher(b, W, H, D, {}); },
    B: function (b, W, H, D) { // tube trolley (medical-01)
      var deckY = H - 0.14;
      [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(function (k) {
        var x = k[0] * (W / 2 - 0.05), z = k[1] * (D / 2 - 0.08);
        castor(b, x, z, 0.1);
        b.add('root', 'steel', C('steelBright'), cylY(0.018, deckY - 0.1, 4), [x, 0.1 + (deckY - 0.1) / 2, z]);           // legs
      });
      [-1, 1].forEach(function (s) {
        b.add('root', 'steel', C('steelBright'), cylZ(0.018, D - 0.12, 4), [s * (W / 2 - 0.05), deckY, 0]);              // top rails
        b.add('root', 'steel', C('steelBright'), cylX(0.018, W - 0.1, 4), [0, deckY, s * (D / 2 - 0.08)]);
      });
      b.add('root', 'steel', C('frame'), bx(W - 0.1, 0.02, D - 0.2), [0, 0.26, 0]);                                       // lower shelf
      b.add('root', 'cloth', C('blanket'), bx(0.42, 0.08, 0.32), [0.05, 0.31, D * 0.22], [0, 0.15, 0]);                  // a folded blanket on it
      b.add('root', 'steel', C('frame'), bx(W - 0.08, 0.03, D - 0.1), [0, deckY + 0.02, 0]);                              // the deck
      var top = deckY + 0.035, mt = 0.05, backL = 0.5, flatL = D - 0.15 - backL, hz = -D / 2 + 0.075 + backL, a = 0.3;
      b.add('root', 'cloth', C('surgPad'), bx(W - 0.1, mt, flatL), [0, top + mt / 2, hz + flatL / 2]);                   // dark vinyl pad
      b.add('root', 'cloth', C('surgPad'), bx(W - 0.1, mt, backL), [0, top + mt / 2 + Math.sin(a) * backL / 2, hz - Math.cos(a) * backL / 2], [a, 0, 0]);
      b.add('root', 'cloth', C('sheet'), bx(W - 0.16, 0.07, 0.34), [0.02, top + mt + 0.035, D / 2 - 0.32], [0, -0.12, 0.04]); // the sheet bunched at the foot
      pushBar(b, W, H, D, deckY);
    },
    C: function (b, W, H, D, tip) { stretcher(b, W, H, D, { slide: true, railUp: true, side: 1, noDrape: tip }); }
  };
  function gurney(b, W, H, D, def) { (GURNEY[lookOf(def, 'gurney')] || GURNEY.A)(b, W, H, D); }
  // On its long side: the standing gurney (as wide as this piece is high, as high as this piece is wide) rolled a quarter
  // about its length, deck top to -x, castors to +x; a sheet on the floor beside it (inside the footprint)
  function gurneyTipped(b, W, H, D, def) {
    var t = tipper(b, [0, 0, PI / 2]);
    (GURNEY[lookOf(def, 'gurney')] || GURNEY.A)(t, Math.min(H, 0.7), Math.min(W, 0.95), D, true);
    var s = t.done();
    b.add('root', 'cloth', C('sheet'), bx(0.5, 0.012, 0.8), [-s.w / 2 + 0.3, 0.006, D * 0.18], [0, 0.3, 0]);
    return {};
  }

  // ================= Wheelchair (W across, D along z: footrests at +z, push handles at -z) =================
  function bigWheel(b, x, y, z) { // tyre and two crossed spokes (the hub is where they cross)
    b.add('root', 'plastic', C('black'), torus(y - 0.02, 0.022, 3, 10), [x, y, z], [0, PI / 2, 0]);
    [PI / 4, -PI / 4].forEach(function (r) { b.add('root', 'steel', C('steel'), bx(0.012, (y - 0.03) * 2, 0.014), [x, y, z], [r, 0, 0], { noWear: true }); });
  }
  function smallWheel(b, x, y, z, r) { b.add('root', 'plastic', C('black'), cylX(r, 0.03, 6), [x, r, z]); b.add('root', 'steel', C('frame'), bx(0.02, y - r, 0.02), [x, r + (y - r) / 2, z]); }
  function steelChair(b, W, H, D, o) { // looks A and C
    var seatY = 0.5, armY = 0.7, wr = 0.3, fx = W / 2 - 0.09, fz = D / 2 - 0.22;
    [-1, 1].forEach(function (s) {
      var x = s * fx;
      bigWheel(b, s * (W / 2 - 0.025), wr, -0.12);
      smallWheel(b, s * (W / 2 - 0.1), 0.2, fz, 0.065);
      b.add('root', 'steel', C('steelBright'), cylZ(0.014, 0.52, 4), [x, seatY, 0.02]);                                    // seat rail
      seg(b, 'steel', 'steelBright', [x, 0.2, fz], [x, seatY, fz - 0.02], 0.026);                                          // front upright
      b.add('root', 'steel', C('steelBright'), cylY(0.014, H - 0.07 - 0.2, 4), [x, 0.2 + (H - 0.27) / 2, -0.22]);         // back upright
      seg(b, 'plastic', 'black', [x, H - 0.07, -0.22], [x, H - 0.03, -0.34], 0.03);                                       // handle bent back, its grip
      if (!(o.noArm && s === 1)) {
        b.add('root', 'plastic', C('black'), bx(0.05, 0.035, 0.36), [x, armY, -0.02]);                                     // armrest pad
        b.add('root', 'steel', C('steel'), cylY(0.012, armY - seatY, 4), [x, seatY + (armY - seatY) / 2, 0.12]);
      }
      var out = o.swing && s === 1, ang = out ? 0.9 : 0;                                                                  // footrest hanger and plate (C: one swung out)
      var hx = x + Math.sin(ang) * 0.17 * s, hz = fz + Math.cos(ang) * 0.17;
      seg(b, 'steel', 'steel', [x, seatY - 0.02, fz - 0.02], [hx, 0.13, hz], 0.022);
      b.add('root', 'plastic', C('black'), bx(0.17, 0.012, 0.12), [hx - s * 0.09 * Math.cos(ang), 0.12, hz + 0.02], [0, s * ang, 0]);
    });
    seg(b, 'steel', 'steel', [-fx, 0.22, 0.02], [fx, seatY - 0.02, 0.02], 0.02);                                         // cross brace
    b.add('root', 'cloth', C('black'), bx(W - 0.2, 0.02, 0.46), [0, seatY + 0.005, 0.03]);                                // sling seat
    b.add('root', 'cloth', C('black'), bx(W - 0.2, 0.38, 0.02), [0, seatY + 0.26, -0.24], [-0.1, 0, 0]);                  // sling back
    if (o.blanket) {                                                                                                       // a blanket over the seat and down the front to the floor
      b.add('root', 'cloth', C('blanket'), bx(W - 0.16, 0.02, 0.44), [0.02, seatY + 0.03, 0.04], [0, 0.06, 0]);
      b.add('root', 'cloth', C('blanket'), bx(W - 0.22, seatY + 0.02, 0.018), [0.03, (seatY + 0.02) / 2, 0.27], [-0.08, 0.06, 0]);
      b.add('root', 'cloth', C('blanket'), bx(W - 0.26, 0.015, 0.3), [0.04, 0.008, 0.42]);
    }
  }
  var CHAIR = {
    A: function (b, W, H, D) { steelChair(b, W, H, D, {}); },
    B: function (b, W, H, D) { // teal transport chair
      var seatY = 0.5, fx = W / 2 - 0.07, fz = D / 2 - 0.22;
      [-1, 1].forEach(function (s) {
        var x = s * fx;
        smallWheel(b, s * (W / 2 - 0.04), 0.22, -0.2, 0.1);                                                               // rear wheels
        smallWheel(b, s * (W / 2 - 0.08), 0.2, fz, 0.065);
        seg(b, 'paint', 'medTeal', [x, 0.2, -0.2], [x, 0.2, fz], 0.03);                                                    // lower rail
        seg(b, 'paint', 'medTeal', [x, 0.2, fz], [x, seatY - 0.03, fz - 0.03], 0.03);                                      // front upright
        seg(b, 'paint', 'medTeal', [x, 0.2, -0.2], [x, H - 0.05, -0.28], 0.03);                                            // back upright
        b.add('root', 'paint', C('medWhite'), bx(0.05, 0.04, 0.34), [x, 0.68, -0.02]);                                     // armrest
        b.add('root', 'paint', C('medTeal'), bx(0.025, 0.17, 0.025), [x, 0.59, 0.1]);
        seg(b, 'paint', 'medTeal', [x, seatY - 0.03, fz - 0.03], [x * 0.9, 0.13, D / 2 - 0.08], 0.025);                    // footrest hanger
      });
      b.add('root', 'steel', C('steelBright'), cylX(0.016, W - 0.1, 4), [0, H - 0.04, -0.29]);                             // push bar
      b.add('root', 'plastic', C('black'), cylX(0.022, W * 0.5, 5), [0, H - 0.04, -0.29]);
      b.add('root', 'cloth', C('medGrey'), bx(W - 0.16, 0.06, 0.42), [0, seatY + 0.01, 0.03]);                              // seat and back cushions
      b.add('root', 'cloth', C('medGrey'), bx(W - 0.16, 0.36, 0.05), [0, seatY + 0.24, -0.22], [-0.08, 0, 0]);
      b.add('root', 'paint', C('medTeal'), bx(W - 0.14, 0.03, 0.34), [0, seatY - 0.04, 0.02]);                              // seat pan
      b.add('root', 'plastic', C('black'), bx(W - 0.18, 0.015, 0.14), [0, 0.12, D / 2 - 0.08]);                            // one wide footplate
    },
    C: function (b, W, H, D) { steelChair(b, W, H, D, { blanket: true, swing: true, noArm: true }); }
  };
  function wheelchair(b, W, H, D, def) { (CHAIR[lookOf(def, 'wheelchair')] || CHAIR.A)(b, W, H, D); }
  function wheelchairTipped(b, W, H, D, def) { // on its side: the standing chair rolled a quarter about its length, a wheel up
    var t = tipper(b, [0, 0, -PI / 2]);
    (CHAIR[lookOf(def, 'wheelchair')] || CHAIR.A)(t, Math.min(H, 0.65), Math.min(W, 0.95), D);
    t.done();
    return {};
  }

  // ================= IV stand (W x D the base, H the pole's top) =================
  function fiveLegBase(b, W) { // five legs and castors round a hub (IV stand, vitals monitor)
    var r = W / 2 - 0.03;
    for (var i = 0; i < 5; i++) {
      var a = i * PI * 2 / 5, cx = Math.sin(a) * r, cz = Math.cos(a) * r;
      b.add('root', 'steel', C('steel'), bx(0.03, 0.022, r), [cx / 2, 0.08, cz / 2], [0, a, 0]);
      b.add('root', 'steel', C('dark'), bx(0.03, 0.06, 0.04), [cx, 0.035, cz], [0, a, 0]);
    }
    b.add('root', 'steel', C('frame'), cylY(0.03, 0.08, 6), [0, 0.1, 0]);                                                   // hub
  }
  function ivBody(b, W, H, o) {
    fiveLegBase(b, W);
    b.add('root', 'steel', C('steelBright'), cylY(0.012, H - 0.12, 5), [0, 0.12 + (H - 0.12) / 2, 0]);                     // the pole
    b.add('root', 'steel', C('steelBright'), bx(0.3, 0.012, 0.012), [0, H - 0.04, 0]);                                     // hook bar
    b.add('root', 'paint', C('medWhite'), bx(0.12, 0.16, 0.1), [0, 1.05, 0.06]);                                          // infusion pump
    b.add('root', 'plastic', C('glass'), bx(0.08, 0.04, 0.004), [0, 1.09, 0.112], null, { noWear: true });                    // its dead display
    if (!o.noBag) {
      b.add('root', 'polymer', C('cabGlass'), bx(0.11, 0.16, 0.03), [0.13, H - 0.16, 0]);                                  // half-empty bag
      b.add('root', 'polymer', C('dark'), cylY(0.003, 0.7, 3), [0.13, H - 0.59, 0.01]);                                    // its line
    }
  }
  function ivStand(b, W, H, D) { ivBody(b, Math.min(W, D), H, {}); }
  // Fallen: the stand rolled over its base (top end to +z, a little down so it rests on the floor), the bag burst beside it.
  // Its collision is two boxes (the base end, the pole low along the floor), not the whole footprint: an obstacle you go round
  // or step over, never cover (R1444).
  function ivStandFallen(b, W, H, D) {
    var t = tipper(b, [PI / 2 + 0.13, 0, 0]);
    ivBody(t, W, D, { noBag: true });
    var s = t.done();
    b.add('root', 'polymer', C('cabGlass'), bx(0.12, 0.012, 0.18), [0.18, 0.006, s.d / 2 - 0.35], [0, 0.6, 0]);          // the burst bag
    b.add('root', 'polymer', C('dark'), bx(0.004, 0.004, 0.5), [0.1, 0.004, s.d / 2 - 0.62], [0, 0.3, 0], { noWear: true }); // its line
    return { solids: [{ x: 0, z: -D / 2 + 0.3, w: W, d: 0.6, h: Math.min(H, 0.55) }, { x: 0, z: 0.35, w: 0.16, d: D - 1.0, h: 0.25 }] };
  }

  // ================= H3 (2026-11-25): medical cart, waste bin, vitals monitor =================
  // Medical cart (W across, D front to back, H to the tray rim; drawers face +z). Returns its tray top as a Contents surface.
  function drawerCart(b, W, H, D, o) { // looks A and C: o.pulls = how far each drawer is out (m), o.dropped (one drawer on the floor)
    var y0 = 0.12, bodyH = H - y0 - 0.06, n = 5, dh = bodyH / n, topY = y0 + bodyH;
    [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(function (k) { castor(b, k[0] * (W / 2 - 0.07), k[1] * (D / 2 - 0.07), y0); });
    b.add('root', 'paint', C('medWhite'), bx(W - 0.04, bodyH, D - 0.06), [0, y0 + bodyH / 2, -0.01]);                    // the body
    for (var i = 0; i < n; i++) {
      var out = (o.pulls || [])[i] || 0, y = y0 + dh * (i + 0.5);
      if (o.dropped === i) continue;                                                                                     // an empty slot: the body's dark inside
      b.add('root', 'paint', C('medWhite'), bx(W - 0.1, dh - 0.02, 0.02), [0, y, D / 2 - 0.03 + out]);                   // drawer front
      b.add('root', 'paint', C('medTeal'), bx(W * 0.4, 0.018, 0.012), [0, y + dh * 0.22, D / 2 - 0.014 + out], null, { noWear: true }); // its handle strip
      if (out > 0.05) b.add('root', 'steel', C('frame'), bx(W - 0.14, dh - 0.05, out), [0, y - 0.01, D / 2 - 0.04 + out / 2]); // the drawer box pulled out
    }
    if (o.dropped != null) {
      b.add('root', 'paint', C('dark'), bx(W - 0.1, dh - 0.02, 0.01), [0, y0 + dh * (o.dropped + 0.5), D / 2 - 0.025]);  // the gap
      b.add('root', 'paint', C('medWhite'), bx(W - 0.12, dh - 0.03, 0.4), [0.1, (dh - 0.03) / 2, D / 2 + 0.25], [0, 0.35, 0.12]); // the drawer on the floor, tipped
    }
    b.add('root', 'paint', C('medGrey'), bx(W, 0.025, D), [0, topY + 0.0125, 0]);                                          // tray top
    [-1, 1].forEach(function (s) {
      b.add('root', 'paint', C('medGrey'), bx(W, 0.035, 0.015), [0, topY + 0.04, s * (D / 2 - 0.0075)]);                 // raised lip
      b.add('root', 'paint', C('medGrey'), bx(0.015, 0.035, D), [s * (W / 2 - 0.0075), topY + 0.04, 0]);
    });
    b.add('root', 'steel', C('steelBright'), cylZ(0.014, D - 0.12, 4), [W / 2 + 0.03, topY - 0.08, 0]);                    // side push rail
    [-1, 1].forEach(function (k) { b.add('root', 'steel', C('steel'), bx(0.03, 0.015, 0.015), [W / 2 + 0.015, topY - 0.08, k * (D / 2 - 0.08)]); });
    return { surfaces: [{ x: 0, y: topY + 0.025, z: 0, w: W - 0.08, d: D - 0.08 }] };
  }
  var CART = {
    A: function (b, W, H, D) { return drawerCart(b, W, H, D, { pulls: [0, 0, 0.16, 0, 0] }); },                         // one drawer pulled out
    B: function (b, W, H, D) { // an open steel two-shelf trolley (medical-01)
      var y0 = 0.1, topY = H - 0.04;
      [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(function (k) {
        var x = k[0] * (W / 2 - 0.03), z = k[1] * (D / 2 - 0.03);
        castor(b, x, z, y0);
        b.add('root', 'steel', C('steelBright'), cylY(0.014, topY - y0 + 0.03, 4), [x, y0 + (topY - y0 + 0.03) / 2, z]);   // posts
      });
      [0.32, topY].forEach(function (y) {                                                                                 // two shelves with lips on the long sides
        b.add('root', 'steel', C('steel'), bx(W - 0.03, 0.015, D - 0.03), [0, y, 0]);
        [-1, 1].forEach(function (s) { b.add('root', 'steel', C('steel'), bx(W - 0.03, 0.03, 0.012), [0, y + 0.02, s * (D / 2 - 0.02)]); });
      });
      b.add('root', 'plastic', C('pillBox'), bx(0.26, 0.12, 0.2), [-0.14, 0.395, -0.03], [0, 0.2, 0]);                   // a supply box on the lower shelf
      b.add('root', 'steel', C('steelBright'), bx(0.3, 0.05, 0.22), [0.17, 0.355, 0.04], [0, -0.1, 0]);                   // a steel basin
      b.add('root', 'steel', C('steelBright'), cylZ(0.014, D - 0.06, 4), [W / 2 + 0.04, topY - 0.06, 0]);                  // push rail
      return { surfaces: [{ x: 0, y: topY + 0.0075, z: 0, w: W - 0.08, d: D - 0.08 }] };
    },
    C: function (b, W, H, D) { return drawerCart(b, W, H, D, { pulls: [0.2, 0.06, 0, 0.28, 0], dropped: 2 }); }      // ransacked: drawers out, one on the floor
  };
  function medCart(b, W, H, D, def) { return (CART[lookOf(def, 'medCart')] || CART.A)(b, W, H, D); }

  // Medical waste bin (R1443: black): a lidded polymer pedal bin, a yellow biohazard mark moulded on the front
  function wasteBin(b, W, H, D) {
    var bh = H - 0.05;
    b.add('root', 'plastic', C('black'), bx(W - 0.03, bh, D - 0.05), [0, bh / 2, 0.01]);                                   // body
    b.add('root', 'plastic', C('black'), bx(W, 0.05, D), [0, bh + 0.025, 0], [-0.03, 0, 0]);                                 // lid, a little open at the front
    b.add('root', 'plastic', C('dark'), bx(0.18, 0.02, 0.08), [0, 0.03, D / 2 + 0.02]);                                       // foot pedal
    var my = bh * 0.6, mz = D / 2 - 0.014 + 0.003;                                                                            // the mark: three blades and a hub
    for (var i = 0; i < 3; i++) { var a = i * PI * 2 / 3; b.add('root', 'paint', C('hazard'), bx(0.035, 0.07, 0.004), [Math.sin(a) * 0.04, my + Math.cos(a) * 0.04, mz], [0, 0, -a], { noWear: true }); }
    b.add('root', 'paint', C('hazard'), bx(0.03, 0.03, 0.004), [0, my, mz], [0, 0, PI / 4], { noWear: true });
  }

  // Vitals monitor on a wheeled pole: a dead screen box at about 1.3 m, a basket under it, a cable loop (never solid, R1439 A)
  function vitalsMonitor(b, W, H, D) {
    var w = Math.min(W, D), my = H - 0.2;
    fiveLegBase(b, w);
    b.add('root', 'steel', C('steelBright'), cylY(0.016, my - 0.12, 5), [0, 0.12 + (my - 0.12) / 2, 0]);                 // the pole
    b.add('root', 'plastic', C('monitor'), bx(0.34, 0.27, 0.12), [0, my + 0.1, 0.02], [-0.12, 0, 0]);                      // monitor housing, tilted down
    b.add('root', 'plastic', C('glass'), bx(0.28, 0.19, 0.004), [0, my + 0.108, 0.082], [-0.12, 0, 0], { noWear: true }); // dead screen
    b.add('root', 'paint', C('medTeal'), bx(0.3, 0.012, 0.004), [0, my - 0.016, 0.07], [-0.12, 0, 0], { noWear: true });   // teal strip under it
    b.add('root', 'steel', C('steel'), bx(0.26, 0.08, 0.16), [0, my - 0.38, 0.05]);                                        // wire basket
    seg(b, 'plastic', 'black', [0.17, my + 0.05, 0.02], [0.2, my - 0.45, 0.06], 0.012);                                    // cable loop down the side
    seg(b, 'plastic', 'black', [0.2, my - 0.45, 0.06], [0.03, my - 0.5, 0.08], 0.012);
  }

  // ================= H4 (2026-11-25, R1441): body bags. Dark blue-grey vinyl (the surgical pads' colour), dried blood =================
  // Half unzipped and stained (solid): a body inside, the zip open at the foot end with a boot out, a dark stain under it.
  // Head at -z, foot at +z.
  // a flat irregular patch on the floor (pts: [x, z] pairs, in order round it), y m up
  function blob(b, pts, y) {
    var sh = new THREE.Shape(); pts.forEach(function (q, i) { if (i) sh.lineTo(q[0], -q[1]); else sh.moveTo(q[0], -q[1]); });
    var g = new THREE.ShapeGeometry(sh); g.rotateX(-PI / 2); g.translate(0, y, 0); g = g.index ? g.toNonIndexed() : g; g.userData.round = true;
    b.add('root', 'cloth', C('bloodDry'), g, null, null, { noWear: true });
  }
  function bodyBag(b, W, H, D) {
    var L = D - 0.05;
    blob(b, [[-0.2, -0.45], [0.12, -0.5], [0.38, -0.3], [0.42, 0.05], [0.3, 0.2], [0.05, 0.45], [-0.22, 0.38], [-0.36, 0.1], [-0.33, -0.2]], 0.003); // the stain under it
    function lump(r, len, sy, pos, rot) { b.add('root', 'cloth', C('surgPad'), cylZ(r, len, 7), pos, rot, { scale: [1, sy, 1] }); } // a rounded, squashed length of bag
    lump(W * 0.26, 0.34, 0.75, [0, W * 0.26 * 0.75, -L / 2 + 0.17]);                                                       // head
    lump(W * 0.46, L * 0.44, 0.54, [0, W * 0.46 * 0.54, -L * 0.12], [0, 0, 0.05]);                                          // chest and hips
    lump(W * 0.36, L * 0.4, 0.55, [0.02, W * 0.36 * 0.55, L * 0.28], [0, 0.04, 0]);                                         // legs, the bag open there
    b.add('root', 'cloth', C('surgPad'), bx(W * 0.42, 0.015, L * 0.32), [W * 0.4, 0.04, L * 0.3], [0, 0.06, -1.25]);       // the open flap, fallen aside
    b.add('root', 'steel', C('steel'), bx(0.012, 0.006, L * 0.55), [0, W * 0.46 * 0.54 * 2 + 0.002, -L * 0.15], [0, 0, 0.05], { noWear: true }); // the zip, closed half
    b.add('root', 'plastic', C('black'), bx(0.11, 0.13, 0.26), [-0.07, 0.1, L / 2 - 0.12], [0.25, 0.15, 0]);              // a boot out of the foot end
    b.add('root', 'cloth', C('chairSeat'), bx(0.12, 0.1, 0.16), [-0.06, 0.13, L / 2 - 0.32], [0.15, 0.1, 0]);             // its trouser leg
  }
  // Torn open and empty (walked over, R1441): the bag lying flat, both sides spread, the end ripped, a drag smear leading away
  // to the front (+z). The bag fills the back 1.85 m of the piece, the smear the rest.
  function bodyBagEmpty(b, W, H, D) {
    var L = 1.85, z0 = -D / 2 + L / 2, bw = Math.min(W, 0.6);
    b.add('root', 'cloth', C('surgPad'), bx(bw * 0.6, 0.02, L), [0, 0.01, z0]);                                          // the back of the bag
    [-1, 1].forEach(function (k) { b.add('root', 'cloth', C('surgPad'), bx(bw * 0.4, 0.015, L * 0.9), [k * bw * 0.45, 0.022, z0 - 0.05], [0, k * 0.04, k * -0.12]); }); // sides spread open
    b.add('root', 'steel', C('steel'), bx(0.01, 0.006, L * 0.85), [bw * 0.62, 0.03, z0 - 0.05], null, { noWear: true });  // a zip edge
    [[-0.15, 0.6], [0.12, -0.5], [0.0, 0.2]].forEach(function (q) { b.add('root', 'cloth', C('surgPad'), bx(0.14, 0.01, 0.16), [q[0], 0.025, z0 + L / 2 - 0.05], [0, q[1], q[1] * 0.3]); }); // the ripped end
    blob(b, [[-0.1, z0 - 0.3], [0.12, z0 - 0.2], [0.14, z0 + 0.3], [0.03, z0 + 0.5], [-0.12, z0 + 0.25]], 0.034);          // stain inside
    var sz = -D / 2 + L - 0.15, ez = D / 2 - 0.04;                                                                          // the drag smear to the front, thinning out
    blob(b, [[-0.14, sz], [0.13, sz + 0.05], [0.12, sz + 0.35], [0.1, (sz + ez) / 2], [0.07, ez - 0.1], [0.1, ez], [0.04, ez - 0.05], [-0.02, ez - 0.2], [-0.06, (sz + ez) / 2], [-0.12, sz + 0.3]], 0.002);
  }

  var NOTE = ' The look comes from def.look, else CONFIG.propModels.asclepiusLook. Asclepius hospital set H1 (2026-11-25), three looks to pick from (R1437 B).';
  PropLook.define('gurney', gurney, { name: 'Gurney', note: 'A wheeled stretcher (R1425 story): A transport stretcher, scissor frame on castors, white-teal deck, teal-grey pad, rails folded, push bar; B tube trolley (medical-01), chrome legs, a lower shelf with a folded blanket, a dark vinyl pad, the sheet bunched at the foot; C left in flight: the stretcher with the pad slid askew, one rail up, a stained sheet hanging to the floor. Head at the back. Solid; counts as a hiding spot by size (R1438 A).' + NOTE });
  PropLook.define('gurneyTipped', gurneyTipped, { name: 'Gurney (tipped)', note: 'The gurney on its long side, deck as a low wall, castors out, a sheet on the floor. Follows the gurney\'s look. Solid, a cover prop (R1444).' });
  PropLook.define('wheelchair', wheelchair, { name: 'Wheelchair', note: 'A steel wheelchair, footrests at the front: A big rear wheels with spokes, black sling seat and back, armrests, footplates; B teal transport chair, four small wheels, grey cushions, push bar, one wide footplate; C left behind: A with a blanket over the seat and to the floor, a footrest swung out, an armrest gone. Solid.' + NOTE });
  PropLook.define('wheelchairTipped', wheelchairTipped, { name: 'Wheelchair (tipped)', note: 'The wheelchair on its side, a wheel up. Follows the wheelchair\'s look. Solid, a cover prop (R1444).' });
  PropLook.define('ivStand', ivStand, { name: 'IV stand', note: 'A five-leg castor base, a steel pole, a hook bar with a half-empty bag and its line, a small pump box with a dead display. One look. Not solid (R1439 A): walked and shot through.' });
  PropLook.define('ivStandFallen', ivStandFallen, { name: 'IV stand (fallen)', note: 'The IV stand on the floor, its top end down, the bag burst beside it. An obstacle (two low boxes), not cover (R1444).' });
  PropLook.define('medCart', medCart, { name: 'Medical cart', note: 'A wheeled trolley, its top a tray with a raised lip that takes Contents (R1440): A white drawer cart, five drawers with teal handle strips, one pulled out, a side push rail; B an open steel two-shelf trolley (medical-01), a supply box and a basin on the lower shelf; C ransacked: drawers out, one tipped on the floor. Solid. Asclepius hospital set H3 (2026-11-25), three looks to pick from (R1437 B).' });
  PropLook.define('wasteBin', wasteBin, { name: 'Medical waste bin', note: 'A black (R1443) lidded polymer pedal bin, a yellow biohazard mark moulded on the front. Solid. One look.' });
  PropLook.define('vitalsMonitor', vitalsMonitor, { name: 'Vitals monitor (pole)', note: 'A five-leg castor base, a steel pole, a dark monitor with a dead screen and a teal strip, a wire basket, a cable loop. Not solid (R1439 A). One look.' });
  PropLook.define('bodyBag', bodyBag, { name: 'Body bag (stained)', note: 'Half unzipped, dark blue-grey vinyl, a body inside, a boot out of the open foot end, a dried stain under it. Solid (R1441: "the other no"). Head at the back. Asclepius hospital set H4 (2026-11-25), one look.' });
  PropLook.define('bodyBagEmpty', bodyBagEmpty, { name: 'Body bag (torn open, empty)', note: 'Lying flat, both sides spread, the end ripped, a stain inside and a drag smear leading away to the front. Walked over (R1441), never solid. Most body bags are this one. One look.' });
  PropLook.hospitalTypes = ['gurney', 'gurneyTipped', 'wheelchair', 'wheelchairTipped', 'ivStand', 'ivStandFallen', 'medCart', 'wasteBin', 'vitalsMonitor', 'bodyBag', 'bodyBagEmpty'];
  PropLook.hospitalLooks = { gurney: 3, gurneyTipped: 3, wheelchair: 3, wheelchairTipped: 3, medCart: 3 }; // the prop viewer's hospital row: A B C for these, one for the rest
})();
