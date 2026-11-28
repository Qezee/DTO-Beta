// Mangler rules (milestone M2, 2026-11-22), pure logic: no Three.js, no DOM. Design: brief v2.99 section 4, Manglers
// (R1229 to R1243), plan mangler-build-plan.md. Numbers: CONFIG.astropods.mangler.rules (pass it as C).
// A Mangler is a regular Astropod with p.mangler = true: size, health, Armour, speed, climbing and pathing stay the
// Astropod's (R1230). These helpers are what changes; the game (M3, astropods.js) calls them.
//
//   MangleRules.rollSpawn(C, on, source, rng) -> bool       1 in 5 where the map has Manglers on; never source 'boss'
//   MangleRules.isCorridor(C, space) -> bool                drawn as a corridor, room kind 'corridor', or 'Corridor' in its name
//   MangleRules.needsCorridor(C, rng) -> bool               this Mangler spawn must come up in a corridor (9 in 10; 2026-11-26)
//   MangleRules.hearRange(C, base) -> m                     x1.5 any Astropod hearing range (R1236)
//   MangleRules.hearsThroughDoor(C, base, dist) -> bool     its target's sound behind a closed door: within half its range
//   MangleRules.sightRange(C) -> m; sees(C, dist, clear, lit) -> bool   only a lit target, 18 m, clear line (R1273 C)
//   MangleRules.givesUp(C) / fearsFire(C) -> false          never gives up a chase, not afraid of fire (R1236)
//   MangleRules.burrows(C) -> false                         never burrows away (Laurent 2026-11-26)
//   MangleRules.biteCreate() -> b; biteStep(C, b, dt, touching) -> damage this frame (10 every 1.5 s, flat; R1232)
//   MangleRules.screech(C, from, pods, walkDist) -> [{ id, x, z }]   Manglers called to investigate, aggressive (R1237)
//   MangleRules.buzzReact(C, pod, dist) -> 'flee' | null    a regular Astropod in range: idle ones move away (R1235)
//   MangleRules.fleePoint(C, pod, from) -> { x, z }         where it moves to: out of range along the line away
//   MangleRules.canEat(C, eater, prey) -> bool              anything smaller of the listed kinds, never a Mangler (R1234)
//   MangleRules.canReach(C, eater, prey) -> bool            wades into Shallow water, Moths within its reach
//   MangleRules.astropodMayEat(prey) -> bool                a regular Astropod never eats a Mangler
//   MangleRules.blastDamage(C, d) -> HP; blastHits(C, at, actors) -> [{ id, dmg }]   not Astropods, no chain (R1233)
//   MangleRules.deathCreate() -> s; deathStep(C, s, dt) -> 'blast' once after the 0.3 s swell
//   MangleRules.doorHp(C, door, airlock) -> HP or null      null: can't be broken (Locked, exit, airlock, open, cut)
//   MangleRules.doorAttackCreate(C) -> a; biteStep(C.door, a, dt, true) -> a door hit (first one beat in: 40 HP = 6 s)
//   MangleRules.hitDoor(C, door, dmg, airlock) -> 'hit' | 'broken' | null   damage stays on the door; 0 = cut open
//   MangleRules.wantsDoor(C, door, why, airlock) -> bool    why = { followed (its target went behind it) or heard }
var MangleRules = (function () {
  function d2(a, b) { var dx = a.x - b.x, dz = a.z - b.z; return dx * dx + dz * dz; }

  // ---- Spawning (R1229) ----
  function rollSpawn(C, on, source, rng) {
    if (!on) return false;
    if ((C.spawn.never || []).indexOf(source) >= 0) return false;
    return (rng || Math.random)() < C.spawn.share;
  }

  // 2026-11-26 (Laurent): Manglers come up almost only in corridors (C.spawn.corridors)
  function isCorridor(C, sp) {
    if (!sp) return false;
    if (sp.kind === 'corridor' || sp.roomKind === 'corridor') return true;
    var K = C.spawn.corridors, lab = String(sp.label || sp.name || '').toLowerCase();
    return !!K && (K.names || []).some(function (n) { return lab.indexOf(String(n).toLowerCase()) >= 0; });
  }
  function needsCorridor(C, rng) { var K = C.spawn.corridors; return !!K && (rng || Math.random)() >= K.rest; }

  // ---- Aggression (R1236) ----
  function hearRange(C, base) { return base * C.hearMul; }
  function hearsThroughDoor(C, base, dist) { return dist <= hearRange(C, base) * C.door.hearShare; }
  function sightRange(C) { return C.sight ? C.sight.range : 0; }
  // lit: the target's own light is on (flashlight, gun light, a held flare or lightstick) or it stands in light; the game decides
  function sees(C, dist, clear, lit) {
    var S = C.sight;
    if (!S || !clear || dist > S.range) return false;
    return S.needsLight ? !!lit : true;
  }
  function givesUp(C) { return !!C.giveUp; }
  function fearsFire(C) { return !!C.fearsFire; }
  function burrows(C) { return !!C.burrows; }

  // ---- Bite (R1232): a flat 10 every 1.5 s at every size, Penetration 1. The first bite lands on contact. ----
  function biteCreate() { return { t: 0 }; }
  // A door attack: the same beat (C.door.damage every C.door.period), the first hit one beat after it starts, so 40 HP
  // takes one Mangler 6 s, 160 takes 24 s, and four take 6 s (R1238). Step it with biteStep(C.door, a, dt, true).
  function doorAttackCreate(C) { return { t: C.door.period }; }
  function biteStep(C, b, dt, touching) {
    var B = C.bite || C; // C.door works too (a door attack)
    if (!touching) { b.t = Math.max(0, b.t - dt); return 0; } // the wind-up drains back while apart, so a quick touch bites at once
    b.t -= dt;
    if (b.t > 0) return 0;
    b.t += B.period; if (b.t < 0) b.t = 0;
    return B.damage;
  }

  // ---- Screech (R1237): every live Mangler within range by walking distance (closed doors pass sound, the caller's
  // walkDist(from, pod) decides; Infinity = no way). The screamer itself and Manglers already after a target are left out. ----
  function screech(C, from, pods, walkDist) {
    var out = [];
    (pods || []).forEach(function (p) {
      if (!p.mangler || p.dead || p.id === from.id) return;
      if (p.state === 'chase' || p.state === 'contact') return;
      var d = walkDist ? walkDist(from, p) : Math.sqrt(d2(from, p));
      if (d <= C.screech.range) out.push({ id: p.id, x: from.x, z: from.z, aggressive: true });
    });
    return out;
  }

  // ---- Buzz (R1235): regular Astropods only. dist = walking distance, closed doors count as passable. ----
  function buzzReact(C, pod, dist) {
    if (!pod || pod.mangler || pod.dead) return null;
    if (dist > C.buzz.range) return null;
    return C.buzz.idle.indexOf(pod.state) >= 0 ? 'flee' : null;
  }
  function fleePoint(C, pod, from) {
    var dx = pod.x - from.x, dz = pod.z - from.z, L = Math.sqrt(dx * dx + dz * dz);
    if (L < 1e-6) { dx = 1; dz = 0; L = 1; }
    var k = (C.buzz.range + C.buzz.margin) / L;
    return { x: from.x + dx * k, z: from.z + dz * k };
  }

  // ---- Eating (R1234) ----
  // eater { size, len }, prey { kind, size, len, mangler, dead }. Astropods compare size factors (Tiny ones too);
  // other kinds compare body length in metres (the game passes each one's len).
  function canEat(C, eater, prey) {
    if (!prey || prey.dead || prey.mangler) return false;
    if (C.eat.kinds.indexOf(prey.kind) < 0) return false;
    if (prey.kind === 'astropod') return prey.size < eater.size;
    return prey.len < eater.len;
  }
  // eater { size, y (its surface height) }, prey { kind, y, water ('shallow' | 'deep' | null) }
  function canReach(C, eater, prey) {
    if (prey.kind === 'leech') return C.eat.wades.indexOf(prey.water) >= 0;
    if (prey.kind === 'moth' || prey.kind === 'roach') return (prey.y || 0) - (eater.y || 0) <= C.eat.reach * eater.size; // M3: a Roach in a ceiling corner is out of reach too
    return true;
  }
  function astropodMayEat(prey) { return !(prey && prey.mangler); }

  // ---- Death blast (R1233): CONFIG blast.centre at the centre down to blast.edge at 3 m (15 to 3 since 2026-11-28), nothing past it ----
  function blastDamage(C, d) {
    var B = C.blast;
    if (d > B.radius) return 0;
    return B.centre + (B.edge - B.centre) * (d / B.radius);
  }
  // actors [{ id, kind, x, z, y }]: everything but Astropods (Manglers are Astropods: no chain)
  function blastHits(C, at, actors) {
    var out = [];
    (actors || []).forEach(function (a) {
      if (a.kind === 'astropod' || a.dead) return;
      var dy = (a.y || 0) - (at.y || 0), d = Math.sqrt(d2(a, at) + dy * dy), dmg = blastDamage(C, d);
      if (dmg > 0) out.push({ id: a.id, kind: a.kind, dmg: dmg });
    });
    return out;
  }
  function deathCreate() { return { t: 0, done: false }; }
  function deathStep(C, s, dt) {
    if (s.done) return null;
    s.t += dt;
    if (s.t < C.blast.swell) return null;
    s.done = true;
    return 'blast';
  }

  // ---- Doors (R1238). door: a DoorRules door. airlock: the door touches an airlock space (the caller knows). ----
  function breakable(door, airlock) {
    if (!door || door.exit || airlock || door.cut) return false;
    if (door.locked && door.type === 'locked') return false; // Locked doors can't be broken (Laurent, R1238)
    return true;
  }
  function doorHp(C, door, airlock) {
    if (!breakable(door, airlock)) return null;
    var full = door.locked && (door.type === 'disabled' || door.type === 'blocked') ? C.door.hpShut : C.door.hp;
    return Math.max(0, full - (door.mDmg || 0));
  }
  function hitDoor(C, door, dmg, airlock) {
    if (!breakable(door, airlock) || door.state !== 'closed') return null;
    door.mDmg = (door.mDmg || 0) + dmg; // stays when the Mangler leaves (R1238)
    if (doorHp(C, door, airlock) > 0) return 'hit';
    // Broken: the same state as cut open with the Cutting Torch (stays open for the rest of the run)
    door.locked = false; door.cut = true; door.broken = true;
    door.state = 'opening'; door.openedFrom = null; door.wantClose = false;
    return 'broken';
  }
  function wantsDoor(C, door, why, airlock) {
    if (!breakable(door, airlock) || door.state !== 'closed') return false;
    return !!(why && (why.followed || why.heard));
  }

  return {
    rollSpawn: rollSpawn, isCorridor: isCorridor, needsCorridor: needsCorridor, hearRange: hearRange, hearsThroughDoor: hearsThroughDoor, sightRange: sightRange, sees: sees,
    givesUp: givesUp, fearsFire: fearsFire, burrows: burrows, biteCreate: biteCreate, doorAttackCreate: doorAttackCreate, biteStep: biteStep, screech: screech,
    buzzReact: buzzReact, fleePoint: fleePoint, canEat: canEat, canReach: canReach, astropodMayEat: astropodMayEat,
    blastDamage: blastDamage, blastHits: blastHits, deathCreate: deathCreate, deathStep: deathStep,
    breakable: breakable, doorHp: doorHp, hitDoor: hitDoor, wantsDoor: wantsDoor
  };
})();
