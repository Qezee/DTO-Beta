// Loot rolls (no graphics). Tables are in CONFIG.loot (from agents/A5-loot-r1.md).
// 2026-11-23 (Laurent): a container rolls how many items it holds, then each item draws a ticket from the loot pool of that
// container type in that Sector (CONFIG.loot.pools, .tickets; see roll). The older category and rarity tables below
// (categoryTable, rarityTable, rollRarity, makeItem) still make Bio drops and debug gives.
var LootRules = (function () {
  var uid = 0;

  // Weighted pick from { key: weight }. Keys with weight 0 are never picked. Returns null if all are 0.
  function weighted(table, rand, only) {
    var keys = Object.keys(table).filter(function (k) { return table[k] > 0 && (!only || only.indexOf(k) >= 0); });
    var total = keys.reduce(function (s, k) { return s + table[k]; }, 0);
    if (total <= 0) return null;
    var r = rand() * total;
    for (var i = 0; i < keys.length; i++) { r -= table[keys[i]]; if (r < 0) return keys[i]; }
    return keys[keys.length - 1];
  }

  // Round 54: the named items of a category at one rarity (CONFIG.loot.items).
  // Sector limits (2026-11-12): an item with a `sectors` list is only found in those Sectors; no sector given = every item.
  function inSectors(list, sector) { return !sector || !list || list.indexOf(sector) >= 0; }
  // Container pools (2026-11-12): CONFIG.loot.containerLimits[board key] = the container types that can hold the item (none listed = every
  // type). Board keys: 'upgrade:bolts', 'weapon:p9', 'med:rare:instant', 'key:rare', 'ammo:fuel'. type left out = no container limit.
  // 2026-11-21: an `optIn` type (CONFIG.loot.containers) holds only the items whose limits name it; an item with no limit is not in it
  function typeOk(L, key, type) { var l = (L.containerLimits || {})[key]; if (!type) return true; if (!l) return !((L.containers || {})[type] || {}).optIn; return l.indexOf(type) >= 0; }
  // 2026-11-21: helmets roll inside the ARMOUR share: an armour roll may give a helmet (its entry carries cat 'helmet', see setNamed)
  function namedList(L, cat) { var l = (L.items || {})[cat] || []; return cat === 'armour' && L.items && L.items.helmet ? l.concat(L.items.helmet.map(function (d) { return Object.assign({ cat: 'helmet' }, d); })) : l; }
  function named(L, cat, rarity, sector, type) { return namedList(L, cat).filter(function (d) { return d.rarity === rarity && !d.pirateOnly && !d.dropOnly && !handOnly(L, (d.cat || cat) + ':' + d.id) && inSectors(d.sectors, sector) && typeOk(L, (d.cat || cat) + ':' + d.id, type); }); }
  // Meds, ammo and keys: CONFIG.loot.sectorLimits['med:common:instant' | 'ammo:fuel' | 'key:uncommon'] = Sectors (none listed = every Sector)
  function limitOk(L, key, sector, type) { return inSectors((L.sectorLimits || {})[key], sector) && typeOk(L, key, type); }
  // 2026-11-21 (Laurent): never a random roll (CONFIG.loot.handPlacedOnly): Plasma Charges and the Plasma weapons
  function handOnly(L, key) { return (L.handPlacedOnly || []).indexOf(key) >= 0; }
  // The weapons of a rarity found in a Sector (CONFIG.loot.weaponSectors limits a weapon to some Sectors)
  function weaponList(L, rarity, sector, type) {
    var ws = L.weaponSectors || {};
    return (L.weaponsByRarity[rarity] || []).filter(function (id) { return !handOnly(L, 'weapon:' + id) && inSectors(ws[id], sector) && typeOk(L, 'weapon:' + id, type); });
  }
  // The sector's category table without the categories out of the pool (R219: their odds spread in proportion)
  // type (optional): a container type's own pool rules (2026-11-12): `catMul` multiplies the Sector's category odds; a `shared` type
  // (Pirate Stash) ignores the Sector and uses its own `cats` table.
  function categoryTable(L, sector, type) {
    var c = type && L.containers[type], t = (c && c.shared && c.cats) || L.categoryTables[sector] || L.categoryTables.common, out = {}, skip = L.outOfPool || [];
    for (var k in t) if (skip.indexOf(k) < 0) out[k] = t[k] * (c && !c.shared && c.catMul && c.catMul[k] !== undefined ? c.catMul[k] : 1);
    return out;
  }

  // type (optional): `rarity` names a table of its own (shared types); `rarMul` multiplies the Sector table's odds
  function rarityTable(L, sector, big, type) {
    var c = type && L.containers[type];
    if (c && c.shared && c.rarity) return L.rarityTables[c.rarity];
    var t = L.rarityTables[(L.sectorRarity[sector] || L.sectorRarity.common)[(c ? c.big : big) ? 1 : 0]];
    if (!c || !c.rarMul) return t;
    var out = {}; for (var k in t) out[k] = t[k] * (c.rarMul[k] !== undefined ? c.rarMul[k] : 1);
    return out;
  }

  // Rarity for one item of a category: the sector's odds, limited to the category's rarities.
  // If none of them has odds here, the category's lowest rarity.
  function rollRarity(L, cat, sector, big, rand, type) {
    var allowed = L.categoryRarities[cat] || [];
    return weighted(rarityTable(L, sector, big, type), rand, allowed) || allowed[0] || 'common';
  }

  // Build one item. Real: ammo, meds, the real weapons (CONFIG.loot.realWeapons), keys, and the named Upgrade, Bio and
  // Valuable items (Round 54, kind 'loot': it.item id, it.name). Everything else is a grey "??? item" box [FIXED: R31].
  // sector (optional): only items found in that Sector can come out; left out = every item (debug gives, tests).
  function makeItem(L, cat, rarity, rand, M, W, sector, type) {
    var it = { uid: ++uid, cat: cat, rarity: rarity, w: 1, h: 1, rot: false, x: -1, y: -1, kind: 'unknown' };
    if (cat === 'ammo') { // the ammo types found in this Sector, each equally likely (R387: Shells too); none = a ??? box
      var fams = Object.keys(L.ammoFound).filter(function (f) { return !handOnly(L, 'ammo:' + f) && limitOk(L, 'ammo:' + f, sector, type) && foundAt(f, rarity); });
      if (!fams.length) return it;
      var fam = fams[Math.floor(rand() * fams.length) % fams.length];
      it.kind = 'ammo'; it.family = fam; it.count = L.ammoFound[fam];
      var kd = kindAt(fam, rarity, rand); // R398 a: Uncommon / Rare finds are the special kinds; a type without one is regular, Common
      if (kd) { it.variant = kd; it.count = kindCell(L, fam, kd) || it.count; } else it.rarity = regularRarity(fam); // 2026-11-21: regular Flares stay Uncommon // 2026-11-21: a Powered / Ionized / Quantum Charge is one full cell of its kind
    } else if (cat === 'med') { // instant or over time (half each), only the ones found in this Sector; none = a ??? box
      var m = (M || {})[rarity], meds = medKinds(M, rarity).filter(function (k) { return limitOk(L, 'med:' + rarity + ':' + k, sector, type); });
      if (m) { it.w = m.grid[0]; it.h = m.grid[1]; }
      var r0 = rand(), extra = named(L, 'med', rarity, sector, type); // 2026-11-17: unusable Medical items share the roll, each equally likely
      if (!meds.length && !extra.length) return it;
      var pick = Math.min(Math.floor(r0 * (meds.length + extra.length)), meds.length + extra.length - 1);
      if (pick >= meds.length) { setNamed(it, extra[pick - meds.length]); return it; }
      it.kind = 'med'; it.med = meds[pick];
    } else if (cat === 'weapon') {
      // a rarity with no weapon (in this Sector) falls back to the Common list; none there either = a ??? box
      var list = weaponList(L, rarity, sector, type); if (!list.length) list = weaponList(L, 'common', sector, type);
      if (!list.length) { it.w = 2; it.h = 1; return it; }
      var id = list[Math.floor(rand() * list.length) % list.length], g = L.weaponGrid[id] || [2, 1];
      it.weapon = id; it.w = g[0]; it.h = g[1]; it.mag = 0;
      it.kind = L.realWeapons.indexOf(id) >= 0 && (!W || W[id]) ? 'weapon' : 'unknown';
    } else if (cat === 'key' && L.keyLevel) { // Round 53: keys are real items; the level follows the rarity (R208)
      var ks = (L.unknownGrid.key || {})[rarity] || [1, 1];
      if (!limitOk(L, 'key:' + rarity, sector, type)) { it.w = ks[0]; it.h = ks[1]; return it; } // not found in this Sector: a ??? box
      it.kind = 'key'; it.level = L.keyLevel[rarity] || 1; it.w = ks[0]; it.h = ks[1];
    } else if (named(L, cat, rarity, sector, type).length) { // Round 54: a named item of this rarity (found in this Sector), each equally likely (R220)
      setNamed(it, groupPick(named(L, cat, rarity, sector, type), rand));
    } else {
      var sz = (L.unknownGrid[cat] || {})[rarity] || [1, 1];
      it.w = sz[0]; it.h = sz[1];
    }
    return it;
  }

  // 2026-11-21 (R1120): items sharing a `group` (the books) take one slot together, so a group is as likely as one item; then one of
  // the group is chosen, each equally likely. Without groups this is the plain even pick (R220).
  function groupPick(list, rand) {
    var slots = [], at = {};
    list.forEach(function (d) { if (!d.group) { slots.push([d]); return; } if (!at[d.group]) { at[d.group] = []; slots.push(at[d.group]); } at[d.group].push(d); });
    var s = slots[Math.floor(rand() * slots.length) % slots.length];
    return s.length > 1 ? s[Math.floor(rand() * s.length) % s.length] : s[0];
  }
  function setNamed(it, d) { // a named item (CONFIG.loot.items entry d) on item it
    if (d.cat) it.cat = d.cat; // 2026-11-21: a helmet out of an armour roll
    it.kind = 'loot'; it.item = d.id; it.name = d.name; if (d.full) it.full = d.full;
    it.w = d.grid[0]; it.h = d.grid[1];
    if (d.stack) { it.stack = d.stack; it.count = 1; } // stackable (Bolts): found one at a time
    if (d.unusable) it.unusable = true; // 2026-11-17: Medical items that cannot be used
    if (d.inner) { it.kind = 'storage'; it.inner = { cols: d.inner[0], rows: d.inner[1], items: [] }; if (d.only) it.only = d.only; if (d.noWear) it.noWear = true; } // R403: a Storage item, found empty
  }

  // 2026-11-16 (Laurent): what a placed container holds can be chosen in BluuPrints (map field `loot`, used on Free loot):
  //   'any' or missing = rolled from the Sector as usual;
  //   'cat:<category>' = that category, rarity rolled from the Sector (Sector and container limits still apply);
  //   a Loot Board key = exactly that item, wherever it is placed: 'upgrade:bolts', 'valuable:book', 'bio:mandible',
  //   'weapon:p9' (empty magazine, R27), 'ammo:fuel' (the usual found amount), 'med:rare:instant', 'key:rare'.
  // Returns null when the pick names nothing the config knows (the caller then rolls as usual).
  function pickItem(L, pick, sector, rand, M, W, type, big) {
    var p = String(pick).split(':');
    if (p[0] === 'cat') {
      if (!L.categoryRarities[p[1]]) return null;
      return makeItem(L, p[1], rollRarity(L, p[1], sector, big, rand, type), rand, M, W, sector, type);
    }
    if (p[0] === 'weapon') return L.weaponGrid[p[1]] || (W && W[p[1]]) ? weaponItem(L, p[1], 0) : null;
    if (p[0] === 'ammo') return L.ammoFound && L.ammoFound[p[1]] ? ammoItem(L, p[1], kindCell(L, p[1], p[2]) || L.ammoFound[p[1]], p[2]) : null; // 'ammo:ballistic:ap' = that kind (R398)
    if (p[0] === 'med' && p.length > 2) return M && M[p[1]] && medKinds(M, p[1]).indexOf(p[2]) >= 0 ? medItem(M, p[1], p[2]) : null; // 'med:testTubes' (2026-11-17): a named Medical item, below
    // 2026-11-22 (R1246): every key is named: 'key:Admin Key' makes that key; the old level keys ('key:rare') are no longer made
    if (p[0] === 'key') return L.keyLevel && L.keyLevel[p[1]] ? null : namedKeyItem(L, p.slice(1).join(':'));
    var d = ((L.items || {})[p[0]] || []).filter(function (e) { return e.id === p[1]; })[0];
    if (!d) { var grp = ((L.items || {})[p[0]] || []).filter(function (e) { return e.group === p[1]; }); if (grp.length) d = grp[Math.floor(rand() * grp.length) % grp.length]; } // 2026-11-21: 'valuable:book' = a random book
    if (!d) return null;
    var it = { uid: ++uid, cat: p[0], rarity: d.rarity, w: 1, h: 1, rot: false, x: -1, y: -1, kind: 'unknown' };
    setNamed(it, d); return it;
  }

  // ---- 2026-11-23 (Laurent): loot pools and tickets (CONFIG.loot.pools, .tickets, .poolSectors; see the comment there) ----
  // The Sector whose pool a container rolls: a listed one, else Common; no Sector (debug, tests) = the Master
  function poolSector(L, sector) { if (!sector) return null; return (L.poolSectors || []).indexOf(sector) >= 0 ? sector : 'common'; }
  // The entries of a pool: the Master, plus the Sector's adds, less the Sector's removes (each entry once, Master order first)
  function poolKeys(L, type, sector) {
    var p = (L.pools || {})[type]; if (!p) return [];
    var s = poolSector(L, sector), out = (p.master || []).slice();
    if (!s) return out;
    ((p.add || {})[s] || []).forEach(function (k) { if (out.indexOf(k) < 0) out.push(k); });
    var rem = (p.remove || {})[s] || [];
    out = out.filter(function (k) { return rem.indexOf(k) < 0; });
    // 2026-11-28: this map's own adds (CONFIG.loot.mapPoolAdd, set by a map rule), in every container type but the loot on props
    if (L.mapPoolAdd && (L.mapPoolSkip || []).indexOf(type) < 0) (L.mapPoolAdd[s] || []).forEach(function (k) { if (out.indexOf(k) < 0) out.push(k); });
    return out;
  }
  // A group entry ('valuable:book'): the group's members of the group's own rarity (its first member's); a member of another
  // rarity (Astropod Ecology, Prime) is an entry of its own
  function groupMembers(L, cat, group) {
    var l = ((L.items || {})[cat] || []).filter(function (e) { return e.group === group; });
    return l.length ? l.filter(function (e) { return e.rarity === l[0].rarity; }) : [];
  }
  // The rarity of a pool entry, or null if the entry names nothing the config knows (it is then left out of the draw)
  function entryRarity(L, key, M) {
    var p = String(key).split(':');
    if (p[0] === 'weapon') return L.weaponGrid[p[1]] || Object.keys(L.weaponsByRarity).some(function (r) { return L.weaponsByRarity[r].indexOf(p[1]) >= 0; }) ? weaponRarity(L, p[1]) : null;
    if (p[0] === 'ammo') { if (!L.ammoFound || !L.ammoFound[p[1]]) return null; var ks = ammoKinds(p[1]); if (p[2]) return ks && ks[p[2]] ? ks[p[2]].rarity || 'common' : null; return regularRarity(p[1]); }
    if (p[0] === 'med' && p.length > 2) return M && M[p[1]] && medKinds(M, p[1]).indexOf(p[2]) >= 0 ? p[1] : null;
    if (p[0] === 'key' && p.length > 1) return L.keyPoolRarity || 'rare'; // 2026-11-28: a named key in a pool (CONFIG.loot.mapPoolAdd)
    var list = (L.items || {})[p[0]] || [], d = list.filter(function (e) { return e.id === p[1]; })[0];
    if (d) return d.rarity;
    var g = groupMembers(L, p[0], p[1]);
    return g.length ? g[0].rarity : null;
  }
  // Every entry of a pool with its rarity, tickets and chance per draw (the Loot Board and the tests use this too)
  // 2026-11-27 (Laurent, The RIG): L.highOnly (a map rule) lists the only Rare, Epic and Prime entries that can be drawn; null = any
  var HIGH = ['rare', 'epic', 'prime'];
  // 2026-11-29 (Laurent, RIG Safes): L.highOnlyTypes[type] lists rarities that container type may draw past highOnly ({ safe: ['rare'] })
  function highAllowed(L, key, r, type) { return !L.highOnly || HIGH.indexOf(r) < 0 || L.highOnly.indexOf(key) >= 0 || !!(type && L.highOnlyTypes && (L.highOnlyTypes[type] || []).indexOf(r) >= 0); }
  // An entry's tickets: its own (L.entryTickets) or its rarity's, times its category's multiplier (L.categoryTicketMul, 2026-11-29: Storage rarer)
  function entryTickets(L, k, r) {
    var X = L.entryTickets || {}, t = X[k] != null ? X[k] : (L.tickets || {})[r] || 0, m = (L.categoryTicketMul || {})[String(k).split(':')[0]];
    return m != null ? t * m : t;
  }
  function poolOdds(L, type, sector, M) {
    var T = L.tickets || {}, rows = [];
    // 2026-11-28 (Laurent: "make Keycard wallets a lot harder to find"): L.entryTickets overrides one entry's tickets, its rarity kept
    poolKeys(L, type, sector).forEach(function (k) { var r = entryRarity(L, k, M), t = r ? entryTickets(L, k, r) : 0; if (r && t > 0 && highAllowed(L, k, r, type)) rows.push({ key: k, rarity: r, tickets: t }); });
    var tot = rows.reduce(function (s, e) { return s + e.tickets; }, 0);
    rows.forEach(function (e) { e.chance = e.tickets / tot; });
    return rows;
  }
  // Every entry a pool can take (the Loot Board's item list): weapons, every ammo stack (regular and each kind), meds, and the
  // named items (a group, the books, as one entry per rarity). Not here: Bio (creature drops), quest items, keys (hand placed)
  function allEntries(L, M) {
    var out = [];
    Object.keys(L.weaponsByRarity).forEach(function (r) { L.weaponsByRarity[r].forEach(function (id) { out.push('weapon:' + id); }); });
    Object.keys(L.ammoFound || {}).forEach(function (f) { var ks = ammoKinds(f) || {}; out.push('ammo:' + f); Object.keys(ks).forEach(function (k) { if (k) out.push('ammo:' + f + ':' + k); }); });
    (L.rarities || []).forEach(function (r) { medKinds(M, r).forEach(function (k) { out.push('med:' + r + ':' + k); }); });
    Object.keys(L.items || {}).forEach(function (cat) {
      if (cat === 'bio' || cat === 'quest') return;
      L.items[cat].forEach(function (d) {
        if (!d.group) { out.push(cat + ':' + d.id); return; }
        var g = groupMembers(L, cat, d.group), k = g.indexOf(d) >= 0 ? cat + ':' + d.group : cat + ':' + d.id;
        if (out.indexOf(k) < 0) out.push(k);
      });
    });
    return out;
  }
  // One draw: a ticket at random among the rows' tickets
  function drawRow(rows, rand) {
    var tot = rows.reduce(function (s, e) { return s + e.tickets; }, 0), x = rand() * tot;
    for (var i = 0; i < rows.length; i++) { x -= rows[i].tickets; if (x < 0) return rows[i]; }
    return rows[rows.length - 1];
  }
  // The item an entry makes (a group entry: one of its members, each equally likely)
  function entryItem(L, key, rand, M, W) {
    var p = String(key).split(':'), g = (L.items || {})[p[0]] && !L.items[p[0]].some(function (e) { return e.id === p[1]; }) ? groupMembers(L, p[0], p[1]) : null;
    if (g && g.length) { var d = g[Math.floor(rand() * g.length) % g.length], it = { uid: ++uid, cat: p[0], rarity: d.rarity, w: 1, h: 1, rot: false, x: -1, y: -1, kind: 'unknown' }; setNamed(it, d); return it; }
    return pickItem(L, key, null, rand, M, W);
  }

  // Roll a container's contents (2026-11-23: from its loot pool in this Sector, by tickets). type: key in L.containers.
  // pick (optional, 2026-11-16, map field `loot`): 'any' or missing = the usual draw; 'cat:<category>' = a draw from the pool's
  // entries of that category only ('cat:armour' takes helmets too); an exact item ('weapon:p9') = that item, pool or not.
  // An empty pool (or no entry of the picked category) gives nothing.
  function roll(L, type, sector, rand, M, W, pick) {
    var c = L.containers[type], n = c.min + Math.floor(rand() * (c.max - c.min + 1));
    if (n > c.max) n = c.max;
    var rows = poolOdds(L, type, sector, M), items = [], pc = pick && pick !== 'any' ? String(pick).split(':') : null;
    if (pc && pc[0] === 'cat') rows = rows.filter(function (e) { var k = e.key.split(':')[0]; return k === pc[1] || (pc[1] === 'armour' && k === 'helmet'); });
    for (var i = 0; i < n; i++) {
      var forced = pc && pc[0] !== 'cat' ? pickItem(L, pick, sector, rand, M, W, type, c.big) : null;
      if (forced) { items.push(forced); continue; }
      if (!rows.length) break;
      var it = entryItem(L, drawRow(rows, rand).key, rand, M, W);
      if (it) items.push(it);
    }
    items.forEach(function (it) { foundCount(L, it, rand); });
    return items;
  }
  // 2026-11-23 (Laurent): an item whose entry has found: [min, max] (Bolts, 1 to 4) comes out of a container roll as a stack of a random
  // size in that range, like ammo comes in set amounts but random. Only container, shelf and floor rolls (LootRules.roll); an item made
  // any other way (a quest reward, a trader's gift) keeps the count it is given.
  function foundCount(L, it, rand) {
    var d = it && it.stack ? ((L.items || {})[it.cat] || []).filter(function (e) { return e.id === it.item; })[0] : null, f = d && d.found;
    if (f) it.count = Math.min(it.stack, f[0] + Math.floor(rand() * (f[1] - f[0] + 1)));
    return it;
  }

  // 2026-11-28 (Laurent): a container's own luck rule, CONFIG.loot.luckyContainers['<map file>:<container id>'] = { chance, cat, rarities }.
  // Each run, with that chance, the container holds one extra item: one of the named items of that category at those rarities, each
  // equally likely (Sector and container limits not applied; hand-placed-only items never). Returns the item or null.
  function lucky(L, mapFile, id, rand) {
    var r = (L.luckyContainers || {})[mapFile + ':' + id]; if (!r || !(rand() < r.chance)) return null;
    var list = []; (r.rarities || []).forEach(function (rar) { list = list.concat(named(L, r.cat, rar)); });
    if (!list.length) return null;
    var d = list[Math.floor(rand() * list.length) % list.length];
    return foundCount(L, pickItem(L, (d.cat || r.cat) + ':' + d.id, null, rand), rand);
  }

  // 2026-11-28 (Laurent: "While the A Poor Sick Child quest is active, increase the chances to find the Antibiotic Pill Bottle to 5% on
  // medical sector's shelves"): the active quests' shelfBoost entries [{ item, sector, chance }]. Each Shelf loot roll in that Sector is
  // that item at chance, else the usual roll (which can still give it). Returns the item, or null.
  function shelfBoost(L, boosts, pool, sector, rand, M, W) {
    if (pool !== 'shelfLoot') return null;
    for (var i = 0; i < (boosts || []).length; i++) {
      var b = boosts[i]; if (b.sector && b.sector !== sector) continue;
      if (rand() < b.chance) { var it = entryItem(L, b.item, rand, M, W); if (it) return foundCount(L, it, rand); }
    }
    return null;
  }

  // Pirate Stash spawns (2026-11-12): of the stash spots a level places, only a share between stashKeep[0] and [1] exists each time the level
  // loads, chosen at random; at least one when any is placed. Returns the spots kept.
  function keepStashes(L, spots, rand) {
    if (!spots.length) return [];
    var k = L.stashKeep || [0.15, 0.20], pct = k[0] + rand() * (k[1] - k[0]), n = Math.max(1, Math.round(spots.length * pct));
    var pool = spots.slice(), out = [];
    while (out.length < n && pool.length) out.push(pool.splice(Math.floor(rand() * pool.length) % pool.length, 1)[0]);
    return out;
  }
  // The containers a level really has this time: every container except the stash spots that lost the roll
  function chooseContainers(L, defs, rand) {
    var kept = keepStashes(L, defs.filter(function (d) { return d.type === 'stash'; }), rand);
    return defs.filter(function (d) { return d.type !== 'stash' || kept.indexOf(d) >= 0; });
  }
  // 2026-11-20 (Laurent): the key that opens a door's lock { level, unique } (the Rogue's door key). A Level key is the found key of
  // that level (its rarity from keyLevel, R208); a unique lock gets a unique key of that name.
  function doorKeyItem(L, lock) {
    if (!lock) return null;
    var it;
    if (lock.unique) return namedKeyItem(L, lock.unique);
    var lv = lock.level || 1, rar = Object.keys(L.keyLevel || {}).filter(function (r) { return L.keyLevel[r] === lv; })[0];
    if (!rar) return null;
    var ks = (L.unknownGrid.key || {})[rar] || [1, 1];
    it = { uid: ++uid, cat: 'key', kind: 'key', rarity: rar, level: lv, w: ks[0], h: ks[1], rot: false, x: -1, y: -1 };
    return it;
  }
  // 2026-11-22 (R1246, R1252): a named key (rarity 'unique', shown as "Key"); it opens every door whose lock has that name (R1251)
  function namedKeyItem(L, name) {
    name = String(name || '').trim(); if (!name) return null;
    var us = (L.unknownGrid.key || {}).unique || [1, 1];
    var it = { uid: ++uid, cat: 'key', kind: 'key', rarity: 'unique', unique: name, level: 0, w: us[0], h: us[1], rot: false, x: -1, y: -1 };
    return stampKey(it);
  }
  // 2026-11-22 keycards: a named key made on a map carries that map and its colour (KeycardRules.stamp); not the Stash Key.
  // keyMap: set by tests (setKeyMap), else the loaded map's LEVEL.keyMap (map-loader.js), else none (unstamped, old behaviour)
  var keyMap;
  function setKeyMap(km) { keyMap = km; }
  function keyMapNow() { return keyMap !== undefined ? keyMap : (typeof LEVEL !== 'undefined' && LEVEL && LEVEL.keyMap) || null; }
  function stampKey(it) {
    if (typeof KeycardRules === 'undefined' || typeof CONFIG === 'undefined' || !CONFIG.keycards) return it;
    return KeycardRules.stamp(CONFIG.keycards, it, keyMapNow(), CONFIG.loot.containers.stash.needsKey);
  }
  // The Stash Key (dropped by dead Pirates, not added yet): a unique key item
  function stashKeyItem(L) { return { uid: ++uid, cat: 'key', kind: 'key', rarity: 'unique', unique: L.containers.stash.needsKey, level: 0, w: 1, h: 1, rot: false, x: -1, y: -1 }; }

  // One off a stack (Bolts held one by one): a copy with its own uid and count 1; the stack loses one
  function splitOne(st) { var one = Object.assign({}, st, { uid: ++uid, count: 1, x: -1, y: -1 }); st.count -= 1; return one; }
  // variant (optional, R398): an ammo kind of CONFIG.ammoKinds[family] ('' = regular); the item takes that kind's rarity
  function ammoKinds(family) { var K = typeof CONFIG !== 'undefined' && CONFIG.ammoKinds; return K && K[family] || null; }
  // 2026-11-21 (Plasma Charge kinds): the units one cell of this kind holds (CONFIG.ammoKinds[type][kind].cell); 0 = the type's own size
  function kindCell(L, family, variant) { var ks = ammoKinds(family), k = variant && ks && ks[variant]; return L.cellSize && L.cellSize[family] && k && k.cell ? k.cell : 0; }
  // 2026-11-28 (Laurent): Fuel Cells, Plasma Charges and Batteries show what is in them as a percentage. A cell: its units over what one
  // cell of its kind holds (cellSize, or the kind's own cell); a Batteries item (id batId): its charge (undefined = full). null: not one of those
  function cellPct(L, it, batId) {
    if (!it) return null;
    if (batId && it.item === batId) return Math.round(Math.max(0, Math.min(1, it.charge === undefined ? 1 : it.charge)) * 100);
    if (it.kind !== 'ammo' || !(L.cellSize && L.cellSize[it.family])) return null;
    if (L.cellCount && L.cellCount.indexOf(it.family) >= 0) return null; // 2026-11-29: a Nail Rack shows its nails, not a percentage
    var cap = kindCell(L, it.family, it.variant) || L.cellSize[it.family];
    return Math.round(Math.max(0, it.count || 0) / cap * 100);
  }
  function ammoItem(L, family, count, variant) {
    var it = { uid: ++uid, cat: (L.ammoCat && L.ammoCat[family]) || 'ammo' /* 2026-11-29: Nail Racks are Hardware items (CONFIG.loot.ammoCat) */, kind: 'ammo', rarity: 'common', family: family, count: count, w: 1, h: 1, rot: false, x: -1, y: -1, single: !!(L.cellSize && L.cellSize[family]) }; // single: never stacks
    var ks = ammoKinds(family);
    if (variant && ks && ks[variant]) { it.variant = variant; it.rarity = ks[variant].rarity || 'common'; }
    else if (ks && ks[''] && ks[''].rarity) it.rarity = ks[''].rarity; // 2026-11-21: regular Plasma Charges are Uncommon
    return it;
  }
  // The name of an ammo item: its kind's name (AP ROUNDS, SCRAP SLUGS...), or the type's name
  function ammoName(L, it) { var ks = ammoKinds(it.family), k = ks && ks[it.variant || '']; return k ? k.name : L.ammoName[it.family]; }
  // R398 a: the kind of this ammo type found at this rarity (one at random if several); none = the regular kind ('')
  function kindAt(family, rarity, rand) {
    var ks = ammoKinds(family); if (!ks) return '';
    var ids = Object.keys(ks).filter(function (k) { return (k || regularRarity(family) !== 'common') && ks[k].rarity === rarity; }); // 2026-11-21: a regular kind above Common (red Flares) shares its rarity's roll
    if (!ids.length) return '';
    // 2026-11-21: kinds of one rarity share it by weight (default 1; Ionized 2 : Quantum 1)
    var tot = ids.reduce(function (s, k) { return s + (ks[k].weight || 1); }, 0), x = rand() * tot;
    for (var i = 0; i < ids.length; i++) { x -= ks[ids[i]].weight || 1; if (x < 0) return ids[i]; }
    return ids[ids.length - 1];
  }
  // 2026-11-21 (Flares, Uncommon only): the regular kind's rarity ('common' when it has none)
  function regularRarity(family) { var ks = ammoKinds(family); return ks && ks[''] && ks[''].rarity || 'common'; }
  // Can an ammo find of this rarity be this type? A type whose regular kind is Common is found at every rarity (the special
  // kinds at theirs, the regular one otherwise); one whose regular kind is rarer (Flares: Uncommon) only where it has a kind.
  function foundAt(family, rarity) {
    if (regularRarity(family) === 'common') return true;
    var ks = ammoKinds(family); return Object.keys(ks).some(function (k) { return ks[k].rarity === rarity; });
  }
  function weaponRarity(L, id) { for (var r in L.weaponsByRarity) if (L.weaponsByRarity[r].indexOf(id) >= 0) return r; return 'common'; }
  // A weapon as a grid item. mag: rounds loaded (found weapons are empty [FIXED: R27]; one you put away keeps its rounds)
  function weaponItem(L, id, mag) { var g = L.weaponGrid[id] || [2, 1]; return { uid: ++uid, cat: 'weapon', kind: 'weapon', rarity: weaponRarity(L, id), weapon: id, mag: mag || 0, w: g[0], h: g[1], rot: false, x: -1, y: -1 }; }
  // The med kinds of a rarity: 'instant', 'overTime', then any extra kind in its CONFIG.meds entry (2026-11-17: Rare 'injector')
  function medKinds(M, rarity) { var m = (M || {})[rarity] || {}; return Object.keys(m).filter(function (k) { return m[k] && typeof m[k] === 'object' && !Array.isArray(m[k]); }); }
  function medItem(M, rarity, which) { var m = M[rarity], g = m[which] && m[which].grid || m.grid; return { uid: ++uid, cat: 'med', kind: 'med', rarity: rarity, med: which, w: g[0], h: g[1], rot: false, x: -1, y: -1 }; } // 2026-11-28: a kind's own grid (the Bleed meds) wins over its rarity's

  return { entryTickets: entryTickets, lucky: lucky, shelfBoost: shelfBoost, foundCount: foundCount, allEntries: allEntries, poolKeys: poolKeys, poolSector: poolSector, poolOdds: poolOdds, entryRarity: entryRarity, entryItem: entryItem, groupMembers: groupMembers, namedKeyItem: namedKeyItem, setKeyMap: setKeyMap, keyMapNow: keyMapNow, stampKey: stampKey, groupPick: groupPick, weighted: weighted, rollRarity: rollRarity, makeItem: makeItem, roll: roll, ammoItem: ammoItem, ammoKindAt: kindAt, kindCell: kindCell, cellPct: cellPct, handOnly: handOnly, ammoName: ammoName, weaponItem: weaponItem, medItem: medItem, medKinds: medKinds, pickItem: pickItem, rarityTable: rarityTable, categoryTable: categoryTable, typeOk: typeOk, keepStashes: keepStashes, chooseContainers: chooseContainers, stashKeyItem: stashKeyItem, doorKeyItem: doorKeyItem, named: named, weaponList: weaponList, splitOne: splitOne,
    newUid: function () { return ++uid; } }; // HUB H3: a fresh uid for items loaded from a save (SaveRules.relabel)
})();
