// HomeyLook (2026-11-22, Laurent: "Let's make the homey props"). The HUB's missing homey props (hub-walk-plan.md W3:
// "sofa, armchair, rug, floor lamp, low table, CRT set, picture frame, wall shelf"; R1185 "make it feel homey, this is the
// player's only safe space"). Three looks each to pick from, Claude's proposal from Laurent's HUB pictures (sketches/hub/
// hub-ref-6.jpg most of all: rust upholstery on chrome tube frames, a shag rug, a cone-shade lamp, a boxy CRT; refs 2, 3,
// 10, 12 for the repurposed ship pieces). No wood: steel, chrome, vinyl, fabric, bakelite, glass, rubber.
//   sofa      A lounge sofa (ref 6)     B crew bench sofa (padded ship bench)   C salvaged shuttle seats on a rail
//   armchair  A lounge armchair (ref 6) B swivel pilot chair on a pedestal      C sling chair on a tube frame
//   rug       A shag rug (ref 6)        B woven pattern rug with fringes        C patched mats and blankets
//   floorLamp A cone shade on a chrome stem (ref 6)  B caged work lamp on a tripod  C torchiere bowl on a tall stem
//   lowTable  A chrome and smoked glass  B footlocker trunk                     C two hard cases under a deck plate
//   crtSet    A console TV on splayed legs  B monitor on a steel cart           C portable set on stacked cases
//   pictureFrame (wall) A thin steel frame  B bakelite frame  C photo behind a bolted clear plate
//   wallShelf (wall)    A plate on two brackets  B two tiers with retaining bars  C cubby box, three niches
// Which look: def.look ('A', 'B', 'C'), else CONFIG.propModels.homeyLook[type]. Origin at the floor (wall pieces: at their
// bottom, y from CONFIG.propModels.defaultY), front = +z, sized from the footprint, as in bed-look.js. Pictures are
// placeholders ("PICTURE") until Laurent gives the images, like the posters. The lamp's shade glows; the real light is the
// HUB's lamp kit (CONFIG.hubWalk.lamps), not this prop. Colours: CONFIG.propModels.colours (homey block) [CLAUDE].
(function () {
  if (typeof PropLook === 'undefined' || !PropLook.define) return;
  var PI = Math.PI, K = PropLook.kit, C = K.C, bx = K.bx, cylY = K.cylY, cylX = K.cylX, cylZ = K.cylZ, torus = K.torus;
  function coneY(rBot, rTop, h, n) { var g = WeaponKit.cyl(rBot, h, n || 10, rTop); g.rotateX(PI / 2); return g; } // upright, rTop at the top
  function seedOf(def) { var s = 0; String((def && def.id) || '').split('').forEach(function (ch) { s = (s * 31 + ch.charCodeAt(0)) % 997; }); return s; }
  function lookOf(def, type) { var P = (CONFIG.propModels && CONFIG.propModels.homeyLook) || {}; return String((def && def.look) || P[type] || 'A').toUpperCase().charAt(0); }
  function after(fns) { return function (model) { fns.forEach(function (f) { f(model); }); }; }

  // ---------- textures ----------
  function shagTex(col) { // long pile: dark and light flecks on the base colour
    return K.canvasTex('shag' + col, 64, 64, function (x, w, h) {
      var r = K.seeded(11); x.fillStyle = K.hex(col); x.fillRect(0, 0, w, h);
      for (var i = 0; i < 900; i++) { var v = r(); x.fillStyle = v > 0.5 ? 'rgba(255,230,200,0.10)' : 'rgba(0,0,0,0.22)'; x.fillRect(Math.floor(r() * w), Math.floor(r() * h), 1, 2 + Math.floor(r() * 2)); }
    });
  }
  function weaveTex() { // geometric triangles and diamonds, the cushion pattern of ref 6 (rust, cream, brown, mustard)
    return K.canvasTex('weave', 64, 96, function (x, w, h) {
      var P = ['#7a3a22', '#cdb98e', '#4a2e20', '#9c7a34'];
      x.fillStyle = P[0]; x.fillRect(0, 0, w, h);
      x.fillStyle = P[2]; x.fillRect(3, 3, w - 6, h - 6); x.fillStyle = P[0]; x.fillRect(6, 6, w - 12, h - 12);
      for (var j = 0; j < 4; j++) for (var i = 0; i < 2; i++) {
        var cx = 18 + i * 28, cy = 16 + j * 21;
        x.fillStyle = P[(i + j) % 2 ? 1 : 3]; x.beginPath(); x.moveTo(cx, cy - 9); x.lineTo(cx + 10, cy); x.lineTo(cx, cy + 9); x.lineTo(cx - 10, cy); x.closePath(); x.fill();
        x.fillStyle = P[2]; x.beginPath(); x.moveTo(cx, cy - 4); x.lineTo(cx + 4, cy); x.lineTo(cx, cy + 4); x.lineTo(cx - 4, cy); x.closePath(); x.fill();
      }
      var r = K.seeded(5); x.fillStyle = 'rgba(0,0,0,0.18)'; for (var k = 0; k < 400; k++) x.fillRect(Math.floor(r() * w), Math.floor(r() * h), 1, 1); // wear
    });
  }
  function crtTex(seed) { // a lit screen: warm green glow, scanlines, a soft test card
    return K.canvasTex('crt' + seed, 64, 48, function (x, w, h) {
      var r = K.seeded(seed + 3); x.fillStyle = '#0c1a12'; x.fillRect(0, 0, w, h);
      x.fillStyle = '#2f7a4a'; x.fillRect(6, 6, w - 12, h - 12); x.fillStyle = '#0c1a12'; x.fillRect(10, 10, w - 20, h - 20);
      x.fillStyle = '#5fd08a'; for (var i = 0; i < 5; i++) x.fillRect(14, 14 + i * 4, 8 + Math.floor(r() * 26), 2);
      x.fillStyle = 'rgba(0,0,0,0.35)'; for (var y = 0; y < h; y += 2) x.fillRect(0, y, w, 1);
      var g = x.createRadialGradient(w / 2, h / 2, 4, w / 2, h / 2, w * 0.7); g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1, 'rgba(0,0,0,0.6)'); x.fillStyle = g; x.fillRect(0, 0, w, h);
    });
  }
  function pictureTex(v) { // placeholder until Laurent gives the picture (as the posters)
    return K.canvasTex('picture' + v, 64, 48, function (x, w, h) {
      x.fillStyle = '#b9ad94'; x.fillRect(0, 0, w, h);
      x.fillStyle = '#8f846c'; x.fillRect(4, 26, w - 8, h - 30); x.beginPath(); x.arc(20, 18, 7, 0, 7); x.fill();
      x.fillStyle = '#3a342a'; x.font = 'bold 9px Verdana, sans-serif'; x.textAlign = 'center'; x.fillText('PICTURE' + (v ? ' ' + v : ''), w / 2, h - 7);
      var r = K.seeded(21); x.fillStyle = 'rgba(60,40,20,0.2)'; for (var i = 0; i < 160; i++) x.fillRect(Math.floor(r() * w), Math.floor(r() * h), 1, 1);
    });
  }
  // a glowing flat face (lamp mouths, screens): unlit so it reads lit in any room
  function glowFace(tex, col, w, h, pos, rot) { return function (model) { K.face(model, tex, col, w, h, pos, rot, false); }; }
  function litFace(tex, w, h, pos, rot) { return function (model) { var m = K.face(model, tex, null, w, h, pos, rot, true); m.receiveShadow = true; }; }
  var DISC = null; function discTex() { return DISC || (DISC = K.canvasTex('lampDisc', 32, 32, function (x, w, h) { var g = x.createRadialGradient(16, 16, 1, 16, 16, 16); g.addColorStop(0, '#fff3dc'); g.addColorStop(0.6, '#ffc27a'); g.addColorStop(1, 'rgba(255,170,90,0)'); x.fillStyle = g; x.fillRect(0, 0, w, h); })); }

  // ---------- shared pieces ----------
  function tube(b, col, a, z, r) { // a straight chrome tube from point a to point z ([x, y, z])
    var dx = z[0] - a[0], dy = z[1] - a[1], dz = z[2] - a[2], len = Math.sqrt(dx * dx + dy * dy + dz * dz);
    var g = cylY(r || 0.016, len, 6), m = new THREE.Matrix4().lookAt(new THREE.Vector3(), new THREE.Vector3(dx, dy, dz), new THREE.Vector3(Math.abs(dy) > len * 0.99 ? 1 : 0, Math.abs(dy) > len * 0.99 ? 0 : 1, 0));
    g.rotateX(PI / 2); g.applyMatrix4(m); // the cylinder's axis to the direction
    b.add('root', 'steel', C(col || 'chrome'), g, [(a[0] + z[0]) / 2, (a[1] + z[1]) / 2, (a[2] + z[2]) / 2]);
  }
  // Ref 6 lounge piece: upholstered base, n seat cushions, back, padded arms, chrome sled runners outside the arms
  function lounge(b, W, H, D, n, seed, pillows) {
    var armW = Math.min(0.15, W * 0.16), seatY = Math.min(0.44, H * 0.52), baseY = 0.08, backD = Math.min(0.24, D * 0.28), armH = Math.min(0.62, H * 0.75);
    b.add('root', 'cloth', C('upholRust'), bx(W - 2 * armW, seatY - 0.16 - baseY, D - 0.1, 0.02), [0, baseY + (seatY - 0.16 - baseY) / 2, 0]); // base
    var cw = (W - 2 * armW) / n;
    for (var i = 0; i < n; i++) b.add('root', 'cloth', C('upholRust'), bx(cw - 0.015, 0.16, D - backD - 0.06, 0.045), [-W / 2 + armW + cw * (i + 0.5), seatY - 0.08, (backD - 0.02) / 2], [0.03, 0, 0]); // seat cushions
    b.add('root', 'cloth', C('upholRust'), bx(W - 2 * armW, H - seatY + 0.16, backD, 0.05), [0, seatY - 0.16 + (H - seatY + 0.16) / 2, -D / 2 + backD / 2 + 0.04], [-0.08, 0, 0]); // back, a little reclined
    [-1, 1].forEach(function (s) {
      var ax = s * (W / 2 - armW / 2);
      b.add('root', 'cloth', C('upholRust'), bx(armW, armH - baseY, D - 0.08, 0.04), [ax, baseY + (armH - baseY) / 2, 0]); // padded arm
      var rx = s * (W / 2 - 0.012);                                                                          // chrome sled: runner, two posts, arm rail
      tube(b, 'chrome', [rx, 0.016, -D / 2 + 0.06], [rx, 0.016, D / 2 - 0.06]);
      tube(b, 'chrome', [rx, 0.016, D / 2 - 0.06], [rx, armH - 0.04, D / 2 - 0.12]);
      tube(b, 'chrome', [rx, 0.016, -D / 2 + 0.06], [rx, armH - 0.04, -D / 2 + 0.1]);
    });
    (pillows || []).forEach(function (p, i) {                                                                // throw pillows leaning on the back
      var px = p * (W / 2 - armW - 0.26);
      b.add('root', 'cloth', C(i % 2 ? 'cushionCream' : 'cushionMustard'), bx(0.4, 0.38, 0.11, 0.04), [px, seatY + 0.17, -D / 2 + backD + 0.08], [-0.32, (seed % 3 - 1) * 0.15 + p * 0.12, p * 0.06]);
    });
    return seatY;
  }
  function seatBucket(b, x, w, D, H, col, z0) { // a ship seat: pan, tilted back with a headrest, side bolsters, harness straps hanging
    var seatY = 0.46, backH = H - seatY + 0.05;
    b.add('root', 'glove', C(col), bx(w - 0.06, 0.1, D * 0.62, 0.03), [x, seatY - 0.05, z0 + D * 0.1]);
    b.add('root', 'glove', C(col), bx(w - 0.06, backH, 0.12, 0.02), [x, seatY + backH / 2 - 0.04, z0 - D * 0.26], [-0.16, 0, 0]);
    b.add('root', 'glove', C(col), bx(w * 0.6, 0.16, 0.1), [x, H - 0.02, z0 - D * 0.33], [-0.16, 0, 0]);       // headrest
    [-1, 1].forEach(function (s) { b.add('root', 'glove', C(col), bx(0.05, 0.14, D * 0.55), [x + s * (w / 2 - 0.04), seatY + 0.02, z0 + D * 0.08]); }); // bolsters
    b.add('root', 'steel', C('frame'), bx(w - 0.1, seatY - 0.15, 0.05), [x, (seatY - 0.15) / 2 + 0.05, z0]);          // seat leg plate
    b.add('root', 'cloth', C('webbing'), bx(0.05, 0.42, 0.012), [x - w * 0.22, seatY + 0.12, z0 - D * 0.18], [-0.2, 0, 0.05]); // harness straps
    b.add('root', 'cloth', C('webbing'), bx(0.05, 0.38, 0.012), [x + w * 0.22, seatY + 0.14, z0 - D * 0.18], [-0.2, 0, -0.08]);
  }
  function caseBox(b, w, h, d, y, col, rot) { // a hard case: ribbed shell, two latches, a handle
    b.add('root', 'polymer', C(col), bx(w, h, d, 0.025), [0, y + h / 2, 0], rot);
    if (rot) return;
    b.add('root', 'polymer', C('dark'), bx(w + 0.006, 0.03, d + 0.006), [0, y + h * 0.62, 0]);                       // seam band
    [-1, 1].forEach(function (s) { b.add('root', 'steel', C('steel'), bx(0.06, 0.05, 0.02), [s * w * 0.3, y + h * 0.62, d / 2 + 0.01]); });
    b.add('root', 'polymer', C('black'), bx(0.18, 0.025, 0.04), [0, y + h * 0.8, d / 2 + 0.02]);
  }

  // ---------- Sofa ----------
  var SOFA = {
    A: function (b, W, H, D, def, seed) { lounge(b, W, H, D, 2, seed, [-1, 1]); },
    B: function (b, W, H, D, def, seed) { // crew bench: steel plinth, quilted mustard vinyl pads, panel ends, a rolled blanket
      var seatY = 0.44, endW = 0.12, n = Math.max(2, Math.round((W - 2 * endW) / 0.62)), pw = (W - 2 * endW) / n;
      b.add('root', 'steel', C('dark'), bx(W - 0.1, 0.08, D - 0.16), [0, 0.04, -0.03]);                                  // recessed kick
      b.add('root', 'paint', C('sciShell'), bx(W - 2 * endW, seatY - 0.18, D - 0.08, 0.01), [0, 0.08 + (seatY - 0.26) / 2, -0.02]); // base box
      b.add('root', 'paint', C('sciShell'), bx(W - 0.02, H * 0.9, 0.08, 0.01), [0, H * 0.45, -D / 2 + 0.04]);              // back plate
      for (var i = 0; i < n; i++) {
        var x = -W / 2 + endW + pw * (i + 0.5);
        b.add('root', 'glove', C('upholMustard'), bx(pw - 0.02, 0.12, D - 0.2, 0.04), [x, seatY - 0.06, 0.02]);      // seat pad
        b.add('root', 'glove', C('upholMustard'), bx(pw - 0.03, H - seatY - 0.06, 0.1, 0.04), [x, seatY + (H - seatY - 0.06) / 2, -D / 2 + 0.13], [-0.06, 0, 0]); // back pad
        b.add('root', 'steel', C('dark'), bx(0.03, 0.03, 0.012), [x, seatY + (H - seatY) * 0.5, -D / 2 + 0.185]);  // tuft button
      }
      [-1, 1].forEach(function (s) {
        b.add('root', 'paint', C('sciShell'), bx(endW, seatY + 0.18, D - 0.04, 0.012), [s * (W / 2 - endW / 2), (seatY + 0.18) / 2, -0.02]); // end panel / arm
        b.add('root', 'steel', C('sciTrim'), bx(endW + 0.01, 0.03, D - 0.02), [s * (W / 2 - endW / 2), seatY + 0.18, -0.02]);
      });
      b.add('root', 'paint', C('accent'), bx(W - 0.3, 0.012, 0.012), [0, 0.2, D / 2 - 0.035], null, { noWear: true }); // dead light line
      var side = seed % 2 ? 1 : -1;
      b.add('root', 'cloth', C('blanket'), cylX(0.09, 0.5, 8), [side * (W / 2 - endW - 0.3), seatY + 0.09, -0.05]);   // rolled blanket
      b.add('root', 'cloth', C('cushionCream'), bx(0.38, 0.12, 0.3, 0.04), [-side * (W / 2 - endW - 0.25), seatY + 0.06, -0.1], [0, 0.3, 0]); // pillow
    },
    C: function (b, W, H, D, def, seed) { // salvaged shuttle seats bolted to two floor rails, a blanket over one
      var n = Math.max(2, Math.round(W / 0.66)), sw = W / n;
      [-1, 1].forEach(function (s) { b.add('root', 'steel', C('frame'), bx(W - 0.04, 0.05, 0.06), [0, 0.025, s * D * 0.18]); });
      for (var i = 0; i < n; i++) seatBucket(b, -W / 2 + sw * (i + 0.5), sw, D, H, i === (seed % n) ? 'upholOlive' : 'upholRust', 0);
      var bi = (seed + 1) % n, bxp = -W / 2 + sw * (bi + 0.5);                                                           // blanket thrown over a seat
      b.add('root', 'cloth', C('blanketB'), bx(sw - 0.02, 0.025, D * 0.62), [bxp, 0.475, D * 0.1], [0.02, 0.05, 0]);
      b.add('root', 'cloth', C('blanketB'), bx(sw - 0.02, 0.5, 0.025), [bxp, 0.62, -D * 0.2], [-0.16, 0.05, 0]);
      b.add('root', 'cloth', C('blanketB'), bx(sw - 0.04, 0.3, 0.02), [bxp, 0.3, D * 0.4], [0.12, 0, 0]);
    }
  };
  // ---------- Armchair ----------
  var CHAIR = {
    A: function (b, W, H, D, def, seed) { lounge(b, W, H, D, 1, seed, [0]); },
    B: function (b, W, H, D, def, seed) { // swivel pilot chair: round foot plate, pedestal, shell seat, high back, padded armrests on stalks
      var seatY = 0.48;
      b.add('root', 'steel', C('frame'), cylY(Math.min(W, D) * 0.4, 0.04, 10), [0, 0.02, 0]);
      b.add('root', 'steel', C('chrome'), cylY(0.05, seatY - 0.12, 8), [0, 0.04 + (seatY - 0.12) / 2, 0]);
      b.add('root', 'steel', C('frame'), bx(0.36, 0.06, 0.36), [0, seatY - 0.09, 0]);                                // swivel head
      b.add('root', 'paint', C('sciShell'), bx(W * 0.72, 0.06, D * 0.7, 0.02), [0, seatY - 0.04, 0.03]);           // shell pan
      b.add('root', 'glove', C('upholRust'), bx(W * 0.64, 0.1, D * 0.62, 0.035), [0, seatY + 0.04, 0.05]);         // seat cushion
      b.add('root', 'paint', C('sciShell'), bx(W * 0.7, H - seatY + 0.05, 0.07, 0.02), [0, seatY + (H - seatY) / 2, -D * 0.33], [-0.14, 0, 0]); // shell back
      b.add('root', 'glove', C('upholRust'), bx(W * 0.58, H - seatY - 0.12, 0.08, 0.03), [0, seatY + (H - seatY) / 2 - 0.02, -D * 0.28], [-0.14, 0, 0]); // back pad
      b.add('root', 'glove', C('upholRust'), bx(W * 0.4, 0.14, 0.09, 0.03), [0, H - 0.06, -D * 0.38], [-0.14, 0, 0]); // headrest
      [-1, 1].forEach(function (s) {
        b.add('root', 'steel', C('frame'), bx(0.04, 0.22, 0.04), [s * W * 0.38, seatY + 0.08, -0.02]);
        b.add('root', 'glove', C('black'), bx(0.08, 0.05, D * 0.5, 0.02), [s * W * 0.38, seatY + 0.21, 0.03]);
      });
      b.add('root', 'paint', C('accent'), bx(W * 0.5, 0.012, 0.012), [0, seatY - 0.04, D * 0.38], null, { noWear: true });
    },
    C: function (b, W, H, D, def, seed) { // sling chair: two tube side frames, canvas seat and back sagging between them, a blanket
      var r = 0.017, x = W / 2 - 0.04;
      [-1, 1].forEach(function (s) {
        var sx = s * x;
        tube(b, 'frame', [sx, 0.02, D / 2 - 0.06], [sx, 0.02, -D / 2 + 0.08], r);                                     // runner
        tube(b, 'frame', [sx, 0.02, D / 2 - 0.06], [sx, 0.55, D / 2 - 0.14], r);                                      // front post up to the arm
        tube(b, 'frame', [sx, 0.55, D / 2 - 0.14], [sx, 0.55, -D / 2 + 0.2], r);                                      // arm
        tube(b, 'frame', [sx, 0.02, -D / 2 + 0.08], [sx, H, -D / 2 + 0.02], r);                                       // back post, leaning back
      });
      tube(b, 'frame', [-x, H, -D / 2 + 0.02], [x, H, -D / 2 + 0.02], r);                                             // top bar
      tube(b, 'frame', [-x, 0.36, D / 2 - 0.12], [x, 0.36, D / 2 - 0.12], r);                                         // seat front bar
      b.add('root', 'cloth', C('upholOlive'), bx(W - 0.1, 0.02, D * 0.48), [0, 0.3, 0.06], [-0.22, 0, 0]);         // sagging seat
      b.add('root', 'cloth', C('upholOlive'), bx(W - 0.1, 0.02, H * 0.6), [0, 0.3 + H * 0.24, -D / 2 + 0.12], [-1.28, 0, 0]); // back sling
      b.add('root', 'cloth', C('cushionCream'), bx(0.38, 0.12, 0.32, 0.04), [0, 0.32, 0.02], [-0.2, 0.25, 0]);     // cushion
      var s2 = seed % 2 ? 1 : -1;
      b.add('root', 'cloth', C('blanket'), bx(0.02, 0.55, D * 0.5, 0.008), [s2 * (x + 0.03), 0.3, -0.05], [0, 0, 0.08 * s2]); // blanket over an arm
      b.add('root', 'cloth', C('blanket'), bx(0.2, 0.025, D * 0.5, 0.008), [s2 * (x - 0.06), 0.565, -0.05]);
    }
  };
  // ---------- Rug (on the floor, no collision) ----------
  var RUG = {
    A: function (b, W, H, D) { b.add('root', 'cloth', C('rugShag'), K.roundSlab(W, D, 0.018, 0.1), [0, 0, 0]); return { after: litFace(shagTex(C('rugShag')), W - 0.06, D - 0.06, [0, 0.0195, 0], [-PI / 2, 0, 0]) }; },
    B: function (b, W, H, D, def, seed) {
      b.add('root', 'cloth', C('rugWeave'), bx(W, 0.012, D), [0, 0.006, 0]);
      [-1, 1].forEach(function (s) { b.add('root', 'cloth', C('cushionCream'), bx(W - 0.04, 0.006, 0.07), [0, 0.004, s * (D / 2 + 0.035)]); }); // fringes
      b.add('root', 'cloth', C('rugWeave'), bx(0.3, 0.012, 0.3), [W / 2 - 0.2, 0.035, -D / 2 + 0.19], [0.22, 0.78, 0.0]); // a turned-up corner
      return { after: litFace(weaveTex(), D - 0.02, W - 0.02, [0, 0.0125, 0], [-PI / 2, 0, PI / 2]) };
    },
    C: function (b, W, H, D, def, seed) { // a ribbed rubber deck mat, a quilted moving blanket and a smaller grey mat overlapping
      b.add('root', 'polymer', C('black'), bx(W * 0.62, 0.012, D * 0.8), [-W * 0.17, 0.006, -D * 0.06], [0, 0.06, 0]);
      for (var i = 0; i < 6; i++) b.add('root', 'polymer', C('black'), bx(W * 0.58, 0.006, 0.03), [-W * 0.17, 0.014, -D * 0.38 + i * D * 0.13], [0, 0.06, 0]); // ribs
      b.add('root', 'cloth', C('blanket'), bx(W * 0.55, 0.016, D * 0.72), [W * 0.2, 0.02, D * 0.08], [0, -0.12, 0]);
      b.add('root', 'cloth', C('upholRust'), bx(W * 0.3, 0.01, D * 0.36), [W * 0.02, 0.03, D * 0.26], [0, 0.4, 0]);
    }
  };
  // ---------- Floor lamp (the shade glows) ----------
  var LAMP = {
    A: function (b, W, H, D) { // ref 6: round weighted base, chrome stem, a cone shade
      var shH = 0.32, rb = Math.min(W, D) * 0.48, rt = rb * 0.62;
      b.add('root', 'steel', C('chrome'), cylY(Math.min(W, D) * 0.36, 0.035, 12), [0, 0.0175, 0]);
      b.add('root', 'steel', C('chrome'), cylY(0.014, H - shH - 0.02, 6), [0, (H - shH) / 2, 0]);
      b.add('root', 'steel', C('chrome'), cylY(0.03, 0.08, 6), [0, H * 0.45, 0]);                                       // switch collar
      b.add('root', 'cloth', C('homeShade'), coneY(rb, rt, shH, 12), [0, H - shH / 2, 0]);
      b.add('root', 'ember', C('homeGlow'), cylY(0.035, 0.07, 6), [0, H - shH * 0.55, 0]);                           // bulb
      return { after: glowFace(discTex(), null, rb * 1.9, rb * 1.9, [0, H - shH - 0.002, 0], [PI / 2, 0, 0]) };
    },
    B: function (b, W, H, D) { // caged work lamp on a tripod, head tilted, cable to the floor
      var mast = H - 0.25, legR = Math.min(W, D) * 0.48;
      for (var i = 0; i < 3; i++) { var a = i * PI * 2 / 3 + 0.3; tube(b, 'frame', [Math.sin(a) * legR, 0, Math.cos(a) * legR], [0, mast * 0.4, 0], 0.014); }
      tube(b, 'frame', [0, mast * 0.4 - 0.05, 0], [0, mast, 0], 0.018);
      b.add('root', 'steel', C('frame'), bx(0.06, 0.06, 0.06), [0, mast, 0]);                                           // knuckle
      var hy = mast + 0.1, hz = 0.06, tilt = 0.5;
      b.add('root', 'paint', C('crtHousing'), coneY(0.075, 0.12, 0.16, 10), [0, hy, hz], [PI / 2 + tilt, 0, 0]);          // head, mouth forward and down
      b.add('root', 'steel', C('steel'), torus(0.11, 0.008, 3, 10), [0, hy - Math.sin(tilt) * 0.09, hz + Math.cos(tilt) * 0.09], [tilt, 0, 0]); // cage rings
      b.add('root', 'steel', C('steel'), torus(0.07, 0.008, 3, 10), [0, hy - Math.sin(tilt) * 0.15, hz + Math.cos(tilt) * 0.15], [tilt, 0, 0]);
      b.add('root', 'polymer', C('black'), bx(0.015, mast * 0.5, 0.015), [0.04, mast * 0.28, -0.02], [0.08, 0, 0.03]); // cable
      b.add('root', 'polymer', C('black'), bx(0.015, 0.015, D * 0.5), [0.04, 0.008, -D * 0.25]);
      var mz = hz + Math.cos(tilt) * 0.09, my = hy - Math.sin(tilt) * 0.09;
      return { after: glowFace(discTex(), null, 0.2, 0.2, [0, my, mz], [tilt - PI / 2 + PI, 0, 0]) };
    },
    C: function (b, W, H, D) { // torchiere: square base, tall stem, a bowl on top throwing light at the ceiling
      var s = Math.min(W, D) * 0.62, bowlR = Math.min(W, D) * 0.5;
      b.add('root', 'paint', C('sciTrim'), bx(s, 0.04, s, 0.01), [0, 0.02, 0]);
      b.add('root', 'steel', C('chrome'), cylY(0.016, H - 0.14, 6), [0, (H - 0.1) / 2, 0]);
      b.add('root', 'steel', C('chrome'), cylY(0.028, 0.05, 6), [0, H * 0.33, 0]);
      b.add('root', 'paint', C('upholMustard'), coneY(0.05, bowlR, 0.14, 12), [0, H - 0.07, 0]);                      // bowl
      b.add('root', 'steel', C('chrome'), torus(bowlR, 0.008, 3, 12), [0, H, 0], [PI / 2, 0, 0]);                     // rim
      return { after: glowFace(discTex(), null, bowlR * 1.9, bowlR * 1.9, [0, H - 0.012, 0], [-PI / 2, 0, 0]) };
    }
  };
  // ---------- Low table ----------
  var TABLE = {
    A: function (b, W, H, D, def, seed) { // chrome tube frame, smoked glass top, a lower shelf with a stack of magazines
      var t = 0.012;
      [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(function (q) { tube(b, 'chrome', [q[0] * (W / 2 - 0.04), 0, q[1] * (D / 2 - 0.04)], [q[0] * (W / 2 - 0.04), H - t, q[1] * (D / 2 - 0.04)], 0.014); });
      [-1, 1].forEach(function (s) {
        tube(b, 'chrome', [-(W / 2 - 0.04), H - t - 0.01, s * (D / 2 - 0.04)], [W / 2 - 0.04, H - t - 0.01, s * (D / 2 - 0.04)], 0.012);
        tube(b, 'chrome', [s * (W / 2 - 0.04), H - t - 0.01, -(D / 2 - 0.04)], [s * (W / 2 - 0.04), H - t - 0.01, D / 2 - 0.04], 0.012);
      });
      b.add('root', 'glass', C('smokedGlass'), bx(W, t, D), [0, H - t / 2, 0]);
      b.add('root', 'steel', C('frame'), bx(W - 0.1, 0.012, D - 0.1), [0, 0.12, 0]);                                 // lower shelf
      for (var i = 0; i < 3; i++) b.add('root', 'paint', C(i % 2 ? 'posterPaper' : 'cushionMustard'), bx(0.24, 0.008, 0.31), [-W * 0.22 + i * 0.01, 0.13 + i * 0.008, 0.02 * i], [0, 0.15 * i - 0.1, 0]);
      return { surfaces: [{ x: 0, y: H, z: 0, w: W - 0.08, d: D - 0.08, h: 0.4 }] };
    },
    B: function (b, W, H, D, def, seed) { // footlocker: steel trunk, corner caps, lid band, two latches, side handles, a cloth runner
      b.add('root', 'paint', C('upholOlive'), bx(W, H - 0.04, D, 0.012), [0, (H - 0.04) / 2, 0]);
      b.add('root', 'paint', C('upholOlive'), bx(W + 0.01, 0.05, D + 0.01, 0.01), [0, H - 0.025, 0]);                 // lid
      b.add('root', 'steel', C('frame'), bx(W + 0.012, 0.025, D + 0.012), [0, H * 0.72, 0]);                         // band
      [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(function (q) { b.add('root', 'steel', C('steel'), bx(0.06, H, 0.06), [q[0] * (W / 2 - 0.025), H / 2, q[1] * (D / 2 - 0.025)]); });
      [-1, 1].forEach(function (s) {
        b.add('root', 'steel', C('steel'), bx(0.07, 0.06, 0.02), [s * W * 0.28, H * 0.74, D / 2 + 0.01]);
        b.add('root', 'steel', C('frame'), bx(0.02, 0.03, 0.16), [s * (W / 2 + 0.012), H * 0.55, 0]);
      });
      b.add('root', 'cloth', C('rugWeave'), bx(W * 0.4, 0.008, D + 0.06), [W * 0.12, H + 0.004, 0]);                 // runner
      b.add('root', 'cloth', C('rugWeave'), bx(W * 0.4, 0.18, 0.008), [W * 0.12, H - 0.09, D / 2 + 0.03]);
      return { surfaces: [{ x: -W * 0.18, y: H, z: 0, w: W * 0.5, d: D - 0.1, h: 0.4 }] };
    },
    C: function (b, W, H, D, def, seed) { // two hard cases standing apart, a perforated deck plate across them
      var cw = Math.min(0.36, W * 0.32), ch = H - 0.03;
      [-1, 1].forEach(function (s) {
        b.add('root', 'polymer', C(s < 0 ? 'crateBody' : 'black'), bx(cw, ch, D - 0.06, 0.025), [s * (W / 2 - cw / 2 - 0.04), ch / 2, 0]);
        b.add('root', 'steel', C('steel'), bx(0.02, 0.05, 0.06), [s * (W / 2 - cw / 2 - 0.04), ch * 0.7, D / 2 - 0.02]);
      });
      b.add('root', 'steel', C('steelBright'), bx(W, 0.025, D, 0.004), [0, H - 0.0125, 0]);
      for (var i = 0; i < 4; i++) b.add('root', 'steel', C('dark'), bx(W * 0.82, 0.004, 0.04), [0, H + 0.001, -D * 0.3 + i * D * 0.2]); // slots
      return { surfaces: [{ x: 0, y: H, z: 0, w: W - 0.08, d: D - 0.08, h: 0.4 }] };
    }
  };
  // ---------- CRT set ----------
  var CRT = {
    A: function (b, W, H, D, def, seed) { // console TV (ref 6): rust housing on four splayed tube legs, screen left, dial column right, speaker grille
      var legH = H * 0.32, bodyH = H - legH, bw = W, bd = D;
      [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(function (q) { tube(b, 'chrome', [q[0] * (bw / 2 - 0.02), 0, q[1] * (bd / 2 - 0.02)], [q[0] * (bw / 2 - 0.1), legH + 0.01, q[1] * (bd / 2 - 0.1)], 0.014); });
      b.add('root', 'paint', C('crtHousing'), bx(bw, bodyH, bd, 0.04), [0, legH + bodyH / 2, 0]);
      var sw = bw * 0.62, sh = bodyH * 0.66, sx = -bw / 2 + 0.05 + sw / 2, sy = legH + bodyH * 0.52;
      b.add('root', 'polymer', C('dark'), bx(sw + 0.04, sh + 0.04, 0.03, 0.012), [sx, sy, bd / 2 + 0.005]);              // bezel
      var cx = bw / 2 - (bw - sw - 0.1) / 2 - 0.02;
      b.add('root', 'polymer', C('black'), bx(bw - sw - 0.14, bodyH * 0.8, 0.012), [cx, sy, bd / 2 + 0.004]);           // control column
      [0.25, 0.08].forEach(function (k) { b.add('root', 'bakelite', C('bakelite'), cylZ(0.03, 0.03, 10), [cx, sy + bodyH * k, bd / 2 + 0.02]); });
      for (var i = 0; i < 4; i++) b.add('root', 'steel', C('steel'), bx(bw - sw - 0.2, 0.008, 0.008), [cx, sy - bodyH * 0.1 - i * 0.025, bd / 2 + 0.012]); // grille
      b.add('root', 'steel', C('chrome'), cylY(0.006, 0.5, 4), [bw * 0.3, legH + bodyH + 0.24, -0.05], [0, 0, 0.5]);  // antennas
      b.add('root', 'steel', C('chrome'), cylY(0.006, 0.5, 4), [bw * 0.38, legH + bodyH + 0.24, -0.05], [0, 0, -0.4]);
      return { after: glowFace(crtTex(seed % 4), C('screenGlow'), sw, sh, [sx, sy, bd / 2 + 0.021], null) };
    },
    B: function (b, W, H, D, def, seed) { // beige monitor on a steel cart: two shelves, castors, a deck box below, a keyboard
      var cartH = H * 0.6, mh = H - cartH - 0.02, mw = Math.min(W * 0.78, mh * 1.25), md = Math.min(D - 0.08, mh * 1.05);
      [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(function (q) {
        b.add('root', 'steel', C('frame'), bx(0.03, cartH, 0.03), [q[0] * (W / 2 - 0.03), cartH / 2 + 0.05, q[1] * (D / 2 - 0.03)]);
        b.add('root', 'polymer', C('black'), cylX(0.03, 0.025, 6), [q[0] * (W / 2 - 0.03), 0.03, q[1] * (D / 2 - 0.03)]);
      });
      b.add('root', 'steel', C('frame'), bx(W, 0.025, D), [0, cartH + 0.04, 0]);
      b.add('root', 'steel', C('frame'), bx(W, 0.025, D), [0, 0.18, 0]);
      b.add('root', 'polymer', C('crtBeige'), bx(W * 0.7, 0.1, D * 0.75, 0.01), [0, 0.24, 0]);                        // deck box
      b.add('root', 'polymer', C('dark'), bx(W * 0.3, 0.012, 0.004), [-W * 0.12, 0.25, D * 0.375 + 0.003]);
      var y0 = cartH + 0.055;
      b.add('root', 'polymer', C('crtBeige'), bx(mw, mh, md * 0.55, 0.03), [0, y0 + mh / 2, md * 0.18]);            // monitor front
      b.add('root', 'polymer', C('crtBeige'), bx(mw * 0.7, mh * 0.7, md * 0.45, 0.03), [0, y0 + mh * 0.42, -md * 0.3]); // tube back
      b.add('root', 'polymer', C('crtBeige'), bx(W * 0.6, 0.03, 0.16, 0.008), [0, cartH - 0.06, D / 2 + 0.06], [0.1, 0, 0]); // keyboard on the pull-out
      b.add('root', 'steel', C('frame'), bx(W * 0.64, 0.012, 0.2), [0, cartH - 0.08, D / 2 + 0.04]);
      var sw = mw * 0.78, sh = mh * 0.72;
      return { after: glowFace(crtTex(seed % 4 + 4), C('screenGlow'), sw, sh, [0, y0 + mh * 0.52, md * 0.18 + md * 0.275 + 0.002], null) };
    },
    C: function (b, W, H, D, def, seed) { // portable set with rabbit ears, on two stacked hard cases
      var c1 = H * 0.3, c2 = H * 0.24, th = Math.min(0.42, H - c1 - c2 - 0.04), tw = Math.min(W * 0.7, th * 1.3);
      caseBox(b, W, c1, D, 0, 'crateBody');
      caseBox(b, W * 0.84, c2, D * 0.86, c1, 'black');
      var y0 = c1 + c2;
      b.add('root', 'polymer', C('crtBeige'), bx(tw, th, D * 0.62, 0.025), [0, y0 + th / 2, 0]);
      b.add('root', 'polymer', C('black'), bx(tw * 0.5, 0.025, 0.04), [0, y0 + th + 0.0125, 0]);                      // handle
      b.add('root', 'bakelite', C('bakelite'), cylZ(0.02, 0.02, 8), [tw / 2 - 0.05, y0 + th * 0.6, D * 0.31 + 0.01]);
      b.add('root', 'steel', C('chrome'), cylY(0.005, 0.32, 4), [-0.04, y0 + th + 0.15, -0.03], [0.1, 0, 0.45]);    // rabbit ears
      b.add('root', 'steel', C('chrome'), cylY(0.005, 0.32, 4), [0.04, y0 + th + 0.15, -0.03], [0.1, 0, -0.55]);
      var sw = tw * 0.72, sh = th * 0.72;
      return { after: glowFace(crtTex(seed % 4 + 8), C('screenGlow'), sw, sh, [-tw * 0.08, y0 + th * 0.5, D * 0.31 + 0.002], null) };
    }
  };
  // ---------- Picture frame (wall) ----------
  var PIC = {
    A: function (b, W, H, D, def) { // thin steel frame, picture behind glass
      var f = 0.02;
      [-1, 1].forEach(function (s) { b.add('root', 'steel', C('steelBright'), bx(W, f, 0.02), [0, H / 2 + s * (H / 2 - f / 2), 0.01]); b.add('root', 'steel', C('steelBright'), bx(f, H, 0.02), [s * (W / 2 - f / 2), H / 2, 0.01]); });
      b.add('root', 'steel', C('dark'), bx(W - 0.02, H - 0.02, 0.008), [0, H / 2, 0.004]);
      return { noShadow: true, after: litFace(pictureTex(def.picture), W - 2 * f, H - 2 * f, [0, H / 2, 0.012], null) };
    },
    B: function (b, W, H, D, def) { // thick bakelite frame, rounded, a cream mat round the picture
      b.add('root', 'bakelite', C('bakelite'), K.roundSlab(W, H, 0.03, 0.04), [0, H / 2, 0], [PI / 2, 0, 0]); // the slab stands from z 0 to 0.03
      b.add('root', 'cloth', C('cushionCream'), bx(W - 0.08, H - 0.08, 0.004), [0, H / 2, 0.032]);
      return { noShadow: true, after: litFace(pictureTex(def.picture), W - 0.14, H - 0.14, [0, H / 2, 0.035], null) };
    },
    C: function (b, W, H, D, def) { // picture under a clear plate held by four bolts, a strip of tape across a corner
      b.add('root', 'steel', C('frame'), bx(W, H, 0.006), [0, H / 2, 0.003]);
      [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(function (q) { b.add('root', 'steel', C('steel'), cylZ(0.012, 0.02, 6), [q[0] * (W / 2 - 0.025), H / 2 + q[1] * (H / 2 - 0.025), 0.016]); });
      b.add('root', 'glass', C('smokedGlass'), bx(W - 0.01, H - 0.01, 0.006), [0, H / 2, 0.014]);
      b.add('root', 'cloth', C('tape'), bx(0.12, 0.03, 0.002), [W / 2 - 0.08, H - 0.06, 0.019], [0, 0, -0.6]);
      return { noShadow: true, after: litFace(pictureTex(def.picture), W - 0.08, H - 0.08, [0, H / 2, 0.008], null) };
    }
  };
  // ---------- Wall shelf (wall) ----------
  var SHELF = {
    A: function (b, W, H, D) { // one plate on two angle brackets
      var t = 0.025, y = H - t;
      b.add('root', 'steel', C('steelBright'), bx(W, t, D, 0.004), [0, y + t / 2, D / 2]);
      [-1, 1].forEach(function (s) {
        var bxp = s * W * 0.32;
        b.add('root', 'steel', C('frame'), bx(0.03, H * 0.8, 0.012), [bxp, y - H * 0.4, 0.006]);
        b.add('root', 'steel', C('frame'), bx(0.03, 0.02, D * 0.85), [bxp, y - 0.01, D * 0.45]);
        b.add('root', 'steel', C('frame'), bx(0.02, 0.02, Math.sqrt(D * D * 0.49 + H * H * 0.36)), [bxp, y - H * 0.32, D * 0.36], [Math.atan2(H * 0.6, D * 0.7), 0, 0]); // strut
      });
      return { noShadow: true, surfaces: [{ x: 0, y: H, z: D / 2, w: W - 0.04, d: D - 0.03, h: 0.35 }] };
    },
    B: function (b, W, H, D) { // ship style: two tiers on two wall rails, a bar along each front so nothing drifts off
      var t = 0.02, y1 = H * 0.08, y2 = H - t;
      [-1, 1].forEach(function (s) { b.add('root', 'steel', C('sciTrim'), bx(0.04, H + 0.08, 0.02), [s * (W / 2 - 0.06), H / 2, 0.01]); });
      [y1, y2].forEach(function (y) {
        b.add('root', 'paint', C('sciShell'), bx(W, t, D), [0, y + t / 2, D / 2]);
        b.add('root', 'steel', C('steel'), cylX(0.007, W - 0.04, 5), [0, y + 0.07, D - 0.015]);
        [-1, 1].forEach(function (s) { b.add('root', 'steel', C('steel'), bx(0.01, 0.07, 0.01), [s * (W / 2 - 0.03), y + 0.04, D - 0.015]); });
      });
      return { noShadow: true, surfaces: [{ x: 0, y: y1 + t, z: D / 2, w: W - 0.06, d: D - 0.04, h: y2 - y1 - t - 0.02 }, { x: 0, y: H, z: D / 2, w: W - 0.06, d: D - 0.04, h: 0.35 }] };
    },
    C: function (b, W, H, D) { // cubby box: back, top, bottom, ends, two dividers: three niches
      var t = 0.018, n = 3, iw = (W - (n + 1) * t) / n;
      b.add('root', 'paint', C('upholOlive'), bx(W, H, 0.012), [0, H / 2, 0.006]);
      [t / 2, H - t / 2].forEach(function (y) { b.add('root', 'paint', C('upholOlive'), bx(W, t, D), [0, y, D / 2]); });
      for (var i = 0; i <= n; i++) b.add('root', 'paint', C('upholOlive'), bx(t, H, D), [-W / 2 + t / 2 + i * (iw + t), H / 2, D / 2]);
      var surf = []; for (i = 0; i < n; i++) surf.push({ x: -W / 2 + t + iw / 2 + i * (iw + t), y: t, z: D / 2, w: iw - 0.02, d: D - 0.03, h: H - 2 * t - 0.02 });
      surf.push({ x: 0, y: H, z: D / 2, w: W - 0.04, d: D - 0.03, h: 0.35 });
      return { noShadow: true, surfaces: surf };
    }
  };

  function make(set, type) {
    var wall = type === 'pictureFrame' || type === 'wallShelf'; // built with the back at z 0; the game's wall pieces are centred on their spot (as the wall cabinet), so shift back by D / 2
    return function (b, W, H, D, def) {
      var look = lookOf(def, type), seed = seedOf(def), r = (set[look] || set.A)(b, W, H, D, def || {}, seed) || {};
      if (!wall) return r;
      var aft = r.after;
      r.after = function (model) { if (aft) aft(model); model.position.z -= D / 2; };
      (r.surfaces || []).forEach(function (q) { q.z -= D / 2; });
      return r;
    };
  }
  var NOTE = ' The look comes from def.look, else CONFIG.propModels.homeyLook. HUB homey props (2026-11-22), three looks to pick from.';
  PropLook.define('sofa', make(SOFA, 'sofa'), { name: 'Sofa', note: 'A sofa for the HUB: A lounge sofa (ref 6: rust upholstery, chrome tube sleds, two throw pillows), B crew bench sofa (a padded ship bench: pale panel ends, quilted mustard vinyl, a rolled blanket), C salvaged shuttle seats bolted to floor rails, harness straps hanging, a blanket over one.' + NOTE });
  PropLook.define('armchair', make(CHAIR, 'armchair'), { name: 'Armchair', note: 'An armchair for the HUB: A lounge armchair (matches sofa A), B swivel pilot chair on a pedestal, C sling chair: olive canvas on a tube frame, a blanket over an arm.' + NOTE });
  PropLook.define('rug', make(RUG, 'rug'), { name: 'Rug', note: 'A rug on the floor, walked over (no collision): A brown shag rug (ref 6), B woven rug with a diamond pattern, fringes and a turned-up corner, C a ribbed rubber deck mat, a quilted blanket and an offcut overlapping.' + NOTE });
  PropLook.define('floorLamp', make(LAMP, 'floorLamp'), { name: 'Floor lamp', note: 'A floor lamp whose shade glows (the light itself is the HUB lamp kit): A cone shade on a chrome stem (ref 6), B caged work lamp on a tripod, C torchiere: a bowl on a tall stem lighting the ceiling.' + NOTE });
  PropLook.define('lowTable', make(TABLE, 'lowTable'), { name: 'Low table', note: 'A coffee table: A chrome tube frame with a smoked glass top and magazines below, B olive footlocker with a cloth runner, C two hard cases with a perforated deck plate across. Its top takes the Contents field.' + NOTE });
  PropLook.define('crtSet', make(CRT, 'crtSet'), { name: 'CRT set', note: 'An old TV, screen on: A console TV in a rust housing on splayed chrome legs (ref 6), B beige monitor on a steel cart with a keyboard and a deck box, C portable set with rabbit ears on two stacked hard cases.' + NOTE });
  PropLook.define('pictureFrame', make(PIC, 'pictureFrame'), { name: 'Picture frame', note: 'A framed picture on a wall (placeholder "PICTURE" until Laurent gives the images; def.picture adds a letter): A thin steel frame, B rounded bakelite frame with a cream mat, C under a clear plate held by four bolts, a strip of tape.' + NOTE });
  PropLook.define('wallShelf', make(SHELF, 'wallShelf'), { name: 'Wall shelf', note: 'A shelf on a wall, its top (and niches) take the Contents field: A one plate on angle brackets, B two tiers with front bars (ship style), C olive cubby box with three niches.' + NOTE });
  // 2026-11-23 (Laurent R1386: "a window seat, with an actual window porthole"): the nook's built-in window seat. One look [CLAUDE]:
  // a steel plinth box with a kick recess, quilted mustard vinyl seat pads, a low padded back against the wall (under the porthole),
  // two throw pillows and a folded blanket. Front = +z, back on the wall, sized from the footprint.
  var WSEAT = { A: function (b, W, H, D, def, seed) {
    var seatY = 0.45, n = Math.max(2, Math.round(W / 0.6)), pw = W / n, backD = 0.12, backH = Math.min(0.32, H - seatY);
    b.add('root', 'steel', C('dark'), bx(W - 0.06, 0.08, D - 0.12), [0, 0.04, -0.04]);                                         // kick recess
    b.add('root', 'paint', C('sciShell'), bx(W, seatY - 0.2, D - 0.02, 0.01), [0, 0.08 + (seatY - 0.2) / 2, -0.01]);           // plinth box
    b.add('root', 'steel', C('sciTrim'), bx(W + 0.01, 0.03, D), [0, seatY - 0.105, 0]);                                         // trim lip
    b.add('root', 'paint', C('accent'), bx(W - 0.3, 0.012, 0.012), [0, 0.22, D / 2 - 0.005], null, { noWear: true });          // dead light line
    for (var i = 0; i < n; i++) {
      var x = -W / 2 + pw * (i + 0.5);
      b.add('root', 'glove', C('upholMustard'), bx(pw - 0.02, 0.1, D - backD - 0.04, 0.035), [x, seatY - 0.05, backD / 2]);     // seat pad
      b.add('root', 'glove', C('upholMustard'), bx(pw - 0.03, backH, backD, 0.035), [x, seatY + backH / 2 - 0.02, -D / 2 + backD / 2 + 0.01], [-0.1, 0, 0]); // back pad
      b.add('root', 'steel', C('dark'), bx(0.03, 0.03, 0.012), [x, seatY + backH * 0.5, -D / 2 + backD + 0.02]);             // tuft button
    }
    var side = seed % 2 ? 1 : -1;
    b.add('root', 'cloth', C('cushionCream'), bx(0.36, 0.34, 0.1, 0.04), [side * (W / 2 - 0.3), seatY + 0.16, -D / 2 + backD + 0.08], [-0.35, 0.2 * side, 0.05]);  // pillows
    b.add('root', 'cloth', C('cushionMustard'), bx(0.34, 0.32, 0.1, 0.04), [side * (W / 2 - 0.62), seatY + 0.15, -D / 2 + backD + 0.09], [-0.3, -0.1 * side, -0.06]);
    b.add('root', 'cloth', C('blanket'), bx(0.5, 0.07, 0.36, 0.03), [-side * (W / 2 - 0.4), seatY + 0.035, 0.02], [0, 0.15, 0]);                           // folded blanket
  } };
  PropLook.define('windowSeat', make(WSEAT, 'windowSeat'), { name: 'Window seat', note: 'The HUB nook\'s built-in window seat (2026-11-23, R1386): steel plinth, quilted mustard vinyl pads, a low padded back against the wall, two pillows and a folded blanket. One look [CLAUDE].' });
  PropLook.homeyTypes = ['sofa', 'armchair', 'rug', 'floorLamp', 'lowTable', 'crtSet', 'pictureFrame', 'wallShelf', 'windowSeat'];
})();
