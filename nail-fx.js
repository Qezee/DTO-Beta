// Nails stuck where the Nail Gun's shots land (2026-11-29, Laurent: "they should also show physically in the game when shot,
// lasting maybe 20 to 30 seconds before fading away"). A thin steel nail pushed into the surface along the shot, its head and part
// of the shank showing; after CONFIG.nailGun.stuck.life s it fades out over fade s. Walls, props and floors only (not creatures).
// Few meshes: one shared geometry, one shared material while solid; a nail takes its own material only while it fades.
// Weapons calls NailFX.init(scene), stick(p, d, n), update(dt) and clear() (a new run).
var NailFX = (function () {
  var scene = null, geo = null, mat = null, nails = [], fwd = null, dirV = null;
  function S() { return (CONFIG.nailGun || {}).stuck || { life: 25, fade: 3, max: 160, len: 0.065, out: 0.022, r: 0.0016, head: 0.0042 }; }
  function build() {
    var s = S(), shank = new THREE.CylinderGeometry(s.r, s.r * 0.6, s.len, 5, 1), head = new THREE.CylinderGeometry(s.head, s.head, 0.0016, 8, 1);
    shank.translate(0, -s.len / 2, 0); // the head at the origin, the point down -y
    var g = mergeTwo(shank, head);
    g.rotateX(-Math.PI / 2); // the point toward +z: lookAt aims +z along the shot, into the surface
    geo = g;
    mat = new THREE.MeshStandardMaterial({ color: s.colour || 0xa8adb0, metalness: 0.7, roughness: 0.45 });
    fwd = new THREE.Vector3(); dirV = new THREE.Vector3();
  }
  function mergeTwo(a, b) { // a tiny merge (no BufferGeometryUtils on the page)
    a = a.toNonIndexed(); b = b.toNonIndexed();
    var pa = a.attributes.position.array, pb = b.attributes.position.array, na = a.attributes.normal.array, nb = b.attributes.normal.array;
    var p = new Float32Array(pa.length + pb.length), n = new Float32Array(na.length + nb.length);
    p.set(pa); p.set(pb, pa.length); n.set(na); n.set(nb, na.length);
    var g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.BufferAttribute(n, 3));
    return g;
  }
  function drop(nl) { scene.remove(nl.mesh); if (nl.mesh.material !== mat) nl.mesh.material.dispose(); }
  return {
    init: function (sc) { scene = sc; },
    // p: where the shot met the surface; d: the shot's direction (unit); n: the surface's normal, if known (the nail tilts a little toward it)
    stick: function (p, d, n) {
      if (!scene || !p || !d) return;
      if (!geo) build();
      var s = S();
      if (nails.length >= s.max) drop(nails.shift());
      dirV.set(d.x, d.y, d.z);
      if (n && s.normalPull) { dirV.addScaledVector(fwd.set(-n.x, -(n.y || 0), -n.z), s.normalPull); } // a nail into a wall at a slant leans toward square
      dirV.normalize();
      var m = new THREE.Mesh(geo, mat), out = s.out;
      // the head sits out of the surface by `out`, the rest is in it
      m.position.set(p.x - dirV.x * out, p.y - dirV.y * out, p.z - dirV.z * out);
      m.lookAt(m.position.x + dirV.x, m.position.y + dirV.y, m.position.z + dirV.z);
      m.rotateZ(Math.random() * Math.PI * 2);
      m.castShadow = false; m.receiveShadow = false; m.matrixAutoUpdate = false; m.updateMatrix();
      scene.add(m);
      nails.push({ mesh: m, t: 0 });
    },
    update: function (dt) {
      if (!nails.length) return;
      var s = S(), life = s.life, fade = s.fade;
      for (var i = nails.length - 1; i >= 0; i--) {
        var nl = nails[i]; nl.t += dt;
        if (nl.t >= life + fade) { drop(nl); nails.splice(i, 1); continue; }
        if (nl.t > life) {
          if (nl.mesh.material === mat) { nl.mesh.material = mat.clone(); nl.mesh.material.transparent = true; nl.mesh.material.depthWrite = false; }
          nl.mesh.material.opacity = Math.max(0, 1 - (nl.t - life) / fade);
        }
      }
    },
    clear: function () { nails.forEach(drop); nails = []; },
    count: function () { return nails.length; }, // debug and checks
    list: function () { return nails.map(function (nl) { var p = nl.mesh.position; return { x: +p.x.toFixed(2), y: +p.y.toFixed(2), z: +p.z.toFixed(2), t: +nl.t.toFixed(1) }; }); }
  };
})();
