// The save file's shape (no graphics, no browser storage: save.js reads and writes). HUB menu H1, 2026-11-20
// (Laurent; R967, R968, R984, R985, R988; hub-menu-plan.md). H = CONFIG.hub. One save per slot.
var SaveRules = (function () {
  // inv: { cols, rows, quick: number of quick slots } (CONFIG.inventory)
  function create(H, mode, now, inv) {
    if (H.modes.indexOf(mode) < 0) throw new Error('unknown game mode ' + mode);
    var ch = ProgressRules.freshCharacter();
    return {
      version: H.saveVersion, mode: mode, created: now, played: now,
      build: 'dev', // 2026-11-26 (Laurent): the build that made the save, 'demo' or 'dev' (save.js create stamps it from CONFIG.build.demo; saves made before it count as 'dev'), so a later build can tell demo saves apart
      smokeSensitive: false, // 2026-11-25 (Laurent): Smoke Sensitive mode, picked when the save is made (cigarettes become candy bars, smoke-mode.js); never changed later
      name: '', // R1012 (Laurent): typed when the save is made (save.js create); older saves have none
      level: ch.level, xp: ch.xp, statPoints: ch.statPoints, stats: ch.stats, // R984: level 1, 0 points
      // 2026-11-23 (Laurent): no balance field: the currency is the Bolts item in the stash (HubRules.balance); an old save's credits number is turned into Bolts by check
      market: null, // 2026-11-23 the Matron's market (rules/market.js), made at the first sale or restock
      unlocked: H.traders.filter(function (t) { return t.open; }).map(function (t) { return t.id; }),
      stash: { cols: H.stash.cols, rows: H.stash.rows, items: [] },
      upgrades: { stash: 0 }, addons: {} /* 2026-11-22 built HUB add-ons, { jukebox: true } */,
      jukebox: { volume: 1, muted: false }, // 2026-11-23 (Laurent: "save them"): the Jukebox's volume share and mute (UPGRADES tab); older saves get it on first use (jukebox.js)
      loadout: emptyLoadout(inv),
      flags: {}, quests: {},
      tags: {}, // 2026-11-21 (Laurent, R1037 to R1040): item tags, item type key (TagRules.key) -> colour ids (CONFIG.inventory.tags); older saves get it on first tag
      wardrobe: { watchFace: null, uiColour: null, stickColour: null }, // 2026-11-23: uiColour = a CONFIG.ui.palettes key for the inventory, the HUB Raid screen and the watch (null = CONFIG.ui.colour; an old save's watchColour still counts, ui-look.js); // 2026-11-22: stickColour = a CONFIG.lightsticks.colours key (null = its defaultColour); // 2026-11-21 (Laurent): the player's look, set in the wardrobe; watchFace 'A' to 'E' (null = CONFIG.watch.faceStyle); watchColour a CONFIG.ui.palettes key (null = CONFIG.watch.facePalette)
      trust: null, smoked: 0, // R988: the Trust Factor and the smoked counter belong to the save (null = the game's start value)
      raids: 0, deaths: 0, extracts: 0,
      record: emptyRecord(), // 2026-11-20 CHARACTER tab record: lifetime kills by type, raid time, items extracted, XP (addRecord)
      shelves: {}, raidLong: false, // STOCKroom (save v2): each trader's shelf (HubRules.shelf, rolled when first seen); raidLong = this raid reached the restock time
      onboard: { step: 'find' }, // 2026-11-27 (Laurent): the Prologue onboarding (rules/onboarding.js); { done: true } once finished or skipped
      signStarts: {}, // 2026-11-27: map file names whose first raid has started facing the map sign (CONFIG.firstRaidSign)
      inRaid: false // HUB H3 (R997): true while a HUB raid is on; a save loaded still marked gets that raid's death
    };
  }

  function emptyRecord() { return { kills: {}, time: 0, longest: 0, items: 0, xp: 0 }; }
  // One finished raid added to the lifetime record. r: { died, time (s), kills: { kind: n }, items: extracted item count, xp }.
  // longest = the longest raid survived (extracts only). Raid, survive and MIA counts stay in save.raids / extracts / deaths.
  function addRecord(save, r) {
    var rec = save.record || (save.record = emptyRecord());
    Object.keys(r.kills || {}).forEach(function (k) { rec.kills[k] = (rec.kills[k] || 0) + (r.kills[k] || 0); });
    rec.time += r.time || 0;
    if (!r.died) { rec.longest = Math.max(rec.longest, r.time || 0); rec.items += r.items || 0; rec.xp += r.xp || 0; }
    return rec;
  }
  // Kills summed over a list of kinds (the Astropodae family: CONFIG.hub.record.astropodae)
  function killsOf(save, kinds) { var k = (save.record && save.record.kills) || {}; return kinds.reduce(function (n, t) { return n + (k[t] || 0); }, 0); }

  function emptyLoadout(inv) {
    var q = []; for (var i = 0; i < (inv.quick || 0); i++) q.push(null);
    return { inv: { cols: inv.cols, rows: inv.rows, items: [], quick: q, worn: null, wallet: null }, weapons: [], armour: null, light: null, helmet: null, face: null };
  }

  // Every item in the save (stash, loadout, inside Storage items), with a way to drop it.
  function eachList(save, fn) {
    function walk(list) {
      fn(list);
      list.forEach(function (it) { if (it && it.inner && it.inner.items) walk(it.inner.items); });
    }
    walk(save.stash.items);
    var lo = save.loadout;
    walk(lo.inv.items); walk(lo.weapons);
    [lo.inv.worn, lo.inv.wallet, lo.armour, lo.light, lo.helmet, lo.face].concat(lo.inv.quick || []).forEach(function (it) { if (it && it.inner) walk(it.inner.items); }); // 2026-11-21: helmet, face
  }

  // Does the game still know this item? L = CONFIG.loot, M = CONFIG.meds, W = CONFIG.weapons (optional)
  function knownItem(L, M, W, it) {
    if (!it || typeof it !== 'object') return false;
    if (it.kind === 'weapon') return !!(L.weaponGrid[it.weapon] || (W && W[it.weapon]));
    if (it.kind === 'ammo') return !!(L.ammoFound && L.ammoFound[it.family]);
    if (it.kind === 'med') return !!(M && M[it.rarity] && M[it.rarity][it.med]);
    if (it.kind === 'loot' || it.kind === 'storage') return ((L.items || {})[it.cat] || []).some(function (d) { return d.id === it.item; });
    return true; // keys and ??? boxes
  }

  // Check a loaded save: fill missing fields, bring old versions up to date, drop items the game no longer knows.
  // known(it) -> bool. Returns { save, warnings }.
  // sizeFn (optional, 2026-11-21): it -> [w, h] its size today, or null (resize below)
  function check(H, save, known, inv, sizeFn) {
    var warnings = [];
    if (!save || typeof save !== 'object' || H.modes.indexOf(save.mode) < 0) return { save: null, warnings: ['not a save'] };
    var base = create(H, save.mode, save.created || 0, inv);
    // 2026-11-27 (Prologue): a save from before the onboarding that had taken a quest skips it (the Prologue counted done, so the
    // Old Man's three quests stay offered) and keeps a lighter (no quest after the Prologue gives one); one with no quest yet gets it.
    if (save.onboard === undefined) {
      var hadQ = Object.keys(save.quests || {}).length > 0, OQ = H.onboarding && H.onboarding.quest;
      save.onboard = hadQ ? { done: true, skipped: true } : { step: 'find' };
      if (hadQ) { save.lighter = true; if (OQ && !save.quests[OQ]) save.quests[OQ] = { state: 'done', progress: 1, got: [], skipped: true }; }
    }
    Object.keys(base).forEach(function (k) { if (save[k] === undefined) { save[k] = base[k]; } });
    ProgressRules.STATS.forEach(function (k) { if (typeof save.stats[k] !== 'number') save.stats[k] = 0; });
    upgrade(H, save, warnings);
    // 2026-11-28 (Laurent): Ballistics Rounds split into Light and Heavy. Every old round becomes Heavy; old Shock Rounds (Light only)
    // become Light Shock. A loaded gun drops a kind its ammo type does not have (Heavy has no Shock, Light has no Frag) and loads the regular kind.
    var W0 = typeof CONFIG !== 'undefined' ? CONFIG.weapons : null, HEAVYKINDS = { '': 1, ap: 1, frag: 1 }, LIGHTKINDS = { '': 1, ap: 1, shock: 1 };
    function reammo(it) {
      if (!it) return;
      if (it.kind === 'ammo' && it.family === 'ballistic') it.family = it.variant === 'shock' ? 'light' : 'heavy';
      if (it.kind === 'weapon' && it.weapon) {
        var wc = W0 && W0[it.weapon], ok = wc && wc.ammo === 'heavy' ? HEAVYKINDS : wc && wc.ammo === 'light' ? LIGHTKINDS : null;
        if (ok && Array.isArray(it.rounds)) it.rounds = it.rounds.map(function (k) { return ok[k || ''] ? k : ''; });
        if (ok && it.favour && !ok[it.favour]) it.favour = '';
        if (it.rounds && it.rounds.hydra && it.rounds.sets) it.rounds.sets.forEach(function (st) { if (st && st.type === 'ballistic') { st.type = 'heavy'; if (Array.isArray(st.rounds)) st.rounds = st.rounds.map(function (k) { return HEAVYKINDS[k || ''] ? k : ''; }); } if (st && st.want && st.want.type === 'ballistic') st.want.type = 'heavy'; });
      }
    }
    eachList(save, function (list) { list.forEach(reammo); });
    var lo1 = save.loadout; [lo1.armour, lo1.light, lo1.helmet, lo1.face, lo1.inv.worn, lo1.inv.wallet].concat(lo1.inv.quick || []).forEach(reammo);
    Object.keys(save.shelves || {}).forEach(function (id) { var sh = save.shelves[id]; if (Array.isArray(sh)) sh.forEach(function (e) { if (e) reammo(e.item); }); });
    // 2026-11-23 (Laurent): the BPHS and the Light Stick moved from Valuables to Hardware (cat 'upgrade'); old saves follow
    var MOVED = { 'valuable:brokenHolo': 'upgrade', 'valuable:lightstick': 'upgrade' };
    function recat(it) { if (it && it.kind === 'loot' && MOVED[it.cat + ':' + it.item]) it.cat = MOVED[it.cat + ':' + it.item]; }
    eachList(save, function (list) { list.forEach(recat); });
    // 2026-11-28 (Laurent): the Pipe is a melee weapon now (CONFIG.weapons.pipe). An old Pipe (Hardware) becomes the weapon, same
    // place and size; its uid stays
    function repipe(it) {
      if (!it || it.kind !== 'loot' || it.item !== 'pipe') return;
      var g = (typeof CONFIG !== 'undefined' && CONFIG.loot.weaponGrid.pipe) || [3, 1], wr = typeof CONFIG !== 'undefined' && CONFIG.loot.weaponsByRarity, rar = 'uncommon';
      if (wr) Object.keys(wr).forEach(function (r) { if (wr[r].indexOf('pipe') >= 0) rar = r; });
      ['item', 'name', 'stack', 'count', 'unusable'].forEach(function (k) { delete it[k]; });
      it.cat = 'weapon'; it.kind = 'weapon'; it.weapon = 'pipe'; it.rarity = rar; it.mag = 0;
      it.w = g[0]; it.h = g[1]; // unrotated size (InvRules.size turns it by it.rot)
    }
    eachList(save, function (list) { list.forEach(repipe); });
    Object.keys(save.shelves || {}).forEach(function (id) { var sh = save.shelves[id]; if (Array.isArray(sh)) sh.forEach(function (e) { if (e) repipe(e.item); }); });
    var lo0 = save.loadout; [lo0.armour, lo0.light, lo0.helmet, lo0.face, lo0.inv.worn, lo0.inv.wallet].concat(lo0.inv.quick || []).forEach(recat);
    Object.keys(save.shelves || {}).forEach(function (id) { var sh = save.shelves[id]; if (Array.isArray(sh)) sh.forEach(function (e) { if (e) recat(e.item); }); });
    function keep(it) { if (!it) return true; if (known(it)) return true; warnings.push('dropped an item the game no longer knows: ' + (it.item || it.weapon || it.family || it.med || it.kind)); return false; }
    eachList(save, function (list) { for (var i = list.length - 1; i >= 0; i--) if (!keep(list[i])) list.splice(i, 1); });
    var lo = save.loadout;
    ['armour', 'light', 'helmet', 'face'].forEach(function (k) { if (!keep(lo[k])) lo[k] = null; }); // 2026-11-21: helmet, face
    if (!keep(lo.inv.worn)) lo.inv.worn = null;
    if (!keep(lo.inv.wallet)) lo.inv.wallet = null; // 2026-11-28: the KEYCARDS slot
    (lo.inv.quick || []).forEach(function (it, i) { if (!keep(it)) lo.inv.quick[i] = null; });
    Object.keys(save.shelves || {}).forEach(function (id) { // items sold to a trader (R1009) the game no longer knows
      var sh = save.shelves[id]; if (!Array.isArray(sh)) { delete save.shelves[id]; return; }
      for (var i = sh.length - 1; i >= 0; i--) if (sh[i] && sh[i].sold && !keep(sh[i].item)) sh.splice(i, 1);
    });
    // 2026-11-23 (Laurent): Bolts are the currency. 4 -> 5: save.credits (a number; an older per-trader object is dropped, R1400) becomes Bolts in the
    // stash (it grows rows if it must), then the field goes. Every Bolts item takes today's stack size (it was 10 as loot).
    if (H.currency && typeof HubRules !== 'undefined') {
      eachList(save, function (list) { list.forEach(function (it) { if (HubRules.isBolts(H, it)) it.stack = H.currency.stack; }); });
      if (typeof save.credits === 'number' && save.credits > 0) {
        var n = Math.floor(save.credits), guard = 0;
        while (!HubRules.earn(H, save, n) && guard++ < 200) save.stash.rows++;
        warnings.push('turned ' + n + ' credits into ' + n + ' Bolts in the stash');
      }
    }
    delete save.credits;
    // 2026-11-28 (Laurent): every Trust Factor within CONFIG.trust min..max (-10..+10): below goes to min, above to max
    var TR = typeof CONFIG !== 'undefined' && CONFIG.trust;
    if (TR && typeof TR.min === 'number' && typeof TR.max === 'number') {
      var fit = function (v, what) { var c = Math.max(TR.min, Math.min(TR.max, v)); if (c !== v) warnings.push(what + ' Trust Factor ' + v + ' put back at ' + c); return c; };
      if (typeof save.trust === 'number') save.trust = fit(save.trust, 'Mercenary');
      var ft = save.factionTrust; if (ft && typeof ft === 'object') Object.keys(ft).forEach(function (k) { if (typeof ft[k] === 'number') ft[k] = fit(ft[k], k); });
    }
    if (sizeFn) resize(save, sizeFn, warnings);
    return { save: save, warnings: warnings };
  }

  // Its size today for a named loot item (CONFIG.loot.items[cat][..].grid), else null. L = CONFIG.loot
  function sizeOf(L, it) {
    if (!it || (it.kind !== 'loot' && it.kind !== 'storage')) return null;
    var d = ((L.items || {})[it.cat] || []).filter(function (x) { return x.id === it.item; })[0];
    return d && d.grid ? d.grid : null;
  }

  // 2026-11-21 (Laurent: "resize the old ones too"): items whose size changed since they were saved take today's size (any version, so a later
  // size change is picked up too). In a grid each keeps its spot when it still fits there (either way round), else takes the first free spot
  // in the same grid; when its grid has no room it goes to the stash, which grows rows for it when full. Items out of grids (quick slots,
  // worn, sold on a shelf) just take the new size.
  function resize(save, sizeFn, warnings) {
    function fix(it) { var g = it && sizeFn(it); if (!g || (it.w === g[0] && it.h === g[1])) return false; it.w = g[0]; it.h = g[1]; return true; }
    function foot(it, rot) { return rot ? [it.h, it.w] : [it.w, it.h]; }
    function occ(grid, skip) { var u = []; grid.items.forEach(function (it) { if (skip.indexOf(it) < 0 && it.x >= 0) mark(u, grid, it, it.x, it.y, it.rot, 1); }); return u; }
    function mark(u, grid, it, x, y, rot, v) { var f = foot(it, rot); for (var yy = y; yy < y + f[1]; yy++) for (var xx = x; xx < x + f[0]; xx++) u[yy * grid.cols + xx] = v; }
    function free(u, grid, it, x, y, rot) {
      var f = foot(it, rot); if (x < 0 || y < 0 || x + f[0] > grid.cols || y + f[1] > grid.rows) return false;
      for (var yy = y; yy < y + f[1]; yy++) for (var xx = x; xx < x + f[0]; xx++) if (u[yy * grid.cols + xx]) return false;
      return true;
    }
    function put(u, grid, it, keepSpot) { // true when placed (it.x, it.y, it.rot set)
      var rots = it.w === it.h ? [!!it.rot] : [!!it.rot, !it.rot], r, x, y;
      if (keepSpot && it.x >= 0) for (r = 0; r < rots.length; r++) if (free(u, grid, it, it.x, it.y, rots[r])) { it.rot = rots[r]; mark(u, grid, it, it.x, it.y, it.rot, 1); return true; }
      for (r = 0; r < rots.length; r++) for (y = 0; y < grid.rows; y++) for (x = 0; x < grid.cols; x++) if (free(u, grid, it, x, y, rots[r])) { it.x = x; it.y = y; it.rot = rots[r]; mark(u, grid, it, x, y, it.rot, 1); return true; }
      return false;
    }
    var grids = [], lo = save.loadout, homeless = [];
    function addGrid(g) { if (!g || !Array.isArray(g.items) || !g.cols) return; grids.push(g); g.items.forEach(function (it) { if (it && it.inner) addGrid(it.inner); }); }
    addGrid(save.stash); addGrid(lo.inv);
    [lo.inv.worn, lo.inv.wallet, lo.armour, lo.light, lo.helmet, lo.face].concat(lo.inv.quick || []).forEach(function (it) { if (it) { fix(it); if (it.inner) addGrid(it.inner); } });
    (lo.weapons || []).forEach(fix);
    Object.keys(save.shelves || {}).forEach(function (id) { (save.shelves[id] || []).forEach(function (r) { if (r && r.item) fix(r.item); }); });
    grids.forEach(function (g) {
      var changed = g.items.filter(fix); if (!changed.length) return;
      var u = occ(g, changed);
      changed.forEach(function (it) { if (!put(u, g, it, true)) { g.items.splice(g.items.indexOf(it), 1); homeless.push(it); } });
    });
    if (!homeless.length) return;
    var st = save.stash, us = occ(st, []);
    homeless.forEach(function (it) {
      while (!put(us, st, it, false)) st.rows++;
      st.items.push(it);
      warnings.push('moved ' + (it.name || it.item) + ' to the stash (it is bigger now)');
    });
  }

  // Old save versions brought up to date, one step at a time. 1 -> 2 (STOCKroom): shelves {} (filled in by check from create;
  // each trader's shelf is rolled the first time it is seen)
  function upgrade(H, save, warnings) {
    if (typeof save.version !== 'number') save.version = 1;
    if (save.version > H.saveVersion) warnings.push('save made by a newer build (version ' + save.version + ')');
    reshapeStash(H, save, warnings); // any version: runs whenever the stash is not CONFIG.hub.stash.cols wide (a cached old script may have stamped 3 already)
    save.version = Math.max(save.version, H.saveVersion);
  }
  // 2 -> 3 (2026-11-21, Laurent: Tarkov-style stash, 10 wide, scrolls down): the stash takes CONFIG.hub.stash.cols columns,
  // the same slot count or more (base rows + rowsPerUpgrade per upgrade done). Items are repacked once, biggest first.
  function reshapeStash(H, save, warnings) {
    var s = save.stash; if (!s || !Array.isArray(s.items) || s.cols === H.stash.cols) return;
    var cols = H.stash.cols, rows = Math.max(H.stash.rows + H.stash.rowsPerUpgrade * ((save.upgrades && save.upgrades.stash) || 0), Math.ceil(s.cols * s.rows / cols));
    // its own first-fit packer: this file loads before InvRules (save.js reads the slot at page load)
    var items = s.items.slice().sort(function (a, b) { return b.w * b.h - a.w * a.h || Math.max(b.w, b.h) - Math.max(a.w, a.h); });
    for (var tries = 0; tries < 50; tries++, rows++) {
      var used = [], spots = [];
      var ok = items.every(function (it) {
        var rots = it.w === it.h ? [!!it.rot] : [!!it.rot, !it.rot];
        for (var r = 0; r < rots.length; r++) { var w = rots[r] ? it.h : it.w, hh = rots[r] ? it.w : it.h;
          for (var y = 0; y + hh <= rows; y++) for (var x = 0; x + w <= cols; x++) {
            var free = true; for (var yy = y; yy < y + hh && free; yy++) for (var xx = x; xx < x + w; xx++) if (used[yy * cols + xx]) { free = false; break; }
            if (!free) continue;
            for (yy = y; yy < y + hh; yy++) for (xx = x; xx < x + w; xx++) used[yy * cols + xx] = 1;
            spots.push([it, x, y, rots[r]]); return true;
          } }
        return false;
      });
      if (ok) { spots.forEach(function (p) { p[0].x = p[1]; p[0].y = p[2]; p[0].rot = p[3]; }); s.cols = cols; s.rows = rows; return; }
    }
    warnings.push('the stash could not be reshaped to ' + cols + ' columns; kept as it was');
  }

  // Fresh uids for every item, so loaded items never share a uid with items rolled this session. nextUid() -> number
  function relabel(save, nextUid) {
    function one(it) { if (it) { it.uid = nextUid(); if (it.headLight) one(it.headLight); if (it.mask) one(it.mask); } } // 2026-11-21: a helmet's light (it.headLight); 2026-11-26: its mask (it.mask)
    eachList(save, function (list) { list.forEach(one); });
    var lo = save.loadout;
    [lo.inv.worn, lo.inv.wallet, lo.armour, lo.light, lo.helmet, lo.face].concat(lo.inv.quick || []).forEach(one);
    Object.keys(save.shelves || {}).forEach(function (id) { (save.shelves[id] || []).forEach(function (r) { if (r && r.sold) one(r.item); }); }); // sold items (R1011)
  }

  // What the slot picker shows
  function summary(save) {
    if (!save) return null;
    return { mode: save.mode, level: save.level, played: save.played, raids: save.raids, name: save.name || '', smokeSensitive: !!save.smokeSensitive };
  }

  // Hardcore death (R977): back to level 1, 0 XP, base stats. Quests, flags, credits, upgrades and stash stay (R985).
  function resetCharacter(save) {
    var ch = ProgressRules.freshCharacter();
    save.level = ch.level; save.xp = ch.xp; save.statPoints = ch.statPoints; save.stats = ch.stats;
  }

  return { create: create, emptyLoadout: emptyLoadout, knownItem: knownItem, sizeOf: sizeOf, resize: resize, check: check, relabel: relabel,
    summary: summary, resetCharacter: resetCharacter, eachList: eachList, addRecord: addRecord, killsOf: killsOf };
})();
