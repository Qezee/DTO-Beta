// Level checks — pure logic. Finds which space a point is in and validates the layout.
var LevelGraph = (function () {
  var EPS = 1e-6;

  function byId(level) {
    var m = {};
    level.spaces.forEach(function (s) { m[s.id] = s; });
    return m;
  }

  function contains(s, x, z) {
    if (!(x >= s.x0 - EPS && x <= s.x1 + EPS && z >= s.z0 - EPS && z <= s.z1 + EPS)) return false;
    return !s.poly || SpaceShape.inside(s, x, z, -1e-4); // a slanted piece (2026-11-18): its outline, not its bounding box
  }

  function spaceAt(level, x, z) {
    for (var i = 0; i < level.spaces.length; i++) if (contains(level.spaces[i], x, z)) return level.spaces[i];
    return null;
  }

  // Is the door's opening on the edge shared by a and b (or on a's outer edge for the exit)?
  function doorOnEdge(door, a, b, width) {
    var half = (door.w || width) / 2; // a seam (an open stretch between two pieces of one shaped room) has its own width
    function onEdgeOf(s) {
      if (s.poly) return SpaceShape.edges(s).some(function (e) {
        if (e.fixed !== door.axis) return false;
        var at = door.axis === 'x' ? door.x : door.z, c = door.axis === 'x' ? door.z : door.x;
        return Math.abs(at - e.at) < 1e-4 && c - half >= e.from - 1e-4 && c + half <= e.to + 1e-4;
      });
      if (door.axis === 'x') {
        return (Math.abs(door.x - s.x0) < EPS || Math.abs(door.x - s.x1) < EPS) &&
          door.z - half >= s.z0 - EPS && door.z + half <= s.z1 + EPS;
      }
      return (Math.abs(door.z - s.z0) < EPS || Math.abs(door.z - s.z1) < EPS) &&
        door.x - half >= s.x0 - EPS && door.x + half <= s.x1 + EPS;
    }
    if (!onEdgeOf(a)) return false;
    if (b && !onEdgeOf(b)) return false;
    if (b) {
      // a and b must be on opposite sides of the door line
      var A = SpaceShape.centre(a), B = SpaceShape.centre(b);
      var ca = door.axis === 'x' ? A.x - door.x : A.z - door.z;
      var cb = door.axis === 'x' ? B.x - door.x : B.z - door.z;
      if (ca * cb >= 0) return false;
    }
    return true;
  }

  function overlapArea(p, q) {
    var w = Math.min(p.x1, q.x1) - Math.max(p.x0, q.x0);
    var d = Math.min(p.z1, q.z1) - Math.max(p.z0, q.z0);
    if (!(w > EPS && d > EPS)) return 0;
    if (!p.poly && !q.poly) return w * d;
    // a slanted piece: convex outlines overlap unless a wall of one has the whole other on its outside
    var sep = [p, q].some(function (u, k) {
      var v = k ? p : q, V = SpaceShape.pts(v);
      return SpaceShape.edges(u).some(function (e) { return V.every(function (pt) { return (pt.x - e.ax) * e.nx + (pt.z - e.az) * e.nz <= 1e-4; }); });
    });
    return sep ? 0 : 1;
  }

  function adjacency(level) {
    var adj = {};
    level.spaces.forEach(function (s) { adj[s.id] = []; });
    level.doors.forEach(function (d) {
      if (d.a && d.b) { adj[d.a].push(d.b); adj[d.b].push(d.a); }
    });
    return adj;
  }

  // Returns a list of problems (empty = valid).
  function validate(level, doorWidth) {
    var errs = [], m = byId(level);
    for (var i = 0; i < level.spaces.length; i++)
      for (var j = i + 1; j < level.spaces.length; j++)
        if (overlapArea(level.spaces[i], level.spaces[j]) > 0)
          errs.push('spaces overlap: ' + level.spaces[i].id + ' / ' + level.spaces[j].id);
    level.doors.forEach(function (d) {
      var a = m[d.a], b = d.b ? m[d.b] : null;
      if (!a) { errs.push('door ' + d.id + ': unknown space ' + d.a); return; }
      if (d.b && !b) { errs.push('door ' + d.id + ': unknown space ' + d.b); return; }
      if (!d.b && !d.exit && !d.fake) errs.push('door ' + d.id + ': only exit doors may lead nowhere');
      if (!doorOnEdge(d, a, b, doorWidth)) errs.push('door ' + d.id + ' is not on the shared edge of its spaces');
    });
    var solids = level.props.concat(level.containers);
    solids.forEach(function (p, k) {
      var s = spaceAt(level, p.x, p.z);
      var name = p.id || (p.type + '#' + k);
      if (!s) { errs.push(name + ' is outside every space'); return; }
      // 2026-11-18: a turned prop (yaw, own size mw x md) is checked by its own corners, not the box round it
      var cs = [[-1, -1], [1, -1], [-1, 1], [1, 1]].map(function (c) {
        if (typeof p.yaw !== 'number' || p.mw == null) return [p.x + c[0] * p.w / 2, p.z + c[1] * p.d / 2];
        var lx = c[0] * p.mw / 2, lz = c[1] * p.md / 2, cy = Math.cos(p.yaw), sy = Math.sin(p.yaw);
        return [p.x + lx * cy + lz * sy, p.z - lx * sy + lz * cy];
      });
      if (s.group) { // a shaped room: the box may cross from one piece to the next, but all four corners must be in the room
        cs.forEach(function (k) {
          var t = spaceAt(level, k[0], k[1]);
          if (!t || t.group !== s.group) errs.push(name + ' pokes out of ' + s.group);
        });
      } else if (cs.some(function (k) { return k[0] < s.x0 - 1e-3 || k[0] > s.x1 + 1e-3 || k[1] < s.z0 - 1e-3 || k[1] > s.z1 + 1e-3; }) ||
          (s.poly && cs.some(function (k) { return !SpaceShape.inside(s, k[0], k[1], -1e-3); })))
        errs.push(name + ' pokes out of ' + s.id);
      level.doors.forEach(function (d) {
        if (d.seam) return;
        var dx = Math.max(Math.abs(p.x - d.x) - p.w / 2, 0), dz = Math.max(Math.abs(p.z - d.z) - p.d / 2, 0);
        if (Math.sqrt(dx * dx + dz * dz) < 1.5) errs.push(name + ' blocks the approach to door ' + d.id);
      });
    });
    var st = level.playerStart;
    if (!spaceAt(level, st.x, st.z)) errs.push('player start is outside the level');
    return errs;
  }

  function reachable(level, fromId) {
    var adj = adjacency(level), seen = {}, q = [fromId];
    seen[fromId] = true;
    while (q.length) {
      var c = q.shift();
      adj[c].forEach(function (n) { if (!seen[n]) { seen[n] = true; q.push(n); } });
    }
    return seen;
  }

  // Independent loops in the door graph (edges − nodes + connected components).
  // A shaped room (pieces joined by seams) counts as one node, and its seams are not edges.
  function loopCount(level) {
    var edges = level.doors.filter(function (d) { return d.a && d.b && !d.seam; }).length;
    var groups = {}, nodes = 0, comps = 0, seen = {};
    level.spaces.forEach(function (s) { var g = s.group || s.id; if (!groups[g]) { groups[g] = 1; nodes++; } });
    level.spaces.forEach(function (s) {
      if (seen[s.id]) return;
      comps++;
      var r = reachable(level, s.id);
      for (var k in r) seen[k] = true;
    });
    return edges - nodes + comps;
  }

  // Rooms with exactly one way out (a shaped room counts once, by its group id; seams are not ways out)
  function deadEnds(level) {
    var deg = {}, order = [], by = byId(level);
    level.spaces.forEach(function (s) { var g = s.group || s.id; if (!(g in deg)) { deg[g] = 0; order.push(g); } });
    level.doors.forEach(function (d) {
      if (!d.a || !d.b || d.seam) return;
      var ga = by[d.a].group || d.a, gb = by[d.b].group || d.b;
      deg[ga]++; deg[gb]++;
    });
    return order.filter(function (g) { return deg[g] === 1; });
  }

  // 2026-11-18 (sunk floors): the height of the floor at (x, z): below 0 in a sunk room (level.sinks, map-loader.js), else 0
  function floorAt(level, x, z) {
    var k = level && level.sinks; if (!k || !k.length) return 0;
    for (var i = 0; i < k.length; i++) { var r = k[i]; if (x > r.x0 && x < r.x1 && z > r.z0 && z < r.z1 && (!r.poly || SpaceShape.inside(r, x, z, 0))) return r.y; }
    return 0;
  }
  // Where something set down at (x, z) rests: the floor there, or the top of a raised floor or stair step over it (2026-11-18)
  function standAt(level, x, z) {
    var g = floorAt(level, x, z);
    [level.platforms, level.steps, level.propFloors].forEach(function (list) { (list || []).forEach(function (b) { if (x >= b.x0 && x <= b.x1 && z >= b.z0 && z <= b.z1 && b.top > g) g = b.top; }); }); // S5: propFloors, the shuttle's bay floor and ramp (world.js)
    return g;
  }
  // 2026-11-28: the floor nearest below the height near at (x, z): the floor there, or a raised floor or stair step whose top
  // is not above near (+ 0.3 m); a walkway overhead does not count (Depot's walkways over the sunk deck). near null = standAt
  function standBelow(level, x, z, near) {
    if (near == null) return standAt(level, x, z);
    var g = floorAt(level, x, z);
    [level && level.platforms, level && level.steps, level && level.propFloors].forEach(function (list) { (list || []).forEach(function (b) {
      if (x >= b.x0 && x <= b.x1 && z >= b.z0 && z <= b.z1 && b.top > g && b.top <= near + 0.3) g = b.top; }); });
    return g;
  }
  // Floors (2026-11-17, F2): a two-floor map lays its floors side by side, level.floorShift m apart along x
  // (map-loader.js convertMap), so the floor of any point follows from its x. One-floor levels: floor 1 (or the map's floor).
  function floorOf(level, x) {
    if (!level || !level.floors || level.floors.length < 2) return (level && level.floors && level.floors[0] && level.floors[0].floor) || 1;
    return level.startFloor + Math.round(x / level.floorShift);
  }
  // x shift of a floor (0 for the start floor), and the list of floor numbers
  function floorShift(level, fl) {
    var f = level && level.floors ? level.floors.filter(function (o) { return o.floor === fl; })[0] : null;
    return f ? f.shift : 0;
  }
  // Floor of any level object: its own floor field, else the floor its x is on (spaces, doors, platforms, steps,
  // rails, wall stretches and glass panes: { fixed, at, from } with at = x when fixed is 'x')
  function floorOfObj(level, o) {
    if (o.floor) return o.floor;
    var x = typeof o.x === 'number' ? o.x : typeof o.x0 === 'number' ? o.x0 : typeof o.ax === 'number' ? o.ax : o.fixed === 'x' ? o.at : o.from;
    return floorOf(level, x);
  }
  // F3 (v1.67): the ceiling over (x, z): a shaft opens the lower room's ceiling up to the floor above (rules/shaft.js); null outside the level
  function ceilAt(level, x, z) {
    var c = typeof ShaftRules !== 'undefined' && level && level.shafts ? ShaftRules.ceilAt(level.shafts, x, z) : null;
    if (c !== null) return c;
    var sp = spaceAt(level, x, z);
    return sp ? sp.h : null;
  }
  function floorList(level) { return level && level.floors && level.floors.length ? level.floors.map(function (o) { return o.floor; }) : [1]; }

  return {
    floorAt: floorAt, standAt: standAt, standBelow: standBelow, floorOf: floorOf, floorShift: floorShift, floorList: floorList, floorOfObj: floorOfObj, ceilAt: ceilAt,
    spaceAt: spaceAt, contains: contains, validate: validate, adjacency: adjacency,
    reachable: reachable, loopCount: loopCount, deadEnds: deadEnds, byId: byId
  };
})();
