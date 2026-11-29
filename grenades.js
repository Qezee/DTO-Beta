// Grenades in the world (2026-11-17, Laurent; R446 to R454). Rules: rules/grenade.js (GrenadeRules); numbers: CONFIG.grenades.
// game.js owns the held grenade (pin, fuse in hand) and calls in here for what leaves the hand:
//   Grenades.init(scene, ctx)          ctx: { hit() -> segment test like game.js throwHit(true) (+ box / ceil on wall hits), hitSurf() the same without enemies,
//                                      boxes() -> blocking boxes for the blast (walls, props, doors), blastHit(t, dmg, src) (an
//                                      Astropod or Pirate target), hurtPlayer(dmg, src, from), player() -> { x, y, z (chest) },
//                                      onNoise(kind, r, at), addFire(x, z, cfg, wall, near), fireZones(), inFire(f, x, y, z, extra),
//                                      drops() (floor items), pickDrop(d), shake(strength) }
//   Grenades.launch(it, o, d, fuse)    an armed grenade thrown from o along d (ThrowRules launch and speed)
//   Grenades.dropLive(it, x, y, z, fuse) an armed grenade let go at a point (put away with the fuse running)
//   Grenades.explode(type, x, y, z)    a blast now (also a shot Fuel Cell: CONFIG.grenades.fuelCell)
//   Grenades.targets()                 shootable spheres in the weapons' target format: live grenades, floor grenades, floor Fuel Cells,
//                                      floor Small Fuel Canisters not leaked yet (2026-11-25: a shot one leaks gas, FuelSpill, and stays there empty)
//   Grenades.detonate(ref)             set off what a target points at (a shot, fire or another blast)
//   Grenades.update(dt)                flights, bounces, fuses, fire setting things off, chain blasts, effects
//   Grenades.reset()                   clears it all (new run)
var Grenades = (function () {
  var scene = null, ctx = null, live = [], queue = [], fx = [], uid = 0, lights = [];
  function G() { return CONFIG.grenades; }

  // 2026-11-26 (performance part 9): the flash lights are a fixed pool made here, always in the scene (dark and parked out of
  // reach when idle). Adding a light or showing a hidden one changes the light count, and three.js then builds every shader again.
  function init(sc, c) {
    scene = sc; ctx = c;
    var X = G().fx;
    for (var i = lights.length; i < (X.lights || 3); i++) { var l = new THREE.PointLight(X.flashColour, 0, X.flashRange, 2); park(l); scene.add(l); lights.push(l); }
  }
  function park(l) { l.intensity = 0; l.position.set(0, -50, 0); l.userData.busy = false; }
  function reset() {
    live.forEach(function (g) { scene.remove(g.mesh); }); live = [];
    fx.forEach(function (f) { scene.remove(f.mesh); if (f.light) park(f.light); }); fx = [];
    queue = [];
  }

  function meshFor(it) {
    var s = typeof ItemLook !== 'undefined' ? ItemLook.spec(it) : null, m = s ? ItemLook.model(s) : null, g = new THREE.Group();
    if (m) { m.traverse(function (k) { if (k.name === 'glow') k.visible = false; }); var c = new THREE.Box3().setFromObject(m).getCenter(new THREE.Vector3()); m.position.sub(c); g.add(m); }
    else g.add(new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.085, 10), new THREE.MeshLambertMaterial({ color: (G().types[it.item] || {}).band || 0x888888 })));
    scene.add(g);
    return g;
  }
  function add(it, p, fuse, resting) {
    var g = { id: ++uid, item: it, type: it.item, p: p, fuse: fuse, resting: !!resting, mesh: meshFor(it), spin: CONFIG.throwing.spin,
              axis: new THREE.Vector3(-p.vz, 0, p.vx).normalize() };
    if (!isFinite(g.axis.x)) g.axis.set(1, 0, 0);
    g.mesh.position.set(p.x, p.y + (resting ? 0.045 : 0), p.z);
    live.push(g);
    return g;
  }
  function launch(it, o, d, fuse) {
    var T = CONFIG.throwing, p = ThrowRules.launch(T, o, d, ThrowRules.speed(T, it, CONFIG.stats && CONFIG.stats.fx ? CONFIG.stats.fx.throwMul : 1)); // 2026-11-29: Strength
    Sfx.whoosh('bare');
    return add(it, p, fuse, false);
  }
  // 2026-11-29 (P1, CONFIG.pirates.pressure.grenade): a Pirate's throw: launched from o with velocity v ({ vx, vy, vz }, PiratePressure.lob);
  // by: the Pirate, so its blast is blamed on it and kills are not yours
  function lob(it, o, v, fuse, by) {
    Sfx.from(o, 20).whoosh('bare');
    var g = add(it, { x: o.x, y: o.y, z: o.z, vx: v.vx, vy: v.vy, vz: v.vz, t: 0 }, fuse, false); g.by = by || null;
    g.skipT = 0.2; // walls and floors only at first, so a contact grenade (Flame) does not burst on the thrower's own body
    return g;
  }
  function dropLive(it, x, y, z, fuse) { var g = floorBelow(x, z, y); return add(it, { x: x, y: Math.max(g, y), z: z, vx: 0, vy: 0, vz: 0, t: 0 }, fuse, y <= g + 0.01); } // g: the floor under it, a sunk room's too (2026-11-28)

  // The surface normal at a wall hit (h.box: the axis-aligned box it hit; h.ceil: the ceiling)
  function normalOf(h, p) {
    if (h.kind === 'floor' || h.kind === 'top') return { x: 0, y: 1, z: 0 };
    if (h.ceil) return { x: 0, y: -1, z: 0 };
    if (h.kind === 'target' && h.target && h.target.spheres) { // off an enemy: away from the centre of the sphere it touched
      var s = h.target.spheres.filter(function (q) { return q.part === h.part; })[0] || h.target.spheres[0];
      var nx = h.x - s.x, ny = h.y - s.y, nz = h.z - s.z, nl = Math.sqrt(nx * nx + ny * ny + nz * nz);
      if (nl > 1e-6) return { x: nx / nl, y: ny / nl, z: nz / nl };
    }
    var b = h.box;
    if (!b) { var l = Math.hypot(p.vx, p.vz) || 1; return { x: -p.vx / l, y: 0, z: -p.vz / l }; }
    var c = [[Math.abs(h.x - b.minX), -1, 0, 0], [Math.abs(h.x - b.maxX), 1, 0, 0], [Math.abs(h.z - b.minZ), 0, 0, -1], [Math.abs(h.z - b.maxZ), 0, 0, 1],
             [Math.abs(h.y - b.maxY), 0, 1, 0], [Math.abs(h.y - b.minY), 0, -1, 0]].sort(function (a, q) { return a[0] - q[0]; })[0];
    return { x: c[1], y: c[2], z: c[3] };
  }

  function stepLive(g, dt) {
    g.fuse -= dt;
    if (g.fuse <= 0) { blastLive(g); return; }
    if (g.resting) return;
    if (g.skipT > 0) g.skipT -= dt; // just bounced off an enemy: walls and floors only for a moment, so it doesn't stick inside it
    var T = CONFIG.throwing, h = ThrowRules.step(g.p, T, dt, g.skipT > 0 ? ctx.hitSurf() : ctx.hit());
    g.mesh.position.set(g.p.x, g.p.y + 0.045, g.p.z); g.mesh.rotateOnWorldAxis(g.axis, g.spin * dt);
    if (!h) return;
    if (GrenadeRules.onHit(G().types[g.type], h.kind) === 'blast') { blastLive(g); return; }
    var n = normalOf(h, g.p);
    // step back off the surface a hair so the next step doesn't start inside it
    g.p.x += n.x * 0.02; g.p.y += n.y * 0.02; g.p.z += n.z * 0.02;
    var rest = GrenadeRules.bounce(g.p, n, G());
    if (h.kind === 'target') { g.skipT = G().enemySkip; rest = false; g.enemyHits = (g.enemyHits || 0) + 1; g.lastN = n; } // never comes to rest on an enemy
    if (h.kind === 'target') Sfx.from(g.p, 20).thunk(); else Sfx.from(g.p, 20).clang();
    if (rest) { g.resting = true; g.p.y = h.y; /* a floor hit's y is the floor there, a sunk room's too (2026-11-28; was 0) */ g.mesh.position.set(g.p.x, g.p.y + 0.045, g.p.z); g.mesh.rotation.set(0, Math.random() * 6.28, 0); }
    g.spin *= 0.6;
  }
  function blastLive(g) {
    var i = live.indexOf(g); if (i < 0) return;
    live.splice(i, 1); scene.remove(g.mesh);
    explode(g.type, g.p.x, g.p.y, g.p.z, g.by);
  }

  // Line of sight from the blast to a point: nothing solid in between (obstacles stop the damage, Laurent)
  function clear(o, q, boxes) {
    var dx = q.x - o.x, dy = q.y - o.y, dz = q.z - o.z, dist = Math.sqrt(dx * dx + dy * dy + dz * dz);
    if (dist < 0.05) return true;
    var d = { x: dx / dist, y: dy / dist, z: dz / dist };
    return CombatRules.cast(o, d, dist, boxes, [], 0).dist >= dist - 0.05;
  }
  // 2026-11-28 (Laurent): the floor nearest below height y at (x, z) (a sunk room's floor, a raised floor; not a walkway above)
  function floorBelow(x, z, y) { return typeof LEVEL !== 'undefined' && LEVEL ? LevelGraph.standBelow(LEVEL, x, z, y) : 0; }
  function explode(type, x, y, z, by) {
    var t = G().types[type]; if (!t) return;
    var fl = floorBelow(x, z, y); // 2026-11-28: blastY counts from the floor under the blast, not from 0 m (in a sunk room it went off in the air)
    var o = { x: x, y: Math.max(fl + G().blastY, y + 0.1), z: z }, boxes = ctx.boxes(), sp = LevelGraph.spaceAt(LEVEL, x, z);
    var src = t.family === 'fuel' ? { family: 'fuel', grenade: type } : { family: 'blast', penetration: t.penetration || 0, grenade: type };
    if (by) src.by = by; // 2026-11-29 (P1): a Pirate's grenade
    src.at = o; // 2026-11-18: where it went off (game.js: sparks off the side of a Pirate's plate facing the blast)
    // Damage: each enemy target once, by its nearest sphere in sight
    if (t.damage > 0) {
      ctx.targets().forEach(function (tg) {
        var best = Infinity;
        (tg.spheres || []).forEach(function (s) { var d = Math.max(0, Math.hypot(s.x - o.x, s.y - o.y, s.z - o.z) - (s.r || 0)); if (d < best && d <= t.radius && clear(o, s, boxes)) best = d; });
        var dmg = GrenadeRules.damageAt(t, best);
        if (dmg > 0) ctx.blastHit(tg, dmg, src);
      });
      var pl = ctx.player(), pd = Infinity;
      [pl.chest, pl.eye].forEach(function (q) { var d = Math.hypot(q.x - o.x, q.y - o.y, q.z - o.z); if (d < pd && d <= t.radius && clear(o, q, boxes)) pd = d; });
      var pdmg = GrenadeRules.damageAt(t, pd);
      if (pdmg > 0) ctx.hurtPlayer(pdmg, src, o);
    }
    if (t.fire) { // Flame: a centre patch and a ring of patches (floor fire, water puts it out as usual)
      var F = t.fire, cfg = { patchRadius: F.patchRadius, patchTime: F.patchTime, patchDps: F.patchDps, family: 'fuel', grenadeFire: true };
      ctx.addFire(x, z, cfg, null, y); // y: where it went off, so a sunk room's floor gets the fire (2026-11-28)
      for (var k = 0; k < F.ring; k++) {
        var a = k / F.ring * Math.PI * 2, fx2 = x + Math.cos(a) * F.ringR, fz2 = z + Math.sin(a) * F.ringR;
        if (clear({ x: x, y: fl + 0.2, z: z }, { x: fx2, y: fl + 0.2, z: fz2 }, boxes)) ctx.addFire(fx2, fz2, cfg, null, y);
      }
    }
    // Sound and noise
    if (t.lure) {
      Sfx.from({ x: x, z: z }, 60).noiseFlurry();
      if (sp) ctx.onNoise('grenadeLure', t.lure, { x: x, z: z, spaces: [sp.id], lure: true, open: true });
    } else {
      Sfx.from({ x: x, z: z }, 80).blast(type);
      if (t.shards) nailShards(t, o, boxes); // 2026-11-17 (Laurent): nails on every wall in reach, whizzes all around
      else if (t.rattle) Sfx.from({ x: x, z: z }, 50).nailRain();
      if (sp) ctx.onNoise('grenadeBlast', G().blastNoise, { x: x, z: z, spaces: [sp.id], lure: true });
    }
    // Chain: other grenades and Fuel Cells in reach and in sight go off a moment later
    if (t.chainRadius > 0) targets().forEach(function (tg) {
      var s = tg.spheres[0];
      if (!tg.grenade.leak && Math.hypot(s.x - x, s.z - z) <= t.chainRadius && clear(o, s, boxes)) enqueue(tg.grenade, 0.06 + Math.random() * 0.1); // a canister leaks only when shot, as the Fuel Can prop
    });
    flash(type, o);
    var pl2 = ctx.player(), dd = Math.hypot(pl2.chest.x - x, pl2.chest.z - z);
    if (!t.lure && dd < G().fx.shakeRange) ctx.shake(1 - dd / G().fx.shakeRange);
  }

  // Nail Grenade sound (Laurent, 2026-11-17): the bullet-on-metal hit (and sometimes the ricochet) on each wall a nail
  // reaches inside the radius, each placed where it lands; whizzes at random spots in the radius as the shards fly
  var shardStats = { hits: 0, ricochets: 0, whizzes: 0 };
  function nailShards(t, o, boxes, tap) { // tap(kind, at): the sound board draws each one
    var S = t.shards, R = t.radius, played = [];
    function at(fn, s) { setTimeout(fn, Math.max(0, s) * 1000); }
    for (var i = 0; i < S.rays; i++) {
      var a = (i + Math.random() * 0.8) / S.rays * Math.PI * 2, dy = (Math.random() * 2 - 1) * S.tilt, l = Math.sqrt(1 + dy * dy);
      var d = { x: Math.cos(a) / l, y: dy / l, z: Math.sin(a) / l };
      var h = CombatRules.cast(o, d, R, boxes, [], 0);
      if (!h.box || h.dist >= R) continue; // nothing in reach that way
      var p = { x: o.x + d.x * h.dist, z: o.z + d.z * h.dist };
      if (played.some(function (q) { return Math.hypot(q.x - p.x, q.z - p.z) < S.minGap; })) continue;
      played.push(p);
      (function (p, dist) {
        var when = dist / S.speed + Math.random() * S.jitter, v = 0.75 + Math.random() * 0.25;
        at(function () { shardStats.hits++; if (tap) tap('hit', p); Sfx.from(p, S.range).bulletHit('metal', S.hitVol * v); }, when);
        if (Math.random() < S.ricochet) at(function () { shardStats.ricochets++; if (tap) tap('ricochet', p); Sfx.from(p, S.range).ricochet(S.ricochetVol * v); }, when + 0.02 + Math.random() * 0.06);
      })(p, h.dist);
    }
    for (var k = 0; k < S.whizzes; k++) {
      var r = R * Math.sqrt(0.05 + Math.random() * 0.95), b = Math.random() * Math.PI * 2;
      var wall = CombatRules.cast(o, { x: Math.cos(b), y: 0, z: Math.sin(b) }, r, boxes, [], 0);
      if (wall.box) r = Math.max(0.3, wall.dist - 0.3) * (0.4 + Math.random() * 0.6); // shards stay on this side of the walls
      var w = { x: o.x + Math.cos(b) * r, z: o.z + Math.sin(b) * r };
      (function (w, r) {
        at(function () { shardStats.whizzes++; if (tap) tap('whiz', w); Sfx.from(w, S.range).whiz(S.whizVol * (0.7 + Math.random() * 0.3)); }, 0.02 + r / R * S.whizTime + Math.random() * 0.08);
      })(w, r);
    }
  }

  // A flash of light and a fading ball (no particles yet)
  function flash(type, o) {
    var X = G().fx, t = G().types[type], col = t.lure ? 0xd8d0a0 : X.flashColour;
    var light = lights.filter(function (l) { return !l.userData.busy; })[0];
    if (!light) { // all busy: take the oldest flash's light (the pool never grows)
      var old = fx.filter(function (f) { return f.light; })[0]; light = old.light; old.light = null;
    }
    light.color.setHex(col); light.position.set(o.x, o.y + 0.3, o.z); light.userData.busy = true; light.intensity = t.lure ? X.flashIntensity * 0.3 : X.flashIntensity;
    var mat = new THREE.MeshBasicMaterial({ color: t.fire ? 0xff7a2a : t.lure ? 0xe0d8b0 : 0xffd6a0, transparent: true, opacity: 0.85, depthWrite: false, blending: THREE.AdditiveBlending });
    var ball = new THREE.Mesh(new THREE.SphereGeometry(1, 14, 10), mat); ball.position.set(o.x, o.y, o.z); ball.scale.setScalar(0.1); scene.add(ball);
    fx.push({ mesh: ball, light: light, t: 0, size: t.lure ? 0.5 : X.ballSize * (t.fire ? 1.3 : 1), peak: light.intensity });
    if (G().debug.showBlast && t.radius) {
      var ring = new THREE.Mesh(new THREE.RingGeometry(t.radius - 0.05, t.radius, 48), new THREE.MeshBasicMaterial({ color: 0xff3030, side: THREE.DoubleSide }));
      ring.rotation.x = -Math.PI / 2; ring.position.set(o.x, 0.05, o.z); scene.add(ring); fx.push({ mesh: ring, t: 0, size: 0, ring: true });
    }
  }
  function stepFx(dt) {
    var X = G().fx;
    fx = fx.filter(function (f) {
      f.t += dt;
      if (f.ring) { if (f.t > 3) { scene.remove(f.mesh); return false; } return true; }
      var k = Math.min(1, f.t / X.ballTime);
      f.mesh.scale.setScalar(0.1 + f.size * Math.sqrt(k)); f.mesh.material.opacity = 0.85 * (1 - k);
      if (f.light) f.light.intensity = f.peak * Math.max(0, 1 - f.t / X.flashTime);
      if (f.t >= Math.max(X.ballTime, X.flashTime)) { scene.remove(f.mesh); f.mesh.geometry.dispose(); f.mesh.material.dispose(); if (f.light) park(f.light); return false; }
      return true;
    });
  }

  // Shootable things: armed grenades in the air or lying, and grenades and Fuel Cells lying on the floor as items
  function targets() {
    var out = [], r = G().hitRadius;
    live.forEach(function (g) { out.push({ id: 'grenade-' + g.id, grenade: { live: g }, spheres: [{ x: g.p.x, y: g.p.y + 0.05, z: g.p.z, r: r, part: 'body' }] }); });
    ctx.drops().forEach(function (d) {
      var gk = GrenadeRules.kind(G(), d.item), fuel = GrenadeRules.isFuelCell(d.item), leak = GrenadeRules.leaks(CONFIG.fuelSpill, d.item);
      if (!gk && !fuel && !leak) return;
      var y = d.mesh ? d.mesh.position.y : 0;
      out.push({ id: 'drop-' + d.item.uid, grenade: { drop: d, leak: leak }, spheres: [{ x: d.x, y: y + 0.07, z: d.z, r: r * (fuel || leak ? 1.4 : 1), part: 'body' }] });
    });
    return out;
  }
  function detonate(ref) {
    if (!ref) return false;
    if (ref.live) { blastLive(ref.live); return true; }
    var d = ref.drop;
    if (ref.leak) { // 2026-11-25 (Laurent): a shot Small Fuel Canister leaks, like the Fuel Can prop, and stays where it lies, empty
      if (!d || d.item.leaked || typeof FuelSpill === 'undefined') return false;
      d.item.leaked = true;
      return FuelSpill.shot({ fuelCan: { id: 'item-' + d.item.uid, x: d.x, z: d.z, base: d.y || 0 } });
    }
    if (!d || !ctx.pickDrop(d)) return false;
    var type = GrenadeRules.isFuelCell(d.item) ? G().fuelCell : d.item.item;
    explode(type, d.x, d.mesh ? d.mesh.position.y : 0, d.z); // a whole stack goes up as one blast (R452 default)
    return true;
  }

  function enqueue(ref, t) { var key = ref.live || ref.drop; if (!queue.some(function (q) { return (q.ref.live || q.ref.drop) === key; })) queue.push({ ref: ref, t: t }); }
  function update(dt) {
    if (!ctx) return;
    live.slice().forEach(function (g) { stepLive(g, dt); });
    // Fuel fire sets off what lies in it (R448 default)
    var zones = ctx.fireZones();
    if (zones.length) targets().forEach(function (tg) {
      var s = tg.spheres[0];
      if (!tg.grenade.leak && zones.some(function (f) { return ctx.inFire(f, s.x, s.y, s.z, 0); })) enqueue(tg.grenade, 0.15);
    });
    if (queue.length) {
      var due = queue.filter(function (q) { q.t -= dt; return q.t <= 0; });
      queue = queue.filter(function (q) { return q.t > 0; });
      var seen = [];
      due.forEach(function (q) { var key = q.ref.live || q.ref.drop; if (seen.indexOf(key) < 0) { seen.push(key); detonate(q.ref); } });
    }
    stepFx(dt);
  }

  return { init: init, reset: reset, lightCount: function () { return lights.length; }, launch: launch, lob: lob, dropLive: dropLive, explode: explode, targets: targets, detonate: detonate, update: update, shardStats: function () { return shardStats; }, nailShards: nailShards,
           live: function () { return live.map(function (g) { return { type: g.type, x: g.p.x, y: g.p.y, z: g.p.z, fuse: g.fuse, resting: g.resting, enemyHits: g.enemyHits || 0, lastN: g.lastN || null, vx: g.p.vx, by: g.by ? g.by.type : null }; }); } };
})();
