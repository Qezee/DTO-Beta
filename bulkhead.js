// Hangar bulkhead doors (2026-11-19, Laurent: the hangar wall the shuttle's nose faces looks like huge sealing bulkhead
// doors). One painted texture spans the whole wall (not a 2 m tile like the other walls): a heavy frame and header beam,
// two leaves meeting at a toothed seam with hazard stripes along it, raised panels, stiffener ribs with bolts, a striped
// foot, and the same wear as the Sector skins. Same pixel size as the other textures (32 px per metre). Look numbers in
// CONFIG.look.bulkhead [CLAUDE]; which wall: rules/hangar.js. world.js lays it on the wall's room face, piece by piece
// (a door through the wall keeps its opening), in place of the wall's own face, lower panel and trim.
// BulkheadLook.material(wm, hm) -> MeshPhongMaterial (cached per wall size); BulkheadLook.quad(e, a, b, y0, y1, face, wall)
// -> BufferGeometry of one piece (e: world.js edge { fixed, at, from, to, inward }; face: where the room face is on the
// fixed axis; wall: { from, h } the whole wall the texture spans).
var BulkheadLook = (function () {
  var cache = {};
  function B() { return CONFIG.look.bulkhead || {}; }
  function ppm() { var T = CONFIG.look.texture; return T.size / T.metres; } // 32 px per metre
  function side(wm, hm) { var px = Math.ceil(Math.max(wm, hm) * ppm()), n = 64; while (n < px) n *= 2; return n; } // square, power of two

  function paint(wm, hm) {
    var L = TextureVariants.lib, o = B(), P = ppm(), n = side(wm, hm), W = Math.round(wm * P), H = Math.round(hm * P);
    var c = L.Tex(n, o.leaf, L.rng(CONFIG.look.texture.seed * 2111 + W * 7 + H));
    var rgb = L.hexRgb, frame = rgb(o.frame), haz = rgb(o.hazard), dark = rgb(o.dark), rib = rgb(o.rib);
    var fw = Math.round(o.frameW * P), hdr = Math.round(o.header * P), sill = Math.round(o.sill * P);
    var xs = Math.round(W / 2), A = Math.round(o.toothDepth * P), per = Math.max(8, Math.round(o.toothPitch * P));
    function fill(x0, y0, w, h, col, hgt, shine) {
      for (var y = y0; y < y0 + h; y++) for (var x = x0; x < x0 + w; x++) { c.set(x, y, col); c.setH(x, y, hgt); c.setS(x, y, shine); }
    }
    function tooth(y) { var t = ((y % per) + per) % per / per; return Math.round(A * (t < 0.5 ? 4 * t - 1 : 3 - 4 * t)); } // -A .. A
    function stripes(x, y, a) { // diagonal hazard paint, 45 degrees
      var s = Math.floor((x + y) / o.stripePx) % 2 === 0;
      c.mix(x, y, s ? haz : dark, a); c.setS(x, y, 0.18);
    }
    var lx0 = fw, lx1 = W - fw, ly0 = hdr, ly1 = H - sill; // the leaves

    // Leaves: raised panels in a grid on each side of the seam, clear of the toothed strip
    var gap = A + Math.round(o.seamBand * P) + 2, cols = o.panelCols, rows = o.panelRows;
    [[lx0, xs - gap], [xs + gap, lx1]].forEach(function (r) {
      var pw = (r[1] - r[0]) / cols, ph = (ly1 - ly0 - Math.round(o.foot * P)) / rows;
      for (var i = 0; i < cols; i++) for (var j = 0; j < rows; j++) {
        var x0 = Math.round(r[0] + i * pw) + 2, y0 = Math.round(ly0 + j * ph) + 2;
        L.panel(c, x0, y0, Math.round(pw) - 4, Math.round(ph) - 4, { raise: 0.62, ao: 3 });
        L.edgeWear(c, x0, y0, Math.round(pw) - 4, Math.round(ph) - 4, o.wear * 0.5);
      }
    });
    // Stiffener ribs across both leaves, bolted
    var rh = Math.max(4, Math.round(o.ribH * P));
    for (var k = 1; k < rows; k++) {
      var ry = Math.round(ly0 + k * (ly1 - ly0 - Math.round(o.foot * P)) / rows - rh / 2);
      for (var y = ry; y < ry + rh; y++) for (var x = lx0; x < lx1; x++) {
        var e = y - ry; c.set(x, y, rib); c.mul(x, y, e === 0 ? 1.2 : e === rh - 1 ? 0.6 : 1); c.setH(x, y, e === 0 || e === rh - 1 ? 0.7 : 0.85); c.setS(x, y, 0.45);
      }
      for (var bx = lx0 + 6; bx < lx1 - 4; bx += o.boltPx) L.hexBolt(c, bx, ry + Math.floor(rh / 2) - 1);
    }
    // The striped foot of the leaves
    var fh = Math.round(o.foot * P);
    for (y = ly1 - fh; y < ly1; y++) for (x = lx0; x < lx1; x++) { stripes(x, y, 0.85); c.setH(x, y, 0.55); }
    for (x = lx0; x < lx1; x++) { c.mul(x, ly1 - fh, 0.5); c.setH(x, ly1 - fh, 0.2); }
    // The seam: a hazard band each side, the toothed join in the middle (dark gap, lit edge on one side)
    for (y = ly0; y < ly1; y++) {
      var sx = xs + tooth(y), band = Math.round(o.seamBand * P);
      for (x = sx - A - band; x <= sx + A + band; x++) if (x > lx0 && x < lx1) stripes(x, y, 0.75);
      for (x = sx - 1; x <= sx + 1; x++) { c.set(x, y, dark); c.mul(x, y, 0.5); c.setH(x, y, 0.05); c.setS(x, y, 0.1); }
      c.mul(sx - 2, y, 1.25); c.mul(sx + 2, y, 0.7);
    }
    // Frame: posts each side, the header beam (vents, bolts) and the sill
    fill(0, 0, fw, H, frame, 0.75, 0.4); fill(W - fw, 0, fw, H, frame, 0.75, 0.4); fill(0, 0, W, hdr, frame, 0.75, 0.4); fill(0, H - sill, W, sill, dark, 0.4, 0.3);
    L.panel(c, 0, 0, fw, H, { raise: 0.8, ao: 2 }); L.panel(c, W - fw, 0, fw, H, { raise: 0.8, ao: 2 }); L.panel(c, fw - 2, 0, W - 2 * fw + 4, hdr, { raise: 0.8, ao: 2 });
    for (x = fw + 8; x < W - fw - 8; x += o.boltPx) { L.hexBolt(c, x, 4); L.hexBolt(c, x, hdr - 6); }
    for (y = 8; y < H - sill - 4; y += o.boltPx) { L.hexBolt(c, Math.round(fw / 2) - 1, y); L.hexBolt(c, W - Math.round(fw / 2) - 1, y); }
    L.slots(c, xs - Math.round(hdr * 1.2), Math.round(hdr * 0.35), Math.round(hdr * 2.4), 4, 3);
    for (x = 0; x < W; x++) { c.mul(x, hdr, 0.45); c.setH(x, hdr, 0.1); } // the leaves' top edge under the header
    for (y = hdr; y < H - sill; y++) { c.mul(fw, y, 0.45); c.mul(W - fw - 1, y, 0.45); c.setH(fw, y, 0.1); c.setH(W - fw - 1, y, 0.1); }
    for (x = fw; x < W - fw; x++) for (y = H - sill - 3; y < H - sill; y++) { c.set(x, y, frame); c.mul(x, y, 0.7); c.setH(x, y, 0.3); } // the floor track

    // Wear (as the Sector skins): grime, scratches, rust runs from the ribs and the header, a few wet drips
    var w = o.wear, i;
    L.grime(c, 0.25 + 0.45 * w, 0.5, 6);
    L.scratches(c, Math.round(W * H / 900 * w), 7);
    for (i = 0; i < Math.round(W * w / 6); i++) L.rustStreak(c, L.ri(c, lx0, lx1), L.ri(c, hdr, ly1 - 20), L.ri(c, 6, 10 + Math.round(w * 30)), false);
    for (i = 0; i < Math.round(W * w / 40); i++) L.drip(c, L.ri(c, lx0, lx1), hdr + 1, L.ri(c, 12, 40));
    for (i = 0; i < Math.round(W * w / 30); i++) L.corrosion(c, L.ri(c, 0, W), L.ri(c, 0, H), 1.5 + c.rand() * 3 * w);
    c.desat(0.08 + 0.15 * w, 1 - 0.1 * w);
    return c.out();
  }

  function material(wm, hm) {
    var key = wm.toFixed(2) + 'x' + hm.toFixed(2);
    if (cache[key]) return cache[key];
    var L = TextureVariants.lib, cv = paint(wm, hm), M = (CONFIG.look.sectorSkins && CONFIG.look.sectorSkins.material) || { bumpScale: 0.03, shininess: 40, specular: 0x4a4a4a };
    var m = new THREE.MeshPhongMaterial({ map: L.tex(cv.map), bumpMap: L.tex(cv.bump, true), bumpScale: M.bumpScale * (B().bump || 1), specularMap: L.tex(cv.spec), specular: M.specular, shininess: M.shininess });
    m.map.minFilter = THREE.NearestMipmapLinearFilter;
    m.userData.tex = true; m.userData.texKind = 'bulkhead:' + key; // merged with the walls (world.js)
    return (cache[key] = m);
  }

  // One piece of the bulkhead face: the stretch a..b along the wall, y0..y1, facing into the room. UVs from where the piece
  // sits on the whole wall, so the pieces either side of a door line up.
  function quad(e, a, b, y0, y1, face, wall) {
    var S = side(wall.len, wall.h) / ppm(), pos = [], uv = [];
    [[a, y0], [b, y0], [b, y1], [a, y1]].forEach(function (q) {
      if (e.fixed === 'x') pos.push(face, q[1], q[0]); else pos.push(q[0], q[1], face);
      var along = e.fixed === 'x' ? (e.inward > 0 ? wall.to - q[0] : q[0] - wall.from) : (e.inward > 0 ? q[0] - wall.from : wall.to - q[0]); // left to right seen from the room
      uv.push(along / S, 1 - (wall.h - q[1]) / S);
    });
    var nx = e.fixed === 'x' ? e.inward : 0, nz = e.fixed === 'z' ? e.inward : 0;
    // winding: counter-clockwise seen from the room. Corners run +along (z or x) then up; that faces -x for an x wall, +z for a z wall
    var flip = e.fixed === 'x' ? e.inward > 0 : e.inward < 0;
    var g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute([nx, 0, nz, nx, 0, nz, nx, 0, nz, nx, 0, nz], 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    g.setIndex(flip ? [0, 2, 1, 0, 3, 2] : [0, 1, 2, 0, 2, 3]);
    return g;
  }

  return { material: material, quad: quad, paint: paint };
})();
