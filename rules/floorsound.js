// F5 (2026-11-18, brief v1.67, floor-links-build-plan.md): sound between floors. Pure logic: no Web Audio, no Three.js.
// The floors are laid side by side in game coordinates (F2: level.floorShift m apart along x) but stacked level.floorGap m
// apart for the player (R617). A sound reaches another floor two ways:
//  - through an opening (the shaft, an elevator standing open): every sound, at its full range, measured along the walking
//    path through the opening (NavRules.pathDistance with the hearing pass below);
//  - through the floor itself: loud sounds only (range >= C.loudFrom), at C.floorShare of their range, from the spot right
//    over or under them, on the floor directly above and below (R625).
// C = CONFIG.floorLinks.sound.
var FloorSound = (function () {
  function multi(level) { return !!(level && level.floors && level.floors.length > 1); }
  function floorOf(level, x) { return LevelGraph.floorOf(level, x); }

  // The same spot on floor `to`, in game coordinates
  function stacked(level, x, z, to) {
    var from = floorOf(level, x);
    return { x: x - LevelGraph.floorShift(level, from) + LevelGraph.floorShift(level, to), z: z, floor: to };
  }
  // The floors directly above and below floor fl that the map has
  function neighbours(level, fl) {
    var L = LevelGraph.floorList(level);
    return [fl - 1, fl + 1].filter(function (f) { return L.indexOf(f) >= 0; });
  }
  // Range through the floor for a sound of range r (0: not loud enough to be heard through it)
  function floorRange(C, r) { return r >= C.loudFrom ? r * C.floorShare : 0; }

  // Where enemies on the other floors hear a sound at (x, z) of range r through the floor:
  // [{ x, z, floor, space, range }], one per floor above or below with a room at that spot
  function throughFloor(level, C, x, z, r) {
    if (!multi(level)) return [];
    var fr = floorRange(C, r);
    if (fr <= 0) return [];
    var out = [];
    neighbours(level, floorOf(level, x)).forEach(function (f) {
      var p = stacked(level, x, z, f), sp = LevelGraph.spaceAt(level, p.x, p.z);
      if (sp) out.push({ x: p.x, z: p.z, floor: f, space: sp.id, range: fr });
    });
    return out;
  }

  // A passable(id) for hearing. Doors pass sound as base(id) says; the car doors of an elevator that stands open on any floor
  // also pass it (the sound goes up and down its shaft, out past the shut doors on the other floors). Links (NavRules): a shaft
  // always, an elevator only while it stands open. NavRules reads .sound (use a link's soundCost) and .link(link).
  // elevOpen(elevatorId) -> true while that elevator's doors are open on the floor it stands at.
  function hearPass(level, base, elevOpen) {
    var carDoor = {};
    (level && level.elevators || []).forEach(function (E) { E.stops.forEach(function (s) { carDoor[s.door] = E.id; }); });
    var f = function (id) {
      if (!base || base(id)) return true;
      var e = carDoor[id];
      return !!(e && elevOpen(e));
    };
    f.sound = true;
    f.link = function (ln) { return ln.kind !== 'elevator' || !!elevOpen(ln.elevator); };
    return f;
  }

  // How far a sound at src is from the listener lis ({ x, z }), for sounds whose loudness the caller works out itself:
  // on the same floor the straight line, on another the walking path through an opening (path(a, b): NavRules.pathDistance with
  // the hearing pass), or Infinity. maxR: past this straight-over distance the path is not looked for (it can only be longer).
  function dist(level, lis, src, path, maxR) {
    var dx = src.x - lis.x, dz = src.z - lis.z;
    if (!multi(level)) return Math.sqrt(dx * dx + dz * dz);
    var lf = floorOf(level, lis.x), sf = floorOf(level, src.x);
    if (lf === sf) return Math.sqrt(dx * dx + dz * dz);
    var p = stacked(level, src.x, src.z, lf), hx = p.x - lis.x, hz = p.z - lis.z;
    if (maxR != null && Math.sqrt(hx * hx + hz * hz) > maxR) return Infinity;
    return path(lis, src);
  }

  // How the player hears a sound from another floor, or null when it is on the listener's floor (or the map has one floor).
  // lis, src: { x, z } in game coordinates. range: the sound's fall-off range in m (null: its loudness already includes distance).
  // path(a, b): walking distance for sound (as in dist). falloff(d, range) -> 0..1.
  // Returns { x, z: the sound drawn on the listener's floor (its direction), k: loudness 0..1, muffled: through the floor,
  //   via: 'open' | 'floor' | null (not heard) }
  function place(level, C, lis, src, range, path, falloff) {
    if (!multi(level)) return null;
    var lf = floorOf(level, lis.x), sf = floorOf(level, src.x);
    if (lf === sf) return null;
    var p = stacked(level, src.x, src.z, lf), hx = p.x - lis.x, hz = p.z - lis.z, h = Math.sqrt(hx * hx + hz * hz);
    var out = { x: p.x, z: p.z, k: 0, muffled: false, via: null };
    var reach = range || C.reach;
    if (h <= reach) { // through an opening: along the path, at full range
      var d = path(lis, src);
      if (d < Infinity) {
        var ko = range ? falloff(d, range) : (d <= C.reach ? 1 : 0);
        if (ko > 0) { out.k = ko; out.via = 'open'; }
      }
    }
    var fr = range ? floorRange(C, range) : 0;
    if (fr > 0 && Math.abs(lf - sf) === 1) { // through the floor: half range from the spot over (under) it, dull and quieter
      var kf = falloff(h, fr) * Math.pow(10, C.floorDb / 20);
      if (kf > out.k) { out.k = kf; out.muffled = true; out.via = 'floor'; }
    }
    return out;
  }

  return { stacked: stacked, neighbours: neighbours, floorRange: floorRange, throughFloor: throughFloor, hearPass: hearPass, dist: dist, place: place };
})();
