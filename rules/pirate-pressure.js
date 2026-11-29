// Pirate pressure (2026-11-29, Laurent picked P1 to P6, P10, P11): the pure parts of the harder Pirate fights. No DOM, no Three.js:
// tested in tests/pirate-pressure.test.js. Numbers: CONFIG.pirates.pressure (here `PR`); `C` is CONFIG.pirates.
//   PiratePressure.forType(C, list, type)        true when `type` is in `list` (an array of type ids, or 'smart' = C.smart.types)
//   PiratePressure.settle(S, seenT)              P6: degrees added to the spread after seenT s of keeping its target in sight
//   PiratePressure.capFree(cap, slots, id, t)    P10: may Pirate `id` fire at you at time t? slots: { id: last time it fired at you }
//   PiratePressure.capTake(slots, id, t)         P10: note that `id` fired at you at time t
//   PiratePressure.chance(base, max, level)      P1, P3: base odds raised to max at threat level 1
//   PiratePressure.lob(o, to, angleDeg, g, maxV) P1: launch velocity { vx, vy, vz, v } for a lob from o that lands on `to`
//                                                (gravity g); a flatter throw when the angle needs more than maxV; null if out of reach
//   PiratePressure.offAngle(from, to, spot)      P3: degrees between from->to and spot->to (how far round the side the spot is)
//   PiratePressure.threatNew()                   P11: a raid's threat state
//   PiratePressure.threatStep(st, dt, TH, ev)    P11: ev = { loudShots, kills } this step; returns the level (0 to 1)
//   PiratePressure.weights(W, smartTypes, level, boost) P11: the spawn type weights with the smart types (and their groups) raised
//   PiratePressure.isPush(PU, n, meter, inFight) P4: is heard noise n (a pirates.js `heard` entry with kind) a push cue? It must know
//                                                you are about: meter at least PU.minMeter, or inFight (fighting, searching or hunting you)
var PiratePressure = (function () {
  function forType(C, list, type) {
    if (list === 'smart') return !!(C && C.smart && C.smart.types && C.smart.types.indexOf(type) >= 0);
    return !!(list && list.indexOf && list.indexOf(type) >= 0);
  }
  function settle(S, seenT) {
    if (!S || !S.on) return 0;
    var k = S.time > 0 ? Math.min(1, Math.max(0, seenT) / S.time) : 1;
    return S.start + (S.end - S.start) * k;
  }
  function capFree(cap, slots, id, t) {
    if (!cap || !cap.on) return true;
    if (slots[id] != null && t - slots[id] <= cap.hold) return true; // it holds a slot already
    var n = 0;
    for (var k in slots) if (k != id && t - slots[k] <= cap.hold) n++;
    return n < cap.max;
  }
  function capTake(slots, id, t) { slots[id] = t; for (var k in slots) if (t - slots[k] > 30) delete slots[k]; }
  function chance(base, max, level) { var l = Math.max(0, Math.min(1, level || 0)); return base + ((max != null ? max : base) - base) * l; }
  function lob(o, to, angleDeg, g, maxV) {
    var dx = to.x - o.x, dz = to.z - o.z, R = Math.sqrt(dx * dx + dz * dz), h = to.y - o.y;
    if (R < 0.05) return null;
    var ux = dx / R, uz = dz / R;
    function at(a) {
      var c = Math.cos(a), s = Math.sin(a), den = 2 * c * c * (R * Math.tan(a) - h);
      if (den <= 0) return null;
      var v = Math.sqrt(g * R * R / den);
      return { vx: ux * c * v, vy: s * v, vz: uz * c * v, v: v, angle: a * 180 / Math.PI };
    }
    var a0 = angleDeg * Math.PI / 180, r = at(a0);
    if (r && r.v <= maxV) return r;
    // too far for that angle at maxV: the reachable angle nearest to it (the least speed is needed near 45 deg + half the slope)
    var best = null, bd = Infinity;
    for (var d = 5; d <= 70; d += 1) { var q = at(d * Math.PI / 180); if (q && q.v <= maxV && Math.abs(d - angleDeg) < bd) { bd = Math.abs(d - angleDeg); best = q; } }
    return best;
  }
  function offAngle(from, to, spot) {
    var ax = from.x - to.x, az = from.z - to.z, bx = spot.x - to.x, bz = spot.z - to.z;
    var la = Math.sqrt(ax * ax + az * az), lb = Math.sqrt(bx * bx + bz * bz);
    if (la < 1e-6 || lb < 1e-6) return 0;
    var c = (ax * bx + az * bz) / (la * lb);
    return Math.acos(Math.max(-1, Math.min(1, c))) * 180 / Math.PI;
  }
  // Two parts: `base` from the raid's time (never falls) and `heat` from your loud shots and kills (falls when you stay quiet)
  function threatNew() { return { level: 0, base: 0, heat: 0, quietT: 0, time: 0 }; }
  function threatStep(st, dt, TH, ev) {
    if (!TH || !TH.on) return st.level;
    var loud = (ev && ev.loudShots) || 0, kills = (ev && ev.kills) || 0;
    st.time += dt;
    if (loud > 0 || kills > 0) st.quietT = 0; else st.quietT += dt;
    st.base = Math.min(1, st.base + TH.perMinute * dt / 60);
    st.heat = Math.max(0, Math.min(1, st.heat + TH.perLoudShot * loud + TH.perKill * kills - (st.quietT > TH.quietAfter ? TH.quietFall * dt / 60 : 0)));
    st.level = Math.min(1, st.base + st.heat);
    return st.level;
  }
  function weights(W, smartTypes, level, boost, groups) {
    var o = {}, m = 1 + Math.max(0, Math.min(1, level || 0)) * (boost || 0);
    for (var k in W) {
      var t = groups && groups[k] ? groups[k] : k; // a group key (exMarineSquad) counts as its member type
      o[k] = smartTypes.indexOf(t) >= 0 || smartTypes.indexOf(k) >= 0 ? W[k] * m : W[k];
    }
    return o;
  }
  function isPush(PU, n, meter, inFight) {
    return !!(PU && PU.on && n && n.key === 'player' && !n.door && PU.cues.indexOf(n.kind) >= 0 && n.d <= PU.hear && (meter >= PU.minMeter || !!inFight));
  }
  return { forType: forType, settle: settle, capFree: capFree, capTake: capTake, chance: chance, lob: lob, offAngle: offAngle,
           threatNew: threatNew, threatStep: threatStep, weights: weights, isPush: isPush };
})();
if (typeof module !== 'undefined') module.exports = PiratePressure;
