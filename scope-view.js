// Longsight scope view (2026-11-21, Laurent): a zoomed circle with a black ring and a red reticle, drawn over the frame while a Longsight is aimed.
//   ScopeView.draw(renderer, scene, camera, k, zoom)  k: 0..1 how far into aiming (fades in), zoom: magnification (x2)
// The world is drawn again with a narrower field of view into a square target and shown in a circle of CONFIG.attachments.scopeView.diameter of the
// screen height. Used by look.js (the game) and tools/weapon-viewer.html.
var ScopeView = (function () {
  var scopeSet = null;
  function draw(renderer, scene, camera, scopeK, scopeZoom) {
    var V = CONFIG.attachments.scopeView;
    if (!scopeSet) {
      var rt = new THREE.WebGLRenderTarget(V.rtSize, V.rtSize), sc = new THREE.Scene(), cam2 = new THREE.OrthographicCamera(-1, 1, 1, -1, -1, 1), D = V.diameter;
      var disc = new THREE.Mesh(new THREE.CircleGeometry(D, 72), new THREE.MeshBasicMaterial({ map: rt.texture, transparent: true, depthTest: false, toneMapped: false, fog: false }));
      function ringMesh(r0, r1, a) { var m = new THREE.Mesh(new THREE.RingGeometry(r0, r1, 72), new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, depthTest: false, fog: false })); m.userData.a = a; return m; }
      var ring1 = ringMesh(D, D * (1 + V.ring), 1), ring2 = ringMesh(D * (1 + V.ring), 8, 1); // 2026-11-21 (Laurent): black over the whole rest of the screen
      var cv = document.createElement('canvas'); cv.width = cv.height = 256; var c = cv.getContext('2d'); c.strokeStyle = '#ff2a2a'; c.fillStyle = '#ff2a2a'; c.lineWidth = 4;
      c.beginPath(); c.arc(128, 128, 62, 0, 7); c.stroke();
      [[128, 40, 128, 70], [128, 186, 128, 216], [40, 128, 70, 128], [186, 128, 216, 128]].forEach(function (l) { c.beginPath(); c.moveTo(l[0], l[1]); c.lineTo(l[2], l[3]); c.stroke(); });
      c.lineWidth = 2; c.beginPath(); c.moveTo(118, 128); c.lineTo(138, 128); c.moveTo(128, 118); c.lineTo(128, 138); c.stroke(); c.beginPath(); c.arc(128, 128, 3, 0, 7); c.fill();
      var ret = new THREE.Mesh(new THREE.PlaneGeometry(D * 1.6, D * 1.6), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(cv), transparent: true, depthTest: false, toneMapped: false, fog: false }));
      [disc, ring2, ring1, ret].forEach(function (m, i) { m.renderOrder = i; sc.add(m); });
      scopeSet = { rt: rt, scene: sc, cam: cam2, disc: disc, ring1: ring1, ring2: ring2, ret: ret };
    }
    var S = scopeSet, size = renderer.getDrawingBufferSize(new THREE.Vector2()), f0 = camera.fov, a0 = camera.aspect, prevRT = renderer.getRenderTarget();
    var auto = renderer.autoClear, shadows = renderer.shadowMap.autoUpdate;
    var tz = Math.tan(f0 * Math.PI / 360) * V.diameter / scopeZoom;
    camera.fov = 2 * Math.atan(tz) * 180 / Math.PI; camera.aspect = 1; camera.updateProjectionMatrix();
    renderer.shadowMap.autoUpdate = false; renderer.autoClear = true;
    renderer.setRenderTarget(S.rt); renderer.clear(); renderer.render(scene, camera);
    camera.fov = f0; camera.aspect = a0; camera.updateProjectionMatrix();
    renderer.setRenderTarget(prevRT); renderer.autoClear = false; renderer.shadowMap.autoUpdate = shadows;
    var asp = size.x / size.y; S.cam.left = -asp; S.cam.right = asp; S.cam.updateProjectionMatrix();
    var k = scopeK * scopeK * (3 - 2 * scopeK);
    S.disc.material.opacity = k; S.ret.material.opacity = k; S.ring1.material.opacity = k; S.ring2.material.opacity = k;
    renderer.render(S.scene, S.cam);
    renderer.autoClear = auto;
  }
  return { draw: draw };
})();
