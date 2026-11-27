// Roach rules (R2), pure logic: no Three.js, no DOM. Design: brief v1.66 section 4, Roaches (R608 to R615); reworked
// 2026-11-20 (Laurent, brief v2.23): seeing you no longer scares it (flashlight or not); only a shot that misses it does.
// Numbers: CONFIG.roaches.rules (pass it as C).
//   RoachRules.corners(level, C) -> [corner]   every free room floor corner (R608 A): not corridors, junctions or the
//       airlock; not where a shaped room's pieces or another space join; no door within C.doorClear on either wall;
//       no crate, locker or prop within C.clearR of the spot. corner = { id, space, group (its room), cx, cz (the corner
//       itself), x, z (where the Roach's middle sits), yaw (facing out of the corner: tail in, head to the room) }
//   RoachRules.ceilings(corners) -> [corner]   2026-11-20: the top corner over each free floor corner (id + ':c', up: true)
//   RoachRules.pickSpawn(corners, C, rng) -> [corner]   once at map load: C.count (10, R609 B), one per corner, fewer
//       only if there are fewer corners. They never respawn.
//   RoachRules.lift(picks, twins { floorId: ceilingCorner }, C, rng) -> [corner]   each pick moves to its top corner
//       with chance C.ceilChance (2026-11-20)
//   RoachRules.nearMiss(C, o, d, c) -> bool   a shot from o along d (unit) passes within C.missR of the Roach's middle c,
//       in front of the gun and within C.missRange (2026-11-20)
//   RoachRules.create(C, corner) -> s, then each frame RoachRules.step(s, C, dt, inp) -> events, with
//       inp = { scared: { x, z } (a missed shot, from where it was fired) or null, fire: { x, z, dist } or null, arrived,
//       climbing (on a wall or a prop's side: never "stuck" there) }
//   RoachRules.refuge(C, s, here { x, z }, threat { x, z }, corners, taken { id: true }, exits [{ x, z, to }]) ->
//       { corner, via } or null: where it bolts to (R610 B): the farthest free corner of its room from the threat,
//       dark ones first (corner.lit, set by the game); if even that is closer than C.safeDist, out the door farthest
//       from the threat (via) to the free corner nearest that door in the next room.
//   RoachRules.hit(s, C, damage) -> events   15 HP (R612); death drops one Roach Head (R614).
// States:
//   hiding   still in its corner. A missed shot near it, or an open flame within C.fleeFire -> bolting at once
//   bolting  running to s.target (the game moves it and sets inp.arrived) -> hiding; past C.boltMax -> hides where it is
//   dead     no more steps
// It never attacks (R611 A). Astropods, Centipedes and Pirates ignore it; the Director does not count it (R613): the
// game simply leaves Roaches out of their target lists.
var RoachRules = (function () {
  function inRect(r, x, z) { return x > r.x0 && x < r.x1 && z > r.z0 && z < r.z1; }
  function d2(a, b) { var dx = a.x - b.x, dz = a.z - b.z; return dx * dx + dz * dz; }

  function corners(level, C) {
    var out = [], spaces = level.spaces || [], solids = [].concat(level.props || [], level.containers || []);
    spaces.forEach(function (sp) {
      if (C.kinds.indexOf(sp.kind) < 0) return;
      if (sp.x1 - sp.x0 < C.minRoom || sp.z1 - sp.z0 < C.minRoom) return;
      if (sp.poly) return; // 2026-11-18: a slanted piece has no square corners to hide in
      // 2026-11-18: a sunk room is under water. 2026-11-20: only when a flood lies in it (a deep dry one, The RIG's Crew
      // Quarters, keeps its corners)
      if (sp.sink && (level.hazards || []).some(function (h) { return h.type === 'flood' && (h.parts || []).some(function (r) {
        var cx = (sp.x0 + sp.x1) / 2, cz = (sp.z0 + sp.z1) / 2; return cx >= r.x0 && cx <= r.x1 && cz >= r.z0 && cz <= r.z1; }); })) return;
      [[sp.x0, sp.z0, 1, 1], [sp.x1, sp.z0, -1, 1], [sp.x0, sp.z1, 1, -1], [sp.x1, sp.z1, -1, -1]].forEach(function (c, i) {
        var cx = c[0], cz = c[1], ix = c[2], iz = c[3];
        // Just past either wall, near the corner: another space there means the walls are open (a shaped room's seam)
        var pa = [cx - ix * 0.3, cz + iz * 0.8], pb = [cx + ix * 0.8, cz - iz * 0.3];
        if (spaces.some(function (o) { return o !== sp && (inRect(o, pa[0], pa[1]) || inRect(o, pb[0], pb[1])); })) return;
        if ((level.doors || []).some(function (d) {
          return (Math.abs(d.x - cx) < 0.3 && Math.abs(d.z - cz) < C.doorClear) || (Math.abs(d.z - cz) < 0.3 && Math.abs(d.x - cx) < C.doorClear);
        })) return;
        var x = cx + ix * C.inset, z = cz + iz * C.inset;
        if (solids.some(function (b) { return Math.abs(b.x - x) < (b.w || 1) / 2 + C.clearR && Math.abs(b.z - z) < (b.d || 1) / 2 + C.clearR; })) return;
        out.push({ id: sp.id + ':' + i, space: sp.id, group: sp.group || sp.id, cx: cx, cz: cz, x: x, z: z, yaw: Math.atan2(ix, iz), lit: false });
      });
    });
    return out;
  }

  function pickSpawn(list, C, rng) {
    var r = rng || Math.random, a = list.slice();
    for (var i = a.length - 1; i > 0; i--) { var j = Math.floor(r() * (i + 1)); var t = a[i]; a[i] = a[j]; a[j] = t; }
    return a.slice(0, Math.min(C.count, a.length));
  }

  // 2026-11-20: the top corner over each floor corner (same spot on the plan; the game puts it under the ceiling)
  function ceilings(list) {
    return list.filter(function (c) { return !c.up; }).map(function (c) {
      return { id: c.id + ':c', base: c.id, up: true, space: c.space, group: c.group, cx: c.cx, cz: c.cz, x: c.x, z: c.z, yaw: c.yaw, lit: false };
    });
  }
  function lift(picks, twins, C, rng) {
    var r = rng || Math.random;
    return picks.map(function (c) { var t = twins[c.id]; return t && r() < (C.ceilChance || 0) ? t : c; });
  }
  function nearMiss(C, o, d, c) {
    var vx = c.x - o.x, vy = c.y - o.y, vz = c.z - o.z, t = vx * d.x + vy * d.y + vz * d.z;
    if (t <= 0 || t > C.missRange) return false;
    var px = vx - d.x * t, py = vy - d.y * t, pz = vz - d.z * t;
    return px * px + py * py + pz * pz <= C.missR * C.missR;
  }

  function create(C, corner) {
    return { state: 'hiding', hp: C.hp, corner: corner ? corner.id : null, group: corner ? corner.group : null,
      target: null, t: 0, calm: 0, threat: null };
  }
  function go(s, st, ev, extra) { s.state = st; s.t = 0; var e = { type: st }; for (var k in extra) e[k] = extra[k]; ev.push(e); }

  function step(s, C, dt, inp) {
    var ev = [], i = inp || {};
    if (s.state === 'dead') return ev;
    s.t += dt; s.calm = Math.max(0, s.calm - dt);
    var fire = i.fire && i.fire.dist <= C.fleeFire ? i.fire : null;
    if (s.state === 'hiding' || s.state === 'alert') { // 'alert' (frozen on sight) is gone since 2026-11-20
      if (fire) { s.threat = { x: fire.x, z: fire.z }; go(s, 'bolting', ev, { threat: s.threat, fire: true }); }
      else if (i.scared) { s.threat = { x: i.scared.x, z: i.scared.z }; go(s, 'bolting', ev, { threat: s.threat, missed: true }); }
      return ev;
    }
    if (s.state === 'bolting') {
      if (i.arrived) {
        s.corner = s.target ? s.target.corner : null; if (s.target && s.target.group) s.group = s.target.group;
        s.target = null; s.calm = C.settle; go(s, 'hiding', ev, { corner: s.corner });
      } else if (s.t >= C.boltMax && !i.climbing) {
        s.corner = null; s.target = null; s.calm = C.settle; go(s, 'hiding', ev, { corner: null, stuck: true });
      }
    }
    return ev;
  }

  function refuge(C, s, here, threat, list, taken, exits) {
    var th = threat || here;
    function free(c) { return c.id !== s.corner && !(taken && taken[c.id]); }
    function darkFirst(cs) { var dark = cs.filter(function (c) { return !c.lit; }); return dark.length ? dark : cs; }
    var own = darkFirst(list.filter(function (c) { return c.group === s.group && free(c); }));
    own.sort(function (a, b) { return d2(b, th) - d2(a, th); });
    var best = own[0] || null;
    if (best && d2(best, th) >= C.safeDist * C.safeDist) return { corner: best.id, group: best.group, x: best.x, z: best.z, yaw: best.yaw, via: null };
    // Out a door: the one farthest from the threat that leads to a room with a free corner
    var doors = (exits || []).slice().sort(function (a, b) { return d2(b, th) - d2(a, th); });
    for (var k = 0; k < doors.length; k++) {
      var ex = doors[k], there = darkFirst(list.filter(function (c) { return c.group === ex.to && free(c); }));
      if (!there.length) continue;
      there.sort(function (a, b) { return d2(a, ex) - d2(b, ex); });
      var c = there[0];
      return { corner: c.id, group: c.group, x: c.x, z: c.z, yaw: c.yaw, via: { x: ex.x, z: ex.z }, exit: ex };
    }
    return best ? { corner: best.id, group: best.group, x: best.x, z: best.z, yaw: best.yaw, via: null } : null;
  }

  function hit(s, C, damage) {
    var ev = [];
    if (s.state === 'dead') return ev;
    s.hp -= damage;
    if (s.hp <= 0) { s.hp = 0; go(s, 'dead', ev, { drop: { id: C.drop, n: 1 } }); return ev; }
    ev.push({ type: 'hurt', hp: s.hp });
    if (s.state !== 'bolting') go(s, 'bolting', ev, { threat: s.threat, hurt: true });
    return ev;
  }

  return { corners: corners, ceilings: ceilings, lift: lift, nearMiss: nearMiss, pickSpawn: pickSpawn, create: create, step: step, refuge: refuge, hit: hit };
})();
