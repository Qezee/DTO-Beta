// Moth rules (milestone M2), pure logic: no Three.js, no DOM. Design: brief v1.42 section 4, Moths (R528 to R561).
// Numbers: CONFIG.moths.rules (pass it as C). The game (M3) measures the world and feeds each step an input:
//   inp = { lights: [light], fires: [{ id, dist }], centipedeNear (flying within reach of a Centipede on a ceiling
//           or wall), onWall (it reached its wall spot) }
//   light = { id, kind: 'player' | 'pirate' | 'flare' | 'lamp' | 'nightVision', dist, clear (nothing in between),
//             burning (an open flame, e.g. the Torch), x, y, z, fx, fz (beam direction, player / pirate), half (beam half-angle, rad) }
//   Unlit lamps (Moth zone lamps are always off, R559) are simply not listed.
//   2026-11-20 (R935, R937): kind 'smoke' = your PER4M: drawn within L.range m, walls or not; inp.smokeRepel = the centre of a
//   cigarette's smoke circle it is in (with a clear line), or null: a calm one leaves for a wall away from it.
// and reads back s.state, s.light (the light it is after), s.swarmingPlayer (counts for the battery drain),
// s.swarmingPirate (that Pirate's light id, or null), s.fleeFrom (fire id).
// States:
//   resting    on a wall of its zone, still (rests only on walls); every C.wander.everyMin..everyMax s it leaves:
//   wandering  flying slowly (C.wander.speed) to another random wall (the 'wandering' event: the game picks the spot); `onWall` -> resting
//   drawn      flying to a light it sees (R536)
//   swarming   hovering at that light: 1 to 3 m ahead inside your beam, circling a flare 2 m out, closer round a lamp (R537, R548)
//   returning  no light in sight: flying back to a wall of its zone; `onWall` -> resting (R536)
//   fleeing    an open flame within C.fleeRange; it never comes back to that fire while it burns (R548)
//   eaten      snatched by a Centipede (R549): gone, no dust
//   dead       any hit (R539): bursts into dust, no loot (R544, R545)
var MothRules = (function () {
  var FLYING = { drawn: 1, swarming: 1, returning: 1, fleeing: 1, wandering: 1 };
  var CALM = { resting: 1, wandering: 1, returning: 1 }; // not after a light, not fleeing (the smoke field, 2026-11-20)
  function rnd(rng, a, b) { return a + (b - a) * (rng || Math.random)(); }
  function restTime(C, rng) { return rnd(rng, C.wander.everyMin, C.wander.everyMax); }

  // ---- Lights ----
  // Can it be drawn by this light? In sight, in range, not an ignored kind (Night Vision, R560), not a flame, not a fire it fled
  function draws(C, L, shun) {
    if (L && L.kind === 'smoke') return L.dist <= (L.range || 0); // 2026-11-20 (R935, R937): a PER4M within its pull, through walls (R934)
    if (!L || !L.clear || L.burning || L.dist > C.sightRange) return false;
    if (C.ignore.indexOf(L.kind) >= 0) return false;
    return !(shun && shun[L.id]);
  }
  // Which light: your flashlight first if it is one it sees (the brightest), else the nearest one it sees (R536, R537)
  function pickLight(C, lights, shun) {
    var best = null;
    for (var i = 0; i < (lights || []).length; i++) {
      var L = lights[i];
      if (!draws(C, L, shun)) continue;
      if (L.kind === 'player') return L;
      if (!best || L.dist < best.dist) best = L;
    }
    return best;
  }
  function beamKind(kind) { return kind === 'player' || kind === 'pirate'; }
  // How close it gets before it counts as swarming that light
  function arriveDist(C, kind) { var h = C.hover[kind] || C.hover.lamp; return beamKind(kind) ? h.max : h.radius; }

  // ---- Brain ----
  function create(C, rng, zone) {
    return { state: 'resting', zone: zone == null ? null : zone, light: null, lost: 0, shun: {}, fleeFrom: null,
      hoverK: rnd(rng, 0, 1), side: rnd(rng, -1, 1), up: rnd(rng, -1, 1),           // its own spot in a beam
      orbit: rnd(rng, 0, Math.PI * 2), spin: (rng || Math.random)() < 0.5 ? -1 : 1,   // and round a flare or lamp
      restT: restTime(C, rng), swarmingPlayer: false, swarmingPirate: null };
  }
  function go(s, st, ev, extra) { s.state = st; var e = { type: st }; for (var k in extra) e[k] = extra[k]; ev.push(e); }
  function find(lights, id) { for (var i = 0; i < (lights || []).length; i++) if (lights[i].id === id) return lights[i]; return null; }
  function target(s, L, ev) { s.light = { id: L.id, kind: L.kind }; s.lost = 0; go(s, 'drawn', ev, { light: L.id, kind: L.kind }); }

  function step(s, C, dt, inp, rng) {
    var ev = [], i = inp || {}, lights = i.lights || [], fires = i.fires || [];
    s.swarmingPlayer = false; s.swarmingPirate = null;
    if (s.state === 'dead' || s.state === 'eaten') return ev;
    // Snatched by a Centipede it flies too close to (R549)
    if (FLYING[s.state] && i.centipedeNear) { s.light = null; go(s, 'eaten', ev); return ev; }
    // Fire: remember every fire it has fled while that fire still burns; flee one that is close (R548)
    var near = null, far = true, live = {};
    for (var f = 0; f < fires.length; f++) {
      live[fires[f].id] = 1;
      if (fires[f].dist < C.fleeRange && (!near || fires[f].dist < near.dist)) near = fires[f];
      if (fires[f].dist < C.fleeClear) far = false;
    }
    for (var id in s.shun) if (!live[id]) delete s.shun[id];   // that fire went out
    if (near) {
      s.shun[near.id] = 1; s.fleeFrom = near.id;
      if (s.state !== 'fleeing') { s.light = null; go(s, 'fleeing', ev, { from: near.id }); }
      return ev;
    }
    if (s.state === 'fleeing') {
      if (!far) return ev;                                       // keeps going until every fire is well behind it
      s.fleeFrom = null; s.state = 'returning';
    }
    var pick = pickLight(C, lights, s.shun);
    // 2026-11-20 (Laurent, R937): calm (resting, wandering, returning) with no light to go to, inside a cigarette's smoke
    // (inp.smokeRepel): off to a wall away from it at its wandering pace (R931); the game picks the spot ('wandering' with away)
    if (CALM[s.state] && !pick && i.smokeRepel && !(s.state === 'wandering' && s.smokeAway)) { s.smokeAway = true; s.light = null; go(s, 'wandering', ev, { away: true }); return ev; }
    if (s.state !== 'wandering') s.smokeAway = false;
    switch (s.state) {
      case 'resting':
        if (pick) { target(s, pick, ev); break; }
        s.restT -= dt;
        if (s.restT <= 0) go(s, 'wandering', ev);                // off to another random wall
        break;
      case 'returning':
      case 'wandering':
        if (pick) { target(s, pick, ev); break; }
        if (i.onWall) { s.light = null; s.smokeAway = false; s.restT = restTime(C, rng); go(s, 'resting', ev); }
        break;
      case 'drawn':
      case 'swarming':
        // Your flashlight takes over from any other light it was after
        if (pick && pick.kind === 'player' && s.light.kind !== 'player') { target(s, pick, ev); ev.push({ type: 'switch' }); }
        var L = find(lights, s.light.id);
        if (L && draws(C, L, s.shun)) {
          s.lost = 0;
          var arrive = arriveDist(C, L.kind);
          if (s.state === 'drawn' && L.dist <= arrive + C.arriveSlack) go(s, 'swarming', ev, { light: L.id, kind: L.kind });
          else if (s.state === 'swarming' && L.dist > arrive + 2 * C.arriveSlack) go(s, 'drawn', ev, { light: L.id, kind: L.kind });
        } else {
          s.lost += dt;
          if (s.lost >= C.loseAfter) {                            // its light is gone: another one, or back to a wall (R536)
            if (pick) target(s, pick, ev);
            else { s.light = null; s.lost = 0; go(s, 'returning', ev); }
          }
        }
        break;
    }
    if (s.state === 'swarming') {
      s.orbit += C.orbitSpeed * s.spin * dt;
      if (s.light.kind === 'player') s.swarmingPlayer = true;
      if (s.light.kind === 'pirate') s.swarmingPirate = s.light.id;
    }
    return ev;
  }

  // Where it hangs round light L: inside a beam 1 to 3 m ahead (each Moth its own spot), or on a circle round a flare or lamp
  function hoverPoint(C, s, L) {
    if (beamKind(L.kind)) {
      var h = C.hover[L.kind], d = h.min + (h.max - h.min) * s.hoverK;
      var a = s.side * C.beamFill * (L.half || 0), ca = Math.cos(a), sa = Math.sin(a);
      var dx = L.fx * ca - L.fz * sa, dz = L.fx * sa + L.fz * ca;
      return { x: L.x + dx * d, y: L.y + Math.tan(s.up * C.beamFill * (L.half || 0)) * d, z: L.z + dz * d };
    }
    var r = (C.hover[L.kind] || C.hover.lamp).radius; // 'smoke' (a PER4M, 2026-11-20): round your head
    return { x: L.x + Math.cos(s.orbit) * r, y: L.y, z: L.z + Math.sin(s.orbit) * r };
  }

  // ---- Battery ----
  // Drain multiplier for your flashlight: x(1 + 0.3 per Moth swarming you): 2 Moths 1.6x, 3 Moths 1.9x (R538)
  function drain(C, swarming) { return 1 + C.drainPerMoth * Math.max(0, swarming || 0); }
  function countSwarming(moths) { var n = 0; for (var i = 0; i < moths.length; i++) if (moths[i].swarmingPlayer) n++; return n; }

  // ---- Others ----
  // Keeps clear of Astropods, going round them (R542)
  function tooNearPod(C, dist) { return dist < C.podClear; }
  // Within a Centipede's reach (the game passes centipedeNear to step; only a Centipede up on a ceiling or wall counts, R549)
  function inReach(C, dist, centOnSurface) { return !!centOnSurface && dist <= C.centipedeReach; }

  // ---- Damage ----
  // Any hit kills (R539). how: 'round' | 'melee' | 'thrown' | 'fire' ... Returns true if it died now.
  function kill(s, ev, how) {
    if (s.state === 'dead' || s.state === 'eaten') return false;
    s.state = 'dead'; s.light = null; s.swarmingPlayer = false; s.swarmingPirate = null;
    if (ev) ev.push({ type: 'dead', how: how || 'hit', dust: true });   // a burst of dust, no loot (R544, R545)
    return true;
  }
  // A round's path: o = origin, d = unit direction, maxT = where it stops (a wall or an enemy). It kills every Moth
  // whose hit sphere it crosses and flies on (R551). moths = [{ x, y, z }]; returns the indexes hit, nearest first.
  function rayHits(C, o, d, maxT, moths) {
    var out = [], r2 = C.hitRadius * C.hitRadius;
    for (var i = 0; i < moths.length; i++) {
      var m = moths[i], px = m.x - o.x, py = m.y - o.y, pz = m.z - o.z;
      var t = px * d.x + py * d.y + pz * d.z;
      if (t < 0 || t > maxT) continue;
      var qx = px - d.x * t, qy = py - d.y * t, qz = pz - d.z * t;
      if (qx * qx + qy * qy + qz * qz <= r2) out.push({ i: i, t: t });
    }
    out.sort(function (a, b) { return a.t - b.t; });
    return out.map(function (h) { return h.i; });
  }
  // A melee swing (R539): every Moth within reach (plus its hit sphere) and inside the swing's arc, at any height
  // in reach. yaw as the player's (forward = -sin(yaw), -cos(yaw)). Returns the indexes.
  function swingHits(C, o, yaw, reach, arcDeg, moths) {
    var out = [], fx = -Math.sin(yaw), fz = -Math.cos(yaw), cosHalf = Math.cos(arcDeg / 2 * Math.PI / 180), R = reach + C.hitRadius;
    for (var i = 0; i < moths.length; i++) {
      var m = moths[i], dx = m.x - o.x, dy = m.y - o.y, dz = m.z - o.z, flat = Math.sqrt(dx * dx + dz * dz);
      if (dx * dx + dy * dy + dz * dz > R * R) continue;
      if (flat > 1e-6 && (dx * fx + dz * fz) / flat < cosHalf) continue;
      out.push(i);
    }
    return out;
  }

  // ---- Pirates ----
  // A swarmed Pirate swats one Moth within range about every C.pirateSwat.every s, between shots, and never shoots them (R550, R561).
  function swatCreate() { return { t: 0 }; }
  function swatStep(C, sw, dt, nearCount) {
    if (!nearCount) { sw.t = 0; return false; }
    sw.t += dt;
    if (sw.t >= C.pirateSwat.every) { sw.t -= C.pirateSwat.every; return true; }
    return false;
  }
  // Which one it swats: the nearest within range; dists = distance of each Moth to the Pirate. Index or -1.
  function swatPick(C, dists) {
    var best = -1;
    for (var i = 0; i < dists.length; i++) if (dists[i] <= C.pirateSwat.range && (best < 0 || dists[i] < dists[best])) best = i;
    return best;
  }

  // ---- Spawning ----
  function startCount(C, rng) { var S = C.spawn; return Math.min(S.perZoneMax, S.perZoneMin + Math.floor((rng || Math.random)() * (S.perZoneMax - S.perZoneMin + 1))); }
  // One respawn a minute while fewer than the cap are alive (R535). sp = { t } from spawnCreate.
  function spawnCreate(C) { return { t: C.spawn.every }; }
  function spawnStep(C, sp, dt, alive) {
    sp.t -= dt;
    if (sp.t > 0) return false;
    sp.t += C.spawn.every;
    return alive < C.spawn.cap;
  }
  // A wall spot in a Moth zone: spots = [{ x, z, zone, visible }]; out of your sight and at least C.spawn.minDist away. null if none.
  function pickSpot(C, spots, px, pz, rng) {
    var m = C.spawn.minDist;
    var ok = spots.filter(function (p) { var dx = p.x - px, dz = p.z - pz; return !p.visible && dx * dx + dz * dz >= m * m; });
    if (!ok.length) return null;
    return ok[Math.min(ok.length - 1, Math.floor((rng || Math.random)() * ok.length))];
  }
  // The Intensity Director never counts them (R543)
  function threat() { return 0; }

  return { draws: draws, pickLight: pickLight, arriveDist: arriveDist, create: create, step: step, hoverPoint: hoverPoint,
    drain: drain, countSwarming: countSwarming, tooNearPod: tooNearPod, inReach: inReach, kill: kill, rayHits: rayHits,
    swingHits: swingHits, swatCreate: swatCreate, swatStep: swatStep, swatPick: swatPick, startCount: startCount,
    spawnCreate: spawnCreate, spawnStep: spawnStep, pickSpot: pickSpot, threat: threat };
})();
