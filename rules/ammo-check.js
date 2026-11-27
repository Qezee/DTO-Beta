// Ammo check states (2026-11-18, Laurent: Full, Over Half, Below Half, Almost Empty, Empty; R747). Pure rules, testable in node.
// AmmoCheckRules.state(mag, magSize, cfg) -> 'full' | 'over' | 'below' | 'almost' | 'empty'
//   cfg = CONFIG.ammoCheck: over (share above which it is Over Half), below (share above which it is Below Half).
//   A one-round weapon (Flare Pistol) is only ever Full or Empty.
var AmmoCheckRules = (function () {
  function state(mag, size, cfg) {
    if (!(mag > 0)) return 'empty';
    if (mag >= size) return 'full';
    var f = mag / size;
    if (f > cfg.over) return 'over';
    if (f > cfg.below) return 'below';
    return 'almost';
  }
  return { state: state };
})();
if (typeof module !== 'undefined') module.exports = AmmoCheckRules;
