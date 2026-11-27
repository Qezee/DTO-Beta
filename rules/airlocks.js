// Airlock Sets (2026-11-20, Laurent, R901 to R911; airlock-sets-plan.md): pure logic, no graphics. Runs in the browser and the tests.
// An airlock is a door that leads outside the map (b: null, exit: true). A map tags each one Set A or Set B (door field
// airlockSet, set in BluuPrints). A run starts at one airlock picked with equal chance among Set A, or among both sets when
// the map rule spawnEitherSet is on (R903). The set you came in by is sealed (red); the other set is the open set (yellow), and
// any of its airlocks calls extraction. Only the airlock where you called it counts down and turns green (R907).
// A map with no set tags plays as before: every exit door is open and the player starts at the map's player start.
var AirlockRules = (function () {
  function setOf(d) { return d && d.exit && (d.airlockSet === 'A' || d.airlockSet === 'B') ? d.airlockSet : null; }
  function list(level) { return ((level && level.doors) || []).filter(function (d) { return d.exit; }); }
  function hasSets(level) { return list(level).some(function (d) { return !!setOf(d); }); }
  function ofSet(level, s) { return list(level).filter(function (d) { return setOf(d) === s; }); }

  // Map check (R902): at least one airlock of Set A and one of Set B, never fewer. Only for maps that use sets.
  function check(level) {
    if (!hasSets(level)) return [];
    var out = [];
    if (!ofSet(level, 'A').length) out.push('no airlock in Set A: a map with airlock sets needs at least one of each');
    if (!ofSet(level, 'B').length) out.push('no airlock in Set B: a map with airlock sets needs at least one of each');
    list(level).forEach(function (d) { if (!setOf(d)) out.push('airlock door ' + d.id + ' has no set (A or B): it is never used'); });
    return out;
  }

  // The airlocks a run may start at (R903): Set A, plus Set B when the map allows it
  function spawnable(level) {
    if (!hasSets(level)) return [];
    return list(level).filter(function (d) { var s = setOf(d); return s === 'A' || (s === 'B' && !!level.spawnEitherSet); });
  }
  // Pick the spawn airlock with equal chance (rand: () => 0..1). forceId picks that door if it is an airlock with a set.
  function roll(level, rand, forceId) {
    var all = spawnable(level);
    if (forceId) { var f = list(level).filter(function (d) { return d.id === forceId && setOf(d); })[0]; if (f) return f; }
    if (!all.length) return null;
    var r = typeof rand === 'function' ? rand() : Math.random();
    return all[Math.min(all.length - 1, Math.floor(r * all.length))];
  }
  // { spawnId, spawnSet, openSet } for a run that started at door `spawn`; null on a map without sets (every exit open)
  function roles(level, spawn) {
    var s = setOf(spawn); if (!s) return null;
    return { spawnId: spawn.id, spawnSet: s, openSet: s === 'A' ? 'B' : 'A' };
  }
  // May this exit door be used to extract? (R904: never through the set you came in by)
  function isOpen(def, ro) { return !!(def && def.exit) && (!ro || setOf(def) === ro.openSet); }
  function openDoors(level, ro) { return list(level).filter(function (d) { return isOpen(d, ro); }); }

  // What a door's status light shows. exMode: the Director's 'idle' | 'countdown' | 'green' (null = director off);
  // calledId: the airlock where extraction was called. Returns 'sealed' (red), 'open' (yellow), 'countdown' (flashing red)
  // or 'green'. With no calledId (an old map) the countdown and green show on every open airlock, as before.
  function lightOf(def, ro, exMode, calledId) {
    if (!isOpen(def, ro)) return 'sealed';
    var here = !calledId || calledId === def.id;
    if (exMode === 'countdown' && here) return 'countdown';
    if (exMode === 'green' && here) return 'green';
    return 'open';
  }

  // The bounding box of a space by id (the space on the inside of the door)
  function spaceOf(level, id) { return ((level && level.spaces) || []).filter(function (s) { return s.id === id; })[0] || null; }
  // Where the player spawns at airlock door def: inset m inside it, facing into the space (as game.js teleport)
  function spawnSpot(level, def, inset) {
    var sp = spaceOf(level, def.a), k = inset == null ? 2.2 : inset;
    var cx = sp ? (sp.x0 + sp.x1) / 2 : def.x, cz = sp ? (sp.z0 + sp.z1) / 2 : def.z;
    var sx = def.axis === 'x' ? (cx >= def.x ? 1 : -1) : 0, sz = def.axis === 'z' ? (cz >= def.z ? 1 : -1) : 0;
    return { x: def.x + sx * k, z: def.z + sz * k, yaw: Math.atan2(-sx, -sz), door: def.id };
  }

  // The open airlock nearest by `dist(door)` (a function giving a distance, e.g. walking distance); null if none
  function nearest(doors, dist) {
    var best = null, bd = Infinity;
    (doors || []).forEach(function (d) { var v = dist(d); if (v < bd) { bd = v; best = d; } });
    return best;
  }

  return { setOf: setOf, list: list, hasSets: hasSets, ofSet: ofSet, check: check, spawnable: spawnable, roll: roll, roles: roles,
    isOpen: isOpen, openDoors: openDoors, lightOf: lightOf, spawnSpot: spawnSpot, nearest: nearest };
})();
