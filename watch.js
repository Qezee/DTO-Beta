// Wrist watch (Diegetic UI W1 and W2, Laurent 2026-11-18, R741 to R750). Numbers: CONFIG.watch.
// The watch sits on every left forearm (Hands.make('left') calls Watch.attach), face on the inside of the wrist. Its face is
// one live canvas, shared by every watch: health bars (the armour layer and the Epic med's extra bars after them), the
// stamina bar and the med-use progress, in the amber CRT look of the menus. Holding Z (or the pause screen's toggle) /
// holding View brings a left arm with the watch up close; the gun's left hand lets go and the gun stays in the right hand.
//
// Watch.attach(hand)          a left hand from Hands.make: adds the watch (strap, case, face) to its forearm
// Watch.build(camera)         once (Weapons.init): the raised-arm rig on the camera
// Watch.step(dt, a, ctx)      each frame before Weapons.update. ctx: { blocked, busy, force, dead, inv }; inv: what is open ('' none, 'grid', 'box:<id>'): opening one flickers the face, closing stops it
//                             blocked: something that drops the watch now (fire, aim, reload, melee, sprint, lighter)
//                             busy: the left hand is in use (it can't come up); force: version B inventory open (stays up)
// Watch.place(camera, dt)     each frame after Weapons.update: poses the rig and its upper arm
// Watch.share()               0..1 how far the watch is up (Weapons drops the gun's left hand and moves the gun by it)
// Watch.gunPose(id)           [x, y, z, pitch, yaw, roll] added to the gun at the current share
// Watch.draw(st)              the face, from the HUD state (UI.hud's st); redraws only when something shown changes
// Watch.model(look)           a watch on its own (model viewer); Watch.setLook('A' | 'B') rebuilds every watch
var Watch = (function () {
  var cv = null, ctx = null, tex = null, faceKey = '', lastSt = null;
  var rig = null, share = 0, toggled = false, held = false, waitRelease = false, holoK = 0;
  var wasInv = '', flickT = -1, flickStep = -1, flickK = 1; // 2026-11-19: the face flickers when the inventory opens
  var watches = []; // every attached watch: { hand, group } (rebuilt on a look change)
  function C() { return CONFIG.watch; }
  function smooth(t) { t = t < 0 ? 0 : t > 1 ? 1 : t; return t * t * (3 - 2 * t); }
  function V(a) { return new THREE.Vector3(a[0], a[1], a[2]); }

  // ---- the face ----
  function texture() {
    if (tex) return tex;
    cv = document.createElement('canvas'); cv.width = C().face.px[0]; cv.height = C().face.px[1];
    ctx = cv.getContext('2d');
    tex = new THREE.CanvasTexture(cv); tex.anisotropy = 4; // no sRGB tag: the game draws without colour conversion, so the canvas colours show as drawn (the menu amber)
    draw(null);
    return tex;
  }
  function bars(x, y, w, h, n, value, per, colour, gap) {
    for (var i = 0; i < n; i++) {
      var bx = x + i * (w + gap), f = Math.max(0, Math.min(1, (value - i * per) / per));
      ctx.fillStyle = C().colours.dim; ctx.fillRect(bx, y, w, h);
      if (f > 0) { ctx.fillStyle = colour; ctx.fillRect(bx, y + h * (1 - f), w, h * f); } // partial bars drain from the top
    }
  }
  // The face style: the player's wardrobe pick in the save (2026-11-21, Laurent), else CONFIG.watch.faceStyle. The debug
  // panel's Watch face row sets C().faceStyle and then wins over the save for the session (faceDebug)
  var faceDebug = false;
  function faceStyle() {
    if (!faceDebug && typeof Save !== 'undefined' && Save.current) { var s = Save.current(), w = s && s.wardrobe && s.wardrobe.watchFace; if (w && window.WatchFace && WatchFace.has(w)) return w; }
    return C().faceStyle;
  }
  // The face's colours: a UI palette (CONFIG.ui.palettes key), the player's wardrobe pick in the save (Laurent 2026-11-21), else
  // CONFIG.watch.facePalette. The debug panel's pick wins for the session, like the face style
  var palDebug = false;
  function facePalette() {
    var PP = (CONFIG.ui && CONFIG.ui.palettes) || {};
    if (!palDebug && typeof UiLook !== 'undefined' && UiLook.colourKey) return UiLook.colourKey(); // 2026-11-23: the one UI colour setting (ui-look.js)
    return C().facePalette || 'player';
  }
  function draw(st) {
    if (!ctx) return;
    var W = cv.width, H = cv.height, K = C().colours, P = CONFIG.player, per = P.maxHp / P.hpBars;
    st = st || { hp: P.maxHp, stamina: 1, staminaMax: 1, armour: 0, extra: 0, use: -1 };
    // 2026-11-21: the UI revamp faces (watch-face.js, CONFIG.watch.faceStyle 'A' to 'E'); '' keeps the old face below
    var fsty = faceStyle();
    if (window.WatchFace && WatchFace.has(fsty)) { WatchFace.draw(ctx, W, H, st, fsty, facePalette()); if (tex) tex.needsUpdate = true; return; }
    ctx.fillStyle = K.bg; ctx.fillRect(0, 0, W, H);
    ctx.shadowColor = 'rgba(240,180,60,0.55)'; ctx.shadowBlur = 6;
    // no words on the face: at arm's length they can't be read; the bars are what the corner HUD showed
    var low = st.hp <= per * 3, hc = low ? K.red : K.amber;
    // health: 10 tall bars across the face
    var n = P.hpBars, gap = 7, bw = Math.floor((W - 44 - gap * (n - 1)) / n);
    bars(22, 22, bw, 130, n, st.hp, per, hc, gap);
    // armour layer, then the Epic med's extra bars, on a thinner row under the health
    var ar = st.armour || 0, ex = st.extra || 0, na = Math.ceil(ar / per - 1e-6), ne = Math.ceil(ex / per - 1e-6), x2 = 22;
    if (na > 0) { bars(x2, 162, bw, 34, na, ar, per, CONFIG.armour.hudColour, gap); x2 += na * (bw + gap); }
    if (ne > 0) bars(x2, 162, bw, 34, ne, ex, per, K.extra, gap);
    // stamina: one bar of 10 segments, partial ones drain from the right
    var sm = st.staminaMax || 1, sv = typeof st.stamina === 'number' ? st.stamina : sm, sper = sm / n, sy = 210, sh = 34;
    for (var i = 0; i < n; i++) {
      var f = Math.max(0, Math.min(1, (sv - i * sper) / sper)), sx = 22 + i * (bw + gap);
      ctx.fillStyle = K.dim; ctx.fillRect(sx, sy, bw, sh);
      if (f > 0) { ctx.fillStyle = st.staminaEmpty ? K.red : K.amber; ctx.fillRect(sx, sy, bw * f, sh); }
    }
    // med in use (R744): a progress bar under the stamina
    if (st.use >= 0) { // a thin bar along the bottom edge, in the med colour
      ctx.fillStyle = K.dim; ctx.fillRect(22, 268, W - 44, 28);
      ctx.fillStyle = K.extra; ctx.fillRect(22, 268, (W - 44) * Math.max(0, Math.min(1, st.use)), 28);
    }
    // CRT: scanlines and a soft vignette
    ctx.shadowBlur = 0;
    ctx.fillStyle = 'rgba(0,0,0,0.28)'; for (var y = 0; y < H; y += 4) ctx.fillRect(0, y, W, 2);
    var g = ctx.createRadialGradient(W / 2, H / 2, H * 0.3, W / 2, H / 2, W * 0.62);
    g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1, 'rgba(0,0,0,0.55)'); ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
    if (tex) tex.needsUpdate = true;
  }
  // The gauntlet's three windows (Laurent 2026-11-18): red when health is low, blue during a stamina boost (PER4M or a med's
  // boost), dim amber otherwise. One shared material, so every gauntlet follows. Low health wins when both [CLAUDE].
  var winMat = null;
  function lights(st) {
    if (!winMat || !st) return;
    var B = C().bracelets.gauntlet, S = B.states, per = CONFIG.player.maxHp / CONFIG.player.hpBars;
    var s = st.hp <= per * S.lowBars ? S.low : st.staminaBoost > 0 ? S.boost : null;
    if (!s) { winMat.color.setHex(B.window); winMat.opacity = B.windowGlow; return; }
    var k = s.pulse ? 0.5 + 0.5 * Math.sin(performance.now() / 1000 * Math.PI * 2 * s.pulse) : 1;
    winMat.color.setHex(s.colour); winMat.opacity = s.min + (s.max - s.min) * k;
  }
  function drawFrom(st) {
    lastSt = st;
    lights(st);
    var per = CONFIG.player.maxHp / CONFIG.player.hpBars / 20, sp = (st.staminaMax || 1) / 200; // redraw when a bar moves a 20th
    var key = [Math.round(st.hp / per), Math.round((st.armour || 0) / per), Math.round((st.extra || 0) / per), Math.round((st.stamina || 0) / sp),
      st.staminaEmpty ? 1 : 0, st.use >= 0 ? Math.round(st.use * 40) : -1, st.extractLeft >= 0 ? Math.ceil(st.extractLeft) : -1, st.airlockSoon ? 1 : 0].join(); // 2026-11-22: the time left redraws each second
    if (key === faceKey || !ctx) return;
    faceKey = key; draw(st);
  }

  // ---- the model: a bracelet round the sleeve, a case on the inside of the wrist, the face ----
  // The case (CONFIG.watch.look: A to D) and the bracelet (CONFIG.watch.bracelet, or the case's own) are separate choices,
  // so the Hub can let the player swap bracelets later (Laurent 2026-11-18). Watch space: the forearm runs along +z
  // (toward the elbow), the case sits on the palm side (-y) turned CONFIG.watch.around toward the thumb.
  var cleanMats = {};
  function cmat(key, make) { return cleanMats[key] || (cleanMats[key] = make()); }
  function phong(hex, spec, shine) { return cmat('p' + hex + '_' + spec + '_' + shine, function () { return new THREE.MeshPhongMaterial({ color: hex, specular: spec, shininess: shine }); }); }
  function basic(hex, op) { return cmat('b' + hex + '_' + op, function () { return new THREE.MeshBasicMaterial({ color: hex, transparent: op < 1, opacity: op, toneMapped: false }); }); }
  function slab(w, len, depth, r, bevel) { // a rounded rectangle (x by z) extruded toward -y from y = 0
    var s = new THREE.Shape(), x = w / 2, z = len / 2;
    s.moveTo(-x + r, -z); s.lineTo(x - r, -z); s.quadraticCurveTo(x, -z, x, -z + r); s.lineTo(x, z - r); s.quadraticCurveTo(x, z, x - r, z);
    s.lineTo(-x + r, z); s.quadraticCurveTo(-x, z, -x, z - r); s.lineTo(-x, -z + r); s.quadraticCurveTo(-x, -z, -x + r, -z);
    var geo = new THREE.ExtrudeGeometry(s, { depth: depth, bevelEnabled: !!bevel, bevelSize: bevel || 0, bevelThickness: bevel || 0, bevelSegments: 2, curveSegments: 4 });
    geo.rotateX(Math.PI / 2); // shape y -> z, extrusion -> -y
    return geo;
  }
  // Geometries per material, merged into one mesh each on flush (few draw calls for many small parts)
  function Bins() { this.b = {}; }
  Bins.prototype.add = function (geo, mat) {
    if (geo.index) geo = geo.toNonIndexed();
    if (geo.attributes.uv) geo.deleteAttribute('uv');
    if (geo.attributes.uv2) geo.deleteAttribute('uv2');
    (this.b[mat.uuid] = this.b[mat.uuid] || { mat: mat, geos: [] }).geos.push(geo);
  };
  Bins.prototype.flush = function (parent) {
    var b = this.b;
    Object.keys(b).forEach(function (k) {
      var gs = b[k].geos, out = new THREE.BufferGeometry();
      ['position', 'normal'].forEach(function (nm) {
        var total = 0, off = 0; gs.forEach(function (g) { total += g.attributes[nm].array.length; });
        var arr = new Float32Array(total); gs.forEach(function (g) { arr.set(g.attributes[nm].array, off); off += g.attributes[nm].array.length; });
        out.setAttribute(nm, new THREE.BufferAttribute(arr, 3));
      });
      var m = new THREE.Mesh(out, b[k].mat); m.renderOrder = b[k].mat.transparent ? 2 : 0; parent.add(m);
    });
  };
  // A point on the ellipse (ax, ay) round the forearm at angle t, its outward normal and its tangent's angle
  function onEll(t, ax, ay) {
    var p = [ax * Math.cos(t), ay * Math.sin(t)], n = [Math.cos(t) / ax, Math.sin(t) / ay], l = Math.hypot(n[0], n[1]);
    return { p: p, n: [n[0] / l, n[1] / l], tan: Math.atan2(ay * Math.cos(t), -ax * Math.sin(t)) };
  }
  function caseDir() { var a = C().around; return [Math.sin(a), -Math.cos(a)]; }
  function seatOn(ax, ay) { var n = caseDir(); return 1 / Math.sqrt(Math.pow(n[0] / ax, 2) + Math.pow(n[1] / ay, 2)); } // the ellipse's distance under the case
  function nearCase(t, half) { var n = caseDir(), c = Math.atan2(n[1], n[0]), d = Math.atan2(Math.sin(t - c), Math.cos(t - c)); return Math.abs(d) < half; }
  // Put geo (built with its "up" along +y, sitting on y = 0) on the surface at angle t, z
  var _q = new THREE.Quaternion(), _m = new THREE.Matrix4(), _up = new THREE.Vector3(0, 1, 0), _nv = new THREE.Vector3();
  function stick(geo, e, z, lift) {
    _q.setFromUnitVectors(_up, _nv.set(e.n[0], e.n[1], 0));
    _m.makeRotationFromQuaternion(_q); geo.applyMatrix4(_m);
    geo.translate(e.p[0] + e.n[0] * (lift || 0), e.p[1] + e.n[1] * (lift || 0), z);
    return geo;
  }
  // A ring band round the forearm: an annulus (ellipse, radial thickness th) extruded along z over width w
  function bandGeo(ax, ay, th, w, seg, t0, t1) {
    var s = new THREE.Shape(), n = seg || 28, a0 = t0 == null ? 0 : t0, a1 = t1 == null ? Math.PI * 2 : t1, i, t;
    for (i = 0; i <= n; i++) { t = a0 + (a1 - a0) * i / n; var x = (ax + th) * Math.cos(t), y = (ay + th) * Math.sin(t); if (i) s.lineTo(x, y); else s.moveTo(x, y); }
    for (i = n; i >= 0; i--) { t = a0 + (a1 - a0) * i / n; s.lineTo(ax * Math.cos(t), ay * Math.sin(t)); }
    var geo = new THREE.ExtrudeGeometry(s, { depth: w, bevelEnabled: false, curveSegments: 1 });
    geo.translate(0, 0, -w / 2);
    return geo;
  }

  // ---- bracelets: each builds into the band group and returns how far out the case sits (its surface under the case) ----
  var BRACELETS = {
    // A and B's plain polymer strap
    strap: function (band, L) {
      var sb = WeaponKit.builder();
      sb.add('root', 'polymer', L.strap || 0x1d1f1b, WeaponKit.cyl(0.0435, 0.022, 12), [0, 0, 0], null, { scale: [1.12, 0.9, 1] });
      band.add(sb.build('strap'));
      return 0.041;
    },
    // C's link bracelet: a centre row and two staggered outer rows
    links: function (band, L, B) {
      var bins = new Bins(), ax = B.radius[0], ay = B.radius[1];
      var pol = phong(B.metal, B.spec, B.shine), bru = phong(B.brushed, 0x3a3e42, 12);
      function ring(n, zAt, zLen, phase, thick, mat) {
        for (var i = 0; i < n; i++) {
          var t = (i + phase) / n * Math.PI * 2, t2 = (i + phase + 1) / n * Math.PI * 2;
          var p1 = [ax * Math.cos(t), ay * Math.sin(t)], p2 = [ax * Math.cos(t2), ay * Math.sin(t2)];
          var geo = new THREE.BoxGeometry(Math.hypot(p2[0] - p1[0], p2[1] - p1[1]) * B.fill, thick, zLen);
          geo.rotateZ(Math.atan2(p2[1] - p1[1], p2[0] - p1[0])); geo.translate((p1[0] + p2[0]) / 2, (p1[1] + p2[1]) / 2, zAt);
          bins.add(geo, mat);
        }
      }
      ring(B.links, 0, B.centre, 0, B.thick, pol);
      ring(B.links, (B.centre + B.outer) / 2 + B.gap, B.outer, 0.5, B.thick * 0.85, bru);
      ring(B.links, -(B.centre + B.outer) / 2 - B.gap, B.outer, 0.5, B.thick * 0.85, bru);
      bins.flush(band);
      return 0.041;
    },
    // Studded cuff (Laurent's picture 1): a wide black grained band, a raised centre strap, pyramid studs and round rivets
    studded: function (band, L, B) {
      var sb = WeaponKit.builder(), bins = new Bins(), ax = B.radius[0], ay = B.radius[1];
      sb.add('root', 'glove', B.colour, bandGeo(ax, ay, B.thick, B.width, 32), [0, 0, 0]);
      sb.add('root', 'glove', B.strapColour, bandGeo(ax + B.thick, ay + B.thick, B.thick * 0.7, B.strapWidth, 32), [0, 0, 0]);
      band.add(sb.build('studded'));
      var pyr = phong(B.stud, 0x6a6e72, 22), riv = phong(B.rivet, 0xb0b4b8, 40);
      var n = B.studs, z1 = B.width / 2 - B.rowIn;
      for (var i = 0; i < n; i++) {
        var t = (i + 0.5) / n * Math.PI * 2; if (nearCase(t, B.skip)) continue;
        var e = onEll(t, ax + B.thick, ay + B.thick), e2 = onEll(t, ax + B.thick * 1.7, ay + B.thick * 1.7);
        [-z1, z1].forEach(function (z, k) { // outer rows: pyramids and rivets taking turns
          if ((i + k) % 2) { var c = new THREE.ConeGeometry(B.studSize, B.studSize * 0.85, 4, 1); c.rotateY(Math.PI / 4); c.translate(0, B.studSize * 0.42, 0); bins.add(stick(c, e, z), pyr); }
          else { var s = new THREE.SphereGeometry(B.rivetSize, 8, 4, 0, Math.PI * 2, 0, Math.PI / 2); bins.add(stick(s, e, z), riv); }
        });
        if (i % 2 === 0) { var c2 = new THREE.ConeGeometry(B.studSize * 0.9, B.studSize * 0.8, 4, 1); c2.rotateY(Math.PI / 4); c2.translate(0, B.studSize * 0.4, 0); bins.add(stick(c2, e2, 0), pyr); }
      }
      bins.flush(band);
      return seatOn(ax + B.thick * 1.7, ay + B.thick * 1.7);
    },
    // Wide stitched cuff (Laurent's picture 2): two layers of grained olive-grey, stitching along every edge, eyelets
    cuff: function (band, L, B) {
      var sb = WeaponKit.builder(), bins = new Bins(), ax = B.radius[0], ay = B.radius[1];
      sb.add('root', 'glove', B.colour, bandGeo(ax, ay, B.thick, B.width, 32), [0, 0, 0]);
      sb.add('root', 'glove', B.topColour, bandGeo(ax + B.thick, ay + B.thick, B.thick * 0.8, B.topWidth, 32), [0, 0, 0]);
      band.add(sb.build('cuff'));
      var thread = phong(B.thread, 0x202020, 4), eye = phong(B.eyelet, 0x8a8e92, 30), hole = basic(0x050505, 1);
      [[ax + B.thick, ay + B.thick, B.width / 2 - B.stitchIn], [ax + B.thick * 1.8, ay + B.thick * 1.8, B.topWidth / 2 - B.stitchIn]].forEach(function (row) {
        var n = Math.round(Math.PI * (row[0] + row[1]) / B.stitchStep);
        for (var i = 0; i < n; i++) {
          var t = i / n * Math.PI * 2, e = onEll(t, row[0], row[1]);
          [-row[2], row[2]].forEach(function (z) {
            var d = new THREE.BoxGeometry(B.stitchLen, 0.0006, 0.0007); d.rotateY(0); d.translate(0, 0.0002, 0);
            var g = stick(d, e, z); bins.add(g, thread);
          });
        }
      });
      B.eyelets.forEach(function (t) { // ring eyelets on both sides of the forearm
        var e = onEll(t, ax + B.thick * 1.8, ay + B.thick * 1.8);
        [-B.eyeZ, B.eyeZ].forEach(function (z) {
          var r = new THREE.CylinderGeometry(B.eyeSize, B.eyeSize, 0.0012, 12); r.translate(0, 0.0006, 0); bins.add(stick(r, e, z), eye);
          var h = new THREE.CylinderGeometry(B.eyeSize * 0.5, B.eyeSize * 0.5, 0.0004, 10); h.translate(0, 0.0013, 0); bins.add(stick(h, e, z), hole);
        });
      });
      bins.flush(band);
      return seatOn(ax + B.thick * 1.8, ay + B.thick * 1.8);
    },
    // Gauntlet (Laurent's picture 3): a long worn-metal bracer on the palm side, a hinged flap along one edge, a ribbed
    // cable along the other, a row of small dim indicator windows toward the elbow, a strap at each end
    gauntlet: function (band, L, B) {
      var sb = WeaponKit.builder(), bins = new Bins(), ax = B.radius[0], ay = B.radius[1], n = caseDir(), c = Math.atan2(n[1], n[0]);
      var t0 = c - B.cover / 2, t1 = c + B.cover / 2, len = B.to - B.from, zm = (B.from + B.to) / 2;
      sb.add('root', 'steel', B.metal, bandGeo(ax, ay, B.thick, len, 36, t0, t1), [0, 0, zm]);
      // a raised spine plate down the middle, stepped
      sb.add('root', 'steel', B.metal, bandGeo(ax + B.thick, ay + B.thick, B.spine[2], len * 0.92, 10, c - B.spine[0] / 2, c + B.spine[0] / 2), [0, 0, zm + len * 0.02]);
      // end straps all the way round
      [B.from + B.strapW / 2, B.to - B.strapW / 2].forEach(function (z) { sb.add('root', 'polymer', B.strap, bandGeo(ax - 0.0005, ay - 0.0005, B.thick * 0.9, B.strapW, 28), [0, 0, z]); });
      band.add(sb.build('gauntlet'));
      var dark = phong(B.dark, 0x303336, 10), rib = phong(B.rib, 0x4a4d50, 14), win = winMat || (winMat = new THREE.MeshBasicMaterial({ color: B.window, transparent: true, opacity: B.windowGlow, toneMapped: false })), frame = phong(0x101113, 0x202020, 6);
      // hinged flap on the pinky side, tilted out, with notches; hinge knuckles along its edge
      // the flap leaves the shell's edge, carrying on round past it and tilted B.flap[2] rad up off the forearm, like a fin
      var ef = onEll(t0, ax + B.thick, ay + B.thick), d = [Math.cos(ef.tan), Math.sin(ef.tan)]; // tangent: toward bigger t
      var u = [-d[0] * Math.cos(B.flap[2]) + ef.n[0] * Math.sin(B.flap[2]), -d[1] * Math.cos(B.flap[2]) + ef.n[1] * Math.sin(B.flap[2])];
      var flap = new THREE.BoxGeometry(B.flap[0], B.flap[1], len * 0.9); flap.translate(B.flap[0] / 2, 0, 0);
      flap.rotateZ(Math.atan2(u[1], u[0])); flap.translate(ef.p[0], ef.p[1], zm); bins.add(flap, dark);
      for (var nt = 0; nt < 6; nt++) { // stepped notches along its outer edge
        var no = new THREE.BoxGeometry(0.004, B.flap[1] * 1.4, len * 0.05); no.translate(B.flap[0] + 0.0015, 0, 0); no.rotateZ(Math.atan2(u[1], u[0]));
        no.translate(ef.p[0], ef.p[1], B.from + len * (0.1 + nt * 0.15)); bins.add(no, dark);
      }
      for (var k = 0; k < 5; k++) { var kn = new THREE.CylinderGeometry(0.0022, 0.0022, len * 0.12, 8); kn.rotateX(Math.PI / 2); kn.translate(ef.p[0], ef.p[1], B.from + len * (0.12 + k * 0.19)); bins.add(kn, rib); }
      // ribbed cable on the thumb side
      var er = onEll(t1 + 0.05, ax + B.thick + B.ribR, ay + B.thick + B.ribR);
      for (var r = 0; r < B.ribs; r++) {
        var z = B.from + len * 0.06 + r * (len * 0.86 / B.ribs), rg = new THREE.CylinderGeometry(B.ribR, B.ribR, len * 0.86 / B.ribs * 0.62, 8);
        rg.rotateX(Math.PI / 2); rg.translate(er.p[0], er.p[1], z); bins.add(rg, rib);
      }
      // indicator windows on the spine toward the elbow (dim, decorative for now)
      var es = onEll(c, ax + B.thick + B.spine[2], ay + B.thick + B.spine[2]);
      B.windows.forEach(function (z) {
        var f = new THREE.BoxGeometry(B.windowSize * 1.35, 0.0012, B.windowSize * 1.35); f.translate(0, 0.0006, 0); bins.add(stick(f, es, z), frame);
        var w = new THREE.PlaneGeometry(B.windowSize, B.windowSize); w.rotateX(-Math.PI / 2); w.translate(0, 0.0013, 0); bins.add(stick(w, es, z), win);
      });
      // small panel blocks and grooves on the spine near the wrist end
      [-1, 1].forEach(function (s) { var p = new THREE.BoxGeometry(0.009, 0.0015, 0.014); p.translate(s * 0.0065, 0.0007, 0); bins.add(stick(p, es, B.from + 0.018), dark); });
      bins.flush(band);
      return seatOn(ax + B.thick + B.spine[2], ay + B.thick + B.spine[2]);
    },

    // ---- 2026-11-26 (Laurent: "4 variations of the wristband/bracers ... change the base one for the Beta players"): four
    // labelled options for the new base, each with the gauntlet's three state windows (red low health, blue boost) [CLAUDE shapes]
    // Plated bracer: overlapping steel lames over a grained liner, a turned edge and rivets on each, two buckled straps, a readout
    // block with the windows on the elbow lame
    plated: function (band, L, B) {
      var sb = WeaponKit.builder(), bins = new Bins(), ax = B.radius[0], ay = B.radius[1], c = caseAng();
      var len = B.to - B.from, zm = (B.from + B.to) / 2, step = len / B.lames, top = B.thick, riv = phong(B.rivet, 0x9a9ea2, 36), dark = phong(B.dark, 0x303336, 10);
      sb.add('root', 'glove', B.liner, bandGeo(ax, ay, B.thick, len + 0.01, 24, c - B.linerCover / 2, c + B.linerCover / 2), [0, 0, zm]);
      var lastOff = 0, lastZ = 0;
      for (var i = 0; i < B.lames; i++) {
        var off = B.thick + i * B.lift, zc = B.from + step * (i + 0.5), w = step + B.overlap, t0 = c - B.cover / 2, t1 = c + B.cover / 2;
        sb.add('root', 'steel', B.metal, bandGeo(ax + off, ay + off, B.plate, w, 20, t0, t1), [0, 0, zc]);
        sb.add('root', 'steel', B.edge, bandGeo(ax + off + B.plate, ay + off + B.plate, B.plate * 0.7, 0.0028, 18, t0 + 0.03, t1 - 0.03), [0, 0, zc + w / 2 - 0.0016]);
        [t0 + 0.13, t1 - 0.13].forEach(function (t) { var sp = new THREE.SphereGeometry(B.rivetSize, 8, 4, 0, Math.PI * 2, 0, Math.PI / 2); bins.add(stick(sp, onEll(t, ax + off + B.plate, ay + off + B.plate), zc), riv); });
        if (zc - w / 2 <= 0 && zc + w / 2 >= 0) top = off + B.plate;
        lastOff = off + B.plate; lastZ = zc;
      }
      B.straps.forEach(function (z) {
        sb.add('root', 'glove', B.strap, bandGeo(ax - 0.0005, ay - 0.0005, B.thick * 0.9, B.strapW, 28), [0, 0, z]);
        var bk = new THREE.BoxGeometry(0.013, 0.0035, B.strapW + 0.003); bk.translate(0, 0.0017, 0); bins.add(stick(bk, onEll(c + Math.PI, ax + B.thick * 0.4, ay + B.thick * 0.4), z), riv);
      });
      band.add(sb.build('plated'));
      var eb = onEll(c, ax + lastOff, ay + lastOff), blk = new THREE.BoxGeometry(0.034, 0.0022, 0.016); blk.translate(0, 0.0011, 0); bins.add(stick(blk, eb, lastZ), dark);
      winRow(bins, eb, [[-0.011, lastZ], [0, lastZ], [0.011, lastZ]], B.windowSize, 0.0022);
      bins.flush(band);
      return seatOn(ax + top, ay + top);
    },
    // LysCo shell: one smooth moulded polymer half-shell in warm grey, an orange rim line down both edges, thinner collars at the
    // ends, a raised pad under the case, vent slots on the pinky side, the windows as a light strip on the thumb side
    shell: function (band, L, B) {
      var sb = WeaponKit.builder(), bins = new Bins(), ax = B.radius[0], ay = B.radius[1], c = caseAng();
      var len = B.to - B.from, zm = (B.from + B.to) / 2, t0 = c - B.cover / 2, t1 = c + B.cover / 2, slot = basic(0x060606, 1);
      sb.add('root', 'plastic', B.body, bandGeo(ax, ay, B.thick, len, 40, t0, t1), [0, 0, zm]);
      [B.from - B.collar / 2 + 0.0004, B.to + B.collar / 2 - 0.0004].forEach(function (z) { sb.add('root', 'plastic', B.collarColour, bandGeo(ax, ay, B.thick * 0.6, B.collar, 40, t0 + 0.1, t1 - 0.1), [0, 0, z]); });
      sb.add('root', 'plastic', B.body, bandGeo(ax + B.thick, ay + B.thick, B.pad, B.padLen, 20, c - B.padCover / 2, c + B.padCover / 2), [0, 0, B.padZ]);
      [t0, t1 - B.rimW].forEach(function (t) { sb.add('root', 'plastic', B.rim, bandGeo(ax + B.thick, ay + B.thick, B.rimT, len * 0.97, 2, t, t + B.rimW), [0, 0, zm]); });
      B.straps.forEach(function (z) { sb.add('root', 'glove', B.strap, bandGeo(ax - 0.0005, ay - 0.0005, B.thick * 0.7, B.strapW, 28), [0, 0, z]); });
      band.add(sb.build('shell'));
      var ev = onEll(c - B.ventAt, ax + B.thick, ay + B.thick);
      for (var v = 0; v < B.vents; v++) { var g = new THREE.BoxGeometry(0.014, 0.0006, 0.0032); g.translate(0, 0.0002, 0); bins.add(stick(g, ev, B.ventZ + v * 0.0085), slot); }
      var ew = onEll(c + B.winAt, ax + B.thick, ay + B.thick);
      winRow(bins, ew, B.windows.map(function (z) { return [0, z]; }), B.windowSize, 0.0012, 0.55);
      bins.flush(band);
      return seatOn(ax + B.thick + B.pad, ay + B.thick + B.pad);
    },
    // Salvage rig: a grained webbing sleeve, cinch straps with steel buckles, a bolted steel plate past the case with the windows,
    // a teal power cell on the thumb side and a cable from it to the case
    salvage: function (band, L, B) {
      var sb = WeaponKit.builder(), bins = new Bins(), ax = B.radius[0], ay = B.radius[1], c = caseAng(), st = phong(B.buckle, 0x8a8e92, 30), rub = phong(B.cable, 0x222222, 8);
      var len = B.to - B.from, zm = (B.from + B.to) / 2, r1 = B.thick, r2 = B.thick + B.strapT;
      sb.add('root', 'glove', B.sleeve, bandGeo(ax, ay, B.thick, len, 36), [0, 0, zm]);
      B.straps.forEach(function (s) {
        sb.add('root', 'glove', B.strap, bandGeo(ax + r1, ay + r1, B.strapT, B.strapW, 32), [0, 0, s[0]]);
        var bk = new THREE.BoxGeometry(0.012, 0.003, B.strapW + 0.003); bk.translate(0, 0.0015, 0); bins.add(stick(bk, onEll(c + s[1], ax + r2, ay + r2), s[0]), st);
        var tg = new THREE.BoxGeometry(0.016, 0.0012, B.strapW * 0.8); tg.translate(0.012, 0.0006, 0); bins.add(stick(tg, onEll(c + s[1], ax + r2, ay + r2), s[0]), phong(B.strap, 0x202020, 6));
      });
      var po = B.thick, pt0 = c - B.plateCover / 2, pt1 = c + B.plateCover / 2;
      sb.add('root', 'steel', B.plate, bandGeo(ax + po, ay + po, B.plateT, B.plateLen, 14, pt0, pt1), [0, 0, B.plateZ]);
      [[pt0 + 0.1, -1], [pt1 - 0.1, -1], [pt0 + 0.1, 1], [pt1 - 0.1, 1]].forEach(function (b) {
        var h = new THREE.CylinderGeometry(0.0021, 0.0021, 0.0014, 6); h.translate(0, 0.0007, 0); bins.add(stick(h, onEll(b[0], ax + po + B.plateT, ay + po + B.plateT), B.plateZ + b[1] * (B.plateLen / 2 - 0.006)), st);
      });
      winRow(bins, onEll(c, ax + po + B.plateT, ay + po + B.plateT), B.windows.map(function (z) { return [0, z]; }), B.windowSize, 0.0012);
      // the power cell lying along the forearm, metal caps; the cable from its wrist end round to the case's edge
      var cr = B.cell[0], ec = onEll(c + B.cellAt, ax + r1 + cr, ay + r1 + cr), cell = new THREE.CylinderGeometry(cr, cr, B.cell[1], 12); cell.rotateX(Math.PI / 2);
      sb = WeaponKit.builder(); sb.add('root', 'plastic', B.cellColour, cell, [ec.p[0], ec.p[1], B.cellZ]); band.add(sb.build('salvage-cell'));
      [-1, 1].forEach(function (k) { var cp = new THREE.CylinderGeometry(cr * 0.8, cr * 0.8, 0.004, 10); cp.rotateX(Math.PI / 2); cp.translate(ec.p[0], ec.p[1], B.cellZ + k * (B.cell[1] / 2 + 0.002)); bins.add(cp, st); });
      var pts = [], z0 = B.cellZ - B.cell[1] / 2 - 0.004;
      for (var i = 0; i <= 6; i++) { var f = i / 6, t = c + B.cellAt + (B.cableTo - B.cellAt) * f, rr = r1 + cr * (1 - f) + (B.thick + 0.004) * f + Math.sin(f * Math.PI) * 0.0015, e = onEll(t, ax + rr, ay + rr); pts.push(new THREE.Vector3(e.p[0], e.p[1], z0 + (B.cableZ - z0) * f)); }
      bins.add(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 16, B.cableR, 6, false), rub);
      bins.flush(band);
      var under = B.straps.filter(function (s) { return Math.abs(s[0]) < B.strapW / 2 + 0.001; }).length ? r2 : r1;
      return seatOn(ax + under, ay + under);
    },
    // Steel cuff: a short heavy steel ring at the wrist only, inset edge rings, the grained liner showing at both edges, a field
    // of hex grip studs on the back, a hinge on the pinky side, a latch on the thumb side, the windows beside the case
    compact: function (band, L, B) {
      var sb = WeaponKit.builder(), bins = new Bins(), ax = B.radius[0], ay = B.radius[1], c = caseAng(), dark = phong(B.dark, 0x4a4d50, 14);
      sb.add('root', 'glove', B.liner, bandGeo(ax - 0.001, ay - 0.001, 0.0016, B.width + 0.006, 36), [0, 0, B.z]);
      sb.add('root', 'steel', B.metal, bandGeo(ax, ay, B.thick, B.width, 40), [0, 0, B.z]);
      [-1, 1].forEach(function (k) { sb.add('root', 'steel', B.edge, bandGeo(ax + B.thick, ay + B.thick, 0.0009, 0.0032, 40), [0, 0, B.z + k * (B.width / 2 - 0.0035)]); });
      band.add(sb.build('compact'));
      var R = B.thick;
      for (var row = 0; row < B.hexRows; row++) {
        for (var i = 0; i < B.hexN; i++) {
          var t = c + (i + (row % 2) * 0.5) / B.hexN * Math.PI * 2; if (nearCase(t, B.skip)) continue;
          var hx = new THREE.CylinderGeometry(B.hex, B.hex, 0.0011, 6); hx.translate(0, 0.00055, 0);
          bins.add(stick(hx, onEll(t, ax + R, ay + R), B.z + (row - (B.hexRows - 1) / 2) * B.hexStep), dark);
        }
      }
      var eh = onEll(c - B.hingeAt, ax + R, ay + R);
      for (var k = 0; k < 4; k++) { var kn = new THREE.CylinderGeometry(0.0024, 0.0024, B.width / 4 - 0.0012, 8); kn.rotateX(Math.PI / 2); kn.translate(eh.p[0] + eh.n[0] * 0.0012, eh.p[1] + eh.n[1] * 0.0012, B.z - B.width / 2 + B.width / 8 + k * B.width / 4); bins.add(kn, k % 2 ? dark : phong(B.metal, 0x6a6e72, 22)); }
      var el = onEll(c + B.latchAt, ax + R, ay + R), lt = new THREE.BoxGeometry(0.008, 0.003, 0.02); lt.translate(0, 0.0015, 0); bins.add(stick(lt, el, B.z), dark);
      winRow(bins, onEll(c + B.winAt, ax + R, ay + R), B.windows.map(function (z) { return [0, B.z + z]; }), B.windowSize, 0.0012);
      bins.flush(band);
      return seatOn(ax + R, ay + R);
    }
  };
  function caseAng() { var n = caseDir(); return Math.atan2(n[1], n[0]); }
  // The state windows (shared material, so lights() drives every bracer): a dark frame and a glowing pane per [x along the
  // surface, z], stuck on the surface point e lifted by `lift`; stretch: the pane's length along z over its width
  function winRow(bins, e, list, size, lift, stretch) {
    var G = C().bracelets.gauntlet, win = winMat || (winMat = new THREE.MeshBasicMaterial({ color: G.window, transparent: true, opacity: G.windowGlow, toneMapped: false })), frame = phong(0x101113, 0x202020, 6), k = stretch || 1;
    list.forEach(function (w) {
      var f = new THREE.BoxGeometry(size * 1.35, 0.0012, size * 1.35 / k); f.translate(w[0], lift + 0.0006, 0); bins.add(stick(f, e, w[1]), frame);
      var p = new THREE.PlaneGeometry(size, size / k); p.rotateX(-Math.PI / 2); p.translate(w[0], lift + 0.0013, 0); bins.add(stick(p, e, w[1]), win);
    });
  }

  // ---- cases: each builds into the 'big' group (the back at y = -0.041) and returns where the face goes ----
  var CASES = {
    A: function (big, L) { // Military issue: chunky polymer, steel corner bumpers, two side buttons
      var K = WeaponKit, b = K.builder(), cy = -0.041;
      b.add('root', 'polymer', L.body, K.box(0.048, 0.015, 0.046, 0.004), [0, cy - 0.0075, 0]);
      [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(function (c) { b.add('root', 'steel', L.trim, K.box(0.011, 0.018, 0.011, 0.002), [c[0] * 0.022, cy - 0.008, c[1] * 0.021]); });
      b.add('root', 'steel', L.trim, K.cyl(0.0035, 0.006, 6), [0.0265, cy - 0.008, -0.008], [0, Math.PI / 2, 0]);
      b.add('root', 'steel', L.trim, K.cyl(0.0035, 0.006, 6), [0.0265, cy - 0.008, 0.008], [0, Math.PI / 2, 0]);
      b.add('root', 'polymer', 0x121411, K.box(0.04, 0.002, 0.034, 0.001), [0, cy - 0.0152, 0]);
      big.add(b.build('case'));
      return { y: cy - 0.0165, z: 0 };
    },
    B: function (big, L) { // LysCo line: slim rounded pale case, a thin dead-cyan line
      var K = WeaponKit, b = K.builder(), cy = -0.041;
      b.add('root', 'plastic', L.body, K.box(0.044, 0.009, 0.054, 0.005), [0, cy - 0.0045, 0]);
      b.add('root', 'paint', L.trim, K.box(0.036, 0.0015, 0.002, 0), [0, cy - 0.0092, 0.0245]);
      b.add('root', 'paint', 0x1a1c1d, K.box(0.037, 0.0015, 0.045, 0.001), [0, cy - 0.0092, -0.001]);
      big.add(b.build('case'));
      return { y: cy - 0.0102, z: 0 };
    },
    C: function (big, L, F) { // Clean line: a thin slab under one sheet of black glass, satin metal (less shiny, Laurent)
      var P = L.parts, cy = -0.041, cs = P.case, bins = new Bins();
      var metal = phong(L.metal, L.spec, L.shine), glass = phong(L.glass, L.glassSpec, L.glassShine), glow = basic(L.glow, L.glowOpacity);
      var body = slab(cs[0], cs[1], cs[2], cs[3], 0.0006); body.translate(0, cy, 0); bins.add(body, metal);
      var gl = slab(cs[0] - P.lip * 2, cs[1] - P.lip * 2, P.glass, Math.max(0.001, cs[3] - P.lip), 0.0004); gl.translate(0, cy - cs[2], 0); bins.add(gl, glass);
      var top = cy - cs[2] - P.glass - 0.0006;
      var fw = F.size[1] + P.glowGap * 2, fl = F.size[0] + P.glowGap * 2, lw = P.glowLine;
      [[0, -fl / 2, fw + lw, lw], [0, fl / 2, fw + lw, lw], [-fw / 2, 0, lw, fl], [fw / 2, 0, lw, fl]].forEach(function (e) {
        var m = new THREE.PlaneGeometry(e[2], e[3]); m.rotateX(Math.PI / 2); m.translate(e[0], top - 0.00005, e[1]); bins.add(m, glow);
      });
      P.buttons.forEach(function (z) { var b = new THREE.BoxGeometry(0.0022, cs[2] * 0.5, 0.008); b.translate(cs[0] / 2 + 0.0009, cy - cs[2] * 0.5, z); bins.add(b, metal); });
      bins.flush(big);
      if (L.sheen > 0) {
        var sheen = cmat('sheen' + L.sheen, function () {
          var c = document.createElement('canvas'); c.width = c.height = 128; var x = c.getContext('2d'), gr = x.createLinearGradient(0, 128, 128, 0);
          gr.addColorStop(0, 'rgba(255,255,255,0)'); gr.addColorStop(0.52, 'rgba(255,255,255,0)'); gr.addColorStop(0.6, 'rgba(255,255,255,0.55)'); gr.addColorStop(0.72, 'rgba(255,255,255,0.12)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
          x.fillStyle = gr; x.fillRect(0, 0, 128, 128);
          return new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(c), transparent: true, opacity: L.sheen, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false });
        });
        var sh = new THREE.Mesh(new THREE.PlaneGeometry(cs[0] - P.lip * 2, cs[1] - P.lip * 2), sheen); sh.rotation.x = Math.PI / 2; sh.position.y = top - 0.0003; sh.renderOrder = 3; big.add(sh);
      }
      return { y: top - 0.0001, z: 0 };
    },
    D: function (big, L, F) { // Field rig (Laurent's picture 1): chunky matte black, screws, crowns, two small round dials
      var P = L.parts, cy = -0.041, cs = P.case, bins = new Bins();
      var body = phong(L.body, 0x2a2b2d, 10), bez = phong(L.bezel, 0x3a3c3e, 16), steel = phong(L.screw, 0x8c9094, 30);
      var glass = phong(0x050607, 0x26292c, 30), ring = phong(L.ring, 0x7a7e82, 26), needle = basic(L.needle, 1), tick = basic(0xc8c2b4, 0.8);
      var g = slab(cs[0], cs[1], cs[2], cs[3], 0.0008); g.translate(0, cy, 0); bins.add(g, body);
      var top = cy - cs[2] - 0.0008; // the bevel stands out past the depth
      // raised frame round the screen
      var fz = P.faceZ, fw = F.size[1] + 0.004, fl = F.size[0] + 0.004, fr = 0.0022;
      [[0, fz - fl / 2, fw + fr * 2, fr], [0, fz + fl / 2, fw + fr * 2, fr], [-fw / 2, fz, fr, fl], [fw / 2, fz, fr, fl]].forEach(function (e) {
        var b = new THREE.BoxGeometry(e[2], 0.0016, e[3]); b.translate(e[0], top - 0.0008, e[1]); bins.add(b, bez);
      });
      var sg = new THREE.BoxGeometry(fw, 0.0004, fl); sg.translate(0, top - 0.0002, fz); bins.add(sg, glass);
      // two small dials toward the elbow: a metal ring, dark glass, a few ticks and a needle
      P.dials.forEach(function (d) {
        var rg = new THREE.CylinderGeometry(d[2] + 0.0014, d[2] + 0.0018, 0.0022, 16); rg.translate(d[0], top - 0.0011, d[1]); bins.add(rg, ring);
        var gd = new THREE.CylinderGeometry(d[2], d[2], 0.0004, 16); gd.translate(d[0], top - 0.0024, d[1]); bins.add(gd, glass);
        for (var i = 0; i < 8; i++) { var a = i / 8 * Math.PI * 2, tk = new THREE.BoxGeometry(0.0004, 0.0002, 0.0014); tk.rotateY(-a); tk.translate(d[0] + Math.sin(a) * d[2] * 0.78, top - 0.0027, d[1] + Math.cos(a) * d[2] * 0.78); bins.add(tk, tick); }
        var nd = new THREE.BoxGeometry(0.0005, 0.0002, d[2] * 0.85); nd.translate(0, 0, d[2] * 0.35); nd.rotateY(d[3]); nd.translate(d[0], top - 0.0029, d[1]); bins.add(nd, needle);
      });
      // screws: a head and a slot
      P.screws.forEach(function (s) {
        var h = new THREE.CylinderGeometry(0.0017, 0.0019, 0.0012, 10); h.translate(s[0], top - 0.0006, s[1]); bins.add(h, steel);
        var sl = new THREE.BoxGeometry(0.0026, 0.0003, 0.0004); sl.rotateY(s[2] || 0.6); sl.translate(s[0], top - 0.0013, s[1]); bins.add(sl, body);
      });
      // crowns on the sides, knurled
      P.crowns.forEach(function (k) {
        var cr = new THREE.CylinderGeometry(0.0028, 0.0028, 0.004, 12); cr.rotateZ(Math.PI / 2); cr.translate(k[0] * (cs[0] / 2 + 0.002), cy - cs[2] * 0.5, k[1]); bins.add(cr, steel);
      });
      bins.flush(big);
      return { y: top - 0.0007, z: fz }; // outside the screen glass
    }
  };

  function model(look, bracelet) {
    var A = look || C().look, L = C().looks[A] || C().looks.A, F = C().face;
    var br = bracelet || C().bracelet || L.bracelet || 'strap', Bd = C().bracelets[br] || {};
    var g = new THREE.Group(); g.name = 'watch'; g.userData.look = A; g.userData.bracelet = br;
    var band = new THREE.Group(); band.name = 'watch-strap'; g.add(band);
    var seat = (BRACELETS[br] || BRACELETS.strap)(band, L, Bd) || 0.041;
    var sc = C().scale || 1;
    var turn = new THREE.Group(); turn.rotation.z = C().around; g.add(turn); // around the forearm, toward the thumb
    var big = new THREE.Group(); big.scale.setScalar(sc); big.position.y = 0.041 * sc - seat; turn.add(big); // the case's back sits on the bracelet
    var at = (CASES[A] || CASES.A)(big, L, F);
    // the face: +x runs toward the fingers (-z), +y toward the thumb (+x), it looks out of the palm side (-y)
    var face = new THREE.Mesh(new THREE.PlaneGeometry(F.size[0], F.size[1]), new THREE.MeshBasicMaterial({ map: texture(), toneMapped: false }));
    face.material.color.setScalar(F.bright);
    face.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(V([0, 0, -1]), V([1, 0, 0]), V([0, -1, 0])));
    face.position.set(0, at.y, at.z || 0); face.renderOrder = 2;
    face.name = 'watchFace'; big.add(face);
    g.userData.face = face;
    return g;
  }
  function attach(hand) {
    var arm = hand.userData.parts && hand.userData.parts.arm; if (!arm) return;
    var w = model(); w.position.z = C().at; arm.add(w);
    watches.push({ hand: hand, group: w });
  }
  function rebuild() {
    watches.forEach(function (o) {
      var p = o.group.parent, mesh = null; if (!p) return;
      o.group.traverse(function (m) { if (!mesh && m.isMesh) mesh = m; });
      var layers = mesh ? mesh.layers.mask : null;
      p.remove(o.group);
      o.group = model(); o.group.position.z = C().at; p.add(o.group);
      if (layers !== null) o.group.traverse(function (m) { m.layers.mask = layers; });
      if (o.hand.userData.noDepth) o.group.traverse(function (m) { if (m.material) { m.material.depthTest = false; m.renderOrder = 10; } });
    });
  }
  function setLook(look) { C().look = look; rebuild(); }
  function setBracelet(b) { C().bracelet = b || null; rebuild(); } // null: the case's own bracelet. The Hub will set this later

  // ---- the raised arm ----
  function build(camera) {
    var WM = CONFIG.weaponModels, g = new THREE.Group(), hand = Hands.make('left'), P = hand.userData.parts, cu = C().curl;
    g.add(hand); hand.scale.setScalar(C().rigScale || 1);
    for (var i = 0; i < 4; i++) for (var j = 0; j < 3; j++) if (P['f' + i + '_' + j]) P['f' + i + '_' + j].rotation.x = cu[j];
    if (P.th0) { P.th0.rotation.set(-0.5, -0.3, 0); }
    var upper = WM.arms ? [Hands.upperArm(hand, g, true)] : [];
    g.traverse(function (o) { o.layers.set(WM.layer); });
    g.visible = false;
    camera.add(g);
    rig = { g: g, hand: hand, upper: upper, t: 0 };
    return rig;
  }
  // The hand's turn so its forearm (+z) runs along f and the face looks along F (camera space)
  var qA = new THREE.Quaternion(), qB = new THREE.Quaternion(), mA = new THREE.Matrix4(), mB = new THREE.Matrix4();
  function handQuat(f, F, out) {
    var a = C().around, n = V([Math.sin(a), -Math.cos(a), 0]), z = V([0, 0, 1]);
    mA.makeBasis(z, n, new THREE.Vector3().crossVectors(z, n));
    var b1 = f.clone().normalize(), b2 = F.clone().addScaledVector(b1, -F.dot(b1)).normalize();
    mB.makeBasis(b1, b2, new THREE.Vector3().crossVectors(b1, b2));
    return out.setFromRotationMatrix(mB.multiply(mA.transpose()));
  }

  function step(dt, a, ctx) {
    ctx = ctx || {};
    var down = !!a.watchDown, tap = !!a.watchTap, toggle = !!(window.Settings && Settings.get('watchToggle'));
    if (toggle) { if (tap) toggled = !toggled; held = toggled; }
    else held = down;
    if (ctx.blocked || ctx.dead) { toggled = false; if (held) waitRelease = true; } // R745: drops at once
    if (!down && !toggle) waitRelease = false;
    if (toggle && tap && !ctx.blocked) waitRelease = false;
    var want = ctx.force || (held && !waitRelease && !ctx.busy && !ctx.blocked && !ctx.dead);
    if (ctx.dead) want = false;
    var T = C().times;
    share += (want ? 1 : -1) * dt / (want ? T.up : T.down);
    share = Math.max(0, Math.min(1, share));
    holoK += ((ctx.holo ? 1 : 0) - holoK) * Math.min(1, dt * 8); // version B: the inventory pose
    // ctx.inv: what is open ('' = nothing): a new value (the inventory, or a container) starts the flicker, closing stops it
    var invNow = ctx.inv || '';
    if (invNow && invNow !== wasInv) flicker();
    else if (!invNow && flickT >= 0) { flickT = -1; flickK = 1; faceTint(1); }
    wasInv = invNow;
    stepFlicker(dt);
    return share;
  }
  // 2026-11-19 (Laurent): the face flickers like a screen waking up when the inventory opens (CONFIG.watch.flicker). Every
  // watch's face follows (their materials are tinted together); at the end it is back to face.bright
  function flicker() { var FL = C().flicker; if (!FL || FL.on === false) return; flickT = 0; flickStep = -1; }
  function faceTint(k) {
    var b = C().face.bright;
    watches.forEach(function (o) { var f = o.group.userData.face; if (f) f.material.color.setScalar(b * k); });
    uiTint(k);
  }
  // 2026-11-19 (Laurent): the inventory screen (CONFIG.watch.flicker.ui) flickers with the face, the same steps
  function uiTint(k) {
    var sel = (C().flicker || {}).ui, el = sel && typeof document !== 'undefined' ? document.querySelector(sel) : null;
    if (!el) return;
    if (k === 1) { el.style.opacity = ''; el.style.filter = ''; return; }
    var amt = (C().flicker || {}).uiAmount; k = 1 + (k - 1) * (typeof amt === 'number' ? amt : 1); // a share of the face's swing
    el.style.opacity = String(Math.min(1, k));
    el.style.filter = k > 1 ? 'brightness(' + k.toFixed(2) + ')' : '';
  }
  function stepFlicker(dt) {
    if (flickT < 0) return;
    var FL = C().flicker;
    flickT += dt || 0;
    if (flickT >= FL.time) { flickT = -1; flickK = 1; faceTint(1); return; }
    var n = Math.floor(flickT * FL.rate);
    if (n !== flickStep) { // a new brightness each step; steadier toward the end
      flickStep = n;
      var settle = flickT / FL.time, r = Math.random();
      flickK = r < FL.off * (1 - settle) ? 0.04 : FL.min + (FL.max - FL.min) * Math.random();
      flickK = flickK + (1 - flickK) * settle * settle;
      faceTint(flickK);
    }
  }
  var tmpQ = new THREE.Quaternion();
  function place(camera, dt) {
    if (!rig) return;
    rig.t += dt || 0;
    if (share <= 0) { rig.g.visible = false; return; }
    rig.g.visible = true;
    var k = smooth(share), L = C().low, Hh = C().high, b = Math.sin(rig.t * 1.7) * C().bob * k;
    var HO = C().holo, ha = V(Hh.at).lerp(V(HO.at), holoK), hf = V(Hh.forearm).normalize().lerp(V(HO.forearm).normalize(), holoK);
    var hF = Hh.face ? V(Hh.face).normalize() : ha.clone().negate().normalize(); // raised: the face looks at the eye
    var at = V(L.at).lerp(ha, k); at.y += b;
    var f = V(L.forearm).normalize().lerp(hf, k), F = V(L.face).normalize().lerp(hF, k);
    var q = handQuat(f, F, tmpQ);
    rig.hand.quaternion.copy(q);
    // the watch's centre is at 'at': the wrist sits C().at back along the forearm
    rig.hand.position.copy(at).addScaledVector(f.normalize(), -C().at * (C().rigScale || 1));
    Hands.updateArms(rig.upper, camera, 0);
  }
  function gunPose(id) {
    if (share <= 0) return null;
    var P = (CONFIG.anim.viewmodel.sprint.kind[id] || 'long') === 'pistol' ? C().gun.pistol : C().gun.long, k = smooth(share), o = [];
    for (var i = 0; i < 6; i++) o.push(P[i] * k);
    return o;
  }

  // Debug panel: inventory A / B (R741) and the watch look (R750)
  function bindDebug() {
    function $(id) { return document.getElementById(id); }
    function show() {
      if ($('dbgInvNow')) $('dbgInvNow').textContent = 'now ' + C().inventory;
      if ($('dbgWatchNow')) $('dbgWatchNow').textContent = 'now ' + C().look;
      if ($('dbgFaceNow')) $('dbgFaceNow').textContent = 'now ' + (faceStyle() || 'old') + ', ' + facePalette();
      if ($('dbgBrNow')) $('dbgBrNow').textContent = 'now ' + (C().bracelet ? C().bracelets[C().bracelet].name : "the case's own");
    }
    if ($('dbgInvA')) $('dbgInvA').onclick = function () { C().inventory = 'A'; show(); };
    if ($('dbgInvB')) $('dbgInvB').onclick = function () { C().inventory = 'B'; show(); };
    if ($('dbgWatchA')) $('dbgWatchA').onclick = function () { setLook('A'); show(); };
    if ($('dbgWatchB')) $('dbgWatchB').onclick = function () { setLook('B'); show(); };
    if ($('dbgWatchC')) $('dbgWatchC').onclick = function () { setLook('C'); show(); };
    if ($('dbgWatchD')) $('dbgWatchD').onclick = function () { setLook('D'); show(); };
    if ($('dbgFaceBtns') && window.WatchFace) { // 2026-11-21: the five revamp faces and the old one
      var fs = [''].concat(Object.keys(WatchFace.names));
      $('dbgFaceBtns').innerHTML = fs.map(function (s) { return '<button data-face="' + s + '">' + (s ? s + ' ' + WatchFace.names[s] : 'Old') + '</button>'; }).join('');
      Array.prototype.forEach.call($('dbgFaceBtns').querySelectorAll('button'), function (el) { el.onclick = function () { C().faceStyle = el.getAttribute('data-face'); faceDebug = true; faceKey = ''; draw(lastSt); show(); }; });
    }
    if ($('dbgFaceCol') && window.WatchFace) { // 2026-11-21: the watch face in any of the six UI palettes
      $('dbgFaceCol').innerHTML = WatchFace.palettes().map(function (k) { return '<button data-pal="' + k + '">' + k + '</button>'; }).join('');
      Array.prototype.forEach.call($('dbgFaceCol').querySelectorAll('button'), function (el) { el.onclick = function () { C().facePalette = el.getAttribute('data-pal'); palDebug = true; faceKey = ''; draw(lastSt); show(); }; });
    }
    if ($('dbgBrBtns')) {
      var names = [''].concat(Object.keys(BRACELETS));
      $('dbgBrBtns').innerHTML = names.map(function (b) { return '<button data-br="' + b + '">' + (b ? C().bracelets[b].name : "Case's own") + '</button>'; }).join('');
      Array.prototype.forEach.call($('dbgBrBtns').querySelectorAll('button'), function (el) { el.onclick = function () { setBracelet(el.getAttribute('data-br') || null); show(); }; });
    }
    show();
  }
  if (typeof document !== 'undefined') { if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', bindDebug); else bindDebug(); }

  return {
    attach: attach, build: build, step: step, place: place, model: model, setLook: setLook, setBracelet: setBracelet,
    bracelets: function () { return Object.keys(BRACELETS); }, cases: function () { return Object.keys(CASES); },
    share: function () { return share; }, gunPose: gunPose, draw: drawFrom, redraw: function () { faceKey = ''; if (lastSt) drawFrom(lastSt); else draw(null); },
    facePalette: facePalette, setColour: function (k) { if (typeof UiLook !== 'undefined' && UiLook.setColour) UiLook.setColour(k); faceKey = ''; draw(lastSt); }, // 2026-11-23: sets the one UI colour (inventory, Raid screen, watch) // the wardrobe's call
    faceStyle: faceStyle, setFace: function (s) { var sv = typeof Save !== 'undefined' && Save.current && Save.current(); if (sv) { (sv.wardrobe = sv.wardrobe || {}).watchFace = s || null; if (Save.write) Save.write(); } faceKey = ''; draw(lastSt); }, // the wardrobe's call
    texture: texture, reset: function () { share = 0; toggled = false; held = false; waitRelease = false; if (rig) rig.g.visible = false; wasInv = ''; if (flickT >= 0) { flickT = -1; flickK = 1; faceTint(1); } },
    up: function () { return share >= 1; },
    flicker: flicker, flickering: function () { return flickT >= 0; }, flickLevel: function () { return flickK; }, // 2026-11-19
    pose: function (s, h) { share = Math.max(0, Math.min(1, s)); holoK = h || 0; } // viewer / tests: set the raise share and the version B pose directly
  };
})();
