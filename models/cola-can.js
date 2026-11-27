// Epsis Cola (2026-11-21, Laurent): the logo and the can. Numbers and colours: CONFIG.cola.kinds.
// ColaCan.logo(g, cx, cy, h, k) draws the logo on a 2D canvas context, centred at (cx, cy), the big letters h px tall; k = a kind
//   ({ ink, dots: [red, teal] }). Logo: a big "E" and "Cola", a small "psis" where the dash of "E-Cola" would be, a magenta red dot
//   above "psis" and a teal dot below it [CLAUDE: dot placement].
// ColaCan.build(id) -> THREE.Group: a 330 ml can standing up, its bottom at the origin, logo faces +z and -z. userData: tab (the pull
//   tab's pivot, lift it with rotation.x > 0), hole (the dark opening, hidden until the tab pops), height, radius, top (Object3D at the
//   rim, on the hole side). Phong materials like the rest of the item kit; about 220 triangles.
var ColaCan = (function () {
  'use strict';
  var R = 0.033, H = 0.122, BODY0 = 0.009, BODY1 = 0.108; // m: a 330 ml can (66 mm across, 122 mm tall)
  var FONT = '"Arial Black", "Helvetica Neue", Arial, sans-serif';
  function kindOf(id) { return (CONFIG.cola && CONFIG.cola.kinds[id]) || { body: '#888888', ink: '#ffffff', dots: ['#c4123f', '#12a0a3'], word: '' }; }

  // 2026-11-21 (Laurent's sketch): a big fork-like "E" (a double-arched back, three long rounded prongs pointing right, the middle
  // one shortest, sharp notches between them), small capitals "PSIS" nestled after the prongs in the upper middle, the two dots in a
  // row along the top line above "PSIS" (red left, teal right [CLAUDE]), then "Cola": a heavy round "C" and a thin "ola".
  // Sizes are shares of h (the E's height), measured off the sketch. layout(h) -> the pieces' x positions and the total width.
  var LOGO_FONT = '"Helvetica Neue", Helvetica, Arial, sans-serif';
  function layout(g, h) {
    g.save(); g.font = '500 ' + (h * 0.25) + 'px ' + LOGO_FONT; var wP = g.measureText('PSIS').width;
    g.font = '400 ' + (h * 0.6) + 'px ' + LOGO_FONT; var wO = g.measureText('ola').width; g.restore();
    var xP = h * 0.98, xC = xP + wP + h * 0.16, xO = xC + h * 0.56;
    return { wP: wP, xP: xP, xC: xC, xO: xO, W: xO + wO };
  }
  function logoWidth(g, h) { return layout(g, h).W; }
  function bigE(g, x, y, h) { // the E in a box h tall from (x, y), about 0.95 h wide
    function P(u, v) { return [x + u * h, y + v * h]; }
    var t = 0.085, tips = [0.86, 0.62, 0.97], c = [0.1, 0.5, 0.9]; // t: the prong tips' radius (the prongs taper to it)
    g.beginPath();
    var a = P(0.4, 0.015); g.moveTo(a[0], a[1]);
    // top prong: along the top, round tip, back to the notch
    a = P(tips[0] - t, c[0] - t); g.lineTo(a[0], a[1]); a = P(tips[0] - t, c[0]); g.arc(a[0], a[1], t * h, -Math.PI / 2, Math.PI / 2);
    a = P(0.24, 0.33); g.lineTo(a[0], a[1]);
    a = P(tips[1] - t, c[1] - t); g.lineTo(a[0], a[1]); a = P(tips[1] - t, c[1]); g.arc(a[0], a[1], t * h, -Math.PI / 2, Math.PI / 2);
    a = P(0.24, 0.67); g.lineTo(a[0], a[1]);
    a = P(tips[2] - t, c[2] - t); g.lineTo(a[0], a[1]); a = P(tips[2] - t, c[2]); g.arc(a[0], a[1], t * h, -Math.PI / 2, Math.PI / 2);
    a = P(0.4, 0.985); g.lineTo(a[0], a[1]);
    // the back: two humps with a dip at the middle prong
    var b1 = P(0.0, 1.02), b2 = P(-0.05, 0.6), b3 = P(0.09, 0.5); g.bezierCurveTo(b1[0], b1[1], b2[0], b2[1], b3[0], b3[1]);
    b1 = P(-0.05, 0.4); b2 = P(0.0, -0.02); b3 = P(0.4, 0.015); g.bezierCurveTo(b1[0], b1[1], b2[0], b2[1], b3[0], b3[1]);
    g.closePath(); g.fill();
  }
  function logo(g, cx, cy, h, k) {
    var L = layout(g, h), x = cx - L.W / 2, y = cy - h / 2;
    g.save(); g.fillStyle = k.ink; g.strokeStyle = k.ink; g.textAlign = 'left'; g.textBaseline = 'alphabetic';
    bigE(g, x, y, h);
    g.font = '500 ' + (h * 0.25) + 'px ' + LOGO_FONT; g.fillText('PSIS', x + L.xP, y + h * 0.5);         // R1059: smaller (cap top about 0.32 h, baseline 0.5 h)
    var dr = h * 0.095; // R1059: bigger dots
    [[k.dots[0], 0.3], [k.dots[1], 0.82]].forEach(function (d) { // along the top line, over the second half of PSIS
      g.fillStyle = d[0]; g.beginPath(); g.arc(x + L.xP + L.wP * d[1], y + h * 0.13, dr, 0, Math.PI * 2); g.fill();
    });
    g.fillStyle = k.ink;
    g.lineWidth = h * 0.13; g.lineCap = 'round'; g.beginPath(); g.arc(x + L.xC + h * 0.24, y + h * 0.38, h * 0.27, 0.27 * Math.PI, 1.73 * Math.PI); g.stroke(); // the heavy C
    g.font = '400 ' + (h * 0.6) + 'px ' + LOGO_FONT; g.fillText('ola', x + L.xO, y + h * 0.62);
    g.restore();
    return L.W;
  }
  // The label wrapped round the can: the body colour, the logo twice (front and back), the kind's word (DIET, SUPER) under each
  var texCache = {}, IMGS = {}; // the label images start decoding when this file loads, so they are ready before any can is drawn
  if (typeof COLA_LABELS !== 'undefined') Object.keys(COLA_LABELS).forEach(function (id) { var im = new Image(); im.src = COLA_LABELS[id]; IMGS[id] = im; });
  // The band font (CONFIG.cola.band.font family 'Cola Band'): loaded from the embedded data, then every label is painted again
  var repaints = {};
  if (typeof COLA_FONT !== 'undefined' && typeof FontFace !== 'undefined') {
    // 2026-11-26: the family is 'Cola Band' (Archivo, open licence, variable weight and width; see make-labels.sh)
    try { new FontFace('Cola Band', 'url(' + COLA_FONT + ')', { weight: '100 900', stretch: '62.5% 125%' }).load().then(function (f) { document.fonts.add(f); Object.keys(repaints).forEach(function (k) { repaints[k](); }); }); } catch (e) { /* the fallback font stays */ }
  }
  function labelTex(id) {
    if (texCache[id]) return texCache[id];
    var k = kindOf(id), cv = document.createElement('canvas'), w = 2048, hh = 978; cv.width = w; cv.height = hh; // 2.094 : 1, the printed band
    var g = cv.getContext('2d');
    g.fillStyle = k.body; g.fillRect(0, 0, w, hh);
    var t = new THREE.CanvasTexture(cv); t.anisotropy = 4; t.minFilter = THREE.LinearMipmapLinearFilter;
    var img = IMGS[id];
    if (img) { // 2026-11-21: Laurent's label image (textures/cola/<id>.jpg) wrapped once round the can at its own proportions
      var paint = function () { paintImage(g, img, w, hh, id); paintBand(g, k, w, hh); t.needsUpdate = true; }; repaints[id] = paint;
      if (img.complete && img.naturalWidth) paint(); else img.addEventListener('load', paint);
    } else { paintDrawn(g, k, w, hh); paintBand(g, k, w, hh); }
    return (texCache[id] = t);
  }
  // The image spans the whole way round (its middle at u 0.25, the side facing you in the hand; its two ends meet at the back),
  // as tall as its proportions allow, centred; the bands above and below take its own background colour (a corner pixel).
  function paintImage(g, img, w, hh, id) {
    var s = document.createElement('canvas'); s.width = 1; s.height = 1; var sg = s.getContext('2d'); sg.drawImage(img, 1, 1, 1, 1, 0, 0, 1, 1);
    var px = sg.getImageData(0, 0, 1, 1).data;
    g.fillStyle = 'rgb(' + px[0] + ',' + px[1] + ',' + px[2] + ')'; g.fillRect(0, 0, w, hh); setColour(id, 'rgb(' + px[0] + ',' + px[1] + ',' + px[2] + ')');
    var ih = Math.min(hh, w * img.height / img.width), y = (hh - ih) / 2;
    g.imageSmoothingEnabled = true; g.imageSmoothingQuality = 'high';
    g.drawImage(img, -w * 0.25, y, w, ih); g.drawImage(img, w * 0.75, y, w, ih); // wrapped: its right end runs on past the seam
  }
  // 2026-11-21 (Laurent, after the Coca-Cola Zero can's printed rim): brutalist repeated text round the band above the label,
  // "RED - RED - RED - ..." (the kind's `band` word, CONFIG.cola.kinds; the style in CONFIG.cola.band). Heavy condensed capitals in
  // the kind's bandInk (the ink of Laurent's label images), the unit stretched so a whole number of repeats fits the way round and
  // the seam is invisible.
  function paintBand(g, k, w, hh) {
    var B = CONFIG.cola.band, word = k.band; if (!word || !B) return;
    var unit = word + B.sep, bh = hh * B.share, size = bh * B.size, ys = [].concat(B.y);
    g.save(); g.fillStyle = k.bandInk || k.ink; g.textBaseline = 'middle'; g.textAlign = 'left';
    g.font = B.weight + ' ' + size + 'px ' + B.font;
    if ('fontStretch' in g) g.fontStretch = B.stretch || 'normal'; // 2026-11-26: Archivo's width axis (expanded = 125%)
    var uw = g.measureText(unit).width, n = Math.max(1, Math.round(w / uw)), sx = w / (n * uw);
    ys.forEach(function (y) { for (var i = 0; i < n; i++) { g.save(); g.translate(i * uw * sx, hh * y); g.scale(sx, 1); g.fillText(unit, 0, 0); g.restore(); } });
    g.restore();
  }
  function paintDrawn(g, k, w, hh) { // no image for this kind: the drawn logo, twice
    [0.25, 0.75].forEach(function (u) {
      var cx = u * w, cy = hh * (k.word ? 0.46 : 0.5);
      var h = Math.min(hh * 0.3, 100 * (w * 0.36) / logoWidth(g, 100));
      logo(g, cx, cy, h, k);
      if (k.word) { g.fillStyle = k.ink; g.font = '900 ' + Math.round(h * 0.34) + 'px ' + FONT; g.textAlign = 'center'; g.fillText(k.word, cx, cy + h * 0.95); }
    });
  }
  var matCache = {};
  function mat(key, make) { return matCache[key] || (matCache[key] = make()); }
  // 2026-11-21 (Laurent: "make the entire cans the colour of their label, so no gray"): the bottom, shoulder, rim, lid, tab and cap are all
  // painted the label's colour. tints[id] holds that colour (the kind's body colour, then the corner colour of Laurent's label image once
  // it has loaded) and the materials and the cap texture that follow it.
  var tints = {};
  function tintOf(id) { return tints[id] || (tints[id] = { col: new THREE.Color(kindOf(id).body), mats: [], redraw: [] }); }
  function paintedMat(id, f, spec, shine) { // a Phong material in the label colour times f
    var T = tintOf(id), m = new THREE.MeshPhongMaterial({ color: T.col.clone().multiplyScalar(f), specular: spec, shininess: shine, side: THREE.DoubleSide });
    T.mats.push({ m: m, f: f }); return m;
  }
  function setColour(id, css) {
    var T = tintOf(id); T.col.set(css);
    T.mats.forEach(function (e) { e.m.color.copy(T.col).multiplyScalar(e.f); });
    T.redraw.forEach(function (fn) { fn(); });
  }
  function metal(id) { return mat('metal:' + id, function () { return paintedMat(id, 1, 0x444444, 50); }); }
  function alu() { return mat('alu', function () { return new THREE.MeshPhongMaterial({ color: 0xb9bdc2, specular: 0x666666, shininess: 60 }); }); }
  function dark() { return mat('dark', function () { return new THREE.MeshBasicMaterial({ color: 0x050505 }); }); }

  function build(id) {
    var g = new THREE.Group(); g.name = 'epsis-' + id;
    // the printed body: an open tube, the label's u = 0 at +z (CylinderGeometry), so the logos (u 0.25, 0.75) face +x and -x;
    // turned a quarter so they face +z and -z
    var bg = new THREE.CylinderGeometry(R, R, BODY1 - BODY0, 20, 1, true); bg.translate(0, (BODY0 + BODY1) / 2, 0); bg.rotateY(-Math.PI / 2);
    var bm = mat('body:' + id, function () { return new THREE.MeshPhongMaterial({ map: labelTex(id), specular: 0x555555, shininess: 45 }); });
    var body = new THREE.Mesh(bg, bm); body.name = 'label'; g.add(body);
    // the bottom taper and the shoulder up to the neck, bare aluminium
    var bot = new THREE.CylinderGeometry(R, R * 0.8, BODY0, 20, 1, true); bot.translate(0, BODY0 / 2, 0); g.add(new THREE.Mesh(bot, metal(id)));
    var base = new THREE.CircleGeometry(R * 0.8, 16); base.rotateX(Math.PI / 2); g.add(new THREE.Mesh(base, metal(id)));
    var sh = new THREE.CylinderGeometry(R * 0.86, R, 0.0095, 20, 1, true); sh.translate(0, BODY1 + 0.00475, 0); g.add(new THREE.Mesh(sh, metal(id)));
    var rimY = BODY1 + 0.0095 + 0.002;
    var rim = new THREE.TorusGeometry(R * 0.86, 0.0018, 4, 20); rim.rotateX(Math.PI / 2); rim.translate(0, rimY, 0); g.add(new THREE.Mesh(rim, metal(id)));
    var lidY = rimY - 0.0025;
    var lid = new THREE.CircleGeometry(R * 0.85, 18); lid.rotateX(-Math.PI / 2); lid.translate(0, lidY, 0); g.add(new THREE.Mesh(lid, metal(id)));
    // the opening on the +z side (toward the drinker), hidden until the tab pops
    var hg = new THREE.CircleGeometry(0.0075, 10); hg.rotateX(-Math.PI / 2); hg.scale(1, 1, 0.62); hg.translate(0, lidY + 0.0004, R * 0.5);
    var hole = new THREE.Mesh(hg, dark()); hole.visible = false; g.add(hole);
    // the pull tab: riveted at the middle, its ring end toward -z; tab.rotation.x > 0 lifts the ring
    var tab = new THREE.Group(); tab.position.set(0, lidY + 0.0008, 0.002); g.add(tab);
    var tm = metal(id);
    var nose = new THREE.BoxGeometry(0.009, 0.0012, 0.009); nose.translate(0, 0, 0.004); tab.add(new THREE.Mesh(nose, tm));
    var ring = new THREE.TorusGeometry(0.0055, 0.0013, 3, 10); ring.rotateX(Math.PI / 2); ring.scale(1, 1, 1.25); ring.translate(0, 0, -0.008); tab.add(new THREE.Mesh(ring, tm));
    var rivet = new THREE.CylinderGeometry(0.0018, 0.0018, 0.0016, 6); tab.add(new THREE.Mesh(rivet, tm));
    var top = new THREE.Object3D(); top.position.set(0, rimY, R * 0.62); g.add(top);
    g.userData = { tab: tab, hole: hole, height: H, radius: R, top: top, kind: id, style: 'A' };
    if (CONFIG.cola && CONFIG.cola.open === 'B') twistTop(g, lidY, tab, hole, id);
    return g;
  }
  // Variation B (2026-11-21, Laurent: "cans now open by twisting the top part", after a Thermos lid): no pull tab. A dark polymer cap
  // sits on the lid and turns about the can's axis; it has a slot cut in it. Closed, the slot is CONFIG.cola.twist.deg degrees round
  // from the drinking hole (the dark opening at +z, toward the drinker's mouth) and the solid cap covers the hole; twisted the whole
  // way, the slot sits over it. userData.twist is the cap's pivot (rotation.y 0 closed, userData.twistOpen open), userData.style 'B'.
  // Polished top (second pass, same day): a bevelled disc with a stepped lip, two fine-ribbed arc panels either side of a raised grip
  // bar with the brand on it, a raised rounded rim round the drinking slot, an OPEN arrow and a ring of knurls, all painted on one
  // canvas for the top face (capTex) and built as a bevelled extrusion.
  var capTexCache = {};
  function capTex(id, slotA, rr) {
    if (capTexCache[id]) return capTexCache[id];
    var N = 1024, cv = document.createElement('canvas'); cv.width = cv.height = N; var g = cv.getContext('2d'), c = N / 2, S = N / (2 * R * 0.86); // S px per metre
    function P(x, y) { return [c + x * S, c - y * S]; } // shape (x, y) -> canvas
    var tx = new THREE.CanvasTexture(cv); tx.anisotropy = 4; tx.minFilter = THREE.LinearMipmapLinearFilter;
    tx.repeat.set(1 / (2 * R * 0.86), 1 / (2 * R * 0.86)); tx.offset.set(0.5, 0.5); // ExtrudeGeometry's UVs are the shape's own x, y
    function draw() {
      var T = tintOf(id), base = T.col, ink = new THREE.Color(kindOf(id).bandInk || '#111111');
      function mix(c2, t) { return base.clone().lerp(c2 instanceof THREE.Color ? c2 : new THREE.Color(c2), t).getStyle(); }
      g.clearRect(0, 0, N, N);
      g.fillStyle = mix('#000000', 0); g.fillRect(0, 0, N, N);
      g.save(); g.beginPath(); g.arc(c, c, R * 0.86 * S, 0, Math.PI * 2); g.clip();
      // outer lip: a stepped ring
      g.strokeStyle = mix(ink, 0.1); g.lineWidth = 0.0032 * S; g.beginPath(); g.arc(c, c, R * 0.86 * S - 0.0016 * S, 0, Math.PI * 2); g.stroke();
      g.strokeStyle = mix('#000000', 0.4); g.lineWidth = 0.0009 * S; g.beginPath(); g.arc(c, c, R * 0.86 * S - 0.0042 * S, 0, Math.PI * 2); g.stroke();
      // two ribbed arc panels (sunk, darker) with fine diagonal lines, either side of the grip bar, which runs across the middle
      var rp = R * 0.86 - 0.0058, bar = 0.0062;
      [1, -1].forEach(function (sg) {
        g.save(); g.beginPath();
        g.rect(c - rp * S, sg > 0 ? c - rp * S : c + (bar + 0.0016) * S, 2 * rp * S, (rp - bar - 0.0016) * S);
        g.clip(); g.beginPath(); g.arc(c, c, rp * S, 0, Math.PI * 2); g.clip();
        g.fillStyle = mix('#000000', 0.32); g.fillRect(0, 0, N, N);
        g.strokeStyle = mix(ink, 0.22); g.lineWidth = 0.00065 * S;
        for (var x = -rp * 2; x < rp * 2; x += 0.0019) { var p0 = P(x, -rp), p1 = P(x + rp * 1.2, rp); g.beginPath(); g.moveTo(p0[0], p0[1]); g.lineTo(p1[0], p1[1]); g.stroke(); }
        g.restore();
        g.strokeStyle = mix('#000000', 0.4); g.lineWidth = 0.0008 * S; g.beginPath(); g.arc(c, c, rp * S, sg > 0 ? Math.PI * 1.05 : Math.PI * 0.05, sg > 0 ? Math.PI * 1.95 : Math.PI * 0.95); g.stroke();
      });
      // the grip bar: a raised band with a thin edge line and the brand
      g.fillStyle = mix(ink, 0.08); g.fillRect(c - rp * S, c - bar * S, 2 * rp * S, 2 * bar * S);
      g.strokeStyle = mix('#000000', 0.4); g.lineWidth = 0.0008 * S; g.strokeRect(c - rp * S, c - bar * S, 2 * rp * S, 2 * bar * S);
      g.fillStyle = ink.getStyle(); g.font = '700 ' + (0.0072 * S) + 'px "Helvetica Neue", Arial, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
      g.save(); g.translate(c, c); g.fillText('EPSIS', 0, 0.0003 * S); g.restore();
      g.restore();
      // the OPEN arrow on the lip, pointing toward the slot (the way the cap turns)
      g.save(); g.fillStyle = ink.getStyle();
      var a0 = slotA - 0.8, aR = R * 0.86 - 0.0028;
      var ax = P(aR * Math.sin(a0), -aR * Math.cos(a0)), dir = [Math.cos(a0), -Math.sin(a0)], nrm = [-dir[1], dir[0]], z = 0.0034 * S;
      g.beginPath(); g.moveTo(ax[0] + dir[0] * z * 1.2, ax[1] + dir[1] * z * 1.2); g.lineTo(ax[0] - dir[0] * z * 0.6 + nrm[0] * z, ax[1] - dir[1] * z * 0.6 + nrm[1] * z); g.lineTo(ax[0] - dir[0] * z * 0.6 - nrm[0] * z, ax[1] - dir[1] * z * 0.6 - nrm[1] * z); g.closePath(); g.fill();
      g.restore();
      // knurl ticks round the edge
      g.strokeStyle = mix(ink, 0.3); g.lineWidth = 0.0007 * S;
      for (var i = 0; i < 72; i++) { var t = i / 72 * Math.PI * 2, r0 = R * 0.86 - 0.0007, r1 = R * 0.86 - 0.0013; g.beginPath(); g.moveTo(c + Math.sin(t) * r0 * S, c - Math.cos(t) * r0 * S); g.lineTo(c + Math.sin(t) * r1 * S, c - Math.cos(t) * r1 * S); g.stroke(); }
      tx.needsUpdate = true;
    }
    tintOf(id).redraw.push(draw); draw();
    return (capTexCache[id] = tx);
  }
  function twistTop(g, lidY, tab, hole, id) {
    var T = CONFIG.cola.twist, a = -T.deg * Math.PI / 180, rr = R * 0.5, Rc = R * 0.86;
    tab.visible = false; hole.visible = true; // the hole is always there, under the cap
    var pv = new THREE.Group(); pv.position.y = lidY + 0.0006; g.add(pv);
    var sx = rr * Math.sin(a), sy = -rr * Math.cos(a), slx = 0.0108, sly = 0.0079;
    var sh = new THREE.Shape(); sh.absarc(0, 0, Rc, 0, Math.PI * 2, false);
    var sl = new THREE.Path(); sl.absellipse(sx, sy, slx, sly, 0, Math.PI * 2, true, 0); sh.holes.push(sl);
    var eg = new THREE.ExtrudeGeometry(sh, { depth: 0.0022, bevelEnabled: true, bevelThickness: 0.0004, bevelSize: 0.0004, bevelSegments: 1, curveSegments: 28 });
    eg.rotateX(-Math.PI / 2); // the shape's y becomes -z, its extrusion (depth) goes up
    var top = new THREE.MeshPhongMaterial({ map: capTex(id, a, rr), specular: 0x222222, shininess: 30 }), side = mat('capSide:' + id, function () { return paintedMat(id, 0.8, 0x333333, 40); });
    pv.add(new THREE.Mesh(eg, [top, side]));
    // a raised, rounded lip round the drinking slot, with a lighter edge, so the opening reads as a proper spout
    var lp = new THREE.Shape(); lp.absellipse(sx, sy, slx + 0.0022, sly + 0.0022, 0, Math.PI * 2, false, 0);
    var lh = new THREE.Path(); lh.absellipse(sx, sy, slx, sly, 0, Math.PI * 2, true, 0); lp.holes.push(lh);
    var lg = new THREE.ExtrudeGeometry(lp, { depth: 0.0011, bevelEnabled: true, bevelThickness: 0.0006, bevelSize: 0.0006, bevelSegments: 2, curveSegments: 24 });
    lg.rotateX(-Math.PI / 2); lg.translate(0, 0.0026, 0);
    pv.add(new THREE.Mesh(lg, mat('capLip:' + id, function () { return paintedMat(id, 0.9, 0x333333, 35); })));
    // knurls on the cap's side, so the turn shows from the side too
    var kn = new THREE.BoxGeometry(0.0026, 0.0017, 0.0012);
    for (var i = 0; i < 36; i++) { var m = new THREE.Mesh(kn, side), t = i / 36 * Math.PI * 2; m.position.set(Math.sin(t) * Rc, 0.0011, Math.cos(t) * Rc); m.rotation.y = t; pv.add(m); }
    g.userData.twist = pv; g.userData.twistOpen = -a; g.userData.style = 'B';
  }
  return { logo: logo, logoWidth: logoWidth, build: build, labelTex: labelTex, kind: kindOf, size: { r: R, h: H } };
})();
