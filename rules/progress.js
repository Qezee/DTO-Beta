// XP, levels, stats and death by game mode (no graphics). HUB menu H1, 2026-11-20 (Laurent; brief v2.39, hub-menu-plan.md).
// H = CONFIG.hub. A "character" is { level, xp, statPoints, stats: { hp, speed, endurance, strength, dexterity, precision } }.
// A "loadout" is what the player carries: { inv: grid (InvRules, with quick and worn), weapons: [weapon items], armour, light }.
var ProgressRules = (function () {
  var STATS = ['hp', 'speed', 'endurance', 'strength', 'dexterity', 'precision'];

  // One stat's multiplier for n points: 'add' = +(per - 1) a point (R994 default), 'multiply' = per ^ n
  function bonus(per, n, stack) { n = n || 0; return stack === 'multiply' ? Math.pow(per, n) : 1 + (per - 1) * n; }

  // What the six stats do in the raid (R987). spreadMul < 1 tightens the spread (Precision divides it).
  // 2026-11-29 stat review (R1975 to R1980): the side effects of H.statsSide. more(): +share a point (1 + share x n, or share+1 ^ n
  // when stacking multiplies); less(): -share a point, never under H.sideMin.
  function more(share, n, stack) { return bonus(1 + (share || 0), n, stack); }
  function less(H, share, n, stack) {
    n = n || 0; share = share || 0;
    var v = stack === 'multiply' ? Math.pow(1 - share, n) : 1 - share * n;
    return Math.max(H.sideMin == null ? 0.1 : H.sideMin, v);
  }
  function effects(H, stats) {
    var s = stats || {}, P = H.statsPer, st = H.statStack, S = H.statsSide || {};
    var sh = S.hp || {}, ss = S.speed || {}, se = S.endurance || {}, sg = S.strength || {}, sd = S.dexterity || {}, sp = S.precision || {};
    return {
      hpMax: H.statsBase.hpMax + P.hp * (s.hp || 0),
      staminaMax: H.statsBase.stamina + P.endurance * (s.endurance || 0),
      speedMul: bonus(P.speed, s.speed, st),          // walk, sprint and crouch speed
      meleeMul: bonus(P.strength, s.strength, st),    // melee damage
      throwMul: S.strength ? more(sg.throwDist, s.strength, st) : bonus(P.strength, s.strength, st), // maximum throw distance
      reloadMul: bonus(P.dexterity, s.dexterity, st), // reload speed (animation and sound follow)
      lootMul: S.dexterity ? more(sd.loot, s.dexterity, st) : bonus(P.dexterity, s.dexterity, st), // looting speed
      spreadMul: 1 / bonus(P.precision, s.precision, st),
      recoilMul: precisionRecoil(H.precisionRecoil, s.precision), // 2026-11-29: every gun's recoil x this
      // Health
      bleedFadeMul: more(sh.bleedFade, s.hp, st),     // Bleed stacks wear off this many times as fast
      healMul: more(sh.heal, s.hp, st),               // meds and food heal x this
      shakeMul: less(H, sh.biteShake, s.hp, st),      // the view's jolt when hit x this
      // Speed
      swimMul: more(ss.swim, s.speed, st),            // swim speed x this
      wadeSlowMul: less(H, ss.wade, s.speed, st),     // Shallow water's slowdown x this
      accelMul: more(ss.accel, s.speed, st),          // acceleration x this
      // Endurance
      regenDelayMul: less(H, se.regenDelay, s.endurance, st), // the wait before stamina refills x this
      regenRateMul: more(se.regenRate, s.endurance, st),      // stamina refill rate x this
      emptyPenaltyMul: less(H, se.emptyEase, s.endurance, st), // the empty-bar penalties x this (1 = as configured, 0 = none)
      // Strength
      pryMul: more(sg.pry, s.strength, st),           // prying speed x this
      shoveMul: more(sg.shove, s.strength, st),       // melee shove distance x this
      heavyRecoverMul: 1 / more(sg.heavyRecover, s.strength, st), // the heavy weapons' recover phase time x this
      heavy: sg.heavy || [],
      // Dexterity
      swapMul: more(sd.swap, s.dexterity, st),        // weapon swap and draw speed x this
      useMul: more(sd.use, s.dexterity, st),          // meds, Batteries and food use speed x this
      quietMul: less(H, sd.quiet, s.dexterity, st),   // reload and looting noise radius x this
      // Precision
      aimSwayMul: less(H, sp.aimSway, s.precision, st), // sway while aiming down sights x this
      aimFlinchMul: less(H, sp.aimFlinch, s.precision, st) // the jolt when hit while aiming x this (on top of shakeMul)
    };
  }

  // The empty-stamina penalties eased by Endurance: each penalty's gap to "no penalty" x k (k = emptyPenaltyMul)
  function easedStamina(cfg, fx) {
    if (!fx) return cfg;
    var k = fx.emptyPenaltyMul == null ? 1 : fx.emptyPenaltyMul, o = {};
    for (var key in cfg) o[key] = cfg[key];
    o.regenDelay = cfg.regenDelay * (fx.regenDelayMul == null ? 1 : fx.regenDelayMul);
    o.regenPerSec = cfg.regenPerSec * (fx.regenRateMul == null ? 1 : fx.regenRateMul);
    o.emptyMeleeDamage = 1 - (1 - cfg.emptyMeleeDamage) * k;
    o.emptyMeleeTime = 1 + (cfg.emptyMeleeTime - 1) * k;
    o.emptySprintFactor = 1 - (1 - cfg.emptySprintFactor) * k;
    o.emptyJumpSpeed = 1 - (1 - cfg.emptyJumpSpeed) * k;
    return o;
  }

  // 2026-11-29 (Laurent): Precision takes R.perPoint off the recoil a point, never under R.min (R1981: 5% a point)
  function precisionRecoil(R, n) { if (!R) return 1; return Math.max(R.min, 1 - R.perPoint * (n || 0)); }

  function toNext(H, level) { return H.xp.levelCost * level; }

  // Every item in a list, the ones inside Storage items too (R996: an item in a pouch counts on its own)
  function flatten(items, out) {
    out = out || [];
    (items || []).forEach(function (it) {
      if (!it) return;
      out.push(it);
      if (it.inner && it.inner.items) flatten(it.inner.items, out);
      if (it.headLight) flatten([it.headLight], out); // 2026-11-21: the light on a helmet or Welder Mask
      if (it.mask) flatten([it.mask], out); // 2026-11-26: the mask on a helmet (one HEADGEAR item)
    });
    return out;
  }

  // The XP for one extracted raid (R972, R976 to R980, R996).
  // raid: { time: seconds, kills: { astropod: n, ... }, items: [the items carried out] }
  function raidXp(H, raid) {
    var X = H.xp, min = (raid.time || 0) / 60;
    var time = min >= X.timeMin ? X.timePer * min / X.timeMin : 0;
    var kills = 0, killParts = {};
    Object.keys(raid.kills || {}).forEach(function (k) {
      var v = (X.kills[k] || 0) * raid.kills[k]; if (!raid.kills[k]) return;
      killParts[k] = { count: raid.kills[k], xp: v }; kills += v;
    });
    var items = 0, itemParts = {};
    flatten(raid.items).forEach(function (it) {
      if (X.foundInRaidOnly && !it.fir) return;
      var r = it.quest ? 'quest' : it.rarity || 'common', v = X.rarity[r] || 0;
      if (!itemParts[r]) itemParts[r] = { count: 0, xp: 0 };
      itemParts[r].count++; itemParts[r].xp += v; items += v;
    });
    return { time: time, minutes: min, kills: kills, killParts: killParts, items: items, itemParts: itemParts,
      total: Math.floor(time + kills + items + 1e-9) }; // the raid total rounded down [CLAUDE, decisions.md]
  }

  // Add XP to a character; several levels at once are fine. Returns the levels gained.
  function addXp(H, ch, gain) {
    ch.xp += Math.max(0, gain || 0);
    var up = 0;
    while (ch.xp >= toNext(H, ch.level)) { ch.xp -= toNext(H, ch.level); ch.level++; ch.statPoints++; up++; }
    return up;
  }

  function spend(H, ch, stat) {
    if (STATS.indexOf(stat) < 0 || ch.statPoints < 1) return false;
    if (H.statCap && (ch.stats[stat] || 0) >= H.statCap) return false;
    ch.stats[stat] = (ch.stats[stat] || 0) + 1; ch.statPoints--;
    return true;
  }

  function freshCharacter() { var s = {}; STATS.forEach(function (k) { s[k] = 0; }); return { level: 1, xp: 0, statPoints: 0, stats: s }; }

  function clone(o) { return o == null ? o : JSON.parse(JSON.stringify(o)); }
  function isKey(it) { return it && it.kind === 'key'; }

  // Keys inside an item (any depth), taken out of it (Easy keeps keys even when their pouch is lost, R968)
  function pullKeys(it, out) {
    if (!it || !it.inner) return out;
    it.inner.items = it.inner.items.filter(function (c) {
      if (isKey(c)) { out.push(c); return false; }
      pullKeys(c, out); return true;
    });
    return out;
  }

  function emptyGrid(inv) {
    var g = { cols: inv.cols, rows: inv.rows, items: [] };
    if (inv.quick) g.quick = inv.quick.map(function () { return null; });
    if ('worn' in inv) g.worn = null;
    if ('wallet' in inv) g.wallet = null; // 2026-11-28: the KEYCARDS slot
    return g;
  }

  // What death takes, by the save's mode (R968, R976, R977, R981, R993).
  // Returns { loadout: what is left on the character, lost: [items], rescued: [keys that must be placed again],
  //           resetCharacter: true for Hardcore (level 1, 0 XP, base stats; stash, quests, flags, credits, upgrades kept) }.
  // rescued keys come out of a lost Storage item; the caller puts them back in the grid (or the stash when full).
  function death(H, mode, loadout, rand) {
    var lo = clone(loadout), lost = [], rescued = [];
    // 2026-11-28 (Laurent): the worn Keycard Wallet (KEYCARDS slot) and its keycards are kept on the modes in H.walletKept (every mode, R1888)
    var keepWallet = (H.walletKept || []).indexOf(mode) >= 0;
    if (mode !== 'easy') {
      lost = flatten([].concat(lo.weapons || [], [lo.armour, lo.light, lo.helmet, lo.face, lo.inv.worn, keepWallet ? null : lo.inv.wallet], lo.inv.items, lo.inv.quick || []));
      var inv = emptyGrid(lo.inv); if (keepWallet && lo.inv.wallet) inv.wallet = lo.inv.wallet;
      return { loadout: { inv: inv, weapons: [], armour: null, light: null, helmet: null, face: null }, lost: lost, rescued: [], resetCharacter: mode === 'hardcore' };
    }
    // Easy: equipped weapons, armour, flashlight and keys are kept (2026-11-28: the worn Keycard Wallet too, it holds only keys); half the rest is lost, counted by item (a Storage
    // item with everything in it is one item), the count of lost items rounded down, picked at random.
    var pool = [];
    lo.inv.items.forEach(function (it) { if (!isKey(it)) pool.push({ where: 'grid', it: it }); });
    (lo.inv.quick || []).forEach(function (it, i) { if (it && !isKey(it)) pool.push({ where: 'quick', i: i, it: it }); });
    if (lo.inv.worn) pool.push({ where: 'worn', it: lo.inv.worn });
    var n = Math.floor(pool.length * H.easyLoss + 1e-9);
    for (var i = pool.length - 1; i > 0; i--) { var j = Math.floor(rand() * (i + 1)); if (j > i) j = i; var t = pool[i]; pool[i] = pool[j]; pool[j] = t; }
    pool.slice(0, n).forEach(function (p) {
      pullKeys(p.it, rescued);
      lost.push(p.it);
      if (p.where === 'grid') lo.inv.items.splice(lo.inv.items.indexOf(p.it), 1);
      else if (p.where === 'quick') lo.inv.quick[p.i] = null;
      else lo.inv.worn = null;
    });
    return { loadout: lo, lost: lost, rescued: rescued, resetCharacter: false };
  }

  return { STATS: STATS, bonus: bonus, effects: effects, easedStamina: easedStamina, toNext: toNext, flatten: flatten, raidXp: raidXp, addXp: addXp,
    spend: spend, freshCharacter: freshCharacter, death: death };
})();
