// SurfaceFill (F1 of the furnishing plan, 2026-11-18): what stands on a table, desk, counter or shelf top whose BluuPrints
// Contents field is Sparse or Full. Pure logic, no graphics; the models are in models/surface-items.js.
//   SurfaceFill.plan(S, key, surfaces, level, sector) -> [{ item, v, s, x, y, z, yaw, tip }]
//     S: CONFIG.propModels.surface; key: the prop's id (the seed: the same every load); level: 'empty' | 'sparse' | 'full' | 'part' (2026-11-25: about half of the surfaces filled, shelves)
//     surfaces: [{ x, y, z, w, d, h, only, skip }] in the prop's model space (front = +z), h = the room above the top (null = any),
//       only / skip: item ids it takes / never takes
//     sector: picks the surface set (S.sets[sector], else S.sets[S.defaultSet])
//     Each item: its id, variant v, surface index s, centre x, z and top y in model space, yaw (radians), tip (lying on its side)
//   Items never overlap (their turned footprints plus S.gap) and stay S.edge in from every edge. zone 'back' items stand in the
//   back half (monitors, lamps, binders), 'front' ones in the front half (keyboards). Never solid: nothing here blocks anything.
var SurfaceFill = (function () {
  function hash(str) { var h = 2166136261; for (var i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; }
  function rng(seed) { var s = seed % 2147483647; if (s <= 0) s += 2147483646; return function () { s = s * 16807 % 2147483647; return (s - 1) / 2147483646; }; }
  function setFor(S, sector) {
    var st = (S.sets || {})[sector]; if (st == null) st = S.sets[S.defaultSet];
    if (typeof st === 'string') st = S.sets[st];
    return st || {};
  }
  function size(it, tip) { return tip ? { w: it.h, d: it.d, h: Math.max(it.w, it.d) * 0.5 } : { w: it.w, d: it.d, h: it.h }; }

  function plan(S, key, surfaces, level, sector) {
    if (!S || !level || level === 'empty') return [];
    var dens = (S.density || {})[level]; if (!dens) return [];
    // 2026-11-25 (R1429, Laurent "yes"): level 'part' = a partly filled shelf: about half of the boards carry things (S.partItems
    // when the Sector's set has any), the others stay bare for Free loot. Which boards: seeded by the prop's id.
    var part = level === 'part', keepS = null;
    if (part) {
      keepS = (surfaces || []).map(function (sf, si) { return hash('part:' + String(key) + ':' + si) % 2 === 0; });
      if (keepS.length > 1 && (keepS.every(Boolean) || !keepS.some(Boolean))) keepS = keepS.map(function (v, si) { return si % 2 === 0; });
    }
    var set = setFor(S, sector), r = rng(hash('fill:' + String(key)) || 1), out = [];
    var edge = S.edge == null ? 0.03 : S.edge, gap = S.gap == null ? 0.03 : S.gap, turn = S.turn == null ? 0.35 : S.turn;
    (surfaces || []).forEach(function (sf, si) {
      var pool = Object.keys(set).filter(function (id) { var it = S.items[id]; return it && set[id] > 0 && (sf.h == null || it.h <= sf.h) && it.w <= sf.w - 2 * edge + 0.001; });
      if (sf.only) pool = pool.filter(function (id) { return sf.only.indexOf(id) >= 0; });  // a surface may name the items it takes (only)
      if (sf.skip) pool = pool.filter(function (id) { return sf.skip.indexOf(id) < 0; });  // or the ones it never takes (skip)
      if (part) { if (!keepS[si]) return; var pp = pool.filter(function (id) { return (S.partItems || []).indexOf(id) >= 0; }); if (pp.length) pool = pp; }
      if (!pool.length) return;
      var total = 0; pool.forEach(function (id) { total += set[id]; });
      var area = sf.w * sf.d, n = Math.round(area * dens);
      if (n < 1 && area >= (S.minArea || 0.1)) n = 1;
      n = Math.min(n, S.maxPer || 40);
      var placed = [];
      for (var k = 0; k < n; k++) {
        var pick = r() * total, id = pool[0];
        for (var i = 0; i < pool.length; i++) { pick -= set[pool[i]]; if (pick <= 0) { id = pool[i]; break; } }
        var it = S.items[id], tip = !!it.tip && r() < (S.tipChance || 0), sz = size(it, tip);
        if (tip && sf.h != null && sz.h > sf.h) tip = false, sz = size(it, false);
        var yaw = it.straight ? (r() - 0.5) * 0.2 : it.zone === 'back' ? (r() - 0.5) * 0.5 : (r() - 0.5) * 2 * turn;
        var c = Math.abs(Math.cos(yaw)), s = Math.abs(Math.sin(yaw)), aw = sz.w * c + sz.d * s, ad = sz.w * s + sz.d * c;
        var xr = sf.w / 2 - edge - aw / 2, z0 = -sf.d / 2 + edge + ad / 2, z1 = sf.d / 2 - edge - ad / 2;
        if (xr < 0 || z1 < z0) continue;
        if (it.zone === 'back') z1 = Math.max(z0, Math.min(z1, z0 + sf.d * 0.25));
        else if (it.zone === 'front') z0 = Math.min(z1, Math.max(z0, z1 - sf.d * 0.3));
        for (var t = 0; t < (S.tries || 20); t++) {
          var x = (r() * 2 - 1) * xr, z = z0 + r() * (z1 - z0);
          var hit = placed.some(function (q) { return Math.abs(q.x - x) < (q.aw + aw) / 2 + gap && Math.abs(q.z - z) < (q.ad + ad) / 2 + gap; });
          if (hit) continue;
          placed.push({ x: x, z: z, aw: aw, ad: ad });
          out.push({ item: id, v: Math.floor(r() * (it.variants || 1)), s: si, x: sf.x + x, y: sf.y, z: sf.z + z, yaw: yaw, tip: tip });
          break;
        }
      }
    });
    return out;
  }
  return { plan: plan, hash: hash, rng: rng, setFor: setFor };
})();
