// Fire patch (lingering fire left by the Cutting Torch and the Furnace): two look options (3D Assets, 2026-11-11).
// Laurent: the fire must not blind the player or hide Astropods behind it, so flames are short, faint (additive, low
// opacity), with no point lights and no glare, and the game can dim a patch with `fade` when the camera is in or near it.
//
// FireModel.make({ surface: 'floor' | 'wall', option: 'A' | 'B', seed: n }) -> THREE.Group, built at radius 1
// (the caller scales the group by the patch radius).
//   floor: the patch lies in the XZ plane at y = 0, flames rise along +y.
//   wall:  the patch lies in the XY plane at z = 0 (wall face, normal +z toward the room), flames rise along +y and hug
//          the wall (shallow in +z), a little taller and narrower than on the floor, centred around y = 0.
// FireModel.animate(group, t, { life: 0..1 (1 = fresh, 0 = burnt out), fade: 0..1 (1 = normal) }): flicker, sway,
//   licking tips, base pulse, shrink and dim with life, embers only near life 0. No allocations per frame.
// FireModel.nearFade(distance, radius) -> 0..1: a suggested `fade` from the camera's distance to the patch centre.
// FireModel.tris(group) -> triangle count. FireModel.reset() rebuilds the shared textures and materials (after
//   changing FireModel.defaults.colours). FireModel.dispose(group) frees the group's two material clones.
// Options:
//   A  flame tongues: three crossed quads per tongue with a soft canvas gradient texture.
//   B  faceted low-poly flames: thin bent four-sided spikes, flat vertex colours per facet (HL2-era stylised).
//   C  fluid fire (2026-11-26): noise-shader sheets, one rolling body of flame that tears into tongues at the top, over a
//      burning pool disc that flows and turns to embers (see D.C and makeC below). Own ShaderMaterials per patch (one
//      program for all of them); F.mats lists them.
// Shared: one flame texture, one base texture, one geometry per kind, one template material per kind. Each group
// clones the flame and base materials once (per-patch opacity and tint); the clones share the textures and shaders.
var FireModel = (function () {
  var PI = Math.PI;

  // ---- Tunable numbers (the game's CONFIG may override these later) ----
  var D = {
    count: 8,                 // flame tongues per patch (about 6 to 10)
    countJitter: 1,           // +- random tongues per patch (seeded)
    height: 0.46,             // floor tongue height at radius 1 (m); the tallest tongues reach about 0.6 with flicker
    heightJitter: 0.14,       // +- random height per tongue
    width: 0.36,              // tongue width at radius 1 (m)
    widthJitter: 0.09,        // +- random width per tongue
    widthB: 0.6,              // option B spikes are this much thinner than the A tongues
    spread: 0.68,             // floor: tongues placed within this fraction of the radius
    centreTaller: 0.35,       // tongues near the centre are up to this much taller (0 = flat)
    wall: {
      heightMul: 1.25,        // wall flames are a little taller...
      widthMul: 0.85,         // ...and a little narrower
      spreadX: 0.6,           // horizontal spread (fraction of the radius)
      spreadY: 0.35,          // vertical spread of the tongue bases
      baseY: -0.3,            // tongue bases sit around this height, so the flames are centred on y = 0
      depth: 0.3,             // depth scale in +z (flames hug the wall)
      lift: 0.03,             // tongues start this far off the wall face
      baseScaleY: 1.15        // the scorch disc is a little taller than wide on the wall
    },
    opacity: 0.42,            // peak flame opacity per layer (keep 0.35 to 0.5: never blinding)
    baseOpacity: 0.34,        // glow disc opacity when fresh
    emberOpacity: 0.2,        // glow disc opacity when only embers are left
    flickerSpeed: 1.0,        // multiplier on every flicker frequency
    flickerHeight: 0.2,       // height wobble (fraction)
    flickerWidth: 0.12,       // width wobble (fraction)
    sway: 0.12,               // sway angle (radians)
    lick: 0.35,               // extra height of an occasional upward lick (fraction)
    opacityFlicker: 0.08,     // overall opacity shimmer (fraction)
    basePulse: 0.18,          // glow disc pulse (fraction)
    basePulseSpeed: 2.2,      // glow disc pulse speed (rad/s)
    emberLife: 0.1,           // below this life only embers are left (no tongues)
    minLifeHeight: 0.3,       // tongue height multiplier just before the embers stage
    dieSpread: 0.5,           // tongues go out one by one: each has a random cut-off in [0, dieSpread] of life
    lift: 0.012,              // floor: glow disc lift above the floor (avoids z-fighting)
    baseSegments: 14,         // glow disc segments (= triangles)
    colours: {
      base: 0x9a1806,         // flame root: deep red
      mid: 0xff5a0c,          // flame body: orange
      tip: 0xffd04a,          // flame tips: yellow
      glow: 0xff5414,         // glow disc centre
      ember: 0xff3a0a,        // ember specks on the disc
      emberTint: [1.0, 0.42, 0.3] // disc colour multiplier when only embers are left (r, g, b)
    }
  };

  // ---- Seeded random ----
  function rng(seed) {
    var s = (seed >>> 0) || 1;
    return function () { s = (s + 0x6D2B79F5) | 0; var t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  }
  function rgb(hex) { return [((hex >> 16) & 255) / 255, ((hex >> 8) & 255) / 255, (hex & 255) / 255]; }
  function mix(a, b, k) { return [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k]; }
  function ramp(v) { var C = D.colours; return v < 0.5 ? mix(rgb(C.base), rgb(C.mid), v * 2) : mix(rgb(C.mid), rgb(C.tip), (v - 0.5) * 2); }
  function clamp01(x) { return x < 0 ? 0 : x > 1 ? 1 : x; }

  // ---- Shared resources (built on the first make) ----
  var R = null;
  function flameTexture() {
    // A soft teardrop: wide round root, narrow tip, colour ramp red -> orange -> yellow, brighter core
    var w = 32, h = 64, c = document.createElement('canvas'); c.width = w; c.height = h;
    var ctx = c.getContext('2d'), img = ctx.createImageData(w, h), d = img.data;
    for (var y = 0; y < h; y++) {
      var v = 1 - (y + 0.5) / h;                                   // 0 at the root, 1 at the tip
      var half = 0.5 * Math.pow(Math.sin(PI * Math.min(1, v * 0.95 + 0.18)), 0.6) * (1 - v * 0.35);
      var col = ramp(Math.min(1, v * 1.25));
      for (var x = 0; x < w; x++) {
        var u = Math.abs((x + 0.5) / w - 0.5), e = half > 0 ? 1 - u / half : 0;
        var a = clamp01(e * 1.6) * clamp01(v * 6) * (1 - v * 0.35); // soft edges, faded root, slightly faded tip
        var core = clamp01(e * 2 - 1) * (1 - v) * 0.5, i = (y * w + x) * 4;
        d[i] = Math.min(255, (col[0] + core) * 255); d[i + 1] = Math.min(255, (col[1] + core * 0.8) * 255);
        d[i + 2] = Math.min(255, (col[2] + core * 0.4) * 255); d[i + 3] = a * a * (3 - 2 * a) * 255;
      }
    }
    ctx.putImageData(img, 0, 0);
    var t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping; return t;
  }
  function baseTexture() {
    // Scorch glow: a soft orange centre fading out, with a ring of ember specks (fixed pattern, rotated per patch)
    var s = 128, c = document.createElement('canvas'); c.width = c.height = s;
    var ctx = c.getContext('2d'), C = D.colours, g = rgb(C.glow), e = rgb(C.ember);
    function css(a, k) { return 'rgba(' + (a[0] * 255 | 0) + ',' + (a[1] * 255 | 0) + ',' + (a[2] * 255 | 0) + ',' + k + ')'; }
    var grad = ctx.createRadialGradient(s / 2, s / 2, 0, s / 2, s / 2, s / 2);
    grad.addColorStop(0, css(g, 0.75)); grad.addColorStop(0.45, css(g, 0.42)); grad.addColorStop(0.8, css(e, 0.12)); grad.addColorStop(1, css(e, 0));
    ctx.fillStyle = grad; ctx.fillRect(0, 0, s, s);
    var r = rng(7);
    for (var i = 0; i < 70; i++) {
      var a = r() * PI * 2, d = Math.sqrt(r()) * s * 0.42, sz = 0.5 + r() * 1.1;
      ctx.fillStyle = css(r() < 0.25 ? rgb(C.tip) : e, 0.3 + r() * 0.5);
      ctx.beginPath(); ctx.arc(s / 2 + Math.cos(a) * d, s / 2 + Math.sin(a) * d, sz, 0, PI * 2); ctx.fill();
    }
    return new THREE.CanvasTexture(c);
  }
  function quadsGeometry() {
    // Option A tongue: three vertical quads crossed at 60 degrees, 1 wide, 1 tall, root at y = 0 (6 triangles)
    var pos = [], uv = [], idx = [];
    for (var k = 0; k < 3; k++) {
      var a = k * PI / 3, cx = Math.cos(a) * 0.5, cz = -Math.sin(a) * 0.5, b = k * 4;
      pos.push(-cx, 0, -cz, cx, 0, cz, cx, 1, cz, -cx, 1, -cz); uv.push(0, 0, 1, 0, 1, 1, 0, 1);
      idx.push(b, b + 1, b + 2, b, b + 2, b + 3);
    }
    var g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    g.setIndex(idx); return g;
  }
  function spikeGeometry() {
    // Option B tongue: a four-sided spike with one kink (root ring, offset mid ring, bent tip), 1 wide, 1 tall,
    // non-indexed with flat colours per facet (12 triangles)
    var N = 4, root = [], mid = [], tip = [0.16, 1, 0.04], pos = [], col = [];
    for (var i = 0; i < N; i++) {
      var a = (i + 0.5) / N * PI * 2;
      root.push([Math.cos(a) * 0.5, 0, Math.sin(a) * 0.5]);
      mid.push([0.07 + Math.cos(a) * 0.26, 0.48, Math.sin(a) * 0.26]);
    }
    var cRoot = ramp(0.05), cMid = ramp(0.55), cTip = ramp(1);
    function tri(p, q, r, c, shade) { [p, q, r].forEach(function (v, j) { pos.push(v[0], v[1], v[2]); var cc = c[j]; col.push(cc[0] * shade, cc[1] * shade, cc[2] * shade); }); }
    for (i = 0; i < N; i++) {
      var j = (i + 1) % N, sh = [1.0, 0.72, 0.88, 0.6][i];               // facet shading (no lights: baked)
      tri(root[i], root[j], mid[j], [cRoot, cRoot, cMid], sh);
      tri(root[i], mid[j], mid[i], [cRoot, cMid, cMid], sh);
      tri(mid[i], mid[j], tip, [cMid, cMid, cTip], sh * 1.05);
    }
    var g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    return g;
  }
  // 2026-11-21 (the Plasma Welder's blue fire): opts.palette = a key of PALETTES; its own textures and materials, built once
  var PALETTES = { blue: { base: 0x0a2a9a, mid: 0x2a74ff, tip: 0xb8e4ff, glow: 0x2a6cff, ember: 0x1a50ff, emberTint: [0.35, 0.5, 1.0] } }, RS = {};
  function shared(pal) {
    if (pal && PALETTES[pal]) {
      if (RS[pal]) return RS[pal];
      var keep = D.colours, keepR = R; D.colours = Object.assign({}, keep, PALETTES[pal]); R = null;
      try { RS[pal] = shared(); } finally { D.colours = keep; R = keepR; }
      return RS[pal];
    }
    if (R) return R;
    var common = { transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: true, side: THREE.DoubleSide };
    var flameTex = flameTexture(), baseTex = baseTexture();
    var disc = new THREE.CircleGeometry(1, D.baseSegments);
    R = {
      flameTex: flameTex, baseTex: baseTex,
      matA: new THREE.MeshBasicMaterial(Object.assign({ map: flameTex, opacity: D.opacity }, common)),
      matB: new THREE.MeshBasicMaterial(Object.assign({ vertexColors: true, opacity: D.opacity }, common)),
      matBase: new THREE.MeshBasicMaterial(Object.assign({ map: baseTex, opacity: D.baseOpacity, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }, common)),
      geoA: quadsGeometry(), geoB: spikeGeometry(),
      discFloor: disc.clone().rotateX(-PI / 2), discWall: disc
    };
    return R;
  }

  // ---- Option C: fluid fire (2026-11-26, Laurent: "much more like a fluid fire than candle flames") ----
  // One rolling body of flame per sheet instead of separate tongues: a shader scrolls domain-warped noise up the sheet, so
  // the flame flows, curls and tears off into tongues at the top; a burning pool disc under it flows the same way and
  // turns to ember specks as the patch dies. Floor: camera-facing (upright) sheets, a main body and side lobes, their foot
  // a little under the floor so the floor cuts it clean. Wall: flat sheets on the wall face. Additive, no lights.
  D.C = {
    height: 1.15,             // floor main sheet height at radius 1 (m); the noise eats the top, the flame reads about 0.6 to 0.9
    width: 1.75,              // floor main sheet width at radius 1 (m)
    lobes: 2,                 // side lobes per floor patch (smaller sheets off the centre, so the fire has depth from any side)
    lobeHeight: 0.8,          // lobe height at radius 1 (m), +- 15% seeded
    lobeWidth: 1.15,          // lobe width at radius 1 (m)
    lobeSpread: 0.42,         // lobe distance from the centre (fraction of the radius), +- 30% seeded
    sink: 0.02,               // floor sheets start this far under the floor (at radius 1)
    wall: { sheets: 2, height: 2.0, width: 1.4, baseY: -0.78, lift: 0.04, gap: 0.035, poolScale: 0.7, poolOpacity: 0.3, poolY: -0.3, baseScaleY: 1.15 }, // wall pool: size and opacity share (a scorch glow, not a pool)
    root: 0.2,                // floor sheets: height share over which the root fades into the pool (wall sheets: 0.22)
    tip: 0xffa83a,            // flame tip colour for C (the orange palette; D.colours.tip's yellow sums to lemon-green where sheets overlap)
    opacity: 0.52,            // peak alpha per sheet (additive: the fire never hides what is behind it)
    poolOpacity: 0.55,        // burning pool disc when fresh
    emberOpacity: 0.45,       // pool disc when only embers are left
    speed: 1.0,               // flow speed multiplier
    scale: [2.4, 1.9],        // noise cells across and up a sheet (bigger = busier, smaller tongues)
    warp: 1.7,                // how much the flow curls (domain warp)
    lick: 0.34,               // how far the upper part sways sideways with the flow
    breakup: 1.0,             // how hard the noise tears the body into tongues
    core: 0.4,                // white-hot core at the root (0 = none)
    minLifeHeight: 0.35,      // sheet height multiplier just before the embers stage
    timeWrap: 240             // s: the flow clock wraps (keeps the noise precise over a long raid)
  };
  var NOISE_GLSL = [
    'float fhash(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }',
    'float fnoise(vec2 p) { vec2 i = floor(p), f = fract(p); vec2 u = f * f * (3.0 - 2.0 * f);',
    '  return mix(mix(fhash(i), fhash(i + vec2(1.0, 0.0)), u.x), mix(fhash(i + vec2(0.0, 1.0)), fhash(i + vec2(1.0, 1.0)), u.x), u.y); }',
    'float ffbm(vec2 p) { float v = 0.0, a = 0.5; for (int i = 0; i < 4; i++) { v += a * fnoise(p); p = p * 2.03 + vec2(1.7, 9.2); a *= 0.5; } return v; }',
    'float ffbm3(vec2 p) { float v = 0.0, a = 0.5; for (int i = 0; i < 3; i++) { v += a * fnoise(p); p = p * 2.07 + vec2(4.1, 2.3); a *= 0.5; } return v; }',
    // Additive fire fades to nothing in fog (mixing toward the fog colour would add light)
    '#ifdef USE_FOG', 'uniform vec3 fogColor; uniform float fogNear; uniform float fogFar;', '#ifdef FOG_EXP2', 'uniform float fogDensity;', '#endif', '#endif',
    'varying float vFogDepth;',
    'float fogOut() {', '#ifdef USE_FOG', '#ifdef FOG_EXP2', '  return 1.0 - exp(-fogDensity * fogDensity * vFogDepth * vFogDepth);', '#else',
    '  return smoothstep(fogNear, fogFar, vFogDepth);', '#endif', '#else', '  return 0.0;', '#endif', '}',
    'vec3 framp(float k) { vec3 c = mix(uBase, uMid, smoothstep(0.0, 0.42, k)); return mix(c, uTip, smoothstep(0.42, 0.95, k)); }'
  ].join('\n');
  var VS_C = [
    'uniform float uBill;',             // 1: upright billboard turned to the camera (floor sheets); 0: as modelled (wall, pool)
    'varying vec2 vUv; varying float vFogDepth;',
    'void main() {',
    '  vUv = uv; vec4 wp;',
    '  if (uBill > 0.5) {',
    '    vec3 c = (modelMatrix * vec4(0.0, 0.0, 0.0, 1.0)).xyz;',
    '    vec3 to = cameraPosition - c; to.y = 0.0; to += vec3(0.0001, 0.0, 0.0);',
    '    vec3 right = normalize(vec3(to.z, 0.0, -to.x));',
    '    wp = vec4(c + right * position.x * length(modelMatrix[0].xyz) + vec3(0.0, position.y * length(modelMatrix[1].xyz), 0.0), 1.0);',
    '  } else wp = modelMatrix * vec4(position, 1.0);',
    '  vec4 mv = viewMatrix * wp; vFogDepth = -mv.z; gl_Position = projectionMatrix * mv;',
    '}'
  ].join('\n');
  var FS_SHEET = [
    'uniform float uTime; uniform float uLife; uniform float uHeat; uniform float uAlpha; uniform float uSeed; uniform float uRoot;',
    'uniform vec3 uBase; uniform vec3 uMid; uniform vec3 uTip;',
    'uniform vec2 uScale; uniform float uWarp; uniform float uLick; uniform float uBreak; uniform float uCore;',
    'varying vec2 vUv;',
    NOISE_GLSL,
    'void main() {',
    '  float y = vUv.y, t = uTime + uSeed * 37.0;',
    '  vec2 p = vUv * uScale + uSeed * 11.0;',
    '  vec2 q = vec2(ffbm3(p * 0.7 + vec2(0.0, -t * 1.1)), ffbm3(p * 0.7 + vec2(5.2, -t * 0.85)));', // the slow curl of the flow
    '  float n = ffbm(p + uWarp * q + vec2(0.0, -t * 2.3));',                                     // the fast rise
    '  float xs = vUv.x + (q.x - 0.5) * uLick * y + (n - 0.5) * 0.25 * y;',                       // the upper part sways and curls
    '  float side = smoothstep(0.02, 0.26, xs) * smoothstep(0.98, 0.74, xs);',                     // soft sides
    '  float cx = 1.0 - abs(xs - 0.5) * 2.0;',
    '  float peaks = ffbm3(vec2(xs * uScale.x * 1.4 + uSeed * 9.0, t * 0.55));',                   // tongue heights along the width, shifting
    '  float top = (0.26 + 0.9 * smoothstep(0.3, 0.72, peaks)) * (0.6 + 0.4 * cx) * side * (0.8 + 0.2 * uLife);', // where the flame ends at this x: a few tall licks
    '  float I = (top - y) * 2.4 - (n - 0.45) * uBreak * (0.35 + 1.1 * y);',
    '  I *= smoothstep(0.0, uRoot, y + (n - 0.5) * uRoot * 0.8) * side;',                          // a ragged, soft root
    '  float a = smoothstep(0.04, 0.32, I);',
    '  if (a < 0.003) discard;',
    '  float s = ffbm3(vec2(xs * 3.0, y * 1.2) * uScale + vec2(0.0, -t * 3.1));',                  // fast inner streaks
    '  float k = clamp(I * 1.05 + (0.5 - n) * 0.6 + (s - 0.5) * 0.5, 0.0, 1.0) * smoothstep(0.0, 0.45, I);', // hotter and cooler streaks; the fringe stays deep red
    '  k *= 0.3 + 0.7 * uHeat;',                                                                       // dimmed or dying fire burns redder (faint yellow greys out)
    '  vec3 col = framp(k) * (0.8 + 0.45 * s) + uTip * smoothstep(0.8, 1.3, I) * uCore * uHeat;',
    '  gl_FragColor = vec4(col, a * uAlpha * (1.0 - fogOut()));',
    '}'
  ].join('\n');
  var FS_POOL = [
    'uniform float uTime; uniform float uLife; uniform float uAlpha; uniform float uSeed;',
    'uniform vec3 uBase; uniform vec3 uMid; uniform vec3 uTip; uniform vec3 uTint;',
    'varying vec2 vUv;',
    NOISE_GLSL,
    'void main() {',
    '  vec2 c = (vUv - 0.5) * 2.0; float r = length(c), t = uTime + uSeed * 37.0;',
    '  vec2 p = c * 2.2 + uSeed * 7.0;',
    '  vec2 q = vec2(ffbm3(p + vec2(t * 0.35, -t * 0.25)), ffbm3(p + vec2(-t * 0.3, t * 0.4) + 3.1));',
    '  float n = ffbm3(p * 1.2 + q * 1.8 + vec2(0.0, -t * 0.7));',
    '  float edge = 1.0 - smoothstep(0.42, 1.0, r + (q.x - 0.5) * 0.55);',
    '  float glow = edge * (0.25 + 0.95 * n) * (0.25 + 0.75 * uLife);',
    '  float e = fnoise(c * 24.0 + uSeed * 50.0);',                                                // ember specks
    '  e = smoothstep(0.8, 0.93, e) * (0.65 + 0.35 * sin(t * 5.0 + e * 60.0)) * (1.0 - smoothstep(0.55, 0.95, r));',
    '  float emb = e * (0.12 + 0.88 * (1.0 - uLife));',
    '  vec3 col = framp(min(glow * glow * 1.2, 0.6)) * uTint + uMid * emb * 0.8;',                 // no yellow in the pool (it greys out on lit walls)
    '  float a = clamp(glow + emb * 0.9, 0.0, 1.0) * uAlpha * (1.0 - fogOut());',
    '  if (a < 0.003) discard;',
    '  gl_FragColor = vec4(col, a);',
    '}'
  ].join('\n');
  var RC = null, RCS = {};   // option C: shared geometry and fog uniforms; per-palette colour uniforms
  function sharedC(pal) {
    if (!RC) {
      RC = { sheet: new THREE.PlaneGeometry(1, 1).translate(0, 0.5, 0), discWall: new THREE.CircleGeometry(1, 24),
        fog: { fogColor: { value: new THREE.Color() }, fogNear: { value: 1 }, fogFar: { value: 1000 }, fogDensity: { value: 0 } } };
      RC.discFloor = RC.discWall.clone().rotateX(-PI / 2);
    }
    var key = pal && PALETTES[pal] ? pal : '', cs = RCS[key];
    if (!cs) {
      var C = key ? Object.assign({}, D.colours, PALETTES[key]) : D.colours;
      cs = RCS[key] = { uBase: { value: new THREE.Color(C.base) }, uMid: { value: new THREE.Color(C.mid) }, uTip: { value: new THREE.Color(key ? C.tip : D.C.tip || C.tip) },
        tint: C.emberTint };
    }
    return { geo: RC, col: cs };
  }
  function makeC(opts, wall, r) {
    var C = D.C, S = sharedC(opts.palette), group = new THREE.Group(), U = { uTime: { value: 0 }, uLife: { value: 1 }, uHeat: { value: 1 } }, mats = [];
    group.name = 'fire-' + (wall ? 'wall' : 'floor') + '-C';
    function mat(fs, own) {
      var u = Object.assign({}, S.geo.fog, U, { uBase: S.col.uBase, uMid: S.col.uMid, uTip: S.col.uTip, uAlpha: { value: 1 }, uSeed: { value: r() } }, own);
      var m = new THREE.ShaderMaterial({ uniforms: u, vertexShader: VS_C, fragmentShader: fs, transparent: true, depthWrite: false,
        blending: THREE.AdditiveBlending, side: THREE.DoubleSide, fog: true });
      mats.push(m); return m;
    }
    function sheetMat(bill, root) {
      return mat(FS_SHEET, { uBill: { value: bill }, uRoot: { value: root }, uScale: { value: new THREE.Vector2(C.scale[0], C.scale[1]) },
        uWarp: { value: C.warp }, uLick: { value: C.lick }, uBreak: { value: C.breakup }, uCore: { value: C.core } });
    }
    // Burning pool (the old glow disc's place)
    var poolMat = mat(FS_POOL, { uBill: { value: 0 }, uTint: { value: new THREE.Color(1, 1, 1) } });
    var pool = new THREE.Mesh(wall ? S.geo.discWall : S.geo.discFloor, poolMat);
    if (wall) { pool.position.set(0, C.wall.poolY, 0.004); pool.rotation.z = r() * PI * 2; pool.scale.set(C.wall.poolScale, C.wall.poolScale * C.wall.baseScaleY, 1); }
    else { pool.position.y = D.lift; pool.rotation.y = r() * PI * 2; }
    pool.renderOrder = 1; group.add(pool);
    var sheets = [];
    function add(m, w, h, cut) { m.renderOrder = 2; group.add(m); sheets.push({ mesh: m, w: w, h: h, cut: cut, ph: r() * PI * 2 }); }
    if (wall) {
      var Wc = C.wall;
      for (var i = 0; i < Wc.sheets; i++) {
        var k = i === 0 ? 1 : 0.78 + r() * 0.12, m = new THREE.Mesh(S.geo.sheet, sheetMat(0, 0.22));
        m.position.set(i === 0 ? 0 : (r() - 0.5) * 0.5, Wc.baseY + (i === 0 ? 0 : 0.08), Wc.lift + i * Wc.gap);
        add(m, Wc.width * k, Wc.height * k, i === 0 ? 0 : r() * D.dieSpread);
      }
    } else {
      add(new THREE.Mesh(S.geo.sheet, sheetMat(1, C.root)), C.width, C.height, 0);
      sheets[0].mesh.position.y = -C.sink;
      var a0 = r() * PI * 2;
      for (var j = 0; j < C.lobes; j++) {
        var a = a0 + (j + (r() - 0.5) * 0.5) / C.lobes * PI * 2, d = C.lobeSpread * (0.7 + r() * 0.6), lm = new THREE.Mesh(S.geo.sheet, sheetMat(1, C.root));
        lm.position.set(Math.cos(a) * d, -C.sink, Math.sin(a) * d);
        add(lm, C.lobeWidth * (0.85 + r() * 0.3), C.lobeHeight * (0.85 + r() * 0.3), r() * D.dieSpread);
      }
    }
    group.userData.fire = { surface: wall ? 'wall' : 'floor', option: 'C', tongues: sheets, mats: mats, U: U, poolMat: poolMat, tint: S.col.tint,
      flameMat: sheets[0].mesh.material, baseMat: poolMat };
    animate(group, 0, { life: 1, fade: 1 });
    return group;
  }
  function animateC(F, t, life, fade) {
    var C = D.C, lifeK = clamp01((life - D.emberLife) / (1 - D.emberLife)), hLife = C.minLifeHeight + (1 - C.minLifeHeight) * lifeK;
    F.U.uTime.value = (t * C.speed) % C.timeWrap; F.U.uLife.value = lifeK; F.U.uHeat.value = fade * (0.55 + 0.45 * lifeK);
    for (var i = 0; i < F.tongues.length; i++) {
      var u = F.tongues[i], m = u.mesh;
      var alive = lifeK <= 0 ? 0 : clamp01((lifeK - u.cut) / 0.2 + (u.cut === 0 ? 0.5 : 0));
      if (alive <= 0.001) { m.visible = false; continue; }
      m.visible = true;
      var breathe = 1 + 0.06 * Math.sin(t * 2.7 + u.ph) + 0.03 * Math.sin(t * 6.1 + u.ph * 2.3);
      m.scale.set(u.w * (0.7 + 0.3 * alive), u.h * hLife * (0.55 + 0.45 * alive) * breathe, 1);
      m.material.uniforms.uAlpha.value = C.opacity * fade * (0.6 + 0.4 * lifeK) * alive;
    }
    var emberOut = clamp01(life * 40);
    F.poolMat.uniforms.uAlpha.value = (C.emberOpacity + (C.poolOpacity - C.emberOpacity) * lifeK) * fade * emberOut * (F.surface === 'wall' ? C.wall.poolOpacity : 1);
    var et = F.tint || D.colours.emberTint;
    F.poolMat.uniforms.uTint.value.setRGB(et[0] + (1 - et[0]) * lifeK, et[1] + (1 - et[1]) * lifeK, et[2] + (1 - et[2]) * lifeK);
  }

  // ---- Build ----
  function make(opts) {
    opts = opts || {};
    if (opts.option === 'C') return makeC(opts, opts.surface === 'wall', rng((opts.seed | 0) * 2654435761 + 12345));
    var S = shared(opts.palette), wall = opts.surface === 'wall', B = opts.option === 'B', r = rng((opts.seed | 0) * 2654435761 + 12345), W = D.wall;
    var group = new THREE.Group(); group.name = 'fire-' + (wall ? 'wall' : 'floor') + '-' + (B ? 'B' : 'A');
    var flameMat = (B ? S.matB : S.matA).clone(), baseMat = S.matBase.clone();
    // Glow disc
    var base = new THREE.Mesh(wall ? S.discWall : S.discFloor, baseMat);
    if (wall) { base.position.z = 0.004; base.rotation.z = r() * PI * 2; base.scale.set(1, W.baseScaleY, 1); }
    else { base.position.y = D.lift; base.rotation.y = r() * PI * 2; }
    base.renderOrder = 1; group.add(base);
    // Tongues (seeded placement: roughly even angles with jitter, sqrt radius for an even spread)
    var n = Math.max(1, Math.round(D.count + (r() * 2 - 1) * D.countJitter)), tongues = [], a0 = r() * PI * 2;
    for (var i = 0; i < n; i++) {
      var a = a0 + (i + (r() - 0.5) * 0.7) / n * PI * 2, d = Math.sqrt(0.08 + r() * 0.92);
      var h = D.height + (r() * 2 - 1) * D.heightJitter, w = (D.width + (r() * 2 - 1) * D.widthJitter) * (B ? D.widthB : 1);
      var m = new THREE.Mesh(B ? S.geoB : S.geoA, flameMat);
      if (wall) {
        m.position.set(Math.cos(a) * d * W.spreadX, W.baseY + Math.sin(a) * d * W.spreadY, W.lift);
        h *= W.heightMul * (1 + D.centreTaller * (1 - Math.abs(Math.cos(a) * d))); w *= W.widthMul;
      } else {
        m.position.set(Math.cos(a) * d * D.spread, 0, Math.sin(a) * d * D.spread);
        h *= 1 + D.centreTaller * (1 - d);
      }
      m.rotation.y = wall ? (r() - 0.5) * 0.6 : r() * PI * 2;
      m.renderOrder = 2; group.add(m);
      tongues.push({ mesh: m, h: h, w: w, ph: r() * PI * 2, f: 0.8 + r() * 0.45, cut: i === 0 ? 0 : r() * D.dieSpread, ry: m.rotation.y });
    }
    group.userData.fire = { emberTint: opts.palette && PALETTES[opts.palette] ? PALETTES[opts.palette].emberTint : null, surface: wall ? 'wall' : 'floor', option: B ? 'B' : 'A', tongues: tongues, flameMat: flameMat, baseMat: baseMat, ph: r() * PI * 2 };
    animate(group, 0, { life: 1, fade: 1 });
    return group;
  }

  // ---- Animate (no allocations) ----
  function animate(group, t, opts) {
    var F = group.userData.fire; if (!F) return;
    var life = opts && opts.life != null ? clamp01(opts.life) : 1, fade = opts && opts.fade != null ? clamp01(opts.fade) : 1;
    if (F.option === 'C') return animateC(F, t, life, fade);
    var lifeK = clamp01((life - D.emberLife) / (1 - D.emberLife));     // 1 fresh .. 0 at the embers stage
    var hLife = D.minLifeHeight + (1 - D.minLifeHeight) * lifeK, wall = F.surface === 'wall';
    var depth = wall ? D.wall.depth : 1, s = t * D.flickerSpeed, T = F.tongues;
    for (var i = 0; i < T.length; i++) {
      var u = T[i], m = u.mesh, p = u.ph, q = s * u.f;
      var alive = lifeK <= 0 ? 0 : clamp01((lifeK - u.cut) / 0.2 + (u.cut === 0 ? 0.5 : 0));
      if (alive <= 0.001) { m.visible = false; continue; }
      m.visible = true;
      var hf = 1 + D.flickerHeight * (0.55 * Math.sin(q * 7.1 + p) + 0.3 * Math.sin(q * 13.3 + p * 1.7) + 0.15 * Math.sin(q * 23.9 + p * 2.3));
      var lk = Math.sin(q * 3.1 + p * 0.6); lk = lk > 0 ? lk * lk * lk * lk * lk * lk * D.lick : 0; // occasional lick upward
      var wf = (1 + D.flickerWidth * Math.sin(q * 9.7 + p * 1.3)) * (1 - 0.3 * lk / (D.lick || 1));
      var k = alive * (0.6 + 0.4 * alive);
      m.scale.set(u.w * wf * (0.5 + 0.5 * k), u.h * hLife * (hf + lk) * k, u.w * wf * depth * (0.5 + 0.5 * k));
      m.rotation.z = D.sway * Math.sin(q * 2.3 + p);
      m.rotation.x = D.sway * (wall ? 0.25 : 0.7) * Math.sin(q * 1.9 + p * 1.4);
      m.rotation.y = u.ry + (wall ? 0 : 0.4 * Math.sin(q * 0.7 + p));
    }
    var shimmer = 1 + D.opacityFlicker * Math.sin(s * 17.3 + F.ph) * Math.sin(s * 5.1);
    F.flameMat.opacity = D.opacity * fade * (0.55 + 0.45 * lifeK) * shimmer;
    var pulse = 1 + D.basePulse * (0.7 * Math.sin(s * D.basePulseSpeed + F.ph) + 0.3 * Math.sin(s * D.basePulseSpeed * 2.7 + F.ph * 2));
    var emberOut = clamp01(life * 40);                                   // embers go out over the last few percent
    F.baseMat.opacity = (D.emberOpacity + (D.baseOpacity - D.emberOpacity) * lifeK) * fade * pulse * emberOut;
    var et = F.emberTint || D.colours.emberTint;
    F.baseMat.color.setRGB(et[0] + (1 - et[0]) * lifeK, et[1] + (1 - et[1]) * lifeK, et[2] + (1 - et[2]) * lifeK);
  }

  // Suggested fade from the camera distance to the patch centre (inside the patch = 0.3, full strength from 2 radii)
  function nearFade(dist, radius) { var k = clamp01((dist / (radius || 1) - 0.8) / 1.2); return 0.3 + 0.7 * k * k * (3 - 2 * k); }
  function tris(obj) {
    var n = 0;
    obj.traverse(function (o) { if (o.isMesh) { var g = o.geometry; n += (g.index ? g.index.count : g.attributes.position.count) / 3; } });
    return n;
  }
  function reset() {
    RCS = {};                                                            // option C colours rebuilt from D.colours on the next make
    if (!R) return;
    ['flameTex', 'baseTex', 'matA', 'matB', 'matBase', 'geoA', 'geoB', 'discFloor', 'discWall'].forEach(function (k) { R[k].dispose(); });
    R = null;
  }
  function dispose(group) { var F = group.userData.fire; if (!F) return; if (F.mats) F.mats.forEach(function (m) { m.dispose(); }); else { F.flameMat.dispose(); F.baseMat.dispose(); } }

  return { defaults: D, make: make, animate: animate, nearFade: nearFade, tris: tris, reset: reset, dispose: dispose };
})();
