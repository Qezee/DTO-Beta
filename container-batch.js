// ContainerBatch (2026-11-19, Laurent on the Locker Room's draw calls: "lets see what we can do about that as well to minimize
// performance losses"). Drawing only: nothing here changes what the game knows about containers.
// A loot container standing still and shut is already drawn as one mesh per material (R887 A, models/container-look.js), but
// each container keeps its own material copies so it can go dark alone once searched, so a row of 13 crew lockers still cost
// about 78 draw calls. Here every container of a room that is shut, still, not searched and not glowing under the aim is drawn
// in a batch with the containers of its type standing next to it (a row of lockers) instead: their shut copies merged into one mesh per source material (the Locker Room's 13
// crew lockers: about 6 calls in all, not 78). The moment one starts to open, is searched (goes dark) or is aimed at (the amber glow needs its own meshes), it
// leaves the batch, draws itself again, and the room's batch is rebuilt without it; it comes back when it is shut, still and
// undarkened again (a new run). A batch is a child of the scene placed at its containers' middle, so room culling (cull.js)
// treats it as one thing in that room.
//   ContainerBatch.init(scene)         once (Loot.init)
//   ContainerBatch.update(boxes)       each frame after the containers' looks are set (Loot.update)
//   ContainerBatch.stats()             { batches, members, rebuilds, ms } (debug)
//   ContainerBatch.selfCheck()         the full regrouping on the last list: { same } when it changed nothing (debug)
// CONFIG.containerModels.roomBatch: false turns it off (each container draws itself, as before).
var ContainerBatch = (function () {
  var scene = null, cells = {}, rebuilds = 0, lastMs = 0;
  var AIM_HOLD = 400; // ms after the aim leaves a container before it may rejoin (so the glow never flickers) [CLAUDE]

  function enabled() {
    var c = (typeof CONFIG !== 'undefined' && CONFIG.containerModels) || {};
    return c.roomBatch !== false && c.still !== false && typeof StaticBatch !== 'undefined' && !!StaticBatch.join;
  }
  // The room a container stands in (a shaped room's pieces count as one room), or null
  // The room a container stands in, found the way room culling finds it (the space at its drawn position; a shaped room's
  // pieces count as one room), or null
  function roomOf(b) {
    if (b.cell !== undefined) return b.cell;
    var wp = b.look.group.getWorldPosition(new THREE.Vector3()), sp = LevelGraph.spaceAt(LEVEL, wp.x, wp.z);
    return (b.cell = sp ? (sp.splitOf || sp.id) : null);
  }
  function wants(b, now) {
    var L = b.look;
    if (!L || !L.hold || !L.stillShut || b.corpse || b.opened || b.openAmt > 0 || L.isDark()) return false;
    if (b.glowAt && now - b.glowAt < AIM_HOLD) return false;
    return !!L.stillShut() && roomOf(b) !== null;
  }

  function clear(cell) {
    var c = cells[cell]; if (!c) return;
    c.meshes.forEach(function (m) { if (m.parent) m.parent.remove(m); m.geometry.dispose(); m.material.dispose(); });
    c.meshes = [];
  }
  function build(cell) {
    var c = cells[cell], members = c.members;
    clear(cell);
    if (members.length < 2) return; // one container gains nothing: it draws itself
    var origin = new THREE.Vector3(), wp = new THREE.Vector3(), buckets = {}, order = [];
    members.forEach(function (b) { b.look.group.getWorldPosition(wp); origin.add(wp); });
    origin.multiplyScalar(1 / members.length);
    var toCell = new THREE.Matrix4().makeTranslation(-origin.x, -origin.y, -origin.z), rel = new THREE.Matrix4();
    members.forEach(function (b) {
      var st = b.look.stillShut(); st.updateWorldMatrix(true, true); // 2026-11-24: its parents too (Cull.updateWorld skips hidden still things)
      st.traverse(function (o) {
        if (!o.isMesh || Array.isArray(o.material) || !o.geometry.attributes.position) return;
        rel.multiplyMatrices(toCell, o.matrixWorld);
        var g = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone();
        g.morphAttributes = {}; g.clearGroups(); g.applyMatrix4(rel);
        if (rel.determinant() < 0) StaticBatch.flipWinding(g);
        var mk = o.material.userData.batchKey || o.material.uuid;
        var key = mk + '#' + (o.castShadow ? 1 : 0) + (o.receiveShadow ? 1 : 0) + '#' + o.renderOrder + '#' + o.layers.mask + '#' + StaticBatch.layout(g);
        if (!buckets[key]) { buckets[key] = { src: o.material, cast: o.castShadow, recv: o.receiveShadow, order: o.renderOrder, layers: o.layers.mask, geos: [] }; order.push(key); }
        buckets[key].geos.push(g);
      });
    });
    order.forEach(function (k) {
      var q = buckets[k], mat = q.src.clone(); // its own copy: a member going dark later never darkens the batch
      var m = new THREE.Mesh(StaticBatch.join(q.geos), mat);
      m.name = 'containerBatch:' + cell; m.castShadow = q.cast; m.receiveShadow = q.recv; m.renderOrder = q.order; m.layers.mask = q.layers;
      m.position.copy(origin); m.matrixAutoUpdate = false; m.updateMatrix();
      m.userData.containerBatch = { cell: cell, members: members.length };
      scene.add(m); c.meshes.push(m);
    });
    rebuilds++;
  }

  function init(sc) {
    Object.keys(cells).forEach(clear);
    scene = sc; cells = {}; rebuilds = 0; lastBoxes = []; lastFlags = []; lastOn = null;
  }
  // Containers that stand together: within LINK m of each other, in a chain (a row of lockers). Containers far apart in one
  // batch cost more than they save: the merged mesh is drawn (and shadowed) whenever either is in view.
  var LINK = 1.5; // m, centre to centre [CLAUDE]
  function clusters(list) {
    var left = list.slice(), out = [];
    while (left.length) {
      var grp = [left.shift()];
      for (var i = 0; i < grp.length; i++) for (var j = left.length - 1; j >= 0; j--) {
        var a = grp[i].def, c = left[j].def;
        if (Math.abs(a.x - c.x) <= LINK && Math.abs(a.z - c.z) <= LINK && Math.hypot(a.x - c.x, a.z - c.z) <= LINK) grp.push(left.splice(j, 1)[0]);
      }
      out.push(grp);
    }
    return out;
  }
  // 2026-11-24 performance (Asclepius, 1,741 containers: about 2 ms a frame regrouping them all): the batches depend only on which
  // containers want a batch (wants()), in list order, and their fixed room, type, look and place. When the list and every container's
  // answer are the same as last frame, nothing would change: the regrouping is skipped. Any answer that changes (opened, searched,
  // aimed at, the aim's hold running out, the list growing or shrinking) runs it in full, as before.
  var lastBoxes = [], lastFlags = [], lastOn = null;
  function flagOf(b, on, now) { return on && b.look && b.look.hold ? (wants(b, now) ? 1 : 0) : 2; }
  function update(boxes, force) {
    if (!scene) return;
    var t0 = performance.now(), on = enabled(), now = t0, groups = {}, want = {}, dirty = {}, i, n = boxes.length;
    if (!force && on === lastOn && n === lastBoxes.length) {
      for (i = 0; i < n; i++) if (boxes[i] !== lastBoxes[i] || flagOf(boxes[i], on, now) !== lastFlags[i]) break;
      if (i === n) { lastMs = performance.now() - t0; return; }
    }
    lastOn = on; lastBoxes.length = n; lastFlags.length = n;
    for (i = 0; i < n; i++) { lastBoxes[i] = boxes[i]; lastFlags[i] = flagOf(boxes[i], on, now); }
    // one batch per room, container type (with its look) and group standing together: different types share no material, so
    // merging them saves nothing; a container standing alone draws itself
    if (on) boxes.forEach(function (b, k) {
      if (lastFlags[k] !== 1) return;
      var g = roomOf(b) + '|' + (b.def.type || 'locker') + (b.look.option || '');
      (groups[g] = groups[g] || []).push(b);
    });
    Object.keys(groups).forEach(function (g) {
      clusters(groups[g]).forEach(function (grp) {
        var name = g + '|' + grp.map(function (b) { return b.def.id; }).sort()[0]; // named by its first id, so it keeps its name
        want[name] = grp; grp.forEach(function (b) { b.wantCell = name; });
      });
    });
    boxes.forEach(function (b) {
      if (!b.look || !b.look.hold) return;
      var cell = b.wantCell || null; b.wantCell = null;
      if ((b.inBatch || null) !== cell) { if (cell) dirty[cell] = true; if (b.inBatch) dirty[b.inBatch] = true; }
    });
    var keys = Object.keys(dirty);
    if (!keys.length) return;
    keys.forEach(function (cell) {
      var c = cells[cell] || (cells[cell] = { members: [], meshes: [] });
      c.members.forEach(function (b) { if (b.inBatch === cell) { b.inBatch = null; b.look.hold(false); } });
      c.members = want[cell] || [];
      build(cell);
      var drawn = c.meshes.length > 0;
      c.members.forEach(function (b) { b.inBatch = cell; b.look.hold(drawn); }); // alone: in the set, but draws itself
    });
    Object.keys(cells).forEach(function (k) { if (!cells[k].members.length && !cells[k].meshes.length) delete cells[k]; });
    lastMs = performance.now() - t0;
  }
  function stats() {
    var n = 0, m = 0, k = 0;
    Object.keys(cells).forEach(function (c) { if (cells[c].meshes.length) { n++; k += cells[c].meshes.length; m += cells[c].members.length; } });
    return { batches: n, meshes: k, members: m, rebuilds: rebuilds, ms: +lastMs.toFixed(2) };
  }
  // Debug (2026-11-24): the full regrouping on the last list; { same: true } when it changed nothing (what the skip assumes)
  function selfCheck() {
    var list = lastBoxes.slice(), before = list.map(function (b) { return b.inBatch || null; }), r0 = rebuilds;
    update(list, true);
    var moved = list.filter(function (b, i) { return (b.inBatch || null) !== before[i]; }).length;
    return { same: moved === 0 && rebuilds === r0, moved: moved, rebuilt: rebuilds - r0, boxes: list.length };
  }
  return { init: init, update: update, stats: stats, selfCheck: selfCheck };
})();
