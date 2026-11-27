// Cutting a door lock with the Cutting Torch (2026-11-16, Laurent: "Cutting torch light and sound effects when cutting door").
// One flickering light at the cut, a hot glow on the door face, and sparks that spray back toward the cutter and fall.
// Used by the player's cut (game.js) and a Pirate's cut (pirates.js). Numbers: CONFIG.cutFx. Sound: Sfx.torchCut() (foley.js torchCut).
// CutFX.at(door, fromX, fromZ, progress 0..1) every frame of a cut; CutFX.update(dt) every frame.
var CutFX = (function () {
  'use strict';
  var scene = null, light = null, glow = null, sparks = [], sparkI = 0, onT = 0, sparkT = 0, cur = { x: 0, y: 0, z: 0, nx: 0, nz: 0, k: 0 };
  function C() { return CONFIG.cutFx; }

  function init(sc) {
    scene = sc; sparks = []; sparkI = 0; onT = 0;
    var K = C();
    light = new THREE.PointLight(K.light.colour, 0, K.light.distance, K.light.decay); scene.add(light); // always in the scene (no shader rebuilds), dark when idle
    glow = new THREE.Mesh(new THREE.CircleGeometry(1, 12), new THREE.MeshBasicMaterial({ color: K.glow.colour, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }));
    glow.visible = false; scene.add(glow);
    var geo = new THREE.BoxGeometry(K.sparks.size, K.sparks.size, K.sparks.size * K.sparks.stretch);
    for (var i = 0; i < K.sparks.pool; i++) {
      var m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color: K.sparks.hot, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }));
      m.visible = false; scene.add(m); sparks.push({ mesh: m, t: 0, life: 1, vx: 0, vy: 0, vz: 0 });
    }
  }

  // The cut point: on the cutter's face of the door, at lock height. door: a Doors entry ({ def: { x, z, axis } })
  function at(door, fromX, fromZ, progress) {
    if (!light) return;
    var d = door.def, K = C(), nx = 0, nz = 0;
    if (d.axis === 'x') nx = fromX >= d.x ? 1 : -1; else nz = fromZ >= d.z ? 1 : -1; // axis 'x': the passage runs along x
    cur.x = d.x + nx * K.faceOffset; cur.z = d.z + nz * K.faceOffset; cur.y = K.height; cur.nx = nx; cur.nz = nz; cur.k = progress || 0;
    onT = K.light.hold;
  }

  function spark() {
    var K = C().sparks, sp = sparks[sparkI++ % sparks.length], a = (Math.random() - 0.5) * K.spread, v = K.speed[0] + Math.random() * (K.speed[1] - K.speed[0]);
    // out of the door face (toward the cutter), fanned sideways and up
    var side = { x: -cur.nz, z: cur.nx }, out = Math.cos(a) * v, lat = Math.sin(a) * v;
    sp.vx = cur.nx * out + side.x * lat; sp.vz = cur.nz * out + side.z * lat; sp.vy = K.up[0] + Math.random() * (K.up[1] - K.up[0]);
    sp.mesh.position.set(cur.x + (Math.random() - 0.5) * 0.06, cur.y + (Math.random() - 0.5) * 0.06, cur.z + (Math.random() - 0.5) * 0.06);
    sp.life = sp.t = K.life[0] + Math.random() * (K.life[1] - K.life[0]);
    sp.mesh.material.color.setHex(K.hot); sp.mesh.material.opacity = 1; sp.mesh.visible = true;
  }

  function update(dt) {
    if (!light) return;
    var K = C();
    onT -= dt;
    if (onT > 0) {
      var L = K.light, f = L.min + Math.random() * (L.max - L.min);
      light.position.set(cur.x + cur.nx * L.out, cur.y, cur.z + cur.nz * L.out);
      light.color.setHex(Math.random() < L.blueShare ? L.colour : L.molten);
      light.intensity = f * (1 + L.grow * cur.k);
      var G = K.glow, r = G.size[0] + (G.size[1] - G.size[0]) * cur.k;
      glow.visible = true; glow.position.set(cur.x + cur.nx * 0.01, cur.y, cur.z + cur.nz * 0.01);
      glow.rotation.set(0, cur.nx ? Math.PI / 2 : 0, 0); glow.scale.set(r, r, r);
      glow.material.opacity = G.opacity * (0.7 + Math.random() * 0.3);
      sparkT -= dt;
      while (sparkT <= 0) { sparkT += K.sparks.every; for (var i = 0; i < K.sparks.burst; i++) spark(); }
    } else { light.intensity = 0; glow.visible = false; sparkT = 0; }
    var S = K.sparks;
    for (var j = 0; j < sparks.length; j++) {
      var sp = sparks[j]; if (sp.t <= 0) continue;
      sp.t -= dt; sp.vy -= S.gravity * dt;
      var m = sp.mesh; m.position.x += sp.vx * dt; m.position.y += sp.vy * dt; m.position.z += sp.vz * dt;
      if (m.position.y < 0.02) { m.position.y = 0.02; sp.vy = -sp.vy * S.bounce; sp.vx *= 0.5; sp.vz *= 0.5; }
      m.lookAt(m.position.x + sp.vx, m.position.y + sp.vy, m.position.z + sp.vz); // stretched along its flight
      var u = sp.t / sp.life; if (u < 0.5) m.material.color.setHex(S.cool); m.material.opacity = Math.min(1, u * 2);
      if (sp.t <= 0) m.visible = false;
    }
  }

  function reset() { onT = 0; if (light) light.intensity = 0; if (glow) glow.visible = false; sparks.forEach(function (sp) { sp.t = 0; sp.mesh.visible = false; }); }
  function info() { return { on: onT > 0, light: light ? +light.intensity.toFixed(2) : 0, sparks: sparks.filter(function (s) { return s.t > 0; }).length }; }
  return { init: init, at: at, update: update, reset: reset, info: info };
})();
