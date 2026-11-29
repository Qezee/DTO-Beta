// Napalm spray (2026-11-28, Laurent: "we should see the fire coming out of its muzzle when the trigger is pulled, like a
// spray of napalm"). The Furnace's flame, drawn as world-space blobs of burning fuel instead of the see-through cone:
// they leave the nozzle hot and small, swell and redden as they fly, sag under gravity, splash and cling where they meet
// a wall or the floor, and leave dark smoke. Embers fly further and fall. Letting go of the trigger leaves the nozzle
// dribbling burning drops for a moment, and a long burst leaves it smoking (heat). Numbers: CONFIG.napalm.
// The damage is still the cone in weapons.js (CombatRules.coneTargets); this file only draws.
//
//   NapalmFX.init(scene)                                   once (Weapons.init)
//   NapalmFX.update(dt, o)                                 every frame, firing or not (blobs in flight keep flying)
//      o: { firing, muzzle: Vector3 (world), aim: Vector3 (where the stream aims, world), wallD: m along the stream to
//           the first wall (Infinity = none), floorY: the floor under you (m), heat: 0..1 }
//      returns { pos: Vector3 (world), intensity } for the flame light, or null when nothing burns
//   NapalmFX.puff(pos, n, size)                            a puff of vapour or smoke at pos (the tank coming off)
//   NapalmFX.count()                                       live blobs and smoke (debug)
var NapalmFX = (function () {
  var fire = null, smoke = null, emitAcc = 0, dripT = 0, smokeT = 0, wasFiring = false, lastMuzzle = null, lastDir = null;
  var V3 = THREE.Vector3, tmp = new V3(), tmp2 = new V3(), side = new V3(), up = new V3();

  function N() { return CONFIG.napalm; }

  // ---- Textures: small pixel blobs (crisp, like the ship textures) ----
  function tex(draw) {
    var n = N().texSize, cv = document.createElement('canvas'); cv.width = cv.height = n;
    var c = cv.getContext('2d'); draw(c, n);
    var t = new THREE.CanvasTexture(cv); t.magFilter = THREE.NearestFilter; t.minFilter = THREE.NearestFilter; t.generateMipmaps = false;
    return t;
  }
  function blob(c, n, x, y, r, a) {
    var g = c.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, 'rgba(255,255,255,' + a + ')'); g.addColorStop(0.55, 'rgba(255,255,255,' + a * 0.55 + ')'); g.addColorStop(1, 'rgba(255,255,255,0)');
    c.fillStyle = g; c.beginPath(); c.arc(x, y, r, 0, Math.PI * 2); c.fill();
  }
  function fireTex() { // a lumpy fireball: a hot middle and a few uneven lobes
    return tex(function (c, n) {
      c.globalCompositeOperation = 'lighter';
      blob(c, n, n / 2, n / 2, n * 0.34, 0.9);
      var lobes = [[0.32, 0.36, 0.2], [0.68, 0.4, 0.18], [0.45, 0.68, 0.22], [0.66, 0.66, 0.16], [0.5, 0.26, 0.15]];
      lobes.forEach(function (l) { blob(c, n, l[0] * n, l[1] * n, l[2] * n, 0.55); });
    });
  }
  function smokeTex() {
    return tex(function (c, n) {
      blob(c, n, n / 2, n / 2, n * 0.45, 0.8);
      blob(c, n, n * 0.36, n * 0.42, n * 0.24, 0.5); blob(c, n, n * 0.64, n * 0.58, n * 0.22, 0.5);
    });
  }

  // ---- A pool of point sprites (per-point size and colour) ----
  var VS = 'attribute float size; attribute vec4 col; uniform float scale; varying vec4 vC;\n' +
    'void main() { vC = col; vec4 mv = modelViewMatrix * vec4(position, 1.0); gl_PointSize = size * scale / max(0.05, -mv.z); gl_Position = projectionMatrix * mv; }';
  var FS = 'uniform sampler2D map; varying vec4 vC;\n' +
    'void main() { vec4 t = texture2D(map, gl_PointCoord); float a = vC.a * t.a; if (a < 0.01) discard; gl_FragColor = vec4(vC.rgb * t.rgb * a, a); }';
  var FS_SMOKE = 'uniform sampler2D map; varying vec4 vC;\n' +
    'void main() { vec4 t = texture2D(map, gl_PointCoord); float a = vC.a * t.a; if (a < 0.01) discard; gl_FragColor = vec4(vC.rgb, a); }';
  function pool(n, map, additive) {
    var g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3), 3));
    g.setAttribute('size', new THREE.BufferAttribute(new Float32Array(n), 1));
    g.setAttribute('col', new THREE.BufferAttribute(new Float32Array(n * 4), 4));
    var m = new THREE.ShaderMaterial({ vertexShader: VS, fragmentShader: additive ? FS : FS_SMOKE, uniforms: { map: { value: map }, scale: { value: 500 } },
      transparent: true, depthWrite: false, blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending });
    if (additive) { m.blending = THREE.CustomBlending; m.blendSrc = THREE.OneFactor; m.blendDst = THREE.OneFactor; } // premultiplied, adds light
    var pts = new THREE.Points(g, m); pts.frustumCulled = false; pts.renderOrder = additive ? 6 : 5;
    var size = new THREE.Vector2();
    pts.onBeforeRender = function (r, s, cam) { r.getDrawingBufferSize(size); m.uniforms.scale.value = size.y / (2 * Math.tan((cam.fov || 75) * Math.PI / 360)); };
    var P = { pts: pts, n: n, live: 0, p: [] };
    for (var i = 0; i < n; i++) P.p.push({ on: false, x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, age: 0, life: 1, s0: 0, s1: 0, kind: 0, dist: 0, maxD: Infinity, stuck: false });
    return P;
  }
  function take(P) { for (var i = 0; i < P.n; i++) { var q = P.p[(P.next = ((P.next || 0) + 1) % P.n)]; if (!q.on) return q; } return null; }

  function init(scene) {
    if (fire) return;
    fire = pool(N().maxBlobs, fireTex(), true); smoke = pool(N().maxSmoke, smokeTex(), false);
    scene.add(smoke.pts); scene.add(fire.pts);
  }

  // kind: 0 blob, 1 ember, 2 drip
  function spawn(kind, at, dir, speed, spread, o) {
    var C = N(), q = take(fire); if (!q) return;
    // a random direction inside the spread cone round dir (denser in the middle)
    side.set(-dir.z, 0, dir.x); if (side.lengthSq() < 1e-6) side.set(1, 0, 0); side.normalize(); up.crossVectors(side, dir).normalize();
    var a = Math.random() * Math.PI * 2, r = Math.tan(spread) * Math.pow(Math.random(), 1.6);
    tmp.copy(dir).addScaledVector(side, Math.cos(a) * r).addScaledVector(up, Math.sin(a) * r).normalize();
    var B = kind === 1 ? C.ember : kind === 2 ? C.drip : C.blob, sp = speed * (B.speed[0] + Math.random() * (B.speed[1] - B.speed[0]));
    var back = Math.random() * C.nozzleJitter; // spread the frame's blobs along their first stretch, so a stream has no gaps
    q.on = true; q.kind = kind; q.stuck = false; q.age = 0; q.dist = 0;
    q.x = at.x + tmp.x * sp * back; q.y = at.y + tmp.y * sp * back; q.z = at.z + tmp.z * sp * back;
    q.vx = tmp.x * sp; q.vy = tmp.y * sp; q.vz = tmp.z * sp;
    q.life = B.life[0] + Math.random() * (B.life[1] - B.life[0]);
    q.s0 = B.size[0] * (0.8 + Math.random() * 0.4); q.s1 = B.size[1] * (0.7 + Math.random() * 0.6);
    q.maxD = kind === 0 && o && o.wallD < Infinity ? o.wallD - 0.15 - Math.random() * 0.3 : Infinity;
    fire.live++;
  }
  function smokeAt(x, y, z, size, life, rise, dark) {
    var C = N().smoke, q = take(smoke); if (!q) return;
    q.on = true; q.kind = dark ? 1 : 0; q.age = 0; q.x = x; q.y = y; q.z = z;
    q.vx = (Math.random() - 0.5) * C.drift; q.vz = (Math.random() - 0.5) * C.drift; q.vy = rise * (0.7 + Math.random() * 0.6);
    q.life = life * (0.8 + Math.random() * 0.4); q.s0 = size * 0.5; q.s1 = size * (1.4 + Math.random() * 0.6);
    smoke.live++;
  }

  // Colour of a burning blob at u (0 just out of the nozzle .. 1 gone): white-yellow, orange, deep red, out
  var RAMP = null;
  function ramp(u, out) {
    if (!RAMP) RAMP = N().colours.map(function (c) { return [c[0], ((c[1] >> 16) & 255) / 255, ((c[1] >> 8) & 255) / 255, (c[1] & 255) / 255, c[2]]; });
    for (var i = 1; i < RAMP.length; i++) if (u <= RAMP[i][0] || i === RAMP.length - 1) {
      var a = RAMP[i - 1], b = RAMP[i], k = Math.max(0, Math.min(1, (u - a[0]) / ((b[0] - a[0]) || 1)));
      for (var j = 1; j < 5; j++) out[j - 1] = a[j] + (b[j] - a[j]) * k;
      return out;
    }
    return out;
  }

  var col4 = [0, 0, 0, 0];
  function update(dt, o) {
    if (!fire || dt <= 0) return null;
    var C = N(); dt = Math.min(dt, 0.05);
    var firing = !!(o && o.firing && o.muzzle && o.aim);
    if (firing) {
      var dir = tmp2.copy(o.aim).sub(o.muzzle).normalize();
      lastMuzzle = (lastMuzzle || new V3()).copy(o.muzzle); lastDir = (lastDir || new V3()).copy(dir);
      var start = !wasFiring; // the first puff of a burst comes out harder and wider
      emitAcc += dt * C.rate * (start ? 2 : 1);
      var spread = C.spread * Math.PI / 180 * (start ? 1.6 : 1);
      while (emitAcc >= 1) { emitAcc -= 1; spawn(0, o.muzzle, dir, C.speed, spread, o); if (Math.random() < C.emberShare) spawn(1, o.muzzle, dir, C.speed, spread * 1.5, o); }
      dripT = C.drip.after; smokeT = (o.heat || 0) * C.smoke.afterHeat;
    } else if (lastMuzzle && o && o.muzzle) {
      lastMuzzle.copy(o.muzzle);
      if (o.aim) lastDir.copy(o.aim).sub(o.muzzle).normalize();
      if (dripT > 0) { // the nozzle dribbles burning fuel for a moment after the trigger lets go
        dripT -= dt;
        if (Math.random() < C.drip.rate * dt) spawn(2, o.muzzle, lastDir, 1, 0.5, null);
      }
      if (smokeT > 0) { // and smokes after a long burst
        smokeT -= dt;
        if (Math.random() < C.smoke.nozzleRate * dt) smokeAt(o.muzzle.x, o.muzzle.y + 0.02, o.muzzle.z, C.smoke.nozzleSize, C.smoke.nozzleLife, C.smoke.nozzleRise, false);
      }
    }
    wasFiring = firing;

    // ---- Simulate and write the fire pool ----
    var fy = o && o.floorY != null ? o.floorY : -1e9, Pp = fire.p, pos = fire.pts.geometry.attributes.position.array,
      sz = fire.pts.geometry.attributes.size.array, cl = fire.pts.geometry.attributes.col.array, live = 0, lx = 0, ly = 0, lz = 0, lw = 0;
    for (var i = 0; i < fire.n; i++) {
      var q = Pp[i];
      if (q.on) {
        q.age += dt;
        if (q.age >= q.life) { // burnt out: some leave a puff of dark smoke
          q.on = false; fire.live--;
          if (q.kind === 0 && Math.random() < C.smoke.fromBlob) smokeAt(q.x, q.y, q.z, q.s1 * C.smoke.blobSize, C.smoke.life, C.smoke.rise, true);
        } else {
          var B = q.kind === 1 ? C.ember : q.kind === 2 ? C.drip : C.blob;
          if (!q.stuck) {
            var drag = Math.exp(-B.drag * dt);
            q.vx *= drag; q.vz *= drag; q.vy = q.vy * drag - B.gravity * dt;
            if (B.churn) { var ch = B.churn * dt * Math.min(1, q.age * 4); q.vx += (Math.random() - 0.5) * 2 * ch; q.vy += (Math.random() - 0.35) * 2 * ch; q.vz += (Math.random() - 0.5) * 2 * ch; } // rolls and rises a little as it burns
            var mx = q.vx * dt, my = q.vy * dt, mz = q.vz * dt;
            q.x += mx; q.y += my; q.z += mz; q.dist += Math.sqrt(mx * mx + my * my + mz * mz);
            if (q.dist >= q.maxD || q.y <= fy + 0.04) { // splash: it clings where it lands and burns a little longer
              if (q.y <= fy + 0.04) q.y = fy + 0.04;
              q.stuck = true; q.vx = q.vz = 0; q.vy = 0;
              q.life = Math.max(q.life, q.age + C.splash.cling * (0.6 + Math.random() * 0.8)); q.s1 *= C.splash.grow;
              if (Math.random() < C.splash.smoke) smokeAt(q.x, q.y + 0.1, q.z, q.s1 * 0.8, C.smoke.life, C.smoke.rise, true);
            }
          } else if (q.y > fy + 0.05) q.y -= C.splash.sag * dt; // on a wall: slides down slowly
          var u = q.age / q.life;
          ramp(q.kind === 1 ? Math.min(0.45, u * 0.6) : u, col4);
          var flick = q.kind === 1 ? 0.6 + Math.random() * 0.4 : 0.85 + Math.random() * 0.3;
          pos[live * 3] = q.x; pos[live * 3 + 1] = q.y; pos[live * 3 + 2] = q.z;
          var gk = Math.pow(u, B.grow || 0.5); if (B.swell) gk = Math.max(gk, Math.min(1, q.dist / B.swell[0]) * B.swell[1]);
          sz[live] = q.s0 + (q.s1 - q.s0) * gk;
          cl[live * 4] = col4[0] * flick; cl[live * 4 + 1] = col4[1] * flick; cl[live * 4 + 2] = col4[2] * flick;
          cl[live * 4 + 3] = col4[3] * (q.kind === 1 ? 1 : C.blob.alpha) * (u > 0.85 ? (1 - u) / 0.15 : 1);
          live++;
          if (q.kind === 0) { var wgt = 1 - u; lx += q.x * wgt; ly += q.y * wgt; lz += q.z * wgt; lw += wgt; }
        }
      }
    }
    fire.pts.geometry.setDrawRange(0, live);
    ['position', 'size', 'col'].forEach(function (k) { fire.pts.geometry.attributes[k].needsUpdate = true; });
    fire.pts.visible = live > 0;

    // ---- Smoke ----
    var S = C.smoke, sp = smoke.p, spos = smoke.pts.geometry.attributes.position.array, ssz = smoke.pts.geometry.attributes.size.array,
      scl = smoke.pts.geometry.attributes.col.array, sl = 0;
    for (i = 0; i < smoke.n; i++) {
      var m = sp[i]; if (!m.on) continue;
      m.age += dt; if (m.age >= m.life) { m.on = false; smoke.live--; continue; }
      var dr = Math.exp(-S.drag * dt); m.vx *= dr; m.vz *= dr; m.vy *= Math.exp(-S.drag * 0.3 * dt);
      m.x += m.vx * dt; m.y += m.vy * dt; m.z += m.vz * dt;
      var su = m.age / m.life, sc = m.kind ? S.dark : S.grey;
      spos[sl * 3] = m.x; spos[sl * 3 + 1] = m.y; spos[sl * 3 + 2] = m.z; ssz[sl] = m.s0 + (m.s1 - m.s0) * Math.sqrt(su);
      scl[sl * 4] = ((sc >> 16) & 255) / 255; scl[sl * 4 + 1] = ((sc >> 8) & 255) / 255; scl[sl * 4 + 2] = (sc & 255) / 255;
      scl[sl * 4 + 3] = S.alpha * Math.min(1, su * 6) * (1 - su);
      sl++;
    }
    smoke.pts.geometry.setDrawRange(0, sl);
    ['position', 'size', 'col'].forEach(function (k) { smoke.pts.geometry.attributes[k].needsUpdate = true; });
    smoke.pts.visible = sl > 0;

    if (lw <= 0) return null;
    return { pos: new V3(lx / lw, ly / lw, lz / lw), intensity: Math.min(1, lw / C.lightFull) };
  }

  function puff(pos, n, size) {
    var S = N().smoke;
    for (var i = 0; i < (n || 4); i++) smokeAt(pos.x + (Math.random() - 0.5) * 0.06, pos.y, pos.z + (Math.random() - 0.5) * 0.06, size || S.nozzleSize, S.nozzleLife, S.nozzleRise, false);
  }

  return { init: init, update: update, puff: puff, count: function () { return { fire: fire ? fire.live : 0, smoke: smoke ? smoke.live : 0 }; } };
})();
