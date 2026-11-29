// Whisper (working name): three look options for Laurent to pick from (3D Assets, 2026-11-10). Code models.
// Laurent: "standard issue military weapon", and it shares a motif with the Military Carbine (built later).
// Each option proposes a different motif; the one picked carries over to the Carbine.
// All three share the military colours (olive drab frame, black painted steel, buff stencil) from
// CONFIG.weaponModels.colours (od, black, stencil, steel): placeholders until Laurent sets them.
//
// WhisperModel.make('A' | 'B' | 'C') -> THREE.Group, real size (1 unit = 1 m), forward = -z, up = +y.
// Origin and grip are the P-9's (top of the grip, where the web of the hand sits), so the same hand grip fits.
// Named pivots (userData.parts): slide (the bolt on A and C, the slide on B; moves +z on a shot),
// mag (drops -y on a reload), trigger, muzzle (empty: muzzle flash point).
// The suppressor is fixed to the frame: it never moves with the slide.
var WhisperModel = (function () {
  var K = WeaponKit;
  var OPTIONS = {
    A: { name: 'A. Issue tube', motif: 'Issue band',
      note: 'Integrally suppressed tube receiver (a quiet .22 target-pistol layout). Motif: a buff "issue band", one wide and one thin stripe, on the suppressor, the magazine base and a plate on the grip.' },
    B: { name: 'B. Issue slide', motif: 'Chevrons',
      note: 'Square slide pistol with a screw-on suppressor and tall sights to see over it. Motif: raised chevrons pointing forward on the slide and down both grip panels.' },
    C: { name: 'C. Shrouded', motif: 'Octagon and vent holes',
      note: 'One eight-sided olive shroud over the receiver and suppressor, a top rail, a side cocking knob. Motif: the octagon section with a row of round vent holes.' },
    // 2026-11-28 (Laurent: the Bellow, "the same model as the Whisper, but without a integrated silencer"): look A with the can taken off,
    // a short bare barrel with a thread cap in its place (a Muzzle attachment screws on there). Used in game as XN (variation-x.js).
    N: { name: 'N. Issue tube, no can (Bellow)', motif: 'Issue band',
      note: 'The Bellow (2026-11-28): look A without the integral suppressor; a short bare barrel and thread cap out of the receiver; navy blue paint in place of the olive drab (Laurent, same day).' }
  };

  // Grip outline: the P-9's (back line 17 degrees from vertical), so P9Model.grip() fits every option
  var GRIP = [[0.040, 0.0], [-0.010, 0.0], [-0.008, -0.014], [0.022, -0.106], [0.072, -0.103], [0.044, 0.0]];
  var PANEL = [[0.037, -0.006], [-0.003, -0.006], [0.023, -0.095], [0.066, -0.093]]; // side panels, inset

  function common(b, o) {
    var F = o.frame || 'od'; // 2026-11-28: the Bellow's frame is navy ('bellowNavy'), the Whisper's olive drab
    b.pivot('trigger', 'root', [0, -0.006, -0.026]);
    b.pivot('mag', 'root', [0, -0.05, 0.03]);
    b.pivot('muzzle', 'root', [0, o.boreY, o.muzzleZ]);
    b.add('trigger', 'steel', 'steel', K.profile([[0.004, 0.0], [0.0, -0.012], [0.003, -0.022], [0.007, -0.022], [0.005, -0.012], [0.008, 0.0]], 0.006, 0.001));
    b.add('mag', 'steel', 'black', K.box(0.02, 0.1, 0.032, 0.002), [0, 0, 0.005], [-0.29, 0, 0]);
    b.add('mag', 'paint', F, K.box(0.032, 0.009, 0.052, 0.002), [0, -0.058, 0.019], [-0.07, 0, 0]); // magazine base
    // Grip: olive frame with black polymer panels on both sides (total width 0.032, the hands fit 0.033)
    b.add('root', 'paint', F, K.profile(GRIP, 0.026, 0.0025));
    b.add('root', 'polymer', 'black', K.profile(PANEL, 0.032, 0.002));
    // Squared guard (as the P-9 B)
    b.add('root', 'paint', F, K.box(0.012, 0.007, 0.06, 0.0015), [0, -0.036, -0.036]);
    b.add('root', 'paint', F, K.box(0.012, 0.032, 0.008, 0.0015), [0, -0.022, -0.066]);
  }
  // A point on the grip's centre line at height y (the grip leans back as it goes down)
  function gripZ(y) { return 0.017 + 0.29 * -y; }
  // A chevron pointing forward (-z) with its tip at [y, z]: two thin bars, seen from the side as "<"
  function chevron(b, pivot, kind, colour, w, tipY, tipZ, len, ang) {
    var s = Math.sin(ang), c = Math.cos(ang);
    b.add(pivot, kind, colour, K.box(w, 0.0024, len, 0.0006), [0, tipY + 0.5 * len * s, tipZ + 0.5 * len * c], [-ang, 0, 0]);
    b.add(pivot, kind, colour, K.box(w, 0.0024, len, 0.0006), [0, tipY - 0.5 * len * s, tipZ + 0.5 * len * c], [ang, 0, 0]);
  }
  function bore(b, pivot, y, z, r) { b.add(pivot, 'polymer', 'black', K.cyl(r, 0.003, 8), [0, y, z], null, { noWear: true }); }

  // ---- A. Issue tube: round receiver running straight into an integral suppressor ----
  function optionA(noCan) {
    var b = K.builder(), Y = 0.026;
    b.pivot('slide', 'root', [0, 0, 0]); // the bolt at the back of the receiver
    common(b, { boreY: Y, muzzleZ: noCan ? -0.152 : -0.312, frame: noCan ? 'bellowNavy' : 'od' });
    // Receiver tube and top rib with sights
    b.add('root', 'steel', 'black', K.cyl(0.0135, 0.125, 10), [0, Y, -0.0175]);
    b.add('root', 'steel', 'black', K.box(0.008, 0.006, 0.118, 0.001), [0, 0.0415, -0.018]);
    b.add('root', 'steel', 'black', K.box(0.008, 0.007, 0.006, 0.001), [0.006, 0.0475, 0.034]); // rear sight posts
    b.add('root', 'steel', 'black', K.box(0.008, 0.007, 0.006, 0.001), [-0.006, 0.0475, 0.034]);
    b.add('root', 'steel', 'black', K.box(0.0035, 0.008, 0.006, 0.0008), [0, 0.048, -0.072]);   // front sight
    b.add('root', 'polymer', 'black', K.box(0.002, 0.009, 0.022), [0.0128, 0.03, -0.004]);      // ejection port
    // Bolt with its two cocking ears behind the receiver
    b.add('slide', 'steel', 'steel', K.cyl(0.0105, 0.026, 8), [0, Y, 0.055]);
    b.add('slide', 'steel', 'steel', K.box(0.032, 0.008, 0.009, 0.0015), [0, Y + 0.004, 0.062]);
    // Lower frame under the receiver
    b.add('root', 'paint', noCan ? 'bellowNavy' : 'od', K.profile([[0.046, 0.002], [0.046, 0.016], [-0.08, 0.016], [-0.08, 0.004], [-0.068, -0.008], [-0.012, -0.008]], 0.024, 0.002));
    if (noCan) {
      // The Bellow (2026-11-28): no can. The receiver's front collar, a short bare barrel, a thread cap, the bore
      b.add('root', 'steel', 'steel', K.cyl(0.0145, 0.008, 12), [0, Y, -0.084]);
      b.add('root', 'steel', 'black', K.cyl(0.0068, 0.062, 10), [0, Y, -0.117]);
      b.add('root', 'steel', 'steel', K.cyl(0.0078, 0.008, 10), [0, Y, -0.148]);
      bore(b, 'root', Y, -0.1515, 0.0035);
      // Motif: the issue band (one wide, one thin) on the receiver's front collar side of the tube
      b.add('root', 'paint', 'stencil', K.cyl(0.0138, 0.008, 10), [0, Y, -0.066], null, { noWear: true });
      b.add('root', 'paint', 'stencil', K.cyl(0.0138, 0.003, 10), [0, Y, -0.056], null, { noWear: true });
    } else {
    // Integral suppressor: collar, can, front cap, bore
    b.add('root', 'steel', 'steel', K.cyl(0.0172, 0.008, 12), [0, Y, -0.084]);
    b.add('root', 'paint', 'black', K.cyl(0.0165, 0.215, 12), [0, Y, -0.195]);
    b.add('root', 'steel', 'steel', K.cyl(0.0172, 0.01, 12, 0.0152), [0, Y, -0.306]);
    bore(b, 'root', Y, -0.3115, 0.004);
    // Motif: the issue band (one wide, one thin) on the can, the magazine base and a grip plate
    b.add('root', 'paint', 'stencil', K.cyl(0.0169, 0.012, 12), [0, Y, -0.268], null, { noWear: true });
    b.add('root', 'paint', 'stencil', K.cyl(0.0169, 0.004, 12), [0, Y, -0.252], null, { noWear: true });
    }
    b.add('mag', 'paint', 'stencil', K.box(0.0325, 0.003, 0.053, 0.0006), [0, -0.0545, 0.0188], [-0.07, 0, 0]);
    [1, -1].forEach(function (sx) {
      b.add('root', 'paint', 'stencil', K.box(0.0012, 0.009, 0.026, 0.0004), [sx * 0.0162, -0.022, gripZ(-0.022) + 0.004], [-0.29, 0, 0]);
      b.add('root', 'paint', 'stencil', K.box(0.0012, 0.003, 0.026, 0.0004), [sx * 0.0162, -0.033, gripZ(-0.033) + 0.004], [-0.29, 0, 0]);
    });
    return finish(b, noCan ? 'whisper-N' : 'whisper-A');
  }

  // ---- B. Issue slide: square slide, screw-on suppressor, chevrons ----
  function optionB() {
    var b = K.builder(), Y = 0.028, i;
    b.pivot('slide', 'root', [0, 0, 0]);
    common(b, { boreY: Y, muzzleZ: -0.322 });
    b.add('slide', 'steel', 'black', K.box(0.028, 0.032, 0.17, 0.003), [0, 0.029, -0.045]);
    for (i = 0; i < 3; i++) chevron(b, 'slide', 'steel', 'steel', 0.031, 0.029, 0.0 + i * 0.011, 0.022, 0.6); // motif
    b.add('slide', 'polymer', 'black', K.box(0.002, 0.013, 0.032), [0.0141, 0.035, -0.045]); // ejection port
    // Tall sights (to see over the can)
    b.add('slide', 'steel', 'black', K.box(0.0045, 0.011, 0.006, 0.0008), [0, 0.0505, -0.122]);
    b.add('slide', 'steel', 'black', K.box(0.008, 0.011, 0.007, 0.001), [0.0068, 0.0505, 0.033]);
    b.add('slide', 'steel', 'black', K.box(0.008, 0.011, 0.007, 0.001), [-0.0068, 0.0505, 0.033]);
    // Frame: dust cover with three rail ribs, olive
    b.add('root', 'paint', 'od', K.box(0.027, 0.024, 0.165, 0.0025), [0, 0.0, -0.045]);
    for (i = 0; i < 3; i++) b.add('root', 'paint', 'od', K.box(0.019, 0.005, 0.011, 0.001), [0, -0.0145, -0.085 - i * 0.016]);
    // Threaded barrel stub and the screw-on can with wrench rings at the back
    b.add('root', 'steel', 'steel', K.cyl(0.0085, 0.016, 8), [0, Y, -0.137]);
    b.add('root', 'paint', 'black', K.cyl(0.0155, 0.172, 12), [0, Y, -0.231]);
    for (i = 0; i < 3; i++) b.add('root', 'steel', 'steel', K.cyl(0.0162, 0.0028, 12), [0, Y, -0.152 - i * 0.006]);
    b.add('root', 'steel', 'steel', K.cyl(0.0162, 0.008, 12, 0.0145), [0, Y, -0.318]);
    bore(b, 'root', Y, -0.3225, 0.004);
    // Motif: chevrons down both grip panels
    for (i = 0; i < 4; i++) { var y = -0.026 - i * 0.02; chevron(b, 'root', 'paint', 'od', 0.034, y, gripZ(y) - 0.007, 0.014, 0.5); }
    return finish(b, 'whisper-B');
  }

  // ---- C. Shrouded: one octagonal shroud over receiver and suppressor ----
  function optionC() {
    var b = K.builder(), Y = 0.026, i;
    b.pivot('slide', 'root', [0, 0, 0]); // the bolt: only its cocking knob shows, on the right
    common(b, { boreY: Y, muzzleZ: -0.307 });
    // The box helper's chamfer gives an eight-sided section
    b.add('root', 'paint', 'od', K.box(0.034, 0.036, 0.335, 0.008), [0, Y, -0.1325]);
    for (i = 0; i < 6; i++) [1, -1].forEach(function (sx) { // motif: round vent holes along both flats
      b.add('root', 'polymer', 'black', K.cyl(0.0042, 0.002, 8), [sx * 0.0166, Y, -0.12 - i * 0.03], [0, Math.PI / 2, 0], { noWear: true });
    });
    // Top rail with cross slots, sights at both ends
    b.add('root', 'steel', 'black', K.box(0.012, 0.005, 0.2, 0.001), [0, 0.0465, -0.11]);
    for (i = 0; i < 8; i++) b.add('root', 'polymer', 'black', K.box(0.0125, 0.0015, 0.004), [0, 0.0488, -0.03 - i * 0.022]);
    b.add('root', 'steel', 'black', K.box(0.008, 0.008, 0.007, 0.001), [0.0065, 0.052, 0.024]);
    b.add('root', 'steel', 'black', K.box(0.008, 0.008, 0.007, 0.001), [-0.0065, 0.052, 0.024]);
    b.add('root', 'steel', 'black', K.box(0.004, 0.009, 0.006, 0.0008), [0, 0.0525, -0.2]);
    // Cocking slot (fixed) and knob (moves with the bolt)
    b.add('root', 'polymer', 'black', K.box(0.002, 0.006, 0.042), [0.0171, Y + 0.006, 0.004]);
    b.add('slide', 'steel', 'steel', K.cyl(0.0032, 0.012, 6), [0.023, Y + 0.006, -0.012], [0, Math.PI / 2, 0]);
    b.add('slide', 'steel', 'steel', K.cyl(0.0058, 0.007, 8), [0.031, Y + 0.006, -0.012], [0, Math.PI / 2, 0]);
    // Lower frame and the front cap
    b.add('root', 'paint', 'od', K.box(0.026, 0.014, 0.09, 0.002), [0, 0.003, -0.02]);
    b.add('root', 'steel', 'steel', K.cyl(0.0145, 0.006, 8), [0, Y, -0.302]);
    bore(b, 'root', Y, -0.3065, 0.004);
    // Grip panels: three round dimples each side, echoing the vent holes
    for (i = 0; i < 3; i++) [1, -1].forEach(function (sx) {
      var y = -0.03 - i * 0.022;
      b.add('root', 'steel', 'black', K.cyl(0.0045, 0.0016, 8), [sx * 0.0159, y, gripZ(y) + 0.004], [0, Math.PI / 2, 0], { noWear: true });
    });
    return finish(b, 'whisper-C');
  }

  function finish(b, name) {
    var g = b.build(name);
    g.userData.muzzle = g.userData.parts.muzzle;
    return g;
  }

  var made = { A: function () { return optionA(false); }, B: optionB, C: optionC, N: function () { return optionA(true); } };
  return {
    make: function (id) { return (made[id] || optionA)(); },
    grip: function () { return P9Model.grip(); }, // same grip outline and origin as the P-9
    options: OPTIONS
  };
})();
