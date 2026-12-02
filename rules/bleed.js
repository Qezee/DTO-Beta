// Bleeds (2026-11-28, Laurent; reworked 2026-12-02, Laurent). No graphics: the stacks on the player or a Pirate, the rolls,
// patching, fire and the ticks. Numbers: CONFIG.bleed (B below); patch counts on the meds (CONFIG.meds ... bleedPatch, bleedImmune).
// 2026-12-02 (Laurent): each stack 1 HP every B.every s (3); the Bleed lasts B.duration s (16: ticks at 3, 6, 9, 12, 15) and every
// new stack refreshes that countdown for all of them (the 3 s tick clock keeps running); at most B.maxStacks (5); 10% a hit unless
// a bonus raises it; small Astropods, the Mangler's blast, plasma, shock and fire never roll; fire damage clears every stack.
//   b = BleedRules.create()                 { stacks, tickT, left, immuneT, lastKey, lastAt, by }
//   BleedRules.chance(B, src, source)       one hit's chance: 0 if src or source never bleeds (never), else src.bleedChance
//                                           (a weapon's or ammo kind's bonus, only if higher), else B.sources[source], else B.chance
//   BleedRules.never(B, src, source)        true for a hit that can never add a stack (plasma, shock, fire, the Mangler's blast)
//   BleedRules.podCan(B, pod)               false for a small (or tiny) Astropod: its bites never roll. Manglers always can
//   BleedRules.fire(src)                    true for fire damage (a fuel weapon, a Flame Grenade): it clears the stacks (cure)
//   BleedRules.roll(b, B, ch, rnd, key, now, by)  a hit that took health: maybe +1 stack (true). Hits with one key within
//                                           B.sameHit s roll once (a shotgun's pellets). by: who caused it (kill credit)
//   BleedRules.add(b, B, n, by)             n new stacks (up to the cap); the countdown starts again at B.duration, at the cap too
//   BleedRules.patch(b, n) / med(b, m)      take stacks off; med: bleedPatch and bleedImmune. Returns stacks taken
//   BleedRules.cure(b)                      every stack gone (fire). Returns stacks taken
//   BleedRules.step(b, B, dt)               advance; returns the HP lost this step (0 on most frames)
var BleedRules = (function () {
  function reset(b) { b.stacks = 0; b.tickT = 0; b.left = 0; b.immuneT = 0; b.lastKey = null; b.lastAt = -1e9; b.by = null; return b; }
  function create() { return reset({}); }
  function clear(b) { b.stacks = 0; b.tickT = 0; b.left = 0; }

  function never(B, src, source) {
    var N = B.never || {};
    if (source && (N.sources || []).indexOf(source) >= 0) return true;
    if (!src) return false;
    if (src.family && (N.families || []).indexOf(src.family) >= 0) return true;
    if (src.ammoKind && (N.ammoKinds || []).indexOf(src.ammoKind) >= 0) return true;
    if (src.hurtTint && (N.tints || []).indexOf(src.hurtTint) >= 0) return true;
    if (N.stun && src.stun) return true; // a shock hit that freezes (Shock Rounds)
    if (N.waterShock && src.waterShock) return true;
    return false;
  }
  function podCan(B, pod) {
    if (!pod) return true;
    if (pod.mangler) return true;
    return !(typeof pod.size === 'number' && pod.size < B.smallPodBelow);
  }
  function fire(src) { return !!(src && src.family === 'fuel'); }

  function chance(B, src, source) {
    if (never(B, src, source)) return 0;
    var base = source && B.sources && typeof B.sources[source] === 'number' ? B.sources[source] : B.chance;
    if (src && typeof src.bleedChance === 'number') return Math.max(base, src.bleedChance); // a bonus only raises it
    return base;
  }

  function add(b, B, n, by) {
    if (!b.stacks) b.tickT = 0; // the first stack: the tick clock starts from 0
    b.stacks += n == null ? 1 : n;
    if (B.maxStacks > 0) b.stacks = Math.min(B.maxStacks, b.stacks);
    b.left = B.duration; // every new stack refreshes the countdown
    if (by !== undefined) b.by = by;
    return b.stacks;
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
    var was = b.stacks; b.stacks = Math.max(0, was - (n || 0));
    if (!b.stacks) clear(b);
    return was - b.stacks;
  }
  function cure(b) { var was = b.stacks; clear(b); return was; }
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
    var loss = 0, run = Math.min(dt, b.left - 1e-6); // no tick at or after the end of the countdown
    b.tickT += run;
    while (b.tickT >= B.every - 1e-9) {
      b.tickT -= B.every;
      if (!(immune && B.immuneStopsLoss)) loss += b.stacks * B.hpPerStack;
    }
    b.left -= dt;
    if (b.left <= 1e-9) clear(b);
    return loss;
  }

  return { create: create, reset: reset, chance: chance, never: never, podCan: podCan, fire: fire, roll: roll, add: add,
           patch: patch, cure: cure, med: med, step: step };
})();
