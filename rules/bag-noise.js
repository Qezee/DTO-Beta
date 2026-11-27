// 2026-11-26 (Laurent): the worn Storage item makes noise as you move (CONFIG.storageNoise). Pure numbers (tests/bag-noise.test.js).
// BagNoiseRules.of(S, worn)               { cells, mat } of the worn Storage item, or null (none, or not a Storage item)
// BagNoiseRules.add(S, worn, kind, f)     m added to a step's noise radius. kind 'walkStep' | 'sprintStep' (anything else: 0);
//                                         f: the speed gauge's share for a walk (0 bottom tick .. 1 full walk; default 1)
// BagNoiseRules.vol(S, worn, kind, f)     the rustle's loudness for that step (0 = none)
var BagNoiseRules = (function () {
  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
  function of(S, w) {
    if (!S || !S.on || !w || !w.inner) return null;
    return { cells: (w.inner.cols || 0) * (w.inner.rows || 0), mat: (S.mat && S.mat[w.item]) || 'cloth' };
  }
  function share(kind, f) { return kind === 'sprintStep' ? 1 : kind === 'walkStep' ? clamp(f == null ? 1 : f, 0, 1) : 0; }
  function add(S, w, kind, f) {
    var b = of(S, w), k = share(kind, f); if (!b || !k) return 0;
    var cells = S.rangeCells && S.rangeCells[w.item] != null ? S.rangeCells[w.item] : b.cells; // 2026-11-26: Black Bag and Rook Bag heard closer than their size
    return Math.min(S.maxAdd, cells * S.addPerCell[kind === 'sprintStep' ? 'sprint' : 'walk'] * k);
  }
  function vol(S, w, kind, f) {
    var b = of(S, w), k = share(kind, f); if (!b || !k || !b.cells) return 0;
    var cells = S.volCells && S.volCells[w.item] != null ? S.volCells[w.item] : b.cells; // 2026-11-26: the Craftsman as loud as the Weapon Box
    var z = clamp((cells - S.minCells) / Math.max(1, S.fullCells - S.minCells), 0, 1);
    return (S.vol[b.mat] || 0) * (S.minVol + (1 - S.minVol) * z) * k * (kind === 'sprintStep' ? 1 : S.walkVol);
  }
  return { of: of, add: add, vol: vol };
})();
