// Bleeds (2026-11-28, Laurent). No graphics: the stacks on the player or a Pirate, the rolls, patching and the ticks.
// Numbers: CONFIG.bleed (B below); patch counts on the meds (CONFIG.meds ... bleedPatch, bleedImmune).
//   b = BleedRules.create()                 { stacks, tickT, decayT, immuneT, lastKey, lastAt, by }
//   BleedRules.chance(B, src, source)       one hit's chance: src.bleedChance (weapon, ammo kind), else B.sources[source], else B.chance
//   BleedRules.roll(b, B, ch, rnd, key, now, by)  a hit that took health: maybe +1 stack (true). Hits with one key within
//                                           B.sameHit s roll once (a shotgun's pellets). by: who caused it (kill credit)
//   BleedRules.patch(b, n) / med(b, m)      take stacks off; med: a med's bleedPatch and bleedImmune. Returns stacks taken
//   BleedRules.step(b, B, dt)               advance; returns the HP lost this step (0 on most frames)
var BleedRules = (function () {
  function reset(b) { b.stacks = 0; b.tickT = 0; b.decayT = 0; b.immuneT = 0; b.lastKey = null; b.lastAt = -1e9; b.by = null; return b; }
  function create() { return reset({}); }

  function chance(B, src, source) {
    if (src && typeof src.bleedChance === 'number') return src.bleedChance;
    if (source && B.sources && typeof B.sources[source] === 'number') return B.sources[source];
    return B.chance;
  }

  function add(b, B, n, by) {
    if (!b.stacks) { b.tickT = 0; b.decayT = 0; } // the first stack: both clocks start from 0
    b.stacks += n;
    if (B.maxStacks > 0) b.stacks = Math.min(B.maxStacks, b.stacks);
    if (by !== undefined) b.by = by;
  }

  function roll(b, B, ch, rnd, key, now, by) {
    if (!B.on || !(ch > 0)) return false;
    if (key != null && b.lastKey === key && now - b.lastAt <= B.sameHit) return false;
    b.lastKey = key; b.lastAt = now;
    if (b.immuneT > 0) return false;
    if ((rnd || Math.random)() >= ch) return false;
    add(b, B, 1, by);
    return true;
  }

  function patch(b, n) {
    var was = b.stacks; b.stacks = Math.max(0, b.stacks - (n || 0));
    if (!b.stacks) { b.tickT = 0; b.decayT = 0; }
    return was - b.stacks;
  }
  function med(b, m) {
    if (!m) return 0;
    var out = m.bleedPatch ? patch(b, m.bleedPatch) : 0;
    if (m.bleedImmune) b.immuneT = Math.max(b.immuneT, m.bleedImmune);
    return out;
  }

  function step(b, B, dt) {
    var immune = b.immuneT > 0;
    if (immune) b.immuneT = Math.max(0, b.immuneT - dt);
    if (!B.on || !b.stacks) return 0;
    var loss = 0;
    b.tickT += dt;
    while (b.tickT >= B.every && b.stacks) {
      b.tickT -= B.every;
      if (!(immune && B.immuneStopsLoss)) loss += b.stacks * B.hpPerStack;
    }
    b.decayT += dt;
    while (b.decayT >= B.decayEvery && b.stacks) { b.decayT -= B.decayEvery; b.stacks--; }
    if (!b.stacks) { b.tickT = 0; b.decayT = 0; }
    return loss;
  }

  return { create: create, reset: reset, chance: chance, roll: roll, add: add, patch: patch, med: med, step: step };
})();
