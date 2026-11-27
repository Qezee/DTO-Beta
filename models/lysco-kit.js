// LysCo parts (3D Assets, Round 38, 2026-11-10): shared by the Cutting Torch and Hammer options.
// Laurent: "industrial pragmatism style ... branded with the word LysCo written in white corporate font".
// Shapes and colours are Claude's proposals (placeholders in CONFIG.weaponModels.colours, LysCo set).
//
// LysKit.mark(b, pivot, side, x, y, z, h, turn, mono)  the LysCo logo, h metres tall, on a flat face (2026-11-22: Laurent's
//   logo, two tones: white Lys, orange CO; mono true = the all-white version, for orange surfaces):
//   side +1 faces +x, -1 faces -x, 'up' faces +y (then x is the surface height and y the z position);
//   'turn' turns it in its face (PI / 2 reads along a vertical handle)
// LysKit.knob(b, pivot, r, pos, side)  knurled valve knob on a side face (side +1 right, -1 left)
// LysKit.band(b, pivot, kind, colour, r, len, pos, sides)  a painted band round a tube along z
// LysKit.vents(b, pivot, side, x, y, zs, w, h)  dark slots on a side face
var LysKit = (function () {
  var K = WeaponKit, PI = Math.PI;
  function mark(b, pivot, side, x, y, z, h, turn, mono) {
    var geo = K.decal(h * K.lyscoAspect, h), t = turn || 0, X = x + 0.0005, kind = mono ? 'decal:lyscoMono' : 'decal:lysco';
    if (side === 'up') b.add(pivot, kind, 'lysWhite', geo, [0, X, y], [-PI / 2, 0, t], { noWear: true });
    else b.add(pivot, kind, 'lysWhite', geo, [side * X, y, z], [0, side * PI / 2, t], { noWear: true });
  }
  function knob(b, pivot, r, p, side) {
    b.add(pivot, 'steel', 'steel', K.cyl(r * 0.45, 0.01, 6), [p[0] - side * 0.005, p[1], p[2]], [0, PI / 2, 0]);
    b.add(pivot, 'polymer', 'polymer', K.cyl(r, 0.012, 8), [p[0] + side * 0.004, p[1], p[2]], [0, PI / 2, 0]);
  }
  function band(b, pivot, kind, colour, r, len, p, sides) { b.add(pivot, kind, colour, K.cyl(r, len, sides || 10), p, null, { noWear: true }); }
  function vents(b, pivot, side, x, y, zs, w, h) {
    zs.forEach(function (z) { b.add(pivot, 'polymer', 'polymer', K.box(0.0008, h, w), [side * (x + 0.0003), y, z], null, { noWear: true }); });
  }
  return { mark: mark, knob: knob, band: band, vents: vents };
})();
