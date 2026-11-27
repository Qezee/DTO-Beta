// CeilingProps (2026-11-25, Laurent: the ceiling and upper-wall prop set, asclepius-ceiling-set-prompt.md; plan and answers
// asclepius-ceiling-set-plan.md, R1445 to R1453 "Yes, defaults"). The furnishing plan's fourth height: pieces under the ceiling
// of tall rooms, for Asclepius first and for any map. Fixtures (CONFIG.propModels.fixtures): never solid, nobody walks round them,
// shots, Astropods on the ceiling and Moths pass through (R1448 A).
// C1, the runs (R1454 picks: duct B, tray C, pipe A; the others stay as variants): three looks each, Claude's proposals from Laurent's references (sketches/asclepius/refs/):
//   ductRun    A round spiral-seam duct, ribbed every 0.75 m, a strap ring and rod at each hanger (basement-01)
//              B rectangular sheet duct, a flange frame every 1.5 m, an access panel, trapeze hangers
//              C round insulated duct, pale wrap with steel bands every metre (medical-01)
//   cableTray  A open ladder tray, rungs every 0.6 m, a bundle of cables, one loop sagging out between hangers (hydroponic-01)
//              B closed steel trough, cables over its lip, two hanging down off one side
//              C wire-mesh basket, U wires every 0.75 m, the bundle seen through it
//   pipeRun    A three rusty grey pipes like the floor-to-ceiling `pipe` prop, a red valve with a hand wheel, collars at the joint
//              B colour-coded: red, yellow and grey pipes (medical-01)
//              C one fat pale insulated pipe with steel bands and two thin grey ones (medical-01)
// Which look: def.look ('A', 'B', 'C'), else CONFIG.propModels.ceiling.look[type], else 'A'.
// Map: the length runs along the model's x: on the map (w, d = the footprint, as for every prop) that is w when the piece faces
// n or s and d when it faces e or w; across is the other one; h = the piece's own height. Any length
// (R1451 B; the furnishing tool uses 1.5 m steps up to 24 m). Hangers every CONFIG.propModels.ceiling.hangerStep m starting a
// quarter step in from the left end, and the joint collar or flange sits at the left end only, so runs laid end to end at a
// pitch of their length read as one run. Height (R1447 C): no y = it hugs the ceiling (ceiling.hang m under it, PropLook.hangY);
// a y = its bottom that high, on rods up to the ceiling. Origin at the piece's bottom, centre of the run.
// Cost (2026-11-25 measured): each material new to a room is one more draw call in every view of that room (StaticBatch merges per
// room and material), so the picked looks share six: steel/steelBright, steel/steel, rusty/pipe, paint/valve, polymer/black,
// polymer/cable. No model reads def.id, so a type is built once per (look, length, room height) and copied; materials are the shared prop
// kinds and palette colours (steel, rusty, paint, polymer), so a room's merged props gain triangles, not draw calls.
(function () {
  if (typeof PropLook === 'undefined' || !PropLook.define) return;
  var PI = Math.PI, K = PropLook.kit, C = K.C, bx = K.bx, cylX = K.cylX;
  function CG() { return (K.PM().ceiling || {}); }
  function lookOf(def, type) { return String((def && def.look) || (CG().look || {})[type] || 'A').toUpperCase().charAt(0); }
  function V(x, y, z) { return new THREE.Vector3(x, y, z); }
  // model-space height of the ceiling over the piece's bottom
  function topOf(def, H, ch) { var y = PropLook.hangY(def, ch); return Math.max(H + 0.05, (ch || 3) - y); }
  // x of each hanger along a run of length W: a quarter step in from the left end, then every step (at least one)
  function hangerXs(W) {
    var S = CG().hangerStep || 3, xs = [];
    for (var x = -W / 2 + S / 4; x < W / 2 - 0.1; x += S) xs.push(x);
    if (!xs.length) xs.push(0);
    return xs;
  }
  // an open ring round the x axis (a band, a strap, a collar): no caps
  function ringX(r, len, sides) { var g = new THREE.CylinderGeometry(r, r, len, sides || 10, 1, true).toNonIndexed(); g.rotateZ(PI / 2); g.userData.round = true; return g; }
  function tube(pts, r, n, sides) { var g = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts, false, 'catmullrom', 0.5), n, r, sides || 4, false).toNonIndexed(); g.userData.round = true; return g; }
  function rod(b, x, z, y0, y1) { if (y1 - y0 > 0.01) b.add('root', 'steel', C('steel'), bx(0.025, y1 - y0, 0.025), [x, (y0 + y1) / 2, z]); }
  // a trapeze hanger: a bar under the piece at y (its top face), two rods up to the ceiling at z = +-half
  function trapeze(b, x, y, half, top) { trapezeAt(b, x, 0, y, half, top, 0); }
  // the same at (x, z), its bar turned by yaw (radians; 0 = across the run, along z): the elbows' hanger at 45 degrees
  function trapezeAt(b, x, z, y, half, top, yaw) {
    var sx = Math.sin(yaw) * half, sz = Math.cos(yaw) * half;
    b.add('root', 'steel', C('steel'), bx(0.045, 0.04, half * 2 + 0.06), [x, y - 0.02, z], [0, yaw, 0]);
    rod(b, x - sx, z - sz, y - 0.04, top); rod(b, x + sx, z + sz, y - 0.04, top);
  }

  // ================= Duct run =================
  var DUCT = {
    A: function (b, W, H, D, top) { // round spiral-seam duct
      var r = Math.min(H, D) / 2 - 0.01;
      b.add('root', 'steel', C('worktop'), cylX(r, W, 10), [0, r, 0]);
      for (var x = -W / 2 + 0.375; x < W / 2 - 0.05; x += 0.75) b.add('root', 'steel', C('frame'), ringX(r + 0.006, 0.02, 10), [x, r, 0]); // the seam ribs (dark lines every 0.75 m)
      b.add('root', 'steel', C('steel'), ringX(r + 0.012, 0.07, 10), [-W / 2 + 0.035, r, 0]);                                      // the joint collar
      hangerXs(W).forEach(function (x) { b.add('root', 'steel', C('frame'), ringX(r + 0.016, 0.04, 10), [x, r, 0]); rod(b, x, 0, 2 * r + 0.016, top); });
    },
    B: function (b, W, H, D, top) { // rectangular sheet duct
      var h = H - 0.02, d = D - 0.04;
      b.add('root', 'steel', C('steelBright'), bx(W, h, d), [0, 0.02 + h / 2, 0]);
      for (var x = -W / 2 + 0.02; x < W / 2 - 0.05; x += 1.5) b.add('root', 'steel', C('steel'), bx(0.035, h + 0.03, d + 0.03), [x, 0.02 + h / 2, 0]); // flange frames, the first at the joint
      if (W >= 1.4) b.add('root', 'steel', C('steel'), bx(Math.min(0.5, W * 0.3), h * 0.55, 0.012), [W > 2.5 ? -0.75 : 0, 0.02 + h / 2, d / 2 + 0.006]); // an access panel on the front side
      hangerXs(W).forEach(function (x) { trapeze(b, x + 0.2, 0.02, d / 2 + 0.03, top); });
    },
    C: function (b, W, H, D, top) { // round insulated duct, pale wrap and steel bands
      var r = Math.min(H, D) / 2 - 0.01;
      b.add('root', 'paint', C('medWhite'), cylX(r, W, 10), [0, r, 0]);
      for (var x = -W / 2 + 0.04; x < W / 2 - 0.03; x += 1.0) b.add('root', 'steel', C('steel'), ringX(r + 0.008, 0.05, 10), [x, r, 0]);
      hangerXs(W).forEach(function (x) { b.add('root', 'steel', C('frame'), ringX(r + 0.016, 0.04, 10), [x + 0.25, r, 0]); rod(b, x + 0.25, 0, 2 * r + 0.016, top); });
    }
  };

  // ================= Cable tray =================
  // the bundle lying in a tray: n cables along the run at height y, spread across d
  function bundle(b, W, y, d, n, pv) {
    var cols = ['black', 'cable']; // two materials only: each new material in a room is a draw call there
    for (var i = 0; i < n; i++) b.add(pv || 'root', 'polymer', C(cols[i % cols.length]), cylX(0.016 + (i % 2) * 0.006, W, 4), [0, y + 0.02 + (i % 2) * 0.012, (i - (n - 1) / 2) * d / n]);
  }
  // a cable sagging out of the tray between x0 and x1, its low point drop m under the tray, at z
  function loop(b, x0, x1, y, z, drop, col) {
    var m = (x0 + x1) / 2, pts = [V(x0, y, z), V(x0 + (m - x0) * 0.25, y - drop * 0.55, z + 0.05), V(m, y - drop, z + 0.08), V(x1 - (x1 - m) * 0.25, y - drop * 0.55, z + 0.05), V(x1, y, z)];
    b.add('root', 'polymer', C(col), tube(pts, 0.018, 10, 4), [0, 0, 0]);
  }
  var TRAY = {
    A: function (b, W, H, D, top) { // open ladder tray
      [-1, 1].forEach(function (s) { b.add('root', 'steel', C('frame'), bx(W, H, 0.025), [0, H / 2, s * (D / 2 - 0.0125)]); });
      for (var x = -W / 2 + 0.3; x < W / 2; x += 0.6) b.add('root', 'steel', C('frame'), bx(0.035, 0.02, D - 0.05), [x, 0.012, 0]);
      bundle(b, W, 0.02, D - 0.12, 4);
      var hx = hangerXs(W); if (hx.length > 1 || W >= 2.4) loop(b, hx[0] + 0.3, hx.length > 1 ? hx[1] - 0.3 : W / 2 - 0.2, 0.05, D / 2 - 0.08, Math.min(0.7, W * 0.12), 'black');
      hx.forEach(function (x) { trapeze(b, x, 0, D / 2 + 0.02, top); });
    },
    B: function (b, W, H, D, top) { // closed steel trough, cables over its lip
      b.add('root', 'steel', C('frame'), bx(W, 0.02, D), [0, 0.01, 0]);
      [-1, 1].forEach(function (s) { b.add('root', 'steel', C('frame'), bx(W, H, 0.02), [0, H / 2, s * (D / 2 - 0.01)]); });
      bundle(b, W, 0.02, D - 0.1, 3);
      var x0 = -W * 0.18, zf = D / 2 + 0.03;
      [[x0, 0.6, 'black', 0.25], [x0 + 0.2, 1.0, 'cable', -0.2]].forEach(function (c) { // two cables over the front lip, hanging down and curling out
        var pts = [V(c[0] - 0.4, 0.05, D / 2 - 0.08), V(c[0] - 0.1, H + 0.03, D / 2 - 0.02), V(c[0], H - 0.03, zf), V(c[0] + c[3] * 0.3, H - c[1] * 0.45, zf + 0.04), V(c[0] + c[3] * 0.8, H - c[1] * 0.85, zf + 0.1), V(c[0] + c[3], H - c[1], zf + 0.2)];
        b.add('root', 'polymer', C(c[2]), tube(pts, 0.017, 10, 4), [0, 0, 0]);
      });
      hangerXs(W).forEach(function (x) { trapeze(b, x, 0, D / 2 + 0.02, top); });
    },
    C: function (b, W, H, D, top) { // wire-mesh basket
      basket(b, 'root', W, H, D);
      hangerXs(W).forEach(function (x) { trapeze(b, x + 0.15, 0, D / 2 + 0.02, top); });
    }
  };
  // the wire basket of look C in pivot pv (its bottom at y 0, centred on x 0), with its cable bundle; no hangers
  function basket(b, pv, W, H, D) {
    [[-1, 0.006], [1, 0.006], [-1, H], [1, H]].forEach(function (q) { b.add(pv, 'steel', C('steel'), cylX(0.006, W, 3), [0, q[1], q[0] * (D / 2 - 0.006)]); }); // the long wires: two along the bottom edges, two rims
    b.add(pv, 'steel', C('steel'), cylX(0.006, W, 3), [0, 0.006, 0]);
    for (var x = -W / 2 + 0.375; x < W / 2; x += 0.75) {
      var u = [V(x, H, -D / 2 + 0.006), V(x, H * 0.2, -D / 2 + 0.006), V(x, 0.006, -D / 2 + 0.07), V(x, 0.006, D / 2 - 0.07), V(x, H * 0.2, D / 2 - 0.006), V(x, H, D / 2 - 0.006)];
      b.add(pv, 'steel', C('steel'), tube(u, 0.005, 4, 3), [0, 0, 0]);
    }
    bundle(b, W, 0.012, D - 0.12, 4, pv);
  }

  // ================= Broken cable tray (R1454: the basket of look C) =================
  // 3.0 x 0.5 x 2.0: its left end joins a tray run (same width, its top at the run's top: the piece's h); the far hanger has
  // snapped and the basket hangs from the left one, tilted down to about 0.3 m over the piece's bottom, cables spilling from its
  // low end towards the floor. A pivot 'tilt' at the hinge is turned in after() (the cache copies it turned).
  function trayBroken(b, W, H, D, def, ch) {
    var top = topOf(def, H, ch), TH = (CG().trayDepth || 0.15), hy = H - TH, a = Math.asin(Math.min(0.9, (hy - 0.3) / W));
    b.pivot('tilt', 'root', [-W / 2, hy, 0]); b.pivot('body', 'tilt', [W / 2, 0, 0]);
    basket(b, 'body', W, TH, D);
    trapeze(b, -W / 2 + 0.12, hy, D / 2 + 0.02, top);                                                 // the hanger still holding it, at the joint
    var sx = -W / 2 + 0.75 + (CG().hangerStep || 3) * 0.5;                                              // the snapped one: two rod stubs, its bar dangling from one
    rod(b, sx, -(D / 2 + 0.02), top - 0.35, top); rod(b, sx, D / 2 + 0.02, top - 0.6, top);
    b.add('root', 'steel', C('steel'), bx(0.045, 0.04, D * 0.9), [sx, top - 0.6 - D * 0.4, D / 2 + 0.02], [1.25, 0, 0]);
    var ex = -W / 2 + W * Math.cos(a), ey = hy - W * Math.sin(a);                                       // the low end of the basket
    [[-0.08, 'black', 0.05, -0.15], [0.02, 'cable', 0.25, 0.1], [0.1, 'black', 0.12, 0.25]].forEach(function (c) { // cables out of the low end, hanging down
      var z = c[0], lo = Math.max(0.02, c[2]), pts = [V(ex - 0.6, ey + 0.3, z), V(ex - 0.1, ey + 0.04, z), V(ex + 0.12, ey - 0.15, z + c[3] * 0.3), V(ex + 0.2 + c[3] * 0.3, (ey + lo) / 2, z + c[3] * 0.7), V(ex + 0.25 + c[3] * 0.6, lo, z + c[3])];
      b.add('root', 'polymer', C(c[1]), tube(pts, 0.017, 8, 4), [0, 0, 0]);
    });
    return { after: function (model) { model.userData.parts.tilt.rotation.z = -a; } };
  }

  // ================= Pipe run =================
  // pipes: [[z, r, kind, colour]] resting on trapeze bars at y = 0.04
  function pipes(b, W, D, top, list, valve) {
    var bar = 0.04;
    list.forEach(function (p) {
      b.add('root', p[2], C(p[3]), cylX(p[1], W, 8), [0, bar + p[1], p[0]]);
      b.add('root', 'steel', C('steel'), ringX(p[1] + 0.022, 0.07, 8), [-W / 2 + 0.035, bar + p[1], p[0]]); // the joint collar
    });
    if (valve && W >= 2.4) { // a valve with a hand wheel on the biggest pipe, half way along (as the floor-to-ceiling pipe prop)
      var p = list[0], y = bar + p[1], x = W > 3.5 ? -0.75 : 0;
      b.add('root', 'paint', C('valve'), ringX(p[1] + 0.045, 0.2, 8), [x, y, p[0]]);
      b.add('root', 'steel', C('steel'), bx(0.03, 0.16, 0.03), [x, y - p[1] - 0.08, p[0]]);
      b.add('root', 'paint', C('valve'), K.torus(0.1, 0.012, 3, 8), [x, y - p[1] - 0.17, p[0]], [PI / 2, 0, 0]);
    }
    hangerXs(W).forEach(function (x) { trapeze(b, x, bar, D / 2 - 0.02, top); });
  }
  var PIPES = { A: [[-0.15, 0.08, 'rusty', 'pipe'], [0.04, 0.06, 'rusty', 'pipe'], [0.19, 0.045, 'rusty', 'pipe']],
    B: [[-0.15, 0.075, 'paint', 'valve'], [0.04, 0.06, 'paint', 'hazard'], [0.19, 0.05, 'rusty', 'pipe']],
    C: [[-0.09, 0.13, 'paint', 'medWhite'], [0.14, 0.04, 'rusty', 'pipe'], [0.24, 0.035, 'rusty', 'pipe']] };
  var PIPE = {
    A: function (b, W, H, D, top) { pipes(b, W, D, top, PIPES.A, true); },
    B: function (b, W, H, D, top) { pipes(b, W, D, top, PIPES.B, false); },
    C: function (b, W, H, D, top) {
      pipes(b, W, D, top, PIPES.C, false);
      for (var x = -W / 2 + 0.5; x < W / 2 - 0.1; x += 1.0) b.add('root', 'steel', C('steel'), ringX(0.138, 0.04, 8), [x, 0.17, -0.09]); // bands round the insulation
    }
  };

  // ================= Elbows and the vent end =================
  // An elbow (1.0 x 1.0) facing s joins a run facing s that ends at its west edge (centre line half way along that edge) to a run
  // facing w that starts at its south edge (centre line half way along it): the bend's centre is the elbow's south-west corner.
  // Other facings turn the whole joint. The elbow carries the in-port's joint flange or collars (a run has them at its left end).
  // Point at angle t along a bend of radius R (t 0 = the west port, PI/2 = the south port) round the corner (-W/2, D/2)
  function bendAt(W, D, R, t) { return [-W / 2 + R * Math.sin(t), D / 2 - R * Math.cos(t)]; }
  function ductElbow(b, W, H, D, def, ch) { // look B (R1454): the rectangular sheet duct; other looks are not built
    var top = topOf(def, H, ch), dd = (CG().ductD || 0.6) - 0.04, hw = dd / 2, h = H - 0.02, R = Math.min(W, D) / 2;
    var cx = -W / 2, cy = -D / 2, s = new THREE.Shape(); // shape space: x = x, y = -z
    s.absarc(cx, cy, R + hw, 0, PI / 2, false); s.lineTo(cx, cy + R - hw); s.absarc(cx, cy, R - hw, PI / 2, 0, true); s.closePath();
    var g = new THREE.ExtrudeGeometry(s, { depth: h, bevelEnabled: false, curveSegments: 4 }); g.rotateX(-PI / 2); g = g.index ? g.toNonIndexed() : g;
    b.add('root', 'steel', C('steelBright'), g, [0, 0.02, 0]);
    b.add('root', 'steel', C('steel'), bx(0.035, h + 0.03, dd + 0.03), [-W / 2 + 0.02, 0.02 + h / 2, 0]); // the in-port flange
    var m = bendAt(W, D, R, PI / 4); trapezeAt(b, m[0], m[1], 0.02, hw + 0.03, top, 3 * PI / 4);
  }
  function pipeElbow(b, W, H, D, def, ch) {
    var top = topOf(def, H, ch), bar = 0.04, list = PIPES[lookOf(def, 'pipeRun')] || PIPES.A, R0 = Math.min(W, D) / 2;
    list.forEach(function (p) {
      var R = R0 - p[0], pts = []; for (var k = 0; k <= 4; k++) { var q = bendAt(W, D, R, k / 4 * PI / 2); pts.push(V(q[0], bar + p[1], q[1])); }
      var g = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts, false, 'catmullrom', 0.5), 4, p[1], 8, false).toNonIndexed(); g.userData.round = true;
      b.add('root', p[2], C(p[3]), g, [0, 0, 0]);
      b.add('root', 'steel', C('steel'), ringX(p[1] + 0.022, 0.07, 8), [-W / 2 + 0.035, bar + p[1], p[0]]); // the in-port collar
    });
    var m = bendAt(W, D, R0 - 0.02, PI / 4); trapezeAt(b, m[0], m[1], bar, (CG().pipeD || 0.6) / 2 - 0.02, top, 3 * PI / 4);
  }
  // the vent end (0.6 x 0.6): a run ends at its west edge; a short duct of look B closed at the east end, a louvred grille in its
  // bottom facing the floor, dark inside
  function ductVent(b, W, H, D, def, ch) {
    var top = topOf(def, H, ch), dd = (CG().ductD || 0.6) - 0.04, h = H - 0.02, y0 = 0.02;
    b.add('root', 'steel', C('steelBright'), bx(W, 0.02, dd), [0, y0 + h - 0.01, 0]);                            // top
    [-1, 1].forEach(function (k) { b.add('root', 'steel', C('steelBright'), bx(W, h, 0.02), [0, y0 + h / 2, k * (dd / 2 - 0.01)]); }); // sides
    b.add('root', 'steel', C('steelBright'), bx(0.02, h, dd), [W / 2 - 0.01, y0 + h / 2, 0]);                     // the end cap
    b.add('root', 'steel', C('steel'), bx(0.035, h + 0.03, dd + 0.03), [-W / 2 + 0.02, y0 + h / 2, 0]);          // the joint flange
    [-1, 1].forEach(function (k) { b.add('root', 'steel', C('steel'), bx(W - 0.08, 0.03, 0.03), [0.02, y0 + 0.015, k * (dd / 2 - 0.03)]); }); // grille frame
    for (var x = -W / 2 + 0.12; x < W / 2 - 0.06; x += 0.09) b.add('root', 'steel', C('steel'), bx(0.07, 0.012, dd - 0.08), [x, y0 + 0.03, 0], [0, 0, 0.6]); // louvres
    rod(b, 0, -(dd / 2 + 0.03), y0 + h, top); rod(b, 0, dd / 2 + 0.03, y0 + h, top);
    b.add('root', 'steel', C('steel'), bx(0.045, 0.04, dd + 0.12), [0, y0 - 0.02, 0]);
  }

  function run(type, LOOKS) {
    return function (b, W, H, D, def, ch) {
      var top = topOf(def, H, ch);
      (LOOKS[lookOf(def, type)] || LOOKS.A)(b, W, H, D, top);
    };
  }
  var RUN = ' A run: its length is w facing n or s, d facing e or w (the map footprint) (any; the furnishing tool uses 1.5 m steps up to 24 m), runs laid end to end at a pitch of their length read as one. No y = it hugs the ceiling; a y = its bottom that high on longer rods. A fixture: never solid.';
  PropLook.define('ductRun', run('ductRun', DUCT), { name: 'Duct run (ceiling)', note: 'Looks: A round spiral-seam duct with ribs and strap hangers (basement-01); B rectangular sheet duct with flange frames, an access panel and trapeze hangers; C round insulated duct, pale wrap and steel bands (medical-01).' + RUN });
  PropLook.define('cableTray', run('cableTray', TRAY), { name: 'Cable tray (ceiling)', note: 'Looks: A open ladder tray with a cable bundle and one loop sagging out (hydroponic-01); B closed steel trough, two cables hanging over its lip; C wire-mesh basket.' + RUN });
  PropLook.define('pipeRun', run('pipeRun', PIPE), { name: 'Pipe run (ceiling)', note: 'Looks: A three rusty grey pipes like the floor-to-ceiling pipe, a red valve with a hand wheel; B red, yellow and grey pipes (medical-01); C a fat pale insulated pipe and two thin grey ones (medical-01). On trapeze hangers.' + RUN });
  var JOIN = ' An elbow facing s joins a run facing s ending at its west edge to a run facing w starting at its south edge (centre lines half way along those edges). No y = it hugs the ceiling at its runs\' height. A fixture: never solid.';
  PropLook.define('ductElbow', ductElbow, { name: 'Duct elbow (ceiling)', note: 'A 90 degree bend of the rectangular duct (look B, R1454), a flange at its in port, one hanger at 45 degrees.' + JOIN });
  PropLook.define('ductVent', ductVent, { name: 'Duct vent end (ceiling)', note: 'Closes a duct run: a short length of the rectangular duct (look B), an end cap and a louvred grille facing the floor. A run ends at its west edge. Never solid.' });
  PropLook.define('pipeElbow', pipeElbow, { name: 'Pipe elbow (ceiling)', note: 'The pipe run\'s pipes (its look, R1454 A) bent 90 degrees, collars at the in port, one hanger at 45 degrees.' + JOIN });
  PropLook.define('cableTrayBroken', trayBroken, { name: 'Cable tray, broken (ceiling)', note: 'The wire basket (R1454 C), 3 m: the far hanger snapped (two rod stubs, its bar dangling), the basket hanging from the near one and tilted down, cables spilling from its low end. Its left end joins a tray run. h = how far it reaches down (2.0); keep it to rooms 4.5 m or more. Never solid.' });
  // ================= C2: hanging strip lamps =================
  // stripLamp 1.4 x 0.25 x 0.12 (w x d x h, the body; facing s its length is along x), on two rods to the ceiling. No y = its top
  // CONFIG.propModels.ceiling.hang.stripLamp m under the ceiling (the rods); a y = its bottom that high, on longer rods. Looks,
  // Claude's proposals from Laurent's references:
  //   A open twin tubes under a steel reflector, end caps holding them (basement-01, hidden-05)
  //   B caged strip: a narrow steel body, twin tubes in a wire cage (medical-01)
  //   C closed steel box with a dirty pale diffuser underneath
  // stripLampHanging 1.4 x 0.25 x up to h (1.8): the same lamp after one rod let go: hanging nearly upright from the other rod's
  // end, the loose rod bent at the ceiling, its power cable sagging to the ceiling. Follows the picked look. Rooms 4.5 m or more.
  // Glow (R1449 B): the tubes or the diffuser glow faintly while their floor's Fusebox is on: an additive layer, one material per
  // look and floor (PropLook.glowMat), so the lamps of one room merge into one more draw call. The model never reads def.id or
  // def.x (built once per look, length and room height); spec.each picks the floor's glow material for each piece.
  function LP() { return CG().lamp || {}; }
  var lampGlows = {};
  function lampGlowMat(look, x) {
    var shift = CG().floorShift || 1000, fl = Math.round((x || 0) / shift), id = 'stripLamp:' + look + ':' + fl;
    if (lampGlows[id]) return lampGlows[id];
    var G = LP(), map = look === 'C' ? diffuserTex() : null;
    return (lampGlows[id] = PropLook.glowMat(id, fl * shift, function () {
      return new THREE.MeshBasicMaterial({ map: map, color: new THREE.Color(G.glow == null ? 0xdfeaf0 : G.glow).multiplyScalar((G.glowLevel == null ? 0.55 : G.glowLevel) * (look === 'C' ? (G.diffuserBoost || 1.5) : 1)),
        transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: true });
    }));
  }
  // look C's diffuser glow: white with grime (darker = less light): brown-grey smudges, dead insects at one end, a dark edge
  function diffuserTex() {
    return K.canvasTex('lamp-diffuser-dirt', 128, 32, function (x, w, h) {
      x.fillStyle = '#ffffff'; x.fillRect(0, 0, w, h);
      var r = K.seeded ? K.seeded(7) : Math.random;
      for (var i = 0; i < 14; i++) { var cx = r() * w, cy = r() * h, rr = 4 + r() * 12, g = x.createRadialGradient(cx, cy, 0, cx, cy, rr);
        g.addColorStop(0, 'rgba(40,36,30,' + (0.15 + r() * 0.3) + ')'); g.addColorStop(1, 'rgba(40,36,30,0)'); x.fillStyle = g; x.fillRect(cx - rr, cy - rr, rr * 2, rr * 2); }
      x.fillStyle = 'rgba(20,18,16,0.85)'; for (var k = 0; k < 9; k++) x.fillRect(w - 18 + r() * 14, 4 + r() * (h - 8), 2, 2);
      x.strokeStyle = 'rgba(0,0,0,0.6)'; x.lineWidth = 3; x.strokeRect(0, 0, w, h);
    });
  }
  // a glow mesh: placeholder material (floor 0) until spec.each points it at the piece's floor
  function glowMesh(parent, look, geo, pos, rot) {
    var m = new THREE.Mesh(geo, lampGlowMat(look, 0)); m.position.fromArray(pos); if (rot) m.rotation.set(rot[0], rot[1], rot[2]);
    m.name = 'glow'; m.userData.lampGlow = look; parent.add(m); return m;
  }
  function lampEach(model, def) {
    var on = LP().glowHanging !== false || def.type !== 'stripLampHanging';
    model.traverse(function (o) { if (o.isMesh && o.userData.lampGlow) { o.material = lampGlowMat(o.userData.lampGlow, def.x); o.visible = on; } });
  }
  // The body in pivot pv: x from x0 to x0 + W, its top at y 0 (it hangs under that line), centred on z. Returns where its glow
  // goes: [[geometry, position, rotation]] in pv space, added in after() (raw meshes, outside the builder's materials).
  var BODY = {
    A: function (b, pv, x0, W, D) { // open twin tubes under a steel reflector
      var cx = x0 + W / 2, rw = D, rh = 0.045, tr = 0.016, ty = -rh - tr - 0.012;
      b.add(pv, 'steel', C('steelBright'), bx(W - 0.04, 0.012, rw * 0.5), [cx, -0.006, 0]);                          // the reflector's flat top
      [-1, 1].forEach(function (s) { b.add(pv, 'steel', C('steelBright'), bx(W - 0.04, 0.012, rw * 0.32), [cx, -rh * 0.55, s * rw * 0.33], [s * 0.75, 0, 0]); }); // its two slanted wings
      [x0 + 0.03, x0 + W - 0.03].forEach(function (x) { b.add(pv, 'steel', C('steel'), bx(0.04, 0.08, 0.14), [x, -0.05, 0]); }); // end caps holding the tubes
      var out = [];
      [-0.035, 0.035].forEach(function (z) {
        b.add(pv, 'paint', C('medWhite'), cylX(tr, W - 0.1, 6), [cx, ty, z], null, { noWear: true });
        out.push([cylX(tr + 0.004, W - 0.12, 6), [cx, ty, z]]);
      });
      return out;
    },
    B: function (b, pv, x0, W, D) { // caged strip: narrow body, twin tubes, a wire cage
      var cx = x0 + W / 2, bw = 0.12, tr = 0.016, ty = -0.07 - tr, cw = bw / 2 + 0.01;
      b.add(pv, 'steel', C('steel'), bx(W, 0.06, bw), [cx, -0.03, 0]);
      [x0 + 0.02, x0 + W - 0.02].forEach(function (x) { b.add(pv, 'steel', C('steel'), bx(0.03, 0.08, bw), [x, -0.09, 0]); }); // end plates holding the tubes and the cage
      var out = [];
      [-0.03, 0.03].forEach(function (z) {
        b.add(pv, 'paint', C('medWhite'), cylX(tr, W - 0.06, 6), [cx, ty, z], null, { noWear: true });
        out.push([cylX(tr + 0.004, W - 0.08, 6), [cx, ty, z]]);
      });
      var n = Math.max(2, Math.round(W / 0.45)), cy = ty - tr - 0.02;
      for (var i = 1; i <= n; i++) { var x = x0 + W * i / (n + 1);                                                  // U wires round the tubes
        b.add(pv, 'steel', C('steel'), tube([V(x, -0.06, -cw), V(x, cy + 0.01, -cw), V(x, cy, 0), V(x, cy + 0.01, cw), V(x, -0.06, cw)], 0.004, 4, 3), [0, 0, 0]); }
      b.add(pv, 'steel', C('steel'), cylX(0.004, W - 0.04, 3), [cx, cy, 0]);                                         // the wire along the bottom
      return out;
    },
    C: function (b, pv, x0, W, D) { // closed box with a dirty diffuser
      var cx = x0 + W / 2, hh = 0.1;
      b.add(pv, 'steel', C('steel'), bx(W, hh - 0.02, D), [cx, -(hh - 0.02) / 2, 0]);
      b.add(pv, 'steel', C('steel'), bx(W, 0.02, D), [cx, -hh + 0.01, 0]);                                           // the lip round the diffuser
      b.add(pv, 'paint', C('medWhite'), bx(W - 0.06, 0.01, D - 0.06), [cx, -hh - 0.003, 0], null, { noWear: true }); // the diffuser
      var g = new THREE.PlaneGeometry(W - 0.07, D - 0.07);
      return [[g, [cx, -hh - 0.01, 0], [PI / 2, 0, 0]]];
    }
  };
  function lampLook(def) { return lookOf(def, 'stripLamp'); }
  function canopy(b, x, z, top) { b.add('root', 'steel', C('steel'), bx(0.08, 0.02, 0.08), [x, top - 0.01, z]); }
  // the whole lamp: the body under y = H, two rods to the ceiling a fifth of its length in from each end
  function stripLamp(b, W, H, D, def, ch) {
    var top = topOf(def, H, ch), L = lampLook(def), glow = BODY[L] ? L : 'A';
    b.pivot('body', 'root', [0, H, 0]); var g = BODY[glow](b, 'body', -W / 2, W, D);                           // the body hangs under y = H
    [-1, 1].forEach(function (s) { var x = s * (W / 2 - W * 0.2); rod(b, x, 0, H, top); canopy(b, x, 0, top); });
    return { each: lampEach, after: function (model) { var P = model.userData.parts.body; g.forEach(function (q) { glowMesh(P, glow, q[0], q[1], q[2]); }); } };
  }
  // the lamp after one rod let go: the body hangs by its end bracket from the west rod's end at pivot 'tilt', turned nearly upright in after(); the loose
  // rod hangs from the ceiling bent half way; the power cable sags from a canopy to the body's upper end
  function stripLampHanging(b, W, H, D, def, ch) {
    var top = topOf(def, H, ch), L = lampLook(def), glow = BODY[L] ? L : 'A', P = LP(), rodL = (CG().hang || {}).stripLamp || 0.4;
    var hx = -W / 2 + W * 0.2, py = top - rodL, a = Math.min(P.hangTilt == null ? 1.25 : P.hangTilt, Math.asin(Math.max(0.2, Math.min(0.98, (py - 0.15) / W))));
    b.pivot('tilt', 'root', [hx, py, 0]);
    var g = BODY[glow](b, 'tilt', -0.03, W, D);                                                                 // hooked on the rod by its end bracket, so the rod shows
    rod(b, hx, 0, py, top); canopy(b, hx, 0, top);
    var fx = W / 2 - W * 0.2, k = P.bentRod == null ? 0.6 : P.bentRod;                                           // the loose rod: straight down, then kinked
    canopy(b, fx, 0, top); rod(b, fx, 0, top - rodL * 0.5, top);
    b.add('root', 'steel', C('steel'), bx(0.025, rodL * 0.55, 0.025), [fx + Math.sin(k) * rodL * 0.27, top - rodL * 0.5 - Math.cos(k) * rodL * 0.27, 0], [0, 0, k]);
    var cx = hx - 0.25, ex = hx + Math.cos(a) * 0.05, ey = py - Math.sin(a) * 0.05 - 0.04;                       // the power cable
    canopy(b, cx, 0.06, top);
    b.add('root', 'polymer', C('black'), tube([V(cx, top - 0.02, 0.06), V(cx - 0.05, top - 0.35, 0.07), V((cx + ex) / 2 - 0.08, py - 0.45, 0.07), V(ex - 0.04, ey - 0.08, 0.04), V(ex, ey, 0.02)], 0.01, 8, 3), [0, 0, 0]);
    return { each: lampEach, after: function (model) {
      var T = model.userData.parts.tilt; T.rotation.z = -a;
      g.forEach(function (q) { glowMesh(T, glow, q[0], q[1], q[2]); });
    } };
  }
  PropLook.define('stripLamp', stripLamp, { name: 'Hanging lamp (ceiling)', note: 'Looks: A open twin tubes under a steel reflector (basement-01, hidden-05); B caged strip, twin tubes in a wire cage (medical-01); C closed steel box with a dirty diffuser. On two rods; no y = it hangs ' + 'CONFIG.propModels.ceiling.hang.stripLamp under the ceiling, a y = its bottom that high on longer rods. The tubes or diffuser glow faintly while the floor is powered (one glow per look and floor). A fixture: never solid.' });
  PropLook.define('stripLampHanging', stripLampHanging, { name: 'Hanging lamp, one rod (ceiling)', note: 'The picked lamp look after one rod let go: hanging nearly upright from the other rod, the loose rod bent, the power cable sagging to the ceiling. h = how far it reaches down (1.8); keep it to rooms 4.5 m or more. Glows as the whole lamp (CONFIG.propModels.ceiling.lamp.glowHanging). Never solid.' });
  PropLook.ceilingLamps = ['stripLamp', 'stripLampHanging'];

  // ================= C3: ceiling grid with tiles missing, and the fallen ceiling =================
  // ceilingGrid 3.0 x 3.0 x 0.05: a dropped ceiling of 0.6 m tiles in a T-grid, CONFIG.propModels.ceiling.hang.ceilingGrid m under
  // the real ceiling (R1452 A: rooms and corridors up to 4.5 m only, the furnishing tool's rule). Side by side at a pitch of 3.0: the
  // bars run along its west and north edges only, so two pieces side by side share one bar. A few tiles are gone (grid.holes [min,
  // max]), one hangs from its edge, the dark void shows above (one black sheet over the piece), and the fallen tiles lie on the floor
  // under their holes (the same piece: no collision). Which tiles: def.v (0, 1, 2: three patterns), else 0; the facing turns it.
  //   A pale stained 0.6 m tiles in a thin steel T-grid (medical-01, hidden-03)
  //   B metal panels in a heavier dark frame (bright and dull panels; perforations not drawn: a texture would be one more material per room)
  // fallenCeiling 3.0 x 2.2 x 0.5 (the grey blocks' size; a floor piece, solid as they are): a 2.4 x 1.8 section of the grid lying
  // tilted on the floor, two tiles out of it, a broken lamp (look C body) across it, two cables trailing off it, loose tiles round it.
  // Follows the grid's look (def.look, else CONFIG.propModels.ceiling.look.ceilingGrid).
  function GR() { return CG().grid || {}; }
  function planeDown(w, d) { var g = new THREE.PlaneGeometry(w, d); g.rotateX(PI / 2); return g.toNonIndexed(); }  // faces the floor
  function planeUp(w, d) { var g = new THREE.PlaneGeometry(w, d); g.rotateX(-PI / 2); return g.toNonIndexed(); }   // faces the ceiling
  var GRID = {
    A: { tile: ['medWhite', 'medWhite', 'medWhite', 'medGrey'], tileKind: 'paint', bar: 'steel', barW: 0.025, barH: 0.03 },
    B: { tile: ['steelBright', 'steelBright', 'steel'], tileKind: 'steel', bar: 'frame', barW: 0.05, barH: 0.06 }
  };
  // the tiles that are gone, as indices i + j * n, from pattern v (seeded, the same every build)
  function holesOf(n, v) {
    var r = K.seeded(11 + (v || 0) * 7919), H = GR().holes || [3, 6], cnt = H[0] + Math.floor(r() * (H[1] - H[0] + 1)), out = [];
    while (out.length < Math.min(cnt, n * n - 2)) { var k = Math.floor(r() * n * n); if (out.indexOf(k) < 0) out.push(k); }
    return { list: out, r: r };
  }
  function ceilingGrid(b, W, H, D, def, ch) {
    var L = lookOf(def, 'ceilingGrid'), S = GRID[L] || GRID.A, t = GR().tile || 0.6, nx = Math.max(1, Math.round(W / t)), nz = Math.max(1, Math.round(D / t));
    var tw = W / nx, td = D / nz, top = topOf(def, H, ch), floor = -PropLook.hangY(def, ch), v = Math.max(0, Math.min(2, def.v | 0));
    var hl = holesOf(Math.max(nx, nz), v), holes = hl.list.filter(function (k) { return k % Math.max(nx, nz) < nx && Math.floor(k / Math.max(nx, nz)) < nz; }), r = hl.r;
    var cx = function (i) { return -W / 2 + (i + 0.5) * tw; }, cz = function (j) { return -D / 2 + (j + 0.5) * td; };
    for (var j = 0; j < nz; j++) for (var i = 0; i < nx; i++) {                                                     // the tiles still up
      if (holes.indexOf(i + j * Math.max(nx, nz)) >= 0) continue;
      var col = S.tile[(i * 3 + j * 5) % S.tile.length];
      b.add('root', S.tileKind, C(col), planeDown(tw - 0.01, td - 0.01), [cx(i), 0.012, cz(j)]);
    }
    for (var a = 0; a < nx; a++) b.add('root', 'steel', C(S.bar), bx(S.barW, S.barH, D), [-W / 2 + a * tw, S.barH / 2, 0]);  // bars along z at the west edges
    for (var c = 0; c < nz; c++) b.add('root', 'steel', C(S.bar), bx(W, S.barH, S.barW), [0, S.barH / 2, -D / 2 + c * td]);  // bars along x at the north edges
    b.add('root', 'polymer', C('black'), planeDown(W, D), [0, Math.min(top - 0.02, 0.3), 0]);                     // the dark void above the holes
    [[-1, -1], [1, 1]].forEach(function (q) { rod(b, q[0] * W / 4, q[1] * D / 4, S.barH, top); });               // hanger wires
    holes.forEach(function (k, n) {
      var i = k % Math.max(nx, nz), j = Math.floor(k / Math.max(nx, nz));
      if (n === 0) {                                                                                              // one tile hangs from its north edge
        var hz = -D / 2 + j * td, hg = bx(tw - 0.02, 0.012, td - 0.02); hg.translate(0, 0, (td - 0.02) / 2); hg.rotateX(1.2); hg.translate(cx(i), 0.005, hz);
        b.add('root', S.tileKind, C(S.tile[0]), hg, [0, 0, 0]); return;
      }
      var fx = cx(i) + (r() - 0.5) * 0.5, fz = cz(j) + (r() - 0.5) * 0.5, yaw = r() * PI, half = r() < 0.35;    // fallen on the floor under its hole (some broken in half)
      b.add('root', S.tileKind, C(S.tile[n % S.tile.length]), bx(half ? tw * 0.55 : tw - 0.02, 0.012, td - 0.02), [fx, floor + 0.006 + n * 0.002, fz], [r() * 0.06, yaw, 0]);
    });
    return { noShadow: true };
  }
  function fallenCeiling(b, W, H, D, def, ch) {
    var L = lookOf(def, 'ceilingGrid'), S = GRID[L] || GRID.A, t = GR().tile || 0.6, nx = 4, nz = 3, sw = nx * t, sd = nz * t, tilt = GR().fallenTilt == null ? 0.17 : GR().fallenTilt;
    var r = K.seeded(29), gone = [5, 10];
    b.pivot('slab', 'root', [-sw / 2 + 0.15, 0.03, -0.05]);                                                    // the slab: its west edge on the floor, tilted up east
    for (var j = 0; j < nz; j++) for (var i = 0; i < nx; i++) {
      if (gone.indexOf(i + j * nx) >= 0) continue;
      b.add('slab', S.tileKind, C(S.tile[(i * 3 + j * 5) % S.tile.length]), planeUp(t - 0.01, t - 0.01), [(i + 0.5) * t, 0.005, -sd / 2 + (j + 0.5) * t]);
    }
    for (var a = 0; a <= nx; a++) b.add('slab', 'steel', C(S.bar), bx(S.barW, S.barH, sd), [a * t, 0.02, 0]);
    for (var c = 0; c <= nz; c++) b.add('slab', 'steel', C(S.bar), bx(sw, S.barH, S.barW), [sw / 2, 0.02, -sd / 2 + c * t]);
    var lamp = bx(1.4, 0.1, 0.25); lamp.rotateY(0.5); b.add('slab', 'steel', C('steel'), lamp, [sw * 0.55, 0.09, 0.1]);            // the broken lamp lying across it
    var dif = planeUp(1.3, 0.2); dif.rotateY(0.5); b.add('slab', 'paint', C('medWhite'), dif, [sw * 0.55, 0.142, 0.1]);
    var px = -sw / 2 + 0.15, sl = function (u, h) { return [px + u * Math.cos(tilt) - h * Math.sin(tilt), 0.03 + u * Math.sin(tilt) + h * Math.cos(tilt)]; };
    var e = sl(sw - 0.1, 0.06), m = sl(sw * 0.55, 0.05);                                                      // cables: off the slab's high east edge and its south edge, to the floor
    b.add('root', 'polymer', C('black'), tube([V(e[0] - 0.25, e[1] + 0.03, 0.3), V(e[0], e[1] + 0.02, 0.35), V(Math.min(W / 2 - 0.08, e[0] + 0.1), e[1] * 0.4, 0.45), V(Math.min(W / 2 - 0.05, e[0] + 0.12), 0.02, 0.8)], 0.012, 6, 3), [0, 0, 0]);
    b.add('root', 'polymer', C('cable'), tube([V(m[0] - 0.1, m[1] + 0.02, -0.6), V(m[0], m[1], -sd / 2 - 0.05), V(m[0] + 0.1, m[1] * 0.3, -sd / 2 - 0.12), V(m[0] + 0.4, 0.02, -D / 2 + 0.05)], 0.012, 6, 3), [0, 0, 0]);
    for (var k = 0; k < 4; k++) {                                                                               // loose tiles round it
      var ang = r() * PI * 2, rx = Math.cos(ang) * (W / 2 - 0.35), rz = Math.sin(ang) * (D / 2 - 0.3);
      b.add('root', S.tileKind, C(S.tile[k % S.tile.length]), bx(k % 2 ? t * 0.5 : t - 0.02, 0.012, t - 0.02), [rx, 0.006, rz], [0, r() * PI, 0]);
    }
    return { after: function (model) { model.userData.parts.slab.rotation.z = tilt; } };
  }
  PropLook.define('ceilingGrid', ceilingGrid, { name: 'Ceiling grid, tiles missing (ceiling)', note: 'Looks: A pale stained 0.6 m tiles in a thin steel T-grid; B metal panels in a heavier dark frame. 3 x 3 m, 0.4 m under the ceiling (no y), side by side at a pitch of 3 m; 3 to 6 tiles gone (def.v 0 to 2: which), one hanging by its edge, the void dark above, the fallen tiles on the floor under the holes. Rooms and corridors up to 4.5 m only (R1452 A). A fixture: never solid.' });
  PropLook.define('fallenCeiling', fallenCeiling, { name: 'Fallen ceiling', note: 'A 2.4 x 1.8 m section of the ceiling grid (its look) lying tilted on the floor, two tiles out of it, a broken strip lamp across it, cables trailing off, loose tiles round it. 3.0 x 2.2 x 0.5, the size of the grey "fallen ceiling" blocks (hidden wing), solid as they are.' });
  PropLook.ceilingGrids = ['ceilingGrid', 'fallenCeiling'];

  // ================= C4: upper-wall pieces for tall rooms =================
  // Wall fixtures (never solid), their back on the wall (z = -d/2), facing +z into the room, y = their bottom above the floor
  // (CONFIG.propModels.defaultY when the map gives none). One look each, following the picked runs (R1450):
  //   wallDuct 0.6 x 0.4 x to the ceiling, bottom 3.0 m: the rectangular duct (look B) up the wall, flange frames every 1.5 m, wall
  //     straps, an intake grille near its foot; at the top it turns 90 degrees out along the ceiling and ends in an open flange 0.5 m
  //     out from its front, at a duct run's height (ceiling.hang.ductRun), so a ductRun leaving the wall there joins it
  //   wallConduit 0.4 x 0.1 x to the ceiling, bottom 2.5 m: three thin grey conduits in clips every metre, a junction box at the foot
  //   ventGrille 0.8 x 0.1 x 0.5, bottom 4.0 m (2.4 m in a room under 5 m: CONFIG.propModels.lowY): a louvred steel grille in a
  //     frame, dark behind, one louvre bent out
  // The risers read the room height (built once per room height and y); h on the map is only the editor's box.
  function riseOf(def, ch) { var y = def.y != null ? def.y : ((K.PM().defaultY || {})[def.type] || 3); return Math.max(0.3, (ch || 3) - y); }
  function wallDuct(b, W, H, D, def, ch) {
    var R = riseOf(def, ch), z0 = -D / 2, h = Math.min(CG().ductD || 0.6, 0.45), hang = (CG().hang || {}).ductRun || 0.12;
    var ty = Math.max(0.6, R - hang - h), dw = W - 0.04, dd = D - 0.04, zc = z0 + 0.02 + dd / 2;               // ty: the bottom of the turn
    b.add('root', 'steel', C('steelBright'), bx(dw, ty + h, dd), [0, (ty + h) / 2, zc]);                        // the riser, up into the turn
    b.add('root', 'steel', C('steel'), bx(dw + 0.03, 0.035, dd + 0.03), [0, 0.02, zc]);                         // foot frame
    for (var y = 1.5; y < ty - 0.1; y += 1.5) b.add('root', 'steel', C('steel'), bx(dw + 0.03, 0.035, dd + 0.03), [0, y, zc]); // flange frames
    for (var s = 0.75; s < ty; s += 1.5) b.add('root', 'steel', C('steel'), bx(dw + 0.08, 0.04, 0.012), [0, s, zc + dd / 2 + 0.006]); // wall straps across its front
    for (var k = 0; k < 4; k++) b.add('root', 'steel', C('steel'), bx(dw - 0.12, 0.012, 0.02), [0, 0.15 + k * 0.07, zc + dd / 2 + 0.008], [0.5, 0, 0]); // intake grille louvres
    var out = 0.5, zt = z0 + D + out;                                                                           // the turn along the ceiling
    b.add('root', 'steel', C('steelBright'), bx(dw, h, zt - (z0 + 0.02 + dd)), [0, ty + h / 2, (z0 + 0.02 + dd + zt) / 2]);
    b.add('root', 'steel', C('steel'), bx(dw + 0.03, h + 0.03, 0.035), [0, ty + h / 2, zt - 0.02]);              // the open flange a duct run joins
    rod(b, 0, zt - 0.2, ty + h, R);
  }
  function wallConduit(b, W, H, D, def, ch) {
    var R = riseOf(def, ch), z0 = -D / 2, jb = 0.3, r = 0.017, zc = z0 + 0.03;
    b.add('root', 'steel', C('frame'), bx(Math.min(W, 0.34), jb, 0.12), [0, jb / 2, z0 + 0.06]);                 // junction box
    b.add('root', 'steel', C('steel'), bx(Math.min(W, 0.34) - 0.04, jb - 0.04, 0.01), [0, jb / 2, z0 + 0.125]);  // its lid
    [-0.1, 0, 0.1].forEach(function (x) { b.add('root', 'steel', C('steel'), cylY(r, R - jb, 6), [x, jb + (R - jb) / 2, zc]); });
    for (var y = jb + 0.7; y < R - 0.1; y += 1.0) b.add('root', 'steel', C('frame'), bx(0.28, 0.035, 0.045), [0, y, zc + 0.008]); // clips
  }
  function ventGrille(b, W, H, D, def, ch) {
    var z0 = -D / 2, f = 0.05;
    b.add('root', 'polymer', C('black'), bx(W - 2 * f, H - 2 * f, 0.01), [0, H / 2, z0 + 0.01]);                 // dark behind
    [[0, f / 2, W, f], [0, H - f / 2, W, f]].forEach(function (q) { b.add('root', 'steel', C('steel'), bx(q[2], q[3], D), [q[0], q[1], 0]); });
    [-1, 1].forEach(function (s) { b.add('root', 'steel', C('steel'), bx(f, H - 2 * f, D), [s * (W / 2 - f / 2), H / 2, 0]); });
    var n = 6, bent = 2;
    for (var i = 0; i < n; i++) {
      var y = f + (i + 0.5) * (H - 2 * f) / n, bend = i === bent;
      b.add('root', 'steel', C('steelBright'), bx(W - 2 * f - (bend ? 0.06 : 0), 0.008, (H - 2 * f) / n * 1.25), [bend ? 0.03 : 0, y, bend ? 0.02 : 0], [bend ? 1.1 : 0.6, 0, bend ? 0.08 : 0]);
    }
  }
  function cylY(r, h, n) { return K.cylY(r, h, n); }
  PropLook.define('wallDuct', wallDuct, { name: 'Wall duct riser', note: 'The rectangular duct (look B) up the wall from 3.0 m to the ceiling: flange frames every 1.5 m, wall straps, an intake grille at its foot; at the top it turns out 0.5 m along the ceiling to an open flange where a duct run leaving the wall joins it. y = its bottom. A fixture: never solid.' });
  PropLook.define('wallConduit', wallConduit, { name: 'Conduit riser', note: 'Three thin grey conduits up the wall in clips every metre, from a junction box at its foot (2.5 m) to the ceiling. y = its bottom. A fixture: never solid.' });
  PropLook.define('ventGrille', ventGrille, { name: 'High vent grille', note: 'A louvred steel grille in a frame, dark behind, one louvre bent out. 0.8 x 0.5; y = its bottom: 4.0 m, 2.4 m in a room under 5 m. A fixture: never solid.' });
  PropLook.upperWall = ['wallDuct', 'wallConduit', 'ventGrille'];
  PropLook.ceilingTypes = ['ductRun', 'cableTray', 'pipeRun'];
  PropLook.ceilingJoins = ['ductElbow', 'ductVent', 'pipeElbow', 'cableTrayBroken'];
})();
