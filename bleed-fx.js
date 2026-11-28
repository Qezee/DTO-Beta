// 2026-11-28 (Laurent): "When Pirates are bleeding, a blood squirting animation can be seen." A bleeding Pirate spurts blood from
// one of its wounds (one wound per stack, up to 4) every few tenths of a second, faster and bigger with more stacks; the droplets
// arc out, fall and lie flat on the floor a moment before they fade. One instanced mesh for every droplet.
// Numbers: CONFIG.bleed.squirt (all [CLAUDE] placeholders until Laurent judges the look).
//
//   BleedFx.init(scene)
//   BleedFx.pirate(p, dt, stacks)   pirates.js bleedStep, every frame for every living Pirate
//   BleedFx.update(dt)              every frame
//   BleedFx.clear()                 a new run / map
//   BleedFx.stats()                 { drops, spurts } for checks
var BleedFx = (function () {
  var scene = null, mesh = null, drops = [], spurts = 0, m4 = null, q = null, sc = null, pos = null;
  function S() { return CONFIG.bleed.squirt; }

  function init(s) {
    scene = s; var Q = S();
    m4 = new THREE.Matrix4(); q = new THREE.Quaternion(); sc = new THREE.Vector3(); pos = new THREE.Vector3();
    var mat = new THREE.MeshStandardMaterial({ color: Q.colour, emissive: Q.glow, roughness: 0.25, metalness: 0 });
    mesh = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 0), mat, Q.cap);
    mesh.count = 0; mesh.frustumCulled = false; mesh.name = 'bleedFx';
    scene.add(mesh); // kept in the scene from the start (count 0) so its shader is built at the run start, not on the first spurt
  }

  function pirate(p, dt, stacks) {
    var Q = S(); if (!mesh || !Q.on) return;
    if (!stacks || p.mode === 'dead' || !p.model || !p.model.visible) { p.squirtT = 0.15; return; }
    p.squirtT = (p.squirtT == null ? 0.15 : p.squirtT) - dt;
    if (p.squirtT > 0) return;
    p.squirtT = Math.max(Q.pulseMin, Q.pulse - Q.pulseStep * (stacks - 1)) * (0.8 + Math.random() * 0.4);
    var W = p.bleedWounds = p.bleedWounds || [];
    while (W.length < Math.min(stacks, 4)) W.push({ a: Math.random() * Math.PI * 2, h: (Math.random() - 0.5) * 0.4 });
    spurt(p, W[Math.floor(Math.random() * W.length)], Math.min(Q.dropsMax, Q.drops + Q.dropsPerStack * (stacks - 1)));
  }

  function spurt(p, w, n) {
    var Q = S(), a = (p.yaw || 0) + w.a, ox = Math.sin(a), oz = Math.cos(a), floor = p.y || 0;
    var y = floor + Q.chest * (1 - 0.4 * (p.crouchAmt || 0)) + w.h, r = (p.radius || 0.35) * 0.6;
    spurts++;
    for (var i = 0; i < n && drops.length < Q.cap; i++) {
      var sp = Q.speed * (0.55 + Math.random() * 0.6), s = Q.spread;
      drops.push({ x: p.x + ox * r, y: y, z: p.z + oz * r, floor: floor + 0.004,
        vx: (ox + (Math.random() - 0.5) * s) * sp, vy: (0.35 + Math.random() * s) * sp, vz: (oz + (Math.random() - 0.5) * s) * sp,
        size: Q.size * (0.6 + Math.random() * 0.8), life: Q.life * (0.7 + Math.random() * 0.6), flat: false });
    }
  }

  function update(dt) {
    if (!mesh) return;
    var Q = S(), g = Q.gravity, k = 0;
    for (var i = drops.length - 1; i >= 0; i--) {
      var d = drops[i]; d.life -= dt;
      if (d.life <= 0) { drops[i] = drops[drops.length - 1]; drops.pop(); continue; }
      if (!d.flat) {
        d.vy -= g * dt; d.x += d.vx * dt; d.y += d.vy * dt; d.z += d.vz * dt;
        if (d.y <= d.floor) { d.y = d.floor; d.flat = true; d.life = Math.min(d.life + 0.6, Q.life); } // a drop on the deck lies a moment longer
      }
    }
    for (var j = 0; j < drops.length; j++) {
      var e = drops[j], fade = Math.min(1, e.life / 0.3), s0 = e.size * fade;
      pos.set(e.x, e.y, e.z);
      if (e.flat) sc.set(s0 * 1.8, s0 * 0.18, s0 * 1.8); else sc.set(s0, s0 * 1.5, s0); // falling: a little long; landed: a flat dot
      m4.compose(pos, q, sc); mesh.setMatrixAt(k++, m4);
    }
    mesh.count = k; mesh.instanceMatrix.needsUpdate = true;
  }

  function clear() { drops = []; spurts = 0; if (mesh) mesh.count = 0; }
  function stats() { return { drops: drops.length, spurts: spurts }; }
  return { init: init, pirate: pirate, update: update, clear: clear, stats: stats };
})();
