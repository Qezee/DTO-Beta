// The HUB Shooting Range (2026-11-28, Laurent): pure rules, no Three.js. The range room is the map's hub.range (levels/maps/hub-ship.json,
// sketches/hub/range-pass.py); game.js (rangeStep) and hub-walk.js use these; numbers in CONFIG.hubWalk.range.
//  - open(save, R): the range opens once the Firearm Specialist quest (R.quest) is done.
//  - inside(...): the gun comes up the moment you are in the range (R.inStep m past the door line, so a step in the doorway does not count).
//  - doorBoxes(...): an invisible stop box across the doorway (no round ever leaves the range) and a wider aim box: the view ray reaching
//    it before any wall means you point out of the range, at the corridor and the traders: the gun is held low and does not fire.
//  - feed / cell: infinite reloads (nothing is taken from the inventory); restorePlan: the magazines as they were on the way in.
var RangeRules = (function () {
  function open(save, R) {
    if (!save || !R) return false;
    var q = save.quests && save.quests[R.quest];
    return !!(q && q.state === 'done');
  }
  // door: the map door { x, z, axis }; space: the range space { x0, x1, z0, z1 }. True when (x, z) is inside the range and at least
  // `step` m in from the door's line.
  function inside(space, door, x, z, step) {
    if (!space || x < space.x0 || x > space.x1 || z < space.z0 || z > space.z1) return false;
    if (!door) return true;
    var s = step || 0;
    if (door.axis === 'x') return Math.abs(x - door.x) >= s;
    return Math.abs(z - door.z) >= s;
  }
  // The doorway as two boxes, on the range side. w, h: the door's size; base: its floor height; inward: +1 / -1, which way the range
  // lies from the door line (along the door's axis); margin: how much wider and taller the aim box is.
  function doorBoxes(door, w, h, base, inward, margin) {
    var m = margin || 0, ax = door.axis === 'x';
    function box(off, thick, grow) {
      var c = (ax ? door.x : door.z) + inward * off, a0 = c - thick / 2, a1 = c + thick / 2, along = ax ? door.z : door.x;
      var b = { minY: base - grow, maxY: base + h + grow, mat: 'none', rangeDoor: true };
      if (ax) { b.minX = a0; b.maxX = a1; b.minZ = along - w / 2 - grow; b.maxZ = along + w / 2 + grow; }
      else { b.minZ = a0; b.maxZ = a1; b.minX = along - w / 2 - grow; b.maxX = along + w / 2 + grow; }
      return b;
    }
    return { stop: box(0, 0.1, 0), aim: box(0.25, 0.1, m) };
  }
  // A reload's rounds: n of the favoured kind if the type has it, else the regular kind ('')
  function feed(kinds, type, n, prefer) {
    var k = prefer && kinds && kinds[type] && kinds[type][prefer] ? prefer : '', out = [];
    for (var i = 0; i < n; i++) out.push(k);
    return out;
  }
  function cell(kinds, type, n, prefer) { return { n: n, kind: prefer && kinds && kinds[type] && kinds[type][prefer] ? prefer : '' }; }
  // before / now: Weapons.slotsInfo() lists ({ id, mag, rounds, favour }). Each weapon on the way in gets its loaded rounds back:
  // returns [{ i (its index in now), mag, rounds, favour }]. Matched by id and order (two of one gun each get their own).
  function restorePlan(before, now) {
    var used = {}, out = [];
    (before || []).forEach(function (b) {
      for (var i = 0; i < (now || []).length; i++) {
        if (used[i] || now[i].id !== b.id) continue;
        used[i] = true; out.push({ i: i, mag: b.mag, rounds: b.rounds, favour: b.favour || '' }); return;
      }
    });
    return out;
  }
  return { open: open, inside: inside, doorBoxes: doorBoxes, feed: feed, cell: cell, restorePlan: restorePlan };
})();
