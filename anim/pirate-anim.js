// Pirate procedural animator (Animation, 2026-11-13). Contract: pirate-build-plan.md ("Code contract").
// PirateAnim.animate(model, state, t, dt, opts) -> events [{ type: 'footstep', foot: 'L' | 'R' } | { type: 'shot' } |
//                                                          { type: 'cutSpark' } | { type: 'deathThud' }]
//   model: PirateModel.make(). The game places and turns the group; this only poses its pivots (and the hips height).
//   state: idle | walk | crouchWalk | crouchIdle | sprint | aim | fire | openDoor | cutDoor | loot | hit | dead
//   t: seconds (absolute), dt: seconds this frame.
//   opts (all optional): speed (m/s, drives the stride so feet don't slide), aimPitch (rad, + = up),
//     lookYaw (rad, head and torso relative to the body, + = toward the Pirate's left, +x), fireRate (s between shots),
//     progress (0..1 for openDoor, cutDoor, loot, coverRise; without it these loop on their own timing).
//   2026-11-20 cover moves (Laurent: "a crouching down animation, a peeking animation, a standing up to shoot animation"; R942, R943):
//     coverDuck: drops fast into the low crouch behind cover (head first, gun tucked under the top) and holds it, breathing.
//     coverPeek: a look only (R942 "sometimes only a look"): opts.peekEye (m above its feet: where its eyes should be) or
//       opts.peekUp 0..1 = how far it rises out of the low crouch toward
//       standing (over low cover: just enough for the eyes to clear the top); opts.lean -1..1 = leans its head and shoulder out
//       sideways (past a tall prop's edge; + = toward its left, +x), from the plain crouch. A quick head scan while up or out.
//       2026-11-20: opts.overLean -1..1: over low cover, also leaned to one side (+ = its left), DEFAULTS.cover.overLean of the side lean.
//     coverRise: stands up from the low crouch to the aim pose (progress 0..1 over CONFIG.pirates.tactics.coverMoves.rise;
//       the gun comes up ahead of the legs). Ends exactly on the 'aim' pose, so aim / fire follow without a pop.
// PirateAnim.reset(model): back to the rest pose, memory cleared (the viewer's scrub bar replays from 0).
// PirateAnim.states(): the state names.
// How it works: each state gives a target pose (joint angles); the shown pose eases toward it (blendRate), so states
// never pop. The weapon hand and the flashlight hand are then turned so the muzzle and the lamp point along the
// aim (lookYaw, aimPitch) whatever the body does: the lamp stays steady. Last, the hips are lifted or lowered so the
// lowest sole, toe or knee touches the floor (crouch, kneel and walk bob come from this). Dead: a buckle and a fall
// backward that ends lying flat; every vertex is kept above the floor.
// Numbers below (DEFAULTS) move to CONFIG.anim.pirate when the model is joined into the game.
var PirateAnim = (function () {
  var DEFAULTS = {
    cigLift: { arm: [-1.0, 0, -0.5], fore: -2.35, hand: 0.35, head: -0.1 }, // 2026-11-16 (R430): left hand at the lips (rad) [CLAUDE]
    blendRate: 9,          // 1/s: pose easing toward a new state (about 0.3 s to settle)
    hitBlendRate: 28,      // 1/s while flinching (fast)
    deadBlendRate: 60,     // 1/s while dying (follows the fall closely; 2026-11-17: 60, was 24, for the fast throw-down)
    speed: { walk: 1.4, crouchWalk: 0.8, sprint: 4.5 },          // m/s when opts.speed is not given
    stride: { walk: 1.5, crouchWalk: 1.0, sprint: 2.7 },         // m per full cycle (two steps)
    legSwing: { walk: 0.42, crouchWalk: 0.36, sprint: 0.8 },     // rad: thigh swing forward and back
    kneeLift: { walk: 0.8, crouchWalk: 0.55, sprint: 1.6 },      // rad: extra knee bend while the foot swings
    stanceKnee: { walk: 0.1, crouchWalk: 0, sprint: 0.25 },      // rad: knee bend while the foot is planted
    armSwing: { walk: 0.32, crouchWalk: 0.15, sprint: 0.75 },    // rad: free arm swing
    lean: { walk: 0.04, sprint: 0.5 },                           // rad: forward lean of hips and spine
    twist: { walk: 0.08, sprint: 0.14 },                         // rad: hips turn with the stride (spine turns back)
    crouch: { hips: 0.3, spine: 0.22, thigh: -1.3, knee: 1.85 }, // rad: crouch pose (the hips drop to keep feet down)
    breath: { rate: 0.28, amount: 0.018 },                       // Hz, rad (idle chest rise)
    glance: { rate: 0.13, amount: 0.12 },                        // Hz, rad: idle head turns
    lowReady: -0.5,        // rad: weapon pitch while carried (pointing at the floor ahead)
    lampDown: -0.08,
    wornTurn: 1,           // 2026-11-17: share (0..1) a worn lamp turns on its clamp toward the aim (1 = exactly along it) [CLAUDE]       // rad: the flashlight points a little under the aim line while walking
    aimShare: { spine: 0.55, head: 0.45 }, // lookYaw split between the torso and the head
    fireRate: 0.45,        // s between shots when opts.fireRate is not given
    // 2026-11-17 (Laurent, reference pictures): how each weapon is held. One-handed (Mulcher, P-9, Whisper): carried upright
    // beside the shoulder, muzzle up; fired with both arms out, the flashlight hand under the gun hand, back to back (or the
    // free hand wrapped round the grip without a flashlight). Two-handed (Bulkhead, Carbine, Pirate Cutting Torch): carried at
    // low ready, muzzle down and across, the free hand on the fore end; fired from the shoulder. Hand points are the wrist,
    // in spine space (m, R = -x, forward +z); poles are where the elbow points (spine space); left points are in the
    // weapon's grip space (z along the barrel, measured from the fore end, fore[weapon], for two-handed holds). Angles rad. [CLAUDE] tuning.
    hold: {
      twoHanded: ['bulkhead', 'carbine', 'torch', 'smg', 'bullpup'], // 2026-11-24: the Rogue's Kestrel and Gremlin as the Carbine; its Slate-1 one-handed as the Whisper
      fore: { bulkhead: 0.24, carbine: 0.22, torch: 0.22, smg: 0.16, bullpup: 0.2 },  // [CLAUDE: the Kestrel and Gremlin]     // m from the grip to the support hand along the barrel
      vertical: { hand: [-0.3, 0.32, 0.17], pole: [-0.3, -1, 0.15], pitch: 1.4, roll: 1.45 },
      lowReady: { hand: [-0.12, 0.14, 0.14], pole: [-0.5, -1, -0.4], pitch: -0.45, yaw: 0.5, roll: 0.15, left: [0.04, -0.03, 0], leftPole: [0.6, -1, -0.1], sup: -1.3 },
      harries: { hand: [-0.05, 0.38, 0.5], pole: [-0.5, -1, -0.2], left: [0.04, -0.035, -0.07], leftPole: [0.7, -1, -0.1] },
      cupped: { hand: [-0.05, 0.38, 0.49], pole: [-0.5, -1, -0.2], left: [0.05, -0.06, -0.04], leftPole: [0.7, -1, -0.1], sup: -1.3 },
      shoulder: { hand: [-0.13, 0.31, 0.19], pole: [-1, -0.35, -0.1], left: [0.02, -0.06, 0], leftPole: [0.45, -1, 0], sup: -1.3, head: 0.14, tilt: 0.12 },
      sprintUp: 0.08           // m: the low-ready gun hand comes up a little while sprinting
    },
    recoil: { muncher: { kick: 0.32, elbow: 0.35, spine: 0.07, decay: 13 }, carbine: { kick: 0.12, elbow: 0.25, spine: 0.04, decay: 16 }, p9: { kick: 0.3, elbow: 0.3, spine: 0.05, decay: 13 }, whisper: { kick: 0.18, elbow: 0.2, spine: 0.03, decay: 15 }, simplePistol: { kick: 0.22, elbow: 0.22, spine: 0.035, decay: 14 }, smg: { kick: 0.1, elbow: 0.2, spine: 0.03, decay: 17 }, bullpup: { kick: 0.13, elbow: 0.26, spine: 0.045, decay: 16 }, bulkhead: { kick: 0.42, elbow: 0.45, spine: 0.1, decay: 11 }, torch: { kick: 0.06, elbow: 0.08, spine: 0.015, decay: 9 } },
    hit: { time: 0.5, back: 0.38, twist: 0.32, head: 0.45, arms: 0.5 },
    // 2026-11-17 (Laurent): the killing hit throws the Pirate onto its back fast, and it ends flat, every limb along the floor,
    // in one of several poses (picked per Pirate). time s; snap = share of the time the hit jolts the body before the fall
    // starts; impact = share when the back hits the floor (deathThud); settle rad of bounce after. Poses [CLAUDE]: per arm
    // [spread, elbow] rad in the floor plane (spread 0 = along the side, PI/2 = straight out, PI = above the head; elbow +
    // bends the forearm on toward the head, - back toward the body); legs [right, left] spread rad; head turn rad; yaw rad on
    // the floor. jitter rad: random change per Pirate on every angle
    dead: { time: 0.5, snap: 0.12, impact: 0.72, settle: 0.07, jitter: 0.12,
            poses: [
              { armR: [1.3, 0.35], armL: [1.1, 0.25], legs: [0.25, 0.2], head: 0.55, yaw: 0.1 },    // arms flung out
              { armR: [2.5, 0.5], armL: [0.45, -0.25], legs: [0.1, 0.32], head: -0.45, yaw: -0.15 }, // one arm over the head
              { armR: [2.2, 0.6], armL: [2.4, 0.4], legs: [0.18, 0.12], head: 0.2, yaw: 0.05 },     // both arms over the head
              { armR: [0.35, 0.15], armL: [0.65, 0.55], legs: [0.05, 0.38], head: 0.65, yaw: -0.2 }, // arms by the sides, a leg out
              { armR: [1.75, 1.05], armL: [0.9, -0.15], legs: [0.32, 0.06], head: -0.6, yaw: 0.25 }  // twisted, a bent arm
            ] },
    door: { time: 1.6, reach: 1.3, press: 0.2 },      // s (loop without progress); rad
    melee: { time: 0.45, wind: 0.35, yaw: 0.5, thrust: 0.35, lean: 0.25 }, // 2026-11-17 contact hit and door blows: a gun-butt shove; progress 0..1 [CLAUDE]
    pry: { time: 4.5, every: 1.1, yaw: 0.45, twist: 0.25, lean: 0.1 }, // 2026-11-17 Crowbar: s (CONFIG.doors.pry when there); rad heave [CLAUDE]
    cut: { time: 4.0, from: 0.25, to: -0.55, sparkGap: 0.09, jitter: 0.012 }, // s; rad cut line (pitch); s between sparks
    loot: { time: 3.0, rummage: 1.4, lookPitch: -0.75, lean: 0.4 },          // s; Hz; rad
    footstepShares: [0.25, 0.75], // cycle shares where the left and the right foot plant
    // 2026-11-20 cover moves (R943: "snappy, trained"). [CLAUDE] numbers. Times in s live in CONFIG.pirates.tactics.coverMoves
    // (the rules wait on them); these are the poses. low: the deep crouch behind cover (rad; the hips drop to keep the feet
    // down), eye about 0.75 m so the head stays under a 0.95 m prop. blend 1/s: pose easing in the cover states (18 settles in
    // about 0.2 s, the plain states use blendRate 9). headLead: the chin drops this much first as it ducks, gone after headLeadTime.
    // tuck: a one-handed gun held in at the chest, muzzle down and forward, so it does not stick up over the cover (spine space).
    // scan: the head sweeps this far (rad) at rate Hz while it looks. lean: rad of hips, spine and head roll at lean 1 (the
    // head stays near level), shoulder turn toward the edge.
    cover: {
      blend: 18,
      low: { hips: 0.58, spine: 0.75, thigh: -1.75, knee: 2.45, splay: 0.2, head: 0.55, back: 0.1 }, // head: chin down past level; back: m the body sits back of its spot (the hunched head stays off a prop 0.65 m ahead). Head top 0.87 m
      headLead: 0.35, headLeadTime: 0.14,
      tuck: { hand: [-0.12, 0.08, 0.3], pole: [-0.6, -1, -0.2], pitch: -0.75, yaw: 0.35, roll: 0.3, twoPitch: -0.45, twoIn: 0.08 }, // two*: a long gun pulled in (pitch: its muzzle just off the floor)
      scan: { amount: 0.28, rate: 0.85 },
      lean: { hips: 0.12, spine: 0.55, head: 0.42, turn: 0.18 },
      // 2026-11-20 (Laurent: "sometimes peek while leaning left or right as well"): a look over low cover may lean to one side
      // (opts.overLean -1..1, + = its left): the side lean's rolls times this share, laid on the over-the-top pose [CLAUDE]
      overLean: 0.75,
      peekUp: 0.3,          // viewer only: rise share when neither opts.peekEye nor opts.peekUp is given
      // the head's middle (m above the feet) at rise share 0, 0.1 ... 1, measured in the viewer (Mulcher, option A, 2026-11-20):
      // opts.peekEye (m) is turned into the share through this, so the eyes land just over the prop's top
      eyeCurve: [0.69, 0.84, 0.98, 1.11, 1.23, 1.34, 1.44, 1.52, 1.58, 1.62, 1.63],
      rise: 0.3, look: 0.8  // viewer only: s when CONFIG is not loaded (the game uses CONFIG.pirates.tactics.coverMoves)
    },
    // 2026-11-20 (A2, pirate-look-build-plan.md; R948 "leader only"): the reaction when a Pirate's voiceline plays, laid over any
    // living state for time s (opts.spot = { t: s since the line, kind }). in / out s: how fast it comes and goes. Every kind snaps
    // the head (and part of the torso) straight to the look angles. 'gun': the gun comes up to the aim pose; 'whisper': that, and
    // it sinks (knees and hips bend, rad) and hunches; 'point': that, and the free arm points along the look (the Raider leader's
    // "Over there!"); 'nod': no gun, a nod (rad, chin down) for a friendly "Sup". [CLAUDE]
    spot: { time: 0.6, in: 0.12, out: 0.25, torso: 0.6,
            sink: { thigh: -0.38, knee: 0.7, hips: 0.12, spine: 0.12 },
            point: { arm: -1.48, side: -0.05, turn: 0.45, fore: -0.06 },
            nod: { amount: 0.28, time: 0.45 } },
    // 2026-11-28 (Laurent): a Mercenary acknowledging your low ready (opts.lowAck 0..1, the low-ready standoff, CONFIG.trust.lowReady):
    // its gun goes deeper than the usual carry, muzzle at the floor, so you see it worked. two: a long gun pulled in, muzzle down
    // past the carry; one: a pistol held low in front, muzzle at the floor (spine space, rad). Played over idle and walk. [CLAUDE]
    ackLow: { two: { hand: [-0.1, 0.05, 0.16], pitch: -1.05, yaw: 0.3, roll: 0.1 },
              one: { hand: [-0.14, -0.02, 0.22], pole: [-0.6, -1, -0.2], pitch: -1.25, yaw: 0.15, roll: 0.15 } }
  };
  var SPOT_STATES = /^(idle|walk|crouchWalk|crouchIdle|sprint|aim|fire|coverDuck|coverPeek|coverRise)$/; // where a spot reaction may play
  var STATES = ['idle', 'walk', 'crouchWalk', 'crouchIdle', 'sprint', 'aim', 'fire', 'openDoor', 'cutDoor', 'pryDoor', 'loot', 'hit', 'dead', 'melee', 'coverDuck', 'coverPeek', 'coverRise'];
  var SIDES = ['R', 'L'];
  var KEYS = ['hipsRX', 'hipsRY', 'hipsRZ', 'hipsDrop', 'spineRX', 'spineRY', 'spineRZ', 'headRX', 'headRY', 'headRZ',
              'gunW', 'gunPitch', 'gunYaw', 'lampW', 'lampPitch', 'lampYaw',
              // 2026-11-17: arm reach (IK) weight, wrist target, elbow pole; the gun's roll; the support hand's grip on the gun
              'ikRW', 'ikRX', 'ikRY', 'ikRZ', 'ikRPX', 'ikRPY', 'ikRPZ', 'ikLW', 'ikLX', 'ikLY', 'ikLZ', 'ikLPX', 'ikLPY', 'ikLPZ', 'ikLS', 'ikRS',
              'gunRoll', 'supW', 'supRoll', 'hipsBack'];
  function name(part, n, axis) { return part + n + axis; } // e.g. armRRX = right upper arm, rotation x
  SIDES.forEach(function (n) {
    [['arm', 'RX'], ['arm', 'RY'], ['arm', 'RZ'], ['fore', 'RX'], ['hand', 'RX'], ['hand', 'RZ'], ['leg', 'RX'], ['leg', 'RZ'], ['shin', 'RX'], ['foot', 'RX'], ['foot', 'Flat']].forEach(function (p) { KEYS.push(name(p[0], n, p[1])); });
  });

  function clamp(x, a, b) { return x < a ? a : x > b ? b : x; }
  function smooth(x) { x = clamp(x, 0, 1); return x * x * (3 - 2 * x); }
  function mix(a, b, k) { return a + (b - a) * k; }
  function frac(x) { return x - Math.floor(x); }

  var T = null;
  function tmp() {
    if (T) return T;
    T = { v: new THREE.Vector3(), m: new THREE.Matrix4(), m2: new THREE.Matrix4(), q0: new THREE.Quaternion(), q1: new THREE.Quaternion(),
          q2: new THREE.Quaternion(), q3: new THREE.Quaternion(), e: new THREE.Euler(0, 0, 0, 'YXZ'),
          t: new THREE.Vector3(), pole: new THREE.Vector3(), s: new THREE.Vector3(), e0: new THREE.Vector3(), h0: new THREE.Vector3(), d: new THREE.Vector3(),
          n: new THREE.Vector3(), u: new THREE.Vector3(), u2: new THREE.Vector3(), f: new THREE.Vector3(), x: new THREE.Vector3(), y: new THREE.Vector3(), z: new THREE.Vector3() };
    return T;
  }
  function zero() { var p = {}; KEYS.forEach(function (k) { p[k] = 0; }); return p; }

  function mem(model) {
    var u = model.userData;
    if (u._anim) return u._anim;
    var a = u._anim = { state: null, stateT: 0, pose: zero(), phase: 0, recoil: 0, shotT: 0, sparkT: 0, thud: false, deadLift: null, seed: 0 };
    for (var i = 0; i < model.uuid.length; i++) a.seed = (Math.imul(a.seed, 31) + model.uuid.charCodeAt(i)) >>> 0;
    a.off = (a.seed % 1000) / 1000; // per-Pirate offset for idle timing
    a.hipsY = u.parts.hips.position.y; a.hipsZ = u.parts.hips.position.z;
    return a;
  }
  function reset(model) {
    var u = model.userData, P = u.parts;
    if (u._anim) { P.hips.position.y = u._anim.hipsY; P.hips.position.z = u._anim.hipsZ; }
    delete u._anim;
    ['hips', 'spine', 'head', 'armR', 'armL', 'foreR', 'foreL', 'handR', 'handL', 'legR', 'legL', 'shinR', 'shinL', 'footR', 'footL'].forEach(function (k) { if (P[k]) P[k].rotation.set(0, 0, 0); });
  }

  // ---- Shared pose pieces ----
  function stance(p) { p.legRRZ = -0.05; p.legLRZ = 0.05; p.shinRRX = 0.06; p.shinLRX = 0.06; p.footRFlat = 1; p.footLFlat = 1; }
  function look(p, o, share) { // torso and head follow lookYaw and aimPitch
    var s = share == null ? 1 : share;
    p.spineRY += o.lookYaw * DEFAULTS.aimShare.spine * s; p.headRY += o.lookYaw * DEFAULTS.aimShare.head * s;
    p.spineRX += -o.aimPitch * 0.3 * s; p.headRX += -o.aimPitch * 0.5 * s;
  }
  function carryGun(p, o) { // right hand: weapon at low ready
    p.armRRX = -0.32; p.armRRZ = 0.12; p.foreRRX = -1.0;
    p.gunW = 1; p.gunPitch = DEFAULTS.lowReady + o.aimPitch * 0.3; p.gunYaw = o.lookYaw * 0.5;
  }
  function freeLeft(p, o, hasLamp) { // left hand: flashlight held out and aimed, or hanging loose
    if (hasLamp) { p.armLRX = -0.95; p.armLRZ = -0.12; p.foreLRX = -0.55; p.lampW = 1; p.lampPitch = o.aimPitch + DEFAULTS.lampDown; p.lampYaw = o.lookYaw; }
    else { p.armLRX = -0.12; p.armLRZ = 0.1; p.foreLRX = -0.35; }
  }
  function aimArms(p, o, hasLamp) {
    var up = o.aimPitch;
    p.armRRX = -1.42 - up * 0.85; p.armRRZ = 0.28; p.foreRRX = -0.22;
    p.gunW = 1; p.gunPitch = up; p.gunYaw = o.lookYaw;
    if (hasLamp) { p.armLRX = -1.32 - up * 0.85; p.armLRZ = -0.12; p.foreLRX = -0.2; p.lampW = 1; p.lampPitch = up; p.lampYaw = o.lookYaw; }
    else { p.armLRX = -1.28 - up * 0.85; p.armLRZ = -0.62; p.foreLRX = -0.55; p.handLRX = 0.6; } // supporting under the weapon
  }
  // ---- 2026-11-17: weapon holds (DEFAULTS.hold). The FK arms underneath stay as before, so the reach weights blend in.
  function lampHand(u) { return !!u.lamp && u.lampMount === 'hand'; }
  function twoHanded(u) { return DEFAULTS.hold.twoHanded.indexOf(u.weapon) >= 0; }
  function reachR(p, w, pt, pole) { p.ikRW = w; p.ikRX = pt[0]; p.ikRY = pt[1]; p.ikRZ = pt[2]; p.ikRPX = pole[0]; p.ikRPY = pole[1]; p.ikRPZ = pole[2]; }
  function reachL(p, u, w, pt, pole, onFore) {
    p.ikLW = w; p.ikLX = pt[0]; p.ikLY = pt[1]; p.ikLZ = pt[2] + (onFore ? DEFAULTS.hold.fore[u.weapon] || 0.25 : 0);
    p.ikLPX = pole[0]; p.ikLPY = pole[1]; p.ikLPZ = pole[2];
  }
  function holdCarry(p, o, u, lampOn) { // not shooting: one-handed upright by the shoulder, two-handed at low ready
    var H = DEFAULTS.hold, sh = DEFAULTS.aimShare.spine;
    carryGun(p, o); freeLeft(p, o, lampOn);
    if (!twoHanded(u)) {
      reachR(p, 1, H.vertical.hand, H.vertical.pole);
      p.gunPitch = H.vertical.pitch; p.gunYaw = o.lookYaw * sh; p.gunRoll = H.vertical.roll;
    } else {
      var L = H.lowReady;
      reachR(p, 1, L.hand, L.pole); reachL(p, u, 1, L.left, L.leftPole, true);
      p.gunPitch = L.pitch + o.aimPitch * 0.2; p.gunYaw = L.yaw + o.lookYaw * sh; p.gunRoll = L.roll;
      if (!lampOn) { p.supW = 1; p.supRoll = L.sup; }
    }
  }
  function holdAim(p, o, u, lampOn) { // shooting: two-handed from the shoulder; one-handed arms out (flashlight under the gun hand)
    var H = DEFAULTS.hold, up = o.aimPitch, two = twoHanded(u);
    aimArms(p, o, lampOn);
    p.gunPitch = up; p.gunYaw = o.lookYaw; p.gunRoll = 0;
    var K = two ? H.shoulder : lampOn ? H.harries : H.cupped;
    reachR(p, 1, [K.hand[0], K.hand[1] + up * 0.12, K.hand[2]], K.pole);
    reachL(p, u, 1, K.left, K.leftPole, two);
    if (!lampOn) { p.supW = 1; p.supRoll = K.sup; }
    if (K.head) { p.headRX += K.head; p.headRZ -= K.tilt; p.spineRZ -= K.tilt * 0.3; } // cheek down onto the stock
  }
  function crouchLegs(p) {
    var C = DEFAULTS.crouch;
    p.hipsRX = C.hips; p.spineRX += C.spine; p.headRX -= (C.hips + C.spine) * 0.85;
    ['R', 'L'].forEach(function (n) { p['leg' + n + 'RX'] = C.thigh; p['shin' + n + 'RX'] = C.knee; p['foot' + n + 'Flat'] = 1; });
    p.legRRZ = -0.12; p.legLRZ = 0.12;
  }
  // ---- 2026-11-20 cover moves (DEFAULTS.cover) ----
  function aimPose(p, o, u, lampOn) { // the standing aim / fire pose (also where coverRise ends)
    stance(p); p.legRRX = 0.14; p.legLRX = -0.16; p.shinRRX = 0.14; p.shinLRX = 0.18;
    holdAim(p, o, u, lampOn); look(p, o);
    p.spineRX += 0.04;
  }
  function tuckGun(p, o, u) { // one-handed: the gun in at the chest, muzzle down; two-handed stays at low ready (muzzle down already)
    var K = DEFAULTS.cover.tuck;
    if (twoHanded(u)) { p.gunPitch = K.twoPitch; p.ikRZ -= K.twoIn; return; } // the support hand stays on the fore end (grip space)
    reachR(p, 1, K.hand, K.pole); p.gunPitch = K.pitch; p.gunYaw = K.yaw + o.lookYaw * 0.3; p.gunRoll = K.roll;
  }
  function lowPose(p, o, u, lampOn, t, a) { // the deep crouch behind cover, breathing
    var L = DEFAULTS.cover.low, br = Math.sin(2 * Math.PI * (DEFAULTS.breath.rate * 1.4 * t + a.off)) * DEFAULTS.breath.amount;
    stance(p); holdCarry(p, o, u, lampOn); tuckGun(p, o, u);
    p.hipsRX = L.hips; p.spineRX = L.spine + br; p.headRX = -(L.hips + L.spine) + L.head - br * 0.6;
    ['R', 'L'].forEach(function (n) { p['leg' + n + 'RX'] = L.thigh; p['shin' + n + 'RX'] = L.knee; p['foot' + n + 'Flat'] = 1; });
    p.legRRZ = -L.splay; p.legLRZ = L.splay; p.hipsBack = L.back;
    look(p, o, 0.4);
  }
  function standCarry(p, o, u, lampOn) { // upright, gun tucked: the top of a look over low cover
    stance(p); holdCarry(p, o, u, lampOn); tuckGun(p, o, u); look(p, o);
  }
  var ARM_KEY = /^(ik|arm|fore|hand|gun|sup|lamp)/;
  function mixPose(a, b, k, kArms) { // a toward b: body keys by k, arm and gun keys by kArms (default k)
    var out = zero(), ka = kArms == null ? k : kArms;
    KEYS.forEach(function (key) { var w = ARM_KEY.test(key) ? ka : k; out[key] = a[key] + (b[key] - a[key]) * w; });
    return out;
  }
  function peekShare(eye) { // inverse of DEFAULTS.cover.eyeCurve
    var c = DEFAULTS.cover.eyeCurve, n = c.length - 1;
    if (eye <= c[0]) return 0; if (eye >= c[n]) return 1;
    for (var i = 0; i < n; i++) if (eye <= c[i + 1]) return (i + (eye - c[i]) / (c[i + 1] - c[i])) / n;
    return 1;
  }
  function coverTimes() {
    var CM = typeof CONFIG !== 'undefined' && CONFIG.pirates && CONFIG.pirates.tactics && CONFIG.pirates.tactics.coverMoves;
    return { rise: (CM && CM.rise) || DEFAULTS.cover.rise, look: (CM && CM.look && CM.look[1]) || DEFAULTS.cover.look };
  }
  // Leg cycle: phase 0..1; the left leg is forward at 0.25, the right at 0.75
  function gait(p, kind, ph, amp, base) {
    var D = DEFAULTS, s = Math.sin(2 * Math.PI * ph), c = Math.cos(2 * Math.PI * ph);
    var A = D.legSwing[kind] * amp, KL = D.kneeLift[kind] * amp, SK = D.stanceKnee[kind];
    p.legLRX = (base ? base.thigh : 0) - A * s; p.legRRX = (base ? base.thigh : 0) + A * s;
    // knee bends while the leg swings forward (left swings forward while c > 0)
    p.shinLRX = (base ? base.knee : 0) + SK + KL * Math.pow(Math.max(0, c), 1.5);
    p.shinRRX = (base ? base.knee : 0) + SK + KL * Math.pow(Math.max(0, -c), 1.5);
    p.footLFlat = 1 - Math.max(0, c) * 0.6; p.footRFlat = 1 - Math.max(0, -c) * 0.6;
    p.footLRX = Math.max(0, -s) * 0.25 * amp; p.footRRX = Math.max(0, s) * 0.25 * amp; // toe pushes off behind
    if (!base) { p.legRRZ = -0.03; p.legLRZ = 0.03; }
    return s;
  }

  // ---- Target pose for a state ----
  function target(model, state, t, a, o, events) {
    var D = DEFAULTS, u = model.userData, p = zero(), lampOn = !!u.lamp && u.lampMount === 'hand', k; // 2026-11-17: worn lamps leave the hand free
    var st = a.stateT;
    if (state === 'idle' || state === 'crouchIdle') {
      var br = Math.sin(2 * Math.PI * (D.breath.rate * t + a.off)) * D.breath.amount;
      stance(p); p.spineRX = 0.02 + br; p.headRX = -br * 0.6;
      p.headRY = Math.sin(2 * Math.PI * (D.glance.rate * t + a.off * 3)) * D.glance.amount;
      holdCarry(p, o, u, lampOn); p.armLRX += br * 0.5;
      if (state === 'crouchIdle') { crouchLegs(p); p.armRRX -= 0.2; }
      look(p, o);
    } else if (state === 'walk' || state === 'crouchWalk' || state === 'sprint') {
      var spd = o.speed > 0 ? o.speed : D.speed[state], amp = clamp(spd / D.speed[state], 0.4, 1.3);
      var s, crouch = state === 'crouchWalk';
      var base = crouch ? { thigh: D.crouch.thigh, knee: D.crouch.knee } : null;
      s = gait(p, state, a.phase, amp, base);
      if (crouch) { crouchLegs(p); s = gait(p, state, a.phase, amp, base); }
      var tw = (D.twist[state] || 0.05) * amp, ln = D.lean[state] || 0;
      p.hipsRX += ln * 0.5; p.spineRX += ln * 0.5; p.headRX -= ln * 0.8;
      p.hipsRY = tw * s; p.spineRY = -tw * s * 0.9; p.headRY = -tw * s * 0.1;
      // 2026-11-17: the same holds as standing (holdCarry); the hands bob with the stride, a free arm swings
      var two = twoHanded(u), bob = state === 'sprint' ? 0.025 : 0.012;
      holdCarry(p, o, u, lampOn);
      p.ikRY += bob * Math.abs(s) - bob * 0.5; p.ikRX += (state === 'sprint' ? 0.02 : 0.008) * s;
      if (state === 'sprint' && two) { p.ikRY += D.hold.sprintUp; p.gunPitch += 0.25; }
      if (lampOn) { p.armLRX += (state === 'sprint' ? 0.12 : 0.04) * s; }
      else if (!two) { if (state === 'sprint') { p.armLRX = D.armSwing.sprint * s; p.armLRZ = 0.12; p.foreLRX = -1.4; } else p.armLRX += D.armSwing[state] * s * amp; }
      look(p, o, 0.6);
    } else if (state === 'aim' || state === 'fire') {
      aimPose(p, o, u, lampOn);
    } else if (state === 'coverDuck') {
      // 2026-11-20: drops into the low crouch; the chin goes down first (headLead), then it holds still and breathes
      var CV = D.cover;
      lowPose(p, o, u, lampOn, t, a);
      p.headRX += CV.headLead * (1 - smooth(st / CV.headLeadTime));
    } else if (state === 'coverPeek') {
      var CP = D.cover, ln = clamp(o.lean || 0, -1, 1), scan = Math.sin(2 * Math.PI * CP.scan.rate * st) * CP.scan.amount;
      if (Math.abs(ln) < 0.05) { // over the top: up out of the low crouch just far enough, gun kept tucked under the top
        var lo = zero(), hi = zero(), up = clamp(o.peekEye != null ? peekShare(o.peekEye) : o.peekUp == null ? CP.peekUp : o.peekUp, 0, 1);
        lowPose(lo, o, u, lampOn, t, a); standCarry(hi, o, u, lampOn);
        p = mixPose(lo, hi, up);
        p.headRX = mix(lo.headRX, hi.headRX, Math.min(1, up * 2.5)); // eyes level with the top as soon as they clear it
        var ol = clamp(o.overLean || 0, -1, 1) * CP.overLean * Math.min(1, up * 2); // 2026-11-20: leaned to one side over the top
        if (ol) { p.hipsRZ -= ol * CP.lean.hips; p.spineRZ -= ol * CP.lean.spine; p.headRZ += ol * CP.lean.head; p.spineRY += ol * CP.lean.turn; p.headRY -= ol * CP.lean.turn; }
      } else { // round the edge: the plain crouch, hips, spine and head leaning out, the head kept near level
        stance(p); holdCarry(p, o, u, lampOn); tuckGun(p, o, u); crouchLegs(p); look(p, o, 0.5); p.hipsBack = DEFAULTS.cover.low.back;
        p.hipsRZ = -ln * CP.lean.hips; p.spineRZ = -ln * CP.lean.spine; p.headRZ = ln * CP.lean.head;
        p.spineRY += ln * CP.lean.turn; p.headRY -= ln * CP.lean.turn;
        p.legRRZ -= Math.max(0, -ln) * 0.12; p.legLRZ += Math.max(0, ln) * 0.12; // the leg on the lean side steps out a little
      }
      p.headRY += scan;
    } else if (state === 'coverRise') {
      // 2026-11-20: up from the low crouch to the aim pose; the gun comes up ahead of the legs (arms finish at 70% of the rise)
      var CT = coverTimes(), pr2 = o.progress != null ? clamp(o.progress, 0, 1) : clamp(st / CT.rise, 0, 1);
      var lo2 = zero(), ai = zero();
      lowPose(lo2, o, u, lampOn, t, a); aimPose(ai, o, u, lampOn);
      p = mixPose(lo2, ai, smooth(pr2), smooth(pr2 / 0.7));
    } else if (state === 'openDoor') {
      var pr = o.progress != null ? clamp(o.progress, 0, 1) : frac(st / D.door.time);
      var reach = pr < 0.3 ? smooth(pr / 0.3) : pr > 0.7 ? 1 - smooth((pr - 0.7) / 0.3) : 1;
      var press = pr > 0.3 && pr < 0.7 ? Math.sin(Math.PI * (pr - 0.3) / 0.4) : 0;
      stance(p); holdCarry(p, o, u, lampOn); look(p, o);
      var side = lampOn ? 'R' : 'L', inward = side === 'R' ? 1 : -1;
      p['ik' + side + 'W'] *= 1 - reach; if (side === 'L') p.supW *= 1 - reach;
      p['arm' + side + 'RX'] = mix(p['arm' + side + 'RX'], -D.door.reach, reach);
      p['arm' + side + 'RZ'] = mix(p['arm' + side + 'RZ'], inward * 0.15, reach);
      p['fore' + side + 'RX'] = mix(p['fore' + side + 'RX'], -0.45 + press * D.door.press * 2, reach);
      p['hand' + side + 'RX'] = -0.5 * reach;
      if (side === 'R') p.gunW = 1 - reach;
      p.spineRX += 0.06 * reach + 0.04 * press;
    } else if (state === 'cutDoor') {
      var pc = o.progress != null ? clamp(o.progress, 0, 1) : frac(st / D.cut.time);
      stance(p); p.legRRX = 0.12; p.legLRX = -0.14; p.shinRRX = 0.12; p.shinLRX = 0.16;
      var cutPitch = mix(D.cut.from, D.cut.to, pc) + Math.sin(t * 31) * D.cut.jitter;
      var oc = { aimPitch: cutPitch, lookYaw: o.lookYaw + Math.sin(t * 23) * D.cut.jitter };
      aimArms(p, oc, lampOn); look(p, oc); p.spineRX += 0.08;
      if (lampOn) { p.lampPitch = cutPitch; }
      if (pc > 0.03 && pc < 0.97) {
        a.sparkT += o.dt;
        while (a.sparkT >= D.cut.sparkGap) { a.sparkT -= D.cut.sparkGap; events.push({ type: 'cutSpark' }); }
      }
    } else if (state === 'melee') {
      // 2026-11-17 (R560, R558): wind the gun back across the body, then drive the butt forward; the torso twists into it
      var M = D.melee, pm = o.progress != null ? clamp(o.progress, 0, 1) : frac(st / M.time);
      var wind = pm < M.wind ? smooth(pm / M.wind) : 1 - smooth((pm - M.wind) / (1 - M.wind));
      var strike = pm >= M.wind ? Math.sin(Math.PI * Math.min(1, (pm - M.wind) / 0.35)) : 0;
      stance(p); p.legRRX = 0.2; p.legLRX = -0.28; p.shinRRX = 0.16; p.shinLRX = 0.22;
      var om = { aimPitch: 0.3 * wind - 0.15 * strike, lookYaw: o.lookYaw + M.yaw * wind - 0.2 * strike };
      aimArms(p, om, lampOn); look(p, { aimPitch: 0, lookYaw: o.lookYaw });
      p.armRRX -= M.thrust * strike; p.spineRY += M.yaw * wind - 0.3 * strike; p.spineRX += 0.04 + M.lean * strike;
    } else if (state === 'pryDoor') {
      // 2026-11-17: both hands on the Crowbar, claw in the door seam, braced; each heave levers the bar to its right and snaps back
      var PY = (typeof CONFIG !== 'undefined' && CONFIG.doors && CONFIG.doors.pry) || {}, prT = PY.time || D.pry.time, prE = PY.grindEvery || D.pry.every;
      var pp = o.progress != null ? clamp(o.progress, 0, 1) : frac(st / prT), pu = frac(pp * prT / prE);
      var hv = pu < 0.7 ? smooth(pu / 0.7) : 1 - smooth((pu - 0.7) / 0.3);
      stance(p); p.legRRX = 0.22; p.legLRX = -0.3; p.shinRRX = 0.18; p.shinLRX = 0.24;
      var op = { aimPitch: 0.05 - 0.08 * hv, lookYaw: o.lookYaw - D.pry.yaw * hv };
      aimArms(p, op, false); p.lampW = 0; look(p, { aimPitch: 0, lookYaw: o.lookYaw });
      p.spineRY -= D.pry.twist * hv; p.spineRX += 0.1 - D.pry.lean * hv; p.hipsRY += 0.08 * hv;
    } else if (state === 'loot') {
      var r = Math.sin(2 * Math.PI * D.loot.rummage * st), r2 = Math.sin(2 * Math.PI * D.loot.rummage * st * 0.5 + 1.3);
      // kneel on the right knee, left foot planted forward
      p.legRRX = 0.08; p.shinRRX = 1.55; p.footRRX = -0.9; p.footRFlat = 0;
      p.legLRX = -1.62; p.shinLRX = 1.62; p.footLFlat = 1; p.legLRZ = 0.12; p.legRRZ = -0.06;
      p.spineRX = D.loot.lean; p.headRX = -D.loot.lookPitch * 0.5 - D.loot.lean * 0.4;
      p.headRY = o.lookYaw * 0.5; p.spineRY = o.lookYaw * 0.3;
      // gun hand rests, weapon pointing at the floor; the free hand rummages
      p.armRRX = -0.35; p.armRRZ = 0.1; p.foreRRX = -0.9; p.gunW = 1; p.gunPitch = -1.0; p.gunYaw = 0.3;
      if (lampOn) { // the lamp hand lights the container; the gun hand dips in
        p.armLRX = -0.85; p.armLRZ = -0.15; p.foreLRX = -0.5; p.lampW = 1; p.lampPitch = D.loot.lookPitch; p.lampYaw = o.lookYaw * 0.5;
        p.armRRX = -0.7 + 0.18 * r; p.foreRRX = -0.6 + 0.2 * r2; p.gunW = 0.6;
      } else {
        p.armLRX = -0.95 + 0.22 * r; p.armLRZ = -0.2 + 0.08 * r2; p.foreLRX = -0.45 + 0.25 * r2; p.handLRX = 0.3 + 0.2 * r;
      }
    } else if (state === 'hit') {
      k = st / D.hit.time;
      var f = k < 0.15 ? smooth(k / 0.15) : 1 - smooth((k - 0.15) / 0.85);
      var H = D.hit, sd = (a.seed & 1) ? 1 : -1;
      stance(p); holdCarry(p, o, u, lampOn); look(p, o);
      p.ikRY += 0.06 * f; p.ikRZ -= 0.08 * f; p.ikRX -= 0.05 * f;
      p.spineRX += -H.back * f; p.spineRY += H.twist * f * sd; p.headRX += -H.head * f; p.headRZ = 0.2 * f * sd;
      p.hipsRX = -0.08 * f; p.legRRX = 0.25 * f; p.shinRRX += 0.25 * f; p.shinLRX += 0.15 * f;
      p.armRRX += 0.35 * f; p.armLRZ += H.arms * f; p.foreLRX -= 0.4 * f;
      p.gunW = 1 - 0.5 * f; p.lampW = lampOn ? 1 - 0.6 * f : 0;
    } else if (state === 'dead') {
      deadPose(p, a, events);
    }
    return p;
  }

  // Dead (2026-11-17, Laurent): the hit jolts the torso back, the body is thrown onto its back (pivoting on the heels, the
  // feet kept on the floor by groundAll) and lands flat; the arms reach their pose in the floor plane (the reach puts both
  // wrists on points in spine space, elbows in the same plane), the legs lie straight and spread; a small bounce at landing.
  function deadPose(p, a, events) {
    var D = DEFAULTS.dead, k = a.stateT / D.time, S = D.poses[a.seed % D.poses.length];
    var r = a.seed, jit = function (i) { return (((r >>> (i * 3)) % 1000) / 1000 * 2 - 1) * D.jitter; };
    var snap = smooth(k / D.snap) * (1 - smooth((k - D.snap) / (D.impact - D.snap)));        // the jolt, gone by landing
    var g = clamp((k - D.snap * 0.5) / (D.impact - D.snap * 0.5), 0, 1), f = 0.45 * g + 0.55 * g * g; // thrown: fast start, gravity
    var land = clamp((k - D.impact) / (1 - D.impact), 0, 1), bounce = k > D.impact ? Math.sin(Math.PI * land) * (1 - land) : 0;
    if (k >= D.impact && !a.thud) { a.thud = true; events.push({ type: 'deathThud' }); }
    var reach = smooth(clamp(k / D.impact, 0, 1));                                            // limbs on their way to the pose
    // 2026-11-18 (Laurent: it falls away from its last hit): sg -1 mirrors the fall forward, onto its front (pirates.js die picks it)
    var sg = a.front ? -1 : 1;
    p.hipsRX = -sg * Math.PI / 2 * f; p.hipsRZ = (S.yaw + jit(1)) * f;
    p.spineRX = -sg * 0.35 * snap; p.spineRZ = 0.05 * f; p.headRX = sg * (-0.5 * snap + 0.1 * bounce * D.settle * 10);
    p.headRY = (S.head + jit(2)) * reach;
    // legs: kicked up a little in the air, then straight and spread on the floor (spread is in the floor plane once lying)
    var kick = Math.sin(Math.PI * g) * (1 - land);
    p.legRRX = sg * (-0.35 * kick + 0.12 * snap); p.legLRX = sg * (-0.22 * kick + 0.2 * snap); p.shinRRX = 0.3 * snap + 0.25 * kick; p.shinLRX = 0.4 * snap + 0.2 * kick;
    p.legRRZ = -(S.legs[0] + Math.abs(jit(3))) * reach; p.legLRZ = (S.legs[1] + Math.abs(jit(4))) * reach;
    p.footRRX = 0.55 * reach; p.footLRX = 0.5 * reach;
    // arms: thrown forward by the hit, then out to their pose on the floor
    var arm = function (n, x, ang, i) {
      var al = ang[0] + jit(i), be = ang[1] + jit(i + 1); if (Math.abs(be) < 0.12) be = be < 0 ? -0.12 : 0.12;
      var sx = x * 0.2, sy = 0.37, ex = sx + x * Math.sin(al) * 0.29, ey = sy - Math.cos(al) * 0.29;
      var tx = ex + x * Math.sin(al + be) * 0.26, ty = ey - Math.cos(al + be) * 0.26;
      p['ik' + n + 'W'] = reach; p['ik' + n + 'S'] = 1;
      p['ik' + n + 'X'] = tx; p['ik' + n + 'Y'] = ty; p['ik' + n + 'Z'] = 0.18 * snap * (1 - reach);
      p['ik' + n + 'PX'] = ex - (sx + tx) / 2; p['ik' + n + 'PY'] = ey - (sy + ty) / 2; p['ik' + n + 'PZ'] = 0;
      p['arm' + n + 'RX'] = -0.9 * snap; p['arm' + n + 'RZ'] = -x * 0.3 * snap; p['fore' + n + 'RX'] = -0.5 * snap; // under the reach while it blends in
    };
    arm('R', -1, S.armR, 5); arm('L', 1, S.armL, 7);
  }

  // ---- Put the pose on the pivots ----
  function apply(model, a, p, o) {
    var u = model.userData, P = u.parts, X = tmp();
    P.hips.rotation.set(p.hipsRX, p.hipsRY, p.hipsRZ);
    P.spine.rotation.set(p.spineRX, p.spineRY, p.spineRZ);
    P.head.rotation.set(p.headRX, p.headRY, p.headRZ);
    SIDES.forEach(function (n) {
      P['arm' + n].rotation.set(p['arm' + n + 'RX'], p['arm' + n + 'RY'], p['arm' + n + 'RZ']);
      P['fore' + n].rotation.set(p['fore' + n + 'RX'], 0, 0);
      P['hand' + n].rotation.set(p['hand' + n + 'RX'], 0, p['hand' + n + 'RZ']);
      P['leg' + n].rotation.set(p['leg' + n + 'RX'], 0, p['leg' + n + 'RZ']);
      P['shin' + n].rotation.set(p['shin' + n + 'RX'], 0, 0);
      // foot: flat to the floor by the share footFlat, plus its own angle
      var chain = p.hipsRX + p['leg' + n + 'RX'] + p['shin' + n + 'RX'];
      P['foot' + n].rotation.set(-chain * p['foot' + n + 'Flat'] + p['foot' + n + 'RX'], 0, -p['leg' + n + 'RZ'] * 0.8);
    });
    P.hips.position.y = a.hipsY - p.hipsDrop; P.hips.position.z = a.hipsZ - p.hipsBack; // 2026-11-20: hipsBack (cover)
    model.updateMatrixWorld(true);
    // Aim the weapon hand and the lamp hand: target orientation in model space = yaw then pitch
    model.getWorldQuaternion(X.q0).invert();
    function aimHand(hand, w, pitch, yaw, roll) {
      if (w <= 0.001) return;
      X.q2.setFromEuler(X.e.set(-pitch, yaw, roll || 0, 'YXZ'));    // target in model space (roll: about the barrel)
      hand.parent.getWorldQuaternion(X.q1); X.q3.copy(X.q0).multiply(X.q1); // parent in model space
      X.q3.invert().multiply(X.q2);                                  // hand local
      hand.quaternion.slerp(X.q3, clamp(w, 0, 1));
    }
    var rc = a.recoil, R = DEFAULTS.recoil[u.weapon] || DEFAULTS.recoil.muncher;
    // 2026-11-17: the gun hand reaches its wrist point (spine space), then the gun is aimed; the free hand then reaches
    // its point on the gun (grip space) and is turned to hold the flashlight forward or to grip the gun
    if (p.ikRW > 0.001) {
      reach(model, 'R', p.ikRW, P.spine.localToWorld(X.t.set(p.ikRX, p.ikRY, p.ikRZ)), X.pole.set(p.ikRPX, p.ikRPY, p.ikRPZ).applyQuaternion(P.spine.getWorldQuaternion(X.q1)));
    }
    aimHand(P.handR, p.gunW, p.gunPitch + rc * R.kick, p.gunYaw, p.gunRoll);
    model.updateMatrixWorld(true);
    if (p.ikLW > 0.001 && (P.weapon || p.ikLS > 0.5)) { // ikLS: the left point in spine space (dead), else on the gun
      reach(model, 'L', p.ikLW, (p.ikLS > 0.5 ? P.spine : P.weapon).localToWorld(X.t.set(p.ikLX, p.ikLY, p.ikLZ)), X.pole.set(p.ikLPX, p.ikLPY, p.ikLPZ).applyQuaternion(P.spine.getWorldQuaternion(X.q1)));
    }
    if (u.lamp && u.lampMount === 'hand') aimHand(P.handL, p.lampW, p.lampPitch, p.lampYaw);
    else if (p.supW > 0.001) aimHand(P.handL, p.supW, p.gunPitch + rc * R.kick, p.gunYaw, p.supRoll);
    // 2026-11-17: a worn lamp (shoulder or helmet) turns on its clamp toward the aim, up to wornTurn rad off its mount
    if (u.lamp && u.lampMount !== 'hand' && P.lightL && a.state !== 'dead') {
      P.lightL.quaternion.identity(); model.updateMatrixWorld(true);
      aimHand(P.lightL, DEFAULTS.wornTurn, o.aimPitch + DEFAULTS.lampDown, o.lookYaw);
    }
    model.updateMatrixWorld(true);
  }

  // 2026-11-17: two-bone reach. Turns the upper arm and bends the elbow so the wrist (hand pivot) lands on tgt (world),
  // the elbow toward pole (world direction); blended with the FK arm by w.
  function reach(model, n, w, tgt, pole) {
    var P = model.userData.parts, arm = P['arm' + n], fore = P['fore' + n], hand = P['hand' + n], X = tmp();
    var S = arm.getWorldPosition(X.s), E0 = fore.getWorldPosition(X.e0), H0 = hand.getWorldPosition(X.h0);
    var L1 = E0.distanceTo(S), L2 = H0.distanceTo(E0);
    var d = X.d.subVectors(tgt, S), len = d.length();
    if (len < 1e-5) return;
    var dist = clamp(len, Math.abs(L1 - L2) + 0.01, (L1 + L2) * 0.999); d.divideScalar(len);
    var a1 = Math.acos(clamp((L1 * L1 + dist * dist - L2 * L2) / (2 * L1 * dist), -1, 1));
    var nrm = X.n.copy(pole).addScaledVector(d, -d.dot(pole));
    if (nrm.lengthSq() < 1e-8) nrm.set(0, -1, 0).addScaledVector(d, -d.y);
    nrm.normalize();
    var up = X.u.copy(d).multiplyScalar(Math.cos(a1)).addScaledVector(nrm, Math.sin(a1)).normalize(); // upper arm direction
    var f = X.f.copy(d).multiplyScalar(dist).sub(X.u2.copy(up).multiplyScalar(L1)).normalize();        // forearm direction
    var z = X.z.copy(f).addScaledVector(up, -up.dot(f));
    if (z.lengthSq() < 1e-8) z.copy(nrm).negate();
    z.normalize();
    var y = X.y.copy(up).negate(), x = X.x.crossVectors(y, z);
    X.m.makeBasis(x, y, z); X.q2.setFromRotationMatrix(X.m);           // arm, world
    arm.parent.getWorldQuaternion(X.q1).invert(); X.q1.multiply(X.q2); // arm, local
    arm.quaternion.slerp(X.q1, clamp(w, 0, 1));
    var bend = Math.PI - Math.acos(clamp((L1 * L1 + L2 * L2 - dist * dist) / (2 * L1 * L2), -1, 1));
    fore.rotation.x = mix(fore.rotation.x, -bend, clamp(w, 0, 1));
    arm.updateMatrixWorld(true);
  }

  // Lift or lower the hips so the lowest contact marker sits on the floor (living states)
  function ground(model, a) {
    var u = model.userData, X = tmp(), min = Infinity;
    X.m.copy(model.matrixWorld).invert();
    u.soles.forEach(function (o) { if (!o) return; X.v.setFromMatrixPosition(o.matrixWorld).applyMatrix4(X.m); if (X.v.y < min) min = X.v.y; });
    if (isFinite(min)) { u.parts.hips.position.y -= min; model.updateMatrixWorld(true); }
  }
  // Dead: the lowest vertex on the floor (checks every vertex while falling, then keeps the last lift)
  function groundAll(model, a) {
    var u = model.userData, X = tmp(), min = Infinity;
    X.m.copy(model.matrixWorld).invert();
    model.traverse(function (m) {
      if (!m.isMesh || !m.visible) return;
      X.m2.multiplyMatrices(X.m, m.matrixWorld);
      var pos = m.geometry.attributes.position, e = X.m2.elements;
      for (var i = 0; i < pos.count; i++) {
        var x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i);
        var wy = e[1] * x + e[5] * y + e[9] * z + e[13];
        if (wy < min) min = wy;
      }
    });
    if (isFinite(min)) { u.parts.hips.position.y -= min; model.updateMatrixWorld(true); } // 2026-11-17: lowest vertex on the floor (lift or lower)
    return isFinite(min) ? min : 0;
  }

  // 2026-11-20 (A2): the spot reaction on top of the eased pose (so it is not slowed by the easing); returns the pose to show
  function spotLayer(model, a, state, cur, p, o, sp, t) {
    var S = DEFAULTS.spot;
    if (!sp || sp.t == null || sp.t < 0 || sp.t >= S.time || !SPOT_STATES.test(state)) return cur;
    var e = smooth(sp.t / S.in) * (1 - smooth((sp.t - (S.time - S.out)) / S.out));
    if (e <= 0.001) return cur;
    var out = a.show || (a.show = zero()), u = model.userData, lampOn = !!u.lamp && u.lampMount === 'hand';
    KEYS.forEach(function (key) { out[key] = cur[key]; });
    // the head (and part of the torso) straight onto the look
    out.headRY = mix(cur.headRY, p.headRY, e); out.headRX = mix(cur.headRX, p.headRX, e);
    out.spineRY = mix(cur.spineRY, p.spineRY, e * S.torso); out.spineRX = mix(cur.spineRX, p.spineRX, e * S.torso);
    if (sp.kind === 'nod') {
      var nt = clamp(sp.t / S.nod.time, 0, 1); out.headRX += S.nod.amount * Math.sin(Math.PI * nt) * (1 - smooth((sp.t - (S.time - S.out)) / S.out));
      return out;
    }
    if (!/^(aim|fire|cover)/.test(state)) { // the gun comes up to the aim pose (already there when aiming or behind cover)
      var ai = zero(); aimPose(ai, o, u, lampOn);
      KEYS.forEach(function (key) { if (ARM_KEY.test(key)) out[key] = mix(out[key], ai[key], e); });
    }
    if (sp.kind === 'whisper') {
      var K = S.sink, legs = state === 'idle' || state === 'aim' || state === 'fire';
      if (legs) { ['R', 'L'].forEach(function (n) { out['leg' + n + 'RX'] += K.thigh * e; out['shin' + n + 'RX'] += K.knee * e; out['foot' + n + 'Flat'] = 1; }); out.hipsRX += K.hips * e; }
      out.spineRX += K.spine * e; out.headRX -= ((legs ? K.hips : 0) + K.spine) * 0.85 * e;
    } else if (sp.kind === 'point') { // the free (left) arm points where it looks; a two-handed gun is held in the right hand meanwhile
      var PT = S.point;
      out.ikLW *= 1 - e; out.supW *= 1 - e; out.lampW *= 1 - e;
      out.armLRX = mix(out.armLRX, PT.arm - o.aimPitch, e); out.armLRZ = mix(out.armLRZ, PT.side, e);
      out.armLRY = mix(out.armLRY, o.lookYaw * PT.turn, e); out.foreLRX = mix(out.foreLRX, PT.fore, e); out.handLRX = mix(out.handLRX, 0, e);
    }
    return out;
  }

  // 2026-11-28 (Laurent): the low-ready acknowledgement on top of the shown pose (arms and gun only), k 0..1
  var ACK_STATES = /^(idle|walk|crouchWalk|crouchIdle)$/;
  function ackLayer(model, a, state, shown, o, k) {
    if (!(k > 0.001) || !ACK_STATES.test(state)) return shown;
    var u = model.userData, lampOn = !!u.lamp && u.lampMount === 'hand', K = DEFAULTS.ackLow, q = a.ackQ || (a.ackQ = zero());
    KEYS.forEach(function (key) { q[key] = 0; });
    stance(q); holdCarry(q, o, u, lampOn);
    if (twoHanded(u)) { var T2 = K.two; reachR(q, 1, T2.hand, DEFAULTS.hold.lowReady.pole); q.gunPitch = T2.pitch; q.gunYaw = T2.yaw; q.gunRoll = T2.roll; }
    else { var T1 = K.one; reachR(q, 1, T1.hand, T1.pole); q.gunPitch = T1.pitch; q.gunYaw = T1.yaw; q.gunRoll = T1.roll; }
    var out = a.ackShow || (a.ackShow = zero());
    KEYS.forEach(function (key) { out[key] = ARM_KEY.test(key) && !/^lamp/.test(key) ? shown[key] + (q[key] - shown[key]) * k : shown[key]; });
    return out;
  }

  function animate(model, state, t, dt, opts) {
    var D = DEFAULTS, u = model.userData;
    if (!u || !u.parts) return [];
    opts = opts || {}; dt = dt == null ? 0.016 : Math.min(dt, 0.1);
    var a = mem(model), events = [];
    if (STATES.indexOf(state) < 0) state = 'idle';
    if (state === 'dead') a.front = !!opts.front; // 2026-11-18: falls forward, onto its front (hit from behind)
    if (state !== a.state) {
      a.prev = a.state; a.state = state; a.stateT = 0; a.sparkT = 0;
      if (state === 'fire') a.shotT = 0;
      if (state === 'dead') { a.thud = false; a.deadLift = null; }
    } else a.stateT += dt;
    var o = { speed: opts.speed || 0, aimPitch: opts.aimPitch || 0, lookYaw: opts.lookYaw || 0, progress: opts.progress, dt: dt, peekUp: opts.peekUp, peekEye: opts.peekEye, lean: opts.lean || 0, overLean: opts.overLean || 0 };

    // Walk phase from the real speed (feet don't slide), footstep events at the plants
    if (state === 'walk' || state === 'crouchWalk' || state === 'sprint') {
      var spd = o.speed > 0 ? o.speed : D.speed[state], ph0 = a.phase;
      a.phase = frac(a.phase + dt * spd / D.stride[state]);
      D.footstepShares.forEach(function (s, i) {
        var crossed = a.phase >= ph0 ? (ph0 < s && a.phase >= s) : (ph0 < s || a.phase >= s);
        if (crossed) events.push({ type: 'footstep', foot: i ? 'R' : 'L' });
      });
    }
    // Fire: a shot at once, then every fireRate s; each kicks the recoil
    if (state === 'fire') {
      var fr = opts.fireRate > 0 ? opts.fireRate : D.fireRate, prevT = a.stateT - dt;
      if (a.stateT === 0 || Math.floor(a.stateT / fr) > Math.floor(Math.max(0, prevT) / fr)) { events.push({ type: 'shot' }); a.recoil = 1; }
    }
    var R = D.recoil[u.weapon] || D.recoil.muncher;
    a.recoil *= Math.exp(-R.decay * dt);

    var p = target(model, state, t, a, o, events);
    // 2026-11-16 (R430): the free (left) hand brings a cigarette to the lips; opts.cigLift 0..1 (rules/smoke.js pirateHand)
    var lift = state === 'dead' ? 0 : Math.max(0, Math.min(1, opts.cigLift || 0));
    if (lift > 0) {
      var CL = D.cigLift;
      p.armLRX += (CL.arm[0] - p.armLRX) * lift; p.armLRY += (CL.arm[1] - p.armLRY) * lift; p.armLRZ += (CL.arm[2] - p.armLRZ) * lift;
      p.foreLRX += (CL.fore - p.foreLRX) * lift; p.handLRX += (CL.hand - p.handLRX) * lift; p.lampW *= 1 - lift;
      p.ikLW *= 1 - lift; p.supW *= 1 - lift;
      p.headRX += CL.head * lift;
    }
    if (u.parts.cutter) { // R351: a Mulcher Pirate cuts with its small cutter (from the right hip), the Mulcher hidden meanwhile
      var cutting = state === 'cutDoor';
      u.parts.cutter.visible = cutting; if (u.parts.cutterHip) u.parts.cutterHip.visible = !cutting; if (u.gun) u.gun.visible = !cutting;
    }
    if (u.parts.crowbar) { // 2026-11-17: the Crowbar comes out of the inventory into the right hand while prying, the gun hidden
      var prying = state === 'pryDoor';
      u.parts.crowbar.visible = prying;
      if (u.gun && (prying || !u.parts.cutter || state !== 'cutDoor')) u.gun.visible = !prying;
    }
    if (a.recoil > 0.001) { p.ikRZ -= R.elbow * 0.12 * a.recoil; p.ikRY += R.kick * 0.05 * a.recoil; p.foreRRX -= R.elbow * a.recoil; p.spineRX -= R.spine * a.recoil; p.headRX -= R.spine * a.recoil * 0.5; if (!lampHand(u)) p.foreLRX -= R.elbow * a.recoil * 0.5; }
    // Ease the shown pose toward the target
    var rate = state === 'hit' ? D.hitBlendRate : state === 'dead' ? D.deadBlendRate : /^cover/.test(state) || (a.prev && /^cover/.test(a.prev) && a.stateT < 0.4) ? D.cover.blend : D.blendRate; // 2026-11-20: snappy in and out of cover
    var k = 1 - Math.exp(-rate * dt), cur = a.pose;
    if (a.fresh !== false) { a.fresh = false; KEYS.forEach(function (key) { cur[key] = p[key]; }); }
    else KEYS.forEach(function (key) { cur[key] += (p[key] - cur[key]) * k; });
    var shown = ackLayer(model, a, state, spotLayer(model, a, state, cur, p, o, opts.spot, t), o, opts.lowAck); // 2026-11-28: the low-ready acknowledgement
    apply(model, a, shown, o);
    if (state === 'dead') {
      if (a.deadLift !== null) { u.parts.hips.position.y += a.deadLift; model.updateMatrixWorld(true); }
      else { var y0 = u.parts.hips.position.y; groundAll(model, a); if (a.stateT > D.dead.time + 0.4) a.deadLift = u.parts.hips.position.y - y0; }
    } else ground(model, a);
    return events;
  }

  return { animate: animate, reset: reset, peekShare: peekShare, states: function () { return STATES.slice(); }, DEFAULTS: DEFAULTS };
})();
