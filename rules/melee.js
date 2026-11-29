// Melee weapon attack rules (no graphics): attack timing tables, the Hammer's charged blow, the cleave blade angle and
// direction, the input buffer, the swing whoosh, and viewmodel pose blending. Runs in the browser and in the test runner.
// Also R83: obstacle rays (walls, props, doors) and whether an attack makes its impact noise.
// Config: CONFIG.weapons.shiv/axe/hammer (.primary and .secondary), CONFIG.melee. Hit tests (cleave arc, smash radius) are CombatRules.sweepHits / smashHits.
var MeleeRules = (function () {
  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }

  // Phase lengths of an attack, x k (k = the empty-stamina slowdown, or 1). A charge has no windup: its raise is
  // the start of the hold, and the blow (strike, recover) starts when the button is released.
  // impact: time from the start (or from the release, for a charge) to the frame the damage lands.
  // rk (2026-11-29, Strength R1978): the recover phase alone x rk (the Axe and Hammer recover faster with Strength)
  function times(atk, k, rk) {
    k = k || 1; rk = rk || 1;
    var w = (atk.type === 'charge' ? 0 : atk.windup) * k, s = atk.strike * k, r = atk.recover * k * rk;
    return { windup: w, strike: s, recover: r, impact: w + s, total: w + s + r };
  }

  // Phase at time t since the attack (or the release) started: { phase: 'windup' | 'strike' | 'recover' | 'done', f: 0-1 }
  function phaseAt(atk, t, k, rk) {
    var T = times(atk, k, rk);
    if (t < T.windup) return { phase: 'windup', f: t / T.windup };
    if (t < T.impact) return { phase: 'strike', f: (t - T.windup) / T.strike };
    if (t < T.total) return { phase: 'recover', f: (t - T.impact) / T.recover };
    return { phase: 'done', f: 1 };
  }

  // Hammer charged blow after holding `held` s: damage and radius grow linearly up to c.maxTime, then stop.
  function chargeBlow(c, held) {
    var f = clamp((held || 0) / c.maxTime, 0, 1);
    return { frac: f, damage: c.minDamage + (c.maxDamage - c.minDamage) * f, radius: c.minRadius + (c.maxRadius - c.minRadius) * f };
  }

  // Cleave (Shiv slash, Axe sweep): where the blade is, relative to the view, at fraction f of the strike.
  // Radians, positive = left. dir 1 (default) = left to right: from +arc/2 to -arc/2; dir -1 = right to left (mirrored).
  function bladeOffset(arcDeg, f, dir) { return (dir === -1 ? -1 : 1) * (arcDeg / 2 - arcDeg * clamp(f, 0, 1)) * Math.PI / 180; }

  // R76: which way a cleave goes. 1 = left to right, -1 = right to left.
  // def.firstSweep: 'rightToLeft' or 'leftToRight' (default). def.alternate: a sweep that follows the previous one
  // "continuously" goes the other way; otherwise it starts over from firstSweep.
  // prev: { dir, end } of the previous sweep (end = time its recovery ended), or null (no sweep, or another attack since).
  // now: time this sweep starts. chained: it comes from the input buffer or a held button (always continuous).
  // Continuous = chained, or started within def.chainWindow s after prev.end.
  function cleaveDir(def, prev, now, chained) {
    var first = def.firstSweep === 'rightToLeft' ? -1 : 1;
    if (!def.alternate || !prev) return first;
    if (chained || now - prev.end <= def.chainWindow + 1e-9) return -prev.dir;
    return first;
  }

  // R76: the poses of a cleave going the other way. The grip swaps sides (the ready pose takes the hit pose's x and the
  // hit pose the ready pose's x), and yaw, lean and roll flip sign (turns the other way, the edge faces the other way).
  // pitch, height (y) and depth (z) of each pose stay. Returns { ready, hit }.
  function mirrorCleave(def) {
    function m(p, x) { return [x, p[1], p[2], p[3], -p[4], -p[5], -p[6]]; }
    return { ready: m(def.ready, def.hit[0]), hit: m(def.hit, def.ready[0]) };
  }

  // R80: input buffer. A press during the last `win` s of an attack's recovery is kept and fires as soon as the attack
  // can start. T = times(...) of the attack in progress; tt = time since its start (since the release, for a charge);
  // holding = a charge still being held (never buffers). Returns true if a press now is kept.
  function bufferAccepts(T, tt, win, holding) {
    if (holding || !(win > 0)) return false;
    var left = T.total - tt;
    return tt >= T.impact && left > 0 && left <= win + 1e-9;
  }
  // The buffer window for an attack: per attack, then per weapon, then the shared default (CONFIG.melee.bufferWindow)
  function bufferWindow(cfg, def, fallback) {
    if (def && def.bufferWindow !== undefined) return def.bufferWindow;
    if (cfg && cfg.bufferWindow !== undefined) return cfg.bufferWindow;
    return fallback;
  }

  // R81: the swing whoosh of an attack: { sound, radius } (radius: Astropod hearing, m). Per attack, then per weapon,
  // then the shared default (fallback: CONFIG.melee, which also holds bare melee's).
  function whoosh(cfg, def, fallback) {
    function pick(k) {
      if (def && def[k] !== undefined) return def[k];
      if (cfg && cfg[k] !== undefined) return cfg[k];
      return fallback ? fallback[k] : undefined;
    }
    return { sound: pick('whoosh'), radius: pick('whooshNoise') || 0 };
  }

  // ---- R83: impact noise only on a hit (an Astropod, or an obstacle the blade or head meets) ----
  // Obstacles are the gun hitscan's boxes { minX, maxX, minY, maxY, minZ, maxZ, mat }: walls and lintels, props, loot
  // containers and closed (or not yet passable) door panels. The floor is not a box, so it never counts.
  // mat: what was hit, for the sound ('wall', 'door', 'metal', 'crate'; missing = 'wall').

  // Direction for a world yaw (0 faces -z, + turns left) and pitch (+ up), as the camera uses
  function dirOf(yaw, pitch) {
    var cp = Math.cos(pitch);
    return { x: -Math.sin(yaw) * cp, y: Math.sin(pitch), z: -Math.cos(yaw) * cp };
  }
  // The nearest obstacle along one ray within reach: { dist, mat, box }, or null
  function obstacleRay(o, d, reach, boxes) {
    var best = null;
    for (var i = 0; i < boxes.length; i++) {
      var t = CombatRules.rayBox(o, d, boxes[i]);
      if (t >= 0 && t <= reach && (!best || t < best.dist)) best = { dist: t, mat: boxes[i].mat || 'wall', box: boxes[i] };
    }
    return best;
  }
  // Stab, overhead, bare melee: rays forward along the attack at the view yaw, each pitched up from the aim line by
  // one of `ups` (degrees; default [0] = just the aim line; an overhead adds rays above it, where the head comes down).
  // Returns the nearest hit (+ up: the offset that met it), or null.
  function forwardObstacle(o, yaw, pitch, reach, boxes, ups) {
    ups = ups && ups.length ? ups : [0];
    var best = null;
    for (var i = 0; i < ups.length; i++) {
      var h = obstacleRay(o, dirOf(yaw, pitch + ups[i] * Math.PI / 180), reach, boxes);
      if (h && (!best || h.dist < best.dist)) { h.up = ups[i]; best = h; }
    }
    return best;
  }
  // Cleave (slash, sweep): rays across the turn the blade made from yawFrom to yawTo (world yaw, the short way round),
  // one every stepDeg degrees or closer, both ends included, at the view pitch. Returns the first hit along the turn
  // (+ yaw: where the blade met it), or null.
  function arcObstacle(o, yawFrom, yawTo, pitch, reach, boxes, stepDeg) {
    var span = CombatRules.wrapAngle(yawTo - yawFrom), step = (stepDeg > 0 ? stepDeg : 5) * Math.PI / 180;
    var n = Math.max(1, Math.ceil(Math.abs(span) / step - 1e-9));
    for (var i = 0; i <= n; i++) {
      var yaw = yawFrom + span * i / n, h = obstacleRay(o, dirOf(yaw, pitch), reach, boxes);
      if (h) { h.yaw = yaw; return h; }
    }
    return null;
  }
  // Does this attack make its impact noise? Only if it hit at least one Astropod or met an obstacle. The Hammer's
  // charged blow (type 'charge') slams the floor, so it always does (Claude default; the overheads don't count the floor).
  function impactNoise(def, podHits, obstacle) {
    if (def && def.type === 'charge') return true;
    return (podHits || 0) > 0 || !!obstacle;
  }

  // Easing for pose blends
  function ease(kind, f) {
    f = clamp(f, 0, 1);
    if (kind === 'in') return f * f;
    if (kind === 'out') return 1 - (1 - f) * (1 - f);
    if (kind === 'linear') return f;
    return f * f * (3 - 2 * f); // 'inout'
  }

  // Blend two poses (arrays of numbers: [x, y, z, pitch, yaw, lean, roll])
  function blend(a, b, f) {
    var out = [];
    for (var i = 0; i < a.length; i++) out.push(a[i] + (b[i] - a[i]) * f);
    return out;
  }

  // 2026-11-12 (Laurent): F with a gun in hand and a Shiv in another weapon slot is a left-hand Shiv strike, with the
  // Shiv's own melee numbers. cfg: the weapon in hand; slots: [{ id, thrown }]; cur: the slot in hand.
  // Returns the slot index of that Shiv, or -1 (a melee weapon in hand, no Shiv, or the Shiv was thrown).
  // handsBusy (2026-11-16, Laurent): the right hand holds a cigarette, the weapon is put away: the left hand stabs with any Shiv
  // you carry, the one in hand included, whatever the current weapon is
  function offhandShiv(cfg, slots, cur, handsBusy) {
    if (!slots || (!handsBusy && (!cfg || cfg.family === 'melee'))) return -1;
    for (var i = 0; i < slots.length; i++) if ((handsBusy || i !== cur) && slots[i] && slots[i].id === 'shiv' && !slots[i].thrown) return i;
    return -1;
  }

  return { offhandShiv: offhandShiv, times: times, phaseAt: phaseAt, chargeBlow: chargeBlow, bladeOffset: bladeOffset, cleaveDir: cleaveDir, mirrorCleave: mirrorCleave,
    bufferAccepts: bufferAccepts, bufferWindow: bufferWindow, whoosh: whoosh, ease: ease, blend: blend,
    dirOf: dirOf, obstacleRay: obstacleRay, forwardObstacle: forwardObstacle, arcObstacle: arcObstacle, impactNoise: impactNoise };
})();
