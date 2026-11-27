// Room culling C1 (2026-11-19, room-culling-build-plan.md, R793): which rooms can be seen from the camera this frame.
// Pure logic, no Three.js. The walk starts in the room the camera is in and goes through every opening it can see through
// (open or moving doors, seams and open doorways, edge glass, the windows of a shut door, shaft holes), narrowing the part
// of the screen it looks through at each step. Rooms it never reaches cannot be seen: C2 skips drawing them.
//
//   Visibility.build(level, cfg) -> graph (once per level): the openings of every room.
//   Visibility.walk(graph, cam, opts) -> { all, start, pieces, rooms, margin, steps }
//     cam: Visibility.camera(...) or { x, y, z, right, up, fwd (unit vectors {x, y, z}), tanX, tanY (tan of half the
//          field of view across and up), near }. In the game, right / up / fwd come from camera.matrixWorld (lean rolls it).
//     opts.start: the space id to start in (else the space under the camera; none: { all: true }, draw everything).
//     opts.door(def): how a door looks now: true (open, or its panels moving: it counts as open, so a room never pops in
//          late), false (shut), or an array of window rectangles of the shut door in door coordinates
//          ({ x0, x1, y0, y1 }: x across the doorway, y up; Doors keeps them as d.windows). No opts.door: every door is shut.
//     pieces: { spaceId: { x0, y0, x1, y1 } } every piece reached, with the part of the screen (-1..1) it is seen through.
//     rooms: { roomId: true } the same by room (a piece's splitOf, else its id), which is how furniture batches are keyed.
//     margin: { roomId: true } rooms one open opening past a reached room and not reached themselves (CONFIG.look.cull.margin).
//     shift: { spaceId: { x, y } } for pieces on another floor: add this to the camera to look at them in their own coordinates.
//
// What counts as an opening (level data from map-loader.js):
//   level.doors: real doors (state from opts.door), seams and open doorways (seam: true, always open), elevator car doors
//                (a door like the others). Exit doors lead nowhere and are skipped.
//   level.windows with edge, a and b: a glass stretch on the wall between two rooms (half walls: from the sill up).
//   level.shafts: the lower room's ceiling hole and the upper room's floor hole, the walk crosses to the other floor's
//                coordinates (floors lie side by side, dx apart along x, H apart in height). Elevator links are not openings:
//                the car is shut between floors.
// Free-standing walls inside a room and furniture never hide anything here (that only costs, never misses).
var Visibility = (function () {
  var EPS = 1e-9;

  function dot(a, b) { return a.x * b.x + a.y * b.y + a.z * b.z; }

  // A camera from yaw and pitch (the game's convention: yaw 0 looks along -z, pitch > 0 looks up), for tests and tools.
  function camera(x, y, z, yaw, pitch, fovDeg, aspect, near) {
    var cy = Math.cos(yaw), sy = Math.sin(yaw), cp = Math.cos(pitch || 0), sp = Math.sin(pitch || 0), t = Math.tan((fovDeg || 75) * Math.PI / 360);
    return { x: x, y: y, z: z, fwd: { x: -sy * cp, y: sp, z: -cy * cp }, right: { x: cy, y: 0, z: -sy }, up: { x: sy * sp, y: cp, z: cy * sp },
      tanX: t * (aspect || 16 / 10), tanY: t, near: near || 0.05 };
  }

  // ---- The openings ----
  function vquad(fixed, at, lo, hi, y0, y1) { // a vertical rectangle on the line x = at (fixed 'x') or z = at (fixed 'z')
    return fixed === 'x'
      ? [{ x: at, y: y0, z: lo }, { x: at, y: y0, z: hi }, { x: at, y: y1, z: hi }, { x: at, y: y1, z: lo }]
      : [{ x: lo, y: y0, z: at }, { x: hi, y: y0, z: at }, { x: hi, y: y1, z: at }, { x: lo, y: y1, z: at }];
  }
  function hquad(r, y) { return [{ x: r.x0, y: y, z: r.z0 }, { x: r.x1, y: y, z: r.z0 }, { x: r.x1, y: y, z: r.z1 }, { x: r.x0, y: y, z: r.z1 }]; }

  function build(level, cfg) {
    cfg = cfg || {};
    var doorW = cfg.doorW || 2, doorH = cfg.doorH || 2.6, by = {}, rooms = {}, portals = [];
    level.spaces.forEach(function (s) { by[s.id] = s; rooms[s.id] = []; });
    function floorY(s) { return s && s.sink ? -s.sink : 0; }
    function add(p) {
      if (!by[p.a] || !by[p.b]) return;
      portals.push(p); rooms[p.a].push(p); rooms[p.b].push(p);
    }
    (level.doors || []).forEach(function (d) {
      if (!d.a || !d.b) return; // an exit: the outside is never drawn
      var A = by[d.a], B = by[d.b]; if (!A || !B) return;
      var w = d.w || doorW, h = d.h || (d.seam ? Math.min(A.h, B.h) : doorH), c = d.axis === 'x' ? d.z : d.x, at = d.axis === 'x' ? d.x : d.z;
      var y0 = Math.min(floorY(A), floorY(B)), sill = Math.max(floorY(A), floorY(B)), base = d.base || 0;
      var p = { id: d.id, kind: d.seam ? 'seam' : 'door', def: d, a: d.a, b: d.b, fixed: d.axis, at: at, lo: c - w / 2, hi: c + w / 2, y0: y0, y1: h,
        quad: vquad(d.axis, at, c - w / 2, c + w / 2, y0, h) };
      // a door between two sunk rooms: its panels stand at its base (doors.js: 0) over a doorway floor that is lower, so a shut
      // door leaves a slot under it (2026-11-19: Life Support / Water Treatment on Ring Station)
      if (!d.seam && sill < base - 1e-3) p.slot = vquad(d.axis, at, c - w / 2, c + w / 2, sill, base);
      add(p);
    });
    (level.windows || []).forEach(function (wn) {
      if (!wn.edge || !wn.a || !wn.b || wn.a === wn.b) return;
      add({ id: wn.id, kind: 'glass', a: wn.a, b: wn.b, fixed: wn.fixed, at: wn.at, lo: wn.from, hi: wn.to, y0: wn.y0, y1: wn.y1,
        quad: vquad(wn.fixed, wn.at, wn.from, wn.to, wn.y0, wn.y1) });
    });
    (level.shafts || []).forEach(function (sh) {
      var up = { x0: sh.lo.x0 + sh.dx, x1: sh.lo.x1 + sh.dx, z0: sh.lo.z0, z1: sh.lo.z1 };
      // from below: the ceiling hole, then the hole in the upper floor (lower coordinates); from above: the floor hole, then
      // the lower room's ceiling (upper coordinates). Crossing shifts the camera to the other floor's coordinates.
      add({ id: 'shaft-' + sh.id, kind: 'shaft', a: sh.lowerSpace, b: sh.upperSpace, sh: sh, upRect: up,
        up: [hquad(sh.lo, sh.roomH), hquad(sh.lo, sh.H)], down: [hquad(up, 0), hquad(up, sh.roomH - sh.H)],
        shiftUp: { x: sh.dx, y: -sh.H }, shiftDown: { x: -sh.dx, y: sh.H } });
    });
    return { level: level, by: by, rooms: rooms, portals: portals, cfg: cfg };
  }

  // ---- Projection ----
  // The part of the screen a quad covers: { x0, y0, x1, y1 } in -1..1, or null when it is behind the camera.
  // The quad is cut at the near plane first, so a quad partly behind the camera still counts for the part in front.
  var tmp = [];
  function project(q, cam, off, out) {
    var ex = cam.x + off.x, ey = cam.y + off.y, ez = cam.z, n = cam.near, pts = tmp; pts.length = 0;
    for (var i = 0; i < q.length; i++) {
      var dx = q[i].x - ex, dy = q[i].y - ey, dz = q[i].z - ez;
      pts.push(dx * cam.right.x + dy * cam.right.y + dz * cam.right.z, dx * cam.up.x + dy * cam.up.y + dz * cam.up.z, dx * cam.fwd.x + dy * cam.fwd.y + dz * cam.fwd.z);
    }
    var x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity, m = q.length, any = false;
    function take(px, py, pz) {
      var u = px / (pz * cam.tanX), v = py / (pz * cam.tanY);
      if (u < x0) x0 = u; if (u > x1) x1 = u; if (v < y0) y0 = v; if (v > y1) y1 = v; any = true;
    }
    for (var k = 0; k < m; k++) { // Sutherland-Hodgman against z >= near, one plane: keep the points in front and the cuts
      var j = (k + 1) % m, az = pts[k * 3 + 2], bz = pts[j * 3 + 2];
      if (az >= n) take(pts[k * 3], pts[k * 3 + 1], az);
      if ((az >= n) !== (bz >= n)) {
        var t = (n - az) / (bz - az);
        take(pts[k * 3] + (pts[j * 3] - pts[k * 3]) * t, pts[k * 3 + 1] + (pts[j * 3 + 1] - pts[k * 3 + 1]) * t, n);
      }
    }
    if (!any) return null;
    out.x0 = x0; out.y0 = y0; out.x1 = x1; out.y1 = y1;
    return out;
  }
  // Distance from the camera to the nearest point of a quad (an axis-aligned rectangle: its bounding box)
  function quadDist(q, cam, off) {
    var ex = cam.x + off.x, ey = cam.y + off.y, ez = cam.z, a = q[0], c = q[2];
    var dx = Math.max(Math.min(a.x, c.x) - ex, 0, ex - Math.max(a.x, c.x));
    var dy = Math.max(Math.min(a.y, c.y) - ey, 0, ey - Math.max(a.y, c.y));
    var dz = Math.max(Math.min(a.z, c.z) - ez, 0, ez - Math.max(a.z, c.z));
    return Math.sqrt(dx * dx + dy * dy + dz * dz);
  }
  function grow(r, s) { if (!r) return { x0: s.x0, y0: s.y0, x1: s.x1, y1: s.y1 }; if (s.x0 < r.x0) r.x0 = s.x0; if (s.y0 < r.y0) r.y0 = s.y0; if (s.x1 > r.x1) r.x1 = s.x1; if (s.y1 > r.y1) r.y1 = s.y1; return r; }
  function inside(r, s) { return r && s.x0 >= r.x0 - 1e-7 && s.y0 >= r.y0 - 1e-7 && s.x1 <= r.x1 + 1e-7 && s.y1 <= r.y1 + 1e-7; }

  // The quads of a door: the whole doorway when open, its windows when shut (door coordinates: axis 'x' turns the door a
  // quarter turn, so its x runs along -z, as Doors.shotBoxes), none when shut without windows
  function doorQuads(p, state) {
    if (state === true) return [p.quad];
    var out = p.slot ? [p.slot] : [];
    if (!state || !state.length) return out.length ? out : null;
    var d = p.def, c = d.axis === 'x' ? d.z : d.x, base = d.base || 0;
    return out.concat(state.map(function (w) { // window y is measured from the door's base
      var lo = d.axis === 'x' ? c - w.x1 : c + w.x0, hi = d.axis === 'x' ? c - w.x0 : c + w.x1;
      return vquad(p.fixed, p.at, lo, hi, base + w.y0, base + w.y1);
    }));
  }

  // ---- The walk ----
  function walk(graph, cam, opts) {
    opts = opts || {};
    var cfg = graph.cfg, level = graph.level, near = cfg.nearPortal == null ? 0.6 : cfg.nearPortal, maxSteps = cfg.maxSteps || 5000;
    var start = opts.start || null;
    if (!start) { var sp = LevelGraph.spaceAt(level, cam.x, cam.z); start = sp && sp.id; }
    if (!start || !graph.rooms[start]) return { all: true, start: null, pieces: null, rooms: null, margin: {}, shift: {}, steps: 0 };
    var doorState = opts.door || function () { return false; }, states = {};
    function stateOf(p) { if (!(p.id in states)) states[p.id] = doorState(p.def); return states[p.id]; }

    var full = { x0: -1, y0: -1, x1: 1, y1: 1 }, pieces = {}, shift = {}, queue = [], steps = 0, s = { x0: 0, y0: 0, x1: 0, y1: 0 }, cut = { x0: 0, y0: 0, x1: 0, y1: 0 };
    var zero = { x: 0, y: 0 };
    pieces[start] = grow(null, full); shift[start] = zero; queue.push(start);
    while (queue.length && steps < maxSteps) {
      var id = queue.shift(), rect = pieces[id], off = shift[id], list = graph.rooms[id];
      for (var i = 0; i < list.length; i++) {
        var p = list[i], other = p.a === id ? p.b : p.a, quads, nOff = off;
        steps++;
        if (p.kind === 'door') { quads = doorQuads(p, stateOf(p)); if (!quads) continue; }
        else if (p.kind === 'shaft') {
          var goUp = p.a === id; quads = null;
          var qs = goUp ? p.up : p.down, sf = goUp ? p.shiftUp : p.shiftDown;
          nOff = { x: off.x + sf.x, y: off.y + sf.y };
          // C2 (2026-11-19): in the shaft itself (climbing between the floors, the camera over the lower ceiling or under the
          // upper floor, inside the hole's column) the hole behind the camera never projects: the other floor is reached
          // through the whole screen part (Ring Station: up to 36,000 pixels were missing at the top of the tube)
          var hr = goUp ? p.sh.lo : p.upRect, ccx = cam.x + off.x, ccy = cam.y + off.y, IN = 0.25;
          if (ccx > hr.x0 - IN && ccx < hr.x1 + IN && cam.z > hr.z0 - IN && cam.z < hr.z1 + IN && (goUp ? ccy > p.sh.roomH - IN : ccy < IN)) {
            reach(other, rect, nOff);
            continue;
          }
          // both holes in line: the screen part is where they overlap
          var r0 =quadDist(qs[0], cam, off) < near ? rect : project(qs[0], cam, off, { x0: 0, y0: 0, x1: 0, y1: 0 });
          // C4 (2026-11-19): from above, the floor hole alone: past it you see down the tube itself (its walls and ledges stand
          // in the lower room) without looking through the lower ceiling's hole (floor-link test: up to 8,570 pixels missing
          // looking level across the hall). From below the tube is the lower room's own, so both holes still have to line up.
          var r1 = r0 && (!goUp && cfg.tube !== false ? r0 : quadDist(qs[1], cam, off) < near ? rect : project(qs[1], cam, off, { x0: 0, y0: 0, x1: 0, y1: 0 }));
          if (!r1) continue;
          s.x0 = Math.max(r0.x0, r1.x0, rect.x0); s.y0 = Math.max(r0.y0, r1.y0, rect.y0); s.x1 = Math.min(r0.x1, r1.x1, rect.x1); s.y1 = Math.min(r0.y1, r1.y1, rect.y1);
          if (s.x1 <= s.x0 || s.y1 <= s.y0) continue;
          reach(other, s, nOff);
          continue;
        } else quads = [p.quad];
        var got = null;
        for (var k = 0; k < quads.length; k++) {
          var r = quadDist(quads[k], cam, off) < near ? rect : project(quads[k], cam, off, cut);
          if (!r) continue;
          var x0 = Math.max(r.x0, rect.x0), y0 = Math.max(r.y0, rect.y0), x1 = Math.min(r.x1, rect.x1), y1 = Math.min(r.y1, rect.y1);
          if (x1 <= x0 || y1 <= y0) continue;
          got = grow(got, { x0: x0, y0: y0, x1: x1, y1: y1 });
        }
        if (got) reach(other, got, nOff);
      }
    }
    function reach(other, r, o) {
      var had = pieces[other];
      if (inside(had, r)) return;
      pieces[other] = grow(had, r);
      if (!shift[other]) shift[other] = o;
      if (queue.indexOf(other) < 0) queue.push(other);
    }

    var by = graph.by, rooms = {}, margin = {};
    function roomOf(pid) { var q = by[pid]; return q.splitOf || q.id; }
    Object.keys(pieces).forEach(function (pid) { rooms[roomOf(pid)] = true; });
    if (cfg.margin) Object.keys(pieces).forEach(function (pid) { // one room past each reached one, through an open way
      graph.rooms[pid].forEach(function (p) {
        if (p.kind === 'glass' || p.kind === 'shaft') return;
        if (p.kind === 'door' && stateOf(p) !== true) return;
        var o = roomOf(p.a === pid ? p.b : p.a); if (!rooms[o]) margin[o] = true;
      });
    });
    var outShift = {}; Object.keys(shift).forEach(function (pid) { if (shift[pid] !== zero && (shift[pid].x || shift[pid].y)) outShift[pid] = shift[pid]; });
    return { all: steps >= maxSteps, start: start, pieces: pieces, rooms: rooms, margin: margin, shift: outShift, steps: steps };
  }

  return { camera: camera, build: build, walk: walk, project: project };
})();
