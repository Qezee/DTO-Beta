// Weapon Overhaul (R371 to R378, 2026-11-16): what a round looks and sounds like after it leaves the gun.
// - Tracers: a glowing streak runs from the muzzle to where the round lands (drawn only; the damage already landed).
// - Impacts, when the streak arrives: sparks and a grit puff on metal, walls, doors and the deck; splinters on crates;
//   red blood on Pirates and green blood on Astropods (R375); plasma sparks for Plasma rounds. Each plays its landing
//   sound (Sfx.bulletHit) and, on hard surfaces, sometimes a ricochet whine (R376).
// - A Pirate's round passing near your head makes a whiz.
// - Pirate muzzle flashes: a bright burst at the gun (their muzzle light is in pirates.js).
// Numbers: CONFIG.gunFeel. Plain script, one global (BulletFX), Three.js r149.
var BulletFX = (function () {
  var scene = null, tracers = [], tI = 0, sys = {}, stats = { tracers: 0, impacts: 0, whiz: 0, ricochets: 0, flashes: 0 };
  var eye = { x: 0, y: 0, z: 0 }, scaleU = 500;
  function G() { return CONFIG.gunFeel; }
  function r(a, b) { return a + Math.random() * (b - a); }

  // ---- Tracer mesh: an open tapered tube along +z from 0 (tail) to 1 (head); vertex colour black at the tail, so it
  // fades out under additive blending ----
  function tracerGeo() {
    var T = G().tracer, sides = 6, pos = [], col = [], idx = [];
    for (var e = 0; e < 2; e++) for (var i = 0; i < sides; i++) {
      var a = i / sides * Math.PI * 2, rad = e ? 1 : T.tailWidth;
      pos.push(Math.cos(a) * rad, Math.sin(a) * rad, e); var c = e ? 1 : 0; col.push(c, c, c);
    }
    for (var j = 0; j < sides; j++) { var k = (j + 1) % sides; idx.push(j, k, sides + j, k, sides + k, sides + j); }
    var g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setIndex(idx);
    return g;
  }

  // ---- Particles: one Points cloud per blend mode, a fixed pool, round soft dots sized in metres ----
  function particles(additive, n) {
    var g = new THREE.BufferGeometry(), P = new Float32Array(n * 3), C = new Float32Array(n * 3), S = new Float32Array(n), A = new Float32Array(n);
    g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('color', new THREE.BufferAttribute(C, 3));
    g.setAttribute('size', new THREE.BufferAttribute(S, 1)); g.setAttribute('alpha', new THREE.BufferAttribute(A, 1));
    var m = new THREE.ShaderMaterial({
      uniforms: { uScale: { value: 500 } }, transparent: true, depthWrite: false,
      blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending,
      vertexShader: 'attribute float size; attribute float alpha; attribute vec3 color; uniform float uScale; varying vec3 vC; varying float vA;' +
        'void main(){ vC = color; vA = alpha; vec4 mv = modelViewMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * mv;' +
        ' gl_PointSize = max(1.5, size * uScale / max(0.05, -mv.z)); }',
      fragmentShader: 'varying vec3 vC; varying float vA; void main(){ float d = length(gl_PointCoord - 0.5);' +
        (additive ? ' float a = smoothstep(0.5, 0.05, d) * vA; gl_FragColor = vec4(vC * a, a); }'
                  : ' float a = smoothstep(0.5, 0.35, d) * vA; if (a < 0.02) discard; gl_FragColor = vec4(vC, a); }')
    });
    var pts = new THREE.Points(g, m); pts.frustumCulled = false; pts.renderOrder = 5;
    scene.add(pts);
    var list = []; for (var i = 0; i < n; i++) list.push({ t: 0, life: 0, x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, size: 0, a: 1, c0: null, c1: null, floor: -1e9, stick: false, drag: 0 });
    return { pts: pts, P: P, C: C, S: S, A: A, list: list, i: 0, live: 0 };
  }
  function hexC(h) { return [(h >> 16 & 255) / 255, (h >> 8 & 255) / 255, (h & 255) / 255]; }

  function init(sc) {
    scene = sc;
    var T = G().tracer, geo = tracerGeo();
    for (var i = 0; i < T.pool; i++) {
      var m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
      m.visible = false; m.frustumCulled = false; scene.add(m);
      tracers.push({ mesh: m, on: false });
    }
    var n = G().impact.pool;
    sys.add = particles(true, n);
    sys.norm = particles(false, n);
  }
  function reset() {
    tracers.forEach(function (t) { t.on = false; t.mesh.visible = false; });
    [sys.add, sys.norm].forEach(function (s) { if (!s) return; s.list.forEach(function (p) { p.t = p.life = 0; }); });
  }

  function emit(s, o) {
    var p = s.list[s.i++ % s.list.length];
    p.t = 0; p.life = o.life; p.x = o.x; p.y = o.y; p.z = o.z; p.vx = o.vx || 0; p.vy = o.vy || 0; p.vz = o.vz || 0;
    p.size = o.size; p.a = o.a == null ? 1 : o.a; p.c0 = o.c0; p.c1 = o.c1 || o.c0; p.floor = o.floor == null ? -1e9 : o.floor;
    p.stick = !!o.stick; p.drag = o.drag || 0; p.grav = o.grav == null ? 1 : o.grav; p.grow = o.grow || 0; p.landed = false;
  }
  // A random direction in the hemisphere around n, leaning toward n by `focus` (0 = any, 1 = straight out)
  function spray(n, focus) {
    var x = Math.random() * 2 - 1, y = Math.random() * 2 - 1, z = Math.random() * 2 - 1, l = Math.sqrt(x * x + y * y + z * z) || 1;
    x /= l; y /= l; z /= l;
    if (x * n.x + y * n.y + z * n.z < 0) { x = -x; y = -y; z = -z; }
    x += n.x * focus; y += n.y * focus; z += n.z * focus; l = Math.sqrt(x * x + y * y + z * z) || 1;
    return { x: x / l, y: y / l, z: z / l };
  }

  // ---- Impacts ----
  // hit: { x, y, z, kind: 'surface' | 'pod' | 'pirate' | 'player', mat, n: normal, d: the round's direction, family, floor, by }
  // h.burst (R401, Frag Rounds): { count, speed, size } multipliers for a bigger hit, with a spark burst on creatures too
  function impact(h) {
    var I = G().impact, n = h.n || { x: -h.d.x, y: -h.d.y, z: -h.d.z }, plasma = h.family === 'plasma';
    var X = h.burst || null, xc = X ? X.count || 1 : 1, xs = X ? X.speed || 1 : 1, xz = X ? X.size || 1 : 1;
    stats.impacts++; if (X) stats.bursts = (stats.bursts || 0) + 1;
    if (h.kind === 'pirate' && h.armour) { // 2026-11-18: a Pirate's worn plate stopped it: a flash and sparks off the plate, no blood
      var AS = I.armourSparks, S1 = I.sparks, ah = hexC(S1.colour), ac = hexC(S1.cool); stats.armourSparks = (stats.armourSparks || 0) + 1;
      emit(sys.add, { x: h.x + n.x * 0.04, y: h.y + n.y * 0.04, z: h.z + n.z * 0.04, life: 0.06, size: AS.flash * xz, c0: [1, 0.95, 0.8], c1: ah, grav: 0 });
      for (var a = 0; a < Math.round(AS.count * xc); a++) { var ad = spray(n, 0.5), as = AS.speed * xs * r(0.3, 1);
        emit(sys.add, { x: h.x, y: h.y, z: h.z, vx: ad.x * as, vy: ad.y * as, vz: ad.z * as, life: r(S1.life[0], S1.life[1]), size: r(S1.size[0], S1.size[1]) * xz, c0: ah, c1: ac, floor: h.floor, drag: 1.2 }); }
      return;
    }
    if (h.kind === 'pod' || h.kind === 'pirate') {
      var B = h.kind === 'pod' ? I.podBlood : I.pirateBlood, c = hexC(B.colour), dark = c.map(function (v) { return v * 0.55; });
      // the spray comes out of the wound back toward the shooter and out the far side
      for (var i = 0; i < Math.round(B.count * xc); i++) {
        var back = i % 3 !== 0, dir = spray(back ? n : h.d, 0.6), sp = B.speed * xs * r(0.35, 1);
        emit(sys.norm, { x: h.x, y: h.y, z: h.z, vx: dir.x * sp, vy: dir.y * sp + 0.6, vz: dir.z * sp, life: r(B.life[0], B.life[1]),
          size: r(B.size[0], B.size[1]) * xz, a: B.alpha, c0: c, c1: dark, floor: h.floor, stick: true, drag: 1.5 });
      }
      for (var m = 0; m < Math.round(B.mist * xc); m++) { var md = spray(n, 0.3);
        emit(sys.norm, { x: h.x, y: h.y, z: h.z, vx: md.x * 0.8 * xs, vy: md.y * 0.8 * xs, vz: md.z * 0.8 * xs, life: r(0.15, 0.3), size: r(0.1, 0.18) * xz, a: 0.45, c0: c, c1: dark, grav: 0.1, drag: 4, grow: 0.6 }); }
      if (X) { var S0 = I.sparks, h0 = hexC(S0.colour), c0 = hexC(S0.cool); // Frag: the round bursts in the wound
        emit(sys.add, { x: h.x + n.x * 0.05, y: h.y + n.y * 0.05, z: h.z + n.z * 0.05, life: 0.07, size: S0.flash * xz * 1.5, c0: [1, 0.95, 0.8], c1: h0, grav: 0 });
        for (var q = 0; q < Math.round(S0.count * xc * 0.6); q++) { var qd = spray(n, 0.8), qs = S0.speed * xs * r(0.3, 1);
          emit(sys.add, { x: h.x, y: h.y, z: h.z, vx: qd.x * qs, vy: qd.y * qs, vz: qd.z * qs, life: r(S0.life[0], S0.life[1]), size: r(S0.size[0], S0.size[1]) * xz, c0: h0, c1: c0, floor: h.floor, drag: 1.2 }); } }
      return;
    }
    if (h.kind === 'player') return;
    if (h.mat === 'gargantuan') { // 2026-11-27 (R1709): the Gargantuan Larva: a small dull puff of skin-coloured grit, no blood, no sparks
      var GP = CONFIG.gargantuan.puff, gc = hexC(GP.colour), gd = gc.map(function (v) { return v * 0.7; }); stats.gargPuffs = (stats.gargPuffs || 0) + 1;
      for (var gi = 0; gi < GP.count; gi++) { var gdir = spray(n, 0.9), gs = GP.speed * r(0.3, 1);
        emit(sys.norm, { x: h.x + n.x * 0.05, y: h.y + n.y * 0.05, z: h.z + n.z * 0.05, vx: gdir.x * gs, vy: gdir.y * gs, vz: gdir.z * gs,
          life: r(GP.life[0], GP.life[1]), size: r(GP.size[0], GP.size[1]), a: GP.alpha, c0: gc, c1: gd, grav: 0.05, drag: 3, grow: 1.4 }); }
      return;
    }
    var S = plasma ? I.plasma : I.sparks, T = plasma && h.tint, hot = hexC(T ? T.spark : S.colour), cool = hexC(T ? T.sparkCool : S.cool); // 2026-11-21: a Plasma Charge kind's own spark colours
    if (h.mat !== 'crate' || plasma) {
      emit(sys.add, { x: h.x + n.x * 0.02, y: h.y + n.y * 0.02, z: h.z + n.z * 0.02, life: X ? 0.09 : 0.06, size: S.flash * xz * (X ? 1.5 : 1), c0: [1, 0.95, 0.8], c1: hot, grav: 0 }); // the flash
      for (var k = 0; k < Math.round(S.count * xc); k++) {
        var sd = spray(n, X ? 0.8 : 0.5), ss = S.speed * xs * r(0.3, 1);
        emit(sys.add, { x: h.x, y: h.y, z: h.z, vx: sd.x * ss, vy: sd.y * ss, vz: sd.z * ss, life: r(S.life[0], S.life[1]),
          size: r(S.size[0], S.size[1]) * xz, c0: hot, c1: cool, floor: h.floor, drag: 1.2 });
      }
    }
    if (plasma) return;
    var D = h.mat === 'crate' ? I.splinters : I.dust, dc = hexC(D.colour);
    for (var j = 0; j < Math.round(D.count * xc); j++) {
      var dd = spray(n, h.mat === 'crate' ? 0.6 : 1.2), ds = D.speed * xs * r(0.3, 1);
      emit(sys.norm, { x: h.x + n.x * 0.03, y: h.y + n.y * 0.03, z: h.z + n.z * 0.03, vx: dd.x * ds, vy: dd.y * ds, vz: dd.z * ds,
        life: r(D.life[0], D.life[1]), size: r(D.size[0], D.size[1]) * xz, a: D.alpha, c0: dc, c1: dc, floor: h.floor, stick: h.mat === 'crate',
        grav: h.mat === 'crate' ? 1 : 0.15, drag: h.mat === 'crate' ? 1 : 3.5, grow: h.mat === 'crate' ? 0 : 1.2 });
    }
  }
  function impactSound(h) {
    if (typeof Sfx === 'undefined' || h.kind === 'player' || h.quiet) return; // quiet: the gun has no landing sound (Arc Pistol, Coil Rifle: CONFIG.weapons noHitSound)
    var I = G().impact, at = { x: h.x, z: h.z };
    // creatures: the game already plays its hit sound for the player's rounds; a Pirate's rounds use the landing sound
    if (h.kind === 'pod' && h.by === 'player') return;
    if (h.kind === 'pirate' && h.armour && h.by === 'player') return; // 2026-11-18: game.js plays the armour clank for it
    var mat = h.kind === 'pod' ? 'pod' : h.kind === 'pirate' ? 'pirate' : h.mat || 'wall';
    if (mat === 'gargantuan') { Sfx.from(at, I.soundRange).bulletHit('pirate', CONFIG.gargantuan.puff.hitVol); return; } // 2026-11-27 (R1709): a muffled body hit, no ricochet
    if (h.family === 'plasma' && h.kind === 'surface') mat = 'wall';
    Sfx.from(at, I.soundRange).bulletHit(mat);
    var RC = CONFIG.audio.foley.ricochet;
    if (h.kind === 'surface' && h.family === 'ballistic' && mat !== 'crate' && mat !== 'glass' && Math.random() < RC.chance) {
      stats.ricochets++;
      Sfx.from(at, I.soundRange).ricochet(1);
    }
  }

  // ---- Shots ----
  // A round from o to the hit point. opts: { family, kind, mat, n, floor, by: 'player' | 'pirate', pellet, whiz: true }
  // kind: what it hit ('surface', 'pod', 'pirate', 'player', or 'none' when it flew to its range)
  function shot(o, end, opts) {
    opts = opts || {};
    var T = G().tracer, dx = end.x - o.x, dy = end.y - o.y, dz = end.z - o.z, L = Math.sqrt(dx * dx + dy * dy + dz * dz) || 1e-3;
    var d = { x: dx / L, y: dy / L, z: dz / L };
    var tr = tracers[tI++ % tracers.length], m = tr.mesh;
    var col = opts.colour !== undefined && opts.colour !== null ? opts.colour : opts.by === 'pirate' ? T.colour.pirate : T.colour[opts.family] || T.colour.ballistic; // R401: an ammo kind's own tracer
    m.material.color.setHex(col);
    m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), new THREE.Vector3(d.x, d.y, d.z));
    tr.on = true; tr.o = { x: o.x, y: o.y, z: o.z }; tr.d = d; tr.len = L; tr.t = 0; tr.w = T.width * (opts.pellet ? T.pellets : 1) * (opts.width || 1);
    tr.hit = opts.kind && opts.kind !== 'none' ? { x: end.x, y: end.y, z: end.z, kind: opts.kind, mat: opts.mat, n: opts.n, d: d, family: opts.family, floor: opts.floor, by: opts.by, burst: opts.burst, armour: !!opts.armour, quiet: !!opts.quiet, tint: opts.tint } : null;
    tr.arrived = false; tr.whizAt = -1;
    stats.tracers++; stats.lastColour = col; stats.lastWidth = tr.w;
    // A Pirate's round passing the player's head: whiz when the streak goes by
    if (opts.whiz) {
      var ex = eye.x - o.x, ey = eye.y - o.y, ez = eye.z - o.z, along = ex * d.x + ey * d.y + ez * d.z, W = G().whiz;
      if (along > W.minDist && along < L - 0.3) {
        var cx = o.x + d.x * along - eye.x, cy = o.y + d.y * along - eye.y, cz = o.z + d.z * along - eye.z, miss = Math.sqrt(cx * cx + cy * cy + cz * cz);
        if (miss < W.radius) { tr.whizAt = along; tr.whizV = 1 - 0.5 * miss / W.radius; }
      }
    }
    place(tr, 0);
    return tr;
  }
  function place(tr, raw) { // raw: m the round has flown (the head stops at the hit; the tail keeps coming in)
    var T = G().tracer, head = Math.min(tr.len, raw), tail = Math.min(head, Math.max(0, raw - T.tail)), len = Math.max(0.05, head - tail), m = tr.mesh;
    m.position.set(tr.o.x + tr.d.x * tail, tr.o.y + tr.d.y * tail, tr.o.z + tr.d.z * tail);
    m.scale.set(tr.w, tr.w, len);
    m.visible = true;
  }

  // Pirate muzzle flash: a bright core and a few flame tongues along the shot (additive, short)
  function muzzle(at, d, colour) {
    var F = G().pirateFlash, c = hexC(colour || F.colour);
    stats.flashes++;
    emit(sys.add, { x: at.x, y: at.y, z: at.z, life: F.life, size: F.size, c0: [1, 0.97, 0.85], c1: c, grav: 0 });
    for (var i = 1; i <= 3; i++) emit(sys.add, { x: at.x + d.x * 0.07 * i, y: at.y + d.y * 0.07 * i, z: at.z + d.z * 0.07 * i, life: F.life * 0.8, size: F.size * (0.7 - i * 0.12), c0: c, c1: c, grav: 0 });
  }

  // ---- Every frame ----
  // view: { x, y, z } the player's eye (for the whiz); px: screen pixels per unit at 1 m (point sizes)
  function update(dt, view, px) {
    if (!scene) return;
    if (view) { eye.x = view.x; eye.y = view.y; eye.z = view.z; }
    if (px) scaleU = px;
    var T = G().tracer;
    for (var i = 0; i < tracers.length; i++) {
      var tr = tracers[i]; if (!tr.on) continue;
      var before = tr.t * T.speed; tr.t += dt; var head = Math.min(tr.len, tr.t * T.speed);
      if (tr.whizAt >= 0 && before < tr.whizAt && head >= tr.whizAt) {
        stats.whiz++;
        if (typeof Sfx !== 'undefined') Sfx.from({ x: tr.o.x + tr.d.x * tr.whizAt, z: tr.o.z + tr.d.z * tr.whizAt }).whiz(tr.whizV);
      }
      if (!tr.arrived && head >= tr.len) { tr.arrived = true; if (tr.hit) { impact(tr.hit); impactSound(tr.hit); } }
      if (tr.t * T.speed - T.tail >= tr.len) { tr.on = false; tr.mesh.visible = false; continue; } // the tail has reached the end too
      place(tr, tr.t * T.speed);
    }
    var g = G().impact.gravity;
    [sys.add, sys.norm].forEach(function (s) {
      var live = 0, list = s.list;
      for (var j = 0; j < list.length; j++) {
        var p = list[j], o3 = j * 3;
        if (p.t >= p.life) { s.A[j] = 0; continue; }
        p.t += dt; live++;
        if (!p.landed) {
          var dr = Math.max(0, 1 - p.drag * dt);
          p.vx *= dr; p.vz *= dr; p.vy = p.vy * dr - g * p.grav * dt;
          p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt;
          if (p.y < p.floor + 0.005) { p.y = p.floor + 0.005; if (p.stick) { p.landed = true; p.life = Math.max(p.life, p.t + 1.5); } else { p.vy = -p.vy * 0.3; p.vx *= 0.5; p.vz *= 0.5; } }
        }
        var k = Math.min(1, p.t / p.life), a = p.landed ? p.a * Math.min(1, (p.life - p.t) / 0.6) : p.a * (1 - k * k);
        s.P[o3] = p.x; s.P[o3 + 1] = p.y; s.P[o3 + 2] = p.z;
        for (var c = 0; c < 3; c++) s.C[o3 + c] = p.c0[c] + (p.c1[c] - p.c0[c]) * k;
        s.S[j] = p.size * (1 + p.grow * k); s.A[j] = Math.max(0, a);
      }
      s.live = live;
      var ga = s.pts.geometry.attributes;
      ga.position.needsUpdate = true; ga.color.needsUpdate = true; ga.size.needsUpdate = true; ga.alpha.needsUpdate = true;
      s.pts.material.uniforms.uScale.value = scaleU;
    });
  }

  function info() {
    return { tracersLive: tracers.filter(function (t) { return t.on; }).length, particles: (sys.add ? sys.add.live : 0) + (sys.norm ? sys.norm.live : 0),
      tracers: stats.tracers, impacts: stats.impacts, whiz: stats.whiz, ricochets: stats.ricochets, flashes: stats.flashes, bursts: stats.bursts || 0, lastColour: stats.lastColour, lastWidth: stats.lastWidth };
  }
  return { init: init, reset: reset, shot: shot, muzzle: muzzle, update: update, info: info, impact: impact };
})();
