// Light stick rules (2026-11-22, Laurent; plan lightstick-plan.md). Pure functions; numbers: CONFIG.lightsticks.
// A raid keeps a list of placed sticks, oldest first: { x, y, z, colour, t (the raid time it landed) }.
//   LightStickRules.glow(C, n, i)          glow share 0..1 of stick i of n (0 = oldest). The newest C.cap sticks are at full glow; each
//                                          one older dims by an equal step, down to C.dimFloor (never darker: a stick stays lit all raid)
//   LightStickRules.realLights(C, list, x, z) indices of the C.realLights nearest sticks to (x, z) within C.realReach, nearest first
//   LightStickRules.points(C, list)        the sticks as light points for enemy sight: { x, z, r, level } (radius and level follow the glow)
//   LightStickRules.tossSpeed(C, power)    m/s for a toss, power 0..1 (the hold time share)
//   LightStickRules.action(C, held)        'drop' for a tap (held < C.tapTime s), else 'toss' with power = (held - tapTime) / (holdMax - tapTime)
//   LightStickRules.power(C, held)         the toss power 0..1 for a hold of `held` s
//   LightStickRules.marked(rooms, list, roomOf)  which of `rooms` (ids) hold at least one stick: roomOf(x, z) -> a space id (3b, quests)
var LightStickRules = (function () {
  function glow(C, n, i) {
    var older = n - 1 - i; // 0 = the newest
    if (older < C.cap) return 1;
    var steps = Math.max(1, C.cap), share = Math.min(1, (older - C.cap + 1) / steps);
    return share >= 1 ? C.dimFloor : 1 - (1 - C.dimFloor) * share;
  }
  function realLights(C, list, x, z) {
    var out = [];
    list.forEach(function (s, i) { var d = Math.hypot(s.x - x, s.z - z); if (d <= C.realReach) out.push({ i: i, d: d }); });
    out.sort(function (a, b) { return a.d - b.d; });
    return out.slice(0, C.realLights).map(function (o) { return o.i; });
  }
  function points(C, list) {
    return list.map(function (s, i) { var k = glow(C, list.length, i); return { x: s.x, z: s.z, r: C.reach * (0.5 + 0.5 * k), level: C.level * k }; });
  }
  function power(C, held) { return Math.max(0, Math.min(1, (held - C.tapTime) / Math.max(0.01, C.holdMax - C.tapTime))); }
  function action(C, held) { return held < C.tapTime ? 'drop' : 'toss'; }
  function tossSpeed(C, p) { return C.tossMin + (C.tossMax - C.tossMin) * Math.max(0, Math.min(1, p)); }
  function marked(rooms, list, roomOf) {
    var have = {};
    list.forEach(function (s) { var id = roomOf(s.x, s.z); if (id) have[id] = true; });
    return (rooms || []).filter(function (r) { return have[r]; });
  }
  return { glow: glow, realLights: realLights, points: points, power: power, action: action, tossSpeed: tossSpeed, marked: marked };
})();
