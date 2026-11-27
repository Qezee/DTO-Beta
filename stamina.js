// Game-side holder: the player's stamina for the current run. Melee, sprint and jump code call this.
// spend(n), drain(perSec, dt), empty() / exhausted(), value(), max(), cost(id, wcfg, attack), and the
// penalty helpers meleeDamage(d), meleeTime(t), sprintSpeed(walk, sprint), jumpSpeed(v), which use the current state.
var Stamina = (function () {
  var s = null, infinite = false, boost = { t: 0, mul: 1 }; // boost: PER4M (2026-11-17), stamina costs x mul for t s
  function C() { return CONFIG.stamina; }
  function max() { return StaminaRules.maxFor(C(), CONFIG.stats ? CONFIG.stats.endurance : 0); }
  function reset() { s = StaminaRules.create(C(), CONFIG.stats ? CONFIG.stats.endurance : 0); boost.t = 0; boost.mul = 1; }
  function st() { if (!s) reset(); return s; }
  function empty() { return !infinite && StaminaRules.empty(st(), C()); }
  return {
    reset: reset, infinite: function () { return infinite; },
    spend: function (n) { return infinite ? st().value : StaminaRules.spend(st(), StaminaRules.boosted(boost, n)); },
    drain: function (perSec, dt) { return infinite ? st().value : StaminaRules.drain(st(), StaminaRules.boosted(boost, perSec), dt); },
    step: function (dt) { if (boost.t > 0) boost.t = Math.max(0, boost.t - dt); if (infinite) st().value = max(); return StaminaRules.step(st(), C(), dt, max()); },
    // PER4M (2026-11-17): start (or restart) the boost; boostLeft() = s left, 0 = none
    boost: function (time, mul) { boost.t = time; boost.mul = mul; }, boostLeft: function () { return boost.t; },
    empty: empty, exhausted: empty,
    value: function () { return st().value; },
    max: max,
    set: function (n) { st().value = Math.max(0, Math.min(max(), n)); },
    cost: function (id, wcfg, attack) { return StaminaRules.cost(C(), id, wcfg, attack); },
    meleeDamage: function (d) { return StaminaRules.meleeDamage(C(), d, empty()); },
    meleeTime: function (t) { return StaminaRules.meleeTime(C(), t, empty()); },
    sprintSpeed: function (walk, sprint) { return StaminaRules.sprintSpeed(C(), walk, sprint, empty()); },
    jumpSpeed: function (v) { return StaminaRules.jumpSpeed(C(), v, empty()); },
    setInfinite: function (on) { infinite = !!on; if (infinite) st().value = max(); },
    infinite: function () { return infinite; }
  };
})();
