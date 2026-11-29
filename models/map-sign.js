// Map sign (2026-11-26, Laurent): a lit screen showing the map's floor plan, north up, room names only, the floor guide
// routes in their colours with a key, and a red ring where the sign itself stands ("you are here"). Look B "Lit screen" from
// tools/map-sign-viewer.html. Numbers and colours: CONFIG.propModels.mapSign.
//   mapSign:     on a wall (a fixture: the loader puts it on the wall face). The RIG (3), Asclepius lift lobbies (6).
//   mapSignPost: the same screen on two legs, standing on the floor (solid). Laurent kept the post "for bigger stations";
//                Asclepius Arrivals (its walls are full of screens and counters).
//   Map prop: { type, x, z, floor, w, d, h, y (wall only), facing }. The plan is drawn from the loaded map (MapLoader.rawMap()),
//   once per floor and shared by that floor's signs; the ring is its own mesh, at the prop's map position (found by id).
//   Hidden-wing spaces (and their doors, walls, stairs, lifts) are left off the plan (CONFIG.propModels.mapSign.showHidden).
//   Airlocks are always shown and named (2026-11-27): airlock rooms outlined, an exit door from an ordinary room gets a box outside.
//   Per map (CONFIG.propModels.mapSign.maps[map name], 2026-11-28 Asclepius): a floor title on top, text lines under it, the legend's size.
//   MapSignPlan.base(map, floor) -> { canvas, tex, X, Z, sc } (cached).
var MapSignPlan = (function () {
  function S() { return (typeof CONFIG !== 'undefined' && CONFIG.propModels && CONFIG.propModels.mapSign) || {}; }
  function fl(o) { return o.floor == null ? 1 : o.floor; }
  function polys(s) { return s.parts ? s.parts.map(function (p) { return p.poly[0]; }) : [[[s.x0, s.z0], [s.x1, s.z0], [s.x1, s.z1], [s.x0, s.z1]]]; }
  function inPoly(pg, x, z) { var c = false; for (var i = 0, j = pg.length - 1; i < pg.length; j = i++) { var a = pg[i], b = pg[j]; if ((a[1] > z) != (b[1] > z) && x < (b[0] - a[0]) * (z - a[1]) / (b[1] - a[1]) + a[0]) c = !c; } return c; }
  function inSpace(s, x, z) { return polys(s).some(function (pg) { return inPoly(pg, x, z); }); }
  function inRect(s, x, z) { return x > s.x0 + 1e-6 && x < s.x1 - 1e-6 && z > s.z0 + 1e-6 && z < s.z1 - 1e-6; }
  var cache = {};

  function base(M, floor) {
    var key = (M.name || 'map') + '#' + floor + '#' + (M.spaces || []).length;
    if (cache[key]) return cache[key];
    var cfg = S(), col = cfg.colours || {};
    var all = (M.spaces || []).filter(function (s) { return fl(s) == floor; });
    var hidden = cfg.showHidden ? [] : all.filter(function (s) { return s.hiddenWing; });
    var sp = all.filter(function (s) { return hidden.indexOf(s) < 0; });
    if (!sp.length) return null;
    function isHidden(x, z) { return hidden.some(function (s) { return inRect(s, x, z); }); }
    var hiddenIds = {}; hidden.forEach(function (s) { hiddenIds[s.id] = 1; });
    // airlocks (2026-11-27, Laurent: "signage includes airlock on both maps"): an exit door whose room is not itself an airlock
    // (The RIG: the airlock is the door in the outer wall) gets a box drawn outside the wall, named "Airlock" and its set
    var AB = cfg.airlockBox || [5, 3], byId = {}; all.forEach(function (s) { byId[s.id] = s; });
    var locks = (M.doors || []).filter(function (d) { return fl(d) == floor && d.exit && !d.fake && !hiddenIds[d.a] && byId[d.a] && byId[d.a].kind !== 'airlock'; }).map(function (d) {
      var s = byId[d.a], o = d.axis === 'x' ? [1, 0] : [0, 1];
      if (inSpace(s, d.x + o[0] * 0.5, d.z + o[1] * 0.5)) o = [-o[0], -o[1]];          // o: the way out
      var a = AB[0] / 2, r = d.axis === 'x' ? { x0: d.x, x1: d.x + o[0] * AB[1], z0: d.z - a, z1: d.z + a } : { x0: d.x - a, x1: d.x + a, z0: d.z, z1: d.z + o[1] * AB[1] };
      return { x0: Math.min(r.x0, r.x1), x1: Math.max(r.x0, r.x1), z0: Math.min(r.z0, r.z1), z1: Math.max(r.z0, r.z1), kind: 'airlock', box: true,
               label: d.label || ('Airlock' + (d.airlockSet ? ' ' + d.airlockSet : '')) };
    });
    var ext = sp.concat(locks);
    var x0 = Math.min.apply(null, ext.map(function (s) { return s.x0; })), x1 = Math.max.apply(null, ext.map(function (s) { return s.x1; }));
    var z0 = Math.min.apply(null, ext.map(function (s) { return s.z0; })), z1 = Math.max.apply(null, ext.map(function (s) { return s.z1; }));
    var mc = (cfg.maps || {})[M.name] || {}; // 2026-11-28 (Laurent, Asclepius): per-map floor titles, text lines and legend size
    var PAD = cfg.pad || 40, HEAD = mc.head || cfg.head || 64;
    var sc = Math.min(cfg.pxPerM || 16, (cfg.maxPx || 2048) / Math.max(x1 - x0, z1 - z0));
    var W = Math.round((x1 - x0) * sc + PAD * 2), H = Math.round((z1 - z0) * sc + PAD * 2 + HEAD);
    var cv = document.createElement('canvas'); cv.width = W; cv.height = H;
    var g = cv.getContext('2d');
    function X(x) { return (x - x0) * sc + PAD; }
    function Z(z) { return (z - z0) * sc + PAD + HEAD; }
    function path(pg) { g.beginPath(); pg.forEach(function (p, i) { if (i) g.lineTo(X(p[0]), Z(p[1])); else g.moveTo(X(p[0]), Z(p[1])); }); g.closePath(); }
    function seg(ax, az, bx, bz, c, w) { g.strokeStyle = c; g.lineWidth = w; g.beginPath(); g.moveTo(X(ax), Z(az)); g.lineTo(X(bx), Z(bz)); g.stroke(); }
    function fillOf(s) { return s.flooded ? col.flooded : (s.kind === 'corridor' || s.roomKind === 'corridor') ? col.corridor : s.kind === 'airlock' ? col.airlock : col.room; }
    var LW = cfg.lineW || 2.6;
    g.fillStyle = col.bg; g.fillRect(0, 0, W, H);
    // title: the map's name, and the floor's when the map has more than one
    var floors = (M.floors || []).filter(function (f) { return (M.spaces || []).some(function (s) { return fl(s) == f.id; }); });
    var F = (M.floors || []).filter(function (f) { return f.id == floor; })[0];
    g.fillStyle = col.text; g.textBaseline = 'alphabetic'; g.textAlign = 'left';
    var rule = PAD + 40;
    if (mc.titles && mc.titles[floor]) { // 2026-11-28 (Laurent): the floor's title on top ("Top Floor"), then his text lines
      var TS = mc.titlePx || 56, LS = mc.linePx || 28, ty = PAD + TS * 0.8;
      g.font = 'bold ' + TS + 'px Verdana, sans-serif'; g.fillText(mc.titles[floor], PAD, ty);
      g.font = LS + 'px Verdana, sans-serif';
      (mc.lines || []).forEach(function (t, i) { g.fillText(t, PAD, ty + 14 + LS * (i + 1.05)); });
      rule = HEAD + PAD - 16;
    } else {
      g.font = 'bold 30px Verdana, sans-serif';
      g.fillText((M.name || '') + (floors.length > 1 && F ? '  -  ' + F.label : ''), PAD, PAD + 26);
    }
    g.strokeStyle = col.line; g.globalAlpha = 0.35; g.lineWidth = 2; g.beginPath(); g.moveTo(PAD, rule); g.lineTo(W - PAD, rule); g.stroke(); g.globalAlpha = 1;
    // fills, big first
    var ord = sp.slice().sort(function (a, b) { return (b.x1 - b.x0) * (b.z1 - b.z0) - (a.x1 - a.x0) * (a.z1 - a.z0); });
    ord.forEach(function (s) { polys(s).forEach(function (pg) { path(pg); g.fillStyle = fillOf(s); g.fill(); }); });
    // raised floors: a lighter patch, thin outline
    (M.platforms || []).filter(function (p) { return fl(p) == floor && !isHidden((p.x0 + p.x1) / 2, (p.z0 + p.z1) / 2); }).forEach(function (p) {
      g.fillStyle = col.platform; g.fillRect(X(p.x0), Z(p.z0), (p.x1 - p.x0) * sc, (p.z1 - p.z0) * sc);
      g.strokeStyle = col.line; g.globalAlpha = 0.45; g.lineWidth = 1; g.strokeRect(X(p.x0), Z(p.z0), (p.x1 - p.x0) * sc, (p.z1 - p.z0) * sc); g.globalAlpha = 1;
    });
    // outlines and partition walls
    g.strokeStyle = col.line; g.lineWidth = LW; g.lineJoin = 'miter';
    ord.forEach(function (s) { polys(s).forEach(function (pg) { path(pg); g.strokeStyle = col.line; g.lineWidth = LW; g.stroke(); }); });
    (M.walls || []).filter(function (w) { return fl(w) == floor && !isHidden((w.x0 + w.x1) / 2, (w.z0 + w.z1) / 2); }).forEach(function (w) {
      seg(w.x0, w.z0, w.x1, w.z1, col.line, LW);
      var len = Math.hypot(w.x1 - w.x0, w.z1 - w.z0), ux = (w.x1 - w.x0) / len, uz = (w.z1 - w.z0) / len;
      (w.doors || []).forEach(function (d) { var a = d.at - d.w / 2, b = d.at + d.w / 2; seg(w.x0 + ux * a, w.z0 + uz * a, w.x0 + ux * b, w.z0 + uz * b, col.door, LW + 2.5); });
    });
    // airlocks: the boxes outside the wall, and every airlock (box or room) outlined in the airlock colour
    locks.forEach(function (b) { g.fillStyle = col.airlock; g.fillRect(X(b.x0), Z(b.z0), (b.x1 - b.x0) * sc, (b.z1 - b.z0) * sc); });
    locks.concat(sp.filter(function (s) { return s.kind === 'airlock'; })).forEach(function (s) {
      polys(s).forEach(function (pg) { path(pg); g.strokeStyle = col.airlockLine || col.line; g.lineWidth = LW + 1; g.stroke(); });
    });
    // doors: gaps in the line (no colours, no key names); none into a hidden wing
    (M.doors || []).filter(function (d) { return fl(d) == floor && !d.fake && !hiddenIds[d.a] && !hiddenIds[d.b]; }).forEach(function (d) {
      var hw = (d.w || 1.6) / 2;
      if (d.axis === 'x') seg(d.x, d.z - hw, d.x, d.z + hw, col.door, LW + 3.5); else seg(d.x - hw, d.z, d.x + hw, d.z, col.door, LW + 3.5);
    });
    // stairs: outline and treads
    (M.stairs || []).filter(function (t) { return fl(t) == floor && !isHidden((t.x0 + t.x1) / 2, (t.z0 + t.z1) / 2); }).forEach(function (t) {
      var dx = t.x1 - t.x0, dz = t.z1 - t.z0, len = Math.hypot(dx, dz), nx = -dz / len * t.w / 2, nz = dx / len * t.w / 2;
      path([[t.x0 + nx, t.z0 + nz], [t.x1 + nx, t.z1 + nz], [t.x1 - nx, t.z1 - nz], [t.x0 - nx, t.z0 - nz]]);
      g.fillStyle = col.room; g.fill(); g.strokeStyle = col.line; g.lineWidth = 1.5; g.stroke();
      var n = Math.max(3, Math.round(len / 0.3)); g.globalAlpha = 0.6; g.lineWidth = 0.8;
      for (var i = 1; i < n; i++) { var f = i / n, cx = t.x0 + dx * f, cz = t.z0 + dz * f; g.beginPath(); g.moveTo(X(cx + nx), Z(cz + nz)); g.lineTo(X(cx - nx), Z(cz - nz)); g.stroke(); }
      g.globalAlpha = 1;
    });
    // lifts: a box with a cross and its name
    (M.elevators || []).filter(function (e) { return (e.stops || [fl(e)]).indexOf(floor) >= 0 && !isHidden((e.x0 + e.x1) / 2, (e.z0 + e.z1) / 2) && !(hidden.length && /^H/.test(e.id)); }).forEach(function (e) {
      g.fillStyle = col.room; g.fillRect(X(e.x0), Z(e.z0), (e.x1 - e.x0) * sc, (e.z1 - e.z0) * sc);
      g.strokeStyle = col.line; g.lineWidth = 1.5; g.strokeRect(X(e.x0), Z(e.z0), (e.x1 - e.x0) * sc, (e.z1 - e.z0) * sc);
      seg(e.x0, e.z0, e.x1, e.z1, col.line, 1); seg(e.x1, e.z0, e.x0, e.z1, col.line, 1);
      g.fillStyle = col.text; g.font = 'bold 13px Verdana, sans-serif'; g.textAlign = 'left'; g.textBaseline = 'top';
      g.fillText('LIFT ' + e.id, X(e.x1) + 3, Z(e.z0));
    });
    // floor guide routes, in their colours, side by side in lanes (as sketches/floor-plans/floor-plan.js), and their key
    var routes = cfg.routes === false ? [] : (M.guideRoutes || []).filter(function (r) { return r.floor == floor && r.pts && r.pts.length > 1; });
    var RW = Math.max(cfg.routeMinPx || 3, sc * (cfg.routeW || 0.45)), LANE = Math.max(RW * 1.1, sc * 0.6) / sc;
    var lanes = routes.map(function (r, i) {
      var off = (i - (routes.length - 1) / 2) * LANE, P = r.pts.map(function (p) { return [p.x, p.z]; }), q = [];
      function nrm(k) { var dx = P[k + 1][0] - P[k][0], dz = P[k + 1][1] - P[k][1], L = Math.hypot(dx, dz) || 1; return [-dz / L, dx / L]; }
      for (var k = 0; k < P.length; k++) {
        var a = k > 0 ? nrm(k - 1) : null, b = k < P.length - 1 ? nrm(k) : null, n;
        if (!a) n = b; else if (!b) n = a; else { var dt = a[0] * b[0] + a[1] * b[1]; n = dt > 0.999 ? a : [(a[0] + b[0]) / (1 + dt), (a[1] + b[1]) / (1 + dt)]; }
        q.push([P[k][0] + n[0] * off, P[k][1] + n[1] * off]);
      }
      return q;
    });
    // 2026-11-28: a dark edge under every route first (the white Exit line would otherwise read as a wall line)
    var CASE = cfg.routeEdgePx == null ? 3 : cfg.routeEdgePx;
    if (CASE > 0) lanes.forEach(function (q) {
      g.strokeStyle = col.bg; g.lineWidth = RW + CASE * 2; g.lineJoin = 'miter'; g.lineCap = 'butt';
      g.beginPath(); q.forEach(function (p, j) { if (j) g.lineTo(X(p[0]), Z(p[1])); else g.moveTo(X(p[0]), Z(p[1])); }); g.stroke();
    });
    routes.forEach(function (r, i) {
      var q = lanes[i];
      g.strokeStyle = r.colour; g.lineWidth = RW; g.lineJoin = 'miter'; g.lineCap = 'butt';
      g.beginPath(); q.forEach(function (p, j) { if (j) g.lineTo(X(p[0]), Z(p[1])); else g.moveTo(X(p[0]), Z(p[1])); }); g.stroke();
      var s0 = q[0], e1 = q[q.length - 1], e0 = q[q.length - 2], dx = e1[0] - e0[0], dz = e1[1] - e0[1], L = Math.hypot(dx, dz) || 1; dx /= L; dz /= L;
      g.fillStyle = r.colour; g.beginPath(); g.arc(X(s0[0]), Z(s0[1]), RW * 1.4, 0, Math.PI * 2); g.fill();     // dot = start
      var h = RW * 3 / sc, wd = RW * 1.6 / sc;                                                                      // arrow = end
      g.beginPath(); g.moveTo(X(e1[0] + dx * h), Z(e1[1] + dz * h)); g.lineTo(X(e1[0] - dz * wd), Z(e1[1] + dx * wd)); g.lineTo(X(e1[0] + dz * wd), Z(e1[1] - dx * wd)); g.closePath(); g.fill();
    });
    // names only (one per name: the biggest space that carries it), sized to fit, turned in tall thin spaces
    var seen = {};
    ord.filter(function (s) { return s.kind !== 'airlock'; }).concat(ord.filter(function (s) { return s.kind === 'airlock'; }), locks).forEach(function (s) {
      var name = s.label; if (!name || seen[name]) return; seen[name] = true;
      var w = (s.x1 - s.x0) * sc, h = (s.z1 - s.z0) * sc, cx = (s.x0 + s.x1) / 2, cz = (s.z0 + s.z1) / 2;
      if (s.parts) { // shaped: the point deepest inside, sized to the free span there (as sketches/floor-plans/floor-plan.js)
        var pg = s.parts[0].poly[0];
        var inside = function (x, z) { var c = false; for (var i = 0, j = pg.length - 1; i < pg.length; j = i++) { var a = pg[i], b = pg[j]; if ((a[1] > z) != (b[1] > z) && x < (b[0] - a[0]) * (z - a[1]) / (b[1] - a[1]) + a[0]) c = !c; } return c; };
        var edgeD = function (x, z) { var m = 1e9; for (var i = 0, j = pg.length - 1; i < pg.length; j = i++) { var a = pg[j], b = pg[i], vx = b[0] - a[0], vz = b[1] - a[1], t = Math.max(0, Math.min(1, ((x - a[0]) * vx + (z - a[1]) * vz) / (vx * vx + vz * vz || 1))); m = Math.min(m, Math.hypot(x - a[0] - vx * t, z - a[1] - vz * t)); } return m; };
        var best = -1;
        for (var gx = s.x0; gx <= s.x1; gx += 0.5) for (var gz = s.z0; gz <= s.z1; gz += 0.5) if (inside(gx, gz)) { var dd = edgeD(gx, gz); if (dd > best) { best = dd; cx = gx; cz = gz; } }
        var span = function (dx, dz) { var n = 0; while (n < 400 && inside(cx + dx * (n + 1) * 0.25, cz + dz * (n + 1) * 0.25)) n++; return n * 0.25; };
        w = Math.min(span(1, 0), span(-1, 0)) * 2 * sc; h = Math.min(span(0, 1), span(0, -1)) * 2 * sc;
      }
      var rot = h > w * 1.6 && w < 60, room = rot ? [h, w] : [w, h];
      var fs = Math.min(cfg.labelMax || 17, (room[0] - 8) / (name.length * 0.62), room[1] * 0.4);
      if (s.kind === 'airlock') fs = Math.max(fs, cfg.airlockLabel || 13); // an airlock is always named, even past its walls
      else if (fs < (cfg.labelMin || 7)) return;
      g.save(); g.translate(X(cx), Z(cz)); if (rot) g.rotate(-Math.PI / 2);
      g.font = 'bold ' + fs.toFixed(1) + 'px Verdana, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
      g.lineWidth = s.kind === 'airlock' ? 5 : 4; g.strokeStyle = s.kind === 'airlock' ? col.bg : fillOf(s); g.strokeText(name, 0, 0); g.fillStyle = col.text; g.fillText(name, 0, 0);
      g.restore();
    });
    // route key, top right
    if (routes.length) { // the legend: a swatch of each line and what it leads to (sizes per map, mc.keyPx)
      var KP = mc.keyPx || 16, KR = Math.round(KP * 1.5), SW = KP * 2;
      g.font = KP + 'px Verdana, sans-serif'; g.textAlign = 'left'; g.textBaseline = 'middle';
      var kw = Math.max.apply(null, routes.map(function (r) { return g.measureText(r.label || '').width; })) + SW + KP * 1.1, ky = PAD + KP * 0.5;
      g.fillStyle = col.bg; g.fillRect(W - PAD - kw - 10, ky - KR / 2 - 2, kw + 16, routes.length * KR + 8);
      routes.forEach(function (r, i) {
        var y = ky + i * KR; g.strokeStyle = r.colour; g.lineWidth = Math.max(5, KP * 0.32); g.beginPath(); g.moveTo(W - PAD - kw, y); g.lineTo(W - PAD - kw + SW, y); g.stroke();
        g.fillStyle = col.text; g.fillText(r.label || '', W - PAD - kw + SW + KP * 0.6, y);
      });
    }
    if (cfg.wear !== false) wear(g, W, H, W * 7 + H);
    var tex = null;
    if (typeof THREE !== 'undefined') { tex = new THREE.CanvasTexture(cv); tex.anisotropy = 4; if (THREE.sRGBEncoding) tex.encoding = THREE.sRGBEncoding; }
    var out = { canvas: cv, tex: tex, X: X, Z: Z, sc: sc };
    cache[key] = out;
    return out;
  }
  function wear(g, W, H, seed) {
    var s = seed % 2147483647 || 1; function R() { s = (s * 16807) % 2147483647; return (s - 1) / 2147483646; }
    var gr = g.createRadialGradient(W / 2, H / 2, Math.min(W, H) * 0.35, W / 2, H / 2, Math.max(W, H) * 0.72);
    gr.addColorStop(0, 'rgba(0,0,0,0)'); gr.addColorStop(1, 'rgba(0,0,0,0.3)'); g.fillStyle = gr; g.fillRect(0, 0, W, H);
    for (var i = 0; i < 18; i++) {
      var x = R() * W, y = H * (0.35 + 0.65 * Math.sqrt(R())), r = 30 + R() * 100, a = 0.06 + R() * 0.12;
      var sg = g.createRadialGradient(x, y, 0, x, y, r); sg.addColorStop(0, 'rgba(0,0,0,' + a + ')'); sg.addColorStop(1, 'rgba(0,0,0,0)');
      g.fillStyle = sg; g.fillRect(x - r, y - r, r * 2, r * 2);
    }
    g.lineCap = 'round';
    for (i = 0; i < 90; i++) {
      var sx = R() * W, sy = R() * H, an = (R() - 0.5) * 1.2 + (R() < 0.5 ? 0 : 1.57), len = 20 + R() * 140;
      g.strokeStyle = 'rgba(255,255,255,' + (0.03 + R() * 0.1) + ')'; g.lineWidth = 0.8 + R() * 1.2;
      g.beginPath(); g.moveTo(sx, sy); g.lineTo(sx + Math.cos(an) * len, sy + Math.sin(an) * len); g.stroke();
    }
  }
  return { base: base };
})();

(function () {
  if (typeof PropLook === 'undefined' || !PropLook.define) return;
  var K = PropLook.kit, C = K.C, bx = K.bx;
  function S() { return CONFIG.propModels.mapSign || {}; }
  function rawMap() { return typeof MapLoader !== 'undefined' && MapLoader.rawMap ? MapLoader.rawMap() : null; }

  // The framed screen, its bottom at y0, its front at zf; W x H is the most it may take. Returns the after() that adds the face and ring.
  function screen(b, W, H, D, def, y0, zf) {
    var cfg = S(), T = cfg.frame || 0.04;
    var M = rawMap(), floor = def.floor == null ? 1 : def.floor;
    var own = M && def.id ? (M.props || []).filter(function (p) { return p.id === def.id; })[0] : null; // the map's own position (before the wall snap)
    var at = own || def, plan = M ? MapSignPlan.base(M, floor) : null;
    var pw = plan ? plan.canvas.width : 1, ph = plan ? plan.canvas.height : 1;
    var fw = W - 2 * T, fh = fw * ph / pw;
    if (fh > H - 2 * T) { fh = H - 2 * T; fw = fh * pw / ph; }
    var ow = fw + 2 * T, oh = fh + 2 * T, yc = y0 + oh / 2, zb = zf - D;
    b.add('root', 'steel', C('black'), bx(ow, oh, D * 0.7), [0, yc, zb + D * 0.35]);                 // the screen's box
    b.add('root', 'steel', C('camDark'), bx(ow, T, D), [0, y0 + oh - T / 2, zb + D / 2]);            // frame
    b.add('root', 'steel', C('camDark'), bx(ow, T, D), [0, y0 + T / 2, zb + D / 2]);
    b.add('root', 'steel', C('camDark'), bx(T, fh, D), [-ow / 2 + T / 2, yc, zb + D / 2]);
    b.add('root', 'steel', C('camDark'), bx(T, fh, D), [ow / 2 - T / 2, yc, zb + D / 2]);
    return { ow: ow, after: function (model) {
      if (!plan || !plan.tex) return;
      var v = cfg.brightness == null ? 1 : cfg.brightness, zs = zf - 0.004;
      K.face(model, plan.tex, new THREE.Color(v, v, v), fw, fh, [0, yc, zs], null, false); // unlit: it glows in the dark; one texture per floor
      // the ring: its own mesh over the shared plan, a dark halo under a red line
      var k = fw / pw, cx = (plan.X(at.x) / pw - 0.5) * fw, cy = (0.5 - plan.Z(at.z) / ph) * fh;
      var px = Math.max(cfg.ringPx || 6, pw * (cfg.ringLineShare || 0)), r = Math.max((cfg.ringM || 3.5) / 2 * plan.sc, pw * (cfg.ringMinShare || 0) / 2) * k, lw = px * k, hw = px * 1.9 * k;
      [[hw, 0x000000, 0.0012], [lw, new THREE.Color(cfg.colours.ring).multiplyScalar(v), 0.0024]].forEach(function (q) {
        var m = new THREE.Mesh(new THREE.RingGeometry(r - q[0] / 2, r + q[0] / 2, 48), new THREE.MeshBasicMaterial({ color: q[1] }));
        m.position.set(cx, yc + cy, zs + q[2]); m.name = 'face'; model.add(m);
      });
    } };
  }

  PropLook.define('mapSign', function (b, W, H, D, def) {
    var s = screen(b, W, H, D, def, 0, D / 2);
    return { noShadow: true, after: s.after };
  }, { name: 'Map sign', note: 'A lit wall screen with the map\'s floor plan, north up, room names only, the floor guide routes and their key, and a red ring where the sign hangs (2026-11-26, look B Lit screen).' });

  PropLook.define('mapSignPost', function (b, W, H, D, def) { // H = the top of the frame above the floor; the screen leans on two legs
    var cfg = S(), y0 = cfg.postBottom == null ? 0.7 : cfg.postBottom;
    var s = screen(b, W, H - y0, 0.07, def, y0, D / 2);
    [-1, 1].forEach(function (k) {
      var x = k * (s.ow / 2 - 0.12);
      b.add('root', 'steel', C('camDark'), bx(0.07, y0 + 0.4, 0.07), [x, (y0 + 0.4) / 2, D / 2 - 0.09]);
      b.add('root', 'steel', C('camDark'), bx(0.24, 0.02, Math.min(D, 0.3)), [x, 0.01, 0]);          // foot plate, bolted to the deck
    });
    return { after: s.after };
  }, { name: 'Map sign post', note: 'The map sign screen standing on two legs (2026-11-26, Laurent: the stand kept for bigger stations; Asclepius Arrivals).' });
})();
