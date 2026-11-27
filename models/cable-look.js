// CableLook (2026-11-19, R861, Laurent: "build props now"; the hanging cable bundles of his Work Bay picture, The RIG).
// A new ceiling fixture 'hangingCables' (no collision, like the surgical lamp): cables hung from the ceiling of a tall room.
// Three looks to pick from, Claude's proposal from the picture (dark rubber cables, a few coloured ones, steel hangers):
//   A  sagging loops: two ceiling hangers W apart, five cables of different thickness dropping from them and sagging
//      between, each to a different low point; ties where they bunch at the hangers
//   B  drop to the floor: a short cable tray on the ceiling, six cables falling from it, tied together half way down,
//      splaying out at the bottom and lying loose on the floor (a repair in progress)
//   C  umbilical: one thick ribbed service hose from a ceiling hanger sweeping down to a plug at the far end (y = the
//      plug's height, to plug into a shuttle's hull or a machine), hazard tape bands, two thin cables running along it
// Which look: def.look ('A', 'B', 'C'), else CONFIG.propModels.cableLook. Map: w x d = footprint (the span runs along the
// prop's own x; facing turns it), y = height of the lowest point above the floor (B: 0, it lies on the floor), the top is
// the room's ceiling. Origin at the lowest point. Budget CONFIG.propModels.budgets.hangingCables.
(function () {
  if (typeof PropLook === 'undefined' || !PropLook.define) return;
  var K = PropLook.kit, C = K.C, bx = K.bx, cylY = K.cylY;
  function seedOf(def) { var s = 7; String((def && def.id) || '').split('').forEach(function (ch) { s = (s * 31 + ch.charCodeAt(0)) % 997; }); return s + 1; }
  function V(x, y, z) { return new THREE.Vector3(x, y, z); }
  // a cable along points (smooth curve), radius r, n segments, 4 or 5 sides; non-indexed and smooth like the kit's torus
  function tube(pts, r, n, sides) {
    var g = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts, false, 'catmullrom', 0.5), n, r, sides || 4, false).toNonIndexed();
    g.userData.round = true; return g;
  }
  function CM() { return (K.PM().cables || {}); }
  function cableColour(i) { var cs = CM().colours || ['black', 'cable', 'black', 'valve', 'pipe', 'hazard']; return C(cs[i % cs.length]) || C('black'); }
  function hanger(b, x, top, z, w) { // a steel clamp block under a short strut from the ceiling plate
    b.add('root', 'steel', C('frame'), bx(w, 0.04, 0.3), [x, top - 0.02, z]);
    b.add('root', 'steel', C('steel'), bx(0.06, 0.35, 0.06), [x, top - 0.2, z]);
    b.add('root', 'steel', C('camDark'), bx(w * 0.9, 0.12, 0.22), [x, top - 0.43, z]);
  }
  function tie(b, x, y, z, r) { b.add('root', 'polymer', C('hazard'), cylY(r, 0.05, 6), [x, y, z], null, { noWear: true }); }

  var LOOKS = {
    // ---------- A: sagging loops between two hangers ----------
    A: function (b, W, H, D, def, top) {
      var R = K.seeded(seedOf(def)), hx = W / 2 - 0.2, hy = top - 0.5, n = 5;
      hanger(b, -hx, top, 0, 0.3); hanger(b, hx, top, 0, 0.3);
      for (var i = 0; i < n; i++) {
        var r = 0.018 + R() * 0.03, low = i === 0 ? 0 : 0.2 + R() * Math.min(1.6, top * 0.35), z = (i - (n - 1) / 2) * Math.min(0.08, D / n);
        var drop = hy - low, pts = [V(-hx, hy, z), V(-hx * 0.97, hy - drop * 0.35, z), V(-hx * 0.75, low + drop * 0.12, z * 1.6), V(0, low, z * 2),
          V(hx * 0.75, low + drop * 0.12, z * 1.6), V(hx * 0.97, hy - drop * 0.35, z), V(hx, hy, z)];
        b.add('root', 'polymer', cableColour(i), tube(pts, r, 14, 4), [0, 0, 0]);
      }
      [-1, 1].forEach(function (s) { tie(b, s * hx * 0.985, hy - 0.5, 0, 0.13); });
    },
    // ---------- B: a bundle falling from a ceiling tray onto the floor ----------
    B: function (b, W, H, D, def, top) {
      var R = K.seeded(seedOf(def)), n = 6, ty = top - 0.25, mid = top * 0.45;
      b.add('root', 'steel', C('frame'), bx(Math.min(W, 1.2), 0.12, 0.45), [0, ty, 0]);              // cable tray
      b.add('root', 'steel', C('steel'), bx(0.05, 0.25, 0.05), [-Math.min(W, 1.2) / 2 + 0.1, top - 0.1, 0]);
      b.add('root', 'steel', C('steel'), bx(0.05, 0.25, 0.05), [Math.min(W, 1.2) / 2 - 0.1, top - 0.1, 0]);
      for (var i = 0; i < n; i++) {
        var a = i / n * Math.PI * 2 + R() * 0.6, sx = (i - (n - 1) / 2) * 0.07, r = 0.02 + R() * 0.025;
        var ex = Math.cos(a) * (W / 2 - 0.15) * (0.6 + R() * 0.4), ez = Math.sin(a) * (D / 2 - 0.15) * (0.6 + R() * 0.4);
        var pts = [V(sx, ty - 0.06, 0), V(sx * 0.5, mid + (top - mid) * 0.5, sx * 0.3), V(sx * 0.2, mid, 0), V(sx * 0.6 + ex * 0.08, 0.6, ez * 0.08),
          V(ex * 0.35, r + 0.06, ez * 0.35), V(ex * 0.75, r, ez * 0.75 + (R() - 0.5) * 0.3), V(ex, r, ez)];
        b.add('root', 'polymer', cableColour(i), tube(pts, r, 13, 4), [0, 0, 0]);
      }
      tie(b, 0, mid + 0.05, 0, 0.13); tie(b, 0, mid + (top - mid) * 0.5, 0, 0.12);
    },
    // ---------- C: one umbilical hose from the ceiling to a plug ----------
    C: function (b, W, H, D, def, top) {
      var hx = -W / 2 + 0.3, px = W / 2 - 0.25, hy = top - 0.55, drop = hy;
      hanger(b, hx, top, 0, 0.35);
      var pts = [V(hx, hy, 0), V(hx + 0.05, hy - drop * 0.45, 0), V(hx + W * 0.2, drop * 0.12, 0.05), V(px - W * 0.3, -0.05 + 0.25, 0.08), V(px - 0.35, 0.02, 0.02), V(px - 0.05, 0, 0)];
      var curve = new THREE.CatmullRomCurve3(pts, false, 'catmullrom', 0.5);
      b.add('root', 'polymer', C('black'), tube(pts, 0.09, 26, 6), [0, 0, 0]);                        // the hose
      // hazard tape bands along it
      [0.18, 0.34, 0.5, 0.66, 0.82].forEach(function (t) {
        var seg = []; for (var k = 0; k <= 2; k++) seg.push(curve.getPoint(Math.min(1, t + k * 0.012)));
        b.add('root', 'polymer', C('hazard'), tube(seg, 0.097, 2, 6), [0, 0, 0], null, { noWear: true });
      });
      [[0.13, C('cable')], [-0.13, C('valve')]].forEach(function (o) {                                 // two thin cables alongside
        var p2 = pts.map(function (p, k) { return V(p.x, p.y + (k ? 0 : 0), p.z + o[0] * (k === pts.length - 1 ? 0.4 : 1)); });
        b.add('root', 'polymer', o[1], tube(p2, 0.02, 16, 4), [0, 0, 0]);
      });
      // the plug: a steel coupling with a yellow collar, pointing along +x
      var g = cylY(0.13, 0.28, 8); g.rotateZ(Math.PI / 2); b.add('root', 'steel', C('steel'), g, [px + 0.1, 0, 0]);
      var c2 = cylY(0.15, 0.06, 8); c2.rotateZ(Math.PI / 2); b.add('root', 'paint', C('hazard'), c2, [px - 0.02, 0, 0]);
    }
  };
  PropLook.define('hangingCables', function (b, W, H, D, def, ceil) {
    var look = def.look || K.PM().cableLook || 'A', y = def.y != null ? def.y : ((K.PM().defaultY || {}).hangingCables || 0);
    var top = Math.max(1.2, (ceil || 3) - y); // model space: the lowest point 0, the ceiling at top
    (LOOKS[look] || LOOKS.A)(b, W, H, D, def, top);
  }, { name: 'Hanging cables (ceiling)', note: 'R861 (2026-11-19, The RIG Work Bay): cable bundles hung from the ceiling of a tall room. Looks: A sagging loops between two hangers, B a bundle falling from a ceiling tray onto the floor, C one umbilical hose with hazard tape from a hanger to a plug. A fixture: no collision; y = its lowest point above the floor.' });
})();
