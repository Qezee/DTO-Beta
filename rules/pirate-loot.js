// Pirate loot rules (R254, R260, R344), pure logic. A Pirate has a grid (half the player's), takes items out of containers and off the floor,
// and a dead Pirate's grid is the contents of its body container.
var PirateLoot = (function () {
  // The Pirate's grid from the player's: the same columns, rows times the scale (rounded down, at least 1): 5 x 4 at 0.5 is 5 x 2 = half the cells
  function gridSize(cols, rows, scale) { return { cols: cols, rows: Math.max(1, Math.floor(rows * scale)) }; }

  // The first of `items` that fits the grid goes in (ammo merges into stacks). Returns that item or null. The caller removes it from where it was.
  // A stack that only partly merged counts as taken when nothing is left of it, otherwise the rest stays where it is (returns null).
  function takeOne(inv, items, limits, only) {
    for (var i = 0; i < items.length; i++) {
      var it = items[i];
      if (only && !only(it)) continue;
      var before = it.count;
      if (InvRules.autoAdd(inv, it, limits)) return it;
      if (it.count !== before) return null; // part of a stack merged: nothing else this step
    }
    return null;
  }

  // Can any of these items still fit? (a Pirate with a full grid stops looting)
  function hasRoom(inv, items) {
    return items.some(function (it) { return !!InvRules.findSpot(inv, it); });
  }

  // What is worth a trip: containers with something left, free loot, nearest first by walking distance. targets: [{ kind, id, items, x, z, space }]
  // dist(t) -> walking distance (Infinity when unreachable). skip: ids it has already emptied or failed. Returns the nearest or null.
  // lower (optional, 2026-11-20 speed-up): a cheap lower bound of dist (the straight distance on the same floor, 0 when unknown).
  // Targets are then tried nearest bound first, and the search stops once the bound passes the best walk found or maxPath:
  // the same pick, far fewer walks measured (a map with hundreds of containers measured every one, up to about 110 ms).
  function pickTarget(targets, dist, maxPath, skip, lower) {
    var best = null, bd = Infinity, list = targets;
    if (lower) {
      list = [];
      targets.forEach(function (t) { var lb = lower(t); if (lb <= maxPath) list.push({ t: t, lb: lb }); });
      list.sort(function (a, b) { return a.lb - b.lb; });
      for (var i = 0; i < list.length; i++) {
        var e = list[i]; if (e.lb >= bd) break;
        if ((skip && skip[e.t.id]) || !e.t.items || !e.t.items.length) continue;
        var d0 = dist(e.t);
        if (d0 <= maxPath && d0 < bd) { bd = d0; best = e.t; }
      }
      return best;
    }
    list.forEach(function (t) {
      if (skip && skip[t.id]) return;
      if (!t.items || !t.items.length) return;
      var d = dist(t);
      if (d <= maxPath && d < bd) { bd = d; best = t; }
    });
    return best;
  }

  // Time to open a container before taking: a stash takes stashOpenTime, others openTime (0 once opened)
  function openTime(L, info, opened) { return opened ? 0 : info && info.openTime ? L.stashOpenTime : L.openTime; }

  // ---- 2026-11-20 (Laurent, R912 to R918): the Rogue's goals out of a fight ----
  // Its door key (R914, R915): one of the doors still locked by a key lock (Locked or Blocked), at random. locks: door states
  // { locked, type, level, unique }. None left: null (no door key).
  function pickKeyLock(locks, rand) {
    var c = (locks || []).filter(function (l) { return l && l.locked && (l.type === 'locked' || l.type === 'blocked'); });
    return c.length ? c[Math.min(c.length - 1, Math.floor(rand() * c.length))] : null;
  }
  // The goal rooms (R913): the rooms of the given Sectors, one entry per room (the pieces of a shaped room share label, Sector and floor).
  // spaces: LEVEL.spaces. Returns [{ id, sector, spaces: [space ids] }]. Elevator cars and airlocks are never goals.
  function zoneRooms(spaces, sectors) {
    var out = [], by = {};
    (spaces || []).forEach(function (sp) {
      if (sp.kind === 'elevator' || sp.kind === 'airlock' || sp.kind === 'corridor' || sectors.indexOf(sp.sector) < 0) return;
      var id = sp.sector + '|' + (sp.label || sp.id) + '|' + (sp.floor || 0);
      if (!by[id]) { by[id] = { id: id, sector: sp.sector, spaces: [] }; out.push(by[id]); }
      by[id].spaces.push(sp.id);
    });
    return out;
  }
  // The nearest goal not done yet: goals [{ id }], done { id: true }, dist(goal) -> m walking (Infinity: unreachable). Null when none is left.
  function nearestGoal(goals, done, dist, maxPath) {
    var best = null, bd = Infinity;
    (goals || []).forEach(function (g) {
      if (done && done[g.id]) return;
      var d = dist(g);
      if (d <= maxPath && d < bd) { bd = d; best = g; }
    });
    return best;
  }
  // The Rogue's next goal (R912): the nearest unchecked Pirate Stash spot first, then the nearest unvisited goal room; null = wander.
  // st: { spots: { id: true } checked, rooms: { id: true } visited }
  function rogueGoal(spots, rooms, st, distSpot, distRoom, maxPath) {
    var s = nearestGoal(spots, st.spots, distSpot, maxPath);
    if (s) return { kind: 'stash', spot: s };
    var r = nearestGoal(rooms, st.rooms, distRoom, maxPath);
    return r ? { kind: 'zone', room: r } : null;
  }

  return { gridSize: gridSize, takeOne: takeOne, hasRoom: hasRoom, pickTarget: pickTarget, openTime: openTime,
    pickKeyLock: pickKeyLock, zoneRooms: zoneRooms, nearestGoal: nearestGoal, rogueGoal: rogueGoal };
})();
