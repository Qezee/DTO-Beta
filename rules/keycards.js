// Keycard rules (no graphics). 2026-11-22 (Laurent; keycards-build-plan.md, CONFIG.keycards).
// A named key or Elevator Key made during a raid is stamped with its map (it.map = the map file) and its colour (it.keyHex);
// the Stash Key is never stamped (R1259). A stamped key opens only its own map's doors (plan point 3); an old key without
// a map (saves from before 2026-11-22) opens by name as before.
var KeycardRules = (function () {
  'use strict';
  // The set a map file uses, or null
  function setOf(K, file) {
    if (!K || !file) return null; file = String(file);
    for (var id in K.sets) { var S = K.sets[id];
      if ((S.maps || []).indexOf(file) >= 0) return id;
      if ((S.prefixes || []).some(function (p) { return file.indexOf(p) === 0; })) return id; }
    return null;
  }
  // The set whose named keys include this name (old keys without a map), or null
  function setOfName(K, name) {
    for (var id in K.sets) if (K.sets[id].keys.some(function (k) { return k.name === name; })) return id;
    return null;
  }
  // A key's colour in a set: its own, else the spare at its place among the map's unlisted key names (sorted), else noSet
  function colourOf(K, setId, name, names) {
    var S = K.sets[setId]; if (!S) return { hex: K.noSet, colour: 'Grey', spare: true };
    for (var i = 0; i < S.keys.length; i++) if (S.keys[i].name === name) return { hex: S.keys[i].hex, colour: S.keys[i].colour, spare: false };
    var known = S.keys.map(function (k) { return k.name; });
    var extra = (names || []).concat([name]).filter(function (n, j, a) { return known.indexOf(n) < 0 && a.indexOf(n) === j; }).sort();
    var sp = S.spare[extra.indexOf(name) % Math.max(1, S.spare.length)];
    return sp ? { hex: sp.hex, colour: sp.colour, spare: true } : { hex: K.noSet, colour: 'Grey', spare: true };
  }
  // Stamp a key item made on a map. km = { file, names } (LEVEL.keyMap); stashName = the Stash Key's name (never stamped)
  function stamp(K, it, km, stashName) {
    if (!it || it.kind !== 'key' || !it.unique || it.unique === stashName || !km || !km.file) return it;
    it.map = String(km.file);
    var set = setOf(K, it.map); it.keyHex = colourOf(K, set, it.unique, km.names).hex;
    return it;
  }
  // What a key looks like: { set, look, family, hex } or null (the Stash Key and level keys keep their own models)
  function look(K, it, stashName) {
    if (!it || !it.unique || it.unique === stashName) return null;
    var set = it.map ? setOf(K, it.map) : setOfName(K, it.unique);
    if (!set) return { set: null, hex: it.keyHex || K.noSet };
    var S = K.sets[set];
    return { set: set, family: S.family, look: S.look, hex: it.keyHex || colourOf(K, set, it.unique, []).hex };
  }
  // Does a key's map allow this door's map? (no map on either side = yes, the old behaviour)
  function sameMap(keyMap, doorMap) { return !keyMap || !doorMap || String(keyMap) === String(doorMap); }
  // 2026-11-28 (Laurent): keycards wear out. Which keys have uses (every key but the Stash Key), how many are left, and spend one
  function wears(it, stashName) { return !!it && it.kind === 'key' && it.unique !== (stashName || 'Stash Key'); }
  function usesLeft(K, it, stashName) { if (!wears(it, stashName)) return Infinity; return Math.max(0, (K.uses || 5) - (it.used || 0)); }
  function spend(K, it, stashName) { if (!wears(it, stashName)) return Infinity; it.used = (it.used || 0) + 1; return usesLeft(K, it, stashName); }
  return { wears: wears, usesLeft: usesLeft, spend: spend, setOf: setOf, setOfName: setOfName, colourOf: colourOf, stamp: stamp, look: look, sameMap: sameMap };
})();
