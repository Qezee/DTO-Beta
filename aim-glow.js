// Aim glow (2026-11-19, Laurent: "Add a faint amber glow to items you are aiming to pick up and containers you are aiming
// to loot ... there is a prompt to press F to interact with it"). Numbers: CONFIG.loot.aimGlow.
// While the F prompt is up for a floor item or a container, a thin shell drawn over every mesh of that object glows amber:
// faint over the whole surface, stronger toward its outline (a rim seen edge-on), with a slow breath. The shells are
// children of the object's own meshes, so they move with a lid or door and hide when the object is culled. Only one
// object glows at a time; game.js calls AimGlow.set(obj) each frame (null = none).
//
// AimGlow.set(obj, k)  obj: a THREE.Object3D (an item's floor model, a container's model group), or null; k: strength (x 1)
// AimGlow.box(def)     a stand-in shell for a container with no model of its own (def: x, z, w, d, h, base)
// AimGlow.target()     the object glowing now, or null (tests)
var AimGlow = (function () {
  var mat = null, current = null, shells = [], stand = null, t0 = performance.now();
  function G() { return (CONFIG.loot && CONFIG.loot.aimGlow) || { on: false }; }

  function material() {
    if (mat) return mat;
    var g = G();
    mat = new THREE.ShaderMaterial({
      uniforms: { colour: { value: new THREE.Color(g.colour) }, base: { value: g.base }, rim: { value: g.rim },
        power: { value: g.power }, grow: { value: g.grow }, breath: { value: 1 } },
      vertexShader: [
        'uniform float grow;',
        'varying vec3 vN; varying vec3 vV;',
        'void main() {',
        '  vec4 mv = modelViewMatrix * vec4(position, 1.0);',
        '  vec3 n = normalize(normalMatrix * normal);',
        '  mv.xyz += n * grow;', // a hair outside the surface, so it never fights the surface for depth
        '  vN = n; vV = normalize(-mv.xyz);',
        '  gl_Position = projectionMatrix * mv;',
        '}'].join('\n'),
      fragmentShader: [
        'uniform vec3 colour; uniform float base; uniform float rim; uniform float power; uniform float breath;',
        'varying vec3 vN; varying vec3 vV;',
        'void main() {',
        '  float f = pow(1.0 - abs(dot(normalize(vN), normalize(vV))), power);',
        '  gl_FragColor = vec4(colour, (base + rim * f) * breath);',
        '}'].join('\n'),
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false
    });
    return mat;
  }

  // A mesh worth a shell: a solid surface (not the floor glow disc, a lamp, glass or another additive sheen)
  function solid(m) {
    if (!m.isMesh || m.isInstancedMesh || m.userData.aimGlow) return false;
    if (m.name === 'glow') return false;
    var ms = Array.isArray(m.material) ? m.material : [m.material];
    return ms.some(function (x) { return x && !(x.transparent && (x.blending === THREE.AdditiveBlending || x.opacity < 0.5)); });
  }
  function clear() {
    shells.forEach(function (s) { if (s.parent) s.parent.remove(s); });
    shells = []; current = null;
  }
  function wrap(obj) {
    var list = [];
    obj.traverse(function (m) { if (solid(m) && m.geometry && m.geometry.attributes.normal) list.push(m); });
    list.forEach(function (m) {
      var s = new THREE.Mesh(m.geometry, material());
      s.userData.aimGlow = true; s.name = 'aimGlow'; s.renderOrder = 5; s.layers.mask = m.layers.mask;
      s.frustumCulled = m.frustumCulled;
      m.add(s); shells.push(s);
    });
  }

  function set(obj, strength) {
    var g = G();
    if (!g.on) obj = null;
    if (obj !== current) { clear(); if (obj) { wrap(obj); current = obj; } }
    if (current) { // a slow breath: between 1 - breathe and 1, times the strength
      var k = g.breathe > 0 ? 0.5 + 0.5 * Math.sin((performance.now() - t0) / 1000 * Math.PI * 2 * (g.breatheRate || 0.6)) : 0;
      material().uniforms.breath.value = (1 - (g.breathe || 0) * k) * (strength || 1);
    }
  }

  // A container drawn by world.js (no model) or a dead Pirate whose model can't be found: a box the size of its footprint
  function box(def, scene) {
    if (!stand) {
      stand = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshBasicMaterial({ visible: false }));
      stand.name = 'aimGlowBox'; (scene || window.__dtoScene) && (scene || window.__dtoScene).add(stand);
    }
    if (scene && stand.parent !== scene) scene.add(stand);
    stand.scale.set(def.w || 1, def.h || 1, def.d || 1);
    stand.position.set(def.x, (def.base || 0) + (def.h || 1) / 2, def.z);
    stand.userData.def = def;
    stand.visible = true;
    return stand;
  }

  // 2026-11-28: the glowing object gained meshes (a container's model built on its first move): shells over them all again
  function refresh() { var c = current; if (!c) return; clear(); wrap(c); current = c; }
  return { set: set, box: box, refresh: refresh, target: function () { return current; }, shells: function () { return shells.length; } };
})();
