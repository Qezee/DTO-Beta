// Builds the grey-box ship from LEVEL: floors, ceilings, walls with door gaps, props, lights, signs.
// Returns solid boxes for collision: { minX, maxX, minZ, maxZ, top }.
var World = (function () {
  var P = CONFIG.palette, LK = CONFIG.look, LOOK = !!(LK && LK.inGame); // Round 32: textured, lamp-lit look

  function mat(color, emissive) {
    var m = new THREE.MeshLambertMaterial({ color: color });
    if (emissive) m.emissive = new THREE.Color(emissive);
    return m;
  }

  // Textured look: one cached material per (kind, colour); flagged so its boxes get merged
  function tex(kind, colour) {
    var m = TextureVariants.material(LK.textureSet, kind, colour);
    m.userData.tex = true; m.userData.texKind = kind;
    return m;
  }

  var M = null;
  function materials() {
    if (M) return M;
    if (LOOK) M = {
      wall: tex('wallPanel', P.wall), wallLower: tex('wallPanel', P.wallLower), trim: tex('crate', P.trim),
      floor: tex('floorPlate', P.floor), floorCorridor: tex('grating', P.floorCorridor), ceiling: tex('ceiling', P.ceiling),
      crate: tex('crate', P.crate), metal: tex('crate', P.metal), container: tex('crate', P.container), pipe: tex('crate', P.pipe),
      lampRoom: mat(0x222222, P.lightRoom), lampCorridor: mat(0x222222, P.lightCorridor),
      lampAirlock: mat(0x222222, P.lightAirlock), stripe: mat(0x1c1c1c, LK.stripeGlow)
    };
    else M = {
      wall: mat(P.wall), wallLower: mat(P.wallLower), trim: mat(P.trim),
      floor: mat(P.floor), floorCorridor: mat(P.floorCorridor), ceiling: mat(P.ceiling),
      crate: mat(P.crate), metal: mat(P.metal), container: mat(P.container), pipe: mat(P.pipe),
      lampRoom: mat(0x222222, P.lightRoom), lampCorridor: mat(0x222222, P.lightCorridor),
      lampAirlock: mat(0x222222, P.lightAirlock), stripe: mat(0x1c1c1c, 0x6a4a10)
    };
    return M;
  }

  // While building with the look on, textured boxes are collected per material and merged into one mesh each
  // (hundreds of boxes become about ten draw calls). UVs come from world position (Textures.boxUV).
  var merge = null;
  // 2026-11-17: Sector skins. A space in a Sector with skins (CONFIG.look.sectorSkins) gets that skin's wall, lower, trim,
  // floor and ceiling; anything else (and the grey-box look) keeps the normal materials.
  function skinMats(sp) {
    var mm = materials();
    if (!LOOK || !sp || typeof SectorSkins === 'undefined') return mm;
    var s = SectorSkins.spaceMaterials(sp);
    return s ? Object.assign({}, mm, s) : mm;
  }
  function addBox(group, w, h, d, x, y, z, material) {
    var geo = new THREE.BoxGeometry(w, h, d);
    if (merge && material.userData.tex) {
      Textures.boxUV(geo, x, y, z); geo.translate(x, y, z);
      (merge[material.uuid] = merge[material.uuid] || { mat: material, geos: [] }).geos.push(geo);
      return null;
    }
    var mesh = new THREE.Mesh(geo, material);
    mesh.position.set(x, y, z);
    group.add(mesh);
    return mesh;
  }

  // 2026-11-18 (slanted walls): a box turned ang radians about the vertical (its w side runs along (cos ang, -sin ang))
  // 2026-11-28 (Laurent: "Remove all the tomatoes from the planters except the planters in hydroponics"): a planter gets Feral
  // Tomato spots only inside a room whose label (or its sectioned parent's) matches CONFIG.loot.tomatoSpawn.rooms (none listed = every room)
  function tomatoRoomOk(level, p) {
    var R = (CONFIG.loot.tomatoSpawn || {}).rooms; if (!R || !R.length) return true;
    var sps = (level.spaces || []).filter(function (sp) { return (sp.floor || 1) === (p.floor || 1) && p.x >= sp.x0 && p.x <= sp.x1 && p.z >= sp.z0 && p.z <= sp.z1; });
    function lab(sp) { var par = sp.sectionOf || sp.splitOf || String(sp.id).split('.')[0], ps = (level.spaces || []).filter(function (q) { return q.id === par; })[0]; return [sp.label || '', ps ? ps.label || '' : ''].join(' ').toLowerCase(); }
    return sps.some(function (sp) { var l = lab(sp); return R.some(function (r) { return l.indexOf(String(r).toLowerCase()) >= 0; }); });
  }
  function stripeTag(m) { if (m) m.userData.stripe = true; return m; } // C4: merged per material once the floor is built
  function addTurnedBox(group, w, h, d, x, y, z, ang, material) {
    var geo = new THREE.BoxGeometry(w, h, d); geo.rotateY(ang);
    if (merge && material.userData.tex) {
      Textures.boxUV(geo, x, y, z); geo.translate(x, y, z);
      (merge[material.uuid] = merge[material.uuid] || { mat: material, geos: [] }).geos.push(geo);
      return null;
    }
    var mesh = new THREE.Mesh(geo, material); mesh.position.set(x, y, z); group.add(mesh); return mesh;
  }
  // A flat slab th thick over a convex outline pts [{ x, z }] (a slanted piece's floor or ceiling), centred at height y
  // 2026-11-23: y may be a function (x, z) -> y for a tilted slab (a sloped ceiling part, flat as a plane over the outline)
  function addSlab(group, pts, th, y, material) {
    var pos = [], nor = [], uv = [], idx = [], n = pts.length, yf = typeof y === 'function' ? y : null, y0 = yf ? 0 : y - th / 2, y1 = yf ? 0 : y + th / 2;
    function v(x, yy, z, nx, ny, nz) { pos.push(x, yy, z); nor.push(nx, ny, nz); uv.push(0, 0); return pos.length / 3 - 1; }
    var area = 0; for (var i = 0; i < n; i++) { var a = pts[i], b = pts[(i + 1) % n]; area += a.x * b.z - b.x * a.z; }
    // 2026-11-18 fix: the outline must have a positive x-z area (shoelace) for the faces below to point out: the top as
    // (0, i + 1, i) faces up and every side faces away from the middle. It was the other way round, so every slanted floor
    // and ceiling was drawn inside out (you saw the slab's underside 0.2 m down and its inner sides standing like panels).
    var P = area < 0 ? pts.slice().reverse() : pts.slice();
    function lo(p) { return yf ? yf(p.x, p.z) - th / 2 : y0; }
    function hi(p) { return yf ? yf(p.x, p.z) + th / 2 : y1; }
    var top = P.map(function (p) { return v(p.x, hi(p), p.z, 0, 1, 0); }), bot = P.map(function (p) { return v(p.x, lo(p), p.z, 0, -1, 0); });
    for (i = 1; i + 1 < n; i++) { idx.push(top[0], top[i + 1], top[i]); idx.push(bot[0], bot[i], bot[i + 1]); }
    for (i = 0; i < n; i++) {
      var p0 = P[i], p1 = P[(i + 1) % n], ex = p1.x - p0.x, ez = p1.z - p0.z, l = Math.hypot(ex, ez) || 1, nx = ez / l, nz = -ex / l;
      var q0 = v(p0.x, lo(p0), p0.z, nx, 0, nz), q1 = v(p1.x, lo(p1), p1.z, nx, 0, nz), q2 = v(p1.x, hi(p1), p1.z, nx, 0, nz), q3 = v(p0.x, hi(p0), p0.z, nx, 0, nz);
      idx.push(q0, q2, q1, q0, q3, q2);
    }
    var geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    geo.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    geo.setIndex(idx);
    if (yf) geo.computeVertexNormals(); // the tilted top and bottom (the sides share no vertices with them, so they stay flat)
    if (typeof Textures !== 'undefined') Textures.boxUV(geo, 0, 0, 0);
    if (merge && material.userData.tex) { (merge[material.uuid] = merge[material.uuid] || { mat: material, geos: [] }).geos.push(geo); return null; }
    var mesh = new THREE.Mesh(geo, material); group.add(mesh); return mesh;
  }

  // 2026-11-23 (Laurent, HUB ship: "add some bevels to top corners"): the slanted strip where a room's walls meet its ceiling.
  // pts: the room's convex outline; open[i]: edge i (pts[i] -> pts[i + 1]) has no wall (a seam inside a shaped room or an open
  // doorway as wide as the wall); gaps[i]: [[a, b], ...] stretches of edge i (m from pts[i]) left without strip (open doorways);
  // t: wall thickness; bv: the strip's size (it drops bv down the wall and reaches bv into the room); ceil(x, z): the ceiling.
  // Corners are mitred: the strip's inner edge is the outline moved in by t + bv (by 0 along an open edge).
  function addBevel(group, pts, open, gaps, t, bv, ceil, material) {
    var n = pts.length, area = 0, i;
    for (i = 0; i < n; i++) { var a = pts[i], b = pts[(i + 1) % n]; area += a.x * b.z - b.x * a.z; }
    var sg = area > 0 ? 1 : -1; // inward normal of edge (dx, dz): sg * (-dz, dx)
    function line(k, off) { // edge k moved inward by off: point and inward normal
      var a = pts[k], b = pts[(k + 1) % n], dx = b.x - a.x, dz = b.z - a.z, l = Math.hypot(dx, dz) || 1, nx = -dz / l * sg, nz = dx / l * sg;
      return { px: a.x + nx * off, pz: a.z + nz * off, dx: dx / l, dz: dz / l, nx: nx, nz: nz, len: l };
    }
    function meet(L1, L2) { // where two lines cross (parallel: L2's start)
      var den = L1.dx * L2.dz - L1.dz * L2.dx; if (Math.abs(den) < 1e-9) return { x: L2.px, z: L2.pz };
      var s2 = ((L2.px - L1.px) * L2.dz - (L2.pz - L1.pz) * L2.dx) / den; return { x: L1.px + L1.dx * s2, z: L1.pz + L1.dz * s2 };
    }
    function ring(extra) { // the outline moved in by t + extra on walled edges, 0 on open ones
      var L = []; for (var k = 0; k < n; k++) L.push(line(k, open[k] ? 0 : t + extra));
      var R = []; for (k = 0; k < n; k++) R.push(meet(L[(k - 1 + n) % n], L[k])); // R[k]: the start of edge k
      return R;
    }
    var B = ring(0), T = ring(bv), pos = [], nor = [], uv = [], idx = [];
    function quad(p0, p1, p2, p3) { // p0, p1 on the wall (low), p2, p3 on the ceiling (high)
      var v = [[p0.x, ceil(p0.x, p0.z) - bv, p0.z], [p1.x, ceil(p1.x, p1.z) - bv, p1.z], [p2.x, ceil(p2.x, p2.z), p2.z], [p3.x, ceil(p3.x, p3.z), p3.z]];
      var ux = v[1][0] - v[0][0], uy = v[1][1] - v[0][1], uz = v[1][2] - v[0][2], wx = v[3][0] - v[0][0], wy = v[3][1] - v[0][1], wz = v[3][2] - v[0][2];
      var cx = uy * wz - uz * wy, cy = uz * wx - ux * wz, cz = ux * wy - uy * wx, cl = Math.hypot(cx, cy, cz) || 1;
      if (cy > 0) { cx = -cx; cy = -cy; cz = -cz; } // faces down into the room
      var base = pos.length / 3;
      v.forEach(function (p) { pos.push(p[0], p[1], p[2]); nor.push(cx / cl, cy / cl, cz / cl); uv.push(0, 0); });
      // front face towards the room: (v1 - v0) x (v3 - v0) along the (downward) normal keeps the order 0, 1, 3
      var nx0 = uy * wz - uz * wy, ny0 = uz * wx - ux * wz, nz0 = ux * wy - uy * wx;
      var tri = (nx0 * cx + ny0 * cy + nz0 * cz) > 0 ? [0, 1, 3, 1, 2, 3] : [0, 3, 1, 1, 3, 2];
      tri.forEach(function (k) { idx.push(base + k); });
    }
    for (i = 0; i < n; i++) {
      if (open[i]) continue;
      var E = line(i, 0), b0 = B[i], b1 = B[(i + 1) % n], t0 = T[i], t1 = T[(i + 1) % n];
      function along(p) { return (p.x - pts[i].x) * E.dx + (p.z - pts[i].z) * E.dz; }
      function at(p0, p1, s) { var a0 = along(p0), a1 = along(p1), f = (s - a0) / ((a1 - a0) || 1); f = Math.max(0, Math.min(1, f)); return { x: p0.x + (p1.x - p0.x) * f, z: p0.z + (p1.z - p0.z) * f }; }
      var s0 = along(b0), s1 = along(b1), cuts = [s0, s1];
      (gaps[i] || []).forEach(function (g) { cuts.push(g[0], g[1]); });
      cuts = cuts.filter(function (c) { return c >= s0 - 1e-6 && c <= s1 + 1e-6; }).sort(function (p, r) { return p - r; });
      for (var k = 0; k + 1 < cuts.length; k++) {
        var lo = cuts[k], hi = cuts[k + 1], mid = (lo + hi) / 2;
        if (hi - lo < 1e-4) continue;
        if ((gaps[i] || []).some(function (g) { return mid > g[0] && mid < g[1]; })) continue;
        quad(at(b0, b1, lo), at(b0, b1, hi), at(t0, t1, hi), at(t0, t1, lo));
      }
    }
    if (!idx.length) return null;
    var geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    geo.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    geo.setIndex(idx);
    if (typeof Textures !== 'undefined') Textures.boxUV(geo, 0, 0, 0);
    if (merge && material.userData.tex) { (merge[material.uuid] = merge[material.uuid] || { mat: material, geos: [] }).geos.push(geo); return null; }
    var mesh = new THREE.Mesh(geo, material); group.add(mesh); return mesh;
  }

  function mergeGeos(geos) {
    var pos = [], nor = [], uv = [], idx = [], base = 0;
    geos.forEach(function (g) {
      var p = g.attributes.position, n = g.attributes.normal, u = g.attributes.uv, ix = g.index;
      for (var i = 0; i < p.count; i++) { pos.push(p.getX(i), p.getY(i), p.getZ(i)); nor.push(n.getX(i), n.getY(i), n.getZ(i)); uv.push(u.getX(i), u.getY(i)); }
      for (var j = 0; j < ix.count; j++) idx.push(ix.getX(j) + base);
      base += p.count; g.dispose();
    });
    var out = new THREE.BufferGeometry();
    out.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    out.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
    out.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    out.setIndex(idx); out.computeBoundingSphere();
    return out;
  }

  // A text sign as a flat plane (placeholder labels)
  function makeSign(text, width) {
    var c = document.createElement('canvas');
    c.width = 256; c.height = 64;
    var g = c.getContext('2d');
    g.fillStyle = '#1d2326'; g.fillRect(0, 0, 256, 64);
    g.strokeStyle = '#9c7436'; g.lineWidth = 4; g.strokeRect(3, 3, 250, 58);
    g.fillStyle = '#e8c070'; g.font = 'bold 30px Verdana, sans-serif';
    g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(text, 128, 34);
    var tex = new THREE.CanvasTexture(c);
    var m = new THREE.MeshBasicMaterial({ map: tex });
    if (LOOK) m.color.setScalar(LK.signBrightness); // dim backlit sign in the dark look
    return new THREE.Mesh(new THREE.PlaneGeometry(width, width / 4), m);
  }

  function build(scene, level) {
    var mm = materials(), t = CONFIG.level.wallThickness;
    var dw = CONFIG.doors.width, dh = CONFIG.doors.height;
    var group = new THREE.Group();
    var solids = [];
    var lintels = [], overDoor = false; // wall above each door: blocks shots (and since 2026-11-28 the player's movement: overDoor ones, walkLintels)
    var spaces = LevelGraph.byId(level);
    merge = LOOK ? {} : null;
    // Glass windows on room edges (BluuPrints walls, 2026-11-16), found per edge line
    function edgeWindows(e) {
      return (level.windows || []).filter(function (wn) { return wn.edge && wn.fixed === e.fixed && Math.abs(wn.at - e.at) < 1e-6; })
        .sort(function (p, r) { return p.from - r.from; });
    }

    // A 0.2 m floor or ceiling slab over the whole space, less the rectangles of the shafts whose `key` is this space
    function slab(sp, key, y, m) {
      if (sp.poly) { addSlab(group, sp.poly, 0.2, y, m); return; } // a slanted piece (no shaft is ever cut into one)
      var parts = [{ x0: sp.x0, x1: sp.x1, z0: sp.z0, z1: sp.z1 }];
      (level.shafts || []).forEach(function (sh) {
        if (sh[key] !== sp.id) return;
        var h = key === 'upperSpace' ? ShaftRules.hi(sh) : sh.lo, out = [];
        parts.forEach(function (p) {
          if (h.x1 <= p.x0 || h.x0 >= p.x1 || h.z1 <= p.z0 || h.z0 >= p.z1) { out.push(p); return; }
          var ix0 = Math.max(p.x0, h.x0), ix1 = Math.min(p.x1, h.x1);
          if (h.z0 > p.z0) out.push({ x0: p.x0, x1: p.x1, z0: p.z0, z1: h.z0 });
          if (h.z1 < p.z1) out.push({ x0: p.x0, x1: p.x1, z0: h.z1, z1: p.z1 });
          var zz0 = Math.max(p.z0, h.z0), zz1 = Math.min(p.z1, h.z1);
          if (ix0 > p.x0) out.push({ x0: p.x0, x1: ix0, z0: zz0, z1: zz1 });
          if (ix1 < p.x1) out.push({ x0: ix1, x1: p.x1, z0: zz0, z1: zz1 });
        });
        parts = out;
      });
      parts.forEach(function (p) { if (p.x1 - p.x0 > 1e-6 && p.z1 - p.z0 > 1e-6) addBox(group, p.x1 - p.x0, 0.2, p.z1 - p.z0, (p.x0 + p.x1) / 2, y, (p.z0 + p.z1) / 2, m); });
    }

    // 2026-11-18: shaped corridors' floor stripes, one line down the middle of the whole corridor (not one per cut piece)
    var guideSpaces = {};
    (level.guides || []).forEach(function (g) {
      guideSpaces[g.space] = true;
      var dx = g.bx - g.ax, dz = g.bz - g.az, len = Math.hypot(dx, dz);
      if (len < 0.3) return;
      var mid = LevelGraph.spaceAt ? LevelGraph.spaceAt(level, (g.ax + g.bx) / 2, (g.az + g.bz) / 2) : null, y = 0.01 - ((mid && mid.sink) || 0);
      stripeTag(addTurnedBox(group, len, 0.02, 0.12, (g.ax + g.bx) / 2, y, (g.az + g.bz) / 2, Math.atan2(-dz, dx), mm.stripe));
    });

    // 2026-11-24 (Laurent): coloured floor guide routes (map-loader routes). Lines sharing a floor sit side by side in lanes
    // (CONFIG.level.guideRoutes.lane apart, in route order), glow like the stripe, and replace it in the spaces they run through.
    var routeSpaces = {}, GR = CONFIG.level.guideRoutes, routeMats = {};
    var routeCount = {}; (level.routes || []).forEach(function (r) { routeCount[r.floor] = (routeCount[r.floor] || 0) + 1; });
    var routeSeen = {};
    (level.routes || []).forEach(function (r) {
      r.via.forEach(function (id) { routeSpaces[id] = true; });
      var i = routeSeen[r.floor] = (routeSeen[r.floor] || 0) + 1, off = (i - 1 - (routeCount[r.floor] - 1) / 2) * GR.lane, P = r.pts, q = [];
      if (!routeMats[r.colour]) { var c = new THREE.Color(r.colour).multiplyScalar(GR.glow); routeMats[r.colour] = mat(GR.paint, c.getHex()); }
      function nrm(k) { var dx = P[k + 1].x - P[k].x, dz = P[k + 1].z - P[k].z, L = Math.hypot(dx, dz) || 1; return [-dz / L, dx / L]; }
      for (var k = 0; k < P.length; k++) { // the lane: the route offset sideways, mitred at the bends
        var a = k > 0 ? nrm(k - 1) : null, b = k < P.length - 1 ? nrm(k) : null, n, dt;
        if (!a) n = b; else if (!b) n = a; else { dt = a[0] * b[0] + a[1] * b[1]; n = dt > 0.999 ? a : [(a[0] + b[0]) / (1 + dt), (a[1] + b[1]) / (1 + dt)]; }
        q.push({ x: P[k].x + n[0] * off, z: P[k].z + n[1] * off });
      }
      for (k = 1; k < q.length; k++) { // one strip per leg, run on by half a width so the bends close
        var p0 = q[k - 1], p1 = q[k], dx = p1.x - p0.x, dz = p1.z - p0.z, len = Math.hypot(dx, dz);
        if (len < 0.05) continue;
        var mx = (p0.x + p1.x) / 2, mz = (p0.z + p1.z) / 2, sp0 = LevelGraph.spaceAt ? LevelGraph.spaceAt(level, mx, mz) : null;
        stripeTag(addTurnedBox(group, len + GR.width, 0.02, GR.width, mx, 0.012 - ((sp0 && sp0.sink) || 0), mz, Math.atan2(-dz, dx), routeMats[r.colour]));
      }
    });

    // 2026-11-23 (HUB ship): a room's top-corner bevel (sp.bevel m) along its walls; none over open doorways and seams
    function topBevel(sp, sm) {
      var P = SpaceShape.pts(sp), n = P.length, open = [], gaps = [];
      for (var i = 0; i < n; i++) {
        var a = P[i], b = P[(i + 1) % n], dx = b.x - a.x, dz = b.z - a.z, len = Math.hypot(dx, dz), ux = dx / len, uz = dz / len;
        var fixed = Math.abs(dx) < 1e-6 ? 'x' : Math.abs(dz) < 1e-6 ? 'z' : null, at = fixed === 'x' ? a.x : a.z, g = [];
        if (fixed) level.doors.forEach(function (dr) {
          if (!dr.seam || dr.axis !== fixed || (dr.a !== sp.id && dr.b !== sp.id)) return;
          if (Math.abs((fixed === 'x' ? dr.x : dr.z) - at) > 1e-6) return;
          var c = (dr.x - a.x) * ux + (dr.z - a.z) * uz, hw = (dr.w || dw) / 2;
          if (c + hw > 0 && c - hw < len) g.push([c - hw, c + hw]);
        });
        g.sort(function (p, r) { return p[0] - r[0]; });
        var cover = 0, cur = 0; g.forEach(function (r) { var lo = Math.max(cur, r[0]), hi = Math.min(len, r[1]); if (hi > lo) { cover += hi - lo; cur = hi; } });
        open.push(cover >= len - 1e-3); gaps.push(g);
      }
      addBevel(group, P, open, gaps, t, sp.bevel, function (x, z) { return SpaceShape.ceilAt(sp, x, z); }, sm.ceiling);
    }

    level.spaces.forEach(function (sp) {
      var w = sp.x1 - sp.x0, d = sp.z1 - sp.z0, cx = (sp.x0 + sp.x1) / 2, cz = (sp.z0 + sp.z1) / 2;
      var isCorr = sp.kind === 'corridor';
      var sm = skinMats(sp); // 2026-11-17: the room's Sector skin (sector-skins.js), else the normal textures
      // F3 (v1.67): a shaft cuts its rectangle out of the lower room's ceiling and the upper room's floor (rules/shaft.js)
      var sink = sp.sink || 0; // 2026-11-18: a sunk room's floor is this far below 0 (map-loader.js sinkPieces)
      var panelY = sink > ((CONFIG.level && CONFIG.level.deepSink) || 1) ? -sink : 0; // 2026-11-20: a deep sunk room's lower wall panels start at its floor
      slab(sp, 'upperSpace', -0.1 - sink, isCorr ? sm.floorCorridor : sm.floor);
      if (sink) solids.push({ minX: sp.x0, maxX: sp.x1, minZ: sp.z0, maxZ: sp.z1, hole: true, active: false, floor: -sink, sink: true }); // PropRules.groundAt: the floor there
      if (sp.ceil) SpaceShape.ceilParts(sp).forEach(function (pp) { addSlab(group, pp, 0.2, function (x, z) { return SpaceShape.ceilAt(sp, x, z) + 0.1; }, sm.ceiling); }); // 2026-11-23: a sloped ceiling
      else slab(sp, 'lowerSpace', sp.h + 0.1, sm.ceiling);
      if (sp.bevel > 0) topBevel(sp, sm);
      (level.shafts || []).forEach(function (sh) { // the shaft's walls, from the lower room's ceiling up to the floor above
        if (sh.lowerSpace !== sp.id) return;
        var r = sh.lo, tw = CONFIG.floorLinks.shaft.tubeWall, y0 = sp.h, y1 = sh.H, hh = y1 - y0, ym = (y0 + y1) / 2;
        if (hh <= 0) return;
        addBox(group, tw, hh, r.z1 - r.z0 + 2 * tw, r.x0 - tw / 2, ym, (r.z0 + r.z1) / 2, sm.wall);
        addBox(group, tw, hh, r.z1 - r.z0 + 2 * tw, r.x1 + tw / 2, ym, (r.z0 + r.z1) / 2, sm.wall);
        addBox(group, r.x1 - r.x0, hh, tw, (r.x0 + r.x1) / 2, ym, r.z0 - tw / 2, sm.wall);
        addBox(group, r.x1 - r.x0, hh, tw, (r.x0 + r.x1) / 2, ym, r.z1 + tw / 2, sm.wall);
      });

      // A slanted piece (2026-11-18): the stripe and the pipes run along its longest wall; its walls come from its outline
      var slant = !!sp.poly, sdir = slant ? SpaceShape.longDir(sp) : null, sc = slant ? SpaceShape.centre(sp) : null;
      function slantRun(off, m) { // a stretch along sdir through the middle shifted off m sideways: { x, z, len, ang } or null
        var px = -sdir.dz, pz = sdir.dx, ox = sc.x + px * off, oz = sc.z + pz * off, ch = SpaceShape.chord(sp, ox, oz, sdir.dx, sdir.dz, m);
        if (!ch || ch.t1 - ch.t0 < 0.5) return null;
        var tm = (ch.t0 + ch.t1) / 2;
        return { x: ox + sdir.dx * tm, z: oz + sdir.dz * tm, len: ch.t1 - ch.t0, ang: Math.atan2(-sdir.dz, sdir.dx) };
      }
      // 2026-11-18: a piece of a shaped corridor with guide lines (map-loader guideLines) leaves its stripe to them
      var guided = sp.group && guideSpaces[sp.group];
      if (isCorr && slant && !guided && SpaceShape.area(sp) >= 8) {
        var st = slantRun(0, 0.02); if (st) stripeTag(addTurnedBox(group, st.len, 0.02, 0.12, st.x, 0.01 - sink, st.z, st.ang, mm.stripe));
      }
      // Floor guide stripe down the middle of corridors
      if (isCorr && !slant && !guided) {
        // 2026-11-24: guide routes replace the stripe only along the stretch they run down; the rest of the corridor keeps it
        var along = w > d, a0 = along ? sp.x0 : sp.z0, a1 = along ? sp.x1 : sp.z1, cover = [], runs = [], runAt = a0;
        if (routeSpaces[sp.id]) (level.routes || []).forEach(function (r) {
          for (var k = 1; k < r.pts.length; k++) {
            var p0 = r.pts[k - 1], p1 = r.pts[k], mx = (p0.x + p1.x) / 2, mz = (p0.z + p1.z) / 2;
            if (mx < sp.x0 || mx > sp.x1 || mz < sp.z0 || mz > sp.z1) continue;
            if (along ? Math.abs(p0.z - p1.z) > 1e-3 : Math.abs(p0.x - p1.x) > 1e-3) continue; // runs across, not down it
            var u0 = along ? p0.x : p0.z, u1 = along ? p1.x : p1.z;
            cover.push([Math.min(u0, u1) - GR.lane, Math.max(u0, u1) + GR.lane]);
          }
        });
        cover.sort(function (p, q) { return p[0] - q[0]; }).forEach(function (c) { if (c[0] > runAt) runs.push([runAt, c[0]]); runAt = Math.max(runAt, c[1]); });
        if (runAt < a1) runs.push([runAt, a1]);
        runs.forEach(function (rn) {
          var L = rn[1] - rn[0], m = (rn[0] + rn[1]) / 2;
          if (L < 0.5) return;
          if (along) stripeTag(addBox(group, L, 0.02, 0.12, m, 0.01 - sink, cz, mm.stripe)); // 2026-11-20: on a sunk floor
          else stripeTag(addBox(group, 0.12, 0.02, L, cx, 0.01 - sink, m, mm.stripe));
        });
      }

      var edges = slant ? SpaceShape.edges(sp).filter(function (e) { return e.fixed; }).map(function (e) {
        return { fixed: e.fixed, at: e.at, from: e.from, to: e.to, inward: e.fixed === 'x' ? (e.nx > 0 ? 1 : -1) : (e.nz > 0 ? 1 : -1) };
      }) : [
        { fixed: 'x', at: sp.x0, from: sp.z0, to: sp.z1, inward: 1 },
        { fixed: 'x', at: sp.x1, from: sp.z0, to: sp.z1, inward: -1 },
        { fixed: 'z', at: sp.z0, from: sp.x0, to: sp.x1, inward: 1 },
        { fixed: 'z', at: sp.z1, from: sp.x0, to: sp.x1, inward: -1 }
      ];
      // 2026-11-19 (Laurent): a hangar's wall the shuttle's nose points at is the huge bulkhead doors (bulkhead.js, rules/hangar.js)
      var bulk = LOOK && typeof HangarRules !== 'undefined' && typeof BulkheadLook !== 'undefined' ? HangarRules.bulkheadEdges(sp, level.props) : [];
      edges.forEach(function (e) { e.bulk = bulk.some(function (o) { return o.fixed === e.fixed && Math.abs(o.at - e.at) < 1e-6; }); });
      function bulkFace(e, a, b, y0, y1) { // its face over this piece of the wall (the wall box stays behind it)
        var wl = { from: e.from, to: e.to, len: e.to - e.from, h: sp.h }, bm = BulkheadLook.material(wl.len, wl.h);
        var geo = BulkheadLook.quad(e, a, b, y0, y1, e.at + e.inward * (t + 0.004), wl);
        if (merge) (merge[bm.uuid] = merge[bm.uuid] || { mat: bm, geos: [] }).geos.push(geo); else group.add(new THREE.Mesh(geo, bm));
      }
      // Slanted walls: no doors, windows or signs; drawn as turned boxes, and stopped by a row of small solid boxes along
      // the wall (every solid in the game is a box: player, creatures, bullets and the flashlight all keep working)
      if (slant) SpaceShape.slantEdges(sp).forEach(function (e) {
        var ang = Math.atan2(-(e.bz - e.az), e.bx - e.ax), mx = (e.ax + e.bx) / 2, mz = (e.az + e.bz) / 2;
        var cx2 = mx + e.nx * t / 2, cz2 = mz + e.nz * t / 2, ext = t * 0.42; // a little longer: closes the corner with the next wall
        // 2026-11-23 (HUB Lower Hall): in a sunk room the slanted wall goes down to its floor (it stopped at 0, leaving a gap under it)
        addTurnedBox(group, e.len + ext, sp.h + sink, t, cx2, (sp.h - sink) / 2, cz2, ang, sm.wall);
        var lh = Math.min(1.1, sp.h - panelY - 0.08), lo = t + 0.02;
        addTurnedBox(group, e.len, lh, 0.04, mx + e.nx * lo, panelY + lh / 2, mz + e.nz * lo, ang, sm.wallLower);
        addTurnedBox(group, e.len, 0.08, 0.06, mx + e.nx * lo, panelY + lh + 0.04, mz + e.nz * lo, ang, sm.trim);
        var SW = CONFIG.level.slantWall || { step: 0.2, half: 0.12 }, ux = (e.bx - e.ax) / e.len, uz = (e.bz - e.az) / e.len;
        var hb = SW.half, sup = hb * (Math.abs(e.nx) + Math.abs(e.nz)); // how far a box reaches towards the room from its centre
        var n = Math.max(1, Math.ceil(e.len / SW.step));
        for (var k = 0; k <= n; k++) { // each box's room-side corner touches the wall's room face (t in from the outline)
          var px = e.ax + ux * e.len * k / n, pz = e.az + uz * e.len * k / n, bx = px + e.nx * (t - sup), bz = pz + e.nz * (t - sup);
          solids.push({ minX: bx - hb, maxX: bx + hb, minZ: bz - hb, maxZ: bz + hb, top: sp.h, mat: 'wall', edge: true, slant: true });
        }
      });

      edges.forEach(function (e) {
        var gaps = level.doors.filter(function (dr) {
          if (dr.axis !== e.fixed) return false;
          var at = e.fixed === 'x' ? dr.x : dr.z, c = e.fixed === 'x' ? dr.z : dr.x;
          return Math.abs(at - e.at) < 1e-6 && c > e.from && c < e.to && (dr.a === sp.id || dr.b === sp.id);
        }).sort(function (p, q) { return (e.fixed === 'x' ? p.z - q.z : p.x - q.x); });

        var cursor = e.from;
        gaps.forEach(function (dr) {
          var c = e.fixed === 'x' ? dr.z : dr.x, hw = (dr.w || dw) / 2;
          wall(e, cursor, c - hw, 0, sp.h, true);
          cursor = c + hw;
          if (dr.seam && !dr.opening) return; // an open stretch inside a shaped room: no wall, lintel or sign
          overDoor = true; wall(e, c - hw, c + hw, dr.h || dh, sp.h, false); overDoor = false; // lintel above the door
          if (dr.wall) return; // a door punched through a BluuPrints wall: no sign (both sides are the same room)
          if (!CONFIG.doors.signs) return; // 2026-11-18 (Laurent): no labels over the doors
          // Sign above the door, showing where it leads
          var other = dr.exit ? 'EXIT' : (spaces[dr.a === sp.id ? dr.b : dr.a].label);
          var sign = makeSign(other, 1.6);
          var off = e.at + e.inward * (t + 0.02);
          if (e.fixed === 'x') { sign.position.set(off, dh + 0.32, c); sign.rotation.y = e.inward > 0 ? Math.PI / 2 : -Math.PI / 2; }
          else { sign.position.set(c, dh + 0.32, off); sign.rotation.y = e.inward > 0 ? 0 : Math.PI; }
          group.add(sign);
        });
        wall(e, cursor, e.to, 0, sp.h, true);
        // 2026-11-18 (sunk floor): the wall goes on down to the lower floor, and under a doorway to a room that is not as low
        // the drop is a lip you climb (a box with its top at 0; Pirates and Astropods step up it, aiStepUp)
        if (sink) {
          var cur2 = e.from;
          gaps.forEach(function (dr) {
            var c2 = e.fixed === 'x' ? dr.z : dr.x, hw2 = (dr.w || dw) / 2, o = spaces[dr.a === sp.id ? dr.b : dr.a];
            if (o && (o.sink || 0) >= sink) { wallPart(e, cur2, c2 - hw2, -sink, 0, false); cur2 = c2 + hw2; return; } // as low there: open
            var off2 = e.at + e.inward * t / 2, os = (o && o.sink) || 0; // 2026-11-23 (HUB): a less deep room next door: the lip's top is its floor
            if (os > 0) { wallPart(e, cur2, c2 - hw2, -sink, 0, false); wallPart(e, c2 - hw2, c2 + hw2, -sink, -os, false); cur2 = c2 + hw2; }
            solids.push(e.fixed === 'x' ? { minX: off2 - t / 2, maxX: off2 + t / 2, minZ: c2 - hw2, maxZ: c2 + hw2, top: -os, mat: 'wall', lip: true, aiStepUp: sink - os + 0.05 }
              : { minX: c2 - hw2, maxX: c2 + hw2, minZ: off2 - t / 2, maxZ: off2 + t / 2, top: -os, mat: 'wall', lip: true, aiStepUp: sink - os + 0.05 });
          });
          wallPart(e, cur2, e.to, -sink, 0, false);
        }
      });

      // A full-height stretch of a room edge leaves out its glass windows (2026-11-16): a full glass window has no wall,
      // an arm-height one keeps the wall up to its sill. Glass.build adds the panes.
      function wall(e, a, b, y0, y1, solid) {
        if (y0 !== 0 || !solid) return wallPart(e, a, b, y0, y1, solid);
        var cur = a;
        edgeWindows(e).forEach(function (wn) {
          var lo = Math.max(a, wn.from), hi = Math.min(b, wn.to);
          if (hi - lo < 1e-6) return;
          wallPart(e, cur, lo, 0, y1, true);
          if (wn.y0 > 0) wallPart(e, lo, hi, 0, wn.y0, true);
          if ((wn.porthole || wn.bars) && wn.y1 < y1 - 0.01) wallPart(e, lo, hi, wn.y1, y1, true); // 2026-11-23: wall over a porthole's or barred window's hole too
          cur = Math.max(cur, hi);
        });
        wallPart(e, cur, b, 0, y1, true);
      }
      function wallPart(e, a, b, y0, y1, solid) {
        var len = b - a;
        if (len <= 1e-6) return;
        var mid = (a + b) / 2, off = e.at + e.inward * t / 2, hgt = y1 - y0, ym = (y0 + y1) / 2;
        var lowerOff = e.at + e.inward * (t + 0.02);
        if (e.fixed === 'x') {
          addBox(group, t, hgt, len, off, ym, mid, sm.wall);
          if (e.bulk && y0 >= 0) bulkFace(e, a, b, y0, y1);
          else if (y0 === panelY) {
            var lh = Math.min(1.1, hgt - 0.08); // the lower panel and its trim stop under an arm-height window's sill
            addBox(group, 0.04, lh, len, lowerOff, panelY + lh / 2, mid, sm.wallLower);
            addBox(group, 0.06, 0.08, len, lowerOff, panelY + lh + 0.04, mid, sm.trim);
          }
          if (solid) solids.push({ minX: off - t / 2, maxX: off + t / 2, minZ: a, maxZ: b, top: y1, mat: 'wall', edge: true }); // edge: a room's own wall (F4: never a free-standing obstacle, however short)
          else lintels.push({ minX: off - t / 2, maxX: off + t / 2, minY: y0, maxY: y1, minZ: a, maxZ: b, mat: 'wall', overDoor: overDoor || undefined });
        } else {
          addBox(group, len, hgt, t, mid, ym, off, sm.wall);
          if (e.bulk && y0 >= 0) bulkFace(e, a, b, y0, y1);
          else if (y0 === panelY) {
            var lh2 = Math.min(1.1, hgt - 0.08);
            addBox(group, len, lh2, 0.04, mid, panelY + lh2 / 2, lowerOff, sm.wallLower);
            addBox(group, len, 0.08, 0.06, mid, panelY + lh2 + 0.04, lowerOff, sm.trim);
          }
          if (solid) solids.push({ minX: a, maxX: b, minZ: off - t / 2, maxZ: off + t / 2, top: y1, mat: 'wall', edge: true });
          else lintels.push({ minX: a, maxX: b, minY: y0, maxY: y1, minZ: off - t / 2, maxZ: off + t / 2, mat: 'wall', overDoor: overDoor || undefined });
        }
      }

      // Lighting (grey-box look only; the textured look places its lamps below, from LightRules)
      if (!LOOK) {
      var lampColor = sp.kind === 'airlock' ? P.lightAirlock : (isCorr ? P.lightCorridor : P.lightRoom);
      var lampMat = sp.kind === 'airlock' ? mm.lampAirlock : (isCorr ? mm.lampCorridor : mm.lampRoom);
      var spots = [];
      if (sp.kind === 'room' && w >= 12) spots = [[sp.x0 + w * 0.3, cz], [sp.x0 + w * 0.7, cz]];
      else if (isCorr && Math.max(w, d) > 8) spots = w > d ? [[sp.x0 + w * 0.3, cz], [sp.x0 + w * 0.75, cz]] : [[cx, sp.z0 + d * 0.3], [cx, sp.z0 + d * 0.75]];
      else spots = [[cx, cz]];
      spots.forEach(function (s) {
        var light = new THREE.PointLight(lampColor, isCorr ? 0.8 : 1.0, Math.max(w, d) * 1.1 + 4, 1.4);
        light.position.set(s[0], sp.h - 0.5, s[1]);
        group.add(light);
        addBox(group, isCorr ? 0.4 : 1.4, 0.08, isCorr ? 0.4 : 0.5, s[0], sp.h - 0.04, s[1], lampMat);
      });
      }

      // Corridor ceiling pipes
      if (isCorr && slant && SpaceShape.area(sp) >= 8) {
        var c1 = SpaceShape.chord(sp, sc.x, sc.z, -sdir.dz, sdir.dx, 0), side = c1 ? Math.max(0, -c1.t0 - 0.45) : 0;
        [0, 0.25].forEach(function (dd) {
          var r = slantRun(-(side - dd), 0.05); if (!r) return;
          var pg = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, r.len, 6), mm.pipe);
          pg.rotation.order = 'YXZ'; pg.rotation.y = r.ang; pg.rotation.z = Math.PI / 2;
          pg.position.set(r.x, sp.h - 0.3, r.z); pg.castShadow = pg.receiveShadow = LOOK; group.add(pg);
        });
      }
      if (isCorr && !slant) {
        var len = Math.max(w, d);
        var pipe = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, len, 6), mm.pipe);
        if (w > d) { pipe.rotation.z = Math.PI / 2; pipe.position.set(cx, sp.h - 0.3, sp.z0 + 0.45); }
        else { pipe.rotation.x = Math.PI / 2; pipe.position.set(sp.x0 + 0.45, sp.h - 0.3, cz); }
        pipe.castShadow = pipe.receiveShadow = LOOK;
        group.add(pipe);
        var pipe2 = pipe.clone();
        if (w > d) pipe2.position.z += 0.25; else pipe2.position.x += 0.25;
        group.add(pipe2);
      }
    });

    // Props. The map props of 2026-11-17 have models (models/prop-look.js); the others are boxes. Fixtures (wall and
    // ceiling props: posters, cameras, electrical boxes) are drawn but stop nothing.
    function ceilAt(x, z) {
      var sp = LevelGraph.spaceAt(level, x, z); // 2026-11-18: a slanted piece's outline, not its bounding box
      return sp ? SpaceShape.ceilAt(sp, x, z) : 3; // 2026-11-23: under a sloped ceiling, its height there
    }
    var hasLook = typeof PropLook !== 'undefined' && typeof WeaponKit !== 'undefined';
    var propRoots = []; // F0 (2026-11-18): prop models and the odd plain prop box, merged per room (batch.js)
    // 2026-11-23 (Asclepius crash, Chrome "Aw, Snap" while loading): the props used to stay as separate meshes until every one of a
    // floor's 7000 was built, then merged in one go, so the load peaked at several GB. Now they are merged in chunks of about
    // CONFIG.level.batchChunk roots, cut where the room changes, so only a chunk of unmerged props exists at a time.
    var batchStats = { from: 0, to: 0, cells: 0 }, batchCellSize = CONFIG.level.batchCell || 8, batchChunk = CONFIG.level.batchChunk || 300, lastPropCell = null;
    function propCell(x, z) { // a room; a prop just outside any (on a wall face) by grid square
      var sp = LevelGraph.spaceAt(level, x, z) || LevelGraph.spaceAt(level, x + 0.3, z) || LevelGraph.spaceAt(level, x - 0.3, z) || LevelGraph.spaceAt(level, x, z + 0.3) || LevelGraph.spaceAt(level, x, z - 0.3);
      return sp ? (sp.splitOf || sp.id) : 'g' + Math.floor(x / batchCellSize) + ',' + Math.floor(z / batchCellSize);
    }
    function flushProps() {
      if (!propRoots.length || !batchOn() || typeof StaticBatch === 'undefined') return;
      var b = StaticBatch.merge(group, propRoots, propCell);
      batchStats.from += b.from; batchStats.to += b.to; batchStats.cells += b.cells;
      propRoots.length = 0;
    }
    function addProp(o) {
      if (o) {
        if (propRoots.length >= batchChunk) { var c = propCell(o.position.x, o.position.z); if (c !== lastPropCell) flushProps(); }
        group.add(o); propRoots.push(o); lastPropCell = propCell(o.position.x, o.position.z);
      }
      return o;
    }
    function byRoom(list) { // props of one room together (stable), so a chunk of the merge holds whole rooms
      return list.map(function (q, i) { return { q: q, i: i, c: String(propCell(q.x, q.z)) }; }).sort(function (a, b) { return a.c < b.c ? -1 : a.c > b.c ? 1 : a.i - b.i; }).map(function (e) { return e.q; });
    }
    byRoom(level.fixtures || []).forEach(function (p) { if (hasLook && PropLook.has(p.type)) addProp(PropLook.build(p, ceilAt(p.x, p.z)).group); });
    // F1 (2026-11-18): the Contents field (Sparse / Full) fills a prop's tops with small things (rules/surface-fill.js, models/surface-items.js),
    // seeded by the prop's id, never solid, merged per room with the props. surfaces: model space of a group placed and turned as the prop.
    var SFC = CONFIG.propModels && CONFIG.propModels.surface, canFill = hasLook && SFC && typeof SurfaceFill !== 'undefined' && typeof SurfaceItems !== 'undefined';
    function fillTops(p, surfaces, pos, yaw) {
      if (!canFill || !p.contents || p.contents === 'empty' || !surfaces || !surfaces.length) return;
      var sp = LevelGraph.spaceAt(level, p.x, p.z), plan = SurfaceFill.plan(SFC, p.id || (p.x + ',' + p.z), surfaces, p.contents, sp ? sp.sector : 'common');
      if (!plan.length) return;
      var g = SurfaceItems.fill(plan, p.id || ''); g.position.copy(pos); g.rotation.y = yaw; addProp(g);
      return plan;
    }
    // 2026-11-19 (Laurent: loose loot on desks, tables, trash piles and counters, as on shelves): the prop's loot spots in world space
    // (CONFIG.loot.propSpawn), less those a Contents item stands on, in level.lootTops for loot.js. tops: model space, as fillTops;
    // plan: what fillTops put there. game.js buildWorld empties the list
    var PSP = CONFIG.loot && CONFIG.loot.propSpawn;
    function lootTops(p, tops, pos, yaw, plan) {
      var pool = PSP && PSP.types && PSP.types[p.type]; if (!pool || !tops || !tops.length) return;
      var T = new THREE.Object3D(); T.position.copy(pos); T.rotation.y = yaw; T.updateMatrixWorld(true);
      var items = (CONFIG.propModels.surface || {}).items || {}, clear = PSP.clear || 0, sp = PSP.spacing || 0.6, ins = PSP.inset || 0;
      var busy = (plan || []).map(function (q) { var it = items[q.item] || {}; return { x: q.x, y: q.y, z: q.z, r: Math.max(it.w || 0.1, it.d || 0.1) / 2 + clear }; });
      var spots = [];
      tops.forEach(function (sf) {
        var aw = Math.max(0, sf.w - 2 * ins), ad = Math.max(0, sf.d - 2 * ins), nx = Math.max(1, Math.floor(aw / sp)), nz = Math.max(1, Math.floor(ad / sp));
        var cw = aw / nx, cd = ad / nz, free = function (x, z) { return !busy.some(function (q) { return Math.abs(q.y - sf.y) < 0.05 && Math.hypot(q.x - x, q.z - z) < q.r; }); };
        for (var i = 0; i < nx; i++) for (var k = 0; k < nz; k++) {
          var x0 = sf.x - aw / 2 + (i + 0.5) * cw, z0 = sf.z - ad / 2 + (k + 0.5) * cd, at = null;
          // the cell's centre, else the first free point of a 5 x 3 grid across the cell (the inset margin counts as the cell's edge on a Contents top)
          var gw = cw + (nx === 1 ? 2 * ins : 0) * 0.5, gd = cd + (nz === 1 ? 2 * ins : 0) * 0.5;
          if (free(x0, z0)) at = [x0, z0];
          for (var a = 0; a < 5 && !at; a++) for (var c = 0; c < 3 && !at; c++) { var x = x0 + (a / 4 - 0.5) * gw, z = z0 + (c / 2 - 0.5) * gd; if (free(x, z)) at = [x, z]; }
          if (!at) continue;
          var v = T.localToWorld(new THREE.Vector3(at[0], sf.y, at[1])); spots.push({ x: v.x, y: v.y, z: v.z });
        }
      });
      (level.lootTops = level.lootTops || []).push({ pool: pool, type: p.type, id: p.id, x0: p.x - p.w / 2, x1: p.x + p.w / 2, z0: p.z - p.d / 2, z1: p.z + p.d / 2, spots: spots });
    }
    function boxTops(p, top) { // a box prop or container with no model surfaces: its footprint top, turned to its facing
      var T = SFC && SFC.tops && SFC.tops[top]; if (!T) return null;
      var side = p.facing === 'e' || p.facing === 'w', W = side ? p.d : p.w, D = side ? p.w : p.d, f = T.front || 1, d = (D - 2 * T.inset) * f;
      return [{ x: 0, y: p.h, z: D / 2 - T.inset - d / 2, w: W - 2 * T.inset, d: d }];
    }
    function coverProp(p) { return (CONFIG.propModels.coverTypes || []).indexOf(p.type) >= 0 || p.label === 'cover'; } // 2026-11-19: a prop made for cover
    function softProp(p) { return (CONFIG.propModels.softTypes || []).indexOf(p.type) >= 0; }
    function propArmour(t, cont) { return typeof CombatRules !== 'undefined' && CombatRules.propArmourOf ? CombatRules.propArmourOf(t, cont) : 0; } // 2026-12-03: Prop Armour
    function facingYaw(p) { return typeof p.yaw === 'number' ? p.yaw : ({ s: 0, n: Math.PI, e: Math.PI / 2, w: -Math.PI / 2 })[p.facing || 's'] || 0; }
    byRoom(level.props).forEach(function (p) {
      var b0 = p.base || 0; // 2026-11-18: standing on a sunk room's floor
      if (hasLook && PropLook.has(p.type)) {
        if (p.type === 'console' && !p.look) { // R810 (2026-11-19): the console's look by the Sector it stands in (CONFIG.propModels.consoleLookBySector)
          var csp = LevelGraph.spaceAt(level, p.x, p.z), cbs = CONFIG.propModels.consoleLookBySector || {};
          if (csp && cbs[csp.sector]) p.look = cbs[csp.sector];
        }
        var built = PropLook.build(p, ceilAt(p.x, p.z));
        // 2026-11-26 (Laurent): a live planter that can burn (CONFIG.planterFire) stays out of the room batch, folded into one mesh
        // per material on its own, so planter-fire.js can swap its model for the dead one; one burnt already (p.burnt) batches as usual
        var burnable = !p.burnt && CONFIG.planterFire && CONFIG.planterFire.on && (CONFIG.planterFire.types || []).indexOf(p.type) >= 0 && typeof StaticBatch !== 'undefined';
        if (burnable) {
          group.add(built.group); StaticBatch.fold(built.group);
          built.group.traverse(function (o) { if (o.isMesh) o.userData.noBatch = true; });
        } else addProp(built.group);
        var listed = false, tomato = null;
        if (!p.burnt && built.spec.tomatoSpots && built.spec.tomatoSpots.length && tomatoRoomOk(level, p)) { // 2026-11-26: Feral Tomato spots on a live planter's soil (loot.js tomatoSpawn)
          built.group.updateMatrixWorld(true);
          tomato = { id: p.id, off: false, spots: built.spec.tomatoSpots.map(function (q) { var v = built.group.localToWorld(new THREE.Vector3(q.x, q.y, q.z)); return { x: v.x, y: v.y, z: v.z }; }) };
          (level.tomatoSpots = level.tomatoSpots || []).push(tomato); // game.js buildWorld empties the list
        }
        var tops = built.surfaces.length ? built.surfaces : boxTops(p, p.type); // counter, long table: their footprint top
        var fplan = fillTops(p, tops, built.group.position, built.group.rotation.y);
        lootTops(p, built.spec.lootTops || tops, built.group.position, built.group.rotation.y, fplan); // 2026-11-19: loose loot (trash pile, sink counter: their own spots)
        if (built.spec.boards) (level.shelves = level.shelves || []).push({ x0: p.x - p.w / 2, x1: p.x + p.w / 2, z0: p.z - p.d / 2, z1: p.z + p.d / 2, // 2026-11-18: an open shelf's boards (world y), for free loot inside it (loot.js); game.js buildWorld empties the list
          base: b0, ys: built.spec.boards.map(function (y) { return b0 + y; }) });
        if (built.shelf) (level.shelves = level.shelves || []).push(Object.assign({ base: b0, shuttle: true }, built.shelf)); // 2026-11-19: the shuttle's gear rack holds shelf loot (the only loot in a hangar)
        if (built.bay) (level.bays = level.bays || []).push(built.bay); // S5: the shuttle's bay, for Astropods' way in (game.js buildWorld empties the list)
        (built.solids || [{ x: p.x, z: p.z, w: p.w, d: p.d, h: p.h }]).forEach(function (q) { // F1: the L desk has two
          var sb = { minX: q.x - q.w / 2, maxX: q.x + q.w / 2, minZ: q.z - q.d / 2, maxZ: q.z + q.d / 2, top: b0 + q.h, base: b0, mat: p.type === 'crate' ? 'crate' : 'metal' }; // base (2026-11-19): the floor it stands on (raised or sunk), for Pirates' cover heights // R83 melee sound; crates keep theirs with a model (2026-11-19)
          if (q.stepUp) sb.stepUp = q.stepUp; // S5 (2026-11-18): the shuttle's ramp, walked up like the map's ramps
          if (q.part) sb.part = q.part; // 2026-11-28: a shuttle piece (PropRules.shuttleSolids), for Pirates' obstacle list (pirates.js env.obst)
          if (q.aiFree) { sb.aiStepUp = q.aiStepUp; sb.aiFree = true; } // ...and by Pirates (PropRules.aiGround)
          if (softProp(p)) sb.soft = true;   // 2026-11-21: Ionized Charges pass through it (CONFIG.propModels.softTypes)
          sb.armour = propArmour(p.type, false); sb.armourKey = 'p:' + (p.id || (p.type + '@' + p.x + ',' + p.z)); // 2026-12-03: Prop Armour (one roll per prop)
          if (CONFIG.fuelSpill && (CONFIG.fuelSpill.types || []).indexOf(p.type) >= 0) sb.fuelCan = { id: p.id || (p.type + '@' + p.x + ',' + p.z), x: p.x, z: p.z, base: b0 }; // 2026-11-23 (R1361): it spills when shot (fuel-spill.js)
          if (coverProp(p)) sb.cover = true; // 2026-11-19: made for cover (Pirates prefer it)
          if (q.noOver) sb.noOver = true;    // 2026-11-19: glass above it (the checkpoint barrier): Pirates step out, never fire over
          if (q.walk) (level.propFloors = level.propFloors || []).push({ x0: sb.minX, x1: sb.maxX, z0: sb.minZ, z1: sb.maxZ, top: sb.top }); // dropped loot rests on it (LevelGraph.standAt); game.js buildWorld empties the list (shared by the floors' copies)
          solids.push(sb);
          if (burnable && !listed) { listed = true; (level.planters = level.planters || []).push({ id: p.id || (p.type + '@' + p.x + ',' + p.z), def: p, ceil: ceilAt(p.x, p.z), group: built.group, box: sb, tomato: tomato }); } // planter-fire.js; game.js buildWorld empties the list
        });
        return;
      }
      if (p.type === 'table') { var tt = boxTops(p, 'table'), tpos = new THREE.Vector3(p.x, b0, p.z); lootTops(p, tt, tpos, facingYaw(p), fillTops(p, tt, tpos, facingYaw(p))); } // 2026-11-19: and its loose loot
      var m = p.type === 'crate' ? mm.crate : mm.metal;
      addBox(group, p.w, p.h, p.d, p.x, b0 + p.h / 2, p.z, m);
      if (p.type === 'crate') addBox(group, p.w + 0.02, 0.1, p.d + 0.02, p.x, b0 + p.h * 0.5, p.z, mm.trim);
      if (p.type === 'shelf') { addBox(group, p.w + 0.02, 0.06, p.d + 0.02, p.x, b0 + 0.8, p.z, mm.trim); addBox(group, p.w + 0.02, 0.06, p.d + 0.02, p.x, b0 + 1.6, p.z, mm.trim); }
      if (p.type === 'console') propRoots.push(addBox(group, p.w * 0.8, 0.05, p.d * 0.6, p.x, b0 + p.h + 0.03, p.z, mm.lampCorridor));
      solids.push({ minX: p.x - p.w / 2, maxX: p.x + p.w / 2, minZ: p.z - p.d / 2, maxZ: p.z + p.d / 2, top: b0 + p.h, base: b0, mat: p.type === 'crate' ? 'crate' : 'metal', cover: coverProp(p) || undefined, soft: softProp(p) || undefined, armour: propArmour(p.type, false) }); // armour 2026-12-03: Prop Armour // mat: R83 melee impact sound; cover: the grey 'cover' placeholder (2026-11-19)
    });

    // BluuPrints walls standing inside a room, and lintels over doorways in them (2026-11-16): boxes centred on the line
    (level.wallBoxes || []).forEach(function (b) {
      var len = b.to - b.from, mid = (b.from + b.to) / 2, h = b.y1 - b.y0, ym = (b.y0 + b.y1) / 2;
      var cxw = b.fixed === 'x' ? b.at : mid, czw = b.fixed === 'x' ? mid : b.at, mm = skinMats(level.spaces.filter(function (q) { // the skin of the room it stands in
        return cxw >= q.x0 - 0.01 && cxw <= q.x1 + 0.01 && czw >= q.z0 - 0.01 && czw <= q.z1 + 0.01; })[0]);
      var bx = b.fixed === 'x' ? { minX: b.at - t / 2, maxX: b.at + t / 2, minZ: b.from, maxZ: b.to } : { minX: b.from, maxX: b.to, minZ: b.at - t / 2, maxZ: b.at + t / 2 };
      // 2026-11-21 (public bathrooms): a wall between a carved cell (map cellLooks) and its room shows each side's own skin
      var sideMm = [-1, 1].map(function (sd) {
        var o = b.at + sd * (t / 2 + 0.3), px = b.fixed === 'x' ? o : mid, pz = b.fixed === 'x' ? mid : o;
        var sp = level.spaces.filter(function (q) { return !q.poly && px >= q.x0 && px <= q.x1 && pz >= q.z0 && pz <= q.z1 ; })[0];
        return sp && sp.cellLook ? skinMats(sp) : null;
      });
      if (sideMm[0] || sideMm[1]) {
        [-1, 1].forEach(function (sd, k) {
          var m2 = sideMm[k] || mm, o = b.at + sd * t / 4;
          if (b.fixed === 'x') addBox(group, t / 2, h, len, o, ym, mid, m2.wall); else addBox(group, len, h, t / 2, mid, ym, o, m2.wall);
        });
      } else addBox(group, bx.maxX - bx.minX, h, bx.maxZ - bx.minZ, (bx.minX + bx.maxX) / 2, ym, (bx.minZ + bx.maxZ) / 2, mm.wall);
      if (b.block && b.y0 <= 0 && h > 0.3) { // the lower panel and trim on both faces, as on room walls (2026-11-20: from its floor, a deep sunk room's too)
        var lh = Math.min(1.1, h - 0.08), y0 = b.y0;
        [-1, 1].forEach(function (sd) {
          var o = b.at + sd * (t / 2 + 0.02), mf = sideMm[sd < 0 ? 0 : 1] || mm;
          if (b.fixed === 'x') { addBox(group, 0.04, lh, len, o, y0 + lh / 2, mid, mf.wallLower); addBox(group, 0.06, 0.08, len, o, y0 + lh + 0.04, mid, mf.trim); }
          else { addBox(group, len, lh, 0.04, mid, y0 + lh / 2, o, mf.wallLower); addBox(group, len, 0.08, 0.06, mid, y0 + lh + 0.04, o, mf.trim); }
        });
      }
      if (b.block) solids.push({ minX: bx.minX, maxX: bx.maxX, minZ: bx.minZ, maxZ: bx.maxZ, top: b.y1, mat: 'wall' });
      else lintels.push({ minX: bx.minX, maxX: bx.maxX, minY: b.y0, maxY: b.y1, minZ: bx.minZ, maxZ: bx.maxZ, mat: 'wall', overDoor: true }); // map-loader: a free-standing wall's only non-blocking box is the lintel over a doorway in it
    });
    // 2026-11-23 (Laurent R1386, HUB nook): a round porthole in a wall's square hole (map-loader portholes): a plate the wall's
    // thickness with a round hole, a bolted ring on the room side, a thicker ring outside, and clear glass. The wall over and under
    // the hole stops you; the glass is see-through (the HUB's space outside: hub-walk.js).
    var PH = (CONFIG.hubWalk && CONFIG.hubWalk.porthole) || {};
    (level.windows || []).filter(function (wn) { return wn.porthole; }).forEach(function (wn) {
      var R = wn.d / 2, side = wn.to - wn.from, X = wn.fixed === 'x';
      var inward = LevelGraph.spaceAt(level, X ? wn.at - 0.3 : wn.c, X ? wn.c : wn.at - 0.3) ? -1 : 1;
      var g = new THREE.Group(), metal = mm.metal, dark = new THREE.MeshLambertMaterial({ color: PH.ring || 0x3a4045 });
      function ringGeo(rIn, rOut, depth, square) {
        var sh = new THREE.Shape();
        if (square) { sh.moveTo(-rOut, -rOut); sh.lineTo(rOut, -rOut); sh.lineTo(rOut, rOut); sh.lineTo(-rOut, rOut); sh.lineTo(-rOut, -rOut); }
        else sh.absarc(0, 0, rOut, 0, Math.PI * 2, false);
        var hole = new THREE.Path(); hole.absarc(0, 0, rIn, 0, Math.PI * 2, true); sh.holes.push(hole);
        var geo = new THREE.ExtrudeGeometry(sh, { depth: depth, bevelEnabled: false, curveSegments: 28 }); geo.translate(0, 0, -depth / 2); return geo;
      }
      // in the group: z = across the wall (+z into the room), y up, x along the wall; the wall's middle at z 0
      var plate = new THREE.Mesh(ringGeo(R, side / 2, t, true), metal); g.add(plate);
      var inner = new THREE.Mesh(ringGeo(R - 0.01, R + 0.11, 0.06), dark); inner.position.z = t / 2 + 0.03; g.add(inner);
      var outer = new THREE.Mesh(ringGeo(R - 0.01, R + 0.08, 0.04), dark); outer.position.z = -t / 2 - 0.02; g.add(outer);
      var nb = PH.bolts || 10;
      for (var k = 0; k < nb; k++) {
        var a = k / nb * Math.PI * 2, bolt = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.03, 6), metal);
        bolt.rotation.x = Math.PI / 2; bolt.position.set(Math.cos(a) * (R + 0.065), Math.sin(a) * (R + 0.065), t / 2 + 0.07); g.add(bolt);
      }
      var glassMat = new THREE.MeshLambertMaterial({ color: PH.glass || 0x9fc4cc, transparent: true, opacity: PH.glassOpacity == null ? 0.12 : PH.glassOpacity, depthWrite: false, side: THREE.DoubleSide });
      var pane = new THREE.Mesh(new THREE.CircleGeometry(R, 28), glassMat); pane.renderOrder = 3; g.add(pane);
      g.position.set(X ? wn.at + inward * t / 2 : wn.c, wn.y, X ? wn.c : wn.at + inward * t / 2);
      g.rotation.y = X ? (inward > 0 ? Math.PI / 2 : -Math.PI / 2) : (inward > 0 ? 0 : Math.PI);
      g.traverse(function (o) { if (o.isMesh) { o.castShadow = false; o.receiveShadow = true; } });
      group.add(g);
    });

    // 2026-11-23 (Laurent R1393, HUB cell): a barred window (map-loader barWindows): a frame the wall's thickness round the hole,
    // round bars across it, a solid so nothing walks or climbs through; you see and talk through it (CONFIG.hubWalk.bars)
    var BW = (CONFIG.hubWalk && CONFIG.hubWalk.bars) || {};
    (level.windows || []).filter(function (wn) { return wn.bars; }).forEach(function (wn) {
      var X = wn.fixed === 'x', len = wn.to - wn.from, h = wn.y1 - wn.y0, fw = BW.frame || 0.07, rod = BW.rod || 0.022, gap = BW.gap || 0.12;
      var steel = new THREE.MeshPhongMaterial({ color: BW.colour || 0x2c2f32, shininess: 40, specular: 0x4a4a4a }), frame = new THREE.MeshPhongMaterial({ color: BW.frameColour || 0x3a3e42, shininess: 25 });
      var g = new THREE.Group(); // in the group: x along the wall, y up, z across it
      function bx(sx, sy, sz, x, y, m) { var me = new THREE.Mesh(new THREE.BoxGeometry(sx, sy, sz), m); me.position.set(x, y, 0); g.add(me); }
      bx(len, fw, t + 0.04, 0, wn.y0 + fw / 2, frame); bx(len, fw, t + 0.04, 0, wn.y1 - fw / 2, frame);
      bx(fw, h, t + 0.04, -len / 2 + fw / 2, (wn.y0 + wn.y1) / 2, frame); bx(fw, h, t + 0.04, len / 2 - fw / 2, (wn.y0 + wn.y1) / 2, frame);
      var inner = len - 2 * fw, n = Math.max(2, Math.round(inner / gap)), barH = h - 2 * fw;
      for (var k = 1; k < n; k++) { var rb = new THREE.Mesh(new THREE.CylinderGeometry(rod, rod, barH, 8), steel); rb.position.set(-inner / 2 + inner * k / n, (wn.y0 + wn.y1) / 2, 0); g.add(rb); }
      bx(inner, 0.04, 0.03, 0, wn.y0 + fw + barH / 2, steel); // a flat cross bar halfway up
      g.position.set(X ? wn.at : (wn.from + wn.to) / 2, 0, X ? (wn.from + wn.to) / 2 : wn.at);
      g.rotation.y = X ? Math.PI / 2 : 0;
      g.traverse(function (o) { if (o.isMesh) { o.castShadow = false; o.receiveShadow = true; } });
      group.add(g);
      solids.push(X ? { minX: wn.at - t / 2, maxX: wn.at + t / 2, minZ: wn.from, maxZ: wn.to, top: wn.y1, mat: 'metal', bars: true }
        : { minX: wn.from, maxX: wn.to, minZ: wn.at - t / 2, maxZ: wn.at + t / 2, top: wn.y1, mat: 'metal', bars: true });
    });

    // Raised floors and stairs: boxes you stand on (stairs and ramps let you step up, CONFIG.walls.stepUp)
    var WC = CONFIG.walls || {};
    // 2026-11-20: a raised floor a stair's top step meets at its own height (a landing): Pirates walk onto it from the stairs
    function stairMeets(pf) {
      return (level.steps || []).some(function (st) {
        return st.stair && Math.abs(st.top - pf.top) < 0.06 && st.x0 <= pf.x1 + 0.1 && st.x1 >= pf.x0 - 0.1 && st.z0 <= pf.z1 + 0.1 && st.z1 >= pf.z0 - 0.1;
      });
    }
    // 2026-11-23 (Laurent R1382, HUB: "make the edge of stairs that don't have edges touching walls bevelled or rounded, like a
    // platform"): a step with `round` gets its front corners rounded on a side that is open floor (not against a wall), and a small
    // bevel round its top. Collision stays its box.
    function roundStep(p, pb) {
      var R = p.run, r0 = p.round, w = p.x1 - p.x0, d = p.z1 - p.z0, h = p.top - pb;
      var free = function (sx, sz) {
        var fx = R.axis === 'x' ? R.front + R.dir * 0.1 : sx, fz = R.axis === 'z' ? R.front + R.dir * 0.1 : sz;
        if ((level.platforms || []).some(function (b) { return b.top >= p.top - 0.02 && fx >= b.x0 && fx <= b.x1 && fz >= b.z0 && fz <= b.z1; })) return false; // 2026-11-23: against a raised floor (the HUB prisoner-side bank), like a wall
        return !!LevelGraph.spaceAt(level, fx, fz);
      };
      // the plan corners as [x, z]; a corner is rounded when it is on the front (riser) end and its side is open
      var cs = [[p.x0, p.z0], [p.x1, p.z0], [p.x1, p.z1], [p.x0, p.z1]].map(function (c) {
        var onFront = Math.abs((R.axis === 'x' ? c[0] : c[1]) - R.front) < 1e-3, out = 0.3;
        var sx = R.axis === 'z' ? c[0] + (c[0] === p.x0 ? -out : out) : c[0], sz = R.axis === 'x' ? c[1] + (c[1] === p.z0 ? -out : out) : c[1];
        var r = onFront && free(sx, sz) ? Math.min(r0, (R.axis === 'x' ? d : w) / 2 - 0.01, (R.axis === 'x' ? w : d) - 0.01) : 0;
        return { x: c[0], z: c[1], r: Math.max(0, r) };
      });
      function shapeOf(inset) {
        var sh = new THREE.Shape(), n = cs.length;
        for (var i = 0; i < n; i++) {
          var c = cs[i], pv = cs[(i + n - 1) % n], nx = cs[(i + 1) % n];
          var ax = Math.sign(pv.x - c.x), az = Math.sign(pv.z - c.z), bx = Math.sign(nx.x - c.x), bz = Math.sign(nx.z - c.z);
          var ix = c.x + (ax + bx) * inset, iz = c.z + (az + bz) * inset, r = Math.max(0, c.r - inset);
          var p1 = [ix + ax * r, iz + az * r], p2 = [ix + bx * r, iz + bz * r];
          if (i === 0) sh.moveTo(p1[0], p1[1]); else sh.lineTo(p1[0], p1[1]);
          if (r > 0) sh.quadraticCurveTo(ix, iz, p2[0], p2[1]);
        }
        sh.closePath(); return sh;
      }
      function put(geo, mat, dy) { // the shape lies in plan (x, z) once turned; the extrusion runs down from y 0, moved up by dy
        geo.rotateX(Math.PI / 2); geo.translate(0, dy, 0);
        if (!geo.index) { var ix = []; for (var k = 0; k < geo.attributes.position.count; k++) ix.push(k); geo.setIndex(ix); } // mergeGeos wants an index
        if (merge && mat.userData.tex) { Textures.boxUV(geo, 0, 0, 0); (merge[mat.uuid] = merge[mat.uuid] || { mat: mat, geos: [] }).geos.push(geo); return; }
        group.add(new THREE.Mesh(geo, mat));
      }
      var bv = 0.025;
      put(new THREE.ExtrudeGeometry(shapeOf(0), { depth: h - bv, bevelEnabled: false, curveSegments: 6 }), mm.metal, p.top - bv);
      put(new THREE.ExtrudeGeometry(shapeOf(bv), { depth: 0.001, bevelEnabled: true, bevelThickness: bv, bevelSize: bv, bevelSegments: 2, curveSegments: 6 }), mm.floorCorridor, p.top - bv);
    }
    // 2026-11-23 (Laurent: HUB stair textures "overlaying in a weird way"): a step is drawn over its own tread only (its collision
    // box runs to the stair's top end, and drawn that way the steps' side faces lay on top of each other and flickered)
    function treadOnly(p) {
      if (!p.stair || !p.run || !p.tread) return p;
      var a = p.run.front, b = p.run.front + p.run.dir * p.tread, v = Object.assign({}, p);
      if (p.run.axis === 'z') { v.z0 = Math.min(a, b); v.z1 = Math.max(a, b); } else { v.x0 = Math.min(a, b); v.x1 = Math.max(a, b); }
      return v;
    }
    (level.platforms || []).concat(level.steps || []).forEach(function (p) {
      var pc = p; p = treadOnly(p); // pc: the collision box
      var w = p.x1 - p.x0, d = p.z1 - p.z0, cx = (p.x0 + p.x1) / 2, cz = (p.z0 + p.z1) / 2;
      var pb = p.base || 0; // 2026-11-18: on a sunk room's floor
      var SS = (CONFIG.floorLinks && CONFIG.floorLinks.serverStack) || {};
      if (p.look === 'serverStack' && hasLook && PropLook.has('server')) {
        // 2026-11-23 (R1144, R1323): the Asclepius Server Room climb: each ledge is drawn as server racks stacked to its top.
        // The collision stays the ledge's box; the racks only wobble a little inside it.
        var n = Math.max(1, Math.round((p.top - pb) / (SS.rackH || 1.4))), rh = (p.top - pb) / n, sd = 0;
        for (var ri = 0; ri < n; ri++) {
          sd = (sd * 9301 + 49297 + Math.round(cx * 31 + cz * 17 + ri * 7)) % 233280; var jr = sd / 233280 - 0.5;
          addProp(PropLook.build({ type: 'server', x: cx + jr * (SS.jitter || 0), z: cz - jr * (SS.jitter || 0), w: w - 0.02, d: d - 0.02, h: rh, base: pb + ri * rh,
            facing: p.facing || 'e' }, null).group);
        }
      } else if (p.look === 'gargantuan') {
        // 2026-11-27: the Gargantuan Larva's collision; the model (models/gargantuan-model.js) is drawn by game.js
      } else if (p.round && p.run) {
        roundStep(p, pb);
      } else {
        // 2026-11-27 (Laurent: the Chemistry Lab catwalks on Asclepius looked broken: 2.4 m blocks in the crate texture, giant rivets):
        // on a map with rule catwalkSkin, a railed raised floor's sides take the lower-wall skin of the room it stands in
        var sideMat = p.stair ? mm.metal : mm.crate;
        if (level.catwalkSkin && p.rail && !p.stair) {
          var csp = level.spaces.filter(function (q) { return cx >= q.x0 && cx <= q.x1 && cz >= q.z0 && cz <= q.z1; })[0], cm = skinMats(csp);
          if (cm.wallLower && cm.wallLower !== mm.wallLower) sideMat = cm.wallLower;
        }
        addBox(group, w, p.top - pb, d, cx, (p.top + pb) / 2, cz, sideMat);
        addBox(group, w, 0.02, d, cx, p.top + 0.01, cz, mm.floorCorridor);
      }
      p = pc; w = p.x1 - p.x0; d = p.z1 - p.z0;
      var sb = { minX: p.x0, maxX: p.x1, minZ: p.z0, maxZ: p.z1, top: p.top, mat: p.look === 'gargantuan' ? 'gargantuan' : 'metal', raised: true };
      if (p.stair) sb.stepUp = WC.stepUp || 0.25;
      if (p.sunk && p.top - pb <= 0.6) sb.aiStepUp = p.top - pb + 0.05; // Pirates and Astropods step up out of the water onto it
      // 2026-11-20 (The RIG: no Pirate could climb the stairs to the raised Office): Pirates walk up map stairs like you (aiStepUp = stepUp)
      // and stand on a raised floor (a room-sized one, over 4 m; it is reached from its stairs' top step, never from the floor below it).
      // Small raised boxes stay props they walk round.
      if (p.stair) { sb.aiStepUp = Math.max(sb.aiStepUp || 0, sb.stepUp); sb.aiFree = true; }
      else if (p.look === 'gargantuan') { /* nobody walks on it */ }
      else if (Math.max(w, d) > 4 || stairMeets(p)) { sb.aiStepUp = Math.max(sb.aiStepUp || 0, 0.05); sb.aiFree = true; }
      solids.push(sb);
    });
    // Railings: posts and two rails; they stop you, not shots
    // 2026-11-23 (Laurent, HUB picture 13: "the railings (being yellow is great)"): HUB rails painted safety yellow (CONFIG.hubWalk.rail)
    var RC = level.hub && CONFIG.hubWalk && CONFIG.hubWalk.rail, railMat = RC ? new THREE.MeshPhongMaterial({ color: RC.colour, shininess: RC.shininess || 30, specular: 0x3a3a3a }) : mm.pipe;
    (level.rails || []).forEach(function (r) {
      var dx = r.bx - r.ax, dz = r.bz - r.az, L = Math.sqrt(dx * dx + dz * dz), tb = WC.railBar || 0.05;
      if (L < 0.05) return;
      var n = Math.max(1, Math.ceil(L / 1.2)), yaw = Math.atan2(dx, dz);
      for (var k = 0; k <= n; k++) {
        var f = k / n, px = r.ax + dx * f, pz = r.az + dz * f, py = r.y0 + (r.y1 - r.y0) * f;
        addBox(group, tb, r.h, tb, px, py + r.h / 2, pz, railMat);
      }
      [r.h, r.h / 2].forEach(function (hh) {
        var bar = new THREE.Mesh(new THREE.BoxGeometry(tb, tb, L), railMat);
        bar.position.set((r.ax + r.bx) / 2, (r.y0 + r.y1) / 2 + hh, (r.az + r.bz) / 2); bar.rotation.y = yaw;
        bar.rotation.x = -Math.atan2(r.y1 - r.y0, L); bar.rotation.order = 'YXZ';
        group.add(bar);
      });
      // Collision: short boxes along the line (a sloped stair rail follows its foot)
      var m = Math.max(1, Math.ceil(L / 0.3));
      for (var j = 0; j < m; j++) {
        var f0 = j / m, f1 = (j + 1) / m, x0 = r.ax + dx * f0, x1 = r.ax + dx * f1, z0 = r.az + dz * f0, z1 = r.az + dz * f1, foot = r.y0 + (r.y1 - r.y0) * f1;
        solids.push({ minX: Math.min(x0, x1) - tb, maxX: Math.max(x0, x1) + tb, minZ: Math.min(z0, z1) - tb, maxZ: Math.max(z0, z1) + tb, top: foot + r.h, mat: 'metal', rail: true });
      }
    });

    // Loot containers (placeholders until Milestone 4)
    level.containers.forEach(function (c) {
      var ct = CONFIG.loot.containers[c.type || 'locker'] || {};
      if (ct.floor) return; // Free loot: an item on the floor, nothing to walk into
      var cb = c.base || 0; // 2026-11-18: on a sunk room's floor
      var cArm = propArmour(c.type || 'locker', true); // 2026-12-03: Prop Armour
      if (ct.rack) { solids.push({ minX: c.x - c.w / 2, maxX: c.x + c.w / 2, minZ: c.z - c.d / 2, maxZ: c.z + c.d / 2, top: cb + c.h, base: cb, mat: 'metal', armour: cArm }); return; } // the weapon rack draws itself (loot.js)
      if (ct.wall) return; // F1: a wall cabinet or first aid box hangs on the wall face and blocks nothing
      if (c.type === 'desk') fillTops(c, boxTops(c, 'desk'), new THREE.Vector3(c.x, cb, c.z), facingYaw(c)); // F1: Contents on the Office desk's top
      if (!(typeof ContainerLook !== 'undefined' ? ContainerLook.lookFor(c.type || 'locker') : ct.look)) { // types with a model draw themselves (loot.js, models/container-look.js)
        addBox(group, c.w, c.h, c.d, c.x, cb + c.h / 2, c.z, mm.container);
        addBox(group, c.w + 0.04, 0.08, c.d + 0.04, c.x, cb + c.h - 0.1, c.z, c.big ? mm.lampAirlock : mm.trim);
      }
      solids.push({ minX: c.x - c.w / 2, maxX: c.x + c.w / 2, minZ: c.z - c.d / 2, maxZ: c.z + c.d / 2, top: cb + c.h, base: cb, mat: 'metal', armour: cArm });
    });

    // Lamps for the textured look (Rounds 30 and 32): fixture boxes plus a glowing face each; Look owns the real lights
    var lamps = [];
    if (LOOK) {
      LightRules.place(level, LK.lights, dw, t).filter(function (def) { // F3: no ceiling lamp hangs in a shaft's open ceiling
        return !(def.kind === 'ceiling' && (level.shafts || []).some(function (sh) { return sh.lowerSpace === def.space && ShaftRules.inRect(sh.lo, def.x, def.z, 0.8); }));
      }).forEach(function (def) {
        var sp = spaces[def.space], corr = sp.kind === 'corridor';
        var col = sp.kind === 'airlock' ? P.lightAirlock : corr ? P.lightCorridor : P.lightRoom, face;
        var tint = typeof SectorSkins !== 'undefined' ? SectorSkins.lampColour(sp) : null; // 2026-11-17: Sector lamp colour
        if (tint != null) col = tint;
        if (def.col != null) col = def.col; // 2026-12-01: a map lamp's own colour (rules/lights.js)
        var faceMat = new THREE.MeshBasicMaterial({ color: col });
        if (def.kind === 'ceiling') {
          var cy0 = SpaceShape.ceilAt(sp, def.x, def.z); // 2026-11-23: a sloped ceiling's height over the lamp
          addBox(group, corr ? 0.5 : 1.3, 0.1, corr ? 0.5 : 0.42, def.x, cy0 - 0.05, def.z, mm.metal);
          face = new THREE.Mesh(new THREE.BoxGeometry(corr ? 0.38 : 1.1, 0.02, corr ? 0.38 : 0.28), faceMat);
          face.position.set(def.x, cy0 - 0.11, def.z);
        } else if (def.strip) { // 2026-12-01 (RIG-Circle Office window): a long strip lamp: a thin housing, its glowing bar under it
          var sxl = def.strip.axis === 'x' ? def.strip.len : 0.16, szl = def.strip.axis === 'z' ? def.strip.len : 0.16;
          addBox(group, sxl + 0.04, 0.05, szl + 0.04, def.x, def.y + 0.04, def.z, mm.metal);
          face = new THREE.Mesh(new THREE.BoxGeometry(def.strip.axis === 'x' ? def.strip.len : 0.1, 0.03, def.strip.axis === 'z' ? def.strip.len : 0.1), faceMat);
          face.position.set(def.x, def.y, def.z); faceMat.fog = false; // it glows through the fog, as in Laurent's reference picture
        } else if (def.stand) { // 2026-11-23 HUB: a standing lamp's prop is its fixture; only a small glowing bulb where the light is
          if (def.rail) addBox(group, 0.16, 0.12, 0.16, def.x, def.y - 0.08, def.z, mm.metal); // 2026-11-27 (R1791): a lamp on a railing: a small housing under its bulb
          face = new THREE.Mesh(new THREE.SphereGeometry(def.rail ? 0.07 : 0.035, 8, 6), faceMat);
          face.position.set(def.x, def.y, def.z);
        } else {
          var nx = def.nx, nz = def.nz, px = def.x + nx * 0.08, pz = def.z + nz * 0.08;
          addBox(group, nx ? 0.14 : 0.36, 0.24, nx ? 0.36 : 0.14, px, def.y, pz, mm.metal);
          face = new THREE.Mesh(new THREE.BoxGeometry(nx ? 0.02 : 0.26, 0.14, nx ? 0.26 : 0.02), faceMat);
          face.position.set(px + nx * 0.08, def.y, pz + nz * 0.08);
        }
        group.add(face);
        // 2026-11-28 (Laurent): a round through this box breaks the lamp (Look.shootLamps)
        lamps.push({ def: def, face: face, col: new THREE.Color(col), hit: LightRules.lampBox(def, def.kind === 'ceiling' ? SpaceShape.ceilAt(sp, def.x, def.z) : 0, corr) });
      });
      for (var k in merge) {
        var mesh = new THREE.Mesh(mergeGeos(merge[k].geos), merge[k].mat);
        mesh.castShadow = mesh.receiveShadow = true;
        mesh.userData.structure = true; // room culling C4 (cull.js): walls, floors and ceilings are always drawn
        group.add(mesh);
      }
      merge = null;
    }

    // Room culling C4 (2026-11-19): the corridors' floor stripes merged into one mesh per material and always drawn with the
    // structure (cull.js): a stripe's glow showed through the seam of a shut door's panels from the next room
    var stripes = {};
    group.children.slice().forEach(function (c) {
      if (!c.userData.stripe) return;
      c.updateMatrix(); var g = c.geometry.clone(); g.applyMatrix4(c.matrix); c.geometry.dispose(); group.remove(c);
      (stripes[c.material.uuid] = stripes[c.material.uuid] || { mat: c.material, geos: [], cast: c.castShadow, recv: c.receiveShadow }).geos.push(g);
    });
    for (var sk in stripes) {
      var sm = new THREE.Mesh(mergeGeos(stripes[sk].geos), stripes[sk].mat);
      sm.castShadow = stripes[sk].cast; sm.receiveShadow = stripes[sk].recv; sm.userData.structure = true; group.add(sm);
    }

    var batch = null;
    if (batchOn() && typeof StaticBatch !== 'undefined') { flushProps(); batch = batchStats; }

    scene.add(group);
    // Boxes that stop bullets: every solid (floor to its top) plus the lintels
    // 2026-11-23 (Laurent: gun stuck in low ready on the Crew Quarters stairs): from the floor under it, so a solid in a sunk room starts
    // at the sunk floor; from 0 its box was upside down (0 to -3 m) and filled the stairwell and the room above its props for shots and the gun
    var shotBoxes = solids.filter(function (b) { return !b.rail && !b.hole; }).map(function (b) { return { minX: b.minX, maxX: b.maxX, minY: Math.min(LevelGraph.floorAt(level, (b.minX + b.maxX) / 2, (b.minZ + b.maxZ) / 2), b.top), maxY: b.top, minZ: b.minZ, maxZ: b.maxZ, mat: b.mat, soft: b.soft, fuelCan: b.fuelCan, armour: b.armour, armourKey: b.armourKey }; }).concat(lintels); // 2026-11-20: !hole: a sunk room's floor marker has no top; as a shot box it stopped some sloped shots and sight lines at 0 m
    // 2026-11-28 (Laurent: no going through the wall over a doorway): the lintels as boxes the player walks against, hanging from
    // its underside (the doorway's top) to the wall's top. It stops you only once your feet are CONFIG.player.lintelReach m under its
    // underside or higher (feetFrom, PropRules.blocks): climbed up beside the door, never on an ordinary jump through it.
    // The player's movement only (game.js walkNear): Pirates, Astropods and the map tools keep the solids list without them
    var reach = (CONFIG.player && CONFIG.player.lintelReach) || 1.0;
    var walkLintels = lintels.filter(function (b) { return b.overDoor; }).map(function (b) { return { minX: b.minX, maxX: b.maxX, minZ: b.minZ, maxZ: b.maxZ, feetFrom: b.minY - reach, top: b.maxY, mat: 'wall', lintel: true, noGrab: true }; });
    return { group: group, solids: solids, shotBoxes: shotBoxes, lamps: lamps, batch: batch, lintels: walkLintels };
  }
  function batchOn() {
    var B = LK && LK.batch;
    if (!LOOK || !B || !B.props) return false;
    try { if (typeof location !== 'undefined' && /[?&]batch=0\b/.test(location.search)) return false; } catch (e) {}
    return true;
  }

  return { build: build };
})();
