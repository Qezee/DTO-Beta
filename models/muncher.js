// Muncher (config id 'muncher', 2026-11-13). Laurent: "Same as P-9 but a bit wider and brown."
// The P-9's option B (Industrial, the one in the game) built wider and in brown paint. Everything else is the P-9:
// same pivots (slide, hammer, trigger, mag, muzzle), same origin (top of the grip), same bore height (y = 0.028),
// so the P-9's hand poses, reload, recoil and sprint all fit. Width and colours: CONFIG.weaponModels.muncher.
// MuncherModel.make() -> THREE.Group; MuncherModel.grip() -> { right, left } specs for Hands.grip.
var MuncherModel = (function () {
  var K = WeaponKit;
  var OPTIONS = { A: { name: 'A. Muncher', note: 'The P-9 Industrial, a bit wider (slide, frame and guard x1.3, grip x1.15) and painted brown.' } };
  function S() { return CONFIG.weaponModels.muncher; }
  var GRIP = [[0.040, 0.0], [-0.010, 0.0], [-0.008, -0.014], [0.022, -0.106], [0.072, -0.103], [0.044, 0.0]];

  function make() {
    var W = S().wide, G = S().gripWide, c = S().colours, b = K.builder(), i;
    b.pivot('slide', 'root', [0, 0, 0]);
    b.pivot('hammer', 'root', [0, 0.024, 0.04]);
    b.pivot('trigger', 'root', [0, -0.006, -0.026]);
    b.pivot('mag', 'root', [0, -0.05, 0.03]);
    b.pivot('muzzle', 'root', [0, 0.028, -0.162]);
    b.add('trigger', 'steel', 'steel', K.profile([[0.004, 0.0], [0.0, -0.012], [0.003, -0.022], [0.007, -0.022], [0.005, -0.012], [0.008, 0.0]], 0.006, 0.001));
    b.add('mag', 'steel', c.slide, K.box(0.022 * G, 0.1, 0.034, 0.002), [0, -0.0, 0.005], [-0.29, 0, 0]);
    // Slide: the P-9 B's tall box and vented rib, wider
    b.add('slide', 'steel', c.slide, K.box(0.03 * W, 0.034, 0.196, 0.003), [0, 0.029, -0.062]);
    b.add('slide', 'steel', c.slide, K.box(0.011 * W, 0.006, 0.17, 0.0012), [0, 0.048, -0.066]);
    for (i = 0; i < 5; i++) b.add('slide', 'polymer', c.grip, K.box(0.0115 * W, 0.0035, 0.012), [0, 0.0495, -0.13 + i * 0.026]);
    for (i = 0; i < 4; i++) b.add('slide', 'steel', c.slide, K.box(0.0315 * W, 0.024, 0.003), [0, 0.028, 0.023 - i * 0.007]);
    b.add('slide', 'polymer', c.grip, K.box(0.002, 0.014, 0.036), [0.0146 * W, 0.035, -0.03]); // ejection port
    b.add('slide', 'steel', 'steel', K.cyl(0.0075 * W, 0.008, 6), [0, 0.028, -0.161]);
    b.add('slide', 'polymer', 'polymer', K.cyl(0.0045 * W, 0.003, 6), [0, 0.028, -0.1645], null, { noWear: true });
    b.add('slide', 'steel', 'polymer', K.box(0.005, 0.006, 0.008, 0.001), [0, 0.053, -0.146]);
    b.add('slide', 'steel', 'polymer', K.box(0.024 * W, 0.006, 0.006, 0.001), [0, 0.053, 0.02]);
    b.add('hammer', 'steel', 'steel', K.profile([[0.0, 0.0], [0.0, 0.016], [0.012, 0.022], [0.016, 0.018], [0.006, 0.0]], 0.009, 0.001));
    // Frame: dust cover, rail ribs, bolts, the front band
    b.add('root', 'paint', c.frame, K.box(0.028 * W, 0.026, 0.19, 0.0025), [0, -0.001, -0.056]);
    for (i = 0; i < 3; i++) b.add('root', 'paint', c.frame, K.box(0.02 * W, 0.005, 0.012, 0.001), [0, -0.016, -0.1 - i * 0.018]);
    [[-0.02, 0.0], [0.03, 0.0], [-0.13, 0.002]].forEach(function (p) { b.add('root', 'steel', 'steel', K.cyl(0.0032, 0.0305 * W, 6), [0, p[1], p[0]], [0, Math.PI / 2, 0]); });
    b.add('root', 'paint', c.band, K.box(0.0285 * W, 0.009, 0.02, 0.001), [0, 0.0, -0.138]);
    // Guard
    b.add('root', 'paint', c.frame, K.box(0.012 * W, 0.007, 0.06, 0.0015), [0, -0.036, -0.036]);
    b.add('root', 'paint', c.frame, K.box(0.012 * W, 0.03, 0.008, 0.0015), [0, -0.022, -0.066]);
    // Ribbed grip, a little wider
    b.add('root', 'paint', c.frame, K.profile(GRIP, 0.029 * G, 0.0025));
    for (i = 0; i < 6; i++) {
      var y = -0.02 - i * 0.0145, z = 0.002 + 0.3 * -y + 0.019;
      b.add('root', 'polymer', c.grip, K.box(0.033 * G, 0.006, 0.05, 0.0015), [0, y, z], [-0.04, 0, 0]);
    }
    b.add('mag', 'paint', c.band, K.box(0.034 * G, 0.01, 0.056, 0.002), [0, -0.058, 0.019], [-0.07, 0, 0]);
    var g = b.build('muncher-A');
    g.userData.muzzle = g.userData.parts.muzzle;
    return g;
  }

  // The P-9's two-handed grip, with the fingers and thumbs moved out to the wider grip and frame
  function grip() {
    var P = P9Model.grip(), G = S().gripWide, W = S().wide, out = JSON.parse(JSON.stringify(P));
    ['right', 'left'].forEach(function (s) {
      out[s].grip.hx = P[s].grip.hx * G;
      if (P[s].thumb) out[s].thumb = P[s].thumb.map(function (p) { return [p[0] * W, p[1], p[2]]; });
      if (P[s].off) out[s].off = P[s].off * G;
    });
    out.right.fingers = { 0: P.right.fingers[0].map(function (p) { return [p[0] * W, p[1], p[2]]; }) };
    out.right.fingers[0].up = P.right.fingers[0].up;
    return out;
  }

  return { make: function () { return make(); }, grip: grip, options: OPTIONS };
})();
