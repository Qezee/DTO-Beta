// Despite the Odds — all tunable numbers live here.
// Units: metres, seconds, health points. Edit freely; reload the page to apply.
var CONFIG = {
  // The Vault (Laurent, 2026-11-13): things we made but don't want in the game for now. A vaulted weapon keeps its
  // code, model, sounds and settings below, but is left out of the test key L, the loot tables and the found-weapon
  // list (the end of this file strips it). To unvault: take its id out of this list. Register: ../vault/VAULT.md
  vault: ['axe', 'hammer'],

  // UI look (Laurent 2026-11-18, R720 to R731; look sheet tools/ui-look-sheet.html): amber, full CRT on menus and the inventory,
  // CRT inside the HUD boxes only at half strength, Saira Condensed labels + IBM Plex Mono numbers (vendor/fonts), minimal HUD.
  ui: {
    // 2026-11-28 (Laurent): the quick slots bottom right with their keys, small (ui.js quickHud; sizes in ui-look.css #quickHud) [CLAUDE: on, nameLetters]
    quickHud: { on: true, nameLetters: 6 },
    anatomy: { scan: true }, // 2026-11-24 (Laurent): the CHARACTER tab's anatomy chart (anatomy.js); scan: a faint line sweeps down the skeleton now and then
    // 2026-11-20 UI revamp (Laurent: gritty hyper sci-fi, gauges, uneven bevelled corners, brutalism, amber first; look sheet
    // tools/ui-revamp-sheet.html, plan ui-revamp-plan.md). Cuts and glow are in ui-look.css (the revamp section at its end).
    kit: {
      statBar: 10,      // [CLAUDE] stat points that fill a CHARACTER stat bar (no cap on stats; past it the bar stays full)
      tabKeys: ['q', 'e'] // R1024 default: keys that step the HUB tabs (the pad uses LB / RB); the HUB has no lean
    },
    // UI palettes (2026-11-21, Laurent; look sheet tools/ui-palette-sheet.html). main = frames, slabs, picked tab, gauges, labels;
    // second = accent (tick rulers, the log rail, button edges); third = read-outs (names, values, highlights); warn = danger.
    // player: every screen except the HUB's TRADERS page, which takes the picked trader's palette (R1031, Laurent: whole TRADERS page).
    colour: 'player', // 2026-11-23 (Laurent): the player's UI colour when the save has none: a palettes key (inventory, HUB Raid screen, watch face; ui-look.js colourKey)
    palettes: {
      player:   { main: '#f0b43c', second: '#ff4a4a', third: '#f2f2f2', warn: '#e0503c' }, // Amber / Red / White
      oldMan:   { main: '#f2f2f2', second: '#f2f2f2', third: '#f2f2f2', warn: '#ff8a2a' }, // all White, danger Orange (2026-11-21, Laurent: the orange try made official; was Red, R1028)
      doctor:   { main: '#4aa8ff', second: '#f2f2f2', third: '#f2f2f2', warn: '#ff4a4a' }, // Blue / White / White, danger Red (2026-11-21, Laurent: item names white, not red; was Red 3rd)
      matron:   { main: '#b46cff', second: '#3fd6c6', third: '#ff6ec7', warn: '#ff6ec7' }, // Purple / Teal / Pink (2026-11-21, Laurent: the teal experiment made official; was Blue 2nd, R1029)
      prisoner: { main: '#ff4a4a', second: '#b46cff', third: '#f2f2f2', warn: '#f2f2f2' }, // Red / Purple / White, danger White
      scrapper: { main: '#b8f53a', second: '#8f9aa6', third: '#f2f2f2', warn: '#ff4a4a' }  // Lime / Steel / White, danger Red: the Phosphor palette (2026-11-21, Laurent; was Green / Blue / Amber)
    },
    // EXPERIMENTAL palettes (Laurent 2026-11-21: "keep these only experimental"): off by default; the approved ones above stay.
    // Each set names its trader; tryPalettes = a set's key (or the debug panel's "Experimental palettes" row) swaps that one set
    // in everywhere the palettes show (TRADERS page, the watch colour); '' = all approved. Earlier: the Matron's teal try became
    // her approved palette; the Scrapper's try was dropped; the Old Man's orange try became his (amber dropped).
    tryPalettes: '',
    palettesTry: {
      // empty: the Old Man's orange try became his approved palette (2026-11-21); the amber try was dropped
    },
    fullHud: false,     // R729: false = only health and stamina (vertical bars, bottom left); the debug panel's "Full HUD" turns the rest back on
    // 2026-11-20 (Laurent): the speed gauge on the HUD (breaks the no-HUD rule on purpose): a faint grey line on the left edge
    // with a short dot per tick (CONFIG.player.speedGauge). It shows only when you use the mouse wheel, stays `show` s, then
    // fades out (R950). When the health bar shows (Full HUD, inventory A), it sits between the bar and the screen's left edge.
    speedGauge: {
      pos: 'bottom',    // R950 (Laurent): bottom left edge. 'middle' (half way down) is kept in the debug panel
      left: 9,          // px from the left edge
      gap: 11,          // px between ticks
      show: 3,          // R950 (Laurent): s on screen after the last wheel step
      fade: 0.8         // s the fade-out takes [CLAUDE]
    },
    crt: {
      on: true,         // full CRT layer over the menus, the pause screen, the death / extracted screens and the inventory
      noise: 0.05,      // noise layer opacity (0 to 1)
      noiseMs: 60,      // a new noise frame every this many ms
      scan: 0.34,       // scanline darkness on the menus (0 to 1)
      hudScale: 0.5,    // R728: the HUD boxes get the scanlines and glow at this share of the menus' strength
      flicker: true,    // a small brightness flicker on the menus
      roll: true        // the faint bright band rolling down the menus
    },
    deadPopFirst: 0.6,  // death screen: s before the first warning pop-up
    deadPopGap: 0.35    // death screen: s between pop-ups (each plays the uiClack cue, R730)
  },

  version: 'Cycle 1 · Milestone 5 · playtest build 7 (Intensity Director, brief v0.78)',

  // 2026-11-26 (Laurent: fix the demo blockers): the demo build. The demo export sets demo: true; ?demo=1 in the address
  // shows the demo build locally. Demo: no debug panel and no test keys (~ debug, J mark spawn, K max spawn, M random
  // weapon), their rows gone from the controls table, and the map list is only CONFIG.level.finalMaps (no server listing,
  // no test maps, no FINAL / (default) tags), so the game runs from any plain web host with the maps in maps/.
  build: {
    demo: true, // set by tools/export-demo.sh
    demoVersion: 'Despite the Odds Demo', // 2026-11-26 (Laurent): the title line in the demo (in place of `version`)
    // 2026-11-26 (Laurent, R1572, demo-console.js): the hidden debug console, in both builds; hold every key in `keys` (KeyboardEvent.code,
    // a list = any of them) for holdS seconds, in the menu, the HUB or a raid. Its buttons: god mode, add Bolts, unlock all maps, finish quests.
    console: { keys: [['ShiftLeft', 'ShiftRight'], 'Digit3', 'Space'], holdS: 1.5, bolts: 100 }
  },

  // 2026-11-26 (Laurent): a new save fades to black, shows this line, then the player spawns in the HUB ship (hub.js intro).
  // fadeS: to black and back out [CLAUDE]; showS: the line on screen [CLAUDE]. Only for a save just made, never on CONTINUE.
  intro: {
    text: "Welcome to the HUB Mercenary, whenever you're ready, the Old Man has some quests for you.", // [FIXED] Laurent's words
    fadeS: 1.0, showS: 5.0
  },

  // 2026-11-26 (Laurent, R1573): the death screen says what killed you, "KILLED BY: <name>". game.js blame(cause) names the last thing that
  // hurt you; a Pirate is 'pirate:<type>'. Unknown causes show nothing. [CLAUDE: 'cough' (Spring Sticks) and 'blast' (a blast with no grenade)]
  death: {
    // 2026-11-27 (Laurent): when you die the screen fades to black over screenDelay s (the scream plays), then the death screen shows
    // over the black. The airlock closing has its own fade (CONFIG.extract.blackoutTime) and shows the screen at once.
    screenDelay: 1.5,
    causes: {
      astropod: 'ASTROPOD', mangler: 'MANGLER', centipede: 'CENTIPEDE', hatchling: 'TINY CENTIPEDES', leech: 'LEECH',
      'pirate:rat': 'RAT', 'pirate:bandit': 'BANDIT', 'pirate:seeker': 'SEEKER', 'pirate:hunter': 'HUNTER', 'pirate:raider': 'RAIDER',
      'pirate:raiderLeader': 'RAIDER LEADER', 'pirate:rogue': 'ROGUE', 'pirate:mercenary': 'MERCENARY', 'pirate:exMarine': 'EX-MARINE',
      pirate: 'PIRATE', fall: 'A FALL', fire: 'FIRE', shock: 'ELECTRIC SHOCK', grenade: 'YOUR OWN GRENADE', blast: 'A BLAST',
      cough: 'SPRING STICKS', airlock: 'THE AIRLOCK CLOSED',
      bleed: 'BLED OUT' // 2026-11-28 Bleeds [CLAUDE: wording]
    }
  },

  player: {
    walkSpeed: 4.0,          // m/s
    sprintSpeed: 6.5,        // m/s
    crouchSpeed: 1.8,        // m/s (crouch-walking is silent: see noise.crouchWalk)
    // 2026-11-20 (Laurent): the speed gauge. The mouse wheel steps your walking pace from full walk (top tick) down to
    // crouch speed (bottom tick); speed, footstep sound, step rhythm and how far you are heard follow at once (rules/gait.js).
    // Shift still sprints and Ctrl / C still crouches, whatever the gauge says. Drawn on the HUD (CONFIG.ui.speedGauge).
    speedGauge: {
      on: true,              // false = the wheel switches weapons again (as before 2026-11-20)
      ticks: 10,             // [CLAUDE] levels on the gauge: 10 = walkSpeed, 1 = crouchSpeed (about 0.24 m/s a tick)
      start: 10,             // R953 (Laurent): every run starts at the top tick (full walk)
      sprintResets: true,    // R953 (Laurent): sprinting puts the gauge back on the top tick
      padDouble: 0.3,        // R955 A (Laurent): on the pad, a double-press of L3 within this many s toggles top / bottom tick
                             // (a single press still sprints; the second press of a double never sprints) [CLAUDE: the window]
      wheelPerTick: 40,      // [CLAUDE] wheel distance (deltaY) for one tick; one mouse notch is about 100 in Chrome, so a notch = a tick or two on a trackpad-light mouse
      invert: false,         // false = wheel up (away from you) speeds up
      stepVol: { crouch: 0.15, walk: 0.6 },   // your own footstep's loudness at the bottom and top tick (game.js used 0.15 and 0.6)
      hazardVol: { crouch: 0.55, walk: 0.85 } // the same on water, glass and grating
    },
    acceleration: 28,       // how fast you reach full speed (higher = snappier)
    jumpSpeed: 4.6,          // m/s upward
    gravity: 13,             // m/s²
    radius: 0.35,            // collision size
    stepTolerance: 0.05,     // m: a box whose top is this close to your feet doesn't block you (no automatic step-up)
    lintelReach: 1.0,        // m [CLAUDE] 2026-11-28: the wall over a doorway stops you once your feet are within this of its underside (climbed up beside the door), never on an ordinary jump (peak 0.81 m; lowest doorway 2.1 m)
    nearSolids: 4,           // m [CLAUDE] 2026-11-24 performance: each frame the player's step and push-out read only the solids within this of you (a frame's move is well under 1 m)
    weaponNear: true,        // [CLAUDE] 2026-11-24 performance part 5: the low-ready check and the Torch's floor fire read only the boxes near them (game.js weaponNear); false = the whole list, to compare
    headClearance: 0.15,     // m above the eye: top of the head, for hitting the ceiling when jumping
    eyeHeight: 1.6,
    crouchEyeHeight: 1.0,
    crouchBlendSpeed: 8,     // how fast you crouch / stand
    mouseSensitivity: 0.0022,// radians per pixel
    gamepadLookSpeed: 2.6,   // radians per second at full stick
    // Feedback Round 01 #4: pause-menu sensitivity sliders, multipliers on mouseSensitivity and gamepadLookSpeed,
    // remembered in this browser (localStorage key). Range and steps [CLAUDE]
    sensitivity: { min: 0.25, max: 3.0, step: 0.05, padStep: 0.1, storageKey: 'dto-settings',
      ranges: { kick: { min: 0, max: 1.5, step: 0.05, padStep: 0.1 }, // R377: SCREEN KICK, 0 = off
        leanToggle: { min: 0, max: 1, step: 1, padStep: 1 },  // 2026-11-18 (Laurent): 0 = hold to lean, 1 = tap to toggle
        leanSwap: { min: 0, max: 1, step: 1, padStep: 1 },  // 2026-11-18 (Laurent): 1 = Q leans right, E leans left
        crouchToggle: { min: 0, max: 1, step: 1, padStep: 1 }, // 2026-11-28 (Laurent, R1877): 0 = hold the crouch key, 1 = press to toggle (the pad's B toggles either way)
        aimToggle: { min: 0, max: 1, step: 1, padStep: 1 },   // 2026-11-28 (Laurent): 0 = hold right click / LT to aim, 1 = press to toggle (every mode)
        watchToggle: { min: 0, max: 1, step: 1, padStep: 1 }, // 2026-11-18 (R742): 0 = hold to raise the watch, 1 = tap to toggle
        // 2026-11-24 performance part 5 (Laurent: "Yes, add it"): PIXEL RATIO CAP, the most pixels drawn per screen point
        // (the screen's own ratio is used when lower; a Retina Mac is 2). Fewer = faster, softer. def 1.5 = what the game always used [CLAUDE: range and step]
        pixelCap: { min: 0.5, max: 2, step: 0.25, padStep: 0.25, def: 1.5 },
        // 2026-11-25 (Laurent): accessibility settings. FIELD OF VIEW in degrees (def = CONFIG.aim.fov; the aimed view keeps its share, aimFov / fov),
        // BRIGHTNESS a multiplier on the 3D view (1 = as drawn), WILL MODE 0 / 1 (the keys in CONFIG.player.willKeys, rules/keybinds.js) [CLAUDE: ranges and steps]
        fov: { min: 60, max: 110, step: 1, padStep: 5, def: 75, unit: 'deg' },
        // 2026-11-28 (Laurent): ADS FIELD OF VIEW, the aimed view in degrees (def = CONFIG.aim.aimFov); never wider than FIELD OF VIEW [CLAUDE: range and step]
        adsFov: { min: 30, max: 110, step: 1, padStep: 5, def: 55, unit: 'deg' },
        brightness: { min: 0.5, max: 2, step: 0.05, padStep: 0.1, def: 1 },
        willMode: { min: 0, max: 1, step: 1, padStep: 1 },
        // 2026-11-26 (Laurent): AMBIENT HUM, the ship's ambient bed (raid maps and the HUB) as a share of its CONFIG.audio level; 1 = 100% [CLAUDE: range and step]
        ambient: { min: 0, max: 2, step: 0.05, padStep: 0.1, def: 1, unit: 'pct' } } },
    // 2026-11-18 (Laurent): lean left / right, keyboard only (no lean on the controller). Interact moved to F, melee to X,
    // quick-heal to H. The eye slides sideways and the view rolls; a wall stops the eye short (a ray from the eye).
    // Amounts and speed [CLAUDE]
    // 2026-11-26 (Laurent): WILL MODE changes only these actions' main keys (WASD to ESDF, lean to W and R, interact to G,
    // reload to Q, throw to A); every other key stays as standard
    willKeys: { forward: 'KeyE', left: 'KeyS', back: 'KeyD', right: 'KeyF', leanLeft: 'KeyW', leanRight: 'KeyR', interact: 'KeyG', reload: 'KeyQ', throw: 'KeyA' },
    lean: {
      keyLeft: 'KeyQ', keyRight: 'KeyE',
      dist: 0.32,            // m the eye slides sideways at full lean
      roll: 0.17,            // rad the view tilts at full lean (about 10 degrees)
      drop: 0.04,            // m the eye dips at full lean
      speed: 9,              // how fast the lean comes in and goes out (1/s; about 0.3 s)
      wallGap: 0.15,         // m the eye keeps from a wall it leans toward
      rayStep: 0.1,          // m between the three wall rays (along the view): catches the notches of a slanted wall's box row
      sprintCancels: true    // sprinting stands you up straight (and ends a toggled lean)
    },
    // 2026-11-28 (Laurent: "Middle mouse button to free look ... swivel their head on either side while sprinting"): hold the
    // middle mouse button and the mouse turns only the head; the body (and your run, shots and reach) keeps facing ahead. Let go
    // and the head swings back. Works walking too; aiming down sights ends it. Mouse only (no pad button yet) [CLAUDE numbers]
    freeLook: {
      on: true,
      maxYaw: 1.75,          // rad the head turns to either side at most (about 100 degrees: a look over the shoulder)
      returnSpeed: 10        // how fast the head swings back to the front once let go (1/s; about 0.3 s)
    },
    gamepadDeadzone: 0.15,
    // Round 24: Laurent's Xbox layout. A jump, X tap reload / hold interact, Y switch weapon, B crouch toggle;
    // in the inventory, looting and menus the right stick moves a highlight (D-pad too)
    pad: {
      reloadHold: 0.5,       // s: X held this long = reload [FIXED: Round 25, was R90's interact hold]; a tap on something interacts at once
      discardHold: 0.5,      // s: B held this long in the inventory drops the highlighted item [R93]
      doubleTap: 0.35,       // s between two A taps for a double tap (CLAUDE)
      navThreshold: 0.5,     // stick push that counts as a step (CLAUDE)
      navRepeatDelay: 0.3,   // s before a held stick starts repeating (CLAUDE)
      navRepeat: 0.12        // s between repeated steps (CLAUDE)
    },
    interactRange: 2.5,      // m, to doors and containers
    doorReach: 1.7,          // m, to a door's centre: open, close, use a key (2026-11-28, Laurent: "Reduce range player can interact with doors"; was interactRange 2.5) [CLAUDE amount]
    weaponSlots: 2,          // weapons held at once [FIXED]; others you pick up go in the grid
    // 2026-11-21 (Laurent): extra keys for the same actions; the main keys (L, Y, T, Z, H) still work. These digits are
    // never weapon slots (there are only 2).
    extraKeys: {
      lowReady: ['Digit7'],    // low ready toggle (main: L)
      gunLight: ['Digit8'],    // weapon flashlight / Laser Tip toggle (main: Y)
      flashlight: ['Digit9'],  // head flashlight toggle (main: T)
      watch: ['Digit0'],       // look at the watch, hold or toggle as the setting says (main: Z)
      useMed: ['Minus']        // quick heal (main: H)
    },
    invMoveSpeed: 1.0,       // R35: movement with the inventory open, x walk speed (no sprint or jump)
    maxHp: 50,               // [FIXED: Laurent 2026-11-17, official] (was 100, then 25 and 50 for testing). Shown as hpBars bars (D4)
    // Laurent 2026-11-12: any damage slows the player to half speed (walk, sprint, crouch); a new hit restarts the timer, no stacking.
    hurtSlow: { factor: 0.5, time: 2.0 },   // time: s the slow lasts after the last hit [CLAUDE]
    hpBars: 10,
    // Feedback Round 01 #5 (R324): each Astropod bite jolts the camera away from it and flashes the screen red [CLAUDE numbers].
    // pitch / yaw / roll: rad at the start of a kick; push: m the eye is shoved away; a kick is a shake at freq Hz dying at decay /s
    // over time s; flash: added to the red edge (0..1, on top of the steady hurt glow), fading at flashFade /s; maxKicks at once
    biteHit: { pitch: 0.035, yaw: 0.03, roll: 0.045, push: 0.05, freq: 7, decay: 9, time: 0.5, flash: 0.55, flashMax: 0.8, flashFade: 2.5, maxKicks: 4 },
    // 2026-11-22 (Laurent): the screen edge tints by what hurt you: red when hit, orange when burnt (floor fire, Flame Grenade),
    // light blue when shocked (live cables, live water). Each kind has its own glow (same strength and fade as the red);
    // colour: the edge colour at full strength, inner: share of the screen from the centre left clear (0..1) [CLAUDE shades]
    hitTint: { hit: { colour: 'rgba(170,20,10,0.75)', inner: 0.45 }, fire: { colour: 'rgba(255,120,10,0.75)', inner: 0.45 }, shock: { colour: 'rgba(120,200,255,0.75)', inner: 0.45 } },
    headBob: 0.035,          // m; 0 to disable
    armourLevel: 0           // Armour Level with no armour worn (R412: worn armour sets its own, CONFIG.armour.stats; Astropod bites have Penetration 1)
  },
  // Ledge grab (brief v1.67, R621, R626, R628, R633; floor-links-build-plan.md F1). In the air, moving toward the edge of any box
  // (crate, prop, raised floor, step, container) your jump can't clear but your hands can reach, you grab it and pull up (rules/climb.js).
  climb: {
    on: true,
    maxLedge: 1.5,           // m above the ground you jumped from [FIXED: R621 "about 1.5 m"]
    reach: 0.75,             // m: your hands reach this far above your feet in the air; the jump peaks at 0.81 m, so 1.5 m tops are just in reach [CLAUDE]
    clearMargin: 0.1,        // m: a top this far under your jump's peak is cleared by the jump itself: you land on it, no grab [CLAUDE]
    minRise: 0.1,            // m: a top less than this above your feet is a landing, not a grab [CLAUDE]
    grabDist: 0.3,           // m: the edge must be this close to your body (past your radius) [CLAUDE]
    facing: 0.5,             // how squarely you move toward the edge (1 = straight at it, 0.5 = within 60 degrees) [CLAUDE: R633 A]
    minPush: 0.3,            // stick or key push toward it (0..1) [CLAUDE]
    headroom: 1.75,          // m free above the top to stand there (eye 1.6 + head 0.15) [CLAUDE]
    inset: 0.45,             // m past the edge where you end up (your radius 0.35 + 0.1) [CLAUDE]
    time: 0.8,               // s for the pull-up [CLAUDE: decisions 2026-11-17]
    risePart: 0.6,           // share of the pull-up spent rising before you move over the edge [CLAUDE]
    eyeDip: 0.25,            // m the eye sinks mid pull-up, the body bent over the edge [CLAUDE]
    // 2026-11-28 (Laurent: "the legs shouldn't disappear from body, make an animation only seen from player's POV for the mantling
    // interaction"): the pull-up seen from your eyes. The weapon goes out of sight, both gloved hands come up and slap onto the edge,
    // stay planted on the top while you rise and push you over (they slide away under the view), and the weapon comes back up.
    // Your standing legs stay on: they hang, the lead knee comes up onto the top, the trailing leg swings over after it.
    // u = share of the pull-up (CONFIG.climb.time; the rise is risePart of it). [CLAUDE: every number]
    view: {
      on: true,
      hands: {
        reach: 0.16,         // u when the hands land on the edge (they come up from under the view before it)
        release: 0.86,       // u when they lift off the top and drop away
        gone: 0.97,          // u after which they are hidden
        apart: 0.21,         // m each hand from your line to the edge (kept on the box's top)
        inset: 0.05,         // m at least the heel of the hand sits past the edge, on the top
        armReach: 0.7,       // m from the shoulder (shoulderDrop under the eye): the hands reach onto the top as far as this allows,
        shoulderDrop: 0.3,   //   at most maxIn m past the edge
        maxIn: 0.3,
        turnIn: 0.25,        // rad the fingers turn in toward each other
        press: 0.12,         // rad each finger joint bends (fingertips pressing on the top)
        start: [0.24, -0.5, -0.15], // m camera space (right hand; the left is mirrored): where they come up from, under the view
        lift: 0.06,          // m they rise off the top on release
        slap: 0.012          // m they bounce on landing (a spring settles it)
      },
      legs: {
        knee: [0.3, 0.58],   // u from, to: the lead (right) knee comes up toward the top (the rise ends at risePart 0.6)
        kneeUp: [0.42, 0.3], // m lift, forward: where the lead foot is drawn up to (the knee goes onto the top)
        plant: 0.28,         // m past the edge where the lead foot plants on the top
        trail: [0.62, 0.92], // u from, to: the trailing (left) leg swings up and over
        trailDrop: 0.25,     // m the trailing foot hangs below the hips' reach before it swings over
        trailLift: 0.14,     // m it rises at the top of its swing
        settle: 0.9          // u after which both feet ease to their standing spots
      },
      // A ledge is always under your eyes (at most 1.5 m over the ground you jumped from), so the view tips down to the hands as
      // they land (looking straight ahead you see them slap onto the edge) and comes back up as you top out. How far is worked out
      // at each grab: enough to bring the hands margin rad above the bottom of the view, at most maxNod.
      head: {
        maxNod: 0.6,         // rad at most the view tips down (your aim is not moved)
        margin: 0.22,        // rad the hands land above the bottom of the view
        lookIn: 0.2,         // u by which it is tipped fully down
        lookOut: [0.45, 0.8], // u from, to: it comes back up
        roll: 0.035,         // rad it rolls toward the lead knee as it comes up
        push: -0.06          // rad more it tips down as you push over the edge
      },
      raise: 0.25            // s the weapon takes to come back up after (can't fire meanwhile)
    }
    // Noise: heard like a landing (CONFIG.noise.jumpLand) [CLAUDE: decisions 2026-11-17]; the shaft's 12 m (R622) comes in F3.
  },
  // Swimming (2026-11-27, Depot; swim-build-plan.md, R1680 to R1689 on defaults). A flooded space with a Water depth in BluuPrints
  // (`water`, m over its floor) is deep water where that depth is at least minDepth over the ground under you: you swim on the
  // surface (no diving, R1681 A), weapon put away and no items (R1683 A, R1685), breaststroke at swim pace, front crawl on Sprint
  // (R1684 A), climb out onto a landing or raft by the ledge grab (R1680). Pirates and Astropods never go into it (R1686); no Leeches (R1687).
  swim: {
    on: true,
    minDepth: 1.4,           // m of water over the ground under you to swim (chest height on the 1.8 m body) [CLAUDE]
    eyeAbove: 0.22,          // m: your eyes ride this far over the surface [CLAUDE]
    speed: 1.8,              // m/s breaststroke [FIXED: R1682]
    sprintSpeed: 2.8,        // m/s front crawl on Sprint, paid in stamina [FIXED: R1682]; an empty bar falls back to speed
    sprintDrain: 14,         // stamina per second while crawling (sprinting on foot is CONFIG.stamina.sprintPerSec 12) [CLAUDE]
    backMul: 0.6,            // backward and sideways strokes are this share of the speed [CLAUDE]
    accel: 2.2,              // how quickly you reach stroke speed (water is slow to start and stop; on foot it is CONFIG.player.acceleration) [CLAUDE]
    surge: 0.35,             // share of the speed that rises and falls with each stroke (the push of the pull, the glide after) [CLAUDE]
    spring: 18, damp: 6,     // the surface's hold on you after a fall in: how hard it pulls you to the float line, how quickly the bob dies [CLAUDE]
    sinkMax: 1.2,            // m: the deepest a fall in takes you under the float line (no diving) [CLAUDE]
    stroke: { breast: 1.25, crawl: 0.7 }, // s per stroke (crawl: per arm) [CLAUDE]
    climb: { reachAbove: 0.85, time: 1.1, eyeDip: 0.35 }, // climbing out: an edge up to reachAbove m over the surface; the pull-up's time and dip [CLAUDE]
    noise: { stroke: 6, crawl: 12, splashIn: 14 }, // m heard: a breaststroke, a crawl stroke, falling in [CLAUDE, like the wading step 7 m]
    sound: { stroke: 0.55, crawl: 0.95, splashIn: 1.3 }, // volume of the splash recordings (Sfx.swim) [CLAUDE: Laurent picks by ear]
    // First-person stroke (anim/swim-anim.js): two gloved forearms (models/hands.js) on the camera, hand positions in camera space (m,
    // x right, y up, z forward is -z). Breaststroke: together in front, push out, sweep wide and back, tuck under, glide. Crawl: one arm
    // reaches high in front while the other pulls down and out of view. View: bob, pitch and roll per stroke [CLAUDE]
    anim: {
      breast: { glide: [0.05, -0.15, -0.62], sweep: [0.33, -0.2, -0.44], tuck: [0.12, -0.27, -0.22], start: [0.08, -0.17, -0.32], bob: 0.06, pitch: 0.035 }, // the hands skim the surface (-0.22 here); the tuck dips under it
      crawl: { reach: [0.18, -0.02, -0.68], pull: [0.14, -0.5, -0.12], over: [0.32, 0.0, -0.38], bob: 0.04, roll: 0.07 },
      idle: { pos: [0.17, -0.2, -0.42], tread: 0.05, bob: 0.025, period: 2.2 }, // treading water: hands slowly sculling in front
      blend: 6,              // how fast the arms come in and go out (1/s)
      scale: 1.0,            // forearm size
      waterY: -0.2           // camera-space height of the surface (eyeAbove under the eye): under it the hands sit in the murk
    }
  },
  // Fall damage (brief v1.67, R627): none up to `safe` m, then a straight line through refBars bars at ref m, rising past it.
  // The drop is measured from the highest point of the fall (a jump's peak counts) to where you land; a ledge grab ends a fall.
  fall: {
    on: true,
    safe: 3,                 // m [FIXED: R627 "about 3 m"]
    ref: 8, refBars: 6,      // the full 8 m drop costs 6 of the 10 bars [FIXED: R627]; 1.2 bars per m past 3 m [CLAUDE: straight line]
    armour: false            // armour doesn't soften a fall (it skips the armour layer, like hazards) [CLAUDE]
  },
  // Floor links (brief v1.67, R616 to R633; floor-links-build-plan.md F3). The climbable shaft: a rectangle drawn on the lower
  // floor (BluuPrints "Shaft"), open from that floor up through a matching hole in the floor above. The floors are 1000 m
  // apart in game coordinates (F2); partway up the shaft you (and anything climbing) cross to the upper floor's coordinates,
  // and the other floor is drawn through the hole (rules/shaft.js, game.js render).
  floorLinks: {
    shaft: {
      crossBelow: 2.0,       // m under the upper floor where a climber crosses to the upper floor's coordinates (feet height) [CLAUDE]
      hysteresis: 0.3,       // m: crossing back down waits this much lower, so you never flicker between floors [CLAUDE]
      rim: 0.6,              // m of floor around the hole you can grab and pull yourself onto [CLAUDE]
      tubeWall: 0.2,         // m: thickness of the shaft's walls above the lower room's ceiling [CLAUDE]
      clangRange: 12,        // m: a landing or pull-up in the shaft is heard this far on both floors [FIXED: R622]
      portalRange: 30,       // m from the shaft where the other floor is drawn through the hole (an extra draw pass) [CLAUDE]
      lampPenalty: 4,        // m added to the other floor's lamps when the light pool picks the nearest lamps [CLAUDE]
      podClimbSpeed: 1.6,    // m/s an Astropod crawls up or down the shaft wall (x its size) [CLAUDE]
      pirateGap: 0.35,       // s a Pirate waits on each ledge before the next pull-up [CLAUDE]
      pirateDrop: 1.6        // m: a Pirate going down drops ledge to ledge, never more than this (no fall damage) [CLAUDE]
    },
    // 2026-11-23 (R1144 A, R1323): ledges with look 'serverStack' (the Asclepius Server Room climb) are drawn as server racks
    // stacked to the ledge's top. rackH: about how tall one rack is (each ledge gets a whole number of them); jitter: m a rack
    // may sit off line, so the stack looks piled by hand (it stays inside the ledge's collision box) [CLAUDE]
    serverStack: { rackH: 1.4, jitter: 0.03 },
    // F4 (2026-11-18): the elevator (rules/elevator.js, elevator.js). R618: doors close, a ride sound, doors open on the other
    // floor (no moving car). R620: everything in the car rides along; a chaser left behind calls the car. R624: Fusebox power.
    // R109: the Level 1 key unlocks it for the run. R632: a ride under way always finishes.
    elevator: {
      doorTime: 1.0,         // s the car doors take to close, and to open [CLAUDE: decisions 2026-11-17]
      rideTime: 4.0,         // s of ride sound with the doors shut [CLAUDE: decisions 2026-11-17]
      dwell: 1.5,            // s an arrived car waits, doors open, before it serves a call from another floor [CLAUDE]
      keyLevel: 1,           // old (R109): no longer used. 2026-11-22 (R1253): each map's own named Elevator Key unlocks its elevators for the run (map.rules.elevatorKey)
      carH: 2.8,             // m: the car's ceiling [CLAUDE]
      doorW: 2.0,            // m: its doors (= CONFIG.doors.width) [CLAUDE]
      doorH: 2.6,            // m (= CONFIG.doors.height) [CLAUDE]
      buttonY: 1.25,         // m: height of the call button and the floor panel [CLAUDE]
      callOffset: 0.4,       // m past the door frame to the call button, on the room's wall [CLAUDE]
      panelIn: 0.55,         // m from the door wall to the floor panel, on the car's side wall [CLAUDE]
      routeCost: 24,         // m a route through the elevator counts (the wait and the ride at walking pace) [CLAUDE]
      followRange: 3,        // m round the car: a chaser whose last sight or sound of you is this close follows you up (R620) [CLAUDE]
      pressDelay: 0.8,       // s an enemy in the car waits before it presses the floor button [CLAUDE]
      rideShake: 0.6,        // camera shake at the start and end of the ride (0 = none) [CLAUDE]
      noise: 6               // m: the arrival clunk is heard this far (= CONFIG.noise.door; the doors make their own door sounds) [CLAUDE]
    },
    // F5 (2026-11-18): sound between floors (rules/floorsound.js). R625: loud sounds are heard on the other floor at half range.
    // Openings (the shaft, an elevator standing open) pass every sound at full range, along the walking path through them.
    sound: {
      loudFrom: 20,          // m: a sound heard this far or more is "loud" (gunshots, grenades, the Crowbar) [CLAUDE: decisions 2026-11-17]
      floorShare: 0.5,       // x its range, heard through the floor on the floor above and below, from the spot right over it [FIXED: R625]
      floorMuffleHz: 380,    // you hear a sound through the floor behind this low-pass (a dull thump) [CLAUDE]
      floorDb: -4,           // and this much quieter on top of the half range [CLAUDE]
      reach: 40,             // m: a sound with no range of its own (an Astropod dying) is heard through an opening up to this far [CLAUDE]
      podsInvestigate: true  // Astropods that hear a sound through the floor go and check the spot over (or under) it, never chase straight away [FIXED: R650 A];
                             // there, with a way to the sound (shaft, elevator, open doors) they go on to it, else they burrow (out of sight) [FIXED: Laurent 2026-11-18]
    }
  },

  doors: {
    fastUpdate: true,        // 2026-11-24 performance part 5 [CLAUDE]: Doors.update's plain loop, doorway test only for open or closing doors; false = the loop before, to compare
    width: 2.0,
    height: 2.6,
    openTime: 1.0,           // s from pressing E to fully open ("take a second to open")
    jammedOpenTime: 2.0,     // s for a jammed door (level.js `jammed: true`) to open: it grinds open [R236]; fixed on the map, no warning
    unlockFraction: 0.35,    // first part of openTime is the unlock clunk; panels slide after that
    closeTime: 0.6,          // s for panels to slide shut
    autoClose: false,        // R18: doors stay open until the player closes them [FIXED]. true = old M1 behaviour
    autoCloseDelay: 1.0,     // s after the player is through before it closes (only if autoClose is true)
    passableAt: 0.85,        // panels must be this open (0–1) before you can walk through
    // 2026-11-22 (Laurent): no door is rolled Disabled any more. A door is Disabled only by the Cutting Torch or the
    // Plasma Welder (CONFIG.doors.disable) or by the map (BluuPrints door "Disabled" box, map-loader.js lockOf) [FIXED]
    lockedChance: 0,         // was 0.10 (2026-11-11): each door rolled 10% to be Disabled, every run
                             // Locked and Blocked doors are fixed in level.js (door `lock: { type, level }`): d7 Locked, d9 Blocked [FIXED]
    lockLevel: 1,            // key level when a door gives none
    keyTime: 2.0,            // s: R205: a tap of E / X with the right key in hand turns it; leaving reach or putting the key away cancels it
    unpoweredColour: 0x0a0a0a, // brief v0.57: a door's status lights with its floor's fusebox off (CLAUDE)
    disabledColour: 0xff8a1a, // R203: the orange broken-circuit hologram (Disabled; Blocked shows it beside the red padlock)
    neverLock: ['d1', 'd2'], // the only way from the airlock into the ship stays unlocked (Claude default)
    // 2026-11-18 (Laurent): "the hangar doors can never be blocked". A door into a hangar (a room whose Room kind is hangar,
    // or whose name has "hangar" in it) never gets a lock: no map key or Blocked lock, and never rolled Disabled. false = off
    openHangars: true,
    // 2026-11-19 (Laurent): hangar rules (src/rules/hangar.js). noLoot: no containers, ammo spots or shelf loot in a hangar
    // (it opens to space), only inside a shuttle; false = off. The bulkhead-door wall: CONFIG.look.bulkhead
    hangarNoLoot: true,
    // 2026-11-18 (Laurent): "Remove the labels on top of the doors". true brings the old name signs back
    signs: false,
    // 2026-11-18 (Laurent): four door looks (src/doors.js). All still slide (sliding doors [FIXED]); the rules, timing,
    // sounds and collision are the same for every look. A door takes the map's `look` when it has one, else one from
    // `pool` picked by its id (the same every load) [CLAUDE]. The exit and elevator doors always keep 'split'.
    //   split:  the original: two halves parting to the sides
    //   hex:    the original halves in a slightly hexagonal opening (the two top corners cut off by the frame)
    //   bunker: one heavy ribbed slab in a deep bolted frame, sliding sideways into the wall
    //   window: one plain metal panel with a triangle window, sliding sideways into the wall
    // A one-panel door (bunker, window) slides towards the side with more wall; with less than its width of wall on
    // either side (a corner, another door) it is built as 'split' instead. Colours are placeholders [CLAUDE].
    // 2026-11-19 (R794 D, room culling) [CLAUDE]: each door's parts are merged when it is built, one mesh per material for the
    // frame and status lights and one per material for each sliding panel (batch.js StaticBatch.fold); the look is the same.
    // Holograms and the airlock screen stay apart (shown and hidden). false or address ?doormerge=0: every part on its own.
    mergeParts: true,
    slideEndIn: 0.05,  // m (2026-11-28): an open panel's end must reach this far inside a wall, or the door takes another look (doors.js slideFits) [CLAUDE]
    frameLip: 0.01,    // m (2026-11-26): door frames reach this far past the wall's cut ends and the wall rail, so their faces never share a plane (they flickered) [CLAUDE]
    looks: {
      pool: ['split', 'hex', 'bunker', 'window'],
      // hex (Laurent's picture 2, 2026-11-18): top / bottom: m cut off the opening's corners (the floor between stays flat); frame: m
      // the frame stands out round the doorway (less where a corner or another door is close); colours from the picture [CLAUDE]
      hex: { top: 0.5, bottom: 0.3, frame: 0.38, panel: 0xd6d3cc, accent: 0xd2602a, frameCol: 0xb1b4b2, rim: 0x878b89, slot: 0x1c2022 },
      bunker: { thick: 0.22, frame: 0.3, ribs: 4, ribH: 0.16, ribOut: 0.07, panel: 0x5b6567, rib: 0x353c3e, bolt: 0x2c3031 }, // ribOut: m each rib stands off each face (thick + 2 ribOut must stay under 0.4, the two walls)
      // window (Laurent's picture 1, 2026-11-18): colours from the picture [CLAUDE]; seeThrough (R767 B): you, and Pirates, see
      // through the windows of a shut door (hex doors' small window too); opacity: how much of the glass colour shows
      // stacked (2026-11-28, R1886 "Stacked panels"): doors with no wall beside them long enough for the other looks; thick: m each leaf,
      // gap: m between the two layers' centres [CLAUDE]. Never in the pool: chosen only when nothing else fits (doors.js lookOf)
      stacked: { thick: 0.07, gap: 0.08 },
      window: { thick: 0.1, panel: 0x5b8794, rim: 0x83a7b1, trim: 0xc8ad32, groove: 0x2a383d, mark: 0xb8392a, glass: 0x7fa6ae, glassShine: 0x2a3a3e, seeThrough: true, opacity: 0.3 }
    },
    cutTime: 4.0,            // s holding interact with the Cutting Torch in hand to cut a lock [FIXED] (R20: in hand)
    cutCost: 1,              // R21: Fuel units from the Torch's tank per cut; can't start with less loaded [FIXED]
    // 2026-11-20 (Laurent): the Cutting Torch held on a closed, powered, ordinary door (not Disabled, Locked or Blocked)
    // Disables it: same cut animation, then the door shows the Disabled mark and needs the Torch (or a Crowbar with the
    // power off) to open. disableTime / disableCost: the same as a cut [CLAUDE]. tapMax: with the Torch in hand on such a
    // door, F / X let go before this many s opens the door as usual; held longer, the cut starts [CLAUDE].
    // airlocks: false = never on an airlock door (as the Crowbar) [CLAUDE, to confirm]
    disable: { time: 4.0, cost: 1, tapMax: 0.25, airlocks: false },
    hologramOpacity: 0.85,   // the lock holograms on both faces of a shut door
    // 2026-11-22 (Laurent: "less in-your-face obvious", build A and B in a test room): how a Locked, Disabled or Blocked door
    // shows its state. style: 'AB' (R1245, Laurent 2026-11-22: B's panel with A's lamp, the lamp orange when Disabled or
    // Blocked) [FIXED]; the test styles 'holo' (the R203 holograms), 'A' (the status lamp only), 'B' (the panel only, the
    // lamp as an ordinary door's). URL ?doorMarks=holo, A, B or AB sets it for a run; a map door's `marks` field wins
    // (levels/maps/door-marks-test.json). Numbers below [CLAUDE].
    marks: {
      style: 'AB',
      // AB: Locked = A's dip (one, R1246: no key levels), Disabled and Blocked = the lamp steady orange (R1245)
      // A: an ordinary shut door's lamp is steady red. Locked: the lamp dips off once per key level (a unique key: one long
      // dip) every `period` s. Disabled: the lamp is dead, with a short orange stutter every `stutterPeriod` s.
      // Blocked: the Locked dips, and half a period later the orange stutter.
      lamp: { period: 3.2, blink: 0.16, uniqueOff: 0.6, dead: 0x160a05, stutterPeriod: 3.7, stutterLen: 0.35, stutterHz: 16 },
      // B: a keycard reader at hand height (just above the walls' 1.1 m trim rail) beside the door, on both faces, on the side with more wall (w, h, d in m).
      // Ordinary: dim green LED, a dim standby screen. Locked: red LED, a small red bar on the screen (no key level, R1246).
      // Disabled: LED dead, cracked dark screen, a silent spark now and then (R1248). Blocked: red LED, the bar behind cracked glass, sparks.
      panel: { w: 0.14, h: 0.22, d: 0.035, y: 1.42, gap: 0.16, body: 0x2c3133, bezel: 0x121517, slot: 0x050606,
        ledOk: 0x1d6b3c, ledLocked: 0xd03a2a, ledDead: 0x141414, spark: 0xffd08a, sparkEvery: [2.0, 6.0], sparkLen: 0.12 }
    },
    // 2026-11-17 (Laurent): the Crowbar pries a door open while its floor's power is off. Hold E / X with the Crowbar in hand
    // (Pirates: a Crowbar anywhere in their inventory). Any closed door but the airlock; Blocked doors too; never a door Locked
    // by key [FIXED]. time: "4 to 5 seconds" [FIXED range, 4.5 CLAUDE]. A pried Blocked or Disabled door stays open for the
    // rest of the run (its lock is broken, like a cut); an ordinary pried door is an ordinary door again once the power is back.
    pry: {
      time: 4.5,
      types: [null, 'blocked', 'disabled'], // door types it opens (null = an ordinary door). 'disabled': [CLAUDE, to confirm]
      noiseEvery: 0.4,        // s between noise events while prying (radius CONFIG.noise.pry) [CLAUDE]
      grindEvery: 1.1,        // s: one heave of the bar = a grind of the panels plus a metal clank [CLAUDE]
      openFrom: 0.55,         // share of the time after which the panels start to creep apart (fully open at the end) [CLAUDE]
      crack: 0.08,            // how far the panels are forced apart (0..1) before openFrom: a crack that grows with each heave [CLAUDE]
      // Viewmodel (Animation): the claw goes into the seam, then the bar is heaved sideways, once per grindEvery s.
      // Poses as the melee ones [x, y, z, pitch, yaw, lean, roll]. wedge: the bar pointing at the door, claw first;
      // heave: added at the top of each heave (the bar levered to the right); blend: 1/s easing in and out; shake: m tremble
      // 2026-11-17 hands pass: the bar angled up to the seam instead of straight down the view (it hid behind the fist), smaller heave
      wedge: [-0.07, 0.09, -0.09, -1.1, 0.55, -0.25, 1.57], heave: [0.04, -0.01, 0.02, 0.05, -0.3, 0.1, 0],
      blend: 8, shake: 0.004,
      // Animation pass (2026-11-17) [CLAUDE]: jab: the claw driven into the seam as the pry begins (s, pose offset);
      // grow: share of the full heave at the start (the heaves get bigger as the door gives); pop: the bar jerks free when the door gives
      jab: { time: 0.3, pose: [0, 0.01, -0.09, -0.08, 0, 0, 0] },
      grow: 0.55,
      pop: { time: 0.5, pose: [0.07, -0.08, 0.05, 0.3, -0.45, 0.25, 0] }
    }
  },

  // ---- Cutting a lock: light and sparks at the cut (2026-11-16, Laurent: "Cutting torch light and sound effects when cutting door") ----
  // src/cut-fx.js. Same effect for the player's cut and a Pirate's. All numbers [CLAUDE] placeholders; the sound is CONFIG.audio.foley.torchCut.
  cutFx: {
    height: 1.2,             // m: where on the door the flame bites (lock height)
    faceOffset: 0.22,        // m from the door's centre line out to the face the cutter stands at
    light: {
      colour: 0x9fc0ff,      // the torch's blue-white flame (as its muzzle jet)
      molten: 0xff9a3a,      // hot metal orange; the light flickers between the two
      blueShare: 0.55,       // share of frames the light is the flame's blue
      min: 1.6, max: 3.2,    // flicker range of the intensity
      grow: 0.4,             // the light gets this much brighter by the end of the cut (x 1.4)
      distance: 7, decay: 2, // m reach, fall-off
      out: 0.35,             // m the light sits out from the door face (lights the cutter and the floor)
      hold: 0.12             // s the effect stays on after the last frame of cutting
    },
    glow: { colour: 0xffa040, opacity: 0.85, size: [0.04, 0.12] }, // the red-hot spot on the door, growing with the cut (m radius at start, end)
    sparks: {
      pool: 48, every: 0.05, burst: 2, // a burst of 2 every 0.05 s
      size: 0.012, stretch: 4,         // m, and how long a spark is along its flight
      speed: [1.2, 3.2], up: [-0.5, 1.6], spread: 2.2, // m/s out of the door face, m/s up, rad of fan
      gravity: 9, bounce: 0.3, life: [0.35, 0.7],
      hot: 0xfff0b0, cool: 0xff6a20   // white-yellow, cooling to orange
    }
  },

  // ---- Milestone 2: shooting ----
  // R372 (2026-11-16): the old P-9 numbers, kept as the defaults for any field a weapon leaves out (CombatRules.weaponDef).
  // Before the P-9 became a magnum, every weapon took its missing fields from the P-9; this keeps them all unchanged.
  weaponDefaults: {
    family: 'ballistic', magSize: 15, startSpareMags: 2, reloadTime: 1.4, fireInterval: 0.25, bodyDamage: 30, headMultiplier: 4,
    falloffStart: 25, falloffEnd: 50, falloffMin: 0.85, range: 80, recoilPitch: 0.018, recoilRecover: 10, noise: 'gunshot',
    fireMode: 'semi', penetration: 1, ammoPerRound: 1, recoilYaw: 0, spreadHip: 0, spreadAim: 0, adsTime: 0.25
  },

  // ---- Weapon Overhaul (R371 to R378, 2026-11-16): "each bullet fired needs to feel earned and powerful" ----
  // Every number here is a [CLAUDE] placeholder for Laurent to tune by feel. Code: src/weapons.js (shake, climb),
  // src/bullet-fx.js (tracers, impacts, whiz, Pirate flashes), game.js render() (adds the shake to the camera).
  gunFeel: {
    // Screen kick per shot, on top of the aim climb (CONFIG.weapons recoilPitch). It starts on the frame the shot is
    // fired and dies out: pitch / yaw / roll rad at the start (yaw and roll random side), push m back along the view,
    // freq Hz of the shake, decay /s, time s it lasts. Scaled by the SCREEN KICK slider (R377). Missing = no kick.
    shake: {
      p9:       { pitch: 0.030, yaw: 0.010, roll: 0.022, push: 0.045, freq: 9, decay: 13, time: 0.45 },
      whisper:  { pitch: 0.008, yaw: 0.004, roll: 0.006, push: 0.012, freq: 12, decay: 20, time: 0.25 },
      carbine:  { pitch: 0.018, yaw: 0.008, roll: 0.012, push: 0.030, freq: 11, decay: 16, time: 0.35 },
      bulkhead: { pitch: 0.035, yaw: 0.012, roll: 0.025, push: 0.06, freq: 8, decay: 11, time: 0.5 },
      muncher:  { pitch: 0.016, yaw: 0.006, roll: 0.012, push: 0.03, freq: 10, decay: 15, time: 0.35 },
      // Plasma (R371: "a reduced version but some form of weight"): about a third of the Ballistic kick
      arc:      { pitch: 0.008, yaw: 0.005, roll: 0.006, push: 0.012, freq: 12, decay: 18, time: 0.3 },
      pulse:    { pitch: 0.004, yaw: 0.003, roll: 0.003, push: 0.006, freq: 14, decay: 22, time: 0.2 },
      coil:     { pitch: 0.008, yaw: 0.004, roll: 0.006, push: 0.012, freq: 12, decay: 18, time: 0.3, charged: 2.5 },
      flare:    { pitch: 0.010, yaw: 0.004, roll: 0.006, push: 0.015, freq: 10, decay: 16, time: 0.3 },
      // R374: Torch and Furnace: "just a tiny screen jerk as the flame ignites for the first time in a volley"
      torch:    { pitch: 0.004, yaw: 0.002, roll: 0.003, push: 0.006, freq: 10, decay: 18, time: 0.25 },
      furnace:  { pitch: 0.007, yaw: 0.003, roll: 0.005, push: 0.01, freq: 9, decay: 16, time: 0.3 },
      pry:      { pitch: 0.012, yaw: 0.010, roll: 0.012, push: 0.015, freq: 8, decay: 9, time: 0.4 }, // 2026-11-17: the top of each Crowbar heave on a door [CLAUDE]
      grenade:  { pitch: 0.035, yaw: 0.015, roll: 0.025, push: 0.05, freq: 6, decay: 5, time: 0.9 }, // 2026-11-17: a grenade blast near you (x closeness) [CLAUDE]
      elevator: { pitch: 0.004, yaw: 0.003, roll: 0.008, push: 0, freq: 7, decay: 6, time: 0.7 }, // F4 2026-11-18: the car lurching as a ride starts and stops (x floorLinks.elevator.rideShake) [CLAUDE]
      aimScale: 0.7,        // share of the shake kept while aiming down sights
      maxKicks: 6           // kicks running at once (full auto stacks them)
    },
    // R373: Military Carbine full auto climbs and wanders. Each round in a string (rounds less than `window` s apart)
    // adds pitchGrow to the climb (up to x maxGrow) and yawGrow to the side kick, and the side kick leans one way
    // (wander rad, flips side at random). While firing, the climb recovers at only `recoverWhileFiring` of its speed.
    climb: {
      carbine: { window: 0.13, autoScale: 0.6, pitchGrow: 0.06, maxGrow: 1.5, yawGrow: 0.2, wander: 0.006, flip: 0.25, recoverWhileFiring: 0.1 },
      // autoScale: share of the single-shot climb each full-auto round starts from (about 0.3 rad over 10 rounds left alone)
      // 2026-11-28 (Laurent, recoil review item 3): the other automatics climb too [CLAUDE numbers]. Kestrel the most ("lots of
      // recoil"), Gremlin a little less, the Plasma Repeater light (plasma kicks less). A whole magazine held down, left alone, climbs about:
      // Kestrel 32 deg, Carbine 29, Gremlin 23, Repeater 10
      smg:     { window: 0.1,  pitchGrow: 0.05, maxGrow: 1.6,  yawGrow: 0.25, wander: 0.008, flip: 0.3,  recoverWhileFiring: 0.15 },
      bullpup: { window: 0.12, pitchGrow: 0.04, maxGrow: 1.4,  yawGrow: 0.2,  wander: 0.006, flip: 0.25, recoverWhileFiring: 0.25 },
      pulse:   { window: 0.15, pitchGrow: 0.05, maxGrow: 1.5,  yawGrow: 0.15, wander: 0.004, flip: 0.25, recoverWhileFiring: 0.05 }
    },
    // 2026-11-28 (Laurent, recoil review item 1): the spread cone widens [CLAUDE numbers]. Degrees added to the gun's own
    // spreadHip / spreadAim (added, not multiplied: many guns aim at 0). Rounds and Plasma guns only (shell guns keep their
    // pellet pattern, Fuel its stream). A gun may set its own `bloom: { perShot, max }` in CONFIG.weapons.
    bloom: {
      perShot: 0.3,         // deg each shot adds
      max: 3,               // deg the firing bloom stops at
      aimScale: 0.4,        // share of the firing bloom while aiming down sights
      delay: 0.1,           // s after the last shot before the cone narrows
      decay: 6,             // deg/s it narrows by
      walk: 0.8,            // deg at full walking speed (less when slower)
      crouchWalk: 0.3,      // deg at full crouch-walking speed
      air: 3,               // deg in the air (jump or fall)
      moveAimScale: 0.5     // share of the walking and air spread while aiming
    },
    // 2026-11-28 (Laurent, recoil review item 5): crouched, the aim climb, screen kick and gun motion are x recoilMul; stacks with the
    // attachments and stays above CONFIG.attachments.recoilFloor [CLAUDE number]
    crouch: { recoilMul: 0.75 },
    // 2026-11-28 (Laurent, recoil review item 4): recovery gives back only the climb the player has not pulled down themself
    pullDownCounts: true,
    // Tracers (R371 "a tail to each bullet"): a glowing streak running from the muzzle to where the round lands. speed m/s
    // it travels (drawn only: damage lands at once), tail m long, width m at the head. Impacts show when it arrives.
    tracer: { speed: 320, tail: 4.5, width: 0.014, tailWidth: 0.35, pool: 64,
      colour: { ballistic: 0xffd9a0, plasma: 0x8fe0ff, fuel: 0xff7040, pirate: 0xffc890 }, pellets: 0.6 }, // pellets: width share for shotgun pellets
    // Where a round lands (R371 sparks; R375 blood). count: particles; speed m/s; life s; size m. Colours are placeholders
    // until Laurent sets them (R375: Pirates red blood, Astropods green blood).
    impact: {
      sparks: { count: 14, speed: 6, life: [0.12, 0.35], size: [0.03, 0.06], colour: 0xffc860, cool: 0xff6a20, flash: 0.1 },
      plasma: { count: 10, speed: 4, life: [0.15, 0.35], size: [0.03, 0.06], colour: 0x9fe8ff, cool: 0x3080ff, flash: 0.12 },
      dust:   { count: 7, speed: 1.6, life: [0.35, 0.7], size: [0.04, 0.09], colour: 0x6a6660, alpha: 0.55 }, // metal grit puff
      splinters: { count: 10, speed: 3, life: [0.4, 0.8], size: [0.025, 0.05], colour: 0x8a6a40, alpha: 0.9 }, // crates
      pirateBlood: { count: 16, speed: 3.2, life: [0.5, 0.9], size: [0.025, 0.055], colour: 0x6a0806, alpha: 0.95, mist: 4 },
      armourSparks: { count: 10, speed: 5, flash: 0.08 }, // 2026-11-18: a round stopped by a Pirate's worn plate: sparks (CONFIG colours of sparks), no blood [CLAUDE]
      podBlood:    { count: 16, speed: 3.2, life: [0.5, 0.9], size: [0.025, 0.055], colour: 0x5fa828, alpha: 0.95, mist: 4 },
      gravity: 9.8, pool: 600,
      soundRange: 30        // m a bullet's landing sound carries
    },
    // A Pirate's round passing within `radius` m of your head makes a whiz (R371)
    whiz: { radius: 1.6, minDist: 3 }, // minDist: no whiz from a Pirate closer than this (the shot itself covers it)
    // Muzzle light (R371: "a flash of light on the muzzle"): the player's eye light x mult per family; Pirates: their
    // flash sprite size m and light intensity
    muzzleLight: { mult: { ballistic: 1.8, plasma: 1.3, fuel: 1.2 }, distance: 12, ignite: 1.6 },
    pirateFlash: { size: 0.32, life: 0.06, light: 4.5, colour: 0xffc070 },
    crosshair: false,       // R371: no crosshair; the tracer shows where the gun points (aim down sights to aim)
    hipFromBarrel: true     // 2026-11-21 (Laurent): hip shots leave the muzzle along the barrel; aimed shots leave the eye down the screen centre
  },

  // Starting weapon: A3's B1 "P-9 Service Pistol" (working name). Family = ammo type.
  weapons: {
    // R372 (Weapon Overhaul, 2026-11-16): the P-9 is now a magnum revolver: 6 rounds, loaded one at a time (shell by
    // shell, like the Bulkhead), 60 body damage, head x3, much more kick. Name kept (R372e). The old P-9 numbers live
    // on as CONFIG.weaponDefaults (every weapon's missing fields) and in the Mulcher, which keeps the old P-9 body.
    p9: {
      name: 'P-9 SERVICE PISTOL', family: 'ballistic', ammo: 'heavy', // 2026-11-28 (Laurent): Heavy Rounds (Heavy: P-9, Military Carbine, Ironwood; Light: Slate-1, Whisper, Kestrel, Gremlin)
      magSize: 6,              // R372b
      startSpareMags: 2,       // R372d: 12 spare rounds (2 x 6)
      reloadTime: 1.4,         // unused: shell by shell below
      reloadMode: 'shell', shellTime: 0.55, // R372: one round at a time; rounds already in are kept; firing stops the reload [CLAUDE time]
      fireInterval: 0.45,      // s between shots: a heavy double-action pull [CLAUDE]
      bodyDamage: 60,          // R372c: 100 HP Astropod: 2 body hits
      headMultiplier: 3,       // R372c: head hit = 180
      falloffStart: 25,        // m: damage drops slightly past this...
      falloffEnd: 50,          // ...reaching falloffMin at this distance
      falloffMin: 0.85,        // 51 at long range: still 2 body hits
      range: 80,               // m, hitscan
      recoilPitch: 0.075,      // rad of camera climb per shot (recovers) [CLAUDE: was 0.018]
      recoilRecover: 7,        // how fast the climb recovers (slower = it stays up longer)
      recoilYaw: 0.014,        // rad of random left/right kick per shot
      noise: 'gunshot',        // key in noise{} below (Loud, 30 m)
      fireMode: 'semi',        // semi | auto | burst | pellets | stream | cone | flare | charge | melee
      penetration: 1,          // R45: Armour Level this ignores (Penetration < Armour = half damage)
      ammoPerRound: 1,         // reserve units one magazine round costs (Cases / Fuel units / Plasma charges)
      spreadHip: 0,            // degrees (cone half-angle) from the hip
      spreadAim: 0,            // degrees while aiming
      adsTime: 0.25            // s to aim down sights (sets the zoom speed)
    },

    // ---- Weapon test (after M3): Laurent's 10 picks from agents/A3-weapons-r2 (working names).
    // Numbers are A3 round 2's, copied as proposed. Fields not listed default to the P-9's (see Weapons.def).
    whisper: {
      name: 'WHISPER', family: 'ballistic', ammo: 'light', fireMode: 'semi', penetration: 0, // R45
      magSize: 10, reloadTime: 1.6,
      fireInterval: 0.4,                            // R371 Weapon Overhaul: slower, was 0.3 [CLAUDE number]
      bodyDamage: 22, headMultiplier: 2.5,          // R371: less damage and a lower head multiplier, were 28 and x3.5 [CLAUDE numbers]:
                                                    // 5 body hits on a 1x Astropod, a head hit 55 up close (two head hits kill)          // 2026-11-11 [Laurent: "slightly less damage"]: 30 -> 28: still 4 body hits; armoured body 15 -> 14 (8 hits, was 7). R53 had 30
                                                    // 2026-11-12 [Laurent: "shouldn't one shot a 1x or bigger Astropod when hitting the head, only smaller ones"]:
                                                    // head x4 -> x3.5 = 98 up close, so a 1x Astropod (100 HP) needs two head hits; one head hit still kills
                                                    // up to x0.98 inside 15 m, x0.73 at 30 m and beyond. Bigger than x1.0 have head Armour 1, ignored by headshots since 2026-11-16 (CONFIG.armour.headshotsIgnore)
      falloffStart: 15, falloffEnd: 30, falloffMin: 0.75, range: 60,
      recoilPitch: 0.01, spreadHip: 1.0, spreadAim: 0, adsTime: 0.25,
      noise: 'suppressed'
    },
    bulkhead: {
      name: 'BULKHEAD 12', family: 'ballistic', fireMode: 'pellets', penetration: 1, // R45
      ammo: 'shells',                               // R386 (2026-11-16, Laurent): loads Shells, not Ballistics Rounds. Family stays
                                                    // 'ballistic' (penetration, glass, sound, tracers); `ammo` picks the spare ammo
      magSize: 6, ammoPerRound: 1,                  // 6 shells; one shell per trigger pull (was 2 Ballistics Cases a shell)
      reloadTime: 2.6, fireInterval: 0.8,           // reloadTime unused: shell-by-shell below
      reloadMode: 'shell', shellTime: 0.45,         // A3 r2 Q4: the one exception to the Tarkov rule: one shell at a time,
                                                    // shells already loaded are kept; firing stops the reload
      pellets: 8, bodyDamage: 13, headMultiplier: 2,// per pellet
      shoveMinPellets: 4,                           // this many pellets on one Astropod shove it like melee
      falloffStart: 6, falloffEnd: 15, falloffMin: 0.3, range: 30,
      recoilPitch: 0.06, recoilYaw: 0.01, spreadHip: 7.0, spreadAim: 5.0, adsTime: 0.35,
      noise: 'shotgun'
    },
    carbine: {
      name: 'MILITARY CARBINE', // R148 (was MARINE CARBINE, A3's working name)
      // R373 Weapon Overhaul (2026-11-16): AK style. A fire selector (B / D-pad down) switches single shot and full auto;
      // a single shot kicks hard, sustained fire climbs and wanders wildly (CONFIG.gunFeel.climb). Was a 3-round burst.
      family: 'ballistic', ammo: 'heavy', fireMode: 'select', penetration: 2, // R45
      magSize: 24, reloadTime: 2.2,                 // R373b: magazine kept at 24
      fireInterval: 0.1,                            // s between rounds on full auto (600 a minute) [CLAUDE]
      semiInterval: 0.16,                           // s between single shots (as fast as you click, up to this) [CLAUDE]
      startSelect: 'semi',                          // the selector setting a new Carbine starts on [CLAUDE]
      bodyDamage: 42, headMultiplier: 4,            // R373: more per bullet, was 34 [CLAUDE number]: 3 body hits, a head hit kills
      falloffStart: 35, falloffEnd: 70, falloffMin: 0.8, range: 100,
      recoilPitch: 0.045, recoilYaw: 0.012, recoilRecover: 6, spreadHip: 2.5, spreadAim: 0.3, adsTime: 0.35, // R373: was 0.014 / 0.003
      noise: 'gunshot'
    },
    torch: {
      name: 'CUTTING TORCH', family: 'fuel', fireMode: 'stream',
      magSize: 60,                                  // ticks of 0.1 s = 6 s of flame; 1 Fuel unit per tick
      reloadTime: 2.0, fireInterval: 0.1,           // hold to fire: one hit check per tick
      bodyDamage: 8, headMultiplier: 1,             // per tick; no head bonus on Fuel weapons (A3 r2 Q5)
      range: 6,                                     // hard cutoff (A3: 4; longer after the first test)
      recoilPitch: 0.002, recoilYaw: 0.003, spreadHip: 5.0, spreadAim: 5.0, adsTime: 0.3,
      noise: 'torch',
      // The flame passes through every Astropod in line and leaves fire on the floor where it lands
      // and under each Astropod it hits. Standing in fire: patchDps (several patches don't add up).
      patchRadius: 1.0, patchTime: 3.0, patchDps: 20
    },
    // ---- 2026-11-13: Pirate weapons (Laurent). Found only in Pirate Stashes and on Pirate bodies (CONFIG.loot.containerLimits).
    // like: the weapon this one copies: its stats (weaponDef), its animation, recoil, reload, sprint and sound tables
    // (CONFIG.weaponLike, filled at the end of this file) unless set here or in those tables.
    // Mulcher (was Muncher, 2026-11-13, Laurent): fires like the Bulkhead (a spread of pellets per shot) but 3 pellets of 10 damage.
    // Still the P-9's body, magazine and reload. Config id stays 'muncher' (loot tables, models, tests).
    muncher: {
      name: 'MULCHER', like: 'p9', family: 'ballistic', fireMode: 'pellets',
      ammo: 'shells',          // R386 (2026-11-16, Laurent): loads Shells, one per trigger pull
      magSize: 10,             // P-9 15
      fireInterval: 0.35,      // s between shots (P-9 0.25)
      // R372: the P-9 became a magnum; the Mulcher keeps the old P-9 body: magazine reload, kick and spare magazines
      reloadMode: 'mag', reloadTime: 1.4, startSpareMags: 2, recoilPitch: 0.018, recoilRecover: 10, recoilYaw: 0,
      podDamageMult: 2,        // unique: x2 damage against Astropods (applied before Armour; 10 shows as 20 per pellet)
      pellets: 3, bodyDamage: 10, headMultiplier: 2, // per pellet; head x2 as the Bulkhead's (CLAUDE default)
      falloffStart: 6, falloffEnd: 15, falloffMin: 0.3, range: 30, // the Bulkhead's pellet falloff (CLAUDE default)
      spreadHip: 7.0, spreadAim: 5.0                // the Bulkhead's spread (CLAUDE default)
    },
    // Pirate Cutting Torch: "Same as Cutting Torch but visually different" (cuts Disabled doors too)
    torchPirate: { name: 'PIRATE CUTTING TORCH', like: 'torch' },
    furnace: {
      name: 'FURNACE', family: 'fuel', fireMode: 'cone',
      magSize: 100, reloadTime: 3.5, fireInterval: 0.1,  // 10 s of flame
      bodyDamage: 12, headMultiplier: 1,            // per tick, to every Astropod in the cone
      range: 12, coneAngle: 30,                     // m (A3: 9); degrees, full width; needs a clear line to the Astropod
      recoilPitch: 0.001, recoilYaw: 0.002, adsTime: 0.6,
      noise: 'flamer', napalm: true,                // 2026-11-28: drawn as a napalm spray (CONFIG.napalm), not the cone
      patchRadius: 1.8, patchTime: 4.0, patchDps: 25  // lingering fire, as for the Torch
    },
    flare: {
      // 2026-11-21 (Laurent): no longer a Fuel Cell weapon. It loads its own ammo, Flares (CONFIG.loot.ammoFound.flare), one per
      // shot, in five colours (CONFIG.ammoKinds.flare, look only). family stays 'fuel' for the combat rules (no head bonus, burn).
      name: 'FLARE PISTOL', family: 'fuel', ammo: 'flare', fireMode: 'flare', dropClip: false,
      magSize: 1, ammoPerRound: 1,                  // one Flare a shot (was 10 Fuel units)
      reloadTime: 1.2, fireInterval: 1.0,
      bodyDamage: 40, headMultiplier: 1, range: 40, // no head bonus on Fuel weapons (A3 r2 Q5)
      recoilPitch: 0.03, spreadHip: 1.0, spreadAim: 0, adsTime: 0.25,
      noise: 'flarePop',
      // 2026-11-22 (Laurent, flare colours): each colour burns its own time and has its own effect (CONFIG.ammoKinds.flare[colour].flare overrides these).
      // burn: s the stuck flare lasts (Red and Green 60 s [Laurent]). lureNoise / lureInterval / lureChance: the stuck flare's sound (CONFIG.noise),
      // every lureInterval s, heard with probability lureChance (enemies investigate "almost always" [Laurent]); lureNoise null = no sound.
      lureNoise: 'flareLure', lureInterval: 1.0, lureChance: 0.9, burn: 60,
      burnDps: 10,                                  // on an Astropod it also burns for the flare's burn time
      // 2026-11-21 (Laurent: "much much brighter and more light"): the stuck flare's light. Was a 0xff3020 light, 1.4, 9 m, decay 2.
      // colour / core: the regular (red) Flare's light and burning head; the other colours set their own (CONFIG.ammoKinds.flare).
      // intensity, distance (m), decay: the THREE.PointLight; flicker: +- share of the intensity; halo: the glow ball round
      // the head (m radius, opacity). Numbers [CLAUDE placeholders].
      light: { colour: 0xff3020, core: 0xffd0c0, intensity: 5.0, distance: 22, decay: 1.2, flicker: 0.2, halo: { radius: 0.22, opacity: 0.45 } }
    },
    arc: {
      name: 'ARC PISTOL', family: 'plasma', fireMode: 'semi',
      magSize: 8, reloadTime: 1.6, fireInterval: 0.4,
      bodyDamage: 35, headMultiplier: 3,
      falloffStart: 15, falloffEnd: 30, falloffMin: 0.5, range: 30,
      recoilPitch: 0.012, spreadHip: 1.0, spreadAim: 0, adsTime: 0.25,
      noise: 'arcSnap',
      chainCount: 2, chainRadius: 4, chainFactor: 0.5, // jumps to 2 more Astropods within 4 m for 50%
      // 2026-11-12 (Laurent): a shot at an Astropod touching a water puddle, or at the puddle itself, shocks every Astropod on the floor
      // touching that puddle. waterFactor: share of bodyDamage each one takes [CLAUDE: 1 = full damage, no armour change]
      waterShock: true, waterFactor: 1.0,
      hurtTint: 'shock', // 2026-11-22 (Laurent: "The Arc Pistol's damage also implies shock"): its hits on you tint the screen light blue (CONFIG.player.hitTint); fuel weapons tint orange without a flag
      noHitSound: true // 2026-11-19 (Laurent): "Arc Pistol and Coil Rifle shouldn't have bullet hitting sounds" (the landing sound, BulletFX)
    },
    pulse: {
      name: 'PLASMA REPEATER', family: 'plasma', fireMode: 'auto', // R165 (was PULSE REPEATER); config id stays 'pulse'
      magSize: 30, reloadTime: 2.0, fireInterval: 0.1,    // Laurent: capacity 30 (was 10); R24: 10 shots/s (was 8.3/s)
      bodyDamage: 18, headMultiplier: 3,                 // Laurent: 18 per hit (was 22)
      falloffStart: 15, falloffEnd: 30, falloffMin: 0.6, range: 40,
      recoilPitch: 0.008, recoilYaw: 0.004, spreadHip: 2.5, spreadAim: 1.0, adsTime: 0.3,
      noise: 'pulse'
    },
    coil: {
      name: 'COIL RIFLE', family: 'plasma', fireMode: 'charge',
      magSize: 3, reloadTime: 2.4, fireInterval: 1.0,  // Laurent: capacity 3 (was 6); R24: 1 shot/s (was 1.67/s)
      bodyDamage: 45, headMultiplier: 3, range: 100,  // tap: quiet shot
      recoilPitch: 0.025, spreadHip: 2.0, spreadAim: 0, adsTime: 0.5,
      noise: 'coil',
      chargeTime: 1.0,                              // hold this long, then release, for a charged shot
      chargedDamage: 110, chargedCost: 3,           // pierces every Astropod in line; takes all 3 charges (Laurent; was 2)
      chargedNoise: 'coilCharged', chargedRecoil: 0.06,
      noHitSound: true // 2026-11-19 (Laurent): no bullet hitting sound where its shots land (BulletFX)
    },

    // ---- 2026-11-21 (Laurent): eight new weapons. Names are working names from his list. Every number is a [CLAUDE] placeholder
    // unless tagged. anim: 'id' = the weapon whose hand poses, sway, recoil, reload, sprint, muzzle flash, screen kick and sound
    // tables this one borrows (CONFIG.weaponAnim, filled at the end of this file); unlike `like`, none of its stats.
    // Plasma (Laurent: "using the Plasma Charge model"): the cell in each is the Plasma Charge model (WeaponKit.plasmaCell).
    // Blaster: "P-9 only in terms of look, functionally completely different. Its bullet impact has a slight explosive aoe
    // that spreads the damage around the impact area." splash: every target within radius m of where the bolt lands (and in
    // sight of that point) takes damage, full at the centre down to edge x at the rim; the target hit directly takes it too.
    blaster: {
      name: 'BLASTER', family: 'plasma', anim: 'arc', fireMode: 'semi',
      magSize: 8, reloadTime: 1.6, fireInterval: 0.45,
      bodyDamage: 30, headMultiplier: 2,
      falloffStart: 15, falloffEnd: 35, falloffMin: 0.6, range: 45,
      recoilPitch: 0.05, recoilYaw: 0.012, recoilRecover: 8, spreadHip: 1.2, spreadAim: 0, adsTime: 0.25,
      noise: 'arcSnap', sound: 'arc',
      splash: { radius: 2.0, damage: 25, edge: 0.3 } // m; HP at the centre; share left at the rim
    },
    // Plasma Welder (Laurent: "same as Cutting Torch, except visually, it makes blue flames and it has less range"). Copies the
    // Torch (like: cuts locks and Disabled doors, burns, leaves fire), but loads Plasma Charges: one cell of 10 is 10 rounds and
    // each round is roundTicks flame ticks, so a full cell burns 6 s like the Torch's tank. flame: the colour of its flame and fire.
    welder: {
      name: 'PLASMA WELDER', like: 'torch', family: 'plasma', ammo: 'plasma',
      magSize: 10, roundTicks: 6,
      range: 4,                 // the Torch 6
      burns: true,              // sets things alight as Fuel weapons do (Astropods, eggs) [CLAUDE: it is the Torch]
      flame: 0x3a8cff, fireTint: 0x3a7dff // blue flame and blue floor fire [CLAUDE shades]
    },
    // Pulse Cannon (Laurent: "hits in a wide circular aoe instead of pellets, pushes back opponents hit. Similar in the sense that it
    // looks like a shotgun"). blast: every target inside a cone of coneAngle degrees (full width, so a circle round your aim) out to
    // range m with a clear line takes bodyDamage, falling to blastMin x at the far end, and is pushed back push m (harder up close).
    pulseCannon: {
      name: 'PULSE CANNON', family: 'plasma', anim: 'bulkhead', fireMode: 'blast',
      magSize: 5, reloadTime: 2.2, fireInterval: 0.9,
      bodyDamage: 55, headMultiplier: 1, range: 9, coneAngle: 40, blastMin: 0.35,
      push: 3.0,
      recoilPitch: 0.07, recoilYaw: 0.012, recoilRecover: 7, adsTime: 0.35,
      noise: 'shotgun', sound: 'coilCharged' // the Coil Rifle's charged shot until it has its own [CLAUDE]
    },
    // Kestrel (Laurent: "highest rate of fire, lots of recoil, 20 bullet mag. Uses Mag model for its own Mag")
    smg: {
      name: 'KESTREL', family: 'ballistic', ammo: 'light', anim: 'carbine', fireMode: 'select', penetration: 1, // fireMode was 'auto'
      // 2026-11-28 (Laurent: "Add a Select fire 4-round burst to the Kestrel"): the fire selector (B / D-pad down, as the Carbine)
      // switches full auto and a 4-round burst (one burst per click). Starts on full auto, as it was [CLAUDE]. The burst's rounds
      // come at the gun's own rate; burstDelay: s after a burst before the next can start [CLAUDE]
      selectModes: ['auto', 'burst'], startSelect: 'auto', burstCount: 4, burstInterval: 0.055, burstDelay: 0.2,
      magSize: 20,              // [FIXED] Laurent
      reloadTime: 1.8, fireInterval: 0.055, // about 1090 a minute, the fastest gun (the Carbine 600, the Repeater 600)
      bodyDamage: 18, headMultiplier: 3,
      falloffStart: 12, falloffEnd: 30, falloffMin: 0.55, range: 60,
      recoilPitch: 0.03, recoilYaw: 0.022, recoilRecover: 6, spreadHip: 3.5, spreadAim: 1.2, adsTime: 0.25,
      noise: 'gunshot'
    },
    // Ironwood (Laurent: "like an all metal Mosin Nagant. No mags, instead load a bullet one at a time"; bolt action since
    // 2026-11-21, R1117: was the Semi-auto rifle). bolt: after each shot the bolt is worked (handle up, back, forward, down): delay s
    // after the shot, time s for the cycle; fireInterval covers both, so the next shot waits for the bolt. The bolt stays open while
    // rounds are loaded. [CLAUDE numbers]
    rifle: {
      name: 'IRONWOOD', family: 'ballistic', ammo: 'heavy', anim: 'bulkhead', fireMode: 'semi', penetration: 2,
      bolt: { delay: 0.1, time: 0.82, lift: 1.05, back: 0.065, // s after the shot, s for the cycle, rad the handle turns up, m it slides back
        // the right hand works it: shares of the cycle to reach the knob and to let go (the bolt moves between them); knob: its
        // centre in the bolt pivot's space; off: palm centre from the knob; fingers / palm: the hand's directions (gun space)
        hand: { reach: 0.2, leave: 0.8, knob: [0.045, -0.001, 0], off: [0.006, 0.012, 0.004], fingers: [-0.35, -0.25, -1], palm: [-0.55, -1, 0.1] } },
      magSize: 5, reloadTime: 2.5, reloadMode: 'shell', shellTime: 0.5, // one round at a time through the top; rounds already in are kept
      fireInterval: 0.95,       // was 0.35 as a semi-auto (bolt delay + time + a little)
      bodyDamage: 75, headMultiplier: 3,
      falloffStart: 50, falloffEnd: 100, falloffMin: 0.85, range: 140,
      recoilPitch: 0.07, recoilYaw: 0.01, recoilRecover: 6, spreadHip: 2.5, spreadAim: 0, adsTime: 0.4,
      noise: 'gunshot'
    },
    // Gremlin (Laurent: "between Kestrel and Military Carbine. Uses Mag model for its own Mag")
    bullpup: {
      name: 'GREMLIN', family: 'ballistic', ammo: 'light', anim: 'carbine', fireMode: 'auto', penetration: 2,
      magSize: 24, reloadTime: 2.0, fireInterval: 0.075, // 800 a minute
      bodyDamage: 30, headMultiplier: 4,
      falloffStart: 25, falloffEnd: 55, falloffMin: 0.7, range: 90,
      recoilPitch: 0.035, recoilYaw: 0.014, recoilRecover: 6, spreadHip: 2.8, spreadAim: 0.5, adsTime: 0.3,
      noise: 'gunshot'
    },
    // Simple pistol (Laurent: "more damage than Whisper but less than P-9, make as moddable as possible. Uses Clip model for its
    // own Clip"): every sight, muzzle and Mag / Grip attachment a pistol can take (no stock: no stocks on pistols, Laurent).
    simplePistol: {
      name: 'SLATE-1', family: 'ballistic', ammo: 'light', anim: 'whisper', fireMode: 'semi', penetration: 1,
      magSize: 12, reloadTime: 1.5, fireInterval: 0.3,
      bodyDamage: 40, headMultiplier: 3, // Whisper 22, P-9 60
      falloffStart: 20, falloffEnd: 40, falloffMin: 0.8, range: 70,
      recoilPitch: 0.03, recoilYaw: 0.008, recoilRecover: 9, spreadHip: 1.0, spreadAim: 0, adsTime: 0.22,
      noise: 'gunshot'
    },
    // Pocket shotgun (Laurent: "two shell at a time two barrel pocket shotgun. One trigger fire shoots both bullets, shooting 8
    // pellets in a horizontal spread"; 8 in total, R1112). shotCost: shells one pull fires; pellets: for a full pull (a pull with
    // one shell left fires that one with half the pellets). spreadFlat: the spread's height as a share of its width.
    pocketShotgun: {
      name: 'POCKET SHOTGUN', family: 'ballistic', anim: 'flare', ammo: 'shells', fireMode: 'pellets', penetration: 1,
      magSize: 2, shotCost: 2, reloadMode: 'mag', reloadTime: 1.6, startSpareMags: 3, // both shells go in together
      fireInterval: 0.5,
      pellets: 8, bodyDamage: 14, headMultiplier: 2, shoveMinPellets: 4,
      falloffStart: 4, falloffEnd: 10, falloffMin: 0.3, range: 22,
      recoilPitch: 0.11, recoilYaw: 0.02, recoilRecover: 7, spreadHip: 10, spreadAim: 8, spreadFlat: 0.25, adsTime: 0.25,
      noise: 'shotgun'
    },
    // ---- 2026-11-21 (Laurent): the HYDRA, the only Prime weapon. "works with any ammo type. the projectiles it fires are dependent
    // on the ammo it is loaded with" (R1121 to R1124: defaults kept). It holds two loaded sets; the fire selector key (B / D-pad down,
    // the Carbine's) switches between them. "Every odd ammo load sets the first type, then the even ammo load sets the second, unless
    // only one of the two is empty at which point only the empty one is refilled" (HydraRules.loadOrder). A reload brings the set it
    // loads up [CLAUDE]. Ammo dropped on its weapon slot picks the type (and kind) of the next load (R1122); with none picked, a set keeps
    // its type, an empty set takes the first type you carry (HydraRules.TYPES order). A set changing type sends its rounds back to the grid.
    // modes[type].as: the gun whose numbers, fire mode, sound and muzzle flash that type uses (R1121); any other field there overrides
    // them. Every type reloads as one magazine swap (the Hydra's own reload; the Bulkhead's shell by shell is not used) [CLAUDE].
    // glow: the canister and glowing parts while that type is in hand (plasma: the gun's own blue, or the Charge kind's colour;
    // flare: the Flare's colour) [CLAUDE shades]. Hand placed only (R1123, CONFIG.loot.handPlacedOnly); no attachments (R1124).
    hydra: {
      name: 'HYDRA', family: 'plasma', anim: 'pulseCannon', ammo: 'plasma', multiAmmo: true,
      adsTime: 0.45, reloadTime: 2.4,
      // kick: x the gun's recoil animation and the screen shake per shot (Laurent 2026-11-21: "the recoil animation is too much
      // across the board (except for Shells), but there should basically be no recoil or just barely when shooting with a Fuel Cell")
      // [CLAUDE: the numbers]. The camera's own climb is the borrowed gun's (recoilPitch), untouched.
      // plasma roundTicks: one Charge unit lasts 2 shots (Laurent: "Plasma Charge should hold at least 20 shots in the Hydra"):
      // a regular cell 20 shots, Powered 30, Ionized and Quantum 40 (the Plasma Welder's rule, CombatRules.fire).
      modes: {
        light:     { as: 'bullpup', glow: 0xffb040, kick: 0.35 },                      // full auto rounds (2026-11-28 (Laurent): Light Rounds fire as the Gremlin)
        heavy:     { as: 'rifle', glow: 0xffa030, kick: 0.45 },                        // 2026-11-28 (Laurent): Heavy Rounds fire as the Ironwood (Light fire as the Gremlin); glow and kick [CLAUDE placeholder]
        shells:    { as: 'bulkhead', reloadMode: 'mag', glow: 0xff4a2a, kick: 1 },     // pellets (the Bulkhead's 6 shells, loaded at once)
        fuel:      { as: 'furnace', glow: 0xff7a1a, kick: 0.03 },                      // flame cone, barely a kick
        plasma:    { as: 'pulse', glow: 0, kick: 0.3, roundTicks: 2 },                 // bolts, full auto, 2 shots a unit
        flare:     { as: 'flare', reloadTime: 1.6, glow: 0xff3020, kick: 0.5 }         // one flare a shot
      }
    },

    // ---- Melee weapons (brief v0.14). Melee ignores armour altogether, so their Penetration is no longer used.
    // Damage and rarity are Laurent's (Round 14); the rest is A3's proposal (agents/A3-melee-r3.md).
    // They take a weapon slot (R46 a). Left click (or F) swings; right click is the secondary attack.
    // bodyDamage is before armour (Astropod body Armour 1): Penetration 1+ passes it unchanged.
    // Melee rework (Laurent, Chivalry style): held upright, left click (or F) = primary, right click = secondary.
    // Each attack is a small keyframe table: phase times in s (x CONFIG.stamina.emptyMeleeTime while the bar is empty)
    // and poses [x, y, z, pitch, yaw, lean, roll] for the end of the windup (ready) and of the strike (hit).
    // Pose: x/y/z m offset of the grip from its rest spot (+x right, +y up, -z forward); pitch rad (0 = upright,
    // negative tips the top forward); yaw rad (+ = left); lean rad (top leans left in the view plane); roll rad (turns the
    // blade about its own length). Damage lands at the end of the strike (single target and charge) or while the blade
    // passes (cleaves). Primary damage, reach and noise are the weapon's bodyDamage / headDamage / reach / noise.
    // Claude defaults: every time, pose, trail and gauge number below (the damages are Laurent's).
    shiv: {
      name: 'SHIV', family: 'melee', fireMode: 'melee', magSize: 0, penetration: 1,
      bodyDamage: 20, headDamage: 100, reach: 2.2, noise: 'shiv', shoveDistance: 1.0, // damage [FIXED: R51]; body 50 -> 20 (Laurent 2026-11-17)
      bleedChance: 1 / 4,      // 2026-11-28 Bleeds (Laurent): a Shiv hit on a Pirate adds a Bleed stack 1 time in 4 (CONFIG.bleed)
      whoosh: 'shiv', whooshNoise: 3,  // R81: swing sound (Sfx.whoosh) at the start of every strike; m Astropods hear it
      view: { scale: 0.72, idle: [0, 0, 0, -0.2, 0.05, 0.3, 0.5] },  // idle: upright, leaning in a little
      // Primary: a forward stab (thrust out and back). 0.4 s in all, like the old swing. Single target, head/body rules.
      primary: { type: 'single', windup: 0.08, strike: 0.07, recover: 0.25,
        ready: [0.0, -0.04, 0.06, -1.2, 0.35, 0, 0.6], hit: [-0.12, 0.03, -0.28, -1.25, 0.3, 0, 0.6] },
      // Secondary: a slash; 35 to every Astropod in a small cleave (Laurent). arc: degrees in front of you.
      // R84: alternates like the Axe sweep (same continuity rule, see axe.secondary), but the first slash goes left to
      // right. ready / hit are the left-to-right poses; right to left mirrors them. Claude default: chainWindow.
      secondary: { type: 'cleave', bodyDamage: 20, arc: 90, // slash 35 -> 20 (Laurent 2026-11-17)
        windup: 0.1, strike: 0.14, recover: 0.26, noise: 'shiv',
        firstSweep: 'leftToRight', alternate: true, chainWindow: 0.5,
        ready: [-0.3, 0.06, 0.02, -1.1, 1.2, 0, -1.57], hit: [0.2, 0.0, -0.04, -1.1, -1.2, 0, -1.57] }
    },
    axe: {
      name: 'AXE', family: 'melee', fireMode: 'melee', magSize: 0, penetration: 2,
      bodyDamage: 100, headDamage: 100, reach: 2.6, noise: 'axe', shoveDistance: 1.5, // damage [FIXED: R51]
      staminaCost: { primary: 20, secondary: 25 }, // the sweep costs 25 [Laurent, 2026-11-10]
      whoosh: 'heavy', whooshNoise: 3, // R81: swing sound at the start of every strike; m Astropods hear it
      view: { scale: 0.75, idle: [0, 0, 0, -0.15, 0.1, 0.3, 1.0] },
      // Primary: overhead chop, top to bottom (raise, chop down). 0.75 s (was 0.65): heavier windup and follow-through.
      // obstacleRays: R83, degrees above the aim line of the rays that look for a wall, prop or door to hit (the head
      // comes down from above). Claude default.
      primary: { type: 'single', windup: 0.28, strike: 0.1, recover: 0.37, kick: 0.02, obstacleRays: [0, 15, 30],
        ready: [0.02, 0.24, 0.1, 0.55, 0.35, 0.45, 0.9], hit: [-0.14, -0.14, -0.08, -1.35, 0.5, -0.15, 0.9] },
      // Secondary: a sweep that follows the mouse (R48): the blade turns `arc` degrees against the view during the
      // strike, so turning the mouse with the swing drags it further (against it, shorter). Every Astropod it passes takes
      // bodyDamage (always a body hit). strike 0.5 and the 1.6 s total match the old sweep (0.5 s swing + 1.1 s cooldown).
      // R76: the first sweep goes right to left; a sweep started continuously after the previous one goes the other way
      // (alternating), otherwise it starts over right to left. Continuous = it starts within chainWindow s after the
      // previous sweep's recovery ended, or comes from the input buffer, or right click is still held (repeat). Any other
      // attack in between, or a weapon switch, starts over. ready / hit below are the left-to-right poses; right to left
      // uses them mirrored (MeleeRules.mirrorCleave). Claude default: chainWindow.
      secondary: { type: 'cleave', bodyDamage: 100, arc: 120, // sweep damage = the chop [Laurent, 2026-11-10]
         windup: 0.15, strike: 0.5, recover: 0.95, noise: 'axeSweep',
        firstSweep: 'rightToLeft', alternate: true, chainWindow: 0.5,
        ready: [-0.3, 0.06, 0.02, -1.15, 1.3, 0, -1.57], hit: [0.22, 0.0, -0.05, -1.15, -1.3, 0, -1.57] }
    },
    hammer: {
      name: 'HAMMER', family: 'melee', fireMode: 'melee', magSize: 0, penetration: 3,
      bodyDamage: 100, headDamage: 120, reach: 2.9, noise: 'hammer', shoveDistance: 2.5, // damage [FIXED: R51]
      whoosh: 'heavy', whooshNoise: 3, // R81: swing sound at the start of every strike; m Astropods hear it
      staminaCost: { secondary: 10 },   // the charge costs 10 when it starts, then CONFIG.stamina.chargeDrain per s held (primary: stamina.cost.hammer)
      view: { scale: 0.75, idle: [0, 0, 0, -0.12, 0.1, 0.3, 0.6] },
      // Primary: overhead swing top to bottom. 0.9 s, like the old swing.
      primary: { type: 'single', windup: 0.36, strike: 0.11, recover: 0.43, kick: 0.03, obstacleRays: [0, 15, 30], // R83, as the Axe chop
        ready: [0.02, 0.26, 0.12, 0.6, 0.35, 0.45, 0.6], hit: [-0.14, -0.16, -0.08, -1.4, 0.5, -0.15, 0.6] },
      // Secondary: hold right click to raise the Hammer and charge; release for an area smash on the floor `ahead` m in
      // front of you (Laurent: damage 90 to 270 and radius 1.5 m to 3 m, both growing with the hold, capped at 3 s).
      // raise: s the Hammer takes to go up (part of the hold). Head counts as a body hit. Replaces the old 1.5 s windup.
      secondary: { type: 'charge', maxTime: 3, minDamage: 90, maxDamage: 270, minRadius: 1.5, maxRadius: 3,
        raise: 0.35, strike: 0.13, recover: 1.0, ahead: 1.6, shoveDistance: 2.5, noise: 'hammerSmash', kick: 0.05,
        whoosh: 'heavyCharged',    // R81: louder whoosh when the blow comes down (on release); holding the charge makes no noise
        noSprint: true,            // you can walk while charging, not sprint
        tremble: 0.004,            // m of shake at full charge
        ready: [0.02, 0.16, 0.04, 0, 0.25, 0.5, 0.6], hit: [-0.16, -0.2, -0.08, -1.5, 0.5, -0.15, 0.6] }
    },
    // 2026-11-17 (Laurent): the Crowbar. A melee weapon that also pries doors open when the power is off (CONFIG.doors.pry).
    // "A bit more damage than the Shiv" [FIXED]: body 30 vs the Shiv's 20 (Laurent 2026-11-17; R455 had 25); head 120 [CLAUDE, head still to confirm]. Not usable from the
    // other slot as a quick melee (the off-hand strike is the Shiv's only, MeleeRules.offhandShiv) [FIXED]. Grid 3x1 [FIXED].
    // Primary only: an overhead swing like the Axe chop, lighter and quicker. No secondary until Laurent gives one.
    // Every time, pose, reach, penetration and noise below: [CLAUDE].
    crowbar: {
      name: 'CROWBAR', family: 'melee', fireMode: 'melee', magSize: 0, penetration: 2,
      bodyDamage: 30, headDamage: 120, reach: 2.4, noise: 'crowbar', shoveDistance: 1.2, // body 30 [FIXED: Laurent 2026-11-17; was 25, R455]
      whoosh: 'heavy', whooshNoise: 3,
      // Animation pass (2026-11-17, "make model and animations for the Crowbar") [CLAUDE, for Laurent's eye]: poses [x, y, z, pitch, yaw, lean, roll]
      // draw: offset at the start of the switch, eased out (the bar comes up from over the shoulder, turning into the hand);
      // fidget: every `every` s while idle, a heft of the bar's weight in the hand lasting `time` s;
      // primary.pass: the pose the swing goes through half way (an arc over the top, the hook leading) [CLAUDE];
      // hook forward (blows land claw first, pointing down): done by weaponModels.views.crowbar.spin, the hand keeps roll 0.3
      view: { scale: 0.75, idle: [0.03, 0.1, 0.03, -0.35, 0.2, 0.22, 0.3], // idle raised 2026-11-17 (the fist was half off screen, the hook by the crosshair)
        draw: [0.05, -0.1, 0.08, 0.9, -0.2, 0.4, -0.6],
        fidget: { every: 7, time: 1.2, pose: [0, -0.02, 0.01, 0.3, -0.05, 0.12, 0.35] } },
      primary: { type: 'single', windup: 0.2, strike: 0.09, recover: 0.31, kick: 0.015, obstacleRays: [0, 15, 30],
        ready: [0.02, 0.22, 0.1, 0.55, 0.35, 0.45, 0.3], hit: [-0.14, -0.14, -0.08, -1.35, 0.5, -0.15, 0.3],
        pass: [-0.05, 0.2, -0.12, -0.45, 0.42, 0.2, 0.3] }
    },
    // 2026-11-28 (Laurent): "The Pipe becomes a melee weapon, like the crowbar but without the special uses of the crowbar to open
    // doors" [FIXED]. The Crowbar's numbers, swing, poses and sounds; it never pries a door (game.js isCrowbar is the Crowbar only).
    // [CLAUDE]: the same damage and reach as the Crowbar, its own noise and stamina keys (same values), Uncommon as the Pipe item was,
    // grid 3x1 as before, the item's look B (src/models/pipe.js). The old upgrade item (upgrade:pipe) is turned into this weapon in
    // the loot pools, the Scrapper's stock and old saves (SaveRules.check).
    pipe: {
      name: 'PIPE', family: 'melee', fireMode: 'melee', magSize: 0, penetration: 2,
      bodyDamage: 30, headDamage: 120, reach: 2.4, noise: 'pipe', shoveDistance: 1.2,
      whoosh: 'heavy', whooshNoise: 3,
      view: { scale: 0.75, idle: [0.03, 0.1, 0.03, -0.35, 0.2, 0.22, 0.3],
        draw: [0.05, -0.1, 0.08, 0.9, -0.2, 0.4, -0.6],
        fidget: { every: 7, time: 1.2, pose: [0, -0.02, 0.01, 0.3, -0.05, 0.12, 0.35] } },
      primary: { type: 'single', windup: 0.2, strike: 0.09, recover: 0.31, kick: 0.015, obstacleRays: [0, 15, 30],
        ready: [0.02, 0.22, 0.1, 0.55, 0.35, 0.45, 0.3], hit: [-0.14, -0.14, -0.08, -1.35, 0.5, -0.15, 0.3],
        pass: [-0.05, 0.2, -0.12, -0.45, 0.42, 0.2, 0.3] }
    }
  },

  // Melee weapon viewmodels and effects (Claude defaults)
  meleeView: {
    base: [0.24, -0.3, -0.5],  // m: where the grip rests in front of the camera (right, down, forward)
    swayIdle: 0.004,           // unused since 2026-11-18: melee weapons use the irregular idle sway (CONFIG.anim.viewmodel.idle)
    swayLook: 0.02,            // m the weapon lags behind a mouse turn (per rad turned this frame x 60)
    raiseDrop: 0.15,           // m the weapon starts below its rest spot when it is drawn
    trail: {                   // cleave trail (Shiv slash, Axe sweep): a flat fan showing the arc being hit
      inner: 0.9,              // m: inner edge (the outer edge is the weapon's reach), so it reads as a crescent
      innerBright: 0.1,        // brightness at the inner edge, x the outer edge
      drop: 0.35,              // m below eye height
      fade: 0.25,              // s it fades out after the strike
      colour: 0xdfe8ff,        // pale; drawn additive
      bright: 0.55             // brightness next to the blade (older parts of the arc are dimmer)
    },
    ring: { life: 0.6, colour: 0xffd27a, bright: 0.8, preview: 0.25, width: 0.12 }, // Hammer smash ring on the floor; preview: brightness while charging; width m
    // 2026-11-12: sprinting with a melee weapon (same timing as the guns, CONFIG.anim.viewmodel.sprint). Added to the
    // pose [x, y, z, pitch, yaw, lean, roll]: held low by the hip, top tipped forward, swinging with the run.
    sprint: { pose: [0.02, -0.08, 0.05, -0.55, 0.15, -0.1, 0], bob: { up: 0.018, forward: 0.02, pitch: 0.14, side: 0.012 } }
  },

  // ---- Armour and Penetration (brief v0.14) ----
  // Penetration >= Armour Level: full damage; below: half [FIXED]. Armour is never damaged [FIXED].
  penetration: {
    family: { fuel: 1, plasma: 2, melee: 0 },  // [FIXED]; ballistic weapons set their own (R45)
    belowFactor: 0.5                          // damage multiplier when Penetration < Armour Level [FIXED]
  },

  // Laurent's 10 weapon picks. Every run starts with the P-9 only (R38). Test key M (was L until 2026-11-21; test only, not in the
  // final game) swaps the weapon in hand for a random one of these with a full magazine and spare ammo.
  weaponTest: {
    loadout: ['p9', 'whisper', 'bulkhead', 'carbine', 'torch', 'furnace', 'flare', 'arc', 'pulse', 'coil', 'shiv', 'axe', 'hammer', 'muncher', 'torchPirate', 'crowbar', 'pipe', 'blaster', 'welder', 'pulseCannon', 'smg', 'rifle', 'bullpup', 'simplePistol', 'pocketShotgun', 'hydra'], // the last eight: 2026-11-21; hydra 2026-11-21 (Prime)
    switchTime: 0.35          // s to swap weapons (can't fire meanwhile; a reload in progress is cancelled)
  },

  // Bare melee (F, or with a gun in hand). Melee ignores armour altogether: 25 per body hit, 4 hits (R50)
  melee: {
    ignoresArmour: true,     // all melee, bare or a melee weapon, ignores armour (Laurent, after Round 14)
    penetration: 0,          // no longer used: melee ignores armour
    reach: 2.0,              // m [FIXED via plan]
    bodyDamage: 10,          // [FIXED: R50 25; Laurent 2026-11-17: 10]
    headDamage: 100,         // 1 head hit kills [FIXED]
    cooldown: 0.55,          // s between swings
    hitTolerance: 0.15,      // m added to hitboxes for melee only (easier to land at arm's length)
    shoveDistance: 1.5,      // m a melee hit pushes an Astropod back (R16, from A1)
    shoveTime: 0.2,          // s the push takes; it can't move or bite during it
    // R81: every swing (bare melee and the melee weapons' attacks) plays a whoosh at the start of its strike, and it's
    // a slight noise for Astropod hearing (separate from the impact noise, CONFIG.noise, which is unchanged).
    // These are bare melee's and the default for weapons that don't set their own whoosh / whooshNoise.
    whoosh: 'bare',          // Sfx.whoosh sound: 'shiv' (short, high), 'heavy' (longer, lower), 'heavyCharged' (louder), 'bare'
    whooshNoise: 3,          // m Astropods hear a swing (Claude default)
    // R80: input buffer. A click (left or right, or F) in the last bufferWindow s of an attack's recovery (bare melee: of
    // its cooldown) is kept and fires as soon as the attack can start. One at most (a newer press replaces it); cleared on a
    // weapon switch, opening the inventory or using a med. A weapon or attack can set its own bufferWindow.
    // A buffered Hammer charge is a press: it keeps charging only if right click is still held, otherwise it's a tap blow.
    buffer: true,            // debug panel toggle ("Melee input buffer") to compare with it off
    bufferWindow: 0.25,      // s before the end of recovery (Claude default)
    // R83: an attack makes its impact noise (CONFIG.noise) only if it hits an Astropod or its blade or head meets an
    // obstacle within reach: a wall, a prop or container, or a closed or partly closed door (the gun hitscan's boxes; the
    // floor doesn't count). A miss makes only the whoosh. Exception: the Hammer's charged blow slams the floor, so it
    // always counts. Hitting an obstacle plays Sfx.clang (metal for walls, doors and metal props; a thud for crates).
    obstacleRays: [0],       // degrees above the aim line: stab and bare melee look along the aim line only (an attack can set its own)
    obstacleStep: 5          // degrees between the rays sampled across a cleave's swept arc (Claude default)
  },

  // Player stats raised in the HUB. Placeholder until the HUB exists: every level is 0 for now.
  // The HUB, menu version (2026-11-20, Laurent; brief v2.39 sections 4 and 8, hub-menu-plan.md). Rules: rules/save.js,
  // rules/progress.js, rules/hub.js. Saves live in this browser (save.js), one per slot.
  // 2026-11-22 (Laurent): the walkable HUB ship (hub-walk-plan.md, R1176 to R1187; hub-walk.js, game.js startWalk / walkTick).
  // Map: levels/maps/hub-ship.json (rules.hub, its "hub" block: traders, blockers, interaction points). Numbers are [CLAUDE] defaults.
  hubWalk: {
    on: true,                // raids end in the walkable HUB and the HUB menu has a BACK TO THE SHIP button; false = menu only, as before
    map: 'hub-ship',         // the map file the walkable HUB loads
    interactRange: 2.2,      // m: the Raid terminal and the stash locker
    talkRange: 2.8,          // m: a trader
    facingAngle: 0.6,        // rad: how far off your view a target may be and still be the one F reaches
    // R1185 (Laurent: "make it feel homey, this is the player's only safe space"): lit warm, a light haze, never the raid's darkness.
    // Laid over CONFIG.look when the HUB map loads (game.js init); every lamp on, none faulty.
    look: {
      fog: 0x1c1510, fogNear: 9, fogFar: 46,
      // 2026-11-23 (Laurent: "make the lights inside the HUB dimmer and come from real light sources, so wall fixtures and standing
      // lamps, mostly"): the base light cut right down (was ambient 0.85, hemi 0.6) and no ceiling lamps (map rules.mapLamps):
      // every lamp is one of the map's own (hub-ship.json lamps), each a point light from the wall pool [CLAUDE numbers]
      ambient: 0x7a6248, ambientIntensity: 0.22,
      hemiSky: 0xa08868, hemiGround: 0x2a1e14, hemiIntensity: 0.14,
      // W4: lamps throw wider, softer pools than in a raid (merged into CONFIG.look.lights). poolWall: every HUB lamp gets a real
      // light (19 lamps; the ceiling pool is unused, so the light count stays about the raid's 14)
      lights: { poolCeiling: 0, poolWall: 16, ceiling: { intensity: 7, angle: 0.95, penumbra: 0.55 }, wall: { intensity: 2.4, distance: 8 } }
    },
    lamps: { all: 0xffb870, medical: 0xffe6c8 }, // W4 (R1185): every lamp warm tungsten (pictures 2, 5, 6, 11), the clinic a softer warm white [CLAUDE]
    // 2026-11-23 (Laurent, reference sketches/hub/hub-ref-13.jpg: "Change the floor texture of the HUB to metal grating textures and
    // black metallic surfaces", yellow railings, its colour scheme): the HUB's own skins, laid over every Sector's list while the HUB
    // map is loaded (look.sectorSkins below the CONFIG literal), so each HUB room picks one by its Room kind. Black ribbed metal walls
    // with red-pink light strips, teal strips in a dark trussed ceiling, warm lamps (lamps above). Halls and corridors: bar grating;
    // rooms: black diamond plate [CLAUDE: which kind gets which, every colour and number]. Map rails in the HUB: `rail` colour.
    skins: [
      { id: 'hub-1', name: 'HUB: black ribs, grating', kinds: ['living', 'corridor'], wear: 0.45,
        wall: { p: 'stiffeners', c: 0x1c1e20, step: 0.6, band: { c: 0xff4a5a, at: 2.62, h: 0.07, glow: 0.8 } },
        lower: { p: 'armour', c: 0x161819 }, trim: { c: 0x2c2f32 },
        floor: { p: 'grating', c: 0x46494b },
        ceiling: { p: 'trusses', c: 0x1a1c1e, beam: 0x34383c, pipe: 0x24272a, light: { c: 0x38dce6, a: 0.85, shape: 'strip' } } },
      { id: 'hub-2', name: 'HUB: black plate', kinds: ['bedroom', 'service', 'kitchen', 'office', 'meeting', 'control', 'hangar', 'bathroom'], wear: 0.4,
        wall: { p: 'armour', c: 0x1e2022, inset: 0x17191a, band: { c: 0xff4a5a, at: 2.3, h: 0.05, glow: 0.7 } },
        lower: { p: 'stiffeners', c: 0x141617, step: 0.5 }, trim: { c: 0x2c2f32 },
        floor: { p: 'checker', c: 0x2e3133 },
        ceiling: { p: 'plates', c: 0x1c1e20, light: { c: 0x38dce6, a: 0.7, shape: 'strip' } } },
      // 2026-11-23 (Laurent: "give the clinic, cell and scrapper booth that look as well"): the hall skin for the low rooms (Clinic,
      // Cell: ceilings 1.7 to 2.1 m), its red strip lower so it shows. Picked by the map (space skin 'hub-3'), never by Room kind.
      { id: 'hub-3', name: 'HUB: black ribs, grating, low', kinds: [], only: true, wear: 0.45,
        wall: { p: 'stiffeners', c: 0x1c1e20, step: 0.6, band: { c: 0xff4a5a, at: 1.15, h: 0.05, glow: 0.6 } }, // under the rooms' low wall lamps (1.45 to 1.55 m)
        lower: { p: 'armour', c: 0x161819 }, trim: { c: 0x2c2f32 },
        floor: { p: 'grating', c: 0x46494b },
        ceiling: { p: 'trusses', c: 0x1a1c1e, beam: 0x34383c, pipe: 0x24272a, light: { c: 0x38dce6, a: 0.85, shape: 'strip' } } }
    ],
    rail: { colour: 0xd8a420, shininess: 30 }, // safety yellow, painted steel (picture 13)
    figure: { colour: 0x8c8a84, dark: 0x5c5a56, radius: 0.35 }, // R1181: grey stand-ins
    // 2026-11-22: trader models replace their grey stand-in (models: id -> true). The Old Man from Laurent's portrait
    // (src/models/old-man.js, viewer tools/old-man-viewer.html). Colours from the portrait; trousers and boots [CLAUDE].
    // 2026-11-26 (Laurent: "make models for the other traders"): the Doctor, Matron, Prisoner and Scrapper from their portraits
    // (src/models/traders.js, viewer tools/trader-viewer.html). Set one false to get its grey stand-in back.
    models: { oldMan: true, doctor: true, matron: true, prisoner: true, scrapper: true },
    // Their looks (traders.js DEFAULTS has the rest: build, arm targets). Colours picked from the portraits; below the chest
    // [CLAUDE]: coat lengths, trousers, boots, poses (Doctor hands in pockets, Matron arms crossed as in her portrait,
    // Prisoner seated on the bunk's edge with her head bowed as in her portrait, Scrapper arms loose). scale: x the 1.8 m frame.
    traderLooks: {
      doctor: { scale: 1.04, coat: 0.52, lensGlow: 0.3,
        colours: { coat: 0xd6d0bb, coatShade: 0xa8a38e, shirt: 0x4b3552, trousers: 0x24232b, boot: 0x131313, skin: 0xcdbf9a,
                   flush: 0xc58866, hair: 0x15171a, rim: 0xb8963e, lens: 0xb8606c, tube: 0x18191b, brass: 0xb8963e } },
      matron: { scale: 0.97, coat: 0.5,
        colours: { coat: 0xb9ab82, coatShade: 0x857a5c, belt: 0x8e8262, shirt: 0x2a1c24, trousers: 0x1e1b20, boot: 0x141214,
                   skin: 0xe2bf9e, flush: 0xd29a84, hair: 0x141215, eye: 0x2a1a18, lip: 0xa8424a } },
      prisoner: { scale: 0.95, coat: 0.3,
        sit: { soleY: -0.47 },   // m below the seat to the soles: the cell floor under the bunk's edge
        colours: { coat: 0xb3121c, coatShade: 0x6e0b12, button: 0x2a0c0e, trousers: 0x1a1719, boot: 0x121012, skin: 0xe6e0c8,
                   flush: 0xd8b8a8, hair: 0x0e0f12, eye: 0x2a2224, lip: 0x4a2a2c, blood: 0xb0141c } },
      scrapper: { scale: 1.0, coat: 0.14,
        colours: { coat: 0x585c4b, coatShade: 0x3b3e33, trousers: 0x3d3d33, pocket: 0x33332a, boot: 0x1f1b17, skin: 0xc8957a,
                   flush: 0xc2705c, hair: 0x1d1611, beard: 0x2b2119, eye: 0x221812, beanie: 0x7b8080, beanieDark: 0x5f6464,
                   patch: 0xa88a58, patch2: 0x6b5a42 } }
    },
    oldManLook: {
      colours: { coat: 0x3b3a86, coatDark: 0x24234f, piping: 0x7a2630, brass: 0xb59a52, trousers: 0x1d1c26, boot: 0x141312,
                 skin: 0xd8ad92, flush: 0xc46a5c, hair: 0xe8e6df, rim: 0x2a2520, lens: 0xeef2f4 },
      lensGlow: 0.35,   // the white glare of his glasses (portrait), a little self-lit
      face: 'A',        // R1317 Laurent picked A. R1316: lower face look '0' (first), 'A' small chin, 'B' tapered jaw, 'C' chin tucked under the moustache
      stoop: 0.14,      // rad, his back's forward lean
      // seated on the stairs (R1315, Laurent's pictures): leaning forward, knees apart, forearms on the thighs, hands clasped
      // between the knees. Model space, origin at the seat, +z forward, x for his left (mirrored). Shins and arms are solved to these.
      sit: { lean: 0.6, neckBack: 0.6, headBack: 0.35, thighUp: 0.05, splay: 0.22,
             soleY: -0.36, feetX: 0.2, feetZ: 0.56, elbow: [0.16, 0.2, 0.27], wrist: [0.05, 0.17, 0.46], hand: [0.9, 0, -0.5] }
    },
    plate: { width: 0.9, above: 0.22 },                        // m: the name plate over each trader, in the trader's credit colour
    // 2026-11-28 (Laurent): the Shooting Range, the west room behind the Matron (map hub.range, sketches/hub/range-pass.py; rules
    // rules/range.js, drawn by hub-walk.js, run by game.js rangeStep). Opens when the Firearm Specialist quest (id weaponSpecialist) is
    // done: a pop-up says so, the Matron stands back behind its door, the door stays open. Inside, the gun comes up; reloads take
    // nothing from the inventory (the magazines are put back as they were when you walk out); pointing out of the doorway holds the
    // gun low and stops the trigger (no trader can be aimed at), and an unseen box across the doorway stops every round.
    range: {
      on: true,
      quest: 'weaponSpecialist',
      inStep: 0.6,       // m past the door line before the gun comes up [CLAUDE]
      aimMargin: 0.5,    // m the aim box spreads past the doorway each way (shotgun spread, the gun's offset) [CLAUDE]
      pool: 999,         // spare rounds the gun sees in the range, every frame (never taken from the inventory) [CLAUDE]
      board: { colour: 0x8a8d90, ring: 0x2a2c2e, stand: 0x3a3d40, depth: 0.04, legW: 0.05 }, // placeholder grey boards (Laurent: "Placeholder boards") [CLAUDE]
      holes: { max: 240, r: 0.012, colour: 0x0c0c0c }, // bullet holes on the boards, oldest reused past max [CLAUDE]
      // the pop-up when the quest is handed in [CLAUDE words]
      pop: { head: 'SHOOTING RANGE OPEN', name: 'THE SHOOTING RANGE IS OPEN',
             lines: ['In the Stern Corridor, behind the Matron.', 'Your weapon comes up as you walk in.', 'Ammo used in the range is free: nothing is taken from your inventory.'] }
    },
    // 2026-11-23 (Laurent R1386: "a window seat, with an actual window porthole the player can see through"): the nook's porthole
    // (world.js) and what you see through it (hub-walk.js space): stars on a far sphere round the ship, and the ice planet Bastion
    // (the system's planet, CONFIG.hub.spaceMap) off the starboard side [CLAUDE: the view, the planet's look and every number].
    raidScreen: { prop: 'hubTerminal' }, // 2026-11-23 (Laurent): the wall screen drawn in the player's UI colour (hub-walk.js raidScreen; CONFIG.ui.colour)
    porthole: { ring: 0x3a4045, glass: 0x9fc4cc, glassOpacity: 0.12, bolts: 10 },
    // 2026-11-23 (Laurent R1393 "Barred window"): the Prisoner's cell window (map barWindows, world.js): dark steel round bars
    // (rod m radius, gap m apart) in a frame (frame m wide) [CLAUDE look and numbers]
    bars: { colour: 0x2c2f32, frameColour: 0x3a3e42, rod: 0.022, gap: 0.12, frame: 0.07 },
    // a skybox: drawn round the camera wherever it is (hub-walk.js), inside the draw distance (camera.far follows the fog, about 49 m)
    space: {
      stars: 1600, radius: 40, starSize: 0.42, starColours: [0xffffff, 0xcfe0ff, 0xffe8c8],
      planet: { dir: [0.86, -0.5, 0.1], dist: 42, r: 14.5, sun: [-0.35, 0.55, 0.75], lit: 0xdfeef4, mid: 0x8fb4c8, dark: 0x0c1418, bands: 0xbcd6e2 }
    },
    // 2026-11-22 (Laurent): the Jukebox, a HUB add-on the player builds on the UPGRADES tab (CONFIG.hub.addons.jukebox). It stands
    // in your quarters (his pick) against the east wall north of the stash locker, front to the west [CLAUDE spot]. F cycles
    // off -> track 1 -> 2 -> 3 -> off. Placeholder look (grey cabinet, amber panel) and placeholder tracks until Laurent sends
    // the look and the music. range: m the music carries ((1 - d/range)^1.5); vol: loudness at the jukebox; muffle: Hz low-pass
    // at the edge of range (full brightness close by). Tracks: gritty noise drums and a saturated low drone (no clean tones, R309),
    // bpm and the 16-step patterns (x = hit) [CLAUDE placeholders].
    jukebox: {
      x: 7.68, z: -8.4, yaw: -Math.PI / 2, w: 0.9, d: 0.55, h: 1.55,
      range: 16, vol: 0.55, muffle: 900,
      tracks: [
        { name: 'TRACK 1', bpm: 84,  kick: 'x.......x.......', snare: '....x.......x...', hat: 'x.x.x.x.x.x.x.x.', bass: [55, 55, 49, 41.2] },
        { name: 'TRACK 2', bpm: 112, kick: 'x.....x...x.....', snare: '....x.......x..x', hat: 'xxx.xxx.xxx.xxxx', bass: [65.4, 61.7, 55, 49] },
        { name: 'TRACK 3', bpm: 70,  kick: 'x..........x....', snare: '........x.......', hat: '..x...x...x...x.', bass: [41.2, 41.2, 46.2, 36.7] }
      ]
    }
  },
  hub: {
    // 2026-11-22 (Laurent): HUB add-ons the player builds ("Jukebox in HUB as one of the add-on the player can craft"), one row each on
    // the UPGRADES tab. cost: [{ item, count }] taken from the stash; empty = free for now (Laurent's pick, like the stash upgrade).
    // Built ones are kept in save.addons ({ jukebox: true }). Where each stands: CONFIG.hubWalk.<id>.
    addons: {
      jukebox: { name: 'JUKEBOX', text: 'Plays music in your quarters.', cost: [] }
    },
    // 2026-11-22 (Laurent): the RAID tab's space map (raid-map-plan.md, R1197 to R1204; spacemap.js, rules/spacemap.js).
    // A tilted amber grid disc round the ice planet Bastion; one dot per place. file = the map it loads (none = a placeholder dot,
    // shown with NO SIGNAL, can't be clicked, R1197 / R1203). x, z = place on the disc (grid units, the disc is r 100, Bastion at 0, 0),
    // y = height of the dot over the grid. model = the station hologram shown when zoomed in (spacemap.js builds).
    spaceMap: {
      places: [
        { id: 'rig',         name: 'The RIG',       file: 'test-map',     x: 46,  z: 22,  y: 5, model: 'rig' },        // R1204: in the asteroid belt
        // lock (2026-11-26, Laurent R1539): the place shows LOCKED and can't be picked until that quest is done ('quest:<id>') or that world
        // flag is on (no save, a Test Run: never locked). Asclepius opens with An Important Document (R1538); Ring Station has no quest yet.
        { id: 'asclepius',   name: 'Asclepius',     file: 'asclepius',    x: -26, z: -22, y: 7, model: 'asclepius', lock: 'quest:importantDocument' },
        { id: 'ring',        name: 'Ring Station',  file: 'ring-station', x: -82, z: 48,  y: 9, model: 'ring', lock: ['hub.soilJarGiven', 'accepted:rogueSignal'] }, // 2026-11-27 (Laurent, Rogue Signal): also opens when that quest is accepted; 2026-11-26 (Laurent, R1569, R1570): opens when the Old Man is given a Jar of Soil (his giftItems); was quest:TODO_QUEST_RING_STATION       // R1204: far out, set apart from the rest
        { id: 'prison',      name: 'Prison',        file: null,           x: 22,  z: -30, y: 6 },
        { id: 'grand',       name: 'Grand Station', file: null,           x: 14,  z: 32,  y: 8 },
        { id: 'flagship',      name: 'Flagship',      file: null,         x: 34,  z: -6,  y: 10 } // 2026-11-27 (Laurent, R1590): was Battlecruiser
      ],
      planet: { name: 'Bastion', r: 7 },            // R1204 (Laurent): the ice planet everything happens round
      moon: { r: 2.2, orbit: 15, turn: 0.05 },      // its one small moon (no name given); turn = radians a second
      sun: { x: 78, z: -70, r: 6 },                 // the system's one sun, out at the edge of the disc [CLAUDE]
      belt: { r0: 40, r1: 54, rocks: 160, turn: 0.004 }, // the asteroid belt round Bastion the RIG sits in [CLAUDE numbers]
      sweep: 0.35,                                  // the radar sweep, radians a second [CLAUDE]
      zoomTime: 1.2,                                // s, the camera flying in on a dot or back out [CLAUDE]
      holoRise: 0.9,                                // s, the station hologram rising out of the dot [CLAUDE]
      holoTurn: 0.18,                               // radians a second, the hologram turning [CLAUDE]
      dimTime: 0.6                                  // s, the page fading to dark after START RAID before the map loads (R1202)
    },
    // 2026-11-22 (Laurent): the raid loading screen (loading.js, loading.css), built on the space map's look [CLAUDE numbers]
    loading: {
      estMs: 6000,      // ms, how long the bar takes on the first load; after that it uses how long the last load took
      fadeIn: 0.35,     // s, the screen fading in over the HUB after START RAID
      readyHold: 0.45,  // s, READY shown with the bar full before it fades
      fadeOut: 0.6,     // s, fading out onto the raid
      maxWait: 40,      // s, taken down anyway after this long (never stuck)
      shotQuality: 0.82, // JPEG quality of the space map picture carried to the new page
      model: { frames: 128, cols: 16, size: 360, quality: 0.8 }, // the turning station model: angles drawn at START RAID, px each, JPEG quality
      turnTime: 12,     // s, one full turn of the station model (the radar ring shows instead for a map with no station model)
      // 2026-11-23: the same screen on the game's first load (boot), a save picked (save) and the ship loading (ship). The boot screen
      // shows before this file loads, so its switch here only takes effect as loading.js's own default (D.boot) for now
      boot: true,       // the boot screen on opening or refreshing the game
      saveMinMs: 900    // ms, the save's screen when picking it needs no page reload (it fades out after this long)
    },
    testUnlockAll: true,     // TESTING (Laurent 2026-11-22): every trader unlocked in a save when it loads (save.js fresh). It stays in that
                             // save: setting this false later does not lock them again (use a new save, or the debug panel)
    // 2026-11-26 (Laurent: "Player should start with absolutely nothing in their inventory or stash"): a save's empty loadout gets no
    // free kit (the test runs' P-9, ammo, flashlight, cigarettes and colas, game.js applyLoadout): no weapon owned = empty hands (R1575,
    // weapons.js handsSlot). false = the old behaviour (kit when empty).
    noFreeKit: true,
    slots: 3,                // R967 (Laurent): three save slots
    nameMax: 16,             // R1012: the character name typed for a new save, at most this many characters [CLAUDE]
    saveVersion: 5,          // 5: Bolts are the currency, kept in the stash (2026-11-23); save.credits is turned into Bolts once and dropped. 2: trader shelves (STOCKroom S1, 2026-11-20). 3: stash 10 wide, repacked once (2026-11-21). 4: one HUB credit, save.credits a number, old trader credits dropped (R1400, 2026-11-23). Bumped when the save's shape changes; SaveRules.upgrade brings old saves up to date
    modes: ['easy', 'normal', 'hardcore'], // R968 (Laurent), picked when a save is made
    // 2026-11-28 (Laurent, R1884, R1885; replaces R984 "never changed"): the settings screen's DIFFICULTY row switches a save
    // between these modes, in the HUB only (greyed out in a raid). A Lethal save stays Lethal and no save can switch into Lethal.
    modeSwitch: ['easy', 'normal'],
    // 2026-11-27 (Laurent): the names shown for the modes. The ids above stay (saves keep them), only the shown name changed:
    // easy = Easy, normal = Hard, hardcore = Lethal.
    modeNames: { easy: 'Easy', normal: 'Hard', hardcore: 'Lethal' },
    stash: { cols: 8, rows: 13, rowsPerUpgrade: 2, maxUpgrades: 0 }, // 104 slots, +16 per upgrade; maxUpgrades 0 = no cap (R983). 2026-11-21 (Laurent): Tarkov-style, scrolls down (was 20 x 5, R739). 2026-11-22 (Laurent, R1311): 2 narrower (was 10 x 10) so it sits beside the inventory in smaller windows (from about 1366 px wide, was 1480); rows 13 to keep about 100 slots [CLAUDE]; old saves are repacked on load (SaveRules reshapeStash)
    stashUpgradeCost: [],    // R983: Upgrade items each +20 needs ([{ item, count }]); empty = none
    stashUpgradeBolts: 20,   // 2026-11-26 (Laurent): each stash upgrade costs this many Bolts more than the one before (1st 20, 2nd 40, 3rd 60 ...); 0 = free
    easyAutoReload: true,    // 2026-11-27 (Laurent): on Easy, pulling the trigger on an empty weapon starts a reload (when there is ammo to load); false = dry click as on Hard
    reloadNoteModes: ['easy', 'normal'], // 2026-11-28 (Laurent): the HUD's "RELOAD [R]" note (empty magazine) only on these modes; on Hardcore the Prologue's first-raid reminder (CONFIG.hub.onboarding.reloadTip) is the only one
    easyLoss: 0.5,           // R968: Easy loses this share of the carried loot (by item, rounded down, R981)
    walletKept: ['easy', 'normal', 'hardcore'], // 2026-11-28 (Laurent): the Keycard Wallet worn in the KEYCARDS slot, with its keycards, is kept on death on these modes (Easy, Hard, Lethal: R1888)
    // XP (R972, R976 to R980, Centipede 30 Laurent 2026-11-20). Worked out only on extraction.
    xp: {
      timeMin: 8,            // no raid-time XP before this many minutes (R979)
      timePer: 3,            // XP per timeMin minutes, prorated past timeMin (R979)
      kills: { astropod: 3, mangler: 3, pirate: 5, boss: 25, centipede: 30, leech: 3, roach: 2, hatchling: 1, moth: 0 },
      rarity: { common: 1, uncommon: 2, rare: 4, epic: 8, prime: 15, unique: 0, quest: 10 }, // unique (keys) 0 until quest items exist (R996)
      foundInRaidOnly: true, // R996 default: only items picked up during this raid give XP
      levelCost: 100         // XP to the next level = levelCost x current level
    },
    // Stat effects per point (R987, Laurent). stack 'add': a x1.1 bonus is +10% per point; 'multiply': x1.1 per point (R994)
    statStack: 'add',
    statCap: 0,              // R995: 0 = no cap
    statsBase: { hpMax: 50, stamina: 100 },
    statsPer: { hp: 3, speed: 1.1, endurance: 5, strength: 1.2, dexterity: 1.1, precision: 1.1 },
    // Traders (R963, R964, R982, names Laurent 2026-11-20). credit: the colour of that trader's own credit.
    traders: [
      // sym (Laurent 2026-11-21): the letter in a small box beside each trader's CR, in the credit colour, so credits read without colour
      // portrait (2026-11-22): the green terminal portrait on the TRADERS page, made by look/traders/ascii-portrait.py from Laurent's pictures
      { id: 'oldMan',   name: 'The Old Man',  credit: '#f2f2f2', sym: 'O', colour: 'White',  open: true, portrait: 'portraits/oldMan.jpg', greetings: ['Back in one piece. Good. What do you need?', 'Look. Don\'t touch what you can\'t pay for.', 'Weapons on the left. Ammo is cheap today.'] },
      { id: 'doctor',   name: 'The Doctor',   credit: '#4aa8ff', sym: 'D', colour: 'Blue',   portrait: 'portraits/doctor.jpg', greetings: ['Sit down. Tell me where it hurts.', 'Another one for me to patch up.', 'Bandages are cheaper than funerals.'] },
      { id: 'matron',   name: 'The Matron',   credit: '#b46cff', sym: 'M', colour: 'Purple', portrait: 'portraits/matron.jpg', greetings: ['Welcome back, dear. Mind the market.', 'Everything has a price, dear. Name yours.', 'Prices move. So do I. Make it quick.'] },
      { id: 'prisoner', name: 'The Prisoner', credit: '#ff4a4a', sym: 'P', colour: 'Red',    portrait: 'portraits/prisoner.jpg',
        greetings: ['Not many visitors. Make it count.', 'Lighter for your junk. Deal?', 'I\'d do anything for a cigarette. Anything.'] }, // 2026-11-24 (Laurent): one is picked at random each time the page opens; one line, 45 characters or fewer
      { id: 'scrapper', name: 'The Scrapper', credit: '#b8f53a', sym: 'S', colour: 'Lime',   portrait: 'portraits/scrapper.jpg', greetings: ['Bring me hardware. I pay full.', 'Got scrap? Got bolts? Either works.', 'Whatever you found, I can use it.'] } // credit lime with the Phosphor palette (2026-11-21; was Green #4adf6a, R982)
    ],
    // 2026-11-24 (Laurent: "Add vending machine to HUB, it always has Cigarettes and Cola but the price is always 2x the Matron's buying
    // price"): machines are not traders: always open, never in the trader strip, no quests, nothing sold to them, never restocked (HubRules
    // builds their shelf from the stock entry below each time). Where one stands: the map's hub.machines (hub-ship.json). Their prices
    // mirror another trader's buying price (stock.traders.<id>.mirror). Look [CLAUDE]: the standing vending machine (ContainerLook).
    machines: [
      { id: 'vending', name: 'Vending Machine', credit: '#e8e4d8', machine: true, look: 'vending', blurb: 'PRICES ARE TWICE WHAT THE MATRON PAYS.' }
    ],
    // Trader stock (STOCKroom, tools/stockroom.html, 2026-11-20; plan stockroom-wiring-plan.md). Rules: rules/stock.js. A raid restocks every
    // trader (locked ones too, R1005) when its timer reached restockMin minutes, whatever way it ends (R1004); each item is rolled
    // `rolls` times at `chance` %, one copy per hit; the new roll replaces the shelf, items sold to the trader included (R1003, R1009);
    // always: true = always there, unlimited. buysAll: buys any item at buyPrice; `buys` gives an item its own price, or no: true refuses it.
    // Prices are per item; ammo per found stack (CONFIG.loot.ammoFound, R1007), a part stack at its share. Starts as the game was (R970, R971, R991).
    // 2026-11-28 (Laurent): the Scrapper's buy-back of a lost Keycard Wallet (R1262 to R1265) is gone; the worn wallet is kept on death (hub.walletKept).
    // 2026-11-23 (Laurent): one universal HUB credit (save.credits, a number; R1400: old saves start at 0). The traders keep their
    // colours for names, plates and pages; every CR amount shows in the player's UI colour (R1401 Laurent: "Keep UI colour"; a hex here would fix one colour).
    creditColour: 'ui',
    // 2026-11-23 (Laurent): the currency is the Bolts item (Hardware, upgrade:bolts), kept in the stash like roubles in Tarkov. Traders pay in
    // Bolts (they land in the stash as stacks), the player pays with the Bolts in the stash, Bolts carried out of a raid are put into the stash on
    // extraction. One Bolt = what one CR was. label: the unit on screens. stack: how many one cell holds (10, Laurent: keep prices very low, revisit if needed).
    // 2026-11-23 (Laurent): when the stash has no room for a quest's start gift or reward, the quest's trader holds it as a Gift Box on their
    // shelf: a 1x1 box with a bow, 0 Bolts, holding the items and Bolts in its own grid (cols wide, as many rows as it needs). Buy it into the
    // stash like any item, then take the contents out. It stays on the shelf through restocks. The box art is a placeholder [CLAUDE].
    gift: { key: 'gift:giftBox', cols: 6 },
    currency: { key: 'upgrade:bolts', cat: 'upgrade', item: 'bolts', label: 'BOLTS', stack: 10 },
    // 2026-11-23 (Laurent): what each trader buys, by item type (the first part of the item key: weapon, ammo, med, upgrade...).
    // buysTypes on a trader ('*' = everything); never: no trader buys these (quest items [CLAUDE: selling one would break its quest];
    // books, Laurent: "Player cannot sell books" = valuable items in group 'book').
    never: { types: ['quest'], groups: ['book'], items: ['upgrade:bolts', 'gift:giftBox'] }, // items: Bolts are the money, no trader buys or sells them
    // The Scrapper (R1399): pays scrapRate of what the trader who specialises in the item would pay (market included [CLAUDE]),
    // at least scrapMin CR a sale. An item in his own `buys` list (keys and keycards: only he buys them) uses that price instead.
    scrapRate: 0.5, scrapMin: 1,
    sellMin: 1, // 2026-11-23 (Laurent): the least any trader pays for a sold item, in Bolts
    // 2026-11-26 (Laurent, Sabotage): with the flag on, every restock puts this row on that trader's shelf at 0 Bolts (a FREE row,
    // one copy; not taken = gone at the next restock). Laurent's pick: on her shelf, not straight into the stash.
    freeRestock: [{ flag: 'prisoner.freeCigarette', trader: 'prisoner', item: 'valuable:cigarette', count: 1 }],
    // 2026-11-28 (Laurent): the Prisoner's FACTIONS tab, her third tab (as the Matron's MARKET). It shows each faction's Trust Factor
    // with you, and BRIBE pays `bribe` Bolts (from the stash) for +1 to that faction's Trust Factor [FIXED: Laurent, the three prices].
    // Mercenaries: the Trust Factor of CONFIG.trust (save.trust), the one their mood reads. Pirates and Rogues: their own number
    // (save.factionTrust), starting at `start` [CLAUDE: 0, as they shoot on sight]; it has no effect in raids yet.
    factions: {
      trader: 'prisoner',
      list: [
        { id: 'pirate',    name: 'PIRATES',     bribe: 100, start: 0 },
        { id: 'rogue',     name: 'ROGUES',      bribe: 500, start: 0 },
        { id: 'mercenary', name: 'MERCENARIES', bribe: 50 }            // start: CONFIG.trust.start
      ]
    },
    // 2026-11-22 (Laurent): buying a row with more than one copy asks how many (pop-up: - / + / ACCEPT / DECLINE, Space accepts, Tab
    // declines). An Always row (unlimited) goes up to buyMax at most [CLAUDE]; the credits cap it too.
    buyMax: 20,
    // The Matron's market (2026-11-23, Laurent; plan hub-credit-market-plan.md, R1402 to R1409). It moves only at a restock (R1402):
    // what you sold her since the last one is counted, then every line takes one step. Her price = her STOCKroom price x the item's
    // line multiplier. Rules: rules/market.js. Lines in this order on the MARKET chart; colours [CLAUDE].
    //   supply: a supply level 0..1 (start `start`). A restock adds perSale per item sold and takes `use` (the people behind her
    //           eat, drink, smoke it). Level 0 = hotMax (Laurent: "double"), half = x1, full = floor (R1406).
    //   craze:  2026-11-23 (Laurent, second pass): selling ramps the price up from where it stands and levels off (plateau) after about
    //           `plateau` items sold, `ramp` higher, and stays there while you keep selling. `riseAfter` restocks in a row with none sold
    //           = the second increase (`rise`), and that becomes the new level the next selling ramps from, so sell, stop, sell, stop
    //           keeps climbing up to `max`. `crashAfter` more restocks with none = the price plummets back to x1 (R1405) over
    //           `crashSteps` restocks. Multiplier = 1 + craze. Sizes [CLAUDE: Laurent "can rise pretty high"].
    //   spike:  x1, except during a spike or dip (below). Items: one line each (R1404, R1407; more items join a line later).
    market: {
      history: 12,          // restocks kept for the chart (R1403: the last several) [CLAUDE]
      hot: 1.5,             // R1409: a line at this multiplier or more is HOT; the Scrapper leaves its items off his shelf
      events: { every: [2, 4], spike: 2, dip: 0.5, last: [2, 3] }, // R1407: about every 3 restocks one spike line spikes and another dips,
                            // for 2 to 3 restocks. Sizes x2 and x0.5 [CLAUDE: not given]
      // 2026-11-28 (Laurent: "Build with defaults"; market-demand-plan.md, R1891 to R1907). Every number here is a [CLAUDE] default.
      // 1. Wanted list: each restock she wants `count` items from her lines (never one already HOT), x`mult` for `units` units each,
      //    until filled or the next restock. Units sold to fill it still count for the line.
      wanted: { count: 2, mult: 1.5, units: 5 },
      // 4. Pre-orders: with no order running and no cooldown, a restock offers one at `chance`: an item from her lines, `need` units,
      //    `restocks` to deliver, at `mult` x her price on the day you accept (locked). Not accepted = gone at the next restock.
      //    Each delivery paid when made; delivered units don't move the line. Missed deadline: what was paid stays, no offer for `cooldown`.
      preorder: { chance: 1 / 3, need: [6, 12], restocks: 3, mult: 1.3, cooldown: 3 },
      // 7. Rumours: the next spike and dip are rolled one restock early (always true). One line per spike line and direction; Laurent
      //    writes them (TODO_RUMOUR until then). Shown as her greeting and under the chart.
      rumours: {
        plushies: { up: 'TODO_RUMOUR_PLUSHIES_UP', down: 'TODO_RUMOUR_PLUSHIES_DOWN' },
        pictures: { up: 'TODO_RUMOUR_PICTURES_UP', down: 'TODO_RUMOUR_PICTURES_DOWN' },
        amulets:  { up: 'TODO_RUMOUR_AMULETS_UP',  down: 'TODO_RUMOUR_AMULETS_DOWN' },
        soil:     { up: 'TODO_RUMOUR_SOIL_UP',     down: 'TODO_RUMOUR_SOIL_DOWN' }
      },
      // 6. Linked lines: at a restock, a line that is HOT adds `lift` to each line it links to (only while it is HOT, never above that
      //    line's own top). Coffee and Alcohol stand in for each other; Food lifts Soda.
      links: [{ from: 'coffee', to: 'alcohol', lift: 0.25 }, { from: 'alcohol', to: 'coffee', lift: 0.25 }, { from: 'food', to: 'soda', lift: 0.25 }],
      // 8. Her limit: `units` per line per restock at the full price, x`past` after that until the next restock (pre-order units don't count).
      limit: { units: 10, past: 0.5 },
      // 9. Her selling prices: an item of her lines on her shelf costs its STOCKroom price x the line multiplier, never under `spread` x
      //    what she pays for it now. What you buy from her counts as minus sales for a supply line (Food, Coffee, Alcohol) at the next
      //    restock; craze and spike lines ignore it [CLAUDE: they have no supply level].
      herSell: { spread: 1.5 },
      lines: [
        { id: 'food',       name: 'FOOD',        kind: 'supply', colour: '#e8b04a', start: 0.5, perSale: 0.08, use: 0.15, hotMax: 2, floor: 0.4,
          items: ['valuable:mre', 'valuable:rationCrackers', 'valuable:waterBottle'] },
        // Coffee and Alcohol: like Food, but spike less quickly and go down slower (Laurent): smaller steps [CLAUDE numbers]
        { id: 'coffee',     name: 'COFFEE',      kind: 'supply', colour: '#a8744a', start: 0.5, perSale: 0.05, use: 0.08, hotMax: 2, floor: 0.4,
          items: ['valuable:coffee'] },
        { id: 'alcohol',    name: 'ALCOHOL',     kind: 'supply', colour: '#d0504a', start: 0.5, perSale: 0.05, use: 0.08, hotMax: 2, floor: 0.4,
          items: ['valuable:flask', 'valuable:liquor', 'valuable:drinkingGlass'] }, // R1408: the glass goes with the alcohol
        { id: 'cigarettes', name: 'CIGARETTES',  kind: 'craze',  colour: '#e8e4d8', plateau: 20, ramp: 1, riseAfter: 3, rise: 1, crashAfter: 3, crashSteps: 2, max: 9,
          items: ['valuable:cigarette', 'valuable:contraband', 'valuable:springStick', 'valuable:per4m'] },
        { id: 'soda',       name: 'SODA',        kind: 'craze',  colour: '#4ac0e8', plateau: 20, ramp: 1, riseAfter: 3, rise: 1, crashAfter: 3, crashSteps: 2, max: 9,
          items: ['valuable:redEpsis', 'valuable:blueEpsis', 'valuable:dietEpsis', 'valuable:superEpsis', 'valuable:liteEpsis'] },
        { id: 'plushies',   name: 'PLUSHIES',    kind: 'spike',  colour: '#ff8ac8', items: ['valuable:plushie'] },
        { id: 'pictures',   name: 'PICTURE FRAMES', kind: 'spike', colour: '#8ae86a', items: ['valuable:ledPicture'] },
        { id: 'amulets',    name: 'AMULETS',     kind: 'spike',  colour: '#ffd84a', items: ['valuable:sunAmulet'] },
        { id: 'soil',       name: 'JAR OF DIRT', kind: 'spike',  colour: '#b08a5a', items: ['valuable:soilJar'] }
      ]
    },
    stock: {
      restockMin: 8,
      traders: {
        oldMan: { // The Old Man
          // 2026-11-26 (Laurent): Rare, Epic and Prime stock each open with one of this trader's own quests, done; Common and Uncommon always open.
          // The quests are not written yet: the ids are placeholders (TODO), so these rarities stay off the shelf until Laurent names them.
          locks: { rare: 'quest:improvisedTechnician' /* 2026-11-26 (Laurent, R1557) */, epic: 'quest:TODO_QUEST_OLDMAN_EPIC', prime: 'quest:TODO_QUEST_OLDMAN_PRIME' },
          buysAll: true, buyPrice: 0, buysTypes: ['weapon', 'ammo', 'armour', 'helmet', 'grenade'], otherPrice: 1, // 2026-11-23 (Laurent): no attachments, bags (storage) or tacticals (lights); 2026-11-28 (Laurent, R1874, R1881): he buys anything else too, for 1 Bolt each (quest items and books stay refused, never below)
          // 2026-11-26 (Laurent, R1569, R1570): he takes a Jar of Soil as a gift (0 Bolts); it opens Ring Station on the raid map (flag in the save,
          // CONFIG.hub.spaceMap ring lock). say: the line in the shop log [CLAUDE wording]
          giftItems: { 'valuable:soilJar': { flag: 'hub.soilJarGiven', say: 'RING STATION IS ON THE RAID MAP.' } },
          sells: {
            'weapon:p9': { chance: 100, rolls: 1, always: true, price: 2 }, // P-9 SERVICE PISTOL
            'weapon:whisper': { chance: 100, rolls: 2, always: false, price: 4 }, // WHISPER
            'weapon:torch': { chance: 100, rolls: 1, always: true, price: 4 }, // CUTTING TORCH
            'weapon:shiv': { chance: 100, rolls: 1, always: true, price: 2 }, // SHIV
            'weapon:crowbar': { chance: 100, rolls: 1, always: true, price: 3 }, // CROWBAR
            'weapon:simplePistol': { chance: 100, rolls: 2, always: false, price: 4 }, // SLATE-1
            'weapon:flare': { chance: 100, rolls: 1, always: false, price: 4 }, // FLARE PISTOL
            'weapon:carbine': { chance: 100, rolls: 1, always: false, price: 8 }, // MILITARY CARBINE
            'weapon:smg': { chance: 100, rolls: 1, always: false, price: 7 }, // Kestrel
            'weapon:pocketShotgun': { chance: 100, rolls: 1, always: false, price: 6 }, // POCKET SHOTGUN
            'weapon:welder': { chance: 100, rolls: 1, always: false, price: 8 }, // PLASMA WELDER
            'weapon:bullpup': { chance: 100, rolls: 1, always: false, price: 12 }, // GREMLIN
            'weapon:rifle': { chance: 100, rolls: 1, always: false, price: 14 }, // IRONWOOD
            'ammo:light': { chance: 100, rolls: 1, always: true, price: 1 }, // LIGHT ROUNDS
            'ammo:heavy': { chance: 100, rolls: 1, always: true, price: 1 }, // HEAVY ROUNDS
            'ammo:shells': { chance: 100, rolls: 1, always: true, price: 1 }, // SCRAP SHELLS
            'ammo:fuel': { chance: 100, rolls: 1, always: true, price: 1 }, // FUEL CELLS
            'ammo:heavy:frag': { chance: 100, rolls: 2, always: false, price: 6 }, // HEAVY FRAG ROUNDS
            'ammo:shells:slug': { chance: 100, rolls: 2, always: false, price: 4 }, // SCRAP SLUGS
            'ammo:plasma': { chance: 100, rolls: 1, always: false, price: 10 }, // PLASMA CHARGES
            'ammo:flare': { chance: 100, rolls: 2, always: false, price: 3 }, // RED FLARES
            'ammo:flare:green': { chance: 100, rolls: 2, always: false, price: 3 }, // GREEN FLARES
            'ammo:flare:blue': { chance: 100, rolls: 1, always: false, price: 3 }, // BLUE FLARES
            'ammo:flare:yellow': { chance: 100, rolls: 1, always: false, price: 3 }, // YELLOW FLARES
            'ammo:flare:white': { chance: 100, rolls: 1, always: false, price: 3 }, // WHITE FLARES
            'ammo:light:ap': { chance: 100, rolls: 1, always: false, price: 15 }, // LIGHT AP ROUNDS
            'ammo:heavy:ap': { chance: 100, rolls: 1, always: false, price: 15 }, // HEAVY AP ROUNDS
            'ammo:light:shock': { chance: 100, rolls: 1, always: false, price: 15 }, // LIGHT SHOCK ROUNDS
            'ammo:shells:razor': { chance: 100, rolls: 1, always: false, price: 15 }, // RAZOR SHELLS
            'ammo:shells:dragonspit': { chance: 100, rolls: 1, always: false, price: 15 }, // DRAGONSPIT SHELLS
            'med:common:instant': { chance: 100, rolls: 1, always: true, price: 3 }, // Painkiller Injector
            'med:common:overTime': { chance: 100, rolls: 1, always: true, price: 2 }, // Basic Medkit
            'armour:armourCommon': { chance: 100, rolls: 1, always: true, price: 4 }, // Standard Plate
            'armour:armourUncommon': { chance: 100, rolls: 2, always: false, price: 8 }, // Security Plate
            'armour:armourRare': { chance: 100, rolls: 1, always: false, price: 12 }, // Officer Plate
            'armour:armourEpic': { chance: 100, rolls: 1, always: false, price: 24 }, // Heavy Plate
            'grenade:nailGrenade': { chance: 100, rolls: 2, always: false, price: 4 }, // Nail Grenade
            'grenade:flameGrenade': { chance: 100, rolls: 2, always: false, price: 4 }, // Flame Grenade
            'grenade:noiseGrenade': { chance: 100, rolls: 2, always: false, price: 3 }, // Noise Grenade
            'upgrade:multitool': { chance: 100, rolls: 1, always: true, price: 10, lock: 'open' }, // Multitool: 2026-11-28 (Laurent) sold from the start of the game; 'open' = past his Rare lock (rules/stock.js). Always and 10 Bolts (the Scrapper's price) [CLAUDE]
            // 2026-11-28 (Laurent): a Storage item this trader gives as a quest reward is on the shelf, always, for 400 Bolts once that quest is done (lock: rules/stock.js)
            'storage:rookBag': { chance: 100, rolls: 1, always: true, price: 12, lock: 'quest:improvisedPlumber' }, // Rook Bag (Improvised Plumber); 2026-11-28 (Laurent, R1947): the Matron's price, 12, not 400
            'storage:craftsman': { chance: 100, rolls: 1, always: true, price: 400, lock: 'quest:improvisedSecurity' }, // Craftsman (Improvised Security)
            'storage:weaponBox': { chance: 100, rolls: 1, always: true, price: 400, lock: 'quest:improvisedSecurity' } // Weapon Box (Improvised Security)
          },
          buys: {
            'weapon:p9': { price: 1 }, // P-9 SERVICE PISTOL
            'weapon:whisper': { price: 2 }, // WHISPER
            'weapon:torch': { price: 2 }, // CUTTING TORCH
            'weapon:shiv': { price: 1 }, // SHIV
            'weapon:muncher': { price: 2 }, // MULCHER
            'weapon:torchPirate': { price: 2 }, // PIRATE CUTTING TORCH
            'weapon:crowbar': { price: 1 }, // CROWBAR
            'weapon:simplePistol': { price: 2 }, // SLATE-1
            'weapon:arc': { price: 6 }, // ARC PISTOL
            'weapon:flare': { price: 2 }, // FLARE PISTOL
            'weapon:carbine': { price: 4 }, // MILITARY CARBINE
            'weapon:carbineQ': { price: 4 }, // MARINE CARBINE
            'weapon:smg': { price: 3 }, // Kestrel
            'weapon:pocketShotgun': { price: 3 }, // POCKET SHOTGUN
            'weapon:blaster': { price: 12 }, // BLASTER
            'weapon:welder': { price: 6 }, // PLASMA WELDER
            'weapon:bulkhead': { price: 6 }, // BULKHEAD 12
            'weapon:pulse': { price: 10 }, // PLASMA REPEATER
            'weapon:bullpup': { price: 6 }, // GREMLIN
            'weapon:rifle': { price: 7 }, // IRONWOOD
            'weapon:pulseCannon': { price: 10 }, // PULSE CANNON
            'weapon:furnace': { price: 20 }, // FURNACE
            'weapon:coil': { price: 20 }, // COIL RIFLE
            'weapon:hydra': { price: 100 }, // HYDRA
            'ammo:plasma:powered': { price: 10 }, // Powered Charge,
            'ammo:plasma:ionized': { price: 20 }, // Ionized Charge,
            'ammo:plasma:quantum': { price: 50 }, // Quantum Charge,
            'armour:armourPrime': { price: 60 }, // Palisade Plate,
            'armour:scrapArmour': { price: 1 }, // Scrap Armour,
            'armour:scorchedIron': { price: 6 }, // Scorched Iron,
            'armour:pirateArmour1': { price: 3 }, // Brandsteel Plate,
            'armour:pirateArmour2': { price: 4 }, // Black Brandsteel Plate,
            'helmet:workerHelmet': { price: 2 }, // Worker Helmet,
            'helmet:securityHelmet': { price: 2 }, // Security Helmet,
            'helmet:weldingMask': { price: 2 }, // Welder Mask,
            'helmet:evaHelmet': { price: 3 }, // EVA Helmet,
            'helmet:militaryHelmet': { price: 6 }, // Military Helmet,
            'helmet:raiderHelmet': { price: 10 }, // Raider Helmet,
            'helmet:marineHelmet': { price: 10 }, // Marine Helmet,
            'helmet:rogueHelmet': { price: 16 } // Rogue Helmet
          }
        },
        doctor: { // The Doctor
          // 2026-11-26 (Laurent): Rare, Epic and Prime stock each open with one of this trader's own quests, done; Common and Uncommon always open.
          // The quests are not written yet: the ids are placeholders (TODO), so these rarities stay off the shelf until Laurent names them.
          locks: { rare: 'quest:morbidCuriosity' /* 2026-11-26 (Laurent, R1557) */, epic: 'quest:TODO_QUEST_DOCTOR_EPIC', prime: 'quest:TODO_QUEST_DOCTOR_PRIME' },
          buysAll: true, buyPrice: 0, buysTypes: ['med', 'bio'], // fixed rules (2026-11-23), from config.js
          sells: {
            'med:common:instant': { chance: 100, rolls: 1, always: true, price: 3 }, // Painkiller Injector
            'med:common:overTime': { chance: 100, rolls: 1, always: true, price: 2 }, // Basic Medkit
            'med:common:bandage': { chance: 100, rolls: 1, always: true, price: 2 }, // Bandages (2026-11-28, Laurent: Bleed meds on the Doctor's shelf by rarity; price as the kit of its rarity [CLAUDE])
            'med:uncommon:instant': { chance: 100, rolls: 1, always: false, price: 6 }, // Combat Injector
            'med:uncommon:overTime': { chance: 100, rolls: 1, always: false, price: 5 }, // Combat Kit
            'med:uncommon:tourniquet': { chance: 100, rolls: 1, always: false, price: 5 }, // Tourniquet (2026-11-28)
            'med:rare:instant': { chance: 100, rolls: 1, always: false, price: 12 }, // Collagen Stim
            'med:rare:overTime': { chance: 100, rolls: 1, always: false, price: 10 }, // First Aid Kit
            'med:rare:injector': { chance: 100, rolls: 1, always: false, price: 10 }, // Adrenaline Stim
            'med:rare:hemoband': { chance: 100, rolls: 1, always: false, price: 10 }, // Hemoband (2026-11-28; opens with the Rare stock)
            'med:epic:instant': { chance: 100, rolls: 1, always: false, price: 24 }, // Experimental Stim
            'med:epic:overTime': { chance: 100, rolls: 1, always: false, price: 20 }, // Injury Kit
            'med:epic:coagulant': { chance: 100, rolls: 1, always: false, price: 20 }, // Coagulant (2026-11-28; opens with the Epic stock)
            // 2026-11-28 (Laurent): a Storage item this trader gives as a quest reward is on the shelf, always, for 400 Bolts once that quest is done (lock: rules/stock.js)
            'storage:medCase': { chance: 100, rolls: 1, always: true, price: 400, lock: 'quest:doctorsApple' } // Med Case (The Doctor's Apple)
          },
          buys: {
            'med:testTubes': { price: 6 }, // Test Tubes
            'med:bloodSample': { price: 12 }, // Blood Sample
            'med:surgeryTools': { price: 18 }, // Surgery Tools
            'med:antibiotics': { price: 20 }, // Antibiotic Pill Bottle
            'med:prime:instant': { price: 60 }, // Cocktail Stim
            'med:prime:overTime': { price: 55 }, // Premium Kit
            'bio:mandible': { price: 2 }, // Mandible
            'bio:chitinPiece': { price: 1 }, // Chitin Piece
            'bio:roachHead': { price: 3 }, // Roach Head
            'bio:hybridChitin': { price: 3 }, // Hybrid Chitin Piece [CLAUDE]: as the Dark Chitin Piece
            'bio:darkChitin': { price: 3 }, // Dark Chitin Piece [CLAUDE]: harder than the Chitin Piece (1), as the Roach Head
            'bio:chitinChunk': { price: 5 }, // Chitin Chunk
            'bio:podFlesh': { price: 10 }, // Astropod Flesh
            'bio:podOrgan': { price: 20 }, // Astropod Organ
            'bio:broodGland': { price: 45 } // Brood Gland
          }
        },
        matron: { // The Matron
          // 2026-11-26 (Laurent): Rare, Epic and Prime stock each open with one of this trader's own quests, done; Common and Uncommon always open.
          // The quests are not written yet: the ids are placeholders (TODO), so these rarities stay off the shelf until Laurent names them.
          locks: { rare: 'quest:pickYourPoison' /* 2026-11-26 (Laurent, R1557) */, epic: 'quest:TODO_QUEST_MATRON_EPIC', prime: 'quest:TODO_QUEST_MATRON_PRIME' },
          buysAll: true, buyPrice: 0, buysTypes: ['valuable', 'storage'], market: true, // 2026-11-23 (Laurent): also buys storage items
          sells: {
            'storage:leatherPouch': { chance: 100, rolls: 1, always: false, price: 4 }, // Leather Pouch
            'storage:metalCase': { chance: 100, rolls: 1, always: false, price: 8 }, // Metal Case
            'storage:blackBag': { chance: 100, rolls: 1, always: false, price: 6 }, // Black Bag
            'storage:keyWallet': { chance: 100, rolls: 1, always: false, price: 6 }, // Keycard Wallet
            'storage:rookBag': { chance: 100, rolls: 1, always: false, price: 12 }, // Rook Bag
            'storage:weaponBox': { chance: 100, rolls: 1, always: false, price: 400 }, // Weapon Box (2026-11-28, Laurent: 400 Bolts wherever sold; was 15)
            'storage:largeCase': { chance: 100, rolls: 1, always: false, price: 40 }, // Large Case
            'storage:trashCase': { chance: 100, rolls: 1, always: false, price: 400 }, // Trash Case (2026-11-28, Laurent R1942: 400 Bolts; Common, so always on her shelf)
            'storage:ammoCase': { chance: 100, rolls: 1, always: false, price: 400 }, // Ammo Case (2026-11-28, Laurent R1942: 400 Bolts)
            'valuable:rationCrackers': { chance: 100, rolls: 1, always: false, price: 2 }, // Ration Crackers
            'valuable:flask': { chance: 100, rolls: 1, always: false, price: 3 }, // Alcohol Flask
            'valuable:liteEpsis': { chance: 100, rolls: 1, always: false, price: 2 }, // Epsis Lite
            'valuable:mre': { chance: 100, rolls: 1, always: false, price: 7 }, // MRE
            'valuable:drinkingGlass': { chance: 100, rolls: 1, always: false, price: 6 }, // Drinking Glass
            'valuable:redEpsis': { chance: 100, rolls: 1, always: false, price: 5 }, // Red Epsis Cola
            'valuable:blueEpsis': { chance: 100, rolls: 1, always: false, price: 5 }, // Blue Epsis Cola
            'valuable:waterBottle': { chance: 100, rolls: 1, always: false, price: 10 }, // Water Bottle
            'valuable:ledPicture': { chance: 100, rolls: 1, always: false, price: 10 }, // LED Picture
            'valuable:liquor': { chance: 100, rolls: 1, always: false, price: 15 }, // Liquor
            'valuable:dietEpsis': { chance: 100, rolls: 1, always: false, price: 11 }, // Epsis Diet Cola
            // 2026-11-28 (Laurent): a Storage item this trader gives as a quest reward is on the shelf, always, for 400 Bolts once that quest is done (lock: rules/stock.js)
            // Her Keycard Wallet (A Craving for Tomatoes) is already on her list above at 6 Bolts: kept as it was (one row per item).
            'storage:portableWardrobe': { chance: 100, rolls: 1, always: true, price: 400, lock: 'quest:recipesForLostSouls' } // Portable Wardrobe (Recipes for Lost Souls)
          },
          buys: {
            'valuable:cigarette': { price: 1 }, // Cigarette
            'valuable:rationCrackers': { price: 1 }, // Ration Crackers
            'valuable:flask': { price: 1 }, // Alcohol Flask
            'valuable:liteEpsis': { price: 1 }, // Epsis Lite
            'valuable:mre': { price: 3 }, // MRE
            'valuable:contraband': { price: 2 }, // Contraband
            'valuable:drinkingGlass': { price: 3 }, // Drinking Glass
            'valuable:redEpsis': { price: 2 }, // Red Epsis Cola
            'valuable:blueEpsis': { price: 2 }, // Blue Epsis Cola
            'valuable:waterBottle': { price: 5 }, // Water Bottle
            'valuable:ledPicture': { price: 5 }, // LED Picture
            'valuable:springStick': { price: 3 }, // Spring Stick
            'valuable:liquor': { price: 7 }, // Liquor
            'valuable:dietEpsis': { price: 5 }, // Epsis Diet Cola
            'valuable:per4m': { price: 6 }, // PER4M
            'valuable:coffee': { price: 12 }, // Coffee
            'valuable:soilJar': { price: 16 }, // Jar of Soil
            'valuable:plushie': { price: 18 }, // Plushie Animal
            'valuable:superEpsis': { price: 13 }, // Super Epsis Cola
            'valuable:sunAmulet': { price: 70 }, // Sun Amulet
            'valuable:foodPaste': { price: 2 }, // Food Paste Tube (Laurent 2026-11-25)
            'valuable:pillBottle': { price: 2 }, // Empty Pill Bottle (Laurent 2026-11-25)
            'valuable:rags': { price: 2 }, // Rags (Laurent 2026-11-25)
            'valuable:utensil': { price: 2 }, // Utensil (Laurent 2026-11-25)
            'valuable:feralTomato': { price: 8 } // Feral Tomato (Laurent 2026-11-25)
          }
        },
        prisoner: { // The Prisoner
          // 2026-11-26 (Laurent): Rare, Epic and Prime stock each open with one of this trader's own quests, done; Common and Uncommon always open.
          // The quests are not written yet: the ids are placeholders (TODO), so these rarities stay off the shelf until Laurent names them.
          locks: { rare: 'quest:TODO_QUEST_PRISONER_RARE', epic: 'quest:TODO_QUEST_PRISONER_EPIC', prime: 'quest:TODO_QUEST_PRISONER_PRIME' },
          // 2026-11-24 (Laurent): buys and sells nothing. "Selling" him an item gives it to him (0 Bolts): it shows on his shelf until the next
          // restock and can't be bought back; some gifts unlock lighter colours (CONFIG.smoking.colours).
          buysAll: true, buyPrice: 0, buysTypes: ['*'], gifts: true,
          // 2026-11-26 (Laurent): "sell whatever she has in her stock at 3x the going price": every row on her shelf, the gifts included,
          // costs mul x the going price (HubRules.goingPrice: the lowest another trader would shelve it for now, live with the market).
          resale: { mul: 3 },
          sells: {},
          buys: {}
        },
        // 2026-11-24 (Laurent): the HUB vending machine. Always there, never runs out. Price = mul x what the Matron pays for one now (her market
        // included, at least sellMin), so it follows her. Cola: Red, Blue and Lite Epsis (Laurent 2026-11-24 added Lite; Diet and Super are rarer finds, left out). The price in `sells` is only used if the Matron does not buy the item.
        vending: {
          buysAll: false, buyPrice: 0, buysTypes: [], mirror: { from: 'matron', mul: 2 },
          sells: {
            'valuable:cigarette': { chance: 100, rolls: 1, always: true, price: 2 }, // Cigarette
            'valuable:redEpsis': { chance: 100, rolls: 1, always: true, price: 4 },  // Red Epsis Cola
            'valuable:blueEpsis': { chance: 100, rolls: 1, always: true, price: 4 }, // Blue Epsis Cola
            'valuable:liteEpsis': { chance: 100, rolls: 1, always: true, price: 4 }  // Epsis Lite (2026-11-24, Laurent: Lite is a cola too)
          },
          buys: {}
        },
        scrapper: { // The Scrapper
          // 2026-11-26 (Laurent): Rare, Epic and Prime stock each open with one of this trader's own quests, done; Common and Uncommon always open.
          // The quests are not written yet: the ids are placeholders (TODO), so these rarities stay off the shelf until Laurent names them.
          locks: { rare: 'quest:weaponSpecialist' /* 2026-11-26 (Laurent, R1557) */, epic: 'quest:TODO_QUEST_SCRAPPER_EPIC', prime: 'quest:TODO_QUEST_SCRAPPER_PRIME' },
          buysAll: true, buyPrice: 0, buysTypes: ['*'], scrap: true, noHot: true, // fixed rules (2026-11-23), from config.js
          sells: {
            'attachment:foregrip': { chance: 100, rolls: 1, always: false, price: 3 }, // Foregrip
            'attachment:flashHider': { chance: 100, rolls: 1, always: false, price: 2 }, // Flash Hider
            'attachment:ergoGrip': { chance: 100, rolls: 1, always: false, price: 3 }, // Ergo Grip
            'attachment:redDot': { chance: 100, rolls: 1, always: false, price: 4 }, // GDS
            'attachment:hoverdot': { chance: 100, rolls: 1, always: false, price: 7 }, // Hoverdot
            'attachment:extMag': { chance: 100, rolls: 1, always: false, price: 6 }, // Ext. Mag
            'attachment:fastMag': { chance: 100, rolls: 1, always: false, price: 6 }, // Fast Mag
            'attachment:extClip': { chance: 100, rolls: 1, always: false, price: 4 }, // Ext. Clip
            'attachment:fastClip': { chance: 100, rolls: 1, always: false, price: 4 }, // Fast Clip
            'attachment:laserTip': { chance: 100, rolls: 1, always: false, price: 5 }, // Laser Tip
            'attachment:compensator': { chance: 100, rolls: 1, always: false, price: 5 }, // Compensator
            'attachment:choke': { chance: 100, rolls: 1, always: false, price: 5 }, // Choke
            'attachment:elbowLock': { chance: 100, rolls: 1, always: false, price: 7 }, // Elbow Lock
            'attachment:lightStock': { chance: 100, rolls: 1, always: false, price: 6 }, // Light Stock
            'attachment:longsight': { chance: 100, rolls: 1, always: false, price: 15 }, // Longsight
            'attachment:apex': { chance: 100, rolls: 1, always: false, price: 12 }, // Apex Sight
            'attachment:drumMag': { chance: 100, rolls: 1, always: false, price: 16 }, // Drum Mag
            'attachment:suppressor': { chance: 100, rolls: 1, always: false, price: 12 }, // Suppressor
            'attachment:predator': { chance: 100, rolls: 1, always: false, price: 17 }, // Predator Stock
            'attachment:xls6RedLaser': { chance: 100, rolls: 1, always: false, price: 26 }, // XLS-6 Red Laser
            'attachment:silencer': { chance: 100, rolls: 1, always: false, price: 30 }, // Silencer
            'upgrade:metalPlates': { chance: 100, rolls: 1, always: false, price: 4 }, // Metal Plates
            'upgrade:batteries': { chance: 100, rolls: 1, always: true, price: 1 }, // Batteries
            'upgrade:brokenHolo': { chance: 100, rolls: 1, always: false, price: 1 }, // BPHS
            'upgrade:lightstick': { chance: 100, rolls: 1, always: true, price: 1 }, // Light Stick
            'upgrade:wires': { chance: 100, rolls: 1, always: false, price: 4 }, // Wires
            'weapon:pipe': { chance: 100, rolls: 1, always: false, price: 9 }, // Pipe (2026-11-28: a melee weapon now, was upgrade:pipe)
            'upgrade:electricPanel': { chance: 100, rolls: 1, always: false, price: 13 }, // Small Electric Panel
            'upgrade:toolbox': { chance: 100, rolls: 1, always: false, price: 18 }, // Toolbox
            'upgrade:multitool': { chance: 100, rolls: 1, always: false, price: 10 }, // Multitool
            'upgrade:sealingGel': { chance: 100, rolls: 1, always: false, price: 12 }, // Sealing Gel Can
            'upgrade:holoScreen': { chance: 100, rolls: 1, always: false, price: 23 }, // Holographic Screen
            'upgrade:holoChip': { chance: 100, rolls: 1, always: false, price: 24 }, // Holoscreen Chip
            'upgrade:emc': { chance: 100, rolls: 1, always: false, price: 45 }, // EMC
            'upgrade:fiberOptic': { chance: 100, rolls: 1, always: false, price: 36 }, // Fiber Optics Cable
            'storage:craftsman': { chance: 100, rolls: 1, always: false, price: 400 } // Craftsman (2026-11-28, Laurent: 400 Bolts wherever sold; 2026-11-26 the Scrapper sold it for 50; Rare, so behind the Rare lock above)
          },
          buys: {
            'ammo:plasma:powered': { price: 10 }, // Powered Charge
            'ammo:plasma:ionized': { price: 20 }, // Ionized Charge
            'ammo:plasma:quantum': { price: 50 }, // Quantum Charge
            'armour:armourPrime': { price: 60 }, // Palisade Plate
            'armour:scrapArmour': { price: 1 }, // Scrap Armour
            'armour:scorchedIron': { price: 6 }, // Scorched Iron
            'armour:pirateArmour1': { price: 3 }, // Brandsteel Plate
            'armour:pirateArmour2': { price: 4 }, // Black Brandsteel Plate
            'helmet:workerHelmet': { price: 2 }, // Worker Helmet
            'helmet:securityHelmet': { price: 2 }, // Security Helmet
            'helmet:weldingMask': { price: 2 }, // Welder Mask
            'helmet:evaHelmet': { price: 3 }, // EVA Helmet
            'helmet:militaryHelmet': { price: 6 }, // Military Helmet
            'helmet:raiderHelmet': { price: 10 }, // Raider Helmet
            'helmet:marineHelmet': { price: 10 }, // Marine Helmet
            'helmet:rogueHelmet': { price: 16 }, // Rogue Helmet
            'light:scavLight': { price: 1 }, // Scavenger Light
            'light:xls5Narrow': { price: 2 }, // XLS-5 Narrow
            'light:blueTint': { price: 2 }, // Blue Tint
            'light:xls5Wide': { price: 3 }, // XLS-5 Wide
            'light:hdWorklite': { price: 5 }, // HD Worklite
            'light:dssSpot': { price: 5 }, // DSS Spot Light
            'light:darksights': { price: 40 }, // Darksights
            'upgrade:motherboard': { price: 80 }, // Motherboard
            'upgrade:fuelCanister': { price: 3 } // Small Fuel Canister (2026-11-25, Laurent: 3 Bolts, the Scrapper buys)
          }
        }
      }
    },
    // The CHARACTER tab's record (Laurent 2026-11-20, wireframe): lifetime counts kept in save.record (SaveRules.addRecord).
    // "Astropod kills" counts every genus of the Astropodae family (Laurent); eggs are listed apart [CLAUDE].
    // 2026-11-27 (Laurent, R1812 to R1815): a new save's onboarding through the Prologue quest (rules/onboarding.js, onboarding.js).
    // The ship: a small box on the right says `find` until you talk to the Old Man or press Tab; both open his trader screen. Forced
    // steps (a dim overlay with one lit control, the only one that works; Enter or pad A presses it): his QUESTS tab, ACCEPT on
    // the Prologue, then (equip step done) the RAID tab and START RAID on The RIG. Each next goal shows in the same box. The first
    // time a flashlight is equipped, the battery tip (one button). Saves that had taken a quest before skip it all (SaveRules.check).
    onboarding: {
      on: true,
      quest: 'prologue',                 // the quest it walks through
      find: 'Find the Old Man',          // [FIXED] Laurent's words
      raidMap: 'test-map',               // the space map dot START RAID is forced onto (The RIG)
      equip: { weapon: 'p9', ammo: 'heavy' }, // the equip goal: this weapon in a weapon slot, rounds of this family in the loadout (grid, quick slots, bag, or loaded), and any flashlight worn (light slot, or mounted on a gun)
      lightTip: { text: 'Flashlights and similar devices need a new battery every 15 minutes, or they run out.', button: 'CONTINUE' }, // [CLAUDE wording] from Laurent's line; the button label is his
      // 2026-11-28 (Laurent): the reload reminder, once, in the Prologue's raid (the first raid) when the player is fully in (the
      // loading screen gone, the mouse taken, `delay` s more); stays `secs` s. {key} = the Reload key as bound. On Hardcore it is the
      // only reload reminder there is (CONFIG.hub.reloadNoteModes takes the HUD's RELOAD note off). save.onboard.reloadTip = shown.
      reloadTip: { text: 'Press {key} to reload', delay: 1.5, secs: 6 }, // [CLAUDE wording, delay and time]
      dim: 0.72,                         // the overlay's darkness [CLAUDE]
      pad: 6                             // px: the lit rectangle's margin round the control [CLAUDE]
    },
    // The QUESTS tab (R1015, R1016, Laurent 2026-11-20). list: the quest definitions [{ id, trader, name, location }], none until the
    // quest plan; a save's progress is save.quests[id] = { state: 'active' | 'done', progress: 0..1 } (rules/quests.js).
    // 2026-11-21 (Laurent): each trader's screen has a QUESTS tab beside STOCK to browse, accept and complete its quests.
    // Definition fields (goals, rewards, after, level, text): see rules/quests.js. list = the real quests (Laurent writes them).
    // samples = placeholder quests, only offered while the debug panel's "Sample quests" is on, to try the tab; their names are
    // TODO, their goals and rewards made up [CLAUDE] and small. A sample's progress is kept in the save under its own id.
    quests: {
      // 2026-11-21 (Laurent, R1092): The Old Man's first three quests, all offered at the start; the first one finished unlocks The
      // Doctor and The Matron (firstUnlock, R964). Rewards from Laurent's Bounty export 2026-11-23. Map ids: test-map = The RIG. // 2026-11-28 (Laurent: "Reduce the rewards for Quests to 10 bolts"): every quest's Bolts reward (credits) is 10 (were 20, one 40)
      list: [
        // 2026-11-27 (Laurent, R1812 to R1815): the Prologue, a new save's first quest and the only one offered until it is done
        // (the three below wait on it). The onboarding (onboarding.js, CONFIG.hub.onboarding) walks the player through it. It gives
        // what An Important Document (the lighter) and Pest Control (the P-9s, rounds, flashlights, batteries) gave before. Its
        // four goals come one after the other; 'step' goals are ticked by the game (QuestRules.step). Once extracted it is handed in
        // at the Old Man (2026-11-27, Laurent: was completed by itself, R1812 a): back on the ship, the menu opened (Tab or talking to
        // him) forces TRADERS, his QUESTS tab, then COMPLETE. No rewards (R1813). Text and dialogue: TODO (R1814).
        { id: 'prologue', trader: 'oldMan', name: 'Prologue', location: 'The RIG',
          text: 'TODO_TASK_TEXT',
          dialogue: 'Alright boy, now we need to get you some supplies. I know a place, its hidden in the asteroid belt so Pirates don’t know about it. Watch out for those pesky bugs though right? These buggers are everywhere.\n\nUse this lighter to find your way if you ever get lost (V key to use).', // the lighter line moved here from An Important Document (R1814); 2026-11-28 (Laurent, R1873): the first paragraph moved here from An Important Document
          start: { lighter: true, items: [{ item: 'weapon:p9', count: 2 }, { item: 'ammo:heavy', count: 30 }, { item: 'light:scavLight', count: 2 }, { item: 'upgrade:batteries', count: 2 }] },
          goals: [{ kind: 'step', step: 'stash', text: 'Access Stash' },
                  { kind: 'step', step: 'equip', text: 'Equip a P-9, Bullets, and a Flashlight' },
                  { kind: 'step', step: 'raid', text: 'Start a Raid' },
                  { kind: 'extract', count: 1, map: 'test-map', afterOthers: true, text: 'Extract' }],
          rewards: { items: [{ item: 'ammo:heavy', count: 30 }] } }, // 2026-11-28 (Laurent, R1878): 30 Ballistic Rounds on completion (was none, R1813)
        { id: 'importantDocument', trader: 'oldMan', name: 'An Important Document', location: 'The RIG', after: ['prologue'],
          text: "Find the key to the office room, where you'll find important documents.\nThen bring back the documents to the Old Man.", // 2026-11-24 (Laurent, Bounty export 2): task and dialogue split
          dialogue: "While you're there, would you mind rummaging about for some important supply documents? We could use those to locate other work outposts such as this one. We'll need all the stuff we can find.\n\nThe Supply Documents should be in the big office, but it's probably under lock and key.", // 2026-11-27 (R1815): the lighter line moved to the Prologue; 2026-11-28 (R1873): the first paragraph too
          gaveLighter: true, // 2026-11-27 (R1815): no longer gives the lighter (the Prologue does); a save that took it before keeps it (QuestRules.hasLighter) // 2026-11-24 (Laurent, Bounty export): "big Office", was "Admin's office"
          // 2026-11-28 (Laurent, R1873, R1879): the keys of the map's chain as subtasks, in order; all shown at once [CLAUDE, R1880]
          // 2026-11-28 (Laurent: "add as many subtasks as possible"): a Reach goal for the Office before the documents (layout 2; was = the old index, rules/quests.js migrate)
          layout: 2,
          goals: [{ kind: 'own', item: 'key:Guard Room Key', text: 'Find the Guard Room Key', was: 0 },
                  { kind: 'own', item: 'key:Admin Key', text: 'Find the Admin Key', was: 1 },
                  { kind: 'own', item: 'key:Office Key', text: 'Find the Office Key', was: 2 },
                  { kind: 'reach', map: 'test-map', rooms: ['s1'], or: { item: 'quest:importantDocument' }, text: 'Get into the Office' },
                  { kind: 'fetch', item: 'quest:importantDocument', count: 1, map: 'test-map', rooms: ['s1'], was: 3 }],
          // Unique keys everywhere (Laurent's pick): while active, the Supervisor Area, Admin and Office doors take named keys; each key
          // is a guaranteed spawn (in a container of that room [CLAUDE]) unless you own it already. (2026-11-22: the map's own locks are named too, R1246: Guard Room Key, Admin Key, Office Key.)
          // 2026-11-23 (Laurent, R1410 "drop it"): no Supervisor Key lock any more (it locked the Guard Room Key in). The chain is the map's own
          // hand-placed keys: Guard Room Key (Supervisor Area), Admin Key (Guard Room), Office Key (Admin Upper Office). The spawns below are
          // only a fallback: a key the map places is never spawned again (QuestRaid.start).
          raid: { map: 'test-map',
            sureLoot: ['valuable:soilJar'], // 2026-11-28 (Laurent): the Jar of Soil's Free loot spot (box24) is never empty while this quest is active
            doors: { d9: 'Admin Key', d10: 'Admin Key', d2: 'Office Key' },
            spawns: [{ item: 'key:Admin Key', rooms: ['s8'] }, { item: 'key:Office Key', rooms: ['s11', 's32', 's33', 's34'] }] },
          // 2026-11-28 (Laurent: "Have the Guard Room key, Admin key, and office key spawn only once every three rounds once the An Important
          // Document quest has been completed"): once this quest is done, the map's hand-placed spots of these keys (keyItem) hold them only
          // every third raid on this map (save.keyRounds counts them; the 3rd, 6th, 9th... raid after it was done has them [CLAUDE]).
          // A Test Run (no save) always has them (QuestRules.keyRound)
          keyRounds: { map: 'test-map', every: 3, keys: ['Guard Room Key', 'Admin Key', 'Office Key'] },
          // 2026-11-23 (Laurent, Bounty export): task text and rewards. complete = the Old Man's line in the QUEST COMPLETE pop-up (R1398).
          rewards: { xp: 50, credits: 10, items: [{item: "light:dssSpot", count: 1}, {item: "upgrade:batteries", count: 3}], complete: "Well done boy, Here, for your trouble." } },
        { id: 'improvisedPlumber', trader: 'oldMan', name: 'Improvised Plumber', location: 'The RIG', after: ['prologue'],
          // 2026-11-24 (Laurent, Bounty export): the task is now short; the Old Man's speech moved to dialogue (shown above the task in the QUESTS tab, R1413)
          text: "Fix the Water Tank in the RIG's kitchen. \nYou'll need the Multitool.",
          dialogue: 'So, I figure, if we mean to use this here RIG as a source of supplies, we might as well fix the damn water problem before it compromises the entire Habitat. My bet is, the damn water tank in the kitchen broke and is spilling all over the crew quarters. Here, use this Multitool to fix the water tank.\n\nWatch out for the murky water: sometimes things swim in there.',
          start: { items: [{ item: 'upgrade:multitool', count: 1 }] }, // the quest start bonus item
          // 2026-11-23 (R1397): the tanks, tool, hold time and name come from The RIG's map objective 'waterTank' (BluuPrints: props p29, p30)
          // 2026-11-28 (Laurent: "add as many subtasks as possible"): the Pantry, then each tank its own goal (nth: the objective's 1st and 2nd prop, p29 and p30)
          layout: 2,
          goals: [{ kind: 'reach', map: 'test-map', rooms: ['s25'], or: { props: ['p29', 'p30'] }, text: 'Get to the Pantry' },
                  { kind: 'repair', map: 'test-map', objective: 'waterTank', nth: 0, text: 'Fix Water Tank 1 in the Pantry' },
                  { kind: 'repair', map: 'test-map', objective: 'waterTank', nth: 1, text: 'Fix Water Tank 2 in the Pantry' },
                  { kind: 'extract', count: 1, map: 'test-map', afterOthers: true, text: 'Then extract from The RIG', was: 1 }],
          // the RIG loses its water on the next load (R958). 2026-11-23 (Laurent, Bounty export): text and rewards.
          rewards: { xp: 25, credits: 10, items: [{item: "storage:rookBag", count: 1}, {item: "valuable:dietEpsis", count: 1}], flags: ["rig.waterTank"], complete: "Great job. I new you were the real deal the moment I set my eyes on ya.\nHere. Have a nice cold one, on me." } },
        { id: 'pestControl', trader: 'oldMan', name: 'Pest Control', location: 'Any location', oneRaid: true, after: ['prologue'],
          // 2026-11-24 (Laurent, Bounty export): task, dialogue and start items. Ammo counts are rounds (R1414): 30 Ballistics Rounds = one stack of 30.
          text: "In a single raid, Kill 10 Astropods.\nAnd 3 Roaches.", // 2026-11-24 (Laurent, Bounty export 2)
          dialogue: 'These space bugs are everywhere! Let\'s try to control these pests before we lose population control. Have one of these, and one of these.', // 2026-11-27 (Laurent, R1815)
          start: { items: [{ item: 'weapon:torch', count: 1 }, { item: 'ammo:fuel', count: 60 }] }, // 2026-11-27 (Laurent, R1815): a Cutting Torch and one Fuel Cell (60 units, CONFIG.loot.cellSize.fuel); its P-9s, rounds, lights and batteries moved to the Prologue
          goals: [{ kind: 'kill', who: 'astropod', count: 10 }, { kind: 'kill', who: 'roach', count: 3 }], // 2026-11-26 (Laurent): 3 Roaches, was 5
          rewards: { xp: 25, credits: 10, items: [{item: "weapon:carbine", count: 1}, {item: "ammo:heavy", count: 30}], complete: "Good riddance! I hate those space bugs, I never thought I'd miss the ones back home.\nNow that you know how to pull a trigger, let's get you something more... efficient." } }, // 2026-11-24 (Laurent, Bounty export 2): rewards and lines,
        // ---- 2026-11-26 (Laurent's quest list, DTO2026 - Feuille 4.csv; R1538 to R1558). Names, trader, map and goals are his; the
        // text is a placeholder that says the goal (R1540), the dialogue and the real rewards come later in Bounty. Every one gives
        // 50 XP and 20 Bolts for now (Laurent). Quest lines: 2-x the Old Man, 3-x and 4-x the Doctor, 5-x the Matron, 6-1 the
        // Scrapper, 7-x the Prisoner. 4-4 to 4-6 (Hygeia, Panacea, Iaso) wait for those bosses (R1555); rows 24 to 28 are to come.
        // Quest ids and the rooms the fetch items spawn in are [CLAUDE] (decisions.md).
        // 2-1: all four Electrical boxes on The RIG are the panels (R1541: p55, p56 and the two Laurent added, p70, p71)
        { id: 'improvisedElectrician', trader: 'oldMan', name: 'Improvised Electrician', location: 'The RIG', after: ['improvisedPlumber'],
          text: "Repair all 4 Electrical Panels on The RIG.\nYou'll need the Multitool.",
          // 2026-11-28 (Laurent: "add as many subtasks as possible"): one goal per panel with its room (rooms from test-map.json); p55 is inside the Guard Room, behind the map's
          // Guard Room Key doors (d19, d20), so the key is a goal before it (met too once p55 is repaired)
          layout: 2,
          goals: [{ kind: 'repair', map: 'test-map', props: ['p70'], tool: 'upgrade:multitool', time: 5, label: 'Electrical Panel', text: 'Repair the Electrical Panel in the Main Hall' },
                  { kind: 'repair', map: 'test-map', props: ['p71'], tool: 'upgrade:multitool', time: 5, label: 'Electrical Panel', text: 'Repair the Electrical Panel in the Work Bay' },
                  { kind: 'repair', map: 'test-map', props: ['p56'], tool: 'upgrade:multitool', time: 5, label: 'Electrical Panel', text: 'Repair the Electrical Panel in the Pantry' },
                  { kind: 'own', item: 'key:Guard Room Key', or: { props: ['p55'] }, text: 'Find the Guard Room Key' },
                  { kind: 'repair', map: 'test-map', props: ['p55'], tool: 'upgrade:multitool', time: 5, label: 'Electrical Panel', text: 'Repair the Electrical Panel in the Guard Room' }],
          rewards: { xp: 50, credits: 10 } },
        // 2-2: the 5 most accessible of Laurent's 8 cameras (R1542) [CLAUDE pick]: the Main Corridor's three (p72, p73, p74), the Main
        // Hall's (p75) and the CQ Corridor's by the Locker Room (p77); none behind a locked door. Done, it opens the Old Man's Rare stock (R1557).
        { id: 'improvisedTechnician', trader: 'oldMan', name: 'Improvised Technician', location: 'The RIG', after: ['improvisedElectrician'],
          text: "Repair 5 Security Cameras on The RIG.\nYou'll need the Multitool.",
          // 2026-11-28 (Laurent: "add as many subtasks as possible"): one goal per camera with its room (from test-map.json: p72 hangs in the Floor Entrance, p73 and p74 in the Main Corridor)
          layout: 2,
          goals: [{ kind: 'repair', map: 'test-map', props: ['p72'], tool: 'upgrade:multitool', time: 5, label: 'Security Camera', text: 'Repair the Security Camera in the Floor Entrance' },
                  { kind: 'repair', map: 'test-map', props: ['p73'], tool: 'upgrade:multitool', time: 5, label: 'Security Camera', text: 'Repair Security Camera 1 in the Main Corridor' },
                  { kind: 'repair', map: 'test-map', props: ['p74'], tool: 'upgrade:multitool', time: 5, label: 'Security Camera', text: 'Repair Security Camera 2 in the Main Corridor' },
                  { kind: 'repair', map: 'test-map', props: ['p75'], tool: 'upgrade:multitool', time: 5, label: 'Security Camera', text: 'Repair the Security Camera in the Main Hall' },
                  { kind: 'repair', map: 'test-map', props: ['p77'], tool: 'upgrade:multitool', time: 5, label: 'Security Camera', text: 'Repair the Security Camera in the CQ Corridor' }],
          rewards: { xp: 50, credits: 10 } },
        // 2-3: kills by a Fire weapon (fireWeapons below, R1543). Done: Pirates spawn on The RIG (world flag rig.pirates, CONFIG.level.flagRules,
        // R1550 the normal mix) and the Prisoner opens; she trades at once, her quests come after Pick Your Poison (R1549).
        { id: 'improvisedExterminator', trader: 'oldMan', name: 'Improvised Exterminator', location: 'The RIG', after: ['improvisedTechnician'],
          text: 'Kill 20 Astropods with Fire weapons on The RIG.',
          goals: [{ kind: 'kill', who: 'astropod:fire', count: 20, map: 'test-map', text: 'Kill 20 Astropods with Fire weapons on The RIG' }],
          rewards: { xp: 50, credits: 10, flags: ['rig.pirates'], unlock: ['prisoner'] } },
        // 2-4: gives a Craftsman (Laurent's Craftsman Storage item, storage:craftsman)
        { id: 'improvisedSecurity', trader: 'oldMan', name: 'Improvised Security', location: 'The RIG', after: ['improvisedExterminator'],
          text: 'Kill 10 Pirates on The RIG.',
          goals: [{ kind: 'kill', who: 'pirate', count: 10, map: 'test-map', text: 'Kill 10 Pirates on The RIG' }],
          rewards: { xp: 50, credits: 10, items: [{ item: 'storage:craftsman', count: 1 }, { item: 'storage:weaponBox', count: 1 }] } }, // 2026-11-28 (Laurent: "Old Man 2-4 gives the Weapon Case"): the Weapon Box, with the Craftsman
        // 3-1 to 3-5: the Doctor. 3-1, 4-1, 5-1 and 6-1 open with An Important Document done (R1538), with Asclepius on the space map.
        { id: 'trailblazer', trader: 'doctor', name: 'Trailblazer', location: 'Asclepius', after: ['importantDocument'],
          text: 'Extract safely from Asclepius.',
          goals: [{ kind: 'extract', count: 1, map: 'asclepius' }],
          rewards: { xp: 50, credits: 10 } },
        // Fetch goals on normal loot (R1547): any one you own counts; while the quest is on, one spawns in these rooms of Asclepius [CLAUDE rooms]
        { id: 'surpriseBloodTests', trader: 'doctor', name: 'Surprise Blood Tests', location: 'Asclepius', after: ['trailblazer'],
          text: 'Bring back a Blood Sample and Test Tubes.\nYou should find them in the labs of Asclepius.',
          // 2026-11-28 (Laurent: "add as many subtasks as possible"): a Reach goal for each item's rooms (met too once you own the item, found anywhere)
          layout: 2,
          goals: [{ kind: 'reach', map: 'asclepius', rooms: ['f-inner-r2', 'f-inner-r7'], or: { item: 'med:bloodSample' }, text: 'Get to a Blood Lab (105B or 105G)' },
                  { kind: 'fetch', item: 'med:bloodSample', count: 1, map: 'asclepius', rooms: ['f-inner-r2', 'f-inner-r7'] },   // Blood Labs 105B, 105G
                  { kind: 'reach', map: 'asclepius', rooms: ['g-nc-r13', 'g-nc-2-r8'], or: { item: 'med:testTubes' }, text: 'Get to a Lab (214K or 217G)' },
                  { kind: 'fetch', item: 'med:testTubes', count: 1, map: 'asclepius', rooms: ['g-nc-r13', 'g-nc-2-r8'] }],      // Labs 214K, 217G
          rewards: { xp: 50, credits: 10 } },
        // R1553: room 230C (the Doctor's Room) is always locked; its keycard is given on accept, made as an Asclepius card (map). The note
        // lies on the room's desk (a Free loot spot on fx-g-er3-r3-7 in asclepius.json, Quest Item 2).
        { id: 'doctorsNote', trader: 'doctor', name: "Doctor's Note", location: 'Asclepius', after: ['surpriseBloodTests'],
          text: "Find the Doctor's Note in Room 230C on Asclepius.\nHere is the room's keycard.",
          start: { items: [{ item: 'key:230C', count: 1, map: 'asclepius' }] },
          layout: 2, // 2026-11-28 (Laurent: "add as many subtasks as possible"): the room (its keycard is given on accept, so no key goal)
          goals: [{ kind: 'reach', map: 'asclepius', rooms: ['g-er3-r3'], or: { item: 'quest:doctorsNote' }, text: "Get into the Doctor's Room (230C)" },
                  { kind: 'fetch', item: 'quest:doctorsNote', count: 1, map: 'asclepius', rooms: ['g-er3-r3'] }],
          rewards: { xp: 50, credits: 10 } },
        // R1554: "the apple", a round red container with a biohazard symbol, in the Medical Waste room (032, behind its Medical Waste Key)
        { id: 'doctorsApple', trader: 'doctor', name: "The Doctor's Apple", location: 'Asclepius', after: ['doctorsNote'],
          text: 'Fetch "the apple" from the Medical Waste room on Asclepius.',
          // 2026-11-28 (Laurent: "add as many subtasks as possible"): the room first (met too once the apple is in hand). R1932 (Laurent:
          // "have the subtask be Get into Medical Waste"): no Medical Waste Key subtask (Water Treatment's door into the room has no lock).
          // layout 3 (layout 2 had the key goal first; was = its index there)
          layout: 3,
          goals: [{ kind: 'reach', map: 'asclepius', rooms: ['b-selong'], or: { item: 'quest:doctorsApple' }, text: 'Get into Medical Waste', was: 1 },
                  { kind: 'fetch', item: 'quest:doctorsApple', count: 1, map: 'asclepius', rooms: ['b-selong'], was: 2 }],
          rewards: { xp: 50, credits: 10, items: [{ item: 'storage:medCase', count: 1 }] } }, // 2026-11-28 (Laurent): Doctor 3-4 gives the Med Case
        { id: 'dubiousEpiphany', trader: 'doctor', name: 'Dubious Epiphany', location: 'Any location', after: ['doctorsApple'],
          text: 'Bring back 2 Brood Glands.',
          goals: [{ kind: 'handIn', item: 'bio:broodGland', count: 2 }],
          rewards: { xp: 50, credits: 10 } },
        // 4-1 to 4-3: the Doctor's second line. R1546: any 5 Bio items, mixed
        { id: 'questionableInterest', trader: 'doctor', name: 'Questionable Interest', location: 'Any location', after: ['importantDocument'],
          text: 'Bring back 5 Bio items, any kind.',
          goals: [{ kind: 'handIn', item: 'bio:*', count: 5, text: 'Hand in 5 Bio items' }],
          rewards: { xp: 50, credits: 10 } },
        // R1545: Black Chitin = the Dark Chitin Piece; the White one is left out for now. Done, it opens the Doctor's Rare stock (R1557).
        { id: 'morbidCuriosity', trader: 'doctor', name: 'Morbid Curiosity', location: 'Any location', after: ['questionableInterest'],
          text: 'Bring back 2 Dark Chitin Pieces.',
          goals: [{ kind: 'handIn', item: 'bio:darkChitin', count: 2 }],
          rewards: { xp: 50, credits: 10 } },
        { id: 'guiltVenture', trader: 'doctor', name: 'Guilt Venture', location: 'Asclepius', after: ['morbidCuriosity'],
          text: 'Kill 5 Manglers on Asclepius and bring back a Hybrid Chitin Piece.',
          goals: [{ kind: 'kill', who: 'mangler', count: 5, map: 'asclepius' }, { kind: 'handIn', item: 'bio:hybridChitin', count: 1 }],
          rewards: { xp: 50, credits: 10 } },
        // 5-1 to 5-3: the Matron
        { id: 'aPoorSickChild', trader: 'matron', name: 'A Poor Sick Child', location: 'Asclepius', after: ['importantDocument'],
          text: 'Bring back an Antibiotic Pill Bottle.\nThe pharmacy on Asclepius should have some.',
          layout: 2, // 2026-11-28 (Laurent: "add as many subtasks as possible"): the Pharmacy Stores first (met too once you own a bottle, found anywhere)
          goals: [{ kind: 'reach', map: 'asclepius', rooms: ['f-whall-r2', 'f-whall-r6'], or: { item: 'med:antibiotics' }, text: 'Get to a Pharmacy Store (110A or 110E)' },
                  { kind: 'fetch', item: 'med:antibiotics', count: 1, map: 'asclepius', rooms: ['f-whall-r2', 'f-whall-r6'] }], // Pharmacy Stores 110A, 110E
          // 2026-11-28 (Laurent): while active, each Shelf loot roll in a Medical Sector is the Antibiotic Pill Bottle 5% of the time (any map; LootRules.shelfBoost)
          shelfBoost: [{ item: 'med:antibiotics', sector: 'medical', chance: 0.05 }],
          rewards: { xp: 50, credits: 10 } },
        { id: 'happyTwins', trader: 'matron', name: 'Happy Twins', location: 'Any location', after: ['aPoorSickChild'],
          text: 'Bring back 2 Plushies.',
          goals: [{ kind: 'handIn', item: 'valuable:plushie', count: 2 }],
          rewards: { xp: 50, credits: 10 } },
        // R1548: the Liquor item only. "any Epsis Can": one of the five. Done, it opens the Matron's Rare stock (R1557) and the Prisoner's quests.
        { id: 'pickYourPoison', trader: 'matron', name: 'Pick Your Poison', location: 'Any location', after: ['happyTwins'],
          text: 'Bring back 1 Coffee, 1 Liquor, 1 Cigarette and 1 Epsis Cola, any kind.',
          goals: [{ kind: 'handIn', item: 'valuable:coffee', count: 1 }, { kind: 'handIn', item: 'valuable:liquor', count: 1 },
                  { kind: 'handIn', item: 'valuable:cigarette', count: 1 },
                  { kind: 'handIn', item: ['valuable:redEpsis', 'valuable:blueEpsis', 'valuable:dietEpsis', 'valuable:superEpsis', 'valuable:liteEpsis'], count: 1, text: 'Hand in 1 Epsis Cola, any kind' }],
          rewards: { xp: 50, credits: 10 } },
        // 5-4 (2026-11-26, Laurent, row 24): one Recipe Book on each map, The RIG's Pantry (s25) and Asclepius's Kitchen Office (g-kit-r4,
        // 206D). Two quest items, one per map, so each goal counts its own book [CLAUDE, decisions.md]; both read "Recipe Book" and use
        // the old plain Book's model (look B, the oxblood cover). Each spawns in a container of its room while the quest is on.
        { id: 'recipesForLostSouls', trader: 'matron', name: 'Recipes for Lost Souls', location: 'Multiple Maps', after: ['pickYourPoison'],
          text: "Fetch the Recipe Books from the kitchens of The RIG (Pantry) and Asclepius (Kitchen Office).",
          layout: 2, // 2026-11-28 (Laurent: "add as many subtasks as possible"): each kitchen room first
          goals: [{ kind: 'reach', map: 'test-map', rooms: ['s25'], or: { item: 'quest:recipeBookRig' }, text: 'Get to the Pantry on The RIG' },
                  { kind: 'fetch', item: 'quest:recipeBookRig', count: 1, map: 'test-map', rooms: ['s25'], text: 'Fetch the Recipe Book from the Pantry on The RIG' },
                  { kind: 'reach', map: 'asclepius', rooms: ['g-kit-r4'], or: { item: 'quest:recipeBookAsclepius' }, text: 'Get to the Kitchen Office (206D) on Asclepius' },
                  { kind: 'fetch', item: 'quest:recipeBookAsclepius', count: 1, map: 'asclepius', rooms: ['g-kit-r4'], text: 'Fetch the Recipe Book from the Kitchen Office on Asclepius' }],
          rewards: { xp: 50, credits: 10, items: [{ item: 'storage:portableWardrobe', count: 1 }] } }, // 2026-11-28 (Laurent): Matron 5-4 gives the Portable Wardrobe
        // 6-1: the Scrapper (2026-11-26, Laurent, row 8; was Weapon Specialist). Kills by either carbine count, any map: Military
        // (carbine) and Marine (carbineQ), keys '<kind>@<weapon id>' from game.js. Astropods only, as Pest Control (Manglers apart).
        { id: 'weaponMakethMan', trader: 'scrapper', name: "Weapon Maketh' Man", location: 'Any location', after: ['importantDocument'],
          text: 'Kill 5 Astropods and 5 Pirates with the Military Carbine or the Marine Carbine.',
          goals: [{ kind: 'kill', who: ['astropod@carbine', 'astropod@carbineQ'], count: 5, text: 'Kill 5 Astropods with a Military or Marine Carbine' },
                  { kind: 'kill', who: ['pirate@carbine', 'pirate@carbineQ'], count: 5, text: 'Kill 5 Pirates with a Military or Marine Carbine' }],
          rewards: { xp: 50, credits: 10 } },
        // 6-2 (2026-11-26, Laurent: was 6-1 Weapon Specialist; renamed, 6 weapons, was 5; firearms only, no melee). The id stays for
        // saves. R1544: different weapons; on completing, the lowest rarity ones are taken first. Still opens his Rare stock (R1557).
        { id: 'weaponSpecialist', trader: 'scrapper', name: 'Firearm Specialist', location: 'Any location', after: ['weaponMakethMan'],
          text: 'Bring back 6 different firearms (no melee weapons).\nThe lowest rarity ones are taken first.',
          goals: [{ kind: 'handIn', item: 'firearm:*', count: 6, distinct: true, text: 'Hand in 6 different firearms' }],
          rewards: { xp: 50, credits: 10 } },
        // 7-1, 7-2: the Prisoner (open after Improvised Exterminator). 20 Cigarettes (candy bars in Smoke Sensitive mode: the same item).
        { id: 'aCartonForYourThoughts', trader: 'prisoner', name: 'A Carton for your Thoughts?', location: 'Any location', after: ['pickYourPoison'],
          text: 'Bring back 20 Cigarettes.',
          goals: [{ kind: 'handIn', item: 'valuable:cigarette', count: 20 }],
          rewards: { xp: 50, credits: 10 } },
        // R1552: the name stays; the goal is Rogues, that Pirate type only
        { id: 'raiderPledge', trader: 'prisoner', name: 'Raider Pledge', location: 'Any location', after: ['aCartonForYourThoughts'],
          text: 'Eliminate 5 Rogues.',
          goals: [{ kind: 'kill', who: 'pirate:rogue', count: 5, text: 'Kill 5 Rogues' }],
          rewards: { xp: 50, credits: 10 } },
        // ---- 2026-11-26 (Laurent): a permanent choice, rows 24 and 25. 5-5 and 7-3 are offered together once Recipes for Lost Souls (5-4)
        // and Raider Pledge (7-2) are both done. choice: quests that share a group id; the first whose goals are all met wins, every other
        // one of the group fails for good (rules/quests.js settle). Only an accepted quest's goals count [CLAUDE].
        // 5-5: renamed 2026-11-27 (Laurent; was A Taste for Tomatoes, the id stays for saves). Laurent's pick (2026-11-26): extract from Asclepius with 4 Feral Tomatoes found that raid; they are handed in on completing.
        // Reward: double the regular Bolts (2 x 20) and a Keycard Wallet (his "Keycard case", 2026-11-26).
        { id: 'aTasteForTomatoes', trader: 'matron', name: 'A Craving for Tomatoes', location: 'Asclepius', after: ['recipesForLostSouls', 'raiderPledge'], choice: 'tomatoesOrSabotage',
          text: 'Bring back 4 Feral Tomatoes, all found in a single raid on Asclepius.\nThe Prisoner wants those planters burnt instead: this quest or Sabotage, not both.',
          goals: [{ kind: 'raidCarry', item: 'valuable:feralTomato', count: 4, map: 'asclepius', text: 'Extract from Asclepius with 4 Feral Tomatoes found that raid' },
                  { kind: 'handIn', item: 'valuable:feralTomato', count: 4, text: 'Hand in 4 Feral Tomatoes' }],
          rewards: { xp: 50, credits: 10, items: [{ item: 'storage:keyWallet', count: 1 }] } },
        // 7-3: every overgrown planter in Hydroponics (g-hyd, 17; burnt ones stay burnt, PlanterFireRules world flags, so ones burnt before
        // count). Reward: every lighter colour (flag lighter.allColours, CONFIG.smoking.colours.allFlag) and a free Cigarette on the
        // Prisoner's shelf after every restock for the rest of the game (flag prisoner.freeCigarette, CONFIG.hub.freeRestock).
        { id: 'sabotage', trader: 'prisoner', name: 'Sabotage', location: 'Asclepius', after: ['recipesForLostSouls', 'raiderPledge'], choice: 'tomatoesOrSabotage',
          text: 'Burn all the planters in Hydroponics on Asclepius.\nThe Matron wants their Tomatoes instead: this quest or A Craving for Tomatoes, not both.',
          layout: 2, // 2026-11-28 (Laurent: "add as many subtasks as possible"): Hydroponics first (met too once a planter there is burnt)
          goals: [{ kind: 'reach', map: 'asclepius', rooms: ['g-hyd'], or: { flags: ['planterBurnt:asclepius:fxp-g-hyd-1', 'planterBurnt:asclepius:fxp-g-hyd-2', 'planterBurnt:asclepius:fxp-g-hyd-4', 'planterBurnt:asclepius:fxp-g-hyd-5', 'planterBurnt:asclepius:fxp-g-hyd-6', 'planterBurnt:asclepius:fxp-g-hyd-7', 'planterBurnt:asclepius:fxp-g-hyd-9', 'planterBurnt:asclepius:fxp-g-hyd-10', 'planterBurnt:asclepius:fxp-g-hyd-11', 'planterBurnt:asclepius:fxp-g-hyd-13', 'planterBurnt:asclepius:fxp-g-hyd-14', 'planterBurnt:asclepius:fxp-g-hyd-15', 'planterBurnt:asclepius:fxp-g-hyd-16', 'planterBurnt:asclepius:fxp-g-hyd-18', 'planterBurnt:asclepius:fxp-g-hyd-19', 'planterBurnt:asclepius:fxp-g-hyd-20', 'planterBurnt:asclepius:fxp-g-hyd-21'] }, text: 'Get to Hydroponics' },
                  { kind: 'flags', flags: ['planterBurnt:asclepius:fxp-g-hyd-1', 'planterBurnt:asclepius:fxp-g-hyd-2', 'planterBurnt:asclepius:fxp-g-hyd-4', 'planterBurnt:asclepius:fxp-g-hyd-5', 'planterBurnt:asclepius:fxp-g-hyd-6', 'planterBurnt:asclepius:fxp-g-hyd-7', 'planterBurnt:asclepius:fxp-g-hyd-9', 'planterBurnt:asclepius:fxp-g-hyd-10', 'planterBurnt:asclepius:fxp-g-hyd-11', 'planterBurnt:asclepius:fxp-g-hyd-13', 'planterBurnt:asclepius:fxp-g-hyd-14', 'planterBurnt:asclepius:fxp-g-hyd-15', 'planterBurnt:asclepius:fxp-g-hyd-16', 'planterBurnt:asclepius:fxp-g-hyd-18', 'planterBurnt:asclepius:fxp-g-hyd-19', 'planterBurnt:asclepius:fxp-g-hyd-20', 'planterBurnt:asclepius:fxp-g-hyd-21'], text: 'Burn all 17 planters in Hydroponics on Asclepius' }],
          rewards: { xp: 50, credits: 10, flags: ['lighter.allColours', 'prisoner.freeCigarette'] } },
        // ---- 2026-11-27 (Laurent's quest list, rows 26 to 30). Names, traders, maps, goals and the Darksights are his; ids, texts
        // (they say the goal) and the rest are [CLAUDE] (decisions.md). 50 XP and 20 Bolts each for now, as the rest.
        // 5-6 (row 26): one of each Epsis Cola; 2 of each once A Craving for Tomatoes failed (ifFailed). Opens once 5-5 is done or
        // failed (afterEnded) [CLAUDE: it follows 5-5, and its count needs 5-5's outcome].
        { id: 'tasteTest', trader: 'matron', name: 'Taste Test', location: 'Any location', afterEnded: ['aTasteForTomatoes'],
          text: 'Bring back one of each of the 5 Epsis Colas.\nIf you failed A Craving for Tomatoes, she wants 2 of each.',
          goals: [{ kind: 'handIn', item: 'valuable:redEpsis', count: 1, ifFailed: { quest: 'aTasteForTomatoes', count: 2 } },
                  { kind: 'handIn', item: 'valuable:blueEpsis', count: 1, ifFailed: { quest: 'aTasteForTomatoes', count: 2 } },
                  { kind: 'handIn', item: 'valuable:dietEpsis', count: 1, ifFailed: { quest: 'aTasteForTomatoes', count: 2 } },
                  { kind: 'handIn', item: 'valuable:superEpsis', count: 1, ifFailed: { quest: 'aTasteForTomatoes', count: 2 } },
                  { kind: 'handIn', item: 'valuable:liteEpsis', count: 1, ifFailed: { quest: 'aTasteForTomatoes', count: 2 } }],
          rewards: { xp: 50, credits: 10 } },
        // 2-5 (row 27): the Captain's suite (226, the Living Room, entered by two doors) is locked with the Captain's Keycard for good
        // (R1576, Laurent: "lock for good"; the lock is in asclepius.json); the keycard is in any container of Asclepius at 0.1% each (about 1.8 per
        // raid over its ~1,800 containers, none in about 1 raid in 6) until you own one. The Journal (Quest Item 6) is in a container or
        // on a Free loot spot of the Dining Room, Bedroom, Dressing Room, Study or Bathroom (226A, 226B, 226D, 226C, 226E).
        { id: 'forCaptainEyesOnly', trader: 'oldMan', name: 'For Captain Eyes Only', location: 'Asclepius', after: ['improvisedSecurity'],
          text: "Find the Captain's Keycard: it could be in any container on Asclepius.\nThen fetch the Captain's Journal from the Captain's rooms.",
          layout: 2, // 2026-11-28 (Laurent: "add as many subtasks as possible"): the suite (226) between the keycard and the Journal
          goals: [{ kind: 'own', item: "key:Captain's Keycard", text: "Find the Captain's Keycard on Asclepius", was: 0 },
                  { kind: 'reach', map: 'asclepius', rooms: ['g-capt', 'g-capt-r1', 'g-capt-r2', 'g-capt-r3', 'g-capt-r4', 'g-capt-r5'], or: { item: 'quest:captainsJournal' }, text: "Get into the Captain's suite (226)" },
                  { kind: 'fetch', item: 'quest:captainsJournal', count: 1, map: 'asclepius', free: true,
                    rooms: ['g-capt-r1', 'g-capt-r2', 'g-capt-r4', 'g-capt-r3', 'g-capt-r5'], text: "Fetch the Captain's Journal from the Captain's rooms" }],
          raid: { map: 'asclepius', spawns: [{ item: "key:Captain's Keycard", chance: 0.001 }] },
          rewards: { xp: 50, credits: 10 } },
        // 7-4 (row 28): a Liquor and 2 Drinking Glasses; 2 Liquor once Sabotage failed. Opens once 7-3 is done or failed [CLAUDE, as 5-6].
        { id: 'secretMeeting', trader: 'prisoner', name: 'Secret Meeting', location: 'Any location', afterEnded: ['sabotage'],
          text: 'Bring back a bottle of Liquor and 2 Drinking Glasses.\nIf you failed Sabotage, she wants 2 bottles of Liquor.',
          goals: [{ kind: 'handIn', item: 'valuable:liquor', count: 1, ifFailed: { quest: 'sabotage', count: 2 } },
                  { kind: 'handIn', item: 'valuable:drinkingGlass', count: 2 }],
          rewards: { xp: 50, credits: 10 } },
        // 6-3 (row 29): extract from The RIG and from Asclepius (a raid each) with no flashlight lit in that raid: the head light (helmet
        // or TACTICAL slot) or a gun's (noLight, game.js run.lit; Night Vision per noLight below). Gun lights start off on such a raid.
        { id: 'fearFactor', trader: 'scrapper', name: 'Fear Factor', location: 'Multiple Maps', after: ['weaponSpecialist'],
          text: 'Complete a raid on The RIG and a raid on Asclepius without using a flashlight.\nNo helmet flashlight, no gear flashlight, no weapon flashlight.',
          goals: [{ kind: 'extract', count: 1, map: 'test-map', noLight: true, text: 'Extract from The RIG without using a flashlight' },
                  { kind: 'extract', count: 1, map: 'asclepius', noLight: true, text: 'Extract from Asclepius without using a flashlight' }],
          rewards: { xp: 50, credits: 10, items: [{ item: 'light:darksights', count: 1 }] } },
        // 8-1 (row 30): after 2-5, 3-5, 4-3, 5-6, 6-3 and 7-4. Accepting it opens Ring Station on the space map (its lock
        // 'accepted:rogueSignal'). Mark the seven rooms with Light Sticks, all in one raid (oneRaid: a raid that falls short clears its marks).
        // R1579 (Laurent, 2026-11-27): 7 Light Sticks given on accept.
        { id: 'rogueSignal', trader: 'oldMan', name: 'Rogue Signal', location: 'Ring Station', oneRaid: true,
          start: { items: [{ item: 'upgrade:lightstick', count: 7 }] },
          after: ['forCaptainEyesOnly', 'dubiousEpiphany', 'guiltVenture', 'tasteTest', 'fearFactor', 'secretMeeting'],
          text: 'Ring Station is on the raid map now.\nIn a single raid, mark the Research Room, both Engine Rooms, Life Support, the Deep Space Radio Room, Communication Control and the Command Center with Light Sticks.',
          // 2026-11-28 (Laurent, R1933: "as long as each one triggers a subtask toast"): a Get to subtask before each mark, each with its
          // own quest nod; in this one-raid quest they start again with the marks when a raid falls short (QuestRules.raidStart). layout 2.
          layout: 2,
          goals: [{ kind: 'reach', map: 'ring-station', rooms: ['research'], or: { marks: ['research'] }, text: 'Get to the Research Room' },
                  { kind: 'mark', map: 'ring-station', rooms: ['research'], text: 'Mark the Research Room', was: 0 },
                  { kind: 'reach', map: 'ring-station', rooms: ['engA'], or: { marks: ['engA'] }, text: 'Get to the Primary Engine Room' },
                  { kind: 'mark', map: 'ring-station', rooms: ['engA'], text: 'Mark the Primary Engine Room', was: 1 },
                  { kind: 'reach', map: 'ring-station', rooms: ['engB'], or: { marks: ['engB'] }, text: 'Get to the Secondary Engine Room' },
                  { kind: 'mark', map: 'ring-station', rooms: ['engB'], text: 'Mark the Secondary Engine Room', was: 2 },
                  { kind: 'reach', map: 'ring-station', rooms: ['lifeSup'], or: { marks: ['lifeSup'] }, text: 'Get to Life Support' },
                  { kind: 'mark', map: 'ring-station', rooms: ['lifeSup'], text: 'Mark Life Support', was: 3 },
                  { kind: 'reach', map: 'ring-station', rooms: ['radio'], or: { marks: ['radio'] }, text: 'Get to the Deep Space Radio Room' },
                  { kind: 'mark', map: 'ring-station', rooms: ['radio'], text: 'Mark the Deep Space Radio Room', was: 4 },
                  { kind: 'reach', map: 'ring-station', rooms: ['ccc'], or: { marks: ['ccc'] }, text: 'Get to the Communication Control Centre' },
                  { kind: 'mark', map: 'ring-station', rooms: ['ccc'], text: 'Mark the Communication Control Centre', was: 5 },
                  { kind: 'reach', map: 'ring-station', rooms: ['cc'], or: { marks: ['cc'] }, text: 'Get to the Command Center' },
                  { kind: 'mark', map: 'ring-station', rooms: ['cc'], text: 'Mark the Command Center', was: 6 }],
          rewards: { xp: 50, credits: 10 } }
      ],
      // 2026-11-27 (Fear Factor): nightVision true = Night Vision (the Darksights) counts as a flashlight too (R1577, Laurent: "yes"); toast: the
      // line shown once when a light comes on in a raid such a quest wanted dark (after the quest's name)
      noLight: { nightVision: true, toast: 'A FLASHLIGHT WAS USED. THIS RAID WILL NOT COUNT.' },
      // 2026-11-26: how a reward flag reads under REWARDS in the trader's QUESTS tab (a flag not listed is not shown)
      flagNames: { 'lighter.allColours': 'EVERY LIGHTER COLOUR', 'prisoner.freeCigarette': 'A FREE CIGARETTE FROM THE PRISONER AFTER EVERY RESTOCK', 'rig.pirates': 'PIRATES ON THE RIG' },
      firstUnlock: ['doctor', 'matron', 'scrapper'], // 2026-11-23 (Laurent): the Scrapper unlocks with the Doctor and the Matron
      firstUnlockQuest: 'importantDocument', // 2026-11-26 (Laurent, R1538): they open when An Important Document is done (was: the first quest done)
      // 2026-11-26 (R1543, [CLAUDE] default): the Fire weapons a kill goal 'astropod:fire' counts (CONFIG.weapons ids): the three Fuel
      // weapons and the Plasma Welder, which sets things alight as they do. The kill must come from the weapon: its flame, a fire patch it
      // left or its flare (game.js fireWeapon); a Fuel Can spill, a Flame Grenade or map fire does not count.
      fireWeapons: ['torch', 'furnace', 'flare', 'welder'],
      // Repair (Laurent's pick): hold Interact at the machine with the tool anywhere in your inventory; the tool is kept. Noise [CLAUDE].
      repair: { noise: 8, noiseEvery: 1 },
      // 2026-11-26 (Laurent: "a small visual indicator when a player succeeds a task or subtask in a quest, as well as a sound effect
      // ... very minimal ... a subtle nod to the player doing the right thing"). In a raid from the HUB, QuestRaid.watch looks every
      // `every` s; a step (one repair, one room marked, one quest item picked up: stepKinds), a goal met, or the quest's last goal met
      // shows a small tick with the quest's name near the top right (UI.questNod, #questNod) and plays the nod sound (Sfx.questNod,
      // CONFIG.audio.sampleQuestNod). Kill and Loot goals nod only when met, so a fight or a Bolts pickup doesn't chime each time.
      // Every number [CLAUDE] until Laurent tries it.
      nod: { on: true, every: 0.25, stepKinds: ['repair', 'mark', 'fetch'],
        show: { step: 1.6, goal: 2.2, quest: 2.8 } }, // s the tick stays up (it fades in 0.15 s, out 0.6 s)
      samples: [
        { id: 'todo1', trader: 'oldMan', name: 'TODO_QUEST_1', location: 'Any location', text: 'TODO_BRIEFING (sample quest: hand in items)',
          goals: [{ kind: 'handIn', item: 'upgrade:bolts', count: 2 }], rewards: { xp: 20, credits: 5 } },
        { id: 'todo2', trader: 'oldMan', name: 'TODO_QUEST_2', location: 'Any location', text: 'TODO_BRIEFING (sample quest: kills and an extract)',
          goals: [{ kind: 'kill', who: 'astropod', count: 3 }, { kind: 'extract', count: 1 }], rewards: { xp: 40, items: [{ item: 'upgrade:batteries', count: 1 }] } },
        { id: 'todo3', trader: 'oldMan', name: 'TODO_QUEST_3', location: 'The RIG', text: 'TODO_BRIEFING (sample quest: comes after TODO_QUEST_1, on The RIG)',
          after: ['todo1'], goals: [{ kind: 'kill', who: 'roach', count: 2, map: 'test-map' }], rewards: { xp: 30, credits: 10 } },
        { id: 'todo4', trader: 'oldMan', name: 'TODO_QUEST_4', location: 'Any location', text: 'TODO_BRIEFING (sample quest: needs level 3)',
          level: 3, goals: [{ kind: 'handIn', item: 'bio:mandible', count: 1 }], rewards: { xp: 50 } },
        { id: 'todo5', trader: 'doctor', name: 'TODO_QUEST_5', location: 'Ring Station', text: 'TODO_BRIEFING (sample quest: extract from Ring Station)',
          goals: [{ kind: 'extract', count: 1, map: 'ring-station' }], rewards: { xp: 25, credits: 5 } },
        // 2026-11-22 (Laurent, light sticks 3b): a sample Mark quest on The RIG. The rooms (s11 Admin, s19 Lounge) and the text are placeholders; the quest gives 3 sticks.
        { id: 'todo6', trader: 'scrapper', name: 'TODO_QUEST_6', location: 'The RIG', text: 'TODO_BRIEFING (sample quest: mark two rooms with a Light Stick)',
          start: { items: [{ item: 'upgrade:lightstick', count: 3 }] }, goals: [{ kind: 'mark', map: 'test-map', rooms: ['s11', 's19'] }, { kind: 'extract', count: 1, map: 'test-map', afterOthers: true }], rewards: { xp: 20, credits: 5 } }
      ],
      // goal and map names on screen [CLAUDE]
      maps: { 'test-map': 'The RIG', 'ring-station': 'Ring Station', asclepius: 'Asclepius' }
    },
    record: {
      // 2026-11-26 (Laurent): Manglers are a genus of their own; tiny Centipedes (hatchling) count as Centipedes on the CHARACTER tab (no row
      // of their own: `merge`), and Egg Clusters burst are no longer shown. A raid still records the kinds apart (XP, quests, raid-end lists).
      astropodae: ['astropod', 'mangler', 'centipede', 'leech', 'roach', 'moth', 'hatchling'],
      merge: { hatchling: 'centipede' },
      names: { astropod: 'Astropods', mangler: 'Manglers', centipede: 'Centipedes', leech: 'Leeches', roach: 'Roaches', moth: 'Moths' }
    }
  },

  stats: {
    endurance: 0             // each level adds stamina.perEndurance to the stamina bar's max
  },

  // Stamina (Laurent: sprinting, jumping and melee drain it; Endurance raises the max). Numbers are Claude's defaults.
  // An action always goes ahead; if the bar can't cover the cost it drops to 0. Rules: rules/stamina.js.
  stamina: {
    max: 100,                // bar size at Endurance 0
    perEndurance: 10,        // max stamina added per Endurance level (placeholder until the HUB exists)
    sprintPerSec: 12,        // drained per second while sprinting and actually moving
    // Cost per action. Melee keys are weapon ids ('bare' = F with a gun in hand). A weapon def can override with
    // staminaCost: a number (every attack) or { primary, secondary } (per attack; a missing key falls back to primary).
    cost: { jump: 12, bare: 10, shiv: 10, axe: 20, hammer: 20, crowbar: 14, pipe: 14 }, // crowbar [CLAUDE] (2026-11-17)
    regenPerSec: 20,         // refill per second once regenDelay has passed without spending
    regenDelay: 1.0,         // s without spending before regen starts; any spending resets it
    emptyBelow: 1,           // the bar counts as empty below this value (penalties apply)
    // Penalties while empty (and for the action that emptied it: the cost is paid first, then the bar is checked)
    emptyMeleeDamage: 0.6,   // melee damage x this
    emptyMeleeTime: 1.5,     // melee attack phase times x this (bare melee: swing time and cooldown)
    chargeDrain: 15,         // drained per second while a Hammer charge is held (the charge goes on when the bar is empty; the blow is then weak)
    emptySprintFactor: 0.25, // sprint speed = walk + this x (sprint - walk)
    emptyJumpSpeed: 0.8      // jump speed x this
  },

  aim: {
    fov: 75,                 // normal field of view, degrees
    aimFov: 55,              // while holding aim (right click / LT)
    blendSpeed: 12,
    aimLookScale: 1.0,       // extra mouse / stick multiplier while aiming. 2026-11-23: was 0.75 flat; look speed now follows the live FOV (about x0.68 at full aim), so 1.0 = same screen speed. Lower = heavier aim
    walkMul: 0.6,            // 2026-11-21 (Laurent: slow the player down when aiming down sights; Predator and Light Stocks quicken it): share of your walking speed kept while aiming a gun [CLAUDE number]; you can never sprint while aiming
    // 2026-11-28 (Laurent: "a canted aiming hold for all the guns ... press middle mouse button while aiming ... slightly lowered
    // on the player's screen ... held at a lower height (not a lower angle)"): while aiming a gun, a middle click rolls it onto
    // its side and lowers it; you look over it. Another middle click while aiming goes back to the sights. The toggle stays on when
    // you let go of aim: the next aim comes up canted (Laurent 2026-11-28). The gun turns
    // round the line of sight (the sight stays under the centre), then drops straight down: it still points where you look.
    // Everything else is as aiming (spread, walk speed, the aim field of view), except that a sight on the gun is not in
    // front of the eye: no Longsight circle, no Apex zoom or outline, no red dot [CLAUDE]. Middle mouse only (no pad button yet);
    // not aiming, the middle button stays free look (CONFIG.player.freeLook).
    cant: {
      on: true,
      roll: 0.7,             // rad the gun rolls, top to the left (about 40 degrees) [CLAUDE]
      // 2026-11-28 (Laurent: "lower the gun slightly more, to make the weapons' Light Tip, if attached, clearly visible as the player's
      // weapon's aiming point"): was 0.03. The Laser Tip's dot lands on the centre (about 1.8 degrees wide); every gun that takes one now
      // keeps at least 4.5 degrees of clear view round the centre (measured, bare iron sights the closest; a sight on the gun aims higher,
      // so the gun sits lower still)
      drop: 0.055,           // m the gun is held lower than at the sights [CLAUDE]
      time: 0.16,            // s to roll in or out [CLAUDE]
      guns: {                // per gun: { roll, drop } over the two above
        rifle: { drop: 0.075 } // the Service Rifle's front post sits far out, so it needs more drop for the same clear view (5 degrees)
      }
    }
  },

  ammo: {
    pickupRounds: { light: 20, heavy: 20, shells: 10, fuel: 60, plasma: 10, flare: 2 } // 2026-11-21: Flares 2 (as a find) // R386: Shells 10 // A3: 20 Cases; fuel and plasma sizes are A3 r2 proposals
    // 2026-11-19: the map's ammo spots are loose ammo items (their model, picked up with F), none in corridors: weapons.js Pickups
    // (pickupRadius, the old walk-over distance, is gone)
  },

  // ---- Ammo kinds (R396 to R401, 2026-11-16, Laurent) ----
  // An ammo type (key of CONFIG.loot.ammoFound) can come in kinds. The regular kind has id '' (no field on the item);
  // the others are stored on ammo items as it.variant. Kinds of one type stack separately and mix in a magazine.
  // Magazine: every round remembers its kind; the last round loaded fires first (R397 b). A reload takes the weapon's
  // favoured kind first (the kind it fired last, or the one dragged onto it in the inventory, R396 a), then the regular
  // kind, then the rest; the favoured kind goes in last so it fires first [CLAUDE].
  // Loot (R398 a): an ammo find rolls Common, Uncommon or Rare (the Sector's rarity odds); the kind of that rarity for the
  // type picked comes out (a type with no kind of that rarity gives its regular kind). Stack sizes as the regular kind.
  // Stats, per shot of that kind (R400: Frag recoil = aim climb and screen kick; Slug range also pushes the falloff out;
  // the Mulcher's x2 on Astropods still applies on top):
  //   damage: x bodyDamage (per pellet) · recoil: x recoilPitch, recoilYaw and the screen kick · penAdd: + Penetration
  //   pen: Penetration set to this · pellets: pellets per shot · centred: no spread · range: x range, falloffStart, falloffEnd
  // Looks (when shot): tracer colour (missing = the family's), tracerWidth x, burst: impact particles x count, speed and size.
  // Item model pick: CONFIG.itemModels.pick.ammo['<type>:<kind>'].
  ammoKinds: {
    // 2026-11-28 (Laurent): Ballistics Rounds split in two ammo types. Light (Slate-1, Whisper, Kestrel, Gremlin) keeps the
    // round model it had; Heavy (P-9, Military Carbine, Ironwood) is bigger, individual rounds, still one cell. Light kinds:
    // regular, AP, Shock. Heavy kinds: regular, AP, Frag. The two AP kinds differ in name, colours and tracer (Laurent) [CLAUDE shades].
    light: {
      '':   { name: 'LIGHT ROUNDS', rarity: 'common' },
      ap:   { name: 'LIGHT AP ROUNDS', short: 'AP', rarity: 'rare', penAdd: 1, pierceSoft: 3, tracer: 0x60ff70, tracerWidth: 1.5,   // green tracer [CLAUDE shade]
              colour: 0x3f8a3a,    // item model paint (band on looks A / B) [CLAUDE placeholder, matches the tracer]
              caseCol: 0x1c1c1c, tipCol: 0x3f8a3a }, // clip look C (Laurent 2026-11-16): black cases, green tips [CLAUDE shades]
      // 2026-11-17 (Laurent): x0.75 damage; a hit freezes the target in place (no moving, no attacking) for stun s
      shock: { name: 'SHOCK ROUNDS', short: 'SHOCK', rarity: 'rare', damage: 0.75, tracer: 0x30f4ff, tracerWidth: 1.5, // bright cyan tracer (Laurent) [CLAUDE shade]
               stun: 1.0,           // s frozen per hit; a new hit restarts it, never adds up [CLAUDE placeholder]. Rarity [CLAUDE placeholder]
               colour: 0x22c8e0,    // item model paint (band on looks A / B), cyan
               caseCol: 0x22c8e0, tipCol: 0xf2d02a } // clip look C (Laurent 2026-11-17): cyan rounds, yellow tips [CLAUDE shades]
    },
    heavy: {
      '':   { name: 'HEAVY ROUNDS', rarity: 'common' },
      // Same numbers as Light AP (pen +1, soft surfaces); its own look: grey steel case, black tip, violet band and tracer [CLAUDE shades]
      ap:   { name: 'HEAVY AP ROUNDS', short: 'AP', rarity: 'rare', penAdd: 1, pierceSoft: 3, tracer: 0xb070ff, tracerWidth: 1.8, // violet tracer
              colour: 0x7a4ac8,    // violet band (item model looks A / B)
              caseCol: 0x7c8086, tipCol: 0x141414 }, // clip look C: grey steel cases, black tips
      frag: { name: 'FRAG ROUNDS', short: 'FRAG', rarity: 'uncommon', damage: 1.2, recoil: 1.2, burst: { count: 2.2, speed: 1.5, size: 1.6 }, // bigger hits [CLAUDE sizes]
              colour: 0xc8551e,    // safety orange [CLAUDE placeholder] (band on looks A / B)
              caseCol: 0x8e1f18, tipCol: 0xe8e4da } // clip look C (Laurent 2026-11-16): red cases, white tips [CLAUDE shades]
    },
    shells: {
      '':    { name: 'SCRAP SHELLS', rarity: 'common', colour: 0x4b5233 }, // colour: the carrier strip (Laurent 2026-11-16: same look as Slugs and Razor) [CLAUDE: olive webbing]
      slug:  { name: 'SCRAP SLUGS', short: 'SLUG', rarity: 'uncommon', pellets: 1, centred: true, damage: 4, range: 4,
               colour: 0x2f4468,    // navy [CLAUDE placeholder] (carrier strip, bands)
               hullCol: 0x2c5aa0 }, // blue shells (Laurent 2026-11-16) [CLAUDE shade]
      razor: { name: 'RAZOR SHELLS', short: 'RAZOR', rarity: 'rare', damage: 2, pen: 0, tracer: 0xc4c8cc, tracerWidth: 1.8, // grey tracer [CLAUDE shade]
               colour: 0x8d9399,    // steel grey [CLAUDE placeholder, matches the tracer] (carrier strip, bands)
               hullCol: 0x161616 }, // black shells (Laurent 2026-11-16) [CLAUDE shade]
      // 2026-11-17 (Laurent): a very small fire where each pellet lands (R471: per pellet impact; an enemy hit = the floor under
      // it, a wall = a wall patch or the floor at its foot, as the Torch's flame). Each patch burns half as
      // long as the Cutting Torch's (burnShare x CONFIG.weapons.torch.patchTime: 1.5 s); hurts and scares like Torch fire.
      dragonspit: { name: 'DRAGONSPIT SHELLS', short: 'DRAGON', rarity: 'rare', tracer: 0xff7a1a, // orange tracer (Laurent) [CLAUDE shade]
                    fire: { patchRadius: 0.35, burnShare: 0.5, patchDps: 20 }, // m [CLAUDE: Torch 1.0]; x Torch time (Laurent); HP/s [CLAUDE: as the Torch]. Rarity [CLAUDE placeholder]
                    colour: 0xd8641c,    // orange (carrier strip, bands)
                    hullCol: 0xe0701e }  // orange shells (Laurent 2026-11-17) [CLAUDE shade]
    },
    // 2026-11-21 (Laurent): Flares, the Flare Pistol's own ammo, in five colours [FIXED: red, green, blue, yellow, white], all
    // Uncommon [FIXED], look only [FIXED]: the stuck flare's light (light), its burning head (core), the cartridge case (colour).
    // A Flare find rolls only on an Uncommon ammo roll, each colour equally likely (LootRules.makeItem). Shades [CLAUDE].
    flare: {
      // 2026-11-22 (Laurent): per-colour flare, overriding the Flare Pistol's numbers (weapons.js addFlare / updateFlares):
      //   burn (s), lureNoise (null = silent), lureInterval, lureChance, podsOnly (only Astropods hear it),
      //   repel { range (m) }: Astropods this close burrow (out of sight, as any burrow); blind { range (m), cone (deg), time (s) }: a Pirate looking at it can't see;
      //   fire { patchRadius, patchTime, patchDps }: a fire patch where it lands, much longer than the Torch's 3 s. Burn times other than Red and Green [CLAUDE placeholders].
      '':     { name: 'RED FLARES',    rarity: 'uncommon', colour: 0xa8261c, light: 0xff3020, core: 0xffd0c0, flare: { burn: 60 } },
      green:  { name: 'GREEN FLARES',  short: 'GRN', rarity: 'uncommon', colour: 0x2f8a34, light: 0x30ff50, core: 0xd8ffd8, flare: { burn: 60 } },
      blue:   { name: 'BLUE FLARES',   short: 'BLU', rarity: 'uncommon', colour: 0x2a4fa8, light: 0x3a70ff, core: 0xd8e4ff, flare: { burn: 10, lureNoise: 'flareLureBlue', lureInterval: 0.6, lureChance: 1, podsOnly: true } },
      yellow: { name: 'YELLOW FLARES', short: 'YEL', rarity: 'uncommon', colour: 0xd0a020, light: 0xffc830, core: 0xfff4d0, flare: { burn: 15, fire: { patchRadius: 0.8, patchTime: 20, patchDps: 20 } } },
      white:  { name: 'WHITE FLARES',  short: 'WHT', rarity: 'uncommon', colour: 0xd8d8d0, light: 0xfff4e8, core: 0xffffff, flare: { burn: 8, lureNoise: null, repel: { range: 15 }, blind: { range: 25, cone: 70, time: 6 } } }
    },
    // 2026-11-21 (Laurent): Plasma Charge kinds. Each cell is still one item (CONFIG.loot.cellSize); cell: the units one cell of
    // that kind holds (regular 10). A reload loads one whole cell, so a Powered cell fills the Plasma Repeater further and lasts
    // the Arc Pistol and Coil Rifle more reloads. fx: the colours of every shot effect while that kind is loaded: tracer (the
    // tracer field), muzzle flash (flash, core, light), landing sparks (spark, sparkCool) and the glowing parts of the gun (glow).
    // Plasma Penetration stays the family's 2 (armour rule); pierceSoft is the AP Rounds' soft-surface pass (CombatRules.castSoft);
    // pierceAll (Quantum): the bolt passes walls, doors and metal props too, at most pierceWalls of them (Laurent R1087: 2), the next one stops it;
    // soft props do not count toward that (up to pierceSoft, as Ionized) [CLAUDE] (CombatRules.castThrough).
    // Laurent 2026-11-21 (R1086): Ionized has the AP pass, Quantum goes through all walls.
    // Numbers and shades are [CLAUDE placeholders]; Laurent set the order (Powered < Ionized < Quantum) and the colours.
    // Rarities [FIXED: Laurent 2026-11-21]: Plasma Charges Uncommon, Powered Rare, Ionized Epic, Quantum Prime. They are the items'
    // rarity only: Plasma is never rolled as random loot (CONFIG.loot.handPlacedOnly), so categoryRarities.ammo stays Common to Rare.
    plasma: {
      '':      { name: 'PLASMA CHARGES', rarity: 'uncommon', colour: 0x4fb8e2 },
      powered: { name: 'POWERED CHARGES', short: 'PWR', rarity: 'rare', cell: 15, // green (Laurent)
                 tracer: 0x70ff8a, colour: 0x40d860,
                 fx: { flash: 0x50f070, core: 0xe0ffe6, light: 0x70ff8a, spark: 0xa8ffb8, sparkCool: 0x20c040, glow: 0x40d860 } },
      ionized: { name: 'IONIZED CHARGES', short: 'ION', rarity: 'epic', cell: 20, damage: 1.25, pierceSoft: 3, // orange (Laurent): more capacity and damage, and the AP soft-surface pass (R1086)
                 tracer: 0xffa040, colour: 0xff8a20,
                 fx: { flash: 0xff9030, core: 0xfff0d8, light: 0xffa050, spark: 0xffc890, sparkCool: 0xff6010, glow: 0xff8a20 } },
      quantum: { name: 'QUANTUM CHARGES', short: 'QTM', rarity: 'prime', cell: 20, damage: 1.25, pierceAll: true, pierceWalls: 2, pierceSoft: 3, // magenta (Laurent): as Ionized, but the bolts go through walls (R1086), at most 2 (R1087); soft props pass free as with Ionized [CLAUDE]
                 tracer: 0xff50e8, colour: 0xe030d0,
                 fx: { flash: 0xff40e0, core: 0xffe0fa, light: 0xff60e8, spark: 0xffa8f4, sparkCool: 0xc020c0, glow: 0xe030d0 } }
    }
  },

  astropods: {
    // Drawing cost (2026-11-14, cap 25): each Astropod is 43 meshes. Ones beyond the fog, or with a wall in the way, are not drawn;
    // small detail parts are dropped at range. Looks are unchanged where you can see them. Set on:false to compare.
    cull: {
      on: true,
      farMargin: 4,          // m past the fog's far end (CONFIG.look.fogFar) where an Astropod stops being drawn
      alwaysNear: 5,         // m: closer than this it is always drawn (its shadow and reach matter)
      recheck: 0.12,         // s between line-of-sight checks per Astropod
      halfWidth: 0.9,        // x size: how far to the side of its centre the extra sight checks look (so a leg around a corner still counts)
      lodDist: 8,            // m: past this the detail parts below are hidden
      lodParts: ['antenna', 'mandible', 'face', 'spike', 'under']
    },
    maxHp: 100,              // D2
    armour: { body: 1, head: 0 }, // Armour Level [FIXED: R43]
    fireDebuff: { time: 5, armour: 1, tint: 0xff2a10 }, // Fuel fire: Armour Level lowered to 1 for 5 s, Astropod turns red [FIXED: R49]
    chaseSpeed: 5.0,         // m/s (A1). Walk is 4.0, sprint 6.5: sprinting outruns them, but it's loud
    turnRate: 4.0,           // rad/s while chasing
    radius: 0.6,             // collision circle against walls and each other
    bodyCircles: [-0.85, 0, 0.8], // z offsets of the circles the player can't walk through
    bodyCircleRadius: 0.55,
    // 2026-11-16 (Laurent): x1.5 (was 10) and no longer a drain: each bite (every bitePeriod s) deals
    // contactDamagePerSec x size x bitePeriod, split into chunks that land with the hits of that Astropod's bite sound
    // (the variant its size band plays, audio.foley.bite.picks), each chunk sized by the hit's loudness (PodSize.biteHits).
    // Size 1.0: 7.5 HP a bite. Several Astropods stack [FIXED]. Pirates still take it as a drain at this rate.
    contactDamagePerSec: 15, // HP per second per Astropod at size 1.0 on average, scaled by its size [Laurent 2026-11-16]
    bitePeriod: 0.5,         // s between bites while touching (one bite sound each)
    biteChunks: { minGap: 0.06, chitterShare: 0.5, flash: 0.2 }, // [CLAUDE] minGap: hits closer than this s join one chunk;
                             // chitterShare: weight of a chitter clack vs a snap of the same volume; flash: red hurt flash per chunk
    contactReach: 0.5,       // m between the mouth point and the player's edge to count as touching
    mouthOffset: 1.45,       // m in front of the centre where the mouth is
    headRadius: 0.42,        // head hitbox sphere (a bit bigger than the pale face, per A1)
    bodySpheres: [           // body hitboxes in model space (z forward), metres
      { z: -0.9, y: 0.45, r: 0.6 },
      { z: 0.0,  y: 0.5,  r: 0.65 },
      { z: 0.75, y: 0.5,  r: 0.55 }
    ],
    // Round 43: the new Astropod in the game (model option, skin and motion feel picked by Laurent: R182, R183).
    // inGame false brings back the old model (src/astropod.js) and its numbers above.
    model: {
      inGame: true,
      option: 'E',            // AstropodModel option: Beetle, 5 leg pairs [R182]
      skin: 'A',              // AstropodSkin option: Dust chitin [R182]
      feel: 'heavy',          // AstropodAnim motion feel [R183]
      floorY: 0,              // m: the ship's floor (cycle 1 has one floor); no foot goes below it, even mid edge turn (R182)
      fadeTime: 0.6,          // s: a corpse fades out at the end of corpseTime (it no longer sinks into the floor, R182)
      body: {                 // model E at x1.0, model space (z forward, y up from its surface), metres
        spheres: [            // body hitboxes: rear, middle, front shoulders
          { z: -0.75, y: 0.6, r: 0.6 },
          { z: 0.0,   y: 0.7, r: 0.65 },
          { z: 0.55,  y: 0.95, r: 0.5 }
        ],
        headRadius: 0.42,     // head hitbox, centred on the maw's face mesh (moves with the animation)
        mouthOffset: 1.4,     // m in front of the centre where the bite reaches from
        mouthUp: 0.54,        // m above its surface (the maw hangs at face height)
        bodyUp: 0.7           // m: the body's middle above its surface (brushing, line of sight)
      }
    },
    doorWaitDistance: 1.4,   // m in front of a closed door where a chaser waits (they can't open doors) [FIXED]
    // ---- Milestone 3: hunting (D14: A1's states with sight removed) ----
    wanderSpeed: 1.5,        // m/s, base idle speed (a skitter hop runs at wanderSpeed x wanderBurst.speedMul) [FIXED: skitter randomly when idle]
    // 2026-11-13 (Laurent): idle movement is twitchy, not lazy: Skitter-Skitter-Stop-Skitter-Skitter-Stop.
    // A burst is a few short hops back to back, then a short dead stop. Also used while searching.
    wanderBurst: {
      hops: [2, 3],          // hops per burst (whole numbers, picked at random)
      hopRadius: 0.9,        // m: each hop goes to a spot this close to where it stands (searching: inside the search circle)
      speedMul: 2.0,         // hop speed = wanderSpeed x this x its size speed
      stop: [0.25, 0.7]      // s of standing still after a burst
    },
    // 2026-11-13 (Laurent): idle Astropods were circling and going back and forth. Free wandering now has a far goal; the bursts
    // all head for it, and a new goal is picked on arrival (searching still uses the short random hops above).
    roam: {
      samples: 6,            // candidate goals tried per pick; the one farthest from where it stands and where it has been wins
      memory: 5,             // goals it remembers having visited (it avoids picking near them)
      otherSpace: 0.3,       // chance that a candidate is in another room it can reach through open doors (so it explores)
      hopTime: [0.2, 0.4]    // s each hop of a burst runs toward the goal
    },
    investigateSpeed: 3.0,   // m/s, going to a sound it heard (A1)
    hearDelay: 0.4,          // s between hearing a sound and reacting (A1)
    closeHearRange: 4,       // m: a sound this close means "the player is right here": chase at once (A1)
    // 2026-11-23 (Laurent): Tiny and Small Astropods are timid. They flee from noise instead of going to it, and turn on you
    // only when your body touches theirs (sneaking onto one) or you hit one in melee. Manglers are never timid.
    timid: {
      on: true,
      below: 1.0,            // size factor under this = Tiny or Small (the small bite-sound band, R332) [CLAUDE: where Small ends]
      fleeDist: 12,          // m: runs to a spot whose space centre is at least this far from the noise [CLAUDE]
      fleeTime: 6,           // s: the most it keeps running from one noise before it wanders again [CLAUDE]
      fleeSpeedMul: 1.0,     // x chaseSpeed (x its own size speed) while it flees [CLAUDE]
      shotFlees: true,       // shot (not melee): it flees from you instead of attacking [FIXED: R1392 "Keep it running"]
      // 2026-11-23 (Laurent): a missed shot landing near one: it runs away from the impact and from the shot's sound together;
      // impact and sound on opposite sides of it: it runs either perpendicular way
      impactRange: 5,        // m (walking distance) from where the shot lands that a timid one notices it [CLAUDE]
      impactDelay: 0.1,      // s before it bolts [CLAUDE]
      cancelBelow: 0.35      // the two "away" pulls this close to cancelling (0 = exactly opposite, 2 = same way) count as opposite sides [CLAUDE]
    },
    chaseMemory: 4,          // s: a chaser that perceives nothing new for this long goes to search (A1)
    searchTime: 6,           // s of searching around the last known spot before going back to wandering (A1)
    searchRadius: 3,         // m
    doorGiveUp: 8,           // s waiting at a closed door with nothing new before it wanders off (A1)
    clickRange: 5,           // m: the click an Astropod makes when it notices you [FIXED: 5 m, tunable]
    clickChainDelay: 0.35,   // s before an Astropod alerted by a click clicks in turn [FIXED: chain]
    burrowAfter: 30,         // s unable to reach the player before it burrows away [FIXED: ~30 s]
    burrowTime: 1.5,         // s the burrowing animation takes; the slot frees at the end
    emergeTime: 1.5,         // s a new Astropod takes to climb out; deaf meanwhile (A1)
    skitterSoundRange: 16,   // m: you hear a moving Astropod's legs this far away
    corpseTime: 3.0,         // s a dead Astropod stays before it's removed
    // M2 placeholder for noticing (M3 replaces it with hearing, clicks and chain alerts):
    // an Astropod starts chasing when it is hit, when the player brushes against it, or when a player
    // sound's radius reaches it with no closed door in between.
    noticeBySound: true,
    // ---- Size variants (Laurent, after Round 14). Rules in rules/podsize.js ----
    // Each Astropod rolls a size factor s at spawn. Max HP = maxHp x s (tiny ones: flat, below), contact damage = contactDamagePerSec x s.
    // The model, hitboxes, collision circles, mouth offset, contact reach and door-wait distance all scale with s.
    // 2026-11-18 (Laurent: "decrease the size of all standard Astropods by about 0.75x, maybe 0.5x, let's test"):
    // x the body only (model, hitboxes, collision circles, mouth, contact reach, door-wait distance). HP, damage, speed,
    // Armour, colour, sounds, eating and drops still follow the rolled size factor. 1 = as before. Applies to new spawns.
    bodyScale: 0.75,
    warmProbes: true,        // 2026-11-24 performance [CLAUDE]: one Astropod per skin size band joins the run start's warm-up (shaders and skins ready before the first one shows); false = as before
    penetration: 1,          // Penetration of an Astropod bite, against the player's Armour Level [Laurent]
    // 2026-11-22 Manglers (brief v2.96, mangler-build-plan.md). M1: look only (model and viewer); the rules come in M2.
    mangler: {
      hpMul: 2,                // 2026-11-27 (Laurent): double the health pool: a Mangler has 2 x an Astropod of its size (hpBySize); 1 = same
      look: {
        option: 'A',           // eyes: A two [Laurent 2026-11-22, R1255]; B six and C four stay in the viewer only
        base: 'E',             // the Astropod option whose rig contract it follows (make() returns the Mangler form)
        eye: 0x0c120c,         // eyes: glossy near-black with a green sheen, no glow (CLAUDE)
        eyeSpec: 0x9fd68a,
        eyeShine: 90,
        // Laurent 2026-11-22: every Mangler has the ghoul form (R1267: after reference A; "an aberrant mix of human and insect
        // DNA": hand-like tips, fleshy skin, a ghoul's posture), "growth progression mostly size-based with some slight
        // variation as the Mangler grows". The body scales with size like any Astropod; these move the proportions.
        growFrom: 0.3,         // the smallest size: proportions at their start (CLAUDE)
        growTo: 1.2,           // the biggest: a more arched back, longer arms and fingers, a wider maw (CLAUDE)
        vary: 0.07,            // each Mangler's own difference per trait, up to +-7% on the biggest, half that on the smallest (CLAUDE)
        ghoul: {
          skin: 0xd5dccd,        // pale, a touch of green (ref A; "slightly greenish hue")
          bone: 0xcdd4c4,        // limbs, jaws, ribs, fingers
          flesh: 0x7a1912,       // red in the seams, along the bones, the maw
          under: 0x8f3027,       // the belly and flanks
          spec: 0x9aa896, shine: 70 // glossy, wet
        }
      },
      // 2026-11-25 (Laurent): the Hybrid Chitin Piece, a piece of Mangler, dropped by astropods.js bioDrop() as well as the
      // Astropod-table roll every Astropod gets
      loot: { drop: 'hybridChitin', dropChance: 1 }, // every Mangler [CLAUDE, as the Centipede's Dark Chitin Piece]
      // 2026-11-28 (Laurent): "Make the animation of an exploding Mangler more obvious ... Maybe red blood goes everywhere".
      // The blast (src/gore-burst.js): a red flash, flesh chunks and plate shards, a red spray, and droplets that leave splats
      // on the floor, walls, props and ceiling within reach. Every number [CLAUDE]; x the Mangler's size where it says so.
      burst: {
        flesh: 0x7a1912, plate: 0xd5dccd,  // its own colours (look.ghoul flesh and skin)
        blood: 0x4e0503, bloodGlow: 0x120000, // droplets and splats; a faint glow so it reads in the dark
        chunks: { flesh: 46, plate: 18, speed: [2.5, 7], size: [0.035, 0.1], plateSize: [0.05, 0.12], life: 3.0 }, // m/s, m, s
        drops: 150, dropSpeed: [3, 9], dropSize: [0.012, 0.03], // droplets (each leaves a splat), m/s, m
        reach: 6,                          // m: the farthest a wall or prop is looked for (one ray per droplet, at the blast)
        gravity: 9.8, drag: 0.55, bounce: 0.25,
        mist: { count: 220, colour: 0x8a120c, size: 0.09, opacity: 0.85, speed: 4.5, life: 0.9 }, // a red spray hanging a moment
        flash: { colour: 0xff3a1e, size: 1.4, time: 0.16 }, // m across at the end, s
        pool: { count: 5, spread: 0.4, size: [0.2, 0.38] }, // blobs under it, m
        splat: { size: [1.5, 2.8], grow: 0.12, hold: 40, fade: 4, opacity: 0.88, shadeVar: 0.3 }, // x droplet size; s; s on the ground; s shrinking away
        keep: 8                            // bursts whose blood stays at once; the oldest goes first
      },
      // M2 (2026-11-22): the rules, rules/mangler.js (tests in tests/mangler.test.js). Brief v2.99 section 4, Manglers.
      rules: {
        enabled: true,         // M3: Manglers on this map (Registree "Manglers", per map, on by default) [FIXED: R1229, R1243]
        spawn: { share: 0.2, never: ['boss'], corridors: { rest: 0.1, names: ['corridor'] } }, // 1 in 5 Astropod spawns where the map has Manglers on, any size [FIXED: R1229];
                               // never one the boss launches [CLAUDE: R1229 default, accepted]
        // 2026-11-26 (Laurent): "Manglers should almost exclusively spawn in corridors". Still 1 in 5 of all spawns [FIXED: Laurent,
        // picked]; a Mangler spawn comes up on a corridor spot, or as a regular Astropod where it may go when no corridor spot is
        // allowed right then. rest: the share of Mangler spawns that may come up anywhere, as before [FIXED: Laurent, 1 in 10 picked].
        // A corridor: drawn as one (kind), room kind 'corridor', or a name with one of `names` in it (The RIG's Main and CQ Corridor)
        hearMul: 1.5,          // x every Astropod hearing range [FIXED: R1236 default]
        // Sight [FIXED: Laurent 2026-11-22, R1273 C]: Astropods are blind (D14); a Mangler sees a target only while it is lit
        // (its own light on, or standing in light), within range, with a clear line. Same for you and Pirates [CLAUDE].
        sight: { range: 18, needsLight: true },
        giveUp: false,         // never gives up a chase: no chaseMemory, no doorGiveUp, no burrowAfter while it has a target [FIXED: R1236]
        fearsFire: false,      // walks through fire (still burns) [FIXED: R1236]
        burrows: false,        // never burrows away: not when it can't reach anyone, not for a far-floor noise, not for a White Flare [FIXED: Laurent 2026-11-26]
        bite: { damage: 10, period: 1.5, penetration: 1 }, // flat at every size [FIXED: R1232]
        screech: { range: 15 },// m walking distance: every Mangler that can hear it comes to investigate, already aggressive [FIXED: R1237]
        buzz: {
          range: 20,           // m: carries this far, through closed doors too [FIXED: R1235]
          doorMuffle: true,    // a closed door muffles it (sound only, M4); the range for the scare stays 20 m [CLAUDE]
          idle: ['wander', 'search', 'investigate'], // regular Astropods in these states move out of range [CLAUDE: which states are "idle"]
          margin: 2            // m past the range it moves to [CLAUDE]
        },
        eat: {
          kinds: ['astropod', 'roach', 'leech', 'moth'], // [FIXED: R1234]; Tiny Astropods count as Astropods
          reach: 1.6,          // m (x size) above the surface it stands on: Moths within this are caught [CLAUDE]
          wades: ['shallow'],  // water it walks into after a Leech [FIXED: R1234]
          // M3 [CLAUDE]: "smaller" for other kinds by body length (m): a Mangler is bodyLen x its body scale (x1.0 = 2.0 m)
          bodyLen: 2.7, len: { roach: 0.45, leech: 0.9, moth: 0.35 },
          huntRange: 8,        // m: an idle Mangler goes for one it may eat this close (walking route needed)
          bite: 0.7            // m from its mouth to the creature to snap it up
        },
        // s, HP at 0 m, HP at the edge, m; not to Astropods, never chains [FIXED: R1233]. 2026-11-28 (Laurent): "deal less damage":
        // halved, centre 30 -> 15 and edge 5 -> 3 [CLAUDE numbers; swell and radius unchanged]
        blast: { swell: 0.3, centre: 15, edge: 3, radius: 3 },
        door: {
          hp: 40,              // one Mangler about 6 s [FIXED: R1238]
          hpShut: 160,         // Disabled or Blocked door [FIXED: R1238]
          damage: 10, period: 1.5, // a door hit is its bite: 6.7 HP/s, so 40 in 6 s, 160 in 24 s, four on 160 in 6 s [CLAUDE]
          hearShare: 0.5       // it hears its target through a closed door within this share of its own hearing range [CLAUDE: plan default]
        }
      }
    },
    size: {
      min: 0.3, max: 1.2,    // "wayy smaller, like 0.3x" [Laurent, 2026-11-10]; was 0.8 .. 1.2 ("max factor of x1.2 or x0.8")
      // ---- Tiny Astropods (s < tinyBelow) [Laurent, 2026-11-10]: "no armour and only a quarter of the life of a standard Astropod"
      tinyBelow: 0.8,        // smaller than this = tiny; also the bottom of the normal (lean) roll below
      // Step 1 of the roll: chance to be tiny, per kind of space [Laurent: about 20% overall, more in corridors, fewer in rooms].
      // Kinds not listed: never tiny. Numbers are Claude defaults tuned so the overall share over the real spawn mix is ~20%.
      tinyChance: { room: 0.15, corridor: 0.35, junction: 0.35 },
      // A tiny one rolls evenly in [min, tinyBelow) (no lean; Claude default)
      tinyHpFactor: 0.25,    // old rule (flat 25), used only if tinyHp is missing
      tinyHp: 15,            // tiny max HP, flat whatever their size [Laurent 2026-11-17, R462: 25 -> 15]
      // Max HP of non-tiny ones [Laurent 2026-11-17, R462: "Small should go from 60 HP to the Biggest having 120"]: straight line
      // between these [size, HP] points, held flat outside them (size 0.8 = 60, 1.0 = 90, 1.2 = 120). Replaces maxHp x size.
      hpBySize: [[0.8, 60], [1.2, 120]],
      // Step 2 (not tiny): how the roll leans in each kind of space: u = rand^k (lean small) or 1 - rand^k (lean big);
      // s = tinyBelow + (cap - tinyBelow) u.
      // "Smaller ones more likely in corridors, bigger ones in rooms" [Laurent]; k = 1.3 is a Claude default (1 = even); 1.6 made 42% of room Astropods Armour 2+.
      skew: { room: { lean: 'big', k: 1.3 }, corridor: { lean: 'small', k: 1.3 }, junction: { lean: 'small', k: 1.3 } },
      // Corridors (kind 'corridor' only, not the junction) spawn only sizes up to this; the small lean applies inside
      // [min, corridorMax]. R62 [Laurent: "only smaller Astropods in corridors... increase the threshold until the issue
      // (wall-to-wall swaps in 3 m corridors) is minimized"]. Chasers of any size can still walk in.
      // Measured 2026-11-10: the swap rate does not drop with size (about 0.6 to 1.0 per pod-minute from 0.8 to 1.2),
      // so 1.0 (no bigger than normal) is a provisional value waiting for Laurent's call.
      corridorMax: 1.0,
      speedAtMin: 2.4,       // speed x this at the smallest size (0.3)... [Laurent: m = 1 - 2(s - 1): x1.4 at 0.8, x2.4 at 0.3]
      speedMulCap: 1.4,      // R70: never faster than x1.4 (chase 7.0 m/s, just above the 6.5 sprint) [Laurent: "just above the sprint speed"]
      speedAtMax: 0.6,       // ...and x this at the largest (linear through 1 at s = 1). Applies to chase, investigate,
                             // wander speed, turn rate and prop climbing. A 0.8 chaser runs 7 m/s (faster than sprint 6.5), a 0.3 one 12 m/s
      // Colour [Laurent R71]: "Tiny ones should be white, then the smaller ones should be cream coloured, and the big ones darker"
      colourShift: 0.35,     // big ones: how far toward black at 1.2 (0 at s = 1)
      smallColour: 0xf2e4bf, // cream, for 0.8 up to (not including) 1.0 (Claude pick)
      smallColourAmount: [0.35, 0.7], // how far toward cream just under 1.0 / at 0.8, so every smaller one reads cream
      tinyColour: 0xffffff,  // white, for every tiny one
      tinyColourAmount: 0.85,// how far toward white (under 1 keeps a little shading between body parts)
      // Body Armour Level by size [Laurent: 0 smallest to 3 biggest, most still 1]: [from size, level]. Tiny ones: 0.
      armourAt: [[0, 0], [0.84, 1], [1.15, 2]], // non-tiny: rooms ~8/72/20 %; corridors ~29/71/0 % with corridorMax 1.0. 2026-11-26 (Laurent): max Armour 2 (was [1.185, 3])
      // Head Armour Level [Laurent, 2026-11-10: "the bigger Astropod (bigger than 1x) have level 1 Armour on their head"]:
      // level when s is strictly above `above`, otherwise armour.head (0). Tiny ones: 0.
      headArmour: { above: 1.0, level: 1 },
      // Size over the run [Laurent, 2026-11-11: "smaller Astropods more likely early, then the odds for bigger ones
      // increase progressively"]. Linear from the run start to fullAt s, then held. Numbers are Claude defaults (D-log).
      // tinyMul: tinyChance x this (start, end). lean: the non-tiny roll's u becomes u^lean (above 1 = smaller, below 1 = bigger).
      // fullAt 600 s matches the spawn ramp reaching its fastest rate (about 10 min). Debug spawns (no run time) skip it.
      timeRamp: { fullAt: 600, tinyMul: [1.6, 0.5], lean: [3.0, 0.6] }
    },
    // Bio-class drop when slain [Laurent: about 20%, more and better from bigger ones, less and low rarity from smaller ones]
    bio: {
      chance: [0.10, 0.20, 0.30], // drop chance at 0.8 (smallest non-tiny), at s = 1, at the largest (linear in between)
      tinyChance: 0,         // tiny ones (s < size.tinyBelow) never drop Bio [Laurent, 2026-11-10]
      tilt: 2,               // rarity weight x tilt^(rank x size), rank 0 = Common .. 4 = Prime; size -1 smallest .. +1 largest
      lowOnlyBelow: 0.9,     // smaller than this: only these rarities can drop...
      lowRarities: ['common', 'uncommon'],
      // 2026-11-17 (Laurent): "The more other Astropods an Astropod eats, the bigger the odds of it dropping loot, and the better
      // odds that loot is higher rarity." Per Astropod eaten [CLAUDE numbers, R484 default]: drop chance + chancePerEat (no cap
      // past 1), rarity lean + leanPerEat (1 = the whole step from size 1.0 to 1.2); one that has eaten is no longer held to
      // lowRarities (R485). Tiny ones never eat and never drop (R485).
      eat: { chancePerEat: 0.10, chanceMax: 1, leanPerEat: 0.25, liftsLowOnly: true },
      // ...Rarity starts from the table of the sector where it died (normal-container table). Spaces not listed are Common.
      spaceSector: { roomD: 'storage' }
    },
    // ---- Astropods eat smaller Astropods (2026-11-17, Laurent, R478 to R486). Rule in rules/podsize.js (canEat) ----
    // "Big Astropods will eat smaller Astropods whenever they meet on the map (2x bigger than)... kill the smaller one in one hit
    // and proceed to do a small eating animation alongside a crunching sound." Tiny ones never eat (R485).
    eat: {
      on: true,
      ratio: 2,              // the eater is at least this many times the other's size [Laurent: "2x bigger than"]
      touchMargin: 0.1,      // m added to the two bodies' radii for "meet" (bodies touching, any surface) [CLAUDE]
      time: 1.6,             // s of the eating animation; it stands over the body, then the body is gone (no corpse, no drop) [CLAUDE]
      crunchEvery: 0.45,     // s between crunch sounds while eating [CLAUDE]
      crunchRange: 18,       // m: the player hears the crunch fade to silent this far away (player only, R482) [CLAUDE]
      // 2026-11-20 [FIXED: Laurent]: Astropods eat Egg Clusters (CONFIG.eggClusters) like smaller Astropods, without bursting
      // them; each counts as one Astropod eaten for the Bio drop odds (R484). Any Astropod that may eat (not tiny, R485) [CLAUDE].
      eggs: { on: true, reach: 0.25 }, // reach: m from a body circle or the mouth to the cluster's centre, on top of the body radius [CLAUDE]
      // Busy while eating (R480 default): it ignores sounds and brushes; being hit (or fire, a shove, a stun) breaks it off.
      // R478 (Laurent): "big ones could go looking for smalls, finding them by sound". An idle one (wandering or searching,
      // never one after you or a Pirate) hears the legs of a moving Astropod it could eat and goes to it [CLAUDE numbers].
      hunt: {
        on: true,
        hearRange: 8,        // m walking distance (closed doors block it): half the 16 m the player hears legs from
        recheck: 0.5         // s between listens (also how often it updates where the prey is)
      }
    },
    // ---- Walls and ceilings (Laurent: "spawn and crawl on walls", "climb up obstacles with ease"; walls AND ceilings,
    // any time, bite from the wall). Geometry in rules/surface.js. Numbers marked (x size) scale with the size factor s.
    // Going round obstacles (2026-11-12, Laurent: "go around it, so they don't get stuck on columns"): free-standing blockers they
    // can't climb over (pillars, tall crates) are walked around by heading for the shortest corner. Numbers CLAUDE.
    avoid: {
      maxSize: 4,            // m: a blocker longer than this on a side counts as a wall (left to routes and sliding)
      margin: 0.1,           // m: kept clear of the obstacle on top of the body radius
      cornerPad: 0.15,       // m: how far past the obstacle's corner it aims
      reach: 0.3             // m (x size): this close to a corner counts as reached
    },
    surfaces: {
      speedMul: 1.0,         // speed on walls and ceilings, x the floor speed (Claude default: same as the floor)
      transTime: 0.3,        // s to turn round a floor/wall/ceiling edge; it doesn't move meanwhile
      climbDist: 1.5,        // m (x size): how close to a wall its centre gets before it turns onto it (and how far out it lands)
      wallMinY: 0.75,        // m (x size): closest a body on a wall comes to the floor (or what it stands on) and to the ceiling
      wallEndMargin: 1.3,    // m (x size): closest a body on a wall comes to a corner or a door frame
      standoff: 0.02,        // m between the wall face and the body's belly
      climbMax: 2.5,         // m: props and containers up to this tall are climbed over; taller ones (pillars), walls and doors are walked around
      climbRate: 6,          // m/s going up the side of a prop (x the size speed factor)
      fallRate: 8,           // m/s coming down off a prop
      groundProbe: 1.0,      // m (x size) in front of and behind the centre where it feels the height of what it's on (tilts the body)
      nearFloorY: 1.0,       // m: only Astropods lower than this block the player, push each other on the floor, burn in floor fires or get smashed
      mouthUp: 0.3,          // m (x size): the mouth sits this far above the belly (the bite reaches from any surface)
      // Idle wandering: chance that the next wander target is on the floor, a wall or the ceiling
      wander: { floor: 0.5, wall: 0.3, ceiling: 0.2 },
      // Chasing and investigating ("any time"): on each new leg (start of a chase or investigation, or entering a
      // new space) it takes a wall or ceiling route with this chance; otherwise it stays on the surface it's on
      routeChance: 0.35,
      routeCeilingShare: 0.5,// of those, the share that go over the ceiling (the rest run along the wall nearest the player)
      wallBiteY: 1.0,        // m: height a chaser on a wall aims its body at, beside the player
      wallBiteDist: 1.0,     // m: a wall route stays on the wall only if the player is this close to it; otherwise it comes down
      dropRange: 1.5,        // m: a chaser on the ceiling drops when its centre is this close (on the plan) to the player
      dropGravity: 13,       // m/s^2 while dropping (same as the player's)
      dropFlipTime: 0.35,    // s to turn right side up while falling
      dropRecover: 0.4,      // s on the floor after landing before it moves or bites again
      // Landing sound after a ceiling drop (R60 [Laurent]: warn the player). Not heard by Astropods.
      // Volume = dropLandVolume x (1 - distance / dropLandRange), plan distance to the player, like the skitter sounds
      dropLandVolume: 1.0,   // x the placeholder thud + scrape's own loudness (1 = about as loud as a door closing)
      dropLandRange: 30      // m: fades to silent this far away (bigger than any room, so it's clear anywhere in the room)
    }
  },

  // ---- Lingering fire (Torch, Furnace patches) [Laurent, 2026-11-11]: fire on walls too, a fire model and animation
  // ---- Napalm spray (2026-11-28, Laurent: "see the fire coming out of its muzzle when the trigger is pulled, like a spray of
  // napalm"): the Furnace's flame drawn as burning blobs flying out of the nozzle (src/anim/napalm-fx.js). Weapons with
  // napalm: true in CONFIG.weapons draw it instead of the see-through cone; the damage is still the cone. [CLAUDE: every number]
  napalm: {
    maxBlobs: 260, maxSmoke: 120, texSize: 16, // pools; px per sprite texture (crisp pixels)
    rate: 110,            // blobs per second out of the nozzle (the first moment of a burst: twice as many, 1.6x as wide)
    speed: 18,            // m/s a blob leaves at (x its kind's speed range); about 0.8 s to the cone's 12 m with drag
    spread: 7,            // degrees off the aim line (half angle; most blobs near the middle); the damage cone is 30 full
    nozzleJitter: 0.016,  // s: each frame's blobs are spread along this much of their first flight, so the stream has no gaps
    emberShare: 0.25,     // share of blobs that also throw an ember
    // per kind: speed [min, max] x speed, life s [min, max], size m [at the nozzle, at the end], gravity m/s2, drag /s
    blob:  { speed: [0.75, 1.05], life: [0.55, 0.8], size: [0.06, 1.3], gravity: 4.5, drag: 1.1, alpha: 0.4, grow: 1.6, churn: 2.5, swell: [3.0, 0.45] }, // grow: size follows u^grow (swells late); churn: m/s2 of random roll (billowing); swell: [m, share] in flight it reaches this share of its full size over the first m, so the stream reads as a rope
    ember: { speed: [0.6, 1.2], life: [0.6, 1.1], size: [0.035, 0.05], gravity: 7, drag: 0.6 },
    drip:  { speed: [0.8, 1.6], life: [0.5, 0.8], size: [0.05, 0.16], gravity: 9.8, drag: 0.5, after: 0.45, rate: 22 }, // after: s the nozzle dribbles after letting go; rate: drops/s
    splash: { cling: 0.9, grow: 1.35, sag: 0.12, smoke: 0.35 }, // a blob that meets a wall or the floor: s it keeps burning, size x, m/s it slides down a wall, chance of smoke
    // colour over a blob's life: [u, colour, alpha], u 0 at the nozzle .. 1 gone
    colours: [[0, 0xffe6a0, 1.0], [0.08, 0xffa83a, 1.0], [0.3, 0xf2661a, 0.95], [0.6, 0xb8300c, 0.75], [0.85, 0x581206, 0.45], [1, 0x200402, 0]],
    smoke: { life: 1.5, rise: 0.9, drift: 0.5, drag: 1.4, alpha: 0.5, dark: 0x120e0c, grey: 0x4a4744,
             fromBlob: 0.18, blobSize: 1.3,                                  // share of burnt-out blobs that leave dark smoke; its size x the blob's
             afterHeat: 2.5, nozzleRate: 14, nozzleSize: 0.12, nozzleLife: 1.2, nozzleRise: 0.35 }, // after a burst: s of nozzle smoke at full heat
    lightFull: 40,        // blobs (weighted by how fresh) for the full flame light; the light rides the middle of the stream
    lightAlong: 1.0,      // the eye light moves to the stream's middle while it burns (1), or stays at the gun (0)
    lightIntensity: 1.3, lightColour: 0xff7a28, lightDistance: 14 // the flame light at full
  },

  // (src/models/fire.js), must not hide too much, and every enemy is afraid of it. Numbers are Claude defaults (D-log).
  fire: {
    flareFloorY: 0.04,       // m: a flare shot at the floor sticks this high (2026-11-12, Laurent: flares stick to the floor; height CLAUDE)
    flareWaterY: 0.3,        // m: a flare lower than this over a puddle goes out (2026-11-12, water kills flares; height CLAUDE)
    flareLights: 4,          // stuck flares at once (the oldest goes out past this); each has a light from a fixed pool made at load, so a flare never changes the scene's light count (2026-11-26 performance part 9: a new light rebuilt every shader in sight)
    option: 'C',             // FireModel option: C fluid fire (2026-11-26, Laurent: "much more like a fluid fire than candle flames"); before: B faceted flames (R186), A flame tongues; all three kept in fire.js
    maxPatches: 60,          // floor + wall patches alive at once (oldest goes first)
    wallRadius: 0.8,         // wall patch radius = the weapon's patchRadius x this
    wallMinY: 0.25,          // m: a flame hitting a wall lower than this burns the floor at its foot instead
    wallMaxY: 2.9,           // m: highest a wall patch's top reaches (under the ceiling)
    burnMargin: 0.4,         // m added to a patch's radius for burning (and fear)
    nearFade: 0.35,          // fire drawn at this strength when the eye is inside it...
    nearFadeRange: 1.6,      // ...rising to full strength at this many patch radii away
    // Fear of fire: an Astropod touching a fire area turns and moves away from it until it is clear, then keeps
    // going for fearExtra s so it doesn't step straight back in; then it carries on with what it was doing
    fear: { margin: 0.5, extra: 0.35, speedMul: 1.15, push: 2.0 },
    // 2026-11-12 [Laurent: "Fire on the ground should damage the player if player steps in it"]. Floor patches only, feet on
    // the floor (not on a prop top above it). The strongest patch counts (they don't add up), like for Astropods.
    // playerShare: the player takes this share of the patch's patchDps (Torch 20 -> 10 HP/s, Furnace 25 -> 12.5) [CLAUDE]
    // playerMargin: m added to the patch radius for the player's feet [CLAUDE]; maxFeetY: m, feet higher than this don't burn
    playerShare: 0.5, playerMargin: 0.1, maxFeetY: 0.3
  },
  // Fuel Can spills (2026-11-23, Laurent R1361: "Fuel Can spills gas when shot, gas ignites when fire or a thrown cigarette touches it.
  // The spilled gas looks like a black water puddle"). rules/fuel-spill.js, fuel-spill.js. Every number [CLAUDE] until tried.
  fuelSpill: {
    on: true,
    types: ['fuelCan'],      // prop types that spill when a shot hits them (or an AP round passes through)
    items: ['upgrade:fuelCanister'], // 2026-11-25 (Laurent): items lying on the floor that spill when shot (once: it.leaked), the same puddle
    startRadius: 0.15,       // m: the puddle the moment it is shot...
    radius: 1.6,             // ...spreading to this (m) round the can's foot...
    spreadTime: 2.5,         // ...in this many s; it can be lit while it spreads
    sparkY: 0.35,            // m: a lit cigarette butt or a flare this close above the floor, over the puddle, lights it
    flares: true,            // a burning flare (stuck on the floor or flying low) lights it too
    burnTime: 10,            // s: the whole puddle burns this long, then it is gone (burnt off)
    patchRadius: 0.9,        // m: the fire patches laid over the puddle (one in the middle, rings to the edge)...
    patchGap: 0.9,           // ...this far apart
    patchDps: 20,            // HP/s to creatures in it, like Torch fire (the player takes CONFIG.fire.playerShare of it)
    look: { colour: 0x050505, specular: 0x8a8f94, shininess: 140, opacity: 0.92, y: 0.014 }, // black water: the water puddle's look, darker
    noise: 8                 // m: Astropods hear the whump of it catching
  },
  // 2026-11-26 (Laurent): overgrown planters catch fire; burnt, their foliage is the dead planter's (dry stems), and a world flag
  // keeps that planter dead on every later raid of that map (flag id 'planterBurnt:<map file>:<prop id>'). Rules:
  // rules/planter-fire.js. Runtime: planter-fire.js. All numbers [CLAUDE] unless noted.
  planterFire: {
    on: true,
    types: ['planterOvergrown'], // prop types that burn [FIXED: Laurent, the overgrown planter]
    reach: 0.15,             // m: a fire patch whose edge comes this close to the planter's footprint is touching it
    catchTime: 0.6,          // s of fire touching it before it catches (a short Torch burst does it; a patch brushing past does not)
    burnTime: 9,             // s: it burns this long (fire on its sides and top)...
    turnAt: 0.45,            // ...and its foliage turns dead this far through the burn (share of burnTime)
    patchRadius: 0.55,       // m: the fire patches on its long sides, one every patchGap m
    patchGap: 1.0,
    patchDps: 20,            // HP/s, like Torch fire (the player takes CONFIG.fire.playerShare of it)
    patchY: 0.8,             // share of the planter's height where the side patches sit
    noise: 8                 // m: Astropods hear it catch (the Fuel Can's whump sound)
  },

  // Spawn ramp (D1): first spawn at 30 s, then every 40 s; the interval shrinks 15% per minute to 8 s
  // ---- Intensity Director (R356, milestone D1: phases only, no levers yet). All numbers are [CLAUDE] placeholders except where noted. ----
  director: {
    enabled: true,            // ?director=off in the address runs the plain spawn ramp for comparison
    firstBuildUp: [60, 120],  // s: the first Peak comes 1 to 2 minutes in [FIXED: R356]
    buildUp: [60, 120],       // s, later Build-ups (plan)
    release: { start: [30, 60], end: [15, 25] },   // s: breathers shrink over the run (plan)
    silence: { start: [20, 45], end: [10, 20] },
    shrinkOver: 1200,         // s of run time over which the breathers reach their end range [CLAUDE]
    peakCalm: 10,             // s with nothing chasing before a Peak ends [FIXED: R356]
    peakCap: 90,              // s: a Peak never lasts longer [FIXED: R356]
    tension: { decay: 25, damageFull: 0.5, wDamage: 0.5, wHp: 0.3, wChase: 0.3, cutShort: 0.85 }, // [CLAUDE] damage fades over 25 s (plan); damageFull = share of max HP lost recently that counts as full; cutShort = Tension that ends a Peak early
    stakes: { value: { common: 1, uncommon: 2, rare: 4, epic: 8, prime: 16, unique: 4 }, perMinute: 1, perMetre: 0.05, heatMul: 0.1, full: 40 }, // value by rarity [FIXED: R356]; the rest [CLAUDE]; full = raw Stakes that reads as 1.0
    heat: { perMetre: 0.1, decay: 0.5, forceAt: 20, forceDelay: 5 }, // [CLAUDE, plan defaults] Heat per noise = radius x 0.1; points a second lost; sustained noise past forceAt brings the Peak in forceDelay s
    levers: {                 // D3, Astropods (all [CLAUDE] placeholders)
      spawnScale: { buildup: 1.3, peak: 0.5, release: null, silence: null, extraction: 0.5 }, // x the ramp's interval; null = spawns paused (Astropods alive keep hunting)
      minGap: 3,              // s after a phase begins before its first spawn can come
      pull: { every: 7, stakesCut: 0.5, twoAt: 0.35, threeAt: 0.75, huntShare: 0.5 }, // a Peak pulls one wandering Astropod toward you every 7 s (down to 3.5 s at full Stakes and Heat), two when pushed past 0.35, three past 0.75
                              // 2026-11-27 (Laurent: "Intensity director should create actual intensity, with more confrontations with pirates and predatory astropods"):
                              // was every 10 s, two past 0.6, never three. Only predatory ones are pulled now (a timid Tiny or Small one never is), and huntShare of
                              // the pulled ones come straight for where you are (as if they heard you) instead of walking to a spot out of sight near you [CLAUDE numbers]
      pullReach: 40,          // m of walking: pulled Astropods aim for spots this near you, out of sight
      nearBias: { walk: 30, target: 0.55 } // big floors (R357, "bias spawns nearer"): top the share of spawns within a 30 m walk of you up to 55% (the cycle 1 ship is about 57% by itself)
    },
    // Raid types (R360, Laurent): one is rolled for each run (seeded, so ?seed=N replays it; ?raid=<id> forces one).
    // weight = how often (percent). astro = x the Astropod spawn RATE (the interval is divided by it), on top of the phase scale, so a
    // Quiet Peak is still quieter than a normal Peak. pirates = x the Pirate spawn rate (0 = no Pirates at all). pirateFirst = x the time
    // of the first Pirate (pirateFirstAt [min, max] s: the first Pirates come inside that window of the raid instead, R361: Raid Party and Hot Zone). The multipliers are all [CLAUDE] placeholders to tune; the percentages and the descriptions are Laurent's.
    raidTypes: {
      infestation: { name: 'Infestation',   weight: 20, astro: 2.0, pirates: 0,   pirateFirst: 1 },    // only Astropods, more of them
      normal:      { name: 'Normal',        weight: 30, astro: 1.0, pirates: 1,   pirateFirst: 1 },
      raidParty:   { name: 'Raid Party',    weight: 20, astro: 0.6, pirates: 2.0, pirateFirstAt: [5, 30] },  // fewer Astropods, Pirates earlier and more often
      quiet:       { name: 'Quiet',         weight: 10, astro: 0.5, pirates: 0.5, pirateFirst: 1.5 },  // less of everything, even in Peaks
      hotZone:     { name: 'Hot Zone',      weight: 10, astro: 1.5, pirates: 1.5, pirateFirstAt: [5, 30] },  // more of everything, sooner
      surprise:    { name: 'Surprise Raid', weight: 10, astro: 0.5, pirates: 0.5, pirateFirst: 1.5, surprise: true } // Quiet numbers; sometimes swings to the Hot Zone's
    },
    surprise: { every: [240, 300], chance: 0.5 }, // Surprise Raid: every 4 to 5 minutes a roll; on a hit the Hot Zone numbers apply to the end of the raid and no more rolls are made (R361, Laurent) [CLAUDE: the chance]
    extraction: {             // D4 (R360), the extraction countdown [FIXED: R356 section 6 and 7] ; reach and intensity numbers [CLAUDE]
      countdown: 30,          // s from calling extraction to the green light [FIXED]
      window: 10,             // s the door stays green; a hold begun inside it finishes [FIXED]
      alarmEvery: 5,          // s between alarm blasts (each one is heard by everything in reach, through closed doors) [CLAUDE]
      alarmReach: [25, 70],   // m of walking the alarm is heard at Stakes 0 and Stakes 1 (doors ignored) [CLAUDE; "scales with Stakes", R356]
      emptyIntensity: 0.5     // empty-handed: the Extraction peak is half as strong (spawn interval x2, pulls half as often, one at a time) [CLAUDE; "lower intensity", R356]
    },
    // 2026-11-27 (Laurent: "Intensity director should create actual intensity, with more confrontations with pirates and predatory astropods").
    // D8, the confrontation levers (rules/director.js confrontPlan, pirates.js tip). All [CLAUDE] numbers; on: false plays as before.
    // tips: every `every` s (rolled each time) of these phases, the director tips off up to `count` Pirates within `reach` m of walking from you:
    //   each hears where you are as a noise (`fill` of its alert meter at once), so it comes to look (a Hunter hunts). Pulled types are tipped
    //   first, then the ones with no steering; a type the phase pushes away never is, nor a calm Mercenary, a Pirate already after you, in a truce
    //   or fleeing. firstIn: s after the phase begins before its first tip. More at high Stakes: count + 1 from Stakes `moreAt`.
    // spawnRate: x how fast the time to the next Pirate batch runs down, per phase (2 = twice as fast; 0.5 = half as fast).
    // peakBatch: when a Peak or the Extraction peak begins with no Pirate within `ifNoneWithin` m of walking and the next batch is further off
    //   than `inMax` s, the next batch comes in `in` s (after the raid's first batch only).
    confront: {
      on: true,
      tips: {
        buildup:    { every: [35, 55], count: 1, fill: 0.45 },  // a Seeker (pulled in a Build-up) or a neutral type comes looking
        peak:       { every: [14, 24], count: 2, fill: 0.8 },
        extraction: { every: [10, 18], count: 2, fill: 0.9 }
      },
      reach: 400, firstIn: 4, moreAt: 0.6,   // reach: Asclepius walks run to 700 m+ (its Pirates were mostly 250 to 750 m from you in a test run)
      spawnRate: { buildup: 1.25, peak: 2.5, release: 0.6, silence: 0.6, extraction: 2.5 },
      peakBatch: { in: [8, 20], inMax: 45, ifNoneWithin: 60, near: 90 } // near: that batch spawns within this many m of walking from you
                                                                       // when it can (still out of sight and 12 m+ away, the spawn rules)
    },
    // 2026-11-28 (Laurent: "The Intensity Director shouldn't have Pirates spawn in rooms the player has cleared"): a room you have walked
    // into this raid is cleared; no Pirate batch spawns in it after that (they can still walk in). kinds: the space kinds that count
    // (corridors and junctions stay open, so Pirates can still come up behind you through the halls) [CLAUDE: cleared = entered, rooms only]
    // forget (2026-11-28, Laurent: "after 5 minutes, a cleared room can spawn pirates again unless recleared"): s after you were last in it;
    // walking into it again clears it again and restarts the time
    cleared: { on: true, kinds: ['room'], forget: 300 },
    pirates: {                // D5 (R356): the Pirate levers. The director never picks a type to spawn; it steers by pathing only: when a Pirate chooses where to walk,
                              // a pulled type picks a spot near you (out of sight, 10 m+), a pushed type a spot far from you. All [CLAUDE] placeholders except the fit (R356: Rat = Silence,
                              // Seeker = Build-up, Bandit and Hunter = Peak, Raider group = Extraction peak or a high-Stakes Peak at random).
      steer: {
        buildup:    { pull: ['seeker'],           push: ['bandit', 'hunter'] },
        peak:       { pull: ['bandit', 'hunter'], push: ['rat', 'seeker'] },
        release:    { pull: [],                   push: ['bandit', 'hunter', 'seeker', 'raider'] },   // the breather: they drift away from you
        silence:    { pull: ['rat'],              push: ['bandit', 'hunter', 'seeker', 'raider'] },
        extraction: { pull: ['bandit', 'hunter'], push: ['rat', 'seeker'] }
      },
      raiderPull: { extraction: 0.5, peak: 0.3, stakesFrom: 0.6 } // chance the Raider group is pulled for this Extraction peak; for a Peak (only when Stakes are at least stakesFrom)
    },
    atmosphere: {             // D6 (R356): all [CLAUDE] placeholders; the sounds are existing cues only, Laurent picks any new ones by ear
      mood: { buildup: 1.0, peak: 1.25, release: 0.8, silence: 0.55, extraction: 1.3 }, // x CONFIG.audio.ambience.level, eased in over moodFade s: the bed swells in Peaks, thins in the silence
      moodFade: 3,
      lamps: { first: 120, every: [100, 180], faultyShare: 0.7, minDistance: 8, max: 4, retry: 5 }, // a lit lamp out of your sight goes faulty (crackling) or off, first at 120 s, then every 100 to 180 s, at most 4 a run; the Fusebox stays the only full blackout
      falseAlarm: { every: [45, 90], phases: ['buildup', 'release', 'silence'], minWalk: 25, range: 45, retry: 5, // a far-off sound from a space out of sight and 25 m+ of walking away; it lures nothing, it is only heard
        // 2026-11-26 (Laurent: "allow and encourage" Pirate drops, furniture kicks and Astropod noises in the distance in low intensity moments):
        // release added to the phases, and everyMul shortens the gap per phase (x the `every` range; 1 or missing = as before) [CLAUDE numbers]
        everyMul: { buildup: 0.7, release: 0.8, silence: 0.5 },
        cues: { skitter: 1, door: 1, gunshot: 1,       // gunshots only count once a Pirate is alive (R356)
          drop: 2, kick: 2,                            // a Pirate dropping something (Sfx.clatter) and kicking furniture (Sfx.bump): the Pirates' own "nearby" sounds
          rattle: 1.5, hiss: 1, podLand: 1 },          // Astropods: the rattle (Sfx.click), the attack hiss, a drop from the ceiling (weights [CLAUDE])
        pirateCues: ['gunshot', 'drop', 'kick'],       // these only play once a Pirate is alive in the raid (as the gunshot, R356)
        farFloor: 0.25 }                               // the rattle and hiss: never quieter than this share of their volume, so the far ones are still heard [CLAUDE]
    },
    peakMin: 40               // s: a Peak lasts at least this long (D1 placeholder, so it does not end the moment it starts; D3 replaces it) [CLAUDE]
                              // 2026-11-27 (D8): 20 -> 40, so the Astropods and Pirates it sends have time to arrive; a Pirate that has you spotted now counts as chasing you
  },

  spawn: {
    firstAt: 30,             // s into the run
    baseInterval: 40,        // s
    shrinkPerMinute: 0.15,   // interval × (1 - 0.15) for every full minute of the run
    minInterval: 8,          // s
    maxAlive: 25,            // was 10 [FIXED cycle 1]; Laurent set 25 on 2026-11-14 (R359). Per floor on two-floor maps [FIXED: R634, 2026-11-17]
    minDistance: 10,         // m from the player [FIXED]
    outOfSight: true,        // never spawn where the player can see (asked as R17)
    lootMinDistance: 15,     // m while looting [FIXED: R4 c, changed to 15 by Laurent 2026-11-14, R356]
    lootGrace: 5,            // s after closing a container that the looting rule still applies [FIXED: R4 c, length CLAUDE]
    spaceKinds: ['room', 'corridor', 'junction'], // "can spawn in any room" [FIXED] + "can spawn in corridors" (Laurent); never the airlock
    retryDelay: 1,           // s between tries when no spot is allowed right now
    sightRange: 42,          // m: past this the fog hides everything (counts as out of sight)
    surfaceShare: 0.3,       // share of spawns that emerge on a wall or the ceiling instead of the floor (Claude default)
    ceilingShare: 0.5,       // of those, the share on the ceiling (the rest on a wall)
    wallY: 2.0               // m: height of a wall spawn (kept clear of the floor and ceiling)
  },

  extract: {
    holdTime: 1.2,           // s holding E / A at the exit door (D15)
    // 2026-11-16 extraction window (Laurent): "after 60 minutes, the airlock exfil closes and the player's screen goes black,
    // considered a game over, as if the player died". Run time = the HUD clock (paused time doesn't count).
    windowMinutes: 60,       // [FIXED: Laurent] minutes of run time before the airlock closes for good
    blackoutTime: 3.0,       // s the screen takes to fade to black before the game-over screen [CLAUDE]
    warnMinutes: 5,          // [FIXED: Laurent R395] a warning this many minutes before the airlock closes
    warnToast: 5             // s the warning stays on screen; one airlock alarm blast plays with it and the HUD clock turns red to the end [CLAUDE]
    // R395: the airlock never closes during an extraction countdown or green window; it closes once that is over (if you didn't get out)
  },

  // 2026-11-20 Airlock Sets (Laurent, R901 to R911; rules/airlocks.js, airlock-sets-plan.md). Every door to outside the map is
  // an airlock, tagged Set A or Set B in BluuPrints. A run starts at a random airlock of Set A (or of either set when the map
  // rule spawnEitherSet is on) [FIXED]; you extract only through the other set [FIXED]. Came-in set red, open set yellow,
  // green once the called airlock opens after the countdown [FIXED: R905]. Maps with no set tags play as before.
  // 2026-11-27 (Laurent: "Have the player spawn on the Rig the first raid looking at the map on the wall"): a save's first raid on
  // a map listed here starts at that airlock, turned to face that map sign (by map file name). Only raids from the HUB with a
  // save; the save remembers it (save.signStarts) from the moment the raid starts. ?firstraid in the address forces it (tests).
  firstRaidSign: { 'test-map': { airlock: 'd29', sign: 'mapsign-1' } },
  airlocks: {
    spawnInset: 2.2,         // m inside the outer airlock door where the player spawns, facing in [CLAUDE: as the old airlock start]
    sealedPrompt: 'Airlock sealed', // prompt at an airlock of the set you came in by [CLAUDE placeholder]
    elsewherePrompt: 'Extraction called at another airlock' // prompt at an open airlock while another one counts down (R907) [CLAUDE placeholder]
  },

  // ---- Milestone 4: loot (tables from agents/A5-loot-r1.md, accepted Rounds 7 to 10) ----
  // Roll order: item count (container) -> category (sector table) -> rarity (rarity table, only the
  // rarities that category comes in, re-weighted) -> item. Percentages; each table adds up to 100.
  loot: {
    revealInterval: 1.0,     // s between revealed items while a container is open [FIXED: "about a second"]
    dropDistance: 1.1,       // m in front of the player where a discarded item lands (R39)
    // 2026-11-19 (Laurent: "Reduce the range that a player can interact with free loot and containers, make it so a player
    // needs to be very close and loot right at whatever they want to loot"): floor items and containers need you close AND
    // aiming at them. Doors, the fusebox and elevators keep CONFIG.player.interactRange. Numbers [CLAUDE].
    dropReach: 1.25,         // m (flat) from you to a floor item you can pick up with F (was 1.8; a dropped item lands 1.1 m out)
    lookAngle: 12,           // degrees: the view must point within this of a floor item to pick it up (was 20, and the closest
                             // item in front of you counted without aiming at it: now aiming is needed)
    containerReach: 1.0,     // m (flat) from you to the closest point of a container (was CONFIG.player.interactRange, 2.5)
    containerAim: 0.06,      // m: the view ray must hit the container's box, grown by this on every side
    // The faint amber glow on the floor item or container whose F prompt is up (aim-glow.js) [CLAUDE numbers]
    // base: glow over the whole surface; rim: added toward the outline (power: how tight to the edge); grow: m the shell sits
    // off the surface; breathe: how much the glow dims and comes back (0 = steady), breatheRate: breaths a second
    // item: x strength on a floor item (small, so it needs more to show than a locker)
    aimGlow: { on: true, colour: '#f0b43c', base: 0.07, rim: 0.4, power: 2.2, grow: 0.004, breathe: 0.35, breatheRate: 0.6, item: 2.0 },
    dropCell: 0.22,          // m per grid cell: a dropped item is a box in its rarity colour, w x h cells -> w x h x 0.22 m
    dropHeight: 0.1,         // m, box height for a 1-cell-thick item...
    dropHeightPerCell: 0.06, // ...plus this per cell of its smaller side (a 2x2 is taller than a 1x2)
    rarities: ['common', 'uncommon', 'rare', 'epic', 'prime'],
    rarityColour: { common: '#9a9a9a', uncommon: '#3f7fd8', rare: '#9a4fd8', epic: '#d0453a', prime: '#e0b030', unique: '#3fbf5a', quest: '#3fbf5a' }, // quest: quest items; 2026-11-23 (Laurent, R1412): green (the same green as keys [CLAUDE]; was a pale paper placeholder)
    // 2026-11-23 (Laurent): chance a container (Free loot too) holds nothing this run, except the types in emptyExcept (Safes, Stashes, Vaultboxes).
    // Quest items and keys are never emptied. 0 turns it off
    emptyChance: 1 / 3,
    // 2026-11-28 (Laurent): unique loot rules for single containers, keyed '<map file>:<container id>' (rules/loot.js lucky). Each run, with
    // `chance`, the container holds one extra item: one of the named items of `cat` at `rarities`, each item equally likely [CLAUDE: the
    // split, and that it is added on top of the usual roll and kept on an empty run]. The RIG: the lone drum in the Work Bay's east corner.
    luckyContainers: { 'test-map:fxc-s7-1': { chance: 0.01, cat: 'upgrade', rarities: ['epic', 'prime'] } },
    emptyExcept: ['safe', 'blackSafe', 'stash', 'rogueStash', 'vaultbox'],
    containers: {            // working names (A5 table 2) [FIXED: R29]
      locker: { name: 'SMALL LOCKER', min: 1, max: 3, big: false },
      crate:  { name: 'CRATE',        min: 2, max: 4, big: false },
      bigBox: { name: 'BIG LOOT BOX', min: 4, max: 6, big: true },
      // 2026-11-12 (Laurent, container types; every number here is a CLAUDE placeholder to tweak): found in every Sector, each with its own pool.
      // catMul / rarMul multiply the Sector's category and rarity odds, so the Sector still tilts them. `shared` types ignore the Sector: they
      // use their own `cats` table and `rarity` table, so every Pirate Stash rolls the same everywhere. Which items a type can hold:
      // CONFIG.loot.containerLimits (below, set on the Loot Board). The game does not place these yet (step 2).
      drawer:    { name: 'DRAWER / CABINET', look: 'drawer', min: 1, max: 2, big: false, catMul: { valuable: 2, med: 1.5, upgrade: 0.5, weapon: 0.3 } },
      lockers:   { name: 'CREW LOCKER',      look: 'lockers', min: 1, max: 3, big: false, catMul: { ammo: 1.5, med: 1.2, weapon: 1.5, key: 1.5, valuable: 0.5 } },
      floorLoot: { name: 'FREE LOOT',        floor: true, min: 1, max: 1, big: false },  // floor: no box, the item lies there (picked up with E, gone once taken)
      // 2026-11-18 (Laurent, R768): free loot placed inside an open shelf rolls from this pool instead (its own Loot Board column:
      // drag in the items that can lie on shelves; until then every item can). Not placed in BluuPrints: a Free loot spot inside
      // a shelf's footprint uses it (loot.js). Numbers as Free loot
      shelfLoot: { name: 'SHELF LOOT',       floor: true, min: 1, max: 1, big: false },
      // 2026-11-19 (Laurent: "Like we did for the shelves, add loose loot with a loose loot table for other props"): loose items on the
      // tops of props that are not containers, each kind with its own pool (its own Loot Board column), filled every run by
      // CONFIG.loot.propSpawn; Free loot placed inside one of these props' footprint lies on its top and rolls from its pool. Numbers as Shelf loot
      deskLoot:    { name: 'DESK LOOT',        floor: true, min: 1, max: 1, big: false },  // workstation and L desks (not the Office desk container)
      tableLoot:   { name: 'TABLE LOOT',       floor: true, min: 1, max: 1, big: false },  // standing tables: long, round, plain
      pileLoot:    { name: 'TRASH PILE LOOT',  floor: true, min: 1, max: 1, big: false },  // the cover pile of boxes and garbage
      counterLoot: { name: 'COUNTER LOOT',     floor: true, min: 1, max: 1, big: false },  // counters, with or without a sink
      // R771 (Laurent 2026-11-18: "By themselves"): shelves also fill themselves from this pool: CONFIG.loot.shelfSpawn
      // 2026-11-17 (Laurent): a wall rack, weapons only, hung in plain view and taken with E like free loot (no search). min / max: CLAUDE placeholders
      weaponRack: { name: 'WEAPON RACK',     rack: true, only: 'cat:weapon', min: 1, max: 3, big: false },
      trash:     { name: 'TRASH PILE',       look: 'trash', min: 1, max: 2, big: false, catMul: { upgrade: 2, ammo: 0.5, med: 0.5, weapon: 0, key: 0 }, rarMul: { common: 1.5, rare: 0.5, epic: 0.3, prime: 0.2 } },
      safe:      { name: 'SAFE',             look: 'safe', openTime: 3, min: 2, max: 4, big: true,  catMul: { valuable: 2, key: 2 }, rarMul: { common: 0.5, rare: 1.5, epic: 2, prime: 2 } },
      panel:     { name: 'COMPUTER PANEL',   look: 'panel', openTime: 3, min: 1, max: 2, big: false, catMul: { upgrade: 3, med: 0.3, ammo: 0, weapon: 0 } },
      // 2026-11-16 (Laurent): two more types placeable in BluuPrints. Counts, multipliers and instant opening are CLAUDE placeholders
      desk:      { name: 'OFFICE DESK',      look: 'desk', min: 1, max: 2, big: false, catMul: { valuable: 1.5, med: 1.2, upgrade: 0.7, ammo: 0.6, weapon: 0.3 } },
      drum:      { name: 'OPEN METAL DRUM',  look: 'drum', min: 1, max: 2, big: false, catMul: { upgrade: 1.8, ammo: 0.8, valuable: 0.5, med: 0.5, key: 0.3 } },
      // F1 of the furnishing plan (2026-11-18, R691): Admin containers. Counts are CLAUDE placeholders (decisions.md 2026-11-18);
      // multipliers CLAUDE; Laurent sets pools and odds on the Loot Board. wall: hangs on a wall face at y m (map-loader.js
      // placeFixtures), blocks nothing; every one opens with a tap (instant).
      filing:    { name: 'FILING CABINET',   look: 'filing', min: 1, max: 2, big: false, catMul: { valuable: 1.8, key: 1.3, med: 0.8, upgrade: 0.6, ammo: 0.5, weapon: 0.2 } },
      wallCab:   { name: 'WALL CABINET',     look: 'wallCab', wall: true, y: 1.5, min: 1, max: 2, big: false, catMul: { med: 1.4, valuable: 1.3, upgrade: 0.8, ammo: 0.6, weapon: 0.1 } },
      fridge:    { name: 'FRIDGE',           look: 'fridge', min: 1, max: 2, big: false, catMul: { valuable: 2.5, med: 1.0, upgrade: 0.4, ammo: 0.3, weapon: 0.1, key: 0.5 } },
      // 2026-11-21 (Laurent: "add a standing vending machine to the containers"): counts and multipliers [CLAUDE] as the fridge; Laurent sets the pool on the Loot Board
      vending:   { name: 'VENDING MACHINE',  look: 'vending', min: 1, max: 2, big: false, catMul: { valuable: 2, med: 1.3, upgrade: 0.5, ammo: 0.4, weapon: 0, key: 0.3 } },
      firstAid:  { name: 'FIRST AID BOX',    look: 'firstAid', wall: true, y: 1.35, min: 1, max: 2, big: false, catMul: { med: 4, valuable: 0.3, upgrade: 0.3, ammo: 0.2, weapon: 0, key: 0.2 } },
      pirateBody: { name: 'PIRATE BODY', corpse: true, min: 0, max: 0, big: false }, // a dead Pirate (pirates.js): its gear and everything it took, never rolled
      stash:     { name: 'PIRATE STASH',     look: 'stash', openTime: 2, needsKey: 'Stash Key', min: 4, max: 6, big: true,  shared: true, rarity: 'bigStorage', // opens with a Stash Key (dropped by dead Pirates, not added yet)
                   cats: { ammo: 27, valuable: 20, med: 18, attachment: 8, weapon: 6, upgrade: 6, armour: 5, key: 0, /* R1250: no random keys */ bag: 0, gadget: 0, light: 3, storage: 3 } },
      // 2026-11-21 (Laurent): hand-placed containers, never placed by the furnishing tool (skills/furnishing). Each has its own pool
      // (its own Loot Board column). Counts, open times and multipliers are [CLAUDE] placeholders. The Safe above is the grey one
      // (furnishing places it); the Black Safe is the other half of the old Safe and only Laurent places it.
      // optIn (2026-11-21, Laurent: "add the missing loot pools to the loot board but dont fill them in, ill fill them in manually"): the pool
      // starts empty. Only items whose containerLimits name the type are found in it (an item with no limit is in every other type, not these).
      // An empty pool rolls ??? boxes, as any pool with nothing of a category does.
      blackSafe:  { name: 'BLACK SAFE',  look: 'blackSafe', optIn: true, openTime: 3, min: 2, max: 4, big: true, catMul: { valuable: 2, key: 2 }, rarMul: { common: 0.3, rare: 1.8, epic: 2.5, prime: 3 } },
      vaultbox:   { name: 'VAULTBOX',    look: 'vaultbox',  optIn: true, openTime: 5, min: 4, max: 7, big: true, catMul: { valuable: 2.5, key: 1.5, weapon: 1.2 }, rarMul: { common: 0.3, rare: 1.8, epic: 2.5, prime: 3 } },
      luggage:    { name: 'LUGGAGE',     look: 'luggage',   optIn: true, openTime: 1, min: 1, max: 3, big: false, catMul: { valuable: 1.8, med: 1.3, armour: 1.2, ammo: 0.5, weapon: 0.3 } },
      // not a Pirate Stash: no key, no spot roll, the Rogue does not seek it; just a rare container (rare because Laurent places few)
      rogueStash: { name: 'ROGUE STASH', look: 'rogueStash', optIn: true, openTime: 2, min: 3, max: 5, big: true, catMul: { attachment: 1.5, weapon: 1.3, ammo: 1.2 }, rarMul: { common: 0.4, rare: 1.6, epic: 2, prime: 2 } }
    },
    // Step 2 (2026-11-12): openTime = seconds the player holds E to open it the first time (0 = a tap); needsKey = a unique key that must be in the inventory (held before R1360, 2026-11-23).
    // The opened state: a darker body, the lid or door open (look: container-look.js). Pirate Stash spots in the level: only stashKeep of them
    // (a share between the two numbers, rolled once each time the level loads, at least 1) exist. sampleContainers (or ?containers in the page URL)
    // adds LEVEL.sampleContainers, one of each new type plus 6 stash spots, to Hall A for testing; the cycle 1 map is unchanged without it.
    // R771 (2026-11-18): items open shelves put on their own boards every run, from the Shelf loot pool. Each loot board (up to
    // CONFIG.propModels.shelf.lootTop) has a spot every `spacing` m along the shelf (`inset` m kept clear at the ends); each spot holds
    // one item with `chance` [CLAUDE: a 2 m shelf has 9 spots, about one item on average]. chance 0 turns it off
    shelfSpawn: { chance: 0.12, spacing: 0.6, inset: 0.15 },
    // 2026-11-19 (Laurent): props that fill their tops with loose loot every run, as shelves do. types: prop type -> pool (above).
    // Each top (the prop's Contents surfaces, else its footprint top; the trash pile and the sink counter name their own in the model)
    // has a spot every `spacing` m each way (`inset` m clear at the edges); each spot holds one item with chance[pool] [CLAUDE].
    // A spot within `clear` m of a Contents item (mug, binder, monitor...) plus that item's half size is skipped. No loot in hangars.
    // chance 0 (or a type left out) turns it off
    // 2026-11-26 (Laurent): "about two free loot spawns per alive planter for Feral Tomatoes, spawning on the dirt a bit off-centered
    // from the middle of the planter depth-wise. Dead planters have their tomato free loot spawns turned off." Spots from the planter
    // model (models/asclepius-props.js, spec.tomatoSpots), rolled each run in loot.js tomatoSpawn; a burnt planter's are off (planter-fire.js)
    tomatoSpawn: {
      item: 'valuable:feralTomato', // [FIXED]
      perPlanter: 2,           // spots per live overgrown planter, spread along its length [FIXED: Laurent "about two"]
      depthOffset: 0.3,        // m off the middle of its depth, toward its front (the back of one against a wall is out of pickup reach) [CLAUDE: "a bit off-centered"]
      chance: null,            // each spot's chance to hold a tomato each run; null = like placed Free loot: empty one run in CONFIG.loot.emptyChance [CLAUDE]
      rooms: ['hydroponics']   // 2026-11-28 (Laurent): only planters in rooms labelled Hydroponics hold tomatoes (label contains, any case; [] = every room)
    },
    propSpawn: {
      types: { workDesk: 'deskLoot', lDesk: 'deskLoot', longTable: 'tableLoot', roundTable: 'tableLoot', table: 'tableLoot',
               coverPile: 'pileLoot', counter: 'counterLoot', counterSink: 'counterLoot', galley: 'counterLoot' }, // galley: R820 (Laurent 2026-11-19), its worktop only
      chance: { deskLoot: 0.12, tableLoot: 0.12, pileLoot: 0.2, counterLoot: 0.12 },
      spacing: 0.6, inset: 0.15, clear: 0.1
    },
    stashKeep: [0.15, 0.20],
    sampleContainers: false,
    openedDarken: 0.45,      // opened containers: body colour x this
    searchLamp: false,       // 2026-11-16 (Laurent, R366): the blinking amber lamp on containers is removed (true brings it back); opened containers still go darker
    containerLimits: {       // 2026-11-12: board key -> container types that can hold it (none listed = every type), e.g. 'weapon:coil': ['stash', 'safe']
      // 2026-11-13 [Laurent]: the Pirate weapons are only looted in Pirate Stashes and on Pirate bodies. 'pirate' is the roll
      // type for a dead Pirate's loot (Pirates are not in the game yet; pirate-scope.md)
      'weapon:muncher': ['stash', 'pirate'], 'weapon:torchPirate': ['stash', 'pirate']
    },
    // ---- 2026-11-23 (Laurent): LOOT POOLS. How containers roll now (rules/loot.js LootRules.roll):
    // every container type has one loot pool per Sector, set by hand on the Loot Board (src/tools/loot-board.html, tab Loot pools).
    // Opening a container rolls its item count (min to max, above), then each item draws one ticket from the pool of that
    // container type in that Sector. Every entry in the pool adds tickets by its rarity, so an item's chance per draw is its
    // tickets / all the tickets in the pool (2 Common + 1 Rare: 10 + 10 + 4 = 24 tickets, 4 in 24 that an item is the Rare).
    // An entry is one item: a named item ('valuable:redEpsis'), a weapon ('weapon:p9'), a med ('med:rare:instant'), one ammo
    // stack ('ammo:ballistic' regular, 'ammo:ballistic:ap' a kind) or the books ('valuable:book', one entry for all of them, R1120).
    // An empty pool gives nothing. Nothing limits what goes where (no Sector or container limits): only the pools do.
    // Plasma weapons and charges can go in a pool like any item (Laurent 2026-11-23); handPlacedOnly no longer applies to pools.
    // The old Sector odds (rarityTables, sectorRarity, categoryTables, catMul, rarMul, the Stash's cats) are no longer used by
    // container rolls; they are kept below so going back is easy. Bio drops (Astropods, Centipedes) still use them.
    // 2026-11-27 (Laurent: "Reduce chances of finding Rare, Epic, and Prime loot all around"): Rare, Epic, Prime halved [CLAUDE amount] (were 4 / 2 / 0.5)
    tickets: { common: 10, uncommon: 7, rare: 2, epic: 1, prime: 0.25 },
    // 2026-11-27 (Laurent: "Make it so that the only Rare item that can spawn on the RIG are multitools"; Epic and Prime none either,
    // creature drops Uncommon at most). A map rule (CONFIG.mapRules sets it per map): null = any item; a list = the only Rare, Epic
    // and Prime entries a pool can draw (containers, shelves, desks, tables, piles, counters, free loot, a Free loot spot's category
    // pick); every other Rare, Epic or Prime entry is left out of the draw. Bio drops (Astropods, Centipedes) then roll Common or
    // Uncommon only, since no Bio item is listed. A Free loot spot set to one exact item in BluuPrints still gives that item
    highOnly: null,
    poolSectors: ['common', 'storage', 'medical', 'security', 'residential', 'engineering', 'admin', 'bridge'], // a Sector not listed rolls the Common pool
    // 2026-11-28 (Laurent: "Add the Asclepius elevator key to the loot pool of all containers in the common sectors"): entries a map rule
    // adds to every container pool of a Sector on that map only (CONFIG.mapRules 'loot.mapPoolAdd' = { sector: [entries] }; null = none).
    // Not the loot lying on props (mapPoolSkip: floor, shelf, desk, table, pile and counter loot). A key entry ('key:<name>') rolls at
    // keyPoolRarity's tickets [CLAUDE: rare, so a few keys a raid; uncommon or common makes it easier to find].
    mapPoolAdd: null,
    mapPoolSkip: ['floorLoot', 'shelfLoot', 'deskLoot', 'tableLoot', 'pileLoot', 'counterLoot'],
    keyPoolRarity: 'rare',
    // pools[type] = { master: [entries], add: { sector: [entries] }, remove: { sector: [entries] } }. A Sector's pool is the Master
    // plus its own adds, less its own removes. A Master add or remove applies to every Sector, overriding a Sector's own edit
    // of that item (the Loot Board does that). A container with no Sector (debug) rolls the Master. Started empty 2026-11-23.
    // 2026-11-26 (Laurent: "add the relevant items to the relevant containers, go easy on prime"): Claude's adds by Sector, the Big Loot Box
    // pool, one Prime each in the Safe (Sun Amulet) and Engineering panels (Motherboard). Scorched Iron and the Feral Tomato stay in no pool on purpose (Laurent)
    // 2026-11-27 (Laurent, Loot Board): his additions merged in (shelf loot by Sector, Medical adds in most containers, Residential in lockers
    // and drawers); the Sun Amulet moved to Residential Safes and the First Aid box's rare meds to Medical only. Nothing else removed.
    // 2026-11-27 (Laurent): Contraband, the Bulkhead, the Pirate Cutting Torch and the Pirate Armours taken out of every pool but the Pirate Stash (stash).
    // 2026-11-28 (Laurent, pasted pools): Security shelves get every weapon attachment, among his other pool edits. The Marine Carbine, Feral Tomato, Contraband and Bulkhead stay out of every pool but where the earlier rules put them (Laurent: "Keep the old rules").
    // 2026-11-28 (Laurent, pasted pools, meds only): Antibiotics added to Medical drawers, Surgery Tools to Medical counters.
    // 2026-11-28 (Bleeds): each Bleed med put next to its rarity's Med Kit in every pool that has the kit (Bandages by the Basic Medkit,
    // Tourniquet by the Combat Kit, Hemoband by the First Aid Kit, Coagulant by the Injury Kit) [CLAUDE]; none by the Premium Kit.
    // 2026-11-28 (Laurent): the Weapon Box, Craftsman, Med Case, Ammo Case and Portable Wardrobe are in no pool (shop items at 400 Bolts, quest rewards).
    pools: {
      lockers: {'master': ['valuable:flask', 'upgrade:batteries', 'upgrade:bolts', 'upgrade:brokenHolo', 'valuable:cigarette', 'weapon:crowbar', 'storage:leatherPouch', 'valuable:rationCrackers', 'weapon:shiv', 'helmet:workerHelmet', 'light:scavLight', 'light:xls5Narrow', 'light:blueTint', 'light:xls5Wide', 'light:hdWorklite', 'storage:keyWallet', 'helmet:weldingMask', 'storage:blackBag', 'valuable:foodPaste', 'valuable:rags'], 'add': {'residential': ['valuable:plushie', 'valuable:coffee', 'valuable:dietEpsis', 'valuable:waterBottle', 'valuable:liquor', 'valuable:ledPicture', 'valuable:blueEpsis', 'valuable:drinkingGlass', 'valuable:redEpsis', 'valuable:utensil', 'valuable:liteEpsis', 'valuable:foodPaste'], 'engineering': ['helmet:evaHelmet']}},
      locker: {'master': ['ammo:light', 'ammo:heavy', 'ammo:fuel', 'ammo:shells', 'helmet:workerHelmet', 'helmet:securityHelmet', 'armour:armourCommon', 'storage:leatherPouch', 'light:scavLight', 'med:common:overTime', 'med:common:bandage', 'med:common:instant', 'weapon:crowbar', 'weapon:torch', 'upgrade:batteries', 'grenade:flameGrenade', 'grenade:nailGrenade', 'grenade:noiseGrenade', 'weapon:pocketShotgun', 'upgrade:fuelCanister'], 'add': {'engineering': ['helmet:evaHelmet'], 'security': ['helmet:militaryHelmet', 'armour:armourUncommon', 'attachment:redDot', 'attachment:foregrip', 'attachment:flashHider', 'ammo:light:ap', 'ammo:heavy:ap']}},
      crate: {'add': {'engineering': ['upgrade:lightstick', 'weapon:pipe', 'upgrade:wires', 'upgrade:multitool', 'upgrade:sealingGel', 'upgrade:electricPanel', 'upgrade:toolbox'], 'common': ['weapon:pipe', 'upgrade:wires'], 'storage': ['storage:blackBag', 'storage:metalCase', 'upgrade:toolbox', 'grenade:nailGrenade']}, 'master': ['upgrade:batteries', 'upgrade:bolts', 'upgrade:brokenHolo', 'upgrade:metalPlates', 'upgrade:fuelCanister'], 'remove': {'common': ['upgrade:metalPlates']}},
      drawer: {'add': {'medical': ['med:common:overTime', 'med:common:bandage', 'med:common:instant', 'med:uncommon:instant', 'med:uncommon:overTime', 'med:uncommon:tourniquet', 'med:testTubes', 'med:antibiotics'], 'residential': ['valuable:blueEpsis', 'valuable:drinkingGlass']}, 'master': ['upgrade:batteries', 'upgrade:brokenHolo', 'valuable:flask', 'storage:keyWallet', 'valuable:cigarette', 'valuable:rags', 'valuable:utensil', 'valuable:foodPaste', 'valuable:mre', 'valuable:liquor', 'valuable:pillBottle']},
      trash: {'master': ['valuable:flask', 'ammo:light', 'ammo:heavy', 'med:common:overTime', 'med:common:bandage', 'upgrade:batteries', 'upgrade:bolts', 'upgrade:brokenHolo', 'valuable:cigarette', 'valuable:liteEpsis', 'valuable:rationCrackers', 'ammo:shells', 'weapon:shiv', 'ammo:fuel', 'valuable:foodPaste', 'valuable:pillBottle', 'valuable:rags', 'valuable:utensil'], 'add': {'medical': ['med:common:instant', 'med:uncommon:instant', 'med:uncommon:overTime', 'med:uncommon:tourniquet', 'med:rare:injector', 'med:rare:instant', 'med:rare:overTime', 'med:rare:hemoband', 'med:testTubes', 'med:antibiotics', 'med:bloodSample', 'med:epic:instant', 'med:epic:overTime', 'med:epic:coagulant', 'med:surgeryTools']}},
      filing: {'master': ['valuable:flask', 'valuable:cigarette', 'valuable:liteEpsis', 'valuable:rationCrackers', 'valuable:drinkingGlass', 'valuable:ledPicture', 'valuable:liquor', 'upgrade:batteries', 'upgrade:brokenHolo', 'storage:leatherPouch', 'grenade:noiseGrenade'], 'add': {'medical': ['med:rare:injector', 'med:rare:instant', 'med:rare:overTime', 'med:rare:hemoband', 'med:testTubes', 'med:common:overTime', 'med:common:bandage', 'med:common:instant', 'med:uncommon:instant', 'med:uncommon:overTime', 'med:uncommon:tourniquet'], 'admin': ['valuable:book']}},
      vending: {'master': ['valuable:cigarette', 'valuable:liteEpsis', 'valuable:per4m', 'valuable:rationCrackers', 'valuable:springStick', 'valuable:blueEpsis', 'valuable:redEpsis', 'valuable:dietEpsis', 'valuable:waterBottle', 'valuable:superEpsis']},
      wallCab: {'master': ['med:common:overTime', 'med:common:bandage', 'med:common:instant', 'upgrade:batteries', 'storage:leatherPouch', 'light:scavLight', 'valuable:drinkingGlass', 'storage:keyWallet', 'valuable:pillBottle'], 'add': {'medical': ['med:uncommon:instant', 'med:uncommon:overTime', 'med:uncommon:tourniquet', 'med:rare:instant', 'med:testTubes']}},
      drum: {'master': ['upgrade:batteries', 'upgrade:bolts', 'upgrade:brokenHolo', 'upgrade:metalPlates', 'weapon:pipe', 'upgrade:wires', 'armour:scrapArmour', 'grenade:nailGrenade', 'weapon:crowbar', 'ammo:fuel', 'weapon:torch', 'weapon:shiv', 'valuable:rags', 'upgrade:fuelCanister']},
      safe: {'master': ['valuable:coffee', 'valuable:liquor', 'valuable:ledPicture', 'valuable:waterBottle', 'storage:keyWallet', 'upgrade:holoScreen', 'valuable:drinkingGlass'], 'add': {'residential': ['valuable:sunAmulet', 'valuable:plushie', 'valuable:superEpsis', 'valuable:dietEpsis', 'valuable:per4m'], 'medical': ['med:prime:instant', 'med:epic:overTime', 'med:epic:coagulant', 'med:epic:instant', 'med:antibiotics', 'med:bloodSample', 'med:surgeryTools', 'med:prime:overTime']}},
      stash: {'master': ['valuable:contraband', 'weapon:torchPirate', 'grenade:flameGrenade', 'ammo:fuel', 'ammo:shells', 'weapon:muncher', 'weapon:flare', 'ammo:flare:blue', 'ammo:flare:green', 'ammo:flare', 'ammo:flare:white', 'ammo:flare:yellow', 'ammo:shells:slug', 'storage:metalCase', 'attachment:ergoGrip', 'attachment:flashHider', 'attachment:foregrip', 'attachment:choke', 'attachment:compensator', 'attachment:elbowLock', 'attachment:extClip', 'attachment:extMag', 'attachment:fastClip', 'attachment:fastMag', 'attachment:redDot', 'attachment:hoverdot', 'attachment:laserTip', 'attachment:lightStock']},
      fridge: {'master': ['valuable:flask', 'valuable:rationCrackers', 'valuable:blueEpsis', 'valuable:liteEpsis', 'valuable:mre', 'valuable:redEpsis', 'valuable:waterBottle', 'valuable:foodPaste', 'valuable:utensil'], 'add': {'medical': ['med:bloodSample']}},
      weaponRack: {'master': ['weapon:p9', 'weapon:simplePistol', 'weapon:whisper', 'weapon:carbine', 'weapon:pocketShotgun', 'weapon:smg', 'weapon:rifle', 'weapon:bullpup']}, // 2026-11-28 (Laurent): the Marine Carbine left the Security rack pool; it comes only from the Ex-Marine's drop
      floorLoot: {'master': ['valuable:flask', 'ammo:light', 'ammo:heavy', 'med:common:overTime', 'med:common:bandage', 'upgrade:batteries', 'upgrade:bolts', 'upgrade:brokenHolo', 'valuable:cigarette', 'weapon:shiv', 'ammo:shells', 'light:scavLight', 'valuable:rationCrackers', 'valuable:pillBottle', 'valuable:rags', 'upgrade:fuelCanister'], 'add': {'medical': ['med:common:instant', 'med:uncommon:instant', 'med:uncommon:overTime', 'med:uncommon:tourniquet']}},
      shelfLoot: {'master': ['valuable:ledPicture', 'ammo:light', 'ammo:heavy', 'upgrade:batteries', 'upgrade:brokenHolo', 'valuable:liquor'], 'add': {'medical': ['med:common:overTime', 'med:common:bandage', 'med:common:instant', 'med:uncommon:instant', 'med:uncommon:overTime', 'med:uncommon:tourniquet', 'med:rare:injector', 'med:rare:instant', 'med:rare:overTime', 'med:rare:hemoband', 'med:testTubes', 'med:antibiotics', 'med:bloodSample', 'med:epic:instant', 'med:surgeryTools'], 'engineering': ['upgrade:multitool', 'upgrade:bolts', 'upgrade:lightstick', 'upgrade:metalPlates', 'upgrade:fuelCanister', 'weapon:pipe', 'upgrade:wires', 'upgrade:sealingGel', 'upgrade:electricPanel', 'upgrade:toolbox'], 'residential': ['valuable:flask', 'valuable:cigarette', 'valuable:pillBottle', 'valuable:liteEpsis', 'valuable:foodPaste', 'valuable:rags', 'valuable:rationCrackers', 'valuable:utensil', 'valuable:blueEpsis', 'valuable:drinkingGlass', 'valuable:mre', 'valuable:redEpsis', 'valuable:dietEpsis', 'valuable:springStick', 'valuable:waterBottle'], 'admin': ['valuable:dietEpsis', 'valuable:springStick', 'valuable:waterBottle', 'valuable:blueEpsis', 'valuable:drinkingGlass', 'valuable:mre', 'valuable:redEpsis', 'valuable:flask', 'valuable:cigarette', 'valuable:pillBottle', 'valuable:liteEpsis', 'valuable:foodPaste', 'valuable:rags', 'valuable:rationCrackers', 'valuable:utensil', 'valuable:book', 'valuable:coffee', 'valuable:per4m', 'valuable:superEpsis'], 'bridge': ['valuable:flask', 'valuable:cigarette', 'valuable:pillBottle', 'valuable:liteEpsis', 'valuable:foodPaste', 'valuable:rags', 'valuable:rationCrackers', 'valuable:utensil', 'valuable:blueEpsis', 'valuable:drinkingGlass', 'valuable:mre', 'valuable:redEpsis', 'valuable:dietEpsis', 'valuable:springStick', 'valuable:waterBottle', 'valuable:book', 'valuable:coffee', 'valuable:soilJar', 'valuable:per4m', 'valuable:plushie', 'valuable:superEpsis', 'valuable:bookAstropod', 'valuable:sunAmulet', 'storage:leatherPouch', 'storage:blackBag', 'storage:keyWallet', 'storage:metalCase', 'storage:rookBag', 'storage:largeCase'], 'storage': ['storage:leatherPouch', 'storage:blackBag', 'storage:keyWallet', 'storage:metalCase', 'storage:rookBag', 'storage:largeCase'], 'security': ['weapon:p9', 'weapon:simplePistol', 'weapon:whisper', 'weapon:smg', 'weapon:carbine', 'weapon:pocketShotgun', 'weapon:bullpup', 'weapon:rifle', 'attachment:ergoGrip', 'attachment:flashHider', 'attachment:foregrip', 'attachment:choke', 'attachment:compensator', 'attachment:elbowLock', 'attachment:extClip', 'attachment:extMag', 'attachment:fastClip', 'attachment:fastMag', 'attachment:redDot', 'attachment:hoverdot', 'attachment:laserTip', 'attachment:lightStock', 'attachment:apex', 'attachment:drumMag', 'attachment:longsight', 'attachment:predator', 'attachment:suppressor', 'attachment:silencer', 'attachment:xls6RedLaser']}, 'remove': {'security': ['upgrade:batteries', 'upgrade:brokenHolo', 'valuable:ledPicture']}},
      deskLoot: {'master': ['valuable:flask', 'valuable:drinkingGlass', 'storage:leatherPouch', 'storage:keyWallet', 'storage:metalCase', 'ammo:light', 'ammo:heavy', 'ammo:fuel', 'ammo:shells', 'valuable:liteEpsis', 'upgrade:brokenHolo'], 'add': {'medical': ['med:common:overTime', 'med:common:bandage', 'med:common:instant', 'med:uncommon:instant', 'med:uncommon:overTime', 'med:uncommon:tourniquet', 'med:rare:injector', 'med:rare:instant', 'med:rare:overTime', 'med:rare:hemoband', 'med:testTubes', 'med:antibiotics', 'med:bloodSample', 'med:epic:instant', 'med:epic:overTime', 'med:epic:coagulant', 'med:surgeryTools', 'med:prime:instant', 'med:prime:overTime']}},
      tableLoot: {'master': ['valuable:flask', 'valuable:drinkingGlass', 'storage:leatherPouch', 'storage:keyWallet', 'storage:metalCase', 'ammo:light', 'ammo:heavy', 'ammo:fuel', 'ammo:shells', 'valuable:liteEpsis', 'upgrade:brokenHolo', 'valuable:utensil'], 'add': {'medical': ['med:common:overTime', 'med:common:bandage', 'med:common:instant', 'med:uncommon:instant', 'med:uncommon:overTime', 'med:uncommon:tourniquet', 'med:rare:injector', 'med:rare:instant', 'med:rare:overTime', 'med:rare:hemoband', 'med:testTubes', 'med:antibiotics', 'med:bloodSample', 'med:epic:instant', 'med:epic:overTime', 'med:epic:coagulant', 'med:surgeryTools']}},
      pileLoot: {'master': ['valuable:flask', 'valuable:drinkingGlass', 'storage:leatherPouch', 'storage:keyWallet', 'storage:metalCase', 'ammo:light', 'ammo:heavy', 'ammo:fuel', 'ammo:shells', 'valuable:liteEpsis', 'upgrade:brokenHolo', 'valuable:rags'], 'add': {'medical': ['med:common:overTime', 'med:common:bandage', 'med:common:instant', 'med:uncommon:instant', 'med:uncommon:overTime', 'med:uncommon:tourniquet', 'med:rare:injector', 'med:rare:instant', 'med:rare:overTime', 'med:rare:hemoband', 'med:testTubes', 'med:antibiotics', 'med:bloodSample', 'med:epic:instant', 'med:epic:overTime', 'med:epic:coagulant', 'med:surgeryTools']}},
      counterLoot: {'master': ['valuable:flask', 'valuable:drinkingGlass', 'storage:leatherPouch', 'storage:keyWallet', 'storage:metalCase', 'ammo:light', 'ammo:heavy', 'ammo:fuel', 'ammo:shells', 'valuable:liteEpsis', 'upgrade:brokenHolo', 'valuable:utensil'], 'add': {'medical': ['med:common:overTime', 'med:common:bandage', 'med:common:instant', 'med:bloodSample', 'med:antibiotics', 'med:surgeryTools']}},
      panel: {'master': ['upgrade:fiberOptic', 'upgrade:holoChip', 'upgrade:holoScreen', 'upgrade:electricPanel', 'upgrade:wires', 'upgrade:bolts', 'upgrade:metalPlates'], 'add': {'engineering': ['upgrade:motherboard']}},
      desk: {'master': ['valuable:flask', 'valuable:drinkingGlass', 'storage:leatherPouch', 'storage:keyWallet', 'storage:metalCase', 'ammo:light', 'ammo:heavy', 'ammo:fuel', 'ammo:shells', 'valuable:liteEpsis', 'upgrade:brokenHolo']},
      firstAid: {'master': ['med:common:overTime', 'med:common:bandage', 'med:common:instant', 'med:uncommon:instant', 'med:uncommon:overTime', 'med:uncommon:tourniquet', 'med:antibiotics'], 'add': {'medical': ['med:rare:injector', 'med:rare:instant', 'med:rare:overTime', 'med:rare:hemoband', 'med:testTubes', 'med:bloodSample', 'med:epic:instant', 'med:epic:overTime', 'med:epic:coagulant', 'med:surgeryTools']}},
      vaultbox: {'add': {'engineering': ['upgrade:multitool', 'upgrade:sealingGel', 'upgrade:electricPanel', 'upgrade:toolbox', 'upgrade:emc', 'upgrade:fiberOptic', 'upgrade:holoScreen', 'upgrade:holoChip', 'upgrade:motherboard', 'weapon:pipe', 'upgrade:wires', 'light:blueTint', 'light:xls5Narrow', 'light:xls5Wide', 'light:dssSpot', 'light:hdWorklite', 'helmet:weldingMask'], 'medical': ['med:uncommon:instant', 'med:uncommon:overTime', 'med:uncommon:tourniquet', 'med:rare:injector', 'med:rare:instant', 'med:rare:overTime', 'med:rare:hemoband', 'med:testTubes', 'med:antibiotics', 'med:bloodSample', 'med:epic:instant', 'med:epic:overTime', 'med:epic:coagulant', 'med:surgeryTools', 'med:prime:instant', 'med:prime:overTime', 'storage:keyWallet', 'valuable:per4m', 'valuable:bookAstropod'], 'common': ['storage:rookBag', 'storage:blackBag', 'storage:keyWallet', 'storage:metalCase', 'ammo:flare:blue', 'ammo:flare:green', 'ammo:flare', 'ammo:flare:white', 'ammo:flare:yellow'], 'storage': ['storage:rookBag', 'storage:blackBag', 'storage:metalCase', 'upgrade:toolbox', 'upgrade:emc', 'valuable:coffee', 'valuable:book'], 'security': ['armour:armourUncommon', 'armour:armourRare', 'armour:armourEpic', 'armour:armourPrime', 'light:darksights', 'attachment:apex', 'attachment:drumMag', 'attachment:longsight', 'attachment:predator', 'attachment:suppressor', 'attachment:silencer', 'attachment:xls6RedLaser', 'attachment:choke', 'attachment:compensator', 'attachment:elbowLock', 'attachment:extClip', 'attachment:extMag', 'attachment:fastClip', 'attachment:fastMag', 'attachment:redDot', 'attachment:hoverdot', 'attachment:lightStock', 'weapon:rifle', 'weapon:bullpup', 'weapon:furnace', 'helmet:militaryHelmet'], 'residential': ['valuable:sunAmulet', 'valuable:book', 'valuable:coffee', 'valuable:soilJar', 'valuable:plushie', 'valuable:superEpsis', 'valuable:ledPicture', 'valuable:waterBottle', 'valuable:dietEpsis', 'valuable:drinkingGlass', 'valuable:mre'], 'admin': ['storage:rookBag']}, 'master': ['valuable:liquor', 'storage:largeCase', 'grenade:flameGrenade', 'grenade:nailGrenade', 'grenade:noiseGrenade', 'attachment:laserTip', 'ammo:heavy:frag', 'ammo:shells:slug', 'ammo:light:ap', 'ammo:heavy:ap', 'ammo:shells:dragonspit', 'ammo:shells:razor', 'ammo:light:shock']},
      bigBox: {'master': ['ammo:light', 'ammo:heavy', 'ammo:shells', 'ammo:fuel', 'med:common:instant', 'med:uncommon:instant', 'upgrade:metalPlates', 'upgrade:wires', 'weapon:pipe', 'upgrade:toolbox', 'storage:metalCase', 'storage:blackBag', 'grenade:nailGrenade', 'armour:armourCommon', 'armour:armourUncommon', 'helmet:workerHelmet', 'weapon:pocketShotgun', 'valuable:liquor']}
    },
    // A5 table 3: rarity per item. 'normal' = Medical, Security, Residential, Engineering
    rarityTables: {
      // 2026-11-27 (Laurent: "Reduce chances of finding Rare, Epic, and Prime loot all around"): Rare, Epic, Prime halved [CLAUDE amount],
      // the freed share given to Common and Uncommon by their old ratio. Was: common 67/25/8/0/0, normal 52/30/14/3/1, storage 38/32/22/6/2,
      // bigCommon 40/36/24/0/0, bigNormal 24/34/30/9/3, bigStorage 16/32/36/12/4. Bio drops (Astropods, Centipedes) roll from these
      common:     { common: 70, uncommon: 26, rare: 4,  epic: 0,   prime: 0 },  // Round 10: no Epic / Prime
      normal:     { common: 58, uncommon: 33, rare: 7,  epic: 1.5, prime: 0.5 },
      storage:    { common: 46, uncommon: 39, rare: 11, epic: 3,   prime: 1 },
      bigCommon:  { common: 46, uncommon: 42, rare: 12, epic: 0,   prime: 0 },
      bigNormal:  { common: 33, uncommon: 46, rare: 15, epic: 4.5, prime: 1.5 },
      bigStorage: { common: 25, uncommon: 49, rare: 18, epic: 6,   prime: 2 }
    },
    // Which rarity table a sector uses (normal containers / big loot boxes)
    sectorRarity: {
      common: ['normal', 'bigNormal'], // 2026-11-26 (Laurent, Loot Board): was ['common', 'bigCommon']
      storage: ['storage', 'bigStorage'],
      medical: ['normal', 'bigNormal'], security: ['normal', 'bigNormal'],
      residential: ['normal', 'bigNormal'], engineering: ['normal', 'bigNormal'],
      admin: ['normal', 'bigNormal'] // 2026-11-16 [CLAUDE placeholder; Laurent sets it on the Loot Board]
    },
    // A5 table 4: category per item, by sector. storage (2026-11-16, R406): Storage items take the old bag share (bag set to 0, still out of the pool). light (Flashlights, R369d): 3 everywhere, taken from ammo (was 3 more), is a CLAUDE placeholder; Laurent sets it on the Loot Board
    // 2026-11-22 (Laurent, R1250): keys are hand placed only (BluuPrints), never random loot: key 0 in every table
    categoryTables: {
      // 2026-11-17 (R453): grenade odds [CLAUDE] taken out of each Sector's ammo share (Security most)
      common:      { ammo: 37, valuable: 3,  med: 33, attachment: 2,  weapon: 6,  upgrade: 6,  armour: 2, key: 0, bag: 0, gadget: 0, light: 3, storage: 5, grenade: 2 },
      medical:     { ammo: 11, valuable: 15, med: 40, attachment: 6,  weapon: 3,  upgrade: 6,  armour: 5, key: 0, bag: 0, gadget: 0, light: 3, storage: 5, grenade: 1 },
      security:    { ammo: 29, valuable: 10, med: 9,  attachment: 12, weapon: 12, upgrade: 4,  armour: 8, key: 0, bag: 0, gadget: 0, light: 3, storage: 2, grenade: 8 },
      residential: { ammo: 18, valuable: 40, med: 14, attachment: 5,  weapon: 3,  upgrade: 4,  armour: 3, key: 0, bag: 0, gadget: 0, light: 3, storage: 5, grenade: 1 },
      storage:     { ammo: 24, valuable: 20, med: 18, attachment: 8,  weapon: 6,  upgrade: 6,  armour: 5, key: 0, bag: 0, gadget: 0, light: 3, storage: 3, grenade: 3 },
      engineering: { ammo: 17, valuable: 14, med: 12, attachment: 10, weapon: 4,  upgrade: 28, armour: 4, key: 0, bag: 0, gadget: 0, light: 3, storage: 2, grenade: 2 },
      // 2026-11-16 (Laurent): Admin sector, offices, favours Valuables. Odds are a CLAUDE placeholder (like Residential); Laurent sets them on the Loot Board
      admin:       { ammo: 16, valuable: 42, med: 12, attachment: 5,  weapon: 3,  upgrade: 6,  armour: 3, key: 0, bag: 0, gadget: 0, light: 3, storage: 4, grenade: 1 }
    },
    // Rarities each category comes in [FIXED: R30, R27]
    categoryRarities: {
      ammo: ['common', 'uncommon', 'rare'], valuable: ['common', 'uncommon', 'rare', 'epic', 'prime'], med: ['common', 'uncommon', 'rare', 'epic', 'prime'],
      attachment: ['common', 'uncommon', 'rare', 'epic'], // 2026-11-21: epic for the XLS-6 Red Laser (R1078) and the Silencer (R1125)
      weapon: ['common', 'uncommon', 'rare', 'epic'],
      upgrade: ['common', 'uncommon', 'rare', 'epic', 'prime'], // R217: upgrades in all five rarities (was Rare+ by R30)
      armour: ['common', 'uncommon', 'rare', 'epic', 'prime'],
      helmet: ['common', 'uncommon', 'rare', 'epic'], // 2026-11-21: helmets roll inside the ARMOUR share (no odds of their own)
      key: [], /* 2026-11-22 (R1246, R1250): no key levels, no random keys; every key is named and hand placed */ bag: ['common', 'uncommon', 'rare', 'epic', 'prime'], gadget: [],
      storage: ['common', 'uncommon', 'rare', 'epic'], // 2026-11-16 (Laurent, R406): Storage items; their rarities are CLAUDE placeholders (CONFIG.loot.items.storage)
      light: ['common', 'uncommon', 'rare', 'epic', 'prime'], // 2026-11-16 (Laurent, R369): flashlights
      grenade: ['uncommon'], // 2026-11-17 (Laurent, R453): all grenades Uncommon
      bio: ['common', 'uncommon', 'rare', 'epic', 'prime'] // Bio-class: Astropod drops only, never in containers (same rarities as valuables)
    },
    categoryName: { ammo: 'AMMO', valuable: 'VALUABLE', med: 'MED', attachment: 'ATTACHMENT', weapon: 'WEAPON', upgrade: 'HARDWARE ITEM' /* 2026-11-23 (Laurent): Upgrade items renamed Hardware items; the id stays upgrade (saves, maps, Loot Board keys) */, armour: 'ARMOUR', helmet: 'HELMET', key: 'KEY', bag: 'BAG', gadget: 'GADGET', bio: 'BIO', light: 'FLASHLIGHT', storage: 'STORAGE', grenade: 'GRENADE' },
    // Round 54: categories out of the loot pool for now (Laurent: "we will return to them later"). Their odds are left
    // in the tables above and spread over the other categories in proportion when rolling (R219). Empty this to bring them back.
    outOfPool: ['bag'], // 2026-11-21 (Laurent): attachments are in the loot pool now (the Sectors' attachment odds above)
    // Round 54: named items (Laurent's list). Rolled category + rarity -> one of these, each equally likely (R220).
    // grid [w, h]: Metal Plates and Chitin Chunk 2x2 are Laurent's; the others are Claude's proposal from real size (R223).
    // A category / rarity with no named item here stays a grey "??? item" box.
    // sectors (optional, 2026-11-12): e.g. sectors: ['medical', 'security'] = only found in those Sectors (Bio: where the
    // Astropod dies). No list = every Sector. A rarity with no item left in a Sector gives a ??? box there. Edit on the Loot Board.
    items: {
      // 2026-11-21 (Laurent, R1088 Fetch Quests): quest items spawn only while their quest is active, each on one map (rules/quests.js).
      // Not in categoryRarities or any loot table, so they never roll as loot. Names from the quest text [CLAUDE].
      gift: [{ id: 'giftBox', name: 'Gift Box', rarity: 'quest', grid: [1, 1], inner: [6, 1] }], // 2026-11-23: the trader's held reward (CONFIG.hub.gift); never loot
      quest: [
        // no (2026-11-23, Laurent): the Quest Item number shown in BluuPrints ("Quest Item 1"); keep each number once, never reuse one
        { id: 'doctorsNote', name: "Doctor's Note", rarity: 'quest', grid: [1, 1], no: 2 }, // 2026-11-26 (R1553): on the desk of Room 230C, Asclepius; a folded note [CLAUDE look]
        { id: 'doctorsApple', name: 'The Apple', rarity: 'quest', grid: [1, 1], no: 3 }, // 2026-11-26 (R1554): "a round red container with a biohazard symbol"; 1x1 [CLAUDE]
        { id: 'recipeBookRig', name: 'Recipe Book', rarity: 'quest', grid: [1, 1], no: 4 }, // 2026-11-26 (Laurent, 5-4 Recipes for Lost Souls): the one in The RIG's Pantry; the old plain Book's model
        { id: 'recipeBookAsclepius', name: 'Recipe Book', rarity: 'quest', grid: [1, 1], no: 5 }, // the one in Asclepius's Kitchen Office; same model
        { id: 'captainsJournal', name: "Captain's Journal", rarity: 'quest', grid: [1, 1], no: 6 }, // 2026-11-27 (Laurent, For Captain Eyes Only): in the Captain's rooms, Asclepius; the old plain Book's model for now [CLAUDE, R1578]
        { id: 'importantDocument', name: 'Supply Document', rarity: 'quest', grid: [1, 1], no: 1 } // 2026-11-23 (Laurent, R1412): renamed from Important Document (the id stays, saves keep it); a clipboard (models/item-models.js)
      ],
      upgrade: [
        { id: 'bolts',         name: 'Bolts',                rarity: 'common',   grid: [1, 1], stack: 10, found: [1, 4] }, // Laurent: held one by one, one stack of up to 10 per cell; 2026-11-23 (Laurent): found in containers as a random stack of 1 to 4 (LootRules.foundCount); also: also the currency, kept at 10 (Laurent: prices stay very low, revisit if it is a problem; CONFIG.hub.currency.stack)
        { id: 'metalPlates',   name: 'Metal Plates',         rarity: 'common',   grid: [2, 2] },
        { id: 'batteries',     name: 'Batteries',            rarity: 'common',   grid: [1, 1] }, // Laurent: found one at a time; 2026-11-22 (Laurent): they never stack (each keeps its own charge, it.charge; 2026-11-28: shown as a percentage on its tile)
        { id: 'wires',         name: 'Wires',                rarity: 'uncommon', grid: [1, 1] },
        // 2026-11-28 (Laurent): the Pipe left Hardware: it is a melee weapon now (CONFIG.weapons.pipe); old saves' Pipes become it (SaveRules.check)
        { id: 'electricPanel', name: 'Small Electric Panel', rarity: 'rare',     grid: [1, 1] },
        { id: 'toolbox',       name: 'Toolbox',              rarity: 'rare',     grid: [2, 1] },
        { id: 'holoScreen',    name: 'Holographic Screen',   rarity: 'epic',     grid: [2, 2] },
        { id: 'holoChip',      name: 'Holoscreen Chip',      rarity: 'epic',     grid: [1, 1] },
        { id: 'motherboard',   name: 'Motherboard',          rarity: 'prime',    grid: [2, 2] },
        // 2026-11-17 (Laurent): four more Upgrades. Grid sizes [CLAUDE placeholders]
        { id: 'multitool',     name: 'Multitool',            rarity: 'rare',     grid: [1, 1] },
        { id: 'sealingGel',    name: 'Sealing Gel Can',      rarity: 'rare',     grid: [1, 1] },
        { id: 'emc',           name: 'EMC', full: 'Exotic Matter Canister', rarity: 'epic', grid: [1, 2] },
        { id: 'fiberOptic',    name: 'Fiber Optics Cable',   rarity: 'epic',     grid: [1, 1] },
        // 2026-11-23 (Laurent): moved here from Valuables. Old saves are moved over by SaveRules.check (rules/save.js).
        { id: 'brokenHolo',    name: 'BPHS', full: 'Broken Portable Holographic Screen', rarity: 'common', grid: [1, 1] }, // Laurent: shortened to BPHS
        // 2026-11-22 (Laurent): Light Sticks (CONFIG.lightsticks). Bought at the Scrapper, never loot; stacks of 20. Its glow colour is the wardrobe pick.
        { id: 'lightstick',    name: 'Light Stick',          rarity: 'common',   grid: [1, 1], stack: 20 },
        // 2026-11-25 (Laurent): like the Fuel Can prop, a Small Fuel Canister lying on the floor can be shot and leaks gas
        // (CONFIG.fuelSpill, the same puddle). It stays there, empty: it leaks once (it.leaked; Laurent's pick). Rarity, 1x1 [CLAUDE]
        { id: 'fuelCanister',  name: 'Small Fuel Canister',  rarity: 'common',   grid: [1, 1] }
      ],
      bio: [
        { id: 'mandible',      name: 'Mandible',             rarity: 'common',   grid: [2, 1] },
        { id: 'chitinPiece',   name: 'Chitin Piece',         rarity: 'common',   grid: [1, 1] },
        { id: 'chitinChunk',   name: 'Chitin Chunk',         rarity: 'uncommon', grid: [2, 2] },
        { id: 'podFlesh',      name: 'Astropod Flesh',       rarity: 'rare',     grid: [2, 1] },
        { id: 'podOrgan',      name: 'Astropod Organ',       rarity: 'epic',     grid: [2, 1] },
        { id: 'broodGland',    name: 'Brood Gland',          rarity: 'prime',    grid: [2, 2] },
        // Roaches (brief v1.66, R614): one from every Roach; dropOnly: never rolled from Astropods, Centipedes or containers
        { id: 'roachHead',     name: 'Roach Head',           rarity: 'common',   grid: [1, 1], dropOnly: 'roach' },
        // 2026-11-25 (Laurent): one from every Centipede (CONFIG.centipedes.game.loot.drop); never rolled from Astropods or containers.
        // Same size as the Chitin Piece it copies; rarity common [CLAUDE]
        { id: 'darkChitin',    name: 'Dark Chitin Piece',    rarity: 'common',   grid: [1, 1], dropOnly: 'centipede' },
        // 2026-11-25 (Laurent): a piece of Mangler, its pale plate over red flesh (CONFIG.astropods.mangler.loot.drop); one
        // from every Mangler [CLAUDE, as the Dark Chitin Piece]; never rolled from Astropods or containers. 1x1, common [CLAUDE]
        { id: 'hybridChitin',  name: 'Hybrid Chitin Piece',  rarity: 'common',   grid: [1, 1], dropOnly: 'mangler' }
      ],
      light: [ // 2026-11-16 (Laurent, R369): flashlights, worn in the equipment slot (stats: CONFIG.flashlights). grid 1x1 (Laurent 2026-11-22, R1315; was 1x2 [CLAUDE])
        { id: 'scavLight',  name: 'Scavenger Light', rarity: 'common',   grid: [1, 1] },
        { id: 'xls5Narrow', name: 'XLS-5 Narrow',    rarity: 'uncommon', grid: [1, 1] },
        { id: 'blueTint',   name: 'Blue Tint',       rarity: 'uncommon', grid: [1, 1] },
        { id: 'xls5Wide',   name: 'XLS-5 Wide',      rarity: 'rare',     grid: [1, 1] },
        { id: 'hdWorklite', name: 'HD Worklite',     rarity: 'epic',     grid: [1, 1] },
        { id: 'dssSpot',    name: 'DSS Spot Light',  rarity: 'epic',     grid: [1, 1] },
        { id: 'darksights', name: 'Darksights',      rarity: 'prime',    grid: [1, 1] }
      ],
      armour: [ // 2026-11-16 (Laurent, R414): one armour per rarity, all 2x2; named by Laurent 2026-11-17 (stats: CONFIG.armour)
        { id: 'armourCommon',   name: 'Standard Plate',       rarity: 'common',   grid: [2, 2] },
        { id: 'armourUncommon', name: 'Security Plate',       rarity: 'uncommon', grid: [2, 2] },
        { id: 'armourRare',     name: 'Officer Plate',        rarity: 'rare',     grid: [2, 2] },
        { id: 'armourEpic',     name: 'Heavy Plate',          rarity: 'epic',     grid: [2, 2] },
        { id: 'armourPrime',    name: 'Palisade Plate',       rarity: 'prime',    grid: [2, 2] },
        // 2026-11-16 (Laurent, R420): two more armours, Armour Level only, no HP bonus. Rarity and size kept by Laurent (R421)
        { id: 'scrapArmour',    name: 'Scrap Armour',         rarity: 'common',   grid: [2, 2] },
        { id: 'scorchedIron',   name: 'Scorched Iron',        rarity: 'epic',     grid: [2, 2] }, // 2026-11-16 (Laurent): Epic (was Uncommon, R421; Rare for a moment)
        // 2026-11-16 (Laurent): Pirate Armours, to be dropped by Pirates later. pirateOnly: never rolled in containers (map picks and
        // test hooks still give them). Rarity Uncommon / Rare, Pirate scrap model (Laurent's picks)
        { id: 'pirateArmour1',  name: 'Brandsteel Plate', rarity: 'uncommon', grid: [2, 2], pirateOnly: true },
        { id: 'pirateArmour2',  name: 'Black Brandsteel Plate', rarity: 'rare',     grid: [2, 2], pirateOnly: true }
      ],
      // 2026-11-21 (Laurent, helmets-build-plan.md): helmets and the Welder Mask (stats: CONFIG.helmets). They roll inside the ARMOUR
      // share of a Sector's odds (LootRules.named) [CLAUDE: plan default d], 2 x 2 [CLAUDE: e]. pirateOnly: worn and dropped by Pirates only (R1110)
      helmet: [
        { id: 'workerHelmet',   name: 'Worker Helmet',   rarity: 'common',   grid: [2, 2] },
        { id: 'securityHelmet', name: 'Security Helmet', rarity: 'common',   grid: [2, 2] }, // the Worker Helmet in white (R1111); Common like it [CLAUDE]
        { id: 'weldingMask',    name: 'Welder Mask',     rarity: 'uncommon', grid: [2, 2] },
        { id: 'evaHelmet',      name: 'EVA Helmet',      rarity: 'uncommon', grid: [2, 2] },
        { id: 'militaryHelmet', name: 'Military Helmet', rarity: 'rare',     grid: [2, 2] },
        { id: 'raiderHelmet',   name: 'Raider Helmet',   rarity: 'rare',     grid: [2, 2], pirateOnly: true },
        { id: 'marineHelmet',   name: 'Marine Helmet',   rarity: 'rare',     grid: [2, 2], pirateOnly: true }, // 2026-11-22 (Laurent): the Raider Helmet in white, worn by Ex-Marines [CLAUDE: name, rarity as the Raider's]
        { id: 'rogueHelmet',    name: 'Rogue Helmet',    rarity: 'epic',     grid: [2, 2], pirateOnly: true }
      ],
      // 2026-11-16 (Laurent, R403 to R406): Storage items. grid = size in your grid, inner = [cols, rows] of the grid inside (Laurent's numbers).
      // only: 'weapon' = holds weapons only (R405). A Storage item fits inside another only when its inside is smaller (R404).
      // Found as loot: the category takes the old BAG share of each Sector's odds (bags stay out of the pool). Rarities [CLAUDE placeholders].
      storage: [
        { id: 'leatherPouch', name: 'Leather Pouch', rarity: 'common',   grid: [2, 1], inner: [2, 3] },
        { id: 'metalCase',    name: 'Metal Case',    rarity: 'uncommon', grid: [2, 2], inner: [3, 4] },
        { id: 'rookBag',      name: 'Rook Bag',      rarity: 'rare',     grid: [2, 3], inner: [4, 5] },   // 2026-11-23 (Laurent): stood up like the Black Bag, 2x3 instead of 3x2
        { id: 'weaponBox',    name: 'Weapon Box',    rarity: 'rare',     grid: [4, 2], inner: [5, 7], only: 'weapon' },
        { id: 'largeCase',    name: 'Large Case',    rarity: 'epic',     grid: [3, 3], inner: [10, 10], noWear: true }, // noWear (Laurent 2026-11-16): the one Storage item that cannot be worn
        { id: 'blackBag',     name: 'Black Bag',     rarity: 'uncommon', grid: [2, 3], inner: [4, 4] },   // 2026-11-16 (Laurent): "an uncommon 2x3 that fits 4x4"
        // 2026-11-22 (Laurent, R1260, R1261, keycards-build-plan.md M3): the Keycard Wallet, 1x1 outside, 4 x 3 keycards inside, keycards only
        // (any named key but the Stash Key). noWear [CLAUDE]: a 1x1 wallet does not take the worn Storage slot. Not a random roll until Laurent
        // sets its loot (CONFIG.loot.handPlacedOnly 'storage:keyWallet'); BluuPrints and the traders can still have it.
        { id: 'keyWallet',    name: 'Keycard Wallet', rarity: 'uncommon', grid: [1, 1], inner: [4, 3], only: 'keycard', noWear: true },
        // 2026-11-26 (Laurent): the Craftsman, a compartmentalised case, 2 x 2 outside, 5 x 5 inside, Bolts only (only: 'bolts' = the
        // currency item, CONFIG.hub.currency). Wearable [CLAUDE]. 2026-11-26 (Laurent): Rare, in no loot pool (CONFIG.loot.handPlacedOnly);
        // handled it rattles like a box of bolts (item sound group 'craftsman'), worn it rattles with each step at the Weapon Box's
        // range and loudness (CONFIG.storageNoise: mat 'bolts', rangeCells and volCells 35)
        { id: 'craftsman',    name: 'Craftsman',      rarity: 'rare',     grid: [2, 2], inner: [5, 5], only: 'bolts' },
        // 2026-11-28 (Laurent): two Epic cases that cannot be worn (noWear), quest rewards only (CONFIG.loot.handPlacedOnly; in no
        // trader list). only: 'med' = anything of the Medical category (kits, injectors and the unusable Medical items) [CLAUDE];
        // only: 'gear' = helmets (the Welder Mask too), flashlights and armours
        { id: 'medCase',      name: 'Med Case',       rarity: 'epic',     grid: [2, 2], inner: [5, 5], only: 'med', noWear: true },
        { id: 'portableWardrobe', name: 'Portable Wardrobe', rarity: 'epic', grid: [2, 3], inner: [8, 4], only: 'gear', noWear: true },
        // 2026-11-28 (Laurent: "an early game Storage container for trash: 3x3 for 100 but only for Hardware, Valuables & Rations, and an
        // Ammo case, 2x2 for 5x5 space, only works with ammo"). only: 'trash' = the Hardware (upgrade, Bolts included) and Valuable
        // categories (the Rations are Valuables); only: 'ammo' = any ammo. Common (early game), not worn (noWear), sold by the Matron
        // for 400 Bolts each, never a random roll (CONFIG.loot.handPlacedOnly) (Laurent R1940 to R1943 confirmed; R1942 set the price)
        { id: 'trashCase',    name: 'Trash Case',     rarity: 'common',   grid: [3, 3], inner: [10, 10], only: 'trash', noWear: true },
        { id: 'ammoCase',     name: 'Ammo Case',      rarity: 'common',   grid: [2, 2], inner: [5, 5], only: 'ammo', noWear: true }
      ],
      // 2026-11-17 (Laurent, R446 to R454): Grenades (rules: CONFIG.grenades). All Uncommon (R453); 1x1, stack of 3 [CLAUDE, R453 default]
      grenade: [
        { id: 'nailGrenade',  name: 'Nail Grenade',  rarity: 'uncommon', grid: [1, 1], stack: 3 },
        { id: 'flameGrenade', name: 'Flame Grenade', rarity: 'uncommon', grid: [1, 1], stack: 3 },
        { id: 'noiseGrenade', name: 'Noise Grenade', rarity: 'uncommon', grid: [1, 1], stack: 3 }
      ],
      valuable: [
        { id: 'mre',           name: 'MRE',                  rarity: 'uncommon', grid: [1, 2] },
        { id: 'waterBottle',   name: 'Water Bottle',         rarity: 'rare',     grid: [1, 2] },
        { id: 'ledPicture',    name: 'LED Picture',          rarity: 'rare',     grid: [1, 1] },
        // 2026-11-21 (Laurent): ten named books replace the plain Book (models/book-covers.js: cover = BookCovers id). All Epic but
        // Astropod Ecology (Prime). group 'book': the Epic books share one slot in the roll, then one is chosen (R1120, so they are
        // found as often as the plain Book was); 'valuable:book' on the Loot Board = a random book. 1x1 like the Book [CLAUDE]
        { id: 'bookDawn',      name: 'The Long Dawn',        rarity: 'epic',     grid: [1, 1], group: 'book', cover: 'dawn' },
        { id: 'bookBirds',     name: 'Birds of Old Earth',   rarity: 'epic',     grid: [1, 1], group: 'book', cover: 'birds' },
        { id: 'bookTree',      name: 'The Last Tree',        rarity: 'epic',     grid: [1, 1], group: 'book', cover: 'tree' },
        { id: 'bookStar',      name: 'Starward',             rarity: 'epic',     grid: [1, 1], group: 'book', cover: 'star' },
        { id: 'bookArmoury',   name: 'The Armoury',          rarity: 'epic',     grid: [1, 1], group: 'book', cover: 'armoury' },
        { id: 'bookTides',     name: "Bastion's Tides",      rarity: 'epic',     grid: [1, 1], group: 'book', cover: 'europa' },
        { id: 'bookEngine',    name: 'The Quiet Engine',     rarity: 'epic',     grid: [1, 1], group: 'book', cover: 'engine' },
        { id: 'bookNight',     name: 'Small Hours',          rarity: 'epic',     grid: [1, 1], group: 'book', cover: 'night' },
        { id: 'bookRings',     name: 'The Ringed World',     rarity: 'epic',     grid: [1, 1], group: 'book', cover: 'rings' },
        { id: 'bookAstropod',  name: 'Astropod Ecology',     rarity: 'prime',    grid: [1, 1], group: 'book', cover: 'astropod' },
        { id: 'sunAmulet',     name: 'Sun Amulet',           rarity: 'prime',    grid: [1, 1] },
        { id: 'cigarette',     name: 'Cigarette',            rarity: 'common',   grid: [1, 1], stack: 20 }, // R422 (Laurent 2026-11-16): single cigarettes, stacking to 20
        // 2026-11-16 (Laurent): two cigarette kinds; effects in CONFIG.smoking.kinds. Rarity, size and stack as the Cigarette [CLAUDE]
        { id: 'contraband',    name: 'Contraband',           rarity: 'uncommon',   grid: [1, 1], stack: 20 },
        { id: 'springStick',   name: 'Spring Stick',         rarity: 'rare',   grid: [1, 1], stack: 20 },
        // 2026-11-17 (Laurent): New Performance Cigarettes, purple. Rarity, size and stack as the Cigarette [CLAUDE placeholder]
        { id: 'per4m',         name: 'PER4M',                rarity: 'epic',   grid: [1, 1], stack: 20 },
        // 2026-11-17 (Laurent): seven more Valuables (the Cigarettes pack was a duplicate, removed: R474). Grid sizes [CLAUDE, kept: R472]
        { id: 'rationCrackers', name: 'Ration Crackers',     rarity: 'common',   grid: [1, 1] },
        { id: 'flask',         name: 'Alcohol Flask',        rarity: 'common',   grid: [1, 1] }, // 2026-11-17 (Laurent): replaces the Emergency Hydration Pack; rarity and size kept
        { id: 'drinkingGlass', name: 'Drinking Glass',       rarity: 'uncommon', grid: [1, 1] },
        { id: 'liquor',        name: 'Liquor',               rarity: 'rare',     grid: [1, 2] },
        { id: 'coffee',        name: 'Coffee',               rarity: 'epic',     grid: [1, 1] },
        { id: 'soilJar',       name: 'Jar of Soil',          rarity: 'epic',     grid: [1, 1] },
        { id: 'plushie',       name: 'Plushie Animal',       rarity: 'epic',     grid: [2, 2] },
        // 2026-11-21 (Laurent): Epsis Cola cans (CONFIG.cola). 1x1, no stacking [CLAUDE]
        { id: 'redEpsis',      name: 'Red Epsis Cola',       rarity: 'uncommon', grid: [1, 1] },
        { id: 'blueEpsis',     name: 'Blue Epsis Cola',      rarity: 'uncommon', grid: [1, 1] },
        { id: 'dietEpsis',     name: 'Epsis Diet Cola',      rarity: 'rare',     grid: [1, 1] },
        { id: 'superEpsis',    name: 'Super Epsis Cola',     rarity: 'epic',     grid: [1, 1] },
        { id: 'liteEpsis',     name: 'Epsis Lite',           rarity: 'common',   grid: [1, 1] }, // 2026-11-22 (Laurent): common, heals 5 HP over 20 s
        // 2026-11-25 (Laurent): five more Valuables, junk to sell (none can be eaten: his pick). Worth = what the Matron pays (Laurent);
        // rarity and the 1x1 size [CLAUDE placeholders]
        { id: 'foodPaste',     name: 'Food Paste Tube',      rarity: 'common',   grid: [1, 1] },
        { id: 'pillBottle',    name: 'Empty Pill Bottle',    rarity: 'common',   grid: [1, 1] },
        { id: 'rags',          name: 'Rags',                 rarity: 'common',   grid: [1, 1] },
        { id: 'utensil',       name: 'Utensil',              rarity: 'common',   grid: [1, 1] },
        { id: 'feralTomato',   name: 'Feral Tomato',         rarity: 'rare',     grid: [1, 1] } // food (its item sound), not eaten
        // 2026-11-23 (Laurent): the BPHS and the Light Stick moved to Hardware (upgrade)
      ],
      // 2026-11-17 (Laurent): Medical items that cannot be used (unusable: no heal, nothing in hand to use). A Med roll of their rarity
      // picks among the usable meds and these, each equally likely (R220). Grid sizes [CLAUDE placeholders]
      med: [
        { id: 'testTubes',     name: 'Test Tubes',           rarity: 'rare',     grid: [1, 1], unusable: true },
        { id: 'bloodSample',   name: 'Blood Sample',         rarity: 'epic',     grid: [1, 1], unusable: true },
        { id: 'surgeryTools',  name: 'Surgery Tools',        rarity: 'epic',     grid: [2, 1], unusable: true },
        { id: 'antibiotics',   name: 'Antibiotic Pill Bottle', rarity: 'epic',   grid: [1, 1], unusable: true }
      ],
      // 2026-11-17 (Laurent): weapon attachments (CONFIG.attachments). Still out of the loot pool (outOfPool), so never rolled in
      // containers; BluuPrints Free loot can place one ('attachment:redDot'). Rarity Uncommon (R580); stays out of the loot pool until there are more attachments (R581)
      // 2026-11-21 (Laurent): the other fifteen attachments (CONFIG.attachments.items). Rarities and the 1x1 grid size are [CLAUDE placeholders]
      attachment: [ // 2026-11-21 (Laurent): the Silencer, Suppressor, Longsight, Ext. Mag, Fast Mag, Ext. Clip and the four stocks are 2x1 (were 1x1)
        { id: 'redDot',        name: 'GDS',                  rarity: 'uncommon', grid: [1, 1] }, // the Green Dot Sight, now "GDS" (Laurent 2026-11-21); id kept so saves still load
        { id: 'hoverdot',      name: 'Hoverdot',             rarity: 'uncommon', grid: [1, 1] },
        { id: 'longsight',     name: 'Longsight',            rarity: 'rare',     grid: [2, 1] },
        { id: 'apex',          name: 'Apex Sight',           rarity: 'rare',     grid: [1, 1] },
        { id: 'extMag',        name: 'Ext. Mag',             rarity: 'uncommon', grid: [2, 1] },
        { id: 'fastMag',       name: 'Fast Mag',             rarity: 'uncommon', grid: [2, 1] },
        { id: 'drumMag',       name: 'Drum Mag',             rarity: 'rare',     grid: [2, 2] }, // 2026-11-21 (Laurent): the Carbine, Rare, double the magazine, 2x2
        { id: 'extClip',       name: 'Ext. Clip',            rarity: 'uncommon', grid: [2, 1] }, // 2026-11-21 (Laurent): Clips are for the Whisper and other Ballistic pistols, Mags for the Carbine and bigger guns
        { id: 'fastClip',      name: 'Fast Clip',            rarity: 'uncommon', grid: [1, 1] },
        { id: 'foregrip',      name: 'Foregrip',             rarity: 'common',   grid: [1, 1] },
        { id: 'laserTip',      name: 'Laser Tip',            rarity: 'uncommon', grid: [1, 1] },
        { id: 'xls6RedLaser',  name: 'XLS-6 Red Laser',      rarity: 'epic',     grid: [1, 1] }, // 2026-11-21 (Laurent): gun only; Epic (R1078); 1x1 like every flashlight (Laurent 2026-11-22, R1315)
        { id: 'suppressor',    name: 'Suppressor',           rarity: 'rare',     grid: [2, 1] },
        { id: 'silencer',      name: 'Silencer',             rarity: 'epic',     grid: [2, 1] }, // 2026-11-21 (Laurent): round, cyberpunk; shots all but silent; Epic (Laurent, R1125) [CLAUDE placeholder: 1x1]
        { id: 'compensator',   name: 'Compensator',          rarity: 'uncommon', grid: [1, 1] },
        { id: 'flashHider',    name: 'Flash Hider',          rarity: 'common',   grid: [1, 1] },
        { id: 'choke',         name: 'Choke',                rarity: 'uncommon', grid: [1, 1] },
        { id: 'elbowLock',     name: 'Elbow Lock',           rarity: 'uncommon', grid: [2, 1] },
        { id: 'ergoGrip',      name: 'Ergo Grip',            rarity: 'common',   grid: [2, 1] },
        { id: 'predator',      name: 'Predator Stock',       rarity: 'rare',     grid: [2, 1] },
        { id: 'lightStock',    name: 'Light Stock',          rarity: 'uncommon', grid: [2, 1] }
      ]
    },
    // A5 table 6 [FIXED: R27]. Found weapons come with an empty magazine.
    weaponsByRarity: { common: ['p9', 'whisper', 'torch', 'shiv', 'muncher', 'torchPirate', 'crowbar', 'simplePistol'], uncommon: ['arc', 'flare', 'carbine', 'smg', 'pocketShotgun', 'blaster', 'welder', 'pipe' /* 2026-11-28: the Pipe, Uncommon as the item was [CLAUDE] */], rare: ['bulkhead', 'pulse', 'axe', 'hammer', 'bullpup', 'rifle', 'pulseCannon'], epic: ['furnace', 'coil'], prime: ['hydra'] }, // 2026-11-21 new weapons' rarities [CLAUDE placeholders]; // melee: Shiv Common, Axe and Hammer Rare (Laurent)
    // 2026-11-21 (Laurent) [FIXED]: Plasma Charges (every kind) and the Plasma weapons are never random loot: no container, rack,
    // ??? box, Pirate or creature drop rolls them. They come only where Laurent places them himself (a map's ammo spot or a container's
    // fixed contents, by exact key such as 'ammo:plasma:quantum' or 'weapon:coil'). Map and furnishing passes never add them.
    // Keys: 'ammo:<type>' (every kind of that type) or 'weapon:<id>'. Traders are not loot (The Old Man's stock is separate).
    handPlacedOnly: ['valuable:feralTomato' /* 2026-11-27 (Laurent): Feral Tomatoes only on the Hydroponics planters (CONFIG.loot.tomatoSpawn), never a random roll or shelf pool */, 'upgrade:lightstick' /* 2026-11-23 (Laurent): Light Sticks from the Scrapper only, never random loot */, 'storage:keyWallet', 'storage:medCase', 'storage:portableWardrobe' /* 2026-11-28 (Laurent): quest rewards only */, 'storage:trashCase', 'storage:ammoCase' /* 2026-11-28 [CLAUDE]: from the Matron only */, 'storage:craftsman' /* 2026-11-26 (Laurent): never a random roll; 2026-11-28 (Laurent) out of every pool too */, 'storage:weaponBox' /* 2026-11-28 (Laurent): never a random roll, in no pool, 400 Bolts in the shops */, 'ammo:plasma', 'weapon:arc', 'weapon:pulse', 'weapon:coil', 'weapon:blaster', 'weapon:welder', 'weapon:pulseCannon', 'weapon:hydra', 'weapon:carbineQ' /* 2026-11-28 (Laurent): the Marine Carbine only from the Ex-Marine's drop, in no loot pool */], // pulseCannon, hydra:: the 2026-11-21 Plasma weapons, same rule
    sectorLimits: {},        // 2026-11-12: meds, ammo, keys by Loot Board key, e.g. 'med:common:instant': ['medical'], 'ammo:fuel': [...], 'key:uncommon': [...]
    weaponSectors: {},       // 2026-11-12: e.g. coil: ['security'] limits a weapon to those Sectors (none listed = every Sector)
    realWeapons: ['p9', 'whisper', 'bulkhead', 'carbine', 'torch', 'furnace', 'flare', 'arc', 'pulse', 'coil', 'shiv', 'axe', 'hammer', 'muncher', 'torchPirate', 'crowbar', 'pipe', 'blaster', 'welder', 'pulseCannon', 'smg', 'rifle', 'bullpup', 'simplePistol', 'pocketShotgun', 'hydra'], // R41: every found weapon is real
    // Grid size [w, h] per weapon (Laurent, A3 r2 Q1): small weapons 2x1; Coil, Axe, Hammer 4x1; every other weapon 2x3
    // 2026-11-12 (Laurent: "Shiv is way too big, have it be 2x1"): Shiv 2x3 -> 2x1
    weaponGrid: { p9: [2, 1], muncher: [2, 1], torchPirate: [2, 1], whisper: [2, 1], arc: [2, 1], torch: [2, 1], shiv: [2, 1], crowbar: [3, 1], pipe: [3, 1], flare: [2, 1], coil: [4, 1], axe: [4, 1], hammer: [4, 1],
      bulkhead: [1, 3], carbine: [2, 3], furnace: [2, 3], pulse: [2, 3],
      // 2026-11-21 new weapons [CLAUDE: by size against the ones above]
      blaster: [2, 1], welder: [2, 1], simplePistol: [2, 1], pocketShotgun: [3, 1], smg: [2, 2], bullpup: [2, 3], rifle: [4, 1], pulseCannon: [2, 3], hydra: [2, 3] }, // 2026-11-12 (Laurent): Flare Pistol same size as the P-9, Bulkhead 1x3
    // Grid size [w, h] of the placeholder "??? item" boxes, by rarity (A5 tables 8, 9, 11, 12; attachments and upgrade items: Claude default)
    unknownGrid: {
      valuable:   { common: [1, 1], uncommon: [1, 1], rare: [1, 2], epic: [2, 2], prime: [2, 2] },
      armour:     { common: [2, 2], uncommon: [2, 2], rare: [2, 2], epic: [2, 2], prime: [2, 2] }, // R414: all 2x2
      bag:        { common: [2, 2], uncommon: [2, 2], rare: [2, 3], epic: [2, 3], prime: [3, 3] },
      key:        { uncommon: [1, 1], rare: [1, 1], epic: [1, 1] },
      attachment: { uncommon: [1, 1], rare: [1, 1], epic: [1, 1], prime: [1, 1] },
      upgrade:    { rare: [1, 2], epic: [1, 2], prime: [1, 2] },
      bio:        { common: [1, 1], uncommon: [1, 1], rare: [1, 2], epic: [2, 2], prime: [2, 2] } // same as valuables
    },
    // A5 table 5: ammo is always Common, 1x1, found in these stacks
    // R386/R387 (2026-11-16): Shells (Bulkhead, Mulcher) stack like Ballistics Rounds: 10 a find, 30 a cell; ammo finds split evenly
    // between the types listed here (the order is the order everywhere: loot rolls, Loot Board, BluuPrints, item viewer)
    ammoFound: { light: 20, heavy: 20, shells: 10, fuel: 60, plasma: 10, flare: 2 }, // flare: Flares a find (2026-11-21) [CLAUDE]
    keyLevel: { uncommon: 1, rare: 2, epic: 3 }, // R208: a found key's level follows its rarity (Level 1 Uncommon, 2 Rare, 3 Epic)
                             // 2026-11-22 (R1246): key levels are gone; kept only so old saves load. No level key is made any more
    rarityLabel: { unique: 'Key' }, // 2026-11-22 (R1252): every key has the rarity "Key" (id 'unique', its green); shown in place of the id
    ammoName: { light: 'LIGHT ROUNDS', heavy: 'HEAVY ROUNDS', shells: 'SCRAP SHELLS', fuel: 'FUEL CELLS', plasma: 'PLASMA CHARGES', flare: 'FLARES' },
    stackLimit: { light: 60, heavy: 60, shells: 30, fuel: 200, plasma: 20, flare: 6 }, // flare: Flares of one colour in one cell [CLAUDE] // most of one family in one cell (D6 "up to a limit"; Claude default); not used by cellSize families
    // 2026-11-13 (Laurent): Fuel Cells and Plasma Charges do not stack. Each is its own item in its own cell holding this many units
    // (a pickup is one item of its ammoFound size; a loadout or refill is split into items of this size). Reloading a Fuel or Plasma
    // weapon loads the fullest item and throws away what was left in the magazine (CONFIG.weapons dropClip, Tarkov style).
    cellSize: { fuel: 60, plasma: 10 }
  },

  // A5 table 7: meds (rarity = efficiency [FIXED]). name: shown in the grid, prompts and tooltips (Laurent 2026-11-17 [FIXED]).
  // heal: HP (5 per bar at maxHp 50 / hpBars 10). time: s the heal takes (0 = instant). useTime: s to use it (can walk, can't shoot).
  // full: heals to max. extraBars / extraTime: bars above max that drain first and fade (Epic). shield: s with no
  // contact damage (Prime instant). regenEvery: after the heal, +1 bar every this many s for the rest of the run (Prime over time).
  // 2026-11-21 (Laurent): the effects swapped. Instant: the Kits (Basic Medkit, Combat Kit, First Aid Kit, Injury Kit: 10, 20, 30, 40 HP) and the Premium Kit (100 HP). Over time: the Injectors and Stims (Painkiller, Combat, Collagen, Experimental: 15, 25, 40, 50 HP over 10, 10, 12, 10 s) and the Cocktail Stim (100 HP over 20 s, stamina boost kept). The slot keys (instant / overTime) stay with each item's name and look; time decides how it heals.
  // Before 2026-11-21: HP instant / over time: Common 10 / 15, Uncommon 20 / 25, Rare 30 / 40, Epic 40 / 50, Prime 60 / 100.
  // Epic extra bars, Prime shield and Prime run-long regen dropped (the HealthRules code for them stays, unused).
  meds: {
    common:   { instant: { name: 'Painkiller Injector', heal: 15, time: 10 },  overTime: { name: 'Basic Medkit', heal: 10, time: 0, bleedPatch: 1 }, useTime: 3.0, grid: [1, 1],
                bandage: { name: 'Bandages', heal: 0, time: 0, bleedPatch: 2, grid: [1, 1] } }, // 2026-11-28 Bleeds (Laurent): -2 stacks
    uncommon: { instant: { name: 'Combat Injector', heal: 25, time: 10 },  overTime: { name: 'Combat Kit', heal: 20, time: 0, bleedPatch: 2 }, useTime: 2.5, grid: [1, 1],
                tourniquet: { name: 'Tourniquet', heal: 0, time: 0, bleedPatch: 3, grid: [1, 1] } }, // 2026-11-28 Bleeds (Laurent): -3 stacks
    rare:     { instant: { name: 'Collagen Stim', heal: 40, time: 12 },  overTime: { name: 'First Aid Kit', heal: 30, time: 0, bleedPatch: 3 }, useTime: 2.0, grid: [1, 2],
                // 2026-11-17 (Laurent): the Injector, a third Rare med: no health, the PER4M stamina boost (80 s, not the PER4M's 300 s: Laurent 2026-11-21), and for slowResist.time s every
                // slow on the player is cut by slowResist.cut, in strength and length (0.4: the hurt slow x0.5 for 2 s becomes x0.7 for 1.2 s). Found like the other Rare meds: a Rare
                // Med roll picks instant, over time, Injector or Test Tubes, each equally likely (R220). Look: white, lab-made (item-models.js).
                injector: { name: 'Adrenaline Stim', heal: 0, time: 0, staminaBoost: { time: 80, mul: 0.5 }, slowResist: { time: 20, cut: 0.4 } },
                hemoband: { name: 'Hemoband', heal: 0, time: 0, bleedPatch: 4, grid: [1, 1] } }, // 2026-11-28 Bleeds (Laurent): -4 stacks
    epic:     { instant: { name: 'Experimental Stim', heal: 50, time: 10 },  overTime: { name: 'Injury Kit', heal: 40, time: 0, bleedPatch: 4 }, useTime: 1.5, grid: [1, 2],
                coagulant: { name: 'Coagulant', heal: 0, time: 0, bleedPatch: 5, bleedImmune: 30, grid: [1, 1] } }, // 2026-11-28 Bleeds (Laurent): an Epic Stim, -5 stacks and no new stack for 30 s
    // Prime instant: + the PER4M stamina boost (stamina costs and drains x mul for time s; same mul as the PER4M, 120 s: Laurent 2026-11-21).
    // Prime over time: pool: the 100 HP is a store; healing pauses at full and starts again if you are hurt, until the store or the
    // time runs out (Laurent 2026-11-17). time 20 s = 5 HP (1 bar) a second [CLAUDE].
    prime:    { instant: { name: 'Cocktail Stim', heal: 100, time: 20, staminaBoost: { time: 120, mul: 0.5 } },
                overTime: { name: 'Premium Kit', heal: 100, time: 0, bleedPatch: 5 }, useTime: 1.0, grid: [1, 2] }
  },
  // 2026-11-28 (Laurent): Bleeds. bleedPatch on a med: stacks it takes off (kits 1 per rarity step, R1927: Basic 1 .. Premium 5;
  // the Injectors and Stims none). bleedImmune: s with no new stack (Coagulant). The four Bleed meds heal no HP [CLAUDE]; their use
  // time is their rarity's useTime, like every med; grid 1 x 1 [CLAUDE]. rules/bleed.js (BleedRules), game.js bleed*, pirates.js bleedStep.

  bleed: {
    on: true,
    hpPerStack: 1,           // HP each stack takes every `every` s (Laurent)
    every: 3,                // s
    decayEvery: 600,         // s: one stack goes away by itself every 10 minutes (Laurent). The clock keeps running when a stack is
                             // added, and starts again from 0 once you have none [CLAUDE]
    maxStacks: 0,            // most stacks at once; 0 = no limit [CLAUDE]
    chance: 1 / 6,           // a hit from an enemy that takes health (R1925: a hit the armour layer soaks whole never rolls) adds a stack
    // Chances by source, used when the weapon or ammo kind has no bleedChance of its own. A weapon (CONFIG.weapons.<id>.bleedChance,
    // the Shiv 1/4) or an ammo kind (CONFIG.ammoKinds.<family>.<kind>.bleedChance) wins over these. Pirate guns read their own weapon.
    sources: {
      pirateMelee: 1 / 4,    // a Pirate's blow (Laurent)
      astropod: 1 / 6, mangler: 1 / 6, manglerBlast: 1 / 6, // Astropod and Mangler bites, the Mangler's death blast [CLAUDE: the base chance]
      thrown: 1 / 6, blast: 1 / 6, // what you throw at a Pirate, your grenades on a Pirate [CLAUDE: the base chance]
      pirate: 1 / 6          // a Pirate's round when its gun has no bleedChance
    },
    // Never a roll (R1924: drains never cause Bleed): Leeches, the Centipede bite, hatchlings, Astropods biting a Pirate, fire patches,
    // flame streams (the Cutting Torch), live cables, falls, coughs, water shocks, your own grenades on you. Hit kinds on a Pirate that never roll:
    noRollKinds: ['stream', 'burn', 'burnWall', 'leech'],
    sameHit: 0.05,           // s: hits from one shooter inside this roll once (a shotgun's pellets are one hit) [CLAUDE]
    immuneStopsLoss: false,  // Coagulant: false = its 30 s only stop new stacks (stacks left still bleed) [CLAUDE]
    hurtSlow: false,         // a Bleed tick gives the hurt slow (CONFIG.player.hurtSlow)? [CLAUDE: no]
    flash: 0.18,             // red edge flash on each of your Bleed ticks (R1926) [CLAUDE]
    // A bleeding Pirate squirts blood (bleed-fx.js): a spurt every `pulse` s (shorter with more stacks, down to pulseMin), `drops` droplets
    // each (+ dropsPerStack a stack, at most dropsMax), thrown out `speed` m/s from a wound at `chest` m up the body [CLAUDE: all numbers]
    squirt: { on: true, pulse: 1.4, pulseMin: 0.45, pulseStep: 0.2, drops: 5, dropsPerStack: 2, dropsMax: 16, speed: 2.2, spread: 0.45,
              chest: 1.15, size: 0.016, life: 1.2, gravity: 9.8, colour: 0x7a0a08, glow: 0x160000, cap: 400 },
    hud: { label: 'BLEEDING' } // the stack count beside the health bar (R1926); the status row in the inventory reads `BLEEDING x3` [CLAUDE: wording]
  },

  inventory: {
    // 2026-11-27 (Laurent): splitting a stack in the stash (invui.js): shift-drag takes `share` off at once (a shift-click is still the
    // quick move), alt-drag asks how many when you let go (1 to the whole stack, `share` filled in)
    split: { on: true, share: 0.5 }, // [CLAUDE] share: half (rounded down, at least 1; the bigger part stays)
    // 2026-11-21 (Laurent, R1033 B): the item Dossier (dossier.js). Double-click an item anywhere in the inventory screen (stash, grids,
    // slots) or press the left stick on it: a panel slides in from the right with the turning model, stats and a description.
    // Right-click does what double-click did before (use, equip, open a case, stash to inventory); R1035, R1036.
    dossier: {
      width: 400,            // px on screen [CLAUDE, from the look sheet]
      spin: 0.35,            // rad / s the model turns by itself until you drag it [CLAUDE]
      bars: 10,              // segments in a stat's bar [CLAUDE]
      dblTime: 0.4, dblPx: 6, // two presses on one item within this many s and px open it [CLAUDE]
      partPx: 60,            // 2026-11-22: px of a part's square (attachments, ammo, head light, battery) [CLAUDE]
      // Description text per item (R1034 open: none written yet). Key: a loot item's id ('toolbox'), 'weapon:<id>', 'med:<rarity>:<kind>',
      // 'ammo:<family>' or 'ammo:<family>:<kind>', 'key:<level>' or the unique key's name ('Stash Key'). Missing: todoText shows.
      descriptions: {},
      todoText: 'TODO_DESC: no description written for this item yet.'
    },
    // 2026-11-21 (Laurent; R1037 type, R1038 right-click trades, R1039 nine colours, R1040 containers too): item tags. In the Dossier
    // the player toggles coloured dots on an item TYPE; the dots show on its tiles in every grid (inventory, stash, containers,
    // TRADERS tab), never on loose loot. Colours: every distinct colour of the UI palettes (CONFIG.ui.palettes), read from the
    // palette so a palette change carries over. Order and names [CLAUDE]. Kept in the save (`tags`); a test run keeps them in this browser.
    tags: {
      colours: [
        { id: 'amber',  palette: 'player',   slot: 'main',   name: 'Amber' },
        { id: 'red',    palette: 'player',   slot: 'second', name: 'Red' },
        { id: 'white',  palette: 'player',   slot: 'third',  name: 'White' },
        { id: 'blue',   palette: 'doctor',   slot: 'main',   name: 'Blue' },
        { id: 'purple', palette: 'matron',   slot: 'main',   name: 'Purple' },
        { id: 'teal',   palette: 'matron',   slot: 'second', name: 'Teal' },
        { id: 'pink',   palette: 'matron',   slot: 'third',  name: 'Pink' },
        { id: 'lime',   palette: 'scrapper', slot: 'main',   name: 'Lime' },
        { id: 'steel',  palette: 'scrapper', slot: 'second', name: 'Steel' }
      ],
      dotPx: 8               // a dot's size on a tile; they stack down the tile's right edge, a second column when they run out [CLAUDE]
    },
    cols: 5, rows: 4,        // D6: 5 x 4 with no bag
    boxMinCell: 26,          // unused since 2026-11-20 (Laurent: every grid cell is cellPx, always; a long loot list scrolls)
    cellPx: 58,              // size of one grid cell on screen
    wornPanelPx: 440,        // 2026-11-16 (R420): the worn Storage item's grid, under yours, is at most this wide on screen; since 2026-11-20 the cells stay cellPx and a wider bag scrolls
    wornPanelTall: 250,      // 2026-11-16: and at most this tall (a taller bag scrolls, 2026-11-20) [CLAUDE]
    nick: { max: 20 },       // 2026-11-28 (Laurent: name storage items) [CLAUDE]: the most letters in a storage item's own name (it.nick)
    maxCases: 6,             // 2026-11-28 (Laurent: several storage windows open at once) [CLAUDE]: at most this many open Storage items (inventory, stash, trader screens); opening one more closes the oldest
    casePanelPx: 580,        // 2026-11-16 (Storage items): an open Storage item's grid is at most this tall / wide on screen (since 2026-11-20 a bigger one scrolls; cells stay cellPx); 2026-11-18 (Laurent, bigger): was 440
    boxPanelPx: 540,         // 2026-11-18 (Laurent, bigger): the container (search) panel's width on screen; was 360. Both panels drag by their title bar
    caseCellMin: 16, caseCellMax: 96, // unused since 2026-11-20: a resized case panel scrolls its grid; cells stay cellPx (Laurent)
    // 2026-11-16 (Laurent): Quick slots under the WEAPON slots. Place an item in one (it leaves the grid); its number key uses a med or
    // Batteries at once and takes anything else in hand (like G); the same key again puts a held item back. Pad: D-pad left / right
    // step to the previous / next filled slot and do the same. Not weapons, ammo or Storage items [CLAUDE].
    quick: {
      keys: ['Digit3', 'Digit4', 'Digit5', 'Digit6'], // [FIXED: Laurent, 4 slots on keys 3 to 6]
      labels: ['3', '4', '5', '6'],                    // shown on each slot
      padPrev: 14, padNext: 15                         // D-pad left / right [FIXED: Laurent]. On screen: 2 x 2 under the WEAPON slots [CLAUDE]
    },
    // 2026-11-24 (Laurent): the LIGHTER is part of the player's gear, a slot of its own in the inventory's left column. It can't be
    // moved and can't be lost on any difficulty [FIXED]: it is not an item in any grid, so nothing can take it, drop it or strip it on
    // death. Its picture is the in-game lighter model (smoking.js makeLighter, in CONFIG.smoking.view.lighterColour).
    lighterSlot: { name: 'LIGHTER', w: 2, h: 1, info: 'ALWAYS WITH YOU', none: 'FROM THE OLD MAN', // slot size in cells and the line under it; none: under the empty slot before the quest gives it [CLAUDE]
      tip: 'Your lighter (V / hold D-pad down). Part of your gear: it can\'t be moved and is never lost.' }
  },

  // Noise radius in metres for each sound the player makes (D3). Used by Astropods from M3.
  noise: {
    search: 3,            // R356 [Laurent, placeholders approved]: searching a container, each item revealed
    reload: 4,            // starting a reload
    heal: 3,              // starting to use a med
    walk: 5,
    sprint: 10,
    crouchWalk: 0,
    jumpLand: 8,
    door: 6,              // 2026-11-12 [Laurent]: a normal door is heard at 6 m (was 12)
    doorJammed: 12,       // 2026-11-12 [Laurent, R236]: a jammed door grinds, heard at 12 m, opening and closing
    melee: 12,
    gunshot: 30,
    cough: 30,            // R427 [FIXED: Laurent 2026-11-16]: a cough after too long a drag is heard up to 30 m
    burp: 8,              // 2026-11-21 (Laurent): the burp after tossing a can, heard 8 m from the player [FIXED]
    canOpen: 10,          // 2026-11-21 (Laurent: attracts enemies): an Epsis Cola tab popping [CLAUDE number]
    drink: 5,             // 2026-11-21 (Laurent: attracts enemies): each swallow while drinking [CLAUDE number]
    chew: 3,              // 2026-11-23: each bite of a Ration, as loud as starting a med [CLAUDE number]
    canClatter: 8,        // 2026-11-21: the tossed can landing, heard where it lands [CLAUDE number]
    // Weapon test (A3 r2 proposals)
    suppressed: 7,        // Whisper; 2026-11-11 [Laurent: "less sound"]: 12 -> 7 m
    silenced: 0,          // 2026-11-21 (Laurent): a gun with the Silencer: no enemy hears the shot [FIXED]
    shotgun: 45,
    torch: 15,            // streams make this sound every streamNoiseEvery s while firing
    flamer: 30,
    flarePop: 8,
    flareLure: 20,        // the stuck flare, every lureInterval s (Red, Green, Yellow: Astropods and Pirates go and check it)
    flareLureBlue: 40,    // 2026-11-22 (Laurent): the Blue Flare is the Astropod magnet: a long-range lure only Astropods hear (kind flare.podsOnly) [CLAUDE: 40 m]
    arcSnap: 10,
    pulse: 12,
    coil: 10,
    coilCharged: 35,
    // Melee weapons (A3 r3 proposal)
    shiv: 8, axe: 14, hammer: 18, axeSweep: 16, hammerSmash: 30,
    crowbar: 11,          // 2026-11-17: the Crowbar's blow [CLAUDE]
    pipe: 11,             // 2026-11-28: the Pipe's blow, as the Crowbar's [CLAUDE]
    pry: 26,              // 2026-11-17 (Laurent: "makes a ton of noise"): prying a door, heard this far, every doors.pry.noiseEvery s [CLAUDE number]
    streamNoiseEvery: 0.25,
    stepInterval: { walk: 0.5, sprint: 0.34, crouch: 0.65 } // s between footsteps
  },

  // 2026-11-26 (Laurent): the Storage item worn in the BAG slot makes noise as you move, more the bigger it is. Each walking or
  // sprinting step plays a rustle (fabric) or a creak (metal) under it, from his two recordings (assets/audio/steps/bagCloth-n,
  // bagMetal-n, cut by src/tools/cut-step-sounds.sh), and the step is heard addPerCell m farther per cell inside the item (rules/bag-noise.js).
  // Crouched steps are unchanged (no sound, no extra range) [FIXED: Laurent]. A walk on the speed gauge scales both with its tick
  // (the bottom tick is a crouched step). Sizes (cells inside): Leather Pouch 6, Metal Case 12, Black Bag 16, Rook Bag 20, Weapon Box 35.
  // Numbers [CLAUDE], to tune by ear and in play.
  storageNoise: {
    on: true,
    addPerCell: { walk: 0.12, sprint: 0.2 }, // m added per inside cell: Leather Pouch +0.7 m walking (5 m step), Weapon Box +4.2 m walking, +7 m sprinting (10 m step)
    maxAdd: 8,                // m: the most any Storage item adds
    // 2026-11-26 (Laurent: "Make the rook bag and the black bag's hearing range numbers much lower. A bit higher than leather pouch but
    // not by much"): the cells these count as for the range only (the rustle's loudness still goes by their real size). Pouch 6 cells:
    // walk 5.7, sprint 11.2 m; Black Bag as 7: 5.8, 11.4 m; Rook Bag as 8: 6.0, 11.6 m [CLAUDE numbers]
    rangeCells: { blackBag: 7, rookBag: 8, craftsman: 35 }, // craftsman 2026-11-26 (Laurent): heard as far as the Weapon Box (35 cells)
    volCells: { craftsman: 35 }, // 2026-11-26 (Laurent): the cells an item counts as for the step sound's loudness only (the Craftsman as loud as the Weapon Box)
    // the base sound of each wearable Storage item (others: cloth). bolts (2026-11-26, the Craftsman): Laurent's box of nails being
    // shaken, assets/audio/steps/bagBolts-n (cut by src/tools/cut-step-sounds.sh)
    mat: { leatherPouch: 'cloth', metalCase: 'metal', rookBag: 'cloth', weaponBox: 'metal', blackBag: 'cloth', craftsman: 'bolts' },
    // the rustle's loudness: vol x (size share, 0 at minCells .. 1 at fullCells) between minVol and 1; x 0.6 walking, x 1 sprinting (and the gauge)
    vol: { cloth: 0.35, metal: 0.3, bolts: 0.3 /* [CLAUDE] as metal, by ear */ }, minVol: 0.35, minCells: 6, fullCells: 35, walkVol: 0.6,
    pitch: 0.08, volVar: 0.15 // take-to-take wobble
  },

  // ---- Pirates (2026-11-13, pirate-build-plan.md; Laurent R249 to R268, R342 to R350) ----
  // Every number marked (placeholder) is a CLAUDE default to tune in playtests (R261: "detection numbers will have to be tested").
  // Stats are COPIED from CONFIG.player and CONFIG.noise on 2026-11-13 and live here on their own, so the two are tweaked separately (R262).
  pirates: {
    enabled: true,           // false: no Pirate ever spawns (the spawner, ?pirates and the debug buttons do nothing)
    fastLookups: true,       // 2026-11-24 performance [CLAUDE]: Pirates' sight, light and shot rays read only the boxes near the line (box grids), the ambush room pick counts props once and searches routes once; false: as before (same answers, for comparing)
    test: false,             // test switch (also set by ?pirates in the page address): first Pirate at testFirstAt, short gaps. Never on in a real run
    testFirstAt: 6,          // s into the run: first test spawn
    testGap: [25, 40],       // s: gap between test spawns [min, max]
    modelOption: 'B',        // PirateModel option id (R351: B, Leather coat, eye mask)
    useModel: true,          // true: draw PirateModel / PirateAnim (look picked, R351); false: the grey-box humanoid
    typeMarks: true,         // PirateModel option: the one small look difference per type (R350); Laurent may switch it off
    deathAnimTime: 3,        // s a dead Pirate's model keeps playing its fall (PirateAnim dead lasts 0.5 s since 2026-11-17, then settles) [2026-11-13 playtest fix]
    deathTurnTime: 0.3,      // s a dying Pirate takes to turn toward (or away from) where its last hit came from as it falls (2026-11-18, Laurent: it falls away from the hit) [CLAUDE]
    corpseLootBack: 0.3,     // m (toward where the body falls, since 2026-11-18) from where it stood: the dead body's loot point, under the chest (the model falls backwards, hips where it stood) [2026-11-13 playtest fix]
    // 2026-11-28 (Laurent: "Should be able to loot pirates that die on top of props or containers"): the body's loot box sits at the height
    // it died at (on a crate, a counter, a locker); aimed at together with the container under it, the one the view ray meets first wins (Loot.target).
    ffa: true,               // R256: Pirates attack each other (free for all). false: they never attack each other. Raiders never attack Raiders either way (R346)
    lootCorpses: false,      // false: Pirates leave dead Pirates alone (the player finds the loot); true: they strip corpses too (placeholder)

    // Stats (copied from the player's, R262)
    maxHp: 50,               // HP (player 50): the fallback for a type with no hpByType entry
    hpByType: { rat: 80, seeker: 80, bandit: 80, hunter: 120, raider: 150, mercenary: 120, exMarine: 150, rogue: 250 }, // 2026-11-28 [FIXED: Laurent; third pass, was 75/75/75/100/125/100/125/200, first 60/60/60/80/100/80/100/150] (Marine = exMarine; Raider leaders are Raiders)
    armourLevel: 0,          // Armour Level of body and head (player 0): ballistic pellets are not halved
    radius: 0.35,            // m, collision size
    eyeHeight: 1.6,          // m
    crouchEyeHeight: 1.0,    // m (Rat)
    height: 1.8,             // m, the model's height (hit spheres below)
    hurtSlow: { factor: 0.5, time: 2.0 }, // half speed for 2 s after a hit, as the player
    noise: { walk: 5, sprint: 10, crouch: 0 }, // m heard (the same sounds as the player's, R249); the Bandit's sprint is the loud one
    stepInterval: { walk: 0.5, sprint: 0.34, crouch: 0.65 }, // s between footsteps
    stepSoundRange: 30,      // m: a Pirate's footstep fades to nothing at this distance. 2026-11-28 (Laurent: "Reduce pirate's footstep range to 30m"): 40 -> 30. 2026-11-23 (Laurent: "heard very well across walls and closed doors"): 16 -> 28; 2026-11-28 (Laurent: "much much clearer, even through walls or a closed door"): 28 -> 40 [CLAUDE number]
    // 2026-11-23 (Laurent): a Pirate's steps through a closed door lose less than other sounds (CONFIG.audio.mix: -9 dB under 600 Hz) [CLAUDE numbers]
    // 2026-11-28 (Laurent: "much much clearer ... even when through walls or a closed door"): the door costs almost nothing (1100 Hz, -3 dB ->
    // 2400 Hz, -1 dB) and falloffPow 0.8 (other sounds 1.5) keeps them loud farther out: at 14 m about 10 dB louder than before [CLAUDE numbers]
    stepSound: { cue: 'pirateStep', doorMuffleHz: 2400, doorMuffleDb: -1, falloffPow: 0.8 },
    // 2026-11-23 (Laurent: "add noises when a Pirate is in a room adjacent to the player ... people doing things around them"). A Pirate
    // in another room than yours (pieces of one room count as one; R1356: "distance based, not room adjacent based"), within range m, in one of `modes`,
    // makes a noise every `every` s (rolled each time): drop (something clattering to the deck, a random object), bump (its boot or gun
    // knocking a prop), reload (its weapon's reload, even with a full mag), mutter (a line to itself: Laurent's recordings in `lines`,
    // skipped until they exist). Weights per mode. gap: s between two such noises from any Pirates. Only you hear them (no AI noise).
    // [CLAUDE numbers]
    nearby: {
      on: true,
      modes: ['wander', 'loot'],
      every: [6, 14],
      firstIn: [2, 6],         // s after it first comes next door
      gap: 2.5,
      range: 26,
      weights: {
        loot:   { drop: 4, bump: 2, reload: 1, mutter: 2 },
        wander: { drop: 1, bump: 3, reload: 2, mutter: 2 }
      },
      reloadGap: 0.75,         // s between the mag coming out and going in
      quietTypes: ['rat'],     // never mutter (the Rat says nothing, CONFIG.pirates.voice)
      // Mutter lines: recordings (embed-voices.sh: assets/audio/voice-mutter-1.mp3 -> voiceMutter1). R1355 (Laurent): until he records his
      // lines, short clips of a muffled-talking download (voiceMutter): one speech phrase of `clips` [from, to] s, cut to maxLen s.
      // A file with no clips entry plays whole. Phrases found by silence detection (-38 dB, 0.25 s) [CLAUDE]
      mutter: {
        files: ['voiceMutter'],
        clips: { voiceMutter: [[0.02, 3.75], [4.09, 5.46], [5.95, 8.0], [8.61, 9.26], [9.64, 10.43], [11.02, 11.52], [12.43, 14.73], [15.68, 16.77], [17.06, 18.8]] },
        maxLen: 2.6,
        style: { vol: 0.9, rate: 1.0, hp: 150, lp: 7000, drive: 0 }
      }
    },
    // 2026-11-24 (Laurent): walkie-talkies (rules/pirate-radio.js; the sound is CONFIG.audio.foley.radio).
    // blips: every `every` s (rolled each time) while a Rogue is alive, every Rogue on the map plays the same short walkie blip, each
    //   `spread` s apart at most (about the same time). Only you hear them (no AI noise) [CLAUDE numbers].
    // callout: on the maps in `maps` (Ring Station), a Pirate that spots you radios the others: its own walkie keys up, then every other
    //   Pirate's walkie plays the chatter (`spread` s apart at most) and each of them hears where you were as a noise of yours
    //   (`fill` of the meter at once, then it goes to look; hunters hunt). Mercenaries are not on the channel (another faction).
    //   gap: s between two callouts from any Pirates; rearm: s a Pirate must lose sight of you before it can call you in again.
    //   soundFrom: 'rogues' (only the Rogues' walkies play it; FIXED: Laurent R1416, 2026-11-24) or 'pirates' (every other Pirate on the channel).
    //   Every Pirate on the channel still gets your position either way [CLAUDE numbers]
    radio: {
      on: true,
      range: 45,               // m: a walkie's sound fades to nothing at this distance. 2026-11-28 (Laurent: "Player currently cannot hear Rogues'
                               // Radio chip, it should be very obvious and clear"): 45 (was 22) [CLAUDE amount]
      // 2026-11-28: how a walkie fades with distance and through a closed door (Sfx.from's mo): falloffPow 0.6 (other sounds 1.5) keeps it
      // loud far out (at 20 m about 70% of full, was about 3%); a closed door only dulls it a little [CLAUDE numbers]
      place: { falloffPow: 0.6, doorMuffleHz: 2200, doorMuffleDb: -2 },
      // file: Laurent's walkie recording (2026-11-24, assets/audio/voice-walkie-blip.mp3, embedded by tools/embed-voices.sh); vol, hp, lp (Hz),
      // len (s, the blip is 0.18 s then silence). The synth blip (CONFIG.audio.foley.radio) plays only while the recording decodes.
      // 2026-11-28 (Laurent, the Radio chip "very obvious and clear"): vol 1.6 (was 0.8), every 20 to 40 s (was 35 to 80), the first 8 to 15 s
      // into the run (was 15 to 40) [CLAUDE amounts]
      blips: { on: true, every: [20, 40], firstIn: [8, 15], spread: 0.6, file: 'voiceWalkieBlip', vol: 1.6, hp: 0, lp: 0, len: 0.3 },
      callout: { on: true, maps: ['ring-station'], gap: 12, rearm: 15, spread: 0.8, keyDelay: 0.35, fill: 0.8, soundFrom: 'rogues',
                 voiceFiles: ['voiceMutter'], voiceLen: [0.9, 1.6],
                 recGap: 0.2, endBlip: true } // 2026-11-24 (Laurent): a call is his walkie recording, the talk recGap s later, the recording again when the talk ends (endBlip) // the garbled talk under the static: a phrase of the mutter recording (CONFIG.pirates.nearby.mutter.clips)
    },
    // 2026-11-26 (Laurent): on the maps in `maps` the Rogues are station guards (rules/pirate-patrol.js). Their answers: each Rogue
    // patrols its own loop of rooms, fights like a guard (the normal alert meter, cover, the radio callout; no stalking), walks upright
    // with its flashlight on, never loots and never flees (so it never leaves through the Extract) [FIXED: Laurent]. `override` is merged
    // into these settings on those maps only. patrol [CLAUDE numbers]: stops per loop; maxDist: walking m from where it spawned; gap: m
    // between two stops at least; pause: s it stands at each stop; sameFloor: the loop stays on its spawn floor.
    guards: {
      on: true,
      maps: ['ring-station'],
      patrol: { stops: [4, 6], maxDist: 90, gap: 8, pause: [3, 8], sameFloor: true },
      override: {
        types: { rogue: { guard: true, wanderGait: 'walk', flashlight: true, investigate: true, hearMul: 1.0, engageRange: 10 } },
        erratic: { byType: { rogue: ['rampage'] } }
      }
    },
    inventoryScale: 1.0,     // share of the player's grid (rows round down) for the LOOT a Pirate finds in the raid. 2026-11-17 (Laurent): the player's 5 x 4
                             // (was 0.5 = 5 x 2, R260). Its own gear does not count toward it: that is in gearGrid below
    gearGrid: { cols: 5, rows: 4 }, // 2026-11-17: the spawn gear (weapon, its ammo, Stash Key, Crowbar, Cigarettes), kept apart from the loot grid.
                             // Biggest loadout is 9 cells (Carbine 2x3 + ammo + key + Crowbar 3x1 + Cigarettes); sized so nothing is ever dropped [CLAUDE]
    hit: { bodyY: 0.9, bodyR: 0.38, headY: 1.6, headR: 0.28 }, // hit spheres when the player shoots a Pirate (placeholder). 2026-11-28 (Laurent: "Increase the headshot hitbox registration for bullets hitting Pirates"): headR 0.28 (was 0.2) [CLAUDE amount]; standing it still ends above the body sphere (1.32 vs 1.28)
    playerHit: { bodyR: 0.4, headR: 0.2 }, // hit spheres on the player when a Pirate shoots (body at half eye height, head at eye height) (placeholder)

    // Population (R257, R263, R342, R343)
    maxAlive: 5,             // cap alive at once [FIXED: R356, was 3 (R263)]
    raiderGroupCountsAs: 3,  // a group of Raiders counts as this many toward the cap [FIXED: R356, was 1]
    raiderGroupSize: 3,      // Raiders spawn in groups of this many (R342)
    // 2026-11-22 (Laurent): spawn keys that make a group (a squad with a leader, like the Raider group): key -> the member type.
    // Every group is raiderGroupSize strong and counts raiderGroupCountsAs toward the cap. exMarineSquad: three Ex-Marines.
    // typeWeights: exMarine (Solo) 1 like the other types, exMarineSquad 0.5 like the Raider group [CLAUDE: odds, to confirm]
    groups: { raider: 'raider', exMarineSquad: 'exMarine' },
    firstSpawnAt: 300,       // s into the run: first batch at about minute 5 [FIXED: R356, was 7:00 (R342)]
    gap: [420, 600],         // s between spawns, random each time: 7 to 10 minutes (R257)
    typeWeights: { rat: 1, bandit: 1, seeker: 1, hunter: 1, rogue: 1, mercenary: 1, raider: 0.5, exMarine: 1, exMarineSquad: 0.5 }, // R343: types equally likely, Raider groups at half (D5: the odds that a batch IS one Raider group; the other batches draw their members from the others). 2026-11-17 (R565): Rogue and Mercenary join at equal odds, 1 unit each, Mercenaries alone
    // D5 (R356): a batch is 2 to 3 Pirates at separate out-of-sight spots, or one Raider group. A batch bigger than the free slots
    // spawns what fits, at least minSize, else it waits (retryDelay). The gap between batches stays 7 to 10 minutes. [CLAUDE: spacing, minSize]
    batch: { size: [2, 3], minSize: 2, minSpacing: 8, tries: 6 }, // minSpacing: m between the spots of one batch (so they do not fight at once); tries: spot draws per member
    steerChance: 0.8,        // D5: chance a goal pick follows the director's pull or push (the rest picks as before) [CLAUDE]
    steerCandidates: 5,      // D5: goals drawn per steered pick; the nearest (pull) or farthest (push) by walking distance from you wins [CLAUDE]
    spawn: {                 // placement: the Astropod rules (rules/spawn.js): a random space, out of the player's sight
      spaceKinds: ['room', 'corridor', 'junction'], minDistance: 12, lootMinDistance: 25, outOfSight: true, // (placeholder numbers)
      retryDelay: 10,        // s between tries when no spot is allowed
      groupSpacing: 1.4      // m between Raiders of one group at spawn
    },

    // Loadout on spawn (R344, R264: gear is set later; these are placeholders)
    weaponWeights: { muncher: 1, torchPirate: 1 }, // one of the Mulcher (config id muncher) or the Pirate Cutting Torch, equal odds
    stashKeyChance: 0,       // chance a Pirate spawns with a Stash Key in its gear (R344, was 0.25). 2026-11-17: 0, replaced by stashKeyDrop
    stashKeyOnLoot: true,    // 2026-11-20 (Laurent, R918): a Pirate that opens a Pirate Stash gets a Stash Key in its gear (if it has none), for immersion
    stashKeyDrop: { chance: 0.1, not: ['mercenary', 'exMarine'] }, // 2026-11-17 (Laurent): a dead Pirate (not a Mercenary) has a 10% chance of dropping a Stash Key,
                             // only if its 5 x 4 loot grid has a free cell for it (a full grid: no key)
    crowbarChance: 0.2,      // 2026-11-17: chance a Pirate spawns with a Crowbar in its inventory (it can then pry doors with the power off) [CLAUDE, to confirm]
    startSpareMags: 2,       // spare Mulcher magazines in its grid (the player's P-9 starts with 2)
    startFuelCells: 1,       // Fuel Cells in its grid for the Torch
    // 2026-11-24 (Laurent): every Pirate that dies and drops a weapon also drops a stack of that weapon's base ammo (the regular kind, not
    // AP or Slugs), on top of whatever spare ammo it still had. mags: magazines' worth of rounds (the gun's own magazine, no attachments),
    // capped at one stack (CONFIG.loot.stackLimit); a Fuel or Plasma gun drops `cells` cells [CLAUDE: the amounts]
    deathAmmo: { on: true, mags: 1, cells: 1 },
    // 2026-11-24 (Laurent): types with attachRoll (the Rogue) spawn with a random attachment set. Each slot the gun takes stays empty at
    // `empty` odds; otherwise it gets one attachment that fits the gun, picked by its rarity's weight, so any rarity can come up but a
    // rarer item is always less likely than a more common one (Laurent). Tactical items get a battery charge in `charge` [CLAUDE: the numbers]
    attachRoll: { empty: 0.45, weights: { common: 10, uncommon: 6, rare: 3, epic: 1, prime: 0.5 }, charge: [0.3, 1.0] },

    // Detection (placeholders, R251, R255, R261). The meter runs 0..1; full = it has noticed you and attacks.
    detect: {
      coneHalfDeg: 50,       // degrees: half of the sight cone (100 degrees wide)
      sightRange: 28,        // m: past this it cannot see you at all
      lightMin: 0.12,        // light value (see light below) under which you are invisible
      lightFull: 0.6,        // light value at which sight works at full strength
      fillPerSec: 0.5,       // meter per second at point blank in good light (2 s to full)
      minDistFill: 0.2,      // share of fillPerSec left at the edge of sightRange (rises straight to 1 at 0 m)
      closeRange: 2.0,       // m: someone this close is noticed whatever the light and the cone
      closeFillMul: 4,       // x fillPerSec inside closeRange
      crouchFillMul: 1.0,    // x the fill when the target is crouched (1 = no effect)
      drain: 0.25,           // meter per second lost while it perceives nothing
      hearFill: 0.55,        // meter added by one noise of yours heard at point blank (R251); scaled down by distance
      hearMinShare: 0.3,     // share of hearFill kept at the very edge of the noise radius
      loseTime: 3.0,         // s without seeing the target before it goes to search the last spot (R252)
      searchTime: 8,         // s searching around the last seen spot (R252)
      searchRadius: 4,       // m around the last seen spot
      investigateWait: 3,    // s standing at a sound before going back to wandering
      attackerSight: 14,     // m: an Astropod that is attacking it is noticed inside this range with a clear line (cone and light ignored)
      // Mangler M5 (2026-11-22, R1235: "all sounds go through closed doors on the player's and pirates side"): a noise that only reaches
      // a Pirate through a closed door is heard at this share of its range, and only sends it to look (no meter fill, no hunt). 0 = off.
      // Laurent 2026-11-22 (R1282): three quarters (was the default, half)
      doorHearMul: 0.75
    },

    // Light sampling (R255): light at a point = ambient + lit lamps in the same space + beams + flashes + flares + fire, capped at max.
    light: {
      ambient: 0.04, max: 1.5,
      lampReach: { ceiling: 4.5, wall: 5.5 }, // m from a lamp the light lasts (linear fall-off)
      lampIntensity: { ceiling: 1.0, wall: 0.8 },
      beamIntensity: 1.0,    // a flashlight beam (the player's or a Pirate's, CONFIG.look.flashlight angle and distance) at its source; falls off with distance
      beamAngleMul: 1.2,     // the beam counts a little wider than the lit cone
      muzzle: { radius: 9, level: 1.0, time: 0.12 }, // a shot's flash
      flare: { radius: 18, level: 1.3 },             // a stuck flare (CONFIG.weapons.flare); 2026-11-21: was 9 m, 1.0 (flares much brighter, Laurent) [CLAUDE]
      fire: { extra: 3, level: 0.9 }                 // floor fire: its radius plus this much
    },
    flashlightPool: 2,       // real spot lights for Pirate flashlights (the nearest to you get them; the rest still count in the detection light)
    flashlightIntensity: 0.9,// x CONFIG.look.flashlight.intensity

    // Shooting (placeholders, R258, R264)
    shooting: {
      reaction: [0.35, 0.7], // s from first seeing a target to the first shot
      baseSpread: 1.5,       // degrees added to the weapon's own hip spread
      moveSpread: 2.0,       // degrees more while it is moving
      fireRate: { muncher: 0.6, torchPirate: 0.1, bulkhead: 1.2, p9: 0.5, whisper: 0.45, carbine: 0.2, simplePistol: 0.4, smg: 0.12, bullpup: 0.14 }, // 2026-11-24: the Rogue's guns [CLAUDE] // 2026-11-17: the Mercenaries' guns (R566) [CLAUDE] // s between shots. R353: the Pirate Cutting Torch works exactly like the player's Torch (0.1 s ticks, 8 per tick: 80 HP/s, a 50 HP player lasts under a second in the flame). The Mulcher is slower than the player's (0.35) [CLAUDE]
      fireRange: { muncher: 18, torchPirate: 5, bulkhead: 14, p9: 16, whisper: 16, carbine: 22, simplePistol: 16, smg: 18, bullpup: 22 },   // m it starts shooting from (the weapon's own range is the limit)
      damageMul: 1.0,        // x the weapon's damage when a Pirate fires it
      tracerLife: 0.07       // s a shot's line stays
    },

    // Doors and loot (R250, R344, R345, R254)
    doors: {
      cutTime: 4.0,          // s to cut a Disabled door (the Torch's, CONFIG.doors.cutTime)
      approach: 1.4,         // m from a door's centre where it stops to open or cut it
      cutNoise: 15, cutNoiseEvery: 0.25, // the Torch's noise (CONFIG.noise.torch, streamNoiseEvery) while it cuts
      sparkEvery: 0.08       // s between cut sparks
    },
    loot: {
      chance: 0.5,           // chance each new wander pick is a loot trip (when loot is in reach)
      maxPath: 40,           // m of walking: loot further than this is ignored
      openTime: 1.0,         // s to open a container before taking
      stashOpenTime: 2.0,    // s for a Pirate Stash (the player holds E for the same)
      takeEvery: 0.8         // s between items taken
    },

    // Behaviour numbers shared by all types
    move: { turnRate: 7, arriveDist: 0.6, avoidMargin: 0.3, cornerPad: 0.25, stuckTime: 2.5, hazardAvoid: 0.8, stuckGiveUp: 0.6, wallsInLine: true, gridMargins: [3, 'room'] }, // gridMargins (2026-11-28): the short grid walk round props, tried in turn when the one before finds no way: m round it and the target, or 'room' (its whole room) [CLAUDE]; // wallsInLine (2026-11-20): walls inside a room count when it checks a straight walk; // hazardAvoid: m it looks ahead for a hazard; stuckGiveUp: s without progress before it stops steering round a hazard and walks through (2026-11-13 playtest fix)
    wander: { pause: [0.4, 2.0], goalTimeout: 45 }, // s standing between goals; s before a goal is dropped
    squad: { followMin: 2.5, followMax: 5, spread: 1.6 }, // Raiders: m behind the leader before they close up; m before they follow; ring radius
    hide: { time: [8, 14], cornerInset: 0.9 }, // Rat: s hidden before it wanders again; m of the corner from the walls
    hunt: { sprintFor: 4, radius: 7 }, // Hunter: s it sprints after hearing you; m it roams around the last noise
    // Gunshots (Laurent 2026-11-22, R1283): what a Pirate does on hearing any gun fired, by anyone (you or another Pirate), through
    // closed doors too (at CONFIG.pirates.detect.doorHearMul of the range). hunt: the Hunter hunts the shot's source (sprints there);
    // rush: the Bandit runs to it; flee: the Rat leaves for the next room away from it, or hides in its room's corner farthest from it.
    // Types not listed (Seeker, Raider, Rogue, Mercenary) work as before. A Pirate already fighting (alerted) keeps fighting.
    // kinds: the noise kinds that count as gunshots [CLAUDE: every gun; not melee, the Torch, the Furnace, the Flare Pistol or grenades]
    gunshot: {
      kinds: ['gunshot', 'suppressed', 'silenced', 'shotgun', 'pulse', 'coil', 'arcSnap'],
      react: { hunter: 'hunt', bandit: 'rush', rat: 'flee' },
      awayGain: 2             // m: the next room counts as away when its spot is at least this much farther from the shot than the Rat is [CLAUDE]
    },
    // Rogue (2026-11-17, Laurent; R567 default; numbers [CLAUDE] placeholders). It hears your noises hearMul (types.rogue) times as far.
    rogue: {
      cues: ['search', 'gunshot', 'heal'], // your noises that mean you are busy: searching a container, firing, starting a med [FIXED: Laurent]
      cueHear: 14,           // m walking: it hears a cue this far even when the noise itself is quieter (searching and healing are heard at 3 m)
      stalkDist: [6, 10],    // m from your last noise where it waits, out of that spot's line of sight (inside cueHear)
      quietDist: 8,          // m from its goal: it crouch-walks the last stretch (silent steps)
      repickDist: 8,         // m: a new noise this far from the one it waits on makes it move to a new spot
      holdMax: 90,           // s with no noise of yours before it gives up and wanders again
      strikeReach: 30,       // m walking: a cue farther than this only makes it come closer
      flankDist: [3, 5],     // m from you where it comes out
      flankAngle: 100,       // degrees off where you face, at least (beside or behind you)
      flankSpring: 5,        // m: it sees you this close on the way round and strikes at once
      flankTimeout: 14,      // s: it strikes anyway after this long on the way round
      cornered: 3,           // m: seen this close (or hit this close) and it fights at once
      spottedFacing: 30,     // degrees: seen in good light while you look at it this straight, it slips away (outside a strike)
      breakFacing: 25,       // degrees: in a strike, you face it this straight and fire (or hit it) and it breaks off (R567)
      breakHits: 2,          // hits taken in one strike before it breaks off (R567)
      evadeTime: [6, 10],    // s hidden after breaking off, then it stalks again
      loseExtra: 5,          // s more than detect.loseTime it chases you before it gives the strike up
      // 2026-11-20 (Laurent, R912 to R918): goals when it hears nothing of yours. It spawns with a Crowbar, a Stash Key and the key of one
      // still-locked key door of the map, at random (no key door left: no door key, R915); it uses that key itself (R914).
      // Out of a fight it checks the map's Pirate Stash spots, nearest unchecked first (it knows every spot, not which were kept this
      // raid), loots the stash when one is there, then heads for the goalSectors rooms, nearest unvisited first (equal, R913); after
      // that it wanders as before (R912). The Director does not steer these trips [CLAUDE].
      goals: true,
      goalSectors: ['storage', 'security', 'admin'], // [FIXED: Laurent] the high-loot zones
      spotSee: 8,            // m: a stash spot counts as checked when it stands in the spot's room or sees the spot this close [CLAUDE]
      goalMaxPath: 400,      // m walking: goals farther than this (or unreachable) are skipped [CLAUDE]
      tripGiveUp: 90         // s on one trip without getting there: that goal is marked done and the next one picked [CLAUDE]
    },

    // Erratic Pirates (2026-11-17, Laurent, R552 to R557). A Pirate that sees a loose Epic or Prime item lunges (sprints) at it; when it
    // reaches it, or when it takes one out of a container into its grid, it rolls `chance` ONCE PER ITEM to turn erratic, for the rest of
    // its life (R553). The reaction is drawn from its type's list (R552): rampage = attacks everything on sight (player, Astropods, every
    // Pirate, its own Raiders too; no meter, no truce, R554); flee = sprints for the Extract and leaves the map with its gear, never fires,
    // routes round threats it can see when it can (R555); cower = crouched in the far corner of its room facing the door, never fires (R556).
    erratic: {
      chance: 0.5,                         // [FIXED: Laurent "50% chance"]
      rarities: ['epic', 'prime'],         // [FIXED]
      byType: { rat: ['rampage', 'flee'], bandit: ['cower', 'flee'], hunter: ['cower', 'flee'], rogue: ['rampage', 'flee'], mercenary: ['rampage', 'flee', 'cower'], exMarine: ['rampage', 'flee', 'cower'], // R568 [CLAUDE]          // R552: passive -> aggressive or flee,
                seeker: ['rampage', 'flee', 'cower'], raider: ['rampage', 'flee', 'cower'] },           // aggressive -> scared or flee, others any
      lungeSight: 14,                      // m: how far it notices a loose Epic or Prime item (its normal sight rules too: cone, line of sight, light) [CLAUDE]
      exitReach: 1.0,                      // m from the Extract door's inner side: there it leaves the map [CLAUDE]
      avoidThreats: true                   // flee: route round rooms holding a threat it can see, when another route exists (R555)
    },
    // Locked in by the Fusebox (2026-11-17, Laurent, R558, R559). When the power goes off, a Pirate that cannot leave its room (every door out
    // frozen shut) and has no Crowbar either walks to the Fusebox and switches it back on (if it can reach it), or, at a random moment in the
    // first `startWithin` s, bashes the door it came in by for `bashFor` s, then paces the room until the power is back. The blows are only
    // for ambiance: they do nothing to the door (R558). A Pirate with a Crowbar skips all of this and goes on as usual (it pries).
    lockIn: {
      startWithin: 15,                     // s [FIXED: Laurent "within 15 seconds"]
      bashFor: 10,                         // s [FIXED: Laurent "for 10 seconds"]
      blowEvery: 0.75,                     // s between blows [CLAUDE]
      blowNoise: 15,                       // m: heard by Astropods and Pirates (R558 default) [CLAUDE]
      fuseReach: 1.0                       // m in front of the Fusebox to switch it [CLAUDE]
    },
    // Contact melee (2026-11-17, Laurent, R560): a Pirate touching you hits you for `damage` (your armour layer takes it first, as usual).
    // Not in the smoking truce, not a fleeing one; a cowering one does (R556). One blow every `every` s while touching.
    contact: {
      damage: 25,                          // [FIXED: Laurent "dealing 25 Damage"]
      every: 1.2,                          // s between blows [CLAUDE]
      reach: 0.15,                         // m past touching (radius + your radius) that still counts [CLAUDE]
      swingTime: 0.45                      // s of the swing pose (gun-butt shove) [CLAUDE]
    },

    // Fighting tactics (2026-11-14, Laurent's Pirate changes; all numbers [CLAUDE] placeholders to tune in playtests).
    // A Pirate with the Cutting Torch (melee) either RUSHES you or HOLDS a corner or door out of your sight and ambushes. Any other weapon
    // takes COVER: runs behind a prop out of your line of sight, ducks, then steps out to a spot it can see you from, fires a burst, ducks back.
    // Raider groups roll once for the whole group: all rush, or all retreat into ONE room, each behind a different prop (gun) or at a corner
    // or door (Torch). The Rat keeps hiding; the Bandit is reckless (types.bandit.reckless) and always rushes.
    tactics: {
      holdChance: 0.5,       // a lone Torch Pirate: chance it holds instead of rushing [Laurent: 50/50]
      groupRushChance: 0.5,  // a Raider group: chance all rush (else all retreat)
      groupMemory: 25,       // s a group keeps its decision after its last member stopped fighting
      torchEngage: 2.2,      // m a Torch Pirate closes to (the flame reaches 5 m, it starts burning from there)
      rushEngage: 5,         // m a gun Pirate in a rushing Raider group closes to
      coverSearchPath: 20,   // m of walking: cover further than this is not considered
      coverMinDist: 4,       // m: cover closer to you than this is no cover
      standOff: 1.0,         // m from the prop's side where it crouches behind it (a bit more than the avoid-corner offset of 0.9)
      peekReach: 0.9,        // m past the prop's edge it steps out to
      duck: [1.2, 3.0],      // s hidden between peeks
      peek: [1.0, 2.2],      // s out of cover per peek
      maxMisses: 2,          // peeks without a shot before a lone Pirate goes looking for you (retreating groups keep waiting)
      panicDist: 3.0,        // m: you this close and it stops using cover and fights standing
      repickDist: 6,         // m you moved from where the cover was picked: it picks new cover
      peekNoise: 4,          // s: a retreating gun Pirate peeks only after hearing you this recently, or after this many s hidden (below)
      retreatPeekEvery: 6,   // s: a retreating gun Pirate peeks at least this often anyway
      ambushMinDist: 2.5,    // m: a hold spot is at least this far from you (or from the door you would come through)
      ambushTrigger: 4.5,    // m: you come this close to a holding Torch Pirate and it springs
      holdTime: [20, 35],    // s a Pirate holds or waits in cover before it goes looking for you (rush)
      retreatMaxPath: 30,    // m of walking: a retreat room further than this is not considered
      retreatMinProps: 2,    // a retreat room should have at least this many props (else the best one)
      // 2026-11-19 (Laurent: "pirates should know to hide behind cover"). All [CLAUDE] until playtests.
      coverCrouch: { eye: 0.75, extraSquash: 0.12, headroom: 0.1 }, // behind cover it crouches lower than the Rat's crouch: eye 0.75 m (head top about 0.95 m, under the 0.95 m cover props), the body squashed this much more; headroom: a spot must hide the point this far over its head's middle from you
      threatEye: 1.5,        // m: the eye height cover must hide it from (yours is 1.6 standing)
      minCoverTop: 0.7,      // m: a prop lower than this is never tried as cover
      overTop: 1.3,          // m: a prop this low or lower is low cover: hugged at lowStandOff and fired OVER (it stands up where it is)
      lowStandOff: 0.65,     // m from a low prop's side where it crouches (close, so the top hides it)
      overBonus: 1.0,        // m of walking: firing over low cover is preferred to stepping out by this much
      coverPropBonus: 4,     // m of walking: a prop made for cover (CONFIG.propModels.coverTypes, the 'cover' placeholder) is preferred by this much
      // 2026-11-20 cover moves (Laurent: crouching down, peeking, standing up to shoot; R942 "sometimes only a look", R943 "snappy, trained").
      // Poses in src/anim/pirate-anim.js DEFAULTS.cover; these are the times the rules wait on. All [CLAUDE] until playtests.
      coverMoves: {
        lookOnly: 0.35,      // chance a peek is only a look (head over the top, or leaned out past the edge), then it ducks back without firing; never two looks in a row
        look: [0.6, 1.0],    // s its head stays up or out on a look (it sees you, and can be shot in the head, meanwhile)
        lookClear: 0.12,     // m its eyes rise over a low prop's top on a look
        lean: 0.3,           // m its head moves sideways past a tall prop's edge on a look
        lookEdge: 0.15,      // m short of a tall prop's edge where it crouches for a side look (it crouch-walks there from its stand spot)
        lookSpeed: 12,       // 1/s: how fast the head rises or leans out and back (about 0.2 s)
        // 2026-11-20 (Laurent: "could the pirates peeking up from behind low cover sometimes peek while leaning left or right as well?"):
        // chance a look over low cover also leans to one side (left or right at random), and m its head moves sideways then
        // (its sight and head hit sphere move with it; measured from the pose, PirateAnim DEFAULTS.cover.overLean) [CLAUDE]
        overLean: 0.5, overLeanHead: 0.13,
        rise: 0.3            // s to stand up over low cover before it can fire (was: as soon as it was up, about 0.15 s)
      }
    },

    // 2026-11-20 (Laurent picked A1, A2, V2 of pirate-menace-review.md; pirate-look-build-plan.md; R948 "leader only").
    // look (A1): its head and torso turn to what it looks at, and its gun aims up or down at it (PirateAnim lookYaw / aimPitch).
    //   What: a fight: its target (the player's chest: eye - chest m; another Pirate or an Astropod: its middle); investigating,
    //   searching or hunting: the last noise it heard, for noiseLook s; else nothing (the idle glances stay). Not while looting,
    //   at a door, smoking or climbing. maxYaw / maxPitch rad: how far head and torso turn, how far the aim tilts (70 and 45
    //   degrees); rate 1/s: easing toward the angle; snapRate during a spot reaction. [CLAUDE]
    // spot (A2): the reaction when a voiceline plays: time s; the head snaps to you, the gun comes up; whispers sink a little;
    //   the Raider leader points on "Over there!" (R948: leader only); a friendly "Sup" nods. Poses in PirateAnim DEFAULTS.spot.
    // glow (V2): the goggle lenses (Raider helmet eyes, Rogue visor seam, Mercenary green lenses) at calm x their normal glow
    //   with an empty meter, up to alert at a full one and while it fights, flare x for flareTime s when it spots you; rate 1/s
    //   easing. Forearm lights and the flashlight lens unchanged. [CLAUDE]
    look: {
      on: true, maxYaw: 1.22, maxPitch: 0.79, rate: 7, snapRate: 30, chest: 0.35, noiseLook: 6,
      spot: { time: 0.6 },
      glow: { on: true, calm: 0.35, alert: 1.0, flare: 1.6, flareTime: 0.4, rate: 6 }
    },
    // 2026-11-20 (Laurent): voicelines when a Pirate spots you, by type (rules/pirate-voice.js; Sfx.pirateVoice). Lines [FIXED: Laurent]:
    // hostile: Seeker and Rogue whisper "Hey!"; Bandit and Hunter yell "Hey you!"; the Raider leader yells "Over there!", the other
    // Raiders "He's here!"; Mercenaries yell "You there!"; the Rat says nothing. Friendly (today only a calm Mercenary): "Sup",
    // whispered (Rogue, Seeker), normal voice (Raider, Mercenary, Hunter), yelled (Bandit).
    // file: the recording per line (GUN_SAMPLE_DATA key, src/voice-sample-data.js, made by tools/embed-voices.sh from
    // assets/audio/voice-*.mp3). Placeholders [FIXED: Laurent] until he records his own: every whisper = voiceWhisper, every hostile
    // yell = voiceYell, every "Sup" = voiceSup. To use a new take: save it as assets/audio/voice-<name>.mp3, run tools/embed-voices.sh,
    // and point the line's file at voice<Name> (e.g. voice-hey-you.mp3 -> voiceHeyYou).
    // styles: how a voice is played: range m (heard out to), vol, rate (playback speed), hp / lp Hz, drive (grit). [CLAUDE] numbers.
    // noise: m a line is heard by Astropods and other Pirates as a noise of this Pirate's (R947, Laurent: yells should be) [CLAUDE: 20 m,
    // like a door jam and a half; whispers and the normal voice make none]
    // When [CLAUDE]: a line plays once when the Pirate spots you (meter full while it sees you; a Rogue: it sees you in light; a
    // friendly one: its own quiet meter fills), then not again until it has not seen you for rearm s; one line per Raider group every
    // squadGap s; any two lines at least gap s apart; a Pirate fleeing, cowering (erratic) or in the smoking truce stays quiet.
    voice: {
      on: true,
      rearm: 20, squadGap: 4, gap: 0.8,
      // R944 (Laurent: "call and answer is a good idea"): in a Raider group the first to spot you calls, and one squadmate answers
      // with its own line after answerDelay s: the leader's "Over there!" gets a follower's "He's here!", a follower's call gets the
      // leader's (or, with the leader dead, another follower's). Delay [CLAUDE].
      answer: true, answerDelay: [0.9, 1.3],
      // R946 (Laurent): a Pirate starting the smoking truce with you says its friendly "Sup" (the Rat: nothing) [FIXED]
      truceSup: true,
      // 2026-11-21 (Laurent): after an aggressive yell (style yell, not a "Sup") the Pirate holds its fire this many s, so you can react
      yellHold: 1.5,
      pitchVar: 0.06, // each Pirate's own pitch, fixed for its life (rate x 1 +- this), so one recording does not sound like clones [CLAUDE]
      lines: {
        hey:       { text: 'Hey!',        file: 'voiceWhisper', style: 'whisper' },
        heyYou:    { text: 'Hey you!',    file: 'voiceYell',    style: 'yell' },
        overThere: { text: 'Over there!', file: 'voiceYell',    style: 'yell' },
        hesHere:   { text: "He's here!",  file: 'voiceYell',    style: 'yell' },
        youThere:  { text: 'You there!',  file: 'voiceYell',    style: 'yell' },
        supWhisper:{ text: 'Sup',         file: 'voiceSup',     style: 'whisper' },
        supNormal: { text: 'Sup',         file: 'voiceSup',     style: 'normal' },
        supYell:   { text: 'Sup',         file: 'voiceSup',     style: 'yell' }
      },
      hostile:  { seeker: 'hey', rogue: 'hey', bandit: 'heyYou', hunter: 'heyYou', raiderLeader: 'overThere', raider: 'hesHere', mercenary: 'youThere', exMarine: 'youThere', rat: null },
      friendly: { seeker: 'supWhisper', rogue: 'supWhisper', raider: 'supNormal', raiderLeader: 'supNormal', mercenary: 'supNormal', exMarine: 'supNormal', hunter: 'supNormal', bandit: 'supYell', rat: null },
      styles: {
        whisper: { range: 9,  vol: 0.55, rate: 1.0, hp: 400, lp: 6000, drive: 0,   noise: 0 },
        normal:  { range: 20, vol: 0.8,  rate: 1.0, hp: 150, lp: 9000, drive: 0,   noise: 0 },
        yell:    { range: 34, vol: 1.0,  rate: 1.0, hp: 120, lp: 11000, drive: 1.2, noise: 20 }
      }
    },
    // Types (R343 to R350). walk / sprint / crouch: m/s. wanderGait: how it travels when wandering; combatGait: when closing on a target;
    // crouched: the Rat crouch-walks, so its steps are silent (noise.crouch) whatever its speed; fillMul: meter fill multiplier;
    // attackRange: it only fires within this of its target (the Rat's 4 m, R347); engageRange: it stops approaching and holds within this;
    // investigate: walks to sounds; hides: backs away and hides when the target is farther than attackRange (R347); hunts: Hunter (R268); squad: Raider
    types: {
      rat:     { walk: 1.8, sprint: 3.2, crouch: 1.8, wanderGait: 'crouch', combatGait: 'walk', crouched: true, flashlight: false, fillMul: 1.0, attackRange: 4, engageRange: 4,  investigate: false, hides: true },
      bandit:  { walk: 4.0, sprint: 6.5, crouch: 1.8, wanderGait: 'sprint', combatGait: 'sprint', reckless: true, flashlight: false, fillMul: 1.0, attackRange: 99, engageRange: 8,  investigate: true, armour: 'pirateArmour1' }, // 2026-11-17 (Laurent): wears Pirate Armour Level 1
      seeker:  { walk: 2.4, sprint: 4.0, crouch: 1.8, wanderGait: 'walk',   combatGait: 'walk',   flashlight: true,  fillMul: 2.0, attackRange: 99, engageRange: 12, investigate: true },
      hunter:  { walk: 2.4, sprint: 6.5, crouch: 1.8, wanderGait: 'walk',   combatGait: 'sprint', weapon: 'bulkhead', flashlight: true,  fillMul: 1.0, attackRange: 99, engageRange: 10, investigate: true, hunts: true, armour: 'pirateArmour1' }, // 2026-11-17 (Laurent): Pirate Armour Level 1
      raider:  { walk: 3.0, sprint: 5.0, crouch: 1.8, wanderGait: 'walk',   combatGait: 'walk',   flashlight: true,  fillMul: 1.0, attackRange: 99, engageRange: 12, investigate: true, squad: true, hunts: true, armour: 'pirateArmour1', dropArmour: false, helmet: 'raiderHelmet' }, // 2026-11-17 (Laurent): Pirate Armour Level 1; dropArmour false (2026-11-24, Laurent): a dead Raider never drops it (its helmet still drops). D5 (R356): the leader hunts by sound after losing you, the group follows
      // 2026-11-17 (Laurent, R561 to R569). Rogue: no flashlight, stalks you by sound and strikes from your side when you loot, fire or heal
      // (CONFIG.pirates.rogue); the Pirate weapon pool (R567). Mercenary: green goggles; a Ballistic gun of `weapons` and the Security Plate
      // (`armour`, Armour Level 1, R566); fights Pirates, hides from Raiders farther than avoidFight m until none seen for avoidHold s (R564);
      // how it treats you: the Trust Factor (CONFIG.trust). Walk speeds and ranges [CLAUDE].
      rogue:   { walk: 2.6, sprint: 5.5, crouch: 1.8, wanderGait: 'crouch', combatGait: 'sprint', flashlight: false, fillMul: 1.0, attackRange: 99, engageRange: 6,  investigate: false, rogue: true, hearMul: 2.5, armour: 'pirateArmour2', helmet: 'rogueHelmet', crowbar: true, stashKey: true, doorKey: true,
                 weapons: ['simplePistol', 'smg', 'bullpup'], attachRoll: true }, // 2026-11-24 (Laurent): a Slate-1, Kestrel or Gremlin (equal odds [CLAUDE]), no Mulcher or Cutting Torch; a random attachment set (CONFIG.pirates.attachRoll) // 2026-11-20 (Laurent): always a Crowbar, a Stash Key and one door key (CONFIG.pirates.rogue.goals) // 2026-11-17 (Laurent): Pirate Armour Level 2
      mercenary: { walk: 2.6, sprint: 5.0, crouch: 1.8, wanderGait: 'walk', combatGait: 'walk',   flashlight: true,  fillMul: 1.0, attackRange: 99, engageRange: 12, investigate: true,
                 weapons: ['p9', 'whisper', 'bulkhead', 'carbine'], armour: 'armourUncommon', avoids: ['raider'], avoidFight: 3, avoidHold: 12, helpRange: 12, faction: 'mercenary' },
      // 2026-11-22 (Laurent): Ex-Marine, a Pirate of the Mercenary faction (faction: every Mercenary rule: the Trust Factor, grudges, never
      // fights a Mercenary, fights Pirates, hides from Raiders). The Mercenary's gear, but always the Marine Carbine (carbineQ) and the
      // Raider's helmet in white (marineHelmet). Comes Solo (spawn key exMarine) or as a Squad of three with a leader (exMarineSquad, groups).
      exMarine:  { walk: 2.6, sprint: 5.0, crouch: 1.8, wanderGait: 'walk', combatGait: 'walk',   flashlight: true,  fillMul: 1.0, attackRange: 99, engageRange: 12, investigate: true,
                 weapons: ['carbineQ'], armour: 'armourUncommon', helmet: 'marineHelmet', avoids: ['raider'], avoidFight: 3, avoidHold: 12, helpRange: 12, faction: 'mercenary', squadHunts: true } // squadHunts: a Squad's leader hunts by sound like the Raider leader, the others follow; a Solo one does not, as a Mercenary [CLAUDE]
    },
    // Debug draw (the ~ panel, Pirates group)
    debug: { coneLength: 8, labelHeight: 2.35 },
    // Grey-box look (used when no model): colour band per type, body colour
    grey: { body: 0x6a6e70, bands: { rat: 0xc8a040, bandit: 0xd05030, seeker: 0x40a0d0, hunter: 0xa040d0, raider: 0x30b050, rogue: 0x801010, mercenary: 0x40ff60, exMarine: 0xe8ecef }, lens: 0xfff1d8 }
  },

  // Hazards (brief v0.52, Laurent 2026-11-12, R233 to R240). Where they are: LEVEL.hazards (level.js).
  // Floor hazards make every step heard, crouched or not ("makes noise even if crouched").
  hazards: {
    floor: { water: 7, glass: 10, grating: 12, flood: 7 }, // m per step, walking and crouched alike [FIXED: R233]; glass stays loud all run [FIXED: R234]; flood = shallow water (R574, 7 m CLAUDE, like a puddle)
    // Shallow water (2026-11-17, Laurent; R574 to R577): a BluuPrints space with "Shallow water" ticked is flooded over its whole
    // floor. Wading: no sprint and 60% speed [FIXED: R575], steps heard crouched too, no fire, electricity runs through the whole
    // room's water and hurts everyone in it [FIXED: R576]; murky, about half a foot of sight into it, hides what is lower [FIXED: R577].
    // Astropods and Pirates are slowed too, Centipedes are not [FIXED: R576]. Numbers below CLAUDE unless marked.
    flood: {
      depth: 0.45,             // m: the surface, "just below the player's knees" [FIXED: Laurent] (knee about 0.5 m on the 1.8 m body)
      seeDepth: 0.15,          // m: how far you see into it, "about half a foot" [FIXED: Laurent]; below that it is solid murk
      speedMul: 0.6,           // wading speed share, walking, crouched and sprinting [FIXED: R575; sprint share CLAUDE default, Laurent 2026-11-17]
      sprint: true,            // you and Pirates can sprint while wading, at sprint pace x speedMul [FIXED: Laurent 2026-11-17, "Allow sprint in water"; was R575 no sprint]
      podSpeedMul: 0.6,        // Astropods and Pirates on the floor in it: the same share as you [FIXED: R576]
      dryAbove: 0.45,          // m: a raised floor or step whose top is at least this high is dry (it sticks out of the water)
      look: {
        surface: 0x2a261e, surfaceOpacity: 0.85, specular: 0x8a8a7a, shininess: 70, // dirty brown-grey with a wet sheen (0x4a4436 read as sand in the flashlight)
        murk: 0x2c2820         // the solid murk at seeDepth under the surface
      },
      // Deep water (swum in; today only Depot's Floor 2 pool and its flooded rooms), 2026-11-27, Laurent: "Make the water in 2nd floor of
      // depot dark grey, with the more opaque colour below the surface being black. player can't see very far underwater" [FIXED: dark grey,
      // black under; CLAUDE: the shades]. Under the water: CONFIG.whipfins.under.
      deepLook: {
        surface: 0x2b2c2d, surfaceOpacity: 0.82, specular: 0x7a7c7e, shininess: 70, // dark grey with a wet sheen
        murk: 0x030303         // black
      },
      // Floating trash (2026-11-20, Laurent: "Add trash floating in shallow water when set in administration or residential
      // sectors"). Built by water-fx.js, placed by rules/water-fx.js. Look only: it blocks nothing, hides nothing, is never
      // picked up. Which Sectors [FIXED: Laurent]; the kinds, colours and numbers below are CLAUDE placeholders (no wood).
      trash: {
        on: true,
        sectors: ['admin', 'residential'], // [FIXED: Laurent 2026-11-20] (a room's Sector as BluuPrints sets it)
        corridors: true,       // [FIXED: R957, Laurent 2026-11-20] a flooded corridor or junction whose water touches such a room gets trash too
        perM2: 0.3,            // pieces per m2 of water
        max: 120,              // at most this many in one room's water
        clumpShare: 0.6,       // share of pieces gathered in clumps (trash collects together, often against a wall)
        clumpPerM2: 0.03,      // clumps per m2 (at least 1)
        clumpSpread: 0.9,      // m: how far a clump's pieces lie from its centre (about)
        wallGap: 0.15,         // m: kept clear of walls and props at placement
        kinds: { paper: 3, wrapper: 3, can: 2, bottle: 2, cup: 1.5, ball: 2 }, // relative odds
        // RGB tints per kind, each piece picks one and is darkened by grime (0..grime)
        colours: {
          paper:   [0xb4ae9c, 0xa69f88, 0x98948a], // soaked, greyed (first check: clean white read too bright on the murk)
          wrapper: [0x8a3a30, 0x3a5a8a, 0x5a7a3a, 0xb09030, 0x707070],
          can:     [0x9aa0a4, 0x8a3028, 0x2a4a7a, 0x6a6a40],
          bottle:  [0x7a9a8a, 0x8a9aa8, 0xb8bcc0],
          cup:     [0xd0d0cc, 0xb0b0aa],
          ball:    [0xd0cab8, 0xbcb6a4]
        },
        grime: 0.35,
        bob: 0.008,            // m: up and down on the water
        bobRate: [0.5, 1.1],   // bobs per second (each piece its own)
        tilt: 0.05,            // rad: rocking with the bob
        drift: 0.025,          // m/s: slow wander on the still water
        damp: 1.2,             // 1/s: how fast a pushed piece slows down
        push: { radius: 0.9, strength: 1.6, maxSpeed: 1.0, spin: 2.5 }, // a body moving through the water pushes pieces away
        near: 28               // m: only pieces in water this close to you move (the rest stay still, unseen)
      },
      // Ripples (2026-11-20, Laurent: "Add ripples to the water when player, a pirate, or a creature moves through it").
      // A ring spreads from a body every `every` m it moves through shallow water. Lit like the water (the flashlight shows
      // them, the dark hides them). Numbers CLAUDE.
      ripples: {
        on: true,
        max: 120,              // rings alive at once (oldest reused)
        every: 0.4,            // m moved between two rings from one body
        minSpeed: 0.25,        // m/s: slower than this makes none
        life: 1.6,             // s
        r0: 0.12, r1: 1.3,     // m: ring radius at birth and at the end (times the body's size)
        width: 0.12,           // share of the radius that is the ring's band
        colour: 0x9a9a8a, strength: 0.45, // added light at birth, fading to none
        // who makes them [CLAUDE]; Leeches only while hunting [FIXED: R956, Laurent 2026-11-20] (swimming about, a ring would show where one hides)
        who: { player: true, pirates: true, astropods: true, centipedes: true, hatchlings: true, roaches: true, leeches: 'hunt', mothmaggots: true } // mothmaggots: R1213 (2026-11-22)
      }
    },
    sprintMul: 2,            // a sprint step on a hazard is heard this many times further (suggested in R233, accepted)
    landMul: 2,              // landing a jump on a hazard: one sound at this many times its range (suggested in R233, accepted)
    feetMaxY: 0.05,          // m: feet higher than this (on a crate above a puddle) don't touch the floor hazard (CLAUDE)
    // Broken glass look (2026-11-12, Laurent: "too hard to see, can we make it bigger pieces"; numbers CLAUDE).
    // Was: 30 shards per m2 + 12, 3 to 10 cm. Look only: the hazard area and its noise are unchanged.
    glassLook: {
      perArea: 12,           // shards per unit of rx * rz (plus `extra`)
      extra: 6,
      size: [0.08, 0.2],     // m: shard size range (each shard is a jagged triangle about this wide)
      // 2026-11-12 (Laurent: "a lot of shine on them, regardless of angle"): the shine is mostly in the diffuse colour,
      // pushed past white, so a shard lit by any light (the flashlight, a lamp) blazes from every view angle; in the dark it
      // stays dark. A specular glint comes on top where the angle lines up.
      // 2026-11-12 (Laurent: "slightly 3D, a bit transparent, less opaque white"): each shard is now a thin slab with a tilted top
      // and side faces, drawn see-through, and tinted glass-blue instead of white. Numbers CLAUDE.
      colour: [0.75, 1.0, 1.1], // RGB, 1 = white (was [1.15, 1.4, 1.6], blown-out white)
      opacity: 0.5,             // 0 clear, 1 solid
      thickness: [0.012, 0.024], // m: slab height
      topShrink: 0.8,           // the top face is this share of the base's size (bevelled edge)
      tilt: 0.02,               // m: up to this much extra height on one corner (a sloped top)
      specular: 0xffffff, shininess: 60
    },
    // Ceiling drips over puddles (2026-11-12, Laurent: "drops of water that periodically drip from the ceiling onto the
    // puddle"). Look and sound only: Astropods don't hear them, they hide no footsteps. All numbers CLAUDE.
    drip: {
      every: [1.6, 4.2],     // s between two drops from one leak (random in this range)
      leaks: 1,              // drip points per puddle (fixed spots, so the same leak keeps dripping)
      gravity: 9.8,          // m/s2: the drop's fall (about 0.75 s from a 2.8 m ceiling)
      size: 0.018,           // m: drop radius (stretched long while falling)
      ripple: { time: 0.9, maxR: 0.32 }, // s a ring takes to spread and fade; m its final radius
      range: 10,             // m: the player hears the plip within this
      volume: 0.1667         // plip loudness at the puddle's edge (0..1); Laurent 2026-11-12: a third of the old 0.5
    },
    chains: {
      noise: 10,             // m: walking or sprinting through hanging chains rattles them [FIXED: R235]
      crouchPass: 0.5,       // crouch amount (0 standing, 1 crouched) at or above which you pass under silently [R235]
      minSpeed: 0.5,         // m/s: standing still among them makes no sound (CLAUDE)
      every: 0.45,           // s between two rattles while you keep moving through (CLAUDE)
      bottom: 1.35,          // m: chains hang down to this height (a crouched head is about 1.15 m) (CLAUDE)
      spacing: 0.35          // m between chains in a cluster (look only) (CLAUDE)
    },
    sensor: {
      beamY: 1.0,            // m: beam height; above a jump's feet (0.8 m) and below a crouched head, so it can't be dodged (CLAUDE)
      alarmTime: 5,          // s the alarm sounds after each trip [R237]
      alarmNoise: 30,        // m: Astropods in range come to check the sensor, like a flare (lure) [R237]
      alarmEvery: 1,         // s between alarm pings (each ping is a 30 m lure sound) (CLAUDE, like the flare)
      hitRadius: 0.16        // m: the sensor boxes' hit size; shooting or striking either box turns the sensor off [R237]
    },
    cable: {
      dps: 10,               // HP per second to the player touching it or standing in the puddle it lies in [R238]
      podDps: 10,            // HP per second to Astropods on the floor touching it [R238: "it will most likely damage them"] (CLAUDE: same as the player)
      reach: 0.55,           // m around the cable's end on the floor that hurts
      crackleRange: 9,       // m: the player hears the crackle within this; Astropods never hear it [FIXED: R238]
      light: { colour: 0x9fd8ff, intensity: 1.6, distance: 4.5 } // spark light (flickers) (CLAUDE)
    }
  },

  // Fusebox (brief v0.57, Laurent 2026-11-12, R241 to R248). Where: LEVEL.fuseboxes (level.js). Rules: rules/power.js.
  // One per floor, on at the start [FIXED]. Off: every light on the floor out, every door frozen as it is (can't be
  // opened or closed) [R242], live cables harmless, motion sensors dead, keycard locks dead; the Extract keeps power [R246].
  power: {
    cooldown: 5,             // s after a flip before the switch can be thrown again [R243: "a 5 second delay"]
    noise: 10,               // m: Astropods hear the switch going on or off [FIXED: R245]
    leverTime: 0.25,         // s the lever takes to swing over (look only) (CLAUDE)
    leverTurn: 1.15,         // rad the lever turns from straight out: up = on, down = off (CLAUDE)
    height: 1.35,            // m: middle of the box above the floor (CLAUDE)
    size: { w: 0.55, h: 0.8, d: 0.14 } // m: the back box; the throw switch sits on its front [R248: "one big vertical throw switch"]
  },

  // Sound pass 1 (2026-11-13, R276 to R288). Recipes: soundkit.js, ambience.js. Try them on tools/sound-board.html.
  // In the game: the bed, the alert click, P-9 / Whisper / Carbine / Bulkhead shots (realGun, loop 2), lamp hum, low-health heartbeat (sfx.js).
  // the legs (Heavy step, 10 legs) and the attack hiss. Still old sfx.js placeholders: every other sound.
  // Volumes are 0..1 gains; times in s; Hz.
  audio: {
    // 2026-11-27 (Laurent): death screams. The player's death and every Pirate's death play one of his six downloads at random
    // (assets/audio/voice-death-1 to -6.mp3, cut by src/tools/cut-death-sounds.sh, embedded by tools/embed-voices.sh; Sfx.deathScream),
    // never the same one twice in a row [CLAUDE]. player: your own scream, not placed (vol, hp, lp Hz); foley: the old body-drop and
    // heartbeat (foley.playerDie) still plays under it [CLAUDE: kept]. pirate: placed at the body like a yell (range m, vol, rate,
    // hp, lp, drive); its own voice pitch (CONFIG.pirates.voice.pitchVar) on top [CLAUDE numbers].
    // 2026-11-27 (Laurent): hurt groans, his download of a man in light pain cut into 14 groans (assets/audio/voice-hurt-1 to -14.mp3,
    // src/tools/cut-hurt-sounds.sh, embedded by tools/embed-voices.sh; Sfx.hurtGroan). One at random, never the last one again [CLAUDE].
    // player [FIXED]: you lose health and are left under below HP (still alive): heard only by you, not placed, no noise for enemies.
    // pirate [FIXED]: a Pirate loses health (not killed): heard only by you, only within range m (fall-off to silent at range), no noise
    // for enemies. Pirates' groans are a bit pitched down (rate); a Pirate wearing a helmet is muffled (helmet: lp Hz, vol) [CLAUDE numbers].
    // gap: s after a groan ends before the next (fire, Leeches and other damage over time would groan every frame) [CLAUDE].
    hurtGroans: {
      on: true,
      files: ['voiceHurt1', 'voiceHurt2', 'voiceHurt3', 'voiceHurt4', 'voiceHurt5', 'voiceHurt6', 'voiceHurt7', 'voiceHurt8', 'voiceHurt9', 'voiceHurt10', 'voiceHurt11', 'voiceHurt12', 'voiceHurt13', 'voiceHurt14'],
      player: { below: 10, vol: 0.85, rate: 1.0, hp: 80, lp: 14000, gap: 0.5 },
      // body (2026-11-28, Laurent, R1944: "Yes, groans too"): the same distance cues as the death scream (sfx.js bodyOut), scaled to the
      // groan's 6 m reach [CLAUDE: numbers]
      pirate: { range: 6, vol: 0.9, rate: 0.88, hp: 90, lp: 12000, gap: 0.5, helmet: { lp: 700, vol: 0.75 },
        body: { range: 6, ref: 1, lpNear: 10000, lpFar: 4000, room: 0.6, wetNear: 0.1, wetFar: 0.35 } }
    },
    // 2026-11-27 (Laurent: "Change the heartbeat noises for this one"): his heartbeat download (70 bpm) cut into 10 lub-dubs
    // (assets/audio/body/heartbeat-1 to -10.mp3, src/tools/cut-heart-click-sounds.sh, embedded by tools/embed-ui-item-sounds.sh as
    // bdy_heartbeat_N). One take per beat, never the same twice in a row. lowHealth: the heartbeat under 10 HP (CONFIG.audio.lowHealth
    // keeps its bpm and fade-in; vol here, lp Hz 0 = no muffle). death: the beats in your death sound (foley.playerDie beats, s).
    // The old synth thumps play only while the recording decodes [CLAUDE numbers].
    heartbeat: {
      on: true, takes: 'bdy_heartbeat',
      lowHealth: { vol: 0.35, lp: 0 },
      death: { vol: 0.2, lp: 0 }
    },
    deathScreams: {
      on: true,
      files: ['voiceDeath1', 'voiceDeath2', 'voiceDeath3', 'voiceDeath4', 'voiceDeath5', 'voiceDeath6'],
      player: { vol: 0.5, rate: 1.0, hp: 80, lp: 14000, drive: 0, foley: true }, // vol 2026-11-27 (Laurent: "less loud for the player's perspective"; was 0.9)
      // body (2026-11-28, Laurent: from the dying Pirate's body, not into your ears) [CLAUDE: numbers]: on top of its direction,
      // loudness ref / distance past ref m, the air from lpNear to lpFar Hz over range m, a room tail room s long whose share
      // goes from wetNear to wetFar (sfx.js bodyOut)
      pirate: { range: 34, vol: 1.0, rate: 1.0, hp: 120, lp: 11000, drive: 0.6,
        body: { range: 34, ref: 2, lpNear: 9000, lpFar: 1800, room: 0.9, wetNear: 0.12, wetFar: 0.55 } }
    },
    // 2026-11-25 item sounds (Laurent: one sound per item type when you pick it up, move it to another grid spot or grid, or
    // open its Dossier). rules/item-sound.js picks the group, Sfx.item(event, it) plays it. Every number and every group
    // below is a [CLAUDE] placeholder until Laurent's recordings come in.
    // A recording wins over the synth: assets/audio/items/<key>-<event>[-n].mp3, key = the item's own id (redEpsis, p9,
    // ballisticAmmo), else its group (below), else its category; several -n takes play in turn, never the same one twice.
    // Embedded by src/tools/embed-ui-item-sounds.sh into src/ui-item-sample-data.js.
    itemSounds: {
      on: true,
      gap: 0.03,               // s: two item sounds closer than this play once (a stack split, a drop that also equips)
      // 2026-11-25 (Laurent): his 16 placeholder recordings, one per material, cut into takes in assets/audio/items/<group>-<n>.mp3
      // (a file with no event plays for all three; <group>-<event>-<n> files would win for that event). Sources in
      // assets/audio/source, see assets/CREDITS.md. RULE (Laurent): every new item gets one of these groups, the one that fits
      // best: add it to `items` below if its category's group is wrong for it.
      events: {                // loudness per event: vol for the synth (x the group's vol), rec for a recording (x the group's rec)
        pickup: { vol: 1.0, rec: 0.1 },    // picked up from the floor or a surface (F), or grabbed in a grid as it lifts (R1478)
        move: { vol: 1.0, rec: 0.14 },     // dropped on another grid spot, another grid (container, case, bag, stash) or a slot
        dossier: { vol: 0.6, rec: 0.065, fallback: 'pickup' } // its Dossier opened; no Dossier recording = its pickup one
      },
      pitch: 0.05, volVar: 0.08, // +/- share each play varies (synth and recordings)
      // Groups, one per recording. rec: the recording's trim (takes are peak-normalised; this evens out dense ones like
      // cloth against sparse ones like ammo, halfway to equal average level). The synth numbers (mat, f, weight, bits, vol)
      // only play before the recordings have decoded, or if a group's files are taken away. mat: metal, plastic, cloth,
      // glass, paper, wet, chitin, can, card; f (Hz): where the contact sits; weight 0..1: the low knock; bits: loose parts.
      groups: {
        firearm:    { name: 'Firearm (airsoft pistol handling)',  rec: 1.09, mat: 'metal',   f: 1100, weight: 0.9, bits: 1, vol: 0.093 },
        metal:      { name: 'Metal (metal crunch)',               rec: 1.09, mat: 'metal',   f: 1500, weight: 0.6, bits: 0, vol: 0.083 },
        armour:     { name: 'Armour (briefcase, heavy hits)',     rec: 1.24, mat: 'metal',   f: 650,  weight: 1.0, bits: 0, vol: 0.111 },
        helmet:     { name: 'Helmet (briefcase, mid hits)',       rec: 1.07, mat: 'plastic', f: 850,  weight: 0.8, bits: 0, vol: 0.108 },
        storage:    { name: 'Storage (briefcase, soft handling)', rec: 1.1,  mat: 'cloth',   f: 900,  weight: 0.5, bits: 0, vol: 0.222 },
        plastic:    { name: 'Plastic (plastic handling)',         rec: 0.85, mat: 'plastic', f: 1600, weight: 0.3, bits: 0, vol: 0.09 },
        bolts:      { name: 'Bolts (moving screws)',              rec: 0.8,  mat: 'metal',   f: 2600, weight: 0.2, bits: 5, vol: 0.081 },
        attachment: { name: 'Attachment (click 004)',             rec: 1.09, mat: 'metal',   f: 2200, weight: 0.3, bits: 0, vol: 0.092 },
        light:      { name: 'Flashlight (click 008)',             rec: 1.03, mat: 'plastic', f: 2000, weight: 0.3, bits: 1, vol: 0.096 },
        glass:      { name: 'Glass (shot glass clink)',           rec: 0.86, mat: 'glass',   f: 2800, weight: 0.3, bits: 0, vol: 0.39 },
        cloth:      { name: 'Cloth (rough cloth)',                rec: 0.75, mat: 'cloth',   f: 1200, weight: 0.2, bits: 0, vol: 0.182 },
        canister:   { name: 'Canister (olive oil canister)',      rec: 0.71, mat: 'can',     f: 1200, weight: 0.5, bits: 0, vol: 0.13 },
        can:        { name: 'Drink can (picking up can)',         rec: 0.76, mat: 'can',     f: 2400, weight: 0.2, bits: 0, vol: 0.129 },
        paper:      { name: 'Paper (paper)',                      rec: 1.1,  mat: 'paper',   f: 900,  weight: 0.5, bits: 0, vol: 0.178 },
        food:       { name: 'Food (wrapper)',                     rec: 1.45, mat: 'paper',   f: 1800, weight: 0.2, bits: 0, vol: 0.15 },
        bio:        { name: 'Bio and chitin (bones and flesh)',   rec: 1.24, mat: 'wet',     f: 600,  weight: 0.5, bits: 0, vol: 0.27 },
        ammo:       { name: 'Ammo (bouncing shell casings)',      rec: 1.58, mat: 'metal',   f: 2600, weight: 0.2, bits: 5, vol: 0.081 },
        card:       { name: 'Keycard (playing card)',             rec: 0.88, mat: 'card',    f: 3200, weight: 0,   bits: 0, vol: 0.51 },
        craftsman:  { name: 'Craftsman (box of nails shaken)',    rec: 0.9,  mat: 'metal',   f: 2400, weight: 0.3, bits: 6, vol: 0.085 } // 2026-11-26 (Laurent): the Craftsman's own rattle; rec [CLAUDE]
      },
      // Category -> group (Laurent 2026-11-25; [CLAUDE] where he named no category). A category not listed plays 'plastic'.
      cats: {
        weapon: 'firearm',     // Ballistic, Fuel and Plasma guns (melee by family, below)
        ammo: 'ammo', attachment: 'attachment', light: 'light', armour: 'armour', helmet: 'helmet', storage: 'storage',
        upgrade: 'metal',      // Hardware (the plastic and electronic pieces are listed in items)
        grenade: 'metal',      // Nail and Noise Grenades; the Flame Grenade is a canister
        med: 'cloth',          // med kits; injectors and stims are glass (items)
        key: 'card', bio: 'bio', quest: 'paper', gift: 'paper', valuable: 'plastic', unknown: 'plastic'
      },
      weapons: { melee: 'metal' }, // weapon family -> group: Shiv, Axe, Hammer, Crowbar
      items: {                 // item id -> group, where the category's group is the wrong material
        redEpsis: 'can', blueEpsis: 'can', dietEpsis: 'can', superEpsis: 'can', liteEpsis: 'can',
        instantMed: 'glass', injectorMed: 'glass',     // every injector and stim (the kits stay cloth)
        bandageMed: 'cloth', tourniquetMed: 'cloth', hemobandMed: 'plastic', coagulantMed: 'plastic', // 2026-11-28 (Laurent): the Bleed meds by their picked looks: gauze in film, a nylon strap, a vacuum pack, a plastic applicator [CLAUDE]
        drinkingGlass: 'glass', liquor: 'glass', soilJar: 'glass', testTubes: 'glass', bloodSample: 'glass',
        bookDawn: 'paper', bookBirds: 'paper', bookTree: 'paper', bookStar: 'paper', bookArmoury: 'paper', bookEngine: 'paper',
        bookNight: 'paper', bookRings: 'paper', bookAstropod: 'paper', bookTides: 'paper',
        cigarette: 'paper', contraband: 'paper', springStick: 'paper', per4m: 'paper', // cigarette packs
        mre: 'food', rationCrackers: 'food', coffee: 'food', foodPaste: 'food', feralTomato: 'food', // 2026-11-25
        pillBottle: 'glass', rags: 'cloth', utensil: 'metal', fuelCanister: 'canister', // 2026-11-25 [CLAUDE] (pill bottle: glass, its picked look A is amber glass)
        plushie: 'cloth', doctorsApple: 'canister', // 2026-11-26: The Apple, a sealed polymer container (the Doctor's Note is paper, as its category)
        darkChitin: 'bio', hybridChitin: 'bio', // 2026-11-25: Dark and Hybrid Chitin Pieces, bones and flesh (as their category; listed so the pick is on record)
        flask: 'metal', sunAmulet: 'metal', surgeryTools: 'metal',
        bolts: 'bolts', craftsman: 'craftsman', // craftsman 2026-11-26 (Laurent): the case rattles like a box of bolts
        ammoCase: 'metal', trashCase: 'plastic', // 2026-11-28 [CLAUDE]: a steel ammo can; a polymer bin
        flameGrenade: 'canister', sealingGel: 'canister',
        batteries: 'plastic', electricPanel: 'plastic', holoScreen: 'plastic', holoChip: 'plastic', motherboard: 'plastic',
        brokenHolo: 'plastic', lightstick: 'plastic', emc: 'glass' /* 2026-11-25: fragile, its glass tube */, fiberOptic: 'plastic', antibiotics: 'glass' /* 2026-11-25: amber glass (look A), fragile */
      }
    },
    // 2026-11-25 container sounds (Laurent: "the same as the item sounds but for each container type, a different sound when
    // the player opens a locker than when he opens a crate"). rules/item-sound.js ContainerSoundRules picks the group,
    // Sfx.boxOpen / boxClose / rummage(type) play it. Every group, its synth numbers and which type goes where are [CLAUDE]
    // placeholders until Laurent's recordings come in.
    // A recording wins over the synth: assets/audio/containers/<key>-<event>[-n].mp3 (or <key>[-n].mp3 for every event),
    // key = the container type (fridge, safe, pirateBody), else its group (below); several -n takes play in turn.
    // Embedded by src/tools/embed-ui-item-sounds.sh into src/ui-item-sample-data.js. After those, a generic
    // assets/audio/ui/box-close recording still plays for any close.
    // 2026-11-25 (Laurent): his 11 recordings, one per group (luggage reuses the storage item takes), cut and levelled by
    // src/tools/cut-container-sounds.sh into assets/audio/containers/<group>-<event>-<n>.mp3 (sources in assets/audio/source,
    // assets/CREDITS.md). Recorded rummages: trash, body, vending; the other groups keep the synth rummage below.
    containerSounds: {
      on: true,
      events: {                // loudness per event: vol for the synth (x the group's numbers), rec for a recording (x the group's rec)
        open: { vol: 1.0, rec: 0.2 },      // the container opens (the inventory opens on it)
        close: { vol: 1.0, rec: 0.2 },     // the inventory closes with it open
        rummage: { vol: 1.0, rec: 0.12 }   // repeats while it still hides items (timing: CONFIG.audio.foley.rummage); a group with no rummage files keeps its synth
      },
      pitch: 0.05, volVar: 0.08, // +/- share each play varies
      // Groups, one sound family each. open / close / rummage: the numbers of the Foley boxOpen / boxClose / rummage recipes
      // (CONFIG.audio.foley has the meaning of the shared ones). Extra knobs, all optional (0 or left out = none):
      //   latch: level of the latch clicks (1 if left out); bolts: heavy bolts drawn (open) or thrown (close), boltF Hz;
      //   rattle: thin sheet metal shaking at rattleF Hz; seal: a rubber door seal letting go (open) or sucking shut (close);
      //   zip: a zipper (0.2 s fast pull) in place of the latch; rummage clinkF: [lo, hi] Hz of what clinks inside
      groups: {
        locker: { name: 'Metal locker (latch, tin door, rattle)', rec: 1,
          open:  { vol: 0.26, latchGap: 0.025, thunk: 0.4, ring: 0.15, ringF: 780, move: 0.22, creak: 0.07, creakF: 330, slide: 0, rattle: 0.18, rattleF: 1350 },
          close: { vol: 0.3, move: 0.12, creak: 0.04, creakF: 300, slide: 0, thunk: 0.7, latch: 0.9, latchGap: 0.02, rattle: 0.22, rattleF: 1350 },
          rummage: { vol: 0.1, rustles: [2, 4], spread: 0.3, band: [1200, 3200], knock: 0.5, clink: 0.35, clinkF: [1500, 2600] } },
        cabinet: { name: 'Small wall cabinet (snap catch, light door)', rec: 1,
          open:  { vol: 0.35, latchGap: 0.015, thunk: 0.2, ring: 0, ringF: 600, move: 0.16, creak: 0.04, creakF: 420, slide: 0 },
          close: { vol: 0.24, move: 0.1, creak: 0, creakF: 400, slide: 0.1, thunk: 0.45, latch: 1, latchGap: 0.012 },
          rummage: { vol: 0.125, rustles: [2, 3], spread: 0.25, band: [1800, 4200], knock: 0.2, clink: 0.45, clinkF: [2400, 3800] } },
        drawer: { name: 'Drawer (runners, no hinge)', rec: 1,
          open:  { vol: 0.32, latch: 0.35, latchGap: 0.02, thunk: 0.25, ring: 0, ringF: 600, move: 0.34, creak: 0, creakF: 260, slide: 0.65 },
          close: { vol: 0.26, move: 0.24, creak: 0, creakF: 240, slide: 0.6, thunk: 0.85, latch: 0.25, latchGap: 0.02 },
          rummage: { vol: 0.11, rustles: [3, 6], spread: 0.32, band: [1600, 4000], knock: 0.25, clink: 0.3, clinkF: [1800, 3200] } },
        crate: { name: 'Crate (two clasps, heavy polymer lid)', rec: 1,
          open:  { vol: 0.27, latchGap: 0.07, thunk: 0.75, ring: 0, ringF: 520, move: 0.32, creak: 0.1, creakF: 210, slide: 0 },
          close: { vol: 0.31, move: 0.18, creak: 0.06, creakF: 200, slide: 0, thunk: 1, latch: 0.8, latchGap: 0.06 },
          rummage: { vol: 0.1, rustles: [3, 5], spread: 0.3, band: [1000, 3000], knock: 0.5, clink: 0.25 } },
        safe: { name: 'Safe (bolts drawn, heavy door)', rec: 1,
          open:  { vol: 0.1, latch: 0.5, latchGap: 0.03, thunk: 0.9, ring: 0.25, ringF: 380, move: 0.5, creak: 0.09, creakF: 140, slide: 0, bolts: 3, boltF: 900 },
          close: { vol: 0.17, move: 0.3, creak: 0.06, creakF: 130, slide: 0, thunk: 1.2, latch: 0.5, latchGap: 0.04, bolts: 3, boltF: 900 },
          rummage: { vol: 0.13, rustles: [2, 3], spread: 0.3, band: [900, 2400], knock: 0.3, clink: 0.2 } },
        panel: { name: 'Computer panel (hatch pop, slide)', rec: 1,
          open:  { vol: 0.14, latchGap: 0.01, thunk: 0.3, ring: 0.1, ringF: 1200, move: 0.18, creak: 0, creakF: 260, slide: 0.35 },
          close: { vol: 0.25, move: 0.14, creak: 0, creakF: 240, slide: 0.35, thunk: 0.5, latch: 1, latchGap: 0.01 },
          rummage: { vol: 0.09, rustles: [2, 4], spread: 0.3, band: [2000, 5000], knock: 0.15, clink: 0.4, clinkF: [2800, 4500] } },
        fridge: { name: 'Fridge (seal lets go, door swings, glass clinks)', rec: 1,
          open:  { vol: 0.42, latch: 0, latchGap: 0.02, thunk: 0.2, ring: 0, ringF: 600, move: 0.3, creak: 0.03, creakF: 300, slide: 0, seal: 0.5 },
          close: { vol: 0.26, move: 0.2, creak: 0, creakF: 280, slide: 0.1, thunk: 0.7, latch: 0, latchGap: 0.02, seal: 0.5 },
          rummage: { vol: 0.17, rustles: [2, 3], spread: 0.3, band: [1200, 3000], knock: 0.2, clink: 0.6, clinkF: [2600, 4200] } },
        vending: { name: 'Vending machine (lock clack, glass front rattles, cans)', rec: 1,
          open:  { vol: 0.26, latchGap: 0.04, thunk: 0.6, ring: 0.12, ringF: 2400, move: 0.3, creak: 0.05, creakF: 280, slide: 0, rattle: 0.12, rattleF: 2900 },
          close: { vol: 0.28, move: 0.18, creak: 0.03, creakF: 260, slide: 0, thunk: 0.9, latch: 0.8, latchGap: 0.04, rattle: 0.16, rattleF: 2900 },
          rummage: { vol: 0.1, rustles: [2, 4], spread: 0.3, band: [1400, 3400], knock: 0.4, clink: 0.5, clinkF: [1800, 3000] } },
        luggage: { name: 'Luggage and bags (zip, fabric)', rec: 1,
          open:  { vol: 0.17, latch: 0, latchGap: 0.02, thunk: 0.15, ring: 0, ringF: 600, move: 0.2, creak: 0, creakF: 260, slide: 0.3, zip: 0.9 },
          close: { vol: 0.22, move: 0.16, creak: 0, creakF: 240, slide: 0.25, thunk: 0.35, latch: 0, latchGap: 0.02, zip: 0.9 },
          rummage: { vol: 0.15, rustles: [3, 5], spread: 0.35, band: [700, 2000], knock: 0.2, clink: 0 } },
        trash: { name: 'Trash pile (no lid: junk shifting)', rec: 1,
          open:  { vol: 0.345, latch: 0, latchGap: 0.02, thunk: 0.5, ring: 0.08, ringF: 1600, move: 0.34, creak: 0, creakF: 260, slide: 0.7 },
          close: { vol: 0.32, move: 0.2, creak: 0, creakF: 240, slide: 0.5, thunk: 0.5, latch: 0, latchGap: 0.02 },
          rummage: { vol: 0.15, rustles: [4, 7], spread: 0.4, band: [600, 2600], knock: 0.5, clink: 0.3, clinkF: [1200, 2400] } },
        drum: { name: 'Open metal drum (hand on the rim, hollow)', rec: 1,
          open:  { vol: 0.37, latch: 0, latchGap: 0.02, thunk: 0.4, ring: 0.45, ringF: 260, move: 0.2, creak: 0, creakF: 260, slide: 0.25 },
          close: { vol: 0.68, move: 0.12, creak: 0, creakF: 240, slide: 0.2, thunk: 0.3, latch: 0, latchGap: 0.02, rattle: 0.12, rattleF: 520 },
          rummage: { vol: 0.1, rustles: [2, 4], spread: 0.3, band: [800, 2200], knock: 0.6, clink: 0.45, clinkF: [700, 1400] } },
        body: { name: 'Body (cloth, gear buckles)', rec: 1,
          open:  { vol: 0.3, latch: 0.3, latchGap: 0.04, thunk: 0.4, ring: 0, ringF: 600, move: 0.3, creak: 0, creakF: 260, slide: 0.55 },
          close: { vol: 0.37, move: 0.2, creak: 0, creakF: 240, slide: 0.45, thunk: 0.4, latch: 0.2, latchGap: 0.03 },
          rummage: { vol: 0.16, rustles: [3, 5], spread: 0.35, band: [500, 1600], knock: 0.25, clink: 0.25, clinkF: [1800, 2800] } }
      },
      // Container type (CONFIG.loot.containers) -> group. A type not listed plays `fallback`.
      types: {
        locker: 'locker', lockers: 'locker',
        wallCab: 'cabinet', firstAid: 'cabinet',
        drawer: 'drawer', desk: 'drawer', filing: 'drawer',
        crate: 'crate', bigBox: 'crate', stash: 'crate', rogueStash: 'crate',
        safe: 'safe', blackSafe: 'safe', vaultbox: 'safe',
        panel: 'panel', fridge: 'fridge', vending: 'vending', luggage: 'luggage',
        trash: 'trash', drum: 'drum', pirateBody: 'body'
      },
      fallback: 'crate'
    },
    // Manglers M4 (2026-11-22): where and how often the Mangler cues play in the game (the takes are in foley mBuzz ... mBlast) [CLAUDE]
    mangler: {
      buzzEvery: 0.38,       // s between buzz stretches (each 0.5 s long, so they overlap into one sound); placed where it is each time
      buzzRange: 40,         // m: the buzz carries 40 m (Laurent 2026-11-28, was 20, R1235); through a closed door, muffled (the R280 muffle)
      stepRange: 16,         // m: its footfalls, as far as an Astropod's legs (CONFIG.astropods.skitterSoundRange)
      stepGap: [0.12, 0.55], // s between footfalls (x 1 at walking pace, shorter when it rushes): uneven, tripping over itself
      screechRange: 30,      // m
      doorRange: 30,         // m: its hits on a door
      blastRange: 40         // m
    },
    master: 0.55,
    variation: 0.05,          // +/- share of pitch and volume on every repeat (CLAUDE)
    mix: {
      duckDb: -4,             // priority 1 cues lower everything else by this much [R279: "not too overwhelming"] (CLAUDE)
      duckAttack: 0.04,       // s to duck
      duckRelease: 0.6,       // s before it comes back
      voiceCap: 12,           // most sounds at once (CLAUDE)
      doorMuffleHz: 600,      // closed door between you and a sound: low-pass here [R280] (CLAUDE)
      doorMuffleDb: -9        // ... and this much quieter (muffled, not silent) (CLAUDE)
    },
    // Dead Space-like bed [R276, R281]. power = layers that stop when the Fusebox is off; hull = layers that stay
    // 2026-11-22 walkable HUB W4: the HUB's own bed (one of the H variants under ambience), quieter than the raid's [CLAUDE until Laurent picks]
    hubBed: { pick: 'H3', level: 0.2 }, // [R1188: Laurent picked H3, Settling hull]; 2026-11-26 (Laurent: "reduce every ships' ambient bed noise by 50%"): was 0.4
    ambience: {
      pick: 'C',              // [R282: "The Dread Ambiance is best"]; A and B kept for comparison on the board
      // 2026-11-23 (Laurent: "we will need different hums for each map, as if each map had its own ambience made by its unique systems"):
      // the bed a map plays (map file name -> a variant); a map not listed plays `pick`. All on C until Laurent describes each map's systems
      // R1354 (Laurent: "suggestion is great"): three takes a map, picked by ear on the sound board; the first of each until then
      // 2026-11-25 (Laurent's final picks): The RIG = RIG3 Deep pumps, Ring Station = RING3 Spin groans, Asclepius = ASC3 Dead monitors; the HUB stays H3 (hubBed)
      perMap: { 'test-map': 'RIG3', 'ring-station': 'RING3', 'asclepius': 'ASC3' },
      level: 0.25,            // whole bed; 2026-11-26 (Laurent: "reduce every ships' ambient bed noise by 50%"): was 0.5. The pause screen's AMBIENT HUM scales it
      powerFade: 1.5,         // s for the machine layers to wind down or spin up
      powerOffHull: 0.18,     // hull layers keep this share with the power off [R276: "much more quiet"]
      powerOffSwell: 0.4,     // Dread's slow swells keep this share on top (they are what makes the dark scary) (CLAUDE)
      variants: {
        A: { name: 'Hull', rumbleF: 38, rumble: 0.5, humF: 50, hum: 0.066, ventF: 520, vent: 0.16, creakEvery: 9, creak: 0.16, bangEvery: 16, bang: 0.35, crackleEvery: 7, crackle: 0.05, pumpEvery: 0, pump: 0, swellEvery: 0, swell: 0, verb: 0.45 },
        B: { name: 'Machine', rumbleF: 42, rumble: 0.4, humF: 55, hum: 0.11, ventF: 700, vent: 0.24, creakEvery: 14, creak: 0.12, bangEvery: 22, bang: 0.25, crackleEvery: 5, crackle: 0.07, pumpEvery: 2.4, pump: 0.3, swellEvery: 0, swell: 0, verb: 0.35 },
        // 2026-11-23 (Laurent: "reduce the ambient hum of the ship"): hum 0.07 -> 0.03, rumble 0.65 -> 0.45 (its two low tones with it)
        C: { name: 'Dread', rumbleF: 32, rumble: 0.45, humF: 48, hum: 0.017, ventF: 420, vent: 0.1, creakEvery: 7, creak: 0.2, bangEvery: 13, bang: 0.4, crackleEvery: 10, crackle: 0.04, pumpEvery: 0, pump: 0, swellEvery: 24, swell: 0.12, verb: 0.6 },
        // 2026-11-23 R1354: each map's own systems on top of the Dread bed (base: 'C', then only what changes). New layers (ambience.js), 0 = off:
        // gen / genF / genThrob: generator, chugging; drill / drillEvery / drillF: a drill biting rock far off; air / airF / airFlutter: air
        // handlers, fan blades fluttering; rot / rotPeriod / rotF: the ring's rotation, the rumble swelling once a turn; comp / compEvery /
        // compLen / compF / compWhine: a cold-storage compressor cycling on and off; beep / beepEvery / beepF: monitors beeping far off.
        // All power layers (gen, drill, air, comp, beep) stop with the Fusebox. Numbers [CLAUDE]
        // The RIG (Laurent's suggestion: drills, pumps, heavy generators)
        RIG1:  { base: 'C', name: 'The RIG: Drill deck',     gen: 0.07, genF: 31, genThrob: 1.6, pumpEvery: 3.2, pump: 0.22, drillEvery: 18, drill: 0.1, drillF: 900 },
        RIG2:  { base: 'C', name: 'The RIG: Generator room', gen: 0.13, genF: 27, genThrob: 2.3, pumpEvery: 4.6, pump: 0.15, drillEvery: 32, drill: 0.07, drillF: 760 },
        RIG3:  { base: 'C', name: 'The RIG: Deep pumps',     gen: 0.05, genF: 34, genThrob: 1.2, pumpEvery: 2.1, pump: 0.32, drillEvery: 24, drill: 0.09, drillF: 620, bangEvery: 10 },
        // Ring Station (slow rotation rumble, air handlers)
        RING1: { base: 'C', name: 'Ring Station: Slow spin',     rot: 0.6, rotPeriod: 14, rotF: 240, air: 0.07, airF: 620, airFlutter: 7 },
        RING2: { base: 'C', name: 'Ring Station: Air handlers',  rot: 0.35, rotPeriod: 18, rotF: 280, air: 0.13, airF: 820, airFlutter: 11, vent: 0.14 },
        RING3: { base: 'C', name: 'Ring Station: Spin groans',   rot: 0.75, rotPeriod: 10, rotF: 200, air: 0.05, airF: 560, airFlutter: 6, creakEvery: 5, creak: 0.22 },
        // Asclepius (ventilation, monitors, cold storage)
        ASC1:  { base: 'C', name: 'Asclepius: Ward',          vent: 0.15, ventF: 880, beepEvery: 9, beep: 0.025, beepF: 1350, compEvery: 40, compLen: 14, comp: 0.05, compF: 58, compWhine: 2400 },
        ASC2:  { base: 'C', name: 'Asclepius: Cold storage',  vent: 0.11, ventF: 760, beepEvery: 17, beep: 0.018, beepF: 1200, compEvery: 24, compLen: 16, comp: 0.09, compF: 52, compWhine: 2800 },
        ASC3:  { base: 'C', name: 'Asclepius: Dead monitors', vent: 0.13, ventF: 950, beepEvery: 6, beep: 0.03, beepF: 980, compEvery: 50, compLen: 12, comp: 0.05, compF: 60, compWhine: 2200, swellEvery: 30 },
        // 2026-11-22 walkable HUB W4 (R1185, Laurent: "make it feel homey, this is the player's only safe space"): calm beds on the same
        // engine, no groans, bangs or swells; CONFIG.audio.hubBed.pick says which one the HUB plays. Laurent picks on the sound board [CLAUDE numbers]
        H1: { name: 'HUB: Quiet ship', rumbleF: 40, rumble: 0.22, humF: 60, hum: 0.028, ventF: 900, vent: 0.12, creakEvery: 0, creak: 0, bangEvery: 0, bang: 0, crackleEvery: 0, crackle: 0, pumpEvery: 0, pump: 0, swellEvery: 0, swell: 0, verb: 0.15 },
        H2: { name: 'HUB: Life support', rumbleF: 40, rumble: 0.2, humF: 55, hum: 0.033, ventF: 800, vent: 0.14, creakEvery: 0, creak: 0, bangEvery: 0, bang: 0, crackleEvery: 0, crackle: 0, pumpEvery: 3.6, pump: 0.12, swellEvery: 0, swell: 0, verb: 0.2 },
        H3: { name: 'HUB: Settling hull', rumbleF: 36, rumble: 0.25, humF: 52, hum: 0.028, ventF: 750, vent: 0.11, creakEvery: 26, creak: 0.05, bangEvery: 0, bang: 0, crackleEvery: 18, crackle: 0.015, pumpEvery: 0, pump: 0, swellEvery: 0, swell: 0, verb: 0.25 }
      }
    },
    // Astropod alert click: dry insect clicks, Terminid reference [R277]. Range: CONFIG.astropods.clickRange
    // Levels set so a click at 0 m peaks about 10 dB under a gunshot and above the bed's loudest moments [R279]
    // R283: "loop 2 times on the rattle": A is the first Rattle, A1 and A2 the two polish loops
    click: {
      pick: 'A2',             // [R289: "Rattle loop 2 is great"]; in the game
      variants: {
        A: { name: 'Rattle (first)', style: 'rattle', vol: 2.2, count: 9, gap: 0.016, jitter: 0.3, freq: 3200, q: 6, tick: 0.006 },
        // Loop 1: each click rings at two chitin resonances (f1, f2) over a low body; the rattle speeds up (accel) and dies away
        A1: { name: 'Rattle loop 1', style: 'rattle2', vol: 1.9, lead: 0, leadGap: 0.07, count: 11, gap: 0.016, accel: 0.3, jitter: 0.2, f1: 2900, f2: 4700, q: 8, tick: 0.005, bodyF: 420, body: 0.3, layers: 1, room: 0 },
        // Loop 2: two slow warning clicks, then the fast rattle; a second, lower plate rattles a hair behind (two mandibles); a short room tail
        A2: { name: 'Rattle loop 2', style: 'rattle2', vol: 1.8, lead: 2, leadGap: 0.075, count: 13, gap: 0.014, accel: 0.35, jitter: 0.2, f1: 2700, f2: 4400, q: 8, tick: 0.005, bodyF: 380, body: 0.35, layers: 2, room: 0.18 }
      }
    },
    // Astropod legs [R284: "menacing, more like a series of toc's or thuds"; R290: less hollow, lower pitch as they
    // get bigger]. One call = one group of feet; the game calls it every 0.35 s per moving Astropod.
    // Range: CONFIG.astropods.skitterSoundRange
    skitter: {
      pick: 'D',              // [R295]: Heavy step with one tap per leg; in the game
      groupGap: 0.35,         // s between groups on the board's demo run (the game's step clock at wander speed)
      variants: {
        // R295: Heavy step for a decapod: 10 taps (one per leg) spread over fill x the step time, legs alternating sides
        // R296: quieter (0.42 -> 0.28, about -3.5 dB) (CLAUDE); takes = pre-made samples per tap, fewer sounds at once
        D: { name: 'Heavy step, 10 legs', takes: 4, vol: 0.28, f: 380, q: 0.9, tick: 0.022, bodyF: 85, bodyVol: 0.5, bodyDecay: 0.05, crisp: 0.15, thud: 0.6, claw: 0, cluster: 10, fill: 0.95, jitter: 0.5, sideVol: 0.8, pitchExp: 0.6, volExp: 0.5 },
        A: { name: 'Dry knock', vol: 0.7, f: 520, q: 1.2, tick: 0.016, bodyF: 120, bodyVol: 0.35, bodyDecay: 0.035, crisp: 0.25, thud: 0.3, claw: 0, cluster: 3, clusterGap: 0.045, pitchExp: 0.6, volExp: 0.5 },
        B: { name: 'Heavy step (3 feet, before R295)', vol: 0.6, f: 380, q: 0.9, tick: 0.022, bodyF: 85, bodyVol: 0.5, bodyDecay: 0.05, crisp: 0.15, thud: 0.6, claw: 0, cluster: 3, clusterGap: 0.05, pitchExp: 0.6, volExp: 0.5 },
        C: { name: 'Chitin tap', vol: 0.65, f: 900, q: 1.5, tick: 0.01, bodyF: 160, bodyVol: 0.2, bodyDecay: 0.025, crisp: 0.45, thud: 0.15, claw: 0.15, cluster: 4, clusterGap: 0.035, pitchExp: 0.6, volExp: 0.5 }
      }
    },
    // Astropod attack hiss [R297 "when they attack"; R298: a hiss instead of a chirp]. Plays with each bite, at most
    // once per minGap s per Astropod; lower for bigger ones (pitch x size^-pitchExp). All numbers CLAUDE
    hiss: {
      pick: 'B',              // [R299: "B is best"]; in the game
      minGap: 0.9,            // s: an Astropod biting every 0.5 s hisses at most this often
      variants: {
        A: { name: 'Hiss', vol: 0.45, f: 3600, q: 1.4, slide: 0.8, attack: 0.03, dur: 0.38, air: 0.35, throat: 0.2, rasp: 0, raspHz: 0, clicks: 0, pitchExp: 0.5 },
        B: { name: 'Raspy hiss', vol: 0.45, f: 3000, q: 1.2, slide: 0.75, attack: 0.025, dur: 0.42, air: 0.3, throat: 0.35, rasp: 0.7, raspHz: 38, clicks: 0, pitchExp: 0.5 },
        C: { name: 'Clicks into a hiss', vol: 0.5, f: 3400, q: 1.4, slide: 0.8, attack: 0.05, dur: 0.36, air: 0.35, throat: 0.25, rasp: 0.35, raspHz: 55, clicks: 4, pitchExp: 0.5 }
      }
    },
    // Gunshots [R278 punchy and clean; R285: Tarkov, Call of Duty, Battlefield]. Layers: mechanism, crack, punch,
    // boom, tail, plus slapback echoes and a room; a compressor glues them. A style is applied to every weapon below
    gun: {
      pick: 'A',              // [R291: Tarkov style, "okay, but not perfect, let's keep for now"]; in the game for P-9, Carbine, Bulkhead
      variants: {
        A: { name: 'Realistic (Tarkov-like)', vol: 1.05, mech: 0.35, crack: 0.9, punch: 0.7, boom: 0.8, boomLen: 1, drive: 4, tail: 0.6, tailVol: 0.25, slap: 0.35, slapMs: 0.045, room: 0.25, roomSecs: 1.2, roomBright: 0.3, comp: -14 },
        B: { name: 'Punchy (CoD-like)', vol: 1.1, mech: 0.55, crack: 0.6, punch: 1.0, boom: 1.0, boomLen: 0.8, drive: 6, tail: 0.3, tailVol: 0.15, slap: 0.15, slapMs: 0.035, room: 0.15, roomSecs: 0.7, roomBright: 0.35, comp: -20 },
        C: { name: 'Cinematic (Battlefield-like)', vol: 0.95, mech: 0.3, crack: 0.7, punch: 0.8, boom: 1.3, boomLen: 1.5, drive: 5, tail: 1.2, tailVol: 0.35, slap: 0.3, slapMs: 0.07, room: 0.45, roomSecs: 2.2, roomBright: 0.2, comp: -16 }
      },
      weapons: {
        p9: { vol: 0.9, crack: 5200, crackEnd: 650, body: 0.11, thumpF: 115, punchF: 1100, mechF: 3200, cycle: 0.06, pump: 0 },
        carbine: { vol: 0.85, crack: 6800, crackEnd: 850, body: 0.085, thumpF: 135, punchF: 1400, mechF: 3800, cycle: 0.05, pump: 0 },
        bulkhead: { vol: 1.0, crack: 3600, crackEnd: 320, body: 0.22, thumpF: 72, punchF: 600, mechF: 2400, cycle: 0, pump: 0.38 },
        muncher: { vol: 1.0, crack: 3600, crackEnd: 320, body: 0.22, thumpF: 72, punchF: 600, mechF: 2400, cycle: 0, pump: 0 }
      },
      // inGameFor: guns that fire with one of these styles instead of the real-life blast (realGun), e.g. { bulkhead: 'A' }.
      // 2026-11-13: R333 first set the Bulkhead to A, then Laurent corrected it ("I wasn't testing the right ones") to
      // realGun.blastTakes C, so none for now
      inGameFor: {}
    },
    // Real-life ballistic gunshots [R300: "loop 5 times on the ballistic weapons' sounds to make them more akin to
    // real-life gunshots"]. In the game for the P-9, Whisper, Carbine and Bulkhead (replaces the Tarkov style). All numbers CLAUDE
    realGun: {
      pick: 'L2',             // [R302: "L2 is my pick"]: the real blast and the metal ship, no mechanics
      variants: {
        L1: { name: 'Loop 1: real blast', loop: 1, vol: 0.9 },
        L2: { name: 'Loop 2: + metal ship', loop: 2, vol: 0.85, refl: 0.35, refLp: 3500, ring: 0.05, modes: [230, 520, 1170], tail: 0.22, tailSecs: 1.3, tailBright: 0.25 },
        L3: { name: 'Loop 3: + mechanics', loop: 3, vol: 0.85, refl: 0.35, refLp: 3500, ring: 0.05, modes: [230, 520, 1170], tail: 0.22, tailSecs: 1.3, tailBright: 0.25, mech: 0.12 },
        L4: { name: 'Loop 4: + each gun\'s character', loop: 4, vol: 0.85, refl: 0.35, refLp: 3500, ring: 0.05, modes: [230, 520, 1170], tail: 0.22, tailSecs: 1.3, tailBright: 0.25, mech: 0.12 },
        L5: { name: 'Loop 5: + takes, recording', loop: 5, vol: 1.0, refl: 0.33, refLp: 3200, ring: 0.05, modes: [230, 520, 1170], tail: 0.24, tailSecs: 1.4, tailBright: 0.22, mech: 0.12, drive: 1.8 }
      },
      // posDur / negDur: the pressure pulse's positive and negative parts (s); noiseTau / lowTau: how fast the burst
      // and the thump die (s); blastLp: how bright the burst is (Hz); crack: supersonic
      // vol sets each gun's real loudness (each blast is made at full scale): the Whisper about 9 dB under the P-9
      weapons: {
        p9: { vol: 0.9, pulse: 1, posDur: 0.0007, negDur: 0.003, burst: 0.7, noiseTau: 0.009, blastLp: 6000, lowF: 95, lowAmt: 0.5, lowTau: 0.04, crack: 0, suppressed: 0, boom: 0, cycle: 0.035, cycle2: 0.03, pump: 0 },
        // 2026-11-13 [Laurent: "very similar to P-9 but more explosive"]: the P-9's blast with a longer, fuller pulse, more hot
        // gas that lasts longer and a deeper, longer thump; a little louder
        // 2026-11-13 [Laurent: "more akin to the Bulkhead's"]: the Bulkhead's blast, without its pump
        muncher: { vol: 1.0, pulse: 1, posDur: 0.0012, negDur: 0.005, burst: 0.9, noiseTau: 0.02, blastLp: 4500, lowF: 60, lowAmt: 0.9, lowTau: 0.09, crack: 0, suppressed: 0, boom: 0.5, cycle: 0, cycle2: 0, pump: 0 },
        whisper: { vol: 0.32, pulse: 1, posDur: 0.0005, negDur: 0.002, burst: 0.6, noiseTau: 0.004, blastLp: 1600, lowF: 120, lowAmt: 0.3, lowTau: 0.02, crack: 0, suppressed: 1, boom: 0, cycle: 0.03, cycle2: 0.025, pump: 0 },
        carbine: { vol: 0.95, pulse: 1, posDur: 0.0008, negDur: 0.0035, burst: 0.8, noiseTau: 0.012, blastLp: 8000, lowF: 80, lowAmt: 0.55, lowTau: 0.05, crack: 0.9, suppressed: 0, boom: 0, cycle: 0.045, cycle2: 0.035, pump: 0 },
        bulkhead: { vol: 1.0, pulse: 1, posDur: 0.0012, negDur: 0.005, burst: 0.9, noiseTau: 0.02, blastLp: 4500, lowF: 60, lowAmt: 0.9, lowTau: 0.09, crack: 0, suppressed: 0, boom: 0.5, cycle: 0, cycle2: 0, pump: 0.38 },
        // 2026-11-21 new Ballistic guns [CLAUDE, shaped from the ones above]: Kestrel a short, light Carbine; Gremlin the Carbine a little
        // tighter; Semi-auto rifle a bigger, deeper Carbine; Simple pistol the P-9 smaller; Pocket shotgun the Mulcher, sharper
        smg: { vol: 0.8, pulse: 1, posDur: 0.0006, negDur: 0.0028, burst: 0.75, noiseTau: 0.008, blastLp: 7000, lowF: 100, lowAmt: 0.4, lowTau: 0.035, crack: 0, suppressed: 0, boom: 0, cycle: 0.03, cycle2: 0.025, pump: 0 },
        bullpup: { vol: 0.9, pulse: 1, posDur: 0.0007, negDur: 0.0032, burst: 0.8, noiseTau: 0.011, blastLp: 7600, lowF: 85, lowAmt: 0.5, lowTau: 0.045, crack: 0.8, suppressed: 0, boom: 0, cycle: 0.04, cycle2: 0.03, pump: 0 },
        rifle: { vol: 1.0, pulse: 1, posDur: 0.001, negDur: 0.0045, burst: 0.85, noiseTau: 0.016, blastLp: 7000, lowF: 70, lowAmt: 0.7, lowTau: 0.07, crack: 1, suppressed: 0, boom: 0.2, cycle: 0.05, cycle2: 0.04, pump: 0 },
        simplePistol: { vol: 0.75, pulse: 1, posDur: 0.0006, negDur: 0.0026, burst: 0.65, noiseTau: 0.007, blastLp: 6500, lowF: 110, lowAmt: 0.4, lowTau: 0.03, crack: 0, suppressed: 0, boom: 0, cycle: 0.03, cycle2: 0.025, pump: 0 },
        pocketShotgun: { vol: 1.0, pulse: 1, posDur: 0.0011, negDur: 0.0045, burst: 0.9, noiseTau: 0.018, blastLp: 5000, lowF: 65, lowAmt: 0.85, lowTau: 0.08, crack: 0, suppressed: 0, boom: 0.45, cycle: 0, cycle2: 0, pump: 0 }
      },
      // Feedback Round 01 #3: "the sound was muffled, like it was suppressed". The Bulkhead's burst is the darkest of the
      // guns (4500 Hz) and its big 60 Hz thump sets the peak, so the blast itself ends up quiet. Three louder, brighter,
      // unsuppressed takes to pick from on the sound board; each overrides these fields of the guns in `apply` (the
      // Mulcher uses the Bulkhead's blast). pick: null = the blast above, as now. Numbers [CLAUDE], pick: Laurent
      blastTakes: {
        pick: 'C',            // [Laurent 2026-11-13, R333: "from the new set you've made, the C option is the best"]; the Mulcher too (R322)
        apply: ['bulkhead', 'muncher'],
        variants: {
          A: { name: 'Open blast', vol: 1.15, posDur: 0.0014, negDur: 0.006, burst: 1.3, noiseTau: 0.03, blastLp: 9000, lowF: 70, lowAmt: 0.55, lowTau: 0.07 },
          B: { name: 'Bright roar', vol: 1.2, posDur: 0.0013, negDur: 0.006, burst: 1.6, noiseTau: 0.045, blastLp: 12000, lowF: 80, lowAmt: 0.45, lowTau: 0.06 },
          C: { name: 'Hard crack and boom', vol: 1.2, pulse: 1.5, posDur: 0.0009, negDur: 0.005, burst: 1.2, noiseTau: 0.025, blastLp: 10000, lowF: 65, lowAmt: 0.7, lowTau: 0.1 }
        }
      }
    },
    // Recorded gunshot as the base of every Ballistic gun (2026-11-16, Laurent: "use a sound with more intensity, like
    // this one, as a base sound, then modify it to fit our various needs"). One recording, assets/audio/gun-shot-base.mp3
    // (embedded in src/gun-sample-data.js), shaped per gun in SoundKit.sampleShot. On: replaces realGun's synth blast in
    // the game (Sfx.shot); the crack (foley.crack) still goes on top. Off (on: false): back to realGun L2.
    // Variants: how much goes around the recording. Every number [CLAUDE]; Laurent picks by ear on the sound board.
    // R390 (Laurent): "do the same pitch manipulation for every bullet shot so that subsequent bullets fired by the same
    // weapon have a variety in sound each time": pitchVar +/-7% and volVar +/-8% like the glass; pitchStep: a gun's next
    // shot is at least this share of pitchVar away from its last one (CLAUDE)
    sampleGun: {
      on: true,
      pick: 'B',              // [R382, Laurent: "Keep B"]: recording + metal ship
      variants: {
        A: { name: 'Recording only', vol: 0.8, pitchVar: 0.07, pitchStep: 0.35, volVar: 0.08, room: 0, pulse: 0 },
        B: { name: 'Recording + metal ship', vol: 0.8, pitchVar: 0.07, pitchStep: 0.35, volVar: 0.08, room: 1, pulse: 0 },
        C: { name: 'Recording + ship + hard pulse', vol: 0.75, pitchVar: 0.07, pitchStep: 0.35, volVar: 0.08, room: 1, pulse: 0.5 }
      },
      // the metal ship (realGun L2's room, with a shorter reverb tail: the recording has its own)
      choke: 0.25,            // share of a shot's tail kept when the same gun fires again (full auto) (CLAUDE)
      room: { refl: 0.15, refLp: 3500, ring: 0.03, modes: [230, 520, 1170], tail: 0.12, tailSecs: 1.2, tailBright: 0.25 },
      // Per gun. rate: speed and pitch (below 1 = bigger, lower, longer tail); len: s kept (fade: s of fade-out at the
      // end); hp / lp: cut below / above (Hz); low: dB at lowF (shelf); mid: dB at midF (bell); drive: saturation
      // (0 = none); room: share of the ship; pulse: share of the synth pulse (variant C). Pirates' guns use the same rows.
      // s: which recording (GUN_SAMPLE_DATA key; none = 'base', the R381 recording). R391: Bulkhead, Mulcher, Carbine have their own
      // skip: s cut from the start of the recording (R393: the Bulkhead's file rises over about 35 ms; Laurent: "shorten the attack")
      weapons: {
        p9: { vol: 0.89, rate: 0.92, len: 0.8, fade: 0.25, hp: 55, lp: 12000, lowF: 140, low: 3, midF: 1800, mid: 1, drive: 0, room: 1, pulse: 1 },         // magnum: big, a bit lower, full tail
        whisper: { vol: 0.24, rate: 1.3, len: 0.16, fade: 0.08, hp: 260, lp: 1500, lowF: 200, low: -4, midF: 700, mid: 2, drive: 0, room: 0.35, pulse: 0 }, // suppressed .22: small, dark, cut short
        carbine: { s: 'gunCarbine', vol: 1.03, rate: 1.0, len: 1.0, fade: 0.4, hp: 40, lp: 20000, lowF: 140, low: 0, midF: 2500, mid: 0, drive: 4, room: 1, pulse: 0.5 },   // R391: its own AK-74 recording, as given
        bulkhead: { s: 'gunBulkhead', skip: 0.04, vol: 1.31, rate: 1.0, len: 1.6, fade: 0.6, hp: 30, lp: 20000, lowF: 110, low: 0, midF: 900, mid: 0, drive: 2.5, room: 1, pulse: 0.5 },  // R391: its own shotgun blast recording, as given
        muncher: { s: 'gunMulcher', vol: 1.4, rate: 1.0, len: 1.0, fade: 0.4, hp: 30, lp: 20000, lowF: 100, low: 0, midF: 700, mid: 0, drive: 2.5, room: 1, pulse: 0.5 },
        // 2026-11-21 new Ballistic guns [CLAUDE]: the same recordings, shaped by rate (pitch), length and loudness
        // Levels (2026-11-21, measured, first 0.15 s of each shot): Carbine and P-9 -9 dB, rifle -9, Pulse Cannon -9, Kestrel -11, Gremlin -12, Blaster -12
        // 2026-11-21 (Laurent): his own recordings for the Kestrel ("pitch it up a little bit"), the Gremlin and the Ironwood
        // (assets/audio/gun-smg.mp3, gun-bullpup.mp3, gun-rifle.mp3, embedded in src/weapon-sample-data.js) [FIXED: which file]; shaping [CLAUDE]
        smg: { s: 'gunSmg', vol: 0.88, rate: 1.06, len: 0.5, fade: 0.2, hp: 60, lp: 18000, lowF: 160, low: 0, midF: 2800, mid: 0, drive: 1.5, room: 0.8, pulse: 0.3 }, // the first single shot of his Kestrel take; was the Carbine's at 1.18
        bullpup: { s: 'gunBullpup', vol: 1.6, rate: 1.0, len: 0.75, fade: 0.3, hp: 45, lp: 20000, lowF: 140, low: 0, midF: 2500, mid: 0, drive: 1.5, room: 1, pulse: 0.4 },
        rifle: { s: 'gunRifle', vol: 1.0, rate: 1.0, len: 0.52, fade: 0.16, hp: 30, lp: 20000, lowF: 110, low: 1, midF: 2000, mid: 0, drive: 1.5, room: 1, pulse: 0.5 }, // the Gewehr 98 shot, cut before the bolt (the bolt is its own cue: sampleBolt)
        // 2026-11-21 (Laurent): Plasma guns with a recording of their own (Sfx.shot plays these first; the old synth stays while they decode)
        // 2026-11-26 (Laurent): the Arc Pistol's shot is his bug zapper download (assets/audio/gun-arc.mp3: 0.067 to 0.687 s of the take, mono,
        // -1 dB peak) [FIXED: which file]; shaping [CLAUDE]. The Blaster keeps its own (its sound: 'arc' only names its synth fallback)
        arc: { s: 'gunArc', vol: 0.7, // 2026-11-26 (Laurent: "a bit quieter"): 1.0 -> 0.7, about -3 dB
               rate: 1.0, len: 0.62, fade: 0.15, hp: 80, lp: 18000, lowF: 140, low: 0, midF: 2000, mid: 0, drive: 1.5, room: 0.8, pulse: 0 },
        blaster: { s: 'gunBlaster', vol: 1.1, rate: 1.0, len: 0.75, fade: 0.3, hp: 80, lp: 18000, lowF: 140, low: 0, midF: 2000, mid: 0, drive: 1.5, room: 0.8, pulse: 0 },        // his sci-fi blaster shot; drive 1.5: a little grit (no clean tones)
        pulseCannon: { s: 'gunPulseCannon', vol: 0.76, rate: 1.0, len: 1.2, fade: 0.55, hp: 35, lp: 16000, lowF: 90, low: 1, midF: 900, mid: 0, drive: 1, room: 1, pulse: 0 },  // his explosion with debris, first 1.2 s (fires every 0.9 s; choke takes the tail down)
        simplePistol: { s: 'gunSlate', vol: 0.8, rate: 1.0, len: 0.9, fade: 0.4, hp: 70, lp: 18000, lowF: 160, low: 0, midF: 1900, mid: 0, drive: 1.5, room: 0.8, pulse: 0.5 }, // 2026-11-21 (Laurent): his own pistol shot (gun-slate.mp3) [FIXED: which file]; was the base recording at 1.12 [CLAUDE: shaping]
        pocketShotgun: { s: 'gunMulcher', vol: 1.3, rate: 1.06, len: 0.8, fade: 0.35, hp: 35, lp: 20000, lowF: 100, low: 0, midF: 800, mid: 0, drive: 2.5, room: 1, pulse: 0.5 }   // R391: its own shotgun recording; cut at 1 s (a quieter second sound follows at 1 to 1.9 s; R392, Laurent: "Keep it cut")
      }
    },
    // 2026-11-21 (Laurent): the Ironwood's bolt from his Gewehr 98 take: open (handle up, bolt back) when the hand starts
    // the bolt, close (bolt forward, handle down) when it starts forward (weapons.js, bolt share closeAt). Cuts and levels [CLAUDE]
    sampleBolt: { on: true, closeAt: 0.55,
      open: { s: 'rifleBoltOpen', vol: 0.55, rate: 1.0, rateVar: 0.03, volVar: 0.06, len: 0.32, fade: 0.08, hp: 350, lp: 16000 },   // hp: drops the shot's boom under it in the take
      close: { s: 'rifleBoltClose', vol: 0.55, rate: 1.0, rateVar: 0.03, volVar: 0.06, len: 0.42, fade: 0.1, hp: 350, lp: 16000 } },
    // 2026-11-21 (Laurent: "lets try this for shotgun reload"): recorded reload cues per gun in place of the synth reload. Each cue
    // plays when the reload is `at` of the way through (0 = the start), so they follow the animation (CONFIG.anim.viewmodel.reload.guns:
    // the Pocket shotgun opens in 0 to 0.12 and closes in 0.78 to 0.84; the close clack is 0.21 s into the second cut). Cancelled reloads stop the rest.
    // 2026-11-25 (Laurent: "add sounds for the cylinder swing, rod punch and flick, use this as base sounds"): cuts of his download
    // freesound_community-clean-revolver-reload-6889.mp3 (assets/CREDITS.md), played on the P-9's swing-out reload events
    // (src/anim/viewmodel-anim.js): open = the cylinder swinging out (reload start), eject = the rod punched (the cases go),
    // shut = the cylinder closing (the flick at the end of a full reload, or a cut-short reload swinging shut). Each cue: s = the
    // embedded cut, from = s into the cut file (open: clacks 0.50 and 0.60 s in; rod: its stop at 0.52; close: slam from 0.06), len = s played; the cut points were picked from the loudness alone (Claude can't listen):
    // check them on the sound board ("Revolver" row). [CLAUDE: cuts, levels]
    sampleRevolver: { on: true,
      guns: { p9: { open: 'open', eject: 'rod', twist: 'twist', roundIn: 'round', shut: 'close' } }, // a gun with roundIn plays no synth shell sound
      cues: {
        open:  { s: 'revolverOpen', from: 0.46, vol: 0.55, rate: 1.0, rateVar: 0.03, volVar: 0.06, len: 0.26, fade: 0.06, hp: 80, lp: 18000 },  // the swing-out clacks (0.74 to 1.00 s of the take)
        rod:   { s: 'revolverRod', from: 0.47, vol: 0.5, rate: 1.0, rateVar: 0.03, volVar: 0.06, len: 0.21, fade: 0.06, hp: 80, lp: 18000 },    // the rod's hard stop (1.49 to 1.70 s)
        // 2026-11-25 (Laurent: "Switch the sound of the round going in for a pitched up version of this sound": his download
        // freesound_community-shell-load-87813.mp3, cut 0.10 to 0.46 s): plays as each round starts into its chamber; at rate 1.25 the
        // first contact comes at once and the seat thud about 0.1 s later, as the round seats [CLAUDE: rate, level]
        round: { s: 'revolverRound', from: 0.025, vol: 0.5, rate: 1.25, rateVar: 0.04, volVar: 0.08, len: 0.26, fade: 0.06, hp: 120, lp: 18000 },
        // 2026-11-25 (Laurent: "a short variation of the close flick noise for the first shorter flick to spin the cylinder around"):
        // the wrist twist after the third round; the same cut, its slam and the start of the spin only, lighter and a touch higher [CLAUDE: numbers]
        twist: { s: 'revolverClose', from: 0.03, vol: 0.38, rate: 1.08, rateVar: 0.03, volVar: 0.06, len: 0.22, fade: 0.08, hp: 120, lp: 16000 },
        close: { s: 'revolverClose', from: 0, vol: 0.55, rate: 1.0, rateVar: 0.03, volVar: 0.06, len: 0.51, fade: 0.1, hp: 80, lp: 18000 }           // the slam shut and the spin (2.86 to 3.37 s)
      } },
    sampleReload: { on: true, guns: {
      pocketShotgun: { cues: [
        { at: 0, s: 'shotgunBreakOpen', vol: 0.5, rate: 1.0, rateVar: 0.03, volVar: 0.06, len: 0.4, fade: 0.1, hp: 80, lp: 18000 },     // the latch and the barrels dropping open
        { at: 0.672, s: 'shotgunBreakClose', vol: 0.5, rate: 1.0, rateVar: 0.03, volVar: 0.06, len: 0.55, fade: 0.12, hp: 80, lp: 18000 } ] }, // two shells in, then it snaps shut
      // 2026-11-21 (Laurent: "use these three sounds in its reload animation, regardless of type"): the Hydra, every ammo type. Its reload
      // is the Pulse Cannon's (module out 0.07, new one in 0.62, seated 0.7, gun back up 0.93). The steam vents as the module unlatches,
      // the gadget's opening half as it comes out, its closing half as the new one seats, the beep-beep when it is ready. Timing, cuts
      // and levels [CLAUDE]. The fractions scale with the reload (2.4 s; Flares 1.6 s).
      hydra: { cues: [
        { at: 0.0, s: 'hydraSteam', vol: 0.32, rate: 1.0, rateVar: 0.04, volVar: 0.08, len: 0.95, fade: 0.25, hp: 200, lp: 14000 },
        { at: 0.06, s: 'hydraGadget', vol: 0.55, rate: 1.0, rateVar: 0.03, volVar: 0.06, len: 0.5, fade: 0.06, hp: 90, lp: 18000 },
        { at: 0.6, s: 'hydraGadget', skip: 0.5, vol: 0.55, rate: 1.0, rateVar: 0.03, volVar: 0.06, len: 0.7, fade: 0.2, hp: 90, lp: 18000 },
        { at: 0.9, s: 'hydraBeep', vol: 0.3, rate: 1.0, rateVar: 0.02, volVar: 0.05, len: 0.38, fade: 0.04, hp: 300, lp: 12000 } ] } } },
    // 2026-11-21 (Laurent: "can you try looping these short bursts"): the Plasma Welder's loop from his welding-torch take, in place of
    // the Torch's synth flame. A: one stretch of the take as recorded (3.8 s, its gaps kept); B: twelve bursts butted together with 50 ms
    // crossfades (9.7 s, almost no gaps). Looped with an xfade s seam, from a fresh place each time. Pick by ear on the sound board [CLAUDE]
    sampleWelder: { on: true, pick: 'B', // Laurent 2026-11-21: "B for Welder"
      hold: 0.16, fadeIn: 0.03, fadeOut: 0.1, variants: {
      A: { name: 'As recorded', s: 'welderLoopA', from: 0.05, to: 3.75, xfade: 0.3, vol: 0.55, rate: 1, rateVar: 0.04, hp: 150, lp: 16000, comp: { threshold: -24, ratio: 4, attack: 0.003, release: 0.1 } },
      B: { name: 'Bursts butted', s: 'welderLoopB', from: 0.05, to: 9.6, xfade: 0.3, vol: 0.55, rate: 1, rateVar: 0.04, hp: 150, lp: 16000, comp: { threshold: -24, ratio: 4, attack: 0.003, release: 0.1 } } } },
    // 2026-11-21 (Laurent): "use this sound for whenever you shoot a gun that is empty. it could be pitched differently for different
    // guns": his empty-gun take (two clicks) in place of the synth dry fire. take: which click (A the first, B the second); rate per
    // gun (pistols higher, long guns and shotguns lower), else per family; Melee has none [CLAUDE: rates]
    sampleDry: { on: true, pick: 'A', vol: 0.5, rateVar: 0.04, volVar: 0.08, hp: 120, lp: 18000,
      takes: { A: { s: 'dryFire', skip: 0, len: 0.16, fade: 0.06 }, B: { s: 'dryFire', skip: 0.25, len: 0.12, fade: 0.05 } },
      family: { ballistic: 1.0, plasma: 0.9, fuel: 0.8 },
      guns: { whisper: 1.25, simplePistol: 1.15, p9: 1.05, flare: 1.1, muncher: 1.1, smg: 1.08, carbine: 1.0, bullpup: 1.0, rifle: 0.92,
        bulkhead: 0.85, pocketShotgun: 0.95, arc: 1.1, blaster: 1.05, pulse: 0.95, coil: 0.85, pulseCannon: 0.8 } },
    // R383 (Laurent, 2026-11-16): "The intensity of the new sound now drowns all the other sounds we added in, let's
    // change the synth whiz to this sound, and then we need to make the impact sound more intense as well to match".
    // Recording: assets/audio/ricochet-metal.mp3 (embedded as GUN_SAMPLE_DATA.ricochet). Shaping numbers [CLAUDE].
    // vol / rate / rateVar / volVar / skip (s into the recording) / len / fade (s) / hp / lp (Hz) / drive: SoundKit.playSample
    sampleFx: {
      // a Pirate's round flying past your head: the recording replaces the synth whiz (foley.whiz stays as the fallback)
      whiz: { on: true, vol: 0.9, rate: 1.0, rateVar: 0.08, volVar: 0.08, skip: 0, len: 0.75, fade: 0.45, hp: 350, lp: 16000, drive: 1.5 },
      // a round landing on a hard surface: the recording's first hit (no whine) laid over the bulletHit recipe
      // R384: off: the metal impact recording (sampleHits) replaces it
      hitPing: { on: false, mats: ['metal', 'wall', 'door', 'deck'], vol: 0.6, rate: 1.1, rateVar: 0.12, volVar: 0.1, skip: 0, len: 0.14, fade: 0.08, hp: 300, lp: 14000, drive: 3, matVol: { metal: 1, wall: 0.85, door: 0.9, deck: 0.7 } },
      hitBoost: 2.2           // (R384: only for a material with no recording, or while they decode) the bulletHit recipe (every material) x this, into the grit saturator: harder and dirtier
    },
    // R384 (Laurent, 2026-11-16): one recording per impact: "New sound for hitting a metal impact, ... a wooden impact,
    // ... deck, ... Pirate, ... astropod". Replaces the bulletHit recipe for each material listed (the recipe stays the
    // fallback). Walls, doors and (R385) the deck are ship metal: the metal clang, lower. Your rounds into an Astropod play `pod` too
    // (head: x head.rate, x head.vol). Files: assets/audio/hit-*.mp3, embedded as GUN_SAMPLE_DATA.hit*. Shaping [CLAUDE]
    // 2026-11-18 (Rogue playtest): your round on a Pirate's worn plate plays the armour clank (foley.armourHit); the wound sound
    // plays too only when at least fleshShare of the hit got through to its health (or it died) [CLAUDE]
    armourMix: { fleshShare: 0.5 },
    // 2026-11-21 (Laurent): Epsis Cola from his recordings [FIXED]: the twist cap and its pop from a jar-opening recording (the take's first
    // 0.32 s is the turning, then the pop, so it plays from the 'twist' event and the pop adds nothing), and the swallows from a gulp
    // recording (a different take each time, never the same twice). Files assets/audio/cola-*.wav, embedded as GUN_SAMPLE_DATA.cola*.
    // The synth Foley (canTwist, canOpen C, gulp) plays while they decode or if on is false. Shaping [CLAUDE]
    sampleCola: { on: true,
      twist: { vol: 0.5, rateVar: 0.03, volVar: 0.06, len: 0.9, fade: 0.08, hp: 60, lp: 16000, takes: ['colaTwistA', 'colaTwistB', 'colaTwistC'], takeVol: [1.0, 1.15, 1.15] },
      gulp: { vol: 0.2, rateVar: 0.04, volVar: 0.08, len: 0.47, fade: 0.06, hp: 60, lp: 14000, takes: ['colaGulp1', 'colaGulp3', 'colaGulp4', 'colaGulp5', 'colaGulp6'], takeVol: [1.0, 1.1, 0.75, 0.85, 1.0] },
      // 2026-11-21 (Laurent): the burp, taken out of the swallows; it comes with the toss (CONFIG.cola.burpChance), from the player, not the can
      // 2026-11-21 (Laurent): the can hitting the ground, his soda-can-falling recording (about 1.1 s of bounces), in place of the synth klinks (canClatter plays while it decodes)
      land: { vol: 0.3, rateVar: 0.04, volVar: 0.08, len: 1.1, fade: 0.1, hp: 80, lp: 16000, takes: ['colaLand'], takeVol: [1.0] },
      burp: { vol: 0.2, rateVar: 0.04, volVar: 0.08, len: 0.47, fade: 0.1, hp: 50, lp: 14000, takes: ['colaBurp'], takeVol: [1.0] } },
    // 2026-11-18 (Laurent): the thrown Shiv striking metal (walls, doors, deck, metal props; crates keep their own landing) and a
    // Pirate's worn plate, from his knife-throw recording (assets/audio/shiv-hit-metal.mp3). On a plate: this sound only, no
    // sparks, no armour clank, no plate-break sound, no landing clang [FIXED: Laurent]. The Shiv's wound sound still follows when half the stab got through (armourMix.fleshShare) [FIXED: R602]. Played from the hit; the faint lead-in is
    // skipped by the decoder start. Shaping per variant [CLAUDE]; pick by ear on the sound board (fields as sampleHits)
    sampleShiv: { on: true, pick: 'A', plateVol: 1.0, variants: { // Laurent 2026-11-18 (R601): A As recorded
      A: { name: 'As recorded', s: 'shivMetal', vol: 1.0, rate: 1.0, rateVar: 0.06, volVar: 0.08, len: 0.16, fade: 0.07, hp: 150, lp: 18000, drive: 2 },
      B: { name: 'Heavier, lower', s: 'shivMetal', vol: 1.0, rate: 0.8, rateVar: 0.06, volVar: 0.08, len: 0.2, fade: 0.09, hp: 100, lp: 14000, drive: 3 },
      C: { name: 'Bright, gritty', s: 'shivMetal', vol: 0.9, rate: 1.15, rateVar: 0.06, volVar: 0.08, len: 0.14, fade: 0.06, hp: 400, lp: 18000, drive: 5 } },
      // 2026-11-18 (Laurent): the Shiv striking a crate ("hits wood (crate)"), the stab of his knife stab-and-pull recording, the pull
      // left out [FIXED]. A: the strike and its short body thud (about 0.24 s); B: the first strike only (about 0.08 s) [CLAUDE]; pick by ear
      crate: { pick: 'A', variants: { // Laurent 2026-11-18 (R603): A Stab
        A: { name: 'Stab', s: 'shivCrate', vol: 0.9, rate: 1.0, rateVar: 0.05, volVar: 0.08, len: 0.24, fade: 0.08, hp: 60, lp: 16000, drive: 1.5 },
        B: { name: 'Strike only', s: 'shivCrate', vol: 0.9, rate: 1.0, rateVar: 0.05, volVar: 0.08, len: 0.08, fade: 0.03, hp: 60, lp: 16000, drive: 1.5 } } },
      // 2026-11-18 (Laurent): pulling a stuck Shiv out (you or a Pirate): the pull of the same recording [FIXED]; shaping [CLAUDE]
      pull: { pick: 'A', variants: {
        A: { name: 'Pull', s: 'shivPull', vol: 0.9, rate: 1.0, rateVar: 0.05, volVar: 0.08, len: 0.36, fade: 0.1, hp: 60, lp: 16000, drive: 1.5 } } } },
    // 2026-11-17 (Laurent: "add a ton of splashes to the noises of the leech when it attacks and dies", his three splash
    // recordings [FIXED]). Each grab and death plays a burst of them (Foley.splashes) on top of the picked leechGrab / leechDie
    // version: count of them, spread over `spread` s (bunch > 1: most early), each a random file, pitch from `rate`, started
    // `skip` s in, `len` s long, the last `fall` quieter. Numbers [CLAUDE]
    // 2026-11-18 (Laurent, F5): his freight elevator recording under the car doors and the ride (layered with the picked take; its level is
    // the take's `rec`), and his elevator ding just before the car doors open. assets/audio/elevator-*.mp3, embedded; Foley.elevRec / elevDing.
    // Times are s into each cut file. [CLAUDE: cut points and levels; Laurent picks by ear]
    sampleElevator: { on: true,
      close: { s: 'elevClose', hitAt: 1.0, len: 1.6, fadeIn: 0.06, fade: 0.4 },    // the doors shutting: the slam's onset is 1.0 s in, timed to land as the panels meet
      open: { s: 'elevOpen', from: 0.3, len: 1.5, fadeIn: 0.05, fade: 0.5 },      // the doors opening: the first clatter, 0.35 s after it starts
      rideStart: { s: 'elevRideStart', from: 0.2, fadeIn: 0.03 },              // the motor starting (it comes in 0.25 s after `from`), then running
      rideEnd: { s: 'elevRideEnd', cutAt: 4.05, cutBefore: 0.35, len: 1.8, fadeIn: 0.5, fade: 0.3 }, // crossfaded in for the last len s: the motor cuts out cutBefore s before the arrival
      ding: { name: 'Recording', s: 'elevDing', vol: 0.75, hp: 420, len: 1.95, fade: 0.6 }          // hp: drops the rumble under the ding in the recording
    },
    // 2026-11-18 (Laurent, F5): his straining, boot stomp and creak recordings for the ledge grab, landings on a lower metal surface and falls
    // (assets/audio/boot-stomps.mp3, pullup-strain.mp3, metal-creak.mp3, embedded; Foley.bodyRec). Levels per piece even out the takes.
    // Which sounds use them and how loud: the take's rec, strain, kicks, stomp, creak (CONFIG.audio.foley pullUp / shaftClang / fallImpact D). [CLAUDE numbers]
    sampleBody: { on: true,
      dropFrom: 1.0,         // m: a landing from this high or more (and under CONFIG.fall.safe) plays a stomp and a creak (Sfx.dropLand); flat jumps don't [CLAUDE]
      heavyFrom: 5.0,        // m: a fall from this high adds the take's deep boom under the stomp [CLAUDE]
      drop: { name: 'Stomp and creak', rec: 1, stomp: 1.6, creak: 0.3, creakLen: [0.4, 0.7] },   // a landing from dropFrom to CONFIG.fall.safe (louder the higher)
      pullTop: { rec: 1, stomp: 0.8, creak: 0, creakLen: [0.3, 0.5] },   // your boot coming down on top at the end of a pull-up (outside the shaft)
      stomps: { s: 'bootStomps', slot: 0.7, len: 0.55, fade: 0.15, rate: [0.94, 1.06], hp: 35, kickHp: 260,
        hits: [{ i: 0, g: 0.9 }, { i: 1, g: 0.75 }, { i: 2, g: 2.2 }, { i: 3, g: 0.9 }, { i: 4, g: 1.4 }, { i: 5, g: 1.0 }], // slot 6 (too faint) left out
        boom: { i: 7, g: 0.6 }, boomLen: 0.65 },          // the take's deep boom, under the stomp of a big fall
      strain: { s: 'pullStrain', slot: 1.1, at: 0.06, fade: 0.12, rate: [0.95, 1.05], hp: 90,
        takes: [{ i: 0, len: 0.6, g: 1.0 }, { i: 1, len: 0.8, g: 1.3 }, { i: 2, len: 0.5, g: 1.1 }, { i: 3, len: 0.45, g: 1.7 }, { i: 4, len: 0.53, g: 0.4 }, { i: 5, len: 0.8, g: 0.4 }] },
      creak: { s: 'metalCreak', from: [0.15, 2.9], delay: 0.03, fadeIn: 0.06, fade: 0.25, rate: [0.85, 1.1], hp: 60 }
    },
    // 2026-11-22 (Laurent, R1226): the Larva crunch is his recording (assets/audio/larva-crunch.mp3), "a slightly less loud version":
    // vol 0.7 (-3 dB), then 0.25x that (R1229, Laurent 2026-11-22: "too loud in the player's ears"): 0.175; 2026-11-26 Laurent: halved again to 0.0875 (synth fallback halved too). R1227 (Laurent, "Start at big crunch"): only the big crunch, from 1.112 s into the file (its onset 1.1196 s,
    // measured in the browser's decode, less 7 ms) for 0.58 s (its tail is under -40 dB by 1.69 s); fadeIn keeps the cut from clicking.
    // from: null = the whole file from its first sound. Off, or while it decodes: the synthesized CONFIG.audio.foley.larvaCrunch plays instead.
    // 2026-11-22 (Laurent, Mangler M4): his four recordings (assets/audio/mangler-*.mp3, embedded by tools/embed-mangler-sounds.sh).
    // The synth takes (foley mBuzz, mScreech, mStep, mDoorHit) only play while these decode. Times are s into each cut. [CLAUDE: the cuts and numbers]
    sampleMangler: {
      on: true,
      // Door hits: each hit plays one of the three bangs of the take (never the same twice in a row), as the hit lands
      door: { file: 'manglerDoor', vol: 0.8, bangs: [[0.02, 0.4], [0.42, 0.42], [0.84, 0.69]], fade: 0.12, rateVar: 0.05, volVar: 0.08 },
      // Footfalls: the sandal walk-and-trip take cut at each step; a Mangler plays the pieces in order from a random one, looping,
      // each until the next starts (the take's own uneven gaps), the gaps shortened when it rushes; tripStart..: the scramble (the trip)
      steps: { file: 'manglerSteps', vol: 0.6, onsets: [0.0, 0.6, 1.06, 1.54, 2.24, 2.54, 2.98, 3.18, 3.36, 3.52, 3.82, 4.5], end: 5.2,
               fade: 0.05, rushMax: 2.2, rateBySize: 0.25, rateVar: 0.04, volVar: 0.1 },
      screech: { file: 'manglerScreech', vol: 0.75, len: 1.14, fade: 0.25, rateBySize: 0.15, rateVar: 0.04 }, // "a shortened version" (0.06 to 1.2 s of the take)
      // Buzz: a 0.5 s stretch of the wasp-wings cut from a random point, one every CONFIG.audio.mangler.buzzEvery s (they overlap)
      // 2026-11-22 (Laurent): "remove the wing noises from the manglers buzz": lp cuts the papery wing rattle (1.5 to 10 kHz, from
      // 0.28 s into the take) about 30 dB and keeps the low buzz (under 600 Hz), its loudness unchanged. [CLAUDE: 700 Hz]
      blast: { file: 'manglerBlast', vol: 0.9, len: 1.37, fade: 0.2, rateBySize: 0.2, rateVar: 0.04 }, // the death blast [Laurent 2026-11-22: cartoon explosion]; foley mBlast C only while it decodes
      buzz: { file: 'manglerBuzz', vol: 0.3, len: 0.5, fromMax: 0.26, fadeIn: 0.12, fade: 0.15, rateBySize: 0.2, rateVar: 0.05, volVar: 0.1, lp: 700 }
    },
    // 2026-11-22 (Laurent, R1292): seat sounds from his two recordings, cut by Claude (assets/audio/seat-*.mp3, src/seat-sample-data.js).
    // sit: the couch shuffle (sitting down and standing up); squeak: the office chair squeak on sitting on a swivel seat; turn: its
    // creak while you turn on one (louder the faster). vols [CLAUDE], set by ear.
    sampleSeat: { on: true,
      sit:    { vol: 0.5, rateVar: 0.04, volVar: 0.08, len: 1.0, fade: 0.1, hp: 60, lp: 14000, takes: ['seatSitA', 'seatSitB'], takeVol: [1.0, 1.0] },
      squeak: { vol: 0.35, rateVar: 0.05, volVar: 0.1, len: 0.75, fade: 0.08, hp: 120, lp: 16000, takes: ['seatSqueakA', 'seatSqueakB', 'seatSqueakC'], takeVol: [0.8, 1.0, 1.0] },
      turn:   { vol: 0.3, rateVar: 0.06, volVar: 0.1, len: 0.9, fade: 0.15, hp: 120, lp: 16000, takes: ['seatTurnA', 'seatTurnB', 'seatTurnC', 'seatTurnD'], takeVol: [1.0, 1.0, 1.0, 1.0] } },
    // 2026-11-27 (Laurent): the fists' sounds, from his three downloads (src/tools/cut-punch-sounds.sh -> assets/audio/punch-*.mp3,
    // src/punch-sample-data.js). flesh: a punch on an Astropod, an unarmoured Pirate or any other creature; metal: a punch on a wall,
    // door or prop, or on a Pirate's worn plate (body) or helmet (head); whiff: a punch that hits nothing, one of six takes (not the
    // last again). They replace the bare melee whoosh and hit sounds for the fists (the noise Astropods hear is unchanged).
    // vols and the variation [CLAUDE], to set by ear.
    samplePunch: { on: true,
      flesh: { vol: 0.8, rateVar: 0.05, volVar: 0.1, len: 0.72, fade: 0.15, takes: ['punchFlesh'] },
      metal: { vol: 0.75, rateVar: 0.05, volVar: 0.1, len: 1.37, fade: 0.3, takes: ['punchMetal'] },
      whiff: { vol: 0.55, rateVar: 0.06, volVar: 0.12, len: 0.42, fade: 0.1, takes: ['punchWhiff1', 'punchWhiff2', 'punchWhiff3', 'punchWhiff4', 'punchWhiff5', 'punchWhiff6'] } },
    // 2026-11-25 (Laurent): the Roach chirp is his cricket download (assets/audio/roach-chirp.mp3: 0.2 to 1.0 s of the take, its two
    // chirps, mono). vol and the variation [CLAUDE]; when and how far: CONFIG.roaches.game.sound.chirpEvery, chirpRange.
    sampleRoachChirp: { on: true, file: 'roachChirp', vol: 0.5, rate: 1, rateVar: 0.06, volVar: 0.1, fade: 0.08 },
    sampleLarva: { on: true, file: 'larvaCrunch', vol: 0.0875, from: 1.112, len: 0.58, fadeIn: 0.003, fade: 0.12, rate: 1, rateVar: 0.04, volVar: 0.08 },
    // 2026-11-25 (Laurent: "should be muffled to sound like they are coming from the next room over, and play when a Pirate is looting or
    // wandering near the player but not in the same room. Cut them so they last a max of 1 or 1.5 seconds"): his three metal drop
    // recordings in place of the synth clatter for the next-door 'drop' noise (CONFIG.pirates.nearby: wander and loot, a room next to
    // yours). 8 takes in assets/audio/nearby/clatter-<n>.mp3, 1.1 to 1.4 s (src/tools/cut-nearby-sounds.sh), rotating. The muffle: hp / lp
    // (Hz) as they play, on top of the usual door muffle (a closed door between, CONFIG.audio.mix) and the distance falloff. [CLAUDE numbers]
    // 2026-11-25 (Laurent, R1488): his wet splat recording for a thrown Feral Tomato (Sfx.splat; the synth plays while it decodes or with
    // on false). Take: assets/audio/impacts/splat.mp3 (src/tools/cut-impact-sounds.sh). vol, pitch, volVar [CLAUDE]
    sampleSplat: { on: true, vol: 0.3, pitch: 0.08, volVar: 0.1 }, // vol 0.3 (was 0.6; Laurent 2026-11-25: "shouldn't be too loud")
    sampleNearby: { on: true, vol: 0.5, hp: 90, lp: 900, pitch: 0.08, volVar: 0.12,
      bump: { vol: 0.35, lp: 700 } }, // R1487 (Laurent: "Use for bump too"): a Pirate knocking into furniture next door plays the same takes, quieter and duller [CLAUDE numbers]
    // 2026-11-25 (Laurent): using a med plays his recording as it starts, in place of the synth tear (foley medStart): a med kit
    // (every overTime med) its velcro pull, an injector or stim (instant, injector) a syringe plunger and pop (5 takes, rotating).
    // Takes: assets/audio/use/<kind>-<n>.mp3 (src/tools/cut-use-sounds.sh). Rations and Batteries keep the synth tear. The end of a
    // med (foley medDone, a small injector click) is unchanged. kinds: level of each [CLAUDE]
    sampleUse: { on: true, pitch: 0.04, volVar: 0.08, moanDelay: 1.3, // s after the wrapper flick before the moan: the last swallow (0.3 s before it, 1.9 s long) is mostly breathed out [CLAUDE]
      kitKinds: ['overTime', 'bandage', 'tourniquet', 'hemoband'], // 2026-11-28: med kinds that play the kit's velcro; the others the injector [CLAUDE]
      kinds: { medkit: 0.14, injector: 0.16, candyBite: 0.16, candyMunch: 0.12, candySwallow: 0.14, candyMoan: 0.14 } }, // candy*: his candy bar crunch and munch (bite, munch events of the Smoke Sensitive bars), his swallow then breath (every swallow), the moan of content (once a bar is finished, Laurent 2026-11-25)
    // 2026-11-25 (Laurent): footstep recordings in place of the synth step cues (CONFIG.audio.foley step ... pirateStep, kept for when
    // a take is missing or this is off). Takes: assets/audio/steps/<cue>-<n>.mp3, cut and levelled by src/tools/cut-step-sounds.sh, embedded
    // in src/ui-item-sample-data.js. cues: the level of each (x the step's own loudness: walk 0.6, sprint 1, crouch 0.15, puddle and
    // wading 0.55 to 1.2, a Pirate's by its pace; the speed gauge still scales it). Takes rotate, never the same twice in a row.
    // Glass: his broken glass walk (2026-11-25, R1483). The splash bursts in shallow water (sampleSplash) still play over the wading take.
    // Levels [CLAUDE], set near the synth's peaks (step -17, puddle -21, wading -15.5 dBFS); Laurent tunes by ear
    sampleSteps: { on: true, pitch: 0.06, volVar: 0.1,
      cues: { step: 0.16, stepGrating: 0.16, stepGlass: 0.16, stepWater: 0.12, stepWade: 0.2 } }, // 2026-11-28 (Laurent: "Use the Pirate footstep C from the soundboard"): pirateStep removed, a Pirate's steps are the synth take C (foley pirateStep); its recording level was 0.9 // peaks at full step: -17, -17, -18, -14, -12 dBFS (the Pirate louder, R 2026-11-23 "echo off the metal hull")
    // 2026-11-26 (Laurent): bug crawl recordings in place of the synth leg sounds. Takes: assets/audio/steps/<cue>-<n>.mp3 (cut and
    // levelled by src/tools/cut-step-sounds.sh, embedded in src/ui-item-sample-data.js), one take per call, rotating, never the same twice
    // in a row. bugSmall (small bug crawl): a Tiny Astropod's group of feet (size under smallBelow, Laurent: "by Astropod size");
    // bugBig (medium bug crawling): every other Astropod's; mothWing (giant insect footsteps 1): one Moth wing beat; centStep (giant
    // insect footsteps 4): one Centipede leg ripple. The synth (CONFIG.audio.skitter, foley centSkitter, mothFlap) plays while they
    // decode or with on false. Timing and ranges unchanged (CONFIG.astropods.skitterSoundRange, centipedes.game.sound, moths.rules.game.sound).
    // rateBySize: an Astropod's take is pitched by size^-rateBySize (lower as they get bigger, R290). Levels and rateBySize [CLAUDE], by ear
    // 2026-11-26 (later, Laurent): roachRun (bug scuttling): one stretch of a Roach running (CONFIG.roaches.game.sound.runEvery);
    // hatchling: an Egg Cluster Hatchling's crawl is the Centipede's take "pitched up and less loud" (rate x, vol x the centStep level) [FIXED: what; numbers CLAUDE]
    sampleCrawl: { on: true, pitch: 0.06, volVar: 0.1, smallBelow: 0.8, rateBySize: 0.3,
      cues: { bugSmall: 0.3, bugBig: 0.35, mothWing: 0.056, centStep: 0.11, roachRun: 0.14 }, // roachRun 0.2 -> 0.14, mothWing 0.08 -> 0.056 (Laurent 2026-11-26: "a bit quieter", about -3 dB each)
      hatchling: { rate: 1.4, vol: 0.6 } },
    sampleSplash: { on: true, files: ['splashA', 'splashB', 'splashC'],
      grab: { count: 6, spread: 0.5, bunch: 1.6, vol: 0.75, fall: 0.6, rate: [0.85, 1.25], skip: [0, 0.15], len: [0.35, 0.7], fade: 0.2, hp: 80, lp: 14000, drive: 0 },   // bursting out of the water onto the leg
      // 2026-11-17 (Laurent): "a bit of splashes when biting, as if there was a bit of thrashing in play"; "add some splash noises to
      // the player walking in shallow water sound, and a bunch of splashing to the sprint sound" (sprinting while wading allowed the
      // same day). wade: one per stride (walking or crouched), soft; sprint: a burst per stride (sprinting, or landing in it). Pirates too.
      bite: { count: 2, spread: 0.3, bunch: 1, vol: 0.45, fall: 0.4, rate: [0.9, 1.3], skip: [0.05, 0.3], len: [0.2, 0.4], fade: 0.12, hp: 150, lp: 12000, drive: 0 },
      wade: { count: 1, spread: 0, bunch: 1, vol: 0.55, fall: 0, rate: [0.95, 1.35], skip: [0.05, 0.3], len: [0.25, 0.4], fade: 0.15, hp: 150, lp: 10000, drive: 0 },
      sprint: { count: 4, spread: 0.22, bunch: 1.2, vol: 0.5, fall: 0.5, rate: [0.85, 1.2], skip: [0, 0.2], len: [0.3, 0.5], fade: 0.15, hp: 100, lp: 12000, drive: 0 },
      // 2026-11-27 (Depot swimming) [CLAUDE, Laurent tunes by ear]: swim = one breaststroke (a slow double swish), crawl = one arm's
      // stroke (quicker, brighter), splashIn = falling into deep water (a big burst; scaled by how hard you hit it)
      swim: { count: 2, spread: 0.35, bunch: 1.2, vol: 0.5, fall: 0.4, rate: [0.8, 1.1], skip: [0.05, 0.3], len: [0.35, 0.6], fade: 0.2, hp: 120, lp: 9000, drive: 0 },
      crawl: { count: 2, spread: 0.18, bunch: 1.2, vol: 0.55, fall: 0.35, rate: [0.9, 1.25], skip: [0, 0.2], len: [0.25, 0.45], fade: 0.15, hp: 130, lp: 11000, drive: 0 },
      splashIn: { count: 8, spread: 0.7, bunch: 1.4, vol: 0.8, fall: 0.7, rate: [0.7, 1.0], skip: [0, 0.2], len: [0.4, 0.8], fade: 0.25, hp: 60, lp: 12000, drive: 0 },
      die: { count: 10, spread: 1.1, bunch: 1.3, vol: 0.7, fall: 0.75, rate: [0.75, 1.1], skip: [0, 0.25], len: [0.4, 0.8], fade: 0.25, hp: 60, lp: 12000, drive: 0 } }, // thrashing, weaker and weaker
    sampleHits: {
      on: true,
      mats: {
        metal: { s: 'hitMetal', vol: 1.0, rate: 1.0, rateVar: 0.08, volVar: 0.08, len: 0.14, fade: 0.05, hp: 150, lp: 18000, drive: 4 },
        wall: { s: 'hitMetal', vol: 1.0, rate: 0.85, rateVar: 0.08, volVar: 0.08, len: 0.16, fade: 0.06, hp: 120, lp: 14000, drive: 4 },
        door: { s: 'hitMetal', vol: 1.0, rate: 0.75, rateVar: 0.08, volVar: 0.08, len: 0.18, fade: 0.06, hp: 100, lp: 14000, drive: 4 },
        deck: { s: 'hitMetal', vol: 1.0, rate: 0.8, rateVar: 0.08, volVar: 0.08, len: 0.17, fade: 0.06, hp: 100, lp: 14000, drive: 4 }, // R385: "keep it consistent with the metal, same as walls and doors"
        crate: { s: 'hitWood', vol: 1.0, rate: 1.0, rateVar: 0.08, volVar: 0.08, len: 0.55, fade: 0.3, hp: 80, lp: 16000, drive: 3 },
        pirate: { s: 'hitPirate', vol: 1.0, rate: 1.0, rateVar: 0.06, volVar: 0.08, len: 0.5, fade: 0.25, hp: 80, lp: 16000, drive: 2.5 },
        pod: { s: 'hitPod', vol: 1.0, rate: 1.0, rateVar: 0.06, volVar: 0.08, len: 0.35, fade: 0.15, hp: 80, lp: 16000, drive: 2.5 }
      },
      head: { rate: 1.15, vol: 1.25 }   // a head hit: higher and louder, so it still reads as a headshot
    },
    // R389 (Laurent, 2026-11-16): "whenever glass breaks, alternate between playing these two sounds, or a mix of those
    // two in different slight changes in pitches". Windows (glass.js) and thrown fragile items (game.js) both use it;
    // foley.shatter stays the fallback. Each break picks A, B or both mixed (by weight), never the same choice twice in
    // a row; every take gets its own small pitch change. Files: assets/audio/glass-break-a.mp3 / -b.mp3. Numbers [CLAUDE]
    sampleGlass: {
      on: true,
      takes: {
        A: { s: 'glassA', vol: 0.8, rate: 1.0, rateVar: 0.07, volVar: 0.08, len: 2.0, fade: 0.8, hp: 200, lp: 18000, drive: 0 },
        B: { s: 'glassB', vol: 1.4, rate: 1.0, rateVar: 0.07, volVar: 0.08, len: 2.0, fade: 0.8, hp: 200, lp: 18000, drive: 0 }
      },
      weights: { A: 1, B: 1, mix: 1 },
      mix: { vol: 0.7, offset: 0.025 },  // both at once: each this loud, the second starting up to offset s later
      item: { vol: 0.7, rate: 1.12, len: 1.2 } // a thrown bottle or other small fragile item: smaller, a bit higher, shorter
    },
    // 2026-11-16: the smoking recordings (Laurent's downloads), done like the glass: several takes, never the same pick twice
    // in a row, each a little off in pitch and level. from / len: s into the file and how much of it plays; hits: s after from
    // where each hack lands (the view kicks and the cough smoke follow them). Synth Foley takes over while they decode or with on false.
    sampleSmoke: {
      on: true,               // vols [CLAUDE]: set near the old synth mix (the cough still a bit louder: it is heard up to 30 m); Laurent sets by ear
      cough: {
        lead: 0.3,              // s after the cough starts (the cigarette goes to the left hand) before the first hack
        maxLen: 1.5,            // s of coughing at most (coughTime 1.9 minus the lead and a breath)
        takes: {
          A:  { s: 'coughA', from: 0.04, len: 0.8,  fade: 0.2,  vol: 1.3,  rate: 1, rateVar: 0.05, volVar: 0.1, hp: 90, lp: 16000, hits: [0.04, 0.4, 0.54] },
          B:  { s: 'coughB', from: 0.2,  len: 0.8,  fade: 0.2,  vol: 0.5,  rate: 1, rateVar: 0.05, volVar: 0.1, hp: 90, lp: 16000, hits: [0.04, 0.36, 0.62] },
          C1: { s: 'coughC', from: 0.06, len: 1.42, fade: 0.15, vol: 0.22, rate: 1, rateVar: 0.05, volVar: 0.1, hp: 90, lp: 16000, hits: [0.04, 0.44, 0.76, 1.08, 1.24] },
          C2: { s: 'coughC', from: 2.2,  len: 0.95, fade: 0.15, vol: 0.3,  rate: 1, rateVar: 0.05, volVar: 0.1, hp: 90, lp: 16000, hits: [0.04, 0.34, 0.56, 0.74] },
          C3: { s: 'coughC', from: 3.52, len: 0.34, fade: 0.08, vol: 0.35, rate: 1, rateVar: 0.05, volVar: 0.1, hp: 90, lp: 16000, hits: [0.04, 0.2] }
        },
        weights: { A: 1, B: 1, C1: 1, C2: 1, C3: 0.3, chain: 1.2 },
        chain: { gap: [0.04, 0.18], vol: 0.85 } // 'chain': one take, then a second, different one after a short gap (when both fit in maxLen)
      },
      // rateVar: pitch +/- (more variety, Laurent 2026-11-16); pitchStep: each play at least this x rateVar away from the last
      // A drag: the breath in, layered with the burning cigarette (burn A, burn B or both, alternated like the glass).
      // Both are held while Fire is held and fade out on release (release s); light: the light-up's short draw
      drag: {
        breath: { s: 'breathIn', from: 0.28, len: 2.6, fade: 0.5, vol: 1.8, rate: 1, rateVar: 0.09, pitchStep: 0.4, volVar: 0.15, hp: 150, lp: 6000 }, // softened (Laurent): was vol 2.5, lp 14000
        burn: {
          A: { s: 'cigBurnA', from: 0.22, len: 1.5, fade: 0.3, vol: 1.4, rate: 1, rateVar: 0.12, pitchStep: 0.4, volVar: 0.15, hp: 300, lp: 16000 },
          B: { s: 'cigBurnB', from: 0.25, len: 3.2, fade: 0.3, vol: 1.0, rate: 1, rateVar: 0.12, pitchStep: 0.4, volVar: 0.15, hp: 300, lp: 16000 }
        },
        weights: { A: 1, B: 1, mix: 1 },
        mix: { vol: 0.75, offset: 0.08 },
        release: 0.12,
        light: { len: 0.75, fade: 0.3 } // the light-up: the same layers, cut short
      },
      // The breath out: as long as the exhale lasts (CONFIG.smoking exhaleBase + exhalePerS x the drag), up to the recording's 2.9 s
      exhale: { s: 'breathOut', from: 0.28, len: 2.9, fade: 0.6, minLen: 0.8, vol: 1.0, rate: 1, rateVar: 0.09, pitchStep: 0.4, volVar: 0.15, hp: 150, lp: 6000 } // softened (Laurent): was vol 1.4, lp 14000
    },
    // 2026-11-16: the lighter recordings. Spark: take A, take B or both mixed (B a little after), never the same choice twice in a
    // row, each pitched off by up to pitchVar. Flame: one stretch of the flames recording looped (crossfaded seam) while the lighter
    // burns, softened (Laurent: "a bit too intense"): highpass, lowpass, a compressor that flattens the crackle peaks, quiet
    sampleLighter: {
      on: true,
      spark: {
        takes: {
          A: { s: 'lighterSparkA', from: 0.06, len: 0.45, fade: 0.25, vol: 0.35, rate: 1, rateVar: 0.1, volVar: 0.12, hp: 400, lp: 18000 },
          B: { s: 'lighterSparkB', from: 2.21, len: 0.3,  fade: 0.15, vol: 0.5, rate: 1, rateVar: 0.1, volVar: 0.12, hp: 400, lp: 18000 }
        },
        weights: { A: 1, B: 1, mix: 1 },
        mix: { vol: 0.7, offset: 0.03 }     // both: each this loud, the second up to offset s later
      },
      flame: {
        s: 'lighterFlame', from: 0.3, to: 5.4, xfade: 0.4, // s of the recording looped, and the crossfade at the seam
        vol: 0.18, rate: 1, rateVar: 0.05,  // softened: about a third of the recording's level
        hp: 180, lp: 2800,                  // Hz: no rumble, the crackle's hard top taken off
        comp: { threshold: -30, ratio: 8, attack: 0.002, release: 0.08 }, // dB: crackle spikes pressed down towards the body
        catchBoost: 1.8, catchTime: 0.25,   // the gas taking: louder for a moment, settling over catchTime s
        fadeIn: 0.05, fadeOut: 0.15
      }
    },
    // 2026-11-26 (Laurent: "use this sound for the fire burning sound"): fire patches on the map (Torch, Furnace, Flame Grenade,
    // Fuel Can spills, planters, flares) burn with his blazing fire download, looped (assets/audio/fire-blaze.mp3, 24 s cut from
    // it, tools/embed-fire-sound.sh). Sfx.fires: the patches near you are grouped (a patch within `cluster` m of a group's nearest
    // patch joins it); the nearest maxVoices groups each play the loop from their nearest patch, louder the more patches they hold,
    // fading over the last lifeFade of the patch's burn, muffled through a closed door like the lamps. Not heard by Astropods.
    // Every number [CLAUDE] until Laurent tries it by ear.
    sampleFire: {
      on: true,
      s: 'fireBlaze', from: 0, to: 24, xfade: 1.2, // s of the recording looped, and the crossfade at the seam
      vol: 0.35,              // at the patch (the recording is loud: about -11 dB RMS)
      rateVar: 0.06,          // +- speed and pitch per voice, so two fires don't sound like one
      hp: 90, lp: 7000,       // Hz
      range: 16,              // m from a patch's edge: heard this far
      maxVoices: 3,           // fire groups heard at once
      cluster: 3.5,           // m: patches this close to a group's nearest patch are one fire
      sizePer: 0.15, sizeMax: 1.6, // each extra patch in a group: x(1 + sizePer), up to sizeMax
      lifeFade: 0.3,          // share of a patch's burn time over which its sound fades out at the end
      fadeIn: 0.3, fadeOut: 0.8 // s: a group starting to be heard / no longer heard (or the game paused)
    },
    // 2026-11-26 (Laurent: "a sound effect, based off of this one (but please edit it so it sounds like it's not the same sound)"):
    // the quest nod (CONFIG.hub.quests.nod) from his download freesound_community-success-48018.mp3, cut to its first strike with
    // its echo tail gone, pitched and filtered three ways by src/tools/make-quest-nod.sh into assets/audio/quest-nod-<a|b|c>.mp3,
    // embedded into src/quest-nod-sample-data.js. pick: the take in the game; per kind: loudness and speed (a step quieter and
    // quicker, the quest's last goal a touch slower). Takes and numbers [CLAUDE] until Laurent picks by ear.
    sampleQuestNod: {
      on: true, pick: 'B', // 2026-11-27 (Laurent: "let's take B for now")
      takes: {
        A: { name: 'Suit radio (3 semitones down, band-limited, light drive)', s: 'questNodA', len: 0.89 },
        // Loop 2 on A (2026-11-26, Laurent: "Loop on A, I like the idea of it being tied to the suit's radio"): A's chime, each
        // with a suit-radio treatment (make-quest-nod.sh says how each is made)
        A2: { name: 'A, key-up and squelch (click and static, then the chime, squelch as it ends)', s: 'questNodA2', len: 1.02 },
        A3: { name: 'A, worn speaker (narrower, harder drive, speaker bump, squelch)',             s: 'questNodA3', len: 0.95 },
        A4: { name: 'A, static tail (click, then the decay hands over to a fading hiss)',          s: 'questNodA4', len: 1.4 },
        A5: { name: 'A, broken signal (click, the chime fluttering, squelch)',                     s: 'questNodA5', len: 0.97 },
        B: { name: 'Low and dull (6 semitones down, darker)',                  s: 'questNodB', len: 0.99 },
        // Loop 2 on B (2026-11-26, Laurent: "Let's loop once on B too, this time going more into the darker tones")
        B2: { name: 'B, deeper (9 semitones down, top cut at 950 Hz)',                     s: 'questNodB2', len: 1.18 },
        B3: { name: 'B, muffled (7 down, top cut at 900 Hz, low boost: through the helmet)', s: 'questNodB3', len: 1.05 },
        B4: { name: 'B, octave under (an octave-down copy beneath it for weight)',          s: 'questNodB4', len: 1.1 },
        B5: { name: 'B, grimy (8 down, hard drive, then cut to 1.1 kHz)',                   s: 'questNodB5', len: 1.11 },
        C: { name: 'Crushed and tight (2 semitones up, bit-reduced, short)',   s: 'questNodC', len: 0.45 }
      },
      kinds: { step: { vol: 0.16, rate: 1.12 }, goal: { vol: 0.22, rate: 1 }, quest: { vol: 0.26, rate: 0.94 } },
      rateVar: 0.02, volVar: 0.05, fade: 0.12, hp: 200, lp: 9000
    },
    // Lamps hum where they hang and go silent with the power off [R287]. Faulty lamps buzz unevenly
    lamp: {
      pick: 'B',              // [R292: "definitely low hum"]; in the game
      // 2026-11-18 (Laurent: the ambient "clipping in and out" in the Ring Station's Floor 2 corridors, the neons "a bit too
      // loud"): measured walking the ring, the bed held steady but the lamp hum went from as loud as the bed under a lamp to
      // silence between lamps (6 m reach, steep fall-off). Now it reaches farther so the lamps along a corridor overlap, and a
      // lamp that drops out of the nearest few fades out instead of stopping. Was range 6, 4 lamps, B hum 0.16, buzz 0.015.
      range: 10,              // m: heard this far from a lamp [CLAUDE: was 6]
      maxLamps: 6,            // the nearest this many lit lamps hum at once [CLAUDE: was 4]
      fadeOut: 0.4,           // s: a lamp leaving the nearest few fades out over about this long [CLAUDE]
      variants: {
        A: { name: 'Fluorescent buzz', humF: 120, hum: 0.0275, buzzF: 2400, buzz: 0.014, flicker: 0.5 }, // 2026-11-26 Laurent: "reduce the noise of the lights in all the maps by 50%" (was hum 0.055, buzz 0.028)
        B: { name: 'Low hum', humF: 60, hum: 0.025, buzzF: 1600, buzz: 0.0025, flicker: 0.3 } // 2026-11-26 Laurent: "reduce the noise of the lights in all the maps by 50%" (was hum 0.05, buzz 0.005); 2026-11-23 Laurent: hum lowered by almost half again (was 0.09, buzz 0.009); 2026-11-18: quieter (was hum 0.16, buzz 0.015)
      }
    },
    // Below 10 HP the player hears a muffled heartbeat [R288; R293: breathing removed]; faster and louder towards 0 (CLAUDE)
    lowHealth: {
      pick: 'A',              // [R294: "Slow heartbeat is best sound"]; in the game
      below: 10,              // HP [R288]
      variants: {
        A: { name: 'Slow', bpm: 62, bpmAt0: 88, beat: 0.5, muffleHz: 140 },
        B: { name: 'Fast', bpm: 95, bpmAt0: 125, beat: 0.45, muffleHz: 170 }
      }
    },
    // Sound pass 2 (2026-11-13): new recipes in src/foley.js for hazards (not the drip), containers, the inventory,
    // regular doors and glass. Two variants each on the sound board. R306 picks: all A except alarm, grind and unzip (B).
    // vol = the recipe's loudness (R309: measured with CONFIG.audio.grit on); set so each peaks near its target (dBFS, measured on the board): steps -16, chains -17,
    // alarm -12, sensor break -10, cable -15, sizzle -14, jammed grind -14, open -18, rummage -22, unzip -18, door -15, shatter -10
    grit: 3,                  // R309: every Foley recipe plays through a soft saturator this strong (0 = clean); a variant's own grit wins (CLAUDE)
    foley: {
      stepWater: { pick: 'E', variants: {
        A: { name: 'Splash', vol: 0.18, slapF: 1300, attack: 0.006, dur: 0.18, bodyF: 520, body: 0.5, drops: 4, drop: 0.25, wash: 0.6, toe: 0.55, toeGap: 0.07, tail: 3 }, // 2026-11-13: 3 refinement passes (wash, toe slap, late drips)
        E: { name: 'Drop 3 (+150%)', vol: 0.2, plip: 1, plipF: 2250, splash: 0.33, slapF: 1423, attack: 0.008, dur: 0.14, bodyF: 712, body: 0.8, drops: 0, drop: 0.2, wash: 0.2, toe: 0.5, toeGap: 0.08, tail: 0 } } },
      // Shallow water stride (2026-11-17, R574): one per step while wading, walking or crouched (the room's water, CONFIG.hazards.flood).
      // Heard by Astropods at CONFIG.hazards.floor.flood (7 m); this is only the sound. Each peaks near -15.5 dBFS on the sound board (a regular step -17, the puddle step -21).
      // Numbers [CLAUDE]; pick: Laurent by ear on the sound board.
      stepWade: { pick: 'B', variants: { // Laurent 2026-11-17: B Slosh and splatter, wading and sprinting (with the splash recordings over it); was C Murky gurgle (R578)
        A: { name: 'Heavy push', vol: 0.36, plunge: 0.5, plungeF: 260, surge: 0.9, surgeF: 520, surgeDur: 0.42, pull: 0.45, pullF: [900, 320], pullGap: 0.16, pullDur: 0.3, drops: 2, dropF: [600, 1200], drop: 0.25, gurgle: 0, gurgleF: [250, 600], gurgleVol: 0, dull: 0 },
        B: { name: 'Slosh and splatter', vol: 0.31, plunge: 0.35, plungeF: 380, surge: 0.55, surgeF: 800, surgeDur: 0.3, pull: 0.8, pullF: [1600, 450], pullGap: 0.1, pullDur: 0.28, drops: 6, dropF: [700, 1600], drop: 0.35, gurgle: 0, gurgleF: [250, 600], gurgleVol: 0, dull: 0 },
        C: { name: 'Murky gurgle', vol: 0.45, plunge: 0.7, plungeF: 200, surge: 0.8, surgeF: 420, surgeDur: 0.45, pull: 0.35, pullF: [700, 260], pullGap: 0.18, pullDur: 0.32, drops: 1, dropF: [500, 900], drop: 0.2, gurgle: 5, gurgleF: [220, 560], gurgleVol: 0.45, dull: 1600 } } },
      stepGlass: { pick: 'C', variants: {
        A: { name: 'Crunch', vol: 0.237, grains: 16, spread: 0.07, crushF: 1400, crush: 0.5, tinkles: 2, tinkle: 0.18, scrape: 0 },
        B: { name: 'Grind under the boot', vol: 0.235, grains: 26, spread: 0.15, crushF: 1000, crush: 0.6, tinkles: 1, tinkle: 0.12, scrape: 0.18 },
        C: { name: 'Nudged shards', vol: 3.0, clinks: 8, spread: 0.18, f: [3200, 6500], ring: 0.5, decay: [0.05, 0.12], lowOdds: 0.25, grit: 0.05 },
        D: { name: 'Dense tinkling', vol: 1.8, clinks: 14, spread: 0.28, f: [2800, 7500], ring: 0.4, decay: [0.04, 0.1], lowOdds: 0.15, grit: 0.08 } } },
      stepGrating: { pick: 'C', variants: {
        A: { name: 'Loose plate', vol: 0.27, f: 210, ring: 0.35, decay: 0.3, rebounds: [55, 110] },
        B: { name: 'Heavy deck', vol: 0.3, f: 120, ring: 0.45, decay: 0.55, rebounds: [80] },
        C: { name: 'Slosh', slosh: 1, vol: 0.4, slapF: 800, attack: 0.025, dur: 0.32, bodyF: 380, body: 0.8, drops: 2, drop: 0.18 } } },
      chains: { pick: 'A', variants: {           // one rattle every CONFIG.hazards.chains.every s while you push through
        A: { name: 'Hanging links', vol: 0.35, links: 10, spread: 0.45, f: [1400, 2600], ring: 0.6, clunk: 0, clank: 0.5, clankOdds: 0.45, drag: 0, dragF: 2200, dragHz: 40 }, // 2026-11-13: more metallic (heavier clanks, link drag)
        B: { name: 'Heavy chain', vol: 0.588, links: 7, spread: 0.45, f: [700, 1400], ring: 0.7, clunk: 0.4, clank: 0.6, clankOdds: 0.55, drag: 0.35, dragF: 1500, dragHz: 30 } } },
      alarm: { pick: 'B', variants: {            // one ping per CONFIG.hazards.sensor.alarmEvery s (1 s): keep it under 1 s
        A: { name: 'Klaxon', vol: 0.147, wave: 'sawtooth', tones: [440, 349], len: 0.38, lpF: 1800, bend: 0 },
        B: { name: 'Electronic beeps', vol: 0.127, wave: 'square', tones: [1320, 1320, 1320], len: 0.16, lpF: 4000, bend: 0 } } },
      sensorBreak: { pick: 'A', variants: {
        A: { name: 'Pop and fizz', vol: 0.198, bits: 5, sparks: 18, fizz: 0.35, buzz: 0.25, buzzF: 240 },
        B: { name: 'Short circuit', vol: 0.177, bits: 3, sparks: 30, fizz: 0.6, buzz: 0.45, buzzF: 120 } } },
      crackle: { pick: 'A', variants: {          // the live cable, every 0.12 to 0.57 s near it, and the shock when you touch it
        A: { name: 'Arc snaps', vol: 0.133, snaps: [3, 7], spread: 0.06, buzzF: 100, buzzBand: 1200, buzz: 0.25 },
        B: { name: 'Spitting buzz', vol: 0.169, snaps: [2, 4], spread: 0.1, buzzF: 120, buzzBand: 700, buzz: 0.5 } } },
      sizzle: { pick: 'A', variants: {
        A: { name: 'Steam hiss', vol: 0.08, dur: 0.8, pops: 10 },
        B: { name: 'Quick douse', vol: 0.09, dur: 0.4, pops: 16 } } },
      grind: { pick: 'B', variants: {            // jammed door, as long as the door moves
        A: { name: 'Stick-slip', vol: 0.214, hiss: 0.6, scrapeF: 420, q: 1.4, sweep: 1.3, stutterHz: 12, rumbleF: 55, rumble: 0.35, squeals: 4, squealF: [700, 1300], squeal: 0.12 },
        B: { name: 'Long scrape', vol: 0.15, hiss: 0.6, scrapeF: 650, q: 0.9, sweep: 0.7, stutterHz: 5, rumbleF: 45, rumble: 0.45, squeals: 2, squealF: [500, 900], squeal: 0.1 } } },
      boxOpen: { pick: 'A', variants: {          // every container type for now (one open sound)
        A: { name: 'Latch and hinge creak', vol: 0.26, latchGap: 0.03, thunk: 0.5, ring: 0, ringF: 600, move: 0.3, creak: 0.12, creakF: 260, slide: 0 },
        B: { name: 'Clasp and slide', vol: 0.266, latchGap: 0.05, thunk: 0.7, ring: 0.2, ringF: 520, move: 0.28, creak: 0, creakF: 260, slide: 0.45 } } },
      rummage: { pick: 'A',
        every: 0.5, jitter: 0.3,  // s between two rummages (+/- share) while the open container still has hidden items
        firstAfter: 0.35,         // s after the open sound before the first rummage
        variants: {
          A: { name: 'Stuff and clinks', vol: 0.1, rustles: [3, 5], spread: 0.3, band: [1400, 3800], knock: 0.4, clink: 0.3 },
          B: { name: 'Soft rustle', vol: 0.168, rustles: [2, 4], spread: 0.35, band: [800, 2200], knock: 0.2, clink: 0 } } },
      unzip: { pick: 'B', variants: {            // opening the inventory (not a container)
        A: { name: 'Backpack zip', vol: 0.249, dur: 0.42, rate: 90, f: 3000, q: 3, rasp: 0.18, flap: 0.3 },
        B: { name: 'Fast zip', vol: 0.233, dur: 0.24, rate: 150, f: 3800, q: 2, rasp: 0.3, flap: 0.2 } } },
      doorOpen: { pick: 'A', variants: {         // regular doors: the slide after the unlock (openTime x (1 - unlockFraction))
        A: { name: 'Pneumatic slide', vol: 0.07, hiss: 1.4, hissLen: 0.4, hissEnd: 0.7, motorF: 150, motorRise: 1.25, motorLp: 900, motor: 0.26, gearHz: 0, trackF: 500, track: 0.77, stop: 1.3, stopRing: 0 },
        B: { name: 'Heavy motor', vol: 0.389, hiss: 0.4, hissLen: 0.35, hissEnd: 0.5, motorF: 85, motorRise: 1.15, motorLp: 600, motor: 0.2, gearHz: 22, trackF: 320, track: 0.4, stop: 0.8, stopRing: 0.18 } } },
      shatter: { pick: 'A', variants: {          // a thrown fragile item breaks
        A: { name: 'Bottle', vol: 0.0282, body: 0.5, shards: 22, dur: 0.45, f: [2500, 8500], tinkle: 0.22, grit: 20 },
        B: { name: 'Sheet glass', vol: 0.0147, body: 0.35, shards: 36, dur: 0.8, f: [1600, 6500], tinkle: 0.2, grit: 34 } } },

      // ---- Sound pass 3 (2026-11-13): reloads, melee, hits, Plasma and Fuel guns, pickups, menu, death, burrowing.
      // Two variants each. R310 picks: all A except reload ballistic and shells B, Coil hum B, your death B, emerge B. Peak targets (dBFS): reload -18, dry -24, swing -18,
      // impact -12, smash -6, hit -13, bite -12, Arc -6, Repeater -9, Coil -6, charge -18, Flare -8, Torch -14, Furnace -10,
      // pickup -20, menu hover -32, click -22, your death -8, Astropod death -12, burrow -16 ----
      reload: { pick: 'A', picks: { ballistic: 'B', fuel: 'A', plasma: 'A' }, variants: { // R310: picks by family (the Bulkhead shell is ballistic)           // ballistic mag, fuel canister or plasma cell, from the weapon's family; 'shell' = one Bulkhead shell
        A: { name: 'Crisp', vol: 0.0688, tone: 1.15, weight: 0.5, drop: 0, rackAfter: 0.22 },
        B: { name: 'Heavy', vol: 0.0767, tone: 0.85, weight: 1, drop: 0.35, rackAfter: 0.28 } } },
      dryFire: { pick: 'A', variants: {
        A: { name: 'Light click', vol: 0.157, f: 2600, weight: 0 },
        B: { name: 'Hammer drop', vol: 0.219, f: 1900, weight: 0.5 } } },
      whoosh: { pick: 'A', variants: {           // kinds: Shiv, Axe and Hammer (heavy), Hammer charged, bare melee
        A: { name: 'Air cut', vol: 0.309, tone: 1, air: 0.4, body: 0, kinds: { shiv: { dur: 0.14, f: 2600, vol: 0.8 }, heavy: { dur: 0.32, f: 950, vol: 1 }, heavyCharged: { dur: 0.42, f: 800, vol: 1.6 }, bare: { dur: 0.18, f: 1600, vol: 0.8 } } },
        B: { name: 'Heavy swish', vol: 0.33, tone: 0.75, air: 0.25, body: 0.5, kinds: { shiv: { dur: 0.16, f: 2600, vol: 0.8 }, heavy: { dur: 0.36, f: 950, vol: 1 }, heavyCharged: { dur: 0.46, f: 800, vol: 1.6 }, bare: { dur: 0.2, f: 1600, vol: 0.8 } } } } },
      impact: { pick: 'A', variants: {           // melee on a wall, door, metal prop or crate; thrown metal items landing
        A: { name: 'Bright clang', vol: 0.153, tone: 1.1, weight: 0.5, ring: 0.45, decay: 0.4 },
        B: { name: 'Dull clank', vol: 0.145, tone: 0.8, weight: 0.9, ring: 0.25, decay: 0.25 } } },
      smash: { pick: 'A', variants: {            // the Hammer's floor smash
        A: { name: 'Deck slam', vol: 0.23, f: 85, ringF: 160, ring: 0.3, grit: 14 },
        B: { name: 'Deep boom', vol: 0.442, f: 60, ringF: 110, ring: 0.2, grit: 8 } } },
      // ---- Weapon Overhaul (R371, 2026-11-16): all numbers [CLAUDE] placeholders; Laurent picks A or B by ear on the sound board ----
      crack: { pick: 'B', variants: { // R379: Laurent "all B"            // the supersonic crack layered on every Ballistic shot but the Whisper (subsonic)
        A: { name: 'Hard snap', vol: 0.5, f: 3200, snap: 0.005, body: 0.5, bodyF: 2200, crackle: 6, slap: 0.022, echo: 0.35 },
        B: { name: 'Whip crack', vol: 0.55, f: 4200, snap: 0.003, body: 0.35, bodyF: 2800, crackle: 10, slap: 0.03, echo: 0.25 } },
        guns: { p9: 1.1, carbine: 0.9, bulkhead: 0.7, muncher: 0.6, smg: 0.7, bullpup: 0.85, rifle: 1.1, simplePistol: 0.8, pocketShotgun: 0.6 } }, // the last five 2026-11-21 [CLAUDE] // loudness per gun; a gun not listed has no crack
      bulletHit: { pick: 'B', variants: { // R379: Laurent "all B"        // a bullet lands: metal / wall / door / deck ping, crate thud, Astropod, Pirate
        A: { name: 'Ping and grit', vol: 0.25, pingF: 2400, ringF: 1900, ring: 0.5, ringDecay: 0.18, grit: 7, thudF: 120, thud: 1, splinters: 6, crunch: 6, wet: 0.5 },
        B: { name: 'Heavy smack', vol: 0.3, pingF: 1600, ringF: 1200, ring: 0.35, ringDecay: 0.12, grit: 4, thudF: 90, thud: 1.3, splinters: 4, crunch: 4, wet: 0.8 } } },
      ricochet: { pick: 'B', variants: { // R379: Laurent "all B"         // R376: a round glancing off metal (the player's and the Pirates')
        A: { name: 'Long whine', vol: 0.22, f0: 3200, drop: 0.45, dur: 0.38, q: 18, second: 0.3 },
        B: { name: 'Short zing', vol: 0.24, f0: 4200, drop: 0.6, dur: 0.18, q: 12, second: 0 } },
        chance: 0.3 },                           // share of hard hits (metal, wall, door, deck) that also ricochet
      whiz: { pick: 'B', variants: { // R379: Laurent "all B"             // a Pirate's round flying past your head
        A: { name: 'Snap and hiss', vol: 0.4, snap: 0.6, f0: 3400, f1: 900, dur: 0.14, q: 2.5, air: 0.3 },
        B: { name: 'Soft zip', vol: 0.36, snap: 0, f0: 2600, f1: 1100, dur: 0.1, q: 4, air: 0.2 } } },
      selector: { pick: 'B', variants: { // R379: Laurent "all B"         // R373: the Military Carbine's fire selector
        A: { name: 'Lever snap', vol: 0.3, f: 1900, gap: 0.035 },
        B: { name: 'Heavy click', vol: 0.32, f: 1300, gap: 0.05 } } },
      hit: { pick: 'A', variants: {              // hits on an Astropod: gun, melee or fire; the head adds a high tick
        A: { name: 'Chitin crack', vol: 0.171, tone: 1.1, crunch: 7, wet: 0.35, tick: 0.35, tickF: 1500 },
        B: { name: 'Wet thud', vol: 0.158, tone: 0.8, crunch: 3, wet: 0.7, tick: 0.3, tickF: 1200 } } },
      // Laurent 2026-11-13 (Feedback Round 01 #5 picks): C for small and tiny Astropods, D for medium ones, E for big ones
      // (Armour 3). Bands by size (rules/podsize.js PodSize.soundBand): small = below smallBelow (tiny white and cream ones,
      // R71), big = body Armour bigArmour or more, medium = the rest. `pick` is only the fallback (sound board, no size).
      bite: { pick: 'D', picks: { small: 'C', medium: 'D', big: 'E' }, bands: { smallBelow: 1.0, bigArmour: 3 }, variants: {   // an Astropod biting you (the hiss plays with it)
        A: { name: 'Snap and crunch', vol: 0.625, gap: 0.04, thumpF: 90, thump: 0.8 },
        B: { name: 'Heavy chomp', vol: 0.504, gap: 0.07, thumpF: 65, thump: 1.1 },
        // Feedback Round 01 #5: "an assault of an attacking chittering bug". C to E add a frantic mandible chatter
        // (chitter: clacks over chitterTime s at chitterHz, chitterF band) and gnashing snaps (snaps hard snaps snapGap s
        // apart, each with a crunch) to the snap and crunch; the hiss still plays with them. Numbers [CLAUDE], pick: Laurent
        C: { name: 'Frantic chitter', vol: 0.625, gap: 0.04, thumpF: 90, thump: 0.6, chitter: 1, chitterTime: 0.4, chitterHz: 34, chitterF: [1800, 4200], chitterVol: 0.55, snaps: 0 },
        D: { name: 'Gnashing snaps', vol: 0.625, gap: 0.04, thumpF: 80, thump: 0.9, chitter: 0, snaps: 4, snapGap: 0.075, snapVol: 1.0, crunch: 6 },
        E: { name: 'Chitter assault', vol: 0.66, gap: 0.035, thumpF: 85, thump: 0.9, chitter: 1, chitterTime: 0.45, chitterHz: 40, chitterF: [1600, 4600], chitterVol: 0.5, snaps: 3, snapGap: 0.09, snapVol: 0.9, crunch: 5 } } },
      arc: { pick: 'A', variants: {
        A: { name: 'Snap', vol: 0.274, f: 1500, tail: 18 },
        B: { name: 'Lightning crack', vol: 0.275, f: 900, tail: 34 } } },
      pulse: { pick: 'E', variants: {            // Plasma Repeater, 10 shots a second; R817 (Laurent 2026-11-19): E Heavy discharge
        A: { name: 'Zap', vol: 0.685, wave: 'square', f: 950, thumpF: 160, thump: 0.5 },
        B: { name: 'Thump', vol: 0.662, wave: 'sine', f: 420, thumpF: 110, thump: 0.9 },
        // R816 D (2026-11-19, Laurent: new shot options; A was a 60 ms zap buried under its landing sounds): longer, noise-only
        // shots through a drive stage (Foley pulseBolt). Every number [CLAUDE]; Laurent picked E (R817).
        C: { name: 'Bolt crack', style: 'bolt', vol: 0.32, post: 0.65, drive: 2.5, crackF: 2600, bodyF0: 2400, bodyF1: 650, bodyLen: 0.13, thumpF: 150, thump: 0.7, sparks: 6, room: 0.25, roomLen: 0.4 },
        D: { name: 'Arm cannon', style: 'bolt', vol: 0.29, post: 0.6, drive: 3, crackF: 2200, bodyF0: 1900, bodyF1: 500, bodyLen: 0.12, thumpF: 120, thump: 0.9, sparks: 3, clack: 0.55, clackF: 2300, hiss: 0.25, hissLen: 0.16, room: 0.2, roomLen: 0.35 },
        E: { name: 'Heavy discharge', style: 'bolt', vol: 0.27, post: 0.62, drive: 4, crackF: 1800, bodyF0: 1500, bodyF1: 320, bodyLen: 0.2, thumpF: 95, thump: 1.2, sparks: 10, room: 0.4, roomLen: 0.6 } } },
      coil: { pick: 'A', variants: {             // Coil Rifle [R309]: charged = the full blast; uncharged = small x loudness, shorter, less low end
        A: { name: 'Blast', vol: 0.148, small: 0.35, drive: 3, room: 0.35, bodyF: 2200, thumpF: 120, thump: 1, tailF: 3000, tail: 0.4, sparks: 20 },
        B: { name: 'Heavy blast', vol: 0.105, small: 0.35, drive: 4, room: 0.5, bodyF: 1500, thumpF: 90, thump: 1.4, tailF: 2200, tail: 0.5, sparks: 30 } } },
      coilHum: { pick: 'B', variants: {   // R310: B          // Coil Rifle charge [R309]: a hum that rises over time s (its chargeTime), holds, and stops at the shot
        A: { name: 'Rising hum', vol: 0.0918, time: 1.0, humF: 55, rise: 1.9, humLp: 2400, buzz: 0.25 },
        B: { name: 'Deep hum', vol: 0.084, time: 1.0, humF: 40, rise: 1.6, humLp: 1500, buzz: 0.4 } } },
      charge: { pick: 'A', variants: {           // the Hammer's held charge (a rising low strain)
        A: { name: 'Strain', vol: 0.399, time: 1.0 },
        B: { name: 'Long strain', vol: 0.389, time: 1.4 } } },
      flare: { pick: 'A', variants: {
        A: { name: 'Pop and fizz', vol: 0.481, popF: 160, fizz: 0.35, fizzLen: 0.6 },
        B: { name: 'Thump', vol: 0.912, popF: 110, fizz: 0.2, fizzLen: 0.4 } } },
      torch: { pick: 'A', hold: 0.16, variants: { // a loop while firing (and while cutting a lock); hold = s it keeps going after the last tick
        A: { name: 'Jet hiss', vol: 0.133, jetF: 2600, jetQ: 1.2, jet: 1, roarF: 300, roar: 0.4, crackle: 0.3 },
        B: { name: 'Roaring jet', vol: 0.11, jetF: 1600, jetQ: 0.8, jet: 0.8, roarF: 450, roar: 0.9, crackle: 0.5 } } },
      // 2026-11-16: the torch biting into a door lock, a loop laid over the Torch's flame while you (or a Pirate) cut [CLAUDE placeholders; Laurent picks by ear]
      // hiss: hot-metal sizzle (high-passed noise at hissF); spit: molten spatter crackles (band at spitF); grind: a low rough burn (brown noise at grindF);
      // stutter: how much the sizzle wavers (0..1) at stutterHz
      torchCut: { pick: 'A', hold: 0.16, variants: {
        A: { name: 'Hot metal sizzle', vol: 0.16, hiss: 0.8, hissF: 4200, spit: 0.9, spitF: 3200, grind: 0.35, grindF: 260, stutter: 0.4, stutterHz: 9 },
        B: { name: 'Spitting burn', vol: 0.15, hiss: 0.5, hissF: 3200, spit: 1.3, spitF: 2400, grind: 0.6, grindF: 180, stutter: 0.6, stutterHz: 6 } } },
      furnace: { pick: 'A', hold: 0.16, variants: {
        A: { name: 'Roar', vol: 0.206, jetF: 1200, jetQ: 0.7, jet: 0.4, roarF: 500, roar: 1, crackle: 0.7 },
        B: { name: 'Blowtorch roar', vol: 0.209, jetF: 2000, jetQ: 1, jet: 0.7, roarF: 380, roar: 0.8, crackle: 0.5 } } },
      pickup: { pick: 'A', variants: {
        A: { name: 'Grab', vol: 0.165, grab: 1, blip: 0 },
        B: { name: 'Grab and clack', vol: 0.195, grab: 0.7, blip: 0.35 } } },
      menuHover: { pick: 'A', variants: {
        A: { name: 'Tick', vol: 0.0576, f: 1800 },
        B: { name: 'Soft tick', vol: 0.0829, f: 1100 } } },
      mapZoom: { pick: 'B', variants: { // 2026-11-22 (Laurent): the space map zooming in on a station [CLAUDE numbers]; B picked by Laurent (2026-11-22)
        A: { name: 'Servo and lock', vol: 0.22, clackF: 2200, whirF0: 380, whirF1: 1600, whirQ: 5, whir: 0.55, air: 0.35, ticks: 16, tickF: 1500, tick: 0.35, lockF: 130, lock: 0.8, hiss: 0.18, crackle: 14 },
        B: { name: 'Heavy rush', vol: 0.23, clackF: 1700, whirF0: 220, whirF1: 900, whirQ: 3, whir: 0.4, air: 0.6, ticks: 8, tickF: 1000, tick: 0.45, lockF: 95, lock: 1, hiss: 0.3, crackle: 22 } } },
      menuClick: { pick: 'A', variants: {
        A: { name: 'Switch', vol: 0.219, f: 2400, thumpF: 140, thump: 0.6, blip: 0 },
        B: { name: 'Heavy switch', vol: 0.126, f: 2000, thumpF: 120, thump: 0.4, blip: 0.4 } } },
      // 2026-11-25 menu sound polish (Laurent). Numbers [CLAUDE]; Laurent picks A or B on the sound board. No tones (R309).
      // Hover and click: hoverGap s between two hover ticks (sweeping the mouse over a row of buttons plays one tick, not a
      // burst), pitch / vol: +/- share each play varies so repeats do not machine-gun. A recording in assets/audio/ui/
      // (ui-hover, ui-click, ui-tab, inv-open, inv-close, box-close) plays in place of the synth (tools/embed-ui-item-sounds.sh).
      menuFeel: { hoverGap: 0.045, pitch: 0.05, vol: 0.08 },
      // Changing tabs (HUB tabs and Q / E, quest and shop sides, the stash's category tabs): a detent, two parts settling.
      // f: the first clack (Hz), f2: the settle clack, gap: s between them, slide: s of the slide between, slideVol, thump
      tabSwitch: { pick: 'B', variants: { // Laurent 2026-11-25: B (R1480)
        A: { name: 'Detent', vol: 0.078, f: 2600, f2: 1700, gap: 0.045, slide: 0.035, slideVol: 0.35, thump: 0.3, thumpF: 160, ticks: 0 },
        B: { name: 'Rotary ratchet', vol: 0.065, f: 2200, f2: 1500, gap: 0.07, slide: 0, slideVol: 0, thump: 0.45, thumpF: 130, ticks: 3 } } },
      // Closing your own inventory: the zip pulled shut (it speeds up, the band falls) and the pull tab knocking the end stop.
      // dur s, rate teeth/s, f band (Hz), q, rasp, snap (the end stop), flap (the bag settling)
      invClose: { pick: 'B', variants: {        // Laurent 2026-11-25: B (R1480)
        A: { name: 'Zip shut', vol: 0.175, dur: 0.36, rate: 95, f: 3200, q: 3, rasp: 0.18, snap: 0.5, flap: 0.25 },
        B: { name: 'Fast zip shut', vol: 0.142, dur: 0.2, rate: 150, f: 3600, q: 2, rasp: 0.28, snap: 0.45, flap: 0.18 } } },
      // Closing the inventory with a container open: the lid or door swung shut and its latch.
      // move s of the swing, creak / slide levels, thunk (the lid landing), latch (the catch), latchGap s after the landing
      boxClose: { pick: 'B', variants: { // Laurent 2026-11-25: B (R1480)
        A: { name: 'Lid and latch', vol: 0.31, move: 0.16, creak: 0.08, creakF: 240, slide: 0, thunk: 0.9, latch: 0.7, latchGap: 0.035 },
        B: { name: 'Slide and clasp', vol: 0.233, move: 0.2, creak: 0, creakF: 240, slide: 0.4, thunk: 0.6, latch: 0.9, latchGap: 0.05 } } },
      playerDie: { pick: 'B', variants: { // R310: B
        A: { name: 'Collapse', vol: 0.573, gear: 5, beats: [0.5, 1.4], droneF: 110, droneLen: 2.2, drone: 0.2, wash: 0 },
        B: { name: 'Fade out', vol: 0.25, gear: 2, beats: [0.6], droneF: 80, droneLen: 3, drone: 0.25, wash: 0 } } }, // vol 0.25: 2026-11-27 (Laurent: your death "less loud"; was 0.455, about -5 dB like the scream). wash 0: 2026-11-27 (Laurent: "remove the breathing noise"; was 0.4, a swell of noise like a last breath). beats: the recorded heartbeat (CONFIG.audio.heartbeat.death)
      podDie: { pick: 'A', variants: {
        A: { name: 'Crack and twitch', vol: 0.596, wet: 0.5, thumpF: 110, legs: 8, exhale: 0 },
        B: { name: 'Collapse and rattle', vol: 0.533, wet: 0.35, thumpF: 80, legs: 4, exhale: 0.3 } } },
      // R309: the old placeholders still in use, remade without tones (one version each; they had no variants)
      doorUnlock: { pick: 'A', variants: { A: { name: 'Bolt', vol: 0.0687, hiss: 0.9, hissLen: 0.25 } } },
      doorClose: { pick: 'A', variants: { A: { name: 'Panels meet', vol: 0.15, hiss: 0.5, hissLen: 0.35 } } },
      clunk: { pick: 'A', variants: { A: { name: 'Lever', vol: 0.167 } } },
      swap: { pick: 'A', variants: { A: { name: 'Handle', vol: 0.043 } } },
      // 2026-11-16 Smoking (R422 to R432) [CLAUDE: two takes each until Laurent picks by ear on the sound board]
      lighterStrike: { pick: 'A', variants: {
        A: { name: 'Flint wheel', vol: 0.16, rasp: 14, raspLen: 0.06, raspF: 4200, clickF: 2600, sparks: 5, whump: 0.9, whumpF: 700, hiss: 0.12, hissLen: 0.35 },
        B: { name: 'Gritty wheel, big catch', vol: 0.18, rasp: 22, raspLen: 0.09, raspF: 3200, clickF: 2000, sparks: 8, whump: 1.2, whumpF: 520, hiss: 0.2, hissLen: 0.5 } } },
      lighterOff: { pick: 'A', variants: {
        A: { name: 'Lever snap', vol: 0.05, clickF: 2200 },
        B: { name: 'Soft lever', vol: 0.04, clickF: 1500 } } },
      cigLight: { pick: 'A', variants: {
        A: { name: 'Draw and crackle', vol: 0.09, breathF: 1400, breath: 0.6, crackles: 12 },
        B: { name: 'Crackle', vol: 0.08, breathF: 1100, breath: 0.3, crackles: 20 } } },
      cigDrag: { pick: 'A', variants: {
        A: { name: 'Airy draw', vol: 0.07, len: 1.6, breathF: 1800, breath: 0.7, crackles: 10 },
        B: { name: 'Tight draw', vol: 0.07, len: 1.6, breathF: 2600, breath: 0.6, crackles: 16 } } },
      exhale: { pick: 'A', variants: {
        A: { name: 'Long breath', vol: 0.11, base: 0.5, perS: 0.45, breathF: 1100, chest: 0.3 },
        B: { name: 'Chesty breath', vol: 0.12, base: 0.6, perS: 0.5, breathF: 800, chest: 0.6 } } },
      cough: { pick: 'A', variants: {
        A: { name: 'Hacking cough', vol: 0.3, hackF: 900, hackLen: 0.16, chestF: 110, chest: 0.6, rasp: 6 },
        B: { name: 'Deep cough', vol: 0.32, hackF: 620, hackLen: 0.22, chestF: 85, chest: 0.9, rasp: 9 } } },
      cigFlick: { pick: 'A', variants: { A: { name: 'Flick', vol: 0.06 } } },
      // 2026-11-25 Smoke Sensitive mode (candy bars) [CLAUDE: two takes each until Laurent picks by ear on the sound board; R309 noise only]
      candyOpen: { pick: 'A', variants: { // the wrapper torn open (it replaces the lighter strikes and the light-up)
        A: { name: 'Crinkle and tear', vol: 0.13, crinkles: 26, crinkleF: [2500, 7000], len: 0.5, tearAt: 0.3, tearLen: 0.22, tearF: 3600 },
        B: { name: 'Quick rip', vol: 0.14, crinkles: 12, crinkleF: [3000, 8000], len: 0.25, tearAt: 0.12, tearLen: 0.14, tearF: 4500 } } },
      candyBite: { pick: 'A', variants: { // a bite off the bar
        A: { name: 'Snap and crunch', vol: 0.14, snapF: 2600, crunch: 9, crunchF: [900, 3200], jawF: 110 },
        B: { name: 'Soft chunk', vol: 0.13, snapF: 1500, crunch: 4, crunchF: [600, 1800], jawF: 90 } } },
      candyMunch: { pick: 'A', variants: { // one chew while you munch (every CONFIG.smoking.candy.munchEvery s)
        A: { name: 'Sticky chew', vol: 0.09, grains: 6, grainF: [500, 1800], wet: 0.5, wetF: 900, jawF: 100 },
        B: { name: 'Crunchy chew', vol: 0.09, grains: 11, grainF: [900, 2800], wet: 0.2, wetF: 1200, jawF: 120 } } },
      candySwallow: { pick: 'A', variants: { // the swallow at the end of the munching
        A: { name: 'Throat swallow', vol: 0.14, throatF: 330, wetF: 1000, wet: 0.45 },
        B: { name: 'Thick swallow', vol: 0.16, throatF: 240, wetF: 750, wet: 0.65 } } },
      candyToss: { pick: 'A', variants: { // the empty wrapper crumpled and thrown (it replaces the butt flick)
        A: { name: 'Crumple and toss', vol: 0.08, crinkles: 14, len: 0.22 },
        B: { name: 'Short crumple', vol: 0.07, crinkles: 8, len: 0.12 } } },
      // 2026-11-21 Epsis Cola [CLAUDE: two takes each until Laurent picks by ear on the sound board]
      canOpen: { pick: 'C', variants: { // C and D are the twist cap's seal (default C)
        A: { name: 'Crack and hiss', vol: 0.2, crackF: 2400, hissF: 5200, hissLen: 0.42, fizz: 26 },
        B: { name: 'Sharp crack, short hiss', vol: 0.22, crackF: 3200, hissF: 6500, hissLen: 0.25, fizz: 16 },
        // 2026-11-21 for the twist cap (variation B): a polymer seal letting go, not aluminium scoring
        C: { name: 'Seal release, soft hiss', vol: 0.2, crackF: 1500, hissF: 4200, hissLen: 0.5, fizz: 22 },
        D: { name: 'Dry click, quick hiss', vol: 0.2, crackF: 1900, hissF: 5200, hissLen: 0.3, fizz: 12 } } },
      canTwist: { pick: 'A', variants: {
        A: { name: 'Ratchet and grit', vol: 0.16, len: 0.32, clicks: 9, clickF: 1700, gritF: 2600, creakF: 900 },
        B: { name: 'Slow stiff turn', vol: 0.16, len: 0.34, clicks: 6, clickF: 1200, gritF: 1900, creakF: 700 } } },
      gulp: { pick: 'A', variants: {
        A: { name: 'Throat gulp', vol: 0.16, throatF: 380, wetF: 1300, wet: 0.5, fizz: 6 },
        B: { name: 'Deep swallow', vol: 0.18, throatF: 260, wetF: 900, wet: 0.7, fizz: 3 } } },
      canToss: { pick: 'A', variants: { A: { name: 'Toss', vol: 0.05 } } },
      // 2026-11-21 (Laurent: no rolling sound, "klink-klink"): two clean klinks (the second nearly as loud, k), no roll
      canClatter: { pick: 'A', variants: {
        A: { name: 'Klink-klink', vol: 0.18, ringF: 1900, bounces: 2, k: 0.8, roll: 0 },
        B: { name: 'Hollow klink-klink', vol: 0.2, ringF: 1300, bounces: 2, k: 0.8, roll: 0 } } },
      // 2026-11-17 Grenades (R446 to R454) [CLAUDE: two takes where it matters, Laurent picks by ear on the sound board]
      pinPull: { pick: 'A', variants: {
        A: { name: 'Scrape and clink', vol: 0.12, scrape: 10, scrapeLen: 0.07, scrapeF: 3400, clickF: 2400, ringF: 2900, ring: 0.5 },
        B: { name: 'Heavy pin', vol: 0.14, scrape: 16, scrapeLen: 0.1, scrapeF: 2400, clickF: 1700, ringF: 2100, ring: 0.35 } } },
      blast: { pick: 'A', picks: {}, variants: { // picks by grenade: e.g. picks: { flameGrenade: 'C' }
        A: { name: 'Hard crack, deep boom', vol: 0.9, crack: 0.8, crackF: 2400, bodyF: 260, bodyLen: 0.35, boom: 1.2, boomF: 110, boomLen: 0.9, whoosh: 0, debris: 18, debrisLen: 1.0 },
        B: { name: 'Dull thump, long roll', vol: 0.9, crack: 0.4, crackF: 1800, bodyF: 180, bodyLen: 0.5, boom: 1.5, boomF: 80, boomLen: 1.4, whoosh: 0, debris: 10, debrisLen: 1.4 },
        C: { name: 'Fireball (whoosh)', vol: 0.8, crack: 0.5, crackF: 2000, bodyF: 220, bodyLen: 0.4, boom: 1.1, boomF: 100, boomLen: 1.0, whoosh: 0.7, debris: 6, debrisLen: 0.8 } } },
      nailRain: { pick: 'A', variants: {
        A: { name: 'Nails rattle the walls', vol: 0.12, hits: 70, len: 1.2, spread: 1.8, clickF: 2600, ringF: 3200, ringShare: 0.35 },
        B: { name: 'Fewer, heavier nails', vol: 0.15, hits: 40, len: 1.0, spread: 1.5, clickF: 1800, ringF: 2400, ringShare: 0.5 } } },
      noiseFlurry: { pick: 'A', variants: {
        A: { name: 'Shots and clings', vol: 0.5, hits: 14, len: 2, shots: 0.45, clings: 0.35 },
        B: { name: 'Mostly clatter', vol: 0.45, hits: 18, len: 2, shots: 0.25, clings: 0.3 } } },
      reveal: { pick: 'A', variants: { A: { name: 'Rustle and clack', vol: 0.0584 } } },
      medStart: { pick: 'A', variants: { A: { name: 'Tear open', vol: 0.147 } } },
      medDone: { pick: 'A', variants: { A: { name: 'Injector', vol: 0.0502 } } },
      chew: { pick: 'A', variants: { A: { name: 'Dry crunch', vol: 0.12 } } }, // 2026-11-23: a bite of a Ration (noise grains and a jaw thud, R309) [CLAUDE]
      deny: { pick: 'A', variants: { A: { name: 'Dull clack', vol: 0.0407 } } },
      extract: { pick: 'A', variants: { A: { name: 'Airlock', vol: 0.183 } } },
      exitAlarm: { pick: 'A', variants: { A: { name: 'Klaxon blasts (placeholder, pick by ear)', vol: 0.3, pulses: 3, len: 0.62, gap: 0.2, f0: 210, f1: 290 } } }, // D4: the airlock alarm, noise only (R309)
      // F5 floor links (2026-11-18, floor-links-build-plan.md): three takes each, version A plays until Laurent picks by ear (R309: no clean tones).
      // Numbers [CLAUDE]. Rough loudness: a button like the fire selector, the car doors a little louder than a room door, the shaft clang
      // and the fall impact the loudest (they are the warnings).
      elevDoor: { pick: 'C', variants: { // Laurent 2026-11-18: C, opening and closing on different pitches, with his freight elevator recording under it (R642) // the car doors, opening (after the unlock part) and closing: game.js onDoorEvent for elevator doors
        A: { name: 'Heavy track', vol: 0.205, latch: 0.7, latchF: 800, hiss: 0, hissLen: 0.3, trackF: 380, track: 0.7, trackSway: 10, rumble: 0.6, rumbleF: 160, motor: 0, motorF: 90, rattle: 6, rattleF: [1200, 3000], meet: 1.3, meetF: 65, ring: 0.35, ringF: 170, ringDecay: 0.6, stop: 0.9, openPitch: 1.06, closePitch: 0.88, rec: 0 },
        B: { name: 'Rattling panels', vol: 0.324, latch: 0.5, latchF: 1100, hiss: 0, hissLen: 0.3, trackF: 620, track: 0.55, trackSway: 16, rumble: 0.3, rumbleF: 220, motor: 0, motorF: 90, rattle: 22, rattleF: [1500, 4200], meet: 0.6, meetF: 80, ring: 0.45, ringF: 230, ringDecay: 0.45, stop: 0.8, openPitch: 1.06, closePitch: 0.88, rec: 0 },
        C: { name: 'Motor and hiss', vol: 0.106, latch: 0.9, latchF: 700, hiss: 1.1, hissLen: 0.45, trackF: 450, track: 0.45, trackSway: 6, rumble: 0.4, rumbleF: 140, motor: 0.25, motorF: 85, rattle: 4, rattleF: [1000, 2500], meet: 1.4, meetF: 60, ring: 0.25, ringF: 150, ringDecay: 0.7, stop: 1.0, openPitch: 1.06, closePitch: 0.88, rec: 0.6, recHp: 40, recLp: 9000 },
        D: { name: 'Recording only', vol: 0, latch: 0.9, latchF: 700, hiss: 1.1, hissLen: 0.45, trackF: 450, track: 0.45, trackSway: 6, rumble: 0.4, rumbleF: 140, motor: 0.25, motorF: 85, rattle: 4, rattleF: [1000, 2500], meet: 1.4, meetF: 60, ring: 0.25, ringF: 150, ringDecay: 0.7, stop: 1.0, openPitch: 1.06, closePitch: 0.88, rec: 0.7, recHp: 40, recLp: 9000 } } },
      elevRide: { pick: 'C', variants: { // Laurent 2026-11-18: C, with his freight elevator recording under it (R643); its cable ticks removed (were ticks 1.2, tick 0.3) // the ride with the doors shut (CONFIG.floorLinks.elevator.rideTime): start clunk, running, slowing
        A: { name: 'Cable drum', vol: 0.117, start: 1, startF: 750, startRing: 160, rumble: 0.9, rumbleF: 150, sway: 3, swayDepth: 0.4, scrape: 0, scrapeF: 700, motor: 0.12, motorF: 70, ticks: 2.5, tickF: 1100, tick: 0.35, creaks: 2, creakF: [450, 900], creak: 0.12, shudders: 0, shudder: 0, rec: 0 },
        B: { name: 'Grinding rails', vol: 0.135, start: 1, startF: 900, startRing: 210, rumble: 0.6, rumbleF: 180, sway: 5, swayDepth: 0.5, scrape: 0.5, scrapeF: 850, motor: 0, motorF: 70, ticks: 0, tickF: 1100, tick: 0, creaks: 5, creakF: [600, 1400], creak: 0.16, shudders: 0.8, shudder: 0.5, rec: 0 },
        C: { name: 'Shuddering cage', vol: 0.111, start: 1.2, startF: 650, startRing: 140, rumble: 1.0, rumbleF: 120, sway: 7, swayDepth: 0.7, scrape: 0.15, scrapeF: 500, motor: 0.08, motorF: 60, ticks: 0, tickF: 800, tick: 0, creaks: 3, creakF: [300, 700], creak: 0.14, shudders: 2.2, shudder: 0.7, rec: 0.5, recHp: 30, recLp: 9000 },
        D: { name: 'Recording only', vol: 0, start: 1.2, startF: 650, startRing: 140, rumble: 1.0, rumbleF: 120, sway: 7, swayDepth: 0.7, scrape: 0.15, scrapeF: 500, motor: 0.08, motorF: 60, ticks: 0, tickF: 800, tick: 0, creaks: 3, creakF: [300, 700], creak: 0.14, shudders: 2.2, shudder: 0.7, rec: 0.55, recHp: 30, recLp: 9000 } } },
      // rec: 2026-11-27 (Laurent): the death screen's clacks are his chutter click download (assets/audio/ui/dead-clack-1.mp3), at this
      // volume; the synth below plays only while it decodes. 0 = the synth
      uiClack: { rec: 0.4, pick: 'A', variants: { // R730 (Laurent 2026-11-18): the death screen's warning pop-ups, one clack each; Laurent 2026-11-18: A (R735)
        A: { name: 'Light relay', vol: 0.12, press: 0, delay: 0, clacks: 1, gap: 0.04, f: 1700, weight: 0.5, ringF: 1100, ring: 0.1, chatter: 1 },
        B: { name: 'Double relay', vol: 0.13, press: 0, delay: 0, clacks: 2, gap: 0.035, f: 1400, weight: 0.6, ringF: 900, ring: 0.12, chatter: 2 },
        C: { name: 'Heavy latch', vol: 0.14, press: 0.15, delay: 0.01, clacks: 1, gap: 0.04, f: 900, weight: 1.2, ringF: 500, ring: 0.15, chatter: 0 } } },
      elevButton: { pick: 'B', variants: { // Laurent 2026-11-18: B (R641) // a call button or floor button that works (a dead or locked one plays the deny)
        A: { name: 'Heavy relay', vol: 0.159, press: 0.3, delay: 0.03, clacks: 1, gap: 0.04, f: 1000, weight: 1, ringF: 600, ring: 0.2, chatter: 0 },
        B: { name: 'Double relay', vol: 0.19, press: 0.2, delay: 0.025, clacks: 2, gap: 0.055, f: 1400, weight: 0.6, ringF: 900, ring: 0.15, chatter: 2 },
        C: { name: 'Worn contact', vol: 0.144, press: 0.55, delay: 0.05, clacks: 1, gap: 0.04, f: 800, weight: 1.3, ringF: 450, ring: 0.1, chatter: 7 } } },
      elevArrive: { pick: 'C', variants: { // Laurent 2026-11-18: C ("Stops: C", R644) // the car stopping on the floor it rode to (heard 20 m; enemies hear it at CONFIG.floorLinks.elevator.noise)
        A: { name: 'Brake clunk', vol: 0.313, brake: 0.5, brakeF: 900, brakeLen: 0.35, thudF: 60, thud: 1.3, ringF: 140, ring: 0.35, ringDecay: 0.7, settle: [110, 230], hiss: 0 },
        B: { name: 'Bump and settle', vol: 0.252, brake: 0.25, brakeF: 600, brakeLen: 0.2, thudF: 70, thud: 1.1, ringF: 200, ring: 0.2, ringDecay: 0.4, settle: [90, 170, 260, 380], hiss: 0 },
        C: { name: 'Latch and vent', vol: 0.163, brake: 0.7, brakeF: 1300, brakeLen: 0.45, thudF: 55, thud: 1.0, ringF: 120, ring: 0.45, ringDecay: 0.9, settle: [150], hiss: 0.8 } } },
      shaftClang: { pick: 'D', variants: { // Laurent 2026-11-18: a boot stomp (a different one each time) and the deck creaking (D); A to C unpicked (R645) // a landing or pull-up in the shaft, yours or a Pirate's (R622: heard 12 m on both floors); replaces the landing sound there
        A: { name: 'Grating', vol: 0.469, f: 230, ring: 0.5, decay: 0.45, ratios: [1, 2.76, 5.4, 8.93], boom: 0.5, boomF: 90, rebounds: [55, 120], echoes: 2, echoGap: 0.09, echoFall: 0.4, echoLp: 2200 },
        B: { name: 'Hollow tube', vol: 0.345, f: 160, ring: 0.65, decay: 0.9, ratios: [1, 1.59, 2.14, 2.65], boom: 0.7, boomF: 70, rebounds: [80], echoes: 4, echoGap: 0.12, echoFall: 0.5, echoLp: 1500 },
        C: { name: 'Rattle and boom', vol: 0.467, f: 300, ring: 0.35, decay: 0.3, ratios: [1, 2.76, 5.4, 8.93], boom: 1.0, boomF: 60, rebounds: [40, 85, 140, 210], echoes: 1, echoGap: 0.15, echoFall: 0.35, echoLp: 1200 },
        D: { name: 'Stomp and creak', vol: 0.2, f: 230, ring: 0.5, decay: 0.45, ratios: [1, 2.76, 5.4, 8.93], boom: 0.5, boomF: 90, rebounds: [55, 120], echoes: 2, echoGap: 0.09, echoFall: 0.4, echoLp: 2200, rec: 1, stomp: 1.5, creak: 0.35, creakLen: [0.5, 0.8] } } }, // A's grating, quieter, under the recordings
      pullUp: { pick: 'D', variants: { // Laurent 2026-11-18: straining mixed with boots hitting the metal (D, his recordings); A to C unpicked (R646) // the ledge grab, from the hands catching the edge to standing on top (CONFIG.climb.pullTime)
        A: { name: 'Grip and haul', vol: 0.3, len: 0.75, grip: 0.8, gripF: 1500, gripGap: 0.07, gripRing: 380, rustle: 0.5, rustleF: [900, 1600], scuffs: 2, scuffF: [1500, 2600], scuff: 0.4, gear: 6, gearVol: 0.25, strain: 0, strainF: 1100, top: 0.7 },
        B: { name: 'Scrabbling boots', vol: 0.369, len: 0.75, grip: 0.6, gripF: 1800, gripGap: 0.05, gripRing: 450, rustle: 0.3, rustleF: [800, 1300], scuffs: 6, scuffF: [1200, 3200], scuff: 0.6, gear: 3, gearVol: 0.2, strain: 0, strainF: 1100, top: 0.6 },
        C: { name: 'Kit rattle and breath', vol: 0.336, len: 0.75, grip: 0.7, gripF: 1300, gripGap: 0.09, gripRing: 320, rustle: 0.4, rustleF: [700, 1400], scuffs: 1, scuffF: [1300, 2200], scuff: 0.3, gear: 14, gearVol: 0.35, strain: 0.5, strainF: 1200, top: 0.8 },
        D: { name: 'Strain and boots', vol: 0.12, len: 0.75, grip: 0.8, gripF: 1500, gripGap: 0.07, gripRing: 380, rustle: 0.5, rustleF: [900, 1600], scuffs: 0, scuffF: [1500, 2600], scuff: 0, gear: 4, gearVol: 0.25, strain: 0, strainF: 1100, top: 0,
          rec: 1, effort: 1.2, kicks: 2, kickAt: [0.18, 0.32], kickGain: 0.45 } } }, // A's hands and kit, quiet, under his straining and two boots kicking the wall; the boot on top is the landing (game.js)
      fallImpact: { pick: 'D', variants: { // Laurent 2026-11-18: a boot stomp and the deck creaking on every landing on a lower metal surface (D); A to C unpicked (R647) // you land from more than CONFIG.fall.safe m (louder the higher the drop); on top of the landing step
        A: { name: 'Body slam', vol: 0.386, thudF: 70, thud: 1.4, second: 0, secondGap: 0.08, boom: 0.2, boomF: 110, boomDecay: 0.5, gear: 10, gearVol: 0.35, scrape: 0 },
        B: { name: 'Boots then knees', vol: 0.736, thudF: 80, thud: 1.1, second: 0.9, secondGap: 0.11, boom: 0.15, boomF: 130, boomDecay: 0.4, gear: 6, gearVol: 0.3, scrape: 0.35 },
        C: { name: 'Deck boom', vol: 0.96, thudF: 60, thud: 1.2, second: 0, secondGap: 0.08, boom: 0.6, boomF: 85, boomDecay: 0.9, gear: 8, gearVol: 0.3, scrape: 0 },
        D: { name: 'Stomp and creak', vol: 0.2, thudF: 70, thud: 1.4, second: 0, secondGap: 0.08, boom: 0.2, boomF: 110, boomDecay: 0.5, gear: 10, gearVol: 0.35, scrape: 0,
          rec: 1, stomp: 2.0, recBoom: 1.2, creak: 0.4, creakLen: [0.8, 1.3] } } }, // A's body slam, quieter, under a stomp (with the deep boom from 5 m) and a longer creak
      fallHurt: { pick: 'A', variants: { // the fall costs you bars: with the impact
        A: { name: 'Dull crunch', vol: 0.469, thump: 1.0, crunch: 14, crunchLen: 0.08, crunchF: [700, 2200], crunchVol: 0.5, breath: 0, breathAt: 0.05, breathF: 900, breathLen: 0.3, rattle: 2, rattleVol: 0.3 },
        B: { name: 'Wind knocked out', vol: 0.352, thump: 0.6, crunch: 5, crunchLen: 0.05, crunchF: [800, 2000], crunchVol: 0.35, breath: 0.9, breathAt: 0.04, breathF: 850, breathLen: 0.35, rattle: 1, rattleVol: 0.25 },
        C: { name: 'Armour clatter', vol: 0.464, thump: 0.8, crunch: 8, crunchLen: 0.06, crunchF: [700, 2000], crunchVol: 0.4, breath: 0.3, breathAt: 0.06, breathF: 950, breathLen: 0.25, rattle: 7, rattleVol: 0.45 } } },
      step: { pick: 'B', variants: {              // regular footsteps: game.js plays it at 0.6 (walk), 1 (sprint), 0.15 (crouch)
        A: { name: 'Muffled boot', vol: 0.28, thudF: 150, thud: 0.13, knockF: 700, knock: 0.6, ring: 0.12, ringF: 240, ringDecay: 0.1, toe: 0.3, toeGap: 0.07 },
        B: { name: 'Heavy boot', vol: 0.4, thudF: 110, thud: 0.17, knockF: 520, knock: 0.7, ring: 0.18, ringF: 190, ringDecay: 0.14, toe: 0.35, toeGap: 0.09 },
        C: { name: 'Dull and quick', vol: 0.5, thudF: 190, thud: 0.1, knockF: 900, knock: 0.5, ring: 0.08, ringF: 300, ringDecay: 0.07, toe: 0.2, toeGap: 0.06 } } },
      // 2026-11-23 (Laurent: "make the footsteps of pirates louder, like their heavy footsteps echo off the metal hull"): a Pirate's own
      // step, the Heavy boot (step B) louder, the deck plate ringing under it (hullF, hull, hullDecay) and an echo off the walls echoGap s
      // later. Where and how far: CONFIG.pirates.stepSound. Three takes [CLAUDE numbers], Laurent picks by ear on the sound board
      pirateStep: { pick: 'C', variants: { // 2026-11-28 (Laurent: "Use the Pirate footstep C from the soundboard"): A -> C, and it plays in place of the recording
        A: { name: 'Hull boot', vol: 0.75, thudF: 105, thud: 0.18, knockF: 520, knock: 0.75, ring: 0.2, ringF: 190, ringDecay: 0.14, toe: 0.35, toeGap: 0.09, hullF: 120, hull: 0.35, hullDecay: 0.45, echo: 0.3, echoGap: 0.07 },
        B: { name: 'Deep deck plate', vol: 0.8, thudF: 90, thud: 0.22, knockF: 420, knock: 0.8, ring: 0.15, ringF: 160, ringDecay: 0.18, toe: 0.3, toeGap: 0.1, hullF: 85, hull: 0.45, hullDecay: 0.7, echo: 0.35, echoGap: 0.09 },
        C: { name: 'Ringing gantry', vol: 0.7, thudF: 120, thud: 0.15, knockF: 650, knock: 0.7, ring: 0.3, ringF: 240, ringDecay: 0.2, toe: 0.35, toeGap: 0.08, hullF: 170, hull: 0.4, hullDecay: 0.55, echo: 0.4, echoGap: 0.12 } } },
      // 2026-11-23 (Laurent): a Pirate in the next room drops something (clatter) or knocks into furniture (bump); each play rolls a
      // random object (kinds) with its own size, pitch and bounces. When: CONFIG.pirates.nearby. [CLAUDE numbers]
      clatter: { pick: 'A', variants: {
        A: { name: 'Anything (all kinds)', vol: 0.5, kinds: ['can', 'tool', 'pipe', 'plate', 'parts', 'case', 'polymer'] },
        B: { name: 'Metal only', vol: 0.5, kinds: ['can', 'tool', 'pipe', 'plate', 'parts'] } } },
      // 2026-11-24 (Laurent): a walkie-talkie (CONFIG.pirates.radio). blip: the squelch opening, a crackle, the squelch closing;
      // call: the same around a burst of garbled talk (the voice part is the mutter recording through `band`, played by Sfx.radio).
      // Filtered noise and crackle grains through the grit saturator, no clean tones (R309). [CLAUDE numbers], Laurent picks by ear
      radio: { pick: 'A', variants: {
        A: { name: 'Squelch and crackle', vol: 0.5, openF: 2200, openQ: 1.2, open: 0.07, crackle: 6, crackleF: [1400, 4200], closeF: 3000, close: 0.16, band: [450, 2600], drive: 6, voiceVol: 0.8 },
        B: { name: 'Dirty, low band', vol: 0.55, openF: 1500, openQ: 1.6, open: 0.09, crackle: 10, crackleF: [900, 3000], closeF: 2200, close: 0.22, band: [350, 1900], drive: 9, voiceVol: 0.85 },
        C: { name: 'Short chirp', vol: 0.45, openF: 2800, openQ: 2.2, open: 0.04, crackle: 3, crackleF: [2000, 5000], closeF: 3600, close: 0.09, band: [600, 3200], drive: 4, voiceVol: 0.75 } } },
      bump: { pick: 'A', variants: {
        A: { name: 'Boot, gun, shoulder, scuff', vol: 0.55, kinds: ['kick', 'gun', 'shoulder', 'scuff'] } } },
      podLand: { pick: 'A', variants: { A: { name: 'Heavy drop', vol: 0.418 } } },
      // 2026-11-17: an Astropod eating a smaller one, every CONFIG.astropods.eat.crunchEvery s while it eats. Numbers [CLAUDE], pick: Laurent by ear
      // ---- Manglers M4 (2026-11-22, mangler-build-plan.md): three takes each [CLAUDE numbers], Laurent picks by ear on the sound board.
      // All noise click trains, bands, thuds and struck-metal rings, through the grit saturator (R309: no clean tones).
      mBuzz: { pick: 'A', variants: { // the wasp-like buzz in place of the chittering (R1235); one stretch of len s every CONFIG.audio.mangler.buzzEvery s
        A: { name: 'Wasp', vol: 0.48, len: 0.5, rate: 185, jit: 0.08, amp: 0.35, wob: 0.06, wobHz: 3.1, layers: 1, detune: 0,
             bands: [[620, 6, 1], [1350, 5, 0.6], [2700, 4, 0.3]], air: 0.15, airF: 3200 },
        B: { name: 'Hornet, deep', vol: 0.6, len: 0.5, rate: 118, jit: 0.12, amp: 0.45, wob: 0.09, wobHz: 2.3, layers: 1, detune: 0,
             bands: [[340, 5, 1], [880, 4, 0.7], [1900, 3, 0.35]], air: 0.1, airF: 2200 },
        C: { name: 'Swarm (three wings)', vol: 0.42, len: 0.5, rate: 210, jit: 0.1, amp: 0.4, wob: 0.07, wobHz: 4.2, layers: 3, detune: 0.07,
             bands: [[700, 4, 1], [1600, 3.5, 0.6], [3300, 3, 0.3]], air: 0.2, airF: 4000 } } },
      mScreech: { pick: 'A', variants: { // on noticing you or a Pirate, before the rush (R1237)
        A: { name: 'Rasping shriek', vol: 0.55, len: 0.85, stutter: 1, climb: 0, rate: 90, rate2: 320, jit: 0.15, amp: 0.4, wob: 0.05, wobHz: 9, slide: 1.6,
             bands: [[1300, 9, 1], [2600, 7, 0.6], [4200, 5, 0.3]], hiss: 0.35, hissF: 3200, gurgle: 0, throat: 0.4, throatF: 90 },
        B: { name: 'Wet gurgling scream', vol: 0.75, len: 1.0, stutter: 1, climb: 0, rate: 60, rate2: 190, jit: 0.3, amp: 0.6, wob: 0.15, wobHz: 6, slide: 1.9,
             bands: [[700, 7, 1], [1500, 6, 0.7], [2900, 4, 0.35]], hiss: 0.25, hissF: 2200, gurgle: 14, throat: 0.6, throatF: 70 },
        C: { name: 'Chitter into a shriek', vol: 0.75, len: 0.9, stutter: 5, climb: 0.8, rate: 140, rate2: 240, jit: 0.12, amp: 0.35, wob: 0.04, wobHz: 12, slide: 1.25,
             bands: [[1100, 8, 1], [2300, 6, 0.6], [3800, 5, 0.3]], hiss: 0.3, hissF: 2800, gurgle: 0, throat: 0.25, throatF: 110 } } },
      mStep: { pick: 'A', variants: { // its erratic footfalls, a pitter-patter as if tripping over itself (brief: Footsteps)
        A: { name: 'Fingertips', vol: 0.35, taps: [2, 4], gap: [0.018, 0.075], flesh: 1, fleshF: 420, click: 0.35, clickF: 2600, slap: 0, slapF: 900, drag: 0.15 },
        B: { name: 'Nails on the deck', vol: 0.12, taps: [2, 5], gap: [0.012, 0.06], flesh: 0.5, fleshF: 380, click: 0.9, clickF: 3200, slap: 0, slapF: 900, drag: 0.25 },
        C: { name: 'Wet palms', vol: 0.38, taps: [1, 3], gap: [0.03, 0.1], flesh: 0.8, fleshF: 520, click: 0.15, clickF: 2200, slap: 0.9, slapF: 1100, drag: 0.1 } } },
      mDoorHit: { pick: 'A', variants: { // a Mangler hitting a closed door, one every 1.5 s (R1238)
        A: { name: 'Body slam', vol: 0.5, hits: 1, hitGap: 0.12, thud: 1, thudF: 70, clack: 0.6, clackF: 700, ring: 0.45, ringF: 180, ringLen: 0.7, rake: 0, rakeAt: 0, rakeF: 2400, rakeLen: 0.3 },
        B: { name: 'Slam and claw rake', vol: 0.5, hits: 1, hitGap: 0.12, thud: 0.8, thudF: 80, clack: 0.8, clackF: 900, ring: 0.35, ringF: 210, ringLen: 0.5, rake: 0.6, rakeAt: 0.08, rakeF: 3200, rakeLen: 0.38 },
        C: { name: 'Double pound', vol: 0.45, hits: 2, hitGap: 0.16, thud: 1, thudF: 60, clack: 0.5, clackF: 600, ring: 0.5, ringF: 150, ringLen: 0.8, rake: 0, rakeAt: 0, rakeF: 2400, rakeLen: 0.3 } } },
      mBlast: { pick: 'C', variants: { // the death blast after the 0.3 s swell (R1233); C [Laurent 2026-11-22]
        A: { name: 'Wet burst', vol: 0.75, crack: 0.2, boom: 1, boomF: 55, boomLen: 0.5, burst: 0.9, burstF: 1400, burstLen: 0.35, hiss: 0, hissLen: 0.3, splats: 22, splatFrom: 0.04, splatOver: 0.7, splat: 0.4, debris: 0, rumble: 0.3, rumbleLen: 0.8 },
        B: { name: 'Gas pop and hiss', vol: 0.45, crack: 0.7, boom: 0.6, boomF: 80, boomLen: 0.3, burst: 0.6, burstF: 2200, burstLen: 0.2, hiss: 0.45, hissLen: 0.9, splats: 12, splatFrom: 0.05, splatOver: 0.5, splat: 0.35, debris: 0.2, rumble: 0, rumbleLen: 0.5 },
        C: { name: 'Deep gore boom', vol: 0.8, crack: 0.3, boom: 1.2, boomF: 40, boomLen: 0.8, burst: 0.8, burstF: 900, burstLen: 0.5, hiss: 0.1, hissLen: 0.4, splats: 30, splatFrom: 0.08, splatOver: 1.1, splat: 0.35, debris: 0.45, rumble: 0.5, rumbleLen: 1.4 } } },
      podCrunch: { pick: 'C', variants: { // Laurent 2026-11-17: C Grinding chew
        A: { name: 'Shell crack', vol: 0.55, cracks: 7, crackF: [1600, 4200], thumpF: 95, thump: 0.6, wet: 0.25, wetF: 600, tear: 0, chew: 2, chewTime: 0.25 },
        B: { name: 'Wet tear', vol: 0.55, cracks: 3, crackF: [1400, 3200], thumpF: 80, thump: 0.5, wet: 0.7, wetF: 500, tear: 0.6, chew: 2, chewTime: 0.3 },
        C: { name: 'Grinding chew', vol: 0.5, cracks: 4, crackF: [1800, 4000], thumpF: 90, thump: 0.4, wet: 0.35, wetF: 650, tear: 0, chew: 7, chewTime: 0.38 } } },
      // ---- Centipede C4 (2026-11-17, R491, R492). Numbers [CLAUDE]; picks: Laurent by ear on the sound board. Ranges in CONFIG.centipedes.game.sound ----
      // A slight skitter while it moves, much quieter than an Astropod (R491): one ripple every game.sound.skitterEvery s.
      // The Astropod skitter is vol 0.28 with a heavy body; these sit about 10 dB under it and carry half as far.
      centSkitter: { pick: 'B', variants: { // Laurent 2026-11-17 (R523): B Dry ticks
        A: { name: 'Soft patter', vol: 0.09, legs: 14, dur: 0.32, f: [700, 1500], tick: 0.006, q: 1.5, body: 0.4, bodyF: 260, scrape: 0, scrapeF: 2400 },
        B: { name: 'Dry ticks', vol: 0.06, legs: 18, dur: 0.3, f: [2200, 4200], tick: 0.003, q: 2, body: 0.15, bodyF: 400, scrape: 0, scrapeF: 2400 },
        C: { name: 'Scratchy crawl', vol: 0.08, legs: 12, dur: 0.34, f: [1400, 3000], tick: 0.005, q: 1.8, body: 0.25, bodyF: 320, scrape: 0.35, scrapeF: 2600 } } },
      // A chitter as it falls (R492): once, as the fall starts, lasting about the fall
      centChitter: { pick: 'B', variants: { // Laurent 2026-11-17 (R523): B Rasping rattle
        A: { name: 'Fast clatter', vol: 0.5, dur: 0.8, hz: 38, accel: 0.4, f: [2400, 4800], tick: 0.004, jaw: 0.5, jawF: [700, 1300], rasp: 0, raspF: [900, 2600], bursts: 0 },
        B: { name: 'Rasping rattle', vol: 0.5, dur: 0.9, hz: 26, accel: 0.3, f: [1500, 3200], tick: 0.007, jaw: 0.6, jawF: [500, 1000], rasp: 0.4, raspF: [900, 2600], bursts: 0 },
        C: { name: 'Stuttering bursts', vol: 0.5, dur: 0.9, hz: 45, accel: 0.2, f: [2000, 4400], tick: 0.004, jaw: 0.4, jawF: [600, 1200], rasp: 0, raspF: [900, 2600], bursts: 4 } } },
      // A bite: each strike while it holds you (when the screen jolts)
      centBite: { pick: 'C', variants: { // Laurent 2026-11-17 (R523): C Crunching clamp
        A: { name: 'Fang snap', vol: 0.45, snap: 1, snapF: 1500, cracks: 3, crackF: [2500, 5000], wet: 0.15, wetF: 600, thump: 0.4, thumpF: 120, crunch: 0, crunchTime: 0.2 },
        B: { name: 'Wet puncture', vol: 0.55, snap: 0.5, snapF: 1200, cracks: 2, crackF: [1800, 3600], wet: 0.8, wetF: 520, thump: 0.45, thumpF: 100, crunch: 0, crunchTime: 0.2 },
        C: { name: 'Crunching clamp', vol: 0.55, snap: 0.7, snapF: 1000, cracks: 4, crackF: [1600, 3800], wet: 0.3, wetF: 600, thump: 0.6, thumpF: 85, crunch: 5, crunchTime: 0.25 } } },
      // R524 (Laurent): a shot on its plates sounds even more hollow than on an Astropod (tougher armour). sample/sampleRate:
      // the Astropod hit recording under it, this loud and pitched this much lower. A head hit (Armour 0, the weak spot)
      // keeps the plain Astropod hit, so it reads differently. Numbers [CLAUDE]; pick by ear
      centHit: { pick: 'B', variants: { // Laurent 2026-11-17 (R526): B Empty tube
        A: { name: 'Hollow shell', vol: 0.5, sample: 0.7, sampleRate: 0.82, tap: 0.6, tapF: 2200, cavF: 380, cav: 0.9, cavDecay: 0.16, ratios: [1, 1.52, 2.31, 3.4], knock: 0.4, knockF: 140, rattle: 2 },
        B: { name: 'Empty tube', vol: 0.5, sample: 0.55, sampleRate: 0.75, tap: 0.4, tapF: 1800, cavF: 260, cav: 1.1, cavDecay: 0.26, ratios: [1, 2.0, 2.9, 4.1], knock: 0.5, knockF: 110, rattle: 1 },
        C: { name: 'Knocked armour plate', vol: 0.36, sample: 0.6, sampleRate: 0.85, tap: 1.0, tapF: 2600, cavF: 520, cav: 0.7, cavDecay: 0.12, ratios: [1, 1.71, 2.62, 3.9], knock: 0.3, knockF: 170, rattle: 4 } } },
      // 2026-11-18 (Rogue playtest, Laurent picked "feedback and report lines"): a round stopped by a Pirate's worn plate
      // (Brandsteel, Black Brandsteel, the Security Plate) sounds like metal, not a wound, so a hit the plate soaks reads as
      // one. sample/sampleRate: the metal impact recording under it, this loud and this much lower. Numbers [CLAUDE]; pick by ear
      // picks.helmet (2026-11-21, Laurent: "a metal clank when hitting a Pirate's helmet"): a round on a Pirate's helmet uses the ringing plate [CLAUDE: A]
      // helmet (2026-11-21, Laurent: "use a variation of the A B and C helmet hits whenever a pirate is hit with a headshot"): each round on a
      // Pirate's helmet plays one of `takes` at random (never the same twice in a row), pitch +/- `pitch` [CLAUDE: 0.08]. `self` (Laurent: "play a
      // version of that noise when player is hit with a headshot"): a Pirate's round on your helmet, heard from inside it: lower (x pitch), louder
      // (x vol), dull (sampleLp Hz on the recording) [CLAUDE numbers]
      // fleshHead (2026-11-21, Laurent: "make bare-headed pirates play a flesh headshot sound"): a round into a Pirate's bare head: one of
      // `takes` at random each hit (never the same twice in a row), pitch +/- `pitch`, over the Pirate hit recording at head pitch x `recording`
      // [CLAUDE: all numbers; pick or drop takes on the sound board]
      fleshHead: { pick: 'A', takes: ['A', 'B', 'C'], pitch: 0.08, recording: 0.8, variants: {
        A: { name: 'Wet crack',       vol: 0.7, tone: 1.0,  crack: 0.8, crackF: 1900, crunch: 4, crunchVol: 1.0, splat: 0.9, splatF: 520, splatDecay: 0.09, thud: 0.8, thudF: 75, squelch: 0.35, spray: 5, sprayTime: 0.18 },
        B: { name: 'Dull squelch',    vol: 0.7, tone: 0.8,  crack: 0.3, crackF: 1300, crunch: 2, crunchVol: 0.6, splat: 1.1, splatF: 380, splatDecay: 0.14, thud: 1.1, thudF: 60,  squelch: 0.7,  spray: 3, sprayTime: 0.15 },
        C: { name: 'Crunch and spray', vol: 0.7, tone: 1.15, crack: 1.0, crackF: 2400, crunch: 8, crunchVol: 1.3, splat: 0.7, splatF: 650, splatDecay: 0.07, thud: 0.6, thudF: 85, squelch: 0.2, spray: 10, sprayTime: 0.28 } } },
      helmet: { takes: ['A', 'B', 'C'], pitch: 0.08, self: { vol: 1.35, pitch: 0.72, sampleLp: 1800, thump: 1.6 } },
      armourHit: { pick: 'B', picks: { helmet: 'A' }, variants: { // Laurent 2026-11-18 (R599): B Dead thunk
        A: { name: 'Ringing plate', vol: 0.55, sample: 0.8, sampleRate: 0.9, crack: 0.9, crackF: 2600, plateF: 900, ring: 0.8, ringDecay: 0.22, ratios: [1, 1.59, 2.14, 2.83], knock: 0.4, knockF: 150, sparks: 6 },
        B: { name: 'Dead thunk', vol: 0.6, sample: 0.6, sampleRate: 0.7, crack: 0.6, crackF: 1800, plateF: 520, ring: 0.45, ringDecay: 0.09, ratios: [1, 1.48, 2.3], knock: 0.9, knockF: 110, sparks: 3 },
        C: { name: 'Spanged steel', vol: 0.5, sample: 0.9, sampleRate: 1.1, crack: 1.0, crackF: 3400, plateF: 1400, ring: 1.0, ringDecay: 0.35, ratios: [1, 1.71, 2.62, 3.9], knock: 0.25, knockF: 180, sparks: 9 } } },
      // ...and the round that uses the plate up (its HP layer gone; it no longer stops anything). Numbers [CLAUDE]; pick by ear
      plateBreak: { pick: 'B', variants: { // Laurent 2026-11-18 (R600): B Heavy crunch
        A: { name: 'Split and rattle', vol: 0.5, split: 1.0, splitF: 1500, cracks: 3, sag: 0.6, sagF: 120, rattle: 6, rattleTime: 0.35, rattleF: [1800, 3600] },
        B: { name: 'Heavy crunch', vol: 0.55, split: 0.8, splitF: 900, cracks: 5, sag: 1.0, sagF: 90, rattle: 3, rattleTime: 0.25, rattleF: [1200, 2400] } } },
      // R525 (Laurent): its own burrow and emerge sounds, with its moving sound (the picked centSkitter) mixed in.
      // The game passes how long the move lasts. Numbers [CLAUDE]; pick by ear (burrow and emerge may differ)
      centDig: { pick: 'C', picks: { burrow: 'C', emerge: 'C' }, variants: { // Laurent 2026-11-17 (R527): C Fast scramble for both, without the whoosh (scrape 0)
        A: { name: 'Scrape and patter', vol: 0.35, dur: 2.5, rumble: 0.5, rumbleF: 180, scrape: 0.25, scrapeF: 1800, debris: 14, cracks: 3, crackF: [900, 1600], skit: 2.2, skitEvery: 0.3, endThump: 0.5 },
        B: { name: 'Crumbling plates', vol: 0.4, dur: 2.5, rumble: 0.8, rumbleF: 140, scrape: 0.15, scrapeF: 1300, debris: 22, cracks: 7, crackF: [700, 1400], skit: 1.6, skitEvery: 0.32, endThump: 0.8 },
        C: { name: 'Fast scramble', vol: 0.35, dur: 2.5, rumble: 0.35, rumbleF: 200, scrape: 0, scrapeF: 2200, debris: 10, cracks: 2, crackF: [1000, 1800], skit: 2.8, skitEvery: 0.16, endThump: 0.3 } } },
      // ---- Moth M4 (2026-11-17, R538, R540): the wing flap, the only sound a Moth makes. One per wing beat (3/s flying,
      // 3.5/s hovering, CONFIG.moths.anim), on the downstroke; heard by you only, never by Astropods. Range and voice cap in
      // CONFIG.moths.rules.game.sound. Soft: one flap peaks about as loud as one Centipede skitter ripple (about -24.5 dBFS on the sound board); a swarm in your beam adds up.
      // Numbers [CLAUDE]; pick: Laurent by ear on the sound board ----
      mothFlap: { pick: 'C', variants: { // Laurent 2026-11-17 (R573): C Dusty thrum
        A: { name: 'Papery whisper', vol: 0.06, puff: 0.8, puffF: [1500, 700], puffDur: 0.09, q: 0.9, crinkle: 4, crinkleF: [3000, 6000], crinkleVol: 0.35, buffet: 0.2, buffetF: 140, up: 0.35, upGap: 0.5, beat: 3, dust: 0 },
        B: { name: 'Dry rustle', vol: 0.1, puff: 0.45, puffF: [2200, 1100], puffDur: 0.08, q: 1.2, crinkle: 11, crinkleF: [2500, 6500], crinkleVol: 0.55, buffet: 0.1, buffetF: 160, up: 0.25, upGap: 0.5, beat: 3, dust: 0.15 },
        C: { name: 'Dusty thrum', vol: 0.06, puff: 1.0, puffF: [800, 340], puffDur: 0.12, q: 0.7, crinkle: 2, crinkleF: [2500, 5000], crinkleVol: 0.25, buffet: 0.55, buffetF: 110, up: 0.5, upGap: 0.45, beat: 3, dust: 0.3 } } },
      // Death: where it dies (on a ceiling it then falls)
      centDie: { pick: 'B', variants: { // Laurent 2026-11-17 (R523): B Heavy collapse
        A: { name: 'Leg clatter fade', vol: 0.5, thumps: 1, thumpGap: 0, thumpF: 90, legs: 40, legTime: 1.6, legF: [900, 2600], rattle: 0, rattleF: [2000, 4200], wet: 0.3, wetF: 600, exhale: 0 },
        B: { name: 'Heavy collapse', vol: 0.55, thumps: 8, thumpGap: 0.07, thumpF: 80, legs: 14, legTime: 0.8, legF: [700, 1800], rattle: 0, rattleF: [2000, 4200], wet: 0.2, wetF: 550, exhale: 0 },
        C: { name: 'Shudder and rattle', vol: 0.5, thumps: 1, thumpGap: 0, thumpF: 100, legs: 10, legTime: 0.6, legF: [1000, 2400], rattle: 30, rattleF: [2000, 4200], wet: 0.5, wetF: 600, exhale: 0.35 } } },
      // ---- Leech L4 (2026-11-17): swimming, the grab, the bite while coiled, death.
      // The grab and death also play a burst of Laurent's splash recordings over the version picked: CONFIG.audio.sampleSplash. Recipes in foley.js (leechSwim ...);
      // ranges, timing and voice cap in CONFIG.leeches.game.sound. Numbers [CLAUDE]; picks: Laurent by ear on the sound board ----
      // Swimming under the murk (one stroke; hunting: faster and louder). Quiet and dull: it is under 18 cm of murky water
      leechSwim: { pick: 'C', variants: { // Laurent 2026-11-17 (R604): C Paddling legs
        A: { name: 'Murky swirl', vol: 0.08, dull: 900, dur: 0.5, swirl: 1.0, swirlF: 320, slosh: 0.35, sloshF: [700, 300], bubbles: 1, bubbleF: [300, 600], bubble: 0.3, paddle: 0, paddleF: [500, 1000] },
        B: { name: 'Bubbling trail', vol: 0.14, dull: 1400, dur: 0.45, swirl: 0.5, swirlF: 380, slosh: 0.2, sloshF: [900, 400], bubbles: 6, bubbleF: [350, 900], bubble: 0.7, paddle: 0, paddleF: [500, 1000] },
        C: { name: 'Paddling legs', vol: 0.15, dull: 1200, dur: 0.4, swirl: 0.55, swirlF: 300, slosh: 0, sloshF: [800, 350], bubbles: 1, bubbleF: [350, 700], bubble: 0.3, paddle: 9, paddleF: [500, 1100] } } },
      // The grab: out of the water onto a leg (yours or a Pirate's)
      leechGrab: { pick: 'C', variants: { // Laurent 2026-11-17 (R605): C Scythe clamp
        A: { name: 'Splash and snap', vol: 0.3, plunge: 0.8, plungeF: 420, surge: 0.7, surgeF: 900, surgeDur: 0.35, drops: 4, dropF: [700, 1500], snap: 0.8, snapF: 1500, slap: 0.5, slapF: 700, squeeze: 0.2, squeezeF: [1100, 700], squeezeDur: 0.35 },
        B: { name: 'Lunging surge', vol: 0.55, plunge: 1.0, plungeF: 300, surge: 1.1, surgeF: 700, surgeDur: 0.5, drops: 7, dropF: [600, 1400], snap: 0.4, snapF: 1300, slap: 0.8, slapF: 550, squeeze: 0.15, squeezeF: [900, 600], squeezeDur: 0.4 },
        C: { name: 'Scythe clamp', vol: 0.22, plunge: 0.5, plungeF: 480, surge: 0.4, surgeF: 1000, surgeDur: 0.3, drops: 2, dropF: [800, 1600], snap: 1.2, snapF: 1900, slap: 0.35, slapF: 800, squeeze: 0.45, squeezeF: [1600, 900], squeezeDur: 0.45 } } },
      // The bite while coiled: one every game.sound.biteEvery s, quieter than the Centipede's strike (5 HP/s, not 30)
      leechBite: { pick: 'A', variants: { // Laurent 2026-11-17 (R606): A Gnawing chew
        A: { name: 'Gnawing chew', vol: 0.7, wet: 0.3, wetF: 600, chew: 5, chewTime: 0.3, chewF: [1300, 3200], suck: 0, suckF: [400, 900], suckDur: 0.25, creak: 0, creakTime: 0.25, creakF: [900, 1600], thump: 0.25 },
        B: { name: 'Wet suck', vol: 0.45, wet: 0.8, wetF: 500, chew: 1, chewTime: 0.2, chewF: [1200, 2600], suck: 0.7, suckF: [350, 1000], suckDur: 0.3, creak: 0, creakTime: 0.25, creakF: [900, 1600], thump: 0.15 },
        C: { name: 'Squeezing creak', vol: 0.7, wet: 0.25, wetF: 600, chew: 2, chewTime: 0.2, chewF: [1500, 3200], suck: 0, suckF: [400, 900], suckDur: 0.25, creak: 22, creakTime: 0.35, creakF: [900, 1700], thump: 0.2 } } },
      // Death: in the water (it then sinks, CONFIG.leeches.game.sinkSpeed), or dropping off a leg
      leechDie: { pick: 'B', variants: { // Laurent 2026-11-17 (R607): B Crack and gurgle
        A: { name: 'Thrash and sink', vol: 0.6, thrash: 5, thrashTime: 0.6, splashF: 450, crack: 0.3, crackF: 1200, legs: 10, legTime: 0.7, legF: [700, 1800], wet: 0.3, wetF: 550, bubbles: 8, bubbleTime: 1.2, bubbleF: [350, 800], dull: 1200 },
        B: { name: 'Crack and gurgle', vol: 0.2, thrash: 1, thrashTime: 0, splashF: 400, crack: 0.9, crackF: 1100, legs: 6, legTime: 0.5, legF: [800, 2000], wet: 0.6, wetF: 500, bubbles: 14, bubbleTime: 1.6, bubbleF: [300, 700], dull: 1000 },
        C: { name: 'Limp splash', vol: 1.5, thrash: 2, thrashTime: 0.25, splashF: 350, crack: 0, crackF: 1200, legs: 18, legTime: 1.2, legF: [600, 1600], wet: 0.5, wetF: 500, bubbles: 4, bubbleTime: 0.8, bubbleF: [300, 600], dull: 900 } } },
      // ---- Roach R4 (2026-11-17): the scuttle while it bolts, the burst when it dies. Recipes in foley.js (roachRun, roachBurst);
      // timing and ranges in CONFIG.roaches.game.sound. Numbers [CLAUDE]; picks: Laurent by ear on the sound board (R637, R638) ----
      roachRun: { pick: 'B', variants: { // Laurent 2026-11-17 (R637): B Scrabbling claws. One stretch of running (runEvery s): legs landing three at a time on the deck
        A: { name: 'Dry ticks', vol: 0.32, dur: 0.22, steps: 6, tapF: [2600, 5200], tap: 1.0, spread: 0.012, scrape: 0, scrapeF: 3200, rattle: 0, rattleF: [4000, 7000], knock: 0, knockF: 160 },
        B: { name: 'Scrabbling claws', vol: 0.3, dur: 0.22, steps: 6, tapF: [2000, 4200], tap: 0.8, spread: 0.018, scrape: 0.35, scrapeF: 3400, rattle: 0, rattleF: [4000, 7000], knock: 0, knockF: 160 },
        C: { name: 'Rattling shell', vol: 0.3, dur: 0.22, steps: 6, tapF: [1800, 3800], tap: 0.8, spread: 0.014, scrape: 0, scrapeF: 3000, rattle: 8, rattleF: [3500, 7500], knock: 0.3, knockF: 150 } } },
      roachBurst: { pick: 'B', variants: { // Laurent 2026-11-17 (R638): B Crack and splatter. The death: shell cracks, wet pop, spray, chunks pattering down
        A: { name: 'Wet pop', vol: 0.5, crack: 0.5, crackF: 1700, pop: 1.0, popF: 700, splat: 0.6, splatF: 900, squelch: 0.2, squelchF: [1100, 450], spray: 14, sprayF: [2500, 6000], patter: 16, patterTime: 0.7, patterF: [900, 2200], drips: 3, dripF: [700, 1300] },
        B: { name: 'Crack and splatter', vol: 0.28, crack: 1.1, crackF: 2000, pop: 0.5, popF: 800, splat: 0.9, splatF: 1200, squelch: 0, squelchF: [1100, 450], spray: 24, sprayF: [3000, 7000], patter: 26, patterTime: 0.9, patterF: [1200, 2800], drips: 2, dripF: [800, 1400] },
        C: { name: 'Gooey burst', vol: 0.55, crack: 0.3, crackF: 1500, pop: 0.9, popF: 500, splat: 0.7, splatF: 650, squelch: 0.6, squelchF: [900, 300], spray: 8, sprayF: [2000, 4500], patter: 12, patterTime: 1.0, patterF: [600, 1500], drips: 7, dripF: [500, 1000] } } },
      // ---- Larvae V4 (2026-11-22, plan larvae-build-plan.md): an Astropod Larva crushed underfoot (R1210). Recipe in foley.js
      // (larvaCrunch). Heard by you within CONFIG.larvae.game.crunchHear; enemies hear it as the 8 m noise (CONFIG.larvae.larvae.crunchNoise).
      // Numbers [CLAUDE]; levels set to about -10 dB peak (under the Astropod eating crunch, -8 dB); pick: Laurent by ear on the sound board ----
      larvaCrunch: { pick: 'A', variants: {
        A: { name: 'Dry snap', vol: 0.016, sole: 0.2, soleF: 260, snap: 1.0, snapF: 3400, crackle: 9, crackleTime: 0.05, crackleF: [3000, 7500], squish: 0, squishF: 900, grind: 0, grindF: [2500, 1500], grindDur: 0.1 },
        B: { name: 'Crisp and wet', vol: 0.024, sole: 0.2, soleF: 260, snap: 0.8, snapF: 2800, crackle: 6, crackleTime: 0.04, crackleF: [2500, 6000], squish: 0.55, squishF: 800, grind: 0, grindF: [2500, 1500], grindDur: 0.1 },
        C: { name: 'Gritty grind', vol: 0.022, sole: 0.25, soleF: 220, snap: 0.7, snapF: 3000, crackle: 14, crackleTime: 0.14, crackleF: [2200, 6500], squish: 0.2, squishF: 700, grind: 0.45, grindF: [3200, 1400], grindDur: 0.14 } } },
      // ---- Egg Clusters E4 (2026-11-19, plan egg-cluster-build-plan.md): from the Centipede and Leech sounds, no splash (R839).
      // Recipes in foley.js (eggBurst ...); eggCrawl uses the centSkitter numbers, eggBite the leechBite ones, eggDie the
      // centDie ones. Ranges, timing and voice caps in CONFIG.eggClusters.game.sound. Numbers [CLAUDE]; picks: Laurent by ear
      // (A plays in the game until he picks) ----
      eggBurst: { pick: 'B', variants: { // [FIXED: R867 B]; the eggs tearing open, then the hatchlings scrabbling out (0.4 s)
        A: { name: 'Wet rip', vol: 0.55, crack: 0.3, crackF: 1800, tears: 3, tearF: [2600, 900], tearDur: 0.12, pops: 5, popF: [500, 1100], popTime: 0.25, goo: 0.6, gooF: 550, squelch: 0.4, squelchF: [1200, 450], legs: 16, legTime: 0.4, legF: [2600, 5000] },
        B: { name: 'Popping eggs', vol: 0.5, crack: 0.2, crackF: 2000, tears: 1, tearF: [2200, 1000], tearDur: 0.1, pops: 14, popF: [600, 1400], popTime: 0.4, goo: 0.3, gooF: 650, squelch: 0, squelchF: [1200, 450], legs: 20, legTime: 0.4, legF: [2600, 5000] },
        C: { name: 'Cracking case', vol: 0.18, crack: 0.9, crackF: 1400, tears: 2, tearF: [1800, 700], tearDur: 0.15, pops: 4, popF: [400, 900], popTime: 0.2, goo: 0.4, gooF: 480, squelch: 0.2, squelchF: [900, 350], legs: 24, legTime: 0.45, legF: [2200, 4400] } } },
      eggCrawl: { pick: 'B', variants: { // [FIXED: R868 B]; one ripple of tiny leg ticks (centSkitter numbers), quieter and higher than the Centipede's (vol 0.06)
        A: { name: 'Pin ticks', vol: 0.04, legs: 12, dur: 0.18, f: [3500, 6500], tick: 0.002, q: 2, body: 0, bodyF: 600, scrape: 0, scrapeF: 4000 },
        B: { name: 'Dry patter', vol: 0.035, legs: 10, dur: 0.2, f: [2400, 4600], tick: 0.003, q: 1.8, body: 0.1, bodyF: 520, scrape: 0, scrapeF: 3600 },
        C: { name: 'Scratchy scurry', vol: 0.038, legs: 9, dur: 0.2, f: [2800, 5200], tick: 0.003, q: 2, body: 0, bodyF: 520, scrape: 0.3, scrapeF: 4200 } } },
      eggGrab: { pick: 'C', variants: { // [FIXED: R869 C]; it gets onto a leg or body (yours or a Pirate's)
        A: { name: 'Scramble and snap', vol: 0.18, scrab: 8, scrabTime: 0.12, scrabF: [2600, 5000], snap: 0.9, snapF: 2200, slap: 0.3, slapF: 900, squeeze: 0.25, squeezeF: [1800, 1100], squeezeDur: 0.25, chitter: 0, chitterF: [2400, 4800] },
        B: { name: 'Slap and squeeze', vol: 0.3, scrab: 4, scrabTime: 0.08, scrabF: [2600, 5000], snap: 0.4, snapF: 1800, slap: 0.8, slapF: 750, squeeze: 0.5, squeezeF: [1500, 900], squeezeDur: 0.35, chitter: 0, chitterF: [2400, 4800] },
        C: { name: 'Snap and chitter', vol: 0.15, scrab: 6, scrabTime: 0.1, scrabF: [2600, 5000], snap: 0.8, snapF: 2500, slap: 0.2, slapF: 1000, squeeze: 0, squeezeF: [1500, 900], squeezeDur: 0.3, chitter: 8, chitterF: [2400, 4800] } } },
      eggBite: { pick: 'C', variants: { // [FIXED: R870 C]; each bite while clinging (leechBite numbers; 5 HP/s each, as the Leech), smaller
        A: { name: 'Tiny gnaw', vol: 0.4, wet: 0.2, wetF: 750, chew: 4, chewTime: 0.2, chewF: [2000, 4200], suck: 0, suckF: [600, 1400], suckDur: 0.18, creak: 0, creakTime: 0.2, creakF: [1400, 2600], thump: 0.1 },
        B: { name: 'Wet nip', vol: 0.35, wet: 0.6, wetF: 650, chew: 1, chewTime: 0.1, chewF: [1800, 3600], suck: 0.4, suckF: [600, 1400], suckDur: 0.18, creak: 0, creakTime: 0.2, creakF: [1400, 2600], thump: 0.08 },
        C: { name: 'Scratchy chew', vol: 0.4, wet: 0.15, wetF: 750, chew: 2, chewTime: 0.12, chewF: [2200, 4400], suck: 0, suckF: [600, 1400], suckDur: 0.18, creak: 12, creakTime: 0.2, creakF: [1400, 2600], thump: 0.05 } } },
      eggDie: { pick: 'A', variants: { // [FIXED: R871 A, no thud]; a tiny Centipede dies (centDie numbers: one small body)
        A: { name: 'Twitching legs', vol: 0.3, thumps: 0, thumpGap: 0, thumpF: 160, legs: 16, legTime: 0.7, legF: [2200, 4600], rattle: 0, rattleF: [3000, 6000], wet: 0.2, wetF: 800, exhale: 0 },
        B: { name: 'Crushed shell', vol: 0.2, thumps: 1, thumpGap: 0, thumpF: 180, legs: 6, legTime: 0.3, legF: [2000, 4000], rattle: 0, rattleF: [3000, 6000], wet: 0.6, wetF: 700, exhale: 0 },
        C: { name: 'Dry rattle', vol: 0.25, thumps: 1, thumpGap: 0, thumpF: 170, legs: 5, legTime: 0.25, legF: [2000, 4000], rattle: 14, rattleF: [3000, 6000], wet: 0.1, wetF: 800, exhale: 0.15 } } },
      eggBurn: { pick: 'B', variants: { // [FIXED: R872 B]; fire burns a whole cluster: nothing hatches (R830)
        A: { name: 'Frying hiss', vol: 0.2, dur: 2.5, rush: 0.5, rushF: 900, hiss: 0.35, hissF: 3500, pops: 8, popF: [500, 1200], crackles: 18, crackF: [2500, 6000], steam: 0.2 },
        B: { name: 'Popping eggs', vol: 0.35, dur: 2.5, rush: 0.3, rushF: 900, hiss: 0.15, hissF: 4000, pops: 20, popF: [600, 1500], crackles: 10, crackF: [2500, 6000], steam: 0 },
        C: { name: 'Charring crackle', vol: 0.35, dur: 3, rush: 0.4, rushF: 700, hiss: 0.2, hissF: 3000, pops: 5, popF: [400, 900], crackles: 40, crackF: [2000, 5500], steam: 0.1 } } },
      eggTick: { pick: 'B', variants: { // [FIXED: R873 B]; the faint tick near a whole cluster, so you can find it by ear (plan; game.sound.tick turns it off)
        A: { name: 'Wet click', vol: 0.05, ticks: 1, gap: 0.1, tickF: [1800, 3200], wet: 0.6, wetF: 700, stretch: 0, stretchF: [900, 1500] },
        B: { name: 'Double tick', vol: 0.05, ticks: 2, gap: 0.09, tickF: [2600, 4400], wet: 0.2, wetF: 800, stretch: 0, stretchF: [900, 1500] },
        C: { name: 'Membrane stretch', vol: 0.07, ticks: 1, gap: 0.1, tickF: [2000, 3600], wet: 0.4, wetF: 650, stretch: 0.5, stretchF: [900, 1500] } } },
      dig: { pick: 'A', picks: { burrow: 'A', emerge: 'B' }, variants: { // R310: burrow A, emerge B              // Astropods burrowing away and emerging
        A: { name: 'Scratch and scrape', vol: 0.389, dur: 0.9, rate: 14, f: 2200, rumble: 0.4, scrape: 0.25, clank: 0.3 },
        B: { name: 'Heavy dig', vol: 0.48, dur: 1.1, rate: 8, f: 1300, rumble: 0.7, scrape: 0.15, clank: 0.4 } } }
    }
  },

  level: {
    wallThickness: 0.2,
    // 2026-11-24 (Laurent): coloured floor guide routes (map.guideRoutes, written by sketches/floor-plans/routes.js; Asclepius
    // only for now). They glow like the amber stripe and replace it in the spaces they run through; other corridors keep it.
    guideRoutes: {
      width: 0.12,           // m: each line's width (the amber stripe's) [CLAUDE]
      lane: 0.3,             // m: between the middles of lines sharing a corridor, side by side [CLAUDE]
      glow: 0.22,            // 0..1: the route colour scaled down as the line's glow (the amber stripe is about 0.18 of its colour) [CLAUDE]
      paint: 0x1c1c1c        // the line's base colour under the glow (the stripe's) [CLAUDE]
    },
    batchChunk: 300,        // roots (2026-11-23, CLAUDE): props are merged in chunks of about this many, cut where the room changes, so a floor's props never all exist unmerged at once (world.js flushProps; was one merge at the end: Chrome ran out of memory loading Asclepius)
    batchCell: 8,          // m (F0, 2026-11-18, CLAUDE): a merged prop outside every room (on a wall face) joins this grid square's batch (src/batch.js)
    // 2026-11-18 slanted walls (Ring Station): each is stopped by a row of small square solids, one every `step` m, `half` m
    // half-size, their room-side corners on the wall face (the gaps between corners are under 2 cm deep for the player) [CLAUDE]
    slantWall: { step: 0.2, half: 0.12 },
    // 2026-11-20 (The RIG's Crew Quarters, 3.2 m below the rest): a sunk room deeper than this (m) is a lower deck, not a
    // dip: its doors keep their own height from its floor (shallower ones stretch up to the normal top, R804), drawn walls
    // inside it, their doorways and the walls' lower panels start at its floor, and Roaches may use it when it is dry [CLAUDE]
    deepSink: 1.0,
    // 2026-11-18 (Laurent): the map the game opens with no ?map= in the address (a file in levels/maps/, no .json).
    // ?map=ship opens the cycle 1 ship (R336: kept playable). Only the game page uses it; the test pages keep the ship.
    defaultMap: 'test-map', // 2026-11-24 (Laurent, Registree file map-rules-2026-11-24): The RIG (was ring-station)
    // 2026-11-19 (Laurent: "Make the final version of each map, the most up to date, easier to pick from the map select,
    // perhaps with a different colour"): the up-to-date maps, shown first in the map selector, in finalColour, with a quick
    // button each under the list. The test copies (ring-cover-test, rig-office-test...) stay in the list below them.
    // file: the map's file in levels/maps/ (no .json); name: the label [CLAUDE: the names the maps carry in BluuPrints]
    finalMaps: [ // in this order (R888, Laurent 2026-11-19: The RIG first)
      { file: 'test-map', name: 'The RIG' },
      { file: 'asclepius', name: 'Asclepius' }, // 2026-11-24 (Laurent, Registree file map-rules-2026-11-24): now final
      { file: 'ring-station', name: 'Ring Station' }
    ],
    finalColour: '#6fd8c8', // [CLAUDE] a pale teal, apart from the menu amber and the red
    // 2026-11-26 (Laurent, R1550): map settings a world flag turns on (put over CONFIG.mapRules when the map loads, map-loader.js mapRules).
    // rig.pirates: set by Improvised Exterminator; The RIG then spawns Pirates, the normal mix.
    flagRules: [{ flag: 'rig.pirates', map: 'test-map', set: { 'pirates.enabled': true } }]
  },

  // ---- Walls, glass and wall doors from BluuPrints maps (2026-11-16, Laurent: walls that divide rooms or stand free,
  // full glass or arm-height windows that Ballistic weapons shoot through, a smaller door punched through a wall) ----
  // Sizes are [CLAUDE] defaults (decisions.md) except the sill (Laurent: 1.0 m). The map may set each one per wall.
  walls: {
    sill: 1.0,               // m: arm-height window, solid wall up to here, glass above [Laurent 2026-11-16]
    doorW: 1.2,              // m: a wall door's width when the map gives none (the ship's doors are 2.0)
    doorH: 2.1,              // m: its height (the ship's doors are 2.6)
    stairRise: 0.18,         // m per step of BluuPrints stairs (map-editor STAIR_RISE)
    rampStep: 0.06,          // m: a ramp is built as steps this high, too small to feel
    stepUp: 0.25,            // m: on stairs and ramps the player steps up this much without jumping (walls and props: no step-up)
    railH: 1.0,              // m: railing height
    railBar: 0.05            // m: railing bar thickness
  },
  glass: {
    throughFamilies: ['ballistic'], // [Laurent 2026-11-16] ammo families whose rounds shatter glass and go through; others stop at it (melee too)
    thickness: 0.06,         // m
    colour: 0x9fc7cf, opacity: 0.16, frameColour: 0x3a4146, // placeholder look [CLAUDE]
    breakNoise: 20,          // m: Astropods and Pirates hear a pane shatter this far (2026-11-25, Laurent: glass breaking heard 20 m away; was 18 [CLAUDE])
    shardPieces: 40,         // falling shards per pane (look only)
    shardLife: 0.9,          // s they fall before they settle
    floorGlass: { depth: 0.9, perMetre: 1 }, // broken glass left on the floor: a patch reaching this far out each side; one patch per metre of pane
    // Tinted glass (2026-11-19, Laurent: "a type of glass wall that is tinted black (still relatively see-through), and
    // bulletproof"): a BluuPrints wall type 'tinted', floor to ceiling. Every shot stops at it and it never breaks; sight
    // passes like plain glass. colour / opacity: the black tint [CLAUDE]; shine: a faint emissive so its face reads in the dark
    tinted: { colour: 0x07090a, opacity: 0.55, shine: 0x050708, frameColour: 0x24282b }
  },

  // Half-Life 2-ish grey-box palette (hex colours)
  palette: {
    background: 0x0b0e10,
    fog: 0x0b0e10,
    fogNear: 8,
    fogFar: 42,
    wall: 0x56656a,
    wallLower: 0x3a4447,
    trim: 0x9c7436,
    floor: 0x3a3833,
    floorCorridor: 0x2f3437,
    ceiling: 0x262c2f,
    doorFrame: 0x8a6a35,
    doorPanel: 0x6d7a7c,
    crate: 0x5b5a3e,
    metal: 0x4b5357,
    container: 0x7a6a4a,
    pipe: 0x4a4f4a,
    lightRoom: 0xd8c9a2,
    lightCorridor: 0x9fc4c0,
    lightAirlock: 0xd09a5a,
    ambient: 0x3a4248,
    statusClosed: 0xc0392b,
    statusMoving: 0xe0a020,
    statusOpen: 0x2ecc71
  },

  // Round 30 to 32 look (base textures, lights, flashlight, film grain). Used by the game (playtest
  // build 2) and the look test room (src/tools/look-room.html).
  look: {
    inGame: true,        // false = the old grey-box look in the game (textures, lamps, flashlight and grain off)
    textureSet: 'horror', // R132
    signBrightness: 0.55, // door signs glow at this share of full brightness in the dark
    stripeGlow: 0x2a1c06,  // corridor floor guide stripe glow (grey box: 0x6a4a10)
    texture: {
      size: 64,          // px per texture (crisp, nearest-pixel filtering) [R129]
      metres: 2,         // m of surface one texture covers (64 px / 2 m = 32 px per metre)
      seed: 7            // same seed = same grime
    },
    // 2026-11-23 (Laurent R1381 "do props next") [CLAUDE]: the in-game set's textures (doors, rooms without a Sector skin such as
    // airlocks, the grey-box crates, pipes and the old containers' boxes) are painted by src/skin-paint.js like the skins: ppm px a
    // metre, smooth. Each kind names the SkinPaint surface and painter (and its options, as in sectorSkins); off = the crisp set.
    realBase: { on: true, ppm: 128, fullBump: true, wear: 0.7, bumpScale: 0.045, // 128 px a metre, bump at full size: doors and crates are seen up close
      kinds: {
        wallPanel: { surface: 'wall', p: 'armour', w: 1, cuts: [1.05] },  // also the door leaves and frames (doors.js)
        floorPlate: { surface: 'floor', p: 'plate' },
        grating: { surface: 'floor', p: 'grating' },
        ceiling: { surface: 'ceiling', p: 'plates' },
        crate: { surface: 'wall', p: 'riveted', w: 0.667, cuts: [0.667, 1.333] } // crates, pipes, trims, the old container boxes
      } },
    // Round 31 texture variations (proposals, src/texture-variants.js). Each adds a bump map
    // (raised panels, rivets, dents) and a shine map (worn metal and wet stains catch the flashlight).
    textureVariants: {
      refined: { bumpScale: 0.025, shininess: 24, specular: 0x3a3a3a },
      scifi:   { bumpScale: 0.02,  shininess: 60, specular: 0x5c5c5c, emissive: 1 }, // emissive = small panel lights
      horror:  { bumpScale: 0.035, shininess: 40, specular: 0x4a4a4a }
    },
    // 2026-11-17 (Laurent, reference pictures 1 to 8): Sector skins = several textures per Sector, for variation between rooms
    // of the same Sector. Painted by src/sector-skins.js; preview in tools/sector-skins.html; test map ?map=sector-skins-test.
    // A room picks its skin in BluuPrints ("Texture" on the space). No pick: `auto` ('spread' = picked from the room's id,
    // 'first' = skin 1). Sectors not listed here (Bridge, Unassigned) and the cycle 1 ship keep the textureSet above.
    // Surfaces: wall, lower (the 1.1 m lower panel), trim (the rail on top of it), floor (rooms and corridors), ceiling.
    // Painters (p) and their options [all CLAUDE starting values, tweak freely]:
    //   wall / lower: panels {inset, band {c, y, h}, lights {c, a, kind: 'slit' | 'dots' | 'bar'}}, ribs {step, lights},
    //     louvres {frame}, tiles {grout, size, band}, planks {c2, w, frame} (unused: no wood in space), pilasters {col, lights}, hazard {stripe, dark}, bars {bar} (Brig)
    //   floor: plate {tread, line {c, kind: 'dash' | 'solid' | 'edge'}}, tread {line}, tiles {c2, grout, size}, planks {c2, w}, lino {line}, grating,
    //     carpet {c2, fleck, seam, size, ring {c, r, w}} (F1 office carpet tiles)
    //   ceiling: panels {light {c, a, shape: 'strip' | 'square' | 'ring' | 'bars' | 'caged'}}, pipes {pipe, light}, beams {beam, light},
    //     grid {bar, light {c, a, shape: 'panel' | 'square' | 'strip'}} (F1 dropped ceiling with light panels)
    //   wall / lower also: concrete {band} (F1 cast concrete panels)
    //   trim: trim {stripe}
    // wear 0..1 = grime, rust, drips and stains (the horror look). shine = glossy surfaces (tiles, lino, varnish).
    // 2026-11-19 (Laurent): the hangar wall the shuttle's nose faces is huge sealing bulkhead doors (src/bulkhead.js; which
    // wall: rules/hangar.js). One texture over the whole wall, 32 px per m. Colours and sizes [CLAUDE]; m unless said.
    bulkhead: {
      leaf: 0x5a605f, frame: 0x363b3d, rib: 0x6a706e, hazard: 0xb8922c, dark: 0x1c1e1f, // door leaves, frame posts and header, stiffener ribs, hazard paint and its black
      frameW: 0.7, header: 1.2, sill: 0.3,  // frame post width each side, header beam height, floor sill
      toothDepth: 0.3, toothPitch: 1.2,     // the toothed seam where the two leaves meet: how far the teeth reach each way, one tooth's height
      seamBand: 0.35, foot: 0.6,            // hazard stripes each side of the seam; the striped foot of the leaves
      stripePx: 10,                         // px: hazard stripe width
      panelCols: 2, panelRows: 3, ribH: 0.4, boltPx: 14, // raised panels per leaf, stiffener ribs between the panel rows (height), bolt spacing (px)
      wear: 0.55, bump: 1.4                 // grime, rust, drips (as the skins' wear); bump depth x the skins' bumpScale
    },
    sectorSkins: {
      on: true,
      auto: 'spread',
      // F0 / S1 of the furnishing plan (R694, 2026-11-18): a space's Room kind (BluuPrints) picks among the skins that list it
      // in `kinds` (still spread by the room id); a skin with no `kinds` suits any room; a Texture picked by hand wins.
      // Which skin suits which kind is a [CLAUDE] start, changed per skin below.
      roomKinds: [
        { id: 'bedroom', label: 'Bedroom' }, { id: 'kitchen', label: 'Kitchen' }, { id: 'living', label: 'Living room' },
        { id: 'office', label: 'Office' }, { id: 'meeting', label: 'Meeting room' }, { id: 'control', label: 'Control room' },
        { id: 'hangar', label: 'Hangar' }, { id: 'corridor', label: 'Corridor' }, { id: 'service', label: 'Service room' },
        { id: 'bathroom', label: 'Bathroom' } // 2026-11-23: showers, restrooms (the Showers skin)
      ],
      material: { bumpScale: 0.03, shininess: 40, specular: 0x4a4a4a, emissive: 1 },
      // 2026-11-17 (Laurent: "Yes, tint lamps"): ceiling and wall lamps in a Sector take its light colour (rooms and corridors;
      // airlocks keep theirs). A skin's own `lamp` wins over its Sector's. Colours are CLAUDE starting values from the pictures.
      // Strong colours light grey walls less than white does: raise CONFIG.look.lights intensities if a Sector reads too dark.
      lamps: {
        on: true,
        sectors: {
          admin: 0xd6d48e,       // sickly yellow-green (image 6)
          security: 0x9cc0ff,    // cool blue (image 1)
          storage: 0xffaa64,     // orange (image 2)
          medical: 0xe0f6ff,     // cold white with a cyan tint (image 3)
          engineering: 0xff5a42, // red (image 4)
          common: 0xf0f2f0,      // white (image 5)
          residential: 0xffd49a  // warm (images 7 and 8)
        }
      },
      // 2026-11-23 (Laurent: "more believable and less minecraft/roblox", Sectors distinct, variations kept, the shower and kitchen
      // textures kept) [CLAUDE numbers]: src/skin-paint.js paints every skin at ppm px a metre with smooth filtering (R129's crisp
      // pixels now only on props and the non-skin textures); one texture covers span [wide, high] m (lower = the 1.1 m lower panel,
      // so its painting fits it exactly). style 'pixel' = the 2026-11-17 painters (they need the old skin data, kept in
      // history/sector-skins-config-pixel-2026-11-23.js). bumpScale: bump depth for these textures.
      // Each Sector has its own material language (the painters below); the skins of a Sector are variations inside it:
      //   Admin: painted wall board, perforated acoustic panels, cast concrete; carpet tiles; dropped acoustic-tile ceiling
      //   Security: powder-coated armour plate (hex bolts, recessed coloured inset), stiffener ribs, columns; checker plate floor
      //   Storage: riveted hull sheet, corrugated sheet, rub-rail lower panels; painted grit deck with tyre marks; pipes, trusses
      //   Medical: gloss composite panels with hairline joints, glazed tiles; sheet vinyl with a fleck; flush ceiling plates
      //   Engineering: dark plate with pipe runs and conduits, hazard paint, vent louvres; checker plate, grating; service ceilings
      //   Common: rounded modular panels with deep joints, a white stripe; studded rubber, big tiles, sheet rubber
      //   Residential: channel-quilted leatherette, woven fabric panels; rubber and carpet; kitchens tiled (room skins)
      cache: true, // 2026-11-26 load time (Laurent: "Yes, keep them"): painted skins are kept in the browser (IndexedDB, about 65 MB) and reused next load while skin-paint.js, sector-skins.js and the skin's settings are unchanged (skin-cache.js); false = paint every load. ?noskincache in the address skips it once
      cacheWaitMs: 4000, // the longest the game waits for the kept skins before starting without them (ms)
      cacheSaveDelayMs: 1500, // new paintings are saved this long after the first one, a few at a time when the page is idle (ms); a page closed before that saves nothing (the next load paints again)
      paint: { style: 'real', ppm: 64, anisotropy: 8, bumpScale: 0.045,
        span: { wall: [4, 4], lower: [4, 1.1], trim: [2, 0.25], floor: [4, 4], ceiling: [4, 4] } },
      // Painters (p) and their options (m unless said; colours are hex):
      //   wall / lower: board {w, cuts, band {c, at, h}, kick, kickH}, acoustic {frame, w}, concrete {w, band}, armour {w, cuts, inset,
      //     lights {c, a, kind: 'slit' | 'dots' | 'bar'}, band, pipes [{at, d, c, clamp}], checker}, stiffeners {step, lights, band, pipes},
      //     columns {col, every, colW, infill: 'plates' | 'corrugated' | 'modular', lights, band, pipes}, bars {bar} (Brig),
      //     riveted {w, cuts, lights}, corrugated {pitch, profile: 'box' | 'sine', cuts (laps), lights}, bumper {rail} (lower),
      //     seamless {w, cuts, band, lights}, tiles {size | w + h, grout, c2, bond, band, matt}, modular {w, cuts, band, lights},
      //     fluted {step, kick}, hazard {stripe, dark, sw}, louvres {frame}, quilted {frame, step, w}, fabric {frame, w}
      //   floor: carpet {c2, fleck, seam, size, ring {c, r, w}, line}, checker {line}, plate {line}, deck {line}, grating,
      //     vinyl {fleck, seam, mat: 'vinyl' | 'rubber', line}, tiles {size, c2, grout, bond}, studs {pitch, r, line}
      //     line {c, kind: 'dash' | 'solid' | 'edge'} = worn painted floor lines
      //   ceiling: grid {bar, light {c, a, shape: 'panel' | 'square' | 'strip'}}, plates {w, mat, vents, light}, pipes {pipe, light},
      //     trusses {beam, pipe, light}; light shapes for plates / pipes / trusses: strip, square, panel, ring, bars, caged
      //   trim: {c, stripe}. Any surface: mat (paint, powder, steel, sheet, gloss, ceramic, concrete, carpet, fabric, leather, rubber,
      //     vinyl, acoustic) to change how it takes light and wear (SkinPaint.MAT).
      // A skin: wear 0..1 (grime, chips, rust, stains), shine (glossier), lamp, kinds (Room kinds it suits), only (a room skin: only
      // rooms of its kinds get it, never the auto pick), wet (mould and limescale), rust (extra rust).
      // byName: a room with no Room kind whose name matches (and does not match `not`) takes that kind (so Asclepius' "Showers", "Kitchenette" get the room
      // skins in any Sector) [CLAUDE]. alias: an old skin id written in map files -> its new skin, for carved cells (bathroom-pass.js
      // wrote 'common-1', the Showers' skin before 2026-11-23).
      byName: [
        { kind: 'bathroom', match: 'shower|restroom|bathroom|toilet|lavator|washroom|latrine' },
        { kind: 'kitchen', match: 'kitchen|galley|pantry', not: 'office' } // R1379: "Kitchen Office" is a regular office
      ],
      alias: { 'common-1': 'showers-1' },
      sectors: {
        admin: [ // image 6: greens, yellows and beiges. Painted board, acoustic panels, concrete; carpet; acoustic-tile ceiling
          { id: 'admin-1', name: 'Beige wall board', kinds: ['office', 'meeting', 'corridor'], wear: 0.6,
            wall: { p: 'board', c: 0x8a8264, band: { c: 0x9c8a40, at: 2.05, h: 0.07 } }, lower: { p: 'board', c: 0x4e5a3a, w: 1, kick: 0x2a2a22 }, trim: { c: 0x9a8436 },
            floor: { p: 'carpet', c: 0x57563f, c2: 0x4c4b37, fleck: 0x8a8264 }, ceiling: { p: 'grid', c: 0x76725c, bar: 0x8e8a70, light: { c: 0xd8d090, a: 0.35, shape: 'square' } } },
          { id: 'admin-2', name: 'Green acoustic panels', kinds: ['office', 'control', 'corridor'], wear: 0.65,
            wall: { p: 'acoustic', c: 0x5a6444, frame: 0x8a8264, cuts: [2.5] }, lower: { p: 'board', c: 0x7a7458, w: 1, kick: 0x2e2e26 }, trim: { c: 0x4e5a3a },
            floor: { p: 'carpet', c: 0x4a5440, c2: 0x414a38, fleck: 0x6e6a50 }, ceiling: { p: 'grid', c: 0x666e56, bar: 0x8a8264, light: { c: 0xb8d890, a: 0.3, shape: 'strip' } } },
          { id: 'admin-3', name: 'Yellow office', kinds: ['office', 'meeting'], wear: 0.55,
            wall: { p: 'board', c: 0x9a8a46, band: { c: 0x8a8264, at: 2.2, h: 0.12 } }, lower: { p: 'fluted', c: 0x46503a, kick: 0x26281e }, trim: { c: 0x8a8264 },
            floor: { p: 'carpet', c: 0x46503a, c2: 0x3f4834 }, ceiling: { p: 'grid', c: 0x78745c, bar: 0x8e8a70, light: { c: 0xe0d8a0, a: 0.3, shape: 'panel' } } }, // R700 B: no ring in the carpet
          // F1 (R696, R698): the grey-teal Admin skin, A Grey-teal concrete
          { id: 'admin-4', name: 'Grey-teal concrete', kinds: ['office', 'meeting', 'control', 'corridor'], lamp: 0xe6eee8, wear: 0.6,
            wall: { p: 'concrete', c: 0x7c807c, band: { c: 0x2f7472, at: 2.5, h: 0.1 } }, lower: { p: 'board', c: 0x2c6260, w: 1.333, kick: 0x1e2224 }, trim: { c: 0x9aa09c },
            floor: { p: 'carpet', c: 0x4a5052, c2: 0x42484a, fleck: 0x2f7472 }, ceiling: { p: 'grid', c: 0x7e8280, bar: 0xa4a8a4, light: { c: 0xe8f2f0, a: 0.4, shape: 'panel' } } }
        ],
        security: [ // image 1: grey with orange panels and blue lights. Powder-coated armour plate, hex bolts; checker plate
          { id: 'security-1', name: 'Orange armour plates', wear: 0.45,
            wall: { p: 'armour', c: 0x5d6260, inset: 0xb8742c, lights: { c: 0x6aa8ff, a: 0.6, kind: 'slit' } }, lower: { p: 'armour', c: 0x44494a, w: 1 }, trim: { c: 0xb8742c },
            floor: { p: 'checker', c: 0x585c5c, line: { c: 0xb8742c, kind: 'edge' } }, ceiling: { p: 'plates', c: 0x3c4142, light: { c: 0x7ab4ff, a: 0.55, shape: 'strip' } } },
          { id: 'security-2', name: 'Gun-metal stiffeners', wear: 0.5,
            wall: { p: 'stiffeners', c: 0x4c5152, step: 0.5, lights: { c: 0x6aa8ff, a: 0.5, kind: 'bar' } }, lower: { p: 'armour', c: 0xa86a2a, w: 1 }, trim: { c: 0x5d6260 },
            floor: { p: 'checker', c: 0x4a4e4e, line: { c: 0x6aa8ff, kind: 'solid' } }, ceiling: { p: 'plates', c: 0x7a5228, light: { c: 0x7ab4ff, a: 0.5, shape: 'ring' } } },
          { id: 'security-3', name: 'Status bulkhead', lamp: 0xffa860, /* orange status lights */ wear: 0.4,
            wall: { p: 'columns', c: 0x565b5a, col: 0x6e7270, lights: { c: 0xff8a2a, a: 0.45, kind: 'dots' } }, lower: { p: 'armour', c: 0x44494a, w: 1, band: { c: 0xb8742c, at: 0.9, h: 0.08 } }, trim: { c: 0x2e3234 },
            floor: { p: 'plate', c: 0x505454, line: { c: 0xb8742c, kind: 'dash' } }, ceiling: { p: 'plates', c: 0x3c4142, light: { c: 0x7ab4ff, a: 0.5, shape: 'bars' } } },
          // The Brig (Laurent 2026-11-17: "a variation of the Military Sector for the Brig"; Security since 2026-11-23): cell bars, caged lamps
          { id: 'security-brig-1', name: 'Brig cells', lamp: 0xc8dcff, wear: 0.55,
            wall: { p: 'bars', c: 0x5d6260, bar: 0x8a8e8c }, lower: { p: 'armour', c: 0x44494a, w: 1, band: { c: 0xb8742c, at: 0.9, h: 0.08 } }, trim: { c: 0xb8742c },
            floor: { p: 'plate', c: 0x505454, line: { c: 0xb8742c, kind: 'edge' } }, ceiling: { p: 'plates', c: 0x3c4142, light: { c: 0xc8dcff, a: 0.55, shape: 'caged' } } },
          { id: 'security-brig-2', name: 'Brig block', lamp: 0xb0ccff, wear: 0.6,
            wall: { p: 'armour', c: 0x565b5a, inset: 0x3c4042, band: { c: 0xb8742c, at: 3.0, h: 0.06 }, lights: { c: 0xff8a2a, a: 0.5, kind: 'dots' } }, lower: { p: 'fluted', c: 0x44494a, step: 0.1, kick: 0x2a2c2c }, trim: { c: 0x2e3234 },
            floor: { p: 'checker', c: 0x4e5252, line: { c: 0xb8742c, kind: 'dash' } }, ceiling: { p: 'plates', c: 0x3a3f40, light: { c: 0x7ab4ff, a: 0.5, shape: 'caged' } } }
        ],
        storage: [ // image 2: orange and brownish, industrial. Riveted and corrugated sheet, rub rails; grit deck; pipes and trusses
          { id: 'storage-1', name: 'Riveted hull sheets', wear: 0.85,
            wall: { p: 'riveted', c: 0x5e4630, lights: { c: 0xff7a1e, a: 0.45, kind: 'dots' } }, lower: { p: 'bumper', c: 0x4a3626, rail: 0x8a5a2a }, trim: { c: 0x8a5a2a },
            floor: { p: 'deck', c: 0x4a3e32, line: { c: 0xb89030, kind: 'edge' } }, ceiling: { p: 'pipes', c: 0x2e2620, pipe: 0x5a4430, light: { c: 0xffb070, a: 0.3, shape: 'strip' } } },
          { id: 'storage-2', name: 'Corrugated', wear: 0.8,
            wall: { p: 'corrugated', c: 0x6e4a2a, pitch: 0.15 }, lower: { p: 'bumper', c: 0x4a3a2c, rail: 0x6e5a3a, profile: 'sine', pitch: 0.08 }, trim: { c: 0x5a4430 },
            floor: { p: 'deck', c: 0x4e4236, line: { c: 0xb89030, kind: 'dash' } }, ceiling: { p: 'pipes', c: 0x2a2420, pipe: 0x7a4a24 } },
          { id: 'storage-3', name: 'Cargo bay', wear: 0.9,
            wall: { p: 'columns', c: 0x4a3a2c, col: 0x6a4c30, infill: 'corrugated', pitch: 0.2, profile: 'sine', lights: { c: 0xff7a1e, a: 0.5, kind: 'slit' } }, lower: { p: 'bumper', c: 0x5e3e22, rail: 0x8a6a3a }, trim: { c: 0x6a4c30 },
            floor: { p: 'grating', c: 0x5a4a3a }, ceiling: { p: 'trusses', c: 0x2e2620, beam: 0x5a4430, light: { c: 0xffa050, a: 0.35, shape: 'square' } } }
        ],
        medical: [ // image 3: white and cyan. Gloss composite panels, glazed tiles; sheet vinyl; flush ceilings. Little wear
          { id: 'medical-1', name: 'White panels, cyan band', wear: 0.3, shine: true,
            wall: { p: 'seamless', c: 0xc4cbca, band: { c: 0x3a9ea8, at: 1.5, h: 0.18 } }, lower: { p: 'seamless', c: 0xb0b8b8 }, trim: { c: 0x3a9ea8 },
            floor: { p: 'vinyl', c: 0xa8b0b0, fleck: 0x7e8a8a, line: { c: 0xb89a30 } }, ceiling: { p: 'plates', c: 0xc0c6c6, mat: 'gloss', w: 1.333, light: { c: 0xe8f6ff, a: 0.5, shape: 'square' } } },
          { id: 'medical-2', name: 'Clean tiles', wear: 0.35, shine: true,
            wall: { p: 'tiles', c: 0xc8cecc, grout: 0x8e9696, size: 0.15, band: { c: 0x48aab4, at: 1.5, h: 0.3 } }, lower: { p: 'tiles', c: 0x6cb4bc, grout: 0x3e7a80, size: 0.15 }, trim: { c: 0xc8cecc },
            floor: { p: 'tiles', c: 0xa4b8ba, c2: 0x94a8aa, grout: 0x6a7878, size: 0.5 }, ceiling: { p: 'plates', c: 0xbcc4c4, mat: 'gloss', w: 1.333, light: { c: 0xe0faff, a: 0.45, shape: 'strip' } } },
          { id: 'medical-3', name: 'Surgery cyan', wear: 0.3, shine: true,
            wall: { p: 'seamless', c: 0x86aeb2, lights: { c: 0x9ef0ff, a: 0.35, kind: 'bar' } }, lower: { p: 'seamless', c: 0xc4cbca }, trim: { c: 0xe0e4e2 },
            floor: { p: 'tiles', c: 0xc4c8c6, grout: 0x7e8a8a, size: 0.3 }, ceiling: { p: 'plates', c: 0xb4c4c6, mat: 'gloss', w: 1.333, light: { c: 0x9ef0ff, a: 0.5, shape: 'ring' } } }
        ],
        engineering: [ // image 4: dark grey, yellow striped lines, red lights. Dark plate with pipe runs; checker plate, grating
          { id: 'engineering-1', name: 'Hazard plates', wear: 0.75,
            wall: { p: 'armour', c: 0x3c3f42, band: { c: 0xc8a020, at: 2.45, h: 0.08 }, lights: { c: 0xff2a20, a: 0.6, kind: 'slit' }, pipes: [{ at: 3.05, d: 0.16, c: 0x4a4c4e }, { at: 3.3, d: 0.08, c: 0x6a5a2a }] },
            lower: { p: 'armour', c: 0x303336, w: 1 }, trim: { c: 0xc8a020, stripe: true },
            floor: { p: 'plate', c: 0x3a3c3e, line: { c: 0xc8a020, kind: 'dash' } }, ceiling: { p: 'pipes', c: 0x222426, pipe: 0x3c3f42, light: { c: 0xff3a2a, a: 0.4, shape: 'square' } } },
          { id: 'engineering-2', name: 'Chevron', wear: 0.8,
            wall: { p: 'stiffeners', c: 0x34373a, step: 0.5, lights: { c: 0xff2a20, a: 0.5, kind: 'dots' }, pipes: [{ at: 2.0, d: 0.06, c: 0x2a2c2e, clamp: 0.5 }, { at: 2.1, d: 0.06, c: 0x5a2a22, clamp: 0.5 }] },
            lower: { p: 'hazard', c: 0x34373a, stripe: 0xc8a020, dark: 0x16181a }, trim: { c: 0x2a2c2e },
            floor: { p: 'checker', c: 0x3e4042, line: { c: 0xc8a020, kind: 'edge' } }, ceiling: { p: 'plates', c: 0x26292b, vents: true, light: { c: 0xff3a2a, a: 0.35, shape: 'bars' } } },
          { id: 'engineering-3', name: 'Machinery', wear: 0.85,
            wall: { p: 'columns', c: 0x2e3134, col: 0x44474a, lights: { c: 0xff2a20, a: 0.55, kind: 'slit' }, pipes: [{ at: 2.9, d: 0.22, c: 0x4a4c4e }, { at: 1.55, d: 0.1, c: 0x3a3c3e }] },
            lower: { p: 'louvres', c: 0x34373a, frame: 0x44474a }, trim: { c: 0xc8a020, stripe: true },
            floor: { p: 'grating', c: 0x4a4c4e }, ceiling: { p: 'pipes', c: 0x1e2022, pipe: 0x4a4c4e } }
        ],
        common: [ // image 5: dark grey and white. Rounded modular panels, a white stripe; studded rubber, big tiles, sheet rubber
          { id: 'common-1', name: 'Grey and white modules', kinds: ['corridor', 'service', 'hangar'], wear: 0.5,
            wall: { p: 'modular', c: 0x4a5052, band: { c: 0xb4b9b6, at: 1.45, h: 0.05 } }, lower: { p: 'modular', c: 0x3e4446 }, trim: { c: 0xb4b9b6 },
            floor: { p: 'studs', c: 0xa4aaa8 }, ceiling: { p: 'plates', c: 0x3a4042, light: { c: 0xf0f4f4, a: 0.5, shape: 'bars' } } },
          { id: 'common-2', name: 'Pillars', kinds: ['hangar', 'corridor'], wear: 0.55,
            wall: { p: 'columns', c: 0x464c4e, col: 0x5a6062, infill: 'modular' }, lower: { p: 'modular', c: 0x9ea4a2 }, trim: { c: 0x3a4042 },
            floor: { p: 'tiles', c: 0xa8aeac, c2: 0x9ca2a0, grout: 0x5a6060, size: 1 }, ceiling: { p: 'plates', c: 0x9ea4a2, light: { c: 0xf0f4f4, a: 0.45, shape: 'square' } } },
          { id: 'common-3', name: 'White band', kinds: ['corridor', 'service'], wear: 0.5,
            wall: { p: 'modular', c: 0x40464a, band: { c: 0xb4b9b6, at: 1.7, h: 0.25 } }, lower: { p: 'fluted', c: 0x363c3e, kick: 0x222628 }, trim: { c: 0xb4b9b6 },
            floor: { p: 'vinyl', c: 0x9ca2a0, mat: 'rubber', line: { c: 0x3a4042 } }, ceiling: { p: 'plates', c: 0x363c3e, light: { c: 0xf0f4f4, a: 0.5, shape: 'strip' } } },
          // 2026-11-23: the Showers' own skin (was common-1 before; carved public bathrooms still name common-1, see alias): white
          // glazed tiles, a dark grey tiled lower band, dark mosaic floor, mould in the grout. A room skin: bathrooms only.
          { id: 'showers-1', name: 'Showers', kinds: ['bathroom'], only: true, wet: true, shine: true, wear: 0.6,
            wall: { p: 'tiles', c: 0xc4c6c2, grout: 0x6a6e6c, size: 0.15 }, lower: { p: 'tiles', c: 0x4a5052, grout: 0x2a2e30, size: 0.15 }, trim: { c: 0xb4b9b6 },
            floor: { p: 'tiles', c: 0x5a6062, c2: 0x50585a, grout: 0x2a2e30, size: 0.05 }, ceiling: { p: 'plates', c: 0x3a4042, mat: 'gloss', light: { c: 0xf0f4f4, a: 0.5, shape: 'bars' } } }
        ],
        residential: [ // image 7 (kitchen); image 8's dark brown, no wood (Laurent 2026-11-17). Quilted and fabric panels; kitchens tiled
          { id: 'residential-1', name: 'Kitchen tiles', kinds: ['kitchen'], only: true, lamp: 0xf2e8b8, /* kitchen strip lights, paler */ wear: 0.7, shine: true,
            wall: { p: 'tiles', c: 0xb8b4a4, grout: 0x6e6a5e, size: 0.25 }, lower: { p: 'tiles', c: 0xa8a494, grout: 0x625e52, size: 0.25 }, trim: { c: 0x7a7e7c },
            floor: { p: 'tiles', c: 0x6e6a5c, c2: 0x5a564a, grout: 0x34322c, size: 0.125 }, ceiling: { p: 'plates', c: 0x2e2a24, light: { c: 0xf0e6b0, a: 0.4, shape: 'bars' } } },
          { id: 'residential-2', name: 'Brown quilted panels', kinds: ['bedroom', 'living'], wear: 0.5, shine: true,
            wall: { p: 'quilted', c: 0x3e2c1e, frame: 0x6a5234 }, lower: { p: 'fabric', c: 0x2e2018, frame: 0x1e1814 }, trim: { c: 0x6a5234 },
            floor: { p: 'vinyl', c: 0x3a2a1e, mat: 'rubber', fleck: 0x4a3828 }, ceiling: { p: 'plates', c: 0x221c18, w: 1.333, light: { c: 0xf0f0e8, a: 0.4, shape: 'strip' } } },
          { id: 'residential-3', name: 'Brown fabric panels', kinds: ['bedroom', 'living', 'corridor'], wear: 0.55, shine: true,
            wall: { p: 'fabric', c: 0x46382a, frame: 0x2a2622 }, lower: { p: 'board', c: 0x3a2c20, w: 1, kick: 0x1e1a16 }, trim: { c: 0x2a2622 },
            floor: { p: 'carpet', c: 0x4a3a2c, c2: 0x3e3024, size: 0.5 }, ceiling: { p: 'plates', c: 0x2a2420, w: 1.333, light: { c: 0xffd890, a: 0.35, shape: 'square' } } },
          { id: 'residential-4', name: 'Tiled kitchen, brown floor', kinds: ['kitchen'], only: true, wear: 0.65, shine: true,
            wall: { p: 'tiles', c: 0xaaa696, grout: 0x5e5a50, w: 0.3, h: 0.15, bond: 0.5 }, lower: { p: 'board', c: 0x5a564e, w: 1, kick: 0x2a2824 }, trim: { c: 0x8a8e8c },
            floor: { p: 'tiles', c: 0x3e2c1e, c2: 0x34261a, grout: 0x1e1610, size: 0.25 }, ceiling: { p: 'pipes', c: 0x2a2620, pipe: 0x4a4440, light: { c: 0xf0e6b0, a: 0.35, shape: 'strip' } } }
        ]
      }
    },
    // 2026-11-14 [R356]: near-pure black unlit areas (was ambientIntensity 0.55, hemiIntensity 0.12) and an always-on fog about 15 m deep
    // (was fogNear 6, fogFar 38): "an oppressing blanket of darkness"
    ambient: 0x1a2024,   // unlit areas (R127: faint shapes; R356: near-pure black)
    ambientIntensity: 0.05,
    hemiSky: 0x48545a, hemiGround: 0x1c1814, hemiIntensity: 0.02,
    fog: 0x040506, fogNear: 3, fogFar: 15,
    // 2026-11-18 drawing cost [CLAUDE]: the camera draws only up to the fog's far end plus this many m (past it everything is
    // fog colour anyway). It follows the fog, so a + Range flashlight still sees farther. Was a fixed 120 m: Ring Station's big
    // rooms drew up to 3,134 objects a frame, about 140 to 430 with this.
    viewPastFog: 3,
    // F0 of the furnishing plan (2026-11-18) [CLAUDE]: map props and wall fixtures are merged into one mesh per room and
    // material when the world is built (src/batch.js), so furnished rooms stay cheap to draw. Address ?batch=0 turns it off
    // (to compare); DTO.batch() reports how many meshes went in and came out.
    batch: { props: true },
    // Room culling (2026-11-19, room-culling-build-plan.md, R793) [CLAUDE]: rules/visibility.js walks from the camera's room
    // through the openings it can see through; C2 skips drawing the rooms it never reaches.
    //   nearPortal: m: an opening closer than this to the camera counts over the whole screen (standing in a doorway)
    //   margin: 1 = also draw the rooms one open door or doorway past each reached room (guard against pop-in), 0 = off.
    //     C2 (2026-11-19): 0. The walk runs every frame before drawing, from the camera as drawn, with doors open from their
    //     first moment, so nothing lags behind; the margin added 3 to 5 rooms and up to 400 draw calls to busy views, and the
    //     picture comparison showed no difference without it (room-culling C2 session log)
    //   maxSteps: openings looked at in one walk before it gives up and everything is drawn (never reached on Ring Station)
    //   budgetMs: the walk's time budget a frame (the C1 test checks it on Ring Station)
    //   C2 (src/cull.js; ?cull=0 or the debug panel's Drawing group turns it off to compare):
    //   maxRooms: a thing whose box overlaps more rooms than this is always drawn (a floor's merged walls span them all)
    //   pad: m added around a moving thing (creature, thrown item) when its rooms are looked up from where it stands
    //   remeasure: moving things whose size is measured again each frame, in turn (a creature that stretches out)
    //   bonePad: m added around a boned creature's bones (Centipedes, hatchlings, Moths, Roaches) when its rooms are looked
    //     up from its bones each frame (2026-11-20: their models stay at the map's origin and the bones carry the parts, so
    //     their box said rooms s5/s7 on The RIG and they were never drawn anywhere else); legs and wings reach past the bones
    cull: { nearPortal: 0.6, margin: 0, maxSteps: 5000, budgetMs: 0.3, maxRooms: 4, pad: 1, remeasure: 2, bonePad: 0.5,
      tube: true,   // C4 [CLAUDE]: from above, a shaft's floor hole alone reaches the room below (its tube shows past the rim); false: both holes must line up (misses the tube)
      fast: true }, // 2026-11-24 performance part 5 [CLAUDE]: the room cull's quicker hide list (cull.js applyFast); false = the code before, to compare
    warmCreatures: true, // 2026-11-24 performance [CLAUDE]: one of each creature model (Astropod skin bands, Mangler, Moth, Centipede) joins the run start's warm-up (game.js creatureProbes); false = none
    warmShadows: true, // 2026-11-24 performance [CLAUDE]: on a run's first frame, one extra draw with the flashlight's shadow forced on and one shadow caster of each kind (look.js warmShadowNow), so the first switch-on builds no shadow shader; false = as before
    warmFirstDraw: true, // 2026-11-26 performance part 9 [CLAUDE]: on a run's first frame, after warmShadows, one main-view draw (no clipping plane, flashlight shadow on) of one object per shader not yet drawn (look.js drawOnce): this Mac's graphics layer finishes a shader on its first real draw, and the first switch-on drew about 40 for the first time (130 ms on The RIG); false = as before
    skipDarkLights: true, // 2026-11-25 performance [CLAUDE]: each pixel skips the lighting maths of a light that adds nothing there (out of range, outside its cone, or at zero like the idle flash and fire lights); same picture, frame 25-36 ms -> 4-8 ms on Asclepius (look.js top). false = three.js as shipped
    shareFolds: true, // 2026-11-26 load time [CLAUDE]: doors and containers of one shape share their merged (folded) geometry instead of each sending its own copy to the graphics card (batch.js share; bit-identical arrays only, same picture). false = one copy each, as before
    parallelShaders: true, // 2026-11-26 load time [CLAUDE]: shaders are built side by side (KHR_parallel_shader_compile; three.js patched by tools/patch-three.js to ask for each result on first use) and the warm-up starts every variant's shaders before its one full draw (look.js warmUp); same shaders and pixels. false = the warm-up order as before (the patched three.js stays)
    warmWeapon: true, // 2026-11-24 performance [CLAUDE]: the warm-up also builds the hands' and gun's shaders for the weapon pass, per flashlight state (look.js compileWeaponLayer); false = as before
    lights: {
      standH: 1.3,          // 2026-11-23: m above the floor of the light a floorLamp prop gets by itself, on any map (the HUB, Asclepius; map-loader.js lampsOnProps) [CLAUDE]
      offChance: 0.25,      // each ceiling / wall light rolls this at run start [R125]
      faultyChance: 0.3,    // of the lights that are on, this share crackle [R126]
      neverOffKinds: ['airlock'],
      // Wall lamp placement in the level (R135): rooms 1 per long wall, corridors longer than this get 1
      wallCorridorMin: 8,          // m
      grid: { step: 10, minArea: 650 }, // 2026-11-22 (R1164): maps with rules.lampGrid (Asclepius): a ceiling lamp about every step m in rooms of minArea m2 or more [CLAUDE]
      wallTry: [0.5, 0.35, 0.65, 0.25, 0.75, 0.15, 0.85], // spots tried along a wall, in order
      wallDoorGap: 1.5,            // m kept clear beside a door
      wallLeakReach: 3.5,          // m behind the wall that must be free of other spaces (light past this is near black)
      // Real lights in the game: the nearest lit lamps get these; the rest show only their glowing fixture
      poolCeiling: 8,
      poolWall: 6,
      ceiling: {            // hard pool of light straight down [R128 a]
        intensity: 4.6, angle: 0.7, penumbra: 0.22, decay: 2, extraRange: 5
      },
      wall: {               // small wall lamp, short reach
        intensity: 1.3, distance: 5.5, decay: 2, height: 2.3
      },
      crackle: {            // faulty light behaviour
        calmMin: 0.6, calmMax: 5,  // s of steady light between fits
        fitMin: 0.15, fitMax: 1.2, // s a fit of flickering lasts
        dimLevel: 0.15,            // brightness during a dropout (0 = black)
        stepMin: 0.03, stepMax: 0.12 // s per flicker step
      },
      // 2026-11-28 (Laurent: "Player should be able to shoot lights to create dark areas where pirates have a harder time spotting the player"):
      // a round of yours through a lamp (its fixture and glowing face) breaks it: dark for the rest of the raid, so Pirates see you there
      // only as CONFIG.pirates.detect lightMin / lightFull allow. Look.shootLamps, game.js lampShot. Raids only (not the HUB range). [CLAUDE: numbers]
      shot: {
        on: true,
        pad: 0.05,         // m the hit box is grown on every side, so a round that grazes the fixture counts
        pierce: true,      // a round breaks every lamp on its line up to where it stops (false: the first one only)
        noise: 20,         // m: Astropods and Pirates hear it shatter this far (Laurent's glass rule, CONFIG.glass.breakNoise)
        sound: 'item',     // Sfx.shatter kind: 'item' = the small fragile item glass break [placeholder: Laurent picks by ear]
        soundRange: 30,    // m the shatter is heard by you
        sparks: true       // a spark burst where the round hit it (BulletFX, silent)
      }
    },
    flashlight: {           // [R123 T / LB, R128 b c]
      key: 'KeyT', padButton: 4, // 4 = LB
      startOn: false,
      intensity: 1.9, distance: 24, decay: 1.4,
      angle: 0.13, penumbra: 1.0, // rad half-angle; small penumbra = hard edge, 1 = fades all the way from the centre. 2026-11-14 [R356, look test C]: was 0.3. Pirates use this too (the Pirate flashlight is the same as the player's)
      // 2026-11-16 (Laurent: "soften the edges of each flashlight's radius, like a soft glow"): was penumbra 0.12. glow widens only the
      // drawn light (angle x glow) so the soft fade spreads past the old edge and the spot stays about the old size. Pirate beam checks
      // (rules/pirate-light.js) still use angle, so gameplay is unchanged [CLAUDE]
      glow: 2.2,
      offset: [-0.24, -0.16, -0.1], // m from the eye (left, down): shadows show; left keeps it off the gun model
      shadows: true, shadowMapSize: 1024, shadowBias: -0.0008,
      colour: 0xfff1d8,
      // Battery (Feedback Round 01): R325 drains only while on (2026-11-25, Laurent: 15 min per full battery, was 12% a minute); R326 at 10% or less it dims and flickers
      // now and then, out at 0%; R328 no HUD, every run starts full. R327: recharged with the Batteries loot item (how: open).
      // lowDim / emptyDim: brightness at 10% and near 0% [CLAUDE]; flickerGap / flickerTime: s between flickers / per flicker [CLAUDE];
      // flickerRate: on-off cycles per s in a flicker; flickerLow: brightness in the off part of a flicker [CLAUDE]
      // R330, R331: a Batteries item is used like a med (double-click / double tap A in the grid, or hold it and fire):
      // it is used up and the flashlight is full again. item: the loot id; useTime: s, like a med's use time [CLAUDE]
      battery: { item: 'batteries', useTime: 2.0, drainPerMin: 1 / 15 /* 2026-11-25 (Laurent): a full battery lasts 15 min switched on (was 0.12, about 8.3 min) */, lowAt: 0.10, lowDim: 0.5, emptyDim: 0.2, flickerGap: [1.5, 5], flickerTime: [0.15, 0.5], flickerRate: 12, flickerLow: 0.08 }
    },
    grain: {                // [R128 f]
      on: true, amount: 0.09, lift: 0.012 // lift = grain visible in the black
    }
  },

  // 2026-11-16 (Laurent, R369): flashlights are items worn in an equipment slot (Flashlight category, CONFIG.loot.items.light).
  // T / LB works only with one equipped. Each light keeps its own battery charge (R369c). range / width multiply the base beam
  // (CONFIG.look.flashlight distance / angle): + = 1.3, ++ = 1.6 [FIXED: R369b, placeholders to tune]. nightVision: no beam,
  // a grey-white view instead (R369a). Battery drain and the Batteries refill are the same for every light.
  // ---- 2026-11-16 (Laurent, R410 to R416, brief v0.91): Armour, worn in the ARMOUR equipment slot ----
  // Each armour gives a layer of extra HP (drawn after the health bars in its own colour) and an Armour Level [FIXED: R412 b].
  // The layer is used up before your health; meds do not heal it [FIXED: R413 b]. Every hit goes through the med extra bars
  // (Epic meds) first, then this layer, then your health [CLAUDE]. Each armour item keeps its own health (it.armour, 0..1 of
  // full), shown in the inventory; there is no repair yet [CLAUDE]. Pirates do not wear armour for now (R416). 2026-11-17 (Laurent): they do now, by type
  // (CONFIG.pirates.types[type].armour): Bandit, Raider, Hunter Pirate Armour 1; Rogue Pirate Armour 2; Mercenary the Security Plate; Rat, Seeker none.
  armour: {
    // hp: the layer, in HP (the HUD shows it in bars of player.maxHp / player.hpBars HP); level: Armour Level while the layer has
    // health left (Astropod bites have Penetration 1, so Level 2 and up halves them).
    // 2026-11-16 (Laurent): 10 HP per rarity step (was 5 HP, one bar at maxHp 50); levels are CLAUDE placeholders.
    stats: {
      armourCommon:   { hp: 10, level: 1 },
      armourUncommon: { hp: 20, level: 1 },
      armourRare:     { hp: 30, level: 2 },
      armourEpic:     { hp: 40, level: 3 },    // 2026-11-16 (Laurent): Level 3 (was 2)
      armourPrime:    { hp: 60, level: 3 },    // 2026-11-16 (Laurent): 60 HP (was 50)
      scrapArmour:    { hp: 0, level: 1 },     // R420 [FIXED]: Level 1, no HP bonus
      scorchedIron:   { hp: 0, level: 2 },     // R420 [FIXED]: Level 2, no HP bonus
      pirateArmour1:  { hp: 15, level: 1 },    // 2026-11-16 [FIXED: Laurent]
      pirateArmour2:  { hp: 25, level: 2 }     // 2026-11-16 [FIXED: Laurent]
      // An armour with hp 0 has no layer to use up: its Armour Level always counts while worn [CLAUDE]
    },
    // 2026-11-16 (Laurent): "Headshots always ignore Armour" [FIXED]: any head hit (on the player, a Pirate or an Astropod) counts as
    // Armour Level 0, and on the player it skips the armour's HP layer too (straight to health; Epic med extra bars still first)
    headshotsIgnore: true,
    // 2026-11-16 (Laurent): worn armour that changes your noise, by armour id. mul: every noise you make yourself is heard x mul
    // farther [FIXED: Scrap Armour x1.2]; crouchStep: m a crouched step is heard (crouching is otherwise silent) [Laurent: "not
    // completely silent"; 2 m CLAUDE], before mul; crouchSfx: the crouched step's own volume (normally 0.15) so you hear it [CLAUDE]
    noise: { scrapArmour: { mul: 1.2, crouchStep: 2, crouchSfx: 0.3 } },
    brokenLevel: 0,          // Armour Level once the layer is used up (the plates are shot through) [CLAUDE]
    hazards: true,           // floor fire and live cables wear the layer too (true), or go straight to health (false) [CLAUDE]
    foundHealth: 1,          // health of a found armour, share of full [CLAUDE]
    startWith: null,         // test runs: an armour id equipped at the start (e.g. 'armourRare'); null = none
    hudColour: '#c4ccd2',    // the layer's bars on the HUD: pale steel (med extra bars stay blue) [CLAUDE]
    slotBar: '#c4ccd2'       // the health strip under the armour in the inventory
  },

  // ---- 2026-11-21 (Laurent, helmets-build-plan.md, R1105 to R1111): helmets and the Welder Mask ----
  // Worn in the HELMET slot (the Welder Mask in the FACE slot, R1108). Armour Level only, never worn down (R1107). Head hits still
  // ignore body plates (CONFIG.armour.headshotsIgnore) but take the level of whatever covers the part of the head they hit (R1105).
  // The head is split into face (front) and skull (top, back, sides) (R1106): `skull` is the level over the skull, `face` over the
  // face (0 = the face is bare). A covered face: no smoking, no Epsis Cola; Moths still get in your face (R1106).
  helmets: {
    stats: {
      workerHelmet:   { slot: 'helmet', skull: 1, face: 0 },
      securityHelmet: { slot: 'helmet', skull: 1, face: 0 },   // the Worker Helmet in white (R1111)
      militaryHelmet: { slot: 'helmet', skull: 2, face: 0 },   // the Raider's helmet in black, no face cover (R1111)
      raiderHelmet:   { slot: 'helmet', skull: 1, face: 1 },   // Pirate-only (R1110)
      marineHelmet:   { slot: 'helmet', skull: 1, face: 1 },   // 2026-11-22: the Raider's in white (Ex-Marines), the same stats
      rogueHelmet:    { slot: 'helmet', skull: 2, face: 2 },   // Pirate-only (R1110)
      evaHelmet:      { slot: 'helmet', skull: 2, face: 2, muffle: true }, // muffles every sound you hear (R1109)
      weldingMask:    { slot: 'mask',   skull: 0, face: 2 }    // face only (R1108); since 2026-11-26 a mask: worn alone in HEADGEAR, or on a helmet
    },
    // 2026-11-26 (Laurent): one HEADGEAR slot for helmets and masks. A mask (slot 'mask') goes onto a helmet like an attachment on a
    // gun and the two are one item (helmet.mask = the mask item), with the head light (TACTICAL) on the helmet as before.
    // Only a helmet that leaves the face bare (face 0) takes a mask (R1530); a mask can still be worn alone (R1531); the pair keeps
    // the helmet's grid size (R1532) and sells for both prices (R1533); Pirates never wear one (R1534).
    // maskMount: where the mask sits on each helmet's model, a share of the helmet's height (top: the mask's top edge, from the
    // bottom) and metres its face plate stands past the helmet's front (front), plus scale [CLAUDE]; 'default' for a helmet with no entry
    maskMount: {
      default:        { top: 0.45, front: 0.01, scale: 1.0 },
      workerHelmet:   { top: 0.40, front: 0.0, scale: 1.0 },
      securityHelmet: { top: 0.40, front: 0.0, scale: 1.0 },
      militaryHelmet: { top: 0.30, front: 0.01, scale: 1.0 }
    },
    // A head hit counts as a face hit when the shooter is within faceArc degrees of where the target faces (horizontal) [CLAUDE]
    faceArc: 70,
    // A face-covering helmet takes no mask (R1530, was: it shut the FACE slot); where both cover a part the higher level counts (c)
    faceSlotShutByVisor: true,
    // EVA Helmet (R1109: "all of them, muffled by about 60%"): every sound, the bed and the cues, through one filter [CLAUDE: shape]
    muffle: { gain: 0.4, lowpass: 900, q: 0.7, ramp: 0.25 }, // gain x0.4 (60% quieter), low-pass Hz, s to fade in or out
    startWith: null,         // test runs: a helmet id worn at the start (e.g. 'evaHelmet'); null = none
    faceStartWith: null,     // test runs: 'weldingMask' worn at the start (on the startWith helmet when it takes one, else alone); null = none
    // Visor edge on screen in first person (Laurent 2026-11-21, plan step 8b), face-covering pieces only. Drawn on a canvas over the view.
    // kind 'rim': a dark rounded frame round the screen edge; 'window': the Welder Mask's slot, the rest dark. All looks [CLAUDE].
    visor: {
      on: true,              // false hides every visor edge (debug panel: VISOR EDGE)
      raiderHelmet: { kind: 'rim', colour: '#06080a', tint: 'rgba(40,10,8,0.10)', inset: 0.07, round: 0.22, soft: 0.06, alpha: 0.94 },
      marineHelmet: { kind: 'rim', colour: '#06080a', tint: 'rgba(40,10,8,0.10)', inset: 0.07, round: 0.22, soft: 0.06, alpha: 0.94 }, // the Raider's visor
      rogueHelmet:  { kind: 'tint', tint: 'rgba(122,20,16,0.05)' }, // 2026-11-24 (Laurent, R1419): a light red tint, no dark edge; then "just a slight tint", in the visor's darker red (was 0.10, rgba(200,30,18); a rim before that) [CLAUDE: shade]
      evaHelmet:    { kind: 'rim', colour: '#0a0c0d', tint: 'rgba(150,170,180,0.05)', inset: 0.05, round: 0.38, soft: 0.05, alpha: 0.9, glare: 0.06 },
      weldingMask:  { kind: 'window', colour: '#050505', tint: 'rgba(20,40,30,0.18)', w: 0.72, h: 0.34, y: 0.47, soft: 0.02, alpha: 0.97, frame: '#000000', rivetColour: '#000000', rivets: 8 } // 2026-11-23 (Laurent): the grey metal of the overlay is pitch black
    },
    hud: { refuse: 'FACE COVERED: TAKE OFF YOUR HELMET OR MASK FIRST' } // the toast when you try to smoke or drink [CLAUDE wording]
  },

  flashlights: {
    startWith: 'scavLight',  // test games (Laurent, 2026-11-16): every run starts with this one equipped, full; null = no flashlight
    stats: {
      scavLight:  { range: 1.0, width: 1.0 },   // Common, base
      xls5Narrow: { range: 1.3, width: 1.0 },   // Uncommon, + Range
      // Width (2026-11-16, Laurent): grows exponentially by rarity, x1.61 a step (common 1, uncommon 1.61, rare 2.6, epic 4.2), anchored on
      // the XLS-5 Wide at twice its old radius (was 1.3). Was Blue Tint 1.3, XLS-5 Wide 1.3, HD Worklite 1.6. Width multiplies the beam's
      // half-angle (CONFIG.look.flashlight.angle 0.13 rad), capped at 1.2 rad in look.js
      blueTint:   { range: 1.0, width: 1.61, colour: 0xa9c8ff },
      xls6RedLaser: { range: 1.0, width: 1.61, gunOnly: true },  // 2026-11-21 (Laurent): the Blue Tint's beam, white; only on a gun (an Attachment item) // Uncommon, + Width; a blue beam (Laurent, R370a; the shade is CLAUDE)
      xls5Wide:   { range: 1.3, width: 2.6 },   // Rare, + Range and + Width
      hdWorklite: { range: 1.0, width: 4.2 },   // Epic, ++ Width
      dssSpot:    { range: 1.6, width: 1.0 },   // Epic, ++ Range
      darksights: { nightVision: true }         // Prime, Night Vision
    },
    // R370b (Laurent): + Range also pushes the fog back while the light is lit: fog far end = CONFIG.look.fogFar x range (these lights are
    // the hub upgrade that "cuts deeper into the fog"). fogRate: how fast the fog moves to its new end, share per s [CLAUDE]
    fogRate: 3,
    foundCharge: 1.0,        // charge of a light found in a container [CLAUDE]
    // Pirates holding a flashlight (CONFIG.pirates.types[..].flashlight) drop a Scav Light on death (Laurent, 2026-11-16), with a random
    // charge between these two (R369c) [CLAUDE: the range]
    pirateDrop: { item: 'scavLight', charge: [0.3, 1.0] },
    // Night Vision (R369a: grey-white, no beam) [CLAUDE numbers]. While on, the base light rises to ambient / hemi (x the battery level) and
    // the frame is turned grey-white: grey = luminance x gain, then lifted by gamma (below 1 = brighter darks), tinted, darkened at the edges
    nightVision: { ambient: 0.9, hemi: 0.5, gain: 1.6, gamma: 0.75, tint: [0.92, 0.95, 1.0], vignette: 0.55, grain: 0.22 }
  },

  // ---- Weapon attachments (2026-11-17, Laurent). Rules src/rules/attach.js, models src/models/attachments.js. ----
  // Every Ballistic, Shell and Plasma gun has five slots [FIXED]: sight (top), muzzle (front), stock (back), mag (bottom), tactical (side).
  // 2026-11-21 (Laurent): the Tactical slot is its own slot, apart from the Mag slot: lasers and flashlights, mounted on the side of the gun.
  // An attachment item (CONFIG.loot.items.attachment) names its slot and the weapons it fits ('all' = any gun with a mount
  // for that slot). A weapon item keeps what is on it in it.attach = { sight: 'redDot' } (in hand, in the grid, on the floor).
  // Inventory: drop an attachment on a weapon (WEAPON slot, its slot strip, or a weapon in the grid); click a filled strip box to take it off.
  attachments: {
    slots: ['sight', 'muzzle', 'stock', 'mag', 'tactical'],        // [FIXED] Laurent (tactical 2026-11-21)
    slotNames: { sight: 'SIGHT', muzzle: 'MUZZLE', stock: 'STOCK', mag: 'MAG', tactical: 'TACTICAL' },
    weapons: ['p9', 'whisper', 'carbine', 'bulkhead', 'muncher', 'pulse', 'coil', 'blaster', 'pulseCannon', 'smg', 'rifle', 'bullpup', 'simplePistol', 'pocketShotgun'], // 2026-11-21: the new guns (not the Welder: a Torch) // the guns with slots: Ballistic, Shell (Bulkhead, Mulcher) and Plasma [FIXED]
    // 2026-11-21 (Laurent): sixteen attachments in four categories. Per item: slot, fits ('all' or a list of weapon ids; the gun also needs a
    // mount for it below), model (a maker in models/attachments.js), mods (numbers, read by AttachRules.mods and .effective), text (the
    // one-line effect for the tooltip and Dossier). mods: magAdd (+rounds), magMul (x the gun's own magazine), reloadMul, recoilMul (every kick and shake), hipRecoilMul
    // (extra, from the hip only), adsMul (x aim time), aimWalkMul (x walking speed while aiming), spreadMul, slugRangeMul (a Slug's range),
    // noise (CONFIG.noise key), flash ('none' | 'small'), zoom (x magnification), outline (enemies get an outline while you aim through it),
    // laser (a visible dot where the gun points), grip (the left hand moves to the foregrip).
    items: {
      // Sight: visual and sometimes zoom; fits every gun that has a sight mount [FIXED, Laurent]
      redDot:   { slot: 'sight', fits: 'all', model: 'Tube', look: 'gds', dot: 'green', dotScale: 0.6, text: 'Green dot in a sealed tube.' },        // GDS: the old Green Dot Sight. dotScale (2026-11-28, Laurent: "reduce the size of the dot inside"): x redDot.dot.size [CLAUDE: 0.6]
      hoverdot: { slot: 'sight', fits: 'all', model: 'Reflex', look: 'hover', dot: 'green', text: 'Green dot, no tube: a low open window.' },
      longsight: { slot: 'sight', fits: 'all', model: 'Scope', look: 'long', mods: { zoom: 2 }, text: 'ACOG-style scope: x2 zoom while aiming.' },
      // 2026-11-28 (Laurent): the Apex Sight needs Batteries (battery: true; its charge on the gun is attach.sightCharge, -1 none). With no charge it is an
      // empty sight: no dot, no zoom, no outline. It drains only while you aim through it, at the flashlight's rate (CONFIG.look.flashlight.battery) [CLAUDE: when and how fast]
      apex:     { slot: 'sight', fits: 'all', model: 'Holo', look: 'apex', dot: 'blue', battery: true, mods: { outline: true, aimZoom: 1.5 }, text: 'Holographic sight, blue dot, x1.5 zoom: enemies get an orange outline while you aim through it. Uses Batteries: with none it is an empty sight.' }, // aimZoom (Laurent 2026-11-21: "zoom in a bit", the whole view) [CLAUDE: x1.5]
      // Mag / Grip: more ammo, faster reloads, less recoil (the laser and lights moved to the Tactical slot, 2026-11-21). Compatibility differs [CLAUDE: mags only on guns that have one (not the P-9 revolver or the pump Bulkhead); Foregrip on the long guns]
      extMag:   { slot: 'mag', mount: 'magwell', fits: ['carbine', 'smg', 'bullpup'], model: 'MagExt', mods: { magAdd: 5 }, text: '+5 rounds in the magazine.' },       // Mags: the Carbine and bigger guns (Laurent 2026-11-21)
      drumMag:  { slot: 'mag', mount: 'drumwell', replacesMag: true, fits: ['carbine'], model: 'MagDrum', look: 'drumSci', mods: { magMul: 2 }, text: 'Double the rounds in the magazine.' }, // 2026-11-21 (Laurent): Rare, double capacity (24 -> 48). Look from Laurent's three drum photos: it replaces the gun's magazine (replacesMag hides it)
      fastMag:  { slot: 'mag', mount: 'magwell', fits: ['carbine', 'smg', 'bullpup'], model: 'MagFast', look: 'fastMag', mods: { reloadMul: 0.65 }, text: 'Reloads faster.' },
      extClip:  { slot: 'mag', mount: 'magwell', fits: ['whisper', 'simplePistol'], model: 'MagExt', mods: { magAdd: 5 }, text: '+5 rounds in the clip.' },            // Clips: the Whisper and other Ballistic pistols
      fastClip: { slot: 'mag', mount: 'magwell', fits: ['whisper', 'simplePistol'], model: 'MagFast', mods: { reloadMul: 0.65 }, text: 'Reloads faster.' },
      foregrip: { slot: 'mag', mount: 'foregrip', fits: ['carbine', 'bulkhead', 'smg', 'bullpup', 'rifle'], model: 'Foregrip', mods: { recoilMul: 0.85 }, text: 'Less recoil. Your left hand moves to the grip.' }, // [Laurent 2026-11-21: shotguns may take it; on the Bulkhead it rides the pump]
      laserTip: { slot: 'tactical', mount: 'laser', fits: ['whisper', 'muncher', 'carbine', 'bulkhead', 'blaster', 'pulseCannon', 'smg', 'rifle', 'bullpup', 'simplePistol', 'pocketShotgun'], model: 'Laser', mods: { hipRecoilMul: 0.6, laser: true }, text: 'Less recoil from the hip. A red dot shows where the gun points.' },
      // 2026-11-25 (Laurent): no Tactical item on the P-9 (not in these fits lists), so nothing on its side is in the way of the reload.
      // 2026-11-21 (Laurent): three flashlights also go on a gun, in the Laser Tip's slot (Tactical, on the gun's side). They are the same items as the
      // FLASHLIGHT slot ones (cat 'light', CONFIG.flashlights.stats for range and width), keep their own battery charge on the gun (attach.lightCharge)
      // and need Batteries. The beam comes from the light's lens on the gun (CONFIG.attachments.gunLight). Y turns a gun's laser or light on and off.
      scavLight:  { slot: 'tactical', mount: 'laser', cat: 'light', fits: ['whisper', 'muncher', 'carbine', 'bulkhead', 'blaster', 'pulseCannon', 'smg', 'rifle', 'bullpup', 'simplePistol', 'pocketShotgun'], model: 'Light', mods: { light: 'scavLight' },  text: 'A flashlight on the gun: the beam goes where the gun points. Y turns it on and off. Uses Batteries.' },
      xls5Narrow: { slot: 'tactical', mount: 'laser', cat: 'light', fits: ['whisper', 'muncher', 'carbine', 'bulkhead', 'blaster', 'pulseCannon', 'smg', 'rifle', 'bullpup', 'simplePistol', 'pocketShotgun'], model: 'Light', mods: { light: 'xls5Narrow' }, text: 'A flashlight on the gun (+ Range): the beam goes where the gun points. Y turns it on and off. Uses Batteries.' },
      // 2026-11-21 (Laurent): the XLS-6 Red Laser: a gun-only flashlight (an Attachment item, so it never goes in the FLASHLIGHT slot), the Blue Tint's beam
      // (CONFIG.flashlights.stats.xls6RedLaser) but white, with a laser pointer on the same device (the Laser Tip's dot and hip-fire bonus [CLAUDE: R1079]).
      // Y turns the light and the laser on and off together. Uses Batteries like the other lights.
      xls6RedLaser: { slot: 'tactical', mount: 'laser', fits: ['whisper', 'muncher', 'carbine', 'bulkhead', 'blaster', 'pulseCannon', 'smg', 'rifle', 'bullpup', 'simplePistol', 'pocketShotgun'], model: 'Light', look: 'allBlack', mods: { light: 'xls6RedLaser', laser: true, hipRecoilMul: 0.6 }, text: 'A gun-only flashlight (+ Width, white beam) with a red laser dot where the gun points. Less recoil from the hip. Y turns both on and off. Uses Batteries.' },
      xls5Wide:   { slot: 'tactical', mount: 'laser', cat: 'light', fits: ['whisper', 'muncher', 'carbine', 'bulkhead', 'blaster', 'pulseCannon', 'smg', 'rifle', 'bullpup', 'simplePistol', 'pocketShotgun'], model: 'Light', mods: { light: 'xls5Wide' },   text: 'A flashlight on the gun (+ Range, + Width): the beam goes where the gun points. Y turns it on and off. Uses Batteries.' },
      // Muzzle: noise, flash or recoil. All Ballistic and Shell guns [FIXED, Laurent]; [CLAUDE: not the Whisper, whose suppressor is built in; Choke only on the two Shell guns]
      suppressor:  { slot: 'muzzle', fits: ['p9', 'muncher', 'carbine', 'bulkhead', 'smg', 'rifle', 'bullpup', 'simplePistol'], model: 'Suppressor', mods: { noise: 'suppressed', flash: 'small', sound: 'whisper' }, text: 'Shots only as loud as the Whisper, and they sound like it.' },
      // 2026-11-21 (Laurent): the Silencer: round, a hardcore cyberpunk look; the shot plays at shotVol of its volume (0.001 %, "barely above no
      // sound at all") and makes no noise enemies can hear (CONFIG.noise.silenced = 0). The old long black one stays the Suppressor.
      // [CLAUDE: fits, flash and the Whisper's sound as the Suppressor's]
      silencer:    { slot: 'muzzle', fits: ['p9', 'muncher', 'carbine', 'bulkhead', 'smg', 'rifle', 'bullpup', 'simplePistol'], model: 'Silencer', look: 'silencerCyber', mods: { noise: 'silenced', flash: 'small', sound: 'whisper', shotVol: 0.00001 }, text: 'Shots are all but silent. No enemy hears them.' },
      compensator: { slot: 'muzzle', fits: ['p9', 'muncher', 'carbine', 'bulkhead', 'smg', 'rifle', 'bullpup', 'simplePistol'], model: 'Compensator', mods: { recoilMul: 0.75 }, text: 'Less recoil.' },
      flashHider:  { slot: 'muzzle', fits: ['p9', 'muncher', 'carbine', 'bulkhead', 'smg', 'rifle', 'bullpup', 'simplePistol'], model: 'FlashHider', mods: { flash: 'none' }, text: 'No muzzle flash.' },
      choke:       { slot: 'muzzle', fits: ['muncher', 'bulkhead'], model: 'Choke', mods: { spreadMul: 0.6, slugRangeMul: 1.5 }, text: 'Shell guns: a tighter pellet spread. Slugs fly further.' },
      // Stock: recoil, aiming speed, walking speed while aiming. Every gun with a stock mount [CLAUDE: not the Plasma Repeater, which is an arm]
      elbowLock:  { slot: 'stock', fits: 'all', model: 'StockElbow', mods: { recoilMul: 0.8 }, text: 'Less recoil.' },
      ergoGrip:   { slot: 'stock', fits: 'all', model: 'StockErgo', look: 'ergo', mods: { adsMul: 0.7 }, text: 'Faster aiming.' },
      predator:   { slot: 'stock', fits: 'all', model: 'StockPredator', mods: { aimWalkMul: 1.6 }, text: 'Quicker walking while aiming.' },
      lightStock: { slot: 'stock', fits: 'all', model: 'StockLight', mods: { adsMul: 0.8, aimWalkMul: 1.3, recoilMul: 1.25 }, text: 'Faster aiming and walking while aiming, but more recoil.' }
    },
    // The Drum Mag's light line as a gauge (2026-11-21, Laurent: "make it work", five steps): its length for each ammo check state (CONFIG.ammoCheck: the
    // same thresholds, so it tells no more than an ammo check); it shrinks toward the rear, and is dark when Empty [CLAUDE: the lengths]
    drumGauge: { full: 1, over: 0.7, below: 0.4, almost: 0.12, empty: 0 },
    recoilFloor: 0.35,          // stacked recoil never goes below this share of the gun's own [CLAUDE]
    aimWalkMax: 1,              // walking speed while aiming never passes your normal walk
    // Pure looks per item (colours are keys of CONFIG.weaponModels.colours) [CLAUDE placeholders until Laurent sets the art]
    looks: {
      gds:   { body: 0x2c3034, trim: 0x474d53, mount: 0x2c3034, knob: 0x5a6066, lever: 0xc9ccd0, accent: 0x2f8f3c }, // 2026-11-22: reworked to the Apex's finish: gunmetal body and trim, bright lever, a green band [CLAUDE: the shades]
      hover: { body: 'black', trim: 'steel', mount: 'black', knob: 'steel' },
      long:  { body: 'black', trim: 'steel', mount: 'black', knob: 'steel', accent: 'accent' },
      // 2026-11-21 (Laurent's sci-fi reflex sight picture): dark gunmetal hood and blocks, lighter gunmetal trim, a bright rail-release lever, yellow tabs and
      // labels, an orange-tinted window (lens: [colour, opacity], kept faint so you see through it) [CLAUDE: the shades]
      apex:  { body: 0x2c3034, trim: 0x474d53, mount: 0x2c3034, knob: 0x5a6066, lever: 0xc9ccd0, accent: 0xe0b020, warn: 0xe0b020, lens: [0xff8a2a, 0.12] },
      mag:   { body: 'black', trim: 'steel', accent: 'accent' },
      fastMag: { body: 'black', trim: 'steel', accent: 'tapeBlue' }, // 2026-11-21 (Laurent): the Fast Mag's tape is blue (the Fast Clip keeps the yellow)
      muzzle: { body: 'black', trim: 'steel' },
      stock: { body: 'black', trim: 'steel', pad: 'polymer', panel: 'sciDark', accent: 'accent' }, // 2026-11-21: panel and accent for the polished stocks (as the Ergo Grip's look) [CLAUDE]
      ergo:  { body: 'black', trim: 'steel', pad: 'polymer', panel: 'sciDark', accent: 'accent' }, // 2026-11-21: the Ergo Grip (black body, dark inset panels, amber line under the cheek riser) [CLAUDE]
      // 2026-11-21 (Laurent: "a bit more like a sci-fi weapon attachment"): the Drum Mag in the game's sci-fi set (pale ship panel, gunmetal, a cyan light line);
      // glow: the lit light line and indicator (a hex colour, drawn unlit so it reads in the dark) [CLAUDE: the shades]
      drumSci: { body: 'black', trim: 0x3a4045, panel: 0xa9ada5, knob: 'frame', glow: 0x3fd0dc }, // trim and panel: the props' sciTrim and sciShell (gunmetal, pale ship panel)
      silencerCyber: { body: 'black', trim: 0x3a4045, knob: 'frame', accent: 'accent', glow: 0x8a2048, glow2: 0x256f78 }, // 2026-11-22 (Laurent: tone the lights down): dimmer (were 0xff2a7a, 0x3fd0dc) // 2026-11-21: the Silencer: matte black can, gunmetal, a hot magenta and a cyan light [CLAUDE: the shades]
      // 2026-11-21 (Laurent: "let's try two other versions"): Apex B (the armoured box sight: worn gunmetal, rubber knobs, cyan lights, a blue screen, orange glass)
      // and Apex C (the curved-glass holo sight: dark grey, yellow labels, an orange ribbon, a brass screw, green-tinted glass) [CLAUDE: the shades]
      apexB: { body: 0x3b4045, trim: 0x24282b, mount: 0x3b4045, knob: 0x18191b, lever: 0x6a5a48, glow: 0x3fe0e8, screen: 0x1f4fe0, screenLine: 0x3fe0e8, lens: [0xff6a20, 0.14] },
      apexC: { body: 0x2f3236, trim: 0x1f2224, mount: 0x2f3236, knob: 0x18191b, accent: 0xe0b020, ribbon: 0xd8841e, brass: 0xb08a3a, glow: 0x3fe0e8, lens: [0x9be08a, 0.12] },
      allBlack: { body: 'black', trim: 'black', knob: 'black', accent: 'black', mount: 'black' } // 2026-11-21 (Laurent, R1080): the XLS-6 Red Laser's clamp and laser module
    },
    // The sights' dots (m radius at the glass; the halo is x halo). Green is the GDS and Hoverdot, blue the Apex Sight (Laurent)
    dots: { green: 0x2cff4a, blue: 0x3a9bff },
    // Aiming (Laurent 2026-11-21: sights should fill more of the view): the gun comes up so a sight's rear edge is this far from the eye (m); rearZ: where that
    // edge is in the sight's own space (m behind its mount point). The Longsight is a screen overlay while aimed, so its numbers only place the model.
    eyeDist: { Tube: 0.17, Reflex: 0.17, Holo: 0.17, Scope: 0.2 },
    rearZ: { Tube: 0.03, Reflex: 0.02, Holo: 0.02, Scope: 0.11 },
    // Longsight overlay: a circle this share of the screen height shows the world zoomed (zoom x, from the item's mods), ringed in black, with a red
    // reticle (a circle and cross) drawn over it. 2026-11-21 (Laurent): the rest of the screen goes black, fading in with the aim [CLAUDE numbers]
    scopeView: { diameter: 0.62, ring: 0.1, reticle: 0xff2a2a, rtSize: 768 },
    // Longsight: zoom is a share of the aim field of view (x2 = half the tangent of the aim FOV). Mouse look is slowed with the zoom.
    zoom: { weaponKeepsFov: true },
    // Apex Sight outline: drawn in a second pass over every hostile model within `range` m, in front of walls (hidden behind them) [CLAUDE numbers]
    outline: { colour: 0xff8a1e, px: 2.2, range: 60, layer: 3 },
    // Laser Tip: a red dot where the gun points, `size` m wide per metre of distance, at least `min` m [CLAUDE numbers]. 2026-11-21 (Laurent, R1079, then
    // "as accurately depicting the center of the firing radius as much as possible"): mode 'zeroed': the dot is on the centre of fire (the screen-centre ray
    // the shots use), but the laser comes from its lens on the gun, so anything between the lens and that point catches the dot; 'screen' = the centre ray only.
    // hideWhen: shown through sprints and reloads now, the dot following the lowered gun [CLAUDE, was hidden]
    // 2026-11-28 (Laurent: "have the Laser Tip become bigger or smaller on its target surface depending on the distance"): the spot is now a real
    // laser's, `spot` m wide on any surface plus `spread` m per metre of beam (was 0.012 m per metre, the same size on screen at every range). So it
    // looks big up close and small far away; `minAngle` (rad on screen) keeps it from vanishing at long range [CLAUDE numbers]
    laser: { colour: 0xff2a2a, spot: 0.008, spread: 0.003, minAngle: 0.004, halo: 2.6, haloAlpha: 0.35, range: 60, mode: 'zeroed', hideWhen: { sprint: false, reload: false } },
    // 2026-11-21 (Laurent): flashlights on a gun. key: turns the gun in hand's Laser Tip or flashlight on and off (Y). startOn: a gun's laser / light is on
    // when it goes on [CLAUDE]. The beam is a second spot light (the FLASHLIGHT slot's numbers, CONFIG.look.flashlight, x the light's range and width),
    // placed every frame at the lens of the light on the gun and pointing down the gun; shadows as the head light's. Only the gun in hand lights and drains.
    // scale: the item's model is shrunk to this size on the gun [CLAUDE, by eye]; lens: the lens middle in the item model's own space (beam end at +x,
    // m; matches models/item-models.js for the picked looks); drop: m of clamp between the rail and the light's top [CLAUDE].
    // battery: a Batteries item fills the emptier of the FLASHLIGHT slot light and the light on the gun in hand [CLAUDE: R1075 open].
    gunLight: { key: 'KeyY', padDouble: 0.3, startOn: true, // padDouble: s between two LB taps that make a double tap (R1076, Laurent: a double tap of the head flashlight button) [CLAUDE: 0.3 s]
       shadows: true, intensityMul: 1, drop: 0.006, rearZ: 0.022, // rearZ: m the light's rear sits behind the rail point (the Laser Tip's rear)
      scale: { scavLight: 0.5, xls5Narrow: 0.6, xls5Wide: 0.6, xls6RedLaser: 0.6 }, // 2026-11-21: the XLS lights are a 13 cm twin-lens block now (were 25 cm torches at 0.45, 0.5)
      // borrow: a gun-only light with no item model of its own uses this one's [CLAUDE placeholder: R1080]; laser: the side laser module's offset from the lens (m, gun space)
      // 2026-11-21 (Laurent, R1080): the XLS-6 Red Laser is an all-black XLS-5 Narrow (blacken: every part but the lens tinted this colour, the stencil left off)
      // with a small black laser module (laserScale) on its left side
      borrow: { xls6RedLaser: 'xls5Narrow' }, blacken: { xls6RedLaser: 0x1c1d1e }, laserSide: { xls6RedLaser: [-0.023, 0, 0.004] } /* 2026-11-21: on the block light's top edge, above the two lenses (was beside a round torch's lens) */, laserScale: { xls6RedLaser: 0.6 },
      lens: { scavLight: [0.0825, 0.032], xls5Narrow: [0.0692, 0.015], xls5Wide: [0.0702, 0.015], xls6RedLaser: [0.0692, 0.015] } }, // XLS: the middle between the two lenses (models/item-models.js xlsBox)
    // Muzzle flash with a Suppressor ('small'): this share of the normal flash and of its light
    smallFlash: { size: 0.4, light: 0.2 },
    gdsOption: 'rect',          // 2026-11-22 (Laurent's pictures): the GDS look: 'rect' (enclosed rectangular window) or 'tube' (the round sealed tube)
    apexOption: 'C',            // 2026-11-22 (Laurent, R1126): C in game. 2026-11-21 (Laurent): which Apex Sight version the game builds: 'A' (orange window hood), 'B' (box sight), 'C' (curved glass); see tools/apex-options.html
    startWith: {},              // test runs start with this many in the grid, e.g. { redDot: 1 } [CLAUDE: test only]
    startOn: { sight: 'redDot' }, // the starting weapon (the P-9) comes with these on (Laurent 2026-11-17: test runs); {} = bare
    // Where each slot sits on each gun, in the gun model's own space (m; the in-game model option only: another option has no
    // mount until one is measured). parent: the pivot it rides on ('slide' moves with the slide on a shot); at: the middle of the
    // attachment's base; riser: m of mount block under it (lifts the sight clear of tall iron sights). A slot left out = not
    // possible on that gun. Measured from the models' top surfaces 2026-11-17 [CLAUDE].
    mounts: {
      // sight: as before. muzzle: where the device's rear sits (the muzzle point); r its base radius. stock: where the stock's front joins (len m long; hide: the
      // built-in stock's pivot that goes while a stock is on). magwell: the centre of the magazine's bottom face (at, gun space), its width w and depth d, and how it
      // leans (slope: m back per m down; rot: radians about x); parent 'mag' so it rides the reload. foregrip: the rail point. laser: the old rail point
      // under the barrel; since 2026-11-21 replaced by the side mounts after the look C block (Tactical slot, CONFIG.attachments.tacticalSide).
      // Laurent 2026-11-21: no stock on any pistol; the Mulcher takes only a Laser Tip in Mag / Grip; the Coil and the Plasma Repeater none at all; the Arc only a Laser Tip.
      // Laurent 2026-11-21 (later): no attachment on the Arc Pistol at all (not in attachments.weapons, no mounts).
      p9:       { R: { sight: { parent: 'root',  at: [0, 0.048, -0.03],  riser: 0 },     // top strap over the cylinder
                       muzzle: { parent: 'root', at: [0, 0.03, -0.205], r: 0.0135 }, laser: { parent: 'root', at: [0, 0.012, -0.12] } } },
      whisper:  { A: { sight: { parent: 'slide', at: [0, 0.045, -0.015], riser: 0 },    // on the slide, between the sights
                       magwell: { parent: 'mag', at: [0, -0.114, 0.048], w: 0.032, d: 0.05, slope: 0.07 }, laser: { parent: 'root', at: [0, 0.008, -0.09] } } }, // laser y 0 -> 0.008: it hung 9 mm under the barrel (2026-11-21)
      muncher:  { A: { sight: { parent: 'slide', at: [0, 0.051, -0.045], riser: 0 },
                       muzzle: { parent: 'root', at: [0, 0.028, -0.162], r: 0.0135 }, laser: { parent: 'root', at: [0, -0.013, -0.1] } } }, // laser y 0.004 -> -0.013: it was buried in the frame (2026-11-21)
      carbine:  { L: { sight: { parent: 'root',  at: [0, 0.068, -0.05],  riser: 0.04 }, // dust cover; tall riser over the rear leaf
                       muzzle: { parent: 'root', at: [0, 0.045, -0.6], r: 0.0125 }, stock: { parent: 'root', at: [0, 0.03, 0.05], len: 0.285, hide: 'stock' },
                       magwell: { parent: 'mag', at: [0, -0.169, -0.1605], w: 0.028, d: 0.05, rot: 0.56 }, foregrip: { parent: 'root', at: [0, 0.006, -0.33] }, laser: { parent: 'root', at: [0, 0.008, -0.315] },
                       drumwell: { parent: 'mag', at: [0, 0.01, -0.105] } } }, // drumwell: the top of the magazine in the magwell (the Drum Mag's feed tower starts here, 2026-11-21). laser z -0.39 -> -0.315: it hung past the handguard's end (2026-11-21)
      bulkhead: { B: { sight: { parent: 'root',  at: [0, 0.064, -0.04],  riser: 0 },    // receiver top
                       muzzle: { parent: 'root', at: [0, 0.046, -0.555], r: 0.0125 }, stock: { parent: 'root', at: [0, 0.03, 0.08], len: 0.25, hide: 'stock' },
                       laser: { parent: 'root', at: [0, 0.003, -0.42] }, foregrip: { parent: 'pump', at: [0, -0.008, -0.235] } },
                  D: { sight: { parent: 'root',  at: [0, 0.095, -0.04],  riser: 0.012 },   // 2026-11-28: the combat shotgun's top rail
                       muzzle: { parent: 'root', at: [0, 0.073, -0.553], r: 0.02 }, stock: { parent: 'root', at: [0, 0.03, 0.05], len: 0.23, hide: 'stock' },
                       laser: { parent: 'root', at: [0, -0.002, -0.5] }, foregrip: { parent: 'pump', at: [0, -0.04, -0.32] } },
                  E: { sight: { parent: 'root',  at: [0, 0.101, -0.04],  riser: 0.012 },   // 2026-11-28: look E (Breacher), the top rail
                       muzzle: { parent: 'root', at: [0, 0.062, -0.575], r: 0.0145 }, stock: { parent: 'root', at: [0, 0.03, 0.085], len: 0.23, hide: 'stock' },
                       laser: { parent: 'root', at: [0, 0.004, -0.47] }, foregrip: { parent: 'pump', at: [0, -0.008, -0.325] } } }, // the Foregrip rides the pump, so the left hand still works it. Laser y -0.012 -> 0.003: it hung 13 mm under the tube (2026-11-21)
      pulse:    { B: { sight: { parent: 'root',  at: [0, 0.073, 0.02],   riser: 0 } } },    // the arm's top plate
      coil:     { D: { sight: { parent: 'root',  at: [0, 0.092, -0.06],  riser: 0.01 },   // the open frame's top rail
                       stock: { parent: 'root', at: [0, 0.03, 0.05], len: 0.27, hide: 'stock' } },
                  G: { sight: { parent: 'root',  at: [0, 0.075, -0.04],  riser: 0.012 },  // the top rail (2026-11-21, look G from Laurent's picture)
                       stock: { parent: 'root', at: [0, 0.03, 0.06], len: 0.26, hide: 'stock' } } },
      // 2026-11-21: the new guns, both options measured from src/models/new-weapons.js [CLAUDE]. Plasma guns: sight and Mag / Grip only (as the Arc).
      blaster:  { A: { sight: { parent: 'root', at: [0, 0.048, -0.03], riser: 0 }, laser: { parent: 'root', at: [0, 0.002, -0.165] } }, // laser ahead of the cell's well
                  B: { sight: { parent: 'root', at: [0, 0.048, -0.03], riser: 0 }, laser: { parent: 'root', at: [0, 0.005, -0.16] } } },
      pulseCannon: { A: { sight: { parent: 'root', at: [0, 0.064, -0.04], riser: 0 }, laser: { parent: 'root', at: [0, 0.003, -0.42] } },
                     B: { sight: { parent: 'root', at: [0, 0.064, -0.04], riser: 0 }, laser: { parent: 'root', at: [0, 0.003, -0.42] } } },
      smg:      { A: { sight: { parent: 'root', at: [0, 0.067, -0.06], riser: 0.016 }, muzzle: { parent: 'root', at: [0, 0.04, -0.286], r: 0.011 },
                       stock: { parent: 'root', at: [0, 0.03, 0.07], len: 0.24, hide: 'stock' }, magwell: { parent: 'mag', at: [0, -0.164, -0.09], w: 0.028, d: 0.04 },
                       foregrip: { parent: 'root', at: [0, 0.024, -0.17] }, laser: { parent: 'root', at: [0, 0.024, -0.2] } },
                  B: { sight: { parent: 'root', at: [0, 0.067, -0.06], riser: 0.016 }, muzzle: { parent: 'root', at: [0, 0.04, -0.288], r: 0.011 },
                       stock: { parent: 'root', at: [0, 0.03, 0.07], len: 0.24, hide: 'stock' }, magwell: { parent: 'mag', at: [0, -0.164, -0.09], w: 0.028, d: 0.04 },
                       foregrip: { parent: 'root', at: [0, 0.023, -0.22] }, laser: { parent: 'root', at: [0, 0.023, -0.23] } } },
      rifle:    { A: { sight: { parent: 'root', at: [0, 0.052, -0.04], riser: 0.012 }, muzzle: { parent: 'root', at: [0, 0.035, -0.78], r: 0.011 },
                       stock: { parent: 'root', at: [0, 0.02, 0.05], len: 0.37, hide: 'stock' }, foregrip: { parent: 'root', at: [0, -0.005, -0.33] }, laser: { parent: 'root', at: [0, -0.005, -0.42] } },
                  B: { sight: { parent: 'root', at: [0, 0.052, -0.04], riser: 0.012 }, muzzle: { parent: 'root', at: [0, 0.035, -0.78], r: 0.011 },
                       stock: { parent: 'root', at: [0, 0.02, 0.05], len: 0.37, hide: 'stock' }, foregrip: { parent: 'root', at: [0, -0.003, -0.25] }, laser: { parent: 'root', at: [0, 0.026, -0.5] } } },
      bullpup:  { A: { sight: { parent: 'root', at: [0, 0.078, 0.03], riser: 0.02 }, muzzle: { parent: 'root', at: [0, 0.045, -0.31], r: 0.011 },
                       magwell: { parent: 'mag', at: [0, -0.14, 0.124], w: 0.028, d: 0.04, rot: 0.12 }, foregrip: { parent: 'root', at: [0, -0.01, -0.11] }, laser: { parent: 'root', at: [0, -0.01, -0.14] } },
                  B: { sight: { parent: 'root', at: [0, 0.078, 0.06], riser: 0.02 }, muzzle: { parent: 'root', at: [0, 0.045, -0.31], r: 0.011 },
                       magwell: { parent: 'mag', at: [0, -0.14, 0.124], w: 0.028, d: 0.04, rot: 0.12 }, foregrip: { parent: 'root', at: [0, -0.01, -0.11] }, laser: { parent: 'root', at: [0, -0.01, -0.14] } } },
      // Laurent: "as moddable as possible": every pistol slot (sight, muzzle, Mag / Grip: clips, Laser Tip, lights); no stock on pistols
      simplePistol: { A: { sight: { parent: 'slide', at: [0, 0.045, -0.02], riser: 0 }, muzzle: { parent: 'root', at: [0, 0.028, -0.17], r: 0.012 },
                           magwell: { parent: 'mag', at: [0, -0.113, 0.052], w: 0.028, d: 0.038, rot: -0.29 }, laser: { parent: 'root', at: [0, -0.012, -0.11] } },
                      B: { sight: { parent: 'slide', at: [0, 0.05, -0.02], riser: 0 }, muzzle: { parent: 'root', at: [0, 0.028, -0.17], r: 0.012 },
                           magwell: { parent: 'mag', at: [0, -0.113, 0.052], w: 0.028, d: 0.038, rot: -0.29 }, laser: { parent: 'root', at: [0, -0.012, -0.11] } } },
      // the barrels break open, so the sight and the laser ride them [CLAUDE: no muzzle device on two barrels]
      pocketShotgun: { A: { sight: { parent: 'barrel', at: [0, 0.066, -0.02], riser: 0 }, laser: { parent: 'barrel', at: [0, 0.013, -0.05] } },
                       B: { sight: { parent: 'barrel', at: [0, 0.056, -0.02], riser: 0 }, laser: { parent: 'barrel', at: [0, 0.019, -0.05] } } }
    },
    // The Green Dot Sight (config key redDot). Look B, enclosed tube (R579); A open reflex stays in the weapon viewer. Sizes in m [CLAUDE].
    redDot: {
      option: 'B',                // R579 (Laurent): B, the enclosed tube (A open reflex kept in the weapon viewer)
      dot: { colour: 0x2cff4a, size: 0.001, halo: 2.0, haloAlpha: 0.3 }, // smaller (Laurent 2026-11-17; was 0.0016, halo 2.4, 0.35) // the dot: radius m at the glass, halo x size. Green (Laurent 2026-11-17) [CLAUDE: the shade]
      showFrom: 0.55,             // the dot shows once you are this far into aiming (0 hip .. 1 fully aimed)
      lens: { tint: 0x7fa6b8, opacity: 0.06, shine: 90, aimShine: 0 }, // aimShine (Laurent 2026-11-22): the glass highlight's share once fully aimed (0 = none), every sight's window          // faint blue coated glass; clearer (Laurent 2026-11-17; was 0.16)
      colours: { body: 'black', trim: 'steel', mount: 'black', knob: 'steel' } // keys in CONFIG.weaponModels.colours
    }
  },

  // Weapon and hand models (3D Assets, 2026-11-10). Code models in src/models/, viewer src/tools/weapon-viewer.html.
  // Weapons listed in 'views' use their model and the gloved hands in first person; the others keep their box viewmodel.
  weaponModels: {
    inGame: true,          // false = every weapon goes back to its box viewmodel
    // 2026-11-12 (Laurent: melee swings showed the cut ends of the forearms): an upper arm from each elbow to a shoulder
    // point in the camera's space (m: right, up, back; z > 0 is behind the screen, so the arm runs off screen).
    // elbow: where the forearm sleeve ends (arm-local z, m). Radii in m (the forearm sleeve is 0.041). Claude defaults.
    arms: { right: [0.2, -0.3, 0.12], left: [-0.2, -0.3, 0.12], elbow: 0.3, elbowRadius: 0.044, shoulderRadius: 0.056,
      // Elbow solve (Laurent: "the elbow comes out too much"): upper arm length m, and the way the elbow bends (camera
      // space, down and out). Used fully by melee weapons, and by guns while sprinting or striking with the gun.
      upper: 0.3, poleRight: [0.6, -1, 0], poleLeft: [-0.6, -1, 0], melee: 1 },
    layer: 1,              // the weapon and hands draw in their own pass on this camera layer (never inside walls)
    views: {
      // option: the look Laurent picked (R141). hip / aim: place in front of the eye (m; x right, y up, -z forward).
      // yaw: turned this much toward the centre at the hip (0 when aiming, so the sights line up). scale: model size.
      // R380 (Laurent): option R (Magnum, heavy barrel); was B
      p9: { model: 'P9Model', option: 'R', scale: 0.85, hip: [0.1, -0.105, -0.36], aim: [0, -0.049, -0.34], yaw: 0, pitch: 0 }, // hip turn was yaw 0.2, pitch 0.03 (2026-11-21: zeroed so the barrel points straight ahead, hip shots leave the barrel)
      // R144: option A (Issue tube). Its sights sit at 0.051 m (the P-9's at 0.056), so it aims a little higher
      whisper: { model: 'WhisperModel', option: 'A', scale: 0.85, hip: [0.1, -0.105, -0.36], aim: [0, -0.045, -0.34], yaw: 0, pitch: 0 }, // hip turn was yaw 0.2, pitch 0.03 (2026-11-21: zeroed so the barrel points straight ahead, hip shots leave the barrel)
      // R147: option A (Issue rifle). Held lower and further right; aim from its sight line (0.1115 m above the grip top)
      // R380 (Laurent): option L (Olive AK); was A, then K as a placeholder
      carbine: { model: 'CarbineModel', option: 'L', scale: 0.85, hip: [0.12, -0.155, -0.24], aim: [0, -0.096, -0.26], yaw: 0, pitch: 0 }, // hip turn was yaw 0.08, pitch 0.03 (2026-11-21: zeroed so the barrel points straight ahead, hip shots leave the barrel)
      // R149: option B (Hatch breaker). Aim from its sight line (rear block and front post tops, about 0.072 m above the grip top)
      bulkhead: { model: 'BulkheadModel', option: 'E', scale: 0.85, hip: [0.12, -0.165, -0.22], aim: [0, -0.0952, -0.25], yaw: 0, pitch: 0 }, // hip turn was yaw 0.08, pitch 0.03 (2026-11-21: zeroed so the barrel points straight ahead, hip shots leave the barrel)
      // R150: option A (Boiler). No sights: aiming brings the pipe under the centre of the view
      furnace: { model: 'FurnaceModel', option: 'D', scale: 0.85, hip: [0.12, -0.17, -0.22], aim: [0.03, -0.1, -0.24], yaw: 0, pitch: 0 }, // hip turn was yaw 0.08, pitch 0.03 (2026-11-21: zeroed so the barrel points straight ahead, hip shots leave the barrel)
      // 2026-11-11: option D (Bottle torch, from Laurent's reference; replaces R153's A). Held like a long gun, further out so
      // the bottle isn't at the eye. No sights: aiming brings the bottle top just under the centre of the view
      torch: { model: 'TorchModel', option: 'D', scale: 0.85, hip: [0.13, -0.21, -0.33], aim: [0.03, -0.15, -0.34], yaw: 0, pitch: 0 }, // 2026-11-11: turned in so the barrel shows past the arm // hip turn was yaw 0.28, pitch 0.07 (2026-11-21: zeroed so the barrel points straight ahead, hip shots leave the barrel)
      // 2026-11-13: the Pirate weapons. Muncher: the P-9 B wider and brown, held like the P-9 (its sights are at the P-9's height).
      // Pirate Cutting Torch: option P (D's shape in the Pirates' look), held like the Torch
      muncher: { model: 'MuncherModel', option: 'A', scale: 0.85, hip: [0.1, -0.105, -0.36], aim: [0, -0.049, -0.34], yaw: 0, pitch: 0 }, // hip turn was yaw 0.2, pitch 0.03 (2026-11-21: zeroed so the barrel points straight ahead, hip shots leave the barrel)
      torchPirate: { model: 'TorchModel', option: 'P', scale: 0.85, hip: [0.13, -0.21, -0.33], aim: [0.03, -0.15, -0.34], yaw: 0, pitch: 0 }, // hip turn was yaw 0.28, pitch 0.07 (2026-11-21: zeroed so the barrel points straight ahead, hip shots leave the barrel)
      // R154: option A (Sledge). Melee: it replaces the boxes inside the melee pose (CONFIG.weapons.hammer.view), right hand only
      hammer: { model: 'HammerModel', option: 'A', melee: true },
      // R157: option C (Stubby). P-9 hold; no sights: aim from the top of the cocking button and flared muzzle (about 0.057 m above the grip top)
      flare: { model: 'FlareModel', option: 'C', scale: 0.85, hip: [0.1, -0.105, -0.36], aim: [0, -0.05, -0.34], yaw: 0, pitch: 0 }, // hip turn was yaw 0.2, pitch 0.03 (2026-11-21: zeroed so the barrel points straight ahead, hip shots leave the barrel)
      // R158: option A (Bent strip). Melee: it replaces the boxes inside the melee pose, right hand only
      shiv: { model: 'ShivModel', option: 'A', melee: true },
      // R160: option B (Flat head). Melee: inside the existing melee pose (CONFIG.weapons.axe.view), right hand only
      axe: { model: 'AxeModel', option: 'B', melee: true },
      // 2026-11-17 (Laurent): the Crowbar (src/models/crowbar.js). Melee: inside its melee pose, right hand only.
      // Option B (Forged bar, one swept bar) since the model pass the same day [CLAUDE, Laurent to pick A or B]
      // spin: the bar turned half a turn in the hand so the hook faces forward and blows land claw down (2026-11-17; the
      // poses used to roll the whole grip for this, which turned the hand inside out)
      crowbar: { model: 'CrowbarModel', option: 'C', melee: true, spin: Math.PI }, // C (Laurent's photo, 2026-11-17) [FIXED look]
      pipe: { model: 'PipeModel', option: 'B', melee: true }, // 2026-11-28: the Pipe item's look B (src/models/pipe.js), flange up
      // Round 41 (Plasma Charge): option A of each until Laurent picks.
      // R162: Arc Pistol option B (Spark gap). P-9 hold; aim from its sight line on the capacitor tube (0.068 m above the grip top)
      arc: { model: 'ArcModel', option: 'C', scale: 0.85, hip: [0.1, -0.105, -0.36], aim: [0, -0.0544, -0.34], yaw: 0, pitch: 0 }, // hip turn was yaw 0.2, pitch 0.03 (2026-11-21: zeroed so the barrel points straight ahead, hip shots leave the barrel) // 2026-11-21 (Laurent): option C, Ring emitter (was B); sight line 0.064
      // R163: Plasma Repeater option B (Fist barrel), a cyborg arm held like a long gun; no sights: aiming brings the hand just under the centre, the arm a little right
      pulse: { model: 'PulseModel', option: 'B', scale: 0.85, hip: [0.1, -0.175, -0.27], aim: [0.045, -0.1, -0.34], yaw: 0, pitch: 0 }, // turned in so the hand shows // hip turn was yaw 0.14, pitch 0.03 (2026-11-21: zeroed so the barrel points straight ahead, hip shots leave the barrel)
      // Coil Rifle (reworked): aim from its sight line (brass ring and bead: A 0.104 m above the grip top, B 0.098, C 0.1)
      // R169: option D (Open frame); sight line 0.106 m above the grip top -> aim y -0.106 * 0.85
      coil: { model: 'CoilModel', option: 'G', scale: 0.85, hip: [0.14, -0.175, -0.3], aim: [0, -0.09, -0.28], yaw: 0, pitch: 0 }, // turned in so the coil shows past the left arm // hip turn was yaw 0.3, pitch 0.06 (2026-11-21: zeroed so the barrel points straight ahead, hip shots leave the barrel)
      // 2026-11-21: the eight new weapons (src/models/new-weapons.js). option: A until Laurent picks (each has A and B in the weapon
      // viewer). Holds copy the gun each one moves like; aim y = the sight line x the scale.
      blaster: { model: 'BlasterModel', option: 'C', scale: 0.85, hip: [0.1, -0.105, -0.36], aim: [0, -0.0595, -0.34], yaw: 0, pitch: 0 },       // the P-9's // 2026-11-21: C, the Halo (sight line 0.07)
      welder: { model: 'WelderModel', option: 'D', scale: 0.85, hip: [0.13, -0.21, -0.33], aim: [0.03, -0.15, -0.34], yaw: 0, pitch: 0 },         // the Torch's // 2026-11-21: C, swan-neck welder (no sights); D, flame pistol (Laurent's pictures, models/welder-d.js) since 2026-11-21
      pulseCannon: { model: 'PulseCannonModel', option: 'C', scale: 0.85, hip: [0.12, -0.165, -0.22], aim: [0, -0.0816, -0.25], yaw: 0, pitch: 0 }, // the Bulkhead's // 2026-11-21: C, reference 1 (sight line 0.096)
      smg: { model: 'SmgModel', option: 'C', scale: 0.85, hip: [0.12, -0.15, -0.26], aim: [0, -0.081, -0.27], yaw: 0, pitch: 0 },                // sight line 0.082 // 2026-11-21: C, reference 4 (sight line 0.095)
      rifle: { model: 'RifleModel', option: 'C', scale: 0.85, hip: [0.12, -0.15, -0.22], aim: [0, -0.0663, -0.26], yaw: 0, pitch: 0 },           // sight line 0.062 // 2026-11-21: C, reference 6 (sight line 0.078)
      bullpup: { model: 'BullpupModel', option: 'C', scale: 0.85, hip: [0.12, -0.16, -0.26], aim: [0, -0.078, -0.27], yaw: 0, pitch: 0 },       // sight line 0.095 // 2026-11-21: C, reference 3 (sight line 0.092)
      simplePistol: { model: 'SimplePistolModel', option: 'C', scale: 0.85, hip: [0.1, -0.105, -0.36], aim: [0, -0.051, -0.34], yaw: 0, pitch: 0 }, // sight line 0.054 // 2026-11-21: C, Slate-1, reference 5 (sight line 0.06)
      pocketShotgun: { model: 'PocketShotgunModel', option: 'C', scale: 0.85, hip: [0.1, -0.105, -0.36], aim: [0, -0.064, -0.34], yaw: 0, pitch: 0 },
      hydra: { model: 'HydraModel', option: 'A', scale: 0.8, hip: [0.13, -0.185, -0.3], aim: [0, -0.1296, -0.33], yaw: 0, pitch: 0 } // sight line 0.162 x 0.8 // sight line 0.066 // 2026-11-21: C, reference 2 (sight line 0.075)
    },
    // 2026-11-13: the Muncher (src/models/muncher.js): how much wider than the P-9 (slide, frame and guard; the grip a little
    // less so the hands still close round it) and its browns (CLAUDE: Laurent said "a bit wider and brown")
    muncher: { wide: 1.3, gripWide: 1.15, colours: { frame: 0x5c3f26, slide: 0x3a2a1c, grip: 0x2a1d14, band: 0x7a5634 } },
    // Moving parts on a shot and a reload
    motion: { slideBack: 0.026, slideTime: 0.11, hammerTurn: 0.9, triggerTurn: 0.3, magDrop: 0.12,
      pumpDelay: 0.12, pumpTime: 0.42, pumpBack: 0.07, // Bulkhead: s after the shot, s for back and forward, m back (left hand rides with it)
      tankDrop: 0.14,                                // Furnace: the tank comes off this far during the reload
      charmSwing: 2.5, pilotFlicker: 0.12,           // charm kick on a shot (rad); pilot light size flicker
      breakTurn: 0.95,                               // Flare Gun: the barrel folds muzzle-down this far (rad) when it breaks open (Round 47: breech up)
      plasmaFlash: 2.5 },                            // Round 41: plasma parts glow this much brighter for a moment on a shot
    // ---- Round 48: muzzle flashes (src/anim/muzzle-fx.js), one kind per weapon; all additive, on the weapon layer ----
    // kind: star (Ballistic: a front burst and two side flames), suppressed (a small dim puff), jet (Torch: a blue core
    // at the nozzle, while firing), fireball (Furnace: billowing fire at the nozzle, while firing), flare (a red pop),
    // arc (forked sparks), plasma (glow and an expanding ring), coil (ring; the charged shot adds sparks and grows).
    // size: m across the front burst (len: m the side flames reach forward); life: s a shot's flash lasts;
    // light: [colour, intensity] of the eye light while it shows. Colours are placeholders until Laurent sets them.
    muzzle: {
      texSize: 32, pixel: true,   // px per flash texture; true = crisp pixels like the ship textures
      scale: 2.4,                 // every size and len below x this (flashes read bigger than life at arm's length)
      guns: {
        p9:       { kind: 'star', colour: 0xffc46a, core: 0xfff1c8, size: 0.11, len: 0.15, life: 0.06, light: [0xffc070, 2.4] }, // R372: a magnum's flash (was 0.07 / 0.09 / 0.05, 1.6)
        muncher:  { kind: 'star', colour: 0xffa850, core: 0xffe6b0, size: 0.09, len: 0.12, life: 0.06, light: [0xffa860, 2.0] }, // 2026-11-13: bigger than the P-9's, to go with the louder blast (CLAUDE)
        whisper:  { kind: 'suppressed', colour: 0xffb060, core: 0xffe2a8, size: 0.045, len: 0.0, life: 0.03, light: [0xffb060, 0.25] },
        carbine:  { kind: 'star', colour: 0xffbe5a, core: 0xfff0c0, size: 0.09, len: 0.15, life: 0.045, light: [0xffc070, 2.0] }, // R373: the slant brake (was 0.08 / 0.13, 1.8)
        bulkhead: { kind: 'star', colour: 0xff9a3a, core: 0xffe2a0, size: 0.14, len: 0.2, life: 0.07, light: [0xffa050, 2.6] },
        torch:    { kind: 'jet', colour: 0x6fa8ff, core: 0xe8f2ff, size: 0.03, len: 0.07, light: [0x9fc0ff, 1.2] },
        furnace:  { kind: 'fireball', colour: 0xff7a20, core: 0xffd070, size: 0.09, len: 0.14, light: [0xff8a30, 1.6] },
        flare:    { kind: 'flare', colour: 0xff3a4a, core: 0xffd0d0, size: 0.09, len: 0.1, life: 0.12, light: [0xff5050, 2.2] },
        arc:      { kind: 'arc', colour: 0x7fd8ff, core: 0xe8faff, size: 0.05, len: 0.12, life: 0.08, light: [0x8fe0ff, 1.6] },
        pulse:    { kind: 'plasma', colour: 0x4fe8d8, core: 0xd8fff8, size: 0.06, len: 0.07, life: 0.05, light: [0x60f0e0, 1.3] },
        coil:     { kind: 'coil', colour: 0x8fe0ff, core: 0xf0fcff, size: 0.07, len: 0.1, life: 0.08, light: [0x8fe0ff, 1.6], charged: 2.2 },
        // 2026-11-21 new weapons [CLAUDE]; the Kestrel and Gremlin take the Carbine's (CONFIG.weaponAnim)
        blaster:  { kind: 'plasma', colour: 0x6fc8ff, core: 0xe8faff, size: 0.08, len: 0.09, life: 0.07, light: [0x7fd0ff, 1.8] },
        welder:   { kind: 'jet', colour: 0x2f6cff, core: 0xd8e8ff, size: 0.035, len: 0.06, light: [0x3a7dff, 1.3] },
        pulseCannon: { kind: 'plasma', colour: 0x5ab8ff, core: 0xe0f4ff, size: 0.16, len: 0.16, life: 0.09, light: [0x6ac0ff, 2.8] },
        rifle:    { kind: 'star', colour: 0xffb850, core: 0xfff0c0, size: 0.12, len: 0.2, life: 0.06, light: [0xffc070, 2.4] },
        simplePistol: { kind: 'star', colour: 0xffc46a, core: 0xfff1c8, size: 0.07, len: 0.09, life: 0.045, light: [0xffc070, 1.6] },
        pocketShotgun: { kind: 'star', colour: 0xff9a3a, core: 0xffe2a0, size: 0.13, len: 0.14, life: 0.07, light: [0xffa050, 2.4] },
        // 2026-11-21 the Hydra: one flash per ammo type loaded (its 'as' gun's kind, sized for the big muzzle) [CLAUDE sizes]
        hydra: { kind: 'plasma', colour: 0x5ab8ff, core: 0xe0f4ff, size: 0.12, len: 0.12, life: 0.06, light: [0x6ac0ff, 2.0] },
        'hydra:light': { kind: 'star', colour: 0xffbe5a, core: 0xfff0c0, size: 0.12, len: 0.18, life: 0.05, light: [0xffc070, 2.2] },
        'hydra:heavy': { kind: 'star', colour: 0xffbe5a, core: 0xfff0c0, size: 0.12, len: 0.18, life: 0.05, light: [0xffc070, 2.2] },
        'hydra:shells': { kind: 'star', colour: 0xff9a3a, core: 0xffe2a0, size: 0.17, len: 0.22, life: 0.07, light: [0xffa050, 2.8] },
        'hydra:fuel': { kind: 'fireball', colour: 0xff7a20, core: 0xffd070, size: 0.11, len: 0.16, light: [0xff8a30, 1.8] },
        'hydra:plasma': { kind: 'plasma', colour: 0x4fe8d8, core: 0xd8fff8, size: 0.09, len: 0.09, life: 0.05, light: [0x60f0e0, 1.5] },
        'hydra:flare': { kind: 'flare', colour: 0xff3a4a, core: 0xffd0d0, size: 0.12, len: 0.12, life: 0.12, light: [0xff5050, 2.4] }
      }
    },
    texture: {
      size: 64,            // px per tile (crisp, nearest-pixel filtering, like the ship)
      texelsPerMetre: 400, // the ship is 32 px/m; weapons sit 0.5 m from the eye, so they need about 12x more
      seed: 11
    },
    wear: {
      edge: 1.55,          // bevelled edges are this much brighter (paint rubbed off the corners)
      bumpScale: 0.012, shininess: 38, specular: 0x5a5a5a
    },
    // Placeholder colours (the old box viewmodel colours) until Laurent sets the weapons' palette
    colours: {
      btGrey: 0x2e3134,     // 2026-11-17 (Laurent): Blue Tint body dark grey instead of olive [CLAUDE: the shade]
      gelPurple: 0x9b30ff,  // 2026-11-17 (Laurent): Sealing Gel Can bright purple with white accents [CLAUDE: the shades]
      gelWhite: 0xf2f2f2,
      tapeBlue: 0x2f6cc8,   // 2026-11-21 (Laurent): the Fast Mag's blue tape [CLAUDE: the shade]
      battTeal: 0x14e8c8,   // 2026-11-17 (Laurent): Batteries neon teal, to tell them from the Bolts in the grid [CLAUDE: the shade]
      frame: 0x5b6266, slide: 0x34393c, polymer: 0x262827, accent: 0xc87a2a, steel: 0x6d7275,
      glove: 0x2b2824, sleeve: 0x4a4d48, cuff: 0x1f1f1d,
      // Military set (Whisper options, later the Military Carbine): placeholders until Laurent sets them
      od: 0x4b5233,        // olive drab paint
      black: 0x26282a,     // black painted steel (chips show bare metal)
      // R372 / R373 (Weapon Overhaul): placeholders until Laurent sets them
      p9Wood: 0x5a3220,    // the magnum's worn grip (brown bakelite since 2026-11-17: no wood in space)
      akWood: 0x6e3a1c,    // the AK-style Carbine's furniture (brown bakelite since 2026-11-17: no wood in space)
      stencil: 0xb3a982,   // buff stencil band
      leather: 0x5a3a24,   // 2026-11-16 (Storage item models): brown leather (Leather Pouch, pirate bag trim); placeholder until Laurent sets it
      // Space pirate set (Round 37: Bulkhead 12 and Furnace options; scavenger, fire, occult): placeholders until Laurent sets them
      oxblood: 0x6e2a1e,   // dark red salvaged paint
      scrap: 0x59594f,     // grey-green salvaged hull plate
      soot: 0x3a3632,      // scorched steel (temper colours and soot are in the 'scorch' texture)
      brass: 0x9a7a3a,     // brass fittings
      bone: 0xcabf9f,      // bone grips, charms, painted sigils
      wrap: 0x5a2420,      // dark red cord wrap
      hazard: 0xb8902a,    // old hazard-stripe yellow on salvaged plate
      ember: 0xff7a2a,     // pilot light glow
      darkRed: 0x1c0806,   // Round 37: Bulkhead B, "much, much darker" than oxblood
      handRed: 0xa8231c,   // R152: the pirates' symbol, a painted red hand (pixel decal)
      blood: 0x380c08,     // R151 (darkened with Bulkhead B): old dried blood smears (Bulkhead B)
      // LysCo set (Round 38: Cutting Torch and Hammer options; industrial pragmatism, LysCo branding): placeholders until Laurent sets them
      lysBody: 0x48545b,   // slate blue-grey equipment paint
      lysSafety: 0xc8862a, // safety orange (fuel bottles, handles, bands)
      lysWhite: 0xe8e6de,  // the LysCo logo's "Lys" on dark paint (Laurent)
      lysInk: 0x141414,    // 2026-11-22: the logo's "Lys" on light surfaces (Laurent's black version)
      lysLogoOrange: 0xffa300, // 2026-11-22: the logo's striped "CO" (Laurent's logo file, #FFA300)
      copper: 0x9a5a34,    // torch tips
      // Round 39 (Flare Gun and Shiv options): placeholders until Laurent sets them
      flareOrange: 0xf0641a, // "bright orange" (Laurent): the Flare Gun's plastic or paint
      flareRed: 0xa8261c,    // the flare cartridge's case
      shivRag: 0x6a604c,     // Shiv B: dirty rag wrap
      shivTape: 0x55585a,    // Shiv C: grey tape wrap
      // Round 40 (Axe options, "an ordinary fireman's axe"): placeholders until Laurent sets them
      axeRed: 0xa01e16,      // fire axe red paint
      axeWood: 0x8a5e36,     // unused since 2026-11-17 (no wood; option A's handle is black polymer)
      axeYellow: 0xd2a422,   // fibreglass handle
      // 2026-11-17 (Laurent: "a burgundy/brown rusted piece of metal"): the Crowbar, 'rusty' texture
      crowbarRust: 0x5e2422, // burgundy rust (the bar)
      crowbarBrown: 0x4a2c1c, // brown rust (the bends, the claw and the chisel)
      // Crowbar C (2026-11-17, Laurent's photo of a blue wrecking bar): blue enamel over the bar, the hook worn to dark steel
      crowbarBlue: 0x23367a,  // the paint (chips show rust: BAR_RUST in weapon-kit.js 'bluebar')
      crowbarSteel: 0x3c3e42, // dark forged steel where the paint is gone (the hook and claw)
      // Round 41 (Plasma Charge weapons: Arc Pistol, Plasma Repeater, Coil Rifle): placeholders until Laurent sets them
      plasma: 0x4fb8e2,      // plasma glow (the box viewmodels' glow colour); 'plasma' texture, emissive
      sciWhite: 0xc9cfcf,    // Arc Pistol: off-white sci-fi shell
      sciDark: 0x2a3034,     // Arc Pistol: dark grey frame and inner parts
      synthSkin: 0xb8a294,   // Plasma Repeater: the cyborg arm's synthetic skin
      cableRed: 0x8a2a20,    // loose wires (red, blue)
      cableBlue: 0x2a4a72,
      wire: 0xb0703a,        // copper windings ('winding' texture; the box viewmodels' copper)
      // Coil Rifle rework (Round 41, "frankenstein-esque, salvage and tesla coils"; mad-science lab parts): placeholders
      porcelain: 0xe2dac4,   // glazed insulators, gauge faces
      bakelite: 0x3c2518,    // old brown phenolic: grips, stock, knobs, receiver
      magnet: 0xa8582c,      // enamelled copper magnet wire ('coilwire')
      glass: 0xb8d8d0,       // glass tubes and jars (see-through)
      hide: 0x67705e,        // option C: grey-green stitched leather
      galv: 0x8a8e8c,        // galvanised steel plate, stitches
      copperSheet: 0xb8744a, // option B: copper sheet on the receiver
      // Coil Rifle loop 4 (from Laurent's reference pictures): placeholders
      shroud: 0x9ca487,      // option D: pale green painted rails, stock and cell (reference 1)
      cableGreen: 0x3a6a32,  // green loose wire (reference 1)
      coilOlive: 0x52482e,    // option G: olive-tan stock, lower receiver and handguard (Laurent's picture, 2026-11-21) [CLAUDE shade]
      shotOlive: 0x3b4036,   // 2026-11-28: Bulkhead look D, the combat shotgun's olive-black receiver (Laurent's picture) [CLAUDE shade]
      coilWood: 0x5a3422,     // option E: dark reddish stock, grip and forend (reference 2); bakelite since 2026-11-17 (no wood)
      // Round 49 (item models, military look R192; some meds Pirate or LysCo motifs): placeholders until Laurent sets them
      medCream: 0xd8d0b8,    // med labels and pill-bottle bodies
      medRed: 0xa82a22,      // the medical cross
      brassCase: 0xb08a3e,   // cartridge cases showing in an open ammo box
      cardboard: 0x7a6a4a,   // ammo box card
      // Round 54 batch 5 (Valuables), placeholders: the Sun Amulet's gold [R222], the MRE's military green [R222], water
      gold: 0xc99a34, mreGreen: 0x4e5a2c, water: 0x5f8fae,
      // 2026-11-21 look C of the eight new weapons (models/new-weapons-c.js), shades taken from Laurent's reference pictures [CLAUDE]
      welderBlue: 0x2f5a9a,  // Welder C: blue enamel body
      // Welder D (2026-11-21, Laurent's two pictures of an orange flame pistol) [CLAUDE shades from them]
      welderOrange: 0xd2611c, // the armoured shroud (plastic: pale scuffs read as the picture's chalky wear)
      welderDark: 0x2b2c2b,   // frame, grip, rubber panels, the inner core seen through the window
      welderCan: 0x3a3e38,    // the canister's dark grimy shell
      welderLabel: 0x7d827a,  // the canister's grey label
      welderHose: 0x1c1d1e,   // black braided hoses and rubber straps
      welderYellow: 0xe0ae1e, // the warning triangle on the rubber panels
      coilSilver: 0xb4b8bc,  // Pulse Cannon C: the ribbed coil, ring knobs (reference 1)
      sciRed: 0xc8302a,      // red parts: Gremlin C trigger and muzzle dots, Kestrel C levers, Pulse Cannon C chevrons
      // Pocket shotgun C (2026-11-21, Laurent: "let's use this colour scheme", a yellow and black toy blaster picture) [CLAUDE shades from it]
      pocketRed: 0x8e2a20,    // the shells' red hulls
      pocketShroud: 0xeca212, // yellow shroud over the barrels
      pocketHex: 0xb07a0c,    // the hexagon recesses moulded in the shroud, a darker yellow
      pocketSteel: 0x2a2c2e,  // black: frame, tang, chamber block, barrels, sights
      pocketGrey: 0xa4a9ab,   // light grey breech drum
      pocketBrown: 0x26282a,  // the grip, back strap and grip pads: black (Laurent 2026-11-21, "have the handle be black"; was brown 0x6a4026; key name kept)
      smgTan: 0x3a3d40,      // Kestrel C: receiver; dark grey since 2026-11-21 (Laurent, was sand 0xc4b28c)
      smgOlive: 0x8e8058,    // Kestrel C: olive-tan grip
      slateDark: 0x3a3f45,   // Slate-1: the dark slate housing and frame (reference 5)
      slateLight: 0x6a7076,  // Slate-1: the lighter slide
      slateTeal: 0x3fb8b0,   // Slate-1: the front sight dot
      rifleBrown: 0x7e4a2c,  // Rifle C: stock and forend, brown bakelite (reference 6 shows wood; nothing in the game is wood)
      rifleGlow: 0x3fb0d0,   // Rifle C: the thin glowing line on the handguard
      // 2026-11-21 the Hydra (Laurent's reference pictures) [CLAUDE shades]
      hydraBody: 0x2e3236,   // dark gunmetal body
      hydraPlate: 0x7a7f84,  // the lighter steel plates and the muzzle shroud
      hydraBlack: 0x1c1e20,  // the lower frame, grips and stock
      hydraYellow: 0xe2b21c, // the warning triangles and the radiation mark
      hydraOrange: 0xd2702a, // the caution lettering
      hydraHose: 0x6a4a2c    // the brown braided hoses
    },
    glassOpacity: 0.32,      // glass parts: how much of the glass you see (0 clear, 1 solid)
    emberGlow: 1.4,        // emissive strength of 'ember' and 'plasma' parts (pilot lights, plasma): they glow in the dark
    budget: { weapon: 1500, hand: 700, bulkhead: 2200, furnace: 2300, coil: 3000, hydra: 5000, welder: 3500 }, // triangles (3D Assets defaults: viewmodel 500 to 1,500); welder 3,500: look D, the canister, hoses and window (2026-11-21) [CLAUDE]; Round 41: the reworked Coil Rifle gets 3,000 for its lab-part detail
    // R143: a faint short-range light near the eye so a little light reaches the weapon in the dark.
    // Its reach is short, so walls more than about a metre away get almost none of it.
    fill: { colour: 0xcfc4ac, intensity: 1.1, distance: 0.9, decay: 2, offset: [0.1, 0.06, -0.05] }
  },
  // ---- Round 43: Astropod animation (src/anim/astropod-anim.js). Phase 4: procedural insect motion (R177, R178) ----
  anim: {
    // ---- 2026-11-11: first-person gun motion (src/anim/viewmodel-anim.js). Laurent: reloads with working hands
    // ---- 2026-11-28 (Laurent: "polish all of the Furnace's animations so it's worthy of its epic status"): Furnace-only motion
    // on top of the shared sway, walk, sprint and reload (viewmodel-anim.js furnaceMotion; weapons.js animateModel). [CLAUDE: every number]
    furnace: {
      // Ignition: the first moment of a burst shoves the gun back and lifts the muzzle (the pressure hits), then it settles into the hold
      surge: { back: 0.035, pitch: 0.07, roll: 0.03 },          // spring impulses (m, rad) on the frame the flame lights
      // Holding the trigger: a heavy low rumble (on top of the hold push and shake in recoil.furnace), building over ramp s
      rumble: { freq: 3.1, pitch: 0.006, yaw: 0.005, roll: 0.012, lift: 0.0025, ramp: 0.5, pressure: 0.008 }, // pressure: m more push back at full heat
      // Letting go: the gun sinks forward and down as the pressure drops, a small overshoot back
      release: { forward: 0.022, pitch: -0.045 },
      // Heat (0..1): builds over heatUp s of fire, cools over heatDown s; the pilot glows bigger and brighter with it
      heatUp: 4.0, heatDown: 5.0, heatPilot: 0.6,
      // The pilot light: the face glow. idle flicker in CONFIG.weaponModels.motion.pilotFlicker; sputter: chance per s of a quick flare
      sputter: 0.35, sputterSize: 0.35, firing: 0.35,           // firing: size x while the flame runs
      drawLight: 0.45,                                          // s after the gun comes up: the pilot lights with a stutter (dark first)
      // Reload: the pilot goes out when the tank comes off (reload share out) and relights with a pop when the new one seats (seat);
      // a puff of vapour where the tank leaves
      ventPuff: 5, ventSize: 0.16, relightPop: 0.5
    },
    // (Ballistic first), lag-behind sway, gun-only Ballistic recoil (camera kick numbers in CONFIG.weapons unchanged) ----
    viewmodel: {
      // Mouse sway (every gun): the gun trails the turn, rolls into it, springs back with a small overshoot.
      // Spring: stiffness (1/s^2) and damping (1/s); damping / (2 * sqrt(stiffness)) under 1 = overshoot.
      sway: {
        stiffness: 140, damping: 15,
        lag: 0.012,         // m of sideways trail per rad/s of turn
        lagMax: 0.035,      // m cap
        roll: 0.22,         // rad of roll per m of trail (scaled up below), i.e. tilt into the turn
        rollPerM: 7,        // roll = trail (m) * rollPerM, capped by 'roll'
        yawPerM: 3.5,       // muzzle lags behind the turn: rad per m of trail
        pitchPerM: 3.0,     // muzzle lags up / down when looking down / up
        aimScale: 0.22,     // share of the sway kept while aiming down sights
        reloadScale: 0.6,   // share kept during a reload
        weight: { p9: 1.0, muncher: 0.8, whisper: 0.8, flare: 0.8, arc: 0.85, carbine: 1.0, torch: 1.0, pulse: 1.1, coil: 1.2, bulkhead: 1.25, furnace: 1.35 }
                            // heavier = trails further and settles slower (stiffness / weight)
      },
      // 2026-11-18 (Laurent): idle sway of the arms and weapon, with an irregular wiggle so it never repeats the same motion.
      // Each channel is smooth random noise (new random target every 1 / rate s, each stretch a random length) in two
      // layers, plus a slow breath whose length changes every breath. Scaled by sway.weight (heavier = wider, slower).
      // Every gun and melee weapon; amounts [CLAUDE]
      idle: {
        pos: [0.004, 0.003, 0.0015],    // m at most: right, up, forward
        rot: [0.010, 0.012, 0.016],     // rad at most: pitch, yaw, roll
        rate: 0.45,                     // slow layer: new targets per second (each stretch 0.6x to 1.6x as long)
        fine: 0.3, fineRate: 1.6,       // the quicker small wiggle on top: its share and rate
        breath: { period: [3.4, 5.2], depth: [0.5, 1.2], up: 0.0013, pitch: 0.005 }, // s per breath and its depth (both picked anew each breath), m up and rad
        weight: { p9: 0.9, muncher: 0.8, whisper: 0.8, flare: 0.8, arc: 0.9, carbine: 1.1, torch: 1.1, pulse: 1.2, coil: 1.3, bulkhead: 1.35, furnace: 1.45 },
                                        // missing ids = 1; amounts x weight, rates / sqrt(weight)
        aimScale: 0.3,                  // share kept while aiming down sights
        moveScale: 0.6,                 // share kept while walking
        reloadScale: 0.5,               // share kept during a reload
        ease: 4                         // how fast those shares blend (1/s)
      },
      // Ballistic recoil, gun only: each shot kicks the gun back into the hand, flips the muzzle up, with a random
      // roll and side kick, then a spring brings it back. Amounts are about the peak of one shot (m / rad).
      recoil: {
        // R371 / R372 Weapon Overhaul: the magnum flips hard and settles slowly [CLAUDE]; was 0.022 / 0.004 / 0.16 / 0.05 / 0.03, 320 / 24
        p9:       { back: 0.05, up: 0.012, pitch: 0.5, roll: 0.1, yaw: 0.05, stiffness: 190, damping: 16 },
        muncher:  { back: 0.022, up: 0.004, pitch: 0.16, roll: 0.05, yaw: 0.03, stiffness: 320, damping: 24 }, // the old P-9 kick (R372)
        whisper:  { back: 0.012, up: 0.002, pitch: 0.07, roll: 0.025, yaw: 0.015, stiffness: 360, damping: 26 },
        // R373: AK style, a heavy shove each round; on full auto they stack into a shudder [CLAUDE]; was 0.016 / 0.003 / 0.06 / 0.03 / 0.02
        carbine:  { back: 0.03, up: 0.006, pitch: 0.16, roll: 0.06, yaw: 0.045, stiffness: 260, damping: 21 },
        bulkhead: { back: 0.05, up: 0.01, pitch: 0.3, roll: 0.08, yaw: 0.04, stiffness: 150, damping: 17 },
        // Round 48: every other gun. hold: while the flame runs (push m back, shake per frame); charge: tremble at full charge
        flare:    { back: 0.02, up: 0.005, pitch: 0.2, roll: 0.05, yaw: 0.03, stiffness: 220, damping: 19 },   // a soft, big pop
        arc:      { back: 0.008, up: 0.002, pitch: 0.05, roll: 0.04, yaw: 0.03, stiffness: 420, damping: 26 }, // a sharp snap
        pulse:    { back: 0.007, up: 0.002, pitch: 0.025, roll: 0.02, yaw: 0.015, stiffness: 380, damping: 26 }, // 10 shots/s: they stack into a buzz
        coil:     { back: 0.014, up: 0.003, pitch: 0.06, roll: 0.03, yaw: 0.02, stiffness: 240, damping: 20, charge: 0.0012 }, // charged shot x3 (chargedKick)
        torch:    { back: 0, up: 0, pitch: 0, roll: 0, yaw: 0, stiffness: 300, damping: 24, hold: { push: 0.006, shake: 0.0007 } },
        furnace:  { back: 0, up: 0, pitch: 0, roll: 0, yaw: 0, stiffness: 200, damping: 18, hold: { push: 0.014, shake: 0.0016 } },
        aimScale: 0.55      // share of the rotation kept while aiming (keeps the sights near the crosshair); the push back is kept in full
      },
      // Reloads with the left hand (Ballistic). Times are shares of the reload (CONFIG.weapons reloadTime / shellTime),
      // so the rules decide how long it takes and the motion fits it. Empty: the slide (or charging handle) is racked too,
      // inside the same time (Laurent: "Rack, same time").
      reload: {
        handEase: 10,       // 1/s: how fast the left hand settles back after a reload is cut short or a shell reload ends
        poseEase: 7,        // 1/s: how fast the gun tilts in and back out
        // 2026-11-28 (Laurent: "have each reload that raises the weapon instead keep the weapon on the same height while the reload animation happens"):
        // true = the up / down part (y) of every reload pose below (pose, ejectPose, twistPose, flick) is not used; the gun still tilts and moves in or out
        keepHeight: true,
        gravity: 6,         // m/s^2 the dropped magazine falls with (in the gun's space; it leaves the screen)
        dropSpeed: 0.5,     // m/s it leaves the well with
        curl: [-0.75, -1.0, -0.8], // rad per finger joint when holding a magazine or the slide (0 = straight)
        shoulder: [-0.24, -0.42, 0.12], // m, camera space: the left forearm points toward here while the hand is off the gun
        guns: {
          // kind: pistol | rifle | shell. pose: gun tilt at full reload [x, y, z m, pitch, yaw, roll rad].
          // pouch: where the hand goes for a new magazine, from the magazine well (m, gun space, off screen).
          // times: out = magazine released; fetch = hand at the pouch; entry = new mag at the well; seat = mag in (magIn);
          // home = hand back on the gun. Empty adds: grab = hand on the slide; pull = slide pulled; release (rack).
          // rack: palm centre on the slide [x, y, z] and the hand's fingers direction [x, y, z]; pull: m back.
          // (Before 2026-11-25) R372: the magnum loaded one round at a time through the gate on the right (shell kind, like the Bulkhead):
          // the gun turns its right side toward you, each round comes up from the pouch into the gate [CLAUDE pose]
          // 2026-11-25 (Laurent: "fix the P-9's reload animation so it actually looks like a revolver reloading", then "it should open
          // more like this image": a swing-out cylinder): kind 'revolver', one round per shellTime (the rules' 0.55 s; the motion fits
          // it). First round: the cylinder flicks out to the left on its crane with the muzzle tipped up, the left palm punches the
          // ejector rod and the spent cases drop, the gun tips back down and the first round goes in. Every round after: the hand
          // fetches a round and pushes it into the next empty chamber (the one most out to the left first). The cylinder swings shut
          // when the reload ends or is cut short (firing, sprinting). [CLAUDE: poses, times, distances]
          // pose: the gun while loading; ejectPose: the gun while the cases drop (same layout: [x, y, z m, pitch, yaw, roll rad]).
          // times (shares of one round): eject (first round only): open = [start, end] of the swing out; rod = [reach, punched, back];
          // tip = [start, end] of the turn from ejectPose to pose. first / next: fetch = hand at the pouch; hover = the round just
          // behind its chamber; seat = in (shellIn).
          // craneTurn: rad the crane swings; closeRate: 1/s it swings shut after; rodPush: m the rod and the cases lift;
          // caseKick: m/s the cases leave backward, caseSpread: m/s outward (they then fall); caseLife: s they show.
          p9: { kind: 'revolver', pose: [-0.07, 0.08, 0.08, 0.5, 0.5, -0.2], ejectPose: [-0.06, 0.09, 0.06, 1.0, 0.5, -0.1],
            pouch: [-0.08, -0.29, 0.09], shoulder: [-0.24, -0.42, 0.12],
            times: { eject: { open: [0.0, 0.14], rod: [0.17, 0.25, 0.33], tip: [0.33, 0.48] },
              first: { fetch: 0.62, hover: 0.8, seat: 0.94 }, next: { fetch: 0.42, hover: 0.72, seat: 0.92 },
              twist: { turn: [0.0, 0.42], fetch: 0.62, hover: 0.82, seat: 0.95 } }, // twist: a round that starts with the wrist twist (turn = the half turn)
            // 2026-11-25 (Laurent: after the first 3 rounds "another small wrist twist to rotate the opening to the 3 unloaded bullets"):
            // when no empty chamber is out on the hand's side (outwardness, cos of its angle, above twistAt), the next round starts
            // with the thumb turning the cylinder half a turn while the wrist rolls by twistPose (added at the middle of the turn)
            // 2026-11-25 (Laurent: "add a stronger wrist flick towards the right to close the cylinder while pointing slightly upwards to
            // close off the reload"): after a reload that ran to the end (not one cut short), the gun flicks right and a little up
            // (pose added on top, [x, y, z m, pitch, yaw, roll rad]: pitch + = muzzle up, yaw and roll - = to the right), out by
            // `out` of `time` s and back by the end; the cylinder is shut by `close` of it. [CLAUDE: amounts]
            flick: { time: 0.34, out: 0.3, close: 0.26, pose: [0.02, 0.015, 0.0, 0.22, -0.4, -0.75] },
            twistAt: -0.2, twistPose: [0.0, 0.01, 0.01, 0.08, -0.15, 0.6], // 2026-11-25 (Laurent: "Increase the motion of the wrist twist a bit and make it more smooth"): was roll 0.4 over 0.28 of the round
            craneTurn: 1.75, closeRate: 7, rodPush: 0.02, caseKick: 0.25, caseSpread: 0.12, caseLife: 0.45,
            // hand (m and directions, gun space): carry = palm centre from the round it holds; rod = palm centre from the rod's tip
            // (the palm punches it back); hover = m behind its chamber the round waits before it goes in
            hand: { carry: [-0.007, -0.065, 0.015], carryFingers: [0.22, 0.85, -0.28], carryPalm: [0.48, -0.43, -0.76],
              rod: [0, 0, -0.016], rodFingers: [0, 1, 0], rodPalm: [0, 0, 1], hover: 0.045 } },
          // the Mulcher keeps the old P-9 magazine reload (R372)
          muncher: { kind: 'pistol', axis: [0, -0.96, 0.28], pose: [-0.03, 0.03, 0.03, 0.22, 0.15, 0.35], pouch: [-0.12, -0.3, 0.16],
            times: { out: 0.06, fetch: 0.34, entry: 0.62, seat: 0.7, home: 0.92 },
            empty: { out: 0.05, fetch: 0.28, entry: 0.5, seat: 0.57, grab: 0.68, pull: 0.78, release: 0.8, home: 0.97 },
            rack: [-0.004, 0.062, 0.02], rackFingers: [1, -0.6, 0.15], pull: 0.03, slideLock: true },
          whisper: { kind: 'pistol', axis: [0, -0.96, 0.28], pose: [-0.03, 0.03, 0.03, 0.22, 0.15, 0.35], pouch: [-0.12, -0.3, 0.16],
            times: { out: 0.06, fetch: 0.34, entry: 0.62, seat: 0.7, home: 0.92 },
            empty: { out: 0.05, fetch: 0.28, entry: 0.5, seat: 0.57, grab: 0.68, pull: 0.78, release: 0.8, home: 0.97 },
            rack: [-0.002, 0.05, 0.064], rackFingers: [1, -0.6, 0.15], pull: 0.03, slideLock: true },
          carbine: { kind: 'rifle', axis: [0, -1, 0.06], pose: [-0.08, 0.13, -0.02, 0.05, 0.1, 0.38], pouch: [-0.16, -0.32, 0.2],
            times: { out: 0.07, fetch: 0.36, entry: 0.62, seat: 0.7, home: 0.93 },
            empty: { out: 0.06, fetch: 0.3, entry: 0.5, seat: 0.57, grab: 0.69, pull: 0.79, release: 0.81, home: 0.97 },
            rack: [0.012, 0.078, -0.07], rackFingers: [1, -0.9, 0.1], pull: 0.05 },
          // Shell by shell: each shell is its own cycle of shellTime: fetch, push into the port, back down
          bulkhead: { kind: 'shell', pose: [-0.07, 0.1, -0.07, 0.0, 0.05, 0.7], pouch: [-0.12, -0.3, 0.14], port: [0, -0.03, -0.1],
            times: { fetch: 0.0, entry: 0.42, seat: 0.62, away: 1.0 } },
          // Round 46: Fuel and Plasma guns. kind 'mag' with part: which pivot comes off (power cell 'mag', fuel 'tank'), along axis.
          // arc: m the new part swings out to the left on its way in. handOut: the hand takes the old part off and carries it
          // away (fuel bottles and tanks) instead of letting it drop. No empty extras (no slide or bolt to rack).
          torch: { kind: 'mag', part: 'tank', handOut: true, axis: [0, 1, 0.15], pose: [-0.08, 0.1, -0.02, 0.05, 0.1, 0.3], pouch: [-0.16, -0.36, 0.2], arc: 0.1,
            times: { out: 0.08, fetch: 0.36, entry: 0.64, seat: 0.74, home: 0.94 } },          // the bottle lifts off the top
          furnace: { kind: 'mag', part: 'tank', handOut: true, axis: [0, -1, 0.2], pose: [-0.05, 0.03, -0.1, 0.12, 0.25, 0.3], pouch: [-0.18, -0.34, 0.12], arc: 0.06,
            times: { out: 0.07, fetch: 0.34, entry: 0.64, seat: 0.74, home: 0.94 } },          // the whole tank drops off the back
          flare: { kind: 'break', pose: [-0.04, 0.05, 0.0, 0.05, 0.2, 0.3], pouch: [-0.12, -0.3, 0.16], press: [0, -0.032, -0.07], entry: 0.065, hover: 0.035, arc: 0.06, shoulder: [-0.42, -0.06, 0.0],
            times: { open: [0.0, 0.12], out: 0.14, fetch: 0.4, entry: 0.6, seat: 0.7, close: [0.78, 0.84], home: 0.96 } },
            // Round 47: loads from the top. press: palm point under the barrel (barrel space) that lifts it shut; entry: m above
            // the breech (along the barrel) where the new flare lines up before it drops in; shoulder: the forearm runs out to the
            // left from over the gun, so it doesn't cover the breech
          // 2026-11-21 (Laurent: full-size Plasma Charge on the Arc Pistol): the cell stands in a well in front of the trigger guard.
          // It drops straight down; the gun turns its muzzle left and shows its left side in profile so the well is in view; the hand
          // brings the new cell up from below and pushes it in [CLAUDE pose]. Was: axis [0, -0.96, 0.28] (in the grip), pose [-0.03, 0.03, 0.03, 0.22, 0.15, 0.35]
          arc: { kind: 'mag', axis: [0, -1, 0], pose: [-0.06, 0.04, 0.0, 0.05, 0.7, 0.45], pouch: [-0.12, -0.3, 0.2], arc: 0.05,
            times: { out: 0.06, fetch: 0.34, entry: 0.62, seat: 0.72, home: 0.93 } },
          pulse: { kind: 'mag', axis: [0, -1, 0], pose: [-0.08, 0.12, -0.02, 0.05, 0.1, 0.38], pouch: [-0.16, -0.32, 0.2],
            times: { out: 0.07, fetch: 0.36, entry: 0.62, seat: 0.7, home: 0.93 } },           // cell under the forearm
          coil: { kind: 'mag', axis: [0, -1, 0], pose: [-0.05, 0.05, -0.09, 0.08, 0.2, 0.32], pouch: [-0.16, -0.32, 0.16],
            times: { out: 0.07, fetch: 0.36, entry: 0.62, seat: 0.7, home: 0.93 } },            // the jars behind the grip
          // 2026-11-21 new weapons whose reload differs from the gun they move like (CONFIG.weaponAnim) [CLAUDE poses]:
          // the rifle loads through the top (the gun rolls its top toward you); the Pulse Cannon swaps the cell under the receiver
          rifle: { kind: 'shell', pose: [-0.06, 0.07, -0.05, 0.2, 0.08, -0.35], pouch: [-0.12, -0.3, 0.14], port: [0, 0.058, -0.04], // port y 0.052 -> 0.058: look C's receiver top (2026-11-21)
            times: { fetch: 0.0, entry: 0.42, seat: 0.62, away: 1.0 } },
          pulseCannon: { kind: 'mag', axis: [0, -1, 0], pose: [-0.07, 0.1, -0.05, 0.05, 0.08, 0.5], pouch: [-0.16, -0.32, 0.18],
            times: { out: 0.07, fetch: 0.36, entry: 0.62, seat: 0.7, home: 0.93 } },
          // 2026-11-21 look C (Laurent: "the mag loads into the handle"): the magazine comes out of the grip along its slant
          smg: { kind: 'rifle', axis: [0, -0.96, 0.28], pose: [-0.06, 0.08, 0.0, 0.18, 0.15, 0.38], pouch: [-0.14, -0.3, 0.18],
            times: { out: 0.07, fetch: 0.36, entry: 0.62, seat: 0.7, home: 0.93 },
            empty: { out: 0.06, fetch: 0.3, entry: 0.5, seat: 0.57, grab: 0.69, pull: 0.79, release: 0.81, home: 0.97 },
            rack: [0.024, 0.06, -0.04], rackFingers: [1, -0.9, 0.1], pull: 0.04 },
          // look C (2026-11-21): the magazine in front of the guard, straight down (was behind the grip, axis [0, -0.99, -0.12])
          bullpup: { kind: 'rifle', axis: [0, -1, 0], pose: [-0.08, 0.12, -0.02, 0.05, 0.12, 0.4], pouch: [-0.16, -0.32, 0.2],
            times: { out: 0.07, fetch: 0.36, entry: 0.62, seat: 0.7, home: 0.93 },
            empty: { out: 0.06, fetch: 0.3, entry: 0.5, seat: 0.57, grab: 0.69, pull: 0.79, release: 0.81, home: 0.97 },
            rack: [0.026, 0.06, -0.12], rackFingers: [1, -0.9, 0.1], pull: 0.04 },
          // look C (2026-11-21): the Welder's cell leans back in a socket on top (NewWeaponsC.WELD.LEAN 0.7) and lifts out along it;
          // the Torch's hold otherwise. The Pocket shotgun C's barrels are longer, so the palm lifts them shut further forward.
          welder: { kind: 'mag', part: 'tank', handOut: true, axis: [0, -1, 0], // look D: the canister (the Plasma Charge) drops out of its collar (look C lifted it out along [0, 0.76, 0.64])
            pose: [-0.08, 0.1, -0.02, 0.05, 0.1, 0.3], pouch: [-0.16, -0.36, 0.2], arc: 0.1,
            times: { out: 0.08, fetch: 0.36, entry: 0.64, seat: 0.74, home: 0.94 } },
          pocketShotgun: { kind: 'break', pose: [-0.04, 0.05, 0.0, 0.05, 0.2, 0.3], pouch: [-0.12, -0.3, 0.16], press: [0, -0.009, -0.064], entry: 0.065, hover: 0.035, arc: 0.06, shoulder: [-0.42, -0.06, 0.0],
            times: { open: [0.0, 0.12], out: 0.14, fetch: 0.4, entry: 0.6, seat: 0.7, close: [0.78, 0.84], home: 0.96 } },
          simplePistol: { kind: 'pistol', axis: [0, -0.96, 0.28], pose: [-0.03, 0.03, 0.03, 0.22, 0.15, 0.35], pouch: [-0.12, -0.3, 0.16],
            times: { out: 0.06, fetch: 0.34, entry: 0.62, seat: 0.7, home: 0.92 },
            empty: { out: 0.05, fetch: 0.28, entry: 0.5, seat: 0.57, grab: 0.68, pull: 0.78, release: 0.8, home: 0.97 },
            rack: [-0.002, 0.045, 0.03], rackFingers: [1, -0.6, 0.15], pull: 0.03, slideLock: true }            // the jars behind the grip
        }
      },
      // ---- 2026-11-12: sprinting with a gun (Laurent: lowered and tilted; fire or aim stops the sprint, short delay;
      // sprinting cancels a reload). Numbers are Claude defaults. ----
      // 2026-11-21 (Laurent): low ready: L toggles it; aim, fire or melee untoggles it; the gun also drops into it while its
      // barrel would clip into a wall or prop, and comes back up when there is room. [CLAUDE numbers]
      lowReady: {
        inTime: 0.2,        // s for the gun to go down
        outTime: 0.16,      // s to come back up (fire and aim wait for it)
        fireBelow: 0.2,     // the gun counts as up once the blend is below this share
        bufferTime: 0.35,   // s a fire press made while it comes up is kept, then fires
        clip: { margin: 0.04, release: 0.12 }, // m: goes down when a wall is closer than the muzzle + margin, back up at + release
        // Added to the hip pose: [x, y, z m, pitch, yaw, roll rad]; pitch < 0 = muzzle down
        // 2026-11-21 (Laurent, four photos): pistols are raised instead, muzzle up by the face: two-handed (pistol), or
        // one-handed while the left hand is off the gun (pistolOne). Long guns keep pose A (dropped low).
        pose: {
          pistol:    [0.01, 0.07, 0.12, 1.3, 0.05, -0.05],  // upright by the face, both hands on the grip (tuned on screen)
          pistolOne: [0.04, 0.06, 0.1, 1.2, -0.1, -0.25],   // one hand, turned to show the gun's side
          long:      [0, -0.04, 0.06, -0.6, 0.1, 0.1]
        },
        // 2026-11-21 (Laurent): every new gun gets its type's pose (unlisted guns fell back to the pistol one). Kestrel and HYDRA
        // keep the raised pistol pose on purpose (Laurent likes it on them).
        kind: { p9: 'pistol', whisper: 'pistol', flare: 'pistol', arc: 'pistol', muncher: 'pistol',
          blaster: 'pistol', simplePistol: 'pistol', pocketShotgun: 'pistol', smg: 'pistol', hydra: 'pistol',
          carbine: 'long', bulkhead: 'long', torch: 'long', furnace: 'long', pulse: 'long', coil: 'long',
          welder: 'long', pulseCannon: 'long', rifle: 'long', bullpup: 'long' }
      },
      sprint: {
        inTime: 0.22,       // s for the gun to go down into the sprint pose
        outTime: 0.18,      // s to come back up when the sprint ends (fire / aim / melee only work once it is up)
        fireBelow: 0.2,     // the gun counts as up (can fire, aim, melee) once the sprint blend is below this share
        bufferTime: 0.35,   // s a fire or melee press made while the gun is still down is kept, then fires when it is up
        // Pose at full sprint, added to the hip pose: [x, y, z m, pitch, yaw, roll rad]. Pitch < 0 = muzzle down,
        // yaw > 0 = muzzle left (inward), roll > 0 = top tips left.
        pose: {
          pistol: [-0.04, -0.19, -0.1, -0.45, 0.08, 0.12], // pistols: dropped low in front, a little tilt (Laurent: lower, the wrists looked broken; picked by measured wrist bend)
          long:   [-0.01, -0.055, 0.03, -0.35, 0.5, 0.6]     // long guns: low across the body, muzzle down and left
        },
        // 2026-11-21 (Laurent): the new guns added (unlisted guns sprinted as long guns). This list also picks the gun-butt
        // strike and the watch / off-hand Shiv gun-aside pose (pistol or long).
        kind: { p9: 'pistol', whisper: 'pistol', flare: 'pistol', arc: 'pistol',
          blaster: 'pistol', simplePistol: 'pistol', pocketShotgun: 'pistol', muncher: 'pistol',
          carbine: 'long', bulkhead: 'long', torch: 'long', furnace: 'long', pulse: 'long', coil: 'long',
          welder: 'long', pulseCannon: 'long', rifle: 'long', bullpup: 'long', smg: 'long', hydra: 'long' },
        // Running bob in step with the head bob (player bobPhase): up / down once per head bob, side and roll at half rate
        bob: { up: 0.012, side: 0.016, forward: 0.006, roll: 0.06, pitch: 0.05, yaw: 0.04 }
      },
      // 2026-11-28 (Laurent: "Add weapon bobbing when playing is moving"): walking bob, in step with the head bob (player bobPhase),
      // the same shape as the sprint bob but smaller. Grows with your speed (full at walk speed; crouched and slow paces bob less),
      // none in the air or sprinting (the sprint bob takes over). aimKeep: share left while aimed down the sights. blend: per s
      // to fade in and out. Pose units as above: m and rad. Guns, box guns and melee weapons. Numbers [CLAUDE].
      // 2026-11-28 (Laurent: "add some sway to the weapon when moving the mouse or the player moves while ADS"), on top of the
      // hip sway and walking bob kept while aiming (sway.aimScale, walkBob.aimKeep). Scaled by the aim share and sway.weight
      // (heavier guns swing further and settle slower); off during a reload. Visual only: shots still go to the crosshair. [CLAUDE: amounts]
      aimSway: { on: true,
        look: { lag: 0.008, max: 0.03, stiffness: 70, damping: 9, roll: 0.6, side: 0.05 }, // rad the sights trail per rad/s of turn, rad cap,
                            // spring (damping under 2 x sqrt(stiffness): they swing past centre once), roll and m of side shift per rad of trail
        move: { yaw: 0.010, pitch: 0.006, side: 0.0015, up: 0.0012 },  // figure eight at full walk speed: rad, rad, m, m
        strafe: { roll: 0.035, side: 0.003, stiffness: 40, damping: 10 } // lean at full walk speed sideways: rad, m; spring
      },
      walkBob: { on: true, up: 0.007, side: 0.009, forward: 0.003, pitch: 0.02, yaw: 0.012, roll: 0.03, aimKeep: 0.2, blend: 8 },
      // ---- 2026-11-12: bare melee with a gun in hand is a gun-butt strike (Laurent). The hit itself stays instant at the
      // press (rules unchanged); the motion fits CONFIG.melee.cooldown. u = share of the swing time. ----
      bash: {
        times: { wind: 0.07, strike: 0.2, hold: 0.36, home: 1.0 }, // anticipation ends, strike lands, held, back home
        // [x, y, z, pitch, yaw, roll]: wind = the short pull back, hit = the strike
        // Pistols (2026-11-12, Laurent: like the Halo magnum melee): the muzzle tips up and back so the base of the grip
        // leads, and the gun comes down and forward onto the target, one-handed (freeLeft: the left hand drops to guard,
        // camera space m, and guardRot rad).
        // Laurent (2026-11-12): raised first, like a hammer, then brought down: the wind-up lifts the gun and cocks the
        // grip base back over the top, the strike swings it down and forward (strikeEase 'in': it speeds up into the blow).
        // times: own timing (shares of the swing); hitAt: share of the swing when the hit lands (0 = at the press, as
        // before; long guns still hit at the press).
        pistol: { wind: [0.02, 0.16, 0.06, 1.95, 0.25, 0.5], hit: [0.0, -0.05, -0.11, 1.4, 0.35, 0.6], strikeEase: 'in',
                  times: { wind: 0.22, strike: 0.33, hold: 0.47, home: 1.0 }, hitAt: 0.33,
                  freeLeft: true, guard: [-0.16, -0.3, -0.28], guardRot: [0.3, 0, 1.4] },
        long:   { wind: [0.03, 0.015, 0.05, 0.1, -0.25, -0.2], hit: [-0.06, 0.03, -0.12, 0.12, 1.1, 0.5] }        // rifle butt: the gun turns, the back end drives forward
      },
      // ---- 2026-11-12 (Laurent): off-hand Shiv. F with a gun in hand and a Shiv in the other weapon slot: the left hand
      // lets go of the gun, comes up with the Shiv in a reverse grip (blade out of the little-finger side), is raised like
      // a hammer, then stabs forward and down, speeding up into the blow (Laurent: the first stab, with more downward
      // impact like the pistol whip; the slash was worse). The gun stays in the right hand, moved aside. The hit uses the
      // Shiv's damage, reach, noise, whoosh and stamina cost (CONFIG.weapons.shiv, confirmed by Laurent); impact feel =
      // impact.shiv plus impactDown. Numbers and poses: Claude defaults. u = share of the strike time.
      offhand: {
        time: 0.6,          // s for the whole strike (also the melee cooldown after it; x the empty-stamina factor)
        hitAt: 0.34,        // share of the time when the hit lands (about 0.2 s after the press)
        // drop: the gun's left hand is off the gun and out of view; away: the Shiv hand is back down out of view;
        // away..home: the left hand regrips the gun
        times: { drop: 0.1, away: 0.76, home: 1.0 },
        // The Shiv hand's path, camera space: u = share of the time it is reached; at = the fist (m: +x right, +y up,
        // -z forward); blade = where the blade points; knuckles = where the back of the hand faces (made square to the
        // blade); ease = how the segment that ends here eases ('in' speeds up, 'out' slows down, 'inout', 'linear').
        // Blended with quaternions. Hidden before the first key and after the last.
        path: [
          { u: 0.05, at: [-0.2, -0.46, -0.24], blade: [0.2, 0.5, -1], knuckles: [-1, 0, 0] },                       // below the screen, bottom left
          { u: 0.2,  at: [-0.16, 0.07, -0.28], blade: [0.2, 0.65, -0.75], knuckles: [-1, 0.2, 0], ease: 'out' },     // raised high by the left of the face, blade cocked up (eases out at the top)
          { u: 0.34, at: [-0.08, -0.13, -0.37], blade: [0.4, -0.7, -0.6], knuckles: [-0.6, 0.8, 0], ease: 'in' },    // driven down and forward: the blade plunges toward the middle (the hit)
          { u: 0.46, at: [-0.08, -0.14, -0.37], blade: [0.4, -0.72, -0.58], knuckles: [-0.6, 0.8, 0], ease: 'out' }, // stays in
          { u: 0.76, at: [-0.2, -0.46, -0.24], blade: [0.2, 0.5, -1], knuckles: [-1, 0, 0], ease: 'inout' }         // pulled back down out of view
        ],
        impactDown: 0.03,   // m: kick straight down on a hit (flesh or hard), on top of impact.shiv: the blow lands with weight
        drop: [-0.22, -0.45, -0.25],                // camera space m: where the gun's left hand goes (below the screen)
        // the gun, one-handed, moved aside: [x, y, z, pitch, yaw, roll] added to the hip pose while the left hand is away
        gun: { pistol: [0.05, -0.04, 0.04, 0.1, -0.12, -0.25], long: [0.07, -0.05, 0.06, 0.22, -0.25, -0.35] }
      },
      // ---- 2026-11-27 (Laurent): fists. Empty hands (no weapon, or the Shiv thrown and nothing else out): F punches, with
      // bare melee's damage, reach, cooldown, stamina and noise (CONFIG.melee, the same as the gun-butt). src/anim/fists.js.
      // The whole punch takes CONFIG.melee.cooldown s (x the empty-stamina factor); u below are shares of it. ----
      fists: {
        on: true,            // false: empty hands can't melee (as before 2026-11-27)
        alternate: true,     // [FIXED] Laurent 2026-11-27 "Keep alternating": punches go right, left, right...; false: always the right fist
        hitAt: 0.2,          // [CLAUDE] share of the punch when the hit lands (about 0.11 s after the press)
        scale: 1.0,
        wristBack: 0.095,    // m: the hand sits this far behind the rig's origin, so `at` is the front of the fist
        // Closed hand: rad each finger joint turns into the palm (knuckle, middle, tip), x a per-finger factor (index .. pinky);
        // thumb: [x, y, z] rad per thumb joint (y, z mirrored on the left hand): folded across the front of the fingers
        curl: { fingers: [1.55, 1.7, 1.2], spread: [1, 1.02, 1.04, 1.06],
                thumb: [[-0.55, -0.85, 0.2], [-0.2, -0.75, 0], [-0.1, -0.5, 0]] },
        // The right fist's path, camera space (the left fist is the mirror, x negated): u = share of the punch when it is
        // reached; at = the front of the fist (m: +x right, +y up, -z forward); aim = where the knuckles face; back = where
        // the back of the hand faces (made square to aim); ease = how the segment that ends here eases. Hidden before the
        // first key and after the last.
        path: [
          { u: 0.0,  at: [0.2, -0.45, -0.2],   aim: [-0.1, 0.5, -1],  back: [1, 0.3, 0.2] },                    // below the screen, bottom right
          { u: 0.1,  at: [0.15, -0.11, -0.3],  aim: [-0.2, 0.15, -1], back: [1, 0.35, 0], ease: 'out' },        // drawn back by the chin, fist upright
          { u: 0.2,  at: [0.03, -0.075, -0.42], aim: [-0.08, 0, -1],   back: [0.25, 1, 0], ease: 'in' },         // driven to the centre, turned flat (the hit)
          { u: 0.32, at: [0.035, -0.08, -0.4], aim: [-0.08, 0, -1],  back: [0.25, 1, 0], ease: 'out' },        // held
          { u: 0.75, at: [0.2, -0.45, -0.2],   aim: [-0.1, 0.5, -1],  back: [1, 0.3, 0.2], ease: 'inout' }      // pulled back down out of view
        ]
      },
      // ---- 2026-11-12: weight on impact (Laurent: "No weight on impact"). Visual only: the rules' timings are unchanged
      // (a hit-stop holds the pose, then the rest of the motion plays a little faster to finish on time). ----
      // flesh: an Astropod; hard: a wall, prop or door; floor: the Hammer's charged smash.
      // stop: s the pose freezes. sink: m the blade keeps going into the body. back / up m and pitch / yaw rad: the
      // rebound off a hard surface (a spring brings it back). tremble: m of shake that dies out over trembleTime s.
      impact: {
        stiffness: 260, damping: 16,     // the rebound spring
        bare:   { flesh: { stop: 0.05, sink: 0.015, tremble: 0.002, trembleTime: 0.1 },
                  hard:  { stop: 0.04, back: 0.04, up: 0.01, pitch: 0.25, yaw: 0.15, tremble: 0.004, trembleTime: 0.18 } },
        fist:   { flesh: { stop: 0.05, sink: 0.02, tremble: 0.002, trembleTime: 0.09 },  // 2026-11-27 [CLAUDE] fists
                  hard:  { stop: 0.045, back: 0.03, up: 0.006, pitch: 0.12, yaw: 0, tremble: 0.004, trembleTime: 0.16 } },
        shiv:   { flesh: { stop: 0.04, sink: 0.03, tremble: 0.0015, trembleTime: 0.08 },
                  hard:  { stop: 0.035, back: 0.035, up: 0.008, pitch: 0.2, yaw: 0.2, tremble: 0.003, trembleTime: 0.15 } },
        axe:    { flesh: { stop: 0.07, sink: 0.03, tremble: 0.003, trembleTime: 0.14 },
                  hard:  { stop: 0.06, back: 0.05, up: 0.03, pitch: 0.45, yaw: 0.35, tremble: 0.006, trembleTime: 0.28 } },
        crowbar: { flesh: { stop: 0.06, sink: 0.015, tremble: 0.0025, trembleTime: 0.12 }, // 2026-11-17 [CLAUDE]
                  hard:  { stop: 0.05, back: 0.045, up: 0.02, pitch: 0.4, yaw: 0.3, tremble: 0.006, trembleTime: 0.26 } },
        pipe:   { flesh: { stop: 0.06, sink: 0.015, tremble: 0.0025, trembleTime: 0.12 }, // 2026-11-28: as the Crowbar [CLAUDE]
                  hard:  { stop: 0.05, back: 0.045, up: 0.02, pitch: 0.4, yaw: 0.3, tremble: 0.006, trembleTime: 0.26 } },
        hammer: { flesh: { stop: 0.09, sink: 0.02, tremble: 0.004, trembleTime: 0.16 },
                  hard:  { stop: 0.08, back: 0.05, up: 0.04, pitch: 0.5, yaw: 0.3, tremble: 0.008, trembleTime: 0.32 },
                  floor: { stop: 0.11, back: 0.02, up: 0.05, pitch: 0.4, yaw: 0, tremble: 0.009, trembleTime: 0.35 } }
      }
    },
    astropod: {
      // Old model (src/astropod.js) only: the Phase 1 port of Astropod.animate, unchanged
      // 2026-11-22 Manglers (request: feet "erratic, chaotic even, and have irregular pattern, as if they were tripping
      // over themselves"). Only on a model built with { mangler }. Each step: its length in time, height and place in the
      // cycle vary; now and then a foot lands short (a trip) and the body lurches toward it. (CLAUDE numbers)
      mangler: {
        durMin: 0.55, durMax: 1.45,   // x the step's swing time, rolled per step
        hMin: 0.4, hMax: 1.8,         // x the step height, rolled per step
        phaseJitter: 0.16,            // fraction of a cycle each foot drifts off the even beat, rolled per step
        cadenceJitter: 0.35,          // the whole gait speeds up and slows down by up to this much (two beating waves)
        tripChance: 0.22,             // chance a step lands short
        strideMul: 0.6,               // x the feel's stride: shorter, quicker steps so the hands land within the arms' reach (R1267 ghoul form)
        tripShort: 0.55,              // a tripped step covers this fraction of the way
        joltRoll: 0.22, joltPitch: 0.12, joltDrop: 0.08, joltDecay: 7, // rad, rad, m (x size), 1/s: the lurch on a trip
        swell: { time: 0.3, amount: 0.45, shiver: 0.1, rate: 38 }       // death swell before the blast (R1233): scale +45%, shivering (2026-11-28, Laurent "more obvious": was +22%, shiver 0.05)
      },
      stride: 14,            // rad/s leg cycle when no speed is given (the old fixed skitter rate)
      stridePerMps: 4.7,     // rad/s per m/s when the caller passes its speed; divided by size
      strideMax: 30,         // rad/s cap
      kneeLift: 0.25,        // rad
      rearEase: 6,           // 1/s: how fast it rears up and settles back (both models)
      // Game state -> base mode for the old model (still | skitter | reared)
      states: {
        still: 'still', skitter: 'skitter', reared: 'reared',
        wander: 'skitter', investigate: 'skitter', search: 'skitter', chase: 'skitter',
        emerge: 'skitter', burrow: 'skitter', contact: 'reared', waitDoor: 'reared',
        flinch: 'still', drop: 'still', click: 'still', dead: 'still', eat: 'reared'
      },
      // ---- New models (AstropodModel): two motion feels, both insect-like; the viewer can switch ----
      feel: 'heavy',           // R183: the picked feel (the game also passes CONFIG.astropods.model.feel)
      feels: {
        // Quick and twitchy: short strides, fast cadence, alternating legs, sharp snappy steps
        twitchy: { strideLen: 0.85, duty: 0.55, wave: 0.5, stepHeight: 0.16, cadenceMin: 1.4, cadenceMax: 7.5,
                   swingSharp: 2.2, bob: 0.018, sway: 0.012, ripple: 0.025, antenna: 1.5, idleShift: [0.8, 2.2], turnCadence: 2.4 },
        // Heavy and deliberate: long strides, slow cadence, a wave of legs running from back to front, more body roll
        heavy:   { strideLen: 1.35, duty: 0.7, wave: 0.18, stepHeight: 0.22, cadenceMin: 0.9, cadenceMax: 4.2,
                   swingSharp: 1.3, bob: 0.04, sway: 0.035, ripple: 0.045, antenna: 0.8, idleShift: [2.2, 4.5], turnCadence: 1.6 }
      },
      // Feet: m at x1.0 (scaled by size). A standing foot further than idleStep from where it belongs steps there;
      // further than snap it is put there at once (spawns, teleports)
      feet: { idleStep: 0.28, idleStepTime: 0.18, maxIdleSteppers: 2, snap: 2.4, turnStep: 0.22, transStep: 0.12 },
      rear: { angle: 0.55, head: 0.25, clawLift: 0.45, clawReach: 0.35 }, // contact rear-up: rad, rad, m, m
      // Surface change coil and uncoil (R177): a bend runs from head to tail as it turns round a 90 degree edge
      coil: { amount: 0.75, width: 0.22, settle: 5 },  // rad peak bend between front and rear, bend zone width (0..1 of the body), 1/s uncoil after
      // Ceiling drop (R177): coils slightly into a ball along the front-to-back axis, legs in, uncoils before landing
      drop: { time: 0.55, curl: 1.1, tuck: 0.85, foldHip: 0.7, foldKnee: 0.9, coilIn: 0.25, uncoilAt: 0.7, squash: 0.12, squashTime: 0.28 },
      // Click (R178): the mandibles snap together; open, snap shut, hold, relax; a small head jerk
      click: { open: 0.6, openTime: 0.08, snapTime: 0.04, holdTime: 0.12, relaxTime: 0.25, repeatPause: 0.9,
               angle: 0.45, oldAngle: 0.3, headJerk: 0.12 }, // rad at full close: new contract, old model
      // Dead (R178): curls up on its side; legs fold in and twitch
      dead: { time: 0.6, curl: 2.2, roll: 1.35, legFold: 0.9, kneeFold: 1.1, twitches: 5, twitchTime: 2.2, twitchAmp: 0.18,
              sink: 0.33, sinkLead: 2 }, // sinkLead: the sink is full once the curl is 1/sinkLead done // R184: share of the corpse's height under the floor once it has curled up on its side
      bite: { period: 0.9, strikeAt: 0.5, strikeTime: 0.12, strikeDrop: 0.3, headDown: 0.35 }, // contact: rear, strike, recover
      eat: { period: 0.45, strikeTime: 0.1, rear: 0.12, headDown: 0.6 }, // 2026-11-17 eating: head low over the body, quick tearing strikes [CLAUDE]
      flinch: { time: 0.35, recoil: 0.3, head: 0.35 },   // shove: s, rad front recoil, rad head
      dig: { speed: 3.5, stepHeight: 0.08 },            // emerge and burrow: legs scrabble on the spot
      guard: { clear: 0.02, passes: 3 },                // R182: m x size every part keeps above its surface (head tilts up; a corpse is lifted)
      idle: { breathe: 0.015, breatheRate: 1.6, headLook: 0.18, searchSweep: 0.45, doorProbe: 0.22 }
    }
  },

  // Round 49 step 4: throwing (brief v0.35). Hold G / RB: an arc shows where it lands; release throws (R197 c).
  throwing: {
    // Round 52 (Laurent: "too weak", "the smaller the object, the further", "the Shiv at least twice as far"): speed by size
    speed: 13,               // m/s leaving the hand for a 1-cell item (was 8.5): a level throw lands about 12 m away
    speedPerCell: 1,         // m/s less per extra grid cell...
    minSpeed: 9,             // ...but never below this (big items, about 8 m level)
    shivSpeed: 18,           // m/s for the thrown Shiv: a level throw about 20 m, three times the old 6.4 m
    lift: 0.25,              // added to the view direction's up component, so a level throw still arcs
    dropFromEye: -0.15,      // m: it leaves the hand a little below the eye
    handRight: 0.12,         // m right of the eye where it leaves the hand (the arc starts there)
    gravity: 9.8,            // m/s2
    floorY: 0,
    maxTime: 3,              // s: the arc preview gives up after this
    previewStep: 1 / 30,     // s between arc points
    wallBack: 0.15,          // m: after hitting a wall it drops this far in front of it
    // 2026-11-18 (Laurent): a thrown Shiv stays stuck in the surface it hits (walls, props, crates, the deck, the top of a box),
    // blade in along its flight, until picked up (the pull sound) [FIXED]. depth: m of the point inside the surface; doors: stick in
    // doors too (false: it falls in front, as before, since a stuck Shiv would float when the door slides open); pickBack: m in
    // front of the surface where its pickup point sits (where you and Pirates reach it) [CLAUDE]
    stick: { on: true, depth: 0.05, doors: false, pickBack: 0.25 }, // doors false [FIXED: Laurent, R604]
    noiseBase: 6,            // m: landing noise for a 1-cell item (R198)...
    noisePerCell: 2,         // ...plus this per extra grid cell; Astropods go and check the spot, like a flare
    // 2026-11-12 [Laurent: metal objects "should make more noise than the rest when thrown (noise made upon landing)"]
    metal: ['bolts', 'metalPlates', 'pipe', 'shiv'], // item ids (named loot `item`, or weapon id); Metal Sheet = Metal Plates
    metalNoiseMul: 2,        // landing noise x this for metal items (Bolts 12 m, Pipe 20 m, Metal Plates 24 m, Shiv 12 m) [CLAUDE]
    // 2026-11-12 [Laurent: "Fragile ... shatter and be destroyed when hitting a wall, enemy, or floor when being thrown.
    // This would include medical objects and valuables made of fragile materials"]. Any landing destroys it (it still makes
    // its landing noise). fragileKinds: every item of that kind; fragile: named item ids. Valuables picked from the chosen
    // models: BPHS (screen) and LED Picture (glass); Water Bottle is the steel one, Sun Amulet gold, MRE and Book not fragile.
    // 2026-11-12 [Laurent]: the Holographic Screen, Holoscreen Chip and Motherboard (Upgrades) are Fragile too
    fragileKinds: [],        // 2026-11-25 (Laurent: "Meds by default shouldn't be all fragile"): was ['med']
    fragileMeds: ['instant', 'injector'], // 2026-11-28 (Laurent): none of the Bleed meds is fragile (the Coagulant was)
    // 2026-11-25 (Laurent): only the injectors break: every med kind 'instant' (Painkiller and Combat Injectors, the Stims) and the Adrenaline Stim; the kits land
    fragile: ['brokenHolo', 'ledPicture', 'holoScreen', 'holoChip', 'motherboard', 'pillBottle', 'feralTomato', // 2026-11-25: + the Empty Pill Bottle (amber glass, look A), the Feral Tomato (R1488)
      'antibiotics', 'testTubes', 'drinkingGlass', 'liquor', 'soilJar', 'emc'], // emc: 2026-11-25 (Laurent, R1489); the Blood Sample taken out (Laurent: of the meds, only injectors, test tubes, the pill bottle)
    fragileNoiseMul: 2,      // 2026-11-25 (Laurent: "x2 like metal"); no item uses it now: a splat is heard as a plain landing (6 m, Laurent), glass breaking shatterNoise
    shatterNoise: 20,        // 2026-11-25 (Laurent): glass breaking is heard 20 m away: every fragile item that shatters (not a splat), whatever its size; windows too (CONFIG.glass.breakNoise) // 2026-11-25 (Laurent: the others that should, the Antibiotic Pill Bottle included): the glass ones. The unusable Medical items are kind 'loot', so fragileKinds 'med' missed them
    // 2026-11-25 (Laurent, R1488: "add a splat"): these fragile items splat instead of shattering: a wet splat sound (Sfx.splat) and
    // red pulp bits instead of glass shards. pulp: the bits' colour [CLAUDE]
    splat: ['feralTomato'], pulp: 0x9a2418,
    spin: 9,                 // rad/s: the item tumbles forward in flight (the top goes away from you)
    shivSpin: 24,            // rad/s: the thrown Shiv flips end over end, point first, about 3.8 turns a second (Laurent: "flip forward and spin faster")
    minHold: 0.12,           // s: G / RB held at least this long before a release throws (a tap does nothing)
    arcColour: 0xf0b43c, arcOpacity: 0.45, markerRadius: 0.18, dotSize: 4, // the arc: amber line and dots (px), a ring where it lands
    shiv: { damage: 50, headKills: true } // R200: a thrown Shiv does its stab damage; a head hit kills; ignores armour like melee
  },

  // ---- Grenades (2026-11-17, Laurent; R446 to R454). Pure rules: rules/grenade.js; flights, blasts, effects: grenades.js ----
  // Hold a grenade, press Aim: the pin is pulled (armed) and the throw arc shows; the fuse waits while Aim is held (Laurent).
  // R446 [CLAUDE default, accepted]: Throw (G / RB) while aiming throws it along the arc; letting go of Aim starts the fuse in
  // your hand, and it goes off there when the fuse runs out. Once started, the fuse keeps running [CLAUDE].
  // R447 (Laurent): only the Flame Grenade goes off on contact; Nail and Noise bounce [CLAUDE reading: they go off when the
  // fuse runs out, or at once when they touch an enemy]. An unarmed grenade thrown with G / RB is a regular item (Laurent).
  // R448 [CLAUDE default]: any shot, Fuel fire or a blast sets off a grenade on the floor or in the air; melee doesn't.
  // R452 [CLAUDE default]: a shot Fuel Cell on the floor goes up as a Flame Grenade blast, whatever the stack.
  grenades: {
    ids: ['nailGrenade', 'flameGrenade', 'noiseGrenade'], // named loot ids (CONFIG.loot.items.grenade)
    fuse: 3,                 // s from the fuse starting to the blast (R447 default)
    bounce: 0.35,            // share of speed kept off a wall or floor (Nail, Noise)
    floorFriction: 0.6,      // share of the sliding speed kept at each floor bounce
    restSpeed: 0.6,          // m/s: slower than this on the floor = it lies still
    enemySkip: 0.3,          // s after bouncing off an enemy when it only hits walls and floors (so it doesn't stick inside it)
    hitRadius: 0.16,         // m: the sphere a shot must touch to set one off (on the floor or in the air)
    blastY: 0.25,            // m above the floor (or the grenade itself if higher) where the blast comes from
    blastNoise: 35,          // m: a blast is heard this far (Astropods and Pirates check it) [CLAUDE]
    keepOnUnarm: true,       // putting it away while Aim is still held puts the pin back [CLAUDE]; once the fuse runs, it drops live at your feet
    types: {
      // Laurent: very large radius, 100 at the centre, exponential falloff, blocked by obstacles, Penetration 1.
      // R449 default: 12 m, 100 x e^(-0.35 d) (about 50 at 2 m, 12 at 6 m), under minDamage = nothing; hurts you and Pirates; no head bonus
      nailGrenade:  { name: 'NAIL', contact: false, damage: 100, radius: 12, falloff: 0.35, minDamage: 2, penetration: 1, chainRadius: 4,
                      // 2026-11-17 (Laurent): the nails' sound. Rays go out from the blast; every wall one meets inside the radius
                      // gets the bullet-on-metal hit where it lands (and sometimes the ricochet), and whizzes go off at random
                      // spots inside the radius, each placed in 3D (replaces the old nailRain rattle)
                      shards: { rays: 28,          // directions cast out from the blast (a ring, tilted a little up or down)
                                tilt: 0.3,         // most up/down slope a ray gets
                                speed: 70,         // m/s a nail flies: a wall's hit comes distance / speed after the blast
                                jitter: 0.1,       // s of random extra delay per hit
                                minGap: 0.6,       // m: hits closer than this to one already played are skipped
                                hitVol: 0.8,       // the bullet-on-metal hit (Sfx.bulletHit('metal'))
                                ricochet: 0.4,     // chance a wall hit also gets the ricochet whine
                                ricochetVol: 0.85,
                                whizzes: 12,       // whizzes at random spots inside the radius
                                whizTime: 0.5,     // s they're spread over (after a short lead, the nearest go first)
                                whizVol: 0.85,
                                range: 30 },       // m these carry (distance falloff like bullet landings)
                      colour: 0x9aa0a6, band: 0x5d6670 },
      // Laurent: a fire zone like the Furnace's, lasting twice as long; 50 damage. R450 default: 50 flat within 3 m, Fuel family
      // (Penetration 1, the fire debuff); the fire: a centre patch and a ring of patches, Furnace damage, 8 s
      flameGrenade: { name: 'FLAME', contact: true, damage: 50, radius: 3, family: 'fuel', chainRadius: 3,
                      fire: { patchRadius: 0.9, patchTime: 8, patchDps: 25, ring: 6, ringR: 1.15 },
                      colour: 0x6b4a3a, band: 0xff6a20 },
      // Laurent: draws all enemies within 40 m; a flurry of noises (metal clings, gunshots) over 2 s. R451 default: Pirates too,
      // 40 m through walls (doors count as open), Astropods and Pirates go and check the spot like a flare
      noiseGrenade: { name: 'NOISE', contact: false, damage: 0, radius: 0, lure: 40, flurry: 2, flurryHits: 14, chainRadius: 0,
                      colour: 0x5a5f3a, band: 0xe8d23a }
    },
    fuelCell: 'flameGrenade', // Laurent: a shot Fuel Cell explodes as a Flame Grenade
    fx: { flashColour: 0xffb060, flashIntensity: 9, flashRange: 14, flashTime: 0.35, ballTime: 0.45, ballSize: 1.6, shakeRange: 10,
          lights: 3 }, // flash lights: a fixed pool made at load and kept in the scene at zero (2026-11-26 performance part 9: a light added or shown on first use rebuilt every shader in sight); more blasts at once than this reuse the oldest flash's light

    debug: { showBlast: false } // show the blast radius rings
  },

  // Round 49 step 3: holding items (brief v0.35). Meds and keys must be held to be used (keys: step 5).
  // Smoking and the lighter (2026-11-16, Laurent; R422 to R432). Pure rules: rules/smoke.js; first person, lights and smoke: smoking.js.
  // Hold a Cigarette (G on it in the grid): it goes to your lips and the lighter lights it (R424). Hold Fire = a drag (the cigarette
  // comes out of your mouth for it), release = exhale. Hold too long = cough (R427). A cigarette ends after dragsPerCig drags or
  // burnTime s; switching weapon flicks it away (R425). The lighter on its own (key / padButton, R431) is a small light; no attacking
  // while it is out. Numbers marked [CLAUDE] are placeholders to tune in playtests.
  // Trust Factor (2026-11-17, Laurent; R561 to R569). A secret number, never shown, saved between raids (localStorage `storageKey`).
  // How Mercenaries treat you: PirateBrain.mercMood. Shots and kills: game.js (onHit, blasts, thrown Shivs); the bonus: extract().
  trust: {
    start: 5,                // a new save starts here; death does not reset it (R561)
    // 2026-11-28 (Laurent): every faction's Trust Factor (Mercenaries, Pirates, Rogues) stays within min..max [FIXED: Laurent]; a save
    // loaded from outside it is put back at min (below) or max (above). A bribe at max is refused and costs nothing [CLAUDE].
    min: -10, max: 10,
    shot: -1,                // each shot (or blow, blast, thrown Shiv) that hurts a Mercenary [FIXED: Laurent]
    kill: -5,                // killing a Mercenary; the killing shot counts -5 in all, not -6 [FIXED: Laurent; the "in all" is CLAUDE]
    extractBonus: 2,         // extracting from a raid of extractMinMinutes or more without hurting a Mercenary [FIXED: Laurent]
    extractMinMinutes: 10,   // [FIXED: Laurent]; counts even if no Mercenary spawned (R569)
    hostileAt: 0,            // this or lower: Mercenaries shoot you on sight [FIXED: Laurent]
    helpAt: 10,              // this or higher: they help you (shoot what attacks you or is near you) and never turn on you (R563) [FIXED: Laurent]
    // 2026-11-28 (Laurent): the low-ready standoff (PirateBrain.lowReadyStep). A Mercenary-faction Pirate hostile by the Trust Factor
    // does not attack you while your gun is in low ready (L, or lowered at a wall), unless you hurt a Mercenary this raid. Spotting
    // you out of low ready, it calls its line and holds its fire; grace s after the line you must be in low ready, or it fights as usual.
    // [FIXED: Laurent] the rule and the 1 s. [CLAUDE]: "attacked" = a shot, blow or blast that hurt a Mercenary (run.mercHurt, as for
    // the extraction bonus); the line plays each time the window opens (even within the voice rearm); once fighting, low ready does
    // not stop it until it has lost you and gone back to its business.
    // ack (2026-11-28, Laurent: "Mercenaries should also low ready when acknowledging the player's low ready stance so the player knows
    // it worked"): standing down, it stops for stop s, turns to you and nods, and drops its gun into a deep low ready (muzzle at the floor,
    // PirateAnim DEFAULTS.ackLow); the gun stays down while it sees you and hold s after (also after its "Sup" to you in low ready).
    // rate 1/s: easing in and out. [CLAUDE] numbers.
    lowReady: { on: true, grace: 1, ack: { stop: 1.2, hold: 3, rate: 6 } },
    storageKey: 'dto.trust'
  },

  smoking: {
    item: 'cigarette',          // CONFIG.loot.items.valuable id (R422: single cigarettes, 1x1, Common, stack of 20)
    startWith: 1,               // test games (Laurent, 2026-11-16): cigarettes in the grid at the start of every run; 0 = none
    startKinds: ['cigarette', 'contraband', 'springStick', 'per4m'], // test games: startWith of each of these kinds [CLAUDE]
    // Cigarette kinds (Laurent 2026-11-16), keyed by loot item id. paper = the paper colour (first person, the butt, the grid model).
    //   coughMul: x the longest drag before a cough; statMul: x the secret stat each drag adds;
    //   healPerS: HP healed per second while you drag; coughDamage: HP lost on each cough (straight to health, armour skipped [CLAUDE])
    kinds: {
      // 2026-11-20 (Laurent, R930 to R938): the smoke keeps calm Astropods and Moths away. repel: m round a lit cigarette;
      //   repelExhale: m while you breathe out without coughing, centred CONFIG.smoking.field.exhaleAhead m in front of you;
      //   pull (PER4M): m within which calm Astropods and Moths come to you while it is lit (no repel). Numbers in `field` below.
      cigarette:   { paper: 0xece8e0, coughMul: 1,   statMul: 1, healPerS: 0, coughDamage: 0, repel: 4, repelExhale: 8 },
      contraband:  { paper: 0x1c1a19, coughMul: 0.6, statMul: 2, healPerS: 0, coughDamage: 0, repel: 6, repelExhale: 10 }, // black; "coarser": coughs sooner [CLAUDE: x0.6, 1.2 s at first]; secret stat x2 (Laurent); smoke +2 m (Laurent 2026-11-20)
      springStick: { paper: 0x3e8a42, coughMul: 1,   statMul: 1, healPerS: 1, coughDamage: 1, repel: 4, repelExhale: 8 }, // green; 1 HP/s while dragging, 1 damage a cough (Laurent); smoke as a Cigarette (Laurent 2026-11-20)
      // 2026-11-17 (Laurent): PER4M, purple. Easier to smoke: a longer drag before a cough [CLAUDE: x1.5, 3 s at first].
      // Smoked to the end (not flicked away early): stamina costs and drains x boostMul for boostTime s (Laurent: halved, 5 minutes; 40 s since 2026-11-21).
      // Another PER4M finished during the boost starts the 40 s again (no stacking) [CLAUDE].
      per4m:       { paper: 0x6a3a9c, coughMul: 1.5, statMul: 1, healPerS: 0, coughDamage: 0, boostTime: 40, boostMul: 0.5, pull: 10 } // pull: 10 m, breathing out or not (Laurent 2026-11-20)
    },
    // The smoke field (2026-11-20, Laurent; R930 to R938). Only calm ones are moved: Astropods wandering, searching or going to a sound
    // (R930 [CLAUDE]; eating, chasing and biting ones ignore it), Moths resting, wandering or flying back to a wall (R937: Astropods and
    // Moths only). The player's cigarette in hand once it has caught (R933: a flicked butt does not count) and a Pirate's on its lips (R936).
    field: {
      exhaleAhead: 0.5,   // m in front of the smoker: the centre of the exhale circle (Laurent); it lasts the exhale and moves with you (R932 [CLAUDE])
      // R931 [CLAUDE]: "slightly repelled" = it steers away at its wandering pace until it is outside the circle, then wanders on (never runs
      // as from fire). One going to a sound or searching gives that up and wanders. A Moth leaves for a wall away from the smoke.
      repelSpeedMul: 1,   // x its wandering pace while it moves away
      repelExtra: 0.4,    // s it keeps moving away once outside, so it doesn't step straight back in
      push: 2.0,          // m: how far ahead of itself it steers each step (like the fear of fire)
      wallsBlock: true,   // R934 [CLAUDE]: the push does not reach through walls or closed doors (a clear line from the smoke at losY)
      losY: 1.0,          // m: the height the line is checked from (the smoke) and to (its body; walls and ceilings: where it is)
      checkEvery: 0.2,    // s between line checks for one Astropod (cost)
      pullEvery: 2,       // s: R935 [CLAUDE] while a PER4M is lit, calm ones within pull m head to where you are, like going to a sound,
                          // refreshed this often; through walls (R934). Once there they spot you by their own sight rules
                          // A Moth drawn by a PER4M circles your head at CONFIG.moths.rules.hover.smoke (no battery drain: not your flashlight)
      debugRings: false   // debug panel (Astropods): draw the smoke circles on the floor (push grey, pull purple) (R938 [CLAUDE]: no sign in play)
    },
    key: 'KeyV', padButton: 13, padHold: 0.5, // the lighter alone (R431) [CLAUDE: V]. Pad: hold D-pad down 0.5 s (Laurent 2026-11-16; a tap is still
                                 // the fire selector; D-pad right went to the quick slots)
    // 2026-11-16 (Laurent, R433): a held Cigarette starts unlit, low in the right hand; the lighter button (key / padButton) lights it.
    toMouthTime: 0.7,           // s: the right hand puts it in your mouth and drops away before the lighter comes up [CLAUDE]
    // Lighting up (R424) [CLAUDE times, s from when it is in the mouth]
    // 2026-11-16 (Laurent: "about 2.5x times as long"): every light-up time x2.5 (was 1.5, 0.55 / 0.8, 0.95, 1.2)
    lightTime: 3.75,            // the whole light-up: cigarette in the mouth, lighter up, strikes, flame to the tip, lighter away, hand takes it
    sparkAt: [1.375, 2.0],      // flint strikes (the first only sparks, the second catches)
    litAt: 2.375,               // the cigarette catches
    flameUntil: 3.0,            // the lighter flame goes out
    // The cigarette (R425 default) [CLAUDE]
    // 2026-11-16 (Laurent, R435): it burns during the drag, not after. Drags of dragAvg s give dragsPerCig drags; longer drags
    // fewer, shorter ones more. The secret stat counts the paper drawn on (one whole cigarette = 1).
    dragsPerCig: 8,             // average-length drags in one cigarette
    dragAvg: 1.2,               // s: an average drag [CLAUDE]
    burnTime: 180,              // s a lit cigarette lasts if you never drag
    raiseTime: 0.3,             // s for the hand to bring it to your lips (a drag counts from the press)
    // Tolerance (R426, R427 [FIXED]): the longest drag before a cough, 2 s at first, up to 4 s after 40 cigarettes' worth of drags.
    // The secret stat counts cigarettes smoked (each drag = 1 / dragsPerCig); kept between runs, reset on death like other stats [CLAUDE]
    dragMin: 2, dragMax: 4, toleranceCigs: 40,
    exhaleBase: 0.7, exhalePerS: 0.6, // s an exhale lasts: base + this x the drag length [CLAUDE]
    coughTime: 1.9,             // s: the cigarette held away in the right hand while you exhale and cough (2026-11-16: no longer the left hand) [CLAUDE]
    flickTime: 0.75,            // s: the finished cigarette is flicked away (wrist back, snap, the hand drops) [CLAUDE]
    coughShake: { pitch: 0.05, roll: 0.025, freq: 7, decay: 3.2, kicks: [0.35, 0.75, 1.15] }, // rad and 1/s; s after the cough starts (one kick per hack)
    // Pirates (R428 to R430)
    truceTime: 300,             // s a Pirate leaves you alone after it sees you smoke (R428 [FIXED] 5 minutes); hurting it ends it (R429)
    pirate: {
      carryChance: 0.5, carry: [1, 3], // [CLAUDE] share of Pirates that spawn with Cigarettes, and how many
      item: 'contraband',       // 2026-11-17 (Laurent): the Cigarettes Pirates carry are always Contraband (black paper on its lips too)
      liftTime: 1.0,            // s: the hand brings the cigarette to the lips (no light-up, Laurent)
      dragTime: [1.0, 1.8], exhaleTime: 1.6, gap: [2.5, 5], // s; it keeps walking and looting meanwhile (R430)
      burnTime: 120             // s one cigarette lasts, then it is gone [CLAUDE]
    },
    // Light (Laurent: the tip, the smoke and the spark give light). One real point light for the player (always in the scene, off when
    // not used, like CutFX). Pirate tips glow but cast no real light [CLAUDE: cost]. detect = the light Pirates see you by (R431: yes).
    light: {
      colour: 0xff9a40,
      flame: { intensity: 1.6, distance: 4.5, flicker: 0.18, detectR: 4.5, detectLevel: 0.45 }, // R431: "a small circle" around you
      spark: { intensity: 2.2, distance: 3, time: 0.07 },
      tip: { intensity: 0.25, distance: 1.2, drag: 0.9, detectR: 1.5, detectLevel: 0.3 },     // drag: the tip flares while you draw on it
      tipColour: 0xff5a1a
    },
    // Smoke puffs (sprites in the world) [CLAUDE]
    smoke: { pool: 90, exhalePuffs: 18, coughPuffs: 16, wispEvery: 0.35, life: [2.2, 3.5], size: [0.05, 0.38], rise: 0.25, drift: 0.35, opacity: 0.2, colour: 0xc8c8c8 },
    // 2026-11-24 (Laurent): lighter colours. Gray is the base (always yours). The others unlock when you gift the Prisoner any one of
    // their items (loot keys, rules/lighter.js), then are picked in the HUB's UPGRADES tab (save.lighterColour). body: the lighter's
    // body; stripe: a band round its middle; tip: its top in that colour (AP Round); cross: an X on each face (Razor Shell). old: ids
    // that became another (saves keep them). Shades: the item's own colour
    // where Laurent named it (Scrap Shells, Frag Rounds); the rest [CLAUDE], mostly from the item they come from.
    colours: { base: 'gray', allFlag: 'lighter.allColours' /* 2026-11-26 (Sabotage): this save flag unlocks every colour */, old: { darkRed: 'red', lightRed: 'red', pink: 'redEpsis', grayBlue: 'liteEpsis' }, list: [ // old: Pink became the Red Epsis lighter, Gray-Blue the Epsis Lite one (2026-11-24)
      { id: 'gray',       name: 'GRAY',          body: 0x7c8084 },                                                       // base [CLAUDE shade]
      { id: 'red',        name: 'RED',           body: 0x8e1f18, gifts: ['ammo:shells', 'ammo:heavy:frag', 'ammo:flare'] }, // 2026-11-24 (Laurent): Dark Red and Light Red joined; Frag Rounds' case red [CLAUDE pick]; Red Flare kept
      { id: 'blue',       name: 'BLUE',          body: 0x2c5aa0, gifts: ['ammo:shells:slug', 'ammo:flare:blue'] },       // Slugs' shells
      { id: 'black',      name: 'BLACK',         body: 0x1c1c1c, gifts: ['valuable:contraband'] },
      { id: 'blackGreen', name: 'BLACK & GREEN', body: 0x1c1c1c, tip: 0x3f8a3a, gifts: ['ammo:light:ap', 'ammo:heavy:ap'] },        // 2026-11-24: laid out like an AP Round: black case, green tip (the top)
      { id: 'white',      name: 'WHITE',         body: 0xe8e4da, gifts: ['valuable:cigarette', 'ammo:flare:white'] },
      { id: 'blackWhite', name: 'BLACK & WHITE', body: 0x1c1c1c, cross: 0xe8e4da, gifts: ['ammo:shells:razor'] },      // 2026-11-24: like a Razor Shell: black, a white X (its blade star) on each face
      { id: 'green',      name: 'GREEN',         body: 0x2f8a34, gifts: ['valuable:springStick', 'ammo:flare:green'] }, // Green Flare added (Laurent: the "Orange Flare" was it)
      { id: 'purple',     name: 'PURPLE',        body: 0x6a3a9a, gifts: ['valuable:per4m'] },
      { id: 'orange',     name: 'ORANGE',        body: 0xe0701e, gifts: ['ammo:shells:dragonspit'] },                   // Dragonspit shells
      { id: 'yellow',     name: 'YELLOW',        body: 0xd0a020, gifts: ['ammo:flare:yellow'] },
      { id: 'teal',       name: 'TEAL',          body: 0x22c8e0, gifts: ['ammo:light:shock'] },                     // Shock Rounds' cyan
      // 2026-11-24 (Laurent): one lighter per Epsis can, each only from gifting that can (the cans unlock nothing else). body: the label's
      // background (sampled from the label; Diet and Super a touch off pure white and black); epsis: the can whose label (COLA_LABELS, Laurent's images) gives the logo, its background cut away, the ink kept, running
      // up both faces (look A, Laurent's pick on the Lite one)
      { id: 'redEpsis',   name: 'RED EPSIS',     body: 0xff006c, epsis: 'redEpsis',   gifts: ['valuable:redEpsis'] },
      { id: 'blueEpsis',  name: 'BLUE EPSIS',    body: 0x00efd2, epsis: 'blueEpsis',  gifts: ['valuable:blueEpsis'] },
      { id: 'dietEpsis',  name: 'DIET EPSIS',    body: 0xf4f4f4, epsis: 'dietEpsis',  gifts: ['valuable:dietEpsis'] },
      { id: 'superEpsis', name: 'SUPER EPSIS',   body: 0x0c0c0c, epsis: 'superEpsis', gifts: ['valuable:superEpsis'] },
      { id: 'liteEpsis',  name: 'EPSIS LITE',    body: 0x99bfe3, epsis: 'liteEpsis',  gifts: ['valuable:liteEpsis'] },
      // 2026-11-24 (Laurent): LysCo branded, from gifting Batteries. LysCo slate body, Laurent's two-tone logo (white Lys, orange CO) up both faces [CLAUDE layout]
      { id: 'lysco',      name: 'LYSCO',         body: 0x48545b, lysco: true, gifts: ['upgrade:batteries'] }
    ] },
    // First person (camera space, m and rad) [CLAUDE]
    view: {
      lighterColour: 0x7c8084,  // 2026-11-24 (Laurent): the base lighter is Gray (was red, R432) [CLAUDE shade]; the player's pick: CONFIG.smoking.colours
      lighterPose: { pos: [-0.012, -0.004, 0.0], rot: [0.0, 0.12, -0.12] },  // light-up: its flame just under the cigarette tip (pos = a nudge from there), face to you (R432)
      lighterShow: { pos: [-0.03, -0.06, -0.19], rot: [0.12, 0.08, 0.0] },  // light-up: first held up face-on and struck (R432: clear view)
      lookDown: 0.3,            // rad: the light-up is turned up into view a little, as if you looked down at the lighter
      cigMouth: { at: [0.0, -0.115, -0.06], fwd: [0, 1, 0.5], palm: [0, 0.6, 1] },  // in your mouth while it is lit (no hand), pointing forward and down
      lighterAlone: { pos: [-0.09, -0.12, -0.3], rot: [0.05, 0.25, 0.0] },  // held out on its own
      lighterDown: [-0.2, -0.45, -0.3],
      // Cigarette poses: at = where the filter end is; fwd = the way the fingers point; palm = the way the palm faces
      cigHip:  { at: [0.1, -0.1, -0.28],   fwd: [-0.45, 0.3, -1], palm: [-0.6, -0.8, 0.1] },   // between the fingers, low right
      // at your lips, palm to your face. 2026-11-16 (Laurent, R434: the hand clipped into the screen during a drag): 3.5 cm further out
      // and 1.3 cm lower (was [0, -0.075, -0.07]); measured: on-screen vertices cut by the near plane (0.05 m) 127 -> 0
      cigLips: { at: [0.005, -0.088, -0.105], fwd: [-0.3, 1, 0.4], palm: [0.3, 0.45, 1] },
      cigRise: { at: [0.07, -0.17, -0.16], fwd: [-0.3, 0.8, -0.3], palm: [-0.4, 0.2, 0.9] },   // on the way to the lips: low, under the chin
      toLipsTime: 0.4, fromLipsTime: 0.55, // s along that path (up for a drag, down after it)
      cigCough: { at: [0.21, -0.2, -0.36], fwd: [-0.1, -0.1, -1], palm: [-1, -0.6, 0.1] },     // held away, low right, while you cough (right hand, Laurent 2026-11-16)
      cigCock:  { at: [0.12, -0.08, -0.24], fwd: [-0.2, 0.9, -0.4], palm: [-0.7, -0.2, 0.7] }, // the flick: wrist cocked back first
      cigFlick: { at: [0.17, -0.1, -0.4],  fwd: [-0.3, 0.1, -1],   palm: [-0.5, -0.8, 0.2] },  // ...then snapped forward
      flick: { cock: 0.4, snap: 0.52, release: 0.49 },           // shares of flickTime: cocked by, snapped by, the butt leaves at
      butt: { speed: 3.2, up: 1.4, side: 0.6, spin: 22, glow: 4 }, // m/s off the fingers, rad/s tumble, s it glows on the floor
      lighterRaise: 0.9,        // s: the lighter comes up into view
      handDrop: 0.5, handBack: 0.4, // s (R433): the right hand drops away once the cigarette is in your mouth; comes back up for it
      // Smoothing (Laurent 2026-11-16: "smoothen each movement"): 1/s rates of the damped follow (higher = snappier)
      smooth: { hand: 7, toLips: 16, flick: 20, lighter: 6, view: 4 },
      raiseTime: 0.35, idleBob: 0.004
    },
    // 2026-11-25 (Laurent): Smoke Sensitive mode. Turned on when a save is made (save.smokeSensitive; NEW SAVE card), it cannot be
    // changed later. Cigarettes become candy bars with the same mechanics (same item ids, kinds, tolerance, secret stat, truce,
    // smoke field numbers above): the lighter button opens the wrapper (no lighter needed, no flame), Fire held brings the bar to
    // your mouth and you take bites, releasing munches and swallows (the exhale), too many bites without munching = the same cough.
    // Pirates eat a bar where they would smoke. Rules: SmokeRules (s.candy); first person: candy-view.js; names: smoke-mode.js.
    candy: {
      names: { cigarette: 'Nutrient Bar', contraband: 'Roach Bar', springStick: 'Spring Hills', per4m: 'PER4M Bar' }, // Laurent
      groupName: 'CANDY BARS',  // the Matron's market row that reads CIGARETTES [CLAUDE; kept, R1469]
      // Dossier descriptions in these saves (R1469, Laurent: "adapt the item descriptions to fit their new product form"), from his
      // cigarette texts in item-descriptions.csv [CLAUDE wording]. Keyed by item id; they win over CONFIG.inventory.dossier.descriptions
      descriptions: {
        cigarette:   'Tightly packed slab of fortified nutrients. Perfect to enjoy on a cold metal chair in the back of a dark spaceship.',
        contraband:  'I don\'t know what they put in those ones, but they\'re a little rough on the throat.',
        springStick: 'When Mayflower introduced this new type of bar, nobody knew that its unique flavours would still be coveted so many years after the end of the world.',
        per4m:       'Someone in a lab did something to this poor simple candy bar. Whatever it is, it feels absolutely awesome.'
      },
      // Trader lines swapped in these saves (R1469, Laurent): the Prisoner's greeting
      lines: { 'I\'d do anything for a cigarette. Anything.': 'I\'d do anything for a candy bar.' },
      testOn: false,            // debug: Test Runs (no save) in Smoke Sensitive mode (DTO.candy(on) sets it too) [CLAUDE]
      openTime: 1.6,            // s: the wrapper torn open (it replaces the 3.75 s light-up) [CLAUDE]
      tearAt: 0.45,             // s into the opening: the tear (sound and the wrapper peeling) [CLAUDE]
      // Bites (Laurent: "too many bites without munching" = the cough). The cough still comes at the drag tolerance above
      // (dragMin 2 s .. dragMax 4 s); bites land every biteEvery s from biteFirst, so 4 bites at first, 8 after 40 bars' worth [CLAUDE]
      biteFirst: 0.4,           // s from the press: the first bite (the bar reaches your mouth, view.toLipsTime)
      biteEvery: 0.5,           // s between bites while Fire is held
      // Each bite eats dragBurn x biteEvery of the bar (an average 1.2 s drag = 2 bites; 8 such per bar, as dragsPerCig). A bar never
      // shrinks unless bitten (no burnTime) [CLAUDE]
      munchEvery: 0.3,          // s between munches while you chew (the exhale time: exhaleBase + exhalePerS x the bite time)
      swallowLead: 0.3,         // s before the chewing ends: the swallow
      // Looks: the wrapper takes the kind's `paper` colour (Nutrient Bar off-white, Roach Bar black, Spring Hills green, PER4M Bar
      // purple), no design or label, pure colour (R1467, Laurent); the bar inside is plain brown [CLAUDE]
      bar: 0x4a2c1a,
      size: { w: 0.032, d: 0.012, len: 0.11 }, // m: the bar (width, thickness, length)
      // First person, camera space (m, rad). pos: where the bar's top (the bitten end) is; rot: the hand's pitch, yaw, roll
      view: {
        hip:   { pos: [0.085, -0.05, -0.25], rot: [0.15, -0.3, -0.15] },   // held low right
        mouth: { pos: [0.0, -0.06, -0.12], rot: [0.7, 0.0, 0.05] },       // the top at your mouth, tipped toward you
        rise:  { pos: [0.05, -0.12, -0.2], rot: [0.55, -0.15, -0.08] },       // on the way up, under the chin
        open:  { pos: [0.04, -0.03, -0.27], rot: [0.1, -0.1, 0.0] },     // held up in front while the wrapper is torn
        away:  { pos: [0.17, -0.17, -0.33], rot: [0.0, -0.4, -0.3] },      // held away while you cough
        toss:  { pos: [0.16, -0.08, -0.4], rot: [0.1, -0.3, -0.5] },       // the empty wrapper thrown
        tossAt: 0.45,                                                      // share of flickTime: the wrapper leaves the hand
        wrapper: { speed: 2.6, up: 1.2, side: 0.5, spin: 14, stay: 6 },    // m/s, rad/s tumble, s it lies on the floor
        chew: 0.012                                                        // m: the view's small chewing bob while you munch
      },
      // A Pirate eats one where it would smoke (same times, CONFIG.smoking.pirate): bites at its drag, munches at its exhale
      pirateHand: { up: 0.3, down: 0.35 } // s: its hand comes up for a bite, goes down to munch [CLAUDE]
    }
  },
  // 2026-11-21 (Laurent): Epsis Cola, a canned drink (a fake brand after Pepsi Cola). Logo: a big "E" and "Cola" with a small "psis" where
  // the dash would be, a magenta red dot and a teal dot (above and below "psis" [CLAUDE placement]). Can and logo: models/cola-can.js;
  // first person: cola.js; rules: rules/cola.js. Held like any item: Fire opens it (the tab pops) and drinks it at once (2 s); the
  // benefit comes at the end of the drink; then the can is tossed away like the cigarette butt. Interrupted after the tab popped: no
  // benefit, the can is tossed. Interrupted before: the can goes back unopened.
  // 2026-11-22 (Laurent, light sticks like GTFO; plan: lightstick-plan.md). Milestone 1 uses only `colours` and `size`; the rest is for the next
  // milestones. The player picks the colour in the wardrobe; sticks are bought (Scrapper, 1 CR each), stacks of 20.
  lightsticks: {
    colours: {              // glow = the lit colour, core = the bright middle, light = what the real light and the glow on walls use
      green: { name: 'GREEN', glow: 0x2dff6a, core: 0xd8ffe4, light: 0x40ff80 },
      red:   { name: 'RED',   glow: 0xff2418, core: 0xffd6cf, light: 0xff3a24 },
      amber: { name: 'AMBER', glow: 0xffa016, core: 0xfff0cf, light: 0xffa83a }
    },
    defaultColour: 'red',
    look: 'stick',          // 2026-11-22: which model the game uses: 'stick' (the flat stick) or a tracker look A to E (models/lightstick-trackers.js) until Laurent picks
    size: { length: 0.1, width: 0.016, height: 0.011 }, // m, a flat rectangular stick lying on the floor, long side along x
    stack: 20,              // sticks per grid stack
    price: 1,               // CR each, at the Scrapper
    reach: 3.5,             // m, light for enemy sight and the lit check (the flare's is 18; the oldest stick's is half of it)
    // Placing (milestone 3). Tap the key = drop at your feet; hold = a toss, harder the longer you hold (up to holdMax). Left hand only.
    key: 'KeyN', padButton: 5,   // N [CLAUDE: it was free]; the pad's RB [CLAUDE: free in play]
    tapTime: 0.25,          // s: a press shorter than this drops, longer tosses
    holdMax: 1.0,           // s: the toss is at full strength after this
    tossMin: 3.5, tossMax: 8, // m/s leaving the hand (a short underhand toss: about 3 to 8 m on the level) [CLAUDE]
    dropAhead: 0.45,        // m in front of you and dropAside m to the left (the left hand) where a dropped stick lands
    dropAside: 0.18,
    cap: 40,                // sticks at full glow: the newest 40 (placing is not limited, Laurent: "the oldest ones could also dim")
    dimFloor: 0.3,          // the oldest sticks fade their glow down to this share, never out
    realLights: 4,          // the nearest sticks that get a real point light (a fixed pool, made once)
    realReach: 14,          // m: a stick farther than this from you gets no real light
    realIntensity: 0.9, realDistance: 7, realDecay: 2,
    level: 0.6,             // light level of a stick for the Pirates' and the Centipede's sight (a flare is 1.3) [CLAUDE]
    animTime: { raise: 0.22, drop: 0.3, toss: 0.34, back: 0.25 }, // s [CLAUDE]
    halo: { size: 0.3, opacity: 0.6 }, // a soft glow sprite round each placed stick (m wide, opacity) so a trail reads from far off [CLAUDE]; size 0 = none
    noise: 0                // m heard (0 = silent to enemies; the landing thud is only a sound)
  },

  // Sitting on seats (2026-11-22, Laurent, R1289 to R1295; rules/seat.js, game.js seat block). F at an upright seat sits you down;
  // seated you can smoke, drink cola, use meds, reload, fire and aim, check the watch, hold and throw items (R1291). F, Space or a
  // move key held standUpHold s stands you up; being hurt, a Pirate spotting you or an Astropod touching you does too (R1293).
  // Fallen seats never count. Players only (R1294); raids and the walkable HUB (R1295).
  seats: {
    on: true,
    range: 0.5,              // m from the seat's footprint to you (R1290, Laurent: 0.5 m)
    lookCone: 1.0,           // rad either side of where you look: the seat must be in front of you [CLAUDE]
    aimExact: true,          // 2026-11-28 (Laurent): your line of sight must hit the seat's box (seat and back) to sit
    lookHold: 0.5,           // s you must keep looking right at the same seat before [F] Sit shows (2026-11-28, Laurent)
    eye: 0.65,               // m from the seat top to your eyes (about 1.1 m eye height on a 0.46 m seat) [CLAUDE]
    blend: 0.35,             // s to sit down or stand up (the camera glides) [CLAUDE]
    standUpHold: 0.3,        // s a move key must be held to stand up [CLAUDE]
    turnLimit: 2.09,         // rad either side of the seat's front on seats that do not swivel (120 degrees) [CLAUDE]
    touchR: 0.9,             // m: an Astropod this close stands you up [CLAUDE]
    noise: { sit: 3, squeak: 6, turn: 4 }, // m heard by enemies: the shuffle, the swivel squeak, the creak when you turn [CLAUDE]
    turnStep: 0.45,          // rad of turning on a swivel seat before the next creak [CLAUDE]
    turnGap: 0.4,            // s at least between creaks [CLAUDE]
    turnFull: 4,             // rad/s of turning for a creak at full loudness (slower turns creak softer) [CLAUDE]
    // Kinds by prop type. seatH m top of the seat; fwd m from the prop's centre toward its front to where you sit; margin m kept
    // free at each end of a long seat (arms); swivel: turns all round and squeaks (R1292); back: only reached from its front.
    kinds: {
      officeChair: { seatH: 0.5, fwd: 0.02, margin: 0, swivel: true, back: false },
      stool:       { seatH: 0.45, fwd: 0, margin: 0, swivel: true, back: false },
      chair:       { seatH: 0.46, fwd: 0.03, margin: 0, swivel: false, back: true },  // the old chair (Ring Station test maps)
      coverCouch:  { seatH: 0.46, fwd: 0.1, margin: 0.42, swivel: false, back: true },
      sofa:        { seatH: 0.45, fwd: 0.1, margin: 0.4, swivel: false, back: true },  // HUB
      armchair:    { seatH: 0.45, fwd: 0.08, margin: 0, swivel: false, back: true },   // HUB
      windowSeat:  { seatH: 0.45, fwd: 0.06, margin: 0.3, swivel: false, back: true },  // HUB nook (2026-11-23, R1386)
      toilet:      { seatH: 0.42, fwd: 0.1, margin: 0, swivel: false, back: true }     // R1289 (Laurent: "why not"); not the bathroom stall rows
    }
  },

  // Your own legs while seated (2026-11-22, Laurent R1300 to R1303; models/player-legs.js, tools/legs-viewer.html). Seen only while
  // you sit (R1300 A); three looks A, B, C to pick (R1301); armour never shows on them (R1302). Colours from the arms' sleeve and
  // glove (CONFIG.weaponModels) [CLAUDE: the rest].
  playerLegs: {
    on: true,
    look: 'C',               // R1304 (Laurent 2026-11-22): C, bloused into tall boots ('A' work trousers, 'B' coverall and mag boots)
    showAt: 0.5,             // shown once the sit-down glide is this far along, hidden at the same point standing up
    back: 0.04,              // m the hips sit behind the seat spot (the legs start under you, not in front)
    // 2026-11-27 (Laurent: "add the legs to the character even when not sitting down, particularly for the leech interaction"):
    // standing legs, same look, jointed and walked with a planted-foot step (models/player-legs.js buildStanding, game.js legsStand).
    // Not shown while seated (the seated legs), swimming, climbing or pulling up, or dead. [CLAUDE: every number]
    stand: {
      on: true,
      thigh: 0.44, shin: 0.42, ankle: 0.11, // m: hip to knee, knee to ankle, ankle over the floor
      bend: 0.01,            // m the knees are soft at rest (the hip this much under a straight leg)
      side: 0.12,            // m each hip from the middle (= CONFIG.leeches.game.legSide, where a Leech wraps)
      back: 0.16,            // m the hips sit behind the eye, so looking down shows your feet in front of you
      stride: { min: 0.22, perMs: 0.07, max: 0.5 }, // m half a stride: min + perMs x speed (m/s), at most max
      lift: 0.11,            // m a swinging foot rises
      turn: 0.18,            // m of stepping per radian turned on the spot (the feet shuffle round)
      crouch: 0.44,          // m the hips drop fully crouched (the knees bend forward). 2026-11-27: was 0.36, deeper with the torso
      crouchBack: 0.22,      // m the hips move back fully crouched (2026-11-27, the torso leans forward over them; the feet stay put)
      air: { lift: 0.12, fwd: 0.06 }, // feet tucked while off the floor
      blend: 8,              // 1/s: how fast the stride starts and settles
      leeched: 0,            // a leg a Leech holds stays planted where it wraps (it drags)
      // 2026-11-27 (Laurent: "make looking down show a torso, not floating waist"): the torso above the hips, in the sleeve
      // colour, up to the chest (shoulders and arms are the viewmodel's). Its top is kept neck m under the eye: crouching bends
      // it forward up to maxBend, then shortens it; leaning rolls it toward the eye. [CLAUDE: every number]
      torso: {
        on: true,
        len: 0.36,           // m waist to the top of the chest, standing
        z: -0.04,            // m the spine sits behind the hips' middle (the chest well behind the eye)
        width: 0.36, depth: 0.22, // m
        neck: 0.27,          // m the top of the chest stays under the eye
        maxBend: 0.8,        // rad it leans forward fully crouched
        leanShare: 0.6, maxRoll: 0.45, // a lean rolls it this share of the way toward the eye, at most maxRoll rad
        squash: [0.75, 1.1], // it stretches or shortens within these to keep the chest under the eye
        jacket: null         // colour; null = the trouser / sleeve colour
      }
    },
    // 2026-11-27 (Laurent: yes to a torso on the seated legs too): the standing torso (stand.torso) on the seated legs [CLAUDE: every number]
    seatTorso: {
      on: true,
      waist: 0.07,           // m the waist sits over the seat top
      z: -0.06,              // m the waist from the hips' spot (behind, toward the seat back)
      lean: 0.25             // rad the torso leans back
    },
    colours: {
      trouser: 0x4a4d48,     // the sleeve colour
      pocket: 0x3f423d, panel: 0x1f1f1d, pad: 0x1c1d1e, strap: 0x141414, shell: 0x363a36,
      boot: 0x2b2824,        // the glove colour
      sole: 0x101010, magBoot: 0x26292c, steel: 0x45484b
    }
  },

  cola: {
    startWith: 1,              // test games: this many of each kind in the grid [CLAUDE, like the cigarettes]
    // Kinds, keyed by loot item id (CONFIG.loot.items.valuable). body: the can's colour; ink: the logo letters; dots: [red dot, teal dot]
    // (Laurent: on the Teal can the teal dot is white; on the White can the writing is black; the Super can is black with a yellow logo).
    // heal: HP healed over healTime s (as an over-time med); boost: s of the stamina boost (costs and drains x boostMul, the PER4M's).
    kinds: {
      redEpsis:   { body: '#c4123f', ink: '#ffffff', dots: ['#ffffff', '#12a0a3'], word: '',      band: 'RED',   bandInk: '#ffffff', heal: 20, healTime: 20, boost: 0 },  // red dot white like the teal can's (R1057 yes)
      blueEpsis:  { body: '#0e8c90', ink: '#ffffff', dots: ['#c4123f', '#ffffff'], word: '',      band: 'BLUE',  bandInk: '#ffffff', heal: 0,  healTime: 0,  boost: 40 },
      dietEpsis:  { body: '#f1f0ea', ink: '#111111', dots: ['#c4123f', '#12a0a3'], word: 'DIET',  band: 'DIET',  bandInk: '#111111', heal: 10, healTime: 20, boost: 20 }, // boost "for the duration" = healTime
      superEpsis: { body: '#141414', ink: '#f3c300', dots: ['#f3c300', '#f3c300'], word: 'SUPER', band: 'SUPER', bandInk: '#ffffff', heal: 20, healTime: 30, boost: 30 },  // dots yellow too (R1058); Laurent: "heal by 20 seconds over 30 seconds" read as 20 HP over 30 s
      liteEpsis:  { body: '#a6c8e8', ink: '#ffffff', dots: ['#ffffff', '#ffffff'], word: 'LITE',  band: 'LITE',  bandInk: '#ffffff', heal: 5,  healTime: 20, boost: 0 }   // 2026-11-22 (Laurent): Epsis Lite, his label (pale blue, white logo, LITE); colours of the drawn logo [CLAUDE] from it  // dots yellow too (R1058); Laurent: "heal by 20 seconds over 30 seconds" read as 20 HP over 30 s
    },
    // 2026-11-21 (Laurent): brutalist repeated text round the top of the can (like the printed rim of a Coca-Cola Zero can): "RED - RED - RED".
    // y: its centre as a share of the label height from the top; share: band height share; size: letter height share of the band.
    // Each kind: band = the word, bandInk = its colour (the ink of Laurent's label image, not the drawn logo's `ink`).
    band: { sep: ' - ', y: [0.11, 0.89], share: 0.22, size: 0.195, weight: '900', stretch: 'expanded', font: '"Cola Band", "Helvetica Neue", Arial, sans-serif' }, // 2026-11-26 [CLAUDE]: "Cola Band" = Archivo (SIL Open Font License) at 900 expanded, the closest open match to Akira Expanded (its demo is personal use only, so it can't ship); textures/cola/make-labels.sh embeds it; // y: the band centres (top and below the logo); size and weight halved again at Laurent's request (Impact has no weights, so a plain grotesque at 500)
    // How the can opens (2026-11-21, Laurent): 'A' the pull tab lifts; 'B' the top part twists round the can, uncovering a drinking hole at the
    // front. twist: deg = how far the cap turns, grip = where the fingers take hold on the rim (deg round from the front, + toward the
    // right), roll = extra wrist turn at the end of the twist (rad)
    open: 'B',
    twistLead: 0.32,           // s before the pop that the twist starts (the twist sound and the 'twist' rule event; B only): the cap's turn, 0.36 of openTime
    // hand (B, the whole hand over the cap): lidY = the cap's top in the rig (can middle at 0), back = the wrist this far behind the cap's
    // middle along the forearm, lift = the hand's height over the cap, hover = extra height while it arrives and leaves, yaw = bias (rad).
    // fingers: curl of the three joints of each finger (open -> gripping), thumb: [pitch, yaw, th1 curl] open then gripping
    twist: { deg: 70, hand: { lidY: 0.06, back: 0.05, lift: 0.0175, hover: 0.03, yaw: 0 },
      fingers: { open: [-0.15, -0.2, -0.1], grip: [-0.55, -1.1, -0.8], thumbOpen: [-0.1, -0.3, -0.1, -0.1], thumbGrip: [-0.6, -0.05, -0.8, -0.7] } }, // thumb: [th0 pitch, th0 yaw (out to the side), th1 curl, th2 curl]; gripping it goes down round the near rim
    boostMul: 0.5,             // stamina costs and drains x this during the boost (the PER4M's number) [CLAUDE]
    // Times (s). drinkTime [FIXED: Laurent 2 s]; the rest [CLAUDE]
    openTime: 0.9,             // the can comes up, the left hand lifts the tab
    popAt: 0.55,               // the tab pops (the hiss, the noise); interrupted before this, the can goes back unopened
    drinkTime: 2.0,            // Laurent: drinking takes 2 s; the benefit comes at the end
    gulpEvery: 0.55,           // a swallow (sound and noise) this often while drinking, the first at gulpFirst
    gulpFirst: 0.35,
    burpChance: 0.3,           // 2026-11-21 (Laurent) [FIXED]: the share of drunk cans that bring a burp as the can is tossed (a sound at the player, noise CONFIG.noise.burp)
    tossTime: 0.7, tossRelease: 0.5, // the toss, and the share of it when the can leaves the hand
    // What interrupts the opening or the drink [CLAUDE, ask]: switching weapon (or the cola's quick key), melee, sprinting, jumping, being hurt
    interrupt: { weaponSwitch: true, melee: true, sprint: true, jump: true, hurt: true },
    // The thrown can: m/s off the hand (forward, up, to the right), rad/s tumble; it bounces and rolls, then lies there stay s [CLAUDE]
    can: { speed: 2.6, up: 1.6, side: 1.0, spin: 16, bounce: 0.45, roll: 2.5, stay: 30, clatterRange: 12 },
    // First person (camera space: x right, y up, -z forward; rot in radians, applied x, y, z). pos = the can's middle [CLAUDE, tuned on screen]
    // The left hand lifting the tab [CLAUDE, tuned on screen]: ring = the ring's place in the rig (can middle at 0), reach = wrist to
    // fingertip (m), xoff = index to hand centre, away = how far back along the forearm it starts and leaves, lift = [rise (m), fingers
    // tilt (rad)] at the pop, roll = turn round the forearm (rad), aim = the camera-space point the forearm points at
    left: { aim: [-0.55, -0.3, -0.02], ring: [0, 0.052, -0.012], reach: 0.075, xoff: 0.028, away: 0.28, lift: [0.016, 0.3], roll: -0.4 },
    view: {
      hold:  { pos: [0.14, -0.115, -0.3], rot: [0.1, -0.5, -0.06] },  // low right, logo to you
      open:  { pos: [0.04, -0.065, -0.26], rot: [0.8, -0.15, 0.0] },    // up in front, the lid tipped toward you
      mouth: { pos: [0.012, -0.05, -0.135], rot: [2.05, 0.0, 0.0] },   // the rim at your lips, the bottom up
      cock:  { pos: [0.16, -0.09, -0.24], rot: [0.5, -0.4, -0.5] },    // the toss: wrist back...
      toss:  { pos: [0.22, -0.13, -0.42], rot: [-0.4, -0.2, -0.9] },   // ...then out to the right
      gripY: 0.1,              // 2026-11-21 (Laurent's photo: the can sits lower in the hand): the hand's top edge, as a share of the can's height above its middle (was -0.2)
      intensity: { can: 0.3, cam: 0.3 }, // Laurent: 0.30 is the right value (2026-11-21)                    // 2026-11-21 (Laurent: too intense): 0..1+ scales of the wiggles while drinking: can = sip dips, spring overshoot, head easing; cam = swallow nods, pop and arrival dips, roll. Sliders in tools/cola-viewer.html
      weight: { k: 150, damp: 13, turn: 8 },           // the full can's damped spring: stiffness, damping (1/s), turn follow rate (1/s)
      mouthDip: { pos: [0.02, -0.07, -0.16], rot: [1.7, 0.0, 0.0] }, // between sips the can dips from the lips
      sip: { dip: 0.75, head: 0.5 },                   // how far it dips (share of the way to mouthDip), how much the head eases back between sips
      headTilt: 0.32,          // rad the view tips back while you drink
      gulpBob: 0.02,          // rad the view nods with each swallow
      tab: 1.15,               // rad the tab lifts at the pop (it settles back to tabRest)
      tabRest: 0.35,
      smooth: { hand: 9, drink: 7, toss: 18 }, // 1/s damped follow rates (like the cigarette's)
      idleBob: 0.004
    }
  },

  // 2026-11-23 (Laurent): Rations can be eaten: the Ration Crackers and the MRE (his pick: both); eating heals over time like the
  // colas (his pick: "Heal over time"). 2026-11-28 (Laurent): every food has its own eating animation, run like an Epsis Cola
  // (food.js, rules/food.js): held in the right hand, Fire starts it, the benefit at the end, interrupted like a can
  // (CONFIG.cola.interrupt). His picks 2026-11-28: the Water Bottle, Food Paste Tube and Feral Tomato are eaten too; they heal
  // over time; the empty bottle and tube are tossed like the can; Crackers and MRE are torn open, then bitten.
  // style: 'twist' (the left hand twists the cap off, reusing the Cola's twist), 'tear' (the left hand tears the pack, then bites),
  // 'bite' (raised to the mouth and bitten, it shrinks with each bite). heal: HP over healTime s [CLAUDE placeholders for the
  // three new ones; Crackers and MRE kept]. use: 'drink' (swallows) or 'squeeze' (the tube flattens with each squeeze).
  // 2026-11-28 (Laurent): "the food heals as much or less than the Basic Medkit" (CONFIG.meds.common.overTime.heal, 10 HP): no food
  // heals more (tests/food.test.js checks it); the MRE was 30 and the Food Paste 15, both now 10.
  // land: 'can' (the Cola's clatter where it lands, heard) or 'soft' (no clatter). Any timing below can be set per food too.
  food: {
    kinds: {
      waterBottle:    { style: 'twist', use: 'drink',   heal: 10, healTime: 20, land: 'can' },  // the dented steel bottle (look B)
      foodPaste:      { style: 'twist', use: 'squeeze', heal: 10, healTime: 20, land: 'soft', drinkTime: 1.8, gulpEvery: 0.5 },
      rationCrackers: { style: 'tear',  heal: 10, healTime: 20 },
      mre:            { style: 'tear',  heal: 10, healTime: 30, drinkTime: 2.8 },
      feralTomato:    { style: 'bite',  heal: 10, healTime: 20 }
    },
    // Times (s) per style [CLAUDE]: openTime = up and opened (the twist, the tear, the raise), popAt = the cap off / the tear /
    // the first bite (it is used up from here), twistLead = the cap starts turning this long before, drinkTime = the drinking or
    // the bites, a swallow or bite every gulpEvery s from gulpFirst, tossTime = the toss or the lowering, tossRelease = its share
    // when it leaves the hand. Crackers: 0.8 + 2.2 = 3 s, the old Ration use time.
    styles: {
      twist: { openTime: 1.2, popAt: 0.85, twistLead: 0.5, drinkTime: 2.0, gulpEvery: 0.55, gulpFirst: 0.35, tossTime: 0.7, tossRelease: 0.5 },
      tear:  { openTime: 0.8, popAt: 0.5, twistLead: 0, drinkTime: 2.2, gulpEvery: 0.6, gulpFirst: 0.15, tossTime: 0.5, tossRelease: 0.6 },
      bite:  { openTime: 0.6, popAt: 0.58, twistLead: 0, drinkTime: 1.8, gulpEvery: 0.6, gulpFirst: 0.55, tossTime: 0.45, tossRelease: 0.6 }
    },
    // The cap (twist): it turns `turns` rad over the twist (the hand turns with it `handTurn` rad, then lets go and takes it again,
    // as a screw cap is turned), rises `rise` m as it unscrews, then the hand lifts it off `lift` m and takes it out of view.
    // The hand on the cap reuses the Cola's (CONFIG.cola.twist.hand, fingers and CONFIG.cola.left.aim, away).
    // tilt: 0 = the hand flat on the cap as on the Cola's lid, toward 1 = its forearm line tipped down toward aim (CONFIG.cola.left.aim when unset)
    cap: { turns: 7.5, handTurn: 1.25, regrips: 2, rise: 0.004, lift: 0.05, tilt: 0 },
    // The tear (tear): the left hand takes the top corner (index hooked as on the Cola's tab, CONFIG.cola.left) and pulls a strip
    // `strip` m deep off the top, up `pull[0]` m and out to the left `pull[1]` m, turning it `twist` rad
    tear: { strip: 0.014, pull: [0.035, 0.06], twist: 0.7 },
    // Bites: on each one the food goes `in` m toward you and back in `time` s; the tomato shrinks to `shrink` of its size by the end
    bite: { in: 0.025, time: 0.22, nod: 0.6, shrink: 0.2 },
    squeeze: { flat: 0.45, pulse: 0.12, time: 0.25 }, // the tube: flattened to `flat` of its depth by the end; each squeeze presses `pulse` more for `time` s
    // The tossed bottle and tube (as CONFIG.cola.can): m/s off the hand, tumble; they bounce, slide and lie there `stay` s
    toss: { speed: 2.4, up: 1.5, side: 1.0, spin: 12, bounce: 0.35, slide: 3, stay: 30 },
    // First person, camera space (x right, y up, -z forward; rot radians, x y z) [CLAUDE, tuned on screen]. The point placed is
    // the food's mouth end (the cap end, the pack's top) for twist and tear, its middle for bite; the food hangs down from it.
    // gripAt: where the right hand closes, as a share of the length from the top (twist, tear); headTilt: rad the view tips back.
    view: {
      twist: { gripAt: 0.5, headTilt: 0.3, sip: { dip: 0.7, head: 0.5 },
        hold:  { pos: [0.15, 0.01, -0.34], rot: [0.1, -0.5, -0.06] },
        open:  { pos: [0.09, -0.06, -0.36], rot: [0.3, -0.3, 0.0] },  // upright and to the right, so the twisting hand leaves some bottle in view
        mouth: { pos: [0.012, -0.068, -0.08], rot: [1.95, 0.0, 0.0] },
        mouthDip: { pos: [0.02, -0.085, -0.1], rot: [1.6, 0.0, 0.0] },
        cock:  { pos: [0.16, -0.03, -0.24], rot: [0.5, -0.4, -0.5] },
        toss:  { pos: [0.22, -0.08, -0.42], rot: [-0.4, -0.2, -0.9] } },
      squeeze: { gripAt: 0.78, headTilt: 0.12, sip: { dip: 0.5, head: 0.4 }, // the Food Paste Tube (twist + squeeze): less tipped back; held by the crimped end
        hold:  { pos: [0.13, -0.03, -0.3], rot: [0.1, -0.5, -0.06] },
        open:  { pos: [0.08, -0.05, -0.32], rot: [0.3, -0.3, 0.0] },
        mouth: { pos: [0.012, -0.066, -0.075], rot: [1.65, 0.0, 0.0] },
        mouthDip: { pos: [0.018, -0.078, -0.095], rot: [1.45, 0.0, 0.0] },
        cock:  { pos: [0.16, -0.03, -0.24], rot: [0.5, -0.4, -0.5] },
        toss:  { pos: [0.22, -0.08, -0.42], rot: [-0.4, -0.2, -0.9] } },
      tear: { gripAt: 0.72, headTilt: 0.06,
        hold:  { pos: [0.14, -0.06, -0.32], rot: [0.05, 0.9, 0.0] },
        open:  { pos: [0.05, -0.03, -0.3], rot: [0.05, 1.15, 0.05] },
        mouth: { pos: [0.01, -0.045, -0.1], rot: [1.25, 1.2, 0.0] },
        cock:  { pos: [0.14, -0.12, -0.3], rot: [0.0, 0.9, 0.0] },
        toss:  { pos: [0.2, -0.42, -0.3], rot: [-0.3, 0.9, 0.0] } },  // the empty pack goes down out of view (crumpled away)
      bite: { headTilt: 0.04,
        hold:  { pos: [0.13, -0.11, -0.3], rot: [0.0, 0.0, 0.0] },
        open:  { pos: [0.03, -0.07, -0.18], rot: [0.1, 0.0, 0.0] },
        mouth: { pos: [0.01, -0.06, -0.11], rot: [0.15, 0.0, 0.0] },  // its side to the mouth (the calyx stays up)
        cock:  { pos: [0.1, -0.1, -0.22], rot: [0.3, 0.0, 0.0] },
        toss:  { pos: [0.16, -0.4, -0.26], rot: [0.0, 0.0, 0.0] } }   // the empty hand goes down out of view
    }
  },
  held: {
    // The keycard swipes down the door's reader while it unlocks (Laurent: "swipe up to down"): it reaches forward (m) to
    // `top` (m above its hip spot) in reachTime s, swipes down to `bottom` in swipeTime s, then waits there until keyTime ends
    // rot: the hand's turn at the reader (rad: pitch, yaw, roll, like the poses above)
    // 2026-11-28 (Laurent, R1875): a repair with the Multitool: the tool comes up in the right hand (the weapon goes down), reaches
    // forward and works with a small twist and jiggle while the key is held; let go, it goes back. All [CLAUDE], tune on screen.
    repairWork: { reach: 0.12, up: 0.06, left: 0.04, rot: [0.25, 0.5, 0.2], inTime: 0.3, twist: 0.22, twistRate: 9, jiggle: 0.008, jiggleRate: 23 },
    keySwipe: { reach: 0.14, left: 0.08, top: 0.1, bottom: 0.01, rot: [0.1, 1.2, -0.1], reachTime: 0.35, swipeTime: 0.45 }, // tuned on screen: the card face shows, it stays in view
    mustHold: ["med", "key"], // categories used from the hand (R49: "maybe other things I haven't planned yet": add them here)
    bigMin: 0.16,           // m: an item this wide or wider across its face gets the 'big' hold: by its edge, low, turned edge-on (Metal Plates, Toolbox, Holographic Screen, Motherboard; 0.16 keeps the ammo box, 0.15, as it was)
    fistMax: 0.06,          // m: an item this thin or thinner (its two smaller sides) is held in a closed hand; a wider one is gripped by its near edge
    edgeDepth: 0.02,        // m: how much of a wide item's edge the fingers wrap (half, front to back)
    edgeWidth: 0.03,        // m: the most of a wide item's thickness the hand closes on (half)
    fistAt: 0.35,           // share of a fist-held item's length, from the bottom, where the hand closes
    raiseTime: 0.25,        // s: the item comes up from below
    idleBob: 0.003,         // m: slow breathing bob
    // Places in front of the eye (camera space: x right, y up, -z forward; rot in radians), at the hip and while using a med
    poses: {
      fist: { hip: { pos: [0.12, -0.14, -0.28], rot: [0.15, 0.35, -0.2] }, use: { pos: [0.05, -0.13, -0.24], rot: [0.75, 0.8, 0.35] } },
      edge: { hip: { pos: [0.13, -0.15, -0.31], rot: [0.15, 0.45, -0.2] }, use: { pos: [0.05, -0.12, -0.27], rot: [0.6, 0.8, 0.3] } },
      big: { hip: { pos: [0.21, -0.2, -0.34], rot: [0.1, -0.25, -0.15] }, use: { pos: [0.21, -0.2, -0.34], rot: [0.1, -0.25, -0.15] } } // 2026-11-12: Metal Plates, carried edge-on low right, clear of the crosshair (tuned on screen)
    }
  },

  // Round 49: item models (meds, ammo, keys). Code models in src/models/item-models.js, viewer src/tools/item-viewer.html.
  // Colours are in CONFIG.weaponModels.colours (the same painted textures as the weapons). Picked: Round 51; in the game from step 2.
  // Container models (3D Assets, 2026-11-13): textured models for the container types of 2026-11-12, made with the weapon kit's
  // painted textures (src/models/container-look.js). Two options per type (Claude's proposals, A and B) in
  // tools/container-viewer.html; '0' is the old grey-box placeholder. The game draws pick[type]. Shapes and colours are
  // placeholders until Laurent picks. The Crew Locker is a school locker in both options (Laurent, 2026-11-12); the Pirate
  // Stash wears the Pirates' look in both (Laurent, 2026-11-13).
  // Map props of 2026-11-17 (Laurent's list; src/models/prop-look.js, viewer tools/prop-viewer.html). Never looted.
  // One look each, Claude's proposals; colours are placeholders until Laurent sets them.
  propModels: {
    texelsPerMetre: 96,     // texture density, as containers (CLAUDE)
    buildCache: true,       // [CLAUDE] 2026-11-24 performance: a prop model is built once per look and copied for the props alike (models/prop-look.js); false builds every prop
    // 2026-11-23 (Laurent R1381 "do props next") [CLAUDE numbers]: props, containers and surface items use the kit's smooth
    // materials (WeaponKit builder smooth: the painter at smoothScale x the pixels over the same tile, smooth filtering) and a
    // softer edge wear (edge: corners this much brighter; the weapons keep CONFIG.weaponModels.wear.edge 1.55). false = crisp as before.
    smooth: true, smoothScale: 2, edge: 1.22, smoothChips: 0.6, // smoothChips: share of the paint chips kept, at half their size
    budget: 400,            // triangles per prop (3D Assets skill: props 50 to 400); the engine is a set piece and may go over (CLAUDE)
    consoleLook: 'A',       // R809 / R810 (2026-11-19): the Console prop's look, 'A' slant-top station, 'B' pedestal, 'C' cabinet with a CRT (models/console-look.js),
                            // where its Sector is not in consoleLookBySector (the Common Sector's hangars: A, R811)
    crateLook: ['A', 'B', 'C'], // R815 (Laurent 2026-11-19: "I like all of them, they could alternate between the three", models/crate-look.js): the Crate
                            // prop's look, 'A' banded cargo crate, 'B' cargo pod, 'C' pallet load; a list = each crate takes one by its id (def.look on a prop wins)
    cableLook: 'A', // R875 (Laurent 2026-11-19: "A", models/cable-look.js): the Hanging cables look: A sagging loops (B drop to the floor, C umbilical hose kept in the viewer)
    cables: { colours: ['black', 'cable', 'black', 'valve', 'pipe', 'hazard'] }, // R861: the cables' colours in turn (keys of colours) [CLAUDE]
    homeyLook: { sofa: 'C', armchair: 'A', rug: 'B', floorLamp: 'B', lowTable: 'C', crtSet: 'C', pictureFrame: 'B', wallShelf: 'B' }, // R1189 (Laurent 2026-11-22, models/homey-look.js): the HUB homey props' looks (def.look on a prop wins)
    asclepiusLook: { gurney: 'A', wheelchair: 'A', medCart: 'A', /* 2026-11-25 (Laurent): hospital set picks; the tipped ones follow */ hospitalBed: 'C', privacyCurtain: 'A', seatRow: 'A', medCabinet: 'B', departureBoard: 'C', doorNumber: 'A', planterOvergrown: 'A', workshopBench: 'A' }, // A4 (2026-11-23): R1350 (Laurent): workshop bench A // A3 (2026-11-23): R1348 (Laurent): board C, light box A, planter A // R1337 (Laurent 2026-11-22, models/asclepius-props.js): the Asclepius props' looks; def.look on a prop wins. Seat row B is kept for The Grand station map (R1338)
    // Asclepius A3 (2026-11-23, models/asclepius-props.js) [CLAUDE]: the departure board's and door light boxes' glow while the floor is
    // powered (0 to 1 of the full colour), the share of light boxes that are dead, how far the torn-loose board (look C) tilts (rad)
    asclepiusA3: { boardLevel: 0.85, doorLevel: 0.7, doorDead: 0.25, boardTilt: 0.16 },
    bedLook: 'C', bunkLook: 'C', // R813 (Laurent 2026-11-19: "C and C", models/bed-look.js): the Bed and Bunk bed props' looks: bed A crew berth, B tubular cot,
                            // C bunker cot; bunk A tubular, B enclosed berth, C bunker angle iron (def.look on a prop wins)
    consoleLookBySector: { engineering: 'A', storage: 'A', bridge: 'A', admin: 'C', residential: 'C', medical: 'B', security: 'B' }, // R810 (Laurent 2026-11-19); world.js sets the prop's look from the space it stands in
    specimenTank: { glassOpacity: 0.22, liquidOpacity: 0.55, shardOpacity: 0.5, liquidLevel: 0.86, brokenShare: 0.375 }, // S2 (2026-11-18): glass, liquid and shard opacity, liquid height (share of the tube), share broken when the map gives no Broken [CLAUDE]
    surgicalLamp: { glow: 0xd8d2c0, glowLevel: 0.25 }, // R733 B (2026-11-18): the lenses' faint glow while the floor's Fusebox is on: colour, and the share of it shown [CLAUDE]
    radioTransmitter: { glow: 0x5fd8e6, stripLevel: 0.7, screenLevel: 0.9, ledLevel: 1, dataRate: 12, // R751 (2026-11-18): the transmitter's lights while the floor is powered [CLAUDE]
      ledColours: ['#7fe8f0', '#7fe8f0', '#7fe8f0', '#9ff0ff', '#ffb347', '#ff4a3a', '#6cff9a'], ledMix: [0.12, 0.3, 0.45] }, // LED colours; shares: dark below 0.12, steady to 0.3, data flicker to 0.45, the rest blink
    animStep: 0.1,          // R751: s between redraws of animated prop textures (blinking LEDs, scopes) [CLAUDE]
    holoTable: { glow: 0x6fd6e0, glowLevel: 0.35, beamLevel: 0.55, ringLevel: 0.8, tiltX: 0.42, tiltZ: 0.22 }, // S4 (2026-11-18, R712 B): the holo map table's faint hologram while the floor's Fusebox is on: colour, the share shown, the beam's and ring's share of that, the map's lean (rad) [CLAUDE]
    // S5 (2026-11-18, R713 B): the landed shuttle, open rear ramp up into a small bay. Model space: 8 m long along z, ramp at the
    // front (+z), nose at the back; m unless said. Collision boxes from PropRules.shuttleSolids (hull walls, nose, engine pods,
    // bay floor, ramp as rising steps you and Pirates walk up, the seat bench and the rack) [CLAUDE]
    shuttle: { hullW: 3.3, wallT: 0.15, floorY: 0.5, roofY: 2.95, noseLen: 2.0, rampLen: 2.3, rampStep: 0.06, // hull width, wall thickness, bay floor top, roof top, nose and ramp lengths, ramp rise per step box
      podR: 0.42, podY: 1.1, podZ0: -0.2, podBack: 0.3, podTop: 1.55, // engine pods: radius, centre height, front end (model z), gap from the bells to the footprint's end, collision top (under 1.5 m + a jump's reach is out of reach)
      seatD: 0.45, seatH: 0.45, rackD: 0.4, aiStepUp: 0.55, // seat bench depth and height (left wall), gear rack depth (right wall); Pirates step this high onto the ramp and bay floor
      light: 0xcfe6e2, lightLevel: 0.45 }, // the bay's ceiling strip while the floor's Fusebox is on (a glow, no real light)
    // 2026-11-21 (R1052, Laurent: public bathrooms, "a stall row and a sink row"; models/bathroom-look.js). Look and numbers [CLAUDE].
    // stallRow: stalls side by side, each stallW m wide (the count = the prop's width / stallW, rounded); partitions start gap m above
    // the floor; doors = the states the stalls take in turn from a start picked by the prop id (closed, open = swung in by openAngle
    // rad, ajar = by ajarAngle, hanging = the top hinge torn, the door on its bottom one with the free corner on the floor, torn = the door lies on the floor in front, gone = no door)
    // sinkRow: a wall-hung counter at counterH m, basins (3 under 2.4 m wide, 4 from there; R1052 "3 to 4"), a mirror strip from
    // mirrorY0 to mirrorY1 m, cracked; broken = the share of mirror panes with an impact hole and shards below
    bathroom: { stallW: 0.92, gap: 0.16, doorH: 1.68, openAngle: 1.25, ajarAngle: 0.45,
      doors: ['closed', 'open', 'torn', 'ajar', 'hanging', 'open', 'gone'],
      counterH: 0.86, basinW: 0.42, basinD: 0.3, fourFrom: 2.4, mirrorY0: 1.08, mirrorY1: 1.78, broken: 0.5 },
    budgets: { gurney: 450, gurneyTipped: 450, wheelchair: 500, wheelchairTipped: 500, /* 2026-11-25: hospital set H1: tube frames, castors, the chair's big wheels [CLAUDE] */ workshopBench: 800, weightRack: 650, suitPod: 500, /* 2026-11-23: Asclepius A4: bench clutter and pegboard tools, the rack's plates, the pod's suit [CLAUDE] */ hospitalBed: 600, planterOvergrown: 600, displayTower: 800, /* 2026-11-23: Asclepius A3: leaves; the tower's screens and plinth [CLAUDE] */ /* 2026-11-22: Asclepius hospital bed: boards, rails, castors (look B has an IV pole) [CLAUDE] */ sofa: 450, crtSet: 450, /* 2026-11-22: HUB homey props: tube frames and cushions [CLAUDE] */ stallRow: 1800, sinkRow: 1500, /* 2026-11-21: set pieces; the stall row is mostly its cell toilets (380 each), the sink row 3 to 4 basins with taps and traps [CLAUDE] */ hangingCables: 800, shuttle: 2000, wasteTank: 800, generator: 800, surgicalLamp: 400, radioTransmitter: 800, relayMast: 800, evaSuitRack: 800, holoTable: 450, bunkBed: 550, bunkBedFallen: 600, shelfFallen: 500, ductRun: 300, cableTray: 300, pipeRun: 300, /* 2026-11-25: ceiling runs, for a 6 m length (they grow with length) [CLAUDE] */ ductElbow: 150, ductVent: 150, pipeElbow: 320, cableTrayBroken: 400 /* 2026-11-25: C1 joints [CLAUDE] */, ceilingGrid: 360, fallenCeiling: 380, /* 2026-11-25: C3 [CLAUDE] */ wallDuct: 250, wallConduit: 180, ventGrille: 150, /* 2026-11-25: C4, risers for an 8 m room [CLAUDE] */ stripLamp: 270, stripLampHanging: 340 /* 2026-11-25: C2 lamps (A 204 / 276, B 264 / 336, C 86 / 158 whole / one rod), the caged look B the most [CLAUDE] */ }, // bunkBedFallen (2026-11-20): the bunk on its side plus its bedding on the floor [CLAUDE]
    // bunkBed (2026-11-19, R813): two beds stacked, posts, rails and a ladder [CLAUDE] // S5: the shuttle fills a 14 m hangar and has a walk-in bay, 2000; S4: the mast's lattice and the rack's four suits need more than 400; the holo table 450 with its hologram [CLAUDE]; // S3: the surgical lamp is a fixture but a 400-triangle set piece, not a 150 wall piece; // Ring Station set pieces (2026-11-18, `ring-props-build-plan.md`): bigger budgets per type; others use `budget` [CLAUDE]
    // 2026-11-19 (Laurent): the cover props (models/cover-props.js), made for the player and Pirates to crouch behind. Their collision box
    // carries cover: true (world.js), so Pirates prefer them (CONFIG.pirates.tactics.coverPropBonus); the flipped table and the furnishing
    // tool's grey 'cover' placeholder (a block with label 'cover') count too. Every other prop still works as cover by its size.
    // 2026-11-21 (Laurent): soft props. AP Rounds (ammoKinds pierceSoft) pass through them (world.js tags their shot boxes soft: true; CombatRules.castSoft).
    // Props not listed (metal: server, fridge, container, vending, cabinet, blast door) stop every round. The list is [CLAUDE: which props count as soft; tweak here].
    softTypes: ['crate', 'bigBox', 'drawer', 'trash', 'coverTable', 'tableFlipped', 'coverDrawers', 'coverPile', 'coverCouch', 'bed', 'bunkBed', 'bunkBedFallen', 'shelf', 'shelfFallen', 'hospitalBed', 'privacyCurtain', // 2026-11-22: Asclepius bed and curtain
      // 2026-11-23 (Laurent: "thinner or softer props"): seats, padded furniture, thin-topped tables and desks, sheet-metal cabinets,
      // boards and small light things [CLAUDE: the pick, see decisions.md]. Kept solid: drums, counters, consoles, servers, machines, tanks, containers, blast doors
      'officeChair', 'officeChairFallen', 'chair', 'stool', 'stoolFallen', 'armchair', 'sofa', 'windowSeat', 'seatRow', 'pew', 'messBench', 'gymBench', 'curvedBench',
      'workDesk', 'lDesk', 'table', 'longTable', 'roundTable', 'lowTable', 'operatingTable',
      'tallCabinet', 'wallCabinet', 'medCabinet', 'coverCabinet', 'firstAidBox', 'wallShelf',
      'board', 'sign', 'pictureFrame', 'evaSuitRack', 'stallRow', 'fuelCan', 'floorLamp', 'planter',
      'gurney', 'gurneyTipped', 'wheelchair', 'wheelchairTipped', 'ivStandFallen', // 2026-11-25: hospital set H1, tube frames and pads [CLAUDE]
      'medCart', 'wasteBin', 'bodyBag'], // 2026-11-25: hospital set H3 (bodyBag: H4), a sheet-metal drawer cart and a polymer bin [CLAUDE]
    coverTypes: ['coverTable', 'coverCouch', 'coverFridge', 'coverServer', 'coverDrums', 'coverCabinet', 'coverPile', 'tableFlipped',
      'coverContainer', 'coverBlastDoor', 'coverCheckpoint', 'coverVending', 'coverTerminal', 'coverDrawers', 'coverVendingBack',
      'gurneyTipped', 'wheelchairTipped'], // 2026-11-25 (R1444, Laurent): the tipped gurney and wheelchair count as cover (the fallen IV stand does not) // 2026-11-21: drawer pile (Laurent, office variation for the fallen cabinet); second batch (2026-11-19): tall (container, blast door), narrow (checkpoint), retro (vending machine, CRT terminals)
    // 2026-11-19: props with real glass panes (map-loader.js propPanes -> glass.js): y0 to y1 m above the floor, spans = [from, to] shares
    // of the prop's length from its left end. The checkpoint barrier: solid to 1.02 m, two panes to 1.54 m between three posts [CLAUDE].
    panes: { coverCheckpoint: { y0: 1.02, y1: 1.54, spans: [[0.04, 0.48], [0.52, 0.96]] } },
    fixtures: ['poster', 'posterLarge', 'camera', 'electric', 'screen', // on a wall or the ceiling: no collision, nobody walks round them (level.fixtures); screen since 2026-11-18 (it was a solid slab on the floor)
      'extinguisher', 'firstAidBox', 'wallPhone', 'board', 'notes', 'wallCabinet', 'clock', 'sign', // F1 (2026-11-18) Admin wall pieces B1 to B6, B9, B12
      'surgicalLamp', // Ring Station S3 (2026-11-18): hangs from the ceiling over an operating table
      'hangingCables', // R861 (2026-11-19, models/cable-look.js): cable bundles hung from a tall room's ceiling
      'screenBroken', // 2026-11-20
      'rug', 'pictureFrame', 'wallShelf', 'departureBoard', 'doorNumber',
      'ductRun', 'cableTray', 'pipeRun', 'ductElbow', 'ductVent', 'pipeElbow', 'cableTrayBroken', // 2026-11-25: the ceiling set C1
      'stripLamp', 'stripLampHanging', // 2026-11-25: the ceiling set C2 lamps
      'ceilingGrid', 'wallDuct', 'wallConduit', 'ventGrille', // 2026-11-25: the ceiling set C3 grid, C4 upper wall (fallenCeiling is a solid floor piece, as the grey blocks)
      'mapSign', // 2026-11-26 (Laurent): the lit map screen on a wall (models/map-sign.js)
      'ivStand', 'vitalsMonitor', 'bodyBagEmpty'], // bodyBagEmpty 2026-11-25 (R1441): lies on the floor, walked over // 2026-11-25 (R1439 A, models/hospital-props.js): the standing IV stand stands on the floor but is never solid (walked and shot through) // 2026-11-25 (R1445 to R1453, models/ceiling-props.js): ceiling runs, never solid (R1448 A) // 2026-11-23: Asclepius A3 wall pieces (y = bottom above the floor) // 2026-11-22 (models/homey-look.js): the rug lies on the floor and is walked over; the other two hang on a wall // 2026-11-20: the wall screen torn loose and tilted (models/prop-look.js)
    defaultY: { poster: 1.2, posterLarge: 1.0, electric: 1.0, screen: 1.3, screenBroken: 1.4,   // m: bottom above the floor when the map gives no y (CLAUDE)
      extinguisher: 0.55, firstAidBox: 1.35, wallPhone: 1.2, board: 1.0, notes: 1.15, wallCabinet: 1.5, clock: 2.05, sign: 1.75, // F1 [CLAUDE]
      mapSign: 0.7, // 2026-11-26: the map sign's bottom [CLAUDE]
      surgicalLamp: 1.85, // S3: the lamp's lowest point (its handles) [CLAUDE]
      departureBoard: 2.9, doorNumber: 2.68, // 2026-11-23: Asclepius A3: the board above the screens on Arrivals' wall, the light box just over a 2.6 m door [CLAUDE]
      hangingCables: 3.5, // R861: the cables' lowest point when the map gives no y (look B lies on the floor: give it y 0) [CLAUDE]
      pictureFrame: 1.35, wallShelf: 1.45, // 2026-11-22: HUB homey wall pieces' bottoms [CLAUDE]
      wallDuct: 3.0, wallConduit: 2.5, ventGrille: 4.0 }, // 2026-11-25: ceiling set C4, the upper-wall pieces' bottoms (the risers reach the ceiling) [CLAUDE]
    lowY: { ventGrille: [5, 2.4] }, // 2026-11-25 (C4): [room height under which, bottom]: the high vent grille sits at 2.4 m in a room under 5 m
    // F1 (2026-11-18): budgets of the furnishing plan (section 3): large furniture `budget`, wall pieces `wallBudget`,
    // small surface items `itemBudget` [min, max]. The prop viewer marks anything over in red.
    wallBudget: 150, itemBudget: [12, 60],
    // 2026-11-25 (asclepius-ceiling-set-plan.md, R1445 to R1453 defaults; models/ceiling-props.js): the ceiling set.
    // hang: m from the ceiling down to a piece's top when the map gives no y (R1447 C: it hugs the ceiling; a y puts its bottom
    // there on longer rods); minY: m, the lowest a hugging piece's bottom goes in a low room. Runs (R1451 B): w is the length along
    // the run, any length (the furnishing tool uses 1.5 m steps up to maxLen); hangers every hangerStep m starting hangerStep / 4
    // in from the left end, so runs laid end to end keep one rhythm. look: the look when def.look is not set [CLAUDE]
    // lowOk: types whose bottom may go under minY (the broken tray reaches down by design); ductD, pipeD, trayDepth: the runs' default
    // sizes across and deep, which the elbows, the vent end and the broken tray match
    ceiling: { hang: { ductRun: 0.12, ductElbow: 0.12, ductVent: 0.12, cableTray: 0.3, cableTrayBroken: 0.3, pipeRun: 0.2, pipeElbow: 0.2, stripLamp: 0.4, stripLampHanging: 0, ceilingGrid: 0.4 }, minY: 2.3, lowOk: ['cableTrayBroken', 'stripLampHanging'],
      ductD: 0.6, pipeD: 0.6, trayDepth: 0.15, step: 1.5, maxLen: 24, hangerStep: 3,
      look: { ductRun: 'B', cableTray: 'C', pipeRun: 'A', stripLamp: 'C', ceilingGrid: 'A' }, // R1454 (2026-11-25, Laurent): duct B, cable tray C, pipe A; R1455: lamp C; R1456: grid A
      // C2 lamps (2026-11-25): stripLamp hangs on 0.4 m rods (hang); glow: colour and the share shown while the floor is powered (R1449 B),
      // one additive material per look and floor (look C's flat diffuser x diffuserBoost, to match the tubes); glowHanging: the one-rod lamp glows too; hangTilt: rad the one-rod lamp turns from
      // level (1.25 = nearly upright), less in a room too low for it; bentRod: rad the loose rod kinks; floorShift: m between floors in
      // game x (map-loader FLOOR_SHIFT), to give each floor its glow [CLAUDE]
      // C3 grid (2026-11-25): tile m (0.6 m tiles), holes [min, max] tiles gone per piece, fallenTilt rad the fallen section lies at [CLAUDE]
      grid: { tile: 0.6, holes: [3, 6], fallenTilt: 0.17 },
      lamp: { glow: 0xdfeaf0, glowLevel: 0.55, diffuserBoost: 1.5, glowHanging: true, hangTilt: 1.25, bentRod: 0.6 }, floorShift: 1000 },
    // 2026-11-20 (Laurent: "Broken off-centered (tilted) wall mounted screen"): tilt = [min, max] rad down on the loose side (each screen
    // picks one by its id), lean = rad its bottom swings off the wall, cable = m of cable hanging from the dropped corner (0 = none) [CLAUDE]
    screenBroken: { tilt: [0.2, 0.32], lean: 0.05, cable: 0.35 },
    // 2026-11-18 (Laurent, Ring Station: posters and electrical boxes off the walls): BluuPrints puts a wall fixture's back on the
    // wall line, but the game draws each room's wall CONFIG.level.wallThickness inside that line, so they were hidden in the wall.
    // map-loader.js placeFixtures sets each fixture within `reach` m of a wall (not a doorway) on that wall's room face, facing
    // away from it (slanted walls too, by yaw). `gap`: m off the face; under `trimTop` m the back clears the lower panel and its
    // trim by `trimClear`. Numbers CLAUDE.
    // 2026-11-18 (Laurent: "Make shelves not full so I can place free loot inside"): the open shelf (models/office-look.js).
    // boards: how many (bottom to top, the top one at the shelf's h); bottom: m, the lowest board; post: m, post width;
    // span: m between posts along a long side. Free loot inside a shelf's footprint lies on a board at or under lootTop m,
    // picked at random each run (loot.js) [CLAUDE, R768]
    shelf: { boards: 4, bottom: 0.12, post: 0.045, span: 1.2, lootTop: 1.6 },
    shelfFallen: { spill: 0.7, items: 9 }, // 2026-11-20 (Laurent: the fallen shelf): m of floor in front of its top end for what fell off, how many pieces lie there (plus a bottle; two boxes stay between the boards) [CLAUDE]
    wallSnap: { on: true, reach: 0.6, gap: 0.005, trimTop: 1.2, trimClear: 0.06, skip: ['surgicalLamp', 'hangingCables', 'ivStand', 'vitalsMonitor', 'bodyBagEmpty',
        'ductRun', 'cableTray', 'pipeRun', 'ductElbow', 'ductVent', 'pipeElbow', 'cableTrayBroken', 'stripLamp', 'stripLampHanging', 'ceilingGrid'], // 2026-11-25: the ceiling set hangs where the map puts it (a lamp or vent within reach of a wall was being moved onto it) // ivStand 2026-11-25: a floor piece that is never solid, never put on a wall
      drop: { screenBroken: 0.45 } }, // drop (2026-11-20): m a wall piece reaches below its y (the broken screen's dropped corner, up to about 0.4 m at 1.6 m wide), so it clears the lower panel too [CLAUDE] // skip: ceiling fixtures that are never put on a wall (S3)
    colours: {
      steel: 0x6d7275, steelBright: 0x9aa0a2, dark: 0x1a1d1f, black: 0x262827, frame: 0x34393c,
      seat: 0x4a3a30,       // stool seat: worn brown vinyl
      tableTop: 0x8f8a7c,   // pale grey laminate (flipped table, long table)
      counter: 0x59635c, worktop: 0x8d9294, knobHot: 0x8a2a22, knobCold: 0x2a4a8a,
      engine: 0x3f4a3c,     // engine: machinery green
      hazard: 0xb8902a, exhaust: 0x5a4636, pipe: 0x5b5a52, valve: 0x6e2a1e, wheel: 0xa8231c,
      rack: 0x2b3033, cable: 0x2a4a8a,
      console: 0x3a4246, keys: 0x4a4f52, gripRed: 0xa8231c, gripYel: 0xc9a22a, gripBlk: 0x1f1f1f,
      screen: 0x39ff88,     // screen glow (the Computer Panel's green)
      posterPaper: 0xd8d2bf, tape: 0xb7ab86,
      camera: 0xc9ccc6, lens: 0x0c1418, ledRed: 0xff2a1a,
      drumPaint: 0x46566a, drumBand: 0xb7b29c, hoop: 0x3b3f40,
      electric: 0x8c9294,   // power box housing (loop 2: paler panel grey)
      electricDoor: 0x6f777a, camDark: 0x23282b, // power box door; dark gunmetal for mounts, joints and seams
      rackGlow: 0xff8a2a,   // weapon rack: the lit line on each magnetic bar (2026-11-17 Laurent: orange)
      // F1 Admin kit (2026-11-18, models/office-look.js and models/surface-items.js). Placeholders [CLAUDE], refs 5, 8, 10, 12; no wood
      chairSeat: 0x2f3436,  // office chair: dark grey fabric seat and back
      chairShell: 0x3d4447, // its polymer back shell and arm pads
      deskTop: 0x7e8076,    // workstation and L desks: pale grey laminate top on a polymer core
      deskBody: 0x4b5254,   // desk side panels, modesty panel, drawer pedestal (painted steel)
      tableRound: 0x6f746e, // round conference table top: grey laminate
      cabinetTall: 0x5d6466, // tall cabinet, wall cabinet: grey office steel
      galley: 0x6a7068, galleyTop: 0x9a9e9c, hob: 0x1c1e1f, // galley unit: cabinets, steel worktop, black hob
      glass: 0x0e1416,      // dead screens (monitors, datapads, microwave window)
      monitor: 0x2a2d2e,    // slim display panel (dark polymer)
      // 2026-11-18 (Laurent: surface items more futuristic): pale ship panel and gunmetal, as the Console desk; a dead cyan light line
      sciShell: 0xa9ada5, sciTrim: 0x3a4045, accent: 0x2f7d86,
      paper: 0xcfc9b6, paperB: 0xb9b4a2, cardboard: 0x8f7a5a, // sheets; older sheets; ration boxes and pin-board backing card
      binderA: 0x2b4a6e, binderB: 0x6e2b2b, binderC: 0x3a3f3a, // binders and book spines (three colours, so a room stays few draw calls)
      mug: 0xd8d4c8, mugB: 0x4a6a7a, tin: 0x8a8e8a, bottle: 0x3a6a4a, cap: 0x1c1e1f, food: 0x7a6a3a,
      radio: 0x40474a,      // comms unit: dark blue-grey (2026-11-18; was olive drab)
      lampShade: 0x8d9294,  // task light: pale brushed grey (2026-11-18; was teal-grey enamel)
      extinguisher: 0xa8231c, firstAid: 0x2f7a46, cross: 0xe8e8e0, phone: 0xc8c4b4,
      boardWhite: 0xdcdcd4, boardFelt: 0x5a6266, boardFrame: 0x8a8e8e, ink: 0x2a4a8a, inkRed: 0x8a2a22,
      chronoGlow: 0xc8c8c8, signPlate: 0x2a2f31, signText: 0xd8d4c4,
      floorRing: 0x8a8264,  // the round table's floor ring (option B of the ring pattern, R700)
      // Ring Station set pieces S1 (2026-11-18, models/ring-props.js) [CLAUDE]
      stall: 0x76847f, stallDoor: 0x6a7873, // 2026-11-21 bathroom kit (models/bathroom-look.js): stall partitions and doors, painted steel in a dull grey-green [CLAUDE]
      sinkTop: 0xb4b8b2, mirror: 0x8d9ea6, mirrorBack: 0x15191b, // the sink row's pale polymer counter, the mirror's cool grey, the dark backing behind a smashed pane
      tankShell: 0x8f9496,  // water and oxygen tanks: pale ship-panel grey
      wasteTank: 0x4f5340,  // waste tank: stained olive
      genCase: 0x5c6468,    // generator casing and turbine drum: blue-grey steel
      // Ring Station set pieces S2 (2026-11-18): specimen tanks [CLAUDE]
      tankGlass: 0x7d9a98, tankLiquid: 0x252e1e, // see-through glass; murky dead olive liquid (R711: dead, not lit)
      specimen: 0x101210, residue: 0x1a1d15,     // the dark Astropod shape inside; dried residue in a broken tank
      // Ring Station set pieces S3 (2026-11-18): Research Room and Kitchen [CLAUDE]
      crateBody: 0x535a3f, cardboardB: 0x7d6a4c, wrap: 0xb9bcb4, strap: 0x2b3a5a, // crates (2026-11-19, models/crate-look.js): olive steel, a second cardboard, pale wrap film, blue straps [CLAUDE]
      mattress: 0x5f6668, blanket: 0x3a4650, blanketB: 0x4d5040, pillow: 0xb5b1a3, webbing: 0x3b3a33, curtain: 0x56605f, // beds and bunks (2026-11-19, models/bed-look.js): grey ticking, navy-grey and olive wool, off-white pillow, dark webbing straps, faded curtain [CLAUDE]
      surgPad: 0x2b3134,    // operating table and scanner bed pads: dark blue-grey vinyl
      rangeBody: 0x868b8b,  // cooker: brushed steel body and oven doors
      // Ring Station set pieces S4 (2026-11-18): EVA suits and helmets [CLAUDE]
      evaSuit: 0xb0ab9b,    // worn off-white suit fabric
      // Ring Station set pieces S5 (2026-11-18): the shuttles [CLAUDE]
      shuttleHull: 0x8b908b, // hull plating: weathered pale ship panel, a shade darker than sciShell so the trims read
      shuttleBay: 0x41474a,  // bay walls, ceiling and bulkhead inside: dark blue-grey
      // cover props, second batch (2026-11-19, models/cover-props.js) [CLAUDE]
      cargo: 0x6b5a3e,       // cargo container: faded ochre paint
      vendBand: 0x6e2f2b,    // vending machine: faded oxblood control panel (retro)
      bakelite: 0x3a2a20,    // knobs and buttons: dark brown bakelite (retro)
      // HUB homey props (2026-11-22, models/homey-look.js), from Laurent's HUB picture 6 [CLAUDE: the shades]
      upholRust: 0x8a4524, upholMustard: 0x8c6a2c, upholOlive: 0x55573a, // upholstery: rust, mustard vinyl, olive canvas
      cushionCream: 0xc8b48c, cushionMustard: 0x9c7a34,                    // throw pillows
      rugShag: 0x5b4330, rugWeave: 0x7a3a22,                               // shag rug, woven rug and runner
      chrome: 0xb9bec0, homeShade: 0xd9b67a, homeGlow: 0xffc27a,           // chrome tubes, lamp shades, bulbs
      smokedGlass: 0x3a3632, crtHousing: 0xa4542a, crtBeige: 0xb8ad94, screenGlow: 0xb8e0b0, // table glass, TV housings, lit screens (tint)
      // Asclepius props (2026-11-22, models/asclepius-props.js, asclepius-models-build-plan.md): the grimy hospital (R1154), white
      // and teal from medical-05 gone grey with dirt [CLAUDE: the shades]
      medWhite: 0xb4b1a4, medGrey: 0x8b8c84, medTeal: 0x3f7f7a, medTealDark: 0x2b5653, // grimy white panels, panel grey, faded teal, dark teal
      sheet: 0xa9a89a, sheetStain: 0x7d7158, medMattress: 0x5d7774,                     // sheets (grey-white), a stain, teal-grey mattress
      privCurtain: 0x8aa6a0, privCurtainB: 0x9c9a86, curtainCross: 0x9b3a32,                     // privacy curtains: pale teal, dirty beige; the faded cross
      seatShell: 0x3e6d73, seatShellB: 0x6b2f2a, seatVinyl: 0x3a2f2c,                     // waiting seats: teal polymer, oxblood vinyl, its dark seam
      cabGlass: 0x9fb8b4, bottle: 0x7a5a2c, bottleB: 0xcfcab8, pillBox: 0xd2cdbd, redCross: 0x9e2b25, // cabinet glass, brown and white bottles, boxes, the red cross
      // Asclepius A3 (2026-11-23, Arrivals and lobby) [CLAUDE: the shades]
      planterTeal: 0x4a6a66, planterGrey: 0x7a7a72, soil: 0x2f2620, soilDry: 0x4a3f33,   // troughs: teal polymer, concrete grey; wet and dry soil
      leafA: 0x355c27, leafB: 0x4b6d2f, leafDark: 0x233d22, vine: 0x34491f,              // live plants (R1159)
      stemDry: 0x6b5d45, leafDry: 0x7f6c49,                                               // dead stems and leaves (R1333 B)
      growLamp: 0x3c4446, screenDead: 0x101517, glassCrack: 0x1d2427, benchSlab: 0x3d3a35, // dead grow light, dead screens, cracked one, bench vinyl
      // Asclepius A4 (2026-11-23, workshop, gym, chapel, store) [CLAUDE: the shades]
      benchTop: 0x5a5f5c, pegboard: 0x6b6a5e, gearCase: 0x9a9482, binBlue: 0x2f5a86,       // workshop: steel top, pegboard, test gear case (basement-01), parts bins
      gymPad: 0x9a6328, gymPadSplit: 0x2a2420, treadBody: 0x9da09a,                       // gym: worn orange pad (gym-02), its split, treadmill grey-white (gym-01)
      weightPlate: 0x232526, plateRed: 0x7e2a22, suitShell: 0xb2b0a6, suitTrim: 0xb06a22, // plates, red plates, suit pod shell and orange trim (gym-02)
      pewCream: 0xbcb39c, altarRunner: 0x5d2a2a,                                          // chapel: cream painted steel (chapel-01), faded maroon runner
      genRed: 0x9a3020, fuelRed: 0x9c2a1e, fuelRedDark: 0x6a1c14,                         // store: generator tank, jerry can and its pressed X
      bloodDry: 0x3e1714, // 2026-11-25: hospital set H4, dried blood (body bag stain and drag smear) [CLAUDE]
    },
    // F1 (2026-11-18): monitors' screens. Everything is abandoned (R693), so most are dead (dark glass); `litShare` of them
    // (seeded per item) still show a dim green screen [CLAUDE, R701].
    screens: { litShare: 0.15, litColour: 0x2aa86a },
    // F1 (2026-11-18) Contents field (BluuPrints: Empty / Sparse / Full) on tables, desks, counters and the galley: small
    // things fill the tops from the Sector's surface set, the same every load (seeded by the prop's id), never solid, no
    // flashlight shadow (R684 for scatter applies here too: no interaction). Items: w x d x h m; zone 'back' / 'front' =
    // the half of the top they stand in; straight = barely turned; tip = may lie on its side (R693, abandoned) with tipChance;
    // variants = looks to pick from. density = items per m2 of top. Sets: weights per item, per Sector (F2 and F3 add theirs;
    // until then every Sector uses defaultSet). All numbers [CLAUDE].
    surface: {
      density: { sparse: 4, full: 12, part: 5 }, // part (2026-11-25, R1429): partly filled shelves, about half the boards [CLAUDE]
      partItems: ['tins', 'binders', 'books', 'foodPack', 'bottle', 'cups', 'vials', 'pillBottles', 'glovesBox', 'gauzePack'], // medical four: 2026-11-25 // what stands on a partly filled shelf (when the Sector's set has them)
      minArea: 0.08, maxPer: 30, edge: 0.03, gap: 0.025, turn: 0.4, tries: 24, tipChance: 0.18,
      items: {
        monitorFlat: { w: 0.5, d: 0.2, h: 0.4, zone: 'back', variants: 2 },     // C1
        monitorOld:  { w: 0.38, d: 0.4, h: 0.36, zone: 'back' },                // C2
        keyboard:    { w: 0.44, d: 0.15, h: 0.03, zone: 'front', straight: true }, // C3
        radio:       { w: 0.34, d: 0.2, h: 0.17, zone: 'back' },               // C4
        deskLamp:    { w: 0.16, d: 0.3, h: 0.42, zone: 'back' },               // C5
        datapad:     { w: 0.18, d: 0.25, h: 0.015 },                           // C6
        sheets:      { w: 0.24, d: 0.32, h: 0.015, variants: 3 },              // C6
        binders:     { w: 0.26, d: 0.3, h: 0.31, zone: 'back', variants: 3 },  // C7
        mug:         { w: 0.12, d: 0.09, h: 0.1, tip: true, variants: 2 },     // C8
        tins:        { w: 0.18, d: 0.1, h: 0.12 },                             // C9 (also in the galley)
        books:       { w: 0.3, d: 0.22, h: 0.24, zone: 'back', variants: 3 },  // C13 (unlootable, R686)
        cups:        { w: 0.18, d: 0.09, h: 0.1, tip: true },                  // C14 (may look like loot, R687)
        bottle:      { w: 0.08, d: 0.08, h: 0.28, tip: true },                 // C15
        foodPack:    { w: 0.22, d: 0.15, h: 0.07, variants: 2 },               // C16
        // 2026-11-25: medical items (hospital set H2, models/surface-items.js) [CLAUDE: sizes]
        vials:       { w: 0.16, d: 0.12, h: 0.1, zone: 'back', variants: 2 },  // M1
        pillBottles: { w: 0.13, d: 0.08, h: 0.09, variants: 2 },               // M2
        kidneyTray:  { w: 0.25, d: 0.12, h: 0.04, zone: 'front', variants: 2 }, // M3
        syringeTray: { w: 0.3, d: 0.2, h: 0.03, zone: 'front', straight: true }, // M4
        clipboard:   { w: 0.23, d: 0.32, h: 0.02 },                            // M5
        glovesBox:   { w: 0.24, d: 0.12, h: 0.12, zone: 'back' },              // M6
        gauzePack:   { w: 0.24, d: 0.18, h: 0.04, variants: 2 }                // M7
      },
      sets: {
        admin: { monitorFlat: 3, monitorOld: 1, keyboard: 2, radio: 1, deskLamp: 1, datapad: 3, sheets: 6, binders: 2, mug: 3, tins: 1, books: 1, cups: 2, bottle: 2, foodPack: 1 },
        // 2026-11-25 (R1442 default): the medical Sector (and Asclepius's hidden wing, Medical until the Research Sector exists):
        // medical items and only what a clinic counter holds from the office set; no mugs, binders, books, keyboards, radios, lamps [CLAUDE: weights]
        medical: { vials: 2, pillBottles: 3, kidneyTray: 1, syringeTray: 1, clipboard: 2, glovesBox: 2, gauzePack: 2, monitorOld: 1, datapad: 1, sheets: 2, bottle: 1 }
      },
      defaultSet: 'admin',
      // Box props with no model (Table) and containers (Office desk): the top that Contents fills, from the footprint
      // (inset m from each side; front = the share of the depth from the front edge, for the console desk's sloped back)
      tops: { table: { inset: 0.04 }, counter: { inset: 0.04 }, longTable: { inset: 0.1 }, desk: { inset: 0.06, front: 0.55 } }
    },
    // 2026-11-26 (Laurent): the map sign (models/map-sign.js): a lit wall screen, the floor plan north up, room names only, a red ring
    // where the sign hangs. Look B "Lit screen" picked from tools/map-sign-viewer.html; ring "biggest" (3.5 m). Other numbers [CLAUDE].
    mapSign: {
      ringM: 3.5,          // m: the ring's width on the plan (Laurent: the biggest of 1.6, 2.4, 3.5)
      brightness: 1,       // the screen's glow (unlit, so it reads in the dark): 1 = the plan's full colours
      frame: 0.04,         // m: the frame's bar
      pxPerM: 16, maxPx: 2048, pad: 40, head: 64, // the plan drawing: px per metre (lower for big maps, the long side at most maxPx), margins
      ringPx: 6,           // px of the plan: the ring's line (a dark halo 1.9 x wider under it)
      ringMinShare: 0.03, ringLineShare: 0.004, // on a big map (Asclepius) the ring is at least this share of the plan's width across, its line this share thick [CLAUDE]
      routes: true, routeW: 0.45, routeMinPx: 4.5, // the map's floor guide routes in their colours (m wide on the plan, at least 3 px), with a key top right (2026-11-26, Laurent)
      routeEdgePx: 3,      // px: a dark edge each side of every route line, so the white Exit line reads apart from the wall lines (2026-11-28) [CLAUDE]
      airlockBox: [5, 3],  // m: the box drawn outside an exit door from an ordinary room (along the wall, out from it), named Airlock + its set (2026-11-27, Laurent: signage includes airlocks) [CLAUDE]
      airlockLabel: 13,    // px: an airlock's name is never smaller than this, and is drawn even when it runs past its walls [CLAUDE]
      showHidden: false,   // hidden-wing spaces (and their doors, walls, stairs, lifts) are left off the plan [CLAUDE: a public sign does not show the secret wing]
      // 2026-11-28 (Laurent): per map, by map name. titles: the floor's title on top of the sign (by floor id); lines: text under it;
      // head: px above the plan; titlePx, linePx, keyPx: text sizes (title, lines, legend) [CLAUDE: sizes]. Legend words = the map's guideRoutes labels.
      maps: {
        Asclepius: { titles: { 1: 'Bottom Floor', 2: 'Middle Floor', 3: 'Top Floor' }, lines: ['Exit Airlocks located on Top and Bottom Floor'],
                     head: 150, titlePx: 56, linePx: 28, keyPx: 26 }
      },
      postBottom: 0.7,     // m: mapSignPost, the screen's bottom above the floor
      lineW: 2.6, labelMax: 17, labelMin: 7,      // px: wall lines, name sizes (a name that does not fit is left off)
      wear: true,          // scratches and grime on the glass
      colours: { bg: '#0a0f12', room: '#18232a', corridor: '#223039', airlock: '#1d2c36', flooded: '#14304a', platform: '#263640',
                 line: '#d4f1fa', door: '#18232a', text: '#eef9fc', ring: '#ff2a1c', airlockLine: '#d09a5a' } // airlockLine: CONFIG.palette.lightAirlock [CLAUDE]
    },
    // F1 (2026-11-18): Admin furniture settings [CLAUDE]
    office: {
      chairTurn: 0.6,        // radians: office chairs stand turned up to this much off their facing (abandoned, R693), seeded by id
      ringR: [2.1, 2.25],    // m: the round table's floor ring (option B, R700): inner and outer radius
      boards: [{ id: 'white', label: 'Whiteboard, wiped' }, { id: 'drawn', label: 'Whiteboard with diagrams' }, { id: 'pin', label: 'Pin board, bare' }, { id: 'pinned', label: 'Pin board, covered in sheets' }],
      // Sign plates (R690: chosen per piece like the posters; placeholder text until Laurent's words exist)
      signs: [{ id: 'name', label: 'Room name plate', text: 'ROOM NAME' }, { id: 'left', label: 'Arrow left', text: 'TEXT' }, { id: 'right', label: 'Arrow right', text: 'TEXT' },
        { id: 'hazard', label: 'Hazard', text: 'TEXT' }, { id: 'notice', label: 'Notice', text: 'TEXT' }, { id: 'deck', label: 'Deck number', text: 'DECK 00' },
        { id: 'asclepius', label: 'Asclepius logo', text: '', logo: 'asclepius' }], // 2026-11-22: Laurent's logo (models/office-look.js LOGOS); size the plate about 6:1
      logoPlate: { plate: '#d6d4cc', ink: '#141414' }, // 2026-11-22: a logo sign's pale plate and black ink (Laurent's black logo) [CLAUDE]
      glowText: ['EXIT'], glowLevel: 1, // 2026-11-28 (Laurent: "Make the EXIT plates glow"): sign plates with this text are unlit (glow in the dark), at this brightness [CLAUDE: level]
    },
    // 2026-11-17 (Laurent): the weapon rack (a loot container, CONFIG.loot.containers.weaponRack). Every number is a CLAUDE placeholder.
    weaponRack: {
      panelY: 0.45,             // m: the panel's bottom above the floor (the rack is drawn up to the container's h)
      rows: [0.58, 1.02, 1.46], // m: the top of each magnetic bar (2026-11-17 Laurent: down 0.1 m) above the floor; one weapon per row (so max items = rows)
      padDepth: 0.08,           // m: how far the bars stick out of the panel (the weapon hangs this far out)
      fitW: 0.92, fitH: 0.4     // a weapon wider than fitW x the rack's width, or taller than fitH m, is scaled down to fit
    }
  },
  containerModels: {
    lazyModel: true, // 2026-11-28 memory (Asclepius stutter) [CLAUDE]: a shut container lets its jointed model go once its still copy is made and builds it again (a copy of its shape's model) the first time it moves; false = every container keeps its model (models/container-look.js)
    share: true, // 2026-11-26 load time [CLAUDE]: containers of one type, look and size copy one model built once (models/container-look.js, ModelCopy; each keeps its own material copies, lights and still). false = each built part by part, as before
    // Laurent's picks (2026-11-13, R340, R341): Crew cabinet, Slate locker, Overflowing bin, Keypad strongbox, Terminal, Scrap footlocker,
    // Footlocker, Transit case, Armoured cargo box. '0' = the old look (grey box for the new types, textured box for locker, crate, bigBox).
    pick: { drawer: 'B', lockers: 'A', trash: 'B', safe: 'B', panel: 'A', stash: 'B', locker: 'A', crate: 'B', bigBox: 'A',
            desk: 'B', drum: 'A',  // 2026-11-16 (Laurent, R367): Console desk, Rusty drum
            filing: 'A', wallCab: 'A', fridge: 'B', firstAid: 'A', vending: 'A', // F1 (2026-11-18): one look each, Claude's proposal; fridge B = the sci-fi cold store (Laurent, 2026-11-18)
            blackSafe: 'A', vaultbox: 'A', luggage: 'A', rogueStash: 'A' }, // 2026-11-21 (Laurent): hand-placed containers, one placeholder look each
    openMax: 0.5,           // fully opened = this much of each model's open motion (Laurent, 2026-11-13: half-open lids and doors)
    still: true,            // 2026-11-19 (R887 A): a shut or fully open container is drawn as one merged mesh per material (a filing cabinet 9 draw calls -> 2 or 3); its parts only while they move (models/container-look.js). false = always part by part
    roomBatch: true,        // 2026-11-19 (Locker Room draw calls, Laurent "minimize performance losses"): the shut, still, unsearched containers of a room drawn as one mesh per material (container-batch.js); one that opens, is searched or glows under the aim draws itself again. false = each container draws itself
    texelsPerMetre: 96,     // texture density (the ship is 32 px/m, weapons 400): containers are seen from 1 to 3 m (CLAUDE)
    budget: 600,            // triangles per container (props 50 to 400 in the 3D Assets skill; containers open, so a bit more) (CLAUDE)
    screenDead: 0x061209,   // a Computer Panel's screen once it is opened (looted): nearly off
    colours: {              // placeholders until Laurent sets them
      cabinet: 0x59635c,    // Drawer A: grey-green office steel
      cabinetB: 0x7d7766,   // Drawer B: faded beige crew-quarters paint
      locker: 0x4f6573,     // Crew Locker A: slate blue (the placeholder's colour)
      lockerB: 0x4b5233,    // Crew Locker B: olive drab
      safe: 0x2b2f33,       // Safe A: near-black steel
      safeB: 0x5a5e61,      // Safe B: the grey strongbox, the regular Safe (2026-11-21, was grey-green 0x4c524e)
      vault: 0x3a3f44,      // Vaultbox: gunmetal [CLAUDE placeholder]
      luggage: 0xc9ccc8, luggageB: 0xa9adaa, luggageLed: 0xffa23a, // Sci-fi luggage: pale shell, ribs, amber strip [CLAUDE placeholder]
      rogue: 0x3a3d33, rogueStrap: 0x26241f, // Rogue Stash: dark olive footlocker, black straps [CLAUDE placeholder]
      brass: 0xb08a3a,      // dial, plates
      console: 0x3a4246,    // Computer Panel body
      consoleB: 0x2f3438,
      board: 0x2c5a34,      // circuit board green
      screen: 0x39ff88,     // screen text glow (the placeholder's green)
      led: 0xff3a2a,        // Safe B keypad light, red until it opens
      ledOpen: 0x39ff88,
      box: 0x625640,        // the original three: today's brown (CONFIG.palette.container 0x7a6a4a), darker because the 'paint' texture is cleaner than the ship's crate texture
      trim: 0x9c7436,       // CONFIG.palette.trim (the brass band)
      glow: 0xd09a5a,       // CONFIG.palette.lightAirlock (the Big Loot Box's glowing band)
      case: 0x3c4348,       // Crate B: dark grey hard plastic
      cargo: 0x4e3022,      // Big Loot Box B: rust-red shipping-container paint
      steel: 0x6d7275, dark: 0x1a1d1f, inside: 0x15181a, black: 0x262827,
      bin: 0x3d4a3a,        // Trash B bin
      desk: 0x56605b,       // Office Desk A: grey-green office steel (2026-11-16, placeholders)
      deskTop: 0x34332f,    // Office Desk A: dark laminate top
      deskB: 0x8b7b5f,      // Office Desk B: beige laminate
      paper: 0xc9c4b2,      // loose papers and folders on the desks
      deskSci: 0xa9ada5,    // 2026-11-16 loop 1: pale ship-panel paint (Desk A body, Desk B drawer)
      deskTrim: 0x3a4045,   // gunmetal trim (Desk A), Desk B body
      deskGlass: 0x0d1416,  // dead screens and touch panels
      stripe: 0xb8902a,     // Desk B safety stripe
      drumIn: 0x2e2018,     // Open Metal Drum A: inside wall and floor, rusted dark
      drum: 0x4f3524,       // Open Metal Drum A: rusted brown
      drumB: 0x3d3632,      // Open Metal Drum B: burnt, sooty
      hoop: 0x3b3f40,       // the drum's rolling hoops
      junk1: 0x6b5a45, junk2: 0x8a8f86, junk3: 0x4a3b2c, rag: 0x5b5446,
      // Pirate set (same values as CONFIG.weaponModels.colours)
      oxblood: 0x6e2a1e, scrap: 0x59594f, soot: 0x3a3632, bone: 0xcabf9f, handRed: 0xa8231c, hazard: 0xb8902a, blood: 0x380c08, wrap: 0x5a2420,
      // F1 (2026-11-18) Admin containers [CLAUDE placeholders]
      filing: 0x8a8e88,     // filing cabinet: pale grey office steel (Drawer A is grey-green, three drawers)
      wallCab: 0x5d6466,    // wall cabinet: the tall cabinet's grey steel
      fridge: 0xb4b2a8, fridgeIn: 0x8e8c84, seal: 0x1c1e1f, // fridge: off-white enamel, its dull inside, black door seals
      coldLine: 0x2f7d86,   // 2026-11-18 Fridge B (cold store): the dead cyan line on its seam and under its status panel [CLAUDE]
      vendLed: 0xff2a1a,    // 2026-11-21 vending machine: its red standby light [CLAUDE]
      firstAid: 0x2f7a46, cross: 0xe8e8e0 // first aid box: green with a white cross (the safety-sign colours)
    }
  },

  itemModels: {
    bleedBand: 0x6a0c12, // 2026-11-28 (Laurent): the deep red band on every Bleed med (Bandages, Tourniquet, Hemoband, Coagulant), so they read as Bleed meds [shade CLAUDE]
    shareLoose: true, // 2026-11-26 load time [CLAUDE]: loose loot on floors and racks of one look copies one model built once (item-look.js looseModel; shared geometry and materials, same picture). false = every item builds its own, as before
    // The options Laurent picked (Round 51): per item type. med.bigDressing: Rare, Epic and Prime dressings as version D, E or F (R213: E, trauma pouch)
    pick: { med: { instant: "A", overTime: "B", bigDressing: "E", testTubes: "C", bloodSample: "A", surgeryTools: "B", antibiotics: "A", bandage: "B", tourniquet: "A", hemoband: "B", coagulant: "C" /* 2026-11-28 Bleed meds, Laurent's picks (R1928): A Field issue, B Sealed packs, C Salvage tech */ }, // 2026-11-17: the unusable Medical items; Laurent's picks
      ammo: { light: "D", heavy: "D", shells: "D", fuel: "B", plasma: "A", flare: "A", "light:ap": "C", "heavy:ap": "C", "heavy:frag": "C", "shells:slug": "C", "shells:razor": "C", "light:shock": "C", "shells:dragonspit": "C" }, // R402: ammo kinds all C (clips and carriers)
      key: "A",
      quest: { importantDocument: "A", doctorsNote: "A", doctorsApple: "A", recipeBookRig: "A", recipeBookAsclepius: "A", captainsJournal: "B" /* 2026-11-27 (Laurent, R1580): the Field Log; */ /* 2026-11-26: the old plain Book (valuable look B) */ }, // 2026-11-23: the Supply Document, one look (a clipboard); 2026-11-26: the Doctor's Note and The Apple, one look each
      upgrade: { bolts: "D" /* 2026-11-26 (Laurent, R1524): D Machined, the currency look (models/bolt-money.js); was B, Salvaged */, metalPlates: "B", batteries: "C" /* 2026-11-22 (Laurent): the LysCo-branded cell (was B, slim teal) */, wires: "B", pipe: "B",
        electricPanel: "B", toolbox: "B", holoScreen: "B", holoChip: "B", motherboard: "B",
        multitool: "C", sealingGel: "A", emc: "C", fiberOptic: "C", brokenHolo: "B", lightstick: "A", fuelCanister: "A" /* 2026-11-25, A until Laurent picks */ /* 2026-11-23: moved from Valuables */ }, // 2026-11-17: Laurent's picks
      bio: { mandible: "A", chitinPiece: "A", chitinChunk: "A", podFlesh: "A", podOrgan: "A", broodGland: "A", hybridChitin: "A" /* 2026-11-25: Hybrid Chitin Piece, a piece of the Mangler model */, darkChitin: "A" /* 2026-11-25: Dark Chitin Piece, the Chitin Piece shard in the Centipede colours */, roachHead: "A" /* 2026-11-24: Laurent picked A (was built 2026-11-17 with no pick, so it never showed) */ },
      valuable: { mre: "C", waterBottle: "B", ledPicture: "C", book: "B" /* old saves only */, bookDawn: "A", bookBirds: "A", bookTree: "A", bookStar: "A", bookArmoury: "A", bookTides: "A", bookEngine: "A", bookNight: "A", bookRings: "A", bookAstropod: "A" /* 2026-11-21: the ten books, one look each (models/book-covers.js) */, sunAmulet: "A", cigarette: "A", contraband: "A", springStick: "A", per4m: "A",
        rationCrackers: "B", flask: "A", drinkingGlass: "A", liquor: "C", coffee: "B", soilJar: "A", plushie: "A",
        redEpsis: "A", blueEpsis: "A", dietEpsis: "A", superEpsis: "A", liteEpsis: "A",
        foodPaste: "C", pillBottle: "A", rags: "A", utensil: "A", feralTomato: "B" /* 2026-11-25; Laurent picked paste C (no words) and tomato B, the rest A until he picks */ }, // 2026-11-22: Light Stick, one look (models/lightstick.js). 2026-11-21: Epsis Cola, one look (models/cola-can.js) // 2026-11-17: Laurent's picks (flask: A until Laurent picks)
      storage: { leatherPouch: "C", metalCase: "C", rookBag: "C", weaponBox: "C", largeCase: "C", blackBag: "C", keyWallet: "C", giftBox: "C" /* 2026-11-23: the trader's Gift Box */, craftsman: "D" /* 2026-11-26: Laurent picked D (Branded, loop 2: LysCo, warm grey), to match its LysCo description (R1565; was C) */, medCase: "C", portableWardrobe: "C" /* 2026-11-28 [CLAUDE] until Laurent picks */, trashCase: "C", ammoCase: "C" /* 2026-11-28 [CLAUDE] until Laurent picks */ }, // keyWallet: R1271 the Rubber pouch (models/keycards.js buildWallet) // R418: Laurent picked loop C (Branded, loop 1) for all six
      light: { scavLight: "B", xls5Narrow: "A", blueTint: "A", xls5Wide: "A", hdWorklite: "B", dssSpot: "A", darksights: "D" },
      armour: { armourCommon: "A", armourUncommon: "A", armourRare: "A", armourEpic: "A", armourPrime: "A", scrapArmour: "A", scorchedIron: "A", pirateArmour1: "B", pirateArmour2: "B" },
      helmet: { workerHelmet: "A", securityHelmet: "A", weldingMask: "A", evaHelmet: "A", militaryHelmet: "A", raiderHelmet: "A", marineHelmet: "A", rogueHelmet: "A" }, // 2026-11-21: one look each (models/helmets.js)
      grenade: { nailGrenade: "B", flameGrenade: "B", noiseGrenade: "B" } }, // 2026-11-17: Laurent picked B, Scrap-made, for all three // R420: one look each (A and B show the same) // R417: Laurent picked A, Military salvage // R371: Laurent's flashlight picks; R372: Darksights D (loop 2) // Round 54: one pick per item (R224, R225 Upgrades all B; R226 Bio all A; R227 Valuables); items not listed stay rarity boxes until picked
    // 2026-11-26 (Laurent: Bolts are the currency, they need a more polished and distinct look in the slot): looks D, E, F for the
    // Bolts (models/bolt-money.js). Every number and colour [CLAUDE]. The stack shows as a pile: a stack of at least counts[i]
    // draws bolts[i] bolts (a full stack of 10 is a heap, one Bolt is one big bolt). Looks A to C draw one bolt at any count.
    // R1524 (Laurent): a stack dropped on the floor or hung on a rack still shows one bolt, like a bundle of cash in games (floorSingle)
    boltPile: { counts: [1, 2, 5, 9], bolts: [1, 3, 5, 8], floorSingle: true }, // E (bundled) stands 3, 5 or 7 up (8 shows 7)
    boltMoney: {
      singleScale: 2.2, pileScale: 1.6,  // bolt size x the base bolt (34 mm shank): one Bolt is drawn big, a pile's bolts smaller
      pileThick: 1.3, pileShort: 0.8,    // a heap's bolts are stubbier (shank radius x, length x) so a heap reads as a mass, not a tangle of sticks
      looks: { // kind: WeaponKit material; body, thread: the bolt and its threads; washer, nut, band: extras; count: the stack number's colour on the tile
        D: { name: 'D. Machined', kind: 'steel', body: 0x646b6e, thread: 0x40454a, washer: 0xa8843c, count: '#e6ebec' },
        E: { name: 'E. Bundled', kind: 'steel', body: 0x5f6669, thread: 0x40454a, band: 0xb8862a, bundle: true, count: '#f0c24a' },
        F: { name: 'F. Brass', kind: 'steel', body: 0xa8843c, thread: 0x7a5e2a, nut: 0x30353a, count: '#e8c46a' }
      }
    },
    // 2026-11-16 (Storage loops C and D, Laurent: Military or LysCo branding, not green, a unique muted colour each): Claude's colours
    storageLoops: {
      C: { leatherPouch: { brand: 'mil', colour: 0x7e6a54 },  // tan leather
           metalCase:    { brand: 'lys', colour: 0x4f5f70 },  // slate blue
           rookBag:      { brand: 'mil', colour: 0x857c66 },  // khaki
           weaponBox:    { brand: 'mil', colour: 0x5a3e3c },  // muted maroon
           largeCase:    { brand: 'lys', colour: 0x7f6e4e },  // ochre
           blackBag:     { brand: 'lys', colour: 0x26272a },  // black
           craftsman:    { brand: 'mil', colour: 0x5d6b5f },  // 2026-11-26 [CLAUDE]: muted grey-sage
           medCase:      { brand: 'lys', colour: 0xb9b6ae },  // 2026-11-28 [CLAUDE]: off-white
           portableWardrobe: { brand: 'mil', colour: 0x4b4f56 },  // 2026-11-28 [CLAUDE]: charcoal
           trashCase:    { brand: 'lys', colour: 0x5c6650 },  // 2026-11-28 [CLAUDE]: dull bin olive-grey
           ammoCase:     { brand: 'mil', colour: 0x4e5340 } }, // 2026-11-28 [CLAUDE]: ammo-can drab
      D: { leatherPouch: { brand: 'lys', colour: 0x4a3428 },  // dark brown leather
           metalCase:    { brand: 'mil', colour: 0x9c9282 },  // sand grey
           rookBag:      { brand: 'lys', colour: 0x5e4c5c },  // dusty plum
           weaponBox:    { brand: 'lys', colour: 0x56636e },  // blue-grey
           largeCase:    { brand: 'mil', colour: 0x7a5440 },  // muted rust
           blackBag:     { brand: 'mil', colour: 0x1f2023 },  // black
           craftsman:    { brand: 'lys', colour: 0x6b5f52 },  // 2026-11-26 [CLAUDE]: warm grey
           medCase:      { brand: 'mil', colour: 0x8a8f86 },  // 2026-11-28 [CLAUDE]: pale grey-green
           portableWardrobe: { brand: 'lys', colour: 0x5a4f4a },
           trashCase:    { brand: 'mil', colour: 0x56595c },  // 2026-11-28 [CLAUDE]: bin grey
           ammoCase:     { brand: 'lys', colour: 0x5b5246 } }  // 2026-11-28 [CLAUDE]: dark taupe
    },
    budget: 400,             // triangles per item (3D Assets default for a prop: 50 to 400)
    bigScale: 1.3,           // Rare, Epic and Prime meds (1x2 in the grid) are this much bigger than Common and Uncommon
    labelPx: 32,              // pixel height of stencil text on labels (level numbers, key names): crisp pixels like the decals
    // Step 2 (in the game): floor items and grid pictures use the picks. false = rarity boxes and text-only grid items again
    inGame: true,
    glow: { opacity: 0.5, margin: 0.06 },   // R193: faint rarity-colour glow on the floor under a dropped item (m beyond its edge)
    noGlow: ['shiv'],         // weapons with no floor glow (Laurent: "it should be hard to find")
    picture: { pitch: 0.95, margin: 1.12, pxPerCell: 96, hemi: 1.1, key: 1.0, rim: 0.45,
      turn: { armour: 0, redEpsis: -90, blueEpsis: -90, dietEpsis: -90, superEpsis: -90, liteEpsis: -90, lighter: 90 }, // lighter: 2026-11-24, stands up like a can, turned so its Epsis Lite logo reads left to right; // 2026-11-21 (Laurent: the label did not face you): a can lies on its side, so its picture is stood up (an item id wins over its category)
      diagonal: { on: true, maxCells: 1, minLong: 2, angle: 45 } } // 2026-11-18 (Laurent): an item at least minLong times as long as it is wide, in a square slot of at most maxCells cells, is drawn at angle degrees (bottom left to top right) [CLAUDE: minLong]. Pictures are centred on their drawn pixels // degrees the grid picture is turned per category (negative = counterclockwise); square slots only (Laurent, 2026-11-16: straps on top. Was 90 after the long-side turn in item-look.js; armour now skips that turn, so 0 puts every armour's straps on top) // grid pictures: view from above at this slant (rad from level), fit margin, pixels per cell, lights
  }
};

// 2026-11-23: the HUB's own skins (CONFIG.hubWalk.skins) replace every Sector's list while the HUB map is loaded (game.js lays
// hubWalk.look over CONFIG.look)
CONFIG.hubWalk.look.sectorSkins = { sectors: { residential: CONFIG.hubWalk.skins, medical: CONFIG.hubWalk.skins, storage: CONFIG.hubWalk.skins, security: CONFIG.hubWalk.skins } };

// Open the game with ?look=off to compare with the old grey-box look (Round 32)
if (typeof location !== 'undefined' && /[?&]look=off/.test(location.search)) CONFIG.look.inGame = false;
if (typeof location !== 'undefined' && /[?&]demo=1\b/.test(location.search)) CONFIG.build.demo = true; // 2026-11-26: preview the demo build
if (CONFIG.build.demo) CONFIG.hub.testUnlockAll = false; // 2026-11-26 (Laurent): the demo opens traders through the quests only (the Old Man at the start)

// The Vault: strip vaulted ids from every list that puts a weapon in the game (see CONFIG.vault at the top)
(function () {
  var V = CONFIG.vault || [], L = CONFIG.loot;
  function keep(id) { return V.indexOf(id) < 0; }
  CONFIG.weaponTest.loadout = CONFIG.weaponTest.loadout.filter(keep);
  L.realWeapons = L.realWeapons.filter(keep);
  for (var r in L.weaponsByRarity) L.weaponsByRarity[r] = L.weaponsByRarity[r].filter(keep);
})();

// 2026-11-13: weapons that copy another (CONFIG.weapons[id].like): every per-weapon animation, recoil, reload, sprint,
// muzzle-flash and grid table gets the base weapon's entry unless the weapon has its own. Sound: Sfx.shot plays the base
// weapon's sound unless CONFIG.audio.realGun has a recipe for this id (the Muncher has its own).
CONFIG.weaponLike = {};
// 2026-11-21: CONFIG.weapons[id].anim (the new weapons): the same tables, plus the screen kick and full-auto climb, but none of
// the stats. CONFIG.weaponAnim[id] = the weapon whose tables (and sound, unless it has its own recipe) it uses (like or anim).
CONFIG.weaponAnim = {};
(function () {
  var W = CONFIG.weapons, A = CONFIG.anim.viewmodel, WM = CONFIG.weaponModels, GF = CONFIG.gunFeel;
  var tables = [A.sway.weight, A.recoil, A.reload.guns, A.sprint.kind, WM.muzzle.guns, CONFIG.loot.weaponGrid];
  for (var id in W) if (W[id] && (W[id].like || W[id].anim)) {
    var base = W[id].like || W[id].anim;
    if (W[id].like) CONFIG.weaponLike[id] = base;
    CONFIG.weaponAnim[id] = base;
    tables.concat(W[id].anim ? [GF.shake, GF.climb] : []).forEach(function (t) { if (t && t[id] === undefined && t[base] !== undefined) t[id] = t[base]; });
  }
})();

// ---- Centipedes (brief v1.24 section 4, R487 to R513; plan ../centipede-build-plan.md). C1: model and viewer only. ----
// Numbers here are [CLAUDE] placeholders unless tagged. Model: src/models/centipede-model.js; motion: src/anim/centipede-anim.js;
// viewer: tools/centipede-viewer.html.
CONFIG.centipedes = {
  model: {
    look: 'B',                // CentipedeModel look: B Hooded [FIXED: Laurent 2026-11-17, R514]
    size: 'twice',            // about twice the biggest Astropod [FIXED: Laurent 2026-11-17, R505: not the biggest possible]
    sizes: {                  // scale of the model, built at 'twice' = about 6.7 m long nose to tail (the biggest Astropod, x1.2, is 3.4 m)
      twice: 1.0,             // "about twice as long as the biggest regular Astropod" [R498]
      big: 1.35               // "the biggest possible" [R498]: about 9 m; body 0.9 m wide fits a 2.0 m door, and hanging from a 3 m
                              // ceiling it leaves about 2 m under it for the 1.8 m player [CLAUDE]
    },
    skin: 'A',                // AstropodSkin painted detail reused (Dust chitin), recoloured below
    colours: {                // "large and gray/black" [R487]; darker, not D's pale body [R506]; lighter underside and joints [CLAUDE]
      carapace: 0x3a3a3d, under: 0x45423f, leg: 0x2c2b2c, flesh: 0x4a1a16, mandible: 0x1c1b1b,
      antenna: 0x2e2d2d, spike: 0x3a383c, eye: 0x0d0d10
    },
    // 2026-11-21 (Laurent: "they need to look a bit more terrifying"). Centipede only; Leeches and hatchlings keep their look.
    // All values [CLAUDE]; on: false gives the look from before.
    terror: {
      on: true,
      spikes: 1.6,            // x the length of the back spikes
      barbs: 0.09,            // m: a hooked barb on each knee (and one 70% as long halfway down the leg); 0 = none
      fangs: 1.35,            // x the length of the fangs
      teeth: 14,              // teeth in the ring round the maw (was 10), every other one shorter
      toothLen: 0.09,         // m (was 0.06)
      wet: {                  // [shininess, specular]: wet chitin, so your beam draws a slick highlight down the plates
        carapace: [70, 0x4a4440], spike: [60, 0x3e3a38], mandible: [90, 0x5a5250], leg: [45, 0x2e2a28], flesh: [80, 0x5a2a24]
      },
      colours: { flesh: 0x5c1410 } // the face a rawer, redder flesh (was 0x4a1a16)
    }
  },
  anim: {                     // motion in model units (x1.0 = 'twice'); scaled with the size
    speed: 1.6,               // m/s crawl in the viewer (the game uses the standard Astropod speed, R493)
    stride: 0.5,              // m travelled per step cycle of one leg
    wave: 7,                  // segments per leg wave (the ripple runs from tail to head)
    swing: 0.38,              // rad: leg swing fore and aft
    lift: 0.42,               // rad: leg lift while it swings forward
    rearLen: 0.36,            // fraction of the body raised when it rears up (R509)
    rearHeight: 2.0,          // m: head height reared up (capped below the ceiling)
    scytheOpen: 0.35,         // s: scythes swing open
    fall: 9.8,                // m/s2 when it drops
    // 2026-11-21 (Laurent: "a bit more terrifying"): legs shiver in bursts, antennae flick, fangs chatter (Centipede only) [CLAUDE]
    twitch: { on: true, hz: 11, legs: 0.07, antennae: 0.3, fangs: 0.35, burstRate: 0.9 }
  },
  // Behaviour (C2, rules/centipede.js). Tags give the source; [CLAUDE] numbers are placeholders.
  hp: 140,                    // 2026-11-28 (Laurent): back to 140 (R487); the 2026-11-27 doubling to 280 undone (Manglers keep theirs)
  dps: 30,                    // HP per second while it bites or squeezes [R494]
  armour: { body: 2, head: 0 }, // Armour Level of the plates and of the head (weak spot) [R513]
  penetration: 1,             // of its bite [R513]
  preyMinSize: 1.0,           // Astropods this size and up are prey [R496]
  sight: {
    range: 15,                // m, sees in the dark too [R489; CLAUDE: the fog depth]
    coneDeg: 120,             // full cone ahead of its head [CLAUDE]
    lockOn: 1.5,              // s of unbroken sight before it locks on; break the line before that and it lets you go [R489; CLAUDE]
    loseAfter: 20             // s without seeing you: lost; the wait restarts when it finds you again [R490; CLAUDE]
  },
  stalk: {
    waitMin: 180, waitMax: 240, // s: "about 3 to 4 minutes" before it drops [R487]
    darkMul: 2,               // the countdown runs this much faster while you are not lit [R500]
    stillDarkMul: 6,          // ...and this much while you also stand still [R500]
    stillAfter: 2,            // s without moving to count as standing still [R500]
    lookedAtDeg: 30,          // within this many degrees of the centre of your view = "looking its way": it freezes [R501]
    coilTime: 2               // s to coil above the prey; only while unwatched [R517]
  },
  idle: {
    moveEveryMin: 240, moveEveryMax: 300, // s between moves when not hunting ("once every 4 or 5 minutes", v1.28)
    moveMax: 15               // s at most per move, then it settles [v1.28]
  },
  burrow: { awayMin: 60, awayMax: 120 }, // s gone after a hit on a ceiling or wall or after fire, then back elsewhere [R495, R504]
  spawn: {
    cap: 3,                   // never more alive [R488]
    allowedAt: [[0, 1], [0.34, 2], [0.67, 3]], // [Director Stakes from, how many may be alive] (rises with intensity) [R488, R512; CLAUDE steps]
    checkMin: 45, checkMax: 90, // s between spawn checks while under the allowed number [CLAUDE]
    phaseChance: { buildup: 0.15, peak: 0.1, release: 0.6, silence: 0.9, extraction: 0.1 }, // chance per check by Director phase (mostly in silence and release) [R502, R512; CLAUDE values]
    minDist: 10,              // m from the player, out of sight, like Astropods [CLAUDE]
    threatCount: 3            // counts like a Raider group in the Director's threat count [R496]
  },
  // ---- C3: in the game (src/centipedes.js). All [CLAUDE] unless tagged. ----
  game: {
    speed: { stalk: 1.2, approach: 1.6, wander: 0.7, climb: 2.5, dive: 3.0, emerge: 1.2, coil: 2.2 }, // m/s of the head on ceilings and walls
    sway: { amp: 0.6, wave: 3.0, narrow: 3.5, doorFlat: 1.6 }, // S: m each side, m per full S [R515]; spaces under `narrow` m wide and
                              // the last `doorFlat` m before a doorway flatten it [R515]
    turnRadius: 0.8,          // m: the tightest turn of its path on a ceiling (x size)
    wallMargin: 0.45,         // m: the head keeps this far from walls on a ceiling
    stalkKeep: [5, 8],        // m: while stalking it closes in to within the far value and holds once nearer than the near one
    aboveDist: 1.2,           // m (flat): "right above" the target, to start coiling [R517]
    lookRange: 30,            // m: past this the player looking its way does not freeze it [R501 has no range]
    sightEvery: 0.15,         // s between line-of-sight checks
    litMin: 0.25,             // light level (Pirate light scale) at the player that counts as lit for the countdown [R500]
    coilTurns: 1.5,           // turns of the coil above the target [R517]
    corpseTime: 60,           // s a dead one lies on the floor, then it is removed
    spotStep: 2.0,            // m between candidate spawn spots on a zone's ceiling
    returnRetry: 5,           // s: no free spot in another zone when it comes back: try again after this
    killHold: 1.6,            // s it stays coiled on a dead Astropod before climbing back up
    // 2026-11-21 (Laurent): "make sure that a player is immediately snatched and killed if it brushes past a centipede".
    // Touching any part of a live one (head or body, on a wall, a ceiling low enough, a doorway, the floor) kills you:
    // up on a surface it lunges at your face (the Moth snatch, aimed at your eye) and you die as the jaws close; on the
    // floor it bites at once. Not while it drops on you or holds you (that fight stays as it was, R518, R519) [CLAUDE].
    contact: {
      on: true,
      playerR: 0.3,           // m: your body round the line from your feet to the top of your head
      headTop: 0.12,          // m above your eye height
      give: 0.04,             // m of overlap needed (a graze through the edge of a plate does not count)
      godCool: 2              // s before it can lunge again while the debug god mode keeps you alive
    },
    // Snatching a Moth (R549 animation, Laurent 2026-11-17: "build the animation"). All [CLAUDE]. Only the head catches:
    // a flying Moth within CONFIG.moths.rules.centipedeReach of its head, while it is on a ceiling or wall.
    snatch: {
      reach: 0.2,             // s: the front of the body bends out to the Moth, scythes open then snap shut on it (a Moth 1 m away)
      reachPerM: 0.08,        // s more per metre beyond 1 m (3 m: 0.36 s)
      back: 0.5,              // s after the catch: the front pulls back to the surface
      backPerM: 0.15,         // s more per metre beyond 1 m (3 m: 0.8 s)
      chew: 1.2,              // s after the catch: the fangs chew the Moth, which shrinks away over the last 40%
      len: 0.9,               // m (x size): the least of the body behind the head that bends out
      maxLen: 3.6,            // m (x size): the most; the game picks the shortest front whose jaws reach the Moth
      maxSlide: 2.5,          // m (x size): beyond that the whole body lunges forward along its path, at most this far
      maxBack: 1.0,           // m (x size): for a Moth close in, the body draws back along its path at most this far
      fit: 0.12,              // m (x size): the jaws must land this close to the Moth (the plan tries bend lengths, then slides)
      maxAngle: 2.2,          // rad: the most the front turns out from the surface
      chewHz: 5,              // fang chews a second
      holdScythe: 0.25,       // scythes closed on the Moth while it chews (0 folded, 1 open)
      snapVol: 0.45,          // the catch: Sfx.centBite at this volume (heard within sound.biteRange)
      crunchVol: 0.35         // two chewing crunches: Sfx.podCrunch at this volume (one Moth at a time)
    },
    // ---- C4: sounds and tells (R491, R492). Recipes and picks in CONFIG.audio.foley.cent*. All [CLAUDE] ----
    sound: {
      skitterEvery: 0.32,     // s between leg ripples while it moves (on ceilings, walls, the floor)
      skitterRange: 8,        // m: heard this far (an Astropod's legs: 16 m, CONFIG.astropods.skitterSoundRange) [R491 "much quieter"]
      chitterRange: 20,       // m: the chitter as it falls
      biteRange: 12,          // m: each strike (on you it is right there; on an Astropod you hear it from here)
      dieRange: 20,           // m
      hitRange: 30,           // m: a shot on it (as the other bullet hits)
      digRange: 14            // m: burrowing into the ceiling and coming out (R525)
    },
    dust: {                   // dust falling slowly from the ceiling when it is right above you [R491]
      near: 1.6,              // m (flat) from you to its head or any body segment, while it is on the ceiling or coiling
      rate: 14,               // grains per second while it moves above you
      restRate: 5,            // grains per second while it holds still above you
      fall: 0.35,             // m/s: the grains drift down slowly
      drift: 0.12,            // m/s of sideways wander
      spread: 0.35,           // m round the segment where a grain starts
      size: [0.008, 0.022],   // m
      colour: 0x8a857c,       // pale grey grit; lit only by your light (it is part of the room, not a glow)
      max: 160                // grains alive at once (one draw call)
    },
    loot: {
      podSize: 1.2,           // its drop is rolled like an Astropod of this size (the Astropod drop table) [R497]
      drop: 'darkChitin',     // 2026-11-25 (Laurent): a Dark Chitin Piece from every Centipede, on top of the roll above
      dropChance: 1,          // every Centipede [FIXED: Laurent 2026-11-25, "whenever a Centipede dies"]
      // The Dark Chitin Piece's shard colours: the Chitin Piece's shard (models/item-models.js SHELL) in the Centipede's
      // grey-black and its wet sheen (model.colours, model.terror). Values [CLAUDE], from those colours, darker as painted.
      chitinLook: { base: 0x1a1a1c, lip: 0x060607, crest: 0x4a484c, inner: 0x5e5a55, innerDark: 0x2e2c2a, stain: 0x3a0c08, shine: 70, spec: 0x4a4440 },
      rareItem: null,         // TODO Centipede item: the Rare Centipede drop, not set yet [R497]
      rareChance: 0           // chance of the Rare Centipede item, set with the item [R497]
    }
  }
};

// ---- Leeches (Laurent 2026-11-17: "a variation of the Centipede ... basically just a smaller version of the centipede that
// hunts in water"; "longer scythe claws proportion-wise, and holds its scytheclaws in front of itself" like the water bug in
// look/leech-refs/A-water-bug-pose.webp). L1: model and viewer only (tools/leech-viewer.html). Built by CentipedeModel with
// variant 'leech'. Every number here is a [CLAUDE] placeholder until Laurent picks (questions R583 to R597).
CONFIG.leeches = {
  model: {
    look: 'B',                // the Centipede's picked look, B Hooded [CLAUDE: it is a Centipede variant]
    segs: 13,                 // trunk segments, one leg pair each (the Centipede has 21)
    size: 'quarter',          // picked in the viewer
    sizes: {                  // x the Centipede model (built at 6.7 m); lengths nose to tail shown in the viewer
      small: 0.27,            // about 1.2 m
      quarter: 0.375,         // about 1.7 m, a quarter of the Centipede
      third: 0.5              // about 2.3 m
    },
    scythe: 'longer',         // picked in the viewer
    scythes: { long: 1.0, longer: 1.35, longest: 1.7 } // forearm and blade length x the Leech's base (already longer than the Centipede's for its body)
  },
  anim: {                     // viewer motion; metres at the 'quarter' size, scaled with the size
    swim: 0.8,                // m/s swimming
    hunt: 1.7,                // m/s closing in, scythes up
    sway: 0.22,               // m each side of its S while swimming
    wave: 1.2,                // m per full S
    // How deep it swims (Laurent 2026-11-17: "can you make the leech swim lower in the murk? give me choices of different
    // depths"). The water is 0.45 m deep and solid murk from 0.15 m under its surface (CONFIG.hazards.flood), so anything
    // deeper is hidden. Metres from the surface down to the top of its back plates (spikes and antennae aside). R598: D.
    depth: 'A',               // 2026-11-28 (Laurent: "Make the leech appear a lot more apparent"): A, its back skims the surface (was D Under the murk, R598); the viewer's buttons still try the others
    depths: { A: 0.03, B: 0.08, C: 0.13, D: 0.18 }, // A skims (was the only depth), B half in the murk, C only its back above
                              // the murk, D under the murk (antennae and scythe tips may still show)
    backDepth: 0.18,          // m: the value in use, set from depths[depth] below
    shin: 0.085,              // m: radius of the player's lower leg it wraps round
    wrapTurns: 1.6            // turns round the leg, from swimming height upward (so the top coils show above the water)
  },
  // ---- L2: rules (rules/leech.js). Tags give the source; [CLAUDE] numbers are placeholders. ----
  rules: {
    hp: 40,                   // two Shiv stabs (20 each) [R595]
    dps: 2,                   // HP per second each, on your leg; armour does not stop it [R591]; 2026-11-28 (Laurent: "deal less damage"): 2, was 5
    meleeLetsGo: true,        // 2026-11-28 (Laurent): one melee hit (Shiv, fists, any swing) on one holding a leg makes it let go and swim off (fleeTime)
    spawn: { every: 120, chance: 0.4, cap: 3, // a 40% roll every 2 minutes, at most 3 alive [R586; CLAUDE: for the whole floor, first roll at 2:00]
      // 2026-11-26 (Laurent: "on Asclepius, a min of two Leeches spawn in the sunk Water Treatment room each run"): map id ->
      // { space id: n } Leeches put in that room's water on the first frame of every run [FIXED]. They count toward cap for the
      // rolls; one killed is not put back, and the rolls can still add more there [CLAUDE]
      // 2026-11-26 (Laurent: "Increase maximum Leeches in Asclepius to 5, have at least 1 spawn in West Corridor on basement of
      // Asclepius at the start of each raid"): capByMap = map id -> cap there [FIXED]; the West Corridor b-west gets 1 at start [FIXED]
      capByMap: { asclepius: 5 },
      atStart: { asclepius: { 'b-water': 2, 'b-west': 1 } } },
    spawnMinDist: 6,          // m from you, in a random Shallow water room [CLAUDE]
    sight: 15,                // m: sees a body wading in its own water with a clear line [R588; CLAUDE range]
    speed: { swim: 0.8, hunt: 3.0, flee: 2.0 }, // m/s; a wading player walks 2.4 m/s [CLAUDE]
    grabDist: 0.45,           // m from the head to the leg it grabs [CLAUDE]
    grabTime: 0.4,            // s: scythes shut, then it winds round the leg [CLAUDE]
    fleeTime: 4,              // s it swims off after fire or electricity made it let go [CLAUDE]
    pause: [1.5, 4]           // s it floats still between drifts [CLAUDE]
  },
  // ---- L3: in the game (leeches.js). All [CLAUDE]. ----
  game: {
    legSide: 0.12,            // m: each leg's offset to the side of a body's centre (player and Pirates)
    windTime: 1.6,            // s to wind up the leg after the grab
    hitR: 0.6,                // hit sphere radius x half the body width (head x1.2)
    shockDamage: 35,          // electricity in its water: an Arc shot does this to every Leech in it [R597]
    pirateStab: 20,           // a Pirate with a Leech on its leg stabs it for this much...
    pirateStabEvery: 1.2,     // ...about this often (s)
    corpseTime: 20,           // s a dead one sinks, then it is removed
    sinkSpeed: 0.05,          // m/s a dead one sinks
    // L4 sounds (2026-11-17; recipes CONFIG.audio.foley.leechSwim ...). All [CLAUDE]. Heard by you only (sound, not a rule)
    sound: {
      swimEvery: 0.8,         // s between swim strokes while it moves (silent while it floats still: the tell is the sound starting)
      huntEvery: 0.4,         // s between strokes while it swims at you...
      huntVol: 1.5,           // ...and this much louder
      swimRange: 8,           // m: the swim is heard this close (it is under the murk)
      grabRange: 15,          // m: the grab
      biteEvery: 0.9,         // s between bites while coiled...
      firstBite: 0.35,        // ...the first this long after it coils (when its rules.dps starts), after the grab sound
      biteRange: 15,          // m: the bite
      dieRange: 20            // m: the death
    }
  }
};
CONFIG.leeches.anim.backDepth = CONFIG.leeches.anim.depths[CONFIG.leeches.anim.depth];

// ---- Egg Clusters (brief v2.13 section 4, Centipedes, R829 to R846; plan ../egg-cluster-build-plan.md). E1: models and
// viewer only (tools/egg-cluster-viewer.html). Clusters: src/models/egg-cluster-model.js. Hatchlings (tiny Centipedes, the
// first growth stage, R839): CentipedeModel variant 'hatchling'. Every number here is a [CLAUDE] placeholder until Laurent picks.
CONFIG.eggClusters = {
  hatchling: {
    look: 'B',                // the Centipede's look, B Hooded (R514) [CLAUDE: it is the Centipede's first stage]
    segs: 9,                  // trunk segments (Centipede 21, Leech 13)
    size: 'A',                // A 30 cm [default kept, Laurent 2026-11-19, R848]
    sizes: {                  // x the Centipede model; nose to tail = (0.83 + segs x 0.285) x this, shown in the viewer
      A: 0.0885,              // about 30 cm
      B: 0.177,               // about 60 cm
      C: 0.295                // about 1 m (the Leech is 1.7 m)
    },
    colours: {                // "white or beige-ish" [FIXED: Laurent 2026-11-19, again 2026-11-20: "not dark"]; shades per part [CLAUDE]
      // (keys as CONFIG.centipedes.model.colours). 2026-11-20: all lighter (was carapace d9cdb1, under cdbfa2, leg c2b394,
      // flesh 8a4d42, mandible 7a6852, antenna c8b99c, spike bcac8c): they read near black in the game's light
      carapace: 0xf4ecda, under: 0xeee4cf, leg: 0xe8dcc3, flesh: 0xd9b8a4, mandible: 0xcdb898,
      antenna: 0xebe0c8, spike: 0xe2d5b9, eye: 0x1a1614
    },
    lift: 0.22                // their own colour x this as a faint glow so they stay pale in the dark (0 = none) [CLAUDE, 2026-11-20]
  },
  cluster: {
    look: 'B',                // EggClusterModel look: B Pod bundle [FIXED: Laurent 2026-11-19, R847]
    across: 0.5,              // m: footprint across (floor) [CLAUDE, plan]
    height: 0.25,             // m: floor cluster height; a ceiling cluster hangs this far down (plan: a jump under a 3 m ceiling just bumps it)
    eggs: { A: 16, B: 14, C: 12 }, // eggs per look (C: bumps showing through the case)
    colours: {                // placeholders [CLAUDE]: pale eggs read on the dark Centipede zones; the glue and case Centipede grey
      egg: 0xa9a28b, eggInside: 0x5e4c3e, glue: 0x2e2b28, case: 0x3a3633, goo: 0x2f2c22, char: 0x151311, ember: 0xff6a1c
    }
  },
  // E2 rules (src/rules/eggcluster.js, tests/eggcluster.test.js). Design: brief v2.14 section 4, R829 to R850.
  rules: {
    // ---- Clusters ----
    perZone: [1, 3],          // clusters per Centipede zone, rolled each run [FIXED: R836 A]
    hatch: [3, 5],            // tiny Centipedes per burst [FIXED]
    setOffBy: ['player', 'pirate'], // only these touch one off; Astropods, Centipedes, Roaches and Moths never do [FIXED: R831]
                              // 2026-11-20 [FIXED: Laurent]: only these burst one at all (a touch, shot, melee or blast by any other kind does nothing)
    eatenBy: ['astropod'],    // these eat a whole cluster on meeting it: gone, nothing hatches [FIXED: Laurent 2026-11-20]; CONFIG.astropods.eat.eggs
    touch: 0.4,               // m: a floor cluster bursts when its centre is this close to a body's edge [CLAUDE, plan]
    stepOver: 0.3,            // m: feet less than this above a floor cluster's top still touch it (stepping over counts) [CLAUDE]
    headReach: 0.25,          // m sideways from a body's edge to a ceiling cluster's centre for a head bump (its half width) [CLAUDE]
    hatchTime: 0.4,           // s: the hatchlings come out one after another over this [CLAUDE, plan]
    // Placement [CLAUDE, plan]: out of doorways and the walking lane (R836 A)
    place: { doorGap: 2.0, apart: 1.0, ceilingShare: 1.0, overTops: false, tries: 30 }, // ceilingShare 1.0: ceiling only [FIXED: Laurent 2026-11-20, was 0.5]; overTops: a ceiling cluster may hang over a ledge or crate top
    // ---- Tiny Centipedes ----
    hp: 5,                    // [FIXED: Laurent 2026-11-20, was 15 (R832)]: any hit kills one; no armour of its own
    speed: { rush: 7.0, wander: 1.5 }, // m/s. rush = the tiny Astropods' cap (chase 5.0 x 1.4), just above the 6.5 sprint [CLAUDE, plan]; wander [CLAUDE]
    grabDist: 0.5,            // m from a body's centre where it grabs on [CLAUDE]
    dropTime: 0.5,            // s on the floor after fire or an Arc hit makes it let go, then it rushes again [CLAUDE]
    lostTime: 10,             // s out of sight before it gives up on its target [CLAUDE, plan]
    pause: [1, 3],            // s it waits between wander spots [CLAUDE]
    dps: 2,                   // HP/s each while clinging [FIXED: Laurent 2026-11-20, was 5, the Leech's rate (R840 B)]
    penetration: 1,           // its bite against the player's Armour Level, as an Astropod bite [CLAUDE: R843]
    slowEach: 0.15,           // 15% slower for each one clinging, multiplied together: never a full stop [FIXED: R841 A]
    letGoOn: ['fire', 'shock'], // fire (and it burns) or an Arc hit makes a clinging one let go [FIXED: R842; Arc per the plan]
    pirateSwat: { every: 1.2 } // a swarmed Pirate swats one off with melee about every 1.2 s, as with Moths [FIXED: R844]
  },
  // E3 in the game (src/eggclusters.js). All [CLAUDE] unless tagged.
  game: {
    on: true,                 // place clusters in Centipede zones at the start of a run (?eggs=0 turns them off)
    sight: 15,                // m: a hatchling sees a player or Pirate within this, with a clear line
    losEvery: 0.15,           // s between line-of-sight checks
    bodyR: 0.35,              // m: body radius of you and Pirates for touches and grabs (the player's collision radius)
    headAbove: 0.15,          // m: top of your head above your eye
    pirateHead: 1.8,          // m: top of a standing Pirate's head (crouching lowers it like its hit boxes)
    margin: 0.5,              // m: clusters keep this far inside their space's walls
    startGap: 5,              // m: none this close to a player start (The RIG starts you in a Centipede zone)
    lane: 0.8,                // m: the walking lane = this close to a line from a door to another door or to the room's middle
    standTop: 0.4,            // m: a solid with its top at least this high is a ledge or crate top (no ceiling cluster above it)
    solidGap: 0.35,           // m: a floor cluster keeps this far from any solid
    wander: { floor: 0.5, wall: 0.25, ceiling: 0.25 }, // where a wandering one heads (R834: floors, walls and ceilings)
    climbSpeed: 0.7,          // x speed on walls and ceilings
    wallOff: 0.04,            // m: body off a wall or ceiling face
    dropGravity: 13,          // m/s2: dropping off a ceiling onto its target (the player's gravity)
    // Where they cling on a body: a = degrees round from the front (+ = right), y = m above the feet, r = m from the
    // body's axis; numbered in order as they grab on (spot 0 first). Legs first, then hips and back, then the waist.
    spots: [
      { a: 25, y: 0.35, r: 0.17 }, { a: -25, y: 0.35, r: 0.17 }, { a: 155, y: 0.45, r: 0.17 }, { a: -155, y: 0.45, r: 0.17 },
      { a: 70, y: 0.8, r: 0.22 }, { a: -70, y: 0.8, r: 0.22 }, { a: 180, y: 1.0, r: 0.22 }, { a: 0, y: 0.95, r: 0.24 },
      { a: 120, y: 1.15, r: 0.22 }, { a: -120, y: 1.15, r: 0.22 }
    ],
    hitR: 0.07,               // m: hit sphere on its head and body (small, but a 30 cm crawler)
    clusterHitR: 0.28,        // m: hit sphere of a cluster
    fireDps: 30,              // HP/s to a hatchling in a floor fire patch (it burns, R842)
    corpseTime: 8,            // s a dead one stays
    burstFade: 0,             // s a burst or burnt cluster stays: 0 = for the rest of the run
    marker: { h: 2.2, colour: 0xff3cc8 }, // debug "Show clusters": a post through the walls over each cluster
    // E4 sounds (2026-11-19; recipes and picks CONFIG.audio.foley.egg*). All [CLAUDE]. Heard by you only (sound, not a rule:
    // no Astropod hears them). Muffled through closed doors like the Centipede's (Sfx.from)
    sound: {
      burstRange: 20,         // m: a cluster bursting (as the Centipede's chitter)
      burnRange: 20,          // m: a cluster burning
      crawlEvery: 0.22,       // s between leg ripples while one rushes...
      crawlWander: 2,         // ...x this while it wanders (slower legs)
      crawlRange: 6,          // m: the crawl (the Centipede's is 8)
      crawlMax: 3,            // leg ripples started per crawlEvery at most, all hatchlings together (a swarm stays a patter)
      grabRange: 12,          // m: one getting onto a body
      biteEvery: 0.9,         // s between bites for each one clinging (the Leech's), each started at a random point...
      biteMax: 3,             // ...at most this many bites per biteEvery, all together (5 on you would be 5.6 bites a second)
      biteRange: 12,          // m: the bite (on a Pirate; on you it is right there)
      dieRange: 15,           // m
      tick: true,             // the faint tick near a whole cluster (plan: "if you would rather they make no sound, I drop it")
      tickEvery: [2, 5],      // s between ticks of one cluster, rolled each time
      tickRange: 4            // m: only this close (plan)
    }
  }
};

// ---- Moths (brief v1.35 section 4, R487 request, R528 to R545). M1: model and viewer only. ----
// Numbers are [CLAUDE] placeholders unless tagged. Model: src/models/moth-model.js; motion: src/anim/moth-anim.js;
// viewer: tools/moth-viewer.html. References look/moth-refs/ (B body, C antennae and swarm pose).
CONFIG.moths = {
  model: {
    look: 'L4',               // MothModel shape: loop 4 [FIXED: Laurent 2026-11-17, R558]; L1 to L3 kept for comparison in the viewer
    wingspan: 0.28,           // m tip to tip; "20 to 30 cm" [FIXED: R528]; broad moth wings ("wider", v1.37)
    // Grave moth (R546) in "a bit of a lighter charcoal gray ... so they stand out more in the light" [FIXED: v1.37].
    // Wings solid and dark [R531]; "no glowing eyes" [FIXED: R552, v1.38]: the mantis eyes (R554) a darker charcoal, matte (R547).
    // R547 [FIXED]: "opaque, cutting the light and not being shiny, as if they were slightly fuzzy": matte, opaque, a soft edge sheen
    fuzz: { sheen: 0.35, sheenRoughness: 0.9, sheenColour: 0x5c5a58 },  // sheen kept low: at 0.8 the beam washed them out white at 1 m
    colours: { carapace: 0x5a5a5c, under: 0x3c3c3e, leg: 0x4a4a4c, mandible: 0x2c2c2e, eye: 0x2c2e32, spike: 0x6a6a6c,
               wing: 0x332e2a, wingLight: 0x4e4842, vein: 0x1a1818, dust: 0x6a6866, shine: 22, specular: 0x3a3a3e },
    // Body shapes, one per design loop. "an inverted teardrop shaped body type ... a chitinous exterior and exoskeleton" [v1.37]
    // m at the built size (0.29 m span): front = z of the round end (head sits ahead of it), length to the tail point,
    // width / height = half sizes at the widest, round = share of the length that is the round end, taper = power of the
    // taper to the point, droop = tail sag, belly = belly flattening, keel / flange = ridge down the back / edge where back
    // plates meet belly plates, plates = chitin plates, overlap / tuck / lip = how plates shingle, keelSpikes / spikeLen /
    // sideSpines = spikes, headR, crown, mand (mandible size), legLen, sting, chord (wing width), scallop (ragged wing edge).
    shapes: {
      L1: { name: 'Loop 1', front: 0.03, length: 0.13, width: 0.026, height: 0.022, round: 0.26, taper: 1.2, droop: 0.012,
            belly: 0.75, keel: 0.12, flange: 0.06, plates: 7, overlap: 0.3, tuck: 0.05, lip: 0.07, keelSpikes: 3, spikeLen: 0.008,
            sideSpines: false, headR: 0.013, crown: 0.01, mand: 1.1, legLen: 1.05, sting: 0.01, chord: 1.15, scallop: 0 },
      // Loop 2 (after looking at loop 1: body too slim for the wings, plates barely read, head and crown too small):
      // fatter teardrop with a bigger round end, five big plates that shingle hard with lighter raised rims, side spines,
      // bigger helmeted head, taller crown, ragged wing edges
      L2: { name: 'Loop 2', front: 0.032, length: 0.125, width: 0.036, height: 0.031, round: 0.36, taper: 1.35, droop: 0.01,
            belly: 0.7, keel: 0.16, flange: 0.1, plates: 5, overlap: 0.35, tuck: 0.1, lip: 0.12, rimRidge: 0.0013, keelSpikes: 3,
            spikeLen: 0.011, sideSpines: true, headR: 0.017, crown: 0.014, crownBack: 0.15, mand: 1.3, legLen: 1.1, sting: 0.012, chord: 1.2, scallop: 0.18 },
      // Loop 3: Laurent's drawing (look/moth-refs/G-laurent-sketch.webp) [FIXED: v1.38]. plan 'drawn' = big domed head on stacked
      // rings. head = radii [x, y, z] (wider than the abdomen, about as long), headZ / headDrop = its centre, helmetDip = how far
      // the helmet's front edge dips to a point over the face, seamX = where the two helmet seams run, rings = half widths of
      // the abdomen rings top to bottom, ringTop / ringStep / ringDepth = their placing and flatness, socket = the dark spot
      // round each mandible root. No eyes (none drawn), no spikes on the body (none drawn). Legs shorter and fatter [FIXED].
      L3: { name: 'Loop 3', plan: 'drawn', head: [0.035, 0.028, 0.03], headZ: 0.034, headDrop: 0.0, helmetDip: 0.75, seamX: 0.36,
            helmetOver: 1.08, rim: 0.0024, mandAt: [0.82, -0.5, 0.35],
            rings: [0.031, 0.0305, 0.029, 0.0265, 0.0225], ringTop: 0.0, ringStep: 0.0135, ringDepth: 0.85, socket: 0.0065,
            mand: 1.35, legLen: 0.72, legFat: 1.7, chord: 1.0, scallop: 0, wingShape: 'round' },
      // Loop 4: the drawing as Laurent meant it [FIXED: R554, v1.39]: head = the top dome (radii [x, y, z], centre headZ), split by
      // two concave seams (seamX across, seamBow inward) into a middle strip and mantis eyes that follow the head's shape
      // (eyeBulge: how far the eyes stand out of the dome); thorax = a wider band (radii [x, y, z]); rings = the ridged abdomen
      L4: { name: 'Loop 4', plan: 'drawn2', head: [0.036, 0.028, 0.026], headZ: 0.03, headDrop: 0.0, helmetDip: 0.6, seamX: 0.34,
            seamBow: 0.12, eyeBulge: 1.04, thorax: [0.0355, 0.03, 0.021], rim: 0.0022, mandAt: [0.8, -0.45, 0.4], socket: 0.006,
            rings: [0.03, 0.028, 0.025, 0.021], ringStep: 0.0125, ringDepth: 0.85,
            mand: 1.3, legLen: 0.72, legFat: 1.7, chord: 1.0, scallop: 0, wingShape: 'round' }
    }
  },
  anim: {
    flyBeat: 3,               // wing beats a second while flying ("halved", v1.38; was 6, before that 13)
    swarmBeat: 3.5,           // ...while hovering in a beam ("bring back the previous" [FIXED: R556]; only flying was halved)
    flapAmp: 1.0,             // rad: wing swing each side of level while flying
    swarmAmp: 0.45,           // rad: smaller swing while hovering
    swarmLift: 0.55,          // rad: wings held raised while hovering (a V, as D and E)
    pitchSwarm: 1.25,         // rad: body raised toward upright when it faces the light (PI/2 = straight up)
    snap: 4.5,                // mandible snaps a second while swarming (they open wide and bite at the air)
    claw: 2.2,                // leg grabs a second while swarming (the front legs reach and close their hooks)
    wallGap: 0.02,            // m from the wall to the thorax centre at the built size, resting (rests only on walls)
    jitter: 0.12,             // m: how far it flits round its hover point
    // 2026-11-21 (Laurent, second pass): near your face (CONFIG.moths.rules.game.face) the wings beat faster the closer it
    // is, and it banks into its side to side drift. closeness 0 at 1.5 m from your eye, 1 at face.near. [CLAUDE] numbers
    face: {
      beatNear: 11,           // beats a second at your face (swarmBeat 3.5 at 1.5 m)
      ampNear: 0.7,           // rad swing at your face (swarmAmp 0.45 at 1.5 m)
      far: 1.5,               // m: closeness 0 from here out
      roll: 0.35              // rad it banks at full sideways drift speed
    },
    dustTime: 0.9,            // s: the burst of dust on death [R545]
    dustCount: 70             // dust specks per Moth
  },
  // Behaviour (milestone M2, rules/moth.js; brief v1.42, R535 to R561). Read by MothRules; the game (M3) measures the world.
  rules: {
    sightRange: 12,           // m: notices a light from 12 m with a clear line [FIXED: R536, R537]
    loseAfter: 1.5,           // s: its light out of sight this long, it gives up and flies back to a wall [CLAUDE]
    ignore: ['nightVision'],  // light kinds that never draw them: the Night Vision flashlight [FIXED: R560]
    hover: {                  // where it hangs round each kind of light
      player: { min: 1, max: 3 },     // m ahead of you inside the beam, keeping up as you turn [FIXED: R537]
      pirate: { min: 1, max: 3 },     // a Pirate's flashlight: the same [CLAUDE]
      flare:  { radius: 2 },          // circles a flare about 2 m away [FIXED: R548]
      lamp:   { radius: 0.6 },        // circles a lit ship lamp, closer [CLAUDE: 0.6 m]
      smoke:  { radius: 1.6 }         // 2026-11-20 (R935, R937): drawn by your PER4M, it circles your head this far [CLAUDE]; no battery drain
    },
    arriveSlack: 0.5,         // m beyond the hover distance at which "drawn" becomes "swarming" [CLAUDE]
    orbitSpeed: 1.6,          // rad/s round a flare or lamp [CLAUDE]
    beamFill: 0.6,            // how far off the beam's centre line it may hang, as a share of the beam's half-angle [CLAUDE]
    speed: 3, dartSpeed: 5,   // m/s cruising, darting [CLAUDE]
    wander: { everyMin: 20, everyMax: 30, speed: 3 },    // a resting Moth flies to another random wall every 20 to 30 s, at 3 m/s [FIXED: Laurent 2026-11-17]
    drainPerMoth: 0.3,        // battery drain x(1 + 0.3 per Moth swarming you) [FIXED: R538]
    fleeRange: 4,             // m: flees anything burning this close (fire patch, Torch flame, burning Astropod) [CLAUDE, R548]
    fleeClear: 6,             // m: stops fleeing once every fire is this far [CLAUDE]
    podClear: 2,              // m: keeps at least this far from Astropods, going round them [CLAUDE, R542]
    // 2026-11-23 (Laurent: "fly more randomly so they collide with one another less"):
    weave: { side: 0.55, up: 0.3, hz: [0.6, 1.3], fadeIn: 1.5 }, // flying between spots: share of its speed it swerves sideways / up and down, along
                              // two seeded waves (Hz range); fades to a straight line in the last fadeIn m before a spot or doorway [CLAUDE]
    apart: { clear: 0.45, speed: 1.5 },  // m kept between flying Moths; m/s at most it slides away from one too close (gentle, no jumps) [CLAUDE]
    centipedeReach: 3.0,      // m: flying this close to a Centipede's head on a ceiling or wall = snatched and eaten [FIXED: Laurent 2026-11-17, was 1.0 CLAUDE; R549] (the animation: CONFIG.centipedes.game.snatch)
    hitRadius: 0.06,          // m: hit sphere round the body, about 12 cm across; the wings do not count [CLAUDE]
    pirateSwat: { range: 1.5, every: 1.2 },   // a swarmed Pirate swats one Moth within 1.5 m about every 1.2 s [FIXED: R561]
    // In the game (M3, src/moths.js). All [CLAUDE] unless tagged.
    game: {
      headDetail: 2,          // head dome detail in the game (the viewer uses 3)
      lite: true,             // the trimmed model in the game (MothModel opts.lite): fewer triangles a Moth for swarms; the viewer shows the full one
      sightEvery: 0.2,        // s between light checks (line of sight) for each Moth
      spotStep: 1.2,          // m between resting spots along each wall of a Moth zone space
      spotHeight: [1.3, 2.4], // m: resting spots are at a random height in this range (and 0.3 m under the ceiling)
      reachSpot: 0.08,        // m: this close to its wall spot it lands
      cruiseY: [1.4, 2.2],    // m: height it flies at between spaces
      wallMargin: 0.2,        // m kept from walls while flying
      follow: 8,              // how hard it chases its hover spot while swarming (1/s; higher = keeps up faster as you turn)
      followMax: 12,          // m/s cap on that chase
      stabArc: 40,            // degrees: a forward melee strike (stab, bare hands) sweeps this cone for Moths
      cleavePad: 10,          // degrees added to each frame's part of a sideways swing
      torchFlame: 1.5,        // m ahead of the Torch's nozzle where its flame counts as a fire to flee
      retry: 2,               // s between tries to find a reachable wall when none was
      swarmDebug: 5,          // Moths made by the debug "Spawn a swarm" button
      // 2026-11-21 (Laurent, second pass; replaces the in-your-face / panic cycle, "too erratic and looks glitchy"):
      // drawn by your flashlight, a Moth comes in from out of your view (not up the beam), hovers in front of your face
      // in the beam, wings beating faster, drifting side to side like a moth, then flies off in a random direction out of
      // your view; after a while out of view it comes back in, until you swat it. Replaces the 1 to 3 m hover and the 1 m
      // floor (R537, R541) for your flashlight only; Pirates' flashlights, flares, lamps and the PER4M are unchanged.
      // Numbers [CLAUDE] unless tagged.
      face: {
        on: true,
        near: 0.4,            // m from your eye while it hovers in your face
        min: 0.22,            // m: never closer (the camera's near plane is 0.05 m)
        spread: 0.3,          // each Moth's own spot off the beam's centre, as a share of its half-angle (a swarm does not stack)
        hoverTime: [1.5, 3],  // s it hovers in your face before it flies off
        awayTime: [1, 3],     // s it stays out of your view before it comes back in
        offAngle: [80, 120],  // degrees off your view line for the points it comes in from and flies off to (out of view: the
                              // screen's edge is about 56 degrees off at 16:9)
        inView: 60,           // degrees: a Moth this close to your view line when it starts swarming slips out of view first
        offDist: [2.2, 3.0],  // m from your eye to those points (under 4 m, so it keeps counting as swarming you, R538)
        sway: 0.13,           // m: the side to side drift while it hovers
        swayHz: 1.1,          // drifts a second (a slow, soft moth sway; two mixed frequencies so it never looks mechanical)
        bob: 0.05,            // m up and down while it hovers
        speed: 3.2,           // m/s cap coming in and flying off
        hoverSpeed: 2.5,      // m/s cap while it keeps up with your face as you turn
        steer: 6,             // 1/s: how fast its velocity turns toward where it wants to go (smooth curves, no jumps)
        arrive: 2.5           // 1/s: it slows down as it nears its point (speed = distance x this, capped)
      },
      // M4 (R538, R540): the wing flap (CONFIG.audio.foley.mothFlap), one per wing beat on the downstroke, heard by you only
      sound: {
        flapRange: 8,         // m: you hear a Moth's wings this far (falls off with distance; muffled through a closed door) [CLAUDE]
        maxFlapsPerSec: 40,   // voice cap: more flaps than this in a second are skipped (12 hovering Moths make 42) [CLAUDE]
        minGap: 0.15          // s: never two flaps from one Moth closer than this (a state change shifts its beat) [CLAUDE]
      }
    },
    spawn: {
      perZoneMin: 4, perZoneMax: 6,   // per Moth zone at run start [FIXED: R535]
      every: 60,              // s: one respawn check a minute ("about 1 a minute") [FIXED: R535]
      cap: 12,                // alive on a floor at most [FIXED: R535]
      minDist: 10             // m from you, and out of your sight [CLAUDE]
    }
  }
};

// ---- Roaches (brief v1.66 section 4, R608 to R615). R1: model and viewer only. ----
// Numbers are [CLAUDE] placeholders unless tagged. Model: src/models/roach-model.js; motion: src/anim/roach-anim.js;
// viewer: tools/roach-viewer.html. "A mix between a trilobite and a beetle, all black" [FIXED].
CONFIG.roaches = {
  model: {
    look: 'C',                // RoachModel shape: C Half and half [FIXED: Laurent 2026-11-17, "Let's go with the half and half Roach"]
                              // (was D Round for one round, "a single rounded shape"); A, B, D kept for comparison in the viewer
    length: 0.85,             // m nose to tail: "about half the size" of the 1.7 m in the viewer [FIXED: Laurent 2026-11-17; 0.85 m CLAUDE]
                              // (was 1.7 "shorter and rounder", before that 2.25, a x0.8 Astropod, R615)
    finish: 'glossy',         // 'glossy' or 'matte' [CLAUDE, kept: Laurent "proceed" with the defaults, R635]
    // "all black" [FIXED]: a hair above pure black, so the flashlight still finds the shape
    colours: { shell: 0x121110, under: 0x1b1815, leg: 0x151311, eye: 0x070707 },
    finishes: {
      glossy: { roughness: 0.42, clearcoat: 0.6, clearcoatRoughness: 0.3 },  // wet chitin: the beam draws highlights on the plates
      matte:  { roughness: 0.92, clearcoat: 0,   clearcoatRoughness: 1 }
    },
    clearance: 0.1,           // m: belly above the floor standing (built size)
    rim: 0.02,                // m: shell edge thickness
    // Shapes at the built length (2.25 m), metres unless noted. width/height: shell; head/tail: fractions of the length for
    // the front shield (cephalon or pronotum) and the tail shield; ribs: body plates between them (0 = smooth wing cases);
    // ribDepth: how far each plate's back rim stands proud; serrate: how far each plate's back corner flares out (pleural
    // spines); lobes: the trilobite's three raised lobes; seam: the beetle's split down the back; genal: spines off the back
    // corners of the head shield; headOut: a beetle head poking out in front; antenna: length; eyes 'shield' or 'head'.
    shapes: {
      A: { name: 'A Trilobite', width: 1.04, height: 0.27, lip: 0.07, nFront: 2.1, nBack: 1.7, hExp: 2.0, domeExp: 1.6,
           head: 0.27, tail: 0.2, ribs: 9, tailRibs: 4, ribDepth: 0.3, serrate: 0.2, lobes: 1.6, seam: 0,
           genal: 0.42, headOut: 0, antenna: 0.75, eyes: 'shield', legReach: 0.9 },
      B: { name: 'B Beetle', width: 0.96, height: 0.46, lip: 0.1, nFront: 2.0, nBack: 2.5, hExp: 2.6, domeExp: 2.2,
           head: 0.24, tail: 0, ribs: 0, tailRibs: 0, ribDepth: 0.08, serrate: 0, lobes: 0, seam: 1,
           genal: 0, headOut: 0.2, antenna: 0.65, eyes: 'head', legReach: 1.05 },
      C: { name: 'C Half and half', width: 1.0, height: 0.37, lip: 0.08, nFront: 2.1, nBack: 2.1, hExp: 2.3, domeExp: 1.9,
           head: 0.25, tail: 0, ribs: 7, tailRibs: 0, ribDepth: 0.16, serrate: 0.1, lobes: 0.5, seam: 1,
           genal: 0.26, headOut: 0, antenna: 0.95, eyes: 'shield', legReach: 1.0 },
      // D (Laurent 2026-11-17): "shorter and rounder", "no real body segmentation", "just a single rounded shape":
      // one smooth dome, near round in plan, head hidden under its front edge (smooth: no plates, grooves or spines)
      D: { name: 'D Round', smooth: true, width: 1.5, height: 0.64, lip: 0.1, nFront: 2.0, nBack: 2.1, hExp: 2.2, domeExp: 2.3,
           head: 0.3, tail: 0, ribs: 0, tailRibs: 0, ribDepth: 0, serrate: 0, lobes: 0, seam: 0,
           genal: 0, headOut: 0, antenna: 1.0, eyes: 'shield', legReach: 1.0 }
    }
  },
  anim: {
    runSpeed: 6.0,            // m/s it bolts at (walk 4.0, sprint 6.5) [CLAUDE]
    stride: 1.0,              // m the body moves per gait cycle (alternating tripods, three legs down at a time)
    lift: 0.14,               // m a foot lifts while swinging forward
    bob: 0.025, roll: 0.035,  // m body bounce and rad side to side roll while running
    crouch: 0.06,             // m the body sinks while hiding
    tuck: 0.18,               // feet drawn this fraction toward the body while hiding
    alertRise: 0.05, alertPitch: 0.07, // m and rad: the front lifts the moment it sees you
    antennaSweep: 0.9,        // rad the antennae sweep back while running
    // Death (Laurent 2026-11-17): "explode in a blast of green particles". It swells for popTime, then is gone in the blast
    popTime: 0.14, swell: 0.16,   // s and how much it swells before it bursts [CLAUDE]
    burst: {
      chunks: 70, mist: 160,      // green chunks (bounce on the floor, then shrink away) and a fine green spray [CLAUDE]
      speed: [2.5, 6.5],          // m/s the chunks fly out at (mostly out and up)
      chunkSize: [0.03, 0.08],    // m
      gravity: 9.8, bounce: 0.3, drag: 0.6,
      life: 1.8,                  // s until the last of it is gone
      colour: 0x58c42a, glow: 0x16420a, // green; a faint glow so the blast reads in the dark
      mistColour: 0x8cf05a
    }
  },
  // R2 rules (src/rules/roach.js, tests/roach.test.js). Pass CONFIG.roaches.rules as C.
  rules: {
    count: 10,                // spawned once when the map loads, never respawn [FIXED: R609 B, "up to 10"]; fewer only when
                              // the map has fewer free corners, one Roach per corner [CLAUDE, kept: R636]
    kinds: ['room'],          // room floor corners only, any Sector; not corridors or the airlock [FIXED: R608 A]; junctions count as corridors [CLAUDE]
    hp: 15,                   // like a tiny Astropod: one Shiv stab (20) or one bullet [FIXED: R612]
    attacks: false,           // never hurts you, even cornered [FIXED: R611 A]
    drop: 'roachHead', dropChance: 1, // one Roach Head from every Roach [FIXED: R614]
    // 2026-11-20 (Laurent, brief v2.23): "Roaches don't immediately scurry away when you look at them, with and without
    // flashlight, only running away if player misses a shot on the roach" [FIXED]. sightRange and alertTime are gone.
    missR: 1.0,               // m: a shot whose line passes this close to its middle and doesn't kill it makes it bolt [CLAUDE]
    missRange: 30,            // m: farther than this from the gun, a miss goes unnoticed [CLAUDE]
    ceilChance: 0.4,          // share of Roaches that start in the top corner over their floor corner [CLAUDE]
                              // ("Roaches should also be able to be found on top corners of rooms" [FIXED: Laurent 2026-11-20])
    settle: 0.6,              // s after reaching a corner (kept for the records; a missed shot scares it again at once)
    boltMax: 12,              // s: if it hasn't reached its corner by then it hides where it is (never on a wall) [CLAUDE] (was 8: climbing takes longer)
    safeDist: 5,              // m: the farthest corner of its room must be this far from you, or it goes out a door [CLAUDE]
    fleeFire: 3,              // m: an open flame this close makes it bolt, like the other bugs [FIXED: R613; distance CLAUDE]
    doorClear: 1.4,           // m: no corner within this of a door on either of its walls [CLAUDE]
    minRoom: 2.5,             // m: a room (or shaped-room piece) narrower than this has no Roach corners [CLAUDE]
    inset: 0.38,              // m along each wall from the corner to its middle (tail in the corner, facing the room; 0.85 m Roach) [CLAUDE]
    clearR: 0.45              // m: crates, lockers and props this close to a corner spot block it [CLAUDE]
  },
  // R3 in the game (src/roaches.js) [CLAUDE]
  game: {
    // 2026-11-20 (brief v2.23): it climbs. Every run is a path over the room's surfaces: along the floor, up and over any
    // prop in its way, up a corner wall, across the ceiling and down again; never through a prop or a wall [CLAUDE numbers]
    missReach: 1.5,           // m: a shot stopped (a wall, a drum) this far short of passing it still counts as a miss [CLAUDE]
    climb: {
      wallIn: 0.25,           // m from a room's wall line to the wall face it walks on (walls are drawn 0.2 m inside the line, panels 0.24)
      gap: 0.02,              // m between a face and its body origin (its feet)
      half: 0.36,             // m: about half its length; where it turns from floor to wall it starts this far out (x its length / 0.85)
      pad: 0.14,              // m added round each prop: its body this close to a prop climbs it rather than clip through
      ramp: 0.3,              // m: a rise or drop this small is a short slope, a bigger one a climb up or down the face
      sample: 0.25,           // m between floor height checks along its way (raised floors, steps)
      baseMax: 0.4,           // m: a prop whose underside is higher than this over its floor (a wall shelf) is passed under
      ceilGap: 0.03,          // m under the ceiling it hangs at
      upChance: 0.5           // chance a Roach bolting to a top corner climbs the wall in its own corner (else it runs there on the floor first)
    },
    hitR: 0.2,                // m: hit sphere radius (two spheres, front and back); scaled with its length from 0.85 m
    turnRate: 16,             // rad/s it swings round to its running direction
    doorStep: 0.7,            // m past a door into the next room before it heads for its corner
    litRange: 2.6,            // m on the plan: a corner this close under a lit ceiling lamp counts as lit (it prefers dark ones)
    spawnFront: 3,            // m: the debug "Spawn one in front" distance
    burstY: 0.1,              // m above the floor the blast starts at (x its length / 0.85)
    // R4 sounds (CONFIG.audio.foley.roachRun, roachBurst). Heard by you only, not by Astropods (it is a sound, not a rule) [CLAUDE]
    sound: {
      runEvery: 0.22,         // s between scuttle stretches while it runs (silent while it hides: the tell is the scuttle starting)
      runRange: 10,           // m: the scuttle is heard this close
      burstRange: 20,         // m: the burst
      // 2026-11-25 (Laurent): "Make the Roaches chirp like crickets every 20 to 30 seconds. The range is pretty short, like 6 meters" [FIXED].
      // Each Roach on its own timer (first chirp at a random point in the first gap, so they don't chirp together), alive and not dying,
      // hiding or running; heard within chirpRange (3D, so not through floors). Recording: CONFIG.audio.sampleRoachChirp.
      chirpEvery: [20, 30],   // s between one Roach's chirps [FIXED]
      chirpRange: 12          // m [FIXED]; 2026-11-26 (Laurent): 12, was 6
    }
  }
};

// 2026-11-18 (R662 A, Ring Station map): the Bridge Sector has no wall textures or lamp colour of its own yet, so it borrows
// Admin's until a Bridge set is made. No loot table on purpose: the Bridge is "devoid of loot or enemies" (Round 28, brief).
(function () {
  var K = CONFIG.look && CONFIG.look.sectorSkins;
  if (K && !K.sectors.bridge) K.sectors.bridge = K.sectors.admin;
  if (K && K.lamps && K.lamps.sectors.bridge == null) K.lamps.sectors.bridge = K.lamps.sectors.admin;
})();

// ---- Diegetic UI (Laurent 2026-11-18, R741 to R750; plan diegetic-ui-build-plan.md) ----
// The wrist watch on the left forearm, face turned to the inside of the wrist: health (with the armour layer and the Epic
// med's extra bars), stamina and the med-use progress (R744). No battery (R746: the light itself shows the charge) and no
// bonus tags (R744). Hold Z (or toggle, pause screen, R742) / hold View on the pad (R743) brings the wrist up; with a gun the
// right hand keeps holding it. Firing, aiming, reloading, melee, sprinting and the lighter drop it; it can't come up while the
// left hand is busy (R745). Poses, times and sizes [CLAUDE].
// ---- Larvae (Laurent 2026-11-22, brief v2.85 and v2.86, R1208 to R1221; plan larvae-build-plan.md) ----
// Astropod Larvae crawl on walls, floors and ceilings everywhere but airlocks; Mothmaggots (the Moth's larva) in Shallow water.
// Harmless, no collision, no drops, not counted by the Intensity Director. Larvae are crushed by anything walking over them
// (a crunch enemies hear); Mothmaggots cannot be stepped on, only shot. Tiny Astropods eat Larvae, Leeches eat Mothmaggots.
CONFIG.larvae = {
  larvae: {
    enabled: true,                // Registree (per map): Astropod Larvae on or off (Laurent 2026-11-22)
    length: [0.03, 0.04, 0.05],   // m: shortest, viewer default, longest [FIXED: R1208, 3 to 5 cm]
    perSpace: [6, 12],            // per room or corridor [FIXED: R1214, R1215]
    speed: 0.03,                  // m/s while crawling, with pauses [FIXED: R1219 default]
    crunchNoise: 8,               // m: crushing one is heard this far [FIXED: R1218 default]
    respawnEvery: 20,             // s: a space below its count gets one back, out of the player's sight [CLAUDE: R1216 "relatively quickly"]
    noKinds: ['airlock'],         // never in these spaces [FIXED: R1215, everywhere but airlocks]
    wallShare: 0.75,              // share of Larvae placed (and respawned) on the walls; the rest on floors and ceilings by area (2026-11-28, Laurent: "most of the Larvas on the walls instead of the floor") [CLAUDE amount]
    crushR: 0.18,                 // m: a foot or body this close to one on the floor crushes it [CLAUDE]
    eatRange: 3,                  // m: a Tiny Astropod not hunting goes for a Larva this close [FIXED: R1220]
    eatTime: 1                    // s: head dipped, then the Larva is gone [FIXED: R1220]
  },
  maggots: {
    enabled: true,                // Registree (per map): Mothmaggots on or off (Laurent 2026-11-22)
    length: [0.03, 0.04, 0.05],   // m [FIXED: R1208]
    perSpace: [18, 22],           // per Shallow water room [FIXED: R1362, Laurent 2026-11-23: "about 20 per room"; was 6 to 12, R1217]
    // Water puddles (Laurent 2026-11-23, R1363: "Moth maggots should also spawn in water puddles (about 4-5 per puddle)").
    // A puddle is a thin film, so they lie on its floor, half out of the film, and stay inside the puddle's edge. A puddle
    // inside Shallow water is left out (that room has its own). No ripples on a puddle (the ring effect is for Shallow water).
    puddles: { on: true, perPuddle: [4, 5], above: 0.009 }, // above: m over the floor, so the shield breaks the puddle's dark film (at 0.012 m) [CLAUDE]
    speed: 0.14,                  // m/s: top glide speed (the surge's peak)
    // Glide (Laurent 2026-11-22, R1224): "gliding more easily across the water, and very rarely stopping altogether, only
    // slowing down and then speeding up swiftly before slowing down again". Numbers [CLAUDE].
    glide: {
      low: 0.025,                 // m/s: the slowest it drifts before the next surge
      surge: 0.25,                // s: from low to top speed (swift)
      fade: [1.2, 2.2],           // s: from top speed down to low (a long glide)
      stopChance: 0.06,           // each time it reaches low speed, the odds it stops altogether (very rarely)
      stop: [0.6, 1.5],           // s: how long such a stop lasts
      turn: 0.5                   // rad/s: heading drift while gliding (smoother than a Larva's crawl)
    },
    leechRange: 6,                // m: a Leech that spots one this close swims to it and snaps it up; the player wading comes first [FIXED: R1220]
    eatTime: 0.6,                 // s: the snap [CLAUDE]
    minDepth: 0.02,               // m under the surface: never breaking it [CLAUDE]
    maxDepth: 0.15                // m under the surface: they stay where the murk still shows them [FIXED: R1222, "within proximity of the surface"; 0.15 = CONFIG.hazards.flood.seeDepth]
  },
  game: {                         // in the game (src/larvae.js) [CLAUDE numbers]
    drawRange: 15,                // m: drawn only this close to you (a 4 cm bug is a dot or less past it)
    maxDrawn: 400,                // most drawn at once, nearest first
    simRange: 25,                 // m: only these move, get crushed by others, get eaten (the rest wait where they are)
    hitR: 0.03,                   // m: hit sphere for shots, melee and blasts
    targetRange: 20,              // m: only these are in the hit lists
    seenRange: 20,                // m: a respawn spot this close to you with a clear line from your eye counts as seen
    lift: 0.003,                  // m: off the surface (no z-fighting)
    podReach: 0.3,                // m: a Tiny Astropod's mouth this close eats the Larva
    podGiveUp: 8,                 // s: a Tiny Astropod that cannot reach its Larva gives up
    podWallMax: 0.35,             // m above its floor: a wall Larva higher than this is out of a Tiny Astropod's reach
    leechSnap: 0.35,              // m: a Leech's head this close snaps the Mothmaggot up
    ripple: 0.12,                 // ripple size for a gliding Mothmaggot (1 = a person) (R1213)
    rippleEvery: 0.06,            // m glided between two rings
    rippleMinSpeed: 0.05,         // m/s: only while surging or gliding fast, not drifting
    rippleRange: 8,               // m: only these ripple (the ring pool is shared with you and every creature)
    crunchHear: 16,               // m: you hear a crunch this far (twice the 8 m enemies hear it) [CLAUDE]
    underfoot: { down: 0.9, ahead: 0.35, side: 0.25 }, // your own crunch comes from under you, a little ahead, toward the foot (Laurent 2026-11-22; Sfx.underfoot) [CLAUDE numbers]
    // Splat (Laurent 2026-11-22, R1230): "Whenever a Larva is stepped on or shot, it should leave a splat on the surface where it was
    // that lasts about 6 seconds before fading away". Astropod Larvae only (stepped on, or any hit: shot, melee, blast) [CLAUDE: which kills];
    // eaten ones leave none. Look [CLAUDE until Laurent sets it]: the Astropods' green blood (CONFIG.bulletFx podBlood, R375), wet.
    splat: { on: true, life: 6, fade: 1.0, size: [0.07, 0.11], drops: [2, 5], colour: 0x5fa828, roughness: 0.3, opacity: 0.92, max: 40, lift: 0.002 }
  },
  move: {                         // the wander (R1219): small steps with pauses [CLAUDE numbers]
    pause: [0.6, 2.5],            // s: a stop lasts this long
    walk: [0.8, 3],               // s: a crawl lasts this long between stops
    turn: 1.2,                    // rad/s: how much the heading drifts while crawling
    margin: 0.05                  // m: kept from a face's edges (walls, corners, the water line)
  },
  model: {
    // maggot: Laurent 2026-11-23 (R1364): "Change moth maggots to look like inspiration from reddit" (a sheet of shielded
    // crustacean-like larvae: a big flat head shield, horns, a thin segmented tail ending in a bristle tuft). Looks D, E, F
    // follow that sheet; F Disc picked [FIXED: R1365, Laurent 2026-11-23]. Old looks A to C kept for comparison (was C, R1221).
    look: { larva: 'C', maggot: 'F' }, // larva [FIXED: R1221] Spined silverfish
    roughness: 0.55,
    finish: { larva: { roughness: 0.42, metalness: 0.3 }, maggot: { roughness: 0.55, metalness: 0 } }, // larva: a scaly silver sheen
    colours: {                    // placeholders until picked [CLAUDE]
      larva:  { body: 0xa9b0b4, belly: 0x80868a, leg: 0x5f6568, jaw: 0x5a5f62, eye: 0x161819 },   // silvery grey (silverfish, R1223)
      maggot: { body: 0x6e5a42, belly: 0x9a8768, leg: 0x55452f, jaw: 0x2e241a, eye: 0x120e0a,
                // looks D to F (R1364), toned after the reference sheet: bone-grey shield, tan middle, brown spots, pale bristles
                shield: 0x9a9280, shieldMid: 0x84744a, spot: 0x3a2c1e, tail: 0x76684e, tailTip: 0x2e261e, hair: 0xb8b09c, horn: 0x86744e }
    },
    // Shapes, built 1 m long (scaled to length). width and head.r in body lengths; widest = where along the body (0 tail, 1 nose).
    shapes: {
      larva: {                    // silverfish-like (Laurent 2026-11-22, R1223): a long tapering body, three tail filaments, long antennae
        A: { name: 'Silverfish', width: 0.3, widest: 0.72, tail: 0.12, nose: 0.55, dome: 0.28, belly: 0.25, segs: 11, ridge: 1,
             head: { r: 0.075, wide: 1.4 }, antennae: 0.75, jaw: null, spines: 0, cerci: { len: 0.6, spread: 0.45 },
             legs: { pairs: 3, from: 0.62, to: 0.86, reach: 0.12, lift: 0.05, thick: 0.018, swing: 0.05, rake: 0.02 } },
        B: { name: 'Broad',      width: 0.38, widest: 0.78, tail: 0.18, nose: 0.6, dome: 0.22, belly: 0.22, segs: 10, ridge: 2,
             head: { r: 0.085, wide: 1.5 }, antennae: 0.55, jaw: null, spines: 0, cerci: { len: 0.4, spread: 0.6 },
             legs: { pairs: 3, from: 0.6, to: 0.86, reach: 0.14, lift: 0.05, thick: 0.02, swing: 0.05, rake: 0.02 } },
        C: { name: 'Spined',     width: 0.28, widest: 0.7, tail: 0.1, nose: 0.5, dome: 0.3, belly: 0.25, segs: 13, ridge: 2,
             head: { r: 0.07, wide: 1.3 }, antennae: 0.9, jaw: null, spines: 0.05, cerci: { len: 0.75, spread: 0.35 },
             legs: { pairs: 3, from: 0.62, to: 0.86, reach: 0.12, lift: 0.05, thick: 0.017, swing: 0.05, rake: 0.02 } }
      },
      maggot: {
        A: { name: 'Grub',   width: 0.5, widest: 0.55, tail: 0.45, nose: 0.55, dome: 0.7, belly: 0.35, segs: 10, ridge: 2,
             head: { r: 0.12, wide: 1.2 }, antennae: 0, jaw: { len: 0.2, spread: 0.08, hook: 0.25, thick: 0.035 }, spines: 0,
             legs: { pairs: 3, from: 0.7, to: 0.88, reach: 0.07, lift: 0.04, thick: 0.03, swing: 0.03, rake: 0.03 } },
        B: { name: 'Flat',   width: 0.7, widest: 0.5, tail: 0.3, nose: 0.5, dome: 0.3, belly: 0.25, segs: 9, ridge: 1,
             head: { r: 0.13, wide: 1.4 }, antennae: 0.06, jaw: { len: 0.26, spread: 0.1, hook: 0.4, thick: 0.03 }, spines: 0.08,
             legs: { pairs: 3, from: 0.62, to: 0.86, reach: 0.12, lift: 0.05, thick: 0.025, swing: 0.05, rake: 0.05 } },
        C: { name: 'Hooked', width: 0.42, widest: 0.62, tail: 0.15, nose: 0.6, dome: 0.6, belly: 0.3, segs: 11, ridge: 2,
             head: { r: 0.12, wide: 1.1 }, antennae: 0, jaw: { len: 0.32, spread: 0.14, hook: 0.6, thick: 0.03 }, spines: 0,
             tailHooks: 0.12,
             legs: { pairs: 3, from: 0.72, to: 0.9, reach: 0.09, lift: 0.04, thick: 0.025, swing: 0.04, rake: 0.04 } },
        // Shielded looks (R1364). Built 1 m from the shield's front to the tail's end; bristles reach past it. shield: rx, rz
        // (half width, half length), at (its centre along z), dome (height), outline 'crescent' | 'wing' | 'disc', notch
        // (front or rear cut), points (rear-swept tips), plates (stacked shields), spots ([x, z] in shield units);
        // horns: len, spread, curl (inward bend), thick; tail: segs, w0 (at the shield) to w1, spines; bristles: n, len, spread;
        // rim: rim hairs (n, len); legs: under the shield.
        D: { name: 'Crescent', shield: { rx: 0.3, rz: 0.22, at: 0.27, dome: 0.07, outline: 'crescent', notch: 0.75, spots: [[0.3, 0.2]] },
             horns: { len: 0.36, spread: 0.08, curl: 0.6, thick: 0.035 },
             tail: { segs: 7, w0: 0.085, w1: 0.035, spines: 0 }, bristles: { n: 7, len: 0.22, spread: 0.7 }, rim: { n: 12, len: 0.05 },
             legs: { pairs: 4, reach: 0.17, thick: 0.014, swing: 0.05 } },
        E: { name: 'Chevron', shield: { rx: 0.3, rz: 0.12, at: 0.36, dome: 0.045, outline: 'wing', notch: 0.4, points: 0.8, plates: 4, plateStep: 0.1, plateShrink: 0.1, spots: [[0.35, -0.1]] },
             horns: null,
             tail: { segs: 11, w0: 0.06, w1: 0.025, spines: 0 }, bristles: { n: 9, len: 0.2, spread: 0.9 }, rim: { n: 14, len: 0.05 },
             legs: { pairs: 3, reach: 0.12, thick: 0.012, swing: 0.04 } },
        F: { name: 'Disc', shield: { rx: 0.25, rz: 0.25, at: 0.24, dome: 0.11, outline: 'disc', notch: 0.25, spots: [] },
             horns: null,
             tail: { segs: 9, w0: 0.07, w1: 0.03, spines: 0.05 }, bristles: { n: 8, len: 0.2, spread: 0.6 }, rim: { n: 20, len: 0.04 },
             legs: { pairs: 3, reach: 0.2, thick: 0.013, swing: 0.06 } }
      }
    }
  }
};

CONFIG.watch = {
  look: 'C',               // R750 / R754: 'A' military issue, 'B' LysCo line, 'C' Clean line, 'D' Field rig (Laurent's references, 2026-11-18); debug panel, tools/watch-viewer.html
  inventory: 'B',          // R741: 'A' separate (the inventory screen as it was), 'B' a hologram over the raised watch (debug panel)
  key: 'KeyZ',             // R743
  padButton: 8,            // View: a tap opens the inventory, held padHold s it raises the watch (R743)
  padHold: 0.4,
  // On the forearm (hand space: wrist at the origin, forearm along +z, palm side -y)
  at: 0.085,               // m from the wrist along the forearm
  around: 0.35,            // rad around the forearm from the palm side, toward the thumb, so the face shows in the gun holds
  face: { px: [384, 320], size: [0.04, 0.033], bright: 1.0 },
  // 2026-11-21 (Laurent: the watch screen in the new UI style, 5 variations): 'A' Columns, 'B' Dial, 'C' Ladders, 'D' Slab,
  // 'E' Hairline (watch-face.js, sheet tools/watch-face-sheet.html, debug panel); '' = the old face. A until Laurent picks [CLAUDE]
  faceStyle: 'A',
  facePalette: 'player',   // 2026-11-21 (Laurent): the face's colours, any CONFIG.ui.palettes key (player, oldMan, doctor, matron, prisoner, scrapper); the wardrobe sets the player's own
  // 2026-11-19 (Laurent: "Make the watch screen flicker when player pull up their inventory"; then "last about 2 seconds unless
  // inventory is closed" and "also flicker when opening a container"): each time the inventory or a container opens, the face
  // flickers like a screen waking up, then holds steady; closing stops it at once. time: s it lasts [FIXED: about 2 s];
  // rate: brightness changes a second; min / max: the face's brightness range while it flickers (x bright); off: chance a
  // step goes dark [CLAUDE]
  // ui: the inventory screen flickers with it, step for step (Laurent 2026-11-19: "Have the inventory ui flicker at the same
  // rate as the watch"): its opacity follows the face's brightness up to 1, above 1 it brightens (CSS brightness); '' = off.
  // uiAmount: how much of the face's swing the screen takes (Laurent 2026-11-19: "toned down, by about 50%"; 1 = the same)
  flicker: { on: true, time: 2.0, rate: 28, min: 0.25, max: 1.35, off: 0.3, ui: '#inv', uiAmount: 0.5 },
  scale: 1.3,              // the case and face, on top of the hands' size (a big rugged wrist unit, easy to read)
  rigScale: 0.85,          // the raised arm, same as the gun hands (CONFIG.weaponModels.views[...].scale)
  times: { up: 0.3, down: 0.2 }, // s to raise / lower
  // Camera space (m: +x right, +y up, -z forward). low: where the watch hand waits below the screen. high: the watch's centre
  // when raised; forearm: the way the forearm runs from the wrist toward the elbow; face: the way the face looks (toward you).
  low: { at: [-0.2, -0.42, -0.22], forearm: [-0.4, -0.85, 0.3], face: [0.0, 0.5, 1] },
  high: { at: [-0.05, -0.06, -0.21], forearm: [-0.88, -0.3, 0.37] }, // the face turns toward the eye (no face entry: it looks at you)
  holo: { at: [-0.14, -0.105, -0.25], forearm: [-0.75, -0.55, 0.4] }, // version B: lower left, under the hologram
  curl: [-1.05, -1.3, -0.9], // rad per finger joint: a loose fist
  bob: 0.003,              // m of slow breathing bob while raised
  // the gun, one-handed, while the watch is up: [x, y, z, pitch, yaw, roll] added to the hip pose (like the off-hand Shiv)
  gun: { pistol: [0.06, -0.07, 0.04, 0.12, -0.1, -0.2], long: [0.08, -0.09, 0.06, 0.2, -0.22, -0.3] },
  colours: { amber: '#f0b43c', dim: 'rgba(240,180,60,0.16)', red: '#e0503c', extra: '#5aa8ff', bg: '#0b0803' },
  looks: {
    A: { name: 'Military issue', bracelet: 'strap', strap: 0x1d1f1b, body: 0x2f3529, trim: 0x4a4f4c },
    B: { name: 'LysCo line', bracelet: 'strap', strap: 0x45494a, body: 0xb9bdb7, trim: 0x3d6f76 },
    // C (Laurent 2026-11-18, reference picture: clean, minimalistic, sci-fi; then "less shiny"): a thin slab under one sheet
    // of black glass, satin metal [CLAUDE sizes and finish]
    C: { name: 'Clean line', bracelet: 'links', metal: 0x7b8288, spec: 0x3a3e42, shine: 16, glass: 0x060708, glassSpec: 0x2a2d30, glassShine: 30, sheen: 0,
      glow: 0xf0b43c, glowOpacity: 0.5,
      parts: { case: [0.048, 0.052, 0.0055, 0.008], lip: 0.0008, glass: 0.0016, glowGap: 0.0016, glowLine: 0.0005, buttons: [-0.009, 0.007] } },
    // D (Laurent 2026-11-18, picture 1): a chunky matte black field case, screws, two crowns, two small round dials beside the
    // screen (decorative for now) [CLAUDE sizes]
    D: { name: 'Field rig', bracelet: 'studded', body: 0x17181a, bezel: 0x222326, screw: 0x6e7276, ring: 0x55595d, needle: 0xd04a30,
      parts: { case: [0.052, 0.072, 0.0105, 0.009], faceZ: -0.012,
        dials: [[-0.0125, 0.0225, 0.0078, 0.9], [0.0125, 0.0225, 0.0078, -2.2]], // [x, z, radius, needle angle]
        screws: [[-0.022, -0.031], [0.022, -0.031], [-0.022, 0.032], [0.022, 0.032], [0, 0.0135, 1.2], [0, 0.031, 0.2]],
        crowns: [[1, -0.012], [-1, 0.022]] } }
  },
  // Bracelets: a separate choice from the case (Laurent 2026-11-18: "the player could customize its Wrist Watch bracelet in
  // HUB, so keep the different wrist watch bracelet designs handy"). bracelet: null = the case's own. No Hub screen yet.
  // The "leather" ones are grained black or olive polymer (the game has no organic materials) [CLAUDE].
  bracelet: 'shell',        // R1567 (Laurent 2026-11-26): the LysCo shell is the base for the Beta (he picked the Plated bracer, then changed his mind; was the Gauntlet, R761); null = the case's own
  bracelets: {
    strap:   { name: 'Polymer strap' },
    links:   { name: 'Link bracelet', radius: [0.0468, 0.0378], links: 24, fill: 0.95, thick: 0.0026, centre: 0.02, outer: 0.0105, gap: 0.0005,
               metal: 0x7b8288, spec: 0x3a3e42, shine: 16, brushed: 0x5f666c },
    // picture 1: wide black grained band, a raised centre strap, pyramid studs and round rivets
    studded: { name: 'Studded cuff', radius: [0.0455, 0.0365], thick: 0.0028, width: 0.078, strapWidth: 0.034, colour: 0x141517, strapColour: 0x0e0f10,
               studs: 22, skip: 0.62, rowIn: 0.011, studSize: 0.0042, rivetSize: 0.0022, stud: 0x55595e, rivet: 0x9da3a8 },
    // picture 2: wide two-layer stitched cuff, olive-grey, eyelets on the sides
    cuff:    { name: 'Wide cuff', radius: [0.0455, 0.0365], thick: 0.003, width: 0.086, topWidth: 0.06, colour: 0x343a31, topColour: 0x3e4539,
               thread: 0xb3a684, stitchIn: 0.0028, stitchStep: 0.0068, stitchLen: 0.0034, eyelet: 0x6d7175, eyelets: [0.35, -2.79], eyeZ: 0.0, eyeSize: 0.005 },
    // picture 3: a long worn-metal gauntlet on the palm side from the wrist to most of the forearm
    gauntlet:{ name: 'Gauntlet', radius: [0.0465, 0.0385], thick: 0.003, from: -0.075, to: 0.15, cover: 3.0, spine: [1.05, 0, 0.0025],
               metal: 0x62676c, dark: 0x2c2f32, rib: 0x4b4f53, strap: 0x1a1b1d, strapW: 0.016,
               flap: [0.022, 0.0022, 1.15], ribs: 46, ribR: 0.0055, windows: [0.055, 0.078, 0.101], windowSize: 0.009, window: 0xf0b43c, windowGlow: 0.35,
               // Laurent 2026-11-18: the windows turn red when health is low, blue during a stamina boost [CLAUDE: low = the HUD's
               // red line, 3 bars or fewer; red pulses about once a second, blue is steady; low health wins when both]
               states: { lowBars: 3, low: { colour: 0xe0503c, min: 0.4, max: 0.95, pulse: 1.1 }, boost: { colour: 0x5aa8ff, min: 0.8, max: 0.8, pulse: 0 } } },
    // 2026-11-26 (Laurent: "4 variations of the wristband/bracers ... I want to change the base one for the Beta players"): four
    // options for the new base, `beta: true` (the watch viewer's BETA BRACERS view, beside the Gauntlet). All keep the Gauntlet's
    // three state windows (same colours and states, above). Shapes, sizes and colours [CLAUDE] until Laurent picks one.
    plated:  { name: 'Plated bracer', beta: true, radius: [0.0465, 0.0385], thick: 0.0022, from: -0.06, to: 0.14, linerCover: 3.4, liner: 0x1b1c1e,
               lames: 6, cover: 2.7, plate: 0.0022, lift: 0.0009, overlap: 0.006, metal: 0x6a6f74, edge: 0x4a4e52, rivet: 0x9da3a8, rivetSize: 0.0018,
               straps: [-0.05, 0.128], strap: 0x161719, strapW: 0.014, dark: 0x26292c, windowSize: 0.0065 },
    shell:   { name: 'LysCo shell', beta: true, radius: [0.0465, 0.0385], thick: 0.0042, from: -0.055, to: 0.135, cover: 3.3,
               body: 0x8e8a82, collar: 0.012, collarColour: 0x5c5a56, pad: 0.0016, padLen: 0.085, padCover: 1.7, padZ: 0,
               rim: 0xd8641e, rimW: 0.07, rimT: 0.0006, straps: [-0.04, 0.12], strap: 0x18191b, strapW: 0.012,
               vents: 6, ventAt: 0.95, ventZ: 0.06, winAt: 0.95, windows: [0.07, 0.088, 0.106], windowSize: 0.006 },
    salvage: { name: 'Salvage rig', beta: true, radius: [0.0465, 0.0385], thick: 0.0022, from: -0.065, to: 0.15, sleeve: 0x2b2d27,
               straps: [[-0.045, 2.6], [0, 3.3], [0.13, 2.4]], strap: 0x3b3e34, strapT: 0.0016, strapW: 0.016, buckle: 0x7d8286,
               plate: 0x5d6266, plateT: 0.0022, plateLen: 0.075, plateCover: 1.25, plateZ: 0.085, windows: [0.066, 0.085, 0.104], windowSize: 0.0075,
               cell: [0.0062, 0.05], cellAt: 1.25, cellZ: 0.085, cellColour: 0x24524f, cable: 0x1c1c1c, cableR: 0.0014, cableTo: 0.6, cableZ: 0.03 },
    compact: { name: 'Steel cuff', beta: true, radius: [0.0465, 0.0385], thick: 0.0045, width: 0.072, z: 0.0, metal: 0x6e7378, edge: 0x45494d, liner: 0x161719,
               hexRows: 3, hexN: 20, hexStep: 0.018, hex: 0.0034, skip: 1.25, dark: 0x3a3d40,
               hingeAt: 1.5, latchAt: 1.75, winAt: 1.05, windows: [-0.017, 0, 0.017], windowSize: 0.0062 }
  }
};
// Ammo check (R747, R748): hold Reload (R) on the keyboard, double-press X on the pad (when X would reload). Told by a word
// in the lower-right corner for every gun (R756; was on the weapon for Plasma and Fuel guns, R747 default).
CONFIG.ammoCheck = {
  holdTime: 0.4,           // s holding R; a shorter press reloads on release
  padDouble: 0.28,         // s between the two X presses; a single X reloads once this has passed
  // share of the magazine: Full = all, Over Half > over, Below Half > below, Almost Empty > 0, Empty = 0 (placeholders)
  over: 0.5, below: 0.2,
  names: { full: 'FULL', over: 'OVER HALF', below: 'BELOW HALF', almost: 'ALMOST EMPTY', empty: 'EMPTY' },
  tell: { ballistic: 'corner', plasma: 'corner', fuel: 'corner' }, // R756 (Laurent): every gun in the corner ('weapon' = a plate on the weapon, kept in the code)
  wordTime: 2.0,           // s the corner word stays
  time: 1.15,              // s for the whole check
  look: 0.42,              // share of the time when the state is known (the word appears)
  // per weapon: pose = gun tilt at the look [x, y, z, pitch, yaw, roll] (added to the hip pose); part = the pivot pulled
  // out along the weapon's reload axis (CONFIG.anim.viewmodel.reload.guns[id].axis) by pull m; hand: 1 = the left hand
  // lets go meanwhile. Rings: the Coil Rifle's charge rings light by the share left.
  guns: {
    p9:      { pose: [-0.03, 0.05, -0.02, 0.1, 0.5, 0.42], hand: 0 },                       // turns the loading gate toward you
    muncher: { pose: [-0.03, 0.04, 0.02, 0.24, 0.2, 0.5], part: 'mag', pull: 0.03, hand: 1 },
    whisper: { pose: [-0.03, 0.04, 0.02, 0.24, 0.2, 0.5], part: 'mag', pull: 0.03, hand: 1 },
    carbine: { pose: [-0.07, 0.085, -0.05, 0.1, 0.12, 0.45], part: 'mag', pull: 0.035, hand: 1 },
    bulkhead:{ pose: [-0.06, 0.09, -0.06, 0.0, 0.08, 0.8], hand: 0 },                       // rolls to show the loading port
    torch:   { pose: [-0.07, 0.08, -0.02, 0.06, 0.15, 0.45], hand: 0 },                     // the tank turned toward you
    furnace: { pose: [-0.05, 0.03, -0.08, 0.14, 0.3, 0.4], hand: 0 },
    flare:   { pose: [-0.04, 0.05, 0.0, 0.1, 0.3, 0.4], hand: 0 },
    arc:     { pose: [-0.03, 0.04, 0.02, 0.24, 0.2, 0.5], part: 'mag', pull: 0.025, hand: 1 },
    pulse:   { pose: [-0.07, 0.085, -0.05, 0.1, 0.12, 0.45], part: 'mag', pull: 0.03, hand: 1 },
    coil:    { pose: [-0.05, 0.06, -0.08, 0.1, 0.25, 0.42], hand: 0, rings: true }
  },
  label: { px: [256, 64], size: [0.075, 0.019], lift: [0, 0.035, 0] } // the word on the weapon: canvas px, m, offset in camera space from the part
};
// 2026-11-18 (Laurent: the ammo word never showed on the Pirate Cutting Torch): a weapon made `like` another (the Pirate Cutting
// Torch, the Mulcher...) takes that weapon's ammo check entry unless it has its own (this table is set after the weaponLike pass)
(function () { var G = CONFIG.ammoCheck.guns; for (var id in CONFIG.weaponAnim) if (G[id] === undefined && G[CONFIG.weaponAnim[id]] !== undefined) G[id] = G[CONFIG.weaponAnim[id]]; })(); // weaponAnim: like + anim (2026-11-21)

// 2026-11-21: attachment mounts for look C of the new weapons (src/models/new-weapons-c.js), measured from the models [CLAUDE].
// Same slots as their A and B; the Kestrel C has its own front handle, so no Foregrip mount; the Welder takes none (a Torch).
(function () {
  var M = CONFIG.attachments.mounts;
  M.blaster.C = { sight: { parent: 'root', at: [0, 0.058, -0.045], riser: 0.004 }, laser: { parent: 'root', at: [0, -0.002, -0.152] } };
  M.pulseCannon.C = { sight: { parent: 'root', at: [0, 0.084, -0.13], riser: 0.012 }, laser: { parent: 'root', at: [0, -0.038, -0.425] } };
  M.smg.C = { sight: { parent: 'root', at: [0, 0.084, -0.03], riser: 0.012 }, muzzle: { parent: 'root', at: [0, 0.04, -0.222], r: 0.011 },
    stock: { parent: 'root', at: [0, 0.03, 0.12], len: 0.21, hide: 'stock' }, magwell: { parent: 'mag', at: [0, -0.149, 0.063], w: 0.028, d: 0.038, rot: -0.29 },
    laser: { parent: 'root', at: [0, 0.027, -0.205] } };
  M.rifle.C = { sight: { parent: 'root', at: [0, 0.062, -0.14], riser: 0.014 }, muzzle: { parent: 'root', at: [0, 0.035, -0.815], r: 0.012 },
    stock: { parent: 'root', at: [0, 0.02, 0.07], len: 0.35, hide: 'stock' }, foregrip: { parent: 'root', at: [0, -0.018, -0.36] }, laser: { parent: 'root', at: [0, -0.018, -0.45] } };
  M.bullpup.C = { sight: { parent: 'root', at: [0, 0.081, -0.06], riser: 0.012 }, muzzle: { parent: 'root', at: [0, 0.045, -0.366], r: 0.011 },
    magwell: { parent: 'mag', at: [0, -0.176, -0.09], w: 0.028, d: 0.04 }, foregrip: { parent: 'root', at: [0, -0.004, -0.19] }, laser: { parent: 'root', at: [0, -0.004, -0.23] } };
  M.simplePistol.C = { sight: { parent: 'slide', at: [0, 0.056, -0.08], riser: 0 }, muzzle: { parent: 'root', at: [0, 0.028, -0.18], r: 0.012 },
    magwell: { parent: 'mag', at: [0, -0.113, 0.052], w: 0.028, d: 0.038, rot: -0.29 }, laser: { parent: 'root', at: [0, -0.038, -0.12] } };
  M.pocketShotgun.C = { sight: { parent: 'barrel', at: [0, 0.063, -0.13], riser: 0 }, laser: { parent: 'barrel', at: [0, -0.007, -0.17] } };
})();

// 2026-11-21 (Laurent): the Tactical slot (lasers and flashlights) mounts on the SIDE of the gun, not under it. These replace every gun's `laser`
// mount above (the old numbers were the rail point under the barrel). at: [x, y, z] in the gun's space; x is how far the gun's side face is from
// its middle at that point (m, measured by ray from the side over the device's length, + 1 mm), y halfway between the old rail point and the
// barrel's axis, z as before. The device's clamp sits on that face and it stands out sideways (rolled a quarter turn about the barrel).
// side: -1 = the gun's left (the face you see in first person), 1 = its right [FIXED: left, Laurent R1118].
// Pulse Cannon, Kestrel, Simple pistol, Pocket shotgun: moved back along the gun (Laurent 2026-11-21); the Pulse Cannon, Simple pistol and Pocket shotgun
// at the middle of the body's height there (top and bottom of the body by ray at that point), not low at the front [CLAUDE: how far back, by eye].
CONFIG.attachments.tacticalSide = -1;
(function () {
  var M = CONFIG.attachments.mounts, S = {
    p9: { R: { parent: 'root', at: [0.011, 0.021, -0.12] } }, // 2026-11-25: back at 0.011 (the side rod housing is gone: the swing-out cylinder's rod is under the barrel)
    whisper: { A: { parent: 'root', at: [0.017, 0.023, -0.09] } },
    muncher: { A: { parent: 'root', at: [0.021, 0.008, -0.1] } },
    carbine: { L: { parent: 'root', at: [0.022, 0.026, -0.315] } },
    bulkhead: { B: { parent: 'root', at: [0.018, 0.025, -0.42] }, D: { parent: 'root', at: [0.0265, 0.062, -0.38] }, E: { parent: 'root', at: [0.02, 0.042, -0.49] } },
    blaster: { A: { parent: 'root', at: [0.01, 0.017, -0.165] }, B: { parent: 'root', at: [0.014, 0.02, -0.16] }, C: { parent: 'root', at: [0.009, 0.013, -0.152] } },
    pulseCannon: { A: { parent: 'root', at: [0.018, 0.043, -0.365] }, B: { parent: 'root', at: [0.018, 0.044, -0.365] }, C: { parent: 'root', at: [0.024, 0.027, -0.37] } },
    smg: { A: { parent: 'root', at: [0.018, 0.032, -0.165] }, B: { parent: 'root', at: [0.018, 0.032, -0.195] }, C: { parent: 'root', at: [0.021, 0.034, -0.17] } },
    rifle: { A: { parent: 'root', at: [0.02, 0.015, -0.42] }, B: { parent: 'root', at: [0.013, 0.03, -0.5] }, C: { parent: 'root', at: [0.018, 0.009, -0.45] } },
    bullpup: { A: { parent: 'root', at: [0.023, 0.017, -0.14] }, B: { parent: 'root', at: [0.024, 0.017, -0.14] }, C: { parent: 'root', at: [0.019, 0.02, -0.23] } },
    simplePistol: { A: { parent: 'root', at: [0.015, 0.029, -0.085] }, B: { parent: 'root', at: [0.015, 0.03, -0.085] }, C: { parent: 'root', at: [0.02, 0.034, -0.095] } },
    pocketShotgun: { A: { parent: 'barrel', at: [0.014, 0.017, -0.025] }, B: { parent: 'barrel', at: [0.014, 0.01, -0.025] }, C: { parent: 'barrel', at: [0.024, 0.046, -0.135] } }
  };
  for (var id in S) for (var opt in S[id]) if (M[id] && M[id][opt]) { var m = S[id][opt]; m.side = true; M[id][opt].laser = m; }
})();

// 2026-11-21 (Laurent: "Version X except for the Arc Pistol, the Shiv, and the Crowbar"): Variation X in game (src/models/variation-x.js:
// the old look plus the Coil G level of detail, on the same pivots). Each weapon keeps its old look's mounts (same shape, same places);
// the Pirate Cutting Torch's X is the option 'XP' (it shares the Torch model). The Arc (C), Shiv (A), Crowbar (C) and Coil (G) stay.
CONFIG.weaponModels.variationX = { p9: 'R', muncher: 'A', whisper: 'A', flare: 'C', blaster: 'C', simplePistol: 'C', carbine: 'L', bulkhead: 'B',
  pulseCannon: 'C', pocketShotgun: 'C', bullpup: 'C', smg: 'C', rifle: 'C', torch: 'D', torchPirate: 'P', furnace: 'A', welder: 'C', pulse: 'B', axe: 'B', hammer: 'A' };
(function () {
  var V = CONFIG.weaponModels.views, M = CONFIG.attachments.mounts, X = CONFIG.weaponModels.variationX;
  for (var id in X) {
    if (!V[id] || V[id].option !== X[id]) continue;   // only over the look it was built on
    var key = id === 'torchPirate' ? 'XP' : 'X';
    V[id].option = key;
    if (M[id] && M[id][X[id]]) M[id][key] = M[id][X[id]];
  }
})();

// 2026-11-21 Military Carbine redesign (Laurent: two versions; src/models/carbine-mn.js, options M and N). The game keeps look X until
// he picks (CONFIG.weaponModels.views.carbine.option). Colours [CLAUDE shades]: M black with tan furniture (his picture 2's contrast in
// tan); N black-navy with bone and a little teal (picture 2's colours). Mounts measured from the models [CLAUDE]: M's magazine has look L's
// curve, so its Mag mounts are L's; the sight riser puts every optic's base at 0.108 like L; the Tactical slot sits on each left side rail.
Object.assign(CONFIG.weaponModels.colours, {
  carbBlack: 0x1e2022, // M: receiver, handguard, rail, barrel (black anodised / phosphate)
  carbTan: 0xa58c66,   // M: grip, stock, magazine, ladder cover, handstop (flat dark earth)
  carbNavy: 0x1d232c,  // N: body, front block, bands, grip, rail (black with a navy cast)
  carbBone: 0xbdb59c,  // N: upper, stock, magazine, trigger guard, back strap
  carbTeal: 0x2b9a92,  // N: selector, bolt catch, compensator ring
  carbHole: 0x0c0d0e   // both: cut-outs, slots, ports (read as holes)
});
(function () {
  var M = CONFIG.attachments.mounts.carbine;
  M.M = { sight: { parent: 'root', at: [0, 0.0752, -0.05], riser: 0.033 },
    muzzle: { parent: 'root', at: [0, 0.045, -0.6], r: 0.0125 }, stock: { parent: 'root', at: [0, 0.03, 0.05], len: 0.285, hide: 'stock' },
    magwell: { parent: 'mag', at: [0, -0.169, -0.1605], w: 0.028, d: 0.05, rot: 0.56 }, foregrip: { parent: 'root', at: [0, 0.008, -0.32] },
    laser: { parent: 'root', at: [0.031, 0.026, -0.336], side: true }, drumwell: { parent: 'mag', at: [0, 0.01, -0.105] } };
  M.N = { sight: { parent: 'root', at: [0, 0.0932, -0.06], riser: 0.015 },
    muzzle: { parent: 'root', at: [0, 0.045, -0.562], r: 0.0145 }, stock: { parent: 'root', at: [0, 0.03, 0.05], len: 0.285, hide: 'stock' },
    magwell: { parent: 'mag', at: [0, -0.1768, -0.1385], w: 0.028, d: 0.05, rot: 0.33 }, foregrip: { parent: 'root', at: [0, -0.001, -0.25] },
    laser: { parent: 'root', at: [0.031, 0.04, -0.33], side: true }, drumwell: { parent: 'mag', at: [0, 0.01, -0.105] } };
})();
CONFIG.weaponModels.colours.carbBlack2 = 0x26292c; // Carbine M: the moulded handguard, a shade off the receiver's black
CONFIG.weaponModels.budget.carbine = 3500; // 2026-11-21: Carbine M 3,392 and N 3,328 triangles (X, in game, 2,996); the main gun players build on [CLAUDE]
// 2026-11-21 Carbine P and Q (Laurent: "make it look even more like a regular AK", Q in his picture 6's colours; no wood). Same shape
// and measurements as look L, so their mounts are L's (sight on the dust cover, Tactical on the lower handguard's left side) [CLAUDE shades].
CONFIG.weaponModels.colours.carbSilver = 0xa3a6a4; // Q: dust cover and handguards (light grey cerakote, picture 6)
CONFIG.weaponModels.colours.carbSmoke = 0x2c2e31;  // Q: the magazine (smoke black polymer)
(function () { // P and Q: look L's mounts, the frame made wider and heavier (2026-11-22, Laurent): the Tactical slot on the wider lower handguard
  var M = CONFIG.attachments.mounts.carbine, L = M.L, m = {};
  for (var k in L) m[k] = L[k];
  m.laser = { parent: 'root', at: [0.026, 0.026, -0.315], side: true };
  M.P = m; M.Q = m;
})();
// 2026-11-22 (Laurent: the classic AK "doesn't feel as heavy, particularly when aiming down sights"): looks P and Q are held closer to the
// eye when aimed (0.2 m instead of 0.26), so the wider frame fills more of the view. Applies when the look is the one in game. [CLAUDE: 0.2]
CONFIG.weaponModels.aimByOption = { carbine: { P: [0, -0.096, -0.2], Q: [0, -0.096, -0.2] } };
(function () {
  var V = CONFIG.weaponModels.views, A = CONFIG.weaponModels.aimByOption;
  for (var id in A) if (V[id] && A[id][V[id].option]) V[id].aim = A[id][V[id].option];
})();

// 2026-11-22 (Laurent: "Put both Q and P in the game"; R1127 answered "Two weapons"): the Military Carbine shows look P (classic AK, black
// and tan); a second weapon, carbineQ, is the same gun (like: 'carbine': same stats, animation, recoil, reload, sound) in look Q (two-tone).
// Found as its own loot, Uncommon like the Carbine. Named MARINE CARBINE (Laurent, R1128).
// Every per-weapon table keyed 'carbine' is copied to 'carbineQ' (objects only), then the lists that name the Carbine get carbineQ too
// (attachment fits, slot weapons, loot rarity, real weapons, the test loadout). Pirates and Mercenaries keep the Carbine only.
CONFIG.weapons.carbineQ = { name: 'MARINE CARBINE', like: 'carbine', // R1128 (Laurent 2026-11-22)
  // 2026-11-28 (Laurent: "select between single fire and two bullets (instead of full auto)"): the Marine Carbine's selector switches
  // single shot and a 2-round burst (one burst per click); the Military Carbine keeps single shot and full auto. The burst's rounds
  // come at the Carbine's own rate (fireInterval 0.1); burstDelay: s after a burst before the next can start [CLAUDE]
  selectModes: ['semi', 'burst'], startSelect: 'semi', burstCount: 2, burstInterval: 0.1, burstDelay: 0.2 };
CONFIG.weaponLike.carbineQ = 'carbine'; CONFIG.weaponAnim.carbineQ = 'carbine';
(function () {
  var seen = [];
  (function walk(o) {
    if (!o || typeof o !== 'object' || Array.isArray(o) || seen.indexOf(o) >= 0) return;
    seen.push(o);
    if (o !== CONFIG.weapons && Object.prototype.hasOwnProperty.call(o, 'carbine') && o.carbineQ === undefined) o.carbineQ = o.carbine;
    for (var k in o) if (k !== 'carbineQ') walk(o[k]);
  })(CONFIG);
  function addAfter(list) { if (list && list.indexOf('carbine') >= 0 && list.indexOf('carbineQ') < 0) list.splice(list.indexOf('carbine') + 1, 0, 'carbineQ'); }
  var A = CONFIG.attachments, L = CONFIG.loot;
  addAfter(A.weapons);
  for (var it in A.items) if (Array.isArray(A.items[it].fits)) addAfter(A.items[it].fits);
  addAfter(L.weaponsByRarity.uncommon); addAfter(L.realWeapons); addAfter(CONFIG.weaponTest.loadout);
  // the views: the Carbine on P, carbineQ its own object on Q; both held closer when aimed (aimByOption)
  var V = CONFIG.weaponModels.views, q = {};
  V.carbine.option = 'P';
  for (var k in V.carbine) q[k] = V.carbine[k];
  q.option = 'Q'; V.carbineQ = q;
  CONFIG.weaponModels.aimByOption.carbineQ = CONFIG.weaponModels.aimByOption.carbine;
  ['carbine', 'carbineQ'].forEach(function (id) { var a = CONFIG.weaponModels.aimByOption[id][V[id].option]; if (a) V[id].aim = a; });
})();
// 2026-11-22 (Laurent: "test having the sights other than the longsight go further up on the weapon, removing this part [the rear sight
// leaf] and placing the GDS, Hover, and Apex"): on P and Q those three mount forward on the front trunnion where the rear sight was, and
// hide it (pivot 'rearSight'); the Longsight stays on the dust cover. Base at 0.094, clear of the upper handguard [CLAUDE: place by eye].
(function () {
  var M = CONFIG.attachments.mounts.carbine, fwd = { parent: 'root', at: [0, 0.078, -0.172], riser: 0.016, hide: 'rearSight' };
  ['P', 'Q'].forEach(function (o) { var m = {}; for (var k in M[o]) m[k] = M[o][k]; m.redDot = fwd; m.hoverdot = fwd; m.apex = fwd; M[o] = m; });
})();

// 2026-11-28 (Laurent: "an epic High Caliber weapon with this look", three reference pictures; answers the same day): the BELUGA (named the Raptor first; renamed Beluga the same day, Laurent: "Change the name for Beluga"). An Epic
// Heavy Rounds gun built on the Military Carbine ("Carbine, but stronger"): like: 'carbine' (select fire single / full auto, its animation,
// reload, magazine, sound, recoil tables), more damage per hit and a little steadier [CLAUDE numbers]. A laser sight built into its housing
// ("Built-in laser sight"): always fitted, out of the lens in the housing's front face, Y turns it on and off as a Laser Tip's; it needs no
// battery and gives no hip-recoil cut [CLAUDE]. Hand placed only ("Hand placed only"): in no random roll or shop, like the Plasma guns
// (CONFIG.loot.handPlacedOnly); in the Epic weapon list so a hand-placed one, a loot pool or a trader can still name it.
// Model: src/models/beluga.js, looks A (red bakelite) and B (brown bakelite) in the weapon viewer; C Orca in game (Laurent's pick, "Keep C"; B before); C, D, E added the same day.
// Attachments: Sight on the housing's top rail, Muzzle, Stock and Mag as the Carbine; no Tactical item (the laser is built in) and no
// Foregrip (its own front grip) [CLAUDE].
Object.assign(CONFIG.weaponModels.colours, {
  belugaBlued: 0x2b2e33,     // A: worn blued steel (picture 3)
  belugaRed: 0x7c2418,       // A: red bakelite furniture (picture 3's red, no wood)
  belugaTapeBone: 0xc8c0a8,  // A: bone-white tape on the magazine and the stock
  belugaBlack: 0x1c1d1f,     // B: blackened steel (pictures 1 and 2)
  belugaBrown: 0x5e3119,     // B: dark brown bakelite furniture (pictures 1 and 2's colour, no wood)
  belugaTapeOlive: 0x666547, // B: olive tape
  belugaButton: 0xb3201a,    // the red button on the housing
  belugaLaser: 0xff3020,     // the laser lens (glows)
  belugaStencil: 0xd8d6cf,   // stencilled words and the dial's pointer
  belugaOrcaWhite: 0xdedcd6, // C Orca (2026-11-28): white polymer furniture [CLAUDE shade]
  belugaTapeBlack: 0x1a1a1b, // C Orca: black tape
  belugaWhitePaint: 0xd6d6d0, // D all white: white painted steel [CLAUDE shade]
  belugaStencilDark: 0x2a2b2d, // D: dark stencils and pointer on the white
  belugaOrcaRed: 0x9c1f1a    // E Orca black and red: red polymer furniture [CLAUDE shade]
});
CONFIG.weaponModels.budget.beluga = 4600; // an AK under a big housing (A and B 4,490); the Carbine's 3,500, the Hydra's 5,000 [CLAUDE]
CONFIG.weapons.beluga = { name: 'BELUGA', like: 'carbine', laserBuiltIn: true,
  bodyDamage: 52, headMultiplier: 4,      // Carbine 42: 2 body hits and a bit; a head hit kills [CLAUDE]
  recoilPitch: 0.04, recoilYaw: 0.01, spreadHip: 2.3, spreadAim: 0.25, // Carbine 0.045 / 0.012 / 2.5 / 0.3: a little steadier [CLAUDE]
  falloffStart: 40, falloffEnd: 80, falloffMin: 0.8, range: 110 };     // Carbine 35 / 70 / 0.8 / 100 [CLAUDE]
CONFIG.weaponLike.beluga = 'carbine'; CONFIG.weaponAnim.beluga = 'carbine';
(function () {
  var A = CONFIG.attachments, L = CONFIG.loot, WM = CONFIG.weaponModels, V = WM.views;
  // the view: held like the Carbine; aimed from the housing's iron sights (0.152 x 0.85), a little closer to the eye like looks P and Q
  V.beluga = { model: 'BelugaModel', option: 'C', // C Orca [FIXED: Laurent 2026-11-28, "Keep C"; was B]
                scale: 0.85, hip: [0.12, -0.155, -0.24], aim: [0, -0.1292, -0.22], yaw: 0, pitch: 0 };
  // mounts (both looks share the shape): the Carbine P's magazine and stock places; the Sight on the top rail; the Muzzle at the brake's end
  var m = { sight: { parent: 'root', at: [0, 0.1485, -0.235], riser: 0 },
    muzzle: { parent: 'root', at: [0, 0.045, -0.712], r: 0.0145 }, stock: { parent: 'root', at: [0, 0.03, 0.05], len: 0.285, hide: 'stock' },
    magwell: { parent: 'mag', at: [0, -0.169, -0.1605], w: 0.028, d: 0.05, rot: 0.56 }, drumwell: { parent: 'mag', at: [0, 0.01, -0.105] } };
  A.mounts.beluga = { A: m, B: m, C: m, D: m, E: m };
  // every other per-weapon table keyed 'carbine' gets a 'beluga' copy (objects only), as the Marine Carbine's
  var seen = [];
  (function walk(o) {
    if (!o || typeof o !== 'object' || Array.isArray(o) || seen.indexOf(o) >= 0) return;
    seen.push(o);
    if (o !== CONFIG.weapons && Object.prototype.hasOwnProperty.call(o, 'carbine') && o.beluga === undefined) o.beluga = o.carbine;
    for (var k in o) if (k !== 'beluga') walk(o[k]);
  })(CONFIG);
  A.weapons.push('beluga');
  var noFit = ['foregrip']; // its own front grip
  for (var it in A.items) { var d = A.items[it]; if (Array.isArray(d.fits) && d.fits.indexOf('carbine') >= 0 && d.slot !== 'tactical' && noFit.indexOf(it) < 0 && d.fits.indexOf('beluga') < 0) d.fits.push('beluga'); }
  L.weaponsByRarity.epic.push('beluga');
  L.realWeapons.push('beluga');
  L.handPlacedOnly.push('weapon:beluga');
  CONFIG.weaponTest.loadout.push('beluga');
})();

// 2026-11-22 (Laurent): Map Rules, per-map settings for the final maps (Registree: tools/registree.html, rules/map-rules.js). Written by the
// tool's Config block; only the values changed for a map are listed, by CONFIG path. Applied when the map loads (map-loader.js).
// ?rules=draft in the game's address plays with the tool's unsaved draft in this browser instead (tests).
// 2026-11-23 (Laurent, Registree file map-rules-2026-11-23): Mangler rules off on both final maps; no Pirates on The RIG;
// on Ring Station every Pirate type at 0 except the Rogue (so Rogues only).
// 2026-11-24 (Laurent, Registree file map-rules-2026-11-24): Ring Station Astropod spawns first at 10 s, every 45 s, shrinking
// 0.1 a minute; at most 10 Pirates alive. Asclepius made final (no settings changed, plays the normal values).
CONFIG.mapRules = {
  maps: {
    'test-map': { set: { // The RIG
      'astropods.mangler.rules.enabled': false,
      'pirates.enabled': false,
      'loot.highOnly': ['upgrade:multitool'] // 2026-11-27 (Laurent): the only Rare, Epic or Prime item on the RIG; Bio drops Uncommon at most
    } },
    'ring-station': { set: { // Ring Station
      'astropods.mangler.rules.enabled': false,
      'pirates.typeWeights.rat': 0,
      'pirates.typeWeights.bandit': 0,
      'pirates.typeWeights.seeker': 0,
      'pirates.typeWeights.hunter': 0,
      'pirates.typeWeights.mercenary': 0,
      'pirates.typeWeights.raider': 0,
      'pirates.typeWeights.exMarineSquad': 0,
      'pirates.typeWeights.exMarine': 0,
      'spawn.shrinkPerMinute': 0.1,
      'spawn.baseInterval': 45,
      'spawn.firstAt': 10,
      'pirates.maxAlive': 10,
      // 2026-11-28 (Laurent: "0 Astropods and 0 Roaches, only Rogues"): no Astropod spawns and no Roaches on Ring Station
      'spawn.maxAlive': 0,
      'roaches.rules.count': 0
    } },
    // 2026-11-27 (Laurent: "ramp up the number of Pirates in the map, as much as Asclepius can hold it"). Measured in the game on
    // Asclepius: 12 Pirates alive cost about 4 ms a frame of game logic, 16 about 8 ms (the knee; Astropods and drawing need the rest).
    // So 12 at once (a Raider or Ex-Marine group counts 3), the first batch at 1:30, a batch every 2 to 3.5 minutes of 3 to 4 [CLAUDE numbers]
    asclepius: { set: { // Asclepius
      'pirates.maxAlive': 12,
      'pirates.firstSpawnAt': 90,
      'pirates.gap': [120, 210],
      'pirates.batch.size': [3, 4],
      'loot.mapPoolAdd': { common: ['key:Asclepius Elevator Key'] } // 2026-11-28 (Laurent): in every container of the Common Sectors
    } }
  }
};

// Keycards per map (2026-11-22, Laurent, R1257 to R1272; keycards-build-plan.md). Every named key and Elevator Key is a
// keycard in its map's design; the Stash Key stays the metal key (R1259). A key carries its map (it.map, the map file) and
// opens only that map's doors (plan point 3). Models: models/keycards.js, viewer tools/keycard-viewer.html, rules rules/keycards.js.
// sets: one per map. maps = map files that use the set (a file starting with one of `prefixes` too: the test copies).
//   family + look = the design (R1270): The RIG Hazard badge (rig A), Asclepius Acrylic tag (asc A), Ring Station Framed card (rig B).
//   logo: 'lysco', 'asclepius' or null (TODO_LOGO, R1266). keys: each named key's colour [CLAUDE suggestion, Laurent kept them
//   for The RIG; Asclepius deepened after R1272]. A key not listed takes the next spare colour in name order of the map's other keys.
CONFIG.keycards = {
  walletPick: 'C', // R1271: the Rubber pouch (Keycard Wallet, M3)
  // 2026-11-28 (Laurent: "Keycards should have uses, after 5 uses they are discarded"): every key but the Stash Key (metal, R1259)
  // has `uses` swipes; one swipe = one door or elevator unlocked by the player (Pirates' keys never wear). The item keeps
  // it.used (missing = 0, old saves); at `uses` it is gone from the inventory. [CLAUDE] the tile shows the uses left as a badge.
  uses: 5,
  walletScale: 2,  // 2026-11-23 (Laurent): "make it bigger in game, like 2x as big": the pouch is about 20 x 14 x 4 cm (was 10 x 7 x 2)
  sets: {
    rig: { name: 'The RIG', maps: ['test-map'], prefixes: ['rig-', 'the-rig'], logo: 'lysco', family: 'rig', look: 'A',
      keys: [{ name: 'Guard Room Key', colour: 'Hazard Yellow', hex: '#f2c200' },
             { name: 'Admin Key',      colour: 'Signal Red',    hex: '#d4302a' },
             { name: 'Office Key',     colour: 'Cobalt',        hex: '#2f6ad8' }],
      spare: [{ colour: 'Teal', hex: '#17a493' }, { colour: 'Bone White', hex: '#e6e2d6' }, { colour: 'Violet', hex: '#7b4fd2' }] },
    asclepius: { name: 'Asclepius', maps: ['asclepius'], prefixes: ['asclepius-'], logo: 'asclepius', family: 'asc', look: 'D', // R1279 (Laurent 2026-11-22): D Solid colour (was A, R1270)
     
      // R1272 (Laurent: "too pastel"): deeper, fully saturated (were #8a5cff, #36e2ee, #58f2a6, #ff5f96, #ffb43a, #a6ccff)
      keys: [{ name: 'Secret Lab Key',         colour: 'UV Violet',   hex: '#6a1cff' },
             { name: 'Asclepius Elevator Key', colour: 'Clinic Cyan', hex: '#00c8e0' }],
      spare: [{ colour: 'Green', hex: '#00d060' }, { colour: 'Magenta', hex: '#ff1a6e' }, { colour: 'Orange', hex: '#ff8a00' }, { colour: 'Electric Blue', hex: '#1f6dff' }] },
    ring: { name: 'Ring Station', maps: ['ring-station'], prefixes: ['ring-'], logo: null, family: 'rig', look: 'B',
      keys: [{ name: 'Ring Station Elevator Key', colour: 'Copper', hex: '#c4622a' }],
      spare: [{ colour: 'Forest', hex: '#2e8b45' }, { colour: 'Raspberry', hex: '#b8287e' }, { colour: 'Steel Blue', hex: '#4f6f8f' }, { colour: 'Sand', hex: '#cfae6c' }, { colour: 'Plum', hex: '#6d2f5a' }] },
    // 2026-11-22 (Laurent: "prepare the keycards for the eventual Grand Station, Prison and Battlecruiser maps based on the images I've
    // shared"). The maps are not built yet: `maps` = the file name each is expected to have [CLAUDE], change it when the map is made.
    // options = the designs offered in the viewer for Laurent's pick (Claude's suggested pairing of his five other references;
    // family + look = the first, used until he picks). No keys named yet: every key takes the spares in name order. No logos yet (TODO_LOGO).
    grand: { name: 'Grand Station', maps: ['grand-station'], prefixes: ['grand-'], logo: null, family: 'frame', look: 'B', picked: true, // R1277 (Laurent 2026-11-22): Framed acrylic B, bracket
      options: ['frame:A', 'frame:B', 'frame:C', 'flat:A', 'flat:B'], // loop 1 (2026-11-22): frame B, C and flat B added
      keys: [],
      spare: [{ colour: 'Lime', hex: '#9be32a' }, { colour: 'Tangerine', hex: '#ff6a13' }, { colour: 'Aqua', hex: '#2ad4c0' }, { colour: 'Bubblegum', hex: '#ff4fb0' }, { colour: 'Sky', hex: '#4fb6ff' }, { colour: 'Lemon', hex: '#f5e642' }] },
    prison: { name: 'Prison', maps: ['prison'], prefixes: ['prison-'], logo: null, family: 'rugged', look: 'B', picked: true, // R1278 (Laurent 2026-11-22): Rugged case B, ribbed
      options: ['rugged:A', 'rugged:B', 'rugged:C', 'flat:A', 'flat:B'], // loop 1 (2026-11-22): rugged B, C and flat B added
      keys: [],
      spare: [{ colour: 'Safety Orange', hex: '#f06c00' }, { colour: 'Warden Blue', hex: '#1d4f91' }, { colour: 'Cell Grey', hex: '#7d8288' }, { colour: 'Alarm Red', hex: '#b5121b' }, { colour: 'Mustard', hex: '#c99a06' }, { colour: 'Olive', hex: '#6b7a2a' }] },
    flagship: { name: 'Flagship', maps: ['flagship'], prefixes: ['flagship-'], // 2026-11-27 (R1590): was battlecruiser
                 logo: null, family: 'sd', look: 'A', picked: true, // R1274 (Laurent 2026-11-22): the SD-card frame
      options: ['sd:A', 'tether:A'],
      keys: [],
      spare: [{ colour: 'Command Red', hex: '#c8102e' }, { colour: 'Navy', hex: '#14284b' }, { colour: 'Gunmetal', hex: '#5a6470' }, { colour: 'Brass', hex: '#b08d3c' }, { colour: 'Signal Green', hex: '#3f9e4d' }, { colour: 'Ice White', hex: '#dfe7ee' }] }
  },
  noSet: '#8a8f94' // a key on a map with no set (the cycle 1 ship, other test maps): the old plain card
};

// Gargantuan Larva (Depot Floor 1), brief section 4 "Gargantuan Larva" (v3.72, R1704 to R1710). Model: models/gargantuan-model.js,
// viewer: tools/gargantuan-viewer.html. Coordinates are the deck's: x east, z south, y up from the deck floor (map Floor 1 sunk 14 m).
CONFIG.gargantuan = {
  look: 'B',                      // B Plated [FIXED: Laurent 2026-11-27, R1711] (A Ringed, C Petal hood kept in the viewer)
  radius: 6,                      // m, body 12 m thick [FIXED: R1704, his sketch]
  belly: 0.78,                    // lying parts: underside flattened to this (the body rests on the deck) [CLAUDE]
  tailTip: 0.12, tailLen: 0.12,   // tail tip radius (x radius) and the share of the body over which it tapers [CLAUDE]
  neck: 0.86,                     // neck radius (x radius) just behind the hood [CLAUDE]
  sides: 28,                      // ring sides (seam on the underside) [CLAUDE]
  // Centre line, tail to head, after his sketch and the stand-in boxes. The head is coiled in low, tucked against the west coil
  // with the head level (R1713, "neutral") and turned north toward the bridge, clear of its own coils (R1714), never above the walkways (14 m) [FIXED: Laurent 2026-11-27, R1712; replaces the raised head of R1704].
  path: [[5.5, 1.4, 82], [6, 4.2, 73], [8, 4.7, 63], [15, 4.7, 55.5], [25, 4.7, 52.5], [33, 4.7, 57], [35, 4.7, 66],
         [40, 4.7, 74], [49, 4.7, 76], [51.5, 4.7, 67], [50, 4.7, 58], [46, 5.4, 50], [42.5, 6.9, 44.5], [40.5, 6.9, 38]],
  looks: {
    A: { name: 'Ringed', ridge: 'groove', ridgeLen: 1.1, ridgeDepth: 0.055, ringsPerRidge: 4,
         hood: { r: 9.5, len: 4.2, shape: 'heart', amt: 0.2 }, mouth: 3.4,
         teeth: [{ n: 24, at: 1.2, len: 1.95 }, { n: 20, at: -0.4, len: 1.65 }, { n: 16, at: -2.2, len: 1.35 }] },
    B: { name: 'Plated', ridge: 'plate', ridgeLen: 2.0, ridgeDepth: 0.07, ringsPerRidge: 5,
         hood: { r: 9, len: 3.6, shape: 'round', amt: 0.05, squash: 0.66 }, mouth: 3.6, // squash: hood 9 m wide but about 6.6 m high, so it clears the deck and stays under the walkways (R1715)
         teeth: [{ n: 30, at: 1.3, len: 1.35 }, { n: 26, at: 0.2, len: 1.2 }, { n: 22, at: -1.0, len: 1.05 }, { n: 18, at: -2.3, len: 0.9 }, { n: 14, at: -3.6, len: 0.75 }] },
    C: { name: 'Petal hood', ridge: 'hose', ridgeLen: 1.5, ridgeDepth: 0.075, ringsPerRidge: 4,
         hood: { r: 9, len: 4.8, shape: 'petal', amt: 0.24, petals: 5 }, mouth: 3.2,
         teeth: [{ n: 18, at: 1.0, len: 2.4 }, { n: 15, at: -1.0, len: 1.95 }, { n: 12, at: -3.0, len: 1.5 }] }
  },
  colours: { skin: 0xa3adb5, groove: 0x56606a, hoodInner: 0x7a6672, throat: 0x1a1418, teeth: 0xd9d2c2, glow: 0x9a6cd8 },
  finish: { roughness: 0.38, metalness: 0.0, glow: 0 },   // wet sheen [FIXED: R1708]; glow = throat emissive strength, 0: no glow [FIXED: Laurent 2026-11-27, R1790, "Remove the glow from inside the Larva's mouth"; was 1.6, R1707]
  breath: { period: [6, 8], amp: 0.28, wave: 2.5 },       // s per breath (each breath picks in the range), m swell, waves along the body [FIXED: R1705]
  sway: { period: 11, yaw: 0.06, nod: 0.03, from: 0.82 }, // head sway: s, rad, rad; from = share of the body where it starts [FIXED: R1705]
  // ---- In the game (2026-11-27, Laurent: "Yes, put it in") ----
  // A map puts it in with rules.gargantuan = { floor, space } (Depot: Floor 1, the sunk 'deck'); the model sits at the space's
  // north-west corner on its floor. The 36 stand-in boxes were taken out of depot.json (before-copy levels/maps/archive/depot-before-gargantuan.json).
  deck: { w: 60, d: 85 },         // m, the deck the path is drawn on (rasterised for collision)
  collision: { cell: 2, step: 1, min: 1 }, // raised-floor boxes under the skin: cell size, tops rounded down to step, none under min m [CLAUDE]
  puff: { colour: 0x8e98a2, count: 7, size: [0.25, 0.5], speed: 0.9, life: [0.5, 0.9], alpha: 0.55, hitVol: 0.45 }, // R1709: a dull skin-coloured puff, no blood, no sparks; the muffled body-hit sound at this volume [CLAUDE]
  sound: { range: 95, vol: 0.5, rumble: { lp: 70, vol: 0.55, wobble: 0.12, wobbleHz: 0.09 },  // R1710: heard on its floor only, falls off over range m from the nearest part of the body
           breath: { bp: 260, q: 0.7, vol: 0.9, grit: 3.5 } },                                 // breath: band of noise following the swell (in on the swell, out as it settles), grit = saturator drive [CLAUDE]
  // ---- The deck's light (brief v3.73, R1784 to R1788): shown in the viewer first, three looks; numbers [CLAUDE] ----
  // fog: on the Larva deck only, pushed back from the game's 15 m (R356) so the coil reads from the bridge and the landing [FIXED: R1784]
  // floods: about 4 cold-blue floodlights high on the deck walls aimed at the coil, no shadows [FIXED: R1785]; each { at: [x, y, z] where
  // it hangs, aim: [x, y, z] what it points at (deck coordinates), angle (rad, half), intensity, range m }. The walkways keep the usual lamps (R1786).
  lighting: {
    pick: 'B',                    // B Deep blue pools [FIXED: Laurent 2026-11-27, R1789]
    // R1791 (Laurent 2026-11-27): "Make the light in the Floor 1 of depot only from the lights on the bridge and walkway, the larva is mostly
    // in the dark unless player uses its flashlight or other light sources to see": no floodlights in the game (the looks stay for the viewer);
    // the deck is lit by lamps on its railings (map rule railLamps, rules/lights.js)
    floods: false,
    fog: { colour: 0x040506, near: 15, far: 75 }, // linear: half-faded at 45 m, black past 75 m (a 3 to 45 m fog was already 64% black at the bridge's 30 m)
    looks: {
      A: { name: 'Moonlight', colour: 0xa8c4ff, penumbra: 0.5, floods: [
        { at: [0.6, 24, 48], aim: [24, 4, 58], angle: 0.5, intensity: 8, range: 60 },
        { at: [59.4, 24, 42], aim: [43, 6, 50], angle: 0.5, intensity: 8, range: 60 },
        { at: [0.6, 24, 70], aim: [22, 4, 64], angle: 0.5, intensity: 7.5, range: 60 },
        { at: [59.4, 24, 74], aim: [44, 4, 72], angle: 0.5, intensity: 7.5, range: 60 }] },
      B: { name: 'Deep blue pools', colour: 0x4f7fe8, penumbra: 0.25, floods: [
        { at: [0.6, 25, 48], aim: [26, 4, 56], angle: 0.32, intensity: 13.75, range: 60 },
        { at: [59.4, 25, 40], aim: [41, 7, 42], angle: 0.32, intensity: 13.75, range: 60 },
        { at: [0.6, 25, 72], aim: [12, 4, 66], angle: 0.32, intensity: 12.5, range: 60 },
        { at: [59.4, 25, 76], aim: [48, 4, 68], angle: 0.32, intensity: 12.5, range: 60 }] },
      C: { name: 'From above', colour: 0x90b0f0, penumbra: 0.4, floods: [
        { at: [40, 26.6, 24], aim: [40.5, 7, 40], angle: 0.42, intensity: 10.5, range: 45 },
        { at: [20, 26.6, 46], aim: [20, 4, 57], angle: 0.42, intensity: 10, range: 45 },
        { at: [50, 26.6, 56], aim: [50, 4, 64], angle: 0.42, intensity: 10, range: 45 },
        { at: [32, 26.6, 80], aim: [36, 4, 70], angle: 0.42, intensity: 10, range: 45 }] }
    },
    walkLamp: { colour: 0xfff0dc, intensity: 1.3, distance: 5.5, height: 2.3, every: 12 } // R1786: the game's usual wall lamp (CONFIG.look lamps wall), along the gallery and walkways in the viewer
  }
};

// Rain indoors (rain.js; brief v3.73, R1787: Depot Floor 1, from the ceiling under the pool's basin). Numbers [CLAUDE].
CONFIG.rain = {
  drops: 2400,                  // streaks at once over the room
  speed: [8, 11],               // m/s falling
  len: [0.45, 0.9],             // m, streak length
  drift: 0.25,                  // m/s sideways, at most
  colour: 0xb8cce0,             // the water's colour where it is lit
  base: 0.06,                   // brightness of a streak out of every beam (near black: it shows in the lights)
  lit: 0.9,                     // brightness a floodlight's beam adds
  splash: { chance: 0.5, pool: 600, life: 0.16, size: 0.09, bright: 1.4, near: 40 }, // a dot where a drop lands (within near m of you, Manhattan)
  // R1787 the rain's hiss (Sfx.rain): all noise, no tones (R309). level 1 in the rained-on space, side (share) in the other rooms of
  // that floor, off elsewhere. hiss = high band (the rain in the air), patter = a lower band with a fast noise flutter (drops landing)
  sound: { vol: 0.32, side: 0.3, fade: 0.8, hiss: { hp: 2200, lp: 7500 }, patter: { bp: 900, q: 0.8, vol: 0.7, flutter: 0.5, flutterRate: 9 }, grit: 2.2 }
};

// ---- Whipfin Shrimp (2026-11-27, Depot; whipfin-build-plan.md, Laurent R1690 to R1703, R1780 to R1783). Deep water only: idle deep
// and unseen, an eye up over the surface every 100 to 140 s, spots you 1 s after you are in its water, drags you to the bottom; only
// melee works in the water (no gun at all, R1697, R1700); two or more on you fade the screen to black in 2 s and kill you.
// Rules: rules/whipfin.js (WhipfinRules). Game: whipfins.js. Model: models/whipfin-model.js. Motion: anim/whipfin-anim.js. ----
CONFIG.whipfins = {
  on: true,
  length: 2.5,              // m nose to tail fan [FIXED: R1691]
  hp: 60,                   // three Shiv stabs [FIXED: R1698]; no armour [CLAUDE]
  look: 'L',                // L Tailed crab (Laurent 2026-11-27: "L, brown", R1800): crab shell with pits, K's jaws, pincer grabbers, one smooth tail; D to K and M stay in the viewer to compare
  spawn: { bigArea: 1000, big: 3, small: 1 }, // per deep water space at the run's start: 3 in a pool of bigArea m2 or more, else 1; never put back [FIXED: R1692; CLAUDE: the area line]
  idle: {
    under: 3.5,             // m: the shallowest it idles under the surface (unseen in the murk) [CLAUDE]
    floorGap: 0.9,          // m over the floor at the deepest [CLAUDE]
    speed: 0.5,             // m/s slow wander between idle points [CLAUDE]
    turn: 1.2,              // rad/s [CLAUDE]
    arrive: 0.8             // m: near enough an idle point to pick the next (it swims where its head points, so it cannot stop on a dot) [CLAUDE]
  },
  peek: {
    every: [100, 140],      // s between one Whipfin's peeks [FIXED: R1693]
    first: [15, 140],       // s to its first peek in a run [CLAUDE: so a raid's first minutes can show one]
    rise: 3.0,              // s up from its idle depth [CLAUDE]
    up: 0.3,                // s the eye stays over the water: a skim (2026-11-27, Laurent: "only skim the surface before immediately diving back, only exposing the Whipfin for a moment"; was 1.5 s, R1693) [FIXED: a moment; CLAUDE: 0.3 s]
    dive: 0.6,              // s: "quickly dive back" [FIXED; CLAUDE: the time]
    eyeOver: 0.1,           // m the top of the eye clears the surface [CLAUDE]
    roll: 0.6,              // rad it rolls to one side while it peeks, so only one eye is over the water [FIXED: R1693 "one of its eyes"; CLAUDE: the angle]
    hear: 10,               // m: the bubble at the surface [FIXED: R1693]
    // the rise swum head up (2026-11-27, Laurent: "a swimming animation for the peek, where it swims more vertically as it ascends"): the
    // head tips up to risePitch rad in tipUp s, levels out over the last levelAt m under the eye's peek height; the tail swims at anim.snake.hz.rise [CLAUDE]
    risePitch: 1.2, tipUp: 0.6, levelAt: 1.3,
    skim: 1.8,              // m/s it glides forward over the top (rounding over, along the surface, easing off as it dives) [CLAUDE]
    divePitch: 0.8          // rad head down at the middle of the dive (was 0.5) [CLAUDE]
  },
  spot: 1.0,                // s after you are in its water [FIXED: R1694]
  hunt: { speed: 4.0, turn: 5, grab: 1.3, circle: 2.2, openAt: 3.5 }, // m/s [FIXED: R1694]; rad/s; m to grab; m it waits at when 3 hold you already; m from you its jaws start to open, wide at grab [CLAUDE]
  // Swimming (2026-11-27, Laurent: "its head leads the motion, pointing in the direction of the displacement, and then the body follows"):
  // it always swims where its head points; the head turns toward where it is going at the turn rates above (pitch too, up to maxPitch rad),
  // and while the goal is well off its nose it slows to at least slowTurn of its speed [CLAUDE]
  swim: { maxPitch: 1.25, slowTurn: 0.3 },
  maxOn: 3,                 // at most on you [FIXED: R1699]
  drag: 2.0,                // m/s down to the bottom [FIXED: R1695 A]
  breath: 20,               // s under the water before you drown [FIXED: R1695 A]
  breathBack: 4,            // s for an empty breath to fill again at the surface [CLAUDE]
  rise: 1.5,                // m/s you float up once freed [FIXED: R1698]
  fade: { time: 2.0, back: 0.6 }, // s to black with two or more on you [FIXED: R1699]; s it clears once fewer than two hold you [CLAUDE]
  // The grab (2026-11-27, Laurent: "reuse its scythe appendages as grabbers, bending horizontally instead of vertically to grab the player
  // from both sides. if the Whipfin comes at the player from the side instead of below, it immediately pivots to have its underside point
  // towards the bottom after grabbing the player"; R1792 A: it ends hanging head up, tail down; R1793 A: no face lunge, it grabs from the
  // way it came). At the grab it shuts its grabbers on your legs over clamp s: from below (coming up at you steeper than `below` rad) it
  // is already in its hang; from the side it closes level, head at your legs, then swings head up about its head over pivot s. Held, it
  // hangs head up on the side it came from, grabbers grip m over your feet, out m from you, tilt rad off upright per slot; a second or
  // third holder keeps at least `apart` rad round you from the others. headAt: the middle of its grip as a share of the length from its
  // middle. The view: pulled to look down (lookDown rad) while it shuts and pivots; a tug every tug s (tugKick) [CLAUDE]
  hold: { clamp: 0.3, pivot: 0.35, below: 0.75, apart: 1.6, grip: 0.62, out: 0.15, tilt: [0.38, 0.6, 0.6], spread: 2.1, headAt: 0.3, // K's grip just past its short jaws' tips (J's 0.41, I's 0.39)
    lookDown: -1.05, tug: 0.75, tugKick: 0.07, floorGap: 1.7 }, // floorGap: you stop this far over the floor (its body hangs under you) [CLAUDE, loop 2]
  death: { rise: 1.6, bobs: 2, bobTime: 2.0, bobAmp: 0.12, sink: 3.0, sinkSpeed: 0.7 }, // [FIXED: R1702 bobs twice over 2 s, sinks 3 s fading]; m/s, m [CLAUDE]
  // Surface bubbles (2026-11-27, Laurent: "add little bubbles that appear at the surface of the water over each whipfin every 8 seconds"): every
  // `every` s each living Whipfin puts count little bubbles on the surface over itself (within spread m), size m across, each swelling in grow s,
  // sitting life s with a wobble, then popping in pop s; first ones at a random point of its 8 s; look only, silent [FIXED: every 8 s; CLAUDE: the rest]
  bubbles: { on: true, every: 8, count: [4, 7], spread: 0.35, size: [0.025, 0.06], grow: 0.15, life: [0.7, 1.6], pop: 0.08, stagger: 0.5,
    colour: 0x9a9fa2, opacity: 0.55, rough: 0.15,
    // the sound (2026-11-27, Laurent: "Yes, a quiet blub"): blubs a burst, ms between them, s each, volume, heard to range m; each a noise band
    // from f0 Hz rising up x (Q q) over a low knock (knock share of vol, lowpass knockF Hz); noise only (R309) [FIXED: quiet blub; CLAUDE: numbers]
    sound: { on: true, blubs: [2, 3], gap: [70, 240], dur: 0.07, vol: 0.14, range: 8, f0: [340, 520], up: 2.3, q: 6, knock: 0.45, knockF: 280 } },
  director: true,           // a threat while it hunts or holds you, not idle [FIXED: R1703]
  under: {                  // your view and ears with your eyes under the water [FIXED: R1696; CLAUDE numbers]
    colour: 0x020202,       // near black (2026-11-27, Laurent: Depot's water black under the surface, "player can't see very far underwater"; was dark blue-green 0x0d2a2c)
    fogNear: 0.2, fogFar: 4, // m (was 0.3 to 9): a Whipfin on your legs still shows, the pool past it is gone [CLAUDE]
    tint: 0.45,             // overlay strength (#underwater)
    lowpass: 500, gain: 0.65 // the ear's muffle under the water (stronger than the EVA Helmet's)
  },
  sound: {                  // gritty placeholders from the Leech and splash sets [FIXED: R1703 placeholders; Laurent picks by ear later]
    peek: 0.45, spot: 0.8, grab: 1.0, drag: 0.6, die: 0.9, range: 16
  },
  // Model (models/whipfin-model.js): built 1 m long and scaled to `length`; head toward +z. Armoured, spined, serrated claws, small hard
  // eyes [FIXED: Laurent 2026-11-27 second round, pictures sketches/depot/whipfin-refs/4 and 5]. Colours [CLAUDE after the pictures: olive and dark red; steel blue, pink and red; near black, bone and orange].
  model: {
    looks: { // 2026-11-27 second round (Laurent: "Forget about the big eyes ... should inspire fear and look like it would rip the player to shreds"); A to C retired
      D: { name: 'D Raptor', body: 0x4a4a2a, belly: 0x6b6640, accent: 0x8a1a14, dark: 0x151510, eye: 0x24231c, eyeTop: 0.074, eyeX: 0.064 },
      E: { name: 'E Sickle', body: 0x5d7085, belly: 0xc79a98, accent: 0xa01818, dark: 0x1a1418, eye: 0x1a0e0e, eyeGlow: 0x3a0000, eyeTop: 0.073, eyeX: 0.055 },
      F: { name: 'F Shredder', body: 0x14161c, belly: 0x2a2a30, accent: 0xc8501a, bone: 0xb8a888, eye: 0x220800, eyeGlow: 0xff5a10, eyeTop: 0.069, eyeX: 0.057 },
      G: { name: 'G Shredder loop 1', body: 0x1f1212, belly: 0x2e2422, accent: 0xa8421a, bone: 0xc8b8a0, boneGlow: 0.06, throat: 0x2a0606, eye: 0x220800, eyeGlow: 0xff5a10, eyeTop: 0.05, eyeX: 0.075 },
      H: { name: 'H Shredder loop 2', body: 0x4a1612, belly: 0x2c343c, mandible: 0x3a4652, accent: 0x9a2a16, bone: 0xcdbfa6, boneGlow: 0.08, throat: 0x5a0a08, throatGlow: 0.35, eye: 0x220800, eyeGlow: 0xff5a10, eyeTop: 0.045, eyeX: 0.08 },
      // I (2026-11-27, Laurent: "The whipfin should also be white/beige"): off-white armour over a beige underside, tan fin edges and fan, ivory spines and
      // grabber blades, pale teeth round the dark red-lit throat [FIXED: white and beige; CLAUDE: the shades]
      // J (2026-11-27, Laurent, picture of a huge-jawed creature: "It needs a big mouth"): I's colours; jaw: hinge z, length, half width, teeth a side,
      // tooth length, open [upper lift, lower drop] rad; grab: the grabbers' shoulder, arm and blade lengths, poses; tail plates (shares of the 1 m build) [CLAUDE]
      // K (2026-11-27, Laurent, picture sketches/depot/whipfin-refs/12: "Remove the eyes and make the face look more like this, while keeping the jaws
      // shape, but much shorter"): J's colours, body and grabbers; no eyes, so the peek's "eye" point is the crown's side (eyeTop, eyeX, eyeZ: the top of
      // its head clears the water on the skim); jaw: hinge, length 0.15 (0.375 m, J's 0.7 m), open wider; face: hooked fangs, drool colour, antennae [CLAUDE]
      // 2026-11-27 (Laurent: "Remove the dorsal spikes and the antenna's. Make the Whipfin black"): black armour, a dark grey underside and blades; the
      // teeth, fangs and drool stay pale and the mouth red-lit so the bite still reads [FIXED: black, no spines, no antennae; CLAUDE: the shades, pale teeth kept]
      K: { name: 'K Eyeless', body: 0x121212, belly: 0x1e1e1f, accent: 0x262626, bone: 0xe2d8c0, boneGlow: 0.04, spine: 0x1a1a1a, blade: 0x202022, throat: 0x5a0a08, throatGlow: 0.45, eye: 0x220800, eyeTop: 0.075, eyeX: 0.04, eyeZ: 0.07, matte: 0.92,
        // 2026-11-27 (Laurent: "flatten the head ... turn its tailfin sideways like a shark's and turn the side fins sideways, turning from the wrist. Make the
        // black more matte"): skull (half sizes, height over the origin), fins (root, yaw out from straight back, pitch), a shark's tail (lobe lengths, angles,
        // height, thickness), matte roughness above; eyeTop: the flat skull's side clears the water on the peek [FIXED: flat, shark fins, matte; CLAUDE: numbers]
        jaw: { hinge: 0.14, len: 0.15, wide: 0.085, teeth: 8, tooth: 0.036, open: [-0.45, 1.15], spines: false,
          skull: { w: 0.105, h: 0.065, l: 0.12, y: 0.015 },
          fins: { at: [0.08, -0.035, -0.01], yaw: 0.45, pitch: -0.35, roll: 1.5708 }, // back and down as before, twisted a quarter turn at the root: upright like the tail (Laurent 2026-11-27: "in the same orientation as the tail fin")
          tailFin: 'shark', shark: { up: 0.2, low: 0.12, upA: 0.75, lowA: 0.65, h: 0.026, w: 0.006 },
          face: { fang: 0.07, fangX: 0.03, drool: 0xe6dcc8, antennae: false, antSegs: 7, antSeg: 0.085, antUp: 0.6 },
          grab: { at: [0.1, -0.05, 0.1], arm: 0.17, blade: 0.2, rest: [3.0, -2.75], open: [1.1, -0.5], shut: [0.5, -1.5] },
          tail: { n: 8, seg: 0.062, w0: 0.074, w1: 0.024, h0: 0.068, h1: 0.024, at: -0.07 },
          legs: { n: 3, z0: 0.08, dz: -0.03, len: [0.15, 0.13, 0.11], x: [0.035, 0.048, 0.061], y: -0.072, r: 0.01, out: 0.06, curve: 0.12 } } },
      J: { name: 'J Big jaws', body: 0xddd5c4, belly: 0xc9b896, accent: 0xa48e6c, bone: 0xece2c8, boneGlow: 0.04, spine: 0xcdbb94, blade: 0xbfa97e, throat: 0x5a0a08, throatGlow: 0.45, eye: 0x220800, eyeGlow: 0xff5a10, eyeTop: 0.048, eyeX: 0.07, eyeZ: 0.24,
        // 2026-11-27 (Laurent: "The big jaws should also be shortened a bit"): jaws 0.28 long (0.7 m, were 0.34, 0.85 m), 9 teeth a side, grabbers a little shorter to shut just past the tips
        jaw: { hinge: 0.1, len: 0.28, wide: 0.085, teeth: 9, tooth: 0.04, open: [-0.35, 1.0],
          grab: { at: [0.1, -0.05, 0.12], arm: 0.2, blade: 0.24, rest: [3.0, -2.75], open: [1.1, -0.5], shut: [0.45, -1.2] },
          tail: { n: 8, seg: 0.062, w0: 0.074, w1: 0.024, h0: 0.068, h1: 0.024, at: -0.07 },
          // legs folded flat under the belly, ends toward the tail (Laurent 2026-11-27): pivots from z0 back by dz, lengths and x per pair, out rad, curve in rad per joint [CLAUDE]
          legs: { n: 3, z0: 0.08, dz: -0.03, len: [0.15, 0.13, 0.11], x: [0.035, 0.048, 0.061], y: -0.072, r: 0.01, out: 0.06, curve: 0.12 } } },
      // L (2026-11-27, Laurent, picture sketches/depot/whipfin-refs/14, a crab-bodied creature on a long tail: "Let's try a different variation of the Whipfin,
      // using the same types of animations and positioning rules as the previous iteration, but with this look instead. make the tail smooth, not segmented, if
      // possible"): the picture's browns, a pale mottled tail, a dark maroon fin; no glow in the mouth (T16) [FIXED: the look, a smooth tail; CLAUDE: the
      // shades and every number]. crab: shell and front plate (half sizes, centre), pits [dir x, y, z, size] on the front plate, jaw (hinge z, y, length, half
      // width, teeth a side, tooth, hooked fangs, open [upper lift, lower drop]), grab (K's poses), legs folded back (T15), tail (bones, bone length, root z and y,
      // radius profile [share of its length, half width, half height]), fin (length, height above and below the rib, tilt up), tendril (joints, joint length,
      // where on the last bone, drop, curl). M: the same shape in K's matte black (copied below the object)
      L: { name: 'L Tailed crab', body: 0x684632, plate: 0x6e4a33, belly: 0x3a222c, leg: 0x6e5038, tail: 0x8c806c, tailUnder: 0x5c5044, fin: 0x4a2422, accent: 0x4a2422,
        bone: 0xd8ccb0, boneGlow: 0.03, throat: 0x4a0806, throatGlow: 0, pit: 0x140c0a, eye: 0x220800, eyeTop: 0.1, eyeX: 0.07, eyeZ: 0.15,
        crab: { shell: { w: 0.13, h: 0.078, l: 0.16, y: 0.02, z: 0.01 }, front: { w: 0.128, h: 0.05, l: 0.11, y: 0.004, z: 0.155, tip: 0.38 }, pitRim: true,
          pits: [[-0.34, 0.62, 0.7, 0.014, 0.7, 0.3], [0.03, 0.7, 0.72, 0.016, 0.6], [0.38, 0.58, 0.7, 0.013, 0.75, -0.4], [-0.55, 0.38, 0.72, 0.011, 0.7], [-0.15, 0.4, 0.85, 0.015, 0.65, 0.2], [0.22, 0.36, 0.86, 0.014, 0.7], [0.6, 0.42, 0.62, 0.01, 0.8]], // [x, y, z dir, size, height share, turn]
          jaw: { hinge: 0.19, y: -0.05, len: 0.11, wide: 0.07, teeth: 8, tooth: 0.032, fang: 0.06, fangX: 0.026, open: [-0.3, 1.2] },
          grab: { at: [0.11, -0.04, 0.12], arm: 0.17, blade: 0.2, r: 0.02, rest: [3.0, -2.75], open: [1.1, -0.5], shut: [0.5, -1.5] },
          legs: { n: 3, z0: 0.09, dz: -0.04, len: [0.17, 0.15, 0.13], x: [0.06, 0.08, 0.1], y: -0.055, r: 0.009, out: 0.12, curve: 0.1 },
          tail: { n: 10, seg: 0.058, at: -0.06, y: -0.015, rings: 32, sides: 10, sag: 0,
            profile: [[0, 0.07, 0.06], [0.15, 0.068, 0.058], [0.45, 0.05, 0.045], [0.7, 0.026, 0.024], [0.85, 0.012, 0.012], [1, 0.008, 0.008]] },
          fin: { len: 0.2, up: 0.036, down: 0.016, tilt: 0.5 },
          tendril: { n: 4, seg: 0.025, at: -0.03, drop: 1.1, curl: 0.5 } } },
      M: { name: 'M Tailed crab, black', body: 0x121212, plate: 0x161616, belly: 0x1e1e1f, leg: 0x1a1a1a, tail: 0x1c1c1c, tailUnder: 0x121212, fin: 0x202020, accent: 0x202020,
        bone: 0xe2d8c0, boneGlow: 0.03, throat: 0x5a0a08, throatGlow: 0, pit: 0x050505, matte: 0.92, eye: 0x220800, eyeTop: 0.1, eyeX: 0.07, eyeZ: 0.15 },
      I: { name: 'I White grabbers', body: 0xddd5c4, belly: 0xc9b896, accent: 0xa48e6c, bone: 0xece2c8, boneGlow: 0.04, spine: 0xcdbb94, blade: 0xbfa97e, throat: 0x5a0a08, throatGlow: 0.35, eye: 0x220800, eyeGlow: 0xff5a10, eyeTop: 0.045, eyeX: 0.08 }
    },
    eye: 0.03,              // fallback for eyeTop only (the second-round looks set eyeTop per look; small hard eyes)
    // eyeTop (per look): the top of the eyes over the origin, as a share of the length (the peek puts it C.peek.eyeOver over the water)
    roughness: 0.4
  },
  anim: { swim: 1.6, hunt: 3.6, amp: 0.22, whip: 1.1, strike: 1.4, // tail beats per s idle and hunting, rad per segment, whip sway, claw snaps (I: squeezes) per s while it holds you [CLAUDE]
    grab: { squeeze: 0.14 }, // I, J: rad the grabbers' blades dig in on each squeeze [CLAUDE]
    // J's jaws: open share idle and hunting far off (hunt opens wider as it nears you, hunt.openAt), how far into the grab they stay wide
    // before they shut with the grabbers (share of hold.clamp), the gnash while it holds you (share, per s) [CLAUDE]
    jaws: { idle: 0.04, hunt: 0.15, shutFrom: 0.3, gnash: 0.14, gnashRate: 1.8, dead: 0.45 },
    // I to K's grabbers (2026-11-27, Laurent: "When it dies and when it swims fast, unless it's lunging, the whipfin's grabbers are retracted"):
    // folded while it hunts until the lunge (the last hunt.openAt m, as the jaws open; open by the grab distance) and folded when dead [FIXED]
    grabbers: { dead: 0 },
    // J's swim (Laurent: "the body follows, undulating as it swims and snakes and curls to follow the head's lead"): each tail plate takes
    // the heading the head had when it was where that plate is now (follow the leader: its distance back / speed, speed at least
    // followMin m/s), at most maxBend rad off the plate before it; a side-to-side wave runs down the tail on top (amp rad at the tip, hz
    // idle, hunting and holding you, holdAmp x while it holds you, wave rad between plates); the head sways back a share headSway [CLAUDE]
    snake: { maxBend: 0.45, followMin: 0.8, amp: 0.16, hz: { idle: 0.8, rise: 1.6, hunt: 2.0, hold: 2.6, dead: 0.25 }, riseAmp: 1.25, holdAmp: 1.5, wave: 0.7, headSway: 0.25, rise: 0.25 } }
};
CONFIG.whipfins.model.looks.M.crab = CONFIG.whipfins.model.looks.L.crab; // M: L's shape in K's matte black (2026-11-27)
CONFIG.death.causes.drowned = 'DROWNED';          // [FIXED: R1783]
CONFIG.death.causes.draggedUnder = 'DRAGGED UNDER'; // [FIXED: R1783]

// Stalkers (2026-11-27, Moondocks; AstropodDesign round 1, viewer only, not in the game). Laurent: "Stalkers look like huge predatory
// earwigs ... spawn in threes and prowl the station, quickly burrowing into walls an into adjacent rooms ... a howl ... When shot or hurt,
// they make a high pitched howl ... enraged ... Light ... it retreats unless it is enraged." Picture sketches/moondocks/stalker-refs/1.
// Three looks to pick (A Forceps, B Tusker, C Scissorhead). Size, speeds and the attack are open (R1795 to R1797): placeholders here.
CONFIG.stalkers = {
  look: 'E',               // the picked look (Laurent 2026-11-27: "Scissorhead for sure", R1795; then "Tusker + Scissorhead is my pick")
  palette: 'dark brown',   // the fallback colour set (a key of model.palettes) when the pool is empty
  // 2026-11-27 (Laurent: "I love all four two tones, could the Stalkers randomly spawn with one or another of the variations?"): each Stalker draws one
  // of these at random when it is made (StalkerModel.make(look) or make(look, { palette: 'random', rng })); a pack of three may share one [FIXED: R1799,
  // the four two-tones at random; each Stalker its own, not per pack (Laurent 2026-11-27: "Each its own")]
  palettePool: ['termite', 'dark head', 'rust head', 'black head'],
  length: 2.6,             // m nose to tail tip [FIXED: R1796, Laurent 2026-11-27: "as big as in the viewer"]
  model: {
    // Built 1 m long (head +z, back +y, feet on y 0) and scaled to length. Per look: colours; hipY (body height); thorax (z from, z to,
    // half width, half height); head (pivot z, y, length, half width, half height, drop rad); weapon parts; abdomen (n plates, plate
    // length, half widths and heights front to back, curl rad per joint); forceps; legs (hip x, z; foot x, z; femur, tibia; r) [CLAUDE]
    looks: {
      // A Forceps: a long low earwig, its tail carried up over its back like a scorpion's, the huge forceps hanging over its head
      A: { name: 'A Forceps', shell: 0x2b1b12, belly: 0x3a2418, flesh: 0x4a0f0c, weapon: 0x12161e, teeth: 0xd8ccb0, eye: 0x1a0800, rough: 0.55,
        hipY: 0.12, thorax: [0.0, 0.25, 0.095, 0.06], head: [0.255, 0.02, 0.1, 0.07, 0.045, 0.2],
        mand: { len: 0.08, r: 0.014, x: 0.035, curve: 0.55, rest: 0.25, open: 0.9 },
        eyes: { n: 1, r: 0.008, x: 0.04, z: 0.06, y: 0.025 },
        abd: { n: 7, seg: 0.06, w: [0.095, 0.06], h: [0.05, 0.04], curl: [0.28, 0.42, 0.46, 0.46, 0.42, 0.34, 0.2] },
        forceps: { len: 0.27, r: 0.03, x: 0.045, curve: 0.62, rest: 0.42, open: 0.95, teeth: 6, out: -0.15 },
        elytra: true,
        legs: { r: 0.016, L1: 0.16, L2: 0.2, hips: [[0.05, 0.2], [0.055, 0.12], [0.05, 0.04]], feet: [[0.23, 0.36], [0.27, 0.13], [0.25, -0.12]] } },
      // B Tusker: from the picture; a hunched spined dome, the head hung low under it, pale sickle tusks, long blade legs, a raised
      // ribbed abdomen with short dark forceps standing up
      B: { name: 'B Tusker', shell: 0x3a2a1c, head: 0x2a312d, belly: 0x2e2018, flesh: 0x5a1410, weapon: 0xd6c09a, horn: 0x10151c, teeth: 0x1a1010, eye: 0xb84818, rough: 0.5,
        hipY: 0.16, thorax: [-0.07, 0.22, 0.13, 0.13], head: [0.2, -0.02, 0.13, 0.065, 0.045, 0.5],
        mand: { len: 0.21, r: 0.022, x: 0.055, curve: 0.42, rest: 0.42, open: 0.85, down: 0.08, hook: 0.8 }, // 2026-11-27 (Laurent: "raise the mandibles/tusks so that they are not below the ground when it moves"): down 0.3 to 0.08, hook 0.72 to 0.8; the floor guard in the anim does the rest
        eyes: { n: 2, r: 0.007, x: 0.052, z: 0.05, y: 0.022 },
        spines: { n: 6, len: [0.04, 0.085], col: 0x4a3a28 },
        abd: { n: 4, seg: 0.07, w: [0.115, 0.07], h: [0.1, 0.06], curl: [0.22, 0.08, -0.05, -0.12], at: -0.07 },
        forceps: { len: 0.14, r: 0.022, x: 0.035, curve: 0.5, rest: 0.3, open: 0.75, teeth: 0, out: 0.85 },
        legs: { r: 0.017, L1: 0.21, L2: 0.27, hips: [[0.07, 0.15], [0.08, 0.07], [0.07, -0.02]], feet: [[0.25, 0.38], [0.33, 0.1], [0.3, -0.2]], front: 1.12 } },
      // C Scissorhead: flat, wide and eyeless, built to slide into a wall; the head is only a pair of forceps-jaws round a throat of
      // needle teeth; smaller forceps at the back too, so either end could be the one coming; shovel forelegs for digging
      // 2026-11-27 (Laurent: "Change Scissorhead to be brown, taller, and a neck segment"): brown shell, darker brown jaws, pale teeth; hipY 0.085 to
      // 0.15, a deeper body, longer legs; neck: length, half width, half height, rest pitch (rad, - = up) between the thorax and the head [FIXED: brown,
      // taller, a neck; CLAUDE: the numbers and shades]. Round 1 kept in history/stalker-model-round1-2026-11-27.js
      // 2026-11-27 (Laurent: "loop on it twice to polish its visual, mainly reworking its legs, replacing the red textures on its body, and removing the
      // drool"): membrane = the soft body showing between the plates (was the red flesh; the mouth ring keeps flesh); legs style 'jointed' (coxa, armoured
      // femur with a spine ridge, knee cap, spined shin, hooked foot claws; mole-cricket digging paws in front) [FIXED: legs reworked, no red on the body,
      // no drool; CLAUDE: the shapes and shades]
      C: { name: 'C Scissorhead', shell: 0x3e2a1a, belly: 0x2a1c12, flesh: 0x5a0c0a, membrane: 0x1e140c, joint: 0x17100a, weapon: 0x22150c, teeth: 0xe2d8c0, eye: 0x000000, rough: 0.62,
        // 2026-11-27 round 4 (Laurent: "it doesn't have an imposing pose ... more arched forward and hunched back like the inspiration images ... a bit
        // more on the thick side, all the while keeping a rounded shape", his sketch stalker-refs/2): hump = half heights of the four back plates, front
        // to back (highest just behind the neck); the neck drops forward and down (pitch +), the head levels the jaws (head pitch -); a thick abdomen
        // sloping down to small upturned forceps; legs braced under the mass, front feet forward under the head [FIXED: hunched, arched, thick, rounded;
        // CLAUDE: the numbers]. Round 3 in history/stalker-model-round3-2026-11-27.js
        hipY: 0.2, thorax: [-0.08, 0.2, 0.15, 0.15], hump: [0.2, 0.19, 0.16, 0.12], head: [0.19, 0.08, 0.08, 0.075, 0.042, -0.72],
        neck: { len: 0.115, w: 0.06, h: 0.056, pitch: 0.92 },
        mand: { len: 0.17, r: 0.021, x: 0.05, curve: 0.4, rest: 0.12, open: 1.0, teeth: 7, flat: true },
        eyes: null, throat: { teeth: 10, r: 0.032, drool: null },
        abd: { n: 5, seg: 0.072, w: [0.14, 0.06], h: [0.13, 0.05], curl: [-0.32, -0.12, 0.0, 0.12, 0.26], at: -0.02, y: 0.05 },
        forceps: { len: 0.11, r: 0.016, x: 0.03, curve: 0.42, rest: 0.15, open: 0.7, teeth: 3, out: 0.55 },
        legs: { r: 0.022, L1: 0.13, L2: 0.17, hips: [[0.1, 0.16], [0.11, 0.065], [0.1, -0.03]], feet: [[0.15, 0.32], [0.17, 0.06], [0.16, -0.2]], shovel: true, style: 'jointed' } }
    }
  },
  // Motion, procedural (src/anim/stalker-anim.js). Speeds are viewer placeholders: the real ones are rules, open (R1796) [CLAUDE]
  anim: {
    speed: { prowl: 1.3, hunt: 6.0, enraged: 7.5, retreat: 2.2 },  // m/s in the viewer only
    stride: { prowl: 0.26, hunt: 0.4, retreat: 0.24 },             // share of the body length per step cycle
    stance: { prowl: 0.72, hunt: 0.5, retreat: 0.62 },             // share of the cycle each foot is down (prowl: a wave, back to front; hunt: tripod)
    lift: 0.07,              // share of the length a foot rises
    bob: 0.012,              // body dip per footfall (heavy, T2)
    prowlPause: [2.6, 1.8],  // s walking, s frozen while it listens (the prowl: stillness, then a burst)
    scan: { hold: [0.5, 1.8], snap: 14, range: 0.7 },             // head scan while still: s between snaps, snap rate, rad either side
    chatter: { every: 2.3, burst: 0.35, hz: 17, amp: 0.12 },     // mandible bursts while still
    shiver: { every: 1.7, burst: 0.22, hz: 22, amp: 0.08 },      // one leg shivers now and then
    breathe: { hz: 0.45, amp: 0.05 },                            // plates rise and fall
    howl: { time: 2.2, rear: 0.5, shudder: 9, flare: 0.35 },     // s, rad the front rises, Hz, rad the plates lift
    hurt: { time: 1.6, flinch: 0.18, shudder: 16 },              // the hurt howl: shorter, higher, a flinch first
    enraged: { flare: 0.3, chatter: 22, twitch: 1.6 },           // plates stay up, mandibles chatter, twitches x
    burrow: { approach: 1.6, dig: 1.5, gone: 1.0 },              // s
    emerge: { out: 1.4, settle: 0.8, wait: 1.0 },
    attack: { windup: 0.45, strike: 0.16, hold: 0.35, back: 0.6, lunge: 0.6 }, // s, m. The bite with the pincers (the jaws) [FIXED: R1797]; once biting, light does not make it retreat [FIXED: R1797]; the timings and reach are placeholders until the rules [CLAUDE]
    dead: { roll: 0.9, curl: 1.2, twitchAt: 2.2 },
    floor: 0.012,            // share of the length every mouth part's tip stays over the floor: the head lifts (Laurent 2026-11-27, Tusker's tusks)
    neck: 0.45               // share of the head's turn and nod the neck takes (C) [CLAUDE]
  }
};
// 2026-11-27 (Laurent: "Tusker + Scissorhead is my pick, let's try variations of colour, let's try red-brown, darker brown, gray, and black"): colour sets laid
// over look E. shell = the plates, headCol = the head, belly, flesh = the soft parts under the dome (no red on the body, T24), membrane = the neck
// core, weapon = the jaws, mouth = the ring of teeth (red kept), spur = the leg spurs, horn = the tail forceps, spine = the dome spines [FIXED: the four
// colours named; CLAUDE: the shades]
CONFIG.stalkers.model.palettes = {
  'dark brown':  { shell: 0x2a1c12, headCol: 0x241910, belly: 0x1a120c, flesh: 0x140d08, membrane: 0x140d08, weapon: 0x140c06, mouth: 0x5a0c0a, spur: 0xc4ac88, horn: 0x0e0a08, spines: { n: 6, len: [0.04, 0.085], col: 0x1c130c }, rough: 0.55 },
  // 2026-11-27 (Laurent: "try two-tone colour palettes, with perhaps a gradient colour in the segment between head and body, like a termite", termite
  // pictures stalker-refs/4 to 6): front = the head (glossy), back = the dome, the legs and the first abdomen plate, tail = the last abdomen plate (the
  // abdomen grades back to tail); the neck's two plates step from front to back. Jaws stay darkest (weapon), the mouth ring red, no red on the body
  // [FIXED: two tones, a gradient between head and body; CLAUDE: the pairs and shades; loop 2 darkened termite's and black head's body a step]. The others retired: history/stalker-palettes-round6-2026-11-27.js
  'termite':        { front: 0x6a2a12, back: 0x74502e, tail: 0xae966e, headCol: 0x6a2a12, belly: 0x5a4430, flesh: 0x2a1a10, membrane: 0x3a2414, weapon: 0x120c08, mouth: 0x5a0c0a, spur: 0xd8c4a0, horn: 0x2a160c, spines: { n: 6, len: [0.04, 0.085], col: 0x6a4a2c }, rough: 0.55 },
  'dark head':      { front: 0x1e140c, back: 0x5c4630, tail: 0x9a8262, headCol: 0x1e140c, belly: 0x3a2c1e, flesh: 0x1a120a, membrane: 0x2a1e12, weapon: 0x0e0a06, mouth: 0x5a0c0a, spur: 0xc8b48e, horn: 0x140e08, spines: { n: 6, len: [0.04, 0.085], col: 0x3c2c1c }, rough: 0.55 },
  'rust head':      { front: 0x5a1e10, back: 0x2a1c12, tail: 0x4a3626, headCol: 0x5a1e10, belly: 0x1a120c, flesh: 0x140d08, membrane: 0x24140c, weapon: 0x120a06, mouth: 0x5a0c0a, spur: 0xc4ac88, horn: 0x0e0a08, spines: { n: 6, len: [0.04, 0.085], col: 0x1c130c }, rough: 0.55 },
  'black head':     { front: 0x121110, back: 0x645440, tail: 0x92826a, headCol: 0x121110, belly: 0x4a3e30, flesh: 0x1e1812, membrane: 0x2c2218, weapon: 0x0a0908, mouth: 0x5a0c0a, spur: 0xc8bca4, horn: 0x121110, spines: { n: 6, len: [0.04, 0.085], col: 0x4a3e2e }, rough: 0.55 }
};
// 2026-11-27 (Laurent: "Let's just try the scissorhead's head on the other two models, the tusker and the forceps"): D = A's body with C's head, E = B's
// body with C's head (eyeless forceps-jaws, ring of teeth, a neck, no drool). Each keeps its body's colours; the jaws and teeth are C's; the soft neck core
// is a dark membrane (no red on the neck, T24). head and neck placed for each body: D's neck reaches forward off the low thorax, E's drops from under the
// dome [CLAUDE: placement and the neck angles]
(function () {
  var L = CONFIG.stalkers.model.looks, C = L.C;
  function head(o) { return Object.assign({ headStyle: 'C', weapon: C.weapon, teeth: C.teeth, eye: C.eye, eyes: null, mand: Object.assign({}, C.mand), throat: Object.assign({}, C.throat) }, o); }
  L.D = Object.assign({}, L.A, head({ name: 'D Forceps + Scissorhead', body: 'A', membrane: 0x24150e, head: [0.245, 0.03, 0.08, 0.075, 0.042, -0.05], neck: { len: 0.1, w: 0.052, h: 0.046, pitch: 0.2 } }));
  L.E = Object.assign({}, L.B, head({ name: 'E Tusker + Scissorhead', body: 'B', membrane: 0x2a1a12, spur: L.B.weapon, abd: Object.assign({}, L.B.abd, { at: -0.025 }), // 2026-11-27 (Laurent: "fix the gap here between the fourth and fifth segment"): the abdomen 0.045 forward, its first plate under the dome's last [CLAUDE: the amount]
    head: [0.2, 0.0, 0.08, 0.075, 0.042, -0.5], neck: { len: 0.11, w: 0.058, h: 0.054, pitch: 0.62 } }));
})();
