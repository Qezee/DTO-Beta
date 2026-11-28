// Food rules (2026-11-28, Laurent: "animations to eat all the different types of food"). No Three.js. Numbers: CONFIG.food.
// Tests: tests/food.test.js. Eating runs on the Epsis Cola rule states (ColaRules): held -> open -> drink -> toss -> done, with a
// timing object built per food from its style (CONFIG.food.styles) and the food's own overrides. The events mean, per style:
//   twist  (Water Bottle, Food Paste Tube): 'twist' the cap starts to turn, 'pop' the cap comes off, 'gulp' a swallow or a squeeze,
//          'release' the empty one is tossed (Laurent 2026-11-28: "tossed like the can")
//   tear   (Ration Crackers, MRE): 'pop' the left hand tears the pack open, 'gulp' a bite, 'release' the empty pack goes away
//   bite   (Feral Tomato): 'pop' the first bite (it is used up from there), 'gulp' the next bites, 'release' the hand lowers empty
// 'drunk' (the benefit, only after the whole eat) and 'done' as for the cans. interrupt(): before the 'pop' it stays in hand
// whole ('keep'); after, it is lost with no benefit ('toss').
// FoodRules.kind(C, id) -> the food or null; style(C, id) -> the style id; timing(C, id) -> the ColaRules timing object;
// create / begin / step / interrupt / busy as ColaRules; effect(C, id) -> { heal, healTime }; healMed(C, id) -> { heal, time } or null.
var FoodRules = (function () {
  function kind(C, id) { return (C && C.kinds && C.kinds[id]) || null; }
  function style(C, id) { var k = kind(C, id); return k ? k.style : null; }
  function timing(C, id) {
    var k = kind(C, id); if (!k) return null;
    var S = C.styles[k.style] || {}, T = { open: k.style === 'twist' ? 'B' : 'A', burpChance: 0 }, n;
    ['openTime', 'popAt', 'twistLead', 'drinkTime', 'gulpEvery', 'gulpFirst', 'tossTime', 'tossRelease'].forEach(function (f) {
      n = k[f] != null ? k[f] : S[f]; T[f] = n != null ? n : 0;
    });
    return T;
  }
  function create(C, id) { var s = ColaRules.create(C, id); s.style = style(C, id); return s; }
  function begin(s) { return ColaRules.begin(s); }
  function busy(s) { return ColaRules.busy(s); }
  function interrupt(s) { return ColaRules.interrupt(s); }
  function step(s, C, dt) { if (!s) return []; return ColaRules.step(s, timing(C, s.kind), dt); } // the timing is read fresh each step, so config changes show at once
  function total(C, id) { var t = timing(C, id); return t ? t.openTime + t.drinkTime : 0; } // s from Fire to the benefit
  function effect(C, id) { var k = kind(C, id) || {}; return { heal: k.heal || 0, healTime: k.healTime || 0 }; }
  function healMed(C, id) { var e = effect(C, id); return e.heal > 0 ? { heal: e.heal, time: e.healTime } : null; }
  return { kind: kind, style: style, timing: timing, total: total, create: create, begin: begin, busy: busy, interrupt: interrupt, step: step, effect: effect, healMed: healMed };
})();
