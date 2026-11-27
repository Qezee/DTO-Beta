// Larvae in the game (milestone V3, 2026-11-22). Design: brief section 4 "Larvae" (v2.85 to v2.89, R1208 to R1224).
// Rules: rules/larvae.js (LarvaRules). Model: models/larva-model.js. Numbers: CONFIG.larvae (game numbers in .game).
// Astropod Larvae crawl on the walls, floors and ceilings of every space but airlocks; Mothmaggots glide in Shallow water,
// within 15 cm of the surface, 18 to 22 a room (R1362), and lie in water puddles, 4 to 5 each (R1363). Larvae 6 to 12 a room; a room below its count gets one back every 20 s out of your sight.
// Harmless, no collision, no drops, the Director never counts them. A Larva on a floor under a foot or body dies with a
// crunch (a noise enemies hear, from you or a Pirate); any hit kills either kind. Tiny Astropods eat Larvae, Leeches eat
// Mothmaggots (astropods.js and leeches.js ask preyFor here). Each kind can be turned off per map in Registree
// (CONFIG.larvae.larvae.enabled, .maggots.enabled).
//
// Drawing: one InstancedMesh per kind and leg frame (4 draw calls), only the nearest game.maxDrawn within game.drawRange.
// Only those within game.simRange of you move, are crushed by others or are eaten; the rest wait where they are.
//
// Larvae.init(scene)                 once
// Larvae.reset()                     a new run: place them all (after LEVEL is loaded)
// Larvae.update(dt, ctx)             ctx: { player, feet() -> [{ x, z, y, r, who: 'player' | pirate | 'pod' }],
//                                           onCrunch(ev, who), los(ax, ay, az, bx, by, bz), eye { x, y, z } }
// Larvae.targets()                   hit spheres for guns, melee and blasts ({ id, larva, spheres })
// Larvae.hit(s) -> true              any hit kills
// Larvae.podPrey(pod { x, y, z }) -> s | null     a Larva a Tiny Astropod can go for (R1220)
// Larvae.leechPrey(leech { x, z }, flood) -> s | null   a Mothmaggot in that Leech's water
// Larvae.eat(s, by) -> bool          it is gone (eaten); the eater gains nothing (R1212)
// Larvae.waterMovers()               gliding Mothmaggots near you, for the ripples (WaterFx movers)
// Larvae.spawnInFront(player, kind, n), clear(), state(), info(), stats(), setDebug(on), all()
var Larvae = (function () {
  var scene = null, meshes = {}, built = {}, list = [], groups = { larva: [], maggot: [] }, resp = { larva: { t: 0 }, maggot: { t: 0 } };
  var nextId = 1, debugOn = false, env = null, st = { placed: 0, crushed: 0, shot: 0, eaten: 0, respawned: 0 }, spaceWater = {}, spaceById = {};
  var M4 = null, X = null, Y = null, Z = null, P = null, compactT = 2;
  function C() { return CONFIG.larvae; }
  function G() { return CONFIG.larvae.game; }
  function on(kind) { var k = C()[kind === 'maggot' ? 'maggots' : 'larvae']; return !!(k && k.enabled !== false); }
  function rnd() { return Math.random(); }
  function log(msg) { if (debugOn) console.log('[larvae] ' + msg); }

  function init(s) { scene = s; }

  // ---- Meshes: built for the picked looks, rebuilt if a look changes ----
  function ensureMeshes() {
    if (!scene || typeof LarvaModel === 'undefined') return false;
    if (!M4) { M4 = new THREE.Matrix4(); X = new THREE.Vector3(); Y = new THREE.Vector3(); Z = new THREE.Vector3(); P = new THREE.Vector3(); }
    ['larva', 'maggot'].forEach(function (kind) {
      var look = C().model.look[kind], key = look + '|' + G().maxDrawn;
      if (built[kind] === key) return;
      (meshes[kind] || []).forEach(function (m) { scene.remove(m); m.dispose && m.dispose(); });
      meshes[kind] = [0, 1].map(function (ph) {
        var m = new THREE.InstancedMesh(LarvaModel.geometry(kind, look, ph), LarvaModel.material(kind), G().maxDrawn);
        m.count = 0; m.frustumCulled = false; m.castShadow = false; m.receiveShadow = true;
        m.name = 'larvae-' + kind + '-' + ph; m.userData.larvae = true;
        scene.add(m); return m;
      });
      built[kind] = key;
    });
    return true;
  }

  // ---- The map ----
  function floods() { return typeof Hazards !== 'undefined' && Hazards.floods ? Hazards.floods() : (LEVEL.hazards || []).filter(function (h) { return h.type === 'flood'; }); }
  function centre(sp) { return { x: (sp.x0 + sp.x1) / 2, z: (sp.z0 + sp.z1) / 2 }; }
  function waterFor(sp) {
    if (sp.id in spaceWater) return spaceWater[sp.id];
    var c = centre(sp), f = null;
    floods().forEach(function (h) { if (!f && HazardRules.inside(h, c.x, c.z)) f = h; });
    return (spaceWater[sp.id] = f ? { y: f.depth, flood: f } : null);
  }
  function heights(sp) {
    var c = centre(sp), f = LevelGraph.floorAt(LEVEL, c.x, c.z), h = LevelGraph.ceilAt(LEVEL, c.x, c.z);
    return { floorY: f, ceilY: h == null ? f + 3 : h };
  }
  function standAt(x, z) { return LevelGraph.standAt ? LevelGraph.standAt(LEVEL, x, z) : 0; }
  // A spot is good if a slanted piece really holds it, and water spots lie in the flood
  function goodSpot(p) {
    var sp = spaceById[p.face.space];
    if (sp && sp.poly && p.face.face !== 'wall' && typeof SpaceShape !== 'undefined' && !SpaceShape.inside(sp, p.x, p.z, 0.05)) return false;
    if (p.face.ell) { var eu = (p.x - p.face.ell.x) / p.face.ell.rx, ev = (p.z - p.face.ell.z) / p.face.ell.rz; return eu * eu + ev * ev <= 1; } // a puddle (R1363)
    if (p.face.face === 'water') { var w = sp && waterFor(sp); if (!w || !HazardRules.inside(w.flood, p.x, p.z)) return false; }
    return true;
  }
  function pickSpot(faces, seen) {
    for (var k = 0; k < 10; k++) { var p = LarvaRules.spot(faces, C(), rnd); if (goodSpot(p) && (!seen || !seen(p))) return p; }
    return null;
  }
  // Water puddles (Laurent 2026-11-23, R1363): 4 to 5 Mothmaggots in each, lying on its floor inside its edge.
  // One group per puddle (its own count and respawn); puddles inside Shallow water are left out.
  function puddleGroups() {
    var P = C().maggots.puddles, out = [];
    if (!P || !P.on) return out;
    (LEVEL.hazards || []).forEach(function (h) {
      if (h.type !== 'water' || !(h.rx > 0)) return;
      if (HazardRules.floodAt(floods(), h.x, h.z, null)) return;
      var sp = LevelGraph.spaceAt(LEVEL, h.x, h.z); if (!sp) return;
      var m = C().move.margin, rx = h.rx - m, rz = h.rz - m; if (rx < 0.1 || rz < 0.1) return;
      var y = standAt(h.x, h.z) + (P.above || 0);
      var face = { space: sp.id, face: 'water', puddle: h.id, x0: h.x - rx, x1: h.x + rx, z0: h.z - rz, z1: h.z + rz, y0: y, y1: y, y: y,
        ell: { x: h.x, z: h.z, rx: rx, rz: rz }, area: Math.PI * rx * rz };
      out.push({ group: 'puddle-' + h.id, spaces: [sp.id], faces: [face], count: Math.round(P.perPuddle[0] + (P.perPuddle[1] - P.perPuddle[0]) * rnd()) });
    });
    return out;
  }
  function lengthOf(kind) { var L = C()[kind === 'maggot' ? 'maggots' : 'larvae'].length; return L[0] + (L[2] - L[0]) * rnd(); }
  function make(kind, p, group) {
    var s = LarvaRules.create(kind, nextId++, p, C(), rnd);
    s.group = group; s.len = lengthOf(kind); s.gait = rnd() * 2;
    if (p.face.face === 'floor') s.y = standAt(s.x, s.z);
    var sp = spaceById[p.face.space], w = sp && kind === 'maggot' ? waterFor(sp) : null;
    s.flood = w ? w.flood : null;
    list.push(s); st.placed++;
    return s;
  }

  // ---- Splats (Laurent 2026-11-22, R1230): a Larva stepped on or shot leaves a green splat on its surface, ~6 s, then it fades ----
  // CONFIG.larvae.game.splat. One small mesh each (only a few live at once), own material so each fades on its own.
  var splats = [], splatGeos = null;
  function splatGeometries() {
    if (splatGeos) return splatGeos;
    splatGeos = [0, 1, 2].map(function (v) {
      var seg = 18, pos = [], i, j, rnd2 = function (k) { var x = Math.sin((v + 1) * 91.7 + k * 12.9898) * 43758.5453; return x - Math.floor(x); };
      function disc(cx, cz, r, n, jag, seed) { // a flat blob in XZ facing +Y, ragged edge
        var pts = [];
        for (j = 0; j < n; j++) { var a = j / n * Math.PI * 2, rr = r * (1 - jag + jag * 2 * rnd2(seed + j)); pts.push([cx + Math.cos(a) * rr, cz + Math.sin(a) * rr]); }
        for (j = 0; j < n; j++) { var a0 = pts[j], b0 = pts[(j + 1) % n]; pos.push(cx, 0, cz, b0[0], 0, b0[1], a0[0], 0, a0[1]); }
      }
      disc(0, 0, 0.5, seg, 0.28, 1);
      var nd = 3 + v;
      for (i = 0; i < nd; i++) { var ang = rnd2(50 + i) * Math.PI * 2, d = 0.55 + rnd2(60 + i) * 0.35; disc(Math.cos(ang) * d, Math.sin(ang) * d, 0.05 + rnd2(70 + i) * 0.08, 7, 0.2, 80 + i * 9); }
      var g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.computeVertexNormals();
      return g;
    });
    return splatGeos;
  }
  function addSplat(s) {
    var S = G().splat; if (!S || !S.on || !scene || s.kind !== 'larva' || typeof THREE === 'undefined') return;
    while (splats.length >= S.max) dropSplat(0);
    var mat = new THREE.MeshStandardMaterial({ color: S.colour, roughness: S.roughness, metalness: 0, transparent: true, opacity: S.opacity,
      depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2, side: THREE.DoubleSide });
    var geos = splatGeometries(), m = new THREE.Mesh(geos[Math.floor(Math.random() * geos.length)], mat);
    var n = normalOf(s.face), up = new THREE.Vector3(n[0], n[1], n[2]);
    m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), up).multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), Math.random() * Math.PI * 2));
    var size = S.size[0] + (S.size[1] - S.size[0]) * Math.random();
    m.scale.set(size * (0.85 + Math.random() * 0.3), 1, size * (0.85 + Math.random() * 0.3));
    m.position.set(s.x + n[0] * S.lift, s.y + n[1] * S.lift, s.z + n[2] * S.lift);
    m.renderOrder = 1; m.name = 'larvaSplat'; m.userData.larvaSplat = true;
    scene.add(m); splats.push({ mesh: m, t: 0 }); st.splats = (st.splats || 0) + 1;
  }
  function dropSplat(i) { var sp = splats[i]; if (!sp) return; if (scene) scene.remove(sp.mesh); sp.mesh.material.dispose(); splats.splice(i, 1); }
  function updateSplats(dt) {
    var S = G().splat; if (!splats.length || !S) return;
    for (var i = splats.length - 1; i >= 0; i--) {
      var sp = splats[i]; sp.t += dt;
      if (sp.t <= S.life) continue;
      var k = 1 - (sp.t - S.life) / Math.max(0.01, S.fade);
      if (k <= 0) { dropSplat(i); continue; }
      sp.mesh.material.opacity = S.opacity * k;
    }
  }
  function clearSplats() { while (splats.length) dropSplat(splats.length - 1); }

  function clear() { list = []; groups = { larva: [], maggot: [] }; clearSplats(); draw(); }
  function reset() {
    clearSplats();
    list = []; groups = { larva: [], maggot: [] }; resp = { larva: { t: 0 }, maggot: { t: 0 } }; nextId = 1;
    st = { placed: 0, crushed: 0, shot: 0, eaten: 0, respawned: 0 }; spaceWater = {}; spaceById = {};
    if (typeof LarvaRules === 'undefined' || !ensureMeshes()) return;
    (LEVEL.spaces || []).forEach(function (sp) { spaceById[sp.id] = sp; });
    ['larva', 'maggot'].forEach(function (kind) {
      if (!on(kind)) return;
      var floodKey = function (sp) { var w = waterFor(sp); return w ? 'flood' + floods().indexOf(w.flood) : null; }; // R1217: per Shallow water room (one body of water)
      groups[kind] = LarvaRules.spaceGroups(LEVEL, kind, C(), waterFor, rnd, heights, CONFIG.doors && CONFIG.doors.width, kind === 'maggot' ? floodKey : null, (CONFIG.level && CONFIG.level.wallThickness) || 0); // walls are drawn this far inside the edge
      if (kind === 'maggot') groups[kind] = groups[kind].concat(puddleGroups()); // R1363
      groups[kind].forEach(function (g) { for (var i = 0; i < g.count; i++) { var p = pickSpot(g.faces); if (p) make(kind, p, g.group); } });
    });
    log('placed ' + st.placed + ' (' + groups.larva.length + ' rooms with Larvae, ' + groups.maggot.length + ' with Mothmaggots)');
    draw();
  }

  // ---- Each frame ----
  function alive(s) { return s.state !== 'dead' && s.state !== 'eaten'; }
  function update(dt, ctx) {
    env = ctx;
    updateSplats(dt); // R1230
    if (!list.length && !groups.larva.length && !groups.maggot.length) return;
    var p = ctx.player, R2 = G().simRange * G().simRange, near = [];
    for (var i = 0; i < list.length; i++) {
      var s = list[i]; if (!alive(s)) continue;
      var dx = s.x - p.x, dz = s.z - p.z;
      if (dx * dx + dz * dz > R2) continue;
      near.push(s);
      var moved = LarvaRules.step(s, C(), dt, rnd);
      if (moved) {
        if (s.face.face === 'floor') s.y = standAt(s.x, s.z);
        s.gait += dt * (s.kind === 'maggot' ? 4 + (s.v || 0) * 80 : 7);
      }
    }
    // Crushed underfoot (R1209, R1210): you, Pirates, Astropods
    var feet = ctx.feet ? ctx.feet() : [];
    if (feet.length) near.forEach(function (s) {
      if (s.kind !== 'larva' || s.face.face !== 'floor' || !alive(s)) return;
      for (var k = 0; k < feet.length; k++) {
        var ev = LarvaRules.crush(s, C(), [feet[k]]);
        if (ev) { st.crushed++; addSplat(s); log('crushed by ' + (feet[k].who === 'player' ? 'you' : feet[k].who === 'pod' ? 'an Astropod' : 'a Pirate')); if (ctx.onCrunch) ctx.onCrunch(ev, feet[k].who); break; }
      }
    });
    respawn(dt, ctx);
    if ((compactT -= dt) <= 0) { compactT = 2; list = list.filter(alive); } // drop the dead now and then
    draw();
  }

  // R1216: every respawnEvery seconds a room below its count gets one back, where you cannot see it
  function respawn(dt, ctx) {
    var eye = ctx.eye || { x: ctx.player.x, y: (ctx.player.y || 0) + 1.6, z: ctx.player.z }, SR = G().seenRange;
    function seen(p) {
      var dx = p.x - eye.x, dy = p.y - eye.y, dz = p.z - eye.z;
      if (dx * dx + dy * dy + dz * dz > SR * SR) return false;
      return !ctx.los || ctx.los(eye.x, eye.y, eye.z, p.x, p.y, p.z);
    }
    ['larva', 'maggot'].forEach(function (kind) {
      if (!on(kind) || !groups[kind].length) return;
      var every = C()[kind === 'maggot' ? 'maggots' : 'larvae'].respawnEvery || C().larvae.respawnEvery;
      if (resp[kind].t + dt < every) { resp[kind].t += dt; return; }
      var count = {};
      list.forEach(function (s) { if (s.kind === kind && alive(s)) count[s.group] = (count[s.group] || 0) + 1; });
      groups[kind].forEach(function (g) { g.alive = count[g.group] || 0; });
      LarvaRules.respawn(resp[kind], dt, C(), groups[kind], seen, rnd, kind).forEach(function (r) {
        if (!goodSpot(r.spot)) return;
        make(kind, r.spot, r.group); st.placed--; st.respawned++;
      });
    });
  }

  // ---- Drawing ----
  function normalOf(f) {
    if (f.face === 'ceil') return [0, -1, 0];
    if (f.face === 'wall') return f.axis === 'x' ? [0, 0, f.n] : [f.n, 0, 0];
    return [0, 1, 0];
  }
  function basis(s) { // Y = the surface normal, Z = its heading on that surface, X = Y x Z
    var n = normalOf(s.face), f = s.face, sh = Math.sin(s.heading), ch = Math.cos(s.heading);
    Y.set(n[0], n[1], n[2]);
    if (f.face === 'wall') { if (f.axis === 'x') Z.set(sh, ch, 0); else Z.set(0, ch, sh); }
    else Z.set(sh, 0, ch);
    X.crossVectors(Y, Z).normalize();
  }
  var drawn = [];
  function draw() {
    if (!M4 || !meshes.larva) return;
    var p = env && env.player, R2 = G().drawRange * G().drawRange, cand = [];
    if (p) for (var i = 0; i < list.length; i++) {
      var s = list[i]; if (!alive(s)) continue;
      var dx = s.x - p.x, dz = s.z - p.z, d2 = dx * dx + dz * dz;
      if (d2 <= R2) { s.d2 = d2; cand.push(s); }
    }
    if (cand.length > G().maxDrawn) { cand.sort(function (a, b) { return a.d2 - b.d2; }); cand.length = G().maxDrawn; }
    var n = { larva: [0, 0], maggot: [0, 0] }, lift = G().lift;
    drawn = cand;
    cand.forEach(function (s) {
      var ph = s.state === 'crawl' ? Math.floor(s.gait) % 2 : 0, m = meshes[s.kind][ph];
      basis(s);
      M4.makeBasis(X, Y, Z); M4.scale(P.set(s.len, s.len, s.len));
      M4.setPosition(s.x + Y.x * lift, s.y + Y.y * lift, s.z + Y.z * lift);
      m.setMatrixAt(n[s.kind][ph]++, M4);
    });
    ['larva', 'maggot'].forEach(function (k) { [0, 1].forEach(function (ph) { var m = meshes[k][ph]; m.count = n[k][ph]; m.instanceMatrix.needsUpdate = true; }); });
  }

  // ---- Hits, eating, ripples ----
  function targets() {
    var out = [], p = env && env.player; if (!p) return out;
    var R2 = G().targetRange * G().targetRange, hr = G().hitR;
    for (var i = 0; i < list.length; i++) {
      var s = list[i]; if (!alive(s)) continue;
      var dx = s.x - p.x, dz = s.z - p.z; if (dx * dx + dz * dz > R2) continue;
      var nn = normalOf(s.face), up = s.len * 0.25;
      if (!s.spheres) s.spheres = [{ x: 0, y: 0, z: 0, r: hr, part: 'body' }];
      var sp = s.spheres[0]; sp.x = s.x + nn[0] * up; sp.y = s.y + nn[1] * up; sp.z = s.z + nn[2] * up; sp.r = hr;
      out.push({ id: 'larva' + s.id, larva: s, spheres: s.spheres });
    }
    return out;
  }
  function hit(s) { if (!s || !alive(s)) return false; LarvaRules.hit(s); st.shot++; addSplat(s); /* R1230: shot, melee or blast */ log((s.kind === 'maggot' ? 'Mothmaggot ' : 'Larva ') + s.id + ' killed'); return true; }
  function nearList(x, z, kind, r) {
    var out = [], r2 = r * r;
    for (var i = 0; i < list.length; i++) { var s = list[i]; if (s.kind !== kind || !alive(s)) continue; var dx = s.x - x, dz = s.z - z; if (dx * dx + dz * dz <= r2) out.push(s); }
    return out;
  }
  function podPrey(pod) {
    if (!on('larva')) return null;
    var y0 = pod.y || 0, cand = nearList(pod.x, pod.z, 'larva', C().larvae.eatRange).filter(function (s) {
      return s.face.face === 'floor' ? Math.abs(s.y - y0) < 0.4 : s.face.face === 'wall' && s.y - y0 <= G().podWallMax && s.y >= y0 - 0.1;
    });
    return LarvaRules.preyFor({ kind: 'tinyAstropod', x: pod.x, y: y0, z: pod.z }, cand, C());
  }
  function leechPrey(l, flood) {
    if (!on('maggot')) return null;
    var cand = nearList(l.x, l.z, 'maggot', C().maggots.leechRange).filter(function (s) { return !flood || s.flood === flood; });
    return LarvaRules.preyFor({ kind: 'leech', x: l.x, z: l.z }, cand, C());
  }
  function eat(s, by) { if (!s || !alive(s)) return false; LarvaRules.eaten(s); st.eaten++; log((s.kind === 'maggot' ? 'Mothmaggot ' : 'Larva ') + s.id + ' eaten by ' + (by || '?')); return true; }
  function isAlive(s) { return !!s && alive(s); }
  function waterMovers() {
    var out = [], p = env && env.player; if (!p || !on('maggot')) return out;
    var R2 = G().rippleRange * G().rippleRange, R = CONFIG.hazards.flood.ripples, rip = { every: G().rippleEvery, minSpeed: G().rippleMinSpeed, life: R.life };
    list.forEach(function (s) {
      if (s.kind !== 'maggot' || !alive(s) || !(s.v > 0) || s.face.ell) return; // no rings on a puddle (R1363)
      var dx = s.x - p.x, dz = s.z - p.z; if (dx * dx + dz * dz > R2) return;
      out.push({ key: s, x: s.x, z: s.z, y: s.y - 0.05, size: G().ripple, ripple: rip });
    });
    return out;
  }

  // ---- Debug ----
  function spawnInFront(player, kind, n) {
    kind = kind || 'larva'; n = n || 10;
    var sp = LevelGraph.spaceAt(LEVEL, player.x, player.z); if (!sp) return 0;
    var w = kind === 'maggot' ? waterFor(sp) : null;
    if (kind === 'maggot' && !w) return 0;
    var fx = -Math.sin(player.yaw), fz = -Math.cos(player.yaw), made = 0;
    for (var i = 0; i < n; i++) {
      var d = 1.2 + rnd() * 1.2, x = player.x + fx * d + (rnd() - 0.5) * 1.2, z = player.z + fz * d + (rnd() - 0.5) * 1.2;
      if (!LevelGraph.spaceAt(LEVEL, x, z)) continue;
      var face = kind === 'maggot' ? { space: sp.id, face: 'water', x0: x - 1, x1: x + 1, z0: z - 1, z1: z + 1, y0: w.y - C().maggots.maxDepth, y1: w.y - C().maggots.minDepth, y: w.y - 0.06, area: 4 }
        : { space: sp.id, face: 'floor', x0: x - 1, x1: x + 1, z0: z - 1, z1: z + 1, y: standAt(x, z), area: 4 };
      make(kind, { face: face, x: x, y: face.y, z: z }, sp.group || sp.id); made++;
    }
    draw();
    return made;
  }
  function state() { return list.filter(alive).map(function (s) { return { id: s.id, kind: s.kind, face: s.face.face, state: s.state, phase: s.phase, group: s.group, x: +s.x.toFixed(2), y: +s.y.toFixed(3), z: +s.z.toFixed(2) }; }); }
  function counts() {
    var c = { larva: 0, maggot: 0 }; list.forEach(function (s) { if (alive(s)) c[s.kind]++; }); return c;
  }
  function info() {
    var c = counts();
    return 'LARVAE ' + (on('larva') ? c.larva : 'off') + '  MOTHMAGGOTS ' + (on('maggot') ? c.maggot : 'off') + '  drawn ' + drawn.length +
      '  crushed ' + st.crushed + '  shot ' + st.shot + '  eaten ' + st.eaten + '  respawned ' + st.respawned;
  }
  return { init: init, reset: reset, clear: clear, update: update, targets: targets, hit: hit, podPrey: podPrey, leechPrey: leechPrey,
    eat: eat, isAlive: isAlive, waterMovers: waterMovers, spawnInFront: spawnInFront, state: state, info: info, counts: counts,
    stats: function () { return st; }, groups: function () { return groups; }, drawnCount: function () { return drawn.length; }, splats: function () { return splats.map(function (sp) { return { t: +sp.t.toFixed(2), opacity: +sp.mesh.material.opacity.toFixed(2), x: +sp.mesh.position.x.toFixed(2), y: +sp.mesh.position.y.toFixed(3), z: +sp.mesh.position.z.toFixed(2) }; }); },
    setDebug: function (v) { debugOn = !!v; }, all: function () { return list; } };
})();
