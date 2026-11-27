// The other four HUB traders (3D Assets, 2026-11-26, Laurent: "make models for the other traders, so they aren't just grey
// boxes in the hub"). Built from Laurent's portraits look/traders/source/<id>.png like the Old Man (models/old-man.js), whose
// builder and pose solver they share (OldManModel.kit).
// TraderModels.make(id, { pose }) -> THREE.Group; id 'doctor' | 'matron' | 'prisoner' | 'scrapper'.
//   faces +z, 1 unit = 1 m. pose 'stand': origin at the feet; 'sit': origin at the seat surface.
//   group.userData: { id, parts (named pivots), tris, top (head top, for the name plate), pose }
// Pivots as the Old Man's: hips > spine > neck > head; spine > armR/L > foreR/L > handR/L; hips > legR/L > shinR/L
// (R = the trader's right, -x). Flat-shaded colours, one merged mesh per pivot and colour.
// Colours, sizes and poses: CONFIG.hubWalk.traderLooks[id], over DEFAULTS below. The portraits show the head and shoulders;
// everything below the chest is [CLAUDE] (listed per trader), as for the Old Man (R1312).
var TraderModels = (function () {
  var PI = Math.PI;
  var SPH = function (r, w, h) { return new THREE.SphereGeometry(r, w || 8, h || 6); };
  var CAP = function (r, frac, w, h) { return new THREE.SphereGeometry(r, w || 12, h || 8, 0, PI * 2, 0, PI * frac); };
  var CYL = function (rt, rb, h, s) { return new THREE.CylinderGeometry(rt, rb, h, s || 8); };
  var RING = function (rt, rb, h, s, from, len) { return new THREE.CylinderGeometry(rt, rb, h, s || 12, 1, true, from || 0, len || PI * 2); };
  var BOX = function (w, h, d) { return new THREE.BoxGeometry(w, h, d); };
  var ICO = function (r) { return new THREE.IcosahedronGeometry(r, 0); };
  var CONE = function (r, h, s) { return new THREE.ConeGeometry(r, h, s || 4); };

  // Model-space numbers below are for a 1.8 m figure (the Old Man's frame); `scale` sizes the whole trader.
  // arms: 'hang' | 'pockets' | 'crossed' (standing), 'lap' (seated). Arm targets are for the trader's left (+x), mirrored;
  // `R` overrides for the right arm (still written for the left side, so x is mirrored).
  var DEFAULTS = {
    // Portrait: messy black hair, round gold wire glasses with rose lenses, big pointed ears, a long gaunt face and long neck,
    // an off-white coat with wide lapels over a dark purple shirt, a black stethoscope round the neck with a brass chest piece.
    // [CLAUDE]: the coat to the knee (a lab coat), dark trousers, black shoes, hands in the coat pockets, tall and thin.
    doctor: {
      scale: 1.04, neck: 0.13, stoop: 0.05, neckFwd: 0.12, head: [0.02, 0, 0],
      build: { shoulder: 0.19, chest: 0.175, waist: 0.15, hip: 0.16, depth: 0.62 }, coat: 0.52, arms: 'pockets',
      armTargets: { elbow: [0.25, 1.12, -0.03], wrist: [0.19, 0.9, 0.07], hand: [0.15, 0, 0] },
      colours: { coat: 0xd6d0bb, coatShade: 0xa8a38e, shirt: 0x4b3552, trousers: 0x24232b, boot: 0x131313,
                 skin: 0xcdbf9a, flush: 0xc58866, hair: 0x15171a, rim: 0xb8963e, lens: 0xb8606c, tube: 0x18191b, brass: 0xb8963e },
      lensGlow: 0.3
    },
    // Portrait: long dark wavy hair, a smirk with red lips, half-shut eyes, chin up; a light khaki trench coat with wide lapels
    // and shoulder straps over a dark turtleneck; arms crossed.
    // [CLAUDE]: the trench coat to the knee with a belt, dark trousers, dark boots.
    matron: {
      scale: 0.97, neck: 0.1, stoop: -0.03, neckFwd: 0, head: [-0.14, 0.12, 0.04],
      build: { shoulder: 0.185, chest: 0.18, waist: 0.15, hip: 0.175, depth: 0.66 }, coat: 0.5, arms: 'crossed',
      armTargets: { elbow: [0.2, 1.12, 0.13], wrist: [-0.1, 1.19, 0.19], hand: [0, 0, 0],
                    R: { elbow: [0.2, 1.15, 0.17], wrist: [-0.1, 1.23, 0.24] } },
      colours: { coat: 0xb9ab82, coatShade: 0x857a5c, belt: 0x8e8262, shirt: 0x2a1c24, trousers: 0x1e1b20, boot: 0x141214,
                 skin: 0xe2bf9e, flush: 0xd29a84, hair: 0x141215, eye: 0x2a1a18, lip: 0xa8424a }
    },
    // Portrait: very pale face, black hair with a fringe swept across, blood spatter on the right cheek, eyes shut, head bowed;
    // a red coat with a high turned-up collar and dark buttons.
    // [CLAUDE]: the coat to mid-thigh, dark trousers, dark boots; seated on the bunk's edge, hands in the lap, knees together.
    prisoner: {
      scale: 0.95, neck: 0.1, stoop: 0.08,
      build: { shoulder: 0.175, chest: 0.17, waist: 0.145, hip: 0.17, depth: 0.64 }, coat: 0.3, arms: 'lap',
      sit: { lean: 0.2, neck: 0.16, head: [0.3, -0.3, -0.12], thighUp: 0, splay: 0.05,
             soleY: -0.47, feetX: 0.11, feetZ: 0.44,              // soles on the cell floor (the bunk's seat 0.5 m)
             elbow: [0.19, 0.24, 0.08], wrist: [0.06, 0.13, 0.3], hand: [0.7, 0, -0.5] },
      colours: { coat: 0xb3121c, coatShade: 0x6e0b12, button: 0x2a0c0e, trousers: 0x1a1719, boot: 0x121012,
                 skin: 0xe6e0c8, flush: 0xd8b8a8, hair: 0x0e0f12, eye: 0x2a2224, lip: 0x4a2a2c, blood: 0xb0141c }
    },
    // Portrait: a grey knit beanie patched with tan and brown squares, long dark curly hair, a dark beard and moustache, a big
    // nose, a smile; an olive drab jacket with a high collar and a shoulder strap.
    // [CLAUDE]: the jacket to the hips with chest pockets, drab cargo trousers, heavy boots, arms hanging loose.
    scrapper: {
      scale: 1.0, neck: 0.1, stoop: 0.08, neckFwd: 0.04, head: [0.02, 0.22, 0.06],
      build: { shoulder: 0.205, chest: 0.19, waist: 0.17, hip: 0.17, depth: 0.7 }, coat: 0.14, arms: 'hang',
      colours: { coat: 0x585c4b, coatShade: 0x3b3e33, trousers: 0x3d3d33, pocket: 0x33332a, boot: 0x1f1b17,
                 skin: 0xc8957a, flush: 0xc2705c, hair: 0x1d1611, beard: 0x2b2119, eye: 0x221812,
                 beanie: 0x7b8080, beanieDark: 0x5f6464, patch: 0xa88a58, patch2: 0x6b5a42 }
    }
  };

  function spec(id) {
    var d = DEFAULTS[id]; if (!d) return null;
    var c = (typeof CONFIG !== 'undefined' && CONFIG.hubWalk && CONFIG.hubWalk.traderLooks && CONFIG.hubWalk.traderLooks[id]) || {};
    var s = Object.assign({}, d, c);
    s.colours = Object.assign({}, d.colours, c.colours || {});
    s.build = Object.assign({}, d.build, c.build || {});
    if (d.sit || c.sit) s.sit = Object.assign({}, d.sit || {}, c.sit || {});
    if (d.armTargets || c.armTargets) s.armTargets = Object.assign({}, d.armTargets || {}, c.armTargets || {});
    return s;
  }

  // rotation [x, y, z] that turns +y onto direction v
  var Q = new THREE.Quaternion(), E = new THREE.Euler(), UP = new THREE.Vector3(0, 1, 0);
  function dirRot(v) { Q.setFromUnitVectors(UP, new THREE.Vector3(v[0], v[1], v[2]).normalize()); E.setFromQuaternion(Q); return [E.x, E.y, E.z]; }
  // a cylinder from a to b (pivot space)
  function rod(B, pivot, colour, a, b, r) {
    var d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], len = Math.sqrt(d[0] * d[0] + d[1] * d[1] + d[2] * d[2]);
    B.add(pivot, colour, CYL(r, r, len, 5), [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2], dirRot(d));
  }
  function chain(B, pivot, colour, pts, r) { for (var i = 1; i < pts.length; i++) rod(B, pivot, colour, pts[i - 1], pts[i], r); }

  // ---- the body every trader shares: coat or jacket over the torso and down to `coat` m below the hips, sleeves, trousers, boots
  function body(B, S, sit) {
    var b = S.build, front = b.chest * b.depth, len = S.coat || 0;
    B.add('spine', 'coat', CYL(b.chest, b.waist, 0.44, 12), [0, 0.22, 0], null, [1, 1, b.depth]);                 // chest and belly
    B.add('spine', 'coat', SPH(b.shoulder, 12, 6), [0, 0.41, 0], null, [1.02, 0.32, b.depth * 1.12]);              // round shoulders
    B.add('hips', 'coat', CYL(b.waist + 0.012, b.hip, 0.2, 12), [0, 0, 0], null, [1, 1, b.depth + 0.1]);           // hips
    if (len > 0.15) {
      if (sit) {
        var over = Math.min(len, 0.42);
        B.add('hips', 'coat', BOX(b.hip * 2 + 0.03, 0.05, over), [0, -0.02, over / 2 - 0.02]);                     // over the thighs
        B.add('hips', 'coat', BOX(b.hip * 2 + 0.04, 0.05, 0.12), [0, -0.06, -0.05]);                                 // tucked under on the seat
        if (len > 0.42) B.add('hips', 'coatShade', BOX(b.hip * 2, len - 0.42, 0.04), [0, -0.02 - (len - 0.42) / 2, over - 0.01], [0.15, 0, 0]); // hem falling past the knees
      } else {
        B.add('hips', 'coat', RING(b.hip + 0.004, b.hip + 0.03 + len * 0.08, len, 12), [0, -0.1 - len / 2, 0], null, [1, 1, b.depth + 0.12]); // skirt
        B.add('hips', 'coatShade', RING(b.hip + 0.03 + len * 0.08, b.hip + 0.033 + len * 0.08, 0.03, 12), [0, -0.1 - len + 0.015, 0], null, [1, 1, b.depth + 0.12]); // hem
      }
    } else if (len > 0) {
      B.add('hips', 'coat', RING(b.hip + 0.006, b.hip + 0.016, len, 12), [0, -0.1 - len / 2 + 0.02, 0], null, [1, 1, b.depth + 0.12]); // jacket bottom
    }
    B.add('neck', 'skin', CYL(0.05, 0.056, (S.neck || 0.1) + 0.02, 8), [0, (S.neck || 0.1) / 2, 0.005]);            // neck
    ['R', 'L'].forEach(function (n) {
      var sl = b.shoulder > 0.195 ? 0.058 : 0.053;
      B.add('arm' + n, 'coat', CYL(sl, sl - 0.006, 0.3, 8), [0, -0.14, 0]);                                         // upper sleeve
      B.add('fore' + n, 'coat', CYL(sl - 0.006, sl - 0.01, 0.24, 8), [0, -0.11, 0]);                                // forearm sleeve
      B.add('fore' + n, 'coatShade', CYL(sl - 0.008, sl - 0.008, 0.04, 8), [0, -0.22, 0]);                          // cuff
      B.add('hand' + n, 'skin', BOX(0.07, 0.095, 0.03), [0, -0.04, 0]);                                              // hand
      B.add('hand' + n, 'skin', BOX(0.02, 0.05, 0.02), [n === 'R' ? 0.038 : -0.038, -0.02, 0.015], [0, 0, n === 'R' ? 0.5 : -0.5]); // thumb
      B.add('leg' + n, 'trousers', CYL(0.075, 0.06, 0.42, 8), [0, -0.21, 0]);
      B.add('shin' + n, 'trousers', CYL(0.058, 0.05, 0.4, 8), [0, -0.2, 0]);
      B.add('shin' + n, 'boot', CYL(0.055, 0.058, 0.12, 8), [0, -0.38, 0]);
      B.add('shin' + n, 'boot', BOX(0.1, 0.07, 0.25), [0, -0.44, 0.06]);                                             // foot
    });
    return front;
  }

  // ---- each trader's head (head pivot: origin at the base of the skull, face to +z) and what they wear over the body
  var DRESS = {
    doctor: function (B, S, front) {
      // head: a long gaunt face, square jaw, high cheekbones
      B.add('head', 'skin', SPH(0.1, 12, 9), [0, 0.13, 0], null, [0.86, 1.12, 0.98]);
      B.add('head', 'skin', SPH(0.07, 10, 6), [0, 0.045, 0.03], null, [0.98, 1.05, 0.92]);
      B.add('head', 'skin', SPH(0.03, 7, 5), [0, 0.022, 0.068], null, [1.25, 0.8, 0.9]);                              // strong chin
      [-1, 1].forEach(function (sx) {
        B.add('head', 'skin', SPH(0.024, 7, 5), [sx * 0.055, 0.103, 0.074], null, [1, 0.7, 0.8]);                  // cheekbones
        B.add('head', 'flush', SPH(0.034, 7, 6), [sx * 0.088, 0.12, -0.005], [0, sx * 0.65, sx * -0.15], [0.3, 1.2, 0.75]); // big ears
        B.add('head', 'flush', CONE(0.014, 0.045, 4), [sx * 0.101, 0.168, -0.012], [0, 0, sx * -0.45]);            // their points
        B.add('head', 'hair', BOX(0.045, 0.011, 0.012), [sx * 0.038, 0.16, 0.098], [0, 0, sx * 0.25]);             // brows, a frown
        B.add('head', 'rim', new THREE.TorusGeometry(0.026, 0.0035, 4, 14), [sx * 0.038, 0.13, 0.104]);            // round wire rims
        B.add('head', 'lens', new THREE.CircleGeometry(0.024, 14), [sx * 0.038, 0.13, 0.105]);                     // rose lenses
        B.add('head', 'rim', BOX(0.004, 0.004, 0.11), [sx * 0.086, 0.132, 0.05], [0, sx * -0.2, 0]);               // temple arms
      });
      B.add('head', 'rim', BOX(0.026, 0.004, 0.004), [0, 0.134, 0.106]);                                           // bridge
      B.add('head', 'skin', SPH(0.019, 6, 5), [0, 0.108, 0.1], [0.25, 0, 0], [0.75, 1.5, 1.05]);                    // nose
      // messy black hair: a full cap tipped back to a high hairline, flat strands lying out over the brow, the sides and the back
      B.add('head', 'hair', CAP(0.11, 0.5), [0, 0.158, -0.015], [-0.42, 0, 0], [0.95, 1.12, 1.04]);
      [[0.2, 0.5, 0.8, 0.1], [-0.3, 0.45, 0.8, 0.09], [0.6, 0.5, 0.4, 0.12], [-0.6, 0.55, 0.4, 0.11], [0.9, 0.35, -0.1, 0.12],
       [-0.9, 0.4, -0.1, 0.1], [0.6, 0.45, -0.7, 0.11], [-0.6, 0.45, -0.7, 0.11], [0, 0.4, -1, 0.1], [0.1, 0.9, 0.2, 0.08],
       [0.4, 0.85, -0.3, 0.09], [-0.4, 0.85, -0.2, 0.08], [1, 0.1, 0.2, 0.09], [0.75, 0.7, 0.1, 0.1]].forEach(function (h) {
        var l = Math.sqrt(h[0] * h[0] + h[1] * h[1] + h[2] * h[2]), d = [h[0] / l, h[1] / l, h[2] / l], L = h[3];
        B.add('head', 'hair', CONE(0.034, L, 4), [d[0] * (0.085 + L * 0.3), 0.165 + d[1] * (0.085 + L * 0.3), -0.01 + d[2] * (0.09 + L * 0.3)], dirRot(d), [1, 1, 0.45]);
      });
      // coat: open over the purple shirt, wide lapels, a collar standing behind the neck, pocket slits
      B.add('spine', 'shirt', CONE(0.075, 0.22, 3), [0, 0.33, front - 0.006], [0, 0, PI], [1, 1, 0.25]);
      B.add('neck', 'shirt', RING(0.062, 0.066, 0.05, 10, PI * 0.15, PI * 1.7), [0, 0.005, 0.004]);               // shirt collar
      [-1, 1].forEach(function (sx) {
        B.add('spine', 'coat', BOX(0.07, 0.21, 0.014), [sx * 0.058, 0.33, front + 0.004], [0, sx * -0.15, sx * -0.33]); // lapels, wide at the collar, meeting low
        B.add('hips', 'coatShade', BOX(0.1, 0.012, 0.012), [sx * 0.11, -0.12, S.build.hip * (S.build.depth + 0.12) + 0.006], [0, sx * -0.4, 0]); // pockets
      });
      B.add('neck', 'coat', RING(0.08, 0.095, 0.08, 12, PI * 0.3, PI * 1.4), [0, 0.0, -0.005]);                    // coat collar
      // stethoscope: round the back of the neck, both tubes down the chest, the brass chest piece on their left
      B.add('spine', 'tube', new THREE.TorusGeometry(0.078, 0.007, 4, 14, PI), [0, 0.455, 0.0], [-PI / 2, 0, 0]);
      chain(B, 'spine', 'tube', [[0.078, 0.455, 0], [0.085, 0.42, front * 0.7], [0.07, 0.3, front + 0.012], [0.045, 0.19, front + 0.016]], 0.007);
      chain(B, 'spine', 'tube', [[-0.078, 0.455, 0], [-0.085, 0.42, front * 0.7], [-0.075, 0.3, front + 0.012], [-0.065, 0.24, front + 0.014]], 0.007);
      B.add('spine', 'brass', CYL(0.022, 0.022, 0.012, 10), [0.045, 0.175, front + 0.02], [PI / 2, 0, 0]);
      B.add('spine', 'brass', SPH(0.01, 6, 4), [-0.065, 0.232, front + 0.016]);
    },

    matron: function (B, S, front) {
      B.add('head', 'skin', SPH(0.098, 12, 9), [0, 0.13, 0], null, [0.86, 1.06, 0.97]);
      B.add('head', 'skin', SPH(0.066, 10, 6), [0, 0.055, 0.03], null, [0.95, 0.9, 0.92]);
      B.add('head', 'skin', SPH(0.02, 6, 5), [0, 0.03, 0.083], null, [1.2, 0.9, 0.8]);                              // chin
      B.add('head', 'skin', SPH(0.016, 6, 5), [0, 0.11, 0.097], [0.25, 0, 0], [0.8, 1.35, 1]);                       // nose
      [-1, 1].forEach(function (sx) {
        B.add('head', 'skin', SPH(0.018, 7, 5), [sx * 0.048, 0.097, 0.068], null, [1, 0.7, 0.7]);                   // smiling cheeks
        B.add('head', 'eye', BOX(0.03, 0.007, 0.006), [sx * 0.036, 0.132, 0.093], [0, 0, sx * -0.08]);             // half-shut eyes
        B.add('head', 'hair', BOX(0.04, 0.009, 0.01), [sx * 0.037, 0.154, 0.095], [0, 0, sx * -0.12]);             // brows
      });
      B.add('head', 'lip', BOX(0.034, 0.009, 0.008), [0.004, 0.067, 0.092], [0, 0, 0.12]);                         // the smirk, red lips
      B.add('head', 'lip', BOX(0.024, 0.007, 0.008), [0.003, 0.059, 0.09], [0, 0, 0.06]);
      // long dark wavy hair: a cap with a middle part, curtains framing the face, down the back to below the shoulders
      B.add('head', 'hair', CAP(0.106, 0.55), [0, 0.15, -0.012], [-0.35, 0, 0], [0.98, 1.08, 1.04]);
      [-1, 1].forEach(function (sx) {
        B.add('head', 'hair', SPH(0.05, 8, 6), [sx * 0.078, 0.15, -0.01], null, [0.9, 1.2, 1.1]);                  // volume at the sides
        B.add('head', 'hair', BOX(0.045, 0.27, 0.09), [sx * 0.086, 0.03, 0.0], [0, 0, sx * 0.08]);                 // curtains over the ears
        B.add('head', 'hair', ICO(0.04), [sx * 0.1, -0.11, 0.0], [0.3, 0.5, 0.2], [0.9, 1.3, 1]);                  // wavy ends
        B.add('head', 'hair', ICO(0.042), [sx * 0.065, -0.22, -0.07], [0.5, 0.2, 0.4], [1, 1.3, 0.8]);
      });
      B.add('head', 'hair', BOX(0.2, 0.4, 0.07), [0, -0.06, -0.075], [0.12, 0, 0]);                               // down the back
      B.add('head', 'hair', ICO(0.045), [0, -0.26, -0.1], [0.2, 0.7, 0], [1.6, 1, 0.7]);
      // turtleneck, the trench coat's lapels, collar, shoulder straps and belt
      B.add('neck', 'shirt', CYL(0.058, 0.062, 0.11, 10), [0, 0.04, 0.004]);
      B.add('neck', 'shirt', CYL(0.068, 0.068, 0.035, 10), [0, -0.005, 0.004]);                                    // the fold
      B.add('spine', 'shirt', CONE(0.085, 0.25, 3), [0, 0.32, front - 0.006], [0, 0, PI], [1, 1, 0.25]);
      B.add('neck', 'coat', RING(0.09, 0.1, 0.08, 12, PI * 0.3, PI * 1.4), [0, 0.0, -0.005]);                       // collar
      [-1, 1].forEach(function (sx) {
        B.add('spine', 'coat', BOX(0.09, 0.22, 0.016), [sx * 0.07, 0.33, front + 0.006], [0, sx * -0.2, sx * -0.4]); // wide lapels
        B.add('spine', 'coatShade', BOX(0.11, 0.015, 0.05), [sx * 0.135, 0.435, 0], [0, 0, sx * -0.25]);             // shoulder straps
        B.add('spine', 'belt', SPH(0.012, 5, 4), [sx * 0.1, 0.45, 0.02]);                                          // their buttons
      });
      B.add('spine', 'belt', CYL(S.build.waist + 0.01, S.build.waist + 0.01, 0.045, 12), [0, 0.02, 0], null, [1, 1, S.build.depth + 0.06]); // belt
      B.add('spine', 'coatShade', BOX(0.04, 0.035, 0.012), [0, 0.02, S.build.waist * (S.build.depth + 0.06) + 0.006]); // buckle
    },

    prisoner: function (B, S, front) {
      B.add('head', 'skin', SPH(0.096, 12, 9), [0, 0.13, 0], null, [0.84, 1.06, 0.96]);
      B.add('head', 'skin', SPH(0.064, 10, 6), [0, 0.055, 0.03], null, [0.92, 0.92, 0.92]);
      B.add('head', 'skin', SPH(0.018, 6, 5), [0, 0.028, 0.082], null, [1.2, 0.9, 0.8]);                            // chin
      B.add('head', 'skin', SPH(0.016, 6, 5), [0, 0.11, 0.096], [0.3, 0, 0], [0.75, 1.4, 1.05]);                     // nose
      [-1, 1].forEach(function (sx) {
        B.add('head', 'skin', SPH(0.017, 7, 5), [sx * 0.05, 0.1, 0.066], null, [1, 0.7, 0.7]);                     // cheekbones
        B.add('head', 'eye', BOX(0.03, 0.005, 0.006), [sx * 0.036, 0.128, 0.093], [0, 0, sx * -0.15]);             // eyes shut
        B.add('head', 'hair', BOX(0.04, 0.009, 0.01), [sx * 0.036, 0.152, 0.094], [0, 0, sx * 0.18]);              // brows, a frown
      });
      B.add('head', 'lip', BOX(0.026, 0.007, 0.008), [0, 0.064, 0.09]);
      // blood spatter on the right cheek (-x)
      [[-0.058, 0.1, 0.076, 0.011], [-0.068, 0.116, 0.066, 0.008], [-0.05, 0.086, 0.08, 0.007], [-0.073, 0.094, 0.06, 0.009],
       [-0.062, 0.127, 0.07, 0.006], [-0.045, 0.108, 0.082, 0.005]].forEach(function (p) {
        B.add('head', 'blood', SPH(p[3], 6, 4), [p[0], p[1], p[2]], [0, -0.6, 0], [1, 1, 0.3]);
      });
      B.add('head', 'blood', BOX(0.004, 0.05, 0.004), [-0.068, 0.07, 0.066], [0, -0.6, 0.05]);                       // a run down the cheek
      // black hair: a cap, a fringe swept across to the left, a lock down the left of the face, long at the back
      B.add('head', 'hair', CAP(0.104, 0.55), [0, 0.15, -0.012], [-0.3, 0, 0], [0.96, 1.08, 1.04]);
      B.add('head', 'hair', BOX(0.13, 0.05, 0.03), [0.02, 0.17, 0.092], [0.15, 0, -0.35]);                          // fringe
      B.add('head', 'hair', BOX(0.04, 0.2, 0.05), [0.078, 0.07, 0.05], [0.1, 0, 0.12]);                             // lock on the left
      B.add('head', 'hair', BOX(0.035, 0.2, 0.07), [-0.084, 0.06, -0.02], [0, 0, -0.06]);                         // behind the right ear
      B.add('head', 'hair', BOX(0.2, 0.2, 0.07), [0, 0.04, -0.075], [0.12, 0, 0]);                                  // the back of the head
      B.add('spine', 'hair', BOX(0.19, 0.3, 0.05), [0, 0.37, -front - 0.03], [-0.08, 0, 0]);                       // falling down the back (on the spine, so it hangs when she bows)
      // red coat: high turned-up collar open at the front, a lapel flap, the closure and dark buttons
      B.add('neck', 'coat', RING(0.098, 0.084, 0.1, 12, PI * 0.25, PI * 1.5), [0, 0.02, -0.012]);
      B.add('neck', 'coatShade', RING(0.095, 0.081, 0.1, 12, PI * 0.25, PI * 1.5), [0, 0.02, -0.012]);           // its inside, darker
      B.add('spine', 'coat', BOX(0.08, 0.12, 0.016), [-0.06, 0.37, front + 0.008], [0, 0.15, 0.4]);
      B.add('spine', 'coatShade', BOX(0.012, 0.42, 0.008), [0.025, 0.2, front + 0.003]);
      [0.36, 0.25, 0.14, 0.04].forEach(function (y) { B.add('spine', 'button', SPH(0.013, 6, 4), [0.048, y, front + 0.006], null, [1, 1, 0.6]); });
    },

    scrapper: function (B, S, front) {
      B.add('head', 'skin', SPH(0.1, 12, 9), [0, 0.13, 0], null, [0.9, 1.05, 1]);
      B.add('head', 'beard', SPH(0.078, 10, 7), [0, 0.045, 0.035], null, [1.05, 0.95, 0.95]);                        // full beard over the jaw
      B.add('head', 'beard', SPH(0.03, 7, 5), [0, 0.008, 0.082], null, [1.2, 1.1, 0.9]);                             // its point
      [-1, 1].forEach(function (sx) {
        B.add('head', 'skin', SPH(0.02, 7, 5), [sx * 0.047, 0.1, 0.07], null, [1, 0.75, 0.7]);                     // smiling cheeks above the beard
        B.add('head', 'beard', BOX(0.04, 0.014, 0.02), [sx * 0.021, 0.071, 0.1], [0, 0, sx * -0.3]);               // moustache
        B.add('head', 'eye', BOX(0.03, 0.006, 0.006), [sx * 0.037, 0.13, 0.097], [0, 0, sx * 0.12]);               // squint
        B.add('head', 'hair', BOX(0.044, 0.012, 0.012), [sx * 0.038, 0.152, 0.099], [0, 0, sx * -0.1]);           // brows
      });
      B.add('head', 'skin', SPH(0.023, 6, 5), [0, 0.108, 0.104], [0.25, 0, 0], [0.85, 1.45, 1.25]);                 // big nose
      B.add('head', 'flush', SPH(0.013, 6, 5), [0, 0.092, 0.116], null, [1, 0.9, 0.9]);                            // its tip
      // the patched grey beanie: a tall slouchy cap, the folded band low over the brow, patches sewn on
      var bc = [0, 0.148, -0.01];
      B.add('head', 'beanie', CAP(0.11, 0.56), bc, [-0.12, 0, 0], [1, 1.3, 1.06]);
      B.add('head', 'beanie', SPH(0.07, 8, 6), [0, 0.27, -0.05], null, [1, 0.6, 1]);                                // the slouch
      B.add('head', 'beanieDark', RING(0.106, 0.112, 0.05, 12), [0, 0.168, -0.008], [-0.12, 0, 0], [1, 1, 1.06]);   // band
      [[0.2, 0.45, 'patch', 0.05], [-0.5, 0.3, 'patch2', 0.045], [1.1, 0.55, 'patch', 0.04], [-1.4, 0.6, 'patch2', 0.05],
       [0.6, 0.95, 'patch', 0.04], [2.6, 0.5, 'patch', 0.045]].forEach(function (p) {
        var d = [Math.sin(p[0]) * Math.cos(p[1]), Math.sin(p[1]), Math.cos(p[0]) * Math.cos(p[1])];
        B.add('head', p[2], BOX(p[3], 0.006, p[3] * 0.8), [bc[0] + d[0] * 0.114, bc[1] + d[1] * 0.145, bc[2] + d[2] * 0.12], dirRot(d));
      });
      // long dark curly hair from under the beanie to the shoulders
      [-1, 1].forEach(function (sx) {
        [[0.095, 0.1, -0.02, 0.034], [0.1, 0.05, -0.04, 0.038], [0.095, 0.0, -0.05, 0.036], [0.09, -0.05, -0.06, 0.035],
         [0.1, -0.1, -0.035, 0.032], [0.05, 0.03, -0.1, 0.04], [0.05, -0.08, -0.09, 0.036]].forEach(function (c, i) {
          B.add('head', 'hair', ICO(c[3]), [sx * c[0], c[1], c[2]], [i * 0.7, sx * i * 0.4, i * 0.3]);
        });
      });
      B.add('head', 'hair', ICO(0.042), [0, 0.07, -0.1], [0.3, 0.2, 0]);
      B.add('head', 'hair', ICO(0.04), [0, -0.03, -0.1], [0.6, 0.9, 0.1]);
      // jacket: a high turned-up collar, the front placket, two chest pockets, a strap on the right shoulder
      B.add('neck', 'coat', RING(0.092, 0.082, 0.12, 12, PI * 0.3, PI * 1.4), [0, 0.03, -0.004]);
      B.add('neck', 'coat', BOX(0.06, 0.1, 0.016), [0.055, 0.04, 0.066], [-0.2, 0.4, 0.3]);                          // collar flap folded open
      B.add('spine', 'coatShade', BOX(0.014, 0.44, 0.008), [0.02, 0.22, front + 0.003]);
      [-1, 1].forEach(function (sx) {
        B.add('spine', 'coatShade', BOX(0.08, 0.085, 0.014), [sx * 0.085, 0.29, front - 0.006]);
        B.add('spine', 'coat', BOX(0.085, 0.03, 0.018), [sx * 0.085, 0.335, front - 0.002]);                       // pocket flaps
        B.add('leg' + (sx < 0 ? 'R' : 'L'), 'pocket', BOX(0.04, 0.13, 0.1), [sx * 0.07, -0.26, 0.0]);              // cargo pockets
      });
      B.add('spine', 'coatShade', BOX(0.13, 0.016, 0.05), [-0.15, 0.435, 0], [0, 0, 0.25]);
      B.add('spine', 'pocket', SPH(0.012, 5, 4), [-0.11, 0.45, 0.02]);
    }
  };

  function make(id, opts) {
    var S = spec(id); if (!S) return null;
    var K = OldManModel.kit, pose = (opts && opts.pose) || 'stand', sit = pose === 'sit', B = K.builder(), root = new THREE.Group();
    var s = S.scale || 1; root.scale.setScalar(s);
    var P = S.sit || {}, lean = sit ? (P.lean || 0) : 0, st = S.stoop || 0, nk = S.neck || 0.1;
    root.add(B.pivot('hips', null, [0, sit ? 0.1 : 0.94, 0]));
    B.pivot('spine', 'hips', [0, 0.06, 0], [st + lean, 0, 0]);
    B.pivot('neck', 'spine', [0, 0.44, 0.01], [-st * 0.5 - lean * 0.6 + (sit ? (P.neck || 0) : (S.neckFwd || 0)), 0, 0]);
    B.pivot('head', 'neck', [0, nk, 0.02], (sit && P.head) || S.head || [0, 0, 0]);
    var sh = S.build.shoulder;
    [[-1, 'R'], [1, 'L']].forEach(function (a) {
      var sx = a[0], n = a[1];
      B.pivot('arm' + n, 'spine', [sx * (sh + 0.005), 0.37, 0], sit ? [-0.55, 0, sx * 0.1] : [0.04, 0, sx * 0.07]);
      B.pivot('fore' + n, 'arm' + n, [0, -0.28, 0], sit ? [-0.75, 0, 0] : [-0.22, 0, 0]);
      var hr = sit ? P.hand : ((S.armTargets && S.armTargets.hand) || [0.1, 0, 0]);
      B.pivot('hand' + n, 'fore' + n, [0, -0.25, 0], hr.map(function (v, k) { return k === 0 ? v : v * sx; }));
      B.pivot('leg' + n, 'hips', [sx * 0.1, -0.02, 0], sit ? [-PI / 2 - (P.thighUp || 0), 0, sx * (P.splay || 0)] : [0, 0, 0]);
      B.pivot('shin' + n, 'leg' + n, [0, -0.42, 0], sit ? [PI / 2 - 0.15, 0, 0] : [0, 0, 0]);
    });
    var front = body(B, S, sit);
    DRESS[id](B, S, front);

    // poses: the shins (seated) and arms are set by the Old Man's solver so the soles land on the floor and the hands where they go
    var pv = B.pivots();
    root.updateMatrixWorld(true);
    function at(v, sx) { return [sx * v[0] * s, v[1] * s, v[2] * s]; }
    [[-1, 'R'], [1, 'L']].forEach(function (a) {
      var sx = a[0], n = a[1], T = null;
      if (sit) {
        K.reach([[pv['shin' + n], 'x'], [pv['shin' + n], 'z']], root, function () {
          return K.far(pv['shin' + n], [0, -0.475, 0.06], [sx * P.feetX, P.soleY, P.feetZ], 1);
        });
        T = { elbow: P.elbow, wrist: P.wrist };
      } else if (S.arms === 'pockets' || S.arms === 'crossed') {
        T = Object.assign({}, S.armTargets, n === 'R' ? (S.armTargets.R || {}) : {});
      }
      if (!T) return;
      var el = at(T.elbow, sx), wr = at(T.wrist, sx);
      K.reach([[pv['arm' + n], 'x'], [pv['arm' + n], 'z'], [pv['arm' + n], 'y'], [pv['fore' + n], 'x'], [pv['fore' + n], 'y']], root, function () {
        return K.far(pv['fore' + n], [0, 0, 0], el, 0.4) + K.far(pv['hand' + n], [0, 0, 0], wr, 1);
      });
    });

    var mats = {}, C = S.colours, soft = { skin: 1, flush: 1, lens: 1, lip: 1 };
    Object.keys(C).forEach(function (k) {
      mats[k] = new THREE.MeshLambertMaterial({ color: C[k], flatShading: !soft[k], side: THREE.DoubleSide, shadowSide: THREE.BackSide }); // double for the open collars and skirts
      if (k === 'lens') { mats[k].emissive = new THREE.Color(C.lens); mats[k].emissiveIntensity = S.lensGlow || 0; }
    });
    var res = B.finish(mats);
    root.updateMatrixWorld(true);
    var top = new THREE.Box3().setFromObject(res.pivots.head).max.y;
    root.userData = { id: id, parts: res.pivots, tris: res.tris, top: top, pose: pose };
    return root;
  }

  return { make: make, has: function (id) { return !!DEFAULTS[id]; }, ids: Object.keys(DEFAULTS), DEFAULTS: DEFAULTS };
})();
