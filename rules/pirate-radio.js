// 2026-11-24 (Laurent): Pirate walkie-talkies. Pure rules (no Three.js, no audio). Settings: CONFIG.pirates.radio.
//   Rogue blips: now and then every Rogue on the map plays the same walkie blip, at about the same time.
//   Callouts: on the maps in callout.maps (Ring Station) a Pirate that spots you radios the others where you are.
// pirates.js plays the sounds (Sfx.radio) and hands the others the noise.
//   PirateRadio.blipStep(st, t, rogues, R, rng) -> true when the blip plays now (st: { next })
//   PirateRadio.delays(n, spread, rng)          -> n delays in s, the first 0, the rest within spread
//   PirateRadio.onMap(R, mapId)                  -> callouts on this map?
//   PirateRadio.spotStep(st, dt, spots, R)       -> true on a fresh spot (st: per Pirate { saw, away })
//   PirateRadio.free(g, t, R)                    -> no other callout in the last gap s;  PirateRadio.mark(g, t)
//   PirateRadio.onChannel(C, type)               -> a Pirate type on the channel (not the Mercenary faction)
//   PirateRadio.hearsSound(R, C, type)           -> this receiver's walkie plays the chatter (soundFrom)
var PirateRadio = (function () {
  'use strict';
  function between(a, rng) { return a[0] + rng() * (a[1] - a[0]); }

  function blipStep(st, t, rogues, R, rng) {
    var B = R && R.blips; if (!R || !R.on || !B || !B.on) return false;
    if (st.next == null) { st.next = t + between(B.firstIn, rng); return false; }
    if (t < st.next) return false;
    st.next = t + between(B.every, rng);
    return rogues > 0; // no Rogue alive: the timer runs on, nothing plays
  }
  function delays(n, spread, rng) {
    var out = []; for (var i = 0; i < n; i++) out.push(i === 0 ? 0 : rng() * (spread || 0));
    return out;
  }
  function onMap(R, mapId) { var K = R && R.callout; return !!(R && R.on && K && K.on && (K.maps || []).indexOf(mapId) >= 0); }
  // A fresh spot: spots now and did not before (or lost you for rearm s since)
  function spotStep(st, dt, spots, R) {
    var K = R.callout;
    if (spots) { st.away = 0; if (st.saw) return false; st.saw = true; return true; }
    if (st.saw) { st.away = (st.away || 0) + dt; if (st.away >= K.rearm) { st.saw = false; st.away = 0; } }
    return false;
  }
  function free(g, t, R) { return g.last == null || t - g.last >= R.callout.gap; }
  function mark(g, t) { g.last = t; }
  function onChannel(C, type) {
    var T = C && C.types && C.types[type];
    return type !== 'mercenary' && !(T && T.faction === 'mercenary');
  }
  function hearsSound(R, C, type) {
    if (R.callout.soundFrom === 'rogues') { var T = C && C.types && C.types[type]; return !!(T && T.rogue); }
    return true;
  }
  return { blipStep: blipStep, delays: delays, onMap: onMap, spotStep: spotStep, free: free, mark: mark, onChannel: onChannel, hearsSound: hearsSound };
})();
