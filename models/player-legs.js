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
  // 2026-11-27 (Laurent: "make looking down show a torso, not floating waist"): the torso on a 'spine' pivot at the waist, the
  // same jacket as the arms' sleeve, a belt over the trousers, up to the chest (the shoulders and arms are the viewmodel's).
  // parent / at: where the waist is; sy: the spine's length share (seated: shorter). CONFIG.playerLegs.stand.torso
  function addTorso(b, parent, at, TO, col, sy) {
    var T = TO.len * (sy || 1), jk = TO.jacket != null ? TO.jacket : col, wd = TO.width, dp = TO.depth, z = at[2] + (TO.z || 0);
    b.pivot('spine', parent, [at[0], at[1] + 0.02, z]);
    b.add('spine', 'cloth', jk, taperY(wd * 0.47, wd * 0.5, T * 0.55, 14), [0, T * 0.275, 0], null, { scale: [1, 1, dp / wd] });       // belly
    b.add('spine', 'cloth', jk, taperY(wd * 0.5, wd * 0.47, T * 0.4, 14), [0, T * 0.74, 0], null, { scale: [1, 1, dp / wd * 1.02] });  // chest, narrowing to the top
    b.add('spine', 'cloth', jk, taperY(wd * 0.47, wd * 0.3, T * 0.1, 14), [0, T * 0.99, -0.01], null, { scale: [1, 1, dp / wd * 0.95] }); // the slope to the collar
    b.add('spine', 'cloth', C('panel'), taperY(0.07, 0.065, 0.045, 14), [0, T * 1.05, -0.015], null, { scale: [1, 1, 0.9] });      // collar, closed over the neck
    b.add('spine', 'cloth', C('panel'), bx(0.02, T * 0.8, 0.012, 0.004), [0, T * 0.55, dp * 0.5 + 0.002]);                          // front seam
    [-1, 1].forEach(function (s) {
      b.add('spine', 'cloth', C('pocket'), bx(wd * 0.26, 0.11, 0.016, 0.006), [s * wd * 0.2, T * 0.72, dp * 0.5 + 0.004]);             // chest pocket
      b.add('spine', 'cloth', C('pocket'), bx(wd * 0.27, 0.028, 0.02, 0.006), [s * wd * 0.2, T * 0.72 + 0.06, dp * 0.5 + 0.006]);      // its flap
    });
    b.add(parent, 'polymer', C('strap'), taperY(wd * 0.5 + 0.006, wd * 0.5 + 0.006, 0.05, 16), [at[0], at[1] + 0.03, z], null, { scale: [1, 1, dp / wd + 0.02] }); // belt
    b.add(parent, 'steel', C('steel'), bx(0.06, 0.045, 0.012, 0.004), [at[0], at[1] + 0.03, z + dp * 0.5 + 0.012]);                   // buckle
  }

  function lookOf(look) { var l = String(look || CONFIG.playerLegs.look || 'A').toUpperCase().charAt(0); return LOOKS[l] ? l : 'A'; }
  function build(look, seatH) {
    var H = seatH == null ? 0.46 : seatH, b = K().builder();
    LOOKS[lookOf(look)](b, H);
    // 2026-11-27 (Laurent: yes to the torso on the seated legs too): the seat of the trousers and the torso, leaning back a little
    // (CONFIG.playerLegs.seatTorso), its length fitted so the chest top stays TO.neck under the seated eye (CONFIG.seats.eye)
    var TO = CONFIG.playerLegs.stand && CONFIG.playerLegs.stand.torso, ST = CONFIG.playerLegs.seatTorso, sy = 1;
    if (TO && TO.on && ST && ST.on) {
      var wy = H + ST.waist, v = H + CONFIG.seats.eye - TO.neck - (wy + 0.02);
      sy = Math.max(TO.squash[0], Math.min(TO.squash[1], v / (TO.len * Math.cos(ST.lean))));
      b.add('root', 'cloth', C('trouser'), ball(0.17, 12), [0, H + 0.06, ST.z + 0.03], null, { scale: [1.0, 0.42, 0.75] }); // the seat of the trousers
      addTorso(b, 'root', [0, wy, ST.z - (TO.z || 0)], TO, C('trouser'), sy);
    }
    var g = new THREE.Group(), m = b.build('legs:' + lookOf(look));
    if (m.userData.parts && m.userData.parts.spine && ST) m.userData.parts.spine.rotation.x = -ST.lean;
    m.traverse(function (o) { if (o.isMesh) { o.castShadow = false; o.receiveShadow = true; } });
    g.add(m); g.userData.tris = K().tris(m); return g;
  }

  // ---- Standing legs (2026-11-27, Laurent: "add the legs to the character even when not sitting down, particularly for the
  // leech interaction"). The same three looks, in a jointed rig: pelvis > hipL / hipR > kneeL / kneeR > ankleL / ankleR.
  // Origin on the floor under the hips; +z forward, +x the player's left (as the seated legs, turned the same way by game.js).
  // Each pivot is at its joint; the thigh and shin hang straight down (-y) at rest, the foot points along +z.
  // PlayerLegs.buildStanding(look) -> THREE.Group, userData.parts = the pivots, userData.dims = { L1, L2, AY, H0, side }
  function buildStanding(look) {
    var D = CONFIG.playerLegs.stand, L1 = D.thigh, L2 = D.shin, AY = D.ankle, H0 = L1 + L2 + AY - D.bend, W = D.side;
    var lk = lookOf(look), b = K().builder();
    b.pivot('pelvis', 'root', [0, H0, 0]);
    var col = C('trouser'), wide = lk !== 'A', e = wide ? 0.008 : 0;
    // the hips: a low rounded seat of trouser joining the thighs
    b.add('pelvis', 'cloth', col, ball(0.17, 12), [0, 0.0, -0.015], null, { scale: [1.0, 0.42, 0.6] });
    // 2026-11-27 (Laurent: "make looking down show a torso, not floating waist"): the torso on a spine pivot at the waist, the
    // same jacket as the arms' sleeve, a belt over the trousers. game.js (legsStand) bends and rolls the spine so its top stays
    // under the eye (crouch, lean). It stops at the chest: the shoulders and arms are the viewmodel's. CONFIG.playerLegs.stand.torso
    if (D.torso && D.torso.on) addTorso(b, 'pelvis', [0, 0, 0], D.torso, col, 1);
    [1, -1].forEach(function (s) {
      var n = s > 0 ? 'L' : 'R', hip = 'hip' + n, knee = 'knee' + n, ank = 'ankle' + n;
      b.pivot(hip, 'pelvis', [s * W, 0, 0]); b.pivot(knee, hip, [0, -L1, 0]); b.pivot(ank, knee, [0, -L2, 0]);
      // trousers: thigh, knee, shin, calf
      b.add(hip, 'cloth', col, taperY(0.066 + e, 0.09 + e, L1 + 0.04), [0, -L1 / 2 + 0.02, 0]);
      b.add(knee, 'cloth', col, ball(0.066 + e), [0, 0, 0.004], null, { scale: [1, 1.05, 1.1] });
      b.add(knee, 'cloth', col, taperY(0.05 + e, 0.062 + e, L2), [0, -L2 / 2, 0]);
      b.add(knee, 'cloth', col, ball(0.058 + e), [0, -L2 * 0.3, -0.018], null, { scale: [1, 1.9, 1] });
      var ay = -L2; // the ankle, in the knee's space
      if (lk === 'A') {
        b.add(hip, 'cloth', C('pocket'), bx(0.02, 0.16, 0.1, 0.008), [s * 0.083, -0.17, 0]);                        // cargo pocket
        b.add(hip, 'cloth', C('pocket'), bx(0.024, 0.03, 0.11, 0.006), [s * 0.084, -0.09, 0]);                       // its flap
        b.add(knee, 'polymer', C('pad'), bx(0.12, 0.15, 0.045, 0.02), [0, -0.01, 0.066], [-0.1, 0, 0]);             // knee pad
        b.add(knee, 'polymer', C('strap'), taperY(0.066, 0.066, 0.022, 12), [0, -0.075, 0]);
        b.add(knee, 'glove', C('boot'), taperY(0.06, 0.058, 0.14, 12), [0, ay + 0.03, 0]);                          // boot shaft
      } else if (lk === 'B') {
        b.add(knee, 'cloth', C('panel'), bx(0.13, 0.16, 0.03, 0.014), [0, -0.015, 0.066], [-0.08, 0, 0]);
        b.add(knee, 'cloth', C('panel'), bx(0.09, L2 * 0.5, 0.016, 0.006), [0, -L2 * 0.5, 0.062]);
        b.add(hip, 'cloth', C('panel'), bx(0.012, L1 * 0.85, 0.02), [s * 0.085, -L1 / 2, 0]);                       // seam welt
        b.add(knee, 'paint', C('magBoot'), taperY(0.072, 0.068, 0.16, 12), [0, ay + 0.04, 0]);
        b.add(knee, 'steel', C('steel'), cylY(0.078, 0.03, 10), [0, ay + 0.12, 0]);                                  // ankle ring
      } else {
        var top = L2 * 0.55;
        b.add(knee, 'cloth', col, ball(0.074), [0, ay + top + 0.025, 0.002], null, { scale: [1, 0.6, 1] });         // blousing
        b.add(knee, 'paint', C('shell'), ball(0.075, 12), [0, -0.005, 0.025], [-0.15, 0, 0], { scale: [0.85, 1.05, 0.7] }); // knee cap
        b.add(knee, 'polymer', C('strap'), taperY(0.066, 0.066, 0.02, 12), [0, -0.075, 0]);
        b.add(knee, 'glove', C('boot'), taperY(0.06, 0.064, top + 0.03, 12), [0, ay + top / 2, 0.002]);            // tall boot shaft
        [0.35, 0.75].forEach(function (k) {
          var y = ay + top * k;
          b.add(knee, 'polymer', C('strap'), taperY(0.067, 0.067, 0.02, 12), [0, y, 0.002]);
          b.add(knee, 'steel', C('steel'), bx(0.024, 0.028, 0.012, 0.004), [s * 0.045, y, 0.049], [0, s * 0.7, 0]);  // buckle
        });
      }
      // the foot, in the ankle's space: the floor is AY below, the heel a little behind the ankle
      var big = lk === 'B', Lf = big ? 0.31 : 0.29, h = big ? 0.11 : 0.1, z0 = -0.08, zc = z0 + Lf / 2, fl = -AY;
      var kind = big ? 'paint' : 'glove', bc = big ? C('magBoot') : C('boot');
      b.add(ank, kind, bc, bx(0.11, h, Lf, 0.03), [0, fl + 0.035 + h / 2, zc]);
      b.add(ank, kind, bc, bx(0.1, h * 0.75, 0.08, 0.035), [0, fl + 0.035 + h * 0.37, z0 + Lf - 0.03]);
      b.add(ank, 'polymer', C('sole'), bx(0.12, 0.035, Lf + 0.02, 0.008), [0, fl + 0.0175, zc + 0.005]);
      b.add(ank, 'polymer', C('sole'), bx(0.122, 0.012, Lf * 0.3, 0.004), [0, fl + 0.04, z0 + 0.05]);
      if (lk === 'A') b.add(ank, 'polymer', C('strap'), bx(0.06, 0.012, 0.14), [0, fl + 0.14, z0 + 0.12], [-0.35, 0, 0]);
      if (lk === 'B') {
        b.add(ank, 'steel', C('steel'), bx(0.135, 0.03, Lf + 0.03, 0.008), [0, fl + 0.015, zc + 0.005]);
        b.add(ank, 'steel', C('steel'), bx(0.1, 0.045, 0.03, 0.01), [0, fl + 0.075, z0 + Lf + 0.002]);
      }
      if (lk === 'C') b.add(ank, 'steel', C('steel'), bx(0.104, 0.06, 0.06, 0.02), [0, fl + 0.07, z0 + Lf - 0.025]);
    });
    var g = b.build('standLegs:' + lk);
    g.traverse(function (o) { if (o.isMesh) { o.castShadow = false; o.receiveShadow = true; } });
    g.userData.dims = { L1: L1, L2: L2, AY: AY, H0: H0, side: W, T: D.torso && D.torso.on ? D.torso.len : 0 };
    g.userData.tris = K().tris(g);
    return g;
  }

  // Two-bone leg (sagittal plane, plus a hip roll for a sideways foot): the hip at height H over the floor, the ankle wanted at
  // (x side, y lift over its rest height, z forward) from under the hip. Sets the hip, knee and ankle turns; the foot stays level.
  function solve(P, d, H, x, y, z, toe) {
    var L1 = d.L1, L2 = d.L2, dy = Math.max(0.05, H - (d.AY + y)), dz = z;
    var Dm = Math.min(L1 + L2 - 1e-3, Math.max(0.12, Math.hypot(dz, dy)));
    var beta = Math.atan2(dz, dy);
    var ca = (L1 * L1 + Dm * Dm - L2 * L2) / (2 * L1 * Dm), cg = (L1 * L1 + L2 * L2 - Dm * Dm) / (2 * L1 * L2);
    var alpha = Math.acos(Math.max(-1, Math.min(1, ca))), gam = Math.PI - Math.acos(Math.max(-1, Math.min(1, cg)));
    P.hip.rotation.set(-(beta + alpha), 0, Math.atan2(x, dy));
    P.knee.rotation.set(gam, 0, 0);
    P.ankle.rotation.set(beta + alpha - gam - (toe || 0), 0, -Math.atan2(x, dy));
  }

  return { build: build, buildStanding: buildStanding, solve: solve, looks: Object.keys(LOOKS), lookOf: lookOf };
})();
