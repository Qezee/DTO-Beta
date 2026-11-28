// Leeches in the game (milestone L3, 2026-11-17). Design: brief v1.63 section 4, Leeches (R583 to R598).
// Rules: rules/leech.js (LeechRules). Model: CentipedeModel variant 'leech'. Motion: anim/leech-anim.js.
// Numbers: CONFIG.leeches (rules, game, anim). They live in the Shallow water hazards (LEVEL.hazards type 'flood'),
// each in its own room's water, swim under the murk, hunt bodies wading in their water, and wind round a leg.
//
// Leeches.update(dt, ctx)  ctx: { player, view, los(ax, ay, az, bx, by, bz), noSpawn, pirates: [pirate objects],
//                                 hurtPirate(p, dmg, kind) -> killed }
// Leeches.targets()         hit spheres for guns and melee ({ id, leech, spheres })
// Leeches.hit(l, dmg, part, kind, src) -> killed. Fire on a coiled one and electricity make it let go (R593, R597).
// Leeches.onPlayer()        how many hold your legs (grabbing or coiled); playerDps(), speedMul()
var Leeches = (function () {
  var scene = null, list = [], mats = null, nextId = 1, sp = { t: 0 }, debugOn = false, lastEv = [], env = null;
  var heard = { leechSwim: 0, leechGrab: 0, leechBite: 0, leechDie: 0 }; // L4: cues played (for checks)
  function C() { return CONFIG.leeches; }
  function G() { return CONFIG.leeches.game; }
  var V = function (x, y, z) { return new THREE.Vector3(x, y, z); };
  function sm(k) { k = Math.max(0, Math.min(1, k)); return k * k * (3 - 2 * k); }

  function floods() { return (LEVEL.hazards || []).filter(function (h) { return h.type === 'flood' && !h.deep; }); } // 2026-11-27 (R1687): no Leeches in deep water
  function inFlood(f, x, z) { return HazardRules.inside(f, x, z); }
  function randomIn(f, rand) {
    for (var i = 0; i < 30; i++) {
      var r = f.parts[Math.floor(rand() * f.parts.length) % f.parts.length], m = 0.4;
      var x = r.x0 + m + (r.x1 - r.x0 - 2 * m) * rand(), z = r.z0 + m + (r.z1 - r.z0 - 2 * m) * rand();
      if (inFlood(f, x, z)) return { x: x, z: z };
    }
    return null;
  }

  function init(sc) { scene = sc; }
  // L4 (2026-11-17): a sound at the Leech's head, heard by you within range (CONFIG.leeches.game.sound)
  function cue(l, name, range, v) {
    if (typeof Sfx === 'undefined' || !Sfx[name] || !env || !env.player) return;
    var p = l.model.userData.head.position, pl = env.player;
    if (Math.hypot(p.x - pl.x, p.z - pl.z) > range) return;
    heard[name] = (heard[name] || 0) + 1;
    Sfx.from({ x: p.x, z: p.z }, range)[name](v == null ? 1 : v);
  }
  function tells(l, dt, moved) {
    var S = G().sound, s = l.s;
    if (s.state === 'swim' || s.state === 'hunt' || s.state === 'flee') {
      l.biteT = 0;
      if (!moved) { l.swimT = Math.min(l.swimT || 0, 0.1); return; } // floating still: silent, the next stroke comes as it sets off
      var hunt = s.state === 'hunt';
      l.swimT = (l.swimT || 0) - dt;
      if (l.swimT <= 0) { l.swimT = (hunt ? S.huntEvery : S.swimEvery) * (0.9 + Math.random() * 0.2); cue(l, 'leechSwim', S.swimRange, hunt ? S.huntVol : 1); }
    } else if (s.state === 'coiled') {
      l.biteT = (l.biteT || 0) - dt;
      if (l.biteT <= 0 && s.t >= S.firstBite) { l.biteT = S.biteEvery * (0.9 + Math.random() * 0.2); cue(l, 'leechBite', S.biteRange); }
    }
  }
  function clear() { list.forEach(function (l) { if (scene) scene.remove(l.model); }); list = []; }
  function reset() { clear(); sp = { t: 0 }; nextId = 1; }

  function make(f, x, z, heading) {
    if (!mats) mats = CentipedeModel.mats();
    var M = C().model, model = CentipedeModel.make(null, { variant: 'leech', size: M.size, scythe: M.scythe, mats: mats });
    model.traverse(function (o) { if (o.isMesh) o.castShadow = false; });
    var s = LeechRules.create(C(), nextId++, x, z, heading);
    var l = { id: s.id, s: s, flood: f, model: model, trail: [], dist: 0, spheres: [], wrap: null, stabT: 0, deadT: 0, last: null };
    var L = model.userData.length + 0.4, hx = Math.sin(heading), hz = Math.cos(heading);
    for (var d = 0; d <= L; d += 0.04) l.trail.push({ x: x - hx * d, z: z - hz * d });
    model.userData.hostile = true; if (scene) scene.add(model); // 2026-11-21: Apex Sight outline
    list.push(l);
    pose(l, 0);
    if (debugOn) console.log('[leech ' + l.id + '] spawned in ' + (f.label || f.id));
    return l;
  }
  // R586: a random Shallow water room, at least spawnMinDist from you
  function spawnAt(f, player) {
    var all = f ? [f] : floods(); if (!all.length) return null;
    for (var i = 0; i < 20; i++) {
      var ff = all[Math.floor(Math.random() * all.length) % all.length], p = randomIn(ff, Math.random);
      if (!p) continue;
      if (player && !f && Math.hypot(p.x - player.x, p.z - player.z) < C().rules.spawnMinDist) continue;
      return make(ff, p.x, p.z, Math.random() * Math.PI * 2);
    }
    return null;
  }
  // Debug: in the water you stand in (or the nearest), a few metres ahead
  function spawnInFront(player, dist) {
    var f = Hazards.floodUnder(player) || floods()[0]; if (!f) return null;
    var fx = -Math.sin(player.yaw), fz = -Math.cos(player.yaw);
    for (var d = dist || 4; d >= 0.8; d -= 0.4) {
      var x = player.x + fx * d, z = player.z + fz * d;
      if (inFlood(f, x, z)) return make(f, x, z, Math.atan2(-fx, -fz));
    }
    var p = randomIn(f, Math.random); return p ? make(f, p.x, p.z, 0) : null;
  }

  // ---- Bodies it can grab: you and Pirates (R589), legs to each side ----
  function legsOf(x, z, yaw) {
    var sx = Math.cos(yaw), sz = -Math.sin(yaw), o = G().legSide;
    return { L: { x: x - sx * o, z: z - sz * o }, R: { x: x + sx * o, z: z + sz * o } };
  }
  function bodies(ctx) {
    var out = [], pl = ctx.player;
    if (pl && pl.hp > 0) { // 2026-11-27: your standing legs are CONFIG.playerLegs.stand.back behind your eye; the Leech wraps the shin you see
      var SB = CONFIG.playerLegs && CONFIG.playerLegs.stand, bk = SB && SB.on && !pl.seat ? SB.back : 0, lx = pl.x + Math.sin(pl.yaw) * bk, lz = pl.z + Math.cos(pl.yaw) * bk;
      out.push({ key: 'player', x: pl.x, z: pl.z, y: pl.y || 0, yaw: pl.yaw, legs: legsOf(lx, lz, pl.yaw), ref: pl, eye: Player.eyeHeight(pl) });
    }
    (ctx.pirates || []).forEach(function (p) {
      if (p.hp > 0) out.push({ key: 'pirate' + p.id, x: p.x, z: p.z, y: p.y || 0, yaw: p.yaw || 0, legs: legsOf(p.x, p.z, p.yaw || 0), ref: p, eye: 1.5, pirate: true });
    });
    return out;
  }

  // ---- Update ----
  var losT = 0, seenCache = {};
  // Mothmaggots (2026-11-22, Laurent, R1220; src/larvae.js): a swimming Leech goes for one within CONFIG.larvae.maggots.leechRange
  // in its own water and snaps it up with its head within game.leechSnap; then a short pause (maggots.eatTime). Seeing you wading
  // comes first: LeechRules.step switches it to hunting before this runs. It gains nothing (R1212).
  function mothMeal(l, dt, ctx) {
    var s = l.s, LG = CONFIG.larvae.game, m = l.meal && ctx.larvae.isAlive(l.meal) ? l.meal : null;
    if (!m) { l.mealCheck = (l.mealCheck || 0) - dt; if (l.mealCheck <= 0) { l.mealCheck = 0.5; m = ctx.larvae.leechPrey(s, l.flood); } }
    l.meal = m;
    if (!m) return;
    s.wx = m.x; s.wz = m.z; s.waitT = 0;
    if (Math.hypot(m.x - s.x, m.z - s.z) <= LG.leechSnap) {
      ctx.larvae.eat(m, 'leech ' + l.id); l.meal = null; s.waitT = CONFIG.larvae.maggots.eatTime;
      if (debugOn) console.log('[leech ' + l.id + '] ate a Mothmaggot');
    }
  }
  function update(dt, ctx) {
    env = ctx;
    var R = C().rules, all = bodies(ctx), held = {};
    all.forEach(function (b) { held[b.key] = { L: null, R: null }; });
    list.forEach(function (l) { if ((l.s.state === 'grab' || l.s.state === 'coiled') && held[l.s.prey]) held[l.s.prey][l.s.leg] = l.id; });
    losT -= dt; var doLos = losT <= 0; if (doLos) losT = 0.15;
    lastEv = [];
    list.forEach(function (l) {
      var s = l.s;
      if (s.state === 'dead') { l.deadT += dt; return; }
      var prey = all.map(function (b) {
        var wet = HazardRules.floodAt([l.flood], b.x, b.z, b.y) === l.flood, key = l.id + ':' + b.key, d = Math.hypot(b.x - s.x, b.z - s.z);
        if (doLos) seenCache[key] = wet && d <= R.sight && (!ctx.los || ctx.los(s.x, 0.4, s.z, b.x, b.eye, b.z));
        return { key: b.key, x: b.x, z: b.z, legs: b.legs, held: held[b.key], inWater: wet, seen: !!seenCache[key] };
      });
      var ev = [], px = s.x, pz = s.z;
      LeechRules.step(C(), s, dt, { water: function (x, z) { return inFlood(l.flood, x, z); }, prey: prey, rand: Math.random,
        wander: function (rand) { return randomIn(l.flood, rand); } }, ev);
      if (ctx.larvae && s.state === 'swim') mothMeal(l, dt, ctx); // 2026-11-22 (R1220): a Leech not hunting goes for Mothmaggots
      l.dist += Math.hypot(s.x - px, s.z - pz);
      ev.forEach(function (e) {
        lastEv.push(e);
        if (e.type === 'grab') { startWrap(l, all); cue(l, 'leechGrab', G().sound.grabRange); } // L4
        if (debugOn) console.log('[leech ' + l.id + '] ' + e.type + (e.prey ? ' ' + e.prey + ' ' + e.leg : '') + (e.why ? ' (' + e.why + ')' : ''));
      });
      if (s.state === 'swim' || s.state === 'hunt' || s.state === 'flee') { l.wrap = null; trail(l); }
      tells(l, dt, Math.hypot(s.x - px, s.z - pz) > 0.002); // L4 sounds
    });
    // Pirates with a Leech on a leg: hurt, slowed, they stab it (R589; CLAUDE numbers)
    (ctx.pirates || []).forEach(function (p) {
      var on = list.filter(function (l) { return l.s.state !== 'dead' && (l.s.state === 'coiled' || l.s.state === 'grab') && l.s.prey === 'pirate' + p.id; });
      p.leechMul = LeechRules.speedMul(on.length);
      if (!on.length) { p.leechStabT = 0; return; }
      var coiled = on.filter(function (l) { return l.s.state === 'coiled'; });
      if (coiled.length && ctx.hurtPirate) ctx.hurtPirate(p, LeechRules.dps(C(), coiled.length) * dt);
      p.leechStabT = (p.leechStabT || 0) + dt;
      if (p.leechStabT >= G().pirateStabEvery && p.hp > 0) { p.leechStabT = 0; hit(on[0], G().pirateStab, 'body', 'melee', { family: 'melee' }); }
    });
    // Spawning (R586)
    // 2026-11-26: on the run's first frame, the map's start Leeches (CONFIG.leeches.rules.spawn.atStart, e.g. Asclepius' Water Treatment)
    if (!sp.started) {
      sp.started = true;
      var mapId = sp.mapId = typeof MapPick !== 'undefined' && MapPick.current ? MapPick.current() : null;
      if (!ctx.noSpawn) LeechRules.atStart(C(), mapId, floods()).forEach(function (a) { for (var i = 0; i < a.n; i++) spawnAt(a.flood, null); });
    }
    if (!ctx.noSpawn && floods().length) {
      var alive = list.filter(function (l) { return l.s.state !== 'dead'; }).length;
      if (LeechRules.spawnStep(C(), sp, dt, alive, Math.random, sp.mapId)) spawnAt(null, ctx.player); // 2026-11-26: the map's own cap (spawn.capByMap)
    }
    // Poses; remove old bodies
    list.forEach(function (l) { pose(l, dt, all); });
    list = list.filter(function (l) { if (l.s.state === 'dead' && l.deadT > G().corpseTime) { if (scene) scene.remove(l.model); return false; } return true; });
  }

  // The head's trail (newest first), kept a little longer than the body
  function trail(l) {
    var s = l.s, t = l.trail, h = t[0];
    if (!h || Math.hypot(s.x - h.x, s.z - h.z) >= 0.03) t.unshift({ x: s.x, z: s.z });
    var len = 0, keep = l.model.userData.length + 0.5;
    for (var i = 1; i < t.length; i++) { len += Math.hypot(t[i].x - t[i - 1].x, t[i].z - t[i - 1].z); if (len > keep) { t.length = i + 1; break; } }
  }
  // Grabbed: a wrap round the leg in the body's own frame (axis at 0, 0), started where its head is, turning the way it swam
  function startWrap(l, all) {
    var s = l.s, b = null; all.forEach(function (q) { if (q.key === s.prey) b = q; });
    if (!b) return;
    var leg = b.legs[s.leg], dx = (l.trail[0] || s).x - leg.x, dz = (l.trail[0] || s).z - leg.z;
    var th = Math.atan2(dz, dx), hx = Math.sin(s.heading), hz = Math.cos(s.heading);
    var hand = (-Math.sin(th) * hx + Math.cos(th) * hz) >= 0 ? 1 : -1;
    // 2026-11-27 (Laurent: "Leech was invisible and unkillable" in The RIG's Pantry, sunk 3.2 m): the wrap is placed at the body's
    // feet (b.y, in pose), so its height is the water over those feet; it was the surface's own height, counted twice in a sunk room
    var m = l.model, fit = LeechAnim.wrapFit(m, C().anim.shin), y = LeechAnim.centreHeight(m, l.flood.depth - (b.y || 0));
    l.wrap = LeechAnim.wrapPath(V(0, 0, 0), { r: fit.r, pitch: fit.pitch, turns: C().anim.wrapTurns, y: y, hand: hand, at: th, runIn: m.userData.length + 0.3 });
    l.wrap.yaw0 = b.yaw; l.wrap.t = 0;
  }

  var mT = new THREE.Matrix4(), mR = new THREE.Matrix4();
  function pose(l, dt, all) {
    var s = l.s, m = l.model, U = m.userData, A = C().anim, t = (l.animT = (l.animT || 0) + dt);
    if (s.state === 'dead') {
      if (l.last) LeechAnim.place(m, l.last.path, l.last.sHead);
      m.position.y = -Math.min(0.5, l.deadT * G().sinkSpeed);
      LeechAnim.limbs(m, { t: 0, still: 1, scythe: 'hold', amt: 0, bite: 0, tuck: l.last && l.last.tuck || 0 });
      return;
    }
    m.position.y = 0;
    var path, sHead, lim;
    if ((s.state === 'grab' || s.state === 'coiled') && l.wrap) {
      var b = null; (all || []).forEach(function (q) { if (q.key === s.prey) b = q; });
      if (b) {
        var leg = b.legs[s.leg];
        mR.makeRotationY(b.yaw - l.wrap.yaw0); mT.makeTranslation(leg.x, b.y, leg.z).multiply(mR);
        l.wrap.world = l.wrap.path.moved(mT);
      }
      path = l.wrap.world || l.wrap.path;
      l.wrap.t += dt;
      var k = s.state === 'grab' ? 0 : sm(s.t / G().windTime);
      sHead = l.wrap.coilFrom + l.wrap.coilLen * k;
      lim = s.state === 'grab' ? { t: t, dist: l.dist, scythe: 'grip', amt: sm(s.t / 0.2), bite: 0.9 }
        : k < 1 ? { t: t, dist: l.dist + sHead, scythe: 'grip', amt: 1, bite: 0.6, tuck: k }
        : { t: t, still: 1, scythe: 'grip', amt: 1, bite: 0.5 + 0.5 * Math.abs(Math.sin(t * 6)), tuck: 1 };
    } else {
      var y = LeechAnim.centreHeight(m, l.flood.depth), tr = l.trail, frames = [];
      for (var i = tr.length - 1; i >= 0; i--) {
        var p = tr[i], q = tr[Math.max(0, i - 1)], r = tr[Math.min(tr.length - 1, i + 1)];
        var f = V(q.x - r.x, 0, q.z - r.z); if (f.lengthSq() < 1e-8) f.set(Math.sin(s.heading), 0, Math.cos(s.heading)); f.normalize();
        frames.push({ p: V(p.x, y, p.z), f: f, u: V(0, 1, 0) });
      }
      if (frames.length < 2) frames.push({ p: frames[0].p.clone().add(frames[0].f.clone().multiplyScalar(0.04)), f: frames[0].f.clone(), u: V(0, 1, 0) });
      path = CentipedeAnim.sampler(frames); sHead = path.len;
      var hunt = s.state === 'hunt';
      lim = { t: t, dist: l.dist * 1.6, still: s.waitT > 0 && s.state === 'swim' ? 1 : 0, scythe: hunt ? 'raise' : 'hold', amt: hunt ? 0.6 : 1, bite: 0.15 + 0.1 * Math.sin(t * 2) };
    }
    LeechAnim.place(m, path, sHead);
    LeechAnim.limbs(m, lim);
    l.last = { path: path, sHead: sHead, tuck: lim.tuck || 0 };
  }

  // ---- Combat ----
  function targets() {
    var out = [];
    list.forEach(function (l) {
      if (l.s.state === 'dead') return;
      var U = l.model.userData, r = U.bodyWidth * 0.5 * G().hitR * 2, sp2 = l.spheres;
      sp2.length = 0;
      sp2.push({ x: U.head.position.x, y: U.head.position.y, z: U.head.position.z, r: r * 1.2, part: 'head' });
      U.segs.forEach(function (sg) { var p = sg.bone.position; sp2.push({ x: p.x, y: p.y, z: p.z, r: r, part: 'body' }); });
      out.push({ id: 'leech' + l.id, leech: l, spheres: sp2 });
    });
    return out;
  }
  function isFire(kind, src) { return kind === 'burn' || kind === 'burnWall' || kind === 'stream' || !!(src && (src.family === 'fuel' || src.burns)); }
  function isShock(kind, src) { return kind === 'zap' || kind === 'shock' || kind === 'chain' || !!(src && src.waterShock); }
  // R595 to R597: no armour; fire reaches only a coiled one (a swimming one is under water); fire or electricity make it let go
  function hit(l, dmg, part, kind, src) {
    var s = l && l.s; if (!s || s.state === 'dead') return false;
    var held = s.state === 'grab' || s.state === 'coiled', fire = isFire(kind, src), shock = isShock(kind, src);
    if (fire && !held) return false;
    var dead = LeechRules.damage(s, dmg);
    if (dead) { cue(l, 'leechDie', G().sound.dieRange); if (debugOn) console.log('[leech ' + l.id + '] dead (' + kind + ')'); return true; } // L4
    var melee = kind === 'melee' || kind === 'smash' || !!(src && src.family === 'melee'); // 2026-11-28 (Laurent): one melee hit makes it let go (CONFIG.leeches.rules.meleeLetsGo)
    if (held && melee && C().rules.meleeLetsGo) { LeechRules.letGo(C(), s, null, 'melee'); l.wrap = null; resetTrail(l); if (debugOn) console.log('[leech ' + l.id + '] lets go (melee)'); return false; }
    if (held && (fire || shock)) { LeechRules.letGo(C(), s, null, fire ? 'fire' : 'shock'); l.wrap = null; resetTrail(l); if (debugOn) console.log('[leech ' + l.id + '] lets go (' + (fire ? 'fire' : 'shock') + ')'); }
    return false;
  }
  // After letting go, its trail restarts straight behind its head (it drops off the leg into the water)
  function resetTrail(l) {
    var s = l.s, U = l.model.userData, hx = Math.sin(s.heading), hz = Math.cos(s.heading);
    l.trail = []; for (var d = 0; d <= U.length + 0.4; d += 0.04) l.trail.push({ x: s.x - hx * d, z: s.z - hz * d });
  }
  // Every Leech in that water (the Arc's shock, a live cable): for the game's waterTargets / Hazards hooks
  function inWater(f) { return targets().filter(function (t) { return t.leech.flood === f; }); }
  function floodOf(l) { return l && l.s.state !== 'dead' ? l.flood : null; }

  // ---- What the game reads ----
  function holdingPlayer() { return list.filter(function (l) { return l.s.prey === 'player' && (l.s.state === 'grab' || l.s.state === 'coiled'); }); }
  function onPlayer() { return holdingPlayer().length; }
  function playerDps() { return LeechRules.dps(C(), holdingPlayer().filter(function (l) { return l.s.state === 'coiled'; }).length); }
  function speedMul() { return LeechRules.speedMul(onPlayer()); }

  function state() {
    return list.map(function (l) { return { id: l.id, state: l.s.state, hp: l.s.hp, x: +l.s.x.toFixed(2), z: +l.s.z.toFixed(2), prey: l.s.prey, leg: l.s.leg, flood: l.flood.id,
      head: l.model.userData.head.position.toArray().map(function (v) { return +v.toFixed(2); }) }; });
  }
  function info() {
    var alive = list.filter(function (l) { return l.s.state !== 'dead'; });
    if (!floods().length && !list.length) return '';
    return 'leeches ' + alive.length + '/' + LeechRules.capOf(C(), sp.mapId) + '  next roll ' + Math.max(0, C().rules.spawn.every - sp.t).toFixed(0) + ' s' +
      (alive.length ? '  [' + alive.map(function (l) { return l.id + ' ' + l.s.state + (l.s.prey ? ' ' + l.s.prey + (l.s.leg ? ' ' + l.s.leg : '') : '') + ' ' + Math.round(l.s.hp) + 'hp'; }).join(', ') + ']' : '') +
      (onPlayer() ? '  ON YOUR LEGS ' + onPlayer() : '');
  }
  // Debug: put one straight onto your free leg (it skips the swim in)
  function putOnLeg(player) {
    var f = Hazards.floodUnder(player); if (!f) return null;
    var taken = holdingPlayer().map(function (l) { return l.s.leg; }), leg = taken.indexOf('L') < 0 ? 'L' : taken.indexOf('R') < 0 ? 'R' : null;
    if (!leg) return null;
    var SB = CONFIG.playerLegs && CONFIG.playerLegs.stand, bk = SB && SB.on ? SB.back : 0, bx0 = player.x + Math.sin(player.yaw) * bk, bz0 = player.z + Math.cos(player.yaw) * bk;
    var lg = legsOf(bx0, bz0, player.yaw)[leg], fx = -Math.sin(player.yaw), fz = -Math.cos(player.yaw);
    var l = make(f, lg.x + fx * 0.4, lg.z + fz * 0.4, Math.atan2(-fx, -fz));
    l.s.state = 'grab'; l.s.t = 0; l.s.prey = 'player'; l.s.leg = leg; l.s.x = lg.x; l.s.z = lg.z;
    startWrap(l, [{ key: 'player', x: player.x, z: player.z, y: player.y || 0, yaw: player.yaw, legs: legsOf(bx0, bz0, player.yaw) }]);
    return l;
  }
  function skipRoll() { sp.t = C().rules.spawn.every; }
  function setDebug(on) { debugOn = !!on; }
  function events() { return lastEv; }

  return { init: init, reset: reset, clear: clear, update: update, targets: targets, hit: hit, inWater: inWater, floodOf: floodOf,
    onPlayer: onPlayer, playerDps: playerDps, speedMul: speedMul, state: state, info: info, spawnInFront: spawnInFront, spawnAt: spawnAt,
    putOnLeg: putOnLeg, skipRoll: skipRoll, setDebug: setDebug, events: events, heard: function () { return heard; }, all: function () { return list; } };
})();
