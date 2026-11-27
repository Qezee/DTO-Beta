// Light stick tracker looks A to E (2026-11-22, Laurent: five distinct looks, somewhat like trackers, not cylinders or long rectangles).
// Each is a small beacon lying on the floor (bottom at y 0, about 9 to 11 cm across, 2 to 6 cm tall), same contract as LightStick.build:
// the lit parts use the shell (glow) and core materials so setGlow, flat() and the real light work unchanged. Registered in LightStick.looks.
//   A DIAMOND BEACON  a flat kite-shaped plate, glowing inlay, a mast with a lit tip, lit points at the two ends
//   B DELTA PING      a triangular puck with a glowing band round it and a lit LED on each corner
//   C HEX POD         a hex body on three feet, a glowing lens on top, lit side slits, a whip antenna
//   D SCAN WEDGE      a stepped mini scanner: lit screen, lit sensor window at the front, an antenna
//   E QUAD NODE       a plus-shaped node with lit lines running out to four lit arm tips and a centre lens
// Pick one with CONFIG.lightsticks.look ('A' to 'E'); 'stick' is the original flat stick.
(function () {
  'use strict';
  var PI = Math.PI;
  function add(g) { for (var i = 1; i < arguments.length; i++) g.add(arguments[i]); return g; }

  LightStick.looks.A = function (colour, K, k) {
    var m = k.mats(K), sh = m.shell, co = m.core, g = new THREE.Group(), s = [1.15, 1, 0.75];
    function kite(r, h, mat, y) { var c = k.cyl(r, r, h, 4, mat, 0, y, 0, 0); c.scale.set(s[0], 1, s[2]); return c; }
    add(g, kite(0.05, 0.014, k.body(), 0), kite(0.037, 0.004, sh, 0.014), kite(0.019, 0.008, co, 0.014));
    add(g, k.slab(0.007, 0.032, 0.007, k.caps(), -0.032, 0.014, 0), k.slab(0.009, 0.009, 0.009, co, -0.032, 0.046, 0));   // the mast and its lit tip
    add(g, k.slab(0.008, 0.008, 0.01, sh, 0.054, 0.003, 0), k.slab(0.008, 0.008, 0.01, sh, -0.054, 0.003, 0));            // lit points at the two ends
    return k.finish(g, sh, co, K, colour, 0.116);
  };

  LightStick.looks.B = function (colour, K, k) {
    var m = k.mats(K), sh = m.shell, co = m.core, g = new THREE.Group(), r = PI / 2;                                          // a corner points along +x
    add(g, k.cyl(0.052, 0.052, 0.006, 3, k.caps(), 0, 0, 0, r), k.cyl(0.049, 0.049, 0.010, 3, sh, 0, 0.006, 0, r),
      k.cyl(0.046, 0.046, 0.008, 3, k.body(), 0, 0.016, 0, r), k.cyl(0.024, 0.024, 0.004, 3, co, 0, 0.024, 0, r));
    for (var i = 0; i < 3; i++) { var a = r + i * 2 * PI / 3; add(g, k.slab(0.008, 0.012, 0.008, co, Math.sin(a) * 0.049, 0.006, Math.cos(a) * 0.049)); }  // corner LEDs
    return k.finish(g, sh, co, K, colour, 0.1);
  };

  LightStick.looks.C = function (colour, K, k) {
    var m = k.mats(K), sh = m.shell, co = m.core, g = new THREE.Group();
    add(g, k.cyl(0.044, 0.044, 0.024, 6, k.body(), 0, 0.004, 0, 0), k.cyl(0.034, 0.034, 0.003, 6, sh, 0, 0.028, 0, 0), k.cyl(0.018, 0.018, 0.005, 6, co, 0, 0.028, 0, 0));
    for (var i = 0; i < 3; i++) { var a = i * 2 * PI / 3; add(g, k.slab(0.012, 0.004, 0.012, k.clip(), Math.sin(a + 0.5) * 0.03, 0, Math.cos(a + 0.5) * 0.03)); }     // three feet
    [30, 150, 270].forEach(function (d) {                                                                                       // lit slits on three side faces
      var a = d * PI / 180, q = k.slab(0.022, 0.005, 0.003, sh, Math.sin(a) * 0.0395, 0.014, Math.cos(a) * 0.0395); q.rotation.y = a; g.add(q);
    });
    add(g, k.slab(0.004, 0.04, 0.004, k.caps(), 0.028, 0.028, -0.018), k.slab(0.007, 0.007, 0.007, co, 0.028, 0.068, -0.018));   // whip antenna
    return k.finish(g, sh, co, K, colour, 0.09);
  };

  LightStick.looks.D = function (colour, K, k) {
    var m = k.mats(K), sh = m.shell, co = m.core, g = new THREE.Group();
    add(g, k.slab(0.072, 0.012, 0.046, k.body(), 0, 0, 0), k.slab(0.042, 0.012, 0.04, k.clip(), -0.012, 0.012, 0));          // stepped body
    add(g, k.slab(0.032, 0.002, 0.028, sh, -0.012, 0.024, 0), k.slab(0.02, 0.003, 0.014, co, -0.012, 0.024, 0));            // screen
    add(g, k.slab(0.003, 0.006, 0.03, sh, 0.0375, 0.003, 0));                                                                  // front sensor window
    add(g, k.slab(0.005, 0.034, 0.005, k.caps(), -0.03, 0.024, 0.017), k.slab(0.008, 0.008, 0.008, co, -0.03, 0.058, 0.017)); // antenna
    return k.finish(g, sh, co, K, colour, 0.075);
  };

  LightStick.looks.E = function (colour, K, k) {
    var m = k.mats(K), sh = m.shell, co = m.core, g = new THREE.Group();
    add(g, k.slab(0.088, 0.011, 0.024, k.body(), 0, 0, 0), k.slab(0.024, 0.011, 0.088, k.body(), 0, 0, 0));                  // the plus
    add(g, k.cyl(0.018, 0.018, 0.004, 8, sh, 0, 0.011, 0, 0), k.cyl(0.011, 0.011, 0.007, 8, co, 0, 0.011, 0, 0));            // centre lens
    [[1, 0], [-1, 0], [0, 1], [0, -1]].forEach(function (d) {
      var x = d[0], z = d[1], tip = k.slab(x ? 0.004 : 0.018, 0.008, z ? 0.004 : 0.018, co, x * 0.0455, 0.001, z * 0.0455);  // lit arm tip
      var line = k.slab(x ? 0.022 : 0.004, 0.0015, z ? 0.022 : 0.004, sh, x * 0.029, 0.011, z * 0.029);                       // lit line along the arm
      add(g, tip, line);
    });
    g.rotation.y = PI / 4;                                                                                                        // an X on the floor rather than a plus
    return k.finish(g, sh, co, K, colour, 0.09);
  };
})();
