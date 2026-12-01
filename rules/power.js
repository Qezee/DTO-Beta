// Fusebox rules (brief v0.57, Laurent 2026-11-12, R241 to R248), no graphics.
// One fusebox per floor, on at the start of a run. A tap flips it; after a flip it can't be flipped again for
// CONFIG.power.cooldown s (R243: "yes, yes, but there's a 5 second delay"). Off: that floor's lights are out, its
// doors are frozen as they are (R242), its live cables are harmless, its motion sensors are dead; the Extract keeps power (R246).
var PowerRules = (function () {
  function create() { return { on: true, wait: 0, flips: 0 }; }

  // Returns 'off' or 'on' (the new state) when the switch is thrown, or 'wait' while it is still in its delay
  function flip(st, C) {
    if (st.wait > 0) return 'wait';
    st.on = !st.on; st.wait = C.cooldown; st.flips++;
    return st.on ? 'on' : 'off';
  }

  function step(st, dt) { st.wait = Math.max(0, st.wait - dt); }

  // Does a door have power? The exit (the Extract) always does (R246)
  // 2026-11-30 (Moondocks blackouts, R2043): out = a blackout, when even the Extract is dead
  function doorPowered(on, def, out) { return on || (!!def.exit && !out); }

  return { create: create, flip: flip, step: step, doorPowered: doorPowered };
})();
