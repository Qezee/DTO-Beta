// Door visuals and glue: sliding panels, frame, status lights, collision, sounds.
// The rules themselves are in rules/doors.js.
var Doors = (function () {
  // 2026-11-22 keycards: a door knows its map file, so a key opens only its own map's doors (DoorRules.keyFits)
  function withMap(st) { st.map = typeof LEVEL !== 'undefined' && LEVEL && LEVEL.keyMap ? LEVEL.keyMap.file : null; return st; }
  var P = CONFIG.palette;
  var merged = { from: 0, to: 0 }; // R794 D: door meshes before and after StaticBatch.fold (Doors.mergeInfo())
  function mergeOn() { return CONFIG.doors.mergeParts !== false && typeof StaticBatch !== 'undefined' && !(typeof location !== 'undefined' && /[?&]doormerge=0\b/.test(location.search)); }
  var list = [], seamIds = {}, airSpaces = {}; // airSpaces: ids of spaces of kind 'airlock' (their doors are never pried) // seamIds: the level's seams (doors flagged seam: true), which have no door object

  // ---- Door looks (2026-11-18, Laurent; numbers in CONFIG.doors.looks) ----
  // Every look builds in the door's group (local x = across the doorway, z = the way through, y up from the floor) and
  // returns { panels, move(o), faceZ }: o = how open (0..1), faceZ = how far its faces stand out (lights, holograms).
  function lookOf(def, level, w) {
    var L = CONFIG.doors.looks || {}, pool = L.pool && L.pool.length ? L.pool : ['split'];
    if (def.exit || def.elevator || def.fake) return { look: 'split', dir: 1 }; // 2026-11-23: a fake airlock door looks like an airlock door
    var look = def.look && LOOKS[def.look] ? def.look : null;
    if (!look) { var hs = 0, id = String(def.id || ''); for (var i = 0; i < id.length; i++) hs = (hs * 31 + id.charCodeAt(i)) % 2147483647; look = pool[hs % pool.length]; }
    if (!LOOKS[look]) look = 'split';
    var hexOf = function () { return { look: 'hex', dir: 0, room: roomBeside(def, level, w), ceil: ceilOver(def, level) }; };
    if (!fitWalls) { // no wall list (a test build): the old choice from the rooms' sizes
      if (look === 'hex') return hexOf();
      if (look !== 'bunker' && look !== 'window') return { look: look, dir: 1 };
      // one panel: slides into the wall on the side with room for all of it (the rooms' walls, other doors and seams on the line)
      var room = roomBeside(def, level, w), need = w + 0.05;
      if (room.plus < need && room.minus < need) return { look: look, dir: 0 }; // no room for one panel: the same look in two halves that part like 'split'
      return { look: look, dir: room.plus >= room.minus ? 1 : -1 };
    }
    // 2026-11-28 (Laurent: panels standing out of the wall or through another wall): the slid-open panels are checked against
    // the walls actually built on the door's line (slideFits). First the door's own look, then, if its panels do not fit, the
    // first look in the pool whose panels do; with none, the two halves (the shortest slide)
    var opts = [];
    function add(lo) { opts.push(lo); }
    function tryLook(lo) {
      if (lo === 'hex') add(hexOf());
      else if (lo === 'bunker' || lo === 'window') { var r = roomBeside(def, level, w), d1 = r.plus >= r.minus ? 1 : -1; add({ look: lo, dir: d1 }); add({ look: lo, dir: -d1 }); add({ look: lo, dir: 0 }); }
      else add({ look: lo, dir: 0 }); // split: always two halves parting
    }
    tryLook(look); if (!def.look) pool.forEach(function (lo) { if (lo !== look && LOOKS[lo]) tryLook(lo); }); // a look set on the map door is kept
    // a thin panel may also run off-centre (off, m) in the one wall that goes on where the room on the other face ends (a corner)
    var offs = [0, 0.1, -0.1];
    for (var oi = 0; oi < offs.length; oi++) for (var k = 0; k < opts.length; k++) {
      if (offs[oi] && slideHalf(opts[k].look) > 0.095) continue;
      if (slideFits(def, w, opts[k], false, offs[oi])) { opts[k].fit = true; opts[k].off = offs[oi]; return opts[k]; }
    }
    // 2026-11-28 (Laurent, R1886: "Stacked panels"): no room for any look: two thin leaves a side that slide over each other
    // (telescopic), so the open door needs a pocket a quarter of its width each side (CONFIG.doors.looks.stacked)
    var st = { look: 'stacked', dir: 0 };
    for (var si = 0; si < offs.length; si++) if (slideFits(def, w, st, false, offs[si])) { st.fit = true; st.off = offs[si]; return st; }
    opts.push(st);
    var best = null, bestF = -1; // nothing fits: the slide with the most of its panels inside walls
    opts.forEach(function (o) { var f = slideFits(def, w, o, true); o.share = Math.round(f * 100) / 100; if (f > bestF) { bestF = f; best = o; } });
    best.fit = false; best.tried = opts.map(function (o) { return o.look + ':' + o.dir + ':' + o.share; }); return best;
  }
  // ---- 2026-11-28: do the open panels stay inside walls? fitWalls: the walls near the door being built (mat 'wall' solids) ----
  var fitWalls = null, fitBase = 0, fitTop = 2.2, misfits = []; // fitTop: highest sample (m over the base): under the ceiling
  function slideHalf(look) { // half the thickness of a look's sliding panels, faces and raised parts (m)
    var L = CONFIG.doors.looks || {};
    if (look === 'bunker') return L.bunker.thick / 2 + L.bunker.ribOut + 0.01;
    if (look === 'stacked') return L.stacked.gap / 2 + (L.stacked.thick + 0.02) / 2 + 0.005; // both layers, stripes on
    if (look === 'window') return (L.window.thick + 0.035) / 2 + 0.02;
    if (look === 'hex') return (0.12 + 0.04) / 2;
    return 0.07; // split
  }
  function inWall(def, lx, lz, y) {
    var ax = def.axis === 'x', x = ax ? def.x + lz : def.x + lx, z = ax ? def.z - lx : def.z + lz, e = 0.006, yy = fitBase + y;
    for (var i = 0; i < fitWalls.length; i++) {
      var b = fitWalls[i];
      if (x >= b.minX - e && x <= b.maxX + e && z >= b.minZ - e && z <= b.maxZ + e && (b.top == null || b.top >= yy - 0.02)) return true;
    }
    return false;
  }
  // the share (0..1) of sample points of a local-x span [a, b] (a < b) that are inside walls
  function spanShare(def, a, b, hz, off) {
    off = off || 0; var n = 0, inside = 0, ys = [0.25, fitTop / 2, fitTop], zs = [off - hz, off, off + hz];
    for (var x = a; ; x = Math.min(b, x + 0.1)) {
      for (var i = 0; i < 3; i++) for (var j = 0; j < 3; j++) { n++; if (inWall(def, x, zs[j], ys[i])) inside++; }
      if (x >= b) break;
    }
    return inside / n;
  }
  function slideFits(def, w, lo, share, off) {
    // 2026-11-28 (Laurent: some RIG door panels still stuck out): m: the open panel's end must sit this far inside a wall; a panel
    // that stopped flush with a wall's end (an open corner) or with the next room's far wall face showed its end edge
    var hz = slideHalf(lo.look), s0 = w / 2 + 0.04, m = CONFIG.doors.slideEndIn != null ? CONFIG.doors.slideEndIn : 0.05, f;
    if (lo.look === 'stacked') f = Math.min(spanShare(def, s0, 0.75 * w + 0.03 + m, hz, off), spanShare(def, -0.75 * w - 0.03 - m, -s0, hz, off));
    else if (lo.dir) f = lo.dir > 0 ? spanShare(def, s0, 1.5 * w + 0.02 + m, hz, off) : spanShare(def, -1.5 * w - 0.02 - m, -s0, hz, off);
    else f = Math.min(spanShare(def, s0, w + m, hz, off), spanShare(def, -w - m, -s0, hz, off));
    return share ? f : f > 0.999;
  }
  function ceilOver(def, level) { var c = 1e9; (level.spaces || []).forEach(function (sp) { if ((sp.id === def.a || sp.id === def.b) && sp.h) c = Math.min(c, sp.h); }); return c; }
  function wallTopOver(def, level) { var c = 0; (level.spaces || []).forEach(function (sp) { if ((sp.id === def.a || sp.id === def.b) && sp.h) c = Math.max(c, (sp.base || 0) + sp.h); }); return c || 1e9; } // the top of the wall a door stands in
  function roomBeside(def, level, w) {
    var t = CONFIG.level.wallThickness, ax = def.axis === 'x', c = ax ? def.z : def.x, at = ax ? def.x : def.z, plus = 1e9, minus = 1e9;
    (level.spaces || []).forEach(function (sp) {
      if (sp.id !== def.a && sp.id !== def.b) return;
      var lo = ax ? sp.z0 : sp.x0, hi = ax ? sp.z1 : sp.x1;
      plus = Math.min(plus, hi - t - (c + w / 2)); minus = Math.min(minus, (c - w / 2) - (lo + t));
    });
    (level.doors || []).forEach(function (o) {
      if (o === def || o.axis !== def.axis || Math.abs((ax ? o.x : o.z) - at) > 1e-6) return;
      var c2 = ax ? o.z : o.x, w2 = o.w || CONFIG.doors.width;
      if (c2 > c) plus = Math.min(plus, (c2 - w2 / 2) - (c + w / 2)); else minus = Math.min(minus, (c - w / 2) - (c2 + w2 / 2));
    });
    // a local x pointing along +z (axis 'x': the group is turned a quarter turn) runs the other way along the line
    return ax ? { plus: minus, minus: plus } : { plus: plus, minus: minus };
  }
  function extrude(shape, depth) { var g = new THREE.ExtrudeGeometry(shape, { depth: depth, bevelEnabled: false, curveSegments: 1 }); g.translate(0, 0, -depth / 2); return g; }
  function tri(pts) { var s = new THREE.Shape(); s.moveTo(pts[0][0], pts[0][1]); for (var i = 1; i < pts.length; i++) s.lineTo(pts[i][0], pts[i][1]); s.closePath(); return s; }
  // 2026-11-26 (Laurent: doors flickered where door and wall meet): the posts' inner faces and the beam's underside were in
  // the same plane as the wall's cut ends round the opening (and the lintel's underside), so the two fought. LIP (m) moves them
  // into the opening by that much, so the frame covers the wall's cut edge (CONFIG.doors.frameLip)
  function lip() { return CONFIG.doors.frameLip != null ? CONFIG.doors.frameLip : 0.01; }
  function plainFrame(g, w, h, depth, frameMat, lit, post, beamH) {
    post = post || 0.16; beamH = beamH || 0.16;
    var L = lip(), pw = post + L, bh = beamH + L;
    [-1, 1].forEach(function (s) {
      var p = lit(new THREE.Mesh(new THREE.BoxGeometry(pw, h + beamH, depth), frameMat));
      p.position.set(s * (w / 2 - L + pw / 2), (h + beamH) / 2, 0); g.add(p);
    });
    var beam = lit(new THREE.Mesh(new THREE.BoxGeometry(w - 2 * L + 2 * pw, bh, depth), frameMat));
    beam.position.set(0, h - L + bh / 2, 0); g.add(beam);
  }
  function splitPanels(g, w, h, panelMat, frameMat, lit) { // the original two halves with their stripe
    var panels = [-1, 1].map(function (s) {
      var p = lit(new THREE.Mesh(new THREE.BoxGeometry(w / 2, h, 0.12), panelMat));
      p.position.set(s * w / 4, h / 2, 0); g.add(p);
      var stripe = lit(new THREE.Mesh(new THREE.BoxGeometry(w / 2 - 0.1, 0.12, 0.14), frameMat));
      stripe.position.set(0, 0.4, 0); p.add(stripe);
      return p;
    });
    return { panels: panels, move: function (o) { panels[0].position.x = -(w / 4 + o * w / 2); panels[1].position.x = (w / 4 + o * w / 2); }, gap: centreGap(w) };
  }
  // One leaf sliding towards dir (1 / -1) by its full width, or (dir 0) two halves parting like 'split'. leaf(lw, lead, cx) builds a
  // leaf of width lw whose leading edge is on side lead, shut at cx across the doorway; returns { panels, move(o) }.
  function leaves(w, dir, leaf) {
    if (dir) { var p = leaf(w, -dir, 0); return { panels: [p], move: function (o) { p.position.x = dir * o * (w + 0.02); },
      gap: function (o) { var g = Math.min(w, o * (w + 0.02)); return dir > 0 ? [-w / 2, -w / 2 + g] : [w / 2 - g, w / 2]; } }; } // the leaf uncovers the side it leaves
    var L = leaf(w / 2, 1, -w / 4), R = leaf(w / 2, -1, w / 4);
    return { panels: [L, R], move: function (o) { L.position.x = -(w / 4 + o * w / 2); R.position.x = (w / 4 + o * w / 2); }, gap: centreGap(w) };
  }
  // 2026-11-29 (Laurent: shoot through a half-pried door): the open stretch across the doorway (door x, -w/2..w/2) for panels o open;
  // two halves or stacked leaves part in the middle by o x the width
  function centreGap(w) { return function (o) { var g = Math.min(w, o * w) / 2; return [-g, g]; }; }
  // Door windows (2026-11-18, R767 B: see-through): a glass pane in a leaf, and its rectangle across the shut doorway (door coords:
  // x across, y up), so a shut door lets sight through there (Doors.shotBoxes marks that piece glass: Pirates see through it,
  // as they do through wall glass; Glass.clearOf). The leaf's shut x is read from built.move(0).
  var glassMats = {};
  function glassMat() {
    var W = CONFIG.doors.looks.window, k = W.seeThrough ? 'see' : 'dark';
    if (glassMats[k]) return glassMats[k];
    var m = new THREE.MeshPhongMaterial({ color: W.glass, specular: W.glassShine, shininess: 60, side: THREE.DoubleSide });
    if (W.seeThrough) { m.transparent = true; m.opacity = W.opacity; m.depthWrite = false; }
    return (glassMats[k] = m);
  }
  function shutX(p, built) { var o = p.position.x; built.move(0); var x = p.position.x; p.position.x = o; return x; }
  function glassPoly(p, pts, built) {
    var m = new THREE.Mesh(new THREE.ShapeGeometry(tri(pts)), glassMat()); p.add(m);
    var xs = pts.map(function (q) { return q[0]; }), ys = pts.map(function (q) { return q[1]; }), sx = shutX(p, built);
    return { x0: sx + Math.min.apply(null, xs), x1: sx + Math.max.apply(null, xs), y0: Math.min.apply(null, ys), y1: Math.max.apply(null, ys) };
  }
  function glassPane(p, x, y, w, h) { var built = arguments[5]; return glassPoly(p, [[x - w / 2, y - h / 2], [x + w / 2, y - h / 2], [x + w / 2, y + h / 2], [x - w / 2, y + h / 2]], built); }
  var LOOKS = {
    split: function (g, w, h, depth, dir, panelMat, frameMat, dm, lit) {
      plainFrame(g, w, h, depth, frameMat, lit);
      return Object.assign(splitPanels(g, w, h, panelMat, frameMat, lit), { lightY: h + 0.08 }); // 2026-11-28: the lamp on the beam (was under it, in the doorway)
    },
    // Hex (2026-11-18, Laurent's second picture): a chunky frame on each face, a hexagonal outline with all four corners cut
    // (the floor between the bottom cuts stays flat), a darker rim round it, two halves in white with orange plates (mirrored
    // A / B designs), a handle slot on one and a small window on the other, the status lamp on the frame over the door
    hex: function (g, w, h, depth, dir, panelMat, frameMat, mc, lit, lk) {
      var X = CONFIG.doors.looks.hex, slot = 0.075, out = depth / 2 + 0.06, room = lk.room || { plus: 1, minus: 1 };
      var ct = Math.min(X.top, w * 0.25, h * 0.2), cb = Math.min(X.bottom, w * 0.15);
      var F = Math.max(0.16, Math.min(X.frame, Math.min(room.plus, room.minus) + 0.16)), Ht = Math.min(F * 0.8, (lk.ceil || 9) - h - 0.05);
      var hx = w / 2 + F, H = h + Math.max(0.12, Ht), ctO = ct + F * 0.6, cbO = cb + F * 0.55, e = Math.min(0.08, F * 0.4);
      function oct(hw, top, c1, c0) { return [[-hw + c0, 0], [hw - c0, 0], [hw, c0], [hw, top - c1], [hw - c1, top], [-hw + c1, top], [-hw, top - c1], [-hw, c0]]; }
      function uRing(I, O) { // the band between two octagons that both stand on the floor: one outline round it (no hole)
        return tri([I[0], I[7], I[6], I[5], I[4], I[3], I[2], I[1], O[1], O[2], O[3], O[4], O[5], O[6], O[7], O[0]]);
      }
      var I = oct(w / 2 - lip(), h - lip(), ct, cb), O = oct(hx, H, ctO, cbO), R = oct(hx + e, H + e, ctO + e * 0.4, cbO + e * 0.4);
      var frameM = mc(X.frameCol), rimM = mc(X.rim), whiteM = mc(X.panel), orangeM = mc(X.accent), slotM = mc(X.slot);
      [-1, 1].forEach(function (f) {
        var fr = lit(new THREE.Mesh(extrude(uRing(I, O), out - slot), frameM)); fr.position.z = f * (slot + (out - slot) / 2); g.add(fr);
        var rm = lit(new THREE.Mesh(extrude(uRing(O, R), out - 0.05 - slot), rimM)); rm.position.z = f * (slot + (out - 0.05 - slot) / 2); g.add(rm);
      });
      var ctp = ct * 0.7, cbp = cb * 0.6, th = 0.12, win = [];
      function plate(p, pts, mat, z, s) { var m = lit(new THREE.Mesh(extrude(tri(pts.map(function (q) { return [s * q[0], q[1]]; })), z), mat)); p.add(m); return m; }
      function box(p, mat, bw, bh, bd, x, y) { var m = lit(new THREE.Mesh(new THREE.BoxGeometry(bw, bh, bd), mat)); m.position.set(x, y, 0); p.add(m); return m; }
      function leaf(lw, lead) { // drawn with the outer edge at -x and the meeting edge at +x; s mirrors the right half
        var p = new THREE.Group(); g.add(p); var s = lead, x0 = -lw / 2, x1 = lw / 2, A = lead > 0;
        var wx = s * (x1 - 0.32), wy = 1.5, ww = 0.11, wh = 0.3;                                               // B's small window
        var base = tri([[x1, 0], [x1, h], [x0 + ctp, h], [x0, h - ctp], [x0, cbp], [x0 + cbp, 0]].map(function (q) { return [s * q[0], q[1]]; }));
        if (!A) base.holes.push(tri([[wx - ww / 2, wy - wh / 2], [wx + ww / 2, wy - wh / 2], [wx + ww / 2, wy + wh / 2], [wx - ww / 2, wy + wh / 2]]));
        p.add(lit(new THREE.Mesh(extrude(base, th), whiteM)));
        if (A) plate(p, [[x0 + 0.1, h * 0.38], [x0 + 0.1, h - ctp - 0.12], [x0 + ctp + 0.12, h - 0.22], [x1 - 0.14, h - 0.22], [x1 - 0.14, h * 0.55], [x1 - 0.34, h * 0.38]], orangeM, th + 0.03, s);
        else {
          plate(p, [[x0 + 0.1, cbp + 0.14], [x0 + 0.1, h * 0.42], [x1 - 0.3, h * 0.42], [x1 - 0.14, h * 0.42 - 0.16], [x1 - 0.14, 0.14], [x0 + cbp + 0.14, 0.14]], orangeM, th + 0.03, s);
          plate(p, [[x0 + 0.1, h * 0.66], [x0 + 0.1, h - ctp - 0.12], [x0 + ctp + 0.12, h - 0.14], [x1 * 0.3, h - 0.14]], orangeM, th + 0.03, s);
        }
        box(p, frameM, 0.05, h - 0.04, th + 0.02, s * (x1 - 0.025), h / 2);                                    // the meeting edge's lip
        if (A) box(p, slotM, 0.07, 0.3, th + 0.04, s * (x1 - 0.36), 1.25);                                     // handle slot
        else {
          var wf = tri([[wx - 0.09, wy - 0.2], [wx + 0.09, wy - 0.2], [wx + 0.09, wy + 0.2], [wx - 0.09, wy + 0.2]]);
          wf.holes.push(tri([[wx - ww / 2, wy - wh / 2], [wx + ww / 2, wy - wh / 2], [wx + ww / 2, wy + wh / 2], [wx - ww / 2, wy + wh / 2]]));
          p.add(lit(new THREE.Mesh(extrude(wf, th + 0.035), frameM)));                                        // the small window's frame...
          win.push({ p: p, x: wx, y: wy, w: ww, h: wh });                                                       // ...and its glass
          box(p, slotM, 0.12, 0.16, th + 0.04, s * (x1 - 0.32), 1.12);                                         // a dead indicator panel
        }
        return p;
      }
      var built = leaves(w, 0, leaf);
      built.windows = win.map(function (q) { return glassPane(q.p, q.x, q.y, q.w, q.h, built); });
      built.faceZ = out; built.lightY = h + (H - h) * 0.5; // the lamp on the frame over the door (2026-11-28: always; under it, it hung in the open doorway)
      return built;
    },
    // one heavy slab with ribs across it in a deep bolted frame, sliding sideways into the wall (dir 0: two halves parting)
    bunker: function (g, w, h, depth, dir, panelMat, frameMat, dm, lit) { // dm: the shared material per colour
      var B = CONFIG.doors.looks.bunker, fd = depth + 0.14, th = B.thick;
      plainFrame(g, w, h, fd, frameMat, lit, B.frame, B.frame);
      var boltMat = dm(B.bolt), slabMat = dm(B.panel), ribMat = dm(B.rib);
      [-1, 1].forEach(function (s) { [-1, 1].forEach(function (f) { for (var k = 0; k < 4; k++) { // bolts down the posts, both faces
        var b = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.07, 0.03), boltMat);
        b.position.set(s * (w / 2 + B.frame / 2), 0.35 + k * (h - 0.4) / 3, f * (fd / 2 + 0.015)); g.add(b);
      } }); });
      function leaf(lw, lead) { // lead: the side (-1 / 1) of its leading edge
        var p = new THREE.Group(); g.add(p);
        var slab = lit(new THREE.Mesh(new THREE.BoxGeometry(lw, h, th), slabMat)); slab.position.y = h / 2; p.add(slab);
        for (var r = 0; r < B.ribs; r++) {
          var rib = lit(new THREE.Mesh(new THREE.BoxGeometry(lw - 0.12, B.ribH, th + 2 * B.ribOut), ribMat));
          rib.position.y = 0.3 + r * (h - 0.6) / Math.max(1, B.ribs - 1); p.add(rib);
        }
        var edge = lit(new THREE.Mesh(new THREE.BoxGeometry(0.12, h - 0.06, th + 2 * B.ribOut + 0.02), frameMat)); // the heavy leading edge
        edge.position.set(lead * (lw / 2 - 0.05), h / 2, 0); p.add(edge);
        return p;
      }
      return Object.assign(leaves(w, dir, leaf), { faceZ: fd / 2, lightY: h + B.frame / 2 }); // 2026-11-28: the lamp on the beam
    },
    // Stacked (2026-11-28, R1886): for doors with no wall beside them long enough for one leaf or two halves. Each side has an
    // inner and an outer leaf (a quarter of the width each, in the split look's plain panels and stripe) on two layers a gap
    // apart; opening, the inner leaf slides half the width and the outer a quarter, so both end stacked just past the doorway
    stacked: function (g, w, h, depth, dir, panelMat, frameMat, dm, lit) {
      var S = CONFIG.doors.looks.stacked, lw = w / 4 + 0.03, panels = [], step = [];
      plainFrame(g, w, h, depth, frameMat, lit);
      [-1, 1].forEach(function (s) {
        [0, 1].forEach(function (outer) {
          var p = lit(new THREE.Mesh(new THREE.BoxGeometry(lw, h, S.thick), panelMat));
          p.position.set(s * (outer ? 3 * w / 8 : w / 8), h / 2, 0); g.add(p);
          var stripe = lit(new THREE.Mesh(new THREE.BoxGeometry(lw - 0.06, 0.12, S.thick + 0.02), frameMat));
          stripe.position.set(0, 0.4 - h / 2, 0); p.add(stripe);
          p.userData.layerZ = (outer ? 1 : -1) * S.gap / 2; p.position.z = p.userData.layerZ;
          panels.push(p); step.push({ p: p, x0: s * (outer ? 3 * w / 8 : w / 8), dx: s * (outer ? w / 4 : w / 2) });
        });
      });
      return { panels: panels, lightY: h + 0.08, stacked: true, move: function (o) { for (var i = 0; i < step.length; i++) step[i].p.position.x = step[i].x0 + o * step[i].dx; }, gap: centreGap(w) };
    },
    // Window (2026-11-18, Laurent's first picture): a rounded metal panel with a raised rim, a window in the top corner cut by a
    // diagonal (yellow trim, see-through glass, R767 B), two diagonal grooves, a ribbed triangle low down, a lever handle and small
    // red marks by the leading edge. One panel sliding into the wall, or (dir 0) two mirrored halves that part.
    window: function (g, w, h, depth, dir, panelMat, frameMat, mc, lit) {
      var W = CONFIG.doors.looks.window, th = W.thick;
      plainFrame(g, w, h, depth, frameMat, lit);
      var panM = mc(W.panel), rimM = mc(W.rim), trimM = mc(W.trim), grooveM = mc(W.groove), markM = mc(W.mark), win = [];
      function rrect(x0, y0, x1, y1, r) { var q = new THREE.Shape(); q.moveTo(x0 + r, y0); q.lineTo(x1 - r, y0); q.quadraticCurveTo(x1, y0, x1, y0 + r); q.lineTo(x1, y1 - r); q.quadraticCurveTo(x1, y1, x1 - r, y1); q.lineTo(x0 + r, y1); q.quadraticCurveTo(x0, y1, x0, y1 - r); q.lineTo(x0, y0 + r); q.quadraticCurveTo(x0, y0, x0 + r, y0); return q; }
      function ext(shape, d) { var ge = new THREE.ExtrudeGeometry(shape, { depth: d, bevelEnabled: false, curveSegments: 3 }); ge.translate(0, 0, -d / 2); return ge; }
      function bar(p, mat, ax, ay, bx, by, t, d) { var L = Math.hypot(bx - ax, by - ay), m = lit(new THREE.Mesh(new THREE.BoxGeometry(L, t, d), mat)); m.position.set((ax + bx) / 2, (ay + by) / 2, 0); m.rotation.z = Math.atan2(by - ay, bx - ax); p.add(m); }
      function clip(px, py, dx, dy, T) { // the piece of the line (p + k d) inside triangle T, or null
        var lo = -1e9, hi = 1e9;
        for (var i = 0; i < 3; i++) {
          var a = T[i], b = T[(i + 1) % 3], c = T[(i + 2) % 3], nx = -(b[1] - a[1]), ny = b[0] - a[0];
          if ((c[0] - a[0]) * nx + (c[1] - a[1]) * ny < 0) { nx = -nx; ny = -ny; } // inward normal
          var num = (a[0] - px) * nx + (a[1] - py) * ny, den = dx * nx + dy * ny;
          if (Math.abs(den) < 1e-9) { if (num > 0) return null; continue; }
          var k = num / den; if (den > 0) lo = Math.max(lo, k); else hi = Math.min(hi, k);
        }
        return lo < hi ? [px + lo * dx, py + lo * dy, px + hi * dx, py + hi * dy] : null;
      }
      function leaf(lw, lead) { // drawn with the handle at +x (as in the picture); s = lead mirrors it
        var p = new THREE.Group(); g.add(p); var s = lead, x0 = -lw / 2, x1 = lw / 2, r = Math.min(0.14, lw * 0.1);
        function M(pts) { return pts.map(function (q) { return [s * q[0], q[1]]; }); }
        var xl = x0 + 0.16, ww = lw * 0.44, yt = h - 0.24, wh = Math.min(0.62, h * 0.24);
        var wp = M([[xl, yt - wh], [xl + ww * 0.22, yt - wh], [xl + ww, yt - wh * 0.26], [xl + ww, yt], [xl, yt]]);
        if (s < 0) wp.reverse();
        var slab = rrect(x0, 0, x1, h, r); slab.holes.push(tri(wp)); p.add(lit(new THREE.Mesh(ext(slab, th), panM)));
        var ring = rrect(x0 + 0.03, 0.03, x1 - 0.03, h - 0.03, r * 0.8); ring.holes.push(rrect(x0 + 0.1, 0.1, x1 - 0.1, h - 0.1, r * 0.5));
        p.add(lit(new THREE.Mesh(ext(ring, th + 0.03), rimM)));                                                // raised rim
        for (var i = 0; i < wp.length; i++) bar(p, trimM, wp[i][0], wp[i][1], wp[(i + 1) % wp.length][0], wp[(i + 1) % wp.length][1], 0.045, th + 0.035); // window trim
        win.push({ p: p, pts: wp });
        var m = wh * 0.74 / (ww * 0.78), gy = yt - wh * 0.26 - 0.13, gx = xl + ww;                              // groove 1: under the window's diagonal
        var ex = Math.min(x1 - 0.1, gx + (h - 0.14 - gy) / m);                                                    // (stops under the rim at the top)
        bar(p, grooveM, s * ex, gy + m * (ex - gx), s * (x0 + 0.1), gy + m * (x0 + 0.1 - gx), 0.03, th + 0.012);
        var ay = h * 0.44, by = h * 0.1;                                                                         // groove 2: down to the handle side
        bar(p, grooveM, s * (x0 + 0.1), ay, s * (x1 - 0.1), by, 0.03, th + 0.012);
        var T = M([[x0 + 0.14, ay - 0.1], [x0 + 0.14, 0.14], [Math.min(x1 - 0.2, x0 + 0.14 + (ay - 0.24) * (x1 - x0 - 0.2) / (ay - by)), 0.14]]); // the ribbed triangle under it
        p.add(lit(new THREE.Mesh(extrude(tri(s < 0 ? T.slice().reverse() : T), th + 0.012), grooveM)));
        for (var k = -3.5; k < 3.5; k += 0.1) { var c = clip(k, 0, 0.7071 * s, 0.7071, T); if (c) bar(p, rimM, c[0], c[1], c[2], c[3], 0.025, th + 0.03); }
        [-1, 1].forEach(function (f) {                                                                         // lever handle, both faces
          var bp = lit(new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.15, 0.02), trimM)); bp.position.set(s * (x1 - 0.17), 1.05, f * (th / 2 + 0.01)); p.add(bp);
          var lv = lit(new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.03, 0.03), frameMat)); lv.position.set(s * (x1 - 0.22), 1.07, f * (th / 2 + 0.045)); p.add(lv);
        });
        [h - 0.32, 0.36].forEach(function (y) { var mk = new THREE.Mesh(new THREE.ShapeGeometry(tri([[0, 0.035], [-0.03, -0.02], [0.03, -0.02]])), markM); // red marks, both faces
          [-1, 1].forEach(function (f) { var q = mk.clone(); q.position.set(s * (x1 - 0.17), y, f * (th / 2 + 0.017)); if (f < 0) q.rotation.y = Math.PI; p.add(q); }); });
        return p;
      }
      var built = leaves(w, dir, leaf);
      built.windows = win.map(function (q) { return glassPoly(q.p, q.pts, built); });
      built.lightY = h + 0.08; // 2026-11-28: the lamp on the beam (was under it, in the doorway)
      return built;
    }
  };

  function build(scene, level, solids) {
    var C = CONFIG.doors, t = CONFIG.level.wallThickness;
    var walls = solids ? solids.filter(function (b) { return b.mat === 'wall' && !b.hole && !b.lip; }) : null; misfits = [];
    var LOOK = CONFIG.look && CONFIG.look.inGame, set = LOOK && CONFIG.look.textureSet;
    // Round 32: in the textured look, doors use the wall-panel metal in their own colours
    function dm(c) { return LOOK ? TextureVariants.material(set, 'wallPanel', c) : new THREE.MeshLambertMaterial({ color: c }); }
    var mats = {}; function mc(c) { return mats[c] || (mats[c] = dm(c)); } // one material per colour, shared by every door
    var frameMat = mc(P.doorFrame), panelMat = mc(P.doorPanel), exitMat = mc(0x7a5a30);
    function lit(mesh) { if (LOOK) { Textures.boxUV(mesh.geometry, 0, 0, 0); mesh.castShadow = mesh.receiveShadow = true; } return mesh; }
    list = []; seamIds = {}; airSpaces = {}; merged = { from: 0, to: 0 };
    (level.spaces || []).forEach(function (sp) { if (sp.kind === 'airlock') airSpaces[sp.id] = true; });

    level.doors.forEach(function (def) {
      if (def.seam) { seamIds[def.id] = true; return; } // an open stretch inside a shaped room (or an open doorway in a wall): nothing to build, always passable
      // 2026-11-19 (R804): base (m, below 0 between two sunk rooms, map-loader.js): the door stands on that floor and keeps its
      // top, so h here (its panels' height from the base) is the map height plus the drop
      var base = def.base || 0, w = def.w || C.width, h = (def.h || C.height) - base; // a door punched through a BluuPrints wall is smaller (2026-11-16)
      var g = new THREE.Group();
      g.position.set(def.x, base, def.z);
      if (def.axis === 'x') g.rotation.y = Math.PI / 2; // local x = lateral, local z = passage axis
      var depth = 2 * t + 0.1 + 2 * lip(); // 2026-11-26: + 2 lips, so the frame's faces stand clear of a wall rail 0.05 m out (the HUB's)
      // 2026-11-18 (Laurent): the door's look (CONFIG.doors.looks): its frame and panels, and move(o) that slides them (o 0..1)
      if (walls) { var R = 2 * w + 1; fitWalls = walls.filter(function (b) { return b.maxX > def.x - R && b.minX < def.x + R && b.maxZ > def.z - R && b.minZ < def.z + R; }); fitBase = base; fitTop = Math.min(h - 0.15, ceilOver(def, level) - base - 0.1); } // a panel taller than the room goes on into the ceiling
      var lk = lookOf(def, level, w); fitWalls = null;
      if (lk.fit === false) misfits.push({ id: def.id, look: lk.look, dir: lk.dir, tried: lk.tried, w: w, h: h, axis: def.axis, x: def.x, z: def.z, a: def.a, b: def.b });
      var built = LOOKS[lk.look](g, w, h, depth, lk.dir, def.exit || def.fake ? exitMat : panelMat, frameMat, mc, lit, lk);
      if (lk.off) built.panels.forEach(function (p) { p.position.z = lk.off + (p.userData.layerZ || 0); }); // 2026-11-28: off-centre in the wall that goes on
      var panels = built.panels, faceZ = built.faceZ || depth / 2, lightY = built.lightY || h - 0.12;
      // Status lights on both faces
      var lightMat = new THREE.MeshBasicMaterial({ color: def.exit ? P.statusMoving : P.statusClosed });
      [-1, 1].forEach(function (s) {
        var l = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.08, 0.04), lightMat);
        l.position.set(0, lightY, s * (faceZ + 0.02)); g.add(l);
      });
      // 2026-11-22 marks style B: the keycard panel on the wall beside the door (CONFIG.doors.marks.panel)
      var style = marksStyle(def), panel = null;
      if ((style === 'B' || style === 'AB') && !def.exit && !def.elevator) panel = buildPanel(g, def, level, w, lk, t, mc, lit);
      // D4 (R360): the airlock door shows the extraction state on both faces: a small screen with the countdown or EXTRACT NOW
      var exitScr = null;
      if (def.exit) {
        var cv = document.createElement('canvas'); cv.width = 256; cv.height = 64;
        var tex = new THREE.CanvasTexture(cv), scrMat = new THREE.MeshBasicMaterial({ map: tex, transparent: true });
        var scr = new THREE.Group();
        [-1, 1].forEach(function (s) {
          var m = new THREE.Mesh(new THREE.PlaneGeometry(1.1, 0.275), scrMat);
          m.position.set(0, h - 0.42, s * (depth / 2 + 0.03)); if (s > 0) m.rotation.y = 0; else m.rotation.y = Math.PI; scr.add(m);
        });
        scr.visible = false; g.add(scr);
        exitScr = { group: scr, cv: cv, tex: tex, text: '' };
      }
      // Lock holograms on both faces, shown only while the door is shut by its type (R203): a red padlock with the
      // key level (Locked), an orange broken-circuit mark (Disabled), or both side by side (Blocked). Set per run in reset().
      var holo = new THREE.Group(), faces = [];
      [-1, 1].forEach(function (s) {
        var f = new THREE.Group(); f.position.set(0, 1.55, s * (faceZ + 0.14)); if (s < 0) f.rotation.y = Math.PI; holo.add(f);
        var lock = lockHologram(), circ = circuitHologram(); f.add(lock); f.add(circ);
        faces.push({ lock: lock, circuit: circ });
      });
      holo.visible = false; g.add(holo);
      scene.add(g);

      var half = w / 2, th = t + 0.05;
      // 2026-11-28 (Laurent: you could jump through doors over the top): the wall above a doorway (its lintel) stops shots, not
      // movement, so a shut door's box now runs up to the wall's top (the higher ceiling of its two rooms), not just the panels' top;
      // with feet above 2.6 m (a ledge grab from a crate beside it) you used to walk over the door through the wall
      var ctop = Math.max(base + h, wallTopOver(def, level));
      var collider = def.axis === 'x'
        ? { minX: def.x - th, maxX: def.x + th, minZ: def.z - half, maxZ: def.z + half, top: ctop, noGrab: true, active: true }
        : { minX: def.x - half, maxX: def.x + half, minZ: def.z - th, maxZ: def.z + th, top: ctop, noGrab: true, active: true };

      list.push({ def: def, w: w, h: h, base: base, look: lk.look, move: built.move, gap: built.gap || centreGap(w), windows: built.windows || null, state: withMap(DoorRules.create(def)), group: g, panels: panels, lightMat: lightMat, collider: collider, lastPanel: -1, holo: holo, faces: faces, exitScr: exitScr, marks: style, panel: panel, phase: phaseOf(def.id) });
      if (mergeOn()) foldDoor(list[list.length - 1]);
    });
    return list;
  }
  // R794 D (2026-11-19): fewer draw calls a door (about 10 before): the fixed parts (frame, status lights) and each sliding
  // panel merged per material (batch.js StaticBatch.fold). Holograms and the airlock screen stay apart (shown and hidden).
  function foldDoor(d) {
    if (d.folded) return;
    var keep = d.panels.concat(d.exitScr ? [d.holo, d.exitScr.group] : [d.holo]); if (d.panel) keep.push(d.panel.live); // the panel's LED, screen and sparks change
    var mf = StaticBatch.fold(d.group, keep);
    merged.from += mf.from; merged.to += mf.to;
    d.panels.forEach(function (p) { var mp = StaticBatch.fold(p); merged.from += mp.from; merged.to += mp.to; });
    d.folded = true;
  }

  // Shared materials so all holograms flicker together: red (padlock) and orange (broken circuit)
  var holoMat = new THREE.MeshBasicMaterial({ color: 0xff1a1a, transparent: true, opacity: 0.85, depthWrite: false, side: THREE.DoubleSide });
  var circMat = new THREE.MeshBasicMaterial({ color: CONFIG.doors.disabledColour, transparent: true, opacity: 0.85, depthWrite: false, side: THREE.DoubleSide });
  var levelMats = {}; // per key level: the padlock body with the level number cut out of it
  function levelMat(level) {
    if (levelMats[level]) return levelMats[level];
    var cv = document.createElement('canvas'); cv.width = 64; cv.height = 50;
    var c = cv.getContext('2d'); c.fillStyle = '#ffffff'; c.fillRect(0, 0, 64, 50);
    c.globalCompositeOperation = 'destination-out'; c.font = 'bold 40px monospace'; c.textAlign = 'center'; c.textBaseline = 'middle';
    c.fillText(String(level), 32, 27);
    var tex = new THREE.CanvasTexture(cv);
    return (levelMats[level] = new THREE.MeshBasicMaterial({ map: tex, color: 0xff1a1a, transparent: true, opacity: 0.85, depthWrite: false, side: THREE.DoubleSide }));
  }
  // 2026-11-26 load time: the hologram shapes are the same on every door, so every door's holograms share one geometry per shape
  // (they were 42 new geometries a door, 31,000 on Asclepius); nothing changes them, only their meshes move and show
  var holoGeos = {};
  function hgeo(kind, a, b, c) {
    var k = kind + '|' + a + '|' + b + '|' + c;
    return holoGeos[k] || (holoGeos[k] = kind === 'box' ? new THREE.BoxGeometry(a, b, c) : kind === 'plane' ? new THREE.PlaneGeometry(a, b) : new THREE.TorusGeometry(0.14, 0.035, 6, 14, Math.PI));
  }
  function frame(f, mat) { // square frame round a mark
    [[0, 0.36, 0.78, 0.025], [0, -0.36, 0.78, 0.025], [-0.39, 0, 0.025, 0.72], [0.39, 0, 0.025, 0.72]].forEach(function (b) {
      var m = new THREE.Mesh(hgeo('box', b[2], b[3], 0.01), mat); m.position.set(b[0], b[1], 0); f.add(m);
    });
  }
  function lockHologram() {
    var f = new THREE.Group();
    var body = new THREE.Mesh(hgeo('plane', 0.46, 0.36), holoMat); body.position.y = -0.08; body.name = 'body'; f.add(body);
    var shackle = new THREE.Mesh(hgeo('shackle'), holoMat); shackle.position.y = 0.1; f.add(shackle);
    frame(f, holoMat);
    return f;
  }
  // A circuit line broken in the middle: a wire from each side ending in a node, a jagged spark across the gap
  function circuitHologram() {
    var f = new THREE.Group();
    function bar(x, y, w, h, rz) { var m = new THREE.Mesh(hgeo('box', w, h, 0.01), circMat); m.position.set(x, y, 0); m.rotation.z = rz || 0; f.add(m); }
    bar(-0.22, 0.0, 0.26, 0.035); bar(-0.35, 0.09, 0.035, 0.2); bar(-0.27, 0.19, 0.18, 0.035); // left wire, down and in
    bar(0.22, 0.0, 0.26, 0.035); bar(0.35, -0.09, 0.035, 0.2); bar(0.27, -0.19, 0.18, 0.035);   // right wire
    bar(-0.08, 0, 0.06, 0.09); bar(0.08, 0, 0.06, 0.09);                                       // the two broken ends
    bar(-0.02, 0.07, 0.13, 0.025, 1.1); bar(0.02, -0.07, 0.13, 0.025, 1.1); bar(0, 0, 0.1, 0.025, -0.6); // spark across the gap
    frame(f, circMat);
    return f;
  }

  // types: [{ id, type }] (Round 53) or [ids] (old: every listed door is Disabled, as the old torch-only lock)
  function reset(types) {
    var byId = {};
    (types || []).forEach(function (t) { if (typeof t === 'string') byId[t] = { type: 'disabled' }; else byId[t.id] = t; });
    list.forEach(function (d) {
      var t = byId[d.def.id];
      d.state = withMap(DoorRules.create(d.def, t ? t.type : null, t ? t.level || CONFIG.doors.lockLevel : 0, t ? t.unique : null)); d.lastPanel = -1;
      marks(d);
      apply(d);
    });
  }
  // The lock holograms that match the door's type (shown while it is shut by it, apply())
  function marks(d) {
    var ty = d.state.type, both = ty === 'blocked';
    d.faces.forEach(function (f) {
      f.lock.visible = ty === 'locked' || both; f.circuit.visible = ty === 'disabled' || both;
      f.lock.position.x = both ? -0.42 : 0; f.circuit.position.x = both ? 0.42 : 0;
      if (f.lock.visible) f.lock.getObjectByName('body').material = d.state.unique ? holoMat : levelMat(d.state.level);
    });
  }
  // 2026-11-20 (Laurent): can the player's Torch Disable this door now (closed, ordinary, powered; not the elevator's; airlocks
  // only if CONFIG.doors.disable.airlocks). disable(d): it is Disabled and shows the broken-circuit mark.
  function canDisable(d) {
    return !d.def.elevator && powered(d) && (CONFIG.doors.disable.airlocks || !isAirlock(d)) && DoorRules.canDisable(d.state);
  }
  function disable(d) {
    if (!canDisable(d)) return false;
    DoorRules.disable(d.state); marks(d); apply(d);
    return true;
  }

  function apply(d) {
    var C = CONFIG.doors, w = d.w;
    var o = DoorRules.panelOpen(d.state, C);
    if (o !== d.lastPanel) {
      d.move(o);
      d.lastPanel = o;
    }
    d.collider.active = !DoorRules.isPassable(d.state, C);
    // 2026-11-20 Airlock Sets (R905, R907): the set you came in by is red (sealed), the open set yellow; only the airlock where
    // extraction was called flashes red for the countdown and turns green (game.js sets LEVEL.airRoles / LEVEL.airCalled)
    var lm = d.def.exit ? (typeof AirlockRules === 'undefined' ? (exitMode === 'idle' || !exitMode ? 'open' : exitMode) : AirlockRules.lightOf(d.def, typeof LEVEL !== 'undefined' && LEVEL.airRoles || null, exitMode, typeof LEVEL !== 'undefined' && LEVEL.airCalled || null)) : null;
    var col = d.def.exit ? (lm === 'green' ? P.statusOpen : lm === 'countdown' ? (Math.floor(holoT * 3) % 2 ? P.statusClosed : 0x4a1410) : lm === 'sealed' ? P.statusClosed : P.statusMoving)
      : d.state.state === 'open' ? P.statusOpen
      : d.state.state === 'closed' ? P.statusClosed : P.statusMoving;
    var live = PowerRules.doorPowered(pw(d.def.x), d.def, bOut());
    if ((d.marks === 'A' || d.marks === 'AB') && !d.def.exit && live && d.state.locked && d.state.state === 'closed') col = lampA(d);
    d.lightMat.color.setHex(live ? col : CONFIG.doors.unpoweredColour); // no power: status lights dark (CLAUDE)
    if (d.exitScr) showExit(d.exitScr, live, lm);
    d.holo.visible = d.marks === 'holo' && d.state.locked && live; // the lock holograms go out with the power (CLAUDE)
    if (d.panel) showPanel(d, live);
  }

  // ---- 2026-11-22: quieter door state marks (CONFIG.doors.marks): A the status lamp, B the keycard panel ----
  var urlMarks = (function () { try { var q = /[?&]doorMarks=([^&]+)/.exec(location.search); return q ? decodeURIComponent(q[1]) : null; } catch (e) { return null; } })();
  function marksStyle(def) {
    var s = def.marks || urlMarks || (CONFIG.doors.marks && CONFIG.doors.marks.style) || 'holo';
    return s === 'A' || s === 'B' || s === 'AB' ? s : 'holo';
  }
  function phaseOf(id) { var hs = 0; id = String(id || ''); for (var i = 0; i < id.length; i++) hs = (hs * 31 + id.charCodeAt(i)) % 100003; return (hs % 1000) / 1000; }
  // A: the lamp colour of a shut Locked, Disabled or Blocked door at holoT (each door on its own phase)
  function lampA(d) {
    var L = CONFIG.doors.marks.lamp, s = d.state, red = P.statusClosed, orange = CONFIG.doors.disabledColour;
    var dis = s.type === 'disabled', locked = s.type === 'locked' || s.type === 'blocked';
    if (d.marks === 'AB') { // R1245: orange when Disabled or Blocked; Locked: one dip a period (R1246: no key levels)
      if (dis || s.type === 'blocked') return orange;
      var q = (holoT + d.phase * L.period) % L.period;
      return q < L.blink ? L.dead : red;
    }
    if (dis) { // dead lamp, an orange stutter now and then
      var u = (holoT + d.phase * L.stutterPeriod) % L.stutterPeriod;
      return u < L.stutterLen && stutterOn(u, L) ? orange : L.dead;
    }
    var p = (holoT + d.phase * L.period) % L.period;
    if (locked) {
      if (s.unique) { if (p < L.uniqueOff) return L.dead; }
      else if (p < 2 * L.blink * (s.level || 1) && Math.floor(p / L.blink) % 2 === 0) return L.dead;
    }
    if (s.type === 'blocked') { var b = p - L.period / 2; if (b >= 0 && b < L.stutterLen && stutterOn(b, L)) return orange; }
    return red;
  }
  function stutterOn(u, L) { var k = Math.floor(u * L.stutterHz); return ((k * 7 + 3) % 5) < 3; } // an uneven on / off flicker
  // B: the keycard panel. Body and bezel are fixed (folded with the frame); `live` holds the LED, screen and sparks
  function buildPanel(g, def, level, w, lk, t, mc, lit) {
    var K = CONFIG.doors.marks.panel, X = CONFIG.doors.looks || {};
    var frameOut = lk.look === 'hex' ? (X.hex ? X.hex.frame : 0.38) + 0.08 : lk.look === 'bunker' ? (X.bunker ? X.bunker.frame : 0.3) : 0.16;
    var room = roomBeside(def, level, w), side = room.plus >= room.minus ? 1 : -1;
    var x = side * (w / 2 + frameOut + K.gap + K.w / 2), live = new THREE.Group(), faces = [];
    var cv = document.createElement('canvas'); cv.width = 64; cv.height = 40;
    var tex = new THREE.CanvasTexture(cv), scrMat = new THREE.MeshBasicMaterial({ map: tex });
    var ledMat = new THREE.MeshBasicMaterial({ color: K.ledOk }), sparkMat = new THREE.MeshBasicMaterial({ color: K.spark });
    [-1, 1].forEach(function (f) {
      var z = f * (t + K.d / 2 + 0.005), zf = f * (t + K.d + 0.006);
      var body = lit(new THREE.Mesh(new THREE.BoxGeometry(K.w, K.h, K.d), mc(K.body))); body.position.set(x, K.y, z); g.add(body);
      var bez = new THREE.Mesh(new THREE.BoxGeometry(K.w * 0.8, K.h * 0.36, 0.006), mc(K.bezel)); bez.position.set(x, K.y + K.h * 0.2, zf - f * 0.002); g.add(bez);
      var slot = new THREE.Mesh(new THREE.BoxGeometry(K.w * 0.62, 0.008, 0.006), mc(K.slot)); slot.position.set(x, K.y - K.h * 0.12, zf - f * 0.002); g.add(slot);
      var scr = new THREE.Mesh(new THREE.PlaneGeometry(K.w * 0.68, K.h * 0.27), scrMat); scr.position.set(x, K.y + K.h * 0.2, zf + f * 0.002); if (f < 0) scr.rotation.y = Math.PI; live.add(scr);
      var led = new THREE.Mesh(new THREE.BoxGeometry(0.014, 0.014, 0.008), ledMat); led.position.set(x + K.w * 0.3, K.y - K.h * 0.33, zf); live.add(led);
      var sp = new THREE.Group(); sp.position.set(x - K.w * 0.22, K.y + K.h * 0.3, zf + f * 0.01);
      [0.5, 1.6, 2.6, 3.9].forEach(function (a, i) { var m = new THREE.Mesh(new THREE.BoxGeometry(0.035 + i * 0.008, 0.003, 0.003), sparkMat); m.rotation.z = a; m.position.set(Math.cos(a) * 0.02, Math.sin(a) * 0.02, 0); sp.add(m); });
      sp.visible = false; live.add(sp); faces.push(sp);
    });
    g.add(live);
    return { live: live, cv: cv, tex: tex, ledMat: ledMat, sparks: faces, shown: '', nextSpark: 0, sparkEnd: -1, x: x }; // x: along the door, from its centre (Doors.target)
  }
  function showPanel(d, live) {
    var K = CONFIG.doors.marks.panel, pn = d.panel, s = d.state, ty = s.locked ? s.type : null;
    var cracked = ty === 'disabled' || ty === 'blocked', keyed = ty === 'locked' || ty === 'blocked';
    var key = !live ? 'off' : (ty || 'ok') + (d.marks === 'AB' ? '' : ':' + (s.unique ? 'u' : s.level || 1));
    pn.ledMat.color.setHex(!live ? K.ledDead : keyed ? K.ledLocked : cracked ? K.ledDead : K.ledOk);
    if (key !== pn.shown) { pn.shown = key; drawScreen(pn, live, ty, s, d.marks === 'AB'); }
    // sparks: a short burst at a random time every sparkEvery s, on a cracked panel with power
    var on = false;
    if (live && cracked) {
      if (holoT >= pn.nextSpark) { pn.sparkEnd = holoT + K.sparkLen; pn.nextSpark = holoT + K.sparkEvery[0] + Math.random() * (K.sparkEvery[1] - K.sparkEvery[0]); }
      on = holoT < pn.sparkEnd && Math.floor(holoT * 40) % 2 === 0;
    }
    for (var i = 0, sk = pn.sparks; i < sk.length; i++) { sk[i].visible = on; if (on) sk[i].rotation.z = holoT * 37 % 6.28; }
  }
  function drawScreen(pn, live, ty, s, noLevel) {
    var c = pn.cv.getContext('2d'), W = 64, H = 40;
    c.fillStyle = '#030404'; c.fillRect(0, 0, W, H);
    if (live) {
      if (!ty) { c.fillStyle = '#0a1c12'; c.fillRect(0, 0, W, H); c.fillStyle = '#1f5a36'; c.fillRect(10, 18, 18, 3); } // standby
      if (ty === 'locked' || ty === 'blocked') {
        c.fillStyle = ty === 'blocked' ? '#6a1a12' : '#b0301f';
        if (noLevel) c.fillRect(20, 17, 24, 6); // R1246: no key levels, a short red bar
        else if (s.unique) { c.beginPath(); c.moveTo(32, 9); c.lineTo(42, 20); c.lineTo(32, 31); c.lineTo(22, 20); c.closePath(); c.fill(); }
        else { c.font = 'bold 26px monospace'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(String(s.level || 1), 32, 22); }
      }
    }
    if (ty === 'disabled' || ty === 'blocked') { // cracked glass: lines out from a hit near the top left
      c.strokeStyle = 'rgba(150,155,150,0.75)'; c.lineWidth = 1;
      [[0, 4], [24, 0], [40, 14], [30, 40], [6, 40], [64, 30]].forEach(function (e) { c.beginPath(); c.moveTo(16, 12); c.lineTo((16 + e[0]) / 2 + 3, (12 + e[1]) / 2 - 2); c.lineTo(e[0], e[1]); c.stroke(); });
      c.beginPath(); c.arc(16, 12, 4, 0, 6.28); c.stroke();
    }
    pn.tex.needsUpdate = true;
  }

  // D4: 'idle' | 'countdown' | 'green' and the seconds left, set by the game each frame (null/idle: the plain door)
  var exitMode = 'idle', exitLeft = 0;
  function setExit(mode, left) { exitMode = mode || 'idle'; exitLeft = left || 0; }
  function showExit(sc, live, lm) {
    var txt = !live || (lm !== 'countdown' && lm !== 'green') ? '' : lm === 'green' ? 'EXTRACT NOW  ' + Math.ceil(exitLeft) : 'EXTRACTION  ' + Math.ceil(exitLeft);
    sc.group.visible = txt !== '';
    if (txt === sc.text) return;
    sc.text = txt;
    var c = sc.cv.getContext('2d'); c.clearRect(0, 0, 256, 64);
    if (!txt) return;
    var col = lm === 'green' ? '#2ecc71' : '#e0503a';
    c.fillStyle = 'rgba(8,8,8,0.85)'; c.fillRect(0, 0, 256, 64);
    c.strokeStyle = col; c.lineWidth = 3; c.strokeRect(2, 2, 252, 60);
    c.fillStyle = col; c.font = 'bold 30px monospace'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(txt, 128, 34);
    sc.tex.needsUpdate = true;
  }

  // Which side of the door the player is on: 'a', 'b' or null (elsewhere)
  function sideOf(d, spaceId) {
    if (spaceId === d.def.a) return 'a';
    if (d.def.b && spaceId === d.def.b) return 'b';
    return null;
  }

  // Is the player standing in the doorway?
  function blockedBy(d, px, pz, r) {
    var def = d.def, half = d.w / 2;
    var along = def.axis === 'x' ? Math.abs(px - def.x) : Math.abs(pz - def.z);
    var lat = def.axis === 'x' ? Math.abs(pz - def.z) : Math.abs(px - def.x);
    return along < 0.45 + r && lat < half + r;
  }

  // others: extra bodies [{x, z, r}] (Astropods) that also keep a door from closing
  var holoT = 0, power = true, powerFn = null; // powerFn (F2, v1.67): fn(x) -> is the floor at x powered; null = power for all
  function pw(x) { return powerFn ? powerFn(x) : power; }
  function setPower(v, fn) { power = !!v; if (fn !== undefined) powerFn = fn; list.forEach(apply); }
  function bOut() { return typeof Power !== 'undefined' && !!Power.out && Power.out(); } // 2026-11-30 (R2043): a blackout kills the airlocks too
  function powered(d) { return PowerRules.doorPowered(pw(d.def.x), d.def, bOut()); }
  function update(dt, player, spaceId, onEvent, others) {
    holoT += dt;
    var op = CONFIG.doors.hologramOpacity * (0.8 + 0.2 * Math.sin(holoT * 7) * Math.sin(holoT * 2.3));
    holoMat.opacity = circMat.opacity = op;
    for (var lv in levelMats) levelMats[lv].opacity = op;
    // 2026-11-24 performance part 5: a plain loop and one ctx; the doorway test (the player and every body in others) is made
    // only for an open or closing door, the only states DoorRules.step reads ctx.blocked in (Asclepius: 750 doors, most shut).
    // Doors.stepCheck compares it with the loop before on copies of the doors' states.
    var L = list, C = CONFIG.doors, pr = CONFIG.player.radius;
    if (C.fastUpdate === false) { updateOld(dt, player, spaceId, onEvent, others); return; }
    for (var n = 0, len = L.length; n < len; n++) {
      var d = L[n];
      if (!PowerRules.doorPowered(pw(d.def.x), d.def, bOut()) && !d.state.force) { apply(d); continue; } // brief v0.57, R242: no power, the door stays exactly as it is (F4, R632: an elevator arriving after a power cut still opens: state.force)
      var ev = DoorRules.step(d.state, dt, stepCtx(d, player, spaceId, others, C, pr));
      for (var k = 0; k < ev.length; k++) onEvent(d, ev[k]);
      apply(d);
    }
  }
  function updateOld(dt, player, spaceId, onEvent, others) { // the loop before part 5 (CONFIG.doors.fastUpdate false, to compare)
    list.forEach(function (d) {
      if (!PowerRules.doorPowered(pw(d.def.x), d.def, bOut()) && !d.state.force) { apply(d); return; }
      var ctx = { cfg: CONFIG.doors, blocked: isBlocked(d, player, others, CONFIG.player.radius), playerSide: sideOf(d, spaceId) };
      var ev = DoorRules.step(d.state, dt, ctx);
      ev.forEach(function (e) { onEvent(d, e); });
      apply(d);
    });
  }
  var oneCtx = { cfg: null, blocked: false, playerSide: null };
  function isBlocked(d, player, others, pr) {
    var blocked = blockedBy(d, player.x, player.z, pr);
    if (!blocked && others) for (var i = 0; i < others.length; i++) if (blockedBy(d, others[i].x, others[i].z, others[i].r)) { blocked = true; break; }
    return blocked;
  }
  function stepCtx(d, player, spaceId, others, C, pr) {
    var st = d.state.state;
    oneCtx.cfg = C; oneCtx.playerSide = sideOf(d, spaceId);
    oneCtx.blocked = (st === 'open' || st === 'closing') && !d.state.exit ? isBlocked(d, player, others, pr) : false;
    return oneCtx;
  }
  // debug (part 5): each door's step on two copies of its state, with the ctx the loop before built (doorway always tested) and
  // with stepCtx; -> { doors, differ } (states or events that differ; should be 0). Changes nothing.
  function stepCheck(dt, player, spaceId, others) {
    var bad = 0, n = 0, C = CONFIG.doors, pr = CONFIG.player.radius;
    list.forEach(function (d) {
      if (!PowerRules.doorPowered(pw(d.def.x), d.def, bOut()) && !d.state.force) return;
      n++;
      var a = Object.assign({}, d.state), b = Object.assign({}, d.state);
      var ea = DoorRules.step(a, dt, { cfg: C, blocked: isBlocked(d, player, others, pr), playerSide: sideOf(d, spaceId) });
      var eb = DoorRules.step(b, dt, stepCtx(d, player, spaceId, others, C, pr));
      if (ea.join() !== eb.join() || JSON.stringify(a) !== JSON.stringify(b)) bad++;
    });
    return { doors: n, differ: bad };
  }

  // 2026-11-17: an airlock door (the exit, or a door into an airlock space): the Crowbar never pries it (Laurent)
  function isAirlock(d) { return !!(d.def.exit || d.def.fake || airSpaces[d.def.a] || (d.def.b && airSpaces[d.def.b])); }
  function canPry(d) { return !d.def.elevator && !powered(d) && DoorRules.canPry(d.state, CONFIG.doors, isAirlock(d)); } // F4: elevator doors are never pried

  function colliders() { return list.map(function (d) { return d.collider; }); }

  // Closed (or not yet passable) doors stop bullets
  // drawing (2026-11-19): for what is drawn only (game.js viewInfo, the Astropod drawing cull), a door whose panels have started
  // to move counts as open, like the room culling's walk (game.js doorStateFor); shots and senses still stop at it until passable
  // 2026-11-24 performance: built again only when a door's state changes what it gives (shut / moving / open, live or not); sight
  // tests ask for it many times a frame (3,875 boxes on Asclepius). The same array comes back until then: never change it.
  var shotCache = [{ sig: null, out: null }, { sig: null, out: null }];
  function shotBoxes(drawing) {
    var c = shotCache[drawing ? 1 : 0], n = list.length, same = !!c.sig && c.sig.length === n && c.list === list && c.first === list[0];
    c.list = list; c.first = list[0];
    if (!same) c.sig = new Uint8Array(n);
    for (var i = 0; i < n; i++) {
      var d = list[i], s = (d.collider.active ? 1 : 0) | (d.lastPanel === 0 ? 2 : 0) | (d.lastPanel > 0 ? 4 : 0) | (d.state.state === 'closed' ? 8 : 0)
        | (d.lastPanel > 0 ? Math.min(15, Math.round(d.lastPanel * 15)) << 4 : 0); // 2026-11-29: the pried gap's width, in 15 steps
      if (c.sig[i] !== s) { c.sig[i] = s; same = false; }
    }
    if (!same || !c.out) c.out = buildShotBoxes(drawing);
    return c.out;
  }
  function buildShotBoxes(drawing) {
    var out = [];
    list.forEach(function (d) {
      if (!d.collider.active) return;
      if (drawing && (d.state.state !== 'closed' || d.lastPanel > 0)) return;
      var c = d.collider;
      var b0 = d.base || 0; // R804: from the door's base (the sunk floor between two sunk rooms)
      // 2026-11-29 (Laurent): panels part way open (a pry stopped half way, or a door still opening): shots and sight go through the
      // gap between them; the door is two boxes, one each side of it (the wall above stays the wall's)
      if (d.lastPanel > 0 && CONFIG.doors.shootThroughGap !== false) {
        var gp = d.gap(d.lastPanel), ax0 = d.def.axis === 'x', pieces = [[-d.w / 2, gp[0]], [gp[1], d.w / 2]];
        pieces.forEach(function (pc) {
          if (pc[1] - pc[0] < 1e-3) return;
          var b = ax0 ? { minX: c.minX, maxX: c.maxX, minZ: d.def.z - pc[1], maxZ: d.def.z - pc[0] } : { minX: d.def.x + pc[0], maxX: d.def.x + pc[1], minZ: c.minZ, maxZ: c.maxZ };
          b.minY = b0; b.maxY = b0 + d.h; b.mat = 'door'; out.push(b);
        });
        return;
      }
      if (!d.windows || !d.windows.length || d.lastPanel !== 0) { out.push({ minX: c.minX, maxX: c.maxX, minY: b0, maxY: b0 + d.h, minZ: c.minZ, maxZ: c.maxZ, mat: 'door' }); return; }
      // 2026-11-18 (R767 B): a shut door with windows is cut into a grid round them; the window pieces are glass (sight passes)
      var xs = [-d.w / 2, d.w / 2], ys = [0, d.h];
      d.windows.forEach(function (q) { xs.push(q.x0, q.x1); ys.push(q.y0, q.y1); });
      xs.sort(function (a, b) { return a - b; }); ys.sort(function (a, b) { return a - b; });
      var ax = d.def.axis === 'x';
      for (var i = 0; i + 1 < xs.length; i++) for (var j = 0; j + 1 < ys.length; j++) {
        var x0 = xs[i], x1 = xs[i + 1], y0 = ys[j], y1 = ys[j + 1]; if (x1 - x0 < 1e-4 || y1 - y0 < 1e-4) continue;
        var mx = (x0 + x1) / 2, my = (y0 + y1) / 2, gl = d.windows.some(function (q) { return mx > q.x0 && mx < q.x1 && my > q.y0 && my < q.y1; });
        var b = ax ? { minX: c.minX, maxX: c.maxX, minZ: d.def.z - x1, maxZ: d.def.z - x0 } : { minX: d.def.x + x0, maxX: d.def.x + x1, minZ: c.minZ, maxZ: c.maxZ }; // axis 'x': local x runs along -z
        b.minY = b0 + y0; b.maxY = b0 + y1; b.mat = 'door'; if (gl) b.glass = true; out.push(b);
      }
    });
    return out;
  }
  function passable(id) {
    if (seamIds[id]) return true;
    for (var i = 0; i < list.length; i++) if (list[i].def.id === id) return DoorRules.isPassable(list[i].state, CONFIG.doors);
    return false;
  }

  // The door the player is looking at and close enough to use
  // swimEye (2026-11-29 diving, R2009): your eye height while swimming or diving; then only a door whose height your eyes are at is in
  // reach (a W room door 7 m under the surface is not worked from the surface). On foot it is left out and height is not checked.
  // 2026-12-02 (Laurent: "Door interact to open/close work both directly on the door, and on the door panel"): a door is in reach
  // where you aim at it: anywhere across its width or at its keycard panel beside it (marks style B), within doorReach of that
  // spot; before, only within doorReach of the door's centre. The old centre test still counts. d.reachDist: m to the spot used.
  function reachSpots(d, px, pz, fx, fz) { // the points of the door you may work it from: [{ x, z, dist, aimed }]
    var ax = d.def.axis === 'x', lx = ax ? 0 : 1, lz = ax ? -1 : 0, R = CONFIG.player.doorReach || CONFIG.player.interactRange;
    var rx = px - d.def.x, rz = pz - d.def.z, s0 = rx * lx + rz * lz, out = [];
    function spot(s, aimed, centre) { var x = d.def.x + lx * s, z = d.def.z + lz * s; out.push({ x: x, z: z, dist: Math.hypot(x - px, z - pz), aimed: aimed, centre: centre }); }
    spot(0, false, true); // the centre, as before
    // the aimed spot on the door's line (its plane, flat): across the doorway or on the panel
    var nx = -lz, nz = lx, den = fx * nx + fz * nz, num = -(rx * nx + rz * nz);
    if (Math.abs(den) > 1e-3) {
      var tt = num / den, s = s0 + tt * (fx * lx + fz * lz), P = CONFIG.doors.marks && CONFIG.doors.marks.panel, M = CONFIG.doors.reachMargin || 0.15;
      if (tt > 0 && (Math.abs(s) <= d.w / 2 + M || (d.panel && P && Math.abs(s - d.panel.x) <= P.w / 2 + M))) spot(s, true);
    }
    // standing right at its edge or panel, not quite aimed: the nearest point across the doorway
    spot(Math.max(-d.w / 2, Math.min(d.w / 2, s0)), false);
    if (d.panel) spot(d.panel.x, false);
    return out.filter(function (p) { return p.dist <= R; });
  }
  function target(px, pz, yaw, swimEye) {
    var fx = -Math.sin(yaw), fz = -Math.cos(yaw), best = null, bestD = 1e9, SD = CONFIG.swim && CONFIG.swim.dive;
    list.forEach(function (d) {
      if (d.def.elevator || d.def.fake) return; // F4: the elevator's doors are worked by its buttons (Elevator.target), never by hand; 2026-11-23: a fake airlock door is never used
      if (typeof swimEye === 'number' && SD && typeof SwimRules !== 'undefined') { var y0 = d.def.base || 0; if (!SwimRules.doorInReach(swimEye, y0, (d.def.h || CONFIG.doors.height) - y0, SD)) return; }
      reachSpots(d, px, pz, fx, fz).forEach(function (p) {
        var dx = p.x - px, dz = p.z - pz;
        var dot = p.dist > 1e-3 ? (dx * fx + dz * fz) / p.dist : 1;
        if (!p.aimed && dot < 0.55 && !(p.centre && p.dist <= 0.9)) return; // only the centre counts unaimed, right by it (as before)
        if (p.dist < bestD) { bestD = p.dist; best = d; }
      });
    });
    if (best) best.reachDist = bestD;
    return best;
  }
  // m from you to the nearest spot the door may be worked from (its width or its panel); Infinity when none is in reach
  function reachDist(d, px, pz) {
    var R = CONFIG.player.doorReach || CONFIG.player.interactRange, sp = reachSpots(d, px, pz, 0, 0);
    return sp.length ? Math.min.apply(null, sp.map(function (p) { return p.dist; })) : (R + 1e9);
  }

  return { misfits: function () { return misfits.slice(); }, // 2026-11-28: doors whose open panels do not fit in walls with any look
    mergeInfo: function () { return merged; }, foldAll: function () { list.forEach(foldDoor); return merged; }, // foldAll: debug, merge doors built with ?doormerge=0
     build: build, reset: reset, update: update, stepCheck: stepCheck, colliders: colliders, shotBoxes: shotBoxes, passable: passable, target: target, reachDist: reachDist, sideOf: sideOf, setPower: setPower, setExit: setExit, powered: powered, isAirlock: isAirlock, canPry: canPry, canDisable: canDisable, disable: disable, all: function () { return list; },
    byId: function (id) { for (var i = 0; i < list.length; i++) if (list[i].def.id === id) return list[i]; return null; } };
})();
