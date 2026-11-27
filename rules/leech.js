// Leech rules (milestone L2, 2026-11-17): pure logic, no Three.js. Design: brief v1.63 section 4, Leeches (R583 to R598).
// Numbers in CONFIG.leeches.rules. The game layer (src/leeches.js) gives each step what the Leech can sense.
//
// A Leech: { id, state, hp, x, z, heading, t, prey (body key it hunts or holds), leg ('L' / 'R'), wx, wz (wander goal) }
// States: 'swim' (drifting in its room's water) -> 'hunt' (it sees a body in its water) -> 'grab' (scythes shut on a
// leg, grabTime s) -> 'coiled' (round the leg, hurting it) -> 'dead'. 'flee' (fire or electricity made it let go,
// fleeTime s) -> 'swim'. It never leaves its water (R587).
var LeechRules = (function () {
  function R(C) { return C.rules || C; }

  function create(C, id, x, z, heading) {
    return { id: id, state: 'swim', hp: R(C).hp, x: x, z: z, heading: heading || 0, t: 0, prey: null, leg: null, wx: x, wz: z, waitT: 0 };
  }

  // Spawning (R586): one roll every `every` s; `chance` of a new Leech while fewer than `cap` are alive.
  // sp: { t } carried by the game. rand(): 0..1. Returns true when one should spawn now.
  // mapId (optional): the map's own cap from spawn.capByMap (2026-11-26, Asclepius 5), else spawn.cap.
  function capOf(C, mapId) { var S = R(C).spawn, m = (S.capByMap || {})[mapId]; return m != null ? m : S.cap; }
  function spawnStep(C, sp, dt, alive, rand, mapId) {
    var S = R(C).spawn;
    sp.t = (sp.t || 0) + dt;
    if (sp.t < S.every) return false;
    sp.t -= S.every;
    if (alive >= capOf(C, mapId)) return false;
    return rand() < S.chance;
  }

  // 2026-11-26 (Laurent, Asclepius Water Treatment): the Leeches put in at the start of a run on this map:
  // [{ flood, n }] for each Shallow water hazard whose space is listed in spawn.atStart[mapId]
  function atStart(C, mapId, floods) {
    var per = ((R(C).spawn || {}).atStart || {})[mapId] || {};
    return (floods || []).filter(function (f) { return per[f.space] > 0; }).map(function (f) { return { flood: f, n: per[f.space] }; });
  }

  // Wading speed share for a body with n Leeches on its legs (R592): half each, two hold it still
  function speedMul(n) { return n >= 2 ? 0 : n === 1 ? 0.5 : 1; }
  // HP per second a body takes from n Leeches (R591)
  function dps(C, n) { return R(C).dps * n; }

  // Which leg is free on a body: held = { L: id or null, R: id or null }. Prefers the leg nearer to (x, z) when both are.
  function freeLeg(held, legs, x, z) {
    var free = ['L', 'R'].filter(function (k) { return !held[k]; });
    if (!free.length) return null;
    if (free.length === 1 || !legs) return free[0];
    function d(k) { var p = legs[k]; return (p.x - x) * (p.x - x) + (p.z - z) * (p.z - z); }
    return d('L') <= d('R') ? 'L' : 'R';
  }

  // One step. ctx:
  //   water(x, z) -> true while (x, z) is in this Leech's own water
  //   prey: [{ key, x, z, legs: { L: {x, z}, R: {x, z} }, held: { L, R }, inWater, seen }] (seen: in its water, in range,
  //         clear line, worked out by the game; the player always first in the list)
  //   rand() 0..1
  // ev: pushed { type: 'grab' | 'coiled' | 'lost' | 'letGo', ... }. Returns nothing; moves s.
  function step(C, s, dt, ctx, ev) {
    var P = R(C);
    if (s.state === 'dead') return;
    s.t += dt;
    if (s.state === 'grab' || s.state === 'coiled') {
      var pr = find(ctx.prey, s.prey);
      // the body is gone, dead, or its leg left the water (R587: the Leech never leaves the water): it lets go
      if (!pr || !pr.inWater) { letGo(C, s, pr, 'out'); ev.push({ type: 'letGo', id: s.id, why: 'out' }); return; }
      var lp = pr.legs[s.leg]; s.x = lp.x; s.z = lp.z;
      if (s.state === 'grab' && s.t >= P.grabTime) { s.state = 'coiled'; s.t = 0; ev.push({ type: 'coiled', id: s.id, prey: s.prey, leg: s.leg }); }
      return;
    }
    if (s.state === 'flee') {
      move(s, s.wx, s.wz, P.speed.flee, dt, ctx);
      if (s.t >= P.fleeTime) { s.state = 'swim'; s.t = 0; s.waitT = 0; }
      return;
    }
    // swim or hunt: the nearest seen body in its water that has a free leg
    var best = null, bd = 1e9;
    (ctx.prey || []).forEach(function (p) {
      if (!p.seen || !p.inWater || !freeLeg(p.held, null)) return;
      var d = Math.hypot(p.x - s.x, p.z - s.z);
      if (d < bd) { bd = d; best = p; }
    });
    if (best) {
      if (s.state !== 'hunt' || s.prey !== best.key) { s.state = 'hunt'; s.prey = best.key; s.t = 0; }
      var leg = freeLeg(best.held, best.legs, s.x, s.z), lp2 = best.legs[leg];
      move(s, lp2.x, lp2.z, P.speed.hunt, dt, ctx);
      if (Math.hypot(lp2.x - s.x, lp2.z - s.z) <= P.grabDist) {
        s.state = 'grab'; s.t = 0; s.leg = leg; best.held[leg] = s.id;
        ev.push({ type: 'grab', id: s.id, prey: best.key, leg: leg });
      }
      return;
    }
    if (s.state === 'hunt') { s.state = 'swim'; s.prey = null; s.t = 0; s.waitT = 0; ev.push({ type: 'lost', id: s.id }); }
    // drifting: to a random spot in its water, a pause, another spot
    if (s.waitT > 0) { s.waitT -= dt; return; }
    if (Math.hypot(s.wx - s.x, s.wz - s.z) < 0.3 || !move(s, s.wx, s.wz, P.speed.swim, dt, ctx)) {
      var g = ctx.wander ? ctx.wander(ctx.rand) : null;
      if (g) { s.wx = g.x; s.wz = g.z; }
      s.waitT = P.pause[0] + (P.pause[1] - P.pause[0]) * ctx.rand();
    }
  }
  function find(list, key) { for (var i = 0; i < (list || []).length; i++) if (list[i].key === key) return list[i]; return null; }

  // Steer toward (tx, tz); slides along the water's edge (one axis at a time) rather than leaving it. false = stuck.
  function move(s, tx, tz, speed, dt, ctx) {
    var dx = tx - s.x, dz = tz - s.z, d = Math.hypot(dx, dz);
    if (d < 1e-4) return true;
    var stepLen = Math.min(d, speed * dt), nx = s.x + dx / d * stepLen, nz = s.z + dz / d * stepLen;
    var ok = function (x, z) { return !ctx.water || ctx.water(x, z); };
    if (ok(nx, nz)) { s.x = nx; s.z = nz; }
    else if (ok(nx, s.z)) s.x = nx;
    else if (ok(s.x, nz)) s.z = nz;
    else return false;
    s.heading = Math.atan2(dx, dz);
    return true;
  }

  // Fire or electricity (R593, R597), or the leg left the water: it lets go and swims off for fleeTime s.
  // pr (optional) is the body: its leg is freed.
  function letGo(C, s, pr, why) {
    if (pr && pr.held && pr.held[s.leg] === s.id) pr.held[s.leg] = null;
    s.state = 'flee'; s.t = 0; s.prey = null; s.leg = null; s.why = why;
    s.wx = s.x - Math.sin(s.heading) * 3; s.wz = s.z - Math.cos(s.heading) * 3;
  }

  // Damage; returns true when it dies (R595: 40 HP, no armour)
  function damage(s, dmg) {
    if (s.state === 'dead' || !(dmg > 0)) return false;
    s.hp -= dmg;
    if (s.hp > 0) return false;
    s.hp = 0; s.state = 'dead'; s.t = 0;
    return true;
  }
  // Fire or electricity make a coiled one let go (R593, R597). Fire only reaches a coiled one (a swimming one is under water).
  function letsGoOn(kind) { return kind === 'fire' || kind === 'shock'; }

  return { create: create, spawnStep: spawnStep, capOf: capOf, atStart: atStart, speedMul: speedMul, dps: dps, freeLeg: freeLeg, step: step, move: move,
    letGo: letGo, damage: damage, letsGoOn: letsGoOn };
})();
if (typeof module !== 'undefined') module.exports = LeechRules;
