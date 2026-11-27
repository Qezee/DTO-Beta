// Bolts as the currency (2026-11-26, Laurent: "now that they are the main currency of the game, they should have a more
// polished and distinct look, specifically in the inventory slot as players will be amassing a lot of them").
// Three looks for Laurent to pick (CONFIG.itemModels.pick.upgrade.bolts: 'D', 'E' or 'F'; looks A to C stay in item-models.js).
// The picture grows with the stack: CONFIG.itemModels.boltPile maps a stack's count to how many bolts are drawn, so a full
// stack reads apart from a single bolt at a glance. The pile number is in the item's spec (ItemLook.spec: sp.pile), so
// the grid picture, the floor model and the Dossier all show it. Shapes, colours and layouts are [CLAUDE] proposals.
//   D. Machined: bright machined steel bolts with a brass washer under the head, cut threads; a loose heap as the stack grows
//   E. Bundled: steel bolts tied side by side with brass bands, like a roll of coins; the bundle grows as the stack grows
//   F. Brass: brass bolts with a dark steel nut run onto the thread; a loose heap as the stack grows
// BoltMoney.build(b, look, pile) adds the parts to an item-models builder (resting on the floor, long side along x).
// BoltMoney.pile(count) -> how many bolts a stack of count shows.
var BoltMoney = (function () {
  var K = WeaponKit, PI = Math.PI;
  function C() { return CONFIG.itemModels.boltMoney; }

  function pile(count) {
    var P = CONFIG.itemModels.boltPile, n = P.bolts[0];
    for (var i = 0; i < P.counts.length; i++) if ((count || 1) >= P.counts[i]) n = P.bolts[i];
    return n;
  }

  // One bolt lying on its hex flat, head toward -axis. o: { x, z, y (extra lift), yaw, sc, look, rich (single: cut threads) }
  function bolt(b, o) {
    var L = C().looks[o.look], sc = o.sc, r = 0.0045 * sc * (o.thick || 1), len = 0.034 * sc * (o.short || 1), hr = 0.0085 * sc, hl = 0.006 * sc;
    var a = o.yaw, dx = Math.sin(a), dz = Math.cos(a), y = (o.y || 0) + hr * Math.cos(PI / 6);
    function at(t) { return [o.x + dx * t, y, o.z + dz * t]; } // a point t m along the axis from the bolt's middle
    var sides = o.rich ? 10 : 7;
    b.add('root', L.kind, L.body, K.cyl(hr, hl, 6), at(-len / 2), [0, a, PI / 6]);                                  // the hex head
    b.add('root', L.kind, L.body, K.cyl(hr * 0.86, hl * 0.22, 6, hr * 0.7), at(-len / 2 - hl * 0.6), [0, a, PI / 6]); // its chamfered top
    b.add('root', L.kind, L.body, K.cyl(r, len, sides), at(hl / 2), [0, a, 0]);                                      // the shank
    if (L.washer) b.add('root', 'steel', L.washer, K.cyl(hr * 0.98, 0.0016 * sc, o.rich ? 12 : 8), at(-len / 2 + hl / 2 + 0.0008 * sc), [0, a, 0], { noWear: true });
    var tEnd = len / 2 + hl / 2, tLen = len * 0.5;
    if (o.rich) for (var k = 0; k < 6; k++) b.add('root', L.kind, L.thread, K.cyl(r * 1.13, 0.0011 * sc, 10), at(tEnd - 0.002 * sc - k * tLen / 6), [0, a, 0]); // cut threads
    else b.add('root', L.kind, L.thread, K.cyl(r * 1.05, tLen, sides), at(tEnd - tLen / 2 - 0.0006 * sc), [0, a, 0]); // threads as a darker band
    if (o.rich) b.add('root', L.kind, L.thread, K.cyl(r * 0.72, 0.0014 * sc, sides, r * 1.02), at(tEnd + 0.0007 * sc), [0, a, 0]); // the chamfered tip (one big bolt only: triangles)
    if (L.nut) b.add('root', 'steel', L.nut, K.cyl(hr * 0.92, hl * 0.85, 6), at(tEnd - tLen * 0.45), [0, a, PI / 6]); // a nut run onto the thread
  }

  // A loose heap: the first bolts lie on the floor, the later ones (layer 1) across them. Positions in units of one pile bolt
  var HEAP = [ // [x, z, yaw, layer]
    [0, 0, 0.35, 0], [-0.55, 0.42, -0.6, 0], [0.6, -0.38, 2.4, 0], [0.05, -0.05, 1.75, 1],
    [-0.62, -0.55, 1.1, 0], [0.58, 0.62, -1.25, 0], [-0.2, 0.55, 2.85, 1], [0.32, -0.6, 0.05, 1]
  ];
  function heap(b, look, n) {
    var Z = C(), sc = n === 1 ? Z.singleScale : Z.pileScale, u = 0.034 * sc * 1.05, lift = 0.0085 * sc * 1.55;
    if (n === 1) { bolt(b, { x: 0, z: 0, yaw: PI / 2, sc: sc, look: look, rich: true }); return; }
    for (var i = 0; i < Math.min(n, HEAP.length); i++) {
      var h = HEAP[i];
      bolt(b, { x: h[0] * u * Z.pileShort, z: h[1] * u * Z.pileShort, y: h[3] * lift, yaw: h[2], sc: sc, look: look, rich: false, thick: Z.pileThick, short: Z.pileShort });
    }
  }

  // A bundle: bolts standing head up, packed by their heads and tied round the shanks with a band (seen from above: a
  // honeycomb of hex heads, like a roll of coins). One Bolt lies down with the band round its shank.
  var PACK = { 3: [[-0.5, 0.289], [0.5, 0.289], [0, -0.577]], 5: [[-1, 0.3], [0, 0.3], [1, 0.3], [-0.5, -0.566], [0.5, -0.566]],
    7: [[0, 0], [1, 0], [-1, 0], [0.5, 0.866], [-0.5, 0.866], [0.5, -0.866], [-0.5, -0.866]] }; // [x, z] in head spacings
  function standing(b, L, x, z, sc) {
    var r = 0.0045 * sc, len = 0.034 * sc, hr = 0.0085 * sc, hl = 0.006 * sc, UP = [PI / 2, 0, 0], HEX = [PI / 2, 0, PI / 6];
    b.add('root', L.kind, L.thread, K.cyl(r, len, 7), [x, len / 2, z], UP);
    b.add('root', L.kind, L.body, K.cyl(hr, hl, 6), [x, len + hl / 2, z], HEX);
    b.add('root', L.kind, L.body, K.cyl(hr * 0.86, hl * 0.22, 6, hr * 0.7), [x, len + hl * 1.11, z], HEX);
    if (L.washer) b.add('root', 'steel', L.washer, K.cyl(hr * 0.98, 0.0016 * sc, 12), [x, len - 0.0008 * sc, z], UP, { noWear: true });
  }
  function bundle(b, look, n) {
    var Z = C(), L = Z.looks[look], sc;
    if (n === 1) { // one Bolt: lying, a band round its shank
      sc = Z.singleScale; bolt(b, { x: 0, z: 0, yaw: PI / 2, sc: sc, look: look, rich: true });
      b.add('root', 'plastic', L.band, K.cyl(0.0045 * sc * 1.45, 0.006 * sc, 12), [0.0002, 0.0085 * sc * Math.cos(PI / 6), 0], [0, PI / 2, 0], { noWear: true });
      return;
    }
    sc = Z.pileScale;
    var keys = Object.keys(PACK).map(Number).filter(function (k) { return k <= n; }), pk = PACK[keys[keys.length - 1]];
    var hr = 0.0085 * sc, r = 0.0045 * sc, len = 0.034 * sc, s = hr * 2 * 1.02, reach = 0;
    pk.forEach(function (p) { standing(b, L, p[0] * s, p[1] * s, sc); reach = Math.max(reach, Math.hypot(p[0] * s, p[1] * s)); });
    var ring = new THREE.TorusGeometry(reach + r * 1.25, 0.0022 * sc, 4, 18).toNonIndexed(); ring.userData.round = true; // one open band (a solid one showed as a yellow cup between the heads)
    b.add('root', 'plastic', L.band, ring, [0, len * 0.55, 0], [PI / 2, 0, 0], { noWear: true });
  }

  function build(b, look, n) {
    n = n || 1;
    if (C().looks[look].bundle) bundle(b, look, n); else heap(b, look, n);
  }

  return { build: build, pile: pile };
})();
