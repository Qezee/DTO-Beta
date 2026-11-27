// DrawStats (room culling C0, 2026-11-19): where one frame's draw calls go, and how many a room cull could save.
// Debug only: nothing here runs unless DTO.drawStats() is called. No game logic reads it.
//   DrawStats.frame(ctx, opts) -> { total, main, shadowEtc, byKind, byRoom, seen, cullable, best }
//     ctx: { renderer, scene, camera, render, level, floors (floor groups by floor), lamps (Look.lamps()), doors (Doors.all()),
//            loot (Loot.all()), walls (boxes that hide what is behind them: room walls, lintels, shut door panels) }
//     opts: { rays: [cols, rows] (default [64, 40]), step (m, default 0.25), rooms: true to list byRoom in full }
// How it counts: every mesh gets a counter in onBeforeRender for one real frame (ctx.render). In Three r149 the shadow map does
// not call onBeforeRender, so total (renderer.info) minus the counted calls is the flashlight-shadow pass and anything else
// drawn outside the scene's own render.
// Kind of a mesh: furniture (a StaticBatch), lamp (a lamp's glowing face), structure (a floor's walls, floors and ceilings,
// merged per material), prop (a map prop left out of the batch: it moves or is lit), door, container, view (the weapon
// and arms on the camera), creature (skinned), other.
// Room of a mesh: the batch's cell, the lamp's space, or the room at the middle of its bounding sphere; 'all' for the
// structure (one mesh spans the floor), '-' when it stands in no room.
// Rooms seen: rays from the camera over the screen (cols x rows), marched in steps, stopped by ctx.walls or by the room's
// floor and ceiling; every room a ray passes through is seen. This is the best a room cull through doorways could do
// (furniture never hides a room; the shaft view is not followed). cullable = main-pass calls of meshes in rooms not seen.
var DrawStats = (function () {
  function norm(sp) { return sp ? (sp.splitOf || sp.id) : null; }

  function tagFrom(list, kind, tags) {
    (list || []).forEach(function (it) {
      if (!it) return;
      Object.keys(it).forEach(function (k) {
        var v = it[k];
        if (v && v.isObject3D) { if (!tags.has(v)) tags.set(v, kind); }
        else if (v && typeof v === 'object' && !Array.isArray(v)) Object.keys(v).forEach(function (k2) { var w = v[k2]; if (w && w.isObject3D && !tags.has(w)) tags.set(w, kind); });
      });
    });
  }

  function seenRooms(ctx, opts) {
    var cam = ctx.camera, level = ctx.level, cols = (opts.rays || [64, 40])[0], rows = (opts.rays || [64, 40])[1], step = opts.step || 0.25;
    var far = cam.far || 120, seen = {}, o = cam.getWorldPosition(new THREE.Vector3()), v = new THREE.Vector3();
    var start = LevelGraph.spaceAt(level, o.x, o.z); if (start) seen[norm(start)] = true;
    for (var j = 0; j < rows; j++) for (var i = 0; i < cols; i++) {
      v.set((i + 0.5) / cols * 2 - 1, (j + 0.5) / rows * 2 - 1, 0.5).unproject(cam).sub(o).normalize();
      var d = { x: v.x, y: v.y, z: v.z }, hit = CombatRules.cast({ x: o.x, y: o.y, z: o.z }, d, far, ctx.walls, [], 0).dist, path = opts.trace ? [] : null;
      var last = start;
      for (var t = 0; t <= hit; t += step) {
        var x = o.x + d.x * t, y = o.y + d.y * t, z = o.z + d.z * t, sp = LevelGraph.spaceAt(level, x, z);
        if (path && (!path.length || path[path.length - 1].id !== (sp ? sp.id : '-'))) path.push({ id: sp ? sp.id : '-', x: +x.toFixed(2), y: +y.toFixed(2), z: +z.toFixed(2) });
        // C1 fix (2026-11-19): stop at a floor or ceiling before counting the room, and in a doorway or a wall's thickness
        // stop above the last room's ceiling (a ray rising over a wall top went on into the next room)
        var lim = sp || last;
        if (lim && (y < -(lim.sink || 0) || y > lim.h)) break;
        if (!sp) continue;
        seen[norm(sp)] = true; last = sp;
      }
      // opts.trace: a room id; the rays that reach it, with the pieces along them (room culling C1 checks)
      if (path && path.some(function (q) { return q.id !== '-' && norm(LevelGraph.byId(level)[q.id]) === opts.trace; })) (seen._traces = seen._traces || []).push({ i: i, j: j, hit: +hit.toFixed(2), path: path });
    }
    return seen;
  }

  function frame(ctx, opts) {
    opts = opts || {};
    var level = ctx.level, tags = new Map(), floors = [];
    Object.keys(ctx.floors || {}).forEach(function (k) { floors.push(ctx.floors[k]); });
    var lampFace = new Map();
    (ctx.lamps || []).forEach(function (l) { if (l.face) lampFace.set(l.face, l.def && l.def.space); });
    tagFrom(ctx.doors, 'door', tags); tagFrom(ctx.loot, 'container', tags);

    function classify(m) {
      if (m.userData.batch) return { kind: 'furniture', room: m.userData.batch.cell };
      if (lampFace.has(m)) { var ls = level.spaces.filter(function (s) { return s.id === lampFace.get(m); })[0]; return { kind: 'lamp', room: norm(ls) || lampFace.get(m) }; }
      var kind = null, top = m;
      for (var p = m; p; p = p.parent) {
        if (!kind && tags.has(p)) kind = tags.get(p);
        if (p === ctx.camera) { kind = kind || 'view'; break; }
        if (floors.indexOf(p) >= 0) { if (!kind) kind = p === m.parent && m.castShadow !== undefined && !m.name ? 'structure' : 'prop'; break; }
        if (p.parent === ctx.scene) top = p;
      }
      if (!kind) kind = m.isSkinnedMesh ? 'creature' : 'other';
      if (kind === 'structure') return { kind: kind, room: 'all' };
      if (kind === 'view') return { kind: kind, room: '-' };
      var g = m.geometry; if (g && !g.boundingSphere) g.computeBoundingSphere();
      var c = g && g.boundingSphere ? g.boundingSphere.center.clone().applyMatrix4(m.matrixWorld) : m.getWorldPosition(new THREE.Vector3());
      return { kind: kind, room: norm(LevelGraph.spaceAt(level, c.x, c.z)) || '-' };
    }

    // one real frame with a counter on every mesh
    var counts = new Map(), saved = [];
    ctx.scene.traverse(function (o) {
      if (!o.isMesh && !o.isLine && !o.isPoints && !o.isSprite) return;
      saved.push([o, o.onBeforeRender]);
      var prev = o.onBeforeRender;
      o.onBeforeRender = function () { counts.set(o, (counts.get(o) || 0) + 1); return prev.apply(this, arguments); };
    });
    var inf = ctx.renderer.info, auto = inf.autoReset;
    inf.autoReset = false; inf.reset();
    try { ctx.render(); } finally {
      saved.forEach(function (s) { s[0].onBeforeRender = s[1]; });
      var total = inf.render.calls, tris = inf.render.triangles; inf.autoReset = auto;
    }

    var seen = seenRooms(ctx, opts), byKind = {}, byRoom = {}, main = 0, cullable = 0, cullKind = {};
    counts.forEach(function (n, m) {
      var c = classify(m); main += n;
      byKind[c.kind] = (byKind[c.kind] || 0) + n;
      byRoom[c.room] = (byRoom[c.room] || 0) + n;
      if (c.room !== 'all' && c.room !== '-' && !/^g-?\d/.test(c.room) && !seen[c.room]) { cullable += n; cullKind[c.kind] = (cullKind[c.kind] || 0) + n; }
    });
    var rooms = Object.keys(byRoom).sort(function (a, b) { return byRoom[b] - byRoom[a]; });
    var roomList = (opts.rooms ? rooms : rooms.slice(0, 12)).map(function (r) { return r + ' ' + byRoom[r] + (r === 'all' || r === '-' ? '' : seen[r] ? ' seen' : ' hidden'); });
    var shadowEtc = total - main;
    return {
      total: total, triangles: tris, main: main, shadowEtc: shadowEtc, byKind: byKind, rooms: roomList,
      roomsDrawn: rooms.filter(function (r) { return r !== 'all' && r !== '-'; }).length, roomsSeen: Object.keys(seen).length, seen: Object.keys(seen).sort(),
      cullable: cullable, cullableByKind: cullKind,
      // the best a room cull could reach: the main pass less the cullable calls, the shadow pass cut in the same proportion
      best: Math.round(main - cullable + shadowEtc * (main ? (main - cullable) / main : 1))
    };
  }

  // seen(ctx, opts): only the rays (no frame drawn): { roomId: true } (room culling C1 compares the walk with it)
  return { frame: frame, seen: seenRooms };
})();
