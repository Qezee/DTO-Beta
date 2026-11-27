// Astropod navigation over the level graph: pure logic, no graphics.
// Spaces are rectangles joined by doors, so a route is just a list of doors to go through.
var NavRules = (function () {
  // Doors to pass, in order, from space `from` to space `to`. passable(doorId) says which doors
  // can be used (pass null to ignore door states). Returns [] when already there, null if no route.
  // F3 (v1.67): links (level.links: a shaft between two floors, { id, kind, a, b, ax, az, bx, bz, cost }) are always open; they are
  // used only when opts.links is true (the climbers that know how to use them) and always by pathDistance (hearing).
  // 2026-11-24 performance: the doors (and links) touching each space, in the level's own order, so a search looks only at a
  // space's own doors (it read every door of the map for every space: 13.7 ms a route on Asclepius, 782 spaces and 851 doors).
  // Built once per door list; built again when level.doors or level.links is replaced or changes length.
  var adjCache = typeof WeakMap !== 'undefined' ? new WeakMap() : null;
  function adjacency(level, withLinks) {
    var links = withLinks && level.links && level.links.length ? level.links : null;
    var c = adjCache && adjCache.get(level);
    if (!c || c.doors !== level.doors || c.nd !== level.doors.length || c.links !== level.links || c.nl !== (level.links ? level.links.length : 0)) {
      c = { doors: level.doors, nd: level.doors.length, links: level.links, nl: level.links ? level.links.length : 0, plain: null, linked: null };
      if (adjCache) adjCache.set(level, c);
    }
    var key = links ? 'linked' : 'plain';
    if (!c[key]) {
      var by = {}, list = links ? level.doors.concat(links) : level.doors;
      for (var i = 0; i < list.length; i++) {
        var d = list[i]; if (!d.a || !d.b) continue;
        (by[d.a] || (by[d.a] = [])).push(d);
        if (d.b !== d.a) (by[d.b] || (by[d.b] = [])).push(d);
      }
      c[key] = by;
    }
    return c[key];
  }
  // Breadth-first search from `from` over the doors (fewest doors first, ties in door-list order, as before). Stops at `to`
  // when given; prev[space] = { space, door } for every space reached.
  function search(level, from, to, passable, opts) {
    var by = adjacency(level, !!(opts && opts.links)), prev = {}, q = [from], head = 0, seen = {}; seen[from] = true;
    while (head < q.length) {
      var c = q[head++], list = by[c];
      if (!list) continue;
      for (var i = 0; i < list.length; i++) {
        var d = list[i];
        var n = d.a === c ? d.b : d.a;
        if (seen[n]) continue;
        if (passable && !d.kind && !passable(d.id)) continue;
        if (d.kind && passable && passable.link && !passable.link(d)) continue; // F5: a hearing pass (FloorSound.hearPass) shuts an elevator that is not open
        if (d.downOnly && opts && opts.oneWay && c === d.a) continue; // R659 A: a shaft that can't be climbed is down only (b, upper, to a, lower) for routes that ask (Pirates)
        seen[n] = true; prev[n] = { space: c, door: d }; q.push(n);
        if (n === to) return prev;
      }
    }
    return prev;
  }
  function pathTo(prev, from, to) {
    if (!prev[to]) return null;
    var path = [], k = to;
    while (k !== from) { path.push(prev[k].door); k = prev[k].space; }
    return path.reverse();
  }
  function route(level, from, to, passable, opts) {
    if (from === to) return [];
    return pathTo(search(level, from, to, passable, opts), from, to);
  }

  // A point `dist` metres from the door's centre, on the side of space `spaceId`.
  function doorSidePoint(level, door, spaceId, dist) {
    var sp = null;
    for (var i = 0; i < level.spaces.length; i++) if (level.spaces[i].id === spaceId) sp = level.spaces[i];
    var c0 = SpaceShape.centre(sp), cx = c0.x, cz = c0.z; // 2026-11-18: a slanted piece's middle
    if (door.axis === 'x') return { x: door.x + Math.sign(cx - door.x) * dist, z: door.z };
    return { x: door.x, z: door.z + Math.sign(cz - door.z) * dist };
  }

  // Walking distance from a to b ({x, z, space}) through door centres, using only passable doors.
  // Infinity if there's no route. Used for hearing, so sound goes round corners, not through walls.
  // A link (shaft) is entered at its end in the space you are in and left at the other end, costing link.cost m between them
  // (link.soundCost for a hearing pass: passable.sound, FloorSound.hearPass).
  function pathDistance(level, a, b, passable) {
    return walkLength(route(level, a.space, b.space, passable, LINKS), a, b, passable);
  }
  // 2026-11-24 performance: pathDistance from one point to many (the Director's pull and false alarms asked it once per
  // space of the map, 11 s on Asclepius). One search from a.space; returns dist(b), the same number pathDistance(level, a, b,
  // passable) gives (a full search finds every space by the same doors a stopped one does).
  function distancesFrom(level, a, passable) {
    var prev = search(level, a.space, null, passable, LINKS);
    return function (b) { return walkLength(b.space === a.space ? [] : pathTo(prev, a.space, b.space), a, b, passable); };
  }
  function walkLength(r, a, b, passable) {
    if (r === null) return Infinity;
    var d = 0, x = a.x, z = a.z, cur = a.space;
    r.forEach(function (door) {
      if (door.kind) {
        var fromA = door.a === cur, ex = fromA ? door.ax : door.bx, ez = fromA ? door.az : door.bz;
        d += Math.sqrt((ex - x) * (ex - x) + (ez - z) * (ez - z)) + ((passable && passable.sound && door.soundCost != null ? door.soundCost : door.cost) || 0); // F5: sound goes up an elevator's shaft, not round the wait
        x = fromA ? door.bx : door.ax; z = fromA ? door.bz : door.az; cur = fromA ? door.b : door.a;
        return;
      }
      d += Math.sqrt((door.x - x) * (door.x - x) + (door.z - z) * (door.z - z)); x = door.x; z = door.z;
      cur = door.a === cur ? door.b : door.a;
    });
    return d + Math.sqrt((b.x - x) * (b.x - x) + (b.z - z) * (b.z - z));
  }
  var LINKS = { links: true };
  // Where a link is entered from space spaceId: { x, z } (its end on that side)
  function linkEnd(link, spaceId) { return link.a === spaceId ? { x: link.ax, z: link.az } : { x: link.bx, z: link.bz }; }

  // 2026-11-18 (Laurent: a Mercenary turned in circles in a diagonal corridor on Floor 2): where to head to cross a seam
  // (door.seam: the open join of two pieces of one shaped room) from piece `mine` into piece `other`, walking at (x, z) with
  // body radius r, on the way to `next` ({ x, z }: the door after this one, or the goal). The door way (line up on the middle,
  // 1.6 m out, then 2 m past) put the first point in a third strip when a slanted strip is thinner than 1.6 m, and a prop in
  // the way pushed the walker off the line-up, so it flipped between the two points and spun on the spot. Here: the point
  // where the straight line to `next` crosses the seam (else the nearest point of it), kept r + 0.35 m from its ends; pieces
  // are convex, so the way there stays in `mine`. Once at the seam (within 0.3 m), a point 0.8 m past it toward `next`,
  // inside `other`. No line-up test, so nothing to flip between.
  function seamPoint(level, door, mine, other, x, z, r, next) {
    var half = (door.w || 2) / 2, m = Math.min(half * 0.5, (r || 0.3) + 0.35), onZ = door.axis === 'z'; // axis 'z': the seam runs along x at z = door.z
    var c0 = onZ ? door.x : door.z, lo = c0 - half + m, hi = c0 + half - m;
    var u = onZ ? x : z, w = onZ ? z : x, at = onZ ? door.z : door.x, t = u; // u: along the seam, w: across it
    if (next) {
      var nu = onZ ? next.x : next.z, nw = onZ ? next.z : next.x;
      if (Math.abs(nw - w) > 1e-6 && (nw - at) * (w - at) <= 0) t = u + (nu - u) * (at - w) / (nw - w); // where the line to next crosses
    }
    t = t < lo ? lo : t > hi ? hi : t;
    var cx = onZ ? t : door.x, cz = onZ ? door.z : t;
    var osp = null; for (var i = 0; i < level.spaces.length; i++) if (level.spaces[i].id === other) { osp = level.spaces[i]; break; }
    if (Math.abs(w - at) > 0.3 || !osp) return { x: cx, z: cz };
    var oc = SpaceShape.centre(osp), s = onZ ? (Math.sign(oc.z - door.z) || 1) : (Math.sign(oc.x - door.x) || 1);
    var dx = onZ ? 0 : s, dz = onZ ? s : 0;
    if (next) { var ex = next.x - cx, ez = next.z - cz, el = Math.sqrt(ex * ex + ez * ez); if (el > 1e-6 && (ex * dx + ez * dz) / el > 0.3) { dx = ex / el; dz = ez / el; } }
    return SpaceShape.clamp(osp, cx + dx * 0.8, cz + dz * 0.8, 0.2);
  }
  // The waypoint after passing route[0] out of `mine`: the next door's middle (or a link's end), else the goal itself
  function afterFirst(route, mine, goal) {
    var d = route[1]; if (!d) return goal;
    if (d.kind) { var other = route[0].a === mine ? route[0].b : route[0].a; return d.a === other ? { x: d.ax, z: d.az } : { x: d.bx, z: d.bz }; }
    return { x: d.x, z: d.z };
  }

  // 2026-11-18 (Laurent: a Mercenary spinning in the Control Room, whose consoles, chairs and desks make a maze): a shortest walk
  // on a grid. Cells are cell m wide from (x0, z0), nx by nz; free(i, j) says whether a body can stand in cell (i, j).
  // from, to: { x, z }. Returns the path as points from just after `from` to `to` (corners only), or null when there is none.
  // 8 neighbours; a diagonal step needs both side cells free (no corner cutting).
  function gridPath(free, x0, z0, nx, nz, cell, from, to) {
    function ci(x) { return Math.floor((x - x0) / cell); } function cj(z) { return Math.floor((z - z0) / cell); }
    var si = ci(from.x), sj = cj(from.z), ti = ci(to.x), tj = cj(to.z);
    if (ti < 0 || tj < 0 || ti >= nx || tj >= nz) return null;
    var N = nx * nz, g = new Float64Array(N), came = new Int32Array(N), state = new Uint8Array(N), ok = new Int8Array(N);
    for (var k = 0; k < N; k++) { g[k] = Infinity; came[k] = -1; }
    function isFree(i, j) { if (i < 0 || j < 0 || i >= nx || j >= nz) return false; var q = j * nx + i; if (!ok[q]) ok[q] = free(i, j) ? 1 : -1; return ok[q] > 0; }
    if (si < 0 || sj < 0 || si >= nx || sj >= nz) return null;
    if (!isFree(ti, tj)) return null;
    var start = sj * nx + si, goal = tj * nx + ti, open = [start]; g[start] = 0; state[start] = 1;
    function h(q) { var i = q % nx, j = (q - i) / nx, dx = Math.abs(i - ti), dz = Math.abs(j - tj); return Math.max(dx, dz) + 0.4142 * Math.min(dx, dz); }
    var D = [[1, 0, 1], [-1, 0, 1], [0, 1, 1], [0, -1, 1], [1, 1, 1.4142], [1, -1, 1.4142], [-1, 1, 1.4142], [-1, -1, 1.4142]], found = false, guard = 0;
    while (open.length && guard++ < 20000) {
      var bi = 0, bf = Infinity;
      for (var o = 0; o < open.length; o++) { var f = g[open[o]] + h(open[o]); if (f < bf) { bf = f; bi = o; } }
      var c = open[bi]; open[bi] = open[open.length - 1]; open.pop(); state[c] = 2;
      if (c === goal) { found = true; break; }
      var i = c % nx, j = (c - i) / nx;
      for (var d = 0; d < 8; d++) {
        var ni = i + D[d][0], nj = j + D[d][1];
        if (!isFree(ni, nj)) continue;
        if (D[d][0] && D[d][1] && (!isFree(i + D[d][0], j) || !isFree(i, j + D[d][1]))) continue;
        var n = nj * nx + ni; if (state[n] === 2) continue;
        var ng = g[c] + D[d][2]; if (ng >= g[n]) continue;
        g[n] = ng; came[n] = c; if (state[n] !== 1) { state[n] = 1; open.push(n); }
      }
    }
    if (!found) return null;
    var cells = []; for (var q = goal; q !== -1 && q !== start; q = came[q]) cells.unshift(q);
    var pts = [], lastDir = null;
    cells.forEach(function (q, idx) {
      var i = q % nx, j = (q - i) / nx, prev = idx ? cells[idx - 1] : start, pi = prev % nx, pj = (prev - pi) / nx, dir = (i - pi) + ',' + (j - pj);
      if (lastDir !== null && dir !== lastDir) pts[pts.length - 1].corner = true;
      pts.push({ x: x0 + (i + 0.5) * cell, z: z0 + (j + 0.5) * cell }); lastDir = dir;
    });
    var out = pts.filter(function (pt, idx) { return pt.corner || idx === pts.length - 1; }).map(function (pt) { return { x: pt.x, z: pt.z }; });
    if (out.length) out[out.length - 1] = { x: to.x, z: to.z }; else out.push({ x: to.x, z: to.z });
    return out;
  }

  return { route: route, doorSidePoint: doorSidePoint, gridPath: gridPath, seamPoint: seamPoint, afterFirst: afterFirst, pathDistance: pathDistance, distancesFrom: distancesFrom, linkEnd: linkEnd };
})();
