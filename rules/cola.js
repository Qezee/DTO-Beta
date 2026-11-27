// Epsis Cola rules (2026-11-21, Laurent). No Three.js. Numbers: CONFIG.cola. Tests: tests/cola.test.js.
// A held can: create(C, id) -> { kind, state: 'held' }. begin(s) (Fire) starts 'open'; step(s, C, dt) runs open -> drink -> toss -> done
// and returns events: { type: 'twist' } (variation B only: the cap starts to turn, C.twistLead s before the pop), { type: 'pop' } the tab pops (the can is used up from here), 'drinkStart', { type: 'gulp', n }, 'drunk' (the
// benefit, only at the end of the full drink), 'release' (the can leaves the hand; .burp true on a C.burpChance roll after a full drink), 'done'.
// interrupt(s) -> 'keep' (before the pop: the can is still closed, it goes back), 'toss' (after: no benefit, the can is tossed), or 'none'.
// effect(C, id) -> { heal, healTime, boost, boostMul } for the end of the drink.
var ColaRules = (function () {
  function kind(C, id) { return (C.kinds && C.kinds[id]) || null; }
  function create(C, id) { return { kind: id, state: 'held', t: 0, popped: false, drunk: false, released: false, gulps: 0, cut: false }; }
  function begin(s) { if (!s || s.state !== 'held') return false; s.state = 'open'; s.t = 0; return true; }
  function busy(s) { return !!s && (s.state === 'open' || s.state === 'drink'); }
  function interrupt(s) {
    if (!s) return 'none';
    if (s.state === 'held') return 'none';
    if (s.state === 'open' && !s.popped) { s.state = 'held'; s.t = 0; return 'keep'; }
    if (s.state === 'open' || s.state === 'drink') { s.state = 'toss'; s.t = 0; s.cut = true; return 'toss'; }
    return 'none';
  }
  function step(s, C, dt) {
    var ev = [];
    if (!s || s.state === 'held' || s.state === 'done') return ev;
    s.t += dt;
    if (s.state === 'open') {
      if (!s.twisted && C.open === 'B' && C.twistLead > 0 && s.t >= C.popAt - C.twistLead) { s.twisted = true; ev.push({ type: 'twist' }); } // variation B: the cap starts to turn
      if (!s.popped && s.t >= C.popAt) { s.popped = true; ev.push({ type: 'pop' }); }
      if (s.t >= C.openTime) { s.state = 'drink'; s.t -= C.openTime; s.gulps = 0; ev.push({ type: 'drinkStart' }); }
    }
    if (s.state === 'drink') {
      while (s.gulps < 99 && s.t >= C.gulpFirst + s.gulps * C.gulpEvery && C.gulpFirst + s.gulps * C.gulpEvery < C.drinkTime) { s.gulps++; ev.push({ type: 'gulp', n: s.gulps }); }
      if (s.t >= C.drinkTime) { s.drunk = true; ev.push({ type: 'drunk' }); s.state = 'toss'; s.t -= C.drinkTime; }
    }
    if (s.state === 'toss') {
      if (!s.released && s.t >= C.tossTime * C.tossRelease) { s.released = true; ev.push({ type: 'release', burp: !!s.drunk && (C.burpRoll || Math.random)() < C.burpChance }); } // burp: a chance, only after a full drink
      if (s.t >= C.tossTime) { s.state = 'done'; ev.push({ type: 'done' }); }
    }
    return ev;
  }
  function effect(C, id) {
    var k = kind(C, id) || {};
    return { heal: k.heal || 0, healTime: k.healTime || 0, boost: k.boost || 0, boostMul: C.boostMul };
  }
  // The med-like heal for HealthRules.apply ({ heal, time }), or null
  function healMed(C, id) { var e = effect(C, id); return e.heal > 0 ? { heal: e.heal, time: e.healTime } : null; }
  return { kind: kind, create: create, begin: begin, busy: busy, interrupt: interrupt, step: step, effect: effect, healMed: healMed };
})();
