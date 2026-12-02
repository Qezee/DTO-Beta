// Input (keyboard, mouse, gamepad) and the first-person player controller.
var Input = (function () {
  var keys = {}, prevKeys = {}, mdx = 0, mdy = 0, padPrev = [], lastDevice = 'kb';
  var extraQuick = []; // 2026-11-30 The Circle (R2105): quick slots past the bound ones, on these keys (Input.extraQuick)
  var lbT = 99; // 2026-11-21 (R1076): s since the last LB tap (a double tap is the gun light)
  // Gamepad state (Round 24). ctx is set by game.js every frame: menu = inventory, looting or a menu screen is up;
  // target = something in front of you to interact with. fake = a scripted pad for tests.
  var ctx = { menu: false, target: '' }, fake = null, padCrouch = false;
  var xT = 0, xDone = true, xMenu = false, bT = 0, dT = 0, dDone = true, nav = { dir: '', t: 0, next: 0 };
  var forced = null; // used by automated tests: an object of actions to force
  var mouse = {}, clicked = false, midClicked = false, aimPrev = false, aimRawPrev = false, aimLatch = false, crouchLatch = false; // clicked: a left click since the last poll (catches very fast clicks)
  var wheel = 0;
  var rT = -1, rDone = false, vT = -1, vDone = false, xPend = -1; // 2026-11-18 (R743, R748): R held, View held, time since a lone X press
  var l3T = -1, l3Hold = false; // R955: s since the last L3 press (-1 none), and the toggle press still held
  var leanT = 0; // 2026-11-18: the lean asked for by the keys: -1 left, 0 upright, 1 right (kept between frames for the toggle)

  function init() {
    window.addEventListener('keydown', function (e) {
      keys[KeyRules.norm(e.code)] = true; lastDevice = 'kb'; // 2026-11-25: right Shift / Ctrl count as the left one (rules/keybinds.js)
      if (['Space', 'Tab', 'ArrowUp', 'ArrowDown', 'Backquote'].indexOf(e.code) >= 0) e.preventDefault();
    });
    window.addEventListener('keyup', function (e) { keys[KeyRules.norm(e.code)] = false; });
    window.addEventListener('blur', function () { keys = {}; mouse = {}; });
    document.addEventListener('mousedown', function (e) { if (document.pointerLockElement) { if (e.button === 1) e.preventDefault(); mouse[e.button] = true; if (e.button === 0) clicked = true; if (e.button === 1) midClicked = true; lastDevice = 'kb'; } });
    document.addEventListener('mouseup', function (e) { mouse[e.button] = false; });
    document.addEventListener('contextmenu', function (e) { e.preventDefault(); });
    document.addEventListener('wheel', function (e) {
      if (!document.pointerLockElement) return;
      var d = e.deltaMode === 1 ? e.deltaY * 33 : e.deltaMode === 2 ? e.deltaY * 100 : e.deltaY; // lines / pages to pixels
      if (wheel && (d > 0) !== (wheel > 0)) wheel = 0; // a turn the other way starts fresh
      wheel += d;
    }, { passive: true });
    document.addEventListener('mousemove', function (e) {
      if (document.pointerLockElement) { mdx += e.movementX || 0; mdy += e.movementY || 0; lastDevice = 'kb'; }
    });
  }

  function dz(v) { var d = CONFIG.player.gamepadDeadzone; return Math.abs(v) < d ? 0 : (v - Math.sign(v) * d) / (1 - d); }

  // Read everything once per frame and return the actions.
  function poll(dt) {
    var C = CONFIG.player;
    var a = {
      moveX: 0, moveZ: 0, lookX: 0, lookY: 0,
      sprint: false, crouch: false, jump: false, interact: false, interactHeld: false,
      pause: false, debug: false, fire: false, aim: false, reload: false, melee: false,
      fireHeld: false, slot: -1, cycle: 0, maxSpawn: false,
      inventory: false, escape: false, useMed: false, randomWeapon: false, lowReady: false, throwHeld: false, lean: 0,
      stickDown: false, watchDown: false, watchTap: false, ammoCheck: false // 2026-11-18: the wrist watch (R742, R743) and the ammo check (R748)
    };
    function down(c) { return !!keys[c]; }
    function pressed(c) { return !!keys[c] && !prevKeys[c]; }
    // 2026-11-25 (Laurent): every keyboard action reads its keys from the bindings (keybinds.js, the pause screen's KEY BINDINGS),
    // two slots each; a key given to two actions does both. The defaults are the keys the game always used.
    function ad(id) { return Keybinds.codes(id).some(down); }
    function ap(id) { return Keybinds.codes(id).some(pressed); }

    if (ad('forward')) a.moveZ += 1;
    if (ad('back')) a.moveZ -= 1;
    if (ad('right')) a.moveX += 1;
    if (ad('left')) a.moveX -= 1;
    a.sprint = ad('sprint');
    a.crouch = ad('crouch');
    // 2026-11-28 (Laurent, R1877): TOGGLE CROUCH (pause screen). A press of the crouch key flips it; jumping or sprinting stands you
    // up, as the pad's B toggle does (R91). The pad's B was a toggle already and stays one.
    if (Settings.get('crouchToggle')) {
      if (ap('crouch')) crouchLatch = !crouchLatch;
      if (a.sprint || ap('jump')) crouchLatch = false;
      a.crouch = crouchLatch;
    } else crouchLatch = false;
    a.jump = ap('jump');
    a.diveUp = ad('jump'); a.diveDown = ad('crouch'); // 2026-11-29 diving (R2008 A): held Jump swims up, held Crouch down (the crouch toggle does not latch it)
    a.interact = ap('interact');          // 2026-11-18 (Laurent): Interact moved from E to F (E is lean right)
    a.interactHeld = ad('interact');
    // 2026-11-18 (Laurent): lean, keyboard only. Hold (default) or tap to toggle, and Q / E can be swapped (pause screen)
    var LN = C.lean, sw = Settings.get('leanSwap') ? -1 : 1;
    var lk = sw > 0 ? 'leanLeft' : 'leanRight', rk = sw > 0 ? 'leanRight' : 'leanLeft'; // lk leans left, rk right (action ids)
    if (Settings.get('leanToggle')) {
      if (ap(lk)) leanT = leanT === -1 ? 0 : -1;
      if (ap(rk)) leanT = leanT === 1 ? 0 : 1;
    } else leanT = (ad(rk) ? 1 : 0) - (ad(lk) ? 1 : 0);
    if (LN.sprintCancels && a.sprint && a.moveZ > 0.2) leanT = 0;
    a.lean = leanT;
    a.debug = pressed('Backquote');
    a.markSpawn = pressed('KeyJ');         // D7: "that spawned on me"
    a.maxSpawn = pressed('KeyK');          // test: toggle max spawn rate
    a.inventory = ap('inventory');          // M4: inventory
    a.escape = pressed('Escape');          // closes the inventory (Esc while the mouse is free)
    a.useMed = ap('useMed');            // M4: use the first med in the grid (quick-heal; 2026-11-18 Laurent: Q to H, Q is lean left)
    a.randomWeapon = pressed('KeyM');      // test only: random weapon in hand, full ammo (2026-11-21: L to M, L is low ready)
    if (CONFIG.build && CONFIG.build.demo) a.debug = a.markSpawn = a.maxSpawn = a.randomWeapon = false; // 2026-11-26: no test keys in the demo
    a.lowReady = ap('lowReady');          // 2026-11-21 (Laurent): toggle low ready (gun held muzzle down)
    a.fire = clicked; clicked = false;      // semi-auto: one shot per click
    a.fireHeld = !!mouse[0];                // auto, streams, Coil charge
    var QK = CONFIG.inventory.quick.keys;
    a.quick = -1; a.quickStep = 0;
    for (var qi = 0; qi < QK.length; qi++) if (ap('quick' + (qi + 1))) a.quick = qi; // 2026-11-16: quick slots on 3 to 6 (2026-11-25: through the bindings)
    if (ap('weapon1')) a.slot = 0;
    if (ap('weapon2')) a.slot = 1;
    if (ap('swapWeapon')) a.cycle = 1;   // 2026-12-02 (Laurent): swap primary and secondary (2 held at most, so the next slot is the other one)
    var SG = C.speedGauge;
    a.speedStep = 0;
    if (SG && SG.on) {
      // 2026-11-20 (Laurent): the wheel steps the speed gauge (wheel up = faster unless invert); leftover distance carries over
      var per = SG.wheelPerTick || 40, nt = wheel > 0 ? Math.floor(wheel / per) : -Math.floor(-wheel / per);
      if (nt) { wheel -= nt * per; a.speedStep = SG.invert ? nt : -nt; }
    } else {
      if (wheel > 30) a.cycle = 1; else if (wheel < -30) a.cycle = -1;
      if (Math.abs(wheel) > 30) wheel = 0;
    }
    a.aim = !!mouse[2];
    a.freeLook = !!mouse[1];                // 2026-11-28 (Laurent): hold the middle mouse button to free look (CONFIG.player.freeLook)
    a.cant = midClicked; midClicked = false; // 2026-11-28 (Laurent): a middle click while aiming flips the canted hold (CONFIG.aim.cant, weapons.js)
    // 2026-11-18 (R748): hold R for the ammo check; a shorter press reloads when it is let go
    var AC = CONFIG.ammoCheck;
    if (ap('reload')) { rT = 0; rDone = false; }
    if (rT >= 0) {
      if (ad('reload')) { rT += dt; if (AC && rT >= AC.holdTime && !rDone) { a.ammoCheck = true; rDone = true; } }
      else { if (!rDone) a.reload = true; rT = -1; rDone = false; }
    }
    var WC = CONFIG.watch;                  // 2026-11-18 (R743): Z, the wrist watch
    if (WC) { a.watchDown = ad('watch'); a.watchTap = ap('watch'); }
    a.melee = ap('melee');             // 2026-11-18 (Laurent): melee moved from F to X (F is Interact)
    a.fireSelect = ap('fireSelect');        // R373: fire selector (Military Carbine: single shot / full auto) [CLAUDE key]
    a.throwHeld = ad('throw');           // Round 49 step 4 (R194): hold G to aim a throw, release to throw
    a.flashlight = ap('flashlight'); // R123: T
    a.gunLight = ap('gunLight'); // 2026-11-21 (Laurent): Y, the gun's Laser Tip or flashlight on / off
    a.stickDown = ad('lightstick');        // 2026-11-22 (Laurent): light sticks, tap = drop, hold = toss (lightsticks.js)
    a.lighter = ap('lighter');            // R431: the lighter on its own (V) [CLAUDE key]
    a.lookX = mdx * C.mouseSensitivity * Settings.get('mouse');
    a.lookY = mdy * C.mouseSensitivity * Settings.get('mouse');
    mdx = 0; mdy = 0;

    // Gamepad (standard mapping, Xbox names). Round 24 layout [FIXED]; LB flashlight (Round 30); RB is free (R89)
    var pad = fake;
    if (!pad) {
      var pads = navigator.getGamepads ? navigator.getGamepads() : [];
      for (var i = 0; i < pads.length; i++) if (pads[i] && pads[i].connected) { pad = pads[i]; break; }
    }
    a.ui = null;
    if (pad) {
      var P = C.pad;
      var b = pad.buttons.map(function (x) { return !!(x && (x === true || x.pressed)); });
      var bp = function (i) { return b[i] && !padPrev[i]; };
      var br = function (i) { return !b[i] && padPrev[i]; };
      var lx = dz(pad.axes[0] || 0), ly = dz(pad.axes[1] || 0), rx = dz(pad.axes[2] || 0), ry = dz(pad.axes[3] || 0);
      if (lx || ly || rx || ry || b.some(Boolean)) lastDevice = 'pad';
      a.moveX += lx; a.moveZ -= ly;   // left stick walks, also with the inventory open (R35)
      a.pause = bp(9);                // Start
      // View: a tap opens the inventory; held CONFIG.watch.padHold s it raises the watch (2026-11-18, R743). In a menu it closes at once
      if (ctx.menu || !WC) { a.inventory = a.inventory || bp(WC ? WC.padButton : 8); vT = -1; }
      else {
        var VB = WC.padButton;
        if (bp(VB)) { vT = 0; vDone = false; }
        if (b[VB] && vT >= 0) { vT += dt; if (vT >= WC.padHold) { if (!vDone) { a.watchTap = true; vDone = true; } a.watchDown = true; } }
        if (!b[VB] && vT >= 0) { if (!vDone) a.inventory = true; vT = -1; }
      }
      if (ctx.menu) {
        // Inventory, looting or a menu screen: the right stick (or D-pad) steps a highlight; no gameplay buttons
        var sx = (pad.axes[2] || 0), sy = (pad.axes[3] || 0), dir = '';
        if (b[12]) dir = 'up'; else if (b[13]) dir = 'down'; else if (b[14]) dir = 'left'; else if (b[15]) dir = 'right';
        else if (Math.max(Math.abs(sx), Math.abs(sy)) >= P.navThreshold) dir = Math.abs(sx) > Math.abs(sy) ? (sx > 0 ? 'right' : 'left') : (sy > 0 ? 'down' : 'up');
        var step = '';
        if (dir !== nav.dir) { nav.dir = dir; nav.t = 0; nav.next = P.navRepeatDelay; step = dir; }
        else if (dir) { nav.t += dt; if (nav.t >= nav.next) { nav.next += P.navRepeat; step = dir; } }
        if (bp(2)) xMenu = true;
        a.ui = { nav: step, a: bp(0), x: xMenu && br(2), y: bp(3), bHeld: b[1] ? (bT += dt) : (bT = 0), bPressed: bp(1), rb: bp(5), lb: bp(4), ls: bp(10) }; // ls: left stick click, the item Dossier (R1036) // lb: 2026-11-20 UI revamp, HUB tabs (R1019 B)
        if (br(2)) xMenu = false;
        xDone = true; // an X press that started in a menu never turns into a reload or interact
        xPend = -1;
      } else {
        bT = 0; nav.dir = ''; xMenu = false;
        if (xPend >= 0) { xPend += dt; if (xPend >= AC.padDouble) { a.reload = true; xPend = -1; } }
        a.lookX += rx * C.gamepadLookSpeed * Settings.get('pad') * dt;
        a.lookY += ry * C.gamepadLookSpeed * Settings.get('pad') * dt;
        // A: jump (it also stands you up). B: crouch toggle. Sprinting stands you up (R91)
        if (bp(0)) { a.jump = true; padCrouch = false; }
        if (bp(1)) padCrouch = !padCrouch;
        if (b[0]) a.diveUp = true; if (b[1]) a.diveDown = true; // 2026-11-29 diving: A held up, B held down
        // R955 A (Laurent 2026-11-20): a double-press of L3 toggles the speed gauge between top and bottom; that second press
        // is held without sprinting (or standing you up) until it is let go
        var SGp = C.speedGauge;
        if (l3T >= 0) l3T += dt;
        if (bp(10)) {
          if (SGp && SGp.on && l3T >= 0 && l3T <= SGp.padDouble) { a.speedToggle = true; l3Hold = true; l3T = -1; }
          else l3T = 0;
        }
        if (!b[10]) l3Hold = false;
        if (b[10] && !l3Hold) { a.sprint = true; padCrouch = false; }  // L3
        if (a.sprint) padCrouch = false;
        a.crouch = a.crouch || padCrouch;
        // X (Round 25): on something you can use, a tap uses it at once; a "Hold X" prompt (extract, cut a lock)
        // is held from the press; holding X 0.5 s reloads; with nothing in front of you, X reloads on press
        if (bp(2)) {
          xT = 0;
          if (ctx.target === 'hold') { a.interact = true; a.interactHeld = true; xDone = 'held'; }
          else if (ctx.target === 'tap') { a.interact = true; xDone = false; }
          else if (xPend >= 0 && AC) { a.ammoCheck = true; xPend = -1; xDone = true; } // 2026-11-18 (R748): a second X press: the ammo check
          else if (AC) { xPend = 0; xDone = true; } // a lone X reloads once the double-press window has passed
          else { a.reload = true; xDone = true; }
        } else if (b[2] && xDone === 'held') a.interactHeld = true;
        else if (b[2] && xDone === false) { xT += dt; if (xT >= P.reloadHold) { a.reload = true; xDone = true; } }
        if (!b[2]) xDone = true;
        if (bp(3)) a.cycle = 1;         // Y: switch weapon (2 held at most)
        a.fire = a.fire || bp(7);       // RT
        a.fireHeld = a.fireHeld || b[7];
        a.aim = a.aim || b[6];          // LT
        a.melee = a.melee || bp(11);    // R3
        // LB: flashlight [FIXED: Round 30]. 2026-11-21 (Laurent, R1076): a double tap of LB is Y, the gun's Laser Tip or flashlight. The first tap
        // still toggles the head light at once; the second, within CONFIG.attachments.gunLight.padDouble s, puts the head light back and toggles the gun's
        lbT += dt;
        if (bp(CONFIG.look.flashlight.padButton)) {
          if (lbT <= CONFIG.attachments.gunLight.padDouble) { a.gunLight = true; a.undoFlashlight = true; lbT = 99; }
          else { a.flashlight = true; lbT = 0; }
        }
        a.stickDown = a.stickDown || !!b[CONFIG.lightsticks.padButton]; // RB
        a.useMed = a.useMed || bp(12);  // D-pad up: use the first med
        // D-pad down: a tap is the fire selector (R373) [CLAUDE button]; held 0.5 s, the lighter (Laurent 2026-11-16, was D-pad right)
        var SB = CONFIG.smoking.padButton;
        if (bp(SB)) { dT = 0; dDone = false; }
        if (b[SB] && !dDone) { dT += dt; if (dT >= CONFIG.smoking.padHold) { a.lighter = true; dDone = true; } }
        if (br(SB) && !dDone) { a.fireSelect = true; dDone = true; }
        var QC = CONFIG.inventory.quick;  // D-pad left / right: the previous / next filled quick slot (Laurent 2026-11-16)
        if (bp(QC.padPrev)) a.quickStep = -1; else if (bp(QC.padNext)) a.quickStep = 1;
        a.throwHeld = a.throwHeld || !!b[5]; // RB held: aim a throw (R194; RB was kept free, R89)
      }
      padPrev = b;
    }

    var len = Math.sqrt(a.moveX * a.moveX + a.moveZ * a.moveZ);
    if (len > 1) { a.moveX /= len; a.moveZ /= len; }

    a.aimPress = a.aim && !aimPrev; aimPrev = a.aim; // 2026-11-27 (Laurent): a right click (or LT) press, for the right fist
    // 2026-11-28 (Laurent): TOGGLE AIM (pause screen, every mode). A press of right click / LT flips the aim; sprinting
    // forward, a weapon switch or the setting going back to HOLD lets it go.
    var aimRaw = a.aim, aimRawPress = aimRaw && !aimRawPrev; aimRawPrev = aimRaw;
    if (Settings.get('aimToggle')) {
      if (aimRawPress) aimLatch = !aimLatch;
      if ((a.sprint && a.moveZ > 0.2) || a.slot >= 0 || a.cycle) aimLatch = false;
      a.aim = aimLatch || aimRawPress; // the press frame itself still counts, so the right fist punches on every press
    } else aimLatch = false;
    for (var xq = 0; xq < extraQuick.length; xq++) if (pressed(extraQuick[xq])) { a.quick = QK.length + xq; a.lowReady = false; a.gunLight = false; } // R2105: 7 and 8 are quick slots in The Circle, not the extra low ready / gun light keys
    if (forced) for (var k in forced) a[k] = forced[k];
    prevKeys = {}; for (var k2 in keys) prevKeys[k2] = keys[k2];
    return a;
  }

  return {
    init: init, poll: poll,
    device: function () { return lastDevice; },
    setContext: function (c) { ctx.menu = !!c.menu; ctx.target = c.target || ''; }, // target: 'tap' | 'hold' | ''
    // Tests: a scripted pad { buttons: [17 booleans], axes: [lx, ly, rx, ry] }, or null for the real one
    fakePad: function (p) { fake = p; if (p) lastDevice = 'pad'; },
    resetPad: function () { padCrouch = false; crouchLatch = false; xDone = true; bT = 0; l3T = -1; l3Hold = false; },
    clearLean: function () { leanT = 0; }, // 2026-11-18: a toggled lean ends (run start, inventory, death)
    padCrouch: function () { return padCrouch; },
    force: function (o) { forced = o; },
    extraQuick: function (codes) { extraQuick = (codes || []).slice(); }
  };
})();

var Player = (function () {
  function create() {
    return {
      x: 0, y: 0, z: 0, vx: 0, vz: 0, vy: 0, yaw: 0, pitch: 0, lean: 0, headYaw: 0, // headYaw: the free look's head turn (rad, camera only) // lean: -1 left .. 1 right, as it is now (game.js leanStep)
      onGround: true, airTime: 0, crouchAmt: 0, hp: CONFIG.player.maxHp,
      stepTimer: 0, bobPhase: 0, noise: 0, noiseLabel: '', distance: 0,
      gait: CONFIG.player.speedGauge ? CONFIG.player.speedGauge.start : 1, gaitT: 99, // 2026-11-20: the speed gauge's level (rules/gait.js) and s since it last changed
      gaitBefore: 0, gaitResetT: 99, // R955: the level a sprint reset left, and s since (a double L3 toggles from it)
      gaitF: 1, // the walking level as 0 (crouch speed) .. 1 (full walk): game.js scales your footstep sound with it
      pull: null, climbing: false, climbDip: 0, stepEye: 0, airBase: 0, fallTop: 0, fallDrop: 0, lastFall: 0, // ledge grab and fall damage (rules/climb.js, v1.67)
      water: null, swimming: false, swim: null, swimView: null, under: null, waterArmed: false, // under: 2026-11-27 Whipfins (dragged down or floating up); waterArmed: melee out in the water // 2026-11-27: the deep flood under you (game.js), on its surface, the stroke state, the stroke's view offsets
      seat: null // 2026-11-22: sitting (rules/seat.js spot + phase 'down' | 'sit' | 'up', t, out: where you stood); game.js seatStep
    };
  }

  function reset(p, start) {
    var n = create();
    for (var k in n) p[k] = n[k];
    p.x = start.x; p.z = start.z; p.yaw = start.yaw;
  }

  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }

  // Push the player's circle out of solid boxes
  // ai (2026-11-18): a Pirate (steps up boxes marked aiStepUp: a sunk room's lip and walkway)
  function collide(p, solids, ai) {
    var r = CONFIG.player.radius;
    for (var it = 0; it < 3; it++) {
      for (var i = 0; i < solids.length; i++) {
        var s = solids[i];
        if (!PropRules.blocks(s, p.y || 0, CONFIG.player.stepTolerance, ai)) continue; // feet at or above its top: not in the way
        var cx = clamp(p.x, s.minX, s.maxX), cz = clamp(p.z, s.minZ, s.maxZ);
        var dx = p.x - cx, dz = p.z - cz, d2 = dx * dx + dz * dz;
        if (d2 >= r * r) continue;
        if (d2 > 1e-10) {
          var d = Math.sqrt(d2), push = (r - d) / d;
          p.x += dx * push; p.z += dz * push;
        } else {
          // Centre is inside the box: push out along the shortest way
          var l = p.x - s.minX, rr = s.maxX - p.x, u = p.z - s.minZ, dn = s.maxZ - p.z, m = Math.min(l, rr, u, dn);
          if (m === l) p.x = s.minX - r; else if (m === rr) p.x = s.maxX + r;
          else if (m === u) p.z = s.minZ - r; else p.z = s.maxZ + r;
        }
      }
    }
  }

  // One update step. Calls emit(kind, radius) for every sound the player makes.
  // stam (optional): the Stamina holder. Sprinting drains it, a jump costs it; empty = slower sprint, lower jump.
  function update(p, a, dt, solids, emit, stam) {
    var C = CONFIG.player, N = CONFIG.noise, FL = C.freeLook;
    // 2026-11-28 (Laurent): free look. Held, the mouse's turn goes to the head (p.headYaw, added to the camera only); let go
    // (or aim, or sit), the head swings back to the front. Pitch stays shared with the body.
    if (FL && FL.on && a.freeLook && !a.aim && !p.seat) p.headYaw = clamp((p.headYaw || 0) - a.lookX, -FL.maxYaw, FL.maxYaw);
    else {
      p.yaw -= a.lookX;
      if (p.headYaw) { p.headYaw *= Math.max(0, 1 - (FL ? FL.returnSpeed : 10) * dt); if (Math.abs(p.headYaw) < 1e-3) p.headYaw = 0; }
    }
    p.pitch = clamp(p.pitch - a.lookY, -1.45, 1.45);
    if (p.seat) { seatedStep(p, dt); return; } // 2026-11-22: seated, only looking (game.js seatStep stands you up)

    var crouching = a.crouch;
    var SG = C.speedGauge, gait = null; // 2026-11-20 (Laurent): the speed gauge (rules/gait.js)
    if (SG && SG.on && typeof GaitRules !== 'undefined') {
      if (a.speedStep) { var ng = GaitRules.step(p.gait, a.speedStep, SG); if (ng !== p.gait) { p.gait = ng; p.gaitT = 0; } }
      if (a.speedToggle) { // R955 A: the pad's double-press of L3. The first press may have sprinted and reset the gauge (R953): toggle from the level before that
        var base = p.gaitResetT <= SG.padDouble + 0.3 ? p.gaitBefore : p.gait;
        p.gait = base === 1 ? SG.ticks : 1; p.gaitT = 0; p.gaitResetT = 99; // [CLAUDE] at the bottom: to the top; anywhere else: to the bottom. Shown like a wheel step
      }
      p.gaitResetT = (p.gaitResetT || 0) + dt;
      p.gaitT += dt;
      gait = GaitRules.walk(p.gait, C, N, SG);
    }
    p.gaitF = gait ? gait.f : 1;
    p.crouchAmt +=((crouching ? 1 : 0) - p.crouchAmt) * Math.min(1, C.crouchBlendSpeed * dt);
    if (p.pull) { pullStep(p, dt, emit); return; } // v1.67: pulling up onto a ledge, no walking or jumping meanwhile
    if (!p.water && p.swimming) p.swimming = false; // 2026-11-27: out of the deep water's reach (a shaft crossing, a teleport)
    if (p.water && CONFIG.swim && CONFIG.swim.on && typeof SwimRules !== 'undefined' && swimStep(p, a, dt, solids, emit, stam)) return; // 2026-11-27 (Depot): swimming
    var moving = Math.abs(a.moveX) + Math.abs(a.moveZ) > 0.05;
    var sprinting = a.sprint && !crouching && a.moveZ > 0.2 && !(p.wading && !CONFIG.hazards.flood.sprint); // 2026-11-17 (Laurent): sprinting in shallow water is allowed again (CONFIG.hazards.flood.sprint; was R575)
    var sprintSpeed = stam ? stam.sprintSpeed(C.walkSpeed, C.sprintSpeed) : C.sprintSpeed;
    var speed = crouching ? C.crouchSpeed : sprinting ? sprintSpeed : gait ? gait.speed : C.walkSpeed;
    if (CONFIG.stats && CONFIG.stats.fx) speed *= CONFIG.stats.fx.speedMul; // 2026-11-29: the Speed stat (walk, sprint, crouch)
    if (a.aimMul && p.onGround) speed *= a.aimMul; // 2026-11-21: aiming a gun slows you (CONFIG.aim.walkMul; Predator and Light Stocks quicken it); 2026-12-02 (Laurent): not in mid-air
    if (p.wading) { var wfx = CONFIG.stats && CONFIG.stats.fx, wslow = 1 - CONFIG.hazards.flood.speedMul; speed *= 1 - wslow * (wfx && wfx.wadeSlowMul != null ? wfx.wadeSlowMul : 1); } // R575: 60% of walking (crouch-walking, sprinting) pace; 2026-11-29: Speed shrinks the slowdown (R1976)
    if (p.slowT > 0) speed *= typeof HealthRules !== 'undefined' ? HealthRules.slowFactor(p, C.hurtSlow.factor) : C.hurtSlow.factor; // hurt: half speed whatever the gait; one factor, never stacked (Injector cuts it)

    var fx = -Math.sin(p.yaw), fz = -Math.cos(p.yaw), rx = Math.cos(p.yaw), rz = -Math.sin(p.yaw);
    var tx = (fx * a.moveZ + rx * a.moveX) * speed, tz = (fz * a.moveZ + rz * a.moveX) * speed;
    if (!p.onGround && a.aim) { // 2026-12-02 (Laurent): aiming in mid-air never slows the jump (a sprint jump keeps its speed; you still steer)
      var tl = Math.hypot(tx, tz), vl = Math.hypot(p.vx, p.vz);
      if (tl > 1e-3 && vl > tl) { tx *= vl / tl; tz *= vl / tl; }
    }
    var k = Math.min(1, C.acceleration * (CONFIG.stats && CONFIG.stats.fx && CONFIG.stats.fx.accelMul || 1) * dt * (p.onGround ? 1 : 0.25)); // 2026-11-29: Speed, full speed sooner (R1976)
    p.vx += (tx - p.vx) * k; p.vz += (tz - p.vz) * k;

    var ox = p.x, oz = p.z;
    p.x += p.vx * dt; p.z += p.vz * dt;
    collide(p, solids);
    var moved = Math.sqrt((p.x - ox) * (p.x - ox) + (p.z - oz) * (p.z - oz));
    p.distance += moved;

    // Jump and gravity. The ground is the floor (0) or the highest box top under the feet.
    var step = C.stepTolerance;
    if (p.onGround) { p.airBase = p.y; p.fallTop = p.y; } // a fall is measured from here (v1.67)
    if (a.jump && p.onGround && !crouching) {
      var jv = C.jumpSpeed;
      if (stam) { stam.spend(stam.cost('jump')); jv = stam.jumpSpeed(jv); } // pay first: the jump that empties the bar is already weaker
      p.vy = jv; p.onGround = false; p.airTime = 0;
    }
    var SS = C.stepSmooth;
    if (p.onGround) {
      var g0 = PropRules.groundAt(solids, p.x, p.z, C.radius, p.y, step);
      // 2026-12-02 (Laurent: stairs): a step down within snapDown keeps you on the ground (no small fall each step)
      if (g0 < p.y - 1e-6 && SS && p.y - g0 <= SS.snapDown) { p.stepEye = (p.stepEye || 0) + (p.y - g0); p.y = g0; }
      else if (g0 < p.y - 1e-6) { p.onGround = false; p.vy = 0; p.airTime = 0; } // walked off an edge: fall
      else { if (SS && g0 > p.y + 1e-6 && g0 - p.y <= SS.max) p.stepEye = (p.stepEye || 0) - (g0 - p.y); p.y = g0; } // a step up: the eye eases up after the feet
    }
    if (p.stepEye) { // the eye catches up with the feet over a step (eyeHeight adds it)
      p.stepEye *= Math.exp(-(SS ? SS.rate : 14) * dt);
      if (SS) p.stepEye = Math.max(-SS.max, Math.min(SS.max, p.stepEye));
      if (Math.abs(p.stepEye) < 1e-4) p.stepEye = 0;
    }
    if (!p.onGround) {
      var prevY = p.y;
      p.vy -= C.gravity * dt; p.y += p.vy * dt; p.airTime += dt;
      // Ceiling: the head stops at the space's ceiling
      var ch = (typeof LevelGraph !== 'undefined' && typeof LEVEL !== 'undefined') ? LevelGraph.ceilAt(LEVEL, p.x, p.z) : null; // F3: open over a shaft
      var head = C.eyeHeight + C.headClearance;
      if (ch !== null && p.vy > 0 && p.y + head > ch) { p.y = ch - head; p.vy = 0; }
      var ground = PropRules.groundAt(solids, p.x, p.z, C.radius, Math.max(prevY, p.y), step);
      if (p.y > p.fallTop) p.fallTop = p.y;
      if (p.vy <= 0 && p.y <= ground) {
        p.y = ground; p.vy = 0; p.onGround = true;
        if (p.airTime > 0.25) emit('land', N.jumpLand);
        p.lastFall = p.fallTop - ground; // fall damage: the game reads fallDrop and clears it (R627)
        if (CONFIG.fall && CONFIG.fall.on && p.lastFall > CONFIG.fall.safe) p.fallDrop = p.lastFall;
        p.airBase = p.fallTop = ground;
      } else if (CONFIG.climb && CONFIG.climb.on && typeof ClimbRules !== 'undefined') {
        // v1.67 (R621, R626, R633 A): automatic ledge grab when you move toward an edge your hands can reach
        var ledge = ClimbRules.findLedge(solids, { x: p.x, y: p.y, z: p.z, vy: p.vy, base: p.airBase },
          { x: fx * a.moveZ + rx * a.moveX, z: fz * a.moveZ + rz * a.moveX }, CONFIG.climb,
          { radius: C.radius, gravity: C.gravity, step: step }, { ceilAt: ceilAt });
        if (ledge) { p.pull = ClimbRules.startPull(p, ledge, CONFIG.climb); p.climbing = true; p.vx = p.vz = p.vy = 0; p.sprinting = false; p.stepTimer = 0; emit('grab', 0); } // F5: the pull-up sound
      }
    }

    // Footsteps: noise depends on how you move (crouch-walking is silent)
    var realSpeed = moved / Math.max(dt, 1e-6);
    if (stam && sprinting && realSpeed > 0.5) stam.drain(CONFIG.stamina.sprintPerSec, dt); // only while actually moving
    p.sprinting = sprinting && realSpeed > 0.5; // really running (Weapons lowers the weapon and cancels a reload)
    if (p.sprinting && gait && SG.sprintResets && p.gait !== SG.ticks) { p.gaitBefore = p.gait; p.gaitResetT = 0; p.gait = SG.ticks; } // R953 (Laurent): sprinting puts the speed gauge back on top speed (not shown: only the wheel shows it, R950)
    if (p.onGround && moving && realSpeed > 0.5) {
      var mode = crouching ? 'crouch' : sprinting ? 'sprint' : 'walk';
      var g = mode === 'walk' ? gait : null; // a standing walk follows the speed gauge (pace, rhythm, sound, noise)
      p.stepTimer += dt;
      p.bobPhase += dt * (g ? g.bob : mode === 'sprint' ? 13 : mode === 'crouch' ? 6 : 9);
      if (p.stepTimer >= (g ? g.interval : N.stepInterval[mode])) {
        p.stepTimer = 0;
        if (g) emit(g.kind, g.noise);
        else emit(mode === 'crouch' ? 'crouchStep' : mode === 'sprint' ? 'sprintStep' : 'walkStep',
          mode === 'crouch' ? N.crouchWalk : mode === 'sprint' ? N.sprint : N.walk);
      }
    } else {
      p.stepTimer = 0;
    }
    p.noise = Math.max(0, p.noise - dt * 6); // meter decay
  }

  // 2026-11-27 (Depot, swim-build-plan.md W2, R1680 to R1689): one step on deep water's surface. p.water: the deep flood under you
  // (game.js sets it from SwimRules.deepFloor). Returns false when you are not swimming (still falling toward the water, or the
  // ground under you too high to swim), so the walk step runs instead. On the surface: no gravity, the surface holds you at the
  // float line (a fall in dips you and bobs you back up, no fall damage), slow strokes, the crawl on Sprint paid in stamina, no
  // jumping or crouching; the ledge grab reaches edges up to CONFIG.swim.climb.reachAbove over the water to climb out.
  function swimStep(p, a, dt, solids, emit, stam) {
    var S = CONFIG.swim, C = CONFIG.player, f = p.water, step = C.stepTolerance;
    var ground = PropRules.groundAt(solids, p.x, p.z, C.radius, p.y, step), fy = SwimRules.floatY(f, C.eyeHeight, S);
    if (f.depth - ground < S.minDepth - 1e-6) { if (p.swimming) { p.swimming = false; p.onGround = false; p.vy = 0; p.airTime = 0; p.airBase = p.fallTop = p.y; } return false; }
    if (!p.swimming) {
      if (p.y > fy + 1e-3) return false; // still in the air over the water: fall on until the float line
      var impact = Math.max(0, -p.vy);
      p.swimming = true; p.swim = { y: p.y, vy: -Math.min(impact, 8) * 0.5, phase: 0, splash: impact, style: 'breast', moving: false, t: 0 };
      p.onGround = false; p.vy = 0; p.airTime = 0; p.fallDrop = 0; p.airBase = p.fallTop = fy; p.stepTimer = 0; // the water ends a fall: no fall damage
      p.crouchAmt = 0;
      emit('splashIn', S.noise.splashIn * Math.min(1, 0.35 + impact / 9));
    }
    var sw = p.swim;
    sw.t += dt;
    // 2026-11-27 (Whipfins, R1695 A, R1698): held, you are dragged down to the bottom; freed, you float back up to the surface.
    // game.js sets p.under = { mode: 'drag' | 'rise' }. No strokes, no climbing out meanwhile; you can still look and swing.
    if (p.under && typeof WhipfinRules !== 'undefined') {
      var W = CONFIG.whipfins;
      p.vx *= Math.max(0, 1 - 4 * dt); p.vz *= Math.max(0, 1 - 4 * dt);
      p.x += p.vx * dt; p.z += p.vz * dt; collide(p, solids);
      if (p.under.mode === 'drag') p.y = WhipfinRules.dragY(p.y, ground + (W.hold.floorGap || 0), dt, W); // it stops over the floor: its body hangs under you
      else { p.y = WhipfinRules.riseY(p.y, fy, dt, W); if (p.y >= fy - 1e-6) { p.under = null; sw.vy = 0; } }
      sw.y = p.y; sw.moving = false; sw.phase = 0;
      p.sprinting = false; p.wading = false;
      p.noise = Math.max(0, p.noise - dt * 6);
      return true;
    }
    var D = S.dive;
    if (D && D.on && !sw.dive && a.diveDown) { sw.dive = true; sw.vy = 0; sw.diveVy = 0; emit('swimStroke', S.noise.stroke); } // 2026-11-29 (R2008 A): Crouch held on the surface dives
    if (sw.dive) return diveStep(p, a, dt, solids, emit, stam, ground, fy);
    var moving = Math.abs(a.moveX) + Math.abs(a.moveZ) > 0.05;
    var stamOk = !stam || !stam.empty(), crawl = !!a.sprint && a.moveZ > 0.2 && stamOk;
    sw.style = crawl ? 'crawl' : 'breast'; sw.moving = moving;
    var spd = SwimRules.speed(crawl, true, S) * SwimRules.surge(sw.phase, S) * (CONFIG.stats && CONFIG.stats.fx && CONFIG.stats.fx.swimMul || 1); // 2026-11-29: Speed swims faster (R1976)
    var mz = a.moveZ < 0 ? a.moveZ * S.backMul : a.moveZ, mx = a.moveX * S.backMul;
    var fx = -Math.sin(p.yaw), fz = -Math.cos(p.yaw), rx = Math.cos(p.yaw), rz = -Math.sin(p.yaw);
    var tx = (fx * mz + rx * mx) * spd, tz = (fz * mz + rz * mx) * spd, k = Math.min(1, S.accel * dt);
    p.vx += (tx - p.vx) * k; p.vz += (tz - p.vz) * k;
    var ox = p.x, oz = p.z;
    p.x += p.vx * dt; p.z += p.vz * dt;
    collide(p, solids);
    var moved = Math.sqrt((p.x - ox) * (p.x - ox) + (p.z - oz) * (p.z - oz));
    p.distance += moved;
    SwimRules.bob(sw, fy, dt, S); p.y = sw.y;
    if (crawl && moved > 1e-4 && stam) stam.drain(S.sprintDrain, dt);
    p.sprinting = false; p.wading = false; // the weapon is put away (game.js); nothing reads a sprint here
    if (SwimRules.strokeStep(sw, dt, moving, sw.style, S)) emit(crawl ? 'swimCrawl' : 'swimStroke', crawl ? S.noise.crawl : S.noise.stroke);
    // Climbing out (R1680): the ledge grab from the surface, reaching up to reachAbove over the water
    if (CONFIG.climb && CONFIG.climb.on && typeof ClimbRules !== 'undefined' && moving && a.moveZ > 0.2) {
      var hy = SwimRules.reachFrom(f, S);
      var ledge = ClimbRules.findLedge(solids, { x: p.x, y: hy, z: p.z, vy: 0, base: hy }, { x: fx * a.moveZ + rx * a.moveX, z: fz * a.moveZ + rz * a.moveX },
        CONFIG.climb, { radius: C.radius, gravity: C.gravity, step: step }, { ceilAt: ceilAt });
      if (ledge) {
        p.pull = ClimbRules.startPull(p, ledge, CONFIG.climb); p.pull.time = S.climb.time; p.pull.dip = S.climb.eyeDip; p.pull.fromWater = true;
        p.climbing = true; p.swimming = false; p.vx = p.vz = p.vy = 0; p.stepTimer = 0; emit('grab', 0);
      }
    }
    p.noise = Math.max(0, p.noise - dt * 6);
    return true;
  }

  // 2026-11-29 diving (R2008 A, R2009): one step under the water. You swim where you look (forward and back follow the pitch),
  // Jump held swims up and Crouch held down (CONFIG.swim.dive), between the bottom and the float line; back at the float line
  // you are on the surface again. Strokes, the crawl on Sprint and stamina as on the surface; no climbing out from under the water.
  function diveStep(p, a, dt, solids, emit, stam, ground, fy) {
    var S = CONFIG.swim, D = S.dive, sw = p.swim;
    var moving = Math.abs(a.moveX) + Math.abs(a.moveZ) > 0.05 || !!a.diveUp || !!a.diveDown;
    var stamOk = !stam || !stam.empty(), crawl = !!a.sprint && a.moveZ > 0.2 && stamOk;
    sw.style = crawl ? 'crawl' : 'breast'; sw.moving = moving;
    var spd = SwimRules.speed(crawl, true, S) * SwimRules.surge(sw.phase, S) * (CONFIG.stats && CONFIG.stats.fx && CONFIG.stats.fx.swimMul || 1);
    var mz = a.moveZ < 0 ? a.moveZ * S.backMul : a.moveZ, mx = a.moveX * S.backMul, cp = Math.cos(p.pitch || 0);
    var fx = -Math.sin(p.yaw), fz = -Math.cos(p.yaw), rx = Math.cos(p.yaw), rz = -Math.sin(p.yaw);
    var tx = (fx * mz * cp + rx * mx) * spd, tz = (fz * mz * cp + rz * mx) * spd, k = Math.min(1, D.accel * dt);
    var ty = SwimRules.diveVy(p.pitch, mz, spd, a.diveUp, a.diveDown, D);
    p.vx += (tx - p.vx) * k; p.vz += (tz - p.vz) * k; sw.diveVy += (ty - sw.diveVy) * k;
    var ox = p.x, oz = p.z;
    p.x += p.vx * dt; p.z += p.vz * dt;
    p.y = SwimRules.diveY(p.y + sw.diveVy * dt, ground, fy, D);
    if (p.y <= ground + D.floorGap + 1e-6 && sw.diveVy < 0) sw.diveVy = 0;
    collide(p, solids);
    var moved = Math.sqrt((p.x - ox) * (p.x - ox) + (p.z - oz) * (p.z - oz));
    p.distance += moved;
    if (crawl && moved > 1e-4 && stam) stam.drain(S.sprintDrain, dt);
    p.sprinting = false; p.wading = false;
    if (SwimRules.strokeStep(sw, dt, moving, sw.style, S)) emit(crawl ? 'swimCrawl' : 'swimStroke', (crawl ? S.noise.crawl : S.noise.stroke) * D.noiseMul);
    sw.y = p.y;
    if (SwimRules.surfaced(p.y, fy, D) && !a.diveDown && sw.diveVy >= 0) { sw.dive = false; sw.y = p.y; sw.vy = sw.diveVy; sw.diveVy = 0; } // back on the surface: the float line's bob takes you
    p.noise = Math.max(0, p.noise - dt * 6);
    return true;
  }

  // Ceiling height at (x, z), or null outside the level (for the ledge grab's headroom)
  function ceilAt(x, z) {
    if (typeof LevelGraph === 'undefined' || typeof LEVEL === 'undefined') return 99;
    return LevelGraph.ceilAt(LEVEL, x, z); // F3: a shaft opens the ceiling up to the floor above
  }

  // One step of a pull-up onto a ledge (rules/climb.js). At the end you stand on the top; heard like a landing.
  function pullStep(p, dt, emit) {
    var CC = CONFIG.climb;
    p.pull.t += dt;
    var q = ClimbRules.pullPos(p.pull, CC);
    p.x = q.x; p.y = q.y; p.z = q.z; p.climbDip = p.pull.dip != null ? q.dip * p.pull.dip / CC.eyeDip : q.dip; // 2026-11-27: out of the water, a deeper dip
    p.vx = p.vz = p.vy = 0; p.sprinting = false; p.stepTimer = 0;
    if (q.done) {
      p.pull = null; p.climbing = false; p.climbDip = 0;
      p.onGround = true; p.airTime = 0; p.airBase = p.fallTop = p.y; // a grab ends a fall: no fall damage
      p.pulledUp = true; // F5: the game plays the pull-up sound (from the grab), not a landing, unless it is in the shaft (the clang)
      emit('land', CONFIG.noise.jumpLand); // [CLAUDE: decisions 2026-11-17] heard like a landing; in a shaft the game makes it 12 m on both floors (R622, F3)
    }
    p.noise = Math.max(0, p.noise - dt * 6);
  }

  // 2026-11-22 sitting (CONFIG.seats): glide down onto the seat, stay, glide back up to where you stood; counted as crouched
  function seatK(s) { var B = CONFIG.seats.blend, k = s.phase === 'sit' ? 1 : Math.min(1, s.t / B); if (s.phase === 'up') k = 1 - k; return k * k * (3 - 2 * k); }
  function seatedStep(p, dt) {
    var s = p.seat;
    s.t += dt;
    if (s.phase === 'down' && s.t >= CONFIG.seats.blend) s.phase = 'sit';
    var k = seatK(s);
    if (s.phase === 'down') p.yaw = s.yawFrom + SeatRules.wrap(s.yaw - s.yawFrom) * k; // you turn to face the seat's front as you sit
    else if (s.phase === 'sit') p.yaw = SeatRules.clampYaw(CONFIG.seats, s, p.yaw);
    p.x = s.out.x + (s.x - s.out.x) * k; p.z = s.out.z + (s.z - s.out.z) * k;
    p.vx = p.vz = p.vy = 0; p.onGround = true; p.sprinting = false;
    p.crouchAmt = Math.max(p.crouchAmt, k);
    p.noise = Math.max(0, p.noise - dt * 6);
    if (s.phase === 'up' && s.t >= CONFIG.seats.blend) { p.x = s.out.x; p.z = s.out.z; p.crouchAmt = 0; p.seat = null; }
  }

  function eyeHeight(p) {
    var C = CONFIG.player;
    if (p.seat) { var k = seatK(p.seat), stand = p.y + C.eyeHeight; return stand + (p.seat.y + CONFIG.seats.eye - stand) * k; }
    var bob = p.onGround ? Math.sin(p.bobPhase) * C.headBob * (1 - p.crouchAmt * 0.5) : 0;
    if (p.swimming && p.swimView) bob += p.swimView.y; // 2026-11-27: the stroke's bob (anim/swim-anim.js)
    return p.y + C.eyeHeight + (C.crouchEyeHeight - C.eyeHeight) * p.crouchAmt + bob - (p.climbDip || 0) + (p.stepEye || 0); // stepEye: 2026-12-02 stairs smoothing
  }

  // F3 (v1.67): move a climber to the other floor's coordinates (rules/shaft.js cross): everything measured in x and y moves
  // with it, so a pull-up or a fall carries on across the line.
  function shift(p, dx, dy) {
    p.x += dx; p.y += dy; p.airBase += dy; p.fallTop += dy;
    if (p.pull) { p.pull.from.x += dx; p.pull.from.y += dy; p.pull.to.x += dx; p.pull.to.y += dy; }
  }

  // 2026-11-18: where the head (eye) is with the lean (p.lean -1..1, CONFIG.player.lean): the camera, your shots and what
  // enemies can see of you (Laurent: "leaning out should expose you to them")
  function headAt(p) {
    var LN = CONFIG.player.lean, l = p.lean || 0;
    return { x: p.x + Math.cos(p.yaw) * l * LN.dist, y: eyeHeight(p) - Math.abs(l) * LN.drop, z: p.z - Math.sin(p.yaw) * l * LN.dist };
  }

  return { create: create, reset: reset, update: update, eyeHeight: eyeHeight, headAt: headAt, collide: collide, shift: shift };
})();
