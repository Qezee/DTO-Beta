// Lighter colours (2026-11-24, Laurent). Pure rules, no graphics. C = CONFIG.smoking.colours { base, list: [{ id, name, body, stripe?, gifts? }] }.
// save.lighterColours = { id: true } the colours unlocked by gifts to the Prisoner; save.lighterColour = the one picked (UPGRADES tab).
// The base colour is always unlocked. No save (a Test Run): the base colour. C.allFlag (2026-11-26): a save flag that unlocks them all.
var LighterRules = (function () {
  function entry(C, id) { var l = (C && C.list) || []; for (var i = 0; i < l.length; i++) if (l[i].id === id) return l[i]; return null; }
  // 2026-11-24: an id that was merged into another (C.old, Dark Red and Light Red into Red) counts as that one
  function unlocked(C, save, id) {
    if (id === C.base) return true;
    if (C.allFlag && save && save.flags && save.flags[C.allFlag]) return !!entry(C, C.old && C.old[id] ? C.old[id] : id); // 2026-11-26 (Sabotage): every colour
    var got = save && save.lighterColours; if (!got) return false;
    if (got[id]) return true;
    return Object.keys(C.old || {}).some(function (o) { return C.old[o] === id && got[o]; });
  }
  // The colours a gifted item (its loot key) unlocks
  function unlocksOf(C, key) { return ((C && C.list) || []).filter(function (e) { return (e.gifts || []).indexOf(key) >= 0; }).map(function (e) { return e.id; }); }
  // A gift to the Prisoner: unlocks its colours; returns the ids newly unlocked
  function gift(C, save, key) {
    var fresh = unlocksOf(C, key).filter(function (id) { return !unlocked(C, save, id); });
    if (fresh.length) { save.lighterColours = save.lighterColours || {}; fresh.forEach(function (id) { save.lighterColours[id] = true; }); }
    return fresh;
  }
  function pick(C, save, id) { if (!save || !entry(C, id) || !unlocked(C, save, id)) return false; save.lighterColour = id; return true; }
  // The look in use: the picked colour when still valid, else the base
  function look(C, save) { var id = save && save.lighterColour; if (id && C.old && C.old[id]) id = C.old[id]; return (id && entry(C, id) && unlocked(C, save, id)) ? entry(C, id) : entry(C, C.base); }
  return { entry: entry, unlocked: unlocked, unlocksOf: unlocksOf, gift: gift, pick: pick, look: look };
})();
