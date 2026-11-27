// The Old Man, trader 1 (3D Assets, 2026-11-22). Built from Laurent's portrait look/traders/source/old-man.png.
// OldManModel.make({ pose: 'sit' | 'stand' }) -> THREE.Group
//   faces +z, 1 unit = 1 m. pose 'sit': origin at the seat surface (as the HUB stand-in: he sits on a stair, feet on the step
//   below); pose 'stand': origin at the feet. group.userData: { parts (named pivots), tris, top (head top, for the name plate) }
// From the portrait: bald dome, white tufts over the ears, big red-tipped ears, round wire glasses with white glare lenses,
// a bulbous red nose, a white walrus moustache, heavy jowls; a high stand-collar navy-violet military coat with brass buttons
// (one on each shoulder, a row down the front). Not in the portrait [CLAUDE, to confirm]: the coat's length (to mid-thigh),
// dark trousers, black boots, hands resting on his knees, a slight old man's stoop.
// Pivots (userData.parts): hips > spine > neck > head; spine > armR/L > foreR/L > handR/L; hips > legR/L > shinR/L.
//   R = his right (-x). Flat-shaded colours, one merged mesh per pivot and colour. Colours: CONFIG.hubWalk.oldManLook.
var OldManModel = (function () {
  var DEFAULTS = {
    colours: {
      coat: 0x3b3a86,      // navy-violet coat (portrait)
      coatDark: 0x24234f,  // collar, cuffs, coat shadows
      piping: 0x7a2630,    // the thin dark-red edge along the front opening (portrait, right lapel)
      brass: 0xb59a52,     // buttons
      trousers: 0x1d1c26,  // [CLAUDE]
      boot: 0x141312,      // [CLAUDE]
      skin: 0xd8ad92,      // pale head and hands
      flush: 0xc46a5c,     // ears, nose, cheeks
      hair: 0xe8e6df,      // tufts, moustache, brows
      rim: 0x2a2520,       // glasses wire
      lens: 0xeef2f4       // white glare lenses (portrait); emissive a little so they read in the HUB's warm dark
    },
    lensGlow: 0.35,
    face: '0',             // lower face look (R1316): '0', 'A', 'B', 'C'
    stoop: 0.14,           // rad the spine leans forward
    // seated pose (R1315). Model space: origin at the seat surface, +z forward. x values are for his left (+x), mirrored.
    sit: { lean: 0.6, neckBack: 0.6, headBack: 0.35,   // forward lean (rad); neck and head tip back so he still looks ahead
           thighUp: 0.05, splay: 0.22,                 // knees a little above the hips, spread apart
           soleY: -0.36, feetX: 0.2, feetZ: 0.56,      // soles on the step below (HUB: seat 0.91 m, step 0.55 m)
           elbow: [0.16, 0.2, 0.27], wrist: [0.05, 0.17, 0.46], // elbows on the thighs, wrists meeting between the knees
           hand: [0.9, 0, -0.5] }                      // hand bend at the wrist (x down, z inward), to clasp
  };

  function look() {
    var c = (typeof CONFIG !== 'undefined' && CONFIG.hubWalk && CONFIG.hubWalk.oldManLook) || {};
    return { colours: Object.assign({}, DEFAULTS.colours, c.colours || {}), lensGlow: c.lensGlow != null ? c.lensGlow : DEFAULTS.lensGlow,
      stoop: c.stoop != null ? c.stoop : DEFAULTS.stoop, face: c.face || DEFAULTS.face, sit: Object.assign({}, DEFAULTS.sit, c.sit || {}) };
  }

  // Small builder: parts are added to a pivot with a colour; at the end each pivot gets one merged mesh per colour.
  function builder() {
    var piv = {}, bins = {}, m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler();
    return {
      pivot: function (name, parent, pos, rot) {
        var g = new THREE.Group(); g.name = name; g.position.set(pos[0], pos[1], pos[2]);
        if (rot) g.rotation.set(rot[0], rot[1], rot[2]);
        piv[name] = g; if (parent) piv[parent].add(g); return g;
      },
      add: function (pivot, colour, geo, pos, rot, scale) {
        var g = geo.index ? geo.toNonIndexed() : geo, r = rot || [0, 0, 0], s = scale || [1, 1, 1], p = pos || [0, 0, 0];
        m4.compose(new THREE.Vector3(p[0], p[1], p[2]), q.setFromEuler(e.set(r[0], r[1], r[2])), new THREE.Vector3(s[0], s[1], s[2]));
        g.applyMatrix4(m4);
        var k = pivot + '|' + colour; (bins[k] = bins[k] || { pivot: pivot, colour: colour, geos: [] }).geos.push(g);
      },
      pivots: function () { return piv; },
      finish: function (mats) {
        var tris = 0;
        Object.keys(bins).forEach(function (k) {
          var b = bins[k], n = 0; b.geos.forEach(function (g) { n += g.attributes.position.count; });
          var pos = new Float32Array(n * 3), o = 0;
          b.geos.forEach(function (g) { pos.set(g.attributes.position.array, o); o += g.attributes.position.array.length; g.dispose(); });
          var geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(pos, 3)); geo.computeVertexNormals();
          var mesh = new THREE.Mesh(geo, mats[b.colour]); mesh.name = b.pivot + '-' + b.colour; mesh.castShadow = true; mesh.receiveShadow = true;
          piv[b.pivot].add(mesh); tris += n / 3;
        });
        return { pivots: piv, tris: Math.round(tris) };
      }
    };
  }

  // Coordinate descent over pivot rotations: turns each listed [pivot, axis] a little at a time while the cost drops.
  function reach(params, root, cost) {
    var best = (root.updateMatrixWorld(true), cost());
    for (var step = 0.3; step > 0.002; step *= 0.5) {
      for (var it = 0, moved = true; moved && it < 60; it++) {
        moved = false;
        params.forEach(function (p) {
          [step, -step].forEach(function (d) {
            p[0].rotation[p[1]] += d; root.updateMatrixWorld(true);
            var c = cost(); if (c < best - 1e-9) { best = c; moved = true; } else p[0].rotation[p[1]] -= d;
          });
        });
      }
    }
    root.updateMatrixWorld(true);
  }
  // weighted squared distance from a point in a pivot's space to a target in the model's space
  function far(pivot, local, target, w) {
    var v = new THREE.Vector3(local[0], local[1], local[2]); pivot.localToWorld(v);
    return w * (Math.pow(v.x - target[0], 2) + Math.pow(v.y - target[1], 2) + Math.pow(v.z - target[2], 2));
  }

  // R1316 (Laurent: "his chin seems huge compared to the reference picture"): the lower face in four looks. No mouth (R1315).
  //   '0' the first one (a big round jaw and a chin knob), 'A' small chin, 'B' tapered jaw with sagging jowls, 'C' short jaw, chin tucked under the moustache
  var FACES = ['0', 'A', 'B', 'C'];
  function lowerFace(B, f) {
    if (f === 'A') {
      B.add('head', 'skin', SPH(0.07, 10, 6), [0, 0.045, 0.04], null, [1.05, 0.8, 0.9]);
      B.add('head', 'skin', SPH(0.018, 6, 4), [0, 0.022, 0.098], null, [1.2, 0.8, 0.8]);
    } else if (f === 'B') {
      B.add('head', 'skin', CYL(0.075, 0.032, 0.09, 10), [0, 0.04, 0.04], null, [1, 1, 0.9]);
      [-1, 1].forEach(function (sx) { B.add('head', 'skin', SPH(0.028, 7, 5), [sx * 0.058, 0.035, 0.07], null, [0.9, 1.3, 0.8]); }); // jowls hanging at the sides
    } else if (f === 'C') {
      B.add('head', 'skin', SPH(0.07, 10, 6), [0, 0.058, 0.035], null, [1.1, 0.68, 0.95]);
      B.add('head', 'skin', SPH(0.014, 6, 4), [0, 0.034, 0.094], null, [1.3, 0.8, 0.8]);
    } else {
      B.add('head', 'skin', SPH(0.085, 10, 6), [0, 0.03, 0.045], null, [1.1, 0.9, 1]);
      B.add('head', 'skin', SPH(0.03, 7, 5), [0, -0.002, 0.105], null, [1.3, 0.8, 0.8]);
    }
  }

  var SPH = function (r, w, h) { return new THREE.SphereGeometry(r, w || 8, h || 6); };
  var CYL = function (rt, rb, h, s) { return new THREE.CylinderGeometry(rt, rb, h, s || 8); };
  var BOX = function (w, h, d) { return new THREE.BoxGeometry(w, h, d); };

  function make(opts) {
    var pose = (opts && opts.pose) || 'sit', L = look(), C = L.colours, B = builder(), root = new THREE.Group();
    var sit = pose === 'sit';
    // ---- pivots. Sitting: hips at the seat, thighs forward (+z), shins down. Standing: hips 0.94 m up.
    var hipsY = sit ? 0.1 : 0.94;
    root.add(B.pivot('hips', null, [0, hipsY, 0]));
    var P = L.sit, lean = sit ? P.lean : 0;
    B.pivot('spine', 'hips', [0, 0.06, 0], [L.stoop + lean, 0, 0]);
    B.pivot('neck', 'spine', [0, 0.44, 0.02], [-L.stoop * 0.4 - lean * P.neckBack, 0, 0]);
    B.pivot('head', 'neck', [0, 0.1, 0.03], [0.05 - lean * P.headBack, 0, 0]);
    [[-1, 'R'], [1, 'L']].forEach(function (a) {
      var sx = a[0], n = a[1];
      B.pivot('arm' + n, 'spine', [sx * 0.2, 0.37, 0], sit ? [-0.55, 0, sx * 0.1] : [0, 0, sx * 0.06]);
      B.pivot('fore' + n, 'arm' + n, [0, -0.28, 0], sit ? [-0.75, 0, 0] : [-0.15, 0, 0]);
      B.pivot('hand' + n, 'fore' + n, [0, -0.25, 0], sit ? P.hand.map(function (v, k) { return k === 0 ? v : v * sx; }) : [0.2, 0, 0]);
      B.pivot('leg' + n, 'hips', [sx * 0.1, -0.02, 0], sit ? [-Math.PI / 2 - P.thighUp, 0, sx * P.splay] : [0, 0, 0]);
      B.pivot('shin' + n, 'leg' + n, [0, -0.42, 0], sit ? [Math.PI / 2 - 0.15, 0, 0] : [0, 0, 0]);
    });

    // ---- coat body: tapered, a little barrel-chested, the skirt to mid-thigh (seated: draped over the seat and the thighs)
    B.add('spine', 'coat', CYL(0.2, 0.18, 0.44, 10), [0, 0.22, 0], null, [1, 1, 0.68]);          // chest and belly
    B.add('spine', 'coat', SPH(0.2, 10, 5), [0, 0.42, 0], null, [1.05, 0.35, 0.7]);              // shoulders' round top
    B.add('hips', 'coat', CYL(0.185, 0.2, 0.2, 10), [0, 0.0, 0], null, [1, 1, 0.75]);            // hips
    if (sit) {
      B.add('hips', 'coat', BOX(0.4, 0.05, 0.26), [0, -0.02, 0.17]);                              // skirt over the thighs
      B.add('hips', 'coatDark', BOX(0.38, 0.12, 0.04), [0, -0.07, 0.3], [0.2, 0, 0]);             // skirt hem falling at the knees
    } else {
      B.add('hips', 'coat', CYL(0.2, 0.23, 0.34, 10), [0, -0.2, 0], null, [1, 1, 0.75]);          // skirt
    }
    // front opening: dark-red piping and the brass button row (portrait)
    B.add('spine', 'piping', BOX(0.018, 0.44, 0.01), [0.03, 0.22, 0.138]);
    for (var i = 0; i < 5; i++) B.add('spine', 'brass', SPH(0.017, 6, 4), [-0.035, 0.39 - i * 0.085, 0.138], null, [1, 1, 0.6]);
    // shoulder boards with a brass button each (portrait)
    [-1, 1].forEach(function (sx) {
      B.add('spine', 'coatDark', BOX(0.13, 0.02, 0.07), [sx * 0.15, 0.44, 0], [0, 0, sx * -0.25]);
      B.add('spine', 'brass', SPH(0.019, 6, 4), [sx * 0.11, 0.455, 0.0], null, [1, 0.6, 1]);
    });
    // high stand collar, open a little at the throat
    B.add('neck', 'coatDark', CYL(0.075, 0.09, 0.11, 10, true), [0, 0.02, 0]);
    B.add('neck', 'skin', CYL(0.055, 0.06, 0.1, 8), [0, 0.06, 0.005]);

    // ---- head (origin at the base of the skull). A big caricature head, as in the portrait.
    B.add('head', 'skin', SPH(0.12, 12, 9), [0, 0.13, 0], null, [0.92, 1.08, 1]);                // bald dome
    lowerFace(B, (opts && opts.face) || L.face);                                                // jaw, jowls and chin (R1316: looks 0, A, B, C)
    B.add('head', 'skin', SPH(0.022, 6, 5), [0, 0.11, 0.118], [0.3, 0, 0], [0.8, 1.5, 1]);         // nose
    B.add('head', 'flush', SPH(0.02, 8, 6), [0, 0.088, 0.132], null, [1.1, 0.9, 1]);               // its red bulb
    B.add('head', 'skin', BOX(0.15, 0.022, 0.04), [0, 0.165, 0.1], [0.3, 0, 0]);                  // heavy brow ridge (frown)
    [-1, 1].forEach(function (sx) {
      B.add('head', 'flush', SPH(0.042, 7, 6), [sx * 0.112, 0.11, 0.0], [0, sx * 0.5, 0], [0.32, 1.05, 0.72]); // big ears
      B.add('head', 'hair', new THREE.IcosahedronGeometry(0.035, 0), [sx * 0.1, 0.17, -0.025], [0.4, 0, sx * 0.6], [0.8, 1.2, 1]); // white tufts
      B.add('head', 'hair', new THREE.IcosahedronGeometry(0.025, 0), [sx * 0.105, 0.2, -0.05], [0, 0.8, 0]);
      B.add('head', 'hair', BOX(0.05, 0.012, 0.02), [sx * 0.04, 0.16, 0.122], [0.2, 0, sx * 0.4]); // brows, low at the middle (a frown)
      // walrus moustache: a fat drooping sweep each side of the nose
      B.add('head', 'hair', SPH(0.03, 8, 5), [sx * 0.03, 0.064, 0.122], [0, 0, sx * -0.3], [1.5, 0.6, 0.55]);   // over the lip, sloping down and out
      B.add('head', 'hair', SPH(0.024, 7, 5), [sx * 0.058, 0.04, 0.112], [0, sx * -0.4, sx * -1.15], [1.3, 0.55, 0.55]); // ends hanging down past the mouth
      // round wire glasses: rim, white glare lens, temple arm back to the ear
      B.add('head', 'rim', new THREE.TorusGeometry(0.024, 0.004, 4, 14), [sx * 0.038, 0.13, 0.12]);
      B.add('head', 'lens', new THREE.CircleGeometry(0.022, 14), [sx * 0.038, 0.13, 0.122]);
      B.add('head', 'rim', BOX(0.004, 0.004, 0.12), [sx * 0.092, 0.132, 0.06], [0, sx * -0.25, 0]);
    });
    B.add('head', 'hair', SPH(0.024, 6, 4), [0, 0.07, 0.128], null, [1.4, 0.6, 0.6]);              // moustache middle under the nose
    B.add('head', 'rim', BOX(0.03, 0.004, 0.004), [0, 0.134, 0.122]);                            // glasses bridge

    // ---- arms (sleeves, cuffs, hands)
    ['R', 'L'].forEach(function (n) {
      B.add('arm' + n, 'coat', CYL(0.055, 0.05, 0.3, 8), [0, -0.14, 0]);
      B.add('fore' + n, 'coat', CYL(0.05, 0.045, 0.24, 8), [0, -0.11, 0]);
      B.add('fore' + n, 'coatDark', CYL(0.05, 0.05, 0.05, 8), [0, -0.22, 0]);                    // cuff
      B.add('hand' + n, 'skin', BOX(0.075, 0.1, 0.03), [0, -0.04, 0]);                           // hand
      B.add('hand' + n, 'skin', BOX(0.02, 0.05, 0.02), [n === 'R' ? 0.04 : -0.04, -0.02, 0.015], [0, 0, n === 'R' ? 0.5 : -0.5]); // thumb
    });
    // ---- legs: trousers and boots [CLAUDE]
    ['R', 'L'].forEach(function (n) {
      B.add('leg' + n, 'trousers', CYL(0.075, 0.06, 0.42, 8), [0, -0.21, 0]);
      B.add('shin' + n, 'trousers', CYL(0.058, 0.05, 0.4, 8), [0, -0.2, 0]);
      B.add('shin' + n, 'boot', CYL(0.055, 0.058, 0.12, 8), [0, -0.38, 0]);
      B.add('shin' + n, 'boot', BOX(0.1, 0.07, 0.25), [0, -0.44, 0.06]);                         // foot
    });

    // ---- seated pose (R1315, Laurent's four pictures): leaning forward, knees apart, forearms on the thighs, hands clasped
    // between the knees. The shins and arms are placed by a small solver so the soles land on the step and the wrists meet.
    if (sit) {
      var pv = B.pivots();
      root.updateMatrixWorld(true);
      [[-1, 'R'], [1, 'L']].forEach(function (a) {
        var sx = a[0], n = a[1];
        reach([[pv['shin' + n], 'x'], [pv['shin' + n], 'z']], root, function () {
          return far(pv['shin' + n], [0, -0.475, 0.06], [sx * P.feetX, P.soleY, P.feetZ], 1);
        });
        reach([[pv['arm' + n], 'x'], [pv['arm' + n], 'z'], [pv['arm' + n], 'y'], [pv['fore' + n], 'x'], [pv['fore' + n], 'y']], root, function () {
          return far(pv['fore' + n], [0, 0, 0], [sx * P.elbow[0], P.elbow[1], P.elbow[2]], 0.4) +
                 far(pv['hand' + n], [0, 0, 0], [sx * P.wrist[0], P.wrist[1], P.wrist[2]], 1);
        });
      });
    }

    var mats = {};
    Object.keys(C).forEach(function (k) {
      mats[k] = new THREE.MeshLambertMaterial({ color: C[k], flatShading: k !== 'lens' && k !== 'skin' && k !== 'flush' });
      if (k === 'lens') { mats[k].emissive = new THREE.Color(C.lens); mats[k].emissiveIntensity = L.lensGlow; }
    });
    var res = B.finish(mats);
    root.updateMatrixWorld(true);
    var headTop = new THREE.Vector3(0, 0.27, 0); res.pivots.head.localToWorld(headTop);
    root.userData = { parts: res.pivots, tris: res.tris, top: headTop.y, pose: pose };
    return root;
  }

  // kit: the builder and pose solver, shared with the other traders' models (models/traders.js, 2026-11-26)
  return { make: make, DEFAULTS: DEFAULTS, faces: FACES, kit: { builder: builder, reach: reach, far: far } };
})();
