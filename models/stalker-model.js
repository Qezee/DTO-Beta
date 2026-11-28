// Stalker model (2026-11-27, Moondocks; AstropodDesign round 1). Laurent: "Stalkers look like huge predatory earwigs. Stalkers hunt the
// player and pirates throughout the map. Stalkers spawn in threes and prowl the station, quickly burrowing into walls an into adjacent
// rooms." With picture 1 (sketches/moondocks/stalker-refs/1-earwig-beast-2026-11-27.webp; trait sheet beside it). Three looks to pick,
// each a different fear; our own shapes made in code, mixed from the picture and real animals (earwig, scorpion, mole cricket, camel
// spider, boar, harvestman):
//   A Forceps: a long low earwig with its tail carried up over its back like a scorpion's, the huge forceps hanging over its head.
//   D Forceps + Scissorhead head, E Tusker + Scissorhead head (2026-11-27, Laurent's mix; L.body / L.headStyle pick the parts). E picked (2026-11-27);
//   make(look, { palette }) lays a colour set from CONFIG.stalkers.model.palettes over the look; for the picked look with no palette given,
//   one of CONFIG.stalkers.palettePool at random (Laurent 2026-11-27: "randomly spawn with one or another"); pickPalette(rng) draws one (Laurent: "red-brown, darker brown, gray, and black").
//   B Tusker: the picture's mood: a hunched spined dome, the head hung low under it, pale sickle tusks, long blade legs, a raised ribbed
//             abdomen with short dark forceps standing up.
//   C Scissorhead: flat, wide and eyeless, built to slide into a wall; the head is a pair of forceps-jaws round a throat of needle
//             teeth, smaller forceps at the back so either end could be the one coming; shovel forelegs for digging.
// 2026-11-27 (Laurent): "Change Tusker: raise the mandibles/tusks so that they are not below the ground when it moves." "Change Scissorhead to
// be brown, taller, and a neck segment." B's tusks raised, a floor guard in the anim; C brown, taller, a neck (round 1 in history/).
// Colours and sizes in CONFIG.stalkers.model.looks (placeholders until Art Direction sets the palette).
//
// StalkerModel.make(look) -> THREE.Group, built 1 m long and scaled to CONFIG.stalkers.length; head toward +z, back toward +y, feet on
//   y 0, origin under the middle of the body. userData: { look, spec, body (pivot: bob, rear, roll), head (pivot, rest pitch headRest),
//   neck (C, pivot, neckRest), mands[].tip (blade tip), low: [points the floor guard keeps over the floor],
//   mands: [{ g, s, rest, open }], abd: [joints], abdRest: [rad], forceps: [{ g, s, rest, open }], plates: [{ g, rest }],
//   legs: [{ hip, knee, L1, L2, hipPos, foot: [x, z], s, i }], mats, tris, parts }
// StalkerModel.setAlpha(model, a)   fades every material (the dead fade)
// StalkerModel.looks()              [{ id, name }]
var StalkerModel = (function () {
  var PI = Math.PI;
  function M() { return CONFIG.stalkers.model; }
  function looks() { var L = M().looks; return Object.keys(L).map(function (k) { return { id: k, name: L[k].name }; }); }
  function mat(hex, o) {
    o = o || {};
    return new THREE.MeshStandardMaterial({ color: hex, roughness: o.rough != null ? o.rough : 0.5, metalness: o.metal || 0.04,
      flatShading: o.flat !== false, side: o.side || THREE.FrontSide });
  }
  function count(g) { var n = 0; g.traverse(function (o) { if (o.isMesh) n += (o.geometry.index ? o.geometry.index.count : o.geometry.attributes.position.count) / 3; }); return n; }
  function ell(rx, ry, rz, m, x, y, z, w, h) { var me = new THREE.Mesh(new THREE.SphereGeometry(1, w || 10, h || 6), m); me.scale.set(rx, ry, rz); me.position.set(x || 0, y || 0, z || 0); return me; }
  function dome(rx, ry, rz, m, x, y, z) { // the top half of an ellipsoid: a shell plate
    var me = new THREE.Mesh(new THREE.SphereGeometry(1, 10, 4, 0, PI * 2, 0, PI / 2), m); me.scale.set(rx, ry, rz); me.position.set(x || 0, y || 0, z || 0); return me;
  }
  // a tube from the origin along -z, len long, radius r0 at the origin, r1 at the end
  function tubeGeo(len, r0, r1, sides) { var g = new THREE.CylinderGeometry(Math.max(r1, 0.0008), r0, len, sides || 5, 1); g.translate(0, len / 2, 0); g.rotateX(-PI / 2); return g; }
  // a pivot at (x, y, z) whose -z points: yaw PI = forward (+z), 0 = back; pitch > 0 = up (order YXZ)
  function aimed(x, y, z, yaw, pitch) { var g = new THREE.Group(); g.position.set(x, y, z); g.rotation.order = 'YXZ'; g.rotation.y = yaw; g.rotation.x = pitch || 0; return g; }
  function cone(r, h, m, sides) { var c = new THREE.Mesh(new THREE.ConeGeometry(r, h, sides || 4), m); c.position.y = h / 2; var g = new THREE.Group(); g.add(c); return g; }
  function chain(n, segLen, r0, r1, m, sides) {
    var joints = [], parent = null, root = null;
    for (var i = 0; i < n; i++) {
      var j = new THREE.Group(), a = r0 + (r1 - r0) * i / n, b = r0 + (r1 - r0) * (i + 1) / n;
      j.add(new THREE.Mesh(tubeGeo(segLen, a, b, sides), m));
      if (parent) { j.position.z = -segLen; parent.add(j); } else root = j;
      joints.push(j); parent = j;
    }
    return { root: root, joints: joints, end: parent };
  }
  // a curved blade: 3 joints along -z bending toward local -x by bend per joint (side s mirrors), teeth on the inner edge
  function blade(len, r, bend, s, m, toothMat, nTeeth, flat) {
    var c = chain(3, len / 3, r, r * 0.12, m, flat ? 4 : 5);
    c.joints.forEach(function (j, i) { if (i) j.rotation.y = bend * s; });
    if (flat) c.joints.forEach(function (j) { j.children[0].scale.set(0.55, 1.35, 1); });
    for (var i = 0; i < (nTeeth || 0); i++) { // teeth along the inner side, pointing in and a little forward
      var k = (i + 0.5) / nTeeth, j = c.joints[Math.min(2, Math.floor(k * 3))], kk = k * 3 - Math.floor(k * 3);
      var t = cone(r * 0.35, r * (1.6 - 0.6 * k), toothMat, 3); t.position.set(-s * r * 0.6, 0, -len / 3 * kk); t.rotation.z = -s * PI / 2; t.rotation.x = -0.4; j.add(t);
    }
    return c;
  }

  // C's legs (2026-11-27, Laurent: "reworking its legs"): a plated coxa at the body, an armoured femur flattened like a blade with a ridge of spines
  // swept toward the knee, a knee cap over a dark joint, a tapering shin with fine spines underneath, and two hooked claws that reach the floor at
  // the solved foot point. The front pair: a mole cricket's digging paw (a broad toothed hand of four curved claws). IK lengths stay L1 and L2.
  // a tube from point a to point b (local), radius r0 at a, r1 at b
  function seg(a, b, r0, r1, m, sides) {
    var d = new THREE.Vector3().subVectors(b, a), len = d.length(), me = new THREE.Mesh(tubeGeo(len, r0, r1, sides), m);
    me.position.copy(a); me.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, -1), d.normalize()); return me;
  }
  function jointedLeg(hip, i, L1, L2, LG, shell, jointM, weapon) {
    var r = LG.r;
    hip.add(ell(r * 1.9, r * 1.6, r * 2.1, shell, 0, 0, r * 0.4, 6, 4));                                    // coxa
    var fem = new THREE.Mesh(tubeGeo(L1, r * 1.45, r * 1.05, 6), shell); fem.scale.set(0.72, 1.35, 1); hip.add(fem); // femur, a tall blade
    for (var q = 0; q < 3; q++) { var sp = cone(r * 0.42, r * (2.4 - q * 0.45), shell, 3); sp.position.set(0, r * 1.6 - q * r * 0.12, -L1 * (0.25 + q * 0.24)); sp.rotation.x = -1.05; hip.add(sp); }
    var knee = new THREE.Group(); knee.position.z = -L1; knee.rotation.order = 'YXZ'; hip.add(knee); hip.userData.knee = knee;
    knee.add(ell(r * 1.05, r * 1.05, r * 1.05, jointM, 0, 0, 0, 6, 4));                                     // the joint
    var cap = ell(r * 1.2, r * 0.7, r * 1.6, shell, 0, r * 0.75, r * 0.3, 6, 3); cap.rotation.x = 0.3; knee.add(cap); // knee cap
    if (i === 0 && LG.shovel) { // the digging paw
      knee.add(new THREE.Mesh(tubeGeo(L2 * 0.72, r * 0.95, r * 1.35, 5), shell));
      var paw = ell(r * 1.9, r * 0.75, L2 * 0.1, weapon, 0, 0, -L2 * 0.75, 6, 3); knee.add(paw);
      for (var d = 0; d < 4; d++) { var cl = cone(r * 0.42, L2 * (0.2 + 0.04 * (d % 2)), weapon, 3); cl.position.set((d - 1.5) * r * 0.95, -r * 0.2, -L2 * 0.8); cl.rotation.order = 'ZXY'; cl.rotation.x = -1.95; cl.rotation.z = (d - 1.5) * 0.22; knee.add(cl); }
      return;
    }
    // loop 2 (2026-11-27): the shin bows out behind the leg's line and a darker tarsus angles back in to the foot point (the foot stays where the IK puts it)
    var bow = r * 1.6, ank = new THREE.Vector3(0, bow, -L2 * 0.6), endP = new THREE.Vector3(0, 0, -L2 * 0.88);
    var shin = seg(new THREE.Vector3(0, 0, 0), ank, r * 1.15, r * 0.6, shell, 5); shin.scale.x = 0.85; knee.add(shin);
    for (var k = 0; k < 4; k++) { var kk = 0.15 + k * 0.2, ss = cone(r * 0.26, r * (1.5 - k * 0.18), shell, 3); ss.position.set(0, bow * kk - r * 0.6, -L2 * 0.6 * kk); ss.rotation.x = -2.15; knee.add(ss); } // spines under the shin, swept to the foot
    knee.add(ell(r * 0.62, r * 0.62, r * 0.62, jointM, ank.x, ank.y, ank.z, 5, 3));                         // the ankle
    knee.add(seg(ank, endP, r * 0.55, r * 0.3, jointM, 4));                                                   // the tarsus, darker
    [-1, 1].forEach(function (sd) { var cl = cone(r * 0.3, L2 * 0.14, weapon, 3); cl.position.set(sd * r * 0.3, 0, -L2 * 0.88); cl.rotation.order = 'ZXY'; cl.rotation.x = -1.75; cl.rotation.z = sd * 0.25; knee.add(cl); }); // hooked foot claws
  }

  function make(look, opts) {
    var L = M().looks[look] || M().looks[CONFIG.stalkers.look], g = new THREE.Group(), ud = g.userData;
    var pal = opts && opts.palette !== undefined ? opts.palette : (look === CONFIG.stalkers.look ? 'random' : null); // 2026-11-27: E's colour options
    if (pal === 'random') pal = pickPalette(opts && opts.rng);                                     // Laurent 2026-11-27: one of the four two-tones at random per Stalker
    if (pal && M().palettes && M().palettes[pal]) L = Object.assign({}, L, M().palettes[pal]);
    if (L.front != null) L = Object.assign({}, L, { shell: L.back }); // two-tone (2026-11-27): the body takes back, the head front (headCol), the neck steps between
    ud.palette = pal || null;
    var bk = L.body || look, hk = L.headStyle || look; // 2026-11-27 (Laurent: "try the scissorhead's head on the other two models"): D, E = a body from one look, the head from another
    ud.look = look; ud.spec = L; ud.bk = bk; ud.hk = hk; ud.mats = []; ud.mands = []; ud.forceps = []; ud.plates = []; ud.legs = []; ud.abd = []; ud.abdRest = []; ud.parts = {}; ud.low = [];
    var shell = mat(L.shell, { rough: L.rough }), belly = mat(L.belly, { rough: Math.min(0.9, L.rough + 0.1) }), flesh = mat(L.flesh, { rough: 0.22, flat: false });
    var weapon = mat(L.weapon, { rough: 0.32, metal: 0.1 }), teeth = mat(L.teeth, { rough: 0.25 }), headM = L.headCol ? mat(L.headCol, { rough: 0.35 }) : shell; // the head's own colour (palettes); B's slate head colour was never applied (its key clashed with the head's size)
    function tone(a, b, k) { var c = new THREE.Color(a).lerp(new THREE.Color(b), k), m = mat(c.getHex(), { rough: L.rough }); ud.mats.push(m); return m; } // a shade between two colours (two-tone gradients)
    ud.mats.push(shell, belly, flesh, weapon, teeth); if (headM !== shell) ud.mats.push(headM);
    var soft = L.membrane ? mat(L.membrane, { rough: L.hump ? 0.6 : 0.35, flat: false }) : flesh, jointM = L.joint ? mat(L.joint, { rough: 0.4 }) : shell; // C: no red on the body (2026-11-27)
    var spurM = L.spur ? mat(L.spur, { rough: 0.35 }) : weapon; if (spurM !== weapon) ud.mats.push(spurM); // B's bone spurs, kept on E whose weapon is C's dark jaws
    if (soft !== flesh) ud.mats.push(soft);
    var mouthM = L.mouth ? mat(L.mouth, { rough: 0.22, flat: false }) : flesh; if (mouthM !== flesh) ud.mats.push(mouthM); // the red ring of the mouth, kept when a palette darkens the body's flesh if (jointM !== shell) ud.mats.push(jointM);
    var body = new THREE.Group(); body.position.y = L.hipY; g.add(body); ud.body = body;
    var T = L.thorax, tz = (T[0] + T[1]) / 2, tl = (T[1] - T[0]) / 2;

    // ---- thorax ----
    if (bk === 'A') {
      body.add(ell(T[2] * 0.85, T[3] * 0.8, tl, flesh, 0, -0.005, tz, 8, 5));                    // the soft core, seen in the gaps
      body.add(ell(T[2] * 0.8, T[3] * 0.55, tl * 0.95, belly, 0, -T[3] * 0.35, tz, 8, 4));
      var pro = aimed(0, T[3] * 0.25, T[1], 0, 0.04); pro.add(dome(T[2], T[3] * 0.9, tl * 0.55, shell, 0, 0, -tl * 0.5)); body.add(pro); ud.plates.push({ g: pro, rest: 0.04 }); // pronotum
      [-1, 1].forEach(function (s) { // the short wing covers, a dark seam between them
        var e = aimed(s * T[2] * 0.48, T[3] * 0.3, T[1] - tl * 0.95, 0, 0.05 + 0.03 * s);
        e.add(dome(T[2] * 0.52, T[3] * 0.65, tl * 0.62, shell, 0, 0, -tl * 0.6)); body.add(e); ud.plates.push({ g: e, rest: e.rotation.x });
      });
    } else if (bk === 'B') {
      body.add(ell(T[2] * 0.8, T[3] * 0.75, tl * 0.9, flesh, 0, T[3] * 0.15, tz, 9, 6));          // red flesh under the plates
      body.add(ell(T[2] * 0.75, T[3] * 0.4, tl * 0.85, belly, 0, -T[3] * 0.2, tz, 8, 4));
      var nP = 4, SP = L.spines, spM = SP ? mat(SP.col, { rough: 0.35 }) : null; if (spM) ud.mats.push(spM);
      for (var p = 0; p < nP; p++) { // the hump: four overlapping dome plates, tallest in the middle, each hinged at its front edge
        var k = p / (nP - 1), hk = Math.sin(PI * (0.3 + 0.55 * k)), zf = T[1] - p * (T[1] - T[0]) / nP;
        var pl = aimed(0, T[3] * 0.1, zf, 0, 0.12), pw = T[2] * (0.85 + 0.2 * hk), ph = T[3] * (0.75 + 0.5 * hk), plen = (T[1] - T[0]) / nP * 0.85;
        pl.add(dome(pw, ph, plen, shell, 0, 0, -plen * 0.95));
        if (SP) [-1, 1].forEach(function (s) { // swept-back spines along each plate's side, lengths uneven, one broken
          for (var q = 0; q < 2; q++) {
            if (p === 2 && s === 1 && q === 1) continue; // the broken one
            var len = SP.len[0] + (SP.len[1] - SP.len[0]) * (0.5 + 0.5 * Math.sin(p * 2.1 + q * 1.7 + (s > 0 ? 0.6 : 0)));
            var sp = cone(0.009, len, spM, 4);
            var a = 0.55 + q * 0.35; sp.position.set(s * pw * Math.sin(a), ph * Math.cos(a) * 0.95, -plen * (1.2 + q * 0.4));
            sp.rotation.order = 'YXZ'; sp.rotation.x = -1.05; sp.rotation.z = -s * (0.6 + q * 0.35); pl.add(sp);
          }
        });
        body.add(pl); ud.plates.push({ g: pl, rest: 0.12 });
      }
    } else if (L.hump) { // C round 4 (2026-11-27): a hunched rounded back, four plates highest just behind the neck, over a thick soft core
      var HU = L.hump, nH = HU.length, plen4 = (T[1] - T[0]) / nH;
      body.add(ell(T[2] * 0.95, HU[0] * 0.72, tl * 1.1, soft, 0, HU[0] * 0.3, tz, 10, 6));                 // the soft core, filling the hump (raised in loop 3: no ball under the belly)
      body.add(ell(T[2] * 0.82, T[3] * 0.3, tl * 0.95, belly, 0, -T[3] * 0.08, tz, 9, 5));                // the belly, tucked up (loop 3)
      for (var c4 = 0; c4 < nH; c4++) {
        var zf4 = T[1] - c4 * plen4, pl4 = aimed(0, -0.01, zf4, 0, 0.03 + 0.015 * c4); // long plates overlapping like roof tiles: one rounded back
        pl4.add(dome(T[2] * (1.0 - 0.03 * c4), HU[c4], plen4 * 1.7, shell, 0, 0, -plen4 * 0.95)); body.add(pl4); ud.plates.push({ g: pl4, rest: pl4.rotation.x });
      }
      var brow = aimed(0, 0.02, T[1] + 0.005, 0, -0.25); brow.add(dome(T[2] * 0.8, HU[0] * 0.7, plen4 * 0.7, shell, 0, 0, -plen4 * 0.25)); body.add(brow); // the hump's front face, over the neck
    } else { // C round 1 to 3: three flat wide plates
      body.add(ell(T[2] * 0.9, T[3] * 0.9, tl, soft, 0, 0, tz, 9, 5));
      body.add(ell(T[2] * 0.85, T[3] * 0.6, tl * 0.95, belly, 0, -T[3] * 0.4, tz, 8, 4));
      for (var c3 = 0; c3 < 3; c3++) {
        var zf3 = T[1] - c3 * (T[1] - T[0]) / 3, pl3 = aimed(0, T[3] * 0.2, zf3, 0, 0.05), len3 = (T[1] - T[0]) / 3 * 0.92;
        pl3.add(dome(T[2] * (1.04 - 0.04 * c3), T[3] * 1.25, len3, shell, 0, 0, -len3 * 0.95)); body.add(pl3); ud.plates.push({ g: pl3, rest: 0.05 });
      }
    }

    // ---- head ----
    var H = L.head, head = aimed(0, H[1], H[0], 0, H[5]), NK = L.neck; head.rotation.y = 0; ud.head = head; ud.headRest = H[5];
    if (NK) { // 2026-11-27 (Laurent: "a neck segment"): a plated neck from the thorax's front, the head on its end; the neck takes part of each turn
      var neck = aimed(0, H[1], H[0], 0, NK.pitch); neck.rotation.y = 0; body.add(neck); ud.neck = neck; ud.neckRest = NK.pitch;
      neck.add(ell(NK.w * 0.85, NK.h * 0.8, NK.len * 0.6, soft, 0, -NK.h * 0.1, NK.len * 0.5, 7, 4));
      for (var nq = 0; nq < 2; nq++) { var nm = L.front != null ? tone(L.front, L.back, nq === 0 ? 0.67 : 0.33) : shell; var np = aimed(0, NK.h * 0.15, NK.len * (0.08 + nq * 0.46), PI, 0); np.add(dome(NK.w * (1.15 - nq * 0.12), NK.h * 1.05, NK.len * 0.32, nm, 0, 0, -NK.len * 0.3)); neck.add(np); } // two-tone: the plate by the body nearer back, by the head nearer front // two neck plates, a dark gap between
      head.position.set(0, 0, NK.len); head.rotation.x = H[5]; neck.add(head);
    } else body.add(head);
    // built along +z from the pivot (yaw 0 here: the head's +z is the body's +z)
    if (hk === 'B') {
      head.add(ell(H[3], H[4], H[2] * 0.62, headM, 0, 0, H[2] * 0.42, 8, 5));
      head.add(ell(H[3] * 1.1, H[4] * 0.55, H[2] * 0.4, headM, 0, H[4] * 0.45, H[2] * 0.25, 7, 4));                // a heavy brow over the eyes
      head.add(ell(H[3] * 0.3, H[4] * 0.35, H[2] * 0.22, headM, H[3] * 0.55, H[4] * 0.55, H[2] * 0.15, 5, 3)); // one lump, uneven
      head.add(ell(H[3] * 0.55, H[4] * 0.55, 0.012, mat(0x120606, { rough: 0.2 }), 0, -H[4] * 0.25, H[2] * 1.02, 8, 5)); ud.mats.push(head.children[head.children.length - 1].material); // the dark throat
      for (var tt = 0; tt < 6; tt++) { var ht = cone(0.006, 0.03 + 0.008 * (tt % 3), teeth, 3), ta = (tt / 5 - 0.5) * 1.6; ht.position.set(Math.sin(ta) * H[3] * 0.45, -H[4] * 0.35 - Math.cos(ta) * 0.01, H[2] * 1.0); ht.rotation.x = PI * 0.62; head.add(ht); } // hooked inner teeth
    } else if (hk === 'A') {
      head.add(ell(H[3], H[4], H[2] * 0.6, shell, 0, 0, H[2] * 0.45, 9, 5));
      head.add(ell(H[3] * 0.5, H[4] * 0.45, 0.01, mat(0x100404, { rough: 0.2 }), 0, -H[4] * 0.2, H[2] * 1.02, 7, 4)); ud.mats.push(head.children[1].material);
    } else { // C: a flat wedge, no eyes; the throat between the jaws
      head.add(ell(H[3], H[4], H[2] * 0.7, headM, 0, 0, H[2] * 0.3, 9, 4));
      var th = L.throat, ring = new THREE.Mesh(new THREE.TorusGeometry(th.r * 1.05, th.r * 0.28, 4, 12), mouthM); ring.scale.set(1.25, 0.85, 1); ring.position.set(0, -0.004, H[2] * 0.98); head.add(ring);
      head.add(ell(th.r * 1.1, th.r * 0.75, 0.006, mat(0x020000, { rough: 0.9 }), 0, -0.004, H[2] * 0.97, 9, 3)); ud.mats.push(head.children[head.children.length - 1].material); // the throat: a black hole
      for (var n = 0; n < th.teeth; n++) { // a ring of needle teeth pointing in toward the throat
        var a2 = n / th.teeth * PI * 2, nt = cone(0.0035, 0.028, teeth, 3); nt.position.set(Math.cos(a2) * th.r * 1.15, Math.sin(a2) * th.r * 0.85 - 0.004, H[2] * 1.12);
        nt.rotation.order = 'ZXY'; nt.rotation.z = a2 + PI / 2; nt.rotation.x = -0.9; head.add(nt);
      }
      if (th.drool) { var dm = mat(th.drool, { rough: 0.1, flat: false }); ud.mats.push(dm); dm.transparent = true; dm.opacity = 0.7; // drool removed 2026-11-27 (Laurent)
        [[-0.018, 0.05], [0.012, 0.075], [0.026, 0.035]].forEach(function (d) { var dr = new THREE.Mesh(new THREE.CylinderGeometry(0.0015, 0.003, d[1], 4), dm); dr.position.set(d[0], -th.r * 0.6 - d[1] / 2, H[2] * 1.08); head.add(dr); }); }
    }
    if (L.eyes) { // small hard eyes, never bulbs (S2)
      var em = mat(L.eye, { rough: 0.08, metal: 0.3, flat: false }); ud.mats.push(em);
      for (var ei = 0; ei < L.eyes.n; ei++) [-1, 1].forEach(function (s) { head.add(ell(L.eyes.r, L.eyes.r * 0.8, L.eyes.r, em, s * (L.eyes.x + ei * 0.012), L.eyes.y - ei * 0.008, L.eyes.z - ei * 0.016, 6, 4)); });
    }
    var chin = new THREE.Object3D(); chin.position.set(0, -H[4], H[2] * 0.6); head.add(chin); ud.low.push(chin); // the head's underside, for the floor guard
    // mandibles, tusks or jaws: pivots at the mouth's sides, pointing forward, curving in; the right one a little bigger (uneven on purpose)
    var MD = L.mand;
    [-1, 1].forEach(function (s) {
      var sz = s > 0 ? 1.06 : (hk === 'B' ? 0.92 : 1), pv = aimed(s * MD.x, hk === 'B' ? -H[4] * 0.2 : 0, H[2] * (hk === 'C' ? 0.75 : 0.9), PI + s * MD.rest, -(MD.down || 0) * 0.3);
      var bl = blade(MD.len * sz, MD.r, MD.curve, -s, hk === 'B' ? weapon : weapon, teeth, MD.teeth || (hk === 'A' ? 3 : 0), MD.flat);
      if (hk === 'B') { bl.joints[0].rotation.x = -MD.down; bl.joints[1].rotation.x = MD.hook || 0.7; bl.joints[2].rotation.x = MD.hook || 0.7; } // down, then hooking up and forward (a boar's tusk, not a walrus's)
      var tip = null; bl.joints.forEach(function (j) { var o = new THREE.Object3D(); o.position.z = -MD.len * sz / 3; j.add(o); ud.low.push(o); tip = o; }); // each joint's end, for the floor guard
      pv.add(bl.root); head.add(pv); ud.mands.push({ g: pv, s: s, rest: MD.rest, open: MD.open, tip: tip });
    });

    // ---- abdomen ----
    var AB = L.abd, aroot = aimed(0, AB.y != null ? AB.y : 0.005, T[0] + (AB.at || 0), 0, 0), parent = aroot; body.add(aroot);
    for (var i = 0; i < AB.n; i++) {
      var k2 = i / Math.max(1, AB.n - 1), w = AB.w[0] + (AB.w[1] - AB.w[0]) * k2, h = AB.h[0] + (AB.h[1] - AB.h[0]) * k2, j = new THREE.Group();
      j.rotation.x = AB.curl[i] || 0; if (i) j.position.z = -AB.seg; parent.add(j);
      j.add(dome(w, h, AB.seg * (L.hump ? 1.05 : 0.72), L.tail != null ? tone(L.back, L.tail, k2) : shell, 0, h * 0.05, -AB.seg * 0.5)); // two-tone: paler toward the tail    // the plate (C round 4: longer, overlapping, one smooth taper)
      j.add(ell(w * 0.85, h * 0.6, AB.seg * 0.6, i % 2 && bk !== 'A' ? soft : belly, 0, -h * 0.05, -AB.seg * 0.5, 7, 4)); // the soft underside, flesh showing
      ud.abd.push(j); ud.abdRest.push(j.rotation.x); parent = j;
    }
    var end = new THREE.Group(); end.position.z = -AB.seg; parent.add(end); ud.abdEnd = end;
    var FC = L.forceps, fm = bk === 'B' ? mat(L.horn, { rough: 0.3, metal: 0.15 }) : weapon; if (fm !== weapon) ud.mats.push(fm);
    [-1, 1].forEach(function (s) {
      var pv = aimed(s * FC.x, 0, 0, -s * FC.rest, FC.out || 0), sz = s < 0 ? 1.08 : 1;
      var bl = blade(FC.len * sz, FC.r, FC.curve, s, fm, teeth, FC.teeth);
      pv.add(bl.root); end.add(pv); ud.forceps.push({ g: pv, s: s, rest: FC.rest, open: FC.open, out: FC.out || 0 });
    });

    // ---- legs: hip pivot (yaw, pitch), knee (pitch); the anim solves them so the feet stay planted ----
    var LG = L.legs;
    LG.hips.forEach(function (hp, i) {
      [-1, 1].forEach(function (s) {
        var big = i === 0 && LG.front ? LG.front : 1, L1 = LG.L1 * big, L2 = LG.L2 * big;
        var hip = aimed(s * hp[0], 0, hp[1], 0, 0); body.add(hip);
        if (LG.style === 'jointed') { jointedLeg(hip, i, L1, L2, LG, shell, jointM, weapon); ud.legs.push(hip.userData.leg = { hip: hip, knee: hip.userData.knee, L1: L1, L2: L2, hipPos: new THREE.Vector3(s * hp[0], 0, hp[1]), foot: [s * LG.feet[i][0], LG.feet[i][1]], s: s, i: i }); return; }
        hip.add(ell(LG.r * 1.5, LG.r * 1.5, LG.r * 1.5, shell, 0, 0, 0, 6, 4));
        hip.add(new THREE.Mesh(tubeGeo(L1, LG.r * 1.3, LG.r, 6), shell));
        var knee = new THREE.Group(); knee.position.z = -L1; knee.rotation.order = 'YXZ'; hip.add(knee);
        knee.add(ell(LG.r * 1.15, LG.r * 1.15, LG.r * 1.15, shell, 0, 0, 0, 6, 4));
        if (LG.shovel && i === 0) { // a digging foreleg: short, the tibia ending in a flat toothed shovel
          knee.add(new THREE.Mesh(tubeGeo(L2 * 0.75, LG.r * 1.05, LG.r * 1.15, 5), shell));
          for (var d = 0; d < 3; d++) { var dt = cone(LG.r * 0.55, L2 * 0.32, shell, 3); dt.position.set((d - 1) * LG.r * 1.3, 0, -L2 * 0.72); dt.rotation.x = -PI / 2 + 0.25; dt.rotation.z = (d - 1) * 0.35; knee.add(dt); } // mole-cricket digging claws
        } else {
          knee.add(new THREE.Mesh(tubeGeo(L2, LG.r * 1.05, LG.r * 0.12, 5), bk === 'B' ? shell : shell));
          for (var q = 0; q < (bk === 'B' ? 3 : 2); q++) { // spurs on the back of the shin, swept toward the foot
            var sp2 = cone(LG.r * 0.4, L2 * (0.12 + 0.04 * q), bk === 'B' ? spurM : shell, 3); sp2.position.set(0, LG.r * 0.6, -L2 * (0.3 + q * 0.2)); sp2.rotation.x = -1.2; knee.add(sp2);
          }
        }
        ud.legs.push({ hip: hip, knee: knee, L1: L1, L2: L2 * (LG.shovel && i === 0 ? 0.95 : 1), hipPos: new THREE.Vector3(s * hp[0], 0, hp[1]), foot: [s * LG.feet[i][0], LG.feet[i][1]], s: s, i: i });
      });
    });

    var len = (opts && opts.length) || CONFIG.stalkers.length; g.scale.setScalar(len); ud.length = len;
    ud.tris = count(g);
    var meshes = 0; g.traverse(function (o) { if (o.isMesh) meshes++; }); ud.meshes = meshes;
    if (typeof StalkerAnim !== 'undefined') StalkerAnim.pose(g, { t: 0, dt: 0, mode: 'idle' });
    return g;
  }
  function setAlpha(model, a) {
    model.userData.mats.forEach(function (m) { if (m._baseOp == null) m._baseOp = m.transparent ? m.opacity : 1; m.transparent = a < 1 || m._baseOp < 1; m.opacity = m._baseOp * a; });
  }
  // a colour set for one Stalker: one of CONFIG.stalkers.palettePool at random (rng: a function returning 0..1, Math.random by default); the fallback
  // CONFIG.stalkers.palette when the pool is empty
  function pickPalette(rng) {
    var pool = (CONFIG.stalkers.palettePool || []).filter(function (k) { return M().palettes && M().palettes[k]; });
    if (!pool.length) return CONFIG.stalkers.palette || null;
    return pool[Math.min(pool.length - 1, Math.floor((rng || Math.random)() * pool.length))];
  }
  return { make: make, looks: looks, setAlpha: setAlpha, pickPalette: pickPalette };
})();
