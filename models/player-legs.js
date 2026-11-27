// PlayerLegs (2026-11-22, Laurent R1300 to R1303): your own legs, seen only while you sit (R1300 A). Three looks to pick from
// (R1301), Claude's proposal from the default "trousers in the sleeve colour with knee pads, dark work boots in the glove colour":
//   A Work trousers   cargo pockets on the thighs, black strapped knee pads, worn leather work boots on rubber soles
//   B Coverall        darker reinforced knee and shin panels, heavy steel mag boots with a plate sole and an ankle ring
//   C Bloused         trousers bloused into mid-calf leather boots with two buckle straps, hard-shell knee caps, steel toe caps
// Armour never shows on them (R1302). Pose (R1303): knees about 90 degrees, feet flat and a little apart.
// PlayerLegs.build(look, seatH) -> THREE.Group; origin on the floor under your hips, the legs reach out along +z.
// game.js turns it to the seat (swivel seats: with you). Colours and the picked look: CONFIG.playerLegs. No wood.
var PlayerLegs = (function () {
  var PI = Math.PI;
  function K() { return WeaponKit; }
  function C(k) { return CONFIG.playerLegs.colours[k]; }
  function bx(w, h, d, ch) { return K().box(w, h, d, ch); }
  function cylY(r, h, n) { var g = K().cyl(r, h, n); g.rotateX(PI / 2); return g; }
  function cylZ(r, h, n) { return K().cyl(r, h, n); }
  function taperZ(rBack, rFront, len, n) { return K().cyl(rFront, len, n || 12, rBack); }                       // along z, rBack at -z
  function taperY(rBot, rTop, h, n) { var g = K().cyl(rBot, h, n || 12, rTop); g.rotateX(PI / 2); return g; }   // upright, rTop on top
  function ball(r, n) { return new THREE.SphereGeometry(r, n || 10, 8).toNonIndexed(); }

  // One leg (side s = -1 left, 1 right) as plain parts; each look dresses it. H: seat top above the floor.
  function frame(H, s) {
    var hipX = s * 0.1, kneeX = s * 0.13, footX = s * 0.15;
    var thighY = H + 0.065, kneeZ = 0.44, kneeY = H + 0.055;
    var ankleY = 0.12, shinLen = kneeY - ankleY;
    return { hipX: hipX, kneeX: kneeX, footX: footX, thighY: thighY, kneeZ: kneeZ, kneeY: kneeY, ankleY: ankleY, shinLen: shinLen,
      thighLen: kneeZ + 0.06, shinX: (kneeX + footX) / 2, thighZ: (kneeZ - 0.06) / 2, thighYaw: Math.atan2(kneeX - hipX, kneeZ) };
  }
  function trousers(b, f, col, wide) { // thigh, knee and shin in cloth, tapered round limbs; wide: a looser cut (bloused, coverall)
    var e = wide ? 0.008 : 0;
    b.add('root', 'cloth', col, taperZ(0.088 + e, 0.066 + e, f.thighLen), [(f.hipX + f.kneeX) / 2, f.thighY, f.thighZ], [0.04, f.thighYaw, 0], { scale: [1.08, 0.8, 1] }); // thigh, flattened by sitting, a little down to the knee
    b.add('root', 'cloth', col, ball(0.068 + e), [f.kneeX, f.kneeY, f.kneeZ], null, { scale: [1, 1.05, 1.1] });                                   // knee
    b.add('root', 'cloth', col, taperY(0.05 + e, 0.06 + e, f.shinLen), [f.shinX, f.ankleY + f.shinLen / 2, f.kneeZ + 0.005]);                     // shin
    b.add('root', 'cloth', col, ball(0.058 + e), [f.shinX, f.kneeY - f.shinLen * 0.3, f.kneeZ - 0.012], null, { scale: [1, 1.9, 1] });            // calf
  }
  function bootFoot(b, f, kind, col, sole, opts) { // the foot of a boot: upper, toe, sole
    var L = opts.len || 0.29, z0 = f.kneeZ - 0.07, zc = z0 + L / 2, h = opts.h || 0.1;
    b.add('root', kind, col, bx(0.11, h, L, 0.03), [f.footX, 0.035 + h / 2, zc]);                                // upper
    b.add('root', kind, col, bx(0.1, h * 0.75, 0.08, 0.035), [f.footX, 0.035 + h * 0.37, z0 + L - 0.03]);        // rounded toe
    b.add('root', 'polymer', sole, bx(0.12, 0.035, L + 0.02, 0.008), [f.footX, 0.0175, zc + 0.005]);             // sole
    b.add('root', 'polymer', sole, bx(0.122, 0.012, L * 0.3, 0.004), [f.footX, 0.04, z0 + 0.05]);                // heel lip
    return { z0: z0, L: L };
  }

  var LOOKS = {
    A: function (b, H) { // work trousers, knee pads, leather work boots
      [-1, 1].forEach(function (s) {
        var f = frame(H, s);
        trousers(b, f, C('trouser'), false);
        b.add('root', 'cloth', C('pocket'), bx(0.02, 0.1, 0.16, 0.008), [f.hipX + s * 0.08, f.thighY - 0.005, 0.2], [0, f.thighYaw, 0]);   // cargo pocket on the outside
        b.add('root', 'cloth', C('pocket'), bx(0.024, 0.03, 0.17, 0.006), [f.hipX + s * 0.081, f.thighY + 0.045, 0.2], [0, f.thighYaw, 0]); // its flap
        b.add('root', 'polymer', C('pad'), bx(0.12, 0.15, 0.045, 0.02), [f.kneeX, f.kneeY - 0.01, f.kneeZ + 0.068], [-0.25, 0, 0]);        // knee pad
        b.add('root', 'polymer', C('strap'), taperY(0.066, 0.066, 0.022, 12), [f.shinX, f.kneeY - 0.075, f.kneeZ + 0.005]);                 // its strap round the leg
        b.add('root', 'glove', C('boot'), taperY(0.06, 0.058, 0.14, 12), [f.footX, f.ankleY + 0.03, f.kneeZ + 0.01]);                       // boot shaft
        var ft = bootFoot(b, f, 'glove', C('boot'), C('sole'), {});
        b.add('root', 'polymer', C('strap'), bx(0.06, 0.012, 0.14), [f.footX, 0.14, ft.z0 + 0.12], [-0.35, 0, 0]);                           // lace panel
      });
    },
    B: function (b, H) { // coverall with reinforced panels, steel mag boots
      [-1, 1].forEach(function (s) {
        var f = frame(H, s);
        trousers(b, f, C('trouser'), true);
        b.add('root', 'cloth', C('panel'), bx(0.13, 0.16, 0.03, 0.014), [f.kneeX, f.kneeY - 0.015, f.kneeZ + 0.068], [-0.2, 0, 0]);   // knee panel
        b.add('root', 'cloth', C('panel'), bx(0.09, f.shinLen * 0.5, 0.016, 0.006), [f.shinX, f.ankleY + f.shinLen * 0.5, f.kneeZ + 0.062]); // shin panel
        b.add('root', 'cloth', C('panel'), bx(0.02, 0.012, f.thighLen * 0.85), [f.hipX + s * 0.081, f.thighY + 0.02, f.thighZ], [0, f.thighYaw, 0]); // seam welt on the outside
        b.add('root', 'paint', C('magBoot'), taperY(0.072, 0.068, 0.16, 12), [f.footX, f.ankleY + 0.04, f.kneeZ + 0.01]);              // boot shaft
        b.add('root', 'steel', C('steel'), cylY(0.078, 0.03, 10), [f.footX, f.ankleY + 0.12, f.kneeZ + 0.01]);                           // ankle ring (seal)
        var ft = bootFoot(b, f, 'paint', C('magBoot'), C('sole'), { len: 0.31, h: 0.11 });
        b.add('root', 'steel', C('steel'), bx(0.135, 0.03, ft.L + 0.03, 0.008), [f.footX, 0.015, ft.z0 + ft.L / 2 + 0.005]);             // mag plate sole
        [-1, 1].forEach(function (k) { b.add('root', 'steel', C('steel'), cylZ(0.012, 0.012, 6), [f.footX + k * 0.069, 0.016, ft.z0 + ft.L * 0.5]); }); // plate bolts
        b.add('root', 'steel', C('steel'), bx(0.1, 0.045, 0.03, 0.01), [f.footX, 0.075, ft.z0 + ft.L + 0.002]);                         // toe guard
      });
    },
    C: function (b, H) { // bloused into mid-calf boots, hard-shell knee caps
      [-1, 1].forEach(function (s) {
        var f = frame(H, s), bootTop = f.ankleY + f.shinLen * 0.55;
        trousers(b, f, C('trouser'), true);
        b.add('root', 'cloth', C('trouser'), ball(0.074), [f.shinX, bootTop + 0.025, f.kneeZ + 0.008], null, { scale: [1, 0.6, 1] });            // the blousing over the boot top
        b.add('root', 'paint', C('shell'), ball(0.075, 12), [f.kneeX, f.kneeY - 0.005, f.kneeZ + 0.025], [-0.3, 0, 0], { scale: [0.85, 1.05, 0.7] }); // hard knee cap
        b.add('root', 'polymer', C('strap'), taperY(0.066, 0.066, 0.02, 12), [f.shinX, f.kneeY - 0.075, f.kneeZ + 0.005]);
        b.add('root', 'glove', C('boot'), taperY(0.06, 0.064, bootTop - f.ankleY + 0.03, 12), [f.shinX, (bootTop + f.ankleY) / 2, f.kneeZ + 0.008]); // tall boot shaft
        [0.35, 0.75].forEach(function (k) {
          var y = f.ankleY + (bootTop - f.ankleY) * k;
          b.add('root', 'polymer', C('strap'), taperY(0.067, 0.067, 0.02, 12), [f.shinX, y, f.kneeZ + 0.008]);                                    // buckle strap
          b.add('root', 'steel', C('steel'), bx(0.024, 0.028, 0.012, 0.004), [f.shinX + s * 0.045, y, f.kneeZ + 0.055], [0, s * 0.7, 0]);          // buckle
        });
        var ft = bootFoot(b, f, 'glove', C('boot'), C('sole'), {});
        b.add('root', 'steel', C('steel'), bx(0.104, 0.06, 0.06, 0.02), [f.footX, 0.07, ft.z0 + ft.L - 0.025]);                                    // steel toe cap
      });
    }
  };
  function lookOf(look) { var l = String(look || CONFIG.playerLegs.look || 'A').toUpperCase().charAt(0); return LOOKS[l] ? l : 'A'; }
  function build(look, seatH) {
    var H = seatH == null ? 0.46 : seatH, b = K().builder();
    LOOKS[lookOf(look)](b, H);
    var g = new THREE.Group(), m = b.build('legs:' + lookOf(look));
    m.traverse(function (o) { if (o.isMesh) { o.castShadow = false; o.receiveShadow = true; } });
    g.add(m); g.userData.tris = K().tris(m); return g;
  }
  return { build: build, looks: Object.keys(LOOKS), lookOf: lookOf };
})();
