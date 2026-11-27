// Hangars (2026-11-19, Laurent): pure logic, no graphics. Runs in the browser and the tests.
// 1. The wall a landed shuttle's nose points at is the hangar's huge sealing bulkhead doors (world.js draws them).
// 2. A shuttle in the room means the hangar opens to space: no containers and no loose loot in it (map-loader.js drops
//    them, loot.js never fills its shelves). The only exception: the shelf inside the shuttle (its gear rack) and anything
//    else inside a shuttle's footprint.
// A hangar: a room whose Room kind is hangar, or whose name has "hangar" in it (not a corridor) - the same test as the
// never-locked hangar doors (CONFIG.doors.openHangars). The Closed Hangar counts (R818).
var HangarRules = (function () {
  function isHangar(sp) {
    if (!sp) return false;
    return sp.roomKind === 'hangar' || ((sp.kind || 'room') === 'room' && /hangar/i.test(sp.label || '') && !/corridor/i.test(sp.label || ''));
  }
  function inRect(r, x, z) { return x >= r.x0 && x <= r.x1 && z >= r.z0 && z <= r.z1; }
  function sameFloor(a, b) { return a.floor == null || b.floor == null || a.floor === b.floor; }
  function isShuttle(p) { return !!p && p.type === 'shuttle'; }
  // A prop's footprint in world space. Map props keep their world size (w on x, d on z) whatever way they face.
  function foot(p) { return { x0: p.x - p.w / 2, x1: p.x + p.w / 2, z0: p.z - p.d / 2, z1: p.z + p.d / 2 }; }

  // Where the nose points, as a unit step on x or z. The shuttle model's ramp is its own +z (ring-props.js), and the prop
  // faces where its ramp points (facing s = +z, n = -z, e = +x, w = -x, or a yaw); the nose is the other way.
  function noseDir(p) {
    var yaw = typeof p.yaw === 'number' ? p.yaw : ({ s: 0, n: Math.PI, e: Math.PI / 2, w: -Math.PI / 2 })[p.facing || 's'] || 0;
    var x = -Math.sin(yaw), z = -Math.cos(yaw);
    return Math.abs(x) >= Math.abs(z) ? { x: x > 0 ? 1 : -1, z: 0 } : { x: 0, z: z > 0 ? 1 : -1 };
  }

  // The bulkhead walls of one space: [{ fixed: 'x' | 'z', at }] - the room's edge each shuttle standing in it points its
  // nose at (one per wall, however many shuttles point there). Empty for a space that is not a hangar, unless the space
  // has bulkhead: true (R866, 2026-11-19, The RIG's Work Bay: a repair deck with the bulkhead wall but none of the hangar's
  // other rules - it keeps its loot and its doors lock as usual).
  function bulkheadEdges(sp, props) {
    if (!isHangar(sp) && !(sp && sp.bulkhead)) return [];
    var out = [];
    (props || []).forEach(function (p) {
      if (!isShuttle(p) || !sameFloor(sp, p) || !inRect(sp, p.x, p.z)) return;
      var n = noseDir(p), e = n.x ? { fixed: 'x', at: n.x > 0 ? sp.x1 : sp.x0 } : { fixed: 'z', at: n.z > 0 ? sp.z1 : sp.z0 };
      if (!out.some(function (o) { return o.fixed === e.fixed && o.at === e.at; })) out.push(e);
    });
    return out;
  }

  // The hangar a point lies in (o: { x, z, floor? }), or null
  function hangarAt(spaces, o) {
    for (var i = 0; i < (spaces || []).length; i++) { var sp = spaces[i]; if (isHangar(sp) && sameFloor(sp, o) && inRect(sp, o.x, o.z)) return sp; }
    return null;
  }
  function inShuttle(props, o) {
    return (props || []).some(function (p) { return isShuttle(p) && sameFloor(p, o) && inRect(foot(p), o.x, o.z); });
  }
  // May loot (a container, free loot, an ammo spot) stand here? No inside a hangar, unless it is inside a shuttle.
  function lootAllowed(spaces, props, o) { return !hangarAt(spaces, o) || inShuttle(props, o); }

  return { isHangar: isHangar, noseDir: noseDir, bulkheadEdges: bulkheadEdges, hangarAt: hangarAt, inShuttle: inShuttle, lootAllowed: lootAllowed };
})();
