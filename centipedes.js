// Centipedes in the game (milestone C3, 2026-11-17). Design: brief v1.29 section 4 (R487 to R522); plan
// ../centipede-build-plan.md. Brain: rules/centipede.js (CentipedeRules). Model: models/centipede-model.js. Motion:
// anim/centipede-anim.js. Numbers: CONFIG.centipedes (C) and CONFIG.centipedes.game (G).
//
// How it moves: the head goes over ceilings (down the wall and under the lintel through open doorways) and every few
// centimetres leaves a frame { p, f, u } in a trail; the body is laid on that trail (CentipedeAnim.place), so it
// follows its head. While steering the head sways in an S (R515). Scripted moves (coiling, climbing a wall, diving into
// the ceiling, coming out of it) are CentipedeAnim paths the head copies into the trail.
// Modes (how the body is drawn; the brain state is c.s.state):
//   emerge   coming out of the ceiling (new or back from a burrow), until the tail is out
//   surface  on ceilings and walls, steered by the brain
//   coil     curling above the target along a spiral (R517)
//   fall     dropping level, corkscrewing right side up, centred on the target (R522)
//   floor    on the floor: coiled round the player, rearing and striking (R518), or on a dead Astropod
//   climb    scripted: floor -> nearest wall -> ceiling (after a kill, or fleeing fire, R521)
//   dive     scripted: into the ceiling (burrowing away, R495)
//   away     gone (burrowed); comes back with 'return'
//   dead     on the floor (a kill on a ceiling falls first)
var Centipedes = (function () {
  var V3 = THREE.Vector3;
  var scene = null, list = [], nextId = 1, mats = null, spawnT = 60, spots = null, env = null, debugOn = false;
  var DS = 0.02;                           // m between trail frames
  var stillT = 0, lastPX = null, lastPZ = null;
  var dust = null, heard = { centSkitter: 0, centChitter: 0, centBite: 0, centDie: 0, centHit: 0, centDig: 0 }; // C4: falling dust; cues played (for checks)
  function C() { return CONFIG.centipedes; }
  function G() { return CONFIG.centipedes.game; }
  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
  function sm(k) { k = clamp(k, 0, 1); return k * k * (3 - 2 * k); }

  function init(sc) { scene = sc; }

  // 2026-11-24 performance: one Centipede built as make() builds it, in the scene for the run start's warm-up only (game.js
  // creatureProbes): its shaders (every light and shadow variant) and textures are ready before the first one shows or is lit.
  // Built once and kept, so its shaders stay. CONFIG.look.warmCreatures.
  var probe = null;
  function warmProbes(on, at) {
    if (!on) { if (probe && probe.parent) probe.parent.remove(probe); return 0; }
    if (!scene) return 0;
    if (!probe) { if (!mats) mats = CentipedeModel.mats(); probe = CentipedeModel.make(C().model.look, { size: C().model.size, mats: mats }); probe.userData.warmProbe = true; }
    probe.visible = true; probe.position.set(at ? at.x : 0, at ? at.y || 0 : 0, at ? at.z : 0); scene.add(probe);
    return 1;
  }
  function reset() { clear(); spots = null; spawnT = CentipedeRules.nextCheck(C()); stillT = 0; lastPX = null; }
  function clear() { list.forEach(function (c) { if (c.model.parent) c.model.parent.remove(c.model); }); list = []; if (dust) { dust.g = []; dust.mesh.count = 0; } }

  // ---- The level ----
  function spaceAt(x, z) { return LevelGraph.spaceAt(LEVEL, x, z); }
  function spaceById(id) { for (var i = 0; i < LEVEL.spaces.length; i++) if (LEVEL.spaces[i].id === id) return LEVEL.spaces[i]; return null; }
  function zoneOf(sp) { return sp ? (sp.group || sp.splitOf || sp.id) : null; }
  function doorW(d) { return d.w || CONFIG.doors.width; }
  function doorTop(d) {
    var a = spaceById(d.a), b = spaceById(d.b), h = Math.min(a ? a.h : 99, b ? b.h : 99);
    return d.seam ? h : Math.min(d.h || CONFIG.doors.height, h);
  }
  // The doorway near (x, z): { d, t (m from the door's plane), lat (m along it), side (+1/-1 along its axis) } or null
  function nearDoor(x, z, reach, latPad) {
    var best = null;
    for (var i = 0; i < LEVEL.doors.length; i++) {
      var d = LEVEL.doors[i]; if (!d.a || !d.b) continue;
      var along = d.axis === 'x' ? x - d.x : z - d.z, lat = d.axis === 'x' ? z - d.z : x - d.x, t = Math.abs(along);
      if (t > reach || Math.abs(lat) > doorW(d) / 2 + (latPad || 0)) continue;
      if (!best || t < best.t) best = { d: d, t: t, lat: lat, side: along >= 0 ? 1 : -1 };
    }
    return best;
  }
  // Height of the surface it hangs from at (x, z): the ceiling, dipping to the top of a doorway (down the wall above it)
  function surfY(x, z, fallback) {
    var sp = spaceAt(x, z), h = sp ? sp.h : fallback, nd = nearDoor(x, z, 0.6, 0.2);
    if (nd) { var top = doorTop(nd.d); if (h == null) h = top; return top + (Math.max(top, h) - top) * sm((nd.t - 0.12) / 0.4); }
    return h == null ? 3 : h;
  }
  // Keep the head off the walls (not while it is in a doorway)
  function clampIn(c, x, z) {
    var sp = spaceAt(x, z) || spaceById(c.space);
    if (!sp) return { x: x, z: z };
    c.space = sp.id;
    var nd = nearDoor(x, z, 1.0, -0.1);
    if (nd) return { x: x, z: z };
    var m = G().wallMargin;
    return SpaceShape.clamp(sp, x, z, m); // 2026-11-18: a slanted piece's outline too
  }
  // Candidate spots on the ceilings of Centipede zone spaces (R499)
  function zoneSpots() {
    if (spots) return spots;
    spots = [];
    var st = G().spotStep, m = 1.0;
    LEVEL.spaces.forEach(function (sp) {
      if (!sp.centipede) return;
      for (var x = sp.x0 + m; x <= sp.x1 - m + 1e-6; x += st)
        for (var z = sp.z0 + m; z <= sp.z1 - m + 1e-6; z += st)
          if (SpaceShape.inside(sp, x, z, m) && !nearDoor(x, z, 1.5, 0.5)) spots.push({ x: x, z: z, zone: zoneOf(sp), space: sp.id, h: sp.h });
    });
    return spots;
  }

  // ---- The trail and the body ----
  function frame(p, f, u, s) { return { p: p.clone(), f: f.clone(), u: u.clone(), s: s }; }
  function headFrame(c) { return c.trail[c.trail.length - 1]; }
  function sHead(c) { return headFrame(c).s; }
  // Sampler over the trail (CentipedeAnim.place reads .at(s, out)); beyond the tail it carries on straight
  function trailAt(tr, s, out) {
    var n = tr.length, a, b;
    if (s <= tr[0].s) { a = tr[0]; out.p.copy(a.p).addScaledVector(a.f, s - a.s); out.f.copy(a.f); out.u.copy(a.u); return out; }
    if (s >= tr[n - 1].s) { b = tr[n - 1]; out.p.copy(b.p).addScaledVector(b.f, s - b.s); out.f.copy(b.f); out.u.copy(b.u); return out; }
    var lo = 0, hi = n - 1;
    while (hi - lo > 1) { var mid = (lo + hi) >> 1; if (tr[mid].s <= s) lo = mid; else hi = mid; }
    a = tr[lo]; b = tr[hi];
    var k = (s - a.s) / Math.max(1e-6, b.s - a.s);
    out.p.copy(a.p).lerp(b.p, k); out.f.copy(a.f).lerp(b.f, k).normalize(); out.u.copy(a.u).lerp(b.u, k);
    out.u.addScaledVector(out.f, -out.u.dot(out.f)).normalize();
    return out;
  }
  function samplerOf(tr) { return { at: function (s, out) { return trailAt(tr, s, out); } }; }
  var tmpU = new V3(), tmpD = new V3(), DOWN = new V3(0, -1, 0);
  // Move the head to p: add trail frames every DS metres. U = the way its back should face (u is made square to f).
  function pushTo(c, p, U) {
    var last = headFrame(c);
    tmpD.subVectors(p, last.p);
    var d = tmpD.length();
    if (d < DS) return 0;
    var f = tmpD.multiplyScalar(1 / d).clone();
    tmpU.copy(U).addScaledVector(f, -U.dot(f));
    if (tmpU.lengthSq() < 1e-6) tmpU.copy(last.u);
    c.trail.push(frame(p, f, tmpU.normalize(), last.s + d));
    c.walked += d;
    var keep = sHead(c) - c.L - 1.5, cut = 0;
    while (cut < c.trail.length - 2 && c.trail[cut + 1].s < keep) cut++;
    if (cut > 60) c.trail.splice(0, cut);
    return d;
  }
  // Follow a scripted path (CentipedeAnim sampler) up to arc length s: the head copies its frames into the trail
  function scriptTo(c, s) {
    s = Math.min(s, c.script.len);
    var out = { p: new V3(), f: new V3(), u: new V3() };
    while (c.scriptS < s) {
      c.scriptS = Math.min(s, c.scriptS + DS);
      c.script.at(c.scriptS, out);
      var last = headFrame(c), d = out.p.distanceTo(last.p);
      if (d < 1e-5) continue;
      c.trail.push(frame(out.p, out.f, out.u, last.s + d)); c.walked += d;
    }
    var keep = sHead(c) - c.L - 1.5, cut = 0;
    while (cut < c.trail.length - 2 && c.trail[cut + 1].s < keep) cut++;
    if (cut > 60) c.trail.splice(0, cut);
    return c.scriptS >= c.script.len - 1e-6;
  }
  function pathFromHead(c) { var h = headFrame(c); return CentipedeAnim.path(h.p, h.f, h.u); }

  // ---- Making one ----
  // A new one (or one coming back) comes out of the ceiling at spot, head first, heading toward the room's middle
  function layEmerge(c, spot) {
    var sp = spaceById(spot.space) || spaceAt(spot.x, spot.z), h = sp ? sp.h : spot.h || 3;
    var cx = sp ? SpaceShape.centre(sp).x : spot.x, cz = sp ? SpaceShape.centre(sp).z : spot.z;
    var dx = cx - spot.x, dz = cz - spot.z, dl = Math.hypot(dx, dz);
    if (dl < 0.5) { var a = Math.random() * Math.PI * 2; dx = Math.sin(a); dz = Math.cos(a); dl = 1; }
    dx /= dl; dz /= dl;
    var up = c.L + 1, n = Math.ceil(up / 0.1), f = new V3(0, -1, 0), u = new V3(-dx, 0, -dz);
    c.trail = [];
    for (var i = 0; i <= n; i++) c.trail.push(frame(new V3(spot.x, h + up - i * up / n, spot.z), f, u, i * up / n));
    c.bx = spot.x; c.bz = spot.z; c.hb = Math.atan2(dx, dz); c.swayA = 0; c.space = sp ? sp.id : null; c.zone = spot.zone || zoneOf(sp);
    c.mode = 'emerge'; c.emergeLeft = c.L + 0.3; c.goal = null; c.route = null; c.routeT = 0; c.script = null;
    c.model.visible = true;
    cue(c, 'centDig', G().sound.digRange, 1, { x: spot.x, z: spot.z }, ['emerge', c.emergeLeft / G().speed.emerge]); // R525
  }
  function make(spot) {
    if (!mats) mats = CentipedeModel.mats();
    var model = CentipedeModel.make(C().model.look, { size: C().model.size, mats: mats });
    model.userData.hostile = true; scene.add(model); // 2026-11-21: Apex Sight outline
    var U = model.userData;
    var c = { id: 'c' + (nextId++), s: CentipedeRules.create(C()), model: model, L: U.length, K: U.scale, yc: U.yc,
      trail: [], walked: 0, still: 1, rear: 0, t: Math.random() * 10, hurt: false, burnHit: false, sight: null, sightT: 0,
      fallT: 0, floorT: 0, deadT: 0, prey: null, spheres: [] };
    layEmerge(c, spot);
    list.push(c);
    pose(c, 0);
    return c;
  }

  // ---- Steering on ceilings ----
  // Goal { x, z } in plan; v m/s. Through doors on a route (open doors only); returns true when there.
  function steer(c, dt, v, goal) {
    var Gc = G(), here = spaceAt(c.bx, c.bz) || spaceById(c.space), there = spaceAt(goal.x, goal.z) || (goal.space && spaceById(goal.space));
    if (!here || !there) return false;
    c.routeT -= dt;
    if (!c.route || c.routeT <= 0 || c.routeTo !== there.id || c.routeFrom !== here.id) {
      c.route = NavRules.route(LEVEL, here.id, there.id, env.passable); c.routeT = 0.5; c.routeTo = there.id; c.routeFrom = here.id;
    }
    if (c.route === null) return false;
    var wx = goal.x, wz = goal.z, door = c.route[0] || null, last = !door;
    if (door) {
      var other = door.a === here.id ? door.b : door.a;
      var along = door.axis === 'x' ? c.bx - door.x : c.bz - door.z, lat = door.axis === 'x' ? c.bz - door.z : c.bx - door.x;
      var through = Math.abs(along) < 1.1 && Math.abs(lat) < doorW(door) / 2 - 0.35;
      var tp = NavRules.doorSidePoint(LEVEL, door, through ? other : here.id, 1.0);
      wx = tp.x; wz = tp.z;
    }
    var dx = wx - c.bx, dz = wz - c.bz, dist = Math.hypot(dx, dz);
    if (last && dist < 0.3) return true;
    // Turn toward the waypoint, no tighter than the turn radius (tighter when it is close, so it never circles)
    var want = Math.atan2(dx, dz), dh = want - c.hb;
    while (dh > Math.PI) dh -= 2 * Math.PI; while (dh < -Math.PI) dh += 2 * Math.PI;
    var rate = v / (Gc.turnRadius * c.K) * (dist < 2 * Gc.turnRadius ? 3 : 1);
    c.hb += clamp(dh, -rate * dt, rate * dt);
    var step = Math.min(v * dt, dist);
    var nb = clampIn(c, c.bx + Math.sin(c.hb) * step, c.bz + Math.cos(c.hb) * step);
    c.baseWalked = (c.baseWalked || 0) + Math.hypot(nb.x - c.bx, nb.z - c.bz); // the S follows ground covered, not the head's own wiggle
    c.bx = nb.x; c.bz = nb.z;
    // S: about 0.6 m each side, a full S every 3 m; flattened in narrow spaces and before doorways (R515)
    var S = Gc.sway, sp = spaceAt(c.bx, c.bz) || here, w = sp.poly ? 2 * SpaceShape.wallDist(sp, SpaceShape.centre(sp).x, SpaceShape.centre(sp).z) : Math.min(sp.x1 - sp.x0, sp.z1 - sp.z0);
    var fN = clamp((w - 2) / Math.max(0.1, S.narrow - 2), 0, 1), fD = 1;
    if (door) { var ta = Math.abs(door.axis === 'x' ? c.bx - door.x : c.bz - door.z); fD = clamp((ta - 0.3) / S.doorFlat, 0, 1); }
    var nd = nearDoor(c.bx, c.bz, S.doorFlat, 0.3); if (nd) fD = Math.min(fD, clamp((nd.t - 0.3) / S.doorFlat, 0, 1));
    var aim = S.amp * Math.min(fN, fD);
    c.swayA += clamp(aim - c.swayA, -dt * 0.8, dt * 0.8);
    var sw = c.swayA * Math.sin(2 * Math.PI * c.baseWalked / S.wave);
    var hp = clampIn(c, c.bx + Math.cos(c.hb) * sw, c.bz - Math.sin(c.hb) * sw);
    var y = surfY(hp.x, hp.z, headFrame(c).p.y);
    // Its back faces down on a ceiling, and away from the wall while it goes down or up the wall over a doorway
    var U = DOWN, nd2 = nearDoor(hp.x, hp.z, 0.6, 0.2);
    if (nd2) {
      var fy = Math.abs(y - headFrame(c).p.y) / Math.max(1e-4, Math.hypot(hp.x - headFrame(c).p.x, y - headFrame(c).p.y, hp.z - headFrame(c).p.z));
      var n = nd2.d.axis === 'x' ? new V3(nd2.side, 0, 0) : new V3(0, 0, nd2.side);
      U = new V3(0, -1, 0).multiplyScalar(1 - fy).addScaledVector(n, fy).normalize();
    }
    pushTo(c, new V3(hp.x, y, hp.z), U);
    return false;
  }
  // After a script (or a fall) ends on a ceiling: steering starts from where the head is
  function resumeSteer(c) {
    var h = headFrame(c); c.bx = h.p.x; c.bz = h.p.z; c.hb = Math.atan2(h.f.x, h.f.z); c.swayA = 0; c.route = null;
    var sp = spaceAt(c.bx, c.bz); if (sp) c.space = sp.id;
  }
  function randomGoal(c) {
    var sp = zoneSpots().filter(function (q) { return Math.hypot(q.x - c.bx, q.z - c.bz) < 14 && Math.hypot(q.x - c.bx, q.z - c.bz) > 3; });
    if (sp.length) { var q = sp[Math.floor(Math.random() * sp.length)]; return { x: q.x, z: q.z, space: q.space }; }
    var s = spaceAt(c.bx, c.bz) || spaceById(c.space), m = 1;
    if (!s) return null;
    var rp = SpaceShape.random(s, m); return { x: rp.x, z: rp.z, space: s.id };
  }

  // ---- Scripts ----
  // The coil above the target: a tightening spiral from where the head is (R517). Stores the spiral's centre.
  function startCoil(c) {
    var K = c.K, b, turns = G().coilTurns, nA = 7, len = 0, i0 = 0;
    var h = headFrame(c), f = h.f.clone(); f.y = 0; if (f.lengthSq() < 1e-4) f.set(Math.sin(c.hb), 0, Math.cos(c.hb)); f.normalize();
    b = CentipedeAnim.path(h.p, f, DOWN);
    var startN = b.frames.length;
    for (var i = 0; i < nA; i++) {
      if (i === nA - 4) i0 = b.frames.length;
      var r = (1.1 - 0.25 * i / (nA - 1)) * K, a = 2 * Math.PI * turns / nA; b.yaw(-a, r); len += a * r;
    }
    var i1 = b.frames.length, cen = new V3();
    for (var j = i0; j < i1; j++) cen.add(b.frames[j].p); cen.multiplyScalar(1 / (i1 - i0));
    c.script = b.build(); c.scriptS = 0; c.coilLen = len; c.coilCentre = cen; c.mode = 'coil';
  }
  // Floor -> the nearest wall of its space -> up -> onto the ceiling (R521, and back up after a kill)
  function startClimb(c) {
    var h = headFrame(c), sp = spaceAt(h.p.x, h.p.z) || spaceById(c.space);
    var K = c.K, r = 0.5 * K, f = h.f.clone(); f.y = 0; if (f.lengthSq() < 1e-4) f.set(1, 0, 0); f.normalize();
    var b = CentipedeAnim.path(new V3(h.p.x, h.p.y, h.p.z), f, new V3(0, 1, 0)); // from the floor it lies on (2026-11-28: raised floors)
    if (!sp) { c.script = b.fwd(1).build(); c.scriptS = 0; c.mode = 'climb'; return; }
    // 2026-11-18: any wall of the outline (a slanted piece's slanted walls too); n points out of the room
    var cand = SpaceShape.edges(sp).map(function (e) { return { d: (h.p.x - e.ax) * e.nx + (h.p.z - e.az) * e.nz, n: new V3(-e.nx, 0, -e.nz), e: e }; });
    cand.sort(function (a, q) { return a.d - q.d; });
    var w = cand[0].n, ang = Math.atan2(new V3().crossVectors(f, w).y, f.dot(w));
    // yaw(+a) turns toward the side u x f; on the floor (u = +y) that is a turn of -a about +y... measure and turn
    var side = new V3().crossVectors(new V3(0, 1, 0), f), sgn = side.dot(w) >= 0 ? 1 : -1;
    if (Math.abs(ang) > 0.05) b.yaw(sgn * Math.abs(ang), Math.max(0.35 * K, 0.6));
    var we = cand[0].e, WT = 0.2;
    b.fwdUntil(function (p) { return (p.x - we.ax) * we.nx + (p.z - we.az) * we.nz <= r + WT + c.yc; }, 30);
    var axis = new V3().crossVectors(w, new V3(0, 1, 0)).normalize();
    b.fold(axis, Math.PI / 2, r);
    b.fwdUntil(function (p) { return p.y >= sp.h - r - c.yc; }, 30);
    b.fold(new V3().crossVectors(new V3(0, 1, 0), w.clone().negate()).normalize(), Math.PI / 2, r).fwd(1.2);
    c.script = b.build(); c.scriptS = 0; c.mode = 'climb';
  }
  // Into the ceiling, head first (R495)
  function startDive(c) {
    var h = headFrame(c);
    c.script = CentipedeAnim.path(h.p, h.f, h.u).pitch(-Math.PI / 2, 0.35 * c.K).fwd(c.L + 1.5).build();
    c.scriptS = 0; c.mode = 'dive';
    cue(c, 'centDig', G().sound.digRange, 1, null, ['burrow', c.script.len / G().speed.dive]); // R525
  }

  // ---- The fall and the floor ----
  // Body frames (the last L + 0.5 m of the trail), copied at the start of the fall
  function startFall(c, target, dead) {
    var s0 = sHead(c) - c.L - 0.5;
    c.fallSrc = c.trail.filter(function (fr) { return fr.s >= s0; }).map(function (fr) { return frame(fr.p, fr.f, fr.u, fr.s); });
    var h = surfY(headFrame(c).p.x, headFrame(c).p.z, headFrame(c).p.y);
    // 2026-11-28 (Laurent: the Centipede went invisible when it dropped on him): it falls to the floor under where it lands, a raised
    // floor or stair step too (The RIG's Office is on a 3.2 m raised floor; it used to land at 0, under that floor, out of sight)
    var at = target || headFrame(c).p;
    c.fallFloor = LevelGraph.standBelow(LEVEL, at.x, at.z, h - 0.5);
    c.fallTop = h; c.fallH = Math.max(0.2, h - c.fallFloor - 2 * c.yc); c.fallTime = Math.sqrt(2 * c.fallH / C().anim.fall); c.fallT = 0;
    c.fallShift = new V3();
    if (target && c.coilCentre) c.fallShift.set(target.x - c.coilCentre.x, 0, target.z - c.coilCentre.z);
    c.mode = 'fall'; c.fallDead = !!dead; c.landed = false;
    if (!dead) cue(c, 'centChitter', G().sound.chitterRange); // C4: a chitter as it falls (R492)
  }
  function fallFrames(c, ft) {
    var dy = -c.fallH * ft * ft, k = sm(ft);
    return c.fallSrc.map(function (fr) {
      return { p: new V3(fr.p.x + c.fallShift.x * k, fr.p.y + dy, fr.p.z + c.fallShift.z * k), f: fr.f.clone(), u: fr.u.clone(), s: fr.s };
    });
  }
  // On landing the body becomes a floor path (back up): the same bones, no jump (see CentipedeAnim.place)
  function land(c) {
    // Ceiling frames land at y = floor + 2 yc with the back down; flipped (roll PI) the bones are at floor + yc. As a floor path
    // (p.y = the floor, c.fallFloor; back up) the bones sit in the same places. Frames that were on a wall are laid flat.
    var fr = fallFrames(c, 1), UP = new V3(0, 1, 0), lastF = new V3(0, 0, 1);
    c.trail = fr.map(function (q) {
      var f = q.f.clone(); f.y = 0; if (f.lengthSq() < 1e-4) f.copy(lastF); f.normalize(); lastF.copy(f);
      return frame(new V3(q.p.x, c.fallFloor || 0, q.p.z), f, UP, q.s);
    });
    c.mode = 'floor'; c.floorT = 0; c.landed = true; c.rear = 0;
    var n = c.trail.length; c.turnSgn = -1;
    if (n > 3) { var a = c.trail[n - 3].f, b = c.trail[n - 1].f; c.turnSgn = new V3().crossVectors(a, b).dot(new V3(0, 1, 0)) >= 0 ? 1 : -1; }
  }
  // Coiled round the player: the end turns in toward him and rears behind his back; the strike comes down (R518)
  function floorPath(c, k, lunge) {
    var K = c.K, h = headFrame(c);
    var b = CentipedeAnim.path(h.p, h.f, h.u);
    if (k > 0.001) {
      var R = 2.0 * K * k, r1 = 0.45 * K, r2 = 0.5 * K, a1 = 88 * Math.PI / 180 * k, a2 = (28 + 40 * lunge) * Math.PI / 180 * k;
      var rise = Math.max(0, R - a1 * r1 - a2 * r2);
      b.yaw(c.turnSgn * Math.PI / 2 * k, 0.2 * K).pitch(a1, r1).fwd(rise).pitch(-a2, r2).fwd(0.3 * K * k);
    }
    var ext = b.frames.slice(1), s = h.s, prev = h.p, fr = c.trail.slice();
    ext.forEach(function (q) { s += q.p.distanceTo(prev); prev = q.p; fr.push({ p: q.p, f: q.f, u: q.u, s: s }); });
    return { at: samplerOf(fr).at, len: s, raised: k > 0.001 ? 2.0 * K * k + 0.3 * K * k : 0 };
  }

  // ---- Perception (every G.sightEvery s) ----
  var eyeV = new V3(), tmpV = new V3();
  function look(c, ctx) {
    var C0 = C(), Gc = G(), pl = ctx.player, U = c.model.userData;
    var hp = U.head.position, hf = headFrame(c).f;
    var hd = Player.headAt(pl), ey = hd.y; eyeV.set(hd.x, ey, hd.z); // 2026-11-18: your eye where the lean put it
    var o = { seesPlayer: false, seesPrey: null, lookedAt: false };
    // It sees the player: 15 m, a 120 degree cone from its head, any light (R489)
    tmpV.subVectors(eyeV, hp); var d = tmpV.length();
    if (d < C0.sight.range && pl.hp > 0) {
      var fl = Math.hypot(hf.x, hf.z), tl = Math.hypot(tmpV.x, tmpV.z);   // the cone is measured flat (top-down): it hangs upside down
      var cosA = fl > 1e-3 && tl > 0.5 ? (hf.x * tmpV.x + hf.z * tmpV.z) / (fl * tl) : 1;
      if (CentipedeRules.sees(C0, d, cosA, true) && ctx.los(hp.x, hp.y, hp.z, eyeV.x, eyeV.y, eyeV.z)) o.seesPlayer = true;
    }
    // The player looking its way: within 30 degrees of the view centre, a clear line, at its head, middle or tail (R501)
    var V = ctx.view, pts = [hp, c.model.userData.segs[Math.floor(U.segs.length / 2)].bone.position, U.segs[0].bone.position];
    for (var i = 0; i < pts.length && !o.lookedAt; i++) {
      tmpV.subVectors(pts[i], eyeV); var dl = tmpV.length();
      if (dl > Gc.lookRange || dl < 1e-3) continue;
      var ca = (tmpV.x * V.x + tmpV.y * V.y + tmpV.z * V.z) / dl;
      if (CentipedeRules.lookedAt(C0, ca, true) && ctx.los(eyeV.x, eyeV.y, eyeV.z, pts[i].x, pts[i].y, pts[i].z)) o.lookedAt = true;
    }
    // Prey: the nearest Astropod of size 1.0 and up on the floor that it can see (R496)
    if (!o.seesPlayer && (c.s.state === 'idle' || (c.s.target && c.s.target !== 'player'))) {
      var best = null, bd = 1e9;
      Astropods.all().forEach(function (p) {
        if (!(p.hp > 0) || p.mode === 'burrow' || p.mode === 'dead' || !CentipedeRules.isPrey(C0, 'astropod', p.size) || !Astropods.nearFloor(p)) return;
        var py = (p.y || 0) + 0.4, dx = p.x - hp.x, dy = py - hp.y, dz = p.z - hp.z, dd = Math.sqrt(dx * dx + dy * dy + dz * dz);
        if (dd > C0.sight.range || dd > bd) return;
        var hl = Math.hypot(hf.x, hf.z), pl2 = Math.hypot(dx, dz);
        if (!CentipedeRules.sees(C0, dd, hl > 1e-3 && pl2 > 0.5 ? (hf.x * dx + hf.z * dz) / (hl * pl2) : 1, true)) return;
        if (!ctx.los(hp.x, hp.y, hp.z, p.x, py, p.z)) return;
        best = p; bd = dd;
      });
      if (best) o.seesPrey = { id: best.id, size: best.size, pod: best };
    }
    return o;
  }
  function preyPod(c) {
    if (!c.s.target || c.s.target === 'player') return null;
    var id = c.s.target.id, all = Astropods.all();
    for (var i = 0; i < all.length; i++) if (all[i].id === id) return all[i];
    return null;
  }
  function targetPos(c, ctx) {
    if (c.s.target === 'player') return { x: ctx.player.x, z: ctx.player.z };
    var p = preyPod(c); return p ? { x: p.x, z: p.z } : null;
  }

  // ---- One frame ----
  function update(dt, ctx) {
    env = ctx;
    var C0 = C(), Gc = G(), pl = ctx.player;
    // How long the player has stood still (R500)
    if (lastPX === null || Math.hypot(pl.x - lastPX, pl.z - lastPZ) > 0.02) { stillT = 0; lastPX = pl.x; lastPZ = pl.z; } else stillT += dt;
    // Spawning: a check every 45 to 90 s, the number allowed rises with the Director's Stakes, chance by phase (R488, R502, R512)
    if (!ctx.noSpawn && scene) {
      spawnT -= dt;
      if (spawnT <= 0) {
        spawnT = CentipedeRules.nextCheck(C0);
        var alive = list.filter(function (c) { return c.s.state !== 'dead'; }).length;
        if (zoneSpots().length && CentipedeRules.shouldSpawn(C0, alive, ctx.stakes || 0, ctx.phase || 'buildup', Math.random())) spawnAt(null, pl, ctx);
      }
    }
    var lit = ctx.lit ? ctx.lit() : true;
    for (var i = list.length - 1; i >= 0; i--) {
      var c = list[i];
      c.t += dt;
      if (c.s.state === 'dead') {
        c.snatch = null;
        if (c.mode === 'fall') fallStep(c, dt, ctx);
        c.deadT += dt; c.still = 1;
        if (c.deadT > Gc.corpseTime) { if (c.model.parent) c.model.parent.remove(c.model); list.splice(i, 1); continue; }
        pose(c, dt);
        continue;
      }
      if (c.mode !== 'away' && c.mode !== 'dive') {
        c.sightT -= dt;
        if (c.sightT <= 0 || !c.sight) { c.sight = look(c, ctx); c.sightT = Gc.sightEvery; }
      } else c.sight = { seesPlayer: false, seesPrey: null, lookedAt: false };
      var sg = c.sight, tp = targetPos(c, ctx);
      var above = false;
      if (tp) {
        if (c.mode === 'coil' && c.coilCentre) above = Math.hypot(tp.x - c.coilCentre.x, tp.z - c.coilCentre.z) < Gc.aboveDist + 1.3 * c.K; // + the spiral's own radius (the fall re-centres it)
        else if (c.mode === 'surface') { var hh = headFrame(c).p; above = Math.hypot(tp.x - hh.x, tp.z - hh.z) < Gc.aboveDist; }
      }
      var burning = c.burnHit || inFire(c, ctx);
      var inp = { seesPlayer: sg.seesPlayer, seesPrey: sg.seesPrey, lookedAt: sg.lookedAt, playerLit: lit, playerStill: stillT,
        above: above, hurt: c.hurt, burning: burning, landed: c.mode === 'floor', onCeiling: c.onCeiling === true,
        playerDead: pl.hp <= 0, targetGone: c.s.target && c.s.target !== 'player' && !preyPod(c),
        settled: c.settled === true };
      c.hurt = false; c.burnHit = false; c.settled = false; c.onCeiling = false;
      var ev = CentipedeRules.step(c.s, C0, dt, inp, Math.random);
      ev.forEach(function (e) { onEvent(c, e, ctx); });
      move(c, dt, ctx, tp);
      snatchStep(c, dt);
      pose(c, dt);
      tells(c, dt, ctx);
      contact(c, dt, ctx);
    }
    dustStep(dt);
  }

  // ---- C4: sounds and tells (R491, R492). Recipes in foley.js (cent*), numbers G().sound and G().dust ----
  // A cue from the head, faded over range and muffled through closed doors (Sfx.from); skipped past its range
  // at: { x, z } instead of the head (R525: where it comes out); args: passed to the Sfx function instead of (v)
  function cue(c, name, range, v, at, args) {
    if (typeof Sfx === 'undefined' || !Sfx[name] || !env || !env.player) return;
    var p = at || c.model.userData.head.position, pl = env.player;
    if (Math.hypot(p.x - pl.x, p.z - pl.z) > range) return;
    heard[name] = (heard[name] || 0) + 1;
    var o = Sfx.from({ x: p.x, z: p.z }, range);
    o[name].apply(o, args || [v == null ? 1 : v]);
  }
  function tells(c, dt, ctx) {
    var S = G().sound;
    // A slight skitter while it moves (R491), much quieter than an Astropod's
    c.skitT = (c.skitT || 0) - dt;
    if (c.moving && c.model.visible && c.skitT <= 0) { c.skitT = S.skitterEvery * (0.9 + Math.random() * 0.2); cue(c, 'centSkitter', S.skitterRange); }
    // A bite at each strike while it holds you (the same moment the screen jolts)
    if (c.mode === 'floor' && c.s.state === 'constrict') {
      if (c.lunge > 0.9 && !c.bitSnd) { c.bitSnd = true; cue(c, 'centBite', S.biteRange); } else if (c.lunge < 0.5) c.bitSnd = false;
    }
    // Dust falling slowly from the ceiling when it is right above you (R491)
    if (c.mode !== 'surface' && c.mode !== 'coil' && c.mode !== 'emerge') return;
    var D = G().dust, pl = ctx.player, U = c.model.userData, near = [];
    var pts = [U.head.position].concat(U.segs.map(function (sg) { return sg.bone.position; }));
    pts.forEach(function (p) { if (p.y > 2.0 && Math.hypot(p.x - pl.x, p.z - pl.z) < D.near) near.push(p); });
    if (!near.length) { c.dustAcc = 0; return; }
    c.dustAcc = (c.dustAcc || 0) + (c.moving ? D.rate : D.restRate) * dt;
    while (c.dustAcc >= 1) { c.dustAcc -= 1; addDust(near[Math.floor(Math.random() * near.length)]); }
  }
  function addDust(p) {
    var D = G().dust;
    if (!dust) {
      var mat = new THREE.MeshStandardMaterial({ color: D.colour, roughness: 1, metalness: 0 });
      var mesh = new THREE.InstancedMesh(new THREE.TetrahedronGeometry(1, 0), mat, D.max);
      mesh.frustumCulled = false; mesh.count = 0; mesh.name = 'centipede-dust';
      if (scene) scene.add(mesh);
      dust = { mesh: mesh, g: [], o: new THREE.Object3D() };
    }
    if (dust.g.length >= D.max) dust.g.shift();
    var a = Math.random() * Math.PI * 2, r = Math.sqrt(Math.random()) * D.spread;
    dust.g.push({ x: p.x + Math.cos(a) * r, y: p.y + 0.15, z: p.z + Math.sin(a) * r, vx: (Math.random() - 0.5) * D.drift, vz: (Math.random() - 0.5) * D.drift,
      s: D.size[0] + Math.random() * (D.size[1] - D.size[0]), rx: Math.random() * 6, ry: Math.random() * 6, w: (Math.random() - 0.5) * 6,
      v: D.fall * (0.7 + Math.random() * 0.6) });
  }
  function dustStep(dt) {
    if (!dust) return;
    var D = G().dust, o = dust.o, m = dust.mesh, n = 0;
    dust.g = dust.g.filter(function (g) { return g.y > 0.02; });
    dust.g.forEach(function (g) {
      g.vx += (Math.random() - 0.5) * D.drift * dt * 4; g.vz += (Math.random() - 0.5) * D.drift * dt * 4;
      g.vx = clamp(g.vx, -D.drift, D.drift); g.vz = clamp(g.vz, -D.drift, D.drift);
      g.x += g.vx * dt; g.z += g.vz * dt; g.y -= g.v * dt; g.rx += g.w * dt; g.ry += g.w * 0.7 * dt;
      o.position.set(g.x, g.y, g.z); o.rotation.set(g.rx, g.ry, 0); o.scale.setScalar(g.s); o.updateMatrix();
      m.setMatrixAt(n++, o.matrix);
    });
    m.count = n; m.instanceMatrix.needsUpdate = true;
  }
  function inFire(c, ctx) {
    if (!ctx.fires || !ctx.fires.length || c.mode === 'away') return false;
    var U = c.model.userData, pts = [U.head.position, U.segs[10].bone.position, U.segs[0].bone.position];
    for (var i = 0; i < ctx.fires.length; i++) {
      var f = ctx.fires[i];
      for (var j = 0; j < pts.length; j++) if (Math.hypot(pts[j].x - f.x, pts[j].z - f.z) < f.r + 0.3 && Math.abs(pts[j].y - (f.y || 0)) < 1.2) return true;
    }
    return false;
  }
  function onEvent(c, e, ctx) {
    var t = e.type;
    if (t === 'coil') startCoil(c);
    else if (t === 'approach' && c.mode === 'coil') { c.mode = 'surface'; c.script = null; resumeSteer(c); }
    else if (t === 'fall') { if (c.mode === 'coil' && c.script) scriptTo(c, c.script.len); startFall(c, targetPos(c, ctx)); }
    else if (t === 'killPrey') { var p = Astropods.all().filter(function (q) { return q.id === e.id; })[0]; if (p && p.hp > 0) Astropods.damage(p, p.hp + 1); c.climbWait = G().killHold; } // R503
    else if (t === 'climb' || t === 'flee') { c.climbWait = c.climbWait || 0; c.climbPending = true; }
    else if (t === 'burrowed') { if (c.mode === 'away') return; if (c.mode === 'floor' || c.mode === 'fall') { c.mode = 'away'; c.model.visible = false; } else startDive(c); }
    else if (t === 'return') {
      var sp = pickSpot(ctx.player, c.zone, ctx);
      if (!sp) { c.s.state = 'burrowed'; c.s.away = G().returnRetry; return; }
      layEmerge(c, sp);
    }
    else if (t === 'lost' || t === 'letGo') { if (c.mode === 'coil') { c.mode = 'surface'; c.script = null; resumeSteer(c); } }
    if (debugOn) console.log('[centipede ' + c.id + '] ' + t + (e.why ? ' (' + e.why + ')' : ''));
  }
  function move(c, dt, ctx, tp) {
    var Gc = G(), sp = Gc.speed, st = c.s.state, moving = false, before = c.walked;
    if (c.mode === 'coil' && st !== 'coil' && st !== 'fall') { c.mode = 'surface'; c.script = null; resumeSteer(c); } // left the coil (target moved, lost, or the player noticed: R496)
    if (c.mode === 'emerge') {
      if (c.sight && c.sight.lookedAt && !c.forceMove) { c.moving = false; return; }      // never moves while looked at (R492)
      if (!c.goal) c.goal = randomGoal(c) || { x: c.bx, z: c.bz };
      if (steer(c, dt, sp.emerge, c.goal)) c.goal = randomGoal(c);
      c.emergeLeft -= c.walked - before;
      if (c.emergeLeft <= 0) { c.mode = 'surface'; c.goal = null; c.forceMove = false; }
    } else if (c.mode === 'surface') {
      if (c.s.canMove) {
        var v = 0, goal = null;
        if (st === 'idle') { if (!c.goal) c.goal = randomGoal(c); goal = c.goal; v = sp.wander; }
        else if (st === 'stalk' && tp) {
          var h = headFrame(c).p, d = Math.hypot(tp.x - h.x, tp.z - h.z);
          if (d > Gc.stalkKeep[1] || (c.closing && d > Gc.stalkKeep[0])) { c.closing = true; goal = tp; v = sp.stalk; } else c.closing = false;
        } else if (st === 'approach' && tp) { goal = tp; v = sp.approach; }
        if (goal && v > 0) {
          var there = steer(c, dt, v, goal);
          if (there && st === 'idle') { c.settled = true; c.goal = null; }
        }
      }
      if (st !== 'idle') c.goal = null;
    } else if (c.mode === 'coil') {
      // Curls up as the brain's coil time runs (it only coils while unwatched, R517)
      var k = clamp(c.s.coil / C().stalk.coilTime, 0, 1);
      scriptTo(c, k * c.script.len);
    } else if (c.mode === 'fall') {
      fallStep(c, dt, ctx);
    } else if (c.mode === 'floor') {
      c.floorT += dt;
      if (c.climbPending) {
        c.climbWait -= dt;
        if (c.climbWait <= 0 && c.rear < 0.05) { c.climbPending = false; c.climbWait = 0; startClimb(c); }
      }
    } else if (c.mode === 'climb') {
      if (scriptTo(c, c.scriptS + sp.climb * dt)) { c.onCeiling = true; c.mode = 'surface'; c.script = null; resumeSteer(c); }
    } else if (c.mode === 'dive') {
      if (scriptTo(c, c.scriptS + sp.dive * dt)) { c.mode = 'away'; c.model.visible = false; }
    }
    c.moving = c.walked - before > 1e-5;
  }
  function fallStep(c, dt, ctx) {
    c.fallT += dt;
    if (!c.fallDead && c.coilCentre) { var tp = targetPos(c, ctx); if (tp) c.fallShift.set(tp.x - c.coilCentre.x, 0, tp.z - c.coilCentre.z); } // lands round the target
    if (c.fallT >= c.fallTime) {
      land(c);
      if (c.fallDead) c.mode = 'dead';
    }
  }

  // ---- Drawing ----
  var outF = { p: new V3(), f: new V3(), u: new V3() };
  function pose(c, dt) {
    if (c.mode === 'away' || !c.model.visible) return;
    var A = C().anim, lim = { t: c.t, dist: c.walked, scythe: 0, fang: 0.15 + 0.1 * Math.sin(c.t * 2), still: 0, raised: 0 };
    c.still += clamp((c.moving ? 0 : 1) - c.still, -dt * 6, dt * 6); lim.still = c.still;
    if (c.mode === 'fall' && !c.landed) {
      var ft = clamp(c.fallT / c.fallTime, 0, 1), L = c.L;
      var fr = fallFrames(c, ft);
      CentipedeAnim.place(c.model, samplerOf(fr), fr[fr.length - 1].s, function (d) { return Math.PI * sm(ft * 1.6 - 0.6 * d / L); });
      lim.scythe = 0.4; lim.dist = c.walked + ft * 2; lim.still = 0;
    } else if (c.mode === 'floor' || (c.mode === 'dead' && c.landed)) {
      var holdingPlayer = c.s.state === 'constrict', lunge = 0;
      c.rear += clamp((holdingPlayer ? 1 : 0) - c.rear, -dt * 2.5, dt * 1.7);
      var lt = c.floorT;
      if (holdingPlayer && lt > 0.8) { var cy = ((lt - 0.8) % 1.6) / 1.6; lunge = cy < 0.3 ? sm(cy / 0.3) : 1 - sm((cy - 0.3) / 0.7); }
      var k = c.s.state === 'dead' ? 0 : sm(c.rear);
      var fp = floorPath(c, k, lunge);
      CentipedeAnim.place(c.model, fp, fp.len);
      lim.raised = fp.raised; lim.still = 1; lim.scythe = holdingPlayer && lt > 0.8 ? 1 - 0.75 * lunge : k; lim.fang = lunge > 0.6 ? 0.1 : 0.2 + 0.7 * k;
      c.lunge = lunge;
      if (c.s.state === 'dead') { lim.still = 1; lim.scythe = 0; lim.fang = 0; }
    } else {
      CentipedeAnim.place(c.model, samplerOf(c.trail), sHead(c) + (c.snatch ? c.snatch.plan.slide * CentipedeAnim.snatchAmt(c.snatch.plan, c.snatch.t) : 0));   // the snatch lunge slides it forward
      if (c.mode === 'coil') { lim.fang = 0.4 + 0.4 * Math.abs(Math.sin(c.t * 18)) * (c.s.coil >= C().stalk.coilTime * 0.85 ? 1 : 0.3); }
      if (c.snatch) snatchPose(c, lim);
    }
    CentipedeAnim.limbs(c.model, lim);
    if (c.snatch && c.snatch.moth) holdMoth(c);
  }

  // ---- Snatching a Moth (R549, Laurent 2026-11-17: "build the animation"). Numbers in G().snatch ----
  // Moths.update finds a flying Moth within reach of a Centipede's head (canSnatch) and hands it over (snatch): the
  // front of the body bends out to it, the scythes open and snap shut, the Moth is pulled into the fangs, the front
  // pulls back to the surface while the fangs chew, and the Moth shrinks away. Moths drops the Moth once c.snatch is gone.
  function snatchUp(c) { return c.mode === 'surface' || c.mode === 'coil' || c.mode === 'emerge'; }
  function canSnatch(c) { return c.s.state !== 'dead' && c.model.visible && !c.snatch && snatchUp(c); }
  function snatch(c, moth) {
    if (!canSnatch(c)) return false;
    var tr = samplerOf(c.trail), s0 = sHead(c);
    var P = CentipedeAnim.snatchPlan(c.model, moth.pos, G().snatch, function (sl) { CentipedeAnim.place(c.model, tr, s0 + sl); });
    c.snatch = { t: 0, moth: moth, plan: P, from: moth.pos.clone(), caught: false, crunch: 0, scale: moth.model.scale.x };
    if (debugOn) console.log('[centipede ' + c.id + '] snatch at ' + P.dist.toFixed(2) + ' m, bends ' + P.len.toFixed(2) + ' m, slides ' + P.slide.toFixed(2) + ' m, jaws miss by ' + P.miss.toFixed(2) + ' m, lunge ' + P.reach.toFixed(2) + ' s');
    return true;
  }
  function snatchStep(c, dt) {
    var sn = c.snatch, S = G().snatch; if (!sn) return;
    if (c.s.state === 'dead' || !snatchUp(c)) { if (sn.player && !sn.caught) killPlayer(c); c.snatch = null; return; }   // shot, fell or dug in: the Moth is gone with it (a lunge at you lands anyway)
    sn.t += dt;
    var R = sn.plan.reach;
    if (!sn.caught && sn.t >= R) { sn.caught = true; cue(c, 'centBite', G().sound.biteRange, sn.player ? 1 : S.snapVol); if (sn.player) killPlayer(c); }
    var ct = sn.t - R;
    if (sn.caught && sn.crunch < 2 && ct >= S.chew * (0.3 + 0.35 * sn.crunch)) { sn.crunch++; cue(c, 'podCrunch', G().sound.biteRange, S.crunchVol); }
    if (ct >= S.chew) c.snatch = null;
  }
  // ---- 2026-11-21 (Laurent): brushing past one kills you (G().contact) ----
  // Your body: a line from your feet to just over your eye, playerR round it. Any bone of a live, visible Centipede
  // (head or segment, its own radius) overlapping it by contact.give: up on a surface it lunges at your eye (the Moth
  // snatch aimed at you) and you die as the jaws shut; anywhere else (the floor, climbing) it bites at once. Not while
  // it is dropping on you or holding you (R518, R519), and not after you are dead.
  var eyeP = new V3();
  function contact(c, dt, ctx) {
    var K = G().contact, pl = ctx.player;
    if (!K || !K.on || !pl || !(pl.hp > 0)) return;
    if (c.grabCool > 0) { c.grabCool -= dt; return; }
    if (c.s.state === 'dead' || c.mode === 'away' || c.mode === 'dive' || !c.model.visible) return;
    if (c.s.target === 'player' && (c.s.state === 'fall' || c.s.state === 'constrict' || c.s.state === 'coil')) return;
    if (c.snatch && c.snatch.player) return;
    var U = c.model.userData, rb = U.bodyWidth * 0.5, ey = Player.eyeHeight(pl), y0 = pl.y || 0, y1 = ey + K.headTop, hit = null;
    function test(p, r) {
      var dy = p.y < y0 ? y0 : p.y > y1 ? y1 : p.y, dx = p.x - pl.x, dyy = p.y - dy, dz = p.z - pl.z;
      return dx * dx + dyy * dyy + dz * dz < (r + K.playerR - K.give) * (r + K.playerR - K.give);
    }
    if (test(U.head.position, rb * 1.15)) hit = U.head.position;
    else for (var i = 0; i < U.segs.length; i++) if (test(U.segs[i].bone.position, rb)) { hit = U.segs[i].bone.position; break; }
    if (!hit) return;
    if (debugOn) console.log('[centipede ' + c.id + '] brushed: ' + (snatchUp(c) ? 'lunge' : 'bite') + ' (' + c.mode + ')');
    eyeP.set(pl.x, ey, pl.z);
    if (snatchUp(c)) {
      var tr = samplerOf(c.trail), s0 = sHead(c);
      var P = CentipedeAnim.snatchPlan(c.model, eyeP, G().snatch, function (sl) { CentipedeAnim.place(c.model, tr, s0 + sl); });
      c.snatch = { t: 0, moth: null, player: true, plan: P, from: eyeP.clone(), caught: false, crunch: 0, scale: 1 };   // a Moth in its jaws is dropped
      c.grabbing = true;
    } else { cue(c, 'centBite', G().sound.biteRange, 1); killPlayer(c); }
  }
  function killPlayer(c) {
    c.grabbing = false; c.grabCool = G().contact.godCool;
    if (env && env.grabbed) env.grabbed(c, c.model.userData.head.position);
  }
  function grabbing() { for (var i = 0; i < list.length; i++) if (list[i].snatch && list[i].snatch.player && !list[i].snatch.caught) return list[i]; return null; }
  function snatchPose(c, lim) { CentipedeAnim.snatchPose(c.model, c.snatch.plan, c.snatch.t, G().snatch, lim); }
  var jawP = new THREE.Vector3();
  function holdMoth(c) {
    var sn = c.snatch, m = sn.moth, mdl = m.model; if (!mdl) return;
    var h = CentipedeAnim.snatchMoth(sn.plan, sn.t, G().snatch);
    CentipedeAnim.jaw(c.model, jawP);
    m.pos.copy(sn.from).lerp(jawP, h.pull);
    mdl.position.copy(m.pos);
    mdl.scale.setScalar(sn.scale * Math.max(0.02, h.left));
    MothAnim.pose(mdl, 'fly', m.t * (sn.t >= sn.plan.reach ? 2.5 : 1), m.seed);   // wings beat hard while it struggles
  }

  // ---- Spawning ----
  function pickSpot(pl, avoidZone, ctx) {
    var C0 = C(), md2 = C0.spawn.minDist * C0.spawn.minDist;
    var cand = zoneSpots().filter(function (q) { var dx = q.x - pl.x, dz = q.z - pl.z; return dx * dx + dz * dz >= md2; })
      .map(function (q) { return { x: q.x, z: q.z, zone: q.zone, space: q.space, h: q.h, visible: !!(ctx.seen && ctx.seen(q.x, q.h - 0.3, q.z)) }; });
    return CentipedeRules.pickSpot(C0, cand, pl.x, pl.z, avoidZone, Math.random);
  }
  function spawnAt(spot, pl, ctx) {
    spot = spot || pickSpot(pl, null, ctx || env);
    if (!spot) return null;
    return make(spot);
  }
  // Debug: one on the ceiling dist m ahead of the player, already out of the ceiling (fully laid)
  function spawnInFront(pl, dist) {
    var fx = -Math.sin(pl.yaw), fz = -Math.cos(pl.yaw), d = dist || 6, x = pl.x, z = pl.z, sp0 = spaceAt(pl.x, pl.z);
    for (var k = d; k >= 1; k -= 0.5) { var tx = pl.x + fx * k, tz = pl.z + fz * k; if (spaceAt(tx, tz)) { x = tx; z = tz; break; } }
    var sp = spaceAt(x, z) || sp0;
    var c = make({ x: x, z: z, space: sp ? sp.id : null, zone: zoneOf(sp), h: sp ? sp.h : 3 });
    // Come all the way out at once (a short scripted crawl, faster than real time)
    c.forceMove = true; env = env || { passable: null };
    for (var i = 0; i < 2000 && c.mode === 'emerge'; i++) move(c, 1 / 30, env, null);
    c.forceMove = false; c.mode = 'surface'; resumeSteer(c); c.moving = false;
    pose(c, 1);
    return c;
  }

  // ---- Combat ----
  // Hit spheres: the head and every body segment (bones lie on the body's centre line)
  function targets() {
    var out = [];
    list.forEach(function (c) {
      if (c.s.state === 'dead' || c.mode === 'away' || !c.model.visible) return;
      var U = c.model.userData, rb = U.bodyWidth * 0.5, sp = c.spheres;
      sp.length = 0;
      sp.push({ x: U.head.position.x, y: U.head.position.y, z: U.head.position.z, r: rb * 1.15, part: 'head' });
      U.segs.forEach(function (sg) { var p = sg.bone.position; sp.push({ x: p.x, y: p.y, z: p.z, r: rb, part: 'body' }); });
      out.push({ id: c.id, centi: c, spheres: sp });
    });
    return out;
  }
  // Damage after armour: plates Level 2, the head Level 0 (R513). Returns true when it dies.
  function hit(c, dmg, part, kind, src) {
    if (!c || c.s.state === 'dead' || c.s.state === 'burrowed' || c.mode === 'away') return false;
    var C0 = C(), lvl = CombatRules.armourLevel({ body: C0.armour.body, head: C0.armour.head }, part, false, 0, CONFIG.armour.headshotsIgnore);
    if (!CombatRules.ignoresArmour(src)) dmg = CombatRules.armoured(dmg, CombatRules.penetration(src, CONFIG.penetration), lvl, CONFIG.penetration.belowFactor);
    c.hurt = true;
    if (kind === 'burn' || kind === 'burnWall' || (src && (src.family === 'fuel' || src.burns))) c.burnHit = true;
    var ev = [], wasOnSurface = c.mode !== 'floor' && c.mode !== 'fall';
    if (!CentipedeRules.damage(c.s, dmg, ev)) return false;
    cue(c, 'centDie', G().sound.dieRange); // C4
    // Dead: drops to the floor if it was up on a ceiling or wall; loot (R497)
    if (wasOnSurface) { c.coilCentre = null; startFall(c, null, true); }
    else if (c.mode === 'fall') c.fallDead = true;
    else c.mode = 'dead';
    drop(c);
    if (debugOn) console.log('[centipede ' + c.id + '] dead');
    return true;
  }
  // The Astropod drop table, rolled as a big Astropod, plus a slot for the Rare Centipede item (R497, not set yet)
  function drop(c) {
    if (typeof Loot === 'undefined') return;
    var A = CONFIG.astropods, L = CONFIG.loot, h = headFrame(c).p, x = h.x, z = h.z;
    if (c.coilCentre && c.mode === 'fall') { x = c.coilCentre.x + c.fallShift.x; z = c.coilCentre.z + c.fallShift.z; }
    var sp = spaceAt(x, z), sid = sp ? sp.id : null, sector = (sid && A.bio.spaceSector[sid]) || 'common';
    var rarity = PodSize.rollDrop(A.size, A.bio, L, PodSize.sectorTable(A.bio, L, sid), G().loot.podSize, Math.random, 0);
    if (rarity) Loot.drop(LootRules.makeItem(L, 'bio', rarity, Math.random, null, null, sector), x, z);
    // TODO Centipede item (R497): G().loot.rareItem and rareChance, dropped here once Laurent sets it
    // 2026-11-25 (Laurent): a Dark Chitin Piece from every Centipede (G().loot.drop, dropChance), set a little apart so the two don't stack
    var Lg = G().loot;
    if (Lg.drop && Math.random() < (Lg.dropChance == null ? 1 : Lg.dropChance) && typeof LootRules !== 'undefined') {
      var it = LootRules.pickItem(L, 'bio:' + Lg.drop, 'common', Math.random);
      if (it) Loot.drop(it, x + 0.35, z + 0.2);
    }
  }

  // ---- What the game reads ----
  function holding() { for (var i = 0; i < list.length; i++) if (list[i].s.state === 'constrict' && list[i].mode === 'floor') return list[i]; return null; }
  // The bite while it holds you: C.dps per second (the game applies armour) (R494, R519)
  function biteDps() { var c = holding(); return c ? C().dps : 0; }
  function threat() { return CentipedeRules.threat(C(), list.filter(function (c) { return c.s.state !== 'dead'; }).length); }
  function huntingPlayer() { return list.some(function (c) { return c.s.target === 'player' && (c.s.state === 'fall' || c.s.state === 'constrict'); }); }
  function state() {
    return list.map(function (c) {
      var h = headFrame(c).p;
      return { id: c.id, state: c.s.state, mode: c.mode, hp: Math.round(c.s.hp), target: c.s.target === 'player' ? 'player' : (c.s.target ? 'pod ' + c.s.target.id : null),
        wait: +c.s.wait.toFixed(1), coil: +c.s.coil.toFixed(2), canMove: c.s.canMove, lookedAt: !!(c.sight && c.sight.lookedAt), sees: !!(c.sight && c.sight.seesPlayer),
        x: +h.x.toFixed(2), y: +h.y.toFixed(2), z: +h.z.toFixed(2), zone: c.zone, away: c.s.state === 'burrowed' ? +c.s.away.toFixed(1) : 0 };
    });
  }
  function info() {
    var z = zoneSpots().length;
    var out = 'Centipedes ' + list.filter(function (c) { return c.s.state !== 'dead'; }).length + ' (threat ' + threat() + ')  next check ' + Math.max(0, spawnT).toFixed(0) + ' s  zone spots ' + z + (z ? '' : ' (no Centipede zones on this map)');
    state().forEach(function (s) {
      out += '\n  ' + s.id + ' ' + s.state + '/' + s.mode + ' hp ' + s.hp + (s.target ? ' -> ' + s.target : '') +
        (s.state === 'stalk' ? ' drop in ' + s.wait + ' s' : '') + (s.state === 'coil' ? ' coil ' + s.coil : '') + (s.away ? ' back in ' + s.away + ' s' : '') +
        (s.lookedAt ? ' [looked at]' : '') + (s.sees ? ' [sees you]' : '');
    });
    return out;
  }
  // Debug: the countdown to 0 (it goes straight to the approach)
  function skipWait() { list.forEach(function (c) { if (c.s.state === 'stalk') c.s.wait = 0.01; if (c.s.state === 'spot') c.s.lock = 99; }); }

  return { warmProbes: warmProbes, init: init, reset: reset, clear: clear, update: update, targets: targets, hit: hit, holding: holding, biteDps: biteDps,
    threat: threat, huntingPlayer: huntingPlayer, state: state, info: info, spawnInFront: spawnInFront, spawnAt: spawnAt, skipWait: skipWait,
    zoneSpots: zoneSpots, list: function () { return list; }, canSnatch: canSnatch, snatch: snatch, grabbing: grabbing, setDebug: function (on) { debugOn = on; },
    spawnDueNow: function () { spawnT = 0; },
    tells: function () { return { dust: dust ? dust.g.length : 0, heard: Object.assign({}, heard) }; }, // C4 checks
    debugLook: function (c) { c = c || list[0]; if (!c || !env) return null; var hp = c.model.userData.head.position, pl = env.player, ey = Player.eyeHeight(pl);
      return { sight: look(c, env), head: hp.toArray(), f: headFrame(c).f.toArray(), eye: [pl.x, ey, pl.z], los: env.los(hp.x, hp.y, hp.z, pl.x, ey, pl.z) }; } };
})();
