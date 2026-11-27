// Smoke Sensitive mode (2026-11-25, Laurent). Picked on the NEW SAVE card (save.smokeSensitive) and never changed later: every
// cigarette becomes a candy bar with the same mechanics. The item ids stay (cigarette, contraband, springStick, per4m); this file
// swaps their names (CONFIG.smoking.candy.names) in the loot table and on every item the save holds. The first-person bar is
// candy-view.js, the rules SmokeRules (s.candy), the Pirates pirates.js. Loaded right after save.js.
//
// SmokeMode.on()        true when the save this tab plays has it (no save: CONFIG.smoking.candy.testOn, or DTO.candy(on))
// SmokeMode.apply()     names in CONFIG and on the save's items follow on(); called on load and when a save is taken (save.js use)
// SmokeMode.rename(x)   the right names on the items in x (an item list, an inventory, a save: walked through)
// SmokeMode.force(v)    debug: true / false overrides on(), null clears it; applies at once
var SmokeMode = (function () {
  var orig = null, origGroup = null, forced = null;
  function K() { return CONFIG.smoking && CONFIG.smoking.candy; }
  function on() {
    if (forced != null) return !!forced;
    var s = typeof Save !== 'undefined' && Save.current ? Save.current() : null;
    if (s) return !!s.smokeSensitive;
    return !!(K() && K().testOn);
  }
  function defs() { return ((CONFIG.loot.items || {}).valuable || []); }
  function remember() {
    if (orig) return;
    orig = {}; defs().forEach(function (d) { if (K().names[d.id]) orig[d.id] = d.name; });
    var ln = marketLine(); origGroup = ln ? ln.name : null;
  }
  function marketLine() { var M = CONFIG.hub && CONFIG.hub.market; return M && M.lines ? M.lines.filter(function (l) { return l.id === 'cigarettes'; })[0] : null; }
  function nameOf(id) { if (!K() || !K().names[id]) return null; remember(); return on() ? K().names[id] : orig[id]; }
  // Walks objects and arrays (items inside Storage items, loadouts, shelves) and renames the cigarette kinds
  function rename(x, seen) {
    if (!x || typeof x !== 'object') return;
    seen = seen || new WeakSet();
    if (seen.has(x) || x.isObject3D || x.isMaterial || x.isBufferGeometry) return; seen.add(x);
    if (Array.isArray(x)) { x.forEach(function (v) { rename(v, seen); }); return; }
    if (x.kind === 'loot' && typeof x.item === 'string') { var n = nameOf(x.item); if (n) x.name = n; }
    for (var k in x) if (Object.prototype.hasOwnProperty.call(x, k) && x[k] && typeof x[k] === 'object') rename(x[k], seen);
  }
  function apply() {
    if (!K()) return;
    remember();
    var c = on();
    defs().forEach(function (d) { if (K().names[d.id]) d.name = c ? K().names[d.id] : orig[d.id]; });
    var ln = marketLine(); if (ln && origGroup) ln.name = c ? K().groupName : origGroup;
    var s = typeof Save !== 'undefined' && Save.current ? Save.current() : null;
    if (s) rename(s);
  }
  // R1469 (2026-11-25): a trader line in these saves (CONFIG.smoking.candy.lines), else the line as written
  function line(t) { var L = K() && K().lines; return on() && L && L[t] ? L[t] : t; }
  // R1469: the Dossier description of a cigarette kind in these saves, else null
  function description(id) { var D = K() && K().descriptions; return on() && D && D[id] ? D[id] : null; }
  function force(v) { forced = v == null ? null : !!v; apply(); return on(); }
  apply();
  return { on: on, apply: apply, rename: rename, force: force, nameOf: nameOf, line: line, description: description };
})();
