// Flashlight battery rules (Feedback Round 01, R325 to R328). No graphics; numbers in CONFIG.look.flashlight.battery.
// R325: the battery drains only while the light is on (15 min per full battery since 2026-11-25). R326: at 10% or less the light dims and flickers
// now and then, and at 0% it goes out. R328: no HUD, the light itself shows the charge; every run starts full.
var FlashRules = (function () {
  function create() { return { charge: 1, flickerIn: 0, flickerT: 0 }; }

  // Steps the battery. on: the light is switched on. Returns the light's brightness, 0..1 (1 = full beam).
  // mul (optional): drain multiplier, e.g. MothRules.drain for Moths swarming you (R538); 1 when left out.
  function step(st, dt, on, B, rand, mul) {
    rand = rand || Math.random;
    if (on && st.charge > 0) st.charge = Math.max(0, st.charge - B.drainPerMin / 60 * dt * (mul > 0 ? mul : 1));
    if (!on || st.charge <= 0) { st.flickerT = 0; return 0; }
    if (st.charge > B.lowAt) { st.flickerIn = 0; st.flickerT = 0; return 1; }
    // Low: dimmer as it empties, from lowDim at lowAt down to emptyDim at 0
    var k = st.charge / B.lowAt, level = B.emptyDim + (B.lowDim - B.emptyDim) * k;
    // and every few seconds a short flicker (rapid drops towards nothing)
    if (st.flickerT > 0) {
      st.flickerT = Math.max(0, st.flickerT - dt);
      var phase = Math.sin(st.flickerT * B.flickerRate * 2 * Math.PI);
      return phase > 0 ? level * B.flickerLow : level;
    }
    if (st.flickerIn <= 0) st.flickerIn = B.flickerGap[0] + rand() * (B.flickerGap[1] - B.flickerGap[0]);
    st.flickerIn -= dt;
    if (st.flickerIn <= 0) { st.flickerT = B.flickerTime[0] + rand() * (B.flickerTime[1] - B.flickerTime[0]); st.flickerIn = 0; }
    return level;
  }
  return { create: create, step: step };
})();
