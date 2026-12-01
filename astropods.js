// Astropods in the game: senses, behaviour, movement, biting, burrowing.
// Milestone 3 brain (D14: A1's states with sight removed). Astropods are blind [FIXED]. They notice the
// player by sound, by being hit, or when the player brushes against them [FIXED].
//
//   emerge -> wander (skitter randomly) [FIXED]
//   wander/search --hears a sound--> investigate (go to where it came from)
//   any --hit, touched, sound within closeHearRange, or another's click--> chase (go to where the player was)
//   chase --perceives nothing for chaseMemory s and reaches the spot--> search --> wander
//   chase/investigate with no open route --> waits at the closed door (they can't open doors) [FIXED]
//   can't reach the player for burrowAfter s, out of the player's sight, not touching --> burrow (frees its slot) [FIXED]
// When an Astropod notices the player it clicks (clickRange m); Astropods that hear the click notice
// the player too, and click in turn [FIXED].
// They don't hear through closed doors [FIXED]: hearing uses walking distance through open doors only.
//
// Pirates (2026-11-13, R249): an Astropod treats a Pirate like the player: it notices one by touch, by being shot, or by its noises,
// and then chases and bites it. A target is an "actor": the player object or a Pirate object (x, z, y, radius, height, hp). Each Astropod
// remembers who it is after (p.victim); with no Pirates around (ctx.pirates empty) every line below behaves exactly as before.
//
// Walls and ceilings (rules/surface.js, CONFIG.astropods.surfaces): an Astropod is on the floor (or over a prop),
// on a wall segment (belly to the wall) or on the ceiling (upside down). Routing between spaces stays 2D and goes
// through doorways on the floor. Props up to climbMax tall are climbed over, not walked around.
// Heading h: on the floor and ceiling the Astropod faces (sin h, cos h) on the x/z plane; on a wall it faces
// T sin h + Y cos h (T: the wall's tangent). The model's head points along +z, its back along +y.
var Astropods = (function () {
  var scene = null, list = [], playerRef = null, nextId = 1, showHitboxes = false, showStates = false;
  var hitboxMat = null, sphereGeo = null, tmp = null, markerMats = {};
  var stats = { spawned: 0, burrowed: 0, eaten: 0, eggs: 0, slain: 0 };
  var STATE_COL = { emerge: 0x808080, wander: 0xffffff, search: 0xff9a30, investigate: 0xffe040, chase: 0xff3030, contact: 0xff3030, waitDoor: 0xb050ff, burrow: 0x606060, eat: 0x40ff60 };
  var SR = SurfaceRules;
  var segs = [], segById = {}, spaceById = {}, staticSolids = [];
  // This frame's solids: climbable ones (props, containers: ground height) and the rest (walls, pillars, closed doors)
  var env = { climb: [], block: [], obst: [] }; // obst: the free-standing blockers (pillars, tall crates) to walk around
  var mat4 = null, qTmp = null, vPos = null, vR = null, vU = null, vF = null, qRoll = null, zAxis = null;

  function init(sc) {
    scene = sc;
    tmp = new THREE.Vector3();
    hitboxMat = new THREE.MeshBasicMaterial({ color: 0xff3030, wireframe: true });
    sphereGeo = new THREE.SphereGeometry(1, 10, 8);
    for (var k in STATE_COL) markerMats[k] = new THREE.MeshBasicMaterial({ color: STATE_COL[k] });
    mat4 = new THREE.Matrix4(); qTmp = new THREE.Quaternion(); qRoll = new THREE.Quaternion();
    // Paint the picked skin's textures for every size band now, so the first spawn of a band doesn't hitch
    var NM = newModel();
    if (NM) [0.5, 0.9, 1.0, 1.2].forEach(function (s) { AstropodSkin.mats(NM.skin, s); });
    vPos = new THREE.Vector3(); vR = new THREE.Vector3(); vU = new THREE.Vector3(); vF = new THREE.Vector3(); zAxis = new THREE.Vector3(0, 0, 1);
    buildSurfaces();
  }

  // 2026-11-24 performance (Laurent: "Astropod skin hitches"): one Astropod of each size band, built as spawn() builds it
  // (model, skin, scale, shadow flags), put in the scene for a warm-up only (game.js puts them in round the run start's
  // Look.warmUp and takes them out): their shaders are built for every light and shadow variant and their skins go to the
  // graphics card then, not on the frame the first Astropod of the run shows (a new shader there: a 167 ms frame in the test
  // browser). Built once and kept (their materials stay in use, so three.js keeps the shaders). CONFIG.astropods.warmProbes.
  var probes = null;
  function warmProbes(on, at) {
    if (!on) { (probes || []).forEach(function (m) { if (m.parent) m.parent.remove(m); }); return 0; }
    var NM = newModel();
    if (!scene || !NM || CONFIG.astropods.warmProbes === false) return 0;
    if (!probes) {
      var C = CONFIG.astropods, bs = typeof C.bodyScale === 'number' ? C.bodyScale : 1;
      probes = AstropodSkin.DEFAULTS.bands.map(function (b, i, B) {
        var lo = i ? B[i - 1].below : C.size.min, hi = Math.min(b.below, C.size.max), size = Math.max(C.size.min, Math.min(C.size.max, (lo + hi) / 2));
        var m = AstropodModel.make(NM.option, { size: size, mats: AstropodSkin.mats(NM.skin, size) });
        m.scale.setScalar(size * bs);
        if (CONFIG.look && CONFIG.look.inGame) m.traverse(function (o) { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
        m.userData.hostile = true; m.userData.warmProbe = true;
        return m;
      });
      if (C.mangler && C.mangler.look && typeof MangleRules !== 'undefined') { // the Mangler form (its own look and materials), as spawn() builds it
        var mg = AstropodModel.make(C.mangler.look.base, { size: 1, mangler: C.mangler.look.option });
        mg.scale.setScalar(bs);
        if (CONFIG.look && CONFIG.look.inGame) mg.traverse(function (o) { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
        mg.userData.hostile = true; mg.userData.warmProbe = true; probes.push(mg);
      }
    }
    probes.forEach(function (m, i) { m.position.set((at ? at.x : 0) + i * 0.5, at ? at.y || 0 : 0, at ? at.z : 0); scene.add(m); });
    return probes.length;
  }

  // Wall segments: between corners, doorways and tall things standing flush with a wall (shelves)
  function buildSurfaces() {
    var SC = CONFIG.astropods.surfaces, S = CONFIG.astropods.size;
    staticSolids = LEVEL.props.concat(LEVEL.containers).map(function (b) {
      return { minX: b.x - b.w / 2, maxX: b.x + b.w / 2, minZ: b.z - b.d / 2, maxZ: b.z + b.d / 2, top: b.h };
    });
    segs = SR.wallSegments(LEVEL, { thickness: CONFIG.level.wallThickness, doorWidth: CONFIG.doors.width, standoff: SC.standoff,
      minLength: 2 * SC.wallEndMargin * S.max + 0.2, blocks: staticSolids, near: 0.6, minClear: SC.wallMinY * S.max });
    segById = {}; segs.forEach(function (sg) { segById[sg.id] = sg; });
    spaceById = LevelGraph.byId(LEVEL);
    env = { climb: staticSolids.filter(function (b) { return SR.climbable(b, SC.climbMax); }), block: [] }; envKey = null; // 2026-11-24: update() sorts them again
  }

  function remove(p) { scene.remove(p.model); scene.remove(p.marker); p.hitMeshes.forEach(function (m) { scene.remove(m); }); }
  function clear() { list.forEach(remove); list = []; }

  // opts.emerge: climb out of its surface first (spawns). opts.t: run time, for the size ramp (Spawner passes it). opts.size: force a size factor (otherwise rolled
  // for the kind of space it spawns in, rules/podsize.js). opts.surface: 'wall' or 'ceiling' to start there
  // (the wall segment nearest (x, z) unless opts.seg names one; opts.y: height on the wall). Heading on a wall: 0 = up.
  function spawn(x, z, heading, opts) {
    opts = opts || {};
    var C = CONFIG.astropods, S = C.size, SC = C.surfaces;
    var sp = LevelGraph.spaceAt(LEVEL, x, z);
    var size = typeof opts.size === 'number' ? Math.max(S.min, Math.min(S.max, opts.size)) : PodSize.roll(S, sp ? sp.kind : 'room', Math.random, opts.t, opts.mangler ? null : opts.late); // opts.late: the map's late-big gate (Spawner, 2026-12-01)
    // 2026-11-18 (Laurent): body = how big it is in the world (model, hitboxes, collision, reach) = size x bodyScale.
    // size alone still sets HP, damage, speed, Armour, colour, sounds, eating and drops.
    var body = size * (typeof C.bodyScale === 'number' ? C.bodyScale : 1);
    var NM = newModel();
    // Round 43: the new model (option, skin by size) or the old one (CONFIG.astropods.model.inGame false)
    // 2026-11-22 Manglers (M3): opts.mangler true builds the ghoul form (CONFIG.astropods.mangler.look); the rest is an Astropod's
    var MG = !!opts.mangler && !!NM && typeof MangleRules !== 'undefined';
    var model = MG ? AstropodModel.make(C.mangler.look.base, { size: size, mangler: C.mangler.look.option })
      : NM ? AstropodModel.make(NM.option, { size: size, mats: AstropodSkin.mats(NM.skin, size) }) : Astropod.make();
    model.scale.setScalar(body);
    if (CONFIG.look && CONFIG.look.inGame) model.traverse(function (o) { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } }); // flashlight shadows
    // Own copies of the materials, so one Astropod can turn red (fire debuff) without the others
    var copies = new Map(), tintable = [];
    model.traverse(function (o) {
      if (!o.material || !o.material.emissive) return;
      if (!copies.has(o.material)) { var c = o.material.clone(); copies.set(o.material, c); tintable.push(c); }
      o.material = copies.get(o.material);
    });
    // Size colour: lighter when small, darker when big (the fire tint uses emissive, so it shows on top).
    // The new skin already paints the exact colour for the size (R174), so only the old model is shifted
    if (!NM) {
      var shade = PodSize.colour(S, size), toward = new THREE.Color(shade.hex);
      tintable.forEach(function (m) { m.color.lerp(toward, shade.amount); });
    }
    model.userData.hostile = true; scene.add(model); // 2026-11-21: the Apex Sight outlines hostile models (look.js outlinePass)
    var boxes = [];
    geo().spheres.concat([{ head: true }]).forEach(function () {
      var m = new THREE.Mesh(sphereGeo, hitboxMat);
      m.visible = showHitboxes; scene.add(m); boxes.push(m);
    });
    var marker = new THREE.Mesh(new THREE.OctahedronGeometry(0.14, 0), markerMats.wander);
    marker.visible = showStates; scene.add(marker);
    var mgHp = MG && C.mangler && C.mangler.hpMul ? C.mangler.hpMul : 1;
    var p = {
      id: nextId++, x: x, z: z, heading: heading, hp: PodSize.maxHp(C.maxHp, size, S) * mgHp, maxHp: PodSize.maxHp(C.maxHp, size, S) * mgHp, // mgHp: CONFIG.astropods.mangler.hpMul (2026-11-27)
      size: size, body: body, speedMul: PodSize.speedMul(S, size), armourBody: PodSize.armourLevel(S, size), armourHead: PodSize.headArmourLevel(S, size, C.armour.head),
      mode: opts.emerge ? 'emerge' : 'wander', modeT: 0,
      target: null, victim: null, memory: 0, pending: null, clickT: -1, clicked: false,
      waiting: false, waitT: 0, unreach: 0, pauseT: Math.random() * 2, stuckT: 0, lastX: x, lastZ: z, lastY: 0,
      model: model, hitMeshes: boxes, marker: marker, t: Math.random() * 10, deadT: 0, biteT: 0, stepT: 0,
      touching: false, space: null, shoveT: 0, shoveX: 0, shoveZ: 0,
      fireT: 0, tintable: tintable, tinted: false,  // fire debuff (brief v0.14, R49)
      afraid: false, fearT: 0, fearFrom: null, fearDir: null, fearTurn: false, // fear of fire (2026-11-11)
      // Surfaces: 'floor' | 'wall' | 'ceiling' | 'air' (dropping or falling dead)
      surf: 'floor', seg: null, y: 0, pitch: 0, gh: 0, gt: 0, gm: 0, vy: 0,
      transT: 0, transDur: 1, fromQ: new THREE.Quaternion(), fromPos: new THREE.Vector3(), recoverT: 0,
      legKey: null, legSurf: 'floor', legSeg: null, via: null, fallFrom: 0, fallTo: 0, snapNext: false, flinchNext: false,
      eaten: 0, eatT: 0, crunchT: 0, eatPrey: null, eatenBy: null, prey: null, huntT: Math.random(), // eating smaller Astropods (2026-11-17)
      // Manglers (M3): bite and door-attack beats, the death swell, why it is at a door, its sight and buzz timers
      mangler: MG, mBite: MG ? MangleRules.biteCreate() : null, mDoor: null, mDeath: null, heardThrough: false, aggro: false,
      sightT: Math.random() * 0.2, buzzT: Math.random() * 0.5, otherT: Math.random() * 0.5, otherPrey: null
    };
    if (sp && opts.surface === 'wall') {
      var seg = (opts.seg && segById[opts.seg]) || SR.nearestSegment(segs, sp.id, x, z, SC.wallEndMargin * body);
      if (seg) {
        var r0 = SR.wallRange(seg, body, SC, 0), u = clamp(SR.uOf(seg, x, z), r0.uMin, r0.uMax), rg = wallInfo(p, seg, u), q = SR.planOf(seg, u);
        p.surf = 'wall'; p.seg = seg; p.x = q.x; p.z = q.z;
        p.y = clamp(typeof opts.y === 'number' ? opts.y : (rg.yMin + rg.yMax) / 2, rg.yMin, rg.yMax);
      }
    } else if (sp && opts.surface === 'ceiling') {
      var mg = CONFIG.level.wallThickness + C.radius * body;
      var cq = SpaceShape.clamp(sp, x, z, mg); p.surf = 'ceiling'; p.x = cq.x; p.z = cq.z; p.y = sp.h;
    }
    if (p.surf === 'floor') { p.y = p.gh = p.gt = p.gm = groundAt(x, z); }
    p.lastY = p.y;
    p.space = spaceOf(p);
    pose(p, p.mode === 'emerge' ? 0.9 * body : 0);
    list.push(p);
    stats.spawned++;
    return p;
  }

  function reset() { clear(); stats = { spawned: 0, burrowed: 0, eaten: 0, eggs: 0, slain: 0 }; }
  // ---- Manglers (M3, 2026-11-22; rules/mangler.js, CONFIG.astropods.mangler.rules) ----
  function MR() { return CONFIG.astropods.mangler.rules; }
  function ALL_OPEN() { return true; } // sound through closed doors (the buzz, a Mangler's own hearing)
  // Its sight (R1273 C): a lit target (ctx.lit(actor)) within 18 m with a clear line from its head; checked 5 times a second
  function manglerSight(p, dt, ctx, plr, pirates) {
    if (hunting(p) || p.mode === 'eat' || !ctx.lit || !ctx.los) return;
    p.sightT -= dt; if (p.sightT > 0) return; p.sightT = 0.2;
    var c = centre(p), R0 = MangleRules.sightRange(MR()), who = [plr].concat(pirates.filter(function (a) { return a.hp > 0; }));
    for (var i = 0; i < who.length; i++) {
      var a = who[i], dx = a.x - p.x, dz = a.z - p.z, d = Math.sqrt(dx * dx + dz * dz);
      if (d > R0) continue;
      var ey = a === plr ? Player.eyeHeight(plr) - 0.2 : (a.y || 0) + (a.height || 1.7) * 0.75;
      if (MangleRules.sees(MR(), d, ctx.los(c.x, c.y, c.z, a.x, ey, a.z), ctx.lit(a))) { perceive(p, a, 0); return; }
    }
  }
  // The screech (R1237): every Mangler within 15 m that can hear it (open doors, or through closed ones within half) comes, aggressive
  function screech(p, ctx) {
    ctx.onEvent('screech', p, 1);
    var from = { id: p.id, x: p.x, z: p.z, mangler: true }, fs = spaceOf(p);
    MangleRules.screech(MR(), from, list.filter(function (q) { return q.mangler && senses(q) && q.mode !== 'eat'; }).map(function (q) {
      return { id: q.id, x: q.x, z: q.z, mangler: true, state: q.mode, ref: q };
    }), function (a, b) {
      var A = { x: a.x, z: a.z, space: fs }, B = { x: b.x, z: b.z, space: spaceOf(b.ref) }, d = NavRules.pathDistance(LEVEL, A, B, ctx.passable);
      if (d <= MR().screech.range) return d;
      return NavRules.pathDistance(LEVEL, A, B, ALL_OPEN) / MR().door.hearShare; // through a closed door: counts double
    }).forEach(function (c) {
      var q = list.filter(function (o) { return o.id === c.id; })[0]; if (!q || hunting(q)) return;
      q.aggro = true; q.heardThrough = false; q.pending = null;
      setMode(q, 'investigate'); q.target = { x: c.x, z: c.z }; q.waitT = 0; q.prey = null; q.victim = p.victim;
    });
  }
  // The buzz (R1235): regular Astropods that are idle within 20 m (walking distance, closed doors pass it) move out of range
  function buzzStep(p, dt, ctx) {
    p.buzzT -= dt; if (p.buzzT > 0) return; p.buzzT = 0.5;
    var B = MR().buzz, ps = spaceOf(p);
    list.forEach(function (q) {
      if (q.mangler || !senses(q) || q.surf === 'air' || q.shaft || B.idle.indexOf(q.mode) < 0) return;
      if (Math.abs(q.x - p.x) > B.range || Math.abs(q.z - p.z) > B.range) return;
      if (q.buzzAway && q.buzzAwayT > 0) return;
      var d = NavRules.pathDistance(LEVEL, { x: p.x, z: p.z, space: ps }, { x: q.x, z: q.z, space: spaceOf(q) }, ALL_OPEN);
      if (MangleRules.buzzReact(MR(), { state: q.mode, mangler: false }, d) !== 'flee') return;
      var goal = buzzGoal(q, p, ctx); if (!goal) return;
      setMode(q, 'wander'); q.target = null; q.pending = null; q.prey = null; q.clicked = false;
      q.roam = { surf: 'floor', x: goal.x, z: goal.z }; q.via = null; q.hopsLeft = null; q.pauseT = 0;
      q.buzzAway = goal; q.buzzAwayT = 6; // s before it can be sent again (it is on its way)
    });
  }
  // Where it goes: a spot in the nearest space it can walk to whose middle is out of the buzz's range (plus the margin)
  function buzzGoal(q, m, ctx) {
    var B = MR().buzz, far = B.range + B.margin, best = null, bestD = Infinity, qs = spaceOf(q), fl = LevelGraph.floorOf ? LevelGraph.floorOf(LEVEL, q.x) : null;
    LEVEL.spaces.forEach(function (sp) {
      if (sp.kind === 'airlock') return;
      var c = SpaceShape.centre(sp);
      if (fl != null && LevelGraph.floorOf(LEVEL, c.x) !== fl) return;
      if (Math.hypot(c.x - m.x, c.z - m.z) < far) return;
      var d = Math.hypot(c.x - q.x, c.z - q.z); if (d >= bestD) return;
      if (sp.id !== qs && NavRules.route(LEVEL, qs, sp.id, ctx.passable) === null) return;
      bestD = d; best = sp;
    });
    return best ? randomPointIn(best.id, 0, 0, 0) : null;
  }
  // Roaches, Leeches and Moths (R1234): an idle Mangler goes for the nearest one it may eat within 8 m and eats it when its mouth
  // is on it. ctx.otherPrey() -> [{ kind, x, y, z, len, water, alive(), kill() }] (game.js)
  function otherPreyStep(p, dt, ctx) {
    if (!ctx.otherPrey) return;
    var E = MR().eat, me = { size: p.size, len: E.bodyLen * p.body, y: p.y || 0 };
    if (p.otherPrey) {
      var o = p.otherPrey;
      if (!o.alive() || (p.mode !== 'investigate' && p.mode !== 'wander') || hunting(p)) { p.otherPrey = null; return; }
      p.target = { x: o.x(), z: o.z() }; if (p.mode !== 'investigate') { setMode(p, 'investigate'); p.waitT = 0; }
      var m = mouth(p), dx = m.x - o.x(), dz = m.z - o.z(), dy = (o.kind === 'moth' ? 0 : m.y - o.y());
      if (dx * dx + dz * dz + dy * dy < E.bite * E.bite * Math.max(1, p.body)) {
        p.otherPrey = null; if (!o.kill()) return;
        p.eaten++; stats.eaten++;
        setMode(p, 'eat'); p.eatPrey = null; p.eatT = CONFIG.astropods.eat.time; p.crunchT = CONFIG.astropods.eat.crunchEvery; p.prey = null; p.pending = null;
        p.target = null; p.touching = false; p.waiting = false;
        if (p.surf === 'floor') p.heading = Math.atan2(o.x() - p.x, o.z() - p.z);
        ctx.onEvent('crunch', p, 1);
      }
      return;
    }
    if (p.mode !== 'wander' && p.mode !== 'search') return;
    p.otherT -= dt; if (p.otherT > 0) return; p.otherT = 0.5;
    var best = null, bestD = E.huntRange;
    ctx.otherPrey().forEach(function (o) {
      var d = Math.hypot(o.x() - p.x, o.z() - p.z); if (d >= bestD) return;
      if (!MangleRules.canEat(MR(), me, { kind: o.kind, len: o.len })) return;
      if (!MangleRules.canReach(MR(), me, { kind: o.kind, y: o.y(), water: o.water })) return;
      var os = LevelGraph.spaceAt(LEVEL, o.x(), o.z()); if (!os) return;
      if (os.id !== spaceOf(p) && NavRules.route(LEVEL, spaceOf(p), os.id, ctx.passable) === null) return;
      bestD = d; best = o;
    });
    if (best) { p.otherPrey = best; setMode(p, 'investigate'); p.waitT = 0; p.target = { x: best.x(), z: best.z() }; }
  }
  // At a closed door in its way: it attacks it when its target went behind it (chasing) or it heard it through it (R1238)
  function doorAttack(p, door, dt, ctx) {
    if (!ctx.doorHit || !door) return false;
    var why = { followed: hunting(p), heard: p.heardThrough };
    if (!ctx.doorWants(door.id, why)) return false;
    var dx = door.x - p.x, dz = door.z - p.z, reach = CONFIG.astropods.doorWaitDistance * p.body + 0.9;
    if (dx * dx + dz * dz > reach * reach) return false;
    if (!p.mDoor || p.mDoor.id !== door.id) p.mDoor = { id: door.id, beat: MangleRules.doorAttackCreate(MR()) };
    var dmg = MangleRules.biteStep(MR().door, p.mDoor.beat, dt, true);
    if (dmg > 0) { p.snapNext = true; if (ctx.doorHit(door.id, dmg, p) === 'broken') { p.mDoor = null; p.heardThrough = false; } }
    if (p.surf === 'floor') p.heading = Math.atan2(dx, dz);
    return true;
  }

  function spaceOf(p) { var s = LevelGraph.spaceAt(LEVEL, p.x, p.z); return s ? s.id : p.space; }
  function fwd(h) { return { x: Math.sin(h), z: Math.cos(h) }; }
  function angleDiff(a, b) { var d = a - b; while (d > Math.PI) d -= 2 * Math.PI; while (d < -Math.PI) d += 2 * Math.PI; return d; }
  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
  function alive(p) { return p.hp > 0 && p.mode !== 'burrow'; }
  // A target that still counts: the player, or a Pirate that is alive
  function validVictim(v) { return !!v && (v === playerRef || v.hp > 0); }
  function senses(p) { return alive(p) && p.mode !== 'emerge'; }
  function hunting(p) { return p.mode === 'chase' || p.mode === 'contact'; }
  // 2026-11-23 (Laurent): Tiny and Small Astropods are timid (CONFIG.astropods.timid): they flee from noise, and attack only on contact
  function timid(p) { var T = CONFIG.astropods.timid; return !!(T && T.on) && !p.mangler && p.size < T.below; }
  // Run from a noise at (sx, sz): to the nearest space it can walk to whose centre is fleeDist away and farther from the noise than it is
  // srcs: the noises it runs from, [{ x, z }]: one (a sound) or two (a shot's impact and the shot's sound, 2026-11-23). It runs along the
  // sum of "away from each"; when they cancel (the two on opposite sides of it) it picks one of the two perpendicular ways at random.
  function fleeDir(p, srcs) {
    var ax = 0, az = 0;
    srcs.forEach(function (q) { var dx = p.x - q.x, dz = p.z - q.z, l = Math.hypot(dx, dz); if (l > 1e-3) { ax += dx / l; az += dz / l; } });
    var al = Math.hypot(ax, az);
    if (al < CONFIG.astropods.timid.cancelBelow) { // opposite sides: either perpendicular to the line between them
      var q0 = srcs[0], dx0 = p.x - q0.x, dz0 = p.z - q0.z, l0 = Math.hypot(dx0, dz0) || 1, sgn = Math.random() < 0.5 ? 1 : -1;
      if (l0 < 1e-3) { var h = Math.random() * 2 * Math.PI; return { x: Math.sin(h), z: Math.cos(h) }; }
      return { x: -dz0 / l0 * sgn, z: dx0 / l0 * sgn };
    }
    return { x: ax / al, z: az / al };
  }
  // Run from the noise(s): to the nearest space it can walk to that lies ahead along the flee way, whose centre is fleeDist from every
  // noise, and whose first doorway does not lie behind it (closed doors: the spot of its own space farthest along the flee way)
  function startFlee(p, srcs, passable) {
    if (!srcs || !srcs.length) return;
    var T = CONFIG.astropods.timid, qs = spaceOf(p), fl = LevelGraph.floorOf ? LevelGraph.floorOf(LEVEL, p.x) : null;
    var a = fleeDir(p, srcs), best = null, bestD = Infinity;
    function ahead(x, z) { return (x - p.x) * a.x + (z - p.z) * a.z; }
    LEVEL.spaces.forEach(function (sp) {
      if (sp.kind === 'airlock' || sp.kind === 'elevator' || sp.id === qs) return;
      var c = SpaceShape.centre(sp), d = Math.hypot(c.x - p.x, c.z - p.z);
      if (fl != null && LevelGraph.floorOf(LEVEL, c.x) !== fl) return;
      if (d >= bestD || ahead(c.x, c.z) < 0.5 * d) return; // within 60 degrees of the flee way
      if (srcs.some(function (q) { return Math.hypot(c.x - q.x, c.z - q.z) < T.fleeDist; })) return;
      var rt = NavRules.route(LEVEL, qs, sp.id, passable); if (rt === null) return;
      var dr = rt[0]; if (dr && dr.x != null && ahead(dr.x, dr.z) < -0.2 * Math.hypot(dr.x - p.x, dr.z - p.z)) return; // the way out lies behind it
      bestD = d; best = sp;
    });
    var g = best ? randomPointIn(best.id, 0, 0, 0) : null;
    if (!g && qs) { for (var i = 0; i < 10; i++) { var q = randomPointIn(qs, 0, 0, 0); if (q && (!g || ahead(q.x, q.z) > ahead(g.x, g.z))) g = q; } }
    if (!g) return;
    if (p.mode !== 'wander') setMode(p, 'wander');
    p.target = null; p.roam = null; p.via = null; p.prey = null; p.floorSrc = null; p.clicked = false; p.pauseT = 0;
    p.flee = { x: g.x, z: g.z, sx: srcs[srcs.length - 1].x, sz: srcs[srcs.length - 1].z, t: T.fleeTime, dir: a }; p.stuckT = 0; p.lastX = p.x; p.lastZ = p.z; p.lastY = p.y;
  }
  // 2026-11-23 (Laurent): a shot lands at (ix, iz), fired from (fx, fz): every calm timid Astropod within impactRange of the landing
  // (walking distance, open doors) runs away from both. The shot's sound was heard a moment before; this replaces that reaction.
  function impact(ix, iz, fx, fz, passable) {
    var T = CONFIG.astropods.timid; if (!T || !T.on) return;
    var is = LevelGraph.spaceAt(LEVEL, ix, iz); if (!is) return;
    list.forEach(function (p) {
      if (!senses(p) || !timid(p) || hunting(p) || p.mode === 'eat') return;
      if (Math.abs(p.x - ix) > T.impactRange || Math.abs(p.z - iz) > T.impactRange) return;
      if (NavRules.pathDistance(LEVEL, { x: ix, z: iz, space: is.id }, { x: p.x, z: p.z, space: spaceOf(p) }, passable) > T.impactRange) return;
      p.pending = { kind: 'flee', srcs: [{ x: ix, z: iz }, { x: fx, z: fz }], t: Math.min(T.impactDelay, p.pending && p.pending.kind === 'flee' ? p.pending.t : 9) };
    });
  }
  function fleeStep(p, dt, passable) {
    var C = CONFIG.astropods, f = p.flee;
    f.t -= dt;
    var g = steerPoint(p, f, passable);
    var tgt = g.through ? { surf: 'floor', x: g.x, z: g.z } : { surf: 'floor', x: f.x, z: f.z };
    var left = g.waiting ? 0 : goTo(p, tgt, C.chaseSpeed * C.timid.fleeSpeedMul * p.speedMul, dt, 0.3);
    if (p.transT <= 0) p.stuckT += dt;
    var stuck = false;
    if (p.stuckT > 1.5) { stuck = Math.abs(p.x - p.lastX) + Math.abs(p.z - p.lastZ) + Math.abs(p.y - p.lastY) < 0.3; p.stuckT = 0; p.lastX = p.x; p.lastZ = p.z; p.lastY = p.y; }
    if (f.t <= 0 || g.waiting || stuck || (!g.through && left <= 0.4)) { p.flee = null; p.target = null; p.roam = null; p.hopsLeft = 0; p.hopT = 0; p.pauseT = 0.4 + Math.random() * 0.8; }
  }
  function setMode(p, m) { if (p.mode !== m) { p.mode = m; p.modeT = 0; } }
  // Near floor level: only these block the player, push each other on the floor, burn in floor fires or get smashed
  // 2026-11-29 (Laurent: "fire doesn't work when on an elevated floor"): measured from the floor under it (a raised floor, stair
  // step or sunk floor, LevelGraph.standBelow), not from 0 m: on The RIG's 3.2 m floors none burned, blocked you or got smashed
  function deckUnder(p) {
    if (p.deckX === p.x && p.deckZ === p.z && p.deckY0 === p.y) return p.deckY;
    p.deckX = p.x; p.deckZ = p.z; p.deckY0 = p.y;
    return (p.deckY = typeof LEVEL !== 'undefined' && LEVEL ? LevelGraph.standBelow(LEVEL, p.x, p.z, p.y) : 0);
  }
  function nearFloor(p) { return (p.surf === 'floor' || p.surf === 'air') && p.y - deckUnder(p) < CONFIG.astropods.surfaces.nearFloorY; }
  function surfaceName(p) { return p.surf === 'floor' && p.y > 0.05 ? 'prop' : p.surf; }

  // ---- Surface geometry ----
  function groundAt(x, z) { // 2026-11-18: a sunk room's floor. 2026-11-24: only the climbable boxes over the point (the highest wins, so order does not matter)
    var L = env.climbGrid ? PropRules.boxesNear(env.climbGrid, x, z, x, z, climbBuf) : env.climb;
    return SR.groundAt(L, x, z, CONFIG.astropods.surfaces.climbMax, LevelGraph.floorAt(LEVEL, x, z));
  }
  // 2026-11-24 performance: pushOut against env.block (pred: only those) near o, in the list's order. Boxes farther than r + PUSH_NEAR m
  // cannot touch o unless a push carries it more than PUSH_NEAR m; if one does, it is done again against the whole list (same answer).
  var climbBuf = [], blockBuf = [], envKey = null, PUSH_NEAR = 2;
  function pushOutNear(o, r, pred) {
    if (!env.blockGrid) { pushOut(o, r, pred ? env.block.filter(pred) : env.block); return; }
    var M = r + PUSH_NEAR, x0 = o.x, z0 = o.z, pos = env.blockPos;
    var near = PropRules.boxesNear(env.blockGrid, x0 - M, z0 - M, x0 + M, z0 + M, blockBuf);
    if (pred) near = near.filter(pred);
    if (near.length > 1) near.sort(function (a, b) { return pos.get(a) - pos.get(b); });
    pushMax = 0; pushOut(o, r, near);
    if (pushMax >= PUSH_NEAR) { o.x = x0; o.z = z0; pushOut(o, r, pred ? env.block.filter(pred) : env.block); }
  }
  // Where this Astropod may be on wall segment seg around u (the floor rises under it where a crate stands flush)
  function wallInfo(p, seg, u) {
    var SC = CONFIG.astropods.surfaces;
    var h = SC.wallEndMargin * p.body, L = env.climb;
    if (env.climbGrid) { // 2026-11-24 performance: only the climbable boxes by this stretch of wall (wallGround keeps the highest, so order does not matter)
      var m = 0.65, x0 = seg.fixed === 'x' ? seg.plane - m : u - h, x1 = seg.fixed === 'x' ? seg.plane + m : u + h, z0 = seg.fixed === 'x' ? u - h : seg.plane - m, z1 = seg.fixed === 'x' ? u + h : seg.plane + m;
      L = PropRules.boxesNear(env.climbGrid, x0, z0, x1, z1, climbBuf);
    }
    return SR.wallRange(seg, p.body, SC, SR.wallGround(seg, u, h, L, SC.climbMax));
  }
  function basisOf(p) { return SR.basis(p.surf === 'air' ? 'floor' : p.surf, p.heading, p.surf === 'floor' ? p.pitch : 0, p.seg); }
  function origin(p) { return { x: p.x, y: p.y, z: p.z }; }
  // Round 43: the new model and its body numbers (CONFIG.astropods.model), or null for the old model
  function newModel() {
    var M = CONFIG.astropods.model;
    return M && M.inGame && typeof AstropodModel !== 'undefined' && typeof AstropodSkin !== 'undefined' && typeof AstropodAnim !== 'undefined' ? M : null;
  }
  function geo() {
    var C = CONFIG.astropods, M = newModel();
    return M ? M.body : { spheres: C.bodySpheres, headRadius: C.headRadius, mouthOffset: C.mouthOffset, mouthUp: C.surfaces.mouthUp, bodyUp: 0.45 };
  }
  // Mouth point in 3D (the bite reaches from any surface)
  function mouth(p) { var G = geo(); return SR.bodyPoint(origin(p), basisOf(p), G.mouthOffset * p.body, G.mouthUp * p.body); }
  function centre(p) { return SR.bodyPoint(origin(p), basisOf(p), 0, geo().bodyUp * p.body); }
  // Heading on the floor plan that matches its current facing (for dropping or falling off)
  function planHeading(p) {
    var b = basisOf(p), l = Math.sqrt(b.fwd[0] * b.fwd[0] + b.fwd[2] * b.fwd[2]);
    if (l > 0.3) return Math.atan2(b.fwd[0], b.fwd[2]);
    if (p.surf === 'wall') { var n = SR.normal(p.seg); return Math.atan2(n[0], n[2]); }
    return p.heading;
  }

  // Model transform from the surface: orientation from (right, up, forward); eased while turning round an edge
  function pose(p, sink, roll, bump) {
    var b = basisOf(p), r = SR.right(b), m = p.model;
    vR.set(r[0], r[1], r[2]); vU.set(b.up[0], b.up[1], b.up[2]); vF.set(b.fwd[0], b.fwd[1], b.fwd[2]);
    mat4.makeBasis(vR, vU, vF);
    qTmp.setFromRotationMatrix(mat4);
    vPos.set(p.x, p.y, p.z);
    if (p.transT > 0) {
      var k = 1 - p.transT / p.transDur; k = k * k * (3 - 2 * k);
      m.quaternion.slerpQuaternions(p.fromQ, qTmp, k);
      m.position.lerpVectors(p.fromPos, vPos, k);
    } else { m.quaternion.copy(qTmp); m.position.copy(vPos); }
    if (sink) m.position.addScaledVector(vU, -sink); // into its surface (climbing out, burrowing)
    if (roll) { qRoll.setFromAxisAngle(zAxis, roll); m.quaternion.multiply(qRoll); }
    if (bump) m.position.y += bump;
  }
  function startTrans(p, dur) { p.fromQ.copy(p.model.quaternion); p.fromPos.copy(p.model.position); p.transT = dur; p.transDur = dur; }

  // Turn round an edge onto another surface (floor <-> wall <-> ceiling) at u along wall segment seg
  function crossTo(p, to, seg, u) {
    var SC = CONFIG.astropods.surfaces, cd = SC.climbDist * p.body, from = p.surf;
    var h = SR.crossHeading(from, to, basisOf(p).fwd, seg);
    var pos = SR.cross(from, to, seg, u, cd, from === 'floor' ? p.y : 0);
    if (to === 'floor') pos.y = groundAt(pos.x, pos.z);
    if (to === 'wall') { var r = wallInfo(p, seg, u); pos.y = clamp(pos.y, r.yMin, r.yMax); }
    startTrans(p, SC.transTime);
    p.surf = to; p.seg = to === 'wall' ? seg : null; p.x = pos.x; p.z = pos.z; p.y = pos.y; p.heading = h; p.pitch = 0; p.via = null;
    if (to === 'floor') { p.gh = p.gt = p.gm = p.y; }
  }

  // Let go of a wall or the ceiling and fall (a ceiling drop, or dying up there). heading: on the floor plan
  function startFall(p, heading) {
    var C = CONFIG.astropods;
    var h = typeof heading === 'number' ? heading : planHeading(p);
    if (p.surf === 'wall') { var q = SR.inwardPoint(p.seg, SR.uOf(p.seg, p.x, p.z), C.radius * p.body + 0.05); p.x = q.x; p.z = q.z; }
    startTrans(p, C.surfaces.dropFlipTime);
    p.surf = 'air'; p.seg = null; p.vy = 0; p.pitch = 0; p.heading = h; p.via = null;
    p.fallFrom = p.y; p.fallTo = groundAt(p.x, p.z); // the drop's progress for the midair coil (R177)
  }
  // Returns true on landing
  function fall(p, dt) {
    p.vy -= CONFIG.astropods.surfaces.dropGravity * dt; p.y += p.vy * dt;
    var g = groundAt(p.x, p.z);
    if (p.y > g) return false;
    p.y = p.gh = p.gt = p.gm = g; p.vy = 0; p.surf = 'floor';
    return true;
  }

  // Position in the current surface's own coordinates: (x, z) on the floor and ceiling, (u, y) on a wall
  function getUV(p) { return p.surf === 'wall' ? [SR.uOf(p.seg, p.x, p.z), p.y] : [p.x, p.z]; }
  function setUV(p, u, v) {
    if (p.surf === 'wall') { var q = SR.planOf(p.seg, u); p.x = q.x; p.z = q.z; p.y = v; }
    else { p.x = u; p.z = v; }
  }

  var pushMax = 0; // the farthest a pushOut carried its point from where it started (pushOutNear)
  function pushOut(o, r, solids) {
    var sx = o.x, sz = o.z;
    for (var it = 0; it < 2; it++) {
      for (var i = 0; i < solids.length; i++) {
        var s = solids[i];
        if (s.active === false) continue;
        var cx = clamp(o.x, s.minX, s.maxX), cz = clamp(o.z, s.minZ, s.maxZ);
        var dx = o.x - cx, dz = o.z - cz, d2 = dx * dx + dz * dz;
        if (d2 >= r * r) continue;
        if (d2 > 1e-10) { var d = Math.sqrt(d2), k = (r - d) / d; o.x += dx * k; o.z += dz * k; }
        else {
          var l = o.x - s.minX, rr = s.maxX - o.x, u = o.z - s.minZ, dn = s.maxZ - o.z, m = Math.min(l, rr, u, dn);
          if (m === l) o.x = s.minX - r; else if (m === rr) o.x = s.maxX + r; else if (m === u) o.z = s.minZ - r; else o.z = s.maxZ + r;
        }
        var mv = Math.max(Math.abs(o.x - sx), Math.abs(o.z - sz)); if (mv > pushMax) pushMax = mv;
      }
    }
  }

  // ---- Senses ----
  // The player is noticed: chase toward where the player is now. Clicks unless it was already hunting.
  // delay: seconds before its click (0 for a direct notice, clickChainDelay when alerted by a click)
  function perceive(p, pl, delay) {
    if (!senses(p)) return;
    if (p.mode === 'eat') endEat(p); // hit while eating: it breaks off (R480)
    p.victim = pl; // who it is after: the player or a Pirate
    p.flee = null;
    p.prey = null;
    var was = hunting(p);
    if (!was) setMode(p, 'chase');
    p.target = { x: pl.x, z: pl.z }; p.memory = 0; p.pending = null;
    if (!was && p.mangler) { p.screechNow = true; p.aggro = true; return; } // M3 (R1237): it screeches, then rushes (no click)
    if (!was && !p.clicked && p.clickT < 0) p.clickT = delay || 0;
  }

  // A sound at (x, z) with radius r, coming from the given spaces (a door sound comes from both sides).
  // pl: the player (a nearby sound means the player is right there).
  // lure: the sound is not the player (a stuck flare): hunters ignore it, and a close one is
  // investigated at the sound, not chased to the player.
  // Hearing uses the floor position below the Astropod (on a wall or the ceiling too).
  // pl: who made the sound: the player, or a Pirate (its footsteps and shots are heard like the player's, R249)
  // via (F5, R650): the sound itself when this is a loud sound heard through the floor from the floor above or below ({ x, z, space }):
  // the Astropod checks the spot over it first, then goes on to the sound if it has a way there, or burrows (game.js onNoise)
  function hear(x, z, r, fromSpaces, pl, passable, lure, via) {
    if (!CONFIG.astropods.noticeBySound || r <= 0) return;
    var C = CONFIG.astropods;
    list.forEach(function (p) {
      if (!senses(p) || p.mode === 'eat') return; // busy eating: deaf to sounds (R480)
      var d = Infinity, ps = spaceOf(p), rr = p.mangler ? MangleRules.hearRange(MR(), r) : r, through = false;
      fromSpaces.forEach(function (s) {
        if (!s) return;
        d = Math.min(d, NavRules.pathDistance(LEVEL, { x: x, z: z, space: s }, { x: p.x, z: p.z, space: ps }, passable));
      });
      if (d > rr && p.mangler) { // M3 (R1238, plan default): a Mangler hears through closed doors within half its range
        var dt0 = Infinity;
        fromSpaces.forEach(function (s) { if (s) dt0 = Math.min(dt0, NavRules.pathDistance(LEVEL, { x: x, z: z, space: s }, { x: p.x, z: p.z, space: ps }, ALL_OPEN)); });
        if (MangleRules.hearsThroughDoor(MR(), r, dt0)) { d = dt0; through = true; }
      }
      if (d > rr) return;
      if (p.mangler) p.heardThrough = through && !lure; // it attacks the door in the way (R1238)
      if (hunting(p)) { if (!lure && (!validVictim(p.victim) || p.victim === pl)) { p.target = { x: pl.x, z: pl.z }; p.memory = 0; } return; } // still on your trail (of whoever it is after)
      if (timid(p)) { // 2026-11-23: a Tiny or Small one runs from it (a new noise far from the one it runs from turns it again)
        if (p.flee && p.flee.t > 1 && Math.hypot(x - p.flee.sx, z - p.flee.sz) < 3) { p.flee.t = C.timid.fleeTime; return; }
        if (p.pending && p.pending.srcs) return; // a shot's impact near it already set where it runs
        p.pending = { kind: 'flee', x: x, z: z, t: C.hearDelay }; return;
      }
      var close = !lure && (d <= C.closeHearRange * (p.mangler ? MR().hearMul : 1) || (p.mangler && p.aggro)); // an aggressive Mangler chases any sound of you
      // React after a short delay; a newer sound replaces an older pending one
      p.pending = { kind: close ? 'chase' : 'investigate', x: close ? pl.x : x, z: close ? pl.z : z, t: C.hearDelay, actor: pl, via: via || null };
    });
  }

  // 2026-11-22 (Laurent, White Flare): every Astropod within r m of (x, z) wants to burrow, whether it looks at the flare or not. Like
  // any burrow it still waits until the player can't see it and it isn't touching anyone (the burrow rule below); it also stops hunting.
  function repel(x, z, r) {
    list.forEach(function (p) {
      if (!alive(p) || p.mode === 'emerge' || p.mode === 'eat' || p.surf === 'air') return;
      var dx = p.x - x, dz = p.z - z; if (dx * dx + dz * dz > r * r) return;
      p.repelT = 0.3; // refreshed every frame while a White Flare burns near it (weapons.js); beats the hunting reset of burrowNow
    });
  }

  // ---- Movement ----
  // Where to head for `target` this frame, routing through doors. Returns { x, z, waiting, door, through }
  // (through: the point is a doorway waypoint, not the target itself)
  function steerPoint(p, target, passable) {
    var mine = spaceOf(p), ts = LevelGraph.spaceAt(LEVEL, target.x, target.z);
    var tspace = ts ? ts.id : mine;
    if (!mine || mine === tspace) return { x: target.x, z: target.z };
    // F4: a shut elevator door counts as a way through while the elevator can be called (unlocked, powered): it waits there and calls the car
    var pp = passable ? function (id) { return passable(id) || (isElevDoor(id) && Elevator.usable(id) && carFits(p, id)); } : null;
    var route = NavRules.route(LEVEL, mine, tspace, pp, LINKS), waiting = false;
    if (!route) { route = NavRules.route(LEVEL, mine, tspace, null, LINKS); waiting = true; }
    if (!route || !route.length) return { x: target.x, z: target.z };
    var d = route[0], other = d.a === mine ? d.b : d.a;
    if (d.kind === 'shaft') return shaftSteer(p, d, mine); // F3: up or down the shaft
    if (d.kind === 'elevator') return elevSteer(p, d, mine); // F4: in the car: stand in it and press
    if (isElevDoor(d.id) && !carFits(p, d.id)) return { x: target.x, z: target.z, waiting: true, door: d, through: true }; // too big for the car: it stays out
    if ((waiting || isElevDoor(d.id)) && passable && !passable(d.id)) {
      var w = NavRules.doorSidePoint(LEVEL, d, mine, CONFIG.astropods.doorWaitDistance * p.body);
      if (isElevDoor(d.id) && (hunting(p) || p.mode === 'investigate')) Elevator.aiCall(d.id); // R620: a chaser left behind calls the car (never a wanderer)
      return { x: w.x, z: w.z, waiting: true, door: d, through: true };
    }
    if (d.seam) { var sq = NavRules.seamPoint(LEVEL, d, mine, other, p.x, p.z, CONFIG.astropods.radius * p.body, NavRules.afterFirst(route, mine, target)); return { x: sq.x, z: sq.z, through: true }; } // 2026-11-18: a seam inside a shaped room (thin slanted strips)
    var lat = d.axis === 'x' ? Math.abs(p.z - d.z) : Math.abs(p.x - d.x);
    var along = d.axis === 'x' ? Math.abs(p.x - d.x) : Math.abs(p.z - d.z);
    if (lat < 0.45 && along < 2.2) { var far = NavRules.doorSidePoint(LEVEL, d, other, 2.0); return { x: far.x, z: far.z, through: true }; }
    var near = NavRules.doorSidePoint(LEVEL, d, mine, 1.6);
    return { x: near.x, z: near.z, through: true };
  }

  // ---- F4 (v1.67, R620): the elevator. The car is a room of its own on each floor; a link joins the cars. ----
  var elevDoors = null;
  function isElevDoor(id) {
    if (typeof Elevator === 'undefined') return false;
    if (!elevDoors) { elevDoors = {}; (LEVEL.doors || []).forEach(function (d) { if (d.elevator) elevDoors[d.id] = true; }); }
    return !!elevDoors[id];
  }
  // How far in from the door line its middle must be so the doors can shut (Doors blockedBy: 0.45 m + its radius)
  function clearOfDoor(p) { return 0.5 + CONFIG.astropods.radius * p.body; } // 0.45 + radius, and 5 cm to spare
  // Does it fit in the car facing in, its head short of the back wall? (bodyCircles: head circle 0.8 + 0.55 m ahead, x size)
  // F5 (R650): can it get from where it is to space `to`: open doors, the shaft, an elevator it can call and fits in
  function canReach(p, to, passable) {
    var mine = spaceOf(p); if (!mine || !to) return false; if (mine === to) return true;
    var pp = function (id) { return (passable ? passable(id) : true) || (isElevDoor(id) && Elevator.usable(id) && carFits(p, id)); };
    return NavRules.route(LEVEL, mine, to, pp, LINKS) !== null;
  }
  function carFits(p, doorId) {
    var C = CONFIG.astropods, head = (Math.max.apply(null, C.bodyCircles) + C.bodyCircleRadius) * p.body;
    return Elevator.depth(doorId) >= clearOfDoor(p) + head;
  }
  // In the car with the route going on to the other floor: just clear of the doorway (on the floor), then press
  function elevSteer(p, link, mine) {
    var e = NavRules.linkEnd(link, mine), other = link.a === mine ? link.b : link.a, sp = spaceById[mine], need = clearOfDoor(p);
    var at = (sp && sp.kind === 'elevator' && Elevator.spot(mine, p.id || 0, need + 0.4)) || e; // it stops 0.25 m short of a goal
    if (sp && sp.kind === 'elevator' && Elevator.inDepth(mine, p.x, p.z) >= need) Elevator.aiPress(mine, other);
    return { x: at.x, z: at.z, through: true };
  }
  // A ride ended: everything in rect (the car it left) moves dx along x to the car on the other floor
  function shiftIn(rect, dx) {
    list.forEach(function (p) {
      if (p.hp <= 0 || !ElevatorRules.inRect(rect, p.x, p.z)) return;
      p.x += dx; if (p.model) p.model.position.x += dx;
      if (p.target && ElevatorRules.inRect(rect, p.target.x, p.target.z, 1)) p.target = { x: p.target.x + dx, z: p.target.z };
      p.via = null; p.avoid = null; p.roam = null; p.waiting = false;
      p.space = spaceOf(p);
      if (p.seg) { // on a wall of the car: the same wall of the car it arrived in
        var ns = SR.nearestSegment(segs, p.space, p.x, p.z, 0);
        if (ns) p.seg = ns; else { p.surf = 'floor'; p.seg = null; p.y = p.gh = p.gt = p.gm = 0; }
      }
    });
  }
  // A ride with you in it starts (R620): chasers and investigators whose target is at the car (within range m) now head for the
  // car on the floor it goes to, so they call it and follow you
  function followRide(rect, dx, range) {
    var cx = (rect.x0 + rect.x1) / 2, cz = (rect.z0 + rect.z1) / 2;
    list.forEach(function (p) {
      if (p.hp <= 0 || ElevatorRules.inRect(rect, p.x, p.z)) return; // the ones in the car ride along anyway
      if (p.target && (hunting(p) || p.mode === 'investigate') && ElevatorRules.inRect(rect, p.target.x, p.target.z, range)) p.target = { x: cx + dx, z: cz };
      if (p.pending && ElevatorRules.inRect(rect, p.pending.x, p.pending.z, range)) { p.pending.x = cx + dx; p.pending.z = cz; }
    });
  }

  // ---- F3 (v1.67): crawling the shaft between two floors (rules/shaft.js). Astropods crawl its walls up and down; partway
  // they move to the other floor's coordinates, like the player. They never fall or take fall damage (R631).
  var LINKS = { links: true };
  function shaftOf(link) { return (LEVEL.shafts || []).filter(function (sh) { return sh.id === link.shaft; })[0] || null; }
  // Head for the shaft; once there, take to its wall. Returns the steering point.
  function shaftSteer(p, link, mine) {
    var sh = shaftOf(link), up = link.a === mine, e = NavRules.linkEnd(link, mine);
    if (!sh || p.surf === 'air' || p.transT > 0) return { x: e.x, z: e.z, through: true };
    var r = up ? sh.lo : ShaftRules.hi(sh), m = up ? 1.5 * p.body : 0.6; // up: at the shaft (its ledges leave little room); down: at the hole's rim
    if (ShaftRules.inRect(r, p.x, p.z, m)) { shaftStart(p, sh, up); return { x: p.x, z: p.z, through: true }; }
    return { x: e.x, z: e.z, through: true };
  }
  function shaftStart(p, sh, up) {
    // The nearest stretch of shaft wall with no ledge against it (lower floor coordinates)
    var x = up ? p.x : p.x - sh.dx, best = null, bu = 0, bd = Infinity, mg = 0.3 * p.body, gaps = [], all = [];
    ShaftRules.wallSegs(sh).forEach(function (sg) {
      var cuts = (sh.ledges || []).filter(function (l) {
        var lo = sg.fixed === 'x' ? l.x0 : l.z0, hi = sg.fixed === 'x' ? l.x1 : l.z1;
        return sg.inward > 0 ? lo - sg.plane < 0.3 : sg.plane - hi < 0.3;
      }).map(function (l) { return sg.fixed === 'x' ? [l.z0, l.z1] : [l.x0, l.x1]; }).sort(function (a, b) { return a[0] - b[0]; });
      var cur = sg.from;
      cuts.concat([[sg.to, sg.to]]).forEach(function (c) { if (c[0] - cur > 2 * mg) gaps.push({ sg: sg, a: cur + mg, b: c[0] - mg }); cur = Math.max(cur, c[1]); });
      all.push({ sg: sg, a: sg.from + mg, b: sg.to - mg });
    });
    // 2026-11-18 fix: going down, prefer a stretch with open floor outside it (where it steps off at the bottom, shaftStep);
    // a stretch facing the room's wall a metre away left it wedged between the ledges and that wall
    var pool = gaps.length ? gaps : all;
    if (!up) { var roomy = pool.filter(function (gp) { return !!stepOff(p, sh, gp.sg, (gp.a + gp.b) / 2); }); if (roomy.length) pool = roomy; }
    pool.forEach(function (gp) { // a wall full of ledges only when there is no free stretch anywhere
      var u0 = clamp(SR.uOf(gp.sg, x, p.z), gp.a, gp.b), q0 = SR.planOf(gp.sg, u0), d = Math.hypot(q0.x - x, q0.z - p.z);
      if (d < bd) { bd = d; best = gp.sg; bu = u0; }
    });
    var seg = up ? best : ShaftRules.upSeg(best, sh), u = bu + (up || seg.fixed === 'x' ? 0 : sh.dx);
    var q = SR.planOf(seg, u);
    startTrans(p, CONFIG.astropods.surfaces.transTime);
    p.surf = 'wall'; p.seg = seg; p.x = q.x; p.z = q.z; p.y = up ? Math.max(p.y, 0.3 * p.body) : -0.3 * p.body; p.heading = up ? 0 : Math.PI; p.pitch = 0; p.via = null;
    p.shaft = { sh: sh, dir: up ? 1 : -1, up: !up, lo: best };
  }
  // 2026-11-18 fix: where it steps off at the bottom of the shaft: out of the shaft's footprint (lower floor wall seg `sg`, at u),
  // clear of the ledges, with room for its body before the lower room's walls; null when there is no such room there
  function stepOff(p, sh, sg, u) {
    var rr = CONFIG.astropods.radius * p.body, q = SR.inwardPoint(sg, u, -(rr + 0.35)), R = sh.room;
    if (!R || q.x < R.x0 + rr || q.x > R.x1 - rr || q.z < R.z0 + rr || q.z > R.z1 - rr) return null;
    return q;
  }
  // One step on the shaft wall. Returns true when it has left the shaft.
  function shaftStep(p, dt) {
    var S = p.shaft, sh = S.sh, F = CONFIG.floorLinks.shaft, C = CONFIG.astropods;
    if (p.transT > 0) return false;
    var v = F.podClimbSpeed * p.size * p.speedMul;
    p.moving = v;
    if (S.dir > 0) {
      p.y += v * dt; p.heading = 0;
      if (!S.up && p.y >= sh.H - F.crossBelow) { p.x += sh.dx; p.y -= sh.H; p.seg = ShaftRules.upSeg(p.seg, sh); S.up = true; p.model.position.x += sh.dx; p.model.position.y -= sh.H; }
      if (S.up && p.y >= -0.05) { // over the rim, onto the floor above
        var N = SR.normal(p.seg), q = SR.inwardPoint(p.seg, SR.uOf(p.seg, p.x, p.z), -(C.radius * p.body + 0.35));
        startTrans(p, C.surfaces.transTime);
        p.surf = 'floor'; p.seg = null; p.x = q.x; p.z = q.z; p.y = p.gh = p.gt = p.gm = 0; p.pitch = 0;
        p.heading = Math.atan2(-N[0], -N[2]); p.shaft = null;
        return true;
      }
    } else {
      p.y -= v * dt; p.heading = Math.PI;
      if (S.up && p.y < -(F.crossBelow + F.hysteresis)) { p.x -= sh.dx; p.y += sh.H; p.seg = S.lo; S.up = false; p.model.position.x -= sh.dx; p.model.position.y += sh.H; }
      if (!S.up && p.y <= groundAt(p.x, p.z) + 0.35 * p.body) { // down at the bottom: onto the floor
        // 2026-11-18 fix: it steps off outward, out of the shaft's footprint (like over the rim at the top): stepping off at the
        // wall's foot put it among the ledges, in gaps as wide as its body, and it wedged there for good
        var off = stepOff(p, sh, p.seg, SR.uOf(p.seg, p.x, p.z));
        if (off) {
          var N2 = SR.normal(p.seg); startTrans(p, C.surfaces.transTime);
          p.surf = 'floor'; p.seg = null; p.x = off.x; p.z = off.z; p.y = p.gh = p.gt = p.gm = groundAt(off.x, off.z); p.pitch = 0;
          p.heading = Math.atan2(-N2[0], -N2[2]); p.via = null; p.shaft = null;
        } else { crossTo(p, 'floor', p.seg, SR.uOf(p.seg, p.x, p.z)); p.shaft = null; }
        return true;
      }
    }
    return false;
  }

  // Does the segment a -> b cross the box grown by r? Returns the entry fraction (0..1) or -1 (slab test)
  function segBox(ax, az, bx, bz, s, r) {
    var t0 = 0, t1 = 1, dx = bx - ax, dz = bz - az;
    var lo = [s.minX - r, s.minZ - r], hi = [s.maxX + r, s.maxZ + r], a = [ax, az], d = [dx, dz];
    for (var i = 0; i < 2; i++) {
      if (Math.abs(d[i]) < 1e-9) { if (a[i] < lo[i] || a[i] > hi[i]) return -1; continue; }
      var u0 = (lo[i] - a[i]) / d[i], u1 = (hi[i] - a[i]) / d[i];
      if (u0 > u1) { var tm = u0; u0 = u1; u1 = tm; }
      t0 = Math.max(t0, u0); t1 = Math.min(t1, u1);
      if (t0 > t1) return -1;
    }
    return t0;
  }
  function firstBlocker(ax, az, bx, bz, list, r) {
    var best = null, bt = 2;
    for (var i = 0; i < list.length; i++) { var t = segBox(ax, az, bx, bz, list[i], r); if (t >= 0 && t < bt) { bt = t; best = list[i]; } }
    return best;
  }
  // Going round obstacles (2026-11-12, Laurent: "if they encounter an obstacle they cannot pass over, go around it, so they don't
  // get stuck on columns"). If the straight line to the goal runs into a free-standing blocker, head for the corner of it that
  // gives the shortest way round (and a clear first leg). The corner is kept until reached, so it never dithers between two.
  function avoidGoal(p, gu, gv) {
    var C = CONFIG.astropods, A = C.avoid, c = getUV(p), list = env.obst;
    if (p.surf === 'ceiling') { var sp = spaceById[p.space]; if (!sp) return null; list = list.filter(function (b) { return b.top === undefined || b.top >= sp.h - 0.05; }); }
    if (!list.length) { p.avoid = null; return null; }
    var r = C.radius * p.body + A.margin;
    var box = firstBlocker(c[0], c[1], gu, gv, list, r);
    if (!box) { p.avoid = null; return null; } // the way is clear
    if (p.avoid && Math.hypot(p.avoid.x - c[0], p.avoid.z - c[1]) > A.reach * p.body && firstBlocker(c[0], c[1], p.avoid.x, p.avoid.z, list, r * 0.9) === null) return p.avoid;
    p.avoid = null;
    var o = r + A.cornerPad, best = null, bestLen = Infinity;
    [[box.minX - o, box.minZ - o], [box.maxX + o, box.minZ - o], [box.minX - o, box.maxZ + o], [box.maxX + o, box.maxZ + o]].forEach(function (k) {
      var first = Math.hypot(k[0] - c[0], k[1] - c[1]);
      if (first < A.reach * p.body) return;                                   // already at this corner: take another
      if (firstBlocker(c[0], c[1], k[0], k[1], list, r * 0.9) !== null) return; // the first leg must be clear
      var len = first + Math.hypot(gu - k[0], gv - k[1]);
      if (len < bestLen) { bestLen = len; best = { x: k[0], z: k[1] }; }
    });
    p.avoid = best;
    return best;
  }

  // Turn toward (gu, gv) in the current surface's coordinates and move at speed; returns distance left
  // S5 (2026-11-18): a walk-in bay (the shuttles, LEVEL.bays from world.js) is closed but for its ramp. On the floor, with the goal
  // in the bay and the Astropod outside it (or the other way round), the way is the point past the ramp's foot first; from
  // the mouth (the ramp's foot and the floor in front of it) it goes straight. null = no bay between them.
  function inRect(r, x, z) { return x > r.x0 && x < r.x1 && z > r.z0 && z < r.z1; }
  function inShuttle(x, z) { var B = LEVEL.bays; if (B) for (var i = 0; i < B.length; i++) if (inRect(B[i].foot, x, z)) return true; return false; } // inside a shuttle's footprint
  function bayWay(x, z, gu, gv) {
    var B = LEVEL.bays; if (!B || !B.length) return null;
    for (var i = 0; i < B.length; i++) {
      var b = B[i], M = b.mouth, inP = inRect(b, x, z), inG = inRect(b.foot, gu, gv); // the goal anywhere in the hull (a sound placed in the nose): through the bay
      if (inP === inG) continue;
      if (x > M.x0 && x < M.x1 && z > M.z0 && z < M.z1) continue; // at the foot of the ramp: straight in (or out)
      return b.door;
    }
    return null;
  }
  function moveUV(p, gu, gv, speed, dt, stopDist, noBay) {
    if (p.wading && p.surf === 'floor') speed *= CONFIG.hazards.flood.podSpeedMul; // R576: slowed in shallow water like the player
    var C = CONFIG.astropods, c = getUV(p), du = gu - c[0], dv = gv - c[1], dist = Math.sqrt(du * du + dv * dv);
    if (dist <= (stopDist || 0.05)) { p.avoid = null; return dist; }
    var bw = p.surf === 'floor' && !noBay ? bayWay(c[0], c[1], gu, gv) : null;
    if (bw) { var bd = Math.hypot(bw.x - c[0], bw.z - c[1]); return dist - (bd - moveUV(p, bw.x, bw.z, speed, dt, 0.05, true)); } // S5: round to the ramp first
    if (p.surf === 'floor' || p.surf === 'ceiling') {
      var way = avoidGoal(p, gu, gv);
      if (way) { // aim at the corner; report the distance left to the real goal
        var wu = way.x - c[0], wv = way.z - c[1], wd = Math.sqrt(wu * wu + wv * wv);
        return dist - (wd - moveStep(p, wu, wv, wd, speed, dt));
      }
    }
    return moveStep(p, du, dv, dist, speed, dt);
  }
  function moveStep(p, du, dv, dist, speed, dt) {
    var C = CONFIG.astropods, c = getUV(p);
    var want = Math.atan2(du, dv), err = angleDiff(want, p.heading);
    var tr = C.turnRate * p.speedMul;
    p.heading += clamp(err, -tr * dt, tr * dt);
    var sp = speed * clamp(Math.cos(err), 0.15, 1), step = Math.min(sp * dt, dist);
    var nu = c[0] + Math.sin(p.heading) * step, nv = c[1] + Math.cos(p.heading) * step;
    if (p.surf === 'floor' && deepWater(nu, nv) && !deepWater(p.x, p.z)) { p.moving = 0; return dist; } // 2026-11-27 (R1686): never into deep water
    setUV(p, nu, nv);
    p.moving = speed;
    return dist - step;
  }

  function goalPlan(t) { return t.surf === 'wall' ? SR.planOf(t.seg, t.u) : { x: t.x, z: t.z }; }

  // Go to a target on any surface of the current space: { surf: 'floor'|'ceiling', x, z } or { surf: 'wall', seg, u, y }.
  // Climbs onto a wall where it meets one, and over onto the ceiling or down to the floor at the wall's edge.
  // Returns the distance left once on the target's surface, Infinity while still getting there.
  function goTo(p, tgt, speed, dt, stop) {
    if (p.transT > 0 || p.recoverT > 0 || p.surf === 'air') return Infinity;
    var SC = CONFIG.astropods.surfaces, cd = SC.climbDist * p.body, m = SC.wallEndMargin * p.body, sid = spaceOf(p);
    if (p.surf !== 'floor') speed *= SC.speedMul;
    var seg, u, gp;
    if (p.surf === 'floor' || p.surf === 'ceiling') {
      if (tgt.surf === p.surf) { p.via = null; return moveUV(p, tgt.x, tgt.z, speed, dt, stop); }
      if (tgt.surf === 'wall' && tgt.seg.space === sid) { seg = tgt.seg; u = tgt.u; }
      else {
        // To get from the floor to the ceiling (or back), cross a wall: the one on the way, picked once
        if (!p.via || p.via.space !== sid) {
          var v = SR.viaSegment(segs, sid, p, goalPlan(tgt), m);
          p.via = v ? { seg: v.seg, u: v.u, space: sid } : null;
        }
        if (!p.via) { gp = goalPlan(tgt); moveUV(p, gp.x, gp.z, speed, dt, stop); return Infinity; } // no wall to climb here
        seg = p.via.seg; u = p.via.u;
      }
      u = clamp(u, seg.from + m, seg.to - m);
      var pu = SR.uOf(seg, p.x, p.z);
      if (SR.inwardDist(seg, p.x, p.z) <= cd + 0.05 && pu >= seg.from + m - 0.05 && pu <= seg.to - m + 0.05) {
        crossTo(p, 'wall', seg, clamp(pu, seg.from + m, seg.to - m));
        return Infinity;
      }
      var foot = p.surf === 'floor' ? SR.planOf(seg, u) : SR.inwardPoint(seg, u, cd * 0.5);
      moveUV(p, foot.x, foot.z, speed, dt, 0.05);
      return Infinity;
    }
    // On a wall
    seg = p.seg;
    var cu = SR.uOf(seg, p.x, p.z), r = wallInfo(p, seg, cu);
    if (tgt.surf === 'wall' && tgt.seg === seg) return moveUV(p, clamp(tgt.u, r.uMin, r.uMax), clamp(tgt.y, r.yMin, r.yMax), speed, dt, stop);
    gp = goalPlan(tgt);
    var gu = clamp(SR.uOf(seg, gp.x, gp.z), r.uMin, r.uMax);
    if (tgt.surf === 'ceiling') {
      if (p.y >= Math.min(r.yMax, seg.h - cd) - 0.03) { crossTo(p, 'ceiling', seg, cu); return Infinity; }
      moveUV(p, gu, r.yMax, speed, dt, 0.02);
    } else { // the floor, or another wall (go down and across)
      if (p.y <= Math.max(r.yMin, r.yMin - SC.wallMinY * p.body + cd) + 0.03) { crossTo(p, 'floor', seg, cu); return Infinity; }
      moveUV(p, gu, r.yMin, speed, dt, 0.02);
    }
    return Infinity;
  }

  // Keep it on its surface: out of walls and tall solids, on top of what it stands on, inside its wall segment
  function constrain(p, dt) {
    var C = CONFIG.astropods, SC = C.surfaces, s = p.body;
    if (p.surf === 'floor') {
      // Each body circle is kept out of walls, so the head and tail don't poke through (and can't push the player through a wall)
      pushOutNear(p, C.radius * s, null);
      bodyCircles(p).forEach(function (c) {
        var o = { x: c.x, z: c.z }; pushOutNear(o, c.r, null);
        p.x += o.x - c.x; p.z += o.z - c.z;
      });
      // Climb over props: feel the height under the head, the middle and the tail, and tilt the body to match
      var L = SC.groundProbe * s, f = fwd(p.heading);
      var up = SC.climbRate * p.speedMul * dt, dn = SC.fallRate * dt;
      function approach(a, b) { return b > a ? Math.min(b, a + up) : Math.max(b, a - dn); }
      p.gh = approach(p.gh, groundAt(p.x + f.x * L, p.z + f.z * L));
      p.gt = approach(p.gt, groundAt(p.x - f.x * L, p.z - f.z * L));
      p.gm = approach(p.gm, groundAt(p.x, p.z));
      p.y = Math.max(p.gm, (p.gh + p.gt) / 2);
      p.pitch = clamp(Math.atan2(p.gh - p.gt, 2 * L), -0.9, 0.9);
    } else if (p.surf === 'ceiling') {
      var sp = spaceById[p.space], mg = CONFIG.level.wallThickness + C.radius * s;
      if (!sp) return;
      var tall = function (b) { return b.top === undefined || b.top >= sp.h - 0.05; }; // 2026-11-24: tested on the boxes near, not the whole list
      pushOutNear(p, C.radius * s, tall);
      bodyCircles(p).forEach(function (c) {
        var o = { x: c.x, z: c.z }; pushOutNear(o, c.r, tall);
        p.x += o.x - c.x; p.z += o.z - c.z;
      });
      // Stay inside its own space: no crawling over a doorway's lintel into the next one
      var cq = SpaceShape.clamp(sp, p.x, p.z, mg); p.x = cq.x; p.z = cq.z; // 2026-11-18: a slanted piece's outline too
      p.y = sp.h;
    } else if (p.surf === 'wall') {
      var u = SR.uOf(p.seg, p.x, p.z), r0 = SR.wallRange(p.seg, s, SC, 0);
      u = clamp(u, r0.uMin, r0.uMax);
      var r = wallInfo(p, p.seg, u);
      setUV(p, u, clamp(p.y, r.yMin, r.yMax));
    }
  }

  // Astropods keep apart from others on the same surface (on the floor only at about the same height)
  function separate(p) {
    var C = CONFIG.astropods;
    if (p.surf === 'air') return;
    for (var j = 0; j < list.length; j++) {
      var q = list[j]; if (q === p || !alive(q) || q.surf !== p.surf) continue;
      if (p.surf === 'floor' && Math.abs(p.y - q.y) > 0.8) continue;
      if (p.surf === 'ceiling' && p.space !== q.space) continue;
      if (p.surf === 'wall' && p.seg !== q.seg) continue;
      var a = getUV(p), b = getUV(q), ex = a[0] - b[0], ez = a[1] - b[1], e2 = ex * ex + ez * ez, min = C.radius * (p.body + q.body);
      if (e2 < min * min && e2 > 1e-8) { var e = Math.sqrt(e2), k = (min - e) / e * 0.5; setUV(p, a[0] + ex * k, a[1] + ez * k); }
    }
  }

  function deepWater(x, z) { var H = LEVEL.hazards; return !!(H && H.length && typeof SwimRules !== 'undefined' && SwimRules.deepFloor(H, x, z)); } // 2026-11-27 (R1686)
  function randomPointIn(spaceId, cx, cz, radius) {
    var s = spaceById[spaceId], m = 1.2;
    if (!s) return { x: cx || 0, z: cz || 0 }; // a body outside every space (a debug spawn): stay put instead of throwing every frame
    if (s.poly) { // 2026-11-18: a slanted piece
      for (var k = 0; k < 30; k++) { var rp = SpaceShape.random(s, m); if (!radius || Math.hypot(rp.x - cx, rp.z - cz) <= radius * 1.42) return rp; }
      return SpaceShape.clamp(s, typeof cx === 'number' ? cx : SpaceShape.centre(s).x, typeof cz === 'number' ? cz : SpaceShape.centre(s).z, m);
    }
    var x0 = s.x0 + m, x1 = s.x1 - m, z0 = s.z0 + m, z1 = s.z1 - m;
    if (radius) { x0 = Math.max(x0, cx - radius); x1 = Math.min(x1, cx + radius); z0 = Math.max(z0, cz - radius); z1 = Math.min(z1, cz + radius); }
    var pt = null;
    for (var t = 0; t < 12; t++) { // 2026-11-27 (Depot stairwells): not over a hole in the floor (a stairwell's fills most of its room)
      pt = { x: x0 + Math.random() * Math.max(0, x1 - x0), z: z0 + Math.random() * Math.max(0, z1 - z0) };
      if (!ShaftRules.inHole(LEVEL.shafts, pt.x, pt.z, 0.5) && !deepWater(pt.x, pt.z)) break; // 2026-11-27: nor on deep water (R1686)
    }
    return pt;
  }

  // A wander target in its space on the floor, a wall or the ceiling (CONFIG.astropods.surfaces.wander weights)
  function pickWander(p, centre, radius) {
    var SC = CONFIG.astropods.surfaces, W = SC.wander, sid = spaceOf(p);
    var cx = centre && centre.x, cz = centre && centre.z;
    var r = Math.random() * (W.floor + W.wall + W.ceiling);
    if (r >= W.floor && r < W.floor + W.wall) {
      var m = SC.wallEndMargin * p.body, cand = SR.inSpace(segs, sid, m);
      if (centre) cand = cand.filter(function (sg) { return SR.segDist(sg, cx, cz, m) <= radius; });
      if (cand.length) {
        var tot = 0; cand.forEach(function (sg) { tot += sg.to - sg.from; });
        var pick = Math.random() * tot, seg = cand[cand.length - 1];
        for (var i = 0; i < cand.length; i++) { pick -= cand[i].to - cand[i].from; if (pick < 0) { seg = cand[i]; break; } }
        var lo = seg.from + m, hi = seg.to - m;
        if (centre) { var cu = clamp(SR.uOf(seg, cx, cz), lo, hi); lo = Math.max(lo, cu - radius); hi = Math.min(hi, cu + radius); }
        var u = lo + Math.random() * Math.max(0, hi - lo), rg = wallInfo(p, seg, u);
        return { surf: 'wall', seg: seg, u: u, y: rg.yMin + Math.random() * (rg.yMax - rg.yMin) };
      }
    } else if (r >= W.floor + W.wall) {
      var q = randomPointIn(sid, cx, cz, radius);
      return { surf: 'ceiling', x: q.x, z: q.z };
    }
    var f = randomPointIn(sid, cx, cz, radius);
    return { surf: 'floor', x: f.x, z: f.z };
  }

  // ---- Roaming (2026-11-13): idle Astropods head for far goals instead of random-walking in place ----
  function goalPoint(g) { return g.surf === 'wall' ? SR.planOf(g.seg, g.u) : { x: g.x, z: g.z }; }
  // Several candidate goals (in its space, or sometimes in another one it can reach); the one farthest from here and from
  // the goals it already visited wins, so it keeps exploring instead of circling.
  function pickRoam(p, passable) {
    var R = CONFIG.astropods.roam, mine = spaceOf(p), others = null, best = null, bs = -1;
    for (var i = 0; i < R.samples; i++) {
      var g = null;
      if (Math.random() < R.otherSpace) {
        if (!others) others = Object.keys(spaceById).filter(function (k) { return spaceById[k].kind !== 'elevator'; }).map(function (k) { return spaceById[k].id; }).filter(function (id) { return id !== mine && NavRules.route(LEVEL, mine, id, passable) !== null; }); // F4: never roams into an elevator car
        if (others.length) { var q = randomPointIn(others[Math.floor(Math.random() * others.length)], 0, 0, 0); g = { surf: 'floor', x: q.x, z: q.z }; }
      }
      if (!g) g = pickWander(p, null, 0);
      var gp = goalPoint(g), s = Math.hypot(gp.x - p.x, gp.z - p.z);
      (p.recent || []).forEach(function (r) { s = Math.min(s, Math.hypot(gp.x - r.x, gp.z - r.z)); });
      if (s > bs) { bs = s; best = g; }
    }
    return best;
  }

  // Random skittering inside its space (or around a point when searching), on any surface
  function wanderStep(p, dt, centre, radius, passable) {
    var C = CONFIG.astropods, B = C.wanderBurst;
    if (p.pauseT > 0) { p.pauseT -= dt; return; }
    if (!centre) { roamStep(p, dt, passable); return; }
    if (!p.target || !p.target.surf) {
      if (!(p.hopsLeft > 0)) { // the burst is over: stop dead, then start a new one
        if (p.hopsLeft === 0) { p.hopsLeft = null; p.pauseT = B.stop[0] + Math.random() * (B.stop[1] - B.stop[0]); return; }
        p.hopsLeft = B.hops[0] + Math.floor(Math.random() * (B.hops[1] - B.hops[0] + 1));
      }
      p.hopsLeft--;
      // A short hop from where it stands (searching: anywhere inside the search circle)
      p.target = centre ? pickWander(p, centre, radius) : pickWander(p, { x: p.x, z: p.z }, B.hopRadius); p.via = null;
    }
    var left = goTo(p, p.target, C.wanderSpeed * B.speedMul * p.speedMul, dt, 0.3);
    // Stuck (a pillar in the way)? pick somewhere else
    if (p.transT <= 0) p.stuckT += dt;
    if (p.stuckT > 1.5) {
      var mv = Math.abs(p.x - p.lastX) + Math.abs(p.z - p.lastZ) + Math.abs(p.y - p.lastY);
      if (mv < 0.3) { p.target = null; p.roam = null; }
      p.stuckT = 0; p.lastX = p.x; p.lastZ = p.z; p.lastY = p.y;
    }
    if (left <= 0.3) p.target = null; // next frame: the next hop of the burst, or the stop
  }

  // Free wandering: bursts of hops (hopTime s each) toward a far goal, a stop after each burst, a new goal on arrival
  function roamStep(p, dt, passable) {
    var C = CONFIG.astropods, B = C.wanderBurst, R = C.roam;
    if (!(p.hopT > 0)) {
      if (!(p.hopsLeft > 0)) { // the burst is over: stop dead, then start a new one
        if (p.hopsLeft === 0) { p.hopsLeft = null; p.pauseT = B.stop[0] + Math.random() * (B.stop[1] - B.stop[0]); return; }
        p.hopsLeft = B.hops[0] + Math.floor(Math.random() * (B.hops[1] - B.hops[0] + 1));
      }
      p.hopsLeft--; p.hopT = R.hopTime[0] + Math.random() * (R.hopTime[1] - R.hopTime[0]);
    }
    p.hopT -= dt;
    if (!p.roam) { p.roam = pickRoam(p, passable); p.via = null; }
    var gp = goalPoint(p.roam), g = steerPoint(p, gp, passable);
    if (g.waiting) { p.roam = null; return; } // a closed door on the way: somewhere else
    var left = goTo(p, g.through ? { surf: 'floor', x: g.x, z: g.z } : p.roam, C.wanderSpeed * B.speedMul * p.speedMul, dt, 0.3);
    if (p.transT <= 0) p.stuckT += dt;
    if (p.stuckT > 1.5) {
      var mv = Math.abs(p.x - p.lastX) + Math.abs(p.z - p.lastZ) + Math.abs(p.y - p.lastY);
      if (mv < 0.3) p.roam = null;
      p.stuckT = 0; p.lastX = p.x; p.lastZ = p.z; p.lastY = p.y;
    }
    if (!g.through && left <= 0.3 && p.roam) { // arrived: remember it, stop, then pick a new goal
      (p.recent = p.recent || []).push({ x: gp.x, z: gp.z }); if (p.recent.length > R.memory) p.recent.shift();
      p.roam = null; p.hopsLeft = 0; p.hopT = 0;
    }
  }

  // Chasing and investigating "use walls and ceilings any time": on each new leg (a new chase or investigation,
  // or a new space) it may take a wall or ceiling route; otherwise it keeps the surface it's on if that still gets
  // it there. t: where it's going (in its space). Returns a goTo target.
  function legTarget(p, t) {
    var SC = CONFIG.astropods.surfaces, sid = spaceOf(p), key = sid + (hunting(p) ? ':h' : ':i');
    if (inShuttle(t.x, t.z)) { p.legKey = null; return { surf: 'floor', x: t.x, z: t.z }; } // S5: into a shuttle only on the floor, up its ramp (no wall or ceiling route over the hull)
    if (p.legKey !== key) {
      p.legKey = key; p.legSeg = null;
      if (Math.random() < SC.routeChance) {
        var seg = Math.random() < SC.routeCeilingShare ? null : SR.nearestSegment(segs, sid, t.x, t.z, SC.wallEndMargin * p.body);
        p.legSurf = seg ? 'wall' : 'ceiling'; p.legSeg = seg;
      } else if (p.surf === 'wall' && SR.inwardDist(p.seg, t.x, t.z) <= SC.wallBiteDist) { p.legSurf = 'wall'; p.legSeg = p.seg; }
      else p.legSurf = p.surf === 'ceiling' ? 'ceiling' : 'floor';
    }
    if (p.legSurf === 'wall') {
      var sg = p.legSeg, u = SR.uOf(sg, t.x, t.z);
      // A wall route runs along the wall to the point nearest the target, then comes down unless the target is right by the wall
      if (p.surf === 'wall' && p.seg === sg && SR.inwardDist(sg, t.x, t.z) > SC.wallBiteDist) {
        var rg = SR.wallRange(sg, p.body, SC, 0);
        if (Math.abs(clamp(u, rg.uMin, rg.uMax) - SR.uOf(sg, p.x, p.z)) < 0.8) p.legSurf = 'floor';
      }
      if (p.legSurf === 'wall') return { surf: 'wall', seg: sg, u: u, y: SC.wallBiteY };
    }
    return { surf: p.legSurf === 'ceiling' ? 'ceiling' : 'floor', x: t.x, z: t.z };
  }

  // ---- Update ----
  // Animate one Astropod. state: a game state name (the new animator's, src/anim/astropod-anim.js); the old model
  // gets its three modes from CONFIG.anim.astropod.states. Edge turns and ceiling drops pass their progress.
  function animPod(p, state, dt) {
    var NM = newModel();
    if (!NM) { Astropod.animate(p.model, p.t, (CONFIG.anim.astropod.states || {})[state] || 'still', dt); return; }
    var opts = { feel: NM.feel, size: p.body, floorY: CONFIG.astropods.model.floorY + LevelGraph.floorAt(LEVEL, p.x, p.z) }; // R182: feet never go under the ship's floor; 2026-11-28 (Laurent: legs missing on lowered floors): a sunk room's floor, not 0 m
    if (p.transT > 0 && p.surf !== 'air') opts.transition = { progress: 1 - p.transT / p.transDur, kind: 'concave' };
    if (state === 'drop') opts.airborne = { progress: p.fallFrom > p.fallTo ? clamp((p.fallFrom - p.y) / (p.fallFrom - p.fallTo), 0, 1) : 1 };
    if (p.snapNext) { AstropodAnim.trigger(p.model, 'click'); p.snapNext = false; }
    if (p.flinchNext) { AstropodAnim.trigger(p.model, 'flinch'); p.flinchNext = false; }
    AstropodAnim.animate(p.model, state, p.t, dt, opts);
    // R182: while it swings round an edge the game turns the whole model about its centre, which can push the long
    // front into the floor; lift it by what is missing (from mesh box corners, so it errs on the high side)
    if (p.transT > 0 && p.surf !== 'air') liftAboveFloor(p, NM.floorY + LevelGraph.floorAt(LEVEL, p.x, p.z)); // 2026-11-18: a sunk room's floor
  }
  var LB = null, LC = null;
  function liftAboveFloor(p, floorY) {
    if (!LB) { LB = new THREE.Box3(); LC = new THREE.Vector3(); }
    p.model.updateMatrixWorld(true);
    var low = Infinity;
    p.model.traverse(function (o) {
      if (!o.isMesh) return;
      if (!o.geometry.boundingBox) o.geometry.computeBoundingBox();
      var b = o.geometry.boundingBox;
      for (var i = 0; i < 8; i++) {
        LC.set(i & 1 ? b.max.x : b.min.x, i & 2 ? b.max.y : b.min.y, i & 4 ? b.max.z : b.min.z).applyMatrix4(o.matrixWorld);
        if (LC.y < low) low = LC.y;
      }
    });
    if (low < floorY) { p.model.position.y += floorY - low; p.model.updateMatrixWorld(true); }
  }
  // An eaten one lasts as long as the eating, then is gone (2026-11-17)
  function corpseTime(p) { return p.eatenBy ? CONFIG.astropods.eat.time : CONFIG.astropods.corpseTime; }
  // A corpse fades out over its last fadeTime s (the old one sank into the floor; R182: nothing goes through it)
  function fadeCorpse(p) {
    var NM = newModel(), C = CONFIG.astropods;
    if (!NM) return;
    var k = clamp((corpseTime(p) - p.deadT) / Math.min(NM.fadeTime, corpseTime(p)), 0, 1);
    p.tintable.forEach(function (m) { if (k < 1 && !m.transparent) { m.transparent = true; m.needsUpdate = true; } m.opacity = k; m.depthWrite = k > 0.5; });
  }

  // ctx: { player, playerSpace, solids, passable(doorId), seen(x, y, z), onEvent(kind, pod, volume) }
  // Returns how many Astropods are touching the player.
  // ---- Fear of fire (2026-11-11) ----
  // The fire area this Astropod touches, or null: floor fires reach Astropods near the floor, wall fires any surface
  // 2026-11-29: a floor fire is on the floor at its own height (f.y): a body on a walkway over it, or on the floor under a burning walkway, is not in it
  function onLevelOf(y, f) { var B = CONFIG.fire.floorBand || [-0.5, 1.2]; return typeof f.y !== 'number' || (y >= f.y + B[0] && y <= f.y + B[1]); }
  function fearZone(p, fires) {
    if (!fires || !fires.length) return null;
    var m = CONFIG.fire.fear.margin + 0.4 * p.body, c = centre(p), best = null, bestD = Infinity;
    for (var i = 0; i < fires.length; i++) {
      var f = fires[i], dx = p.x - f.x, dz = p.z - f.z, d;
      if (f.surf === 'floor') { if (!nearFloor(p) || !onLevelOf(p.y, f)) continue; d = Math.sqrt(dx * dx + dz * dz); }
      else { var dy = c.y - f.y; d = Math.sqrt(dx * dx + dy * dy + dz * dz); }
      if (d < f.r + m && d - f.r < bestD) { bestD = d - f.r; best = f; }
    }
    return best;
  }
  // Move away from the fire area f on the surface it is on: first the opposite way to where it was heading
  // (when that leads out), otherwise straight away from the fire's centre
  function flee(p, f, dt) {
    var C = CONFIG.astropods, FF = CONFIG.fire.fear, speed = C.chaseSpeed * p.speedMul * FF.speedMul, push = FF.push * Math.max(0.6, p.size);
    var c = getUV(p), au, av;
    if (p.surf === 'wall') { au = c[0] - SR.uOf(p.seg, f.x, f.z); av = p.y - (f.surf === 'wall' ? f.y : 0); }
    else { au = p.x - f.x; av = p.z - f.z; }
    var al = Math.sqrt(au * au + av * av);
    if (p.fearTurn) { // the first moment: reverse the heading if that also takes it out of the fire
      var bu = -Math.sin(p.heading), bv = -Math.cos(p.heading);
      p.fearDir = al < 1e-3 || bu * au + bv * av > 0 ? [bu, bv] : [au / al, av / al];
      p.fearTurn = false;
    } else if (al > 1e-3 && p.fearDir && p.fearDir[0] * au + p.fearDir[1] * av < 0) p.fearDir = [au / al, av / al]; // still heading in: straight away
    var du = p.fearDir ? p.fearDir[0] : 1, dv = p.fearDir ? p.fearDir[1] : 0;
    if (p.surf === 'wall') goTo(p, { surf: 'wall', seg: p.seg, u: c[0] + du * push, y: p.y + dv * push }, speed, dt, 0.05);
    else goTo(p, { surf: p.surf, x: p.x + du * push, z: p.z + dv * push }, speed, dt, 0.05);
  }

  // ---- The smoke field (2026-11-20, Laurent; R930 to R938; CONFIG.smoking.field, circles from game.js smokeField) ----
  // Calm = wandering, searching or going to a sound (R930). A calm one inside a repel circle (with a clear line from the smoke,
  // R934) moves away at its wandering pace until it is out, plus repelExtra s (R931); one going to a sound or searching gives that
  // up and wanders. While a PER4M pull circle holds it, it heads to the smoker every pullEvery s, like going to a sound (R935).
  function calmMode(p) { return p.mode === 'wander' || p.mode === 'search' || p.mode === 'investigate'; }
  function smokeStep(p, ctx, dt) {
    var F = CONFIG.smoking && CONFIG.smoking.field, list = ctx.smoke;
    if (!F || !calmMode(p) || !list || !list.length || p.surf === 'air' || p.shaft) { p.smokeAway = null; p.smokeT = 0; return; }
    p.smokeCheckT = (p.smokeCheckT || 0) - dt; p.smokeT = (p.smokeT || 0) - dt;
    if (p.smokeCheckT <= 0) {
      p.smokeCheckT = F.checkEvery;
      var cn = centre(p), ty = p.surf === 'floor' ? (p.y || 0) + F.losY : cn.y;
      var f = SmokeRules.repelAt(list, p.x, p.z, 0, F.wallsBlock && ctx.los ? function (q) { return ctx.los(q.x, q.y, q.z, cn.x, ty, cn.z); } : null);
      if (f) {
        if (!p.smokeAway && p.mode !== 'wander') { setMode(p, 'wander'); p.clicked = false; } // gives up the sound or the search
        if (!p.smokeAway) { p.target = null; p.roam = null; p.via = null; p.prey = null; p.floorSrc = null; }
        p.smokeAway = { x: f.x, z: f.z }; p.smokeT = F.repelExtra;
      }
    }
    if (p.smokeAway && p.smokeT <= 0) { p.smokeAway = null; p.roam = null; p.target = null; } // out: a new wandering goal
    if (p.smokeAway) return;
    p.pullT = (p.pullT || 0) - dt;
    if (p.pullT <= 0) {
      p.pullT = F.pullEvery;
      var g = SmokeRules.pullAt(list, p.x, p.z);
      if (g) { setMode(p, 'investigate'); p.target = { x: g.x, z: g.z }; p.waitT = 0; p.prey = null; p.floorSrc = null; if (p.pending && p.pending.kind !== 'chase') p.pending = null; }
    }
  }
  // Away from the smoke centre f on the surface it is on (on a wall: along it), at its wandering pace
  function smokeMove(p, f, dt) {
    var C = CONFIG.astropods, F = CONFIG.smoking.field, speed = C.wanderSpeed * C.wanderBurst.speedMul * p.speedMul * F.repelSpeedMul, push = F.push * Math.max(0.6, p.size);
    var c = getUV(p), au, av;
    if (p.surf === 'wall') { au = c[0] - SR.uOf(p.seg, f.x, f.z); av = 0; if (Math.abs(au) < 1e-3) au = 1; }
    else { au = p.x - f.x; av = p.z - f.z; }
    var al = Math.sqrt(au * au + av * av);
    if (al < 1e-3) { au = -Math.sin(p.heading); av = -Math.cos(p.heading); al = 1; }
    au /= al; av /= al;
    if (p.surf === 'wall') goTo(p, { surf: 'wall', seg: p.seg, u: c[0] + au * push, y: p.y }, speed, dt, 0.05);
    else goTo(p, { surf: p.surf, x: p.x + au * push, z: p.z + av * push }, speed, dt, 0.05);
  }

  // ---- Eating smaller Astropods (2026-11-17, Laurent, R478 to R486; config CONFIG.astropods.eat) ----
  function eatOn() { var E = CONFIG.astropods.eat; return !!(E && E.on); }
  function canEatPod(p, q) {
    if (q === p || q.hp <= 0 || q.mode === 'burrow' || q.mode === 'emerge' || q.eatenBy) return false;
    if (p.mangler) return MangleRules.canEat(MR(), { size: p.size }, { kind: 'astropod', size: q.size, mangler: q.mangler }); // R1234: any smaller, never a Mangler
    return typeof MangleRules !== 'undefined' ? MangleRules.astropodMayEat(q) && PodSize.canEat(CONFIG.astropods.size, CONFIG.astropods.eat.ratio, p.size, q.size)
      : PodSize.canEat(CONFIG.astropods.size, CONFIG.astropods.eat.ratio, p.size, q.size); // a regular one never eats a Mangler
  }
  function mayEat(p) { return p.mangler || !PodSize.isTiny(CONFIG.astropods.size, p.size); } // a Tiny Mangler still eats what is smaller
  // "Meet": any of its body circles or its mouth touches the other's body (3D, so any surface)
  function meets(p, q) {
    var C = CONFIG.astropods, G = geo(), qc = centre(q), lim = C.bodyCircleRadius * (p.body + q.body) + C.eat.touchMargin;
    var dx0 = p.x - q.x, dz0 = p.z - q.z, far = (Math.max.apply(null, C.bodyCircles.map(Math.abs)) + C.bodyCircleRadius) * p.body + G.mouthOffset * p.body + lim;
    if (dx0 * dx0 + dz0 * dz0 > far * far) return false;
    var o = origin(p), b = basisOf(p), pts = C.bodyCircles.map(function (off) { return SR.bodyPoint(o, b, off * p.body, G.bodyUp * p.body); });
    pts.push(mouth(p));
    return pts.some(function (pt) { var dx = pt.x - qc.x, dy = pt.y - qc.y, dz = pt.z - qc.z; return dx * dx + dy * dy + dz * dz < lim * lim; });
  }
  function findMeal(p) {
    if (!eatOn() || p.surf === 'air' || !alive(p) || !mayEat(p)) return null;
    for (var j = 0; j < list.length; j++) { var q = list[j]; if (canEatPod(p, q) && meets(p, q)) return q; }
    return null;
  }
  // 2026-11-20 (Laurent): a whole Egg Cluster it meets (any of its body circles or its mouth within reach of the cluster's
  // centre) is eaten like a smaller Astropod, without bursting; it counts as one eaten for the drop odds (CONFIG.astropods.eat.eggs)
  function findEgg(p) {
    var E = CONFIG.astropods.eat, EG = E && E.eggs;
    if (!eatOn() || !EG || !EG.on || typeof EggClusters === 'undefined' || !EggClusters.eatable) return null;
    if (p.surf === 'air' || !alive(p) || PodSize.isTiny(CONFIG.astropods.size, p.size)) return null;
    var eggs = EggClusters.eatable(); if (!eggs.length) return null;
    var C = CONFIG.astropods, G = geo(), lim = C.bodyCircleRadius * p.body + EG.reach;
    var far = (Math.max.apply(null, C.bodyCircles.map(Math.abs)) + C.bodyCircleRadius) * p.body + G.mouthOffset * p.body + lim, pts = null;
    for (var i = 0; i < eggs.length; i++) {
      var g = eggs[i], dx0 = p.x - g.x, dz0 = p.z - g.z;
      if (dx0 * dx0 + dz0 * dz0 > far * far) continue;
      if (!pts) { var o = origin(p), b = basisOf(p); pts = C.bodyCircles.map(function (off) { return SR.bodyPoint(o, b, off * p.body, G.bodyUp * p.body); }); pts.push(mouth(p)); }
      if (pts.some(function (pt) { var dx = pt.x - g.x, dy = pt.y - g.y, dz = pt.z - g.z; return dx * dx + dy * dy + dz * dz < lim * lim; })) return g;
    }
    return null;
  }
  function startEatEgg(p, g, ctx, pdist) {
    var E = CONFIG.astropods.eat;
    if (!EggClusters.eat(g.cl, 'pod' + p.id, 'astropod')) return;
    p.eaten++; stats.eaten++; stats.eggs = (stats.eggs || 0) + 1; // R484: counts as one Astropod eaten
    setMode(p, 'eat'); p.eatPrey = null; p.eatT = E.time; p.crunchT = E.crunchEvery; p.prey = null; p.pending = null;
    p.target = null; p.touching = false; p.waiting = false; p.biteT = 0;
    if (p.surf === 'floor') p.heading = Math.atan2(g.x - p.x, g.z - p.z); // faces its meal
    p.flinchNext = false;
    ctx.onEvent('crunch', p, Math.max(0, 1 - pdist / E.crunchRange));
  }
  // One bite kills it [Laurent: "in one hit"]; it is eaten, so no corpse to keep and no drop
  function startEat(p, q, ctx, pdist) {
    var E = CONFIG.astropods.eat;
    if (q.mode === 'eat') endEat(q);
    q.hp = 0; q.mode = 'dead'; q.eatenBy = p; q.pending = null; q.prey = null; q.hitMeshes.forEach(function (m) { m.visible = false; }); q.marker.visible = false;
    p.eaten++; stats.eaten++;
    if (p.mode === 'eat') endEat(p);
    setMode(p, 'eat'); p.eatPrey = q; p.eatT = E.time; p.crunchT = E.crunchEvery; p.prey = null; p.pending = null;
    p.target = null; p.touching = false; p.waiting = false; p.biteT = 0;
    if (p.surf === 'floor') p.heading = Math.atan2(q.x - p.x, q.z - p.z); // faces its meal
    p.flinchNext = false;
    ctx.onEvent('crunch', p, Math.max(0, 1 - pdist / E.crunchRange));
  }
  // Astropod Larvae (2026-11-22, Laurent, R1220; src/larvae.js): a Tiny Astropod that is not hunting goes for a Larva within
  // CONFIG.larvae.larvae.eatRange, and with its mouth on it eats it: head dipped for eatTime, then back to searching. It gains
  // nothing (R1212: no growth, no eaten count, no crunch heard). Gives up after game.podGiveUp s, or when anything else takes over.
  function larvaMeal(p, dt, ctx) {
    var L = CONFIG.larvae, LG = L.game;
    if (!alive(p) || p.surf === 'air' || !PodSize.isTiny(CONFIG.astropods.size, p.size)) { p.larva = null; return; }
    if (p.larva) {
      p.larvaT += dt;
      if (p.mode !== 'investigate' || p.prey || !ctx.larvae.isAlive(p.larva) || p.larvaT > LG.podGiveUp) {
        var gaveUp = p.mode === 'investigate' && !p.prey; p.larva = null;
        if (gaveUp) { setMode(p, 'search'); p.searchCentre = { x: p.x, z: p.z }; p.pauseT = 0.4; p.clicked = false; }
        return;
      }
      p.target = { x: p.larva.x, z: p.larva.z };
      var m = mouth(p), dx = m.x - p.larva.x, dy = m.y - p.larva.y, dz = m.z - p.larva.z;
      if (dx * dx + dy * dy + dz * dz < LG.podReach * LG.podReach) {
        var l = p.larva; p.larva = null;
        if (!ctx.larvae.eat(l, 'astropod ' + p.id)) return;
        setMode(p, 'eat'); p.eatPrey = null; p.eatT = L.larvae.eatTime; p.crunchT = 1e9; p.prey = null; p.pending = null;
        p.target = null; p.touching = false; p.waiting = false; p.biteT = 0;
        if (p.surf === 'floor') p.heading = Math.atan2(l.x - p.x, l.z - p.z);
      }
      return;
    }
    if (p.mode !== 'wander' && p.mode !== 'search') return;
    p.larvaCheck = (p.larvaCheck || 0) - dt;
    if (p.larvaCheck > 0) return;
    p.larvaCheck = 0.5;
    var q = ctx.larvae.podPrey({ x: p.x, y: p.y || 0, z: p.z });
    if (!q) return;
    p.larva = q; p.larvaT = 0;
    setMode(p, 'investigate'); p.waitT = 0; p.target = { x: q.x, z: q.z };
  }
  // Leave the eating state (finished, or broken off). An unfinished meal is gone all the same.
  function endEat(p) { if (p.mode === 'eat') setMode(p, 'wander'); p.eatPrey = null; p.eatT = 0; }
  // R478: the legs of a moving Astropod it could eat, heard within hunt.hearRange walking distance (closed doors block it)
  function listenForPrey(p, dt, passable) {
    var E = CONFIG.astropods.eat, H = E && E.hunt;
    if (!eatOn() || !H || !H.on || p.pending || !mayEat(p)) return;
    p.huntT -= dt;
    if (p.huntT > 0) return;
    p.huntT = H.recheck;
    var best = null, bestD = Infinity, ps = spaceOf(p);
    list.forEach(function (q) {
      if (!canEatPod(p, q) || !(q.moving > 0)) return;
      if (Math.abs(p.x - q.x) > H.hearRange || Math.abs(p.z - q.z) > H.hearRange) return;
      var d = NavRules.pathDistance(LEVEL, { x: q.x, z: q.z, space: spaceOf(q) }, { x: p.x, z: p.z, space: ps }, passable);
      if (d <= H.hearRange && d < bestD) { bestD = d; best = q; }
    });
    if (!best) return;
    if (p.mode !== 'investigate') { setMode(p, 'investigate'); p.waitT = 0; }
    p.prey = best; p.target = { x: best.x, z: best.z };
  }

  function update(dt, ctx) {
    var C = CONFIG.astropods, SC = C.surfaces, plr = ctx.player, pl = plr, R = CONFIG.player.radius, touching = 0;
    var clicks = [], pirates = ctx.pirates || [];
    playerRef = plr;
    // The player's body for bites and brushes: a vertical capsule from the feet to just above the eyes
    var plFoot0 = { x: plr.x, y: plr.y || 0, z: plr.z }, plH0 = Math.max(0.5, Player.eyeHeight(plr) + 0.15 - (plr.y || 0)), plR0 = R;
    var plFoot = plFoot0, plH = plH0;
    function footOf(a) { return a === plr ? plFoot0 : { x: a.x, y: a.y || 0, z: a.z }; }
    function heightOf(a) { return a === plr ? plH0 : a.height; }
    function radiusOf(a) { return a === plr ? plR0 : a.radius; }
    // 2026-11-24 performance: the lists are sorted again only when the solids list (game.js keeps the same array until a door,
    // pane or solid list changes) or the two settings change; Asclepius has tens of thousands of solids
    var SL = ctx.solids;
    if (!envKey || envKey.list !== SL || envKey.n !== SL.length || envKey.climbMax !== SC.climbMax || envKey.maxSize !== C.avoid.maxSize) {
      envKey = { list: SL, n: SL.length, climbMax: SC.climbMax, maxSize: C.avoid.maxSize };
      env = { climb: [], block: [], obst: [] };
      // Doors (the solids with an active flag) are never climbed over, whatever climbMax is
      SL.forEach(function (b) {
        if (typeof b.bottom === 'number') return; // F3: a shaft's walls hang from the lower room's ceiling: they crawl under them
        (b.active === undefined && SR.climbable(b, SC.climbMax) ? env.climb : env.block).push(b);
      });
      // 2026-11-12 (Laurent): free-standing obstacles they cannot climb (pillars, tall crates): walls and doors are left to the routes and to pushOut
      env.obst = env.block.filter(function (b) { return b.active === undefined && !b.edge && Math.max(b.maxX - b.minX, b.maxZ - b.minZ) <= C.avoid.maxSize; }); // F4: a small room's walls (an elevator car) are not pillars
      env.blockGrid = PropRules.boxGrid(env.block, 2, 400); env.climbGrid = PropRules.boxGrid(env.climb, 2, 400);
      env.blockPos = new Map(); env.block.forEach(function (b, k) { env.blockPos.set(b, k); });
    }
    for (var i = list.length - 1; i >= 0; i--) {
      var p = list[i];
      // 2026-11-28 (Laurent: "Astropods are invisible sometimes"): the drawing cull runs for every Astropod first, so the early
      // ways out below (falling, dropping, emerging, swelling, dead) no longer keep a model hidden from an earlier frame
      // (one killed out of sight stayed an undrawn corpse after you walked up to it). Uses last frame's pose.
      if (!p.blasted) cullPod(p, dt, ctx.view);
      p.t += dt; p.modeT += dt; p.moving = 0;
      if (p.buzzAwayT > 0) { p.buzzAwayT -= dt; if (p.buzzAwayT <= 0) p.buzzAway = null; }
      if (p.transT > 0) p.transT = Math.max(0, p.transT - dt);
      if (p.recoverT > 0) p.recoverT = Math.max(0, p.recoverT - dt);
      if (p.fireT > 0) p.fireT = Math.max(0, p.fireT - dt);
      // Shallow water (R574, R576): on the floor in it, it is slowed (moveUV) and any fire on it goes out with a hiss
      p.wading = p.surf === 'floor' && typeof Hazards !== 'undefined' && !!Hazards.floodAt(p.x, p.z, p.y); // 2026-11-18: feet height (a sunk room's floor is below 0)
      if (p.wading && p.fireT > 0) { p.fireT = 0; Hazards.waterBlocksFire(p.x, p.z, 0); }
      tint(p);
      pl = plr; R = plR0; plFoot = plFoot0; plH = plH0;
      var pdx = p.x - pl.x, pdz = p.z - pl.z, pdist = Math.sqrt(pdx * pdx + pdz * pdz);
      var sdist = ctx.soundDist && LEVEL.floors && LEVEL.floors.length > 1 ? ctx.soundDist(p) : pdist; // F5: on the other floor, along the way through an opening
      var vol = Math.max(0, 1 - sdist / C.skitterSoundRange); // sounds are heard from the player's seat whoever the Astropod is after

      if (p.hp <= 0) {
        if (p.mDeath && !p.mDeath.done) { // M3 (R1233): a 0.3 s swell, then the blast; nothing is left to fade
          var ev0 = MangleRules.deathStep(MR(), p.mDeath, dt);
          pose(p); animPod(p, 'dead', dt);
          if (typeof AstropodAnim !== 'undefined') AstropodAnim.swell(p.model, Math.min(1, p.mDeath.t / MR().blast.swell), p.t + p.mDeath.t);
          if (ev0 === 'blast') { p.model.visible = false; p.blasted = true; ctx.onEvent('blast', p, 1); }
          else continue; // swelling where it died
        }
        if (p.blasted) { p.deadT += dt; p.marker.visible = false; if (p.deadT > 0.2) { remove(p); list.splice(i, 1); } continue; }
        if (p.shaft) { // F3: killed on the shaft wall: it falls down the shaft (in the lower floor's coordinates)
          if (p.shaft.up) { p.x -= p.shaft.sh.dx; p.y += p.shaft.sh.H; p.seg = p.shaft.lo; }
          p.shaft = null;
        }
        // Dead on a wall or the ceiling: it falls off first
        if (p.surf === 'wall' || p.surf === 'ceiling') startFall(p);
        if (p.surf === 'air') { fall(p, dt); pose(p); animPod(p, newModel() ? 'dead' : 'still', dt); continue; }
        p.deadT += dt;
        // New model: it curls up on its side by itself (R178) and fades; the old one flips over and sinks
        if (newModel()) { pose(p); animPod(p, 'dead', dt); fadeCorpse(p); }
        else {
          pose(p, 0, Math.min(Math.PI * 0.9, p.deadT * 5), p.deadT < 0.4 ? 0.5 * Math.sin(p.deadT / 0.4 * Math.PI) : -Math.max(0, p.deadT - 1.5) * 0.4);
          animPod(p, 'still', dt);
        }
        p.marker.visible = false;
        if (p.deadT > corpseTime(p)) { remove(p); list.splice(i, 1); }
        continue;
      }
      if (p.mode === 'burrow') {
        pose(p, 0.9 * p.body * Math.min(1, p.modeT / C.burrowTime));
        animPod(p, 'burrow', dt);
        if (p.modeT >= C.burrowTime) { remove(p); list.splice(i, 1); stats.burrowed++; }
        continue;
      }
      if (p.mode === 'emerge') {
        pose(p, 0.9 * p.body * (1 - Math.min(1, p.modeT / C.emergeTime)));
        animPod(p, 'emerge', dt);
        if (p.modeT >= C.emergeTime) { setMode(p, 'wander'); p.target = null; }
        updateMarker(p);
        continue;
      }
      // Dropping from the ceiling: falls, rights itself on the way, short recovery after landing
      if (p.surf === 'air') {
        if (fall(p, dt)) {
          p.recoverT = SC.dropRecover; p.legSurf = 'floor';
          // Landing warning (R60): sound only, not a noise Astropods hear
          ctx.onEvent('dropLand', p, Math.max(0, 1 - pdist / SC.dropLandRange));
        }
        pose(p); animPod(p, p.surf === 'air' ? 'drop' : 'still', dt); updateMarker(p);
        continue;
      }

      // Eating smaller Astropods (2026-11-17, Laurent): meeting one it can eat kills it at once, whatever it was doing (R479)
      if (p.mode !== 'eat' && p.recoverT <= 0) { var food = findMeal(p); if (food) startEat(p, food, ctx, pdist); else { var egg = findEgg(p); if (egg) startEatEgg(p, egg, ctx, pdist); } } // + Egg Clusters (2026-11-20)
      if (p.mode === 'eat') {
        var EA = C.eat;
        if (p.afraid || p.shoveT > 0 || p.stunT > 0) endEat(p); // fire, a shove or a stun breaks it off (R480)
        else {
          p.eatT -= dt; p.crunchT -= dt;
          if (p.crunchT <= 0 && p.eatT > 0.1) { p.crunchT = EA.crunchEvery; ctx.onEvent('crunch', p, Math.max(0, 1 - pdist / EA.crunchRange)); }
          if (p.eatT <= 0) { endEat(p); setMode(p, 'search'); p.searchCentre = { x: p.x, z: p.z }; p.pauseT = 0.4; p.clicked = false; }
        }
      }
      // R478 (Laurent): an idle big one listens for the legs of a smaller one it could eat, and goes to it
      if (p.mode === 'wander' || p.mode === 'search' || (p.mode === 'investigate' && p.prey)) listenForPrey(p, dt, ctx.passable);
      if (ctx.larvae) larvaMeal(p, dt, ctx); // 2026-11-22 (R1220): a calm Tiny Astropod eats Astropod Larvae
      if (p.mangler) { manglerSight(p, dt, ctx, plr, pirates); buzzStep(p, dt, ctx); otherPreyStep(p, dt, ctx); } // M3 Manglers

      // Brushing against it wakes it [FIXED]: the player, or a Pirate (R249: "if an Astropod touches a Pirate, it will attack it")
      if (!hunting(p) && p.mode !== 'eat') {
        if (touchesBody(p, plFoot, plH, R + 0.1)) perceive(p, pl, 0);
        else for (var pi = 0; pi < pirates.length; pi++) {
          var pa = pirates[pi];
          if (pa.hp > 0 && touchesBody(p, footOf(pa), pa.height, pa.radius + 0.1)) { perceive(p, pa, 0); break; }
        }
      }
      // From here on, the actor it is after: its victim while it lives, else the player
      if (p.victim && p.victim !== plr && validVictim(p.victim) && pirates.indexOf(p.victim) >= 0) {
        pl = p.victim; R = pl.radius; plFoot = footOf(pl); plH = pl.height;
        pdx = p.x - pl.x; pdz = p.z - pl.z; pdist = Math.sqrt(pdx * pdx + pdz * pdz);
      }

      // A sound heard a moment ago: react now
      if (p.pending) {
        p.pending.t -= dt;
        if (p.pending.t <= 0) {
          var pe = p.pending; p.pending = null;
          if (pe.kind === 'chase') perceive(p, pe.actor || pl, 0);
          else if (pe.kind === 'flee') startFlee(p, pe.srcs || [{ x: pe.x, z: pe.z }], ctx.passable); // 2026-11-23: timid
          else { setMode(p, 'investigate'); p.target = { x: pe.x, z: pe.z }; p.waitT = 0; p.prey = null; p.floorSrc = pe.via || null; } // F5: floorSrc, the sound on the other floor
        }
      }

      if (p.screechNow) { p.screechNow = false; p.snapNext = true; screech(p, ctx); } // M3 (R1237)
      // Click (once per alert) and pass the alert on
      if (p.clickT >= 0) {
        p.clickT -= dt;
        if (p.clickT < 0) { p.clicked = true; p.snapNext = true; clicks.push(p); ctx.onEvent('click', p, vol); }
      }

      var anim = p.mode === 'investigate' || p.mode === 'search' ? p.mode : hunting(p) ? 'chase' : 'wander', wasWaiting = p.waiting;
      p.touching = false; p.waiting = false;
      // Fear of fire [Laurent, 2026-11-11: "all enemies are afraid of fire ... going in the opposite direction until they
      // are out of a fire area"]: touching a fire area, it turns away from it; once clear it keeps going for fear.extra s,
      // then carries on in its mode (a chaser keeps chasing, so fire works as a barrier)
      var FZ = p.mangler && !MangleRules.fearsFire(MR()) ? null : fearZone(p, ctx.fires); // M3: a Mangler is not afraid of fire (R1236)
      if (FZ) { p.fearT = CONFIG.fire.fear.extra; p.fearFrom = FZ; if (!p.afraid) { p.afraid = true; p.fearTurn = true; } }
      else if (p.fearT > 0) p.fearT -= dt;
      else p.afraid = false;
      if (p.stunT > 0) p.stunT -= dt;
      smokeStep(p, ctx, dt); // 2026-11-20: the smoke field (R930 to R938)
      if (p.flee && p.mode !== 'wander') p.flee = null; // 2026-11-23: it stopped running (ate, investigated, was touched)
      if (p.stunT > 0 && p.surf !== 'air') { // 2026-11-17 Shock Rounds: frozen in place, no bites (p.touching stays false)
        anim = 'flinch';
      } else if (p.shoveT <= 0 && p.afraid && p.surf !== 'air') {
        flee(p, p.fearFrom, dt);
        anim = 'chase';
      } else if (p.mode === 'eat') {
        anim = 'eat'; // stands over the body (it faced it when it bit)
      } else if (p.shoveT > 0) {
        var sd = Math.min(p.shoveT, dt);
        if (p.surf === 'floor') { p.x += p.shoveX * sd; p.z += p.shoveZ * sd; } // on a wall or the ceiling it just flinches
        p.shoveT -= dt;
        anim = 'flinch';
      } else if (p.shaft) { // F3: crawling the shaft (bites still land on whoever is right there)
        if (hunting(p)) {
          var mdS = SR.capsuleDist(mouth(p), plFoot, plH); p.touching = p.recoverT <= 0 && mdS < R + C.contactReach * p.body;
          if (p.touching) { anim = 'contact'; if (pl === plr) touching++; }
        }
        if (!p.touching) shaftStep(p, dt);
        if (!p.touching) anim = 'chase';
      } else if (p.flee && !hunting(p) && p.mode === 'wander') { // 2026-11-23: a timid one running from a noise
        fleeStep(p, dt, ctx.passable);
        anim = 'chase';
      } else if (p.smokeAway && !hunting(p)) { // 2026-11-20: moving away from the smoke (R931)
        smokeMove(p, p.smokeAway, dt);
      } else if (hunting(p) || p.mode === 'investigate') {
        if (!p.target || p.target.surf) p.target = { x: pl.x, z: pl.z };
        if (p.mangler && hunting(p) && !MangleRules.givesUp(MR())) { p.target = { x: pl.x, z: pl.z }; p.memory = 0; } // M3 (R1236): it never loses the trail
        // Bites from any surface: the mouth (in 3D) within reach of the player's body
        var mouthDist = SR.capsuleDist(mouth(p), plFoot, plH);
        var reach = C.contactReach * p.body;
        p.touching = hunting(p) && p.recoverT <= 0 && mouthDist < R + reach;
        if (p.touching) { p.target = { x: pl.x, z: pl.z }; p.memory = 0; }
        else p.memory += dt;
        var g = steerPoint(p, p.target, ctx.passable);
        // Doorways are passed on the floor; inside its space it may use walls and the ceiling
        var tgt = g.through ? { surf: 'floor', x: g.x, z: g.z } : legTarget(p, g);
        var speed = (hunting(p) || (p.mangler && p.aggro) ? C.chaseSpeed : C.investigateSpeed) * p.speedMul; // M3: an aggressive Mangler rushes
        if (g.waiting) {
          p.waiting = true; anim = 'waitDoor';
          p.waitT = wasWaiting ? p.waitT + dt : 0;
          if (g.door && isElevDoor(g.door.id) && Elevator.coming(g.door.id)) p.waitT = Math.min(p.waitT, 1); // F4: the car it called is on its way: keep waiting
          if (p.mangler && doorAttack(p, g.door, dt, ctx)) { anim = 'contact'; p.waitT = 0; } // M3 (R1238): it breaks the door
          else goTo(p, tgt, speed, dt, 0.25);
          if (p.waitT >= C.doorGiveUp && !(p.mangler && hunting(p))) { setMode(p, 'wander'); p.target = null; p.clicked = false; p.heardThrough = false; p.aggro = false; } // a chasing Mangler never gives up
        } else {
          // A chaser that has perceived nothing for chaseMemory s has lost the trail: it slows to investigate speed
          if (hunting(p) && p.memory >= C.chaseMemory) speed = C.investigateSpeed * p.speedMul;
          // On the ceiling over the player: let go and drop
          if (hunting(p) && p.surf === 'ceiling' && p.transT <= 0 && pdist < SC.dropRange && !inShuttle(pl.x, pl.z)) { // S5: never through a shuttle's roof
            startFall(p, Math.atan2(pl.x - p.x, pl.z - p.z));
            ctx.onEvent('drop', p, vol);
          } else if (!(hunting(p) && mouthDist < R + reach * 0.5)) goTo(p, tgt, speed, dt, 0.25);
          var tdx = p.target.x - p.x, tdz = p.target.z - p.z, tdist = Math.sqrt(tdx * tdx + tdz * tdz);
          // Reached the spot and the player isn't there: search around it
          if (!p.touching && !p.larva && tdist < 1.2 && pdist > 2.2) { // 2026-11-22: not while going for a Larva (it walks right up to it)
            // F5 (R650, Laurent 2026-11-18): at the spot over (under) a sound heard through the floor: a way to the sound itself (the
            // shaft, an elevator it can use, open doors): it goes on to it; none: it burrows (out of sight, like any burrow)
            var fs = p.mode === 'investigate' ? p.floorSrc : null; p.floorSrc = null;
            if (fs && canReach(p, fs.space, ctx.passable)) p.target = { x: fs.x, z: fs.z };
            else { if (fs) p.burrowNow = true; setMode(p, 'search'); p.searchCentre = p.target; p.target = null; p.pauseT = 0.4; }
          }
        }
        if (hunting(p)) { setMode(p, p.touching ? 'contact' : 'chase'); p.burrowNow = false; p.floorSrc = null; }
        if (p.touching) { anim = 'contact'; if (pl === plr) touching++; } // only bites on the player count for the player's damage
      } else if (p.mode === 'search') {
        wanderStep(p, dt, p.searchCentre, C.searchRadius);
        if (p.modeT >= C.searchTime) { setMode(p, 'wander'); p.target = null; p.clicked = false; p.aggro = false; p.heardThrough = false; }
      } else { // wander
        wanderStep(p, dt, undefined, undefined, ctx.passable);
      }

      // Each other, then walls, tall solids, closed doors and the edges of its surface
      separate(p);
      if (!p.shaft) constrain(p, dt); // F3: on the shaft wall it may be under the floor above (the shaft is not its space's wall)
      p.space = spaceOf(p);

      // Burrowing away: can't reach the player for burrowAfter s, out of sight, not touching [FIXED: R2 a, R13]
      var tgtSpace = pl === plr ? ctx.playerSpace : ((LevelGraph.spaceAt(LEVEL, pl.x, pl.z) || {}).id || null);
      var reachable = !p.space || !tgtSpace || NavRules.route(LEVEL, p.space, tgtSpace, ctx.passable, LINKS) !== null; // F3: the shaft counts
      p.unreach = reachable || p.touching || (p.mangler && hunting(p)) ? 0 : p.unreach + dt; // M3: a chasing Mangler never burrows away; 2026-11-26: no Mangler ever does (MangleRules.burrows)
      var cn = centre(p);
      if (p.repelT > 0) p.repelT -= dt;
      if ((!p.mangler || MangleRules.burrows(MR())) && (p.unreach >= C.burrowAfter || (p.burrowNow && !hunting(p)) || p.repelT > 0) && !p.touching && p.surf !== 'air' && p.mode !== 'eat' && !ctx.seen(cn.x, cn.y, cn.z)) { // F5: burrowNow (R650)
        setMode(p, 'burrow'); p.hitMeshes.forEach(function (mm) { mm.visible = false; }); p.marker.visible = false;
        ctx.onEvent('burrow', p, vol);
        continue;
      }

      if (p.mangler) { // M3 (R1232): a flat 10 every 1.5 s (game.js applies it; the Pirate drain uses manglerBitersOf)
        if (MangleRules.biteStep(MR(), p.mBite, dt, p.touching) > 0) ctx.onEvent(pl === plr ? 'bite' : 'biteOther', p, 1);
      } else if (p.touching) {
        p.biteT -= dt;
        if (p.biteT <= 0) { p.biteT = C.bitePeriod; ctx.onEvent(pl === plr ? 'bite' : 'biteOther', p, 1); }
      } else p.biteT = 0;
      // M4 Manglers: the buzz, one stretch every buzzEvery s while it lives (the game places it and skips it out of range)
      if (p.mangler) { p.buzzSndT = (p.buzzSndT == null ? Math.random() * 0.3 : p.buzzSndT) - dt; if (p.buzzSndT <= 0) { p.buzzSndT = CONFIG.audio.mangler.buzzEvery; ctx.onEvent('buzz', p, 1); } }
      // Leg sounds: you can hear them coming. M4: a Mangler's footfalls come at uneven gaps (tripping over itself), shorter when it rushes
      if (p.mangler && p.moving && vol > 0) {
        p.stepT -= dt;
        if (p.stepT <= 0) { // the recording's steps in order, looping from a random one (CONFIG.audio.sampleMangler.steps); faster when it rushes
          var SM = CONFIG.audio.sampleMangler.steps, on = SM.onsets, wsM = C.wanderSpeed * C.wanderBurst.speedMul * p.speedMul, k = Math.min(SM.rushMax, Math.max(0.8, p.moving / wsM));
          if (p.stepIdx == null || p.stepIdx >= on.length) p.stepIdx = Math.floor(Math.random() * on.length);
          var i0 = p.stepIdx, gap = ((i0 + 1 < on.length ? on[i0 + 1] : SM.end) - on[i0]) / k;
          p.stepPiece = { from: on[i0], len: gap }; p.stepIdx = i0 + 1 < on.length ? i0 + 1 : null; p.stepT = gap;
          ctx.onEvent('mStep', p, 1);
        }
      } else if (p.moving && vol > 0) {
        var ws = C.wanderSpeed * p.speedMul;
        p.stepT -= dt * p.moving / ws;
        if (p.stepT <= 0) { p.stepT = 0.35; p.stepEvery = 0.35 * ws / Math.max(p.moving, 0.2 * ws); ctx.onEvent('skitter', p, vol * (p.moving > ws ? 1 : 0.4)); } // stepEvery: real s to the next group (sound only, R295)
      }

      // The old model only knows still / skitter / reared: a state that isn't moving stands still
      if (!newModel() && !p.moving && anim !== 'contact' && anim !== 'flinch') anim = 'still';
      pose(p);
      animPod(p, anim, dt);
      updateMarker(p);
    }

    // Click chain: every Astropod within clickRange (walking distance, open doors only) notices the player too
    clicks.forEach(function (c) {
      list.forEach(function (q) {
        if (q === c || !senses(q) || hunting(q) || q.mode === 'eat') return;
        var d = NavRules.pathDistance(LEVEL, { x: c.x, z: c.z, space: spaceOf(c) }, { x: q.x, z: q.z, space: spaceOf(q) }, ctx.passable);
        if (d > CONFIG.astropods.clickRange) return;
        if (timid(q)) { var cv = validVictim(c.victim) ? c.victim : plr; q.pending = { kind: 'flee', x: cv.x, z: cv.z, t: CONFIG.astropods.clickChainDelay }; return; } // 2026-11-23: it runs from the fight
        perceive(q, validVictim(c.victim) ? c.victim : plr, CONFIG.astropods.clickChainDelay);
      });
    });

    if (showHitboxes) updateHitMeshes();
    return touching;
  }

  // Drawing cull (CONFIG.astropods.cull): far, or behind a wall, means the model is not drawn; small parts go at range.
  // ctx.view = { x, y, z (the eye), los(x, y, z) -> clear line from the eye }. It changes how it is drawn, never what it does.
  function cullPod(p, dt, view) {
    var K = CONFIG.astropods.cull, m = p.model;
    if (!K || !K.on || !view) { if (!m.visible) m.visible = true; if (p.lodHidden) lod(p, false); return; }
    var c = centre(p), fc = view.fold ? view.fold(c) : c, dx = fc.x - view.x, dz = fc.z - view.z, d = Math.sqrt(dx * dx + dz * dz) || 0.001; // F3: seen through a shaft's hole
    if (d > (window.Look && Look.fogFar ? Look.fogFar() : CONFIG.look.fogFar) + K.farMargin) { m.visible = false; return; } // R370b: the fog moves with a + Range light
    if (d < K.alwaysNear) { m.visible = true; lod(p, false); return; }
    p.cullT = (p.cullT || 0) - dt;
    if (p.cullT <= 0 || p.cullSee === undefined) {
      p.cullT = K.recheck + (p.id % 5) * 0.02;
      var r = p.body * K.halfWidth, lx = -dz / d * r, lz = dx / d * r;
      p.cullSee = view.los(c.x, c.y, c.z) || view.los(c.x + lx, c.y, c.z + lz) || view.los(c.x - lx, c.y, c.z - lz) || view.los(c.x, c.y + r, c.z);
    }
    m.visible = p.cullSee;
    lod(p, d > K.lodDist);
  }
  function lod(p, hide) {
    if (!!p.lodHidden === hide) return;
    if (!p.lodList) { p.lodList = []; var names = CONFIG.astropods.cull.lodParts; p.model.traverse(function (o) { if (o.isMesh && names.indexOf(o.name) >= 0) p.lodList.push(o); }); }
    p.lodList.forEach(function (o) { o.visible = !hide; });
    p.lodHidden = hide;
  }

  function updateMarker(p) {
    if (!showStates) return;
    var key = p.waiting ? 'waitDoor' : p.mode;
    p.marker.material = markerMats[key] || markerMats.wander;
    var mk = SR.bodyPoint(origin(p), basisOf(p), 0, 1.5);
    p.marker.position.set(mk.x, mk.y + Math.sin(p.t * 3) * 0.05, mk.z);
    p.marker.visible = true;
  }

  // Plan circles of the body (floor and ceiling collisions, and the player pushing against it)
  function bodyCircles(p) {
    var C = CONFIG.astropods, f = fwd(p.heading);
    return C.bodyCircles.map(function (o) { return { x: p.x + f.x * o * p.body, z: p.z + f.z * o * p.body, r: C.bodyCircleRadius * p.body }; });
  }
  // Does the player's body (capsule at foot, height hgt, radius r) touch the Astropod's body (in 3D)?
  function touchesBody(p, foot, hgt, r) {
    var C = CONFIG.astropods, o = origin(p), b = basisOf(p), cr = C.bodyCircleRadius * p.body;
    return C.bodyCircles.some(function (off) {
      return SR.capsuleDist(SR.bodyPoint(o, b, off * p.body, geo().bodyUp * p.body), foot, hgt) < r + cr;
    });
  }

  // The player can't walk through Astropods near floor level (one on a wall above doesn't block)
  function pushPlayer(pl) {
    var R = CONFIG.player.radius;
    list.forEach(function (p) {
      if (!alive(p) || p.mode === 'emerge' || !nearFloor(p)) return;
      bodyCircles(p).forEach(function (c) {
        var dx = pl.x - c.x, dz = pl.z - c.z, d2 = dx * dx + dz * dz, min = R + c.r;
        if (d2 < min * min && d2 > 1e-8) { var d = Math.sqrt(d2), k = (min - d) / d; pl.x += dx * k; pl.z += dz * k; }
      });
    });
  }

  // Hit spheres follow the model's full transform (position, height, orientation, size)
  function targets() {
    var G = geo(), out = [];
    list.forEach(function (p) {
      if (!alive(p)) return;
      p.model.updateMatrixWorld(true);
      var mw = p.model.matrixWorld, sp = G.spheres.map(function (b) {
        tmp.set(0, b.y, b.z).applyMatrix4(mw);
        return { x: tmp.x, y: tmp.y, z: tmp.z, r: b.r * p.body, part: 'body' };
      });
      p.model.userData.face.getWorldPosition(tmp);
      sp.push({ x: tmp.x, y: tmp.y, z: tmp.z, r: G.headRadius * p.body, part: 'head' });
      out.push({ id: p.id, pod: p, spheres: sp });
    });
    return out;
  }
  // 2026-11-18 (Laurent: a Mercenary shooting endlessly at a pod on the ceiling): the middle of one pod's body hit spheres,
  // where a Pirate aims and looks (on a wall or the ceiling it is well off the floor)
  function aimPoint(p) {
    var G = geo(), n = 0, x = 0, y = 0, z = 0;
    p.model.updateMatrixWorld(true);
    G.spheres.forEach(function (b) { tmp.set(0, b.y, b.z).applyMatrix4(p.model.matrixWorld); x += tmp.x; y += tmp.y; z += tmp.z; n++; });
    return n ? { x: x / n, y: y / n, z: z / n } : { x: p.x, y: (p.y || 0) + 0.5, z: p.z };
  }

  function updateHitMeshes() {
    targets().forEach(function (t) {
      t.spheres.forEach(function (s, i) {
        var m = t.pod.hitMeshes[i]; m.position.set(s.x, s.y, s.z); m.scale.setScalar(s.r); m.visible = true;
      });
    });
  }

  // Apply damage (being hit means it knows where you are). Returns true if this hit killed it.
  // how: 'melee' or 'smash' (a melee hit counts as contact for a timid one, 2026-11-23); anything else and a timid one flees
  function damage(p, amount, pl, how) {
    if (p.hp <= 0) return false;
    p.hp -= amount;
    if (p.hp <= 0) { p.hp = 0; p.mode = 'dead'; p.hitMeshes.forEach(function (m) { m.visible = false; }); bioDrop(p); if (p.mangler) p.mDeath = MangleRules.deathCreate(); return true; }
    if (pl && timid(p) && !hunting(p) && CONFIG.astropods.timid.shotFlees && how !== 'melee' && how !== 'smash') {
      if (senses(p)) { if (p.mode === 'eat') endEat(p); p.pending = { kind: 'flee', x: pl.x, z: pl.z, t: 0 }; }
      return false;
    }
    if (pl) perceive(p, pl, 0);
    return false;
  }

  // Bio-class drop on death (rules/podsize.js): a named Bio item (Round 54) on the floor at the corpse
  function bioDrop(p) {
    var C = CONFIG.astropods, L = CONFIG.loot, sid = spaceOf(p), sector = (sid && C.bio.spaceSector[sid]) || 'common';
    var rarity = PodSize.rollDrop(C.size, C.bio, L, PodSize.sectorTable(C.bio, L, sid), p.size, Math.random, p.eaten); // R484: more eaten, better odds
    if (typeof Loot === 'undefined') return;
    var at = p.surf === 'wall' ? SR.inwardPoint(p.seg, SR.uOf(p.seg, p.x, p.z), C.radius * p.body) : p;
    if (rarity) Loot.drop(LootRules.makeItem(L, 'bio', rarity, Math.random, null, null, sector), at.x, at.z); // only Bio found in that Sector
    // 2026-11-29 (Laurent): the 100th Astropod slain in one raid always drops a Brood Gland (CONFIG.astropods.bio.milestone); stats reset each raid
    var MS = C.bio.milestone;
    if (!p.mangler) stats.slain = (stats.slain || 0) + 1; // Manglers do not count
    if (MS && !p.mangler && stats.slain === MS.kills) {
      var ms = LootRules.pickItem(L, 'bio:' + MS.item, 'prime', Math.random);
      if (ms) Loot.drop(ms, at.x - 0.3, at.z - 0.2);
    }
    // 2026-11-25 (Laurent): a Hybrid Chitin Piece from a Mangler (CONFIG.astropods.mangler.loot), set a little apart
    var ML = p.mangler && C.mangler && C.mangler.loot;
    if (ML && ML.drop && Math.random() < (ML.dropChance == null ? 1 : ML.dropChance)) {
      var hy = LootRules.pickItem(L, 'bio:' + ML.drop, 'common', Math.random);
      if (hy) Loot.drop(hy, at.x + 0.3, at.z + 0.2);
    }
  }

  // Fuel fire debuff: Armour Level down to 1 for 5 s; a new hit resets the 5 s [FIXED: R49]
  function ignite(p) { if (p.hp > 0) { p.fireT = CONFIG.astropods.fireDebuff.time; tint(p); } }
  function tint(p) {
    var on = p.fireT > 0 && p.hp > 0;
    if (on === p.tinted) return;
    p.tinted = on;
    var col = CONFIG.astropods.fireDebuff.tint;
    p.tintable.forEach(function (m) {
      if (on) { m.userData.em = m.userData.em !== undefined ? m.userData.em : m.emissive.getHex(); m.emissive.setHex(col); m.emissiveIntensity = 0.55; }
      else { m.emissive.setHex(m.userData.em || 0); m.emissiveIntensity = 1; }
    });
  }
  // Body and head Armour Level come from the Astropod's size (rules/podsize.js)
  function armour(p, part) { return CombatRules.armourLevel({ body: p.armourBody, head: p.armourHead }, part, p.fireT > 0, CONFIG.astropods.fireDebuff.armour, CONFIG.armour.headshotsIgnore); } // 2026-11-16: head hits ignore armour
  // Sizes of the Astropods biting the player this frame (contact damage scales with size)
  function biters() { return list.filter(function (p) { return p.touching && p.hp > 0 && (!p.victim || p.victim === playerRef); }).map(function (p) { return p.size; }); }
  // The same for one Pirate: sizes of the Astropods biting it
  function bitersOf(actor) { return list.filter(function (p) { return p.touching && p.hp > 0 && p.victim === actor && !p.mangler; }).map(function (p) { return p.size; }); }
  // M3: Manglers biting this Pirate (it takes their flat bite as a drain: 10 per 1.5 s each)
  function manglerBitersOf(actor) { return list.filter(function (p) { return p.touching && p.hp > 0 && p.victim === actor && p.mangler; }).length; }
  function manglers() { return list.filter(function (p) { return p.mangler; }); }

  // 2026-11-17 Shock Rounds: frozen for t s (a new hit restarts the time, never adds up)
  function stun(p, t) { if (p && p.hp > 0) { p.stunT = Math.max(p.stunT || 0, t); p.flinchNext = true; } }
  // Melee shove: pushes one on the floor back; one on a wall or the ceiling just flinches
  function shove(p, fromX, fromZ, dist) {
    if (p.hp <= 0) return;
    var M = CONFIG.melee, dx = p.x - fromX, dz = p.z - fromZ, d = Math.sqrt(dx * dx + dz * dz) || 1;
    var speed = (dist || M.shoveDistance) / M.shoveTime;
    p.shoveX = dx / d * speed; p.shoveZ = dz / d * speed; p.shoveT = M.shoveTime; p.flinchNext = true;
    p.biteT = 0;
  }

  function blockers() {
    return list.filter(function (p) { return alive(p) && nearFloor(p); }).map(function (p) { return { x: p.x, z: p.z, r: CONFIG.astropods.radius * p.body }; });
  }

  function setHitboxes(on) {
    showHitboxes = on;
    list.forEach(function (p) { p.hitMeshes.forEach(function (m) { m.visible = on && alive(p); }); });
  }
  function setStates(on) { showStates = on; list.forEach(function (p) { p.marker.visible = on && alive(p); }); }

  // Slots in use: everything alive, including ones climbing out or burrowing away
  // Living Astropods; with fl, only those on that floor (F2, R634: each floor has its own cap)
  function slotsUsed(fl) { return list.filter(function (p) { return p.hp > 0 && (fl == null || LevelGraph.floorOf(LEVEL, p.x) === fl); }).length; }

  // Intensity Director (D3): send up to n wandering Astropods to walk toward the player (a new roam goal; nothing is spawned or
  // moved). okGoal(point) is the no-cheat check (out of sight, 10 m+). Returns how many were sent.
  // 2026-11-27 (Laurent: "more confrontations with ... predatory astropods"): a timid one (Tiny, Small) is never pulled; hunt: share of the
  // pulled ones that come straight for where you are, as if they heard you (they investigate the spot and hunt you once they sense you)
  function pull(pl, n, reach, okGoal, passable, hunt) {
    var ps = LevelGraph.spaceAt(LEVEL, pl.x, pl.z); if (!ps) return 0;
    var dist = NavRules.distancesFrom(LEVEL, { x: pl.x, z: pl.z, space: ps.id }, null); // 2026-11-24: one search for every space (was one each)
    var spaces = LEVEL.spaces.filter(function (sp) {
      if (sp.kind === 'airlock') return false;
      var c = SpaceShape.centre(sp);
      return dist({ x: c.x, z: c.z, space: sp.id }) <= reach;
    });
    if (!spaces.length) return 0;
    var wanderers = list.filter(function (p) { return senses(p) && p.mode === 'wander' && !p.pending && !timid(p); });
    // the farthest from the player first: they have the longest walk to arrive on their own
    wanderers.sort(function (a, b) { return Math.hypot(b.x - pl.x, b.z - pl.z) - Math.hypot(a.x - pl.x, a.z - pl.z); });
    var sent = 0;
    for (var i = 0; i < wanderers.length && sent < n; i++) {
      var p = wanderers[i], goal = null;
      if (hunt > 0 && Math.random() < hunt && (spaceOf(p) === ps.id || NavRules.route(LEVEL, spaceOf(p), ps.id, null) !== null)) {
        p.pending = { kind: 'investigate', x: pl.x, z: pl.z, t: CONFIG.astropods.hearDelay, actor: pl, via: null }; sent++; continue;
      }
      for (var k = 0; k < 8 && !goal; k++) {
        var sp = spaces[Math.floor(Math.random() * spaces.length)], q = randomPointIn(sp.id, 0, 0, 0);
        if (okGoal({ x: q.x, z: q.z })) goal = q;
      }
      if (!goal) continue;
      var gs = LevelGraph.spaceAt(LEVEL, goal.x, goal.z);
      if (!gs || (spaceOf(p) !== gs.id && NavRules.route(LEVEL, spaceOf(p), gs.id, null) === null)) continue;
      p.roam = { surf: 'floor', x: goal.x, z: goal.z }; p.via = null; p.hopsLeft = null; p.pauseT = 0; sent++;
    }
    return sent;
  }

  return {
    pull: pull, shiftIn: shiftIn, followRide: followRide, // F4
    warmProbes: warmProbes, // 2026-11-24 performance
    init: init, reset: reset, clear: clear, spawn: spawn, update: update, hear: hear, perceive: perceive, timid: timid, impact: impact,
    touching: function (pl, r) { return list.some(function (p) { return alive(p) && p.mode !== 'emerge' && nearFloor(p) && (p.x - pl.x) * (p.x - pl.x) + (p.z - pl.z) * (p.z - pl.z) < r * r; }); }, // 2026-11-22: stands you up from a seat (R1293)
    pushPlayer: pushPlayer, targets: targets, aimPoint: aimPoint, damage: damage, shove: shove, stun: stun, blockers: blockers, ignite: ignite, armour: armour, biters: biters, bitersOf: bitersOf, manglerBitersOf: manglerBitersOf, manglers: manglers,
    setHitboxes: setHitboxes, setStates: setStates, slotsUsed: slotsUsed, nearFloor: nearFloor, repel: repel, surfaceName: surfaceName,
    segments: function () { return segs; },
    stats: function () { return stats; }, all: function () { return list; }
  };
})();
