// PropLook: models for the map props of 2026-11-17 (Laurent's list: set dressing that is never looted).
//   PropLook.build(def, ceil) -> { group, model, tris }
//     def: a BluuPrints prop { type, x, z, w, d, h, facing, y, poster }; ceil: the room's ceiling height above the floor there
//     group sits at the prop's floor spot, turned to face def.facing (s = +z, n = -z, e = +x, w = -x), like ContainerLook,
//     or by def.yaw (radians, 0 = +z) when it has one (2026-11-18: against a slanted wall; def.mw, def.md its own size)
//   PropLook.has(type)       -> true when PropLook draws this type (world.js draws the others as boxes)
//   PropLook.fixture(type)   -> true for props on a wall or the ceiling: no collision, not in anybody's way (map-loader.js
//                               puts them in level.fixtures, not level.props)
//   PropLook.options[type]   -> { name, note } for the viewer (tools/prop-viewer.html)
//   F1 (2026-11-18): PropLook.define(type, model, option) adds a model from another file (models/office-look.js, the Admin kit);
//     PropLook.kit = the shared helpers (bx, cylY, face, canvasTex, ...). A model may return surfaces: [{ x, y, z, w, d, h }]
//     (model space: tops that the Contents field fills, h = room above), settle: true (lies on the floor, like the fallen
//     stool), noShadow: true (small wall pieces), solids: [{ x, z, w, d, h }] (model space: more than one collision box)
//     build() returns them: surfaces in model space, solids in world space (null = the footprint box)
// One look per prop, Claude's proposal (2026-11-17); colours are placeholders in CONFIG.propModels.colours.
// The footprint is def.w x def.d (facing east or west turns the model, so its own width is def.d), as for containers.
// Height conventions: y = height of the prop's bottom above the floor (poster, electrical box; as the Screen prop);
// the camera hangs from the ceiling; the pipe riser and the engine's big pipes reach the ceiling.
var PropLook = (function () {
  var PI = Math.PI;
  function PM() { return CONFIG.propModels || { colours: {} }; }
  function C(k) { return PM().colours[k]; }
  function K() { return WeaponKit; }
  function bx(w, h, d, ch) { return K().box(w, h, d, ch); }
  function cylY(r, h, n) { var g = K().cyl(r, h, n); g.rotateX(PI / 2); return g; } // upright
  function cylX(r, h, n) { var g = K().cyl(r, h, n); g.rotateY(PI / 2); return g; } // along x
  function cylZ(r, h, n) { return K().cyl(r, h, n); }                               // along z (towards the front)
  function torus(r, t, a, b, arc) { var g = new THREE.TorusGeometry(r, t, a || 4, b || 10, arc || PI * 2).toNonIndexed(); g.userData.round = true; return g; }
  // a flat rounded rectangle, w x d, thickness t (top face up), corner radius r
  function roundSlab(w, d, t, r) {
    r = Math.min(r, w / 2 - 0.01, d / 2 - 0.01);
    var s = new THREE.Shape(), x0 = -w / 2, z0 = -d / 2;
    s.moveTo(x0 + r, z0); s.lineTo(x0 + w - r, z0); s.quadraticCurveTo(x0 + w, z0, x0 + w, z0 + r);
    s.lineTo(x0 + w, z0 + d - r); s.quadraticCurveTo(x0 + w, z0 + d, x0 + w - r, z0 + d);
    s.lineTo(x0 + r, z0 + d); s.quadraticCurveTo(x0, z0 + d, x0, z0 + d - r);
    s.lineTo(x0, z0 + r); s.quadraticCurveTo(x0, z0, x0 + r, z0);
    var g = new THREE.ExtrudeGeometry(s, { depth: t, bevelEnabled: false, curveSegments: 4 });
    g.rotateX(PI / 2); g.translate(0, t, 0); // shape y -> z, extruded downwards then lifted: occupies y 0..t
    return g.index ? g.toNonIndexed() : g;
  }

  // ---------- Canvas faces (screens, LEDs, posters, warning plates) ----------
  var texCache = {};
  function canvasTex(key, w, h, draw) {
    if (texCache[key]) return texCache[key];
    var cv = document.createElement('canvas'); cv.width = w; cv.height = h; draw(cv.getContext('2d'), w, h);
    var t = new THREE.CanvasTexture(cv), px = /^(scr|gr|led|chg)/.test(key) || !PM().smooth; // 2026-11-23 (R1381): printed labels and stickers smooth; screens and LED rows keep their pixels
    t.magFilter = px ? THREE.NearestFilter : THREE.LinearFilter; t.minFilter = px ? THREE.LinearFilter : THREE.LinearMipmapLinearFilter; if (!px) t.anisotropy = 8;
    return (texCache[key] = t);
  }
  function seeded(seed) { return function () { seed = (seed * 16807) % 2147483647; return seed / 2147483647; }; }
  function hex(n) { return '#' + ('000000' + n.toString(16)).slice(-6); }
  function textScreen(seed, rows) {
    return canvasTex('scr' + seed, 64, 40, function (x, w, h) {
      var r = seeded(seed); x.fillStyle = '#03100c'; x.fillRect(0, 0, w, h); x.fillStyle = '#ffffff';
      for (var y = 3; y < h - 3; y += rows || 4) { var len = 6 + Math.floor(r() * 48); for (var i = 3; i < 3 + len; i++) if (r() > 0.3) x.fillRect(i, y, 1, 2); }
    });
  }
  function graphScreen(seed) {
    return canvasTex('gr' + seed, 64, 40, function (x, w, h) {
      var r = seeded(seed); x.fillStyle = '#03100c'; x.fillRect(0, 0, w, h); x.fillStyle = '#ffffff';
      for (var i = 0; i < w; i += 8) x.fillRect(i, 0, 1, h); for (var j = 0; j < h; j += 8) x.fillRect(0, j, w, 1);
      x.globalAlpha = 0.35; x.fillRect(0, 0, w, h); x.globalAlpha = 1;
      var y = h / 2; for (i = 0; i < w; i++) { y = Math.max(3, Math.min(h - 4, y + (r() - 0.5) * 6)); x.fillRect(i, Math.round(y), 1, 2); }
    });
  }
  function ledRows(seed) { // server fronts: dark units with rows of small lights
    return canvasTex('led' + seed, 32, 64, function (x, w, h) {
      var r = seeded(seed); x.fillStyle = '#0b0d0e'; x.fillRect(0, 0, w, h);
      for (var y = 0; y < h; y += 4) {
        x.fillStyle = '#1a1e20'; x.fillRect(1, y, w - 2, 3);
        for (var i = 3; i < 12; i += 2) if (r() > 0.35) { x.fillStyle = r() > 0.85 ? '#ffb030' : '#39ff88'; x.fillRect(i, y + 1, 1, 1); }
        x.fillStyle = '#2a2f31'; x.fillRect(16, y + 1, 13, 1);
      }
    });
  }
  function warnPlate() {
    return canvasTex('warn', 32, 32, function (x) {
      x.fillStyle = '#d8b024'; x.beginPath(); x.moveTo(16, 2); x.lineTo(30, 29); x.lineTo(2, 29); x.closePath(); x.fill();
      x.fillStyle = '#141414'; x.beginPath(); x.moveTo(18, 8); x.lineTo(11, 19); x.lineTo(16, 19); x.lineTo(13, 27); x.lineTo(21, 15); x.lineTo(16, 15); x.closePath(); x.fill();
    });
  }
  // Electrical box stickers (2026-11-17 loop 2): printed labels in the game's industrial style, a little worn
  function wear(x, w, h, seed) { var r = seeded(seed); x.fillStyle = 'rgba(40,36,30,0.35)'; for (var i = 0; i < w * h / 30; i++) if (r() > 0.6) x.fillRect(Math.floor(r() * w), Math.floor(r() * h), 1, 1); }
  function hvSticker() {
    return canvasTex('hv', 64, 64, function (x) {
      x.fillStyle = '#e0b52a'; x.fillRect(2, 2, 60, 60); x.fillStyle = '#141414'; x.fillRect(2, 2, 60, 3); x.fillRect(2, 59, 60, 3);
      x.beginPath(); x.moveTo(32, 8); x.lineTo(54, 44); x.lineTo(10, 44); x.closePath(); x.fill();
      x.fillStyle = '#e0b52a'; x.beginPath(); x.moveTo(34, 16); x.lineTo(25, 31); x.lineTo(31, 31); x.lineTo(28, 41); x.lineTo(39, 26); x.lineTo(33, 26); x.closePath(); x.fill();
      x.fillStyle = '#141414'; x.font = 'bold 8px Verdana, sans-serif'; x.textAlign = 'center'; x.fillText('HIGH VOLTAGE', 32, 55, 54);
      wear(x, 64, 64, 3);
    });
  }
  function idLabel() {
    return canvasTex('idl', 96, 48, function (x) {
      x.fillStyle = '#d9d6cb'; x.fillRect(0, 0, 96, 48); x.fillStyle = '#1b1b1b'; x.fillRect(0, 0, 96, 12);
      x.fillStyle = '#d9d6cb'; x.font = 'bold 9px Verdana, sans-serif'; x.fillText('PWR NODE EP-07', 4, 9);
      x.fillStyle = '#1b1b1b'; x.font = '8px Verdana, sans-serif'; x.fillText('480V  3PH  60A', 4, 23);
      var r = seeded(9); for (var i = 4; i < 70; i++) if (r() > 0.45) x.fillRect(i, 28, 1, 14);
      x.fillStyle = '#b8231c'; x.fillRect(76, 28, 16, 14); x.fillStyle = '#d9d6cb'; x.font = 'bold 9px Verdana, sans-serif'; x.fillText('B', 81, 39);
      wear(x, 96, 48, 5);
    });
  }
  function chevronSticker() {
    return canvasTex('chev', 128, 8, function (x) {
      x.fillStyle = '#e0b52a'; x.fillRect(0, 0, 128, 8); x.fillStyle = '#141414';
      for (var i = -8; i < 128; i += 8) { x.beginPath(); x.moveTo(i, 8); x.lineTo(i + 4, 8); x.lineTo(i + 8, 0); x.lineTo(i + 4, 0); x.closePath(); x.fill(); }
      wear(x, 128, 8, 7);
    });
  }
  function dotSticker() {
    return canvasTex('dot', 32, 32, function (x) {
      x.fillStyle = '#3c9a4a'; x.beginPath(); x.arc(16, 16, 15, 0, 7); x.fill(); x.fillStyle = '#e8e4d8'; x.beginPath(); x.arc(16, 16, 10, 0, 7); x.fill();
      x.fillStyle = '#3c9a4a'; x.font = 'bold 9px Verdana, sans-serif'; x.textAlign = 'center'; x.fillText('OK', 16, 19);
    });
  }
  function chargeStrip() {
    return canvasTex('chg', 64, 8, function (x) {
      x.fillStyle = '#04100e'; x.fillRect(0, 0, 64, 8);
      for (var i = 0; i < 12; i++) { x.fillStyle = i < 9 ? '#39d8ff' : '#123038'; x.fillRect(2 + i * 5, 2, 4, 4); }
    });
  }
  // Poster A to Z: placeholders until Laurent makes them (each is a blank sheet with its big letter, so the map shows which goes where)
  // 2026-11-24: Laurent's own images replace a placeholder when src/textures/posters/<letter>.jpg (or large-<letter>.jpg for the
  // large poster) exists: textures/posters/make-posters.sh embeds them in textures/posters.js (POSTER_IMAGES), so file:// works too.
  // The image is stretched over the whole sheet, so it should have the sheet's proportions (sizes in that script's header).
  var posterImgs = {};
  function posterImageTex(key) {
    if (typeof POSTER_IMAGES === 'undefined' || !POSTER_IMAGES[key]) return null;
    if (texCache['img-' + key]) return texCache['img-' + key];
    var im = new Image(), t = new THREE.Texture(im);
    t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.anisotropy = 8;
    im.onload = function () { t.needsUpdate = true; }; im.src = POSTER_IMAGES[key]; posterImgs[key] = im;
    return (texCache['img-' + key] = t);
  }
  function posterTex(v, large) {
    var img = posterImageTex((large ? 'large-' : '') + v); if (img) return img;
    if (large) return canvasTex('posterL' + v, 150, 100, function (x, w, h) {
      x.fillStyle = hex(C('posterPaper')); x.fillRect(0, 0, w, h);
      x.strokeStyle = '#2b2b2b'; x.lineWidth = 2; x.strokeRect(4, 4, w - 8, h - 8);
      x.fillStyle = '#2b2b2b'; x.font = 'bold 56px Verdana, sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(v, w / 2, h * 0.44);
      x.font = 'bold 10px Verdana, sans-serif'; x.fillText('LARGE POSTER ' + v, w / 2, h - 12);
    });
    return canvasTex('poster' + v, 64, 90, function (x, w, h) {
      x.fillStyle = hex(C('posterPaper')); x.fillRect(0, 0, w, h);
      x.strokeStyle = '#2b2b2b'; x.lineWidth = 2; x.strokeRect(4, 4, w - 8, h - 8);
      x.fillStyle = '#2b2b2b'; x.font = 'bold 52px Verdana, sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(v, w / 2, h * 0.45);
      x.font = 'bold 9px Verdana, sans-serif'; x.fillText('POSTER ' + v, w / 2, h - 12);
    });
  }
  // A flat face added after the model is built (not merged): glows (basic) or is lit (lambert)
  function face(model, tex, colour, w, h, pos, rot, lit) {
    var m = lit ? new THREE.MeshLambertMaterial({ map: tex, color: colour == null ? 0xffffff : colour })
                : new THREE.MeshBasicMaterial({ map: tex, color: colour == null ? 0xffffff : colour });
    var mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, h), m);
    mesh.position.fromArray(pos); if (rot) mesh.rotation.set(rot[0], rot[1], rot[2]);
    mesh.name = 'face'; model.add(mesh); return mesh;
  }

  // ---------- Shared parts ----------
  function stool(b, pv, H) { // seat radius 0.17, three splayed legs and a foot ring
    var sr = 0.17, st = 0.035, legH = H - st, spread = 0.1, mid = 0.17; // legs 0.12 m out under the seat, 0.22 m at the floor
    b.add(pv, 'paint', C('seat'), cylY(sr, st, 12), [0, H - st / 2, 0]);
    b.add(pv, 'steel', C('frame'), cylY(sr * 0.75, 0.03, 8), [0, H - st - 0.015, 0]);
    for (var i = 0; i < 3; i++) {
      var a = i / 3 * PI * 2 + PI / 6, cx = Math.sin(a) * mid, cz = Math.cos(a) * mid;
      var tilt = Math.atan2(spread, legH); // the top leans in towards the middle
      b.add(pv, 'steel', C('frame'), cylY(0.014, legH / Math.cos(tilt), 5), [cx, legH / 2, cz], [-Math.cos(a) * tilt, 0, Math.sin(a) * tilt]);
    }
    b.add(pv, 'steel', C('frame'), torus(mid + spread * 0.15, 0.008, 3, 12), [0, legH * 0.35, 0], [PI / 2, 0, 0]);
  }
  function counterBase(b, W, H, D, top) { // cabinets under a worktop; doors on the front (+z)
    var kick = 0.08, ct = 0.04, bodyH = H - ct;
    b.add('root', 'steel', C('dark'), bx(W - 0.04, kick, D - 0.08), [0, kick / 2, -0.04]);
    b.add('root', 'paint', C('counter'), bx(W - 0.02, bodyH - kick, D - 0.04, 0.006), [0, kick + (bodyH - kick) / 2, -0.02]);
    var n = Math.max(1, Math.round(W / 0.6)), dw = (W - 0.04) / n;
    for (var i = 0; i < n; i++) {
      var x = -W / 2 + 0.02 + dw * (i + 0.5);
      b.add('root', 'paint', C('counter'), bx(dw - 0.012, bodyH - kick - 0.03, 0.02), [x, kick + (bodyH - kick) / 2, D / 2 - 0.02]);
      b.add('root', 'steel', C('steel'), bx(0.016, 0.12, 0.02), [x + (i % 2 ? -1 : 1) * (dw / 2 - 0.06), bodyH - 0.12, D / 2 + 0.002]);
    }
    if (top !== false) b.add('root', 'steel', C('worktop'), bx(W, ct, D, 0.008), [0, H - ct / 2, 0]);
  }

  var options = {
    toilet:       { name: 'Prison cell toilet', note: 'A stainless steel cell unit: a seatless bowl on a steel pedestal and a back block with a small drinking basin, push buttons and a bolted plate.' },
    tableFlipped: { name: 'Table flipped on its side', note: 'The table top stands on its edge as cover and faces the way set in BluuPrints; the four legs stick out the back, one bent.' },
    stool:        { name: 'Stool', note: 'A round padded seat on three splayed steel legs with a foot ring.' },
    stoolFallen:  { name: 'Stool on its side', note: 'The same stool knocked over, lying on its seat rim and two legs.' },
    counter:      { name: 'Counter', note: 'A waist-high counter: grey-green cabinet doors with pulls, a dark kick plate and a brushed steel worktop.' },
    counterSink:  { name: 'Counter with sink', note: 'The counter with a steel sink basin set in the worktop, a gooseneck tap and two valve knobs.' },
    engine:       { name: 'Engine and big pipes', note: 'A big engine on a skid with a hazard stripe: a row of cylinder heads, a flywheel housing at one end, an exhaust manifold, and two big flanged pipes rising into the ceiling (loose: true, a pulled-out engine: short capped stubs instead).' },
    pipe:         { name: 'Pipe with valves', note: 'A floor-to-ceiling pipe riser with flanges, two inline valves with hand wheels facing out and a pressure gauge.' },
    server:       { name: 'Server rack', note: 'A tall rack cabinet, not lootable: open front over stacked server units with green and amber lights, a vented top and a cable bundle at the back.' },
    longTable:    { name: 'Long table, rounded corners', note: 'A long mess or meeting table: a pale top with rounded corners on a dark rim, standing on two trestle frames with feet.' },
    command:      { name: 'Command console', note: 'A wide sloped console: three screens on a riser, two keyboards on the desk slab, a bank of levers with coloured grips on the right and a row of lit buttons.' },
    poster:       { name: 'Poster (A to Z)', note: 'A sheet on the wall. Pick which poster A to Z in BluuPrints; the art comes later, so each shows its big letter for now.' },
    posterLarge:  { name: 'Large poster (A to Z)', note: 'A big taped sheet on the wall, a bit bigger than the board (1.5 x 1.0 m), for map plans. Pick A to Z in BluuPrints; shows its big letter until its image (src/textures/posters/large-<letter>.jpg) exists.' },
    camera:       { name: 'Security camera', note: 'Sci-fi pod: hangs from the ceiling on a jointed arm, a pale capsule with a rounded back pointing the way it faces, tilted down; a red glowing lens ring round a dark glass eye, red status strips on its sides and a small fin on top.' },
    drum:         { name: 'Metal drum', note: 'A closed steel drum, not lootable (the Open Metal Drum container is the lootable one): painted blue-grey with a pale band, rolling hoops, two bung caps on the lid.' },
    weaponRack:   { name: 'Weapon rack', note: 'A loot container on the wall that only holds weapons: a dark steel back panel between two side rails, a plain header, and three magnetic bars with a rubber top and a lit orange line. The weapons rest on the bars in plain view and are picked up with E like free loot.' },
    screen:       { name: 'Wall screen', note: 'A flat display on the wall (2026-11-18: was drawn as a grey slab on the floor): a dark bezel and a glowing face with graphs and text. Placeholder look.' },
    screenBroken: { name: 'Wall screen, broken', note: 'The wall screen torn loose (2026-11-20): it hangs tilted and off centre from the one bracket left at a top corner (left or right by its id), leaning off the wall at the bottom; the other bracket snapped off at the wall, a cable hanging out under the dropped corner, the face dead and cracked from an impact hole. Tilt and lean in CONFIG.propModels.screenBroken.' },
    electric:     { name: 'Electrical box', note: 'Sci-fi power box on a dark wall plate: chamfered housing, recessed door with a glowing cyan charge strip, cooling fins on the sides, a yellow latch lever, two ribbed conduits going up. Stickers: HIGH VOLTAGE, an ID label with a barcode (PWR NODE EP-07), a chevron strip and a green OK dot.' }
  };

  // Each model: (b, W, H, D, def, ceil) -> { after(model) } (optional); built at the origin, front = +z, floor = y 0
  var MODELS = {
    toilet: function (b, W, H, D) {
      var backD = Math.min(0.2, D * 0.35), z0 = -D / 2;
      b.add('root', 'steel', C('steelBright'), bx(W, H, backD, 0.02), [0, H / 2, z0 + backD / 2]);           // back block
      b.add('root', 'steel', C('steelBright'), bx(W * 0.6, 0.04, 0.14, 0.01), [0, H + 0.02, z0 + backD + 0.04]); // basin ledge
      b.add('root', 'steel', C('dark'), cylY(0.06, 0.012, 10), [0, H + 0.035, z0 + backD + 0.05]);             // basin hollow
      b.add('root', 'steel', C('steel'), cylZ(0.008, 0.05, 5), [0, H - 0.04, z0 + backD + 0.02]);            // spout
      [-1, 1].forEach(function (s) { b.add('root', 'steel', C('steel'), cylZ(0.022, 0.015, 8), [s * W * 0.3, H * 0.7, z0 + backD + 0.006]); }); // push buttons
      b.add('root', 'steel', C('steel'), bx(W * 0.5, 0.18, 0.006), [0, H * 0.45, z0 + backD + 0.003]);         // bolted plate
      var seatY = 0.42, bowlZ = z0 + backD + (D - backD) / 2;
      b.add('root', 'steel', C('steelBright'), cylY(0.15, seatY - 0.06, 8), [0, (seatY - 0.06) / 2, bowlZ - 0.02]); // pedestal
      b.add('root', 'steel', C('steelBright'), torus(0.17, 0.04, 4, 12), [0, seatY - 0.04, bowlZ], [PI / 2, 0, 0], { scale: [1, 1.25, 1] }); // rim (oval)
      b.add('root', 'steel', C('dark'), cylY(0.16, 0.01, 12), [0, seatY - 0.09, bowlZ], null, { scale: [1, 1, 1.2] });              // water
      b.add('root', 'steel', C('steelBright'), bx(0.3, 0.12, 0.08), [0, seatY - 0.08, z0 + backD + 0.03]);         // neck into the back block
    },
    tableFlipped: function (b, W, H, D) {
      var t = 0.05, zt = D / 2 - t / 2, legL = D - t - 0.02;
      b.add('root', 'paint', C('tableTop'), bx(W, H, t, 0.01), [0, H / 2, zt], [-0.04, 0, 0]);     // the top, leaning a touch back
      b.add('root', 'steel', C('frame'), bx(W - 0.04, 0.05, 0.03), [0, 0.06, zt - 0.04]);           // apron rails seen from behind
      b.add('root', 'steel', C('frame'), bx(W - 0.04, 0.05, 0.03), [0, H - 0.08, zt - 0.03]);
      [[-1, 0.07], [1, 0.07], [-1, H - 0.08], [1, H - 0.08]].forEach(function (k, i) {
        var x = k[0] * (W / 2 - 0.07), bend = i === 3 ? 0.35 : 0;                                  // one leg bent
        b.add('root', 'steel', C('frame'), bx(0.05, 0.05, legL), [x + bend * 0.08, k[1] - bend * 0.06, zt - t / 2 - legL / 2], [bend * 0.3, bend * 0.4, 0]);
        b.add('root', 'polymer', C('dark'), cylZ(0.03, 0.02, 6), [x + bend * 0.17, k[1] - bend * 0.12, zt - t / 2 - legL - 0.005]); // feet
      });
    },
    stool: function (b, W, H) { stool(b, 'root', H); },
    stoolFallen: function (b) {
      stool(b, 'root', 0.45);
      return { after: function (model) { model.rotation.order = 'ZYX'; model.rotation.y = PI; model.rotation.z = PI / 2; } }; // on its side, axis level: spun so two legs point down, then tipped over; the seat rim and the foot ring meet the floor (within 2 mm); settled by build()
    },
    counter: function (b, W, H, D) { counterBase(b, W, H, D); },
    counterSink: function (b, W, H, D) {
      counterBase(b, W, H, D, false);
      var ct = 0.04, sw = Math.min(0.55, W * 0.45), sd = D * 0.6, sz = 0.03;
      // worktop in four pieces round the basin hole
      var side = (W - sw) / 2;
      b.add('root', 'steel', C('worktop'), bx(side, ct, D), [-W / 2 + side / 2, H - ct / 2, 0]);
      b.add('root', 'steel', C('worktop'), bx(side, ct, D), [W / 2 - side / 2, H - ct / 2, 0]);
      var back = (D - sd) / 2 - sz, front = (D - sd) / 2 + sz;
      b.add('root', 'steel', C('worktop'), bx(sw, ct, back), [0, H - ct / 2, -D / 2 + back / 2]);
      b.add('root', 'steel', C('worktop'), bx(sw, ct, front), [0, H - ct / 2, D / 2 - front / 2]);
      // basin: four walls and a floor going 0.18 m down
      var bd = 0.18, bz = sz, y = H - bd / 2;
      b.add('root', 'steel', C('steelBright'), bx(sw, 0.01, sd), [0, H - bd, bz]);
      b.add('root', 'steel', C('steelBright'), bx(sw, bd, 0.01), [0, y, bz - sd / 2]);
      b.add('root', 'steel', C('steelBright'), bx(sw, bd, 0.01), [0, y, bz + sd / 2]);
      b.add('root', 'steel', C('steelBright'), bx(0.01, bd, sd), [-sw / 2, y, bz]);
      b.add('root', 'steel', C('steelBright'), bx(0.01, bd, sd), [sw / 2, y, bz]);
      b.add('root', 'steel', C('dark'), cylY(0.025, 0.004, 8), [0, H - bd + 0.007, bz]); // drain
      // gooseneck tap and two knobs behind the basin
      var tz = bz - sd / 2 - 0.05;
      b.add('root', 'steel', C('steel'), cylY(0.016, 0.22, 6), [0, H + 0.11, tz]);
      b.add('root', 'steel', C('steel'), torus(0.07, 0.014, 4, 8, PI), [0, H + 0.22, tz + 0.07], [0, PI / 2, 0]);
      b.add('root', 'steel', C('steel'), cylY(0.014, 0.05, 6), [0, H + 0.2, tz + 0.14]);
      [-1, 1].forEach(function (s) {
        b.add('root', 'steel', C('steel'), cylY(0.012, 0.05, 5), [s * 0.12, H + 0.025, tz]);
        b.add('root', 'paint', s < 0 ? C('knobHot') : C('knobCold'), cylY(0.03, 0.02, 6), [s * 0.12, H + 0.06, tz]);
      });
      return { lootTops: [{ x: -W / 2 + side / 2, y: H, z: 0, w: side, d: D }, { x: W / 2 - side / 2, y: H, z: 0, w: side, d: D }] }; // 2026-11-19: loose loot either side of the basin (CONFIG.loot.propSpawn)
    },
    engine: function (b, W, H, D, def, ceil) {
      var skid = 0.14, blockW = W * 0.72, blockD = D * 0.62, bx0 = -W / 2 + blockW / 2 + 0.06, blockH = H * 0.62;
      [-1, 1].forEach(function (s) { b.add('root', 'steel', C('dark'), bx(W, skid, 0.14, 0.01), [0, skid / 2, s * (D / 2 - 0.07)]); });
      b.add('root', 'paint', C('hazard'), bx(W, 0.05, 0.005), [0, skid * 0.5, D / 2 + 0.003], null, { noWear: true });
      b.add('root', 'paint', C('engine'), bx(blockW, blockH, blockD, 0.03), [bx0, skid + blockH / 2, 0]);           // crankcase
      b.add('root', 'steel', C('frame'), bx(blockW + 0.04, 0.06, blockD + 0.04, 0.01), [bx0, skid + blockH, 0]);      // deck
      var n = 4, ch = H - skid - blockH - 0.06, cw = blockW / n;
      for (var i = 0; i < n; i++) {
        var cx = bx0 - blockW / 2 + cw * (i + 0.5);
        b.add('root', 'paint', C('engine'), bx(cw * 0.8, ch * 0.75, blockD * 0.6, 0.02), [cx, skid + blockH + 0.06 + ch * 0.375, 0]); // cylinder
        b.add('root', 'steel', C('steel'), bx(cw * 0.86, ch * 0.25, blockD * 0.66, 0.02), [cx, skid + blockH + 0.06 + ch * 0.875, 0]); // head
        b.add('root', 'steel', C('steel'), cylZ(0.05, 0.12, 6), [cx, skid + blockH + ch * 0.6, blockD * 0.3 + 0.06]);              // exhaust stub
      }
      b.add('root', 'rusty', C('exhaust'), cylX(0.08, blockW, 8), [bx0, skid + blockH + ch * 0.6, blockD * 0.3 + 0.14]);          // manifold
      // flywheel housing at the right end
      var fr = Math.min(H * 0.42, D * 0.45), fx = W / 2 - 0.2;
      b.add('root', 'paint', C('engine'), cylX(fr, 0.32, 14), [fx, skid + fr, 0]);
      b.add('root', 'steel', C('steel'), cylX(fr * 0.35, 0.36, 10), [fx, skid + fr, 0]);
      // two big pipes from the top into the ceiling, with flanges
      var top = Math.max(H + 0.4, ceil || 3), pr = 0.17;
      if (def && def.loose) top = 0; // 2026-11-19 (The RIG Work Bay, R863 "engine pulled out"): unplugged, short stubs (below)
      [-0.25, 0.25].forEach(function (f, k) {
        var px = bx0 + f * blockW * 1.2, pz = -blockD * 0.25, y0 = skid + blockH + 0.06 + ch, len = def && def.loose ? 0.45 : top - y0;
        if (def && def.loose) top = y0 + len;
        b.add('root', 'rusty', C('pipe'), cylY(pr, len, 10), [px, y0 + len / 2, pz]);
        [y0 + 0.04, y0 + len * 0.55, top - 0.04].forEach(function (fy) { b.add('root', 'steel', C('steel'), cylY(pr + 0.05, 0.06, 10), [px, fy, pz]); });
        if (k === 0) b.add('root', 'paint', C('hazard'), cylY(pr + 0.004, 0.12, 10), [px, y0 + len * 0.3, pz], null, { noWear: true }); // painted band
      });
      // control box on the front
      b.add('root', 'paint', C('electric'), bx(0.35, 0.3, 0.12, 0.01), [bx0 - blockW * 0.25, skid + blockH * 0.55, blockD / 2 + 0.06]);
      return { after: function (model) { face(model, graphScreen(5), C('screen'), 0.2, 0.12, [bx0 - blockW * 0.25, skid + blockH * 0.6, blockD / 2 + 0.122]); } };
    },
    pipe: function (b, W, H, D, def, ceil) {
      var top = ceil || H, r = Math.min(0.12, W * 0.25);
      b.add('root', 'rusty', C('pipe'), cylY(r, top, 8), [0, top / 2, 0]);
      [0.03, top - 0.03].forEach(function (y) { b.add('root', 'steel', C('steel'), cylY(r + 0.06, 0.06, 8), [0, y, 0]); });
      [0.8, 1.6].forEach(function (y) {
        b.add('root', 'paint', C('valve'), cylY(r + 0.05, 0.22, 8), [0, y, 0]);               // valve body
        b.add('root', 'steel', C('steel'), cylY(r + 0.07, 0.03, 6), [0, y - 0.11, 0]);
        b.add('root', 'steel', C('steel'), cylY(r + 0.07, 0.03, 6), [0, y + 0.11, 0]);
        b.add('root', 'steel', C('steel'), cylZ(0.02, 0.16, 5), [0, y, r + 0.08]);            // stem
        b.add('root', 'paint', C('wheel'), torus(0.11, 0.014, 3, 10), [0, y, r + 0.16]);      // hand wheel
        b.add('root', 'paint', C('wheel'), bx(0.2, 0.016, 0.016), [0, y, r + 0.16]);
        b.add('root', 'paint', C('wheel'), bx(0.016, 0.2, 0.016), [0, y, r + 0.16]);
      });
      b.add('root', 'steel', C('steel'), cylZ(0.012, 0.08, 5), [0, 1.25, r + 0.04]);            // gauge
      b.add('root', 'steel', C('steel'), cylZ(0.055, 0.03, 10), [0, 1.25, r + 0.09]);
      return { after: function (model) {
        face(model, canvasTex('gauge', 32, 32, function (x) {
          x.fillStyle = '#e8e2cf'; x.beginPath(); x.arc(16, 16, 15, 0, 7); x.fill(); x.strokeStyle = '#222'; x.lineWidth = 1;
          for (var i = 0; i < 9; i++) { var a = PI * 0.75 + i / 8 * PI * 1.5; x.beginPath(); x.moveTo(16 + Math.cos(a) * 11, 16 + Math.sin(a) * 11); x.lineTo(16 + Math.cos(a) * 14, 16 + Math.sin(a) * 14); x.stroke(); }
          x.strokeStyle = '#b02020'; x.lineWidth = 2; x.beginPath(); x.moveTo(16, 16); x.lineTo(24, 9); x.stroke();
        }), null, 0.09, 0.09, [0, 1.25, r + 0.106], null, true);
      } };
    },
    server: function (b, W, H, D) {
      var t = 0.03, z0 = D / 2;
      b.add('root', 'steel', C('dark'), bx(W, 0.08, D - 0.04), [0, 0.04, 0]);                                    // plinth
      b.add('root', 'paint', C('rack'), bx(t, H - 0.08, D, 0.008), [-W / 2 + t / 2, 0.08 + (H - 0.08) / 2, 0]);  // sides
      b.add('root', 'paint', C('rack'), bx(t, H - 0.08, D, 0.008), [W / 2 - t / 2, 0.08 + (H - 0.08) / 2, 0]);
      b.add('root', 'paint', C('rack'), bx(W, t, D, 0.008), [0, H - t / 2, 0]);                                  // top
      b.add('root', 'steel', C('dark'), bx(W - 2 * t, H - 0.08 - t, t), [0, 0.08 + (H - 0.08 - t) / 2, -D / 2 + t / 2]); // back
      for (var i = 0; i < 5; i++) b.add('root', 'polymer', C('black'), bx(W * 0.5, 0.012, 0.004), [0, H + 0.002, -D * 0.3 + i * D * 0.12], [PI / 2, 0, 0], { noWear: true }); // top vents
      // front frame posts and the units behind them
      [-1, 1].forEach(function (s) { b.add('root', 'steel', C('steel'), bx(0.04, H - 0.1, 0.03), [s * (W / 2 - t - 0.02), 0.08 + (H - 0.1) / 2, z0 - 0.04]); });
      b.add('root', 'steel', C('black'), bx(W - 2 * t - 0.08, H - 0.2, D * 0.6), [0, 0.12 + (H - 0.2) / 2, z0 - 0.06 - D * 0.3]);
      // cable bundle down the back
      b.add('root', 'polymer', C('black'), cylY(0.04, H * 0.7, 6), [W * 0.25, H * 0.4, -D / 2 - 0.04]);
      b.add('root', 'polymer', C('cable'), cylY(0.025, H * 0.7, 6), [W * 0.32, H * 0.4, -D / 2 - 0.03]);
      return { after: function (model) {
        face(model, ledRows(7), null, W - 2 * t - 0.08, H - 0.2, [0, 0.12 + (H - 0.2) / 2, z0 - 0.059]);
      } };
    },
    longTable: function (b, W, H, D) {
      var t = 0.04;
      b.add('root', 'paint', C('tableTop'), roundSlab(W, D, t, 0.22), [0, H - t, 0]);
      b.add('root', 'steel', C('frame'), roundSlab(W - 0.03, D - 0.03, 0.03, 0.2), [0, H - t - 0.03, 0]);  // dark rim under the top
      [-1, 1].forEach(function (s) {
        var x = s * (W / 2 - Math.min(0.45, W * 0.18)), legH = H - t - 0.03;
        b.add('root', 'steel', C('frame'), bx(0.07, legH - 0.05, 0.07, 0.01), [x, 0.05 + (legH - 0.05) / 2, 0]);     // post
        b.add('root', 'steel', C('frame'), bx(0.08, 0.05, D * 0.8, 0.01), [x, 0.025, 0]);                            // foot
        b.add('root', 'steel', C('frame'), bx(0.06, 0.05, D * 0.75, 0.01), [x, legH - 0.025, 0]);                    // top bar
        [-1, 1].forEach(function (k) { b.add('root', 'polymer', C('dark'), bx(0.07, 0.015, 0.05), [x, 0.008, k * D * 0.38]); }); // pads
      });
      b.add('root', 'steel', C('frame'), bx(W - 2 * Math.min(0.45, W * 0.18), 0.05, 0.05, 0.01), [0, 0.25, 0]);     // stretcher
    },
    command: function (b, W, H, D) {
      var deskH = Math.min(0.85, H * 0.55), slab = 0.05, z0 = D / 2, rearD = D * 0.35;
      // body: a sloped front face from knee height up to the desk
      b.add('root', 'paint', C('console'), K().profile([[z0, 0.1], [z0 - 0.25, 0.1], [z0 - 0.25, 0], [-z0, 0], [-z0, deskH], [z0 - 0.02, deskH], [z0, deskH - 0.06]], W, 0.01), [0, 0, 0]);
      b.add('root', 'steel', C('dark'), bx(W - 0.04, 0.1, 0.1), [0, 0.05, z0 - 0.2]);                          // toe recess
      b.add('root', 'steel', C('worktop'), bx(W + 0.02, slab, D * 0.65, 0.01), [0, deskH + slab / 2, z0 - D * 0.325]); // desk slab
      b.add('root', 'paint', C('hazard'), bx(W + 0.02, 0.012, 0.004), [0, deskH + 0.02, z0 + 0.002], null, { noWear: true });
      // screen riser at the back with three screens
      var riserH = H - deskH - slab, ry = deskH + slab + riserH / 2, rz = -z0 + rearD / 2;
      b.add('root', 'paint', C('console'), bx(W, riserH, rearD * 0.6, 0.02), [0, ry, rz - rearD * 0.2], [-0.12, 0, 0]);
      var sw = (W - 0.2) / 3;
      for (var i = 0; i < 3; i++) b.add('root', 'steel', C('dark'), bx(sw - 0.04, riserH * 0.7, 0.05), [-W / 2 + 0.1 + sw * (i + 0.5), ry + 0.02, rz + 0.02], [-0.12, 0, 0]);
      // two keyboards, a lever bank and buttons
      var kbW = Math.min(0.5, W * 0.18);
      [-0.3, 0.05].forEach(function (f) {
        b.add('root', 'polymer', C('black'), bx(kbW, 0.025, 0.18), [f * W, deskH + slab + 0.012, z0 - 0.2], [0.06, 0, 0]);
        b.add('root', 'polymer', C('keys'), bx(kbW - 0.04, 0.008, 0.13), [f * W, deskH + slab + 0.028, z0 - 0.2], [0.06, 0, 0], { noWear: true });
      });
      var lx = W * 0.32, lz = z0 - 0.22;
      b.add('root', 'steel', C('dark'), bx(Math.min(0.5, W * 0.2), 0.05, 0.22, 0.008), [lx, deskH + slab + 0.025, lz]);
      for (var k = 0; k < 4; k++) {
        var x = lx - 0.16 + k * 0.105, tilt = (k % 2 ? -0.5 : 0.4);
        b.add('root', 'steel', C('steel'), cylY(0.008, 0.18, 5), [x, deskH + slab + 0.13, lz], [tilt, 0, 0]);
        b.add('root', 'paint', [C('gripRed'), C('gripYel'), C('gripRed'), C('gripBlk')][k], cylY(0.018, 0.05, 6), [x, deskH + slab + 0.215, lz + Math.sin(tilt) * 0.09], [tilt, 0, 0]);
      }
      return { after: function (model) {
        for (var i = 0; i < 3; i++) {
          var x = -W / 2 + 0.1 + sw * (i + 0.5);
          face(model, i === 1 ? graphScreen(3 + i) : textScreen(20 + i), C('screen'), sw - 0.1, riserH * 0.6, [x, ry + 0.02 + 0.0, rz + 0.048], [-0.12, 0, 0]);
        }
        face(model, canvasTex('btns', 32, 8, function (x) {
          x.fillStyle = '#101214'; x.fillRect(0, 0, 32, 8);
          ['#ff3a2a', '#39ff88', '#ffb030', '#39ff88', '#4aa8ff', '#ff3a2a', '#39ff88', '#ffb030'].forEach(function (c, i) { x.fillStyle = c; x.fillRect(1 + i * 4, 2, 2, 4); });
        }), null, 0.4, 0.1, [-0.12 * W, deskH + slab + 0.002, z0 - 0.42], [-PI / 2, 0, 0]);
      } };
    },
    // 2026-11-18: a wall screen (BluuPrints "Screen (on a wall)"); before, the game drew it as a grey slab standing on the floor
    screen: function (b, W, H, D, def) {
      var dd = Math.max(0.03, Math.min(D, 0.08));
      b.add('root', 'polymer', C('black'), bx(W, H, dd, 0.01), [0, H / 2, -D / 2 + dd / 2]); // bezel, back on the wall
      var seed = 0; String(def.id || '').split('').forEach(function (ch) { seed = (seed * 31 + ch.charCodeAt(0)) % 997; });
      return { after: function (model) { face(model, seed % 2 ? graphScreen(30 + seed % 7) : textScreen(40 + seed % 7), C('screen'), W - 0.08, H - 0.08, [0, H / 2, -D / 2 + dd + 0.002]); } };
    },
    // 2026-11-20 (Laurent: "Broken off-centered (tilted) wall mounted screen"): the wall screen torn loose on one side. It hangs
    // from the one bracket left at a top corner (left or right by its id), tilted down on the other side and leaning off the wall
    // at the bottom; the other bracket is snapped off at the wall; a cable hangs out under the dropped corner; the face is dead
    // and cracked (lit, not glowing). Tilt and lean in CONFIG.propModels.screenBroken. It reaches below its y on the dropped side.
    screenBroken: function (b, W, H, D, def) {
      var SB = PM().screenBroken || {}, dd = Math.max(0.03, Math.min(D, 0.08)), seed = 0;
      String(def.id || '').split('').forEach(function (ch) { seed = (seed * 31 + ch.charCodeAt(0)) % 997; });
      var tr = SB.tilt || [0.2, 0.32], tilt = tr[0] + (tr[1] - tr[0]) * ((seed * 7) % 10) / 9, lean = SB.lean == null ? 0.05 : SB.lean;
      var ps = seed % 2 ? 1 : -1, inset = Math.min(0.15, W * 0.12), px = ps * (W / 2 - inset), py = H - 0.06, wz = -D / 2, pz = wz + 0.03 + dd / 2;
      b.add('root', 'steel', C('frame'), bx(0.07, 0.07, 0.03), [px, py, wz + 0.015]);                                  // the bracket that held
      b.add('root', 'steel', C('frame'), bx(0.03, 0.03, 0.05), [px, py, wz + 0.04]);
      b.add('root', 'steel', C('frame'), bx(0.07, 0.07, 0.012), [-px, py, wz + 0.006]);                                 // the snapped one: its plate
      b.add('root', 'steel', C('frame'), bx(0.025, 0.025, 0.03), [-px + ps * 0.008, py - 0.012, wz + 0.024], [0.5, 0, 0.6 * ps]); // and a bent stub
      b.pivot('panel', 'root', [px, py, pz]);
      b.add('panel', 'polymer', C('black'), bx(W, H, dd, 0.01), [-px, H / 2 - py, 0]);                               // bezel
      b.add('panel', 'polymer', C('black'), bx(0.06, 0.06, 0.03), [0, 0, -dd / 2 - 0.005]);                          // mount block on its back
      // the dropped bottom corner, in root space (rotated by tilt about z round the pivot): a cable hangs from there to below it
      var cx = -2 * px + ps * 0.12, cy = -py + 0.04, ct = ps * tilt;
      var hx = px + cx * Math.cos(ct) - cy * Math.sin(ct), hy = py + cx * Math.sin(ct) + cy * Math.cos(ct), cl = SB.cable == null ? 0.35 : SB.cable;
      if (cl > 0) {
        b.add('root', 'polymer', C('black'), cylY(0.008, cl, 4), [hx, hy - cl / 2, pz + 0.01]);
        b.add('root', 'steel', C('steel'), bx(0.02, 0.03, 0.015), [hx, hy - cl - 0.012, pz + 0.01]);                // its torn plug
      }
      var crack = canvasTex('crack' + (seed % 5), 128, 72, function (x, w, h) {
        var r = seeded(seed % 5 + 11); x.fillStyle = '#060908'; x.fillRect(0, 0, w, h);
        for (var i = 0; i < 260; i++) { x.fillStyle = 'rgba(40,52,50,' + (r() * 0.35).toFixed(2) + ')'; x.fillRect(Math.floor(r() * w), Math.floor(r() * h), 1, 1); } // dead-pixel grit
        var ix = w * (0.25 + r() * 0.5), iy = h * (0.3 + r() * 0.4);
        x.fillStyle = '#020303'; x.beginPath(); for (i = 0; i < 9; i++) { var a = i / 9 * PI * 2, rr = 3 + r() * 5; x.lineTo(ix + Math.cos(a) * rr, iy + Math.sin(a) * rr); } x.closePath(); x.fill(); // the hole
        x.strokeStyle = 'rgba(170,185,180,0.55)'; x.lineWidth = 1;
        for (i = 0; i < 11; i++) { // radial cracks, jagged
          var ang = i / 11 * PI * 2 + r() * 0.4, len = 18 + r() * 70, cxp = ix, cyp = iy; x.beginPath(); x.moveTo(cxp, cyp);
          for (var s = 0; s < 5; s++) { ang += (r() - 0.5) * 0.5; cxp += Math.cos(ang) * len / 5; cyp += Math.sin(ang) * len / 5; x.lineTo(cxp, cyp); }
          x.stroke();
        }
        x.strokeStyle = 'rgba(170,185,180,0.35)';
        [7, 14].forEach(function (rad) { x.beginPath(); for (var j = 0; j <= 14; j++) { var a = j / 14 * PI * 2, q = rad + (r() - 0.5) * 3; x.lineTo(ix + Math.cos(a) * q, iy + Math.sin(a) * q); } x.stroke(); }); // rings round the hole
      });
      return { after: function (model) {
        var pn = model.userData.parts && model.userData.parts.panel; if (!pn) return;
        face(pn, crack, null, W - 0.08, H - 0.08, [-px, H / 2 - py, dd / 2 + 0.002], null, true);
        pn.rotation.set(-lean, 0, ps * tilt);
      } };
    },
    poster: function (b, W, H, D, def) {
      b.add('root', 'paint', C('posterPaper'), bx(W, H, 0.004), [0, H / 2, -D / 2 + 0.004], null, { noWear: true }); // backing
      [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(function (k) { b.add('root', 'polymer', C('tape'), bx(0.05, 0.05, 0.002), [k[0] * (W / 2 - 0.02), H / 2 + k[1] * (H / 2 - 0.02), -D / 2 + 0.008], [0, 0, 0.6], { noWear: true }); });
      var v = String(def.poster || 'A').toUpperCase().charAt(0) || 'A', large = def.type === 'posterLarge';
      return { after: function (model) { face(model, posterTex(v, large), null, W - 0.01, H - 0.01, [0, H / 2, -D / 2 + 0.0065], null, true); } };
    },
    camera: function (b, W, H) {
      // Sci-fi pod (2026-11-17 loop 2): hangs from y = H (the ceiling) on a jointed arm; a capsule housing points forward (+z) and down,
      // with a red glowing lens ring, a dark glass eye, a red status strip along its side and a small fin on top
      b.add('root', 'steel', C('camDark'), bx(0.14, 0.025, 0.14, 0.008), [0, H - 0.0125, 0]);                  // ceiling mount
      b.add('root', 'steel', C('camDark'), cylY(0.035, 0.03, 8), [0, H - 0.04, 0]);
      b.add('root', 'paint', C('camera'), cylY(0.022, 0.07, 6), [0, H - 0.09, 0]);                                // arm
      b.pivot('head', 'root', [0, H - 0.14, 0]);
      var ball = new THREE.SphereGeometry(0.032, 6, 4).toNonIndexed(); ball.userData.round = true;
      b.add('head', 'steel', C('camDark'), ball, [0, 0, 0]);                                                      // ball joint
      var tilt = 0.45, len = 0.2, r = 0.055, cz = 0.05, cy = -0.035;
      function along(d) { return [0, cy - Math.sin(tilt) * d, cz + Math.cos(tilt) * d]; }                     // a point d along the pod's axis
      b.add('head', 'paint', C('camera'), cylZ(r, len, 8), along(0), [tilt, 0, 0]);                            // capsule body
      var back = new THREE.SphereGeometry(r, 8, 3, 0, PI * 2, 0, PI / 2).toNonIndexed(); back.userData.round = true;
      b.add('head', 'paint', C('camera'), back, along(-len / 2), [tilt - PI / 2, 0, 0]);                        // rounded back
      b.add('head', 'steel', C('camDark'), cylZ(r + 0.006, 0.03, 8), along(len / 2 - 0.01), [tilt, 0, 0]);    // front collar
      b.add('head', 'steel', C('camDark'), cylZ(r + 0.004, 0.012, 8), along(-0.02), [tilt, 0, 0]);            // seam band
      b.add('head', 'glass', C('lens'), cylZ(r * 0.62, 0.006, 8), along(len / 2 + 0.008), [tilt, 0, 0]);    // dark glass eye
      b.add('head', 'paint', C('camera'), bx(0.008, 0.035, 0.09, 0.003), [0, cy + 0.05, cz - 0.02], [tilt, 0, 0]); // fin on top
      return { after: function (model) {
        var hd = model.userData.parts.head, red = new THREE.MeshBasicMaterial({ color: C('ledRed') });
        var ring = new THREE.Mesh(new THREE.TorusGeometry(r * 0.75, 0.006, 4, 16), red);                           // glowing lens ring
        ring.position.fromArray(along(len / 2 + 0.006)); ring.rotation.x = tilt; ring.name = 'led'; hd.add(ring);
        var strip = new THREE.Mesh(new THREE.BoxGeometry(0.004, 0.008, 0.08), red);                                // status strip on the side
        var sp = along(0.0); strip.position.set(r + 0.001, sp[1], sp[2]); strip.rotation.x = tilt; hd.add(strip);
        var strip2 = strip.clone(); strip2.position.x = -r - 0.001; hd.add(strip2);
      } };
    },
    drum: function (b, W, H) {
      var r = Math.min(W, 0.7) / 2 - 0.01;
      b.add('root', 'paint', C('drumPaint'), cylY(r, H - 0.02, 14), [0, (H - 0.02) / 2, 0]);
      b.add('root', 'paint', C('drumBand'), cylY(r + 0.003, H * 0.22, 14), [0, H * 0.5, 0]);
      [H * 0.33, H * 0.67].forEach(function (y) { b.add('root', 'steel', C('hoop'), torus(r + 0.004, 0.012, 3, 14), [0, y, 0], [PI / 2, 0, 0]); });
      b.add('root', 'steel', C('hoop'), cylY(r - 0.01, 0.01, 14), [0, H - 0.01, 0]);   // lid
      b.add('root', 'steel', C('steel'), cylY(0.03, 0.02, 6), [r * 0.55, H, -r * 0.2]); // bung caps
      b.add('root', 'steel', C('steel'), cylY(0.018, 0.02, 6), [-r * 0.6, H, r * 0.1]);
    },
    weaponRack: function (b, W, H, D) {
      // 2026-11-17 (Laurent): a wall rack that only holds weapons, shown on it and taken with E like free loot.
      // Built floor to top: the panel starts at CONFIG.propModels.weaponRack.panelY; rows from the same block.
      var R = PM().weaponRack, y0 = R.panelY, ph = H - y0, z0 = -D / 2, pt = 0.03, zf = z0 + pt;
      b.add('root', 'steel', C('rack'), bx(W - 0.08, ph - 0.12, pt, 0.006), [0, y0 + (ph - 0.12) / 2, z0 + pt / 2]);           // back panel
      [-1, 1].forEach(function (s) { b.add('root', 'steel', C('camDark'), bx(0.05, ph, 0.06, 0.01), [s * (W / 2 - 0.025), y0 + ph / 2, z0 + 0.03]); }); // side rails
      b.add('root', 'steel', C('camDark'), bx(W, 0.12, 0.07, 0.012), [0, H - 0.06, z0 + 0.035]);                                // header
      b.add('root', 'steel', C('camDark'), bx(W - 0.04, 0.04, 0.05, 0.008), [0, y0 + 0.02, z0 + 0.025]);                        // foot bar
      for (var g = 0; g < 4; g++) b.add('root', 'steel', C('frame'), bx(0.006, ph - 0.2, 0.004), [-W * 0.3 + g * W * 0.2, y0 + ph / 2 - 0.02, zf + 0.002], null, { noWear: true }); // panel grooves
      var slots = [];
      var bw = W - 0.14;
      R.rows.forEach(function (ry) {
        b.add('root', 'steel', C('steel'), bx(bw, 0.035, R.padDepth, 0.008), [0, ry - 0.0175, zf + R.padDepth / 2]);          // magnetic bar
        b.add('root', 'polymer', C('black'), bx(bw - 0.02, 0.006, R.padDepth * 0.85), [0, ry + 0.003, zf + R.padDepth / 2], null, { noWear: true }); // rubber top
        slots.push({ x: 0, y: ry + 0.006, z: zf });
      });
      return { slots: slots, after: function (model) {
        var lit = new THREE.MeshBasicMaterial({ color: C('rackGlow') });
        R.rows.forEach(function (ry) {
          var l = new THREE.Mesh(new THREE.BoxGeometry(bw * 0.8, 0.005, 0.003), lit); l.name = 'led';                // lit line along the bar's front
          l.position.set(0, ry - 0.02, zf + R.padDepth + 0.0015); model.add(l);
        });
      } };
    },
    electric: function (b, W, H, D) {
      // Sci-fi power box (2026-11-17 loop 2): a chamfered housing on a dark wall plate, a recessed door with a lit charge strip,
      // cooling fins on the sides, a heavy latch lever, ribbed conduits going up, and stickers: high voltage, an ID label with a
      // barcode, a chevron strip and an inspection dot
      var z0 = -D / 2, plate = 0.02, bodyD = D - plate - 0.03, zf = z0 + plate + bodyD;  // zf: the front face
      b.add('root', 'steel', C('camDark'), bx(W + 0.08, H + 0.08, plate), [0, H / 2, z0 + plate / 2]);           // wall plate
      [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(function (k) { b.add('root', 'steel', C('steel'), bx(0.02, 0.02, 0.008), [k[0] * (W / 2 + 0.02), H / 2 + k[1] * (H / 2 + 0.02), z0 + plate + 0.004]); }); // bolts
      b.add('root', 'paint', C('electric'), bx(W, H, bodyD, 0.035), [0, H / 2, z0 + plate + bodyD / 2]);                  // housing
      b.add('root', 'paint', C('electricDoor'), bx(W - 0.08, H - 0.1, 0.02, 0.008), [0, H / 2 - 0.01, zf + 0.004]);      // recessed door
      [0.3, 0.72].forEach(function (f) { b.add('root', 'steel', C('camDark'), bx(W - 0.1, 0.008, 0.006), [0, H * f, zf + 0.015], null, { noWear: true }); }); // panel grooves
      b.add('root', 'steel', C('camDark'), bx(W * 0.5, 0.05, 0.012), [-W * 0.08, H * 0.82, zf + 0.016]);               // charge strip frame
      [-1, 1].forEach(function (s) {                                                                                    // cooling fins
        for (var i = 0; i < 3; i++) b.add('root', 'steel', C('steel'), bx(0.03, 0.012, bodyD * 0.7), [s * (W / 2 + 0.012), H * 0.35 + i * 0.06, z0 + plate + bodyD * 0.45]);
      });
      b.add('root', 'steel', C('camDark'), bx(0.04, 0.16, 0.03, 0.008), [W / 2 - 0.08, H * 0.45, zf + 0.025]);         // latch housing
      b.add('root', 'paint', C('hazard'), bx(0.025, 0.12, 0.02, 0.006), [W / 2 - 0.08, H * 0.45 + 0.03, zf + 0.048], [0.35, 0, 0]); // lever
      [-0.22, 0.22].forEach(function (f, k) {                                                                           // ribbed conduits up
        var x = W * f, r = k ? 0.022 : 0.03, z = z0 + plate + 0.05;
        b.add('root', 'steel', C('camDark'), bx(r * 3, 0.03, r * 3, 0.006), [x, H + 0.015, z]);
        b.add('root', 'steel', C('steel'), cylY(r, 0.45, 6), [x, H + 0.25, z]);
        [0.15, 0.35].forEach(function (y) { b.add('root', 'steel', C('camDark'), cylY(r + 0.008, 0.02, 6), [x, H + y, z]); });
      });
      return { after: function (model) {
        face(model, chargeStrip(), null, W * 0.48, 0.035, [-W * 0.08, H * 0.82, zf + 0.0225]);                           // glowing
        face(model, hvSticker(), null, 0.13, 0.13, [W * 0.12, H * 0.56, zf + 0.0145], [0, 0, 0.04], true);
        face(model, idLabel(), null, 0.16, 0.08, [-W * 0.18, H * 0.5, zf + 0.0145], [0, 0, -0.02], true);
        face(model, chevronSticker(), null, W - 0.12, 0.035, [0, H * 0.12, zf + 0.0145], null, true);
        face(model, dotSticker(), null, 0.04, 0.04, [-W * 0.3, H * 0.2, zf + 0.0145], null, true);
      } };
    }
  };

  MODELS.posterLarge = MODELS.poster; // 2026-11-24 (Laurent): the large poster, for map plans; same sheet and tape, its own A to Z
  // 2026-11-25 (R1447 C): the bottom of a ceiling run above the floor it hangs over: def.y, else hang m under the ceiling (ch = the
  // room's height over that floor), never under ceiling.minY. The model (ceiling-props.js) runs its hangers from there up to ch.
  function hangY(def, ch) {
    var Cg = PM().ceiling || {}, hg = (Cg.hang || {})[def.type] || 0;
    if (def.y != null) return def.y;
    return Math.max((Cg.lowOk || []).indexOf(def.type) >= 0 ? 0 : (Cg.minY || 0), (ch || 3) - hg - (def.h || 0));
  }
  function has(type) { return !!MODELS[type]; }
  function fixture(type) { return (PM().fixtures || []).indexOf(type) >= 0; }
  // y of the prop's bottom above the floor (wall props) or of its top (the camera hangs from the ceiling)
  // 2026-11-18: def.base (below 0 in a sunk room) is the floor it stands on; the camera hangs from the ceiling, which stays put
  function baseY(def, ceil) {
    if (def.type === 'camera') return Math.max(0, (ceil || 3) - def.h);
    var b = def.base || 0;
    if (def.y != null) return b + def.y;
    var HG = ((PM().ceiling || {}).hang || {})[def.type]; // 2026-11-25 (R1447 C): a ceiling run with no y hugs the ceiling (models/ceiling-props.js)
    if (HG != null) return b + hangY(def, ceil != null ? ceil - b : null);
    var D = (PM().defaultY || {})[def.type];
    var LW = (PM().lowY || {})[def.type]; if (LW && ceil != null && ceil - b < LW[0]) D = LW[1]; // 2026-11-25 (ceiling set C4): a lower default in a low room: [room height under, y]
    return b + (D == null ? 0 : D);
  }

  // ---------- Model cache (2026-11-24 performance: Asclepius builds 17,231 props, 2,004 of them the same tall cabinet; 5.7 s of its load) ----------
  // A prop's model is built once per look and copied (meshes share the geometry and materials; StaticBatch.merge copies the
  // geometry before it changes it). The look is: the type, its size, the room height, and the value of every def field the
  // type's model function has read so far (a Proxy records them; when a type reads a new field, its stored models are dropped).
  // A type is never cached when its model reads every field (Object.keys) or writes to def, or its meshes carry anything a copy
  // would lose (own properties, onBeforeRender, userData that is not plain data or its own parts). spec.after runs before it is stored. Off: CONFIG.propModels.buildCache = false.
  // PropLook.cacheInfo() -> { hits, built, types: { type: { fields, models, off } } }.
  var modelCache = {}, cacheStats = { hits: 0, built: 0 }, plainKeys = null;
  function cacheType(type) {
    if (PM().buildCache === false || typeof Proxy === 'undefined') return null;
    var T = modelCache[type] || (modelCache[type] = { fields: [], map: new Map(), off: false });
    return T.off ? null : T;
  }
  function cacheKey(T, def, W, H, D, ch) {
    var k = W + '|' + H + '|' + D + '|' + ch;
    for (var i = 0; i < T.fields.length; i++) { var v = def[T.fields[i]]; k += '|' + (v === undefined ? '~' : JSON.stringify(v)); }
    return k;
  }
  function track(def) {
    var t = { reads: {}, all: false };
    t.proxy = new Proxy(def, {
      get: function (o, k, r) { if (typeof k === 'string') t.reads[k] = 1; return Reflect.get(o, k, r); },
      has: function (o, k) { if (typeof k === 'string') t.reads[k] = 1; return Reflect.has(o, k); },
      getOwnPropertyDescriptor: function (o, k) { if (typeof k === 'string') t.reads[k] = 1; return Reflect.getOwnPropertyDescriptor(o, k); },
      ownKeys: function (o) { t.all = true; return Reflect.ownKeys(o); },
      set: function (o, k, v) { t.all = true; o[k] = v; return true; } // a model that writes to its def is never cached
    });
    return t;
  }
  // userData a copy can carry: plain data, and references to the model's own parts (WeaponKit's userData.parts), which the
  // copy points at its own parts. Anything else (a material, a vector, an outside object) makes the type uncached.
  function dataOk(v, inTree, depth) {
    if (v === null || typeof v !== 'object') return typeof v !== 'function';
    if (v.isObject3D) return inTree.has(v);
    if (depth > 6) return false;
    var pr = Object.getPrototypeOf(v); if (pr !== Object.prototype && pr !== Array.prototype) return false;
    for (var k in v) if (!dataOk(v[k], inTree, depth + 1)) return false;
    return true;
  }
  function copyData(v, map) {
    if (v === null || typeof v !== 'object') return v;
    if (v.isObject3D) return map.get(v);
    var out = Array.isArray(v) ? [] : {}; for (var k in v) out[k] = copyData(v[k], map); return out;
  }
  function copySafe(model) { // everything cloneModel() keeps: the standard fields of its kind of object, userData as above
    if (!plainKeys) plainKeys = new Map();
    var ok = true, inTree = new Set(); model.traverse(function (o) { inTree.add(o); });
    model.traverse(function (o) {
      if (!ok) return;
      var C = o.constructor, std = plainKeys.get(C);
      if (std === undefined) { std = {}; try { Object.keys(new C()).forEach(function (k) { std[k] = 1; }); } catch (e) { std = null; } plainKeys.set(C, std); }
      if (!std) { ok = false; return; }
      for (var k in o) if (Object.prototype.hasOwnProperty.call(o, k) && !std[k]) { ok = false; return; }
      if (!dataOk(o.userData, inTree, 0)) ok = false;
    });
    return ok;
  }
  // three.js clone() with userData copied by copyData (its own copy writes userData through JSON, which would turn parts into text)
  function cloneModel(src) {
    var nodes = [], datas = [];
    src.traverse(function (o) { nodes.push(o); datas.push(o.userData); o.userData = {}; });
    var out;
    try { out = src.clone(); } finally { nodes.forEach(function (o, i) { o.userData = datas[i]; }); }
    var map = new Map(), i = 0; out.traverse(function (o) { map.set(nodes[i++], o); });
    i = 0; out.traverse(function (o) { o.userData = copyData(datas[i++], map); });
    return out;
  }
  function cacheStore(T, def, W, H, D, ch, tr, spec, model) {
    if (tr.all || !copySafe(model)) { T.off = true; T.map.clear(); return; } // spec.after has run on it (its reads of def went through the Proxy too)
    var fresh = Object.keys(tr.reads).filter(function (f) { return T.fields.indexOf(f) < 0; });
    if (fresh.length) { T.fields = T.fields.concat(fresh).sort(); T.map.clear(); }
    T.map.set(cacheKey(T, def, W, H, D, ch), { spec: spec, model: cloneModel(model) });
  }
  function cacheInfo() {
    var types = {}; Object.keys(modelCache).forEach(function (t) { var T = modelCache[t]; types[t] = { fields: T.fields.slice(), models: T.map.size, off: T.off }; });
    return { hits: cacheStats.hits, built: cacheStats.built, types: types };
  }
  function cacheClear() { modelCache = {}; cacheStats = { hits: 0, built: 0 }; }

  function build(def, ceil) {
    var fac = def.facing || 's', turn = { s: 0, n: PI, e: PI / 2, w: -PI / 2 }[fac] || 0, side = fac === 'e' || fac === 'w';
    var W = side ? def.d : def.w, D = side ? def.w : def.d, H = def.h;
    if (typeof def.yaw === 'number') { turn = def.yaw; W = def.mw != null ? def.mw : def.w; D = def.md != null ? def.md : def.d; } // 2026-11-18: any angle (a slanted wall); mw, md its own size (map-loader turnProp)
    var group = new THREE.Group(); group.position.set(def.x || 0, baseY(def, ceil), def.z || 0); group.rotation.y = turn;
    var ch = ceil != null ? ceil - (def.base || 0) : ceil; // the room's height over the floor it stands on
    var T = cacheType(def.type), key = T ? cacheKey(T, def, W, H, D, ch) : null, hit = key !== null ? T.map.get(key) : null, spec, model, tr = null;
    if (hit) { spec = hit.spec; model = cloneModel(hit.model); cacheStats.hits++; }
    else {
      var b = WeaponKit.builder({ texelsPerMetre: PM().texelsPerMetre, smooth: PM().smooth, edge: PM().edge }); // smooth, edge: 2026-11-23 (R1381)
      tr = T ? track(def) : null;
      spec = MODELS[def.type](b, W, H, D, tr ? tr.proxy : def, ch) || {}; model = b.build('prop:' + def.type);
      cacheStats.built++;
    }
    group.add(model);
    if (!hit) {
      if (spec.after) spec.after(model);
      if (def.type === 'stoolFallen' || spec.settle) { // settle the knocked-over stool (and F1 chair) on the floor, centred on its spot
        model.updateMatrixWorld(true); var bb = new THREE.Box3().setFromObject(model);
        model.position.set(-(bb.min.x + bb.max.x) / 2, -bb.min.y, -(bb.min.z + bb.max.z) / 2);
      }
      model.traverse(function (m) { if (m.isMesh) { m.castShadow = !spec.noShadow && !m.material.isMeshBasicMaterial && !m.material.transparent; m.receiveShadow = true; } }); // 2026-11-18: glass and liquid (specimen tank) cast no shadow
      if (tr) cacheStore(T, def, W, H, D, ch, tr, spec, model);
    }
    // 2026-11-25 (ceiling set C2): spec.each(model, def) runs on every piece, built or copied, with the plain def (not tracked, so
    // what it reads never splits the cache): the hanging lamps point their glow meshes at their floor's shared glow material.
    if (spec.each) spec.each(model, def);
    // slots (the weapon rack): where items go, in world space, with the way the rack faces (yaw)
    var slots = (spec.slots || []).map(function (q) { group.updateMatrixWorld(true); var v = group.localToWorld(new THREE.Vector3(q.x, q.y, q.z)); return { x: v.x, y: v.y, z: v.z, yaw: turn }; });
    var solids = spec.solids ? spec.solids.map(function (q) { // F1: world-space boxes (the L-shaped desk)
      group.updateMatrixWorld(true); var v = group.localToWorld(new THREE.Vector3(q.x, 0, q.z)), sw = Math.abs(Math.cos(turn)) > 0.5;
      return { x: v.x, z: v.z, w: sw ? q.w : q.d, d: sw ? q.d : q.w, h: q.h, walk: q.walk, stepUp: q.stepUp, aiStepUp: q.aiStepUp, aiFree: q.aiFree, noOver: q.noOver }; // noOver (2026-11-19): glass above it, Pirates never fire over // S5: the shuttle's ramp and bay floor
    }) : null;
    var bay = null; // S5 (2026-11-18): a walk-in bay (the shuttle): its rectangle and the way in, in world space
    if (spec.bay) {
      group.updateMatrixWorld(true); var q = spec.bay;
      var rect = function (r) { var xs = [], zs = []; [[r.x0, r.z0], [r.x1, r.z0], [r.x0, r.z1], [r.x1, r.z1]].forEach(function (k) { var v = group.localToWorld(new THREE.Vector3(k[0], 0, k[1])); xs.push(v.x); zs.push(v.z); });
        return { x0: Math.min.apply(null, xs), x1: Math.max.apply(null, xs), z0: Math.min.apply(null, zs), z1: Math.max.apply(null, zs) }; };
      var dv = group.localToWorld(new THREE.Vector3(q.door.x, 0, q.door.z));
      bay = rect(q); bay.door = { x: dv.x, z: dv.z }; bay.mouth = rect(q.mouth); bay.foot = rect(q.foot);
    }
    var shelf = null; // 2026-11-19: an open rack inside the prop (the shuttle's gear rack) in world space: { x0..z1, ys, busy } (loot.js shelfSpawn)
    if (spec.shelf) {
      group.updateMatrixWorld(true); var sq = spec.shelf, wp = function (x, y, z) { return group.localToWorld(new THREE.Vector3(x, y, z)); };
      var c0 = wp(sq.x0, 0, sq.z0), c1 = wp(sq.x1, 0, sq.z1);
      shelf = { x0: Math.min(c0.x, c1.x), x1: Math.max(c0.x, c1.x), z0: Math.min(c0.z, c1.z), z1: Math.max(c0.z, c1.z), ys: sq.ys.map(function (y) { return group.position.y + y; }),
        busy: (sq.busy || []).map(function (q) { var v = wp(q.x, q.y, q.z); return { x: v.x, y: v.y, z: v.z, r: q.r }; }) };
    }
    return { group: group, model: model, tris: WeaponKit.tris(model), slots: slots, surfaces: spec.surfaces || [], solids: solids, bay: bay, shelf: shelf, spec: spec };
  }
  // Power glow (2026-11-18, R733 B): parts that glow faintly while their floor's Fusebox is on (the surgical lamp's lenses;
  // the holo table of S4 can use it too). glowMat(id, x, make): make() -> a material whose colour is the full glow; one per
  // prop id (a rebuild replaces it), so each prop's glowing parts merge into one mesh. setPower(fn): fn(x) -> is the floor
  // at x powered (game.js applyPower passes powerAt); off = colour black (the glow layers are additive, so black adds nothing).
  var glows = {};
  // 2026-11-18 (R751): the glow material gets its own onBeforeCompile (a no-op), so batch.js never swaps it for a look-alike
  // (every glow starts black, so two props' glows looked the same at merge time and one lost its switch).
  function glowMat(id, x, make) { var m = make(); m.onBeforeCompile = function () {}; glows[id] = { mat: m, x: x, base: m.color.clone(), on: false }; m.color.setScalar(0); return m; }
  function setPower(fn) { Object.keys(glows).forEach(function (k) { var g = glows[k], on = !fn || !!fn(g.x); g.on = on; if (on) g.mat.color.copy(g.base); else g.mat.color.setScalar(0); }); }
  function glowState() { return Object.keys(glows).map(function (k) { return { id: k, on: glows[k].on }; }); }
  // R751 (2026-11-18): animated canvas textures (the radio transmitter's blinking LEDs and scope screens). anim(key, w, h, draw)
  // -> one CanvasTexture per key, drawn by draw(ctx, w, h, t); tick(t) (seconds; game.js frame, the prop viewer) redraws them
  // all at most every CONFIG.propModels.animStep s. The texture object stays the same, so merged room meshes keep showing it.
  var anims = {}, animT = -1e9;
  function anim(key, w, h, draw) {
    if (anims[key]) return anims[key].tex;
    var cv = document.createElement('canvas'); cv.width = w; cv.height = h; var x = cv.getContext('2d'); draw(x, w, h, 0);
    var t = new THREE.CanvasTexture(cv); t.magFilter = THREE.NearestFilter;
    anims[key] = { tex: t, x: x, w: w, h: h, draw: draw }; return t;
  }
  function tick(t) {
    if (t - animT < (PM().animStep || 0.1)) return; animT = t;
    for (var k in anims) { var a = anims[k]; a.draw(a.x, a.w, a.h, t); a.tex.needsUpdate = true; }
  }
  var types = Object.keys(MODELS);
  function define(type, fn, opt) { if (!MODELS[type]) types.push(type); MODELS[type] = fn; options[type] = opt; }
  var kit = { bx: bx, cylY: cylY, cylX: cylX, cylZ: cylZ, torus: torus, roundSlab: roundSlab, canvasTex: canvasTex, face: face, seeded: seeded, hex: hex,
    textScreen: textScreen, graphScreen: graphScreen, wear: wear, counterBase: counterBase, C: C, PM: PM,
    model: function (t) { return MODELS[t]; } }; // 2026-11-21: another prop's model function, to build it inside a set piece (the stall row's cell toilets)
  return { hangY: hangY, cacheInfo: cacheInfo, cacheClear: cacheClear, build: build, has: has, fixture: fixture, baseY: baseY, options: options, types: types, define: define, kit: kit, glowMat: glowMat, setPower: setPower, glowState: glowState, anim: anim, tick: tick };
})();
