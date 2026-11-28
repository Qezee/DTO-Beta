// A new save's onboarding through the Prologue quest (2026-11-27, Laurent, R1812 to R1815). Pure rules, no browser: which step the
// save is on, what the small box on the right says, and whether the loadout meets the equip goal. The overlay and boxes: onboarding.js.
// O = CONFIG.hub.onboarding, defs = CONFIG.hub.quests.list. save.onboard = { step: 'find' | 'questsTab' | 'accept', lightTip, done,
// skipped } (made by SaveRules.create; an older save that had taken a quest is counted done in SaveRules.check).
// Stages, in order:
//   find       the box says O.find ("Find the Old Man"); Tab or talking to anyone opens the menu on the Old Man's trader screen
//   questsTab  forced: his QUESTS tab        accept   forced: ACCEPT on the Prologue
//   stash, equip, raid, extract: the quest's goals one after the other, each one's text in the box (raid: forced RAID tab, then START RAID)
//   handIn     every goal met (extracted): the box says O.find again; the menu, once opened, forces TRADERS, the Old Man's QUESTS tab,
//              then COMPLETE on the Prologue (2026-11-27, Laurent: no longer completed by itself)
//   off        no onboarding (none, finished, skipped, or the Prologue done)
var OnboardRules = (function () {
  var PRE = ['find', 'questsTab', 'accept'];
  function quest(O, defs) { return QuestRules.find(defs, O.quest); }
  function stage(O, save, defs, keyOf) {
    if (!O || !O.on || !save || !save.onboard || save.onboard.done) return 'off';
    var q = (save.quests || {})[O.quest];
    if (!q) return PRE.indexOf(save.onboard.step) >= 0 ? save.onboard.step : 'find';
    if (q.state !== 'active') return 'off';
    var d = quest(O, defs); if (!d) return 'off';
    var gs = QuestRules.goals(d, save, keyOf || function () { return ''; });
    for (var i = 0; i < gs.length; i++) {
      if (gs[i].ok) continue;
      var g = gs[i].goal;
      return g.kind === 'step' ? g.step : g.kind === 'extract' ? 'extract' : 'off';
    }
    return 'handIn'; // every goal met: handed in at the Old Man
  }
  // The stages where every menu opening goes to the Old Man's trader screen
  function forced(st) { return st === 'find' || st === 'questsTab' || st === 'accept'; }
  // What the box on the right says now ('' = no box)
  function boxText(O, save, defs, keyOf) {
    var st = stage(O, save, defs, keyOf);
    if (st === 'find' || st === 'handIn') return O.find || ''; // handIn: back to the Old Man [CLAUDE: Laurent's own line reused]
    if (st === 'off' || st === 'questsTab' || st === 'accept') return '';
    var d = quest(O, defs), gs = QuestRules.goals(d, save, keyOf || function () { return ''; });
    for (var i = 0; i < gs.length; i++) if (!gs[i].ok) return gs[i].goal.text || '';
    return '';
  }
  // The menu was opened on the Old Man's trader screen (find -> questsTab), or his QUESTS tab was clicked (questsTab -> accept)
  function advance(save, from, to) {
    if (!save || !save.onboard || save.onboard.done) return false;
    if ((save.onboard.step || 'find') !== from) return false;
    save.onboard.step = to; return true;
  }

  // ---- the equip goal: E = O.equip { weapon, ammo }; lo = { weapons: [weapon items], inv: { items, quick, worn }, light };
  // isLight(attachment id) -> true for a gun flashlight
  function items(lo) {
    var out = [];
    function walk(list, depth) { (list || []).forEach(function (it) { if (!it) return; out.push(it); if (depth < 3 && it.inner && it.inner.items) walk(it.inner.items, depth + 1); }); }
    var I = lo.inv || {};
    walk(I.items, 0); walk(I.quick, 0); if (I.worn) walk([I.worn], 0); if (I.wallet) walk([I.wallet], 0);
    return out;
  }
  // Weapons.slotsInfo gives rounds as a list, one entry per round in the gun
  function loaded(w) { var r = w.rounds; if (Array.isArray(r)) return r.length > 0; if (typeof r === 'number') return r > 0; if (r && typeof r === 'object') return Object.keys(r).some(function (k) { return r[k] > 0; }); return (w.mag || 0) > 0; }
  function lightWorn(lo, isLight) {
    if (!lo) return false;
    if (lo.light) return true;
    return (lo.weapons || []).some(function (w) { var a = w && w.attach; return !!a && Object.keys(a).some(function (k) { return typeof a[k] === 'string' && isLight && isLight(a[k]); }); });
  }
  function equipOk(E, lo, isLight) {
    if (!E || !lo) return false;
    var ws = (lo.weapons || []).filter(Boolean);
    var gun = ws.some(function (w) { return w.weapon === E.weapon; });
    var ammo = ws.some(function (w) { return w.weapon === E.weapon && loaded(w); }) ||
      items(lo).some(function (it) { return it.kind === 'ammo' && it.family === E.ammo && (it.count || 0) > 0; });
    return gun && ammo && lightWorn(lo, isLight);
  }

  return { stage: stage, forced: forced, boxText: boxText, advance: advance, equipOk: equipOk, lightWorn: lightWorn };
})();
