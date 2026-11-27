// ModelCopy (2026-11-26 load time): copies of a built model that share its geometry and materials (three.js clone), for
// things built many times in the same shape (loose loot of one look: item-look.js; containers of one type and size:
// models/container-look.js). The same rules as the prop model cache in models/prop-look.js:
//   ModelCopy.ok(model)    -> true when a copy keeps everything: no object carries fields of its own or render hooks, and
//                             userData is plain data or links to the model's own parts (WeaponKit's userData.parts)
//   ModelCopy.clone(model) -> the copy, its part links pointing at its own parts
// A copy must never change a shared geometry or material in place (swap in a copy of the material instead, as containers do).
var ModelCopy = (function () {
  var stdKeys = new Map();
  function plain(v, inTree, depth) {
    if (v === null || typeof v !== 'object') return typeof v !== 'function';
    if (v.isObject3D) return inTree.has(v);
    if (depth > 6) return false;
    var pr = Object.getPrototypeOf(v); if (pr !== Object.prototype && pr !== Array.prototype) return false;
    for (var k in v) if (!plain(v[k], inTree, depth + 1)) return false;
    return true;
  }
  function ok(g) {
    var good = true, inTree = new Set(); g.traverse(function (o) { inTree.add(o); });
    g.traverse(function (o) {
      if (!good) return;
      var C = o.constructor, std = stdKeys.get(C);
      if (std === undefined) { std = {}; try { Object.keys(new C()).forEach(function (k) { std[k] = 1; }); } catch (e) { std = null; } stdKeys.set(C, std); }
      if (!std || o.onBeforeRender !== THREE.Object3D.prototype.onBeforeRender || o.onAfterRender !== THREE.Object3D.prototype.onAfterRender) { good = false; return; }
      for (var k in o) if (Object.prototype.hasOwnProperty.call(o, k) && !std[k]) { good = false; return; }
      if (!plain(o.userData, inTree, 0)) good = false;
    });
    return good;
  }
  function copyData(v, map) {
    if (v === null || typeof v !== 'object') return v;
    if (v.isObject3D) return map.get(v);
    var out = Array.isArray(v) ? [] : {}; for (var k in v) out[k] = copyData(v[k], map); return out;
  }
  function clone(src) { // three.js clone() with userData copied by copyData (its own JSON copy would turn part links into text)
    var nodes = [], datas = [];
    src.traverse(function (o) { nodes.push(o); datas.push(o.userData); o.userData = {}; });
    var out;
    try { out = src.clone(); } finally { nodes.forEach(function (o, i) { o.userData = datas[i]; }); }
    var map = new Map(), i = 0; out.traverse(function (o) { map.set(nodes[i++], o); });
    i = 0; out.traverse(function (o) { o.userData = copyData(datas[i++], map); });
    return out;
  }
  return { ok: ok, clone: clone };
})();
