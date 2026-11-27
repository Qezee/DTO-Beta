// Glass windows from BluuPrints walls (2026-11-16). Laurent: walls can be "full glass windows, or arm-height window.
// Both of which can be shot through by Ballistic Weapons"; asked what a hit does: "Shatters".
// The panes come from LEVEL.windows (map-loader.js buildWalls): { id, fixed: 'x'|'z', at, from, to, y0, y1, a, b }
// (a pane in the line fixed = at, running from..to, from height y0 to y1). An intact pane stops movement, sight is clear
// through it, and it stops every shot except rounds of CONFIG.glass.throughFamilies, which shatter it and go on.
// A shattered pane is gone for the rest of the run: shards fall, broken glass (a floor hazard, loud to walk on) lies on
// both sides, the pane's sound plays and the noise carries (CONFIG.glass.breakNoise). Numbers: CONFIG.glass.
var Glass = (function () {
  var scene = null, panes = [], shards = [], added = [], onBreak = null;
  function G() { return CONFIG.glass; }
  function T() { return CONFIG.level.wallThickness; }

  function box(p) { // the pane's box, the wall's thickness
    var t = Math.max(G().thickness, 0.02) / 2;
    return p.fixed === 'x' ? { minX: p.at - t, maxX: p.at + t, minZ: p.from, maxZ: p.to } : { minX: p.from, maxX: p.to, minZ: p.at - t, maxZ: p.at + t };
  }

  function build(sc, level) {
    scene = sc; panes = [];
    var mat = new THREE.MeshLambertMaterial({ color: G().colour, transparent: true, opacity: G().opacity, depthWrite: false, side: THREE.DoubleSide });
    mat.emissive = new THREE.Color(0x0a1416);
    var frameMat = new THREE.MeshLambertMaterial({ color: G().frameColour });
    // tinted, bulletproof glass (2026-11-19): its own black see-through look; never breaks (rayBreak skips it, shotClear keeps it)
    var TT = G().tinted || {}, tintMat = new THREE.MeshLambertMaterial({ color: TT.colour, transparent: true, opacity: TT.opacity, depthWrite: false, side: THREE.DoubleSide });
    tintMat.emissive = new THREE.Color(TT.shine || 0); var tintFrame = new THREE.MeshLambertMaterial({ color: TT.frameColour || G().frameColour });
    (level.windows || []).forEach(function (w) {
      if (w.porthole || w.bars) return; // 2026-11-23: a porthole or barred window is drawn and made solid by world.js
      var b = box(w), len = w.to - w.from, h = w.y1 - w.y0, cx = (b.minX + b.maxX) / 2, cz = (b.minZ + b.maxZ) / 2, ym = (w.y0 + w.y1) / 2;
      var g = new THREE.Group();
      var pane = new THREE.Mesh(new THREE.BoxGeometry(b.maxX - b.minX, h, b.maxZ - b.minZ), w.tinted ? tintMat : mat);
      pane.position.set(cx, ym, cz); pane.renderOrder = 3; g.add(pane);
      // a thin frame round the pane, the wall's thickness (stays after the pane breaks)
      var t = T(), fw = 0.06, fr = new THREE.Group();
      function bar(sx, sy, sz, x, y, z) { var m = new THREE.Mesh(new THREE.BoxGeometry(sx, sy, sz), w.tinted ? tintFrame : frameMat); m.position.set(x, y, z); fr.add(m); }
      if (w.fixed === 'x') {
        bar(t, fw, len, cx, w.y0 + fw / 2, cz); bar(t, fw, len, cx, w.y1 - fw / 2, cz);
        bar(t, h, fw, cx, ym, w.from + fw / 2); bar(t, h, fw, cx, ym, w.to - fw / 2);
      } else {
        bar(len, fw, t, cx, w.y0 + fw / 2, cz); bar(len, fw, t, cx, w.y1 - fw / 2, cz);
        bar(fw, h, t, w.from + fw / 2, ym, cz); bar(fw, h, t, w.to - fw / 2, ym, cz);
      }
      g.add(fr); sc.add(g);
      var solid = { minX: b.minX, maxX: b.maxX, minZ: b.minZ, maxZ: b.maxZ, top: w.y1, mat: 'glass', glass: true, proof: !!w.tinted };
      var shot = { minX: b.minX, maxX: b.maxX, minY: w.y0, maxY: w.y1, minZ: b.minZ, maxZ: b.maxZ, mat: 'glass', glass: true, pane: w.id, proof: !!w.tinted };
      panes.push({ def: w, mesh: pane, solid: solid, shot: shot, broken: false });
    });
    return panes;
  }

  // A new run: every pane whole again, the shards and broken glass of the last run gone.
  function reset() {
    panes.forEach(function (p) { p.broken = false; p.mesh.visible = true; });
    shards.forEach(function (s) { scene.remove(s.mesh); s.mesh.geometry.dispose(); });
    shards = [];
    added.forEach(function (h) { Hazards.removeGlass(h.id); });
    added = [];
  }

  // Intact panes stop movement (Player, Astropods, Pirates) ...
  function colliders() { var out = []; for (var i = 0; i < panes.length; i++) if (!panes[i].broken) out.push(panes[i].solid); return out; }
  // ... and shots (the shot box carries glass: true, so a through-glass round can skip it)
  function shotBoxes() { var out = []; for (var i = 0; i < panes.length; i++) if (!panes[i].broken) out.push(panes[i].shot); return out; }
  function passes(family) { return G().throughFamilies.indexOf(family) >= 0; }
  // Shot boxes without the glass: what a through-glass round (and sight) is stopped by
  function clearOf(boxes) { return boxes.filter(function (b) { return !b.glass; }); }
  // What a through-glass round is stopped by: like clearOf, but tinted (bulletproof) glass still stops it (2026-11-19)
  function shotClear(boxes) { return boxes.filter(function (b) { return !b.glass || b.proof; }); }

  // A through-glass round from o along d (unit), stopping at dist: shatter every intact pane it crosses.
  function rayBreak(o, d, dist, by) {
    var n = 0;
    panes.forEach(function (p) {
      if (p.broken || p.def.tinted) return; // tinted glass is bulletproof
      var t = CombatRules.rayBox(o, d, p.shot);
      if (t >= 0 && t < dist) { shatter(p, { x: o.x + d.x * t, y: o.y + d.y * t, z: o.z + d.z * t }, by); n++; }
    });
    return n;
  }

  function shatter(p, at, by) {
    if (p.broken || p.def.tinted) return; // bulletproof: not even a thrown item or debug breaks it
    p.broken = true; p.mesh.visible = false;
    var w = p.def, mid = (w.from + w.to) / 2, cx = w.fixed === 'x' ? w.at : mid, cz = w.fixed === 'x' ? mid : w.at;
    at = at || { x: cx, y: (w.y0 + w.y1) / 2, z: cz };
    at.spaces = [w.a, w.b].filter(Boolean); // heard from the rooms either side (sound muffling, Astropod and Pirate hearing)
    // Shards: small slivers that fall to the floor on both sides and stay there
    var C = G(), len = w.to - w.from, mat = p.mesh.material;
    for (var i = 0; i < C.shardPieces; i++) {
      var s = 0.04 + Math.random() * 0.1, geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0, s, 0, s * 0.3, s * 0.2, 0, s], 3)); geo.computeVertexNormals();
      var m = new THREE.Mesh(geo, mat), u = w.from + Math.random() * len, y = w.y0 + Math.random() * (w.y1 - w.y0), side = Math.random() < 0.5 ? -1 : 1;
      if (w.fixed === 'x') m.position.set(w.at, y, u); else m.position.set(u, y, w.at);
      m.rotation.set(Math.random() * 6, Math.random() * 6, Math.random() * 6);
      var out = side * (0.3 + Math.random() * 1.6);
      scene.add(m);
      shards.push({ mesh: m, vx: w.fixed === 'x' ? out : (Math.random() - 0.5) * 0.6, vz: w.fixed === 'x' ? (Math.random() - 0.5) * 0.6 : out, vy: Math.random() * 1.2, t: 0, spin: (Math.random() - 0.5) * 12 });
    }
    // Broken glass on the floor, both sides, where there is a room (a floor hazard: loud to walk on, CONFIG.hazards)
    var F = C.floorGlass, n = Math.max(1, Math.round(len * F.perMetre)), seg = len / n;
    [-1, 1].forEach(function (side) {
      for (var k = 0; k < n; k++) {
        var u0 = w.from + seg * (k + 0.5), off = w.at + side * (T() / 2 + F.depth / 2);
        var x = w.fixed === 'x' ? off : u0, z = w.fixed === 'x' ? u0 : off;
        if (typeof LevelGraph !== 'undefined' && !LevelGraph.spaceAt(LEVEL, x, z)) continue;
        var h = { id: 'pane-' + w.id + '-' + (side < 0 ? 'a' : 'b') + k, type: 'glass', x: x, z: z,
          rx: w.fixed === 'x' ? F.depth / 2 : seg / 2 + 0.1, rz: w.fixed === 'x' ? seg / 2 + 0.1 : F.depth / 2 };
        if (Hazards.addGlass(h)) added.push(h);
      }
    });
    if (typeof Sfx !== 'undefined') Sfx.from({ x: at.x, z: at.z }, C.breakNoise * 1.5).shatter();
    if (onBreak) onBreak(p, at, by);
  }

  function update(dt) {
    for (var i = 0; i < shards.length; i++) {
      var s = shards[i];
      if (s.t >= G().shardLife) continue;
      s.t += dt; s.vy -= 9.8 * dt;
      var m = s.mesh; m.position.x += s.vx * dt; m.position.z += s.vz * dt; m.position.y += s.vy * dt; m.rotation.x += s.spin * dt;
      if (m.position.y <= 0.01) { m.position.y = 0.01; m.rotation.set(-Math.PI / 2, 0, Math.random() * 6); s.t = G().shardLife; }
    }
  }

  return {
    build: build, reset: reset, update: update, colliders: colliders, shotBoxes: shotBoxes, passes: passes, clearOf: clearOf, shotClear: shotClear,
    rayBreak: rayBreak, setOnBreak: function (fn) { onBreak = fn; },
    shatterId: function (id) { var p = panes.filter(function (q) { return q.def.id === id; })[0]; if (p) shatter(p, null, 'debug'); return !!p; },
    state: function () { return panes.map(function (p) { return { id: p.def.id, broken: p.broken, fixed: p.def.fixed, at: p.def.at, from: p.def.from, to: p.def.to, y0: p.def.y0, y1: p.def.y1 }; }); }
  };
})();
