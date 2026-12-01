// Astropod size variants (Laurent, after Round 14): pure logic, no graphics. Runs in the browser and the tests.
// Each Astropod rolls a size factor s at spawn (CONFIG.astropods.size.min .. max, 0.3 .. 1.2).
// Two steps: first "tiny or not" (S.tinyChance per kind of space), then the size: tiny ones in [S.min, S.tinyBelow),
// the others in [S.tinyBelow, cap] with the space's lean (rooms lean big, corridors and the junction lean small).
// Size sets HP, contact damage, speed, colour, body and head Armour Level and the Bio drop (chance and rarity).
// Tiny ones (s < S.tinyBelow): no armour, flat HP (S.tinyHp), no Bio drop. Others: HP along S.hpBySize (R462).
var PodSize = (function () {
  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }

  // Smallest non-tiny size (0.8): the bottom of the normal range. Configs without tinyBelow have no tiny ones.
  function lo(S) { return typeof S.tinyBelow === 'number' ? S.tinyBelow : S.min; }
  function isTiny(S, s) { return s < lo(S) - 1e-9; }
  // Over the normal range: -1 at its smallest (0.8, and below), 0 at s = 1, +1 at the largest
  function signed(S, s) { return s >= 1 ? clamp((s - 1) / (S.max - 1), 0, 1) : -clamp((1 - s) / (1 - lo(S)), 0, 1); }

  // Chance that an Astropod spawning in a space of this kind is tiny (kinds not listed: never)
  function tinyChance(S, kind) { return (S.tinyChance && S.tinyChance[kind]) || 0; }

  // Roll a size for an Astropod spawning in a space of this kind ('room', 'corridor', 'junction', ...).
  // S.skew[kind] = { lean: 'big' | 'small', k }: u = rand^k leans to 0 (small), 1 - rand^k leans to 1 (big).
  // A kind with no entry rolls evenly.
  // The lean works inside [tinyBelow, maxFor(S, kind)]: corridors roll only up to S.corridorMax (R62).
  // Step 1: tiny with tinyChance(S, kind); a tiny one rolls evenly in [S.min, S.tinyBelow) (no lean).
  // Step 2 (not tiny): rollNormal, the same roll as before tiny ones existed.
  // t (optional): seconds into the run. With S.timeRamp, small ones are likelier early and big ones grow likelier
  // as the run goes on (Laurent, 2026-11-11). Without t (debug spawns, old tests) the roll is the plain one.
  // late (optional, 2026-12-01 Laurent: "On the RIG raid, Astropods 0.8x or bigger only spawn after the 7th minute"):
  // { size, after }: before `after` s into the run, the roll stays under `size` (evenly in [S.min, size)). No t = no gate.
  function roll(S, kind, rand, t, late) {
    if (late && typeof t === 'number' && t < late.after && late.size > S.min) return S.min + (Math.min(late.size, S.max) - S.min) * rand() * 0.999999;
    var tc = tinyChance(S, kind) * rampAt(S, t, 'tinyMul');
    if (tc > 0 && rand() < Math.min(tc, 0.95)) return S.min + (lo(S) - S.min) * rand();
    return rollNormal(S, kind, rand, t);
  }
  function rollNormal(S, kind, rand, t) {
    var sk = S.skew[kind], r = rand(), u = r;
    if (sk && sk.lean === 'small') u = Math.pow(r, sk.k);
    else if (sk && sk.lean === 'big') u = 1 - Math.pow(r, sk.k);
    // Time ramp on top of the space's lean: u^e, e > 1 leans small (early), e < 1 leans big (late)
    u = Math.pow(u, rampAt(S, t, 'lean'));
    return lo(S) + (maxFor(S, kind) - lo(S)) * u;
  }
  // The late-big gate for a map file (S.lateBig = { maps: [...], size, after }), or null when the map has none
  function lateFor(S, mapFile) {
    var L = S.lateBig;
    return L && mapFile && (L.maps || []).indexOf(mapFile) >= 0 ? { size: L.size, after: L.after } : null;
  }
  // S.timeRamp = { fullAt, tinyMul: [start, end], lean: [start, end] }: linear from t = 0 to t = fullAt, then held.
  // Returns 1 (no change) when there is no ramp or no t.
  function rampAt(S, t, key) {
    var R = S.timeRamp;
    if (!R || typeof t !== 'number' || !R[key]) return 1;
    var f = clamp(t / R.fullAt, 0, 1);
    return R[key][0] + (R[key][1] - R[key][0]) * f;
  }

  // Largest size that can spawn in a space of this kind: S.corridorMax in corridors (R62: "in corridors, only
  // smaller Astropods can be found"; the junction is not a corridor), S.max everywhere else
  function maxFor(S, kind) {
    if (kind === 'corridor' && typeof S.corridorMax === 'number') return clamp(S.corridorMax, lo(S), S.max);
    return S.max;
  }

  // Speed multiplier: linear through (1, 1), S.speedAtMin at the smallest (S.min) and S.speedAtMax at the largest
  // R70: capped at S.speedMulCap so the fastest chasers stay just above the player's sprint
  function speedMul(S, s) {
    if (s >= 1) return 1 + (S.speedAtMax - 1) * clamp((s - 1) / (S.max - 1), 0, 1);
    var m = 1 + (S.speedAtMin - 1) * clamp((1 - s) / (1 - S.min), 0, 1);
    return typeof S.speedMulCap === 'number' ? Math.min(m, S.speedMulCap) : m;
  }

  // Max HP. Tiny ones: flat S.tinyHp (or S.tinyHpFactor x base). Others: the line through S.hpBySize [[size, hp], [size, hp]]
  // (R462, 2026-11-17: 0.8 -> 60, 1.2 -> 120), clamped to its ends; without it, base x s (S optional)
  function maxHp(baseHp, s, S) {
    if (S && isTiny(S, s)) return S.tinyHp != null ? S.tinyHp : baseHp * S.tinyHpFactor;
    var L = S && S.hpBySize;
    if (L && L.length >= 2) { var a = L[0], b = L[L.length - 1], k = Math.max(0, Math.min(1, (s - a[0]) / (b[0] - a[0]))); return a[1] + (b[1] - a[1]) * k; }
    return baseHp * s;
  }
  function contactPerSec(basePerSec, s) { return basePerSec * s; }

  // Laurent 2026-11-13: which sound band an Astropod's size is in. B = { smallBelow, bigArmour }:
  // 'small' below B.smallBelow (tiny ones too), 'big' at body Armour B.bigArmour or more, else 'medium'
  function soundBand(S, s, B) {
    if (s < B.smallBelow - 1e-9) return 'small';
    return armourLevel(S, s) >= B.bigArmour ? 'big' : 'medium';
  }
  // Body Armour Level by size: S.armourAt = [[minSize, level], ...] sorted by size; the last one reached wins. Tiny: 0
  function armourLevel(S, s) {
    if (isTiny(S, s)) return 0;
    var lvl = 0;
    S.armourAt.forEach(function (e) { if (s >= e[0] - 1e-9) lvl = e[1]; });
    return lvl;
  }

  // Head Armour Level: S.headArmour.level when s is strictly above S.headArmour.above, otherwise base (0). Tiny: 0
  function headArmourLevel(S, s, base) {
    if (isTiny(S, s)) return 0;
    var H = S.headArmour;
    return H && s > H.above + 1e-9 ? H.level : (base || 0);
  }

  // Colour (R71): tiny ones white (toward S.tinyColour by S.tinyColourAmount), smaller-than-standard ones cream
  // (toward S.smallColour, S.smallColourAmount[0] just under 1.0 up to [1] at tinyBelow), standard (1.0) unchanged,
  // big ones darker (toward black, up to S.colourShift at S.max). Returns { hex, amount }: lerp toward hex by amount.
  function colour(S, s) {
    if (isTiny(S, s)) return { hex: S.tinyColour, amount: S.tinyColourAmount };
    var t = signed(S, s);
    if (t < -1e-9) { var A = S.smallColourAmount; return { hex: S.smallColour, amount: A[0] + (A[1] - A[0]) * -t }; }
    return { hex: 0x000000, amount: t * S.colourShift };
  }

  // Contact damage this frame from the Astropods touching the player (sizes: one per touching Astropod).
  // Each bite goes through Penetration vs Armour Level like a weapon hit (brief v0.14).
  function contactDamage(sizes, perSec, pen, playerArmour, belowFactor, dt) {
    var tot = 0;
    sizes.forEach(function (s) {
      var d = contactPerSec(perSec, s);
      tot += pen >= playerArmour ? d : d * belowFactor;
    });
    return tot * dt;
  }

  // 2026-11-16 (Laurent): bites land in chunks that follow the bite sound, one chunk per hit in the sound, each sized by
  // that hit's loudness. Damage of one bite (every `period` s) = perSec x size x period, through Penetration vs Armour.
  function biteDamage(s, perSec, period, pen, playerArmour, belowFactor) {
    var d = contactPerSec(perSec, s) * period;
    return pen >= playerArmour ? d : d * belowFactor;
  }
  // The hits of one bite sound variant `v` (CONFIG.audio.foley.bite.variants[..]), at their nominal times (the sound adds
  // a little random jitter; foley.js bite): the main snap and thump (loudness 1), the chitter clacks (chitterVol, fading
  // to half; x K.chitterShare as they are short dry clicks) and the gnashing snaps (snapVol, 15% quieter each).
  // Hits closer than K.minGap s to the start of a chunk join it. Returns [{ at: s after the sound starts, share }], shares sum to 1.
  function biteHits(v, K) {
    var hits = [{ at: v.gap || 0, w: 1 }], g = v.gap || 0;
    if (v.chitter) {
      var n = Math.round(v.chitterTime * v.chitterHz);
      for (var k = 0; k < n; k++) hits.push({ at: g + 0.02 + k / v.chitterHz, w: v.chitterVol * (1 - 0.5 * k / n) * K.chitterShare });
    }
    for (var sn = 0; sn < (v.snaps || 0); sn++) hits.push({ at: g + 0.05 + sn * v.snapGap, w: v.snapVol * (1 - 0.15 * sn) });
    hits.sort(function (a, b) { return a.at - b.at; });
    var out = [], tot = 0;
    hits.forEach(function (h) {
      var last = out[out.length - 1];
      if (last && h.at - last.at < K.minGap - 1e-9) last.w += h.w; else out.push({ at: h.at, w: h.w });
      tot += h.w;
    });
    return out.map(function (h) { return { at: h.at, share: h.w / tot }; });
  }

  // ---- Bio drop ----
  // Chance: B.chance = [at the smallest normal size (0.8), at s = 1, at largest], linear in between. Tiny ones: B.tinyChance (0)
  // eaten (2026-11-17, R484): how many other Astropods it has eaten; each adds B.eat.chancePerEat (tiny ones stay at tinyChance)
  function dropChance(S, B, s, eaten) {
    if (isTiny(S, s)) return B.tinyChance || 0;
    var t = signed(S, s);
    var c = t >= 0 ? B.chance[1] + (B.chance[2] - B.chance[1]) * t : B.chance[1] + (B.chance[0] - B.chance[1]) * -t;
    var E = B.eat, n = eaten || 0;
    if (E && n > 0) c = Math.min(E.chanceMax != null ? E.chanceMax : 1, c + E.chancePerEat * n);
    return c;
  }
  // Astropods eating Astropods (2026-11-17, Laurent): the eater must be at least ratio x the other's size (R478 "2x bigger than"),
  // and tiny ones never eat (R485: "they are the smallest")
  function canEat(S, ratio, big, small) { return !isTiny(S, big) && big >= ratio * small - 1e-9; }

  // Rarity weights: the sector table, limited to the rarities Bio comes in, each tilted by
  // B.tilt ^ (rank x signed size), so big ones lean to higher rarities and small ones to Common.
  // A rarity at 0 in the table stays 0 (the Common table never gives Epic or Prime).
  // Below B.lowOnlyBelow only B.lowRarities are allowed.
  // eaten (R484): each Astropod eaten adds B.eat.leanPerEat to the signed size used for the tilt (it can go past +1),
  // and one that has eaten is no longer held to the low rarities (R485 default)
  function rarityWeights(S, B, L, table, s, eaten) {
    var n = eaten || 0, E = B.eat;
    var t = signed(S, s) + (E && n > 0 ? E.leanPerEat * n : 0), allowed = L.categoryRarities.bio || L.rarities, out = {};
    var lowOnly = s < B.lowOnlyBelow && !(E && n > 0 && E.liftsLowOnly);
    L.rarities.forEach(function (r, rank) {
      var w = table[r] || 0;
      if (allowed.indexOf(r) < 0) w = 0;
      if (lowOnly && B.lowRarities.indexOf(r) < 0) w = 0;
      if (L.highOnly && r !== 'common' && r !== 'uncommon') w = 0; // 2026-11-27 (Laurent, The RIG): map rule loot.highOnly lists no Bio item, so Uncommon at most
      out[r] = w * Math.pow(B.tilt, rank * t);
    });
    return out;
  }

  // Roll the drop for an Astropod of size s that died in a space using rarity table `table`.
  // Returns a rarity, or null for no drop.
  function rollDrop(S, B, L, table, s, rand, eaten) {
    if (rand() >= dropChance(S, B, s, eaten)) return null;
    var w = rarityWeights(S, B, L, table, s, eaten), keys = Object.keys(w).filter(function (k) { return w[k] > 0; });
    var tot = keys.reduce(function (a, k) { return a + w[k]; }, 0);
    if (tot <= 0) return (L.categoryRarities.bio || ['common'])[0];
    var r = rand() * tot;
    for (var i = 0; i < keys.length; i++) { r -= w[keys[i]]; if (r < 0) return keys[i]; }
    return keys[keys.length - 1];
  }

  // The rarity table used where an Astropod died: the space's sector (B.spaceSector, default 'common'), normal containers' table
  function sectorTable(B, L, spaceId) {
    var sector = (spaceId && B.spaceSector[spaceId]) || 'common';
    return L.rarityTables[(L.sectorRarity[sector] || L.sectorRarity.common)[0]];
  }

  return { soundBand: soundBand, roll: roll, lateFor: lateFor, rollNormal: rollNormal, rampAt: rampAt, tinyChance: tinyChance, isTiny: isTiny, headArmourLevel: headArmourLevel, maxFor: maxFor, speedMul: speedMul, maxHp: maxHp, contactPerSec: contactPerSec, armourLevel: armourLevel, colour: colour,
    contactDamage: contactDamage, biteDamage: biteDamage, biteHits: biteHits, dropChance: dropChance, rarityWeights: rarityWeights, rollDrop: rollDrop, canEat: canEat, sectorTable: sectorTable, signed: signed };
})();
