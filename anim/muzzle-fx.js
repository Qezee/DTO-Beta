// Muzzle flashes, one kind per weapon (Round 48, 2026-11-11). Numbers and colours: CONFIG.weaponModels.muzzle.
// Built into each model view's muzzle pivot, so they sit on the weapon layer and move with recoil.
//   MuzzleFX.build(view, id, muzzle)   once, from Weapons.buildModelView (before the layer pass)
//   MuzzleFX.fire(view, power)         a shot (power 1; the Coil's charged shot passes its 'charged' size)
//   MuzzleFX.update(view, dt, held)    every frame; held = the Torch / Furnace is firing this frame.
//                                      Returns { colour, intensity } for the eye light, or null when dark.
var MuzzleFX = (function () {
  var tex = null, frozen = null; // frozen: debug, hold a shot's flash at this share of its life (1 = the shot frame)

  // ---- Flash textures, drawn once (white; materials tint them) ----
  function canvas(draw) {
    var n = CONFIG.weaponModels.muzzle.texSize, cv = document.createElement('canvas'); cv.width = cv.height = n;
    var c = cv.getContext('2d'); draw(c, n);
    var t = new THREE.CanvasTexture(cv), px = CONFIG.weaponModels.muzzle.pixel;
    t.magFilter = px ? THREE.NearestFilter : THREE.LinearFilter; t.minFilter = px ? THREE.NearestFilter : THREE.LinearFilter; t.generateMipmaps = false;
    return t;
  }
  function radial(c, n, x, y, r, stops) {
    var g = c.createRadialGradient(x, y, 0, x, y, r);
    stops.forEach(function (s) { g.addColorStop(s[0], 'rgba(255,255,255,' + s[1] + ')'); });
    c.fillStyle = g; c.fillRect(0, 0, n, n);
  }
  function textures() {
    if (tex) return tex;
    tex = {
      glow: canvas(function (c, n) { radial(c, n, n / 2, n / 2, n / 2, [[0, 1], [0.35, 0.6], [1, 0]]); }),
      spike: canvas(function (c, n) { // a hot centre with six uneven spikes
        radial(c, n, n / 2, n / 2, n * 0.28, [[0, 1], [0.5, 0.7], [1, 0]]);
        c.globalCompositeOperation = 'lighter'; c.translate(n / 2, n / 2);
        for (var i = 0; i < 6; i++) {
          var a = i / 6 * Math.PI * 2 + 0.3, len = n * (i % 2 ? 0.34 : 0.48), w = n * 0.07;
          c.save(); c.rotate(a);
          var g = c.createLinearGradient(0, 0, len, 0); g.addColorStop(0, 'rgba(255,255,255,0.95)'); g.addColorStop(1, 'rgba(255,255,255,0)');
          c.fillStyle = g; c.beginPath(); c.moveTo(0, -w); c.lineTo(len, 0); c.lineTo(0, w); c.closePath(); c.fill(); c.restore();
        }
      }),
      side: canvas(function (c, n) { // a flame seen from the side: wide and hot at the base (left), a ragged tip (right)
        for (var x = 0; x < n; x++) {
          var u = x / (n - 1), half = n * 0.5 * (1 - u) * (0.75 + 0.25 * Math.sin(u * 19)), a = Math.pow(1 - u, 0.8);
          var g = c.createLinearGradient(0, n / 2 - half, 0, n / 2 + half);
          g.addColorStop(0, 'rgba(255,255,255,0)'); g.addColorStop(0.5, 'rgba(255,255,255,' + a + ')'); g.addColorStop(1, 'rgba(255,255,255,0)');
          c.fillStyle = g; c.fillRect(x, n / 2 - half, 1, half * 2);
        }
      }),
      ring: canvas(function (c, n) { radial(c, n, n / 2, n / 2, n / 2, [[0, 0], [0.55, 0], [0.75, 1], [0.9, 0.3], [1, 0]]); })
    };
    return tex;
  }
  function mat(map, colour) {
    return new THREE.MeshBasicMaterial({ map: map, color: colour, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide });
  }
  // A quad facing back toward the eye (+z), centred at the muzzle
  function front(map, colour, size) { var m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), mat(map, colour)); m.scale.setScalar(size); return m; }
  // Two crossed quads running forward (-z) from the muzzle: the flame seen from the side and from above
  function sides(map, colour, w, len) {
    var g = new THREE.Group();
    [0, Math.PI / 2].forEach(function (roll) {
      var geo = new THREE.PlaneGeometry(1, 1); geo.translate(0.5, 0, 0); geo.rotateY(Math.PI / 2); // base at the muzzle, tip at -z
      var m = new THREE.Mesh(geo, mat(map, colour)); m.rotation.z = roll; g.add(m);
    });
    g.scale.set(w, w, len); g.userData.base = [w, len];
    return g;
  }
  function sparks(colour) { // forked lightning: line segments rebuilt every frame while it shows
    var geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(new Array(3 * 2 * 18 * 3).fill(0), 3));
    var l = new THREE.LineSegments(geo, new THREE.LineBasicMaterial({ color: colour, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false }));
    l.frustumCulled = false; return l;
  }
  function bolt(l, len, spread) {
    var a = l.geometry.attributes.position, k = 0;
    for (var b = 0; b < 3; b++) {
      var x = 0, y = 0, z = 0, ang = Math.random() * Math.PI * 2, out = spread * (0.5 + Math.random());
      for (var s = 0; s < 6; s++) {
        var t = (s + 1) / 6, nx = Math.cos(ang) * out * t + (Math.random() - 0.5) * spread * 0.6, ny = Math.sin(ang) * out * t + (Math.random() - 0.5) * spread * 0.6, nz = -len * t * (0.6 + Math.random() * 0.5);
        a.setXYZ(k++, x, y, z); a.setXYZ(k++, nx, ny, nz); x = nx; y = ny; z = nz;
      }
    }
    for (; k < a.count; k++) a.setXYZ(k, 0, 0, 0);
    a.needsUpdate = true;
  }

  function build(view, id, muzzle) {
    var MZ = CONFIG.weaponModels.muzzle, D0 = MZ.guns[id]; if (!D0 || !muzzle) return null;
    var D = Object.assign({}, D0, { size: D0.size * (MZ.scale || 1), len: D0.len * (MZ.scale || 1) }); // one overall size for every flash
    var T = textures(), g = new THREE.Group(), fx = { id: id, D: D, g: g, t: 0, life: D.life || 0.05, power: 1, parts: {} }, P = fx.parts;
    g.position.z = -0.005; muzzle.add(g); g.visible = false;
    if (D.kind === 'star' || D.kind === 'flare') {
      P.burst = front(T.spike, D.colour, D.size); P.core = front(T.glow, D.core, D.size * 0.45); P.sides = sides(T.side, D.colour, D.size * 0.7, D.len);
      [P.burst, P.core, P.sides].forEach(function (o) { g.add(o); });
      if (D.kind === 'flare') { P.halo = front(T.glow, D.colour, D.size * 2.2); g.add(P.halo); }
    } else if (D.kind === 'suppressed') {
      P.core = front(T.glow, D.core, D.size); g.add(P.core);
    } else if (D.kind === 'jet') {
      var cone = new THREE.ConeGeometry(1, 1, 8, 1, true); cone.translate(0, -0.5, 0); cone.rotateX(Math.PI / 2); // tip forward
      P.jet = new THREE.Mesh(cone, mat(null, D.colour)); P.jet.material.side = THREE.DoubleSide; P.jet.scale.set(D.size, D.size, D.len);
      cone = cone.clone(); P.jetCore = new THREE.Mesh(cone, mat(null, D.core)); P.jetCore.scale.set(D.size * 0.45, D.size * 0.45, D.len * 0.55);
      P.core = front(T.glow, D.core, D.size * 1.6);
      [P.jet, P.jetCore, P.core].forEach(function (o) { g.add(o); });
    } else if (D.kind === 'fireball') {
      P.balls = [];
      for (var i = 0; i < 5; i++) { var b = front(T.glow, i % 2 ? D.colour : D.core, D.size); P.balls.push(b); g.add(b); }
      P.sides = sides(T.side, D.colour, D.size * 0.9, D.len); g.add(P.sides);
    } else if (D.kind === 'arc' || D.kind === 'plasma' || D.kind === 'coil') {
      P.core = front(T.glow, D.core, D.size); g.add(P.core);
      P.glow = front(T.glow, D.colour, D.size * 1.8); g.add(P.glow);
      if (D.kind !== 'arc') { P.ring = front(T.ring, D.colour, D.size); g.add(P.ring); P.sides = sides(T.side, D.colour, D.size * 0.5, D.len); g.add(P.sides); }
      if (D.kind !== 'plasma') { P.sparks = sparks(D.core); g.add(P.sparks); }
    }
    view.userData.fx = fx;
    return fx;
  }

  // 2026-11-21 (Plasma Charge kinds): tint { flash, core, light } recolours the flash for this shot; none = the gun's own colours
  function setTint(fx, tint) {
    var key = tint ? tint.flash + ':' + tint.core : ''; if (fx.tintKey === key) return;
    fx.tintKey = key; var D = fx.D, P = fx.parts, col = tint ? tint.flash : D.colour, core = tint ? tint.core : D.core;
    function paint(o, hex) { if (!o) return; (o.isGroup ? o.children : [o]).forEach(function (c) { c.material.color.setHex(hex); }); }
    paint(P.glow, col); paint(P.ring, col); paint(P.sides, col); paint(P.core, core); paint(P.sparks, core);
    fx.light = tint ? tint.light : null;
  }
  function fire(view, power, small, tint) { // small: { size, light } shares of the flash (a Suppressor, CONFIG.attachments.smallFlash)
    var fx = view.userData.fx; if (!fx) return;
    if (fx.D.kind === 'arc' || fx.D.kind === 'plasma' || fx.D.kind === 'coil') setTint(fx, tint);
    fx.t = fx.life * (power > 1 ? 1.5 : 1); fx.power = power || 1; fx.roll = Math.random() * Math.PI * 2; fx.jit = 0.8 + Math.random() * 0.4;
    fx.sk = small ? small.size : 1; fx.lk = small ? small.light : 1;
  }
  function op(o, a) { if (!o) return; if (o.isGroup) o.children.forEach(function (c) { c.material.opacity = a; }); else o.material.opacity = a; }

  function update(view, dt, held) {
    var fx = view.userData.fx; if (!fx) return null;
    var D = fx.D, P = fx.parts, g = fx.g;
    if (D.kind === 'jet' || D.kind === 'fireball') { // sustained: shows while the trigger keeps the flame going
      g.visible = !!held; if (!held) return null;
      var f = 0.8 + Math.random() * 0.4;
      if (D.kind === 'jet') {
        P.jet.scale.set(D.size * f, D.size * f, D.len * (0.85 + Math.random() * 0.3)); P.jetCore.scale.z = D.len * 0.55 * f;
        op(P.jet, 0.55); op(P.jetCore, 0.9); op(P.core, 0.5 + Math.random() * 0.3); P.core.rotation.z = Math.random() * 6.3;
      } else {
        P.balls.forEach(function (b, i) {
          var u = (i + Math.random()) / P.balls.length;
          b.position.set((Math.random() - 0.5) * D.size * 0.5, (Math.random() - 0.3) * D.size * 0.5, -u * D.len);
          b.scale.setScalar(D.size * (0.6 + u * 0.9) * (0.8 + Math.random() * 0.4)); b.rotation.z = Math.random() * 6.3; op(b, 0.75 * (1 - u * 0.5));
        });
        P.sides.scale.z = D.len * (0.8 + Math.random() * 0.5); op(P.sides, 0.6); P.sides.rotation.z = Math.random() * 0.6;
      }
      return { colour: D.light[0], intensity: D.light[1] * (0.85 + Math.random() * 0.3) };
    }
    if (frozen !== null) { fx.t = fx.life * frozen; if (!fx.roll) fx.roll = 0.4; if (!fx.jit) fx.jit = 1; }
    else { if (fx.t <= 0) { g.visible = false; return null; } fx.t -= dt; }
    var k = Math.max(0, fx.t / fx.life), s = fx.jit * (fx.power > 1 ? D.charged || 1 : 1) * (fx.sk || 1); // k: 1 at the shot, 0 when gone
    g.visible = fx.t > 0;
    if (P.burst) { P.burst.scale.setScalar(D.size * s * (0.8 + 0.4 * k)); P.burst.rotation.z = fx.roll; op(P.burst, k); }
    if (P.core && D.kind !== 'jet') { P.core.scale.setScalar(D.size * (D.kind === 'suppressed' ? 1 : 0.45) * s); op(P.core, (D.kind === 'suppressed' ? 0.55 : 1) * k); }
    if (P.sides) { P.sides.scale.set(P.sides.userData.base[0] * s, P.sides.userData.base[0] * s, P.sides.userData.base[1] * s * (0.7 + 0.5 * k)); P.sides.rotation.z = fx.roll * 0.2; op(P.sides, 0.85 * k); }
    if (P.halo) { P.halo.scale.setScalar(D.size * 2.2 * (1.3 - 0.3 * k)); op(P.halo, 0.6 * k); }
    if (P.glow) { P.glow.scale.setScalar(D.size * 1.8 * s); op(P.glow, 0.5 * k); }
    if (P.ring) { var e = 1 - k; P.ring.scale.setScalar(D.size * s * (0.6 + e * 1.6)); P.ring.position.z = -D.len * e; op(P.ring, k); }
    if (P.sparks) {
      var on = D.kind === 'arc' || fx.power > 1;
      P.sparks.visible = on; if (on) { bolt(P.sparks, D.len * s, D.size * 0.6 * s); P.sparks.material.opacity = Math.min(1, k * 1.5); }
    }
    return { colour: fx.light || D.light[0], intensity: D.light[1] * k * (fx.power > 1 ? 1.5 : 1) * (fx.lk || 1) };
  }

  return { build: build, fire: fire, update: update, freeze: function (k) { frozen = k === undefined ? null : k; } };
})();
