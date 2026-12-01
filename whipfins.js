// Whipfins in the game (2026-11-27, Depot; whipfin-build-plan.md F4; Laurent R1690 to R1703, R1780 to R1783).
// Rules: rules/whipfin.js (WhipfinRules). Model: models/whipfin-model.js (look CONFIG.whipfins.look). Motion: anim/whipfin-anim.js.
// They live in deep water only (deep 'flood' hazards): placed at the run's first frame (R1692: 3 in a big pool, 1 in each small
// flooded room, never put back), idle deep, peek an eye over the surface, hunt you once you are in their water, hold you and drag
// you down (game.js and player.js do your side: the drag, breath, the fade, the melee weapon out).
//
// Whipfins.update(dt, ctx)  ctx: { player, eye: { x, y, z }, inWater(flood) -> bool, held: bool (you are held, alive) }
// Whipfins.holders()        how many hold you now (0..3)
// Whipfins.targets()        hit spheres for melee (and a gun at a peeking eye from a landing): [{ id, whipfin, spheres }]
// Whipfins.hit(w, dmg, part, kind, src) -> killed
// Whipfins.hunting()        any hunting or holding you (the Intensity Director, R1703)
// Whipfins.release()        every holder lets go (you died, a debug clear)
var Whipfins = (function () {
  var scene = null, list = [], nextId = 1, placed = false, lastEv = [], debugOn = false, rand = Math.random;
  var heard = { peek: 0, spot: 0, grab: 0, die: 0, bubbles: 0 };
  function C() { return CONFIG.whipfins; }
  function floods() { return (typeof LEVEL !== 'undefined' && LEVEL.hazards || []).filter(function (h) { return h.type === 'flood' && h.deep; }); }
  function pointIn(f, r) {
    for (var i = 0; i < 40; i++) {
      var p = f.parts[Math.floor(r() * f.parts.length) % f.parts.length], m = 1.5;
      var x = p.x0 + m + Math.max(0, p.x1 - p.x0 - 2 * m) * r(), z = p.z0 + m + Math.max(0, p.z1 - p.z0 - 2 * m) * r();
      if (SwimRules.deepFloor([f], x, z) === f) return { x: x, z: z };
    }
    return null;
  }
  function init(sc) { scene = sc; }
  function clear() { list.forEach(function (w) { if (scene && w.model) scene.remove(w.model); }); list = []; clearBubbles(); }
  function reset() { clear(); nextId = 1; placed = false; lastEv = []; heard = { peek: 0, spot: 0, grab: 0, die: 0, bubbles: 0 }; }
  // ---- Surface bubbles (2026-11-27, Laurent: "add little bubbles that appear at the surface of the water over each whipfin every 8
  // seconds"; timing WhipfinRules.bubbleStep, numbers CONFIG.whipfins.bubbles). A few little half-sunk spheres on the surface over it,
  // each swelling, wobbling, then popping; meshes pooled and reused; a quiet blub with each burst (Sfx.whipfin('bubble'), Laurent 2026-11-27). ----
  var bubbles = [], spare = [], bubGeo = null, bubMat = null;
  function clearBubbles() { bubbles.forEach(function (b) { if (scene) scene.remove(b.me); }); spare.forEach(function (m) { if (scene) scene.remove(m); }); bubbles = []; spare = []; }
  function burst(w) {
    if (!scene || !w.flood) return;
    var B = C().bubbles;
    if (!bubGeo) { bubGeo = new THREE.SphereGeometry(1, 8, 6); bubMat = new THREE.MeshStandardMaterial({ color: B.colour, roughness: B.rough, metalness: 0, transparent: true, opacity: B.opacity, depthWrite: false }); }
    var n = B.count[0] + Math.floor(rand() * (B.count[1] - B.count[0] + 1)), y = w.flood.depth;
    for (var i = 0; i < n; i++) {
      var a = rand() * Math.PI * 2, r = Math.sqrt(rand()) * B.spread, sz = B.size[0] + (B.size[1] - B.size[0]) * rand();
      var me = spare.pop(); if (!me) { me = new THREE.Mesh(bubGeo, bubMat); me.renderOrder = 2; if (scene) scene.add(me); }
      me.visible = false; me.position.set(w.x + Math.cos(a) * r, y + sz * 0.1, w.z + Math.sin(a) * r);
      bubbles.push({ me: me, r: sz / 2, t: -rand() * B.stagger, life: B.life[0] + (B.life[1] - B.life[0]) * rand(), wob: rand() * 6 });
    }
    heard.bubbles = (heard.bubbles || 0) + 1;
    if (B.sound && B.sound.on) cue(w, 'bubble', 1, B.sound.range); // a quiet blub, heard close by
  }
  function bubbleTick(dt) {
    if (!bubbles.length) return;
    var B = C().bubbles;
    bubbles = bubbles.filter(function (b) {
      b.t += dt;
      if (b.t < 0) return true;
      var k;
      if (b.t < B.grow) k = sm(b.t / B.grow);
      else if (b.t < B.grow + b.life) k = 1 + 0.07 * Math.sin(b.t * 18 + b.wob);
      else { var u = (b.t - B.grow - b.life) / B.pop; if (u >= 1) { b.me.visible = false; spare.push(b.me); return false; } k = 1 + 0.3 * u; } // the pop
      b.me.visible = true; b.me.scale.setScalar(Math.max(1e-4, b.r * k));
      return true;
    });
  }
  function add(f, x, z) {
    var w = WhipfinRules.create(nextId++, f, x, z, rand, C());
    w.model = WhipfinModel.make(C().look); w.clock = rand() * 10; w.deadK = 0;
    w.model.traverse(function (o) { if (o.isMesh) { o.castShadow = false; o.receiveShadow = false; } });
    if (scene) scene.add(w.model);
    list.push(w); place(w);
    return w;
  }
  // R1692: at the run's first frame, every deep flood gets its Whipfins
  function placeAll() {
    placed = true;
    if (!C().on) return;
    floods().forEach(function (f) {
      var n = WhipfinRules.spawnCount(f, C());
      for (var i = 0; i < n; i++) { var p = pointIn(f, rand); if (p) add(f, p.x, p.z); }
    });
  }
  // R1693 "placing one of its eyes above the water": while it peeks it rolls to one side, so one eye clears the surface and the other
  // stays under; the body drops by what the roll lifted the high eye (C.peek.roll rad, which side picked per peek)
  function peekRoll(w) {
    if (w.state !== 'peek') return 0;
    var P = C().peek, k = w.phase === 'up' ? 1 : w.phase === 'rise' ? Math.max(0, (w.t / P.rise - 0.6) / 0.4) : Math.max(0, 1 - w.t / (P.dive * 0.5));
    return (w.side || 1) * P.roll * Math.min(1, k);
  }
  function place(w) {
    var m = w.model, r = peekRoll(w), L = C().length, ex = (C().model.looks[C().look] || {}).eyeX || 0.07;
    var lift = r ? WhipfinRules.eyeTop(C()) * (Math.cos(r) - 1) + Math.abs(Math.sin(r)) * ex * L : 0;
    w.roll = r;
    m.position.set(w.x, w.y - lift, w.z); m.rotation.order = 'YXZ'; m.rotation.y = w.yaw;
    m.visible = w.state !== 'gone';
  }
  // a sound at its head, heard by you within range (placeholders from the Leech and splash sets, R1703)
  function cue(w, name, v, range) {
    if (typeof Sfx === 'undefined' || !Sfx.whipfin) return;
    heard[name] = (heard[name] || 0) + 1;
    Sfx.from({ x: w.x, z: w.z }, range || C().sound.range).whipfin(name, v == null ? 1 : v);
  }
  function holders() { var n = 0; list.forEach(function (w) { if (w.state === 'hold') n++; }); return n; }
  function freeSlot() {
    var used = {}; list.forEach(function (w) { if (w.state === 'hold') used[w.slot] = true; });
    for (var s = 0; s < C().maxOn; s++) if (!used[s]) return s;
    return -1;
  }
  // The grab (2026-11-27, Laurent: side grabbers; R1792 A, R1793 A): from the way it came at you it shuts its grabbers on your legs
  // (C.hold.clamp s, phase 'clamp'). Come up from below, it is then in its hang; come from the side, it shut level and now swings head up
  // about its grip (C.hold.pivot s, phase 'pivot'). Then it hangs head up under you on its side and pulls (phase 'drag').
  function lerpAng(a, b, k) { var d = b - a; while (d > Math.PI) d -= Math.PI * 2; while (d < -Math.PI) d += Math.PI * 2; return a + d * k; }
  function sm(k) { k = Math.max(0, Math.min(1, k)); return k * k * (3 - 2 * k); }
  function startGrab(w, pl) {
    var feet = { x: pl.x, y: pl.y, z: pl.z }, ap = WhipfinRules.approach(w, feet, C()), taken = [];
    list.forEach(function (o) { if (o !== w && o.state === 'hold' && o.hangA != null) taken.push(o.hangA); });
    w.grabT = 0; w.below = ap.below; w.hangA = WhipfinRules.hangSide(ap.a, taken, C());
    w.from = { x: w.x, y: w.y, z: w.z, yaw: w.yaw, pitch: w.pitch || 0 }; w.phase = 'clamp';
  }
  function holdStep(w, dt, ctx) {
    var H = C().hold, pl = ctx.player, feet = { x: pl.x, y: pl.y, z: pl.z }, hp = Math.PI / 2 - (H.tilt[w.slot] || H.tilt[0]), to;
    w.grabT = (w.grabT || 0) + dt;
    if (w.grabT < H.clamp) { // shutting on you, from where it was to its first grip (its hang from below, level from the side)
      var k = sm(w.grabT / H.clamp), g = WhipfinRules.gripPos(feet, w.hangA, w.below ? hp : 0, C()), fr = w.from;
      to = { x: fr.x + (g.x - fr.x) * k, y: fr.y + (g.y - fr.y) * k, z: fr.z + (g.z - fr.z) * k, yaw: lerpAng(fr.yaw, g.yaw, k), pitch: fr.pitch + (g.pitch - fr.pitch) * k };
      w.phase = 'clamp';
    } else if (!w.below && w.grabT < H.clamp + H.pivot) { // from the side: at once it swings head up, turning about its grip
      to = WhipfinRules.gripPos(feet, w.hangA, hp * sm((w.grabT - H.clamp) / H.pivot), C()); w.phase = 'pivot';
    } else { to = WhipfinRules.gripPos(feet, w.hangA, hp, C()); w.phase = 'drag'; }
    w.x = to.x; w.y = to.y; w.z = to.z; w.yaw = to.yaw; w.pitch = to.pitch;
    if (w.phase === 'drag') w.yaw += Math.sin(w.grabT * 5.3 + w.slot) * 0.04; // it thrashes as it pulls
  }
  // the newest holder's part of the grab, for your view (game.js): { phase: 'clamp' | 'pivot' | 'drag', t, slot, below } or null
  function grabPhase() { var b = null; list.forEach(function (w) { if (w.state === 'hold' && (!b || w.grabT < b.grabT)) b = w; }); return b ? { phase: b.phase, t: b.grabT, slot: b.slot, below: b.below } : null; }
  function update(dt, ctx) {
    if (!placed) placeAll();
    bubbleTick(dt);
    if (!list.length) return;
    var pl = ctx.player;
    var R = { rand: rand, freeSlot: freeSlot, full: function () { return freeSlot() < 0; } };
    list.forEach(function (w) {
      if (w.state === 'gone') return;
      R.you = { inWater: !!(ctx.inWater && ctx.inWater(w.flood)), held: !!ctx.held, x: pl.x, y: pl.y + 1.1, z: pl.z };
      R.point = function (r) { return pointIn(w.flood, r); };
      var was = w.state, ev = WhipfinRules.step(w, dt, R, C());
      if (was !== 'peek' && w.state === 'peek') w.side = rand() < 0.5 ? -1 : 1;
      if (ev) { lastEv.push({ id: w.id, ev: ev, t: +(performance.now() / 1000).toFixed(2) }); if (lastEv.length > 30) lastEv.shift(); if (debugOn) console.log('whipfin', w.id, was, '->', w.state, ev); }
      if (ev === 'peek') cue(w, 'peek', C().sound.peek, C().peek.hear);
      if (ev === 'spot') cue(w, 'spot', C().sound.spot);
      if (ev === 'grab') cue(w, 'grab', C().sound.grab);
      if (ev === 'surface') cue(w, 'die', C().sound.die * 0.5);
      if (ev === 'grab') startGrab(w, pl);
      if (w.state === 'hold') holdStep(w, dt, ctx);
      if (WhipfinRules.bubbleStep(w, dt, C())) burst(w); // every 8 s over each living one
      w.clock += dt;
      // how fast it really moved this frame (the tail's follow, look J), smoothed
      if (w.px != null && dt > 0) { var mv = Math.sqrt((w.x - w.px) * (w.x - w.px) + (w.y - w.py) * (w.y - w.py) + (w.z - w.pz) * (w.z - w.pz)) / dt; w.vel = (w.vel || 0) + (Math.min(mv, 12) - (w.vel || 0)) * Math.min(1, dt * 8); }
      w.px = w.x; w.py = w.y; w.pz = w.z;
      // the jaws open as it closes on you, wide at the grab (2026-11-27, Laurent: "a big mouth, that opens during the lunge")
      var H2 = C().hunt, lunge = w.state === 'hunt' && w.dist != null ? Math.max(0, Math.min(1, (H2.openAt - w.dist) / (H2.openAt - H2.grab))) : 0; // the lunge: the last openAt m
      var mouth = w.state === 'hunt' && w.dist != null ? Math.max(C().anim.jaws.hunt, lunge) : null;
      if (w.state === 'dead') w.deadK = Math.min(1, w.deadK + dt / 1.2);
      place(w);
      WhipfinAnim.pose(w.model, { t: w.clock, mode: w.state === 'hold' && w.phase === 'clamp' ? 'clamp' : w.state === 'peek' && w.phase === 'rise' ? 'rise' : w.state, clampK: w.state === 'hold' ? (w.grabT || 0) / C().hold.clamp : 0, pitch: w.pitch, deadK: w.deadK, roll: w.roll,
        yaw: w.yaw, speed: w.vel || 0, mouth: mouth, lunge: lunge });
      if (w.state === 'dead' || w.state === 'gone') WhipfinModel.setAlpha(w.model, w.alpha);
    });
    list = list.filter(function (w) { if (w.state !== 'gone') return true; if (scene) scene.remove(w.model); return false; });
  }
  // 2026-11-29 (R2015): every living Whipfin in that water, as shot targets (for a water shock; deep and unseen ones too)
  function inWater(f) { return targets(function (w) { return w.flood === f && w.state !== 'dead' && w.state !== 'gone'; }); }
  function targets(pick) {
    var out = [], L = C().length;
    list.forEach(function (w) {
      if (pick ? !pick(w) : !WhipfinRules.hittable(w)) return;
      // along its length, turned as it is (it hangs head up while it holds you); every hit is a body hit: 60 HP is three Shiv stabs wherever they land (R1698)
      var cp = Math.cos(w.pitch || 0), sp = Math.sin(w.pitch || 0), fx = Math.sin(w.yaw) * cp, fy = sp, fz = Math.cos(w.yaw) * cp, r = L * 0.14;
      w.spheres = [0.3, 0.1, -0.12, -0.32].map(function (a, i) { return { x: w.x + fx * L * a, y: w.y + fy * L * a, z: w.z + fz * L * a, r: r * (i === 0 ? 1.25 : i === 3 ? 0.8 : 1.1), part: 'body' }; });
      var tl = w.model && w.model.userData.snake ? w.model.userData.tail : null; // J: the back two follow the bent tail (plates 1 and 4)
      if (tl && tl.length > 4) { w.model.updateMatrixWorld(true); [[2, 1], [3, 4]].forEach(function (q) { var p = new THREE.Vector3(); tl[q[1]].getWorldPosition(p); w.spheres[q[0]].x = p.x; w.spheres[q[0]].y = p.y; w.spheres[q[0]].z = p.z; }); }
      out.push({ id: 'whipfin' + w.id, whipfin: w, spheres: w.spheres });
    });
    return out;
  }
  function hit(w, dmg, part, kind, src) {
    var k = kind === 'chain' && src && src.waterShock ? WhipfinRules.shock(w, dmg) : WhipfinRules.hit(w, dmg); // 2026-11-29: a water shock (R2015)
    if (k) cue(w, 'die', C().sound.die);
    return k;
  }
  function hunting() { return C().director && list.some(function (w) { return w.state === 'hunt' || w.state === 'hold'; }); }
  function release() { list.forEach(function (w) { if (w.state === 'hold' || w.state === 'hunt') { w.state = 'idle'; w.slot = -1; w.goal = null; w.seen = 0; } }); }
  // ---- debug ----
  function floodAt(x, z) { var fs = floods(); for (var i = 0; i < fs.length; i++) if (SwimRules.deepFloor([fs[i]], x, z)) return fs[i]; return null; }
  function spawnInFront(player, dist) {
    var fx = -Math.sin(player.yaw), fz = -Math.cos(player.yaw);
    for (var d = dist || 6; d >= 1; d -= 0.5) { var x = player.x + fx * d, z = player.z + fz * d, f = floodAt(x, z); if (f) { if (!placed) placeAll(); return add(f, x, z); } }
    return null;
  }
  function grabMe(player) { // a Whipfin straight onto you (you must be in deep water)
    var f = floodAt(player.x, player.z); if (!f) return null;
    if (!placed) placeAll();
    var s = freeSlot(); if (s < 0) return null;
    var w = add(f, player.x, player.z + 1.8); w.y = player.y - 0.2; w.yaw = Math.PI; w.state = 'hold'; w.slot = s; startGrab(w, player); cue(w, 'grab', C().sound.grab); // from the side, so it shows the pivot
    return w;
  }
  function peekNow() { var n = 0; list.forEach(function (w) { if (w.state === 'idle') { w.peekIn = 0; n++; } }); return n; }
  function state() { return list.map(function (w) { return { id: w.id, state: w.state, phase: w.phase, slot: w.slot, hp: w.hp, x: +w.x.toFixed(2), y: +w.y.toFixed(2), z: +w.z.toFixed(2), peekIn: +w.peekIn.toFixed(1), alpha: +w.alpha.toFixed(2), space: w.flood && w.flood.space }; }); }
  function info() {
    if (!list.length) return '';
    var by = {}; list.forEach(function (w) { by[w.state] = (by[w.state] || 0) + 1; });
    return 'Whipfins: ' + Object.keys(by).map(function (k) { return k + ' ' + by[k]; }).join(', ') + (holders() ? '  (on you ' + holders() + ')' : '');
  }
  return { init: init, reset: reset, clear: clear, update: update, holders: holders, targets: function () { return targets(); }, inWater: inWater, hit: hit, hunting: hunting, release: release,
    spawnInFront: spawnInFront, grabMe: grabMe, peekNow: peekNow, state: state, info: info, events: function () { return lastEv.slice(); }, heard: function () { return heard; },
    setDebug: function (on) { debugOn = !!on; }, all: function () { return list; }, grabPhase: grabPhase };
})();
