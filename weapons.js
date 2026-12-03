// The player's weapons, melee, and ammo pickups.
// M2 built the P-9; Laurent's picks from agents/A3-weapons-r2 are in CONFIG.weapons. You hold 2 at most (CONFIG.player.weaponSlots).
// Rules (magazine, reload, damage, rays, cones, chains) are in rules/combat.js. This file is the 3D glue:
// viewmodels on the camera (code models with hands for CONFIG.weaponModels.views, boxes for the rest), muzzle flash, tracers, flames, stuck flares, impact marks.
var Weapons = (function () {
  var camera, scene, impacts = [], impactI = 0, tracers = [], tracerI = 0, flashLight;
  var fireBlocker = null, slots = [], cur = 0, prev = 0, pools = {}, cells = {}, flares = [], fires = [], firePool = { floor: [], wall: [] }, fireClock = 0, fireSeq = 0;
  var pryT = 0, pryW = 0, pryHeave = 0; // 2026-11-17: the Crowbar prying a door (Weapons.prying(heave), every frame): pose blend and heave 0..1
  var pryProg = 0, pryAge = 0, pryPopT = 0, idleK = 0; // 2026-11-17 Crowbar animation pass: pry progress 0..1, s since the pry began, the pop when the door gives, idle blend (fidget)
  var cutT = 0; // 2026-11-16: > 0 while the Torch cuts a lock (Weapons.cutting(), every frame): its nozzle jet shows
  var swing = 0, meleeCd = 0, kick = 0, kickNow = 0, yawNow = 0, flashT = 0, switchT = 0;
  var burstLeft = 0, burstT = 0, charge = -1, streamNoiseT = 0, flameT = 0, flame = null, flameLen = 0; // flameLen: the last flame's length when cut short (under the water), 0 = its range
  var swingTime = 0; // s the current bare-melee swing animation lasts (cooldown, x stamina penalty)
  // R371 Weapon Overhaul: screen kicks running, a clock, the full-auto string (rounds in a row), its side lean, the
  // Fuel ignition light pop, whether the player aims (the shake is smaller then)
  var shakes = [], feelT = 0, lastShotT = -9, streak = 0, wanderSign = 1, ignitePop = 0, aimingNow = false, tmpV = new THREE.Vector3();
  // 2026-11-28 (recoil review): bloomAdd deg the cone has widened from firing (hip units); expectPitch the view pitch left at the end of
  // the last frame (so a pull-down since then is the player's own; null = unknown)
  var bloomAdd = 0, expectPitch = null;
  // Melee weapons (Chivalry-style rework): the attack in progress, the pose shown, effects
  var atk = null, prevAim = false, lastImpact = null, curPose = null, swayX = 0, swayY = 0, clock = 0, dip = 0;
  var trails = [], ring = null, preview = null;
  // R80 input buffer: buffered = { slot } kept for a melee weapon; bareBuffered: an F press kept for bare melee.
  // R76: lastSweep = { dir, end } of the last cleave (end = clock when its recovery ended), for the Axe's alternation.
  var buffered = null, bareBuffered = false, lastSweep = null, lastWhoosh = null;
  // 2026-11-12: sprint blend (0 = up, 1 = full sprint pose), a press kept while the gun comes up, the melee impact spring
  var walkK = 0, walkPh = null; // 2026-11-28: walking bob share (CONFIG.anim.viewmodel.walkBob) and the last bob phase, set in sprintGate
  var sprintK = 0, raiseBuf = null, lowered = false, bareHit = null, bareWhoosh = 0;
  var cantOn = false, cantK = 0, cantQ = new THREE.Quaternion(), CANT_AXIS = new THREE.Vector3(0, 0, 1); // 2026-11-28: the canted hold (CONFIG.aim.cant)
  // 2026-11-12: the off-hand Shiv strike (F with a gun and a Shiv in the other slot): its rig, elapsed s (-1 = none), length
  var offRig = null, offT = -1, offTime = 0;
  // 2026-11-27 (Laurent): fists, empty hands' melee (src/anim/fists.js): the two rigs, elapsed s (-1 = none), length, which fist (0 right, 1 left)
  var fistRigs = null, fistT = -1, fistTime = 0, fistSide = 1, fistWant = -1; // fistWant: the fist a click asked for (0 right click, 1 left click, -1 X: alternate)
  // 2026-11-18 (R747, R748): the ammo check in progress (t < 0: none); label = the word on the weapon (Plasma and Fuel guns)
  var chk = { t: -1, id: '', told: false, word: '', onGun: false }, chkLabel = null;
  var mb = { y: 0, vy: 0, z: 0, vz: 0, p: 0, vp: 0, w: 0, vw: 0, amp: 0, t: 0, dur: 0 };
  var vmBase = new THREE.Vector3(0.16, -0.15, -0.46), vmAim = new THREE.Vector3(0, -0.085, -0.4);
  var FAMILY_LABEL = { light: 'LIGHT', heavy: 'HEAVY', shells: 'SHELLS', fuel: 'FUEL', plasma: 'CHARGES', flare: 'FLARES' }; // by ammo type (cfg.ammo)

  // ---- Viewmodels: placeholder boxes, one per weapon (no hands; plan: "weapons as simple boxes") ----
  // Each part: [w, h, d, x, y, z, colour]. z is forward (negative = away from you). Colours below.
  var C = { grey: 0x5b6266, dark: 0x2e3234, stripe: 0xc87a2a, olive: 0x4f5a3a, red: 0x8a3a22, tank: 0xc0602a,
    yellow: 0xd0a030, orange: 0xd86a2a, steel: 0x3b4d58, copper: 0xb0703a, glow: 0x4fb8e2 };
  var VIEW = {
    p9: [[0.05, 0.045, 0.22, 0, 0.02, -0.05, 'grey'], [0.052, 0.012, 0.18, 0, 0.0, -0.04, 'stripe'], [0.045, 0.11, 0.06, 0, -0.05, 0.03, 'dark'], [0.012, 0.015, 0.012, 0, 0.05, -0.15, 'dark']],
    whisper: [[0.045, 0.04, 0.18, 0, 0.02, -0.03, 'grey'], [0.04, 0.1, 0.055, 0, -0.045, 0.03, 'dark'], [0.034, 0.034, 0.17, 0, 0.022, -0.2, 'dark']],
    bulkhead: [[0.07, 0.08, 0.26, 0, 0.0, 0.0, 'dark'], [0.04, 0.04, 0.42, 0, 0.025, -0.33, 'grey'], [0.05, 0.035, 0.36, 0, -0.018, -0.3, 'dark'],
      [0.062, 0.05, 0.16, 0, -0.02, -0.25, 'olive'], [0.05, 0.11, 0.06, 0, -0.08, 0.06, 'dark'], [0.072, 0.03, 0.08, 0, 0.0, 0.0, 'stripe']],
    carbine: [[0.06, 0.08, 0.32, 0, 0.0, -0.02, 'olive'], [0.055, 0.06, 0.2, 0, 0.0, -0.27, 'olive'], [0.024, 0.024, 0.2, 0, 0.01, -0.45, 'dark'],
      [0.02, 0.035, 0.2, 0, 0.065, -0.05, 'dark'], [0.04, 0.13, 0.06, 0, -0.09, -0.07, 'dark'], [0.045, 0.1, 0.05, 0, -0.07, 0.08, 'dark']],
    torch: [[0.05, 0.05, 0.18, 0, 0.02, -0.04, 'red'], [0.07, 0.07, 0.16, 0, -0.045, -0.06, 'tank'], [0.02, 0.02, 0.16, 0, 0.03, -0.2, 'grey'],
      [0.045, 0.1, 0.05, 0, -0.06, 0.06, 'dark']],
    furnace: [[0.1, 0.1, 0.36, 0, 0.0, -0.02, 'red'], [0.08, 0.08, 0.3, -0.045, -0.09, 0.0, 'tank'], [0.08, 0.08, 0.3, 0.045, -0.09, 0.0, 'tank'],
      [0.05, 0.05, 0.22, 0, 0.01, -0.3, 'grey'], [0.09, 0.09, 0.06, 0, 0.01, -0.43, 'dark'], [0.05, 0.11, 0.06, 0, -0.08, 0.1, 'dark']],
    flare: [[0.065, 0.065, 0.2, 0, 0.02, -0.06, 'orange'], [0.045, 0.11, 0.06, 0, -0.05, 0.05, 'yellow'], [0.02, 0.03, 0.03, 0, 0.06, 0.03, 'dark']],
    arc: [[0.05, 0.05, 0.16, 0, 0.02, -0.03, 'steel'], [0.07, 0.07, 0.012, 0, 0.02, -0.09, 'copper'], [0.07, 0.07, 0.012, 0, 0.02, -0.12, 'copper'],
      [0.07, 0.07, 0.012, 0, 0.02, -0.15, 'copper'], [0.03, 0.03, 0.05, 0, 0.02, -0.19, 'glow'], [0.045, 0.1, 0.055, 0, -0.05, 0.03, 'steel'], [0.02, 0.05, 0.03, 0.024, -0.05, 0.03, 'glow']],
    pulse: [[0.06, 0.07, 0.3, 0, 0.0, -0.04, 'steel'], [0.08, 0.08, 0.014, 0, 0.0, -0.21, 'copper'], [0.08, 0.08, 0.014, 0, 0.0, -0.25, 'copper'],
      [0.08, 0.08, 0.014, 0, 0.0, -0.29, 'copper'], [0.03, 0.03, 0.06, 0, 0.0, -0.33, 'glow'], [0.045, 0.1, 0.06, 0, -0.08, 0.06, 'dark'], [0.05, 0.06, 0.08, 0, -0.06, -0.12, 'glow']],
    // Melee weapons are built upright: the grip is at the origin and the blade or head points up (+y); the edge faces -z
    shiv: [[0.032, 0.11, 0.036, 0, -0.035, 0, 'dark'], [0.07, 0.014, 0.045, 0, 0.026, 0, 'grey'], [0.034, 0.17, 0.008, 0, 0.12, 0, 'grey'],
      [0.018, 0.035, 0.008, 0.004, 0.22, 0, 'grey'], [0.004, 0.17, 0.009, 0, 0.12, -0.003, 'stripe']],
    axe: [[0.032, 0.6, 0.032, 0, 0.16, 0, 'olive'], [0.016, 0.14, 0.13, 0, 0.38, -0.07, 'grey'], [0.018, 0.16, 0.025, 0, 0.38, -0.14, 'stripe'],
      [0.03, 0.06, 0.05, 0, 0.38, 0.035, 'dark']],
    hammer: [[0.038, 0.62, 0.038, 0, 0.17, 0, 'dark'], [0.11, 0.11, 0.22, 0, 0.46, 0, 'steel'], [0.114, 0.03, 0.224, 0, 0.46, 0, 'stripe'],
      [0.05, 0.12, 0.05, 0, -0.08, 0, 'olive']],
    coil: [[0.06, 0.07, 0.32, 0, 0.0, 0.0, 'steel'], [0.03, 0.02, 0.42, 0, 0.012, -0.36, 'dark'], [0.03, 0.02, 0.42, 0, -0.016, -0.36, 'dark'],
      [0.035, 0.03, 0.14, 0, 0.065, -0.05, 'dark'], [0.045, 0.1, 0.06, 0, -0.08, 0.08, 'dark']]
  };
  // Bigger weapons are drawn smaller so they don't fill the screen
  var VIEW_SCALE = { bulkhead: 0.6, carbine: 0.6, furnace: 0.45, pulse: 0.65, coil: 0.55 };
  var MUZZLE = { p9: -0.19, whisper: -0.3, bulkhead: -0.55, carbine: -0.56, torch: -0.29, furnace: -0.47, flare: -0.17, arc: -0.22, pulse: -0.37, coil: -0.58 };

  // A weapon with a code model (CONFIG.weaponModels.views): the model and both gloved hands in their own layer
  function buildModelView(id, V) {
    var WM = CONFIG.weaponModels, g = new THREE.Group(), rig = new THREE.Group();
    var gun = window[V.model].make(V.option), hr = Hands.make('right'), hl = Hands.make('left'), gs = window[V.model].grip(V.option);
    rig.add(gun); rig.add(hr); rig.add(hl);
    if (window.AttachModels) AttachModels.mountOn(gun, id, null); // 2026-11-17: keeps the pivots' rest places for attachments
    Hands.grip(hr, gs.right); Hands.grip(hl, gs.left); // the rig is at the origin, not yet on the camera
    ViewAnim.setup(g, id, gun, hl, gs, hr); // sway, recoil and left-hand reloads (src/anim/viewmodel-anim.js); measures in gun space, so before the scale
    // 2026-11-21: the left hand's own grip and, on guns that take a Foregrip, its grip on that (both measured now, while the rig is at the origin)
    var gripSets = { own: ViewAnim.snapGrip(g, gs.left.elbow) }, fgSpec = window.AttachModels ? AttachModels.leftGrip(id, { grip: 'foregrip' }) : null;
    if (fgSpec) { Hands.grip(hl, fgSpec); gripSets.foregrip = ViewAnim.snapGrip(g, fgSpec.elbow); }
    if (fgSpec) Object.keys(CONFIG.attachments.items).forEach(function (k) { // 2026-11-29: a canted Grip item (the Side Grip) has its own hold
      var d = CONFIG.attachments.items[k], sp = d.slot === 'grip' && d.cant ? AttachModels.leftGrip(id, { grip: k }) : null;
      if (sp) { Hands.grip(hl, sp); gripSets[k] = ViewAnim.snapGrip(g, sp.elbow); }
    });
    if (fgSpec) ViewAnim.useGrip(g, gripSets.own);
    var flash = new THREE.Mesh(new THREE.OctahedronGeometry(0.035, 0), new THREE.MeshBasicMaterial({ color: 0xffd27a }));
    flash.visible = false; gun.userData.parts.muzzle.add(flash); flash.position.z = -0.02;
    if (MuzzleFX.build(g, id, gun.userData.parts.muzzle)) { flash.parent.remove(flash); flash = new THREE.Object3D(); } // Round 48: the weapon's own flash replaces the yellow block
    var fxBy = null; // 2026-11-21 the Hydra: one flash per ammo type (CONFIG.weaponModels.muzzle.guns['hydra:<type>']), swapped in by hydraView
    if (CONFIG.weapons[id] && CONFIG.weapons[id].multiAmmo) { fxBy = {}; HydraRules.TYPES.forEach(function (t) { var tmp = { userData: {} }; if (MuzzleFX.build(tmp, id + ':' + t, gun.userData.parts.muzzle)) fxBy[t] = tmp.userData.fx; }); }
    rig.scale.setScalar(V.scale);
    g.add(rig);
    var upper = WM.arms ? [Hands.upperArm(hr, g), Hands.upperArm(hl, g, true)] : []; // upper arms to the shoulders (ViewAnim poses the left arm)
    g.traverse(function (o) { o.layers.set(WM.layer); });
    g.position.fromArray(V.hip);
    g.visible = false;
    g.userData = { flash: flash, rings: [], model: true, rig: rig, parts: gun.userData.parts, def: V, handL: hl, handLZ: hl.position.z,
      hip: new THREE.Vector3().fromArray(V.hip), aim: new THREE.Vector3().fromArray(V.aim), slideT: 0, lastFlash: 0, pumpT: -1, charmV: 0, charmA: 0,
      va: g.userData.va, fx: g.userData.fx, pumpOff: 0, aimFrac: 0, basePos: null, upper: upper, gun: gun, gripSets: gripSets, gripKey: 'own', fxBy: fxBy, fxType: null };
    // Round 41 (Plasma Charge models): plasma parts get their own material so a shot can flare them; the Coil Rifle's
    // ring0..ring4 pivots become the charge rings (lit one by one while charging)
    var glows = [], rings = [];
    gun.traverse(function (o) {
      if (!o.isMesh || o.material.userData.kind !== 'plasma') return;
      o.material = o.material.clone(); o.material.userData.base = o.material.emissiveIntensity;
      o.userData.mats = { '': o.material }; // 2026-11-21: one material per Plasma Charge colour (glowTint)
      if (/^ring\d$/.test(o.parent.name)) { o.userData.model = true; rings.push(o); } else glows.push(o);
    });
    rings.sort(function (a, b) { return a.parent.name < b.parent.name ? -1 : 1; });
    g.userData.rings = rings; g.userData.glows = glows;
    var P0 = gun.userData.parts; g.userData.base = {};
    ['pump', 'tank', 'shell', 'mag', 'slide'].forEach(function (n) { if (P0[n]) g.userData.base[n] = P0[n].position.clone(); });
    camera.add(g);
    return g;
  }
  // 2026-11-21 (Plasma Charge kinds): the glow colour of the kind loaded (the next round; an empty gun keeps the last one fired), 0 = the gun's own
  function glowTint(w, cfg) {
    if (cfg.multiAmmo && cfg.family !== 'plasma') { // 2026-11-21 the Hydra: the loaded type's glow (a Flare: its colour)
      var hk = CombatRules.kindsOf(cfg), hn = hk ? (w.mag > 0 ? CombatRules.nextKind(w, cfg) : (w.shotKind || '')) : '', hd = hk && hk[hn || ''];
      return cfg.ammo === 'flare' && hd && hd.light ? hd.light : (cfg.hydraGlow || 0);
    }
    if (cfg.family !== 'plasma') return 0;
    var ks = CombatRules.kindsOf(cfg); if (!ks) return 0;
    var k = w.mag > 0 ? CombatRules.nextKind(w, cfg) : (w.shotKind || ''), d = ks[k || ''];
    return d && d.fx && d.fx.glow ? d.fx.glow : 0;
  }
  function tintMat(o, hex) {
    var mats = o.userData.mats; if (!hex) return mats[''];
    if (!mats[hex]) { var m = WeaponKit.material('plasma', hex).clone(); m.userData.base = mats[''].userData.base; mats[hex] = m; }
    return mats[hex];
  }
  function modelDef(id) { var WM = CONFIG.weaponModels; return WM && WM.inGame && WM.views[id] && window[WM.views[id].model] ? WM.views[id] : null; }
  function hipOf(v) { return v.userData.model ? v.userData.hip : vmBase; }
  function aimOf(v) { return v.userData.model ? v.userData.aim : vmAim; }

  // Slide, hammer, trigger and magazine of a model view; turns the gun toward the centre at the hip
  function animateModel(view, w, cfg, dt, gunId) {
    var ud = view.userData, P = ud.parts, M = CONFIG.weaponModels.motion, handsAnim = ud.va && ud.va.R; // handsAnim: ViewAnim owns the mag, shell and left hand
    ud.shot = flashT > 0 && ud.lastFlash <= 0; // a new shot
    if (ud.shot) ud.slideT = 1;
    ud.lastFlash = flashT;
    ud.slideT = Math.max(0, ud.slideT - dt / M.slideTime);
    var k = ud.slideT > 0.5 ? (1 - ud.slideT) * 2 : ud.slideT * 2; // back fast, forward again
    if (P.slide && cfg.bolt) { // 2026-11-21 (R1117): a bolt action: the bolt is worked after each shot, and stays open while loading
      var Bo = cfg.bolt;
      if (ud.shot) { ud.boltT = -Bo.delay; ud.boltSnd = false; ud.boltSnd2 = false; }
      var cu = -1, Hd = Bo.hand || { reach: 0, leave: 1 }, bu = -1;
      if (ud.boltT !== undefined && ud.boltT > -1) { ud.boltT += dt; if (ud.boltT >= Bo.time) ud.boltT = -1; else if (ud.boltT >= 0) cu = ud.boltT / Bo.time; }
      ud.boltU = w.reloading > 0 ? -1 : cu; // the whole cycle, with the right hand's reach and return (ViewAnim boltHand)
      if (cu >= Hd.reach && cu <= Hd.leave) bu = (cu - Hd.reach) / (Hd.leave - Hd.reach); // the bolt moves while the hand holds it
      if (bu >= 0 && !ud.boltSnd) { ud.boltSnd = true; if (window.Sfx && Sfx.bolt) Sfx.bolt('open'); }
      var BS = CONFIG.audio.sampleBolt; // 2026-11-21: the recorded bolt's second half when the bolt starts forward
      if (BS && bu >= BS.closeAt && !ud.boltSnd2) { ud.boltSnd2 = true; if (window.Sfx && Sfx.bolt) Sfx.bolt('close'); }
      if (w.reloading > 0) bu = 0.5; // open: back, handle up
      var lift = bu < 0 ? 0 : bu < 0.2 ? bu / 0.2 : bu < 0.8 ? 1 : (1 - bu) / 0.2, back = bu < 0.2 ? 0 : bu < 0.45 ? (bu - 0.2) / 0.25 : bu < 0.55 ? 1 : bu < 0.8 ? (0.8 - bu) / 0.25 : 0;
      P.slide.rotation.z = lift * Bo.lift; P.slide.position.z = (ud.base.slide ? ud.base.slide.z : 0) + back * Bo.back;
    } else if (P.slide) P.slide.position.z = k * M.slideBack;
    if (P.hammer) P.hammer.rotation.x = -k * M.hammerTurn;
    if (P.cylinder) { // R372: the magnum's cylinder turns a sixth on each shot (snaps round while the hammer falls)
      if (ud.shot) ud.cylA = (ud.cylA || 0) + Math.PI / 3;
      P.cylinder.rotation.z += ((ud.cylA || 0) - P.cylinder.rotation.z) * Math.min(1, dt * 40);
    }
    P.trigger.rotation.x = ud.slideT > 0 ? M.triggerTurn : 0;
    var r = w.reloading > 0 ? 1 - w.reloading / CombatRules.reloadDuration(cfg) : 0, drop = 0; // mag out, then a new one in
    if (r > 0) drop = r < 0.3 ? r / 0.3 : r < 0.55 ? 1 : r < 0.8 ? 1 - (r - 0.55) / 0.25 : 0;
    if (P.mag && !handsAnim) { P.mag.position.y = ud.base.mag.y - drop * M.magDrop; // from the model's own mag height (Coil D's cell sits behind the grip)
      P.mag.visible = drop < 0.95; }
    var B = ud.base;
    if (P.pump) { // Bulkhead: rack the pump after each shot; the left hand rides on it
      if (ud.shot) { ud.pumpT = -M.pumpDelay; ud.pumpKind = 'shot'; ud.pumpCued = false; }
      var pk = 0;
      // 2026-11-29 (Laurent): a gun with recorded pump cues (CONFIG.audio.samplePump) plays one as the pump starts back: 'shot' between
      // shots, 'rack' for the rack after a reload from empty (viewmodel-anim.js sets pumpT 0 with no kind)
      if (ud.pumpT >= 0 && !ud.pumpCued) { ud.pumpCued = true; var PC = CONFIG.audio.samplePump, pc = PC && PC.on && PC.guns[gunId]; if (pc && pc[ud.pumpKind || 'rack']) Sfx.reloadCue(pc[ud.pumpKind || 'rack']); }
      if (ud.pumpT > -1) { ud.pumpT += dt; if (ud.pumpT >= M.pumpTime) { ud.pumpT = -1; ud.pumpKind = null; ud.pumpCued = false; } else if (ud.pumpT > 0) pk = Math.sin(Math.PI * ud.pumpT / M.pumpTime); }
      P.pump.position.z = B.pump.z + pk * M.pumpBack;
      ud.pumpOff = pk * M.pumpBack;
      if (!handsAnim) ud.handL.position.z = ud.handLZ + ud.pumpOff;
    }
    if (P.shell && !handsAnim) { // one shell pushed up into the loading port per shell of the reload
      P.shell.visible = r > 0 && r < 0.85;
      P.shell.position.y = B.shell.y - 0.06 * Math.max(0, 1 - r / 0.7) + 0.02 * Math.min(1, r / 0.7);
    }
    if (P.barrel && !handsAnim) P.barrel.rotation.x = -drop * M.breakTurn; // muzzle down (Round 47)  // Flare Gun: breaks open, a new flare goes in, snaps shut
    if (P.tank && !handsAnim) { P.tank.position.y = B.tank.y - drop * M.tankDrop; P.tank.visible = drop < 0.95; } // Furnace: the whole tank comes off
    if (P.charm) { // a loose charm: a spring kicked by shots and by the view moving
      if (ud.shot || (cfg.fireMode === 'cone' && flameT > 0.1)) ud.charmV += M.charmSwing * (cfg.fireMode === 'cone' ? 0.1 : 1);
      ud.charmV += (-ud.charmA * 60 - ud.charmV * 4) * dt; ud.charmA += ud.charmV * dt;
      P.charm.rotation.x = ud.charmA;
    }
    if (P.round && cfg.ammo === 'flare') { // 2026-11-21: the cartridge in the breech shows the colour of the Flare loaded (or last fired)
      var fks = CombatRules.kindsOf(cfg), fk0 = w.mag > 0 ? CombatRules.nextKind(w, cfg) : (w.shotKind || ''), fc = fks && fks[fk0 || ''] && fks[fk0 || ''].colour;
      if (fc !== undefined && ud.roundCol !== fc) {
        ud.roundCol = fc;
        P.round.traverse(function (o) { if (o.isMesh && /plastic/.test(o.name)) o.material = WeaponKit.material('plastic', fc); }); // the colour is in the texture
      }
    }
    // 2026-11-29 (Laurent, the Vulcan-4: "make the gauge show the ammo left"): a model with a 'gauge' pivot and userData.gaugeSweep turns its
    // needle by the rounds left (empty -sweep, full +sweep, rotation.y = -angle), easing at CONFIG.weaponModels.motion.gaugeRate a second
    var gsw = P.gauge && ud.gun && ud.gun.userData.gaugeSweep;
    if (gsw && cfg.magSize) {
      var gTo = -gsw + 2 * gsw * Math.max(0, Math.min(1, w.mag / cfg.magSize)), gNow = -P.gauge.rotation.y;
      P.gauge.rotation.y = -(gNow + (gTo - gNow) * Math.min(1, dt * (M.gaugeRate || 10)));
    }
    var gt = glowTint(w, cfg); // 2026-11-21: the glowing parts take the colour of the Plasma Charge loaded (blue regular)
    if ((ud.tint || 0) !== gt) { ud.tint = gt; ud.glows.concat(ud.rings).forEach(function (o) { if (o.userData.mats) o.material = tintMat(o, gt); }); }
    if (ud.glows.length) { // Round 41: plasma parts flare on a shot, then settle
      var gk = 1 + CONFIG.weaponModels.motion.plasmaFlash * ud.slideT;
      ud.glows.forEach(function (o) { o.material.emissiveIntensity = o.material.userData.base * gk; });
    }
    if (P.pilot) { // the pilot light's flicker; the Furnace (2026-11-28, CONFIG.anim.furnace) also: heat, sputters, lights up on the draw, goes out for a reload
      var FA = cfg.napalm && CONFIG.anim.furnace, pf = 1 + (Math.random() - 0.5) * 2 * M.pilotFlicker + (flameT > 0 ? (FA ? FA.firing : 0.25) : 0);
      if (FA) {
        pf += heat * FA.heatPilot;
        if (ud.sputT > 0) { ud.sputT -= dt; pf += FA.sputterSize * Math.max(0, ud.sputT) / 0.12; } else if (Math.random() < FA.sputter * dt) ud.sputT = 0.12;
        ud.drawT = (ud.drawT == null ? 9 : ud.drawT) + dt; // ViewAnim.reset sets it to 0 on every draw
        if (ud.drawT < FA.drawLight) { var dl = ud.drawT / FA.drawLight; pf *= dl < 0.35 ? 0.02 : dl < 0.48 ? 0.7 : dl < 0.6 ? 0.05 : dl; } // stutters alight
        var RT = CONFIG.anim.viewmodel.reload.guns.furnace, RTt = RT && RT.times;
        if (r > 0 && RTt) {
          if (r >= RTt.out && !ud.vented && P.tank) { ud.vented = true; if (window.NapalmFX) NapalmFX.puff(P.tank.getWorldPosition(new THREE.Vector3()), FA.ventPuff, FA.ventSize); }
          if (r >= RTt.out && r < RTt.seat) pf = 0.02;                                                    // no fuel: out
          else if (r >= RTt.seat) pf += FA.relightPop * Math.max(0, 1 - (r - RTt.seat) * CombatRules.reloadDuration(cfg) / 0.3); // relights with a pop
        } else ud.vented = false;
      }
      P.pilot.scale.setScalar(Math.max(0.001, pf));
    }
    var span = ud.hip.distanceTo(ud.aim), a = span > 0 ? 1 - Math.min(1, view.position.distanceTo(ud.aim) / span) : 0;
    ud.aimFrac = a;
    if (window.AttachModels) AttachModels.showDot(ud.gun, a * (1 - cantE())); // canted (2026-11-28): the dot is off the eye // 2026-11-17: the Red Dot's dot shows once you aim through it
    if (window.AttachModels) AttachModels.drumGauge(ud.gun, w.mag, cfg.magSize); // 2026-11-21: the Drum Mag's light line, in the ammo check's five steps
    ud.rig.rotation.set(ud.def.pitch * (1 - a), ud.def.yaw * (1 - a), 0);
  }

  function buildView(id) {
    var MV = modelDef(id), melee = CONFIG.weapons[id] && CONFIG.weapons[id].family === 'melee';
    if (MV && !melee) return buildModelView(id, MV);
    var g = new THREE.Group(), mats = {};
    // Melee: the parts hang off a grip pivot (pitch, yaw, lean) and a roll group (turns the blade about its length)
    var pivot = null, roll = null, holder = g;
    if (melee) {
      pivot = new THREE.Group(); pivot.rotation.order = 'YXZ'; roll = new THREE.Group();
      g.add(pivot); pivot.add(roll); holder = roll;
    }
    function mat(k) {
      if (!mats[k]) mats[k] = k === 'glow' ? new THREE.MeshBasicMaterial({ color: C.glow }) : new THREE.MeshLambertMaterial({ color: C[k] });
      return mats[k];
    }
    if (MV && melee) { // R154: a melee code model, built upright like the boxes (grip at the origin), in the right hand
      var mm = window[MV.model].make(MV.option), hr = Hands.make('right');
      if (MV.spin) mm.rotation.y = MV.spin; // 2026-11-17: the model turned about its own length inside the hand (the hand stays as gripped)
      holder.add(mm); holder.add(hr); Hands.grip(hr, window[MV.model].grip(MV.option).right);
      if (CONFIG.weaponModels.arms) var upperM = [Hands.upperArm(hr, g)]; // upper arm to the right shoulder
    } else (VIEW[id] || VIEW.p9).forEach(function (p) {
      var b = new THREE.Mesh(new THREE.BoxGeometry(p[0], p[1], p[2]), mat(p[6])); b.position.set(p[3], p[4], p[5]); holder.add(b);
    });
    var rings = [];
    if (id === 'coil') for (var i = 0; i < 5; i++) { // charge rings light up one by one
      var r = new THREE.Mesh(new THREE.BoxGeometry(0.075, 0.075, 0.014), new THREE.MeshBasicMaterial({ color: 0x24404c }));
      r.position.set(0, 0, -0.2 - i * 0.07); g.add(r); rings.push(r);
    }
    var flash = new THREE.Mesh(new THREE.OctahedronGeometry(0.035, 0), new THREE.MeshBasicMaterial({ color: 0xffd27a }));
    flash.position.set(0, 0.02, MUZZLE[id] || -0.19); flash.visible = false; g.add(flash);
    if (!MV) g.traverse(function (o) { if (o.material) { o.material.depthTest = false; o.renderOrder = 10; } }); // code models draw in the weapon pass
    var WML = CONFIG.weaponModels; if (WML && WML.inGame) g.traverse(function (o) { o.layers.set(WML.layer); }); // weapon pass and fill light (R143)
    g.scale.setScalar(melee ? CONFIG.weapons[id].view.scale : VIEW_SCALE[id] || 0.75);
    g.position.copy(vmBase);
    g.visible = false;
    g.userData = { flash: flash, rings: rings, pivot: pivot, roll: roll, upper: upperM || [] };
    camera.add(g);
    return g;
  }

  function init(cam, sc) {
    camera = cam; scene = sc;
    if (typeof NailFX !== 'undefined') NailFX.init(sc); // 2026-11-29: nails stuck where the Nail Gun's shots land
    if (window.OffhandShiv && window.ShivModel) offRig = OffhandShiv.build(camera);
    if (window.Fists && window.Hands) fistRigs = Fists.build(camera);
    if (window.ClimbHands && window.Hands) climbRigs = ClimbHands.build(camera); // 2026-11-28: both hands on the ledge during a pull-up
    if (window.Watch) Watch.build(camera); // 2026-11-18: the raised wrist watch (diegetic UI)
    flashLight = new THREE.PointLight(0xffc070, 0, 9); camera.add(flashLight); flashLight.position.set(0, 0, -0.6);
    if (window.NapalmFX) NapalmFX.init(scene); // 2026-11-28: the Furnace's napalm spray (world space)
    makeFlareLights(); // 2026-11-26: the stuck flares' fixed light pool

    // Flame cone for the Torch and Furnace (in front of the camera, walls clip it)
    flame = new THREE.Mesh(new THREE.ConeGeometry(1, 1, 12, 1, true),
      new THREE.MeshBasicMaterial({ color: 0xff8a30, transparent: true, opacity: 0.3, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending }));
    flame.geometry.translate(0, -0.5, 0); flame.geometry.rotateX(Math.PI / 2); // tip at origin, opening forward (-z)
    flame.visible = false; camera.add(flame);

    // Hammer smash ring (on the floor where it lands) and the faint preview ring while charging
    var MV = CONFIG.meleeView;
    function ringMesh() {
      var m = new THREE.Mesh(new THREE.RingGeometry(1 - MV.ring.width / 1.5, 1, 48),
        new THREE.MeshBasicMaterial({ color: MV.ring.colour, transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending }));
      m.rotation.x = -Math.PI / 2; m.visible = false; m.frustumCulled = false; scene.add(m);
      return { mesh: m, t: 0 };
    }
    ring = ringMesh(); preview = ringMesh();

    var impMat = new THREE.MeshBasicMaterial({ color: 0xffe0a0 });
    for (var i = 0; i < 24; i++) {
      var m = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.06, 0.06), impMat.clone());
      m.visible = false; scene.add(m); impacts.push({ mesh: m, t: 0 });
    }
    for (var j = 0; j < 16; j++) {
      var geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0, 0, 0, 1], 3));
      var ln = new THREE.Line(geo, new THREE.LineBasicMaterial({ color: 0xffe6b0, transparent: true, opacity: 0.8 }));
      ln.visible = false; ln.frustumCulled = false; scene.add(ln); tracers.push({ line: ln, t: 0 });
    }
  }

  // Starting spare ammo per ammo type (cfg.ammo) for a loadout: 2 magazines' worth of the first weapon of each type
  // (the P-9's "2 spare magazines" [FIXED]). It goes into the grid as stacks.
  function startReserve(ids) {
    var out = {};
    ids.forEach(function (id) {
      var cfg = CombatRules.weaponDef(CONFIG.weapons, id);
      if (cfg.family === 'melee' || out[cfg.ammo] !== undefined) return;
      out[cfg.ammo] = cfg.magSize * (cfg.startSpareMags || 2) * (cfg.ammoPerRound || 1);
    });
    return out;
  }

  // R396: a weapon taken from the grid keeps the kinds of the rounds left in it and its favoured kind
  var wantReload = false;
  function loadKinds(s, rounds, favour) {
    if (!CombatRules.kindsOf(s.cfg)) return;
    s.state.rounds = rounds && rounds.length === s.state.mag ? rounds.slice() : null;
    CombatRules.syncRounds(s.state, s.cfg);
    s.state.favour = favour || '';
  }

  // Views are built once per weapon and kept
  var views = {};
  function slotFor(id, attach) {
    if (!views[id]) views[id] = buildView(id);
    var base = CombatRules.weaponDef(CONFIG.weapons, id), s = { id: id, base: base, cfg: base, mods: null, view: views[id], state: null, attach: undefined, tipOn: CONFIG.attachments.gunLight.startOn !== false, bat: FlashRules.create(), sbat: FlashRules.create() }; // sbat: the Apex Sight's battery (2026-11-28)
    if (base.multiAmmo) { s.hydra = HydraRules.create(); s.base = base = HydraRules.cfgFor(CONFIG.weapons, null); attach = undefined; } // 2026-11-21 the Hydra (no attachments, R1124)
    s.attach = attachCopy(attach); s.mods = AttachRules.mods(CONFIG.attachments, s.attach); s.cfg = statReload(AttachRules.effective(CONFIG.attachments, base, s.attach));
    builtInLaser(s); // 2026-11-28: the Beluga's laser
    if (lightsOff && s.mods && s.mods.light) s.tipOn = false; // 2026-11-27 (Fear Factor): a gun's flashlight starts off this raid
    return s;
  }
  var lightsOff = false;
  // ---- 2026-11-21 (Laurent): the Hydra. Two loaded sets (s.hydra.sets, HydraRules); s.cfg and s.state are always the set in hand,
  // so firing, reloading and the HUD treat it as an ordinary gun of that type. B / D-pad down switches sets (hydraSwap).
  function hydraCfg(type) { return HydraRules.cfgFor(CONFIG.weapons, type); }
  function hydraActivate(s, i) {
    var h = s.hydra, set = h.sets[i]; h.active = i;
    s.base = hydraCfg(set.type); s.cfg = statReload(s.base);
    if (!set.state) { set.state = CombatRules.createWeapon(s.cfg, 0); set.state.mag = 0; CombatRules.syncRounds(set.state, s.cfg); }
    s.state = set.state;
  }
  // A weapon item / save into the slot: rounds = HydraRules.pack(); none: empty, or mag rounds of the first type (test key M)
  function hydraLoad(s, rounds, mag) {
    s.hydra = rounds && rounds.hydra ? HydraRules.unpack(rounds, hydraCfg) : HydraRules.create();
    if (!(rounds && rounds.hydra) && mag > 0) {
      var t = HydraRules.TYPES[0], c = hydraCfg(t), st = CombatRules.createWeapon(c, 0); st.mag = Math.min(c.magSize, mag); CombatRules.syncRounds(st, c);
      s.hydra.sets[0] = { type: t, state: st };
    }
    hydraActivate(s, s.hydra.active);
  }
  function roundsOut(s) { if (s.hydra) return HydraRules.pack(s.hydra); var rk = CombatRules.syncRounds(s.state, s.cfg); return rk ? rk.slice(0, s.state.mag) : undefined; }
  // The spare ammo of the gun in hand: the grid's stacks (pools), the fullest cell, and the feeds that take kinds from the grid
  function bindAmmo(s, ctx) { bindState(s.state, s.cfg, ctx); }
  function bindState(w, cfg, ctx) {
    w.reserve = pools[cfg.ammo]; w.cell = cells[cfg.ammo];
    w.feed = ctx.feed && CombatRules.kindsOf(cfg) ? function (n) { return ctx.feed(cfg.ammo, n, w.favour || ''); } : null;
    w.feedCell = ctx.feedCell && cfg.dropClip && CombatRules.kindsOf(cfg) ? function (n) { return ctx.feedCell(cfg.ammo, n, w.favour || ''); } : null; // 2026-11-21 Plasma Charge kinds
  }
  // Bring set i up in hand: the old type's spare count is kept first (what a reload used), a reload in progress stops (nothing lost)
  function hydraSwap(s, i, ctx) {
    if (s.state && s.state.reserve !== undefined) pools[s.cfg.ammo] = s.state.reserve;
    if (s.state) s.state.reloading = 0;
    hydraActivate(s, i); bindAmmo(s, ctx); hydraView(s);
    burstLeft = 0; if (charge >= 0) Sfx.chargeStop(); charge = -1;
  }
  // Can a reload of this type load anything now (rounds in the grid; a Fuel / Plasma cell)?
  function hydraHas(type) {
    var c = hydraCfg(type), per = c.ammoPerRound || 1;
    return (pools[type] || 0) >= per && (!c.dropClip || cells[type] === undefined || cells[type] >= per);
  }
  // R key on the Hydra (Laurent): fills both sets with their own types, or only the empty one when exactly one is empty
  // (HydraRules.fillOrder); each set's type: HydraRules.typeFor (the dropped type, its own, the first carried). One reload of the
  // type in hand's length plays; the sets fill when it ends (hydraStep). The set in hand stays in hand.
  function hydraReload(s, ctx) {
    var h = s.hydra, plan = [], res = 'noAmmo';
    if (h.job || s.state.reloading > 0) return 'busy';
    HydraRules.fillOrder(h).forEach(function (i) {
      var set = h.sets[i], type = HydraRules.typeFor(h, i, hydraHas); if (!type) return;
      if (set.type === type && set.state && set.state.mag >= hydraCfg(type).magSize) { if (res === 'noAmmo') res = 'full'; return; }
      plan.push({ i: i, type: type });
    });
    if (!plan.length) return res;
    h.job = { plan: plan };
    s.state.reloading = CombatRules.reloadDuration(s.cfg); s.state.tickLeft = 0;
    return 'reload';
  }
  // Every frame of a Hydra reload, in place of CombatRules.step: the set in hand's timer runs the animation; at the end each set in
  // the plan is filled. Sprinting or switching sets (the timer set to 0) drops the job with nothing loaded or lost.
  function hydraStep(s, dt, ctx) {
    var w = s.state, h = s.hydra;
    if (!(w.reloading > 0)) { h.job = null; return CombatRules.step(w, s.cfg, dt); }
    var left = w.reloading; w.reloading = 0; CombatRules.step(w, s.cfg, dt); // the cooldown only
    left -= dt;
    if (left > 1e-9) { w.reloading = left; return null; }
    var plan = h.job.plan; h.job = null;
    plan.forEach(function (p) { hydraFill(s, p.i, p.type, ctx); });
    return 'reloaded';
  }
  // Load set i with type: a set changing type sends its rounds back to the grid (s.back, read by takeReturned) first
  function hydraFill(s, i, type, ctx) {
    var h = s.hydra, set = h.sets[i];
    if (s.state.reserve !== undefined) pools[s.cfg.ammo] = s.state.reserve;
    if (!hydraHas(type)) { // the other set took the last of it: an empty set takes what is left (HydraRules.typeFor), a loaded one waits
      if (!HydraRules.isEmpty(set)) return;
      type = HydraRules.typeFor(h, i, hydraHas); if (!type) return;
    }
    var c = hydraCfg(type);
    if (set.type !== type || !set.state) {
      if (set.type && set.state) { var oc = hydraCfg(set.type); s.back = (s.back || []).concat(HydraRules.unload(set.state, oc).map(function (u) { return { type: set.type, kind: u.kind, n: u.n }; })); }
      set.type = type; set.state = CombatRules.createWeapon(c, 0); set.state.mag = 0; CombatRules.syncRounds(set.state, c);
    }
    var st = set.state;
    if (set.want && set.want.type === type) st.favour = set.want.kind || '';
    set.want = null;
    if (s.state.reserve !== undefined) pools[s.cfg.ammo] = s.state.reserve; // what the set in hand used so far
    bindState(st, c, ctx);
    if (st.mag < c.magSize) { st.reloading = 1e-9; CombatRules.step(st, c, 1); } // completes at once: loads from the grid
    pools[type] = st.reserve; if (st.cell !== undefined) cells[type] = st.cell;
    if (s.cfg.ammo === type) s.state.reserve = st.reserve;
    if (i === h.active) { s.state = st; s.base = c; s.cfg = statReload(c); hydraView(s); } // the set in hand may be a new state (type changed)
  }
  // The view follows the type in hand: its muzzle flash
  function hydraView(s) {
    var vu = s.view && s.view.userData; if (!vu || !vu.fxBy) return;
    var t = s.cfg.ammo; if (vu.fxType === t || !vu.fxBy[t]) return;
    if (vu.fx && vu.fx.g) vu.fx.g.visible = false;
    vu.fx = vu.fxBy[t]; vu.fxType = t;
  }
  function hydraLabel(s) {
    var h = s.hydra, AN = CONFIG.loot.ammoName;
    function one(i) { var st = h.sets[i]; return (i + 1) + ': ' + (st.type ? AN[st.type] + ' ' + HydraRules.shots(st.state, hydraCfg(st.type)) : 'EMPTY'); } // shots (Plasma: 2 a unit)
    return '  [' + one(h.active) + ']  ' + one(1 - h.active);
  }
  // 2026-11-21 (Laurent): the attachments change a gun's numbers. s.base is the gun's own config; s.cfg is it with the attachments' magazine,
  // reload, aim-time, noise and spread numbers; s.mods holds the per-shot ones (recoil, flash, slug range), the walk, zoom and outline.
  // Taking an Ext. Mag off a full magazine sends the extra rounds back to the grid (state.returned, read with takeReturned).
  function refit(s) {
    var A = CONFIG.attachments;
    s.attach = attachCopy(s.attach); s.mods = AttachRules.mods(A, s.attach); s.cfg = statReload(AttachRules.effective(A, s.base, s.attach));
    builtInLaser(s);
    s.twinKeep = null; if (!(s.mods.twinReload < 1)) s.twinFast = false; // 2026-11-29: the Twin Clip (a new one starts on a normal reload)
    var st = s.state; if (!st) return;
    st.reloading = 0;
    if (s.cfg.magSize && st.mag > s.cfg.magSize) {
      var ex = st.mag - s.cfg.magSize;
      st.returned = (st.returned || 0) + ex * (s.cfg.ammoPerRound || 1); st.mag = s.cfg.magSize;
      if (st.rounds && st.rounds.length > st.mag) st.rounds = st.rounds.slice(st.rounds.length - st.mag); // the top rounds stay (the last one fires first)
    }
  }
  // 2026-11-17 (Laurent): weapon attachments. A slot keeps its own `attach` ({ sight: 'redDot' }); the view (shared by every
  // slot of that weapon id) shows them and aims through the sight while that slot is the one out (CONFIG.attachments).
  function applyAttach(s) {
    var ud = s && s.view && s.view.userData;
    if (!ud || !ud.model || !ud.gun || !window.AttachModels) return;
    AttachModels.mountOn(ud.gun, s.id, s.attach);
    ud.aim.fromArray(AttachModels.aimFor(ud.def, s.id, s.attach) || ud.def.aim);
    var gd = s.attach && s.attach.grip && CONFIG.attachments.items[s.attach.grip], gk = gd && gd.mount === 'foregrip' && ud.gripSets ? (ud.gripSets[s.attach.grip] ? s.attach.grip : ud.gripSets.foregrip ? 'foregrip' : 'own') : 'own'; // the left hand moves to a Foregrip (or any Grip item on its rail point, 2026-11-29)
    if (ud.gripSets && ud.gripKey !== gk) { ViewAnim.useGrip(s.view, ud.gripSets[gk]); ud.gripKey = gk; }
  }
  // 2026-11-21 (Laurent): the Laser Tip: a red dot where the gun points. R1079 (Laurent): a real laser sight, out of the lens on the gun (the Laser Tip,
  // or the laser on an XLS-6 Red Laser); then (Laurent, same day) zeroed on the centre of fire, see below. (CONFIG.attachments.laser.mode)
  var laserSpr = null, lzO = new THREE.Vector3(), lzD = new THREE.Vector3(), lzQ = new THREE.Quaternion();
  // 2026-11-28 (Laurent, the Beluga: "Built-in laser sight"): a gun whose config has laserBuiltIn always has a laser, with no Tactical
  // item; it leaves from the lens in the gun model (userData.laserLens) and needs no battery [CLAUDE]. Y turns it on and off as a Laser Tip's.
  function builtInLaser(s) { if (s && s.base && s.base.laserBuiltIn) { s.mods = s.mods || {}; s.mods.laser = true; } }
  function laserStep(s, ctx, w) {
    var L = CONFIG.attachments.laser, on = !!(s.mods && s.mods.laser && s.tipOn !== false && !(s.attach && s.attach.lightCharge !== undefined && s.attach.lightCharge <= 0) && // 2026-11-22: out with its battery
 !holstered && s.view.visible && s.cfg.family !== 'melee' && ctx && ctx.origin && switchT <= 0 &&
      !(L.hideWhen.sprint && (lowered || ctx.sprinting)) && !(L.hideWhen.reload && w.reloading > 0));
    if (!laserSpr) {
      if (!on) return;
      var cv = document.createElement('canvas'); cv.width = cv.height = 32; var c = cv.getContext('2d'), gr = c.createRadialGradient(16, 16, 0, 16, 16, 16);
      gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.3, 'rgba(255,255,255,0.95)'); gr.addColorStop(0.45, 'rgba(255,255,255,0.3)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
      c.fillStyle = gr; c.fillRect(0, 0, 32, 32);
      laserSpr = new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(cv), color: L.colour, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
      laserSpr.renderOrder = 15; laserSpr.frustumCulled = false; scene.add(laserSpr);
    }
    if (!on) { laserSpr.visible = false; return; }
    var lc = s.mods && s.mods.laserColour != null ? s.mods.laserColour : L.colour; if (laserSpr.userData.col !== lc) { laserSpr.material.color.setHex(lc); laserSpr.userData.col = lc; } // 2026-11-29: the Blue and Red Laser Tips
    // 2026-11-21 (Laurent: "as accurately depicting the center of the firing radius as much as possible"): the laser is zeroed. Shots leave the eye
    // down the screen centre (spread around it), so the dot goes where that ray lands: the exact centre of fire. The laser still comes out of its lens on
    // the gun: if something is between the lens and that point (a door edge, a crate lip, an enemy), the dot lands on it instead, as a real laser would.
    ctx = fireCtx(s, ctx); // 2026-11-21: from the hip the centre of fire is the barrel line, aimed it is the eye ray
    var O = ctx.origin, D = ctx.dir, h = CombatRules.cast(O, D, L.range, ctx.boxes, ctx.targets, 0);
    if (h.dist >= L.range) { laserSpr.visible = false; return; }
    var d = Math.max(0, h.dist - 0.03), dist = h.dist;
    lzO.set(O.x + D.x * d, O.y + D.y * d, O.z + D.z * d); // the centre of fire
    var lens = L.mode === 'zeroed' && window.AttachModels ? AttachModels.laserLens(s.view.userData.gun) || (s.base.laserBuiltIn && s.view.userData.gun && s.view.userData.gun.userData.laserLens) || null : null;
    if (lens) {
      s.view.updateMatrixWorld(true); lens.getWorldPosition(lzD);
      var vx = lzO.x - lzD.x, vy = lzO.y - lzD.y, vz = lzO.z - lzD.z, vl = Math.sqrt(vx * vx + vy * vy + vz * vz) || 1;
      var b = CombatRules.cast(lzD, { x: vx / vl, y: vy / vl, z: vz / vl }, vl, ctx.boxes, ctx.targets, 0);
      if (b.dist < vl - 0.06) { var bd = Math.max(0, b.dist - 0.03); lzO.set(lzD.x + vx / vl * bd, lzD.y + vy / vl * bd, lzD.z + vz / vl * bd); dist = b.dist; }
    }
    // 2026-11-28 (Laurent): a real spot, about the same size on any surface (plus the beam's spread), so it is bigger close up and smaller far off
    camera.getWorldPosition(lzD); var ex = lzO.x - lzD.x, ey = lzO.y - lzD.y, ez = lzO.z - lzD.z; // the eye, for the smallest size on screen
    var sz = Math.max((L.spot + L.spread * dist) * L.halo, L.minAngle * Math.sqrt(ex * ex + ey * ey + ez * ez));
    laserSpr.position.copy(lzO);
    laserSpr.scale.set(sz, sz, 1); laserSpr.visible = true;
  }
  // 2026-11-21 (Laurent): a flashlight on the gun (Scavenger Light, XLS-5 Narrow, XLS-5 Wide). Only the gun in hand lights and drains its battery
  // (attach.lightCharge, FlashRules with the head light's numbers, faster with Moths swarming you). The beam is Look's gun spot light, put at
  // the lens on the gun model (userData.lens of the mag attachment) and pointed down the gun. It stays on while you sprint or reload; it goes out
  // with the gun put away (holding an item), while switching, and with the battery empty.
  // 2026-11-28 (Laurent): the Apex Sight needs Batteries (attach.sightCharge; an older save's, none set: full). It drains only while you aim
  // through it [CLAUDE], at the flashlight's rate; at 0 (or with no battery, -1) it is an empty sight: no dot, no zoom, no outline (sightDead).
  function sightPowered(s) { var A = s && s.attach; return !!(A && A.sight && AttachRules.chargeKey(CONFIG.attachments, A.sight) === 'sightCharge'); }
  function sightDead(s) { return sightPowered(s) && s.attach.sightCharge !== undefined && s.attach.sightCharge <= 0; }
  function sightStep(s, dt) {
    var u = s && s.view && s.view.userData, so = u && u.gun && u.gun.userData.attachObjs && u.gun.userData.attachObjs.sight;
    if (!sightPowered(s)) { if (so) so.userData.dead = false; return; }
    var A = s.attach; if (A.sightCharge === undefined) A.sightCharge = 1;
    var aimed = !holstered && s.view.visible && switchT <= 0 && (u.sightFrac != null ? u.sightFrac : u.aimFrac || 0) >= CONFIG.attachments.redDot.showFrom;
    if (A.sightCharge > 0) { s.sbat.charge = A.sightCharge; FlashRules.step(s.sbat, dt, aimed, CONFIG.look.flashlight.battery, null, 1); A.sightCharge = s.sbat.charge; }
    if (so) so.userData.dead = sightDead(s);
  }
  var lensW = new THREE.Vector3(), lensF = new THREE.Vector3(), lensQ = new THREE.Quaternion();
  function gunLightStep(s, dt) {
    var id = s && s.mods && s.mods.light, A = s && s.attach;
    if (!id && s && s.mods && s.mods.laser && A && A.tactical) { // 2026-11-22 (Laurent): the Laser Tip runs on a battery too, drained while the laser is on
      if (A.lightCharge === undefined) A.lightCharge = 1; // an older save's laser: a full battery
      if (A.lightCharge >= 0) { s.bat.charge = A.lightCharge; FlashRules.step(s.bat, dt, s.tipOn !== false && !holstered && s.view.visible && switchT <= 0, CONFIG.look.flashlight.battery, null, 1); A.lightCharge = s.bat.charge; }
      Look.setGunBeam(null); return;
    }
    if (!id || !A || A.lightCharge === undefined) { Look.setGunBeam(null); return; }
    var on = s.tipOn !== false && !holstered && s.view.visible && switchT <= 0;
    s.bat.charge = A.lightCharge;
    var mul = typeof Moths !== 'undefined' && Moths.drain ? Moths.drain() : 1;
    var level = FlashRules.step(s.bat, dt, on, CONFIG.look.flashlight.battery, null, mul);
    A.lightCharge = s.bat.charge;
    var lens = AttachModels.lightLens(s.view.userData.gun);
    if (!on || level <= 0 || !lens) { Look.setGunBeam(null); return; }
    s.view.updateMatrixWorld(true);
    lens.getWorldPosition(lensW); lens.getWorldQuaternion(lensQ);
    lensF.set(0, 0, -1).applyQuaternion(lensQ); // the light's forward is -z on the gun
    camera.worldToLocal(lensW); lensF.transformDirection(camera.matrixWorldInverse);
    Look.setGunBeam({ level: level, stats: CONFIG.flashlights.stats[id] || {}, pos: lensW, dir: lensF });
  }
  // 2026-11-29: the Dexterity stat (CONFIG.stats.fx.reloadMul, x1.04 faster a point since the stat review): reload and shell times / reloadMul. The reload's
  // sound cues and animation follow its progress, so they speed up with it (R987). A new object; cfg itself is never changed.
  function statReload(cfg) {
    var k = CONFIG.stats && CONFIG.stats.fx ? CONFIG.stats.fx.reloadMul : 1;
    if (!(k > 0) || k === 1 || !(cfg.reloadTime || cfg.shellTime)) return cfg;
    var o = {}; for (var q in cfg) o[q] = cfg[q];
    if (cfg.reloadTime) o.reloadTime = cfg.reloadTime / k; if (cfg.shellTime) o.shellTime = cfg.shellTime / k;
    return o;
  }
  function attachCopy(a) { return a && Object.keys(a).length ? AttachRules.copy(a, CONFIG.attachments) : undefined; } // copy(a, A) also moves an older save's laser or light from 'mag' to 'tactical'

  // New run with these weapons, magazines full. Spare ammo comes from the grid (setPools).
  function reset(ids) {
    pools = {}; cells = {}; Object.keys(CONFIG.loot.ammoFound).forEach(function (f) { pools[f] = 0; cells[f] = 0; });
    for (var v in views) views[v].visible = false;
    slots = ids.filter(function (id) { return CONFIG.weapons[id]; }).map(function (id) { return slotFor(id); });
    if (!slots.length) slots = [handsSlot()]; // 2026-11-26 (Laurent, R1575): no weapon at all: empty hands
    slots.forEach(function (s) { s.state = CombatRules.createWeapon(s.cfg, 0); if (s.hydra) hydraLoad(s, null, s.cfg.magSize); }); // the Hydra in a loadout: its first set full of rounds
    waterPrev = -1; waterFists = false; waterOn = false; // 2026-11-27 (Whipfins)
    cur = 0; prev = 0; swing = 0; swingTime = 0; meleeCd = 0; kick = 0; kickNow = 0; yawNow = 0; switchT = 0;
    shakes = []; streak = 0; lastShotT = -9; ignitePop = 0; bloomAdd = 0; expectPitch = null;
    sprintK = 0; raiseBuf = null; lowered = false; cantK = 0; lowK = 0; lowManual = lowAuto = false; lowBuf = null; bareHit = null; bareWhoosh = 0; mb = { y: 0, vy: 0, z: 0, vz: 0, p: 0, vp: 0, w: 0, vw: 0, amp: 0, t: 0, dur: 0 };
    burstLeft = 0; charge = -1; flameT = 0; cancelAttack(); lastImpact = null; dip = 0; wantReload = false;
    flares.forEach(removeFlare); flares = [];
    fires.forEach(freeFire); fires = [];
    if (typeof NailFX !== 'undefined') NailFX.clear();
    showView();
  }

  // 2026-11-26 (Laurent, R1575 "Build empty hands"): with no weapon at all, the one slot is a stand-in for empty hands: the Shiv's slot
  // marked thrown (so it is bare hands, as with a thrown Shiv: nothing to fire, aim, reload or swing, game.js) and `ghost`. It never shows
  // in count / full / has / index / ids / slotsInfo / hudInfo slots and hands, is never saved, and the first weapon given takes its place.
  function handsSlot() { var s = slotFor('shiv'); s.thrown = true; s.ghost = true; return s; }
  function empty() { return slots.length === 1 && !!slots[0].ghost; }
  function realSlots() { return slots.filter(function (s) { return !s.ghost; }); }
  var holstered = false; // Round 49 step 3: put away while you hold an item
  var lighterFists = false; // 2026-11-28 (Laurent): the lighter alone is out (left hand): the right fist punches, the gun stays put away
  // 2026-11-28 (Laurent: the mantle seen from your eyes): during a ledge grab's pull-up (ctx.climb, with the edge the rules found)
  // the weapon in hand goes out of sight (its parts hidden, so a gun light keeps shining from where it hangs) and both hands go onto
  // the ledge (anim/climb-hands.js); after, it comes back up as from a swap, in CONFIG.climb.view.raise s
  var climbRigs = null, climbHid = null;
  function climbOn(ctx) { var V = CONFIG.climb && CONFIG.climb.view; return !!(climbRigs && V && V.on && ctx && ctx.climb && ctx.climb.edge); }
  function climbStep(s, on) {
    if (on && !climbHid) {
      climbHid = s; cancelAttack(); s.state.reloading = 0; burstLeft = 0; charge = -1;
      s.view.userData.climbVis = s.view.children.map(function (c) { return c.visible; });
      s.view.children.forEach(function (c) { c.visible = false; });
    } else if (!on && climbHid) {
      var h = climbHid, vis = h.view.userData.climbVis || []; climbHid = null;
      h.view.children.forEach(function (c, i) { c.visible = vis[i] !== false; });
      if (h === slots[cur] && h.view.visible) {
        switchT = Math.max(switchT, Math.min(CONFIG.weaponTest.switchTime, CONFIG.climb.view.raise));
        h.view.position.copy(hipOf(h.view)).add(new THREE.Vector3(0, -0.12, 0)); h.view.userData.basePos = null; ViewAnim.reset(h.view);
      }
    }
  }
  function showView() { slots.forEach(function (s, i) { s.view.visible = i === cur && !holstered && !s.thrown && !waterFists; }); if (slots[cur]) applyAttach(slots[cur]); }
  // 2026-11-27 (Whipfins, R1697, R1780 to R1782): grabbed in deep water, only melee works: a melee weapon among your held weapons comes
  // out (switched to); with none, your fists (the gun stays out of sight, nothing fires). Off (out of the water): the weapon you had before.
  var waterPrev = -1, waterFists = false, waterOn = false;
  function waterMelee(on) {
    on = !!on; if (on === waterOn) return; waterOn = on;
    if (on) {
      waterPrev = cur;
      var mi = -1;
      for (var i = 0; i < slots.length; i++) if (!slots[i].ghost && !slots[i].thrown && slots[i].cfg.family === 'melee') { mi = i; break; }
      if (mi >= 0) { if (mi !== cur) equip(mi); }
      else if (!slots[cur].thrown) { waterFists = true; cancelAttack(); slots[cur].state.reloading = 0; showView(); }
    } else {
      var p = waterPrev; waterPrev = -1;
      if (waterFists) { waterFists = false; showView(); }
      if (p >= 0 && p < slots.length && p !== cur && !slots[p].thrown) equip(p);
    }
  }
  // Round 49 step 4: the Shiv can be thrown. Its slot stays, marked thrown (bare hands while it is the one out), until you pick it up.
  function throwShiv() {
    var s = slots[cur]; if (!s || s.id !== "shiv" || s.thrown) return false;
    s.thrown = true; cancelAttack(); s.state.reloading = 0;
    for (var k = 1; k < slots.length; k++) { var j = (cur + k) % slots.length; if (!slots[j].thrown) { equip(j); return true; } } // R200: the next weapon
    showView(); return true;
  }
  function returnShiv() {
    for (var i = 0; i < slots.length; i++) if (slots[i].id === "shiv" && slots[i].thrown && !slots[i].ghost) {
      slots[i].thrown = false;
      if (i === cur) { showView(); slots[cur].view.position.copy(hipOf(slots[cur].view)).add(new THREE.Vector3(0, -0.12, 0)); slots[cur].view.userData.basePos = null; ViewAnim.reset(slots[cur].view); switchT = CONFIG.weaponTest.switchTime; }
      return true;
    }
    return false;
  }
  function holster(on) {
    if (on === holstered) return;
    holstered = on; slots[cur].state.reloading = 0; burstLeft = 0; charge = -1; cancelAttack();
    showView();
    if (!on) { // comes back up from below, like a switch
      switchT = CONFIG.weaponTest.switchTime;
      slots[cur].view.position.copy(hipOf(slots[cur].view)).add(new THREE.Vector3(0, -0.12, 0));
      slots[cur].view.userData.basePos = null; ViewAnim.reset(slots[cur].view);
    }
  }

  function equip(i) {
    if (i < 0 || i >= slots.length || i === cur || slots[i].thrown) return false;
    var s = slots[cur];
    s.state.reloading = 0; // a reload in progress is cancelled (nothing is lost)
    prev = cur; cur = i; burstLeft = 0; charge = -1; cancelAttack(); bloomAdd = 0; // a fresh gun: no bloom (recoil review)
    switchT = CONFIG.weaponTest.switchTime;
    slots[cur].state.reserve = pools[slots[cur].cfg.ammo];
    showView();
    slots[cur].view.position.copy(hipOf(slots[cur].view)).add(new THREE.Vector3(0, -0.12, 0)); // comes up from below
    slots[cur].view.userData.basePos = null; ViewAnim.reset(slots[cur].view);
    Sfx.swap();
    return true;
  }

  function impact(x, y, z, colour) {
    var im = impacts[impactI++ % impacts.length];
    im.mesh.position.set(x, y, z); im.mesh.visible = true; im.t = 0.25;
    im.mesh.material.color.setHex(colour);
  }
  function tracer(o, x, y, z, colour, life) {
    var tr = tracers[tracerI++ % tracers.length], p = tr.line.geometry.attributes.position;
    p.setXYZ(0, o.x, o.y - 0.12, o.z); p.setXYZ(1, x, y, z); p.needsUpdate = true;
    tr.line.material.color.setHex(colour); tr.line.visible = true; tr.t = life || 0.05;
  }

  // ---- Stuck flares: a light and a lure sound where the flare lands (on a wall or an Astropod) ----
  // 2026-11-21 (Laurent): much brighter, and in the colour of the Flare fired (cfg.flareLight / flareCore from CONFIG.ammoKinds.flare;
  // the regular red from cfg.light). A white-hot head inside a soft glow ball, and a strong flickering light.
  // 2026-11-26 (performance part 9): a flare's light comes from a fixed pool made at init (CONFIG.fire.flareLights), always in the
  // scene and dark when idle; a light added per flare changed the light count, and three.js then built every shader in sight again.
  var flareGeo = null, haloGeo = null, flareLights = [];
  function flareMax() { return CONFIG.fire.flareLights || 4; }
  function makeFlareLights() {
    for (var i = flareLights.length; i < flareMax(); i++) { var l = new THREE.PointLight(0xff3020, 0, 9, 2); parkFlareLight(l); scene.add(l); flareLights.push(l); }
    // and one flare head and glow ball parked under the map, so the load's warm-up builds their shaders (a fog-free plain
    // material nothing else uses: the first flare built it, 2026-11-26)
    var FL = (CONFIG.weapons.flare && CONFIG.weapons.flare.light) || {}, probe = flareGroup(0xffffff, 0xffffff, FL);
    probe.position.set(0, -50, 0); probe.scale.setScalar(0.01); probe.name = 'flareWarmProbe'; scene.add(probe);
  }
  function flareGroup(core, col, FL) { // the flare's white-hot head and its soft glow ball (FL.halo)
    if (!flareGeo) { flareGeo = new THREE.BoxGeometry(0.08, 0.08, 0.08); haloGeo = new THREE.SphereGeometry(1, 12, 8); }
    var g = new THREE.Group(), halo = null;
    g.add(new THREE.Mesh(flareGeo, new THREE.MeshBasicMaterial({ color: core, fog: false })));
    if (FL.halo) {
      halo = new THREE.Mesh(haloGeo, new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: FL.halo.opacity, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }));
      halo.scale.setScalar(FL.halo.radius); g.add(halo);
    }
    g.userData.halo = halo; return g;
  }
  function parkFlareLight(l) { l.intensity = 0; l.position.set(0, -50, 0); l.userData.busy = false; }
  function addFlare(x, y, z, pod, cfg) {
    if (flares.length >= flareMax()) removeFlare(flares.shift());
    var FL = cfg.light || { colour: 0xff3020, core: 0xffd0c0, intensity: 1.4, distance: 9, decay: 2, flicker: 0.2 };
    var col = cfg.flareLight !== undefined ? cfg.flareLight : FL.colour, core = cfg.flareCore !== undefined ? cfg.flareCore : FL.core;
    var g = flareGroup(core, col, FL), halo = g.userData.halo;
    var light = flareLights.filter(function (l) { return !l.userData.busy; })[0];
    light.userData.busy = true; light.color.setHex(col); light.intensity = FL.intensity; light.distance = FL.distance; light.decay = FL.decay !== undefined ? FL.decay : 2;
    g.position.set(x, y, z); scene.add(g); light.position.copy(g.position);
    var f = { mesh: g, light: light, halo: halo, pod: pod, t: 0, lureT: 0, cfg: cfg, ox: 0, oz: 0, oy: y };
    if (pod) { f.ox = x - pod.x; f.oz = z - pod.z; }
    flares.push(f);
    if (cfg.fire) addFire(x, z, flareFireCfg(cfg), null, y); // 2026-11-22 Yellow Flare: sticky fire where it lands, far longer than the Torch's
  }
  // 2026-11-22 (Laurent): the Yellow Flare's fire patch config (CONFIG.ammoKinds.flare.yellow.flare.fire): same shape as a weapon's patch numbers
  var flareFireCfgs = {};
  function flareFireCfg(cfg) {
    var k = cfg.fire, key = k.patchRadius + ':' + k.patchTime + ':' + k.patchDps;
    return flareFireCfgs[key] || (flareFireCfgs[key] = { fromWeapon: cfg /* 2026-11-26: quest Fire weapon kills (game.js fireWeapon) */, family: 'fuel', range: cfg.range, patchRadius: k.patchRadius, patchTime: k.patchTime, patchDps: k.patchDps });
  }
  function removeFlare(f) { scene.remove(f.mesh); f.mesh.children.forEach(function (m) { if (m.material) m.material.dispose(); }); if (f.light) parkFlareLight(f.light); }
  function updateFlares(dt, ctx) {
    flares = flares.filter(function (f) {
      f.t += dt;
      if (f.t >= f.cfg.burn) { removeFlare(f); return false; }
      var fp = f.mesh.position;
      // 2026-11-29 (Laurent: flares work in Depot's deep water): in deep water a flare keeps burning; one stuck on the floor plane over
      // the pool falls in and sinks to the bottom (CONFIG.swim.lights.sink)
      var deep = !f.pod && typeof SwimRules !== 'undefined' && CONFIG.swim.lights && CONFIG.swim.lights.on && LEVEL && LEVEL.hazards ? SwimRules.deepFloor(LEVEL.hazards, fp.x, fp.z) : null;
      if (deep && f.floor) {
        var fy = SwimRules.sinkY(fp.y, deep.depth, deep.floorY + CONFIG.fire.flareFloorY, CONFIG.swim.lights.sink.flare, dt);
        if (fy !== fp.y) { fp.y = fy; f.oy = fy; f.light.position.copy(fp); }
      }
      // 2026-11-29 (Laurent: "Puddles now shouldn't put Flares out either"): no water puts a flare out any more (the 2026-11-12 rule is gone);
      // a Yellow Flare's fire patch still never lights on water (addFire's water check)
      if (f.pod && f.pod.hp > 0) {
        f.mesh.position.set(f.pod.x + f.ox, f.oy, f.pod.z + f.oz); f.light.position.copy(f.mesh.position);
        ctx.onHit({ pod: f.pod }, 'body', f.cfg.burnDps * dt, 'burn', f.cfg);
      }
      var FL = f.cfg.light, fk = FL ? 1 + (Math.random() * 2 - 1) * (FL.flicker || 0) : 1;
      f.light.intensity = FL ? FL.intensity * fk : 1.1 + Math.random() * 0.6;
      if (f.halo) f.halo.scale.setScalar(FL.halo.radius * (0.9 + 0.1 * fk));
      f.lureT -= dt;
      if (f.lureT <= 0) {
        f.lureT = f.cfg.lureInterval;
        // 2026-11-22: lureNoise null = silent (White); lureChance < 1 = "almost always" investigated; podsOnly = Blue, only Astropods hear it
        var sp = LevelGraph.spaceAt(LEVEL, f.mesh.position.x, f.mesh.position.z);
        if (sp && f.cfg.lureNoise && Math.random() < (f.cfg.lureChance === undefined ? 1 : f.cfg.lureChance)) ctx.onNoise('flareLure', CONFIG.noise[f.cfg.lureNoise], { x: f.mesh.position.x, z: f.mesh.position.z, spaces: [sp.id], lure: true, podsOnly: !!f.cfg.podsOnly });
      }
      // 2026-11-22 White: Astropods near it burrow (out of sight, as any burrow), looking at it or not; Yellow: a stuck-on Astropod keeps a fire under it
      if (f.cfg.repel && typeof Astropods !== 'undefined') Astropods.repel(fp.x, fp.z, f.cfg.repel.range);
      if (f.cfg.fire && f.pod && f.pod.hp > 0) { f.fireT = (f.fireT || 0) - dt; if (f.fireT <= 0) { f.fireT = 1.5; addFire(fp.x, fp.z, flareFireCfg(f.cfg), null, f.pod.y); } }
      return true;
    });
  }

  // ---- Lingering fire (Torch, Furnace): patches on the floor and on walls that burn Astropods in them ----
  // A new patch close to one from the same weapon on the same surface refreshes it instead of stacking.
  // 2026-11-11 [Laurent]: fire also sticks to walls; a fire model with a flicker animation (src/models/fire.js,
  // FireModel) replaces the flat disc; Astropods that touch a fire back away from it (astropods.js, fear).
  // Patch: { x, y, z (centre), surf: 'floor' | 'wall', nx, nz (wall normal, into the room), t, cfg, mesh }
  // 2026-11-21: pal = a FireModel palette ('blue': the Plasma Welder's fire, cfg.fireTint); each palette has its own pool
  function poolOf(surf, pal) { var k = pal ? surf + ':' + pal : surf; return firePool[k] || (firePool[k] = []); }
  function freeFire(f) { f.mesh.visible = false; poolOf(f.surf, f.pal).push(f.mesh); }
  function fireMesh(surf, pal) {
    var m = poolOf(surf, pal).pop();
    if (m) return m;
    var F = CONFIG.fire;
    if (typeof FireModel !== 'undefined') m = FireModel.make({ surface: surf, option: F.option, seed: Math.floor(Math.random() * 1e6), palette: pal });
    else { // fallback: the old flat disc
      m = new THREE.Mesh(new THREE.CircleGeometry(1, 14), new THREE.MeshBasicMaterial({ color: 0xff6a20, transparent: true, opacity: 0.5, depthWrite: false, blending: THREE.AdditiveBlending }));
      if (surf === 'floor') m.rotation.x = -Math.PI / 2;
    }
    scene.add(m);
    return m;
  }
  // 2026-11-28 (Laurent: "on lowered floors, fire appears in the air"): a floor patch sits on the floor under it (a sunk room's
  // floor, a raised floor or stair step), not at 0 m. near: the height the fire came down at; a walkway or raised floor above
  // it (Depot's walkways over the sunk deck) does not count. Without near: the highest one (LevelGraph.standAt)
  function deckAt(x, z, near) {
    if (typeof LevelGraph === 'undefined' || typeof LEVEL === 'undefined' || !LEVEL) return 0;
    return LevelGraph.standBelow(LEVEL, x, z, near);
  }
  // How far along d the flame or pellet meets the floor: the floor under your feet, or a sunk room's floor when it goes down
  // past a walkway's edge (as fxShot's landings); Infinity when it does not point down
  function floorDist(ctx, d) {
    if (!(d.y < 0)) return Infinity;
    var o = ctx.origin, feet = ctx.feetY || 0, fd = (o.y - feet) / -d.y;
    if (typeof LEVEL !== 'undefined' && LEVEL && LEVEL.sinks && LEVEL.sinks.length && typeof LevelGraph !== 'undefined') {
      var lx = o.x + d.x * fd, lz = o.z + d.z * fd, lowF = LevelGraph.floorAt(LEVEL, lx, lz);
      if (lowF < feet - 0.5 && LevelGraph.standAt(LEVEL, lx, lz) < feet - 0.5) fd = (o.y - lowF) / -d.y;
    }
    return fd;
  }
  // 2026-11-30 The Circle C3 (R2087): who lit a fire patch: the player's flame and Dragonspit ('player'), a Pirate's flame (that Pirate,
  // Weapons.flameAt's by), else null (flares, spills, planters). Pirates read it from fireZones (a bot burnt to death: that kill's credit).
  var fireBy = null;
  function addFire(x, z, cfg, wall, near) { // near: the height the fire came down at (deckAt)
    var F = CONFIG.fire, surf = wall ? 'wall' : 'floor', y = wall ? wall.y : deckAt(x, z, near);
    if (!LevelGraph.spaceAt(LEVEL, x, z)) return;
    var r = cfg.patchRadius * (wall ? F.wallRadius : 1);
    if (!wall && fireBlocker && fireBlocker(x, z, r)) return; // 2026-11-12: water puts out floor fire touching it
    for (var i = 0; i < fires.length; i++) {
      var f = fires[i], dx = f.x - x, dy = f.y - y, dz = f.z - z;
      if (f.cfg === cfg && f.surf === surf && dx * dx + dy * dy + dz * dz < Math.pow(r * 0.6, 2)) { f.t = 0; f.by = fireBy; return; }
    }
    if (fires.length >= F.maxPatches) freeFire(fires.shift());
    var pal = cfg.fireTint ? 'blue' : null, m = fireMesh(surf, pal);
    if (wall) {
      m.position.set(x + wall.nx * 0.02, y, z + wall.nz * 0.02);
      m.rotation.set(0, Math.atan2(wall.nx, wall.nz), 0); // local +z = the wall's normal
    } else m.position.set(x, y + 0.03 + Math.random() * 0.01, z);
    m.scale.setScalar(r); m.visible = true;
    fires.push({ id: ++fireSeq, pal: pal, x: x, y: y, z: z, surf: surf, nx: wall ? wall.nx : 0, nz: wall ? wall.nz : 0, r: r, t: 0, cfg: cfg, mesh: m, by: fireBy });
  }
  // The face of the box the point p sits on (axis-aligned boxes): { nx, ny, nz } pointing out, or null
  function faceAt(p, boxes) {
    var eps = 0.06, best = null, bestD = eps;
    boxes.forEach(function (b) {
      if (p.x < b.minX - eps || p.x > b.maxX + eps || p.y < b.minY - eps || p.y > b.maxY + eps || p.z < b.minZ - eps || p.z > b.maxZ + eps) return;
      [[Math.abs(p.x - b.minX), -1, 0, 0], [Math.abs(p.x - b.maxX), 1, 0, 0], [Math.abs(p.z - b.minZ), 0, 0, -1], [Math.abs(p.z - b.maxZ), 0, 0, 1],
       [Math.abs(p.y - b.maxY), 0, 1, 0]].forEach(function (f) { if (f[0] < bestD) { bestD = f[0]; best = { nx: f[1], ny: f[2], nz: f[3] }; } });
    });
    return best;
  }
  // 2026-11-23 (R1361): a shot that hits a box tagged fuelCan, or an AP round passing through one, tells the game (FuelSpill)
  // 2026-12-03 (Laurent): Prop Armour. A bullet's roll state (CombatRules.castSoft / castThrough): its Penetration, a fresh roll per prop
  function bullet(cfg) { return { pen: CombatRules.penetration(cfg, CONFIG.penetration), rand: Math.random }; }
  // A puff where a shot went through each prop it passed (at most 6) [CLAUDE]
  function passPuffs(o, d, h, cfg, ctx) {
    if (!h.pierced || !h.pierced.length || typeof BulletFX === 'undefined') return;
    h.pierced.slice(0, 6).forEach(function (sb) {
      var tp = CombatRules.rayBox(o, d, sb), q = { x: o.x + d.x * tp, y: o.y + d.y * tp, z: o.z + d.z * tp }; if (tp >= 0 && tp < h.dist) BulletFX.impact({ x: q.x, y: q.y, z: q.z, kind: 'surface', mat: sb.mat || 'crate', n: boxNormal(sb, q), d: d, family: cfg.family, floor: ctx.feetY || 0, by: 'player', quiet: true, tint: cfg.plasmaFx });
    });
  }
  function struck(ctx, h) {
    if (!ctx.onStruck || !h) return;
    if (h.box && h.box.fuelCan && !h.target) ctx.onStruck(h.box);
    (h.pierced || []).forEach(function (b) { if (b.fuelCan) ctx.onStruck(b); });
  }
  // Fire where the flame ends: on the floor at full reach or where it meets the floor, or on the wall it hits
  // (fire on the wall where it lands; the top of a low prop counts as floor at the foot of it)
  // 2026-11-24 performance part 5: with ctx.near (game.js box grids: every box over a square, in list order) the cast reads the
  // boxes over its line and faceAt those over a square round the hit point (a box farther than faceAt's 6 cm fails its test anyway)
  function flameHit(ctx, d, range) { // where the flame meets a box (wallD; range = none) and that box's face there
    var o = ctx.origin, nr = ctx.near, cast = CombatRules.cast(o, d, range, nr ? nr(o.x, o.z, o.x + d.x * range, o.z + d.z * range) : ctx.boxes, [], 0), wallD = cast.dist;
    if (!(wallD < range)) return { wallD: wallD, box: cast.box || null, face: null };
    var hp = { x: o.x + d.x * wallD, y: o.y + d.y * wallD, z: o.z + d.z * wallD };
    return { wallD: wallD, box: cast.box || null, hp: hp, face: faceAt(hp, nr ? nr(hp.x - 0.1, hp.z - 0.1, hp.x + 0.1, hp.z + 0.1) : ctx.boxes) };
  }
  function flameFloor(ctx, d, cfg) {
    fireBy = ctx.by !== undefined ? ctx.by : 'player'; try { flameFloorIn(ctx, d, cfg); } finally { fireBy = null; }
  }
  function flameFloorIn(ctx, d, cfg) {
    var o = ctx.origin, F = CONFIG.fire, fh = flameHit(ctx, d, cfg.range), wallD = fh.wallD, dist = wallD;
    var flat = Math.sqrt(d.x * d.x + d.z * d.z) || 1;
    var floorD = floorDist(ctx, d); // aiming down: the flame reaches the floor first (2026-11-28: the floor you stand on, not 0 m)
    if (wallD < cfg.range && wallD < floorD) {
      var hp = fh.hp, face = fh.face, g = deckAt(hp.x - d.x / flat * 0.4, hp.z - d.z / flat * 0.4, hp.y); // wall heights from the floor at its foot
      if (face && face.ny === 0 && hp.y >= g + F.wallMinY) {
        var top = cfg.patchRadius * F.wallRadius * 0.6;
        addFire(hp.x, hp.z, cfg, { y: Math.min(hp.y, g + F.wallMaxY - top), nx: face.nx, nz: face.nz });
        if (hp.y < g + F.wallMinY + cfg.patchRadius) addFire(hp.x - d.x / flat * 0.4, hp.z - d.z / flat * 0.4, cfg, null, hp.y); // low on the wall: the floor at its foot too
        return;
      }
    }
    dist = Math.min(dist, floorD);
    var back = wallD < cfg.range && dist === wallD ? 0.4 : 0;
    var reach = Math.max(0, dist * flat - back);
    addFire(o.x + d.x / flat * reach, o.z + d.z / flat * reach, cfg, null, o.y + d.y * dist);
  }
  // 2026-11-17 Dragonspit Shells (R471, Laurent: "on pellet impact"): a very small fire where each pellet lands: an enemy
  // hit = the floor under it; else the floor, or a wall like the Torch's flame. Nothing within range = no fire. One patch
  // config per weapon range, kept, so pellets landing on top of each other renew one patch instead of stacking.
  var spitCfgs = {};
  function spitFire(ctx, cfg, d, h) {
    var k = cfg.spitFire, key = cfg.range + ':' + k.patchRadius, F = spitCfgs[key];
    if (!F) F = spitCfgs[key] = { fromWeapon: cfg /* 2026-11-26: quest Fire weapon kills */, family: 'fuel', range: cfg.range, patchRadius: k.patchRadius, patchDps: k.patchDps,
      patchTime: CONFIG.weapons.torch.patchTime * k.burnShare };
    var o = ctx.origin;
    if (h.target) { var c = CombatRules.centre(h.target); fireBy = 'player'; addFire(c.x, c.z, F, null, c.y); fireBy = null; return; }
    var floorD = floorDist(ctx, d);
    if (h.dist >= cfg.range && floorD >= cfg.range) return;
    flameFloor(ctx, d, F);
  }
  // Is the point / Astropod inside this fire? Floor patches: flat distance (Astropods near the floor only, game.js);
  // wall patches: 3D distance to the patch centre, any surface
  function inFire(f, x, y, z, extra) {
    var dx = x - f.x, dz = z - f.z, r = f.r + extra;
    if (f.surf === 'floor') { var B = CONFIG.fire.floorBand || [-0.5, 1.2]; return dx * dx + dz * dz < r * r && y >= f.y + B[0] && y <= f.y + B[1] + extra; } // 2026-11-29: at the patch's own floor height, not through a walkway
    var dy = y - f.y; return dx * dx + dy * dy + dz * dz < r * r;
  }
  function updateFires(dt, ctx) {
    var F = CONFIG.fire, o = ctx.origin;
    fireClock += dt;
    fires = fires.filter(function (f) {
      f.t += dt;
      if (f.t >= f.cfg.patchTime) { freeFire(f); return false; }
      var life = 1 - f.t / f.cfg.patchTime;
      // Visibility [Laurent: "make sure it doesn't negate visibility too much"]: dimmer when the eye is in or near it
      var ex = o.x - f.x, ey = o.y - (f.surf === 'wall' ? f.y : f.y + 0.3), ez = o.z - f.z, ed = Math.sqrt(ex * ex + ey * ey + ez * ez);
      var fade = ed < f.r * F.nearFadeRange ? F.nearFade + (1 - F.nearFade) * Math.max(0, ed / (f.r * F.nearFadeRange)) : 1;
      if (typeof FireModel !== 'undefined' && f.mesh.isGroup) FireModel.animate(f.mesh, fireClock, { life: life, fade: fade });
      else f.mesh.material.opacity = (0.25 + Math.random() * 0.2) * Math.min(1, life * 3) * fade;
      return true;
    });
    if (!fires.length) return;
    // Each Astropod takes the strongest fire it is in (patches don't add up)
    ctx.targets.forEach(function (t) {
      var p = t.pod, dps = 0, src = null, wall = false, c = t.spheres[0];
      if (!p) return;
      fires.forEach(function (f) {
        if (f.cfg.patchDps > dps && inFire(f, p.x, f.surf === 'floor' ? p.y : c.y, p.z, F.burnMargin)) { dps = f.cfg.patchDps; src = f.cfg; wall = f.surf === 'wall'; }
      });
      if (dps > 0) ctx.onHit(t, 'body', dps * dt, wall ? 'burnWall' : 'burn', src);
    });
  }
  // Fire areas for the Astropods' fear of fire and the player's burns: [{ x, y, z, r, surf, dps }]; id and life (1 fresh .. 0 out)
  // for the burning sound (2026-11-26, Sfx.fires)
  function fireZones() { return fires.map(function (f) { return { id: f.id, x: f.x, y: f.y, z: f.z, r: f.r, surf: f.surf, dps: f.cfg.patchDps || 0, life: Math.max(0, 1 - f.t / f.cfg.patchTime), by: f.by || null }; }); }

  // ---- One trigger pull (or one stream tick) ----
  // ---- Weapon Overhaul (R371 to R377): screen kick, full-auto climb, tracers and landings (CONFIG.gunFeel) ----
  function GF() { return CONFIG.gunFeel; }
  // A screen kick: a damped shake added to the camera in game.js render(); it is at full strength on the frame of the shot
  function addShake(id, scale) {
    var K = GF().shake[id]; if (!K) return;
    shakes.push({ t: 0, k: K, s: scale || 1, yaw: Math.random() < 0.5 ? -1 : 1, roll: Math.random() < 0.5 ? -1 : 1 });
    if (shakes.length > GF().shake.maxKicks) shakes.shift();
  }
  // The camera offset from the kicks running now: { pitch, yaw, roll rad, push m back along the view }. R377: x the
  // SCREEN KICK setting; less while aiming down sights
  function viewShake() {
    var o = { pitch: 0, yaw: 0, roll: 0, push: 0 }, S = GF().shake;
    var k = (typeof Settings !== 'undefined' && Settings.get('kick') != null ? Settings.get('kick') : 1) * (aimingNow ? S.aimScale : 1);
    if (!shakes.length || k <= 0) return o;
    shakes.forEach(function (sh) {
      var K = sh.k, env = Math.exp(-sh.t * K.decay) * sh.s, c = Math.cos(sh.t * K.freq * 2 * Math.PI);
      o.pitch += K.pitch * env * (0.55 + 0.45 * c); // snaps up, then wobbles back down
      o.yaw += K.yaw * env * c * sh.yaw;
      o.roll += K.roll * env * c * sh.roll;
      o.push += K.push * env * Math.max(0, c);
    });
    o.pitch *= k; o.yaw *= k; o.roll *= k; o.push *= k;
    return o;
  }
  // Where the muzzle is in the world this frame: the gun model's muzzle in the camera's space (the viewmodel hangs off the
  // camera), placed with the current view direction (the camera's own matrix is a frame old)
  // ---- 2026-11-28 (Laurent): the Furnace's napalm spray (src/anim/napalm-fx.js, CONFIG.napalm). Runs every frame so blobs in
  // flight finish when you stop or switch. heat (0..1) builds while it fires and cools after (the nozzle smokes, the pilot
  // glows hotter: animateModel). The eye light rides the middle of the stream while it burns.
  var heat = 0, napLight = null, napM = new THREE.Vector3(), napA = new THREE.Vector3(), napW = new THREE.Vector3();
  function napalmStep(s, cfg, mode, dt, ctx) {
    var FA = CONFIG.anim.furnace, on = !!cfg.napalm && flameT > 0 && mode === 'cone', ud = s.view.userData, mz = null, aim = null, wm = Infinity;
    heat = on ? Math.min(1, heat + dt / FA.heatUp) : Math.max(0, heat - dt / FA.heatDown);
    if (cfg.napalm && ud.model && ud.parts && ud.parts.muzzle) { s.view.updateMatrixWorld(true); mz = ud.parts.muzzle.getWorldPosition(napM); }
    if (on && mz && ctx.origin && ctx.dir) { // aim the stream from the nozzle at what the crosshair is on (a wall, the floor, or the cone's reach)
      var d = ctx.dir, o = ctx.origin, fh = flameHit(ctx, d, cfg.range), reach = Math.min(cfg.range, fh.wallD, floorDist(ctx, d));
      aim = napA.set(o.x + d.x * reach, o.y + d.y * reach, o.z + d.z * reach);
      if (fh.wallD < cfg.range && fh.wallD <= reach + 0.01) wm = mz.distanceTo(aim);
    }
    napLight = NapalmFX.update(dt, { firing: on, muzzle: mz, aim: aim, wallD: wm, floorY: ctx.feetY != null ? ctx.feetY : null, heat: heat });
    var N = CONFIG.napalm;
    if (napLight && N.lightAlong > 0) {
      napW.copy(napLight.pos); camera.worldToLocal(napW);
      flashLight.position.set(0, 0, -0.6).lerp(napW, N.lightAlong);
      flashLight.distance = Math.max(flashLight.distance, N.lightDistance); flashLight.color.setHex(N.lightColour);
      flashLight.intensity = Math.max(flashLight.intensity, N.lightIntensity * napLight.intensity);
    } else flashLight.position.set(0, 0, -0.6);
  }
  function muzzleFrom(s, ctx) {
    var o = ctx.origin, d = ctx.dir, ud = s.view.userData, lx = 0.12, ly = -0.12, lz = -0.5;
    if (ud.model && ud.parts && ud.parts.muzzle) {
      s.view.updateMatrixWorld(true); ud.parts.muzzle.getWorldPosition(tmpV); camera.worldToLocal(tmpV);
      lx = tmpV.x; ly = tmpV.y; lz = tmpV.z;
    }
    var rx = -d.z, rz = d.x, rl = Math.sqrt(rx * rx + rz * rz) || 1; rx /= rl; rz /= rl; // right = dir x up
    var ux = -rz * d.y, uy = rz * d.x - rx * d.z, uz = rx * d.y;                     // up = right x dir
    return { x: o.x + rx * lx + ux * ly - d.x * lz, y: o.y + uy * ly - d.y * lz, z: o.z + rz * lx + uz * ly - d.z * lz };
  }
  // 2026-11-21 (Laurent: "barrel for hip fire, eye for ADS"): the ray a round really flies along. Aimed: the eye, down the
  // screen centre (unchanged). From the hip: out of the gun model's muzzle, along the barrel (the muzzle part's -z), so sway,
  // bob and recoil move the shot. If a wall is between your eye and the muzzle (the barrel poked through it), the round
  // starts at that wall and lands on it. Returns ctx itself or a copy with origin and dir swapped (CONFIG.gunFeel.hipFromBarrel).
  var fwdV = new THREE.Vector3(), camQ = new THREE.Quaternion(); var lastCtx = null;
  function fireCtx(s, ctx) {
    var ud = s.view.userData;
    if (!GF().hipFromBarrel || ctx.aiming || !ud.model || !ud.parts || !ud.parts.muzzle) return ctx;
    var e = ctx.origin, d = ctx.dir, m = muzzleFrom(s, ctx);
    ud.parts.muzzle.getWorldQuaternion(camQ); fwdV.set(0, 0, -1).applyQuaternion(camQ);
    camera.getWorldQuaternion(camQ); fwdV.applyQuaternion(camQ.invert()); // barrel line in camera space, then on the current view (like muzzleFrom)
    var rx = -d.z, rz = d.x, rl = Math.sqrt(rx * rx + rz * rz) || 1; rx /= rl; rz /= rl;
    var ux = -rz * d.y, uy = rz * d.x - rx * d.z, uz = rx * d.y;
    var bx = rx * fwdV.x + ux * fwdV.y - d.x * fwdV.z, by = uy * fwdV.y - d.y * fwdV.z, bz = rz * fwdV.x + uz * fwdV.y - d.z * fwdV.z;
    var bl = Math.sqrt(bx * bx + by * by + bz * bz) || 1, bd = { x: bx / bl, y: by / bl, z: bz / bl };
    var vx = m.x - e.x, vy = m.y - e.y, vz = m.z - e.z, vl = Math.sqrt(vx * vx + vy * vy + vz * vz) || 1e-3;
    var blk = CombatRules.cast(e, { x: vx / vl, y: vy / vl, z: vz / vl }, vl, ctx.boxes, [], 0).dist;
    var o = m;
    if (blk < vl) { var t = Math.max(0, blk - 0.02) / vl; o = { x: e.x + vx * t, y: e.y + vy * t, z: e.z + vz * t }; bd = { x: vx / vl, y: vy / vl, z: vz / vl }; } // into that wall
    var c = {}; for (var k in ctx) c[k] = ctx[k];
    c.origin = o; c.dir = bd; c.eye = ctx; return c;
  }
  function boxNormal(b, p) {
    var best = 1e9, n = { x: 0, y: 1, z: 0 };
    [[p.x - b.minX, -1, 0, 0], [b.maxX - p.x, 1, 0, 0], [p.y - (b.minY || 0), 0, -1, 0], [b.maxY - p.y, 0, 1, 0], [p.z - b.minZ, 0, 0, -1], [b.maxZ - p.z, 0, 0, 1]]
      .forEach(function (f) { var v = Math.abs(f[0]); if (v < best) { best = v; n = { x: f[1], y: f[2], z: f[3] }; } });
    return n;
  }
  // One round's tracer and landing (BulletFX). h: the cast result; the deck under the player stops a round that
  // reaches it first (for the look only: the rules' hitscan has no floor)
  function fxShot(cfg, ctx, from, d, h, pellet) {
    var o = ctx.origin, dist = h.dist, kind = 'none', mat = null, n = null, feet = ctx.feetY || 0;
    if (h.target) { kind = h.target.pod ? 'pod' : h.target.pirate ? 'pirate' : 'surface'; mat = 'metal'; }
    else if (h.box && dist < cfg.range) { kind = 'surface'; mat = h.box.mat || 'wall'; }
    var plated = !!(h.target && h.target.pirate && typeof Pirates !== 'undefined' && Pirates.plated(h.target.pirate, h.part)); // 2026-11-18: its plate stops it: sparks, no blood
    if (!h.target && d.y < -1e-4) {
      var fd = (o.y - feet) / -d.y;
      // 2026-11-27 (Gargantuan Larva): a round going down past a walkway's edge into a sunk room (Depot's deck) lands on that room's floor, not in the air at your feet
      if (typeof LEVEL !== 'undefined' && LEVEL && LEVEL.sinks && LEVEL.sinks.length && typeof LevelGraph !== 'undefined') {
        var lowF = LevelGraph.floorAt(LEVEL, o.x + d.x * fd, o.z + d.z * fd), onPlat = LevelGraph.standAt(LEVEL, o.x + d.x * fd, o.z + d.z * fd);
        if (lowF < feet - 0.5 && onPlat < feet - 0.5) fd = (o.y - lowF) / -d.y;
      }
      if (fd < dist && fd < cfg.range) { dist = fd; kind = 'surface'; mat = 'deck'; n = { x: 0, y: 1, z: 0 }; }
    }
    var back = kind === 'surface' ? 0.01 : 0, end = { x: o.x + d.x * (dist - back), y: o.y + d.y * (dist - back), z: o.z + d.z * (dist - back) };
    if (kind === 'surface' && !n && h.box) n = boxNormal(h.box, end);
    if (kind === 'surface' && ctx.onImpact) ctx.onImpact(end, from, pellet);
    if (kind === 'surface' && cfg.nailStick && typeof NailFX !== 'undefined') NailFX.stick(end, d, n); // 2026-11-29 (Laurent): the Nail Gun's nails stay where they land, 20 to 30 s // 2026-11-23: a shot landing near a timid Astropod scares it
    if (typeof BulletFX === 'undefined') return;
    BulletFX.shot(from, end, { family: cfg.family, kind: kind, mat: mat, n: n, floor: feet, by: 'player', pellet: pellet,
      colour: cfg.tracerColour, width: cfg.tracerWidth, burst: cfg.burst, armour: plated, quiet: !!cfg.noHitSound, tint: cfg.plasmaFx }); // quiet: no landing sound (2026-11-19) // R401 ammo kinds: AP green, Razor grey, Frag bigger hits
  }

  // ---- 2026-11-21 new Plasma weapons: the Blaster's splash and the Pulse Cannon's blast ----
  // A fading plasma ball (Blaster splash) and a fading cone (Pulse Cannon), additive, in the bolt colour. Few at once.
  var pops = [], blastCone = null, upV = new THREE.Vector3(0, 1, 0), dirV = new THREE.Vector3();
  function popAt(p, radius, colour) {
    var P = null;
    for (var i = 0; i < pops.length; i++) if (pops[i].t <= 0) { P = pops[i]; break; }
    if (!P) {
      if (pops.length >= 6) P = pops[0];
      else { P = { t: 0, mesh: new THREE.Mesh(new THREE.SphereGeometry(1, 12, 8), new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending })) }; scene.add(P.mesh); pops.push(P); }
    }
    P.t = P.life = 0.24; P.r = radius; P.mesh.position.set(p.x, p.y, p.z); P.mesh.material.color.setHex(colour); P.mesh.visible = true;
  }
  function updatePops(dt) {
    pops.forEach(function (P) {
      if (P.t <= 0) return;
      P.t -= dt; if (P.t <= 0) { P.mesh.visible = false; return; }
      var u = 1 - P.t / P.life; P.mesh.scale.setScalar(P.r * (0.25 + 0.75 * Math.sqrt(u))); P.mesh.material.opacity = 0.4 * (1 - u);
    });
    if (blastCone && blastCone.t > 0) {
      blastCone.t -= dt; var k = Math.max(0, blastCone.t / blastCone.life);
      blastCone.mesh.visible = k > 0; blastCone.mesh.material.opacity = 0.32 * k;
    }
  }
  // Blaster (Laurent: "a slight explosive aoe that spreads the damage around the impact area"): every target within the radius
  // of p, with nothing solid between p and it, takes the splash: full at p, down to edge x at the rim
  function splashAt(ctx, cfg, p, colour, d) {
    var S = cfg.splash; if (!S) return;
    popAt(p, S.radius * 0.4, colour); // a slight blast: the ball is smaller than the reach
    if (typeof BulletFX !== 'undefined') BulletFX.impact({ x: p.x, y: p.y, z: p.z, kind: 'surface', mat: 'metal', d: d, family: 'plasma', floor: ctx.feetY || 0, quiet: true, tint: cfg.plasmaFx, burst: { count: 2.5, speed: 1.6, size: 1.6 } });
    ctx.targets.forEach(function (t) {
      var best = Infinity;
      (t.spheres || []).forEach(function (sp) {
        var dx = sp.x - p.x, dy = sp.y - p.y, dz = sp.z - p.z, dl = Math.sqrt(dx * dx + dy * dy + dz * dz), reach = Math.max(0, dl - (sp.r || 0));
        if (reach > S.radius || reach >= best) return;
        if (dl > 0.05 && CombatRules.cast(p, { x: dx / dl, y: dy / dl, z: dz / dl }, dl, ctx.boxes, [], 0).dist < dl - (sp.r || 0) - 0.05) return; // a wall in between
        best = reach;
      });
      if (best <= S.radius) ctx.onHit(t, 'body', S.damage * (1 - (1 - S.edge) * best / S.radius), 'chain', cfg);
    });
  }
  // Pulse Cannon (Laurent: "hits in a wide circular aoe instead of pellets, pushes back opponents hit"): every target in the
  // cone (a circle round the aim) with a clear line, damage falling with distance to falloffMin, each one pushed back
  function blastShot(s, ctx, cfg, from, fx) {
    var o = ctx.origin, d = ctx.dir, col = cfg.tracerColour !== undefined ? cfg.tracerColour : 0x8fe0ff;
    if (!blastCone) {
      var g = new THREE.CylinderGeometry(1, 0.04, 1, 20, 1, true); g.translate(0, 0.5, 0); g.rotateX(-Math.PI / 2); // apex at the origin, opening toward -z (forward once it looks down the shot)
      blastCone = { t: 0, life: 0.2, mesh: new THREE.Mesh(g, new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending })) };
      blastCone.mesh.visible = false; scene.add(blastCone.mesh);
    }
    var R = Math.tan(cfg.coneAngle / 2 * Math.PI / 180) * cfg.range, wallD = CombatRules.cast(o, d, cfg.range, ctx.boxes, [], 0).dist, len = Math.max(0.5, wallD);
    var m = blastCone.mesh; m.position.set(from.x, from.y, from.z); m.lookAt(from.x - d.x, from.y - d.y, from.z - d.z);
    m.scale.set(R * len / cfg.range, R * len / cfg.range, len); m.material.color.setHex(col); blastCone.t = blastCone.life; m.visible = true;
    if (ctx.passRay) ctx.passRay(o, d, wallD, 'round'); // Moths on the line
    CombatRules.coneTargets(o, d, cfg.range, cfg.coneAngle, ctx.boxes, ctx.targets).forEach(function (h) {
      var k = 1 + ((cfg.blastMin === undefined ? 1 : cfg.blastMin) - 1) * Math.min(1, h.dist / cfg.range), c = CombatRules.centre(h.t);
      var killed = ctx.onHit(h.t, 'body', cfg.bodyDamage * k, 'gun', cfg);
      if (!killed && ctx.shove) ctx.shove(h.t, cfg.push * (0.5 + 0.5 * k)); // pushed back, harder up close
      popAt(c, 0.35, col);
    });
  }

  function shoot(s, ctx, charged) {
    var shockPool = function (pd, first) { // every Astropod on the floor touching this puddle takes a body hit; a bolt arcs to each
      var wc = cfg || s.cfg, from = first ? CombatRules.centre(first) : { x: pd.x, y: pd.depth || 0.1, z: pd.z }; // shallow water: from its surface
      var pools = ctx.waterJoined ? ctx.waterJoined(pd) : [pd], wf = wc.waterFactor != null ? wc.waterFactor : 1; // 2026-11-29 (R2014): through open doors to joined rooms of water
      if (ctx.waterPlayer) ctx.waterPlayer(pools, wc.bodyDamage * wf); // R576, R2013: the water shocks you too if you are in it (wading, swimming or diving)
      pools.forEach(function (pp) { ctx.waterTargets(pp).forEach(function (t) {
        if (t === first || shocked.indexOf(t) >= 0) return;
        var c = CombatRules.centre(t);
        tracer({ x: from.x, y: from.y + 0.05, z: from.z }, c.x, c.y, c.z, pc, 0.2);
        ctx.onHit(t, 'body', wc.bodyDamage * wf, 'chain', wc);
        shocked.push(t);
      }); });
    }, shocked = [], pc = 0x8fe0ff;
    var eyeCtx = ctx; ctx = fireCtx(s, ctx); // hip fire: from the barrel (eyeCtx keeps the view for placing the muzzle)
    // R396 to R401: the round fired (s.state.shotKind, set by CombatRules.fire) changes this shot's numbers and look
    var cfg = s.state.shotKind ? CombatRules.ammoCfg(s.cfg, s.state.shotKind) : s.cfg, mode = cfg.fireMode, o = ctx.origin;
    // 2026-11-29 (Laurent): the Cutting Torch and Plasma Welder under the water: a much shorter flame (CONFIG.swim.flames)
    var SF = CONFIG.swim && CONFIG.swim.flames;
    flameLen = 0;
    if (SF && mode === 'stream' && SF.ids.indexOf(s.id) >= 0 && ctx.waterHere && ctx.waterHere(o)) { cfg = Object.assign({}, cfg, { range: cfg.range * SF.rangeMul }); flameLen = cfg.range; }
    pc = cfg.tracerColour !== undefined ? cfg.tracerColour : 0x8fe0ff; // 2026-11-21: plasma bolts, chains and marks in the loaded Charge's colour (blue regular)
    var M = s.mods, rm = AttachRules.recoil(CONFIG.attachments, M, !!ctx.aiming); // 2026-11-21: attachments: recoil of every kick, shake and gun motion
    rm = CombatRules.crouchRecoil(rm, ctx.move && ctx.move.crouch, GF().crouch, CONFIG.attachments.recoilFloor); // 2026-11-28 (recoil review 5): crouched, x0.75
    rm *= (GF().recoilScale || 1) * (ctx.recoilMul == null ? 1 : ctx.recoilMul); // 2026-11-29 (Laurent): all guns kick harder; the Precision stat takes a share off (after the floor)
    if (M.slugRangeMul !== 1 && cfg.ammoKind === 'slug') { // Choke: a Slug flies further (the Slug's range and falloff x the Choke's)
      cfg = Object.assign({}, cfg, { range: cfg.range * M.slugRangeMul, falloffStart: cfg.falloffStart * M.slugRangeMul, falloffEnd: cfg.falloffEnd * M.slugRangeMul });
    }
    // 2026-11-16: Ballistic rounds go through glass windows and shatter them (Glass); other shots stop at the glass
    var thruGlass = typeof Glass !== 'undefined' && Glass.passes(cfg.family) && ctx.glassRay;
    if (thruGlass) { var gc = {}; for (var gk in ctx) gc[gk] = ctx[gk]; gc.boxes = Glass.shotClear(ctx.boxes); ctx = gc;
      var nr0 = gc.near; gc.near = nr0 ? function (x0, z0, x1, z1) { return nr0(x0, z0, x1, z1, true); } : null; } // part 5: near's boxes cleared of glass the same way (game.js pirateShotNear thru)
    function glassHit(d, dist) { if (thruGlass) ctx.glassRay(o, d, dist); if (ctx.passRay) ctx.passRay(o, d, dist, 'round'); } // Moth M3: rounds kill every Moth on their path and fly on (R551)
    var spread = CombatRules.coneDeg(cfg, !!ctx.aiming, bloomAdd, ctx.move, GF().bloom, ctx.spreadMul, M.aimBloomMul); // + the Bracer Stock (2026-11-29) // 2026-11-28 (recoil review 1): + firing bloom + moving
    if (CombatRules.blooms(cfg)) bloomAdd = CombatRules.bloomShot(bloomAdd, GF().bloom, cfg); // this shot widens the next one
    var stream = mode === 'stream' || mode === 'cone';
    var noiseKey = charged ? cfg.chargedNoise : cfg.noise;
    if (!stream) ctx.onNoise('gunshot', CONFIG.noise[noiseKey]);
    else if (streamNoiseT <= 0) { ctx.onNoise('gunshot', CONFIG.noise[noiseKey]); streamNoiseT = CONFIG.noise.streamNoiseEvery; }
    if (M.shotVol < 1) Sfx.quiet(M.shotVol); // the Silencer (2026-11-21): the shot at 0.001 % of its volume
    Sfx.shot(charged ? 'coilCharged' : M.sound || cfg.shotAs || s.id); // a Suppressor sounds like the Whisper; the Hydra: the gun its loaded type fires as
    var kp = (charged ? cfg.chargedRecoil : cfg.recoilPitch) * rm, yk = cfg.recoilYaw * rm, CL = GF().climb[s.id];
    if (!stream) {
      // R373: rounds in a row (full auto) climb further and wander, leaning one way that flips now and then
      streak = feelT - lastShotT < (CL ? CL.window : 0.25) ? streak + 1 : 0; lastShotT = feelT;
      if (CL) {
        if (s.state.select === 'auto' && CL.autoScale) kp *= CL.autoScale;
        kp *= Math.min(CL.maxGrow, 1 + CL.pitchGrow * streak); yk *= 1 + CL.yawGrow * streak;
        if (Math.random() < CL.flip) wanderSign = -wanderSign;
        yawNow += CL.wander * wanderSign * Math.min(1, streak / 6) * (streak > 0 && M.climbMul ? M.climbMul : 1);
      }
      if (streak > 0 && M.climbMul && M.climbMul !== 1) { kp *= M.climbMul; yk *= M.climbMul; } // 2026-11-29: the Stub Grip: every round after the first in a string climbs less; the first kicks the same
      var SK = GF().shake[s.id];
      addShake(s.id, (charged && SK && SK.charged ? SK.charged : 1) * (cfg.shakeScale || 1) * rm * (cfg.animKick == null ? 1 : cfg.animKick)); // R371: the screen jerks on this frame (R400: x Frag recoil; the Hydra: x its type's kick)
    } else if (flameT <= 0) { addShake(s.id, cfg.animKick == null ? 1 : cfg.animKick); ignitePop = 0.15; } // R374: a tiny jerk and a light pop as the flame first lights
    kick += kp; kickNow += kp; yawNow += (Math.random() * 2 - 1) * yk;
    var from = ctx.eye ? ctx.origin : muzzleFrom(s, eyeCtx), fx = typeof BulletFX !== 'undefined';
    if (!stream) flashT = 0.05;
    if (s.view.userData.va) ViewAnim.kick(s.view, (charged ? cfg.chargedKick || 3 : 1) * rm * (cfg.animKick == null ? 1 : cfg.animKick)); // gun recoil (guns with CONFIG.anim.viewmodel.recoil); the Hydra: x its type's kick
    if (!stream && s.view.userData.fx && M.flash !== 'none') MuzzleFX.fire(s.view, charged ? 2 : 1, M.flash === 'small' ? CONFIG.attachments.smallFlash : M.flash === 'big' ? CONFIG.attachments.bigFlash : null, cfg.plasmaFx); // Round 48 muzzle flash; a Flash Hider shows none, a Suppressor a small one

    function point(d, dist) { return { x: o.x + d.x * dist, y: o.y + d.y * dist, z: o.z + d.z * dist }; }
    function wallMark(d, dist, colour) {
      if (dist >= cfg.range) return;
      impact(o.x + d.x * (dist - 0.03), o.y + d.y * (dist - 0.03), o.z + d.z * (dist - 0.03), colour);
    }

    if (mode === 'cone') {
      flameT = 0.12;
      CombatRules.coneTargets(o, ctx.dir, cfg.range, cfg.coneAngle, ctx.boxes, ctx.targets).forEach(function (h) {
        ctx.onHit(h.t, 'body', cfg.bodyDamage, 'stream', cfg);
        if (h.t.pod) addFire(h.t.pod.x, h.t.pod.z, cfg, null, h.t.pod.y);
      });
      flameFloor(ctx, ctx.dir, cfg);
      return;
    }

    if (mode === 'blast') { blastShot(s, ctx, cfg, from, fx); return; } // 2026-11-21 Pulse Cannon

    if (mode === 'pellets') {
      var tally = [], np = cfg.shotCost > 1 ? Math.round(cfg.pellets * (s.state.lastCost || cfg.shotCost) / cfg.shotCost) : cfg.pellets; // one shell left: half the pellets
      for (var i = 0; i < np; i++) {
        var pd = CombatRules.spreadDir(ctx.dir, spread, Math.random(), Math.random(), cfg.spreadFlat);
        var ph = CombatRules.castSoft(o, pd, cfg.range, ctx.boxes, ctx.targets, 0, 0, bullet(cfg)), pp = point(pd, ph.dist); // 2026-12-03: each pellet rolls Prop Armour
        struck(ctx, ph);
        glassHit(pd, ph.dist);
        passPuffs(o, pd, ph, cfg, ctx);
        if (cfg.spitFire) spitFire(ctx, cfg, pd, ph);
        if (fx) fxShot(cfg, ctx, from, pd, ph, np > 1 && !cfg.twin); else tracer(o, pp.x, pp.y, pp.z, 0xffe6b0, 0.04); // a Slug draws as a full round; the Raptor's two bullets too (2026-11-29, cfg.twin)
        if (ph.target) {
          var e = tally.filter(function (x) { return x.t === ph.target; })[0];
          if (!e) { e = { t: ph.target, dmg: 0, n: 0, head: false }; tally.push(e); }
          e.dmg += CombatRules.gunDamage(cfg, ph.part, ph.dist); e.n++; e.head = e.head || ph.part === 'head';
          if (!fx) impact(pp.x, pp.y, pp.z, ph.part === 'head' ? 0xffb0a0 : 0xd0c080);
        } else if (!fx) wallMark(pd, ph.dist, 0xffe0a0);
      }
      tally.forEach(function (e) {
        var killed = ctx.onHit(e.t, e.head ? 'head' : 'body', e.dmg, 'gun', cfg);
        if (!killed && e.n >= cfg.shoveMinPellets) ctx.shove(e.t);
      });
      return;
    }

    var d = CombatRules.spreadDir(ctx.dir, spread, Math.random(), Math.random());

    if (charged) { // Coil Rifle charged shot: pierces every Astropod in line
      // Quantum (R1086, R1087): the charged shot goes through up to 2 walls too; stopAt: the box that stops it (or nothing, full range)
      var stopAt = cfg.pierceAll ? CombatRules.castThrough(o, d, cfg.range, ctx.boxes, [], 0, cfg.pierceWalls, cfg.pierceSoft, bullet(cfg)) : CombatRules.castSoft(o, d, cfg.range, ctx.boxes, [], 0, 0, bullet(cfg)); // 2026-12-03: Prop Armour
      var wallD = stopAt.dist, end = point(d, wallD);
      struck(ctx, stopAt);
      var all = CombatRules.castAll(o, d, wallD, [], ctx.targets);
      if (ctx.passRay) ctx.passRay(o, d, wallD, 'round'); // Moth M3
      if (fx) fxShot(cfg, ctx, from, d, stopAt, false); else tracer(o, end.x, end.y, end.z, pc, 0.18);
      all.forEach(function (h) {
        var p = point(d, h.dist);
        if (fx) BulletFX.impact({ x: p.x, y: p.y, z: p.z, kind: h.target.pod ? 'pod' : h.target.pirate ? 'pirate' : 'surface', mat: 'metal', d: d, family: 'plasma', floor: ctx.feetY || 0, quiet: !!cfg.noHitSound, tint: cfg.plasmaFx });
        else impact(p.x, p.y, p.z, pc);
        ctx.onHit(h.target, h.part, cfg.chargedDamage, 'gun', cfg);
      });
      if (!fx) wallMark(d, wallD, pc);
      return;
    }

    if (mode === 'stream') { // passes through every Astropod in line
      flameT = 0.12;
      if (ctx.passRay) ctx.passRay(o, d, CombatRules.cast(o, d, cfg.range, ctx.boxes, [], 0).dist, 'fire'); // Moth M3: the flame burns every Moth in it
      CombatRules.castAll(o, d, cfg.range, ctx.boxes, ctx.targets).forEach(function (sh) {
        ctx.onHit(sh.target, sh.part, CombatRules.gunDamage(cfg, sh.part, sh.dist), 'stream', cfg);
        if (sh.target.pod) addFire(sh.target.pod.x, sh.target.pod.z, cfg, null, sh.target.pod.y);
      });
      flameFloor(ctx, d, cfg);
      return;
    }
    var ba = mode === 'flare' ? null : bullet(cfg); // 2026-12-03: Prop Armour rolls (a flare is not a bullet)
    var h = cfg.pierceAll ? CombatRules.castThrough(o, d, cfg.range, ctx.boxes, ctx.targets, 0, cfg.pierceWalls, cfg.pierceSoft, ba) // Quantum (R1086, R1087): through up to 2 walls
      : CombatRules.castSoft(o, d, cfg.range, ctx.boxes, ctx.targets, 0, cfg.pierceSoft || 0, ba), hp = point(d, h.dist); // Ionized: soft boxes passed; every bullet: Prop Armour
    struck(ctx, h);
    glassHit(d, h.dist);
    passPuffs(o, d, h, cfg, ctx);
    // Arc Pistol (2026-11-12): a shot that lands in a puddle before anything else shocks the whole puddle
    var shockPuddle = null;
    if (cfg.waterShock && ctx.waterHere) shockPuddle = ctx.waterHere(o); // 2026-11-29 (R2017): fired under the water, the shock is in that water whatever it hits
    if (cfg.waterShock && !shockPuddle && !h.target && ctx.waterRay) { var wr = ctx.waterRay(o, d, h.dist); if (wr) { shockPuddle = wr.puddle; h = { dist: wr.dist, target: null, part: null }; hp = point(d, h.dist); } }
    var colour = cfg.family === 'plasma' ? pc : mode === 'flare' ? (cfg.flareLight !== undefined ? cfg.flareLight : cfg.light ? cfg.light.colour : 0xff6040) : cfg.family === 'fuel' ? 0xff6040 : 0xffe6b0; // 2026-11-21: a flare's trail in its colour
    // 2026-11-12 (Laurent: "Yes, stick to floor"): a flare that reaches the floor before a wall or an Astropod sticks there
    // 2026-11-29 (Laurent: the Flare Pistol fires in the water): fired over or in deep water, the floor is the pool's bottom; a muzzle
    // under the floor plane never sticks a flare behind you
    var fdp = mode === 'flare' && typeof SwimRules !== 'undefined' && LEVEL && LEVEL.hazards ? SwimRules.deepFloor(LEVEL.hazards, o.x, o.z) : null;
    var ffy = fdp ? fdp.floorY + CONFIG.fire.flareFloorY : CONFIG.fire.flareFloorY;
    if (mode === 'flare' && d.y < 0 && o.y > ffy) {
      var fd = (o.y - ffy) / -d.y;
      if (fd < h.dist && fd < cfg.range) { var fpt = point(d, fd); tracer(o, fpt.x, ffy, fpt.z, colour, 0.05); addFlare(fpt.x, ffy, fpt.z, null, cfg); if (flares.length) flares[flares.length - 1].floor = true; return; } // floor: it may fall into deep water (2026-11-29)
    }
    var bfx = fx && mode !== 'flare' && !shockPuddle; // R371: tracer and landing for every Ballistic and Plasma round
    if (bfx) fxShot(cfg, ctx, from, d, h, false);
    else if (cfg.family !== 'ballistic' || mode !== 'semi' || spread > 0) tracer(o, hp.x, hp.y, hp.z, colour, 0.05);
    if (h.target) {
      if (!bfx) impact(hp.x, hp.y, hp.z, h.part === 'head' ? 0xffb0a0 : 0xd0c080);
      ctx.onHit(h.target, h.part, CombatRules.gunDamage(cfg, h.part, h.dist), 'gun', cfg);
      shocked.push(h.target);
      if (cfg.waterShock && ctx.waterOf) { var wp = ctx.waterOf(h.target); if (wp) shockPuddle = wp; }
      if (shockPuddle) shockPool(shockPuddle, h.target);
      if (cfg.chainCount) { // Arc Pistol: jump to nearby Astropods
        var from = CombatRules.centre(h.target);
        CombatRules.chainTargets(h.target, ctx.targets, cfg.chainRadius, cfg.chainCount).filter(function (t) { return shocked.indexOf(t) < 0; }).forEach(function (t) {
          var c = CombatRules.centre(t);
          tracer({ x: from.x, y: from.y + 0.12, z: from.z }, c.x, c.y, c.z, pc, 0.15);
          ctx.onHit(t, 'body', cfg.bodyDamage * cfg.chainFactor, 'chain', cfg);
          from = c;
        });
      }
      if (mode === 'flare') addFlare(hp.x, hp.y, hp.z, h.target.pod, cfg);
    } else if (shockPuddle) {
      impact(hp.x, hp.y, hp.z, pc); shockPool(shockPuddle, null);
    } else {
      if (!bfx) wallMark(d, h.dist, colour);
      if (mode === 'flare' && h.dist < cfg.range) addFlare(o.x + d.x * (h.dist - 0.1), o.y + d.y * (h.dist - 0.1), o.z + d.z * (h.dist - 0.1), null, cfg);
    }
    if (cfg.splash && h.dist < cfg.range) splashAt(ctx, cfg, point(d, Math.max(0, h.dist - 0.08)), pc, d); // 2026-11-21 Blaster
  }

  // ---- Melee weapons (Laurent's Chivalry-style rework) ----
  // Primary (left click / F): 'single' (Shiv stab, Axe and Hammer overhead swings): one target in front, damage lands
  // at the end of the strike. Secondary (right click): 'cleave' (Shiv slash left to right, Axe sweep right to left, then
  // alternating while chained, R76 / R84): every Astropod
  // the blade passes, measured against the view so turning the mouse drags the arc; or 'charge' (Hammer): hold to
  // charge, release for an area smash. Timing and pose tables: CONFIG.weapons.<id>.primary / .secondary.
  // atk: { slot, def, t, k (time scale), weak, from (pose at the phase start), phase, impacted, hit: [ids],
  //        ready, hit (the poses; a right-to-left cleave has them mirrored), whooshed,
  //        charge only: held, released, tr (time since release); cleave only: dir (1 = L to R, -1 = R to L), last, start, acc, lo, hi, trail }
  function SC() { return typeof Stamina !== 'undefined' && Stamina.cfg ? Stamina.cfg() : CONFIG.stamina; } // 2026-11-29: with the Endurance side effects (R1977)
  // Switching weapons (or a new run) drops the attack in progress; its trail fades out
  function cancelAttack() {
    if (atk && atk.trail && atk.trail.fade < 0) atk.trail.fade = CONFIG.meleeView.trail.fade;
    atk = null; curPose = null; buffered = null; bareBuffered = false; lastSweep = null;
    if (preview) preview.mesh.visible = false;
    if (offT >= 0) { offT = -1; if (bareHit && bareHit.off) bareHit = null; } // the off-hand Shiv goes away at once
    if (offRig) OffhandShiv.place(offRig, -1);
    if (fistT >= 0) { fistT = -1; if (bareHit && bareHit.fist) bareHit = null; } // a punch in progress goes away too
    if (fistRigs) Fists.place(fistRigs, -1);
  }
  // chained: the attack comes from the input buffer or a held button (R76: a continuous sweep)
  function startAttack(s, slot, ctx, chained) {
    var cfg = s.cfg, def = cfg[slot];
    Stamina.spend(Stamina.cost(s.id, cfg, slot)); // pay first: if this empties the bar the attack is already weak and slow
    var weak = Stamina.empty();
    var sfx = CONFIG.stats && CONFIG.stats.fx, rk = sfx && (sfx.heavy || []).indexOf(s.id) >= 0 ? sfx.heavyRecoverMul : 1; // 2026-11-29: Strength (R1978)
    atk = { slot: slot, def: def, t: 0, k: StaminaRules.meleeTime(SC(), 1, weak), rk: rk, weak: weak, from: (curPose || cfg.view.idle).slice(),
      phase: def.type === 'charge' ? 'hold' : 'windup', impacted: false, hit: [], held: 0, released: false, tr: 0, last: null, trail: null,
      ready: def.ready, hitPose: def.hit, dir: 1, whooshed: false, chained: !!chained, struck: null, noised: false };
    if (def.type === 'cleave') {
      atk.dir = MeleeRules.cleaveDir(def, lastSweep, clock, chained);
      if (atk.dir === -1) { var mp = MeleeRules.mirrorCleave(def); atk.ready = mp.ready; atk.hitPose = mp.hit; }
    }
    lastSweep = null; // any attack ends the chain; a cleave sets it again when it ends
    if (def.type === 'charge') Sfx.chargeStart('hammer');
  }
  // R81: the swing whoosh at the start of a strike: a sound, and a slight noise for Astropod hearing
  function fistMat(t, part) { // 2026-11-27: which punch a fist hit plays: metal on a Pirate's worn plate (body) or helmet (head)
    var p = t && t.pirate; if (!p) return 'flesh';
    if (part === 'head') return p.helmetId ? 'metal' : 'flesh';
    return window.Pirates && Pirates.plated && Pirates.plated(p, part) ? 'metal' : 'flesh';
  }
  function whoosh(cfg, def, ctx, silent) { // silent (fists): only the noise Astropods hear; the whiff plays on a miss instead
    var w = MeleeRules.whoosh(cfg, def, CONFIG.melee);
    if (!silent) Sfx.whoosh(w.sound);
    if (w.radius > 0) ctx.onNoise('whoosh', w.radius);
    lastWhoosh = { sound: w.sound, radius: w.radius, time: clock };
  }

  // The pose a phase heads for, and how it eases
  function phaseTarget(cfg, def, phase) {
    if (phase === 'windup' || phase === 'hold') return { to: atk.ready, ease: phase === 'hold' ? 'out' : 'inout' };
    if (phase === 'strike') return { to: atk.hitPose, ease: def.type === 'cleave' ? 'linear' : 'in' };
    return { to: cfg.view.idle, ease: 'inout' };
  }

  // R83: the view's yaw and pitch (for the obstacle rays)
  function viewYaw(ctx) { return Math.atan2(-ctx.dir.x, -ctx.dir.z); }
  function viewPitch(ctx) { return Math.asin(Math.max(-1, Math.min(1, ctx.dir.y))); }
  // R83: the blade or head met an obstacle: its sound and a mark where it struck. d: the ray's direction
  function struckObstacle(ob, ctx, d, fist) {
    if (!(fist && Sfx.punch && Sfx.punch('metal'))) Sfx.clang(ob.mat); // 2026-11-27: a fist on a wall, door or prop: the metal punch
    var o = ctx.origin, t = ob.dist - 0.03;
    impact(o.x + d.x * t, o.y + d.y * t, o.z + d.z * t, 0xc8c8c8);
  }
  // R83: forward attacks (stab, overhead, bare): an obstacle along the attack, or null (looked for only on a miss)
  function forwardStrike(ctx, reach, ups, fist) {
    var ob = MeleeRules.forwardObstacle(ctx.origin, viewYaw(ctx), viewPitch(ctx), reach, ctx.boxes, ups || CONFIG.melee.obstacleRays);
    if (ob) struckObstacle(ob, ctx, MeleeRules.dirOf(viewYaw(ctx), viewPitch(ctx) + ob.up * Math.PI / 180), fist);
    return ob;
  }

  // Single target in front: the existing melee ray (nearest Astropod within reach, head/body rules).
  // R83: the impact noise only if it hit an Astropod, or a wall, prop or door within reach (not the floor).
  function singleImpact(s, ctx) {
    var cfg = s.cfg, mh = CombatRules.cast(ctx.origin, ctx.dir, cfg.reach, ctx.boxes, ctx.targets, CONFIG.melee.hitTolerance), dmg = 0, ob = null;
    if (ctx.swing) ctx.swing(ctx.origin, viewYaw(ctx), cfg.reach, CONFIG.moths.rules.game.stabArc); // Moth M3: a strike kills the Moths in front (R539)
    if (mh.target) {
      dmg = StaminaRules.meleeDamage(SC(), CombatRules.meleeDamage(cfg, mh.part), atk.weak);
      ctx.onHit(mh.target, mh.part, dmg, 'melee', cfg);
    } else ob = forwardStrike(ctx, cfg.reach, atk.def.obstacleRays);
    if (mh.target || ob) meleeFeel(s, mh.target ? 'flesh' : 'hard');
    var loud = MeleeRules.impactNoise(atk.def, mh.target ? 1 : 0, ob), radius = CONFIG.noise[cfg.noise || 'melee'];
    if (loud) ctx.onNoise('melee', radius);
    if (atk.def.kick) { kickNow -= atk.def.kick; dip += atk.def.kick; }
    lastImpact = { attack: s.id + '.' + atk.slot, damage: dmg, part: mh.target ? mh.part : null, hits: mh.target ? [mh.target.id] : [],
      obstacle: ob ? ob.mat : null, noise: loud ? radius : 0, time: clock };
  }

  // Cleave: the blade at fraction f of the strike. Hits every Astropod it passed since last frame (once each, body hits)
  function cleaveStep(s, ctx, f) {
    var cfg = s.cfg, def = atk.def, view = Math.atan2(-ctx.dir.x, -ctx.dir.z), blade = view + MeleeRules.bladeOffset(def.arc, f, atk.dir);
    if (atk.last === null) {
      atk.last = atk.start = view + MeleeRules.bladeOffset(def.arc, 0, atk.dir); atk.acc = atk.lo = atk.hi = 0; // the arc starts at its first end
      atk.trail = newTrail(cfg.reach);
      lastImpact = { attack: s.id + '.' + atk.slot, dir: atk.dir, damage: StaminaRules.meleeDamage(SC(), def.bodyDamage, atk.weak), hits: [], hitAt: [],
        obstacle: null, noise: 0, time: clock };
      if (!atk.whooshed) { atk.whooshed = true; whoosh(cfg, def, ctx); }
    }
    var dmg = StaminaRules.meleeDamage(SC(), def.bodyDamage, atk.weak);
    if (ctx.swing) ctx.swing(ctx.origin, (atk.last + blade) / 2, cfg.reach, Math.abs(blade - atk.last) * 180 / Math.PI + CONFIG.moths.rules.game.cleavePad); // Moth M3: the blade sweeps Moths (R539)
    var near = CombatRules.sweepHits(ctx.origin, atk.last, blade, cfg.reach, ctx.targets.filter(function (t) { return atk.hit.indexOf(t.id) < 0; }));
    near.forEach(function (h) {
      var c = CombatRules.centre(h.target), dx = c.x - ctx.origin.x, dy = c.y - ctx.origin.y, dz = c.z - ctx.origin.z, d = Math.sqrt(dx * dx + dy * dy + dz * dz) || 1;
      var wall = CombatRules.cast(ctx.origin, { x: dx / d, y: dy / d, z: dz / d }, d, ctx.boxes, [], 0).dist;
      if (wall < d - 0.7) return; // a wall in the way
      atk.hit.push(h.target.id); lastImpact.hits.push(h.target.id); lastImpact.hitAt.push(+f.toFixed(3)); // hitAt: strike fraction
      ctx.onHit(h.target, 'body', dmg, 'melee', cfg); // a sideways swing can't aim for heads: always a body hit
      meleeFeel(s, 'flesh');
    });
    // R83: the blade meeting a wall, prop or door anywhere along the arc it swept this frame (clang once per cleave);
    // the impact noise comes at the first contact, with an Astropod or an obstacle, and never on a clean miss
    if (!atk.struck) {
      var pitch = viewPitch(ctx), ob = MeleeRules.arcObstacle(ctx.origin, atk.last, blade, pitch, cfg.reach, ctx.boxes, CONFIG.melee.obstacleStep);
      if (ob) { atk.struck = ob; lastImpact.obstacle = ob.mat; lastImpact.obstacleAt = +f.toFixed(3); struckObstacle(ob, ctx, MeleeRules.dirOf(ob.yaw, pitch)); meleeFeel(s, 'hard'); }
    }
    if (!atk.noised && MeleeRules.impactNoise(def, atk.hit.length, atk.struck)) {
      atk.noised = true; lastImpact.noise = CONFIG.noise[def.noise];
      ctx.onNoise('melee', CONFIG.noise[def.noise]);
    }
    atk.acc += CombatRules.wrapAngle(blade - atk.last);
    atk.lo = Math.min(atk.lo, atk.acc); atk.hi = Math.max(atk.hi, atk.acc);
    atk.last = blade;
    var tr = atk.trail;
    tr.x = ctx.origin.x; tr.y = ctx.origin.y - CONFIG.meleeView.trail.drop; tr.z = ctx.origin.z;
    tr.start = atk.start; tr.lo = atk.lo; tr.hi = atk.hi; tr.cur = atk.acc; tr.dirty = true;
  }

  // Hammer charged blow: area smash on the floor `ahead` m in front of you
  function smashPoint(ctx, def) {
    var fl = Math.sqrt(ctx.dir.x * ctx.dir.x + ctx.dir.z * ctx.dir.z) || 1;
    return { x: ctx.origin.x + ctx.dir.x / fl * def.ahead, z: ctx.origin.z + ctx.dir.z / fl * def.ahead };
  }
  function chargeImpact(s, ctx) {
    var cfg = s.cfg, def = atk.def, b = MeleeRules.chargeBlow(def, atk.held), p = smashPoint(ctx, def);
    var dmg = StaminaRules.meleeDamage(SC(), b.damage, atk.weak), hits = CombatRules.smashHits(p, b.radius, ctx.targets);
    lastImpact = { attack: s.id + '.' + atk.slot, held: +atk.held.toFixed(3), damage: +dmg.toFixed(2), radius: +b.radius.toFixed(3), weak: atk.weak, x: p.x, z: p.z, hits: hits.map(function (t) { return t.id; }),
      noise: CONFIG.noise[def.noise], time: clock }; // R83: it slams the floor, so it always makes its impact noise
    hits.forEach(function (t) { ctx.onHit(t, 'body', dmg, 'smash', cfg); }); // the head counts as a body hit here
    meleeFeel(s, 'floor');
    impact(p.x, (ctx.feetY || 0) + 0.05, p.z, 0xd0c080);
    showRing(ring, p, b.radius, ctx.feetY, CONFIG.meleeView.ring.bright); ring.t = CONFIG.meleeView.ring.life;
    Sfx.smash(); // sound pass 3: one recipe (was a thunk plus the old Bulkhead placeholder)
    ctx.onNoise('melee', CONFIG.noise[def.noise]);
    if (def.kick) { kickNow -= def.kick; dip += def.kick; }
  }

  // ---- 2026-11-12: sprinting with a weapon in hand ----
  // Sprinting (ctx.sprinting: the player is really running) lowers the weapon and cancels a reload (Laurent). Fire, aim
  // and melee only work once the weapon is back up (game.js ends the sprint when one is pressed); a fire or melee press
  // made while it comes up is kept for bufferTime s and happens as soon as it is up. Returns the actions to use (a copy
  // when something is changed, so game.js still sees what was pressed).
  function sprintGate(dt, a, ctx, w) {
    var SP = CONFIG.anim.viewmodel.sprint, running = !!ctx.sprinting && !holstered;
    if (running) CombatRules.sprintCancel(w); // Laurent: sprinting cancels a reload (nothing is lost)
    if (running) { charge = -1; burstLeft = 0; }
    var pose = running && !atk; // a melee attack in progress finishes first, then the weapon goes down
    sprintK = pose ? Math.min(1, sprintK + dt / SP.inTime) : Math.max(0, sprintK - dt / SP.outTime);
    lowered = running || sprintK > SP.fireBelow;
    // the bob phase only moves while you really move (player.js): pushing into a wall fades the bob out
    var ph = ctx.runPhase || 0, stepping = walkPh !== null && ph !== walkPh; walkPh = ph;
    var WB = CONFIG.anim.viewmodel.walkBob, mv = ctx.move, wt = WB && WB.on !== false && !running && !holstered && stepping && mv && !mv.air ? Math.min(1, (mv.speed || 0) / (mv.walkSpeed || 1)) : 0;
    walkK += (wt - walkK) * Math.min(1, dt * (WB && WB.blend || 8));
    if (raiseBuf) { raiseBuf.t -= dt; if (raiseBuf.t <= 0) raiseBuf = null; }
    if (!lowered && !raiseBuf) return a;
    var b = {}; for (var k in a) b[k] = a[k];
    if (lowered) {
      if (a.fire || a.melee) raiseBuf = { fire: !!a.fire, melee: !!a.melee, t: SP.bufferTime };
      b.fire = b.fireHeld = b.melee = b.aim = b.reload = false;
      prevAim = false; // a right click held through the raise starts the melee secondary once the weapon is up
    } else if (raiseBuf) {
      if (raiseBuf.fire) b.fire = true;
      if (raiseBuf.melee) b.melee = true;
      raiseBuf = null;
    }
    return b;
  }
  // ---- 2026-11-21 (Laurent): low ready ----
  // L toggles low ready (lowManual): the gun is held muzzle down. Aiming, firing or a melee press untoggles it; a fire
  // press is kept (like sprinting's raise buffer) and fires once the gun is up. The gun also goes to low ready on its
  // own (lowAuto) while its barrel would clip into a wall or prop at the hip or aimed, and comes back up once there is
  // room; fire and aim wait for it. Melee always works (the gun-butt strike comes up out of the pose).
  // CONFIG.anim.viewmodel.lowReady. Guns only (code models), not melee weapons or the box stand-ins.
  var lowK = 0, lowManual = false, lowAuto = false, lowBuf = null, lowWhy = null, lowOffW = 0, lowRest = new THREE.Vector3();
  function lowClear(s, ctx, pad) {
    var ud = s.view.userData, P = ud.parts; if (!P || !P.muzzle) return true;
    // the muzzle at the hip with no pose on top: the hip spot + the muzzle's place in the gun (camera space; the hip turn is 0)
    s.view.updateMatrixWorld(true); P.muzzle.getWorldPosition(lowRest); s.view.worldToLocal(lowRest);
    lowRest.multiply(s.view.scale).add(ud.hip);
    var o = ctx.origin, d = ctx.dir, rx = -d.z, rz = d.x, rl = Math.sqrt(rx * rx + rz * rz) || 1; rx /= rl; rz /= rl;
    var ux = -rz * d.y, uy = rz * d.x - rx * d.z, uz = rx * d.y, lx = lowRest.x, ly = lowRest.y, lz = lowRest.z;
    var m = { x: o.x + rx * lx + ux * ly - d.x * lz, y: o.y + uy * ly - d.y * lz, z: o.z + rz * lx + uz * ly - d.z * lz };
    var vx = m.x - o.x, vy = m.y - o.y, vz = m.z - o.z, vl = Math.sqrt(vx * vx + vy * vy + vz * vz) || 1e-3;
    var reach = -lz + pad, b = { x: o.x + rx * lx + ux * ly, y: o.y + uy * ly, z: o.z + rz * lx + uz * ly };
    var R = reach + 0.3, near = []; // only the boxes within reach (the map has thousands; three casts against all cost ~2 ms a frame)
    // 2026-11-24 performance part 5: ctx.near (game.js, box grids) gives the boxes over the square in list order; the same test then keeps the same ones
    var src = ctx.near ? ctx.near(o.x - R, o.z - R, o.x + R, o.z + R) : ctx.boxes;
    for (var i = 0; i < src.length; i++) { var x = src[i]; if (x.minX < o.x + R && x.maxX > o.x - R && x.minZ < o.z + R && x.maxZ > o.z - R) near.push(x); }
    // 2026-11-23 (Laurent: the gun got stuck in low ready): a box the eye is inside (an overhang, a prop top, a raised floor's box) hits
    // every ray at 0 m and held the gun down for good; it says nothing about a wall in front, so it is left out
    near = near.filter(function (x) { return !(o.x > x.minX && o.x < x.maxX && o.z > x.minZ && o.z < x.maxZ && (x.minY == null || o.y > x.minY) && (x.maxY == null || o.y < x.maxY)); });
    var h1 = CombatRules.cast(o, { x: vx / vl, y: vy / vl, z: vz / vl }, vl + pad, near, [], 0), h2, h3; // eye to the muzzle
    lowWhy = { ray: 'eyeToMuzzle', dist: h1.dist, len: vl + pad, box: h1.box || null, depth: -lz };
    if (h1.dist < vl + pad) return false;
    h2 = CombatRules.cast(b, d, reach, near, [], 0); lowWhy = { ray: 'barrel', dist: h2.dist, len: reach, box: h2.box || null, depth: -lz };  // along the barrel line at the hip
    if (h2.dist < reach) return false;
    h3 = CombatRules.cast(o, d, reach, near, [], 0); lowWhy = { ray: 'ahead', dist: h3.dist, len: reach, box: h3.box || null, depth: -lz };   // straight ahead (the aimed gun)
    return h3.dist >= reach;
  }
  function lowGate(dt, a, ctx, s, w) {
    var LR = CONFIG.anim.viewmodel.lowReady, gun = s.cfg.family !== 'melee' && !holstered && !!s.view.userData.model;
    if (!gun) { lowManual = lowAuto = false; lowBuf = null; lowK = Math.max(0, lowK - dt / LR.outTime); return a; }
    if (a.lowReady) lowManual = !lowManual;
    var raise = !!(a.fire || a.aim || a.melee);
    if (lowManual && raise) lowManual = false;
    lowAuto = ctx.forceLow ? true : ctx.sprinting ? false : !lowClear(s, ctx, lowAuto ? LR.clip.release : LR.clip.margin); // hysteresis: needs more room to come back up; forceLow (2026-11-28, the HUB Shooting Range): pointing out of the range
    var want = (lowManual || lowAuto) && !atk;
    lowK = want ? Math.min(1, lowK + dt / LR.inTime) : Math.max(0, lowK - dt / LR.outTime);
    var down = want || lowK > LR.fireBelow;
    if (lowBuf) { lowBuf.t -= dt; if (lowBuf.t <= 0) lowBuf = null; }
    if (!down && !lowBuf) return a;
    var b = {}; for (var k in a) b[k] = a[k];
    if (down) {
      if (a.fire) lowBuf = { t: LR.bufferTime };
      b.fire = b.fireHeld = b.aim = false; charge = -1; burstLeft = 0;
    } else if (lowBuf) { b.fire = true; lowBuf = null; }
    return b;
  }
  function lowPose(id) {
    var LR = CONFIG.anim.viewmodel.lowReady, e = lowK * lowK * (3 - 2 * lowK), se = sprintK * sprintK * (3 - 2 * sprintK);
    var kind = LR.kind[id] || 'pistol', P = LR.pose[kind], Q = kind === 'pistol' ? LR.pose.pistolOne : null, k = e * (1 - se), o = [];
    // 2026-11-21 (Laurent): pistols go to a raised pose instead (muzzle up by the face), two-handed, or one-handed while the
    // left hand is off the gun (lowOffW: last frame's left-hand-away share: off-hand Shiv, watch, ammo check)
    for (var i = 0; i < 6; i++) o.push((Q ? P[i] + (Q[i] - P[i]) * lowOffW : P[i]) * k);
    return { pose: o, k: k };
  }
  // Weight on impact (melee weapons): a hit-stop (single strikes and the Hammer smash), the blade sinking into flesh or
  // rebounding off a wall, and a tremble. kind: 'flesh' | 'hard' | 'floor'. Visual only.
  function meleeFeel(s, kind) {
    var J = CONFIG.anim.viewmodel.impact, set = J[s.id] || J.bare, D = set[kind] || set.hard; if (!D) return;
    var w = Math.sqrt(J.stiffness) * 2;
    if (atk && atk.def.type !== 'cleave' && !atk.stop) {
      var T = MeleeRules.times(atk.def, atk.k, atk.rk), tt = atk.def.type === 'charge' ? atk.tr : atk.t;
      atk.stop = { at: Math.max(tt, T.impact), dur: Math.min(D.stop, T.recover * 0.5) };
    }
    if (kind === 'flesh') {
      if (!atk || !atk.sunk) { mb.vz -= D.sink * w; if (atk) atk.sunk = true; }
    } else {
      var dir = atk && atk.def.type === 'cleave' ? atk.dir : (Math.random() < 0.5 ? -0.3 : 0.3);
      mb.vz += D.back * w; mb.vy += (D.up || 0) * w; mb.vp += (D.pitch || 0) * w; mb.vw += dir * (D.yaw || 0) * w;
    }
    mb.amp = Math.max(mb.t > 0 ? mb.amp * mb.t / mb.dur : 0, D.tremble); mb.t = mb.dur = D.trembleTime;
  }
  function springStep(o, x, v, k, c, dt) {
    var n = Math.max(1, Math.ceil(dt * 120)), h = dt / n;
    for (var i = 0; i < n; i++) { o[v] += (-k * o[x] - c * o[v]) * h; o[x] += o[v] * h; }
  }

  function updateMelee(dt, a, s, ctx) {
    var cfg = s.cfg, aimPress = a.aim && !prevAim;
    var press = a.fire || a.melee ? 'primary' : aimPress && cfg.secondary ? 'secondary' : null;
    // R80: a press during the last part of the recovery is kept (the newest one), then fires as soon as the attack ends
    if (atk && press && CONFIG.melee.buffer) {
      var bT = MeleeRules.times(atk.def, atk.k, atk.rk), btt = atk.def.type === 'charge' ? atk.tr : atk.t;
      if (MeleeRules.bufferAccepts(bT, btt, MeleeRules.bufferWindow(cfg, atk.def, CONFIG.melee.bufferWindow), atk.def.type === 'charge' && !atk.released))
        buffered = { slot: press, at: clock };
    }
    if (!atk && switchT <= 0) {
      if (buffered && CONFIG.melee.buffer) { var bs = buffered.slot; buffered = null; startAttack(s, bs, ctx, true); }
      else if (a.fire || a.melee) startAttack(s, 'primary', ctx);
      else if (cfg.secondary && (cfg.secondary.type === 'charge' ? aimPress : a.aim)) startAttack(s, 'secondary', ctx, !aimPress); // held = repeat
    }
    if (!CONFIG.melee.buffer) buffered = null;
    if (!atk) return;
    var def = atk.def, prevPhase = atk.phase, ph;
    if (def.type === 'charge' && !atk.released) {
      if (a.aim) {
        atk.held += dt; atk.t += dt; // held: how long the button has been down (the press frame counts)
        Stamina.drain(SC().chargeDrain, dt);
        atk.phase = 'hold';
      } else { // released: the blow comes down (weak if the bar is empty now)
        atk.released = true; atk.weak = Stamina.empty(); atk.k = StaminaRules.meleeTime(SC(), 1, atk.weak);
        atk.tr = 0; atk.whooshed = true; whoosh(cfg, def, ctx); // the blow's strike starts now (holding made no noise)
      }
    }
    if (def.type !== 'charge' || atk.released) {
      if (def.type === 'charge') { atk.tr += dt; ph = MeleeRules.phaseAt(def, atk.tr, atk.k, atk.rk); }
      else { atk.t += dt; ph = MeleeRules.phaseAt(def, atk.t, atk.k, atk.rk); }
      var T = MeleeRules.times(def, atk.k, atk.rk), tt = def.type === 'charge' ? atk.tr : atk.t;
      if (def.type === 'cleave' && !atk.impacted && tt >= T.windup) cleaveStep(s, ctx, (tt - T.windup) / T.strike);
      if (!atk.impacted && tt >= T.impact) {
        atk.impacted = true;
        if (def.type === 'single') singleImpact(s, ctx);
        else if (def.type === 'charge') chargeImpact(s, ctx);
        else if (atk.trail) atk.trail.fade = CONFIG.meleeView.trail.fade; // the cleave is over: its trail fades
      }
      if (def.type === 'single' && !atk.whooshed && tt >= T.windup) { atk.whooshed = true; whoosh(cfg, def, ctx); } // start of the strike
      atk.phase = ph.phase;
    }
    if (atk.phase !== prevPhase) atk.from = (curPose || cfg.view.idle).slice();
    if (atk.phase === 'done') {
      if (atk.trail && atk.trail.fade < 0) atk.trail.fade = CONFIG.meleeView.trail.fade;
      if (def.type === 'cleave') lastSweep = { dir: atk.dir, end: clock };
      atk = null;
    }
  }

  // The pose shown this frame (before sway)
  function meleePose(cfg) {
    if (!atk) return cfg.view.idle.slice();
    var def = atk.def, f, tg = phaseTarget(cfg, def, atk.phase);
    if (atk.phase === 'hold') f = def.raise > 0 ? atk.t / (def.raise * atk.k) : 1;
    else {
      var T = MeleeRules.times(def, atk.k, atk.rk), tt = def.type === 'charge' ? atk.tr : atk.t;
      if (atk.stop && atk.phase === 'recover' && tt > atk.stop.at) { // hit-stop: hold, then the rest of the recovery plays faster to end on time
        var st = atk.stop, left = T.total - st.at;
        tt = tt < st.at + st.dur ? st.at : st.at + (tt - st.at - st.dur) * left / Math.max(1e-6, left - st.dur);
      }
      f = atk.phase === 'windup' ? tt / T.windup : atk.phase === 'strike' ? (tt - T.windup) / T.strike : (tt - T.impact) / T.recover;
    }
    // 2026-11-17 (Crowbar animation pass): def.pass is a pose the strike swings through half way, so the blow travels on an
    // arc (over the top, the head leading) instead of a straight line from ready to hit
    if (atk.phase === 'strike' && def.pass && atk.dir !== -1) return passArc(atk.from, def.pass, tg.to, MeleeRules.ease(tg.ease, f));
    return MeleeRules.blend(atk.from, tg.to, MeleeRules.ease(tg.ease, f));
  }
  // Quadratic curve from a to b that goes through pass at t = 0.5
  function passArc(a, pass, b, t) {
    var out = [], u = 1 - t;
    for (var i = 0; i < a.length; i++) { var c = 2 * pass[i] - (a[i] + b[i]) / 2; out.push(u * u * a[i] + 2 * u * t * c + t * t * b[i]); }
    return out;
  }

  // 2026-11-18: how much of the idle sway shows now (CONFIG.anim.viewmodel.idle): less aiming, walking or reloading, none sprinting
  function idleShare(aimF, reloading, a) {
    var I = CONFIG.anim.viewmodel.idle, e = sprintK * sprintK * (3 - 2 * sprintK);
    var k = (1 - aimF) + aimF * I.aimScale;
    if (reloading) k *= I.reloadScale;
    if (Math.abs(a.moveX || 0) + Math.abs(a.moveZ || 0) > 0.05) k *= I.moveScale;
    return k * (1 - e);
  }

  function meleeView(dt, a, s, ctx) {
    var cfg = s.cfg, MV = CONFIG.meleeView, view = s.view, ud = view.userData;
    clock += dt;
    curPose = meleePose(cfg);
    var p = curPose.slice(), SM = MV.sprint, e = sprintK * sprintK * (3 - 2 * sprintK);
    // 2026-11-17: prying a door: the claw goes into the seam (wedge pose), then the bar is heaved sideways (heave 0..1)
    var PY = CONFIG.doors.pry, pryShake = 0;
    pryT -= dt; pryW += ((pryT > 0 ? 1 : 0) - pryW) * Math.min(1, dt * PY.blend);
    if (pryT > 0) pryAge += dt; else if (pryW < 0.01) pryAge = 0;
    if (pryW > 0.001) {
      // heave: grows as the door gives (PY.grow: share of the heave already there at the start)
      var hv = pryHeave * (PY.grow == null ? 1 : PY.grow + (1 - PY.grow) * pryProg);
      // jab: the claw is driven into the seam when the pry begins (a quick bump forward, PY.jab.time s)
      var jb = PY.jab && pryAge < PY.jab.time ? Math.sin(Math.PI * pryAge / PY.jab.time) : 0;
      for (var pi = 0; pi < 7; pi++) p[pi] += (PY.wedge[pi] + PY.heave[pi] * hv + (jb ? PY.jab.pose[pi] * jb : 0) - p[pi]) * pryW;
      pryShake = PY.shake * hv * pryW; e *= 1 - pryW;
    }
    // pop: the door gives at the end of the pry and the bar jerks free, then settles back (PY.pop.time s)
    if (pryPopT > 0 && PY.pop) {
      pryPopT = Math.max(0, pryPopT - dt);
      var pk = pryPopT / PY.pop.time, pw = (1 - pk) < 0.12 ? (1 - pk) / 0.12 : pk * pk / 0.7744; // sharp: up in the first 12 % of the time, then eased back down
      for (var po = 0; po < 7; po++) p[po] += PY.pop.pose[po] * Math.min(1, pw);
    }
    // 2026-11-17 (Crowbar animation pass): the draw (cfg.view.draw: a pose offset at the start of the switch, eased out) and an
    // idle fidget every few seconds (cfg.view.fidget: { every, time, pose }), only while nothing else is going on
    var VW = cfg.view;
    if (VW.draw && switchT > 0) { var dk = switchT / CONFIG.weaponTest.switchTime; dk *= dk; for (var di = 0; di < 7; di++) p[di] += VW.draw[di] * dk; }
    if (VW.fidget) {
      var idle = !atk && pryW < 0.01 && pryPopT <= 0 && e < 0.01 && switchT <= 0;
      idleK += ((idle ? 1 : 0) - idleK) * Math.min(1, dt * 5);
      var fu = (clock % VW.fidget.every) / VW.fidget.time;
      if (idleK > 0.001 && fu < 1) { var fw = Math.sin(Math.PI * fu); fw *= fw * idleK; for (var fi = 0; fi < 7; fi++) p[fi] += VW.fidget.pose[fi] * fw; }
    }
    if (e > 0) { // sprint: held low, tipped forward, swinging with the run
      var ph = ctx.runPhase || 0, sa = Math.sin(ph + 0.6);
      for (var si = 0; si < 7; si++) p[si] += SM.pose[si] * e;
      p[0] += Math.sin(ph / 2) * SM.bob.side * e; p[1] += sa * SM.bob.up * e; p[2] += Math.cos(ph) * SM.bob.forward * e; p[3] += sa * SM.bob.pitch * e;
    }
    if (walkK > 0.001 && typeof ViewAnim !== 'undefined') { // 2026-11-28 walking bob: [x, y, z, pitch, yaw, roll] onto the melee pose [x, y, z, pitch, yaw, lean, roll]
      var wb = ViewAnim.walkPose(walkK, ctx.runPhase || 0, 0);
      p[0] += wb[0]; p[1] += wb[1]; p[2] += wb[2]; p[3] += wb[3]; p[4] += wb[4]; p[6] += wb[5];
    }
    var J = CONFIG.anim.viewmodel.impact; // impact rebound spring and tremble
    ['y', 'z', 'p', 'w'].forEach(function (n) { springStep(mb, n, 'v' + n, J.stiffness, J.damping, dt); });
    var tr = 0; if (mb.t > 0) { mb.t -= dt; tr = mb.amp * Math.max(0, mb.t / mb.dur); }
    var rj = function () { return (Math.random() - 0.5) * 2 * tr; };
    p[0] += rj(); p[1] += mb.y + rj(); p[2] += mb.z; p[3] += mb.p + rj() * 6; p[4] += mb.w + rj() * 6;
    var tx = -(a.lookX || 0) * MV.swayLook * 60, ty = (a.lookY || 0) * MV.swayLook * 60, k = Math.min(1, dt * 10);
    swayX += (Math.max(-0.05, Math.min(0.05, tx)) - swayX) * k; swayY += (Math.max(-0.05, Math.min(0.05, ty)) - swayY) * k;
    var shake = 0;
    if (atk && atk.phase === 'hold') { var b = MeleeRules.chargeBlow(atk.def, atk.held); shake = b.frac >= 1 ? atk.def.tremble : 0; }
    shake = Math.max(shake, pryShake);
    var drop = switchT > 0 ? MV.raiseDrop * switchT / CONFIG.weaponTest.switchTime : 0;
    // 2026-11-18: the irregular idle sway (was two fixed sines of MV.swayIdle); quieter during a swing or a pry
    var idl = ViewAnim.idle(dt, s.id, idleShare(0, false, a) * (atk || pryW > 0.01 ? 0.3 : 1));
    p[0] += idl[0]; p[1] += idl[1]; p[2] += idl[2]; p[3] += idl[3]; p[4] += idl[4]; p[5] += idl[5];
    view.position.set(MV.base[0] + p[0] + swayX + (Math.random() - 0.5) * 2 * shake,
      MV.base[1] + p[1] + swayY - drop + (Math.random() - 0.5) * 2 * shake, MV.base[2] + p[2]);
    view.rotation.set(0, 0, 0);
    ud.pivot.rotation.set(p[3], p[4], p[5]);
    ud.roll.rotation.y = p[6];
    // Faint preview ring while charging the Hammer, sized by the current charge
    if (atk && atk.def.type === 'charge' && !atk.released) {
      var bl = MeleeRules.chargeBlow(atk.def, atk.held);
      showRing(preview, smashPoint(ctx, atk.def), bl.radius, ctx.feetY, MV.ring.preview);
    } else preview.mesh.visible = false;
  }

  // ---- Cleave trails: a flat translucent fan behind the blade, over the arc it has swept (the real hit area) ----
  var TRAIL_SEG = 32;
  function newTrail(reach) {
    var tr = null;
    for (var i = 0; i < trails.length; i++) if (!trails[i].mesh.visible) { tr = trails[i]; break; }
    if (!tr) {
      var geo = new THREE.BufferGeometry(), pos = new Float32Array((TRAIL_SEG + 1) * 2 * 3), col = new Float32Array((TRAIL_SEG + 1) * 2 * 3), idx = [];
      for (var j = 0; j < TRAIL_SEG; j++) { var q = j * 2; idx.push(q, q + 1, q + 2, q + 1, q + 3, q + 2); }
      geo.setIndex(idx);
      geo.setAttribute('position', new THREE.BufferAttribute(pos, 3)); geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
      var m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending }));
      m.frustumCulled = false; m.renderOrder = 5; scene.add(m);
      tr = { mesh: m }; trails.push(tr);
    }
    tr.reach = reach; tr.fade = -1; tr.dirty = true; tr.lo = tr.hi = tr.cur = 0; tr.start = 0;
    tr.mesh.visible = true;
    return tr;
  }
  function drawTrail(tr, bright) {
    var T = CONFIG.meleeView.trail, geo = tr.mesh.geometry, pos = geo.attributes.position, col = geo.attributes.color;
    var c = new THREE.Color(T.colour), span = tr.hi - tr.lo || 1e-6;
    tr.mesh.position.set(tr.x, tr.y, tr.z);
    for (var i = 0; i <= TRAIL_SEG; i++) {
      var a = tr.lo + (tr.hi - tr.lo) * i / TRAIL_SEG, th = tr.start + a, sx = -Math.sin(th), sz = -Math.cos(th);
      var u = 1 - Math.abs(a - tr.cur) / span, b = bright * (0.15 + 0.85 * u * u);
      pos.setXYZ(i * 2, sx * T.inner, 0, sz * T.inner); pos.setXYZ(i * 2 + 1, sx * tr.reach, 0, sz * tr.reach);
      col.setXYZ(i * 2, c.r * b * T.innerBright, c.g * b * T.innerBright, c.b * b * T.innerBright); col.setXYZ(i * 2 + 1, c.r * b, c.g * b, c.b * b);
    }
    pos.needsUpdate = true; col.needsUpdate = true;
  }
  function updateTrails(dt) {
    var T = CONFIG.meleeView.trail;
    trails.forEach(function (tr) {
      if (!tr.mesh.visible) return;
      if (tr.fade >= 0) {
        tr.fade -= dt;
        if (tr.fade <= 0) { tr.mesh.visible = false; return; }
        drawTrail(tr, T.bright * tr.fade / T.fade);
      } else if (tr.dirty) { drawTrail(tr, T.bright); tr.dirty = false; }
    });
  }
  function showRing(r, p, radius, feetY, bright) {
    r.mesh.position.set(p.x, (feetY || 0) + 0.04, p.z); r.mesh.scale.set(radius, radius, 1);
    r.mesh.material.opacity = bright; r.mesh.visible = true;
  }
  function updateRing(dt) {
    if (ring.t <= 0) return;
    ring.t -= dt;
    var R = CONFIG.meleeView.ring;
    if (ring.t <= 0) ring.mesh.visible = false; else ring.mesh.material.opacity = R.bright * ring.t / R.life;
  }

  // ---- Ammo check (2026-11-18, Laurent: "A new animation for each weapon to check ammo capacity"; R747, R748) ----
  // Hold R / double-press X. The gun turns toward you (and the magazine or cell is pulled partway out); at CONFIG.ammoCheck.look
  // the state is told: a word on the weapon (Plasma and Fuel guns) or in the corner (magazine and shell guns).
  // Firing, aiming, reloading, melee, sprinting or switching ends it.
  function ammoCheckStep(dt, a, ctx, s, w, cfg) {
    var AK = CONFIG.ammoCheck, G = AK && AK.guns[s.id];
    if (chk.t < 0) {
      if (a.ammoCheck && G && cfg.family !== 'melee' && !holstered && switchT <= 0 && w.reloading <= 0 && offT < 0 && swing <= 0 && !ctx.sprinting && !ctx.aiming) {
        chk.t = 0; chk.id = s.id; chk.told = false; chk.word = ''; chk.onGun = AK.tell[cfg.family] === 'weapon';
        if (charge >= 0) Sfx.chargeStop(); charge = -1; burstLeft = 0;
      }
      return;
    }
    if (chk.id !== s.id || a.fire || a.reload || a.melee || ctx.aiming || ctx.sprinting || w.reloading > 0 || switchT > 0 || holstered) { endCheck(); return; }
    chk.t += dt;
    if (!chk.told && chk.t >= AK.look * AK.time) {
      chk.told = true;
      chk.word = AK.names[AmmoCheckRules.state(w.mag, cfg.magSize, AK)];
      if (!chk.onGun && window.UI && UI.ammoWord) UI.ammoWord(chk.word, AK.wordTime);
      if (chk.onGun) labelText(chk.word);
    }
    if (chk.t >= AK.time) endCheck();
  }
  function endCheck() {
    var s = slots[cur], G = CONFIG.ammoCheck && CONFIG.ammoCheck.guns[chk.id];
    if (s && s.view && s.view.userData.model && G && G.part) restorePart(s.view, G.part);
    chk.t = -1; if (chkLabel) chkLabel.visible = false;
  }
  function restorePart(view, part) { var ud = view.userData, P = ud.parts; if (P && P[part] && ud.base && ud.base[part]) P[part].position.copy(ud.base[part]); }
  // 0..1: up over the first 30%, held, back over the last 25%
  function checkK() {
    if (chk.t < 0) return 0;
    var u = chk.t / CONFIG.ammoCheck.time, sm = function (x) { x = Math.max(0, Math.min(1, x)); return x * x * (3 - 2 * x); };
    return u < 0.3 ? sm(u / 0.3) : u < 0.75 ? 1 : 1 - sm((u - 0.75) / 0.25);
  }
  function labelText(word) {
    var L = CONFIG.ammoCheck.label;
    if (!chkLabel) {
      var cvs = document.createElement('canvas'); cvs.width = L.px[0]; cvs.height = L.px[1];
      var tx = new THREE.CanvasTexture(cvs);
      chkLabel = new THREE.Mesh(new THREE.PlaneGeometry(L.size[0], L.size[1]), new THREE.MeshBasicMaterial({ map: tx, transparent: true, depthTest: false, toneMapped: false }));
      chkLabel.renderOrder = 20; chkLabel.layers.set(CONFIG.weaponModels.layer); chkLabel.userData.cv = cvs; chkLabel.visible = false;
      camera.add(chkLabel);
    }
    var c = chkLabel.userData.cv, g = c.getContext('2d'), K = CONFIG.watch ? CONFIG.watch.colours : { amber: '#f0b43c', red: '#e0503c' };
    g.clearRect(0, 0, c.width, c.height);
    g.fillStyle = 'rgba(8,6,3,0.82)'; g.fillRect(0, 0, c.width, c.height);
    g.strokeStyle = 'rgba(240,180,60,0.6)'; g.lineWidth = 3; g.strokeRect(2, 2, c.width - 4, c.height - 4);
    g.font = '600 40px "IBM Plex Mono", monospace'; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillStyle = /EMPTY/.test(word) ? K.red : K.amber; g.shadowColor = g.fillStyle; g.shadowBlur = 8;
    g.fillText(word, c.width / 2, c.height / 2 + 2);
    chkLabel.material.map.needsUpdate = true;
  }
  var chkTmp = null;
  function placeCheck(view, cfg, k) {
    var G = CONFIG.ammoCheck.guns[chk.id], ud = view.userData; if (!G) return;
    if (G.part && ud.model && ud.parts && ud.parts[G.part] && ud.base && ud.base[G.part]) {
      var RG = CONFIG.anim.viewmodel.reload.guns[chk.id], ax = RG && RG.axis ? RG.axis : [0, -1, 0];
      ud.parts[G.part].position.copy(ud.base[G.part]).add(new THREE.Vector3(ax[0], ax[1], ax[2]).normalize().multiplyScalar((G.pull || 0) * k));
    }
    if (G.rings && ud.rings && ud.rings.length && k > 0.6) { // the Coil Rifle's rings light by the share left
      var lit = Math.round(ud.rings.length * Math.max(0, w0(cfg)));
      for (var i = 0; i < ud.rings.length; i++) { var RM = ud.rings[i].material; if (ud.rings[i].userData.model) { RM.emissiveIntensity = RM.userData.base * (i < lit ? 1.6 : 0.12); RM.color.setScalar(i < lit ? 1 : 0.25); } }
    }
    if (chkLabel) {
      chkLabel.visible = chk.onGun && chk.told && k > 0.5;
      if (chkLabel.visible) {
        chkTmp = chkTmp || new THREE.Vector3();
        var src = (ud.parts && (ud.parts[G.part] || ud.parts.tank || ud.parts.mag)) || view;
        view.updateMatrixWorld(true); src.getWorldPosition(chkTmp); camera.worldToLocal(chkTmp);
        var L = CONFIG.ammoCheck.label;
        chkLabel.position.set(chkTmp.x + L.lift[0], chkTmp.y + L.lift[1], chkTmp.z + L.lift[2]);
      }
    }
  }
  function recReload(s) { var R = CONFIG.audio.sampleReload; return (R && R.on && R.guns[s.id]) || null; } // 2026-11-21
  // 2026-11-25 (Laurent): the P-9's recorded swing-out cues (CONFIG.audio.sampleRevolver), played on the reload animation's events:
  // open (the cylinder swings out), eject (the rod punched), twist (the wrist twist that spins the cylinder mid-reload), shut (the
  // cylinder closing, on the closing flick). They replace the
  // synth reload start and end for that gun; the per-round shell sound stays.
  function revCues(id) { var S = CONFIG.audio.sampleRevolver; return (S && S.on && S.guns[id]) || null; }
  if (window.ViewAnim && ViewAnim.onEvent) ViewAnim.onEvent(function (ev, id) {
    var G = id && revCues(id), c = G && G[ev], S = CONFIG.audio.sampleRevolver;
    if (c && window.Sfx && Sfx.reloadCue) Sfx.reloadCue(S.cues[c]);
  });
  function w0(cfg) { var st = slots[cur].state; return cfg.magSize ? st.mag / cfg.magSize : 0; }

  // ctx: { origin, dir, boxes, targets, aiming, onHit(target, part, damage, kind, src) -> killed, shove(target), onNoise(kind, radius, at) }
  // Returns { pitch, yaw }: the change to the camera this frame (recoil, then pitch recovery).
  function update(dt, a, ctx) {
    var s = slots[cur], climbing = climbOn(ctx);
    if (climbing) a = Object.assign({}, a, { slot: -1, cycle: 0 }); // 2026-11-28: no swap with both hands on the ledge
    // Switching: number keys pick a slot; the wheel / LB / RB cycle
    if (a.slot !== undefined && a.slot >= 0) equip(a.slot);
    else if (a.cycle) { for (var ci = 1; ci < slots.length; ci++) { var cj = ((cur + a.cycle * ci) % slots.length + slots.length) % slots.length; if (!slots[cj].thrown) { equip(cj); break; } } }
    s = slots[cur];
    if (s.hydra) hydraView(s);
    var cfg = s.cfg, w = s.state, mode = cfg.fireMode;
    bindAmmo(s, ctx);
    if (climbHid && climbHid !== s) climbStep(climbHid, false);
    climbStep(s, climbing);
    lastCtx = ctx;
    laserStep(s, ctx, w); // Laser Tip
    gunLightStep(s, dt);  // 2026-11-21: a flashlight on the gun
    sightStep(s, dt);     // 2026-11-28: the Apex Sight's battery
    // R396: a reload of a weapon with ammo kinds takes its rounds from the grid itself (favoured kind first) (bindAmmo)
    if (wantReload) { a = Object.assign({}, a, { reload: true }); wantReload = false; } // ammo dragged onto the weapon in hand
    a = sprintGate(dt, a, ctx, w);
    a = lowGate(dt, a, ctx, s, w); // 2026-11-21: low ready (L, or the barrel would clip)
    cantStep(a, ctx, s);

    var ev = s.hydra && s.hydra.job ? hydraStep(s, dt, ctx) : CombatRules.step(w, cfg, dt);
    if (s.hydra) { cfg = s.cfg; w = s.state; mode = cfg.fireMode; }
    feelT += dt; aimingNow = !!ctx.aiming; ignitePop = Math.max(0, ignitePop - dt);
    bloomAdd = CombatRules.bloomStep(bloomAdd, feelT - lastShotT, dt, GF().bloom); // 2026-11-28 (recoil review 1): the cone narrows again
    shakes.forEach(function (k) { k.t += dt; }); shakes = shakes.filter(function (k) { return k.t < k.k.time; });
    if (a.fireSelect && CombatRules.toggleSelect(w, cfg)) { Sfx.selector(); burstLeft = 0; } // R373: Military Carbine single shot / full auto; 2026-11-28 Kestrel full auto / 4-round burst
    if (a.fireSelect && s.hydra && switchT <= 0 && offT < 0) { // 2026-11-21 (Laurent): the Hydra's selector key switches its two loaded sets
      hydraSwap(s, 1 - s.hydra.active, ctx); cfg = s.cfg; w = s.state; mode = cfg.fireMode; Sfx.selector();
    }
    if (charge < 0) Sfx.chargeStop(); // R309: the Coil hum ends whenever the charge is dropped (switch, sprint, melee, reload)
    var RC = recReload(s); // 2026-11-21: recorded reload cues (CONFIG.audio.sampleReload) as the reload gets to each
    if (RC && w.reloading > 0) { var rcs = (w.recEmpty && RC.empty) || RC.cues, ru = 1 - w.reloading / CombatRules.reloadDuration(cfg); while (w.recCue < rcs.length && ru >= rcs[w.recCue].at) Sfx.reloadCue(rcs[w.recCue++]); } // RC.empty: the cues of a reload from empty (2026-11-29, the Vulcan-4's handle rack)
    if (ev === 'reloaded' && s.mods && s.mods.twinReload < 1 && !s.hydra) s.twinFast = AttachRules.twinNext(!!s.twinKeep, s.mods); // 2026-11-29: the Twin Clip alternates
    if (s.twinKeep && !(w.reloading > 0) && ev !== 'reloaded') { s.cfg = s.twinKeep; s.twinKeep = null; } // a flip cut short (sprint, switch): the next reload is still the flip
    if (ev === 'reloaded') { if (!RC) { var RVe = revCues(s.id); if (!RVe) Sfx.reloadEnd(cfg.family); else if (!RVe.roundIn) Sfx.reloadShell(); } } // the P-9: no end sound (its close cue plays on the flick; each round has its own)
    if (ev === 'reloaded' && s.twinKeep) { s.cfg = s.twinKeep; s.twinKeep = null; } // the flip is done: the gun's own reload time again
    else if (ev === 'shell') { var RVs = revCues(s.id); if (!(RVs && RVs.roundIn)) Sfx.reloadShell(); } // the P-9: its recorded round plays on the animation's roundIn
    meleeCd = Math.max(0, meleeCd - dt);
    switchT = Math.max(0, switchT - dt * (CONFIG.stats && CONFIG.stats.fx && CONFIG.stats.fx.swapMul || 1)); // 2026-11-29: Dexterity, swap and draw faster (R1979)
    streamNoiseT -= dt;

    // 2026-11-27 (Laurent): on Easy (ctx.autoReload), a trigger pull on an empty weapon reloads it; no ammo to load: the dry click as before
    var autoR = !!ctx.autoReload && a.fire && !a.reload && w.mag <= 0 && w.reloading <= 0 && !holstered && !s.ghost && !s.thrown;
    if (autoR) a = Object.assign({}, a, { reload: true });
    if (a.reload && switchT <= 0 && mode !== 'melee' && offT < 0) { // not while the left hand holds the off-hand Shiv
      // 2026-11-29: the Twin Clip: every second reload is the quick flip (s.cfg is the flip's cfg until it ends, so the animation and cues keep step)
      if (!s.hydra && s.twinFast && !s.twinKeep && !(w.reloading > 0) && s.mods && s.mods.twinReload < 1) { var tc = AttachRules.twinCfg(s.cfg, s.mods); if (tc !== s.cfg) { s.twinKeep = s.cfg; s.cfg = cfg = tc; } }
      var r = s.hydra ? hydraReload(s, ctx) : CombatRules.startReload(w, cfg);
      if (s.twinKeep && r !== 'reload' && !(w.reloading > 0)) { s.cfg = cfg = s.twinKeep; s.twinKeep = null; }
      if (s.hydra) { cfg = s.cfg; w = s.state; mode = cfg.fireMode; }
      if (r === 'reload') { var RC0 = recReload(s); if (RC0) { w.recCue = 0; w.recEmpty = w.mag <= 0; var rc0 = (w.recEmpty && RC0.empty) || RC0.cues; while (w.recCue < rc0.length && rc0[w.recCue].at <= 0) Sfx.reloadCue(rc0[w.recCue++]); } else if (!revCues(s.id)) Sfx.reloadStart(cfg.family); burstLeft = 0; if (charge >= 0) Sfx.chargeStop(); charge = -1; } else if (r === 'noAmmo' && !autoR) Sfx.deny();
    }
    ammoCheckStep(dt, a, ctx, s, w, cfg);

    var OH = CONFIG.anim.viewmodel.offhand;
    if (offT >= 0 && (offT += dt) >= offTime) offT = -1;
    var offU = offT >= 0 ? offT / offTime : -1;
    var ready = switchT <= 0 && swing <= 0.3 && !(offU >= 0 && offU < OH.times.away); // the gun fires again once the Shiv is put away
    // 2026-11-16 (Laurent): holding a cigarette (weapon put away, a.leftOnly), F is only ever the left-hand Shiv stab
    var leftOnly = !!a.leftOnly && holstered;
    // 2026-11-27 (Laurent): empty hands (no weapon, or the Shiv thrown): F punches, with bare melee's numbers (Fists)
    var fists = !!(((s.thrown || waterFists) && !holstered || lighterFists && holstered) && fistRigs && CONFIG.anim.viewmodel.fists && CONFIG.anim.viewmodel.fists.on); // + waterFists (2026-11-27, Whipfins); + the lighter out (2026-11-28)
    if (fistT >= 0 && (fistT += dt) >= fistTime) fistT = -1;
    var fistU = fistT >= 0 ? fistT / fistTime : -1;
    var isMelee = mode === 'melee' && !leftOnly && !fists;
    // R80 for bare melee: an F press in the last bufferWindow s of the cooldown is kept and swings as soon as it's over
    // 2026-11-27 (Laurent): with fists, left click punches with the left fist and right click with the right; X alternates
    var punchAsk = fists && (a.punchL || a.punchR), meleeAsk = a.melee || punchAsk;
    if (punchAsk) fistWant = a.punchL ? 1 : 0; else if (a.melee) fistWant = -1;
    if (!isMelee && meleeAsk && CONFIG.melee.buffer && meleeCd > 0 && meleeCd <= CONFIG.melee.bufferWindow + 1e-9) bareBuffered = true;
    var bareStart = !isMelee && (meleeAsk || bareBuffered) && meleeCd <= 0 && w.reloading <= 0 && switchT <= 0;
    if (isMelee) updateMelee(dt, a, s, ctx); // a melee weapon in hand: left click / F = primary, right click = secondary
    else if (bareStart && !(lighterFists && holstered) && MeleeRules.offhandShiv(cfg, slots, cur, leftOnly) >= 0 && offRig) { // not with the lighter in the left hand (2026-11-28)
      // 2026-11-12 (Laurent): a Shiv in the other slot: the left hand stabs with it, with the Shiv's own numbers
      var sv = CONFIG.weapons.shiv;
      bareBuffered = false;
      Stamina.spend(Stamina.cost('shiv', sv, 'primary'));
      offTime = meleeCd = Stamina.meleeTime(OH.time); offT = 0; offU = 0; swing = 0; charge = -1; burstLeft = 0;
      bareHit = { t: OH.hitAt * offTime, slot: cur, off: true, cfg: sv };
      bareWhoosh = OH.path[1].u * offTime; // as the stab starts down
    }
    else if (bareStart && !leftOnly) {
      // F with a gun in hand: bare melee (a gun-butt strike; the hit lands at bash.<kind>.hitAt)
      var mc = CONFIG.melee;
      bareBuffered = false;
      // Stamina: pay first; while empty (or if this swing empties it) the swing is weaker and slower
      Stamina.spend(Stamina.cost('bare', null, 'primary'));
      meleeCd = swingTime = Stamina.meleeTime(mc.cooldown); swing = 1; charge = -1; burstLeft = 0;
      // 2026-11-12: a pistol is raised first and the hit lands as it comes down (bash.pistol.hitAt); otherwise at once
      if (fists) { // a punch: the fist comes up, is drawn back and drives in; the hit lands at fists.hitAt
        var FC = CONFIG.anim.viewmodel.fists;
        fistTime = swingTime; fistT = 0; fistU = 0; swing = 0; fistSide = fistWant >= 0 ? fistWant : FC.alternate ? 1 - fistSide : 0; fistWant = -1;
        bareHit = { t: FC.hitAt * swingTime, slot: cur, fist: true, side: fistSide };
        bareWhoosh = FC.path[1].u * swingTime; // as the fist leaves the chin
      } else {
      var BP = CONFIG.anim.viewmodel.bash, kindB = (CONFIG.anim.viewmodel.sprint.kind[s.id] || 'long') === 'pistol' ? BP.pistol : BP.long;
      bareHit = { t: (kindB.hitAt || 0) * swingTime, slot: cur };
      if (bareHit.t > 0) bareWhoosh = bareHit.t * 0.5; else whoosh(mc, null, ctx);
      }
    }
    if (bareWhoosh > 0 && (bareWhoosh -= dt) <= 0) whoosh(bareHit && bareHit.off ? bareHit.cfg : CONFIG.melee, null, ctx, !!(bareHit && bareHit.fist)); // as the gun starts down (or the Shiv stabs)
    if (bareHit && bareHit.slot !== cur) bareHit = null; // switched weapon before it landed
    if (bareHit && (bareHit.t -= dt) <= 1e-9) {
      var offHit = bareHit.off, fistHit = bareHit.fist ? bareHit : null, mc = offHit ? bareHit.cfg : CONFIG.melee; // the off-hand Shiv: its reach, damage, noise
      bareHit = null;
      var mh = CombatRules.cast(ctx.origin, ctx.dir, mc.reach, ctx.boxes, ctx.targets, CONFIG.melee.hitTolerance), bob = null;
      if (ctx.swing) ctx.swing(ctx.origin, viewYaw(ctx), mc.reach, CONFIG.moths.rules.game.stabArc); // Moth M3: the gun-butt / off-hand Shiv kills the Moths in front (R539)
      // 2026-11-27 (Laurent): a fist plays its own punch (CONFIG.audio.samplePunch): flesh on a creature or a bare Pirate, metal on a
      // Pirate's plate or helmet or on a wall, door or prop, the whiff on a miss; the usual hit sounds are skipped while it lands
      var pmat = fistHit && mh.target ? fistMat(mh.target, mh.part) : null;
      if (mh.target) {
        if (pmat) Sfx.hushHits(true);
        try { ctx.onHit(mh.target, mh.part, Stamina.meleeDamage(CombatRules.meleeDamage(mc, mh.part)), 'melee', mc); } finally { if (pmat) Sfx.hushHits(false); }
        if (pmat && !Sfx.punch(pmat)) { if (mh.part === 'head') Sfx.hitHead('melee'); else Sfx.hitBody('melee'); } // not decoded yet: the old hit
      }
      else bob = forwardStrike(ctx, mc.reach, mc.obstacleRays || CONFIG.melee.obstacleRays, !!fistHit);
      if (fistHit && !mh.target && !bob && !Sfx.punch('whiff')) Sfx.whoosh('bare');
      if (fistHit && (mh.target || bob)) Fists.jolt(fistRigs, fistHit.side, mh.target ? 'flesh' : 'hard', fistU);
      else if (offHit && (mh.target || bob)) OffhandShiv.jolt(offRig, mh.target ? 'flesh' : 'hard', offU);
      else if (s.view.userData.va && (mh.target || bob)) ViewAnim.jolt(s.view, mh.target ? 'flesh' : 'hard'); // weight on impact
      // R83: the impact noise only on a hit (an Astropod, a wall, a prop or a door), like the stab
      var bLoud = MeleeRules.impactNoise(null, mh.target ? 1 : 0, bob), bRadius = CONFIG.noise[mc.noise || 'melee'];
      if (bLoud) ctx.onNoise('melee', bRadius);
      lastImpact = { attack: offHit ? 'offhand.shiv' : fistHit ? 'fist' : 'bare', part: mh.target ? mh.part : null, hits: mh.target ? [mh.target.id] : [], obstacle: bob ? bob.mat : null, noise: bLoud ? bRadius : 0, time: clock };
    }
    if (!isMelee && !bareStart && ready) {
      if (mode === 'auto' || mode === 'stream' || mode === 'cone') {
        if (a.fire || (a.fireHeld && w.mag > 0)) {
          var res = CombatRules.fire(w, cfg);
          if (res === 'fired') shoot(s, ctx); else if (res === 'empty' && a.fire) Sfx.dryFire(s.id, cfg.family);
        }
      } else if (mode === 'select' && CombatRules.selectOf(w, cfg) === 'burst') { // 2026-11-28 (Laurent): the Kestrel's 4-round burst, one per click
        if (burstLeft > 0) {
          burstT -= dt;
          if (burstT <= 0) {
            if (CombatRules.fire(w, cfg, 1, true) === 'fired') { shoot(s, ctx); burstLeft--; burstT = cfg.burstInterval || cfg.fireInterval; } else burstLeft = 0;
            if (burstLeft <= 0) w.cooldown = Math.max(w.cooldown, cfg.burstDelay || 0); // the pause before the next burst
          }
        } else if (a.fire) {
          var rsb = CombatRules.fire(w, cfg);
          if (rsb === 'fired') { shoot(s, ctx); burstLeft = (cfg.burstCount || 3) - 1; burstT = cfg.burstInterval || cfg.fireInterval; if (burstLeft <= 0) w.cooldown = Math.max(w.cooldown, cfg.burstDelay || 0); }
          else if (rsb === 'empty') Sfx.dryFire(s.id, cfg.family);
        }
      } else if (mode === 'select') { // R373: single shot per click, or full auto while held
        if (a.fire || (w.select === 'auto' && a.fireHeld && w.mag > 0)) {
          var rsel = CombatRules.fire(w, cfg);
          if (rsel === 'fired') shoot(s, ctx); else if (rsel === 'empty' && a.fire) Sfx.dryFire(s.id, cfg.family);
        }
      } else if (mode === 'burst') {
        if (burstLeft > 0) {
          burstT -= dt;
          if (burstT <= 0) {
            if (CombatRules.fire(w, cfg, 1, true) === 'fired') { shoot(s, ctx); burstLeft--; burstT = cfg.burstInterval; } else burstLeft = 0;
          }
        } else if (a.fire) {
          var rb = CombatRules.fire(w, cfg);
          if (rb === 'fired') { shoot(s, ctx); burstLeft = cfg.burstCount - 1; burstT = cfg.burstInterval; } else if (rb === 'empty') Sfx.dryFire(s.id, cfg.family);
        }
      } else if (mode === 'charge') {
        if (charge < 0 && a.fire) {
          if (w.reloading > 0 || w.cooldown > 0) { /* busy */ }
          else if (w.mag <= 0) { CombatRules.fire(w, cfg); Sfx.dryFire(s.id, cfg.family); }
          else { charge = 0; Sfx.chargeStart('coil'); }
        }
        if (charge >= 0) {
          if (a.fireHeld && w.reloading <= 0) charge += dt;
          else {
            var full = charge >= cfg.chargeTime && w.mag >= cfg.chargedCost;
            if (CombatRules.fire(w, cfg, full ? cfg.chargedCost : 1) === 'fired') shoot(s, ctx, full); else Sfx.chargeStop();
            charge = -1;
          }
        }
      } else if (a.fire) { // semi, pellets, flare, blast
        // 2026-11-21 Pocket shotgun: one pull fires shotCost shells (both barrels), or what is left
        var cost = cfg.shotCost > 1 ? Math.max(1, Math.min(cfg.shotCost, w.mag)) : 1; w.lastCost = cost;
        var rs = CombatRules.fire(w, cfg, cost);
        if (rs === 'fired') shoot(s, ctx); else if (rs === 'empty') Sfx.dryFire(s.id, cfg.family);
      }
    }
    if (bareBuffered && (meleeCd <= 0 || !CONFIG.melee.buffer || isMelee)) bareBuffered = false; // couldn't swing (reloading, switching): dropped
    prevAim = !!a.aim;
    pools[cfg.ammo] = w.reserve;
    updateFlares(dt, ctx);
    if (typeof NailFX !== 'undefined') NailFX.update(dt); // 2026-11-29 Nail Gun
    updateTrails(dt); updateRing(dt); updatePops(dt);
    updateFires(dt, ctx);

    // Visuals
    impacts.forEach(function (im) { if (im.t > 0) { im.t -= dt; if (im.t <= 0) im.mesh.visible = false; } });
    tracers.forEach(function (tr) { if (tr.t > 0) { tr.t -= dt; if (tr.t <= 0) tr.line.visible = false; } });
    var view = s.view, flash = view.userData.flash;
    flashT -= dt; flash.visible = flashT > 0; flashLight.intensity = flashT > 0 ? 1.6 : 0;
    flameT -= dt;
    if (flameT > 0 && (mode === 'stream' || mode === 'cone')) {
      var len = flameLen || cfg.range, rad = mode === 'cone' ? Math.tan(cfg.coneAngle / 2 * Math.PI / 180) * len : 0.35;
      flame.visible = true; flame.scale.set(rad, rad, len); flame.position.set(0.05, -0.1, -0.35);
      if (view.userData.model && view.userData.parts.muzzle) { // start the flame at the model's nozzle
        view.updateMatrixWorld(true); view.userData.parts.muzzle.getWorldPosition(flame.position); camera.worldToLocal(flame.position);
      }
      flame.material.color.setHex(cfg.flame !== undefined ? cfg.flame : mode === 'cone' ? 0xff7a20 : 0x9fc0ff); // flame: the Plasma Welder's blue (2026-11-21)
      flame.material.opacity = 0.18 + Math.random() * 0.14;
      flashLight.intensity = 1.2;
      if (cfg.napalm && window.NapalmFX) flame.visible = false; // 2026-11-28: drawn as a napalm spray instead (napalmStep)
    } else flame.visible = false;
    var rings = view.userData.rings;
    for (var i = 0; i < rings.length; i++) {
      var lit = charge >= 0 && charge / cfg.chargeTime > i / rings.length;
      if (rings[i].userData.model) { // Round 41: a model ring: dim until lit (emissive plasma texture)
        var RM = rings[i].material; RM.emissiveIntensity = RM.userData.base * (lit ? 1.6 : 0.12); RM.color.setScalar(lit ? 1 : 0.25);
      } else rings[i].material.color.setHex(lit ? 0x8fe0ff : 0x24404c);
    }

    var pitchKick = kickNow, yawKick = yawNow; kickNow = 0; yawNow = 0;
    // 2026-11-28 (recoil review 4): the view moved down since last frame by the player's own hand: that much of the climb needs no recovery
    if (GF().pullDownCounts && ctx.pitch != null && expectPitch != null) kick = CombatRules.pullDown(kick, ctx.pitch - expectPitch);
    if (kick > 0) {
      var CLr = GF().climb[s.id], rf = CLr && feelT - lastShotT < CLr.window ? CLr.recoverWhileFiring : 1; // R373: the climb stays while the string goes on
      var rec = Math.min(kick, (kick * cfg.recoilRecover * dt + 0.0005) * rf); pitchKick -= rec; kick -= rec;
    }
    if (dip > 0) { var up = Math.min(dip, dip * 10 * dt + 0.0005); pitchKick += up; dip -= up; } // a heavy blow dips the view, then it comes back
    expectPitch = ctx.pitch != null ? ctx.pitch + pitchKick : null; // where this frame leaves the view (recoil review 4)
    swing = Math.max(0, swing - dt / (swingTime || CONFIG.melee.cooldown));
    if (climbing) { // 2026-11-28: only the hands on the ledge are drawn
      OffhandShiv.place(offRig, -1); if (fistRigs) Fists.place(fistRigs, -1);
      var cUp = ClimbHands.place(climbRigs, camera, ctx.climb, CONFIG.climb, dt); if (cUp) Hands.updateArms(cUp, camera, 1);
      return { pitch: pitchKick, yaw: yawKick };
    }
    if (climbRigs) ClimbHands.place(climbRigs, camera, null);
    if (isMelee || offU < 0) OffhandShiv.place(offRig, -1);
    if (fistRigs) { var fUp = Fists.place(fistRigs, fists ? fistU : -1, fistSide, dt); if (fUp) Hands.updateArms(fUp, camera, 1); }
    if (fists) return { pitch: pitchKick, yaw: yawKick }; // empty hands: nothing else is drawn
    if (leftOnly && mode === 'melee') { // the Shiv itself is put away: only the left-hand stab is drawn
      if (offU >= 0) { OffhandShiv.place(offRig, offU, dt); Hands.updateArms(offRig.upper, camera, 1); }
      return { pitch: pitchKick, yaw: yawKick };
    }
    if (isMelee) { meleeView(dt, a, s, ctx); Hands.updateArms(s.view.userData.upper, camera, CONFIG.weaponModels.arms.melee); return { pitch: pitchKick, yaw: yawKick }; }
    if (preview) preview.mesh.visible = false;
    // 2026-11-21 (Laurent): the gun drops out of aim while the right hand works a bolt, and comes back up after
    var aimNow = ctx.aiming && !lowered && w.reloading <= 0 && swing <= 0 && switchT <= 0 && !boltBusy(), target = aimNow ? aimOf(view) : hipOf(view);
    var CNT = CONFIG.aim.cant; if (CNT) cantK = cantOn && aimNow ? Math.min(1, cantK + dt / CNT.time) : Math.max(0, cantK - dt / CNT.time);
    var vu = view.userData, base = vu.basePos || (vu.basePos = view.position.clone()); // offsets go on top of base, so they never build up
    base.lerp(target, Math.min(1, dt * aimBlend()));
    view.position.copy(base);
    if (vu.model) animateModel(view, w, cfg, dt, s.id);
    cutT -= dt;
    vu.streaming = (flameT > 0 && (mode === 'stream' || mode === 'cone')) || cutT > 0; // Torch / Furnace firing this frame, or the Torch cutting a lock (2026-11-16)
    vu.chargeFrac = charge >= 0 && cfg.chargeTime ? Math.min(1, charge / cfg.chargeTime) : 0; // Coil charging
    a.sprintK = sprintK; a.walkK = walkK; a.runPhase = ctx.runPhase || 0; a.move = ctx.move; a.bashU = swing > 0 ? 1 - swing : -1; // sprint pose and gun-butt strike
    vu.heat = cfg.napalm ? heat : 0; // the Furnace's heat (napalmStep): more push while it burns
    var va = vu.va, off = va ? ViewAnim.update(view, w, cfg, dt, a) : null; // sway, recoil, firing shake, reloads, sprint, gun-butt
    if (vu.fx) { // Round 48: the flash drives the eye light (colour per weapon)
      var FL = MuzzleFX.update(view, dt, vu.streaming);
      var ML = GF().muzzleLight; flashLight.distance = ML.distance;
      if (FL) { flashLight.color.setHex(FL.colour); flashLight.intensity = FL.intensity * (ML.mult[cfg.family] || 1) + (ignitePop > 0 ? ML.ignite * ignitePop / 0.15 : 0); } // R371: a stronger flash of light
      else flashLight.intensity = 0;
    }
    if (window.NapalmFX) napalmStep(s, cfg, mode, dt, ctx);
    var newReload = va && va.R, newRecoil = va && CONFIG.anim.viewmodel.recoil[va.id];
    var rl = w.reloading > 0 && !newReload ? Math.sin(Math.PI * (1 - w.reloading / CombatRules.reloadDuration(cfg))) : 0;
    view.rotation.set(rl * 0.9 + (flashT > 0 && !newRecoil ? 0.12 : 0), 0, rl * 0.3);
    view.position.y += -rl * 0.004;
    if (!va) { // box guns: the same sprint pose and gun-butt strike as the model guns
      off = { pos: [0, 0, 0], rot: [0, 0, 0] };
      var spo = ViewAnim.sprintPose(s.id, sprintK, a.runPhase), bso = a.bashU >= 0 ? ViewAnim.bashPose(s.id, a.bashU) : [0, 0, 0, 0, 0, 0];
      var wpo = ViewAnim.walkPose(walkK, a.runPhase, vu.aimFrac || 0); // 2026-11-28 walking bob
      for (var oi = 0; oi < 3; oi++) { off.pos[oi] = spo[oi] + bso[oi] + wpo[oi]; off.rot[oi] = spo[3 + oi] + bso[3 + oi] + wpo[3 + oi]; }
    }
    if (offU >= 0) { // off-hand Shiv: the gun, one-handed, moves aside
      var gpo = OffhandShiv.gunPose(s.id, offU);
      for (var gi = 0; gi < 3; gi++) { off.pos[gi] += gpo[gi]; off.rot[gi] += gpo[3 + gi]; }
    }
    var wgp = window.Watch ? Watch.gunPose(s.id) : null; // 2026-11-18: the watch is up: the gun, one-handed, moves aside
    if (wgp) for (var wi = 0; wi < 3; wi++) { off.pos[wi] += wgp[wi]; off.rot[wi] += wgp[3 + wi]; }
    var ckK = checkK(), ckG = CONFIG.ammoCheck && CONFIG.ammoCheck.guns[chk.id]; // 2026-11-18: the ammo check turns the gun toward you
    if (ckK > 0 && ckG) for (var ki = 0; ki < 3; ki++) { off.pos[ki] += ckG.pose[ki] * ckK; off.rot[ki] += ckG.pose[3 + ki] * ckK; }
    var lrp = lowPose(s.id); // 2026-11-21: low ready
    if (lrp.k > 0) for (var li = 0; li < 3; li++) { off.pos[li] += lrp.pose[li]; off.rot[li] += lrp.pose[3 + li]; }
    var idl = ViewAnim.idle(dt, s.id, idleShare(vu.aimFrac || 0, w.reloading > 0, a)); // 2026-11-18: irregular idle sway
    for (var ii = 0; ii < 3; ii++) { off.pos[ii] += idl[ii]; off.rot[ii] += idl[3 + ii]; }
    if (off) {
      view.position.x += off.pos[0]; view.position.y += off.pos[1]; view.position.z += off.pos[2];
      view.rotation.x += off.rot[0]; view.rotation.y += off.rot[1]; view.rotation.z += off.rot[2];
    }
    if (cantK > 0) { // 2026-11-28: the canted hold: the whole gun (with its sway and recoil) turns round the line of sight, then drops straight down
      var cg = cantOf(s.id), ce = cantE();
      cantQ.setFromAxisAngle(CANT_AXIS, cg.roll * ce);
      view.position.applyQuaternion(cantQ); view.quaternion.premultiply(cantQ);
      view.position.y -= cg.drop * ce;
    }
    vu.sightFrac = (vu.aimFrac || 0) * (1 - cantE()); // how far a sight on the gun is in front of the eye (red dot, Longsight, Apex)
    // Gun-butt on a pistol: the left hand lets go; elbows solved while sprinting or striking (after every offset)
    if (va) ViewAnim.freeHand(view, camera, a.bashU);
    var offW = OffhandShiv.away(offU); // off-hand Shiv: the gun's left hand drops out of view, the Shiv hand comes up
    var wsh = window.Watch ? Watch.share() : 0; wsh = wsh * wsh * (3 - 2 * wsh); // 2026-11-18: and while the watch is up
    var lsh = window.LightSticks && LightSticks.share ? LightSticks.share() : 0; // 2026-11-29: and while the left hand holds a light stick (no third arm)
    // 2026-11-29 (no third arm): the gun's left hand leads, out of view before the watch arm or the light stick hand comes into it
    var DH = CONFIG.anim.viewmodel.dropHandLead || 1, lead = function (k) { k = Math.min(1, k * DH); return k * k * (3 - 2 * k); };
    if (DH > 1) { wsh = lead(window.Watch ? Watch.share() : 0); lsh = lead(lsh); }
    offW = Math.max(offW, wsh, lsh, ckG && ckG.hand ? ckK : 0); // and while the ammo check pulls the magazine
    if (va) ViewAnim.dropHand(view, camera, offW);
    lowOffW = offW; // the raised pistol pose goes one-handed with it
    if (chk.t >= 0) placeCheck(view, cfg, ckK);
    var spE = sprintK * sprintK * (3 - 2 * sprintK);
    Hands.updateArms(view.userData.upper, camera, Math.max(spE, lrp.k, ViewAnim.bashWeight(a.bashU, s.id), offW));
    if (offU >= 0) { OffhandShiv.place(offRig, offU, dt); Hands.updateArms(offRig.upper, camera, 1); }
    return { pitch: pitchKick, yaw: yawKick };
  }

  // Hammer charge gauge: { frac 0-1, mul (damage / minimum damage), damage } while charging, or null
  function gauge() {
    if (!atk || atk.def.type !== 'charge' || atk.released) return null;
    var b = MeleeRules.chargeBlow(atk.def, atk.held);
    return { frac: b.frac, mul: b.damage / atk.def.minDamage, damage: b.damage, radius: b.radius };
  }
  // Test hooks: the melee attack in progress, and the last blow that landed
  function meleeInfo() {
    var out = { weapon: slots[cur].id, attack: null, phase: null, t: 0, charge: 0, gauge: null, last: lastImpact };
    if (atk) {
      out.attack = slots[cur].id + '.' + atk.slot; out.type = atk.def.type; out.phase = atk.phase; out.weak = atk.weak;
      out.t = +(atk.def.type === 'charge' ? (atk.released ? atk.tr : atk.t) : atk.t).toFixed(3);
      if (atk.def.type === 'charge') { out.held = +atk.held.toFixed(3); var g = gauge(); out.gauge = g; out.charge = g ? +g.frac.toFixed(3) : out.charge; out.released = atk.released; }
      if (atk.def.type === 'cleave') { out.dir = atk.dir === -1 ? 'RL' : 'LR'; if (atk.last !== null) out.swept = +((atk.hi - atk.lo) * 180 / Math.PI).toFixed(1); }
    }
    out.buffered = buffered ? buffered.slot : bareBuffered ? 'bare' : null;
    out.bufferOn = !!CONFIG.melee.buffer;
    out.lastSweep = lastSweep ? { dir: lastSweep.dir === -1 ? 'RL' : 'LR', end: +lastSweep.end.toFixed(3) } : null;
    out.whoosh = lastWhoosh; out.clock = +clock.toFixed(3);
    return out;
  }

  // 2026-11-28 (Laurent): the canted hold. A middle click while aiming a gun flips it. 2026-11-28 (Laurent: "it remains toggled until
  // toggled off, even when the player stops aiming down sight. it should be toggled on when the player aims back"): letting go of aim
  // only lowers the gun out of it; the next aim comes up canted again. Kept through weapon switches and raids; only a middle click
  // while aiming turns it off (not aiming, the middle button is free look)
  function cantStep(a, ctx, s) {
    var CN = CONFIG.aim.cant, gun = !!CN && CN.on && s.cfg.family !== 'melee' && !holstered && !s.ghost && !s.thrown;
    if (!gun) { cantK = 0; return; }
    if (a.cant && a.aim && ctx.aiming) cantOn = !cantOn;
  }
  function cantOf(id) { var CN = CONFIG.aim.cant, g = CN.guns && CN.guns[id] || {}; return { roll: g.roll != null ? g.roll : CN.roll, drop: g.drop != null ? g.drop : CN.drop }; }
  function cantE() { return cantK * cantK * (3 - 2 * cantK); }

  // Zoom speed from the weapon's aim time (P-9: 0.25 s = the M2 blend speed of 12)
  function aimBlend() { return 3 / (slots[cur].cfg.adsTime || 0.25); }

  // R396: the kind of the next round, shown after the weapon name when it isn't the regular kind
  function kindLabel(w, cfg) {
    var k = CombatRules.nextKind(w, cfg), ks = CombatRules.kindsOf(cfg);
    return k && ks && ks[k] ? '  \u00b7 ' + ks[k].name : '';
  }
  function hudInfo() {
    var s = slots[cur], w = s.state, cfg = s.cfg;
    return {
      name: s.ghost ? '' : cfg.name + (cfg.fireMode === 'select' ? '  [' + String(CombatRules.selectOf(w, cfg)).toUpperCase() + ']' : '') + (s.hydra ? hydraLabel(s) : '') + kindLabel(w, cfg), mag: s.hydra ? HydraRules.shots(w, cfg) : w.mag, select: w.select || null, magSize: s.hydra && cfg.roundTicks > 1 ? cfg.magSize * cfg.roundTicks : cfg.magSize, // the Hydra counts shots (Plasma: 2 a unit) reserve: pools[cfg.ammo], unit: FAMILY_LABEL[cfg.ammo], melee: cfg.family === 'melee',
      attack: atk ? s.id + '.' + atk.slot : null, gauge: gauge(),
      reload: w.reloading > 0 ? (cfg.reloadMode === 'shell' ? w.mag / cfg.magSize : 1 - w.reloading / cfg.reloadTime) : -1,
      charge: charge >= 0 ? Math.min(1, charge / cfg.chargeTime) : -1, switching: switchT > 0,
      empty: empty(), // 2026-11-26 (R1575): no weapon at all (the name, rounds and lists below are for nothing in hand)
      slots: realSlots().map(function (x, i) { return { key: (i + 1) % 10, family: x.cfg.family, active: i === cur }; }),
      hands: realSlots().map(function (x, i) { return { key: i + 1, name: x.cfg.name + (x.thrown ? ' (THROWN)' : ''), mag: x.state.mag, magSize: x.cfg.magSize, melee: x.cfg.family === 'melee', active: i === cur,
        ammo: x.cfg.family === 'melee' ? null : x.cfg.ammo, favour: x.state.favour || '', next: CombatRules.nextKind(x.state, x.cfg), id: x.id, thrown: !!x.thrown, attach: attachCopy(x.attach), multi: !!x.hydra }; })
    };
  }

  // 2026-11-21: true while the right hand is off the grip working a bolt (CONFIG.weapons.<id>.bolt): no aiming meanwhile
  function boltBusy() { var s = slots[cur], u = s && s.view && s.view.userData; return !!(u && u.boltU > 0 && u.boltU < 1); }
  return {
    boltBusy: boltBusy,
    init: init, reset: reset, update: update, equip: equip, aimBlend: aimBlend, hudInfo: hudInfo, viewShake: viewShake,
    feel: function () { return { shakes: shakes.length, streak: streak, kick: +kick.toFixed(4), shake: viewShake(), bloom: +bloomAdd.toFixed(3) }; }, // R371 test hook (+ bloom, 2026-11-28)
    holster: holster, holstered: function () { return holstered; },
    lighterFists: function (on) { lighterFists = !!on; if (!on) { fistT = -1; } }, // 2026-11-28: game.js setLighterOut
    // 2026-11-18: the left hand is in use (reload, off-hand Shiv, gun-butt, ammo check): the watch can't come up (R745)
    leftBusy: function () { var s = slots[cur]; return offT >= 0 || swing > 0 || chk.t >= 0 || !!(s && s.state.reloading > 0); },
    checking: function () { return chk.t >= 0 ? { id: chk.id, t: +chk.t.toFixed(3), word: chk.word, onGun: chk.onGun } : null; }, // test hook
    throwShiv: throwShiv, returnShiv: returnShiv, thrownCurrent: function () { return !!(slots[cur] && slots[cur].thrown); },
    canThrow: function () { var s = slots[cur]; return !!(s && s.id === "shiv" && !s.thrown && !holstered); },
    state: function () { return slots[cur].state; }, config: function () { return slots[cur].cfg; },
    flaming: function () { return flameT > 0; }, // Moth M3: the Torch / Furnace flame is out this frame (Moths flee it)
    cutting: function () { cutT = 0.1; }, // 2026-11-16: called every frame of a lock cut
    prying: function (heave, progress) { pryT = 0.1; pryHeave = heave || 0; pryProg = progress || 0; }, // 2026-11-17: called every frame of a Crowbar pry (heave 0..1, progress 0..1)
    pryPop: function () { pryPopT = CONFIG.doors.pry.pop ? CONFIG.doors.pry.pop.time : 0; }, // 2026-11-17: the door gave: the bar jerks free
    pryPose: function () { return +pryW.toFixed(3); },
    current: function () { return slots[cur].ghost ? '' : slots[cur].id; }, // '' = empty hands (2026-11-26)
    waterMelee: waterMelee, waterHands: function () { return waterOn ? (waterFists ? 'fists' : slots[cur].thrown ? 'fists' : slots[cur].id) : null; }, // 2026-11-27 (Whipfins)
    ids: function () { return realSlots().map(function (s) { return s.id; }); },
    // HUB H3 (2026-11-20): every slot as { id, mag, rounds, favour, attach, thrown } (the loadout written to the save)
    loadSlot: function (i, mag, rounds, favour) { var s = slots[i]; if (!s) return false; if (s.hydra) { hydraLoad(s, rounds, mag); return true; } s.state.mag = Math.max(0, Math.min(s.cfg.magSize || 0, mag || 0)); loadKinds(s, rounds, favour); return true; }, // HUB H3: a saved weapon's rounds
    loadReal: function (i, mag, rounds, favour) { var s = realSlots()[i]; if (!s) return false; if (s.hydra) { hydraLoad(s, rounds, mag); return true; } s.state.mag = Math.max(0, Math.min(s.cfg.magSize || 0, mag || 0)); s.state.reloading = 0; loadKinds(s, rounds, favour); return true; }, // 2026-11-28: as loadSlot, by the index slotsInfo gives (the Shooting Range puts magazines back)
    slotsInfo: function () { return realSlots().map(function (s) { return { id: s.id, mag: s.state.mag, rounds: roundsOut(s), favour: s.state.favour || '', attach: attachCopy(s.attach), thrown: !!s.thrown }; }); },
    index: function (id) { for (var i = 0; i < slots.length; i++) if (slots[i].id === id && !slots[i].ghost) return i; return -1; },
    pools: function () { return pools; },
    fires: function () { return fires.map(function (f) { return { x: +f.x.toFixed(2), y: +f.y.toFixed(2), z: +f.z.toFixed(2), surf: f.surf, t: +f.t.toFixed(2), r: +f.r.toFixed(2) }; }); },
    fireZones: fireZones, inFire: inFire, shake: function (id, scale) { addShake(id, scale); }, // shake: 2026-11-17, a grenade blast near you
    // R353: a Pirate's Torch leaves fire exactly as the player's: where the flame ends, and under each Astropod it hits
    flameHit: function (origin, dir, range, boxes, near) { return flameHit({ origin: origin, boxes: boxes, near: near || null }, dir, range); }, // debug (part 5 checks)
    flameAt: function (origin, dir, cfg, boxes, near, by) { flameFloor({ origin: origin, boxes: boxes, near: near || null, by: by || null }, dir, cfg); }, // by (2026-11-30): the Pirate whose flame it is // near(x0, z0, x1, z1): the boxes over a square (part 5)
    addFire: function (x, z, cfg, wall, near) { addFire(x, z, cfg, wall, near); }, // wall { y, nx, nz } (2026-11-26, planter-fire.js): a patch on a face
    flareLightCount: function () { return flareLights.length; },
    testFlare: function (x, y, z) { addFlare(x, y, z, null, CONFIG.weapons.flare); }, // debug: a red flare stuck at a point (performance checks)
    flares: function () { return flares.map(function (f) { return { x: f.mesh.position.x, y: f.mesh.position.y, z: f.mesh.position.z, t: f.t, onPod: !!f.pod, blind: f.cfg.blind || null, colour: f.light ? f.light.color.getHex() : 0xff3020 }; }); }, // blind: White's { range, cone, time } (pirates.js blindStep)
    // 2026-11-21: units a dropClip reload took out of a magazine this frame, per ammo type (the game puts them back in the grid as a cell); reading clears it
    // key: the ammo type, or 'type:kind' for a cell of a special kind (2026-11-21 Plasma Charge kinds, state.returnedKind)
    takeReturned: function () {
      var o = {};
      slots.forEach(function (s) {
        var sts = s.hydra ? s.hydra.sets.filter(function (q) { return q.state; }).map(function (q) { return { st: q.state, ammo: q.type }; }) : [{ st: s.state, ammo: s.cfg.ammo }];
        sts.forEach(function (q) { if (q.st.returned > 0) { var key = q.ammo + (q.st.returnedKind ? ':' + q.st.returnedKind : ''); o[key] = (o[key] || 0) + q.st.returned; q.st.returned = 0; q.st.returnedKind = ''; } });
        if (s.back) { s.back.forEach(function (b) { var key = b.type + (b.kind ? ':' + b.kind : ''); o[key] = (o[key] || 0) + b.n; }); s.back = null; } // 2026-11-21 the Hydra: a set that changed type
      });
      return o;
    },
    totals: function () {
      return slots.reduce(function (t, s) { t.shots += s.state.shotsFired; t.lost += s.state.roundsLost; return t; }, { shots: 0, lost: 0 });
    },
    refill: function () { // magazines only; game.js refills the grid's ammo
      slots.forEach(function (s) { s.state.mag = s.cfg.magSize; s.state.reloading = 0; CombatRules.syncRounds(s.state, s.cfg); });
    },
    // M4: spare ammo is what the grid holds. game.js sets it before each update and takes what a reload used.
    setFireBlocker: function (fn) { fireBlocker = fn; }, // fn(x, z, r) -> true: no floor fire there (it calls its own effects)
    setPools: function (p) { for (var f in p) pools[f] = p[f]; if (slots[cur]) slots[cur].state.reserve = pools[slots[cur].cfg.ammo]; },
    setCells: function (c) { for (var f in c) cells[f] = c[f]; }, // the fullest single item per family (what a dropClip reload can load)
    startReserve: startReserve,
    has: function (id) { return slots.some(function (s) { return s.id === id && !s.ghost; }); },
    count: function () { return realSlots().length; }, // 2026-11-26: empty hands count 0
    empty: empty,
    windingUp: function () { return !!(atk && atk.def.type === 'charge' && !atk.released && atk.def.noSprint); }, // no sprinting while charging
    melee: meleeInfo,
    sprint: function () { return { k: +sprintK.toFixed(3), lowered: lowered, buffered: !!raiseBuf }; }, // 2026-11-12 test hook
    lowReady: function () { return { k: +lowK.toFixed(3), manual: lowManual, auto: lowAuto, buffered: !!lowBuf, why: lowWhy }; }, // 2026-11-21 test hook (why: the last clip ray)
    // R80: drop a buffered press (game.js: the inventory opens, a med is being used); turn the buffer on or off (debug)
    clearBuffer: function () { buffered = null; bareBuffered = false; },
    setBuffer: function (on) { CONFIG.melee.buffer = !!on; if (!on) { buffered = null; bareBuffered = false; } },
    trails: function () { return trails.filter(function (t) { return t.mesh.visible; }).length; },
    full: function () { return realSlots().length >= CONFIG.player.weaponSlots; },
    // Put a weapon in a free slot with `mag` rounds loaded (found weapons: 0 [FIXED: R27]). Returns its slot index or -1.
    view: function () { return slots[cur] && slots[cur].view; }, // debug: the viewmodel in hand (model views: userData.parts, handL)
    // rounds / favour (optional, R396): the kinds of the rounds loaded and the favoured kind (a weapon item from the grid)
    give: function (id, mag, rounds, favour, attach) { // attach (2026-11-17): the weapon item's attachments
      if (realSlots().length >= CONFIG.player.weaponSlots) return -1;
      var s = slotFor(id, attach); s.state = CombatRules.createWeapon(s.cfg, 0); s.state.mag = mag || 0; loadKinds(s, rounds, favour);
      if (s.hydra) hydraLoad(s, rounds, mag);
      if (empty()) { // 2026-11-26 (R1575): the first weapon takes the empty hands' place and comes up in hand
        slots = [s]; cur = 0; prev = 0; burstLeft = 0; charge = -1; cancelAttack();
        s.state.reserve = pools[s.cfg.ammo]; switchT = CONFIG.weaponTest.switchTime; showView();
        s.view.position.copy(hipOf(s.view)).add(new THREE.Vector3(0, -0.12, 0)); s.view.userData.basePos = null; ViewAnim.reset(s.view);
        return 0;
      }
      slots.push(s); return slots.length - 1;
    },
    // R396 a: ammo dragged onto a weapon in hand: that kind is favoured; the weapon in hand reloads with it at once
    setFavour: function (i, kind, type) {
      var s = slots[i];
      if (s && s.hydra && type) { var hi = HydraRules.drop(s.hydra, type, kind); if (i === cur) wantReload = true; return hi + 1; } // 2026-11-21 the Hydra: any type; drops alternate set 1, set 2 (Laurent); returns the set's number
      if (!s || !CombatRules.kindsOf(s.cfg)) return false;
      s.state.favour = kind || '';
      if (i === cur && s.state.mag < s.cfg.magSize) wantReload = true;
      return true;
    },
    hydra: function () { var s = slots[cur]; return s && s.hydra ? { active: s.hydra.active, dropNext: s.hydra.dropNext, job: !!s.hydra.job, type: s.cfg.ammo, mode: s.cfg.fireMode, sets: HydraRules.pack(s.hydra).sets } : null; }, // 2026-11-21 test hook
    kinds: function () { var s = slots[cur]; return s ? { rounds: (CombatRules.syncRounds(s.state, s.cfg) || []).slice(), favour: s.state.favour || '', shot: s.state.shotKind || '' } : null; }, // test hook
    // 2026-11-16 (R411): the inventory's weapon slots. take(i): slot i out of your hands (stowed in the grid or dropped); never a
    // thrown Shiv. The last weapon may go too (2026-11-27): empty hands then. Returns { id, mag, rounds, favour } or null. The weapon in hand moves to the one left.
    take: function (i) {
      var s = slots[i]; if (!s || s.ghost || s.thrown) return null;
      var out = { id: s.id, mag: s.state.mag, rounds: roundsOut(s), favour: s.state.favour || '', attach: attachCopy(s.attach) };
      if (i === cur) { s.state.reloading = 0; burstLeft = 0; charge = -1; cancelAttack(); }
      s.view.visible = false; slots.splice(i, 1);
      if (!slots.length) { // 2026-11-27 (Laurent: "should let the player have no weapon"): the last weapon out: empty hands (handsSlot)
        var hs = handsSlot(); hs.state = CombatRules.createWeapon(hs.cfg, 0); slots = [hs]; cur = 0; prev = 0; switchT = 0; showView(); Sfx.swap();
        return out;
      }
      var was = cur; cur = Math.min(cur > i ? cur - 1 : cur, slots.length - 1); prev = cur;
      if (was === i) { switchT = CONFIG.weaponTest.switchTime; slots[cur].state.reserve = pools[slots[cur].cfg.ammo]; showView(); slots[cur].view.position.copy(hipOf(slots[cur].view)).add(new THREE.Vector3(0, -0.12, 0)); slots[cur].view.userData.basePos = null; ViewAnim.reset(slots[cur].view); Sfx.swap(); }
      return out;
    },
    // Put a weapon in slot i in place of the one there (that one is returned like take); the slot in hand swaps in hand.
    putAt: function (i, id, mag, rounds, favour, attach) {
      if (i === cur) { var o = slots[cur], r0 = { id: o.id, mag: o.state.mag, rounds: roundsOut(o), favour: o.state.favour || '', attach: attachCopy(o.attach) };
        this.replaceCurrent(id, mag, rounds, favour, attach); return r0; }
      var old = slots[i]; if (!old || old.thrown) return null;
      var out = { id: old.id, mag: old.state.mag, rounds: roundsOut(old), favour: old.state.favour || '', attach: attachCopy(old.attach) };
      old.view.visible = false;
      var s = slotFor(id, attach); s.state = CombatRules.createWeapon(s.cfg, 0); s.state.mag = mag || 0; loadKinds(s, rounds, favour);
      if (s.hydra) hydraLoad(s, rounds, mag);
      slots[i] = s; showView(); Sfx.swap();
      return out;
    },
    thrownAt: function (i) { return !!(slots[i] && slots[i].thrown); },
    // 2026-11-17: weapon attachments of slot i (a copy, or undefined) / set them (the view updates if it is out)
    attachAt: function (i) { return slots[i] ? attachCopy(slots[i].attach) : undefined; },
    setAttach: function (i, attach) { var s = slots[i]; if (!s) return false; s.attach = attachCopy(attach); refit(s); if (i === cur) applyAttach(s); return true; },
    // 2026-11-21: what the gun in hand gets from its attachments: walking speed while aiming (share of your walk), zoom (x), outline on, laser on
    aimWalk: function () { var s = slots[cur]; return s && s.cfg.family !== 'melee' ? AttachRules.aimWalk(CONFIG.aim, s.mods) : 1; },
    zoom: function () { var s = slots[cur]; return s && !holstered && s.cfg.family !== 'melee' && !sightDead(s) ? 1 + (s.mods.zoom - 1) * (1 - cantE()) : 1; }, // 2026-11-29: a battery scope with none (the Lowlight Scope): no zoom
    lowlight: function () { var s = slots[cur]; return s && !holstered && s.mods && s.mods.lowlight && !sightDead(s) ? 1 : 0; }, // 2026-11-29: the Lowlight Scope lifts the dark in its window (0 or 1)
    twinFast: function () { var s = slots[cur]; return !!(s && s.twinFast); }, // test hook: the Twin Clip's next reload is the quick flip // canted: the Longsight is off the eye
    canted: function () { return { on: cantOn, k: +cantE().toFixed(3) }; }, // 2026-11-28: the canted hold (test hook; k 0..1 how far rolled in)
    cantSet: function (on) { cantOn = !!on; }, // test hook: sets the toggle (as a middle click while aiming)
    aimZoom: function () { var s = slots[cur]; return s && !holstered && s.cfg.family !== 'melee' && !sightDead(s) ? 1 + (s.mods.aimZoom - 1) * (1 - cantE()) : 1; }, // 2026-11-21: the Apex Sight's light magnification of the whole view
    outlineOn: function () { var s = slots[cur], u = s && s.view.userData; return !!(s && !holstered && s.mods.outline && !sightDead(s) && u && (u.sightFrac != null ? u.sightFrac : u.aimFrac || 0) >= CONFIG.attachments.redDot.showFrom); },
    // 2026-11-21 (Laurent): Y turns the gun in hand's Laser Tip or flashlight on and off. Returns the new state, or null when it has neither
    // 2026-11-27 (Fear Factor): v true = guns' flashlights start off this raid (CONFIG.attachments.gunLight.startOn is put aside), those in hand now too
    lightsOff: function (v) { lightsOff = !!v; if (lightsOff) slots.forEach(function (s) { if (s.mods && s.mods.light) s.tipOn = false; }); },
    toggleTip: function () { var s = slots[cur]; if (!s || !s.mods || (!s.mods.laser && !s.mods.light)) return null; s.tipOn = s.tipOn === false; return s.tipOn; },
    // 2026-11-21 test hook: the ray a round flies along now (aim true: eye ray; false: hip, out of the barrel) and the eye ray
    fireRay: function (aim) { var s = slots[cur]; if (!lastCtx || !s) return null; var c = {}; for (var k in lastCtx) c[k] = lastCtx[k]; c.aiming = !!aim; var f = fireCtx(s, c); return { o: f.origin, d: f.dir, eyeO: lastCtx.origin, eyeD: lastCtx.dir, barrel: f !== c }; },
    laserDot: function () { return laserSpr && laserSpr.visible ? laserSpr.position.clone() : null; }, // test hook: where the laser dot is (world), or null
    tipOn: function (i) { var s = slots[i === undefined ? cur : i]; return !!(s && s.tipOn !== false); },
    // The flashlight on the gun in hand: { item, charge, on } or null; chargeGunLight(v) sets its charge (a Batteries item)
    gunLight: function () { var s = slots[cur]; return s && s.mods && (s.mods.light || s.mods.laser) && s.attach ? { item: s.mods.light || s.attach.tactical, charge: s.attach.lightCharge === undefined ? 1 : s.attach.lightCharge, on: s.tipOn !== false } : null; }, // 2026-11-22: a laser too (its battery)
    chargeGunLight: function (v) { var s = slots[cur]; if (!s || !s.mods || !s.mods.light || !s.attach) return false; s.attach.lightCharge = Math.max(0, Math.min(1, v)); s.bat = FlashRules.create(); s.bat.charge = s.attach.lightCharge; return true; },
    modsAt: function (i) { return slots[i] ? slots[i].mods : null; }, // test hook
    cfgAt: function (i) { return slots[i] ? slots[i].cfg : null; },    // test hook: the gun's numbers with its attachments
    // Swap the weapon in hand for another (from the grid, or test key L). Returns the old one { id, mag }.
    replaceCurrent: function (id, mag, rounds, favour, attach) {
      var old = slots[cur], was = { id: old.id, mag: old.state.mag, attach: attachCopy(old.attach), rounds: old.hydra ? roundsOut(old) : undefined };
      old.view.visible = false;
      var s = slotFor(id, attach); s.state = CombatRules.createWeapon(s.cfg, 0); s.state.mag = mag === undefined ? s.cfg.magSize : mag; loadKinds(s, rounds, favour);
      if (s.hydra) hydraLoad(s, rounds, mag === undefined ? s.cfg.magSize : mag);
      slots[cur] = s; burstLeft = 0; charge = -1; cancelAttack();
      switchT = CONFIG.weaponTest.switchTime;
      showView(); s.view.position.copy(hipOf(s.view)).add(new THREE.Vector3(0, -0.12, 0)); s.view.userData.basePos = null; ViewAnim.reset(s.view); Sfx.swap();
      return was;
    }
  };
})();

// Ammo spots of the map (LEVEL.ammo: family + where). 2026-11-19 (Laurent: "Loose loot shouldn't be ammo cases, instead,
// they should be actual ammo, shown as their 3D model. Furthermore, no ammo on the ground in the middle of corridors like
// powerups"): each spot is now a loose ammo item lying on the floor with its own item model (ItemLook, the picks in
// CONFIG.itemModels.pick.ammo), picked up with F like any floor item (Loot.drop); a spot inside a corridor is left out.
// Amounts: CONFIG.ammo.pickupRounds. The old walk-over spinning box (an olive case with an amber band) is gone.
// Call reset() after Loot.reset() (which clears the floor items).
var Pickups = (function () {
  var placed = [], skipped = [];
  function init() {}
  function reset() {
    placed = []; skipped = [];
    (LEVEL.ammo || []).forEach(function (a) {
      var sp = typeof LevelGraph !== 'undefined' ? LevelGraph.spaceAt(LEVEL, a.x, a.z) : null;
      if (sp && sp.kind === 'corridor') { skipped.push(a); return; }
      var n = CONFIG.ammo.pickupRounds[a.family] || 0; if (!n) return;
      var it = LootRules.ammoItem(CONFIG.loot, a.family, n);
      Loot.drop(it, a.x, a.z); placed.push({ def: a, item: it });
    });
  }
  return { init: init, reset: reset, all: function () { return placed; }, skipped: function () { return skipped; } };
})();
