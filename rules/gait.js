// The speed gauge (2026-11-20, Laurent): the mouse wheel steps the walking pace between full walk and crouch speed.
// Pure numbers, no game state (tests/gait.test.js).
// GaitRules.step(level, delta, G)      the new level after delta wheel ticks, kept between 1 and G.ticks
// GaitRules.factor(level, G)           0 at the bottom tick (crouch speed) .. 1 at the top tick (full walk)
// GaitRules.walk(level, P, N, G)       what a standing walk at that level is: { f, speed, interval, noise, bob, vol, hazardVol, kind }
//   P = CONFIG.player, N = CONFIG.noise, G = CONFIG.player.speedGauge. kind is 'crouchStep' at the bottom tick (silent, like
//   crouch-walking) and 'walkStep' above it.
var GaitRules = (function () {
  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
  function mix(a, b, f) { return a + (b - a) * f; }
  function step(level, delta, G) { return clamp(Math.round(level + delta), 1, G.ticks); }
  function factor(level, G) { return G.ticks <= 1 ? 1 : clamp((level - 1) / (G.ticks - 1), 0, 1); }
  function walk(level, P, N, G) {
    var f = factor(level, G);
    return {
      f: f,
      speed: mix(P.crouchSpeed, P.walkSpeed, f),
      interval: mix(N.stepInterval.crouch, N.stepInterval.walk, f),
      noise: f <= 0 ? N.crouchWalk : mix(N.crouchWalk, N.walk, f),
      bob: mix(6, 9, f), // head-bob rate: crouch-walk 6, walk 9 (player.js)
      vol: mix(G.stepVol.crouch, G.stepVol.walk, f),
      hazardVol: mix(G.hazardVol.crouch, G.hazardVol.walk, f),
      kind: f <= 0 ? 'crouchStep' : 'walkStep'
    };
  }
  return { step: step, factor: factor, walk: walk };
})();
