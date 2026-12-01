// Rolling blackouts (Moondocks, moondocks-blackouts-stalkers-build-plan.md B2; Laurent [FIXED]: one every 10 to 12 minutes,
// 6 minutes long, all power out, airlocks and the lift too, powered doors stay as they are, no emergency lighting;
// R2041 to R2044 on their defaults). Pure rules, no graphics. Numbers: CONFIG.blackouts. On for a map by map.rules.blackouts.
//
// Phases: 'waiting' -> 'warning' (warn s, lamps flicker, the groan; the power is still on) -> 'dark' (dark s, every floor out)
//   -> 'returning' (back s, the power is back, the lamps stutter on) -> 'waiting'.
// R2041: the first cut comes firstMinutes into the raid, each next one gapMinutes after the last one ended (the power back).
var BlackoutRules = (function () {
  function pick(range, r) { return (range[0] + (range[1] - range[0]) * r) * 60; }

  // rng: () -> 0..1 (the game passes a seeded one in tests). st.cutAt: raid time of the next cut.
  function create(C, rng) {
    rng = rng || Math.random;
    return { phase: 'waiting', t: 0, time: 0, cutAt: pick(C.firstMinutes, rng()), count: 0, rng: rng };
  }

  // Advance dt s. Returns the event of this step: 'warn' | 'cut' | 'back' | 'restored' | null
  function step(st, dt, C) {
    st.time += dt; st.t += dt;
    if (st.phase === 'waiting') {
      if (st.time >= st.cutAt - C.warn) { st.phase = 'warning'; st.t = st.time - (st.cutAt - C.warn); return 'warn'; }
      return null;
    }
    if (st.phase === 'warning') {
      if (st.t >= C.warn) { st.phase = 'dark'; st.t -= C.warn; st.count++; return 'cut'; }
      return null;
    }
    if (st.phase === 'dark') {
      if (st.t >= C.darkMinutes * 60) { st.phase = 'returning'; st.t -= C.darkMinutes * 60; st.cutAt = st.time - st.t + pick(C.gapMinutes, st.rng()); return 'back'; }
      return null;
    }
    if (st.phase === 'returning') {
      if (st.t >= C.back) { st.phase = 'waiting'; st.t = 0; return 'restored'; }
    }
    return null;
  }

  // Is the power out everywhere right now? Only while dark: during the warning it still runs, and it is back when the lamps stutter on
  function out(st) { return !!st && st.phase === 'dark'; }

  // Debug buttons ("blackout now", "power back"): 'warn' starts the warning now, 'cut' goes dark at once, 'back' brings the power back.
  // Returns the event as step would, or null when it does nothing (power back with no blackout).
  function force(st, what, C) {
    if (what === 'warn' && (st.phase === 'waiting' || st.phase === 'returning')) { st.phase = 'warning'; st.t = 0; st.cutAt = st.time + C.warn; return 'warn'; }
    if (what === 'cut' && st.phase !== 'dark') { st.phase = 'dark'; st.t = 0; st.count++; return 'cut'; }
    if (what === 'back' && (st.phase === 'dark' || st.phase === 'warning')) {
      var was = st.phase; st.phase = 'returning'; st.t = 0; st.cutAt = st.time + pick(C.gapMinutes, st.rng());
      return was === 'dark' ? 'back' : 'restored';
    }
    return null;
  }

  // A small hash: the same lamp and time slot always give the same 0..1, so lamps flicker out of step with each other
  function hash(a, b) { var h = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return h - Math.floor(h); }

  // How bright lamp k is (0..1, times its usual level) in this phase. R2042: over the warning the lamps flicker, more and more
  // of them out as the cut comes; coming back, each lamp catches at its own moment in the back s and stutters a little first.
  function lampMul(st, C, k) {
    if (!st || st.phase === 'waiting') return 1;
    if (st.phase === 'dark') return 0;
    var F = C.flicker, slot = Math.floor(st.t * F.rate);
    if (st.phase === 'warning') {
      var f = Math.min(1, st.t / C.warn), pOff = F.warnOff[0] + (F.warnOff[1] - F.warnOff[0]) * f;
      return hash(k + 1, slot) < pOff ? F.low : 1;
    }
    var catchAt = hash(k + 7, 0.5) * F.catchBy;              // returning: when this lamp catches, as a share of back s
    var g = st.t / C.back;
    if (g < catchAt) return 0;
    var stut = F.stutter * (1 - (g - catchAt) / Math.max(0.01, 1 - catchAt));
    return hash(k + 3, slot) < stut ? F.low : 1;
  }

  // R2043: does this door have power? (blackout out: not even the airlocks; otherwise PowerRules.doorPowered)
  function doorPowered(st, on, def) { return out(st) ? false : PowerRules.doorPowered(on, def); }

  // R2043: the extraction countdown (and its green window) is held while the power is out; no new call can be made
  function extractionHeld(st) { return out(st); }

  return { create: create, step: step, out: out, force: force, lampMul: lampMul, doorPowered: doorPowered, extractionHeld: extractionHeld };
})();
