// The elevator between floors: pure logic, no graphics (brief v1.67, R616 to R633; floor-links-build-plan.md F4).
// Loaded by the game, the map loader, the test runner and BluuPrints (map-editor/mapgraph.js uses geometry for its checks).
//
// BluuPrints "Elevator": { id, floor (where it was placed), stops: [floor numbers], x0, x1, z0, z1, side: 'N' | 'E' | 'S' | 'W' }.
// The car is the rectangle, at the same spot on every floor it stops at. On each of them it is a small room of its own
// (kind 'elevator'), outside every other room, with one door on `side` into the room beside it. N is the z0 edge, S z1,
// W x0, E x1 (the same as the shaft's edges).
//
// The ride (R618: doors close, doors open; no moving car): the doors close, the ride runs, everything in the car moves to
// the same spot in the car on the other floor, the doors open there. Timings: CONFIG.floorLinks.elevator.
var ElevatorRules = (function () {
  var EPS = 1e-6;
  var OUT = { N: [0, -1], S: [0, 1], W: [-1, 0], E: [1, 0] }; // from the car out through its door

  function rectOf(o) { return { x0: Math.min(o.x0, o.x1), x1: Math.max(o.x0, o.x1), z0: Math.min(o.z0, o.z1), z1: Math.max(o.z0, o.z1) }; }
  function inRect(r, x, z, m) { m = m || 0; return x > r.x0 - m && x < r.x1 + m && z > r.z0 - m && z < r.z1 + m; }
  function overlapArea(a, b) {
    var w = Math.min(a.x1, b.x1) - Math.max(a.x0, b.x0), d = Math.min(a.z1, b.z1) - Math.max(a.z0, b.z0);
    return w > 0 && d > 0 ? w * d : 0;
  }

  // The floors it stops at, lowest first (at least the floor it was placed on)
  function stopsOf(def) {
    var s = (def.stops && def.stops.length ? def.stops : [def.floor || 1, (def.floor || 1) + 1]).map(Number);
    if (s.indexOf(def.floor || 1) < 0) s.push(def.floor || 1);
    return s.filter(function (f, i) { return s.indexOf(f) === i; }).sort(function (a, b) { return a - b; });
  }

  // The door in the car's `side` edge (middle of it): { x, z, axis, nx, nz (out of the car), along: [lo, hi] }
  function doorOf(def) {
    var r = rectOf(def), side = OUT[def.side] ? def.side : 'S', n = OUT[side], cx = (r.x0 + r.x1) / 2, cz = (r.z0 + r.z1) / 2;
    if (side === 'N' || side === 'S') return { x: cx, z: side === 'N' ? r.z0 : r.z1, axis: 'z', nx: n[0], nz: n[1], side: side, along: [r.x0, r.x1] };
    return { x: side === 'W' ? r.x0 : r.x1, z: cz, axis: 'x', nx: n[0], nz: n[1], side: side, along: [r.z0, r.z1] };
  }

  // Which side touches a room on floor f (the build tool's guess): the first of N, E, S, W with a room right outside the
  // middle of that edge, else null. inside(space, x, z) as in geometry.
  function guessSide(def, spaces, f, inside) {
    var r = rectOf(def), sides = ['S', 'N', 'E', 'W'];
    inside = inside || function (s, x, z) { return inRect(rectOf(s), x, z); };
    for (var i = 0; i < sides.length; i++) {
      var d = doorOf({ x0: r.x0, x1: r.x1, z0: r.z0, z1: r.z1, side: sides[i] }), px = d.x + d.nx * 0.3, pz = d.z + d.nz * 0.3;
      if ((spaces || []).some(function (s) { return (s.floor || 1) === f && s.kind !== 'elevator' && inside(s, px, pz); })) return sides[i];
    }
    return null;
  }

  // Check a placed elevator against the map's spaces (one floor's pieces or a whole BluuPrints map).
  // spaces: [{ id, floor, x0, x1, z0, z1, kind }]; opts: { doorW (m), inside(space, x, z) for shaped rooms, minDepth }.
  // Returns { stops: [{ floor, room (space id beside the door, or null), problems }], problems: [strings], door }.
  function geometry(def, spaces, opts) {
    opts = opts || {};
    var r = rectOf(def), d = doorOf(def), doorW = opts.doorW || 2, probs = [], out = [];
    var inside = opts.inside || function (s, x, z) { return inRect(rectOf(s), x, z); };
    var wide = d.along[1] - d.along[0], deep = d.axis === 'z' ? r.z1 - r.z0 : r.x1 - r.x0;
    if (wide < doorW + 0.2 - EPS) probs.push('is ' + round(wide) + ' m wide on its door side: it needs ' + round(doorW + 0.2) + ' m for the door');
    if (deep < (opts.minDepth || 1.6) - EPS) probs.push('is ' + round(deep) + ' m deep: it needs ' + (opts.minDepth || 1.6) + ' m');
    var stops = stopsOf(def);
    if (stops.length < 2) probs.push('stops at one floor only: pick at least two');
    stops.forEach(function (f) {
      var sp = [], room = null, here = (spaces || []).filter(function (s) { return (s.floor || 1) === f && s.kind !== 'elevator'; });
      here.forEach(function (s) { if (overlapArea(rectOf(s), r) > 0.01 && overlapsShape(s, r, inside)) sp.push('overlaps ' + (s.label || s.id) + ' on Floor ' + f + ': the car must stand outside every room'); });
      var px = d.x + d.nx * 0.3, pz = d.z + d.nz * 0.3;
      var hit = here.filter(function (s) { return inside(s, px, pz); })[0];
      if (!hit) sp.push('has no room beside its door on Floor ' + f + ' (side ' + d.side + ')');
      else {
        // The door's whole width must open into that room
        var lo = (d.axis === 'z' ? d.x : d.z) - doorW / 2 + 0.05, hi = (d.axis === 'z' ? d.x : d.z) + doorW / 2 - 0.05;
        var ok = [lo, hi].every(function (a) { return inside(hit, d.axis === 'z' ? a : px, d.axis === 'z' ? pz : a); });
        if (!ok) sp.push('door on Floor ' + f + ' only partly opens into ' + (hit.label || hit.id));
        room = hit.id;
      }
      out.push({ floor: f, room: room, problems: sp });
    });
    return { stops: out, problems: probs, door: d };
  }
  function overlapsShape(s, r, inside) { // a shaped room's bounding box can cover the car while the room itself doesn't
    var n = 4, hits = 0;
    for (var i = 0; i < n; i++) for (var j = 0; j < n; j++) {
      var x = r.x0 + (r.x1 - r.x0) * (i + 0.5) / n, z = r.z0 + (r.z1 - r.z0) * (j + 0.5) / n;
      if (inside(s, x, z)) hits++;
    }
    return hits > 0;
  }
  function round(v) { return Math.round(v * 100) / 100; }

  // Where things go, in the coordinates of one stop (rect: the car there; door: its door there). wallT: wall thickness.
  // call: the call button on the room's wall beside the door, facing into the room; panel: the floor panel on the car's
  // side wall next to the door, facing into the car; sign: the floor indicator over the call button, facing the room.
  function fittings(rect, door, C, wallT) {
    var t = (wallT || 0.2) + 0.02, half = (C.doorW || 2) / 2, n = [door.nx, door.nz]; // each room's wall is built inside its own edge, wallT thick
    var lat = door.axis === 'z' ? [1, 0] : [0, 1], off = half + C.callOffset;
    var call = { x: door.x + lat[0] * off + n[0] * t, z: door.z + lat[1] * off + n[1] * t, y: C.buttonY, nx: n[0], nz: n[1] };
    // Panel: on the side wall at the +lat end of the car, set in from the door wall
    var inX = -n[0], inZ = -n[1], side = door.axis === 'z' ? { x: rect.x1 - t, z: door.z + inZ * C.panelIn, nx: -1, nz: 0 } : { x: door.x + inX * C.panelIn, z: rect.z1 - t, nx: 0, nz: -1 };
    var panel = { x: side.x, z: side.z, y: C.buttonY, nx: side.nx, nz: side.nz };
    var sign = { x: call.x, z: call.z, y: C.buttonY + 0.42, nx: n[0], nz: n[1] }; // over the call button (the room sign is over the door)
    return { call: call, panel: panel, sign: sign };
  }

  // ---- The car (one per elevator) ----
  // phase: 'idle' (stopped at `at`), 'closing' (doors at `at` closing before a ride to `to`), 'riding' (doors shut, t s
  // into the ride), 'opening' (arrived at `at`, doors opening). want: a floor asked for while busy, served next.
  function create(stops, at) {
    return { stops: stops.slice(), at: stops.indexOf(at) >= 0 ? at : stops[0], phase: 'idle', t: 0, to: null, from: null, want: null, unlocked: false, rides: 0 };
  }
  // The next stop after f (round the list): with two stops, the other floor
  function nextStop(st, f) { var i = st.stops.indexOf(f); return st.stops[(i + 1) % st.stops.length]; }

  // Ask for the car at floor f (a call button) or send it there (the panel). ok(floor): is the elevator powered at that
  // floor. R624 (decisions 2026-11-17): the button's floor (from; default f) and the floor the car stands at must have power;
  // the floor it goes to need not (you can ride into a dark floor; its doors still open, R632). Returns
  //   'locked' (needs the Level 1 key first, R109), 'dead' (no power), 'open' (it is here: open the doors),
  //   'coming' (it leaves for f now, or is already on its way), 'queued' (busy: it goes there next), 'bad' (not a stop)
  function request(st, f, ok, from) {
    if (st.stops.indexOf(f) < 0) return 'bad';
    if (!st.unlocked) return 'locked';
    if (from == null) from = f;
    if (st.phase === 'riding' || st.phase === 'closing') {
      if (st.to === f) return 'coming';
      if (ok && !ok(from)) return 'dead';
      st.want = f; return 'queued';
    }
    if (ok && (!ok(from) || !ok(st.at))) return 'dead';
    if (st.at === f) { if (st.phase === 'idle') st.want = null; return 'open'; }
    if (st.phase === 'opening') { st.want = f; return 'queued'; }
    st.phase = 'closing'; st.to = f; st.from = st.at; st.t = 0; st.want = null;
    return 'coming';
  }

  // Advance dt s. doors(floor): the car's door state at that floor ('open', 'closed', 'opening', 'closing').
  // ok(floor): powered there. C: CONFIG.floorLinks.elevator.
  // Returns events, in order: { e: 'close', floor } (keep the doors closing), { e: 'depart', from, to }, { e: 'ride', t },
  // { e: 'arrive', from, to } (move everything in the car now), { e: 'open', floor } (keep the doors opening), { e: 'opened', floor }.
  // R632: once the ride has started it always finishes and the doors open, power or not.
  function step(st, dt, doors, ok, C) {
    var ev = [];
    if (st.phase === 'closing') {
      if (doors(st.at) === 'closed') { st.phase = 'riding'; st.t = 0; ev.push({ e: 'depart', from: st.at, to: st.to }); }
      else ev.push({ e: 'close', floor: st.at });
    } else if (st.phase === 'riding') {
      st.t += dt; ev.push({ e: 'ride', t: st.t });
      if (st.t >= C.rideTime) {
        var from = st.at; st.at = st.to; st.to = null; st.phase = 'opening'; st.t = 0; st.rides++;
        ev.push({ e: 'arrive', from: from, to: st.at });
        ev.push({ e: 'open', floor: st.at, force: true });
      }
    } else if (st.phase === 'opening') {
      if (doors(st.at) === 'open') { st.phase = 'idle'; st.t = 0; ev.push({ e: 'opened', floor: st.at }); }
      else ev.push({ e: 'open', floor: st.at, force: true });
    } else { // idle
      st.t += dt;
      if (st.want != null && st.want === st.at) { st.want = null; ev.push({ e: 'open', floor: st.at }); }
      else if (st.want != null && st.t >= C.dwell) { var w = st.want; st.want = null; request(st, w, ok, st.at); } // a queued call: the car's own floor must have power
    }
    return ev;
  }

  // How long until the car can be at floor f (s), for routes and the call prompt: 0 when it is there and idle
  function eta(st, f, C) {
    var door = C.doorTime, ride = C.rideTime;
    if (st.phase === 'idle') return st.at === f ? 0 : door + ride + door;
    if (st.phase === 'closing') return st.to === f ? door + ride + door : 3 * door + 2 * ride + door;
    if (st.phase === 'riding') return st.to === f ? Math.max(0, ride - st.t) + door : Math.max(0, ride - st.t) + 3 * door + ride;
    return st.at === f ? door : 3 * door + ride;
  }

  return { OUT: OUT, rectOf: rectOf, inRect: inRect, stopsOf: stopsOf, doorOf: doorOf, guessSide: guessSide, geometry: geometry, fittings: fittings,
    create: create, nextStop: nextStop, request: request, step: step, eta: eta };
})();
