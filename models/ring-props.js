// RingProps (Ring Station set pieces, `ring-props-build-plan.md`, 2026-11-18): the props the Ring Station map lacked, added to
// PropLook with PropLook.define (same build rules as office-look.js: built at the origin, front = +z, floor = y 0, sized from
// the BluuPrints footprint, turned by facing or yaw; solid = the footprint box; never looted). One look each, Claude's proposal
// in the game's sci-fi style (pale ship panel, gunmetal, dead cyan light lines, no wood); colours CONFIG.propModels.colours,
// budgets CONFIG.propModels.budgets (the prop viewer marks anything over).
//   S5 (2026-11-18): shuttle (the four hangars; R713 B: an open ramp up into a small bay; collision PropRules.shuttleSolids, several boxes)
//   S4 (2026-11-18): radioTransmitter (Deep Space Radio Room; R751: blinking LEDs and live scopes, PropLook.anim / tick), relayMast (Communication Control Centre annex), holoTable (Bridge;
//     a faint hologram while the floor is powered, R712 B), evaSuitRack (EVA Access; def.emptyBay = the bare hanger, default 3)
//   S3 (2026-11-18): operatingTable, surgicalLamp (a ceiling fixture; def.y = its lowest point), surgicalArm, scannerBed (Research
//     Room), cooker (Kitchen)
//   S2 (2026-11-18): specimenTank (Bio Storage; def.broken true / false, else seeded from the id by CONFIG.propModels.specimenTank.brokenShare)
//   S1 (2026-11-18): waterTank (Life Support), oxygenTank (Water Treatment), wasteTank (Waste Treatment), generator (both engine
//     rooms; def.plate = its number '01' to '04', else the digits of def.label)
(function () {
  if (typeof PropLook === 'undefined' || !PropLook.define) return;
  var PI = Math.PI, K = PropLook.kit, C = K.C, bx = K.bx, cylY = K.cylY, cylX = K.cylX, cylZ = K.cylZ;
  function coneY(r, rTop, h, n) { var g = WeaponKit.cyl(r, h, n, rTop); g.rotateX(PI / 2); return g; } // upright, rTop at the top

  // ---------- shared tank kit ----------
  // base ring, body, bands and a shoulder dome; returns the radius and the top of the shoulder
  function tank(b, W, D, H, o) {
    var R = Math.min(W, D) / 2, r = R * (o.body || 0.85), y0 = o.base || 0.15, top = H - (o.dome || 0.25), n = o.n || 16;
    b.add('root', 'steel', C('sciTrim'), cylY(R * 0.95, y0, o.nBase || 12), [0, y0 / 2, 0]);                          // base ring
    b.add('root', o.kind || 'paint', C(o.colour || 'tankShell'), cylY(r, top - y0, n), [0, (y0 + top) / 2, 0]);     // body
    (o.bands || []).forEach(function (f) { b.add('root', 'steel', C('sciTrim'), cylY(r + 0.02, o.bandH || 0.06, o.nBand || 10), [0, y0 + (top - y0) * f, 0]); });
    b.add('root', o.kind || 'paint', C(o.colour || 'tankShell'), coneY(r, r * (o.neck || 0.45), H - top, o.nDome || n), [0, top + (H - top) / 2, 0]); // shoulder dome
    return { R: R, r: r, y0: y0, top: top };
  }
  function pipeUp(b, x, z, y0, ceil, H, rad) { // a pipe from y0 up into the ceiling (or 0.4 m above the top with no ceiling)
    var top = Math.max(H + 0.4, ceil || 0), len = top - y0; if (len <= 0.05) return;
    b.add('root', 'rusty', C('pipe'), cylY(rad, len, 6), [x, y0 + len / 2, z]);
  }
  function flangeZ(b, x, y, z, rad, len) { // a short stub out of the front with a flange
    b.add('root', 'steel', C('steel'), cylZ(rad, len, 6), [x, y, z + len / 2]);
    b.add('root', 'steel', C('sciTrim'), cylZ(rad + 0.04, 0.03, 8), [x, y, z + len]);
  }

  // ---------- Water tank (Life Support) ----------
  // 2026-11-20 (Laurent: "A smaller watertank"): the same model drawn by 'waterTankSmall' too; k scales the fixed-size
  // details (label plate, sight glass, drain stub, base, dome, pipe) under the big tank's 1.8 m (k = 1 at 1.8 m and up, so the big one is unchanged)
  function waterTankModel(b, W, H, D, def, ceil) {
    var k = Math.max(0.45, Math.min(1, Math.min(W, D) / 1.8));
    var t = tank(b, W, D, H, { bands: [0.3, 0.72], dome: 0.25 * k, base: 0.15 * k, bandH: 0.06 * Math.max(0.7, k) });
    var zf = t.r + 0.005;
    b.add('root', 'polymer', C('glass'), bx(0.08 * k, (t.top - t.y0) * 0.55, 0.02), [t.r * 0.45, t.y0 + (t.top - t.y0) * 0.45, zf - 0.03], [0, 0.45, 0], { noWear: true }); // sight-glass strip
    b.add('root', 'paint', C('accent'), bx(0.02, (t.top - t.y0) * 0.5, 0.012), [t.r * 0.45 - 0.06 * k, t.y0 + (t.top - t.y0) * 0.45, zf - 0.04], [0, 0.45, 0], { noWear: true }); // dead level light
    b.add('root', 'steel', C('sciTrim'), bx(0.32 * k, 0.18 * k, 0.02), [-t.r * 0.4, t.y0 + (t.top - t.y0) * 0.55, zf - 0.04], [0, -0.42, 0]);   // label plate
    flangeZ(b, 0, t.y0 + 0.25 * k, t.r - 0.05, 0.07 * k, Math.max(0.05, t.R - t.r - 0.03));                    // drain valve stub (inside the footprint)
    pipeUp(b, 0, 0, H - 0.02, ceil, H, 0.08 * Math.max(0.6, k));                                                   // feed into the ceiling
  }
  PropLook.define('waterTankSmall', waterTankModel, { name: 'Water tank (small)', note: 'A smaller copy of the Life Support water tank (default 1.0 x 1.0 x 1.6 m; 2026-11-20): the same pale cylinder on a gunmetal base ring, two bands, shoulder dome, dead sight glass and level light, label plate, drain stub and feed pipe into the ceiling, the small parts scaled down with it.' });
  PropLook.define('waterTank', waterTankModel, { name: 'Water tank', note: 'Ring Station S1 (Life Support): an upright pale ship-panel cylinder on a gunmetal base ring, two gunmetal bands, a shoulder dome, a dark sight-glass strip with a dead cyan level light, a label plate, a drain stub at the bottom and a feed pipe up into the ceiling.' });

  // ---------- Oxygen tank (Water Treatment) ----------
  PropLook.define('oxygenTank', function (b, W, H, D, def, ceil) {
    var R = Math.min(W, D) / 2, r = R * 0.78, leg = 0.45, top = H - 0.55;
    for (var i = 0; i < 4; i++) { var a = PI / 4 + i * PI / 2; b.add('root', 'steel', C('sciTrim'), bx(0.12, leg + 0.2, 0.12), [Math.sin(a) * r * 0.8, (leg + 0.2) / 2, Math.cos(a) * r * 0.8]); } // legs
    b.add('root', 'paint', C('tankShell'), coneY(r * 0.35, r, 0.35, 10), [0, leg + 0.175, 0]);                       // bottom dome
    b.add('root', 'paint', C('tankShell'), cylY(r, top - leg - 0.35, 14), [0, (leg + 0.35 + top) / 2, 0]);          // body
    b.add('root', 'paint', C('hazard'), cylY(r + 0.012, 0.18, 12), [0, leg + 0.35 + (top - leg - 0.35) * 0.62, 0], null, { noWear: true }); // hazard band
    b.add('root', 'paint', C('tankShell'), coneY(r, r * 0.5, 0.35, 14), [0, top + 0.175, 0]);                        // shoulder
    b.add('root', 'paint', C('tankShell'), coneY(r * 0.5, r * 0.18, 0.2, 10), [0, top + 0.45, 0]);                   // crown
    var vy = leg + 0.35 + (top - leg - 0.35) * 0.3, zf = r - 0.02;                                                 // valve cluster on the front
    b.add('root', 'steel', C('sciTrim'), bx(0.36, 0.24, 0.16), [0, vy, zf + 0.06]);
    b.add('root', 'paint', C('valve'), cylZ(0.05, 0.12, 6), [-0.1, vy, zf + 0.2]);                                 // red valve (inside the footprint)
    b.add('root', 'steel', C('steel'), cylZ(0.07, 0.03, 8), [0.11, vy + 0.03, zf + 0.155]);                         // gauge
    pipeUp(b, 0, 0, H - 0.02, ceil, H, 0.07);
    return { after: function (model) { K.face(model, gaugeTex(), null, 0.12, 0.12, [0.11, vy + 0.03, zf + 0.172], null, true); } };
  }, { name: 'Oxygen tank', note: 'Ring Station S1 (Water Treatment): a tall pale pressure vessel on four gunmetal legs, domed at the bottom, shoulder and crown, a yellow hazard band, a valve cluster with a red valve and a pressure gauge on the front, a pipe up into the ceiling.' });
  function gaugeTex() {
    return K.canvasTex('ring-gauge', 32, 32, function (x) {
      x.fillStyle = '#d8d6cc'; x.beginPath(); x.arc(16, 16, 15, 0, 7); x.fill(); x.strokeStyle = '#1b1b1b'; x.lineWidth = 2;
      x.beginPath(); x.arc(16, 16, 11, PI * 0.75, PI * 2.25); x.stroke(); x.fillStyle = '#b8231c'; x.fillRect(22, 7, 3, 4);
      x.beginPath(); x.moveTo(16, 16); x.lineTo(9, 21); x.stroke();                                                    // needle near empty
    });
  }

  // ---------- Waste tank (Waste Treatment) ----------
  PropLook.define('wasteTank', function (b, W, H, D, def, ceil) {
    var t = tank(b, W, D, H, { colour: 'wasteTank', kind: 'rusty', body: 0.88, base: 0.2, dome: H * 0.12, neck: 0.32, n: 20, nBase: 16,
      bands: [0.22, 0.5, 0.78], bandH: 0.09, nBand: 16 });
    b.add('root', 'steel', C('sciTrim'), cylY(t.r * 0.32 * 0.9, 0.1, 10), [0, H + 0.05, 0]);                         // top hatch
    var zf = t.r, hy = t.y0 + (t.top - t.y0) * 0.36;                                                                // inspection hatch, off to the left
    b.add('root', 'steel', C('sciTrim'), bx(0.62, 0.62, 0.06), [-t.r * 0.42, hy, zf * Math.cos(0.45) + 0.0], [0, -0.45, 0]);
    b.add('root', 'steel', C('steel'), bx(0.3, 0.04, 0.05), [-t.r * 0.42 + 0.02, hy, zf * Math.cos(0.45) + 0.05], [0, -0.45, 0]); // its handle
    var lx = t.r * 0.25, lz = Math.sqrt(Math.max(0, t.r * t.r - lx * lx)) + 0.08, rail = H - 0.05;              // ladder up the front
    [-0.2, 0.2].forEach(function (s) { b.add('root', 'steel', C('steel'), bx(0.04, rail, 0.04), [lx + s, rail / 2, lz]); });
    for (var y = 0.35; y < rail - 0.1; y += 0.32) b.add('root', 'steel', C('steel'), bx(0.4, 0.03, 0.03), [lx, y, lz]);
    flangeZ(b, t.r * 0.55, t.y0 + 0.3, Math.sqrt(t.r * t.r - t.r * t.r * 0.3) - 0.05, 0.1, 0.25);                     // outlet
    pipeUp(b, -t.r * 0.35, -t.r * 0.35, H - (t.top < H ? (H - t.top) * 0.5 : 0), ceil, H, 0.1);                    // vent pipe from the shoulder
  }, { name: 'Waste tank', note: 'Ring Station S1 (Waste Treatment): a squat stained olive tank on a gunmetal base, three gunmetal ribs, a low shoulder with a top hatch, a bolted inspection hatch, a steel ladder up its front, an outlet stub and a vent pipe into the ceiling.' });

  // ---------- Generator (engine rooms) ----------
  function plateOf(def) { var p = def.plate != null ? String(def.plate) : (String(def.label || '').match(/\d+/) || ['00'])[0]; return ('00' + p).slice(-2); }
  function plateTex(n) {
    return K.canvasTex('gen-plate-' + n, 64, 32, function (x, w, h) {
      x.fillStyle = '#d9d6cb'; x.fillRect(0, 0, w, h); x.fillStyle = '#1b1b1b'; x.fillRect(0, 0, w, 9);
      x.fillStyle = '#d9d6cb'; x.font = 'bold 7px Verdana, sans-serif'; x.textAlign = 'center'; x.fillText('GENERATOR', w / 2, 7);
      x.fillStyle = '#1b1b1b'; x.font = 'bold 20px Verdana, sans-serif'; x.fillText(n, w / 2, 29);
      K.wear(x, w, h, n.charCodeAt(1) * 7 + 3);
    });
  }
  PropLook.define('generator', function (b, W, H, D, def, ceil) {
    var skid = 0.16, cw = W * 0.86, cd = D * 0.72, ch = H * 0.42, zf = cd / 2;
    [-1, 1].forEach(function (s) { b.add('root', 'steel', C('dark'), bx(W, skid, 0.16), [0, skid / 2, s * (D / 2 - 0.08)]); }); // skid rails
    b.add('root', 'paint', C('hazard'), bx(W, 0.05, 0.005), [0, skid * 0.5, D / 2 + 0.003], null, { noWear: true });
    b.add('root', 'paint', C('genCase'), bx(cw, ch, cd, 0.04), [0, skid + ch / 2, 0]);                                // lower casing
    b.add('root', 'steel', C('sciTrim'), bx(cw + 0.04, 0.08, cd + 0.04), [0, skid + ch, 0]);                          // deck
    var tr = Math.min(cd * 0.42, (H - skid - ch) * 0.42), ty = skid + ch + 0.04 + tr, tl = cw * 0.78;            // turbine drum on top
    b.add('root', 'paint', C('genCase'), cylX(tr, tl, 16), [0, ty, 0]);
    [-1, 1].forEach(function (s) { b.add('root', 'steel', C('sciTrim'), cylX(tr + 0.06, 0.12, 16), [s * (tl / 2 - 0.02), ty, 0]); }); // end rings
    [-0.22, 0.22].forEach(function (f) { b.add('root', 'steel', C('sciTrim'), bx(0.2, tr + 0.08, cd * 0.7), [f * tl, skid + ch + (tr + 0.08) / 2, 0]); }); // saddles
    [-1, 1].forEach(function (s) {                                                                               // cooling fins on both sides
      for (var i = 0; i < 6; i++) b.add('root', 'steel', C('steel'), bx(0.06, ch * 0.7, 0.025), [s * (cw / 2 + 0.03), skid + ch * 0.5, -cd * 0.36 + i * cd * 0.144]);
    });
    var py = skid + ch * 0.55;                                                                                    // control panel on the front, sloped
    b.add('root', 'steel', C('sciTrim'), WeaponKit.profile([[0.16, 0], [0.04, 0.42], [0, 0.42], [0, 0]], 0.7), [-cw * 0.22, py - 0.21, zf], null, { noWear: true });
    b.add('root', 'polymer', C('glass'), bx(0.56, 0.26, 0.004), [-cw * 0.22, py + 0.01, zf + 0.105], [-0.28, 0, 0], { noWear: true });
    b.add('root', 'paint', C('accent'), bx(0.5, 0.012, 0.006), [-cw * 0.22, py - 0.16, zf + 0.15], [-0.28, 0, 0], { noWear: true });
    b.add('root', 'steel', C('sciTrim'), bx(0.42, 0.24, 0.02), [cw * 0.25, py + 0.05, zf + 0.01]);                   // number plate backing
    var top = Math.max(H + 0.4, ceil || 0);                                                                       // three conduits into the ceiling
    [-0.3, 0, 0.3].forEach(function (f) {
      var x = f * tl, z = -cd * 0.3, y0 = ty + tr * 0.4, len = def && def.loose ? 0.35 : top - y0; // loose (2026-11-19): unplugged stubs
      b.add('root', 'steel', C('sciTrim'), bx(0.22, 0.12, 0.22), [x, y0, z]);
      if (len > 0.1) b.add('root', 'rusty', C('pipe'), cylY(0.09, len, 6), [x, y0 + len / 2, z]);
    });
    var n = plateOf(def);
    return { after: function (model) { K.face(model, plateTex(n), null, 0.38, 0.19, [cw * 0.25, py + 0.05, zf + 0.0215], null, true); } };
  }, { name: 'Generator', note: 'Ring Station S1 (both engine rooms): a cased power generator on a dark skid with a hazard strip: a gunmetal-trimmed lower casing with cooling fins down both sides, a turbine drum on two saddles with end rings, a sloped control panel with a dead screen and a cyan light line, a number plate (GENERATOR 01 to 04, from the map), three conduits up into the ceiling (loose: true: unplugged, short stubs).' });
  // ---------- Specimen tank (Bio Storage, S2; R711 C: a dark Astropod shape in murky dead liquid, some broken and empty) ----------
  // Glass and liquid are see-through: one shared material each (so a room's tanks still merge into one draw call per material,
  // src/batch.js), added after the build as plain meshes; they cast no shadow (prop-look.js skips transparent parts).
  var seeMats = {};
  function seeMat(key, colour, opacity) {
    if (seeMats[key]) return seeMats[key];
    return (seeMats[key] = new THREE.MeshLambertMaterial({ color: colour, transparent: true, opacity: opacity, depthWrite: false }));
  }
  function ST() { return CONFIG.propModels.specimenTank || {}; }
  function brokenOf(def) {
    if (def.broken != null) return !!def.broken;
    var h = 0, s = String(def.id || 'x'); for (var i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) % 2147483647;
    return K.seeded(h + 11)() < (ST().brokenShare || 0);
  }
  PropLook.define('specimenTank', function (b, W, H, D, def, ceil) {
    var R = Math.min(W, D) / 2, rb = R * 0.95, rg = R * 0.77, y0 = 0.32, capH = 0.22, domeH = 0.12, y1 = H - capH - domeH, hg = y1 - y0;
    var broken = brokenOf(def), r = (function () { var h = 7, s = String(def.id || 'x'); for (var i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) % 2147483647; return K.seeded(h + 3); })();
    b.add('root', 'steel', C('sciTrim'), cylY(rb, y0, 12), [0, y0 / 2, 0]);                                           // base
    b.add('root', 'steel', C('sciTrim'), cylY(R * 0.92, capH, 10), [0, y1 + capH / 2, 0]);                          // cap
    b.add('root', 'steel', C('sciTrim'), coneY(R * 0.92, R * 0.35, domeH, 8), [0, y1 + capH + domeH / 2, 0]);       // cap dome
    [PI, PI / 3, -PI / 3].forEach(function (a) { b.add('root', 'steel', C('steel'), bx(0.05, hg, 0.05), [Math.sin(a) * (rg + 0.05), y0 + hg / 2, Math.cos(a) * (rg + 0.05)]); }); // three struts, none in front
    b.add('root', 'polymer', C('glass'), bx(0.22, 0.1, 0.02), [0, y0 * 0.6, rb + 0.005], null, { noWear: true }); // dead read-out on the base (in front of its round side)
    b.add('root', 'paint', C('accent'), bx(0.18, 0.008, 0.004), [0, y0 * 0.6 - 0.07, rb + 0.012], null, { noWear: true });
    pipeUp(b, 0, -R * 0.3, H - 0.02, ceil, H, 0.05);                                                              // feed line into the ceiling
    if (broken) b.add('root', 'polymer', C('residue'), cylY(rg * 0.95, 0.006, 8), [0, y0 + 0.003, 0], null, { noWear: true }); // dried residue where the liquid was
    else { // the specimen: a dark hunched shape, segments and folded legs (not the real model), a little different per tank
      var sy = y0 + hg * (0.38 + r() * 0.12), tilt = (r() - 0.5) * 0.5;
      [[0.24, 0.22, 0.36, 0, sy, -0.06, 0.5 + tilt], [0.22, 0.2, 0.28, 0, sy + 0.24, 0.06, tilt], [0.15, 0.13, 0.15, 0, sy + 0.38, 0.16, -0.35 + tilt]]
        .forEach(function (q) { b.add('root', 'polymer', C('specimen'), bx(q[0], q[1], q[2]), [q[3], q[4], q[5]], [q[6], 0, 0], { noWear: true }); }); // abdomen, thorax, head
      [[-1, 0.08], [1, 0.08], [-1, -0.08], [1, -0.08]].forEach(function (k) { b.add('root', 'polymer', C('specimen'), bx(0.03, 0.34, 0.03), [k[0] * 0.15, sy + 0.08, k[1]], [k[1] * 2, 0, k[0] * 0.8], { noWear: true }); }); // folded legs
    }
    var shards = [];
    if (broken) { // jagged teeth left in the base and one hanging from the cap; pieces on the base and in the footprint's corners
      for (var i = 0; i < 3; i++) { var a = r() * PI * 2, th = 0.25 + r() * 0.55; shards.push([0.16 + r() * 0.08, th, 0.01, Math.sin(a) * rg, y0 + th / 2, Math.cos(a) * rg, [(r() - 0.5) * 0.3, a, (r() - 0.5) * 0.4]]); }
      var ha = r() * PI * 2; shards.push([0.2, 0.35, 0.01, Math.sin(ha) * rg, y1 - 0.18, Math.cos(ha) * rg, [0.15, ha, 0.3]]);
      [[1, 1], [-1, 1], [1, -1], [-1, -1]].forEach(function (k, j) { var e = R * 0.78 + r() * R * 0.05; shards.push([0.06 + r() * 0.04, 0.008, 0.04 + r() * 0.03, k[0] * e, 0.004, k[1] * e, [0, r() * PI, 0]]); }); // in the footprint's corners, outside the round base
      shards.push([0.12, 0.008, 0.07, (r() - 0.5) * rg, y0 + 0.01, (r() - 0.5) * rg, [0, r() * PI, 0]]);
    }
    return { after: function (model) {
      var S = ST(), glass = seeMat('glass', C('tankGlass'), S.glassOpacity || 0.22), liquid = seeMat('liquid', C('tankLiquid'), S.liquidOpacity || 0.55), shard = seeMat('shard', C('tankGlass'), S.shardOpacity || 0.5);
      function add(geo, mat, pos, rot) { var m = new THREE.Mesh(geo, mat); m.position.fromArray(pos); if (rot) m.rotation.set(rot[0], rot[1], rot[2]); model.add(m); return m; }
      if (!broken) {
        var lh = hg * (S.liquidLevel || 0.86);
        add(cylY(rg - 0.02, lh, 12), liquid, [0, y0 + lh / 2, 0]);                                                  // murky dead liquid
        add(cylY(rg, hg, 12), glass, [0, y0 + hg / 2, 0]);                                                         // glass tube
      } else {
        add(cylY(rg, 0.22, 12), glass, [0, y0 + 0.11, 0]);                                                         // the broken tube's foot
        shards.forEach(function (q) { add(bx(q[0], q[1], q[2]), shard, [q[3], q[4], q[5]], q[6]); });          // shards: thicker glass seen edge-on, so less see-through
      }
    } };
  }, { name: 'Specimen tank', note: 'Ring Station S2 (Bio Storage, R711 C): a glass tube between a gunmetal base and a domed cap, three steel struts, a feed line into the ceiling, a dead read-out on the base. Intact (most): murky dead olive liquid with a dark hunched Astropod shape inside (segments and folded legs; a placeholder, not the real model). Broken (about 3 in 8, or BluuPrints "Broken"): the tube smashed down to its foot, jagged teeth, one shard hanging from the cap, pieces on the base and the floor, dried residue, nothing inside (it got out).' });
  // ---------- S3 (2026-11-18): Research Room and Kitchen ----------
  // Operating table, ceiling surgical lamp (R715: one over each, replacing the three Long tables), surgical robot arm, scanner
  // bed (Research Room, "huge surgery room"), cooker (Kitchen). All dead and abandoned; pads dark vinyl (surgPad).
  function link(b, kind, colour, a, c, tw, td, opts) { // a box from point a to point c in the y-z plane (at x = a[0]), tw wide (x), td thick
    var dy = c[1] - a[1], dz = c[2] - a[2], L = Math.sqrt(dy * dy + dz * dz);
    b.add('root', kind, colour, bx(tw, L, td), [a[0], (a[1] + c[1]) / 2, (a[2] + c[2]) / 2], [Math.atan2(dz, dy), 0, 0], opts);
  }
  function tubeX(rOut, rIn, len, n) { // an open ring along x (the scanner's gantry) with flat end faces
    var V = THREE.Vector2, g = new THREE.LatheGeometry([new V(rIn, -len / 2), new V(rOut, -len / 2), new V(rOut, len / 2), new V(rIn, len / 2), new V(rIn, -len / 2)], n);
    g.rotateZ(PI / 2); g = g.toNonIndexed(); return g;
  }

  // ---------- Operating table (Research Room, R715) ----------
  // Long axis along its depth (D), head end at +z: a foot plate, a two-stage column, a tilt head, three padded sections and a
  // head rest on a steel frame with side rails, two restraint straps, a hand control hanging from the rail.
  PropLook.define('operatingTable', function (b, W, H, D) {
    var pad = 0.07, top = H - pad, tw = Math.min(0.56, W - 0.1), L = Math.min(2.0, D - 0.55), zc = -0.12, fw = Math.min(0.62, W - 0.1), fd = Math.min(1.1, D * 0.42);
    b.add('root', 'steel', C('sciTrim'), bx(fw, 0.1, fd, 0.03), [0, 0.05, zc]);                                         // foot plate
    [-1, 1].forEach(function (s) { b.add('root', 'paint', C('accent'), bx(0.006, 0.014, fd * 0.7), [s * (fw / 2 + 0.003), 0.06, zc], null, { noWear: true }); }); // dead cyan lines
    b.add('root', 'paint', C('sciShell'), bx(0.32, 0.45, 0.48, 0.03), [0, 0.1 + 0.225, zc]);                          // column, lower casing
    var uy0 = 0.55, uy1 = top - 0.1;
    b.add('root', 'steel', C('sciTrim'), bx(0.24, uy1 - uy0, 0.38), [0, (uy0 + uy1) / 2, zc]);                        // column, upper stage
    b.add('root', 'steel', C('sciTrim'), bx(0.4, 0.07, 0.8), [0, uy1 + 0.035, zc]);                            // tilt head
    b.add('root', 'steel', C('frame'), bx(tw, 0.03, L), [0, top - 0.015, zc]);                                         // frame under the pads
    [-1, 1].forEach(function (s) { b.add('root', 'steel', C('steel'), bx(0.02, 0.035, L * 0.9), [s * (tw / 2 + 0.02), top - 0.02, zc]); }); // side rails
    var segs = [0.38, 0.24, 0.38], z = zc - L / 2;                                                                    // legs, seat, back (head end +z)
    segs.forEach(function (f) { var len = L * f - 0.015; b.add('root', 'polymer', C('surgPad'), bx(tw, pad, len, 0.02), [0, top + pad / 2, z + len / 2]); z += L * f; });
    var hz = zc + L / 2 + 0.17;
    b.add('root', 'steel', C('frame'), bx(0.08, 0.03, 0.22), [0, top - 0.015, hz - 0.04]);                             // head rest arm
    b.add('root', 'polymer', C('surgPad'), bx(tw * 0.55, 0.06, 0.26), [0, top + 0.03, hz]);                       // head rest
    [zc - L * 0.3, zc - L * 0.05].forEach(function (sz) {                                                               // straps across the legs and seat
      b.add('root', 'polymer', C('black'), bx(tw + 0.05, 0.008, 0.06), [0, top + pad + 0.004, sz], null, { noWear: true });
      [-1, 1].forEach(function (s) { b.add('root', 'polymer', C('black'), bx(0.008, 0.2, 0.06), [s * (tw / 2 + 0.028), top + pad - 0.1, sz], null, { noWear: true }); });
      b.add('root', 'steel', C('steel'), bx(0.012, 0.04, 0.07), [tw / 2 + 0.034, top - 0.04, sz]);                    // buckle
    });
    var hx = -(tw / 2 + 0.045), hzz = zc + L * 0.18;                                                                    // hand control on the rail
    b.add('root', 'polymer', C('black'), bx(0.008, 0.2, 0.008), [hx, top - 0.12, hzz], null, { noWear: true });
    b.add('root', 'paint', C('sciShell'), bx(0.035, 0.15, 0.06), [hx, top - 0.29, hzz]);
    b.add('root', 'polymer', C('glass'), bx(0.004, 0.05, 0.04), [hx - 0.018, top - 0.26, hzz], null, { noWear: true });
  }, { name: 'Operating table', note: 'Ring Station S3 (Research Room, R715, replaces the Long tables): a gunmetal foot plate with dead cyan lines, a pale two-stage column and tilt head, three dark vinyl pads and a head rest on a steel frame with side rails, two restraint straps across the legs and seat, a hand control hanging from the rail.' });

  // ---------- Surgical lamp (Research Room ceiling, R715; a fixture: no collision) ----------
  // y (map) = height of the lamp's lowest point above the floor (default CONFIG.propModels.defaultY.surgicalLamp); a drop tube
  // runs up to the ceiling. Two dish heads of different sizes on arms from a hub, dead lens clusters underneath (not lit).
  function lensTex(n) {
    return K.canvasTex('ring-lamp-lens-' + n, 64, 64, function (x) {
      x.fillStyle = '#25292a'; x.beginPath(); x.arc(32, 32, 31, 0, 7); x.fill();
      x.strokeStyle = '#4a5052'; x.lineWidth = 2; x.beginPath(); x.arc(32, 32, 29, 0, 7); x.stroke();
      for (var i = 0; i < n; i++) { var a = i / n * PI * 2, cx = 32 + Math.cos(a) * 18, cy = 32 + Math.sin(a) * 18;
        x.fillStyle = '#8d9696'; x.beginPath(); x.arc(cx, cy, 7, 0, 7); x.fill(); x.fillStyle = '#343c3e'; x.beginPath(); x.arc(cx, cy, 4, 0, 7); x.fill(); }
      x.fillStyle = '#121516'; x.beginPath(); x.arc(32, 32, 5, 0, 7); x.fill();
    });
  }
  function glowTex() { // the lit parts of lensTex, white on black (additive)
    return K.canvasTex('ring-lamp-glow', 64, 64, function (x) {
      x.fillStyle = '#000'; x.fillRect(0, 0, 64, 64);
      for (var i = 0; i < 6; i++) { var a = i / 6 * PI * 2, cx = 32 + Math.cos(a) * 18, cy = 32 + Math.sin(a) * 18, g = x.createRadialGradient(cx, cy, 0, cx, cy, 8);
        g.addColorStop(0, '#ffffff'); g.addColorStop(0.6, '#a8a8a8'); g.addColorStop(1, '#000000'); x.fillStyle = g; x.beginPath(); x.arc(cx, cy, 8, 0, 7); x.fill(); }
    });
  }
  PropLook.define('surgicalLamp', function (b, W, H, D, def, ceil) {
    var y = def.y != null ? def.y : ((K.PM().defaultY || {}).surgicalLamp || 1.85), top = Math.max(H + 0.5, (ceil || 3) - y); // model space: lowest point 0, ceiling at top
    var S = Math.min(W, D) / 2, heads = [{ r: Math.min(0.32, S * 0.54), x: -S * 0.43, y: 0, n: 6 }, { r: Math.min(0.24, S * 0.4), x: S * 0.53, y: 0.15, n: 6 }];
    var hubX = 0, hubTop = 0;
    heads.forEach(function (h) {
      var hb = h.y + 0.09, plate = 0.035, hh = h.r * 0.6, ay = hb + plate + hh + 0.16;                                // handle 0.09 below the lens plate
      b.add('root', 'paint', C('sciShell'), cylY(0.025, 0.09, 6), [h.x, h.y + 0.045, 0]);                              // sterile handle
      b.add('root', 'steel', C('sciTrim'), cylY(h.r + 0.012, plate, 10), [h.x, hb + plate / 2, 0]);                     // rim and lens plate
      b.add('root', 'paint', C('sciShell'), coneY(h.r, h.r * 0.36, hh, 10), [h.x, hb + plate + hh / 2, 0]);             // dish
      b.add('root', 'steel', C('steel'), cylY(0.022, ay - (hb + plate + hh) + 0.02, 6), [h.x, (ay + hb + plate + hh) / 2, 0]); // yoke rod
      b.add('root', 'paint', C('sciShell'), bx(Math.abs(h.x - hubX) + 0.05, 0.055, 0.07), [(h.x + hubX) / 2, ay, 0]); // arm to the hub
      h.ay = ay; h.hb = hb; hubTop = Math.max(hubTop, ay + 0.1);
    });
    var hubBot = Math.min(heads[0].ay, heads[1].ay) - 0.08;
    b.add('root', 'steel', C('sciTrim'), cylY(0.07, hubTop - hubBot, 6), [hubX, (hubTop + hubBot) / 2, 0]);             // hub
    b.add('root', 'paint', C('accent'), cylY(0.073, 0.012, 6), [hubX, hubTop - 0.04, 0], null, { noWear: true });       // dead cyan line
    if (top - hubTop > 0.02) b.add('root', 'steel', C('steel'), cylY(0.04, top - hubTop, 6), [hubX, (top + hubTop) / 2, 0]); // drop tube
    b.add('root', 'steel', C('sciTrim'), coneY(0.17, 0.12, 0.05, 8), [hubX, top - 0.025, 0]);                           // ceiling canopy
    return { after: function (model) {
      heads.forEach(function (h) { var m = K.face(model, lensTex(h.n), null, h.r * 2, h.r * 2, [h.x, h.hb - 0.002, 0], [PI / 2, 0, 0], true); m.material.alphaTest = 0.5; });
      // R733 B: a faint glow from the lenses while this floor's Fusebox is on: an additive layer just under the dead lenses,
      // one material per lamp (PropLook.setPower turns it on and off); CONFIG.propModels.surgicalLamp glow colour and level
      var G = K.PM().surgicalLamp || {}, id = 'surgicalLamp:' + (def.id || (def.x + ',' + def.z));
      var gm = PropLook.glowMat(id, def.x || 0, function () {
        return new THREE.MeshBasicMaterial({ map: glowTex(), color: new THREE.Color(G.glow == null ? 0xd8d2c0 : G.glow).multiplyScalar(G.glowLevel == null ? 0.25 : G.glowLevel),
          transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: true });
      });
      heads.forEach(function (h, k) {
        var pl = new THREE.Mesh(new THREE.PlaneGeometry(h.r * 2, h.r * 2), gm); pl.position.set(h.x, h.hb - 0.004, 0); pl.rotation.x = PI / 2;
        pl.name = 'glow'; model.add(pl);
      });
    } };
  }, { name: 'Surgical lamp (ceiling)', note: 'Ring Station S3 (Research Room ceiling, R715, one over each operating table): a ceiling canopy and a drop tube to a hub with a dead cyan line; two pale dish heads of different sizes on arms, each with a gunmetal rim, a sterile handle and a dead lens cluster underneath (not lit). A fixture: no collision; y = its lowest point above the floor.' });

  // ---------- Surgical robot arm (Research Room) ----------
  // A round base plate, a pale column with a turret, a three-joint arm (shoulder, elbow, wrist) folded over the front, a tool
  // head with three instruments and a dead camera eye, cables along the arm, a control box with a dead screen.
  PropLook.define('surgicalArm', function (b, W, H, D) {
    var R = Math.min(W, D) / 2, colTop = Math.min(1.25, H * 0.57), colR = Math.min(0.2, R * 0.35);
    b.add('root', 'steel', C('sciTrim'), cylY(R * 0.8, 0.1, 8), [0, 0.05, 0]);                                          // base plate
    b.add('root', 'paint', C('accent'), cylY(R * 0.8 + 0.005, 0.012, 8), [0, 0.07, 0], null, { noWear: true });        // dead cyan line round it
    b.add('root', 'paint', C('sciShell'), cylY(colR, colTop - 0.1, 10), [0, 0.1 + (colTop - 0.1) / 2, 0]);               // column
    b.add('root', 'paint', C('hazard'), cylY(colR + 0.004, 0.03, 8), [0, colTop - 0.12, 0], null, { noWear: true });   // hazard band
    b.add('root', 'steel', C('sciTrim'), cylY(colR + 0.03, 0.12, 8), [0, colTop, 0]);                                  // turret
    var sh = [0.12, colTop + 0.15, -0.08], el = [0.06, H - 0.13, 0.1], wr = [0, colTop + 0.06, R * 0.7];
    b.add('root', 'steel', C('sciTrim'), cylX(0.13, 0.36, 8), [0, sh[1], sh[2]]);                                       // shoulder joint
    link(b, 'paint', C('sciShell'), sh, [0.12, el[1], el[2]], 0.15, 0.16);                                              // upper arm
    b.add('root', 'steel', C('sciTrim'), cylX(0.1, 0.3, 6), el);                                                         // elbow joint
    link(b, 'paint', C('sciShell'), [0, el[1], el[2]], wr, 0.12, 0.13);                                                 // forearm, folded down
    b.add('root', 'steel', C('sciTrim'), cylX(0.075, 0.2, 6), wr);                                                       // wrist joint
    b.add('root', 'steel', C('sciTrim'), bx(0.14, 0.2, 0.14), [0, wr[1] - 0.15, wr[2]]);                           // tool head
    [[-0.04, 0.03, -0.12], [0.04, 0.03, 0.12], [0, -0.04, 0]].forEach(function (q) {                                    // three instruments
      b.add('root', 'steel', C('steelBright'), bx(0.012, 0.22, 0.012), [q[0], wr[1] - 0.36, wr[2] + q[1]], [0, 0, q[2]]);
    });
    b.add('root', 'polymer', C('glass'), bx(0.05, 0.05, 0.01), [0, wr[1] - 0.12, wr[2] + 0.072], null, { noWear: true }); // dead camera eye
    link(b, 'polymer', C('black'), [-0.11, colTop + 0.05, -0.16], [-0.11, el[1] - 0.05, el[2] - 0.1], 0.03, 0.03, { noWear: true }); // cables
    link(b, 'polymer', C('black'), [-0.09, el[1] - 0.05, el[2] + 0.04], [-0.09, wr[1] + 0.04, wr[2] - 0.06], 0.025, 0.025, { noWear: true });
    b.add('root', 'steel', C('sciTrim'), bx(0.22, 0.28, 0.05), [0, 0.75, colR + 0.02]);                            // control box
    b.add('root', 'polymer', C('glass'), bx(0.16, 0.11, 0.004), [0, 0.8, colR + 0.047], null, { noWear: true });
    b.add('root', 'paint', C('accent'), bx(0.14, 0.008, 0.004), [0, 0.68, colR + 0.047], null, { noWear: true });
  }, { name: 'Surgical robot arm', note: 'Ring Station S3 (Research Room): a gunmetal base plate with a dead cyan line, a pale column with a hazard band and a turret, a three-joint arm (shoulder, elbow, wrist) folded down over the front, a tool head with three steel instruments and a dead camera eye, black cables along the arm, a control box with a dead screen on the column.' });

  // ---------- Scanner bed (Research Room) ----------
  // Long axis along its width: a ring gantry at the -x end, a padded bed on a pedestal slid half into its bore, a tilted
  // control panel with a dead screen on the front (+z) of the gantry.
  PropLook.define('scannerBed', function (b, W, H, D) {
    var rO = Math.min(D, H) / 2 - 0.02, rI = rO * 0.62, gl = Math.min(0.75, W * 0.32), gx = -W / 2 + gl / 2, cy = Math.max(rO + 0.02, H / 2);
    b.add('root', 'paint', C('sciShell'), tubeX(rO, rI, gl, 14), [gx, cy, 0]);                                           // gantry ring
    b.add('root', 'steel', C('sciTrim'), bx(gl * 0.9, 0.12, D * 0.7), [gx, 0.06, 0]);                              // gantry foot
    b.add('root', 'steel', C('sciTrim'), tubeX(rO + 0.01, rO - 0.03, 0.05, 12), [gx + gl / 2 - 0.03, cy, 0]);            // gunmetal trim ring on the bed side
    var py = cy + rO * 0.42, pz = Math.sqrt(Math.max(0, rO * rO - (py - cy) * (py - cy))) + 0.01;                        // control panel on the front
    b.add('root', 'steel', C('sciTrim'), bx(0.3, 0.2, 0.03), [gx, py, pz], [-0.45, 0, 0]);
    b.add('root', 'polymer', C('glass'), bx(0.22, 0.12, 0.004), [gx, py + 0.01, pz + 0.017], [-0.45, 0, 0], { noWear: true });
    b.add('root', 'paint', C('accent'), bx(0.2, 0.008, 0.004), [gx, py - 0.07, pz + 0.05], [-0.45, 0, 0], { noWear: true });
    var bx0 = gx, bx1 = W / 2 - 0.05, bedY = cy + 0.06, pw = Math.min(0.5, rI * 1.3);                                    // the bed, slid into the bore
    var px = bx1 - 0.55;
    b.add('root', 'steel', C('sciTrim'), bx(1.1, 0.06, 0.6), [px, 0.03, 0]);                                             // pedestal foot
    b.add('root', 'paint', C('sciShell'), bx(0.9, bedY - 0.1 - 0.06, 0.48, 0.03), [px, 0.06 + (bedY - 0.1 - 0.06) / 2, 0]); // pedestal
    b.add('root', 'steel', C('sciTrim'), bx(bx1 - bx0, 0.05, pw), [(bx0 + bx1) / 2, bedY - 0.075, 0]);               // carriage
    b.add('root', 'polymer', C('surgPad'), bx(bx1 - bx0 - 0.04, 0.07, pw - 0.02, 0.02), [(bx0 + bx1) / 2 + 0.02, bedY - 0.015, 0]); // pad
    b.add('root', 'paint', C('accent'), bx(0.006, 0.012, 0.4), [W / 2 - 0.05 - 0.003 + 0.0, bedY - 0.075, 0], null, { noWear: true }); // dead cyan line on the bed's end
  }, { name: 'Scanner bed', note: 'Ring Station S3 (Research Room): a pale ring gantry with a gunmetal trim ring and a tilted control panel (dead screen, cyan line), a dark vinyl bed on a pale pedestal slid half into its bore.' });

  // ---------- Cooker (Kitchen) ----------
  // A galley range: brushed steel body on a dark kick plate, a black four-ring hob with a griddle (texture), a back riser with
  // vent slots, a control strip with six dials and a dead cyan line, two oven doors with dark windows and bar handles.
  function hobTex() {
    return K.canvasTex('ring-hob', 128, 64, function (x, w, h) {
      x.fillStyle = '#1a1c1d'; x.fillRect(0, 0, w, h);
      [[20, 17], [20, 47], [54, 17], [54, 47]].forEach(function (p) {
        x.strokeStyle = '#555a5c'; x.lineWidth = 3; x.beginPath(); x.arc(p[0], p[1], 11, 0, 7); x.stroke();
        x.lineWidth = 1.5; x.beginPath(); x.arc(p[0], p[1], 5, 0, 7); x.stroke();
      });
      x.fillStyle = '#2e3132'; x.fillRect(78, 6, 44, 52); x.strokeStyle = '#3f4345'; x.lineWidth = 1;
      for (var i = 0; i < 6; i++) { x.beginPath(); x.moveTo(82, 12 + i * 8); x.lineTo(118, 12 + i * 8); x.stroke(); }    // griddle
      K.wear(x, w, h, 41);
    });
  }
  PropLook.define('cooker', function (b, W, H, D) {
    var kick = 0.08, bodyTop = Math.min(0.86, H - 0.1), riserD = 0.1, zf = D / 2 - 0.06, z0 = -D / 2; // zf: the body's front (the bar handles end 5 mm inside the footprint)
    b.add('root', 'steel', C('dark'), bx(W - 0.04, kick, D - 0.08), [0, kick / 2, -0.04]);                                // kick plate
    b.add('root', 'steel', C('rangeBody'), bx(W, bodyTop - kick, D - 0.06, 0.01), [0, kick + (bodyTop - kick) / 2, -0.03]); // body
    b.add('root', 'steel', C('hob'), bx(W, 0.03, D - riserD - 0.02), [0, bodyTop + 0.015, (riserD) / 2 - 0.01]);         // hob plate
    b.add('root', 'steel', C('rangeBody'), bx(W, H - bodyTop, riserD, 0.008), [0, bodyTop + (H - bodyTop) / 2, z0 + riserD / 2]); // back riser
    for (var i = 0; i < 5; i++) b.add('root', 'polymer', C('black'), bx(0.18, 0.012, 0.004), [-W * 0.32 + i * W * 0.16, H - 0.05, z0 + riserD + 0.002], null, { noWear: true }); // vent slots
    var sy = bodyTop - 0.08;
    b.add('root', 'steel', C('sciTrim'), bx(W - 0.06, 0.1, 0.02), [0, sy, zf + 0.01]);                                    // control strip
    for (var k = 0; k < 6; k++) b.add('root', 'polymer', C('black'), bx(0.04, 0.04, 0.025), [-W * 0.4 + k * W * 0.11, sy, zf + 0.032]); // dials
    b.add('root', 'paint', C('accent'), bx(0.24, 0.01, 0.004), [W * 0.33, sy, zf + 0.022], null, { noWear: true });     // dead cyan line
    var dw = (W - 0.06) / 2 - 0.01, dh = sy - 0.05 - kick - 0.03, dy = kick + 0.03 + dh / 2;
    [-1, 1].forEach(function (s) {
      var x = s * (dw / 2 + 0.01);
      b.add('root', 'steel', C('rangeBody'), bx(dw, dh, 0.02, 0.006), [x, dy, zf + 0.01]);                                // oven door
      b.add('root', 'polymer', C('glass'), bx(dw * 0.62, dh * 0.38, 0.004), [x, dy - dh * 0.04, zf + 0.021], null, { noWear: true }); // dark window
      b.add('root', 'steel', C('steelBright'), bx(dw * 0.7, 0.025, 0.03), [x, dy + dh * 0.38, zf + 0.04]);              // bar handle
    });
    return { after: function (model) { K.face(model, hobTex(), null, W - 0.02, D - riserD - 0.04, [0, bodyTop + 0.031, riserD / 2 - 0.01], [-PI / 2, 0, 0], true); } };
  }, { name: 'Cooker', note: 'Ring Station S3 (Kitchen): a galley range in brushed steel on a dark kick plate, a black four-ring hob with a griddle, a back riser with vent slots, a control strip with six dials and a dead cyan line, two oven doors with dark windows and bar handles.' });

  // ---------- S4 (2026-11-18): Comms, Bridge and EVA ----------
  // Radio transmitter (Deep Space Radio Room), relay mast (Communication Control Centre annex), holo map table (Bridge; R712 B:
  // a faint hologram while the floor's Fusebox is on, PropLook.glowMat), EVA suit rack (EVA Access; R714 A: suits on most hangers,
  // helmets on the shelf). All dead and abandoned except the hologram.
  var e3 = null, q3 = null, up3 = null;
  function link3(b, kind, colour, p, q, t, opts) { // a square bar t thick from point p to point q (any direction)
    if (!e3) { e3 = new THREE.Euler(); q3 = new THREE.Quaternion(); up3 = new THREE.Vector3(0, 1, 0); }
    var d = new THREE.Vector3(q[0] - p[0], q[1] - p[1], q[2] - p[2]), L = d.length();
    q3.setFromUnitVectors(up3, d.normalize()); e3.setFromQuaternion(q3, 'XYZ');
    b.add('root', kind, colour, bx(t, L, t), [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2, (p[2] + q[2]) / 2], [e3.x, e3.y, e3.z], opts);
  }
  function hazardTex() { // yellow and black stripes round a dark plate with a lightning flash (no text)
    return K.canvasTex('ring-hv-plate', 48, 48, function (x, w, h) {
      x.fillStyle = '#c9a22a'; x.fillRect(0, 0, w, h); x.fillStyle = '#1b1b1b';
      for (var i = -h; i < w; i += 10) { x.beginPath(); x.moveTo(i, 0); x.lineTo(i + 5, 0); x.lineTo(i + 5 + h, h); x.lineTo(i + h, h); x.fill(); }
      x.fillStyle = '#d9d6cb'; x.fillRect(7, 7, w - 14, h - 14); x.fillStyle = '#1b1b1b';
      x.beginPath(); x.moveTo(27, 10); x.lineTo(16, 26); x.lineTo(23, 26); x.lineTo(19, 38); x.lineTo(32, 21); x.lineTo(25, 21); x.lineTo(29, 10); x.fill();
      K.wear(x, w, h, 77);
    });
  }
  function grilleTex() {
    return K.canvasTex('ring-tx-grille', 32, 64, function (x, w, h) {
      x.fillStyle = '#2c3134'; x.fillRect(0, 0, w, h); x.fillStyle = '#121516';
      for (var y = 4; y < h - 3; y += 5) x.fillRect(3, y, w - 6, 2);
      K.wear(x, w, h, 19);
    });
  }

  // ---------- Radio transmitter (Deep Space Radio Room; R751 rework 2026-11-18: more sci-fi, lots of blinking lights) ----------
  // Front = +z. A rack tower at the back: pale pilasters and a chamfered pale cap on a gunmetal core, three dark glass bays with
  // rack rails and rows of blinking LEDs, glowing cyan strips up the pilasters, LED panels on both sides; a power supply with an
  // LED row, fins and a high-voltage plate; a sloped pale console at the front with two live scope screens and blinking button
  // rows; on the cap an emitter column (pale core, gunmetal collars, two glowing bands, a stepped cone, a feed horn) braced from
  // the cap, a waveguide and a cable tray up into the ceiling. Every light shows only while the floor's Fusebox is on
  // (PropLook.glowMat); the LEDs and scopes are animated textures (PropLook.anim, redrawn by PropLook.tick), one material each,
  // so a room's LEDs stay one draw call. Numbers CONFIG.propModels.radioTransmitter.
  function TX() { return K.PM().radioTransmitter || {}; }
  var LED_C = 32, LED_R = 32, LED_PX = 4, ledSeq = null;
  function ledTex() { // 32 x 32 LEDs; each steady, dark, blinking at its own rate, or flickering like data traffic
    return PropLook.anim('ring-tx-leds', LED_C * LED_PX, LED_R * LED_PX, function (x, w, h, t) {
      var T = TX();
      if (!ledSeq) {
        var r = K.seeded(4242), pal = T.ledColours || ['#7fe8f0'], mix = T.ledMix || [0.12, 0.3, 0.45];
        ledSeq = [];
        for (var i = 0; i < LED_C * LED_R; i++) { var q = r();
          ledSeq.push({ c: pal[Math.floor(r() * pal.length)], p: 0.3 + r() * 2.7, ph: r(), duty: 0.15 + r() * 0.6, seed: Math.floor(r() * 9973),
            mode: q < mix[0] ? 'off' : q < mix[1] ? 'on' : q < mix[2] ? 'data' : 'blink' }); }
      }
      x.fillStyle = '#000'; x.fillRect(0, 0, w, h);
      var f = Math.floor(t * (T.dataRate || 12));
      for (var k = 0; k < ledSeq.length; k++) {
        var L = ledSeq[k], on = L.mode === 'on' || (L.mode === 'blink' && ((t / L.p + L.ph) % 1) < L.duty) || (L.mode === 'data' && ((f * 31 + L.seed) * 2654435761 >>> 0) % 100 < 55);
        if (!on) continue;
        x.fillStyle = L.c; x.fillRect((k % LED_C) * LED_PX + 1, Math.floor(k / LED_C) * LED_PX + 1, 2, 2);
      }
    });
  }
  function scopeTex(n) { // a live oscilloscope trace on a faint grid, and a level bar
    return PropLook.anim('ring-tx-scope-' + n, 64, 40, function (x, w, h, t) {
      x.fillStyle = '#031416'; x.fillRect(0, 0, w, h); x.fillStyle = '#0a3338';
      for (var i = 8; i < w; i += 8) x.fillRect(i, 0, 1, h);
      for (var j = 4; j < h; j += 8) x.fillRect(0, j, w, 1);
      var ph = t * (1.1 + n * 0.8); x.fillStyle = '#c8f8ff';
      for (var i2 = 0; i2 < w; i2++) {
        var y = h / 2 + Math.sin(i2 * (0.2 + n * 0.12) + ph * 3) * h * 0.25 * Math.sin(ph * 0.6 + i2 * 0.04) + Math.sin(i2 * 1.9 + ph * 11) * 1.5;
        x.fillRect(i2, Math.max(0, Math.min(h - 1, Math.round(y))), 1, 1);
      }
      x.fillRect(2, h - 4, 4 + Math.floor((Math.sin(ph * 1.7) * 0.5 + 0.5) * 26), 2);
    });
  }
  PropLook.define('radioTransmitter', function (b, W, H, D, def, ceil) {
    var z0 = -D / 2, pl = 0.12, tD = D * 0.55, tF = z0 + tD, tH = Math.min(2.8, H * 0.62), capH = 0.3, top0 = tH + capH, front = tF - 0.04;
    var lit = [], faces = [], nLed = 0; // lit: [kind, w, h, pos, rot, region | scope n]; kinds 'led', 'strip', 'band', 'scope'
    function led(w, cols, rows, pos, rot) { var c0 = (nLed * 5) % (LED_C - cols + 1), r0 = (nLed * 3 * rows) % (LED_R - rows + 1); nLed++; lit.push(['led', w, w / cols * rows, pos, rot, [c0, r0, cols, rows]]); }
    b.add('root', 'steel', C('dark'), bx(W, pl, D - 0.04), [0, pl / 2, 0]);                                               // plinth
    b.add('root', 'paint', C('hazard'), bx(W * 0.45, 0.04, 0.005), [-W * 0.25, pl / 2, D / 2 - 0.017], null, { noWear: true }); // hazard edge
    b.add('root', 'paint', C('accent'), bx(W * 0.4, 0.02, 0.005), [W * 0.27, pl * 0.55, D / 2 - 0.017], null, { noWear: true });
    lit.push(['strip', W * 0.4, 0.024, [W * 0.27, pl * 0.55, D / 2 - 0.0135], null]);                                    // cyan strip on the plinth
    // rack tower
    b.add('root', 'steel', C('sciTrim'), bx(W - 0.08, tH - pl, tD - 0.04), [0, pl + (tH - pl) / 2, z0 + tD / 2 - 0.02]);   // gunmetal core
    b.add('root', 'paint', C('sciShell'), WeaponKit.profile([[tD + 0.06, 0], [tD + 0.06, capH * 0.4], [tD - 0.22, capH], [0, capH], [0, 0]], W), [0, tH, z0], null, { noWear: true }); // chamfered cap
    var pitch = (W - 0.12) / 3, bw = pitch - 0.14, by0 = pl + 0.1, by1 = tH - 0.08, bh = by1 - by0, rows = 4;
    for (var i = 0; i <= 3; i++) {
      var px = -W / 2 + 0.06 + i * pitch;
      b.add('root', 'paint', C('sciShell'), bx(0.12, tH - pl, 0.08), [px, pl + (tH - pl) / 2, front + 0.04]);        // pilaster
      lit.push(['strip', 0.016, tH - pl - 0.5, [px, (pl + tH) / 2, front + 0.0815], null]);                             // cyan strip up it
    }
    for (var bi = 0; bi < 3; bi++) {
      var x = -W / 2 + 0.06 + (bi + 0.5) * pitch;
      b.add('root', 'polymer', C('glass'), bx(bw + 0.02, bh, 0.02), [x, by0 + bh / 2, front + 0.01], null, { noWear: true }); // dark glass bay
      for (var j = 1; j < rows; j++) b.add('root', 'steel', C('steel'), bx(bw, 0.035, 0.035), [x, by0 + j * bh / rows, front + 0.0375]); // rack rails
      for (var j2 = 0; j2 < rows; j2++) {
        var yc = by0 + (j2 + 0.5) * bh / rows;
        if (bi === 1 && j2 === 0) { faces.push(['grille', x, yc, bw * 0.7, bh / rows * 0.7]); continue; }               // a vent in the middle bay
        if ((bi + j2) % 3 === 2) led(bw * 0.86, 16, 6, [x, yc, front + 0.021]);                                          // a block of LEDs
        else [0.08, -0.03, -0.12].forEach(function (o) { led(bw * 0.86, 24, 2, [x, yc + o, front + 0.021]); });          // rows of LEDs
      }
    }
    [-1, 1].forEach(function (s) { [1.25, 1.95].forEach(function (y) { led(0.8, 16, 8, [s * (W / 2 - 0.04 + 0.003), y, z0 + tD * 0.45], [0, s * PI / 2, 0]); }); }); // LED panels on the sides
    // power supply
    var sz0 = tF + 0.07, sD = Math.min(0.6, D * 0.15), sH = 1.0, sf = sz0 + sD;
    b.add('root', 'paint', C('genCase'), bx(W * 0.86, sH - pl, sD), [0, pl + (sH - pl) / 2, sz0 + sD / 2]);
    b.add('root', 'steel', C('sciTrim'), bx(W * 0.86, 0.05, sD), [0, sH + 0.025, sz0 + sD / 2]);                          // lid
    for (var fi = 0; fi < 3; fi++) b.add('root', 'steel', C('steel'), bx(0.03, (sH - pl) * 0.6, 0.04), [W * 0.14 + fi * W * 0.08, pl + (sH - pl) * 0.45, sf + 0.02]); // fins
    led(W * 0.5, 24, 2, [-W * 0.13, sH - 0.1, sf + 0.002]);
    led(W * 0.5, 24, 2, [-W * 0.13, sH - 0.2, sf + 0.002]);
    faces.push(['hazard', -W * 0.3, 0.45, 0.26, 0.26, sf + 0.002]);
    // operator console, sloped
    var cz0 = sf + 0.06, cz1 = D / 2 - 0.03, cD = cz1 - cz0, cw = W * 0.85, run = cD * 0.85, rise = 0.3, a = Math.atan2(rise, run), L = Math.sqrt(run * run + rise * rise);
    b.add('root', 'paint', C('sciShell'), WeaponKit.profile([[cD, 0], [cD, 0.72], [cD * 0.15, 1.02], [0, 1.02], [0, 0]], cw), [0, 0, cz0], null, { noWear: true });
    function onSlope(s, lift) { return [cz0 + cD - s * run + Math.sin(a) * lift, 0.72 + s * rise + Math.cos(a) * lift]; } // s 0 = front edge, 1 = top
    var gm = onSlope(0.5, 0.003);
    b.add('root', 'polymer', C('glass'), bx(cw * 0.94, 0.006, L * 0.92), [0, gm[1], gm[0]], [a, 0, 0], { noWear: true }); // dark glass deck
    var pr = [a - PI / 2, 0, 0];
    [-1, 1].forEach(function (s, n) {
      var p = onSlope(0.62, 0.008); lit.push(['scope', cw * 0.34, L * 0.4, [s * cw * 0.25, p[1], p[0]], pr, n]);         // live scope screen
      var q = onSlope(0.2, 0.008); led(cw * 0.34, 12, 3, [s * cw * 0.25, q[1], q[0]], pr);                             // blinking buttons
    });
    var mid = onSlope(0.45, 0.008); led(0.2, 6, 8, [0, mid[1], mid[0]], pr);
    b.add('root', 'paint', C('accent'), bx(cw * 0.8, 0.014, 0.004), [0, 0.62, cz1 + 0.002], null, { noWear: true });
    lit.push(['strip', cw * 0.8, 0.016, [0, 0.62, cz1 + 0.0045], null]);                                                 // cyan strip on the console front
    // emitter column on the cap
    var czC = z0 + tD * 0.45, cr = Math.min(0.42, W * 0.15, tD * 0.2), ch = Math.max(0.4, Math.min(0.9, H - top0 - 0.6)), cy0 = top0;
    b.add('root', 'paint', C('sciShell'), cylY(cr, ch, 12), [0, cy0 + ch / 2, czC]);                                       // core
    [0.05, 0.62].forEach(function (f) { b.add('root', 'steel', C('sciTrim'), cylY(cr + 0.06, 0.08, 10), [0, cy0 + ch * f, czC]); }); // collars
    [0.32, 0.86].forEach(function (f) { lit.push(['band', cr + 0.006, 0.035, [0, cy0 + ch * f, czC]]); });                 // glowing bands
    b.add('root', 'steel', C('sciTrim'), coneY(cr, cr * 0.45, 0.16, 10), [0, cy0 + ch + 0.08, czC]);                       // stepped cone
    var hy = cy0 + ch + 0.16, hh = Math.max(0.12, Math.min(0.35, H - hy - 0.02));
    b.add('root', 'steel', C('steel'), coneY(0.08, 0.24, hh, 8), [0, hy + hh / 2, czC]);                                   // feed horn
    var top = Math.max(H + 0.4, ceil || 0), wy = hy + hh * 0.5;                                                            // waveguide into the ceiling
    if (top - wy > 0.05) b.add('root', 'steel', C('sciTrim'), bx(0.16, top - wy, 0.1), [0.42, wy + (top - wy) / 2, czC - 0.1]);
    b.add('root', 'steel', C('sciTrim'), bx(0.45, 0.09, 0.1), [0.2, wy, czC - 0.1]);
    [-1, 1].forEach(function (s) { link3(b, 'steel', C('steel'), [s * (W / 2 - 0.25), top0, z0 + tD - 0.3], [s * (cr + 0.04), cy0 + ch * 0.62, czC + cr * 0.5], 0.05); }); // braces
    var tx = W / 2 - 0.3;                                                                                                  // cable tray up the back, a cable to the core
    if (top - top0 > 0.05) b.add('root', 'steel', C('steel'), bx(0.36, top - top0, 0.06), [tx, (top + top0) / 2, z0 + 0.06]);
    link3(b, 'polymer', C('black'), [tx - 0.05, top0 + 0.04, z0 + 0.12], [cr + 0.01, cy0 + ch * 0.3, czC - 0.1], 0.045, { noWear: true });
    return { after: function (model) {
      var T = TX(), id = 'radioTransmitter:' + (def.id || (def.x + ',' + def.z)), X = def.x || 0, glow = T.glow == null ? 0x5fd8e6 : T.glow;
      function mat(key, opts) { return PropLook.glowMat(id + ':' + key, X, function () { return new THREE.MeshBasicMaterial(Object.assign({ transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: true }, opts)); }); }
      var ledM = mat('leds', { map: ledTex(), color: new THREE.Color(0xffffff).multiplyScalar(T.ledLevel == null ? 1 : T.ledLevel) });
      var stripM = mat('strips', { color: new THREE.Color(glow).multiplyScalar(T.stripLevel == null ? 0.7 : T.stripLevel), side: THREE.DoubleSide });
      var scopeM = [0, 1].map(function (n) { return mat('scope' + n, { map: scopeTex(n), color: new THREE.Color(glow).multiplyScalar(T.screenLevel == null ? 0.9 : T.screenLevel) }); });
      lit.forEach(function (q) {
        var g = q[0] === 'band' ? new THREE.CylinderGeometry(q[1], q[1], q[2], 14, 1, true) : new THREE.PlaneGeometry(q[1], q[2]);
        if (q[0] === 'led') { var R = q[5], uv = g.attributes.uv; for (var i = 0; i < uv.count; i++) uv.setXY(i, (R[0] + uv.getX(i) * R[2]) / LED_C, 1 - (R[1] + (1 - uv.getY(i)) * R[3]) / LED_R); }
        var mesh = new THREE.Mesh(g, q[0] === 'led' ? ledM : q[0] === 'scope' ? scopeM[q[5]] : stripM);
        mesh.position.fromArray(q[3]); if (q[4]) mesh.rotation.set(q[4][0], q[4][1], q[4][2]); mesh.name = 'glow'; model.add(mesh);
      });
      faces.forEach(function (f) {
        if (f[0] === 'grille') K.face(model, grilleTex(), null, f[3], f[4], [f[1], f[2], front + 0.021], null, true);
        else K.face(model, hazardTex(), null, f[3], f[4], [f[1], f[2], f[5]], null, true);
      });
    } };
  }, { name: 'Radio transmitter', note: 'Ring Station S4 (Deep Space Radio Room; R751 rework: more sci-fi, lots of blinking lights): a rack tower with pale pilasters, glowing cyan strips and a chamfered pale cap on a gunmetal core, three dark glass bays full of blinking LED rows and blocks (cyan, amber, red, green; some steady, some blinking, some flickering like data), LED panels on both sides, a vent; a power supply with LED rows, fins and a high-voltage plate; a sloped pale console with two live scope screens and blinking button rows; an emitter column on the cap (pale core, gunmetal collars, two glowing cyan bands, a stepped cone, a feed horn) braced from the cap, a waveguide and a cable tray up into the ceiling. The lights show only while the floor\'s Fusebox is on.' });

  // ---------- Relay mast (Communication Control Centre annex) ----------
  // A tapered square lattice mast (four legs, cross braces, diagonals) on a base plate, three antenna arms near the top (a
  // dipole rod and a panel antenna), a pole and a plate up to the ceiling, a junction box with a hazard plate at its foot
  // (front = +z) and a cable up a leg.
  PropLook.define('relayMast', function (b, W, H, D, def, ceil) {
    var S = Math.min(W, D) / 2, yb = 0.12, a0 = Math.min(0.45, S * 0.45), a1 = a0 * 0.62, bay = (H - yb) / 6;
    function a(y) { return a0 + (a1 - a0) * (y - yb) / (H - yb); }
    function cn(y, sx, sz) { var r = a(y); return [sx * r, y, sz * r]; }
    var C4 = [[-1, -1], [1, -1], [1, 1], [-1, 1]];
    b.add('root', 'steel', C('sciTrim'), bx(a0 * 2 + 0.4, yb, a0 * 2 + 0.4), [0, yb / 2, 0]);                        // base plate
    b.add('root', 'paint', C('hazard'), bx(a0 * 2 + 0.41, 0.03, a0 * 2 + 0.41), [0, yb * 0.5, 0], null, { noWear: true }); // hazard edge
    C4.forEach(function (c) { link3(b, 'steel', C('steel'), cn(yb, c[0], c[1]), cn(H, c[0], c[1]), 0.07); });         // legs
    for (var i = 0; i <= 6; i += 2) { var y = yb + i * bay; if (i === 0) y += 0.1;                                      // cross braces, every other level
      C4.forEach(function (c, k) { var d = C4[(k + 1) % 4]; link3(b, 'steel', C('steel'), cn(y, c[0], c[1]), cn(y, d[0], d[1]), 0.04); });
    }
    for (var j = 0; j < 6; j++) { var ya = yb + j * bay, yc = ya + bay;                                                // diagonals, zig-zag up each face
      C4.forEach(function (c, k) { var d = C4[(k + 1) % 4], p = j % 2 ? c : d, q = j % 2 ? d : c; link3(b, 'steel', C('steel'), cn(ya, p[0], p[1]), cn(yc, q[0], q[1]), 0.035); });
    }
    var reach = S - 0.08;                                                                                                // antenna arms (inside the footprint)
    [[H - 0.45, 1, 0, 'rod'], [H - 1.15, 0, -1, 'panel'], [H - 1.85, -1, 0, 'rod']].forEach(function (q) {
      var y = q[0], r = a(y), ex = q[1] * reach, ez = q[2] * reach;
      link3(b, 'steel', C('sciTrim'), [q[1] * r, y, q[2] * r], [ex, y, ez], 0.06);
      if (q[3] === 'rod') b.add('root', 'steel', C('steelBright'), bx(0.03, 0.9, 0.03), [ex, y + 0.15, ez]);               // dipole rod
      else b.add('root', 'paint', C('sciShell'), bx(0.32, 0.7, 0.08), [ex * 0.9, y, ez * 0.9 + 0.0]);                  // panel antenna
    });
    var top = Math.max(H + 0.2, ceil || 0);                                                                              // pole and plate to the ceiling
    b.add('root', 'steel', C('sciTrim'), bx(a1 * 2 + 0.1, 0.06, a1 * 2 + 0.1), [0, H, 0]);
    if (top - H > 0.05) { b.add('root', 'steel', C('steel'), bx(0.12, top - H, 0.12), [0, H + (top - H) / 2, 0]); b.add('root', 'steel', C('sciTrim'), bx(0.5, 0.04, 0.5), [0, top - 0.02, 0]); }
    var jz = a0 + 0.13;                                                                                                   // junction box at the foot
    b.add('root', 'steel', C('sciTrim'), bx(0.42, 0.55, 0.2), [0, yb + 0.55, jz]);
    b.add('root', 'paint', C('accent'), bx(0.3, 0.012, 0.004), [0, yb + 0.35, jz + 0.102], null, { noWear: true });     // dead cyan line
    link3(b, 'polymer', C('black'), [0.12, yb + 0.82, jz - 0.02], cn(H - 1.9, 1, 1), 0.035, { noWear: true });          // cable up the front leg
    return { after: function (model) { K.face(model, hazardTex(), null, 0.22, 0.22, [0, yb + 0.6, jz + 0.101], null, true); } };
  }, { name: 'Relay mast', note: 'Ring Station S4 (Communication Control Centre annex): a tapered steel lattice mast (four legs, cross braces, zig-zag diagonals) on a gunmetal base plate with a hazard edge, three antenna arms near the top (two dipole rods and a pale panel antenna), a pole and a plate up to the ceiling, a junction box with a high-voltage plate and a dead cyan line at its foot, a black cable up a leg.' });

  // ---------- Holo map table (Bridge; R712 B) ----------
  // A round console table: a plinth with a dead cyan line, a flared pale pedestal, a gunmetal rim with a dead cyan line, a dark
  // glass top (a texture: grid and a ring of projector lenses), an emitter boss in the centre and a sloped control strip at the
  // front. While the floor's Fusebox is on, a faint hologram: a beam fanning up from the lenses to a floating map of the station
  // (a ring, spokes, a hub); additive layers, CONFIG.propModels.holoTable glow and glowLevel, black = off (PropLook.setPower).
  function holoGlassTex() {
    return K.canvasTex('ring-holo-glass', 128, 128, function (x) {
      x.clearRect(0, 0, 128, 128); x.fillStyle = '#0d1314'; x.beginPath(); x.arc(64, 64, 63, 0, 7); x.fill();
      x.save(); x.beginPath(); x.arc(64, 64, 62, 0, 7); x.clip(); x.strokeStyle = '#1b2729'; x.lineWidth = 1;
      for (var i = 4; i < 128; i += 12) { x.beginPath(); x.moveTo(i, 0); x.lineTo(i, 128); x.stroke(); x.beginPath(); x.moveTo(0, i); x.lineTo(128, i); x.stroke(); }
      x.restore();
      x.strokeStyle = '#2a3638'; x.lineWidth = 2; x.beginPath(); x.arc(64, 64, 30, 0, 7); x.stroke();
      for (var k = 0; k < 8; k++) { var a = k / 8 * PI * 2, cx = 64 + Math.cos(a) * 30, cy = 64 + Math.sin(a) * 30;
        x.fillStyle = '#55605f'; x.beginPath(); x.arc(cx, cy, 4, 0, 7); x.fill(); x.fillStyle = '#1d2425'; x.beginPath(); x.arc(cx, cy, 2, 0, 7); x.fill(); }
    });
  }
  function holoMapTex() { // the station seen from above, white on black (additive): ring, sector ticks, spokes, hub, a marker
    return K.canvasTex('ring-holo-map', 128, 128, function (x) {
      x.fillStyle = '#000'; x.fillRect(0, 0, 128, 128); x.strokeStyle = '#fff'; x.fillStyle = '#fff';
      x.globalAlpha = 0.9; x.lineWidth = 5; x.beginPath(); x.arc(64, 64, 50, 0, 7); x.stroke();
      x.globalAlpha = 0.5; x.lineWidth = 1; x.beginPath(); x.arc(64, 64, 57, 0, 7); x.stroke(); x.beginPath(); x.arc(64, 64, 43, 0, 7); x.stroke();
      for (var k = 0; k < 16; k++) { var a = k / 16 * PI * 2; x.beginPath(); x.moveTo(64 + Math.cos(a) * 43, 64 + Math.sin(a) * 43); x.lineTo(64 + Math.cos(a) * 57, 64 + Math.sin(a) * 57); x.stroke(); }
      x.globalAlpha = 0.7; x.lineWidth = 2;
      for (var s = 0; s < 4; s++) { var b2 = PI / 4 + s * PI / 2; x.beginPath(); x.moveTo(64 + Math.cos(b2) * 12, 64 + Math.sin(b2) * 12); x.lineTo(64 + Math.cos(b2) * 48, 64 + Math.sin(b2) * 48); x.stroke(); }
      x.globalAlpha = 0.85; x.beginPath(); x.arc(64, 64, 11, 0, 7); x.stroke(); x.globalAlpha = 0.4; x.beginPath(); x.arc(64, 64, 6, 0, 7); x.fill();
      x.globalAlpha = 1; x.fillRect(96, 93, 5, 5);                                                                       // a marker on the ring
      x.globalAlpha = 0.15; for (var y = 0; y < 128; y += 3) x.fillRect(0, y, 128, 1);                                   // scan lines
      x.globalCompositeOperation = 'destination-in'; x.globalAlpha = 1;                                                  // soft round edge
      var g = x.createRadialGradient(64, 64, 52, 64, 64, 64); g.addColorStop(0, '#fff'); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.fillRect(0, 0, 128, 128);
      x.globalCompositeOperation = 'destination-over'; x.fillStyle = '#000'; x.fillRect(0, 0, 128, 128);
    });
  }
  function holoBeamTex() { // bright at the bottom, gone at the top, faint vertical streaks
    return K.canvasTex('ring-holo-beam', 32, 64, function (x, w, h) {
      var g = x.createLinearGradient(0, h, 0, 0); g.addColorStop(0, '#9a9a9a'); g.addColorStop(0.3, '#2a2a2a'); g.addColorStop(1, '#000'); x.fillStyle = g; x.fillRect(0, 0, w, h);
      x.globalAlpha = 0.25; x.fillStyle = '#000'; for (var i = 0; i < w; i += 4) x.fillRect(i, 0, 2, h);
    });
  }
  PropLook.define('holoTable', function (b, W, H, D, def) {
    var R = Math.min(W, D) / 2, rimR = R * 0.97, rimH = 0.14, pl = 0.12;
    b.add('root', 'steel', C('sciTrim'), cylY(R * 0.62, pl, 12), [0, pl / 2, 0]);                                       // plinth
    b.add('root', 'paint', C('accent'), cylY(R * 0.62 + 0.006, 0.012, 12), [0, pl - 0.03, 0], null, { noWear: true });  // dead cyan line
    b.add('root', 'paint', C('sciShell'), coneY(R * 0.42, R * 0.78, H - rimH - pl, 12), [0, pl + (H - rimH - pl) / 2, 0]); // flared pedestal
    b.add('root', 'steel', C('sciTrim'), cylY(rimR, rimH, 14), [0, H - rimH / 2, 0]);                                   // rim
    b.add('root', 'paint', C('accent'), cylY(rimR + 0.005, 0.012, 14), [0, H - rimH * 0.55, 0], null, { noWear: true }); // dead cyan line round the rim
    b.add('root', 'steel', C('steel'), cylY(0.11, 0.05, 8), [0, H + 0.025, 0]);                                          // emitter boss
    var pz = rimR * 0.8;                                                                                                 // control strip at the front
    b.add('root', 'steel', C('sciTrim'), bx(0.62, 0.06, 0.2), [0, H + 0.03, pz], [0.22, 0, 0]);
    b.add('root', 'polymer', C('glass'), bx(0.5, 0.004, 0.13), [0, H + 0.061, pz + 0.007], [0.22, 0, 0], { noWear: true });
    var hy = H + 0.5, mapR = R * 0.62, beamR = R * 0.3;
    return { after: function (model) {
      var top = K.face(model, holoGlassTex(), null, rimR * 2 - 0.04, rimR * 2 - 0.04, [0, H + 0.002, 0], [-PI / 2, 0, 0], true); top.material.alphaTest = 0.5;
      var G = K.PM().holoTable || {}, col = new THREE.Color(G.glow == null ? 0x6fd6e0 : G.glow).multiplyScalar(G.glowLevel == null ? 0.35 : G.glowLevel), id = 'holoTable:' + (def.id || (def.x + ',' + def.z));
      function mk(tex, k) { return function () { return new THREE.MeshBasicMaterial({ map: tex, color: col.clone().multiplyScalar(k), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: true }); }; }
      var mapM = PropLook.glowMat(id + ':map', def.x || 0, mk(holoMapTex(), 1)), beamM = PropLook.glowMat(id + ':beam', def.x || 0, mk(holoBeamTex(), G.beamLevel == null ? 0.4 : G.beamLevel));
      var ringM = PropLook.glowMat(id + ':ring', def.x || 0, function () { return new THREE.MeshBasicMaterial({ color: col.clone().multiplyScalar(G.ringLevel == null ? 0.8 : G.ringLevel), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: true }); });
      function tilt(g) { g.rotateX(G.tiltX == null ? 0.42 : G.tiltX); g.rotateZ(G.tiltZ == null ? 0.22 : G.tiltZ); g.translate(0, hy, 0); return g; } // the map leans towards the front, so it reads from standing height
      var mg = new THREE.PlaneGeometry(mapR * 2, mapR * 2); mg.rotateX(-PI / 2);
      var map = new THREE.Mesh(tilt(mg), mapM); map.name = 'glow'; model.add(map);
      var tg = new THREE.TorusGeometry(mapR * 0.78, 0.022, 3, 16); tg.rotateX(PI / 2);
      var ring = new THREE.Mesh(tilt(tg), ringM); ring.name = 'glow'; model.add(ring);                                 // the station's ring, a glowing tube (reads from the side too)
      var beam = new THREE.Mesh(new THREE.CylinderGeometry(mapR * 0.75, beamR, hy - H - 0.03 - 0.12, 12, 1, true), beamM); beam.position.set(0, (hy - 0.12 + H + 0.03) / 2, 0); beam.name = 'glow'; model.add(beam);
    } };
  }, { name: 'Holo map table', note: 'Ring Station S4 (Bridge, R712 B): a round console table: a gunmetal plinth and a flared pale pedestal with dead cyan lines, a gunmetal rim, a dark glass top with a faint grid and a ring of eight projector lenses, an emitter boss in the centre and a sloped control strip with a dead screen at the front. While Floor 3\'s Fusebox is on: a faint pale-cyan hologram, a beam fanning up from the lenses to a floating map of the station leaning towards the front (ring, sector ticks, spokes, hub, a marker) with the ring drawn as a glowing tube, no real light.' });

  // ---------- EVA suit rack (EVA Access; R714 A) ----------
  // Front = +z, long side along x. A gunmetal plinth with a dead cyan line, a dark back panel, three uprights, a helmet shelf
  // across the top and a hanger rail under it; five bays, a suit hanging in four (one empty hanger), a helmet over each suit.
  PropLook.define('evaSuitRack', function (b, W, H, D, def) {
    var pl = 0.1, z0 = -D / 2, shelfY = Math.min(1.92, H - 0.3), railY = shelfY - 0.1, zs = z0 + Math.min(0.62, D * 0.55), bays = 5;
    var empty = def.emptyBay != null ? def.emptyBay : 3;
    b.add('root', 'steel', C('sciTrim'), bx(W, pl, D - 0.1), [0, pl / 2, -0.05]);                                       // plinth
    b.add('root', 'paint', C('accent'), bx(W * 0.9, 0.012, 0.004), [0, pl * 0.6, D / 2 - 0.1 + 0.002], null, { noWear: true }); // dead cyan line
    b.add('root', 'steel', C('frame'), bx(W, H - pl, 0.05), [0, pl + (H - pl) / 2, z0 + 0.06]);                         // back panel (dark, so the pale suits stand out)
    [-1, 0, 1].forEach(function (s) { b.add('root', 'steel', C('sciTrim'), bx(0.06, H - pl, 0.08), [s * (W / 2 - 0.03), pl + (H - pl) / 2, z0 + 0.12]); }); // uprights
    var shD = Math.min(0.5, D * 0.45);
    b.add('root', 'steel', C('sciTrim'), bx(W, 0.04, shD), [0, shelfY, z0 + 0.09 + shD / 2]);                            // helmet shelf
    b.add('root', 'steel', C('steel'), cylX(0.018, W - 0.08, 6), [0, railY, zs]);                                       // hanger rail
    for (var i = 0; i < bays; i++) {
      var x = -W / 2 + (i + 0.5) * W / bays;
      if (i === empty) { b.add('root', 'steel', C('steel'), bx(0.44, 0.025, 0.03), [x, railY - 0.06, zs]); continue; } // bare hanger
      suit(b, x, railY - 0.04, zs);
      var hr = 0.15, hh = Math.min(0.26, H - shelfY - 0.03), hz = z0 + 0.09 + shD / 2;                                                             // helmet on the shelf over it
      b.add('root', 'paint', C('evaSuit'), cylY(hr, hh, 8), [x, shelfY + 0.02 + hh / 2, hz]);
      b.add('root', 'polymer', C('glass'), bx(0.2, hh * 0.5, 0.03), [x, shelfY + 0.02 + hh * 0.55, hz + hr - 0.005], null, { noWear: true }); // visor
    }
  }, { name: 'EVA suit rack', note: 'Ring Station S4 (EVA Access, R714 A): a gunmetal frame with a dead cyan line on its plinth, a dark back panel, a helmet shelf and a hanger rail; five bays, four off-white EVA suits hanging by the shoulders (life-support pack, collar ring, dark waist ring and boots) and one bare hanger; a helmet with a dark visor on the shelf over each suit.' });
  function suit(b, x, top, z) { // an empty EVA suit hanging by its shoulders; top = the collar
    b.add('root', 'steel', C('sciTrim'), bx(0.3, 0.06, 0.3), [x, top, z]);                                                // collar ring
    b.add('root', 'paint', C('evaSuit'), bx(0.5, 0.6, 0.3), [x, top - 0.33, z]);                                         // torso
    b.add('root', 'paint', C('sciShell'), bx(0.44, 0.55, 0.16), [x, top - 0.34, z - 0.23]);                              // life-support pack
    b.add('root', 'polymer', C('frame'), bx(0.46, 0.07, 0.28), [x, top - 0.66, z]);                                       // waist ring
    [-1, 1].forEach(function (s) {
      b.add('root', 'paint', C('evaSuit'), bx(0.13, 0.66, 0.15), [x + s * 0.3, top - 0.38, z], [0, 0, s * 0.07]);        // arm
      b.add('root', 'paint', C('evaSuit'), bx(0.18, 0.74, 0.2), [x + s * 0.12, top - 1.06, z]);                         // leg
      b.add('root', 'polymer', C('frame'), bx(0.2, 0.15, 0.3), [x + s * 0.12, top - 1.48, z + 0.04]);                   // boot
    });
  }
  // ---------- Shuttle (the four hangars; S5, R713 B: an open rear ramp up into a small bay) ----------
  // Front = +z is the ramp end (the shuttle's tail), the nose points -z; long side along z (the map turns it east or west, so
  // its own width W is the footprint's d). Hull: a six-sided section (flat belly, upright sides, chamfered shoulders, flat roof)
  // lofted into a blunt nose with three dark cockpit panes; two engine pods flush on the hull sides with bells at the ramp end;
  // short landing legs. Bay: dark lining, a deck plate, a closed cockpit door in the front bulkhead, four jump seats along the
  // left wall, a gear rack along the right wall, a ceiling light strip that glows faintly while the floor's Fusebox is on.
  // Collision: PropRules.shuttleSolids (the same numbers, CONFIG.propModels.shuttle).
  function loft(secs, inward) { // quads between same-count polygons [{ z, pts: [[x, y], ...] }] (z rising), closed round; normals out (or in)
    var v = [];
    for (var i = 0; i + 1 < secs.length; i++) {
      var A = secs[i], B = secs[i + 1], n = A.pts.length;
      for (var j = 0; j < n; j++) {
        var k = (j + 1) % n, a = [A.pts[j][0], A.pts[j][1], A.z], b = [A.pts[k][0], A.pts[k][1], A.z], c = [B.pts[k][0], B.pts[k][1], B.z], d = [B.pts[j][0], B.pts[j][1], B.z];
        if (inward) v.push(a, c, b, a, d, c); else v.push(a, b, c, a, c, d);
      }
    }
    return polyGeo(v);
  }
  function fan(pts, z, back) { // a convex polygon at z facing +z (or -z with back)
    var v = [];
    for (var j = 1; j + 1 < pts.length; j++) { var a = [pts[0][0], pts[0][1], z], b = [pts[j][0], pts[j][1], z], c = [pts[j + 1][0], pts[j + 1][1], z]; if (back) v.push(a, c, b); else v.push(a, b, c); }
    return polyGeo(v);
  }
  function frameRing(outer, inner, z) { // the band between two same-count polygons at z, facing +z
    var v = [], n = outer.length;
    for (var j = 0; j < n; j++) { var k = (j + 1) % n, a = [outer[j][0], outer[j][1], z], b = [outer[k][0], outer[k][1], z], c = [inner[k][0], inner[k][1], z], d = [inner[j][0], inner[j][1], z]; v.push(a, b, c, a, c, d); }
    return polyGeo(v);
  }
  function polyGeo(v) { var g = new THREE.BufferGeometry(), f = []; v.forEach(function (p) { f.push(p[0], p[1], p[2]); }); g.setAttribute('position', new THREE.Float32BufferAttribute(f, 3)); return g; }
  function stripesTex() { // worn yellow and black hazard stripes (the ramp's foot)
    return K.canvasTex('shuttle-stripes', 64, 8, function (x) {
      x.fillStyle = '#b8902a'; x.fillRect(0, 0, 64, 8); x.fillStyle = '#141414';
      for (var i = -8; i < 64; i += 8) { x.beginPath(); x.moveTo(i, 8); x.lineTo(i + 4, 8); x.lineTo(i + 8, 0); x.lineTo(i + 4, 0); x.closePath(); x.fill(); }
      K.wear(x, 64, 8, 11);
    });
  }
  PropLook.define('shuttle', function (b, W, H, D, def) {
    var S = K.PM().shuttle || {}, ho = S.hullW / 2, hi = ho - S.wallT, fy = S.floorY, roof = S.roofY, belly = 0.32, sh = 2.45, rw = 1.15;
    var zN = -D / 2 + S.noseLen, zH = D / 2 - S.rampLen, zT = -D / 2 + 0.1;              // bay from the bulkhead zN to the hinge zH; nose tip zT
    var hull = [[-ho, belly], [ho, belly], [ho, sh], [rw, roof], [-rw, roof], [-ho, sh]];
    var lin = [[-hi, fy], [hi, fy], [hi, sh - 0.05], [rw - 0.12, roof - 0.15], [-(rw - 0.12), roof - 0.15], [-hi, sh - 0.05]];
    var noseB = [[-1.5, 0.42], [1.5, 0.42], [1.55, 2.0], [1.0, 2.5], [-1.0, 2.5], [-1.55, 2.0]], zB = zN - 0.75;
    var noseC = [[-1.15, 0.62], [1.15, 0.62], [1.2, 1.45], [0.7, 1.72], [-0.7, 1.72], [-1.2, 1.45]];
    // hull skin from the nose tip to the hinge, the tip cap, the rear door frame, the bay lining and the bulkhead
    b.add('root', 'paint', C('shuttleHull'), loft([{ z: zT, pts: noseC }, { z: zB, pts: noseB }, { z: zN, pts: hull }, { z: zH, pts: hull }]));
    b.add('root', 'paint', C('shuttleHull'), fan(noseC, zT, true));
    b.add('root', 'steel', C('sciTrim'), frameRing(hull, lin, zH));
    b.add('root', 'paint', C('shuttleBay'), loft([{ z: zN, pts: lin }, { z: zH, pts: lin }], true));
    b.add('root', 'paint', C('shuttleBay'), fan(lin, zN + 0.002));
    // cockpit glass: the three upper faces between the nose sections, a little proud of the skin
    function lerp(P, Q, t) { return P.map(function (p, i) { return [p[0] + (Q[i][0] - p[0]) * t, p[1] + (Q[i][1] - p[1]) * t]; }); }
    function proud(P) { return P.slice(2, 6).map(function (p) { return [p[0] * 1.012, p[1] + 0.012]; }); }
    var g0 = proud(lerp(noseC, noseB, 0.1)), g1 = proud(lerp(noseC, noseB, 0.88)), gv = [];
    for (var j = 0; j < 3; j++) { var a = [g0[j][0], g0[j][1], zT + (zB - zT) * 0.1], bb = [g0[j + 1][0], g0[j + 1][1], zT + (zB - zT) * 0.1], c = [g1[j + 1][0], g1[j + 1][1], zT + (zB - zT) * 0.88], d = [g1[j][0], g1[j][1], zT + (zB - zT) * 0.88]; gv.push(a, bb, c, a, c, d); }
    b.add('root', 'polymer', C('glass'), polyGeo(gv), null, null, { noWear: true });
    // seam band where the nose meets the bay, dead cyan lines along the sides, roof hatch, sensor fin and antenna
    b.add('root', 'steel', C('sciTrim'), loft([{ z: zN - 0.06, pts: hull.map(function (p) { return [p[0] * 1.01, p[1] + (p[1] > 1 ? 0.012 : -0.012)]; }) }, { z: zN + 0.06, pts: hull.map(function (p) { return [p[0] * 1.01, p[1] + (p[1] > 1 ? 0.012 : -0.012)]; }) }]));
    [-1, 1].forEach(function (s) { b.add('root', 'paint', C('accent'), bx(0.01, 0.05, zH - zN - 0.3), [s * (ho + 0.006), 2.15, (zN + zH) / 2], null, { noWear: true }); });
    b.add('root', 'steel', C('sciTrim'), bx(0.8, 0.05, 0.8, 0.01), [0, roof + 0.025, (zN + zH) / 2 + 0.4]);
    b.add('root', 'steel', C('sciTrim'), bx(0.06, H - roof - 0.02, 0.8), [0, roof + (H - roof - 0.02) / 2, zN + 0.5]);
    b.add('root', 'steel', C('steel'), cylY(0.015, H - roof - 0.02, 5), [0.5, roof + (H - roof - 0.02) / 2, zN + 1.2]);
    // engine pods flush on the hull sides: nose cone, body, a gunmetal band, a hazard band, the bell and its dark throat
    var pr = S.podR, px = W / 2 - pr - 0.015, py = S.podY, pz0 = S.podZ0, pz1 = D / 2 - S.podBack, bell = 0.45, cone = 0.35, bodyL = pz1 - bell - pz0 - cone;
    [-1, 1].forEach(function (s) {
      var x = s * px;
      b.add('root', 'paint', C('shuttleHull'), WeaponKit.cyl(pr, cone, 12, pr * 0.45), [x, py, pz0 + cone / 2]);
      b.add('root', 'paint', C('shuttleHull'), cylZ(pr, bodyL, 12), [x, py, pz0 + cone + bodyL / 2]);
      b.add('root', 'steel', C('sciTrim'), cylZ(pr + 0.012, 0.12, 12), [x, py, pz0 + cone + bodyL * 0.3]);
      b.add('root', 'paint', C('hazard'), cylZ(pr + 0.01, 0.1, 12), [x, py, pz1 - bell - 0.12], null, { noWear: true });
      b.add('root', 'steel', C('sciTrim'), WeaponKit.cyl(pr * 0.95, bell, 12, pr * 0.7), [x, py, pz1 - bell / 2]);
      b.add('root', 'polymer', C('frame'), cylZ(pr * 0.85, 0.01, 10), [x, py, pz1 + 0.002], null, { noWear: true });
      b.add('root', 'steel', C('sciTrim'), bx(0.16, 0.18, bodyL * 0.8), [s * (ho + 0.06), py + pr * 0.72, pz0 + cone + bodyL * 0.45]); // fairing onto the hull
      // landing legs: one under each pod, one each side under the nose
      link3(b, 'steel', C('sciTrim'), [x, py - pr + 0.05, pz1 - bell - 0.5], [x + s * 0.12, 0.08, pz1 - bell - 0.35], 0.1);
      b.add('root', 'steel', C('steel'), cylY(0.2, 0.06, 8), [x + s * 0.12, 0.03, pz1 - bell - 0.35]);
      link3(b, 'steel', C('sciTrim'), [s * 0.95, 0.5, zB + 0.2], [s * 1.1, 0.08, zB + 0.1], 0.1);
      b.add('root', 'steel', C('steel'), cylY(0.2, 0.06, 8), [s * 1.1, 0.03, zB + 0.1]);
    });
    // bay: deck plate with dead cyan edge lines, light strip housing, cockpit door
    b.add('root', 'steel', C('sciTrim'), bx(2 * hi - 0.04, 0.03, zH - zN - 0.04), [0, fy + 0.015, (zN + zH) / 2]);
    [-1, 1].forEach(function (s) { b.add('root', 'paint', C('accent'), bx(0.03, 0.012, zH - zN - 0.3), [s * (hi - 0.62), fy + 0.036, (zN + zH) / 2], null, { noWear: true }); });
    var ly = roof - 0.15, lz0 = zN + 0.4, lz1 = zH - 0.3;
    b.add('root', 'steel', C('sciTrim'), bx(0.26, 0.05, lz1 - lz0), [0, ly - 0.025, (lz0 + lz1) / 2]);
    b.add('root', 'steel', C('sciTrim'), bx(0.95, 1.95, 0.05, 0.01), [0, fy + 0.975, zN + 0.03]);
    b.add('root', 'paint', C('shuttleBay'), bx(0.75, 1.75, 0.02), [0, fy + 0.93, zN + 0.065]);
    b.add('root', 'paint', C('accent'), bx(0.04, 0.3, 0.012), [0.3, fy + 1.15, zN + 0.08], null, { noWear: true });
    // four jump seats on the left wall (pan, back pad, two dark straps; a rail under the pans), a gear rack on the right
    var s0 = zN + 0.3, s1 = zH - 0.4, n = 4, pitch = (s1 - s0) / n, sx = -hi + S.seatD / 2, sy = fy + S.seatH;
    b.add('root', 'steel', C('sciTrim'), bx(0.06, 0.06, s1 - s0), [-hi + S.seatD - 0.06, sy - 0.12, (s0 + s1) / 2]);
    b.add('root', 'steel', C('sciTrim'), bx(0.04, S.seatH - 0.12, 0.04), [-hi + S.seatD - 0.06, fy + (S.seatH - 0.12) / 2, s0 + 0.1]);
    b.add('root', 'steel', C('sciTrim'), bx(0.04, S.seatH - 0.12, 0.04), [-hi + S.seatD - 0.06, fy + (S.seatH - 0.12) / 2, s1 - 0.1]);
    for (var i = 0; i < n; i++) {
      var z = s0 + (i + 0.5) * pitch;
      b.add('root', 'paint', C('surgPad'), bx(S.seatD - 0.04, 0.08, pitch - 0.12, 0.015), [sx + 0.02, sy - 0.04, z]);
      b.add('root', 'paint', C('surgPad'), bx(0.08, 0.62, pitch - 0.16, 0.015), [-hi + 0.05, sy + 0.38, z]);
      [-1, 1].forEach(function (t) { b.add('root', 'polymer', C('frame'), bx(0.02, 0.6, 0.05), [-hi + 0.1, sy + 0.36, z + t * 0.12], [0, 0, -0.08]); });
    }
    var rx = hi - S.rackD / 2, rTop = roof - 0.15;
    [s0, (s0 + s1) / 2, s1].forEach(function (z) { b.add('root', 'steel', C('sciTrim'), bx(S.rackD, rTop - fy, 0.05), [rx, (fy + rTop) / 2, z]); });
    [fy + 0.06, fy + 0.75, fy + 1.45].forEach(function (y) { b.add('root', 'steel', C('sciTrim'), bx(S.rackD, 0.035, s1 - s0), [rx, y, (s0 + s1) / 2]); });
    [[s0 + 0.45, fy + 0.09, 0.5, 0.36, 'sciShell'], [s0 + 1.05, fy + 0.09, 0.45, 0.3, 'shuttleHull'], [s1 - 0.5, fy + 0.785, 0.55, 0.28, 'sciShell'], [s0 + 0.5, fy + 1.485, 0.6, 0.22, 'frame']].forEach(function (q) {
      b.add('root', 'paint', C(q[4]), bx(S.rackD - 0.06, q[3], q[2], 0.015), [rx, q[1] + q[3] / 2, q[0]]);
    });
    [s0 + 0.75, s1 - 0.75].forEach(function (z) { b.add('root', 'polymer', C('frame'), bx(0.02, rTop - fy - 0.2, 0.05), [hi - S.rackD - 0.005, (fy + rTop) / 2, z]); }); // cargo straps
    // ramp: a slab from the hinge down to the floor, ribs, side edges, a hinge barrel; hazard stripes at its foot
    var rl = S.rampLen, ang = Math.atan2(fy, rl), L = Math.sqrt(rl * rl + fy * fy) - 0.06, rw2 = 2 * hi - 0.04, rc = [0, fy / 2 - 0.035, zH + rl / 2 - 0.02];
    b.add('root', 'steel', C('sciTrim'), bx(rw2, 0.08, L), rc, [ang, 0, 0]);
    [-1, 1].forEach(function (s) { b.add('root', 'steel', C('steel'), bx(0.07, 0.1, L - 0.04), [s * (rw2 / 2 - 0.035), fy / 2 + 0.01, zH + rl / 2 - 0.02], [ang, 0, 0]); });
    for (var r = 1; r <= 5; r++) { var f = r / 6.5; b.add('root', 'steel', C('steel'), bx(rw2 - 0.2, 0.025, 0.05), [0, fy * (1 - f) + 0.008, zH + rl * f], [ang, 0, 0]); }
    b.add('root', 'steel', C('steel'), cylX(0.06, rw2, 8), [0, fy - 0.04, zH]);
    var id = 'shuttle:' + (def.id || (def.x + ',' + def.z)), fz = D / 2 - 0.18;
    return { after: function (model) {
      var st = K.face(model, stripesTex(), null, rw2 - 0.2, 0.28, [0, fy * (D / 2 - fz) / rl + 0.002, fz], [-PI / 2 + ang, 0, 0], true); st.material.polygonOffset = true; st.material.polygonOffsetFactor = -2;
      var col = new THREE.Color(S.light == null ? 0xcfe6e2 : S.light).multiplyScalar(S.lightLevel == null ? 0.45 : S.lightLevel);
      var m = PropLook.glowMat(id + ':light', def.x || 0, function () { return new THREE.MeshBasicMaterial({ color: col, fog: true }); });
      var g = new THREE.Mesh(new THREE.PlaneGeometry(0.16, lz1 - lz0 - 0.1), m); g.rotation.x = PI / 2; g.position.set(0, ly - 0.052, (lz0 + lz1) / 2); g.name = 'glow'; model.add(g);
    }, solids: PropRules.shuttleSolids(S, W, D, H, (CONFIG.walls && CONFIG.walls.stepUp) || 0.25), bay: PropRules.shuttleBay(S, W, D),
      // 2026-11-19 (Laurent: the only loot in a hangar is on the shelf inside the shuttle): the gear rack's boards as an open shelf
      // (model space; loot.js shelfSpawn fills it like the map's shelves), with the spots its own boxes take (busy)
      shelf: { x0: hi - S.rackD, x1: hi, z0: s0, z1: s1, ys: [fy + 0.0775, fy + 0.7675, fy + 1.4675],
        busy: [[s0 + 0.45, fy + 0.0775, 0.5], [s0 + 1.05, fy + 0.0775, 0.45], [s1 - 0.5, fy + 0.7675, 0.55], [s0 + 0.5, fy + 1.4675, 0.6]].map(function (q) { return { x: rx, z: q[0], y: q[1], r: q[2] / 2 + 0.3 }; }) } };
  }, { name: 'Shuttle', note: 'Ring Station S5 (the four hangars, R713 B): a landed shuttle, 8 m long. A weathered pale hull with chamfered shoulders and a gunmetal seam band, a blunt nose with three dark cockpit panes, a dead cyan line down each side, a roof hatch, a sensor fin and an antenna; two engine pods flush on the hull sides (gunmetal and hazard bands, bells at the tail); short landing legs with round pads. At the tail an open ramp, ribbed, hazard stripes at its foot, leads up 0.5 m into a small bay: dark lining, a deck plate with dead cyan lines, four jump seats with straps on the left, a gear rack with cases and cargo straps on the right, a closed cockpit door in the front bulkhead, a ceiling light strip that glows faintly while the floor\'s Fusebox is on. You, Pirates and Astropods walk up the ramp into the bay.' });
})();
