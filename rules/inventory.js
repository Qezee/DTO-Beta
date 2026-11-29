// Grid inventory (no graphics): Tarkov-style grid, items take w x h cells and can be rotated (D6).
// Ammo is an item: a 1x1 stack of one family, up to CONFIG.loot.stackLimit. The spare ammo a weapon
// reloads from is the total of that family's stacks in the grid.
var InvRules = (function () {
  function create(cols, rows) { return { cols: cols, rows: rows, items: [] }; }

  function size(it, rot) { var r = rot === undefined ? it.rot : rot; return r ? { w: it.h, h: it.w } : { w: it.w, h: it.h }; }

  function overlaps(a, ax, ay, aw, ah) {
    var s = size(a);
    return ax < a.x + s.w && a.x < ax + aw && ay < a.y + s.h && a.y < ay + ah;
  }

  function canPlace(inv, it, x, y, rot) {
    var s = size(it, rot);
    if (x < 0 || y < 0 || x + s.w > inv.cols || y + s.h > inv.rows) return false;
    for (var i = 0; i < inv.items.length; i++) {
      var o = inv.items[i];
      if (o === it || o.uid === it.uid) continue;
      if (overlaps(o, x, y, s.w, s.h)) return false;
    }
    return true;
  }

  function place(inv, it, x, y, rot) {
    if (!canPlace(inv, it, x, y, rot)) return false;
    remove(inv, it);
    it.x = x; it.y = y; it.rot = !!rot;
    inv.items.push(it);
    return true;
  }

  function remove(inv, it) {
    var i = inv.items.indexOf(it);
    if (i >= 0) { inv.items.splice(i, 1); return true; }
    if (inv.worn && inv.worn.inner && remove(inv.worn.inner, it)) return true; // R420: an item in the worn Storage item's grid
    if (inv.wallet && inv.wallet.inner && remove(inv.wallet.inner, it)) return true; // 2026-11-28: a keycard in the worn Keycard Wallet
    var q = quickIndex(inv, it); if (q >= 0) { inv.quick[q] = null; return true; } // 2026-11-16: an item in a quick slot
    return false;
  }

  // First free spot, row by row, left to right; tries the item as it is, then rotated
  function findSpot(inv, it) {
    var rots = it.w === it.h ? [it.rot] : [it.rot, !it.rot];
    for (var r = 0; r < rots.length; r++)
      for (var y = 0; y < inv.rows; y++)
        for (var x = 0; x < inv.cols; x++)
          if (canPlace(inv, it, x, y, rots[r])) return { x: x, y: y, rot: rots[r] };
    return null;
  }

  // What stacks with what: ammo by family, stackable items (it.stack, Round 54 Bolts) by item id. Limit per stack.
  function stackKey(it) { if (it.item === 'batteries') return null; // 2026-11-22 (Laurent): Batteries never stack (each has its own charge); an old save's stack is used one by one
    return it.kind === 'ammo' ? (it.single ? null : 'ammo:' + it.family + (it.variant ? ':' + it.variant : '')) : it.stack ? 'item:' + it.item : null; } // R398: each ammo kind (it.variant) stacks on its own // single ammo (Fuel Cells, Plasma Charges) never stacks
  function stackLimit(it, limits) { return it.kind === 'ammo' ? (limits[it.family] || 999) : it.stack || 1; }
  function stackable(a, b) { var k = stackKey(a); return !!k && a !== b && k === stackKey(b); }
  function stacks(inv, family) { // R420: with the worn Storage item's grid (inv.worn.inner), so reloads use the ammo in it
    var own = inv.items.filter(function (o) { return o.kind === 'ammo' && o.family === family; });
    return inv.worn && inv.worn.inner ? own.concat(stacks(inv.worn.inner, family)) : own;
  }
  function ammoTotal(inv, family) { return stacks(inv, family).reduce(function (s, o) { return s + o.count; }, 0); }

  // Add loose ammo: fills existing stacks first, then new 1x1 stacks in free cells. Returns what didn't fit.
  // cells (optional, CONFIG.loot.cellSize): families in it never stack; n is split into items of that size, each in its own cell.
  // variant (optional, R398): the ammo kind to add ('' / left out = regular); only stacks of that kind are filled.
  function addAmmo(inv, family, n, limits, makeStack, cells, variant) {
    variant = variant || '';
    var single = !!(cells && cells[family]), lim = single ? cellCap(cells, family, variant) : (limits[family] || 999);
    if (!single) stacks(inv, family).forEach(function (o) { if ((o.variant || '') !== variant) return; var k = Math.min(n, lim - o.count); if (k > 0) { o.count += k; n -= k; } });
    while (n > 0) {
      var st = makeStack(family, Math.min(n, lim), variant), spot = findSpot(inv, st), g = inv;
      if (variant) st.variant = variant;
      if (!spot && inv.worn && canHold(inv.worn, st)) { g = inv.worn.inner; spot = findSpot(g, st); } // R420: then the worn grid
      if (!spot) break;
      place(g, st, spot.x, spot.y, spot.rot);
      n -= st.count;
    }
    return n;
  }

  // 2026-11-21 (Plasma Charge kinds): the units one cell holds: the kind's own size (CONFIG.ammoKinds[type][kind].cell) or the type's
  function cellCap(cells, family, variant) {
    var K = typeof CONFIG !== 'undefined' && CONFIG.ammoKinds, k = variant && K && K[family] && K[family][variant];
    return k && k.cell ? k.cell : cells[family];
  }
  // A reload of a cell weapon whose cells come in kinds: take up to n units out of ONE cell, the favoured kind's fullest first
  // (prefer, then the regular kind, then the others, as takeAmmo). Returns { n: units taken, kind } ({ n: 0, kind: '' } if none).
  function takeCell(inv, family, n, prefer) {
    prefer = prefer || '';
    function rank(o) { var v = o.variant || ''; return v === prefer ? 0 : v === '' ? 1 : 2; }
    var list = stacks(inv, family).filter(function (o) { return o.single && o.count > 0; }).sort(function (a, b) { return rank(a) - rank(b) || b.count - a.count; });
    if (!list.length) return { n: 0, kind: '' };
    var c = list[0], k = Math.min(n, c.count);
    c.count -= k; if (c.count <= 0) remove(inv, c);
    return { n: k, kind: c.variant || '' };
  }

  // The most one single item (Fuel Cell, Plasma Charge) of this family holds: what a reload loads. 0 for stacking families.
  function bestCell(inv, family) {
    return stacks(inv, family).reduce(function (m, o) { return o.single && o.count > m ? o.count : m; }, 0);
  }

  // Take ammo for a reload: smallest stacks first, empty stacks disappear. Single items (cells): the fullest one first,
  // the one the reload used. Returns how much was taken.
  // R396 (ammo kinds): prefer (optional) = the kind taken first, then the regular kind, then the others; out (optional
  // array) gets one kind id per unit taken, in the order taken.
  function takeAmmo(inv, family, n, prefer, out) {
    prefer = prefer || '';
    function rank(o) { var v = o.variant || ''; return v === prefer ? 0 : v === '' ? 1 : 2; }
    var got = 0, list = stacks(inv, family).sort(function (a, b) { return rank(a) - rank(b) || (a.single || b.single ? b.count - a.count : a.count - b.count); });
    for (var i = 0; i < list.length && got < n; i++) {
      var k = Math.min(n - got, list[i].count);
      if (out) for (var u = 0; u < k; u++) out.push(list[i].variant || '');
      list[i].count -= k; got += k;
      if (list[i].count <= 0) remove(inv, list[i]);
    }
    return got;
  }

  // Put an item in the grid: ammo merges into stacks first (the item's count drops by what merged).
  // Returns true when the whole item is in.
  function autoAdd(inv, it, limits) {
    // 2026-11-28 (Laurent: the Keycard Wallet worn in its own slot): a keycard goes into the worn wallet first [CLAUDE]
    if (inv.wallet && inv.wallet !== it && inv.wallet.inner && isKeycard(it) && findSpot(inv.wallet.inner, it)) return autoAdd(inv.wallet.inner, it, limits);
    if (stackKey(it)) {
      var lim = stackLimit(it, limits);
      inv.items.forEach(function (o) { if (!stackable(it, o)) return; var k = Math.min(it.count, lim - o.count); if (k > 0) { o.count += k; it.count -= k; } });
      if (it.count <= 0) return true;
    }
    var spot = findSpot(inv, it);
    if (!spot) return inv.worn && inv.worn !== it && canHold(inv.worn, it) ? autoAdd(inv.worn.inner, it, limits) : false; // R420: what does not fit goes into the worn grid
    return place(inv, it, spot.x, spot.y, spot.rot);
  }

  // Drop a stack onto another of the same kind (ammo family, or the same stackable item): moves as much as fits. Returns the amount moved.
  function merge(from, onto, limits) {
    if (!stackable(from, onto)) return 0;
    var k = Math.min(from.count, stackLimit(onto, limits) - onto.count);
    if (k <= 0) return 0;
    onto.count += k; from.count -= k;
    return k;
  }

  function itemAt(inv, x, y) {
    for (var i = 0; i < inv.items.length; i++) if (overlaps(inv.items[i], x, y, 1, 1)) return inv.items[i];
    return null;
  }

  // ---- 2026-11-16 (Laurent, R403 to R405): Storage items. A Storage item (kind 'storage') carries its own grid in it.inner,
  // made by InvRules.create's shape, so every grid function above works on it. Rules: a Storage item holding weapons only
  // (it.only === 'weapon') takes weapons only; a Storage item goes inside another only when its inside has fewer cells (R404),
  // so a case never ends up inside itself or inside one of its own contents.
  // 2026-11-22 (keycards): a keycard is any named key except the Stash Key (it stays the metal key, R1259)
  function isKeycard(it) {
    var stash = typeof CONFIG !== 'undefined' && CONFIG.loot && CONFIG.loot.containers && CONFIG.loot.containers.stash ? CONFIG.loot.containers.stash.needsKey : 'Stash Key';
    return !!it && it.kind === 'key' && !!it.unique && it.unique !== stash;
  }
  // 2026-11-26 (the Craftsman): Bolts = the currency item (CONFIG.hub.currency: cat 'upgrade', item 'bolts')
  function isBolts(it) {
    var C = typeof CONFIG !== 'undefined' && CONFIG.hub && CONFIG.hub.currency ? CONFIG.hub.currency : { cat: 'upgrade', item: 'bolts' };
    return !!it && it.kind === 'loot' && it.cat === C.cat && it.item === C.item;
  }
  // What a Storage item's `only` reads as on screen ('WEAPONS ONLY', 'KEYCARDS ONLY', 'BOLTS ONLY'), or ''
  // 2026-11-28 (the Med Case, the Portable Wardrobe): 'med' = the Medical category; 'gear' = helmets, flashlights, armours
  function isMed(it) { return !!it && (it.kind === 'med' || (it.kind === 'loot' && it.cat === 'med')); }
  function isGear(it) { return !!it && it.kind === 'loot' && (it.cat === 'helmet' || it.cat === 'light' || it.cat === 'armour'); }
  // 2026-11-28 (Laurent: "Accessories should be able to be put in weapon boxes"): a weapon attachment (loot category 'attachment':
  // sights, mags, grips, lasers, muzzles, stocks) goes in a Weapon Box too
  function isAccessory(it) { return !!it && it.kind === 'loot' && it.cat === 'attachment'; }
  // 2026-11-28 (the Trash Case, the Ammo Case): 'trash' = Hardware (loot category 'upgrade', Bolts included) and Valuables (the
  // Rations are Valuables); 'ammo' = any ammo
  function isTrash(it) { return !!it && it.kind === 'loot' && (it.cat === 'upgrade' || it.cat === 'valuable'); }
  function isAmmo(it) { return !!it && it.kind === 'ammo'; }
  function onlyLabel(box) { return !box || !box.only ? '' : ({ weapon: 'WEAPONS AND ATTACHMENTS ONLY', keycard: 'KEYCARDS ONLY', bolts: 'BOLTS ONLY', med: 'MEDS ONLY', gear: 'HELMETS, FLASHLIGHTS, ARMOURS ONLY', trash: 'HARDWARE, VALUABLES, RATIONS ONLY', ammo: 'AMMO ONLY' })[box.only] || ''; }
  function innerCells(it) { return it && it.inner ? it.inner.cols * it.inner.rows : 0; }
  function canHold(box, it) {
    if (!box || !box.inner || !it || it === box) return false;
    if (box.only === 'weapon' && it.kind !== 'weapon' && !isAccessory(it)) return false; // 2026-11-28 (Laurent): weapon attachments too
    if (box.only === 'keycard' && !isKeycard(it)) return false; // 2026-11-22: the Keycard Wallet
    if (box.only === 'bolts' && !isBolts(it)) return false; // 2026-11-26: the Craftsman
    if (box.only === 'med' && !isMed(it)) return false; // 2026-11-28: the Med Case
    if (box.only === 'gear' && !isGear(it)) return false; // 2026-11-28: the Portable Wardrobe
    if (box.only === 'trash' && !isTrash(it)) return false; // 2026-11-28: the Trash Case
    if (box.only === 'ammo' && !isAmmo(it)) return false; // 2026-11-28: the Ammo Case
    if (it.inner && innerCells(it) >= innerCells(box)) return false;
    return true;
  }
  // Is item `it` somewhere inside grid g (directly or inside a Storage item in it, at any depth)?
  function contains(g, it) {
    for (var i = 0; i < g.items.length; i++) { var o = g.items[i]; if (o === it || (o.inner && contains(o.inner, it))) return true; }
    if (g.wallet && (g.wallet === it || contains(g.wallet.inner, it))) return true; // 2026-11-28: the worn Keycard Wallet
    return !!(g.worn && (g.worn === it || contains(g.worn.inner, it))); // R420: the worn Storage item and what is in it
  }
  // Every item in grid g and inside its Storage items (for counts and run reports); the worn Storage item and its contents too
  function allItems(g, out) {
    out = out || []; g.items.forEach(function (o) { out.push(o); if (o.inner) allItems(o.inner, out); });
    if (g.worn) { out.push(g.worn); allItems(g.worn.inner, out); }
    if (g.wallet) { out.push(g.wallet); allItems(g.wallet.inner, out); } // 2026-11-28: the worn Keycard Wallet
    if (g.quick) g.quick.forEach(function (o) { if (o) out.push(o); }); // 2026-11-16: quick slots count as carried
    return out;
  }
  // ---- 2026-11-16 (Laurent): quick slots. inv.quick is an array (one entry per slot, null = empty); an item placed in a slot
  // leaves the grid and sits there. Not weapons (they have their slots), Storage items or ammo (ammo there would not feed reloads) [CLAUDE].
  function quickOk(it) { return !!it && it.kind !== 'weapon' && it.kind !== 'ammo' && !it.inner; }
  function quickIndex(inv, it) { return inv.quick && it ? inv.quick.indexOf(it) : -1; }
  // ---- 2026-11-16 (R419 to R421): a worn Storage item (the BAG slot). Grid `inv` keeps it in inv.worn; its inside counts as part
  // of your inventory (ammo, overflow, counts above). Every Storage item can be worn except those marked noWear (the Large Case, Laurent).
  function wearable(it) { return !!(it && it.inner && !it.noWear); }
  // 2026-11-28 (Laurent: "Keycard wallet should be wornable all the time, as a separate slot under the bag"): the KEYCARDS slot
  // (inv.wallet) takes a Storage item that holds keycards only; worn with or without a bag, its grid shows under the bag's
  function isWallet(it) { return !!(it && it.inner && it.only === 'keycard'); }
  // The grid an item sits in directly: inv, or the worn grid (null if neither)
  function gridOf(inv, it) {
    if (inv.items.indexOf(it) >= 0) return inv;
    if (inv.worn && inv.worn.inner.items.indexOf(it) >= 0) return inv.worn.inner;
    if (inv.wallet && inv.wallet.inner.items.indexOf(it) >= 0) return inv.wallet.inner;
    return null;
  }

  // 2026-11-27 (Laurent: "add a button to sort stash"): every item of grid g packed again from the top-left, row by row, in the
  // order of keyOf(it) (an array compared item by item, e.g. [category, -size, name]); each item lying flat first (wide side across),
  // then turned. Partial stacks of one kind are not merged. If an item would not fit (it always fits a grid it came from unless the
  // order packs worse) nothing moves and it returns false.
  function sortGrid(g, keyOf) {
    var was = g.items.map(function (o) { return { it: o, x: o.x, y: o.y, rot: o.rot }; });
    function cmp(a, b) { var ka = keyOf(a), kb = keyOf(b); for (var i = 0; i < Math.max(ka.length, kb.length); i++) { if (ka[i] === kb[i]) continue; if (ka[i] === undefined) return -1; if (kb[i] === undefined) return 1; return ka[i] < kb[i] ? -1 : 1; } return 0; }
    var order = g.items.slice().sort(cmp);
    g.items = [];
    for (var i = 0; i < order.length; i++) {
      var it = order[i], flat = it.w < it.h, spot = null; // flat: turned, it lies wide side across
      it.rot = flat; spot = findSpot(g, it);
      if (!spot) { g.items = []; was.forEach(function (w) { w.it.x = w.x; w.it.y = w.y; w.it.rot = w.rot; g.items.push(w.it); }); return false; }
      it.x = spot.x; it.y = spot.y; it.rot = spot.rot; g.items.push(it);
    }
    return true;
  }

  function usedCells(inv) { return inv.items.reduce(function (s, o) { return s + o.w * o.h; }, 0); }

  return { sortGrid: sortGrid, create: create, size: size, canPlace: canPlace, place: place, remove: remove, findSpot: findSpot,
    ammoTotal: ammoTotal, bestCell: bestCell, addAmmo: addAmmo, takeAmmo: takeAmmo, takeCell: takeCell, cellCap: cellCap, autoAdd: autoAdd, merge: merge, stackable: stackable, stackKey: stackKey, stackLimit: stackLimit, itemAt: itemAt, usedCells: usedCells,
    innerCells: innerCells, canHold: canHold, isKeycard: isKeycard, isWallet: isWallet, isBolts: isBolts, isMed: isMed, isGear: isGear, isAccessory: isAccessory, onlyLabel: onlyLabel, contains: contains, allItems: allItems, wearable: wearable, gridOf: gridOf,
    quickOk: quickOk, quickIndex: quickIndex };
})();
