// Stamina bar rules (no graphics). cfg: CONFIG.stamina.
// s: { value, idle } where idle is the time since stamina was last spent (regen waits for cfg.regenDelay).
var StaminaRules = (function () {
  // Max stamina for an Endurance level
  function maxFor(cfg, endurance) { return cfg.max + cfg.perEndurance * (endurance || 0); }

  function create(cfg, endurance) { return { value: maxFor(cfg, endurance), idle: 0 }; }

  // Pay a cost. The action always goes ahead; the bar can't go below 0. Any spending resets the regen delay.
  function spend(s, amount) {
    if (!(amount > 0)) return s.value;
    s.value = Math.max(0, s.value - amount);
    s.idle = 0;
    return s.value;
  }

  // A continuous drain (sprinting, a held charge): perSec for dt seconds
  function drain(s, perSec, dt) { return spend(s, perSec * dt); }

  // Advance time: after regenDelay without spending, refill at regenPerSec up to max
  function step(s, cfg, dt, max) {
    s.idle += dt;
    if (s.idle >= cfg.regenDelay) s.value = Math.min(max, s.value + cfg.regenPerSec * dt);
    if (s.value > max) s.value = max;
    return s.value;
  }

  function empty(s, cfg) { return s.value < cfg.emptyBelow; }

  // Cost of an action. id: 'jump', 'bare', or a weapon id; wcfg: that weapon's config (may be null);
  // attack: 'primary' (default), 'secondary', or a name the weapon's staminaCost object defines.
  function cost(cfg, id, wcfg, attack) {
    var o = wcfg && wcfg.staminaCost;
    if (typeof o === 'number') return o;
    if (o && typeof o === 'object') {
      if (typeof o[attack || 'primary'] === 'number') return o[attack || 'primary'];
      if (typeof o.primary === 'number') return o.primary;
    }
    if (typeof cfg.cost[id] === 'number') return cfg.cost[id];
    return wcfg && wcfg.family === 'melee' ? cfg.cost.bare : 0;
  }

  // 2026-11-17 (PER4M): a boost { t (s left), mul } scales every cost and drain while t > 0
  function boosted(boost, amount) { return boost && boost.t > 0 ? amount * boost.mul : amount; }

  // Penalties while empty (isEmpty false: the value passes through unchanged)
  function meleeDamage(cfg, dmg, isEmpty) { return isEmpty ? dmg * cfg.emptyMeleeDamage : dmg; }
  function meleeTime(cfg, t, isEmpty) { return isEmpty ? t * cfg.emptyMeleeTime : t; }
  function sprintSpeed(cfg, walk, sprint, isEmpty) { return isEmpty ? walk + (sprint - walk) * cfg.emptySprintFactor : sprint; }
  function jumpSpeed(cfg, v, isEmpty) { return isEmpty ? v * cfg.emptyJumpSpeed : v; }

  return { boosted: boosted, maxFor: maxFor, create: create, spend: spend, drain: drain, step: step, empty: empty, cost: cost,
    meleeDamage: meleeDamage, meleeTime: meleeTime, sprintSpeed: sprintSpeed, jumpSpeed: jumpSpeed };
})();
