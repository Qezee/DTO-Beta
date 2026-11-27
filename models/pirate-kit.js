// Space pirate parts (3D Assets, Round 37, 2026-11-10): shared by the Bulkhead 12 and Furnace options.
// Laurent: "Space Pirate tools ... scavenger, fire, and occult theme". The pieces below are Claude's proposals
// for those three words; every sigil is an abstract placeholder mark until Laurent says what the pirates draw.
//
// PirateKit.sigil(b, pivot, colour, side, x, y, z, size, style)  painted mark on a flat side face (side +1 right, -1 left)
//   styles: 'eye' (ring, pupil, a line through), 'wheel' (ring, three spokes, six dots), 'crown' (ring, three spikes, dot)
// PirateKit.hand(b, pivot, side, x, y, z, h, turn)  R152: the pirates' painted red hand (pixel decal), h metres tall,
//   turned 'turn' radians in its face; side +1 faces +x, -1 faces -x, 'up' faces +y (then x is the height above the centre)
// PirateKit.smear(b, pivot, side, x, y, z, len, turn)  R151: old blood dragged by fingers (pixel decal), len metres long
// PirateKit.clamp(b, pivot, r, pos)        hose clamp around a tube (along z) with its screw on the right
// PirateKit.wrap(b, pivot, r, len, pos)    cord-wrapped section with three darker turns
// PirateKit.charm(b, pivot, len, tag)      cord hanging down from the 'pivot' origin with a bone tag or tooth
// PirateKit.weld(b, pivot, pos, len, rot)  weld bead (a lumpy rod)
// PirateKit.bolts(b, pivot, side, x, pts)  hex bolt heads on a side face, pts = [[y, z], ...]
// PirateKit.hose(b, pivot, pts, r)         flexible hose through points [x, y, z]
// PirateKit.valve(b, pivot, r, pos, rot)   small hand wheel (ring and four spokes), faces +x before rot
// PirateKit.lower(b, o)                    pistol grip (the P-9's outline), trigger and guard; o.grip / o.guard = [kind, colour]
// PirateKit.leftHand(y, a, z)              left-hand grip spec under a round section (the Carbine's)
var PirateKit = (function () {
  var K = WeaponKit, PI = Math.PI;
  var GRIP = [[0.040, 0.0], [-0.010, 0.0], [-0.008, -0.014], [0.022, -0.106], [0.072, -0.103], [0.044, 0.0]];
  function flat(g) { g = g.index ? g.toNonIndexed() : g; return g; }
  function face(side) { return [0, side * PI / 2, 0]; } // a flat XY shape turned to face +x or -x

  // ---- Painted sigils (placeholder marks) ----
  function line(b, pivot, colour, side, x, y, z, len, w, a) { // a: angle in the side plane, 0 = along z
    b.add(pivot, 'paint', colour, K.box(0.0006, w, len), [side * x, y, z], [a, 0, 0], { noWear: true });
  }
  function sigil(b, pivot, colour, side, x, y, z, s, style) {
    var X = x + 0.0004, rot = face(side), w = s * 0.09;
    b.add(pivot, 'paint', colour, flat(new THREE.RingGeometry(s - w, s, 14, 1)), [side * X, y, z], rot, { noWear: true });
    if (style === 'eye') {
      b.add(pivot, 'paint', colour, flat(new THREE.CircleGeometry(s * 0.34, 8)), [side * X, y, z], rot, { noWear: true });
      line(b, pivot, colour, side, x, y, z, s * 3.0, w, 0);
    } else if (style === 'wheel') {
      for (var i = 0; i < 3; i++) line(b, pivot, colour, side, x, y, z, s * 2, w * 0.8, i * PI / 3);
      for (i = 0; i < 6; i++) { var a = i * PI / 3 + PI / 6;
        b.add(pivot, 'paint', colour, flat(new THREE.CircleGeometry(w * 0.9, 5)), [side * X, y + Math.sin(a) * s * 1.35, z + Math.cos(a) * s * 1.35], rot, { noWear: true });
      }
    } else { // crown
      b.add(pivot, 'paint', colour, flat(new THREE.CircleGeometry(s * 0.22, 6)), [side * X, y, z], rot, { noWear: true });
      [-0.6, 0, 0.6].forEach(function (a) {
        line(b, pivot, colour, side, x, y + Math.cos(a) * s * 1.3, z + Math.sin(a) * s * 1.3, s * 0.55, w * 0.9, PI / 2 + a);
      });
    }
  }

  // ---- Decals ----
  function place(b, pivot, kind, colour, geo, side, x, y, z, turn) {
    var X = x + 0.0005, t = turn || 0;
    if (side === 'up') b.add(pivot, kind, colour, geo, [0, X, y], [-PI / 2, 0, t], { noWear: true });
    else b.add(pivot, kind, colour, geo, [side * X, y, z], [0, side * PI / 2, t], { noWear: true });
  }
  // side 'up': (x = surface height, y = z position along the gun)
  function hand(b, pivot, side, x, y, z, h, turn) { place(b, pivot, 'decal:hand', 'handRed', K.decal(h * 24 / 28, h), side, x, y, z, turn); }
  function smear(b, pivot, side, x, y, z, len, turn) { place(b, pivot, 'decal:smear', 'blood', K.decal(len, len / 2), side, x, y, z, turn); }

  // ---- Scavenged hardware ----
  function clamp(b, pivot, r, p) {
    b.add(pivot, 'steel', 'steel', K.cyl(r + 0.0018, 0.008, 10), p);
    b.add(pivot, 'steel', 'steel', K.box(0.008, 0.007, 0.011, 0.001), [p[0] + r + 0.004, p[1], p[2]]);
    b.add(pivot, 'steel', 'steel', K.cyl(0.0022, 0.012, 6), [p[0] + r + 0.004, p[1], p[2]], [PI / 2, 0, 0]);
  }
  function wrap(b, pivot, r, len, p) {
    b.add(pivot, 'cloth', 'wrap', K.cyl(r, len, 10), p);
    [-0.33, 0, 0.33].forEach(function (k) { b.add(pivot, 'cloth', 'soot', K.cyl(r + 0.0012, 0.003, 10), [p[0], p[1], p[2] + k * len], [0.12, 0, 0]); });
  }
  function charm(b, pivot, len, tag) {
    b.add(pivot, 'cloth', 'wrap', K.box(0.0018, len, 0.0018), [0, -len / 2, 0], null, { noWear: true });
    b.add(pivot, 'cloth', 'wrap', K.box(0.0045, 0.005, 0.0045), [0, -len + 0.002, 0], null, { noWear: true }); // knot
    if (tag === 'tooth') b.add(pivot, 'bone', 'bone', K.cyl(0.0042, 0.026, 5, 0), [0, -len - 0.013, 0], [-PI / 2, 0, 0]);
    else b.add(pivot, 'bone', 'bone', K.box(0.013, 0.02, 0.0035, 0.0012), [0, -len - 0.01, 0]);
  }
  function weld(b, pivot, p, len, rot) { b.add(pivot, 'rusty', 'soot', K.cyl(0.0028, len, 5), p, rot || [0, 0, 0]); }
  function bolts(b, pivot, side, x, pts) {
    pts.forEach(function (q) { b.add(pivot, 'steel', 'steel', K.cyl(0.0038, 0.003, 6), [side * (x + 0.0012), q[0], q[1]], [0, PI / 2, 0]); });
  }
  function hose(b, pivot, pts, r) {
    var curve = new THREE.CatmullRomCurve3(pts.map(function (p) { return new THREE.Vector3(p[0], p[1], p[2]); }));
    var g = flat(new THREE.TubeGeometry(curve, 8, r, 6, false)); g.userData.round = true;
    b.add(pivot, 'polymer', 'polymer', g);
  }
  function valve(b, pivot, r, p, rot) {
    var t = flat(new THREE.TorusGeometry(r, 0.0032, 3, 8)); t.rotateY(PI / 2); t.userData.round = true;
    b.add(pivot, 'steel', 'oxblood', t, p, rot);
    for (var i = 0; i < 2; i++) b.add(pivot, 'steel', 'oxblood', K.box(0.003, r * 2, 0.003), p, [i * PI / 2 + PI / 4, 0, 0]);
    b.add(pivot, 'steel', 'steel', K.cyl(0.005, 0.008, 6), p, [0, PI / 2, 0]);
  }
  function lower(b, o) {
    var gk = o.grip || ['polymer', 'polymer'], tk = o.guard || ['steel', 'soot'];
    b.pivot('trigger', 'root', [0, -0.006, -0.026]);
    b.add('trigger', 'steel', 'steel', K.profile([[0.004, 0.0], [0.0, -0.012], [0.003, -0.022], [0.007, -0.022], [0.005, -0.012], [0.008, 0.0]], 0.006, 0.001));
    b.add('root', gk[0], gk[1], K.profile(GRIP, 0.03, 0.003));
    b.add('root', tk[0], tk[1], K.box(0.012, 0.007, 0.06, 0.0015), [0, -0.036, -0.036]);
    b.add('root', tk[0], tk[1], K.box(0.012, 0.036, 0.008, 0.0015), [0, -0.02, -0.066]);
  }
  function holes(b, pivot, x, y, zs, r) {
    zs.forEach(function (z) { [1, -1].forEach(function (sx) {
      b.add(pivot, 'polymer', 'polymer', flat(new THREE.CircleGeometry(r, 8)), [sx * (x + 0.0004), y, z], face(sx), { noWear: true }); // flat dark disc: 8 tris
    }); });
  }
  function leftHand(y, a, z) {
    return {
      grip: { top: [0, y, z], down: [0, 0, 1], along: true, fw: [0, 1, 0], hx: a, hf: a, r: a * 0.5 },
      rows: [0, 0.019, 0.037, 0.054], knuckleSide: 1, walk: 1, knuckleBack: a + 0.009 + 0.012, palm: [0.35, 1, 0],
      thumb: [[-0.03, y - 0.006, z + 0.035], [-0.031, y + 0.002, z + 0.006], [-0.027, y + 0.01, z - 0.018]], thumbUp: [-1, 0.3, 0],
      elbow: [-0.42, -0.3, z + 0.4]
    };
  }
  return { hand: hand, smear: smear, sigil: sigil, clamp: clamp, wrap: wrap, charm: charm, weld: weld, bolts: bolts, hose: hose, valve: valve, lower: lower, holes: holes, leftHand: leftHand };
})();
