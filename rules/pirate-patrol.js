// 2026-11-26 (Laurent): Rogues as station guards on the maps in CONFIG.pirates.guards.maps (Ring Station). Pure rules (no Three.js).
//   PiratePatrol.on(base, mapId)          -> guards on this map?
//   PiratePatrol.config(base, mapId)      -> the Pirate settings for this map: base with guards.override merged in on a guard map
//                                            (the Rogue walks upright with its light on, fights from the normal meter, never loots or flees).
//                                            Copies only along the override's keys; kept per map and base.
//   PiratePatrol.route(cands, n, rng, gap) -> the ids of a loop: n of cands ({ id, x, z, d }: d = walking m from the start),
//                                            ordered nearest next from the start (straight line), no two stops closer than gap m.
//   PiratePatrol.next(st)                  -> the next stop id of st = { ids, i }, round and round
var PiratePatrol = (function () {
  'use strict';
  function on(base, mapId) { var G = base && base.guards; return !!(G && G.on && (G.maps || []).indexOf(mapId) >= 0); }
  function merge(a, o) {
    if (!o || typeof o !== 'object' || Array.isArray(o)) return o;
    var out = {}, k;
    for (k in a) out[k] = a[k];
    for (k in o) out[k] = (a && a[k] && typeof a[k] === 'object' && !Array.isArray(a[k])) ? merge(a[k], o[k]) : o[k];
    return out;
  }
  var cache = { base: null, map: null, cfg: null };
  function config(base, mapId) {
    if (!on(base, mapId)) return base;
    if (cache.base === base && cache.map === mapId) return cache.cfg;
    cache.base = base; cache.map = mapId; cache.cfg = merge(base, base.guards.override || {});
    return cache.cfg;
  }
  function route(cands, n, rng, gap) {
    var pool = cands.slice(), picked = [];
    while (picked.length < n && pool.length) {
      var c = pool.splice(Math.floor(rng() * pool.length) % pool.length, 1)[0];
      if (picked.some(function (q) { return Math.hypot(q.x - c.x, q.z - c.z) < (gap || 0); })) continue;
      picked.push(c);
    }
    // nearest next from the stop nearest the start, so the loop does not zig-zag across the station
    picked.sort(function (a, b) { return a.d - b.d; });
    var out = [], cur = picked.shift();
    while (cur) {
      out.push(cur.id);
      var bi = -1, bd = Infinity;
      picked.forEach(function (q, i) { var d = Math.hypot(q.x - cur.x, q.z - cur.z); if (d < bd) { bd = d; bi = i; } });
      cur = bi >= 0 ? picked.splice(bi, 1)[0] : null;
    }
    return out;
  }
  function next(st) {
    if (!st || !st.ids || !st.ids.length) return null;
    var id = st.ids[st.i % st.ids.length]; st.i = (st.i + 1) % st.ids.length;
    return id;
  }
  return { on: on, config: config, route: route, next: next, merge: merge };
})();
