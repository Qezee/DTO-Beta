// Dossier (2026-11-21, Laurent, R1033 B from tools/item-inspect-sheet.html): the item inspect panel. Double-click an item in the
// inventory screen (stash, your grid, the worn bag, an open case, the equipped and quick slots) or press the left stick on the
// highlighted one: a panel slides in from the right edge with the rarity band and ladder, the name, the model turning on its
// own (drag it to turn it), each stat with a segment bar and the description. One at a time: another double-click swaps it.
// Esc, the X, B, X or the left stick again closes it. Numbers: CONFIG.inventory.dossier. Stats are read from config, never typed.
//   Dossier.show(it, action)   action: what an Alt-click does to it here ('USE', 'EQUIP', 'TAKE IN HAND'; the shop's right-click 'BUY', 'SELL') or null
//   Dossier.hide(), Dossier.shown(), Dossier.item(), Dossier.stats(it), Dossier.descKey(it)
// 2026-11-22 (Laurent): an arrow button moves the panel to the left edge and back (kept per browser, localStorage dto.dossierSide).
// Parts (2026-11-22, Laurent): a weapon shows its attachment slots with what is on them and its ammo type (the Hydra one per set),
// a helmet or mask the flashlight on it, a flashlight its battery (level shown; drop Batteries on the slot to swap, drag the
// battery out to empty it). Right-click a part: the Dossier turns to that item. A battery tells its charge only when shown from
// inside a light (ctx.inLight). Dossier.show(it, action, ctx): ctx { at } where a light lives ({ gear: true } the FLASHLIGHT slot,
// { slot: i } the gun in hand i, { weapon: item } a gun in a grid, { item: light } a light item), { hand: i } a weapon in hand,
// { inLight: at } a battery. Dossier.hooks (set by InvUI.init): tile, hand, charge, isGear, headLight, dragBattery.
//   Dossier.refresh() (InvUI.render calls it), Dossier.batteryAt(e) -> the light whose battery slot is under the pointer, or null
var Dossier = (function () {
  var RAR = ['common', 'uncommon', 'rare', 'epic', 'prime'];
  var el = null, cur = null, ctx = null, act = null, tiles = [], view = null, R = null, scene, cam, model = null, yaw = 0.6, pitch = 0.35, spin = true, drag = null, raf = 0, last = 0;
  function C() { return CONFIG.inventory.dossier; }
  function esc(s) { return String(s).replace(/[&<>]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c]; }); }
  function clamp(v) { return Math.max(0, Math.min(1, v)); }

  // ---- what the item is ----
  function name(it) {
    if (it.kind === 'med') return (CONFIG.meds[it.rarity][it.med] || {}).name || 'MED';
    if (it.kind === 'weapon') return CONFIG.weapons[it.weapon].name;
    if (it.kind === 'ammo') return LootRules.ammoName(CONFIG.loot, it);
    if (it.kind === 'key') return it.unique || 'Level ' + (it.level || 1) + ' Key';
    return it.full || it.name || '???';
  }
  function catName(it) { return CONFIG.loot.categoryName[it.cat] || String(it.cat || it.kind).toUpperCase(); }
  function descKey(it) { if (typeof TagRules !== 'undefined') return TagRules.key(it); // one key for descriptions and tags
    if (it.kind === 'weapon') return 'weapon:' + it.weapon;
    if (it.kind === 'med') return 'med:' + it.rarity + ':' + it.med;
    if (it.kind === 'ammo') return 'ammo:' + it.family + (it.variant ? ':' + it.variant : '');
    if (it.kind === 'key') return it.unique || 'key:' + (it.level || 1);
    return it.item || it.id || '';
  }

  // ---- stats: [label, value text, bar 0..1 or null] ----
  function stats(it, cx) {
    var s = [], L = CONFIG.loot;
    if (isBattery(it)) { // 2026-11-22 (Laurent): a battery's charge inside a light; 2026-11-28: a loose one shows its own
      var bc = cx && cx.inLight ? chargeOf(cx.inLight) : null;
      if (bc != null && bc >= 0) s.push(['Charge', Math.round(bc * 100) + '%', bc]);
      else if (cx && cx.inLight) s.push(['Charge', 'taken out', null]);
      else if (!(cx && cx.inLight)) { var bp = LootRules.cellPct(L, it, it.item); s.push(['Charge', bp + '%', bp / 100]); } // 2026-11-28 (Laurent): a loose battery shows its own charge
    }
    if (it.kind === 'med') {
      var m = CONFIG.meds[it.rarity][it.med] || {};
      if (m.heal || m.full || !m.bleedPatch) s.push(['Heal', m.full ? 'full' : (m.heal || 0) + ' HP', m.full ? 1 : (m.heal || 0) / 100]); // 2026-11-28: the Bleed meds have no Heal row
      if (it.med !== 'injector' && (m.heal || m.full)) s.push(['Heals over', m.time ? m.time + ' s' : 'instant', m.time ? 1 - m.time / 20 : 1]); // 2026-11-28: none for the Bleed meds
      if (m.bleedPatch) s.push(['Patches Bleed', m.bleedPatch + ' stack' + (m.bleedPatch > 1 ? 's' : ''), m.bleedPatch / 5]); // 2026-11-28 Bleeds
      if (m.bleedImmune) s.push(['No new Bleed', m.bleedImmune + ' s', m.bleedImmune / 30]);
      if (m.pool) s.push(['Keeps healing', 'if hurt', null]);
      if (m.staminaBoost) s.push(['Stamina use', 'x' + m.staminaBoost.mul + ' / ' + m.staminaBoost.time + ' s', 1 - m.staminaBoost.mul]);
      if (m.slowResist) s.push(['Slows cut', Math.round(m.slowResist.cut * 100) + '% / ' + m.slowResist.time + ' s', m.slowResist.cut]);
      s.push(['Use time', CONFIG.meds[it.rarity].useTime + ' s', 1 - CONFIG.meds[it.rarity].useTime / 3.5]);
    } else if (it.kind === 'weapon') {
      var w = CONFIG.weapons[it.weapon], melee = w.fireMode === 'melee' || w.family === 'melee';
      if (w.bodyDamage != null) s.push(['Damage', w.bodyDamage + (w.pellets > 1 ? ' x ' + w.pellets : ''), w.bodyDamage * (w.pellets || 1) / 120]);
      if (w.headMultiplier) s.push(['Head hit', 'x' + w.headMultiplier, w.headMultiplier / 4]); else if (w.headDamage != null) s.push(['Head damage', w.headDamage, w.headDamage / 150]);
      if (w.fireInterval) s.push(['Fire rate', (1 / w.fireInterval).toFixed(1) + ' / s', (1 / w.fireInterval) / 10]);
      var eff = it.attach && window.AttachRules ? AttachRules.effective(CONFIG.attachments, CombatRules.weaponDef(CONFIG.weapons, it.weapon), it.attach) : w; // 2026-11-21: with its attachments (Ext. Mag, Fast Mag, Suppressor...)
      if (w.magSize && !melee) s.push(['Magazine', (it.mag || 0) + ' / ' + eff.magSize, eff.magSize ? (it.mag || 0) / eff.magSize : 0]);
      if (w.range && !melee) s.push(['Range', w.range + ' m', w.range / 100]);
      if (w.reach) s.push(['Reach', w.reach + ' m', w.reach / 3]);
      if (w.penetration != null) s.push(['Penetration', w.penetration, w.penetration / 3]);
    } else if (it.kind === 'ammo') {
      var kd = it.variant && CONFIG.ammoKinds[it.family] && CONFIG.ammoKinds[it.family][it.variant];
      s.push(['Ammo type', L.ammoName[it.family], null]);
      if (kd && kd.damage) s.push(['Damage', 'x' + kd.damage, kd.damage / 4]);
      if (kd && kd.penAdd) s.push(['Penetration', '+' + kd.penAdd, kd.penAdd / 3]);
      if (kd && kd.pen === 0) s.push(['Penetration', 'none', 0]);
      if (kd && kd.pellets) s.push(['Pellets', kd.pellets, null]);
      if (it._loaded) s.push(['Loaded', it._loaded, null]); // a part of a weapon's Dossier: what is in the magazine
      else if (it.single) { var cp = LootRules.cellPct(L, it); s.push(['Charge', cp + '% (' + it.count + ' units)', cp / 100]); } // 2026-11-28 (Laurent): a percentage
      else s.push(['In stack', it.count + ' / ' + L.stackLimit[it.family], it.count / L.stackLimit[it.family]]);
    } else if (it.kind === 'key') {
      if (it.unique && it.unique === L.containers.stash.needsKey) { s.push(['Opens', L.containers.stash.name, null]); s.push(['Open time', L.containers.stash.openTime + ' s', null]); }
      else if (it.unique) s.push(['Opens', 'its own door', null]);
      else s.push(['Opens', 'Level ' + (it.level || 1) + ' doors', (it.level || 1) / 3]);
      if (typeof KeycardRules !== 'undefined' && KeycardRules.wears(it, L.containers.stash.needsKey)) { // 2026-11-28: keycards wear out
        var kU = CONFIG.keycards.uses || 5, kL = KeycardRules.usesLeft(CONFIG.keycards, it, L.containers.stash.needsKey);
        s.push(['Uses left', kL + ' / ' + kU, kL / kU]);
      } else s.push(['Kept when used', 'yes', null]);
    } else if (it.kind === 'storage') {
      s.push(['Inside', it.inner.cols + ' x ' + it.inner.rows, null]);
      s.push(['Holds', it.inner.items.length + (it.inner.items.length === 1 ? ' item' : ' items'), null]);
      if (it.only === 'weapon') s.push(['Takes', 'weapons and attachments only', null]); // 2026-11-28
      if (it.only === 'keycard') s.push(['Takes', 'keycards only', null]); // 2026-11-22 Keycard Wallet
      if (it.only === 'bolts') s.push(['Takes', 'Bolts only', null]);
      if (it.only === 'med') s.push(['Takes', 'meds only', null]); // 2026-11-28 Med Case
      if (it.only === 'gear') s.push(['Takes', 'helmets, flashlights, armours', null]); // 2026-11-28 Portable Wardrobe
      if (it.only === 'trash') s.push(['Takes', 'Hardware, Valuables, Rations', null]); // 2026-11-28 Trash Case
      if (it.only === 'ammo') s.push(['Takes', 'ammo only', null]); // 2026-11-28 Ammo Case
      s.push(['Wearable', it.noWear ? 'no' : 'on BAG', null]);
    } else if (it.cat === 'armour' && CONFIG.armour.stats[it.item]) {
      var as = CONFIG.armour.stats[it.item], ah = it.armour === undefined ? CONFIG.armour.foundHealth : it.armour;
      s.push(['Armour HP', as.hp || 'none', (as.hp || 0) / 60]);
      s.push(['Armour level', as.level, as.level / 3]);
      if (as.hp) s.push(['Health', Math.round(ah * 100) + '%', ah]);
    } else if (it.cat === 'light' && CONFIG.flashlights.stats[it.item]) {
      var fs = CONFIG.flashlights.stats[it.item];
      if (fs.nightVision) s.push(['Night vision', 'yes', null]);
      if (fs.range) s.push(['Beam range', 'x' + fs.range, fs.range / 2]);
      if (fs.width) s.push(['Beam width', 'x' + fs.width, fs.width / 4]);
    } else if (it.cat === 'attachment' && CONFIG.attachments.items[it.item]) {
      var ad = CONFIG.attachments.items[it.item];
      s.push(['Slot', CONFIG.attachments.slotNames[ad.slot], null]);
      s.push(['Fits', ad.fits === 'all' ? 'Ballistic, Shell, Plasma' : ad.fits.map(function (x) { return CONFIG.weapons[x].name; }).join(', '), null]);
      if (ad.text) s.push(['Effect', ad.text, null]); // 2026-11-21: what it does (CONFIG.attachments.items[id].text)
    }
    consumable(it, s); // 2026-11-23 (Laurent): what a consumable does (cigarettes, colas, Rations, light sticks, grenades)
    if (it.kind === 'loot' && it.stack) s.push(['In stack', it.count + ' / ' + it.stack, it.count / it.stack]);
    s.push(['Grid size', it.w + ' x ' + it.h, null]);
    return s;
  }

  // 2026-11-23 (Laurent: "Add the effects of the Per4m and Spring Sticks to their Dossier tab. All other consumable with an effect
  // should show it"): every number read from config (CONFIG.smoking.kinds, CONFIG.cola, CONFIG.food, CONFIG.grenades). The
  // cigarettes' secret stat (statMul) stays secret. Bars: heals on the meds' scale (HP / 100), times on 60 s
  function boostRow(s, mul, time, when) { s.push(['Stamina use', 'x' + mul + ' / ' + time + ' s' + (when || ''), 1 - mul]); }
  function healRow(s, hp, time) { s.push(['Heal', hp + ' HP' + (time ? ' over ' + time + ' s' : ''), hp / 100]); }
  function consumable(it, s) {
    var id = it.item, SK = CONFIG.smoking && CONFIG.smoking.kinds, CK = CONFIG.cola && CONFIG.cola.kinds, RK = CONFIG.food && CONFIG.food.kinds;
    if (it.kind === 'loot' && SK && SK[id]) {
      var k = SK[id], cd = typeof SmokeMode !== 'undefined' && SmokeMode.on(); // 2026-11-25: Smoke Sensitive mode, the candy bar's words
      if (k.healPerS) s.push(['Heals', k.healPerS + ' HP / s while ' + (cd ? 'biting' : 'dragging'), k.healPerS / 5]);
      if (k.coughDamage) s.push(['Cough hurts', k.coughDamage + ' HP', k.coughDamage / 10]);
      if (k.coughMul && k.coughMul !== 1) s.push([cd ? 'Bites before cough' : 'Drag before cough', k.coughMul > 1 ? (cd ? 'more' : 'longer') + ' (x' + k.coughMul + ')' : (cd ? 'fewer' : 'shorter') + ' (x' + k.coughMul + ')', Math.min(1, k.coughMul / 2)]);
      if (k.boostTime) boostRow(s, k.boostMul, k.boostTime, cd ? ', eaten to the end' : ', smoked to the end');
      if (k.repel) s.push([cd ? 'Repels' : 'Smoke repels', k.repel + ' m ' + (cd ? 'open' : 'lit') + ', ' + (k.repelExhale || k.repel) + ' m ' + (cd ? 'chewing' : 'breathing out'), k.repel / 10]);
      if (k.pull) s.push(['Draws creatures', 'within ' + k.pull + ' m while ' + (cd ? 'open' : 'lit'), k.pull / 20]);
      if (k.repel || k.pull) s.push(['Moves', 'calm Astropods and Moths', null]);
    } else if (it.kind === 'loot' && CK && CK[id]) {
      var c = CK[id];
      if (c.heal > 0) healRow(s, c.heal, c.healTime);
      if (c.boost > 0) boostRow(s, CONFIG.cola.boostMul, c.boost);
      s.push(['Drink time', CONFIG.cola.drinkTime + ' s', 1 - CONFIG.cola.drinkTime / 6]);
    } else if (it.kind === 'loot' && RK && RK[id]) {
      var r = RK[id];
      if (r.heal > 0) healRow(s, r.heal, r.healTime);
      var et = typeof FoodRules !== 'undefined' ? FoodRules.total(CONFIG.food, id) : 0; // 2026-11-28: from Fire to the benefit (rules/food.js)
      if (et) s.push([r.style === 'twist' && r.use === 'drink' ? 'Drink time' : 'Eat time', +et.toFixed(1) + ' s', 1 - et / 6]);
    } else if (it.kind === 'loot' && id === 'lightstick') {
      s.push(['Effect', 'glows where it lands', null]);
    } else if (typeof GrenadeRules !== 'undefined' && CONFIG.grenades && GrenadeRules.kind(CONFIG.grenades, it)) {
      var G = CONFIG.grenades.types[GrenadeRules.kind(CONFIG.grenades, it)];
      if (!G) return;
      if (G.damage) s.push(['Damage', G.damage + (G.falloff ? ' at the centre' : ''), G.damage / 120]);
      if (G.radius) s.push(['Radius', G.radius + ' m', G.radius / 15]);
      if (G.fire) s.push(['Fire', G.fire.patchDps + ' dmg / s for ' + G.fire.patchTime + ' s', G.fire.patchTime / 20]);
      if (G.lure) s.push(['Draws enemies', 'within ' + G.lure + ' m', G.lure / 50]);
      s.push(['Goes off', G.contact ? 'on contact' : CONFIG.grenades.fuse + ' s after the pin', null]);
    }
  }

  // ---- the panel ----
  function make() {
    el = document.createElement('div'); el.id = 'dossier';
    el.style.width = C().width + 'px';
    el.classList.toggle('left', left);
    document.body.appendChild(el); // on the body: it opens over the inventory screen and the HUB's TRADERS tab alike
    el.addEventListener('mousedown', function (e) { e.stopPropagation(); });
    el.addEventListener('dblclick', function (e) { e.stopPropagation(); });
  }
  function show(it, action, cx) {
    if (!it) return;
    if (!el) make();
    if (!(el.classList.contains('on') && cur === it) && window.Sfx && Sfx.item) Sfx.item('dossier', it); // 2026-11-25: the item's Dossier sound (not when the same one is shown again)
    cur = it; ctx = cx || null; act = action || null;
    if (ctx && ctx.hand != null && H() && H().hand) cur = it = H().hand(ctx.hand) || it; // a weapon in hand: its live numbers
    var r = RAR.indexOf(it.rarity), rc = CONFIG.loot.rarityColour[it.rarity] || '#9a9a9a', D = C(), nb = D.bars;
    var desc = (it.kind === 'loot' && typeof SmokeMode !== 'undefined' && SmokeMode.description(it.item)) || D.descriptions[descKey(it)]; // R1469: the candy bars' own texts
    el.style.setProperty('--dr', rc);
    el.innerHTML = '<div class="dsRail"></div><div class="dsBand"></div>' +
      '<div class="dsMeta"><span>' + esc(catName(it)) + ' &middot; ' + it.w + ' x ' + it.h + '</span><span class="dsRar">' + esc(String((CONFIG.loot.rarityLabel || {})[it.rarity] || it.rarity).toUpperCase()) + '</span><i class="dsSide" title="Move the panel to the other side">' + (left ? '&gt;' : '&lt;') + '</i><i class="dsX" title="Close (Esc)">X</i></div>' +
      '<h3>' + esc(it.nick && it.inner ? it.nick : name(it)) + (it.nick && it.inner ? ' <small>' + esc(name(it)) + '</small>' : '') + '</h3>' + // 2026-11-28 (Laurent): a storage item's own name, its type beside it
      '<div class="dsLadder">' + (r < 0 ? '<i class="on wide">' + esc(String((CONFIG.loot.rarityLabel || {})[it.rarity] || it.rarity).toUpperCase()) + '</i>' : RAR.map(function (x, i) { return '<i' + (i <= r ? ' class="on"' : '') + '>' + x.slice(0, 3).toUpperCase() + '</i>'; }).join('')) + '</div>' +
      '<div class="dsView"><div class="dsVt"></div><canvas></canvas><b class="dsC tl"></b><b class="dsC br"></b><span class="dsNone">NO MODEL YET</span></div><div class="dsTicks"></div>' +
      '<div class="dsStats"></div><div class="dsParts"></div>' +
      (typeof ItemTags !== 'undefined' ? '<div class="dsH">TAGS <span>ALL ' + esc(name(it).toUpperCase()) + '</span></div><div class="dsTags">' + ItemTags.colours().map(function (c) { return '<i data-tag="' + c.id + '" title="' + esc(c.name) + '" style="--tc:' + c.hex + '"></i>'; }).join('') + '</div>' : '') +
      '<div class="dsH">DESCRIPTION</div><div class="dsDesc">' + (desc ? esc(desc) : '<span class="todo">' + esc(D.todoText) + '</span>') + '</div>' +
      '<div class="dsFoot"><span class="key">ESC</span>CLOSE<span class="key">DRAG</span>TURN' + (action ? '<span class="key">' + (/^(BUY|SELL)$/.test(action) ? 'RMB' : 'ALT+CLICK') + '</span>' + esc(action) : '') + '</div>';
    el.querySelector('.dsX').onclick = hide;
    el.querySelector('.dsSide').onclick = flip;
    dyn();
    tagAt = 0; tagsUi();
    Array.prototype.forEach.call(el.querySelectorAll('.dsTags i'), function (t, i) { t.onclick = function () { tagAt = i; ItemTags.toggle(cur, t.dataset.tag); tagsUi(); }; });
    view = el.querySelector('canvas');
    view.addEventListener('mousedown', function (e) { if (e.button !== 0) return; drag = [e.clientX, e.clientY]; spin = false; e.preventDefault(); });
    view.addEventListener('dblclick', function () { spin = true; });
    setModel(it);
    yaw = 0.6; pitch = 0.35; spin = true;
    el.classList.add('on');
    if (!raf) { last = performance.now(); raf = requestAnimationFrame(tick); }
  }
  // R1037: the tag dots, lit when the item's type has them; the pad's highlight (tagAt) moves with left / right and A toggles
  var tagAt = 0, padTags = false;
  function tagsUi() {
    if (!el || !cur || typeof ItemTags === 'undefined') return;
    var on = ItemTags.list(cur);
    Array.prototype.forEach.call(el.querySelectorAll('.dsTags i'), function (t, i) { t.classList.toggle('on', on.indexOf(t.dataset.tag) >= 0); t.classList.toggle('cur', padTags && i === tagAt); });
  }
  function tagStep(d) { var n = el ? el.querySelectorAll('.dsTags i').length : 0; if (!n) return; padTags = true; tagAt = (tagAt + d + n) % n; tagsUi(); }
  function tagToggle() { var t = el && el.querySelectorAll('.dsTags i')[tagAt]; if (!t || !cur) return; padTags = true; ItemTags.toggle(cur, t.dataset.tag); tagsUi(); }
  function hide() { if (!el || !cur) return; el.classList.remove('on'); cur = null; ctx = null; tiles = []; padTags = false; setModel(null); }

  // ---- 2026-11-22 (Laurent): which side; the parts (attachments, ammo, head light, battery) ----
  var left = false;
  try { left = localStorage.getItem('dto.dossierSide') === 'left'; } catch (e) {}
  function flip() {
    left = !left; try { localStorage.setItem('dto.dossierSide', left ? 'left' : 'right'); } catch (e) {}
    if (!el) return; el.classList.toggle('left', left);
    var b = el.querySelector('.dsSide'); if (b) b.innerHTML = left ? '&gt;' : '&lt;';
  }
  function H() { return Dossier.hooks || null; }
  function isBattery(it) { return !!it && it.kind === 'loot' && it.item === CONFIG.look.flashlight.battery.item; }
  function lightId(it) { return !!it && it.kind === 'loot' && (it.cat === 'light' || !!(window.AttachRules && AttachRules.powered(CONFIG.attachments, it.item))); }
  // A light's battery: 0..1, -1 no battery, null the light is no longer there
  function chargeOf(at) {
    if (!at) return null;
    if (H() && H().charge) return H().charge(at);
    if (at.item) return at.item.charge === undefined ? CONFIG.flashlights.foundCharge : at.item.charge;
    return null;
  }
  function batteryItem(c) { var b = LootRules.pickItem(CONFIG.loot, 'upgrade:' + CONFIG.look.flashlight.battery.item); if (b) { b.charge = c; b.count = 1; } return b; }
  function attItem(id) { var d = CONFIG.attachments.items[id]; return d ? LootRules.pickItem(CONFIG.loot, (d.cat || 'attachment') + ':' + id) : null; }
  function wdef(id) { return window.CombatRules ? CombatRules.weaponDef(CONFIG.weapons, id) : CONFIG.weapons[id]; }
  // The loaded ammo as an item: family, the kind of the round that fires next (else the one a reload takes first), n in the magazine
  function ammoOf(family, mag, rounds, favour) {
    if (!family || !CONFIG.loot.ammoName[family]) return null;
    var k = rounds && rounds.length ? rounds[rounds.length - 1] || '' : mag > 0 ? '' : favour || '';
    var a = LootRules.ammoItem(CONFIG.loot, family, Math.max(1, mag || 0), k || undefined); if (!a) return null;
    a._loaded = mag > 0 ? mag + (mag === 1 ? ' round' : ' rounds') : 'empty'; return a;
  }
  // [{ title, tiles: [{ label, item, ctx, none, empty, bat, level, sub }] }]
  function parts(it, cx) {
    var out = [], A = CONFIG.attachments;
    if (it.kind === 'weapon') {
      var hand = cx && cx.hand != null ? cx.hand : null, wd = wdef(it.weapon) || {}, atAt = hand != null ? { slot: hand } : { weapon: it };
      if (window.AttachRules && AttachRules.hasSlots(A, it.weapon) && !wd.multiAmmo) {
        out.push({ title: 'ATTACHMENTS', tiles: A.slots.map(function (slot) {
          var id = it.attach && it.attach[slot], can = AttachRules.slotOpen(A, CONFIG.weaponModels.views, it.weapon, slot), ai = id ? attItem(id) : null;
          return { label: A.slotNames[slot], item: ai, ctx: ai && lightId(ai) ? { at: slot === 'sight' ? { slot: atAt.slot, weapon: atAt.weapon, part: 'sight' } : atAt } : null, none: !can && !ai, empty: !ai, att: { att: slot, target: hand != null ? { slot: hand } : { item: it }, weapon: it.weapon } }; // att: a drop target (2026-11-22)
        }) });
      }
      if (wd.multiAmmo) { // the Hydra: one ammo type per set
        var hp = it.rounds && it.rounds.hydra ? it.rounds : null;
        out.push({ title: 'AMMO', tiles: [0, 1].map(function (i) {
          var q = hp && hp.sets[i], ai2 = q && q.type ? ammoOf(q.type, q.mag || 0, q.rounds, q.favour) : null;
          return { label: 'SET ' + (i + 1) + (hp && hp.active === i ? ' IN USE' : ''), item: ai2, empty: !ai2, sub: ai2 ? ai2._loaded : '' };
        }) });
      } else if (wd.family !== 'melee' && wd.fireMode !== 'melee' && wd.ammo && !wd.thrown) {
        var am = ammoOf(wd.ammo, it.mag || 0, Array.isArray(it.rounds) ? it.rounds.slice(0, it.mag || 0) : null, it.favour);
        out.push({ title: 'AMMO', tiles: [{ label: CONFIG.ammoKinds[wd.ammo] ? 'NEXT ROUND' : 'TYPE', item: am, empty: !am, sub: am ? am._loaded : '' }] });
      }
      // 2026-11-22 (Laurent): the Tactical item's battery, after the ammo: swap it here without opening the light's or laser's Dossier
      if (window.AttachRules && AttachRules.hasSlots(A, it.weapon) && !wd.multiAmmo && AttachRules.slotOpen(A, CONFIG.weaponModels.views, it.weapon, 'tactical')) {
        var tac = it.attach && it.attach.tactical && AttachRules.powered(A, it.attach.tactical) ? it.attach.tactical : null, tc = tac ? chargeOf(atAt) : null, th = tc != null && tc >= 0;
        out.push({ title: 'TACTICAL BATTERY', tiles: [tac ? { label: th ? Math.round(tc * 100) + '%' : 'NO BATTERY', item: th ? batteryItem(tc) : null, ctx: { inLight: atAt }, empty: !th, bat: atAt, level: th ? tc : null }
          : { label: 'NO TACTICAL', item: null, empty: true, none: true, tip: 'No Tactical item on this weapon.' }] });
      }
      // 2026-11-28 (Laurent): the Apex Sight runs on Batteries: its battery after the Tactical one, only while one is on the gun
      var sgt = window.AttachRules && it.attach && it.attach.sight && AttachRules.powered(A, it.attach.sight) ? it.attach.sight : null;
      if (sgt && !wd.multiAmmo) {
        var sAt = { slot: atAt.slot, weapon: atAt.weapon, part: 'sight' }, sc = chargeOf(sAt), sh = sc != null && sc >= 0;
        out.push({ title: 'SIGHT BATTERY', tiles: [{ label: sh ? Math.round(sc * 100) + '%' : 'NO BATTERY', item: sh ? batteryItem(sc) : null, ctx: { inLight: sAt }, empty: !sh, bat: sAt, level: sh ? sc : null }] });
      }
    } else if (it.kind === 'loot' && it.cat === 'helmet') {
      var hl = H() && H().headLight ? H().headLight(it) : { light: it.headLight || null, at: it.headLight ? { item: it.headLight } : null };
      // 2026-11-26 (Laurent): the mask on a helmet, like an attachment on a gun (a mask itself has no MASK part)
      if (window.HelmetRules && HelmetRules.slotOf(CONFIG.helmets, it.item) === 'helmet') {
        var mk = HelmetRules.canMask(CONFIG.helmets, it.item, 'weldingMask') === '';
        out.push({ title: 'MASK', tiles: [mk ? { label: it.mask ? it.mask.name.toUpperCase() : 'MASK', item: it.mask || null, empty: !it.mask, take: it.mask ? function () { if (H() && H().maskOff) H().maskOff(it); } : null, tip: it.mask ? 'On this helmet: click to take it off (into your grid).' : 'Drop a mask on this helmet to put it on.' }
          : { label: 'NO MASK', item: null, empty: true, none: true, tip: 'This helmet covers the face: it takes no mask.' }] });
      }
      out.push({ title: 'FLASHLIGHT', tiles: [{ label: 'HEAD LIGHT', item: hl.light, ctx: hl.light ? { at: hl.at } : null, empty: !hl.light, light: hl.light ? { piece: it, at: hl.at } : null, // 2026-12-01: drag it off
        tip: hl.light ? 'Drag the light out to take it off (a click puts it in your grid). Right-click: its Dossier.' : '' }] });
    }
    if (lightId(it)) {
      var at = (cx && cx.at) || { item: it }, c = chargeOf(at), has = c != null && c >= 0;
      out.push({ title: 'BATTERY', tiles: [{ label: has ? Math.round(c * 100) + '%' : 'NO BATTERY', item: has ? batteryItem(c) : null, ctx: { inLight: at }, empty: !has, bat: at, level: has ? c : null }] });
    }
    return out;
  }
  // Stats and parts: drawn at show and again at every refresh (a swap, an attachment put on)
  function dyn() {
    if (!el || !cur) return;
    var nb = C().bars;
    el.querySelector('.dsStats').innerHTML = stats(cur, ctx).map(function (x) {
      var bar = x[2] == null ? '' : '<div class="dsBar">' + Array.apply(null, Array(nb)).map(function (_, i) { return '<i' + (i < Math.round(clamp(x[2]) * nb) ? ' class="on"' : '') + '></i>'; }).join('') + '</div>';
      return '<div class="dsSt"><span class="l">' + esc(x[0]) + '</span><span class="v">' + esc(x[1]) + '</span>' + bar + '</div>'; }).join('');
    var box = el.querySelector('.dsParts'), P = parts(cur, ctx), px = C().partPx;
    box.innerHTML = ''; tiles = [];
    P.forEach(function (g) {
      var hd = document.createElement('div'); hd.className = 'dsH'; hd.innerHTML = esc(g.title) + (g.tiles.some(function (t) { return t.item; }) ? ' <span>RMB: ITS DOSSIER</span>' : ''); box.appendChild(hd);
      var row = document.createElement('div'); row.className = 'dsRow'; box.appendChild(row);
      g.tiles.forEach(function (t) {
        var b = document.createElement('div'); b.className = 'dsPart' + (t.none ? ' none' : '') + (t.empty ? ' empty' : '') + (t.bat ? ' bat' : '');
        b.style.width = px + 'px';
        var sq = document.createElement('div'); sq.className = 'dsSq'; sq.style.height = px + 'px'; b.appendChild(sq);
        if (t.item && H() && H().tile) {
          var ie = H().tile(t.item, 1, 1, px); ie.style.left = '2px'; ie.style.top = '2px'; ie.title = ''; sq.appendChild(ie);
          ie.oncontextmenu = function (e) { e.preventDefault(); e.stopPropagation(); show(t.item, null, t.ctx); };
          if (t.bat && H().dragBattery) ie.onmousedown = function (e) { if (e.button === 0) H().dragBattery(e, t.bat, t.item); };
          if (t.light && H().dragHeadLight) { ie.style.cursor = 'grab'; ie.onmousedown = function (e) { if (e.button === 0) { e.stopPropagation(); H().dragHeadLight(e, t.light.piece, t.item, t.light.at); } }; } // 2026-12-01 (Laurent): the head light moves from here
          if (t.take) { ie.style.cursor = 'pointer'; ie.onclick = function (e) { if (e.button === 0) { e.stopPropagation(); t.take(); } }; } // 2026-11-26: a mask off its helmet
        } else sq.innerHTML = '<span class="free">' + (t.none ? '&mdash;' : 'EMPTY') + '</span>';
        if (t.level != null) { var lv = document.createElement('i'); lv.className = 'dsLvl'; lv.innerHTML = '<b style="height:' + Math.round(clamp(t.level) * 100) + '%"></b>'; sq.appendChild(lv); }
        var lb = document.createElement('span'); lb.className = 'dsPl'; lb.textContent = t.label + (t.sub ? ' · ' + t.sub.toUpperCase() : ''); b.appendChild(lb);
        b.title = t.tip ? t.tip : t.bat ? 'Drop Batteries here to swap the battery; drag the battery out to take it out.' : t.none ? 'Nothing fits this weapon here.' : '';
        if (t.bat) b._bat = t.bat;
        if (t.att) { b._att = t.att; b.classList.add('attDrop'); b.title = t.none ? b.title : 'Drop an attachment here to put it on.'; }
        row.appendChild(b); tiles.push(t);
      });
    });
  }
  // After any change on the inventory screen: the live item again (a weapon in hand is a copy), its stats and parts
  function refresh() {
    if (!el || !cur) return;
    if (ctx && ctx.hand != null && H() && H().hand) { var f = H().hand(ctx.hand); if (!f || f.weapon !== cur.weapon) { hide(); return; } cur = f; }
    if (ctx && ctx.at && ctx.at.gear && H() && H().isGear && !H().isGear(cur)) ctx = { at: { item: cur } }; // taken off the FLASHLIGHT slot: now an item
    if (ctx && ctx.at && lightId(cur) && chargeOf(ctx.at) == null) { hide(); return; } // the gun light came off (a new item now)
    dyn();
  }
  // The light whose battery slot is under the pointer (a battery dropped there swaps), or null
  function batteryAt(e) {
    if (!el || !cur) return null;
    var bs = el.querySelectorAll('.dsPart.bat'); // 2026-11-28: a weapon can show two (Tactical and the Apex Sight)
    for (var i = 0; i < bs.length; i++) { var r = bs[i].getBoundingClientRect(); if (e.clientX >= r.left && e.clientX < r.right && e.clientY >= r.top && e.clientY < r.bottom) return bs[i]._bat; }
    return null;
  }
  // 2026-11-22 (Laurent): the attachment slot under the pointer { att, target, weapon } (an attachment dropped there goes on), or null
  function attAt(e) {
    if (!el || !cur || !e) return null;
    var bs = el.querySelectorAll('.dsPart.attDrop');
    for (var i = 0; i < bs.length; i++) { var r = bs[i].getBoundingClientRect(); if (e.clientX >= r.left && e.clientX < r.right && e.clientY >= r.top && e.clientY < r.bottom) return bs[i]._att; }
    return null;
  }
  function markAtt(e, okFn) { if (!el || !cur) return; Array.prototype.forEach.call(el.querySelectorAll('.dsPart.attDrop'), function (b) { b.classList.remove('ok', 'bad'); }); var a = attAt(e); if (!a) return; var b0 = Array.prototype.filter.call(el.querySelectorAll('.dsPart.attDrop'), function (b) { return b._att === a; })[0]; if (b0) b0.classList.add(okFn(a) ? 'ok' : 'bad'); }
  function markBattery(e, ok) { if (!el || !cur) return; var at = e ? batteryAt(e) : null; Array.prototype.forEach.call(el.querySelectorAll('.dsPart.bat'), function (b) { var on = !!at && b._bat === at; b.classList.toggle('ok', on && ok); b.classList.toggle('bad', on && !ok); }); }
  window.addEventListener('mousemove', function (e) { if (!drag) return; yaw += (e.clientX - drag[0]) * 0.012; pitch = Math.max(-1.2, Math.min(1.3, pitch + (e.clientY - drag[1]) * 0.01)); drag = [e.clientX, e.clientY]; });
  window.addEventListener('mouseup', function () { drag = null; });
  window.addEventListener('keydown', function (e) { if (cur && e.code === 'Escape') { hide(); if (window.Hub && Hub.shown && Hub.shown()) return; e.stopImmediatePropagation(); e.preventDefault(); } }, true); // 2026-11-23: on a HUB menu the Esc goes on (back to the ship, hub.js)

  // ---- the model: its own small renderer, drawing only while the panel is open ----
  function setup() {
    R = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    R.setClearColor(0x000000, 0); R.setPixelRatio(Math.min(2, window.devicePixelRatio || 1));
    scene = new THREE.Scene(); cam = new THREE.PerspectiveCamera(28, 1, 0.01, 50);
    scene.add(new THREE.HemisphereLight(0x9aa8ae, 0x2a2520, 0.8)); // the item viewer's studio light
    var k = new THREE.DirectionalLight(0xffe6c0, 1.0); k.position.set(1.2, 2.2, 1.4); scene.add(k);
    var rim = new THREE.DirectionalLight(0xf0b43c, 0.45); rim.position.set(-1.5, 0.8, -1.2); scene.add(rim);
  }
  function setModel(it) {
    if (model) { scene.remove(model); model.traverse(function (m) { if (m.isMesh && m.geometry) m.geometry.dispose(); }); model = null; }
    if (!it) return;
    var s = typeof ItemLook !== 'undefined' ? ItemLook.spec(it) : null, g = null;
    try { if (s) g = ItemLook.model(s); } catch (err) { console.warn('Dossier model', err); }
    el.querySelector('.dsNone').style.display = g ? 'none' : '';
    if (!g) return;
    if (!R) setup();
    g.traverse(function (m) { if (m.name === 'glow') m.visible = false; });
    var box = new THREE.Box3().setFromObject(g), c = box.getCenter(new THREE.Vector3());
    g.position.sub(c); model = new THREE.Group(); model.add(g); model.userData.r = box.getSize(new THREE.Vector3()).length() / 2 || 0.2;
    scene.add(model);
  }
  function tick(now) {
    raf = 0;
    if (!cur) return;
    raf = requestAnimationFrame(tick);
    var dt = Math.min(0.1, (now - last) / 1000); last = now;
    if (!model || !view) return;
    if (spin) yaw += C().spin * dt;
    var w = view.clientWidth, h = view.clientHeight; if (!w || !h) return;
    R.setSize(w, h, false);
    model.rotation.set(0, 0, 0); model.rotateX(pitch); model.rotateY(yaw);
    cam.aspect = w / h;
    var d = model.userData.r / Math.sin(cam.fov * Math.PI / 360) * 1.15 / Math.min(1, cam.aspect);
    cam.position.set(0, 0, d); cam.lookAt(0, 0, 0); cam.near = d / 50; cam.far = d * 4; cam.updateProjectionMatrix();
    R.render(scene, cam);
    var x = view.getContext('2d'); if (view.width !== R.domElement.width) { view.width = R.domElement.width; view.height = R.domElement.height; }
    x.clearRect(0, 0, view.width, view.height); x.drawImage(R.domElement, 0, 0);
  }

  return { name: name, show: show, hide: hide, tagStep: tagStep, tagToggle: tagToggle, shown: function () { return !!cur; }, item: function () { return cur; }, stats: stats, descKey: descKey,
    refresh: refresh, batteryAt: batteryAt, attAt: attAt, markAtt: markAtt, markBattery: markBattery, flip: flip, side: function () { return left ? 'left' : 'right'; }, parts: function () { return cur ? parts(cur, ctx) : null; }, ctx: function () { return ctx; }, hooks: null };
})();
