// The Hydra (2026-11-21, Laurent): the Prime weapon that loads any ammo type. Pure logic, no graphics; runs in the browser
// and in the test runner. Numbers: CONFIG.weapons.hydra (modes per ammo type).
// It holds two loaded sets, each { type, state } (state: a CombatRules weapon state for that type's numbers). The fire
// selector key switches the set in hand. Laurent's load rule: "Every odd ammo load sets the first type, then the even ammo
// load sets the second, unless only one of the two is empty at which point only the empty one is refilled."
// What that means (Laurent 2026-11-21, picked from three readings): ammo dropped on the Hydra's slot alternates which set's
// type it sets (1st drop set 1, 2nd drop set 2, ...); R fills both sets with their own types, or only the empty one when
// exactly one is empty. The set in hand stays in hand; the other one is loaded in the background.
var HydraRules = (function () {
  var TYPES = ['heavy', 'light', 'shells', 'plasma', 'fuel', 'flare']; // an empty set with no type picked takes the first one you carry [CLAUDE order]

  function isHydra(cfg) { return !!(cfg && cfg.multiAmmo); }

  // The Hydra's numbers with `type` loaded: the 'as' gun's numbers (fire mode, damage, rate, range, recoil, magazine, family,
  // sound), then that mode's own fields, then the Hydra's name, id, aim time and reload. type null: an empty Hydra (ballistic numbers).
  function cfgFor(weapons, type) {
    var H = weapons.hydra, t = type && H.modes[type] ? type : TYPES[0], M = H.modes[t];
    var d = CombatRules.weaponDef(weapons, M.as), o = {}, k;
    for (k in d) o[k] = d[k];
    ['like', 'anim', 'bolt', 'shotCost', 'shellTime', 'sound', 'startSelect'].forEach(function (f) { delete o[f]; });
    o.reloadMode = 'mag'; o.reloadTime = H.reloadTime; o.adsTime = H.adsTime;
    for (k in M) if (k !== 'as' && k !== 'glow' && k !== 'kick') o[k] = M[k];
    o.animKick = M.kick == null ? 1 : M.kick; // x the gun's recoil animation and screen shake
    o.ammo = t; o.id = 'hydra'; o.name = H.name; o.multiAmmo = true; o.hydraType = t; o.shotAs = M.as; o.hydraGlow = M.glow || 0;
    if (!('dropClip' in d) || d.dropClip === undefined) o.dropClip = o.family === 'fuel' || o.family === 'plasma';
    o.startSpareMags = 0;
    return o;
  }

  // sets[i].want: { type, kind } the next load of that set takes (an ammo drop); dropNext: the set the next drop goes to
  function create() { return { sets: [{ type: null, state: null, want: null }, { type: null, state: null, want: null }], active: 0, dropNext: 0 }; }
  function isEmpty(set) { return !set.type || !set.state || set.state.mag <= 0; }

  // The sets an R press fills: exactly one empty, that one only; otherwise both
  function fillOrder(h) {
    var e0 = isEmpty(h.sets[0]), e1 = isEmpty(h.sets[1]);
    if (e0 !== e1) return [e0 ? 0 : 1];
    return [0, 1];
  }
  // An ammo drop: it sets the type (and kind) of the set whose turn it is, then the turn passes. Returns that set's index.
  function drop(h, type, kind) { var i = h.dropNext; h.sets[i].want = { type: type, kind: kind || '' }; h.dropNext = 1 - i; return i; }

  // The type a load into set i takes: the dropped one if you carry it, else the set's own type, else (an empty set only) the first type you carry.
  // has(type) -> true when a reload of that type can load something. null: nothing to load.
  function typeFor(h, i, has) {
    var set = h.sets[i];
    if (set.want && set.want.type && has(set.want.type)) return set.want.type;
    if (set.type && has(set.type)) return set.type;
    if (set.type && !isEmpty(set)) return null; // a loaded set keeps its type: nothing to top it up with, nothing to do
    for (var j = 0; j < TYPES.length; j++) if (has(TYPES[j])) return TYPES[j];
    return null;
  }

  // The rounds in a state, by kind, in reserve units: [{ kind, n }] (a set changing type sends them back to the grid)
  function unload(state, cfg) {
    if (!state || !(state.mag > 0)) return [];
    var per = cfg.ammoPerRound || 1, rs = CombatRules.syncRounds(state, cfg), by = {}, out = [];
    if (rs) rs.slice(rs.length - state.mag).forEach(function (k) { by[k || ''] = (by[k || ''] || 0) + per; });
    else by[''] = state.mag * per;
    for (var k in by) out.push({ kind: k, n: by[k] });
    return out;
  }

  // A plain copy for a weapon item or the save: { sets: [{ type, mag, rounds, favour }], active, next }
  function pack(h) {
    return { hydra: true, active: h.active, dropNext: h.dropNext, sets: h.sets.map(function (s) {
      if (!s.type || !s.state) return { type: null, mag: 0, want: s.want || null };
      var rs = s.state.rounds; return { type: s.type, mag: s.state.mag, rounds: rs ? rs.slice(Math.max(0, rs.length - s.state.mag)) : undefined, favour: s.state.favour || '', want: s.want || null };
    }) };
  }
  // Back from pack(): fn(type) -> the numbers for that type (cfgFor)
  function unpack(p, cfgOf) {
    var h = create();
    if (!p || !p.sets) return h;
    h.active = p.active ? 1 : 0; h.dropNext = p.dropNext ? 1 : 0;
    p.sets.forEach(function (q, i) {
      if (i > 1 || !q) return;
      if (q.want) h.sets[i].want = { type: q.want.type, kind: q.want.kind || '' };
      if (!q.type) return;
      var c = cfgOf(q.type), st = CombatRules.createWeapon(c, 0);
      st.mag = Math.max(0, Math.min(c.magSize, q.mag || 0));
      if (CombatRules.kindsOf(c)) { st.rounds = q.rounds && q.rounds.length === st.mag ? q.rounds.slice() : null; CombatRules.syncRounds(st, c); st.favour = q.favour || ''; }
      h.sets[i].type = q.type; h.sets[i].state = st;
    });
    return h;
  }
  // Rounds in both sets (the weapon item's count)
  function total(h) { return h.sets.reduce(function (t, s) { return t + (s.state ? s.state.mag : 0); }, 0); }
  // Shots left in a state: rounds x roundTicks, less the ticks of the round already started (Plasma: 2 shots a unit)
  function shots(st, cfg) { var rt = cfg.roundTicks > 1 ? cfg.roundTicks : 1; return st.mag * rt - (rt > 1 && st.tickLeft > 0 ? rt - st.tickLeft : 0); }

  return { TYPES: TYPES, isHydra: isHydra, cfgFor: cfgFor, create: create, isEmpty: isEmpty, fillOrder: fillOrder, drop: drop, typeFor: typeFor,
    unload: unload, pack: pack, unpack: unpack, total: total, shots: shots };
})();
if (typeof module !== 'undefined') module.exports = HydraRules;
