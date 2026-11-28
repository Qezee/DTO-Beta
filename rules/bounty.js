// Bounty (2026-11-21, Laurent): the quest manager's rules (tools/bounty.html). No graphics, no game wiring yet.
// A quest definition (CONFIG.hub.quests.list, one entry each):
//   { id, name, trader,                       trader: a CONFIG.hub.traders id
//     needs: { quests: [ids], level: n, flags: [flag ids] },   all must be true for the quest to be offered (0 / empty = no need)
//     map: { mode: 'one' | 'multiple', file },          file: a levels/maps name, for mode 'one'
//     location,                               the map's label ('The RIG' or 'Multiple'), for the QUESTS tab (rules/quests.js)
//     task, dialogue,                         plain text; dialogue = the trader's words above the task in the QUESTS tab (2026-11-24, R1413)
//     objectives: [{ map, id }],              map objectives marked in BluuPrints that the task uses (2026-11-23, R1394)
//     reward: { xp, credits: n (one HUB credit, 2026-11-23; an old draft's { traderId: n } is added up), items: { itemKey: count }, flags: [flag ids set when done], complete, other } }
//       complete: the giver's line in the QUEST COMPLETE pop-up (2026-11-23, R1398); other: free note, not shown in the game
// state (a save, or the tool's test player): { done: { questId: true }, level: n, flags: { flagId: true } }
var BountyRules = (function () {
  function arr(a) { return Array.isArray(a) ? a.filter(function (x) { return x !== '' && x != null; }) : []; }

  // 2026-11-23 (Laurent: "Add the three test quests we made into Bounty"): a quest in the game's shape (CONFIG.hub.quests.list:
  // text, after, level, rewards, goals) is read into Bounty's fields; what Bounty has no field for (goals, start items, key locks,
  // oneRaid) is kept as it is and written back out by the config block.
  var GAME_KEYS = ['goals', 'start', 'raid', 'oneRaid', 'choice', 'afterEnded']; // choice: 2026-11-26, a permanent choice group; afterEnded: 2026-11-27, a quest done or failed
  var FINAL_MAPS = (typeof CONFIG !== 'undefined' && CONFIG.level && CONFIG.level.finalMaps) || [];
  function gameMap(d) {
    var files = (d.goals || []).map(function (g) { return g && g.map; }).filter(Boolean).concat(d.raid && d.raid.map ? [d.raid.map] : []);
    if (files.length && files.every(function (f) { return f === files[0]; })) return { mode: 'one', file: files[0] };
    var byName = FINAL_MAPS.filter(function (f) { return f.name === d.location; })[0];
    if (byName) return { mode: 'one', file: byName.file };
    return d.location ? { mode: 'multiple' } : {};
  }
  function gameReward(r, trader) {
    var out = { xp: r.xp, flags: r.flags, complete: r.complete || '', other: r.other, credits: r.credits, items: {} };
    if (Array.isArray(r.items)) r.items.forEach(function (it) { if (it && it.item) out.items[it.item] = (out.items[it.item] || 0) + Math.max(1, it.count || 1); }); else out.items = r.items || {};
    if (Array.isArray(r.unlock) && r.unlock.length && !out.other) out.other = 'Unlocks: ' + r.unlock.join(', ');
    return out;
  }
  // One HUB credit (2026-11-23): a number; an old draft's credits per trader are added up
  function creditsOf(c) {
    if (c && typeof c === 'object') return Object.keys(c).reduce(function (a, k) { return a + Math.max(0, +c[k] || 0); }, 0);
    return Math.max(0, Math.floor(+c || 0));
  }
  // Fill in every field, so the tool and the game never meet a half quest
  function fix(d) {
    d = d || {};
    var n = d.needs || { quests: d.after, level: d.level }, m = d.map || gameMap(d), r = d.reward || (d.rewards ? gameReward(d.rewards, d.trader) : {});
    var out = {
      id: String(d.id || ''), name: String(d.name || ''), trader: String(d.trader || ''),
      needs: { quests: arr(n.quests), level: Math.max(0, Math.floor(+n.level || 0)), flags: arr(n.flags) },
      map: { mode: m.mode === 'multiple' ? 'multiple' : 'one', file: String(m.file || '') },
      task: String(d.task || d.text || ''), dialogue: String(d.dialogue || ''),
      objectives: (Array.isArray(d.objectives) ? d.objectives : []).concat((d.goals || []).filter(function (g) { return g && g.objective; }).map(function (g) { return { map: g.map, id: g.objective }; }))
        .filter(function (o, i, all) { return all.findIndex(function (x) { return x && o && x.map === o.map && x.id === o.id; }) === i; }) // game quests: from their goals; 2026-11-28: once each (Improvised Plumber's two tanks share one)
        .filter(function (o, i, all) { return o && o.map && o.id && all.findIndex(function (x) { return x && x.map === o.map && x.id === o.id; }) === i; }).map(function (o) { return { map: String(o.map), id: String(o.id) }; }),
      reward: { xp: Math.max(0, +r.xp || 0), credits: creditsOf(r.credits), items: {}, flags: arr(r.flags), complete: String(r.complete || ''), other: String(r.other || '') }
    };
    // 2026-11-23 (Laurent: the pop-up line as its own Bounty field): a Bounty draft from before the field had its pop-up line in Other
    if (d.reward && r.complete === undefined && out.reward.other) { out.reward.complete = out.reward.other; out.reward.other = ''; }
    Object.keys(r.items || {}).forEach(function (k) { var v = Math.floor(+r.items[k] || 0); if (v > 0) out.reward.items[k] = v; });
    out.location = d.location || '';
    GAME_KEYS.forEach(function (k) { if (d[k] !== undefined) out[k] = JSON.parse(JSON.stringify(d[k])); });
    return out;
  }

  // The map label: one map's name, or 'Multiple' (Laurent: "if multiple just say multiple")
  function location(d, mapName) {
    var m = (d && d.map) || {};
    if (m.mode === 'multiple') return 'Multiple';
    if (!m.file) return '';
    return (mapName && mapName(m.file)) || m.file;
  }

  // What still stands between the player and the quest: [] = it is offered. Each entry { kind, id|level, have }
  function missing(d, st) {
    st = st || {}; var done = st.done || {}, flags = st.flags || {}, out = [];
    d.needs.quests.forEach(function (q) { if (!done[q]) out.push({ kind: 'quest', id: q }); });
    if (d.needs.level > 0 && (st.level || 1) < d.needs.level) out.push({ kind: 'level', level: d.needs.level, have: st.level || 1 });
    d.needs.flags.forEach(function (f) { if (!flags[f]) out.push({ kind: 'flag', id: f }); });
    return out;
  }
  function available(d, st) { return !missing(d, st).length && !((st && st.done) || {})[d.id]; }

  // Quests that need this one done
  function unlocks(list, id) { return list.filter(function (d) { return d.needs.quests.indexOf(id) >= 0; }).map(function (d) { return d.id; }); }

  // Every quest in a loop of "needs" (A needs B needs A): such a quest can never be offered
  function inLoops(list) {
    var by = {}, state = {}, bad = {};
    list.forEach(function (d) { by[d.id] = d; });
    function visit(id, stack) {
      if (state[id] === 2) return; if (!by[id]) return;
      if (state[id] === 1) { stack.slice(stack.indexOf(id)).forEach(function (x) { bad[x] = true; }); return; }
      state[id] = 1; stack.push(id);
      by[id].needs.quests.forEach(function (q) { visit(q, stack); });
      stack.pop(); state[id] = 2;
    }
    list.forEach(function (d) { visit(d.id, []); });
    return Object.keys(bad);
  }

  // Problems to show in the tool, per quest id: [text]
  // flagKnown(id): true when a map declares the flag or a quest sets it
  function problems(list, traders, flagKnown) {
    var out = {}, ids = {}, tids = {};
    (traders || []).forEach(function (t) { tids[t.id] = true; });
    list.forEach(function (d) { ids[d.id] = (ids[d.id] || 0) + 1; });
    var loops = inLoops(list);
    function add(id, t) { (out[id] = out[id] || []).push(t); }
    list.forEach(function (d) {
      if (!d.name.trim()) add(d.id, 'No name.');
      if (ids[d.id] > 1) add(d.id, 'Two quests share the id ' + d.id + '.');
      if (!tids[d.trader]) add(d.id, 'No trader picked.');
      if (d.map.mode === 'one' && !d.map.file) add(d.id, 'No map picked.');
      if (!d.task.trim()) add(d.id, 'No task written.');
      d.needs.quests.forEach(function (q) {
        if (q === d.id) add(d.id, 'It needs itself.');
        else if (!ids[q]) add(d.id, 'Needs a quest that no longer exists (' + q + ').');
      });
      if (flagKnown) d.needs.flags.forEach(function (f) { if (!flagKnown(f)) add(d.id, 'Needs the flag ' + f + ', which no map declares and no quest sets.'); });
      if (loops.indexOf(d.id) >= 0 && d.needs.quests.indexOf(d.id) < 0) add(d.id, 'In a loop of needed quests: it can never be offered.');
    });
    return out;
  }

  // Play the chain through: from a start state, take every offered quest and finish it, again and again (level stays fixed).
  // Returns the order quests open in, in waves, and the ones never reached. A dev check only.
  function walk(list, st) {
    st = { done: Object.assign({}, (st && st.done) || {}), flags: Object.assign({}, (st && st.flags) || {}), level: (st && st.level) || 1 };
    var waves = [], guard = 0;
    while (guard++ < 200) {
      var wave = list.filter(function (d) { return available(d, st); });
      if (!wave.length) break;
      waves.push(wave.map(function (d) { return d.id; }));
      wave.forEach(function (d) { st.done[d.id] = true; d.reward.flags.forEach(function (f) { st.flags[f] = true; }); });
    }
    return { waves: waves, never: list.filter(function (d) { return !st.done[d.id]; }).map(function (d) { return d.id; }) };
  }

  // A new id that is not used yet: q1, q2, ...
  function newId(list) { var n = 1, used = {}; list.forEach(function (d) { used[d.id] = true; }); while (used['q' + n]) n++; return 'q' + n; }

  return { GAME_KEYS: GAME_KEYS, fix: fix, location: location, missing: missing, available: available, unlocks: unlocks, inLoops: inLoops, problems: problems, walk: walk, newId: newId };
})();
