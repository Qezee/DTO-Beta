// Stalker rules (Moondocks, moondocks-blackouts-stalkers-build-plan.md B3): pure logic, no graphics. Numbers: CONFIG.stalkers.rules
// (C below), HP and armour CONFIG.stalkers.hp / .armour. The game (stalkers.js, B4) moves them, finds walls, and feeds each step:
//
//   inp = {
//     prey:   [{ id, kind: 'player' | 'pirate' | 'astropod', dist (m), seen (in line of sight), lit (carries a light), heard (a noise of it reached
//               this Stalker this step), alive }],
//     lights: [{ kind: 'player' | 'gun' | 'pirate' | 'flare' | 'lightstick' | 'torch' | 'welder' | 'nightVision' | 'muzzle' | 'lamp',
//               dist, range (the light's own reach), clear (nothing in between), hits (its beam or glow covers this Stalker) }],
//     wallDist (m to the nearest wall it can burrow into), burrowShorter (StalkerRules.wantBurrow says the wall beats the walk to its prey),
//     arrived (an arriving Stalker reached the Mine Entrance), atGoal (a retreat walk reached its 8 m), powerBack (the blackout ended)
//   }
// and reads back s.state, s.hidden (inside a wall: shots do not reach it), StalkerRules.speed(), and the events step returns:
//   notice (an Astropod), howl (the hunt howl: the pack's prey), join (called by the howl), bite { target, damage }, retreat, dig { why },
//   emerge, eat, preyLost, leave, gone, hurtHowl (from hurt), dead.
// A pack (createPack) is shared by its three: the prey they all hunt (R2049) and the enrage timer (R2051). packStep once a frame.
//
// States: arrive (up the tunnel and the Incline, R2046), prowl, howl, hunt, bite, eat (an Astropod it killed), retreat (from a light),
//   burrow (dig, inside, out; why: reach, retreat, prowl, leave), leave (the power is back: to the nearest wall), gone, dead.
var StalkerRules = (function () {
  var PEOPLE = { player: 1, pirate: 1 };
  var NOTICING = { arrive: 1, prowl: 1, eat: 1, hunt: 1, bite: 1 };   // states where a newly noticed player or Pirate counts
  var FEARS = { arrive: 1, prowl: 1, howl: 1, hunt: 1, bite: 1, eat: 1 }; // states a light can turn it back from

  function createPack(ids) { return { ids: (ids || []).slice(), prey: null, rageT: 0, howls: 0 }; }
  function packStep(pack, dt) { pack.rageT = Math.max(0, pack.rageT - dt); }
  function enraged(pack) { return !!pack && pack.rageT > 0; }

  function create(id, hp) {
    return { id: id, state: 'arrive', arrived: false, t: 0, hp: hp, prey: null, biting: false, lostT: 0, biteT: 0, prowlT: 0,
      burrow: null, retreatDark: 0, hidden: false, huntRef: null };
  }

  // B5 2026-11-30: until it has reached the Mine Entrance once, a Stalker that would prowl (after eating an Astropod, losing its prey or
  // backing off) walks on up instead; prowling only picks rooms on its own floor, so a pack that ate on the way stayed by the Mine Gate
  function go(s, st, ev, extra) { if (st === 'prowl' && s.arrived === false) st = 'arrive'; s.state = st; s.t = 0; var e = { type: st }; for (var k in extra) e[k] = extra[k]; if (ev) ev.push(e); }
  function find(list, ref) { if (!ref) return null; for (var i = 0; i < (list || []).length; i++) if (list[i].id === ref.id && list[i].kind === ref.kind) return list[i]; return null; }

  // R2048: it notices prey it hears, or sees within 4 m (12 m if the prey carries a light)
  function sightRange(C, p) { return p.lit ? C.sight.lit : C.sight.dark; }
  function noticed(C, p) { return p.alive !== false && (!!p.heard || (!!p.seen && p.dist <= sightRange(C, p))); }

  // R2056 (Laurent): the player and Pirates first, the nearest one noticed; an Astropod only while none is
  function pickPrey(C, prey) {
    var best = null, bestA = null;
    (prey || []).forEach(function (p) {
      if (!noticed(C, p)) return;
      if (PEOPLE[p.kind]) { if (!best || p.dist < best.dist) best = p; }
      else if (p.kind === 'astropod' && C.astropods) { if (!bestA || p.dist < bestA.dist) bestA = p; }
    });
    return best || bestA;
  }

  // R2052: is it in a light that turns it back? Its kind counts, nothing in between, the beam or glow on it, within range
  function inLight(C, lights) {
    for (var i = 0; i < (lights || []).length; i++) {
      var L = lights[i], lim = C.lights[L.kind];
      if (lim == null || !L.clear || !L.hits) continue;
      if (L.dist <= (lim > 0 ? lim : (L.range != null ? L.range : Infinity))) return true;
    }
    return false;
  }
  // R2050, R2051, R2064: a light turns it back unless the pack is enraged or it is biting
  function fearsLight(s, pack) { return !enraged(pack) && !s.biting; }

  function speed(s, pack, C) {
    var V = C.speed;
    switch (s.state) {
      case 'arrive': case 'prowl': return V.prowl;
      case 'hunt': case 'bite': return enraged(pack) ? V.enraged : V.hunt;
      case 'retreat': return V.retreat;
      case 'leave': return V.leave;
      default: return 0; // howl, eat, burrow, gone, dead
    }
  }
  function biteEvery(pack, C) { return C.bite.every / (enraged(pack) ? C.rage.biteRate : 1); }

  // The prey it is after right now: the pack's (a player or Pirate, R2049), else its own Astropod (R2063)
  function targetRef(s, pack) { return pack.prey || s.prey; }

  function startBurrow(s, why, ev) {
    s.burrow = { why: why, phase: 'dig', t: 0, exit: null };
    go(s, 'burrow', ev, { why: why });
    ev[ev.length - 1].type = 'dig';
  }
  // The game says where it comes out (StalkerRules.burrowExit), right after the 'dig' event
  function setExit(s, exit) { if (s.burrow) s.burrow.exit = exit; }

  function backToWork(s, pack) {
    var ref = targetRef(s, pack);
    if (ref) go(s, 'hunt', null); else go(s, 'prowl', null);
  }

  // One step. Returns the events of this step.
  function step(s, pack, C, dt, inp) {
    var ev = []; inp = inp || {};
    if (s.state === 'dead' || s.state === 'gone') return ev;
    s.t += dt; s.biteT = Math.max(0, s.biteT - dt);

    // R2045 A: the power is back: every Stalker makes for the nearest wall and burrows away, enraged or not
    if (inp.powerBack && s.state !== 'leave' && !(s.state === 'burrow' && s.burrow.why === 'leave')) {
      s.prey = null; s.biting = false; s.hidden = false;
      go(s, 'leave', ev);
    }
    if (s.state === 'leave') {
      if ((inp.wallDist != null && inp.wallDist <= C.burrow.wallReach) || s.t >= C.leaveWithin) startBurrow(s, 'leave', ev);
      return ev;
    }

    // Burrowing: dig, inside (out of reach of shots), out; leaving ends inside the wall
    if (s.state === 'burrow') {
      var B = s.burrow, BC = C.burrow; B.t += dt;
      if (B.phase === 'dig' && B.t >= BC.dig) { B.phase = 'inside'; B.t -= BC.dig; s.hidden = true; }
      if (B.phase === 'inside' && B.t >= BC.inside) {
        if (B.why === 'leave') { s.hidden = false; go(s, 'gone', ev); return ev; }
        B.phase = 'out'; B.t -= BC.inside; s.hidden = false; ev.push({ type: 'emerge', exit: B.exit });
      }
      if (B.phase === 'out' && B.t >= BC.out) {
        var why = B.why; s.burrow = null;
        if (why === 'retreat') { go(s, 'retreat', null); s.retreatDark = 0; }
        else backToWork(s, pack);
      }
      return ev;
    }

    var ref = targetRef(s, pack), tgt = find(inp.prey, ref);

    // The prey is dead or gone from the map: the pack drops it and prowls (R2049: "until it dies")
    if (ref && (!tgt || tgt.alive === false)) {
      var killedAstro = s.prey && s.prey === ref && tgt && tgt.alive === false && (s.state === 'bite' || s.state === 'hunt');
      if (pack.prey === ref) pack.prey = null; else s.prey = null;
      s.biting = false; s.lostT = 0;
      if (killedAstro) { s.prey = null; go(s, 'eat', ev); return ev; }        // R2056: it eats the Astropod it killed
      ev.push({ type: 'preyLost' });
      if (s.state !== 'retreat') go(s, 'prowl', null);
      ref = targetRef(s, pack); tgt = find(inp.prey, ref);
    }
    // Another of the pack saw the prey die first: nothing left to hunt
    if (!ref && (s.state === 'hunt' || s.state === 'bite' || s.state === 'howl')) { s.biting = false; go(s, 'prowl', null); }

    // R2050: "once biting" ends when the prey gets away (out of reach for loseAfter s)
    if (s.biting) {
      if (tgt && tgt.dist <= C.bite.reach + C.bite.slack) s.lostT = 0;
      else { s.lostT += dt; if (s.lostT >= C.bite.loseAfter) { s.biting = false; s.lostT = 0; } }
    }

    // R2052, R2053: a light on it turns it back (unless enraged or biting)
    var lit = inLight(C, inp.lights);
    if (s.state === 'retreat') {
      if (lit && !fearsLight(s, pack)) { backToWork(s, pack); }
      else {
        s.retreatDark = lit ? 0 : s.retreatDark + dt;
        if (s.retreatDark >= C.retreat.wait) backToWork(s, pack);
        return ev;
      }
    }
    if (lit && FEARS[s.state] && fearsLight(s, pack)) {
      s.retreatDark = 0;
      // The light gives its holder away: a player or Pirate it notices becomes the pack's prey (the howl) before it backs off, so it
      // comes back for them after the dark wait (R2053: "the prey is kept")
      if (!pack.prey && NOTICING[s.state]) {
        var lp = pickPrey(C, inp.prey);
        if (lp && PEOPLE[lp.kind]) { s.prey = null; pack.prey = { id: lp.id, kind: lp.kind }; pack.howls++; s.huntRef = pack.prey; ev.push({ type: 'howl', target: { id: lp.id, kind: lp.kind } }); }
      }
      if (inp.wallDist != null && inp.wallDist <= C.retreat.burrowWithin) startBurrow(s, 'retreat', ev);
      else go(s, 'retreat', ev);
      return ev;
    }

    // Called by the hunt howl: drop whatever it was doing (an Astropod too) and hunt the pack's prey (R2049)
    if (pack.prey && s.prey) { s.prey = null; }
    if (pack.prey && (s.state === 'arrive' || s.state === 'prowl' || s.state === 'eat' || ((s.state === 'hunt' || s.state === 'bite') && s.huntRef !== pack.prey))) {
      s.huntRef = pack.prey; s.biting = false; s.lostT = 0; go(s, 'hunt', ev, { joined: true }); ev[ev.length - 1].type = 'join';
      ref = pack.prey; tgt = find(inp.prey, ref);
    }

    // Noticing: a player or Pirate starts the hunt howl when the pack has no prey; an Astropod is hunted by the one that found it
    if (!pack.prey && NOTICING[s.state]) {
      var pick = pickPrey(C, inp.prey);
      if (pick && PEOPLE[pick.kind]) {
        s.prey = null; s.biting = false;
        pack.prey = { id: pick.id, kind: pick.kind }; pack.howls++; s.huntRef = pack.prey;
        go(s, 'howl', ev, { target: { id: pick.id, kind: pick.kind } });
        return ev;
      }
      if (pick && !s.prey && s.state !== 'eat') {
        s.prey = { id: pick.id, kind: pick.kind }; s.huntRef = s.prey;
        go(s, 'hunt', ev, { target: { id: pick.id, kind: pick.kind } }); ev[ev.length - 1].type = 'notice';
        return ev;
      }
    }

    switch (s.state) {
      case 'arrive':
        if (inp.arrived) { s.arrived = true; go(s, 'prowl', null); }
        break;
      case 'howl':
        if (s.t >= C.howlTime) go(s, 'hunt', null);
        break;
      case 'eat':
        if (s.t >= C.eat.time) go(s, 'prowl', null);
        break;
      case 'prowl':
        s.prowlT += dt;
        if (s.prowlT >= C.burrow.prowlEvery && inp.wallDist != null && inp.wallDist <= C.burrow.wallReach) { s.prowlT = 0; startBurrow(s, 'prowl', ev); }
        break;
      case 'hunt':
        if (!tgt) break;
        if (tgt.dist <= C.bite.reach) { go(s, 'bite', null); biteNow(s, pack, C, tgt, ev); }
        else if (inp.burrowShorter && inp.wallDist != null && inp.wallDist <= C.burrow.wallReach) startBurrow(s, 'reach', ev);
        break;
      case 'bite':
        if (!tgt || tgt.dist > C.bite.reach + C.bite.slack) { go(s, 'hunt', null); break; }
        biteNow(s, pack, C, tgt, ev);
        break;
    }
    return ev;
  }

  function biteNow(s, pack, C, tgt, ev) {
    if (s.biteT > 0) return;
    s.biteT = biteEvery(pack, C); s.biting = true; s.lostT = 0;
    ev.push({ type: 'bite', target: { id: tgt.id, kind: tgt.kind }, damage: C.bite.damage });
  }

  // A hit on a Stalker. Inside a wall nothing reaches it (R2054). Any hurt enrages the whole pack for rage.time s, a new one restarts it
  // (R2051), and it lets out the hurt howl. Returns { damage, dead, howl } (damage 0 when it did not land).
  function hurt(s, pack, dmg, C) {
    if (s.state === 'dead' || s.state === 'gone' || s.hidden || !(dmg > 0)) return { damage: 0, dead: s.state === 'dead', howl: false };
    s.hp -= dmg; pack.rageT = C.rage.time;
    if (s.hp <= 0) { s.hp = 0; s.hidden = false; s.burrow = null; go(s, 'dead', null); return { damage: dmg, dead: true, howl: true }; }
    if (s.state === 'retreat') go(s, targetRef(s, pack) ? 'hunt' : 'prowl', null); // enraged: the light no longer holds it back
    return { damage: dmg, dead: false, howl: true };
  }

  // R2049 "burrowing through walls when that is shorter than walking": walk (m along the route), straight (m in a line to the prey),
  // wallDist (m to the wall on that line). True when the wall saves at least margin s.
  function wantBurrow(C, walk, straight, wallDist, speedNow) {
    var v = Math.max(0.1, speedNow), B = C.burrow;
    var tWalk = walk / v, tBurrow = wallDist / v + B.dig + B.inside + B.out + Math.max(0, straight - wallDist - B.through - B.outIn) / v;
    return tBurrow + B.margin < tWalk;
  }

  // Where a burrow comes out (R1625, R2054). at = { x, z, floor, space (id), nx, nz (out of its room through the wall) } for a wall, or
  // at.dir 'up' / 'down' for the ceiling or floor. geo = { spaceAt(floor, x, z) -> { id, kind } | null, hole(floor, x, z) -> true over a
  // stair hole, a lift car or a gantry void, rectOf(spaceId) -> { x0, x1, z0, z1 } }. along: +1 / -1, which way along the wall.
  // Returns { kind: 'across' | 'above' | 'below' | 'along', space, floor, x, z }.
  function burrowExit(C, at, geo, along) {
    var B = C.burrow;
    function ok(f, x, z) {
      var sp = geo.spaceAt(f, x, z);
      if (!sp || B.noKinds.indexOf(sp.kind) >= 0 || (geo.hole && geo.hole(f, x, z))) return null;
      return sp;
    }
    if (at.dir === 'up' || at.dir === 'down') {
      var f2 = at.floor + (at.dir === 'up' ? 1 : -1), sv = ok(f2, at.x, at.z);
      if (sv) return { kind: at.dir === 'up' ? 'above' : 'below', space: sv.id, floor: f2, x: at.x, z: at.z };
      return alongOf(at, { nx: 1, nz: 0 }, along);
    }
    var px = at.x + at.nx * B.through, pz = at.z + at.nz * B.through, sp = ok(at.floor, px, pz);
    if (sp && sp.id !== at.space) {
      var ox = at.x + at.nx * (B.through + B.outIn), oz = at.z + at.nz * (B.through + B.outIn);
      var so = ok(at.floor, ox, oz);
      return so && so.id === sp.id ? { kind: 'across', space: sp.id, floor: at.floor, x: ox, z: oz } : { kind: 'across', space: sp.id, floor: at.floor, x: px, z: pz };
    }
    return alongOf(at, at, along);

    // No room beyond: back out in the same room, further along the wall (and a little off it), kept inside the room
    function alongOf(a, n, sign) {
      var sg = sign < 0 ? -1 : 1, tx = -n.nz * sg, tz = n.nx * sg, m = 0.6;
      var x = a.x + tx * B.along - (n.nx || 0) * B.wallReach, z = a.z + tz * B.along - (n.nz || 0) * B.wallReach;
      var r = geo.rectOf ? geo.rectOf(a.space) : null;
      if (r) { x = Math.min(r.x1 - m, Math.max(r.x0 + m, x)); z = Math.min(r.z1 - m, Math.max(r.z0 + m, z)); }
      return { kind: 'along', space: a.space, floor: a.floor, x: x, z: z };
    }
  }

  return { createPack: createPack, packStep: packStep, enraged: enraged, create: create, step: step, hurt: hurt, speed: speed,
    pickPrey: pickPrey, noticed: noticed, sightRange: sightRange, inLight: inLight, fearsLight: fearsLight, setExit: setExit,
    wantBurrow: wantBurrow, burrowExit: burrowExit, biteEvery: biteEvery };
})();
