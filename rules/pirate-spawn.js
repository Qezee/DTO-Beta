// Pirate spawn rules (R257, R263, R342, R343, R344), pure logic. Placement reuses SpawnRules (a random space, out of the player's sight).
// The first Pirate comes at CONFIG.pirates.firstSpawnAt, then after a random gap inside CONFIG.pirates.gap. The cap counts units:
// a Pirate is 1, a Raider group is CONFIG.pirates.raiderGroupCountsAs.
var PirateSpawn = (function () {
  function between(range, rand) { return range[0] + rand() * (range[1] - range[0]); }

  // test: the ?pirates switch (testFirstAt, testGap)
  function create(C) { return { next: C.test ? C.testFirstAt : C.firstSpawnAt, spawned: 0 }; }

  // Units in use. list: [{ type, squad, hp }]; a squad (Raider group) counts once while any member lives
  function units(C, list) {
    var n = 0, groups = {};
    list.forEach(function (p) {
      if (!(p.hp > 0)) return;
      if (p.squad) { if (!groups[p.squad]) { groups[p.squad] = true; n += C.raiderGroupCountsAs; } }
      else n += 1;
    });
    return n;
  }
  // 2026-11-22: spawn keys that make a group (CONFIG.pirates.groups: key -> member type; the Raider group, the Ex-Marine Squad)
  function groupOf(C, key) { var G = C.groups || { raider: 'raider' }; return Object.prototype.hasOwnProperty.call(G, key) ? G[key] : null; }
  function isGroup(C, key) { return !!groupOf(C, key); }
  // Cost of a type if it spawns now
  function cost(C, type) { return isGroup(C, type) ? C.raiderGroupCountsAs : 1; }

  // Weighted type roll from CONFIG.pirates.typeWeights
  function rollType(C, rand) {
    var keys = Object.keys(C.typeWeights).filter(function (k) { return C.typeWeights[k] > 0; });
    var total = keys.reduce(function (s, k) { return s + C.typeWeights[k]; }, 0), r = rand() * total;
    for (var i = 0; i < keys.length; i++) { r -= C.typeWeights[keys[i]]; if (r < 0) return keys[i]; }
    return keys[keys.length - 1];
  }

  // D5 (R356): the types of one batch. One Raider group (when the first roll is a Raider), else 2 to 3 members drawn from the other types.
  // test mode (?pirates): one at a time, as before.
  function rollBatch(C, rand) {
    var first = rollType(C, rand);
    if (isGroup(C, first)) return [first];
    var n = C.test ? 1 : C.batch.size[0] + Math.floor(rand() * (C.batch.size[1] - C.batch.size[0] + 1)), out = [first], tries = 0;
    while (out.length < n && tries++ < 50) { var t = rollType(C, rand); if (!isGroup(C, t)) out.push(t); }
    return out;
  }
  // What fits in `free` cap units: a Raider group needs all of its cost; others spawn what fits, at least minSize (test mode: 1). Returns the types, or null (wait).
  function fitBatch(C, types, free) {
    if (isGroup(C, types[0])) return free >= cost(C, types[0]) ? types : null;
    var fit = types.slice(0, Math.max(0, free)), need = C.test ? 1 : C.batch.minSize;
    return fit.length >= need ? fit : null;
  }
  // 2026-11-28 (Laurent): the raid-start batch, C.startCount Pirates rolled from typeWeights; a group costs its cap units, and the
  // whole batch stays under maxAlive. Returns the types ([] when startCount is 0).
  function startBatch(C, rand) {
    var want = Math.min(C.startCount || 0, C.maxAlive), out = [], used = 0, tries = 0;
    while (used < want && tries++ < 200) { var t = rollType(C, rand), c = cost(C, t); if (used + c > want) continue; out.push(t); used += c; }
    return out;
  }
  // Is a spawn due? ctx: { t, units }. The timer holds at the cap; a spawn happens as soon as a slot frees.
  function due(st, C, ctx) { return C.enabled && ctx.t >= st.next && ctx.units < C.maxAlive; }
  // After a spawn: the next gap (random, R257). In test mode the short test gap
  function spawned(st, C, t, rand) { st.next = t + between(C.test ? C.testGap : C.gap, rand); st.spawned++; }
  function failed(st, C, t) { st.next = t + C.spawn.retryDelay; }

  // What a new Pirate carries (R344): { weapon: id, stashKey: bool, crowbar: bool (2026-11-17, C.crowbarChance) }
  // 2026-11-20 (Laurent): a type may always carry a Crowbar or a Stash Key (types.<type>.crowbar / .stashKey: the Rogue)
  function gearFlags(C, rand, type, o) {
    var T = type && C.types[type] || {};
    o.stashKey = rand() < C.stashKeyChance || !!T.stashKey;
    o.crowbar = rand() < (C.crowbarChance || 0) || !!T.crowbar;
    return o;
  }
  function loadout(C, rand, type) {
    var fixed = type && C.types[type] && C.types[type].weapon; // 2026-11-14: the Hunter always carries the Bulkhead
    var pool = type && C.types[type] && C.types[type].weapons; // 2026-11-17 (R566): the Mercenary: one of its own list, equal odds
    if (!fixed && pool && pool.length) fixed = pool[Math.min(pool.length - 1, Math.floor(rand() * pool.length))];
    if (fixed) return gearFlags(C, rand, type, { weapon: fixed });
    var keys = Object.keys(C.weaponWeights), total = keys.reduce(function (s, k) { return s + C.weaponWeights[k]; }, 0), r = rand() * total, w = keys[keys.length - 1];
    for (var i = 0; i < keys.length; i++) { r -= C.weaponWeights[keys[i]]; if (r < 0) { w = keys[i]; break; } }
    return gearFlags(C, rand, type, { weapon: w });
  }

  // 2026-11-24 (Laurent): a random attachment set for a Pirate's gun (types.<type>.attachRoll: the Rogue). R = CONFIG.pirates.attachRoll,
  // A = CONFIG.attachments, views = CONFIG.weaponModels.views, rarityOf(attId) -> the item's rarity. Each slot stays empty at R.empty odds,
  // else gets one fitting attachment picked by R.weights[its rarity] (rarer = less likely). Returns an attach object ({ sight: 'redDot', ... },
  // plus lightCharge when a Tactical item is on) or null when every slot came up empty.
  // An attachment's rarity: its entry in CONFIG.loot.items under its cat ('attachment', or 'light' for the gun flashlights); 'common' if none
  function attachRarity(L, A, id) {
    var d = A.items[id] || {}, list = (L.items || {})[d.cat || 'attachment'] || [], e = list.filter(function (x) { return x.id === id; })[0];
    return e ? e.rarity : 'common';
  }
  function rollAttach(R, A, views, weaponId, rarityOf, rand) {
    if (!R || !A || !AttachRules.hasSlots(A, weaponId)) return null;
    var W = R.weights || {}, out = null, ch = R.charge || [1, 1];
    (A.slots || []).forEach(function (slot) {
      if (rand() < (R.empty || 0)) return;
      var ids = Object.keys(A.items || {}).filter(function (k) { return A.items[k].slot === slot && (W[rarityOf(k)] || 0) > 0 && AttachRules.fits(A, views, weaponId, k); });
      if (!ids.length) return;
      var tot = ids.reduce(function (s, k) { return s + W[rarityOf(k)]; }, 0), r = rand() * tot, id = ids[ids.length - 1];
      for (var i = 0; i < ids.length; i++) { r -= W[rarityOf(ids[i])]; if (r < 0) { id = ids[i]; break; } }
      var res = AttachRules.put(A, views, weaponId, out, id, ch[0] + rand() * (ch[1] - ch[0]));
      if (res.ok) out = res.attach;
    });
    return out;
  }

  // Spots for a Raider group around a first spot: the leader's spot, then the others in a ring `spacing` m away, kept inside the space
  function groupSpots(spot, space, n, spacing) {
    var out = [{ x: spot.x, z: spot.z, space: spot.space }];
    for (var i = 1; i < n; i++) {
      var a = (i / Math.max(1, n - 1)) * Math.PI * 2 - Math.PI / 2, x = spot.x + Math.cos(a) * spacing, z = spot.z + Math.sin(a) * spacing;
      if (space) { var cq = SpaceShape.clamp(space, x, z, 0.6); x = cq.x; z = cq.z; }
      out.push({ x: x, z: z, space: spot.space });
    }
    return out;
  }

  return { create: create, units: units, cost: cost, groupOf: groupOf, isGroup: isGroup, rollType: rollType, rollBatch: rollBatch, fitBatch: fitBatch, startBatch: startBatch, due: due, spawned: spawned, failed: failed, loadout: loadout, groupSpots: groupSpots, rollAttach: rollAttach, attachRarity: attachRarity };
})();
