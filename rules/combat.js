// Combat rules: pure logic, no graphics. Runs in the browser and in the test runner.
// Weapon state (magazine, reserve, reload), damage, health, and ray tests for hitscan and melee.
var CombatRules = (function () {
  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }

  // ---- Weapon definitions: a weapon's config with any missing field taken from the P-9 ----
  function weaponDef(weapons, id) {
    // R372: missing fields come from the old P-9 numbers (CONFIG.weaponDefaults), then the P-9 itself if there are none
    var base = (typeof CONFIG !== 'undefined' && CONFIG.weaponDefaults) || weapons.p9, w = weapons[id], out = {};
    // 2026-11-13: `like` (the Pirate weapons): the named weapon's fields first, then this one's own
    if (w.like && weapons[w.like]) { var own = w, lk = weapons[own.like]; w = {}; for (var k0 in lk) w[k0] = lk[k0]; for (var k1 in own) w[k1] = own[k1]; }
    for (var k in base) out[k] = base[k];
    for (var k2 in w) out[k2] = w[k2];
    out.penOwn = 'penetration' in w; // 2026-12-01: the weapon (or its `like`) sets its own Penetration, not the defaults' (see penetration())
    if (id !== 'p9' && w.like !== 'p9') { // P-9-only conventions that should not leak into other weapons
      if (!('falloffStart' in w)) { out.falloffStart = 0; out.falloffMin = 1; }
      if (!('ammoPerRound' in w)) out.ammoPerRound = 1;
      if (!('recoilYaw' in w)) out.recoilYaw = 0;
      if (!('spreadHip' in w)) out.spreadHip = 0;
      if (!('spreadAim' in w)) out.spreadAim = out.spreadHip;
    }
    // 2026-11-13 (Laurent): Fuel and Plasma weapons throw away the magazine on a reload and load one cell (Tarkov style).
    // Set dropClip on a weapon to override.
    if (!('dropClip' in w)) out.dropClip = out.family === 'fuel' || out.family === 'plasma';
    // R386 (2026-11-16): the spare ammo a weapon loads (a key of CONFIG.loot.ammoFound). Defaults to its family;
    // the Bulkhead and Mulcher set ammo: 'shells' and stay 'ballistic' for everything else.
    // 2026-11-28 (Laurent): ballistic ammo is Light or Heavy Rounds; a ballistic gun that names none loads Heavy.
    if (!('ammo' in w)) out.ammo = out.family === 'ballistic' ? 'heavy' : out.family;
    out.id = id;
    return out;
  }

  // ---- Weapon: a magazine plus a reserve of loose rounds of the weapon's ammo type (cfg.ammo) ----
  // cfg.ammoPerRound (default 1): reserve units one magazine round costs (a Flare = 10 Fuel units).
  // reserve: optional starting reserve; default cfg.startSpareMags full magazines.
  function per(cfg) { return cfg.ammoPerRound || 1; }
  // ---- Ammo kinds (R396 to R401): AP / Frag Rounds, Slugs / Razor Shells. CONFIG.ammoKinds[type][kind]; '' = regular ----
  // A weapon whose ammo type has kinds keeps w.rounds: one kind id per round in the magazine, the last one fires first
  // (R397 b). w.favour: the kind a reload takes first (the kind fired last, or dragged onto the weapon, R396 a).
  function kindsOf(cfg, K) {
    K = K || (typeof CONFIG !== 'undefined' && CONFIG.ammoKinds) || null;
    return K && cfg && K[cfg.ammo] ? K[cfg.ammo] : null;
  }
  // Keep w.rounds the same length as w.mag (code that sets mag directly: a found weapon, a refill): new rounds are regular
  function syncRounds(w, cfg, K) {
    if (!kindsOf(cfg, K)) return null;
    if (!w.rounds) w.rounds = [];
    while (w.rounds.length < w.mag) w.rounds.unshift('');
    if (w.rounds.length > w.mag) w.rounds.splice(0, w.rounds.length - w.mag);
    return w.rounds;
  }
  // Load n rounds: w.feed(n) (set by the game) takes them from the inventory and returns their kinds, favoured first;
  // the favoured ones go in last so they fire first. Missing kinds are regular.
  function loadRounds(w, cfg, n, K) {
    var rs = syncRounds(w, cfg, K);
    if (!rs || n <= 0) return;
    var got = w.feed ? (w.feed(n) || []) : [];
    for (var i = Math.min(n, got.length) - 1; i >= 0; i--) rs.push(got[i] || '');
    for (var j = got.length; j < n; j++) rs.unshift('');
  }
  // The kind of the round that fires next ('' regular), or null for a weapon with no kinds
  function nextKind(w, cfg, K) { var rs = syncRounds(w, cfg, K); return rs ? (rs.length ? rs[rs.length - 1] : '') : null; }
  // The weapon's numbers for one shot of this kind (a copy; cfg itself is untouched)
  function ammoCfg(cfg, kind, K) {
    var ks = kindsOf(cfg, K), k = ks && kind ? ks[kind] : null;
    if (!k) return cfg;
    var o = {}; for (var f in cfg) o[f] = cfg[f];
    o.ammoKind = kind;
    if (k.damage) { o.bodyDamage = cfg.bodyDamage * k.damage; if (cfg.chargedDamage) o.chargedDamage = cfg.chargedDamage * k.damage; }
    if (k.recoil) { o.recoilPitch = cfg.recoilPitch * k.recoil; o.recoilYaw = (cfg.recoilYaw || 0) * k.recoil; o.shakeScale = k.recoil; }
    if (k.penAdd) o.penetration = (cfg.penetration || 0) + k.penAdd;
    if (k.pen !== undefined) o.penetration = k.pen;
    if (k.bleedChance !== undefined) o.bleedChance = k.bleedChance; // 2026-11-28 Bleeds: an ammo kind's own chance
    if (k.pellets) o.pellets = k.pellets;
    if (k.centred) { o.spreadHip = 0; o.spreadAim = 0; }
    if (k.range) { o.range = cfg.range * k.range; if (cfg.falloffStart) { o.falloffStart = cfg.falloffStart * k.range; o.falloffEnd = cfg.falloffEnd * k.range; } }
    if (k.tracer !== undefined) o.tracerColour = k.tracer;
    if (k.tracerWidth) o.tracerWidth = k.tracerWidth;
    if (k.burst) o.burst = k.burst;
    if (k.pierceSoft) o.pierceSoft = k.pierceSoft; // 2026-11-21 AP Rounds: soft boxes (box.soft) a round passes through, at most this many per shot (castSoft)
    if (k.pierceAll) { o.pierceAll = true; o.pierceWalls = k.pierceWalls; } // 2026-11-21 Quantum Charges (R1086, R1087): through up to pierceWalls walls (castThrough)
    if (k.waterShock) { o.waterShock = true; if (o.waterFactor == null) o.waterFactor = 1; } // 2026-11-29 (R2012): Shock Rounds shock the whole water they land in, the round's body damage to each
    if (k.stun) o.stun = k.stun;       // 2026-11-17 Shock Rounds: s a hit freezes the target (game.js onHit)
    if (k.fire) o.spitFire = k.fire;   // 2026-11-17 Dragonspit Shells: a small fire where the shot lands (weapons.js)
    if (k.light !== undefined) { o.flareLight = k.light; o.flareCore = k.core; } // 2026-11-21 Flare colours: the stuck flare's light and head (weapons.js addFlare)
    if (k.flare) for (var fk in k.flare) o[fk] = k.flare[fk]; // 2026-11-22 Flare colours: burn, lure, repel, blind, fire (config.js ammoKinds.flare)
    if (k.fx) o.plasmaFx = k.fx;       // 2026-11-21 Plasma Charge kinds: flash, sparks and gun-glow colours (weapons.js, MuzzleFX, BulletFX)
    return o;
  }

  function createWeapon(cfg, reserve) {
    var r = reserve !== undefined ? reserve : cfg.magSize * (cfg.startSpareMags || 0) * per(cfg);
    var w = { mag: cfg.magSize, reserve: r, cooldown: 0, reloading: 0, shotsFired: 0, roundsLost: 0 };
    if (kindsOf(cfg)) { w.favour = ''; syncRounds(w, cfg); }
    if (cfg.fireMode === 'select') w.select = cfg.startSelect || 'semi'; // R373: the Carbine's fire selector
    return w;
  }
  // R373 (2026-11-16): fire selector, single shot <-> full auto. Returns the new setting, or null for other weapons.
  // 2026-11-28 (Laurent: "Add a Select fire 4-round burst to the Kestrel"): cfg.selectModes lists the settings the selector steps
  // through ('semi', 'auto', 'burst'; default semi and auto, the Carbine). selectOf: the setting now (a weapon from an older save,
  // or one whose setting is not in its list, takes startSelect).
  function selectModes(cfg) { return cfg.selectModes || ['semi', 'auto']; }
  function selectOf(w, cfg) {
    if (cfg.fireMode !== 'select') return null;
    var M = selectModes(cfg); if (M.indexOf(w.select) < 0) w.select = M.indexOf(cfg.startSelect) >= 0 ? cfg.startSelect : M[0];
    return w.select;
  }
  function toggleSelect(w, cfg) {
    if (cfg.fireMode !== 'select') return null;
    var M = selectModes(cfg); w.select = M[(M.indexOf(selectOf(w, cfg)) + 1) % M.length];
    return w.select;
  }
  // The time to the next round: a selector weapon on single shot uses its semiInterval (burst and auto: fireInterval)
  function interval(w, cfg) { return cfg.fireMode === 'select' && w.select === 'semi' && cfg.semiInterval ? cfg.semiInterval : cfg.fireInterval; }

  // Try to fire. Returns 'fired', 'empty' (dry click), or 'busy' (cooling down or reloading).
  // cost: magazine rounds used (default 1). ignoreCooldown: for the 2nd and 3rd rounds of a burst.
  function fire(w, cfg, cost, ignoreCooldown) {
    cost = cost || 1;
    if (w.reloading > 0 && cfg.reloadMode === 'shell' && w.mag >= cost) w.reloading = 0; // firing stops a shell-by-shell reload
    if (w.reloading > 0 || (w.cooldown > 0 && !ignoreCooldown)) return 'busy';
    if (w.mag < cost) { w.cooldown = interval(w, cfg); return 'empty'; }
    // 2026-11-21 (Plasma Welder): roundTicks > 1 = one magazine round lasts that many flame ticks (a cell of 10 burns 60 ticks)
    // (the round is spent on its last tick, so the magazine count drops as each round burns out)
    if (cfg.roundTicks > 1) {
      if (!(w.tickLeft > 0)) w.tickLeft = cfg.roundTicks;
      if (--w.tickLeft > 0) { w.shotsFired++; w.shotKind = nextKind(w, cfg); if (!ignoreCooldown) w.cooldown = interval(w, cfg); return 'fired'; }
    }
    var rs = syncRounds(w, cfg);
    w.mag -= cost; w.shotsFired++;
    if (rs) { var k = ''; for (var i = 0; i < cost; i++) k = rs.length ? rs.pop() : ''; w.shotKind = k; w.favour = k; } // R396: the kind fired last is favoured
    if (!ignoreCooldown) { var iv = interval(w, cfg); w.cooldown = cfg.fireCarry && w.carry > 0 ? iv - Math.min(w.carry, iv * 0.5) : iv; } // fireCarry (2026-11-29, the Booster): the time between rounds is kept on average, not rounded up to whole frames
    return 'fired';
  }

  // What one reload can load: dropClip weapons load a single cell (w.cell: the fullest one, set by the game; the whole reserve
  // when the game doesn't give one); the others load from the whole reserve.
  function cellOf(w, cfg) { return !cfg.dropClip ? w.reserve : w.cell === undefined ? w.reserve : Math.min(w.cell, w.reserve); }

  // Start a reload. Returns 'reload', 'full', 'noAmmo' or 'busy'.
  function startReload(w, cfg) {
    if (w.reloading > 0) return 'busy';
    if (w.mag >= cfg.magSize) return 'full';
    if (w.reserve < per(cfg) || cellOf(w, cfg) < per(cfg)) return 'noAmmo';
    w.reloading = reloadDuration(cfg); w.tickLeft = 0;
    return 'reload';
  }
  // 2026-11-12 (Laurent): sprinting cancels a reload. Nothing is lost: the old magazine (or the shells already in) stays,
  // no ammo leaves the reserve. Returns true if a reload was cut short.
  function sprintCancel(w) { if (w.reloading > 0) { w.reloading = 0; return true; } return false; }
  // How long one reload step takes: the whole magazine, or one shell (shell-by-shell reload)
  function reloadDuration(cfg) { return cfg.reloadMode === 'shell' ? cfg.shellTime : cfg.reloadTime; }

  // Advance timers. Returns 'reloaded' on the step a reload completes.
  // 2026-11-12 (Laurent): a reload no longer throws away the rounds left in the magazine; it tops the
  // magazine up from the reserve (replaces the Tarkov rule) for Ballistic weapons. Fuel and Plasma weapons (cfg.dropClip, 2026-11-13) swap it for a fresh cell; since 2026-11-21 the old clip's rounds go back to the grid (w.returned). roundsLost stays 0, kept for the stats screens.
  function step(w, cfg, dt) {
    // 2026-11-29: carry: how far past 0 the cooldown ran this step (read by fire() on a gun with cfg.fireCarry, the Booster), 0 on any other step
    var cl = w.cooldown - dt; w.carry = w.cooldown > 0 && cl <= 1e-6 ? -cl : 0;
    w.cooldown = cl > 1e-6 ? cl : 0; // ignore float leftovers so 0.1 s = exactly 6 frames at 60 fps
    if (w.reloading > 0) {
      w.reloading -= dt;
      if (w.reloading <= 0 && cfg.reloadMode === 'shell') {
        // Shell by shell (Bulkhead): one shell goes in, nothing is lost; keep going until full or out of ammo
        w.reloading = 0;
        if (w.reserve >= per(cfg) && w.mag < cfg.magSize) { syncRounds(w, cfg); w.reserve -= per(cfg); loadRounds(w, cfg, 1); w.mag++; }
        if (w.mag < cfg.magSize && w.reserve >= per(cfg)) { w.reloading = cfg.shellTime; return 'shell'; }
        return 'reloaded';
      }
      if (w.reloading <= 0) {
        w.reloading = 0;
        if (cfg.dropClip) { // the old clip is thrown away; the new one is one cell, however full it is
          var ks = kindsOf(cfg), cellRounds = Math.floor(cellOf(w, cfg) / per(cfg)), load = Math.min(cfg.magSize, cellRounds);
          // 2026-11-21 (Laurent): the old clip is not lost: what is left in it goes back to the grid as one cell (the game reads w.returned;
          // a full grid drops it on the floor). An empty clip is discarded. Fullest cell first is takeAmmo's rule.
          // Plasma Charge kinds (2026-11-21): the old clip goes back as a cell of its own kind (w.returnedKind); the new cell is taken
          // by w.feedCell (the favoured kind first) and every round loaded is of its kind.
          if (w.mag > 0) { w.returned = (w.returned || 0) + w.mag * per(cfg); if (ks) w.returnedKind = nextKind(w, cfg) || ''; }
          if (ks && w.feedCell) {
            var got = w.feedCell(cfg.magSize * per(cfg)) || { n: 0, kind: '' };
            load = Math.floor(got.n / per(cfg));
            w.reserve -= got.n; if (w.cell !== undefined) w.cell -= got.n;
          }
          w.mag = load;
          if (ks) { w.rounds = []; for (var q = 0; q < load; q++) w.rounds.push(got ? got.kind : ''); }
          if (!(ks && w.feedCell)) { w.reserve -= load * per(cfg); if (w.cell !== undefined) w.cell -= load * per(cfg); }
          return 'reloaded';
        }
        var take = Math.min(cfg.magSize - w.mag, Math.floor(w.reserve / per(cfg)));
        syncRounds(w, cfg);
        w.reserve -= take * per(cfg); loadRounds(w, cfg, take); w.mag += take;
        return 'reloaded';
      }
    }
    return null;
  }

  function addAmmo(w, rounds) { w.reserve += rounds; }

  // ---- Damage ----
  function falloff(cfg, dist) {
    if (!cfg.falloffStart || dist <= cfg.falloffStart) return 1;
    if (!(cfg.falloffEnd > cfg.falloffStart)) return cfg.falloffMin;
    var t = clamp((dist - cfg.falloffStart) / (cfg.falloffEnd - cfg.falloffStart), 0, 1);
    return 1 + (cfg.falloffMin - 1) * t;
  }
  function gunDamage(cfg, part, dist) {
    return cfg.bodyDamage * (part === 'head' ? cfg.headMultiplier : 1) * falloff(cfg, dist);
  }
  function meleeDamage(mcfg, part) { return part === 'head' ? mcfg.headDamage : mcfg.bodyDamage; }

  // ---- Armour and Penetration (brief v0.14) ----
  // A weapon's Penetration [FIXED]: every Fuel weapon 1 and every Plasma weapon 2 (family value always wins);
  // ballistic and melee weapons use their own stat (melee default 0)
  function penetration(src, P) {
    if (!src) return 0;
    // 2026-12-01 (Laurent: "use the sheet", "Welder at 1"): a Fuel or Plasma weapon that sets its own penetration (weaponDef's penOwn:
    // the 2026-11-29 sheet's 0 on the Torch, Furnace, Flare, Vulcan, Basilisk; the Welder's 1; the Coil's 2) uses it; otherwise the
    // family value (Fuel 1, Plasma 2), never the weapon defaults' 1.
    if (src.family === 'fuel' || src.family === 'plasma') return src.penOwn ? src.penetration : P.family[src.family];
    if (src.penetration !== undefined) return src.penetration;
    return P.family[src.family] || 0;
  }
  // Armour Level of the part hit. burning: the Fuel fire debuff lowers it to debuffArmour, never raises it [FIXED: R49]
  // headIgnores (2026-11-16, Laurent): a head hit ignores armour, so its level is 0 (CONFIG.armour.headshotsIgnore)
  function armourLevel(armour, part, burning, debuffArmour, headIgnores) {
    if (headIgnores && part === 'head') return 0;
    var a = armour[part === 'head' ? 'head' : 'body'] || 0;
    return burning ? Math.min(a, debuffArmour) : a;
  }
  // Melee (bare or a melee weapon) ignores armour altogether (Laurent, after Round 14)
  function ignoresArmour(src) { return !!src && (src.family === 'melee' || src.ignoresArmour === true); }
  // Damage after armour: unchanged if Penetration >= Armour Level, otherwise x belowFactor (half) [FIXED]
  // 2026-11-29 (Laurent): armour tiers (re-set 2026-12-01). gap = Penetration - Armour Level; the damage the armour holds back goes to the plate instead.
  // Over by 3+, 2, 1: x1, x0.9, x0.8 through (plate 0, 0.1, 0.2). Equal: x0.7 (plate 0.3). Under by 1, 2: x0.4, x0.1 (plate 0.6, 0.9). Under by 3+: nothing
  // reaches health and the plate takes all of it (CONFIG.penetration.tiers).
  // Level 0 = no armour: always full. With no tiers in the config the old rule (pen >= level full, else x belowFactor) is used.
  function armourTier(pen, level) {
    var T = typeof CONFIG !== 'undefined' && CONFIG.penetration && CONFIG.penetration.tiers;
    if (!(level > 0)) return { hit: 1, plate: 1 };
    if (!T) return { hit: pen >= level ? 1 : (CONFIG.penetration.belowFactor || 0.5), plate: 1 };
    var gap = pen - level;
    if (gap > 0) return T.above[Math.min(T.above.length, gap) - 1];
    if (gap === 0) return T.equal;
    return T.below[Math.min(T.below.length, -gap) - 1];
  }
  function armoured(dmg, pen, level, belowFactor) {
    if (typeof CONFIG !== 'undefined' && CONFIG.penetration && CONFIG.penetration.tiers) return dmg * armourTier(pen, level).hit;
    return pen >= level ? dmg : dmg * belowFactor;
  }

  // Contact damage stacks [FIXED]: n touching Astropods each deal perSec.
  function contactDamage(n, perSec, dt) { return n * perSec * dt; }

  // ---- Rays ----
  // Distance along a normalised ray to a sphere, or -1.
  function raySphere(o, d, c, r) {
    var ox = o.x - c.x, oy = o.y - c.y, oz = o.z - c.z;
    var b = ox * d.x + oy * d.y + oz * d.z;
    var cc = ox * ox + oy * oy + oz * oz - r * r;
    var disc = b * b - cc;
    if (disc < 0) return -1;
    var s = Math.sqrt(disc), t = -b - s;
    if (t < 0) t = -b + s; // started inside
    return t >= 0 ? t : -1;
  }

  // Distance to an axis-aligned box {minX,maxX,minY,maxY,minZ,maxZ}, or -1.
  function rayBox(o, d, b) {
    var tmin = 0, tmax = 1e9, axes = [['x', 'minX', 'maxX'], ['y', 'minY', 'maxY'], ['z', 'minZ', 'maxZ']];
    for (var i = 0; i < 3; i++) {
      var k = axes[i][0], lo = b[axes[i][1]], hi = b[axes[i][2]];
      if (Math.abs(d[k]) < 1e-9) { if (o[k] < lo || o[k] > hi) return -1; continue; }
      var t1 = (lo - o[k]) / d[k], t2 = (hi - o[k]) / d[k];
      if (t1 > t2) { var tt = t1; t1 = t2; t2 = tt; }
      tmin = Math.max(tmin, t1); tmax = Math.min(tmax, t2);
      if (tmin > tmax) return -1;
    }
    return tmin;
  }

  // Cast a ray. boxes: world blockers. targets: [{ id, spheres: [{x,y,z,r,part}] }].
  // Returns { dist, target, part } for the first thing hit, or { dist, target:null } for a wall / nothing.
  function cast(o, d, maxDist, boxes, targets, extraRadius) {
    var best = { dist: maxDist, target: null, part: null };
    for (var i = 0; i < boxes.length; i++) {
      var t = rayBox(o, d, boxes[i]);
      if (t >= 0 && t < best.dist) { best.dist = t; best.target = null; best.part = null; best.box = boxes[i]; } // box: what it hit (R371: the landing's material)
    }
    var er = extraRadius || 0;
    for (var j = 0; j < targets.length; j++) {
      var sp = targets[j].spheres, tBody = -1, tHead = -1;
      for (var k = 0; k < sp.length; k++) {
        var tt = raySphere(o, d, sp[k], sp[k].r + er);
        if (tt < 0) continue;
        if (sp[k].part === 'head') { if (tHead < 0 || tt < tHead) tHead = tt; }
        else if (tBody < 0 || tt < tBody) tBody = tt;
      }
      // The head wins when it's hit at about the same depth as the body around it
      var part = null, t3 = -1;
      if (tHead >= 0 && (tBody < 0 || tHead <= tBody + 0.12)) { part = 'head'; t3 = tHead; }
      else if (tBody >= 0) { part = 'body'; t3 = tBody; }
      if (part && t3 < best.dist) { best.dist = t3; best.target = targets[j]; best.part = part; best.box = null; }
    }
    return best;
  }


  // ---- Weapon test helpers ----
  // A random direction inside a cone of `deg` degrees (half-angle) around d. r1, r2: random numbers 0-1.
  // flat (2026-11-21, the Pocket shotgun's horizontal spread): the spread's height as a share of its width (default 1, round)
  function spreadDir(d, deg, r1, r2, flat) {
    if (!deg) return { x: d.x, y: d.y, z: d.z };
    var a = Math.tan(deg * Math.PI / 180) * Math.sqrt(r1), th = r2 * Math.PI * 2;
    // Two axes at right angles to d
    var ux = -d.z, uy = 0, uz = d.x, ul = Math.sqrt(ux * ux + uz * uz);
    if (ul < 1e-6) { ux = 1; uz = 0; ul = 1; }
    ux /= ul; uz /= ul;
    var vx = d.y * uz - d.z * uy, vy = d.z * ux - d.x * uz, vz = d.x * uy - d.y * ux;
    var cx = Math.cos(th) * a, cy = Math.sin(th) * a * (flat === undefined ? 1 : flat);
    var x = d.x + ux * cx + vx * cy, y = d.y + uy * cx + vy * cy, z = d.z + uz * cx + vz * cy, l = Math.sqrt(x * x + y * y + z * z);
    return { x: x / l, y: y / l, z: z / l };
  }

  // ---- 2026-11-28 (Laurent, recoil review): the spread cone widens, crouching cuts recoil, a pull-down counts ----
  // B = CONFIG.gunFeel.bloom. Does this gun's cone widen? Rounds and Plasma guns that fire single rounds (not shell guns, not streams)
  function blooms(cfg) {
    return (cfg.family === 'ballistic' || cfg.family === 'plasma') && cfg.ammo !== 'shells' && cfg.fireMode !== 'stream' && cfg.fireMode !== 'cone';
  }
  // The firing bloom (deg, hip units) after one more shot
  function bloomShot(add, B, cfg) {
    var G = (cfg && cfg.bloom) || {}, per = G.perShot !== undefined ? G.perShot : B.perShot, max = G.max !== undefined ? G.max : B.max;
    return Math.min(max, (add || 0) + per);
  }
  // The firing bloom dt s later, `since` s after the last shot: it holds for B.delay, then narrows at B.decay deg/s
  function bloomStep(add, since, dt, B) {
    if (!(add > 0) || since < B.delay) return add || 0;
    return Math.max(0, add - B.decay * dt);
  }
  // Degrees moving adds. m: { speed m/s across the floor, walkSpeed, crouchSpeed, crouch 0..1, air bool }
  function moveSpread(B, m, aiming) {
    if (!m) return 0;
    var k = aiming ? B.moveAimScale : 1;
    if (m.air) return B.air * k;
    var sp = m.speed || 0, c = m.crouch || 0;
    var walk = B.walk * Math.min(1, sp / (m.walkSpeed || 1)), crouch = B.crouchWalk * Math.min(1, sp / (m.crouchSpeed || 1));
    return (walk * (1 - c) + crouch * c) * k;
  }
  // The cone (half-angle deg) a shot flies in: the gun's own + the firing bloom (less aimed) + moving; x mul (the Precision stat).
  // aimMul (2026-11-29, the Bracer Stock): x the bloom and moving parts while aimed only (from the hip they stay)
  function coneDeg(cfg, aiming, add, m, B, mul, aimMul) {
    var base = aiming ? cfg.spreadAim : cfg.spreadHip;
    if (!blooms(cfg)) return base * (mul || 1);
    var k = aiming && aimMul !== undefined && aimMul !== null ? aimMul : 1;
    return (base + ((add || 0) * (aiming ? B.aimScale : 1) + moveSpread(B, m, aiming)) * k) * (mul === undefined ? 1 : mul);
  }
  // The recoil share while crouched (crouch 0..1 blends from standing), stacked on k (the attachments), never under floor
  function crouchRecoil(k, crouch, C, floor) {
    var c = Math.max(0, Math.min(1, crouch || 0)), out = k * (1 + (C.recoilMul - 1) * c);
    return out < (floor || 0) ? floor || 0 : out;
  }
  // The climb still to recover after the player moved the view by `moved` rad of pitch (down < 0): a pull-down takes off
  // that much, so recovery only gives back what the player has not already pulled down themself
  function pullDown(kick, moved) {
    if (!(kick > 0) || !(moved < 0)) return kick;
    return Math.max(0, kick + moved);
  }

  // Every target the ray passes through before the first wall, nearest first (for piercing shots).
  function castAll(o, d, maxDist, boxes, targets) {
    var wall = cast(o, d, maxDist, boxes, [], 0).dist, out = [];
    targets.forEach(function (t) {
      var h = cast(o, d, wall, [], [t], 0);
      if (h.target) out.push(h);
    });
    return out.sort(function (a, b) { return a.dist - b.dist; });
  }

  // 2026-12-03 (Laurent): Prop Armour (CONFIG.propArmour). A prop's or container's score by its type (container: a loot container id).
  function propArmourOf(type, container, PA) {
    PA = PA || (typeof CONFIG !== 'undefined' && CONFIG.propArmour); if (!PA) return 0;
    var L = container ? PA.containers : PA.props;
    for (var k in L) if (L[k].indexOf(type) >= 0) return +k;
    return container ? 0 : PA.otherProps || 0;
  }
  // The chance a bullet of Penetration pen goes through a box of Prop Armour armour: equal 33%, above 66%, below or 4+ never
  function propPassChance(pen, armour, PA) {
    PA = PA || (typeof CONFIG !== 'undefined' && CONFIG.propArmour) || {};
    if (!armour || armour >= (PA.never || 4) || pen < armour) return 0;
    return pen === armour ? PA.equal : PA.above;
  }
  // pa = { pen, rand } (a bullet): rolls once per prop (boxes of one prop share armourKey) and says if it goes through
  function propRoll(pa, b) {
    if (!pa || !b.armour) return false;
    var key = b.armourKey || b, seen = pa.rolled || (pa.rolled = []);
    for (var i = 0; i < seen.length; i++) if (seen[i].k === key) return seen[i].v;
    var v = (pa.rand || Math.random)() < propPassChance(pa.pen, b.armour, pa.PA);
    seen.push({ k: key, v: v });
    return v;
  }

  // 2026-11-21 (Laurent): AP rounds go through soft surfaces (a box with soft: true). Since 2026-12-03 only Ionized Charges keep that
  // sure pass (maxPierce); every bullet (pa = { pen, rand }) also rolls Prop Armour at each box with armour. A box passed is skipped and
  // the ray goes on; what is behind it is hit normally (wall, another box, a target). Returns the cast result plus pierced: the boxes passed.
  function castSoft(o, d, maxDist, boxes, targets, extraRadius, maxPierce, pa) {
    var left = boxes, pierced = [], ns = 0, h = cast(o, d, maxDist, left, targets, extraRadius);
    while (h.box && !h.target && pierced.length < 16) {
      if (h.box.soft && ns < (maxPierce || 0)) ns++;
      else if (!propRoll(pa, h.box)) break;
      pierced.push(h.box);
      var hb = h.box; left = left.filter(function (b) { return b !== hb; });
      h = cast(o, d, maxDist, left, targets, extraRadius);
    }
    h.pierced = pierced;
    return h;
  }

  // 2026-11-21 (Laurent, R1086, R1087): Quantum Charges go through walls. Hard boxes (walls, doors, metal props) are passed, at most
  // maxWalls of them; soft boxes pass free, at most maxSoft (missing = no limit). The next box over a limit stops the ray. maxWalls missing = no limit.
  // Returns the cast result plus pierced: the boxes it went through, nearest first.
  function castThrough(o, d, maxDist, boxes, targets, extraRadius, maxWalls, maxSoft, pa) { // pa (2026-12-03): a box over the caps still rolls its Prop Armour
    var hw = maxWalls === undefined ? Infinity : maxWalls, hs = maxSoft === undefined ? Infinity : maxSoft;
    var hits = [];
    boxes.forEach(function (b) { var t = rayBox(o, d, b); if (t >= 0 && t < maxDist) hits.push({ b: b, t: t }); });
    hits.sort(function (a, b) { return a.t - b.t; });
    var nw = 0, ns = 0, stop = null, pierced = [];
    for (var i = 0; i < hits.length; i++) {
      var soft = !!hits[i].b.soft;
      if (soft ? ns >= hs : nw >= hw) { if (propRoll(pa, hits[i].b)) { pierced.push(hits[i]); continue; } stop = hits[i]; break; }
      if (soft) ns++; else nw++;
      pierced.push(hits[i]);
    }
    var h = cast(o, d, stop ? stop.t : maxDist, [], targets, extraRadius);
    if (!h.target && stop) { h.dist = stop.t; h.box = stop.b; }
    h.pierced = pierced.filter(function (x) { return x.t < h.dist; }).map(function (x) { return x.b; });
    return h;
  }

  // The centre of a target (average of its body spheres).
  function centre(t) {
    var x = 0, y = 0, z = 0, n = 0;
    t.spheres.forEach(function (s) { if (s.part !== 'head') { x += s.x; y += s.y; z += s.z; n++; } });
    return n ? { x: x / n, y: y / n, z: z / n } : t.spheres[0];
  }

  // ---- Melee weapon secondaries (A3 r3) ----
  function wrapAngle(a) { while (a > Math.PI) a -= 2 * Math.PI; while (a < -Math.PI) a += 2 * Math.PI; return a; }
  // Axe sweep: targets the blade passed this frame. The blade turned from yawFrom to yawTo (world yaw, radians;
  // yaw 0 faces -z, positive turns left). A target counts if any of its spheres is within reach (edge) and its
  // direction lies inside that turn. Head wins if the head sphere is inside. Returns [{ target, part }].
  function sweepHits(o, yawFrom, yawTo, reach, targets) {
    var span = wrapAngle(yawTo - yawFrom), out = [];
    targets.forEach(function (t) {
      var part = null;
      t.spheres.forEach(function (s) {
        var dx = s.x - o.x, dz = s.z - o.z, dist = Math.sqrt(dx * dx + dz * dz);
        // Reach in 3D: the blade covers from the floor up to eye height; above that the height gap counts (a body on a wall or the ceiling)
        var above = o.y !== undefined && s.y !== undefined ? Math.max(0, s.y - s.r - o.y) : 0;
        if (Math.sqrt(Math.max(0, dist - s.r) * Math.max(0, dist - s.r) + above * above) > reach) return;
        var margin = dist > s.r ? Math.asin(Math.min(1, s.r / dist)) : Math.PI;
        var d = wrapAngle(Math.atan2(-dx, -dz) - yawFrom);
        var lo = Math.min(0, span) - margin, hi = Math.max(0, span) + margin;
        if (d >= lo && d <= hi && (!part || s.part === 'head')) part = s.part;
      });
      if (part) out.push({ target: t, part: part });
    });
    return out;
  }
  // Hammer smash: targets whose body centre is within radius of the point (on the floor; height ignored)
  function smashHits(p, radius, targets) {
    return targets.filter(function (t) { var c = centre(t), dx = c.x - p.x, dz = c.z - p.z; return dx * dx + dz * dz <= radius * radius; });
  }

  // Up to `count` other targets whose centres are within `radius` of the hit target's centre, nearest first.
  function chainTargets(hit, targets, radius, count) {
    var c = centre(hit);
    return targets.filter(function (t) { return t !== hit && t.id !== hit.id; }).map(function (t) {
      var p = centre(t), dx = p.x - c.x, dz = p.z - c.z;
      return { t: t, d: Math.sqrt(dx * dx + dz * dz) };
    }).filter(function (e) { return e.d <= radius; }).sort(function (a, b) { return a.d - b.d; })
      .slice(0, count).map(function (e) { return e.t; });
  }

  // Targets inside a cone (full width coneDeg, length range) with a clear line from o. Returns [{ t, dist }].
  function coneTargets(o, d, range, coneDeg, boxes, targets) {
    var cosHalf = Math.cos(coneDeg / 2 * Math.PI / 180), out = [];
    targets.forEach(function (t) {
      // Use the nearest sphere that is inside the cone
      var best = null;
      t.spheres.forEach(function (s) {
        var dx = s.x - o.x, dy = s.y - o.y, dz = s.z - o.z, dist = Math.sqrt(dx * dx + dy * dy + dz * dz);
        var reach = Math.max(0, dist - s.r);
        if (reach > range) return;
        if (dist > s.r && (dx * d.x + dy * d.y + dz * d.z) / dist < cosHalf - s.r / dist) return; // sphere edge counts
        if (best && best.dist <= dist) return;
        var dir = dist > 1e-6 ? { x: dx / dist, y: dy / dist, z: dz / dist } : d;
        if (cast(o, dir, dist, boxes, [], 0).dist < dist - s.r) return; // a wall in between
        best = { t: t, dist: reach };
      });
      if (best) out.push(best);
    });
    return out;
  }

  return {
    weaponDef: weaponDef, spreadDir: spreadDir, castAll: castAll, centre: centre, chainTargets: chainTargets, coneTargets: coneTargets,
    castSoft: castSoft, castThrough: castThrough, propArmourOf: propArmourOf, propPassChance: propPassChance, createWeapon: createWeapon, fire: fire, startReload: startReload, sprintCancel: sprintCancel, step: step, addAmmo: addAmmo,
    falloff: falloff, gunDamage: gunDamage, meleeDamage: meleeDamage, contactDamage: contactDamage,
    reloadDuration: reloadDuration, toggleSelect: toggleSelect, selectOf: selectOf, selectModes: selectModes, fireInterval: interval, penetration: penetration, armourLevel: armourLevel, armoured: armoured, armourTier: armourTier, ignoresArmour: ignoresArmour, sweepHits: sweepHits, smashHits: smashHits, wrapAngle: wrapAngle,
    raySphere: raySphere, rayBox: rayBox, cast: cast,
    kindsOf: kindsOf, syncRounds: syncRounds, loadRounds: loadRounds, nextKind: nextKind, ammoCfg: ammoCfg,
    blooms: blooms, bloomShot: bloomShot, bloomStep: bloomStep, moveSpread: moveSpread, coneDeg: coneDeg, crouchRecoil: crouchRecoil, pullDown: pullDown
  };
})();
