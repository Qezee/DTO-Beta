// Room culling C2 (2026-11-19, room-culling-build-plan.md, R793): skip drawing what stands in rooms the walk
// (rules/visibility.js) does not reach this frame. Drawing only: nothing here changes what the game knows (collisions, shots,
// senses, sound, lights all work on the map's data), and a hidden thing is shown again right after the frame is drawn.
//
//   Cull.setLevel(level, cfg)            once per level (game.js does it with the walk's graph)
//   Cull.apply(scene, floorGroups, walk) before drawing: hides what stands only in rooms the walk did not reach
//                                        (walk = Visibility.walk(...) result; null or walk.all: hide nothing)
//   Cull.restore()                       right after drawing: shows them again
//   Cull.stats()                         { units, always, moving, hidden, ms } of the last frame (debug)
//
// What is a "unit" (one thing shown or hidden as a whole): each child of a floor group (furniture batches, props, wall pieces;
// the floor's walls, floors and ceilings, tagged userData.structure by world.js, are always drawn) and each object hung on the scene
// itself (doors, glass, containers, lamp faces, items, creatures, effects). Its rooms: the rooms (a piece's splitOf, else
// its id) its bounding box overlaps. It is drawn when any of them is reached. A door or a glass pane on the wall between
// two rooms overlaps both, so it is drawn when either is.
//
// Always drawn (never wrong, only costs): lines, points and sprites; meshes that skip the camera's own culling
// (frustumCulled false: trails, arcs, effects that rewrite their shape); anything with no size yet; anything in no room or
// in more than cfg.maxRooms rooms; an object on the scene whose own position lies outside its bounding box (its parts are
// placed in world coordinates, so moving parts could not be followed); lights and the camera (the weapon and arms hang on it).
//
// Moving things: an object on the scene whose position changes (creatures, thrown and dropped items, the elevator car)
// is looked up again from its position each frame it moves, within its size plus cfg.pad. Its size is measured again now
// and then (cfg.remeasure a frame, in turn), so a creature that stretches out is followed. Floor-group children never move.
var Cull = (function () {
  var cfg = { maxRooms: 4, pad: 1, remeasure: 2, moveEps: 0.05, bonePad: 0.5 };
  var level = null, rects = [], roomIdx = {}, roomNames = [], recs = new WeakMap(), floorLists = new Map();
  var draw = null, hidden = [], hn = 0, moving = [], turn = 0, floorsSeen = null, floorSet = new Set(), last = { units: 0, always: 0, moving: 0, hidden: 0, ms: 0 };
  var box = (typeof THREE !== 'undefined') ? new THREE.Box3() : null;

  // 2026-11-24 performance part 5: fast (cfg.fast, default on) = applyFast and the floor lists below; false = the code before (to compare)
  var fast = true, fastLists = new Map(), floorArr = [], prevDraw = null, drawGen = 0, sceneObjs = [], sceneRecs = [];
  function setLevel(lv, c) {
    level = lv; cfg = Object.assign({ maxRooms: 4, pad: 1, remeasure: 2, moveEps: 0.05, bonePad: 0.5 }, c || {});
    fast = cfg.fast !== false; fastLists = new Map(); prevDraw = null; drawGen++; sceneObjs = []; sceneRecs = [];
    rects = []; roomIdx = {}; roomNames = []; recs = new WeakMap(); floorLists = new Map(); moving = []; hidden = []; hn = 0; floorsSeen = null;
    (lv.spaces || []).forEach(function (s) {
      var r = s.splitOf || s.id;
      if (!(r in roomIdx)) { roomIdx[r] = roomNames.length; roomNames.push(r); }
      rects.push({ x0: s.x0, x1: s.x1, z0: s.z0, z1: s.z1, room: roomIdx[r] });
    });
    draw = new Uint8Array(roomNames.length);
  }

  // The rooms a box on the ground plan overlaps, as room numbers; null = always drawn (none, or more than maxRooms)
  function roomsIn(x0, x1, z0, z1) {
    var out = [];
    for (var i = 0; i < rects.length; i++) {
      var r = rects[i];
      if (x1 > r.x0 && x0 < r.x1 && z1 > r.z0 && z0 < r.z1 && out.indexOf(r.room) < 0) {
        out.push(r.room);
        if (out.length > cfg.maxRooms) return null;
      }
    }
    return out.length ? out : null;
  }

  function always(o) { return o.isLine || o.isPoints || o.isSprite || (o.isMesh && o.frustumCulled === false); }
  // 2026-11-25 (performance part 8): a unit that carries a light (a hazard's glow inside its group, a map lamp's light with the room's
  // props) is never hidden. Hiding it took its light out of the frame, and three.js builds every shader again for each new light
  // count: The RIG went between 15 and 16 point lights as the hazard's room was culled, and the first flashlight switch-on built
  // shadow shaders for 16 mid-play (1 to 3, about 100 ms). A light in a hidden room still lights what you see, as with no culling.
  // Looked at once, when the unit is first seen: a light added to it later is not noticed.
  function hasLight(o) { var f = false; o.traverse(function (x) { if (x.isLight) f = true; }); return f; }

  // A child of a floor group: its rooms once, from its bounding box
  function fixedRec(o) {
    var rec = { rooms: null };
    // C4 (2026-11-19): the floor's merged walls, floors and ceilings (world.js userData.structure) are always drawn, even when a
    // Sector skin gives a room its own materials (one mesh per room): the next room's lit floor shows through the cracks round
    // a shut door (floor-link test: up to 130 pixels missing)
    if (always(o) || o.userData.structure || hasLight(o)) return rec;
    box.setFromObject(o);
    if (!box.isEmpty()) rec.rooms = roomsIn(box.min.x, box.max.x, box.min.z, box.max.z);
    return rec;
  }
  // An object on the scene: its rooms from its box, and how far its parts reach from its position (to follow it if it moves)
  function measure(o, rec) {
    box.setFromObject(o);
    var p = o.position;
    if (box.isEmpty() || p.x < box.min.x - 1 || p.x > box.max.x + 1 || p.z < box.min.z - 1 || p.z > box.max.z + 1) { rec.rooms = null; rec.fixed = true; return; }
    rec.r = Math.max(p.x - box.min.x, box.max.x - p.x, p.z - box.min.z, box.max.z - p.z);
    rec.rooms = rec.moved ? roomsIn(p.x - rec.r - cfg.pad, p.x + rec.r + cfg.pad, p.z - rec.r - cfg.pad, p.z + rec.r + cfg.pad)
      : roomsIn(box.min.x, box.max.x, box.min.z, box.max.z);
    rec.px = p.x; rec.pz = p.z;
  }
  // 2026-11-20 (Laurent: Moths, Centipedes and hatchlings unseen on The RIG): a boned model (skinned meshes) can't be found
  // from its box: three.js boxes a skinned mesh in its rest pose, and the Centipede and hatchling models stay at the map's
  // origin while their bones carry the parts, so they counted as standing in the origin's rooms for good. A boned model
  // is looked up each frame from where its bones are (their world positions after the last draw), plus cfg.bonePad and cfg.pad.
  function bonesOf(o) {
    var bones = [], skels = [];
    o.traverse(function (m) {
      if (m.isSkinnedMesh && m.skeleton && skels.indexOf(m.skeleton) < 0) { skels.push(m.skeleton); bones = bones.concat(m.skeleton.bones); }
    });
    return bones.length ? bones : null;
  }
  function boneRooms(rec) {
    var b = rec.bones, x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity;
    for (var i = 0; i < b.length; i++) {
      var e = b[i].matrixWorld.elements, x = e[12], z = e[14];
      if (x < x0) x0 = x; if (x > x1) x1 = x; if (z < z0) z0 = z; if (z > z1) z1 = z;
    }
    var R = cfg.bonePad + cfg.pad;
    return roomsIn(x0 - R, x1 + R, z0 - R, z1 + R);
  }
  function sceneRec(o) {
    var rec = { rooms: null, fixed: false, moved: false, r: 0, px: 0, pz: 0, obj: o, bones: null };
    if (o.isLight || o.isCamera || always(o) || hasLight(o)) { rec.fixed = true; return rec; }
    rec.bones = bonesOf(o);
    if (rec.bones) { rec.fixed = true; rec.rooms = boneRooms(rec); return rec; }
    measure(o, rec);
    return rec;
  }

  function seen(rooms) {
    if (!rooms) return true;
    for (var i = 0; i < rooms.length; i++) if (draw[rooms[i]]) return true;
    return false;
  }
  // still: a unit that is not moving (floor-group children, scene objects that never moved, no bones, not a creature);
  // updateWorld leaves its matrices alone while it is hidden
  // (a frame stamp on the object, not a set: 27,000 set entries a frame cost Asclepius 1.6 ms; restore() moves the stamp on)
  var stillStamp = 1;
  function hide(o, still) { o.visible = false; hidden[hn++] = o; if (still) o._cullStill = stillStamp; }

  // opt (debug, check()): { old: true } the code before whatever cfg.fast says, { noRemeasure: true } skip the turn's re-measuring
  function apply(scene, floors, walk, opt) {
    if (!level || !box) return;
    var t0 = performance.now(), units = 0, alw = 0, i, o, rec;
    if (!walk || walk.all || !walk.rooms) { last = { units: 0, always: 0, moving: moving.length, hidden: 0, ms: 0, all: true }; return; }
    draw.fill(0);
    for (var k in walk.rooms) if (k in roomIdx) draw[roomIdx[k]] = 1;
    for (k in walk.margin || {}) if (k in roomIdx) draw[roomIdx[k]] = 1;
    // measure a few moving things again in turn (a creature that stretches out, a model built after it was first seen)
    for (i = 0; i < cfg.remeasure && moving.length && !(opt && opt.noRemeasure); i++) {
      turn = (turn + 1) % moving.length;
      rec = moving[turn];
      if (rec.obj.parent !== scene) { moving.splice(turn, 1); continue; } // removed from the scene
      measure(rec.obj, rec);
    }
    if (fast && !(opt && opt.old)) { applyFast(scene, floors, t0); return; }
    if (floors !== floorsSeen) { floorsSeen = floors; floorSet = new Set(); for (var f0 in floors) floorSet.add(floors[f0]); }
    for (var fk in floors) {
      var g = floors[fk];
      var list = floorLists.get(g);
      if (!list || list.n !== g.children.length) { // (re)read the floor's children: their rooms never change
        list = []; list.n = g.children.length;
        g.children.forEach(function (c) { var r = recs.get(c); if (!r) { r = fixedRec(c); recs.set(c, r); } if (r.rooms) list.push([c, r.rooms]); });
        list.alw = list.n - list.length; floorLists.set(g, list);
      }
      alw += list.alw;
      for (i = 0; i < list.length; i++) { units++; if (list[i][0].visible && !seen(list[i][1])) hide(list[i][0], true); }
    }
    var kids = scene.children;
    for (i = 0; i < kids.length; i++) {
      o = kids[i];
      if (floorSet.has(o)) continue;
      rec = recs.get(o);
      if (!rec) { rec = sceneRec(o); recs.set(o, rec); }
      if (rec.bones) { // a boned creature: from its bones, every frame
        rec.rooms = boneRooms(rec);
        if (!rec.rooms) { alw++; continue; }
        units++;
        if (o.visible && !seen(rec.rooms)) hide(o);
        continue;
      }
      if (rec.fixed && !rec.rooms) { alw++; continue; }
      units++;
      var p = o.position;
      if (Math.abs(p.x - rec.px) > cfg.moveEps || Math.abs(p.z - rec.pz) > cfg.moveEps) { // it moved: look it up from where it is now
        if (!rec.moved) { rec.moved = true; moving.push(rec); }
        rec.px = p.x; rec.pz = p.z;
        var R = rec.r + cfg.pad;
        rec.rooms = roomsIn(p.x - R, p.x + R, p.z - R, p.z + R);
      }
      if (o.visible && rec.rooms && !seen(rec.rooms)) hide(o, !rec.moved && !o.userData.hostile);
    }
    last = { units: units, always: alw, moving: moving.length, hidden: hn, ms: performance.now() - t0 };
  }

  // 2026-11-24 performance part 5 (Asclepius: 29,000 units, 27,000 hidden each frame; apply about 2.2 ms): the same units hidden
  // in the same order as the code above, with less reading:
  // - a floor group's units sit in flat arrays (the object, its room, or its list of rooms), read again only when the group's
  //   children change (a child added or removed through add / remove, or the count changed; watchGroup);
  // - which of them stand only in rooms not drawn is worked out again only when the rooms drawn change (drawGen);
  // - each one hidden is marked in its group's list (hs), so updateWorld skips it without reading it;
  // - the scene's own children keep their record in an array beside scene.children (no WeakMap or Set lookups while the
  //   list stays the same), and an always-drawn one is passed over without reading the object.
  // A floor group's add and remove (attach and removeFromParent go through them; clear empties the list) count its changes (g._cullVer); the list
  // is read again when that count or the number of children changed (checking every child each frame cost Asclepius 0.2 ms)
  function watchGroup(g) {
    if (g._cullWatch) return;
    var add = g.add, rem = g.remove; g._cullWatch = true; g._cullVer = 0;
    g.add = function () { g._cullVer++; return add.apply(this, arguments); };
    g.remove = function () { g._cullVer++; return rem.apply(this, arguments); };
  }
  function fastList(g) {
    var kids = g.children, L = fastLists.get(g), n = kids.length, i;
    watchGroup(g);
    if (L && L.n === n && L.ver === g._cullVer) return L;
    var units = [], ri = [], flat = [], alwArr = [];
    for (i = 0; i < n; i++) {
      var c = kids[i], r = recs.get(c); if (!r) { r = fixedRec(c); recs.set(c, r); }
      if (!r.rooms) { alwArr.push(c); continue; }
      units.push(c);
      if (r.rooms.length === 1) ri.push(r.rooms[0]);
      else { ri.push(-(flat.length + 1)); flat.push(r.rooms.length); for (var q = 0; q < r.rooms.length; q++) flat.push(r.rooms[q]); }
    }
    L = { n: n, ver: g._cullVer, units: units, ri: Int32Array.from(ri), flat: Int32Array.from(flat), always: alwArr,
      off: new Int32Array(units.length), offN: 0, gen: -1, hs: new Uint32Array(units.length), frame: 0 };
    fastLists.set(g, L);
    return L;
  }
  function applyFast(scene, floors, t0) {
    var units = 0, alw = 0, i, j, o, rec, n = draw.length;
    if (!prevDraw || prevDraw.length !== n) { prevDraw = new Uint8Array(n); drawGen++; prevDraw.set(draw); }
    else { for (i = 0; i < n; i++) if (prevDraw[i] !== draw[i]) break; if (i < n) { drawGen++; prevDraw.set(draw); } }
    floorArr.length = 0;
    for (var fk in floors) {
      var g = floors[fk], L = fastList(g);
      floorArr.push(g);
      alw += L.always.length; units += L.units.length;
      if (L.gen !== drawGen) { // the units standing only in rooms not drawn
        var ri = L.ri, fl = L.flat, off = L.off, m = 0;
        for (i = 0; i < ri.length; i++) {
          var r = ri[i], vis = 0;
          if (r >= 0) vis = draw[r];
          else { var p = -r - 1, e = p + fl[p]; for (j = p + 1; j <= e; j++) if (draw[fl[j]]) { vis = 1; break; } }
          if (!vis) off[m++] = i;
        }
        L.offN = m; L.gen = drawGen;
      }
      var U = L.units, hs = L.hs, offs = L.off, st = stillStamp;
      for (i = 0; i < L.offN; i++) { var k = offs[i]; o = U[k]; if (o.visible) { o.visible = false; hidden[hn++] = o; hs[k] = st; } }
      L.frame = st;
    }
    var kids = scene.children, nf = floorArr.length;
    if (sceneObjs.length > kids.length) { sceneObjs.length = kids.length; sceneRecs.length = kids.length; }
    for (i = 0; i < kids.length; i++) {
      o = kids[i];
      for (j = 0; j < nf; j++) if (floorArr[j] === o) break;
      if (j < nf) continue;
      if (sceneObjs[i] === o) rec = sceneRecs[i];
      else { rec = recs.get(o); if (!rec) { rec = sceneRec(o); recs.set(o, rec); } sceneObjs[i] = o; sceneRecs[i] = rec; }
      if (rec.bones) {
        rec.rooms = boneRooms(rec);
        if (!rec.rooms) { alw++; continue; }
        units++;
        if (o.visible && !seen(rec.rooms)) hide(o);
        continue;
      }
      if (rec.fixed && !rec.rooms) { alw++; continue; }
      units++;
      var ps = o.position;
      if (Math.abs(ps.x - rec.px) > cfg.moveEps || Math.abs(ps.z - rec.pz) > cfg.moveEps) {
        if (!rec.moved) { rec.moved = true; moving.push(rec); }
        rec.px = ps.x; rec.pz = ps.z;
        var R = rec.r + cfg.pad;
        rec.rooms = roomsIn(ps.x - R, ps.x + R, ps.z - R, ps.z + R);
      }
      if (o.visible && rec.rooms && !seen(rec.rooms)) hide(o, !rec.moved && !o.userData.hostile);
    }
    last = { units: units, always: alw, moving: moving.length, hidden: hn, ms: performance.now() - t0, fast: true };
  }

  function restore() {
    // 2026-11-28 stutter fix: emptied by a count, not by hidden.length = 0 (V8 frees an array's storage at length 0, so 27,000
    // pushes a frame grew it again from nothing: about 400 KB of garbage a frame on Asclepius). Slots are cleared, the storage kept.
    for (var i = 0; i < hn; i++) { hidden[i].visible = true; hidden[i] = null; }
    hn = 0; stillStamp++;
  }

  // 2026-11-24 performance (Laurent: "run like butter"): three.js works out every object's place in the world (updateMatrixWorld)
  // at the start of every renderer.render(), and Look.render draws several passes (world, weapon, scope, shaft), so Asclepius
  // (132,000 objects) spent about 70 ms a frame on it. updateWorld(scene, floors, lightLayer) does it once a frame, after
  // apply(), the same way three.js does (every object, force on), except the still units apply() hid this frame: nothing
  // draws them, and they had their places worked out when last shown (or by Look.warmUp at load); they get them again the
  // frame they show. Creatures, moving things and boned models are always done (game code reads their matrices).
  // It also puts every light it passes on lightLayer (the weapon pass's layer; look.js did that with a whole-scene walk).
  // The caller turns scene.matrixWorldAutoUpdate off for the passes it draws next, and back on after (game.js render()).
  var baseUpdate = (typeof THREE !== 'undefined') ? THREE.Object3D.prototype.updateMatrixWorld : null, lightLayer = -1, lastUpdate = { ms: 0, skipped: 0 }, updFloors = null, updSet = new Set(), updArr = [];
  function lightsIn(o) { o.traverse(function (x) { if (x.isLight) x.layers.enable(lightLayer); }); }
  function upd(o) { // as three.js updateMatrixWorld(true), plus the light layer
    if (o.updateMatrixWorld !== baseUpdate) { o.updateMatrixWorld(true); if (lightLayer >= 0) lightsIn(o); return; } // cameras, skinned meshes: their own extras
    if (o.matrixAutoUpdate) o.updateMatrix();
    if (o.parent === null) o.matrixWorld.copy(o.matrix); else o.matrixWorld.multiplyMatrices(o.parent.matrixWorld, o.matrix);
    o.matrixWorldNeedsUpdate = false;
    if (o.isLight && lightLayer >= 0) o.layers.enable(lightLayer);
    var k = o.children;
    for (var i = 0, n = k.length; i < n; i++) upd(k[i]);
  }
  // trace (debug, check()): an array that gets every object updateWorld starts a walk from
  function updateWorld(scene, floors, layer, trace) {
    var t0 = performance.now(), skipped = 0, i, n, c;
    var up = trace ? function (o) { trace.push(o); upd(o); } : upd;
    lightLayer = layer == null ? -1 : layer;
    if (scene.matrixAutoUpdate) scene.updateMatrix();
    scene.matrixWorld.copy(scene.matrix); scene.matrixWorldNeedsUpdate = false;
    if (floors !== updFloors) { updFloors = floors; updSet = new Set(); updArr = []; for (var fk in floors || {}) { updSet.add(floors[fk]); updArr.push(floors[fk]); } }
    var fl = updSet, kids = scene.children, nf = updArr.length, st = stillStamp, j, m;
    for (i = 0, n = kids.length; i < n; i++) {
      c = kids[i];
      if (c._cullStill === st) { skipped++; continue; }
      if (fast) { for (j = 0; j < nf; j++) if (updArr[j] === c) break; if (j === nf) { up(c); continue; } }
      else if (!fl.has(c)) { up(c); continue; }
      // a floor group: itself, then its children but the hidden still ones (hidden floors too: the shaft view shows them)
      if (c.matrixAutoUpdate) c.updateMatrix();
      c.matrixWorld.multiplyMatrices(scene.matrixWorld, c.matrix); c.matrixWorldNeedsUpdate = false;
      var g = c.children, L = fast ? fastLists.get(c) : null;
      if (L && L.frame === st) { // part 5: applyFast marked the ones it hid this frame in the group's list (hs); the rest are walked
        var A = L.always, U = L.units, hs = L.hs;
        for (j = 0, m = A.length; j < m; j++) up(A[j]);
        for (j = 0, m = U.length; j < m; j++) { if (hs[j] === st) { skipped++; continue; } up(U[j]); }
        continue;
      }
      for (j = 0, m = g.length; j < m; j++) { if (g[j]._cullStill === st) { skipped++; continue; } up(g[j]); }
    }
    lastUpdate = { ms: performance.now() - t0, skipped: skipped };
    return lastUpdate;
  }
  function updateStats() { return { ms: +lastUpdate.ms.toFixed(3), skipped: lastUpdate.skipped }; }

  function stats() { return Object.assign({}, last, { ms: +last.ms.toFixed(3) }); }
  // The rooms an object counts as standing in (debug)
  function roomsOf(o) { var r = recs.get(o); return r ? (r.rooms ? r.rooms.map(function (n) { return roomNames[n]; }) : 'always') : 'unknown'; }

  // 2026-11-24 part 5 (debug): this frame's hiding and world update done the fast way and the way before, each followed by
  // restore(); the objects hidden (in order) and the objects updateWorld walked from must be the same. Leaves nothing hidden.
  function check(scene, floors, walk, layer) {
    function run(old) {
      apply(scene, floors, walk, { old: old, noRemeasure: true });
      var h = hidden.slice(0, hn), tr = [], f = fast; if (old) fast = false;
      try { updateWorld(scene, floors, layer, tr); } finally { fast = f; }
      restore();
      return { hidden: h, walked: tr };
    }
    var a = run(false), b = run(true), hd = a.hidden.length !== b.hidden.length ? -1 : 0, i;
    if (!hd) for (i = 0; i < a.hidden.length; i++) if (a.hidden[i] !== b.hidden[i]) hd++;
    var sa = new Set(a.walked), wd = a.walked.length === b.walked.length ? 0 : -1;
    if (!wd) for (i = 0; i < b.walked.length; i++) if (!sa.has(b.walked[i])) wd++;
    return { hidden: a.hidden.length, hiddenDiffer: hd, walked: a.walked.length, walkedDiffer: wd, fast: fast };
  }
  function setFast(v) { if (v !== undefined) fast = !!v; return fast; }

  return { setLevel: setLevel, apply: apply, restore: restore, stats: stats, roomsOf: roomsOf, roomsIn: roomsIn, updateWorld: updateWorld, updateStats: updateStats,
    check: check, setFast: setFast };
})();
