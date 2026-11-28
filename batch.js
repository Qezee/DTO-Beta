// StaticBatch (F0 of the furnishing plan, 2026-11-18): merges meshes that never move or change (map props and
// wall fixtures) into one mesh per (cell, material, shadow flags, vertex layout). A room of props then costs a few
// draw calls instead of one per prop part, and each room's batch is still culled on its own (cells are rooms).
//   StaticBatch.merge(parent, roots, cellOf) -> { from, to, cells }
//     parent: the group the roots hang under (a floor's world group); roots: prop groups to fold in
//     cellOf(x, z): the cell (room id) a root at that spot belongs to
//   Meshes stay out of the batch when they are skinned, instanced, multi-material, hidden, have morph targets,
//   or carry userData.noBatch (anything a system changes later must set that).
// Materials: shared ones (WeaponKit's cache) merge by identity; Basic and Lambert faces made one per prop (PropLook
// face()) merge when every setting that changes the look is the same (same texture, colour, emissive, flags).
var StaticBatch = (function () {
  var canon = {};
  // 2026-11-28 memory (Asclepius stutter, garbage-collector pauses): the upload callback that drops the page's copy is one shared
  // function. Made inside join / joinParts it kept their whole scope alive for as long as the merged mesh lived (three.js keeps
  // the attribute in its vertex-array cache): every source geometry, its matrix and the part list, about 150 MB on Asclepius.
  function dropArray() { this.array = null; }
  function matKey(m) {
    if (m.hasOwnProperty('onBeforeCompile') || !(m.isMeshBasicMaterial || m.isMeshLambertMaterial)) return m.uuid;
    return [m.type, m.map ? m.map.uuid : '-', m.color.getHexString(), m.emissive ? m.emissive.getHexString() : '-',
      m.emissiveIntensity, m.transparent, m.opacity, m.side, m.alphaTest, m.depthWrite, m.depthTest, m.fog, m.toneMapped,
      m.vertexColors, m.blending, m.polygonOffset, m.polygonOffsetFactor, m.polygonOffsetUnits].join('|');
  }
  function shared(m) {
    var k = matKey(m);
    if (k === m.uuid) return m;
    return canon[k] || (canon[k] = m);
  }
  function batchable(o) {
    if (!o.isMesh || o.isSkinnedMesh || o.isInstancedMesh || Array.isArray(o.material)) return false;
    if (o.userData.noBatch || o.geometry.morphAttributes && Object.keys(o.geometry.morphAttributes).length) return false;
    for (var p = o; p; p = p.parent) if (!p.visible) return false;
    return !!o.geometry.attributes.position;
  }
  function layout(g) {
    return Object.keys(g.attributes).sort().map(function (n) { var a = g.attributes[n]; return n + a.itemSize + (a.normalized ? 'n' : ''); }).join(',');
  }
  function flipWinding(g) { // a mirrored transform turns triangles inside out: swap two corners of each
    for (var n in g.attributes) {
      var a = g.attributes[n], s = a.itemSize, arr = a.array;
      for (var i = 0; i + 2 < a.count; i += 3) for (var k = 0; k < s; k++) { var t = arr[(i + 1) * s + k]; arr[(i + 1) * s + k] = arr[(i + 2) * s + k]; arr[(i + 2) * s + k] = t; }
    }
  }
  function join(geos, free) {
    var out = new THREE.BufferGeometry(), first = geos[0];
    Object.keys(first.attributes).forEach(function (n) {
      var a0 = first.attributes[n], total = 0;
      geos.forEach(function (g) { total += g.attributes[n].array.length; });
      var arr = new a0.array.constructor(total), off = 0;
      geos.forEach(function (g) { arr.set(g.attributes[n].array, off); off += g.attributes[n].array.length; g.dispose(); });
      var attr = new THREE.BufferAttribute(arr, a0.itemSize, a0.normalized);
      // 2026-11-23 (Asclepius crash): the browser tab ran out of memory. The merged arrays stayed in the page after going
      // to the graphics card (about 775 MB on Asclepius). Drop the page's copy once uploaded; bounds are already computed below.
      if (free) attr.onUpload(dropArray); // only map-wide batches: container-batch and still groups clone theirs again later
      out.setAttribute(n, attr);
    });
    out.computeBoundingSphere(); out.computeBoundingBox();
    return out;
  }

  // A geometry joinParts can write straight from: plain (not interleaved) attributes, and position, normal and tangent not
  // normalized (those three are turned by the part's matrix). Anything else goes the old way (a copy made and turned here).
  function directOk(g) {
    var A = g.attributes;
    if (!A.position) return false;
    for (var n in A) { var a = A[n]; if (a.isInterleavedBufferAttribute || !a.array) return false; if ((n === 'position' || n === 'normal' || n === 'tangent') && (a.normalized || a.itemSize < 3)) return false;
      if (!g.index && a.array.length !== A.position.count * a.itemSize) return false; } // a geometry whose attributes disagree on the vertex count
    if (g.index && (g.index.isInterleavedBufferAttribute || !g.index.array)) return false;
    return !!A.position;
  }
  // join() for merge's parts: { src, m, flip } (a source geometry and its matrix) or { g } (a copy already turned). Gives the same
  // arrays as join(copies): toNonIndexed (each index's vertex), BufferGeometry.applyMatrix4 (position by the matrix with the w
  // divide, normal by the normal matrix then normalised, tangent's x y z as a direction then normalised), flipWinding, in that
  // order, the attributes in the first part's order, and the page's copy dropped once uploaded (as join(geos, true)).
  function joinParts(parts) {
    var out = new THREE.BufferGeometry(), f = parts[0], firstA = f.g ? f.g.attributes : f.src.attributes;
    function countOf(p) { return p.g ? p.g.attributes.position.count : (p.src.index ? p.src.index.array.length : p.src.attributes.position.count); }
    var nm = new THREE.Matrix3();
    Object.keys(firstA).forEach(function (n) {
      var a0 = firstA[n], S = a0.itemSize, total = 0, i;
      for (i = 0; i < parts.length; i++) total += parts[i].g ? parts[i].g.attributes[n].array.length : countOf(parts[i]) * S;
      var arr = new a0.array.constructor(total), off = 0;
      for (i = 0; i < parts.length; i++) {
        var p = parts[i];
        if (p.g) { arr.set(p.g.attributes[n].array, off); off += p.g.attributes[n].array.length; continue; }
        var src = p.src.attributes[n], sa = src.array, idx = p.src.index ? p.src.index.array : null, cnt = countOf(p), e = p.m.elements, v, j, si, di, x, y, z;
        // the vertices in order (toNonIndexed), then turned
        if (idx) { for (v = 0; v < cnt; v++) { si = idx[v] * S; di = off + v * S; for (j = 0; j < S; j++) arr[di + j] = sa[si + j]; } }
        else arr.set(sa.length === cnt * S ? sa : sa.subarray(0, cnt * S), off);
        if (n === 'position') {
          for (v = 0; v < cnt; v++) { di = off + v * S; x = arr[di]; y = arr[di + 1]; z = arr[di + 2];
            var w = 1 / (e[3] * x + e[7] * y + e[11] * z + e[15]);
            arr[di] = (e[0] * x + e[4] * y + e[8] * z + e[12]) * w; arr[di + 1] = (e[1] * x + e[5] * y + e[9] * z + e[13]) * w; arr[di + 2] = (e[2] * x + e[6] * y + e[10] * z + e[14]) * w; }
        } else if (n === 'normal' || n === 'tangent') {
          var r = n === 'normal' ? nm.getNormalMatrix(p.m).elements : null;
          for (v = 0; v < cnt; v++) { di = off + v * S; x = arr[di]; y = arr[di + 1]; z = arr[di + 2]; var X, Y, Z;
            if (r) { X = r[0] * x + r[3] * y + r[6] * z; Y = r[1] * x + r[4] * y + r[7] * z; Z = r[2] * x + r[5] * y + r[8] * z; }
            else { X = e[0] * x + e[4] * y + e[8] * z; Y = e[1] * x + e[5] * y + e[9] * z; Z = e[2] * x + e[6] * y + e[10] * z; }
            var k = 1 / (Math.sqrt(X * X + Y * Y + Z * Z) || 1); arr[di] = X * k; arr[di + 1] = Y * k; arr[di + 2] = Z * k; }
        }
        if (p.flip) for (v = 0; v + 2 < cnt; v += 3) for (j = 0; j < S; j++) { var t = arr[off + (v + 1) * S + j]; arr[off + (v + 1) * S + j] = arr[off + (v + 2) * S + j]; arr[off + (v + 2) * S + j] = t; }
        off += cnt * S;
      }
      for (i = 0; i < parts.length; i++) if (parts[i].g) parts[i].g.dispose();
      var attr = new THREE.BufferAttribute(arr, S, a0.normalized);
      attr.onUpload(dropArray); // as join(geos, true): the page's copy dropped once on the graphics card (2026-11-23 Asclepius memory)
      out.setAttribute(n, attr);
    });
    out.computeBoundingSphere(); out.computeBoundingBox();
    return out;
  }

  function merge(parent, roots, cellOf) {
    var buckets = {}, from = 0, cells = {}, inv = new THREE.Matrix4(), rel = new THREE.Matrix4(), wp = new THREE.Vector3();
    parent.updateMatrixWorld(true);
    inv.copy(parent.matrixWorld).invert();
    roots.forEach(function (root) {
      if (!root || root.parent == null) return;
      root.getWorldPosition(wp);
      var cell = cellOf(wp.x, wp.z), taken = [];
      root.traverse(function (o) {
        if (!batchable(o)) return;
        rel.multiplyMatrices(inv, o.matrixWorld);
        // 2026-11-24 performance: a plain geometry is kept as a part (its geometry and matrix) and written straight into the
        // merged arrays by joinParts, with the same sums as below (Asclepius made 104,721 throwaway copies here, about 1.5 s)
        var part = directOk(o.geometry) ? { src: o.geometry, m: rel.clone(), flip: rel.determinant() < 0 } : null, g = null;
        if (!part) {
          g = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone();
          g.morphAttributes = {}; g.clearGroups();
          g.applyMatrix4(rel);
          if (rel.determinant() < 0) flipWinding(g);
        }
        var m = shared(o.material);
        var key = cell + '#' + m.uuid + '#' + (o.castShadow ? 1 : 0) + (o.receiveShadow ? 1 : 0) + '#' + o.renderOrder + '#' + o.layers.mask + '#' + layout(part ? o.geometry : g);
        (buckets[key] = buckets[key] || { cell: cell, mat: m, cast: o.castShadow, recv: o.receiveShadow, order: o.renderOrder, layers: o.layers.mask, geos: [] }).geos.push(part || { g: g });
        taken.push(o); from++;
      });
      taken.forEach(function (o) { o.parent.remove(o); });
      var left = false; root.traverse(function (o) { if (o.isMesh || o.isLight || o.isSprite || o.isPoints || o.isLine) left = true; });
      if (!left) root.parent.remove(root);
    });
    var to = 0;
    Object.keys(buckets).forEach(function (k) {
      var b = buckets[k], mesh = new THREE.Mesh(joinParts(b.geos), b.mat);
      mesh.name = 'batch:' + b.cell; mesh.castShadow = b.cast; mesh.receiveShadow = b.recv; mesh.renderOrder = b.order; mesh.layers.mask = b.layers;
      mesh.matrixAutoUpdate = false; mesh.updateMatrix();
      mesh.userData.batch = { cell: b.cell, parts: b.geos.length };
      parent.add(mesh); to++; cells[b.cell] = (cells[b.cell] || 0) + 1;
    });
    return { from: from, to: to, cells: Object.keys(cells).length };
  }
  // fold(node, skip) (2026-11-19, room culling R794 D: doors): merge every mesh under node, node itself included when it is a
  // mesh, into one mesh per material (by identity: a material that changes later, a door's status light, keeps doing so)
  // and shadow flags, in node's own coordinates, so node can still move as one. skip: objects whose subtrees stay as they are
  // (a door's sliding panels, folded on their own; holograms and screens that are shown and hidden). Returns { from, to }.
  // 2026-11-26 load time: fold's results are shared. Doors and containers of one shape fold to the very same arrays (Asclepius:
  // 752 doors in about 18 shapes, 1,723 containers in 28), and each copy was a geometry of its own that the graphics card got
  // separately (about 21,000 at load, each a few buffers; the cost is per buffer, not per byte). A result whose arrays match an
  // earlier one bit for bit is dropped and the earlier geometry used instead: same vertices, same picture. Nothing changes a
  // folded geometry afterwards (doors and lids move by their transforms; container-batch.js reads them into copies of its own).
  // CONFIG.look.shareFolds false = every fold keeps its own. StaticBatch.shareInfo() -> { made, hits }.
  var shareMap = new Map(), shareStats = { made: 0, hits: 0 };
  function shareOn() { return !(typeof CONFIG !== 'undefined' && CONFIG.look && CONFIG.look.shareFolds === false); }
  function words(arr) { return arr.byteLength % 4 === 0 ? new Uint32Array(arr.buffer, arr.byteOffset, arr.byteLength >> 2) : new Uint8Array(arr.buffer, arr.byteOffset, arr.byteLength); }
  function geoHash(g) {
    var names = Object.keys(g.attributes).sort(), h = 0x811c9dc5 | 0, key = '';
    for (var i = 0; i < names.length; i++) {
      var a = g.attributes[names[i]], w = words(a.array);
      key += names[i] + a.itemSize + (a.normalized ? 'n' : '') + a.array.constructor.name + a.array.length + ',';
      for (var j = 0; j < w.length; j++) h = Math.imul(h ^ w[j], 16777619);
    }
    return key + (h >>> 0);
  }
  function sameGeo(a, b) {
    for (var n in a.attributes) {
      var x = a.attributes[n], y = b.attributes[n];
      if (!y || x.itemSize !== y.itemSize || x.normalized !== y.normalized || x.array.constructor !== y.array.constructor || x.array.length !== y.array.length) return false;
      var wx = words(x.array), wy = words(y.array);
      for (var j = 0; j < wx.length; j++) if (wx[j] !== wy[j]) return false;
    }
    return Object.keys(a.attributes).length === Object.keys(b.attributes).length;
  }
  function share(geo) {
    if (!shareOn() || geo.index || geo.groups.length || Object.keys(geo.morphAttributes).length) return geo;
    for (var n in geo.attributes) if (!geo.attributes[n].array || geo.attributes[n].isInterleavedBufferAttribute) return geo;
    var k = geoHash(geo), list = shareMap.get(k);
    if (list) for (var i = 0; i < list.length; i++) if (sameGeo(list[i], geo)) { shareStats.hits++; geo.dispose(); return list[i]; }
    if (!list) shareMap.set(k, list = []);
    list.push(geo); shareStats.made++;
    return geo;
  }
  function fold(node, skip) {
    var buckets = {}, order = [], taken = [], inv = new THREE.Matrix4(), rel = new THREE.Matrix4();
    node.updateMatrixWorld(true);
    inv.copy(node.matrixWorld).invert();
    (function walk(o) {
      if (skip && skip.indexOf(o) >= 0) return;
      if (batchable(o)) {
        rel.multiplyMatrices(inv, o.matrixWorld);
        var g = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone();
        g.morphAttributes = {}; g.clearGroups(); g.applyMatrix4(rel);
        if (rel.determinant() < 0) flipWinding(g);
        var key = o.material.uuid + '#' + (o.castShadow ? 1 : 0) + (o.receiveShadow ? 1 : 0) + '#' + o.renderOrder + '#' + o.layers.mask + '#' + layout(g);
        if (!buckets[key]) { buckets[key] = { mat: o.material, cast: o.castShadow, recv: o.receiveShadow, order: o.renderOrder, layers: o.layers.mask, geos: [], self: false }; order.push(key); }
        buckets[key].geos.push(g); if (o === node) buckets[key].self = true; else taken.push(o);
      }
      o.children.slice().forEach(walk);
    })(node);
    var from = taken.length + (order.some(function (k) { return buckets[k].self; }) ? 1 : 0);
    if (from < 2) { order.forEach(function (k) { buckets[k].geos.forEach(function (g) { g.dispose(); }); }); return { from: from, to: from }; }
    taken.forEach(function (o) { o.parent.remove(o); });
    order.forEach(function (k) {
      var b = buckets[k], geo = share(join(b.geos));
      if (b.self) { node.geometry = geo; return; } // node keeps its own material; its merged parts replace its geometry
      var m = new THREE.Mesh(geo, b.mat);
      m.castShadow = b.cast; m.receiveShadow = b.recv; m.renderOrder = b.order; m.layers.mask = b.layers;
      node.add(m);
    });
    // groups left empty by the merge go
    (function prune(o) { o.children.slice().forEach(function (c) { if (skip && skip.indexOf(c) >= 0) return; prune(c); if (c.isGroup && !c.children.length) o.remove(c); }); })(node);
    return { from: from, to: order.length };
  }
  return { shareInfo: function () { return { made: shareStats.made, hits: shareStats.hits }; }, merge: merge, matKey: matKey, fold: fold, join: join, flipWinding: flipWinding, layout: layout }; // join, flipWinding, layout: also used by container-batch.js
})();
