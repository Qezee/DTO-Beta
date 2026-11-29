// Player health extras from meds (no graphics). A5 table 7 and R32.
// p: an object with hp. reset() adds: extra (HP above max), extraT, heals (over-time heals), shieldT, regen.
var HealthRules = (function () {
  function reset(p) { p.armourHp = 0; p.armourMax = 0; p.slowT = 0; p.hurtHit = false; p.extra = 0; p.extraT = 0; p.heals = []; p.shieldT = 0; p.regenEvery = 0; p.regenT = 0; p.slowResistT = 0; p.slowCut = 0;
    p.bleed = typeof BleedRules !== 'undefined' ? BleedRules.create() : null; } // 2026-11-28: Bleeds end with the raid, like health

  function healNow(p, n, max) { p.hp = Math.min(max, p.hp + n); }

  // The extra a med gives once its heal is done
  function finish(p, m) {
    if (m.extraBars) { p.extra = Math.max(p.extra, m.extraBars * 10); p.extraT = m.extraTime; }
    if (m.regenEvery) { p.regenEvery = m.regenEvery; p.regenT = m.regenEvery; }
  }

  // Apply a med when its use time is over. m: CONFIG.meds[rarity][instant|overTime]
  function apply(p, m, max) {
    var amount = m.full ? max : m.heal;
    if (m.shield) p.shieldT = Math.max(p.shieldT, m.shield);
    if (m.slowResist) { p.slowResistT = m.slowResist.time; p.slowCut = m.slowResist.cut; } // Injector: a new one restarts it
    if (!m.time) { healNow(p, amount, max); finish(p, m); }
    else p.heals.push({ perSec: amount / m.time, left: m.time, med: m, pool: m.pool ? amount : 0 });
  }

  // Advance: over-time heals, the Epic extra fading, the Prime shield and regen.
  function step(p, dt, max) {
    for (var i = p.heals.length - 1; i >= 0; i--) {
      var h = p.heals[i], t = Math.min(dt, h.left);
      if (h.med.pool) { // a store: only what is needed is used; it waits at full (Prime over time, 2026-11-17)
        var g = Math.min(h.perSec * t, max - p.hp, h.pool); if (g > 0) { p.hp += g; h.pool -= g; }
        if (h.pool <= 1e-9) h.left = 0;
      } else healNow(p, h.perSec * t, max);
      h.left -= dt;
      if (h.left <= 1e-9) { p.heals.splice(i, 1); finish(p, h.med); }
    }
    if (p.extraT > 0) { p.extraT -= dt; if (p.extraT <= 0) { p.extraT = 0; p.extra = 0; } }
    if (p.shieldT > 0) p.shieldT = Math.max(0, p.shieldT - dt);
    if (p.slowResistT > 0) p.slowResistT = Math.max(0, p.slowResistT - dt);
    if (p.regenEvery > 0) {
      p.regenT -= dt;
      if (p.regenT <= 0) { p.regenT += p.regenEvery; healNow(p, 10, max); }
    }
  }

  // Damage: the extra bars drain first, then the worn armour's layer (R413 b, p.armourHp), then health.
  // contact: true for Astropod contact damage (the Prime shield blocks it). skipArmour: true = the layer is not touched.
  // plate (2026-11-29): a number = the plate loses that much on top of health taking all of n (armour tiers); undefined = the old soak
  function damage(p, n, contact, skipArmour, plate) {
    if (contact && p.shieldT > 0) return 0;
    var fromExtra = Math.min(p.extra, n);
    p.extra -= fromExtra;
    var rest = n - fromExtra;
    if (!skipArmour && p.armourHp > 0 && plate !== undefined) p.armourHp = Math.max(0, p.armourHp - plate);
    else if (!skipArmour && p.armourHp > 0) { var fromArmour = Math.min(p.armourHp, rest); p.armourHp -= fromArmour; rest -= fromArmour; }
    p.hp = Math.max(0, p.hp - rest);
    if (n > 0) p.hurtHit = true; // the game turns this into the hurt slow (CONFIG.player.hurtSlow)
    return n;
  }

  // A slow on the player (factor: speed x factor) after the Injector's cut: the part taken away is x (1 - cut).
  // Every slow on the player goes through this (2026-11-17: the hurt slow; future slows too).
  function slowFactor(p, factor) { return p.slowResistT > 0 ? 1 - (1 - factor) * (1 - p.slowCut) : factor; }
  // ...and its length: a slow that starts while the Injector is on lasts x (1 - cut) (Laurent 2026-11-17: strength and length)
  function slowTime(p, t) { return p.slowResistT > 0 ? t * (1 - p.slowCut) : t; }

  return { reset: reset, apply: apply, step: step, damage: damage, slowFactor: slowFactor, slowTime: slowTime };
})();
