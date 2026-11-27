// Plasma Repeater (config id 'pulse', in-game name PLASMA REPEATER (R165), Plasma Charge family): three look options for Laurent
// to pick from (3D Assets, Round 41, 2026-11-11). Laurent: "broken cyborg arm that serves as a weapon". Shapes are
// Claude's proposals within that; colours are placeholders (synthSkin, steel, soot, plasma, cableRed, cableBlue).
//
// PulseModel.make('A' | 'B' | 'C') -> THREE.Group, real size (1 unit = 1 m), forward = -z, up = +y.
// The arm lies along the bore: the torn-off elbow at the back (+z), the hand at the front (-z) is the muzzle.
// A salvaged pistol grip (the P-9's outline) is strapped under it at the origin, so the right hand uses the P-9's grip
// pose; the left hand holds the forearm (PirateKit.leftHand).
// Named pivots (userData.parts): mag (a power cell plugged in under the forearm; drops on a reload), trigger, muzzle.
var PulseModel = (function () {
  var K = WeaponKit, PK = PirateKit, PI = Math.PI;
  var OPTIONS = {
    A: { name: 'A. Open palm', note: 'A whole forearm in pale synthetic skin, torn at the elbow with cables hanging out. The hand at the front is open, fingers spread forward like a cage round a glowing emitter in the palm. Pistol grip clamped on with steel bands.' },
    B: { name: 'B. Fist barrel', note: 'Picked (R163). The hand is clenched into a fist with a short barrel pushed out through it. The skin is torn open in the middle of the forearm, showing the metal bones and a glowing conduit. Since 2026-11-21 a front grip clamped under the forearm holds the left hand below the sight line.' },
    C: { name: 'C. Bare frame', note: 'No skin left: the metal skeleton of the arm (two bones, elbow and wrist joints, pistons, cables), a glowing plasma core between the bones, metal finger bones curled forward round the emitter.' }
  };
  var Y = 0.045, ELBOW = 0.11, WRIST = -0.29;
  var FGRIP = [0, 0.012, -0.2]; // option B's front grip: top centre of the grip block (2026-11-21) // bore height; the arm runs from the elbow (z 0.11) to the wrist (z -0.29)

  var up = new THREE.Vector3(0, 0, 1), q = new THREE.Quaternion(), e = new THREE.Euler();
  function rotTo(d) { q.setFromUnitVectors(up, d.clone().normalize()); e.setFromQuaternion(q); return [e.x, e.y, e.z]; }
  // A rod (cylinder) from point a to point b
  function rod(b, pivot, kind, colour, a, c, r, sides, rEnd) {
    var A = new THREE.Vector3().fromArray(a), C = new THREE.Vector3().fromArray(c), d = C.clone().sub(A), mid = A.clone().add(C).multiplyScalar(0.5);
    // K.cyl's rTop is its -z end; rotTo maps +z onto d, so rTop lands at a: pass rEnd as the radius at c
    b.add(pivot, kind, colour, K.cyl(rEnd == null ? r : r, d.length(), sides || 6, rEnd == null ? r : rEnd), mid.toArray(), rotTo(d.clone().negate()));
  }
  // A finger: segments from 'base' along 'dir', each one turned 'curl' rad toward 'bend' (a unit vector)
  function finger(b, pivot, kind, colour, base, dir, bend, lens, r, curl, knuckle) {
    var p = new THREE.Vector3().fromArray(base), d = new THREE.Vector3().fromArray(dir).normalize(), n = new THREE.Vector3().fromArray(bend).normalize();
    lens.forEach(function (L, i) {
      var nx = p.clone().addScaledVector(d, L);
      rod(b, pivot, kind, colour, p.toArray(), nx.toArray(), r * (1 - i * 0.12), 5);
      if (knuckle && i < lens.length - 1) b.add(pivot, knuckle[0], knuckle[1], K.cyl(r * 1.15, r * 1.6, 5), nx.toArray(), rotTo(d));
      p = nx; d.addScaledVector(n, Math.tan(curl)).normalize();
    });
  }
  function cable(b, pivot, colour, pts, r) {
    var curve = new THREE.CatmullRomCurve3(pts.map(function (p) { return new THREE.Vector3(p[0], p[1], p[2]); }));
    var g = new THREE.TubeGeometry(curve, 6, r || 0.0028, 4, false); g = g.index ? g.toNonIndexed() : g; g.userData.round = true;
    b.add(pivot, 'polymer', colour, g);
  }
  // Spread fingers round the bore at the front, pointing forward and out, tips curling back in (A and C)
  function cage(b, kind, colour, z, ring, r, knuckle) {
    [35, 80, 125, 170, -55].forEach(function (deg, i) {
      var a = deg * PI / 180, cx = Math.cos(a), cy = Math.sin(a), thumb = i === 4;
      var base = [cx * ring, Y + cy * ring, z], out = thumb ? 0.55 : 0.35;
      finger(b, 'root', kind, colour, base, [cx * out, cy * out, -1], [-cx, -cy, 0], thumb ? [0.026, 0.02] : [0.03, 0.022, 0.017], r * (thumb ? 1.15 : 1), 0.32, knuckle);
    });
  }

  function common(b, o) {
    PK.lower(b, { grip: ['polymer', 'polymer'], guard: ['steel', 'soot'] });
    b.pivot('mag', 'root', [0, -0.05, -0.1]);
    b.pivot('muzzle', 'root', [0, Y, o.muzzleZ]);
    // Bracket from the grip up to the arm, two steel bands round the arm
    b.add('root', 'scorch', 'soot', K.box(0.026, 0.02, 0.09, 0.002), [0, 0.008, -0.02]);
    o.bands.forEach(function (z) { b.add('root', 'steel', 'steel', K.cyl(o.bandR, 0.01, 10), [0, Y, z], null, o.flat ? { scale: [1.12, 0.86, 1] } : null); });
    PK.bolts(b, 'root', 1, 0.013, [[0.008, -0.045], [0.008, 0.005]]);
    // Power cell: plugged in under the forearm, a glowing window each side, a cable up into the arm
    // 2026-11-21 (Laurent): the Plasma Charge cell itself, standing, terminal up into the arm (was a box with glowing slits)
    K.plasmaCell(b, 'mag', [0, 0.047, 0], 0.016, 0.064); // terminal up to the metal bones in option B's tear
    // Severed elbow: cables hanging out of the back
    cable(b, 'root', 'cableRed', [[0.006, Y + 0.004, ELBOW - 0.01], [0.012, Y - 0.01, ELBOW + 0.03], [0.016, Y - 0.05, ELBOW + 0.045]]);
    cable(b, 'root', 'cableBlue', [[-0.008, Y - 0.002, ELBOW - 0.01], [-0.014, Y - 0.02, ELBOW + 0.025], [-0.01, Y - 0.06, ELBOW + 0.03]]);
    cable(b, 'root', 'polymer', [[0.0, Y + 0.008, ELBOW - 0.01], [0.004, Y + 0.0, ELBOW + 0.04], [0.0, Y - 0.035, ELBOW + 0.06]], 0.0035);
  }
  function finish(b, name) { var g = b.build(name); g.userData.muzzle = g.userData.parts.muzzle; return g; }
  // Torn skin edge: a ragged ring of small flaps round the arm at z
  function torn(b, z, r, dir) { // (on the flattened forearm: x and y scaled like FL)
    for (var i = 0; i < 7; i++) {
      var a = i / 7 * PI * 2 + 0.3, len = 0.006 + ((i * 7) % 5) * 0.003;
      b.add('root', 'synth', 'synthSkin', K.box(0.012, 0.0025, len), [Math.cos(a) * (r - 0.001) * 1.12, Y + Math.sin(a) * (r - 0.001) * 0.86, z + dir * len / 2], [0, 0, a + PI / 2]);
    }
  }

  // ---- A. Open palm ----
  function optionA() {
    var b = K.builder();
    common(b, { muzzleZ: -0.335, bands: [-0.045, 0.005], bandR: 0.0345, flat: true });
    // Forearm: synthetic skin, thick at the elbow, thinner at the wrist
    var FL = { scale: [1.12, 0.86, 1] }; // a forearm is wider than it is tall
    b.add('root', 'synth', 'synthSkin', K.cyl(0.031, ELBOW + 0.1, 12, 0.034), [0, Y, (ELBOW - 0.1) / 2], null, FL);   // swell below the elbow
    b.add('root', 'synth', 'synthSkin', K.cyl(0.034, WRIST * -1 - 0.1, 12, 0.024), [0, Y, (-0.1 + WRIST) / 2], null, FL);
    torn(b, ELBOW, 0.031, 1);
    b.add('root', 'steel', 'steel', K.cyl(0.02, 0.012, 10), [0, Y, ELBOW + 0.004]);           // elbow socket, metal inside the tear
    b.add('root', 'scorch', 'soot', K.cyl(0.012, 0.012, 8), [0, Y, ELBOW + 0.012]);
    // Wrist and palm: the palm faces forward, a glowing emitter in it
    b.add('root', 'synth', 'synthSkin', K.cyl(0.026, 0.035, 12, 0.03), [0, Y, WRIST - 0.0175]);
    b.add('root', 'steel', 'steel', K.cyl(0.019, 0.006, 12), [0, Y, WRIST - 0.037]);
    b.add('root', 'plasma', 'plasma', K.cyl(0.013, 0.004, 12), [0, Y, WRIST - 0.04], null, { noWear: true });
    cage(b, 'synth', 'synthSkin', WRIST - 0.03, 0.026, 0.0068, ['steel', 'steel']);
    // A rip on top of the forearm showing a glowing seam
    b.add('root', 'steel', 'soot', K.box(0.012, 0.004, 0.05), [0.006, Y + 0.026, -0.15], [0, 0.15, 0]);
    b.add('root', 'plasma', 'plasma', K.box(0.004, 0.0045, 0.04), [0.006, Y + 0.026, -0.15], [0, 0.15, 0], { noWear: true });
    return finish(b, 'pulse-A');
  }

  // ---- B. Fist barrel ----
  function optionB() {
    var b = K.builder(), gap = [-0.07, -0.17];
    common(b, { muzzleZ: -0.405, bands: [-0.035, 0.02], bandR: 0.034, flat: true });
    // Skin in two pieces with a tear between them
    var FL = { scale: [1.12, 0.86, 1] }; // a forearm is wider than it is tall
    b.add('root', 'synth', 'synthSkin', K.cyl(0.031, ELBOW - gap[0], 12, 0.033), [0, Y, (ELBOW + gap[0]) / 2], null, FL);
    b.add('root', 'synth', 'synthSkin', K.cyl(0.029, gap[1] - WRIST, 12, 0.024), [0, Y, (gap[1] + WRIST) / 2], null, FL);
    torn(b, ELBOW, 0.031, 1); torn(b, gap[0], 0.0285, -1); torn(b, gap[1], 0.027, 1);
    b.add('root', 'steel', 'steel', K.cyl(0.02, 0.012, 10), [0, Y, ELBOW + 0.004]);
    // Inside the tear: two metal bones and a glowing conduit
    [1, -1].forEach(function (s) { rod(b, 'root', 'steel', 'steel', [s * 0.012, Y - 0.004, gap[0] + 0.01], [s * 0.011, Y - 0.004, gap[1] - 0.01], 0.006, 6); });
    b.add('root', 'plasma', 'plasma', K.cyl(0.006, gap[0] - gap[1] + 0.01, 8), [0, Y + 0.01, (gap[0] + gap[1]) / 2], null, { noWear: true });
    cable(b, 'root', 'cableRed', [[0.016, Y + 0.012, gap[0]], [0.024, Y + 0.02, -0.12], [0.016, Y + 0.012, gap[1]]], 0.0024);
    // Fist: a block of hand, knuckle row on top-front, curled fingers under it, thumb across the side
    b.add('root', 'synth', 'synthSkin', K.cyl(0.024, 0.02, 12, 0.027), [0, Y, WRIST - 0.01]);
    b.add('root', 'synth', 'synthSkin', K.box(0.056, 0.05, 0.06, 0.01), [0, Y, WRIST - 0.045]);
    for (var i = 0; i < 4; i++) {
      var x = -0.021 + i * 0.014;
      b.add('root', 'synth', 'synthSkin', K.box(0.013, 0.016, 0.018), [x, Y + 0.014, WRIST - 0.078]);   // knuckles
      b.add('root', 'synth', 'synthSkin', K.box(0.013, 0.022, 0.014), [x, Y - 0.012, WRIST - 0.072]);   // curled fingers
    }
    b.add('root', 'synth', 'synthSkin', K.box(0.012, 0.014, 0.04, 0.005), [-0.03, Y - 0.006, WRIST - 0.055], [0, 0.3, 0]); // thumb
    // Barrel out through the fist, a glowing ring at the muzzle
    b.add('root', 'scorch', 'soot', K.cyl(0.011, 0.05, 8), [0, Y, WRIST - 0.09]);
    b.add('root', 'steel', 'steel', K.cyl(0.0135, 0.012, 8), [0, Y, WRIST - 0.109]);
    b.add('root', 'plasma', 'plasma', K.cyl(0.0075, 0.003, 8), [0, Y, WRIST - 0.1155], null, { noWear: true });
    // 2026-11-21 (Laurent: "add a grip to the Repeater so that the Hoverdot isn't blocked by the character's hand"): a salvaged
    // vertical grip clamped under the forearm by a steel band, so the left hand holds it below the arm, out of the sight line
    b.add('root', 'steel', 'steel', K.cyl(0.0335, 0.012, 10), [0, Y, FGRIP[2]], null, { scale: [1.12, 0.86, 1] });
    b.add('root', 'scorch', 'soot', K.box(0.022, 0.016, 0.03, 0.002), [0, FGRIP[1] + 0.01, FGRIP[2]]);
    b.add('root', 'polymer', 'polymer', K.box(0.026, 0.072, 0.026, 0.005), [0, FGRIP[1] - 0.036, FGRIP[2]]);
    for (i = 0; i < 3; i++) b.add('root', 'steel', 'soot', K.box(0.0275, 0.004, 0.0275, 0.001), [0, FGRIP[1] - 0.018 - i * 0.017, FGRIP[2]], null, { noWear: true });
    b.add('root', 'steel', 'steel', K.box(0.028, 0.006, 0.028, 0.0015), [0, FGRIP[1] - 0.073, FGRIP[2]]);
    PK.bolts(b, 'root', 1, 0.012, [[FGRIP[1] + 0.01, FGRIP[2]]]);
    return finish(b, 'pulse-B');
  }

  // ---- C. Bare frame ----
  function optionC() {
    var b = K.builder();
    common(b, { muzzleZ: -0.33, bands: [-0.04, 0.01], bandR: 0.025 });
    // Elbow and wrist joints (across x), two bones between them
    b.add('root', 'scorch', 'soot', K.cyl(0.022, 0.05, 10), [0, Y, ELBOW - 0.01], [0, PI / 2, 0]);
    b.add('root', 'steel', 'steel', K.cyl(0.009, 0.056, 8), [0, Y, ELBOW - 0.01], [0, PI / 2, 0]);
    b.add('root', 'scorch', 'soot', K.cyl(0.016, 0.042, 10), [0, Y, WRIST], [0, PI / 2, 0]);
    [1, -1].forEach(function (s) {
      rod(b, 'root', 'steel', 'steel', [s * 0.014, Y + 0.002, ELBOW - 0.02], [s * 0.012, Y, WRIST + 0.01], 0.0065, 6);
      // Pistons along the outside of the bones
      rod(b, 'root', 'scorch', 'soot', [s * 0.022, Y - 0.012, ELBOW - 0.04], [s * 0.019, Y - 0.01, -0.12], 0.0045, 6);
      rod(b, 'root', 'steel', 'steel', [s * 0.019, Y - 0.01, -0.12], [s * 0.017, Y - 0.008, WRIST + 0.02], 0.0028, 6);
    });
    // The plasma core between the bones, in a cage of three rings
    b.add('root', 'plasma', 'plasma', K.cyl(0.009, 0.16, 8), [0, Y, -0.1], null, { noWear: true });
    [-0.03, -0.1, -0.17].forEach(function (z) { b.add('root', 'steel', 'steel', K.cyl(0.0115, 0.006, 8), [0, Y, z]); });
    cable(b, 'root', 'cableRed', [[0.01, Y + 0.012, ELBOW - 0.03], [0.006, Y + 0.02, -0.08], [0.008, Y + 0.012, WRIST + 0.02]], 0.0024);
    cable(b, 'root', 'cableBlue', [[-0.01, Y - 0.012, ELBOW - 0.03], [-0.006, Y - 0.02, -0.1], [-0.008, Y - 0.014, WRIST + 0.02]], 0.0024);
    // Hand frame: a metal palm ring with the emitter, finger bones curled round it
    b.add('root', 'scorch', 'soot', K.cyl(0.018, 0.016, 10, 0.02), [0, Y, WRIST - 0.018]);
    b.add('root', 'plasma', 'plasma', K.cyl(0.012, 0.003, 10), [0, Y, WRIST - 0.027], null, { noWear: true });
    cage(b, 'steel', 'steel', WRIST - 0.024, 0.02, 0.0042, null); // bare finger bones
    return finish(b, 'pulse-C');
  }

  // Left hand under the forearm (its half width there)
  // B (2026-11-21): on its front grip, below the arm (NewWeaponsC.vGrip: the Foregrip attachment's hand; loads after this file)
  var LEFT = { A: PK.leftHand(Y, 0.032, -0.2), B: null, C: PK.leftHand(Y - 0.004, 0.02, -0.2) };
  function grip(id) { return { right: P9Model.grip().right, left: id === 'B' ? (window.NewWeaponsC ? NewWeaponsC.vGrip(FGRIP, [-0.36, -0.34, 0.1]) : PK.leftHand(Y, 0.03, -0.21)) : LEFT[id] || LEFT.A }; }
  var made = { A: optionA, B: optionB, C: optionC };
  return { make: function (id) { return (made[id] || optionA)(); }, grip: grip, options: OPTIONS };
})();
