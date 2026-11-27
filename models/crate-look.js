// CrateLook (2026-11-19, Laurent: "make a model for the crates too"): a model for the BluuPrints "Crate" prop (type 'crate',
// set dressing, never looted; 1.2 m cubes on Ring Station, a few 0.9 and 1.0). Before this the game drew it as a crate-textured
// box with a band. Three looks to pick from (R815), Claude's proposal; all SEALED, with no lid seam, latch or handle, so they never
// read as the loot crate (container look B, a dark plastic transit case with latches). No wood.
//   A  banded cargo crate: olive steel box in an angle-iron frame, two steel bands round it, a stencil band with a cargo number
//   B  cargo pod: gunmetal edge frame, pale ship-panel insets with a cross brace, rubber corner bumpers, a dead cyan status strip
//   C  pallet load: a steel pallet skid with stacked cardboard boxes, the lower rows in pale wrap bands and two straps, a loose top row
// Which look: def.look ('A', 'B', 'C'), else CONFIG.propModels.crateLook: one letter, or a list (R815, Laurent: "they could alternate
// between the three") from which each crate takes one, picked by its id (the same crate keeps its look every run). Same build rules as cover-props.js (origin at the floor,
// front = +z, sized from the footprint, turned by facing or yaw; solid = the footprint box). Budget CONFIG.propModels.budget.
// The cargo numbers are placeholders until Laurent gives his own markings.
(function () {
  if (typeof PropLook === 'undefined' || !PropLook.define) return;
  var K = PropLook.kit, C = K.C, bx = K.bx;
  function seedOf(def) { var s = 0; String((def && def.id) || '').split('').forEach(function (ch) { s = (s * 31 + ch.charCodeAt(0)) % 997; }); return s; }
  function stencil(seed) { // a dark band with a pale cargo number and a hazard tick
    return K.canvasTex('crateSt' + (seed % 9), 96, 24, function (x, w, h) {
      x.fillStyle = '#23261f'; x.fillRect(0, 0, w, h);
      x.fillStyle = '#c9c2a6'; x.font = 'bold 15px monospace'; x.textBaseline = 'middle'; x.fillText('C-' + (100 + (seed * 37) % 900), 6, h / 2 + 1);
      x.fillStyle = '#b8902a'; for (var i = 0; i < 3; i++) { x.beginPath(); x.moveTo(70 + i * 8, h - 3); x.lineTo(76 + i * 8, 3); x.lineTo(80 + i * 8, 3); x.lineTo(74 + i * 8, h - 3); x.fill(); }
    });
  }
  // the four upright faces: f(nx, nz, along, depth) with the face's outward normal and its size along the face
  function faces(W, D, f) { f(0, 1, W, D); f(0, -1, W, D); f(1, 0, D, W); f(-1, 0, D, W); }

  var LOOKS = {
    // ---------- A: banded cargo crate ----------
    A: function (b, W, H, D, seed) {
      var e = 0.05;                                                                                     // angle-iron edge size
      b.add('root', 'paint', C('crateBody'), bx(W - 0.04, H - 0.04, D - 0.04, 0.01), [0, H / 2, 0]);   // the box
      [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(function (q) { b.add('root', 'steel', C('frame'), bx(e, H, e), [q[0] * (W / 2 - e / 2), H / 2, q[1] * (D / 2 - e / 2)]); }); // upright edges
      [e / 2, H - e / 2].forEach(function (y) {                                                        // bottom and top edge rings
        [-1, 1].forEach(function (s) {
          b.add('root', 'steel', C('frame'), bx(W, e, e), [0, y, s * (D / 2 - e / 2)]);
          b.add('root', 'steel', C('frame'), bx(e, e, D - 2 * e), [s * (W / 2 - e / 2), y, 0]);
        });
      });
      [-0.28, 0.28].forEach(function (k) {                                                             // two steel bands over the top and down two sides
        b.add('root', 'steel', C('steel'), bx(0.05, 0.006, D + 0.004), [k * W, H + 0.001, 0], null, { noWear: true });
        [-1, 1].forEach(function (s) { b.add('root', 'steel', C('steel'), bx(0.05, H - 0.02, 0.006), [k * W, H / 2, s * (D / 2 + 0.001)]); });
      });
      for (var i = 0; i < 3; i++) b.add('root', 'paint', C('crateBody'), bx(W * 0.16, H * 0.6, 0.012), [(i - 1) * W * 0.25, H / 2, -D / 2 + 0.006]); // pressed ribs on the back
      return { after: function (model) {
        K.face(model, stencil(seed), null, W * 0.52, 0.13, [0, H * 0.62, D / 2 - 0.016], null, true);
        K.face(model, stencil(seed + 3), null, D * 0.52, 0.13, [W / 2 - 0.016, H * 0.62, 0], [0, Math.PI / 2, 0], true);
      } };
    },
    // ---------- B: cargo pod ----------
    B: function (b, W, H, D, seed) {
      var e = 0.07, bump = 0.12;
      b.add('root', 'steel', C('sciTrim'), bx(W - 0.02, H - 0.02, D - 0.02, 0.012), [0, H / 2, 0]);   // gunmetal body and frame
      faces(W, D, function (nx, nz, along) {                                                           // pale insets with a cross brace
        var iw = along - 2 * e, ih = H - 2 * e, px = nx * (W / 2 - 0.005), pz = nz * (D / 2 - 0.005), rotY = nx ? Math.PI / 2 : 0;
        b.add('root', 'paint', C('sciShell'), nx ? bx(0.012, ih, iw) : bx(iw, ih, 0.012), [px, H / 2, pz]);
        var diag = Math.sqrt(iw * iw + ih * ih), ang = Math.atan2(ih, iw);
        [ang, -ang].forEach(function (a) { b.add('root', 'steel', C('sciTrim'), bx(diag - 0.04, 0.04, 0.02), [px + nx * 0.008, H / 2, pz + nz * 0.008], [0, rotY, a]); });
      });
      b.add('root', 'paint', C('sciShell'), bx(W - 2 * e, 0.012, D - 2 * e), [0, H - 0.004, 0]); // top inset
      [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(function (q) {                                       // rubber corner bumpers, top and bottom
        [bump / 2, H - bump / 2].forEach(function (y) { b.add('root', 'polymer', C('black'), bx(bump, bump, bump), [q[0] * (W / 2 - bump / 2 + 0.005), y, q[1] * (D / 2 - bump / 2 + 0.005)]); });
      });
      b.add('root', 'paint', C('accent'), bx(W * 0.4, 0.018, 0.01), [-W * 0.18, H - e - 0.03, D / 2 + 0.002], null, { noWear: true }); // dead cyan status strip
      return { after: function (model) { K.face(model, stencil(seed), null, W * 0.36, 0.09, [W * 0.22, e + 0.06, D / 2 + 0.003], null, true); } };
    },
    // ---------- C: pallet load ----------
    C: function (b, W, H, D, seed) {
      var sk = 0.13, rnd = K.seeded(seed + 5);
      b.add('root', 'steel', C('frame'), bx(W, 0.03, D), [0, sk - 0.015, 0]);                           // pallet deck
      [-1, 0, 1].forEach(function (k) { b.add('root', 'steel', C('frame'), bx(0.1, sk - 0.03, D), [k * (W / 2 - 0.05), (sk - 0.03) / 2, 0]); }); // runners (fork gaps between)
      var top = H - 0.02, rows = H > 1.05 ? 3 : 2, th = (top - sk) / rows;                              // stacked boxes: rows of 2 x 2, a gap or a smaller box here and there
      for (var r = 0; r < rows; r++) for (var i = 0; i < 2; i++) for (var j = 0; j < 2; j++) {
        var last = r === rows - 1, miss = last && rnd() < 0.3, shrink = last && !miss && rnd() < 0.4 ? 0.8 : 1;
        if (miss) continue;
        var bw = (W / 2 - 0.02) * shrink, bd = (D / 2 - 0.02) * shrink, bh = (th - 0.01) * (shrink < 1 ? 0.85 : 1);
        b.add('root', 'cloth', C(r % 2 ? 'cardboard' : 'cardboardB'), bx(bw, bh, bd), [(i - 0.5) * W / 2, sk + r * th + bh / 2, (j - 0.5) * D / 2], [0, (rnd() - 0.5) * 0.06, 0]);
      }
      var wrapH = (rows - 1) * th, nb = rows > 2 ? 3 : 2;                                               // pale wrap bands round the lower rows, the boxes showing between
      for (var k2 = 0; k2 < nb; k2++) b.add('root', 'polymer', C('wrap'), bx(W + 0.004, 0.14, D + 0.004), [0, sk + (k2 + 0.5) * wrapH / nb, 0]);
      [-0.25, 0.25].forEach(function (k) {                                                              // two straps over the wrapped rows and down the sides to the pallet
        var y = sk + wrapH;
        b.add('root', 'polymer', C('strap'), bx(0.04, 0.006, D + 0.012), [k * W, y + 0.003, 0], null, { noWear: true });
        [-1, 1].forEach(function (s) { b.add('root', 'polymer', C('strap'), bx(0.04, wrapH, 0.006), [k * W, sk + wrapH / 2, s * (D / 2 + 0.006)], null, { noWear: true }); });
      });
      return { after: function (model) { K.face(model, stencil(seed), null, W * 0.4, 0.1, [0, sk + wrapH * 0.5 - 0.1, D / 2 + 0.003], null, true); } };
    }
  };
  PropLook.define('crate', function (b, W, H, D, def) {
    var seed = seedOf(def), cfg = (CONFIG.propModels && CONFIG.propModels.crateLook) || 'A', keys = Object.keys(LOOKS);
    var look = def && def.look ? def.look : Array.isArray(cfg) ? cfg[seed % cfg.length] : cfg; // R815: a list = each crate takes one by its id
    look = String(look).toUpperCase().charAt(0);
    return (LOOKS[look] || LOOKS[keys[0]])(b, W, H, D, seed);
  }, { name: 'Crate', note: 'A sealed cargo crate, set dressing, never looted (three looks to pick from, R815): A banded olive steel crate in an angle-iron frame with a stencil band, B cargo pod with pale panel insets, cross braces, rubber corner bumpers and a dead cyan strip, C pallet load of cardboard boxes, the lower rows under pale wrap bands and two straps, a loose top row. No lid seam or latch, so it never reads as the loot crate. The look comes from def.look, else CONFIG.propModels.crateLook (a list: each crate takes one by its id, R815).' });
  PropLook.crateLooks = Object.keys(LOOKS);
})();
