// Traders and Hub upgrades (no graphics). HUB menu H1, 2026-11-20 (Laurent; R964, R970, R971, R974, R982, R983, R991).
// H = CONFIG.hub, L = CONFIG.loot, M = CONFIG.meds, W = CONFIG.weapons (optional). Items are LootRules items.
var HubRules = (function () {
  function trader(H, id) { return H.traders.filter(function (t) { return t.id === id; })[0] || (H.machines || []).filter(function (t) { return t.id === id; })[0] || null; }
  function isMachine(H, id) { return !!(H.machines || []).filter(function (t) { return t.id === id; })[0]; } // 2026-11-24: the HUB vending machine (CONFIG.hub.machines): a shop that is always open
  function isOpen(save, id) { return save.unlocked.indexOf(id) >= 0 || !!(typeof CONFIG !== 'undefined' && CONFIG.hub && isMachine(CONFIG.hub, id)); }

  // The loot pick key of an item (LootRules.pickItem makes it again; prices are keyed by it)
  function keyOf(it) {
    if (it.kind === 'weapon') return 'weapon:' + it.weapon;
    if (it.kind === 'ammo') return 'ammo:' + it.family + (it.variant ? ':' + it.variant : '');
    if (it.kind === 'med') return 'med:' + it.rarity + ':' + it.med;
    if (it.kind === 'loot' || it.kind === 'storage') return it.cat + ':' + it.item;
    if (it.kind === 'key') return 'key:' + (it.unique || it.rarity);
    return 'unknown:' + it.cat;
  }

  // What a trader can have, as loot pick keys: its STOCKroom list (CONFIG.hub.stock, 2026-11-20). With no stock block, the old
  // rule: The Old Man every Common item (R970, R991), the other four nothing.
  function tstock(H, id) { return H.stock && H.stock.traders ? H.stock.traders[id] || { sells: {}, buys: {}, buysAll: false } : null; }
  // 2026-11-26 (Laurent, R1570): items a trader takes as a gift (0 Bolts) though he buys nothing of their type; giftItems { key: { flag } },
  // the flag set in the save when given (the Old Man's Jar of Soil opens Ring Station on the raid map). null = not a gift item there.
  function giftItem(H, id, key) { var ts = tstock(H, id), g = ts && ts.giftItems; return (g && g[key]) || null; }
  function stock(H, L, M, W, id) {
    var ts = tstock(H, id); if (ts) return Object.keys(ts.sells || {});
    if (id !== 'oldMan') return [];
    var out = [];
    (L.weaponsByRarity.common || []).forEach(function (w) { if (L.realWeapons.indexOf(w) >= 0 && (!W || W[w])) out.push('weapon:' + w); });
    Object.keys(L.ammoFound || {}).forEach(function (f) { out.push('ammo:' + f); });
    if (M && M.common) LootRules.medKinds(M, 'common').forEach(function (k) { out.push('med:common:' + k); });
    Object.keys(L.items || {}).forEach(function (cat) {
      L.items[cat].forEach(function (d) { if (d.rarity === 'common') out.push(cat + ':' + d.id); });
    });
    return out;
  }

  // Prices (STOCKroom). side 'buy': what the trader charges you for one item (null = it doesn't stock it); side 'sell': what it
  // pays you for one (null = it won't buy it). Ammo prices are per found stack (R1007).
  // 2026-11-23 (Laurent): one HUB credit; what each trader buys by item type (CONFIG.hub.stock buysTypes); nobody buys H.never
  // (quest items, books); the Matron's price x her market (rules/market.js, save.market); the Scrapper pays H.scrapRate of what the
  // trader who specialises in the item pays, at least H.scrapMin, or his own `buys` price (keys). save (optional) = the market.
  var GROUPS = null;
  function groupOf(key) {
    if (!GROUPS) { GROUPS = {}; var I = typeof CONFIG !== 'undefined' && CONFIG.loot && CONFIG.loot.items || {}; Object.keys(I).forEach(function (c) { I[c].forEach(function (d) { if (d.group) GROUPS[c + ':' + d.id] = d.group; }); }); }
    return GROUPS[key] || null;
  }
  function never(H, key) {
    var N = H.never || {}; return (N.types || []).indexOf(String(key).split(':')[0]) >= 0 || (N.groups || []).indexOf(groupOf(key)) >= 0 || (N.items || []).indexOf(key) >= 0;
  }

  // ---- 2026-11-23 (Laurent): the currency is the Bolts item, kept in the stash (CONFIG.hub.currency). Nothing is stored as a number:
  // the balance is the Bolts in the stash (loose, or in a Storage item stored there). Earning puts Bolts into the stash as stacks
  // (refused when there is no room, and nothing changes); spending takes Bolts out of the smallest stacks first.
  function isBolts(H, it) { var C = H.currency; return !!it && !!C && it.kind === 'loot' && it.cat === C.cat && it.item === C.item; }
  function boltStacks(H, grid, out, keep) { // [{ it, grid }] for every Bolts stack in grid and in the Storage items inside it
    // keep (bank only): skip what is inside a Bolts-only case (the Craftsman, R1563)
    out = out || []; (grid.items || []).forEach(function (o) { if (isBolts(H, o)) out.push({ it: o, grid: grid }); else if (o.inner && !(keep && o.only === 'bolts')) boltStacks(H, o.inner, out, keep); }); return out;
  }
  function balance(H, save) { return boltStacks(H, save.stash).reduce(function (n, e) { return n + (e.it.count || 1); }, 0); }
  function newBolts(H, n) { // a fresh Bolts item holding n (LootRules.pickItem makes it, so it is the item the game knows)
    var it = LootRules.pickItem(CONFIG.loot, H.currency.key, null, function () { return 0; }, CONFIG.meds, CONFIG.weapons);
    if (it) { it.count = n; it.stack = H.currency.stack; }
    return it;
  }
  // Put n Bolts into grid (default the stash): top up the stacks in its top level, then new stacks. Returns { ok, undo() }; on no room
  // it changes nothing (ok false). first (optional): grids filled the same way before grid (the Craftsman cases in the stash, R1563).
  function earnInto(H, grid, n, first) {
    var lim = H.currency.stack, log = [], left = n;
    function undo() { log.slice().reverse().forEach(function (e) { if (e.fresh) InvRules.remove(e.g, e.o); else e.o.count -= e.k; }); }
    (first || []).concat([grid]).forEach(function (g) {
      g.items.forEach(function (o) { if (left <= 0 || !isBolts(H, o)) return; o.stack = lim; var k = Math.min(left, lim - (o.count || 1)); if (k > 0) { o.count = (o.count || 1) + k; left -= k; log.push({ o: o, k: k }); } });
      while (left > 0) {
        var it = newBolts(H, Math.min(left, lim)), sp = it && InvRules.findSpot(g, it);
        if (!sp) break;
        InvRules.place(g, it, sp.x, sp.y, sp.rot); left -= it.count; log.push({ o: it, g: g, k: it.count, fresh: true });
      }
    });
    if (left > 0) { undo(); return { ok: false }; }
    return { ok: true, undo: undo };
  }
  // 2026-11-26 (Laurent, R1563): Bolts you earn fill the Craftsman cases in the stash first (Bolts-only cases, at any depth, in stash
  // order), then the stash itself as before
  function boltCases(grid, out) {
    out = out || []; (grid.items || []).forEach(function (o) { if (!o.inner) return; if (o.only === 'bolts') out.push(o.inner); else boltCases(o.inner, out); }); return out;
  }
  function earn(H, save, n) { n = Math.floor(n || 0); if (n <= 0) return true; return earnInto(H, save.stash, n, boltCases(save.stash)).ok; }
  function canEarn(H, save, n) { n = Math.floor(n || 0); if (n <= 0) return true; var r = earnInto(H, save.stash, n, boltCases(save.stash)); if (r.ok) r.undo(); return r.ok; }
  function spend(H, save, n) { // false (nothing taken) when the stash holds fewer than n
    n = Math.floor(n || 0); if (n <= 0) return true; if (balance(H, save) < n) return false;
    boltStacks(H, save.stash).sort(function (a, b) { return (a.it.count || 1) - (b.it.count || 1); }).forEach(function (e) {
      if (n <= 0) return; var k = Math.min(n, e.it.count || 1); e.it.count = (e.it.count || 1) - k; n -= k; if (e.it.count <= 0) InvRules.remove(e.grid, e.it);
    });
    return true;
  }
  // After an extraction: the Bolts carried (inventory grid, worn Storage item, and what is inside) go into the stash. Returns how many moved
  // (0 when none, or when the stash has no room: then they stay in the inventory).
  // A quest's start gift or reward the stash had no room for (2026-11-23): the trader holds it as a Gift Box on their shelf (0 Bolts, a sold-style
  // row marked gift, kept through restocks). The box holds the items and the Bolts in its own grid. Returns the box, or null.
  function holdGift(H, save, traderId, items, bolts) {
    var G = H.gift, box = G && LootRules.pickItem(CONFIG.loot, G.key, null, function () { return 0; }, CONFIG.meds, CONFIG.weapons);
    if (!box) return null;
    for (var rows = 1; rows <= 60; rows++) {
      var g = { cols: G.cols, rows: rows, items: [] }, lim = (CONFIG.loot && CONFIG.loot.stackLimit) || {};
      var ok = (items || []).every(function (it) { return InvRules.autoAdd(g, JSON.parse(JSON.stringify(it)), lim); }) && (!(bolts > 0) || earnInto(H, g, Math.floor(bolts)).ok);
      if (ok) { box.inner = g; break; }
      if (rows === 60) return null;
    }
    shelf(H, save, traderId).push({ key: keyOf(box), count: 1, sold: true, gift: true, item: box, price: 0 });
    return box;
  }
  // 2026-11-26 (Laurent, R1563): Bolts in a Craftsman (a Bolts-only case, carried or worn) stay in it; the case stays in the inventory.
  function bank(H, save) {
    var lo = save.loadout && save.loadout.inv; if (!lo || !H.currency) return 0;
    var found = boltStacks(H, lo, null, true); if (lo.worn && lo.worn.inner && lo.worn.only !== 'bolts') boltStacks(H, lo.worn.inner, found, true);
    var n = found.reduce(function (t, e) { return t + (e.it.count || 1); }, 0);
    if (n <= 0 || !earn(H, save, n)) return 0;
    found.forEach(function (e) { InvRules.remove(e.grid, e.it); });
    return n;
  }
  function marketOf(H, save) { return H.market && save && save.market ? save.market : null; }
  // mode (2026-11-28, market-demand-plan.md) for the Matron's buy side: missing = her next unit (Wanted premium and her limit, 8);
  // 'ref' = with the Wanted premium, no limit (the Scrapper, her selling spread); 'line' = the line alone (the vending machine)
  function price(H, key, side, id, save, mode) {
    var ts = tstock(H, id || 'oldMan');
    if (!ts) return 0;
    if (side === 'buy') return ts.mirror ? mirrorPrice(H, ts, key, save) : herSell(H, ts, id, key, save, StockRules.sellPrice(ts, key));
    if (never(H, key)) return null;
    if (ts.scrap) return scrapPrice(H, key, id, save);
    var p = StockRules.buyPrice(ts, key); if (p === null) return null;
    var m = ts.market && marketOf(H, save);
    return m ? p * MarketRules.payMult(H.market, m, key, mode) : p;
  }
  // 9 (2026-11-28): what the Matron charges for an item of her market lines: sp (her STOCKroom price, or a sold row's price) x the
  // line multiplier, never under herSell.spread x what she pays for one now ('ref'), whole Bolts up. Other items: sp as it is.
  function herSell(H, ts, id, key, save, sp, noMult) {
    var m = ts && ts.market && marketOf(H, save), C = H.market;
    if (sp === null || sp === undefined || !m || !C.herSell || !MarketRules.lineOf(C, key)) return sp;
    var pay = price(H, key, 'sell', id, save, 'ref');
    return Math.max(Math.ceil(noMult ? sp : sp * MarketRules.mult(C, m, key)), pay === null ? 0 : Math.ceil(C.herSell.spread * pay));
  }
  // 2026-11-24: a machine's price for one item = mul x what the mirrored trader (the Matron) pays for one now, whole Bolts, at least H.sellMin
  // (the same sum sellCredits does for one unit). She does not buy it: the machine's own sell price.
  function mirrorPrice(H, ts, key, save) {
    var m = ts.mirror, p = never(H, key) ? null : price(H, key, 'sell', m.from, save, 'line'); // 2026-11-28: the line price (no Wanted premium, no limit)
    if (p === null) return StockRules.sellPrice(ts, key);
    return Math.max(H.sellMin || 0, Math.floor(p)) * (m.mul || 1);
  }
  // The Scrapper's price for one item (before the minimum): his own entry, else scrapRate x the best specialist price; null = nobody
  // else buys it and he has no price for it (bought at his default price then)
  function scrapPrice(H, key, id, save) {
    var ts = tstock(H, id), own = ts.buys && ts.buys[key];
    if (own) return own.no ? null : own.price || 0;
    var fp = ts.fullPrice; // 2026-11-23 (Laurent): Hardware at full price, from another trader's price table, no scrapRate cut
    if (fp && (fp.types || []).indexOf(String(key).split(':')[0]) >= 0) { var src = tstock(H, fp.from); return StockRules.buyPrice(Object.assign({}, src || {}, { buysTypes: ['*'] }), key); }
    var best = null;
    H.traders.forEach(function (t) { var o = tstock(H, t.id); if (t.id === id || !o || o.scrap || !StockRules.buysType(o, key)) return; /* 2026-11-28: an otherPrice (R1874) is no specialist price */ var p = price(H, key, 'sell', t.id, save, 'ref'); if (p !== null && (best === null || p > best)) best = p; }); // 2026-11-28: her Wanted premium counts, her limit not
    if (best !== null) return best * (typeof H.scrapRate === 'number' ? H.scrapRate : 0.5);
    var mine = ts.sells && ts.sells[key]; // 2026-11-23 (Laurent): his own sell price counts: nobody else prices it, so he pays half of what he charges (as R1010)
    if (mine) return Math.floor((mine.price || 0) / 2);
    return StockRules.buysType(ts, key) && ts.buysAll ? ts.buyPrice || 0 : null;
  }
  // Is an item hot on the Matron's market (R1409)? The Scrapper (noHot) never shelves a hot item.
  function hot(H, save, key) { var m = marketOf(H, save); return !!m && MarketRules.hot(H.market, m, key); }
  // How many priced units an item is: an ammo stack its share of the found stack (R1007; a part stack sells for its share
  // [CLAUDE]), other stacks their count, everything else 1
  function units(L, it) {
    if (it.kind === 'ammo') { var f = L && L.ammoFound && L.ammoFound[it.family]; return f ? (it.count || f) / f : 1; }
    return it.count && it.stack ? it.count : 1;
  }
  // What the trader pays for this item (null = refuses it)
  function sellCredits(H, L, id, it, save) {
    if (giftItem(H, id, keyOf(it))) return 0; // 2026-11-26: a gift item, taken for nothing
    var p = price(H, keyOf(it), 'sell', id, save); if (p === null) return null;
    var ts = tstock(H, id), u = units(L, it), mk = ts && ts.market && marketOf(H, save), got;
    if (mk && MarketRules.lineOf(H.market, keyOf(it))) got = Math.floor(StockRules.buyPrice(ts, keyOf(it)) * MarketRules.quote(H.market, mk, keyOf(it), u)); // 2026-11-28: unit by unit (Wanted units, her limit)
    else got = Math.floor(p * u);
    if (it.mask) { var mp = sellCredits(H, L, id, it.mask, save); if (mp) got += mp; } // 2026-11-26 (Laurent, R1533): a helmet with its mask sells for both
    if (ts && ts.gifts) return 0; // 2026-11-24 (Laurent): the Prisoner pays nothing, a sale is a gift
    return Math.max(ts && ts.scrap ? H.scrapMin || 0 : 0, H.sellMin || 0, got); // R1399: at least scrapMin to the Scrapper; 2026-11-23 (Laurent): at least sellMin (1 Bolt) from any trader
  }

  // ---- The shelves (STOCKroom S1, R1002 to R1011). save.shelves[id] = rows:
  //   rolled: { key, count, always }          (StockRules.roll)
  //   sold:   { key, count: 1, sold: true, item, price }   an item you sold, as it was (R1009, R1011), until the next restock
  // A row's id (the shop's tile id): 'k:<key>' for rolled rows, 's:<uid>' for sold ones.
  function rowId(r) { return r.sold ? 's:' + r.item.uid : 'k:' + r.key; }
  // R1027: a trader's rarity locks (STOCKroom) read the save's world flags when the shelf is rolled, so a quest done shows at the
  // next restock [CLAUDE]. The rarity of a key is that of the item it makes (CONFIG.loot; a med or key key names it).
  var RCACHE = {};
  function keyRarity(key) {
    if (RCACHE[key]) return RCACHE[key];
    var p = String(key).split(':'), r = null;
    if (p[0] === 'med' && p.length > 2) r = p[1];
    else if (p[0] === 'key') r = p[1];
    else if (typeof CONFIG !== 'undefined' && typeof LootRules !== 'undefined') {
      try { var it = LootRules.pickItem(CONFIG.loot, key, null, function () { return 0; }, CONFIG.meds, CONFIG.weapons); r = it && it.rarity; } catch (e) {}
    }
    return (RCACHE[key] = r || 'common');
  }
  function gate(save) { return { flags: (save && save.flags) || {}, quests: (save && save.quests) || {}, rarityOf: keyRarity }; }
  function shelf(H, save, id, rand) {
    if (isMachine(H, id)) { var mt = tstock(H, id); return mt ? StockRules.roll(mt, rand || Math.random) : []; } // 2026-11-24: a machine's shelf is its always-rows, made fresh each time (nothing saved, nothing to restock)
    var sh = save.shelves || (save.shelves = {});
    if (sh[id] && sh[id].some(function (r) { return r.buyBack; })) sh[id] = sh[id].filter(function (r) { return !r.buyBack; }); // 2026-11-28: the Scrapper's wallet buy-back is gone; old saves drop its row
    if (!sh[id]) {
      var ts = tstock(H, id); sh[id] = ts ? StockRules.roll(ts, rand || Math.random, gate(save)) : [];
      if (ts && ts.noHot) sh[id] = sh[id].filter(function (r) { return !hot(H, save, r.key); }); // R1409: the Scrapper leaves hot items off
    }
    // 2026-11-26 (Laurent): a rolled row of a rarity that is locked now leaves the shelf at once (shelves rolled before the lock was
    // set, old saves); an unlock still shows at the next restock (R1027). Items you sold to the trader stay (R1027).
    var tl = tstock(H, id);
    if (tl) { var g = gate(save), rows = sh[id]; for (var ri = rows.length - 1; ri >= 0; ri--) if (!rows[ri].sold && !rows[ri].given && StockRules.locked(tl, rows[ri].key, g)) rows.splice(ri, 1); // in place: callers keep the shelf array
      // 2026-11-28 (Laurent): an always item with its own lock (the 400-Bolt Storage items) is on the shelf as soon as its quest is
      // done, not at the next restock [CLAUDE]
      Object.keys(tl.sells || {}).forEach(function (k) { var e = tl.sells[k];
        if (e.always && e.lock && !StockRules.locked(tl, k, g) && !sh[id].some(function (r) { return r.key === k && !r.sold && !r.given; })) sh[id].push({ key: k, count: Infinity, always: true }); }); }
    return sh[id];
  }
  function shelfRow(H, save, id, rid) { return shelf(H, save, id).filter(function (r) { return rowId(r) === rid; })[0] || null; }
  // 2026-11-26 (Laurent): the Prisoner sells what she has (gifts too) at resale.mul x the going price. The going price of an item
  // [CLAUDE]: what a shop charges for it now: the lowest sell price of a trader that stocks it (at the item's share); nobody stocks
  // it: double the best price a trader pays you for it now (R1010 resale; the Matron's market moves it). Nobody prices it: sellMin.
  function goingPrice(H, it, save) {
    var L = typeof CONFIG !== 'undefined' ? CONFIG.loot : null, key = keyOf(it), shop = null, pay = null;
    (H.traders || []).forEach(function (t) {
      var ts = tstock(H, t.id); if (!ts || ts.gifts || ts.resale || isMachine(H, t.id)) return;
      var sp = StockRules.sellPrice(ts, key); if (sp !== null) { sp = Math.floor(sp * units(L, it)); if (shop === null || sp < shop) shop = sp; }
      var got = sellCredits(H, L, t.id, it, save); if (got !== null && (pay === null || got > pay)) pay = got;
    });
    return Math.max(H.sellMin || 1, shop !== null ? shop : pay !== null ? pay * 2 : 0);
  }
  function resaleOf(H, id) { var ts = tstock(H, id); return ts && ts.resale ? ts.resale : null; }
  function rowPrice(H, id, r, save) {
    if (r.free) return 0; // 2026-11-26 (H.freeRestock): a FREE row
    var rs = resaleOf(H, id);
    if (rs) { var it = r.item; if (!it && typeof CONFIG !== 'undefined' && typeof LootRules !== 'undefined') try { it = LootRules.pickItem(CONFIG.loot, r.key, null, function () { return 0; }, CONFIG.meds, CONFIG.weapons); } catch (e) {} return it ? goingPrice(H, it, save) * (rs.mul || 1) : 0; }
    if (r.given) return 0;
    if (r.sold) { var tsr = tstock(H, id), live = StockRules.sellPrice(tsr, r.key); // 9 (2026-11-28): a sold item of her lines follows her selling price
      return live !== null ? herSell(H, tsr, id, r.key, save, Math.floor(live * units(typeof CONFIG !== 'undefined' ? CONFIG.loot : null, r.item))) : herSell(H, tsr, id, r.key, save, r.price, true); }
    return price(H, r.key, 'buy', id, save) || 0;
  }
  // A raid ended after `minutes` (any way it ended, R1004): every trader, locked ones too (R1005), gets a new shelf when the timer
  // reached restockMin. Returns true if it restocked.
  function restock(H, save, minutes, rand) {
    if (!H.stock || !StockRules.restocks(H.stock, minutes)) return false;
    if (H.market) save.market = MarketRules.restock(H.market, MarketRules.check(H.market, save.market, rand), rand); // the market moves first, so the shelves see what is hot
    var held = {}; Object.keys(save.shelves || {}).forEach(function (id) { var g = (save.shelves[id] || []).filter(function (r) { return r.gift; }); if (g.length) held[id] = g; }); // Gift Boxes stay
    save.shelves = {};
    H.traders.forEach(function (t) { shelf(H, save, t.id, rand); if (held[t.id]) held[t.id].forEach(function (r) { save.shelves[t.id].push(r); }); });
    // 2026-11-26 (Laurent, Sabotage): a flag on = one FREE row on that trader's shelf, every restock
    (H.freeRestock || []).forEach(function (f) { if (save.flags && save.flags[f.flag] && save.shelves[f.trader]) save.shelves[f.trader].push({ key: f.item, count: f.count || 1, free: true }); });
    return true;
  }


  // Buy one item off the trader's shelf into the stash. rid: the shelf row's id (rowId), or an item key ('k:' is added).
  // make(key) -> a new item (LootRules.pickItem). Returns { ok, item, cost, reason }.
  // into (2026-11-22, drag to buy): the grid it goes into, else the stash.
  function buy(H, L, M, W, save, id, rid, make, stackLimit, into) {
    if (!trader(H, id) || !isOpen(save, id)) return { ok: false, reason: 'locked' };
    if (rid.indexOf('k:') !== 0 && rid.indexOf('s:') !== 0) rid = 'k:' + rid;
    var r = shelfRow(H, save, id, rid); if (!r) return { ok: false, reason: 'not sold' };
    if (r.given && !resaleOf(H, id)) return { ok: false, reason: 'given' }; // 2026-11-24: a gift is never bought back; 2026-11-26 (Laurent): the Prisoner sells hers (resale)
    var cost = rowPrice(H, id, r, save);
    if (balance(H, save) < cost) return { ok: false, reason: 'credits' };
    if (r.gift) { // 2026-11-23 (Laurent): a Gift Box is never carried: buying it empties its contents into the stash and the box goes. Needs room for all of it.
      var contents = (r.item.inner && r.item.inner.items) || [], lim = stackLimit || {};
      var probe = JSON.parse(JSON.stringify(save.stash));
      if (!contents.every(function (c) { return InvRules.autoAdd(probe, JSON.parse(JSON.stringify(c)), lim); })) return { ok: false, reason: 'gift room' };
      contents.forEach(function (c) { c.x = -1; c.y = -1; InvRules.autoAdd(save.stash, c, lim); });
      var shg = shelf(H, save, id); shg.splice(shg.indexOf(r), 1);
      return { ok: true, item: null, cost: 0, gift: contents.length };
    }
    var it = r.sold ? r.item : make(r.key); if (!it) return { ok: false, reason: 'unknown item' };
    var grid = into || save.stash, paid = false;
    var placed = InvRules.autoAdd(grid, it, stackLimit);
    if (!placed && grid === save.stash && cost > 0 && spend(H, save, cost)) { paid = true; placed = InvRules.autoAdd(grid, it, stackLimit); if (!placed) earn(H, save, cost); } // the Bolts paid free their cells first
    if (!placed) return { ok: false, reason: into && into !== save.stash ? 'no room' : 'stash full' };
    var sh = shelf(H, save, id);
    if (r.sold) sh.splice(sh.indexOf(r), 1); else if (r.free) { r.count = (r.count || 1) - 1; if (r.count <= 0) sh.splice(sh.indexOf(r), 1); } else StockRules.take(sh, r.key); // a FREE row: that row itself (2026-11-26)
    if (!paid) spend(H, save, cost);
    var tb = tstock(H, id); if (tb && tb.market && H.market && cost > 0) { save.market = MarketRules.check(H.market, save.market); MarketRules.bought(H.market, save.market, keyOf(it), units(L, it)); } // 9 (2026-11-28): counted for a supply line at the next restock
    return { ok: true, item: it, cost: cost };
  }

  // How many copies of a shelf row can be bought (2026-11-22, quantity pop-up): the row's count, the credits' limit; an Always row
  // (unlimited) is capped by H.buyMax. Room is not counted here (buyMany stops when the grid is full).
  function buyable(H, save, id, rid) {
    if (rid.indexOf('k:') !== 0 && rid.indexOf('s:') !== 0) rid = 'k:' + rid;
    var r = shelfRow(H, save, id, rid); if (!r || (r.given && !resaleOf(H, id))) return 0;
    var cap = r.always ? (H.buyMax || 99) : r.count || 1, cost = rowPrice(H, id, r, save);
    if (cost > 0) cap = Math.min(cap, Math.floor(balance(H, save) / cost));
    return Math.max(0, cap);
  }
  // Buy up to n copies, one at a time; stops at the first refusal. Copies not bought stay on the shelf.
  // Returns { ok (at least one), n (bought), cost, items, reason (why it stopped early, or null) }.
  function buyMany(H, L, M, W, save, id, rid, n, make, stackLimit, into) {
    var got = 0, cost = 0, items = [], why = null;
    for (var i = 0; i < n; i++) {
      var b = buy(H, L, M, W, save, id, rid, make, stackLimit, into);
      if (!b.ok) { why = b.reason; break; }
      got++; cost += b.cost; items.push(b.item);
    }
    return { ok: got > 0, n: got, cost: cost, items: items, reason: why };
  }

  // The loadout's equipped places (R1000, Laurent 2026-11-20): weapons in hand, armour, flashlight, worn Storage item, quick slots.
  // Returns [{ it, slot }] in that order; takeEquipped(lo, it) takes one out (a quick slot is left empty, not shifted).
  function equipped(lo) {
    var out = [];
    if (!lo) return out;
    (lo.weapons || []).forEach(function (w) { if (w) out.push({ it: w, slot: 'weapon' }); });
    if (lo.armour) out.push({ it: lo.armour, slot: 'armour' });
    if (lo.light) out.push({ it: lo.light, slot: 'light' });
    if (lo.inv && lo.inv.worn) out.push({ it: lo.inv.worn, slot: 'worn' });
    if (lo.inv && lo.inv.wallet) out.push({ it: lo.inv.wallet, slot: 'wallet' }); // 2026-11-28: the KEYCARDS slot
    ((lo.inv && lo.inv.quick) || []).forEach(function (q) { if (q) out.push({ it: q, slot: 'quick' }); });
    return out;
  }
  function takeEquipped(lo, it) {
    if (!lo || !it) return false;
    var i = (lo.weapons || []).indexOf(it); if (i >= 0) { lo.weapons.splice(i, 1); return true; }
    if (lo.armour === it) { lo.armour = null; return true; }
    if (lo.light === it) { lo.light = null; return true; }
    if (lo.inv && lo.inv.worn === it) { lo.inv.worn = null; return true; }
    if (lo.inv && lo.inv.wallet === it) { lo.inv.wallet = null; return true; }
    var q = lo.inv && lo.inv.quick ? lo.inv.quick.indexOf(it) : -1; if (q >= 0) { lo.inv.quick[q] = null; return true; }
    return false;
  }

  // Sell an item for that trader's credit. What it buys and pays: STOCKroom (2026-11-20, Laurent; before, any trader bought anything). from: the grid it is in (the stash, or the
  // loadout's grid, H4 2026-11-20), or 'equipped' (R1000: equipped gear and quick slots); missing = the stash. A Storage item with something inside is refused until emptied [CLAUDE, H4].
  function sell(H, save, id, it, from) {
    var L = typeof CONFIG !== 'undefined' ? CONFIG.loot : null;
    if (!trader(H, id) || !isOpen(save, id)) return { ok: false, reason: 'locked' };
    if (it && it.inner && it.inner.items && it.inner.items.length) return { ok: false, reason: 'not empty' };
    var got = sellCredits(H, L, id, it, save); if (got === null) return { ok: false, reason: 'refused' }; // STOCKroom: a trader can refuse items
    var grid = from === 'equipped' ? null : from || save.stash, at = { x: it.x, y: it.y, rot: it.rot };
    if (from === 'equipped' && !canEarn(H, save, got)) return { ok: false, reason: 'stash full' }; // the payout lands in the stash, which needs room
    if (from === 'equipped' ? !takeEquipped(save.loadout, it) : !InvRules.remove(grid, it)) return { ok: false, reason: 'not in stash' };
    if (!earn(H, save, got)) { if (grid) InvRules.place(grid, it, at.x, at.y, at.rot); return { ok: false, reason: 'stash full' }; } // 2026-11-23: no room for the Bolts, nothing changes
    var ts = tstock(H, id);
    if (ts && ts.market && H.market) { save.market = MarketRules.check(H.market, save.market); MarketRules.sold(H.market, save.market, keyOf(it), units(L, it)); } // counted at the next restock (R1402)
    // R1009 to R1011: the item goes onto that trader's shelf as it was, until the next restock. Its price: the trader's own sell
    // price when it stocks that item (at the item's share, as above), else double what it paid you (R1010: it pays half its price).
    var key = keyOf(it), sp = price(H, key, 'buy', id);
    it.x = -1; it.y = -1;
    var gi = giftItem(H, id, key);
    if ((ts && ts.gifts) || gi) { // 2026-11-24 (Laurent): a gift to the Prisoner: on her shelf until the next restock; may unlock lighter colours. 2026-11-26: she sells it (resale, rowPrice)
      if (H.stock) shelf(H, save, id).push({ key: key, count: 1, sold: true, given: true, item: it, price: 0 });
      if (gi && gi.flag) (save.flags = save.flags || {})[gi.flag] = true; // 2026-11-26 (R1570): a gift item's flag (the Old Man's Jar of Soil)
      var C = typeof CONFIG !== 'undefined' && CONFIG.smoking ? CONFIG.smoking.colours : null;
      return { ok: true, credits: 0, gift: true, flag: gi ? gi.flag || null : null, say: gi ? gi.say || '' : '', unlocked: ts && ts.gifts && C && typeof LighterRules !== 'undefined' ? LighterRules.gift(C, save, key) : [] };
    }
    if (H.stock && !(ts && ts.noHot && hot(H, save, key))) shelf(H, save, id).push({ key: key, count: 1, sold: true, item: it, price: sp === null ? got * 2 : Math.floor(sp * units(L, it)) });
    return { ok: true, credits: got };
  }

  // 4 (2026-11-28, market-demand-plan.md): the Matron's pre-orders. The offer's price: preorder.mult x what she pays for one now
  // (the line price), whole Bolts, at least sellMin; locked when accepted. Delivering takes what you own of the item (stash, inventory,
  // worn bag, wallet; lowest rarity first, as quest hand-ins) up to what is still needed, and pays it at once; those units don't count
  // for the line or her limit. Returns { ok, n, credits, done, reason }.
  function orderPrice(H, save) {
    var m = marketOf(H, save), o = m && m.order, ts = tstock(H, 'matron'); if (!o || !ts) return 0;
    if (o.state === 'open') return o.price;
    var b = StockRules.buyPrice(ts, o.key); if (b === null) return 0;
    return Math.max(H.sellMin || 1, Math.round(b * MarketRules.mult(H.market, m, o.key) * ((H.market.preorder && H.market.preorder.mult) || 1)));
  }
  function acceptOrder(H, save) {
    var m = marketOf(H, save); if (!m || !m.order || m.order.state !== 'offer') return { ok: false, reason: 'no offer' };
    return { ok: !!MarketRules.accept(H.market, m, orderPrice(H, save)) };
  }
  function declineOrder(H, save) { var m = marketOf(H, save); if (!m) return { ok: false }; MarketRules.decline(m); return { ok: true }; }
  function deliverOrder(H, save) {
    var m = marketOf(H, save), o = m && m.order; if (!o || o.state !== 'open') return { ok: false, reason: 'no order' };
    var n = Math.min(o.need - o.got, QuestRules.have(save, o.key, keyOf)); if (n <= 0) return { ok: false, reason: 'none' };
    var pay = n * o.price; if (!canEarn(H, save, pay)) return { ok: false, reason: 'stash full' };
    if (!QuestRules.take(save, o.key, n, keyOf)) return { ok: false, reason: 'none' };
    earn(H, save, pay);
    return { ok: true, n: n, credits: pay, done: !MarketRules.deliver(m, n) };
  }

  // 2026-11-26 (Laurent): the stash's estimated worth in Bolts at today's prices (the Matron's market). Each item counts at the best
  // price a trader pays for it now (sellCredits, so the market and the Scrapper's share apply); Bolts at face value; what is stored
  // inside a Storage item counts too. Items no trader buys count 0. The Prisoner (gifts) and the machines are left out.
  function stashWorth(H, L, save) {
    var who = (H.traders || []).filter(function (t) { var ts = tstock(H, t.id); return ts && !ts.gifts && !isMachine(H, t.id); }).map(function (t) { return t.id; });
    function of(it) {
      if (isBolts(H, it)) return it.count || 1;
      var best = 0; who.forEach(function (id) { var p = sellCredits(H, L, id, it, save); if (p !== null && p > best) best = p; });
      return best + (it.inner ? gridWorth(it.inner) : 0);
    }
    function gridWorth(g) { return (g.items || []).reduce(function (n, it) { return n + of(it); }, 0); }
    return gridWorth(save.stash);
  }

  // The stash upgrade (R974, R983): +rowsPerUpgrade rows each. Cost: H.stashUpgradeBolts x (upgrades done + 1) Bolts from the stash
  // (2026-11-26, Laurent: each one 20 more than the last), plus H.stashUpgradeCost Upgrade items (empty = none); no cap when 0.
  // has(item, count) / take(item, count) look in the stash for Upgrade items (unused while that list is empty).
  function stashUpgradePrice(H, save) { return (H.stashUpgradeBolts || 0) * ((save.upgrades.stash || 0) + 1); }
  function canUpgradeStash(H, save, has) {
    if (H.stash.maxUpgrades && save.upgrades.stash >= H.stash.maxUpgrades) return { ok: false, reason: 'max' };
    var bolts = stashUpgradePrice(H, save);
    if (bolts > 0 && balance(H, save) < bolts) return { ok: false, reason: 'bolts', bolts: bolts };
    var miss = (H.stashUpgradeCost || []).filter(function (c) { return !has || !has(c.item, c.count); });
    return miss.length ? { ok: false, reason: 'items', missing: miss } : { ok: true, bolts: bolts };
  }
  function upgradeStash(H, save, has, take) {
    var c = canUpgradeStash(H, save, has); if (!c.ok) return c;
    if (c.bolts > 0 && !spend(H, save, c.bolts)) return { ok: false, reason: 'bolts', bolts: c.bolts };
    (H.stashUpgradeCost || []).forEach(function (k) { take(k.item, k.count); });
    save.upgrades.stash++; save.stash.rows = H.stash.rows + H.stash.rowsPerUpgrade * save.upgrades.stash;
    return { ok: true, rows: save.stash.rows };
  }

  // 2026-11-22 HUB add-ons (CONFIG.hub.addons, the Jukebox first): built once, kept in save.addons
  function hasAddon(save, id) { return !!(save && save.addons && save.addons[id]); }
  function canBuildAddon(H, save, id, has) {
    var A = H.addons && H.addons[id]; if (!A) return { ok: false, reason: 'unknown' };
    if (hasAddon(save, id)) return { ok: false, reason: 'built' };
    var miss = (A.cost || []).filter(function (c) { return !has || !has(c.item, c.count); });
    return miss.length ? { ok: false, reason: 'items', missing: miss } : { ok: true };
  }
  function buildAddon(H, save, id, has, take) {
    var c = canBuildAddon(H, save, id, has); if (!c.ok) return c;
    (H.addons[id].cost || []).forEach(function (k) { take(k.item, k.count); });
    (save.addons = save.addons || {})[id] = true;
    return { ok: true };
  }

  function unlock(H, save, id) { if (trader(H, id) && !isOpen(save, id)) save.unlocked.push(id); }

  // 2026-11-28 (Laurent): the Prisoner's FACTIONS tab (CONFIG.hub.factions). TR = CONFIG.trust. The Mercenaries' Trust Factor is
  // save.trust (the one their mood reads); the others are kept in save.factionTrust.
  function faction(H, id) { return ((H.factions && H.factions.list) || []).filter(function (f) { return f.id === id; })[0] || null; }
  // 2026-11-28 (Laurent): every Trust Factor stays within TR.min..TR.max (-10..+10)
  function clampTrust(TR, v) { return Math.max(typeof TR.min === 'number' ? TR.min : -Infinity, Math.min(typeof TR.max === 'number' ? TR.max : Infinity, v)); }
  function factionTrust(H, TR, save, id) {
    var f = faction(H, id); if (!f) return null;
    if (id === 'mercenary') return clampTrust(TR, typeof save.trust === 'number' ? save.trust : TR.start);
    var ft = save.factionTrust || {}; return clampTrust(TR, typeof ft[id] === 'number' ? ft[id] : (f.start || 0));
  }
  function atMaxTrust(H, TR, save, id) { return typeof TR.max === 'number' && factionTrust(H, TR, save, id) >= TR.max; }
  function bribe(H, TR, save, id) { // { ok, trust } or { ok: false, reason: 'faction' | 'max' | 'bolts', bolts }
    var f = faction(H, id); if (!f) return { ok: false, reason: 'faction' };
    if (atMaxTrust(H, TR, save, id)) return { ok: false, reason: 'max', trust: TR.max }; // [CLAUDE] no Bolts taken at the top
    if (!spend(H, save, f.bribe)) return { ok: false, reason: 'bolts', bolts: f.bribe };
    var v = factionTrust(H, TR, save, id) + 1;
    if (id === 'mercenary') save.trust = v; else (save.factionTrust = save.factionTrust || {})[id] = v;
    return { ok: true, trust: v, bolts: f.bribe };
  }

  return { giftItem: giftItem, isMachine: isMachine, never: never, hot: hot, scrapPrice: scrapPrice, trader: trader, isOpen: isOpen, keyOf: keyOf, stock: stock, price: price, buy: buy, buyable: buyable, buyMany: buyMany, sell: sell,
    units: units, sellCredits: sellCredits, isBolts: isBolts, balance: balance, earn: earn, canEarn: canEarn, spend: spend, bank: bank, holdGift: holdGift, boltStacks: boltStacks, rowId: rowId, shelf: shelf, shelfRow: shelfRow, rowPrice: rowPrice, restock: restock, keyRarity: keyRarity, equipped: equipped, takeEquipped: takeEquipped,
    canUpgradeStash: canUpgradeStash, upgradeStash: upgradeStash, stashUpgradePrice: stashUpgradePrice, stashWorth: stashWorth, goingPrice: goingPrice, resaleOf: resaleOf, unlock: unlock, orderPrice: orderPrice, acceptOrder: acceptOrder, declineOrder: declineOrder, deliverOrder: deliverOrder, hasAddon: hasAddon, canBuildAddon: canBuildAddon, buildAddon: buildAddon, faction: faction, factionTrust: factionTrust, atMaxTrust: atMaxTrust, clampTrust: clampTrust, bribe: bribe };
})();
