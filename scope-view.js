// Longsight scope view (2026-11-21, Laurent): a zoomed circle with a black ring and a red reticle, drawn over the frame while a Longsight is aimed.
//   ScopeView.draw(renderer, scene, camera, k, zoom, low)  k: 0..1 how far into aiming (fades in), zoom: magnification (x2)
//        low (2026-11-29, the Lowlight Scope; Laurent's night-scope reference the same day): { amt 0..1, gain, gamma, tint [r, g, b], grain, vignette,
//        reticle (CSS colour), eyecup (hex), edge (hex), hot(camera) } turns the window into a grey-green night picture: luminance x gain, ^ gamma, tinted,
//        darker toward the rim, with moving grain; hot(camera) is called with the window's target still bound (look.js draws the enemies white there).
//        The Lowlight Scope has its own reticle (pale green: a long cross line with a ruler, a post below, a rangefinder curve, bottom left) and a
//        dark rubber eyecup ring with a faint green edge round the glass.
// The world is drawn again with a narrower field of view into a square target and shown in a circle of CONFIG.attachments.scopeView.diameter of the
// screen height. Used by look.js (the game) and tools/weapon-viewer.html.
var ScopeView = (function () {
  var scopeSet = null, t0 = typeof performance !== 'undefined' ? performance.now() : 0;
  // The Lowlight Scope's reticle on a 512 canvas that spans the whole window (centre 256, 256), after Laurent's reference [CLAUDE: the exact marks]
  function lowReticle(colour) {
    var cv = document.createElement('canvas'); cv.width = cv.height = 512; var c = cv.getContext('2d');
    c.strokeStyle = colour; c.fillStyle = colour; c.lineWidth = 2.5; c.shadowColor = colour; c.shadowBlur = 4; c.font = '600 15px sans-serif'; c.textAlign = 'center';
    function line(x0, y0, x1, y1) { c.beginPath(); c.moveTo(x0, y0); c.lineTo(x1, y1); c.stroke(); }
    line(60, 256, 452, 256);                                                          // the long cross line
    for (var i = -6; i <= 6; i++) line(256 + i * 9, 256, 256 + i * 9, 256 + (i % 2 ? 7 : 12)); // its ruler in the middle
    c.fillText('10', 202, 286); c.fillText('10', 310, 286);
    line(256, 300, 256, 470);                                                         // the post below
    // The rangefinder bottom left: a baseline, a rising curve with ticks and numbers over them
    line(64, 352, 232, 352); c.fillText('1,7', 232, 372);
    c.beginPath(); for (i = 0; i <= 20; i++) { var u = i / 20, x = 70 + u * 160, y = 340 - 34 * u * u; if (i) c.lineTo(x, y); else c.moveTo(x, y); } c.stroke();
    [10, 8, 6, 4, 2].forEach(function (n, k) { var u = k / 4, x = 70 + u * 160, y = 340 - 34 * u * u; line(x, y, x, y + 8); c.fillText(String(n), x, y - 8); });
    var tx = new THREE.CanvasTexture(cv); return tx;
  }
  function draw(renderer, scene, camera, scopeK, scopeZoom, low) {
    var V = CONFIG.attachments.scopeView;
    if (!scopeSet) {
      var rt = new THREE.WebGLRenderTarget(V.rtSize, V.rtSize), sc = new THREE.Scene(), cam2 = new THREE.OrthographicCamera(-1, 1, 1, -1, -1, 1), D = V.diameter;
      var discMat = new THREE.MeshBasicMaterial({ map: rt.texture, transparent: true, depthTest: false, toneMapped: false, fog: false });
      var lowU = { lowAmt: { value: 0 }, lowGain: { value: 1 }, lowGamma: { value: 1 }, lowTint: { value: new THREE.Vector3(1, 1, 1) }, lowGrain: { value: 0 }, lowVig: { value: 0 }, lowTime: { value: 0 } };
      discMat.onBeforeCompile = function (sh) { // 2026-11-29: the Lowlight Scope's night picture, on the window only
        for (var k in lowU) sh.uniforms[k] = lowU[k];
        sh.fragmentShader = 'uniform float lowAmt; uniform float lowGain; uniform float lowGamma; uniform vec3 lowTint; uniform float lowGrain; uniform float lowVig; uniform float lowTime;\n' +
          sh.fragmentShader.replace('#include <map_fragment>', '#include <map_fragment>\n if (lowAmt > 0.0) {' +
          ' float l = pow(clamp(dot(diffuseColor.rgb, vec3(0.299, 0.587, 0.114)) * lowGain, 0.0, 1.0), lowGamma);' +
          ' vec2 d = vUv - 0.5; float r2 = dot(d, d) * 4.0; l *= 1.0 - lowVig * r2;' +
          ' float n = fract(sin(dot(floor(vUv * 384.0) + vec2(lowTime * 37.0, lowTime * 61.0), vec2(12.9898, 78.233))) * 43758.5453); l += (n - 0.5) * lowGrain;' +
          ' diffuseColor.rgb = mix(diffuseColor.rgb, clamp(l, 0.0, 1.0) * lowTint, lowAmt); }');
      };
      var disc = new THREE.Mesh(new THREE.CircleGeometry(D, 72), discMat);
      function ringMesh(r0, r1, a) { var m = new THREE.Mesh(new THREE.RingGeometry(r0, r1, 72), new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, depthTest: false, fog: false })); m.userData.a = a; return m; }
      var ring1 = ringMesh(D, D * (1 + V.ring), 1), ring2 = ringMesh(D * (1 + V.ring), 8, 1); // 2026-11-21 (Laurent): black over the whole rest of the screen
      var edge = ringMesh(D, D * 1.035, 1), cup = ringMesh(D * 1.035, D * 1.55, 1); edge.visible = cup.visible = false; // 2026-11-29: the Lowlight Scope's glass edge and eyecup
      var cv = document.createElement('canvas'); cv.width = cv.height = 256; var c = cv.getContext('2d'); c.strokeStyle = '#ff2a2a'; c.fillStyle = '#ff2a2a'; c.lineWidth = 4;
      c.beginPath(); c.arc(128, 128, 62, 0, 7); c.stroke();
      [[128, 40, 128, 70], [128, 186, 128, 216], [40, 128, 70, 128], [186, 128, 216, 128]].forEach(function (l) { c.beginPath(); c.moveTo(l[0], l[1]); c.lineTo(l[2], l[3]); c.stroke(); });
      c.lineWidth = 2; c.beginPath(); c.moveTo(118, 128); c.lineTo(138, 128); c.moveTo(128, 118); c.lineTo(128, 138); c.stroke(); c.beginPath(); c.arc(128, 128, 3, 0, 7); c.fill();
      var ret = new THREE.Mesh(new THREE.PlaneGeometry(D * 1.6, D * 1.6), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(cv), transparent: true, depthTest: false, toneMapped: false, fog: false }));
      var retLow = new THREE.Mesh(new THREE.PlaneGeometry(D * 2, D * 2), new THREE.MeshBasicMaterial({ transparent: true, depthTest: false, toneMapped: false, fog: false })); retLow.visible = false;
      [disc, ring2, cup, ring1, edge, ret, retLow].forEach(function (m, i) { m.renderOrder = i; sc.add(m); });
      scopeSet = { rt: rt, scene: sc, cam: cam2, disc: disc, ring1: ring1, ring2: ring2, ret: ret, retLow: retLow, edge: edge, cup: cup, low: lowU, retColour: null };
    }
    var S = scopeSet, LU = S.low, lowOn = !!(low && low.amt > 0); LU.lowAmt.value = lowOn ? low.amt : 0;
    if (lowOn) {
      LU.lowGain.value = low.gain; LU.lowGamma.value = low.gamma; LU.lowTint.value.fromArray(low.tint || [1, 1, 1]);
      LU.lowGrain.value = low.grain || 0; LU.lowVig.value = low.vignette || 0; LU.lowTime.value = ((typeof performance !== 'undefined' ? performance.now() : 0) - t0) / 1000 % 100;
      var rc = low.reticle || '#a8e6b4'; if (S.retColour !== rc) { if (S.retLow.material.map) S.retLow.material.map.dispose(); S.retLow.material.map = lowReticle(rc); S.retLow.material.needsUpdate = true; S.retColour = rc; }
      S.cup.material.color.setHex(low.eyecup != null ? low.eyecup : 0x171614); S.edge.material.color.setHex(low.edge != null ? low.edge : 0x24382b);
    }
    S.ret.visible = !lowOn; S.retLow.visible = S.edge.visible = S.cup.visible = lowOn;
    var size = renderer.getDrawingBufferSize(new THREE.Vector2()), f0 = camera.fov, a0 = camera.aspect, prevRT = renderer.getRenderTarget();
    var auto = renderer.autoClear, shadows = renderer.shadowMap.autoUpdate;
    var tz = Math.tan(f0 * Math.PI / 360) * V.diameter / scopeZoom;
    camera.fov = 2 * Math.atan(tz) * 180 / Math.PI; camera.aspect = 1; camera.updateProjectionMatrix();
    renderer.shadowMap.autoUpdate = false; renderer.autoClear = true;
    renderer.setRenderTarget(S.rt); renderer.clear(); renderer.render(scene, camera);
    if (lowOn && low.hot) { renderer.autoClear = false; low.hot(camera); } // the enemies, white, over the window's picture (its depth kept, so walls hide them)
    camera.fov = f0; camera.aspect = a0; camera.updateProjectionMatrix();
    renderer.setRenderTarget(prevRT); renderer.autoClear = false; renderer.shadowMap.autoUpdate = shadows;
    var asp = size.x / size.y; S.cam.left = -asp; S.cam.right = asp; S.cam.updateProjectionMatrix();
    var k = scopeK * scopeK * (3 - 2 * scopeK);
    [S.disc, S.ret, S.retLow, S.ring1, S.ring2, S.edge, S.cup].forEach(function (m) { m.material.opacity = k; });
    renderer.render(S.scene, S.cam);
    renderer.autoClear = auto;
  }
  return { draw: draw };
})();
