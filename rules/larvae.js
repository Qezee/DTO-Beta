// Larvae rules (V2, 2026-11-22), pure logic: no Three.js, no DOM. Design: brief section 4 "Larvae" (v2.85 to v2.88,
// R1208 to R1222). Numbers: CONFIG.larvae (pass it as C).
// Two kinds: 'larva' (Astropod Larva: walls, floor, ceiling of every space but airlocks) and 'maggot' (Mothmaggot: only in
// Shallow water, between C.maggots.minDepth and maxDepth under the surface, R1222). Harmless, no collision, no drops, the
// Director never counts them: the game leaves them out of every target list but the eaters' (R1209 to R1212).
//
// Spaces are rectangles { id, kind, x0, z0, x1, z1, h, sink, group }; a face is where a creature crawls:
//   { space, face: 'floor' | 'ceil' | 'wall' | 'water', axis ('x': the wall runs along x, at z = at; 'z': along z, at x = at),
//     at, n (wall normal into the room: +1 / -1), a0, a1 (range along the face), y0, y1 (height range on a wall),
//     x0, x1, z0, z1 (floor, ceiling and water), y (floor / ceiling / water band middle) }
// A creature s = { id, kind, space, face (the face object), x, y, z, heading, state ('crawl' | 'pause' | 'eaten' | 'dead'),
//   t (time left in this crawl or pause) }
//
//   LarvaRules.faces(sp, kind, C, water, opt { floorY, ceilY, cuts(axis, at) }) -> [face]   walls skip open stretches
//       (a neighbour's shared edge, a doorway: cutsFor(level, sp, doorW)); a slanted piece (sp.poly) gets floor and ceiling only   where this kind can be in that space. water = { y (surface height,
//       space-local, floor = -sink) } when the space is flooded, else null. A flooded space has no Larva floor (it is under
//       water); a dry space has no Mothmaggots.
//   LarvaRules.spaceGroups(level, kind, C, flooded(sp) -> water | null) -> [{ group, spaces[], faces[], count }]
//       one entry per room (a shaped room's pieces together, sp.group), its count rolled in C[kind].perSpace (R1214, R1217)
//   LarvaRules.spot(faces, C, rng) -> { face, x, y, z }   a random point, faces weighted by area, margin kept
//       A puddle face (R1363, Laurent 2026-11-23) is a 'water' face with ell { x, z, rx, rz }: spots and moves stay inside it.
//   LarvaRules.create(kind, id, spot, C, rng) -> s
//   LarvaRules.step(s, C, dt, rng) -> moved (bool)   the wander (R1219): crawl at C[kind].speed, drift the heading, pause
//       now and then, turn back at a face's edge; never flees (R1210)
//       Mothmaggots glide instead (R1224): LarvaRules.pace(s, C, dt, rng) -> speed: surge swiftly to C.maggots.speed,
//       ease down to glide.low, surge again; a stop only now and then (glide.stopChance at each low point)
//   LarvaRules.crush(s, C, feet [{ x, z, y, r (body radius, optional) }]) -> event | null   a Larva on a floor under a foot or body within C.larvae.crushR
//       dies with { type: 'crunch', x, y, z, noise: C.larvae.crunchNoise } (R1210, R1218). Mothmaggots never (R1218).
//   LarvaRules.hit(s) -> event   any hit kills (shots, melee, blasts, fire, electricity in the water): { type: 'died' }; no drop
//   LarvaRules.preyFor(eater { x, y, z, kind: 'tinyAstropod' | 'leech', hunting (bool) }, list, C) -> s | null
//       the nearest live Larva (Tiny Astropod, within C.larvae.eatRange) or Mothmaggot (Leech, within C.maggots.leechRange)
//       of the eater's kind; none while the eater hunts the player or a Pirate (R1220: the player comes first)
//   LarvaRules.eatTime(kind, C) -> s   then LarvaRules.eaten(s) -> event { type: 'eaten' }; the eater gains nothing (R1212)
//   LarvaRules.respawn(state { t }, dt, C, groups [{ group, faces, count, alive }], seen(spot) -> bool, rng) -> [{ group, spot }]
//       every C.larvae.respawnEvery seconds each group below its count gets one back, at a spot the player cannot see (R1216)
var LarvaRules = (function () {
  function rnd(rng, a, b) { return a + (b - a) * rng(); }
  function setOf(C, kind) { return C[kind === 'maggot' ? 'maggots' : 'larvae']; }

  // Wall pieces left after the open stretches (a neighbour's shared edge, a doorway) are cut out of [a0, a1]
  function cutRange(a0, a1, cuts) {
    var segs = [[a0, a1]];
    (cuts || []).forEach(function (c) {
      var next = [];
      segs.forEach(function (s) {
        if (c[1] <= s[0] || c[0] >= s[1]) { next.push(s); return; }
        if (c[0] > s[0]) next.push([s[0], c[0]]);
        if (c[1] < s[1]) next.push([c[1], s[1]]);
      });
      segs = next;
    });
    return segs;
  }
  // opt (from the game or spaceGroups): { floorY, ceilY (heights there; else -sink and h), cuts(axis, at) -> [[a0, a1]],
  //   inset (the drawn wall's thickness inside the space's edge line, CONFIG.level.wallThickness: walls stand there) }
  function faces(sp, kind, C, water, opt) {
    opt = opt || {};
    var t = opt.inset || 0, m = C.move.margin + t, out = [], floorY = opt.floorY != null ? opt.floorY : sp.sink ? -sp.sink : 0, ceilY = opt.ceilY != null ? opt.ceilY : floorY + (sp.h || 3);
    function walls(y0, y1, perArea) {
      if (sp.poly) return; // a slanted piece: its box edges are not all walls; floor and ceiling only
      [['x', sp.z0, 1, sp.x0, sp.x1], ['x', sp.z1, -1, sp.x0, sp.x1], ['z', sp.x0, 1, sp.z0, sp.z1], ['z', sp.x1, -1, sp.z0, sp.z1]].forEach(function (e) {
        cutRange(e[3] + m, e[4] - m, opt.cuts ? opt.cuts(e[0], e[1]) : null).forEach(function (r) {
          if (r[1] - r[0] < C.move.margin * 2) return;
          out.push({ space: sp.id, face: 'wall', axis: e[0], at: e[1] + e[2] * t, n: e[2], a0: r[0], a1: r[1], y0: y0, y1: y1, area: (r[1] - r[0]) * (y1 - y0) * (perArea || 1) });
        });
      });
    }
    var w = sp.x1 - sp.x0, d = sp.z1 - sp.z0;
    if (w < m * 4 || d < m * 4) return out;
    if (kind === 'larva') {
      if ((C.larvae.noKinds || []).indexOf(sp.kind) >= 0) return out;
      var wallBottom = water ? water.y + m : floorY + m;
      if (!water) out.push({ space: sp.id, face: 'floor', x0: sp.x0 + m, x1: sp.x1 - m, z0: sp.z0 + m, z1: sp.z1 - m, y: floorY, area: w * d });
      out.push({ space: sp.id, face: 'ceil', x0: sp.x0 + m, x1: sp.x1 - m, z0: sp.z0 + m, z1: sp.z1 - m, y: ceilY, area: w * d });
      if (ceilY - m - wallBottom > 0) walls(wallBottom, ceilY - m);
    } else {
      if (!water) return out;
      var top = water.y - C.maggots.minDepth, bot = Math.max(floorY, water.y - C.maggots.maxDepth); // R1222: near the surface
      if (top <= bot) return out;
      out.push({ space: sp.id, face: 'water', x0: sp.x0 + m, x1: sp.x1 - m, z0: sp.z0 + m, z1: sp.z1 - m, y0: bot, y1: top, y: (top + bot) / 2, area: w * d });
      walls(bot, top, 4); // walls weigh more: they cling along them
    }
    return out;
  }

  // The open stretches of a space's edge at (axis, at): where another space shares that edge, and doorways on it
  function cutsFor(level, sp, doorW) {
    var spaces = level.spaces || [], doors = level.doors || [], E = 1e-3;
    return function (axis, at) {
      var out = [];
      spaces.forEach(function (o) {
        if (o === sp) return;
        if (axis === 'x' && (Math.abs(o.z0 - at) < E || Math.abs(o.z1 - at) < E)) out.push([o.x0, o.x1]);
        if (axis === 'z' && (Math.abs(o.x0 - at) < E || Math.abs(o.x1 - at) < E)) out.push([o.z0, o.z1]);
      });
      doors.forEach(function (d) {
        var half = (d.w || doorW || 2) / 2 + 0.1;
        if (axis === 'z' && d.axis === 'x' && Math.abs(d.x - at) < 0.3) out.push([d.z - half, d.z + half]); // a door with axis 'x' sits on a wall of fixed x
        if (axis === 'x' && d.axis === 'z' && Math.abs(d.z - at) < 0.3) out.push([d.x - half, d.x + half]);
      });
      return out;
    };
  }
  // heights(sp) -> { floorY, ceilY } or null (from the game); flooded(sp) -> water or null
  // groupOf(sp) -> the room key (else sp.group or sp.id): the game passes the flood for Mothmaggots, one count per body of water
  function spaceGroups(level, kind, C, flooded, rng, heights, doorW, groupOf, inset) {
    var r = rng || Math.random, by = {}, order = [];
    (level.spaces || []).forEach(function (sp) {
      var h = heights ? heights(sp) : null, opt = { cuts: cutsFor(level, sp, doorW), inset: inset || 0 };
      if (h) { opt.floorY = h.floorY; opt.ceilY = h.ceilY; }
      var f = faces(sp, kind, C, flooded ? flooded(sp) : null, opt);
      if (!f.length) return;
      var g = (groupOf && groupOf(sp)) || sp.group || sp.id;
      if (!by[g]) { by[g] = { group: g, spaces: [], faces: [] }; order.push(g); }
      by[g].spaces.push(sp.id); by[g].faces = by[g].faces.concat(f);
    });
    var P = setOf(C, kind).perSpace;
    return order.map(function (g) { var o = by[g]; o.count = Math.round(rnd(r, P[0], P[1])); return o; });
  }

  function spot(list, C, rng) {
    var r = rng || Math.random, total = 0;
    // 2026-11-28 (Laurent: "Place most of the Larvas on the walls instead of the floor"): Larva faces (a list with floor or ceiling
    // faces) put C.larvae.wallShare of their spots on the walls, the rest on the floor and ceiling by area
    var ws = C && C.larvae && C.larvae.wallShare;
    if (ws != null && list.some(function (f) { return f.face === 'floor' || f.face === 'ceil'; })) {
      var wl = list.filter(function (f) { return f.face === 'wall'; }), rest = list.filter(function (f) { return f.face !== 'wall'; });
      if (wl.length && rest.length) list = r() < ws ? wl : rest;
    }
    list.forEach(function (f) { total += f.area; });
    var pick = r() * total, f = list[list.length - 1];
    for (var i = 0; i < list.length; i++) { pick -= list[i].area; if (pick <= 0) { f = list[i]; break; } }
    if (f.face === 'wall') {
      var a = rnd(r, f.a0, f.a1), y = rnd(r, f.y0, f.y1);
      return f.axis === 'x' ? { face: f, x: a, y: y, z: f.at } : { face: f, x: f.at, y: y, z: a };
    }
    if (f.ell) { // a puddle (R1363): evenly over its ellipse
      var ang = r() * Math.PI * 2, rad = Math.sqrt(r());
      return { face: f, x: f.ell.x + Math.cos(ang) * rad * f.ell.rx, y: rnd(r, f.y0, f.y1), z: f.ell.z + Math.sin(ang) * rad * f.ell.rz };
    }
    return { face: f, x: rnd(r, f.x0, f.x1), y: f.face === 'water' ? rnd(r, f.y0, f.y1) : f.y, z: rnd(r, f.z0, f.z1) };
  }

  function create(kind, id, sp, C, rng) {
    var r = rng || Math.random;
    return { id: id, kind: kind, space: sp.face.space, face: sp.face, x: sp.x, y: sp.y, z: sp.z, heading: r() * Math.PI * 2,
      state: 'pause', t: rnd(r, C.move.pause[0], C.move.pause[1]) };
  }

  // Heading on a face: on the floor, ceiling and water it is the compass angle (x = sin, z = cos); on a wall it is the angle
  // in the wall's plane (along = sin, up = cos).
  // Mothmaggot pace (R1224): surge (speed up swiftly to the top) -> glide (ease down to low over fade) -> surge again; at
  // low speed it stops altogether with C.maggots.glide.stopChance. Sets s.v (m/s) and s.phase; returns s.v.
  function pace(s, C, dt, rng) {
    var r = rng || Math.random, G = C.maggots.glide, top = C.maggots.speed;
    if (s.phase == null) { s.phase = 'glide'; s.v = G.low + (top - G.low) * r(); s.fade = rnd(r, G.fade[0], G.fade[1]); s.t = 0; }
    if (s.phase === 'stop') {
      s.v = 0; s.t -= dt;
      if (s.t <= 0) { s.phase = 'surge'; s.t = 0; s.v = 0; }
    } else if (s.phase === 'surge') {
      s.v = Math.min(top, s.v + (top - G.low) / G.surge * dt);
      if (s.v >= top) { s.phase = 'glide'; s.fade = rnd(r, G.fade[0], G.fade[1]); s.t = 0; }
    } else {
      // ease down from the speed it had to low over fade seconds: quick drop first, a long slow tail ((1 - u)^2)
      if (s.t === 0) s.v0 = s.v;
      s.t += dt;
      var u = Math.min(1, s.t / s.fade);
      s.v = G.low + (s.v0 - G.low) * (1 - u) * (1 - u);
      if (u >= 1) {
        s.t = 0;
        if (r() < G.stopChance) { s.phase = 'stop'; s.t = rnd(r, G.stop[0], G.stop[1]); s.v = 0; }
        else s.phase = 'surge';
      }
    }
    return s.v;
  }

  function step(s, C, dt, rng) {
    if (s.state === 'dead' || s.state === 'eaten') return false;
    var r = rng || Math.random, M = C.move;
    if (s.kind === 'maggot') {               // R1224: glides, no crawl and pause cycle
      if (s.state === 'pause') s.state = 'crawl';
      var v = pace(s, C, dt, r);
      if (v <= 0) return false;
      s.heading += (r() - 0.5) * 2 * C.maggots.glide.turn * dt;
      return move(s, v * dt);
    }
    s.t -= dt;
    if (s.t <= 0) {
      if (s.state === 'pause') { s.state = 'crawl'; s.t = rnd(r, M.walk[0], M.walk[1]); }
      else { s.state = 'pause'; s.t = rnd(r, M.pause[0], M.pause[1]); }
    }
    if (s.state !== 'crawl') return false;
    s.heading += (r() - 0.5) * 2 * M.turn * dt;
    return move(s, setOf(C, s.kind).speed * dt);
  }

  function move(s, v) {
    var f = s.face, du = Math.sin(s.heading) * v, dv = Math.cos(s.heading) * v;
    if (f.face === 'wall') {
      var a = f.axis === 'x' ? s.x : s.z, na = a + du, ny = s.y + dv, bounced = false;
      if (na < f.a0 || na > f.a1) { na = Math.max(f.a0, Math.min(f.a1, na)); bounced = true; }
      if (ny < f.y0 || ny > f.y1) { ny = Math.max(f.y0, Math.min(f.y1, ny)); bounced = true; }
      if (f.axis === 'x') s.x = na; else s.z = na;
      s.y = ny;
      if (bounced) s.heading += Math.PI;
    } else {
      var nx = s.x + du, nz = s.z + dv, b = false;
      if (nx < f.x0 || nx > f.x1) { nx = Math.max(f.x0, Math.min(f.x1, nx)); b = true; }
      if (nz < f.z0 || nz > f.z1) { nz = Math.max(f.z0, Math.min(f.z1, nz)); b = true; }
      if (f.ell) { var eu = (nx - f.ell.x) / f.ell.rx, ev = (nz - f.ell.z) / f.ell.rz; if (eu * eu + ev * ev > 1) { nx = s.x; nz = s.z; b = true; } } // a puddle's edge (R1363)
      s.x = nx; s.z = nz;
      if (b) s.heading += Math.PI;
    }
    return true;
  }

  function crush(s, C, feet) {
    if (s.kind !== 'larva' || s.face.face !== 'floor' || s.state === 'dead' || s.state === 'eaten') return null;
    var R = C.larvae.crushR, R2 = R * R;
    for (var i = 0; i < feet.length; i++) {
      var f = feet[i], dx = f.x - s.x, dz = f.z - s.z, rr = f.r ? (R + f.r) * (R + f.r) : R2;
      if (f.y != null && Math.abs(f.y - s.y) > 0.3) continue; // a foot on another floor or in the air
      if (dx * dx + dz * dz <= rr) { s.state = 'dead'; return { type: 'crunch', x: s.x, y: s.y, z: s.z, noise: C.larvae.crunchNoise }; }
    }
    return null;
  }

  function hit(s) {
    if (s.state === 'dead' || s.state === 'eaten') return null;
    s.state = 'dead'; return { type: 'died', x: s.x, y: s.y, z: s.z };
  }

  function preyFor(eater, list, C) {
    if (eater.hunting) return null;
    var kind = eater.kind === 'leech' ? 'maggot' : eater.kind === 'tinyAstropod' ? 'larva' : null;
    if (!kind) return null;
    var range = kind === 'maggot' ? C.maggots.leechRange : C.larvae.eatRange, best = null, bd = range * range;
    list.forEach(function (s) {
      if (s.kind !== kind || s.state === 'dead' || s.state === 'eaten') return;
      if (kind === 'larva' && s.face.face === 'ceil') return; // out of a Tiny Astropod's reach
      var dx = s.x - eater.x, dz = s.z - eater.z, dy = eater.y != null ? s.y - eater.y : 0, d2 = dx * dx + dz * dz + dy * dy;
      if (d2 <= bd) { bd = d2; best = s; }
    });
    return best;
  }
  function eatTime(kind, C) { return setOf(C, kind).eatTime; }
  function eaten(s) {
    if (s.state === 'dead' || s.state === 'eaten') return null;
    s.state = 'eaten'; return { type: 'eaten', x: s.x, y: s.y, z: s.z };
  }

  function respawn(st, dt, C, groups, seen, rng, kind) {
    var every = setOf(C, kind || 'larva').respawnEvery || C.larvae.respawnEvery, out = [];
    st.t = (st.t || 0) + dt;
    if (st.t < every) return out;
    st.t -= every;
    groups.forEach(function (g) {
      if (g.alive >= g.count) return;
      for (var k = 0; k < 8; k++) { var p = spot(g.faces, C, rng); if (!seen || !seen(p)) { out.push({ group: g.group, spot: p }); return; } }
    });
    return out;
  }

  return { faces: faces, cutRange: cutRange, cutsFor: cutsFor, spaceGroups: spaceGroups, spot: spot, create: create, step: step, pace: pace, crush: crush, hit: hit,
    preyFor: preyFor, eatTime: eatTime, eaten: eaten, respawn: respawn };
})();
