// The in-game look (Rounds 30 to 32): dim base light and fog, the lamps' run roll and crackle, a fixed pool of
// real lights given to the nearest lit lamps, the flashlight (T / LB), and the film grain pass.
// Rules are in rules/lights.js; the lamp fixtures are built by World. CONFIG.look.inGame = false turns it all off.

// 2026-11-25 performance (CONFIG.look.skipDarkLights): three.js r149 works out for every light whether it reaches the pixel
// (directLight.visible: in range, inside a spot's cone, not at zero) and then runs the full lighting maths for it anyway. Every
// material carries all ~27 lights of the fixed pools (8 ceiling spots, 6 wall lamps, the flashlight, gun light, hands' fill,
// Pirate flashlights, the idle flash and fire lights), so each pixel paid for lamps in other rooms and lights that were off.
// The maths is now skipped where the light adds exactly nothing, so the picture is the same (checked pixel for pixel);
// measured on Asclepius at 1280 x 800: a frame's GPU time 25-36 ms -> 4-8 ms. Done before any shader is built.
(function () {
  if (typeof THREE === 'undefined' || !THREE.ShaderChunk || (typeof CONFIG !== 'undefined' && CONFIG.look && CONFIG.look.skipDarkLights === false)) return;
  var call = 'RE_Direct( directLight, geometry, material, reflectedLight );', src = THREE.ShaderChunk.lights_fragment_begin;
  if (src && src.indexOf(call) >= 0 && src.indexOf('if ( directLight.visible ) ' + call) < 0) THREE.ShaderChunk.lights_fragment_begin = src.split(call).join('if ( directLight.visible ) ' + call);
})();

var Look = (function () {
  var L = CONFIG.look, on = !!(L && L.inGame);
  var renderer, scene, camera, lamps = [], rolls = [], states = [], levels = [], byId, defsOf = null, defsArr = [], pickArr = [];
  var poolC = [], poolW = [], flash = null, flashOn = false, bat = FlashRules.create(), batLevel = 1, grain = null, gU, gU2;
  // 2026-11-16 (R369): the equipped flashlight's stats (CONFIG.flashlights.stats entry), null = none equipped (T does nothing).
  // Night Vision (Darksights): no beam; the base lights rise and the frame is drawn grey-white through nv (a render target + a quad)
  var gear = null, amb = null, hemi = null, nv = null, nvAmt = 0, fogFar = L ? L.fogFar : 15;
  // 2026-11-21: the flashlight on the gun in hand (Weapons.gunLightStep): its spot light and what it shows ({ level, stats } or null)
  var gunFlash = null, gunBeam = null;

  function init(r, s, cam, lampList) {
    renderer = r; scene = s; camera = cam; lamps = lampList || [];
    // 2026-11-26 load time: lets the browser build shaders side by side; three.js (vendor copy patched by tools/patch-three.js)
    // only asks for a shader's result on its first use. CONFIG.look.parallelShaders false = one at a time, as before
    if (CONFIG.look.parallelShaders !== false && renderer.getContext) { try { renderer.getContext().getExtension('KHR_parallel_shader_compile'); } catch (e) {} }
    if (!on) return;
    byId = LevelGraph.byId(LEVEL);
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFShadowMap;
    renderer.setClearColor(L.fog);
    renderer.autoClear = false;
    scene.fog = new THREE.Fog(L.fog, L.fogNear, L.fogFar);
    amb = new THREE.AmbientLight(L.ambient, L.ambientIntensity); scene.add(amb);
    hemi = new THREE.HemisphereLight(L.hemiSky, L.hemiGround, L.hemiIntensity); scene.add(hemi);

    // Fixed pools: the light count never changes, so the shaders never rebuild mid-run
    var C = L.lights.ceiling, W = L.lights.wall, i;
    for (i = 0; i < L.lights.poolCeiling; i++) {
      var sl = new THREE.SpotLight(0xffffff, 0, 10, C.angle, C.penumbra, C.decay);
      scene.add(sl); scene.add(sl.target); poolC.push(sl);
    }
    for (i = 0; i < L.lights.poolWall; i++) {
      var pl = new THREE.PointLight(0xffffff, 0, W.distance, W.decay);
      scene.add(pl); poolW.push(pl);
    }

    var F = L.flashlight;
    flash = new THREE.SpotLight(F.colour, 0, F.distance, F.angle * (F.glow || 1), F.penumbra, F.decay);
    flash.position.set(F.offset[0], F.offset[1], F.offset[2]);
    flash.target.position.set(0, 0, -10);
    flash.shadow.mapSize.set(F.shadowMapSize, F.shadowMapSize);
    flash.shadow.bias = F.shadowBias;
    flash.shadow.camera.near = 0.1; flash.shadow.camera.far = F.distance;
    camera.add(flash); camera.add(flash.target);
    // 2026-11-21 (Laurent): the flashlight on the gun in hand, a second spot light made once (so the shaders never rebuild), placed each frame by Weapons
    gunFlash = new THREE.SpotLight(F.colour, 0, F.distance, F.angle * (F.glow || 1), F.penumbra, F.decay);
    gunFlash.shadow.mapSize.set(F.shadowMapSize, F.shadowMapSize); gunFlash.shadow.bias = F.shadowBias;
    gunFlash.shadow.camera.near = 0.05; gunFlash.shadow.camera.far = F.distance;
    camera.add(gunFlash); camera.add(gunFlash.target);

    // Film grain: a multiply pass plus a tiny lift so it shows in the black (R128 f)
    var vs = 'void main(){ gl_Position = vec4(position.xy, 0.0, 1.0); }';
    var fs = 'uniform float time; uniform float amount; uniform float lift; uniform float mode;' +
      'float h(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }' +
      'void main(){ float n = h(floor(gl_FragCoord.xy) + fract(time) * vec2(91.7, 37.3));' +
      ' if (mode < 0.5) gl_FragColor = vec4(vec3(0.5 + (n - 0.5) * amount), 1.0); else gl_FragColor = vec4(vec3(n * lift), 1.0); }';
    gU = { time: { value: 0 }, amount: { value: L.grain.amount }, lift: { value: L.grain.lift }, mode: { value: 0 } };
    gU2 = { time: gU.time, amount: gU.amount, lift: gU.lift, mode: { value: 1 } };
    grain = { scene: new THREE.Scene(), cam: new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1), on: L.grain.on };
    var mul = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ uniforms: gU, vertexShader: vs, fragmentShader: fs, depthTest: false, depthWrite: false,
      blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.DstColorFactor, blendDst: THREE.SrcColorFactor }));
    var add = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ uniforms: gU2, vertexShader: vs, fragmentShader: fs, depthTest: false, depthWrite: false, blending: THREE.AdditiveBlending }));
    add.renderOrder = 1; grain.scene.add(mul); grain.scene.add(add);

    // Night Vision pass (R369a): the frame (world and weapon) is drawn into rt, then put on screen grey-white
    var NV = CONFIG.flashlights.nightVision;
    var nvFs = 'uniform sampler2D tex; uniform float gain; uniform float gamma; uniform vec3 tint; uniform float vig; uniform float amt; varying vec2 vUv;' +
      'void main(){ vec3 c = texture2D(tex, vUv).rgb; float l = dot(c, vec3(0.299, 0.587, 0.114)) * gain;' +
      ' l = pow(clamp(l, 0.0, 1.0), gamma); vec2 d = vUv - 0.5; float v = 1.0 - vig * dot(d, d) * 2.0;' +
      ' gl_FragColor = vec4(mix(c, vec3(l) * tint * v, amt), 1.0); }';
    nv = { rt: new THREE.WebGLRenderTarget(4, 4), scene: new THREE.Scene(), cam: grain.cam,
      u: { tex: { value: null }, gain: { value: NV.gain }, gamma: { value: NV.gamma }, tint: { value: new THREE.Vector3().fromArray(NV.tint) }, vig: { value: NV.vignette }, amt: { value: 1 } } };
    nv.u.tex.value = nv.rt.texture;
    nv.scene.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ uniforms: nv.u, depthTest: false, depthWrite: false,
      vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }', fragmentShader: nvFs })));
  }

  // New run: roll every lamp (R125, R126). force: { off: [lamp ids], on: [ids], faulty: [ids] } for tests
  function reset(rand, force) {
    if (!on) return;
    var defs = lamps.map(function (l) { return l.def; });
    rolls = LightRules.roll(defs, byId, L.lights, rand || Math.random);
    if (force && force.allOn) rolls = defs.map(function () { return { on: true, faulty: false }; }); // 2026-11-30 The Circle (R2090): every lamp on (shooting one still breaks it)
    if (force) defs.forEach(function (d, i) {
      if (force.off && force.off.indexOf(d.id) >= 0) rolls[i] = { on: false, faulty: false };
      if (force.on && force.on.indexOf(d.id) >= 0) rolls[i] = { on: true, faulty: false };
      if (force.faulty && force.faulty.indexOf(d.id) >= 0) rolls[i] = { on: true, faulty: true };
    });
    states = defs.map(function () { return LightRules.crackleStart(Math.random, L.lights.crackle); });
    levels = defs.map(function () { return 1; });
    fogFar = L.fogFar; if (scene && scene.fog) scene.fog.far = fogFar;
    bat = FlashRules.create(); batLevel = 1; // R328: every run starts with a full battery
    setGunBeam(null);
    setFlash(L.flashlight.startOn);
  }

  // D6: the director fails one lit lamp that the player cannot see, at least minDist m away: faulty (crackles) or off. Returns a note, or null.
  function failLamp(px, pz, minDist, faultyShare, seenFn) {
    if (!on) return null;
    var cand = [];
    lamps.forEach(function (lp, i) {
      var r = rolls[i], d = lp.def; if (!r || !r.on || r.faulty) return;
      if (Math.hypot(d.x - px, d.z - pz) < minDist || seenFn(d.x, d.y, d.z)) return;
      cand.push(i);
    });
    if (!cand.length) return null;
    var i = cand[Math.floor(Math.random() * cand.length)], faulty = Math.random() < faultyShare;
    rolls[i] = faulty ? { on: true, faulty: true } : { on: false, faulty: false };
    return (faulty ? 'faulty ' : 'off ') + lamps[i].def.id;
  }

  // 2026-11-28 (Laurent: "Player should be able to shoot lights to create dark areas where pirates have a harder time spotting the
  // player"): a round from o along d (unit) that stopped at dist breaks every lamp it crossed that still gives light (on, or faulty).
  // A broken lamp is off for the rest of the run (the next run rolls every lamp again); Pirates, Moths and the lamp hum read it from
  // lamps(). Returns the lamps broken [{ id, space, kind, x, y, z }] for the game's sound and noise. CONFIG.look.lights.shot.
  // ok(t, i) (optional): false when the round's path to t went where it can't have (game.js: above a ceiling)
  function shootLamps(o, d, dist, ok) {
    var S = L && L.lights && L.lights.shot;
    if (!on || !S || !S.on || !lamps.length) return [];
    if (hitsOf !== lamps) { hitsOf = lamps; hitsArr = lamps.map(function (l) { return l.hit || null; }); }
    var got = LightRules.shotLamps(hitsArr, o, d, dist, S.pad || 0, function (i) { return !!(rolls[i] && rolls[i].on); }), out = [];
    for (var k = 0; k < got.length; k++) {
      var i = got[k].i, df = lamps[i].def;
      if (ok && !ok(got[k].t, i)) continue;
      rolls[i] = { on: false, faulty: false, broken: true };
      out.push({ id: df.id, space: df.space, kind: df.kind, x: o.x + d.x * got[k].t, y: o.y + d.y * got[k].t, z: o.z + d.z * got[k].t });
      if (S.pierce === false) break;
    }
    return out;
  }
  var hitsArr = [], hitsOf = null;
  // Debug: break one lamp by id (true when it gave light)
  function breakLamp(id) {
    for (var i = 0; i < lamps.length; i++) if (lamps[i].def.id === id) { var was = !!(rolls[i] && rolls[i].on); rolls[i] = { on: false, faulty: false, broken: true }; return was; }
    return false;
  }

  // near(def) (F3, optional): where a lamp counts for the nearest-lamp pick ({ x, z, pen: extra squared m }), null = where it is.
  // The other floor's lamps near a shaft count where they are seen through the hole, so they light that floor in the portal pass.
  function update(dt, x, z, near) {
    if (!on) return;
    var CR = L.lights.crackle, C = L.lights.ceiling, W = L.lights.wall;
    var bMul = typeof Power !== 'undefined' && !!Power.flickering && Power.flickering(); // 2026-11-30: a blackout's warning or the power coming back
    lamps.forEach(function (lp, i) {
      var r = rolls[i] || { on: true }, lit = r.on && pw(lp.def.x); // brief v0.57: a fusebox off puts every lamp out (F2: on its floor)
      levels[i] = !lit ? 0 : r.faulty ? LightRules.crackle(states[i], dt, CR, Math.random) : 1;
      if (lit && bMul) levels[i] *= Power.lampMul(i); // 2026-11-30 Moondocks blackouts: the warning flicker and the stutter back on (rules/blackout.js)
      lp.face.material.color.copy(lp.col).multiplyScalar(lit ? 0.12 + 0.88 * Math.min(1, levels[i]) : r.broken ? 0.02 : 0.06); // a shot-out lamp: darker than one that is off
    });
    // 2026-11-28 stutter fix: the defs list is kept while the lamp list is the same (it was mapped again every frame), and the
    // shaft view's moved copies fill a kept array (only lamps near(d) moves are new objects)
    if (defsOf !== lamps) { defsOf = lamps; defsArr = lamps.map(function (l) { return l.def; }); }
    var defs = defsArr, pickDefs = defs;
    if (near) { pickDefs = pickArr; pickArr.length = defs.length; for (var pi = 0; pi < defs.length; pi++) { var d0 = defs[pi], m = near(d0); pickArr[pi] = m ? { x: m.x, z: m.z, pen: m.pen, kind: d0.kind } : d0; } }
    function fill(pool, kind) {
      var pick = LightRules.nearest(pickDefs, x, z, pool.length, function (i) { return defs[i].kind === kind && rolls[i] && rolls[i].on && pw(defs[i].x); });
      pool.forEach(function (light, k) {
        var i = pick[k];
        if (i == null) { light.intensity = 0; return; }
        var d = defs[i], sp = byId[d.space];
        light.color.copy(lamps[i].col);
        if (kind === 'ceiling') {
          light.position.set(d.x, d.y, d.z); light.target.position.set(d.x, 0, d.z); light.target.updateMatrixWorld();
          light.distance = sp.h + (sp.sink || 0) + C.extraRange; // 2026-11-20: down to a sunk room's floor
          light.intensity = C.intensity * levels[i]; // 2026-11-22 (R1170): this had slipped into the comment above on 2026-11-20, so ceiling lamps gave no light
        } else {
          light.position.set(d.x + d.nx * 0.43, d.y, d.z + d.nz * 0.43);
          light.intensity = W.intensity * levels[i];
        }
      });
    }
    fill(poolC, 'ceiling'); fill(poolW, 'wall');
    gU.time.value += dt;
  }

  function setFlash(v) {
    flashOn = !!v && !!gear;
    if (!flash) return;
    applyFlash();
  }
  function applyFlash() {
    var lit = flashOn && batLevel > 0 && !!gear, night = lit && !!gear.nightVision;
    flash.intensity = lit && !night ? L.flashlight.intensity * batLevel : 0;
    flash.castShadow = lit && !night && L.flashlight.shadows; // only costs a shadow pass while lit
    // Night Vision: the base light rises with the battery level (dims and flickers like a beam would)
    nvAmt = night ? batLevel : 0;
    var NV = CONFIG.flashlights.nightVision;
    if (amb) amb.intensity = L.ambientIntensity + (NV.ambient - L.ambientIntensity) * nvAmt;
    if (hemi) hemi.intensity = L.hemiIntensity + (NV.hemi - L.hemiIntensity) * nvAmt;
    if (gU) gU.amount.value = L.grain.amount + (night ? NV.grain - L.grain.amount : 0);
  }
  // R369: the equipped flashlight (a CONFIG.flashlights.stats entry, or null when none). Sets the beam's reach and width.
  function setGear(def) {
    gear = def || null;
    if (!gear) flashOn = false;
    if (!flash) return;
    var F = L.flashlight, g = gear || {};
    flash.distance = F.distance * (g.range || 1);
    flash.angle = Math.min(1.2, F.angle * (g.width || 1) * (F.glow || 1)); // glow: soft edge, drawn light only
    flash.penumbra = F.penumbra;
    flash.color.setHex(g.colour !== undefined ? g.colour : F.colour); // R370a: Blue Tint's blue beam
    flash.shadow.camera.far = flash.distance; flash.shadow.camera.updateProjectionMatrix();
    applyFlash();
  }
  // What a Pirate can see of your light (R369a: Night Vision shows none): level 0..1 and the beam's reach and width multipliers
  // 2026-11-21: with a flashlight on the gun lit too, the brighter of the two counts (what Pirates, Moths and the Centipede see)
  function beam() {
    var lit = flashOn && batLevel > 0 && gear && !gear.nightVision;
    var b = { level: lit ? batLevel : 0, range: gear && gear.range || 1, width: gear && gear.width || 1 };
    if (gunBeam && gunBeam.level > b.level) b = { level: gunBeam.level, range: gunBeam.stats.range || 1, width: gunBeam.stats.width || 1, gun: true };
    return b;
  }
  // 2026-11-21 (Laurent): the flashlight on the gun. b: { level 0..1 (battery), stats (CONFIG.flashlights.stats entry), pos, dir (camera space:
  // the lens on the gun model and the gun's forward) } or null (off). Same numbers as the head light (CONFIG.look.flashlight) x range and width.
  var gunTmp = null;
  function setGunBeam(b) {
    gunBeam = b && b.level > 0 ? { level: b.level, stats: b.stats || {} } : null;
    if (!gunFlash) return;
    if (!gunBeam) { gunFlash.intensity = 0; gunFlash.castShadow = false; return; }
    var F = L.flashlight, G = CONFIG.attachments.gunLight, g = gunBeam.stats;
    gunFlash.position.copy(b.pos);
    if (!gunTmp) gunTmp = new THREE.Vector3();
    gunFlash.target.position.copy(gunTmp.copy(b.dir).multiplyScalar(10).add(b.pos));
    var dist = F.distance * (g.range || 1);
    if (gunFlash.distance !== dist) { gunFlash.distance = dist; gunFlash.shadow.camera.far = dist; gunFlash.shadow.camera.updateProjectionMatrix(); }
    gunFlash.angle = Math.min(1.2, F.angle * (g.width || 1) * (F.glow || 1));
    gunFlash.color.setHex(g.colour !== undefined ? g.colour : F.colour);
    gunFlash.intensity = F.intensity * (G.intensityMul || 1) * gunBeam.level;
    gunFlash.castShadow = !!(G.shadows && F.shadows);
  }
  // Feedback Round 01 (R325, R326): called from the game's tick while playing; drains and dims the battery
  // mul: drain multiplier (Moth M3: Moths.drain(), x1 + 0.3 per Moth swarming you, R538)
  function battery(dt, mul) {
    batLevel = FlashRules.step(bat, dt, flashOn, L.flashlight.battery, null, mul);
    if (flash) applyFlash();
    if (!on) return;
    // R370b: a lit + Range light pushes the fog's far end back (x range, scaled by the battery level); it eases there and back
    // 2026-11-27 (R1784): a fog zone (Depot's Larva deck) sets its own near and far ends while you are in it; lights push from there
    var baseFar = fogZone ? fogZone.far : L.fogFar, baseNear = fogZone ? fogZone.near : L.fogNear;
    var g = gear || {}, lit = flashOn && batLevel > 0 && !g.nightVision, want = baseFar * (lit ? 1 + ((g.range || 1) - 1) * batLevel : 1);
    if (gunBeam) want = Math.max(want, baseFar * (1 + ((gunBeam.stats.range || 1) - 1) * gunBeam.level));
    if (scene.fog) scene.fog.near += (baseNear - scene.fog.near) * Math.min(1, dt * CONFIG.flashlights.fogRate); // 2026-11-21: a + Range light on the gun too
    fogFar += (want - fogFar) * Math.min(1, dt * CONFIG.flashlights.fogRate);
    if (scene.fog) scene.fog.far = fogFar;
  }
  var fogZone = null;
  function setFogZone(z) { fogZone = z || null; } // 2026-11-27: { near, far } or null (the map's own fog)
  function toggleFlash() { if (on && gear) setFlash(!flashOn); }

  // Weapon pass: the weapon and hands (CONFIG.weaponModels.layer) draw after the world with a fresh depth buffer,
  // so they sort among themselves but never go inside a wall. Every light also lights that layer; the weapon fill
  // light (R143) is on that layer only, so it never lights the world. Shadows are reused, not drawn again.
  var fillLight = null;
  function makeFill(WM) {
    if (fillLight) return;
    var F = WM.fill; fillLight = new THREE.PointLight(F.colour, F.intensity, F.distance, F.decay);
    fillLight.position.fromArray(F.offset); fillLight.layers.set(WM.layer); camera.add(fillLight);
  }
  // 2026-11-24 performance (the first flashlight toggle of a run built 5 + 2 shaders for the hands and the gun, 100 to 167 ms
  // frames): warmUp calls this for each light variant it sets. The weapon pass lights its layer with every light plus the fill
  // light, so its objects need their own shaders: compile() with the camera on that layer, every light on it, and only the
  // objects on that layer given their materials (the others' are taken off for the call and given back).
  // weaponLayerList(): once per warm-up (the scene walked once): puts every light on the layer, lists the objects not on it
  function weaponLayerList() {
    var WM = CONFIG.weaponModels; if (!WM || !WM.inGame) return null;
    makeFill(WM);
    var lay = new THREE.Layers(), off = [], n = 0; lay.set(WM.layer);
    scene.traverse(function (o) { if (o.isLight) o.layers.enable(WM.layer); if (!o.material) return; if (o.layers.test(lay)) n++; else off.push(o); });
    return { layer: WM.layer, off: off, n: n };
  }
  function compileWeaponLayer(wl) {
    if (!wl || !wl.n) return 0;
    var off = wl.off, mats = new Array(off.length), i;
    for (i = 0; i < off.length; i++) { mats[i] = off[i].material; off[i].material = null; }
    camera.layers.set(wl.layer);
    try { renderer.compile(scene, camera); } finally { camera.layers.set(0); for (i = 0; i < off.length; i++) off[i].material = mats[i]; }
    return wl.n;
  }
  function weaponPass() {
    var WM = CONFIG.weaponModels; if (!WM || !WM.inGame) return;
    makeFill(WM);
    // 2026-11-24: game.js render() puts the lights on the layer in Cull.updateWorld (and turns the scene's auto update off while it
    // draws); any other caller still gets the whole-scene walk (it cost Asclepius 16 ms a frame)
    if (scene.matrixWorldAutoUpdate) scene.traverse(function (o) { if (o.isLight) o.layers.enable(WM.layer); });
    var auto = renderer.autoClear, shadows = renderer.shadowMap.autoUpdate;
    renderer.autoClear = false; renderer.shadowMap.autoUpdate = false;
    renderer.clearDepth();
    camera.layers.set(WM.layer);
    var f0 = camera.fov, swap = wFov !== null && Math.abs(wFov - f0) > 0.01; // 2026-11-21: a zoomed world (Longsight), the gun at the ordinary aim field of view
    if (swap) { camera.fov = wFov; camera.updateProjectionMatrix(); }
    renderer.render(scene, camera);
    if (swap) { camera.fov = f0; camera.updateProjectionMatrix(); }
    camera.layers.set(0);
    renderer.autoClear = auto; renderer.shadowMap.autoUpdate = shadows;
  }
  var wFov = null, outlineOn = false, outlineMat = null, outlineSize = null, scopeK = 0, scopeZoom = 1;
  var scopeLow = 0;
  function setScope(k, zoom, low) { scopeK = k; scopeZoom = zoom; scopeLow = low || 0; } // low: the Lowlight Scope's lift 0..1 (2026-11-29)
  // 2026-11-21 (Laurent: a Longsight shows a big zoomed scope view, the rest of the screen stays as it is): the world is drawn again with a narrower
  // field of view into a square target, which is shown in a circle (CONFIG.attachments.scopeView.diameter of the screen height) with a black ring and a red
  // reticle over it; since 2026-11-21 (Laurent) the rest of the screen is black. All of it fades in as you aim. Only while a Longsight is aimed.
  // 2026-11-29 (the Lowlight Scope): while its window is drawn the base light is raised (CONFIG.attachments.lowlight ambient / hemi, as Night Vision does
  // for the whole frame) and the picture lifted; the lights go back at once, so only the window sees it
  function scopePass() {
    if (!(scopeK >= 0.02 && scopeZoom > 1)) return;
    var LL = scopeLow > 0 && CONFIG.attachments.lowlight, a0 = amb ? amb.intensity : 0, h0 = hemi ? hemi.intensity : 0;
    if (LL) { if (amb) amb.intensity = Math.max(a0, LL.ambient * scopeLow); if (hemi) hemi.intensity = Math.max(h0, LL.hemi * scopeLow); }
    ScopeView.draw(renderer, scene, camera, scopeK, scopeZoom, LL ? { amt: scopeLow, gain: LL.gain, gamma: LL.gamma, tint: LL.tint, grain: LL.grain, vignette: LL.vignette,
      reticle: LL.reticle, eyecup: LL.eyecup, edge: LL.edge, hot: LL.hotRange > 0 ? hotPass : null } : null);
    if (LL) { if (amb) amb.intensity = a0; if (hemi) hemi.intensity = h0; }
  }
  // 2026-11-29 (Laurent's night-scope reference): enemies glow white in the Lowlight Scope's window, as a hot body does in his picture. Drawn into the
  // window's target after the world, with the hostile models' meshes on the outline layer and a white matcap (light in the middle, greyer at the
  // edges), so they keep their shape; the world's depth is kept, so walls hide them. Only within CONFIG.attachments.lowlight.hotRange m.
  var hotMat = null;
  function tagHostiles(range, layer) {
    var r2 = range * range, any = false, cp = camera.position;
    for (var i = 0; i < scene.children.length; i++) {
      var c = scene.children[i]; if (!c.userData.hostile || !c.visible) continue;
      var dx = c.position.x - cp.x, dz = c.position.z - cp.z; if (dx * dx + dz * dz > r2) continue;
      c.traverse(function (m) { if (m.isMesh && !m.userData.olTag) { m.layers.enable(layer); m.userData.olTag = true; } });
      any = true;
    }
    return any;
  }
  function hotPass(cam) {
    var LL = CONFIG.attachments.lowlight, layer = CONFIG.attachments.outline.layer;
    if (!tagHostiles(LL.hotRange, layer)) return;
    if (!hotMat) {
      var cv = document.createElement('canvas'); cv.width = cv.height = 64; var c = cv.getContext('2d'), g = c.createRadialGradient(32, 32, 0, 32, 32, 32);
      g.addColorStop(0, '#ffffff'); g.addColorStop(0.6, '#e6e6e6'); g.addColorStop(1, '#8a8a8a'); c.fillStyle = g; c.fillRect(0, 0, 64, 64);
      hotMat = new THREE.MeshMatcapMaterial({ matcap: new THREE.CanvasTexture(cv), fog: false });
    }
    var shadows = renderer.shadowMap.autoUpdate; renderer.shadowMap.autoUpdate = false;
    cam.layers.set(layer); scene.overrideMaterial = hotMat;
    renderer.render(scene, cam);
    scene.overrideMaterial = null; cam.layers.set(0); renderer.shadowMap.autoUpdate = shadows;
  }
  function setWeaponFov(f) { wFov = f; }
  function setOutline(on) { outlineOn = !!on; }
  // 2026-11-21 (Laurent): the Apex Sight outlines enemies in orange while you aim through it. Every model that sets userData.hostile (Astropods, Pirates,
  // Centipedes, Roaches, Moths, Leeches) is a direct child of the scene; its meshes are put on a second layer, which a second pass draws with an
  // override material: the mesh pushed out along its normals on screen, back faces only. The depth buffer of the world pass is kept, so
  // walls and the enemy itself hide it everywhere but the rim.
  function outlinePass() {
    if (!outlineOn) return;
    var O = CONFIG.attachments.outline;
    if (!outlineMat) {
      outlineSize = new THREE.Vector2(1, 1);
      outlineMat = new THREE.MeshBasicMaterial({ color: O.colour, side: THREE.BackSide, fog: false, toneMapped: false });
      outlineMat.onBeforeCompile = function (sh) {
        sh.uniforms.olPx = { value: O.px }; sh.uniforms.olSize = { value: outlineSize };
        sh.vertexShader = sh.vertexShader.replace('void main() {', 'uniform float olPx;\nuniform vec2 olSize;\nvoid main() {')
          .replace('#include <project_vertex>', '#include <project_vertex>\n  vec2 olDir = (projectionMatrix * vec4(normalize(normalMatrix * normal), 0.0)).xy;\n  if (length(olDir) > 0.00001) gl_Position.xy += normalize(olDir) * olPx * 2.0 / olSize * gl_Position.w;');
      };
    }
    renderer.getDrawingBufferSize(outlineSize);
    if (!tagHostiles(O.range, O.layer)) return; // (2026-11-29: the tagging moved to tagHostiles, shared with the Lowlight Scope)
    var auto = renderer.autoClear, shadows = renderer.shadowMap.autoUpdate;
    renderer.autoClear = false; renderer.shadowMap.autoUpdate = false;
    camera.layers.set(O.layer); scene.overrideMaterial = outlineMat;
    renderer.render(scene, camera);
    scene.overrideMaterial = null; camera.layers.set(0);
    renderer.autoClear = auto; renderer.shadowMap.autoUpdate = shadows;
  }
  // F3 (v1.67): the other floor seen through a shaft's hole. { dx, dy (camera move to that floor), plane (THREE.Plane: keep
  // only that side), show, hide (floor groups) } or null. Drawn as a second pass into the same depth buffer, so the near
  // floor's walls hide it everywhere but through the hole; the floors are 1000 m apart, so nothing else of either shows.
  var portal = null;
  function setPortal(p) { portal = p; }
  function portalPass() {
    if (!portal) return;
    var auto = renderer.autoClear, cp = renderer.clippingPlanes;
    renderer.autoClear = false;
    if (portal.hide) portal.hide.visible = false;
    if (portal.show) portal.show.visible = true;
    camera.position.x += portal.dx; camera.position.y += portal.dy;
    if (!scene.matrixWorldAutoUpdate) camera.updateMatrixWorld(); // 2026-11-24: game.js render() works out places once, before the passes
    renderer.clippingPlanes = [portal.plane];
    renderer.render(scene, camera);
    renderer.clippingPlanes = cp;
    camera.position.x -= portal.dx; camera.position.y -= portal.dy; camera.updateMatrixWorld();
    if (portal.show) portal.show.visible = false;
    if (portal.hide) portal.hide.visible = true;
    renderer.autoClear = auto;
  }
  function render() {
    if (!on) { renderer.render(scene, camera); portalPass(); outlinePass(); weaponPass(); scopePass(); return; }
    if (nvAmt > 0 && nv) { // Night Vision: draw the frame into the target, then grey-white onto the screen
      var sz = renderer.getDrawingBufferSize(new THREE.Vector2());
      if (nv.rt.width !== sz.x || nv.rt.height !== sz.y) nv.rt.setSize(sz.x, sz.y);
      renderer.setRenderTarget(nv.rt);
      renderer.clear(); renderer.render(scene, camera); portalPass(); outlinePass(); weaponPass(); scopePass();
      renderer.setRenderTarget(null);
      renderer.clear(); renderer.render(nv.scene, nv.cam);
    } else {
      renderer.clear();
      renderer.render(scene, camera);
      portalPass();
      outlinePass();
      weaponPass();
      scopePass(); // 2026-11-28 (Laurent: the weapon showed through the black): the scope overlay goes over the weapon pass, so the gun never draws on top of it
    }
    if (grain.on) renderer.render(grain.scene, grain.cam);
  }

  // 2026-11-18 (Laurent: "intense dips in framerate when entering the corridors on the bottom floor of the Ring Station").
  // WebGL builds a shader and uploads a texture the first time something is drawn, and the camera only reaches
  // CONFIG.look.viewPastFog past the fog, so each new stretch of the map cost 100 to 950 ms on the frame it came in reach.
  // warmUp(groups, full) does that work once. full: draw the whole map unculled (every floor group shown), with and without
  // the flashlight's shadow and with and without the shaft's clipping plane (the variants the game switches between).
  // Always: upload every texture and build the shaders of hidden things too. Returns { ms, programs, textures }.
  // 2026-11-24 performance: renderer.compile() works a shader out for every object (132,000 on Asclepius, 0.4 s a call, six calls
  // at load and six at the run start) though they share a few hundred materials. Here only the first object of each kind is
  // left with its material (same material, object type, bones, instancing, vertex attributes and morphs, shadow flags), the
  // others are shown to compile() without one, then given it back: the same shaders get built.
  // 2026-11-26 load time: the list of objects shown to compile() without their material is worked out once per warm-up
  // (compileList) and used for all its compile() calls (it walked 132,000 objects and built a key for each, seven times a warm-up)
  function compileOnce(list) {
    var off = list || compileList();
    for (var i = 0; i < off.length; i += 2) off[i].material = null;
    try { renderer.compile(scene, camera); } finally { for (i = 0; i < off.length; i += 2) off[i].material = off[i + 1]; }
  }
  function compileList() {
    var seen = new Set(), off = [];
    scene.traverse(function (o) {
      var m = o.material; if (!m) return;
      var g = o.geometry, k = (Array.isArray(m) ? m.map(function (x) { return x.uuid; }).join(',') : m.uuid) + '|' + o.type + '|' + (o.isSkinnedMesh && o.skeleton ? o.skeleton.bones.length : '') +
        '|' + (o.isInstancedMesh ? (o.instanceColor ? 'ic' : 'i') : '') + '|' + o.castShadow + o.receiveShadow;
      if (g) {
        for (var a in g.attributes) k += '|' + a + g.attributes[a].itemSize;
        for (var ma in g.morphAttributes || {}) k += '|m' + ma + g.morphAttributes[ma].length;
        if (g.morphTargetsRelative) k += '|mr';
      }
      if (seen.has(k)) off.push(o, m); else seen.add(k);
    });
    return off;
  }
  var warmed = typeof WeakSet !== 'undefined' ? new WeakSet() : { has: function () { return false; }, add: function () {} }; // meshes a full warm-up drew
  // 2026-11-24 performance: three.js keys a shadow shader by the scene's light counts and a few material flags, so the shadow shaders
  // the warm-up built did not match the ones play needs (16 point lights in play, 15 in the warm-up): the first flashlight switch-on
  // built 1 to 3 (about 100 ms in the test browser). warmShadowNow() is called by game.js on the first frame of a run, in the real
  // light setup: it draws with the head light's shadow forced on (its light stays as it is, so nothing visible changes; the frame
  // is drawn again right after), each draw after a weapon pass (see inside), and with the gun light's shadow too, showing only one shadow caster of each kind
  // of shadow shader (shadowOnce: object type, bones, instancing, morphs, side, alpha cut-out maps, displacement, clipping).
  // CONFIG.look.warmShadows. skip: objects to leave alone.
  // one the shadow pass really draws (the light's shadow camera sees layer 0 only; a hidden material or an empty mesh draws nothing)
  function drawsShadow(o) {
    if (!(o.layers.mask & 1)) return false;
    var ms = Array.isArray(o.material) ? o.material : [o.material], g = o.geometry, n = g && (g.index ? g.index.count : g.attributes.position ? g.attributes.position.count : 0);
    if (!n || (g.drawRange && g.drawRange.count === 0) || (o.isInstancedMesh && o.count === 0)) return false;
    for (var i = 0; i < ms.length; i++) if (ms[i] && ms[i].visible !== false) return true;
    return false;
  }
  function shadowOnce(skip) {
    var sk = new Set(skip || []), seen = new Set(), shown = [], hidden = [], unculled = [];
    scene.traverse(function (o) {
      if (!(o.isMesh || o.isLine || o.isPoints || o.isSprite) || sk.has(o)) return;
      var rep = false;
      if (o.isMesh && o.castShadow && o.material && drawsShadow(o)) { // what a shadow shader depends on (three.js r149 WebGLShadowMap getDepthMaterial), not the material itself
        var ms = Array.isArray(o.material) ? o.material : [o.material], g = o.geometry, k = o.type + '|' + (o.isSkinnedMesh && o.skeleton ? o.skeleton.bones.length : '') + '|' + (o.isInstancedMesh ? 'i' : '') +
          '|' + (g && g.morphAttributes && g.morphAttributes.position ? g.morphAttributes.position.length : '') + (g && g.morphTargetsRelative ? 'r' : '');
        ms.forEach(function (m) { k += '|' + (m.shadowSide != null ? m.shadowSide : m.side) + ((m.map || m.alphaMap) && m.alphaTest > 0 ? (m.map ? 'M' : '') + (m.alphaMap ? 'A' : '') : '') +
          (m.displacementMap && m.displacementScale !== 0 ? 'D' : '') + (m.clipShadows && m.clippingPlanes && m.clippingPlanes.length ? 'c' + m.clippingPlanes.length : '') + (o.customDepthMaterial ? 'x' + o.customDepthMaterial.uuid : ''); });
        if (!seen.has(k)) { seen.add(k); rep = true; }
      }
      if (rep) { for (var p = o; p && p !== scene; p = p.parent) if (!p.visible) { p.visible = true; shown.push(p); } if (o.frustumCulled) { o.frustumCulled = false; unculled.push(o); } }
      else if (o.visible) { o.visible = false; hidden.push(o); }
    });
    try { renderer.render(scene, camera); } // unculled: drawn into the shadow even outside the light's cone
    finally { shown.forEach(function (o) { o.visible = false; }); hidden.forEach(function (o) { o.visible = true; }); unculled.forEach(function (o) { o.frustumCulled = true; }); }
    return seen.size;
  }
  // 2026-11-26 (performance part 9): one main-view draw in the play setup (no clipping plane) with one object per shader not yet
  // drawn. compile() builds a shader, but this Mac's graphics layer (ANGLE on Metal) finishes it on its first real draw, and the
  // warm-up's full draw has a clipping plane on: the first flashlight switch-on drew about 40 shaders for the first time
  // (a 130 ms main draw on The RIG). Called by warmShadowNow with the flashlight's shadow on, as on the switch-on frame.
  function drawOnce() { // one object per shader its materials have (a few hundred draws), so each shader of this light setup is drawn
    var drawnProgs = new Set(), shown = [], hidden = [], unculled = [], props = renderer.properties, cp = renderer.clippingPlanes, n = 0;
    scene.traverse(function (o) {
      if (!(o.isMesh || o.isLine || o.isPoints || o.isSprite)) return;
      var rep = false;
      if (o.layers.test(camera.layers) && o.material) {
        (Array.isArray(o.material) ? o.material : [o.material]).forEach(function (m) {
          var pr = m && m.visible !== false && props.get(m), pg = pr && pr.programs;
          if (pg) pg.forEach(function (p) { if (!drawnProgs.has(p)) { drawnProgs.add(p); rep = true; } });
        });
      }
      if (rep) { n++; for (var p = o; p && p !== scene; p = p.parent) if (!p.visible) { p.visible = true; shown.push(p); } if (o.frustumCulled) { o.frustumCulled = false; unculled.push(o); } }
      else if (o.visible) { o.visible = false; hidden.push(o); }
    });
    renderer.clippingPlanes = [];
    try { renderer.render(scene, camera); }
    finally { renderer.clippingPlanes = cp; shown.forEach(function (o) { o.visible = false; }); hidden.forEach(function (o) { o.visible = true; }); unculled.forEach(function (o) { o.frustumCulled = true; }); }
    return n;
  }
  function warmShadowNow() {
    if (!flash || !L.flashlight.shadows || CONFIG.look.warmShadows === false) return 0;
    var t0 = performance.now(), cs = flash.castShadow, gcs = gunFlash ? gunFlash.castShadow : false, G = CONFIG.attachments && CONFIG.attachments.gunLight, n = 0, au = scene.matrixWorldAutoUpdate;
    camera.updateMatrixWorld(); scene.matrixWorldAutoUpdate = false; // places as they are (the warm-up set them); only the shaders matter here
    // three.js r149 draws the shadow map before it gathers the frame's own lights, so a shadow shader is keyed by the lights of the
    // scene's previous draw: in play that is the weapon pass (every light plus its fill light). So each shadow draw here follows a
    // weapon pass, as in play: the switch-on frame (shadow off the frame before), then the frames after, then the gun light's shadow too.
    var WM = CONFIG.weaponModels, before = function () { if (WM && WM.inGame) weaponPass(); };
    try {
      if (gunFlash) gunFlash.castShadow = false;
      var first = CONFIG.look.warmFirstDraw !== false, d = 0, td = 0;
      flash.castShadow = false; before(); flash.castShadow = true; n = shadowOnce();
      before(); shadowOnce();
      td = performance.now(); if (first) d += drawOnce(); td = performance.now() - td;
      if (gunFlash && G && G.shadows) { gunFlash.castShadow = true; before(); shadowOnce(); before(); if (first) d += drawOnce(); }
    } finally { flash.castShadow = cs; if (gunFlash) gunFlash.castShadow = gcs; scene.matrixWorldAutoUpdate = au; }
    return { kinds: n, drawn: d, drawMs: Math.round(td || 0), ms: Math.round(performance.now() - t0) };
  }
  function warmUp(groups, full) {
    var t0 = performance.now(), seenTex = {};
    scene.traverse(function (o) {
      var ms = o.material ? (Array.isArray(o.material) ? o.material : [o.material]) : [];
      ms.forEach(function (m) {
        for (var k in m) { var v = m[k]; if (v && v.isTexture && !v.isRenderTargetTexture && !seenTex[v.uuid]) { seenTex[v.uuid] = 1; renderer.initTexture(v); } }
        if (m.uniforms) for (var u in m.uniforms) { var uv = m.uniforms[u] && m.uniforms[u].value; if (uv && uv.isTexture && !uv.isRenderTargetTexture && !seenTex[uv.uuid]) { seenTex[uv.uuid] = 1; renderer.initTexture(uv); } }
      });
    });
    if (full) {
      var culled = [], shown = [], far = camera.far, cs = flash ? flash.castShadow : false, fi = flash ? flash.intensity : 0;
      var cp = renderer.clippingPlanes, auto = renderer.autoClear, rt = renderer.getRenderTarget();
      scene.traverse(function (o) { if (o.frustumCulled) { o.frustumCulled = false; culled.push(o); } });
      // 2026-11-24 performance: a mesh drawn by an earlier warm-up is left out of the draw (its buffers are up; compile() below still
      // builds its shaders): the run start's warm-up drew the whole map again, 5.6 s on Asclepius, for the few things the run adds
      var old = [];
      scene.traverse(function (o) {
        if (!(o.isMesh || o.isLine || o.isPoints || o.isSprite)) return;
        if (!warmed.has(o)) { if (o.visible) warmed.add(o); return; } // a hidden one is not drawn now: the next warm-up tries it again
        if (o.visible && !o.children.length) { o.visible = false; old.push(o); }
      });
      (groups || []).forEach(function (g) { shown.push([g, g.visible]); g.visible = true; });
      camera.far = 1e5; camera.updateProjectionMatrix();
      var keepAll = new THREE.Plane(new THREE.Vector3(0, 1, 0), 1e5); // clips nothing: only the shader variant matters
      renderer.autoClear = true;
      var gcs = gunFlash ? gunFlash.castShadow : false, gi = gunFlash ? gunFlash.intensity : 0, first = true, empty = new THREE.Scene();
      var early = CONFIG.look.parallelShaders !== false; // 2026-11-26: shaders of every variant started before the full draw
      var offList = compileList(); // 2026-11-26: the same objects for every compile() of this warm-up (the scene does not change in it)
      var wl = CONFIG.look.warmWeapon !== false ? weaponLayerList() : null; // 2026-11-24: the hands' and gun's shaders for the weapon pass too
      [[true, false], [false, false], [true, true]].forEach(function (v) { // 2026-11-21: and with the gun's light casting a shadow too
        var sh = v[0];
        if (flash) { flash.castShadow = sh && L.flashlight.shadows; flash.intensity = sh ? 1 : fi; }
        if (gunFlash) { gunFlash.castShadow = v[1] && L.flashlight.shadows; gunFlash.intensity = v[1] ? 1 : gi; }
        [[keepAll], []].forEach(function (planes) {
          renderer.clippingPlanes = planes;
          // 2026-11-24 performance: the whole map is drawn once (every mesh's buffers go up, the shadow pass's shaders are built);
          // the other five variants only need their shaders: an empty draw sets the clipping state, then compile() builds the
          // shader of every material for these lights (drawing the map six times took Asclepius 9 s at load and again at the start)
          // 2026-11-26 load time: every variant's shaders are started first (compile() no longer waits on each with the patched
          // three.js), and the one full draw comes after, in the first variant's setup, so the browser builds them side by side
          if (first && !early) { renderer.render(scene, camera); first = false; }
          else { renderer.render(empty, camera); compileOnce(offList); }
          if (!planes.length && wl) compileWeaponLayer(wl); // the weapon pass draws with no clipping plane
        });
      });
      if (early) { // the full draw, in the first variant's setup (flashlight shadow on, clipping plane on)
        if (flash) { flash.castShadow = L.flashlight.shadows; flash.intensity = 1; }
        if (gunFlash) { gunFlash.castShadow = false; gunFlash.intensity = gi; }
        renderer.clippingPlanes = [keepAll];
        renderer.render(scene, camera);
      }
      if (flash) { flash.castShadow = cs; flash.intensity = fi; }
      if (gunFlash) { gunFlash.castShadow = gcs; gunFlash.intensity = gi; }
      renderer.clippingPlanes = cp; renderer.autoClear = auto; renderer.setRenderTarget(rt);
      camera.far = far; camera.updateProjectionMatrix();
      culled.forEach(function (o) { o.frustumCulled = true; });
      old.forEach(function (o) { o.visible = true; });
      shown.forEach(function (s) { s[0].visible = s[1]; });
    }
    compileOnce(full ? offList : null);
    var inf = renderer.info;
    return { ms: Math.round(performance.now() - t0), programs: inf.programs ? inf.programs.length : 0, textures: inf.memory.textures };
  }

  // 2026-11-28 stutter fix: Look.lamps() is read about five times a frame (Moths, Centipedes, Pirates, Roaches, lamp hum); 1,825
  // new objects each time on Asclepius was about 50 MB of garbage a second. The same array and objects now come back, their
  // fields written again on every call (callers read them, never keep or change them).
  var listArr = [], listOf = null;
  function list() {
    if (listOf !== lamps) { listOf = lamps; listArr = lamps.map(function () { return { id: null, space: null, kind: null, on: false, faulty: false, broken: false, level: 0, x: 0, y: 0, z: 0 }; }); }
    for (var i = 0; i < lamps.length; i++) {
      var lp = lamps[i], r = rolls[i] || {}, o = listArr[i], d = lp.def;
      o.id = d.id; o.space = d.space; o.kind = d.kind; o.on = !!r.on; o.faulty = !!r.faulty; o.broken = !!r.broken; o.level = levels[i]; o.x = d.x; o.y = d.y; o.z = d.z;
    }
    return listArr;
  }
  function info() {
    var l = list();
    return { enabled: on, lamps: l.length, off: l.filter(function (x) { return !x.on; }).length, faulty: l.filter(function (x) { return x.faulty; }).length, broken: l.filter(function (x) { return x.broken; }).length,
      pool: { ceiling: poolC.length, wall: poolW.length }, flashlight: flashOn, grain: !!(grain && grain.on), gear: gear, nightVision: +nvAmt.toFixed(3),
      gunBeam: gunFlash && gunBeam ? { level: +gunBeam.level.toFixed(3), distance: +gunFlash.distance.toFixed(2), angle: +gunFlash.angle.toFixed(3), intensity: +gunFlash.intensity.toFixed(3), shadow: gunFlash.castShadow,
        at: gunFlash.position.toArray().map(function (v) { return +v.toFixed(3); }), aim: gunFlash.target.position.toArray().map(function (v) { return +v.toFixed(2); }) } : null,
      beam: flash ? { distance: +flash.distance.toFixed(2), angle: +flash.angle.toFixed(3), intensity: +flash.intensity.toFixed(3) } : null, ambient: amb ? +amb.intensity.toFixed(3) : null, fogFar: +fogFar.toFixed(2), colour: flash ? flash.color.getHexString() : null };
  }
  function setGrain(v) { if (grain) grain.on = !!v; }
  var power = true; // brief v0.57: the floor's fusebox (the cycle 1 ship is one floor)
  var powerFn = null; // F2 (v1.67): fn(x) -> is the floor at x powered; null = power for all
  function pw(x) { return powerFn ? powerFn(x) : power; }
  function setPower(v, fn) { power = !!v; if (fn !== undefined) powerFn = fn; }

  return { setFogZone: setFogZone, init: init, reset: reset, update: update, render: render, setPortal: setPortal, setWeaponFov: setWeaponFov, setOutline: setOutline, setScope: setScope, warmUp: warmUp, warmShadowNow: warmShadowNow, toggleFlash: toggleFlash, setFlash: setFlash, setGunBeam: setGunBeam, setGear: setGear, gear: function () { return gear; }, beam: beam, fogFar: function () { return fogFar; },
    flashOn: function () { return flashOn; },
    beams: function () { return [flash, gunFlash]; }, // 2026-11-29 (underwater-fx.js): the head and gun spot lights, read for the beam's haze under the water
    // 2026-11-27 (Fear Factor): is a flashlight giving light now, the head light (helmet or TACTICAL slot) or the gun's? nv: Night Vision counts too
    lit: function (nv) { return !!(flashOn && batLevel > 0 && gear && (nv || !gear.nightVision)) || !!gunBeam; }, battery: battery, charge: function (v) { if (v !== undefined) bat.charge = Math.max(0, Math.min(1, v)); return { charge: +bat.charge.toFixed(4), level: +batLevel.toFixed(3) }; }, lamps: list, failLamp: failLamp, shootLamps: shootLamps, breakLamp: breakLamp, info: info, setGrain: setGrain, setPower: setPower, enabled: function () { return on; } };
})();
