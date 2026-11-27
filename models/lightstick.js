// Light stick (2026-11-22, Laurent: GTFO-style, dropped with the left hand, lit all raid). Numbers and colours: CONFIG.lightsticks.
// LightStick.build(colour) -> THREE.Group: a flat rectangular stick lying on the floor, bottom at y 0, long side along x, a small clip
//   ring on one end (+x). colour = a key of CONFIG.lightsticks.colours (green, red, amber). About 110 triangles.
//   userData: glow (the shell's material), core (the bright middle's material), light (THREE.Color for a real light), colour, length.
// LightStick.setGlow(g, k): k 0..1 scales the glow (1 = full, the dimFloor share for the oldest sticks past the cap).
// Unlit materials (MeshBasic) so the stick glows in the dark whatever lights are near; the dark caps and clip are Phong.
var LightStick = (function () {
  'use strict';
  var capMat = null, clipMat = null;
  function cfg() { return CONFIG.lightsticks; }
  function caps() { return capMat || (capMat = new THREE.MeshPhongMaterial({ color: 0x1a1b1d, specular: 0x222222, shininess: 25 })); }
  function clip() { return clipMat || (clipMat = new THREE.MeshPhongMaterial({ color: 0x5c6066, specular: 0x777777, shininess: 60 })); }
  function box(w, h, d, m, x, y, z) { var b = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); b.position.set(x, y, z); return b; }

  // 2026-11-22: looks. build(colour, look): look 'stick' (the flat stick, default) or a key of LightStick.looks (A to E, models/lightstick-trackers.js);
  // CONFIG.lightsticks.look picks the one the game uses. kit = the helpers the tracker looks share.
  var looks = {}, bodyMat = null;
  function body() { return bodyMat || (bodyMat = new THREE.MeshPhongMaterial({ color: 0x2b2e33, specular: 0x333333, shininess: 30 })); }
  // slab: a box with its BOTTOM at y; cyl: a (low-segment) prism with its bottom at y, ry turns it (3 = triangle, 4 = diamond, 6 = hex)
  function slab(w, h, d, m, x, y, z) { return box(w, h, d, m, x, y + h / 2, z); }
  function cyl(rt, rb, h, seg, m, x, y, z, ry) { var c = new THREE.Mesh(new THREE.CylinderGeometry(rt, rb, h, seg), m); c.position.set(x, y + h / 2, z); c.rotation.y = ry || 0; return c; }
  function finish(g, shell, core, K, colour, L) { g.userData = { glow: shell, core: core, light: new THREE.Color(K.light), colour: colour, length: L, glowCol: new THREE.Color(K.glow), coreCol: new THREE.Color(K.core) }; return g; }
  function mats(K) { return { shell: new THREE.MeshBasicMaterial({ color: K.glow, transparent: true, opacity: 0.8 }), core: new THREE.MeshBasicMaterial({ color: K.core }) }; }
  var kit = { slab: slab, cyl: cyl, finish: finish, mats: mats, body: body, caps: caps, clip: clip };

  function build(colour, look) {
    var C = cfg(), K = C.colours[colour] || C.colours[C.defaultColour], S = C.size, L = S.length, W = S.width, H = S.height;
    look = look || C.look;
    if (look && look !== 'stick' && looks[look]) return looks[look](colour, K, kit);
    var g = new THREE.Group(), bodyL = L * 0.84, capL = L * 0.075;
    var shell = new THREE.MeshBasicMaterial({ color: K.glow, transparent: true, opacity: 0.8 });
    var core = new THREE.MeshBasicMaterial({ color: K.core });
    // the glowing body: an outer shell and a brighter core inside it (a longer, thinner box shows at the ends and sides)
    g.add(box(bodyL, H, W, shell, 0, H / 2, 0));
    g.add(box(bodyL * 1.002, H * 0.45, W * 0.55, core, 0, H / 2, 0));
    // dark end caps
    g.add(box(capL, H * 1.08, W * 1.08, caps(), -(bodyL / 2 + capL / 2), H * 0.54, 0));
    g.add(box(capL, H * 1.08, W * 1.08, caps(), (bodyL / 2 + capL / 2), H * 0.54, 0));
    // the clip: a square ring on the +x end, flat on the floor (four bars)
    var cx = L / 2 + W * 0.55, r = W * 0.62, t = H * 0.32;
    g.add(box(t, t, r * 2, clip(), cx - r + t / 2, t / 2, 0));
    g.add(box(t, t, r * 2, clip(), cx + r - t / 2, t / 2, 0));
    g.add(box(r * 2, t, t, clip(), cx, t / 2, -r + t / 2));
    g.add(box(r * 2, t, t, clip(), cx, t / 2, r - t / 2));
    g.userData = { glow: shell, core: core, light: new THREE.Color(K.light), colour: colour, length: L, glowCol: new THREE.Color(K.glow), coreCol: new THREE.Color(K.core) };
    return g;
  }
  // k 1 = full; lower k darkens the glow toward black and thins the shell, so a dim stick still reads as lit but weak
  function setGlow(g, k) {
    var u = g.userData; k = Math.max(0, Math.min(1, k));
    u.glow.color.copy(u.glowCol).multiplyScalar(k); u.core.color.copy(u.coreCol).multiplyScalar(0.35 + 0.65 * k);
  }
  // A placed stick for the raid: the whole model as ONE mesh (vertex colours, unlit), so 40 sticks cost 40 draws. { mesh, set(k) }:
  // set(k) 0..1 dims it (the material colour scales every vertex colour). Same shape as build(); about 96 triangles.
  var flatMats = {};
  function flat(colour, look) {
    var src = build(colour, look), pos = [], col = [], c = new THREE.Color();
    src.updateMatrixWorld(true);
    src.traverse(function (m) {
      if (!m.isMesh) return;
      var g = m.geometry.index ? m.geometry.toNonIndexed() : m.geometry.clone(); g.applyMatrix4 ? g.applyMatrix4(m.matrixWorld) : g.applyMatrix(m.matrixWorld);
      var p = g.attributes.position, mc = m.material.color || c.setHex(0x222222), k = m.material.isMeshPhongMaterial ? 1 : (m.material.transparent ? 0.9 : 1);
      for (var i = 0; i < p.count; i++) { pos.push(p.getX(i), p.getY(i), p.getZ(i)); col.push(mc.r * k, mc.g * k, mc.b * k); }
    });
    var geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    var mat = new THREE.MeshBasicMaterial({ vertexColors: true }), mesh = new THREE.Mesh(geo, mat);
    mesh.userData.length = src.userData.length; mesh.userData.light = src.userData.light.clone(); mesh.userData.colour = colour;
    return { mesh: mesh, set: function (k) { mat.color.setScalar(Math.max(0, Math.min(1, k))); } };
  }
  // The player's colour: the wardrobe pick in the save (save.wardrobe.stickColour), else CONFIG.lightsticks.defaultColour
  function colour() {
    var C = cfg(), sv = typeof Save !== 'undefined' && Save.current && Save.current(), w = sv && sv.wardrobe && sv.wardrobe.stickColour;
    return w && C.colours[w] ? w : C.defaultColour;
  }
  function setColour(k) { var sv = typeof Save !== 'undefined' && Save.current && Save.current(); if (!sv || !cfg().colours[k]) return false; (sv.wardrobe = sv.wardrobe || {}).stickColour = k; if (Save.write) Save.write(); return true; }
  return { build: build, flat: flat, looks: looks, kit: kit, setGlow: setGlow, colour: colour, setColour: setColour };
})();
