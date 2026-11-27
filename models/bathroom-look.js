// BathroomLook (2026-11-21, R1052, Laurent: public bathrooms in the bigger Sectors, "a stall row and a sink row"; no urinals, no
// dryers): the two pieces of the public bathroom, added to PropLook with PropLook.define (built at the origin, front = +z, back on
// the wall at -z, floor = y 0, sized from the BluuPrints footprint, turned by facing or yaw; never looted). Look [CLAUDE], in the
// game's abandoned sci-fi style (painted steel, brushed steel, pale polymer; no wood); numbers CONFIG.propModels.bathroom,
// colours CONFIG.propModels.colours, budgets CONFIG.propModels.budgets.
//   stallRow: metal partition stalls side by side, a cell toilet (the Prison cell toilet model) at the back of each, doors in mixed
//     states picked in turn from CONFIG.propModels.bathroom.doors, the start set by the prop id (so each row differs and stays the
//     same every load). Collision: the partitions and front posts, the closed doors and the toilets (solids), so an open stall can be
//     walked into.
//   sinkRow: a wall-hung counter on steel brackets with 3 or 4 steel basins, push taps, a pipe trap under each, a backsplash and a
//     cracked mirror strip above in one pane per basin; some panes smashed (an impact hole, shards on the counter).
(function () {
  if (typeof PropLook === 'undefined' || !PropLook.define) return;
  var PI = Math.PI, K = PropLook.kit, C = K.C, bx = K.bx, cylY = K.cylY, cylZ = K.cylZ;
  function B() { return (CONFIG.propModels && CONFIG.propModels.bathroom) || {}; }
  function idSeed(def) { var s = 7; String((def && def.id) || '').split('').forEach(function (ch) { s = (s * 31 + ch.charCodeAt(0)) % 9973; }); return s; }
  function moved(b, dx, dz) { // the builder with every part shifted by dx, dz (to build another prop's model inside this one)
    return { add: function (pv, kind, col, g, pos, rot, o) { return b.add(pv, kind, col, g, [pos[0] + dx, pos[1], pos[2] + dz], rot, o); } };
  }

  // ---------- Stall row ----------
  PropLook.define('stallRow', function (b, W, H, D, def) {
    var Q = B(), n = Math.max(1, Math.round(W / (Q.stallW || 0.92))), sw = W / n, F = D / 2, t = 0.03, post = 0.05;
    var gap = Q.gap || 0.16, top = H - 0.1, doorH = Math.min(Q.doorH || 1.68, top - gap - 0.04), yb = gap + 0.02, dw = sw - post - 0.02, dt = 0.025;
    var states = Q.doors || ['closed', 'open'], start = idSeed(def) % states.length, toilet = K.model('toilet'), solids = [];
    // partitions (the two ends too) and the front posts, floor to the head rail
    for (var i = 0; i <= n; i++) {
      var x = -W / 2 + i * sw, xi = i === 0 ? x + t / 2 : i === n ? x - t / 2 : x;
      b.add('root', 'paint', C('stall'), bx(t, top - gap, D - post, 0.004), [xi, gap + (top - gap) / 2, -post / 2]);
      var px = i === 0 ? x + post / 2 : i === n ? x - post / 2 : x;
      b.add('root', 'paint', C('stall'), bx(post, H - 0.04, post, 0.006), [px, (H - 0.04) / 2, F - post / 2]);
      b.add('root', 'steel', C('steel'), bx(post + 0.02, 0.1, post + 0.02, 0.006), [px, 0.05, F - post / 2]);           // the post's steel shoe
      b.add('root', 'steel', C('steel'), bx(0.03, 0.03, 0.05), [xi, gap - 0.03, -D / 2 + 0.04]);                        // wall bracket under the panel
      solids.push({ x: px, z: 0, w: Math.max(post, t), d: D, h: H });
    }
    b.add('root', 'steel', C('steelBright'), bx(W, 0.04, 0.04, 0.006), [0, H - 0.02, F - post / 2]);                  // head rail
    for (i = 0; i < n; i++) {
      var x0 = -W / 2 + i * sw, cx = x0 + sw / 2, hx = x0 + post / 2 + (i === 0 ? post / 2 : 0) + 0.01, hz = F - post / 2;
      var st = states[(start + i) % states.length];
      // the cell toilet at the back of the stall, facing out
      var tz = -D / 2 + 0.65 / 2 + 0.03;
      if (toilet) toilet(moved(b, cx, tz), 0.5, 0.8, 0.65, { type: 'toilet' });
      solids.push({ x: cx, z: tz, w: 0.5, d: 0.65, h: 0.8 });
      // the door, hinged on the left post
      var hinge = function (y) { b.add('root', 'steel', C('steel'), bx(0.03, 0.09, 0.03), [hx - 0.005, y, hz]); };
      if (st === 'closed') {
        b.add('root', 'paint', C('stallDoor'), bx(dw, doorH, dt, 0.004), [hx + dw / 2, yb + doorH / 2, hz]);
        b.add('root', 'steel', C('steel'), bx(0.08, 0.03, 0.02), [hx + dw - 0.1, yb + doorH * 0.55, hz + dt / 2 + 0.01]); // latch
        hinge(yb + 0.15); hinge(yb + doorH - 0.15);
        solids.push({ x: cx, z: hz, w: sw, d: 0.06, h: H });
      } else if (st === 'open' || st === 'ajar') { // swung in round the hinge
        var a = st === 'open' ? (Q.openAngle || 1.25) : (Q.ajarAngle || 0.45);
        b.add('root', 'paint', C('stallDoor'), bx(dw, doorH, dt, 0.004), [hx + Math.cos(a) * dw / 2, yb + doorH / 2, hz - Math.sin(a) * dw / 2], [0, a, 0]);
        hinge(yb + 0.15); hinge(yb + doorH - 0.15);
      } else if (st === 'hanging') { // the top hinge torn: the door hangs from the bottom one, swung out a little, its free bottom corner on the floor
        var ao = -0.35, tl = -Math.asin(Math.min(0.9, yb / dw)), lx = dw / 2 * Math.cos(tl) - doorH / 2 * Math.sin(tl), ly = dw / 2 * Math.sin(tl) + doorH / 2 * Math.cos(tl);
        b.add('root', 'paint', C('stallDoor'), bx(dw, doorH, dt, 0.004), [hx + Math.cos(ao) * lx, yb + ly, hz - Math.sin(ao) * lx], [0, ao, tl]);
        hinge(yb + 0.15);
        b.add('root', 'steel', C('steel'), bx(0.03, 0.04, 0.03), [hx - 0.005, yb + doorH - 0.15, hz], [0, 0, 0.5]);    // the bent top hinge
      } else { // 'torn': the door lies flat on the floor in front; 'gone': only the snapped hinges are left
        b.add('root', 'steel', C('steel'), bx(0.03, 0.04, 0.03), [hx - 0.005, yb + 0.15, hz], [0, 0, -0.4]);
        b.add('root', 'steel', C('steel'), bx(0.03, 0.04, 0.03), [hx - 0.005, yb + doorH - 0.15, hz], [0, 0, 0.5]);
        if (st === 'torn') {
          var ry = ((idSeed(def) + i * 37) % 7 - 3) * 0.06;
          b.add('root', 'paint', C('stallDoor'), bx(doorH, dt, dw, 0.004), [cx + 0.1, dt / 2 + 0.004, F + dw / 2 + 0.04], [0, ry, 0.03]);
        }
      }
    }
    return { solids: solids };
  }, { name: 'Stall row', note: 'Public bathroom: metal partition stalls side by side (one per 0.92 m of width), dull grey-green painted steel standing on steel-shod posts under a brushed head rail, the panels raised off the floor. A cell toilet at the back of each stall. The doors differ from stall to stall (set by the prop id): closed with a latch, swung open, ajar, hanging from its bottom hinge with the free corner on the floor, torn off and lying flat in front, or gone with only the snapped hinges left. Open stalls can be walked into.' });

  // ---------- Sink row ----------
  // The mirror: one pane per basin, a cool grey with a soft diagonal sheen and crack lines; a smashed pane has an impact hole
  // (the dark backing) with cracks running out of it
  function mirrorTex(seed, smashed) {
    return K.canvasTex('mirror' + seed + (smashed ? 'x' : ''), 96, 64, function (x, w, h) {
      var r = K.seeded(seed + 11), g = x.createLinearGradient(0, h, w, 0);
      g.addColorStop(0, '#9aa2a4'); g.addColorStop(0.45, '#c8d0d2'); g.addColorStop(0.55, '#e4eaea'); g.addColorStop(1, '#a4acae');
      x.fillStyle = g; x.fillRect(0, 0, w, h);
      x.fillStyle = 'rgba(60,56,48,0.25)'; for (var i = 0; i < 160; i++) x.fillRect(Math.floor(r() * w), Math.floor(r() * h), 1, 1); // grime specks
      x.fillStyle = 'rgba(70,64,52,0.3)'; x.fillRect(0, h - 4, w, 4);                                                          // dirt along the bottom edge
      function crack(x0, y0, len, a) { x.beginPath(); x.moveTo(x0, y0); var px = x0, py = y0; for (var k = 0; k < 6; k++) { a += (r() - 0.5) * 0.8; px += Math.cos(a) * len / 6; py += Math.sin(a) * len / 6; x.lineTo(px, py); } x.stroke(); }
      x.lineWidth = 1;
      if (smashed) {
        var ix = w * (0.3 + r() * 0.4), iy = h * (0.3 + r() * 0.35);
        x.strokeStyle = 'rgba(30,34,36,0.85)'; for (i = 0; i < 11; i++) crack(ix, iy, 20 + r() * 50, i / 11 * PI * 2);
        x.strokeStyle = 'rgba(240,246,246,0.7)'; for (i = 0; i < 6; i++) crack(ix + 1, iy, 10 + r() * 30, r() * PI * 2);
        x.fillStyle = '#15191b'; x.beginPath(); for (i = 0; i <= 12; i++) { var aa = i / 12 * PI * 2, q = 6 + r() * 7; x.lineTo(ix + Math.cos(aa) * q, iy + Math.sin(aa) * q); } x.fill(); // the hole
      } else {
        x.strokeStyle = 'rgba(30,34,36,0.7)'; var c = 1 + Math.floor(r() * 2);
        for (i = 0; i < c; i++) crack(r() < 0.5 ? 0 : w, r() * h, 30 + r() * 60, r() < 0.5 ? 0.2 : PI - 0.2);                // a crack or two from an edge
      }
    });
  }
  PropLook.define('sinkRow', function (b, W, H, D, def) {
    var Q = B(), n = W >= (Q.fourFrom || 2.4) ? 4 : 3, p = W / n, ch = Q.counterH || 0.86, ct = 0.04;
    var bw = Math.min(Q.basinW || 0.42, p - 0.14), bd = Math.min(Q.basinD || 0.3, D - 0.2), bz = 0.03, dep = 0.15, zb = -D / 2;
    var seed = idSeed(def), r = K.seeded(seed + 3), smashed = [];
    var nb = Math.max(1, Math.round(n * (Q.broken == null ? 0.5 : Q.broken))), first = seed % n;                   // that share of the panes smashed (one at least), the rest only cracked
    for (var i = 0; i < n; i++) smashed.push(false);
    for (i = 0; i < nb; i++) smashed[(first + i * 2) % n] = true;
    // the counter top in pieces round the basin holes, a front apron under its lip
    var x = -W / 2;
    for (i = 0; i <= n; i++) {
      var xe = i < n ? -W / 2 + p * (i + 0.5) - bw / 2 : W / 2;
      if (xe - x > 0.005) b.add('root', 'polymer', C('sinkTop'), bx(xe - x, ct, D, 0.006), [(x + xe) / 2, ch - ct / 2, 0]);
      if (i < n) {
        var cx = -W / 2 + p * (i + 0.5), back = bz - bd / 2 - zb, front = D / 2 - (bz + bd / 2);
        b.add('root', 'polymer', C('sinkTop'), bx(bw, ct, back), [cx, ch - ct / 2, zb + back / 2]);
        b.add('root', 'polymer', C('sinkTop'), bx(bw, ct, front), [cx, ch - ct / 2, D / 2 - front / 2]);
        // the basin: four walls and a floor, a drain, the trap under it into the wall
        var y = ch - dep / 2;
        b.add('root', 'steel', C('steelBright'), bx(bw, 0.01, bd), [cx, ch - dep, bz]);
        b.add('root', 'steel', C('steelBright'), bx(bw, dep, 0.01), [cx, y, bz - bd / 2]);
        b.add('root', 'steel', C('steelBright'), bx(bw, dep, 0.01), [cx, y, bz + bd / 2]);
        b.add('root', 'steel', C('steelBright'), bx(0.01, dep, bd), [cx - bw / 2, y, bz]);
        b.add('root', 'steel', C('steelBright'), bx(0.01, dep, bd), [cx + bw / 2, y, bz]);
        b.add('root', 'steel', C('dark'), cylY(0.022, 0.004, 8), [cx, ch - dep + 0.007, bz]);
        b.add('root', 'steel', C('steel'), cylY(0.02, 0.2, 6), [cx, ch - dep - 0.1, bz]);
        b.add('root', 'steel', C('steel'), cylZ(0.02, bz - zb, 6), [cx, ch - dep - 0.2, (bz + zb) / 2]);
        // a push tap behind the basin
        var tz = bz - bd / 2 - 0.06;
        b.add('root', 'steel', C('steelBright'), cylY(0.025, 0.06, 8), [cx, ch + 0.03, tz]);
        b.add('root', 'steel', C('steelBright'), cylZ(0.012, 0.1, 6), [cx, ch + 0.05, tz + 0.05]);
        b.add('root', 'steel', C('steel'), cylY(0.018, 0.02, 8), [cx, ch + 0.07, tz]);
        x = cx + bw / 2;
      }
    }
    b.add('root', 'polymer', C('sinkTop'), bx(W, 0.1, 0.025, 0.006), [0, ch - ct - 0.05, D / 2 - 0.0125]);         // apron
    b.add('root', 'polymer', C('sinkTop'), bx(W, 0.15, 0.012), [0, ch + 0.075, zb + 0.006]);                         // backsplash
    [-W / 2 + 0.15, 0, W / 2 - 0.15].forEach(function (bxp) {                                                         // steel brackets on the wall
      b.add('root', 'steel', C('frame'), bx(0.04, 0.04, D - 0.06), [bxp, ch - ct - 0.12, zb + (D - 0.06) / 2]);
      b.add('root', 'steel', C('frame'), bx(0.04, 0.36, 0.03), [bxp, ch - ct - 0.28, zb + 0.015]);
    });
    // the mirror strip's frame; the panes go on in after() (a shiny material of their own)
    var y0 = Q.mirrorY0 || 1.08, y1 = Math.min(Q.mirrorY1 || 1.78, H - 0.02), mz = zb + 0.02;
    b.add('root', 'steel', C('steel'), bx(W - 0.04, y1 - y0 + 0.05, 0.016), [0, (y0 + y1) / 2, zb + 0.008]);
    for (i = 0; i < n; i++) if (smashed[i]) {                                                                         // shards on the counter under a smashed pane
      var sx = -W / 2 + p * (i + 0.5);
      [[-0.16, 0.6], [0.14, 2.1], [-0.05, 1.3], [0.2, 0.2]].forEach(function (s, k) {
        b.add('root', 'steel', C('mirror'), bx(0.05 + k * 0.012, 0.004, 0.035), [sx + s[0], ch + 0.002, D / 2 - 0.08 - k * 0.025], [0, s[1], 0], { noWear: true });
      });
    }
    return { solids: [{ x: 0, z: 0, w: W, d: D, h: ch }], after: function (model) {
      for (var k = 0; k < n; k++) {
        var m = new THREE.Mesh(new THREE.PlaneGeometry(p - 0.05, y1 - y0),
          new THREE.MeshPhongMaterial({ map: mirrorTex(seed % 97 + k * 13, smashed[k]), color: C('mirror'), specular: 0x707a7e, shininess: 70 }));
        m.position.set(-W / 2 + p * (k + 0.5), (y0 + y1) / 2, mz + 0.002); m.name = 'mirror'; model.add(m);
      }
    } };
  }, { name: 'Sink row', note: 'Public bathroom: a long wall-hung counter of pale polymer on three steel brackets, with 3 basins (4 from 2.4 m wide), each a steel bowl with a drain, a push tap behind it and a pipe trap under it into the wall; a backsplash, and above it a mirror strip in one pane per basin, cracked and grimy, some panes smashed with an impact hole and shards lying on the counter below.' });
})();
