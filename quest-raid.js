// Trader quests in the raid (2026-11-21, Laurent R1088, R1092). Rules: rules/quests.js; quests: CONFIG.hub.quests.list.
// Only in a raid from the HUB (a Test run has no save, so no quests).
//   QuestRaid.start(save, rand)   after Loot.reset: places the active quests' spawns (Fetch quest items, guaranteed keys) and
//                                 lists the machines to repair on this map
//   QuestRaid.target(px, pz, yaw) the repair spot in front of you within reach, or null: { spot, dist }
//   QuestRaid.hasTool(inv, key)   the tool anywhere in your inventory (grid, bag, quick slots)
//   QuestRaid.done(spot)          a spot repaired: written to the save at once
//   QuestRaid.reach(sp)           the room you stand in: Reach goals of its room ticked (2026-11-28)
//   QuestRaid.watch(dt, inv, kills) the quest nod: goals met or moved on since the last look (2026-11-26)
// Door locks of active quests are set when the map is read (MapLoader, QuestRules.mapPatch).
var QuestRaid = (function () {
  var spots = [], placed = [], nodSt = null, nodT = 0, lastSp = null; // lastSp: the room you were in at the last reach() look // nodSt, nodT: the quest nod's memory this raid and its look timer (watch, below)
  function defs() { // 2026-11-23 (R1394): objective goals filled from the map file
    var d = (CONFIG.hub.quests && CONFIG.hub.quests.list) || [];
    return typeof ObjectiveRules !== 'undefined' && MapLoader.objectivesOf ? ObjectiveRules.resolveDefs(d, MapLoader.objectivesOf) : d;
  }
  function mapName() { return typeof MapLoader !== 'undefined' && MapLoader.loaded ? MapLoader.loaded() : ''; }

  // A quest item or a named key from its loot key ('quest:importantDocument', 'key:Supervisor Key')
  function make(key) {
    var p = String(key).split(':');
    if (p[0] === 'key' && !(CONFIG.loot.keyLevel && CONFIG.loot.keyLevel[p[1]])) {
      var k = LootRules.stashKeyItem(CONFIG.loot); k.unique = p.slice(1).join(':'); return LootRules.stampKey ? LootRules.stampKey(k) : k; // 2026-11-22: a keycard of this map
    }
    return LootRules.pickItem(CONFIG.loot, key, null, Math.random, CONFIG.meds, CONFIG.weapons);
  }
  // floor (2026-11-27): the container's floor, so a room over another floor's (Asclepius's Captain's suite over the Showers) is found
  function inRooms(x, z, rooms, floor) {
    var sp = null;
    if (floor != null) sp = (LEVEL.spaces || []).filter(function (s) { return (s.floor || 1) === floor && LevelGraph.contains(s, x, z); })[0] || null;
    if (!sp) sp = LevelGraph.spaceAt(LEVEL, x, z);
    if (!sp) return false;
    return rooms.indexOf(sp.id) >= 0 || (sp.splitOf && rooms.indexOf(sp.splitOf) >= 0) || rooms.indexOf(String(sp.id).split('.')[0]) >= 0;
  }
  function roomCentre(rooms) {
    var sp = (LEVEL.spaces || []).filter(function (s) { return rooms.indexOf(s.id) >= 0; })[0];
    return sp ? { x: (sp.x0 + sp.x1) / 2, z: (sp.z0 + sp.z1) / 2 } : null;
  }

  function start(save, rand) {
    spots = []; placed = []; nodSt = null; nodT = 0; lastSp = null;
    Loot.all().forEach(function (b) { delete b.used; });
    if (!save) return;
    rand = rand || Math.random;
    var map = mapName(), D = defs();
    QuestRules.raidStart(D, save); // 2026-11-27: one-raid Mark sets left half done by a raid that never ended start again
    // Spawns: into a searchable container of one of the rooms, at random [CLAUDE]; with none there, on the floor in the room's middle
    QuestRules.spawns(D, save, map, HubRules.keyOf).forEach(function (sp) {
      // 2026-11-23 (Laurent): a key placed by hand on the map (container "Holds a key") already spawns every run: no second copy
      var kp = String(sp.item).split(':');
      if (kp[0] === 'key' && Loot.all().some(function (b) { return b.def.keyItem === kp.slice(1).join(':'); })) { placed.push({ item: sp.item, map: true }); return; }
      // 2026-11-27 (Laurent, For Captain Eyes Only): a spawn with a chance and no rooms: every container of the map rolls it (0.1% for
      // the Captain's Keycard); one with rooms: their containers only. Free loot, corpses and weapon racks never roll [CLAUDE].
      if (sp.chance != null) {
        Loot.all().filter(function (b) { return !b.floor && !b.corpse && !b.rack && (!sp.rooms.length || inRooms(b.def.x, b.def.z, sp.rooms, b.def.floor)); }).forEach(function (b) {
          if (rand() >= sp.chance) return; var k = make(sp.item); if (k) { b.items.push(k); placed.push({ item: sp.item, box: b.def.id, chance: sp.chance }); }
        });
        return;
      }
      var it = make(sp.item); if (!it) { console.warn('Quest ' + sp.quest + ': unknown item ' + sp.item); return; }
      // 2026-11-23 (Laurent): a quest item placed in BluuPrints (Free loot holding "Quest Item" + its number) lies on that spot; with
      // several spots for one item, one of the free ones at random. The goal's rooms are used only when the map places none.
      var free = Loot.all().filter(function (b) { return b.floor && !b.rack && b.def.loot === sp.item && !b.used; });
      if (free.length) { var f = free[Math.floor(rand() * free.length)]; f.used = true; Loot.placeFree(f, it); placed.push({ item: sp.item, spot: f.def.id }); return; }
      // sp.free (2026-11-27, Laurent: "any container or on any Free loot spawn"): the rooms' Free loot spots are picked from too
      var boxes = Loot.all().filter(function (b) { return !b.corpse && !b.rack && (!b.floor || (sp.free && !b.used && !/^quest:/.test(b.def.loot || ''))) && inRooms(b.def.x, b.def.z, sp.rooms, b.def.floor); });
      if (boxes.length) {
        var b = boxes[Math.floor(rand() * boxes.length)];
        if (b.floor) { b.used = true; Loot.placeFree(b, it); placed.push({ item: sp.item, spot: b.def.id }); return; }
        b.items.push(it); placed.push({ item: sp.item, box: b.def.id }); return;
      }
      var c = roomCentre(sp.rooms);
      if (c) { Loot.drop(it, c.x, c.z); placed.push({ item: sp.item, floor: [c.x, c.z] }); }
      else console.warn('Quest ' + sp.quest + ': no room ' + sp.rooms.join(', ') + ' on ' + map);
    });
    // Repair spots: the props by id. 2026-11-26: wall and ceiling pieces (Electrical boxes, Security Cameras) load as fixtures, not props
    QuestRules.repairs(D, save, map).forEach(function (r) {
      var byId = function (q) { return q.id === r.prop; }, p = (LEVEL.props || []).filter(byId)[0] || (LEVEL.fixtures || []).filter(byId)[0];
      if (!p) { console.warn('Quest ' + r.quest + ': no prop ' + r.prop + ' on ' + map); return; }
      spots.push(Object.assign({ x: p.x, z: p.z, r: Math.max(p.w || 1, p.d || 1) / 2 }, r));
    });
  }

  function target(px, pz, yaw) {
    var fx = -Math.sin(yaw), fz = -Math.cos(yaw), best = null, bestD = Infinity, R = CONFIG.player.interactRange;
    spots.forEach(function (s) {
      var dx = s.x - px, dz = s.z - pz, dist = Math.max(0, Math.hypot(dx, dz) - s.r);
      if (dist > R) return;
      var l = Math.hypot(dx, dz) || 1;
      if (dist > 0.4 && (dx * fx + dz * fz) / l < 0.6) return;
      if (dist < bestD) { best = s; bestD = dist; }
    });
    return best ? { spot: best, dist: bestD } : null;
  }

  // 2026-11-28 (R1875): the tool item itself (the first one found, same places as hasTool), or null
  function toolItem(inv, key) {
    if (!key) return null;
    var found = null;
    function look(list) { (list || []).forEach(function (it) { if (it && !found && HubRules.keyOf(it) === key) found = it; }); }
    look(inv.quick); look(inv.items); if (inv.worn && inv.worn.inner) look(inv.worn.inner.items); if (inv.wallet && inv.wallet.inner) look(inv.wallet.inner.items);
    return found;
  }
  function hasTool(inv, key) {
    if (!key) return true;
    var found = false;
    function look(list) { (list || []).forEach(function (it) { if (it && HubRules.keyOf(it) === key) found = true; }); }
    look(inv.items); if (inv.worn && inv.worn.inner) look(inv.worn.inner.items); if (inv.wallet && inv.wallet.inner) look(inv.wallet.inner.items); look(inv.quick);
    return found;
  }

  function done(spot) {
    var s = Save.current(); if (!s) return false;
    var ok = QuestRules.repaired(s, spot.quest, spot.goal, spot.prop);
    spots = spots.filter(function (x) { return x !== spot; });
    if (ok) { QuestRules.refresh(defs(), s, HubRules.keyOf); Save.write(); }
    var left = spots.filter(function (x) { return x.quest === spot.quest && x.goal === spot.goal; }).length;
    return { ok: ok, left: left };
  }

  // 2026-11-22 (Laurent, R1135 to R1139): a Light Stick came to rest at (x, z). Each pending Mark room it is in is marked and saved at once.
  // Returns [{ quest, room, left }] (left = rooms still to mark in that goal), empty when nothing was marked.
  function markAt(x, z) {
    var s = Save.current(), out = []; if (!s) return out;
    QuestRules.marks(defs(), s, mapName()).forEach(function (m) {
      m.rooms.forEach(function (room) {
        if (inRooms(x, z, [room]) && QuestRules.marked(s, m.quest, m.goal, room)) out.push({ quest: m.quest, room: room, left: m.rooms.length - 1 });
      });
    });
    if (out.length) { QuestRules.refresh(defs(), s, HubRules.keyOf); Save.write(); }
    return out;
  }

  // 2026-11-28 (Laurent: "a subtask for getting in the right room for a room-specific quest"): sp = the room you stand in (game.js,
  // every frame). When it changes, each pending Reach goal whose rooms hold it is ticked and saved at once; the quest nod shows it.
  // A piece of a split room (splitOf, 's25.w2') counts for its room only when it carries the room's name: The RIG's Public
  // Bathroom is a piece of the Office (s1.w3) opening on the corridor, and must not tick "Get into the Office". Returns [{ quest, goal }].
  function reach(sp) {
    var id = sp ? sp.id : null; if (id === lastSp) return []; lastSp = id;
    var s = Save.current(), out = []; if (!s || !sp) return out;
    var base = sp.splitOf || String(sp.id).split('.')[0], bs = base !== sp.id ? (LEVEL.spaces || []).filter(function (q) { return q.id === base; })[0] : null;
    var piece = base !== sp.id && (!bs || bs.label === sp.label);
    QuestRules.reaches(defs(), s, mapName()).forEach(function (r) {
      var hit = r.rooms.indexOf(sp.id) >= 0 || (piece && r.rooms.indexOf(base) >= 0);
      if (hit && QuestRules.reached(s, r.quest, r.goal)) out.push({ quest: r.quest, goal: r.goal });
    });
    if (out.length) { QuestRules.refresh(defs(), s, HubRules.keyOf); Save.write(); }
    return out;
  }

  // 2026-11-26 (Laurent): the quest nod. Called every frame of a raid from the HUB; looks every CONFIG.hub.quests.nod.every s.
  // inv: the raid's live inventory; kills: this raid's kills (kind -> n). Returns [{ quest, name, goal, kind }] (QuestRules.nods),
  // empty on the first look, which only remembers where every goal stood when the raid began.
  function watch(dt, inv, kills) {
    var N = CONFIG.hub.quests.nod, s = Save.current();
    if (!N || !N.on || !s) return [];
    nodT -= dt; if (nodSt && nodT > 0) return [];
    nodT = N.every || 0.25;
    var hs = [s.stash, inv]; if (inv.worn && inv.worn.inner) hs.push(inv.worn.inner); if (inv.wallet && inv.wallet.inner) hs.push(inv.wallet.inner);
    var D = defs(), r = QuestRules.nods(nodSt, QuestRules.live(D, s, HubRules.keyOf, { kills: kills, holders: hs, map: mapName() }), N.stepKinds);
    nodSt = r.st;
    return r.events.map(function (e) { var d = QuestRules.find(D, e.quest); return Object.assign({ name: (d && d.name) || e.quest }, e); });
  }

  // 2026-11-27 (Laurent): the inventory's QUESTS tab in a raid: each active quest's progress counted live (what you carry, this raid's
  // kills), as the mean of its goals met. { questId: 0..1 }
  function liveProgress(inv, kills) {
    var s = Save.current(); if (!s) return {};
    var hs = [s.stash, inv]; if (inv && inv.worn && inv.worn.inner) hs.push(inv.worn.inner); if (inv && inv.wallet && inv.wallet.inner) hs.push(inv.wallet.inner);
    var by = {}, rows = QuestRules.live(defs(), s, HubRules.keyOf, { kills: kills, holders: hs, map: mapName() });
    rows.forEach(function (r) { (by[r.quest] = by[r.quest] || []).push(r.now / r.need); });
    var out = {}; for (var id in by) out[id] = by[id].reduce(function (a, b) { return a + b; }, 0) / by[id].length;
    Object.defineProperty(out, '_goals', { value: rows }); // 2026-11-27: each goal's live count, for the quest drop-down (hub.js questInfo); not enumerable
    return out;
  }

  // 2026-11-27 (Fear Factor): the names of active quests that want this raid with no flashlight lit ([] = none)
  function noLight() { var s = Save.current(); return s ? QuestRules.noLight(defs(), s, mapName()) : []; }

  return { reach: reach, liveProgress: liveProgress, noLight: noLight, watch: watch, markAt: markAt, start: start, target: target, toolItem: toolItem, hasTool: hasTool, done: done, make: make,
    spots: function () { return spots.slice(); }, placed: function () { return placed.slice(); }, clear: function () { spots = []; placed = []; nodSt = null; lastSp = null; } };
})();
