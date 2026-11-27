// Space map rules (2026-11-22, Laurent; raid-map-plan.md). No Three.js. Settings: CONFIG.hub.spaceMap. Tests: tests/spacemap.test.js.
// clickable(p): a place with a map file can be picked; one without is a placeholder dot (NO SIGNAL, R1197, R1203).
// place(SM, id) -> the place or null. fileFor(SM, id) -> the map file START RAID loads, or null (unknown or placeholder).
// tag(p) -> the line under a dot's name ('' or 'NO SIGNAL'). tagFor(p, save): 'LOCKED' too; locked(p, save), lockedFile(SM, file, save).
var SpaceMapRules = (function () {
  function clickable(p) { return !!(p && p.file); }
  function place(SM, id) { return ((SM && SM.places) || []).filter(function (p) { return p.id === id; })[0] || null; }
  function fileFor(SM, id) { var p = place(SM, id); return clickable(p) ? p.file : null; }
  function tag(p) { return clickable(p) ? '' : 'NO SIGNAL'; }
  // the place whose map is this file (to light the map being played), or null
  function byFile(SM, file) { return ((SM && SM.places) || []).filter(function (p) { return p.file && p.file === file; })[0] || null; }
  // 2026-11-26 (Laurent, R1539): a place with lock 'quest:<id>' (or a world flag id) stays LOCKED until that quest is done (or the flag is
  // on) in this save. No save (a Test Run) = nothing locked. lockedFile: the same for a map file ('test-map' and files no place names: open).
  function locked(p, save) {
    if (!p || !p.lock || !save) return false;
    if (save.flags && save.flags['debug.allMaps']) return false; // 2026-11-26: the debug console's UNLOCK ALL MAPS
    // 2026-11-27 (Rogue Signal): lock may be a list, and any one of them opens the place; 'accepted:<id>' opens once that quest is taken (active or done)
    return [].concat(p.lock).every(function (one) { return !opens(String(one), save); });
  }
  function opens(f, save) {
    var q;
    if (f.indexOf('quest:') === 0) { q = save.quests && save.quests[f.slice(6)]; return !!(q && q.state === 'done'); }
    if (f.indexOf('accepted:') === 0) { q = save.quests && save.quests[f.slice(9)]; return !!(q && (q.state === 'active' || q.state === 'done')); }
    return !!(save.flags && save.flags[f]);
  }
  function lockedFile(SM, file, save) { return locked(byFile(SM, file), save); }
  function tagFor(p, save) { return !clickable(p) ? 'NO SIGNAL' : locked(p, save) ? 'LOCKED' : ''; }
  return { clickable: clickable, place: place, fileFor: fileFor, tag: tag, byFile: byFile, locked: locked, lockedFile: lockedFile, tagFor: tagFor };
})();
if (typeof module !== 'undefined') module.exports = SpaceMapRules;
