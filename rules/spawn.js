// Spawn ramp and placement rules: pure logic, no graphics. Runs in the browser, the tests and the simulation.
var SpawnRules = (function () {
  // Seconds between spawns at run time t (D1)
  function interval(cfg, t) {
    var minutes = Math.floor(t / 60);
    return Math.max(cfg.minInterval, cfg.baseInterval * Math.pow(1 - cfg.shrinkPerMinute, minutes));
  }

  function create(cfg) { return { next: cfg.firstAt, lootGrace: 0 }; }

  // Advance. ctx: { t (run time), alive, looting }. Returns true when a spawn is due now.
  // At the cap the timer holds; a spawn happens as soon as a slot frees (A1).
  function due(st, cfg, ctx) {
    return ctx.t >= st.next && ctx.alive < cfg.maxAlive;
  }
  function spawned(st, cfg, t) { st.next = t + interval(cfg, t); }
  function failed(st, cfg, t) { st.next = t + cfg.retryDelay; }

  // Looting safety (R4 c): while looting and for lootGrace s after, spawns must be 25 m+ away and out of sight
  function stepLoot(st, cfg, dt, looting) {
    if (looting) st.lootGrace = cfg.lootGrace; else st.lootGrace = Math.max(0, st.lootGrace - dt);
  }
  function lootRuleOn(st, looting) { return looting || st.lootGrace > 0; }

  // Is this spot allowed? spot: { x, z }, player: { x, z }, seen(spot) says if the player can see it.
  function allowed(cfg, spot, player, lootRule, seen) {
    var dx = spot.x - player.x, dz = spot.z - player.z, d = Math.sqrt(dx * dx + dz * dz);
    if (d < cfg.minDistance) return false;
    if (lootRule && d < cfg.lootMinDistance) return false;
    if ((cfg.outOfSight || lootRule) && seen(spot)) return false;
    return true;
  }

  // Pick a spot from candidates (random order given by rnd). Returns a spot or null.
  function pick(cfg, candidates, player, lootRule, seen, rnd) {
    var c = candidates.slice();
    for (var i = c.length - 1; i > 0; i--) { var j = Math.floor(rnd() * (i + 1)), tmp = c[i]; c[i] = c[j]; c[j] = tmp; }
    for (var k = 0; k < c.length; k++) if (allowed(cfg, c[k], player, lootRule, seen)) return c[k];
    return null;
  }

  // Director D3 (R357): like pick(), but leaning toward spots within a walking distance of the player so the pressure near
  // the player does not thin out on big floors. near: { walk (m), target (share of spawns wanted near), dist(spot) -> walking m }.
  // Never relaxes the rules: every spot still passes allowed() (10 m+ away, out of sight, the looting distance).
  function pickNear(cfg, candidates, player, lootRule, seen, rnd, near) {
    var c = candidates.slice();
    for (var i = c.length - 1; i > 0; i--) { var j = Math.floor(rnd() * (i + 1)), tmp = c[i]; c[i] = c[j]; c[j] = tmp; }
    var ok = c.filter(function (s) { return allowed(cfg, s, player, lootRule, seen); });
    if (!ok.length) return null;
    var close = ok.filter(function (s) { return near.dist(s) <= near.walk; });
    var f = close.length / ok.length;
    var want = f >= near.target ? 0 : (near.target - f) / (1 - f); // chance to take a near spot: tops the natural share up to the target
    return close.length && rnd() < want ? close[Math.floor(rnd() * close.length)] : ok[Math.floor(rnd() * ok.length)];
  }

  // Candidate spawn spots: a grid over every space of an allowed kind, clear of walls, props and containers
  function candidates(level, cfg, step, clearance) {
    step = step || 2; clearance = clearance || 1.2;
    var out = [], blocks = level.props.concat(level.containers);
    // 2026-11-24 performance: each spot is tested only against the props and containers whose grown box shares its grid cell
    // (every spot against every one took 5.8 s on Asclepius); a spot is free exactly when it was before
    var C = 4, cells = new Map(), odd = false;
    function key(i, j) { return (i + 32768) * 65536 + (j + 32768); }
    blocks.forEach(function (b) {
      var x0 = b.x - b.w / 2 - clearance, x1 = b.x + b.w / 2 + clearance, z0 = b.z - b.d / 2 - clearance, z1 = b.z + b.d / 2 + clearance;
      if (!(x1 >= x0 && z1 >= z0)) { odd = true; return; } // a box with a missing size: test every spot against every box, as before
      for (var i = Math.floor(x0 / C); i <= Math.floor(x1 / C); i++) for (var j = Math.floor(z0 / C); j <= Math.floor(z1 / C); j++) {
        var k = key(i, j), a = cells.get(k); if (a) a.push(b); else cells.set(k, [b]);
      }
    });
    level.spaces.forEach(function (s) {
      if (cfg.spaceKinds.indexOf(s.kind) < 0) return;
      for (var x = s.x0 + clearance; x <= s.x1 - clearance + 1e-6; x += step)
        for (var z = s.z0 + clearance; z <= s.z1 - clearance + 1e-6; z += step) {
          if (s.poly && !SpaceShape.inside(s, x, z, clearance)) continue; // 2026-11-18: a slanted piece's outline
          var near = odd ? blocks : (cells.get(key(Math.floor(x / C), Math.floor(z / C))) || []);
          var free = near.every(function (b) {
            return x < b.x - b.w / 2 - clearance || x > b.x + b.w / 2 + clearance || z < b.z - b.d / 2 - clearance || z > b.z + b.d / 2 + clearance;
          });
          if (free) out.push({ x: x, z: z, space: s.id });
        }
    });
    return out;
  }

  // 2026-11-28 (Laurent): spawn spots outside the rooms the player has cleared (walked into this raid). cleared(spaceId) -> bool, or null for all
  function notCleared(candidates, cleared) { return cleared ? candidates.filter(function (s) { return !cleared(s.space); }) : candidates; }

  // 2026-11-28 (Laurent): a cleared room spawns Pirates again `forget` s after you were last in it (unless you clear it again). forget null: forever
  function stillCleared(lastIn, now, forget) { return forget == null || now - lastIn < forget; }

  return { stillCleared: stillCleared, notCleared: notCleared, interval: interval, candidates: candidates, create: create, due: due, spawned: spawned, failed: failed,
    stepLoot: stepLoot, lootRuleOn: lootRuleOn, allowed: allowed, pick: pick, pickNear: pickNear };
})();
