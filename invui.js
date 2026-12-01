// Inventory screen (M4): the player's 5 x 4 grid and, when one is open, a container.
// Mouse controls (2026-11-27, Laurent, Tarkov-style): drag moves an item to a spot; R rotates the item you are dragging (D6).
// Ctrl-click transfers it (stash or container <-> your loadout; coming in, grenades go to a free quick slot first, then your grid,
// then the worn bag). Alt-click equips it on its slot (a weapon in hand, armour, headgear, flashlight, a bag on BAG; a med or
// Batteries are used). Ctrl-drag a stack splits it (asks how many, drops that many where you let go). Delete over an item drops it
// (rebindable: DISCARD ITEM). Double-click a case or bag opens it. Right-click any item: its Dossier (dossier.js).
// Click an item in the container: it goes to the first free spot. Drop an ammo stack on another of the same family to
// merge them. Drop an item outside the panels: it is discarded (R36).
// Gamepad (Round 24): the right stick moves a highlight over your grid's cells and the container's items.
// Tap A: pick up the highlighted item / put the carried one down at the highlight (on the container's
// list: back into the container). Double tap A: a container item goes straight into your grid; your own
// item is used (med) or taken in hand (weapon). Y rotates the carried item (or the highlighted one in
// place). Hold B: the highlighted (or carried) item drops on the floor. Tap X or B: close. RB: hold the highlighted item (same button as throwing).
var InvUI = (function () {
  function $(id) { return document.getElementById(id); }
  var h = null, inv = null, box = null, open = false, drag = null, cell = 58;
  // Gamepad: cur = highlight ({zone: 'grid', x, y} or {zone: 'box', i}); carry = item being moved; lastA = last A tap
  var cur = { zone: 'grid', x: 0, y: 0 }, carry = null, lastA = null, bFired = false, clock = 0, boxCur = false, bPend = null, bWas = false, bSwallow = false, bHad = false; // clock: game time, for double taps
  var hover = null, lastB = null; // Round 49 step 3: the item under the mouse (G holds it); 
  var FAM = { light: 'LIGHT', heavy: 'HEAVY', shells: 'SHELLS', fuel: 'FUEL', plasma: 'PLASMA', flare: 'FLARES' };
  // 2026-11-16 (Laurent, R403 to R405): Storage items. cs = the Storage item open in the case panel (in your grid, or inside a
  // Storage item there); its grid is cs.inner, drawn at ccell px a cell (smaller for big insides). Drag source / zone name: 'case'.
  // 2026-11-28 (Laurent: "open multiple storage windows at the same time"): cases = every open Storage item, bottom to top (the last
  // is drawn on top); each has its own floating panel (caseAt[n] = the item shown in panel n: ids invCase, invCase1, invCase2...).
  // cs is the case the pad and a Ctrl-click work on (the last one opened, grabbed or pointed at by a drag); caseOut: the case takeOut
  // last took an item from (for putBack). At most CONFIG.inventory.maxCases open; one more closes the oldest.
  var cs = null, ccell = 58, cases = [], caseAt = [], caseOut = null;
  function cid(n, part) { return 'invCase' + (part || '') + (n ? n : ''); }
  function caseHolding(it) { for (var i = 0; i < cases.length; i++) if (cases[i].inner.items.indexOf(it) >= 0) return cases[i]; return null; }
  function caseHl() { return cs ? $(cid(caseAt.indexOf(cs), 'Hl')) : null; }
  function hideCaseHls() { Array.prototype.forEach.call(document.querySelectorAll('#inv .invCaseHlC'), function (x) { x.style.display = 'none'; }); }
  // 2026-11-16 (R419 to R421): the worn Storage item (BAG slot) is inv.worn; its grid shows under yours at wcell px a cell.
  // Drag source / zone name: 'worn'; the slot itself: 'bag'.
  var wcell = 58;
  function wg() { return inv && inv.worn ? inv.worn.inner : null; }
  // 2026-11-28 (Laurent): the KEYCARDS slot under BAG (inv.wallet, the worn Keycard Wallet); its grid shows under the bag's.
  // Drag source / zone name: 'kc'; the slot itself: 'keys'. Mouse only for now (the pad's highlight skips them).
  function kg() { return inv && inv.wallet ? inv.wallet.inner : null; }
  // HUB H3 (2026-11-20): the save's stash grid, shown left of your inventory while the HUB Stash tab is open (st = its grid,
  // drawn at full cell size, scrolling when it does not fit, 2026-11-20). Drag source / zone name: 'stash'. Nothing can be dropped on the floor then.
  var st = null, scell = 40;
  function floorOk(e) { return !st && !shopOn() && !overPanel(e); } // 2026-11-28: nothing is dropped on the floor in the HUB shop either

  // hooks: { take(item) -> true if handled outside the grid (a new weapon), changed(), use(item), canUse(item) }
  function init(hooks) {
    h = hooks; cell = CONFIG.inventory.cellPx;
    // 2026-12-01 (Laurent): the container window's X (closes it, your grid stays open) and TAKE ALL under its loot
    $('invBoxClose').addEventListener('mousedown', function (e) { e.stopPropagation(); });
    $('invBoxClose').onclick = function () { if (!drag && !carry && h.closeBox) h.closeBox(); };
    $('invBoxFoot').addEventListener('mousedown', function (e) { e.stopPropagation(); });
    $('invBoxTakeAll').onclick = function () { takeAll(); };
    if (typeof Dossier !== 'undefined') Dossier.hooks = dossierHooks(); // 2026-11-22: the Dossier's parts (attachments, ammo, head light, battery)
    // Gamepad highlight and carried-item ghost: made here if the page lacks them (an old cached index.html
    // without them crashed the game the first time the controller touched the inventory)
    if (!$('padCursor')) { var pc = document.createElement('div'); pc.id = 'padCursor'; pc.innerHTML = '<i id="padFill"></i>'; $('inv').appendChild(pc); }
    if (!$('padGhost')) { var pg = document.createElement('div'); pg.id = 'padGhost'; $('inv').appendChild(pg); }
    var g = $('invGrid');
    g.style.width = CONFIG.inventory.cols * cell + 'px';
    g.style.height = CONFIG.inventory.rows * cell + 'px';
    g.style.backgroundSize = cell + 'px ' + cell + 'px';
    document.addEventListener('mousemove', onMove);
    document.addEventListener('mouseup', onUp);
    // R1033 B, R1035 (2026-11-21): double-click any item on this screen (stash, grids, slots, an open case) opens its Dossier
    // (dossier.js). The HUB shop's INVENTORY tab catches clicks first (hub.js invGrab: same controls, Ctrl-click sells).
    // A press re-renders the grids (the item is picked up and put back), so the browser's own dblclick never reaches the item:
    // two left presses on the same item within CONFIG.inventory.dossier.dblTime s and a few px count instead. The second press
    // does not start a drag.
    // 2026-11-27 (Laurent): the double-click now opens a case or bag (in your grid, the worn grid, a case or the stash); the Dossier moved to right-click.
    var lastDown = null;
    $('inv').addEventListener('mousedown', function (e) {
      if (e.button !== 0 || e.ctrlKey || e.altKey || e.shiftKey) { if (e.button === 0) lastDown = null; return; } // 2026-11-28: in the HUB shop too (it opens a storage item there)
      var el = e.target.closest && e.target.closest('.item'); if (!el || !el._item) { lastDown = null; return; }
      var now = performance.now(), D = CONFIG.inventory.dossier;
      if (lastDown && lastDown.item === el._item && now - lastDown.t <= D.dblTime * 1000 && Math.abs(e.clientX - lastDown.x) + Math.abs(e.clientY - lastDown.y) <= D.dblPx) {
        lastDown = null;
        if (el._item.inner && ['inv', 'worn', 'case', 'stash'].indexOf(el._from) >= 0) { e.stopPropagation(); e.preventDefault(); openCase(el._item); }
        else if (shopOn()) return; // the shop: only storage items open on a double-click
        else if (dblEquips(el._item, el._from)) { e.stopPropagation(); e.preventDefault(); dblEquip(el._item, el._from); } // 2026-11-27 (Laurent): a weapon, gear or attachment is equipped
        else if ((usable(el._item) || handUse(el._item)) && (el._from === 'inv' || el._from === 'worn')) { e.stopPropagation(); e.preventDefault(); equipFrom(el._item, el._from); } // 2026-11-28 (Laurent, R1876): a consumable is used
        return;
      }
      lastDown = { item: el._item, t: now, x: e.clientX, y: e.clientY };
    }, true);
    // On a Mac, Ctrl-click also fires the right-click (contextmenu): it is a transfer here, not the Dossier (nor a shop sale)
    $('inv').addEventListener('contextmenu', function (e) { if (e.ctrlKey) { e.preventDefault(); e.stopImmediatePropagation(); } }, true);
    window.addEventListener('keydown', function (e) {
      if (open && drag && e.code === 'KeyR') { drag.rot = !drag.rot; ghostSize(); onMove(drag.last); }
      if (open && !drag && e.code === "KeyG" && hover) { holdIt(hover); hover = null; } // R194: hover an item and press G to hold it
      if (open && !drag && !splitAsk && hover && !shopOn() && discardKey(e.code)) { e.preventDefault(); discardHover(); } // 2026-11-27: Delete over an item drops it
    });
  }

  function cellPct(it) { return LootRules.cellPct(CONFIG.loot, it, CONFIG.look.flashlight.battery.item); }
  function medCfg(it) { return CONFIG.meds[it.rarity][it.med]; }
  // 2026-11-22 (Laurent): no names or item types on the tiles (inventory, loot, stash): only a stack or ammo count. The name is in the Dossier.
  function label(it) {
    var pc = cellPct(it); if (pc !== null) return '<b class="stk">' + pc + '%</b>'; // 2026-11-28 (Laurent): Fuel Cells, Plasma Charges, Batteries as a percentage
    if ((it.kind === 'ammo' || (it.kind === 'loot' && it.stack)) && it.count > 1) return '<b class="stk">' + it.count + '</b>'; // 2026-11-27 (Laurent): a badge, bigger (style.css .item b.stk)
    if (typeof KeycardRules !== 'undefined' && KeycardRules.wears(it, CONFIG.loot.containers.stash.needsKey)) return '<b class="stk">' + KeycardRules.usesLeft(CONFIG.keycards, it, CONFIG.loot.containers.stash.needsKey) + '</b>'; // 2026-11-28: a keycard's uses left
    return '';
  }
  function labelOld(it) { // before 2026-11-22: name and type on the tile (kept, unused)
    if (it.kind === 'ammo') { var kd = it.variant && CONFIG.ammoKinds[it.family] && CONFIG.ammoKinds[it.family][it.variant]; // R396: AP, FRAG, SLUG, RAZOR
      return '<b>' + it.count + '</b><small>' + (kd ? kd.short : FAM[it.family]) + '</small>'; }
    if (it.kind === 'med') {
      var m = medCfg(it), what = m.full ? 'FULL' : m.heal ? '+' + m.heal + ' HP' : 'NO HEAL', nm = m.name || 'MED'; // 2026-11-17: Laurent's med names
      return '<b' + (nm.split(' ').some(function (w) { return w.length > 9; }) ? ' class="xlong"' : nm.length > 9 || nm.split(' ').some(function (w) { return w.length > 7; }) ? ' class="long"' : '') + '>' + nm.toUpperCase() + '</b><small>' + what + (m.time ? ' / ' + m.time + 's' : '') + (m.extraBars ? ' +2 EXTRA' : m.shield ? ' SHIELD' : m.regenEvery ? ' REGEN' : '') + (m.staminaBoost ? ' BOOST' : '') + '</small>';
    }
    if (it.kind === 'weapon') return '<b>' + CONFIG.weapons[it.weapon].name + '</b><small>' + (CONFIG.weapons[it.weapon].family === 'melee' ? 'MELEE' : it.mag ? it.mag + ' LOADED' : 'EMPTY') + '</small>';
    if (it.kind === 'key') return it.unique ? '<b>KEY</b><small>' + it.unique.toUpperCase() + '</small>' : '<b>LEVEL ' + (it.level || 1) + '</b><small>KEY</small>';
    if (it.kind === 'storage') return '<b' + (it.name.split(' ').some(function (w) { return w.length > 7; }) ? ' class="long"' : '') + '>' + it.name.toUpperCase() + '</b><small>' + it.inner.cols + 'x' + it.inner.rows + (it.inner.items.length ? ' · ' + it.inner.items.length : '') + '</small>'; // Storage: name, inside size, item count
    if (it.kind === 'loot' && it.cat === 'armour') { var ah0 = it.armour === undefined ? CONFIG.armour.foundHealth : it.armour; var as0 = CONFIG.armour.stats[it.item] || {}; return '<b class="long">' + it.name.toUpperCase() + '</b><small>' + (as0.hp ? 'ARMOUR ' + Math.round(ah0 * 100) + '%' : 'LEVEL ' + as0.level) + '</small>'; } // R413: its health
    if (it.kind === 'loot' && it.cat === 'helmet') { var hs0 = CONFIG.helmets.stats[it.item] || {}; return '<b class="long">' + it.name.toUpperCase() + '</b><small>' + headLvlText(it) + (it.mask ? ' · MASK' : '') + (it.headLight ? ' · LIGHT' : '') + '</small>'; } // 2026-11-21; 2026-11-26: with its mask
    if (it.kind === 'loot' && it.stack) return '<b>' + it.count + '</b><small>' + it.name.toUpperCase() + '</small>'; // Round 54: a stack of Bolts
    if (it.kind === 'loot') return '<b' + (it.name.length > 14 || it.name.split(' ').some(function (w) { return w.length > 7; }) ? ' class="long"' : '') + '>' + it.name.toUpperCase() + '</b><small>' + CONFIG.loot.categoryName[it.cat] + '</small>'; // Round 54: named items
    return '<b>???</b><small>' + CONFIG.loot.categoryName[it.cat] + '</small>';
  }
  // 2026-11-21; 2026-11-26: a HEADGEAR item's levels, its mask counted (the higher level per part, HelmetRules.coverOf)
  function headLvlText(it) { var c = HelmetRules.coverOf(CONFIG.helmets, it); return !c.skull ? 'FACE ' + c.face : c.face ? 'LEVEL ' + Math.max(c.skull, c.face) + ' · FACE' : 'LEVEL ' + c.skull; }
  // 2026-11-21: the head slots, worked like the ARMOUR slot through the game's hooks. 2026-11-26 (Laurent): one HEADGEAR slot (a helmet,
  // or a mask alone). 2026-11-27 (Laurent): no MASK box any more: a mask on the worn helmet is stacked on it (one item, one slot,
  // moved together); it comes off only from the helmet's Dossier (its MASK part). A mask dropped or Alt-clicked onto HEADGEAR
  // with a helmet worn goes onto that helmet (equipHead -> maskOnto).
  var HEADZ = { helmet: { el: 'invHelmetSlot', name: 'HEADGEAR', is: 'isHelmet', get: 'helmet', eq: 'equipHelmet', un: 'unequipHelmet' } };
  function headZ(z) { return HEADZ[z] && h[HEADZ[z].get] ? HEADZ[z] : null; }
  function headIs(z, it) { var Z = headZ(z); return !!(Z && it && h[Z.is](it)); }
  function headOf(it) { return headIs('helmet', it) ? 'helmet' : null; } // a mask too: onto the worn helmet, or worn alone
  function equipped(from) { return ['bag', 'keys', 'armour', 'hand', 'gear', 'helmet', 'mask'].indexOf(from) >= 0; } // items in an equipment slot
  function maskShown() { var hw = h.helmet && h.helmet(); return !!(hw && h.isMask && !h.isMask(hw)); } // the MASK box: a helmet is worn
  function overHead(e) { for (var z in HEADZ) if (headZ(z) && (z !== 'mask' || maskShown()) && overEl($(HEADZ[z].el), e)) return z; return null; }
  function title(it) {
    var r = ((CONFIG.loot.rarityLabel || {})[it.rarity] || it.rarity).toUpperCase(); // R1252: keys read "KEY"
    if (it.kind === 'ammo' && cellPct(it) !== null) return LootRules.ammoName(CONFIG.loot, it) + ', ' + cellPct(it) + '% full (' + it.count + ' units, does not stack)'; // 2026-11-28
    if (it.kind === 'ammo') return it.count + ' ' + LootRules.ammoName(CONFIG.loot, it) + ' (' + (it.single ? 'does not stack' : 'stack up to ' + CONFIG.loot.stackLimit[it.family]) + ')';
    if (it.kind === 'med') {
      var m = medCfg(it);
      return (m.name ? m.name + ', ' : '') + r + ' MED (' + (it.med === 'injector' ? 'injector' : m.bleedPatch && !m.heal ? 'bleed' : m.time ? 'over time' : 'instant') + '): ' + (m.full ? 'full heal' : m.heal ? '+' + m.heal + ' HP' : 'no heal') + (m.bleedPatch ? ', patches ' + m.bleedPatch + ' Bleed stack' + (m.bleedPatch > 1 ? 's' : '') : '') + (m.bleedImmune ? ', no new Bleed for ' + m.bleedImmune + ' s' : '') + /* 2026-11-28 Bleeds */ (m.time ? ' over ' + m.time + ' s' : '') +
        (m.extraBars ? ', then +' + m.extraBars + ' bars above max for ' + m.extraTime + ' s' : '') + (m.shield ? ', no contact damage for ' + m.shield + ' s' : '') +
        (m.regenEvery ? ', then +1 bar every ' + m.regenEvery + ' s for the run' : '') + (m.pool ? ' (keeps healing if you are hurt)' : '') +
        (m.staminaBoost ? ', stamina costs x' + m.staminaBoost.mul + ' for ' + Math.round(m.staminaBoost.time / 60) + ' min' : '') +
        (m.slowResist ? ', slows ' + Math.round(m.slowResist.cut * 100) + '% weaker and shorter for ' + m.slowResist.time + ' s' : '') + '. Use time ' + CONFIG.meds[it.rarity].useTime + ' s. Alt-click to use.';
    }
    if (it.kind === 'weapon') return CONFIG.weapons[it.weapon].name + ' (' + (it.mag ? it.mag + ' loaded' : 'empty magazine') + ')' + attachText(it.weapon, it.attach) + '. Alt-click to take it in hand.';
    if (it.kind === 'key') { var kst = CONFIG.loot.containers.stash.needsKey, kw = typeof KeycardRules !== 'undefined' && KeycardRules.wears(it, kst), kl = kw ? KeycardRules.usesLeft(CONFIG.keycards, it, kst) : 0;
      return (it.unique || 'Level ' + (it.level || 1) + ' key') + '. Use it on its door (F). ' + (kw ? kl + (kl === 1 ? ' use' : ' uses') + ' left, then it is gone' : 'Kept when used') + '; lost if you die.'; }
    if (h.isArmour && h.isArmour(it)) { // R410 to R416: armour
      var as = CONFIG.armour.stats[it.item] || { hp: 0, level: 0 }, ah = it.armour === undefined ? CONFIG.armour.foundHealth : it.armour;
      if (!as.hp) return it.name + ' (' + r + ' ARMOUR): Armour Level ' + as.level + ', no extra HP. Alt-click, or drag it onto the ARMOUR slot, to wear it.'; // R420
      return it.name + ' (' + r + ' ARMOUR): ' + as.hp + ' HP of armour, Armour Level ' + as.level + '. Health ' + Math.round(ah * 100) + '%. Alt-click, or drag it onto the ARMOUR slot, to wear it.';
    }
    if (it.kind === 'loot' && it.cat === 'helmet' && CONFIG.helmets.stats[it.item]) { // 2026-11-21: helmets and the Welder Mask
      var hs = CONFIG.helmets.stats[it.item], face = hs.slot === 'mask', hc = HelmetRules.coverOf(CONFIG.helmets, it), hk = h.takesMask && h.takesMask(it); // 2026-11-26: with its mask
      return HelmetRules.label(it) + ' (' + r + (face ? ' MASK' : ' HELMET') + '): Armour Level ' + (hc.skull ? hc.skull + ' on the skull' : '') + (hc.skull && hc.face ? ', ' : '') + (hc.face ? hc.face + ' on the face' : '') + '. Never wears down.' +
        (hc.faceCovered ? ' Covers the face: no smoking or drinking.' : '') + (hc.muffle ? ' Muffles every sound you hear.' : '') + ' Takes a head flashlight' + (it.headLight ? ' (has a ' + it.headLight.name + ' on it)' : '') + '.' +
        (face ? ' Drop it on a helmet that leaves the face bare to put it on.' : hk ? (it.mask ? '' : ' Takes a mask: drop one on it.') : ' Covers the face: takes no mask.') +
        ' Alt-click, or drag it onto the HEADGEAR slot, to wear it.';
    }
    if (h.isLight && h.isLight(it)) { // R369: flashlights
      var fs = CONFIG.flashlights.stats[it.item] || {}, fx = fs.nightVision ? 'Night Vision' : [fs.range > 1 ? (fs.range >= 1.5 ? '++' : '+') + ' Range' : '', fs.width > 1 ? (fs.width >= 3 ? '++' : '+') + ' Width' : ''].filter(Boolean).join(', ') || 'base beam';
      var onGun = CONFIG.attachments.items[it.item] && CONFIG.attachments.items[it.item].cat === 'light' ? ' Or drop it on a weapon (MAG slot) to mount it: Y turns it on and off.' : ''; // 2026-11-21
      return it.name + ' (' + r + ' FLASHLIGHT): ' + fx + '. Alt-click, or drag it onto the FLASHLIGHT slot, to equip.' + onGun;
    }
    if (it.kind === 'storage') return it.name + ' (' + r + ' STORAGE): ' + it.inner.cols + ' x ' + it.inner.rows + ' inside' + (InvRules.onlyLabel(it) ? ', ' + InvRules.onlyLabel(it).toLowerCase() : '') + ', ' +
      (it.inner.items.length ? it.inner.items.length + (it.inner.items.length > 1 ? ' items' : ' item') : 'empty') + '. Double-click to open. Drop an item on it to put it inside.' + (it.noWear ? ' Cannot be worn.' : ' Drag it onto the BAG slot to wear it.');
    if (h.isAttach && h.isAttach(it)) { var ad = CONFIG.attachments.items[it.item]; // 2026-11-17: weapon attachments
      return it.name + ' (' + r + ' ATTACHMENT, ' + CONFIG.attachments.slotNames[ad.slot] + ' slot): fits ' + (ad.fits === 'all' ? 'every Ballistic, Shell and Plasma gun' : ad.fits.map(function (w) { return CONFIG.weapons[w].name; }).join(', ')) + '. Drop it on a weapon (its WEAPON slot, or a weapon in your grid) to put it on.'; }
    if (it.kind === 'loot' && it.stack) return it.count + ' ' + it.name + ' (' + r + ' ' + CONFIG.loot.categoryName[it.cat] + ', stack up to ' + it.stack + '). G holds one.';
    if (it.kind === 'loot') return (it.full ? it.name + ', ' + it.full : it.name) + ' (' + r + ' ' + CONFIG.loot.categoryName[it.cat] + '): no use in this prototype yet';
    return r + ' ' + CONFIG.loot.categoryName[it.cat] + (it.weapon ? ' (' + CONFIG.weapons[it.weapon].name + ')' : '') + ': no use in this prototype yet';
  }

  // 2026-11-17: what is on a weapon, for its tooltip: ' with GREEN DOT SIGHT (SIGHT)' or ''
  function attachText(wid, a) {
    if (!a || !window.AttachRules || !AttachRules.hasSlots(CONFIG.attachments, wid)) return '';
    var on = AttachRules.list(CONFIG.attachments, a).filter(function (x) { return x.id; });
    return on.length ? ', with ' + on.map(function (x) { return attName(x.id) + ' (' + CONFIG.attachments.slotNames[x.slot] + ')'; }).join(', ') : '';
  }
  function attCat(id) { var a = CONFIG.attachments.items[id]; return (a && a.cat) || 'attachment'; } // 2026-11-21: the gun flashlights are 'light' items
  function attName(id) { var d = (CONFIG.loot.items[attCat(id)] || []).filter(function (x) { return x.id === id; })[0]; return d ? d.name.toUpperCase() : id; }
  function IM0() { return CONFIG.itemModels; }
  // 2026-11-27 (Laurent): right-click any item on this screen: its Dossier (the HUB shop's INVENTORY tab catches right-clicks first: it sells)
  function dossierClick(e) {
    e.preventDefault(); var el = e.currentTarget;
    if (shopOn() || typeof Dossier === 'undefined' || !el || !el._item) return;
    Dossier.show(el._item, actionOf(el._item, el._from), el._ctx || null);
  }
  // 2026-11-28 (Laurent, R1871): a small Q on the tile of an item an accepted quest still needs (QuestRules.needed: fetch,
  // hand-in and own items, a repair goal's tool). The list is worked out at most every QMARK_MS, not once per tile.
  var qNeed = null, qNeedT = -1e9, QMARK_MS = 250;
  function questNeeds(it) {
    if (!it || it.kind === 'lighter' || typeof QuestRules === 'undefined' || !QuestRules.needed || typeof HubRules === 'undefined' || typeof Save === 'undefined') return false;
    var now = Date.now();
    if (now - qNeedT > QMARK_MS) {
      qNeedT = now; var sv = Save.current(), defs = (CONFIG.hub.quests && CONFIG.hub.quests.list) || [];
      if (typeof ObjectiveRules !== 'undefined' && typeof MapLoader !== 'undefined' && MapLoader.objectivesOf) defs = ObjectiveRules.resolveDefs(defs, MapLoader.objectivesOf);
      try { qNeed = sv ? QuestRules.needed(defs, sv) : null; } catch (e) { qNeed = null; }
    }
    if (!qNeed || !qNeed.length) return false;
    var k; try { k = HubRules.keyOf(it); } catch (e) { return false; }
    return QuestRules.needs(qNeed, k);
  }
  // 2026-11-28 (Laurent: "Add the ability to name storage items"): a Storage item (it.inner) carries the player's own name in it.nick
  // (kept in the save with the item; CONFIG.inventory.nick.max letters). It shows on the tile, on its window's title bar and in its
  // Dossier. NAME on the window's title bar asks for it (Enter keeps it, Esc leaves it as it was, an empty name clears it).
  function nickTitle(it) { return it.nick ? it.nick.toUpperCase() + ' \u00b7 ' + it.name.toUpperCase() : it.name.toUpperCase(); }
  var nickAsk = null;
  function askNick(it, near, at) {
    if (nickAsk) nickAsk(false);
    var N = CONFIG.inventory.nick || { max: 20 }, bx = document.createElement('div'); bx.id = 'invNickBox';
    bx.innerHTML = '<span>NAME</span><input type="text" maxlength="' + N.max + '" spellcheck="false"><button data-k="ok">OK</button>';
    document.body.appendChild(bx);
    var r = near ? near.getBoundingClientRect() : { left: at.clientX, bottom: at.clientY };
    bx.style.left = Math.max(4, Math.min(window.innerWidth - bx.offsetWidth - 4, r.left)) + 'px';
    bx.style.top = Math.max(4, Math.min(window.innerHeight - bx.offsetHeight - 4, r.bottom + 4)) + 'px';
    var inp = bx.querySelector('input'); inp.value = it.nick || ''; inp.focus(); inp.select();
    function done(ok) {
      if (nickAsk !== done) return; nickAsk = null; bx.remove();
      document.removeEventListener('mousedown', outside, true); window.removeEventListener('keydown', keys, true); window.removeEventListener('keyup', keysUp, true);
      if (ok) {
        var v = inp.value.replace(/[\u0000-\u001f<>]/g, '').trim().slice(0, N.max);
        if (v) it.nick = v; else delete it.nick;
        if (h && h.changed) h.changed();
        if (typeof Save !== 'undefined' && Save.live && Save.live() && Save.write) Save.write();
      }
      if (open) render();
    }
    function outside(ev) { if (!bx.contains(ev.target)) done(false); }
    function keys(ev) {
      if (ev.key === 'Enter') { ev.preventDefault(); ev.stopImmediatePropagation(); done(true); }
      else if (ev.key === 'Escape') { ev.preventDefault(); ev.stopImmediatePropagation(); done(false); }
      else if (bx.contains(ev.target)) ev.stopImmediatePropagation(); // typing a name is not a game key
    }
    function keysUp(ev) { if (bx.contains(ev.target)) ev.stopImmediatePropagation(); }
    bx.onmousedown = function (ev) { ev.stopPropagation(); };
    bx.querySelector('[data-k=ok]').onclick = function () { done(true); };
    document.addEventListener('mousedown', outside, true); window.addEventListener('keydown', keys, true); window.addEventListener('keyup', keysUp, true);
    nickAsk = done;
  }
  function itemEl(it, w, hh, c) {
    c = c || cell;
    var el = document.createElement('div');
    el.className = 'item ' + it.kind + ' r-' + it.rarity + (it.kind === 'ammo' ? ' f-' + it.family : '') + (c < 50 ? ' small' : '');
    el.style.width = w * c - 4 + 'px'; el.style.height = hh * c - 4 + 'px';
    el.style.setProperty('--rc', CONFIG.loot.rarityColour[it.rarity]);
    el.innerHTML = label(it);
    var pic = typeof ItemLook !== "undefined" ? ItemLook.picture(it, w, hh) : null; // Round 49 step 2: the model as the picture
    if (pic) { el.classList.add("pic"); el.style.backgroundImage = "url(" + pic + ")"; }
    var cur = CONFIG.hub.currency, bl = cur && it.kind === 'loot' && it.cat === cur.cat && it.item === cur.item && IM0().boltMoney && IM0().boltMoney.looks[(IM0().pick.upgrade || {}).bolts]; // 2026-11-26: the currency's count in its look's colour
    if (bl && bl.count) { el.classList.add('cur'); el.style.setProperty('--cc', bl.count); }
    el.title = ''; // 2026-11-22 (Laurent): no name on hover either; double-click opens the Dossier
    var td = typeof ItemTags !== 'undefined' ? ItemTags.dots(it) : null; if (td) el.appendChild(td); // R1037: the player's tag dots (every grid; loose loot is 3D)
    if (it.nick && it.inner) { var nk = document.createElement('span'); nk.className = 'nick'; nk.textContent = it.nick.toUpperCase(); el.appendChild(nk); } // 2026-11-28 (Laurent): the player's name for it
    if (questNeeds(it)) { var qm = document.createElement('span'); qm.className = 'qMark'; qm.textContent = 'Q'; el.appendChild(qm); } // 2026-11-28 (Laurent, R1871)
    el._item = it;
    return el;
  }

  // 2026-11-28 (Laurent, R1872): the player's Bolts on the inventory screen: the balance (the Bolts in the stash, as the traders
  // count it, HubRules.balance), and the Bolts carried (grid, bag, quick slots) when there are any: BOLTS 42 (+5 CARRIED) [CLAUDE form]
  function renderBolts() {
    var el = $('invBolts'); if (!el) return;
    var H = CONFIG.hub, sv = typeof Save !== 'undefined' ? Save.current() : null;
    if (!H || !H.currency || typeof HubRules === 'undefined' || !sv || !sv.stash) { el.textContent = ''; return; }
    var n = 0;
    function walk(items, d) { (items || []).forEach(function (o) { if (!o) return; if (HubRules.isBolts(H, o)) n += o.count || 1; else if (d < 3 && o.inner && o.inner.items) walk(o.inner.items, d + 1); }); }
    walk(inv.items, 0); if (inv.worn && inv.worn.inner) walk(inv.worn.inner.items, 1); walk(inv.quick, 0);
    var bal = HubRules.balance(H, sv);
    if (sv.stash === inv || (inv.items === sv.stash.items)) n = 0; // the stash itself open as the grid: its Bolts are the balance
    el.textContent = (H.currency.label || 'BOLTS') + ' ' + bal + (n > 0 ? ' (+' + n + ' CARRIED)' : '');
  }
  function render() {
    if (!open) return;
    var g = $('invGrid');
    Array.prototype.slice.call(g.querySelectorAll('.item')).forEach(function (e) { e.remove(); });
    inv.items.forEach(function (it) {
      var s = InvRules.size(it), el = itemEl(it, s.w, s.h);
      el.style.left = it.x * cell + 2 + 'px'; el.style.top = it.y * cell + 2 + 'px';
      if ((drag && drag.item === it) || (carry && carry.item === it)) el.classList.add('dragging');
      el.onmousedown = function (e) { startDrag(e, it, 'inv'); };
      el.onmouseenter = function () { hover = { item: it, from: "inv" }; }; el.onmouseleave = function () { if (hover && hover.item === it) hover = null; };
      el.oncontextmenu = dossierClick; // 2026-11-27 (Laurent): right-click, its Dossier
      el._from = 'inv';
      if (cases.indexOf(it) >= 0) el.classList.add('opened');
      g.appendChild(el);
    });
    renderCase();
    renderWorn();
    renderKc();
    renderStash();
    $('invUsed').textContent = InvRules.usedCells(inv) + ' / ' + inv.cols * inv.rows + ' cells';
    renderBolts();
    renderSlots();
    renderBox();
    if (typeof Dossier !== 'undefined' && Dossier.refresh) Dossier.refresh(); // 2026-11-22: its parts follow what changed
    if (shopOn() && InvUI.afterRender) InvUI.afterRender(); // 2026-11-28: the HUB shop marks its picks again and keeps the save's loadout in step
  }

  // ---- 2026-11-22 (Laurent): what the Dossier needs from this screen, and batteries dropped on lights ----
  function dossierHooks() {
    return {
      tile: function (it, w, hh, px) { return itemEl(it, w, hh, px); },
      hand: function (i) { // a weapon in hand as an item, with its attachments and what is loaded
        var w = h.hands()[i]; if (!w) return null;
        var it = LootRules.weaponItem(CONFIG.loot, w.id, w.mag), si = typeof Weapons !== 'undefined' && Weapons.slotsInfo ? Weapons.slotsInfo()[i] : null;
        if (si) { it.attach = si.attach; it.rounds = si.rounds; it.favour = si.favour; } else if (w.attach) it.attach = w.attach;
        return it;
      },
      charge: function (at) { return h.lightCharge ? h.lightCharge(at) : null; },
      isGear: function (it) { return !!it && it === h.gear(); },
      headLight: function (it) { // the light on a helmet or mask: worn, the FLASHLIGHT slot's when it is mounted on this piece
        if (it === h.helmet()) { var hi = h.headInfo ? h.headInfo() : null, g = h.gear(); return hi && hi.mount && g ? { light: g, at: { gear: true } } : { light: null, at: null }; } // 2026-11-26: one HEADGEAR slot
        return { light: it.headLight || null, at: it.headLight ? { item: it.headLight } : null };
      },
      maskOff: function (it) { if (!open || shopOn() || !h.maskOff(it)) return; h.changed(); render(); }, // 2026-11-26: the mask off a helmet, from its Dossier
      dragBattery: function (e, at, bat) { if (!open || shopOn()) return; startDrag(e, bat, 'dsBat', at); },
      // 2026-12-01 (Laurent: "a flashlight worn on a helmet or mask should be moveable from the dossier"): its HEAD LIGHT tile drags
      // like the FLASHLIGHT slot when the piece is worn; on a piece in a grid, the light comes off that piece (from 'dsHead')
      dragHeadLight: function (e, piece, light, at) {
        if (!open || shopOn() || drag || carry || e.button !== 0) return;
        if (at && at.gear) { if (light === h.gear()) startDragRun(e, light, 'gear'); return; }
        if (!piece || piece.headLight !== light) return;
        dsHeadOf = piece; startDragRun(e, light, 'dsHead');
      }
    };
  }
  // Can attachment it go in the Dossier slot a ({ att, target, weapon })? Its own slot, and it fits that weapon
  function dsAttOk(it, a) { var A = CONFIG.attachments, dd = it && A.items[it.item]; return !!(a && h.isAttach(it) && dd && dd.slot === a.att && AttachRules.fits(A, CONFIG.weaponModels.views, a.weapon, it.item)); }
  function isBat(it) { return !!(h.isBattery && h.isBattery(it)); }
  function sameAt(a, b) { return !!a && !!b && (a.part || '') === (b.part || '') && ((a.gear && b.gear) || (a.slot !== undefined && a.slot === b.slot) || (!!a.weapon && a.weapon === b.weapon) || (!!a.item && a.item === b.item)); } // part 'sight': the Apex Sight's battery (2026-11-28)
  // The light a battery dropped here goes into: the Dossier's battery slot, the FLASHLIGHT slot (or a worn helmet or mask that has
  // the light), a light on a gun in hand, or a light, a helmet with a light or a gun with a light in a grid. null: none here
  function lightAt(e, d) {
    var at = typeof Dossier !== 'undefined' && Dossier.batteryAt ? Dossier.batteryAt(e) : null;
    if (at) return at;
    if (h.gear() && (overGear(e) || (overHead(e) === 'helmet' && (h.headInfo() || {}).mount))) return { gear: true }; // 2026-11-26: HEADGEAR
    var oa = overAtt(e);
    if (oa) return oa.att === 'tactical' && h.lightCharge({ slot: oa.w }) != null ? { slot: oa.w } : oa.att === 'sight' && h.lightCharge({ slot: oa.w, part: 'sight' }) != null ? { slot: oa.w, part: 'sight' } : null; // the Tactical item on a gun in hand (2026-11-22: lasers too); the Apex Sight (2026-11-28)
    var t = null, sp = gridSpot(e, d), cp = caseSpot(e, d), wp = wornSpot(e, d), sp2 = st ? stashSpot(e, d) : { inside: false };
    if (sp2.inside) t = InvRules.itemAt(st, sp2.cx, sp2.cy);
    else if (sp.inside) t = InvRules.itemAt(inv, sp.cx, sp.cy);
    else if (cp.inside) t = InvRules.itemAt(cs.inner, cp.cx, cp.cy);
    else if (wp.inside) t = InvRules.itemAt(wg(), wp.cx, wp.cy);
    if (!t || t === d.item) return null;
    if (h.isLight(t) || (h.isAttach(t) && AttachRules.powered(CONFIG.attachments, t.item))) return { item: t };
    if (t.cat === 'helmet' && t.headLight) return { item: t.headLight };
    if (t.kind === 'weapon' && h.lightCharge({ weapon: t }) != null) return { weapon: t };
    if (t.kind === 'weapon' && h.lightCharge({ weapon: t, part: 'sight' }) != null) return { weapon: t, part: 'sight' }; // 2026-11-28: no Tactical light, an Apex Sight
    return null;
  }
  // A drag that is about batteries: the one out of a light (from 'dsBat', d.slot: its light) or one dropped on a light. true: handled
  function batteryDrop(e, d) {
    var it = d.item;
    if (d.from === 'dsBat') {
      if (!d.moved) return true;
      var to = lightAt(e, d), src = d.slot;
      if (to && sameAt(to, src)) return true;
      if (to) { var b = h.batteryOut(src); if (b && !h.batteryInto(to, b, 'inv')) h.batteryInto(src, b, 'inv'); return true; }
      var sp = gridSpot(e, d), cp = caseSpot(e, d), wp = wornSpot(e, d), sp2 = st ? stashSpot(e, d) : { inside: false };
      var g = sp2.inside ? [st, sp2] : sp.inside ? [inv, sp] : cp.inside ? [cs.inner, cp] : wp.inside ? [wg(), wp] : null;
      if (g) { if (!InvRules.canPlace(g[0], it, g[1].x, g[1].y, d.rot)) deny(); else h.batteryOut(src, { grid: g[0], x: g[1].x, y: g[1].y, rot: d.rot }); }
      else if (floorOk(e)) h.batteryOut(src, 'floor');
      return true;
    }
    if (!d.moved || !isBat(it)) return false;
    var at = lightAt(e, d); if (!at) return false;
    if (d.from === 'inv' || d.from === 'worn') h.batteryInto(at, it, 'inv');
    else if (['box', 'case', 'stash', 'quick'].indexOf(d.from) >= 0) { var x0 = it.x, y0 = it.y, r0 = it.rot; if (d.from === 'quick') quickFrom = d.slot; if (takeOut(d.from, it) && !h.batteryInto(at, it, 'box')) putBack(d.from, it, x0, y0, r0); }
    else deny();
    return true;
  }

  // The container panel: its name, state and loot list
  function renderBox() {
    var bp = $('invBox');
    bp.classList.toggle('hidden', !box);
    if (!box) return;
    // 2026-11-18 (Laurent): bigger (CONFIG.inventory.boxPanelPx), or the size you gave it with a lower corner
    var sz = panelPos.invBox || {}, W = window.innerWidth, H = window.innerHeight;
    bp.style.width = Math.round(Math.min(sz.w || CONFIG.inventory.boxPanelPx || 360, W - 2 * PM)) + 'px';
    bp.style.height = sz.h ? Math.round(Math.min(sz.h, H - 2 * PM)) + 'px' : '';
    placePanel(bp, 'R');
    $('invBoxName').textContent = Loot.info(box).name + (box.def.sector === 'storage' ? ' (STORAGE)' : '');
    var list = $('invBoxItems');
    list.style.minHeight = sz.h ? '0' : ''; list.style.height = '';
    // 2026-11-17 (Laurent): nothing ever runs off the bottom (a dead Pirate can carry 25+ items). Until 2026-11-20 the cells shrank to fit;
    // 2026-11-20 (Laurent): "all grid blocks the same size, always": the cells never shrink now; the list scrolls instead
    var ft = $('invBoxFoot') ? $('invBoxFoot').offsetHeight + 6 : 0; // 2026-12-01: TAKE ALL under the list
    var room = (sz.h ? bp.offsetHeight - list.offsetTop - 16 : H - bp.getBoundingClientRect().top - list.offsetTop - 24) - ft; // on screen (the HUB moves #inv down)
    fillBox(list, cell);
    list.style.maxHeight = Math.max(cell + 8, room) + 'px'; list.style.overflowY = 'auto';
    if (sz.h) list.style.height = Math.max(40, room) + 'px';
    var left = box.items.length - box.revealed;
    $('invBoxTakeAll').disabled = !box.revealed || shopOn();
    $('invBoxState').textContent = Loot.searched(box) ? (box.items.length ? 'Searched: ' + box.items.length + (box.items.length > 1 ? ' items' : ' item') : 'Searched: empty')
      : 'Searching... ' + box.revealed + ' / ' + box.items.length + ' found';
    $('invBoxState').style.setProperty('--sp', (box.items.length ? 100 * box.revealed / box.items.length : 100).toFixed(1) + '%'); // UI revamp U3: the search ring
  }

  // The container's revealed items, then the ones still hidden, at bc px a cell (render() picks bc so the list fits)
  function fillBox(list, bc) {
    list.innerHTML = '';
    for (var i = 0; i < box.revealed; i++) (function (it) {
      var el = itemEl(it, it.w, it.h, bc);
      if (carry && carry.item === it) el.classList.add('dragging');
      el.onmouseenter = function () { hover = { item: it, from: "box" }; }; el.onmouseleave = function () { if (hover && hover.item === it) hover = null; };
      el.onmousedown = function (e) { startDrag(e, it, 'box'); };
      el.oncontextmenu = dossierClick; el._from = 'box'; // 2026-11-27 (Laurent): right-click, its Dossier
      list.appendChild(el);
    })(box.items[i]);
    // 2026-11-11 [Laurent]: the items not revealed yet show as grey, slightly transparent shapes at their real size,
    // so you see how many are left and how big; the next one to be revealed carries the search bar
    for (var j = box.revealed; j < box.items.length; j++) {
      var g2 = document.createElement('div'), hid = box.items[j];
      g2.className = 'item ghost';
      g2.style.width = hid.w * bc - 4 + 'px'; g2.style.height = hid.h * bc - 4 + 'px';
      g2.innerHTML = '<b>?</b>' + (j === box.revealed ? '<small>SEARCHING</small><i id="invSearchFill"></i>' : '');
      list.appendChild(g2);
    }
  }

  // ---- 2026-11-16 (Laurent, R403 to R405): the case panel, the open Storage item's own grid ----
  function caseEls(n) {
    var p = $(cid(n));
    if (!p) {
      p = document.createElement('div'); p.className = 'invPanel hidden invCaseP'; p.id = cid(n); p._slot = n;
      p.innerHTML = '<div class="invHead"><span id="' + cid(n, 'Name') + '" class="invCaseN"></span> <span id="' + cid(n, 'Used') + '"></span></div><a id="' + cid(n, 'Close') + '" class="invX" title="Close">&#x2715;</a><div id="' + cid(n, 'Wrap') + '" class="gridWrap"><div id="' + cid(n, 'Grid') + '" class="invCaseG"><div id="' + cid(n, 'Hl') + '" class="invCaseHlC"></div></div></div><div class="invCaseFoot"><a id="' + cid(n, 'Nick') + '" class="invCaseX" title="Give this storage item a name of your own">NAME</a></div>'; // 2026-12-01 (Laurent): NAME bottom left, under the grid
      $('invSideL').appendChild(p); // 2026-11-16: left of the centred inventory
      $(cid(n, 'Close')).addEventListener('mousedown', function (e) { e.stopPropagation(); }); // 2026-12-01: the X top right (was a CLOSE link in the title bar)
      $(cid(n, 'Close')).onclick = function () { if (!drag && !carry) closeCase(caseAt[n]); };
      p.querySelector('.invCaseFoot').addEventListener('mousedown', function (e) { e.stopPropagation(); }); // not a click on the screen behind
      $(cid(n, 'Nick')).onclick = function (e) { if (caseAt[n]) askNick(caseAt[n], $(cid(n, 'Name')), e); }; // 2026-11-28 (Laurent): name storage items
    }
    return p;
  }
  // Opens Storage item it in a panel of its own (already open: its panel comes on top)
  function openCase(it) {
    if (!it || !it.inner) return false;
    var i = cases.indexOf(it);
    if (i >= 0) cases.splice(i, 1);
    else {
      var max = Math.max(1, (CONFIG.inventory.maxCases || 1));
      while (cases.length >= max) closeCase(cases[0], true);
      var n = caseAt.indexOf(null); if (n < 0) n = caseAt.length;
      caseAt[n] = it;
      if (window.Sfx && Sfx.pickup) Sfx.pickup();
    }
    cases.push(it); cs = it;
    render(); return true;
  }
  function closeCase(c, quiet) {
    var i = cases.indexOf(c); if (i < 0) return;
    cases.splice(i, 1); caseAt[caseAt.indexOf(c)] = null;
    if (cs === c) cs = cases[cases.length - 1] || null;
    if (!quiet) render();
  }
  function caseOk(c) { return !!c && c !== inv.worn && (InvRules.contains(inv, c) || !!(st && InvRules.contains(st, c))); }
  function renderCase() {
    // worn now (its grid is under yours), or it left your grid (dropped, put in a container, used up): its panel closes
    cases.slice().forEach(function (c) { if (!caseOk(c)) closeCase(c, true); });
    Array.prototype.forEach.call(document.querySelectorAll('#inv .invCaseP'), function (p) { if (!caseAt[p._slot]) p.classList.add('hidden'); });
    if (!caseAt.length) caseEls(0); // the first panel is always in the page (pad, tests)
    cases.forEach(function (c) { renderOneCase(c, caseAt.indexOf(c)); });
    panelZ();
  }
  function renderOneCase(c, n) {
    var p = caseEls(n); p._case = c;
    p.classList.remove('hidden');
    var g = $(cid(n, 'Grid')), C = c.inner;
    // 2026-11-18 (Laurent): the case floats (placePanel), so it no longer shrinks to the space left of the inventory; only the window limits it.
    // Resized with a lower corner: the cells grow or shrink so the grid fills the size you gave it (CONFIG.inventory.caseCellMin to caseCellMax)
    var room = Math.max(120, Math.min(window.innerWidth - 2 * PM - 30, window.innerHeight - 110)), sz = panelPos[p.id];
    // 2026-11-20 (Laurent): the cells stay at full size; a big case (or a panel made smaller with its corner) scrolls instead
    ccell = cell;
    var cw = $(cid(n, 'Wrap')), mw = Math.max(cell * 2, Math.min(CONFIG.inventory.casePanelPx || 440, room)), mh = Math.max(cell * 2, room);
    if (sz && sz.w) { mw = Math.max(cell, Math.min(sz.w, window.innerWidth - 2 * PM) - 31); mh = Math.max(cell, Math.min(sz.h, window.innerHeight - 2 * PM) - (cw.offsetTop || 46) - 16 - ((p.querySelector('.invCaseFoot') || {}).offsetHeight || 0)); } // 2026-12-01: room for NAME under the grid
    cw.style.maxWidth = mw + 'px'; cw.style.maxHeight = mh + 'px';
    g.style.width = C.cols * ccell + 'px'; g.style.height = C.rows * ccell + 'px'; g.style.backgroundSize = ccell + 'px ' + ccell + 'px';
    Array.prototype.slice.call(g.querySelectorAll('.item')).forEach(function (e) { e.remove(); });
    C.items.forEach(function (it) {
      var sz = InvRules.size(it), el = itemEl(it, sz.w, sz.h, ccell);
      el.style.left = it.x * ccell + 2 + 'px'; el.style.top = it.y * ccell + 2 + 'px';
      if ((drag && drag.item === it) || (carry && carry.item === it)) el.classList.add('dragging');
      if (cases.indexOf(it) >= 0) el.classList.add('opened'); // 2026-11-28: a case open in its own panel
      el.onmousedown = function (e) { cs = c; if (e.button === 0) panelFront(p); startDrag(e, it, 'case'); };
      el.onmouseenter = function () { hover = { item: it, from: 'case' }; }; el.onmouseleave = function () { if (hover && hover.item === it) hover = null; };
      el.oncontextmenu = dossierClick; // 2026-11-27 (Laurent): right-click, its Dossier
      el._from = 'case'; el._case = c;
      g.appendChild(el);
    });
    $(cid(n, 'Name')).textContent = nickTitle(c) + (InvRules.onlyLabel(c) ? ' (' + InvRules.onlyLabel(c) + ')' : '');
    $(cid(n, 'Used')).textContent = InvRules.usedCells(C) + ' / ' + C.cols * C.rows + ' cells';
    placePanel(p, 'L');
  }
  // 2026-11-28: the floating panels' stacking (z 2 and up, the last grabbed on top); zOrder holds their ids, bottom to top
  var zOrder = [];
  function panelFront(p) { var i = zOrder.indexOf(p.id); if (i >= 0) zOrder.splice(i, 1); zOrder.push(p.id); panelZ(); }
  function panelZ() {
    var ids = ['invBox'].concat(cases.map(function (c) { return cid(caseAt.indexOf(c)); }));
    zOrder = zOrder.filter(function (id) { return ids.indexOf(id) >= 0; });
    ids.forEach(function (id) { if (zOrder.indexOf(id) < 0) zOrder.push(id); }); // a newly opened one on top
    zOrder.forEach(function (id, i) { var q = $(id); if (q) q.style.zIndex = 2 + i; });
  }

  // ---- 2026-11-18 (Laurent): the container panel and the case panel float. Drag one by its title bar anywhere on the screen;
  // it stays where you leave it (this browser remembers it between runs). Double-click the title bar: back to its first place,
  // beside the inventory (container on the right, case on the left). ----
  var PM = 8, panelPos = {}, panelDrag = null;
  try { panelPos = JSON.parse(localStorage.getItem('dto.invPanels') || '{}') || {}; } catch (e) { panelPos = {}; }
  function savePanels() { try { localStorage.setItem('dto.invPanels', JSON.stringify(panelPos)); } catch (e) {} }
  function placePanel(p, side) {
    if (!p.classList.contains('float')) {
      p.classList.add('float');
      $('inv').insertBefore(p, $('invDiscard')); // straight under #inv: on top of the inventory panel, and z-index works between the two floating panels
      var hd = p.querySelector('.invHead');
      hd.title = 'Drag to move. Double-click: back beside the inventory.';
      hd.addEventListener('mousedown', function (e) {
        if (e.button !== 0 || e.target.classList.contains('invCaseX')) return;
        panelDrag = { p: p, dx: e.clientX - p.offsetLeft, dy: e.clientY - p.offsetTop }; // #inv covers the screen from 0, 0
        panelFront(p); if (p._case) cs = p._case; // the one you grab comes on top (below the drag ghost and pad cursor)
        document.body.classList.add('panelDrag');
        e.preventDefault(); e.stopPropagation();
      });
      hd.addEventListener('dblclick', function (e) { if (e.target.classList.contains('invCaseX')) return; delete panelPos[p.id]; savePanels(); render(); });
      // 2026-11-18 (Laurent): a small triangle in each lower corner; drag one to resize (the other side and the top stay put)
      ['L', 'R'].forEach(function (c) {
        var k = document.createElement('i'); k.className = 'rsz rsz' + c; k.title = 'Drag to resize. Double-click the title bar: back to the first size and place.';
        k.addEventListener('mousedown', function (e) {
          if (e.button !== 0) return;
          panelDrag = { p: p, corner: c, x0: e.clientX, y0: e.clientY, l0: p.offsetLeft, t0: p.offsetTop, w0: p.offsetWidth, h0: p.offsetHeight };
          panelFront(p); if (p._case) cs = p._case;
          document.body.classList.add('panelDrag', c === 'L' ? 'rszL' : 'rszR');
          e.preventDefault(); e.stopPropagation();
        });
        p.appendChild(k);
      });
    }
    // offset* sizes, not getBoundingClientRect: inventory B unfolds the panels with a scale animation
    var w = p.offsetWidth, W = window.innerWidth, H = window.innerHeight, at = panelPos[p.id], m = $('invMain');
    if (!at) {
      var gap = 20, x = side === 'R' ? m.offsetLeft + m.offsetWidth + gap : m.offsetLeft - gap - w;
      var k = p._slot || 0; // 2026-11-28: each further case panel a step right and down, so none hides another
      at = { x: x + k * 32, y: m.offsetTop + k * 32 };
    }
    p.style.left = Math.round(Math.max(PM, Math.min(W - w - PM, at.x))) + 'px';
    p.style.top = Math.round(Math.max(PM, Math.min(H - p.offsetHeight - PM, at.y))) + 'px'; // the whole panel stays on screen (the title bar first)
  }
  function movePanel(e) {
    if (!panelDrag) return false;
    var d = panelDrag, p = d.p, at = panelPos[p.id] = panelPos[p.id] || {};
    if (!d.corner) { at.x = e.clientX - d.dx; at.y = e.clientY - d.dy; placePanel(p); return true; } // keeps a size you gave it
    var W = window.innerWidth, H = window.innerHeight, dx = e.clientX - d.x0, right = d.l0 + d.w0;
    var minW = p.id === 'invBox' ? 260 : 160, minH = p.id === 'invBox' ? 150 : 140;
    var w = d.corner === 'R' ? Math.min(W - PM - d.l0, d.w0 + dx) : Math.min(right - PM, d.w0 - dx);
    at.w = Math.max(minW, w); at.h = Math.max(minH, Math.min(H - PM - d.t0, d.h0 + e.clientY - d.y0)); at.y = d.t0;
    at.x = d.corner === 'R' ? d.l0 : right - at.w;
    if (p.id === 'invBox') renderBox(); else renderCase();
    if (d.corner === 'L') { at.x = right - p.offsetWidth; placePanel(p); } // a case snaps to whole cells: keep its right edge where it was
    return true;
  }
  function endPanel() {
    if (!panelDrag) return false;
    var wasBox = panelDrag.p.id === 'invBox';
    panelDrag = null; document.body.classList.remove('panelDrag', 'rszL', 'rszR'); savePanels();
    if (wasBox) renderBox(); // the loot list refits to the room under its new top
    return true;
  }
  // 2026-11-28: the case panel on top under the pointer (several can be open); it becomes cs, the case the drop goes into
  function caseSpot(e, d) {
    d = d || drag;
    var tp = topAt(e), c = tp && tp._case && cases.indexOf(tp._case) >= 0 ? tp._case : null;
    if (!c) return { inside: false };
    cs = c; var n = caseAt.indexOf(c);
    var r = $(cid(n, 'Grid')).getBoundingClientRect(), s = InvRules.size(d.item, d.rot);
    var w = $(cid(n, 'Wrap')).getBoundingClientRect(); // only the part of the grid scrolled into view
    var inside = e.clientX >= Math.max(r.left, w.left) && e.clientX < Math.min(r.right, w.right) && e.clientY >= Math.max(r.top, w.top) && e.clientY < Math.min(r.bottom, w.bottom);
    return { inside: inside, x: Math.round((e.clientX - r.left) / ccell - s.w / 2), y: Math.round((e.clientY - r.top) / ccell - s.h / 2),
      cx: Math.floor((e.clientX - r.left) / ccell), cy: Math.floor((e.clientY - r.top) / ccell) };
  }
  // ---- R419 to R421: the worn grid, under yours (made here, so an old cached index.html still works) ----
  function wornEls() {
    var p = $('invWorn');
    if (!p) {
      var mid = document.createElement('div'); mid.id = 'invMid';
      var gr = $('invGrid'); gr.parentNode.insertBefore(mid, gr); mid.appendChild(gr);
      p = document.createElement('div'); p.id = 'invWorn'; p.className = 'hidden';
      p.innerHTML = '<div class="invSub"><span id="invWornName"></span> <span id="invWornUsed"></span><a id="invWornNick" class="invCaseX" title="Give this bag a name of your own">NAME</a></div><div id="invWornWrap" class="gridWrap"><div id="invWornGrid"><div id="invWornHl"></div></div></div>';
      mid.appendChild(p);
    }
    return p;
  }
  function renderWorn() {
    var p = wornEls(), W = wg();
    p.classList.toggle('hidden', !W);
    if (!W) return;
    var g = $('invWornGrid');
    wcell = cell; // 2026-11-20 (Laurent): full-size cells always; a big bag scrolls (CONFIG.inventory.wornPanelPx / wornPanelTall)
    var ww = $('invWornWrap'); ww.style.maxWidth = (CONFIG.inventory.wornPanelPx || 440) + 'px'; ww.style.maxHeight = (CONFIG.inventory.wornPanelTall || 250) + 'px';
    g.style.width = W.cols * wcell + 'px'; g.style.height = W.rows * wcell + 'px'; g.style.backgroundSize = wcell + 'px ' + wcell + 'px';
    Array.prototype.slice.call(g.querySelectorAll('.item')).forEach(function (e) { e.remove(); });
    W.items.forEach(function (it) {
      var sz = InvRules.size(it), el = itemEl(it, sz.w, sz.h, wcell);
      el.style.left = it.x * wcell + 2 + 'px'; el.style.top = it.y * wcell + 2 + 'px';
      if ((drag && drag.item === it) || (carry && carry.item === it)) el.classList.add('dragging');
      if (cases.indexOf(it) >= 0) el.classList.add('opened');
      el.onmousedown = function (e) { startDrag(e, it, 'worn'); };
      el.onmouseenter = function () { hover = { item: it, from: 'worn' }; }; el.onmouseleave = function () { if (hover && hover.item === it) hover = null; };
      el.oncontextmenu = dossierClick; // 2026-11-27 (Laurent): right-click, its Dossier
      el._from = 'worn';
      g.appendChild(el);
    });
    $('invWornNick').onclick = function (e) { if (inv.worn) askNick(inv.worn, $('invWornName'), e); };
    $('invWornName').textContent = nickTitle(inv.worn) + ' (WORN)' + (InvRules.onlyLabel(inv.worn) ? ' · ' + InvRules.onlyLabel(inv.worn) : '');
    $('invWornUsed').textContent = InvRules.usedCells(W) + ' / ' + W.cols * W.rows + ' cells';
  }
  function wornSpot(e, d) {
    d = d || drag;
    var W = wg();
    if (!W) return { inside: false };
    var r = $('invWornGrid').getBoundingClientRect(), s = InvRules.size(d.item, d.rot);
    var w = $('invWornWrap').getBoundingClientRect(); // only the part scrolled into view
    var inside = !topAt(e) && e.clientX >= Math.max(r.left, w.left) && e.clientX < Math.min(r.right, w.right) && e.clientY >= Math.max(r.top, w.top) && e.clientY < Math.min(r.bottom, w.bottom);
    return { inside: inside, x: Math.round((e.clientX - r.left) / wcell - s.w / 2), y: Math.round((e.clientY - r.top) / wcell - s.h / 2),
      cx: Math.floor((e.clientX - r.left) / wcell), cy: Math.floor((e.clientY - r.top) / wcell) };
  }
  // ---- 2026-11-28: the worn Keycard Wallet's grid, under the worn bag's (made here like the worn grid) ----
  function kcEls() {
    var p = $('invKc');
    if (!p) {
      wornEls();
      p = document.createElement('div'); p.id = 'invKc'; p.className = 'hidden';
      p.innerHTML = '<div class="invSub"><span id="invKcName"></span> <span id="invKcUsed"></span></div><div id="invKcWrap" class="gridWrap"><div id="invKcGrid"><div id="invKcHl"></div></div></div>';
      $('invMid').appendChild(p);
    }
    return p;
  }
  function renderKc() {
    var p = kcEls(), K = kg();
    p.classList.toggle('hidden', !K);
    if (!K) return;
    var g = $('invKcGrid');
    g.style.width = K.cols * cell + 'px'; g.style.height = K.rows * cell + 'px'; g.style.backgroundSize = cell + 'px ' + cell + 'px';
    Array.prototype.slice.call(g.querySelectorAll('.item')).forEach(function (e) { e.remove(); });
    K.items.forEach(function (it) {
      var sz = InvRules.size(it), el = itemEl(it, sz.w, sz.h, cell);
      el.style.left = it.x * cell + 2 + 'px'; el.style.top = it.y * cell + 2 + 'px';
      if ((drag && drag.item === it) || (carry && carry.item === it)) el.classList.add('dragging');
      el.onmousedown = function (e) { startDrag(e, it, 'kc'); };
      el.onmouseenter = function () { hover = { item: it, from: 'kc' }; }; el.onmouseleave = function () { if (hover && hover.item === it) hover = null; };
      el.oncontextmenu = dossierClick;
      el._from = 'kc';
      g.appendChild(el);
    });
    $('invKcName').textContent = inv.wallet.name.toUpperCase() + ' (WORN) · KEYCARDS ONLY';
    $('invKcUsed').textContent = K.items.length + ' / ' + K.cols * K.rows + ' keycards';
  }
  function kcSpot(e, d) {
    d = d || drag;
    var K = kg(); if (!K) return { inside: false };
    var r = $('invKcGrid').getBoundingClientRect(), s = InvRules.size(d.item, d.rot);
    var inside = !topAt(e) && e.clientX >= r.left && e.clientX < r.right && e.clientY >= r.top && e.clientY < r.bottom;
    return { inside: inside, x: Math.round((e.clientX - r.left) / cell - s.w / 2), y: Math.round((e.clientY - r.top) / cell - s.h / 2),
      cx: Math.floor((e.clientX - r.left) / cell), cy: Math.floor((e.clientY - r.top) / cell) };
  }
  // ---- HUB H3: the stash panel (made here, so index.html needs nothing) ----
  function stashEls() {
    var p = $('invStash');
    if (!p) {
      p = document.createElement('div'); p.id = 'invStash'; p.className = 'invPanel hidden';
      p.innerHTML = '<div class="invHead">STASH <span id="invStashUsed"></span><button type="button" id="invStashSort" title="Sort the stash: by tab, then the biggest first, then by name">SORT</button></div><div id="invStashBody"><div id="invStashTabs"></div><div id="invStashWrap"><div id="invStashGrid"><div id="invStashHl"></div></div></div></div>' +
        '<div class="invStashTip">Drag items between the stash and your loadout. Ctrl-click moves an item across. Alt-click equips it. Ctrl-drag splits a stack. Double-click opens a case. Right-click an item for its details.</div>';
      $('invSideL').insertBefore(p, $('invSideL').firstChild);
      $('invStashSort').addEventListener('mousedown', function (e) { e.stopPropagation(); }); // not a panel drag
      $('invStashSort').addEventListener('click', sortStash);
      $('invStashTabs').innerHTML = STABS.map(function (t) { return '<button type="button" data-scat="' + t[0] + '" title="' + t[1] + '">' + ICON[t[0]] + '</button>'; }).join('');
      $('invStashTabs').addEventListener('click', function (e) { var b = e.target.closest('button[data-scat]'); if (!b) return; if (scat !== b.getAttribute('data-scat') && window.Sfx && Sfx.tabSwitch) Sfx.tabSwitch(); scat = b.getAttribute('data-scat'); renderStash(); }); // 2026-11-25: the tab sound
    }
    return p;
  }
  // 2026-11-21 (Laurent): category tabs down the stash's left side, Tarkov-style; the picked tab dims every other item (Laurent: dim,
  // not hide) and they can't be dragged. Which tab an item belongs to: stashCat. Icons are line drawings [CLAUDE].
  var scat = 'all';
  var STABS = [['all', 'ALL'], ['weapon', 'WEAPONS'], ['ammo', 'AMMO'], ['attachment', 'ATTACHMENTS'], ['gear', 'GEAR (armour, bags, lights, cases)'],
    ['med', 'MEDICAL'], ['key', 'KEYS'], ['valuable', 'VALUABLES'], ['upgrade', 'HARDWARE'], ['bolts', 'BOLTS']]; // BOLTS: 2026-11-26 (Laurent), the currency on its own tab, out of Hardware
  function svg(d) { return '<svg viewBox="0 0 20 20" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round">' + d + '</svg>'; }
  var ICON = {
    all: svg('<rect x="3" y="3" width="6" height="6"/><rect x="11" y="3" width="6" height="6"/><rect x="3" y="11" width="6" height="6"/><rect x="11" y="11" width="6" height="6"/>'),
    weapon: svg('<path d="M2 6h15v4H9l-1 2H6l-.5 5H3l1-7H2z"/><path d="M9 10l1 2"/>'),
    ammo: svg('<path d="M4 17V9l1.5-4L7 9v8z"/><path d="M8.5 17V9L10 5l1.5 4v8z"/><path d="M13 17V9l1.5-4L16 9v8z"/>'),
    attachment: svg('<circle cx="10" cy="10" r="6"/><path d="M10 2v5M10 13v5M2 10h5M13 10h5"/>'),
    gear: svg('<path d="M6 3l4 2 4-2 3 3-1 4v7H4v-7L3 6z"/><path d="M10 5v12"/>'),
    med: svg('<path d="M8 3h4v5h5v4h-5v5H8v-5H3V8h5z"/>'),
    key: svg('<circle cx="6" cy="10" r="3.5"/><path d="M9.5 10H18M15 10v3M17.5 10v2"/>'),
    valuable: svg('<path d="M3 8l3-4h8l3 4-7 9z"/><path d="M3 8h14M8 4l-1 4 3 9 3-9-1-4"/>'),
    upgrade: svg('<circle cx="10" cy="10" r="2.5"/><path d="M10 2v3M10 15v3M2 10h3M15 10h3M4.3 4.3l2.1 2.1M13.6 13.6l2.1 2.1M4.3 15.7l2.1-2.1M13.6 6.4l2.1-2.1"/>'),
    bolts: svg('<path d="M10 2.5l6.5 3.75v7.5L10 17.5l-6.5-3.75v-7.5z"/><circle cx="10" cy="10" r="3"/>') // a hex nut [CLAUDE]
  };
  function stashCat(it) {
    if (it.kind === 'weapon') return 'weapon';
    if (it.kind === 'ammo') return 'ammo';
    if (it.kind === 'med' || it.cat === 'med') return 'med';
    if (it.kind === 'key' || it.cat === 'key') return 'key';
    if (it.cat === 'attachment' || (h && h.isAttach && h.isAttach(it))) return 'attachment';
    if (it.kind === 'storage' || ['armour', 'helmet', 'bag', 'light', 'gadget', 'storage'].indexOf(it.cat) >= 0) return 'gear';
    var cur = CONFIG.hub && CONFIG.hub.currency;
    if (cur && it.kind === 'loot' && it.cat === cur.cat && it.item === cur.item) return 'bolts'; // 2026-11-26 (Laurent): Bolts have their own tab
    if (it.cat === 'upgrade') return 'upgrade';
    return 'valuable'; // valuables and anything else
  }
  // 2026-11-27 (Laurent: "add a button to sort stash"): the stash packed again from the top-left, in the order of its tabs (ALL's
  // order: weapons, ammo, attachments, gear, meds, keys, valuables, hardware, Bolts), then the biggest first, then by name, then the
  // fuller stack first [CLAUDE]. A case or bag keeps what is inside it.
  function sortKey(it) {
    var ci = STABS.map(function (t) { return t[0]; }).indexOf(stashCat(it)), nm = String(it.kind === 'weapon' && CONFIG.weapons[it.weapon] ? CONFIG.weapons[it.weapon].name : it.name || it.family || it.kind).toUpperCase();
    return [ci, -(it.w * it.h), nm, String(it.variant || ''), -(it.count || 1)];
  }
  function sortStash() {
    if (!st || drag || carry) return;
    if (!InvRules.sortGrid(st, sortKey)) { toast('STASH TOO FULL TO SORT'); deny(); return; }
    var w = $('invStashWrap'); if (w) w.scrollTop = 0;
    if (window.Sfx && Sfx.tabSwitch) Sfx.tabSwitch();
    h.changed(); render();
  }
  function renderStash() {
    var p = stashEls();
    p.classList.toggle('hidden', !st);
    if (!st) return;
    var m = $('invMain'), room = window.innerWidth - (m ? m.offsetWidth : 500) - 90; // the inventory panel, the gaps and the panel's own padding
    var SB = 12, TW = 40; // the scrollbar's and the tab strip's width (px)
    var stack = room < st.cols * cell + SB + TW; // a narrow window: the stash goes above your inventory
    $('inv').classList.toggle('stashStack', stack);
    // 2026-11-21 (Laurent): Tarkov-style. Full-size cells, never sideways: the stash is cols wide and scrolls down. The panel
    // reaches the bottom of the screen (under the tip); in a narrow window (stacked) at most half the screen tall.
    scell = cell;
    var wrap = $('invStashWrap'), g = $('invStashGrid');
    wrap.style.width = st.cols * scell + SB + 'px'; wrap.style.maxWidth = '';
    g.style.width = st.cols * scell + 'px'; g.style.height = st.rows * scell + 'px'; g.style.backgroundSize = scell + 'px ' + scell + 'px';
    var tip = p.querySelector('.invStashTip'), below = (tip ? tip.offsetHeight + 8 : 0) + 34;
    var free = Math.floor(window.innerHeight - wrap.getBoundingClientRect().top - below);
    wrap.style.maxHeight = Math.max(4 * scell, stack ? Math.min(st.rows * scell + 2, window.innerHeight * 0.5) : free) + 'px';
    Array.prototype.forEach.call($('invStashTabs').querySelectorAll('button'), function (b) { b.classList.toggle('lit', b.getAttribute('data-scat') === scat); });
    Array.prototype.slice.call(g.querySelectorAll('.item')).forEach(function (e) { e.remove(); });
    st.items.forEach(function (it) {
      var sz = InvRules.size(it), el = itemEl(it, sz.w, sz.h, scell);
      el.style.left = it.x * scell + 2 + 'px'; el.style.top = it.y * scell + 2 + 'px';
      if ((drag && drag.item === it) || (carry && carry.item === it)) el.classList.add('dragging');
      if (cases.indexOf(it) >= 0) el.classList.add('opened');
      if (scat !== 'all' && stashCat(it) !== scat) el.classList.add('stashDim'); // 2026-11-21: another tab's item, faint and not draggable
      el.onmousedown = function (e) { startDrag(e, it, 'stash'); };
      el.onmouseenter = function () { hover = null; };
      el.oncontextmenu = dossierClick; // 2026-11-27 (Laurent): right-click, its Dossier
      el._from = 'stash';
      g.appendChild(el);
    });
    $('invStashUsed').textContent = InvRules.usedCells(st) + ' / ' + st.cols * st.rows + ' cells';
  }
  // 2026-11-21 (Tarkov-style): holding a dragged item within EDGE px of the stash's top or bottom scrolls it, faster nearer the edge
  var edgeRaf = 0, edgeV = 0, EDGE = 48;
  function stashEdge(e) {
    edgeV = 0;
    var w = st && $('invStashWrap');
    if (w && drag && e) { var r = w.getBoundingClientRect();
      if (e.clientX >= r.left && e.clientX < r.right) {
        if (e.clientY >= r.top - 20 && e.clientY < r.top + EDGE) edgeV = -Math.ceil(14 * (1 - Math.max(0, e.clientY - r.top) / EDGE));
        else if (e.clientY > r.bottom - EDGE && e.clientY <= r.bottom + 20) edgeV = Math.ceil(14 * (1 - Math.max(0, r.bottom - e.clientY) / EDGE));
      } }
    if (edgeV && !edgeRaf) edgeRaf = requestAnimationFrame(function tick() {
      var w2 = $('invStashWrap');
      if (!edgeV || !drag || !w2) { edgeRaf = 0; return; }
      w2.scrollTop += edgeV; if (drag.last) onMove(drag.last); // the highlight follows the grid under the still pointer
      edgeRaf = requestAnimationFrame(tick);
    });
  }
  function stashSpot(e, d) {
    d = d || drag;
    if (!st) return { inside: false };
    var r = $('invStashGrid').getBoundingClientRect(), w = $('invStashWrap').getBoundingClientRect(), s = InvRules.size(d.item, d.rot);
    var inside = !topAt(e) && e.clientX >= Math.max(r.left, w.left) && e.clientX < Math.min(r.right, w.right) && e.clientY >= Math.max(r.top, w.top) && e.clientY < Math.min(r.bottom, w.bottom);
    return { inside: inside, x: Math.round((e.clientX - r.left) / scell - s.w / 2), y: Math.round((e.clientY - r.top) / scell - s.h / 2),
      cx: Math.floor((e.clientX - r.left) / scell), cy: Math.floor((e.clientY - r.top) / scell) };
  }
  // A stash item into your grid (first free spot, else the worn grid); an item of yours into the stash
  function stashToInv(it) {
    var x0 = it.x, y0 = it.y, r0 = it.rot;
    InvRules.remove(st, it);
    if (!toChar(it)) { InvRules.place(st, it, x0, y0, r0); h.full(); } // 2026-11-27: a grenade to a free quick slot first
    h.changed(); render();
  }
  function toStash(from, it) {
    var x0 = it.x, y0 = it.y, r0 = it.rot;
    if (!takeOut(from, it)) return false;
    if (!InvRules.autoAdd(st, it, CONFIG.loot.stackLimit)) { putBack(from, it, x0, y0, r0); toast('STASH FULL'); deny(); return false; }
    return true;
  }
  // Equipment dragged onto the stash: off its slot into your grid (the slot's own rules), then from there into the stash at that spot
  // The weapon in the stash under a stash spot (stashSpot), or null (2026-11-22, R1313, R1314)
  function stashWeapon(sp) { var o = st && sp && sp.inside ? InvRules.itemAt(st, sp.cx, sp.cy) : null; return o && o.kind === 'weapon' ? o : null; }
  // 2026-11-23: an item off an equipment slot into grid g at spot sp (the worn bag): taken off to any free spot, then moved there; back if it does not fit
  function slotToGrid(fn, g, sp, d) {
    var before = InvRules.allItems(inv).slice();
    if (!fn()) return;
    var nw = InvRules.allItems(inv).filter(function (o) { return before.indexOf(o) < 0; })[0]; if (!nw) return;
    var g0 = InvRules.gridOf(inv, nw) || inv, x0 = nw.x, y0 = nw.y, r0 = nw.rot;
    InvRules.remove(g0, nw);
    if (!InvRules.place(g, nw, sp.x, sp.y, d.rot)) { InvRules.place(g0, nw, x0, y0, r0); deny(); }
  }
  // 2026-11-28 (Laurent: a weapon dragged from its slot onto the stash did nothing unless it was put in the grid first): the item
  // goes straight from its slot into the stash at that spot (first free stash spot if it does not fit there), never through your
  // grid, so a full grid no longer blocks it. fn(to) is the slot's take-off with a { fn } placement (game.js slotOut).
  function slotToStash(fn, sp, d) {
    fn({ fn: function (x) {
      if (InvRules.place(st, x, sp.x, sp.y, d.rot) || InvRules.autoAdd(st, x, CONFIG.loot.stackLimit)) return true;
      toast('STASH FULL'); return false; // the slot's take-off plays the deny and puts it back
    } });
  }

  // Double-click / double tap A on an item in your grid or the worn grid: use a med, take a weapon, equip a light or armour
  function useIt(it) { return (usable(it) && h.use(it)) || (it.kind === 'weapon' && h.equip(it)) || (h.isLight(it) && h.equipGear(it, 'inv')) || (h.isArmour(it) && h.equipArmour(it, 'inv')) || (headOf(it) && h[HEADZ[headOf(it)].eq](it, 'inv')); }
  // Take an item out of where it is: your grid, the worn grid, the open case, or the container. Returns false if it was not there.
  var dsHeadOf = null; // 2026-12-01: the helmet or mask (not worn) whose head light is being dragged off its Dossier
  function takeOut(from, it) {
    if (from === 'dsHead') { if (!dsHeadOf || dsHeadOf.headLight !== it) return false; delete dsHeadOf.headLight; return true; }
    if (from === 'worn') return !!wg() && InvRules.remove(wg(), it);
    if (from === 'kc') return !!kg() && InvRules.remove(kg(), it);
    if (from === 'inv') return InvRules.remove(inv, it);
    if (from === 'case') { var hc = caseHolding(it); caseOut = hc; return !!hc && InvRules.remove(hc.inner, it); } // 2026-11-28: whichever open case holds it
    if (from === 'stash') return !!st && InvRules.remove(st, it);
    if (from === 'box') return !!box && Loot.take(box, it);
    if (from === 'quick') return InvRules.quickIndex(inv, it) >= 0 && InvRules.remove(inv, it); // 2026-11-16: out of its quick slot
    return false;
  }
  var quickFrom = -1; // 2026-11-16: the quick slot an item being moved came from (so putBack can return it)
  function putBack(from, it, x, y, rot) { // undo takeOut
    if (from === 'dsHead') { if (dsHeadOf && !dsHeadOf.headLight) dsHeadOf.headLight = it; return; }
    if (from === 'box') Loot.put(box, it);
    else if (from === 'quick' && quickFrom >= 0 && !inv.quick[quickFrom]) inv.quick[quickFrom] = it;
    else { var g0 = from === 'case' ? (caseOut || cs).inner : from === 'worn' && wg() ? wg() : from === 'kc' && kg() ? kg() : from === 'stash' && st ? st : inv; if (!InvRules.place(g0, it, x, y, rot)) InvRules.autoAdd(g0, it, CONFIG.loot.stackLimit); }
  }
  // Drop item it (from a source) into grid g at x, y (with a merge onto a stack under cx, cy, or into a Storage item under it).
  // owner: the Storage item that grid belongs to (null for your grid). Returns true when something happened.
  function dropInto(g, owner, it, from, x, y, rot, cx, cy) {
    var L = CONFIG.loot, ox = it.x, oy = it.y, orot = it.rot;
    if (owner && !InvRules.canHold(owner, it)) { deny(); if (InvRules.onlyLabel(owner)) toast(InvRules.onlyLabel(owner)); return false; }
    var onto = InvRules.itemAt(g, cx, cy);
    if (onto && onto !== it && InvRules.stackable(it, onto)) {
      if (InvRules.merge(it, onto, L.stackLimit) <= 0) return false;
      if (it.count <= 0) takeOut(from, it);
      return true;
    }
    if (onto && onto !== it && onto.inner) { // R403: dropped on a Storage item: it goes inside, first free spot
      if (!InvRules.canHold(onto, it)) { deny(); return false; }
      if (!takeOut(from, it)) return false;
      if (from === 'box' && it.kind !== 'weapon') h.take(it); // counts found ammo for the run report; a weapon stays a grid item here
      if (!InvRules.autoAdd(onto.inner, it, L.stackLimit)) { putBack(from, it, ox, oy, orot); toast(onto.name.toUpperCase() + ' IS FULL'); deny(); return false; }
      if (window.Sfx && Sfx.pickup) Sfx.pickup();
      return true;
    }
    if (!InvRules.canPlace(g, it, x, y, rot)) return false;
    if (from === 'inv' && g === inv) return InvRules.place(inv, it, x, y, rot);
    if (from === 'case' && owner && owner === caseHolding(it)) return InvRules.place(g, it, x, y, rot); // moved within its own case
    if (from === 'stash' && g === st) return InvRules.place(st, it, x, y, rot); // moved within the stash
    if (from === 'worn' && owner && owner === inv.worn) return InvRules.place(g, it, x, y, rot); // moved within the worn grid
    if (from === 'kc' && owner && owner === inv.wallet) return InvRules.place(g, it, x, y, rot); // moved within the wallet's grid
    if (!takeOut(from, it)) return false;
    if (from === 'box' && h.take(it)) return true; // into your grid from a container: a weapon with a free hand slot goes to hand (as before)
    if (!InvRules.place(g, it, x, y, rot)) { putBack(from, it, ox, oy, orot); return false; }
    return true;
  }
  function toast(t) { if (h.toast) h.toast(t); }

  // ---- Equipment slots. 2026-11-16 (R369): the FLASHLIGHT slot; (R410, R411): the ARMOUR slot under it, left of the grid, and the
  // two WEAPON slots right of the grid (they replace the IN HAND line). Drag an item onto its slot (or double-click it) to equip;
  // click the flashlight or armour, or drag it into the grid, to take it off; drag it outside the panels to drop it. A weapon dragged
  // out of its slot goes into the grid (or the floor), the last one too since 2026-11-27 (empty hands); ammo dropped on a weapon slot favours that kind (R396 a).
  var WSLOT = { w: 3, h: 1.5 }; // a weapon slot's size in cells: every weapon lies flat in it [CLAUDE]
  function slotEl(parent, id, name, w, hh) {
    var wrap = $(id + 'Wrap');
    if (!wrap) {
      wrap = document.createElement('div'); wrap.id = id + 'Wrap'; wrap.className = 'eqSlot';
      wrap.innerHTML = '<span class="lbl"></span><div class="eqBox" id="' + id + '"></div><div class="eqInfo"></div>';
      $(parent).appendChild(wrap);
    }
    var box0 = $(id); box0.style.width = w * cell + 'px'; box0.style.height = hh * cell + 'px';
    wrap.firstChild.textContent = name;
    return box0;
  }
  function fillSlot(box0, it, w, hh, from, tip, slot) {
    box0.innerHTML = '';
    if (!it) { box0.innerHTML = '<span class="free">EMPTY</span>'; return null; }
    var el = itemEl(it, w, hh);
    el.style.left = '2px'; el.style.top = '2px';
    if (drag && drag.from === from && (drag.item === it || (slot !== undefined && drag.slot === slot))) el.classList.add('dragging');
    el.title = tip;
    el.onmousedown = function (e) { startDrag(e, it, from, slot); };
    el._from = from; el._ctx = from === 'gear' ? { at: { gear: true } } : from === 'hand' ? { hand: slot } : null; // 2026-11-22: where it is, for the Dossier's parts
    // 2026-11-22 (Laurent): right-click an equipped weapon or piece of gear opens its Dossier (the quick slots keep left-click only)
    if (from !== 'quick') el.oncontextmenu = function (e) { e.preventDefault(); if (shopOn() || typeof Dossier === 'undefined') return; Dossier.show(it, null, el._ctx); };
    box0.appendChild(el);
    return el;
  }
  function renderSlots() {
    var g = h.gear(), a = h.armour(), ai = h.armourInfo();
    // 2026-11-21: the head slots above the light; with one worn the light is attached to it (its socket). 2026-11-26: HEADGEAR, and
    // MASK beside it while a helmet is worn (the mask on that helmet; SHUT when the helmet covers the face, R1530)
    var hrow = $('invHeadRow');
    if (!hrow) { hrow = document.createElement('div'); hrow.id = 'invHeadRow'; hrow.className = 'eqRow'; $('invLeft').appendChild(hrow); }
    var hi = h.headInfo ? h.headInfo() : null;
    Object.keys(HEADZ).forEach(function (z) {
      var Z = HEADZ[z]; if (!headZ(z)) return;
      var hit = h[Z.get](), hb = slotEl('invHeadRow', Z.el, Z.name, 2, 2), isM = z === 'mask', shut = isM && maskShown() && !h.takesMask(h.helmet());
      hb.parentNode.style.display = isM && !maskShown() ? 'none' : '';
      fillSlot(hb, hit, 2, 2, z, hit ? (isM ? 'On your helmet: click, or drag into the grid, to take it off.' : 'Worn: click, or drag into the grid, to take it off' + (hit.mask ? ' (its mask' + (hi && hi.mount && g ? ' and its light come' : ' comes') + ' with it; right-click for its Dossier to take the mask off).' : hi && hi.mount && g ? ' (its light comes with it).' : '.')) : isM ? 'Drop a mask here to put it on your helmet.' : '');
      if (shut) hb.innerHTML = '<span class="free">SHUT</span>';
      hb.classList.toggle('shut', !!shut);
      hb.nextSibling.textContent = hit ? (isM ? 'FACE ' + ((CONFIG.helmets.stats[hit.item] || {}).face || 0) : headLvlText(hit)) : shut ? 'VISOR COVERS THE FACE' : '';
    });
    var mount = hi ? hi.mount : null;
    fillSlot(slotEl('invLeft', 'invGearSlot', mount === 'helmet' ? 'LIGHT ON HELMET' : mount === 'face' ? 'LIGHT ON MASK' : 'FLASHLIGHT', 2, 1), g, 2, 1, 'gear', g ? (mount ? 'Attached to your ' + (mount === 'helmet' ? 'helmet' : 'mask') + ': click, or drag into the grid, to take it off.' : 'Equipped: click, or drag into the grid, to take it out.') : '');
    var ab = slotEl('invLeft', 'invArmourSlot', 'ARMOUR', 2, 2);
    fillSlot(ab, a, 2, 2, 'armour', a ? 'Worn: click, or drag into the grid, to take it off.' : '');
    var info = ab.nextSibling, full = CONFIG.player.maxHp / CONFIG.player.hpBars;
    info.innerHTML = ai && !ai.max ? 'NO EXTRA HP &middot; LEVEL ' + ai.level : ai ? '<div class="armBar"><i style="width:' + (ai.max ? ai.hp / ai.max * 100 : 0) + '%;background:' + CONFIG.armour.slotBar + '"></i></div>' +
      (ai.hp / full).toFixed(1) + ' / ' + (ai.max / full).toFixed(0) + ' bars &middot; LEVEL ' + ai.level : '';
    var bg = h.bag ? h.bag() : null, bb = slotEl('invLeft', 'invBagSlot', 'BAG', 2, 2); // R419: the worn Storage item
    fillSlot(bb, bg, 2, 2, 'bag', bg ? 'Worn: its grid is under yours. Click, or drag into the grid, to take it off (with what is in it).' : '');
    bb.nextSibling.textContent = bg ? bg.inner.cols + ' x ' + bg.inner.rows + ' UNDER YOUR GRID' : '';
    var kw = h.wallet ? h.wallet() : null, kb = slotEl('invLeft', 'invKeySlot', 'KEYCARDS', 1, 1); // 2026-11-28: the worn Keycard Wallet
    fillSlot(kb, kw, 1, 1, 'keys', kw ? 'Worn: its keycards are under the bag. Click, or drag into the grid, to take it off (with its keycards).' : '');
    kb.nextSibling.textContent = kw ? kw.inner.items.length + ' / ' + kw.inner.cols * kw.inner.rows + ' UNDER THE BAG' : '';
    var hands = h.hands();
    for (var i = 0; i < CONFIG.player.weaponSlots; i++) {
      var w = hands[i], wb = slotEl('invRight', 'invWeapon' + i, 'WEAPON ' + (i + 1) + (w && w.active ? '  ·  IN HAND' : ''), WSLOT.w, WSLOT.h);
      wb.setAttribute('data-slot', i); wb.classList.toggle('on', !!(w && w.active));
      var wi = w ? LootRules.weaponItem(CONFIG.loot, w.id, w.mag) : null;
      if (wi && w.attach) wi.attach = w.attach; // 2026-11-17: the picture shows its attachments
      var el = fillSlot(wb, wi, WSLOT.w, WSLOT.h, 'hand', w ? 'Key ' + w.key + '. Drag it into the grid to stow it, onto the floor to drop it; drop ammo here to favour that kind; drop an attachment here to put it on.' : '', i);
      attStrip(wb, w, i);
      var ks = w && w.ammo && CONFIG.ammoKinds[w.ammo], fav = ks && w.favour && ks[w.favour] ? ks[w.favour].name : '';
      if (el) el.innerHTML = w.thrown || w.melee ? '' : '<small>' + w.mag + ' / ' + w.magSize + '</small>'; // 2026-11-22 (Laurent): no name or type, only what is loaded
      wb.parentNode.querySelector('.eqInfo').textContent = fav ? 'FAVOURED: ' + fav.toUpperCase() : ''; // not nextSibling: the attachment strip sits there (2026-11-17)
    }
    // 2026-11-16 (Laurent): the quick slots, 2 x 2 under the WEAPON slots, each with its key number
    var qw = $('invQuickWrap'), Q = inv.quick || [], QL = CONFIG.inventory.quick.labels;
    if (!qw) {
      qw = document.createElement('div'); qw.id = 'invQuickWrap'; qw.className = 'eqSlot';
      qw.innerHTML = '<span class="lbl">QUICK SLOTS (' + QL[0] + ' TO ' + QL[QL.length - 1] + ')</span><div class="quickGrid"></div>';
      $('invRight').appendChild(qw);
    }
    var qg = qw.lastChild, qpx = Math.floor((WSLOT.w * cell - 4) / 2), qc = qpx / cell;
    qg.style.width = WSLOT.w * cell + 'px';
    while (qg.children.length < Q.length) { var qb = document.createElement('div'); qb.className = 'eqBox quickBox'; qb.id = 'invQuick' + qg.children.length; qb.setAttribute('data-quick', qg.children.length); qg.appendChild(qb); }
    for (var q = 0; q < Q.length; q++) {
      var qbox = $('invQuick' + q); qbox.style.width = qbox.style.height = qpx + 'px';
      fillSlot(qbox, Q[q], qc, qc, 'quick', Q[q] ? 'Key ' + QL[q] + ': a med or Batteries is used, anything else taken in hand. Click, or drag into the grid, to take it out.' : '', q);
      var kl = document.createElement('span'); kl.className = 'qkey'; kl.textContent = QL[q]; qbox.appendChild(kl);
    }
    // 2026-11-24 (Laurent): the LIGHTER, fixed gear (under the quick slots since the same day): no drag, no drop, no right-click; not an item in any grid, so it is never lost
    var LS = CONFIG.inventory.lighterSlot, lsb = slotEl('invRight', 'invLighterSlot', LS.name, LS.w, LS.h);
    var lhas = !h.hasLighter || h.hasLighter(); // 2026-11-24: empty until the Old Man gives it (An Important Document)
    var lse = fillSlot(lsb, lhas ? { kind: 'lighter', rarity: 'common', name: 'Lighter', look: h.lighterLook ? h.lighterLook() : null } : null, LS.w, LS.h, 'lighter', LS.tip);
    if (lse) { lse.innerHTML = ''; lse._item = null; /* no Dossier on a double-click */ lse.onmousedown = function (e) { e.preventDefault(); e.stopPropagation(); }; lse.oncontextmenu = function (e) { e.preventDefault(); }; lse.classList.add('fixed'); }
    lsb.nextSibling.textContent = lhas ? LS.info : LS.none;
  }
  // 2026-11-17 (Laurent): the attachment slots (five since 2026-11-21: Tactical) of a weapon in hand (CONFIG.attachments.slots), a strip under its WEAPON slot.
  // A box shows what is on it (click it, or drag it into the grid, to take it off), EMPTY-style the slot name when it could take
  // one, or a dim struck name when that gun has no mount for that slot. Melee and Fuel weapons show no strip.
  function attStrip(wb, w, i) {
    var wrap = wb.parentNode, st = wrap.querySelector('.attStrip'), A = CONFIG.attachments;
    if (!st) { st = document.createElement('div'); st.className = 'attStrip'; wrap.insertBefore(st, wb.nextSibling); }
    st.style.width = WSLOT.w * cell + 'px';
    if (!w || !AttachRules.hasSlots(A, w.id)) { st.innerHTML = ''; st.style.display = 'none'; return; }
    st.style.display = '';
    var bw = Math.floor((WSLOT.w * cell - 6) / A.slots.length);
    st.innerHTML = '';
    A.slots.forEach(function (slot) {
      var b0 = document.createElement('div'), id = w.attach && w.attach[slot], can = AttachRules.slotOpen(A, CONFIG.weaponModels.views, w.id, slot); // 2026-11-21: any item for that slot fits (the mount keys are per item)
      b0.className = 'attBox' + (can ? '' : ' none'); b0.setAttribute('data-wslot', i); b0.setAttribute('data-att', slot);
      b0.style.width = bw + 'px'; b0.style.height = Math.round(bw * 0.8) + 'px';
      b0.title = A.slotNames[slot] + ': ' + (id ? 'Click, or drag into the grid, to take it off.' : can ? 'empty. Drop an attachment here.' : 'nothing fits this weapon here yet.');
      if (id) {
        var ai = LootRules.pickItem(CONFIG.loot, attCat(id) + ':' + id), el = ai ? itemEl(ai, bw / cell, bw * 0.8 / cell) : null;
        if (el) { el.style.left = '1px'; el.style.top = '1px'; el.title = b0.title; el.innerHTML = '';
          if (drag && drag.from === 'attach' && drag.slot && drag.slot.w === i && drag.slot.att === slot) el.classList.add('dragging');
          el.onmousedown = function (e) { startDrag(e, ai, 'attach', { w: i, att: slot }); };
          el._ctx = AttachRules.powered(A, id) ? { at: slot === 'sight' ? { slot: i, part: 'sight' } : { slot: i } } : null; // a light on the gun: its battery is on the gun (attach.lightCharge; the Apex Sight's attach.sightCharge, 2026-11-28)
          el.oncontextmenu = function (e) { e.preventDefault(); if (shopOn() || typeof Dossier === 'undefined') return; Dossier.show(ai, null, el._ctx); }; // 2026-11-22: right-click, its Dossier
          b0.appendChild(el); }
      }
      var lb = document.createElement('span'); lb.className = 'attLbl'; lb.textContent = A.slotNames[slot]; b0.appendChild(lb);
      st.appendChild(b0);
    });
  }
  // The attachment box under the pointer { w: weapon slot, att: slot name }, or null
  function overAtt(e) {
    var els = document.querySelectorAll('#invRight .attBox');
    for (var i = 0; i < els.length; i++) if (overEl(els[i], e)) return { w: +els[i].getAttribute('data-wslot'), att: els[i].getAttribute('data-att') };
    return null;
  }
  // Can attachment item it go on weapon slot i (and in slot att, when given)?
  function attOk(it, i, att) {
    var hw = h.hands()[i], A = CONFIG.attachments;
    if (!hw || !h.isAttach || !h.isAttach(it)) return false;
    if (att && A.items[it.item].slot !== att) return false;
    return AttachRules.fits(A, CONFIG.weaponModels.views, hw.id, it.item);
  }
  // An attachment dropped on a weapon: target { slot } (in hand) or { item } (a weapon in your grid). Takes it out of where it was.
  function dropAttach(d, target) {
    var it = d.item;
    if (d.from === 'box') { if (Loot.take(box, it) && !h.attachTo(target, it, 'box')) Loot.put(box, it); }
    else if (d.from === 'case' || d.from === 'worn' || d.from === 'stash') { var x0 = it.x, y0 = it.y, r0 = it.rot; if (takeOut(d.from, it) && !h.attachTo(target, it, 'box')) putBack(d.from, it, x0, y0, r0); }
    else if (d.from === 'inv') h.attachTo(target, it, 'inv');
    else deny();
  }

  // 2026-11-26: a mask dropped on a helmet item (target) in a grid: onto it. Takes it out of where it was (back when it does not go on)
  function dropMask(d, target) {
    var it = d.item;
    if (d.from === 'box') { if (Loot.take(box, it) && !h.maskOnto(target, it, 'box')) Loot.put(box, it); }
    else if (d.from === 'case' || d.from === 'worn' || d.from === 'stash' || d.from === 'quick') { var x0 = it.x, y0 = it.y, r0 = it.rot; if (takeOut(d.from, it) && !h.maskOnto(target, it, 'box')) putBack(d.from, it, x0, y0, r0); }
    else if (d.from === 'inv') h.maskOnto(target, it, 'inv');
    else if (d.from === 'helmet') { if (h.unequipHelmet() && !h.maskOnto(target, it, 'inv')) h.equipHelmet(it, 'inv'); } // the mask worn alone, onto a helmet in the grid
    else deny();
  }
  // The quick slot under the pointer (its index), or -1
  function overQuick(e) {
    var els = document.querySelectorAll('#invRight .quickBox');
    for (var i = 0; i < els.length; i++) if (overEl(els[i], e)) return +els[i].getAttribute('data-quick');
    return -1;
  }
  function overDs(e) { var d0 = $('dossier'); if (!d0 || typeof Dossier === 'undefined' || !Dossier.shown()) return false; var r = d0.getBoundingClientRect(); return e.clientX >= r.left && e.clientX < r.right && e.clientY >= r.top && e.clientY < r.bottom; } // 2026-12-01
  function overEl(el, e) { // the inventory panel's slots: not when a floating panel covers the spot (2026-11-18)
    if (!el || topAt(e)) return false;
    var r = el.getBoundingClientRect();
    return e.clientX >= r.left && e.clientX < r.right && e.clientY >= r.top && e.clientY < r.bottom;
  }
  function overGear(e) { return overEl($('invGearSlot'), e); }
  function overArmour(e) { return overEl($('invArmourSlot'), e); }
  function overBag(e) { return overEl($('invBagSlot'), e); }
  function overKeys(e) { return overEl($('invKeySlot'), e); }

  // ---- Gamepad (Round 24) ----
  // Every place the highlight can be: the grid's cells, then the container's revealed items
  function targets() {
    var out = [], r = $('invGrid').getBoundingClientRect();
    for (var y = 0; y < inv.rows; y++) for (var x = 0; x < inv.cols; x++)
      out.push({ zone: 'grid', x: x, y: y, l: r.left + x * cell, t: r.top + y * cell, w: cell, h: cell });
    // 2026-11-16: the equipment slots, so the pad can wear and take off: BAG, ARMOUR, and the WEAPON slots (zone 'hand', x = slot)
    [['helmet', 'invHelmetSlot'], ['gear', 'invGearSlot'], ['bag', 'invBagSlot'], ['armour', 'invArmourSlot']].forEach(function (z) {
      var el = $(z[1]); if (el && el.offsetParent !== null) { var rb = el.getBoundingClientRect(); out.push({ zone: z[0], l: rb.left, t: rb.top, w: rb.width, h: rb.height }); }
    });
    Array.prototype.forEach.call(document.querySelectorAll('#invRight .eqBox[data-slot]'), function (el) {
      var rh = el.getBoundingClientRect(); out.push({ zone: 'hand', x: +el.getAttribute('data-slot'), y: 0, l: rh.left, t: rh.top, w: rh.width, h: rh.height });
    });
    Array.prototype.forEach.call(document.querySelectorAll('#invRight .quickBox'), function (el) { // 2026-11-16: the quick slots (zone 'quick', x = slot)
      var rq = el.getBoundingClientRect(); out.push({ zone: 'quick', x: +el.getAttribute('data-quick'), y: 0, l: rq.left, t: rq.top, w: rq.width, h: rq.height });
    });
    var W = wg();
    if (W) { var rw = $('invWornGrid').getBoundingClientRect(); // R420: the worn grid's cells
      for (var wy = 0; wy < W.rows; wy++) for (var wx = 0; wx < W.cols; wx++)
        out.push({ zone: 'worn', x: wx, y: wy, l: rw.left + wx * wcell, t: rw.top + wy * wcell, w: wcell, h: wcell }); }
    if (cs) { var rc = $(cid(caseAt.indexOf(cs), 'Grid')).getBoundingClientRect(); // R403: the open case's cells (2026-11-28: the pad works on cs, the last case opened or grabbed)
      for (var cy = 0; cy < cs.inner.rows; cy++) for (var cx = 0; cx < cs.inner.cols; cx++)
        out.push({ zone: 'case', x: cx, y: cy, l: rc.left + cx * ccell, t: rc.top + cy * ccell, w: ccell, h: ccell }); }
    if (box) {
      var els = $('invBoxItems').querySelectorAll('.item:not(.searching):not(.ghost)');
      for (var i = 0; i < els.length && i < box.revealed; i++) {
        var b = els[i].getBoundingClientRect();
        out.push({ zone: 'box', i: i, l: b.left, t: b.top, w: b.width, h: b.height });
      }
      // Feedback Round 01 #1 (R323): the item still being searched is a place too, so the highlight can wait on it
      var wait = $('invBoxItems').querySelector('.item.ghost');
      if (wait && box.revealed < box.items.length) {
        var wb = wait.getBoundingClientRect();
        out.push({ zone: 'box', i: box.revealed, l: wb.left, t: wb.top, w: wb.width, h: wb.height });
      }
    }
    return out;
  }
  function same(a, b) { return a.zone === b.zone && (a.zone !== 'box' ? a.x === b.x && a.y === b.y : a.i === b.i); }
  function curTarget(list) {
    list = list || targets();
    for (var i = 0; i < list.length; i++) if (same(list[i], cur)) return list[i];
    return null;
  }
  // The highlight jumps to the nearest place in the stick's direction (sideways distance counts double)
  function step(dir) {
    var list = targets(), c = curTarget(list);
    if (!c) { cur = { zone: 'grid', x: 0, y: 0 }; return; }
    var cx = c.l + c.w / 2, cy = c.t + c.h / 2, best = null, bestS = Infinity;
    var vx = dir === 'right' ? 1 : dir === 'left' ? -1 : 0, vy = dir === 'down' ? 1 : dir === 'up' ? -1 : 0;
    list.forEach(function (t) {
      if (same(t, cur)) return;
      var dx = t.l + t.w / 2 - cx, dy = t.t + t.h / 2 - cy, along = dx * vx + dy * vy, side = Math.abs(dx * vy - dy * vx);
      if (along <= 4) return;
      var s = along + side * 2;
      if (s < bestS) { bestS = s; best = t; }
    });
    if (best) cur = best.zone !== 'box' ? { zone: best.zone, x: best.x, y: best.y } : { zone: 'box', i: best.i };
  }
  function itemAtCursor() {
    if (cur.zone === 'grid') { var it = InvRules.itemAt(inv, cur.x, cur.y); return it ? { item: it, from: 'inv' } : null; }
    if (cur.zone === 'case') { var ci = cs && InvRules.itemAt(cs.inner, cur.x, cur.y); return ci ? { item: ci, from: 'case' } : null; }
    if (cur.zone === 'worn') { var wi = wg() && InvRules.itemAt(wg(), cur.x, cur.y); return wi ? { item: wi, from: 'worn' } : null; }
    if (cur.zone === 'bag') return inv.worn ? { item: inv.worn, from: 'bag' } : null;
    if (cur.zone === 'armour') { var ar = h.armour(); return ar ? { item: ar, from: 'armour' } : null; }
    if (headZ(cur.zone)) { var hz0 = h[HEADZ[cur.zone].get](); return hz0 ? { item: hz0, from: cur.zone } : null; } // 2026-11-21
    if (cur.zone === 'gear') { var gl = h.gear(); return gl ? { item: gl, from: 'gear' } : null; }
    if (cur.zone === 'quick') { var qi = inv.quick && inv.quick[cur.x]; return qi ? { item: qi, from: 'quick', slot: cur.x } : null; }
    if (cur.zone === 'hand') { var hw = h.hands()[cur.x]; return hw ? { item: LootRules.weaponItem(CONFIG.loot, hw.id, hw.mag), from: 'hand', slot: cur.x } : null; }
    return box && cur.i < box.revealed && box.items[cur.i] ? { item: box.items[cur.i], from: 'box' } : null;
  }
  // R330: meds and Batteries (they refill the flashlight) are used with a double-click / double tap A
  function usable(it) { return it.kind === 'med' || (it.kind === 'loot' && it.item === CONFIG.look.flashlight.battery.item); } // 2026-11-28: food is no longer used like a med: it goes in hand (handUse)
  // 2026-11-28 (Laurent, R1876, R1882 a): a can or a cigarette (candy bar) used from the inventory closes it and comes up in hand,
  // as from a quick slot (game.js holdItem); then Fire drinks, the lighter lights. From your grid or the worn bag.
  function handUse(it) { return !!it && it.kind === 'loot' && !!((CONFIG.cola && CONFIG.cola.kinds && CONFIG.cola.kinds[it.item]) || (CONFIG.food && CONFIG.food.kinds && CONFIG.food.kinds[it.item]) || (CONFIG.smoking && CONFIG.smoking.kinds && CONFIG.smoking.kinds[it.item])); }
  function handIt(it, from) {
    if (!h.hold) return false;
    if (from === 'inv') return h.hold(it, 'inv');
    if (from !== 'worn' || !wg()) return false;
    if (it.stack && it.count > 1) { var one = LootRules.splitOne(it); if (h.hold(one, 'box')) return true; it.count += one.count || 1; return false; } // one off the stack; it goes to any free spot after
    var x = it.x, y = it.y, r = it.rot; if (!takeOut('worn', it)) return false;
    if (!h.hold(it, 'box')) { putBack('worn', it, x, y, r); return false; }
    return true;
  }
  function shopOn() { return $('inv').classList.contains('shopMode'); } // the HUB shop's INVENTORY tab: pick and sell only
  // 2026-11-27: what an Alt-click does to an item where it lies (equipFrom), named in the Dossier's footer (null: nothing)
  function actionOf(it, from) {
    if (['inv', 'worn', 'case', 'stash', 'box'].indexOf(from) < 0) return null;
    if (usable(it) || handUse(it)) return from === 'inv' || from === 'worn' ? 'USE' : null;
    if (it.kind === 'weapon') return 'TAKE IN HAND';
    if (h.isLight(it) || h.isArmour(it) || headOf(it) || InvRules.wearable(it)) return 'EQUIP';
    return null;
  }
  function deny() { if (window.Sfx && Sfx.deny) Sfx.deny(); }
  // Round 49 step 3: hold an item (grid or container); weapons are refused by the game
  function holdIt(at) {
    if (!h.hold) return false;
    if (at.from === "box") { if (!box || !Loot.take(box, at.item)) return false; if (!h.hold(at.item, "box")) { Loot.put(box, at.item); deny(); return false; } return true; }
    if (at.from === 'case') { var ci = at.item, x = ci.x, y = ci.y, r = ci.rot; if (!takeOut('case', ci)) return false; if (!h.hold(ci, 'box')) { putBack('case', ci, x, y, r); deny(); return false; } return true; } // R403: held from a case; put away into your grid
    return h.hold(at.item, "inv");
  }

  function pad(u, dt) {
    if (!open) return;
    if (box === null && carry && carry.from === 'box') carry = null;  // the container closed under you
    if (!cs && (cur.zone === 'case' || (carry && carry.from === 'case'))) { cur = { zone: 'grid', x: 0, y: 0 }; if (carry && carry.from === 'case') carry = null; }
    if (carry && carry.from === 'bag' && carry.item !== inv.worn) carry = null; // the worn item changed under you
    if (carry && carry.from === 'armour' && carry.item !== h.armour()) carry = null;
    if (carry && headZ(carry.from) && carry.item !== h[HEADZ[carry.from].get]()) carry = null; // 2026-11-21
    if (carry && carry.from === 'gear' && carry.item !== h.gear()) carry = null;
    if (carry && carry.from === 'hand' && !h.hands()[carry.slot]) carry = null;
    if (carry && carry.from === 'quick' && inv.quick[carry.slot] !== carry.item) carry = null; // used or moved under you
    if (!wg() && (cur.zone === 'worn' || (carry && carry.from === 'worn'))) { cur = { zone: 'grid', x: 0, y: 0 }; if (carry && carry.from === 'worn') carry = null; }
    // Feedback Round 01 #1 (R323): while items are still being searched, the highlight stays in the container
    // (on the item being searched, which becomes the next revealed item); only an empty container sends it to the grid
    if (cur.zone === 'box') {
      var lastI = !box ? -1 : box.revealed < box.items.length ? box.revealed : box.revealed - 1;
      if (lastI < 0) cur = { zone: 'grid', x: 0, y: 0 };
      else if (cur.i > lastI) cur = { zone: 'box', i: lastI };
    }
    if (typeof Dossier !== 'undefined' && Dossier.shown()) { if (u.x || u.bPressed || u.ls) Dossier.hide(); else if (u.nav === 'left' || u.nav === 'right') Dossier.tagStep(u.nav === 'left' ? -1 : 1); else if (u.a) Dossier.tagToggle(); return; } // R1036: the Dossier takes the pad while open; R1037: left / right pick a tag dot, A toggles it
    if (u.ls && typeof Dossier !== 'undefined') { var di = itemAtCursor(); if (di) Dossier.show(di.item, actionOf(di.item, di.from)); else deny(); return; } // R1036: left stick click
    if (u.x) { h.close(); return; }
    if (u.nav) { step(u.nav); boxCur = true; } // the player moved it themselves: leave it alone
    // Opening a container: the highlight sits on its first revealed item (or jumps to it when that one appears)
    if (box && !boxCur && box.revealed > 0) { cur = { zone: 'box', i: 0 }; boxCur = true; }
    clock += dt;
    var L = CONFIG.loot, now = clock;
    if (u.a) {
      var dbl = lastA && now - lastA.t <= CONFIG.player.pad.doubleTap && carry && carry.item === lastA.item;
      if (dbl) {
        var it = carry.item, from = carry.from; carry = null; lastA = null;
        if (from === 'box') { // straight into the grid, like a mouse click on a container item
          if (Loot.take(box, it) && !h.take(it) && !InvRules.autoAdd(inv, it, L.stackLimit)) { Loot.put(box, it); h.full(); }
        } else if (from === 'bag') { if (!h.unequipBag()) deny(); } // double tap A on the BAG slot: take it off, into the first free spot
        else if (from === 'armour') { if (!h.unequipArmour()) deny(); } // on ARMOUR: take it off
        else if (headZ(from)) { if (!h[HEADZ[from].un]()) deny(); } // 2026-11-21: on HELMET or FACE: take it off
        else if (from === 'gear') { if (!h.unequipGear()) deny(); } // on FLASHLIGHT: take it out
        else if (from === 'quick') { if (!h.quickTake(cur.x)) deny(); } // on a quick slot: into the first free spot
        else if (from === 'hand') { if (!h.stowWeapon(cur.x)) deny(); } // on a WEAPON slot: stow it in the first free spot (the last one too, 2026-11-27)
        else if (it.inner) openCase(it); // R403: double tap A on a Storage item opens it
        else if (from === 'case') deny();
        else if (!useIt(it)) deny();
        h.changed();
      } else if (carry) {
        lastA = null;
        if (!dropCarry()) deny();
        h.changed();
      } else {
        var at = itemAtCursor();
        if (at && at.from === 'box') { // QoL 2026-11-12: A on a container item moves it to the grid at once
          var bi = at.item;
          if (Loot.take(box, bi) && !h.take(bi) && !InvRules.autoAdd(inv, bi, L.stackLimit)) { Loot.put(box, bi); h.full(); }
          h.changed();
        } else if (at) {
          carry = { item: at.item, from: at.from, rot: at.from !== 'box' && at.from !== 'hand' ? at.item.rot : false, slot: at.slot };
          if (at.from === 'inv') cur = { zone: 'grid', x: at.item.x, y: at.item.y }; // carry it by its top-left cell
          if (at.from === 'case') cur = { zone: 'case', x: at.item.x, y: at.item.y };
          if (at.from === 'worn') cur = { zone: 'worn', x: at.item.x, y: at.item.y };
          lastA = { t: now, item: at.item };
        }
      }
      render();
    }
    if (u.y) {
      if (carry) carry.rot = !carry.rot;
      else {
        var rg = cur.zone === 'grid' ? inv : cur.zone === 'case' && cs ? cs.inner : cur.zone === 'worn' ? wg() : null, r = rg ? InvRules.itemAt(rg, cur.x, cur.y) : null;
        if (r && InvRules.canPlace(rg, r, r.x, r.y, !r.rot)) InvRules.place(rg, r, r.x, r.y, !r.rot); else deny();
        h.changed();
      }
      render();
    }
    // Hold B: drop on the floor (R93)
    var bTarget = carry || itemAtCursor();
    // R194: double tap B holds the item (two short taps on the same item)
    // 2026-11-12 (Laurent): RB (the throw button) holds the item, like G on the keyboard; double tap B is gone
    if (u.rb && bTarget && equipped(bTarget.from)) { deny(); carry = null; render(); return; } // equipped items are not held
    if (u.rb && bTarget) { var hb = bTarget; carry = null; if (!holdIt(hb)) deny(); render(); return; }
    if (u.bHeld > 0 && bTarget && !bFired && u.bHeld >= CONFIG.player.pad.discardHold) {
      bFired = true;
      var dit = bTarget.item;
      if (bTarget.from === 'box') { if (Loot.take(box, dit)) h.discard(dit); }
      else if (bTarget.from === 'case' || bTarget.from === 'worn') { if (takeOut(bTarget.from, dit)) h.discard(dit); }
      else if (bTarget.from === 'bag') h.unequipBag('floor'); // hold B on the BAG slot: the worn item drops, with what is in it
      else if (bTarget.from === 'armour') h.unequipArmour('floor');
      else if (headZ(bTarget.from)) h[HEADZ[bTarget.from].un]('floor'); // 2026-11-21
      else if (bTarget.from === 'gear') h.unequipGear('floor');
      else if (bTarget.from === 'quick') h.quickTake(bTarget.slot !== undefined ? bTarget.slot : cur.x, 'floor');
      else if (bTarget.from === 'hand') h.stowWeapon(bTarget.slot !== undefined ? bTarget.slot : cur.x, 'floor'); // the last one too (2026-11-27)
      else h.discard(dit);
      carry = null; h.changed(); render();
    }
    // A short B tap closes the screen; holding B (discard) still drops the item
    if (!u.bHeld && bWas && !bFired) { h.close(); return; }
    bWas = u.bHeld > 0;
    if (!u.bHeld) bFired = false;
    drawCursor(bTarget && !bFired ? Math.min(1, u.bHeld / CONFIG.player.pad.discardHold) : 0);
  }

  // Equip a carried item from where it is (fn(src) does it: src 'inv' for your grid and the worn grid, 'box' once taken out
  // of a container, the case or the worn grid); puts it back if that fails. Clears carry on success.
  function equipFrom(from, it, fn) {
    var ok = false;
    if (from === 'box') { if (Loot.take(box, it)) { ok = fn('box'); if (!ok) Loot.put(box, it); } }
    else if (from === 'case' || from === 'worn') { var ex = it.x, ey = it.y, er = it.rot; if (takeOut(from, it)) { ok = fn('box'); if (!ok) putBack(from, it, ex, ey, er); } }
    else ok = fn('inv');
    if (ok) carry = null;
    return ok;
  }
  // Put the carried item down at the highlight. Returns false if it can't go there.
  function dropCarry() {
    var it = carry.item, from = carry.from, L = CONFIG.loot;
    if (cur.zone === 'box') {
      if (from === 'box') { carry = null; return true; }        // back where it was
      if (equipped(from)) return false; // equipped items go to your grid first
      takeOut(from, it); Loot.put(box, it); carry = null; return true;
    }
    if (cur.zone === 'quick') { // 2026-11-16: put the carried item on a quick slot (between quick slots they swap)
      if (from === 'quick' && carry.slot === cur.x) { carry = null; return true; }
      if (equipped(from)) return false; // equipped items go to your grid first
      var qslot = cur.x, qok = false;
      if (from === 'box') { if (Loot.take(box, it)) { qok = h.quickPut(it, qslot, 'box'); if (!qok) Loot.put(box, it); } }
      else if (from === 'case') { var qx = it.x, qy = it.y, qr = it.rot; if (takeOut('case', it)) { qok = h.quickPut(it, qslot, 'box'); if (!qok) putBack('case', it, qx, qy, qr); } }
      else qok = h.quickPut(it, qslot, 'inv');
      if (qok) carry = null;
      return qok;
    }
    if (from === 'quick') quickFrom = carry.slot;
    if (cur.zone === 'bag') { // put the carried item on the BAG slot: wear it (not the Large Case)
      if (from === 'bag') { carry = null; return true; } // back where it was
      if (!InvRules.wearable(it)) { if (it.inner) toast(it.name.toUpperCase() + ' CANNOT BE WORN'); return false; }
      var ok = false;
      if (from === 'box') { if (Loot.take(box, it)) { ok = h.equipBag(it, 'box'); if (!ok) Loot.put(box, it); } }
      else if (from === 'case' || from === 'worn') { var bx = it.x, by = it.y, br = it.rot; if (takeOut(from, it)) { ok = h.equipBag(it, 'box'); if (!ok) putBack(from, it, bx, by, br); } }
      else ok = h.equipBag(it, 'inv');
      if (ok) carry = null;
      return ok;
    }
    if (from === 'bag') { // the worn item carried off its slot: into your grid at the highlight (never its own grid, the case or a container)
      if (cur.zone !== 'grid' || !InvRules.canPlace(inv, it, cur.x, cur.y, carry.rot)) return false;
      if (!h.unequipBag({ x: cur.x, y: cur.y, rot: carry.rot })) return false;
      carry = null; return true;
    }
    if (cur.zone === 'armour') { // put a carried armour down on ARMOUR: wear it
      if (from === 'armour') { carry = null; return true; }
      if (!h.isArmour(it)) return false;
      return equipFrom(from, it, function (src) { return h.equipArmour(it, src); });
    }
    if (headZ(cur.zone)) { // 2026-11-21: a helmet on HELMET, the Welder Mask on FACE: wear it; a flashlight on either: attach it
      if (from === cur.zone) { carry = null; return true; }
      var hz1 = cur.zone;
      if (h.isLight(it) && h[HEADZ[hz1].get]()) return equipFrom(from, it, function (src) { return h.equipGear(it, src); });
      if (!headIs(hz1, it)) return false;
      return equipFrom(from, it, function (src) { return h[HEADZ[hz1].eq](it, src); });
    }
    if (cur.zone === 'gear') { // put a carried flashlight down on FLASHLIGHT: equip it
      if (from === 'gear') { carry = null; return true; }
      if (!h.isLight(it)) return false;
      return equipFrom(from, it, function (src) { return h.equipGear(it, src); });
    }
    if (cur.zone === 'hand') { // a weapon onto a WEAPON slot takes it in hand there; ammo favours that kind (R396 a)
      if (from === 'hand') { if (carry.slot === cur.x) { carry = null; return true; } return false; }
      if (it.kind === 'ammo') {
        if (from === 'box') { if (!Loot.take(box, it)) return false; if (!InvRules.autoAdd(inv, it, L.stackLimit)) { Loot.put(box, it); h.full(); return false; } }
        h.loadAmmo(it, cur.x); carry = null; return true;
      }
      if (it.kind !== 'weapon') return false;
      var slot = cur.x;
      return equipFrom(from, it, function (src) { return h.weaponToSlot(it, slot, src); });
    }
    if (from === 'armour' || from === 'hand' || from === 'gear' || headZ(from)) { // an armour, helmet, weapon or flashlight carried off its slot: into your grid at the highlight, else the floor is hold B
      if (cur.zone !== 'grid' || !InvRules.canPlace(inv, it, cur.x, cur.y, carry.rot)) return false;
      var to = { x: cur.x, y: cur.y, rot: carry.rot };
      if (!(from === 'armour' ? h.unequipArmour(to) : from === 'gear' ? h.unequipGear(to) : headZ(from) ? h[HEADZ[from].un](to) : h.stowWeapon(carry.slot, to))) return false;
      carry = null; return true;
    }
    var inCase = cur.zone === 'case' && cs, inWorn = cur.zone === 'worn' && wg();
    if (cur.zone === 'case' && !cs) return false;
    if (cur.zone === 'worn' && !wg()) return false;
    if (!dropInto(inCase ? cs.inner : inWorn ? wg() : inv, inCase ? cs : inWorn ? inv.worn : null, it, from, cur.x, cur.y, carry.rot, cur.x, cur.y)) return false;
    carry = null; return true;
  }

  // The highlight, the carried item's ghost and where it would land, and the B hold fill
  function drawCursor(fill) {
    var c = $('padCursor'), g = $('padGhost'), hl = $('invHl');
    if (Input.device() !== 'pad' || !open) { c.style.display = 'none'; g.style.display = 'none'; return; }
    var t = curTarget();
    if (!t) { c.style.display = 'none'; return; }
    c.style.display = 'block';
    c.style.left = t.l + 'px'; c.style.top = t.t + 'px'; c.style.width = t.w + 'px'; c.style.height = t.h + 'px';
    $('padFill').style.width = fill * 100 + '%';
    if (carry) {
      var s = InvRules.size(carry.item, carry.rot);
      if (!g._for || g._for !== carry.item || g._rot !== carry.rot) {
        g.innerHTML = ''; var e = itemEl(carry.item, s.w, s.h); e.style.position = 'static'; g.appendChild(e); g._for = carry.item; g._rot = carry.rot;
      }
      g.style.display = 'block'; g.style.left = t.l + 6 + 'px'; g.style.top = t.t + 6 + 'px';
      var chl = caseHl(), whl = $('invWornHl');
      if (chl && !drag) chl.style.display = 'none';
      if (whl && !drag) whl.style.display = 'none';
      if ((t.zone === 'grid' || (t.zone === 'case' && cs) || (t.zone === 'worn' && wg())) && !drag) {
        var ic = t.zone === 'case', iw = t.zone === 'worn';
        showHl(ic ? chl : iw ? whl : hl, ic ? cs.inner : iw ? wg() : inv, ic ? cs : iw ? inv.worn : null, ic ? ccell : iw ? wcell : cell, carry.item, cur.x, cur.y, carry.rot, cur.x, cur.y);
        if (ic || iw) hl.style.display = 'none';
      } else if (!drag) hl.style.display = 'none';
      $('invBox').classList.toggle('drop', carry.from === 'inv' && t.zone === 'box');
      if (!drag) { // the slot under the highlight shows whether the carried item can go there
        clearSlotMarks();
        var ci = carry.item, sel = headZ(t.zone) ? $(HEADZ[t.zone].el) : t.zone === 'gear' ? $('invGearSlot') : t.zone === 'bag' ? $('invBagSlot') : t.zone === 'armour' ? $('invArmourSlot') : t.zone === 'hand' ? $('invWeapon' + t.x) : t.zone === 'quick' ? $('invQuick' + t.x) : null;
        var same0 = carry.from === t.zone && ((t.zone !== 'hand' && t.zone !== 'quick') || carry.slot === t.x), hw0 = t.zone === 'hand' ? h.hands()[t.x] : null;
        var good = headZ(t.zone) ? headIs(t.zone, ci) || (h.isLight(ci) && !!h[HEADZ[t.zone].get]()) : t.zone === 'gear' ? h.isLight(ci) : t.zone === 'bag' ? InvRules.wearable(ci) : t.zone === 'armour' ? h.isArmour(ci) : t.zone === 'quick' ? InvRules.quickOk(ci) && !equipped(carry.from) : ci.kind === 'weapon' || (ci.kind === 'ammo' && hw0 && hw0.ammo === ci.family && !!CONFIG.ammoKinds[hw0.ammo]);
        if (sel && !same0) sel.classList.add(good ? 'ok' : 'bad');
      }
    } else {
      g.style.display = 'none'; g._for = null;
      if (!drag) clearSlotMarks();
      if (!drag) { hl.style.display = 'none'; if ($('invWornHl')) $('invWornHl').style.display = 'none'; }
      $('invBox').classList.remove('drop');
    }
  }

  // The green / red landing box in grid g (owner: its Storage item, or null) for item it at x, y; merges and drops onto a Storage item show its box
  function showHl(el, g, owner, c, it, x, y, rot, cx, cy) {
    var s = InvRules.size(it, rot), onto = InvRules.itemAt(g, cx, cy);
    var merge = onto && onto !== it && InvRules.stackable(it, onto), into = !merge && onto && onto !== it && onto.inner;
    var ok = (!owner || InvRules.canHold(owner, it)) && (merge || (into ? InvRules.canHold(onto, it) : InvRules.canPlace(g, it, x, y, rot)));
    var ts = merge ? { w: 1, h: 1 } : into ? InvRules.size(onto) : s, tx = merge || into ? onto.x : x, ty = merge || into ? onto.y : y;
    el.style.display = 'block'; el.classList.remove('ok', 'bad'); el.classList.add(ok ? 'ok' : 'bad'); // 2026-11-28: keeps a case panel's invCaseHlC class
    el.style.left = tx * c + 'px'; el.style.top = ty * c + 'px'; el.style.width = ts.w * c + 'px'; el.style.height = ts.h * c + 'px';
  }

  // Per frame: search progress, med use bar
  function frame(use) {
    if (!open) return;
    var f = $('invSearchFill');
    if (f && box) f.style.width = Math.min(1, box.t / (CONFIG.loot.revealInterval / (CONFIG.stats && CONFIG.stats.fx ? CONFIG.stats.fx.lootMul : 1))) * 100 + '%';
    $('invUse').textContent = use ? 'Using med... ' + Math.ceil(use.left * 10) / 10 + ' s' : '';
  }

  // ---- Drag and drop ----
  // 2026-11-25 (Laurent): an item moved to another grid spot, another grid or a slot plays its own sound (Sfx.item 'move').
  // spotOf: where it is (which grid or list, cell, turn, count); moving(it, fn): runs fn with the generic swap / pickup /
  // thunk sounds held back, then plays the item's move sound if its spot changed, else lets the held ones play. Dropped on
  // the floor (the thunk), only the floor's sound plays.
  function spotOf(it) {
    var G = [['inv', inv], ['worn', wg()], ['stash', st], ['box', box]].concat(cases.map(function (c, i) { return ['case' + i, c.inner]; }));
    for (var i = 0; i < G.length; i++) if (G[i][1] && G[i][1].items && G[i][1].items.indexOf(it) >= 0) return G[i][0] + ':' + it.x + ',' + it.y + ',' + (it.rot ? 1 : 0) + ',' + (it.count || 0);
    var q = inv && inv.quick ? inv.quick.indexOf(it) : -1;
    if (q >= 0) return 'quick:' + q + ',' + (it.count || 0);
    return 'other:' + it.x + ',' + it.y + ',' + (it.count || 0);
  }
  function moving(it, fn) {
    if (!window.Sfx || !Sfx.hush || !it) return fn();
    var was = spotOf(it), held;
    Sfx.hush();
    try { fn(); } finally { held = Sfx.unhush(); }
    if (spotOf(it) !== was && held.indexOf('thunk') < 0) Sfx.item('move', it); else Sfx.replay(held);
  }
  // 2026-11-27 (Laurent): splitting a stack. Ctrl-drag carries the stack and asks how many when it is dropped (default
  // CONFIG.inventory.split.share of it); a Ctrl-click without moving is the transfer (xfer). Was Shift-drag (half) and Alt-drag (ask).
  // The part split off goes to the first free stash spot and is dragged (or dropped) from there like any stash item; a drop that
  // goes nowhere puts it back on the stack it came from (splitEnd).
  var splitPend = null, splitAsk = null; // splitPend: a shift press on a stack, waiting to see if it drags; splitAsk: the how-many box up
  // 2026-11-27 (Laurent: "Yes, everywhere"): every grid of the inventory screen (your grid, the worn bag, an open case, the stash) and
  // an open container's list. splitGrid: the grid an item from there sits in (null for a container: a list, no spots)
  function splitGrid(from, it) { var hc = from === 'case' ? (it && caseHolding(it)) || cs : null; return from === 'inv' ? inv : from === 'worn' ? wg() : from === 'case' ? (hc && hc.inner) : from === 'stash' ? st : null; }
  function splitHas(it, from) { var g = from === 'box' ? box : splitGrid(from, it); return !!g && g.items.indexOf(it) >= 0; }
  function splitOk(it, from) {
    var SP = CONFIG.inventory.split || {};
    return SP.on !== false && ['inv', 'worn', 'case', 'stash', 'box'].indexOf(from) >= 0 && splitHas(it, from) && !!InvRules.stackKey(it) && it.count > 1;
  }
  function plainEv(e) { return { button: 0, clientX: e.clientX, clientY: e.clientY, preventDefault: function () {} }; }
  // n off stack it, as a new stack in the first free spot of the same grid (in a container: put in with the others); returns the part, or null (no room)
  function splitOff(it, n, from) {
    var part = Object.assign({}, it, { uid: LootRules.newUid(), count: n, x: -1, y: -1 });
    if (from === 'box') { it.count -= n; Loot.put(box, part); part._splitAt = { from: it, box: true }; return part; }
    var g = splitGrid(from, it), spot = g && InvRules.findSpot(g, part);
    if (!spot) { toast(from === 'stash' ? 'STASH FULL' : 'NO ROOM TO SPLIT'); deny(); return null; }
    it.count -= n;
    InvRules.place(g, part, spot.x, spot.y, spot.rot);
    part._splitAt = { from: it, x: spot.x, y: spot.y };
    return part;
  }
  function splitUndo(part, from) { var src = part._splitAt.from; src.count += part.count; if (from === 'box') Loot.take(box, part); else InvRules.remove(splitGrid(from, part), part); }
  // The Ctrl-drag of a stack dropped: ask how many (1 .. the whole stack), then drop that many where it was let go
  function splitAskShow(d, e) {
    var it = d.item, from = d.from, at = { clientX: e.clientX, clientY: e.clientY }, rot = d.rot;
    var box = document.createElement('div'); box.id = 'invSplitAsk';
    var def = Math.max(1, Math.floor(it.count * ((CONFIG.inventory.split || {}).share || 0.5)));
    box.innerHTML = '<div class="t">SPLIT HOW MANY?</div><input type="range" min="1" max="' + it.count + '" value="' + def + '">' +
      '<div class="r"><input type="number" min="1" max="' + it.count + '" value="' + def + '"><span>/ ' + it.count + '</span></div>' +
      '<div class="b"><button data-k="ok">OK</button><button data-k="no">CANCEL</button></div>';
    document.body.appendChild(box);
    var bw = 200, bh = 120;
    box.style.left = Math.max(4, Math.min(window.innerWidth - bw - 4, e.clientX + 12)) + 'px';
    box.style.top = Math.max(4, Math.min(window.innerHeight - bh - 4, e.clientY - 20)) + 'px';
    var rng = box.querySelector('input[type=range]'), num = box.querySelector('input[type=number]');
    function val() { var v = Math.round(+num.value); return Math.max(1, Math.min(it.count, isFinite(v) ? v : def)); }
    rng.oninput = function () { num.value = rng.value; };
    num.oninput = function () { rng.value = val(); };
    function done(ok) {
      if (!splitAsk) return;
      splitAsk = null; box.remove(); document.removeEventListener('mousedown', outside, true);
      window.removeEventListener('keydown', keys, true); window.removeEventListener('keyup', keysUp, true);
      if (!ok || !open || !splitHas(it, from)) { render(); return; }
      var n = Math.min(val(), it.count), item = it, split = null;
      if (n < it.count) { var part = splitOff(it, n, from); if (!part) { render(); return; } item = part; split = part._splitAt; delete part._splitAt; }
      drag = { item: item, from: from, rot: rot, x0: at.clientX, y0: at.clientY, moved: true, last: at, ghost: document.createElement('div'), split: split };
      onUp(at);
    }
    function outside(ev) { if (!box.contains(ev.target)) done(false); }
    box.onmousedown = function (ev) { ev.stopPropagation(); };
    // keys while the box is up: on the window, capture, so they come before the HUB's Esc (which closes the menu) and the game's keys
    function keys(ev) {
      if (ev.key === 'Enter') { ev.preventDefault(); ev.stopImmediatePropagation(); done(true); }
      else if (ev.key === 'Escape') { ev.preventDefault(); ev.stopImmediatePropagation(); done(false); }
      else if (box.contains(ev.target)) ev.stopImmediatePropagation(); // typing a number is not a game key
    }
    function keysUp(ev) { if (box.contains(ev.target)) ev.stopImmediatePropagation(); }
    window.addEventListener('keydown', keys, true); window.addEventListener('keyup', keysUp, true);
    box.querySelector('[data-k=ok]').onclick = function () { done(true); };
    box.querySelector('[data-k=no]').onclick = function () { done(false); };
    setTimeout(function () { document.addEventListener('mousedown', outside, true); }, 0);
    splitAsk = { done: done };
    num.focus(); num.select();
  }
  // After the drop: the split part still where it was made (not dropped there on purpose) goes back on its stack
  function splitEnd(d, e) {
    var sp = d && d.split; if (!sp) return;
    var part = d.item, from = d.from;
    if (sp.box) { // a container: still in it after the drop (dropped nowhere, or back on the container) goes back on its stack
      if (!box || box.items.indexOf(part) < 0 || box.items.indexOf(sp.from) < 0) return;
      InvRules.merge(part, sp.from, CONFIG.loot.stackLimit); if (part.count <= 0) Loot.take(box, part);
      return;
    }
    var g = splitGrid(from, sp.from); if (!g) return;
    var spotFn = { inv: gridSpot, worn: wornSpot, 'case': caseSpot, stash: stashSpot }[from], ssp = spotFn ? spotFn(e, d) : { inside: false };
    if (g.items.indexOf(part) < 0 || part.x !== sp.x || part.y !== sp.y) return; // moved, merged or dropped
    if (d.moved && ssp.inside && ssp.x === sp.x && ssp.y === sp.y) return; // put down on its own spot
    if (g.items.indexOf(sp.from) >= 0) { InvRules.merge(part, sp.from, CONFIG.loot.stackLimit); if (part.count <= 0) InvRules.remove(g, part); }
  }
  // 2026-11-27 (Laurent): Alt-click equips; Ctrl-click transfers (xfer); Ctrl-drag a stack splits it (asks how many on the drop),
  // Ctrl-drag anything else is a plain drag. Shift is no longer an inventory modifier.
  function startDrag(e, it, from, slot) {
    if (splitAsk) return; // the how-many box is up
    if (e.button === 0 && !drag && e.altKey) { e.preventDefault(); if (!shopOn()) equipFrom(it, from); return; }
    if (e.button === 0 && !drag && e.ctrlKey) { e.preventDefault(); splitPend = { e: e, it: it, from: from, slot: slot, split: splitOk(it, from) }; return; } // a click transfers, a drag splits (onMove / onUp)
    startDragRun(e, it, from, slot);
  }
  // Ctrl-click: the transfer. Your grids -> the stash (HUB) or the open container (or case / worn bag, as before);
  // the stash or a container -> your loadout (toChar); an equipment or quick slot: as a plain click (off the slot into your grid)
  function xfer(it, from, slot, e) {
    if (st && (from === 'inv' || from === 'worn' || from === 'case')) { toStash(from, it); h.changed(); render(); return; }
    if (from === 'stash') { stashToInv(it); return; }
    if (from === 'box') { boxToChar(it); return; }
    if (from === 'inv' || from === 'worn' || from === 'case') { startDragRun(Object.assign(plainEv(e), { xfer: true }), it, from, slot); return; }
    startDragRun(plainEv(e), it, from, slot); onUpRun(plainEv(e));
  }
  // An item in no grid into your loadout: a grenade to a free quick slot first, then your grid, then the worn bag. True if it went in.
  function toChar(it) {
    var L = CONFIG.loot.stackLimit, Q = inv.quick || [];
    if (typeof GrenadeRules !== 'undefined' && GrenadeRules.kind(CONFIG.grenades, it))
      for (var i = 0; i < Q.length; i++) if (!Q[i] && h.quickPut(it, i, 'box')) return true;
    if (InvRules.autoAdd(inv, it, L)) return true;
    return !!(wg() && InvRules.canHold(inv.worn, it) && InvRules.autoAdd(wg(), it, L));
  }
  // 2026-12-01 (Laurent: "a take all button at the bottom of container's loot grid"): every item found so far, in order, as a click
  // on each (a weapon to a free hand slot, a grenade to a free quick slot, then your grid, then the worn bag); stops at the first
  // that does not fit (INVENTORY FULL), the rest stay in the container
  function takeAll() {
    if (!open || !box || drag || carry || shopOn()) return;
    var got = 0, L = CONFIG.loot.stackLimit;
    var found = box.items.slice(0, box.revealed);
    for (var i = 0; i < found.length; i++) {
      var it = found[i];
      if (!Loot.take(box, it)) continue;
      if (!h.take(it) && !toChar(it)) { Loot.put(box, it); h.full(); break; }
      got++;
    }
    if (got && window.Sfx && Sfx.pickup) Sfx.pickup();
    h.changed(); render();
  }
  function boxToChar(it) {
    if (!box || !Loot.take(box, it)) return;
    if (!h.take(it) && !toChar(it)) { Loot.put(box, it); h.full(); }
    h.changed(); render();
  }
  // 2026-11-27 (Laurent: "Double clicking a gear/weapon/attachment in inventory equips it"): what a double-click equips. Not meds or
  // Rations (Alt-click still uses those), not a case or bag (a double-click opens it), not what is already on an equipment slot
  function dblEquips(it, from) {
    if (['inv', 'worn', 'case', 'stash', 'box'].indexOf(from) < 0 || usable(it) || handUse(it)) return false;
    return it.kind === 'weapon' || h.isArmour(it) || !!headOf(it) || h.isLight(it) || InvRules.wearable(it) || !!(h.isAttach && h.isAttach(it));
  }
  // An attachment goes on the weapon in hand first, then the other weapon slots (the first it fits); the rest as Alt-click
  function dblEquip(it, from) {
    if (!(h.isAttach && h.isAttach(it)) || h.isLight(it)) { equipFrom(it, from); return; } // a gun flashlight goes where Alt-click puts it
    var hs = h.hands() || [], order = [];
    hs.forEach(function (w, k) { if (w.active) order.unshift(k); else order.push(k); });
    for (var n = 0; n < order.length; n++) if (attOk(it, order[n])) { dropAttach({ item: it, from: from }, { slot: order[n] }); h.changed(); render(); return; }
    toast(hs.length ? 'IT FITS NO WEAPON IN HAND' : 'NO WEAPON IN HAND'); deny();
  }
  // Alt-click: on its equipment slot (the same rules as dropping it there); a med, Batteries or a Ration is used (from your grid or the worn bag)
  function equipFrom(it, from) {
    if (['inv', 'worn', 'case', 'stash', 'box', 'kc'].indexOf(from) < 0) { deny(); return; }
    if (usable(it)) { if ((from === 'inv' || from === 'worn') && h.use(it)) render(); else deny(); return; }
    if (handUse(it)) { if (!((from === 'inv' || from === 'worn') && handIt(it, from))) deny(); return; } // 2026-11-28 (R1876): in hand (the inventory closes)
    var fn = null, wornOut = false; // wornOut: from the worn bag it is taken out first (as the drops on those slots do)
    if (it.kind === 'weapon') {
      if (from === 'inv' && h.equip(it)) { h.changed(); render(); return; } // a free slot, or swap with the one in hand
      // the hands list is packed (slot i = entry i): the same weapon swaps in its own slot (no two of one kind), else the next free slot, else the one in hand
      var hs = h.hands() || [], nSlots = document.querySelectorAll('#invRight .eqBox[data-slot]').length || 2, same = -1, act = 0;
      hs.forEach(function (w, k) { if (w.id === it.weapon) same = k; if (w.active) act = k; });
      var ws = same >= 0 ? same : hs.length < nSlots ? hs.length : act; fn = function (x, src) { return h.weaponToSlot(x, ws, src); };
    }
    else if (h.isArmour(it)) fn = h.equipArmour;
    else if (headOf(it)) { fn = h[HEADZ[headOf(it)].eq]; wornOut = true; }
    else if (h.isLight(it)) fn = h.equipGear;
    else if (InvRules.isWallet(it)) { fn = h.equipWallet; wornOut = true; } // 2026-11-28: the KEYCARDS slot
    else if (InvRules.wearable(it)) { fn = h.equipBag; wornOut = true; }
    if (!fn) { deny(); return; }
    if (from === 'box') { if (Loot.take(box, it) && !fn(it, 'box')) Loot.put(box, it); }
    else if (from === 'case' || from === 'stash' || from === 'kc' || (from === 'worn' && wornOut)) { var x = it.x, y = it.y, r = it.rot; if (takeOut(from, it) && !fn(it, 'box')) putBack(from, it, x, y, r); }
    else fn(it, 'inv');
    h.changed(); render();
  }
  // Delete (rebindable: DISCARD ITEM) over an item: it drops on the floor, as when dragged outside the panels. Not with the stash open (no floor).
  function discardKey(code) { return typeof Keybinds !== 'undefined' && Keybinds.codes ? Keybinds.codes('discardItem').indexOf(code) >= 0 : code === 'Delete'; }
  function discardHover() {
    var at = hover, it = at.item;
    if (st) { toast('NOTHING CAN BE DROPPED HERE'); deny(); return; }
    if (at.from === 'box') { if (Loot.take(box, it)) h.discard(it); }
    else if (at.from === 'case' || at.from === 'worn' || at.from === 'kc') { if (takeOut(at.from, it)) h.discard(it); }
    else if (at.from === 'inv') h.discard(it);
    else return;
    hover = null; h.changed(); render();
  }
  function startDragRun(e, it, from, slot) {
    if (e.button !== 0) return;
    e.preventDefault();
    if (st && e.xfer && (from === 'inv' || from === 'worn' || from === 'case')) { toStash(from, it); h.changed(); render(); return; } // HUB H3: into the stash
    if (from === 'stash' && e.xfer) { stashToInv(it); return; }
    if (from === 'inv' && e.xfer && box) { // quick move into the container
      InvRules.remove(inv, it); Loot.put(box, it); h.changed(); render(); return;
    }
    if (from === 'inv' && e.xfer && cs) { // R403: no container open: quick move into the open case
      if (!InvRules.canHold(cs, it)) deny();
      else { var ox = it.x, oy = it.y, orr = it.rot; InvRules.remove(inv, it); if (!InvRules.autoAdd(cs.inner, it, CONFIG.loot.stackLimit)) { InvRules.place(inv, it, ox, oy, orr); toast('CASE FULL'); deny(); } }
      h.changed(); render(); return;
    }
    if (from === 'inv' && e.xfer && wg()) { // R420: no container or case open: quick move into the worn grid
      if (!InvRules.canHold(inv.worn, it)) deny();
      else { var wx0 = it.x, wy0 = it.y, wr0 = it.rot; InvRules.remove(inv, it); if (!InvRules.autoAdd(wg(), it, CONFIG.loot.stackLimit)) { InvRules.place(inv, it, wx0, wy0, wr0); toast(inv.worn.name.toUpperCase() + ' IS FULL'); deny(); } }
      h.changed(); render(); return;
    }
    if (from === 'worn' && e.xfer) { // R420: out of the worn grid: into the open container, else your grid
      if (box) { takeOut('worn', it); Loot.put(box, it); }
      else { var sp0 = InvRules.findSpot(inv, it); if (sp0) { takeOut('worn', it); InvRules.place(inv, it, sp0.x, sp0.y, sp0.rot); } else h.full(); }
      h.changed(); render(); return;
    }
    if (from === 'case' && e.xfer) { // R403: out of the case: into the open container, else your grid
      if (box) { takeOut('case', it); Loot.put(box, it); }
      else { var cx0 = it.x, cy0 = it.y, cr0 = it.rot; takeOut('case', it); if (!InvRules.autoAdd(inv, it, CONFIG.loot.stackLimit)) { putBack('case', it, cx0, cy0, cr0); h.full(); } }
      h.changed(); render(); return;
    }
    drag = { item: it, from: from, slot: slot, rot: from !== 'box' && from !== 'hand' ? it.rot : false, x0: e.clientX, y0: e.clientY, moved: false, last: e };
    var s = InvRules.size(it, drag.rot);
    var gh = itemEl(it, s.w, s.h); gh.id = 'invGhost'; gh.title = '';
    document.body.appendChild(gh); drag.ghost = gh;
    onMove(e);
    render();
  }
  function ghostSize() {
    var s = InvRules.size(drag.item, drag.rot);
    drag.ghost.style.width = s.w * cell - 4 + 'px'; drag.ghost.style.height = s.h * cell - 4 + 'px';
  }
  function gridSpot(e, d) {
    d = d || drag;
    var r = $('invGrid').getBoundingClientRect(), s = InvRules.size(d.item, d.rot);
    var inside = !topAt(e) && e.clientX >= r.left && e.clientX < r.right && e.clientY >= r.top && e.clientY < r.bottom;
    return { inside: inside, x: Math.round((e.clientX - r.left) / cell - s.w / 2), y: Math.round((e.clientY - r.top) / cell - s.h / 2),
      cx: Math.floor((e.clientX - r.left) / cell), cy: Math.floor((e.clientY - r.top) / cell) };
  }
  function overBox(e) {
    if (!box) return false;
    return topAt(e) === $('invBox');
  }
  // 2026-11-18: the floating panel (container or case) on top under the pointer, or null. They can sit over the inventory
  // panel and over each other, so a drop goes to what you see on top.
  function topAt(e) {
    var best = null, bz = -1;
    ['invBox'].concat(caseAt.map(function (c, n) { return c ? cid(n) : null; })).forEach(function (id) { // 2026-11-28: every open case panel
      var p = id && $(id);
      if (!p || p.classList.contains('hidden') || !p.classList.contains('float') || !overRect(p, e)) return;
      var z = +p.style.zIndex || 0;
      if (z >= bz) { best = p; bz = z; } // same z: the container wins (later on the page, drawn on top)
    });
    return best;
  }
  function overRect(el, e) {
    var r = el.getBoundingClientRect();
    return e.clientX >= r.left && e.clientX < r.right && e.clientY >= r.top && e.clientY < r.bottom;
  }
  function overPanel(e) {
    return Array.prototype.some.call(document.querySelectorAll('#inv .invPanel'), function (p) {
      if (p.classList.contains('hidden')) return false;
      var r = p.getBoundingClientRect();
      return e.clientX >= r.left && e.clientX < r.right && e.clientY >= r.top && e.clientY < r.bottom;
    });
  }
  // R396 a, R411: the weapon slot under the pointer (its index), or -1
  function overHand(e) {
    var els = document.querySelectorAll('#invRight .eqBox[data-slot]');
    if (topAt(e)) return -1;
    for (var i = 0; i < els.length; i++) { var r = els[i].getBoundingClientRect();
      if (e.clientX >= r.left && e.clientX < r.right && e.clientY >= r.top && e.clientY < r.bottom) return +els[i].getAttribute('data-slot'); }
    return -1;
  }
  function onMove(e) {
    if (movePanel(e)) return; // 2026-11-18: a panel dragged by its title bar
    if (splitPend && e && Math.abs(e.clientX - splitPend.e.clientX) + Math.abs(e.clientY - splitPend.e.clientY) > 4) { // 2026-11-27: Ctrl-drag: a stack is carried whole and asks how many on the drop; anything else is a plain drag
      var spd = splitPend; splitPend = null; startDragRun(plainEv(spd.e), spd.it, spd.from, spd.slot);
      if (spd.split && drag && drag.item === spd.it) drag.ask = true;
    }
    if (!drag || !e) return;
    drag.last = e;
    if (!drag.moved && Math.abs(e.clientX - drag.x0) + Math.abs(e.clientY - drag.y0) > 4) { drag.moved = true; if (window.Sfx && Sfx.item) Sfx.item('pickup', drag.item); } // 2026-11-25 (Laurent, R1478): grabbing it in the grid plays its pickup sound as it lifts (not on a bare click or the Dossier double-click)
    var s = InvRules.size(drag.item, drag.rot), gh = drag.ghost, gc = caseSpot(e).inside ? ccell : wornSpot(e).inside ? wcell : stashSpot(e).inside ? scell : cell; // over the case or worn grid: the ghost takes its cell size
    gh.style.width = s.w * gc - 4 + 'px'; gh.style.height = s.h * gc - 4 + 'px';
    gh.style.left = e.clientX - s.w * gc / 2 + 'px'; gh.style.top = e.clientY - s.h * gc / 2 + 'px';
    var sp = gridSpot(e), hl = $('invHl');
    if (sp.inside) showHl(hl, inv, null, cell, drag.item, sp.x, sp.y, drag.rot, sp.cx, sp.cy);
    else hl.style.display = 'none';
    var cp = caseSpot(e); hideCaseHls();
    if (cp.inside) showHl(caseHl(), cs.inner, cs, ccell, drag.item, cp.x, cp.y, drag.rot, cp.cx, cp.cy);
    stashEdge(e); // 2026-11-21: near the stash's top or bottom edge while dragging, it scrolls
    var ssp0 = stashSpot(e), shl = $('invStashHl');
    if (ssp0.inside) showHl(shl, st, null, scell, drag.item, ssp0.x, ssp0.y, drag.rot, ssp0.cx, ssp0.cy); else if (shl) shl.style.display = 'none';
    var wp = wornSpot(e), whl = $('invWornHl');
    if (wp.inside) showHl(whl, wg(), inv.worn, wcell, drag.item, wp.x, wp.y, drag.rot, wp.cx, wp.cy); else if (whl) whl.style.display = 'none';
    var kp = kcSpot(e), khl = $('invKcHl'); // 2026-11-28: the worn wallet's grid
    if (kp.inside) showHl(khl, kg(), inv.wallet, cell, drag.item, kp.x, kp.y, drag.rot, kp.cx, kp.cy); else if (khl) khl.style.display = 'none';
    var ks0 = $('invKeySlot'); if (ks0) { var okk = drag.from !== 'keys' && overKeys(e), good = InvRules.isWallet(drag.item) || (InvRules.isKeycard(drag.item) && !!kg()); ks0.classList.toggle('ok', okk && good); ks0.classList.toggle('bad', okk && !good); }
    $('invBox').classList.toggle('drop', (drag.from === 'inv' || drag.from === 'case' || drag.from === 'worn' || drag.from === 'quick') && overBox(e));
    $('inv').classList.toggle('discard', (drag.from === 'inv' || drag.from === 'quick' || equipped(drag.from) || drag.from === 'case' || drag.from === 'worn' || drag.from === 'attach' || drag.from === 'dsBat' || drag.from === 'dsHead') && floorOk(e));
    clearSlotMarks();
    var hs = drag.from !== 'hand' ? overHand(e) : -1, hel = hs >= 0 ? $('invWeapon' + hs) : null;
    if (hel) { var hw = h.hands()[hs], di = drag.item; hel.classList.add(di.kind === 'ammo' ? (hw && hw.ammo === di.family && CONFIG.ammoKinds[hw.ammo] ? 'ok' : 'bad') : di.kind === 'weapon' ? 'ok' : h.isAttach(di) ? (attOk(di, hs) ? 'ok' : 'bad') : 'bad'); }
    var oa0 = drag.from !== 'attach' ? overAtt(e) : null; // 2026-11-17: an attachment over a weapon's attachment box
    if (oa0) { var ael = document.querySelector('#invRight .attBox[data-wslot="' + oa0.w + '"][data-att="' + oa0.att + '"]'); if (ael) ael.classList.add((isBat(drag.item) ? !!lightAt(e, drag) : attOk(drag.item, oa0.w, oa0.att)) ? 'ok' : 'bad'); }
    var gs = $('invGearSlot'); if (gs) { var og = drag.from !== 'gear' && overGear(e), gok = h.isLight(drag.item) || (isBat(drag.item) && !!h.gear()); gs.classList.toggle('ok', og && gok); gs.classList.toggle('bad', og && !gok); }
    if (typeof Dossier !== 'undefined' && Dossier.markBattery) Dossier.markBattery(e, isBat(drag.item)); // 2026-11-22: a battery over the Dossier's battery slot
    if (typeof Dossier !== 'undefined' && Dossier.markAtt) Dossier.markAtt(e, function (a) { return dsAttOk(drag.item, a); }); // 2026-11-22: an attachment over a weapon Dossier's slot
    var bs0 = $('invBagSlot'); if (bs0) { var ob = drag.from !== 'bag' && overBag(e); bs0.classList.toggle('ok', ob && InvRules.wearable(drag.item)); bs0.classList.toggle('bad', ob && !InvRules.wearable(drag.item)); }
    var qs0 = overQuick(e), qel = qs0 >= 0 && !(drag.from === 'quick' && drag.slot === qs0) ? $('invQuick' + qs0) : null; // 2026-11-16
    if (qel) qel.classList.add(InvRules.quickOk(drag.item) && !equipped(drag.from) ? 'ok' : 'bad');
    Object.keys(HEADZ).forEach(function (z) { var he = headZ(z) && $(HEADZ[z].el); if (!he) return; var oh = drag.from !== z && overEl(he, e), gd = headIs(z, drag.item) || (h.isLight(drag.item) && !!h[HEADZ[z].get]()); he.classList.toggle('ok', oh && gd); he.classList.toggle('bad', oh && !gd); }); // 2026-11-21
    var as0 = $('invArmourSlot'); if (as0) { var oa = drag.from !== 'armour' && overArmour(e); as0.classList.toggle('ok', oa && h.isArmour(drag.item)); as0.classList.toggle('bad', oa && !h.isArmour(drag.item)); }
  }
  function clearSlotMarks() { Array.prototype.forEach.call(document.querySelectorAll('#inv .eqBox, #inv .attBox'), function (b0) { b0.classList.remove('ok', 'bad'); }); }
  function onUp(e) { // 2026-11-25: the drop runs inside moving() (the item's move sound)
    if (splitPend) { var sp0 = splitPend; splitPend = null; moving(sp0.it, function () { xfer(sp0.it, sp0.from, sp0.slot, sp0.e); }); return; } // a Ctrl-click: the transfer
    if (drag && drag.ask && !panelDrag) { // 2026-11-27: the alt-drag let go: put the stack down where it was and ask how many
      var da = drag; drag = null;
      da.ghost.remove(); $('invHl').style.display = 'none'; $('invBox').classList.remove('drop'); $('inv').classList.remove('discard');
      hideCaseHls(); ['invWornHl', 'invKcHl', 'invStashHl'].forEach(function (id) { if ($(id)) $(id).style.display = 'none'; });
      clearSlotMarks(); render();
      if (da.moved) splitAskShow(da, e);
      return;
    }
    if (!drag || panelDrag) { onUpRun(e); return; }
    var it = drag.item, d0 = drag; moving(it, function () { onUpRun(e); splitEnd(d0, e); });
    if (d0.split) { h.changed(); render(); }
  }
  // 2026-11-27 (Laurent: "being able to move gear from inventory to anywhere, even into a storage item"): an item dragged off an
  // equipment slot (FLASHLIGHT, ARMOUR, HEADGEAR, BAG, a WEAPON slot) dropped on a Storage item in any grid (yours, the worn bag's,
  // an open case's, the stash's) goes inside it; into an open case at that spot; onto the container, into it. Grid spots, the
  // stash and the floor stay with the slot's own code below. True when it handled the drop.
  function slotOff(d) {
    if (d.from === 'gear') return h.unequipGear;
    if (d.from === 'armour') return h.unequipArmour;
    if (d.from === 'bag') return h.unequipBag;
    if (d.from === 'keys') return h.unequipWallet;
    if (headZ(d.from)) return h[HEADZ[d.from].un];
    if (d.from === 'hand') return function (to) { return h.stowWeapon(d.slot, to); };
    return null;
  }
  function slotAnywhere(e, d, ssp) {
    var un = d.moved ? slotOff(d) : null, it = d.item; if (!un || !it) return false;
    var sp = gridSpot(e, d), cp = caseSpot(e, d), wp = wornSpot(e, d);
    function bagAt(g, x, y) { var o = g ? InvRules.itemAt(g, x, y) : null; return o && o !== it && o.inner ? o : null; }
    var bag = ssp.inside ? bagAt(st, ssp.cx, ssp.cy) : sp.inside ? bagAt(inv, sp.cx, sp.cy) : cp.inside ? bagAt(cs.inner, cp.cx, cp.cy) : wp.inside ? bagAt(wg(), wp.cx, wp.cy) : null;
    var inOwn = d.from === 'bag' && (wp.inside || (bag && InvRules.contains(it.inner, bag)) || (cp.inside && cs && InvRules.contains(it.inner, cs))); // the worn bag into itself
    if (inOwn) { deny(); return true; }
    var place;
    if (bag) {
      if (!InvRules.canHold(bag, it)) { deny(); if (InvRules.onlyLabel(bag)) toast(InvRules.onlyLabel(bag)); return true; }
      if (!InvRules.findSpot(bag.inner, it)) { deny(); toast(bag.name.toUpperCase() + ' IS FULL'); return true; }
      place = function (x) { return InvRules.autoAdd(bag.inner, x, CONFIG.loot.stackLimit); };
    } else if (cp.inside) {
      if (!InvRules.canHold(cs, it)) { deny(); if (InvRules.onlyLabel(cs)) toast(InvRules.onlyLabel(cs)); return true; }
      if (!InvRules.canPlace(cs.inner, it, cp.x, cp.y, d.rot)) { deny(); return true; }
      place = function (x) { return InvRules.place(cs.inner, x, cp.x, cp.y, d.rot); };
    } else if (box && overBox(e)) place = function (x) { Loot.put(box, x); return true; };
    else return false;
    if (!un({ fn: place })) deny(); else if (bag && window.Sfx && Sfx.pickup) Sfx.pickup();
    return true;
  }
  function onUpRun(e) {
    if (endPanel()) return;
    if (!drag) return;
    var d = drag; drag = null;
    d.ghost.remove(); $('invHl').style.display = 'none'; $('invBox').classList.remove('drop'); $('inv').classList.remove('discard');
    hideCaseHls();
    // 2026-11-28 (Laurent): the HUB shop's INVENTORY tab drags like the raid's inventory; let go over the STOCK (off every panel), the shop sells it
    if (shopOn() && d.moved && !overPanel(e) && InvUI.shopDrop && InvUI.shopDrop(e, d)) { clearSlotMarks(); render(); return; }
    if ($('invWornHl')) $('invWornHl').style.display = 'none';
    if ($('invKcHl')) $('invKcHl').style.display = 'none';
    if ($('invStashHl')) $('invStashHl').style.display = 'none';
    var ssp = st ? stashSpot(e, d) : { inside: false }; // HUB H3
    clearSlotMarks();
    var it = d.item, L = CONFIG.loot;
    if (typeof Dossier !== 'undefined' && Dossier.markBattery) Dossier.markBattery(null, false);
    if ((d.from === 'dsBat' || isBat(it)) && batteryDrop(e, d)) { h.changed(); render(); return; } // 2026-11-22 (Laurent): batteries in and out of lights
    if (d.from === 'dsHead') { headLightDrop(e, d, ssp); dsHeadOf = null; h.changed(); render(); return; } // 2026-12-01: a head light off its helmet's Dossier
    if (typeof Dossier !== 'undefined' && Dossier.markAtt) Dossier.markAtt(null, function () { return false; });
    var dat = d.moved && typeof Dossier !== 'undefined' && Dossier.attAt ? Dossier.attAt(e) : null;
    if (dat) { // 2026-11-22 (Laurent): an attachment dropped on a slot of a weapon's Dossier goes on that weapon (in hand, in your grid or in the stash)
      if (!dsAttOk(it, dat)) deny();
      else if (d.from === 'gear') h.gearToWeapon(dat.target); // the equipped light
      else if (d.from === 'attach') { if (dat.target.slot !== d.slot.w) { var mvD = h.detachFrom(d.slot.w, d.slot.att); if (mvD && !h.attachTo(dat.target, mvD, 'inv')) h.attachTo({ slot: d.slot.w }, mvD, 'inv'); } } // off the other weapon in hand
      else if (d.from === 'quick') { var qx0 = it.x, qy0 = it.y, qr0 = it.rot; quickFrom = d.slot; if (takeOut('quick', it) && !h.attachTo(dat.target, it, 'box')) putBack('quick', it, qx0, qy0, qr0); }
      else dropAttach(d, dat.target);
      h.changed(); render(); return;
    }
    if (slotAnywhere(e, d, ssp)) { h.changed(); render(); return; } // 2026-11-27: gear off its slot into a Storage item, an open case or the container
    if (d.from === 'gear' && d.moved && ssp.inside) { slotToStash(function (to) { return h.unequipGear(to); }, ssp, d); h.changed(); render(); return; } // HUB H3
    if (d.from === 'gear' && d.moved && h.gearToWeapon) { // 2026-11-22 (Laurent): the equipped light dropped on a weapon (its WEAPON slot, an attachment box, or a weapon in your grid) mounts on it
      var go1 = overAtt(e), gh1 = overHand(e), gg1 = gridSpot(e, d), gw1 = gg1.inside ? InvRules.itemAt(inv, gg1.cx, gg1.cy) : null;
      var gt = go1 ? (attOk(it, go1.w, go1.att) ? { slot: go1.w } : false) : gh1 >= 0 ? (attOk(it, gh1) ? { slot: gh1 } : false) : gw1 && gw1.kind === 'weapon' ? { item: gw1 } : null;
      if (gt === false) { deny(); h.changed(); render(); return; }
      if (gt) { h.gearToWeapon(gt); h.changed(); render(); return; }
    }
    // 2026-11-23 (Laurent): a worn helmet, mask, armour or the equipped light dragged straight into the worn bag's grid goes in at that spot
    if (d.moved && (d.from === 'gear' || d.from === 'armour' || headZ(d.from)) && wg()) {
      var wsp0 = wornSpot(e, d);
      if (wsp0.inside) {
        var unF = d.from === 'gear' ? h.unequipGear : d.from === 'armour' ? h.unequipArmour : h[HEADZ[d.from].un];
        if (!InvRules.canHold(inv.worn, it) || !InvRules.canPlace(wg(), it, wsp0.x, wsp0.y, d.rot)) deny(); else slotToGrid(unF, wg(), wsp0, d);
        h.changed(); render(); return;
      }
    }
    if (d.from === 'gear') { // R369: the equipped light: a click puts it in the first free spot; dragged into the grid, at that spot; outside, on the floor
      var gsp = gridSpot(e, d);
      if (!d.moved) h.unequipGear();
      else if (gsp.inside) { if (!InvRules.canPlace(inv, it, gsp.x, gsp.y, d.rot)) deny(); else h.unequipGear({ x: gsp.x, y: gsp.y, rot: d.rot }); }
      else if (floorOk(e) && !overDs(e)) h.unequipGear('floor'); // 2026-12-01: let go on the Dossier (dragged from its HEAD LIGHT tile): it stays on
      h.changed(); render(); return;
    }
    if (headZ(d.from) && d.moved && ssp.inside) { var hzs = d.from; slotToStash(function (to) { return h[HEADZ[hzs].un](to); }, ssp, d); h.changed(); render(); return; } // 2026-11-21 HUB H3
    if (headZ(d.from)) { // 2026-11-21: a worn helmet or mask, like the armour
      var hsp = gridSpot(e, d), un = h[HEADZ[d.from].un];
      if (!d.moved) un();
      else if (hsp.inside) { if (!InvRules.canPlace(inv, it, hsp.x, hsp.y, d.rot)) deny(); else un({ x: hsp.x, y: hsp.y, rot: d.rot }); }
      else if (floorOk(e)) un('floor');
      h.changed(); render(); return;
    }
    if (d.from === 'armour' && d.moved && ssp.inside) { slotToStash(function (to) { return h.unequipArmour(to); }, ssp, d); h.changed(); render(); return; } // HUB H3
    if (d.from === 'armour') { // R410: the worn armour, like the flashlight
      var asp = gridSpot(e, d);
      if (!d.moved) h.unequipArmour();
      else if (asp.inside) { if (!InvRules.canPlace(inv, it, asp.x, asp.y, d.rot)) deny(); else h.unequipArmour({ x: asp.x, y: asp.y, rot: d.rot }); }
      else if (floorOk(e)) h.unequipArmour('floor');
      h.changed(); render(); return;
    }
    if (d.from === 'bag' && d.moved && ssp.inside) { slotToStash(function (to) { return h.unequipBag(to); }, ssp, d); h.changed(); render(); return; } // HUB H3
    if (d.from === 'bag') { // R419: the worn Storage item, like the armour; it never goes into its own grid
      var bsp = gridSpot(e, d);
      if (!d.moved) h.unequipBag();
      else if (bsp.inside) { if (!InvRules.canPlace(inv, it, bsp.x, bsp.y, d.rot)) deny(); else h.unequipBag({ x: bsp.x, y: bsp.y, rot: d.rot }); }
      else if (floorOk(e)) h.unequipBag('floor');
      else if (wornSpot(e, d).inside) deny();
      h.changed(); render(); return;
    }
    if (d.from === 'keys' && d.moved && ssp.inside) { slotToStash(function (to) { return h.unequipWallet(to); }, ssp, d); h.changed(); render(); return; }
    if (d.from === 'keys') { // 2026-11-28: the worn Keycard Wallet, like the bag; never into its own grid
      var ksp = gridSpot(e, d);
      if (!d.moved) h.unequipWallet();
      else if (ksp.inside) { if (!InvRules.canPlace(inv, it, ksp.x, ksp.y, d.rot)) deny(); else h.unequipWallet({ x: ksp.x, y: ksp.y, rot: d.rot }); }
      else if (floorOk(e)) h.unequipWallet('floor');
      else if (kcSpot(e, d).inside) deny();
      h.changed(); render(); return;
    }
    if (d.moved && (overKeys(e) || (overBag(e) && InvRules.isWallet(it)))) { // 2026-11-28: a wallet dropped on KEYCARDS (or BAG) is worn there; a keycard goes into the worn one
      if (InvRules.isWallet(it)) {
        if (d.from === 'box') { if (Loot.take(box, it) && !h.equipWallet(it, 'box')) Loot.put(box, it); }
        else if (d.from === 'case' || d.from === 'worn' || d.from === 'stash' || d.from === 'kc') { var kx = it.x, ky = it.y, kr = it.rot; if (takeOut(d.from, it) && !h.equipWallet(it, 'box')) putBack(d.from, it, kx, ky, kr); }
        else h.equipWallet(it, 'inv');
      } else if (InvRules.isKeycard(it) && kg() && d.from !== 'kc') {
        var kx2 = it.x, ky2 = it.y, kr2 = it.rot;
        if (!InvRules.findSpot(kg(), it)) { deny(); toast(inv.wallet.name.toUpperCase() + ' IS FULL'); }
        else if (d.from === 'box') { if (Loot.take(box, it) && !InvRules.autoAdd(kg(), it, L.stackLimit)) Loot.put(box, it); }
        else if (takeOut(d.from, it) && !InvRules.autoAdd(kg(), it, L.stackLimit)) putBack(d.from, it, kx2, ky2, kr2);
      } else deny();
      h.changed(); render(); return;
    }
    if (d.moved && overBag(e)) { // R419: a Storage item dropped on the BAG slot is worn (not the Large Case)
      if (!InvRules.wearable(it)) { deny(); if (it.inner) toast(it.name.toUpperCase() + ' CANNOT BE WORN'); }
      else if (d.from === 'box') { if (Loot.take(box, it) && !h.equipBag(it, 'box')) Loot.put(box, it); }
      else if (d.from === 'case' || d.from === 'worn' || d.from === 'stash') { var bx = it.x, by = it.y, br = it.rot; if (takeOut(d.from, it) && !h.equipBag(it, 'box')) putBack(d.from, it, bx, by, br); }
      else h.equipBag(it, 'inv');
      h.changed(); render(); return;
    }
    if (d.from === 'attach') { // 2026-11-17: an attachment taken off a weapon in hand: a click puts it in the first free spot; into the grid at that spot; outside, on the floor
      var tsp = gridSpot(e, d), onto0 = d.moved ? overAtt(e) : null, hw0 = d.moved ? overHand(e) : -1, gw0 = d.moved && tsp.inside ? InvRules.itemAt(inv, tsp.cx, tsp.cy) : null;
      if (!d.moved) h.detachFrom(d.slot.w, d.slot.att);
      else if (gw0 && gw0.kind === 'weapon') { // onto a weapon in the grid: off this one, onto that one (it goes back if it does not fit)
        var mv = h.detachFrom(d.slot.w, d.slot.att);
        if (mv && !h.attachTo({ item: gw0 }, mv, 'inv')) h.attachTo({ slot: d.slot.w }, mv, 'inv');
      }
      else if (tsp.inside) { if (!InvRules.canPlace(inv, it, tsp.x, tsp.y, d.rot)) deny(); else h.detachFrom(d.slot.w, d.slot.att, { x: tsp.x, y: tsp.y, rot: d.rot }); }
      else if (ssp.inside && stashWeapon(ssp)) { // 2026-11-22 (Laurent, R1313): onto a weapon in the stash: off this one, onto that one (back if it does not fit)
        var mvS = h.detachFrom(d.slot.w, d.slot.att);
        if (mvS && !h.attachTo({ item: stashWeapon(ssp) }, mvS, 'inv')) h.attachTo({ slot: d.slot.w }, mvS, 'inv');
      }
      else if (ssp.inside) slotToStash(function (to) { return h.detachFrom(d.slot.w, d.slot.att, to); }, ssp, d); // 2026-11-22 (Laurent, R1313): into the stash at that spot
      else if ((onto0 && onto0.w !== d.slot.w) || (hw0 >= 0 && hw0 !== d.slot.w)) { // onto the other weapon: off this one, onto that one
        var tw = onto0 ? onto0.w : hw0;
        if (!attOk(it, tw, onto0 && onto0.att)) deny();
        else { var moved0 = h.detachFrom(d.slot.w, d.slot.att); if (moved0) h.attachTo({ slot: tw }, moved0, 'inv'); }
      }
      else if (floorOk(e)) h.detachFrom(d.slot.w, d.slot.att, 'floor');
      h.changed(); render(); return;
    }
    if (d.moved && h.isMask && h.isMask(it) && d.from !== 'mask') { // 2026-11-26 (Laurent): a mask dropped on a helmet in your grid, the worn grid, an open case or the stash goes onto it
      var gm = gridSpot(e, d), cm = caseSpot(e, d), wm = wornSpot(e, d), hm = ssp.inside ? InvRules.itemAt(st, ssp.cx, ssp.cy) : gm.inside ? InvRules.itemAt(inv, gm.cx, gm.cy) : cm.inside ? InvRules.itemAt(cs.inner, cm.cx, cm.cy) : wm.inside ? InvRules.itemAt(wg(), wm.cx, wm.cy) : null;
      if (hm && hm !== it && h.isHelmet(hm) && !h.isMask(hm)) { dropMask(d, hm); h.changed(); render(); return; }
    }
    if (d.moved && h.isAttach && h.isAttach(it)) { // 2026-11-17: an attachment dropped on a weapon (its WEAPON slot or attachment box, or a weapon in your grid)
      var oa1 = overAtt(e), hw2 = overHand(e), gs1 = gridSpot(e, d), gw = gs1.inside ? InvRules.itemAt(inv, gs1.cx, gs1.cy) : null;
      if (oa1) { if (attOk(it, oa1.w, oa1.att)) dropAttach(d, { slot: oa1.w }); else deny(); h.changed(); render(); return; }
      if (hw2 >= 0) { if (attOk(it, hw2)) dropAttach(d, { slot: hw2 }); else deny(); h.changed(); render(); return; }
      if (gw && gw.kind === 'weapon') { dropAttach(d, { item: gw }); h.changed(); render(); return; }
      var sw = ssp.inside ? stashWeapon(ssp) : null; // 2026-11-22 (Laurent, R1314): onto a weapon right in the stash
      if (sw && sw !== it) { dropAttach(d, { item: sw }); h.changed(); render(); return; }
    }
    if (d.from === 'hand' && d.moved && ssp.inside) { slotToStash(function (to) { return h.stowWeapon(d.slot, to); }, ssp, d); h.changed(); render(); return; } // HUB H3
    if (d.from === 'hand') { // R411: a weapon out of its slot: into the grid at that spot, or on the floor; a click does nothing
      var wsp = gridSpot(e, d);
      if (d.moved && wsp.inside) { if (!InvRules.canPlace(inv, it, wsp.x, wsp.y, d.rot)) deny(); else h.stowWeapon(d.slot, { x: wsp.x, y: wsp.y, rot: d.rot }); }
      else if (d.moved && floorOk(e)) h.stowWeapon(d.slot, 'floor');
      h.changed(); render(); return;
    }
    var qs1 = d.moved ? overQuick(e) : -1;
    if (qs1 >= 0) { // 2026-11-16: an item dropped on a quick slot sits there (between quick slots they swap)
      if (d.from === 'quick' && d.slot === qs1) { render(); return; }
      if (d.from === 'box') { if (Loot.take(box, it) && !h.quickPut(it, qs1, 'box')) Loot.put(box, it); }
      else if (d.from === 'case' || d.from === 'stash') { var qx = it.x, qy = it.y, qr = it.rot; if (takeOut(d.from, it) && !h.quickPut(it, qs1, 'box')) putBack(d.from, it, qx, qy, qr); }
      else h.quickPut(it, qs1, 'inv'); // your grid, the worn grid or another quick slot
      h.changed(); render(); return;
    }
    if (d.from === 'quick' && !d.moved) { h.quickTake(d.slot); h.changed(); render(); return; } // a click on a quick slot: into the first free spot
    if (d.from === 'quick') quickFrom = d.slot;
    var hw1 = d.moved && it.kind === 'weapon' ? overHand(e) : -1;
    if (hw1 >= 0) { // R411: a weapon dropped on a weapon slot goes in hand there
      if (d.from === 'box') { if (Loot.take(box, it) && !h.weaponToSlot(it, hw1, 'box')) Loot.put(box, it); }
      else if (d.from === 'case' || d.from === 'stash') { var wx = it.x, wy = it.y, wr = it.rot; if (takeOut(d.from, it) && !h.weaponToSlot(it, hw1, 'box')) putBack(d.from, it, wx, wy, wr); }
      else h.weaponToSlot(it, hw1, 'inv');
      h.changed(); render(); return;
    }
    var ohz = d.moved ? overHead(e) : null;
    if (ohz) { // 2026-11-21: a helmet or the Welder Mask dropped on its slot is worn; a flashlight dropped on a worn one is attached
      var lightOn = h.isLight(it) && !!h[HEADZ[ohz].get](), eqf = lightOn ? h.equipGear : h[HEADZ[ohz].eq];
      if (!lightOn && !headIs(ohz, it)) deny();
      else if (d.from === 'box') { if (Loot.take(box, it) && !eqf(it, 'box')) Loot.put(box, it); }
      else if (d.from === 'case' || d.from === 'stash' || d.from === 'worn') { var hx = it.x, hy = it.y, hr = it.rot; if (takeOut(d.from, it) && !eqf(it, 'box')) putBack(d.from, it, hx, hy, hr); }
      else if (d.from === 'inv') eqf(it, 'inv');
      else deny();
      h.changed(); render(); return;
    }
    if (d.moved && overArmour(e)) { // R410: armour dropped on the slot is worn
      if (!h.isArmour(it)) deny();
      else if (d.from === 'box') { if (Loot.take(box, it) && !h.equipArmour(it, 'box')) Loot.put(box, it); }
      else if (d.from === 'case' || d.from === 'stash') { var ax = it.x, ay = it.y, ar = it.rot; if (takeOut(d.from, it) && !h.equipArmour(it, 'box')) putBack(d.from, it, ax, ay, ar); }
      else h.equipArmour(it, 'inv');
      h.changed(); render(); return;
    }
    var hs1 = d.moved && it.kind === 'ammo' ? overHand(e) : -1;
    if (hs1 >= 0) { // R396 a: ammo dropped on a weapon in hand: that kind is favoured (a stack in a container goes to the grid first)
      if (d.from === 'box') { if (Loot.take(box, it) && !InvRules.autoAdd(inv, it, L.stackLimit)) { Loot.put(box, it); h.full(); h.changed(); render(); return; } }
      h.loadAmmo(it, hs1); h.changed(); render(); return;
    }
    if (d.moved && overGear(e)) { // R369: a light dropped on the slot is equipped
      if (!h.isLight(it)) deny();
      else if (d.from === 'box') { if (Loot.take(box, it) && !h.equipGear(it, 'box')) Loot.put(box, it); }
      else if (d.from === 'case' || d.from === 'stash') { var gx = it.x, gy = it.y, gr = it.rot; if (takeOut(d.from, it) && !h.equipGear(it, 'box')) putBack(d.from, it, gx, gy, gr); }
      else h.equipGear(it, 'inv');
      h.changed(); render(); return;
    }
    if (!d.moved) { // a click
      if (d.from === 'box' && Loot.take(box, it)) {
        if (!h.take(it) && !InvRules.autoAdd(inv, it, L.stackLimit)) { Loot.put(box, it); h.full(); }
        h.changed();
      }
      render(); return;
    }
    var sp = gridSpot(e, d), cp = caseSpot(e, d), wsp2 = wornSpot(e, d), ksp2 = kcSpot(e, d), own = d.from === 'inv' || d.from === 'case' || d.from === 'worn' || d.from === 'kc' || d.from === 'quick';
    if (ssp.inside) dropInto(st, null, it, d.from, ssp.x, ssp.y, d.rot, ssp.cx, ssp.cy); // HUB H3: into the stash
    else if (sp.inside) dropInto(inv, null, it, d.from, sp.x, sp.y, d.rot, sp.cx, sp.cy);
    else if (cp.inside) dropInto(cs.inner, cs, it, d.from, cp.x, cp.y, d.rot, cp.cx, cp.cy); // R403: into the open case
    else if (wsp2.inside) dropInto(wg(), inv.worn, it, d.from, wsp2.x, wsp2.y, d.rot, wsp2.cx, wsp2.cy); // R420: into the worn grid
    else if (ksp2.inside) dropInto(kg(), inv.wallet, it, d.from, ksp2.x, ksp2.y, d.rot, ksp2.cx, ksp2.cy); // 2026-11-28: into the worn wallet's grid
    else if (own && overBox(e)) { takeOut(d.from, it); Loot.put(box, it); }
    else if (own && floorOk(e)) { takeOut(d.from, it); h.discard(it); } // dropped outside: falls on the floor (R36, R39)
    h.changed(); render();
  }

  // 2026-12-01: the head light dragged off a helmet or mask that is not worn (its Dossier's HEAD LIGHT tile). A click: into your
  // loadout; on FLASHLIGHT: equipped; on a grid (yours, the worn bag, an open case, the stash): at that spot; on the container: in
  // it; off every panel: on the floor. Anywhere else it stays on the piece
  function headLightDrop(e, d, ssp) {
    var it = d.item;
    if (!d.moved) { if (takeOut('dsHead', it) && !toChar(it)) { putBack('dsHead', it); h.full(); } return; }
    if (overGear(e)) { if (takeOut('dsHead', it) && !h.equipGear(it, 'box')) putBack('dsHead', it); return; }
    var sp = gridSpot(e, d), cp = caseSpot(e, d), wsp = wornSpot(e, d);
    if (ssp.inside) { if (!dropInto(st, null, it, 'dsHead', ssp.x, ssp.y, d.rot, ssp.cx, ssp.cy)) deny(); }
    else if (sp.inside) { if (!dropInto(inv, null, it, 'dsHead', sp.x, sp.y, d.rot, sp.cx, sp.cy)) deny(); }
    else if (cp.inside && cs) { if (!dropInto(cs.inner, cs, it, 'dsHead', cp.x, cp.y, d.rot, cp.cx, cp.cy)) deny(); }
    else if (wsp.inside && wg()) { if (!dropInto(wg(), inv.worn, it, 'dsHead', wsp.x, wsp.y, d.rot, wsp.cx, wsp.cy)) deny(); }
    else if (box && overBox(e)) { if (takeOut('dsHead', it)) Loot.put(box, it); }
    else if (floorOk(e) && !overDs(e)) { if (takeOut('dsHead', it)) h.discard(it); } // let go on the Dossier: it stays on
  }

  // 2026-11-27 (Laurent: "Quest in inventory tab while in raid"): INVENTORY and QUESTS tabs over the raid's inventory screen (not in
  // the HUB, which has its own QUESTS tab, nor its shop). QUESTS is the HUB's table (hub.js questsHtml) with each active quest's
  // progress counted live from this raid (QuestRaid.liveProgress). Every open starts on INVENTORY [CLAUDE].
  var itab = 'inv';
  function tabEls() {
    if ($('invTabs')) return;
    var t = document.createElement('div'); t.id = 'invTabs';
    t.innerHTML = '<button type="button" data-itab="inv">INVENTORY</button><button type="button" data-itab="quests">QUESTS</button>';
    $('inv').appendChild(t);
    t.addEventListener('mousedown', function (e) { e.stopPropagation(); });
    t.addEventListener('click', function (e) { var b = e.target.closest('button[data-itab]'); if (b) setTab(b.getAttribute('data-itab')); });
    var q = document.createElement('div'); q.id = 'invQuests'; $('inv').appendChild(q);
    q.addEventListener('mousedown', function (e) { e.stopPropagation(); });
    q.addEventListener('click', function (e) { if (typeof Hub !== 'undefined' && Hub.questClick && Hub.questClick(e, drawQuests) && window.Sfx && Sfx.tabSwitch && e.target.closest('button[data-qtab]')) Sfx.tabSwitch(); });
    q.addEventListener('change', function (e) { if (typeof Hub !== 'undefined' && Hub.questChange) Hub.questChange(e, drawQuests); });
  }
  function setTab(t) {
    if (t === itab || (t === 'quests' && (st || shopOn()))) return;
    if (drag || carry) return; // not with an item in hand
    itab = t; if (window.Sfx && Sfx.tabSwitch) Sfx.tabSwitch();
    if (typeof Dossier !== 'undefined') Dossier.hide();
    drawTabs();
  }
  function drawTabs() {
    tabEls();
    if (st || shopOn()) itab = 'inv';
    Array.prototype.forEach.call($('invTabs').querySelectorAll('button'), function (b) { b.classList.toggle('lit', b.getAttribute('data-itab') === itab); });
    $('inv').classList.toggle('questsOn', itab === 'quests');
    if (itab === 'quests') drawQuests();
  }
  function drawQuests() {
    var q = $('invQuests'), s = typeof Save !== 'undefined' && Save.current ? Save.current() : null;
    if (!q) return;
    if (!s || typeof Hub === 'undefined' || !Hub.questsHtml) { q.innerHTML = '<div class="box2"><div class="hubNote">No quests on a Test run: quests are taken from the traders in the HUB, and only a raid from the HUB counts them.</div></div>'; return; }
    var sc = q.querySelector('.qScroll'), top = sc ? sc.scrollTop : 0;
    q.innerHTML = '<div class="qRaidNote">Progress counts what you carry and this raid\'s kills; it is written to your save when you get out.</div>' + Hub.questsHtml(s, h.questLive ? h.questLive() || {} : {});
    if (Hub.questFill) Hub.questFill(q); // 2026-11-27: the item grids in a quest's drop-down
    sc = q.querySelector('.qScroll'); if (sc) sc.scrollTop = top;
  }
  function show(i, b, stash) {
    if (!open) itab = 'inv';
    st = stash || null; $('inv').classList.toggle('hubMode', !!st); // HUB H3
    if (!open) { cur = { zone: 'grid', x: 0, y: 0 }; carry = null; lastA = null; boxCur = false; bPend = null; bWas = false; }
    if (b && !box) boxCur = false; // a container just opened: the cursor goes to its first item
    inv = i; box = b || null; open = true;
    if (cases.length) { // 2026-11-27: the screen was handed a fresh copy (the HUB shop after a sale): each open case is found again by its uid
      // (or, as the shop's copy gets fresh uids, by its kind and spot). 2026-11-28: every open case
      var all = InvRules.allItems(inv).concat(st ? InvRules.allItems(st) : []);
      function again(c0) { return all.filter(function (o) { return o.uid === c0.uid && o.inner; })[0] || all.filter(function (o) { return o.inner && o.item === c0.item && o.x === c0.x && o.y === c0.y && !!o.rot === !!c0.rot; })[0] || null; }
      var oldAt = caseAt, seen = [], c1 = cs;
      caseAt = oldAt.map(function (c0) { var c = c0 ? again(c0) : null; if (!c || seen.indexOf(c) >= 0) return null; seen.push(c); return c; });
      cases = cases.map(function (c0) { return caseAt[oldAt.indexOf(c0)]; }).filter(Boolean);
      cs = (c1 && caseAt[oldAt.indexOf(c1)]) || cases[cases.length - 1] || null; }
    $('inv').classList.remove('hidden');
    if (b) itab = 'inv'; // a container opened: its loot
    render(); drawTabs();
  }
  function hide() {
    splitPend = null; if (splitAsk) splitAsk.done(false); // 2026-11-27: a split being asked is cancelled when the inventory closes
    open = false; box = null; cs = null; cases = []; caseAt = []; st = null; itab = 'inv'; $('inv').classList.remove('hubMode', 'stashStack', 'shopMode', 'questsOn'); endPanel();
    if (typeof Dossier !== 'undefined') Dossier.hide();
    ['left', 'top', 'width', 'height'].forEach(function (k) { $('inv').style[k] = ''; }); // the HUB shop places it (hub.js shopInvPlace)
    if (drag) { drag.ghost.remove(); drag = null; }
    carry = null; lastA = null;
    $('padCursor').style.display = 'none'; $('padGhost').style.display = 'none';
    $('inv').classList.add('hidden');
  }

  // 2026-11-28 (Laurent): "When you hover on items in inventory, there should be a label that appears over the item."
  // One label for every item tile with an item behind it (inventory, containers, stash, trader grids): the item's name,
  // just above the tile (below it when there is no room). Hidden while dragging or carrying, on a press and on a scroll.
  var hoverTip = null, hoverTipFor = null;
  function hoverTipHide() { if (hoverTip) hoverTip.style.display = 'none'; hoverTipFor = null; }
  function hoverTipShow(el) {
    if (!el || !el._item || el.id === 'invGhost' || drag || carry || typeof Dossier === 'undefined' || !Dossier.name) { hoverTipHide(); return; }
    if (!hoverTip) { hoverTip = document.createElement('div'); hoverTip.id = 'itemHoverLabel'; document.body.appendChild(hoverTip); }
    var it = el._item, n = String(Dossier.name(it) || '').toUpperCase(); if (!n) { hoverTipHide(); return; }
    hoverTip.textContent = n; hoverTip.style.setProperty('--rc', CONFIG.loot.rarityColour[it.rarity] || '#888');
    hoverTip.style.display = 'block'; hoverTipFor = el;
    var r = el.getBoundingClientRect(), tw = hoverTip.offsetWidth, th = hoverTip.offsetHeight;
    var x = Math.max(4, Math.min(innerWidth - tw - 4, r.left + r.width / 2 - tw / 2)), y = r.top - th - 4;
    if (y < 4) y = r.bottom + 4;
    hoverTip.style.left = x + 'px'; hoverTip.style.top = y + 'px';
  }
  document.addEventListener('mouseover', function (e) {
    var el = e.target && e.target.closest ? e.target.closest('.item') : null;
    if (el === hoverTipFor) return;
    if (el && el._item) hoverTipShow(el); else hoverTipHide();
  });
  document.addEventListener('mousedown', hoverTipHide, true);
  document.addEventListener('wheel', hoverTipHide, true);
  document.addEventListener('scroll', hoverTipHide, true);

  return { init: init, show: show, hide: hide, render: render, frame: frame, pad: pad, itemEl: itemEl, title: title, // itemEl, title: the HUB shop grids (2026-11-20)
    cursor: function () { return { cur: cur, carry: carry ? { uid: carry.item.uid, kind: carry.item.kind, from: carry.from, rot: carry.rot } : null }; }, isOpen: function () { return open; }, box: function () { return box; }, label: label,
    openCase: openCase, openCaseItem: function () { return cs; }, openCases: function () { return cases.slice(); }, closeCase: closeCase, stash: function () { return st; },
    dragging: function () { return !!drag; } }; // 2026-11-28: openCases, every open Storage item; shopDrop / afterRender are set by hub.js
})();
