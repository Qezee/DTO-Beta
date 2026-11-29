// Trader stock rules (no graphics). STOCKroom, 2026-11-20 (Laurent).
// What each trader can have, the odds of each item at a restock, what each trader sells and buys and for how much.
// Used by tools/stockroom.html today; the HUB's Traders tab can use the same functions when the stock goes into the game.
//
// Shape (CONFIG.hub.stock once it is put in the game; STOCKroom's draft until then):
//   { restockMin: 8,                         // a raid restocks the traders only if its timer reached this many minutes
//     traders: { <traderId>: {
//       sells: { <item key>: { chance: 0..100, rolls: 1, always: false, price: 0, lock: '<flag>' | 'quest:<id>' | 'open' (optional) } },
//       buysAll: true, buyPrice: 0,          // buys any item at buyPrice (items in `buys` override it)
//       buys: { <item key>: { price: 0, no: false } },         // no: true = refuses this item; an item it sells and has no
//                                                              // entry here is bought at half its sell price (R1010)
//       locks: { <rarity>: '<world flag id>' | 'quest:<id>' } } } } // R1027: that rarity of its stock list is on the shelf only
//                                                              // once the flag is on, or the quest is done (2026-11-26); a rarity not listed is open
// Item keys are HubRules.keyOf keys ('weapon:p9', 'ammo:ballistic', 'ammo:ballistic:ap', 'med:common:instant', 'valuable:ring', 'key:rare').
//
// Rules (Laurent, 2026-11-20):
//   - A restock happens at the end of a raid whose timer reached restockMin minutes.
//   - Each item is rolled `rolls` times at `chance` %; each hit puts one copy on the shelf (1 roll = at most one copy).
//   - The new roll replaces what was left from the last restock.
//   - An `always` item is always there in unlimited supply (essential meds and ammo); it is not rolled.
var StockRules = (function () {
  function entryOf(t, key) { return (t && t.sells && t.sells[key]) || null; }
  function clamp01(p) { return p < 0 ? 0 : p > 1 ? 1 : p; }
  function rollsOf(e) { return Math.max(1, Math.floor(e.rolls || 1)); }

  // R1027 (Laurent, 2026-11-21): quest completions (world flags, the save's flags) can unlock a trader's item rarities.
  // gate (optional): { flags: { id: true }, rarityOf(key) -> rarity }. No gate = nothing locked (STOCKroom's odds, old callers).
  function lockOf(t, rarity) { var f = t && t.locks && t.locks[rarity]; return f ? String(f) : null; }
  // 2026-11-26 (Laurent): a lock may name a quest instead of a flag: 'quest:<quest id>' opens once that quest is done
  // (gate.quests = the save's quests, { id: { state } }).
  // A flag of the same name opens it too (STOCKroom's RESTOCK TEST tick boxes).
  function opened(f, gate) {
    if (gate.flags && gate.flags[f]) return true;
    if (f.indexOf('quest:') === 0) { var q = gate.quests && gate.quests[f.slice(6)]; return !!(q && q.state === 'done'); }
    return false;
  }
  // 2026-11-28 (Laurent): one item may carry its own lock (sells entry lock: '<flag>' | 'quest:<id>'); it wins over its rarity's lock
  // (the 400-Bolt Storage items a trader sells once its quest gave one).
  function locked(t, key, gate) {
    if (!gate || !t) return false;
    var e = entryOf(t, key);
    if (e && e.lock === 'open') return false; // 2026-11-28 (Laurent): 'open' = on the shelf from the start, whatever its rarity's lock
    if (e && e.lock) return !opened(String(e.lock), gate);
    if (!t.locks) return false;
    var f = lockOf(t, gate.rarityOf ? gate.rarityOf(key) : null);
    return !!f && !opened(f, gate);
  }

  // Does a raid that ended at `minutes` restock the traders?
  function restocks(S, minutes) { return minutes >= (S && typeof S.restockMin === 'number' ? S.restockMin : 8); }

  // Roll one trader's shelf. Returns [{ key, count, always }] in the order of t.sells (always items first in that order too).
  // An item of a locked rarity is left off, Always items too (R1027).
  function roll(t, rand, gate) {
    var out = [];
    Object.keys((t && t.sells) || {}).forEach(function (key) {
      var e = t.sells[key];
      if (locked(t, key, gate)) return;
      if (e.always) { out.push({ key: key, count: Infinity, always: true }); return; }
      var p = clamp01((e.chance || 0) / 100), n = 0;
      for (var i = 0; i < rollsOf(e); i++) if (rand() < p) n++;
      if (n) out.push({ key: key, count: n, always: false });
    });
    return out;
  }

  // A raid ended: every trader gets a new shelf if the timer reached restockMin, else keeps the old one.
  // shelves: { traderId: [rows] } (missing = never stocked). Returns { restocked, shelves }.
  function endRaid(S, shelves, minutes, rand, gate) {
    var next = {}, ok = restocks(S, minutes);
    Object.keys((S && S.traders) || {}).forEach(function (id) {
      next[id] = ok || !shelves || !shelves[id] ? roll(S.traders[id], rand, gate) : shelves[id];
    });
    return { restocked: ok, shelves: next };
  }

  // Odds for one item: the chance it is on the shelf after a restock, and the average number of copies.
  function odds(e) {
    if (!e) return { inStock: 0, avg: 0, max: 0 };
    if (e.always) return { inStock: 1, avg: Infinity, max: Infinity };
    var p = clamp01((e.chance || 0) / 100), n = rollsOf(e);
    return { inStock: 1 - Math.pow(1 - p, n), avg: p * n, max: n };
  }

  // Taking one copy off the shelf after a sale. An always item never runs out. Returns false if none are left.
  function take(shelf, key) {
    for (var i = 0; i < shelf.length; i++) {
      if (shelf[i].key !== key) continue;
      if (shelf[i].always) return true;
      shelf[i].count--; if (shelf[i].count <= 0) shelf.splice(i, 1);
      return true;
    }
    return false;
  }

  // Prices. sellPrice: what the trader charges you. buyPrice: what the trader pays you, or null if the trader won't buy it.
  function sellPrice(t, key) { var e = entryOf(t, key); return e ? e.price || 0 : null; }
  // R1010 (Laurent, 2026-11-20): a trader pays half of what it charges for an item it stocks. Order [CLAUDE]: a refusal, then the
  // item's own buy price set in STOCKroom, then half its sell price (bought even when buysAll is off), then buyPrice when buysAll.
  // 2026-11-23 (Laurent): buysTypes = the item types a trader buys at all (the key's first part; '*' = any); missing = any (old drafts)
  function buysType(t, key) { var ty = t && t.buysTypes; return !ty || ty.indexOf('*') >= 0 || ty.indexOf(String(key).split(':')[0]) >= 0; }
  function buyPrice(t, key) {
    if (!buysType(t, key)) return t && typeof t.otherPrice === 'number' ? t.otherPrice : null; // 2026-11-28 (Laurent, R1874, R1881): otherPrice = what a trader pays for an item outside its buysTypes (the Old Man: 1 Bolt)
    var b = t && t.buys && t.buys[key];
    if (b && b.no) return null;
    if (b) return b.price || 0;
    var e = entryOf(t, key); if (e) return Math.floor((e.price || 0) / 2);
    return t && t.buysAll ? t.buyPrice || 0 : null;
  }

  return { lockOf: lockOf, locked: locked, restocks: restocks, roll: roll, endRaid: endRaid, odds: odds, take: take, sellPrice: sellPrice, buyPrice: buyPrice, buysType: buysType };
})();
