// Main loop and game states: menu → playing ⇄ paused → extracted → menu.
(function () {
  var renderer, scene, camera, solids = [], shotBoxes = [], lintelBoxes = [], spacesById;
  var ledgeLines = null, ledgeOn = false, ledgeT = 0, fallDebug = false, floorSeen = null; // v1.67 debug: grabbable edges, fall toasts
  var circle = null; // 2026-11-30 The Circle: the match while one runs (circleStart; rules/circle.js), else null
  var state = 'menu', padTarget = '', debugOpen = false, noLock = false, god = false, noSpawn = false, ring = null, deadT = 0, hurtFlash = 0, fireFlash = 0, shockFlash = 0, lastRun = null, biteFlash = 0, biteKicks = []; // biteFlash / biteKicks: Feedback Round 01 #5 (R324)
  var biteChunks = []; // 2026-11-16: bite damage waiting to land with the hits of its bite sound: { t: s left, dmg, pod }
  var player = Player.create();
  var run = newRun();
  function newInv() { var g = InvRules.create(CONFIG.inventory.cols, CONFIG.inventory.rows); g.quick = CONFIG.inventory.quick.keys.map(function () { return null; }); return g; } // 2026-11-16: with its quick slots
  var inv = newInv(), invOpen = false, openBox = null;
  var quickSel = -1; // 2026-11-16: the quick slot the D-pad last stepped to
  var armour = null; // 2026-11-16 (R410 to R416): the armour in the ARMOUR slot (kind 'loot', cat 'armour'; it.armour = health 0..1), null = none
  var gear = null; // 2026-11-16 (R369): the flashlight in the equipment slot (a grid item, kind 'loot', cat 'light'), null = none
  // 2026-11-21 (helmets-build-plan.md): helmets and the Welder Mask, kind 'loot', cat 'helmet'. 2026-11-26 (Laurent): one HEADGEAR
  // slot. `helmet` is what is worn there: a helmet (with its mask on it, helmet.mask, R1530) or a mask alone (R1531). The head light
  // (gear) sits on it: HelmetRules.coverOf().mount. A piece taken off carries its light (it.headLight) and its mask.
  var helmet = null;
  var held = null; // Round 49 step 3: the item in your hand (not in the grid): { item, x, y, rot } = where it came from in the grid
  var hubStash = null; // HUB H3 (2026-11-20): the save's stash grid while the HUB Stash tab is open (state 'hub'), else null
  function invLive() { return state === 'playing' || state === 'hub' || state === 'walk'; } // HUB H3: equipment, weapon, bag, attachment and quick slots work in the HUB stash too
  // HUB H3: what used to fall at your feet goes into the stash in the HUB (the loadout screen has no floor)
  function dropAt(it, x, z) {
    if ((state === 'hub' || state === 'walk') && !hubStash && Save.current()) hubStash = Save.current().stash; // walkable HUB: a dropped item goes to the stash
    if ((state === 'hub' || state === 'walk') && hubStash) { if (!InvRules.autoAdd(hubStash, it, CONFIG.loot.stackLimit) && !InvRules.autoAdd(inv, it, CONFIG.loot.stackLimit)) { console.warn('HUB: no room anywhere for', it); UI.toast('NO ROOM IN THE STASH'); } return; }
    Loot.drop(it, x === undefined ? player.x : x, z === undefined ? player.z : z);
  }

  // 2026-11-29 (Laurent: "things set on the ground sometimes become invisible when put on top of props", and on raised floors):
  // where an item set down at (x, z) rests. near: the height it comes down from (your feet, where a throw landed); a raised floor
  // above it does not count (LevelGraph.standBelow), else the highest one (standAt). On that floor, the top of the highest prop or
  // container over the point up to CONFIG.loot.dropOnTopMax m tall. null: the point is inside a taller
  // piece (no place to set it); Loot.drop then keeps the floor as before
  function restAt(x, z, near) {
    if (!LEVEL) return null;
    var g = near == null ? LevelGraph.standAt(LEVEL, x, z) : LevelGraph.standBelow(LEVEL, x, z, near), top = g;
    var lim = g + (CONFIG.loot.dropOnTopMax || 1.3);
    for (var i = 0; i < solids.length; i++) {
      var s = solids[i];
      if (s.active === false || s.hole || s.raised || s.edge || s.rail || s.bars || s.lintel || s.mat === 'wall' || typeof s.top !== 'number') continue;
      if (x < s.minX || x > s.maxX || z < s.minZ || z > s.maxZ) continue;
      if (typeof s.base === 'number' && s.base < g - 0.05) continue; // a piece on a lower floor (under a walkway)
      if (s.top <= g + 0.01) continue;
      if (s.top > lim) return null;
      if (s.top > top) top = s.top;
    }
    return top;
  }

  // 2026-11-13: the Cutting Torch, or a weapon that copies it (the Pirate Cutting Torch), cuts Disabled doors
  function isTorch(id) { return id === 'torch' || CONFIG.weaponLike[id] === 'torch'; }
  // 2026-11-20: the Torch in hand has `cost` Fuel loaded and isn't reloading (as a lock cut needs, R21)
  function torchFuelOk(cost) { var w = Weapons.state(); return !!w && w.reloading <= 0 && w.mag >= cost; }
  // 2026-11-17: the Crowbar is in hand (not holding an item with G, not thrown) and can pry
  function isCrowbar() { return Weapons.current() === 'crowbar' && !held && !Weapons.thrownCurrent() && !Weapons.holstered(); }
  // The heave of the bar while prying, 0..1, from the seconds pried: the claw goes in first, then each grindEvery s the bar
  // strains to the side (70% of the cycle) and snaps back (CONFIG.doors.pry)
  function pryHeave(el) {
    var PR = CONFIG.doors.pry, u = (el / PR.grindEvery) % 1, sm = function (x) { x = Math.max(0, Math.min(1, x)); return x * x * (3 - 2 * x); };
    return u < 0.7 ? sm(u / 0.7) : 1 - sm((u - 0.7) / 0.3);
  }
  function newRun() { return { time: 0, kills: 0, items: 0, hold: 0, ammoFound: 0, damageTaken: 0, cut: 0, cutDoor: null, cutNoiseT: 0, keyDoor: null, keyT: 0, locked: [], medsUsed: 0, searched: 0, boxHold: 0, boxHoldBox: null, killsBy: {}, questKills: {} }; } // killsBy: HUB H3, kills by type for the XP; questKills (2026-11-26): kills only quests read ('pirate:rogue', 'astropod:fire')
  // HUB H3: one kill of this type (astropod, pirate, boss, centipede, leech, roach, hatchling, moth, egg). R999 (Laurent 2026-11-20):
  // the Kills count takes every type of enemy (Pirates and Moths were left out before); the end screens list them by type
  function kill(kind, n) { n = n || 1; if (n <= 0) return; run.kills += n; run.killsBy[kind] = (run.killsBy[kind] || 0) + n; }
  // 2026-11-26 (Laurent's next quests): kills that only quest goals read, kept apart so XP and the CHARACTER record are unchanged.
  // A Pirate's kill also counts as 'pirate:<type>' (Raider Pledge: Rogues, R1552); an Astropod's as 'astropod:fire' when the hit that
  // killed it came from a Fire weapon (R1543: its flame, the fire patch it left or its flare; not a Fuel Can spill, a grenade or map fire).
  function questKill(key) { if (key) run.questKills[key] = (run.questKills[key] || 0) + 1; }
  // 2026-11-26: the weapon a hit came from, by id. The gun in hand is a copy (CombatRules.weaponDef, attachments, ammo kinds) that
  // keeps the weapon's id, so it never equals CONFIG.weapons[id] itself: matching the object (as before) missed every Fire weapon kill.
  function weaponIdOf(src) {
    if (!src) return ''; if (src.fromWeapon) return weaponIdOf(src.fromWeapon); // a flare's or a spit's fire patch: the weapon that made it
    if (src.id && CONFIG.weapons[src.id]) return src.id;
    for (var id in CONFIG.weapons) if (CONFIG.weapons[id] === src) return id;
    return '';
  }
  function fireWeapon(src) { var id = weaponIdOf(src); return !!id && ((CONFIG.hub.quests && CONFIG.hub.quests.fireWeapons) || []).indexOf(id) >= 0; }
  // 2026-11-26 (Weapon Maketh' Man): every Astropod, Mangler and Pirate kill by a weapon also counts as '<kind>@<weapon id>' ('pirate@carbineQ')
  function byWeapon(kind, src) { var id = weaponIdOf(src); if (id) questKill(kind + '@' + id); }
  function podKill(pod, src) { var k = pod.mangler ? 'mangler' : 'astropod'; kill(k); if (fireWeapon(src)) questKill(k + ':fire'); byWeapon(k, src); }
  function pirateKill(p, src) { kill('pirate'); questKill('pirate:' + (p && p.type)); byWeapon('pirate', src); }
  var last = performance.now(), fps = 60, fpsAcc = 0, fpsN = 0;

  // 2026-11-24 performance: creature models built and placed after the run start's warm-up (Astropods of each skin band and the
  // Mangler form, Moths placed on the first frame, Centipedes) built their shaders mid-play: when the first one showed, or when the
  // flashlight first lit it (100 to 570 ms frames in the test browser). Each module's warmProbes(on, at) puts one of each in the
  // scene 30 m under the player for the warm-up only. CONFIG.look.warmCreatures (false: none; CONFIG.astropods.warmProbes: Astropods only)
  var shadowWarm = false; // set by startRun: render() builds the play setup's shadow shaders on the run's first frame
  function creatureProbes(on) {
    var at = { x: player.x, y: -30, z: player.z }, n = {};
    if (on && CONFIG.look.warmCreatures === false) return n;
    [['astropods', window.Astropods], ['moths', window.Moths], ['centipedes', window.Centipedes], ['roaches', window.Roaches], ['gore', window.GoreBurst]].forEach(function (e) {
      if (e[1] && e[1].warmProbes) n[e[0]] = e[1].warmProbes(on, at);
    });
    return n;
  }
  // The game view's pixels per screen point: the screen's own ratio, at most the PIXEL RATIO CAP (pause screen; 1.5 by default)
  // 2026-11-25 (Laurent, accessibility): FIELD OF VIEW (degrees, pause screen; default = CONFIG.aim.fov) and BRIGHTNESS (a multiplier on the 3D view's pixels)
  function baseFov() { return (typeof Settings !== 'undefined' && Settings.get('fov')) || CONFIG.aim.fov; }
  // 2026-11-28 (Laurent): ADS FIELD OF VIEW, the aimed view in degrees (pause screen; default = CONFIG.aim.aimFov), never wider than the normal view
  function adsFov() { return Math.min(baseFov(), (typeof Settings !== 'undefined' && Settings.get('adsFov')) || CONFIG.aim.aimFov); }
  function applyBrightness() {
    if (!renderer) return; var v = (typeof Settings !== 'undefined' && Settings.get('brightness')) || 1;
    renderer.domElement.style.filter = Math.abs(v - 1) < 0.005 ? '' : 'brightness(' + v + ')';
  }
  function applyPixelRatio() {
    var cap = (typeof Settings !== 'undefined' && Settings.get('pixelCap')) || 1.5, pr = Math.min(window.devicePixelRatio || 1, cap);
    if (renderer && Math.abs(renderer.getPixelRatio() - pr) > 1e-6) renderer.setPixelRatio(pr);
  }
  function init() {
    var P = CONFIG.palette;
    renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
    applyPixelRatio(); // 2026-11-24: the pause screen's PIXEL RATIO CAP (Settings pixelCap, default 1.5 as before)
    if (typeof Settings !== 'undefined' && Settings.on) Settings.on('pixelCap', applyPixelRatio);
    if (typeof Settings !== 'undefined' && Settings.on) Settings.on('brightness', applyBrightness);
    if (typeof Settings !== 'undefined' && Settings.on) Settings.on('ambient', function (v) { Sfx.setHum(v); }); // 2026-11-26 (Laurent): AMBIENT HUM
    renderer.setSize(window.innerWidth, window.innerHeight);
    renderer.setClearColor(P.background);
    document.getElementById('view').appendChild(renderer.domElement);
    applyBrightness();

    scene = new THREE.Scene();
    if (!Look.enabled()) { // grey-box look; the textured look sets its own fog and base light (Look.init)
      scene.fog = new THREE.Fog(P.fog, P.fogNear, P.fogFar);
      scene.add(new THREE.AmbientLight(P.ambient, 0.9));
      scene.add(new THREE.HemisphereLight(0x8a9aa0, 0x2a2520, 0.35));
    }

    camera = new THREE.PerspectiveCamera(75, window.innerWidth / window.innerHeight, 0.05, 120);
    camera.rotation.order = 'YXZ';
    scene.add(camera); // the weapon viewmodel hangs off the camera

    // Container types, step 2: the test containers (CONFIG.loot.sampleContainers or ?containers), then each Pirate Stash spot rolls to exist (15 to 20% stay)
    if (CONFIG.loot.sampleContainers || /[?&]containers/.test(location.search)) LEVEL.containers = LEVEL.containers.concat(LEVEL.sampleContainers);
    LEVEL.stashSpots = LEVEL.containers.filter(function (d) { return d.type === 'stash'; }); // 2026-11-20: every spot, kept or not (the Rogue checks them, R912)
    LEVEL.containers = LootRules.chooseContainers(CONFIG.loot, LEVEL.containers, Math.random);
    // 2026-11-23 (HUB picture 13): the HUB's own skins must be in place before the rooms are built (the rest of hubWalk.look is laid on below)
    if (LEVEL.hub && CONFIG.hubWalk && CONFIG.hubWalk.look && CONFIG.hubWalk.look.sectorSkins) Object.assign(CONFIG.look.sectorSkins.sectors, CONFIG.hubWalk.look.sectorSkins.sectors);
    var built = buildWorld();
    solids = built.solids;
    shotBoxes = built.shotBoxes;
    lintelBoxes = built.lintels || []; // 2026-11-28: the wall over each doorway, for the player's movement only (walkNear)
    addShaftColliders(); // F3 (v1.67): the shaft's walls, the hole, its rim and the ledges under it
    if (LEVEL.hub && CONFIG.hubWalk && CONFIG.hubWalk.look) for (var hk in CONFIG.hubWalk.look) { var hv = CONFIG.hubWalk.look[hk]; if (hv && typeof hv === 'object') for (var hk2 in hv) { if (hv[hk2] && typeof hv[hk2] === 'object') Object.assign(CONFIG.look[hk][hk2], hv[hk2]); else CONFIG.look[hk][hk2] = hv[hk2]; } else CONFIG.look[hk] = hv; } // 2026-11-22 walkable HUB: lit warm (R1185)
    Look.init(renderer, scene, camera, built.lamps);
    builtLamps = built.lamps; // room culling C0: the lamp faces, for DTO.drawStats
    Look.reset(Math.random); // the menu backdrop gets a light roll too
    Doors.build(scene, LEVEL, solids); // 2026-11-28: the walls, so open panels slide only into walls
    addGargantuan(); // 2026-11-27: the Gargantuan Larva on a map that has one (Depot Floor 1)
    Hazards.init(scene, LEVEL); // brief v0.52: puddles, glass, grating, chains, sensors, live cables
    FuelSpill.init(scene); FuelSpill.reset(); // 2026-11-23 (R1361): shot Fuel Cans spill gas
    PlanterFire.init(scene, LEVEL); // 2026-11-26 (Laurent): overgrown planters catch fire and stay dead on later raids (world flag)
    WaterFx.init(scene, LEVEL, solids); // 2026-11-20 (Laurent): floating trash in Admin and Residential shallow water, ripples behind bodies wading
    Glass.build(scene, LEVEL); // 2026-11-16: glass windows from BluuPrints walls; Ballistic rounds shatter them
    Glass.setOnBreak(function (p, at) { onNoise('glassBreak', CONFIG.glass.breakNoise, at); });
    Power.init(scene, LEVEL); // brief v0.57: the fusebox (one per floor)
    Elevator.init(scene, LEVEL, { group: function (fl) { return floorGroups[fl]; }, depart: elevDepart, arrive: elevArrive, button: elevButton,
      ding: function (S) { Sfx.from({ x: S.doorAt.x, z: S.doorAt.z, spaces: [S.space, S.room] }, 25).elevDing(); } }); // 2026-11-18: sound only (the arrival is the noise) // F4 (v1.67)
    Weapons.setFireBlocker(Hazards.waterBlocksFire); // 2026-11-12: no floor fire where it would touch a puddle
    ThrowRules.setFloor(function (x, z) { return LevelGraph.floorAt(LEVEL, x, z); }); // 2026-11-18: thrown things fall to a sunk room's floor
    Astropods.init(scene);
    Spawner.init(scene);
    // Debug: a ring on the floor showing how far the last sound carried
    ring = new THREE.Mesh(new THREE.RingGeometry(0.97, 1, 48), new THREE.MeshBasicMaterial({ color: 0xf0b43c, transparent: true, opacity: 0, side: THREE.DoubleSide, depthWrite: false }));
    ring.rotation.x = -Math.PI / 2; ring.visible = false; ring.userData = { t: 0, on: false }; scene.add(ring);
    Weapons.init(camera, scene);
    LightSticks.init(camera, scene, { // 2026-11-22: light sticks (lightsticks.js)
      hit: function () { return throwHit(false); }, inSpace: function (x, z) { return !!LevelGraph.spaceAt(LEVEL, x, z); },
      floorY: function (x, z) { return CONFIG.throwing.floorY + (LevelGraph.floorAt(LEVEL, x, z) || 0); },
      water: function (x, z) { var f = CONFIG.swim.lights && CONFIG.swim.lights.on && LEVEL.hazards ? SwimRules.deepFloor(LEVEL.hazards, x, z) : null; return f ? { surface: f.depth, bottom: f.floorY + CONFIG.throwing.floorY } : null; } // 2026-11-29: deep water sinks sticks
    });
    UnderwaterFx.init(scene, camera, renderer); // 2026-11-29: lights and dirty water under the surface (Depot)
    CutFX.init(scene); // 2026-11-16: light, glow and sparks at a lock being cut
    BulletFX.init(scene); // R371 Weapon Overhaul: tracers, impacts, whiz, Pirate muzzle flashes
    var chEl = document.getElementById('crosshair'); if (chEl && !CONFIG.gunFeel.crosshair) chEl.style.display = 'none'; // R371: no crosshair
    Pickups.init(scene);
    Loot.init(scene); Loot.setRest(restAt); // 2026-11-29: dropped items rest on low props and on the floor they were dropped from
    Centipedes.init(scene); // 2026-11-17 Centipede C3 (src/centipedes.js)
    Leeches.init(scene); // 2026-11-17 Leech L3 (src/leeches.js)
    Whipfins.init(scene); // 2026-11-27 Whipfins (src/whipfins.js)
    Stalkers.init(scene); // 2026-11-30 Moondocks Stalkers (src/stalkers.js)
    Moths.init(scene); // 2026-11-17 Moth M3 (src/moths.js)
    EggClusters.init(scene); // 2026-11-19 Egg Clusters E3 (src/eggclusters.js)
    Roaches.init(scene); // 2026-11-17 Roach R3 (src/roaches.js)
    GoreBurst.init(scene); // 2026-11-28: the Mangler's blood burst (src/gore-burst.js)
    BleedFx.init(scene); // 2026-11-28: a bleeding Pirate's squirts (src/bleed-fx.js)
    Larvae.init(scene); // 2026-11-22 Larvae V3 (src/larvae.js)
    Pirates.init(scene); // 2026-11-13: Pirates (src/pirates.js; ?pirates in the address spawns them early for testing)
    HeldView.init(camera); if (typeof SwimAnim !== 'undefined') SwimAnim.init(camera); // 2026-11-27 (Laurent): anim/swim-anim.js taken out of the loader: no stroke when it is not loaded // 2026-11-27: the swimming arms
    Smoking.init(camera, scene); // 2026-11-16 (R422 to R432): the cigarette, the red lighter, smoke and light
    Smoking.setFloor(function () { return (player && player.y) || 0; }); // 2026-11-25: a thrown candy wrapper lands on your floor
    Cola.init(camera, scene); // 2026-11-21: Epsis Cola
    Food.init(camera, scene); // 2026-11-28: food eaten in hand
    throwVisuals();
    initGrenades(); // 2026-11-17 (R446 to R454)
    InvUI.init({ close: function () { closeInv(); }, take: takeWeapon, changed: function () {}, questLive: function () { return run.hub && window.QuestRaid && QuestRaid.liveProgress ? QuestRaid.liveProgress(inv, Object.assign({}, run.killsBy, run.questKills)) : null; }, // 2026-11-27: the inventory's QUESTS tab in a raid
      use: useMedFromGrid, equip: equipFromGrid, discard: discard, hold: holdItem, // 2026-11-27 fix: these four were cut off inside the comment above (meds, weapons from the grid, Delete and G did nothing)
      hands: function () { return Weapons.hudInfo().hands; }, loadAmmo: loadAmmo,
      hasLighter: function () { return hasLighter(); }, lighterLook: function () { return lighterLook().id; }, // 2026-11-24: its colour // 2026-11-24: the LIGHTER slot is empty until the quest gives it
      gear: function () { return gear; }, equipGear: equipGear, unequipGear: unequipGear, isLight: isLight,
      armour: function () { return armour; }, equipArmour: equipArmour, unequipArmour: unequipArmour, isArmour: isArmour,
      helmet: function () { return helmet; }, isHelmet: isHelmet, isMask: isMask, // 2026-11-21: helmets; 2026-11-26: one HEADGEAR slot
      equipHelmet: function (it, from) { return equipHead(it, from); }, unequipHelmet: function (to) { return unequipHead(to); },
      mask: function () { return wornMask(); }, maskOnto: maskOnto, takesMask: takesMask, // 2026-11-26: the mask on the worn helmet (the MASK box)
      equipMask: function (it, from) { return helmet && !isMask(helmet) ? maskOnto(helmet, it, from) : equipHead(it, from); }, unequipMask: function (to) { return unequipMask(to); }, maskOff: function (target) { return unequipMask(null, target); },
      headInfo: headCover,
      bag: function () { return inv.worn || null; }, equipBag: equipBag, unequipBag: unequipBag, // R419 to R421
      wallet: function () { return inv.wallet || null; }, equipWallet: equipWallet, unequipWallet: unequipWallet, // 2026-11-28: the KEYCARDS slot
      armourInfo: function () { return armour ? { hp: player.armourHp, max: player.armourMax, level: armourLevel() } : null; },
      weaponToSlot: weaponToSlot, stowWeapon: stowWeapon,
      isAttach: isAttach, attachTo: attachTo, detachFrom: detachFrom, gearToWeapon: gearToWeapon, // 2026-11-17: weapon attachments
      isBattery: isBattery, lightCharge: lightCharge, batteryInto: batteryInto, batteryOut: batteryOut, // 2026-11-22: batteries in lights (the Dossier)
      quickPut: quickPut, quickTake: quickTake, // 2026-11-16: quick slots
      full: function () { UI.toast('INVENTORY FULL'); Sfx.deny(); }, toast: function (t) { UI.toast(t); },
      closeBox: function () { if (!invOpen || !openBox) return; Sfx.boxClose(openBox); Spawner.setLooting(false); openBox = null; InvUI.show(inv, null); } }); // 2026-12-01 (Laurent): the container window's X: it closes, your grid stays open (as walking away)
    spacesById = LevelGraph.byId(LEVEL);
    helmetDebug(); // 2026-11-21: debug panel, Helmets group

    Input.init();
    UI.init({
      start: startRun, resume: resume, quit: toMenu, menu: toMenu, deadMenu: toMenu, teleport: function (id) { teleport(id); Playtest.flag('teleport'); },
      god: function (on) { god = on; }, hitboxes: function (on) { Astropods.setHitboxes(on); Hazards.setDebug(on); },
      blackout: function (what) { blackoutEvent(Power.blackoutForce(what)); Playtest.flag('blackout button ' + what); }, // 2026-11-30 Moondocks blackouts
      directorPhase: function (ph) { Director.force(ph, 'debug button'); Playtest.flag('director jump ' + ph); },
      directorCopy: function () { Playtest.copy(Director.exportLog(), function (ok) { UI.toast(ok ? 'RAID LOG COPIED' : 'COPY FAILED: SEE CONSOLE'); if (!ok) console.log(Director.exportLog()); }); },
      pirate: function (type) { Pirates.spawnNow(type, null, player); Playtest.flag('spawn pirate ' + type); }, clearPirates: function () { Pirates.clear(); Playtest.flag('remove all Pirates'); },
      pirateDebug: function (on) { Pirates.setDebug(on); },
      centipede: function () { Centipedes.spawnInFront(player, 6); Playtest.flag('spawn centipede'); }, clearCentipedes: function () { Centipedes.clear(); Playtest.flag('remove all Centipedes'); },
      centipedeSkip: function () { Centipedes.skipWait(); Playtest.flag('centipede countdown skipped'); }, centipedeDebug: function (on) { Centipedes.setDebug(on); },
      leech: function () { if (!Leeches.spawnInFront(player, 4)) UI.toast('NO SHALLOW WATER ON THIS MAP'); Playtest.flag('spawn leech'); }, // Leech L3
      leechOnLeg: function () { if (!Leeches.putOnLeg(player)) UI.toast('STAND IN SHALLOW WATER, ONE FREE LEG'); Playtest.flag('leech on leg'); },
      whipfin: function () { if (!Whipfins.spawnInFront(player, 6)) UI.toast('NO DEEP WATER AHEAD'); Playtest.flag('spawn whipfin'); }, // 2026-11-27 Whipfins
      whipfinGrab: function () { if (!player.swimming || !Whipfins.grabMe(player)) UI.toast('SWIM IN DEEP WATER, AT MOST 3 ON YOU'); Playtest.flag('whipfin on me'); },
      stalkerPack: function () { if (!Stalkers.spawnInFront(player, 8).length) UI.toast('NO ROOM AHEAD'); Playtest.flag('spawn stalker pack'); }, // 2026-11-30 Stalkers
      stalkerGate: function () { if (!Stalkers.spawnPack(null).length) UI.toast('NO MINE GATE ON THIS MAP'); Playtest.flag('stalker pack at the gate'); },
      stalkerEnrage: function () { Stalkers.enrage(); Playtest.flag('stalkers enraged'); }, stalkerClear: function () { Stalkers.clear(); Playtest.flag('remove all Stalkers'); },
      stalkerExits: function () { var s = Stalkers.all()[0]; if (!s) { UI.toast('NO STALKER'); return; } var e = Stalkers.exitFor(s, 'prowl'); UI.toast('STALKER ' + s.id + ': OUT ' + e.kind.toUpperCase() + ' IN ' + (e.space || '?').toUpperCase()); },
      stalkerDebug: function (on) { Stalkers.setDebug(on); },
      whipfinPeek: function () { UI.toast(Whipfins.peekNow() + ' WHIPFINS PEEK'); }, whipfinClear: function () { Whipfins.clear(); Playtest.flag('remove all Whipfins'); }, whipfinDebug: function (on) { Whipfins.setDebug(on); },
      clearLeeches: function () { Leeches.clear(); Playtest.flag('remove all Leeches'); }, leechRoll: function () { Leeches.skipRoll(); Playtest.flag('leech roll now'); }, leechDebug: function (on) { Leeches.setDebug(on); },
      larvae: function () { var n = Larvae.spawnInFront(player, 'larva', 10); if (!n) UI.toast('NO ROOM AHEAD'); Playtest.flag('spawn 10 larvae'); }, // Larvae V3
      maggots: function () { if (!Larvae.spawnInFront(player, 'maggot', 10)) UI.toast('STAND IN SHALLOW WATER'); Playtest.flag('spawn 10 mothmaggots'); },
      clearLarvae: function () { Larvae.clear(); Playtest.flag('remove all larvae'); }, larvaDebug: function (on) { Larvae.setDebug(on); },
      mangler: function () { if (!spawnInFront({ mangler: true })) UI.toast('NO ROOM AHEAD'); Playtest.flag('spawn mangler'); }, // M3
      manglersDoor: function () { var n = manglersAtDoor(4); if (!n) UI.toast('LOOK AT A CLOSED DOOR'); Playtest.flag('4 manglers at door'); },
      roach: function () { Roaches.spawnInFront(player); Playtest.flag('spawn roach'); }, clearRoaches: function () { Roaches.clear(); Playtest.flag('remove all Roaches'); }, roachDebug: function (on) { Roaches.setDebug(on); }, // Roach R3
      eggFront: function () { if (!EggClusters.placeInFront(player, 2.5).length) UI.toast('NO ROOM AHEAD'); Playtest.flag('egg cluster in front'); }, // Egg Clusters E3
      eggBurst: function () { if (!EggClusters.burstNearest(player)) UI.toast('NO WHOLE EGG CLUSTER'); Playtest.flag('burst egg cluster'); },
      eggOnYou: function () { EggClusters.putOnYou(player); Playtest.flag('tiny centipede on you'); }, clearEggs: function () { EggClusters.removeAll(); Playtest.flag('remove all egg clusters'); },
      eggMarkers: function (on) { EggClusters.setMarkers(on); }, eggDebug: function (on) { EggClusters.setDebug(on); },
      mothSwarm: function () { Moths.spawnSwarm(player); Playtest.flag('spawn moth swarm'); }, clearMoths: function () { Moths.clear(); Playtest.flag('remove all Moths'); }, mothDebug: function (on) { Moths.setDebug(on); }, // Moth M3
      spawn: function () { spawnInFront(); Playtest.flag('spawn in front'); }, clearPods: function () { Astropods.clear(); Playtest.flag('remove all Astropods'); },
      spawnNow: function () { Spawner.spawnNow(); Playtest.flag('spawn now'); },
      hearing: function (on) { ring.userData.on = on; Astropods.setStates(on); Spawner.showSpots(on); },
      otherFloor: function () { var fl = LevelGraph.floorList(LEVEL), cur = myFloor(), to = fl[(fl.indexOf(cur) + 1) % fl.length]; if (to !== cur) { toFloor(to); UI.toast('FLOOR ' + to); Playtest.flag('debug floor ' + to); } else UI.toast('ONE FLOOR ON THIS MAP'); },
      toShaftBottom: function () { if (toShaft('bottom')) { UI.toast('SHAFT: BOTTOM'); Playtest.flag('debug shaft bottom'); } else UI.toast('NO SHAFT ON THIS MAP'); },
      toShaftTop: function () { if (toShaft('top')) { UI.toast('SHAFT: TOP'); Playtest.flag('debug shaft top'); } else UI.toast('NO SHAFT ON THIS MAP'); },
      toElevOut: function () { if (toElevator('out')) { UI.toast('ELEVATOR: CALL BUTTON'); Playtest.flag('debug elevator out'); } else UI.toast('NO ELEVATOR ON THIS MAP'); }, // F4 Floors
      toElevIn: function () { if (toElevator('in')) { UI.toast('ELEVATOR: IN THE CAR'); Playtest.flag('debug elevator in'); } else UI.toast('NO ELEVATOR ON THIS MAP'); },
      elevUnlock: function () { if (!Elevator.all().length) { UI.toast('NO ELEVATOR ON THIS MAP'); return; } Elevator.unlock(); UI.toast('ELEVATOR UNLOCKED'); Playtest.flag('debug elevator unlock'); },
      climbEdges: function (on) { ledgeOn = on; ledgeT = 0; }, fallLog: function (on) { fallDebug = on; }, // v1.67 Climbing group
      looting: function (on) { Spawner.setLooting(on); },
      noSpawn: function (on) { noSpawn = on; },
      refill: function () {
        Weapons.refill(); Playtest.flag('refill ammo');
        var res = Weapons.startReserve(Weapons.ids()), tot = ammoTotals();
        for (var f in res) if (tot[f] < res[f]) addAmmo(f, res[f] - tot[f]);
        if (invOpen) InvUI.render();
        UI.toast('AMMO REFILLED');
      },
      giveLight: giveRandomLight, // 2026-11-16 debug (Laurent): a random flashlight
      giveStorage: function () { // R403 debug: a random Storage item, into the grid or at your feet
        var ds = CONFIG.loot.items.storage, it = LootRules.pickItem(CONFIG.loot, 'storage:' + ds[Math.floor(Math.random() * ds.length)].id); Playtest.flag('give storage ' + it.item);
        if (InvRules.autoAdd(inv, it, CONFIG.loot.stackLimit)) UI.toast(it.name.toUpperCase() + ' ADDED'); else { dropAt(it); UI.toast('INVENTORY FULL: ' + it.name.toUpperCase() + ' AT YOUR FEET'); }
        if (invOpen) InvUI.render();
      },
      giveKey: function () { // Round 53 debug: a Level 1 key (Uncommon) in the grid
        var it = LootRules.makeItem(CONFIG.loot, 'key', 'uncommon', Math.random); Playtest.flag('give key');
        if (InvRules.autoAdd(inv, it, CONFIG.loot.stackLimit)) UI.toast('LEVEL 1 KEY ADDED'); else { UI.toast('INVENTORY FULL'); Sfx.deny(); }
        if (invOpen) InvUI.render();
      },
      giveStashKey: function () { // container types, step 2 debug: the Stash Key (really dropped by dead Pirates, not added yet)
        var it = LootRules.stashKeyItem(CONFIG.loot); Playtest.flag('give stash key');
        if (InvRules.autoAdd(inv, it, CONFIG.loot.stackLimit)) UI.toast('STASH KEY ADDED'); else { UI.toast('INVENTORY FULL'); Sfx.deny(); }
        if (invOpen) InvUI.render();
      },
      maxSpawn: function (on) { setMaxSpawn(on); },
      infiniteStamina: function (on) { Stamina.setInfinite(on); },
      meleeBuffer: function (on) { Weapons.setBuffer(on); }
    });
    UI.show('menu');
    if (LEVEL.hub) HubWalk.build(scene, LEVEL, function (x, z) { return PropRules.groundAt(solids, x, z, 0.02, 20, 0); }); // 2026-11-22 walkable HUB: trader stand-ins, blockers, interaction points
    // 2026-11-22 walkable HUB: a raid page reached from the ship's terminal starts its raid at once (hub:go, set by raidFromShip)
    var goNow = Save.current() && Save.view() === 'hub:go' && !LEVEL.hub; if (Save.view() === 'hub:go') Save.view('hub:raid');
    if (typeof Circle !== 'undefined') Circle.init({ start: function (o) { startRun({ circle: o, noLock: !!o.spectate }); }, respawn: circleRespawn, menu: toMenu, cls: circlePickCls, // 2026-11-30 The Circle
      again: function () { var o = circle ? circle.o : null; if (!o) return; noSpawn = !!circle.noSpawnWas; god = !!circle.godWas; circle = null; startRun({ circle: o, noLock: !!o.spectate }); } }); // PLAY AGAIN: the same settings, same map
    if (typeof BigScreen !== 'undefined') BigScreen.init({ start: function (o) { startRun({ circle: Object.assign({}, o, { spectate: true }), noLock: true }); }, // 2026-11-30 BigScreen: watch a match of bots
      camera: function () { return camera; }, los: losClear, match: function () { return circle && circle.watch ? circle.m : null }, playing: function () { return state === 'playing'; } });
    Hub.init({ start: function () { if (LEVEL.hub) { raidFromShip(); return; } closeStash(); startRun({ hub: true }); },
      raidTo: raidTo, // 2026-11-22 space map START RAID (raid-map-plan.md)
      openStash: openStash, closeStash: closeStash, refreshLoadout: refreshLoadout, syncLoadout: syncLoadout, // 2026-11-28: the shop's INVENTORY tab moves items: the save follows // 2026-11-22: were swallowed by the comment above (stash tab stuck on "Opening the stash...")
      walk: goWalk, walkHere: function () { return !!LEVEL.hub; }, walkable: function () { return !!(CONFIG.hubWalk && CONFIG.hubWalk.on); } }); // HUB H2, H3: save slots, the HUB screen, the stash; walk: back to the ship
    // 2026-11-27 (Laurent, Prologue onboarding, onboarding.js): the live loadout for the equip goal, and where the player is
    if (typeof Onboarding !== 'undefined') Onboarding.init({
      loadout: function () { return { weapons: Weapons.slotsInfo().filter(function (o) { return !o.thrown; }).map(function (o) { return { kind: 'weapon', weapon: o.id, rounds: o.rounds, mag: o.mag, attach: o.attach }; }),
        inv: { items: inv.items, quick: inv.quick, worn: inv.worn || null, wallet: inv.wallet || null }, light: gear }; },
      where: function () { return state === 'walk' ? 'walk' : state === 'playing' ? 'raid' : (state === 'menu' || state === 'hub') && Hub.shown() ? 'hub' : ''; },
      closedTip: function () { if (state === 'walk' && !noLock) lock(); } });
    if (goNow) { closeStash(); startRun({ hub: true }); UI.toast('CLICK TO START', 3); }
    // back in the ship after a reload (R1186). 2026-11-23: this was an "else" of the Loading line, so it never ran and SHIP from a
    // raid map's HUB menu landed on the save menu; now its own line, before the loading screen goes, so the ship is drawn under it
    if (Save.current() && Save.view() === 'walk' && LEVEL.hub) goWalk();
    if (typeof Loading !== 'undefined') Loading.done(); // 2026-11-22: the loading screen off (no-op when none is up)

    window.addEventListener('resize', function () {
      applyPixelRatio(); // the window may have moved to a screen with another pixel ratio
      renderer.setSize(window.innerWidth, window.innerHeight);
      camera.aspect = window.innerWidth / window.innerHeight; camera.updateProjectionMatrix();
    });
    document.addEventListener('pointerlockchange', function () {
      var escBack = performance.now() - escResumeAt < 600; // 2026-11-30 (Laurent: Esc in the settings reopened them at once): the lock asked for as that Esc closed the menu, lost to the same Esc, is no call for the menu
      if (!document.pointerLockElement && state === 'playing' && !debugOpen && !noLock && !invOpen && !escBack) pause();
      if (!document.pointerLockElement && state === 'walk' && !debugOpen && !noLock && !invOpen && !walkNoMenu && !escBack && performance.now() - walkStartAt > 600) walkPause(); // walkable HUB: Esc = the settings (pause) screen (2026-11-26, Laurent; was the HUB menu)
    });
    // 2026-11-30: Esc closed the settings: the mouse locks again once that Esc is let go (asked for while it is down,
    // the browser drops the lock to the same Esc); if the browser still refuses, a click on the view locks it as usual
    window.addEventListener('keyup', function (e) {
      if (e.code !== 'Escape' || !lockOnEscUp) return;
      lockOnEscUp = false;
      if ((state === 'playing' || state === 'walk') && !document.pointerLockElement && !noLock && !invOpen) { escResumeAt = performance.now(); lock(); }
    });
    renderer.domElement.addEventListener('click', function () {
      if ((state === 'playing' || state === 'walk') && !document.pointerLockElement && !noLock && !invOpen) lock();
    });

    // Menu backdrop: look down the first corridor. 2026-11-27: not when a raid already started above (goNow), which undid the
    // first RIG raid's turn to the map sign (CONFIG.firstRaidSign: the raid from the HUB always starts on this page load)
    if (state !== 'playing') statFx(), Player.reset(player, LEVEL.playerStart);
    if (typeof MapLoader !== 'undefined' && MapLoader.error()) showError(new Error(MapLoader.error()));
    // 2026-11-18 (Laurent: frame dips entering the Ring Station's bottom-floor corridors): build every shader and upload every
    // texture now, at load, instead of on the frame each part of the map first comes in reach (Look.warmUp)
    warmInfo = Look.warmUp(Object.keys(floorGroups).map(function (k) { return floorGroups[k]; }), true);
    requestAnimationFrame(frame);
  }

  function lock() {
    // 2026-11-23: ask for raw mouse movement (no macOS pointer acceleration); if the browser refuses the option, lock normally
    try {
      var el = renderer.domElement, r = el.requestPointerLock({ unadjustedMovement: true });
      if (r && r.catch) r.catch(function () { try { var r2 = el.requestPointerLock(); if (r2 && r2.catch) r2.catch(function () {}); } catch (e) {} });
    } catch (e) { try { renderer.domElement.requestPointerLock(); } catch (e2) {} }
  }

  // ---- HUB H3 (2026-11-20): the loadout between the save and the raid (hub-menu-plan.md) ----
  // The test kit of a Test run (and of the first raid of a save): the P-9 with its spare ammo and Green Dot Sight, the Scavenger
  // Light, the test items (cigarettes, sights). Returns the test armour (CONFIG.armour.startWith) or null.
  function kitGun() {
    var ids = ['p9']; // R38: every run starts with the P-9 only
    Weapons.reset(ids);
    var aon = CONFIG.attachments.startOn || {}, a0 = {}; // 2026-11-17 (Laurent): test runs start with the Green Dot Sight on the P-9
    for (var asl in aon) if (aon[asl] && AttachRules.fits(CONFIG.attachments, CONFIG.weaponModels.views, ids[0], aon[asl])) a0[asl] = aon[asl];
    Weapons.setAttach(0, a0);
    var res = Weapons.startReserve(ids); // M4: the grid starts with the loadout's spare ammo as stacks
    for (var f in res) addAmmo(f, res[f]);
  }
  function kitLight() { // R369: test games start with a full Scavenger Light equipped (CONFIG.flashlights.startWith)
    var sw = CONFIG.flashlights.startWith, sl = sw ? LootRules.pickItem(CONFIG.loot, 'light:' + sw) : null;
    if (sl) sl.charge = 1;
    return sl;
  }
  function kitItems() {
    // Test games start with a cigarette in the grid (CONFIG.smoking.startWith, Laurent 2026-11-16)
    // 2026-11-16: one stack of each kind in CONFIG.smoking.startKinds (Cigarette, Contraband, Spring Stick)
    var cn = CONFIG.smoking.startWith || 0;
    (CONFIG.smoking.startKinds || [CONFIG.smoking.item]).forEach(function (id) {
      var cg = cn > 0 ? LootRules.pickItem(CONFIG.loot, 'valuable:' + id) : null;
      if (cg) { cg.count = Math.min(cn, cg.stack || 1); InvRules.autoAdd(inv, cg, CONFIG.loot.stackLimit); }
    });
    var ccn = CONFIG.cola.startWith || 0; // 2026-11-21: test games start with Epsis Colas (CONFIG.cola.startWith of each kind) [CLAUDE]
    if (ccn > 0) Object.keys(CONFIG.cola.kinds).forEach(function (id) { for (var k = 0; k < ccn; k++) { var cc = LootRules.pickItem(CONFIG.loot, 'valuable:' + id); if (cc) InvRules.autoAdd(inv, cc, CONFIG.loot.stackLimit); } });
    var ast = CONFIG.attachments.startWith || {}; for (var aid in ast) giveAttach(aid, ast[aid]); // 2026-11-17: test runs may start with sights in the grid (startWith)
  }
  function testKit() {
    inv = newInv(); quickSel = -1;
    kitGun();
    gear = null; setGear(kitLight());
    var HS = CONFIG.helmets; // 2026-11-21: test runs may start with a helmet and the Welder Mask (CONFIG.helmets.startWith / faceStartWith)
    helmet = HS.startWith ? LootRules.pickItem(CONFIG.loot, 'helmet:' + HS.startWith) : null; wearOldFace(HS.faceStartWith ? LootRules.pickItem(CONFIG.loot, 'helmet:' + HS.faceStartWith) : null); headChanged();
    kitItems();
    var aw = CONFIG.armour.startWith, ai = aw ? LootRules.pickItem(CONFIG.loot, 'armour:' + aw) : null; // R410: test runs may start with one
    if (ai) ai.armour = 1;
    return ai;
  }
  function invShape() { var I = CONFIG.inventory; return { cols: I.cols, rows: I.rows, quick: (I.quick && I.quick.keys || []).length }; }
  // A saved loadout into the game: the grid, quick slots, worn Storage item, weapons in hand (rounds, favoured kind, attachments),
  // the flashlight. R989: the start kit fills only what is empty: no weapon = the P-9 and its spare ammo, no light = the Scavenger
  // Light, nothing at all = the test items too [CLAUDE]. Returns the armour (set after HealthRules.reset). Fresh uids (SaveRules.relabel).
  // raid false (the HUB stash view): the light is not filled, or every visit to the stash would hand out a free one. The P-9 is
  // (the hands need a weapon, and the last one can't be stashed); so are the test items (only an empty loadout gets them).
  function applyLoadout(lo, raid) {
    statFx(); // 2026-11-29: the stats in place before the guns are built (Dexterity reload times)
    var c = JSON.parse(JSON.stringify(lo || SaveRules.emptyLoadout(invShape())));
    SaveRules.relabel({ stash: { items: [] }, loadout: c }, LootRules.newUid);
    var q = c.inv.quick || [], empty = !c.weapons.length && !c.inv.items.length && !c.armour && !c.light && !c.helmet && !c.face && !c.inv.worn && !c.inv.wallet && !q.some(Boolean);
    inv = newInv(); quickSel = -1;
    (c.inv.items || []).forEach(function (it) { if (!InvRules.place(inv, it, it.x, it.y, it.rot) && !InvRules.autoAdd(inv, it, CONFIG.loot.stackLimit)) { console.warn('HUB: an item did not fit the grid, into the stash', it); InvRules.autoAdd(Save.current().stash, it, CONFIG.loot.stackLimit); } });
    inv.worn = c.inv.worn || null;
    inv.wallet = c.inv.wallet || null; // 2026-11-28: the worn Keycard Wallet
    q.forEach(function (it, i) { if (i < inv.quick.length) inv.quick[i] = it || null; });
    var ws = c.weapons.filter(function (w) { return w && CONFIG.weapons[w.weapon]; }).slice(0, CONFIG.player.weaponSlots);
    var noKit = !!(CONFIG.hub.noFreeKit && Save.current()); // 2026-11-26 (Laurent): a save starts with nothing; an empty loadout gets no test kit
    if (!ws.length && noKit) Weapons.reset([]); // 2026-11-26 (Laurent, R1575 "Build empty hands"): no weapon owned = empty hands (weapons.js handsSlot)
    else if (!ws.length) kitGun(); // a Test run / noFreeKit off: the P-9
    else {
      Weapons.reset(ws.map(function (w) { return w.weapon; }));
      ws.forEach(function (w, i) { Weapons.loadSlot(i, w.mag, w.rounds, w.favour); Weapons.setAttach(i, w.attach); });
    }
    gear = null; setGear(c.light || (raid && !noKit ? kitLight() : null));
    helmet = c.helmet || null; wearOldFace(c.face || null); headChanged(); // 2026-11-21: the worn helmet; 2026-11-26: an old save's FACE slot
    if (empty && !noKit) kitItems();
    return c.armour || null;
  }
  // Every item carried now: weapons in hand as items, the grid with what is inside Storage items, quick slots, worn, armour, light.
  // Marks stay on the items ('brought'); weapons in hand are counted by id (they become items again on the way out).
  function snapshotLoadout() {
    if (held) putAway(true);
    syncArmour(); if (gear && !(gear.charge < 0)) gear.charge = Look.charge().charge; // -1: no battery in it (2026-11-22)
    var ws = (rangeIn && rangeMags ? rangeMags : Weapons.slotsInfo()).filter(function (o) { return !o.thrown; }).map(weaponItemOf); // 2026-11-28: in the Shooting Range, your own weapons as you walked in (never a rack weapon, never the range's free rounds)
    return JSON.parse(JSON.stringify({ inv: { cols: inv.cols, rows: inv.rows, items: inv.items, quick: inv.quick, worn: inv.worn || null, wallet: inv.wallet || null }, weapons: ws, armour: armour, light: gear, helmet: helmet, face: null })); // 2026-11-26: no FACE slot (the mask is on the helmet)
  }
  function loadoutItems(lo) { return ProgressRules.flatten([].concat(lo.weapons, [lo.armour, lo.light, lo.helmet, lo.face, lo.inv.worn, lo.inv.wallet], lo.inv.items, lo.inv.quick || [])); }
  // R996: what you bring into a HUB raid gives no XP. Every item is marked; weapons are counted by id ({ p9: 1 }).
  function markBrought() {
    var w = {}, all = InvRules.allItems(inv).concat(inv.quick.filter(Boolean), [armour, gear, helmet, helmet && helmet.mask].filter(Boolean));
    all.concat(inv.quick.filter(function (o) { return o && o.inner; }).reduce(function (a, o) { return a.concat(InvRules.allItems(o.inner)); }, [])).forEach(function (it) { it.brought = true; if (it.kind === 'weapon') w[it.weapon] = (w[it.weapon] || 0) + 1; });
    Weapons.ids().forEach(function (id) { w[id] = (w[id] || 0) + 1; });
    return w;
  }
  // The carried items with fir (found in raid) set: every item not brought, and weapons past the number of each one brought
  function markFound(lo, brought) {
    var left = {}; for (var k in brought) left[k] = brought[k];
    var items = loadoutItems(lo);
    items.forEach(function (it) { if (it.kind === 'weapon' && it.brought && left[it.weapon] > 0) left[it.weapon]--; });
    items.forEach(function (it) {
      if (it.kind === 'weapon' && !it.brought) { if (left[it.weapon] > 0) { left[it.weapon]--; it.brought = true; } }
      it.fir = !it.brought;
    });
    return items;
  }
  function stripMarks(lo) { loadoutItems(lo).forEach(function (it) { delete it.brought; delete it.fir; }); return lo; }

  // The HUB Stash tab: the save's loadout in the game's inventory screen beside the stash, with the raid's drag rules
  // noStash (HUB shop, 2026-11-20): the inventory screen alone, as in a raid, for the shop's INVENTORY tab (hub.js places it)
  function openStash(noStash) {
    var sv = Save.current(); if (!sv) return false;
    if (state === 'hub') { InvUI.render(); return true; }
    state = 'hub'; hubStash = sv.stash;
    HealthRules.reset(player); player.using = null; held = null;
    armour = null; setArmour(applyLoadout(sv.loadout, false));
    sv.loadout = stripMarks(snapshotLoadout()); Save.write(); // the start kit's fill is now part of the loadout
    invOpen = true; openBox = null;
    document.body.classList.remove('invHolo');
    InvUI.show(inv, null, noStash ? null : hubStash);
    return true;
  }
  // The shop sold something from the save's loadout: the inventory screen shows the loadout again (HUB shop, 2026-11-20)
  function refreshLoadout() {
    var sv = Save.current(); if (!sv || state !== 'hub') return;
    armour = null; setArmour(applyLoadout(sv.loadout, false));
    sv.loadout = stripMarks(snapshotLoadout()); Save.write();
    InvUI.show(inv, null, InvUI.stash()); // applyLoadout made a new grid object: the screen takes it
  }
  // 2026-11-28 (Laurent): items moved on the HUB shop's INVENTORY tab (between your grids and open storage items): the save's loadout
  // follows at once, so the shop's picks and sales see them where they are now
  function syncLoadout() {
    var sv = Save.current(); if (!sv || state !== 'hub') return;
    sv.loadout = stripMarks(snapshotLoadout()); Save.write();
  }
  function closeStash() {
    if (state !== 'hub') return;
    var sv = Save.current();
    if (sv) { sv.loadout = stripMarks(snapshotLoadout()); Save.write(); }
    invOpen = false; InvUI.hide(); hubStash = null;
    state = 'menu';
    headChanged(); // 2026-11-21: the EVA muffle and the visor edge only during a raid
  }

  // The end of a HUB raid. Extract (died false): XP for time, kills by type and the items found (R972, R996), what you carry stays
  // on your character (R990). Death: what the save's mode takes (R968, R976, R977); keys rescued from a lost case go back in the grid,
  // else the stash. Returns what the end screen shows.
  function hubRaidEnd(died) {
    var sv = Save.current(), H = CONFIG.hub; if (!sv || !run.hub) return null;
    run.hub = false;
    var lo = snapshotLoadout(), out = { died: died, mode: sv.mode }, found = {};
    if (!died) {
      var items = markFound(lo, run.brought || {});
      items.forEach(function (it) { if (!it.fir) return; var k = HubRules.keyOf(it); found[k] = (found[k] || 0) + ((it.kind === 'ammo' || it.stack) && it.count > 0 ? it.count : 1); }); // 2026-11-26: raidCarry goals (A Craving for Tomatoes)
      var x = ProgressRules.raidXp(H, { time: run.time, kills: run.killsBy, items: items });
      out.levelBefore = sv.level; out.xp = x;
      out.levelsUp = ProgressRules.addXp(H, sv, x.total);
      out.level = sv.level; out.xpNow = sv.xp; out.need = ProgressRules.toNext(H, sv.level);
      SaveRules.addRecord(sv, { died: false, time: run.time, kills: run.killsBy, items: items.filter(function (it) { return it.fir; }).length, xp: x.total }); // CHARACTER tab record
      sv.loadout = stripMarks(lo);
      out.bolts = HubRules.bank(H, sv); // 2026-11-23 (Laurent): Bolts carried out count as money, so they go into the stash
    } else {
      var d = ProgressRules.death(H, sv.mode, stripMarks(lo), Math.random);
      sv.loadout = d.loadout;
      d.rescued.forEach(function (k) { if (!InvRules.autoAdd(sv.loadout.inv, k, CONFIG.loot.stackLimit) && !InvRules.autoAdd(sv.stash, k, CONFIG.loot.stackLimit)) d.lost.push(k); });
      if (d.resetCharacter) SaveRules.resetCharacter(sv);
      out.lost = d.lost.length; out.reset = !!d.resetCharacter; out.kept = loadoutItems(sv.loadout).length;
      SaveRules.addRecord(sv, { died: true, time: run.time, kills: run.killsBy }); // kills made before an MIA still count
    }
    out.restocked = HubRules.restock(H, sv, run.time / 60, Math.random); // STOCKroom: every way a raid ends counts (R1004)
    if (typeof Hub !== 'undefined' && Hub.questRaid) Hub.questRaid(sv, { map: typeof MapPick !== 'undefined' ? MapPick.current() : '', kills: Object.assign({}, run.killsBy, run.questKills), found: found, died: died, lit: !!run.lit }); // 2026-11-21 trader quests: kills (MIA too) and the extract
    sv.raidLong = false;
    sv.inRaid = false;
    Save.raidEnded(died); // counts, and writes the save
    return out;
  }

  function startRun(opts) {
    circle = null;
    if (opts && opts.circle) { opts = Object.assign({}, opts, { types: [], hub: false }); circle = circleCreate(opts.circle); } // 2026-11-30 The Circle (R2075): every door unlocked
    Save.setLive(!!(opts && opts.hub)); // HUB H2: a raid from the HUB writes to the save; a Test run (START button) does not
    blackout(0); closeT = 0; lastCause = null; groanHp = null; groanT = 0; // 2026-11-26: a new run, nothing has hurt you yet
    if (typeof Jukebox !== 'undefined') Jukebox.stop(); // 2026-11-22: no HUB music in a raid
    noLock = !!(opts && opts.noLock);
    Sfx.ensure();
    // 2026-11-18 (R657, Ring Station): a map with several starts (level.playerStarts) starts at one of them, picked at random
    // each run; opts.start or ?start=N forces one (tests). playerStart then holds the pick, so the menu and resets use it too.
    var starts = LEVEL.playerStarts || [];
    if (starts.length) {
      var qs = /[?&]start=(\d+)/.exec(location.search), si = opts && opts.start != null ? opts.start : qs ? +qs[1] : Math.floor(Math.random() * starts.length);
      startIndex = Math.max(0, Math.min(starts.length - 1, si)); LEVEL.playerStart = starts[startIndex];
    }
    // 2026-11-20 Airlock Sets (R901 to R911, rules/airlocks.js): on a map whose airlocks are tagged Set A / Set B, the run starts
    // at one picked with equal chance (Set A, or either set with the map rule spawnEitherSet); opts.airlock or ?airlock=<door id>
    // forces one (tests). LEVEL.airRoles says which set is sealed and which is open; LEVEL.airCalled is where extraction was called.
    var qa = /[?&]airlock=([^&]+)/.exec(location.search);
    // 2026-11-27 (Laurent): a save's first raid on The RIG starts facing the map sign (CONFIG.firstRaidSign, save.signStarts)
    var mf = typeof MapPick !== 'undefined' && MapPick.current ? MapPick.current() : null, fr = (CONFIG.firstRaidSign || {})[mf] || null;
    var sv = Save.live() ? Save.current() : null;
    if (fr && !/[?&]firstraid\b/.test(location.search) && !(sv && !(sv.signStarts || {})[mf])) fr = null;
    if (fr && opts && opts.airlock) fr = null;
    if (fr && sv) { sv.signStarts = sv.signStarts || {}; sv.signStarts[mf] = true; Save.write(); }
    if (sv && typeof Onboarding !== 'undefined') Onboarding.step('raid'); // 2026-11-27: the Prologue's Start a Raid
    var sd = AirlockRules.roll(LEVEL, Math.random, (fr && fr.airlock) || (opts && opts.airlock) || (qa && decodeURIComponent(qa[1])));
    LEVEL.airRoles = AirlockRules.roles(LEVEL, sd); LEVEL.airCalled = null;
    if (sd) LEVEL.playerStart = AirlockRules.spawnSpot(LEVEL, sd, CONFIG.airlocks.spawnInset);
    statFx(), Player.reset(player, circle ? circleSpawnPoint() : LEVEL.playerStart);
    if (fr) { // turn to the sign (a wall sign is a fixture; the loader moved it onto the wall face)
      var sg = (LEVEL.fixtures || []).concat(LEVEL.props || []).filter(function (p) { return p.id === fr.sign; })[0];
      if (sg) { player.yaw = Math.atan2(-(sg.x - player.x), -(sg.z - player.z)); player.pitch = 0; }
    }
    // Locked, Blocked and Disabled doors are fixed in the level (2026-11-22: no Disabled door is rolled any more,
    // CONFIG.doors.lockedChance 0; the Torch and the Welder Disable doors in play). opts.types: [{ id, type, level }] forces them all; opts.locked: [ids] (old tests) makes those doors Disabled
    var C = CONFIG.doors;
    var types = opts && opts.types ? opts.types : opts && opts.locked ? opts.locked.map(function (id) { return { id: id, type: 'disabled' }; })
      : DoorRules.runTypes(LEVEL.doors.filter(function (d) { return !d.seam && !d.elevator; }), LEVEL.noDisabled ? 0 : C.lockedChance, LEVEL.neverLock || C.neverLock, Math.random); // noDisabled: the map's rules.noDisabledDoors (2026-11-19, The RIG)
    Doors.reset(types);
    Elevator.reset(); // F4: cars at their start floor, doors shut, locked until the Level 1 key (R109)
    Hazards.reset();
    FuelSpill.reset();
    PlanterFire.reset();
    WaterFx.reset();
    Glass.reset();
    glowReset();
    Power.reset(); Power.blackoutReset(LEVEL); applyPower(); // brief v0.57: every fusebox on at the start; 2026-11-30: blackouts on a map with rules.blackouts (Moondocks)
    Sfx.startBed(Power.on(myFloor())); // sound pass 1: the Dread bed [R282], restarted each run
    // R280: a world sound with a closed door between it and the player is muffled (not when any open way connects them)
    Sfx.setOcclusion(function (x, z, spaces) {
      var ps = LevelGraph.spaceAt(LEVEL, player.x, player.z); if (!ps) return false;
      var ss = spaces && spaces.length ? spaces : [(LevelGraph.spaceAt(LEVEL, x, z) || {}).id];
      return !ss.some(function (s) { return !s || s === ps.id || NavRules.route(LEVEL, ps.id, s, Doors.passable) !== null; });
    });
    // F5 (R625): sounds on another floor reach you through an opening (shaft, open elevator) or, loud ones, through the floor
    hearDoors = FloorSound.hearPass(LEVEL, Doors.passable, elevOpen); hearAll = FloorSound.hearPass(LEVEL, null, elevOpen);
    Sfx.setPlacer(function (at, range) { return FloorSound.place(LEVEL, CONFIG.floorLinks.sound, player, at, range, soundPath, SoundKit.falloff); });
    Look.reset(Math.random, circle ? { allOn: true } : opts && opts.lights); // 2026-11-30 The Circle (R2090): every lamp on // R125: lamps off / faulty change every run; opts.lights forces some (tests)
    Astropods.reset();
    Spawner.reset();
    lastMood = null;
    Director.reset(opts); // D1: the phase machine (seed from ?seed=N, or opts.seed for tests)
    Pirates.reset();
    Centipedes.reset();
    Leeches.reset();
    Whipfins.reset(); whipReset(); // 2026-11-27
    Stalkers.reset(); // 2026-11-30
    Moths.reset();
    EggClusters.reset(); // E3: placed again on the first frame of the run
    GoreBurst.clear(); // 2026-11-28: no blood left from the last run
    BleedFx.clear();
    Roaches.reset(); // R3: spawned once, when the run starts on the loaded map (R609)
    Larvae.reset(); // V3 (2026-11-22): Astropod Larvae and Mothmaggots placed, 6 to 12 a room (Registree can turn each kind off)
    if (circle) { Roaches.clear(); Larvae.clear(); EggClusters.removeAll(); } // 2026-11-30 The Circle (R2075): creatures off (the rest: noSpawn)
    BulletFX.reset();
    CutFX.reset();
    closeInv(true);
    // HUB H3: a raid from the HUB starts with the save's loadout (the start kit fills only what is empty, R989); a Test run with the test kit
    var hubSave = opts && opts.hub ? Save.current() : null, startArmour = hubSave ? applyLoadout(hubSave.loadout, true) : circle ? circleKit() : testKit(); // 2026-11-30 The Circle: the class kit
    // 2026-11-28 (Laurent: "Make the Jar of Soil spawn 100% of the time while the An Important Document quest is active"): an active
    // quest's raid.sureLoot keys are never emptied on their placed Free loot spots (CONFIG.loot.emptyChance)
    Loot.setSure(hubSave && window.QuestRules ? QuestRules.activeOn(CONFIG.hub.quests.list, hubSave).reduce(function (a, d) { return a.concat((d.raid && d.raid.sureLoot) || []); }, []) : []);
    // 2026-11-28 (Laurent): an active quest's shelfBoost entries raise one item's chance on a Sector's shelves (A Poor Sick Child)
    Loot.setBoosts(hubSave && window.QuestRules ? QuestRules.activeOn(CONFIG.hub.quests.list, hubSave).reduce(function (a, d) { return a.concat(d.shelfBoost || []); }, []) : []);
    // 2026-11-28 (Laurent): once An Important Document is done, The RIG's Guard Room, Admin and Office Keys lie on their spots every third raid only (keyRounds)
    Loot.setKeyOff(hubSave && !LEVEL.hub && window.QuestRules ? QuestRules.keyRound(CONFIG.hub.quests.list, hubSave, (LEVEL.keyMap && LEVEL.keyMap.file) || '') : []);
    Loot.reset(opts && opts.rand ? opts.rand : Math.random);
    Pickups.reset(); // 2026-11-19: the map's ammo spots as loose ammo items on the floor (after Loot.reset, which clears the floor)
    held = null; HeldView.hide(); Weapons.holster(false); // a held item is lost with the run
    Smoking.reset(); Smoking.setLook(lighterLook()); lighterOut = false; // R431; 2026-11-24: the save's lighter colour
    Cola.reset(); Food.reset(); // 2026-11-21: no can in hand, no tossed cans left (2026-11-28: nor food, nor tossed bottles)
    if (window.Watch) Watch.reset(); // 2026-11-18
    if (window.AimGlow) AimGlow.set(null); // 2026-11-19: no glow left from the last run
    clearFlights(); LightSticks.reset(); // 2026-11-22: no placed light sticks left from the last run
    HealthRules.reset(player); player.using = null;
    armour = null; setArmour(startArmour); // R410: test runs may start with armour (testKit); a HUB raid with the save's
    Stamina.reset(); // a new run starts with a full bar
    run = newRun(); mercShots = {}; // 2026-11-17: Trust Factor shot memory, per run
    run.locked = types.map(function (t) { return t.id + ' ' + t.type; });
    if (hubSave && !LEVEL.hub) try { localStorage.setItem('dto.raidMap', MapPick.current()); } catch (e) {} // walkable HUB: the terminal's START RAID goes back to it
    if (hubSave) { // HUB H3: what you bring in is marked, so only what you find gives XP (R996); the save is marked in raid (R997)
      run.hub = true; run.brought = markBrought();
      hubSave.inRaid = true; Save.write();
    }
    if (window.QuestRaid) { if (hubSave) QuestRaid.start(hubSave, opts && opts.rand); else QuestRaid.clear(); } // 2026-11-21 trader quests: spawns and repair spots
    run.noLight = hubSave && window.QuestRaid && QuestRaid.noLight ? QuestRaid.noLight() : []; // 2026-11-27 (Fear Factor): quests wanting this raid with no flashlight
    Weapons.lightsOff(run.noLight.length > 0);
    if (circle) { circle.noSpawnWas = noSpawn; noSpawn = true; circleBotsStart(); if (typeof Circle !== 'undefined') Circle.begin(circle.m); }
    if (circle && circle.watch) { circle.godWas = god; god = true; if (typeof BigScreen !== 'undefined') BigScreen.begin(circle.m); } // BigScreen: nothing hurts the camera // 2026-11-30 The Circle: no Astropods, Pirates, Centipedes, Moths, Leeches, Egg Clusters
    Playtest.start();
    Input.resetPad(); Input.clearLean(); padTarget = '';
    hurtFlash = 0; fireFlash = 0; shockFlash = 0; biteFlash = 0; biteKicks = []; biteChunks = [];
    camera.fov = baseFov(); camera.updateProjectionMatrix();
    state = 'playing';
    headChanged(); // 2026-11-21: the EVA muffle and the visor edge only during a raid
    UI.show(null);
    // What this run added (loot, Roaches, lamp rolls), in every variant (the shaft's clip, the flashlight's shadow): about 0.3 s
    Loot.update(0, null); // 2026-11-24 performance: the container batches built now, as the first frame would build them, so the warm-up covers them (their shadow shaders were built on the first flashlight switch-on)
    var probesIn = creatureProbes(true); // 2026-11-24: one of each creature model in the warm-up only (out of sight below the floor)
    try { warmInfo.run = Look.warmUp(Object.keys(floorGroups).map(function (k) { return floorGroups[k]; }), true); } finally { creatureProbes(false); }
    warmInfo.run.probes = probesIn; shadowWarm = true;
    if (!noLock) lock();
  }

  // Test key K: max spawn rate on/off (also un-pauses spawning)
  function setMaxSpawn(on) {
    Spawner.setMaxRate(on);
    if (on) { noSpawn = false; UI.setNoSpawn(false); }
    UI.setMaxSpawn(on);
    UI.toast(on ? 'MAX SPAWN RATE ON' : 'MAX SPAWN RATE OFF');
  }

  // ---- M4: inventory, containers, meds ----
  function ammoStack(family, n, variant) { return LootRules.ammoItem(CONFIG.loot, family, n, variant); }
  // R396 a: an ammo stack dropped on a weapon in hand (inventory IN HAND bar): its kind is favoured; the weapon in hand
  // reloads with it at once (a reload is still a reload: same time, sprint cancels it). Returns false for a wrong type.
  function loadAmmo(it, slot) {
    var hd = Weapons.hudInfo().hands[slot];
    var fv = hd && it.kind === 'ammo' && (hd.ammo === it.family || hd.multi) ? Weapons.setFavour(slot, it.variant || '', hd.multi ? it.family : undefined) : false;
    if (!fv) { Sfx.deny(); return false; }
    UI.toast(LootRules.ammoName(CONFIG.loot, it) + (hd.multi ? ' FOR SET ' + fv + ': ' : ' FAVOURED: ') + hd.name); Sfx.pickup(); // 2026-11-21 the Hydra takes any type; drops alternate set 1, set 2 (Laurent)
    return true;
  }
  // R396: a weapon item keeps the kinds of the rounds loaded in it and its favoured kind
  function keepKinds(item, st) {
    var hs = Weapons.slotsInfo()[Weapons.index(Weapons.current())]; if (hs && hs.rounds && hs.rounds.hydra) { item.rounds = hs.rounds; return item; } // 2026-11-21 the Hydra: both sets
    if (st && CombatRules.syncRounds(st, Weapons.config())) { item.rounds = st.rounds.slice(0, st.mag); item.favour = st.favour || ''; } return item; }
  function addAmmo(family, n) { return InvRules.addAmmo(inv, family, n, CONFIG.loot.stackLimit, ammoStack, CONFIG.loot.cellSize); }
  function ammoTotals() { var o = {}; Object.keys(CONFIG.loot.ammoFound).forEach(function (f) { o[f] = InvRules.ammoTotal(inv, f); }); return o; } // R386: every ammo type

  // You hold 2 weapons at most [FIXED]. A picked-up weapon goes to a free slot (if you don't already hold
  // that weapon); otherwise it goes in the grid like any other item.
  function takeWeapon(it) {
    if (it.kind === 'ammo') run.ammoFound += it.count;
    if (it.kind !== 'weapon' || Weapons.full() || Weapons.has(it.weapon)) return false;
    var i = Weapons.give(it.weapon, it.mag || 0, it.rounds, it.favour, it.attach);
    UI.toast(CONFIG.weapons[it.weapon].name + ': KEY ' + (i + 1) + (it.mag ? '' : ' (EMPTY)'));
    Sfx.item('pickup', it); // 2026-11-25: the item's own sound (was Sfx.pickup)
    return true;
  }

  // Double-click a weapon in the grid: it goes to a free slot, or swaps with the weapon in hand,
  // which goes into the grid (where the other one was, or any free spot) with its rounds still loaded.
  function equipFromGrid(it) {
    if (it.kind !== 'weapon' || player.using) return false;
    if (!Weapons.full() && !Weapons.has(it.weapon)) {
      InvRules.remove(inv, it);
      Weapons.equip(Weapons.give(it.weapon, it.mag || 0, it.rounds, it.favour, it.attach));
      return true;
    }
    var cur = Weapons.current(), st = Weapons.state();
    var old = keepKinds(LootRules.weaponItem(CONFIG.loot, cur, st.mag), st);
    var oa = Weapons.attachAt(Weapons.index(cur)); if (oa) old.attach = oa; // 2026-11-17: its attachments go with it
    var x = it.x, y = it.y, rot = it.rot, g0 = InvRules.gridOf(inv, it) || inv; // R420: it may sit in the worn grid
    InvRules.remove(inv, it);
    if (!InvRules.place(g0, old, x, y, rot) && !InvRules.place(g0, old, x, y, !rot) && !InvRules.autoAdd(inv, old, CONFIG.loot.stackLimit)) {
      InvRules.place(g0, it, x, y, rot);
      UI.toast('NO ROOM FOR ' + CONFIG.weapons[cur].name); Sfx.deny();
      return false;
    }
    Weapons.replaceCurrent(it.weapon, it.mag || 0, it.rounds, it.favour, it.attach);
    return true;
  }

  // Test key L (test only, not in the final game): a random other weapon in hand, full magazine,
  // and its family's grid ammo topped up to 2 magazines' worth (if there's room)
  function randomWeapon() {
    var pool = CONFIG.weaponTest.loadout.filter(function (id) { return id !== Weapons.current() && !Weapons.has(id); });
    var id = pool[Math.floor(Math.random() * pool.length)];
    Weapons.replaceCurrent(id);
    var cfg = Weapons.config();
    if (cfg.family !== 'melee') {
      var need = Weapons.startReserve([id])[cfg.ammo], have = InvRules.ammoTotal(inv, cfg.ammo);
      if (have < need) addAmmo(cfg.ammo, need - have);
    }
    if (invOpen) InvUI.render();
    UI.toast('TEST: ' + cfg.name);
  }

  // R39: a discarded item falls on the floor in front of you; E picks it up again
  function discard(it) {
    InvRules.remove(inv, it);
    if (state === 'hub' || state === 'walk') { dropAt(it); return; } // HUB H3: no floor in the HUB (walkable HUB too, for now)
    var fx = -Math.sin(player.yaw), fz = -Math.cos(player.yaw), dd = CONFIG.loot.dropDistance;
    var x = player.x + fx * dd + (Math.random() - 0.5) * 0.3, z = player.z + fz * dd + (Math.random() - 0.5) * 0.3;
    if (!LevelGraph.spaceAt(LEVEL, x, z) || restAt(x, z, player.y || 0) === null) { x = player.x; z = player.z; } // 2026-11-29: not into a tall piece
    Loot.drop(it, x, z, { near: player.y || 0 });
    UI.toast('DROPPED'); Sfx.thunk();
  }
  // Round 53: the key in your hand, if you hold one; and its name ("Level 1 key", or a unique key's name)
  function heldKey() { return held && held.item.kind === 'key' ? held.item : null; }
  // 2026-11-23 (Laurent): a keycard works from the inventory (grid, worn grid, Keycard Wallet), no need to hold it; the one in hand is tried first
  function findKey(test) {
    var h = heldKey(); if (h && test(h)) return h;
    var all = InvRules.allItems(inv);
    for (var i = 0; i < all.length; i++) if (all[i].kind === 'key' && test(all[i])) return all[i];
    return null;
  }
  function doorKey(d) { return findKey(function (k) { return DoorRules.keyFits(d.state, k); }); }
  // The swipe still plays: a key not in hand comes out for it (weapon down, the card in the right hand) and goes back after
  function keyStart(k) {
    if (held && held.item === k) return;
    if (held) putAway(true);
    run.keyShown = k; run.keyWasHolstered = Weapons.holstered(); Weapons.holster(true); HeldView.show(k);
  }
  // 2026-11-28 (Laurent, R1875): a repair brings the tool up the same way (weapon down, the Multitool in the right hand, CONFIG.held.repairWork)
  function toolStart(t) {
    if (!t || run.toolShown === t) return;
    if (run.toolShown) toolStop();
    if (held || run.keyShown) return; // something already in hand (a can, a card mid-swipe): it stays, the repair goes on [CLAUDE]
    run.toolShown = t; run.toolT = 0; run.toolWasHolstered = Weapons.holstered(); Weapons.holster(true); HeldView.show(t);
  }
  function toolStop() {
    if (!run.toolShown) return;
    run.toolShown = null; run.toolT = 0;
    if (!held && !run.keyShown) { HeldView.hide(); if (!run.toolWasHolstered) Weapons.holster(false); }
  }
  function keyStop() {
    run.keyDoor = null; run.keyElev = null; run.keyT = 0;
    if (run.keyShown) { run.keyShown = null; if (!held) { HeldView.hide(); if (!run.keyWasHolstered) Weapons.holster(false); } }
  }
  // 2026-11-28 (Laurent): a keycard has CONFIG.keycards.uses swipes; the last one throws it away (wherever it is: hand, grid,
  // worn bag, quick slot, a Keycard Wallet or other Storage inside them). Returns the toast text for the unlock.
  function spendKey(k, what) {
    var stash = CONFIG.loot.containers.stash.needsKey;
    if (!k || !KeycardRules.wears(k, stash)) return what;
    var left = KeycardRules.spend(CONFIG.keycards, k, stash);
    if (left > 0) { if (invOpen) InvUI.render(); return what + ' (' + left + (left === 1 ? ' USE' : ' USES') + ' LEFT)'; }
    if (held && held.item === k) { held = null; HeldView.hide(); Weapons.holster(false); }
    (function out(g) {
      if (!g) return false;
      if (InvRules.remove(g, k)) return true;
      var list = g.items.concat(g.worn ? [g.worn] : [], g.wallet ? [g.wallet] : [], (g.quick || []).filter(Boolean));
      for (var i = 0; i < list.length; i++) if (list[i] && list[i].inner && out(list[i].inner)) return true;
      return false;
    })(inv);
    if (invOpen) InvUI.render();
    return what + ': ' + keyLabel(k).toUpperCase() + ' USED UP';
  }
  function keyLabel(k) { return k.unique ? k.unique : 'Level ' + (k.level || 1) + ' key'; }
  function itemName(it) {
    if (it.kind === 'key') return keyLabel(it);
    if (it.kind === 'ammo') return it.count + ' ' + LootRules.ammoName(CONFIG.loot, it);
    if (it.kind === 'med') return CONFIG.meds[it.rarity][it.med].name || it.rarity + ' med'; // 2026-11-17: Laurent's med names
    if (it.kind === 'weapon') return CONFIG.weapons[it.weapon].name;
    if (it.kind === 'loot' && it.stack && it.count > 1) return it.count + ' ' + it.name;
    if (it.kind === 'storage') return it.name; // Storage items (the prompt read 'epic storage (???)')
    if (it.kind === 'loot') return it.name; // Round 54: named Upgrade, Bio and Valuable items
    return it.rarity + ' ' + CONFIG.loot.categoryName[it.cat].toLowerCase() + ' (???)';
  }
  function pickUp(dt0) {
    var it = dt0.item;
    if (it.kind === "weapon" && it.weapon === "shiv" && Weapons.returnShiv()) { var stuck = dt0.stuck; Loot.pick(dt0); if (stuck) Sfx.shivPull(); else Sfx.pickup(); UI.toast("SHIV BACK IN ITS SLOT"); return true; } // R200; 2026-11-18: pulled out of a surface
    if (takeWeapon(it) || InvRules.autoAdd(inv, it, CONFIG.loot.stackLimit)) { var st2 = dt0.stuck; Loot.pick(dt0); if (st2) Sfx.shivPull(); else Sfx.item('pickup', it); UI.toast('PICKED UP'); return true; } // 2026-11-25: the item's own pickup sound
    UI.toast('INVENTORY FULL'); Sfx.deny(); return false;
  }

  // Debug (Laurent, 2026-11-16): a random flashlight, full charge, not the one equipped; into the grid, or at your feet when it's full
  function giveRandomLight() {
    if (state !== 'playing') return null;
    var ids = CONFIG.loot.items.light.map(function (d) { return d.id; }).filter(function (id) { return !gear || id !== gear.item; });
    var it = LootRules.pickItem(CONFIG.loot, 'light:' + ids[Math.floor(Math.random() * ids.length)]);
    it.charge = 1; Playtest.flag('give flashlight ' + it.item);
    if (InvRules.autoAdd(inv, it, CONFIG.loot.stackLimit)) UI.toast(it.name.toUpperCase() + ' ADDED');
    else { dropAt(it); UI.toast('INVENTORY FULL: ' + it.name.toUpperCase() + ' AT YOUR FEET'); }
    if (invOpen) InvUI.render();
    return it.item;
  }

  // ---- 2026-11-16 (R369): flashlights in the equipment slot ----
  // Each light keeps its own charge (it.charge, R369c): the battery the Look runs is the equipped light's. No light = T does nothing.
  function isLight(it) { return !!it && it.kind === 'loot' && it.cat === 'light'; }
  function setGear(it) {
    if (gear && !(gear.charge < 0)) gear.charge = Look.charge().charge; // the light going out of the slot keeps what is left (-1: it has no battery)
    gear = it || null;
    if (gear) { if (gear.charge === undefined) gear.charge = CONFIG.flashlights.foundCharge; Look.charge(gear.charge); }
    Look.setGear(gear ? CONFIG.flashlights.stats[gear.item] || {} : null);
    if (invOpen) InvUI.render();
  }
  // A light into the slot from the grid ('inv') or a container ('box': the caller has taken it out already). The light that was
  // there goes where the new one was in the grid, else any free spot, else the open container, else the floor.
  function equipGear(it, from) {
    if (!isLight(it) || player.using || !invLive()) { Sfx.deny(); return false; }
    var old = gear, spot = from === 'inv' ? spotOf(it) : null;
    if (from === 'inv') InvRules.remove(inv, it);
    setGear(it);
    if (old) {
      var ok = spot && (InvRules.place(inv, old, spot.x, spot.y, spot.rot) || InvRules.place(inv, old, spot.x, spot.y, !spot.rot));
      if (!ok) ok = InvRules.autoAdd(inv, old, CONFIG.loot.stackLimit);
      if (!ok && openBox) { Loot.put(openBox, old); ok = true; }
      if (!ok) { dropAt(old); UI.toast('NO ROOM: ' + old.name.toUpperCase() + ' DROPPED'); }
    }
    var mnt = headCover().mount; UI.toast((mnt === 'helmet' ? 'LIGHT ON HELMET: ' : mnt === 'face' ? 'LIGHT ON MASK: ' : 'FLASHLIGHT: ') + it.name.toUpperCase()); Sfx.swap(); // 2026-11-21
    return true;
  }
  // Where an item taken off an equipment slot goes. to: 'floor' (the caller drops it), { x, y, rot } a spot in your grid, { fn } the
  // inventory screen places it (2026-11-27, Laurent: gear moved anywhere: into a Storage item, an open case, the container, the
  // stash; fn(it) returns false when it does not fit), or nothing (first free spot)
  function slotOut(it, to) {
    if (to === 'floor') return true;
    if (to && to.fn) return !!to.fn(it);
    if (to && to.x !== undefined) return InvRules.place(inv, it, to.x, to.y, to.rot);
    return InvRules.autoAdd(inv, it, CONFIG.loot.stackLimit);
  }
  // The light out of the slot. to: { x, y, rot } a grid spot, 'floor', or nothing (first free spot). Returns false when it can't go there.
  function unequipGear(to) {
    if (!gear || player.using) { Sfx.deny(); return false; }
    var it = gear;
    setGear(null);
    var ok = slotOut(it, to);
    if (!ok) { setGear(it); UI.toast('NO ROOM'); Sfx.deny(); return false; }
    if (to === 'floor') discard(it); else Sfx.swap();
    if (invOpen) InvUI.render();
    return true;
  }

  // ---- 2026-11-16 (R410 to R416): armour in the ARMOUR slot. Its layer is player.armourHp (HealthRules.damage uses it after the
  // med extra bars); the item keeps its share (it.armour, 0..1) when it leaves the slot. Armour Level while the layer lasts (R412 b).
  function isArmour(it) { return !!it && it.kind === 'loot' && it.cat === 'armour'; }
  function armourStats(it) { return (it && CONFIG.armour.stats[it.item]) || { hp: 0, level: CONFIG.player.armourLevel }; }
  function armourFull(it) { return armourStats(it).hp; } // 2026-11-16: stats in HP (were bars)
  function armourLevel() { return !armour ? CONFIG.player.armourLevel : player.armourHp > 0 || armourStats(armour).hp === 0 ? armourStats(armour).level : CONFIG.armour.brokenLevel; } // R420: no layer = the level always counts
  function syncArmour() {
    if (!armour || player.armourMax <= 0) return;
    var sh = Math.max(0, player.armourHp / player.armourMax);
    if (sh !== armour.armour) { armour.armour = sh; if (invOpen) InvUI.render(); } // hit with the inventory open: its health strip follows
  }
  function setArmour(it) {
    syncArmour();
    armour = it || null;
    if (armour) { if (armour.armour === undefined) armour.armour = CONFIG.armour.foundHealth; player.armourMax = armourFull(armour); player.armourHp = armour.armour * player.armourMax; }
    else { player.armourMax = 0; player.armourHp = 0; }
    if (invOpen) InvUI.render();
  }
  // Where a piece of equipment that leaves its slot goes: the spot it came from in the grid, any free spot, the open container, the floor
  function stowOld(old, spot) {
    var ok = spot && (InvRules.place(inv, old, spot.x, spot.y, spot.rot) || InvRules.place(inv, old, spot.x, spot.y, !spot.rot));
    if (!ok) ok = InvRules.autoAdd(inv, old, CONFIG.loot.stackLimit);
    if (!ok && openBox) { Loot.put(openBox, old); ok = true; }
    if (!ok) { dropAt(old); UI.toast('NO ROOM: ' + itemName(old).toUpperCase() + ' DROPPED'); }
  }
  function equipArmour(it, from) {
    if (!isArmour(it) || player.using || !invLive()) { Sfx.deny(); return false; }
    var old = armour, spot = from === 'inv' ? spotOf(it) : null;
    if (from === 'inv') InvRules.remove(inv, it);
    setArmour(it);
    if (old) stowOld(old, spot);
    UI.toast('ARMOUR: ' + it.name.toUpperCase()); Sfx.swap();
    return true;
  }
  function unequipArmour(to) {
    if (!armour || player.using) { Sfx.deny(); return false; }
    var it = armour;
    setArmour(null);
    var ok = slotOut(it, to);
    if (!ok) { setArmour(it); UI.toast('NO ROOM'); Sfx.deny(); return false; }
    if (to === 'floor') discard(it); else Sfx.swap();
    if (invOpen) InvUI.render();
    return true;
  }

  // Debug panel, Helmets group (index.html #dbgHelmets): wear any piece, take them off, the visor edge on or off
  function helmetDebug() {
    var box = document.getElementById('dbgHelmets'); if (!box) return;
    var ids = CONFIG.loot.items.helmet.map(function (d) { return d; });
    box.innerHTML = '<label><input id="dbgVisor" type="checkbox"' + (CONFIG.helmets.visor.on !== false ? ' checked' : '') + '> Visor edge on screen</label>' +
      ids.map(function (d) { return '<button type="button" data-helm="' + d.id + '">' + d.name + '</button>'; }).join(' ') + ' <button type="button" id="dbgHelmOff">Take headgear off</button>';
    document.getElementById('dbgVisor').addEventListener('change', function (e) { CONFIG.helmets.visor.on = e.target.checked; headChanged(); });
    Array.prototype.forEach.call(box.querySelectorAll('[data-helm]'), function (b) { b.addEventListener('click', function () {
      if (state !== 'playing' && state !== 'paused') { UI.toast('START A RUN FIRST'); return; }
      var id = b.getAttribute('data-helm'); DTO.helmet(id); Playtest.flag('wear ' + id); // 2026-11-26: a mask goes onto the worn helmet when it takes one
    }); });
    document.getElementById('dbgHelmOff').addEventListener('click', function () { if (helmet) unequipHead(); });
  }
  // ---- 2026-11-21 (helmets-build-plan.md, R1105 to R1111): helmets and the Welder Mask; 2026-11-26 (Laurent): one HEADGEAR slot ----
  // Armour Level only (CONFIG.helmets.stats). What is worn in HEADGEAR is a helmet or a mask alone. A mask dropped on a helmet that
  // leaves the face bare goes onto it (R1530), like an attachment on a gun: the pair is one item (helmet.mask), taken off, dropped,
  // stashed and sold together; the MASK box under HEADGEAR takes it off again. The head light (gear) is attached to the worn piece:
  // putting on a piece with no light of its own keeps the worn light on it; a piece with its own light (it.headLight) brings it,
  // and the light you had goes with the piece taken off. Taking off the piece takes its light and its mask with it.
  function isHelmet(it) { return !!it && it.kind === 'loot' && it.cat === 'helmet' && !!HelmetRules.slotOf(CONFIG.helmets, it.item); } // goes in HEADGEAR
  function isMask(it) { return !!it && it.kind === 'loot' && it.cat === 'helmet' && HelmetRules.slotOf(CONFIG.helmets, it.item) === 'mask'; }
  function takesMask(h0) { return !!h0 && isHelmet(h0) && !isMask(h0) && HelmetRules.canMask(CONFIG.helmets, h0.item, 'weldingMask') === ''; }
  function wornMask() { return helmet && !isMask(helmet) ? helmet.mask || null : null; }
  function headCover() { return HelmetRules.coverOf(CONFIG.helmets, helmet); }
  // The head pieces changed: the EVA muffle, the visor edge on screen, the inventory
  function headChanged() {
    var c = headCover(), live = state === 'playing' || state === 'paused' || state === 'closing'; // only in a raid
    if (Sfx.setMuffle) Sfx.setMuffle(c.muffle && live);
    if (window.Visor) Visor.set(live ? c.visor : null);
    if (invOpen) InvUI.render();
  }
  // Your headgear's Armour Level against a head hit from `from` (a Pirate's shot, R1105, R1106). The player faces -z at yaw 0.
  function playerHeadLevel(from) {
    var H = CONFIG.helmets, z = HelmetRules.zone(-Math.sin(player.yaw), -Math.cos(player.yaw), player.x, player.z, from && from.x, from && from.z, H.faceArc);
    return HelmetRules.headLevel(headCover(), z);
  }
  function takeLight() { var l = gear; if (l) setGear(null); return l; } // setGear keeps the light's charge on it
  function smokingBlocks(coverFace) { if (held && (held.smoking || held.cola || held.food) && coverFace > 0) { UI.toast('PUT IT AWAY FIRST'); Sfx.deny(); return true; } return false; } // R1106
  // A loose mask from an older save's FACE slot (or the faceStartWith test kit): onto the worn helmet when it takes one, worn alone
  // when nothing is worn, else into your grid (the stash when the grid is full)
  function wearOldFace(m) {
    if (!m) return;
    if (!helmet) { helmet = m; return; }
    if (takesMask(helmet) && !helmet.mask && isMask(m)) { helmet.mask = m; return; }
    if (!InvRules.autoAdd(inv, m, CONFIG.loot.stackLimit) && Save.current()) InvRules.autoAdd(Save.current().stash, m, CONFIG.loot.stackLimit);
  }
  // Put `it` on in HEADGEAR. A mask with a helmet worn goes onto that helmet (maskOnto). A helmet put on over a mask worn alone
  // takes the mask onto it when it can (R1530); otherwise what was worn comes off (into the grid at the new piece's spot).
  function equipHead(it, from) {
    var H = CONFIG.helmets;
    if (!isHelmet(it) || player.using || !invLive()) { Sfx.deny(); return false; }
    if (isMask(it) && helmet && !isMask(helmet)) return maskOnto(helmet, it, from);
    if (smokingBlocks(HelmetRules.coverOf(H, it).face || 0)) return false;
    var old = helmet, spot = from === 'inv' ? spotOf(it) : null;
    var keepMask = !!old && isMask(old) && !isMask(it) && !it.mask && takesMask(it);
    if (from === 'inv') InvRules.remove(inv, it);
    var own = it.headLight || null; delete it.headLight;
    helmet = it;
    if (own) { var cur = takeLight(); if (cur) { if (old && !keepMask) old.headLight = cur; else stowOld(cur, null); } setGear(own); } // one head light at a time
    if (keepMask) it.mask = old;
    else if (old) stowOld(old, spot);
    UI.toast('HEADGEAR: ' + HelmetRules.label(it).toUpperCase()); Sfx.swap();
    headChanged();
    return true;
  }
  // A mask onto a helmet `target` (the worn one, or one in a grid). The mask on it before goes into your grid. A light the mask
  // carried goes onto the helmet when it has none, else into your grid. from 'inv': out of your grid; otherwise the caller took it out.
  function maskOnto(target, it, from) {
    var H = CONFIG.helmets, worn = target === helmet;
    if (!isMask(it) || !target || target === it || isMask(target) || !isHelmet(target) || player.using || !invLive()) { Sfx.deny(); return false; }
    if (HelmetRules.canMask(H, target.item, it.item) === 'visor') { UI.toast('THE ' + target.name.toUpperCase() + ' COVERS THE FACE: NO ROOM FOR A MASK'); Sfx.deny(); return false; }
    if (worn && smokingBlocks(HelmetRules.stats(H, it.item).face || 0)) return false;
    var spot = from === 'inv' ? spotOf(it) : null;
    if (from === 'inv') InvRules.remove(inv, it);
    var own = it.headLight || null; delete it.headLight;
    var old = target.mask || null; target.mask = it;
    if (own) { if (worn && !gear) setGear(own); else if (!worn && !target.headLight) target.headLight = own; else stowOld(own, null); }
    if (old) stowOld(old, spot);
    UI.toast(it.name.toUpperCase() + ' ON THE ' + target.name.toUpperCase()); Sfx.swap();
    headChanged();
    return true;
  }
  // The mask off the worn helmet (or off helmet item `target`, from its Dossier). to: { x, y, rot } a spot in your grid, 'floor', or
  // nothing (first free spot)
  function unequipMask(to, target) {
    var t = target || helmet, it = t && !isMask(t) ? t.mask || null : null;
    if (!it || player.using || (target && !invLive())) { Sfx.deny(); return false; }
    delete t.mask;
    var ok = slotOut(it, to);
    if (!ok) { t.mask = it; UI.toast('NO ROOM'); Sfx.deny(); headChanged(); return false; }
    if (to === 'floor') discard(it); else Sfx.swap();
    headChanged();
    return true;
  }
  // The whole HEADGEAR item off (its mask and its light come with it)
  function unequipHead(to) {
    var it = helmet;
    if (!it || player.using) { Sfx.deny(); return false; }
    var carries = !!headCover().mount;
    helmet = null;
    if (carries && gear) it.headLight = takeLight();
    var ok = slotOut(it, to);
    if (!ok) {
      helmet = it;
      if (it.headLight) { setGear(it.headLight); delete it.headLight; }
      UI.toast('NO ROOM'); Sfx.deny(); headChanged(); return false;
    }
    if (to === 'floor') discard(it); else Sfx.swap();
    headChanged();
    return true;
  }

  // An item's spot in your main grid (where an item swapped out of a slot goes back), or null when it is not there (worn grid)
  function spotOf(it) { return inv.items.indexOf(it) >= 0 ? { x: it.x, y: it.y, rot: it.rot } : null; }
  // ---- 2026-11-28 (Laurent: "Keycard wallet should be wornable all the time, as a separate slot under the bag. It's contents are also
  // shown under the bag"): the KEYCARDS slot (inv.wallet). Takes a Storage item that holds keycards only (the Keycard Wallet), worn
  // with or without a bag; its keycards open doors from there, picked-up keycards go into it first (InvRules.autoAdd).
  function equipWallet(it, from) {
    if (!InvRules.isWallet(it) || player.using || !invLive()) { Sfx.deny(); return false; }
    var old = inv.wallet, spot = from === 'inv' ? spotOf(it) : null;
    if (from === 'inv') InvRules.remove(inv, it);
    inv.wallet = it;
    if (old) stowOld(old, spot);
    UI.toast('WEARING: ' + it.name.toUpperCase()); Sfx.swap();
    if (invOpen) InvUI.render();
    return true;
  }
  function unequipWallet(to) {
    if (!inv.wallet || player.using) { Sfx.deny(); return false; }
    var it = inv.wallet;
    inv.wallet = null;
    var ok = slotOut(it, to);
    if (!ok) { inv.wallet = it; UI.toast('NO ROOM'); Sfx.deny(); return false; }
    if (to === 'floor') discard(it); else Sfx.swap();
    if (invOpen) InvUI.render();
    return true;
  }
  // ---- 2026-11-16 (R419 to R421): a Storage item worn in the BAG slot (inv.worn, see InvRules). Its grid shows under yours and
  // counts as yours: reloads take ammo from it, Q finds meds in it, what does not fit your grid goes in it. Not the Large Case.
  function equipBag(it, from) {
    if (!it || !it.inner || player.using || !invLive()) { Sfx.deny(); return false; }
    if (!InvRules.wearable(it)) { UI.toast(it.name.toUpperCase() + ' CANNOT BE WORN'); Sfx.deny(); return false; }
    var old = inv.worn, spot = from === 'inv' ? spotOf(it) : null;
    if (from === 'inv') InvRules.remove(inv, it);
    inv.worn = it;
    if (old) stowOld(old, spot);
    UI.toast('WEARING: ' + it.name.toUpperCase()); Sfx.swap();
    if (invOpen) InvUI.render();
    return true;
  }
  // to: { x, y, rot } a spot in your grid, 'floor', or nothing (first free spot). What is inside goes with it.
  function unequipBag(to) {
    if (!inv.worn || player.using) { Sfx.deny(); return false; }
    var it = inv.worn;
    inv.worn = null;
    var ok = slotOut(it, to);
    if (!ok) { inv.worn = it; UI.toast('NO ROOM'); Sfx.deny(); return false; }
    if (to === 'floor') discard(it); else Sfx.swap();
    if (invOpen) InvUI.render();
    return true;
  }

  // ---- 2026-11-16 (R411): the inventory's weapon slots. A weapon dragged onto slot i goes in hand there (the one it replaces
  // goes where the new one was, or any free spot, the container, the floor); a weapon dragged out of its slot is stowed or dropped.
  function weaponItemOf(o) { var it = LootRules.weaponItem(CONFIG.loot, o.id, o.mag); if (o.rounds) { it.rounds = o.rounds; it.favour = o.favour || ''; } if (o.attach) it.attach = o.attach; return it; }
  function weaponToSlot(it, i, from) {
    if (it.kind !== 'weapon' || player.using || !invLive()) { Sfx.deny(); return false; }
    var n = Weapons.count(), ids = Weapons.ids();
    if (i >= n) i = n; // a free slot: the next one
    if (ids.indexOf(it.weapon) >= 0 && ids[i] !== it.weapon) { UI.toast('ALREADY IN HAND: ' + CONFIG.weapons[it.weapon].name); Sfx.deny(); return false; }
    if (i < n && Weapons.thrownAt(i)) { UI.toast('THROWN: PICK IT UP FIRST'); Sfx.deny(); return false; }
    var spot = from === 'inv' ? spotOf(it) : null;
    if (from === 'inv') InvRules.remove(inv, it);
    if (i >= n) { Weapons.equip(Weapons.give(it.weapon, it.mag || 0, it.rounds, it.favour, it.attach)); }
    else { var old = Weapons.putAt(i, it.weapon, it.mag || 0, it.rounds, it.favour, it.attach); if (old) stowOld(weaponItemOf(old), spot); }
    UI.toast(CONFIG.weapons[it.weapon].name + ': KEY ' + (i + 1)); Sfx.swap();
    if (invOpen) InvUI.render();
    return true;
  }
  // to: { x, y, rot } a grid spot, 'floor', { fn } (slotOut), or nothing (first free spot). 2026-11-27 (Laurent: "should let the
  // player have no weapon"): the last weapon may go too; the hands are empty then (weapons.js handsSlot).
  function stowWeapon(i, to) {
    if (player.using || !invLive()) { Sfx.deny(); return false; }
    if (i >= Weapons.count() || Weapons.thrownAt(i)) { Sfx.deny(); return false; }
    var h = Weapons.hudInfo().hands[i], probe = LootRules.weaponItem(CONFIG.loot, h.id, h.mag), byFn = !!(to && to.fn);
    var spot = to === 'floor' || byFn ? null : to && to.x !== undefined ? (InvRules.canPlace(inv, probe, to.x, to.y, to.rot) ? to : null) : InvRules.findSpot(inv, probe);
    if (to !== 'floor' && !byFn && !spot) { UI.toast('NO ROOM'); Sfx.deny(); return false; }
    var it = weaponItemOf(Weapons.take(i));
    if (byFn) { // the inventory screen checked it fits; if it still does not, back in hand
      if (!to.fn(it)) { Weapons.give(it.weapon, it.mag || 0, it.rounds, it.favour, it.attach); Sfx.deny(); if (invOpen) InvUI.render(); return false; }
      Sfx.swap();
    }
    else if (to === 'floor') discard(it); else { InvRules.place(inv, it, spot.x, spot.y, spot.rot); Sfx.swap(); }
    if (invOpen) InvUI.render();
    return true;
  }

  // ---- 2026-11-17 (Laurent): weapon attachments (CONFIG.attachments, rules/attach.js). An attachment item dropped on a weapon goes
  // on it: target { slot: i } a weapon in hand, or { item: weaponItem } a weapon in a grid. from: 'inv' (your grid or worn grid)
  // or 'box' (already taken out of a container or case). What was in that slot comes off into the grid (or at your feet).
  // 2026-11-21 (Laurent): the Scavenger Light, XLS-5 Narrow and XLS-5 Wide (cat 'light') also go on a gun, in the Laser Tip's slot, with their battery
  function isAttach(it) { var d = it && CONFIG.attachments.items[it.item]; return !!(d && it.kind === 'loot' && it.cat === (d.cat || 'attachment')); }
  function attachItem(id, charge) {
    var d = CONFIG.attachments.items[id], it = d ? LootRules.pickItem(CONFIG.loot, (d.cat || 'attachment') + ':' + id) : null;
    if (it && AttachRules.powered(CONFIG.attachments, id)) it.charge = charge === undefined ? CONFIG.flashlights.foundCharge : charge;
    return it;
  }
  function attachTo(target, it, from) {
    var A = CONFIG.attachments, V = CONFIG.weaponModels.views;
    var wid = target.item ? target.item.weapon : (Weapons.hudInfo().hands[target.slot] || {}).id;
    if (!isAttach(it) || !wid || !invLive()) { Sfx.deny(); return false; }
    if (!AttachRules.fits(A, V, wid, it.item)) { UI.toast(it.name.toUpperCase() + ' DOES NOT FIT THE ' + CONFIG.weapons[wid].name); Sfx.deny(); return false; }
    var cur = target.item ? target.item.attach : Weapons.attachAt(target.slot), r = AttachRules.put(A, V, wid, cur, it.item, AttachRules.powered(A, it.item) ? (it.charge === undefined ? CONFIG.flashlights.foundCharge : it.charge) : undefined);
    if (from === 'inv') InvRules.remove(inv, it);
    if (target.item) target.item.attach = r.attach; else { Weapons.setAttach(target.slot, r.attach); giveBackReturned(); }
    if (r.old) { var back = attachItem(r.old, r.oldCharge); if (back && !InvRules.autoAdd(inv, back, CONFIG.loot.stackLimit)) dropAt(back); }
    UI.toast(it.name.toUpperCase() + ' ON THE ' + CONFIG.weapons[wid].name); Sfx.swap();
    if (invOpen) InvUI.render();
    return true;
  }
  // 2026-11-22 (Laurent): the light in the FLASHLIGHT slot straight onto a gun (target as attachTo). It keeps its charge; if it does not fit it stays equipped
  function gearToWeapon(target) {
    if (!gear || player.using || !invLive()) { Sfx.deny(); return false; }
    var it = gear;
    setGear(null);
    if (!attachTo(target, it, 'box')) { setGear(it); return false; }
    return true;
  }
  // Take the attachment in slot `att` off weapon slot i: into the grid (to { x, y, rot }, or the first free spot) or 'floor'. Returns the item or false
  function detachFrom(i, att, to) {
    if (!invLive()) return false;
    var r = AttachRules.take(Weapons.attachAt(i), att, CONFIG.attachments); if (!r.id) return false;
    var it = attachItem(r.id, r.charge); if (!it) return false;
    var ok = slotOut(it, to);
    if (!ok) { UI.toast('NO ROOM'); Sfx.deny(); return false; }
    Weapons.setAttach(i, r.attach); giveBackReturned();
    if (to === 'floor') discard(it); else Sfx.swap();
    if (invOpen) InvUI.render();
    return it; // the attachment item (truthy)
  }
  // Rounds a gun gave up (a dropClip reload, an Ext. Mag taken off a full magazine) go back into the grid
  function giveBackReturned() {
    var back = Weapons.takeReturned();
    for (var rk in back) { // key: ammo type, or 'type:kind' (a Powered / Ionized / Quantum cell goes back as its own kind)
      var rp = rk.split(':'), rf = rp[0], rv = rp[1] || '';
      var rest = InvRules.addAmmo(inv, rf, back[rk], CONFIG.loot.stackLimit, ammoStack, CONFIG.loot.cellSize, rv);
      if (rest > 0) { dropAt(ammoStack(rf, rest, rv)); UI.toast('NO ROOM: THE CELL FELL TO THE FLOOR'); }
      if (invOpen) InvUI.render();
    }
  }
  function giveAttach(id, n) { // test runs (CONFIG.attachments.startWith) and the debug hooks
    for (var k = 0; k < (n || 1); k++) { var it = attachItem(id); if (!it) return null; if (!InvRules.autoAdd(inv, it, CONFIG.loot.stackLimit)) dropAt(it); }
    if (invOpen) InvUI.render();
    return true;
  }

  // ---- 2026-11-16 (Laurent): Quick slots (inv.quick, CONFIG.inventory.quick). An item placed in one leaves the grid. Its key
  // (3 to 6) uses a med or Batteries at once and takes anything else in hand (like G); the same key again puts it back.
  // Pad: D-pad left / right step to the previous / next filled slot and do the same ("used at once", Laurent).
  function quickName(i) { return 'QUICK ' + CONFIG.inventory.quick.labels[i]; }
  // Put item it in slot i. from: 'inv' (your grid, the worn grid or another quick slot; still there) or 'box' (the caller took it out
  // of a container or case already). What was in the slot goes to the slot it came from (between quick slots), else back to the grid.
  function quickPut(it, i, from) {
    if (!invLive() || player.using) { Sfx.deny(); return false; }
    if (!InvRules.quickOk(it)) { UI.toast(it.kind === 'weapon' ? 'WEAPONS GO IN THE WEAPON SLOTS' : it.kind === 'ammo' ? 'NO AMMO IN QUICK SLOTS' : 'NO STORAGE ITEMS IN QUICK SLOTS'); Sfx.deny(); return false; }
    var Q = inv.quick, old = Q[i];
    if (old === it) return true;
    if (old && InvRules.stackable(it, old)) { // a stack onto the same kind: as much as fits joins it
      if (InvRules.merge(it, old, CONFIG.loot.stackLimit) <= 0) { Sfx.deny(); return false; }
      if (it.count <= 0) { if (from === 'inv') InvRules.remove(inv, it); }
      else if (from === 'box') stowOld(it, null);
      Sfx.swap(); if (invOpen) InvUI.render(); return true;
    }
    var fromQ = from === 'inv' ? InvRules.quickIndex(inv, it) : -1, spot = from === 'inv' && fromQ < 0 ? spotOf(it) : null;
    if (from === 'inv') InvRules.remove(inv, it);
    Q[i] = it;
    if (old) { if (fromQ >= 0) Q[fromQ] = old; else stowOld(old, spot); } // two quick slots swap
    UI.toast(quickName(i) + ': ' + itemName(it).toUpperCase()); Sfx.swap();
    if (invOpen) InvUI.render();
    return true;
  }
  // Out of slot i. to: { x, y, rot } a grid spot, 'floor', or nothing (first free spot). Returns false when it can't go there.
  function quickTake(i, to) {
    var it = inv.quick[i];
    if (!it || player.using) { Sfx.deny(); return false; }
    inv.quick[i] = null;
    var ok = slotOut(it, to);
    if (!ok) { inv.quick[i] = it; UI.toast('NO ROOM'); Sfx.deny(); return false; }
    if (to === 'floor') discard(it); else Sfx.swap();
    if (invOpen) InvUI.render();
    return true;
  }
  // A held item going back to the quick slot it came from: into the empty slot, or onto its stack there
  function quickBack(i, it) {
    var Q = inv.quick, o = Q[i];
    if (!o) { Q[i] = it; return true; }
    if (InvRules.stackable(it, o)) { InvRules.merge(it, o, CONFIG.loot.stackLimit); return it.count <= 0; }
    return false;
  }
  // The key for slot i
  function quickUse(i) {
    if (!canAct()) return false;
    if (player.using) { Sfx.deny(); return false; }
    if (colaLocked()) { if (held.quick === i && (Cola.busy() || Food.busy())) { if (Food.busy()) foodCut(); else colaCut(); } else Sfx.deny(); return true; } // 2026-11-28: a food too // 2026-11-21: an open can: its key interrupts, others wait
    if (held && held.quick === i) { // the same key again: back in its slot (a lit cigarette is flicked away, R425)
      if (held.smoking && SmokeRules.lit(Smoking.state())) { var cq = candyNow(); held = null; Smoking.discard(); Sfx.cigDragStop(); gunBack(); flickSfx(cq); run.cigsSmoked = (run.cigsSmoked || 0) + 1; }
      else putAway();
      return true;
    }
    var it = inv.quick[i];
    if (!it) { UI.toast(quickName(i) + ' IS EMPTY'); Sfx.deny(); return false; }
    quickSel = i;
    // 2026-12-02 (Laurent): nothing from a quick slot is used at once; a med or Batteries comes into your hand too and Fire uses it
    return holdItem(it, 'inv');                // in hand, like G
  }
  // D-pad left / right: the previous / next filled slot from the one in hand (or the last one stepped to)
  function quickStep(dir) {
    if (!canAct()) return false;
    var Q = inv.quick, n = Q.length, hq = held && held.quick >= 0 ? held.quick : -1, from = hq >= 0 ? hq : quickSel >= 0 ? quickSel : dir > 0 ? -1 : n;
    for (var k = 1; k <= n; k++) {
      var i = ((from + dir * k) % n + n) % n;
      if (Q[i] && i !== hq) return quickUse(i);
    }
    UI.toast(Q.some(Boolean) ? 'NO OTHER QUICK ITEM' : 'QUICK SLOTS EMPTY'); Sfx.deny();
    return false;
  }

  // R330: Batteries are used like a med and fill the flashlight's battery (CONFIG.look.flashlight.battery.item)
  // 2026-11-21: a Batteries item fills the emptier of the FLASHLIGHT slot light and the light on the gun in hand [CLAUDE: R1075]
  // 2026-11-22 (Laurent): it swaps now: the battery used goes in with its own charge (it.charge, a fresh one is full) and the one that
  // was in the light comes out into your grid (at your feet when there is no room), keeping what was left in it
  // 2026-11-28: the Apex Sight on the gun in hand is one more light it may fill (the emptiest of them)
  function fillBattery(b) {
    var g = Weapons.gunLight(), head = gear ? lightCharge({ gear: true }) : 2, gi = Weapons.hudInfo().hands.findIndex(function (x) { return x.active; });
    var at = g && gi >= 0 && g.charge < head ? { slot: gi } : gear ? { gear: true } : null;
    var sc = gi >= 0 ? lightCharge({ slot: gi, part: 'sight' }) : null, low = at ? (at.gear ? head : g.charge) : 2;
    if (sc != null && sc < 1 && sc < low) at = { slot: gi, part: 'sight' };
    if (!at) return false;
    var old = lightCharge(at);
    setLightCharge(at, b && b.charge !== undefined ? b.charge : 1);
    if (old != null && old >= 0) batteryBack(old);
    return true;
  }
  // ---- 2026-11-22 (Laurent): batteries sit in lights. A light's charge: 0..1 a battery with that much left, -1 no battery.
  // at (where the light lives): { gear: true } the FLASHLIGHT slot (Look runs it), { slot: i } the gun in hand i (attach.lightCharge),
  // { weapon: item } a gun in a grid, { item: light } a light item anywhere. A Batteries item carries its own charge (it.charge,
  // undefined = full); its charge shows on its tile and in its Dossier (2026-11-28). Batteries never stack (Laurent).
  function lightCharge(at) {
    if (!at) return null;
    if (at.gear) return gear ? (gear.charge < 0 ? -1 : Look.charge().charge) : null;
    if (at.slot !== undefined) return at.part === 'sight' ? sightCharge(Weapons.attachAt(at.slot)) : tacCharge(Weapons.attachAt(at.slot));
    if (at.weapon) return at.part === 'sight' ? sightCharge(at.weapon.attach) : tacCharge(at.weapon.attach);
    if (at.item) return at.item.charge === undefined ? CONFIG.flashlights.foundCharge : at.item.charge;
    return null;
  }
  // 2026-11-22 (Laurent): every Tactical item runs on a battery (lasers too): attach.lightCharge; an older save's laser with none: full
  function tacOn(a) { var id = a && a.tactical; return id && AttachRules.powered(CONFIG.attachments, id) ? id : null; }
  function tacCharge(a) { return tacOn(a) ? (a.lightCharge === undefined ? 1 : a.lightCharge) : null; }
  // 2026-11-28 (Laurent): the Apex Sight runs on Batteries: { slot: i, part: 'sight' } / { weapon: item, part: 'sight' } is its battery (attach.sightCharge)
  function sightOn(a) { var id = a && a.sight; return id && AttachRules.powered(CONFIG.attachments, id) ? id : null; }
  function sightCharge(a) { return sightOn(a) ? (a.sightCharge === undefined ? 1 : a.sightCharge) : null; }
  function setLightCharge(at, c) {
    if (at.gear) { if (!gear) return false; gear.charge = c; Look.charge(Math.max(0, c)); }
    else if (at.part === 'sight' && at.slot !== undefined) { var sa = Weapons.attachAt(at.slot); if (!sightOn(sa)) return false; sa.sightCharge = c; Weapons.setAttach(at.slot, sa); }
    else if (at.part === 'sight' && at.weapon) { var sw = AttachRules.copy(at.weapon.attach); if (!sightOn(sw)) return false; sw.sightCharge = c; at.weapon.attach = sw; }
    else if (at.slot !== undefined) { var a = Weapons.attachAt(at.slot); if (!tacOn(a)) return false; a.lightCharge = c; Weapons.setAttach(at.slot, a); }
    else if (at.weapon) { var wa = AttachRules.copy(at.weapon.attach); if (!tacOn(wa)) return false; wa.lightCharge = c; at.weapon.attach = wa; }
    else if (at.item) at.item.charge = c;
    else return false;
    return true;
  }
  function batteryOf(c) { var b = LootRules.pickItem(CONFIG.loot, 'upgrade:' + CONFIG.look.flashlight.battery.item); if (b) { delete b.stack; b.count = 1; if (c !== undefined) b.charge = c; } return b; }
  function batteryBack(c) { var b = batteryOf(c); if (b && !InvRules.autoAdd(inv, b, CONFIG.loot.stackLimit)) dropAt(b); return b; }
  // Battery bat into the light at: from 'inv' (your grid or worn grid) or 'box' (the caller took it out already)
  function batteryInto(at, bat, from) {
    var old = lightCharge(at);
    if (!isBattery(bat) || !invLive() || old == null) { Sfx.deny(); return false; }
    var one = bat;
    if (bat.count > 1) { one = LootRules.splitOne(bat); if (from !== 'inv') batteryRest(bat); } // an old save's stack: one off it
    else if (from === 'inv') { var g0 = InvRules.gridOf ? InvRules.gridOf(inv, bat) || inv : inv; InvRules.remove(g0, bat); }
    if (!setLightCharge(at, one.charge === undefined ? 1 : one.charge)) { Sfx.deny(); return false; }
    if (old >= 0) batteryBack(old);
    UI.toast(old >= 0 ? 'BATTERY SWAPPED' : 'BATTERY IN'); Sfx.swap();
    if (invOpen) InvUI.render();
    return true;
  }
  function batteryRest(st) { if (!InvRules.autoAdd(inv, st, CONFIG.loot.stackLimit)) dropAt(st); }
  // The battery out of the light at: to { grid, x, y, rot } (a grid of the inventory screen; your grid when grid is left out), 'floor',
  // or the first free spot in your grid. The light keeps no battery. Returns the battery item or false
  function batteryOut(at, to) {
    var old = lightCharge(at);
    if (!invLive() || old == null || old < 0) { Sfx.deny(); return false; }
    var b = batteryOf(old), ok = to === 'floor' ? InvRules.autoAdd(inv, b, CONFIG.loot.stackLimit) : to && to.x !== undefined ? InvRules.place(to.grid || inv, b, to.x, to.y, to.rot) : InvRules.autoAdd(inv, b, CONFIG.loot.stackLimit);
    if (!ok && to === 'floor') { dropAt(b); ok = 'dropped'; }
    if (!ok) { UI.toast('NO ROOM'); Sfx.deny(); return false; }
    setLightCharge(at, -1);
    if (to === 'floor' && ok !== 'dropped') discard(b); else Sfx.swap();
    if (invOpen) InvUI.render();
    return b;
  }
  function isBattery(it) { return !!it && it.kind === 'loot' && it.item === CONFIG.look.flashlight.battery.item; }
  function usable(it) { return !!it && (it.kind === 'med' || isBattery(it)); }
  // 2026-11-23 (Laurent): Rations were eaten like a med; 2026-11-28 every food is eaten in hand with its own animation (food.js, CONFIG.food)
  function isFood(it) { return !!it && it.kind === 'loot' && !!(CONFIG.food && CONFIG.food.kinds[it.item]); }
  // 2026-11-28 (Laurent): no consuming while the watch is brought forward (it would show a third arm). The version B inventory
  // holds the watch up on its own; using from the grid closes it, so that case is let through
  function watchRaised() { return !!(window.Watch && Watch.share() > 0.05) && !invOpen; }
  function watchDeny() { UI.toast('LOWER THE WATCH FIRST'); Sfx.deny(); return false; }
  function canAct() { return state === 'playing' || state === 'walk'; } // 2026-11-23: items in hand in a raid and in the walkable HUB
  function gunBack() { if (state !== 'walk') Weapons.holster(false); }  // the weapon comes back up, never in the HUB (R966)
  // Using a med takes its use time (you can walk, not shoot); the med is used up when you start
  function startMed(it) {
    if (player.using || !usable(it) || !canAct()) return false;
    if (watchRaised()) return watchDeny();
    if (isBattery(it) && !gear && !Weapons.gunLight()) { UI.toast('NO FLASHLIGHT EQUIPPED'); Sfx.deny(); return false; } // R369: Batteries fill the equipped light
    InvRules.remove(inv, it);
    var t = isBattery(it) ? CONFIG.look.flashlight.battery.useTime : CONFIG.meds[it.rarity].useTime;
    t /= statFx().useMul || 1; // 2026-11-29: Dexterity, meds and Batteries used faster (R1979)
    player.using = { item: it, left: t, total: t };
    Sfx.medStart(it.kind === 'med' ? it : null); onNoise('heal', CONFIG.noise.heal); // 2026-11-25: a kit's velcro or an injector's pop (CONFIG.audio.sampleUse); // R356: healing is heard at 3 m (a Ration's wrapper tearing too)
    walkSave();
    return true;
  }
  // ---- Round 49 step 3: holding items (brief v0.35) ----
  // Any item but a weapon can be held: it leaves the grid, the grid closes and your weapon is put away.
  // from: 'inv' (the grid) or 'box' (a container; the caller has taken it out already).
  function holdItem(it, from) {
    if (!it || !canAct()) return false;
    if (it.kind === 'weapon') { UI.toast('WEAPONS: RIGHT-CLICK TO TAKE IN HAND'); Sfx.deny(); return false; }
    if (player.using) { Sfx.deny(); return false; }
    if (colaLocked()) { Sfx.deny(); return false; } // 2026-11-21: drinking (or tossing the can): nothing else in hand meanwhile
    if ((usable(it) || isCig(it) || isCola(it) || isFood(it)) && watchRaised()) return watchDeny(); // 2026-11-28 (Laurent): nothing consumed while the watch is up (no third arm)
    if ((isCig(it) || isCola(it) || isFood(it)) && headCover().faceCovered) { UI.toast(CONFIG.helmets.hud.refuse, 0, true); Sfx.deny(); return false; } // 2026-11-21 (R1106): no smoking or drinking with the face covered
    if (held && held.smoking && SmokeRules.lit(Smoking.state())) { var cq = candyNow(); held = null; Smoking.discard(); Sfx.cigDragStop(); flickSfx(cq); run.cigsSmoked = (run.cigsSmoked || 0) + 1; } // a lit cigarette is used up, never put back: flicked away (seen thrown)
    if (held) putAway(true);
    var spot = from === 'box' ? { x: -1, y: -1, rot: it.rot } : spotOf(it) || { x: -1, y: -1, rot: it.rot }; // R420: from the worn grid it comes back to any free spot
    var qi = InvRules.quickIndex(inv, it); // 2026-11-16: from a quick slot it goes back there
    if (it.stack && it.count > 1) { it = LootRules.splitOne(it); spot = { x: -1, y: -1, rot: false }; } // Round 54: one Bolt off the stack; it goes back onto the stack
    else InvRules.remove(inv, it);
    held = { item: it, x: spot.x, y: spot.y, rot: spot.rot, quick: qi };
    throwAim.armed = false; throwAim.t = 0; // G was just used to hold it: a throw needs a new press
    closeInv();
    Weapons.holster(true);
    if (isCig(it)) { // R433 (2026-11-16, was R424): a Cigarette is held unlit; the lighter button lights it
      lighterOut = false; Smoking.setLighter(false); held.smoking = true;
      var candy = typeof SmokeMode !== 'undefined' && SmokeMode.on(); // 2026-11-25 (Laurent): Smoke Sensitive mode, a candy bar
      Smoking.start(it.item, candy); // the kind: Cigarette, Contraband or Spring Stick (or their candy bars)
      UI.toast(candy ? 'V / HOLD D-PAD DOWN TO OPEN IT · SWITCH WEAPON TO PUT IT AWAY' : 'LIGHTER (V / HOLD D-PAD DOWN) TO LIGHT IT · SWITCH WEAPON TO PUT IT AWAY');
      return true;
    }
    if (isCola(it)) { // 2026-11-21: Epsis Cola in the right hand (cola.js); Fire opens and drinks it
      held.cola = true; Cola.start(it.item); Sfx.swap();
      UI.toast('HOLDING ' + itemName(it).toUpperCase() + ' · FIRE TO OPEN AND DRINK · SWITCH WEAPON TO PUT AWAY');
      return true;
    }
    if (isFood(it)) { // 2026-11-28: food in the right hand (food.js); Fire opens and eats it
      held.food = true; Food.start(it.item); Sfx.swap();
      var fk = CONFIG.food.kinds[it.item];
      UI.toast('HOLDING ' + itemName(it).toUpperCase() + (fk.style === 'twist' && fk.use === 'drink' ? ' · FIRE TO OPEN AND DRINK' : fk.style === 'bite' ? ' · FIRE TO EAT' : ' · FIRE TO OPEN AND EAT') + ' · SWITCH WEAPON TO PUT AWAY');
      return true;
    }
    HeldView.show(it);
    Sfx.swap();
    if (GrenadeRules.kind(CONFIG.grenades, it)) { held.grenade = GrenadeRules.hand(); UI.toast('HOLDING ' + itemName(it).toUpperCase() + ' · AIM TO PULL THE PIN, THEN FIRE OR THROW · THROW WITHOUT AIMING = UNARMED'); return true; } // 2026-11-17 (R446)
    UI.toast('HOLDING ' + itemName(it).toUpperCase() + (usable(it) ? ' · FIRE TO USE' : '') + ' · SWITCH WEAPON TO PUT AWAY');
    return true;
  }
  // Using a med (or Batteries): no shooting, reloading, melee or switching until it's done (raid and HUB walk)
  function usingStep(dt, a) {
    if (!player.using) return;
    a.fire = a.fireHeld = a.aim = a.reload = a.melee = false; a.slot = -1; a.cycle = 0;
    Weapons.clearBuffer();
    var U = player.using;
    U.left -= dt;
    if (U.left <= 0) {
      var mu = U.item; player.using = null;
      if (isBattery(mu)) { fillBattery(mu); run.batteriesUsed = (run.batteriesUsed || 0) + 1; } // R331: a full battery
      else { var mc = CONFIG.meds[mu.rarity][mu.med]; HealthRules.apply(player, statHeal(mc), CONFIG.player.maxHp); run.medsUsed++; if (player.bleed) run.bleedPatched = (run.bleedPatched || 0) + BleedRules.med(player.bleed, mc); /* 2026-11-28 Bleeds */ if (mc.staminaBoost) Stamina.boost(mc.staminaBoost.time, mc.staminaBoost.mul); } // Prime instant: PER4M boost
      Sfx.medDone();
      if (held && held.item === mu) endHold(true); // R196: the weapon comes back after a med
      if (invOpen) InvUI.render();
    }
  }
  // R49: holding an item: Fire uses a held med, switching weapon puts the item back; the weapon is put away meanwhile
  function heldStep(a) {
    if (!held || player.using) return;
    if ((a.slot !== undefined && a.slot >= 0) || a.cycle) { putAway(); a.slot = -1; a.cycle = 0; }
    else if (a.fire) { if (usable(held.item)) startMed(held.item); else if (!(held.grenade && held.grenade.armed) && !held.item.unusable) Sfx.deny(); } // R477: Medical items: no reaction at all // an armed grenade: Fire throws it (grenadeHand)
  }
  // 2026-11-23: in the walkable HUB a used-up item (eaten, drunk, smoked) is written to the save at once
  // The item in hand is the one being used up, so it is left out (snapshotLoadout would put it back in the grid)
  function walkSave() { if (state !== 'walk') return; var sv = Save.current(), h = held; if (!sv) return; held = null; try { sv.loadout = stripMarks(snapshotLoadout()); Save.write(); } finally { held = h; } }
  // ---- 2026-11-16 Smoking (R422 to R432): rules/smoke.js, smoking.js, CONFIG.smoking ----
  function isCig(it) { return !!it && it.kind === 'loot' && !!(CONFIG.smoking.kinds && CONFIG.smoking.kinds[it.item]); } // any cigarette kind (2026-11-16)
  function smokingNow() { return !!(held && held.smoking); }
  function candyNow() { var s = Smoking.state(); return !!(s && s.candy); } // 2026-11-25: the held one is a candy bar (Smoke Sensitive mode)
  function flickSfx(candy) { if (candy) Sfx.candyToss(); else Sfx.cigFlick(); } // the butt flicked, or the wrapper thrown
  // R426: the secret stat, cigarettes' worth smoked (kept between runs in this browser, reset on death) [CLAUDE]
  var smokedMem = 0;
  function smoked() { if (Save.live()) return Save.current().smoked || 0; try { var v = parseFloat(localStorage.getItem('dto.smoked')); if (isFinite(v)) smokedMem = v; } catch (e) {} return smokedMem; }
  function setSmoked(v) { if (Save.live()) { Save.current().smoked = Math.max(0, v); Save.write(); return; } smokedMem = Math.max(0, v); try { localStorage.setItem('dto.smoked', String(smokedMem)); } catch (e) {} }
  // 2026-11-17 (Laurent, R561 to R569): the Trust Factor, a secret number kept between runs in this browser; death keeps it (R561).
  // Mercenaries read it (Pirates ctx.trust). Changes: a shot that hurts a Mercenary, a kill, the extraction bonus (CONFIG.trust).
  var trustMem = null, mercShots = {};
  function trust() {
    if (Save.live()) { var sv = Save.current(); if (typeof sv.trust !== 'number') sv.trust = CONFIG.trust.start; sv.trust = PirateBrain.clampTrust(CONFIG.trust, sv.trust); return sv.trust; } // R988: the save's own
    if (trustMem === null) { trustMem = CONFIG.trust.start; try { var v = parseFloat(localStorage.getItem(CONFIG.trust.storageKey)); if (isFinite(v)) trustMem = PirateBrain.clampTrust(CONFIG.trust, v); } catch (e) {} }
    return trustMem;
  }
  function setTrust(v) { v = PirateBrain.clampTrust(CONFIG.trust, v); if (Save.live()) { Save.current().trust = v; Save.write(); return; } trustMem = v; try { localStorage.setItem(CONFIG.trust.storageKey, String(v)); } catch (e) {} }
  // One shot (shotKey) that hurt Mercenary m: -1 once per shot; a kill makes that shot -5 in all
  function mercHit(m, shotKey, killed) {
    if (!m || !PirateBrain.isMerc(CONFIG.pirates, m.type)) return; // 2026-11-22: the Mercenary faction (Ex-Marines too)
    run.mercHurt = true;
    var k = m.id + '|' + shotKey, counted = !!mercShots[k];
    if (killed) { setTrust(PirateBrain.trustKill(CONFIG.trust, trust(), counted)); mercShots[k] = 'kill'; }
    else if (!counted) { setTrust(PirateBrain.trustShot(CONFIG.trust, trust())); mercShots[k] = 'shot'; }
  }
  // 2026-11-28 (Laurent): your gun is in low ready (L, or lowered at a wall) or put away (R1916: holstered counts, e.g. an item, key,
  // tool or the lighter in hand): trust-hostile Mercenaries leave you be (CONFIG.trust.lowReady)
  function playerLow() { if (Weapons.holstered()) return true; var l = Weapons.lowReady(); return !!(l.manual || l.auto); }
  function shotKey(kind) { return kind === 'gun' ? 'g' + Weapons.totals().shots : kind === 'stream' ? 's' + Math.floor(run.time) : kind + Math.round(run.time * 20); }
  var lighterOut = false; // R431: the lighter on its own, as a light; no attacking while it is out
  function setLighterOut(on) {
    if (on === lighterOut) return;
    lighterOut = on; Smoking.setLighter(on); Weapons.holster(on || state === 'walk'); // 2026-11-23: no gun in the HUB
    Weapons.lighterFists(on); // 2026-11-28 (Laurent): the right fist can punch while the lighter is out
    if (on) Sfx.lighterStrike(true); else Sfx.lighterOff();
  }
  // 2026-11-27 (Depot, swim-build-plan.md W2): on deep water (and pulling yourself out of it) both arms swim: the weapon is put
  // away (R1683 A), the item in hand goes back (one in use is stopped, R1685), the lighter goes out; no fire, aim, reload, melee,
  // items, throws, jumping or crouching. When you stand again the weapon comes back up.
  // 2026-11-27 (Whipfins, whipfin-build-plan.md F3, F4; R1694 to R1699, R1783): your side of a Whipfin. Held: dragged to the bottom
  // (player.under, player.js), breath runs out in 20 s ('drowned'); two or more on you fade the screen to black in 2 s ('draggedUnder'),
  // killing one in time clears it. Freed: you float back up. Holders hang on the side each came from (whipfins.js).
  var whip = { breath: 20, fade: 0, tugT: 0, lunged: false, shown: false, view: { pitch: 0, roll: 0, y: 0 } };
  function whipReset() { whip = { breath: CONFIG.whipfins.breath, fade: 0, tugT: 0, lunged: false, shown: false, view: { pitch: 0, roll: 0, y: 0 } }; player.whipView = null; player.under = null; player.waterArmed = false; setBreathBar(-1); }
  function whipInWater(f) { return player.hp > 0 && player.water === f && !!player.swimming && !player.pull; } // R1701: out on a raft, a landing or the ledge grab
  function whipStep(dt) {
    var W = CONFIG.whipfins;
    Whipfins.update(dt, { player: player, eye: eyePos(), inWater: whipInWater, held: player.hp > 0 && !!player.swimming });
    var n = Whipfins.holders();
    if (n > 0 && player.swimming) {
      if (!player.under || player.under.mode !== 'drag') player.under = { mode: 'drag' };
    } else if (player.under && player.under.mode === 'drag') player.under = { mode: 'rise' };
    // the grab in your view (Laurent's grab pictures): a jolt as its grabbers shut on your legs, your look pulled down to it as it shuts
    // and swings head up under you (2026-11-27, R1792, R1793: no face lunge), then a jerk down with each tug on your legs (a thrash sound
    // each time); player.whipView is added in render()
    var H = W.hold, gp = n > 0 && player.swimming ? Whipfins.grabPhase() : null, v = whip.view, dk = Math.exp(-dt * 7);
    v.pitch *= dk; v.roll *= dk; v.y *= dk;
    if (gp && gp.phase === 'clamp' && !whip.lunged) { whip.lunged = true; v.pitch += 0.09; v.roll += (Math.random() < 0.5 ? -1 : 1) * 0.07; v.y -= 0.05; }
    if (gp && (gp.phase === 'clamp' || gp.phase === 'pivot')) player.pitch += (H.lookDown - player.pitch) * Math.min(1, dt * 7);
    if (gp && gp.phase === 'drag' && (whip.tugT -= dt) <= 0) { whip.tugT = H.tug * (0.8 + 0.4 * Math.random()); v.pitch -= H.tugKick; v.y -= 0.07; v.roll += (Math.random() < 0.5 ? -1 : 1) * 0.04; Sfx.whipfin('drag', W.sound.drag); }
    if (!gp) { whip.lunged = false; whip.tugT = 0; }
    player.whipView = v;
    if (!player.swimming && player.under) player.under = null;
    var e = eyePos(), under = !!(player.water && player.swimming && e.y < player.water.depth - 0.02);
    whip.breath = WhipfinRules.breathStep(whip.breath, under, dt, W);
    whip.fade = WhipfinRules.fadeStep(whip.fade, n, dt, W);
    if (whip.fade > 0 || whip.shown) { blackout(whip.fade); whip.shown = whip.fade > 0; }
    setBreathBar(under || whip.breath < W.breath - 1e-6 ? whip.breath / W.breath : -1);
    if (god || player.hp <= 0) return;
    if (whip.fade >= 1) { blame('draggedUnder'); player.hp = 0; }
    else if (whip.breath <= 0) { blame('drowned'); player.hp = 0; }
  }
  var breathShown = null;
  function setBreathBar(k) { // R1696: the breath bar (k 0..1, -1 hidden)
    var el = document.getElementById('breath'); if (!el) return;
    var key = k < 0 ? -1 : Math.round(k * 200); if (key === breathShown) return; breathShown = key;
    el.style.display = k < 0 ? 'none' : 'block';
    if (k >= 0) { var f = el.firstElementChild; f.style.width = (k * 100).toFixed(1) + '%'; el.classList.toggle('low', k < 0.25); }
  }
  // R1696: with your eyes under the water: a dark blue-green fog close in, a tint over the view, sounds muffled
  var uw = { on: false };
  function underwaterView(ep) {
    var U = CONFIG.whipfins.under, w = player.water, on = !!(w && player.swimming && (state === 'playing' || state === 'dead') && ep.y < w.depth - 0.02 && scene.fog);
    if (on !== uw.on) {
      if (on) uw = { on: true, col: scene.fog.color.getHex(), near: scene.fog.near, far: scene.fog.far, bg: scene.background && scene.background.isColor ? scene.background.getHex() : null };
      else { if (scene.fog) { scene.fog.color.setHex(uw.col); scene.fog.near = uw.near; scene.fog.far = uw.far; } if (uw.bg != null) scene.background.setHex(uw.bg); uw = { on: false }; }
      Sfx.setUnderwater(on);
      var ov = document.getElementById('underwater'); if (ov) ov.style.opacity = on ? U.tint : 0;
    }
    var WL = CONFIG.swim.lights, lit = on && WL && WL.on && Look.lit(); // 2026-11-29: your own light reaches a little further (CONFIG.swim.lights.fogFarLit)
    if (on) { scene.fog.color.setHex(U.colour); scene.fog.near = U.fogNear; scene.fog.far = Math.min(uw.far, lit ? Math.max(U.fogFar, WL.fogFarLit) : U.fogFar); if (uw.bg != null) scene.background.setHex(U.colour); }
    underwaterLights(on && WL && WL.on, w);
  }
  // 2026-11-29 (Laurent: flashlights, flares and light sticks work in Depot's deep water, dirty water under the surface): underwater-fx.js
  var uwClock = 0;
  function underwaterLights(on, w) {
    var now = performance.now(), dt = uwClock ? Math.min(0.1, (now - uwClock) / 1000) : 0; uwClock = now;
    if (typeof UnderwaterFx === 'undefined') return;
    if (!on) { UnderwaterFx.update(dt, null); return; }
    var lights = [];
    (Weapons.flares() || []).forEach(function (f) { if (!f.onPod) lights.push({ x: f.x, y: f.y, z: f.z, colour: f.colour, kind: 'flare', k: 1 }); });
    var H = CONFIG.lightsticks.halo;
    LightSticks.list().forEach(function (st) { lights.push({ x: st.x, y: st.y + 0.03, z: st.z, colour: st.mesh.userData.light.getHex(), kind: 'stick', k: st.halo && H ? Math.min(1, st.halo.material.opacity / H.opacity) : 1 }); });
    UnderwaterFx.update(dt, { on: true, surface: w.depth, far: scene.fog.far, beams: Look.beams(), lights: lights });
  }
  var swimAway = false;
  function inSwim() { return !!(player.swimming || (player.pull && player.pull.fromWater)); }
  // 2026-11-29 (R2016 to R2019): a pistol (CONFIG.swim.pistols) in hand works in the water, on the surface and diving
  function waterPistol() { var P = CONFIG.swim.pistols, FL = CONFIG.swim.flames, c = Weapons.current(); return !!P && (P.indexOf(c) >= 0 || !!(FL && FL.ids.indexOf(c) >= 0)) && !(player.pull && player.pull.fromWater); } // 2026-11-29 (R2020): held by a Whipfin too: the pistol in hand stays, no melee comes out
  // 2026-11-27 (Whipfins, R1697, R1780 to R1782): once a Whipfin grabs you, your melee weapon comes out (your fists with none) and
  // stays in hand while you are in the water; no gun of any kind fires in the water. Out of the water your weapon comes back.
  function swimGate(a) {
    var sw = inSwim();
    if (sw && !swimAway) {
      swimAway = true;
      if (player.using) player.using = null;
      if (held) putAway(true);
      if (lighterOut) setLighterOut(false);
      if (!waterPistol()) Weapons.holster(true); // 2026-11-29: a pistol stays out (R2016)
    } else if (!sw && swimAway) {
      swimAway = false;
      if (player.waterArmed) { player.waterArmed = false; Weapons.waterMelee(false); }
      player.waterPistol = false;
      if (!held && !run.keyShown && !lighterOut) gunBack();
    }
    if (!sw) { player.waterPistol = false; return; }
    // 2026-11-29 (R2016 to R2019): a pistol stays out and fires, aims and reloads; switching weapons works, any other gun goes away
    var wp = waterPistol() && !player.waterArmed;
    if (wp !== !!player.waterPistol) player.waterPistol = wp;
    if (wp) {
      if (Weapons.holstered() && !held && !run.keyShown && !run.toolShown && !lighterOut) Weapons.holster(false);
      a.melee = false; a.leftStab = false; a.useMed = false; a.quick = -1; a.quickStep = 0;
      a.throwHeld = false; a.lowReady = false; a.jump = false; a.crouch = false; a.ammoCheck = false; a.randomWeapon = false;
      return;
    }
    if (!player.waterArmed && !Weapons.holstered() && !run.keyShown) Weapons.holster(true); // switched to a gun that does not work in the water
    if (player.under && player.swimming && (!player.waterArmed || Weapons.waterHands() === null)) { player.waterArmed = true; Weapons.holster(false); Weapons.waterMelee(true); } // (again after a weapons reset)
    if (player.waterArmed && !(player.pull && player.pull.fromWater)) {
      var mel = Weapons.config().family === 'melee' && Weapons.waterHands() !== 'fists';
      if (!mel) { a.waterPunchL = !!a.fire; a.waterPunchR = !!(a.aim && a.aimPress); a.fire = a.fireHeld = a.aim = false; } // a melee weapon: left click and right click swing; fists: X, left click (left fist), right click (right fist)
      a.reload = false; a.leftStab = false;
    } else {
      if (player.waterArmed) Weapons.holster(true); // pulling yourself out: both hands on the edge
      a.fire = a.fireHeld = a.aim = a.reload = a.melee = a.leftStab = false;
    }
    a.useMed = false; a.quick = -1; a.quickStep = 0;
    a.throwHeld = false; a.lowReady = false; a.jump = false; a.crouch = false; a.ammoCheck = false; a.randomWeapon = false;
    if (player.waterArmed || !CONFIG.swim.pistols) { a.slot = -1; a.cycle = 0; } // 2026-11-29: switching stays open, so a pistol can be taken out in the water
    Weapons.clearBuffer();
  }
  // Spring Sticks (2026-11-16): a cough costs coughDamage HP, straight from health (armour skipped [CLAUDE])
  function coughHurt(n) {
    if (!n || god) return;
    blame('cough'); if (HealthRules.damage(player, n, false, true) > 0) { run.damageTaken += n; hurtFlash = Math.min(1, hurtFlash + 0.3); }
  }
  // 2026-11-24 (Laurent): the lighter comes from the Old Man's An Important Document quest; a Test Run (no save) always has it
  // 2026-11-29 (Laurent: "make sure you can't have three arms", opening containers, mantling): during a pull-up both hands are on the
  // ledge, so the cigarette, candy bar and lighter hands are not drawn ('all'); while the watch is up on the left arm (version B keeps
  // it up while the inventory or a container is open) the lighter hand is not drawn ('left'). Both come back as they were after
  // (the light stick hand uses it too: hidden in both cases)
  function smokeHide() {
    if (player.pull || player.climbing) return 'all';
    if ((invOpen && CONFIG.watch && CONFIG.watch.inventory === 'B') || (window.Watch && Watch.share() > 0)) return 'left';
    return '';
  }
  function hasLighter() { return QuestRules.hasLighter(CONFIG.hub.quests.list, Save.current()); }
  function lighterLook() { return LighterRules.look(CONFIG.smoking.colours, Save.current()); } // 2026-11-24: the colour picked in UPGRADES (Gray in a Test Run)
  function smokeStep(dt, a) {
    var lighterPress = false;
    if (a.lighter && smokingNow() && candyNow()) { a.lighter = false; lighterPress = true; } // 2026-11-25: the same button opens a candy bar (no lighter needed)
    if (a.lighter && !hasLighter()) { Sfx.deny(); UI.toast('NO LIGHTER YET'); a.lighter = false; } // 2026-11-24: the Old Man gives it (An Important Document)
    if (a.lighter) {
      if (smokingNow()) lighterPress = true; // R433: lights a held cigarette (ignored once it is lit)
      else if (held || player.using) Sfx.deny();
      else setLighterOut(!lighterOut);
    }
    if (lighterOut && ((a.slot !== undefined && a.slot >= 0) || a.cycle || held)) { setLighterOut(false); a.slot = -1; a.cycle = 0; } // switching weapon puts it away
    // 2026-11-28 (Laurent): "Player can hit with their fist while holding the lighter": F or left click punches with the right fist
    // (the lighter is in the left hand); no fire, aim or reload
    a.lighterPunch = lighterOut && !!(a.fire || a.melee);
    if (lighterOut) { a.fire = a.fireHeld = a.aim = a.reload = a.melee = false; }
    if (!smokingNow()) return;
    var ev = Smoking.step(dt, !!a.fireHeld, smoked(), lighterPress);
    var hr = SmokeRules.healRate(CONFIG.smoking, Smoking.state()); // Spring Sticks: HP back while you drag (2026-11-16)
    if (hr > 0 && player.hp > 0) player.hp = Math.min(CONFIG.player.maxHp, player.hp + hr * dt);
    ev.forEach(function (e) {
      if (e.type === 'spark') Sfx.lighterStrike(Smoking.state().sparks >= CONFIG.smoking.sparkAt.length);
      else if (e.type === 'open') Sfx.candyOpen(); // 2026-11-25 candy bar: the wrapper (its tear is in the sound at CONFIG.smoking.candy.tearAt)
      else if (e.type === 'lit' && candyNow()) UI.toast('HOLD FIRE TO TAKE BITES · LET GO TO CHEW · SWITCH WEAPON TO THROW IT AWAY');
      else if (e.type === 'lit') { Sfx.cigLight(); UI.toast('HOLD FIRE TO TAKE A DRAG · SWITCH WEAPON TO FLICK IT AWAY'); }
      else if (e.type === 'dragStart') { if (!candyNow()) Sfx.cigDrag(); }
      else if (e.type === 'bite') Sfx.candyBite();
      else if (e.type === 'munch') Sfx.candyMunch();
      else if (e.type === 'swallow') Sfx.candySwallow();
      else if (e.type === 'exhale') { setSmoked(smoked() + e.smoked); Sfx.cigDragStop(); if (!candyNow()) Sfx.exhale(e.len); }
      else if (e.type === 'cough') { setSmoked(smoked() + e.smoked); coughHurt(e.hurt); Sfx.cigDragStop(); Smoking.coughKicks(Sfx.cough()); onNoise('cough', CONFIG.noise.cough); run.coughs = (run.coughs || 0) + 1; } // R427: heard up to 30 m
      else if (e.type === 'flick') { if (candyNow()) { var mU = CONFIG.audio.sampleUse; setTimeout(function () { Sfx.candyMoan(); }, ((mU && mU.moanDelay) || 0) * 1000); } flickSfx(candyNow()); } // 2026-11-25 (Laurent): the moan once the bar is finished (this flick comes only when it is eaten up; switching weapon throws it without one)
      else if (e.type === 'done') { var dk = SmokeRules.kind(CONFIG.smoking, (Smoking.state() || {}).kind); if (dk.boostTime > 0) Stamina.boost(dk.boostTime, dk.boostMul); // PER4M smoked to the end (2026-11-17)
        run.cigsSmoked = (run.cigsSmoked || 0) + 1; held = null; Smoking.stop(); Sfx.cigDragStop(); gunBack(); walkSave(); }
    });
    // switching weapon: a lit cigarette is flicked away (R425); one not yet lit goes back in the grid
    if (held && held.smoking && ((a.slot !== undefined && a.slot >= 0) || a.cycle)) {
      var cs = Smoking.state();
      if (cs && cs.lit) { held = null; Smoking.discard(); Sfx.cigDragStop(); gunBack(); flickSfx(cs.candy); run.cigsSmoked = (run.cigsSmoked || 0) + 1; }
      else { Smoking.stop(); Sfx.cigDragStop(); putAway(); }
      a.slot = -1; a.cycle = 0;
    }
    // 2026-11-16 (Laurent): F still stabs with a Shiv in the left hand while you hold the cigarette (not while the lighter is in it)
    var cst = Smoking.state();
    a.leftStab = !!(held && held.smoking && a.melee && cst && cst.state !== 'toMouth' && cst.state !== 'light' && cst.state !== 'open'); // 2026-11-25: nor while the left hand tears a wrapper
    if (held && held.smoking) { a.fire = a.fireHeld = a.aim = a.reload = a.melee = false; a.throwHeld = false; Weapons.clearBuffer(); }
  }
  // ---- 2026-11-21 Epsis Cola (Laurent): rules/cola.js, cola.js, models/cola-can.js, CONFIG.cola ----
  function isCola(it) { return !!it && it.kind === 'loot' && !!(CONFIG.cola && CONFIG.cola.kinds[it.item]); }
  function colaNow() { return !!(held && held.cola); }
  function colaLocked() { var cs = colaNow() && Cola.state(); return (!!cs && cs.state !== 'held') || foodLocked(); } // opening, drinking or tossing (2026-11-28: or eating a food)
  // Interrupted: before the tab popped it stays in hand, closed; after, no benefit and the can is tossed
  function colaCut() { var r = Cola.interrupt(); if (r === 'toss') UI.toast('STOPPED DRINKING'); return r; }
  var colaSampled = false; // the twist played Laurent's jar recording, which already holds the pop
  function colaStep(dt, a) {
    var cs = Cola.state();
    if (cs && !colaNow() && cs.state !== 'toss') Cola.stop(); // the can left the hand some other way (thrown, dropped)
    if (!colaNow() || !(cs = Cola.state())) return;
    var CI = CONFIG.cola.interrupt, sw = (a.slot !== undefined && a.slot >= 0) || !!a.cycle;
    if (cs.state === 'held') { if (a.fire && !player.using) Cola.begin(); }
    else if (Cola.busy()) {
      var moving = Math.abs(a.moveX || 0) + Math.abs(a.moveZ || 0) > 0.1;
      if ((CI.weaponSwitch && sw) || (CI.melee && a.melee) || (CI.sprint && a.sprint && moving) || (CI.jump && a.jump) || (CI.hurt && player.hurtHit)) colaCut();
    }
    if (colaLocked()) { if (sw) { a.slot = -1; a.cycle = 0; } a.melee = false; a.leftStab = false; a.throwHeld = false; }
    Cola.step(dt).forEach(function (e) {
      if (e.type === 'twist') colaSampled = Sfx.canTwist();
      else if (e.type === 'pop') { if (!colaSampled) Sfx.canOpen(); colaSampled = false; onNoise('canOpen', CONFIG.noise.canOpen); }
      else if (e.type === 'gulp') { Sfx.gulp(); onNoise('drink', CONFIG.noise.drink); }
      else if (e.type === 'drunk') { // the benefit, only after the whole drink
        var id = Cola.state().kind, ef = ColaRules.effect(CONFIG.cola, id), hm = ColaRules.healMed(CONFIG.cola, id);
        if (hm) HealthRules.apply(player, hm, CONFIG.player.maxHp);
        if (ef.boost > 0) Stamina.boost(ef.boost, ef.boostMul);
        run.colasDrunk = (run.colasDrunk || 0) + 1; walkSave();
      }
      else if (e.type === 'release') { Sfx.canToss(); if (e.burp) { Sfx.burp(); onNoise('burp', CONFIG.noise.burp); } } // the burp comes from you, heard 8 m
      else if (e.type === 'done') { held = null; Cola.stop(); gunBack(); }
    });
    if (colaNow()) { a.fire = a.fireHeld = a.aim = a.reload = false; Weapons.clearBuffer(); }
  }
  function colaUpdate(dt) {
    Cola.update(dt, { hide: smokeHide() === 'all', floorY: player.y || 0, cast: function (o, d, dist) { return CombatRules.cast(o, d, dist, shotBoxes.concat(Doors.shotBoxes()), [], 0).dist; } }).forEach(function (h) {
      Sfx.from({ x: h.x, z: h.z }, CONFIG.cola.can.clatterRange).canClatter(h.v);
      var sp = LevelGraph.spaceAt(LEVEL, h.x, h.z);
      if (sp && h.v >= 1) onNoise('canClatter', CONFIG.noise.canClatter, { x: h.x, z: h.z, spaces: [sp.id] });
    });
  }
  // ---- 2026-11-28 Food (Laurent): every food eaten in hand, run like a can: rules/food.js, food.js, CONFIG.food ----
  function foodNow() { return !!(held && held.food); }
  function foodLocked() { var fs = foodNow() && Food.state(); return !!fs && fs.state !== 'held'; }
  function foodCut() { var r = Food.interrupt(); if (r === 'toss') UI.toast('STOPPED EATING'); return r; }
  var foodSampled = false;
  function foodStep(dt, a) {
    var fs = Food.state();
    if (fs && !foodNow() && fs.state !== 'toss') Food.stop(); // the food left the hand some other way (thrown, dropped)
    if (!foodNow() || !(fs = Food.state())) return;
    var CI = CONFIG.cola.interrupt, sw = (a.slot !== undefined && a.slot >= 0) || !!a.cycle, fk = CONFIG.food.kinds[fs.kind] || {};
    if (fs.state === 'held') { if (a.fire && !player.using) Food.begin(); }
    else if (Food.busy()) {
      var moving = Math.abs(a.moveX || 0) + Math.abs(a.moveZ || 0) > 0.1;
      if ((CI.weaponSwitch && sw) || (CI.melee && a.melee) || (CI.sprint && a.sprint && moving) || (CI.jump && a.jump) || (CI.hurt && player.hurtHit)) foodCut();
    }
    if (foodLocked()) { if (sw) { a.slot = -1; a.cycle = 0; } a.melee = false; a.leftStab = false; a.throwHeld = false; }
    Food.step(dt * (statFx().useMul || 1)).forEach(function (e) { // 2026-11-29: Dexterity, food eaten faster (R1979)
      if (e.type === 'twist') foodSampled = Sfx.canTwist(); // the Cola's twist recording (the cap's turn)
      else if (e.type === 'pop') {
        if (fs.style === 'tear') { Sfx.medStart(null); onNoise('heal', CONFIG.noise.heal); } // the wrapper tearing, as the Rations before (heard 3 m)
        else if (fs.style === 'bite') { Sfx.chew(); onNoise('chew', CONFIG.noise.chew); }  // the first bite
        foodSampled = false;
      }
      else if (e.type === 'gulp') {
        if (fs.style === 'twist') { Sfx.gulp(); onNoise('drink', CONFIG.noise.drink); } // a swallow (water, or paste squeezed)
        else { Sfx.chew(); onNoise('chew', CONFIG.noise.chew); }                        // a bite
      }
      else if (e.type === 'drunk') { // the benefit, only after the whole eat
        var hm = FoodRules.healMed(CONFIG.food, fs.kind);
        if (hm) HealthRules.apply(player, statHeal(hm), CONFIG.player.maxHp); // 2026-11-29: Health heals more (R1975)
        run.rationsEaten = (run.rationsEaten || 0) + 1; walkSave(); // every food counts (the old Rations count)
      }
      else if (e.type === 'release') { if (fs.style === 'twist') Sfx.canToss(); else Sfx.swap(); } // the empty one tossed; a pack or the empty hand goes away
      else if (e.type === 'done') { held = null; Food.stop(); gunBack(); }
    });
    if (foodNow()) { a.fire = a.fireHeld = a.aim = a.reload = false; Weapons.clearBuffer(); }
  }
  function foodUpdate(dt) {
    Food.update(dt, { hide: smokeHide() === 'all', floorY: player.y || 0, cast: function (o, d, dist) { return CombatRules.cast(o, d, dist, shotBoxes.concat(Doors.shotBoxes()), [], 0).dist; } }).forEach(function (h) {
      Sfx.from({ x: h.x, z: h.z }, CONFIG.cola.can.clatterRange).canClatter(h.v); // the steel bottle: the can's clatter
      var sp = LevelGraph.spaceAt(LEVEL, h.x, h.z);
      if (sp && h.v >= 1) onNoise('canClatter', CONFIG.noise.canClatter, { x: h.x, z: h.z, spaces: [sp.id] });
    });
  }
  // Back where it was in the grid, else the first free spot, else on the floor at your feet; the weapon comes back up
  function putAway(quiet) {
    if (!held) return;
    if (held.grenade && GrenadeRules.putAway(held.grenade, CONFIG.grenades) === 'live') { // 2026-11-17: the fuse is running: it drops live at your feet
      Grenades.dropLive(held.item, player.x, 0, player.z, held.grenade.fuse); UI.toast('LIVE GRENADE DROPPED'); endHold(true); return;
    }
    var it = held.item, ok = held.quick >= 0 && quickBack(held.quick, it); // 2026-11-16: back in its quick slot
    if (!ok) ok = held.x >= 0 && (InvRules.place(inv, it, held.x, held.y, held.rot) || InvRules.place(inv, it, held.x, held.y, !held.rot));
    if (!ok) ok = InvRules.autoAdd(inv, it, CONFIG.loot.stackLimit);
    if (!ok) { dropAt(it); if (!quiet) UI.toast('NO ROOM: DROPPED'); }
    endHold(quiet);
  }
  function endHold(quiet) {
    held = null; HeldView.hide(); Smoking.stop(); Cola.stop(); Food.stop(); Sfx.cigDragStop(); gunBack();
    if (!quiet) Sfx.swap();
    if (invOpen) InvUI.render();
  }
  // 2026-11-22 (R1135 to R1139): a light stick at rest in a quest's Mark room marks it (saved at once; any colour)
  function stickMark(x, z) {
    if (!window.QuestRaid) return;
    QuestRaid.markAt(x, z).forEach(function (m) { UI.toast(m.left > 0 ? 'ROOM MARKED (' + m.left + ' LEFT)' : 'ROOM MARKED'); });
  }
  // ---- 2026-11-17 Grenades (R446 to R454): rules/grenade.js, grenades.js, CONFIG.grenades ----
  var grenadeAim = false, grenadeFire = false;
  function grenadeHand(dt, a) {
    var gs = held.grenade;
    GrenadeRules.handStep(gs, CONFIG.grenades, dt, !!a.aim).forEach(function (e) {
      if (!held) return;
      if (e.type === 'arm') { Sfx.pinPull(); UI.toast('PIN PULLED · FIRE OR THROW TO THROW IT · LET GO OF AIM AND THE FUSE STARTS'); }
      else if (e.type === 'fuse') UI.toast('FUSE LIT: ' + CONFIG.grenades.fuse + ' S');
      else if (e.type === 'blast') { var k = held.item.item; endHold(true); Grenades.explode(k, player.x, player.y + 1.1, player.z); }
    });
    grenadeAim = !!(held && held.grenade && held.grenade.armed && a.aim);
    grenadeFire = !!(held && held.grenade && held.grenade.armed && a.fire); // 2026-11-17 (Laurent): Left Click / RT throws an armed grenade
  }
  function initGrenades() {
    Grenades.init(scene, {
      hit: function () { return throwHit(true); }, hitSurf: function () { return throwHit(false); },
      boxes: function () { return shotBoxes.concat(Doors.shotBoxes()); },
      targets: function () { return Astropods.targets().concat(Pirates.targets(), Centipedes.targets(), Roaches.targets(), EggClusters.targets(), Larvae.targets()); }, // + Roaches (R3), + Egg Clusters (E3), + Larvae (V3)
      player: function () { return { chest: { x: player.x, y: player.y + 1.0, z: player.z }, eye: { x: player.x, y: player.y + CONFIG.player.eyeHeight, z: player.z } }; },
      blastHit: grenadeBlastHit, hurtPlayer: grenadeHurtPlayer, onNoise: onNoise,
      addFire: function (x, z, cfg, w, near) { Weapons.addFire(x, z, cfg, w, near); },
      fireZones: function () { return Weapons.fireZones(); }, inFire: function (f, x, y, z, e) { return Weapons.inFire(f, x, y, z, e); },
      drops: function () { return Loot.drops(); }, pickDrop: function (d) { return Loot.pick(d); },
      shake: function (k) { Weapons.shake('grenade', k); }
    });
  }
  // 2026-11-18: a hit a Pirate's worn plate soaked (thrown Shiv, grenade blast; gun rounds do this in onHit and BulletFX):
  // sparks off the plate on the side facing `from`, the armour clank, the plate break when it used the layer up.
  // range: place the sounds there (a blast); none = your own hit, unplaced like a gun hit. Returns true when the plate took some.
  function plateFeedback(p, from, range) {
    var lh = p.lastHit; if (!lh || lh.soak <= 0) return false;
    var H = CONFIG.pirates.hit, k = p.crouchAmt != null ? 1 - 0.375 * p.crouchAmt : 1, cy = H.bodyY * k;
    var nx = from.x - p.x, ny = (from.y != null ? from.y : cy) - cy, nz = from.z - p.z, l = Math.sqrt(nx * nx + ny * ny + nz * nz) || 1; nx /= l; ny /= l; nz /= l;
    if (typeof BulletFX !== 'undefined') BulletFX.impact({ x: p.x + nx * H.bodyR, y: cy + ny * H.bodyR, z: p.z + nz * H.bodyR, kind: 'pirate', armour: true, n: { x: nx, y: ny, z: nz }, d: { x: -nx, y: -ny, z: -nz }, floor: 0 });
    var S = range ? Sfx.from({ x: p.x, z: p.z }, range) : Sfx;
    S.armourHit(1); if (lh.broke) S.plateBreak(1);
    return true;
  }
  // Does the wound sound play too after a plate hit? Only when enough got through (CONFIG.audio.armourMix.fleshShare) or it died
  function fleshToo(p, killed) { var lh = p.lastHit; return !lh || lh.soak <= 0 || killed || lh.through >= CONFIG.audio.armourMix.fleshShare * (lh.soak + lh.through); }
  // A blast reaches an Astropod or a Pirate: Penetration vs Armour (Nail 1, Flame = Fuel), Fuel ignites, kills count
  function grenadeBlastHit(t, dmg, src) {
    if (t.larva) { Larvae.hit(t.larva); return; } // V3 (R1209): a blast kills it; not counted as a kill
    if (t.roach) { if (Roaches.hit(t.roach, dmg, 'body', 'blast', src)) { kill('roach'); run.roachKills = (run.roachKills || 0) + 1; } return; } // R3
    if (t.centi) { Centipedes.hit(t.centi, dmg, 'body', 'blast', src); return; } // C3: armour and the burrow-away inside
    if (t.egg || t.hatch) { if (EggClusters.hit(t, dmg, 'body', src && (src.family === 'fuel' || src.burns) ? 'burn' : 'blast', src)) kill(t.hatch ? 'hatchling' : 'egg'); return; } // E3: a blast bursts a cluster (Flame burns it), kills tiny Centipedes
    if (src && src.by) { // 2026-11-29 (P1): a Pirate's grenade: the thrower is the attacker, the kill is not yours
      if (t.pirate) { Pirates.hit(t.pirate, dmg, 'body', 'blast', src, src.by); plateFeedback(t.pirate, src.at || src.by, CONFIG.gunFeel.impact.soundRange); return; }
      if (t.pod && t.pod.hp > 0) { if (src.family === 'fuel') Astropods.ignite(t.pod); Astropods.damage(t.pod, CombatRules.armoured(dmg, CombatRules.penetration(src, CONFIG.penetration), Astropods.armour(t.pod, 'body'), CONFIG.penetration.belowFactor), src.by); return; }
    }
    if (t.pirate) { var pk = Pirates.hit(t.pirate, dmg, 'body', 'blast', src, player); mercHit(t.pirate, 'blast' + Math.round(run.time * 20), pk); if (pk) { run.pirateKills = (run.pirateKills || 0) + 1; pirateKill(t.pirate, src); }
      plateFeedback(t.pirate, src.at || player, CONFIG.gunFeel.impact.soundRange); return; } // 2026-11-18: its plate took some: clank, sparks
    var pod = t.pod; if (!pod || pod.hp <= 0) return;
    if (src.family === 'fuel' || src.burns) Astropods.ignite(pod); // burns: the Plasma Welder (2026-11-21)
    var d = CombatRules.armoured(dmg, CombatRules.penetration(src, CONFIG.penetration), Astropods.armour(pod, 'body'), CONFIG.penetration.belowFactor);
    if (Astropods.damage(pod, d, player)) { podKill(pod, src); Sfx.from(pod).podDie(1); }
  }
  // A blast reaches you: Penetration vs your Armour Level, then the armour layer and health (no head bonus)
  function grenadeHurtPlayer(dmg, src, from) {
    if (god || state !== 'playing') return;
    var d = CombatRules.armoured(dmg, CombatRules.penetration(src, CONFIG.penetration), armourLevel(), CONFIG.penetration.belowFactor);
    if (circle && !CircleRules.canHurt(circle.m, src && src.by && src.by.cb ? src.by.cb.id : null, 'you')) return; // + R2104: the spawn shield // C4: friendly fire off, a teammate's grenade does nothing to you (R2083)
    if (circle) { var gb = src && src.by && src.by.cb ? src.by.cb.id : null; circle.killer = gb; circle.killerT = run.time; circle.killerHow = src && src.grenade ? 'grenade:' + src.grenade : src && src.family === 'fuel' ? 'fire' : 'grenade'; } // The Circle: your own grenade or fire is a self kill (R2088)
    blame(src && src.by ? 'pirate:' + (src.by.type === 'raider' && src.by.leader ? 'raiderLeader' : src.by.type) : src && src.mangler ? 'mangler' : src && src.family === 'fuel' ? 'fire' : src && src.grenade ? 'grenade' : 'blast'); // 2026-11-29 (P1): a Pirate's grenade
    var gh0 = player.hp; if (src && src.mangler) bleedHit(gh0, d, src, 'manglerBlast', src, 'blast'); else bleedNext = null; // 2026-11-28 Bleeds: the Mangler's blast; your own grenades and fire never
    if (HealthRules.damage(player, d, false) > 0) { run.damageTaken += d; var fuel = !!(src && src.family === 'fuel'); if (fuel) { fireFlash = Math.min(1, fireFlash + 0.6 + CONFIG.player.biteHit.flash); bleedFireCure(); } else hurtFlash = Math.min(1, hurtFlash + 0.6); biteHit(from, fuel); } // 2026-11-22: a Flame Grenade tints orange
    bleedRoll(gh0);
  }
  // Heal button, double-click or double tap A on a med: the med comes into your hand and you start using it
  function useMedFromGrid(it) {
    if (!usable(it) || player.using || !canAct()) return false;
    if (isBattery(it) && !gear && !Weapons.gunLight()) { UI.toast('NO FLASHLIGHT EQUIPPED'); Sfx.deny(); return false; } // R369
    if (!(held && held.item === it) && !holdItem(it, 'inv')) return false;
    return startMed(held.item); // the one now in hand: from a stack (Batteries) that is the single one split off it
  }

  // ---- Round 49 step 4: throwing (brief v0.35) ----
  // Hold G / RB with an item in hand (or the Shiv out): an arc shows where it lands; release throws (R197 c).
  // It lands as a floor item, with a noise Astropods go and check (like a flare, R198). A thrown Shiv hurts what it hits (R200).
  var throwAim = { t: 0, armed: true }, flights = [], arc = null, arcMark = null;
  function throwVisuals() {
    var T = CONFIG.throwing, n = Math.ceil(T.maxTime / T.previewStep) + 2;
    var g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3), 3));
    arc = new THREE.Line(g, new THREE.LineBasicMaterial({ color: T.arcColour, transparent: true, opacity: T.arcOpacity, depthWrite: false, fog: false }));
    arc.frustumCulled = false; arc.visible = false; scene.add(arc);
    // Dots along the arc (a 1 px line alone is hard to see in the dark ship); same positions, drawn as screen-size points
    var dots = new THREE.Points(g, new THREE.PointsMaterial({ color: T.arcColour, size: T.dotSize, sizeAttenuation: false, transparent: true, opacity: T.arcOpacity, depthWrite: false, fog: false }));
    dots.frustumCulled = false; arc.add(dots); dots.position.set(0, 0, 0);
    arcMark = new THREE.Mesh(new THREE.RingGeometry(T.markerRadius * 0.8, T.markerRadius, 24), new THREE.MeshBasicMaterial({ color: T.arcColour, transparent: true, opacity: T.arcOpacity, side: THREE.DoubleSide, depthWrite: false, fog: false }));
    arcMark.rotation.x = -Math.PI / 2; arcMark.visible = false; scene.add(arcMark);
  }
  // Segment test for ThrowRules.step: walls, doors, prop tops, the ceiling of the space it is in, and (thrown Shiv) Astropods
  function throwHit(withTargets) {
    var boxes = shotBoxes.concat(Doors.shotBoxes()), targets = withTargets ? Astropods.targets().concat(Pirates.targets(), Centipedes.targets(), EggClusters.targets()) : []; // + Egg Clusters (E3) // R353: the thrown Shiv hits Pirates too (and Centipedes, C3)
    return function (a, b) {
      var dx = b.x - a.x, dy = b.y - a.y, dz = b.z - a.z, len = Math.sqrt(dx * dx + dy * dy + dz * dz);
      if (len < 1e-9) return null;
      var d = { x: dx / len, y: dy / len, z: dz / len }, best = null, bt = len;
      boxes.forEach(function (bx) {
        var t = CombatRules.rayBox(a, d, bx);
        if (t >= 0 && t < bt) { bt = t; var y = a.y + d.y * t; best = { kind: d.y < 0 && Math.abs(y - bx.maxY) < 0.02 ? 'top' : 'wall', box: bx }; }
      });
      if (targets.length) {
        var c = CombatRules.cast(a, d, bt, [], targets);
        if (c.target && c.dist < bt) { bt = c.dist; best = { kind: 'target', target: c.target, part: c.part }; }
      }
      var sp = LevelGraph.spaceAt(LEVEL, a.x, a.z);
      if (sp && b.y > sp.h - 0.05 && a.y <= sp.h - 0.05) { var tc = (sp.h - 0.05 - a.y) / dy * len; if (tc < bt) { bt = tc; best = { kind: 'wall', ceil: true }; } }
      if (!best) return null;
      best.at = bt / len; return best;
    };
  }
  // Throws leave from the right hand, not the eye, so the arc reads as yours
  function handOrigin(o) { var r = CONFIG.throwing.handRight; return { x: o.x + Math.cos(player.yaw) * r, y: o.y, z: o.z - Math.sin(player.yaw) * r }; }
  function canThrow() { return state === 'playing' && !invOpen && !player.using && !smokingNow() && !lighterOut && !colaLocked() && (!!held || Weapons.canThrow()); }
  function showArc(o, d) {
    var T = CONFIG.throwing, p = ThrowRules.path(T, o, d, throwHit(false), ThrowRules.speed(T, held ? held.item : { kind: "weapon", weapon: "shiv" }, statFx().throwMul)), pos = arc.geometry.attributes.position;
    var n = Math.min(p.points.length, pos.count);
    for (var i = 0; i < pos.count; i++) { var q = p.points[Math.min(i, n - 1)]; pos.setXYZ(i, q[0], q[1], q[2]); }
    pos.needsUpdate = true; arc.geometry.setDrawRange(0, n); arc.visible = true;
    var land = ThrowRules.landing(T, p.end, d.x, d.z);
    arcMark.position.set(land.x, land.y + 0.02, land.z); arcMark.visible = true;
  }
  function hideArc() { if (arc) { arc.visible = false; arcMark.visible = false; } }
  function doThrow(o, d) {
    var it;
    if (held && held.grenade && held.grenade.armed) { // 2026-11-17 (R446): an armed grenade flies live (rules/grenade.js, grenades.js)
      if (circle) CircleRules.unshield(circle.m, 'you'); // R2104: a throw ends the spawn shield
      var gf = GrenadeRules.thrown(held.grenade, CONFIG.grenades); it = held.item; held = null; HeldView.hide(); Weapons.holster(false);
      Grenades.launch(it, o, d, gf); run.grenadesThrown = (run.grenadesThrown || 0) + 1;
      return true;
    }
    if (held) { it = held.item; held = null; HeldView.hide(); Weapons.holster(false); }
    else if (Weapons.throwShiv()) { it = LootRules.weaponItem(CONFIG.loot, 'shiv', 0); it.thrownShiv = true; }
    else return false;
    var s = ItemLook.spec(it), m = s ? ItemLook.model(s) : null, mesh = new THREE.Group();
    // Flip axis: horizontal, to your left, so a positive turn sends the top of the item forward (it flips away from you)
    var fwd = new THREE.Vector3(d.x, 0, d.z).normalize(), right = new THREE.Vector3(-d.z, 0, d.x).normalize();
    var sv = it.thrownShiv && CONFIG.weaponModels.views.shiv, SM = sv && window[sv.model];
    if (SM) { // the Shiv flies as held, upright, the flat of the blade facing sideways, so the flip reads end over end
      m = SM.make(sv.option); var inner = new THREE.Group(); inner.add(m);
      var mb = new THREE.Box3().setFromObject(m); m.position.sub(mb.getCenter(new THREE.Vector3())); mesh.userData.half = (mb.max.y - mb.min.y) / 2; // 2026-11-18: half its length along the point (sticking)
      inner.matrix.makeBasis(fwd, new THREE.Vector3(0, 1, 0), right); inner.matrix.decompose(inner.position, inner.quaternion, inner.scale);
      mesh.add(inner); mesh.userData.point = m;
    } else if (m) {
      m.traverse(function (k) { if (k.name === 'glow') k.visible = false; });
      var c = new THREE.Box3().setFromObject(m).getCenter(new THREE.Vector3()); m.position.sub(c); mesh.add(m);
    } else mesh.add(new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.06, 0.1), new THREE.MeshLambertMaterial({ color: CONFIG.loot.rarityColour[it.rarity] || '#9a9a9a' })));
    scene.add(mesh);
    var p = ThrowRules.launch(CONFIG.throwing, o, d, ThrowRules.speed(CONFIG.throwing, it, statFx().throwMul)); // 2026-11-29: Strength (throw distance)
    mesh.position.set(p.x, p.y, p.z);
    flights.push({ item: it, p: p, mesh: mesh, shiv: !!it.thrownShiv, axis: right.negate(), spin: it.thrownShiv ? CONFIG.throwing.shivSpin : CONFIG.throwing.spin });
    Sfx.whoosh(it.thrownShiv ? 'shiv' : 'bare');
    return true;
  }
  // 2026-11-18 (Laurent): a thrown Shiv that hits a surface stays stuck in it, blade in along its flight (CONFIG.throwing.stick),
  // a pickup that you (or a Pirate) pull out with the pull sound. Not on creatures (it falls as before) nor doors (they slide).
  // Returns true when it stuck: the flight mesh stays in the scene as the pickup's look.
  function stickShiv(f, h) {
    var S = CONFIG.throwing.stick; if (!S || !S.on || h.kind === 'target' || (h.box && h.box.mat === 'door' && !S.doors)) return false;
    var v = new THREE.Vector3(f.p.vx, f.p.vy, f.p.vz); if (v.lengthSq() < 1e-6) return false; v.normalize();
    var pm = f.mesh.userData.point; if (!pm) return false;
    f.mesh.updateMatrixWorld(true);
    var now = new THREE.Vector3(0, 1, 0).applyQuaternion(pm.getWorldQuaternion(new THREE.Quaternion())).normalize();
    f.mesh.quaternion.premultiply(new THREE.Quaternion().setFromUnitVectors(now, v)); // the point along the flight, its roll kept
    var half = f.mesh.userData.half || 0.12, c = half - S.depth;
    f.mesh.position.set(h.x - v.x * c, h.y - v.y * c, h.z - v.z * c);
    var tp = pm.userData.parts && pm.userData.parts.tip; // the model's own point: put it exactly depth m inside the surface
    if (tp) { f.mesh.updateMatrixWorld(true); var tw = tp.getWorldPosition(new THREE.Vector3()); f.mesh.position.add(new THREE.Vector3(h.x + v.x * S.depth, h.y + v.y * S.depth, h.z + v.z * S.depth).sub(tw)); }
    var hl = Math.sqrt(v.x * v.x + v.z * v.z) || 1, px = h.x - v.x / hl * S.pickBack, pz = h.z - v.z / hl * S.pickBack;
    if (h.kind === 'floor' || h.kind === 'top' || !LevelGraph.spaceAt(LEVEL, px, pz)) { px = h.x; pz = h.z; }
    Loot.drop(f.item, px, pz, { mesh: f.mesh, y: Math.max(0, h.y), stuck: true });
    if (h.box && h.box.mat === 'crate') Sfx.from(h, 25).shivCrate(); else Sfx.from(h, 25).shivMetal();
    var sp = LevelGraph.spaceAt(LEVEL, px, pz);
    if (sp) onNoise('throwLand', ThrowRules.noise(CONFIG.throwing, f.item), { x: px, z: pz, spaces: [sp.id], lure: true });
    run.shivsStuck = (run.shivsStuck || 0) + 1;
    return true;
  }
  function updateFlights(dt) {
    var T = CONFIG.throwing;
    flights = flights.filter(function (f) {
      var fp0 = { x: f.p.x, y: f.p.y, z: f.p.z };
      var h = ThrowRules.step(f.p, T, dt, throwHit(f.shiv));
      kill('moth', Moths.segment(fp0, f.p, 'thrown')); // Moth M3: a thrown item kills the Moths it passes and flies on
      Roaches.segment(fp0, f.p); // R3: and the Roaches it passes [CLAUDE]
      f.mesh.position.set(f.p.x, f.p.y, f.p.z); f.mesh.rotateOnWorldAxis(f.axis, f.spin * dt);
      if (!h) return true;
      if (f.shiv && stickShiv(f, h)) return false; // 2026-11-18 (Laurent): it stays stuck where it hit
      scene.remove(f.mesh);
      if (h.kind === 'target' && f.shiv && (h.target.egg || h.target.hatch)) { // E3: a cluster bursts at you; a tiny Centipede takes the stab
        var ek = EggClusters.hit(h.target, T.shiv.damage, h.part, 'thrown', { family: 'melee' });
        if (h.target.hatch) { Sfx.hitBody('thrown'); UI.hitmarker({ head: false, kill: ek }); if (ek) kill('hatchling'); } else if (ek) kill('egg'); // R999: a burst cluster counts
        var hs0 = h.target.spheres[0]; h.x = hs0.x; h.z = hs0.z;
      } else if (h.kind === 'target' && f.shiv && h.target.centi) { // C3: the Shiv's stab damage (no instant head kill on a Centipede)
        var ck = Centipedes.hit(h.target.centi, T.shiv.damage, h.part, 'thrown', { family: 'melee' });
        if (h.part === 'head') Sfx.hitHead('thrown'); else Sfx.hitBody('thrown');
        UI.hitmarker({ head: h.part === 'head', kill: ck });
        if (ck) kill('centipede');
      } else if (h.kind === 'target' && f.shiv && h.target.pirate) { // R353: a Pirate takes the Shiv as an Astropod does (a head hit kills, ignores armour); it notices you
        var pir = h.target.pirate, pdmg = h.part === 'head' && T.shiv.headKills ? pir.hp : T.shiv.damage;
        var pk = Pirates.hit(pir, pdmg, h.part, 'thrown', { family: 'melee' }, player); mercHit(pir, 'thrown' + Math.round(run.time * 20), pk); if (pk) pirateKill(pir);
        // 2026-11-18 (Laurent): the Shiv on a plate plays only the Shiv striking metal: no sparks, no clank, no plate-break sound, no landing clang
        var onPlate = pir.lastHit && pir.lastHit.soak > 0; if (onPlate) { Sfx.shivMetal(CONFIG.audio.sampleShiv.plateVol); f.quiet = true; }
        if (fleshToo(pir, pk)) { if (h.part === 'head') Sfx.hitHead('thrown'); else Sfx.hitBody('thrown'); }
        UI.hitmarker({ head: h.part === 'head', kill: pk });
        if (pk) run.pirateKills = (run.pirateKills || 0) + 1;
        h.x = pir.x; h.z = pir.z;
      } else if (h.kind === 'target' && f.shiv) { // R200: stab damage, a head hit kills, ignores armour; the hit Astropod notices you
        var pod = h.target.pod, dmg = h.part === 'head' && T.shiv.headKills ? pod.hp : T.shiv.damage;
        var killed = Astropods.damage(pod, dmg, player);
        if (h.part === 'head') Sfx.hitHead('thrown'); else Sfx.hitBody('thrown');
        UI.hitmarker({ head: h.part === 'head', kill: killed });
        if (killed) { kill(pod.mangler ? 'mangler' : 'astropod'); Sfx.from(pod).podDie(1); }
        h.x = pod.x; h.z = pod.z; // it falls where the Astropod is (the corpse, if it died)
      }
      var land = ThrowRules.landing(T, h, f.p.vx, f.p.vz);
      if (!LevelGraph.spaceAt(LEVEL, land.x, land.z)) { land.x = f.p.x - f.p.vx * 0.05; land.z = f.p.z - f.p.vz * 0.05; }
      if (!LevelGraph.spaceAt(LEVEL, land.x, land.z)) { land.x = player.x; land.z = player.z; land.y = 0; }
      // 2026-11-12: a fragile item (meds, glass valuables) shatters on any landing and is gone; metal ones clang
      var broke = ThrowRules.fragile(T, f.item);
      var splat = broke && (T.splat || []).indexOf(f.item.item) >= 0; // 2026-11-25 (R1488): the Feral Tomato splats
      if (broke) { if (splat) Sfx.from(land, 12).splat(0.6); else Sfx.from(land, 25).shatter('item'); shatterBits(land, f.item, splat); } // R280: where it lands, fading over 25 m (CLAUDE)
      else {
        // 2026-11-29: it rests on what it landed on: a prop top, the raised floor under the wall it hit (h.y: the hit's height; the
        // floor under a raised floor before, inside it), never under it (the mesh was lifted before but its pickup height was not)
        Loot.drop(f.item, land.x, land.z, { near: h.kind === 'wall' && typeof h.y === 'number' ? h.y : land.y });
        // 2026-11-18 (Laurent): a Shiv off a Pirate's plate (f.quiet) makes no landing clang
        if (f.quiet) Loot.drops(); // nothing to play
        else if (f.shiv && h.kind !== 'target' && h.box && h.box.mat === 'crate') Sfx.from(land, 25).shivCrate(); // 2026-11-18 (Laurent): the Shiv striking a crate
        else if (f.shiv && h.kind !== 'target') Sfx.from(land, 25).shivMetal(); // 2026-11-18 (Laurent): the Shiv striking metal
        else if (ThrowRules.metal(T, f.item)) Sfx.from(land, 25).clang(); else Sfx.from(land, 25).thunk();
      }
      var sp = LevelGraph.spaceAt(LEVEL, land.x, land.z);
      if (sp && !(h.kind === 'target' && f.shiv)) onNoise('throwLand', ThrowRules.noise(T, f.item), { x: land.x, z: land.z, spaces: [sp.id], lure: true });
      return false;
    });
  }
  // HP per second the player loses to floor fire right now: the strongest floor patch under the feet x CONFIG.fire.playerShare
  function playerBurnDps() {
    var F = CONFIG.fire, best = 0, by = null;
    Weapons.fireZones().forEach(function (f) {
      if (f.surf === 'wall' || f.dps <= best) return;
      // 2026-11-29 (Laurent: "fire doesn't work when on an elevated floor"): feet measured from the patch's own floor (it was 0 m,
      // so no fire on a raised floor burned you); feet more than half a metre under it are on a lower floor
      var fy = f.y || 0; if (player.y > fy + F.maxFeetY || player.y < fy - 0.5) return;
      var dx = player.x - f.x, dz = player.z - f.z, r = f.r + F.playerMargin;
      if (circle && f.by && f.by.cb && !CircleRules.canHurt(circle.m, f.by.cb.id, 'you')) return; // C4: friendly fire off, a teammate's fire does not burn you (R2083)
      if (dx * dx + dz * dz < r * r) { best = f.dps; by = f.by; }
    });
    if (circle && best > 0) { circle.killer = by && by.cb ? by.cb.id : null; circle.killerT = run.time; circle.killerHow = 'fire'; } // C4 (R2101): burnt to death in a bot's fire is its kill; your own, a self kill
    return best * F.playerShare;
  }
  // Shards of a shattered item: a few small flat pieces that scatter on the floor and fade (placeholder look)
  var shards = [];
  function shatterBits(at, it, splat) { // splat (2026-11-25): red pulp, not glass
    var col = splat ? CONFIG.throwing.pulp || 0x9a2418 : it.kind === 'med' ? 0xd8e4e0 : 0xb8d0d8, n = 7;
    for (var i = 0; i < n; i++) {
      var m = new THREE.Mesh(new THREE.BoxGeometry(0.03 + Math.random() * 0.03, 0.006, 0.02 + Math.random() * 0.03),
        new THREE.MeshLambertMaterial({ color: col, transparent: true, opacity: 0.9 }));
      var a = Math.random() * Math.PI * 2, sp = 0.6 + Math.random() * 1.2;
      m.position.set(at.x, (at.y || 0) + 0.05, at.z);
      m.userData = { vx: Math.cos(a) * sp, vz: Math.sin(a) * sp, vy: 1 + Math.random() * 1.5, t: 0, floor: at.y || 0 };
      scene.add(m); shards.push(m);
    }
  }
  function updateShards(dt) {
    shards = shards.filter(function (m) {
      var u = m.userData; u.t += dt;
      if (m.position.y > u.floor + 0.004) { u.vy -= 9.8 * dt; m.position.x += u.vx * dt; m.position.z += u.vz * dt; m.position.y = Math.max(u.floor + 0.004, m.position.y + u.vy * dt); m.rotation.y += 8 * dt; }
      if (u.t > 3) m.material.opacity = Math.max(0, 0.9 * (1 - (u.t - 3) / 1.5));
      if (u.t > 4.5) { scene.remove(m); m.geometry.dispose(); m.material.dispose(); return false; }
      return true;
    });
  }
  function clearFlights() { if (typeof Grenades !== 'undefined') Grenades.reset(); flights.forEach(function (f) { scene.remove(f.mesh); }); flights = []; hideArc(); throwAim.t = 0; shards.forEach(function (m) { scene.remove(m); }); shards = []; }

  function firstMed() {
    var meds = inv.items.filter(function (o) { return o.kind === 'med'; });
    meds.sort(function (a, b) { return a.y - b.y || a.x - b.x; });
    if (!meds.length && inv.worn) meds = inv.worn.inner.items.filter(function (o) { return o.kind === 'med'; }).sort(function (a, b) { return a.y - b.y || a.x - b.x; }); // R420: then the worn grid
    if (!meds.length && inv.quick) meds = inv.quick.filter(function (o) { return o && o.kind === 'med'; }); // 2026-11-16: then the quick slots
    return meds[0] || null;
  }

  function openInv(box) {
    invOpen = true; openBox = box || null;
    Weapons.clearBuffer(); // R80: a buffered melee press is dropped
    // Sound pass 2: a container's open sound, then rummaging while it still hides items; your own grid unzips
    if (openBox) { Spawner.setLooting(true); Sfx.boxOpen(openBox); run.rummageT = CONFIG.audio.foley.rummage.firstAfter; }
    else Sfx.unzip();
    if (document.pointerLockElement) document.exitPointerLock();
    document.body.classList.toggle('invHolo', !!(CONFIG.watch && CONFIG.watch.inventory === 'B')); // 2026-11-18 (R741): version B
    InvUI.show(inv, openBox);
    // 2026-11-28 (Laurent): the visor (Welder Mask window, helmet rims) stays on while the inventory is open, under it (#visor z 4, #inv z 8); was hidden (2026-11-21)
  }
  function closeInv(quiet, sound, byEsc) {
    if (!invOpen) return;
    invOpen = false;
    if (!quiet || sound) { if (openBox) Sfx.boxClose(openBox); else Sfx.invClose(); } // 2026-11-25: the zip shut, or the container's lid and latch (not when the game closes it)
    if (openBox) Spawner.setLooting(false); // the loot grace (CONFIG.spawn.lootGrace) starts now
    openBox = null;
    // 2026-11-19 fix (Laurent: "When closing the inventory, the health bar on the left appears for a frame"): invUp went off one
    // frame after invHolo (ui-look.js), and invUp without invHolo is version A's health bar (ui-look.css). Both go off together now
    document.body.classList.remove('invHolo', 'invUp');
    InvUI.hide();
    if (window.Visor) Visor.hide(false);
    // 2026-12-01 (Laurent: "pressing esc closes inventory and doesn't open the menu"): closed with Esc, the lock waits for that Esc to be
    // let go (as resume(true)): asked for while it is down, the browser dropped the lock to the same Esc and the pause screen opened
    if (!quiet && (state === 'playing' || state === 'walk') && !noLock && !debugOpen) { if (byEsc) { lockOnEscUp = true; escResumeAt = performance.now(); } else lock(); } // 2026-11-23: in the HUB too (an item taken in hand)
  }

  function rarityCounts() {
    var c = {};
    InvRules.allItems(inv).forEach(function (o) { c[o.rarity] = (c[o.rarity] || 0) + 1; }); // R403: items inside Storage items count too
    return c;
  }

  // ---- 2026-11-22 walkable HUB (hub-walk-plan.md, R1176 to R1187): the ship you walk between raids ----
  // state 'walk': walk, sprint, jump, no weapons, no threats (R962, R966); F talks to a trader, opens the stash locker or the Raid
  // terminal (R1182); Tab the HUB menu's Stash tab (2026-11-26), Tab again back; Esc (or Start) the HUB menu, whose BACK TO THE SHIP button comes back here.
  var walkNoMenu = false, walkBack = false, walkPromptEl = null, walkStartAt = 0; // walkBack: left for the menu, so coming back keeps your spot
  function walkPrompt(text) {
    if (!walkPromptEl) { walkPromptEl = document.createElement('div'); walkPromptEl.id = 'walkPrompt'; document.body.appendChild(walkPromptEl); }
    walkPromptEl.textContent = text || ''; walkPromptEl.classList.toggle('on', !!text && state === 'walk' && !invOpen && document.getElementById('hub').classList.contains('hidden')); // 2026-11-26: never over the HUB menu
  }
  // Into the ship: here if this page has the HUB map, else load it (the page reloads; Save.view 'walk' brings you back in)
  function goWalk(fromRaid) {
    if (!Save.current()) { Hub.toMenu(); return; }
    if (LEVEL.hub) { Input.resetPad(); startWalk(walkBack && !fromRaid); return; } // 2026-11-23: a button held from the menu does not act in the walk
    var hm = (CONFIG.hubWalk && CONFIG.hubWalk.map) || 'hub-ship';
    if (typeof Loading !== 'undefined') Loading.show(Loading.arm({ kind: 'ship', file: hm })); // 2026-11-23: the ship's loading screen
    Save.view('walk'); location.href = MapPick.urlFor(hm);
  }
  function startWalk(keepSpot) {
    var sv = Save.current(); if (!sv || !LEVEL.hub) return false;
    if (typeof Dossier !== 'undefined') Dossier.hide();
    Smoking.setLook(lighterLook()); // 2026-11-24: the save's lighter colour in the walkable HUB
    if (state === 'hub') closeStash();
    closeInv(true); InvUI.hide();
    Save.setLive(true); Save.view('walk');
    state = 'walk'; hubStash = null; walkNoMenu = false; walkBack = false; walkStartAt = performance.now(); // 2026-11-28 (Laurent): the Esc that closed a HUB menu also drops the new mouse lock; that is not a call for the settings screen
    HealthRules.reset(player); player.using = null; held = null; HeldView.hide();
    armour = null; setArmour(applyLoadout(sv.loadout, false));
    sv.loadout = stripMarks(snapshotLoadout()); Save.write();
    Weapons.holster(true); // no weapons in the HUB (R966)
    if (Look.flashOn()) Look.toggleFlash();
    if (!keepSpot) statFx(), Player.reset(player, LEVEL.playerStart); // R1186: you stand in your own quarters
    rangeLeave(); HubWalk.refresh(sv); // 2026-11-28: before the doors, so the Shooting Range's door knows whether it is open
    var rgW = HubWalk.range && HubWalk.range(), rgDoor = rgW && rgW.open ? rgW.door.id : null;
    Doors.reset(LEVEL.doors.filter(function (d) { return d.lock && !d.exit && !d.seam && d.id !== rgDoor; }).map(function (d) { return { id: d.id, type: d.lock.type, level: d.lock.level || 1, unique: d.lock.unique || null }; }));
    rangeKeepOpen();
    Power.reset(); Power.blackoutReset(null); applyPower(); // the HUB: no blackouts
    Look.reset(Math.random, { on: builtLamps.map(function (l) { return l.def.id; }) }); // every lamp on, none faulty (R1185)
    Sfx.ensure(); Sfx.startHubBed(); // W4: the HUB's calm bed (CONFIG.audio.hubBed), not the raid's Dread
    Sfx.setOcclusion(function () { return false; });
    hearDoors = FloorSound.hearPass(LEVEL, Doors.passable, elevOpen); hearAll = FloorSound.hearPass(LEVEL, null, elevOpen);
    Sfx.setPlacer(function (at, range) { return FloorSound.place(LEVEL, CONFIG.floorLinks.sound, player, at, range, soundPath, SoundKit.falloff); });
    Stamina.reset();
    UI.show(null); document.getElementById('hud').classList.add('hidden');
    headChanged();
    walkPrompt('');
    if (!noLock) lock();
    if (typeof Intro !== 'undefined') Intro.ready(); // 2026-11-26: a new save's welcome line fades out on the ship
    return true;
  }
  // 2026-11-23: leaving the walk: a lit cigarette is flicked away, a can being drunk or a Ration being eaten is finished at once, the rest goes back
  function walkDrop() {
    rangeLeave(); // 2026-11-28: the Shooting Range's magazines put back before the loadout is written
    if (lighterOut) setLighterOut(false);
    if (player.using) { player.using.left = 0; usingStep(0, {}); }
    if (held && held.smoking && SmokeRules.lit(Smoking.state())) { held = null; Smoking.discard(); Sfx.cigDragStop(); }
    if (held && held.cola && Cola.state() && Cola.state().state !== 'held') { held = null; Cola.stop(); }
    if (held && held.food && Food.state() && Food.state().state !== 'held') { held = null; Food.stop(); } // 2026-11-28: a food being eaten is lost, like a can
    if (held) putAway(true);
  }
  // Leave the walk for a HUB menu tab (Esc: the tab the menu was on; a trader: TRADERS on that trader)
  function walkMenu(tab, trader) {
    if (state !== 'walk') return;
    walkDrop();
    var sv = Save.current(); if (sv) { sv.loadout = stripMarks(snapshotLoadout()); Save.write(); }
    walkNoMenu = true; walkBack = true; walkPrompt('');
    if (document.pointerLockElement) document.exitPointerLock();
    state = 'menu';
    Hub.open(tab, trader);
  }
  function walkInv(open, byEsc) {
    if (open) { rangeLeave(); openInv(null); walkPrompt(''); return; } // 2026-11-28: out of the range's free ammo first
    closeInv(true, true); // 2026-11-25: with its close sound
    var sv = Save.current(); if (sv) { sv.loadout = stripMarks(snapshotLoadout()); Save.write(); }
    if (!noLock && !debugOpen) { if (byEsc) { lockOnEscUp = true; escResumeAt = performance.now(); } else lock(); } // 2026-12-01: closed with Esc, lock on its keyup
  }
  // The terminal's START RAID while the ship is loaded: load the raid map (the one picked in the list, else the last one raided), and go
  // 2026-11-22 space map (raid-map-plan.md): START RAID on a dot. The map loaded now starts at once; another map reloads the page
  // on it and starts there (hub:go, as the ship's terminal does)
  function raidTo(file) {
    if (file === MapPick.current() && !LEVEL.hub) { closeStash(); startRun({ hub: true }); if (typeof Loading !== 'undefined') Loading.done(); return; }
    try { localStorage.setItem('dto.raidMap', file); } catch (e) {}
    closeStash(); Save.view('hub:go'); location.href = MapPick.urlFor(file);
  }
  function raidFromShip() {
    var hm = (CONFIG.hubWalk && CONFIG.hubWalk.map) || 'hub-ship', pk = document.getElementById('mapPick'), last = null;
    try { last = localStorage.getItem('dto.raidMap'); } catch (e) {}
    var m = pk && pk.value && pk.value !== hm ? pk.value : last && last !== hm ? last : (CONFIG.level.defaultMap || 'ship');
    if (typeof SpaceMapRules !== 'undefined' && SpaceMapRules.lockedFile(CONFIG.hub.spaceMap, m, Save.current())) m = CONFIG.level.defaultMap || 'test-map'; // 2026-11-26 (R1539): a locked map: The RIG
    if (typeof Loading !== 'undefined') { // 2026-11-22: the loading screen from the ship too (no map picture here; the station model turns)
      var pl = typeof SpaceMapRules !== 'undefined' && SpaceMapRules.byFile(CONFIG.hub.spaceMap, m);
      Loading.show(Loading.arm({ name: pl ? pl.name : m, file: m, model: pl && typeof SpaceMap !== 'undefined' ? SpaceMap.turntable(pl.id, (CONFIG.hub.loading || {}).model) : null }));
    }
    closeStash(); Save.view('hub:go'); location.href = MapPick.urlFor(m);
  }
  // 2026-11-26: the worn Storage item's rustle with a walking or sprinting step (CONFIG.storageNoise); grow(add): its extra range, in a raid
  function bagStep(kind, grow) {
    var S = CONFIG.storageNoise, SG = CONFIG.player.speedGauge, f = kind === 'walkStep' && SG && SG.on ? player.gaitF : 1, b = BagNoiseRules.of(S, inv.worn);
    if (!b) return;
    Sfx.bagStep(b.mat, BagNoiseRules.vol(S, inv.worn, kind, f));
    if (grow) grow(BagNoiseRules.add(S, inv.worn, kind, f));
  }
  // W4: your footsteps in the ship, the raid's step cue at the raid's levels (nobody is listening here)
  function walkStep(kind) {
    if ((kind === 'walkStep' || kind === 'sprintStep') && inv.worn && typeof BagNoiseRules !== 'undefined') bagStep(kind); // 2026-11-26: the worn Storage item's rustle in the ship too
    var SG = CONFIG.player.speedGauge;
    if (kind === 'walkStep') Sfx.step(SG && SG.on ? SG.stepVol.crouch + (SG.stepVol.walk - SG.stepVol.crouch) * player.gaitF : 0.6);
    else if (kind === 'sprintStep') Sfx.step(1);
    else if (kind === 'crouchStep') Sfx.step(0.15);
    else if (kind === 'land') Sfx.step(0.8);
  }
  // The watch face in the HUB (no raid clock: 00:00, Laurent 2026-11-23)
  function walkWatch() {
    return { airlockSoon: false, time: 0, extractLeft: 0, hp: player.hp, extra: player.extra, armour: player.armourHp,
      use: player.using ? 1 - player.using.left / player.using.total : -1,
      stamina: Stamina.value(), staminaMax: Stamina.max(), staminaEmpty: Stamina.empty(), staminaBoost: Stamina.boostLeft() };
  }
  // ---- 2026-11-28 (Laurent): the HUB Shooting Range (CONFIG.hubWalk.range, rules/range.js, hub-walk.js buildRange). Open once the
  // Firearm Specialist quest is done. Walk in and the gun comes up; walk out (or open the inventory, a menu, a cigarette...) and it
  // goes down again with every magazine as it was on the way in: reloads in the range take nothing from the inventory. Pointing
  // out of the doorway (at the corridor and the traders) holds the gun low with the trigger dead (forceLow), and an unseen box across
  // the doorway stops any round, so no trader can be aimed at or shot from the range.
  var rangeIn = false, rangeMags = null, rangeTemp = false, rangeActive = 0; // rangeTemp: a rack weapon was taken; rangeActive: the slot in hand on the way in
  function activeSlot() { var h = Weapons.hudInfo().hands || [], i = -1; h.forEach(function (o, k) { if (o.active) i = k; }); return Math.max(0, i); }
  function loadWeapons(list, active) { // [{ id, mag, rounds, favour, attach }] into the hands, slot `active` up
    Weapons.reset(list.map(function (w) { return w.id; }));
    list.forEach(function (w, i) { Weapons.loadSlot(i, w.mag, w.rounds, w.favour); if (w.attach) Weapons.setAttach(i, w.attach); });
    if (active > 0 && active < list.length) Weapons.equip(active);
  }
  // 2026-11-28 (Laurent: "Whatever weapon the player is using, the moment they step out of the Shooting Range or enter raid, that weapon
  // is gone and the player is back to their equipped loadout"): F on a rack weapon puts it in the slot in hand, full; the other slots
  // keep theirs. Walking out (or the inventory, a menu, a cigarette...) brings back the loadout you walked in with (rangeLeave), and the
  // loadout the save keeps is always that one (snapshotLoadout), so a raid never starts with a rack weapon.
  function rangeTake(id) {
    var cfg = CONFIG.weapons[id]; if (!rangeIn || !cfg) { Sfx.deny(); return; }
    var now = Weapons.slotsInfo().map(function (o) { return { id: o.id, mag: o.mag, rounds: o.rounds, favour: o.favour, attach: o.attach }; }), ai = activeSlot();
    var gun = { id: id, mag: cfg.magSize || 0 };
    if (!now.length) { now = [gun]; ai = 0; } else now[ai] = gun;
    loadWeapons(now, ai); Weapons.holster(false); rangeTemp = true;
    HubWalk.rackTaken(Weapons.ids());
    Sfx.swap();
  }
  var W_RACK_REACH = 2.4; // m: how far F reaches a rack weapon [CLAUDE]
  function rangeWant() {
    var R = CONFIG.hubWalk.range, rg = HubWalk.range && HubWalk.range();
    if (!R || !R.on || !rg || !rg.open) return false;
    return RangeRules.inside(rg.space, rg.door, player.x, player.z, R.inStep) && !held && !lighterOut && !player.using && !player.seat && !invOpen && !colaLocked();
  }
  function rangeEnter() { rangeIn = true; rangeMags = Weapons.slotsInfo(); rangeActive = activeSlot(); rangeTemp = false; Weapons.clearBuffer(); Weapons.holster(false); }
  function rangeLeave() {
    if (!rangeIn) return;
    rangeIn = false; Weapons.holster(true); Weapons.clearBuffer(); Weapons.takeReturned();
    if (rangeTemp) { loadWeapons(rangeMags.filter(function (o) { return !o.thrown; }), rangeActive); Weapons.holster(true); HubWalk.rackTaken([]); } // the rack weapons go back, your own come back
    else RangeRules.restorePlan(rangeMags, Weapons.slotsInfo()).forEach(function (p) { Weapons.loadReal(p.i, p.mag, p.rounds, p.favour); });
    rangeMags = null; rangeTemp = false;
  }
  function rangeDoorOf(d) { var rg = HubWalk.range && HubWalk.range(); return !!(d && rg && rg.open && d.def.id === rg.door.id); }
  function rangeKeepOpen() { // the range's door is always open once the range is
    var rg = HubWalk.range && HubWalk.range(), d = rg && rg.open ? Doors.byId(rg.door.id) : null;
    if (!d || (d.state.state === 'open' && !d.state.locked)) return;
    d.state.locked = false; d.state.state = 'open'; d.state.t = 1; d.state.wantClose = false;
  }
  // 2026-11-28 (recoil review): how the player moves, for the gun's spread and recoil (CombatRules.coneDeg, crouchRecoil)
  function weaponMove() {
    var P = CONFIG.player;
    return { speed: Math.sqrt(player.vx * player.vx + player.vz * player.vz), walkSpeed: P.walkSpeed, crouchSpeed: P.crouchSpeed,
      crouch: player.crouchAmt || 0, air: !player.onGround && !player.swimming && !player.climbing,
      side: player.vx * Math.cos(player.yaw) - player.vz * Math.sin(player.yaw) }; // side: m/s to the right of the view (2026-11-28 aim sway)
  }
  function rangeStep(dt, a) {
    var R = CONFIG.hubWalk.range, rg = HubWalk.range(), cp = Math.cos(player.pitch), origin = eyePos();
    var dir = { x: -Math.sin(player.yaw) * cp, y: Math.sin(player.pitch), z: -Math.cos(player.yaw) * cp };
    var boxes = shotBoxes.concat(Doors.shotBoxes(), Glass.shotBoxes(), rg.boxes, [rg.stop]);
    var out = CombatRules.cast(origin, dir, 200, boxes.concat([rg.aim]), [], 0).box === rg.aim; // the view goes out through the doorway
    var pools = {}; Object.keys(CONFIG.loot.ammoFound).forEach(function (f) { pools[f] = R.pool; });
    Weapons.setPools(pools); Weapons.setCells(pools);
    if (Weapons.thrownCurrent()) { a.fire = a.fireHeld = a.aim = a.reload = false; }
    var meleeHeld = Weapons.config().family === 'melee', none = function () {};
    var rec = Weapons.update(dt, a, {
      origin: origin, dir: dir, aiming: a.aim && !meleeHeld, feetY: player.y, forceLow: out,
      autoReload: !!(CONFIG.hub.easyAutoReload && Save.current() && Save.current().mode === 'easy'),
      sprinting: !!(player.sprinting || player.climbing), runPhase: player.bobPhase || 0, move: weaponMove(), pitch: player.pitch, // move, pitch: 2026-11-28 recoil review
      recoilMul: statFx().recoilMul, spreadMul: statFx().spreadMul, // 2026-11-29: the Precision stat on the Shooting Range too
      climb: player.pull, // 2026-11-28: the pull-up seen from your eyes (hands on the ledge, anim/climb-hands.js)
      boxes: boxes, near: null, targets: [], onNoise: none,
      feed: function (type, n, prefer) { return RangeRules.feed(CONFIG.ammoKinds, type, n, prefer); },
      feedCell: function (type, n, prefer) { return RangeRules.cell(CONFIG.ammoKinds, type, n, prefer); },
      onImpact: function (at) { HubWalk.rangeImpact(at); },
      passRay: none, swing: none, glassRay: none, waterPlayer: none, shove: none, onStruck: none,
      waterOf: function () { return null; }, waterRay: function () { return null; }, waterTargets: function () { return []; },
      onHit: function () { return false; }
    });
    Weapons.takeReturned(); // a Fuel / Plasma reload's old clip: nothing goes back in the grid (nothing was taken)
    player.pitch += rec.pitch; player.yaw += rec.yaw;
  }
  function walkTick(dt, a) {
    if (a.pause) { walkPause(); return; } // 2026-11-26 (Laurent): Esc in the HUB shows the settings (pause) screen, not the HUB menu
    if (invOpen) {
      if (a.inventory || a.escape || a.interact) walkInv(false, a.escape && !a.inventory && !a.interact);
      return;
    }
    if (a.inventory) { if (colaLocked() || player.using) Sfx.deny(); else { Sfx.menuClick && Sfx.menuClick(); walkMenu('stash'); } return; } // 2026-11-26 (Laurent): Tab opens the HUB menu's Stash tab (as F at the locker), not the inventory alone
    // 2026-11-23 (Laurent): in the HUB you can smoke, use the lighter, drink a cola, eat a Ration and look at your watch (its timer at 00:00).
    // The same item rules as a raid (usingStep, smokeStep, colaStep, heldStep); the gun never comes up (gunBack); nobody hears (onNoise)
    if (a.quick >= 0) quickUse(a.quick); else if (a.quickStep) quickStep(a.quickStep); // quick slots: a cigarette, a can, a Ration in hand
    usingStep(dt, a);
    smokeStep(dt, a);
    colaStep(dt, a);
    foodStep(dt, a); // 2026-11-28
    heldStep(a);
    var rWant = rangeWant(); if (rWant && !rangeIn) rangeEnter(); else if (!rWant && rangeIn) rangeLeave(); // 2026-11-28 the Shooting Range
    rangeKeepOpen();
    var watchBlock = !!(a.fire || a.aim || a.reload || a.melee || player.sprinting || (a.sprint && a.moveZ > 0.2) || lighterOut);
    if (rangeIn) { // the raid's weapon keys work; the rest as in the ship
      a.throwHeld = false; a.useMed = false; a.quick = -1; a.quickStep = 0; a.leftStab = false;
      var mH = Weapons.config().family === 'melee';
      if (a.fire || a.fireHeld || a.aim || a.melee) a.sprint = false;
      if (gunFov !== null) { var fk = Math.tan(gunFov * Math.PI / 360) / Math.tan(baseFov() * Math.PI / 360); a.lookX *= fk; a.lookY *= fk; }
      if (a.aim && !mH) { var zk = 1 / (1 + (Weapons.zoom() * Weapons.aimZoom() - 1) * Math.max(0, Math.min(1, ((Weapons.view() && Weapons.view().userData.aimFrac || 0) - 0.55) / 0.45))); a.lookX *= CONFIG.aim.aimLookScale * zk; a.lookY *= CONFIG.aim.aimLookScale * zk; }
      a.aimMul = a.aim && !mH ? Weapons.aimWalk() : 1;
    } else {
      a.fire = a.fireHeld = a.aim = a.reload = a.melee = false; a.slot = -1; a.cycle = 0; a.throwHeld = false; a.useMed = false; a.quick = -1; a.quickStep = 0; a.leftStab = false;
      Weapons.clearBuffer();
    }
    Smoking.setHide(smokeHide()); Smoking.update(dt); // 2026-11-29: never three arms (smokeHide)
    colaUpdate(dt); foodUpdate(dt);
    HeldView.update(dt, player.using ? 1 - player.using.left / player.using.total : -1, -1, -1, smokeHide() === 'all');
    HealthRules.step(player, dt, CONFIG.player.maxHp);
    Stamina.step(dt); // 2026-12-01 (Laurent): the HUB refills stamina too (sprint and the range drained it, nothing refilled it)
    if (window.Watch) {
      var cstW = Smoking.state();
      Watch.step(dt, a, { blocked: watchBlock, busy: !!(player.using || colaLocked() || (cstW && (cstW.state === 'toMouth' || cstW.state === 'light'))), force: false, holo: false, inv: '', dead: false });
    }
    var blocking = solids.concat(Doors.colliders(), Glass.colliders(), HubWalk.solids());
    var px = player.x, pz = player.z;
    seatStep(a, dt, false); // 2026-11-22: sitting in the HUB too (R1295)
    Player.update(player, a, dt, blocking, walkStep, Stamina);
    legsUpdate();
    if (window.Watch) { Watch.place(camera, dt); Watch.draw(walkWatch()); } // the raised watch arm; its face: health, stamina, the use bar, 00:00
    Sfx.listen(player.x, player.z, player.yaw + (player.headYaw || 0));
    if (typeof Jukebox !== 'undefined') Jukebox.tick(player.x, player.z); // 2026-11-22: the music from where the Jukebox stands
    leanStep(a, dt);
    if (!player.seat) Player.collide(player, blocking);
    if (!LevelGraph.spaceAt(LEVEL, player.x, player.z) && LevelGraph.spaceAt(LEVEL, px, pz)) { player.x = px; player.z = pz; }
    if (rangeIn) rangeStep(dt, a); // 2026-11-28
    aimView(dt, a, Weapons.config().family === 'melee'); // 2026-11-28: the aim field of view and the Longsight's scope in the Shooting Range
    BulletFX.update(dt, { x: player.x, y: Player.eyeHeight(player), z: player.z }, renderer.domElement.height / (2 * Math.tan(camera.fov * Math.PI / 360))); // tracers and landings (the range)
    var sp = LevelGraph.spaceAt(LEVEL, player.x, player.z);
    Doors.update(dt, player, sp ? sp.id : null, onDoorEvent, []);
    var key = Input.device() === 'pad' ? 'X' : Keybinds.name('interact'), ep = eyePos(); // 2026-11-25: the Interact key as set in KEY BINDINGS
    var t = HubWalk.pick(ep.x, ep.z, player.yaw), prompt = HubWalk.promptOf(t, key);
    var d = t ? null : Doors.target(player.x, player.z, player.yaw);
    if (rangeDoorOf(d)) d = null; // 2026-11-28: the Shooting Range's door stays open: no prompt, F does not close it
    var rack = null; // 2026-11-28: a weapon on the range's racks
    if (rangeIn && !t) { var cpR = Math.cos(player.pitch); rack = HubWalk.rackPick(ep, { x: -Math.sin(player.yaw) * cpR, y: Math.sin(player.pitch), z: -Math.cos(player.yaw) * cpR }, W_RACK_REACH); if (rack) { d = null; prompt = '[' + key + '] Take the ' + rack.name; } }
    if (d && !d.def.seam) {
      if (d.state.locked) prompt = d.state.unique === 'Cell' ? 'Locked' : 'Sealed';
      else if (d.state.state === 'closed' || d.state.state === 'closing') prompt = '[' + key + '] Open door';
      else prompt = '';
    }
    if (player.seat) prompt = seatPrompt(key); // 2026-11-22: seated
    else if (!prompt && !t && !(d && !d.def.seam)) { var seatAt = seatTarget(); if (seatAt) { prompt = '[' + key + '] Sit'; if (a.interact) { sitDown(seatAt, false); a.interact = false; } } }
    if (a.interact) {
      if (t && t.kind === 'trader') { Sfx.menuClick && Sfx.menuClick(); walkMenu('traders', t.id); return; }
      if (t && t.kind === 'machine') { Sfx.menuClick && Sfx.menuClick(); walkMenu('traders', t.id); return; } // 2026-11-24: the vending machine's shop page
      if (t && t.kind === 'raid') { Sfx.menuClick && Sfx.menuClick(); walkMenu('raid'); return; }
      if (t && t.kind === 'stash') { Sfx.menuClick && Sfx.menuClick(); walkMenu('stash'); return; }
      if (rack) { rangeTake(rack.id); walkPrompt(prompt); return; } // 2026-11-28
      if (t && t.kind === 'jukebox') { Sfx.menuClick && Sfx.menuClick(); Jukebox.next(); walkPrompt(HubWalk.promptOf(t, key)); return; } // 2026-11-22 the Jukebox add-on
      if (d && !d.def.seam) {
        if (d.state.locked) Sfx.deny();
        else { var res = DoorRules.interact(d.state, Doors.sideOf(d, sp ? sp.id : null)); if (res === 'open') Sfx.doorUnlock(1); else if (res === 'stuck') Sfx.deny(); }
      }
    }
    walkPrompt(prompt);
    padTarget = prompt && prompt.indexOf('[') >= 0 ? 'tap' : ''; // 2026-11-23: X uses what the prompt names (a trader, the terminal, a door, a seat)
  }

  // Aim zoom. 2026-11-28 (Laurent: the Longsight's overlay did not show in the Shooting Range): one function for the raid and the walkable
  // ship (walkTick; outside the range a.aim is always false there, so the view eases back to the normal field of view and the scope stays off)
  function aimView(dt, a, meleeHeld) {
    // 2026-11-21: a Longsight does not zoom the whole view: Look draws a zoomed circle (scopePass); the view itself stays at the normal aim field of view
    var aimOn = a.aim && !meleeHeld && !Weapons.boltBusy(), fov = aimOn ? adsFov() : baseFov(); // 2026-11-25: the FIELD OF VIEW setting; 2026-11-28: the aimed view is the ADS FIELD OF VIEW setting
    // 2026-11-21 (Laurent): the Apex Sight magnifies the whole view a little while aimed (mods.aimZoom); the gun is drawn at the unzoomed field of view (gunFov)
    var gfov = fov; if (aimOn && Weapons.aimZoom() > 1) fov = AttachRules.zoomFov(fov, Weapons.aimZoom());
    if (gunFov === null) gunFov = camera.fov;
    if (Math.abs(gunFov - gfov) > 0.05) gunFov += (gfov - gunFov) * Math.min(1, dt * Weapons.aimBlend());
    if (Math.abs(camera.fov - fov) > 0.05) { camera.fov += (fov - camera.fov) * Math.min(1, dt * Weapons.aimBlend()); camera.updateProjectionMatrix(); }
    var wv = Weapons.view(), wu = wv && wv.userData, af = wu ? (wu.sightFrac != null ? wu.sightFrac : wu.aimFrac || 0) : 0, // sightFrac: less while canted (2026-11-28)
        scopeShow = aimOn && Weapons.zoom() > 1 && (state === 'playing' || state === 'walk');
    Look.setScope(scopeShow ? Math.max(0, Math.min(1, (af - CONFIG.attachments.redDot.showFrom) / (1 - CONFIG.attachments.redDot.showFrom))) : 0, Weapons.zoom(), Weapons.lowlight && Weapons.lowlight()); // + the Lowlight Scope (2026-11-29)
    Look.setWeaponFov(CONFIG.attachments.zoom.weaponKeepsFov && Math.abs(gunFov - camera.fov) > 0.05 ? gunFov : null);
    Look.setOutline(Weapons.outlineOn() && (state === 'playing' || state === 'walk'));
  }
  function pause() { if (state !== 'playing') return; state = 'paused'; walkPausedAt = performance.now(); Settings.refresh(); UI.show('pause'); } // walkPausedAt: also the raid's, so the Esc that opened it never closes it
  function resume(byEsc) { // byEsc (2026-11-30): closed with Esc, so the lock waits for that Esc to be let go (the keyup listener by the click one)
    var relock = function () { if (noLock) return; if (byEsc) { lockOnEscUp = true; escResumeAt = performance.now(); } else lock(); };
    if (state === 'walkPaused') { state = 'walk'; UI.show(null); document.getElementById('hud').classList.add('hidden'); relock(); return; } // back to walking the ship
    state = 'playing'; UI.show(null); relock();
  }
  var lockOnEscUp = false, escResumeAt = 0;
  // 2026-11-26 (Laurent: "When in the Hub, if player pressed Esc, it should show the settings menu"): the raid's pause screen over the ship
  function walkPause() {
    if (state !== 'walk') return;
    walkPrompt('');
    if (document.pointerLockElement) document.exitPointerLock();
    state = 'walkPaused'; walkPausedAt = performance.now(); Settings.refresh(); UI.show('pause');
  }
  var walkPausedAt = 0;
  function toMenu() {
    if (circle || state === 'circleDead' || state === 'circleEnd') { circleLeave(); return; } // 2026-11-30 The Circle: back to the map you came from
    if (state === 'walkPaused') { state = 'walk'; walkMenu(); Hub.toMenu(); return; } // QUIT TO MAIN MENU from the ship: the save menu, as the HUB's MAIN MENU button (no raid to abandon)
    if (run.hub && (state === 'playing' || state === 'paused' || state === 'closing')) { var q = hubRaidEnd(true); UI.toast('RAID ABANDONED: COUNTS AS A DEATH'); if (q) console.log('HUB: raid quit from the pause menu = a death (R997)', q); } // R997
    closeInv(true);
    state = 'menu'; UI.show('menu'); blackout(0); deadShowAt = 0; // 2026-11-27: the death fade's black never follows you to the HUB or the ship
    headChanged(); // 2026-11-21: the EVA muffle and the visor edge only during a raid
    Sfx.stopBed(); if (typeof Jukebox !== 'undefined') Jukebox.stop(); // 2026-11-22: the Jukebox too
    UI.lastRun(lastRun);
    Astropods.clear();
    Pirates.clearAll();
    Centipedes.clear();
    Leeches.clear();
    Whipfins.clear(); whipReset(); // 2026-11-27
    Stalkers.clear(); // 2026-11-30
    Moths.clear();
    EggClusters.clear();
    Roaches.clear();
    GoreBurst.clear(); BleedFx.clear();
    Larvae.clear();
    statFx(), Player.reset(player, LEVEL.playerStart);
    if (document.pointerLockElement) document.exitPointerLock();
    if (Save.live()) { if (CONFIG.hubWalk && CONFIG.hubWalk.on) goWalk(true); else Hub.open(); } // HUB H2: a HUB raid goes back to the HUB; 2026-11-22: to your quarters in the ship (R1186)
  }
  // D4: an alarm blast from the airlock door. Everything within `reach` metres of walking hears it, closed doors or not
  // (the door test says every door is open). Astropods and Pirates go and look (a lure, like a flare), they do not chase you.
  // D6: a far-off sound from an existing cue (a skittering, a door, a gunshot; 2026-11-26 also a Pirate's drop or kick, an Astropod's rattle, hiss or landing) in a space out of sight and a long walk away. Nothing hears it but you: no Astropod or Pirate is lured.
  var lastMood = null;
  function falseAlarm(cue) {
    var A = CONFIG.director.atmosphere.falseAlarm, ps = LevelGraph.spaceAt(LEVEL, player.x, player.z);
    if (!ps || typeof Sfx === 'undefined') return null;
    var walk = NavRules.distancesFrom(LEVEL, { x: player.x, z: player.z, space: ps.id }, null); // 2026-11-24: one search for every space
    var spots = LEVEL.spaces.filter(function (sp) {
      if (sp.kind === 'airlock') return false;
      var c0 = SpaceShape.centre(sp), cx = c0.x, cz = c0.z;
      return !seen(cx, 1, cz) && walk({ x: cx, z: cz, space: sp.id }) >= A.minWalk;
    });
    if (!spots.length) return null;
    var sp = spots[Math.floor(Math.random() * spots.length)], at = { x: SpaceShape.centre(sp).x, z: SpaceShape.centre(sp).z, spaces: [sp.id], size: 1, stepEvery: 0.35 };
    var far = function (v) { var d = Math.sqrt((at.x - player.x) * (at.x - player.x) + (at.z - player.z) * (at.z - player.z)); return v * Math.max(A.farFloor || 0.25, SoundKit.falloff(d, A.range)); };
    if (cue === 'skitter') [0, 350, 700, 1100].forEach(function (ms) { setTimeout(function () { Sfx.from(at, A.range).skitter(0.9, at); }, ms); });
    else if (cue === 'door') Sfx.from(at, A.range).doorSlide(1);
    else if (cue === 'drop') Sfx.from(at, A.range).clatter(1);        // 2026-11-26: a Pirate dropping something (the Pirates' nearby drop)
    else if (cue === 'kick') Sfx.from(at, A.range).bump(1);           // a Pirate kicking or knocking into furniture (the nearby bump)
    else if (cue === 'rattle') Sfx.click(far(0.9), at);              // Astropod rattle (click and hiss take the distance in their volume, not from())
    else if (cue === 'hiss') Sfx.hiss(far(0.8), at);                  // Astropod hiss
    else if (cue === 'podLand') Sfx.from(at, A.range).podLand(0.9);   // an Astropod dropping from the ceiling
    else Sfx.from(at, A.range).shot('muncher');
    return cue + ' in ' + sp.id;
  }
  function airlockAlarm(reach) {
    // 2026-11-20: from the airlock where extraction was called (Airlock Sets), else the first open one
    var open = AirlockRules.openDoors(LEVEL, LEVEL.airRoles || null);
    var ed = open.filter(function (d) { return d.id === LEVEL.airCalled; })[0] || open[0]; if (!ed) return;
    var spaces = [ed.a, ed.b].filter(Boolean), always = function () { return true; };
    Sfx.from({ x: ed.x, z: ed.z, spaces: spaces }, reach).exitAlarm(1);
    Astropods.hear(ed.x, ed.z, reach, spaces, player, always, true);
    Pirates.hear(ed.x, ed.z, reach, spaces, null, always, true);
    Playtest.flag && Playtest.flag('alarm ' + Math.round(reach) + ' m');
  }
  function extract() {
    Director.exDone();
    setTrust(PirateBrain.trustExtract(CONFIG.trust, trust(), run.time, !!run.mercHurt)); // R569: +2 after 10:00 without hurting a Mercenary
    closeInv(true);
    if (held) putAway(true); // the held item counts as carried
    state = 'extracted';
    headChanged(); // 2026-11-21: the EVA muffle and the visor edge only during a raid
    Sfx.extract();
    run.items = InvRules.allItems(inv).length;
    if (document.pointerLockElement) document.exitPointerLock();
    var w = Weapons.totals();
    UI.extracted({ time: run.time, kills: run.kills, killsBy: run.killsBy, items: run.items, rarity: rarityCounts(), cells: InvRules.usedCells(inv), medsUsed: run.medsUsed, distance: player.distance,
      shots: w.shots, lost: w.lost, ammoFound: run.ammoFound, hp: player.hp });
    UI.report(Playtest.finish(runReport(false)));
    var hr = hubRaidEnd(false); // HUB H3: XP, the loadout kept (a Test run: null, nothing kept)
    UI.hubEnd(hr);
    lastRun = null;
    UI.show('extracted');
  }

  // 2026-11-16 extraction window (Laurent): after CONFIG.extract.windowMinutes of run time the airlock closes for good; the screen
  // goes black and it counts as a death (everything carried is lost). Controls stop at once; the world freezes under the fade.
  var closeT = 0;
  var startIndex = 0; // R657: which of LEVEL.playerStarts this run began at
  function blackout(k) { var el = document.getElementById('blackout'); if (el) el.style.opacity = k; }
  function airlockCloses() {
    if (state !== 'playing') return;
    closeInv(true);
    state = 'closing'; closeT = 0;
    Sfx.doorClose(1); Sfx.stopBed(); // [CLAUDE placeholder] the airlock door slamming, the ambience gone
    if (document.pointerLockElement) document.exitPointerLock();
    Playtest.flag && Playtest.flag('airlock closed');
  }

  // 2026-11-20 (Laurent): the bodies that make ripples in shallow water and push its floating trash (CONFIG.hazards.flood.ripples.who).
  // Feet heights, so a body on a walkway or a prop above the water makes none; size 1 = a person.
  // Larvae (V3, 2026-11-22): what crushes a Larva on the floor (R1209: anything): you, Pirates, Astropods on the floor
  var larvaHeard = 0, larvaUnder = 0; // V4: crunches played, and of those from your feet (checks)
  function larvaFeet() {
    var out = [];
    if (player.onGround !== false) out.push({ x: player.x, z: player.z, y: player.y || 0, r: 0, who: 'player' });
    Pirates.trapBodies().forEach(function (b) { var p = b.at.pirate; out.push({ x: p.x, z: p.z, y: p.y || 0, r: 0, who: p }); });
    Astropods.all().forEach(function (p) { if (p.hp > 0 && Astropods.nearFloor(p)) out.push({ x: p.x, z: p.z, y: p.y || 0, r: 0.25 * (p.body || 1), who: 'pod' }); });
    return out;
  }
  // The crunch (R1210, R1218): a noise enemies hear, from you or from the Pirate who stepped on it; an Astropod's step makes no noise
  function larvaCrunch(ev, who) {
    var hear = CONFIG.larvae.game.crunchHear;
    if (typeof Sfx !== 'undefined' && Sfx.larvaCrunch && Math.hypot(ev.x - player.x, ev.z - player.z) < hear) {
      if (who === 'player' && Sfx.underfoot) { // 2026-11-22 (Laurent): yours comes from your feet, toward the side of the foot it was under
        var lx = ev.x - player.x, lz = ev.z - player.z, rx = Math.cos(player.yaw), rz = -Math.sin(player.yaw), sd = lx * rx + lz * rz; // right = (cos yaw, -sin yaw)
        Sfx.underfoot(sd > 0.03 ? 1 : sd < -0.03 ? -1 : 0, CONFIG.larvae.game.underfoot).larvaCrunch(1); larvaUnder++;
      } else Sfx.from({ x: ev.x, z: ev.z }, hear).larvaCrunch(1);
      larvaHeard++;
    } // V4 sound
    if (who === 'player') onNoise('larvaCrunch', ev.noise);
    else if (who && who !== 'pod') { var sp = LevelGraph.spaceAt(LEVEL, ev.x, ev.z); onNoise('larvaCrunch', ev.noise, { x: ev.x, z: ev.z, spaces: [sp ? sp.id : null], pirate: who }); }
  }
  function waterMovers() {
    var W = CONFIG.hazards.flood.ripples.who, out = [];
    if (!Hazards.floods().length) return out;
    if (W.player) out.push({ key: player, x: player.x, z: player.z, y: player.y || 0, size: 1 });
    if (W.pirates) Pirates.trapBodies().forEach(function (b) { var p = b.at.pirate; out.push({ key: p, x: p.x, z: p.z, y: p.y || 0, size: 1 }); });
    if (W.astropods) Astropods.all().forEach(function (p) { if (p.hp > 0 && Astropods.nearFloor(p)) out.push({ key: p, x: p.x, z: p.z, y: p.y || 0, size: 0.8 * (p.body || 1) }); });
    function bySpheres(list, ok, every, size) {
      list.forEach(function (t) { if (!ok(t)) return; var sp = t.spheres || []; for (var i = 0; i < sp.length; i += every) out.push({ key: t.centi || t.hatch || t.roach || t.leech, sub: i, x: sp[i].x, z: sp[i].z, y: sp[i].y - sp[i].r, size: size }); });
    }
    if (W.centipedes) bySpheres(Centipedes.targets(), function (t) { return t.centi.mode === 'floor'; }, 3, 0.7);
    if (W.hatchlings) bySpheres(EggClusters.targets(), function (t) { return !!t.hatch; }, 4, 0.35);
    if (W.roaches) bySpheres(Roaches.targets(), function (t) { return !!t.roach; }, 2, 0.25);
    if (W.mothmaggots) Larvae.waterMovers().forEach(function (m) { out.push(m); }); // V3 (R1213): gliding Mothmaggots ripple the water
    if (W.leeches) bySpheres(Leeches.targets(), function (t) { return !!t.leech && (W.leeches === true || t.leech.s.state === W.leeches); }, 99, 0.5); // R956: 'hunt' = only while it hunts; its head only (the whole body made a thick wake)
    return out;
  }

  // 2026-11-26 (Laurent, R1573): what last hurt you, named on the death screen (CONFIG.death.causes); reset when a run starts
  // 2026-11-27 (Laurent): you lose health and are left under CONFIG.audio.hurtGroans.player.below HP: a groan only you hear, any damage
  // (watched on player.hp, so every source counts); the next one waits until this one ends plus gap s
  var groanHp = null, groanT = 0;
  function groanStep(dt) {
    var G = CONFIG.audio.hurtGroans; if (groanT > 0) groanT -= dt;
    var hurt = groanHp != null && player.hp < groanHp - 0.001; groanHp = player.hp;
    if (!hurt || !G || !G.on || groanT > 0 || !(player.hp > 0) || player.hp >= G.player.below) return;
    var len = Sfx.hurtGroan('player'); if (len) groanT = len + G.player.gap;
  }
  var pirCtx = null; // 2026-11-30 The Circle C2: the last Pirates.update context (the bots run on it during the death screen)
  var lastCause = null, deadShowAt = 0; // deadShowAt: 2026-11-27, s after dying the death screen shows (0 = shown)
  // ---- 2026-11-30 THE CIRCLE (the-circle-build-plan.md C1, brief v4.83 section 4): the match layer is rules/circle.js; the screens
  // and HUD are circle.js. A match runs on a Test-run footing (Save.setLive(false)): nothing reaches the save (R2078).
  function circleCreate(o) {
    var CC = CONFIG.circle, m = CircleRules.create(CC, o, Math.random);
    var placed = (LEVEL.circleSpawns || []).slice();
    var spawns = placed.length ? placed : CircleRules.tempSpawns(LEVEL.spaces, CC.spawn.tempCount).map(function (q) { // temporary: until Laurent places Circle spawns
      var sp = spacesById[q.space]; if (sp && !LevelGraph.spaceAt(LEVEL, q.x, q.z)) { var c = SpaceShape.centre(sp); q.x = c.x; q.z = c.z; } return q;
    });
    var cls = CC.classes.filter(function (c) { return c.id === (o.cls || CC.startClass); })[0] || CC.classes[0];
    m.players.forEach(function (p) { // R2070: bots pick a random class; Boarding Party: from their own side's five (Laurent's classes, 2026-11-30)
      var pool = CC.classes.filter(function (c) { return !p.team || c.side === p.team; }); if (!pool.length) pool = CC.classes;
      p.cls = p.id === 'you' ? cls.id : pool[Math.floor(Math.random() * pool.length)].id;
    });
    // C2: where bots roam: the middle of every room big enough to fight in (no airlocks, lift cars), on the room's floor plan
    var roam = (LEVEL.spaces || []).filter(function (sp) { return sp.kind !== 'airlock' && sp.kind !== 'elevator' && isFinite(sp.x0) && (sp.x1 - sp.x0) * (sp.z1 - sp.z0) >= 12; })
      .map(function (sp) { var c = SpaceShape.centre(sp); return LevelGraph.spaceAt(LEVEL, c.x, c.z) ? { x: c.x, z: c.z, space: sp.id } : null; }).filter(Boolean);
    return { m: m, o: o, spawns: spawns, temp: !placed.length, cls: cls, topT: 0, deadT: 0, killer: null, killerT: 0, roam: roam, bots: {}, watch: !!m.watch }; // watch: BigScreen, you only look on
  }
  // Everyone's place for the spawn pick (R2084): you and every living bot
  function circleAt() {
    var me = CircleRules.get(circle.m, 'you'), at = { you: { x: player.x, z: player.z, alive: !!(me && me.alive) } }; // the match's word (at the start the game is not 'playing' yet)
    Pirates.circleBots().forEach(function (p) { if (p.hp > 0) at[p.cb.id] = { x: p.x, z: p.z, alive: true }; });
    return at;
  }
  function circleSpawnPoint(id) {
    var at = circleAt(); if (!id || id === 'you') at.you.alive = false;
    var sp = CircleRules.pickSpawn(circle.m, CONFIG.circle, circle.spawns, id || 'you', at, Math.random) || LEVEL.playerStart;
    // C4 (2026-11-30): a team shares one marker, so each one stands at a clear spot around it, on the marker's floor plan, not in a prop
    var home = LevelGraph.spaceAt(LEVEL, sp.x, sp.z), sol = blockingNow(), r = CONFIG.player.radius;
    var q = CircleRules.spreadSpot(sp, at, CONFIG.circle, id || 'you', function (x, z) { var s2 = LevelGraph.spaceAt(LEVEL, x, z); return !!s2 && (!home || s2 === home) && !PropRules.blockedAt(sol, x, z, r, 0, CONFIG.player.stepUp || 0.35); });
    return { x: q.x, z: q.z, yaw: sp.yaw || 0 };
  }
  // ---- C2 (2026-11-30): the bots. Pirate bodies with the CircleBot brain (Pirates.circleSpawn); a random look (Free-For-All) and their class's kit
  function circleBotSpawn(id) {
    var pl = CircleRules.get(circle.m, id); if (!pl || !pl.bot) return;
    var B = CONFIG.circle.bot, CC = CONFIG.circle, cls = CC.classes.filter(function (c) { return c.id === pl.cls; })[0] || CC.classes[0];
    var look = pl.team && CC.teams[pl.team] ? CC.teams[pl.team].look : B.looks[Math.floor(Math.random() * B.looks.length)];
    var sp = circleSpawnPoint(id);
    circle.bots[id] = Pirates.circleSpawn({ id: id, name: pl.name, team: pl.team, cls: cls, type: look, x: sp.x, z: sp.z, yaw: sp.yaw, difficulty: circle.m.difficulty });
    CircleRules.respawned(circle.m, id, CONFIG.circle);
    var me = CircleRules.get(circle.m, 'you'); if (pl.team && (circle.watch || (me && pl.team === me.team)) && circle.o.teamMarks !== false) circleMark(circle.bots[id], pl.team); // C4: your teammates (R2103: the lobby's TEAM MARKS); BigScreen: every bot in its team's colour
  }
  // C4 (2026-11-30): a small down-pointing mark in the team's colour over a teammate's head (CONFIG.circle.teamMark), hidden by walls
  var markMats = {};
  function circleMark(p, team) {
    var TM = CONFIG.circle.teamMark; if (!TM || !TM.on || !p || !p.model) return;
    var mat = markMats[team];
    if (!mat) {
      var cv = document.createElement('canvas'); cv.width = cv.height = 64; var g = cv.getContext('2d');
      g.fillStyle = CONFIG.circle.teams[team].colour; g.strokeStyle = 'rgba(0,0,0,0.8)'; g.lineWidth = 5;
      g.beginPath(); g.moveTo(8, 14); g.lineTo(56, 14); g.lineTo(32, 54); g.closePath(); g.stroke(); g.fill();
      var tx = new THREE.CanvasTexture(cv); mat = markMats[team] = new THREE.SpriteMaterial({ map: tx, transparent: true, opacity: TM.opacity, depthWrite: false, fog: false });
    }
    var sp = new THREE.Sprite(mat), k = p.model.scale.y || 1; sp.scale.set(TM.size / k, TM.size / k, 1); sp.position.set(0, TM.y / k, 0); sp.name = 'circleTeamMark';
    p.model.add(sp); p.cbMark = sp;
  }
  function circleBotsStart() { circle.m.players.forEach(function (p) { if (p.bot) circleBotSpawn(p.id); }); }
  function circleIdOf(a) { return !a ? null : a === player ? (circle && circle.watch ? null : 'you') : a.cb ? a.cb.id : null; } // BigScreen: the watching camera is no one
  // What Pirates.update reads (ctx.circle)
  function circleCtx() {
    var m = circle.m;
    return { roam: circle.roam, youIn: !circle.watch && state === 'playing' && player.hp > 0, watch: !!circle.watch, // watch: BigScreen, the camera has no body
      enemy: function (a, b) { var ia = circleIdOf(a), ib = circleIdOf(b); return !!ia && !!ib && ia !== ib && (m.mode === 'ffa' || !CircleRules.get(m, ia) || CircleRules.get(m, ia).team !== CircleRules.get(m, ib).team); },
      canHurt: function (a, b) { return CircleRules.canHurt(m, circleIdOf(a), circleIdOf(b)); },
      shielded: function (a) { return CircleRules.shielded(m, circleIdOf(a)); }, unshield: function (a) { CircleRules.unshield(m, circleIdOf(a)); }, // R2104
      death: function (p, by, how) { // a bot died: the match counts it; by = who last hurt it (R2087), null = a self kill (R2088); how: C5, what did it (pirates.js circleHow)
        if (!circle) return;
        var r = CircleRules.kill(circle.m, CONFIG.circle, p.cb.id, circleIdOf(by), how || (by === player ? Weapons.current() || null : by && by.weaponId || null));
        delete circle.bots[p.cb.id];
        if (p.cbMark) { if (p.cbMark.parent) p.cbMark.parent.remove(p.cbMark); p.cbMark = null; } // C4: no team mark on a body
        if (typeof Circle !== 'undefined' && r.feed) Circle.feed(r.feed, circle.m);
        if (r.over) circle.overNow = true; // ended at the end of this frame (circleStep), not inside Pirates.update
      } };
  }
  // The class kit (R2071): weapon and sidearm (full magazines, spare ammo), flashlight, helmet, armour; grenades and healing items in the quick slots
  function circleKit() {
    if (circle.watch) { statFx(); inv = newInv(); quickSel = -1; Weapons.reset([]); gear = null; setGear(null); helmet = null; headChanged(); return null; } // BigScreen: the camera carries nothing
    var cls = circle.cls, ids = [cls.weapon, cls.sidearm].filter(function (id) { return id && CONFIG.weapons[id]; });
    statFx();
    inv = newInv(); quickSel = -1;
    var XQ = CONFIG.circle.quick; inv.quick = inv.quick.concat(XQ.keys.map(function () { return null; })); Input.extraQuick(XQ.keys); // R2105 (Laurent): 6 quick slots, every usable in reach, no inventory
    Weapons.reset(ids);
    var at = typeof Circle !== 'undefined' && Circle.attachFor ? Circle.attachFor(cls.id) : {}; ids.forEach(function (id, i) { if (at[id]) Weapons.setAttach(i, at[id]); }); // C3: the attachments you set for this class (R2071, R2085)
    circleTopUp(true);
    var li = cls.light ? LootRules.pickItem(CONFIG.loot, 'light:' + cls.light) : null; if (li) li.charge = 1;
    gear = null; setGear(li);
    helmet = cls.helmet ? LootRules.pickItem(CONFIG.loot, 'helmet:' + cls.helmet) : null;
    if (cls.mask) { var mk = LootRules.pickItem(CONFIG.loot, 'helmet:' + cls.mask); if (mk && helmet && takesMask(helmet)) helmet.mask = mk; else if (mk && !helmet) helmet = mk; } // the Worker's Welding Mask on its helmet
    headChanged();
    var q = 0;
    function give(key, n) {
      var it = LootRules.pickItem(CONFIG.loot, key, null, Math.random, CONFIG.meds, CONFIG.weapons); if (!it) { console.warn('Circle class ' + cls.id + ': no item ' + key); return; }
      var each = (it.stack || 1) > 1 ? [n] : Array.apply(null, Array(n)).map(function () { return 1; });
      each.forEach(function (c, i) {
        var o = i ? LootRules.pickItem(CONFIG.loot, key, null, Math.random, CONFIG.meds, CONFIG.weapons) : it; if ((o.stack || 1) > 1) o.count = c;
        if (q < inv.quick.length) inv.quick[q++] = o; else InvRules.autoAdd(inv, o, CONFIG.loot.stackLimit);
      });
    }
    (cls.grenades || []).forEach(function (g) { give('grenade:' + g[0], g[1]); });
    (cls.heals || []).forEach(function (h) { give(h[0], h[1]); });
    var ai = cls.armour ? LootRules.pickItem(CONFIG.loot, 'armour:' + cls.armour) : null; if (ai) ai.armour = 1;
    return ai;
  }
  // R2072: unlimited spare magazines: the grid's ammo is kept at the weapons' start reserve
  function circleTopUp() {
    var res = Weapons.startReserve(Weapons.ids()), changed = false;
    for (var f in res) { var have = InvRules.ammoTotal(inv, f); if (have < res[f]) { addAmmo(f, res[f] - have); changed = true; } }
    if (changed && invOpen) InvUI.render();
  }
  function circleStep(dt) {
    var CC = CONFIG.circle;
    circle.topT += dt; if (circle.topT >= CC.topUpEvery) { circle.topT = 0; circleTopUp(); }
    var r = CircleRules.step(circle.m, CC, dt);
    r.respawn.forEach(function (id) { if (id !== 'you') circleBotSpawn(id); }); // C2: bots back after their 5 s
    if (typeof Circle !== 'undefined') Circle.hud(circle.m);
    if (r.over || circle.overNow) circleOver();
  }
  function circleDie() {
    closeInv(true);
    var CC = CONFIG.circle, by = circle.killer && run.time - circle.killerT <= CC.bot.creditTime ? circle.killer : null; // R2087, R2088: the last bot to hurt you, lately
    // C5: what did it, for the kill feed: bleeding, a fall, a shock... by name; else the weapon or grenade of the last hurt, lately (pirates.js circleHow keys)
    var how = /^(bleed|fall|shock|drowned)$/.test(lastCause || '') ? lastCause : circle.killerT != null && run.time - circle.killerT <= CC.bot.creditTime ? circle.killerHow || null : null;
    var r = CircleRules.kill(circle.m, CC, 'you', by, how);
    circle.killer = null; circle.killerHow = null;
    Sfx.playerDie();
    state = 'circleDead'; circle.deadT = 0;
    if (document.pointerLockElement) document.exitPointerLock();
    if (typeof Circle !== 'undefined') { Circle.feed(r.feed, circle.m); Circle.dead(circle.m, r.feed, CC.respawnWait); }
    if (r.over) circleOver();
  }
  // The death screen's 5 s (R2074), then RESPAWN (a click: the mouse lock needs one); the end table waits for its buttons
  function circleWait(dt) {
    if (state === 'circleEnd') return;
    circle.deadT += dt;
    blackout(Math.min(0.85, circle.deadT / 0.6));
    var r = CircleRules.step(circle.m, CONFIG.circle, dt);
    r.respawn.forEach(function (id) { if (id !== 'you') circleBotSpawn(id); });
    if (pirCtx) { // C2: the bots fight on while you wait (the frame's last Pirates context, you out of it); doors and tracers keep moving for them
      Doors.update(dt, player, null, onDoorEvent, Pirates.blockers());
      pirCtx.circle = circleCtx(); Pirates.update(dt, pirCtx);
      BulletFX.update(dt, { x: player.x, y: Player.eyeHeight(player), z: player.z }, renderer.domElement.height / (2 * Math.tan(camera.fov * Math.PI / 360)));
    }
    if (typeof Circle !== 'undefined') { Circle.hud(circle.m); Circle.deadTick(Math.max(0, CONFIG.circle.respawnWait - circle.deadT)); }
    if (r.over || circle.overNow) circleOver();
  }
  // C3: a class picked on the death screen (R2071): the next respawn's kit; PLAY AGAIN keeps it
  function circlePickCls(id) {
    if (!circle) return;
    var c = CONFIG.circle.classes.filter(function (k) { return k.id === id; })[0]; if (!c) return;
    circle.cls = c; circle.o.cls = id;
    var me = CircleRules.get(circle.m, 'you'); if (me) me.cls = id;
  }
  function circleRespawn() {
    if (state !== 'circleDead' || circle.deadT < CONFIG.circle.respawnWait) return;
    closeInv(true);
    statFx(); Player.reset(player, circleSpawnPoint());
    held = null; HeldView.hide(); Weapons.holster(false);
    var ai = circleKit();
    HealthRules.reset(player); player.using = null;
    armour = null; setArmour(ai);
    Stamina.reset();
    hurtFlash = 0; fireFlash = 0; shockFlash = 0; biteFlash = 0; biteKicks = []; biteChunks = [];
    blackout(0); lastCause = null;
    CircleRules.respawned(circle.m, 'you', CONFIG.circle); // R2104: with the spawn shield
    state = 'playing'; UI.show(null);
    headChanged(); // 2026-12-01: circleKit ran while the state was still circleDead, which hid the visor (the Worker's Welding Mask); show it now
    if (typeof Circle !== 'undefined') Circle.alive();
    if (!noLock) lock();
  }
  function circleOver() {
    state = 'circleEnd'; closeInv(true);
    if (document.pointerLockElement) document.exitPointerLock();
    Sfx.stopBed();
    if (typeof Circle !== 'undefined') Circle.end(circle.m);
  }
  function circleLeave() {
    if (circle) noSpawn = !!circle.noSpawnWas;
    if (circle && circle.watch) { god = !!circle.godWas; if (typeof BigScreen !== 'undefined') BigScreen.leave(); }
    circle = null; state = 'menu'; blackout(0); Input.extraQuick([]); // R2105: 7 and 8 back to low ready and gun light
    if (document.pointerLockElement) document.exitPointerLock();
    if (typeof Circle !== 'undefined') Circle.leave(); // back to the map and menu you came from (a page load)
  }
  function blame(c) { lastCause = c; }
  function die(airlockClosed) {
    closeInv(true);
    var hr = hubRaidEnd(true); // HUB H3: what the save's mode takes (a Test run: null)
    setSmoked(0); Smoking.reset(); Cola.reset(); Food.reset(); lighterOut = false; // R426: the secret smoking stat resets on death like every stat [CLAUDE]
    state = 'dead'; deadT = 0;
    headChanged(); // 2026-11-21: the EVA muffle and the visor edge only during a raid
    if (!airlockClosed) Sfx.playerDie();
    Sfx.stopBed();
    if (document.pointerLockElement) document.exitPointerLock();
    lastRun = { died: true, airlockClosed: !!airlockClosed, time: run.time, kills: run.kills };
    run.items = InvRules.allItems(inv).length;
    var w = Weapons.totals();
    UI.died({ cause: airlockClosed ? 'airlock' : lastCause, airlockClosed: !!airlockClosed, time: run.time, kills: run.kills, killsBy: run.killsBy, medsUsed: run.medsUsed, shots: w.shots, lost: w.lost, ammoFound: run.ammoFound, damageTaken: run.damageTaken });
    UI.hubEnd(hr);
    var rep = runReport(true); rep.airlockClosed = !!airlockClosed;
    UI.report(Playtest.finish(rep));
    // 2026-11-27 (Laurent): a real death fades to black over CONFIG.death.screenDelay s (the scream plays), then the death screen
    // shows over the black (tick). The airlock has faded already: its screen shows at once, black behind the game-over panel.
    deadShowAt = airlockClosed ? 0 : (CONFIG.death.screenDelay || 0);
    if (deadShowAt > 0) blackout(whip.fade); else { UI.show('dead'); blackout(airlockClosed ? 1 : 0); } // whip.fade: dragged under, already black (2026-11-27)
  }

  // M5: the numbers for the copyable run report (playtest.js)
  function carriedValue() { var v = 0; InvRules.allItems(inv).forEach(function (o) { v += DirectorRules.itemValue(CONFIG.director, o.rarity); }); return v; }
  function runReport(died) {
    var w = Weapons.totals(), st = Astropods.stats();
    return { died: died, time: run.time, kills: run.kills, spawned: st.spawned, burrowed: st.burrowed, hp: player.hp, damageTaken: run.damageTaken,
      medsUsed: run.medsUsed, shots: w.shots, lost: w.lost, ammoFound: run.ammoFound, ammoLeft: ammoTotals(), weapons: Weapons.ids(),
      items: InvRules.allItems(inv).length, cells: InvRules.usedCells(inv), searched: run.searched, containers: LEVEL.containers.length,
      locked: run.locked, distance: player.distance, director: Director.report(carriedValue(), !died), pirates: Pirates.stats() };
  }

  // Debug: put an Astropod 7 m in front of the player (or as far as the room allows)
  function spawnInFront(opts) {
    var fx = -Math.sin(player.yaw), fz = -Math.cos(player.yaw), sp = LevelGraph.spaceAt(LEVEL, player.x, player.z);
    for (var d = 7; d >= 2.5; d -= 0.5) {
      var x = player.x + fx * d, z = player.z + fz * d;
      if (sp && LevelGraph.spaceAt(LEVEL, x, z) === sp) { Astropods.spawn(x, z, Math.atan2(-fx, -fz), opts); return true; }
    }
    return false;
  }
  // M3 debug: n Manglers on the far side of the closed door you look at, already after you (they attack it)
  function manglersAtDoor(n) {
    var d = Doors.target(player.x, player.z, player.yaw); if (!d || d.state.state !== 'closed') return 0;
    var mine = LevelGraph.spaceAt(LEVEL, player.x, player.z), other = mine && d.def.a === mine.id ? d.def.b : d.def.a; if (!other) return 0;
    var k = 0;
    for (var i = 0; i < n; i++) {
      var w = NavRules.doorSidePoint(LEVEL, d.def, other, 1.6 + 0.9 * Math.floor(i / 2)), ax = d.def.axis === 'x', off = (i % 2 ? 0.7 : -0.7);
      var p = Astropods.spawn(w.x + (ax ? 0 : off), w.z + (ax ? off : 0), 0, { mangler: true, size: 0.9 });
      if (p) { Astropods.perceive(p, player, 0); k++; }
    }
    return k;
  }

  function teleport(id) {
    var s = spacesById[id]; if (!s) return;
    // Land 2.5 m inside the space's first door, facing into the space
    var d = LEVEL.doors.filter(function (dr) { return dr.a === id || dr.b === id; })[0];
    var c0 = SpaceShape.centre(s), cx = c0.x, cz = c0.z;
    if (d && !d.exit) {
      var sx = d.axis === 'x' ? Math.sign(cx - d.x) : 0, sz = d.axis === 'z' ? Math.sign(cz - d.z) : 0;
      player.x = d.x + sx * 2.5; player.z = d.z + sz * 2.5;
      player.yaw = Math.atan2(-sx, -sz);
    } else { player.x = cx; player.z = cz; }
    player.vx = player.vz = 0; player.y = 0; player.vy = 0; player.onGround = true; player.pull = null; player.climbing = false;
    Player.collide(player, solids.concat(Doors.colliders(), Glass.colliders()));
  }

  // F2 (v1.67): a two-floor map builds its world one floor at a time, so meshes merged by material never span two floors
  // (they could never be culled), and the floor you are not on is switched off (showFloor)
  var builtLamps = [];
  var visGraph = null; // room culling C1: Visibility.build(LEVEL), made on first use (DTO.visibility)
  // Room culling C2 (2026-11-19): the walk from the camera with the real door states, each frame before drawing (render).
  // A door counts as open from the moment it starts opening until it is shut again; a shut door shows its windows.
  // ?cull=0 or DTO.cull(false) (debug panel, Drawing) draws everything, to compare.
  var cullOn = !/[?&]cull=0\b/.test(location.search), doorById = null, lastWalk = null;
  var gunFov = null; // 2026-11-21: the field of view the gun is drawn at while the Apex Sight magnifies the world
  function visGraphNow() {
    if (!visGraph || visGraph.level !== LEVEL) {
      var C = CONFIG.look.cull;
      visGraph = Visibility.build(LEVEL, { doorW: CONFIG.doors.width, doorH: CONFIG.doors.height, nearPortal: C.nearPortal, margin: C.margin, maxSteps: C.maxSteps, tube: C.tube });
      Cull.setLevel(LEVEL, { maxRooms: C.maxRooms, pad: C.pad, remeasure: C.remeasure, bonePad: C.bonePad, fast: C.fast });
      doorById = null;
    }
    return visGraph;
  }
  function doorStateFor(def) {
    if (!doorById) { doorById = {}; Doors.all().forEach(function (d) { doorById[d.def.id] = d; }); }
    var d = doorById[def.id]; if (!d) return false;
    if (d.state.state !== 'closed' || DoorRules.panelOpen(d.state, CONFIG.doors) > 0) return true;
    return d.windows && d.windows.length ? d.windows : false;
  }
  var cullCam = { x: 0, y: 0, z: 0, right: { x: 0, y: 0, z: 0 }, up: { x: 0, y: 0, z: 0 }, fwd: { x: 0, y: 0, z: 0 }, tanX: 1, tanY: 1, near: 0.05 };
  function walkNow(start) {
    var g = visGraphNow();
    camera.updateMatrixWorld(); var e = camera.matrixWorld.elements, ty = Math.tan(camera.fov * Math.PI / 360), c = cullCam;
    c.x = e[12]; c.y = e[13]; c.z = e[14];
    c.right.x = e[0]; c.right.y = e[1]; c.right.z = e[2]; c.up.x = e[4]; c.up.y = e[5]; c.up.z = e[6]; c.fwd.x = -e[8]; c.fwd.y = -e[9]; c.fwd.z = -e[10];
    c.tanX = ty * camera.aspect; c.tanY = ty; c.near = camera.near;
    return Visibility.walk(g, c, { start: start, door: doorStateFor });
  }
  // 2026-11-27 (brief v3.72, R1704 to R1715): the Gargantuan Larva, one mesh where LEVEL.gargantuan says (map-loader.js), on its
  // floor's group; it breathes and sways in its own shader (userData.update). Its collision is raised-floor boxes (look 'gargantuan').
  var garg = null;
  function addGargantuan() {
    garg = null;
    var g = (LEVEL.gargantuan || [])[0];
    if (!g || typeof GargantuanModel === 'undefined' || typeof GargantuanRules === 'undefined') return;
    var m = GargantuanModel.make(CONFIG.gargantuan.look), fl = LevelGraph.floorOf(LEVEL, g.x + 1);
    var pts0 = GargantuanRules.samples(CONFIG.gargantuan, 160); // deck coordinates, for where the rain lands
    m.position.set(g.x, g.y, g.z);
    (floorGroups[fl] || scene).add(m);
    garg = { mesh: m, floor: fl, at: g, pts0: pts0, pts: GargantuanRules.samples(CONFIG.gargantuan, 60).map(function (s) { return { x: g.x + s.x, y: g.y + s.y, z: g.z + s.z, r: s.r }; }) };
    // R1785 (look B, R1789): the deck's floodlights, in the scene (not the floor group) so the light count never changes when
    // floors switch; they go dark (intensity 0) off this floor. No shadows.
    var GL = CONFIG.gargantuan.lighting, K = GL.looks[GL.pick], rl = [];
    // R1791: the rain shows by the railing lamps (all round, short reach), not by floodlights
    (builtLamps || []).forEach(function (lp) { if (lp.def && lp.def.rail) rl.push({ x: lp.def.x, y: lp.def.y, z: lp.def.z, dx: 0, dy: 0, dz: 0, cos: -2, range: CONFIG.look.lights.wall.distance + 1, power: 0.6 }); });
    garg.floods = (GL.floods === false ? [] : K.floods).map(function (f) {
      var sl = new THREE.SpotLight(K.colour, 0, f.range, f.angle, K.penumbra, 2);
      sl.position.set(g.x + f.at[0], g.y + f.at[1], g.z + f.at[2]); sl.target.position.set(g.x + f.aim[0], g.y + f.aim[1], g.z + f.aim[2]);
      sl.castShadow = false; sl.userData.full = f.intensity; scene.add(sl); scene.add(sl.target);
      var head = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.7, 0.6, 10), new THREE.MeshBasicMaterial({ color: K.colour })); // the lamp head, glowing
      head.position.copy(sl.position); head.lookAt(sl.target.position); head.rotateX(Math.PI / 2); (floorGroups[fl] || scene).add(head);
      var d = new THREE.Vector3().subVectors(sl.target.position, sl.position).normalize();
      rl.push({ x: sl.position.x, y: sl.position.y, z: sl.position.z, dx: d.x, dy: d.y, dz: d.z, cos: Math.cos(f.angle), range: f.range, power: f.intensity / 4 });
      return sl;
    });
    // R1787: rain over the deck from its ceiling, landing on the walkways, the Larva or the deck
    var sp = LevelGraph.byId(LEVEL)[g.space], D = CONFIG.gargantuan.deck, top = g.y + (sp && sp.h ? sp.h : 27.3) - 0.1, x1 = g.x + D.w, z1 = g.z + D.d;
    var plats = (LEVEL.platforms || []).concat(LEVEL.steps || []).filter(function (b) { return b.look !== 'gargantuan' && b.x1 > g.x && b.x0 < x1 && b.z1 > g.z && b.z0 < z1; });
    if (typeof Rain !== 'undefined') {
      garg.rain = Rain.create({ x0: g.x, x1: x1, z0: g.z, z1: z1, top: top, lights: rl, ground: function (x, z) {
        var y = LevelGraph.floorAt(LEVEL, x, z);
        for (var i = 0; i < plats.length; i++) { var b = plats[i]; if (x >= b.x0 && x <= b.x1 && z >= b.z0 && z <= b.z1 && b.top > y) y = b.top; }
        var t = GargantuanRules.topAt(CONFIG.gargantuan, x - g.x, z - g.z, garg.pts0);
        return t > 0 ? Math.max(y, g.y + t) : y;
      } });
      (floorGroups[fl] || scene).add(garg.rain.group);
      garg.rainLamps = rl;
    }
  }
  // the breath and rumble (R1710): on its floor while playing, from the nearest part of the body
  function gargantuanFrame(t) {
    if (!garg) { if (Sfx.gargantuan) Sfx.gargantuan(null); if (Sfx.rain) Sfx.rain(0); Look.setFogZone && Look.setFogZone(null); return; }
    var u = garg.mesh.userData; u.update(t);
    var here = LevelGraph.floorOf(LEVEL, player.x) === garg.floor, sp = here ? LevelGraph.spaceAt(LEVEL, player.x, player.z) : null, onDeck = !!(sp && (sp.id === garg.at.space || sp.group === garg.at.space)); // the deck is cut into pieces (deck, deck.2..) of one group
    // R1784: the deck's own fog while you are on it; R1785: the floods lit only on this floor
    if (Look.setFogZone) Look.setFogZone(onDeck ? CONFIG.gargantuan.lighting.fog : null);
    garg.floods.forEach(function (sl) { sl.intensity = here ? sl.userData.full : 0; });
    var dt = Math.min(0.05, Math.max(0, t - (garg.t || t))); garg.t = t;
    if (garg.rain) {
      garg.rain.group.visible = here;
      if (here) {
        // R1791: the rain shows in your flashlight's beam too (a cone from the camera), besides the railing lamps
        var FL = CONFIG.look.flashlight, list = garg.rainLamps;
        if (Look.flashOn && Look.flashOn()) {
          var cd = camera.getWorldDirection(garg.dir || (garg.dir = new THREE.Vector3()));
          list = list.concat([{ x: camera.position.x, y: camera.position.y, z: camera.position.z, dx: cd.x, dy: cd.y, dz: cd.z, cos: Math.cos(FL.angle * 2.5), range: FL.distance * 1.5, power: 1 }]);
        }
        garg.rain.setLights(list);
        garg.rain.update(dt, { x: player.x, z: player.z });
      }
    }
    if (Sfx.rain) Sfx.rain(state === 'playing' && here ? (onDeck ? 1 : CONFIG.rain.sound.side) : 0);
    if (!Sfx.gargantuan) return;
    if (state !== 'playing' || !here) { Sfx.gargantuan(null); return; }
    var best = null, bd = 1e9, ey = (player.y || 0) + 1.6;
    garg.pts.forEach(function (p) { var d = Math.hypot(p.x - player.x, p.y - ey, p.z - player.z) - p.r; if (d < bd) { bd = d; best = p; } });
    Sfx.gargantuan({ x: best.x, z: best.z, d: Math.max(0, bd), rate: u.breathRate || 0 });
  }
  var floorGroups = {}, warmInfo = {}, batchInfo = null; // batchInfo: F0 props merged per room (batch.js)
  function buildWorld() {
    var fls = LevelGraph.floorList(LEVEL);
    floorGroups = {}; LEVEL.propFloors = []; LEVEL.bays = []; LEVEL.shelves = []; LEVEL.lootTops = []; LEVEL.planters = []; LEVEL.tomatoSpots = []; /* planters: 2026-11-26, the ones that can burn (planter-fire.js); tomatoSpots: their Feral Tomato spots (loot.js) */ // lootTops (2026-11-19): loose loot spots on desks, tables, piles, counters // S5 (2026-11-18): floors on props (the shuttle's bay and ramp), filled by World.build
    if (fls.length < 2) { var one = World.build(scene, LEVEL); batchInfo = one.batch; return one; }
    var out = { solids: [], shotBoxes: [], lamps: [], lintels: [] };
    batchInfo = { from: 0, to: 0, cells: 0 };
    fls.forEach(function (fl) {
      var sub = {}; Object.keys(LEVEL).forEach(function (k) { sub[k] = LEVEL[k]; });
      ['spaces', 'doors', 'props', 'fixtures', 'containers', 'platforms', 'steps', 'rails', 'wallBoxes', 'windows', 'guides'].forEach(function (k) {
        sub[k] = (LEVEL[k] || []).filter(function (o) { return LevelGraph.floorOfObj(LEVEL, o) === fl; });
      });
      var b = World.build(scene, sub);
      floorGroups[fl] = b.group;
      if (b.batch && batchInfo) { batchInfo.from += b.batch.from; batchInfo.to += b.batch.to; batchInfo.cells += b.batch.cells; } else batchInfo = null;
      out.solids = out.solids.concat(b.solids); out.shotBoxes = out.shotBoxes.concat(b.shotBoxes); out.lamps = out.lamps.concat(b.lamps); out.lintels = out.lintels.concat(b.lintels || []);
      out.group = out.group || b.group;
    });
    return out;
  }
  // 2026-11-18 (F0): is a spot near enough to the camera to be drawn (the far plane follows the fog), here or seen through
  // a shaft's hole on the other floor? For models that skip culling (the Roaches' skinned parts)
  function inViewRange(x, z, r) {
    var far = camera.far + (r || 0), cx = camera.position.x, cz = camera.position.z;
    if (Math.hypot(x - cx, z - cz) <= far) return true;
    var pt = shaftCam && shaftCam.portal;
    return !!pt && Math.hypot(x - (cx + pt.dx), z - cz) <= far;
  }
  function showFloor(fl) { for (var k in floorGroups) floorGroups[k].visible = +k === fl; }

  // ---- F3 (v1.67): the climbable shaft (rules/shaft.js) ----
  function addShaftColliders() {
    var SC = CONFIG.floorLinks.shaft;
    (LEVEL.shafts || []).forEach(function (sh) {
      var c = ShaftRules.colliders(sh, SC, SC.tubeWall);
      solids = solids.concat(c.lower, c.upper);
      c.lower.forEach(function (b) { shotBoxes.push({ minX: b.minX, maxX: b.maxX, minY: b.bottom, maxY: b.top, minZ: b.minZ, maxZ: b.maxZ, mat: 'wall' }); });
    });
  }
  // Climbing past the crossing line moves you to the other floor's coordinates (and its fusebox, lamps and drawing follow)
  function shaftCross() {
    var cr = ShaftRules.cross(LEVEL.shafts, player, CONFIG.floorLinks.shaft);
    if (cr) Player.shift(player, cr.dx, cr.dy);
    return cr;
  }
  // Drawing: the floor the camera is really on, and the other floor seen through the hole (Look.setPortal: a second pass)
  var shaftCam = null, clipPlane = null;
  function shaftView() {
    var fls = Object.keys(floorGroups);
    if (fls.length < 2 || !(LEVEL.shafts && LEVEL.shafts.length)) { shaftCam = null; Look.setPortal(null); return; }
    var v = ShaftRules.view(LEVEL.shafts, camera.position, CONFIG.floorLinks.shaft, holeSeen);
    camera.position.set(v.x, v.y, v.z);
    var mine = LevelGraph.floorOf(LEVEL, v.x);
    showFloor(mine);
    shaftCam = v;
    if (!v.portal) { Look.setPortal(null); return; }
    var other = LevelGraph.floorOf(LEVEL, v.x + v.portal.dx);
    if (!clipPlane) clipPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
    // keep 'above': only what is over the upper floor (y > -2 cm); 'below': only what is under it (y < H - 2 cm)
    // 2026-11-27 (Laurent: "textures on catwalks on Asclepius are broken"): was H + 2 cm, which kept the lower room's ceiling top
    // (at H, the upper floor's own height): it fought the upper floor and its lamp panels showed on the Server Mezzanine's floor
    if (v.portal.keep === 'above') clipPlane.set(new THREE.Vector3(0, 1, 0), 0.02 - v.portal.at);
    else clipPlane.set(new THREE.Vector3(0, -1, 0), v.portal.at - 0.02);
    Look.setPortal({ dx: v.portal.dx, dy: v.portal.dy, plane: clipPlane, show: floorGroups[other], hide: floorGroups[mine] });
  }
  // 2026-11-18 (Laurent: frame dips in the Ring Station's bottom-floor corridors): the other floor seen through a hole is a second
  // draw of that whole floor, and it ran anywhere within portalRange of a shaft, through walls. Now only from the shaft's room on
  // that floor or a room with a door into it (or in the shaft itself), and only while the hole is on screen.
  var holeRooms = null, holeFrustum = null, holeBox = null, holeMat = null;
  function holeSeen(sh, side, cam) {
    var r = side === 'lo' ? sh.lo : ShaftRules.hi(sh);
    if (ShaftRules.inRect(r, cam.x, cam.z, 0.5)) return true; // in the shaft or at its edge: always
    if (!holeRooms) {
      holeRooms = {};
      (LEVEL.shafts || []).forEach(function (s) {
        [['lo', s.lowerSpace], ['hi', s.upperSpace]].forEach(function (p) {
          var set = {}; set[p[1]] = true;
          LEVEL.doors.forEach(function (d) { if (d.a === p[1] && d.b) set[d.b] = true; if (d.b === p[1] && d.a) set[d.a] = true; });
          holeRooms[s.id + ':' + p[0]] = set;
        });
      });
      holeFrustum = new THREE.Frustum(); holeBox = new THREE.Box3(); holeMat = new THREE.Matrix4();
    }
    var sp = LevelGraph.spaceAt(LEVEL, cam.x, cam.z);
    if (!sp || !holeRooms[sh.id + ':' + side][sp.id]) return false;
    // The hole, as a box: the open tube over the lower room's ceiling, or the pit under the upper floor (camera coordinates)
    if (side === 'lo') holeBox.set(new THREE.Vector3(r.x0, sh.roomH - 0.3, r.z0), new THREE.Vector3(r.x1, sh.topH, r.z1));
    else holeBox.set(new THREE.Vector3(r.x0, -sh.H, r.z0), new THREE.Vector3(r.x1, 0.3, r.z1));
    camera.updateMatrixWorld();
    holeMat.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
    holeFrustum.setFromProjectionMatrix(holeMat);
    return holeFrustum.intersectsBox(holeBox);
  }
  // The light pool picks the nearest lamps: the other floor's lamps count where they are seen through the hole
  function lampNear(def) {
    var pt = shaftCam && shaftCam.portal;
    if (!pt) return null;
    var mine = LevelGraph.floorOf(LEVEL, shaftCam.x), fl = LevelGraph.floorOf(LEVEL, def.x);
    if (fl === mine) return null;
    if (fl !== LevelGraph.floorOf(LEVEL, shaftCam.x + pt.dx)) return { x: def.x, z: def.z, pen: 1e9 };
    var P = CONFIG.floorLinks.shaft.lampPenalty;
    return { x: def.x - pt.dx, z: def.z, pen: P * P };
  }
  function toShaft(side) { // debug: the bottom of the first shaft, or the floor beside its hole
    var sh = (LEVEL.shafts || [])[0]; if (!sh) return false;
    var r = sh.lo, x = (r.x0 + r.x1) / 2, z = (r.z0 + r.z1) / 2;
    if (side === 'top') { x = r.x0 - 1.2 + sh.dx; }
    else { var c = ShaftRules.chain(sh, CONFIG.climb.maxLedge, MapLoader.SHAFT_GAP); if (c) { x = c[0].x; z = c[0].z; } }
    player.x = x; player.z = z; player.vx = player.vz = player.vy = 0; player.y = 0; player.onGround = true; player.pull = null; player.climbing = false;
    player.airBase = player.fallTop = 0;
    return true;
  }

  // ---- F4 (v1.67): the elevator (elevator.js, rules/elevator.js) ----
  // 2026-11-22 (R1253): the map's own named elevator key (LEVEL.elevatorKey, map-loader.js); no key levels any more (R1246)
  function elevKey() { return run.keyShown && run.keyElev ? run.keyShown : findKey(function (k) { return k.unique && k.unique === LEVEL.elevatorKey && (!k.map || !LEVEL.keyMap || k.map === LEVEL.keyMap.file); }); } // 2026-11-22: its own map's key only
  function carCentre(S) { return { x: (S.rect.x0 + S.rect.x1) / 2, z: (S.rect.z0 + S.rect.z1) / 2, spaces: [S.space] }; }
  // A button pressed (by you): a relay clack from it, or the deny buzz when nothing happens
  function elevButton(el, S, kind, r) {
    var f = kind === 'call' ? S.fit.call : S.fit.panel, at = { x: f.x, z: f.z, spaces: [kind === 'call' ? S.room : S.space] };
    if (r === 'dead' || r === 'locked' || r === 'bad') Sfx.deny(); else Sfx.from(at, 12).elevButton(); // F5: the relay clack (an enemy's press too)
  }
  // The doors are shut and the ride starts: a clunk, the ride rumble (placeholder until F5), a lurch if you are in it.
  // R620: chasers that last saw or heard you at the car follow you to the floor it goes to.
  function elevDepart(el, A, B) {
    var EC = CONFIG.floorLinks.elevator, c = carCentre(A);
    Sfx.from(c, 20).elevRide(EC.rideTime); // F5
    if (!ElevatorRules.inRect(A.rect, player.x, player.z)) return;
    if (EC.rideShake > 0) Weapons.shake('elevator', EC.rideShake);
    var dx = B.shift - A.shift;
    Astropods.followRide(A.rect, dx, EC.followRange); Pirates.followRide(A.rect, dx, EC.followRange);
  }
  // The ride ends: everything in the car moves to the car on the other floor (R620): you, Astropods, Pirates, items on its floor
  function elevArrive(el, A, B) {
    var EC = CONFIG.floorLinks.elevator, dx = B.shift - A.shift, r = A.rect;
    if (ElevatorRules.inRect(r, player.x, player.z)) {
      Player.shift(player, dx, 0);
      if (EC.rideShake > 0) Weapons.shake('elevator', EC.rideShake * 0.7);
      floorSeen = myFloor(); applyPower(); showFloor(floorSeen); // drawn on the new floor this very frame
      Playtest.flag('elevator to floor ' + B.floor);
    }
    Astropods.shiftIn(r, dx); Pirates.shiftIn(r, dx);
    Loot.drops().forEach(function (dr) { if (ElevatorRules.inRect(r, dr.x, dr.z)) { dr.x += dx; if (dr.mesh) dr.mesh.position.x += dx; } });
    var at = { x: B.doorAt.x, z: B.doorAt.z, spaces: [B.space, B.room] };
    Sfx.from(at, 20).elevArrive(); onNoise('door', EC.noise, at); // F5: the car stops, heard like a door
  }
  // Debug: stand in front of the call button (where 'out') or in the car facing its panel ('in'), on floor fl (default: yours)
  function toElevator(where, fl) {
    var el = Elevator.all()[0]; if (!el) return false;
    var want = fl || (where === 'in' ? el.st.at : myFloor()); // into the car: where the car is, unless a floor is given
    var S = el.def.stops.filter(function (q) { return q.floor === want; })[0] || el.def.stops[0], f, x, z;
    if (where === 'in') { var c = carCentre(S); f = S.fit.panel; x = c.x; z = c.z; }
    else { f = S.fit.call; x = f.x + f.nx * 1.0; z = f.z + f.nz * 1.0; }
    player.x = x; player.z = z; player.vx = player.vz = player.vy = 0; player.y = 0; player.onGround = true; player.pull = null; player.climbing = false;
    player.airBase = player.fallTop = 0; player.yaw = Math.atan2(-(f.x - x), -(f.z - z)); player.pitch = 0;
    return true;
  }

  // F2 (v1.67), debug until the shaft and elevator exist: the same spot on another floor (else the middle of its biggest room)
  function toFloor(fl) {
    var dx = LevelGraph.floorShift(LEVEL, fl) - LevelGraph.floorShift(LEVEL, myFloor()), x = player.x + dx, z = player.z;
    var sp = LevelGraph.spaceAt(LEVEL, x, z);
    if (!sp || sp.floor !== fl) {
      var best = LEVEL.spaces.filter(function (s) { return s.floor === fl; }).sort(function (a, b) { return SpaceShape.area(b) - SpaceShape.area(a); })[0];
      if (!best) return false;
      x = SpaceShape.centre(best).x; z = SpaceShape.centre(best).z;
    }
    player.x = x; player.z = z; player.vx = player.vz = player.vy = 0; player.y = 0; player.onGround = true; player.pull = null; player.climbing = false;
    Player.collide(player, solids.concat(Doors.colliders(), Glass.colliders()));
    return true;
  }

  // Brief v0.57 (R242, R246): tell everything on the floor whether it has power (the cycle 1 ship is one floor)
  // 2026-11-17 (R559): a Pirate locked in by the power cut switches the Fusebox back on: the same flip, clunk and noise as yours (no toast)
  function pirateFlipPower(box, p) {
    var r = Power.flip(box); if (r === 'wait') return r;
    var fpos = box.group.position;
    Sfx.from({ x: fpos.x, z: fpos.z }, 25).clunk(); applyPower();
    onNoise('fusebox', CONFIG.power.noise, { x: fpos.x, z: fpos.z, spaces: [box.def.space], pirate: p });
    return r;
  }
  // F2 (v1.67): one fusebox per floor. on = the player's floor (the ambient bed, lamp hum); powerAt(x) = the floor at x
  function myFloor() { return LevelGraph.floorOf(LEVEL, player.x); }
  // 2026-11-28 (Laurent): a room you have walked into this raid is cleared; Pirate batches never spawn in it (CONFIG.director.cleared, SpawnRules.notCleared)
  function clearedMark(sp) { var K = CONFIG.director.cleared; if (!sp || !K || !K.on || (K.kinds || []).indexOf(sp.kind) < 0) return; (run.clearedRooms = run.clearedRooms || {})[sp.id] = run.time; } // the last time you stood in it
  function clearedRoom(id) { var t = run.clearedRooms && run.clearedRooms[id], F = CONFIG.director.cleared.forget; return t != null && SpawnRules.stillCleared(t, run.time, F); } // 2026-11-28: cleared for `forget` s after you leave it
  function powerAt(x) { return Power.on(LevelGraph.floorOf(LEVEL, x)); }
  // 2026-11-30 Moondocks rolling blackouts (B2, rules/blackout.js, CONFIG.blackouts): what each step of a blackout does.
  // 'warn': the power-down groan (the lamps flicker by themselves, Look reads Power.lampMul); 'cut': every floor out (lamps, doors
  // frozen as they are, airlocks and lifts dead); 'back': the power returns and the lamps stutter on; 'restored': the stutter is over
  // The room shell's painted glow strips (emissive maps on walls, floors, ceilings: userData.structure) go dark with the lamps,
  // so a blackout has no emergency light. Gathered once per run, on the first blackout; glowStep sets their level each frame.
  var glowMats = null, glowLvl = 1;
  function glowStep() {
    var lv = Power.out() ? 0 : Power.flickering() ? Power.lampMul(7) : 1;
    if (lv === glowLvl) return;
    if (!glowMats) {
      glowMats = []; var seen = [];
      scene.traverse(function (o) {
        if (!o.isMesh || !o.userData || !o.userData.structure) return;
        (Array.isArray(o.material) ? o.material : [o.material]).forEach(function (m) {
          if (m && m.emissiveMap && seen.indexOf(m) < 0) { seen.push(m); glowMats.push({ m: m, base: m.emissiveIntensity }); }
        });
      });
    }
    glowLvl = lv; glowMats.forEach(function (g) { g.m.emissiveIntensity = g.base * lv; });
  }
  function glowReset() { if (glowMats) glowMats.forEach(function (g) { g.m.emissiveIntensity = g.base; }); glowMats = null; glowLvl = 1; }
  // 2026-11-30 Stalkers: a bite on you (12, R2047); armour plates do not stop a bite [CLAUDE, as the Astropod's]
  function stalkerBite(dmg, st) {
    biteHit(st); hurtFlash = Math.min(1, hurtFlash + 0.5);
    if (god) return;
    blame('stalker'); if (HealthRules.damage(player, dmg, false, false) > 0) run.damageTaken += dmg;
  }
  function blackoutEvent(ev) {
    if (!ev) return;
    if (ev === 'warn') Sfx.powerDown();
    if (ev === 'cut' || ev === 'back') applyPower();
    if (ev === 'cut' || ev === 'back') Stalkers.blackout(ev); // B4: a new pack at the Mine Gate; the power back sends them away (R2045 A)
    if (ev === 'cut' && Director.phase && Director.force && ['buildup', 'peak', 'extraction'].indexOf(Director.phase()) < 0) Director.force('buildup', 'blackout'); // R2056: a blackout with no hunt yet is a build-up
    if (ev === 'back') Sfx.powerUp();
    if (Playtest.flag) Playtest.flag('blackout ' + ev);
  }
  function applyPower() { var on = Power.on(myFloor()); Look.setPower(on, powerAt); Doors.setPower(on, powerAt); Hazards.setPower(on, powerAt); Sfx.bedPower(on); if (typeof PropLook !== 'undefined' && PropLook.setPower) PropLook.setPower(powerAt); } // R733: prop glows (surgical lamp lenses) on their floor's power

  // F5 (2026-11-18): sound between floors (rules/floorsound.js). hearDoors / hearAll: the hearing passes (doors as they are /
  // every door open, the Noise Grenade); an elevator passes sound while it stands open on a floor. soundPath: how far a sound
  // travels from a to b ({ x, z, spaces? }) through doors and openings
  var hearDoors = null, hearAll = null;
  function elevOpen(id) {
    var E = (LEVEL.elevators || []).filter(function (q) { return q.id === id; })[0];
    return !!E && E.stops.some(function (q) { var d = Doors.byId(q.door); return !!d && d.state.state !== 'closed'; });
  }
  function soundPath(a, b) {
    var sa = LevelGraph.spaceAt(LEVEL, a.x, a.z), sb = b.spaces && b.spaces[0] ? { id: b.spaces[0] } : LevelGraph.spaceAt(LEVEL, b.x, b.z);
    if (!sa || !sb) return Infinity;
    return NavRules.pathDistance(LEVEL, { x: a.x, z: a.z, space: sa.id }, { x: b.x, z: b.z, space: sb.id }, hearDoors || Doors.passable);
  }

  // Sounds the player makes: drive the noise meter and Astropod hearing.
  // at: where the sound comes from ({x, z, spaces}); default: the player, in the player's space.
  var roachAim = null;
  // 2026-11-28 (Laurent: "Player should be able to shoot lights to create dark areas where pirates have a harder time spotting the
  // player"): a round of yours broke these lamps (Look.shootLamps): the shatter, a few sparks, and the noise (CONFIG.look.lights.shot)
  function lampShot(o, d, dist) {
    lampO = o; lampD = d;
    var S = CONFIG.look.lights.shot, hit = Look.shootLamps(o, d, dist, underCeilings);
    for (var i = 0; i < hit.length; i++) {
      var h = hit[i], at = { x: h.x, y: h.y, z: h.z, spaces: [h.space] };
      run.lampsBroken = (run.lampsBroken || 0) + 1;
      Sfx.from(at, S.soundRange).shatter(S.sound);
      if (S.sparks && typeof BulletFX !== 'undefined') BulletFX.impact({ x: h.x, y: h.y, z: h.z, kind: 'surface', mat: 'metal', d: d, family: 'ballistic', floor: player.y || 0, by: 'player', quiet: true });
      if (S.noise > 0) onNoise('glassBreak', S.noise, at);
    }
    return hit.length;
  }
  // Ceilings stop no rounds (they are not shot boxes), so a round rising past one could reach a lamp in a room beside it:
  // the path to t must stay under the ceiling of every space it crosses (checked every 0.4 m; points inside walls skipped)
  function underCeilings(t, i) {
    var o = lampO, d = lampD;
    for (var s = 0.4; s < t - 0.05; s += 0.4) {
      var x = o.x + d.x * s, y = o.y + d.y * s, z = o.z + d.z * s, sp = LevelGraph.spaceAt(LEVEL, x, z);
      if (sp && y > SpaceShape.ceilAt(sp, x, z) + 0.05) return false;
    }
    return true;
  }
  var lampO = null, lampD = null;
  function onNoise(kind, radius, at) {
    if (state === 'walk') return; // 2026-11-23: nobody listens in the walkable HUB (coughs, gulps, bites)
    if (kind === 'gunshot' && !at && roachAim) Roaches.shot(roachAim.o, roachAim.d, player); // 2026-11-20 (brief v2.23): a missed shot makes a Roach bolt
    if (kind === 'grab') { if (!at) Sfx.pullUp(); return; } // F5: your hands catch a ledge (the pull-up is heard when you stand on top, as a landing)
    var pulled = !at && kind === 'land' && player.pulledUp; if (pulled) player.pulledUp = false;
    // F3 (R622): a landing or pull-up in a shaft clangs: heard clangRange m away on both floors
    var clang = !at && kind === 'land' && ShaftRules.at(LEVEL.shafts, player.x, player.z) ? ShaftRules.mirror(LEVEL.shafts, player.x, player.z) : null;
    if (clang) radius = Math.max(radius, CONFIG.floorLinks.shaft.clangRange);
    // Hazards (brief v0.52, R233): a step or landing on water, glass or grating is heard even crouched
    var stepKind = kind; // before a hazard floor renames it
    if (!at && (kind === 'walkStep' || kind === 'sprintStep' || kind === 'crouchStep' || kind === 'land')) {
      var hz = Hazards.floorUnder(player);
      if (hz) {
        var SGh = CONFIG.player.speedGauge, gf = SGh && SGh.on ? player.gaitF : 1; // 2026-11-20: the speed gauge's level scales a walking step
        Sfx.hazardStep(hz.type, kind === 'crouchStep' ? 0.55 : kind === 'sprintStep' || kind === 'land' ? 1.2 : SGh && SGh.on ? SGh.hazardVol.crouch + (SGh.hazardVol.walk - SGh.hazardVol.crouch) * gf : 0.85, kind);
        radius = HazardRules.stepNoise(CONFIG.hazards, hz.type, kind); kind = 'hazardStep';
      }
    }
    // 2026-11-26 (Laurent): the worn Storage item makes noise as you walk or sprint, more the bigger it is (CONFIG.storageNoise,
    // rules/bag-noise.js); crouched steps unchanged. Before the armour's x mul, which counts every noise you make
    if (!at && (stepKind === 'walkStep' || stepKind === 'sprintStep') && inv.worn && typeof BagNoiseRules !== 'undefined') bagStep(stepKind, function (add) { radius += add; });
    // 2026-11-16 (Laurent): worn armour can make you louder (CONFIG.armour.noise: Scrap Armour x1.2, crouched steps heard at 2 m)
    var an = !at && armour ? CONFIG.armour.noise[armour.item] : null;
    if (an) { if (kind === 'crouchStep' || kind === 'walkStep') radius = Math.max(radius, an.crouchStep || 0); radius *= an.mul || 1; } // walkStep too: a slow walk on the speed gauge is never quieter than a crouched step
    if (!at) player.noise = Math.max(player.noise, radius);
    var SGs = CONFIG.player.speedGauge;
    if (kind === 'walkStep' && !at && SGs && SGs.on) { var cv = an && an.crouchSfx || SGs.stepVol.crouch; Sfx.step(cv + (SGs.stepVol.walk - cv) * player.gaitF); } // 2026-11-20: the speed gauge (rules/gait.js)
    else if (!at && (kind === 'swimStroke' || kind === 'swimCrawl' || kind === 'splashIn')) Sfx.swim(kind, CONFIG.swim.sound[kind === 'swimStroke' ? 'stroke' : kind === 'swimCrawl' ? 'crawl' : 'splashIn'] * (kind === 'splashIn' ? Math.min(1, radius / CONFIG.swim.noise.splashIn) : 1)); // 2026-11-27: strokes and falling in, Laurent's splash recordings
    else if (kind === 'walkStep') Sfx.step(0.6);
    else if (kind === 'sprintStep') Sfx.step(1);
    else if (kind === 'crouchStep') Sfx.step(an && an.crouchSfx || 0.15);
    else if (kind === 'land' && !at) { // F5: the shaft clangs (R622); a pull-up has its own sound (grab); 2026-11-18 (Laurent): a landing on a lower metal surface stomps and creaks
      var dropH = player.fallTop - player.y, B = CONFIG.audio.sampleBody, fall = CONFIG.fall.on && dropH > CONFIG.fall.safe; // fallTop is still the top of the fall here
      if (clang) { if (!fall) Sfx.shaftClang(1); } // a fall in the shaft: the fall impact carries the stomp and creak (fallHurt)
      else if (pulled) Sfx.pullTop();
      else if (B && dropH >= B.dropFrom && !fall) Sfx.dropLand(0.55 + 0.45 * Math.min(1, (dropH - B.dropFrom) / Math.max(0.1, CONFIG.fall.safe - B.dropFrom)));
      else if (!fall) Sfx.land(1);
    }
    if (state !== 'playing' || radius <= 0) return;
    if (!at) Director.noise(radius); // Heat reads the player's own noise
    var sp = LevelGraph.spaceAt(LEVEL, player.x, player.z);
    var src = at || { x: player.x, z: player.z, spaces: [sp ? sp.id : null] };
    // 2026-11-13: a Pirate's own noises (at.pirate) are heard like the player's: by Astropods (they go for the Pirate) and by other Pirates
    var maker = at && at.pirate ? at.pirate : null;
    var pass = at && at.open ? hearAll : hearDoors; // 2026-11-17 (R451): the Noise Grenade carries through closed doors; F5: an open elevator passes sound
    if (!pass) pass = at && at.open ? function () { return true; } : Doors.passable;
    var thru = pass === hearAll ? null : hearAll || function () { return true; }; // Mangler M5 (R1235): Pirates hear through closed doors at half range
    // F5 (R625): a loud sound is heard on the floor above and below at half range, from the spot over (under) it. First, so a hearer
    // that also hears it through an opening (below) goes for the real spot. Astropods only go and check there (CONFIG.floorLinks.sound)
    FloorSound.throughFloor(LEVEL, CONFIG.floorLinks.sound, src.x, src.z, radius).forEach(function (q) {
      Astropods.hear(q.x, q.z, q.range, [q.space], maker || player, pass, !!(at && at.lure) || CONFIG.floorLinks.sound.podsInvestigate, { x: src.x, z: src.z, space: src.spaces && src.spaces[0] }); // R650: then on to the sound, or burrow
      Pirates.hear(q.x, q.z, q.range, [q.space], maker || (at ? null : 'player'), pass, !!(at && at.lure), kind, thru);
    });
    Astropods.hear(src.x, src.z, radius, src.spaces, maker || player, pass, !!(at && at.lure));
    Stalkers.hear(kind, radius, src, maker || (!at || Math.hypot(src.x - player.x, src.z - player.z) < 3 ? 'player' : null)); // 2026-11-30 Moondocks Stalkers (R2048): heard by walking distance, doors do not stop it
    if (!(at && at.podsOnly)) Pirates.hear(src.x, src.z, radius, src.spaces, maker || (at ? null : 'player'), pass, !!(at && at.lure), kind, thru); // 2026-11-22: the Blue Flare's lure is for Astropods only
    if (clang) { // the same clang at the same spot on the other floor
      Astropods.hear(clang.x, clang.z, radius, [clang.space], player, pass, false);
      Pirates.hear(clang.x, clang.z, radius, [clang.space], 'player', pass, false, kind, thru);
    }
    if (!at && Pirates.isWeaponNoise(kind)) Pirates.flash(player.x, player.z); // R255: your muzzle flash lights you up for a moment
    if (ring.userData.on) {
      ring.position.set(src.x, 0.04, src.z); ring.scale.setScalar(radius);
      ring.visible = true; ring.userData.t = 0.8;
    }
  }

  // C3: is the player lit for the Centipede countdown (R500)? Own flashlight on, or the lamps / flares / fire at their spot
  // (the Pirates' light scale, CONFIG.pirates.light), at least CONFIG.centipedes.game.litMin
  function centipedeLit() {
    if (Look.beam().level > 0) return true;
    var sp = LevelGraph.spaceAt(LEVEL, player.x, player.z), L = CONFIG.pirates.light;
    var src = { lamps: Look.lamps().filter(function (l) { return l.on && l.level > 0; }), beams: [], points: [] };
    (Weapons.flares() || []).forEach(function (f) { src.points.push({ x: f.x, z: f.z, r: L.flare.radius, level: L.flare.level }); });
    LightSticks.points().forEach(function (p) { src.points.push(p); }); // 2026-11-22: placed light sticks
    var sl = Smoking.detectLight(); if (sl) src.points.push({ x: player.x, z: player.z, r: sl.r, level: sl.level });
    return PirateLight.lightAt(src, L, { x: player.x, z: player.z, space: sp ? sp.id : null }) - L.ambient >= CONFIG.centipedes.game.litMin;
  }
  // C3: a clear line between two points (walls, props, closed doors)
  function losClear(ax, ay, az, bx, by, bz) {
    var dx = bx - ax, dy = by - ay, dz = bz - az, dist = Math.sqrt(dx * dx + dy * dy + dz * dz);
    if (dist < 0.3) return true;
    var hit = CombatRules.cast({ x: ax, y: ay, z: az }, { x: dx / dist, y: dy / dist, z: dz / dist }, dist, sightBoxes(ax, az, bx, bz, false, false), [], 0);
    return hit.dist >= dist - 0.3;
  }
  // 2026-11-24 performance (Asclepius: a sight test read every box of the map, and built the 3,875 door boxes again, 2.5 ms a
  // test, many tests a frame; the player's step read every solid six times a frame): grids over the box lists (PropRules.boxGrid),
  // built again when a list is replaced or grows. A test reads only the boxes whose square it overlaps, in the list's own order,
  // so it gives the same answer as the whole list (a ray only hits a box inside the square round its two ends).
  function boxIx(cell) { return { list: null, n: -1, grid: null, pos: null, cell: cell, buf: [] }; }
  function ixNear(ix, list, x0, z0, x1, z1, out, noGlass) {
    if (ix.list !== list || ix.n !== list.length) {
      ix.list = list; ix.n = list.length; ix.grid = PropRules.boxGrid(list, ix.cell, 400); ix.pos = new Map();
      for (var i = 0; i < list.length; i++) ix.pos.set(list[i], i);
    }
    var c = ix.cell, cells = (Math.floor(x1 / c) - Math.floor(x0 / c) + 1) * (Math.floor(z1 / c) - Math.floor(z0 / c) + 1);
    if (!(cells <= 4096)) { // a huge square: read the list itself (walking that many grid cells would take longer)
      for (var j = 0; j < list.length; j++) { var q = list[j]; if (q.maxX >= x0 && q.minX <= x1 && q.maxZ >= z0 && q.minZ <= z1 && (!noGlass || !q.glass)) out.push(q); }
      return out;
    }
    var near = PropRules.boxesNear(ix.grid, x0, z0, x1, z1, ix.buf), pos = ix.pos;
    if (near.length > 1) near.sort(function (a, b) { return pos.get(a) - pos.get(b); });
    for (var k = 0; k < near.length; k++) if (!noGlass || !near[k].glass) out.push(near[k]);
    return out;
  }
  var sightIx = boxIx(4), doorSightIx = [boxIx(4), boxIx(4)], sightBuf = [];
  // shotBoxes.concat(Doors.shotBoxes(drawing)) near the line from (ax, az) to (bx, bz); noGlass: without the door windows (Glass.clearOf)
  function sightBoxes(ax, az, bx, bz, noGlass, drawing) {
    var e = 1e-6, x0 = Math.min(ax, bx) - e, x1 = Math.max(ax, bx) + e, z0 = Math.min(az, bz) - e, z1 = Math.max(az, bz) + e;
    sightBuf.length = 0;
    ixNear(sightIx, shotBoxes, x0, z0, x1, z1, sightBuf, false);
    return ixNear(doorSightIx[drawing ? 1 : 0], Doors.shotBoxes(!!drawing), x0, z0, x1, z1, sightBuf, noGlass);
  }
  // 2026-11-24 performance: the Pirates' sight and light rays (ctx.sightNear): the shot boxes and closed-door boxes without glass near the
  // line, the same boxes as Glass.clearOf(shotBoxes + door boxes + panes) has there (panes are all glass), so the same answers
  var pirateBuf = [];
  function pirateSightNear(ax, az, bx, bz) {
    var e = 1e-6, x0 = Math.min(ax, bx) - e, x1 = Math.max(ax, bx) + e, z0 = Math.min(az, bz) - e, z1 = Math.max(az, bz) + e;
    pirateBuf.length = 0;
    ixNear(sightIx, shotBoxes, x0, z0, x1, z1, pirateBuf, true);
    return ixNear(doorSightIx[0], Doors.shotBoxes(false), x0, z0, x1, z1, pirateBuf, true);
  }
  // ... and their shots (ctx.shotNear): shotBoxes + door boxes + panes near the line, in that order, the same boxes as the list they
  // read before has there (thru: a through-glass round, Glass.shotClear: no glass but tinted panes)
  // 2026-11-24 performance part 5: the player's weapons (ctx.near: the low-ready check, the Torch's floor fire): the boxes of the list above
  // (shotBoxes + door boxes + panes) over the square, in list order; thru: cleared of glass as Glass.shotClear does
  // 2026-11-29: the save's stat effects (ProgressRules.effects); no save (a test raid) = no points
  var statFxCache = { stats: null, key: '', fx: null };
  // 2026-11-29 (Laurent: "wire them in"): the six stats act in the raid and the HUB. The effects go into CONFIG.stats (endurance:
  // the points, which stamina.js reads; fx: the multipliers player.js, weapons.js, loot.js, grenades.js read) and the health max
  // into CONFIG.player.maxHp (still 10 bars: each bar holds a tenth of the bigger max). Called before every Player.reset.
  function statFx() {
    var sv = Save.current(), st = sv && sv.stats || null, key = st ? JSON.stringify(st) : '';
    if (!statFxCache.fx || key !== statFxCache.key) {
      statFxCache.key = key; statFxCache.fx = ProgressRules.effects(CONFIG.hub, st || {});
      CONFIG.stats = CONFIG.stats || {}; CONFIG.stats.endurance = st ? st.endurance || 0 : 0; CONFIG.stats.fx = statFxCache.fx;
      CONFIG.player.maxHp = statFxCache.fx.hpMax;
    }
    return statFxCache.fx;
  }
  function weaponNear(x0, z0, x1, z1, thru) { return pirateShotNear(x0, z0, x1, z1, !!thru); }
  var pirateShotBuf = [];
  function pirateShotNear(ax, az, bx, bz, thru) {
    var e = 1e-6, x0 = Math.min(ax, bx) - e, x1 = Math.max(ax, bx) + e, z0 = Math.min(az, bz) - e, z1 = Math.max(az, bz) + e, out = pirateShotBuf;
    out.length = 0;
    ixNear(sightIx, shotBoxes, x0, z0, x1, z1, out, false);
    ixNear(doorSightIx[0], Doors.shotBoxes(false), x0, z0, x1, z1, out, !!thru); // door windows carry glass, never proof
    var gs = Glass.shotBoxes();
    for (var i = 0; i < gs.length; i++) { var q = gs[i]; if (q.maxX >= x0 && q.minX <= x1 && q.maxZ >= z0 && q.minZ <= z1 && (!thru || !q.glass || q.proof)) out.push(q); }
    return out;
  }
  // What the player walks against: solids, door and glass colliders as one list, the same array until one of them changes
  // (the Pirates' and Astropods' grids key on it), and walkNear(list): its boxes within CONFIG.player.nearSolids m of the player
  var blockCache = { s: null, sn: -1, d: null, g: null, all: null }, walkIx = boxIx(2), walkBuf = [];
  function sameList(a, b) { if (!b || a.length !== b.length) return false; for (var i = 0; i < a.length; i++) if (a[i] !== b[i]) return false; return true; }
  function blockingNow() {
    var dc = Doors.colliders(), gc = Glass.colliders(), c = blockCache;
    if (c.s !== solids || c.sn !== solids.length || !sameList(dc, c.d) || !sameList(gc, c.g)) { c.s = solids; c.sn = solids.length; c.d = dc; c.g = gc; c.all = solids.concat(dc, gc); }
    return c.all;
  }
  function walkNear(list) {
    var M = CONFIG.player.nearSolids || 4; walkBuf.length = 0;
    ixNear(walkIx, list, player.x - M, player.z - M, player.x + M, player.z + M, walkBuf, false);
    if (lintelBoxes.length) ixNear(lintelIx, lintelBoxes, player.x - M, player.z - M, player.x + M, player.z + M, walkBuf, false); // 2026-11-28: the walls over doorways
    return walkBuf;
  }
  var lintelIx = boxIx(2);

  // 2026-11-20 (Laurent, R930 to R938): the smoke field. The player's cigarette and every smoking Pirate's (R936), as circles
  // (SmokeRules.circles); y = the smoker's floor + field.losY for the walls check. Astropods and Moths read it (CONFIG.smoking.field).
  var smokeNow = [], smokeRingPool = [];
  function smokeField() {
    var SC = CONFIG.smoking, out = [], y0 = (player.y || 0) + SC.field.losY, fl = Math.hypot(Math.sin(player.yaw), Math.cos(player.yaw)) || 1;
    if (player.hp > 0) SmokeRules.fields(SC, Smoking.state(), player.x, player.z, -Math.sin(player.yaw) / fl, -Math.cos(player.yaw) / fl).forEach(function (f) { f.y = y0; f.who = 'player'; out.push(f); });
    Pirates.all().forEach(function (q) {
      if (!(q.hp > 0) || q.mode === 'dead' || !q.smoke) return;
      SmokeRules.pirateFields(SC, q.smoke, q.x, q.z, Math.sin(q.yaw), Math.cos(q.yaw)).forEach(function (f) { f.y = (q.y || 0) + SC.field.losY; f.who = q.id; out.push(f); });
    });
    smokeNow = out; smokeRings();
    return out;
  }
  // Debug (panel, Astropods): the circles drawn flat on the floor, push grey, pull purple
  function smokeRings() {
    var on = !!CONFIG.smoking.field.debugRings;
    for (var i = 0; i < Math.max(smokeRingPool.length, on ? smokeNow.length : 0); i++) {
      var f = on ? smokeNow[i] : null, m = smokeRingPool[i];
      if (!m && f) { m = new THREE.Mesh(new THREE.RingGeometry(0.97, 1, 64), new THREE.MeshBasicMaterial({ transparent: true, opacity: 0.6, side: THREE.DoubleSide, depthWrite: false })); m.rotation.x = -Math.PI / 2; scene.add(m); smokeRingPool.push(m); }
      if (!m) continue;
      m.visible = !!f; if (!f) continue;
      m.position.set(f.x, f.y - CONFIG.smoking.field.losY + 0.04, f.z); m.scale.setScalar(f.r);
      m.material.color.setHex(f.type === 'pull' ? 0xb070ff : 0xd8d8d8);
    }
  }

  // Can the player see this point? (inside the view cone, within fog range, nothing solid in between)
  function seen(x, y, z) {
    var ex = player.x, ey = Player.eyeHeight(player), ez = player.z;
    var dx = x - ex, dy = y - ey, dz = z - ez, dist = Math.sqrt(dx * dx + dy * dy + dz * dz);
    if (dist > CONFIG.spawn.sightRange) return false;
    if (dist < 1) return true;
    var fx = -Math.sin(player.yaw), fz = -Math.cos(player.yaw);
    var hd = Math.sqrt(dx * dx + dz * dz) || 1;
    var halfH = Math.atan(Math.tan(camera.fov * Math.PI / 360) * camera.aspect) + 0.1; // horizontal half-angle, a little generous
    if ((dx * fx + dz * fz) / hd < Math.cos(Math.min(halfH, Math.PI / 2))) return false;
    var dir = { x: dx / dist, y: dy / dist, z: dz / dist };
    var hit = CombatRules.cast({ x: ex, y: ey, z: ez }, dir, dist, sightBoxes(ex, ez, x, z, true, false), [], 0); // 2026-11-18 (R767 B): a door's window doesn't block the view (2026-11-24: the boxes near the line)
    return hit.dist >= dist - 0.3;
  }

  // The eye and a line-of-sight test for the Astropod drawing cull (no view cone: the camera culls that itself)
  function viewInfo() {
    var ex = player.x, ey = Player.eyeHeight(player), ez = player.z; // R767 B: seen through a door's window; true: a moving door counts as open (drawn as soon as it moves)
    // F3: the camera may be on the other floor (in the pit under a hole), and the floor seen through the hole is folded onto
    // this one: fold(c) puts a point there where it is drawn; los looks from the eye's spot on that floor
    var pt = shaftCam && shaftCam.portal, fl = shaftCam ? LevelGraph.floorOf(LEVEL, shaftCam.x) : 0, ofl = pt ? LevelGraph.floorOf(LEVEL, shaftCam.x + pt.dx) : 0;
    if (shaftCam) { ex = shaftCam.x; ey = shaftCam.y; ez = shaftCam.z; }
    function there(x) { return pt && LevelGraph.floorOf(LEVEL, x) === ofl && ofl !== fl; }
    return { x: ex, y: ey, z: ez, fold: !pt ? null : function (c) { return there(c.x) ? { x: c.x - pt.dx, y: c.y - pt.dy, z: c.z } : c; },
      los: function (x, y, z) {
        var ox = ex, oy = ey; if (there(x)) { ox += pt.dx; oy += pt.dy; }
        var dx = x - ox, dy = y - oy, dz = z - ez, dist = Math.sqrt(dx * dx + dy * dy + dz * dz);
        if (dist < 1) return true;
        return CombatRules.cast({ x: ox, y: oy, z: ez }, { x: dx / dist, y: dy / dist, z: dz / dist }, dist, sightBoxes(ox, ez, x, z, true, true), [], 0).dist >= dist - 0.3; // 2026-11-24: the boxes near the line
      } };
  }

  function doorVolume(d) { // F5: a door on another floor is heard through an opening (FloorSound.dist), never through the floor
    return Math.max(0, 1 - FloorSound.dist(LEVEL, player, { x: d.def.x, z: d.def.z, spaces: [d.def.a, d.def.b] }, soundPath, 25) / 25);
  }

  function onDoorEvent(d, e) {
    var v = doorVolume(d);
    // Door sounds come from the door and reach both sides of it
    var at = { x: d.def.x, z: d.def.z, spaces: [d.def.a, d.def.b] };
    var jam = d.state.jammed, n = jam ? CONFIG.noise.doorJammed : CONFIG.noise.door; // R236: a jammed door grinds both ways
    if (d.def.elevator) { // F5: the car doors have their own sound (CONFIG.audio.foley.elevDoor); heard by enemies like a door
      var ET = CONFIG.floorLinks.elevator.doorTime, uf = CONFIG.doors.unlockFraction;
      if (e === 'slide') { Sfx.from(at).elevDoor(v, 'open', ET * (1 - uf)); if (v > 0.5) onNoise('door', n, at); }
      else if (e === 'closing') Sfx.from(at).elevDoor(v, 'close', ET);
      else if (e === 'closed') { if (v > 0.5) onNoise('door', n, at); }
      else if (e === 'reopen') Sfx.from(at).elevDoor(v * 0.6, 'open', ET * 0.5);
      return;
    }
    // R280: from the door, muffled when it is shut between you and it (e.g. it closed behind you, seen from the far side)
    if (e === 'slide') { if (jam) Sfx.from(at).doorGrind(v, CONFIG.doors.jammedOpenTime * (1 - CONFIG.doors.unlockFraction)); else Sfx.from(at).doorSlide(v); if (v > 0.5) onNoise('door', n, at); }
    else if (e === 'closing') { if (jam) Sfx.from(at).doorGrind(v, CONFIG.doors.closeTime); else Sfx.from(at).doorShut(v); } // 2026-12-01 (Laurent): unjammed doors sound as they start closing too
    else if (e === 'closed') { Sfx.from(at).doorClose(v); if (v > 0.5) onNoise('door', n, at); }
    else if (e === 'reopen') Sfx.from(at).doorSlide(v * 0.6);
  }

  var wasReloading = false;
  function tick(dt, a) {
    // Gamepad in the inventory, looting or a menu screen (Round 24)
    // (kept apart: if this ever fails, the clock, closing the grid and the rest of the game still work)
    if (a.ui) {
      try {
        if (typeof Onboarding !== 'undefined' && Onboarding.pad(a.ui)) { /* 2026-11-27: a forced onboarding step or the battery tip: A presses the lit control, nothing else */ }
        else if (typeof Hub !== 'undefined' && Hub.shown() && Hub.tradePad && Hub.tradePad(a.ui)) { /* 2026-11-22: a trade pop-up took the pad (A accepts, B declines) */ }
        else if ((a.ui.lb || a.ui.rb) && typeof Hub !== 'undefined' && Hub.shown()) Hub.step(a.ui.rb ? 1 : -1); // R1019 B: LB / RB step the HUB tabs (before the stash tab's inventory takes RB)
        else if (typeof SpaceMap !== 'undefined' && typeof Hub !== 'undefined' && Hub.shown() && SpaceMap.pad(a.ui)) { /* 2026-11-22: the space map took it (B = BACK TO MAP) */ }
        else if (invOpen) InvUI.pad(a.ui, dt);
        else if (state !== 'playing') UI.padNav(a.ui);
      } catch (e) { showError(e); }
    }
    if (typeof Onboarding !== 'undefined' && Onboarding.blocking()) { a.inventory = a.escape = a.pause = a.interact = false; } // 2026-11-27: a forced onboarding step takes no other input (the pad's too)
    if (a.debug) {
      debugOpen = UI.toggleDebug();
      if (debugOpen && document.pointerLockElement) document.exitPointerLock();
      if (!debugOpen && state === 'playing' && !noLock) lock();
    }
    if (a.inventory && state === 'hub' && walkNoMenu && LEVEL.hub && Hub.shown() && Hub.tab() === 'stash') { Hub.back(); return; } // 2026-11-26: Tab again closes the stash, back to walking the ship
    if (state === 'walk') { walkTick(dt, a); return; } // 2026-11-22 walkable HUB: its own small step (no raid systems run)
    if (state === 'walkPaused') { if (a.pause || (a.escape && performance.now() - walkPausedAt > 400)) resume(!a.pause); return; } // 2026-11-26: the settings screen over the ship; Esc (the footer's ESC RESUME) or Start goes back to walking. The wait: the Esc that opened it never closes it
    if (state === 'circleDead' || state === 'circleEnd') { circleWait(dt); return; } // 2026-11-30 The Circle: the death screen's countdown, the end table
    if (state === 'dead') { // the death screen stays until MAIN MENU is clicked (R15)
      deadT += dt;
      if (deadShowAt > 0) { blackout(Math.max(whip.fade, Math.min(1, deadT / deadShowAt))); if (deadT >= deadShowAt) { deadShowAt = 0; UI.show('dead'); } } // 2026-11-27: the fade, then the screen
      return;
    }
    if (state === 'closing') { // 2026-11-16: the extraction window ran out; the screen fades to black, then the game is over
      closeT += dt; blackout(Math.min(1, closeT / CONFIG.extract.blackoutTime));
      if (closeT >= CONFIG.extract.blackoutTime) die(true);
      return;
    }
    if (a.pause) { if (state === 'playing') pause(); else if (state === 'paused') resume(); }
    else if (state === 'paused' && a.escape && performance.now() - walkPausedAt > 400) resume(true); // 2026-11-27 (Laurent): Esc closes the raid's settings screen too (the footer's ESC RESUME), as on the ship
    if (state !== 'playing') return;
    if (a.markSpawn && Director.markSpawn()) UI.toast('MARKED: SPAWNED ON ME');
    if (a.maxSpawn) setMaxSpawn(!Spawner.maxRate());

    run.time += dt;
    // STOCKroom (R1004): the save remembers when a HUB raid reached the restock time, so a raid cut short by closing the page still restocks
    if (run.hub && !run.raidLong && CONFIG.hub.stock && StockRules.restocks(CONFIG.hub.stock, run.time / 60)) { run.raidLong = true; var rsv = Save.current(); if (rsv) { rsv.raidLong = true; Save.write(); } }
    // 2026-11-26 (Laurent): the quest nod, a small tick and a short sound when a quest goal moves on or is met (CONFIG.hub.quests.nod).
    // One nod per look, the biggest: a quest ready to hand in > a goal met > a step
    // 2026-11-27 (Fear Factor): a flashlight lit in this raid (head light or gun light; Night Vision per CONFIG.hub.quests.noLight) is
    // remembered for the raid's end (QuestRules.raidEnded, extract goals with noLight); a quest that wanted it dark says so once
    if (run.hub && !run.lit && Look.lit(CONFIG.hub.quests.noLight && CONFIG.hub.quests.noLight.nightVision)) {
      run.lit = true;
      if (run.noLight && run.noLight.length) UI.toast(run.noLight.join(', ').toUpperCase() + ': ' + CONFIG.hub.quests.noLight.toast, 3);
    }
    if (run.hub && window.QuestRaid && QuestRaid.watch) {
      var nv = QuestRaid.watch(dt, inv, Object.assign({}, run.killsBy, run.questKills));
      if (nv.length) { var rk = { step: 0, goal: 1, quest: 2 }, nb = nv.reduce(function (m, e) { return rk[e.kind] > rk[m.kind] ? e : m; }); UI.questNod(nb.kind, nb.name); Sfx.questNod(nb.kind); }
    }
    // 2026-11-16 extraction window (R394); R395: a warning warnMinutes before, and never closing during an extraction countdown or green window
    var XW = CONFIG.extract, closeAt = XW.windowMinutes * 60;
    if (circle) run.airlockWarned = true; // 2026-11-30 The Circle (R2075): no extraction window
    if (circle) { circleStep(dt); if (state !== 'playing') return; } // the match clock, ammo top-up, HUD; the time limit can end it
    if (circle && circle.watch) watchInput(a); // BigScreen: no moves of your own; the (bodiless) you stands where the camera looks from
    if (circle && a.inventory) { a.inventory = false; if (typeof Circle !== 'undefined') Circle.boardToggle(); } // C5: no inventory in The Circle; the pad's View shows the scoreboard (the key is held, circle.js)
    if (!run.airlockWarned && run.time >= closeAt - XW.warnMinutes * 60) {
      run.airlockWarned = true;
      UI.toast('AIRLOCK CLOSES IN ' + XW.warnMinutes + ' MINUTES', XW.warnToast);
      Sfx.exitAlarm(1); // one blast, sound only (no noise for the Astropods) [CLAUDE]
      Playtest.flag && Playtest.flag('airlock warning');
    }
    var exNow = Director.exState();
    if (!circle && run.time >= closeAt && exNow !== 'countdown' && exNow !== 'green') { airlockCloses(); return; }
    // Inventory open = the mouse is free: you can walk (R35) but not look, sprint, jump or shoot; the world keeps running
    if (invOpen) {
      if (a.inventory || a.escape || a.interact) { closeInv(false, false, a.escape && !a.inventory && !a.interact); a.interact = false; }
      a.lookX = a.lookY = 0;
      a.moveX *= CONFIG.player.invMoveSpeed; a.moveZ *= CONFIG.player.invMoveSpeed;
      a.sprint = a.jump = a.fire = a.fireHeld = a.aim = a.reload = a.melee = a.interactHeld = false; a.slot = -1; a.cycle = 0;
      a.interact = false; a.inventory = false; a.useMed = false; a.randomWeapon = false; a.lowReady = false;
      a.throwHeld = false; a.quick = -1; a.quickStep = 0; a.stickDown = false;
      // Walked away from the container: it closes, your grid stays open
      if (openBox) {
        var bd = openBox.def, cx = Math.max(bd.x - bd.w / 2, Math.min(player.x, bd.x + bd.w / 2)), cz = Math.max(bd.z - bd.d / 2, Math.min(player.z, bd.z + bd.d / 2));
        if (Math.hypot(cx - player.x, cz - player.z) > CONFIG.player.interactRange + 0.5) { Spawner.setLooting(false); openBox = null; InvUI.show(inv, null); }
      }
    } else if (a.inventory) { openInv(null); a.interact = false; }
    swimGate(a); // 2026-11-27: swimming puts the weapon and items away
    if (a.flashlight) { if (gear) Look.toggleFlash(); else { UI.toast('NO FLASHLIGHT EQUIPPED'); Sfx.deny(); } } // R123: T / LB; R369: only with a light in the slot
    if (a.undoFlashlight && gear) Look.toggleFlash(); // R1076: the double tap's first tap toggled the head light; put it back
    if (a.gunLight) { if (Weapons.toggleTip() === null) { UI.toast('NO LASER OR LIGHT ON THIS WEAPON'); Sfx.deny(); } } // 2026-11-21 (Laurent): Y, the gun's Laser Tip or flashlight
    if (a.randomWeapon && !player.using) { randomWeapon(); Playtest.flag('M random weapon'); }
    if (a.useMed && !player.using) { // R49: the med comes into your hand and you start using it (a held med first)
      var med = held && held.item.kind === "med" ? held.item : firstMed();
      if (med) useMedFromGrid(med); else { UI.toast("NO MEDS"); Sfx.deny(); }
    }
    if (a.quick >= 0) quickUse(a.quick); else if (a.quickStep) quickStep(a.quickStep); // 2026-11-16: quick slots (3 to 6, D-pad left / right)
    usingStep(dt, a);
    smokeStep(dt, a); // 2026-11-16: the cigarette and the lighter (before the held-item rules: Fire is a drag)
    colaStep(dt, a); // 2026-11-21: Epsis Cola (Fire opens and drinks; before the held-item rules)
    foodStep(dt, a); // 2026-11-28: food in hand (Fire opens and eats)
    heldStep(a);
    grenadeAim = false; grenadeFire = false;
    if (held && held.grenade && !player.using) grenadeHand(dt, a); // 2026-11-17 (R446): Aim pulls the pin; the fuse waits while Aim is held
    if (held) { a.fire = a.fireHeld = a.aim = a.reload = a.melee = false; Weapons.clearBuffer(); a.leftOnly = true; a.melee = !!a.leftStab; } // a.leftOnly: the right hand is busy
    Smoking.setHide(smokeHide()); Smoking.update(dt); // 2026-11-29: never three arms (smokeHide)
    colaUpdate(dt); foodUpdate(dt);
    if (run.toolShown) run.toolT = (run.toolT || 0) + dt;
    HeldView.update(dt, player.using ? 1 - player.using.left / player.using.total : -1, run.keyDoor || run.keyElev ? run.keyT / CONFIG.doors.keyTime : -1, run.toolShown ? run.toolT : -1, smokeHide() === 'all');
    HealthRules.step(player, dt, CONFIG.player.maxHp);
    bleedStep(dt); // 2026-11-28: Bleeds
    // With a melee weapon in hand, right click is its secondary attack (no aim zoom); no sprinting while the Hammer charges
    var meleeHeld = Weapons.config().family === 'melee';
    if (Weapons.windingUp()) a.sprint = false;
    // 2026-11-12 (Laurent): fire, aim or melee ends the sprint; the weapon comes back up first, then fires (Weapons)
    if (a.fire || a.fireHeld || a.aim || a.melee) a.sprint = false;
    // 2026-11-23: look speed follows the live (blending) field of view, so a turn is the same size on screen at 75 and at 55 degrees
    // and the speed eases in and out with the zoom instead of snapping when aim is pressed or released
    if (gunFov !== null) { var fk = Math.tan(gunFov * Math.PI / 360) / Math.tan(baseFov() * Math.PI / 360); a.lookX *= fk; a.lookY *= fk; }
    if (a.aim && !meleeHeld) {
      var zk = 1 / (1 + (Weapons.zoom() * Weapons.aimZoom() - 1) * Math.max(0, Math.min(1, ((Weapons.view() && Weapons.view().userData.aimFrac || 0) - 0.55) / 0.45))); // 2026-11-21: through a Longsight the view turns slower, so a turn feels the same size
      a.lookX *= CONFIG.aim.aimLookScale * zk; a.lookY *= CONFIG.aim.aimLookScale * zk; // aimLookScale is now an extra multiplier on top of the FOV scale
    }
    a.aimMul = a.aim && !meleeHeld ? Weapons.aimWalk() : 1; // 2026-11-21 (Laurent): slower on your feet while aiming a gun (CONFIG.aim.walkMul; Predator and Light Stocks quicken it)
    var blocking = blockingNow(); // 2026-11-24: the same array until a door, pane or solid list changes
    seatStep(a, dt, true); // 2026-11-22: seated (reads hurtHit before it is cleared)
    if (player.hurtHit) { player.slowT = HealthRules.slowTime(player, CONFIG.player.hurtSlow.time); player.hurtHit = false; } // Injector: shorter too
    else if (player.slowT > 0) player.slowT = Math.max(0, player.slowT - dt); // 2026-11-17 fix: this line had been swallowed into the comment above, so the hurt slow never wore off
    if (Centipedes.holding() || Centipedes.grabbing()) { a.moveX = 0; a.moveZ = 0; a.sprint = false; a.jump = false; } // C3: held by a Centipede, no walking (R519)
    var eggMul = EggClusters.speedMul(); if (eggMul < 1) { a.moveX *= eggMul; a.moveZ *= eggMul; } // E3: 15% slower per tiny Centipede on you, multiplied (R841 A)
    var leechMul = Leeches.speedMul(); if (leechMul < 1) { a.moveX *= leechMul; a.moveZ *= leechMul; a.sprint = false; a.jump = false; } // L3: half speed per Leech on a leg, two hold you still (R592)
    player.water = LEVEL.hazards && LEVEL.hazards.length && typeof SwimRules !== 'undefined' ? SwimRules.deepFloor(LEVEL.hazards, player.x, player.z) : null; // 2026-11-27: deep water under you (Player.update swims on it)
    var wade = player.swimming ? null : Hazards.floodUnder(player); // swimming is not wading
    player.wading = !!wade; // R575: shallow water: 60% speed (Player.update); sprint allowed since 2026-11-17
    if (wade && !CONFIG.hazards.flood.sprint) a.sprint = false; // 2026-11-17 (Laurent): sprinting while wading allowed (CONFIG.hazards.flood.sprint). the player never burns (fire hurts only while you stand in it), so there is nothing to put out here
    Player.update(player, a, dt, walkNear(blocking), onNoise, Stamina); // 2026-11-24: only the solids near you (was all of them, twice a frame)
    legsUpdate(); // 2026-11-22: your legs while seated
    if (typeof SwimAnim !== 'undefined') SwimAnim.update(dt, player); // 2026-11-27 (Depot): the stroke, and its bob and rock (player.swimView)
    leanStep(a, dt); // 2026-11-18: Q / E lean (keyboard only)
    shaftCross(); // F3: partway up or down a shaft you move to the other floor's coordinates
    if (player.fallDrop) fallHurt(player.fallDrop); // v1.67 fall damage (R627)
    var flNow = myFloor(); if (flNow !== floorSeen) { floorSeen = flNow; applyPower(); showFloor(flNow); } // F2: a new floor: its own fusebox; only it is drawn
    ledgeDebugStep(dt);
    if (player.climbing) a.fire = a.fireHeld = a.aim = a.reload = a.melee = false; // v1.67: both hands on the ledge
    var px = player.x, pz = player.z;
    if (!player.climbing && !player.seat) Astropods.pushPlayer(player);
    if (!player.seat) Player.collide(player, walkNear(blocking)); // 2026-11-22: seated you sit inside the seat's box (2026-11-24: near you, after a shaft move too)
    // Never let Astropods shove the player out of the level
    if (!LevelGraph.spaceAt(LEVEL, player.x, player.z) && LevelGraph.spaceAt(LEVEL, px, pz)) { player.x = px; player.z = pz; }
    var sp = LevelGraph.spaceAt(LEVEL, player.x, player.z);
    Elevator.update(dt); // F4: drives the car doors; a ride that ends moves everything in the car (elevArrive)
    Doors.update(dt, player, sp ? sp.id : null, onDoorEvent, Astropods.blockers().concat(Pirates.blockers()));

    // Weapon and melee
    var cp = Math.cos(player.pitch);
    var origin = eyePos(); // 2026-11-18: the leaned eye, so you can shoot round a corner
    var dir = { x: -Math.sin(player.yaw) * cp, y: Math.sin(player.pitch), z: -Math.cos(player.yaw) * cp };
    roachAim = { o: origin, d: dir }; // 2026-11-20: where a shot goes, for the Roaches it misses (onNoise 'gunshot')
    var hit = null, hitSoundT = run.hitSoundT || 0;
    // Cutting a lock: the Torch doesn't fire at the door (no flame hits, no fire left on the floor), even with fire held
    // (stays blocked until E is released, so a held trigger doesn't fire the moment the lock opens)
    var cutDoor = !invOpen && a.interactHeld && isTorch(Weapons.current()) ? Doors.target(player.x, player.z, player.yaw) : null;
    if (cutDoor && !Doors.powered(cutDoor)) cutDoor = null; // R242: an unpowered door can't be opened
    if (cutDoor && (DoorRules.canCut(cutDoor.state) || Doors.canDisable(cutDoor))) run.cutHold = true; // 2026-11-20: or Disabling it
    // 2026-11-17: prying a door with the Crowbar blocks its swing the same way (the door's power is off)
    var pryDoor = !invOpen && a.interactHeld && isCrowbar() ? Doors.target(player.x, player.z, player.yaw) : null;
    if (pryDoor && Doors.canPry(pryDoor)) run.cutHold = true;
    if (!a.interactHeld) { run.cutHold = false; run.disLetGo = false; } // disLetGo: F / X let go since a door was Disabled
    if (run.cutHold) { a.fire = a.fireHeld = false; }
    // R49 step 4: aim a throw while G / RB is held (the arc shows), release throws; a tap (under minHold) does nothing
    if ((grenadeAim || grenadeFire) && canThrow()) { // 2026-11-17 (R446): an armed grenade while aiming: the arc stays up, Throw (or Fire, Laurent) throws at once
      a.fire = a.fireHeld = a.melee = false; throwAim.t = 0;
      if (grenadeFire || (a.throwHeld && throwAim.armed)) { doThrow(handOrigin(origin), dir); throwAim.armed = false; hideArc(); }
      else showArc(handOrigin(origin), dir);
    } else if (a.throwHeld && throwAim.armed && canThrow()) {
      throwAim.t += dt; a.fire = a.fireHeld = a.melee = false;
      if (throwAim.t >= CONFIG.throwing.minHold) showArc(handOrigin(origin), dir);
    } else {
      if (!a.throwHeld && throwAim.t >= CONFIG.throwing.minHold && canThrow()) doThrow(handOrigin(origin), dir);
      throwAim.t = 0; hideArc();
    }
    if (!a.throwHeld) throwAim.armed = true;
    // 2026-11-27 (Laurent): empty hands: left click punches with the left fist, right click with the right (X still alternates)
    var fistsOn = !!(CONFIG.anim.viewmodel.fists && CONFIG.anim.viewmodel.fists.on);
    if (fistsOn && Weapons.thrownCurrent() && !player.waterArmed) { a.punchL = !!a.fire; a.punchR = !!(a.aim && a.aimPress); }
    else if (fistsOn && player.waterArmed && Weapons.waterHands() === 'fists') { a.punchL = !!a.waterPunchL; a.punchR = !!a.waterPunchR; }
    else if (fistsOn && lighterOut) { a.punchL = false; a.punchR = !!a.lighterPunch; } // 2026-11-28: the lighter in the left hand
    else a.punchL = a.punchR = false;
    a.waterPunchL = a.waterPunchR = false;
    if (Weapons.thrownCurrent()) { a.fire = a.fireHeld = a.aim = a.reload = false; if (!(CONFIG.anim.viewmodel.fists && CONFIG.anim.viewmodel.fists.on)) a.melee = false; } // bare hands: the Shiv is on the floor (2026-11-27: F punches, Fists)
    var before = ammoTotals();
    Weapons.setPools(before); // spare ammo = the stacks in the grid
    var cellNow = { light: 0, heavy: 0, shells: 0 }; for (var cf in CONFIG.loot.cellSize) cellNow[cf] = InvRules.bestCell(inv, cf); // 2026-11-29: every cell type (Nail Racks too), not only Fuel and Plasma
    Weapons.setCells(cellNow); // a Fuel, Plasma or Nail Rack reload loads the fullest cell
    // 2026-11-18 (R741 to R745): the wrist watch. Firing, aiming, reloading, melee, the ammo check, sprinting and the lighter
    // drop it; it can't come up while the left hand is busy; version B keeps it up while the inventory is open
    if (window.Watch) {
      var cstW = Smoking.state(), holo = invOpen && CONFIG.watch.inventory === 'B';
      Watch.step(dt, a, {
        blocked: !!(a.fire || a.aim || a.reload || a.melee || a.ammoCheck || player.sprinting || (a.sprint && a.moveZ > 0.2) || lighterOut || (a.throwHeld && throwAim.t > 0)),
        busy: !!(Weapons.leftBusy() || LightSticks.busy() || player.climbing || player.pull || player.using || colaLocked() || (cstW && (cstW.state === 'toMouth' || cstW.state === 'light'))), // 2026-11-28: nor while a med, Ration or can is being used
        force: holo, holo: holo, inv: invOpen ? (openBox ? 'box:' + (openBox.def.id || 'body') : 'grid') : '', dead: state !== 'playing'
      });
    }
    // 2026-11-22 (Laurent): light sticks. Tap = drop at your feet, hold = toss; the LEFT hand only, the gun stays up in the right.
    // Not while the left hand is busy (watch up, cigarette, lighter, can, pull-up, climbing, a reload or melee swing, a throw being aimed)
    {
      var stickCan = state === 'playing' && !invOpen && !player.using && !player.climbing && !player.pull && !smokingNow() && !lighterOut && !colaLocked() && !Weapons.leftBusy() &&
        !(window.Watch && Watch.share() > 0.05) && !(a.throwHeld || throwAim.t > 0) && !(held && held.grenade);
      var stickHas = InvRules.allItems(inv).some(function (o) { return o.kind === 'loot' && o.item === 'lightstick' && o.count > 0; });
      LightSticks.step(dt, !!a.stickDown, { can: stickCan, has: stickHas, hide: smokeHide() !== '', x: player.x, y: player.y, z: player.z, yaw: player.yaw, dir: dir, eye: camera.position.y - player.y, time: run.time }).forEach(function (e) {
        if (e.type === 'noStick') { UI.toast('NO LIGHT STICKS'); Sfx.deny(); }
        else if (e.type === 'placed') {
          var ls = InvRules.allItems(inv).filter(function (o) { return o.kind === 'loot' && o.item === 'lightstick' && o.count > 0; })[0];
          if (ls) { ls.count -= 1; if (ls.count <= 0) InvRules.remove(inv, ls); run.sticksPlaced = (run.sticksPlaced || 0) + 1; }
          Sfx.swap(); // placeholder: the snap-crack of a stick being bent is for Laurent to pick on the sound board
          if (e.how === 'drop') { Sfx.from({ x: e.x, z: e.z }, 10).thunk(); stickMark(e.x, e.z); }
        }
      });
    }
    var rec = Weapons.update(dt, a, {
      origin: origin, dir: dir, aiming: a.aim && !meleeHeld, feetY: player.y,
      autoReload: !!(CONFIG.hub.easyAutoReload && Save.live() && Save.current().mode === 'easy'), // 2026-11-27 (Laurent): Easy reloads on an empty trigger pull
      sprinting: !!(player.sprinting || player.climbing), runPhase: player.bobPhase || 0, // sprint pose, sprint cancels a reload; v1.67: lowered during a pull-up too
      climb: player.pull, // 2026-11-28: the pull-up seen from your eyes (hands on the ledge, anim/climb-hands.js)
      move: weaponMove(), pitch: player.pitch, // 2026-11-28 (recoil review): moving and jumping widen the cone, crouching cuts recoil; a pull-down counts
      recoilMul: statFx().recoilMul, spreadMul: statFx().spreadMul, // 2026-11-29: the Precision stat (less recoil, tighter spread)
      boxes: shotBoxes.concat(Doors.shotBoxes(), Glass.shotBoxes()), near: CONFIG.player.weaponNear === false ? null : weaponNear, targets: Astropods.targets().concat(Hazards.targets(), Pirates.targets(), Grenades.targets(), Centipedes.targets(), Leeches.targets(), Whipfins.targets(), Stalkers.targets(), Roaches.targets(), EggClusters.targets(), Larvae.targets()), // + Larvae (V3), + Egg Clusters (E3), + Roaches (R3), + Leeches (L3), + Centipedes (C3), + motion sensor boxes (R237), + Pirates, + grenades and Fuel Cells (2026-11-17)
      onNoise: function (k, r, at) { if (circle && k === 'gunshot') CircleRules.unshield(circle.m, 'you'); onNoise(k, r, at); }, // R2104: your first shot ends the spawn shield
      // R396: a reload of a weapon with ammo kinds takes its rounds straight from the grid: the favoured kind first
      feed: function (type, n, prefer) { var out = []; InvRules.takeAmmo(inv, type, n, prefer, out); if (invOpen) InvUI.render(); return out; },
      // 2026-11-21 (Plasma Charge kinds): a cell weapon's reload takes one whole cell, the favoured kind first
      feedCell: function (type, n, prefer) { var got = InvRules.takeCell(inv, type, n, prefer); if (invOpen) InvUI.render(); return got; },
      onStruck: function (b) { FuelSpill.shot(b); }, // 2026-11-23 (R1361): a shot Fuel Can spills
      onImpact: function (at) { Astropods.impact(at.x, at.z, player.x, player.z, Doors.passable); }, // 2026-11-23: timid Astropods run from where it lands (each pellet too)
      passRay: function (o, d, dist, how) { kill('moth', Moths.ray(o, d, dist, how)); if (how === 'round') lampShot(o, d, dist); }, // 2026-11-28: rounds break the lamps they cross swing: function (o, yaw, reach, arc) { kill('moth', Moths.swing(o, yaw, reach, arc)); }, // Moth M3: rounds pass through Moths (R551), a swing kills several (R539)
      glassRay: function (o, d, dist) { Glass.rayBreak(o, d, dist, 'player'); }, // a Ballistic round shatters the glass it passes (2026-11-16)
      // Arc Pistol on water: the puddle under a target / under the shot, and every Astropod on the floor touching a puddle
      // R576 (2026-11-17): in shallow water the shock reaches everyone in that room's water: Astropods on the floor, Pirates,
      // Centipedes on the floor, and you (waterPlayer). Puddles stay Astropods only (2026-11-12 rule).
      waterOf: function (t) {
        if (t.pod) return Hazards.puddleAt(t.pod.x, t.pod.z, CONFIG.astropods.radius * t.pod.body);
        if (t.pirate) return Hazards.floodAt(t.pirate.x, t.pirate.z, t.pirate.y || 0); // 2026-11-18: its feet (0 on a walkway over a sunk room's water)
        if (t.centi && t.centi.mode === 'floor') { var hs = t.spheres && t.spheres[0]; return hs ? Hazards.floodAt(hs.x, hs.z, null) : null; }
        if (t.leech) return Leeches.floodOf(t.leech); // L3: a Leech is always in its water
        if (t.whipfin) return t.whipfin.flood || null; // 2026-11-29: a Whipfin is always in its water
        return null;
      },
      waterRay: function (o, d, dist) { return Hazards.puddleRay(o, d, dist); },
      waterHere: function (o) { var w = player.water, y = o ? o.y : eyePos().y; return w && player.swimming && y < w.depth - 0.02 ? w : null; }, // 2026-11-29 (R2017): a shock fired from under the water (the muzzle under it) is in the water you are in
      waterTargets: function (pd) {
        var out = Astropods.targets().filter(function (t) { var p = t.pod; return p && p.hp > 0 && Astropods.nearFloor(p) && Hazards.inPuddle(pd, p.x, p.z, CONFIG.astropods.radius * p.body); });
        if (pd.type !== 'flood') return out;
        Pirates.targets().forEach(function (t) { if (t.pirate.hp > 0 && Hazards.floodAt(t.pirate.x, t.pirate.z, t.pirate.y || 0) === pd) out.push(t); });
        Centipedes.targets().forEach(function (t) { var hs = t.spheres && t.spheres[0]; if (t.centi.mode === 'floor' && hs && Hazards.floodAt(hs.x, hs.z, null) === pd) out.push(t); });
        Leeches.inWater(pd).forEach(function (t) { out.push(t); }); // L3: R597, 35 to every Leech in that water
        Whipfins.inWater(pd).forEach(function (t) { out.push(t); }); // 2026-11-29 (R2015): every living Whipfin in that water, deep ones too
        return out;
      },
      // 2026-11-29 (R2014): the water shocked and every flooded room joined to it by an open door
      waterJoined: function (pd) {
        var root = function (id) { var sp = id && (LEVEL.spaces || []).filter(function (q) { return q.id === id; })[0]; return sp ? (sp.splitOf || sp.group || sp.id) : id; };
        var ds = Doors.all().map(function (d) { return { a: d.def.a, b: d.def.b, open: Doors.passable(d.def.id) }; });
        return HazardRules.joinedFloods(LEVEL.hazards, pd, ds, root);
      },
      waterPlayer: function (pools, dmg) {
        var list = Array.isArray(pools) ? pools : [pools], mine = player.swimming ? player.water : Hazards.floodUnder(player); // R2013: swimming or diving too (your feet are under the surface)
        if (!mine || list.indexOf(mine) < 0 || mine.type !== 'flood' || god) return;
        blame('shock'); if (HealthRules.damage(player, dmg, false, !CONFIG.armour.hazards) > 0) { run.damageTaken += dmg; shockFlash = Math.min(1, shockFlash + 0.5); } // 2026-11-22: shocked, light blue
        Sfx.zap(1);
      },
      // src: the weapon (or bare melee) config that caused the hit
      onHit: function (t, part, dmg, kind, src) {
        if (kind === 'melee' || kind === 'smash') dmg *= statFx().meleeMul; // 2026-11-29: Strength (melee damage)
        if (t.sensor) { Hazards.breakSensor(t.sensor); hit = { head: false, kill: false }; return false; } // R237: shooting a sensor box turns it off
        if (t.grenade) { if (kind !== 'melee' && kind !== 'smash') Grenades.detonate(t.grenade); return false; }
        if (t.larva) { Larvae.hit(t.larva); hit = { head: false, kill: true }; return true; } // V3 (R1209): any hit kills; no drop, no kill count
        if (t.roach) { // R3: 15 HP, no armour; a kill: the green blast and a Roach Head (R612, R614)
          var rkill = Roaches.hit(t.roach, dmg, part, kind, src), rq = kind === 'stream' || kind === 'burn' || kind === 'burnWall';
          if (!rq || run.time - hitSoundT > 0.12 || rkill) { Sfx.hitBody(kind); hit = { head: false, kill: rkill }; if (rq) hitSoundT = run.time; }
          if (rkill) { kill('roach'); run.roachKills = (run.roachKills || 0) + 1; }
          return rkill;
        }
        if (t.egg || t.hatch) { // E3: a hit bursts a cluster at you (fire burns it, R830); tiny Centipedes 15 HP, no armour (R832)
          var ekill = EggClusters.hit(t, dmg, part, kind, src), eq = kind === 'stream' || kind === 'burn' || kind === 'burnWall';
          if (t.hatch && (!eq || run.time - hitSoundT > 0.12 || ekill)) { if (part === 'head') Sfx.hitHead(kind); else Sfx.hitBody(kind); hit = { head: part === 'head', kill: ekill }; if (eq) hitSoundT = run.time; }
          if (ekill) kill(t.hatch ? 'hatchling' : 'egg');
          return ekill;
        }
        if (t.stalker) { // 2026-11-30 Stalkers: 140 HP, Armour 1 body and head (R2065); any hurt enrages the pack (R2051)
          var skill = Stalkers.hit(t.stalker, dmg, part, kind, src, 'player'), sq = kind === 'stream' || kind === 'burn' || kind === 'burnWall';
          if (!sq || run.time - hitSoundT > 0.12 || skill) { if (part === 'head') Sfx.hitHead(kind); else Sfx.hitBody(kind); hit = { head: part === 'head', kill: skill }; if (sq) hitSoundT = run.time; }
          if (skill) kill('stalker');
          return skill;
        }
        if (t.whipfin) { // 2026-11-27 Whipfins: 60 HP, no armour (R1698); it lets go when it dies
          var wkill = Whipfins.hit(t.whipfin, dmg, part, kind, src);
          if (part === 'head') Sfx.hitHead(kind); else Sfx.hitBody(kind);
          hit = { head: part === 'head', kill: wkill };
          if (wkill) kill('whipfin');
          return wkill;
        }
        if (t.leech) { // L3: no armour (R595); fire on a coiled one or electricity makes it let go (R593, R597)
          var lkill = Leeches.hit(t.leech, dmg, part, kind, src), lq = kind === 'stream' || kind === 'burn' || kind === 'burnWall';
          if (!lq || run.time - hitSoundT > 0.12 || lkill) { if (part === 'head') Sfx.hitHead(kind); else Sfx.hitBody(kind); hit = { head: part === 'head', kill: lkill }; if (lq) hitSoundT = run.time; }
          if (lkill) kill('leech');
          return lkill;
        }
        if (t.centi) { // C3: plates Armour 2, head 0 (R513); any hit on a ceiling or wall makes it burrow away (R495)
          var ckill = Centipedes.hit(t.centi, dmg, part, kind, src), cq = kind === 'stream' || kind === 'burn' || kind === 'burnWall';
          if (!cq || run.time - hitSoundT > 0.12 || ckill) {
            if (kind === 'gun') Sfx.centHit(1, part === 'head'); else if (part === 'head') Sfx.hitHead(kind); else Sfx.hitBody(kind); // R524: shots on its plates sound hollow (the head: the Astropod hit); melee unchanged
            hit = { head: part === 'head', kill: ckill }; if (cq) hitSoundT = run.time;
          }
          if (ckill) kill('centipede');
          return ckill;
        } // 2026-11-17 (R448): a shot or fire sets it off; melee doesn't
        if (t.pirate) { // a Pirate: armour, damage, it notices who shot it (meter full, R251); a kill leaves a body container
          if (kind === 'burn' || kind === 'burnWall') return false;
          var pkilled = Pirates.hit(t.pirate, dmg, part, kind, src, player), pq = kind === 'stream';
          mercHit(t.pirate, shotKey(kind), pkilled); // 2026-11-17: the Trust Factor
          if (pkilled) pirateKill(t.pirate, src); // HUB H3 (+ its type, 2026-11-26; + the weapon)
          if (!pq || run.time - hitSoundT > 0.12 || pkilled) {
            // 2026-11-18 (Rogue playtest): a hit its worn plate soaked clanks like metal; the wound sound only when enough got through
            var lh = t.pirate.lastHit, plateHit = lh && lh.soak > 0, flesh = !plateHit || pkilled || lh.through >= CONFIG.audio.armourMix.fleshShare * (lh.soak + lh.through);
            if (plateHit) { Sfx.armourHit(1); if (lh.broke) Sfx.plateBreak(1); }
            if (lh && lh.helmet && kind !== 'stream' && !(src && src.noHitSound)) Sfx.helmetHit(1); // 2026-11-21 (Laurent): a round on a Pirate's helmet clanks
            if (flesh && kind === 'gun' && part === 'head' && !(lh && lh.helmet) && !(src && src.noHitSound)) Sfx.fleshHead(1); // 2026-11-21 (Laurent): a bare head: the flesh headshot
            else if (flesh && kind === 'gun' && !(src && src.noHitSound)) Sfx.bulletHit('pirate', 1, part === 'head'); // R371 (R384: head hits higher): a bullet into a Pirate is a body hit, not chitin
            else if (flesh && part === 'head') Sfx.hitHead(kind); else if (flesh) Sfx.hitBody(kind);
            hit = { head: part === 'head', kill: pkilled }; if (pq) hitSoundT = run.time;
          }
          if (pkilled) run.pirateKills = (run.pirateKills || 0) + 1;
          else if (src && src.stun && kind === 'gun') Pirates.stun(t.pirate, src.stun); // 2026-11-17 Shock Rounds
          if (!pkilled && src && src.nailSlow && kind === 'gun') Pirates.slow(t.pirate, src.nailSlow.time, src.nailSlow.factor); // 2026-11-29 Nail Gun: Pirates slowed, not stunned (R2007)
          return pkilled;
        }
        if (!t.pod || t.pod.hp <= 0) return false;
        // Floor fires and the Hammer's floor smash only reach Astropods near floor level (not on a wall or the ceiling)
        if ((kind === 'burn' || kind === 'smash') && !Astropods.nearFloor(t.pod)) return false;
        if (src && src.podDamageMult && kind === 'gun') dmg *= src.podDamageMult; // Mulcher: x2 against Astropods, before Armour
        // Fuel fire lowers the Armour Level first (R49), then Penetration vs Armour Level (brief v0.14)
        if (src && (src.family === 'fuel' || src.burns)) Astropods.ignite(t.pod);
        if (!CombatRules.ignoresArmour(src)) // melee ignores armour altogether
          dmg = CombatRules.armoured(dmg, CombatRules.penetration(src, CONFIG.penetration), Astropods.armour(t.pod, part), CONFIG.penetration.belowFactor);
        var killed = Astropods.damage(t.pod, dmg, player, kind); // kind: a melee hit is contact for a timid one (2026-11-23)
        if ((kind === 'melee' || kind === 'smash') && !killed) Astropods.shove(t.pod, player.x, player.z, (src && src.shoveDistance || CONFIG.melee.shoveDistance) * (statFx().shoveMul || 1)); // 2026-11-29: Strength shoves further (R1978)
        if (src && src.stun && kind === 'gun' && !killed) Astropods.stun(t.pod, src.stun); // 2026-11-17 Shock Rounds
        // 2026-11-29 Nail Gun (R2007): a nail stuns a creature for a moment; after one it can't be nail-stunned again for `gap` s, so a
        // string of nails never holds it still for good (CONFIG.nailGun.creatureStun) [CLAUDE]
        if (src && src.nailStun && kind === 'gun' && !killed && !(t.pod.nailFreeAt > run.time)) { Astropods.stun(t.pod, src.nailStun.time); t.pod.nailFreeAt = run.time + src.nailStun.time + src.nailStun.gap; }
        // Streams and burning hit many times a second: only a few hit sounds and markers
        var quiet = kind === 'stream' || kind === 'burn' || kind === 'burnWall'; // burnWall: wall fires reach any surface
        if (!quiet || run.time - hitSoundT > 0.12 || killed) {
          if (kind === 'gun' && !(src && src.noHitSound)) Sfx.bulletHit('pod', 1, part === 'head'); // R384: the Astropod impact recording; 2026-11-19: not for the Arc Pistol and Coil Rifle (noHitSound), they get the creature's hit below
          else if (part === 'head') Sfx.hitHead(kind); else Sfx.hitBody(kind);
          if (kind !== 'burn' && kind !== 'burnWall') hit = { head: part === 'head', kill: killed };
          if (quiet) hitSoundT = run.time;
        }
        if (killed) { podKill(t.pod, src); Sfx.from(t.pod).podDie(1); if (kind === 'burn' || kind === 'burnWall') hit = { head: false, kill: true }; }
        return killed;
      },
      shove: function (t, dist) { if (t.pod) Astropods.shove(t.pod, player.x, player.z, dist); } // dist: the Pulse Cannon's push (2026-11-21)
    });
    run.hitSoundT = hitSoundT;
    if (window.Watch) Watch.place(camera, dt); // 2026-11-18: the raised watch arm
    updateFlights(dt); updateShards(dt); Grenades.update(dt);
    // 2026-11-23 (R1361): Fuel Can puddles spread; floor fire, a lit flicked butt or a burning flare touching one lights it
    FuelSpill.update(dt, { fires: Weapons.fireZones(), addFire: function (x, z, c, w, near) { Weapons.addFire(x, z, c, w, near); }, onNoise: onNoise,
      sparks: [Smoking.buttSpark()].concat(CONFIG.fuelSpill.flares ? Weapons.flares() : []).filter(Boolean) });
    PlanterFire.update(dt, { fires: Weapons.fireZones(), addFire: function (x, z, c, w) { Weapons.addFire(x, z, c, w); }, onNoise: onNoise }); // 2026-11-26: fire touching an overgrown planter lights it
    LightSticks.update(dt, player.x, player.z); LightSticks.takeLanded().forEach(function (e) { Sfx.from({ x: e.x, z: e.z }, 10).thunk(); stickMark(e.x, e.z); }); // 2026-11-22
    var after = Weapons.pools();
    for (var fam in before) if (after[fam] < before[fam] && !CONFIG.ammoKinds[fam]) { InvRules.takeAmmo(inv, fam, before[fam] - after[fam]); if (invOpen) InvUI.render(); }
    // 2026-11-21 (Laurent): a Fuel / Plasma reload puts the old clip back in the grid as a cell with what was left; no room: it drops at your feet
    giveBackReturned();
    player.pitch += rec.pitch; player.yaw += rec.yaw;
    // R371: tracers and landings move on (eye for the whiz; pixels per metre at 1 m for the particle sizes)
    CutFX.update(dt);
    BulletFX.update(dt, { x: player.x, y: Player.eyeHeight(player), z: player.z }, renderer.domElement.height / (2 * Math.tan(camera.fov * Math.PI / 360)));
    if (hit) UI.hitmarker(hit);
    Stamina.step(dt); // regen (waits CONFIG.stamina.regenDelay after the last spending); paused and menus don't tick

    // Astropods chase and bite. Contact damage stacks [FIXED]
    var touching = Astropods.update(dt, {
      player: player, playerSpace: sp ? sp.id : null, solids: blocking, passable: Doors.passable,
      soundDist: function (q) { return FloorSound.dist(LEVEL, player, q, soundPath, CONFIG.astropods.skitterSoundRange); }, // F5: heard through an opening from the other floor
      seen: seen, fires: Weapons.fireZones(), view: viewInfo(), // 2026-11-11: fear of fire; view: what the drawing cull needs (2026-11-14)
      smoke: smokeField(), los: losClear, // 2026-11-20: the smoke keeps calm ones away, a PER4M pulls them (R930 to R938)
      pirates: Pirates.actors(), // 2026-11-13: Astropods treat Pirates like the player (R249)
      larvae: Larvae, // 2026-11-22 (R1220): Tiny Astropods eat Astropod Larvae
      lit: manglerLit, los: losClear, doorHit: manglerDoorHit, doorWants: manglerDoorWants, otherPrey: manglerPrey, // M3 Manglers
      onEvent: function (kind, pod, v) {
        if (kind === 'screech') { if (!manglerRec('screech', pod, CONFIG.audio.mangler.screechRange)) Sfx.from(pod, CONFIG.audio.mangler.screechRange).mScreech(1); return; } // M4 (R1237): Laurent's recording
        if (kind === 'buzz') { var AM = CONFIG.audio.mangler; if (Math.hypot(pod.x - player.x, pod.z - player.z) < AM.buzzRange + 2 || (LEVEL.floors && LEVEL.floors.length > 1)) { if (!manglerRec('buzz', pod, AM.buzzRange)) Sfx.from(pod, AM.buzzRange).mBuzz(1); } return; } // M4 (R1235)
        if (kind === 'mStep') { if (Math.hypot(pod.x - player.x, pod.z - player.z) < CONFIG.audio.mangler.stepRange + 2) { if (!manglerRec('steps', pod, CONFIG.audio.mangler.stepRange)) Sfx.from(pod, CONFIG.audio.mangler.stepRange).mStep(1, pod.size); } return; } // M4 footfalls
        if (kind === 'blast') { manglerBlast(pod); return; } // M3 (R1233)
        if (kind === 'bite') { var band = PodSize.soundBand(CONFIG.astropods.size, pod.size, CONFIG.audio.foley.bite.bands); Sfx.from(pod).bite(1, band); Sfx.hiss(1, pod); biteHit(pod); queueBite(pod, band); } // R297, R298: they hiss when they attack; R324: and the screen takes the hit
        else if (kind === 'biteOther') { Sfx.from(pod).bite(1, PodSize.soundBand(CONFIG.astropods.size, pod.size, CONFIG.audio.foley.bite.bands)); Sfx.hiss(1, pod); } // an Astropod biting a Pirate
        else if (kind === 'click') Sfx.click(v, pod); // from where it is [R280]
        else if (kind === 'crunch') Sfx.from(pod).podCrunch(v); // 2026-11-17: eating a smaller Astropod; the player only hears it (R482)
        else if (kind === 'skitter') Sfx.skitter(v, pod); // R295: by size, from where it is
        else if (kind === 'burrow') Sfx.from(pod).burrow(v);
        else if (kind === 'dropLand') Sfx.from(pod).podLand(v * CONFIG.astropods.surfaces.dropLandVolume); // R60 warning; not an onNoise sound
      }
    });
    if (!noSpawn) Spawner.update(dt, { t: run.time, player: player, seen: seen, dir: Director.spawnCtx(player) });
    var carried = 0; InvRules.allItems(inv).forEach(function (o) { carried += DirectorRules.itemValue(CONFIG.director, o.rarity); });
    if (!circle) { // 2026-11-30 The Circle: no Director (phases, airlock alarms, lamp failures, false alarms)
    Director.update(dt, { chased: Astropods.all().some(function (p) { return p.mode === 'chase' || p.mode === 'contact'; }) || Centipedes.huntingPlayer() /* C3: falling on you or holding you */ || Whipfins.hunting() /* 2026-11-27 R1703 */ || Stalkers.hunting() /* 2026-11-30 R2056: a hunting Stalker is a threat */ || Leeches.onPlayer() > 0 /* L3: R590, a Leech on your leg is more intense */ || EggClusters.chasingPlayer() /* E3: R837, like tiny Astropods */ || (CONFIG.director.confront && CONFIG.director.confront.on && Pirates.spotting()) /* D8 (2026-11-27): a Pirate with you spotted */, hp: player.hp, maxHp: CONFIG.player.maxHp, value: carried, player: player,
      exHolding: run.hold > 0 && Director.exState() === 'green', exHeld: Power.out() /* 2026-11-30 (R2043): a blackout holds the extraction countdown */ });
    Doors.setExit(Director.exState(), Director.exLeft()); // D4: the airlock door shows the countdown
    var alarmReach = Director.takeAlarm(); if (alarmReach > 0) airlockAlarm(alarmReach);
    Director.pull(dt, player, seen, Doors.passable);
    var mood = Director.mood(); if (mood !== lastMood) { Sfx.bedMood(mood, CONFIG.director.atmosphere.moodFade); lastMood = mood; } // D6: the ambient bed follows the phase
    Director.atmosphere(dt, { piratesAlive: Pirates.state().filter(function (q) { return q.hp > 0; }).length,
      failLamp: function (minDist, share) { return Look.failLamp(player.x, player.z, minDist, share, seen); }, alarm: falseAlarm }); // D6: lamps fail out of sight, far-off sounds
    } // !circle
    var rl = Weapons.state().reloading > 0; if (rl && !wasReloading) onNoise('reload', CONFIG.noise.reload * (statFx().quietMul || 1)); // 2026-11-29: Dexterity, quieter (R1979)
    wasReloading = rl; // R356: reloading is heard at 4 m
    clearedMark(sp); // 2026-11-28 (Laurent): rooms you walked into are cleared, no Pirate batch spawns there (CONFIG.director.cleared)
    if (run.hub && window.QuestRaid && QuestRaid.reach) QuestRaid.reach(sp); // 2026-11-28: quest subtasks "get to the room" (Reach goals)
    // Pirates (2026-11-13): sense, move, loot, fight; spawn at 7:00 then every 7 to 10 minutes (CONFIG.pirates)
    Pirates.update(dt, pirCtx = { t: run.time, player: player, circle: circle ? circleCtx() : null, /* 2026-11-30 The Circle C2: the bots' match */ boxes: shotBoxes.concat(Doors.shotBoxes(), Glass.shotBoxes()), sightNear: CONFIG.pirates.fastLookups === false ? null : pirateSightNear, shotNear: CONFIG.pirates.fastLookups === false ? null : pirateShotNear, solids: blocking, passable: Doors.passable, seen: seen, blockers: Astropods.blockers(),
      onNoise: onNoise, hurtPlayer: hurtByPirate, playerArmour: armourLevel, playerHead: playerHeadLevel, lamps: Look.lamps(), flashLevel: Look.beam().level, flashShape: Look.beam(), flares: Weapons.flares(), sticks: LightSticks.points(), fires: Weapons.fireZones(),
      openBox: openBox, powerOn: Power.on(myFloor()), powerAt: powerAt, fuseboxes: Power.all(), blackout: Power.out(), /* 2026-11-30: Pirates locked in by a blackout do not go for a dead fusebox */ flipPower: pirateFlipPower, noSpawn: noSpawn, raid: Director.pirateCtx(player), cleared: clearedRoom,
      smoking: SmokeRules.lit(Smoking.state()), smokeLight: Smoking.detectLight(), trust: trust, playerSpace: sp ? sp.id : null,
      playerLow: playerLow, mercAttacked: function () { return !!run.mercHurt; },
      bleedKill: function (p, you) { if (you) { run.pirateKills = (run.pirateKills || 0) + 1; pirateKill(p, null); } } }); // 2026-11-28 Bleeds: a Pirate that bled out from your stack is your kill [CLAUDE] // 2026-11-28 (Laurent): the low-ready standoff // R428, R431; 2026-11-17 the Trust Factor; 2026-11-23 playerSpace: the next-door noises
    if (!noSpawn) Director.confront(dt, player, sp ? sp.id : null); // D8 (2026-11-27): Peaks tip off Pirates near you to where you are
    if (ring.visible) { ring.userData.t -= dt; ring.material.opacity = Math.max(0, ring.userData.t) * 0.9; if (ring.userData.t <= 0) ring.visible = false; }
    // Centipedes (C3, 2026-11-17): stalk on ceilings, drop and coil round you; spawn in Centipede zones by Director Stakes and phase
    Centipedes.update(dt, { player: player, passable: Doors.passable, noSpawn: noSpawn, seen: seen, view: dir, fires: Weapons.fireZones(),
      stakes: Director.state() ? Director.state().stakes : 0, phase: Director.phase(), lit: centipedeLit, los: losClear,
      // 2026-11-21 (Laurent): brushing past a Centipede: snatched and killed at once (armour does not help; god mode keeps you alive)
      grabbed: function (c, at) { biteHit(at); hurtFlash = 1; if (god) return; blame('centipede'); run.damageTaken += player.hp; player.hp = 0; } });
    // Moths (M3, 2026-11-17): rest on Moth zone walls, swarm lights, drain your battery; never counted by the Director (R543)
    Moths.update(dt, { player: player, view: dir, passable: Doors.passable, seen: seen, los: losClear, noSpawn: noSpawn, smoke: smokeNow }); // smoke: 2026-11-20 (R937)
    // Roaches (R3, 2026-11-17): hide in room corners, bolt when they see you; never counted by the Director (R613)
    GoreBurst.update(dt); // 2026-11-28: the Mangler's blood burst
    BleedFx.update(dt); // 2026-11-28: Bleeds, the Pirates' squirts
    // 2026-11-30 Moondocks Stalkers (B4): a pack per blackout; bites go through stalkerBite
    Stalkers.update(dt, { player: player, view: dir, los: losClear, passable: Doors.passable, inView: inViewRange, hurtPlayer: stalkerBite });
    if (!circle) Roaches.update(dt, { player: player, los: losClear, fires: Weapons.fireZones(), lamps: Look.lamps(), passable: Doors.passable, inView: inViewRange, solids: solids }); // + solids: the props it climbs (2026-11-20)
    // Larvae (V3, 2026-11-22): crawl and glide, crushed underfoot with a crunch (R1209, R1210), respawn out of sight (R1216)
    if (!circle) Larvae.update(dt, { player: player, los: losClear, eye: { x: player.x, y: Player.eyeHeight(player), z: player.z }, feet: larvaFeet, onCrunch: larvaCrunch });
    // Leeches (L3, 2026-11-17): swim under the murk of Shallow water rooms, wind round a leg (yours or a Pirate's)
    Leeches.update(dt, { player: player, los: losClear, noSpawn: noSpawn, larvae: Larvae, pirates: Pirates.targets().map(function (t) { return t.pirate; }),
      hurtPirate: function (p, d) { return Pirates.hit(p, d, 'body', 'leech', { family: 'leech', ignoresArmour: true }, null); } });
    whipStep(dt); // 2026-11-27 Whipfins: deep water (Depot)
    // Egg Clusters (E3, 2026-11-19): touched, shot or burnt in Centipede zones; tiny Centipedes swarm and cling (R829 to R854)
    EggClusters.update(dt, { player: player, los: losClear, passable: Doors.passable, solids: blocking, fires: Weapons.fireZones(), noSpawn: noSpawn,
      pirates: Pirates.targets().map(function (t) { return t.pirate; }),
      hurtPirate: function (p, d) { return Pirates.hit(p, d, 'body', 'leech', { family: 'bite', penetration: CONFIG.eggClusters.rules.penetration }, null); } });
    var ebite = god ? 0 : EggClusters.playerBite(dt, armourLevel()); // R840 B, R843: 5 HP/s each, Penetration 1 against your Armour Level
    if (ebite > 0) blame('hatchling');
    if (ebite > 0 && HealthRules.damage(player, ebite, false, false) > 0) { run.damageTaken += ebite; hurtFlash = Math.min(1, hurtFlash + dt * 2); }
    var ldps = Leeches.playerDps();
    if (ldps > 0 && !god) { var ld = ldps * dt; blame('leech'); if (HealthRules.damage(player, ld, false, true) > 0) { run.damageTaken += ld; hurtFlash = Math.min(1, hurtFlash + dt * 2); } } // R591: 5 HP/s each, armour does not stop it
    var cdps = Centipedes.biteDps();
    if (cdps > 0 && !god) { // R494, R513: 30 HP/s, bite Penetration 1 against your Armour Level
      var cd = CombatRules.armoured(cdps * dt, CONFIG.centipedes.penetration, armourLevel(), CONFIG.penetration.belowFactor);
      blame('centipede'); if (HealthRules.damage(player, cd, false, false) > 0) { run.damageTaken += cd; hurtFlash = Math.min(1, hurtFlash + dt * 3); }
      var ch = Centipedes.holding(); if (ch && ch.lunge > 0.9 && !ch.struck) { ch.struck = true; biteHit(ch.model.userData.head.position); } else if (ch && ch.lunge < 0.5) ch.struck = false;
    }
    landBites(dt); // 2026-11-16 (Laurent): bites hurt in chunks with the hits of the bite sound, no longer a drain
    // 2026-11-12: floor fire burns the player standing in it (feet on the floor; the strongest patch counts)
    var burn = god || (circle && CircleRules.shielded(circle.m, 'you')) ? 0 : playerBurnDps(); // R2104: the spawn shield
    if (burn > 0) {
      var bd = burn * dt;
      blame('fire'); if (HealthRules.damage(player, bd, false, !CONFIG.armour.hazards) > 0) { run.damageTaken += bd; fireFlash = Math.min(1, fireFlash + dt * 3); bleedFireCure(); } // 2026-11-22: burnt, orange; 2026-12-02 fire clears Bleeds
      if (run.time - (run.burnSoundT || -9) > 0.3) { Sfx.burn(); run.burnSoundT = run.time; }
    }
    Power.update(dt); // the fusebox lever swing and its 5 s delay
    blackoutEvent(Power.blackoutStep(dt)); // 2026-11-30 Moondocks rolling blackouts
    glowStep();
    Look.battery(dt, Moths.drain()); // Feedback Round 01: flashlight battery (R325, R326); Moth M3: x1 + 0.3 per Moth swarming you (R538)
    // Sound pass 1: listener, lamp hum [R287, R292], low-health heartbeat [R288, R293]
    Sfx.listen(player.x, player.z, player.yaw + (player.headYaw || 0)); Sfx.lamps(Look.lamps(), Power.on(myFloor())); Sfx.health(player.hp);
    // Hazards (brief v0.52): chains rattle, sensors sound the alarm, live cables hurt the player and Astropods on the floor
    Glass.update(dt);
    Hazards.update(dt, {
      player: player, onNoise: onNoise, pods: Astropods.all(), nearFloor: Astropods.nearFloor,
      others: Pirates.trapBodies(), // R353: chains and motion sensors react to Pirates (floor hazards, cables and fire already did)
      hurtPlayer: function (hp) {
        if (god) return;
        blame('shock'); if (HealthRules.damage(player, hp, false, !CONFIG.armour.hazards) > 0) { run.damageTaken += hp; shockFlash = Math.min(1, shockFlash + dt * 3); } // 2026-11-22: shocked, light blue
        if (run.time - (run.zapSoundT || -9) > 0.25) { Sfx.zap(1); run.zapSoundT = run.time; }
      },
      hurtPod: function (pod, hp) { if (Astropods.damage(pod, hp)) { kill(pod.mangler ? 'mangler' : 'astropod'); Sfx.from(pod).podDie(1); } },
      // R576: Centipedes on the floor are hurt by live shallow water too
      centis: Centipedes.targets().filter(function (t) { return t.centi.mode === 'floor'; }).map(function (t) { return { c: t.centi, x: t.spheres[0].x, z: t.spheres[0].z }; })
        .concat(Leeches.targets().map(function (t) { return { c: { leechRef: t.leech }, x: t.spheres[0].x, z: t.spheres[0].z }; })),
      hurtCenti: function (c, hp) { if (c.leechRef ? Leeches.hit(c.leechRef, hp, 'body', 'zap', null) : Centipedes.hit(c, hp, 'body', 'zap', null)) kill(c.leechRef ? 'leech' : 'centipede'); } // + Leeches (L3, R597)
    });
    WaterFx.update(dt, run.time, waterMovers(), player); // 2026-11-20: ripples and floating trash (look only)
    hurtFlash = Math.max(0, hurtFlash - dt * (touching ? 0.5 : 1.5));
    fireFlash = Math.max(0, fireFlash - dt * (burn > 0 ? 0.5 : 1.5)); shockFlash = Math.max(0, shockFlash - dt * 1.5); // 2026-11-22 tints fade like the red
    biteFlash = Math.max(0, biteFlash - dt * CONFIG.player.biteHit.flashFade);
    biteKicks.forEach(function (k) { k.t += dt; }); biteKicks = biteKicks.filter(function (k) { return k.t < CONFIG.player.biteHit.time; });
    Playtest.sample(dt, run.time, sp ? sp.id : null, Astropods.all().length, touching, player.hp);
    if (god) Playtest.flag('god mode');
    if (noSpawn) Playtest.flag('spawning paused');
    if (Spawner.maxRate()) Playtest.flag('max spawn rate');
    if (Spawner.looting() && !openBox) Playtest.flag('pretend looting');
    if (Stamina.infinite()) Playtest.flag('infinite stamina');
    if (player.hp <= 0) { if (circle) circleDie(); else die(); return; } // 2026-11-30 The Circle: the death screen, then a respawn
    groanStep(dt); // 2026-11-27 (Laurent): hurt under 10 HP, a groan only you hear

    // (2026-11-19: the walk-over ammo pickups are gone: the map's ammo spots are loose floor items, picked up with F)

    // Containers: the open one reveals an item about every second [FIXED]
    if (Loot.update(dt, openBox)) { Sfx.reveal(); onNoise('search', CONFIG.noise.search * (statFx().quietMul || 1)); /* 2026-11-29: Dexterity, quieter (R1979) */ InvUI.render(); if (Loot.searched(openBox)) run.searched++; }
    if (openBox && !Loot.searched(openBox)) { // sound pass 2: rummaging repeats until the last item shows
      var RM = CONFIG.audio.foley.rummage;
      run.rummageT = (run.rummageT || 0) - dt;
      if (run.rummageT <= 0) { Sfx.rummage(openBox); run.rummageT = RM.every * (1 + (Math.random() * 2 - 1) * RM.jitter); }
    }
    if (invOpen) InvUI.frame(player.using);

    aimView(dt, a, meleeHeld); // Aim zoom

    // Round 53 (R205): a keycard swipe unlocking a door takes keyTime; walking out of reach or putting the key away cancels it
    if (run.keyDoor) {
      var kd = Doors.all().filter(function (q) { return q.def.id === run.keyDoor; })[0], kk = kd ? (run.keyShown || heldKey()) : null;
      if (!kd || !kk || !Doors.powered(kd) || !DoorRules.keyFits(kd.state, kk) || Doors.reachDist(kd, player.x, player.z) > (CONFIG.player.doorReach || CONFIG.player.interactRange) || invOpen
        || (run.keyShown && (held || !Weapons.holstered()))) { // 2026-11-23: a key out for the swipe only: taking a weapon or item in hand cancels it
        keyStop();
      } else if ((run.keyT += dt) >= CONFIG.doors.keyTime) {
        var ksp = LevelGraph.spaceAt(LEVEL, player.x, player.z);
        DoorRules.unlock(kd.state, kk, Doors.sideOf(kd, ksp ? ksp.id : null)); // R204: the key is kept (2026-11-28: for its uses)
        keyStop();
        Sfx.doorUnlock(1); Playtest.door(); UI.toast(spendKey(kk, 'UNLOCKED'));
      }
    }

    // F4 (R109; R1253 2026-11-22: the map's Elevator Key) swiped at an elevator button unlocks the elevator for the run (the same keyTime swipe as a door)
    if (run.keyElev) {
      var ke = Elevator.target(player.x, player.z, player.yaw, player.pitch, Player.eyeHeight(player));
      if (!elevKey() || invOpen || !ke || ke.el !== run.keyElev || (run.keyShown && (held || !Weapons.holstered()))) keyStop();
      else if ((run.keyT += dt) >= CONFIG.doors.keyTime) {
        var kel = elevKey(); Elevator.unlock(ke.el); keyStop();
        Sfx.doorUnlock(1); Playtest.door(); UI.toast(spendKey(kel, 'ELEVATOR UNLOCKED'));
        Elevator.press(ke); // and the press you made goes through
      }
    }

    // Interaction
    var prompt = '', hold = 0, pad = Input.device() === 'pad', key = pad ? 'X' : Keybinds.name('interact'), holdKey = key; // 2026-11-18: Interact moved from E to F
    var d = Doors.target(player.x, player.z, player.yaw, inSwim() ? Player.eyeHeight(player) : undefined); // 2026-11-29 diving: in the water a door must be at your eyes' height
    var reach = reachTest();
    var ct = invOpen ? null : Loot.target(player.x, player.z, player.yaw, reach, Player.eyeHeight(player), player.pitch); // 2026-11-19: close and aimed at
    if (ct && d && d.reachDist < ct.dist) ct = null;
    // Items on the floor come first when they're closest
    // Fix 2026-11-11: looking straight at a floor item always means pick it up, even right next to a door or container
    var fl = invOpen ? null : Loot.dropTarget(player.x, player.z, player.yaw, player.pitch, Player.eyeHeight(player), reach);
    if (fl && !fl.looking && ((ct && ct.dist < fl.dist) || (d && d.reachDist < fl.dist))) fl = null;
    // Brief v0.57: the fusebox, when it's the nearest thing in front of you (a floor item you look straight at still wins)
    var fb = invOpen ? null : Power.target(player.x, player.z, player.yaw);
    if (fb && ((fl && fl.looking) || (ct && ct.dist < fb.dist) || (d && d.reachDist < fb.dist))) fb = null;
    // F4: an elevator call button or floor panel, when it is the nearest thing in front of you
    var et = invOpen ? null : Elevator.target(player.x, player.z, player.yaw, player.pitch, Player.eyeHeight(player));
    if (et && ((fl && fl.looking) || (ct && ct.dist < et.dist) || (fb && fb.dist < et.dist) || (d && d.reachDist < et.dist))) et = null;
    if (!et && run.keyElev) keyStop();
    if (et) {
      fb = null; fl = null; ct = null; d = null; run.hold = 0; run.cut = 0; run.cutDoor = null;
      var EC = CONFIG.floorLinks.elevator, einfo = Elevator.describe(et), ek = elevKey();
      if (einfo.text === 'locked') { // R109: the Level 1 key, held, unlocks it the first time
        if (run.keyElev) { prompt = 'Unlocking the elevator...'; hold = run.keyT / CONFIG.doors.keyTime; }
        else if (ek) { prompt = '[' + key + '] Unlock the elevator with the ' + keyLabel(ek); if (a.interact) { keyStart(ek); run.keyElev = et.el; run.keyT = 0; Sfx.swap(); } }
        else { prompt = 'Locked'; if (a.interact) Sfx.deny(); } // R1247 style (2026-11-22): short
      } else {
        prompt = einfo.can ? '[' + key + '] ' + einfo.text : einfo.text;
        if (a.interact) { if (einfo.can) Elevator.press(et); else Sfx.deny(); }
      }
    }
    // 2026-11-21 trader quests (R1088 Repair): a machine to repair, when it is the nearest thing in front of you
    var qt = invOpen || !window.QuestRaid ? null : QuestRaid.target(player.x, player.z, player.yaw);
    if (qt && ((fl && fl.looking) || et || (ct && ct.dist < qt.dist) || (fb && fb.dist < qt.dist) || (d && d.reachDist < qt.dist))) qt = null;
    if (!qt) run.qHold = 0;
    var qWorking = false; // 2026-11-28 (R1875): the Multitool is in hand while a repair is held
    if (qt) {
      fb = null; fl = null; ct = null; d = null; run.hold = 0; run.cut = 0; run.cutDoor = null;
      var qs = qt.spot, QR = CONFIG.hub.quests.repair || {}, qsp = LevelGraph.spaceAt(LEVEL, qs.x, qs.z) || LevelGraph.spaceAt(LEVEL, player.x, player.z), qat = { x: qs.x, z: qs.z, spaces: [qsp ? qsp.id : null] }; // 2026-11-23: the spaces the clang comes from (without them the Astropods' hearing broke)
      if (!QuestRaid.hasTool(inv, qs.tool)) {
        run.qHold = 0;
        prompt = qs.label + ': needs a ' + (qs.tool ? itemName(QuestRaid.make(qs.tool)) : 'tool') + ' in your inventory';
        if (a.interact) Sfx.deny();
      } else if (a.interactHeld) {
        qWorking = true; toolStart(QuestRaid.toolItem ? QuestRaid.toolItem(inv, qs.tool) : null);
        run.qHold = (run.qHold || 0) + dt;
        run.qNoiseT = (run.qNoiseT || 0) - dt;
        if (run.qNoiseT <= 0) { onNoise('repair', QR.noise || 8, qat); player.noise = Math.max(player.noise, QR.noise || 8); Sfx.from(qat).clang('metal'); run.qNoiseT = QR.noiseEvery || 1; }
        if (run.qHold >= qs.time) {
          run.qHold = 0; run.qNoiseT = 0;
          var qr = QuestRaid.done(qs); Sfx.clunk();
          UI.toast(qs.label.toUpperCase() + ' REPAIRED' + (qr && qr.left ? ' (' + qr.left + ' LEFT)' : ''));
        }
        prompt = 'Repairing the ' + qs.label.toLowerCase() + '...';
      } else { run.qHold = 0; prompt = 'Hold [' + holdKey + '] to repair the ' + qs.label.toLowerCase(); }
      hold = (run.qHold || 0) / qs.time;
    }
    if (!qWorking && run.toolShown) toolStop();
    if (circle) { fb = null; fl = null; ct = null; } // 2026-11-30 The Circle: no looting, containers are props, power stays on (R2075)
    if (fb) {
      fl = null; ct = null; d = null; run.hold = 0; run.cut = 0; run.cutDoor = null;
      var fbOn = fb.box.st.on;
      prompt = Power.out() ? CONFIG.blackouts.deadPrompt : fb.box.st.wait > 0 ? 'Fusebox: wait...' : '[' + key + '] ' + (fbOn ? 'Switch the power off' : 'Switch the power on'); // 2026-11-30 (R2044): dead in a blackout
      if (a.interact) {
        var fres = Power.flip(fb.box);
        if (fres === 'wait' || fres === 'dead') Sfx.deny();
        else {
          Sfx.clunk(); applyPower(); // R248: a clunk when it works
          var fpos = fb.box.group.position;
          onNoise('fusebox', CONFIG.power.noise, { x: fpos.x, z: fpos.z, spaces: [fb.box.def.space] }); // R245: heard at 10 m
          UI.toast(fres === 'off' ? 'POWER OFF' : 'POWER ON');
        }
      }
    }
    if (fl) {
      ct = null; d = null; run.hold = 0; run.cut = 0; run.cutDoor = null;
      prompt = '[' + key + '] Pick up ' + itemName(fl.drop.item);
      if (a.interact) pickUp(fl.drop);
    }
    if (ct) {
      d = null; run.hold = 0; run.cut = 0; run.cutDoor = null;
      var cinfo = Loot.info(ct.box), cb = ct.box, nk = cinfo.needsKey; // 2026-11-23 (R1360): the Stash Key works from the inventory too
      var keyOk = !nk || cb.opened || !!findKey(function (k) { return k.unique === nk; }), ot = cb.opened ? 0 : (cinfo.openTime || 0) / statFx().lootMul; // 2026-11-29: Dexterity (looting speed)
      var prevHold = run.boxHoldBox === cb ? run.boxHold : 0; run.boxHold = 0; run.boxHoldBox = cb;
      if (!keyOk) { // the Pirate Stash: a Stash Key must be in the inventory (R1360; it had to be held before)
        prompt = cinfo.name + ': needs a ' + nk;
        if (a.interact) Sfx.deny();
      } else if (ot > 0) { // Safes, Computer Panels, Stashes: hold E for openTime the first time
        prompt = 'Hold [' + holdKey + '] to open ' + cinfo.name.toLowerCase();
        if (a.interactHeld) { run.boxHold = prevHold + dt; if (run.boxHold >= ot) { run.boxHold = 0; Loot.markOpened(cb); openInv(cb); } }
        hold = run.boxHold / ot;
      } else {
        prompt = '[' + key + '] ' + (Loot.searched(cb) ? 'Open ' + cinfo.name.toLowerCase() + (cb.items.length ? '' : ' (empty)') : 'Search ' + cinfo.name.toLowerCase());
        if (a.interact) { Loot.markOpened(cb); openInv(cb); }
      }
    } else run.boxHold = 0;
    // 2026-11-19 (Laurent): a faint amber glow on the floor item or container whose F prompt is up
    if (window.AimGlow) { var flOk = fl && fl.drop.mesh && fl.drop.mesh.parent; AimGlow.set(flOk ? fl.drop.mesh : ct ? Loot.glowObj(ct.box) : null, flOk ? CONFIG.loot.aimGlow.item : 1); }
    if (d) {
      var ds = d.state.state;
      if (d.def.exit && circle) { // 2026-11-30 The Circle (R2075): airlocks are not usable
        run.hold = 0; hold = 0; prompt = CONFIG.circle.airlockPrompt;
      } else if (d.def.exit && !AirlockRules.isOpen(d.def, LEVEL.airRoles || null)) {
        // 2026-11-20 Airlock Sets (R904): the set you came in by is sealed; extraction is only through the other set
        run.hold = 0; hold = 0; prompt = CONFIG.airlocks.sealedPrompt;
      } else if (d.def.exit && Power.out()) {
        // 2026-11-30 Moondocks blackouts (R2043): the airlock's panel is dead; no call, no extract, a countdown is held
        run.hold = 0; hold = 0; prompt = CONFIG.blackouts.airlockPrompt;
      } else if (d.def.exit && LEVEL.airCalled && LEVEL.airCalled !== d.def.id && (Director.exState() === 'countdown' || Director.exState() === 'green')) {
        // R907: only the airlock where extraction was called counts down and opens; the other open ones wait
        run.hold = 0; hold = 0; prompt = CONFIG.airlocks.elsewherePrompt;
      } else if (d.def.exit) {
        // D4 (R360): with the director on, the same 1.2 s hold first CALLS extraction (30 s countdown and alarm), then
        // extracts once the door is green. Director off: the plain hold extracts at once, as before.
        var xs = Director.exState();
        if (xs === 'countdown') {
          run.hold = 0; hold = 0;
          prompt = 'Extraction in ' + Math.ceil(Director.exLeft()) + ' s';
        } else {
          if (a.interactHeld) {
            run.hold += dt;
            if (run.hold >= CONFIG.extract.holdTime) {
              run.hold = 0;
              if (xs === 'idle') { LEVEL.airCalled = d.def.id; Director.callExtraction(); UI.toast('EXTRACTION CALLED: HOLD ON'); xs = 'countdown'; }
              else { extract(); return; }
            }
          } else run.hold = 0;
          hold = run.hold / CONFIG.extract.holdTime;
          prompt = xs === 'countdown' ? 'Extraction in ' + Math.ceil(Director.exLeft()) + ' s' : xs === 'idle' ? (hold > 0 ? 'Calling extraction...' : 'Hold [' + holdKey + '] to call extraction')
            : hold > 0 ? 'Extracting...' : 'Hold [' + holdKey + '] to extract';
        }
      } else if (!Doors.powered(d) && isCrowbar() && Doors.canPry(d)) {
        // 2026-11-17 (Laurent): the Crowbar in hand pries a closed door open while the power is off (not airlocks, not
        // doors Locked by key). Hold E / X for CONFIG.doors.pry.time; very loud. Progress stays on the door if you stop.
        run.hold = 0; run.cut = 0;
        if (a.interactHeld) {
          var PR = CONFIG.doors.pry, el0 = d.state.pry || 0, at = { x: d.def.x, z: d.def.z, spaces: [d.def.a, d.def.b] };
          var pk = DoorRules.pryStep(d.state, dt * (statFx().pryMul || 1), CONFIG.doors, Doors.sideOf(d, sp ? sp.id : null)), el = pk * PR.time;
          var hv = pryHeave(el), c0 = el0 / PR.grindEvery, c1 = el / PR.grindEvery;
          Weapons.prying(hv, pk);
          if (Math.floor(c1) !== Math.floor(c0) || el0 === 0) Sfx.from(at).doorGrind(1, PR.grindEvery * 0.7); // each heave: the panels grind on their track
          if ((c0 % 1) < 0.7 && (c1 % 1) >= 0.7) { Sfx.from(at).clang('metal'); Weapons.shake('pry'); } // the top of the heave: a metal bang
          run.pryNoiseT = (run.pryNoiseT || 0) - dt;
          if (run.pryNoiseT <= 0) { onNoise('pry', CONFIG.noise.pry, at); player.noise = Math.max(player.noise, CONFIG.noise.pry); run.pryNoiseT = PR.noiseEvery; }
          if (pk >= 1) { Weapons.pryPop(); Sfx.from(at).doorUnlock(1); Sfx.from(at).clang('metal'); Playtest.door(); UI.toast('DOOR PRIED OPEN'); run.pryNoiseT = 0; }
          hold = pk;
        } else { run.pryNoiseT = 0; hold = (d.state.pry || 0) / CONFIG.doors.pry.time; }
        prompt = a.interactHeld ? 'Prying the door open...' : 'Hold [' + holdKey + '] to pry the door open' + (hold > 0 ? ' (' + Math.round(hold * 100) + '%)' : '');
      } else if (!Doors.powered(d)) {
        // Brief v0.57, R242: no power, the door stays as it is: it can't be opened or closed
        run.hold = 0; run.cut = 0;
        if (a.interact) Sfx.deny();
        prompt = 'No power';
      } else if (d.state.locked) {
        // Round 53 door types (R201 to R205): a key of the right level, held, turns in the lock (Locked, Blocked);
        // the Cutting Torch, in hand, held on the door for cutTime, opens it for good (Disabled, Blocked)
        run.hold = 0;
        var C = CONFIG.doors, need = DoorRules.needs(d.state), keyIt = doorKey(d), fits = keyIt && DoorRules.keyFits(d.state, keyIt);
        var torch = isTorch(Weapons.current()) && !held && DoorRules.canCut(d.state);
        var tw = torch ? Weapons.state() : null, fuelOk = torch && tw.reloading <= 0 && tw.mag >= C.cutCost; // R21
        if (run.cutDoor !== d.def.id) { run.cut = 0; run.cutDoor = d.def.id; }
        if (fits && a.interact && run.keyDoor !== d.def.id) { keyStart(keyIt); run.keyDoor = d.def.id; run.keyT = 0; Sfx.swap(); } // R205: a tap starts the swipe
        if (torch && fuelOk && a.interactHeld && !run.disLetGo) { // disLetGo: just Disabled it, let go before cutting it open
          run.cut += dt;
          Sfx.shot(Weapons.current() === 'welder' ? 'welder' : 'torch'); // sound pass 3: the flame loop runs while you cut (2026-11-21: the Welder's own loop)
          Sfx.torchCut(); // 2026-11-16: the lock sizzles under the flame
          CutFX.at(d, player.x, player.z, run.cut / C.cutTime); // light, glow and sparks at the cut
          Weapons.cutting(); // the Torch's nozzle jet burns in your hands
          run.cutNoiseT -= dt;
          if (run.cutNoiseT <= 0) { // the torch is a sound like any other (All sounds attract [FIXED])
            onNoise('torch', CONFIG.noise.torch, { x: d.def.x, z: d.def.z, spaces: [d.def.a, d.def.b] });
            player.noise = Math.max(player.noise, CONFIG.noise.torch);
            run.cutNoiseT = CONFIG.noise.streamNoiseEvery;
          }
          if (run.cut >= C.cutTime) {
            tw.mag -= C.cutCost;
            DoorRules.cut(d.state, Doors.sideOf(d, sp ? sp.id : null));
            run.cut = 0; run.cutDoor = null;
            Sfx.doorUnlock(1); UI.toast('LOCK CUT: DOOR STAYS OPEN');
          }
        } else {
          run.cut = 0; run.cutNoiseT = 0;
          if (a.interact && !fits) Sfx.deny();
        }
        hold = run.keyDoor === d.def.id ? run.keyT / C.keyTime : run.cut / C.cutTime;
        var typeName = d.state.type === 'locked' ? 'Locked' : d.state.type === 'disabled' ? 'Disabled' : 'Blocked';
        prompt = run.keyDoor === d.def.id ? 'Unlocking...'
          : fits ? '[' + key + '] Unlock with the ' + keyLabel(keyIt)
          : torch ? (!fuelOk ? (tw.reloading > 0 ? 'Reloading...' : typeName + ': the Torch needs Fuel (reload)')
            : hold > 0 ? 'Cutting the lock...' : 'Hold [' + holdKey + '] to cut the lock')
          // R1247 (Laurent 2026-11-22): shorter; a wrong key in hand reads the same as no key
          : need === 'key' ? 'Locked'
          : need === 'torch' ? 'Use Cutting Torch to open'
          : 'Locked (use Cutting Torch to open)';
      } else if (isTorch(Weapons.current()) && !held && Doors.canDisable(d) && torchFuelOk(CONFIG.doors.disable.cost)) {
        // 2026-11-20 (Laurent): the Cutting Torch on a closed ordinary door Disables it, with the same cut as a Disabled
        // door. A tap of F / X (let go within disable.tapMax) still opens the door; held longer, the cut runs for
        // disable.time, then the door is Disabled (broken-circuit mark) and needs the Torch to open
        run.hold = 0;
        var DS = CONFIG.doors.disable, dtw = Weapons.state();
        if (run.cutDoor !== d.def.id) { run.cut = 0; run.cutDoor = d.def.id; run.disT = -1; }
        if (a.interact) run.disT = 0; // the press: a tap opens, a hold cuts
        if (run.disT >= 0 && a.interactHeld) {
          run.disT += dt;
          if (run.disT > DS.tapMax) {
            run.cut += dt;
            Sfx.shot(Weapons.current() === 'welder' ? 'welder' : 'torch'); Sfx.torchCut();
            CutFX.at(d, player.x, player.z, run.cut / DS.time);
            Weapons.cutting();
            run.cutNoiseT -= dt;
            if (run.cutNoiseT <= 0) {
              onNoise('torch', CONFIG.noise.torch, { x: d.def.x, z: d.def.z, spaces: [d.def.a, d.def.b] });
              player.noise = Math.max(player.noise, CONFIG.noise.torch);
              run.cutNoiseT = CONFIG.noise.streamNoiseEvery;
            }
            if (run.cut >= DS.time) {
              dtw.mag -= DS.cost;
              Doors.disable(d);
              run.cut = 0; run.cutDoor = null; run.disT = -1; run.disLetGo = true;
              Sfx.from({ x: d.def.x, z: d.def.z, spaces: [d.def.a, d.def.b] }).clunk(); UI.toast('DOOR DISABLED');
            }
          }
        } else {
          if (run.disT >= 0 && run.disT <= DS.tapMax) { // let go quickly: open it as usual
            var dres = DoorRules.interact(d.state, Doors.sideOf(d, sp ? sp.id : null));
            if (dres === 'open') { Sfx.doorUnlock(1); Playtest.door(); }
          }
          run.disT = -1; run.cut = 0; run.cutNoiseT = 0;
        }
        hold = run.cut / DS.time;
        prompt = hold > 0 ? 'Disabling the door...' : '[' + key + '] Open door, hold to disable it';
        run.disPrompt = true;
      } else {
        run.hold = 0;
        if (a.interact) {
          var res = DoorRules.interact(d.state, Doors.sideOf(d, sp ? sp.id : null));
          if (res === 'open') Sfx.doorUnlock(1);
          else if (res === 'stuck') Sfx.deny();
          if (res && res !== 'stuck') Playtest.door();
        }
        ds = d.state.state;
        prompt = d.state.cut ? (ds === 'open' ? 'Lock cut: stays open' : 'Opening...')
          : ds === 'closed' || ds === 'closing' ? '[' + key + '] Open door'
          : ds === 'opening' ? 'Opening...'
          : d.state.wantClose ? 'Closing...' : '[' + key + '] Close door';
      }
    } else if (!ct && !fl) { run.hold = 0; run.cut = 0; run.cutDoor = null; }
    if (player.seat) prompt = seatPrompt(key); // 2026-11-22: seated, F stands you up (seatStep)
    else if (!prompt && !invOpen) { var seatAt = seatTarget(); if (seatAt) { prompt = '[' + key + '] Sit'; if (a.interact) sitDown(seatAt, true); } }
    if (invOpen) prompt = '';
    // Round 25: what X does on the pad. 'hold' = a "Hold X" prompt (extract, cut a lock), 'tap' = a "[X]" prompt,
    // '' = nothing to use here (X reloads)
    padTarget = invOpen || !prompt ? '' : run.disPrompt || /^Hold |Extracting|Cutting|Prying|Disabling/.test(prompt) ? 'hold' : prompt.indexOf('[') >= 0 ? 'tap' : ''; // run.disPrompt: Torch on an ordinary door, X held from the press (a quick let-go opens it)
    run.disPrompt = false;
    if (d && d.def.exit) { run.cut = 0; run.cutDoor = null; }

    var wi = Weapons.hudInfo();
    syncArmour(); // the worn armour's item keeps its health (shown in the inventory)
    UI.hud({ bleed: player.bleed ? player.bleed.stacks : 0, bleedImmune: player.bleed ? player.bleed.immuneT : 0, /* 2026-11-28 Bleeds */ airlockSoon: run.time >= (CONFIG.extract.windowMinutes - CONFIG.extract.warnMinutes) * 60, time: run.time, extractLeft: Math.max(0, CONFIG.extract.windowMinutes * 60 - run.time), /* 2026-11-22: the watch's time left */ hp: player.hp, noise: player.noise, gait: player.gait, gaitT: player.gaitT, prompt: prompt, hold: hold, place: sp ? sp.label : '',
      weapon: wi.name, mag: wi.mag, magSize: wi.magSize, reserve: wi.reserve, unit: wi.unit, slots: wi.slots,
      charge: wi.charge, reload: wi.reload, hurt: Math.min(1, hurtFlash + biteFlash), hurtFire: fireFlash, hurtShock: shockFlash, god: god, melee: wi.melee, attack: wi.attack, gauge: wi.gauge,
      extra: player.extra, armour: player.armourHp, shield: player.shieldT, slowResist: player.slowResistT || 0, regen: player.regenEvery > 0, healing: player.heals.length > 0,
      use: player.using ? 1 - player.using.left / player.using.total : -1,
      stamina: Stamina.value(), staminaMax: Stamina.max(), staminaEmpty: Stamina.empty(), staminaBoost: Stamina.boostLeft(),
      quick: inv.quick, quickLabels: circle ? CONFIG.inventory.quick.labels.concat(CONFIG.circle.quick.labels) : null, quickHeld: held && held.quick >= 0 ? held.quick : -1 }); // 2026-11-28 (Laurent): the quick slots bottom right (ui.js quickHud)
  }

  // A Pirate's shot hits the player (damage already through Penetration vs Armour): hurt flash, the same camera kick as a bite, a hit sound
  // 2026-11-22: which screen tint a weapon's hit on you gives: its hurtTint (the Arc Pistol: 'shock'), a fuel weapon (Cutting Torch,
  // Furnace) 'fire', else 'hit' (red). hitTint adds k to that glow
  function tintOf(wd) { return wd && wd.hurtTint ? wd.hurtTint : wd && wd.family === 'fuel' ? 'fire' : 'hit'; }
  function hitTint(wd, k) { var t = tintOf(wd); if (t === 'shock') shockFlash = Math.min(1, shockFlash + k); else if (t === 'fire') fireFlash = Math.min(1, fireFlash + k); else hurtFlash = Math.min(1, hurtFlash + k); }
  function hurtByPirate(dmg, from, part, how, plate) { // how: 'melee' for a blow (always red)
    if (part === 'head') { if (playerHeadLevel(from) > 0) Sfx.helmetHit(1, true); else Sfx.fleshHead(1); } // 2026-11-21 (Laurent): a round on your helmet clanks (heard from inside it); on a bare head (or the bare part of it), the flesh headshot. God mode too
    if (god || dmg <= 0) return;
    if (circle && CircleRules.shielded(circle.m, 'you')) return; // R2104: the spawn shield
    if (circle && from && from.cb) { circle.killer = from.cb.id; circle.killerT = run.time; circle.killerHow = from.weaponId || null; } // The Circle: this bot gets the kill if you die of it
    blame(from && from.type ? 'pirate:' + (from.type === 'raider' && from.leader ? 'raiderLeader' : from.type) : 'pirate');
    var hp0 = player.hp, pwd = from && from.wd;
    if (how === 'melee') bleedHit(hp0, dmg, null, 'pirateMelee', from, 'melee'); // 2026-11-28 Bleeds: a blow 10% (2026-12-02; rolled after the damage below)
    if (HealthRules.damage(player, dmg, false, part === 'head' && CONFIG.armour.headshotsIgnore, plate) > 0) { run.damageTaken += dmg; var hwd = how === 'melee' ? null : from && from.wd, tinted = tintOf(hwd) !== 'hit'; hitTint(hwd, 0.5 + (tinted ? CONFIG.player.biteHit.flash : 0)); biteHit(from, tinted); Sfx.hitBody('gun'); if (BleedRules.fire(hwd)) bleedFireCure(); } // TODO sound: a player-hit-by-bullet cue // tinted: the hit flash's share goes to its colour, so it is as strong as the red
    if (how === 'melee') bleedRoll(hp0); else if (!(pwd && pwd.fireMode === 'stream')) { bleedHit(hp0, dmg, pwd, 'pirate', from, 'gun'); bleedRoll(hp0); } // a flame stream is a drain: never (R1924)
  }
  // ---- 2026-11-28 (Laurent): Bleeds (CONFIG.bleed, rules/bleed.js). An enemy hit that took health (R1925: not one the armour layer
  // soaked whole) rolls its chance; bleedHit notes the hit before the damage, bleedRoll rolls once health is known to have dropped.
  var bleedNext = null;
  function bleedHit(hp0, dmg, src, source, by, how) {
    if (god || !player.bleed || !CONFIG.bleed.on) { bleedNext = null; return; }
    bleedNext = { ch: BleedRules.chance(CONFIG.bleed, src, source), key: by || source, how: how, by: by };
  }
  function bleedRoll(hp0) {
    var n = bleedNext; bleedNext = null;
    if (!n || god || !player.bleed || !(player.hp < hp0 - 1e-6)) return false;
    var got = BleedRules.roll(player.bleed, CONFIG.bleed, n.ch, Math.random, n.key, run.time, n.by || null);
    if (got) run.bleedStacks = (run.bleedStacks || 0) + 1;
    return got;
  }
  // 2026-12-02 (Laurent): "Receiving fire damage actually heals all bleed stacks" (fire patches, flame streams and cones, Flame Grenades)
  function bleedFireCure() {
    if (!player.bleed || !CONFIG.bleed.fireCures || !player.bleed.stacks) return;
    run.bleedBurnt = (run.bleedBurnt || 0) + BleedRules.cure(player.bleed);
  }
  // The ticks: 1 HP a stack every 3 s, straight off health (armour skipped [CLAUDE]); no hurt slow unless CONFIG.bleed.hurtSlow
  // 2026-11-29 (Health, R1975): Bleed stacks wear off sooner (duration / bleedFadeMul, 2026-12-02), cached per stat set
  var bleedEased = { fx: null, base: null, cfg: null };
  function bleedCfg() {
    var fx = statFx(), B = CONFIG.bleed;
    if (!(fx.bleedFadeMul > 0) || fx.bleedFadeMul === 1) return B;
    if (bleedEased.fx !== fx || bleedEased.base !== B) { var o = {}; for (var q in B) o[q] = B[q]; o.duration = B.duration / fx.bleedFadeMul; bleedEased = { fx: fx, base: B, cfg: o }; }
    return bleedEased.cfg;
  }
  // 2026-11-29 (Health, R1975): meds and food heal more (a copy of the med with heal x healMul; a full heal stays full)
  function statHeal(m) {
    var k = statFx().healMul; if (!m || m.full || !(m.heal > 0) || !(k > 0) || k === 1) return m;
    var o = {}; for (var q in m) o[q] = m[q]; o.heal = m.heal * k; return o;
  }
  function bleedStep(dt) {
    var b = player.bleed; if (!b || state !== 'playing') return;
    var loss = BleedRules.step(b, bleedCfg(), dt);
    if (!(loss > 0) || god || player.hp <= 0) return;
    var hh = player.hurtHit; blame('bleed');
    if (HealthRules.damage(player, loss, false, true) > 0) { run.damageTaken += loss; run.bledHp = (run.bledHp || 0) + loss; hurtFlash = Math.min(1, hurtFlash + CONFIG.bleed.flash); }
    if (!CONFIG.bleed.hurtSlow) player.hurtHit = hh;
  }

  // 2026-11-16 (Laurent): a bite's damage (size, Penetration vs Armour; rules/podsize.js biteDamage) is split into chunks
  // that land with the hits of the bite sound this Astropod plays (its size band's variant), each sized by the hit's loudness
  // ---- Manglers (M3, 2026-11-22; rules/mangler.js) ----
  // Is this actor lit for a Mangler's eyes (R1273 C)? You: as for the Centipede countdown (own light on, or lamps, flares, light
  // sticks, a lit cigarette at your spot). A Pirate: the light at its spot (its own light level, as Pirates measure it).
  function manglerLit(a) {
    if (a === player) return centipedeLit();
    return (a.light || 0) - CONFIG.pirates.light.ambient >= CONFIG.centipedes.game.litMin;
  }
  // M4 (Laurent 2026-11-22): his recordings for the door bang, footfalls, screech and buzz (CONFIG.audio.sampleMangler). Returns false
  // while they decode (the synth takes play then). at: the Mangler (or the door, with the Mangler's size)
  function manglerRec(kind, at, range) {
    var S = CONFIG.audio.sampleMangler; if (!S || !S.on) return false;
    var P = S[kind], sz = at.size || 1, rate = P.rateBySize ? Math.pow(1 / Math.max(0.3, sz), P.rateBySize) : 1, o;
    if (kind === 'door') { var i = Math.floor(Math.random() * P.bangs.length); if (P.bangs.length > 1 && i === manglerRec.lastBang) i = (i + 1) % P.bangs.length; manglerRec.lastBang = i;
      o = { vol: P.vol, from: P.bangs[i][0], len: P.bangs[i][1], fade: P.fade, rate: 1, rateVar: P.rateVar, volVar: P.volVar }; }
    else if (kind === 'steps') { var pc = at.stepPiece || { from: 0, len: 0.4 }; o = { vol: P.vol, from: pc.from, len: Math.max(0.06, pc.len), fade: Math.min(P.fade, pc.len * 0.5), rate: rate, rateVar: P.rateVar, volVar: P.volVar }; }
    else if (kind === 'screech' || kind === 'blast') o = { vol: P.vol, from: 0, len: P.len / rate, fade: P.fade, rate: rate, rateVar: P.rateVar };
    else o = { vol: P.vol, from: Math.random() * P.fromMax, len: P.len, fadeIn: P.fadeIn, fade: P.fade, rate: rate, rateVar: P.rateVar, volVar: P.volVar, lp: P.lp };
    return Sfx.sampleAt(P.file, at, range, o);
  }
  function manglerDoorWants(id, why) {
    var d = Doors.byId(id); if (!d || d.def.elevator) return false;
    return MangleRules.wantsDoor(CONFIG.astropods.mangler.rules, d.state, why, Doors.isAirlock(d));
  }
  // A Mangler's hit on a closed door (R1238): damage stays on the door; at 0 it is cut open. Sparks and a clang (dents: not yet)
  function manglerDoorHit(id, dmg, pod) {
    var d = Doors.byId(id); if (!d) return null;
    var r = MangleRules.hitDoor(CONFIG.astropods.mangler.rules, d.state, dmg, Doors.isAirlock(d));
    if (!r) return null;
    var nx = pod.x - d.def.x, nz = pod.z - d.def.z, l = Math.hypot(nx, nz) || 1; nx /= l; nz /= l;
    if (typeof BulletFX !== 'undefined') BulletFX.impact({ x: d.def.x + nx * 0.15, y: 1.0 + Math.random() * 0.6, z: d.def.z + nz * 0.15, kind: 'metal', n: { x: nx, y: 0, z: nz }, d: { x: -nx, y: 0, z: -nz }, floor: 0 });
    // 2026-11-28 fix (Laurent: the Mangler opened the door with no bang): the bang is the door itself, so it comes from both of its rooms and is
    // never muffled as a sound behind a closed door (it was low-passed at 600 Hz and 9 dB down, lost under the buzz on your side)
    var bAt = { x: d.def.x, z: d.def.z, size: pod.size, spaces: [d.def.a, d.def.b].filter(Boolean) };
    if (!manglerRec('door', bAt, CONFIG.audio.mangler.doorRange)) Sfx.from(bAt, CONFIG.audio.mangler.doorRange).mDoorHit(1); // M4: Laurent's door bang, one per hit
    if (r === 'broken') { Doors.refresh && Doors.refresh(d); Playtest.flag('mangler broke door ' + id); }
    return r;
  }
  // Roaches, Leeches and Moths a Mangler may eat (R1234)
  function manglerPrey() {
    var E = CONFIG.astropods.mangler.rules.eat, out = [];
    Roaches.targets().forEach(function (t) { var r = t.roach, s0 = t.spheres[0]; out.push({ kind: 'roach', len: E.len.roach, water: null,
      x: function () { return r.x; }, z: function () { return r.z; }, y: function () { return r.y || 0; },
      alive: function () { return !(r.dying >= 0) && r.s.state !== 'dead'; }, kill: function () { return Roaches.hit(r, 9999, 'body', 'blast', null); } }); });
    Leeches.targets().forEach(function (t) { var l = t.leech, h = t.spheres[0]; out.push({ kind: 'leech', len: E.len.leech, water: 'shallow',
      x: function () { return l.model.userData.head.position.x; }, z: function () { return l.model.userData.head.position.z; }, y: function () { return l.model.userData.head.position.y; },
      alive: function () { return l.s.state !== 'dead'; }, kill: function () { var k = Leeches.hit(l, 9999, 'body', 'blast', null); return k !== false; } }); });
    Moths.list().forEach(function (m) { if (m.s.state === 'dead' || m.s.state === 'eaten') return; out.push({ kind: 'moth', len: E.len.moth, water: null,
      x: function () { return m.model.position.x; }, z: function () { return m.model.position.z; }, y: function () { return m.model.position.y; },
      alive: function () { return Moths.list().indexOf(m) >= 0; }, kill: function () { return Moths.kill(m, 'eaten'); } }); });
    return out;
  }
  // The death blast (R1233): 15 at the centre to 3 at 3 m (halved 2026-11-28), to everything that is not an Astropod, with a clear line; no chain
  function manglerBlast(pod) {
    var C = CONFIG.astropods.mangler.rules, o = { x: pod.x, y: (pod.y || 0) + 0.6 * pod.body, z: pod.z };
    var src = { family: 'blast', penetration: 1, at: o, mangler: true }; // [CLAUDE] Penetration 1, like its bite
    function near(sp) { var best = Infinity; (sp || []).forEach(function (s) { var d = Math.max(0, Math.hypot(s.x - o.x, s.y - o.y, s.z - o.z) - (s.r || 0)); if (d < best && losClear(o.x, o.y, o.z, s.x, s.y, s.z)) best = d; }); return best; }
    Pirates.targets().concat(Centipedes.targets(), Roaches.targets(), EggClusters.targets(), Larvae.targets()).forEach(function (t) {
      var dmg = MangleRules.blastDamage(C, near(t.spheres)); if (dmg > 0) grenadeBlastHit(t, dmg, src);
    });
    Leeches.targets().forEach(function (t) { var dmg = MangleRules.blastDamage(C, near(t.spheres)); if (dmg > 0 && Leeches.hit(t.leech, dmg, 'body', 'blast', src)) kill('leech'); });
    Moths.list().slice().forEach(function (m) { var q = m.model.position, d = Math.hypot(q.x - o.x, q.y - o.y, q.z - o.z); if (MangleRules.blastDamage(C, d) > 0 && losClear(o.x, o.y, o.z, q.x, q.y, q.z) && Moths.kill(m, 'blast')) kill('moth'); });
    var pd = near([{ x: player.x, y: player.y + 1.0, z: player.z }, { x: player.x, y: Player.eyeHeight(player), z: player.z }]), pdmg = MangleRules.blastDamage(C, pd);
    if (pdmg > 0) grenadeHurtPlayer(pdmg, src, o);
    // 2026-11-28 (Laurent): "more obvious ... red blood goes everywhere": the burst (src/gore-burst.js), splats on what the blood reaches
    var gfy = LevelGraph.standAt ? LevelGraph.standAt(LEVEL, pod.x, pod.z) : (pod.y || 0), gcy = LevelGraph.ceilAt ? LevelGraph.ceilAt(LEVEL, pod.x, pod.z) : null;
    if (pod.surf === 'floor' && typeof pod.y === 'number') gfy = pod.y;
    GoreBurst.burst(o, pod.size, { floorY: gfy, ceilY: gcy == null ? gfy + 3 : gcy, cast: function (a, d, dist) {
      return CombatRules.cast(a, d, dist, sightBoxes(a.x, a.z, a.x + d.x * dist, a.z + d.z * dist, false, false), [], 0); } });
    var sp = LevelGraph.spaceAt(LEVEL, pod.x, pod.z);
    if (!manglerRec('blast', pod, CONFIG.audio.mangler.blastRange)) Sfx.from(pod, CONFIG.audio.mangler.blastRange).mBlast(1); // M4 (R1233): Laurent's explosion recording
    if (sp) onNoise('grenadeBlast', CONFIG.grenades.blastNoise, { x: pod.x, z: pod.z, spaces: [sp.id], lure: true });
    var dd = Math.hypot(player.x - pod.x, player.z - pod.z); if (dd < 8) Weapons.shake('grenade', 0.6 * (1 - dd / 8));
    run.manglerBlasts = (run.manglerBlasts || 0) + 1;
  }
  function queueBite(pod, band) {
    var A = CONFIG.astropods, F = CONFIG.audio.foley.bite, v = F.variants[(F.picks && F.picks[band]) || F.pick];
    var MB = pod.mangler && A.mangler.rules.bite; // M3 (R1232): a Mangler's bite is a flat 10, Penetration 1
    var total = MB ? CombatRules.armoured(MB.damage, MB.penetration, armourLevel(), CONFIG.penetration.belowFactor)
      : PodSize.biteDamage(pod.size, A.contactDamagePerSec, A.bitePeriod, A.penetration, armourLevel(), CONFIG.penetration.belowFactor);
    PodSize.biteHits(v, A.biteChunks).forEach(function (h) { biteChunks.push({ t: h.at, dmg: total * h.share, pod: pod }); });
  }
  function landBites(dt) {
    if (!biteChunks.length) return;
    var due = biteChunks.filter(function (c) { c.t -= dt; return c.t <= 0; });
    biteChunks = biteChunks.filter(function (c) { return c.t > 0; });
    due.forEach(function (c) {
      if (god || c.pod.hp <= 0 || state !== 'playing') return; // a bite from an Astropod killed mid-bite doesn't land
      blame(c.pod.mangler ? 'mangler' : 'astropod'); var bh0 = player.hp; if (BleedRules.podCan(CONFIG.bleed, c.pod)) bleedHit(bh0, c.dmg, null, c.pod.mangler ? 'mangler' : 'astropod', c.pod, 'bite'); else bleedNext = null; // 2026-12-02 (Laurent): small Astropods never bleed you
      if (HealthRules.damage(player, c.dmg, true) > 0) { run.damageTaken += c.dmg; hurtFlash = Math.min(1, hurtFlash + CONFIG.astropods.biteChunks.flash); }
      bleedRoll(bh0); // 2026-11-28 Bleeds: each bite chunk that took health
    });
  }
  // Feedback Round 01 #5 (R324): each bite jolts the camera away from the Astropod and flashes the screen red.
  // A kick is a damped shake (pitch, yaw, roll and a small push), added on top of the player's view in render()
  // v1.67 debug: outline the tops you could grab from where you stand (green), within 10 m, refreshed 4 times a second
  function ledgeDebugStep(dt) {
    if (!ledgeOn) { if (ledgeLines) ledgeLines.visible = false; return; }
    ledgeT -= dt; if (ledgeT > 0) return; ledgeT = 0.25;
    var C = CONFIG.climb, base = player.onGround ? player.y : player.airBase, pts = [];
    solids.forEach(function (b) {
      if (b.active === false || typeof b.top !== 'number') return;
      var rise = b.top - base; if (rise < C.minRise || rise > C.maxLedge + 1e-6) return;
      var cx = Math.max(b.minX, Math.min(player.x, b.maxX)), cz = Math.max(b.minZ, Math.min(player.z, b.maxZ));
      if (Math.hypot(cx - player.x, cz - player.z) > 10) return;
      var y = b.top + 0.02, c = [[b.minX, b.minZ], [b.maxX, b.minZ], [b.maxX, b.maxZ], [b.minX, b.maxZ]];
      for (var i = 0; i < 4; i++) { var p = c[i], q = c[(i + 1) % 4]; pts.push(p[0], y, p[1], q[0], y, q[1]); }
    });
    if (ledgeLines) { scene.remove(ledgeLines); ledgeLines.geometry.dispose(); }
    var g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3));
    if (!ledgeLines) ledgeLines = new THREE.LineSegments(g, new THREE.LineBasicMaterial({ color: 0x6cff6c, depthTest: false, transparent: true }));
    else ledgeLines.geometry = g;
    ledgeLines.renderOrder = 999; ledgeLines.frustumCulled = false; ledgeLines.visible = true; scene.add(ledgeLines);
  }

  // v1.67 (R627): fall damage on landing. CONFIG.fall: none up to 3 m, 6 of 10 bars for 8 m; armour skipped [CLAUDE]
  function fallHurt(drop) {
    player.fallDrop = 0;
    var n = ClimbRules.fallDamage(drop, CONFIG.fall, CONFIG.hub.statsBase.hpMax, CONFIG.player.hpBars); // 2026-11-29: by the base health, so Health points make falls cost fewer bars
    if (fallDebug) UI.toast('FALL ' + drop.toFixed(1) + ' M: ' + (n * CONFIG.player.hpBars / CONFIG.player.maxHp).toFixed(1) + ' BARS' + (god ? ' (GOD MODE)' : ''));
    var F = CONFIG.fall, HB = CONFIG.audio.sampleBody; Sfx.fallImpact(0.6 + 0.4 * Math.min(1, (drop - F.safe) / (F.ref - F.safe)), !!HB && drop >= HB.heavyFrom); // F5: louder the higher the drop; the deep boom from 5 m
    if (n <= 0 || god) return;
    blame('fall'); if (HealthRules.damage(player, n, false, !CONFIG.fall.armour) > 0) { run.damageTaken += n; hurtFlash = Math.min(1, hurtFlash + 0.25 + 0.1 * n / (CONFIG.player.maxHp / CONFIG.player.hpBars)); Sfx.fallHurt(1); }
  }

  function biteHit(pod, noRed) { // noRed (2026-11-22): the shake without the red flash (a Flame Grenade tints orange instead)
    var B = CONFIG.player.biteHit;
    if (!noRed) biteFlash = Math.min(B.flashMax, biteFlash + B.flash);
    var dx = player.x - pod.x, dz = player.z - pod.z, d = Math.hypot(dx, dz) || 1;
    // where the bite comes from, in the player's view (forward = -z at yaw 0): side > 0 = from the right, front > 0 = from ahead
    var fx = -Math.sin(player.yaw), fz = -Math.cos(player.yaw), rx = Math.cos(player.yaw), rz = -Math.sin(player.yaw);
    var side = -(dx * rx + dz * rz) / d, front = -(dx * fx + dz * fz) / d;
    // 2026-11-29: Health shakes less (R1975), and Precision on top while aiming down sights (R1980)
    var fx = statFx(), vw = Weapons.view && Weapons.view(), aimK = vw && vw.userData ? Math.max(0, Math.min(1, vw.userData.aimFrac || 0)) : 0;
    var km = (fx.shakeMul == null ? 1 : fx.shakeMul) * (1 - aimK * (1 - (fx.aimFlinchMul == null ? 1 : fx.aimFlinchMul)));
    biteKicks.push({ t: 0, side: side, front: front, ax: dx / d, az: dz / d, sign: Math.random() < 0.5 ? -1 : 1, mul: km });
    if (biteKicks.length > B.maxKicks) biteKicks.shift();
  }
  function biteOffset() {
    var B = CONFIG.player.biteHit, o = { pitch: 0, yaw: 0, roll: 0, x: 0, z: 0 };
    biteKicks.forEach(function (k) {
      var env = Math.exp(-k.t * B.decay) * Math.cos(k.t * B.freq * 2 * Math.PI) * (k.mul == null ? 1 : k.mul);
      o.pitch += env * B.pitch * (k.front >= 0 ? 1 : -1);        // a bite from ahead snaps the head up, from behind down
      o.yaw += env * B.yaw * k.side;                             // the head turns away from a bite at the side
      o.roll += env * B.roll * (Math.abs(k.side) > 0.2 ? -Math.sign(k.side) : k.sign);
      o.x += env * B.push * k.ax; o.z += env * B.push * k.az;    // the eye is shoved away from the Astropod
    });
    return o;
  }

  // ---- 2026-11-18 (Laurent): lean left / right (CONFIG.player.lean; keyboard only, Input gives a.lean -1 / 0 / 1) ----
  // The eye slides sideways along the player's right and the view rolls. A ray from the upright eye toward the lean side
  // stops the eye wallGap short of a wall, door or glass, so it never pokes through. No lean in the inventory, while
  // climbing or sprinting.
  // Three rays, 0.1 m apart along the view: a slanted wall is stopped by a row of small boxes with notches up to 0.1 m deep
  // between them, and one ray alone can slip into a notch (Ring Station Floor 3: the eye was 0.08 m from the wall face)
  // 2026-11-19 (Laurent: "containers can be accessed from beyond walls"): a test for the interact code: can the hand reach
  // the point (x, y, z) from the eye with no wall, shut door or glass between? Optional second point (x2, y2, z2): either
  // one will do (a container pushed into a wall: its middle still counts). Walls only: furniture never blocks the reach.
  // Only the boxes near the player are gathered, once a frame, on the first call.
  function reachTest() {
    var boxes = null, ex = player.x, ey = Player.eyeHeight(player), ez = player.z;
    function gather() {
      var R = Math.max(CONFIG.player.interactRange, CONFIG.loot.dropReach) + 1.5, x0 = ex - R, x1 = ex + R, z0 = ez - R, z1 = ez + R;
      boxes = [];
      [shotBoxes, Doors.shotBoxes(), Glass.shotBoxes()].forEach(function (list, k) {
        for (var i = 0; i < list.length; i++) {
          var q = list[i]; if (k === 0 && q.mat !== 'wall') continue;
          if (q.maxX >= x0 && q.minX <= x1 && q.maxZ >= z0 && q.minZ <= z1) boxes.push(q);
        }
      });
    }
    function one(x, y, z) {
      var dx = x - ex, dy = y - ey, dz = z - ez, dist = Math.sqrt(dx * dx + dy * dy + dz * dz);
      if (dist < 0.05) return true;
      return CombatRules.cast({ x: ex, y: ey, z: ez }, { x: dx / dist, y: dy / dist, z: dz / dist }, dist, boxes, [], 0).dist >= dist - 0.05;
    }
    return function (x, y, z, x2, y2, z2) {
      if (!boxes) gather();
      return one(x, y, z) || (x2 !== undefined && one(x2, y2, z2));
    };
  }

  function leanRoom(side) {
    var LN = CONFIG.player.lean, rx = Math.cos(player.yaw) * side, rz = -Math.sin(player.yaw) * side, reach = LN.dist + LN.wallGap;
    var fx = -Math.sin(player.yaw), fz = -Math.cos(player.yaw), ey = Player.eyeHeight(player), d = reach;
    var R = reach + (LN.rayStep || 0.1) + 0.05, x0 = player.x - R, x1 = player.x + R, z0 = player.z - R, z1 = player.z + R, boxes = [];
    [shotBoxes, Doors.shotBoxes(), Glass.shotBoxes()].forEach(function (list) { // only the boxes within reach (a map has thousands)
      for (var b = 0; b < list.length; b++) { var q = list[b]; if (q.maxX >= x0 && q.minX <= x1 && q.maxZ >= z0 && q.minZ <= z1) boxes.push(q); }
    });
    for (var i = -1; i <= 1; i++) {
      var o = i * (LN.rayStep || 0.1);
      d = Math.min(d, CombatRules.cast({ x: player.x + fx * o, y: ey, z: player.z + fz * o }, { x: rx, y: 0, z: rz }, reach, boxes, [], 0).dist);
    }
    return Math.max(0, Math.min(1, (d - LN.wallGap) / LN.dist));
  }
  // Sitting on seats (2026-11-22, Laurent, R1289 to R1295; CONFIG.seats, rules/seat.js, Player seatedStep). F at an upright
  // seat sits you down; seated you only look (all round on swivel seats), everything in your hands still works (R1291).
  function seatTarget() {
    if (!CONFIG.seats || !CONFIG.seats.on || typeof SeatRules === 'undefined' || player.seat || player.climbing || player.pull || !player.onGround) return null;
    var e = eyePos(), cp = Math.cos(player.pitch), ray = { x: e.x, y: e.y, z: e.z, dx: -Math.sin(player.yaw) * cp, dy: Math.sin(player.pitch), dz: -Math.cos(player.yaw) * cp };
    var s = SeatRules.target(CONFIG.seats, seatProps(), player.x, player.z, player.y, player.yaw, ray);
    // 2026-11-28 (Laurent): the seat is offered only after you have looked right at it CONFIG.seats.lookHold s (a break restarts it)
    var now = performance.now() / 1000; if (now - seatLook.last > 0.2) seatLook.prop = null; seatLook.last = now;
    return SeatRules.held(CONFIG.seats, seatLook, s, now) ? s : null;
  }
  var seatLook = { prop: null, since: 0, last: 0 }; // the seat you are looking at and since when (SeatRules.held)
  // 2026-11-24 performance: only the props that are seats (SeatRules.kind), in map order, kept until the props or the seat kinds change
  var seatCache = { props: null, n: -1, kinds: null, list: null };
  function seatProps() {
    var C = CONFIG.seats, P = LEVEL.props || [], c = seatCache;
    if (c.props !== P || c.n !== P.length || c.kinds !== C.kinds) seatCache = c = { props: P, n: P.length, kinds: C.kinds, list: P.filter(function (p) { return SeatRules.kind(C, p.type); }) };
    return c.list;
  }
  function sitDown(spot, raid) {
    var S = CONFIG.seats;
    player.seat = Object.assign(spot, { phase: 'down', t: 0, out: { x: player.x, z: player.z }, yawFrom: player.yaw, lastYaw: player.yaw, moveT: 0,
      spotted: raid && Pirates.spotting ? Pirates.spotting() : false });
    Input.clearLean();
    Sfx.seatSit(1);
    if (spot.kind.swivel) Sfx.seatSqueak(1); // R1292: the swivel seats squeak when you sit
    if (raid) onNoise('seat', spot.kind.swivel ? S.noise.squeak : S.noise.sit);
  }
  function standUp(raid) {
    var st = player.seat; if (!st || st.phase === 'up') return;
    st.phase = 'up'; st.t = 0;
    Sfx.seatSit(0.9);
    if (raid) onNoise('seat', CONFIG.seats.noise.sit);
  }
  // Before Player.update: stands you up when asked (F, Space, a move key held) or made to (R1293: hurt, a Pirate spotting you,
  // an Astropod touching you), creaks a swivel seat as you turn, and keeps your feet still
  function seatStep(a, dt, raid) {
    var S = CONFIG.seats, st = player.seat;
    if (!st) return;
    if (st.phase !== 'up') {
      var spotted = raid && Pirates.spotting ? Pirates.spotting() : false;
      var forced = raid && (player.hurtHit || (spotted && !st.spotted) || (Astropods.touching && Astropods.touching(player, S.touchR)));
      st.spotted = spotted;
      if (SeatRules.standWanted(S, st, a, dt) || forced || player.hp <= 0) standUp(raid);
      else if (st.phase === 'sit') {
        var v = SeatRules.creak(S, st, SeatRules.wrap(player.yaw - st.lastYaw), dt);
        if (v > 0) { Sfx.seatTurn(v); if (raid) onNoise('seat', S.noise.turn * v); }
      }
    }
    st.lastYaw = player.yaw;
    a.moveX = 0; a.moveZ = 0; a.sprint = false; a.jump = false; a.crouch = false; a.lean = 0; a.interact = false; a.interactHeld = false;
  }
  // 2026-11-22 (R1300 to R1303): your legs, seen only while seated; built once per look and seat height, on the seat, turned to
  // its front (swivel seats: with you). CONFIG.playerLegs, models/player-legs.js
  var legsObj = null, legsKey = '';
  // 2026-11-27 (Laurent: "add the legs to the character even when not sitting down, particularly for the leech interaction"):
  // standing legs (CONFIG.playerLegs.stand, PlayerLegs.buildStanding). The feet are planted while they carry you: the stride's phase
  // runs on the distance you really moved (turning on the spot shuffles them), each foot is solved onto its spot (PlayerLegs.solve),
  // and the hips drop when a foot would not reach. A leg a Leech holds barely steps. Hidden while seated, swimming, climbing or dead.
  var standObj = null, standKey = '', gaitL = { ph: 0, amp: 0, S: 0.3, dir: { f: 1, s: 0 }, x: null, z: null, yaw: 0, t: 0, H: null, c: 0 };
  function legsStand(hide) {
    var L = CONFIG.playerLegs, D = L && L.stand, now = performance.now() / 1000, dt = gaitL.t ? Math.min(0.1, now - gaitL.t) : 0;
    gaitL.t = now;
    var show = !hide && !!(D && D.on && L.on && scene && typeof PlayerLegs !== 'undefined' && PlayerLegs.buildStanding) && !player.seat &&
      !player.swimming && (!(player.climbing || player.pull) || climbLegsOn()) && player.hp > 0 && (state === 'playing' || state === 'walk' || state === 'hub');
    if (!show) { if (standObj) standObj.visible = false; gaitL.x = null; return; }
    var key = PlayerLegs.lookOf(L.look);
    if (!standObj || standKey !== key) { if (standObj) scene.remove(standObj); standObj = PlayerLegs.buildStanding(L.look); standKey = key; scene.add(standObj); }
    var d = standObj.userData.dims, P = standObj.userData.parts, fx = -Math.sin(player.yaw), fz = -Math.cos(player.yaw), rx = Math.cos(player.yaw), rz = -Math.sin(player.yaw);
    // how far you moved this frame, and which way (in your own frame: forward, right)
    var mx = gaitL.x == null ? 0 : player.x - gaitL.x, mz = gaitL.z == null ? 0 : player.z - gaitL.z, moved = Math.hypot(mx, mz);
    if (moved > 1) { moved = 0; mx = mz = 0; } // a teleport or a floor crossing
    var dyaw = gaitL.x == null ? 0 : Math.atan2(Math.sin(player.yaw - gaitL.yaw), Math.cos(player.yaw - gaitL.yaw));
    gaitL.x = player.x; gaitL.z = player.z; gaitL.yaw = player.yaw;
    var ground = !!player.onGround, step = ground ? moved + Math.abs(dyaw) * D.turn : 0, v = dt > 0 ? moved / dt : 0;
    if (moved > 1e-4) { var f0 = (mx * fx + mz * fz) / moved, s0 = (mx * rx + mz * rz) / moved; gaitL.dir.f += (f0 - gaitL.dir.f) * Math.min(1, dt * 12); gaitL.dir.s += (s0 - gaitL.dir.s) * Math.min(1, dt * 12); }
    else if (step > 1e-4) { gaitL.dir.f += (1 - gaitL.dir.f) * Math.min(1, dt * 6); gaitL.dir.s *= Math.max(0, 1 - dt * 6); } // turning: shuffle forward and back
    var want = ground && step / Math.max(dt, 1e-3) > 0.15 ? 1 : 0;
    gaitL.amp += (want - gaitL.amp) * Math.min(1, dt * D.blend);
    gaitL.S += (Math.min(D.stride.max, D.stride.min + D.stride.perMs * v) - gaitL.S) * Math.min(1, dt * 4);
    gaitL.ph = (gaitL.ph + Math.PI * step / (2 * gaitL.S)) % (Math.PI * 2);
    if (gaitL.amp < 0.02 && want === 0) gaitL.ph = 0; // settled: both feet down together
    var dn = Math.hypot(gaitL.dir.f, gaitL.dir.s) || 1, df = gaitL.dir.f / dn, ds = gaitL.dir.s / dn;
    gaitL.c += ((player.crouchAmt || 0) - gaitL.c) * Math.min(1, dt * 12);
    var held = {}; if (typeof Leeches !== 'undefined') Leeches.all().forEach(function (l) { if (l.s.prey === 'player' && (l.s.state === 'grab' || l.s.state === 'coiled')) held[l.s.leg] = true; });
    var feet = ['L', 'R'].map(function (n, i) {
      var ps = (gaitL.ph + (i ? Math.PI : 0)) % (Math.PI * 2), u, lift;
      if (ps < Math.PI) { u = gaitL.S * (1 - 2 * ps / Math.PI); lift = 0; }                                // planted, sliding back under you
      else { var t = (ps - Math.PI) / Math.PI, sm = t * t * (3 - 2 * t); u = gaitL.S * (2 * sm - 1); lift = D.lift * Math.sin(Math.PI * t); } // swinging forward
      var k = gaitL.amp * (held[n] ? D.leeched : 1);
      u *= k; lift *= k;
      if (!ground) { lift = D.air.lift; u = D.air.fwd * (i ? -1 : 1); }
      return { n: n, z: u * df, x: -u * ds, y: lift, toe: lift > 0 ? 0.25 * lift / D.lift : 0 }; // local +x is your left
    });
    if (climbLegsOn()) climbFeet(feet, D, fx, fz, rx, rz);
    var cb = (D.crouchBack || 0) * gaitL.c; // 2026-11-27: crouched, the hips sit further back (the torso leans over them); the feet stay put
    feet.forEach(function (f) { f.z += cb; });
    var H = d.H0 - gaitL.c * D.crouch, reach = d.L1 + d.L2 - 0.004;
    feet.forEach(function (f) { if (f.y === 0) { var hz = Math.hypot(f.z, f.x); H = Math.min(H, d.AY + Math.sqrt(Math.max(0, reach * reach - hz * hz))); } });
    gaitL.H = gaitL.H == null ? H : gaitL.H + (H - gaitL.H) * Math.min(1, dt * 20);
    P.pelvis.position.y = gaitL.H;
    feet.forEach(function (f) { PlayerLegs.solve({ hip: P['hip' + f.n], knee: P['knee' + f.n], ankle: P['ankle' + f.n] }, d, gaitL.H, f.x, f.y, f.z, f.toe); });
    // 2026-11-27 (Laurent: "make looking down show a torso, not floating waist"): the spine leans forward with the crouch, rolls
    // part way toward a lean, and stretches or shortens a little (TO.squash) so the top of the chest stays about TO.neck under the eye
    var TO = D.torso, sp = P.spine;
    if (sp && TO && TO.on && d.T) {
      var eye = eyePos(), ex = -((eye.x - player.x) * rx + (eye.z - player.z) * rz); // rig +x is your left
      var v = Math.max(0.05, eye.y - TO.neck - (player.y + gaitL.H + 0.02));
      var roll = Math.max(-TO.maxRoll, Math.min(TO.maxRoll, Math.atan2(ex, v) * TO.leanShare)), bend = TO.maxBend * gaitL.c;
      sp.rotation.set(bend, 0, -roll); sp.scale.y = Math.max(TO.squash[0], Math.min(TO.squash[1], v / (d.T * Math.cos(roll) * Math.cos(bend))));
    }
    standObj.position.set(player.x - fx * (D.back + cb), player.y, player.z - fz * (D.back + cb));
    standObj.rotation.y = player.yaw + Math.PI; standObj.visible = true;
  }
  // 2026-11-28 (Laurent: "When mantling, the legs shouldn't disappear from body"): the legs through a ledge grab's pull-up
  // (CONFIG.climb.view.legs). Rising, they hang under you and the lead (right) knee comes up toward the top; going over, the
  // lead foot plants on the top past the edge (held there in the world while you move over it) and the trailing leg swings up
  // and over after it; at the end both ease to their standing spots. A foot over the ledge's box never goes under its top.
  function climbLegsOn() { var V = CONFIG.climb && CONFIG.climb.view; return !!(V && V.on && V.legs && player.pull && player.pull.edge); }
  function climbFeet(feet, D, fx, fz, rx, rz) {
    var pull = player.pull, CC = CONFIG.climb, LG = CC.view.legs, e = pull.edge, B = e.box, top = pull.to.y;
    var u = Math.max(0, Math.min(1, pull.t / pull.time)), rp = CC.risePart;
    function sm(a, b) { var t = Math.max(0, Math.min(1, (u - a) / (b - a))); return t * t * (3 - 2 * t); }
    var back = D.back + (D.crouchBack || 0) * gaitL.c, bx = player.x - fx * back, bz = player.z - fz * back;
    function toLocal(wx, wz) { var dx = wx - bx, dz = wz - bz; return { z: dx * fx + dz * fz, x: -(dx * rx + dz * rz) }; } // rig +x is your left
    function onBox(f) { // the foot's world spot is over the ledge's top: keep it on the top
      if (!B) return;
      var wx = bx + fx * f.z - rx * f.x, wz = bz + fz * f.z - rz * f.x;
      if (wx > B.minX - 0.05 && wx < B.maxX + 0.05 && wz > B.minZ - 0.05 && wz < B.maxZ + 0.05) f.y = Math.max(f.y, top - player.y);
    }
    var settle = sm(LG.settle, 1);
    feet.forEach(function (f) {
      var x = 0, y = 0, z = 0;
      if (f.n === 'R') { // lead: knee up, then the foot onto the top
        var k = sm(LG.knee[0], LG.knee[1]), pl = sm(rp, rp + 0.12);
        y = LG.kneeUp[0] * k; z = LG.kneeUp[1] * k;
        if (pl > 0) {
          var q = toLocal(e.x + e.nx * LG.plant, e.z + e.nz * LG.plant), py = top - player.y;
          x = q.x * pl; y = y + (py - y) * pl; z = z + (q.z - z) * pl;
        }
      } else { // trailing: hangs, drags lower as you top out, then swings over
        var drop = sm(rp * 0.7, rp), sw = sm(LG.trail[0], LG.trail[1]);
        y = -LG.trailDrop * drop * (1 - sw) + LG.trailLift * Math.sin(Math.PI * sw); z = -0.05 * (1 - sw);
      }
      x *= 1 - settle; y *= 1 - settle; z *= 1 - settle;
      f.x = x; f.y = y; f.z = z; f.toe = y > 0.02 ? 0.25 : 0;
      onBox(f);
      if (f.n === 'R' && Math.abs(f.y) < 1e-3) f.y = 0; // planted: the hips may drop so it reaches
    });
  }
  // The head through the pull-up (CONFIG.climb.view.head): tips down to the hands as they land, rolls toward the lead knee,
  // comes back up as you top out, dips a little as you push over the edge
  function climbHead() {
    var V = CONFIG.climb && CONFIG.climb.view, pull = player.pull;
    if (!V || !V.on || !V.head || !pull || !pull.edge) return { pitch: 0, roll: 0 };
    var u = Math.max(0, Math.min(1, pull.t / pull.time)), rp = CONFIG.climb.risePart, K = V.legs.knee;
    function hump(a, b) { var t = Math.max(0, Math.min(1, (u - a) / (b - a))); return Math.sin(Math.PI * t); }
    function sm(a, b) { var t = Math.max(0, Math.min(1, (u - a) / (b - a))); return t * t * (3 - 2 * t); }
    var HD = V.head, look = sm(0, HD.lookIn) * (1 - sm(HD.lookOut[0], HD.lookOut[1]));
    return { pitch: -(pull.nod || 0) * look + HD.push * hump(rp, 1), roll: HD.roll * hump(K[0], Math.min(1, K[1] + 0.25)) }; // pull.nod: anim/climb-hands.js
  }
  function legsUpdate() {
    var L = CONFIG.playerLegs, st = player.seat, f = st ? Math.min(1, st.t / CONFIG.seats.blend) : 0;
    legsStand(!!(circle && circle.watch)); // BigScreen: no legs under the camera
    var show = !!(L && L.on && st && scene && typeof PlayerLegs !== 'undefined') && (st.phase === 'sit' || (st.phase === 'down' ? f >= L.showAt : f < L.showAt));
    if (!show) { if (legsObj) legsObj.visible = false; return; }
    var key = PlayerLegs.lookOf(L.look) + ':' + st.kind.seatH;
    if (!legsObj || legsKey !== key) { if (legsObj) scene.remove(legsObj); legsObj = PlayerLegs.build(L.look, st.kind.seatH); legsKey = key; scene.add(legsObj); }
    var th = (st.kind.swivel ? player.yaw : st.yaw) + Math.PI, dx = Math.sin(th), dz = Math.cos(th); // the legs reach along +z; the camera looks along (-sin yaw, -cos yaw)
    legsObj.position.set(st.x - dx * L.back, st.y - st.kind.seatH, st.z - dz * L.back);
    legsObj.rotation.y = th; legsObj.visible = true;
  }
  function seatPrompt(key) { return player.seat ? (player.seat.phase === 'up' ? '' : '[' + key + '] Stand up') : ''; }

  function leanStep(a, dt) {
    var LN = CONFIG.player.lean, want = a.lean || 0;
    if (invOpen) Input.clearLean();
    if (invOpen || player.climbing || player.pull || (LN.sprintCancels && player.sprinting)) want = 0;
    var rooms = {}; function room(sd) { return rooms[sd] === undefined ? (rooms[sd] = leanRoom(sd)) : rooms[sd]; } // each side cast once a frame
    if (want) want *= room(want > 0 ? 1 : -1);
    player.lean += (want - player.lean) * Math.min(1, dt * LN.speed);
    if (Math.abs(player.lean) < 1e-4) player.lean = 0;
    else { var cap = room(player.lean > 0 ? 1 : -1); if (Math.abs(player.lean) > cap) player.lean = cap * (player.lean > 0 ? 1 : -1); } // a wall that comes closer pushes the eye back at once
  }
  // Where the eye is now: upright eye plus the lean
  function eyePos() { return Player.headAt(player); }

  function render() {
    if (standObj && (state === 'dead' || state === 'closing' || state === 'menu')) standObj.visible = false; // 2026-11-27: no standing legs once dead or out of the run (a pause keeps them)
    var sink = state === 'dead' ? Math.min(1, deadT / 0.8) : 0, bo = biteOffset();
    var gk = state === 'playing' ? Weapons.viewShake() : { pitch: 0, yaw: 0, roll: 0, push: 0 }; // R371: the screen kick of each shot
    var bx = Math.sin(player.yaw) * gk.push, bz = Math.cos(player.yaw) * gk.push;            // shoved back along the view
    var ck = state === 'playing' || state === 'walk' ? Smoking.shake() : { pitch: 0, roll: 0 };                    // R427: the cough shakes the screen
    if (state === 'playing' || state === 'walk') { var cok = Cola.shake(), fok = Food.shake(); ck = { pitch: ck.pitch + cok.pitch + fok.pitch, roll: ck.roll + cok.roll + fok.roll }; } // 2026-11-21: the head tips back to drink
    var ep = eyePos(), lr = -(player.lean || 0) * CONFIG.player.lean.roll; // 2026-11-18: lean slides the eye and rolls the view
    camera.position.set(ep.x + bo.x + bx, ep.y - sink * 1.2, ep.z + bo.z + bz);
    underwaterView(ep); // 2026-11-27 Whipfins (R1696)
    var swv = player.swimView || { pitch: 0, roll: 0 }; // 2026-11-27: the stroke rocks the view
    var wv = player.whipView; if (wv) { swv = { pitch: swv.pitch + wv.pitch, roll: swv.roll + wv.roll }; camera.position.y += wv.y; } // 2026-11-27: the Whipfin's grab
    var chv = climbHead(); swv = { pitch: swv.pitch + chv.pitch, roll: swv.roll + chv.roll }; // 2026-11-28: the pull-up tips and rolls the view
    camera.rotation.set(player.pitch + bo.pitch + gk.pitch + ck.pitch + swv.pitch, player.yaw + (player.headYaw || 0) + bo.yaw + gk.yaw, sink * 0.6 + bo.roll + gk.roll + ck.roll + lr + swv.roll);
    var wc = circle && circle.watch && typeof BigScreen !== 'undefined' ? BigScreen.cam() : null; // BigScreen: the watching camera
    if (wc) { camera.position.set(wc.x, wc.y, wc.z); camera.rotation.set(wc.pitch, wc.yaw, 0); }
    shaftView(); // F3: in the pit under a hole the camera is on the lower floor; near a shaft the other floor is drawn through it
    // 2026-11-18: draw only as far as the fog reaches (CONFIG.look.viewPastFog); nothing past it can be seen
    var far = scene.fog ? scene.fog.far + ((CONFIG.look && CONFIG.look.viewPastFog) || 3) : 120;
    if (Math.abs(camera.far - far) > 0.05) { camera.far = far; camera.updateProjectionMatrix(); }
    if (shadowWarm && state === 'playing') { shadowWarm = false; warmInfo.shadows = Look.warmShadowNow(); } // 2026-11-24: the run's first frame (look.js warmShadowNow)
    // room culling C2: hide what stands only in rooms the walk does not reach, for this frame's drawing only
    if (cullOn && LEVEL.spaces && LEVEL.spaces.length) {
      var w0 = performance.now(); lastWalk = walkNow(); lastWalk.ms = performance.now() - w0;
      Cull.apply(scene, floorGroups, lastWalk);
    } else lastWalk = null;
    // 2026-11-24 performance: every object's place worked out once for all of this frame's passes, skipping hidden still things (cull.js)
    Cull.updateWorld(scene, floorGroups, CONFIG.weaponModels && CONFIG.weaponModels.layer); scene.matrixWorldAutoUpdate = false;
    try { Look.render(); } finally { scene.matrixWorldAutoUpdate = true; Cull.restore(); }
  }

  // One frame of real input: tell Input what is on screen, then read it (Round 24 pad layout)
  function padFrame(dt) {
    Input.setContext({ menu: invOpen || (state !== 'playing' && state !== 'walk'), target: padTarget }); // 2026-11-23: the walkable HUB plays like a raid on the pad (look, jump, X, Fire, View, D-pad)
    var a = Input.poll(dt); tick(dt, a);
    // BigScreen: the match at 2x or 4x runs more steps a frame, with no input
    var reps = circle && circle.watch && state === 'playing' && typeof BigScreen !== 'undefined' ? BigScreen.speed() : 1;
    for (var k = 1; k < reps && circle && state === 'playing'; k++) tick(dt, quietActs(a));
  }
  function quietActs(a) { var q = {}; for (var k in a) { var v = a[k]; q[k] = typeof v === 'boolean' ? false : typeof v === 'number' ? (k === 'slot' ? -1 : 0) : v && typeof v === 'object' ? {} : v; } return q; }
  // BigScreen (2026-11-30): while watching, every action of yours is dropped but the pause and the debug panel, and the bodiless you
  // is put where the camera is (for the lamps, the sound you hear, the room culling); nothing can see, hear or hurt it (circleCtx)
  function watchInput(a) {
    for (var k in a) { if (k === 'pause' || k === 'escape' || k === 'debug' || k === 'ui') continue; var v = a[k]; if (typeof v === 'boolean') a[k] = false; else if (typeof v === 'number') a[k] = k === 'slot' ? -1 : 0; }
    var g = typeof BigScreen !== 'undefined' ? BigScreen.anchor() : null; if (!g) return;
    player.x = g.x; player.z = g.z; if (g.y != null) player.y = g.y; player.yaw = g.yaw || 0; player.vy = 0;
  }

  // An error in one frame must never stop the game loop (that froze the clock and the inventory): show it, keep going
  var errShown = {};
  function showError(e) {
    var msg = (e && e.message) || String(e), where = e && e.stack ? (e.stack.split('\n')[1] || '').trim() : '';
    if (errShown[msg]) return; errShown[msg] = 1;
    console.error(e);
    var el = document.getElementById('errBar');
    if (!el) { el = document.createElement('div'); el.id = 'errBar'; document.body.appendChild(el); }
    el.textContent = 'ERROR (the game kept running; please copy this into your feedback): ' + msg + ' ' + where;
    el.style.display = 'block';
  }

  // 2026-11-24 performance part 5: the frame-time readout (debug panel, Drawing; ?frametimes=1; DTO.frameTimes(on)). Over the last
  // second: frames a second, the median and worst time between frames, and the script's own time per frame split into game logic,
  // the room cull (Cull.apply + updateWorld) and drawing (render() without the cull: three.js on the CPU side). The graphics card's own
  // time is not seen from here: a frame much longer than logic + cull + drawing is waiting on the card (or on the machine).
  var ft = { on: /[?&]frametimes=1\b/.test(location.search), el: null, n: 0, gap: [], logic: [], cull: [], draw: [], next: 0, last: null };
  function frameTimesShow(now) {
    if (!ft.el) { ft.el = document.createElement('div'); ft.el.id = 'frameTimes';
      ft.el.style.cssText = 'position:fixed;left:8px;top:8px;z-index:9999;pointer-events:none;font:11px/1.35 monospace;color:#cfe;background:rgba(0,0,0,0.6);padding:4px 7px;white-space:pre';
      document.body.appendChild(ft.el); }
    ft.el.style.display = ft.on ? '' : 'none';
    if (!ft.on || now < ft.next) return;
    ft.next = now + 500;
    function med(a) { var b = a.slice().sort(function (x, y) { return x - y; }); return b.length ? b[b.length >> 1] : 0; }
    function avg(a) { var t = 0; for (var i = 0; i < a.length; i++) t += a[i]; return a.length ? t / a.length : 0; }
    var g = ft.gap, tot = 0; for (var i = 0; i < g.length; i++) tot += g[i];
    ft.last = { fps: tot ? 1000 * g.length / tot : 0, median: med(g), worst: g.length ? Math.max.apply(null, g) : 0, logic: avg(ft.logic), cull: avg(ft.cull), draw: avg(ft.draw) };
    var L = ft.last, f = function (v) { return (v < 10 ? ' ' : '') + v.toFixed(1); };
    ft.el.textContent = 'fps    ' + L.fps.toFixed(0) + '\nframe  ' + f(L.median) + ' ms median, ' + L.worst.toFixed(0) + ' worst\nlogic  ' + f(L.logic) + ' ms\ncull   ' + f(L.cull) + ' ms\ndraw   ' + f(L.draw) + ' ms';
  }
  function frameTimesAdd(gap, logic, cull, draw) {
    var keep = 1000, a = [ft.gap, ft.logic, ft.cull, ft.draw], v = [gap, logic, cull, draw];
    for (var i = 0; i < 4; i++) a[i].push(v[i]);
    var tot = 0; for (i = ft.gap.length - 1; i >= 0 && tot < keep; i--) tot += ft.gap[i];
    if (i >= 0) for (var k = 0; k < 4; k++) a[k].splice(0, i + 1); // the frames of the last second only
  }
  function frame(now) {
    requestAnimationFrame(frame);
    try { frameBody(now); } catch (e) { showError(e); }
  }
  function frameBody(now) {
    var gap = now - last, tf0 = ft.on ? performance.now() : 0;
    var dt = Math.min(0.05, (now - last) / 1000); last = now;
    fpsAcc += dt; fpsN++;
    if (fpsAcc > 0.5) { fps = fpsN / fpsAcc; fpsAcc = 0; fpsN = 0; }
    padFrame(dt);
    if (state === 'menu' && !LEVEL.hub) player.yaw += dt * 0.05; // slow drift behind the menu (not in the walkable HUB: you come back facing the same way)
    Look.update(dt, shaftCam ? shaftCam.x : player.x, shaftCam ? shaftCam.z : player.z, lampNear); // F3: the other floor's lamps through the hole
    if (typeof PropLook !== 'undefined' && PropLook.tick) PropLook.tick(now / 1000); // R751: blinking lights on set pieces (the radio transmitter)
    Sfx.lighterFlame(state === 'playing' && Smoking.flameLit()); // 2026-11-16: the flame loop while the lighter burns (silent when paused)
    gargantuanFrame(now / 1000); // 2026-11-27: the Gargantuan Larva breathes; its sound on its floor
    if (Sfx.fires) Sfx.fires(state === 'playing' ? Weapons.fireZones() : []); // 2026-11-26: fire patches burn with Laurent's recording (CONFIG.audio.sampleFire; silent when paused)
    var tf1 = ft.on ? performance.now() : 0;
    render();
    if (ft.on) { var tf2 = performance.now(), cs = Cull.stats(), cu = (lastWalk && !lastWalk.all ? cs.ms + (lastWalk.ms || 0) : 0) + Cull.updateStats().ms; frameTimesAdd(gap, tf1 - tf0, cu, tf2 - tf1 - cu); }
    if (ft.on || ft.el) frameTimesShow(now);
    if (debugOpen) {
      var sp = LevelGraph.spaceAt(LEVEL, player.x, player.z);
      UI.debugInfo('fps   ' + fps.toFixed(0) + '\npos   ' + player.x.toFixed(1) + ', ' + player.z.toFixed(1) +
        '\nspace ' + (sp ? sp.id : '-') + '\nstate ' + state +
        '\npods  ' + Astropods.all().map(function (p) { return (p.waiting ? 'D' : p.mode[0]) + Math.round(p.hp); }).join(' ') +
        '\n' + (state === 'playing' || state === 'paused' ? Pirates.info(run.time) : '') +
        '\n' + (state === 'playing' || state === 'paused' ? Centipedes.info() : '') +
        (state === 'playing' || state === 'paused' ? '\n' + Leeches.info() + (Whipfins.info() ? '\n' + Whipfins.info() : '') + (Stalkers.info() ? '\n' + Stalkers.info() : '') : '') +
        (state === 'playing' || state === 'paused' ? '\n' + EggClusters.info() : '') +
        '\n' + (state === 'playing' || state === 'paused' ? Moths.info() : '') +
        '\n' + (state === 'playing' || state === 'paused' ? Roaches.info() + '\n' + Larvae.info() : '') +
        '\n' + (state === 'playing' || state === 'paused' ? Spawner.info(run.time) : '') +
        '\n' + (state === 'playing' || state === 'paused' ? Director.info() : ''));
    }
  }

  // Hooks for automated checks (and handy in the browser console)
  if (/[?&]flaretest/.test(location.search)) { var flareTestT = setInterval(function () { if (state === 'playing' && window.DTO) { clearInterval(flareTestT); window.DTO.flareTest(); } }, 500); } // 2026-11-22: ?flaretest sets the flare test up when the run starts
  window.DTO = {
    // 2026-11-28 Bleeds: info(), add(n) stacks on you, pirates(n) stacks on every living Pirate, fx() the squirt counts
    bleed: {
      info: function () { var b = player.bleed || {}; return { stacks: b.stacks, tickT: +(b.tickT || 0).toFixed(2), left: +(b.left || 0).toFixed(1), immuneT: +(b.immuneT || 0).toFixed(1), hp: +player.hp.toFixed(2), rolled: run.bleedStacks || 0, bled: run.bledHp || 0, patched: run.bleedPatched || 0, burnt: run.bleedBurnt || 0, kills: Object.assign({}, run.killsBy) }; },
      add: function (n) { if (player.bleed) BleedRules.add(player.bleed, CONFIG.bleed, n == null ? 1 : n); return this.info(); },
      pirates: function (n) { var out = []; Pirates.targets().forEach(function (t) { var p = t.pirate; if (p && p.bleed && p.hp > 0) { BleedRules.add(p.bleed, CONFIG.bleed, n == null ? 1 : n, player); out.push({ id: p.id, stacks: p.bleed.stacks, hp: +p.hp.toFixed(1) }); } }); return out; },
      pirateInfo: function () { return Pirates.targets().map(function (t) { var p = t.pirate; return p && p.bleed ? { id: p.id, type: p.type, stacks: p.bleed.stacks, hp: +p.hp.toFixed(1) } : null; }).filter(Boolean); },
      fx: function () { return BleedFx.stats(); }
    },
    // 2026-11-28 the Shooting Range: info(), force(true | false | null) (open it or shut it on this page, null = the save decides; re-enters the ship)
    range: { info: function () { var r = HubWalk.range && HubWalk.range(); return r ? { open: r.open, inside: rangeIn, holes: r.holes, holstered: Weapons.holstered(), low: Weapons.lowReady(), mags: Weapons.slotsInfo().map(function (o) { return o.id + ':' + o.mag; }).join(), door: Doors.byId(r.door.id) && Doors.byId(r.door.id).state.state } : null; },
      force: function (on) { HubWalk.rangeForce(on); if (state === 'walk') startWalk(true); return this.info(); } },
    prologue: { stage: function () { return Onboarding.stage(); }, step: function (id) { return Onboarding.step(id); }, press: function () { Onboarding.press(); }, blocking: function () { return Onboarding.blocking(); } }, // 2026-11-27 onboarding
    // 2026-11-26 storage noise: bag.wear(id) puts that Storage item in the BAG slot (null = none), bag.step(kind) makes one step of
    // that kind ('walkStep' | 'sprintStep' | 'crouchStep') and returns how far it was heard (m)
    bag: {
      wear: function (id) { inv.worn = id ? LootRules.pickItem(CONFIG.loot, 'storage:' + id) : null; return inv.worn && inv.worn.item; },
      step: function (kind) { player.noise = 0; onNoise(kind, kind === 'sprintStep' ? CONFIG.noise.sprint : kind === 'walkStep' ? CONFIG.noise.walk : CONFIG.noise.crouchWalk); return +player.noise.toFixed(2); }
    },
    // HUB H2 (2026-11-20): DTO.save() = the save this tab plays (null in a Test run with no slot)
    save: function () { return Save.current(); }, hub: function () { return Hub; },
    // 2026-11-20 World flags (world-flags-plan.md W2): DTO.flags() = what is on and what this load did; DTO.setFlag(id, on) for the next load
    flags: function () { return { on: WorldFlags.list(), fromAddress: WorldFlags.fromAddress(), load: MapLoader.flags() }; },
    setFlag: function (id, on) { WorldFlags.set(id, on !== false); return WorldFlags.list(); },
    // room culling C2 (2026-11-19): the Three.js objects, for checks in the browser pane (debug only)
    three: function () { return { scene: scene, camera: camera, renderer: renderer, floors: floorGroups }; },
    // 2026-11-18: lean() -> { lean, eye, upright, roll } (eye = where the camera stands now, upright = with no lean)
    // 2026-11-27 (Depot swimming): where you are in the water; place(x, z, y) puts you there (y: feet; default the landing's 0)
    swim: function () { var w = player.water, e = eyePos(); return { swimming: !!player.swimming, water: w ? w.space : null, surface: w ? w.depth : null, y: +player.y.toFixed(3), eye: +e.y.toFixed(3),
      x: +player.x.toFixed(2), z: +player.z.toFixed(2), style: player.swim ? player.swim.style : null, phase: player.swim ? +player.swim.phase.toFixed(2) : null, pull: !!(player.pull && player.pull.fromWater),
      holstered: Weapons.holstered(), hp: +player.hp.toFixed(1), anim: typeof SwimAnim !== 'undefined' ? SwimAnim.state() : null }; },
    swimPlace: function (x, z, y, yaw) { player.x = x; player.z = z; player.y = y || 0; player.vy = 0; player.onGround = false; player.airBase = player.fallTop = player.y; if (yaw != null) player.yaw = yaw; return this.swim(); },
    lean: function () { var e = eyePos(); return { lean: +player.lean.toFixed(3), eye: { x: +e.x.toFixed(3), y: +e.y.toFixed(3), z: +e.z.toFixed(3) }, upright: { x: +player.x.toFixed(3), z: +player.z.toFixed(3) }, yaw: +player.yaw.toFixed(3), roll: +camera.rotation.z.toFixed(3) }; },
    // 2026-11-16 Smoking (R422 to R432): give(n) Cigarettes, hold() the first one, state() of the cigarette, stat() / setStat(v) the secret
    // stat (cigarettes' worth), lighter(on), truces() of the Pirates
    // ---- 2026-11-17 Grenades (R446 to R454): give(id, n), hold(id), held() -> { item, armed, fuse }, live(), explode(id, x, z),
    // floor(id | 'fuel', x, z) lays a grenade or a Fuel Cell on the floor (to shoot), targets()
    grenade: {
      give: function (id, n) { var it = LootRules.pickItem(CONFIG.loot, 'grenade:' + (id || 'nailGrenade')); it.count = n || 1; return InvRules.autoAdd(inv, it, CONFIG.loot.stackLimit); },
      hold: function (id) { var c = InvRules.allItems(inv).filter(function (x) { return GrenadeRules.kind(CONFIG.grenades, x) && (!id || x.item === id); })[0]; return c ? holdItem(c, 'inv') : false; },
      held: function () { return held && held.grenade ? { item: held.item.item, armed: held.grenade.armed, fuse: held.grenade.fuse, aiming: grenadeAim } : null; },
      live: function () { return Grenades.live(); },
      explode: function (id, x, z, y) { Grenades.explode(id, x, y != null ? y : LevelGraph.standAt(LEVEL, x, z), z); }, // y: default the floor there (2026-11-28)
      floor: function (id, x, z) { var it = id === 'fuel' ? LootRules.ammoItem(CONFIG.loot, 'fuel', CONFIG.loot.ammoFound.fuel) : LootRules.pickItem(CONFIG.loot, 'grenade:' + id); Loot.drop(it, x, z); return it.uid; },
      targets: function () { return Grenades.targets().map(function (t) { return t.id; }); }
    },
    // 2026-11-21 Epsis Cola: give(id, n) cans into the grid, hold(id) one in hand, state() of the can in hand, thrown() cans in the world
    cola: {
      give: function (id, n) { var ok = true; for (var k = 0; k < (n || 1); k++) ok = InvRules.autoAdd(inv, LootRules.pickItem(CONFIG.loot, 'valuable:' + (id || 'redEpsis')), CONFIG.loot.stackLimit) && ok; return ok; },
      hold: function (id) { var it = inv.items.filter(function (x) { return x.kind === 'loot' && x.item === (id || 'redEpsis'); })[0]; return it ? holdItem(it, 'inv') : false; },
      state: function () { var s = Cola.state(); return s ? { state: s.state, t: s.t, popped: s.popped, drunk: s.drunk, kind: s.kind } : null; },
      thrown: function () { return Cola.thrown().map(function (c) { return { x: c.g.position.x, y: c.g.position.y, z: c.g.position.z, rest: c.rest }; }); },
      heals: function () { return player.heals.map(function (h) { return { perSec: h.perSec, left: h.left }; }); },
      boost: function () { return Stamina.boostLeft(); }
    },
    // 2026-11-28 Food: give(id, n) into the grid, hold(id) one in hand, state() of the food in hand, thrown() bottles and tubes
    food: {
      give: function (id, n) { var ok = true; for (var k = 0; k < (n || 1); k++) ok = InvRules.autoAdd(inv, LootRules.pickItem(CONFIG.loot, 'valuable:' + (id || 'waterBottle')), CONFIG.loot.stackLimit) && ok; return ok; },
      hold: function (id) { var it = inv.items.filter(function (x) { return x.kind === 'loot' && x.item === (id || 'waterBottle'); })[0]; return it ? holdItem(it, 'inv') : false; },
      state: function () { var s = Food.state(); return s ? { state: s.state, t: s.t, popped: s.popped, drunk: s.drunk, kind: s.kind, style: s.style } : null; },
      thrown: function () { return Food.thrown().map(function (c) { return { x: c.g.position.x, y: c.g.position.y, z: c.g.position.z, rest: c.rest }; }); }
    },
    lightstick: { // 2026-11-22 test hooks: give(n) sticks, list() placed, count() carried, busy(), debugPlace(n) a row of n at your feet
      give: function (n) { var it = LootRules.pickItem(CONFIG.loot, 'upgrade:lightstick'); it.count = n || 20; return InvRules.autoAdd(inv, it, CONFIG.loot.stackLimit); },
      count: function () { return InvRules.allItems(inv).filter(function (o) { return o.item === 'lightstick'; }).reduce(function (s, o) { return s + (o.count || 0); }, 0); },
      list: function () { return LightSticks.list().map(function (s) { return { x: +s.x.toFixed(2), y: +s.y.toFixed(2), z: +s.z.toFixed(2), colour: s.colour }; }); },
      busy: function () { return LightSticks.busy(); }, flights: function () { return LightSticks.flights(); },
      row: function (n) { for (var i = 0; i < (n || 1); i++) LightSticks.place(player.x - Math.sin(player.yaw) * (1 + i * 0.5), player.y, player.z - Math.cos(player.yaw) * (1 + i * 0.5), null, run.time); return LightSticks.list().length; },
      points: function () { return LightSticks.points(); }
    },
    smoke: {
      give: function (n, id) { var it = LootRules.pickItem(CONFIG.loot, 'valuable:' + (id || CONFIG.smoking.item)); it.count = n || 1; return InvRules.autoAdd(inv, it, CONFIG.loot.stackLimit); },
      hold: function (id) { var c = InvRules.allItems(inv).filter(function (x) { return isCig(x) && (!id || x.item === id); })[0]; return c ? holdItem(c, 'inv') : false; },
      state: function () { var s = Smoking.state(); return s ? { state: s.state, lit: s.lit, drags: s.drags, paper: s.paper, dragT: s.dragT, kind: s.kind, tolerance: SmokeRules.tolerance(CONFIG.smoking, smoked(), s.kind) } : null; },
      stat: function () { return smoked(); }, setStat: function (v) { setSmoked(v); },
      lighter: function (on) { if (on !== undefined) setLighterOut(!!on); return lighterOut; },
      light: function () { return Smoking.detectLight(); },
      field: function () { return smokeNow; }, // 2026-11-20 the smoke field circles (R930 to R938)
      // 2026-11-25 Smoke Sensitive mode: candy(true / false) forces it (null = the save's), renames what you carry; returns on()
      candy: function (on) { if (on !== undefined) { SmokeMode.force(on); SmokeMode.rename(inv); if (UI.renderInv) try { UI.renderInv(); } catch (e) {} } return SmokeMode.on(); }
    },
    // Round 32 look: lamp list (on, faulty, level), summary, flashlight, grain
    lights: function () { return Look.lamps(); }, lookInfo: function () { return Look.info(); },
    // 2026-11-28 shot-out lamps: shootLamp(o, d, dist) runs a round's path (as passRay), breakLamp(id) breaks one, lightAt(x, z) = what a Pirate sees there
    shootLamp: function (o, d, dist) { return lampShot(o, d, dist); }, breakLamp: function (id) { return Look.breakLamp(id); },
    lightAt: function (x, z) { return Pirates.lightAt ? Pirates.lightAt(x, z) : null; },
    flashlight: function (v) { if (v !== undefined) Look.setFlash(v); return Look.flashOn(); },
    grain: function (v) { Look.setGrain(v); },
    startRun: startRun, toMenu: toMenu,
    weapons: function (ids) { Weapons.reset(ids); return Weapons.ids(); }, // 2026-11-18 test hook: these weapons in hand (diegetic UI checks)
    // 2026-11-20 Airlock Sets: every airlock door with its set and what its light shows this run
    airlocks: function () { var ro = LEVEL.airRoles || null; return { roles: ro, called: LEVEL.airCalled || null, start: LEVEL.playerStart.door || null,
      doors: AirlockRules.list(LEVEL).map(function (d) { return { id: d.id, set: AirlockRules.setOf(d), open: AirlockRules.isOpen(d, ro), x: d.x, z: d.z, floor: LevelGraph.floorOf ? LevelGraph.floorOf(LEVEL, d.x) : null, light: AirlockRules.lightOf(d, ro, Director.exState(), LEVEL.airCalled || null) }; }) }; },
    startAt: function () { return { index: startIndex, of: (LEVEL.playerStarts || []).length, x: LEVEL.playerStart.x, z: LEVEL.playerStart.z }; }, // R657 two-start maps
    state: function () { return state; },
    // HUB H3 test hooks: end a raid, set its clock, count a kill, read the run's kill counts and brought weapons
    circle: function () { return circle; }, // 2026-11-30 The Circle: the match ({ m, o, spawns, temp, cls }; rules/circle.js)
    hubTest: { extract: function () { if (state === 'playing') extract(); }, die: function () { if (state === 'playing') die(false); }, time: function (sec) { run.time = sec; },
      kill: function (kind, n) { for (var i = 0; i < (n || 1); i++) kill(kind); }, run: function () { return { hub: !!run.hub, killsBy: run.killsBy, brought: run.brought }; } },
    player: player, run: function () { return run; },
    // M5: the run report being tracked, the report log, and what the sliders changed
    playtest: function () { return Playtest.current(); }, playtestLog: function () { return Playtest.log(); }, tuning: function () { return Playtest.changes(); },
    doors: function () { return Doors.all().map(function (d) { return { id: d.def.id, state: d.state.state, t: +d.state.t.toFixed(3), locked: d.state.locked, cut: d.state.cut, type: d.state.type, level: d.state.level, keyed: d.state.keyed }; }); },
    giveStashKey: function () { var it = LootRules.stashKeyItem(CONFIG.loot); return InvRules.autoAdd(inv, it, CONFIG.loot.stackLimit) ? it.uid : 0; }, // container types step 2 test hook
    giveWallet: function () { var it = LootRules.pickItem(CONFIG.loot, 'storage:keyWallet'); return InvRules.autoAdd(inv, it, CONFIG.loot.stackLimit) ? it.uid : 0; }, // 2026-11-22 keycards M3 test hook
    givePick: function (key, count) { var it = LootRules.pickItem(CONFIG.loot, key, null, Math.random, CONFIG.meds); if (!it) return 0; /* 2026-11-28: + CONFIG.meds, so 'med:<rarity>:<kind>' works */ if (count) it.count = count; var ok = InvRules.autoAdd(inv, it, CONFIG.loot.stackLimit); if (invOpen) InvUI.render(); return ok ? it.uid : 0; }, // 2026-11-26 test hook: any item by loot key ('storage:craftsman')
    walletPut: function (wuid, kuid) { var w = inv.items.filter(function (o) { return o.uid === wuid; })[0], k = inv.items.filter(function (o) { return o.uid === kuid; })[0]; if (!w || !k || !InvRules.canHold(w, k)) return false; inv.items.splice(inv.items.indexOf(k), 1); return InvRules.autoAdd(w.inner, k, CONFIG.loot.stackLimit); }, // test hook: move a grid item into the wallet by the rules
    giveKey: function (name) { var it = LootRules.namedKeyItem(CONFIG.loot, name); return it && InvRules.autoAdd(inv, it, CONFIG.loot.stackLimit) ? { uid: it.uid, map: it.map, keyHex: it.keyHex } : null; }, // 2026-11-22 keycards test hook: a named key made on this map
    keyProgress: function () { return { door: run.keyDoor, t: +run.keyT.toFixed(2) }; },
    setRunTime: function (t) { run.time = t; }, // 2026-11-16 extraction window test hook
    trust: function (v) { if (v !== undefined) setTrust(v); return trust(); }, // 2026-11-17 the secret Trust Factor (tests, debugging)
    cutFx: function () { return CutFX.info(); },
    cutProgress: function () { return { door: run.cutDoor, t: +run.cut.toFixed(2) }; },
    teleport: teleport,
    lintels: function () { return lintelBoxes; }, // 2026-11-28: the walls over doorways the player walks against (debug)
    placeAt: function (x, z) { player.x = x; player.z = z; player.vx = player.vz = 0; }, // tests: stand at a point (e.g. next to a container)
    hazards: function () { return Hazards.state(); },
    power: function (v) { if (v !== undefined) { Power.set(v); applyPower(); } return Power.state(); }, // brief v0.57 fusebox
    // 2026-11-30 Moondocks blackouts: DTO.blackout() the state; DTO.blackout('warn' | 'cut' | 'back') forces a step (the debug buttons); DTO.blackoutSkip(s) runs the schedule on s
    blackout: function (what) { if (what) blackoutEvent(Power.blackoutForce(what)); return Power.blackoutState(); },
    blackoutSkip: function (sec) { var n = Math.ceil(sec / 0.5); for (var i = 0; i < n; i++) blackoutEvent(Power.blackoutStep(sec / n)); return Power.blackoutState(); },
    // Step the game by `seconds` at 60 fps with the given actions held (for scripted tests)
    advance: function (seconds, actions) {
      var n = Math.round(seconds * 60);
      for (var i = 0; i < n; i++) {
        var a = { moveX: 0, moveZ: 0, lookX: 0, lookY: 0, sprint: false, crouch: false, jump: false, interact: false, interactHeld: false, pause: false, debug: false,
          fire: false, aim: false, reload: false, melee: false, fireHeld: false, slot: -1, cycle: 0 };
        for (var k in actions) a[k] = actions[k];
        if (i > 0) { a.interact = false; a.jump = false; a.fire = false; a.reload = false; a.melee = false; a.slot = -1; a.cycle = 0; a.quick = -1; a.quickStep = 0; a.speedStep = 0; a.speedToggle = false; } // presses happen once
        tick(1 / 60, a);
      }
      render();
    },
    // Cycle 2 milestone 2 (measuring bigger ships): draw n frames, wait for the GPU, and report ms per frame plus what one frame draws.
    director: function () { var d = Director.state(); return d ? { phase: d.phase, t: +d.t.toFixed(1), len: +d.len.toFixed(1), peaks: d.peaks, seed: Director.seed(), log: d.log.slice() } : null; },
    atmosphereNow: function (what) { return what === 'lamp' ? Look.failLamp(player.x, player.z, 8, 0.7, seen) : falseAlarm(what); },
    directorForce: function (phase) { return Director.force(phase, 'test hook'); },
    callExtraction: function () { return Director.callExtraction(); }, exState: function () { return Director.exState(); }, exLeft: function () { return Director.exLeft(); },
    directorLog: function () { return Director.exportLog(); },
    warm: function () { return warmInfo; }, // 2026-11-18: what Look.warmUp did at load and at the run start
    batch: function () { return batchInfo; }, // F0 (2026-11-18): { from: meshes merged, to: meshes made, cells: rooms } or null when off
    // room culling C0 (2026-11-19, drawstats.js): one frame's draw calls by kind and room, the rooms the camera really sees
    // (rays stopped by walls and shut doors) and the calls a room cull could save. opts: { rays: [cols, rows], rooms: true }
    drawStats: function (opts) {
      var walls = shotBoxes.filter(function (b) { return b.mat === 'wall' || b.minY > 0.5; }).concat(Glass.clearOf(Doors.shotBoxes()));
      return DrawStats.frame({ renderer: renderer, scene: scene, camera: camera, render: render, level: LEVEL, floors: floorGroups,
        lamps: builtLamps, doors: Doors.all(), loot: Loot.all(), walls: walls }, opts);
    },
    // room culling C1 (2026-11-19, rules/visibility.js): the rooms the walk reaches from the camera now, with the real door
    // states (a door counts as open from the moment it starts opening until it is shut again). Not applied to drawing yet (C2).
    visibility: function (opts) {
      opts = opts || {};
      var t0 = performance.now(), r = walkNow(opts.start);
      r.ms = performance.now() - t0;
      // opts.rays [cols, rows]: also the C0 sight rays (drawstats.js); missed = rooms the rays see that the walk did not reach
      if (opts.rays && r.rooms) {
        var walls = shotBoxes.filter(function (b) { return b.mat === 'wall' || b.minY > 0.5; }).concat(Glass.clearOf(Doors.shotBoxes()));
        var seen = DrawStats.seen({ camera: camera, level: LEVEL, walls: walls }, { rays: opts.rays, trace: opts.trace });
        if (seen._traces) { r.traces = seen._traces; delete seen._traces; }
        r.seen = Object.keys(seen); r.missed = r.seen.filter(function (k) { return !r.rooms[k]; });
      }
      return r;
    },
    // room culling C2 (2026-11-19, cull.js): cull(on) switches it (no argument: reports), cullStats() the last frame:
    // { on, rooms: rooms reached, margin, walkMs, units, always, moving, hidden, applyMs }
    cull: function (on) { if (on !== undefined) cullOn = !!on; return cullOn; },
    cullMargin: function (n) { var g = visGraphNow(); if (n !== undefined) g.cfg.margin = n; return g.cfg.margin; }, // 0 = no margin room (until the map reloads)
    cullSet: function (k, v) { var g = visGraphNow(); if (v !== undefined) g.cfg[k] = v; return g.cfg[k]; }, // C4: any walk setting (e.g. 'tube'), until the map reloads
    cullStats: function () {
      var c = Cull.stats(), w = lastWalk;
      return { on: cullOn, start: w && w.start, all: !!(w && w.all), rooms: w && w.rooms ? Object.keys(w.rooms).length : null, margin: w ? Object.keys(w.margin || {}).length : null,
        walkMs: w ? +w.ms.toFixed(3) : null, units: c.units, always: c.always, moving: c.moving, hidden: c.hidden, applyMs: c.ms };
    },
    cullRoomsOf: function (o) { return Cull.roomsOf(o); },
    // 2026-11-24 performance: sightCheck(n, reach) casts n random lines from points near the player (up to reach m long) through the
    // box grids and through the whole lists, and counts the answers that differ (should be 0). worldStats() = Cull.updateWorld's last frame.
    sightCheck: function (n, reach) {
      n = n || 500; reach = reach || 30; var bad = 0, hits = 0, t0 = performance.now(), tg = 0, tw = 0;
      for (var i = 0; i < n; i++) {
        var a = { x: player.x + (Math.random() - 0.5) * 6, y: 0.2 + Math.random() * 2.5, z: player.z + (Math.random() - 0.5) * 6 }, ang = Math.random() * Math.PI * 2, len = 1 + Math.random() * reach;
        var b = { x: a.x + Math.sin(ang) * len, y: 0.2 + Math.random() * 2.5, z: a.z + Math.cos(ang) * len }, dx = b.x - a.x, dy = b.y - a.y, dz = b.z - a.z, dist = Math.sqrt(dx * dx + dy * dy + dz * dz), d = { x: dx / dist, y: dy / dist, z: dz / dist };
        var drawing = i % 3 === 0, noGlass = i % 2 === 0, k0 = performance.now();
        var g = CombatRules.cast(a, d, dist, sightBoxes(a.x, a.z, b.x, b.z, noGlass, drawing), [], 0), k1 = performance.now();
        var door = Doors.shotBoxes(drawing), w = CombatRules.cast(a, d, dist, shotBoxes.concat(noGlass ? Glass.clearOf(door) : door), [], 0), k2 = performance.now();
        tg += k1 - k0; tw += k2 - k1;
        if (g.dist !== w.dist || g.box !== w.box) bad++; if (w.dist < dist) hits++;
      }
      return { lines: n, differ: bad, hit: hits, gridMs: +(tg / n).toFixed(4), wholeMs: +(tw / n).toFixed(4), ms: +(performance.now() - t0).toFixed(1) };
    },
    // 2026-11-24: the Pirates' sight lookup (pirateSightNear) against the list they read before (every box without glass), on random lines
    pirateSightCheck: function (n, reach) {
      n = n || 500; reach = reach || 30; var bad = 0, shotBad = 0, hits = 0, tg = 0, tw = 0;
      var whole = Glass.clearOf(shotBoxes.concat(Doors.shotBoxes(), Glass.shotBoxes()));
      for (var i = 0; i < n; i++) {
        var a = { x: player.x + (Math.random() - 0.5) * 6, y: 0.2 + Math.random() * 2.5, z: player.z + (Math.random() - 0.5) * 6 }, ang = Math.random() * Math.PI * 2, len = 1 + Math.random() * reach;
        var b = { x: a.x + Math.sin(ang) * len, y: 0.2 + Math.random() * 2.5, z: a.z + Math.cos(ang) * len }, dx = b.x - a.x, dy = b.y - a.y, dz = b.z - a.z, dist = Math.sqrt(dx * dx + dy * dy + dz * dz), d = { x: dx / dist, y: dy / dist, z: dz / dist };
        var k0 = performance.now(), g = CombatRules.cast(a, d, dist, pirateSightNear(a.x, a.z, b.x, b.z), [], 0), k1 = performance.now();
        var w = CombatRules.cast(a, d, dist, whole, [], 0), k2 = performance.now();
        tg += k1 - k0; tw += k2 - k1;
        if (g.dist !== w.dist || g.box !== w.box) bad++; if (w.dist < dist) hits++;
        var thru = i % 2 === 0, all = shotBoxes.concat(Doors.shotBoxes(), Glass.shotBoxes()); // the shots: the old list against pirateShotNear
        var gs = CombatRules.cast(a, d, dist, pirateShotNear(a.x, a.z, b.x, b.z, thru), [], 0), ws = CombatRules.cast(a, d, dist, thru ? Glass.shotClear(all) : all, [], 0);
        if (gs.dist !== ws.dist || gs.box !== ws.box) shotBad++;
      }
      return { lines: n, differ: bad, shotDiffer: shotBad, hit: hits, gridMs: +(tg / n).toFixed(4), wholeMs: +(tw / n).toFixed(4), boxes: whole.length };
    },
    worldStats: function () { return Cull.updateStats(); },
    // 2026-11-24 part 5: this frame's room cull done the fast way and the way before (CONFIG.look.cull.fast); differ counts should be 0
    cullFastCheck: function () { if (!cullOn) return null; var w = walkNow(); return Cull.check(scene, floorGroups, w, CONFIG.weaponModels && CONFIG.weaponModels.layer); },
    cullFast: function (v) { return Cull.setFast(v); },
    cullWalk: function () { return walkNow(); },
    frameTimes: function (on) { if (on !== undefined) ft.on = !!on; return { on: ft.on, last: ft.last }; }, // part 5: the frame-time readout; last = what it shows
    doorStepCheck: function () { var sp = LevelGraph.spaceAt(LEVEL, player.x, player.z); return Doors.stepCheck(1 / 60, player, sp ? sp.id : null, Astropods.blockers().concat(Pirates.blockers())); }, // part 5
    // 2026-11-24 part 5: the player's weapon lookup (weaponNear) against the whole list, on n random flame lines (where the flame
    // meets a box, which box, its face) and n low-ready squares (the boxes kept), with and without glass; differ counts should be 0
    weaponNearCheck: function (n, reach) {
      n = n || 300; reach = reach || 12; var all = shotBoxes.concat(Doors.shotBoxes(), Glass.shotBoxes()), clr = Glass.shotClear(all), bad = 0, sqBad = 0, hits = 0, faces = 0;
      for (var i = 0; i < n; i++) {
        var thru = i % 2 === 1, list = thru ? clr : all, near = function (x0, z0, x1, z1) { return weaponNear(x0, z0, x1, z1, thru); };
        var o = { x: player.x + (Math.random() - 0.5) * 8, y: 0.2 + Math.random() * 2.4, z: player.z + (Math.random() - 0.5) * 8 }, a = Math.random() * 6.283, p = (Math.random() - 0.6) * 1.2;
        var d = { x: Math.sin(a) * Math.cos(p), y: Math.sin(p), z: Math.cos(a) * Math.cos(p) }, range = 1 + Math.random() * reach;
        var g = Weapons.flameHit(o, d, range, list, near), w = Weapons.flameHit(o, d, range, list, null);
        if (g.wallD !== w.wallD || g.box !== w.box || JSON.stringify(g.face) !== JSON.stringify(w.face)) bad++;
        if (w.wallD < range) hits++; if (w.face) faces++;
        var R = 0.3 + Math.random() * 2, src = near(o.x - R, o.z - R, o.x + R, o.z + R), ka = [], kb = [];
        src.forEach(function (x) { if (x.minX < o.x + R && x.maxX > o.x - R && x.minZ < o.z + R && x.maxZ > o.z - R) ka.push(x); });
        list.forEach(function (x) { if (x.minX < o.x + R && x.maxX > o.x - R && x.minZ < o.z + R && x.maxZ > o.z - R) kb.push(x); });
        if (ka.length !== kb.length || ka.some(function (x, j) { return x !== kb[j]; })) sqBad++;
      }
      return { lines: n, differ: bad, hit: hits, faces: faces, squaresDiffer: sqBad };
    }, // the walk render() would use from where the camera is now
    // cullCheck(opts): the same frame drawn with culling off and on, pixel for pixel, from where the camera is now.
    // { tol: colour difference (0-255) a pixel may have before it counts (default 8) } -> { diff: pixels that differ, of,
    // callsOff, callsOn, rooms, box: where the differing pixels are }. Film grain is off while it draws (it is random).
    cullCheck: function (opts) {
      opts = opts || {}; var tol = opts.tol == null ? 8 : opts.tol, gl = renderer.getContext(), was = cullOn, inf = renderer.info;
      var W = gl.drawingBufferWidth, H = gl.drawingBufferHeight, a = new Uint8Array(W * H * 4), b = new Uint8Array(W * H * 4);
      var grainWas = Look.info().grain; Look.setGrain(false);
      function shot(on, buf) { cullOn = on; inf.autoReset = false; inf.reset(); render(); var n = inf.render.calls; inf.autoReset = true; gl.readPixels(0, 0, W, H, gl.RGBA, gl.UNSIGNED_BYTE, buf); return n; }
      var off, on, st;
      try { off = shot(false, a); on = shot(true, b); st = this.cullStats(); }
      finally { cullOn = was; Look.setGrain(grainWas); }
      var diff = 0, x0 = W, y0 = H, x1 = -1, y1 = -1;
      for (var i = 0; i < a.length; i += 4) {
        if (Math.abs(a[i] - b[i]) > tol || Math.abs(a[i + 1] - b[i + 1]) > tol || Math.abs(a[i + 2] - b[i + 2]) > tol) {
          diff++; var px = (i / 4) % W, py = Math.floor(i / 4 / W); if (px < x0) x0 = px; if (px > x1) x1 = px; if (py < y0) y0 = py; if (py > y1) y1 = py;
        }
      }
      return { diff: diff, of: W * H, callsOff: off, callsOn: on, rooms: st.rooms, margin: st.margin, hidden: st.hidden, start: st.start, box: diff ? [x0, H - 1 - y1, x1, H - 1 - y0] : null };
    },
    perf: function (n) {
      n = n || 30; var gl = renderer.getContext();
      render(); gl.finish();
      var t0 = performance.now();
      for (var i = 0; i < n; i++) render();
      gl.finish();
      var ms = (performance.now() - t0) / n, inf = renderer.info;
      inf.autoReset = false; inf.reset(); render(); // one whole frame's numbers (Look.render draws several passes)
      inf.autoReset = true;
      return { drawMs: +ms.toFixed(2), calls: inf.render.calls, triangles: inf.render.triangles, geometries: inf.memory.geometries,
        textures: inf.memory.textures, programs: inf.programs ? inf.programs.length : 0, lamps: Look.lamps().length };
    },
    // Round 24: step the game through the real input code with a scripted gamepad
    // pad: { buttons: { a, b, x, y, lb, rb, lt, rt, view, start, l3, r3, up, down, left, right: true }, axes: [lx, ly, rx, ry] }
    padStep: function (seconds, pad) {
      var names = ['a', 'b', 'x', 'y', 'lb', 'rb', 'lt', 'rt', 'view', 'start', 'l3', 'r3', 'up', 'down', 'left', 'right'];
      var bt = names.map(function (n) { return !!(pad && pad.buttons && pad.buttons[n]); }); bt.push(false);
      Input.fakePad({ buttons: bt, axes: (pad && pad.axes) || [0, 0, 0, 0] });
      var n = Math.max(1, Math.round(seconds * 60));
      for (var i = 0; i < n; i++) padFrame(1 / 60);
      render();
    },
    padOff: function () { Input.fakePad(null); },
    // Steps frames through the real input code with whatever navigator.getGamepads() returns
    frames: function (seconds) { Input.fakePad(null); var n = Math.max(1, Math.round(seconds * 60)); for (var i = 0; i < n; i++) { try { padFrame(1 / 60); } catch (e) { showError(e); } } render(); },
    padCrouch: function () { return Input.padCrouch(); },
    padTarget: function () { return padTarget; },
    invCursor: function () { return InvUI.cursor(); },
    setLook: function (yaw, pitch) { player.yaw = yaw; player.pitch = pitch || 0; },
    // Milestone 2 hooks
    pods: function () { return Astropods.all().map(function (p) { return { id: p.id, mode: p.mode, afraid: !!p.afraid, waiting: p.waiting, hp: p.hp, x: +p.x.toFixed(2), z: +p.z.toFixed(2), space: p.space, unreach: +p.unreach.toFixed(1), clicked: p.clicked,
      size: +p.size.toFixed(3), eaten: p.eaten || 0, preyId: p.prey ? p.prey.id : null, maxHp: p.maxHp, armour: p.armourBody, armourHead: p.armourHead, speedMul: +p.speedMul.toFixed(3),
      surface: Astropods.surfaceName(p), y: +p.y.toFixed(2), seg: p.seg ? p.seg.id : null }; }); },
    // Milestone 3 hooks
    spawner: function () { return { next: Spawner.state().next, info: Spawner.info(run.time) }; },
    setLooting: function (on) { Spawner.setLooting(on); },
    setNoSpawn: function (on) { noSpawn = !!on; },
    setMaxSpawn: function (on) { setMaxSpawn(!!on); },
    seen: seen,
    stats: function () { return Astropods.stats(); },
    flashCharge: function (v) { return Look.charge(v); }, // Feedback Round 01: flashlight battery
    // R369: the equipped flashlight; gear('darksights') puts a new full one of that id in the slot (the old one goes to the grid), gear(null) empties it
    giveLight: function () { return giveRandomLight(); }, // debug: a random flashlight in the grid; returns its id
    // 2026-11-22 batteries in lights: battery.give(charge) a Batteries item into the grid (its uid), battery.charge(at) a light's (-1 none), into / out
    battery: { give: function (c) { var b = batteryOf(c); return b && InvRules.autoAdd(inv, b, CONFIG.loot.stackLimit) ? b.uid : 0; },
      charge: function (at) { return lightCharge(at || { gear: true }); }, into: function (at, uid) { var b = InvRules.allItems(inv).filter(function (o) { return o.uid === uid; })[0]; return batteryInto(at || { gear: true }, b, 'inv'); },
      out: function (at) { var b = batteryOut(at || { gear: true }); return b ? { uid: b.uid, charge: b.charge } : false; } },
    gear: function (id) {
      if (id !== undefined) { if (id === null) unequipGear(); else { var g = LootRules.pickItem(CONFIG.loot, 'light:' + id); if (g) { g.charge = 1; if (InvRules.autoAdd(inv, g, CONFIG.loot.stackLimit)) equipGear(g, 'inv'); } } }
      return gear ? { item: gear.item, name: gear.name, charge: gear === null ? 0 : +Look.charge().charge.toFixed(3), look: Look.info() } : null;
    },
    biteHit: function () { return { flash: +biteFlash.toFixed(3), kicks: biteKicks.length, offset: biteOffset() }; }, // Feedback Round 01 #5
    fakeBite: function () { var p = Astropods.all()[0] || { x: player.x, z: player.z - 1 }; biteHit(p); },
    weapon: function () { return Weapons.state(); },
    // Weapon test hooks
    equip: function (id) { var i = typeof id === 'number' ? id : Weapons.index(id); Weapons.equip(i); return Weapons.current(); },
    weaponId: function () { return Weapons.current(); },
    pools: function () { return Weapons.pools(); },
    flares: function () { return Weapons.flares(); },
    // 2026-11-22 flare test (Laurent): DTO.flareTest() (or ?flaretest in the address) gives the Flare Pistol and 6 Flares of each colour, then puts
    // 3 Astropods and 2 Pirates ahead of you. DTO.flareColour('' | 'green' | 'blue' | 'yellow' | 'white') loads that colour (red is ''). Shoot a wall or floor near them.
    flareTest: function () {
      var i = Weapons.give('flare', 1, [''], ''); Weapons.equip(i);
      ['', 'green', 'blue', 'yellow', 'white'].forEach(function (k) { var it = ammoStack('flare', 6, k); if (it) InvRules.autoAdd(inv, it, CONFIG.loot.stackLimit); });
      var fx = -Math.sin(player.yaw), fz = -Math.cos(player.yaw), sp = LevelGraph.spaceAt(LEVEL, player.x, player.z), n = 0;
      [[8, -2], [10, 2], [12, 0]].forEach(function (o) { // forward, sideways
        for (var d = o[0]; d >= 2.5; d -= 0.5) { // as far ahead as the room allows, never outside it
          var x = player.x + fx * d - fz * o[1] * d / o[0], z = player.z + fz * d + fx * o[1] * d / o[0];
          if (sp && LevelGraph.spaceAt(LEVEL, x, z) === sp) { Astropods.spawn(x, z, Math.atan2(-fx, -fz)); n++; break; }
        }
      });
      var pr = Pirates.spawnNow('bandit', undefined, player).concat(Pirates.spawnNow('bandit', undefined, player)).length;
      UI.toast('FLARE TEST: ' + n + ' ASTROPODS, ' + pr + ' PIRATES');
      return { astropods: n, pirates: pr };
    },
    flareColour: function (k) {
      var h = Weapons.hudInfo().hands, slot = -1; h.forEach(function (w, j) { if (w && w.ammo === 'flare') slot = j; });
      return slot < 0 ? false : Weapons.setFavour(slot, k || '');
    },
    fires: function () { return Weapons.fires(); },
    refill: function () { Weapons.refill(); },
    // size: force a size factor (0.3-1.2; under 0.8 = tiny); left out, it is rolled for the space like a real spawn
    // opts (6th argument, or in place of emerge): { surface: 'wall' | 'ceiling', y (height on a wall), seg (wall segment id), emerge, size }
    spawnPod: function (x, z, heading, emerge, size, opts) {
      if (emerge && typeof emerge === 'object') { opts = emerge; emerge = opts.emerge; size = opts.size; }
      opts = opts || {};
      return Astropods.spawn(x, z, heading || 0, { emerge: !!emerge, size: size, surface: opts.surface, y: opts.y, seg: opts.seg }).id;
    },
    podSegments: function () { return Astropods.segments().map(function (s) { return { id: s.id, space: s.space, fixed: s.fixed, plane: s.plane, from: +s.from.toFixed(2), to: +s.to.toFixed(2), h: s.h }; }); },
    // Kill an Astropod by id (rolls its Bio drop like any kill)
    killPod: function (id) { var p = Astropods.all().filter(function (q) { return q.id === id; })[0]; return p ? Astropods.damage(p, p.hp + 1) : false; },
    spawnInFront: spawnInFront,
    // 2026-11-17 eating: a big one and a small one at (x, z) and gap m ahead of it on its heading (the small one walks off).
    // DTO.feedPair({ big: 1.2, small: 0.4, gap: 1.6 }) in front of the player when x/z are left out. Returns [big, small] ids.
    feedPair: function (o) {
      o = o || {};
      var fx = -Math.sin(player.yaw), fz = -Math.cos(player.yaw), x = o.x != null ? o.x : player.x + fx * 4, z = o.z != null ? o.z : player.z + fz * 4;
      var h = Math.atan2(fx, fz), g = o.gap != null ? o.gap : 1.6;
      var b = Astropods.spawn(x, z, h, { size: o.big || 1.2 }), sm = Astropods.spawn(x + Math.sin(h) * g, z + Math.cos(h) * g, h, { size: o.small || 0.4 });
      return [b.id, sm.id];
    },
    // Pirates: state of each living Pirate; spawnPirate('rat'|'bandit'|'seeker'|'hunter'|'raider', spaceId) (a Raider group; spaceId left out: in front of you) returns the new ids; clearPirates()
    pirates: function () { return Pirates.state(); },
    centipedes: function () { return Centipedes.state(); }, // C3
    // v1.67 ledge grab and fall damage: climb() state; dropFrom(h) lifts you h m and lets you fall (fall damage applies)
    climb: function () { return { climbing: !!player.climbing, pull: player.pull ? { t: player.pull.t, to: player.pull.to } : null, x: player.x, y: player.y, z: player.z, onGround: player.onGround, lastFall: player.lastFall, hp: player.hp }; },
    floor: function () { return myFloor(); }, toFloor: function (fl) { var ok = toFloor(fl); render(); return ok ? myFloor() : null; }, // F2
    shafts: function () { return LEVEL.shafts || []; }, toShaft: function (side) { var ok = toShaft(side); render(); return ok; }, // F3
    view: function () { return shaftCam ? { x: shaftCam.x, y: shaftCam.y, z: shaftCam.z, portal: shaftCam.portal ? { keep: shaftCam.portal.keep, dx: shaftCam.portal.dx, dy: shaftCam.portal.dy } : null } : null; },
    // F5 (sound between floors): noise(kind, r, x, z) makes a world noise there (enemies hear it); soundAt(x, z, range) how you would
    // hear a sound there ({ x, z, k, muffled, via } or null on your floor); elevOpen(id)
    noise: function (kind, r, x, z) { var sp = LevelGraph.spaceAt(LEVEL, x, z); onNoise(kind, r, { x: x, z: z, spaces: [sp ? sp.id : null] }); },
    soundAt: function (x, z, range) { return Sfx.placedAt({ x: x, z: z }, range); }, elevOpen: function (id) { return elevOpen(id || ((LEVEL.elevators || [])[0] || {}).id); },
    floors: function () { return { list: LevelGraph.floorList(LEVEL), start: LEVEL.startFloor || 1, shift: LEVEL.floorShift || 0, power: LevelGraph.floorList(LEVEL).map(function (f) { return Power.on(f); }) }; },
    elevators: function () { return Elevator.state(); }, // F4
    toElevator: function (where, fl) { var ok = toElevator(where, fl); render(); return ok ? myFloor() : null; },
    elevUnlock: function () { Elevator.unlock(); return true; },
    elevTarget: function () { var t = Elevator.target(player.x, player.z, player.yaw, player.pitch, Player.eyeHeight(player)); return t ? { kind: t.kind, floor: t.stop.floor, dist: +t.dist.toFixed(2), info: Elevator.describe(t) } : null; },
    elevPress: function () { var t = Elevator.target(player.x, player.z, player.yaw, player.pitch, Player.eyeHeight(player)); return t ? Elevator.press(t) : null; },
    dropFrom: function (h) { player.y += h; player.onGround = false; player.vy = 0; player.airBase = player.fallTop = player.y; return player.y; },
    spawnCentipede: function (dist) { var c = Centipedes.spawnInFront(player, dist); return c ? c.id : null; },
    spawnCentipedeZone: function () { var c = Centipedes.spawnAt(null, player); return c ? c.id : null; },
    clearCentipedes: function () { Centipedes.clear(); }, centipedeSkip: function () { Centipedes.skipWait(); },
    centipedeSpots: function () { return Centipedes.zoneSpots().length; }, centipedeDueNow: function () { Centipedes.spawnDueNow(); },
    leeches: function () { return { list: Leeches.state(), onYou: Leeches.onPlayer(), dps: Leeches.playerDps(), speedMul: Leeches.speedMul() }; }, // Leech L3
    spawnLeech: function (dist) { var l = Leeches.spawnInFront(player, dist); return l ? l.id : null; }, leechOnLeg: function () { var l = Leeches.putOnLeg(player); return l ? l.id : null; },
    clearLeeches: function () { Leeches.clear(); }, leechRoll: function () { Leeches.skipRoll(); },
    // 2026-11-27 Whipfins: their states, your side (held, breath, fade, hands), spawn one ahead, one onto you, peek now, remove all
    // 2026-11-30 Stalkers (B4)
    stalkers: function () { return { list: Stalkers.state(), events: Stalkers.events(), heard: Stalkers.heard(), hunting: Stalkers.hunting() }; },
    spawnStalkers: function (where, dist) { var l = where === 'gate' ? Stalkers.spawnPack(null) : where && where.x != null ? Stalkers.spawnPack(where) : Stalkers.spawnInFront(player, dist || 8); return l.map(function (s) { return s.id; }); },
    stalkerHit: function (id, dmg, part) { var s = Stalkers.byId(id); if (!s) return null; var k = Stalkers.hit(s, dmg == null ? 999 : dmg, part || 'body', 'gun', { penetration: 1 }, 'player'); if (k) kill('stalker'); return k; },
    stalkerSet: function (id, o) { var s = Stalkers.byId(id); if (!s) return null; for (var k in o) { if (k === 'state') s.s.state = o[k]; else s[k] = o[k]; } return Stalkers.state().filter(function (q) { return q.id === id; })[0]; },
    clearStalkers: function () { Stalkers.clear(); },
    whipfins: function () { return { list: Whipfins.state(), onYou: Whipfins.holders(), under: player.under ? player.under.mode : null, breath: +whip.breath.toFixed(2), fade: +whip.fade.toFixed(3),
      hands: Weapons.waterHands(), armed: !!player.waterArmed, holstered: Weapons.holstered(), underwater: uw.on, events: Whipfins.events(), heard: Whipfins.heard() }; },
    spawnWhipfin: function (dist) { var w = Whipfins.spawnInFront(player, dist); return w ? w.id : null; }, whipfinGrab: function () { var w = Whipfins.grabMe(player); return w ? w.id : null; },
    whipfinPeek: function () { return Whipfins.peekNow(); }, clearWhipfins: function () { Whipfins.clear(); },
    whipfinHit: function (id, dmg) { var w = Whipfins.all().filter(function (q) { return q.id === id; })[0]; if (!w) return null; var k = Whipfins.hit(w, dmg == null ? 999 : dmg); if (k) kill('whipfin'); return k; },
    roaches: function () { return { list: Roaches.state(), stats: Roaches.stats(), heard: Roaches.heard(), corners: Roaches.corners().length, kills: run.roachKills || 0 }; }, // Roach R3
    manglers: function () { return Astropods.manglers().map(function (p) { return { id: p.id, size: +p.size.toFixed(2), hp: Math.round(p.hp), mode: p.mode, aggro: !!p.aggro, heardThrough: !!p.heardThrough, door: p.mDoor ? p.mDoor.id : null, x: +p.x.toFixed(2), z: +p.z.toFixed(2), eaten: p.eaten, blasted: !!p.blasted }; }); }, // M3
    doorHealth: function () { var C = CONFIG.astropods.mangler.rules, out = {}; Doors.all().forEach(function (d) { var hp = MangleRules.doorHp(C, d.state, Doors.isAirlock(d)); if (d.state.mDmg || d.state.broken) out[d.def.id] = { hp: hp, dmg: d.state.mDmg || 0, broken: !!d.state.broken }; }); return out; },
    manglersAtDoor: function (n) { return manglersAtDoor(n || 4); },
    spawnMangler: function (x, z, size, opts) { opts = opts || {}; var p = Astropods.spawn(x, z, opts.heading || 0, { mangler: true, size: size, emerge: !!opts.emerge }); return p ? p.id : null; },
    larvae: function () { return { counts: Larvae.counts(), stats: Larvae.stats(), drawn: Larvae.drawnCount(), groups: { larva: Larvae.groups().larva.length, maggot: Larvae.groups().maggot.length }, info: Larvae.info() }; }, // Larvae V3
    larvaList: function () { return Larvae.state(); }, larvaHeard: function () { return larvaHeard; }, larvaUnder: function () { return larvaUnder; }, spawnLarvae: function (kind, n) { return Larvae.spawnInFront(player, kind, n); }, resetLarvae: function () { Larvae.reset(); },
    spawnRoach: function (dist) { return Roaches.spawnInFront(player, dist).id; }, clearRoaches: function () { Roaches.clear(); }, resetRoaches: function () { Roaches.reset(); },
    roachTargets: function () { return Roaches.targets().map(function (t) { return { id: t.id, spheres: t.spheres }; }); },
    moths: function () { return { list: Moths.state(), swarming: Moths.swarmingPlayer(), drain: Moths.drain(), spots: Moths.zoneSpots().length, stats: Moths.stats() }; }, // Moth M3
    eggClusters: function () { return EggClusters.state(); }, // E3
    losWhy: function (ax, ay, az, bx, by, bz) { // R874: the line-of-sight test the creatures use, and the box that blocks it
      var dx = bx - ax, dy = by - ay, dz = bz - az, dist = Math.sqrt(dx * dx + dy * dy + dz * dz);
      var hit = CombatRules.cast({ x: ax, y: ay, z: az }, { x: dx / dist, y: dy / dist, z: dz / dist }, dist, shotBoxes.concat(Doors.shotBoxes()), [], 0);
      return { clear: losClear(ax, ay, az, bx, by, bz), dist: dist, hitAt: hit.dist, box: hit.box ? JSON.parse(JSON.stringify(hit.box, function (k, v) { return v && v.isObject3D ? undefined : v; })) : null }; },
    eggFront: function () { return EggClusters.placeInFront(player, 2.5).map(function (c) { return c.id; }); }, eggBurst: function () { var m = EggClusters.burstNearest(player); return m ? m.length : 0; },
    eggOnYou: function () { return EggClusters.putOnYou(player).id; }, clearEggs: function () { EggClusters.removeAll(); }, eggTargets: function () { return EggClusters.targets().map(function (t) { return { id: t.id, spheres: t.spheres }; }); },
    mothSwarm: function (n) { return Moths.spawnSwarm(player, n).length; }, clearMoths: function () { Moths.clear(); }, mothDueNow: function () { Moths.spawnDueNow(); },
    spawnPirate: function (type, spaceId, weapon) { return Pirates.spawnNow(type, spaceId, player, weapon ? { weapon: weapon, stashKey: false } : undefined).map(function (p) { return p.id; }); },
    clearPirates: function () { Pirates.clear(); },
    pirateBodies: function () { return Pirates.corpses().map(function (c) { return { id: c.box.def.id, x: +c.p.x.toFixed(2), z: +c.p.z.toFixed(2), items: c.box.items.length }; }); },
    pirateInfo: function () { return Pirates.info(run.time); }, pirateSpawn: function () { return Pirates.spawnState(); }, pirateStats: function () { return Pirates.stats(); },
    pirateDueNow: function () { Pirates.spawnDueNow(); },
    clearPods: function () { Astropods.clear(); },
    setGod: function (on) { god = !!on; },
    // Aim at a point (yaw/pitch from the eye)
    lookAt: function (x, y, z) {
      var dx = x - player.x, dy = y - Player.eyeHeight(player), dz = z - player.z;
      player.yaw = Math.atan2(-dx, -dz); player.pitch = Math.atan2(dy, Math.sqrt(dx * dx + dz * dz));
    },
    // Milestone 4 hooks
    attach: { // 2026-11-17 test hooks: weapon attachments
      give: function (id, n) { return giveAttach(id || 'redDot', n); },
      on: function (i) { return Weapons.attachAt(i === undefined ? Weapons.index(Weapons.current()) : i) || null; },
      put: function (i, id) { var it = attachItem(id || 'redDot'); if (!it) return false; InvRules.autoAdd(inv, it, CONFIG.loot.stackLimit); return attachTo({ slot: i }, it, 'inv'); },
      putOnItem: function (uid, id) { var w = InvRules.allItems(inv).filter(function (x) { return x.uid === uid; })[0], it = attachItem(id || 'redDot'); if (!w || !it) return false; InvRules.autoAdd(inv, it, CONFIG.loot.stackLimit); return attachTo({ item: w }, it, 'inv'); },
      take: function (i, slot, to) { return detachFrom(i, slot || 'sight', to); },
      aim: function () { var v = Weapons.view(); return v && v.userData.aim ? v.userData.aim.toArray().map(function (n) { return +n.toFixed(4); }) : null; },
      // 2026-11-21: what slot i's attachments change: { mods, cfg: magSize, reloadTime, shellTime, adsTime, noise, spreadHip, spreadAim }, aimWalk, zoom, camera fov, outline on
      stats: function (i) {
        i = i === undefined ? Weapons.index(Weapons.current()) : i; var c = Weapons.cfgAt(i), m = Weapons.modsAt(i); if (!c) return null;
        return { mods: m, cfg: { magSize: c.magSize, reloadTime: c.reloadTime, shellTime: c.shellTime, adsTime: c.adsTime, noise: c.noise, spreadHip: c.spreadHip, spreadAim: c.spreadAim },
          aimWalk: Weapons.aimWalk(), zoom: Weapons.zoom(), fov: +camera.fov.toFixed(2), outline: Weapons.outlineOn(), mag: Weapons.hudInfo().hands[i].mag };
      }
    },
    giveStorage: function (id) { var it = LootRules.pickItem(CONFIG.loot, 'storage:' + id); if (!it) return null; if (!InvRules.autoAdd(inv, it, CONFIG.loot.stackLimit)) dropAt(it); if (invOpen) InvUI.render(); return it.uid; }, // R403 test hook
    wearBag: function (id) { // R419 test hook: a fresh Storage item by id, worn (null takes the worn one off into the grid); returns the worn id
      if (id === null) unequipBag(); else if (id) { var b = LootRules.pickItem(CONFIG.loot, 'storage:' + id); if (b && InvRules.autoAdd(inv, b, CONFIG.loot.stackLimit)) equipBag(b, 'inv'); }
      return inv.worn ? inv.worn.item : null; },
    wornItems: function () { return inv.worn ? inv.worn.inner.items.map(function (o) { return { uid: o.uid, kind: o.kind, family: o.family, count: o.count, x: o.x, y: o.y, item: o.item, weapon: o.weapon }; }) : null; },
    caseItems: function (uid) { var c = InvRules.allItems(inv).filter(function (o) { return o.uid === uid; })[0]; return c && c.inner ? c.inner.items.map(function (o) { return { uid: o.uid, kind: o.kind, x: o.x, y: o.y, item: o.item, weapon: o.weapon }; }) : null; },
    inv: function () { return inv.items.map(function (o) { return { uid: o.uid, kind: o.kind, cat: o.cat, rarity: o.rarity, x: o.x, y: o.y, w: o.w, h: o.h, rot: o.rot, family: o.family, count: o.count, med: o.med, weapon: o.weapon, mag: o.mag, item: o.item, name: o.name, charge: o.charge }; }); },
    invRaw: function () { return inv; },
    ammo: ammoTotals,
    containers: function () { return Loot.all().map(function (b) { return { id: b.def.id, type: b.def.type, sector: b.def.sector, n: b.items.length, revealed: b.revealed, items: b.items.map(function (o) { return o.kind + ':' + o.rarity + ':' + (o.family || o.med || o.weapon || o.item || o.cat); }) }; }); },
    openBox: function (id) { var b = Loot.byId(id); if (b) openInv(b); return !!b; },
    openInv: function () { openInv(null); },
    closeInv: function () { closeInv(true); },
    invOpen: function () { return invOpen; },
    // Take the i-th revealed item of the open container into the grid (like a click)
    takeItem: function (i) {
      var b = openBox; if (!b || i >= b.revealed) return false;
      var it = b.items[i]; Loot.take(b, it);
      if (takeWeapon(it)) return 'slot';
      if (!InvRules.autoAdd(inv, it, CONFIG.loot.stackLimit)) { Loot.put(b, it); return 'full'; }
      InvUI.render(); return 'grid';
    },
    giveItem: function (kind, rarity, extra) {
      var it = kind === 'med' ? LootRules.medItem(CONFIG.meds, rarity, extra || 'instant') : kind === 'weapon' ? LootRules.weaponItem(CONFIG.loot, extra) : kind === 'ammo' ? ammoStack(extra, rarity, arguments[3]) : LootRules.makeItem(CONFIG.loot, kind, rarity, Math.random);
      var ok = InvRules.autoAdd(inv, it, CONFIG.loot.stackLimit); if (invOpen) InvUI.render(); return ok ? it.uid : 0;
    },
    useMed: function (uid) { var it = inv.items.filter(function (o) { return o.uid === uid; })[0]; return it ? useMedFromGrid(it) : false; },
    // Round 49 step 3: hold an item from the grid by uid; held() what is in your hand; putAway() puts it back
    hold: function (uid) { var it = inv.items.filter(function (o) { return o.uid === uid; })[0]; return it ? holdItem(it, "inv") : false; },
    held: function () { return held ? { uid: held.item.uid, kind: held.item.kind, rarity: held.item.rarity, x: held.x, y: held.y, hold: HeldView.hold(), holstered: Weapons.holstered() } : null; },
    putAway: function () { putAway(); return !!held; },
    // 2026-11-16 quick slots: quick() what is in each; quickPut(uid, i) from your grid; quickUse(i) is its key; quickStep(dir) the D-pad
    quick: function () { return inv.quick.map(function (o) { return o ? { uid: o.uid, kind: o.kind, item: o.item || o.med, count: o.count } : null; }); },
    quickPut: function (uid, i) { var it = InvRules.allItems(inv).filter(function (o) { return o.uid === uid; })[0]; return it ? quickPut(it, i, 'inv') : false; },
    quickUse: function (i) { return quickUse(i); }, quickStep: function (d) { return quickStep(d); }, quickTake: function (i, to) { return quickTake(i, to); },
    // Round 49 step 4: items in the air
    flights: function () { return flights.map(function (f) { return { kind: f.item.kind, shiv: f.shiv, x: +f.p.x.toFixed(2), y: +f.p.y.toFixed(2), z: +f.p.z.toFixed(2),
      point: f.mesh.userData.point ? new THREE.Vector3(0, 1, 0).applyQuaternion(f.mesh.userData.point.getWorldQuaternion(new THREE.Quaternion())).toArray().map(function (v) { return +v.toFixed(2); }) : null }; }); }, // where the Shiv's point faces
    arc: function () { return arc && arc.visible ? { x: +arcMark.position.x.toFixed(2), y: +arcMark.position.y.toFixed(2), z: +arcMark.position.z.toFixed(2) } : null; },
    // 2026-11-21 test hooks: wear a fresh helmet / Welder Mask by id (null takes it off); returns the head state
    // 2026-11-26: one HEADGEAR slot; a mask id goes onto the worn helmet when it takes one (else it is worn alone)
    helmet: function (id) {
      if (id === null) unequipHead(); else if (id) { var h0 = LootRules.pickItem(CONFIG.loot, 'helmet:' + id); if (h0) { if (InvRules.autoAdd(inv, h0, CONFIG.loot.stackLimit)) equipHead(h0, 'inv'); else equipHead(h0, 'box'); } }
      return DTO.head();
    },
    face: function (id) { // the mask: id puts one on (onto the helmet when one is worn), null takes the worn helmet's mask off
      if (id === null) unequipMask(); else if (id) { var f0 = LootRules.pickItem(CONFIG.loot, 'helmet:' + id); if (f0) { if (InvRules.autoAdd(inv, f0, CONFIG.loot.stackLimit)) equipHead(f0, 'inv'); else equipHead(f0, 'box'); } }
      return DTO.head();
    },
    maskOnGrid: function (helmetId, maskId) { // a helmet and a mask into your grid, the mask dropped on the helmet there; returns the helmet item
      var h1 = LootRules.pickItem(CONFIG.loot, 'helmet:' + helmetId), m1 = LootRules.pickItem(CONFIG.loot, 'helmet:' + maskId);
      if (!h1 || !m1 || !InvRules.autoAdd(inv, h1, CONFIG.loot.stackLimit) || !InvRules.autoAdd(inv, m1, CONFIG.loot.stackLimit)) return null;
      var ok = maskOnto(h1, m1, 'inv'); return { ok: ok, item: h1.item, mask: h1.mask ? h1.mask.item : null, inGrid: inv.items.indexOf(m1) >= 0, label: HelmetRules.label(h1) };
    },
    head: function () { var c = headCover(), p = HelmetRules.parts(CONFIG.helmets, helmet); return { helmet: p.helmet, face: p.mask, worn: helmet && helmet.item, light: gear && gear.item, skull: c.skull, faceLevel: c.face, faceCovered: c.faceCovered, muffle: c.muffle, visor: c.visor, mount: c.mount, helmetLight: helmet && helmet.headLight ? helmet.headLight.item : null }; },
    headHit: function (fromX, fromZ) { return playerHeadLevel({ x: fromX, z: fromZ }); }, // the Armour Level a head hit from there meets
    armour: function (id) { // 2026-11-16 test hook: equip a fresh armour by id ('armourRare'), null takes it off; returns the state
      if (id === null) unequipArmour(); else if (id) { var a = LootRules.pickItem(CONFIG.loot, 'armour:' + id); if (a) { a.armour = 1; if (InvRules.autoAdd(inv, a, CONFIG.loot.stackLimit)) equipArmour(a, 'inv'); } }
      return armour ? { id: armour.item, hp: +player.armourHp.toFixed(2), max: player.armourMax, share: +(player.armourHp / (player.armourMax || 1)).toFixed(3), level: armourLevel() } : { level: armourLevel() };
    },
    hurt: function (n, contact) { HealthRules.damage(player, n, !!contact); return { hp: player.hp, armour: player.armourHp }; }, // test hook
    health: function () { return { hp: player.hp, extra: player.extra, extraT: +player.extraT.toFixed(2), shieldT: +player.shieldT.toFixed(2), regen: player.regenEvery, heals: player.heals.length, using: player.using ? +player.using.left.toFixed(2) : 0 }; },
    looting: function () { return Spawner.looting(); },
    drops: function () { return Loot.drops().map(function (d) { return { x: +d.x.toFixed(2), z: +d.z.toFixed(2), kind: d.item.kind, cat: d.item.cat, rarity: d.item.rarity, item: d.item.item }; }); },
    discard: function (uid) { var it = inv.items.filter(function (o) { return o.uid === uid; })[0]; if (it) discard(it); return !!it; },
    weaponIds: function () { return Weapons.ids(); },
    // Low obstacles: every prop with its height (low: true = can be jumped onto); DTO.player.y is the feet height
    props: function () { return LEVEL.props.map(function (p) { return { type: p.type, x: p.x, z: p.z, w: p.w, d: p.d, h: p.h, low: !!p.low }; }); },
    feet: function () { return { x: +player.x.toFixed(3), y: +player.y.toFixed(3), z: +player.z.toFixed(3), onGround: player.onGround }; },
    // Stamina hooks
    stamina: function () { return { value: +Stamina.value().toFixed(2), max: Stamina.max(), empty: Stamina.empty(), boost: +Stamina.boostLeft().toFixed(1) }; },
    setStamina: function (n) { Stamina.set(n); return Stamina.value(); },
    setInfiniteStamina: function (on) { Stamina.setInfinite(on); },
    // R80: melee input buffer on/off (same as the debug panel checkbox)
    setMeleeBuffer: function (on) { Weapons.setBuffer(on); var c = document.getElementById('dbgBuffer'); if (c) c.checked = !!on; return CONFIG.melee.buffer; },
    // Melee rework hooks: the attack in progress (attack, type, phase, t, held, charge, gauge, dir) and the last blow (last);
    // also buffered (slot kept by the input buffer), bufferOn, lastSweep { dir, end }, whoosh (last whoosh { sound, radius }), clock;
    // trails(): cleave trails on screen. Primary = advance(s, {fire:true}); secondary = advance(s, {aim:true}), release = {aim:false}
    melee: function () { return Weapons.melee(); },
    trails: function () { return Weapons.trails(); },
    podTargets: function () { return Astropods.targets().map(function (t) { return { id: t.id, spheres: t.spheres }; }); }
  };

  // 2026-11-26: the game starts once the kept Sector skins are read (skin-cache.js; at once when there is no cache)
  if (typeof SkinCache !== 'undefined') SkinCache.wait(init); else init();
})();
