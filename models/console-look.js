// ConsoleLook (2026-11-19, R809, Laurent: "let's make it now"): a model for the BluuPrints "Console" prop (type 'console',
// 1.6 x 0.8 x 1.1 m; the Control Room's small ones 1.2 x 0.7 x 1.1). Before this the game drew it as a grey box with a lit strip.
// Three looks to pick from (R810), Claude's proposal in the station's style (pale ship panel, gunmetal, bakelite, dead cyan lines,
// no wood), all standing consoles you work at on your feet, waist to chest high:
//   A  slant-top operator station: a closed cabinet, a sloped control panel with a screen, button rows and toggles
//   B  pedestal console: one steel column, a wide tilted panel on top with a flat screen and a hand rail, open underneath
//   C  equipment cabinet with a CRT: a squat cabinet with vents, dials and meters, a keyboard shelf and a boxy beige CRT on top
// Which look: def.look ('A', 'B', 'C'; world.js sets it from CONFIG.propModels.consoleLookBySector, R810), else CONFIG.propModels.consoleLook. Same build rules as cover-props.js (origin at the
// floor, front = +z, sized from the footprint, turned by facing or yaw; solid = the footprint box). Budget CONFIG.propModels.budget.
(function () {
  if (typeof PropLook === 'undefined' || !PropLook.define) return;
  var PI = Math.PI, K = PropLook.kit, C = K.C, bx = K.bx, cylY = K.cylY, cylX = K.cylX, cylZ = K.cylZ;
  function prof(pts, w) { return WeaponKit.profile(pts, w, 0.01); }
  function buttons(seed) { // rows of small lit and dark push buttons
    return K.canvasTex('cbtn' + seed, 32, 16, function (x) {
      var rnd = K.seeded(seed); x.fillStyle = '#101214'; x.fillRect(0, 0, 32, 16);
      var cols = ['#ff3a2a', '#39ff88', '#ffb030', '#4aa8ff', '#2a2e30', '#2a2e30'];
      for (var r = 0; r < 3; r++) for (var c = 0; c < 8; c++) { x.fillStyle = cols[Math.floor(rnd() * cols.length)]; x.fillRect(1 + c * 4, 1 + r * 5, 3, 3); }
    });
  }
  function meters(seed) { // a row of analogue meters (pale faces, black needles)
    return K.canvasTex('cmet' + seed, 48, 16, function (x) {
      var rnd = K.seeded(seed); x.fillStyle = '#16191b'; x.fillRect(0, 0, 48, 16);
      for (var i = 0; i < 3; i++) {
        var cx = 8 + i * 16; x.fillStyle = '#d8d2bd'; x.fillRect(cx - 6, 3, 12, 10);
        x.strokeStyle = '#111'; x.beginPath(); x.moveTo(cx, 12); var a = -2.4 + rnd() * 1.6; x.lineTo(cx + Math.cos(a) * 7, 12 + Math.sin(a) * 7); x.stroke();
      }
    });
  }
  function grille(b, w, h, pos) { // vent slats
    var n = Math.max(3, Math.round(h / 0.035));
    for (var i = 0; i < n; i++) b.add('root', 'steel', C('dark'), bx(w, 0.012, 0.012), [pos[0], pos[1] - h / 2 + (i + 0.5) * h / n, pos[2]]);
  }

  var LOOKS = {
    // ---------- A: slant-top operator station ----------
    A: function (b, W, H, D, seed) {
      var z0 = D / 2, zb = -D / 2, kick = 0.08, deskY = Math.min(0.82, H - 0.22), lip = 0.1;
      b.add('root', 'steel', C('dark'), bx(W - 0.08, kick, D - 0.12), [0, kick / 2, -0.03]);                                    // recessed plinth
      // body with the sloped top: front face up to deskY, the slope rising to H at the back
      b.add('root', 'paint', C('console'), prof([[z0, kick], [z0, deskY], [z0 - lip, deskY + 0.02], [zb + 0.12, H], [zb, H], [zb, kick]], W - 0.06), [0, 0, 0]);
      [-1, 1].forEach(function (s) {                                                                                            // pale side cheeks
        b.add('root', 'paint', C('sciShell'), prof([[z0 + 0.01, kick], [z0 + 0.01, deskY + 0.03], [zb + 0.1, H + 0.02], [zb - 0.01, H + 0.02], [zb - 0.01, kick]], 0.03), [s * (W / 2 - 0.015), 0, 0]);
      });
      b.add('root', 'paint', C('hazard'), bx(W - 0.08, 0.012, 0.004), [0, deskY - 0.015, z0 + 0.002], null, { noWear: true });   // hazard line on the lip
      grille(b, W * 0.5, 0.24, [-W * 0.18, 0.32, z0 + 0.004]);                                                                  // vents
      b.add('root', 'steel', C('dark'), bx(W * 0.22, 0.34, 0.012, 0.004), [W * 0.3, 0.38, z0 + 0.004]);                         // access hatch
      b.add('root', 'paint', C('accent'), bx(W - 0.1, 0.012, 0.012), [0, kick + 0.03, z0 - 0.005], null, { noWear: true });      // dead cyan line
      // toggles along the lip
      var slope = Math.atan2(H - deskY - 0.02, (z0 - lip) - (zb + 0.12)), nT = Math.min(6, Math.max(4, Math.round(W / 0.25)));
      for (var t = 0; t < nT; t++) b.add('root', 'steel', C('steel'), bx(0.014, 0.05, 0.014), [-W / 2 + 0.12 + t * (W - 0.24) / (nT - 1), deskY + 0.045, z0 - lip * 0.5], [0.35 * (t % 2 ? 1 : -1), 0, 0]);
      return { after: function (model) {
        var mid = function (f) { return [(z0 - lip) + f * ((zb + 0.12) - (z0 - lip)), deskY + 0.02 + f * (H - deskY - 0.02)]; }, r = [-(PI / 2 - slope), 0, 0];
        var s1 = mid(0.62), s2 = mid(0.25);
        K.face(model, seed % 2 ? K.graphScreen(70 + seed % 5) : K.textScreen(70 + seed % 5), C('screen'), Math.min(0.62, W * 0.42), 0.26, [-W * 0.16, s1[1] + 0.004, s1[0] + 0.002], r);
        K.face(model, buttons(seed), null, Math.min(0.5, W * 0.32), 0.16, [W * 0.26, s1[1] + 0.004, s1[0] + 0.002], r);
        K.face(model, buttons(seed + 7), null, W * 0.7, 0.1, [0, s2[1] + 0.004, s2[0] + 0.002], r);
      } };
    },
    // ---------- B: pedestal console ----------
    B: function (b, W, H, D, seed) {
      var top = H - 0.12, tilt = 0.42, pw = Math.min(0.5, W * 0.32), pd = D * 0.42;
      b.add('root', 'steel', C('frame'), bx(W * 0.72, 0.05, D * 0.8, 0.01), [0, 0.025, -D * 0.05]);                            // foot plate
      [-1, 1].forEach(function (s) { b.add('root', 'polymer', C('dark'), bx(0.08, 0.02, D * 0.7), [s * W * 0.32, 0.01, -D * 0.05]); }); // rubber skids
      b.add('root', 'steel', C('frame'), bx(pw, top - 0.05, pd, 0.02), [0, 0.05 + (top - 0.05) / 2, -D * 0.12]);               // the column
      b.add('root', 'paint', C('sciShell'), bx(pw + 0.02, 0.2, pd + 0.02, 0.01), [0, top - 0.12, -D * 0.12]);                  // its collar
      grille(b, pw * 0.7, 0.3, [0, 0.4, -D * 0.12 + pd / 2 + 0.004]);
      b.add('root', 'paint', C('accent'), bx(0.012, top - 0.3, 0.012), [pw / 2 + 0.003, 0.15 + (top - 0.3) / 2, -D * 0.12 + pd / 2], null, { noWear: true });
      // the tilted panel (rises toward the back), dark inset, a hand rail on brackets along the front
      b.pivot('panel', 'root', [0, top + 0.05, 0]);
      b.add('panel', 'paint', C('sciShell'), bx(W, 0.06, D * 0.86, 0.015), [0, 0, 0]);
      b.add('panel', 'steel', C('dark'), bx(W - 0.12, 0.012, D * 0.66), [0, 0.032, -0.02]);
      b.add('panel', 'paint', C('hazard'), bx(W - 0.04, 0.012, 0.004), [0, 0, D * 0.43 + 0.002], null, { noWear: true });
      b.add('root', 'steel', C('steel'), cylX(0.018, W - 0.1, 6), [0, top - 0.06, D / 2 - 0.03]);                              // hand rail
      [-1, 1].forEach(function (s) { b.add('root', 'steel', C('frame'), bx(0.03, 0.12, 0.08), [s * (W / 2 - 0.12), top - 0.02, D / 2 - 0.07]); });
      b.add('root', 'polymer', C('black'), cylY(0.03, 0.5, 6), [pw * 0.25, 0.3, -D * 0.12 - pd / 2 - 0.04]);                   // cable bundle down the back
      b.add('root', 'polymer', C('black'), cylZ(0.03, 0.3, 6), [pw * 0.25, 0.06, -D * 0.12 - pd / 2 - 0.18]);
      return { after: function (model) {
        var P = model.userData.parts || {}; if (P.panel) P.panel.rotation.x = tilt;
        var host = P.panel || model;
        K.face(host, seed % 2 ? K.textScreen(80 + seed % 5) : K.graphScreen(80 + seed % 5), C('screen'), Math.min(0.8, W * 0.5), D * 0.36, [-W * 0.12, 0.04, -D * 0.12], [-PI / 2, 0, 0]);
        K.face(host, buttons(seed + 3), null, Math.min(0.4, W * 0.26), D * 0.3, [W * 0.32, 0.04, -D * 0.1], [-PI / 2, 0, 0]);
        K.face(host, buttons(seed + 11), null, W * 0.72, 0.08, [0, 0.04, D * 0.25], [-PI / 2, 0, 0]);
      } };
    },
    // ---------- C: equipment cabinet with a CRT ----------
    C: function (b, W, H, D, seed) {
      var bodyH = Math.min(0.78, H - 0.32), z0 = D / 2;
      b.add('root', 'paint', C('console'), bx(W, bodyH, D, 0.015), [0, bodyH / 2, 0]);                                         // the cabinet
      b.add('root', 'steel', C('dark'), bx(W - 0.04, 0.06, 0.02), [0, 0.03, z0 - 0.005]);                                      // kick plate
      b.add('root', 'paint', C('sciShell'), bx(W * 0.46, bodyH * 0.6, 0.012, 0.004), [-W * 0.24, bodyH * 0.38, z0 + 0.004]);   // access panel
      [[-1, -1], [-1, 1], [1, -1], [1, 1]].forEach(function (q) { b.add('root', 'steel', C('steel'), bx(0.02, 0.02, 0.01), [-W * 0.24 + q[0] * W * 0.2, bodyH * 0.38 + q[1] * bodyH * 0.26, z0 + 0.012]); }); // bolts
      grille(b, W * 0.4, 0.22, [W * 0.25, 0.22, z0 + 0.004]);
      for (var k = 0; k < 3; k++) b.add('root', 'polymer', C('bakelite'), cylZ(0.03, 0.035, 6), [W * 0.1 + k * W * 0.11, bodyH - 0.12, z0 + 0.018]); // bakelite dials
      b.add('root', 'steel', C('worktop'), bx(W + 0.02, 0.035, D * 0.5, 0.008), [0, bodyH + 0.018, D * 0.25]);                  // keyboard shelf
      b.add('root', 'polymer', C('black'), bx(Math.min(0.5, W * 0.34), 0.025, 0.18), [-W * 0.12, bodyH + 0.048, D * 0.27], [0.06, 0, 0]);
      b.add('root', 'polymer', C('keys'), bx(Math.min(0.46, W * 0.31), 0.008, 0.13), [-W * 0.12, bodyH + 0.064, D * 0.27], [0.06, 0, 0], { noWear: true });
      b.add('root', 'paint', C('accent'), bx(W - 0.06, 0.012, 0.012), [0, bodyH - 0.02, z0 + 0.003], null, { noWear: true });
      // the CRT on the back half, reaching H
      var ch = H - bodyH - 0.02, cw = Math.min(0.5, W * 0.36);
      b.add('root', 'paint', C('phone'), bx(cw, ch, 0.34, 0.02), [W * 0.18, bodyH + 0.02 + ch / 2, -D * 0.2]);
      b.add('root', 'paint', C('phone'), bx(cw * 0.72, ch * 0.72, 0.16), [W * 0.18, bodyH + 0.02 + ch / 2, -D * 0.2 - 0.24]);
      b.add('root', 'polymer', C('bakelite'), cylZ(0.016, 0.02, 5), [W * 0.18 + cw * 0.4, bodyH + 0.07, -D * 0.2 + 0.175]);
      return { after: function (model) {
        K.face(model, meters(seed), null, W * 0.3, 0.1, [W * 0.21, bodyH - 0.3, z0 + 0.005]);
        K.face(model, seed % 2 ? K.textScreen(90 + seed % 5) : K.graphScreen(90 + seed % 5), C('screen'), cw * 0.78, ch * 0.7, [W * 0.18 - 0.02, bodyH + 0.03 + ch / 2, -D * 0.2 + 0.172]);
      } };
    }
  };

  PropLook.define('console', function (b, W, H, D, def) {
    var look = String((def && def.look) || (CONFIG.propModels && CONFIG.propModels.consoleLook) || 'A').toUpperCase().charAt(0);
    var seed = 0; String((def && def.id) || '').split('').forEach(function (ch) { seed = (seed * 31 + ch.charCodeAt(0)) % 997; });
    return (LOOKS[look] || LOOKS.A)(b, W, H, D, seed);
  }, { name: 'Console', note: 'A standing console (R809, three looks to pick from, R810): A slant-top operator station, B pedestal console with a tilted panel and a hand rail, C equipment cabinet with dials, meters and a beige CRT on top. The look comes from def.look, else CONFIG.propModels.consoleLook.' });
  PropLook.consoleLooks = Object.keys(LOOKS);
})();
