// The QUESTS tab's list (no graphics). Laurent 2026-11-20 (R1016): two tabs, active and finished quests, in a table that can be
// filtered by location, by who gave it (trader) and by progress %, after Tarkov's task screen.
// defs: CONFIG.hub.quests.list, [{ id, trader, name, location }] (none yet: quests come with the quest plan).
// save.quests[id] = { state: 'active' | 'done', progress: 0..1 }. A quest with no entry has not been given yet and is not listed.
var QuestRules = (function () {
  function rows(defs, quests) {
    var out = [];
    (defs || []).forEach(function (d) {
      var q = quests && quests[d.id]; if (!q || (q.state !== 'active' && q.state !== 'done' && q.state !== 'failed')) return; // failed (2026-11-26): a lost choice, under FINISHED
      out.push({ id: d.id, trader: d.trader, name: d.name || d.id, location: d.location || '', state: q.state,
        progress: q.state === 'done' ? 1 : Math.max(0, Math.min(1, q.progress || 0)) });
    });
    return out;
  }

  // Progress buckets for the filter [CLAUDE]: not started, under half, half or more, complete
  var BUCKETS = { none: [0, 0], low: [0.0001, 0.4999], high: [0.5, 0.9999], full: [1, 1] };
  function inBucket(p, b) { var r = BUCKETS[b]; return !r || (p >= r[0] - 1e-9 && p <= r[1] + 1e-9); }

  // opt: { tab: 'active' | 'done', trader: 'all' | id, location: 'all' | name, progress: 'all' | bucket,
  //        sort: 'trader' | 'name' | 'location' | 'progress', dir: 1 | -1, traderOrder: [ids] }
  function view(list, opt) {
    opt = opt || {};
    var order = opt.traderOrder || [];
    var out = list.filter(function (r) {
      return (r.state === (opt.tab || 'active') || (r.state === 'failed' && opt.tab === 'done')) &&
        (!opt.trader || opt.trader === 'all' || r.trader === opt.trader) &&
        (!opt.location || opt.location === 'all' || r.location === opt.location) &&
        (!opt.progress || opt.progress === 'all' || inBucket(r.progress, opt.progress));
    });
    var key = opt.sort || 'trader', dir = opt.dir === -1 ? -1 : 1;
    function val(r) { return key === 'trader' ? (order.indexOf(r.trader) < 0 ? 99 : order.indexOf(r.trader)) : key === 'progress' ? r.progress : String(r[key] || '').toLowerCase(); }
    return out.map(function (r, i) { return { r: r, i: i }; }).sort(function (a, b) {
      var x = val(a.r), y = val(b.r);
      return (x < y ? -1 : x > y ? 1 : 0) * dir || a.r.name.localeCompare(b.r.name) || a.i - b.i;
    }).map(function (o) { return o.r; });
  }

  // The values a filter can take, from the quests of one tab
  function options(list, tab, key) {
    var seen = {};
    list.forEach(function (r) { if ((r.state === tab || (r.state === 'failed' && tab === 'done')) && r[key]) seen[r[key]] = true; });
    return Object.keys(seen).sort();
  }

  // ---- Trader QUESTS tab (2026-11-21, Laurent: "browse, accept, and complete the available quests" on each trader's screen) ----
  // A quest definition (CONFIG.hub.quests.list) may also carry [CLAUDE, decisions.md; the quests themselves are Laurent's]:
  //   text: the briefing;  after: [quest ids done first];  level: the lowest player level that gets it
  //   goals (R1088, Laurent 2026-11-21: five quest types):
  //     Elimination  { kind: 'kill', who: 'astropod' or [kinds], count, map? }  kills made while the quest is active, MIA raids too (R1090)
  //     Recon        { kind: 'extract', count, map?, afterOthers? }              extracts while it is active; afterOthers: only once the goals before it are met
  //                  who may also be 'pirate:<type>' (2026-11-26: one Pirate type, 'pirate:rogue') or '<kind>:fire' (killed by a Fire
  //                  weapon, CONFIG.hub.quests.fireWeapons: 'astropod:fire'; by one weapon: 'astropod@carbine', 'pirate@carbineQ', 2026-11-26); game.js counts those apart (run.questKills)
  //     Loot         { kind: 'handIn', item: 'upgrade:bolts', count }           items you own, stash included (R1089, HubRules.keyOf), taken when you complete it
  //                  item: a key, a list of keys, 'bio:*' or 'firearm:*' (any non-melee weapon); distinct: true = different keys (see matches() below)
  //     Fetch        { kind: 'fetch', item: 'quest:...', count, map, rooms }     a quest item that spawns in one of the rooms only while the quest is active
  //                                                                             and you don't own one; handed in like Loot
  //     Repair       { kind: 'repair', map, props: [prop ids], tool, time, label }  hold Interact at each prop with the tool in your inventory
  //                  or { kind: 'repair', map, objective: id }: props, tool, time, label from the map's objective (BluuPrints, rules/objectives.js;
  //                  Mark and Fetch goals can name one too, for their rooms). Callers pass defs through ObjectiveRules.resolveDefs.
  //     Mark         { kind: 'mark', map, rooms: [space ids], text }            a Light Stick that comes to rest in each listed room (2026-11-22,
  //                  R1135 to R1139: dropped or tossed, any colour, saved when it lands, kept if you die later)
  //                  { kind: 'flag', flag: 'rig.waterTank' }                     a world flag that is set
  //                  { kind: 'flags', flags: [ids], text }                       2026-11-26: several world flags, one each (Sabotage: planterBurnt:asclepius:<prop>)
  //     Carry        { kind: 'raidCarry', item, count, map, text }              2026-11-26: extract from map with count of the item found in that one
  //                  raid (r.found, game.js: items not brought in); the best raid counts. Pair it with a handIn goal to take them.
  //     Own          { kind: 'own', item, text }                                2026-11-27: found once = met for good (saved the first time you own
  //                  one, home in the stash or grid); never taken. For Captain's Keycard in For Captain Eyes Only.
  //     Step         { kind: 'step', step: id, text }                          2026-11-27 (Prologue): ticked by the game (step() below: 'stash',
  //                  'equip', 'raid'), only once every goal before it is met, so the goals come one after the other
  //     Reach        { kind: 'reach', map, rooms: [space ids], text, or? }      2026-11-28 (Laurent's subtasks): walk into one of the rooms
  //                  (QuestRaid.reach); saved at once, kept if you die. or: { item, props, flags } (orMet) also meets it, as on Own goals.
  //   Repair goals (2026-11-28) count the props in q.fixed, one goal per machine; with an objective, nth: i takes its i-th prop only.
  //   layout: n and goals' was: old index (2026-11-28): a changed goal list; older saves have their counts moved (migrate).
  //   Extract may carry noLight: true (2026-11-27, Fear Factor): the raid counts only if no flashlight was lit in it (r.lit, game.js).
  //   A goal may carry ifFailed: { quest: id, count: n } (2026-11-27, Taste Test, Secret Meeting): its count is n once that quest failed.
  //   afterEnded: [quest ids] (2026-11-27): like after, but a failed quest (a lost choice) counts as ended too.
  //   raid.spawns entries may carry chance (0..1) and no rooms (2026-11-27, Captain's Keycard): every container of the map rolls it.
  //   fetch goals may carry free: true (2026-11-27): Free loot spots of the rooms can hold the item, as well as their containers.
  //   choice: 'group id' (2026-11-26, Laurent's permanent choice): of the quests sharing it, the first accepted one whose goals are all met
  //     wins; every other quest of the group fails for good (state 'failed', never offered again), accepted or not (settle below).
  //   oneRaid: true = every kill goal must be met in one raid (a raid that falls short shows its own counts, and the next starts at 0);
  //     2026-11-27 (Rogue Signal): every Mark goal too (a raid that does not mark them all clears its marks; raidStart clears leftovers)
  //   start: { items: [{ item, count }] } given into the stash when the quest is accepted (a full stash refuses the accept)
  //   raid: { map, doors: { doorId: 'Key Name' }, spawns: [{ item: 'key:Key Name', rooms: [space ids] }] } while the quest is active
  //     on that map: those doors take a unique key lock, and each spawn is placed (unless you own one already)
  //   rewards: { xp, credits (Bolts, paid into the stash), items: [{ item: key, count }], flags: [ids], unlock: [trader ids] }
  // map = a map file name (MapPick, 'test-map', 'ring-station'); none = any map.
  // save.quests[id] = { state: 'active' | 'done' | 'failed', progress, got: [count per goal], fixed: { propId: true }, at, done, failedBy }.
  function find(defs, id) { return (defs || []).filter(function (d) { return d.id === id; })[0] || null; }
  function stateOf(save, id) { var q = save.quests && save.quests[id]; return q ? q.state : 'none'; }
  // 2026-11-27: the quest as it stands for this save: goals with ifFailed take their other count once that quest failed
  function resolve(d, save) {
    if (!d || !(d.goals || []).some(function (g) { return g.ifFailed; })) return d;
    var o = Object.assign({}, d);
    o.goals = d.goals.map(function (g) { return g.ifFailed && stateOf(save, g.ifFailed.quest) === 'failed' ? Object.assign({}, g, { count: g.ifFailed.count }) : g; });
    return o;
  }
  // Why a quest is not offered yet: null = it can be accepted
  function blocked(defs, save, d) {
    if (stateOf(save, d.id) !== 'none') return stateOf(save, d.id);
    if (save.unlocked && save.unlocked.indexOf(d.trader) < 0) return 'locked';
    if ((d.level || 1) > (save.level || 1)) return 'level';
    var miss = (d.after || []).filter(function (id) { return stateOf(save, id) !== 'done'; })
      .concat((d.afterEnded || []).filter(function (id) { var st = stateOf(save, id); return st !== 'done' && st !== 'failed'; }));
    return miss.length ? 'after' : null;
  }
  // One trader's quests in three groups. Quests waiting on others' completion stay hidden; a level lock shows [CLAUDE].
  function offered(defs, save, trader) {
    var out = { available: [], active: [], done: [], later: [], failed: [] };
    (defs || []).forEach(function (d) {
      if (d.trader !== trader) return;
      var b = blocked(defs, save, d);
      if (b === null) out.available.push(d); else if (b === 'active') out.active.push(d); else if (b === 'done') out.done.push(d); else if (b === 'failed') out.failed.push(d);
      else if (b === 'level') out.later.push(d);
    });
    return out;
  }
  // A quest's item row { item, count } made into items. 2026-11-24 (Laurent, R1414 "yes 30 rounds"): for ammo, count is rounds, made
  // into stacks up to the family's stack limit (Ballistics 60, Shells 30, Flares 6) or, for Fuel and Plasma, cells of their size.
  function makeRow(r, ctx) {
    var n = Math.max(1, r.count || 1), first = ctx.make(r.item), out = [];
    if (!first) return out;
    // 2026-11-26 (Doctor's Note, R1553): a key given in the HUB names its map (r.map), so it is that map's keycard and opens its doors
    // (made on the ship it would take the ship's design and fit no door); the colour comes from the map's keycard set (KeycardRules.look)
    if (r.map && first.kind === 'key') { first.map = r.map; delete first.keyHex; }
    if (first.kind !== 'ammo' || typeof first.count !== 'number') {
      out.push(first); for (var i = 1; i < n; i++) { var it = ctx.make(r.item); if (it) out.push(it); } return out;
    }
    var L = (typeof CONFIG !== 'undefined' && CONFIG.loot) || {}, fam = first.family;
    var per = Math.max(1, (L.cellSize && L.cellSize[fam]) || (L.stackLimit && L.stackLimit[fam]) || first.count || n), left = n, cur = first;
    while (left > 0) { if (!cur) cur = ctx.make(r.item); if (!cur) break; cur.count = Math.min(per, left); left -= cur.count; out.push(cur); cur = null; }
    return out;
  }
  // ctx (optional): { make(key) -> item, fits(items) -> bool, add(item) } for the quest's start items
  function accept(defs, save, id, now, ctx) {
    var d = find(defs, id); if (!d || blocked(defs, save, d) !== null) return false;
    var made = [], held = false;
    if (ctx && d.start && d.start.items) {
      d.start.items.forEach(function (r) { made = made.concat(makeRow(r, ctx)); });
      if (ctx.fits && !ctx.fits(made)) { if (!ctx.hold) return false; held = true; } // no room: the trader holds the gift in a Gift Box (2026-11-23)
    }
    (save.quests = save.quests || {})[id] = { state: 'active', progress: 0, got: (d.goals || []).map(function () { return 0; }), fixed: {}, at: now || 0 };
    if (d.layout) save.quests[id].layout = d.layout; // 2026-11-28: taken on the current goal list (migrate)
    if (d.start && d.start.lighter) save.lighter = true; // 2026-11-24 (Laurent): the Old Man's lighter, gear for good (never an item, never lost)
    if (held) ctx.hold(made, 0); else made.forEach(function (it) { ctx.add(it); });
    return true;
  }
  // 2026-11-24 (Laurent): does the player have the lighter? No save (a Test Run): always. Otherwise once a quest that gives it
  // (start.lighter) was accepted: save.lighter, or that quest started or done in an older save. Nothing ever takes it away.
  function hasLighter(defs, save) {
    if (!save) return true;
    if (save.lighter) return true;
    return (defs || []).some(function (d) { var q = ((d.start && d.start.lighter) || d.gaveLighter) && (save.quests || {})[d.id]; return !!(q && (q.state === 'active' || q.state === 'done')); }); // gaveLighter (2026-11-27): gave it before (An Important Document)
  }

  // Items you own with a loot key: the stash and your loadout's grid and bag (not equipped gear, not inside cases [CLAUDE])
  function holders(save) {
    var out = [save.stash], lo = save.loadout;
    if (lo && lo.inv) { out.push(lo.inv); if (lo.inv.worn && lo.inv.worn.inner) out.push(lo.inv.worn.inner); if (lo.inv.wallet && lo.inv.wallet.inner) out.push(lo.inv.wallet.inner); }
    return out;
  }
  function units(it) { return (it.kind === 'ammo' || it.stack) && it.count > 0 ? it.count : 1; }
  // 2026-11-26 (Laurent's next quests): a Loot or Fetch goal's item may be one loot key, a list of keys (any of them: "any Epsis
  // Can"), or a key ending in '*' for every key that starts so ('bio:*' = any Bio item, 'weapon:*' = any weapon).
  // distinct: true counts different keys, one each ("any 5 different weapons"). When several items could be taken, the lowest
  // rarity goes first (R1544, Laurent: "the weapons taken from the player's stash are the lowest rarity first"; the same for
  // every goal that can take more than one kind [CLAUDE]).
  // 'firearm:*' (2026-11-26, Firearm Specialist): any weapon but the melee family (Ballistic, Fuel and Plasma; a `like` weapon by its base).
  function familyOf(id) {
    var W = (typeof CONFIG !== 'undefined' && CONFIG.weapons) || {}, w = W[id], n = 0;
    while (w && !w.family && w.like && n++ < 5) w = W[w.like];
    return w ? w.family || '' : '';
  }
  function matches(item, key) {
    if (Array.isArray(item)) return item.indexOf(key) >= 0;
    item = String(item);
    if (item === 'firearm:*') return key.indexOf('weapon:') === 0 && familyOf(key.slice(7)) !== 'melee' && familyOf(key.slice(7)) !== '';
    return item.slice(-1) === '*' ? key.indexOf(item.slice(0, -1)) === 0 : key === item;
  }
  var RARITY = ['common', 'uncommon', 'rare', 'epic', 'prime'];
  function rank(it) { var R = (typeof CONFIG !== 'undefined' && CONFIG.loot && CONFIG.loot.rarities) || RARITY, i = R.indexOf(it.rarity); return i < 0 ? R.length : i; }
  // Every owned item that fits the goal's item: [{ it, list, key }], lowest rarity first (in the order found within a rarity)
  function owned(save, item, keyOf, hs) { // hs (2026-11-26): other holders than the save's (the raid's live inventory, live() below)
    var out = [];
    (hs || holders(save)).forEach(function (g) { g.items.forEach(function (it) { var k = keyOf(it); if (matches(item, k)) out.push({ it: it, list: g.items, key: k }); }); });
    return out.map(function (o, i) { return { o: o, i: i }; }).sort(function (a, b) { return rank(a.o.it) - rank(b.o.it) || a.i - b.i; }).map(function (x) { return x.o; });
  }
  function have(save, key, keyOf, distinct, hs) {
    var n = 0, seen = {};
    owned(save, key, keyOf, hs).forEach(function (o) { if (!distinct) n += units(o.it); else if (!seen[o.key]) { seen[o.key] = true; n++; } });
    return n;
  }
  // 2026-11-27: owned anywhere, inside cases too (a key in a Keycard Wallet): for Own goals and the "already own it" check of raid spawns
  function ownDeep(save, item, keyOf, hs) {
    var seen = 0;
    function walk(items, depth) { (items || []).forEach(function (it) { if (!it) return; if (matches(item, keyOf(it))) seen++; if (depth < 4 && it.inner && it.inner.items) walk(it.inner.items, depth + 1); }); }
    (hs || holders(save)).forEach(function (g) { if (g) walk(g.items, 0); });
    var lo = save.loadout; if (!hs && lo && lo.quick) walk(lo.quick, 0);
    return seen > 0;
  }
  // 2026-11-28 (Laurent: "add as many subtasks as possible"): how many a goal needs (goals() and live() read it)
  function needOf(g) {
    return g.kind === 'flag' || g.kind === 'own' || g.kind === 'reach' ? 1 : g.kind === 'flags' ? Math.max(1, (g.flags || []).length) : g.kind === 'repair' ? Math.max(1, (g.props || []).length) : g.kind === 'mark' ? Math.max(1, (g.rooms || []).length) : Math.max(1, g.count || 1);
  }
  // 2026-11-28: a Repair goal counts its props saved as fixed (q.fixed, by prop id), so a goal split into one per machine keeps
  // the repairs a save made before the split
  function fixedOf(g, q) { return (g.props || []).filter(function (p) { return !!(q && q.fixed && q.fixed[p]); }).length; }
  // 2026-11-28: or: { item, props, flags, marks: [rooms] } on an Own or Reach goal: met too once you own the item, any of the props is fixed or any
  // of the flags is set, things you can only do after it (the Doctor's Apple in hand: you were in Medical Waste). So a quest
  // already under way, or a room entered another way, is never held back by a subtask added later [CLAUDE].
  function orMet(g, save, q, keyOf, hs) {
    var o = g.or; if (!o) return false;
    if (o.item && keyOf && (have(save, o.item, keyOf, false, hs) > 0 || ownDeep(save, o.item, keyOf, hs))) return true;
    if (o.props && o.props.some(function (p) { return !!(q && q.fixed && q.fixed[p]); })) return true;
    if (o.marks && Object.keys((q && q.marked) || {}).some(function (k) { return o.marks.indexOf(k.split(':').slice(2).join(':')) >= 0; })) return true; // a room marked (R1933)
    return !!(o.flags && o.flags.some(function (f) { return !!(save.flags && save.flags[f]); }));
  }
  // 2026-11-28: a quest whose goals were changed carries layout: n (2 and up); each goal kept from the old list carries was: its
  // old index. A save's record from an older layout has its counts (got) and Light Stick marks moved to the new places once;
  // a new goal starts at 0. Repairs are kept by prop (q.fixed) and need no move.
  function migrate(d, q) {
    var L = (d && d.layout) || 1; if (!q || (q.layout || 1) >= L) return false;
    var old = q.got || [], got = [], to = {}, mk = {};
    (d.goals || []).forEach(function (g, i) { got[i] = g.was != null ? old[g.was] || 0 : 0; if (g.was != null) to[g.was] = i; });
    Object.keys(q.marked || {}).forEach(function (k) { var p = k.split(':'); if (to[p[1]] != null) mk[p[0] + ':' + to[p[1]] + ':' + p.slice(2).join(':')] = true; });
    q.got = got; if (q.marked) q.marked = mk; q.layout = L;
    return true;
  }
  function migrateAll(defs, save) {
    var n = 0;
    Object.keys((save && save.quests) || {}).forEach(function (id) { var d = find(defs, id); if (d && migrate(d, save.quests[id])) n++; });
    return n;
  }
  // How far each goal is: [{ goal, now, need, ok }]
  function goals(d, save, keyOf) {
    d = resolve(d, save);
    var q = (save.quests || {})[d.id] || {}, got;
    migrate(d, (save.quests || {})[d.id]); got = q.got || [];
    var out = (d.goals || []).map(function (g, i) {
      var need = needOf(g), now;
      if (q.state === 'done' || q.forced) now = need; // forced: 2026-11-26 the debug console's FINISH QUESTS (demo-console.js, forceAll)
      else if (g.kind === 'handIn' || g.kind === 'fetch') now = have(save, g.item, keyOf, g.distinct);
      else if (g.kind === 'own') now = got[i] || ownDeep(save, g.item, keyOf) || orMet(g, save, q, keyOf) ? 1 : 0;
      else if (g.kind === 'reach') now = got[i] || orMet(g, save, q, keyOf) ? 1 : 0; // 2026-11-28
      else if (g.kind === 'repair') now = fixedOf(g, q); // 2026-11-28: by prop
      else if (g.kind === 'flag') now = save.flags && save.flags[g.flag] ? 1 : 0;
      else if (g.kind === 'flags') now = (g.flags || []).filter(function (f) { return !!(save.flags && save.flags[f]); }).length;
      else now = got[i] || 0;
      now = Math.min(now, need);
      return { goal: g, now: now, need: need, ok: now >= need };
    });
    // 2026-11-26 (Laurent: "the Pest Control task should require all kills, both Roaches and Astropods, to be completed during one
    // singular raid"): with oneRaid, a kill goal is only ticked when every kill goal was met in the same raid. A raid that fell short
    // keeps its counts on show (lastRaid) but ticks none, so nothing looks banked for the next raid.
    if (d.oneRaid && q.state !== 'done' && !q.forced) {
      var ks = out.filter(function (x) { return x.goal.kind === 'kill'; }), all = ks.every(function (x) { return x.ok; });
      if (!all) ks.forEach(function (x) { x.ok = false; x.lastRaid = true; });
      var ms = out.filter(function (x) { return x.goal.kind === 'mark'; }); // 2026-11-27: one-raid marks are only met all together
      if (!ms.every(function (x) { return x.ok; })) ms.forEach(function (x) { x.ok = false; });
    }
    return out;
  }
  function progressOf(d, save, keyOf) {
    var gs = goals(d, save, keyOf); if (!gs.length) return 1;
    return gs.reduce(function (a, g) { return a + (g.lastRaid ? 0 : g.now / g.need); }, 0) / gs.length; // a one-raid set that fell short adds nothing (2026-11-26)
  }
  // Writes each active quest's progress into the save (the QUESTS tab table reads it)
  // 2026-11-26 (Laurent): a permanent choice (def.choice = group id). An accepted quest of the group that is done, or whose goals are
  // all met, wins; every other quest of the group fails for good (made 'failed' even if never accepted, so it is never offered).
  // Two met at once: the first in the list wins [CLAUDE] (raidEnded settles before the raid's carries, so planters burnt during a raid
  // beat Tomatoes carried out of it). Returns the ids that failed now.
  function settle(defs, save, keyOf) {
    var out = [], groups = {};
    (defs || []).forEach(function (d) { if (d.choice) (groups[d.choice] = groups[d.choice] || []).push(d); });
    Object.keys(groups).forEach(function (gid) {
      var G = groups[gid], win = null;
      G.forEach(function (d) { if (!win && stateOf(save, d.id) === 'done') win = d; });
      G.forEach(function (d) { if (!win && stateOf(save, d.id) === 'active' && goals(d, save, keyOf || function () { return ''; }).every(function (g) { return g.ok; })) win = d; });
      if (!win) return;
      G.forEach(function (d) {
        if (d === win) return; var st = stateOf(save, d.id); if (st === 'failed' || st === 'done') return;
        var q = (save.quests = save.quests || {})[d.id];
        save.quests[d.id] = { state: 'failed', progress: q ? q.progress || 0 : 0, got: q ? q.got : [], failedBy: win.id };
        out.push(d.id);
      });
    });
    return out;
  }
  function rivals(defs, d) { return d && d.choice ? (defs || []).filter(function (x) { return x !== d && x.choice === d.choice; }) : []; }
  function refresh(defs, save, keyOf) {
    migrateAll(defs, save);
    settle(defs, save, keyOf);
    Object.keys(save.quests || {}).forEach(function (id) {
      var q = save.quests[id], d = find(defs, id); if (!d || q.state !== 'active') return;
      (d.goals || []).forEach(function (g, i) {
        if ((g.kind === 'own' && keyOf && ownDeep(save, g.item, keyOf)) || ((g.kind === 'own' || g.kind === 'reach') && orMet(g, save, q, keyOf))) { q.got = q.got || []; q.got[i] = 1; } // found once: kept (2026-11-27); or met: kept (2026-11-28)
      });
      q.progress = progressOf(d, save, keyOf);
    });
  }
  // A raid ended: kills (kind -> n) and an extract on map count toward active quests' kill and extract goals
  function raidEnded(defs, save, r) {
    migrateAll(defs, save);
    settle(defs, save, r.keyOf); // what the raid did in the world (planters burnt) is settled before what it carried out
    Object.keys(save.quests || {}).forEach(function (id) {
      var q = save.quests[id], d = resolve(find(defs, id), save); if (!d || q.state !== 'active') return;
      q.got = q.got || [];
      function killsOf(g) { if (g.map && g.map !== r.map) return 0; return [].concat(g.who).reduce(function (n, k) { return n + ((r.kills && r.kills[k]) || 0); }, 0); }
      if (d.oneRaid) { // all the kill goals in this one raid, or this raid's counts stand (the next raid starts at 0)
        var ks = (d.goals || []).map(function (g, i) { return g.kind === 'kill' ? i : -1; }).filter(function (i) { return i >= 0; });
        var all = ks.every(function (i) { var g = d.goals[i]; return killsOf(g) >= Math.max(1, g.count || 1); });
        var was = ks.every(function (i) { return (q.got[i] || 0) >= Math.max(1, d.goals[i].count || 1); });
        if (!was) ks.forEach(function (i) { var g = d.goals[i]; q.got[i] = all ? Math.max(1, g.count || 1) : Math.min(Math.max(1, g.count || 1), killsOf(g)); });
      }
      (d.goals || []).forEach(function (g, i) {
        if (g.map && g.map !== r.map) return;
        if (g.kind === 'kill' && d.oneRaid) return;
        if (g.afterOthers && !goals(d, save, r.keyOf || function () { return ''; }).slice(0, i).every(function (x) { return x.ok; })) return;
        if (g.kind === 'raidCarry') { if (!r.died) { var n = Math.min(Math.max(1, g.count || 1), (r.found && r.found[g.item]) || 0); if (n > (q.got[i] || 0)) q.got[i] = n; } return; } // the best single raid
        var add = g.kind === 'kill' ? killsOf(g) : g.kind === 'extract' && !r.died && !(g.noLight && r.lit) ? 1 : 0; // noLight (2026-11-27): no flashlight lit that raid
        if (add) q.got[i] = Math.min(Math.max(1, g.count || 1), (q.got[i] || 0) + add);
      });
    });
    raidStart(defs, save); // 2026-11-27: one-raid Mark sets the raid did not finish start again
    settle(defs, save, r.keyOf); // then what it carried out
  }
  // 2026-11-27 (Rogue Signal): a oneRaid quest whose Mark goals are not all met loses its marks (at a raid's end, and at the next
  // raid's start in case the last one never ended, closed page). Returns the ids cleared.
  function raidStart(defs, save) {
    var out = [];
    migrateAll(defs, save); // 2026-11-28: before the raid reads goal indices (repair spots, marks, reach rooms)
    Object.keys(save.quests || {}).forEach(function (id) {
      var q = save.quests[id], d = find(defs, id); if (!d || !d.oneRaid || q.state !== 'active' || q.forced) return;
      var ms = (d.goals || []).map(function (g, i) { return g.kind === 'mark' ? i : -1; }).filter(function (i) { return i >= 0; });
      if (!ms.length) return;
      if (ms.every(function (i) { return (q.got && q.got[i] || 0) >= Math.max(1, (d.goals[i].rooms || []).length); })) return;
      var rs = (d.goals || []).map(function (g, i) { return g.kind === 'reach' ? i : -1; }).filter(function (i) { return i >= 0; }); // 2026-11-28 (R1933): the Get to subtasks start again with the marks
      if (!ms.concat(rs).some(function (i) { return q.got && q.got[i]; })) return;
      rs.forEach(function (i) { q.got[i] = 0; });
      ms.forEach(function (i) {
        q.got[i] = 0;
        Object.keys(q.marked || {}).forEach(function (k) { if (k.indexOf(id + ':' + i + ':') === 0) delete q.marked[k]; });
      });
      out.push(id);
    });
    return out;
  }
  // 2026-11-26 (Laurent, R1572): the debug console marks every active quest's goals met (q.forced); handing it in still pays the
  // rewards (a hand-in item you don't own is simply not taken). Returns the ids marked.
  function forceAll(save) {
    return Object.keys(save.quests || {}).filter(function (id) { var q = save.quests[id]; if (q.state !== 'active') return false; q.forced = true; q.progress = 1; return true; });
  }
  function canComplete(d, save, keyOf) {
    var q = (save.quests || {})[d.id]; if (!q || q.state !== 'active') return false;
    return goals(d, save, keyOf).every(function (g) { return g.ok; });
  }
  // Takes n units of the goal's item from the holders, lowest rarity first (whole items first, then a stack's share).
  // distinct: one item of each of n different keys.
  function take(save, key, n, keyOf, distinct) {
    var seen = {};
    owned(save, key, keyOf).forEach(function (o) {
      if (n <= 0) return;
      if (distinct) { if (seen[o.key]) return; seen[o.key] = true; }
      var it = o.it, u = distinct ? 1 : units(it);
      if (distinct && units(it) > 1) { it.count -= 1; n -= 1; return; }
      if (u <= n) { o.list.splice(o.list.indexOf(it), 1); n -= u; } else { it.count -= n; n = 0; }
    });
    return n <= 0;
  }
  // Complete: hand-in items taken, then rewards. ctx: { keyOf, make(key) -> item, add(item) -> bool (into the stash),
  // addXp(n), unlock(id), now }. The stash must hold every reward item first, or nothing happens (why: 'stash').
  function complete(defs, save, id, ctx) {
    var d = resolve(find(defs, id), save); if (!d || !canComplete(d, save, ctx.keyOf)) return { ok: false, why: 'goals' };
    var rw = d.rewards || {}, made = [];
    (rw.items || []).forEach(function (r) { made = made.concat(makeRow(r, ctx)); });
    var held = (ctx.fits && !ctx.fits(made)) || (rw.credits && ctx.canPay && !ctx.canPay(rw.credits, made)); // no room (the Bolts reward needs room too, 2026-11-23)
    if (held && !ctx.hold) return { ok: false, why: 'stash' };
    (d.goals || []).forEach(function (g) { if (g.kind === 'handIn' || g.kind === 'fetch') take(save, g.item, Math.max(1, g.count || 1), ctx.keyOf, g.distinct); });
    if (held) ctx.hold(made, rw.credits || 0); // the trader keeps the reward in a Gift Box (2026-11-23)
    else { made.forEach(function (it) { ctx.add(it); }); if (rw.credits && ctx.pay) ctx.pay(rw.credits); } // rewards.credits = Bolts, put into the stash (2026-11-23)
    if (rw.xp && ctx.addXp) ctx.addXp(rw.xp);
    (rw.flags || []).forEach(function (f) { (save.flags = save.flags || {})[f] = true; });
    (rw.unlock || []).forEach(function (t) { if (ctx.unlock) ctx.unlock(t); });
    var q = save.quests[id]; q.state = 'done'; q.progress = 1; q.done = ctx.now || 0;
    settle(defs, save, ctx.keyOf); // a choice quest done: the rest of its group fails (2026-11-26)
    return { ok: true, items: made, held: !!held };
  }

  // 2026-11-27 (Prologue): the game did step `id` (opened the stash, equipped, started a raid). Ticks each active quest's first
  // unmet Step goal of that id whose goals before it are all met. Returns [{ quest, goal }] ticked.
  function step(defs, save, id, keyOf) {
    var out = [];
    migrateAll(defs, save);
    Object.keys(save.quests || {}).forEach(function (qid) {
      var q = save.quests[qid], d = find(defs, qid); if (!d || q.state !== 'active') return;
      var gs = goals(d, save, keyOf || function () { return ''; });
      for (var i = 0; i < gs.length; i++) {
        if (gs[i].ok) continue;
        if (gs[i].goal.kind === 'step' && gs[i].goal.step === id) { q.got = q.got || []; q.got[i] = 1; q.progress = progressOf(d, save, keyOf || function () { return ''; }); out.push({ quest: qid, goal: i }); }
        break; // the first unmet goal only
      }
    });
    return out;
  }

  // ---- In the raid (quest-raid.js) ----
  function activeOn(defs, save, map) {
    return (defs || []).filter(function (d) { var q = save && save.quests && save.quests[d.id]; return q && q.state === 'active'; })
      .filter(function (d) { return !map || (d.raid && d.raid.map === map) || (d.goals || []).some(function (g) { return g.map === map; }); });
  }
  // 2026-11-28 (Laurent): a done quest's keyRounds { map, every, keys }: each raid on that map counts one (save.keyRounds[quest id]);
  // the keys are left out of their hand-placed spots but on every 'every'-th raid. Returns the key names left out this raid. Counts the raid (call once per raid start)
  function keyRound(defs, save, map) {
    var off = [];
    if (!save || !map) return off;
    (defs || []).forEach(function (d) {
      var kr = d.keyRounds, q = save.quests && save.quests[d.id]; if (!kr || kr.map !== map || !q || q.state !== 'done') return;
      save.keyRounds = save.keyRounds || {};
      var n = save.keyRounds[d.id] = (save.keyRounds[d.id] || 0) + 1;
      if (n % (kr.every || 1) !== 0) off = off.concat(kr.keys || []);
    });
    return off;
  }
  // The map file before it is built (MapLoader.fromAddress): doors of active quests take their unique key lock. Returns door ids changed.
  function mapPatch(defs, save, map, raw) {
    var out = [];
    activeOn(defs, save, map).forEach(function (d) {
      if (!d.raid || d.raid.map !== map || !d.raid.doors) return;
      (raw.doors || []).forEach(function (dr) {
        var k = d.raid.doors[dr.id]; if (!k) return;
        dr.key = 'unique'; dr.keyName = k; delete dr.open; delete dr.jammed; out.push(dr.id);
      });
    });
    return out;
  }
  // What to place this raid: [{ item: key, rooms, quest }]. Fetch items while their goal is not met; raid spawns; none you own already.
  function spawns(defs, save, map, keyOf) {
    var out = [];
    activeOn(defs, save, map).forEach(function (d) {
      var gs = goals(d, save, keyOf);
      (d.goals || []).forEach(function (g, i) { if (g.kind === 'fetch' && g.map === map && !gs[i].ok) for (var n = gs[i].now; n < gs[i].need; n++) out.push({ item: g.item, rooms: g.rooms || [], quest: d.id, free: !!g.free }); });
      if (d.raid && d.raid.map === map) (d.raid.spawns || []).forEach(function (sp) { if (!have(save, sp.item, keyOf) && !(/^key:/.test(sp.item) && ownDeep(save, sp.item, keyOf))) out.push({ item: sp.item, rooms: sp.rooms || [], quest: d.id, chance: sp.chance }); });
    });
    return out;
  }
  // Repair spots still to do on this map: [{ quest, goal (index), prop, tool, time, label }]
  function repairs(defs, save, map) {
    var out = [];
    activeOn(defs, save, map).forEach(function (d) {
      var q = save.quests[d.id];
      (d.goals || []).forEach(function (g, i) {
        if (g.kind !== 'repair' || g.map !== map) return;
        (g.props || []).forEach(function (p) { if (!(q.fixed && q.fixed[p])) out.push({ quest: d.id, goal: i, prop: p, tool: g.tool, time: g.time || 5, label: g.label || 'TODO_MACHINE' }); });
      });
    });
    return out;
  }
  // One prop repaired: saved at once (a death after it keeps it [CLAUDE])
  function repaired(save, questId, goalIndex, prop) {
    var q = save.quests && save.quests[questId]; if (!q || q.state !== 'active') return false;
    q.fixed = q.fixed || {}; if (q.fixed[prop]) return false;
    q.fixed[prop] = true; q.got = q.got || []; q.got[goalIndex] = (q.got[goalIndex] || 0) + 1;
    return true;
  }

  // Rooms still to mark on this map: [{ quest, goal (index), rooms: [unmarked space ids], text }]
  function marks(defs, save, map) {
    var out = [];
    activeOn(defs, save, map).forEach(function (d) {
      var q = save.quests[d.id];
      (d.goals || []).forEach(function (g, i) {
        if (g.kind !== 'mark' || g.map !== map) return;
        var left = (g.rooms || []).filter(function (r) { return !(q.marked && q.marked[d.id + ':' + i + ':' + r]); });
        if (left.length) out.push({ quest: d.id, goal: i, rooms: left, text: g.text || '' });
      });
    });
    return out;
  }
  // One room marked: saved at once (a death after it keeps it, like a repair). False if it was marked already.
  function marked(save, questId, goalIndex, room) {
    var q = save.quests && save.quests[questId]; if (!q || q.state !== 'active') return false;
    var k = questId + ':' + goalIndex + ':' + room; q.marked = q.marked || {}; if (q.marked[k]) return false;
    q.marked[k] = true; q.got = q.got || []; q.got[goalIndex] = (q.got[goalIndex] || 0) + 1;
    return true;
  }
  // 2026-11-28 (Laurent: "a subtask for getting in the right room"): Reach goals still to do on this map: [{ quest, goal (index),
  // rooms: [space ids], text }]. Ticked the moment you walk into one of the rooms (QuestRaid.reach), saved at once like a repair.
  function reaches(defs, save, map) {
    var out = [];
    activeOn(defs, save, map).forEach(function (d) {
      var q = save.quests[d.id];
      (d.goals || []).forEach(function (g, i) { if (g.kind === 'reach' && g.map === map && !(q.got && q.got[i])) out.push({ quest: d.id, goal: i, rooms: g.rooms || [], text: g.text || '' }); });
    });
    return out;
  }
  function reached(save, questId, goalIndex) {
    var q = save.quests && save.quests[questId]; if (!q || q.state !== 'active') return false;
    q.got = q.got || []; if (q.got[goalIndex]) return false;
    q.got[goalIndex] = 1; return true;
  }

  // ---- 2026-11-26 quest nod (Laurent: "a small visual indicator when a player succeeds a task or subtask in a quest, as well as a
  // sound effect ... very minimal"). CONFIG.hub.quests.nod; QuestRaid.watch calls these during the raid.
  // live(): every active quest's goals as they stand right now in the raid: [{ quest, goal (index), kind, now, need }].
  // o: { kills: this raid's kills (kind -> n, as raidEnded reads them), holders: the live grids (stash, raid grid, bag), map }.
  // Kill goals add this raid's kills to what is banked (a oneRaid set: this raid's kills only); Loot and Fetch goals count the
  // live grids; Repair, Mark and Flag goals are saved the moment they happen; Extract goals only move when the raid ends.
  function live(defs, save, keyOf, o) {
    o = o || {}; var out = [];
    migrateAll(defs, save);
    activeOn(defs, save).forEach(function (d) {
      var q = save.quests[d.id], got = q.got || [];
      if (q.forced) return;
      d = resolve(d, save);
      (d.goals || []).forEach(function (g, i) {
        var need = needOf(g), now;
        if (g.kind === 'handIn' || g.kind === 'fetch') now = have(save, g.item, keyOf, g.distinct, o.holders);
        else if (g.kind === 'own') now = got[i] || ownDeep(save, g.item, keyOf, o.holders) || orMet(g, save, q, keyOf, o.holders) ? 1 : 0;
        else if (g.kind === 'reach') now = got[i] || orMet(g, save, q, keyOf, o.holders) ? 1 : 0; // 2026-11-28
        else if (g.kind === 'repair') now = fixedOf(g, q); // 2026-11-28: by prop
        else if (g.kind === 'flags') now = (g.flags || []).filter(function (f) { return !!(save.flags && save.flags[f]); }).length;
        else if (g.kind === 'flag') now = save.flags && save.flags[g.flag] ? 1 : 0;
        else if (g.kind === 'kill') {
          var k = g.map && o.map && g.map !== o.map ? 0 : [].concat(g.who).reduce(function (n, w) { return n + ((o.kills && o.kills[w]) || 0); }, 0);
          now = d.oneRaid ? k : (got[i] || 0) + k;
        } else now = got[i] || 0;
        out.push({ quest: d.id, goal: i, kind: g.kind, now: Math.min(now, need), need: need });
      });
    });
    return out;
  }
  // nods(st, rows, stepKinds): what changed since the last look. st: the raid's memory (null on the first look: it only remembers);
  // each goal keeps its highest count this raid, so dropping an item and picking it back up nods once. Returns
  // { st, events: [{ quest, goal, kind: 'step' | 'goal' | 'quest' }] }: 'step' = one more toward a goal of a kind in stepKinds
  // (one repair, one room marked, one quest item), 'goal' = a goal met, 'quest' = the quest's last goal met (ready to hand in).
  function nods(st, rows, stepKinds) {
    var first = !st; st = st || { best: {}, full: {} };
    var ev = [], byQ = {};
    rows.forEach(function (r) {
      var k = r.quest + ':' + r.goal, b = st.best[k];
      (byQ[r.quest] = byQ[r.quest] || []).push(r);
      if (b != null && r.now <= b) return;
      st.best[k] = r.now;
      if (first || b == null) return;
      if (r.now >= r.need) ev.push({ quest: r.quest, goal: r.goal, kind: 'goal' });
      else if ((stepKinds || []).indexOf(r.kind) >= 0) ev.push({ quest: r.quest, goal: r.goal, kind: 'step' });
    });
    Object.keys(byQ).forEach(function (id) {
      var all = byQ[id].every(function (r) { return st.best[r.quest + ':' + r.goal] >= r.need; });
      if (all && !st.full[id]) { st.full[id] = true; if (!first) { ev = ev.filter(function (e) { return e.quest !== id; }); ev.push({ quest: id, goal: -1, kind: 'quest' }); } }
    });
    return { st: st, events: ev };
  }

  // 2026-11-27 (Fear Factor): does an active quest still want a raid on this map with no flashlight lit? Its quest names, or [].
  // 2026-11-28 (Laurent, R1871): what the accepted quests still need, as item patterns (match one with needs()): the items of
  // Fetch and Hand-in goals, the item of an Own goal not met yet, and the tool of a Repair goal with props left to repair
  // (the Multitool). Defs should be resolved (ObjectiveRules.resolveDefs) so map objectives carry their tool.
  function needed(defs, save) {
    var out = [];
    migrateAll(defs, save);
    (defs || []).forEach(function (d) {
      var q = save && save.quests && save.quests[d.id]; if (!q || q.state !== 'active') return;
      (resolve(d, save).goals || []).forEach(function (g, i) {
        if ((g.kind === 'fetch' || g.kind === 'handIn' || g.kind === 'raidCarry') && g.item) out.push(g.item);
        else if (g.kind === 'own' && g.item && !(q.got && q.got[i])) out.push(g.item);
        else if (g.kind === 'repair' && g.tool && (g.props || []).some(function (p) { return !(q.fixed && q.fixed[p]); })) out.push(g.tool);
      });
    });
    return out;
  }
  function needs(list, key) { return !!key && (list || []).some(function (item) { return matches(item, key); }); }
  function noLight(defs, save, map) {
    migrateAll(defs, save);
    return activeOn(defs, save, map).filter(function (d) {
      var q = save.quests[d.id] || {}; if (q.forced) return false;
      return (d.goals || []).some(function (g, i) { return g.kind === 'extract' && g.noLight && g.map === map && ((q.got || [])[i] || 0) < Math.max(1, g.count || 1); });
    }).map(function (d) { return d.name || d.id; });
  }

  return { needOf: needOf, migrate: migrate, migrateAll: migrateAll, reaches: reaches, reached: reached, needed: needed, needs: needs, step: step, noLight: noLight, raidStart: raidStart, resolve: resolve, live: live, nods: nods, forceAll: forceAll, marks: marks, marked: marked, activeOn: activeOn, keyRound: keyRound, mapPatch: mapPatch, spawns: spawns, repairs: repairs, repaired: repaired,
    rows: rows, view: view, options: options, BUCKETS: BUCKETS,
    find: find, blocked: blocked, offered: offered, accept: accept, hasLighter: hasLighter, goals: goals, progressOf: progressOf, refresh: refresh,
    raidEnded: raidEnded, canComplete: canComplete, complete: complete, have: have, take: take, settle: settle, rivals: rivals };
})();
