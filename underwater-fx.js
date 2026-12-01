// Lights and dirty water under the surface (2026-11-29, Laurent: "For the deep water in Depot, let's make Flashlights, Flares and
// light sticks work in water and show realistic dirty water particle effect when underwater"; pictures: a murky green glow round
// lamps in black water, a torch beam full of lit specks). Numbers: CONFIG.swim.lights. Look only: nothing here blocks, hides, makes
// noise or changes what anyone knows.
//
// With your eyes under the water:
//   - specks: floating dirt in a box round your eyes (wrapped in the shader, so the CPU never moves them), each lit by your
//     flashlight, your gun light and the nearest flares and light sticks under the water; dark where no light reaches
//   - the beam's haze: soft caps across each lit beam (depth tested, so a wall close in leaves less haze in front of it)
//   - a glow ball of lit water round each flare and light stick under the water, pulled to the water's murk colour
//
// Drawing cost: 1 call for the specks, up to 2 x shells for the haze, up to CONFIG.swim.lights.lights glow sprites; none while dry.
//
//   UnderwaterFx.init(scene, camera, renderer)
//   UnderwaterFx.update(dt, s)  s: { on, surface (y), beams: [SpotLight], lights: [{ x, y, z, colour (hex), kind 'flare'|'stick', k 0..1 }] }
//   UnderwaterFx.state()        debug: { on, specks, beams, lights }
var UnderwaterFx = (function () {
  var scene = null, camera = null, renderer = null, specks = null, sU = null, shells = [], glows = [], glowTex = null, time = 0, last = { on: false, beams: 0, lights: 0 };
  var MAXL = 8;
  function C() { return CONFIG.swim && CONFIG.swim.lights; }

  var vs = [
    'attribute float seed; attribute float size;',
    'uniform vec3 camPos; uniform float box; uniform float time; uniform float drift; uniform float sway; uniform float surface; uniform float pxScale;',
    'uniform float near; uniform float far; uniform float dim; uniform float bright; uniform float wide; uniform vec3 murk;',
    'uniform vec3 sPos[2]; uniform vec3 sDir[2]; uniform vec2 sCos[2]; uniform vec3 sCol[2]; uniform float sRange[2];',
    'uniform vec3 lPos[' + MAXL + ']; uniform vec3 lCol[' + MAXL + ']; uniform float lRad[' + MAXL + ']; uniform int lN;',
    'varying vec3 vCol; varying float vA;',
    'void main(){',
    '  vec3 p = position + vec3(sin(time * 0.31 + seed * 41.0) * sway, -time * drift * (0.6 + seed), cos(time * 0.27 + seed * 23.0) * sway);',
    '  vec3 rel = mod(p - camPos + 0.5 * box, box) - 0.5 * box;',
    '  vec3 wp = camPos + rel; float dc = length(rel);',
    '  float edge = 1.0 - smoothstep(0.38 * box, 0.5 * box, max(abs(rel.x), max(abs(rel.y), abs(rel.z))));',
    '  float fade = edge * smoothstep(near, near * 2.5, dc) * (1.0 - smoothstep(far * 0.45, far, dc)) * step(wp.y, surface);',
    '  vec3 c = murk * dim;',
    '  for (int i = 0; i < 2; i++) {',
    '    vec3 d = wp - sPos[i]; float l = length(d) + 1e-4;',
    '    float ca = dot(d / l, sDir[i]); float cone = smoothstep(sCos[i].x, sCos[i].y, ca) + wide * smoothstep(0.55, 1.0, ca);',
    '    c += sCol[i] * cone * (1.0 - smoothstep(0.4 * sRange[i], sRange[i], l)) / (1.0 + l * l * 0.08);',
    '  }',
    '  for (int i = 0; i < ' + MAXL + '; i++) { if (i >= lN) break;',
    '    float l = length(wp - lPos[i]); float k = max(0.0, 1.0 - l / lRad[i]); c += lCol[i] * k * k;',
    '  }',
    '  float tw = 0.65 + 0.35 * sin(time * (1.3 + seed * 3.0) + seed * 60.0);',
    '  vCol = c * bright * tw;',
    '  vec4 mv = modelViewMatrix * vec4(wp, 1.0); gl_Position = projectionMatrix * mv;',
    '  float px = size * pxScale / max(0.05, -mv.z);',
    '  vA = fade * min(1.0, px); gl_PointSize = max(1.0, px);',
    '  if (fade <= 0.0) gl_PointSize = 0.0;',
    '}'].join('\n');
  var fs = [
    'varying vec3 vCol; varying float vA;',
    'void main(){ float r = length(gl_PointCoord - 0.5) * 2.0; float a = (1.0 - smoothstep(0.25, 1.0, r)) * vA; if (a <= 0.003) discard;',
    '  gl_FragColor = vec4(vCol, a); }'].join('\n');

  // The haze: one cap of a sphere round the beam's lens, lit inside the cone, faded by its distance
  var hvs = 'varying vec3 vW; void main(){ vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }';
  var hfs = 'uniform vec3 apex; uniform vec3 dir; uniform vec2 cosA; uniform vec3 col; uniform float k; uniform float surface; varying vec3 vW;' +
    'void main(){ if (vW.y > surface) discard; float c = smoothstep(cosA.x, cosA.y, dot(normalize(vW - apex), dir)); float a = c * k; if (a <= 0.002) discard; gl_FragColor = vec4(col * a, 1.0); }';

  function init(sc, cam, rend) {
    scene = sc; camera = cam; renderer = rend;
    var L = C(); if (!L || !L.on) return;
    var S = L.specks, n = S.count, pos = new Float32Array(n * 3), seed = new Float32Array(n), size = new Float32Array(n);
    for (var i = 0; i < n; i++) {
      pos[i * 3] = Math.random() * S.box; pos[i * 3 + 1] = Math.random() * S.box; pos[i * 3 + 2] = Math.random() * S.box;
      seed[i] = Math.random();
      var s = S.size[0] + (S.size[1] - S.size[0]) * Math.pow(Math.random(), 2.2); // most of them small
      size[i] = (Math.random() < S.big ? s * 2.4 : s) / 1000; // mm to m
    }
    var g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('seed', new THREE.BufferAttribute(seed, 1)); g.setAttribute('size', new THREE.BufferAttribute(size, 1));
    function v3s(k) { var a = []; for (var j = 0; j < k; j++) a.push(new THREE.Vector3()); return a; }
    sU = { camPos: { value: new THREE.Vector3() }, box: { value: S.box }, time: { value: 0 }, drift: { value: S.drift }, sway: { value: S.sway }, surface: { value: 0 },
      pxScale: { value: 600 }, near: { value: S.near }, far: { value: 7 }, dim: { value: S.dim }, bright: { value: S.bright }, wide: { value: S.wide || 0 }, murk: { value: new THREE.Color(L.murk) },
      sPos: { value: v3s(2) }, sDir: { value: v3s(2) }, sCos: { value: [new THREE.Vector2(1, 1), new THREE.Vector2(1, 1)] }, sCol: { value: v3s(2) }, sRange: { value: [1, 1] },
      lPos: { value: v3s(MAXL) }, lCol: { value: v3s(MAXL) }, lRad: { value: new Array(MAXL).fill(1) }, lN: { value: 0 } };
    specks = new THREE.Points(g, new THREE.ShaderMaterial({ uniforms: sU, vertexShader: vs, fragmentShader: fs, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
    specks.frustumCulled = false; specks.visible = false; specks.name = 'underwaterSpecks'; specks.renderOrder = 5; scene.add(specks);

    var B = L.beam;
    if (B && B.on) for (var b = 0; b < 2; b++) for (var j = 0; j < B.shells; j++) {
      var u = { apex: { value: new THREE.Vector3() }, dir: { value: new THREE.Vector3(0, 0, -1) }, cosA: { value: new THREE.Vector2(1, 1) }, col: { value: new THREE.Color() }, k: { value: 0 }, surface: { value: 0 } };
      var m = new THREE.Mesh(new THREE.SphereGeometry(1, 28, 5, 0, Math.PI * 2, 0, 0.6), new THREE.ShaderMaterial({ uniforms: u, vertexShader: hvs, fragmentShader: hfs,
        transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide }));
      m.frustumCulled = false; m.visible = false; m.renderOrder = 4; m.userData = { u: u, beam: b, i: j, theta: 0.6 }; m.matrixAutoUpdate = false; scene.add(m); shells.push(m);
    }
    for (var q = 0; q < MAXL; q++) {
      var sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowMap(), color: 0xffffff, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }));
      sp.visible = false; sp.renderOrder = 4; scene.add(sp); glows.push(sp);
    }
  }
  function glowMap() {
    if (glowTex) return glowTex;
    var cv = document.createElement('canvas'); cv.width = cv.height = 128; var g = cv.getContext('2d'), gr = g.createRadialGradient(64, 64, 0, 64, 64, 63);
    gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.1, 'rgba(255,255,255,0.65)'); gr.addColorStop(0.4, 'rgba(255,255,255,0.24)'); gr.addColorStop(0.7, 'rgba(255,255,255,0.06)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = gr; g.fillRect(0, 0, 128, 128); return (glowTex = new THREE.CanvasTexture(cv));
  }

  var tc = new THREE.Color(), tm = new THREE.Color(), va = new THREE.Vector3(), vb = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0), qa = new THREE.Quaternion();
  function murked(hex, out) { var L = C(); tm.setHex(L.murk); return out.setHex(hex).lerp(tm, L.murkMix); }
  function hideAll() { if (specks) specks.visible = false; shells.forEach(function (m) { m.visible = false; }); glows.forEach(function (g) { g.visible = false; }); }

  function update(dt, s) {
    var L = C();
    if (!specks || !s || !s.on) { if (last.on) hideAll(); last = { on: false, beams: 0, lights: 0 }; return; }
    time += dt;
    camera.updateMatrixWorld(true);
    var cp = camera.getWorldPosition(va.set(0, 0, 0)).clone(), far = s.far || 7;
    sU.camPos.value.copy(cp); sU.time.value = time; sU.surface.value = s.surface; sU.far.value = far;
    var h = renderer ? renderer.getDrawingBufferSize(new THREE.Vector2()).y : 600;
    sU.pxScale.value = h / (2 * Math.tan((camera.fov || 70) * Math.PI / 360));
    // the beams: the head flashlight and the gun light, while they give light
    var nb = 0;
    for (var i = 0; i < 2; i++) {
      var sl = (s.beams || [])[i], lit = sl && sl.intensity > 0;
      if (lit) {
        sl.updateMatrixWorld(true); sl.target.updateMatrixWorld(true);
        var p = sl.getWorldPosition(new THREE.Vector3()), d = sl.target.getWorldPosition(new THREE.Vector3()).sub(p).normalize();
        var co = Math.cos(Math.min(1.3, sl.angle * 1.25)), ci = Math.cos(sl.angle * 0.45); // the specks catch the beam's soft edge too
        sU.sPos.value[i].copy(p); sU.sDir.value[i].copy(d); sU.sCos.value[i].set(co, ci); sU.sRange.value[i] = Math.min(sl.distance || 10, far * 1.4);
        murked(sl.color.getHex(), tc); var ink = Math.min(2.5, sl.intensity) * 0.6;
        sU.sCol.value[i].set(tc.r * ink, tc.g * ink, tc.b * ink);
        shellsFor(i, p, d, sl, tc, ink, s.surface); nb++;
      } else { sU.sCol.value[i].set(0, 0, 0); shellsFor(i, null); }
    }
    // the lights under the water, nearest first
    var ls = (s.lights || []).filter(function (o) { return o.y < s.surface; }).map(function (o) { o.d = Math.hypot(o.x - cp.x, o.y - cp.y, o.z - cp.z); return o; })
      .sort(function (a, b) { return a.d - b.d; }).slice(0, MAXL);
    var G = L.glow;
    for (var j = 0; j < MAXL; j++) {
      var o = ls[j], sp = glows[j];
      if (!o) { sp.visible = false; continue; }
      var gc = G[o.kind] || G.stick, k = o.k === undefined ? 1 : o.k;
      murked(o.colour, tc);
      sU.lPos.value[j].set(o.x, o.y, o.z); sU.lCol.value[j].set(tc.r * k, tc.g * k, tc.b * k); sU.lRad.value[j] = gc.radius * 1.6;
      var fade = Math.max(0, 1 - o.d / G.far); fade = Math.sqrt(fade) * fade; // the water swallows it with distance
      if (fade <= 0) { sp.visible = false; continue; }
      // the ball sits at the light, pulled toward you so the floor it lies on does not cut it in half
      var pull = Math.min(gc.radius * 0.9, Math.max(0, o.d - 0.4));
      vb.set(o.x - cp.x, o.y - cp.y, o.z - cp.z).normalize();
      sp.position.set(o.x - vb.x * pull, o.y - vb.y * pull, o.z - vb.z * pull); sp.scale.setScalar(gc.radius * 2);
      sp.material.color.copy(tc); sp.material.opacity = gc.opacity * k * fade; sp.visible = true; sp.updateMatrixWorld(true);
    }
    sU.lN.value = ls.length;
    specks.visible = true;
    last = { on: true, beams: nb, lights: ls.length };
  }

  function shellsFor(b, p, d, sl, col, ink, surface) {
    var B = C().beam;
    shells.forEach(function (m) {
      if (m.userData.beam !== b) return;
      if (!p) { m.visible = false; return; }
      var i = m.userData.i, r = B.len * (i + 1) / B.shells, a = Math.min(1.2, sl.angle * B.widen), u = m.userData.u;
      if (Math.abs(m.userData.theta - a) > 1e-3) { m.geometry.dispose(); m.geometry = new THREE.SphereGeometry(1, 28, 5, 0, Math.PI * 2, 0, a); m.userData.theta = a; }
      qa.setFromUnitVectors(up, d); m.matrix.compose(p, qa, new THREE.Vector3(r, r, r)); m.matrixWorld.copy(m.matrix);
      u.apex.value.copy(p); u.dir.value.copy(d); u.cosA.value.set(Math.cos(a), Math.cos(sl.angle * (1 - (sl.penumbra || 0.3)) * 0.85)); u.surface.value = surface;
      u.col.value.copy(col); u.k.value = B.strength * ink * Math.pow(1 - i / B.shells, 1.4);
      m.visible = true;
    });
  }

  return { init: init, update: update, state: function () { return { on: last.on, specks: specks ? specks.geometry.attributes.position.count : 0, beams: last.beams, lights: last.lights }; } };
})();
