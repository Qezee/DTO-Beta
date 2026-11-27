// Egg Cluster rules (milestone E2, 2026-11-19): pure logic, no Three.js. Design: brief v2.14 section 4, Centipedes,
// Egg Clusters (R829 to R850). Numbers in CONFIG.eggClusters.rules. The game layer (E3, src/eggclusters.js) gives each
// step what the hatchlings can sense and moves them over floors, walls and ceilings.
//
// A cluster: { id, place: 'floor' | 'ceiling', x, z, y (the surface it sits on or hangs from), zone, state, by, t }
//   States: 'whole' -> 'burst' (touched, shot, struck or blasted: 3 to 5 hatch) or 'whole' -> 'burnt' (fire: none hatch).
//   Each one hatches once.
// A tiny Centipede (hatchling): { id, state, hp, x, z, y, target (body key), spot, t, delay, unseen, lx, lz, wx, wz, waitT }
//   States: 'hatch' (coming out, delay s) -> 'rush' (to its target) -> 'cling' (on a leg or the body, biting) -> 'dead'.
//   'drop' (fire or an Arc hit made it let go, dropTime s) -> 'rush' again. 'wander' when it sees nobody (R834).
// A body (player or Pirate) as the game passes it: { key, kind: 'player' | 'pirate' | other, x, z, r (body radius),
//   feetY, headY, alive }
var EggClusterRules = (function () {
  function R(C) { return C.rules || C; }
  function between(lo, hi, rand) { return Math.min(hi, lo + Math.floor(rand() * (hi - lo + 1))); }
  function flat(ax, az, bx, bz) { return Math.hypot(ax - bx, az - bz); }

  // ---- Clusters ----
  function zoneCount(C, rand) { var p = R(C).perZone; return between(p[0], p[1], rand); }
  function hatchCount(C, rand) { var h = R(C).hatch; return between(h[0], h[1], rand); }
  function clusterCreate(C, id, place, x, z, y, zone) {
    return { id: id, place: place, x: x, z: z, y: y || 0, zone: zone == null ? null : zone, state: 'whole', by: null, t: 0 };
  }
  // Only the player and Pirates set one off by touch (R831), or burst one at all (2026-11-20: never a Centipede)
  function canSetOff(C, kind) { return R(C).setOffBy.indexOf(kind) >= 0; }
  // Kinds that eat a whole cluster (2026-11-20: Astropods)
  function canEat(C, kind) { return (R(C).eatenBy || []).indexOf(kind) >= 0; }
  // Eaten: gone, nothing hatches. true when it was eaten now.
  function eaten(C, cl, byKind) {
    if (!cl || cl.state !== 'whole' || !canEat(C, byKind)) return false;
    cl.state = 'eaten'; cl.t = 0; cl.by = null; return true;
  }

  // Does body b touch cluster cl? Floor: its centre within `touch` of the body's edge, the feet low enough (stepping over
  // counts). Ceiling: the top of the head reaches the cluster's lowest point, under it (R829 B: from a jump, a ledge or a
  // crate). h = the cluster's height (CONFIG.eggClusters.cluster.height).
  function touches(C, cl, b) {
    var P = R(C), h = C.cluster ? C.cluster.height : 0.25;
    if (!cl || cl.state !== 'whole' || !b || !canSetOff(C, b.kind)) return false;
    var d = flat(cl.x, cl.z, b.x, b.z) - (b.r || 0);
    if (cl.place === 'ceiling') return d <= P.headReach && b.headY >= cl.y - h;
    return d <= P.touch && b.feetY <= cl.y + h + P.stepOver;
  }

  // Burst it: returns { n, by } (by = the body key the hatchlings go for, null = whoever they see first), or null if it
  // was not whole. by is only kept for the player and Pirates (byKind).
  function burst(C, cl, by, byKind, rand) {
    if (!cl || cl.state !== 'whole') return null;
    cl.state = 'burst'; cl.t = 0; cl.by = by != null && canSetOff(C, byKind) ? by : null;
    return { n: hatchCount(C, rand), by: cl.by };
  }
  // Fire burns it: nothing hatches (R830). true when it burnt now.
  function burn(cl) {
    if (!cl || cl.state !== 'whole') return false;
    cl.state = 'burnt'; cl.t = 0; return true;
  }
  // A hit on a cluster (R830): 'shot', 'melee', 'blast' burst it and the hatchlings go for whoever did it; 'fire' burns
  // it. Returns { burst: { n, by } } or { burnt: true } or null (already gone, or a kind that does nothing).
  // byKind (when given) must be one that may set it off (2026-11-20): a Centipede's (or any other creature's) hit does nothing.
  function hit(C, cl, kind, by, byKind, rand) {
    if (kind === 'fire') return burn(cl) ? { burnt: true } : null;
    if (byKind != null && !canSetOff(C, byKind)) return null;
    if (kind === 'shot' || kind === 'melee' || kind === 'blast') { var b = burst(C, cl, by, byKind, rand); return b ? { burst: b } : null; }
    return null;
  }
  // The hatchlings of one burst, coming out one after another over hatchTime s. ids from firstId up.
  function hatch(C, cl, res, firstId) {
    var P = R(C), out = [], n = res.n;
    for (var i = 0; i < n; i++) {
      var s = create(C, firstId + i, cl.x, cl.z, cl.y, res.by);
      s.delay = n > 1 ? P.hatchTime * i / (n - 1) : 0;
      out.push(s);
    }
    return out;
  }

  // ---- Placement (R836 A) ----
  // A spot as the game offers it: { x, z, y, place, lane (in the walking lane), overTop (a ledge or crate top under a
  // ceiling spot) }. doors: [{ x, z }]; placed: clusters already put down.
  function spotOk(C, spot, doors, placed) {
    var Q = R(C).place;
    if (!spot || spot.lane) return false;
    if (spot.place === 'ceiling' && spot.overTop && !Q.overTops) return false;
    for (var i = 0; i < (doors || []).length; i++) if (flat(spot.x, spot.z, doors[i].x, doors[i].z) < Q.doorGap) return false;
    for (var j = 0; j < (placed || []).length; j++) if (flat(spot.x, spot.z, placed[j].x, placed[j].z) < Q.apart) return false;
    return true;
  }
  // Clusters for one zone: 1 to 3, on the ceiling (place.ceilingShare: 1.0 since 2026-11-20, was about half). ctx.spot(place, rand) -> a spot or null; ctx.doors;
  // ctx.placed (clusters already put down in other zones, optional). Fewer come back when no spot fits.
  function placeZone(C, zone, firstId, rand, ctx) {
    var Q = R(C).place, n = zoneCount(C, rand), out = [], placed = (ctx.placed || []).slice();
    for (var i = 0; i < n; i++) {
      var place = rand() < Q.ceilingShare ? 'ceiling' : 'floor';
      for (var k = 0; k < Q.tries; k++) {
        var sp = ctx.spot(place, rand);
        if (sp) sp.place = place;
        if (!spotOk(C, sp, ctx.doors, placed)) continue;
        var cl = clusterCreate(C, firstId + out.length, place, sp.x, sp.z, sp.y, zone);
        out.push(cl); placed.push(cl);
        break;
      }
    }
    return out;
  }

  // ---- Tiny Centipedes ----
  function create(C, id, x, z, y, target) {
    return { id: id, state: 'hatch', hp: R(C).hp, x: x, z: z, y: y || 0, heading: 0, target: target == null ? null : target,
      spot: null, t: 0, delay: 0, unseen: 0, lx: x, lz: z, wx: x, wz: z, waitT: 0 };
  }
  function find(list, key) { for (var i = 0; i < (list || []).length; i++) if (list[i].key === key) return list[i]; return null; }
  function hunts(C, b) { return b && b.alive !== false && canSetOff(C, b.kind); }

  // One step. ctx:
  //   bodies: [{ key, kind, x, z, alive }] on this floor (a body missing from the list is gone)
  //   sees(s, b) -> true when this hatchling can see body b (default b.seen !== false)
  //   all: every hatchling (for the cling spot), rand() 0..1, wander(s, rand) -> { x, z } in its zone
  //   move(s, tx, tz, dist) -> true when it moved (optional: the game's surface movement; default a straight line)
  // ev: pushed { type: 'out' | 'cling' | 'letGo' | 'lost' | 'target', id, ... }.
  function step(C, s, dt, ctx, ev) {
    var P = R(C);
    if (s.state === 'dead') return;
    s.t += dt;
    if (s.state === 'hatch') {
      if (s.t < s.delay) return;
      s.state = 'rush'; s.t = 0; ev.push({ type: 'out', id: s.id, target: s.target });
    }
    var tb = s.target != null ? find(ctx.bodies, s.target) : null;
    if (s.state === 'cling') {
      // its target died or left (another floor, out of the list): it lets go and hunts again (R834)
      if (!hunts(C, tb)) { ev.push({ type: 'letGo', id: s.id, why: 'lost', prey: s.target }); drop(s); s.target = null; s.state = 'rush'; tb = null; }
      else { s.x = tb.x; s.z = tb.z; return; }
    }
    if (s.state === 'drop') {
      if (s.t < P.dropTime) return;
      s.state = 'rush'; s.t = 0;
    }
    // keep the target while it lives and was seen in the last lostTime s; else the nearest one it sees
    var sees = ctx.sees || function (h, b) { return b.seen !== false; };
    if (tb && !hunts(C, tb)) tb = null;
    if (tb) {
      if (sees(s, tb)) { s.unseen = 0; s.lx = tb.x; s.lz = tb.z; }
      else if ((s.unseen += dt) >= P.lostTime) tb = null;
    }
    if (!tb && s.target != null) { ev.push({ type: 'lost', id: s.id, prey: s.target }); s.target = null; }
    if (!tb) {
      var best = null, bd = 1e9;
      (ctx.bodies || []).forEach(function (b) {
        if (!hunts(C, b) || !sees(s, b)) return;
        var d = flat(b.x, b.z, s.x, s.z);
        if (d < bd) { bd = d; best = b; }
      });
      if (best) {
        tb = best; s.target = best.key; s.unseen = 0; s.lx = best.x; s.lz = best.z;
        if (s.state !== 'rush') { s.state = 'rush'; s.t = 0; }
        ev.push({ type: 'target', id: s.id, prey: best.key });
      }
    }
    if (tb) {
      if (s.state !== 'rush') { s.state = 'rush'; s.t = 0; }
      // at the body: grab on (any number at once, R841 A)
      if (sees(s, tb) && flat(tb.x, tb.z, s.x, s.z) <= P.grabDist + (tb.r || 0)) {
        s.state = 'cling'; s.t = 0; s.x = tb.x; s.z = tb.z; s.spot = nextSpot(ctx.all, tb.key, s.id);
        ev.push({ type: 'cling', id: s.id, prey: tb.key, spot: s.spot });
        return;
      }
      go(s, s.lx, s.lz, P.speed.rush * dt, ctx);
      return;
    }
    // nobody seen: wander its zone (R834), a pause at each spot
    if (s.state !== 'wander') { s.state = 'wander'; s.t = 0; s.wx = s.x; s.wz = s.z; s.waitT = 0; }
    if (s.waitT > 0) { s.waitT -= dt; return; }
    var there = ctx.arrived ? ctx.arrived(s) : flat(s.wx, s.wz, s.x, s.z) < 0.2; // ctx.arrived: the game's goal may be on a wall or ceiling
    if (there || !go(s, s.wx, s.wz, P.speed.wander * dt, ctx)) {
      var g = ctx.wander ? ctx.wander(s, ctx.rand) : null;
      if (g) { s.wx = g.x; s.wz = g.z; }
      s.waitT = P.pause[0] + (P.pause[1] - P.pause[0]) * (ctx.rand ? ctx.rand() : 0.5);
    }
  }
  function go(s, tx, tz, dist, ctx) {
    if (ctx.move) return ctx.move(s, tx, tz, dist);
    var dx = tx - s.x, dz = tz - s.z, d = Math.hypot(dx, dz);
    if (d < 1e-4) return true;
    var k = Math.min(1, dist / d);
    s.x += dx * k; s.z += dz * k; s.heading = Math.atan2(dx, dz);
    return true;
  }
  function drop(s) { s.spot = null; s.t = 0; }
  // The lowest cling spot number not taken on body `key` (the game maps it to a point on the legs or the body)
  function nextSpot(all, key, selfId) {
    var used = {};
    (all || []).forEach(function (h) { if (h.id !== selfId && h.state === 'cling' && h.target === key && h.spot != null) used[h.spot] = true; });
    var i = 0; while (used[i]) i++;
    return i;
  }

  // Fire (it also burns) or an Arc hit makes a clinging one let go; it drops for dropTime s, then rushes again (R842)
  function letsGoOn(C, kind) { return R(C).letGoOn.indexOf(kind) >= 0; }
  function letGo(C, s, why) {
    if (s.state !== 'cling') return false;
    drop(s); s.state = 'drop'; s.why = why;
    return true;
  }
  // Damage; true when it dies (15 HP, no armour, R832)
  function damage(s, dmg) {
    if (s.state === 'dead' || !(dmg > 0)) return false;
    s.hp -= dmg;
    if (s.hp > 0) return false;
    s.hp = 0; s.state = 'dead'; s.t = 0; s.spot = null;
    return true;
  }

  // ---- On a body ----
  function clinging(list, key) { return (list || []).filter(function (h) { return h.state === 'cling' && h.target === key; }); }
  // An Arc shot hurts every one on you (R842)
  function arcTargets(list, key) { return clinging(list, key); }
  // Speed share with n clinging: 15% slower each, multiplied, never a full stop (R841 A)
  function speedMul(C, n) { return Math.pow(1 - R(C).slowEach, n || 0); }
  // HP per second from n clinging, before armour (R840 B)
  function dps(C, n) { return R(C).dps * (n || 0); }
  // HP lost over dt with n clinging, after armour: Penetration 1 against the Armour Level (R843); belowFactor from
  // CONFIG.penetration (half when the level is above the Penetration)
  function biteDamage(C, n, dt, armourLevel, belowFactor) {
    var d = dps(C, n) * dt;
    return R(C).penetration >= (armourLevel || 0) ? d : d * belowFactor;
  }
  // Rushing at or clinging to body `key` (the Intensity Director counts them like tiny Astropods, R837)
  function chasing(list, key) { return (list || []).some(function (h) { return h.target === key && (h.state === 'rush' || h.state === 'cling'); }); }
  function alive(list) { return (list || []).filter(function (h) { return h.state !== 'dead'; }).length; }

  // ---- Pirates (R844): a swarmed Pirate swats one off about every 1.2 s with melee ----
  function swatCreate() { return { t: 0 }; }
  function swatStep(C, sw, dt, n) {
    var every = R(C).pirateSwat.every;
    if (!n) { sw.t = 0; return false; }
    sw.t += dt;
    if (sw.t >= every) { sw.t -= every; return true; }
    return false;
  }
  // Which one it swats: the one that has held on longest
  function swatPick(list, key) {
    var on = clinging(list, key), best = null;
    on.forEach(function (h) { if (!best || h.t > best.t) best = h; });
    return best;
  }

  return { zoneCount: zoneCount, hatchCount: hatchCount, clusterCreate: clusterCreate, canSetOff: canSetOff, touches: touches,
    burst: burst, burn: burn, hit: hit, canEat: canEat, eaten: eaten, hatch: hatch, spotOk: spotOk, placeZone: placeZone,
    create: create, step: step, nextSpot: nextSpot, letsGoOn: letsGoOn, letGo: letGo, damage: damage,
    clinging: clinging, arcTargets: arcTargets, speedMul: speedMul, dps: dps, biteDamage: biteDamage, chasing: chasing, alive: alive,
    swatCreate: swatCreate, swatStep: swatStep, swatPick: swatPick };
})();
if (typeof module !== 'undefined') module.exports = EggClusterRules;
