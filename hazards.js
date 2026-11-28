// Hazards in the ship (brief v0.52, R233 to R240): water puddles, broken glass, loose grating, hanging chains,
// motion sensors and live cables. Rules: rules/hazards.js. Numbers: CONFIG.hazards. Placement: LEVEL.hazards.
// Placeholder looks (CLAUDE): water and glass are shiny (Phong) so the flashlight picks them out (R240);
// loose grating has its own pattern (2026-11-12, replaces R240's "looks like the floor"): dark diagonal slats, rusty
// edges, a dark seam all round, laid a little raised and askew; chains are thin grey bars; the sensor is two wall boxes and a red beam;
// the cable is a dark tube from the ceiling with flickering sparks and a small blue light.
var Hazards = (function () {
  var scene = null, lastFloor = null, puffs = [], douseT = 0, gratingTex = null, list = [], sensors = [], cables = [], chains = [], drips = [], debugMeshes = [], debugOn = false;
  var H = function () { return CONFIG.hazards; };
  var power = true; // brief v0.57: the floor's fusebox; off = sensors dead, cables harmless (R246)
  var powerFn = null; // F2 (v1.67): fn(x) -> is the floor at x powered (one fusebox per floor); null = power for all
  function pw(x) { return powerFn ? powerFn(x) : power; }
  function setPower(v, fn) {
    power = !!v; if (fn !== undefined) powerFn = fn;
    sensors.forEach(function (s) {
      if (s.st.broken) return;
      var on = pw(s.def.ax);
      if (!on) { s.st.alarmT = 0; s.st.inBeam = false; s.boxMat.color.setHex(0x2b2e30); }
      s.beam.visible = on; s.eyeMat.color.setHex(on ? 0xff2a1a : 0x1a0605);
    });
    cables.forEach(function (c) { if (!pw(c.def.x)) { c.light.intensity = 0; c.sparks.forEach(function (s) { s.visible = false; }); } });
  }

  // Small fixed random sequence so the glass looks the same every run (placement is fixed, R239)
  function rng(seed) { var s = seed; return function () { s = (s * 16807) % 2147483647; return (s - 1) / 2147483646; }; }
  function hashId(id) { var h = 7; for (var i = 0; i < id.length; i++) h = (h * 31 + id.charCodeAt(i)) % 2147483647; return h || 1; }

  function spaceH(x, z) { var sp = LevelGraph.spaceAt(LEVEL, x, z); return sp ? sp.h : 3; }

  // Shallow water (2026-11-17, Laurent; R574, R577): "very murky, only being able to see about half a foot in before it
  // just being dirty brown/gray water". Two layers per piece of the room: a dull see-through surface at the water's depth
  // and a solid murk layer seeDepth under it, so anything lower than that (dropped items, the smallest Astropods, a body
  // lying on the floor) is hidden, and what is just under the surface shows dimly. The open edges (doorways, a dry room
  // beside it) get the same two layers as a side face. Colours CLAUDE (CONFIG.hazards.flood.look).
  // 2026-11-27: deep (swum-in) water takes CONFIG.hazards.flood.deepLook (Depot Floor 2: dark grey over black, Laurent)
  var floodMats = {};
  function floodMaterials(deep) {
    var key = deep && H().flood.deepLook ? 'deep' : 'shallow';
    if (floodMats[key]) return floodMats[key];
    var L = key === 'deep' ? H().flood.deepLook : H().flood.look;
    floodMats[key] = {
      surface: new THREE.MeshPhongMaterial({ color: L.surface, specular: L.specular, shininess: L.shininess, transparent: true, opacity: L.surfaceOpacity, depthWrite: false, side: THREE.DoubleSide }),
      murk: new THREE.MeshLambertMaterial({ color: L.murk, side: THREE.DoubleSide })
    };
    return floodMats[key];
  }
  // The stretches of a piece's edge that no other flooded piece touches (side faces only go there)
  function openEdges(r, all) {
    var out = [];
    [['z', r.z0, r.x0, r.x1, 'x0', 'x1', 'z1'], ['z', r.z1, r.x0, r.x1, 'x0', 'x1', 'z0'], ['x', r.x0, r.z0, r.z1, 'z0', 'z1', 'x1'], ['x', r.x1, r.z0, r.z1, 'z0', 'z1', 'x0']].forEach(function (e) {
      var segs = [[e[2], e[3]]];
      all.forEach(function (o) {
        if (o === r || Math.abs(o[e[6]] - e[1]) > 1e-3) return; // the other piece's far side must lie on this edge
        var a = o[e[4]], b = o[e[5]], next = [];
        segs.forEach(function (sg) {
          if (b <= sg[0] || a >= sg[1]) { next.push(sg); return; }
          if (a > sg[0]) next.push([sg[0], a]);
          if (b < sg[1]) next.push([b, sg[1]]);
        });
        segs = next;
      });
      segs.forEach(function (sg) { if (sg[1] - sg[0] > 0.01) out.push({ axis: e[0], at: e[1], from: sg[0], to: sg[1] }); });
    });
    return out;
  }
  var floodMeshes = [];
  function buildFlood(h, all) {
    var F = H().flood, M = floodMaterials(h.deep), grp = new THREE.Group(), fy = h.floorY || 0, murkY = Math.max(fy + 0.01, h.depth - F.seeDepth); // 2026-11-18: floorY below 0 in a sunk room
    h.parts.forEach(function (r) {
      var w = r.x1 - r.x0, d = r.z1 - r.z0, cx = (r.x0 + r.x1) / 2, cz = (r.z0 + r.z1) / 2;
      var top = new THREE.Mesh(new THREE.PlaneGeometry(w, d), M.surface); top.rotation.x = -Math.PI / 2; top.position.set(cx, h.depth, cz); top.renderOrder = 1; grp.add(top);
      var low = new THREE.Mesh(new THREE.PlaneGeometry(w, d), M.murk); low.rotation.x = -Math.PI / 2; low.position.set(cx, murkY, cz); grp.add(low);
      openEdges(r, all).forEach(function (e) {
        var len = e.to - e.from, mid = (e.from + e.to) / 2;
        [[fy, murkY, M.murk], [murkY, h.depth, M.surface]].forEach(function (b) {
          var m = new THREE.Mesh(new THREE.PlaneGeometry(len, b[1] - b[0]), b[2]);
          if (e.axis === 'z') m.position.set(mid, (b[0] + b[1]) / 2, e.at); else { m.rotation.y = Math.PI / 2; m.position.set(e.at, (b[0] + b[1]) / 2, mid); }
          if (b[2] === M.surface) m.renderOrder = 1;
          grp.add(m);
        });
      });
    });
    scene.add(grp); floodMeshes.push(grp); return grp;
  }

  function buildWater(h) {
    var g = new THREE.CircleGeometry(1, 40); g.rotateX(-Math.PI / 2);
    var m = new THREE.MeshPhongMaterial({ color: 0x0b1113, specular: 0xa8bcc6, shininess: 120, transparent: true, opacity: 0.88, depthWrite: false });
    var mesh = new THREE.Mesh(g, m); mesh.scale.set(h.rx, 1, h.rz); mesh.position.set(h.x, 0.012, h.z); mesh.renderOrder = 1;
    scene.add(mesh); return mesh;
  }

  // Ceiling drips (2026-11-12): a fixed leak above the puddle lets a drop fall now and then; it hits the water with a
  // plip and a ring spreads out. Look only (CLAUDE): shiny like the water, so the flashlight picks them out.
  var dripGeo = null, ringGeo = null;
  function buildDrips(h) {
    var D = H().drip, r = rng(hashId(h.id) + 17), out = [];
    if (!dripGeo) { dripGeo = new THREE.SphereGeometry(1, 8, 6); ringGeo = new THREE.RingGeometry(0.82, 1, 32); ringGeo.rotateX(-Math.PI / 2); }
    for (var i = 0; i < D.leaks; i++) {
      var a = r() * Math.PI * 2, d = 0.15 + r() * 0.45, x = h.x + Math.cos(a) * d * h.rx, z = h.z + Math.sin(a) * d * h.rz;
      var drop = new THREE.Mesh(dripGeo, new THREE.MeshPhongMaterial({ color: 0x1c2a30, specular: 0xdfeef5, shininess: 140, transparent: true, opacity: 0.85 }));
      drop.scale.setScalar(D.size); drop.visible = false; scene.add(drop);
      var ring = new THREE.Mesh(ringGeo, new THREE.MeshPhongMaterial({ color: 0x5a6e78, specular: 0xbcd2dc, shininess: 120, transparent: true, opacity: 0, depthWrite: false }));
      ring.position.set(x, 0.016, z); ring.visible = false; ring.renderOrder = 2; scene.add(ring);
      out.push({ x: x, z: z, top: spaceH(x, z) - 0.02, drop: drop, ring: ring, y: 0, vy: 0, falling: false, t: D.every[0] + r() * (D.every[1] - D.every[0]), ringT: -1 });
    }
    return out;
  }
  function updateDrips(dt, p) {
    var D = H().drip;
    drips.forEach(function (k) {
      if (!k.falling) {
        k.t -= dt;
        if (k.t <= 0) { k.falling = true; k.y = k.top; k.vy = 0; k.drop.visible = true; k.drop.position.set(k.x, k.y, k.z); }
      } else {
        k.vy += D.gravity * dt; k.y -= k.vy * dt;
        var stretch = Math.min(3.5, 1 + k.vy * 0.5);
        k.drop.scale.set(D.size, D.size * stretch, D.size); k.drop.position.y = k.y;
        if (k.y <= 0.02) {
          k.falling = false; k.drop.visible = false; k.ringT = 0; k.ring.visible = true;
          k.t = D.every[0] + Math.random() * (D.every[1] - D.every[0]);
          Sfx.from(k).drip(D.volume * vol(k, p, D.range)); // R280: from the puddle
        }
      }
      if (k.ringT >= 0) {
        k.ringT += dt; var u = k.ringT / D.ripple.time;
        if (u >= 1) { k.ringT = -1; k.ring.visible = false; }
        else { k.ring.scale.setScalar(0.03 + D.ripple.maxR * u); k.ring.material.opacity = 0.7 * (1 - u); }
      }
    });
  }

  function buildGlass(h) {
    var G = H().glassLook, r = rng(hashId(h.id)), pos = [], n = Math.round(G.perArea * h.rx * h.rz) + G.extra;
    for (var i = 0; i < n; i++) {
      var a = r() * Math.PI * 2, d = Math.sqrt(r()), cx = h.x + Math.cos(a) * d * h.rx * 0.9, cz = h.z + Math.sin(a) * d * h.rz * 0.9;
      var s = G.size[0] + r() * (G.size[1] - G.size[0]), t = r() * Math.PI * 2, y = 0.004 + r() * 0.004;
      // A thin slab (2026-11-12, Laurent: "slightly 3D"): a jagged triangle on the floor, a smaller one above it that is
      // tilted (one corner higher), and three side faces, so each shard has an edge that catches the light
      var bot = [], top = [], th = G.thickness[0] + r() * (G.thickness[1] - G.thickness[0]), tilt = r() * G.tilt;
      for (var k = 0; k < 3; k++) {
        var ang = t + k * 2.1 + r() * 0.6, rr = s * (0.5 + r()), bx = cx + Math.cos(ang) * rr, bz = cz + Math.sin(ang) * rr;
        bot.push([bx, y, bz]);
        top.push([cx + (bx - cx) * G.topShrink, y + th + (k === 0 ? tilt : 0), cz + (bz - cz) * G.topShrink]);
      }
      function tri(a, b, c) { pos.push(a[0], a[1], a[2], b[0], b[1], b[2], c[0], c[1], c[2]); }
      tri(top[0], top[1], top[2]);
      for (var e = 0; e < 3; e++) { var f = (e + 1) % 3; tri(bot[e], bot[f], top[f]); tri(bot[e], top[f], top[e]); }
    }
    var g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.computeVertexNormals();
    var m = new THREE.MeshPhongMaterial({ specular: G.specular, shininess: G.shininess, side: THREE.DoubleSide, flatShading: true,
      transparent: true, opacity: G.opacity, depthWrite: false });
    m.color.setRGB(G.colour[0], G.colour[1], G.colour[2]);
    var mesh = new THREE.Mesh(g, m); mesh.renderOrder = 2; scene.add(mesh); return mesh;
  }

  // Loose grating (2026-11-12, Laurent: "can we place a specific pattern on gratings that make noise"; pattern CLAUDE):
  // a plate of diagonal slats over a dark pit, rust at the edges and a dark seam, sitting a little high and askew
  function gratingTexture() {
    if (gratingTex) return gratingTex;
    var n = 64, c = document.createElement('canvas'); c.width = c.height = n;
    var g = c.getContext('2d'), r = rng(911);
    g.fillStyle = '#0b0c0c'; g.fillRect(0, 0, n, n);                       // the dark pit under the slats
    for (var k = -n; k < n * 2; k += 8) {                                   // diagonal slats, 4 px wide, 8 px apart
      for (var y = 0; y < n; y++) for (var w = 0; w < 4; w++) {
        var x = k + y + w; if (x < 0 || x >= n) continue;
        var v = 70 + Math.floor(r() * 22) - (w === 3 ? 25 : 0);             // a darker edge on each slat
        g.fillStyle = 'rgb(' + v + ',' + (v - 4) + ',' + (v - 10) + ')'; g.fillRect(x, y, 1, 1);
      }
    }
    for (var i = 0; i < 90; i++) {                                          // rust creeping in from the edges
      var e = Math.floor(r() * 4), t = Math.floor(r() * n), d = Math.floor(Math.pow(r(), 2) * 12);
      var px = e === 0 ? d : e === 1 ? n - 1 - d : t, py = e === 2 ? d : e === 3 ? n - 1 - d : t;
      g.fillStyle = 'rgba(' + (96 + Math.floor(r() * 30)) + ',52,24,' + (0.35 + r() * 0.4).toFixed(2) + ')'; g.fillRect(px, py, 2, 2);
    }
    g.strokeStyle = '#3a3632'; g.lineWidth = 2; g.strokeRect(3, 3, n - 6, n - 6);       // the plate's frame
    g.fillStyle = '#050505'; g.fillRect(0, 0, n, 2); g.fillRect(0, n - 2, n, 2); g.fillRect(0, 0, 2, n); g.fillRect(n - 2, 0, 2, n); // the seam
    gratingTex = new THREE.CanvasTexture(c);
    gratingTex.magFilter = THREE.NearestFilter; gratingTex.minFilter = THREE.NearestMipmapLinearFilter;
    gratingTex.wrapS = gratingTex.wrapT = THREE.RepeatWrapping;
    return gratingTex;
  }
  function buildGrating(h) {
    var grp = new THREE.Group(), tex = gratingTexture(), r = rng(hashId(h.id)), size = 1.0;
    var mat = new THREE.MeshLambertMaterial({ map: tex });
    // One loose plate per square metre or so, each a little tilted and turned
    var nx = Math.max(1, Math.round((h.x1 - h.x0) / size)), nz = Math.max(1, Math.round((h.z1 - h.z0) / size));
    var pw = (h.x1 - h.x0) / nx, pd = (h.z1 - h.z0) / nz;
    for (var i = 0; i < nx; i++) for (var j = 0; j < nz; j++) {
      var geo = new THREE.BoxGeometry(pw - 0.03, 0.02, pd - 0.03);
      var m = new THREE.Mesh(geo, mat);
      m.position.set(h.x0 + pw * (i + 0.5), 0.012 + r() * 0.01, h.z0 + pd * (j + 0.5));
      m.rotation.set((r() - 0.5) * 0.02, (r() - 0.5) * 0.05, (r() - 0.5) * 0.02);
      grp.add(m);
    }
    scene.add(grp); return grp;
  }

  // Water puts out fire (2026-11-12, Laurent: "the water puddles should cancel out any fire zones that would be touching it"):
  // a floor fire that would touch a puddle is never lit; a hiss and a little steam show it (placeholder look, CLAUDE)
  function douse(x, z, y) {
    if (douseT > 0) return true;
    var fl = HazardRules.floodAt(list, x, z, null), py = fl ? fl.depth + 0.05 : 0.1; // on shallow water the steam rises from its surface
    douseT = 0.18; Sfx.from({ x: x, z: z }, 20).sizzle();
    var m = puffs.length >= 12 ? puffs.shift() : new THREE.Mesh(new THREE.SphereGeometry(0.22, 6, 4), new THREE.MeshBasicMaterial({ color: 0xbfc6c8, transparent: true, opacity: 0.35, depthWrite: false }));
    m.position.set(x + (Math.random() - 0.5) * 0.3, py, z + (Math.random() - 0.5) * 0.3); m.scale.setScalar(0.6); m.userData.t = 0; m.visible = true;
    if (!m.parent) scene.add(m);
    puffs.push(m); return true;
  }
  // Arc Pistol on water (2026-11-12): the puddle a floor circle touches, and the puddle a shot ray lands in
  function puddleAt(x, z, r) { return HazardRules.puddleAt(list, x, z, r); }
  function puddleRay(o, d, maxDist) { return HazardRules.rayPuddle(list, o, d, maxDist, 0.012); }
  function inPuddle(pd, x, z, r) { return HazardRules.touchesPuddle(pd, x, z, r); }
  // y (optional): the fire's height; left out = on the floor. Shallow water also puts out what is lower than its surface (R574)
  function waterBlocksFire(x, z, r, y) { return HazardRules.waterTouches(list, x, z, r, y) ? douse(x, z, y) : false; }
  // Shallow water under a body (feet at feetY) or under the player, or null
  function floodAt(x, z, feetY) { return HazardRules.floodAt(list, x, z, feetY); }
  function floodUnder(p) { return HazardRules.floodAt(list, p.x, p.z, p.y || 0); }

  function buildChains(h) {
    var C = H().chains, grp = new THREE.Group(), top = spaceH((h.x0 + h.x1) / 2, (h.z0 + h.z1) / 2), len = top - C.bottom;
    var mat = new THREE.MeshLambertMaterial({ color: 0x4a4740 }), geo = new THREE.BoxGeometry(0.035, len, 0.035);
    var r = rng(hashId(h.id)), bars = [];
    for (var x = h.x0 + C.spacing / 2; x < h.x1; x += C.spacing) for (var z = h.z0 + C.spacing / 2; z < h.z1; z += C.spacing) {
      var px = x + (r() - 0.5) * 0.12, pz = z + (r() - 0.5) * 0.12, l = 1 - r() * 0.15;
      var pivot = new THREE.Group(); pivot.position.set(px, top, pz);
      var bar = new THREE.Mesh(geo, mat); bar.scale.y = l; bar.position.y = -len * l / 2; pivot.add(bar);
      grp.add(pivot); bars.push({ pivot: pivot, phase: r() * 6, amp: 0 });
    }
    scene.add(grp);
    return { def: h, group: grp, bars: bars, t: 0 };
  }

  function buildSensor(h) {
    var S = H().sensor, grp = new THREE.Group();
    var dx = h.bx - h.ax, dz = h.bz - h.az, len = Math.sqrt(dx * dx + dz * dz), ux = dx / len, uz = dz / len;
    var boxMat = new THREE.MeshLambertMaterial({ color: 0x2b2e30 }), eyeMat = new THREE.MeshBasicMaterial({ color: 0xff2a1a });
    var off = CONFIG.level.wallThickness / 2 + 0.08, ends = [[h.ax + ux * off, h.az + uz * off], [h.bx - ux * off, h.bz - uz * off]], eyes = [], tgts = [];
    ends.forEach(function (e, i) {
      var b = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.22, 0.16), boxMat); b.position.set(e[0], S.beamY + (h.base || 0), e[1]); grp.add(b);
      var eye = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.05, 0.05), eyeMat);
      eye.position.set(e[0] + (i ? -ux : ux) * 0.08, S.beamY + (h.base || 0), e[1] + (i ? -uz : uz) * 0.08); grp.add(eye); eyes.push(eye);
      tgts.push({ x: e[0], y: S.beamY + (h.base || 0), z: e[1] });
    });
    var beamMat = new THREE.MeshBasicMaterial({ color: 0xff2010, transparent: true, opacity: 0.55, blending: THREE.AdditiveBlending, depthWrite: false });
    var beam = new THREE.Mesh(new THREE.BoxGeometry(0.008, 0.008, len - 2 * off - 0.16), beamMat);
    beam.position.set((h.ax + h.bx) / 2, S.beamY + (h.base || 0), (h.az + h.bz) / 2); beam.rotation.y = Math.atan2(ux, uz); grp.add(beam);
    scene.add(grp);
    return { def: h, group: grp, beam: beam, eyes: eyes, eyeMat: eyeMat, boxMat: boxMat, ends: tgts,
      st: { inBeam: false, alarmT: 0, pingT: 0, broken: false }, trips: 0 };
  }

  function buildCable(h) {
    var K = H().cable, top = spaceH(h.x, h.z), grp = new THREE.Group();
    var pts = [new THREE.Vector3(h.x - 0.5, top, h.z + 0.3), new THREE.Vector3(h.x - 0.35, top * 0.55, h.z + 0.2),
      new THREE.Vector3(h.x - 0.15, 0.4, h.z + 0.05), new THREE.Vector3(h.x, 0.03, h.z)];
    var tube = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 24, 0.025, 6), new THREE.MeshLambertMaterial({ color: 0x15130f }));
    grp.add(tube);
    var sparkMat = new THREE.MeshBasicMaterial({ color: 0xcfeeff, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false });
    var sparks = [];
    for (var i = 0; i < 6; i++) { var s = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.02, 0.14), sparkMat); s.visible = false; grp.add(s); sparks.push(s); }
    var light = new THREE.PointLight(K.light.colour, 0, K.light.distance, 2); light.position.set(h.x, 0.25, h.z); grp.add(light);
    scene.add(grp);
    return { def: h, group: grp, sparks: sparks, light: light, crackleT: 0 };
  }

  function buildDebug(h) {
    var col = { water: 0x3aa0ff, glass: 0xffffff, grating: 0xffb030, chains: 0xb0b0b0, sensor: 0xff3030, cable: 0x80e0ff, flood: 0x9a7a40 }[h.type] || 0xffffff;
    var m = new THREE.LineBasicMaterial({ color: col }), pts = [];
    if (h.type === 'flood') { // each piece outlined at the surface, dry rects too
      (h.parts || []).concat(h.dry || []).forEach(function (r) {
        var pp = [[r.x0, r.z0], [r.x1, r.z0], [r.x1, r.z1], [r.x0, r.z1], [r.x0, r.z0]].map(function (q) { return new THREE.Vector3(q[0], h.depth + 0.02, q[1]); });
        var ln = new THREE.Line(new THREE.BufferGeometry().setFromPoints(pp), m); ln.visible = debugOn; scene.add(ln); debugMeshes.push(ln);
      });
      return;
    }
    if (h.rx !== undefined) for (var i = 0; i <= 32; i++) { var a = i / 32 * Math.PI * 2; pts.push(new THREE.Vector3(h.x + Math.cos(a) * h.rx, 0.03, h.z + Math.sin(a) * h.rz)); }
    else if (h.x0 !== undefined) [[h.x0, h.z0], [h.x1, h.z0], [h.x1, h.z1], [h.x0, h.z1], [h.x0, h.z0]].forEach(function (p) { pts.push(new THREE.Vector3(p[0], 0.03, p[1])); });
    else if (h.ax !== undefined) { pts.push(new THREE.Vector3(h.ax, 0.03, h.az)); pts.push(new THREE.Vector3(h.bx, 0.03, h.bz)); }
    else { var r = H().cable.reach; for (var j = 0; j <= 24; j++) { var b = j / 24 * Math.PI * 2; pts.push(new THREE.Vector3(h.x + Math.cos(b) * r, 0.03, h.z + Math.sin(b) * r)); } }
    var line = new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), m); line.visible = debugOn; scene.add(line); debugMeshes.push(line);
  }

  function init(sc, level) {
    scene = sc; list = (level && level.hazards) || [];
    var floodParts = []; list.forEach(function (h) { if (h.type === 'flood') floodParts = floodParts.concat(h.parts || []); });
    list.forEach(function (h) {
      if (h.type === 'flood') buildFlood(h, floodParts);
      else if (h.type === 'water') { buildWater(h); drips = drips.concat(buildDrips(h)); }
      else if (h.type === 'glass') buildGlass(h);
      else if (h.type === 'grating') buildGrating(h);
      else if (h.type === 'chains') chains.push(buildChains(h));
      else if (h.type === 'sensor') sensors.push(buildSensor(h));
      else if (h.type === 'cable') cables.push(buildCable(h));
      buildDebug(h); // the debug Hitboxes toggle outlines every hazard
    });
  }

  // Broken glass left by a shattered window (glass.js, 2026-11-16): added during a run, removed by Glass.reset
  var extra = {};
  function addGlass(h) {
    if (!scene || extra[h.id]) return false;
    list.push(h); extra[h.id] = buildGlass(h); return true;
  }
  function removeGlass(id) {
    var m = extra[id]; if (!m) return;
    scene.remove(m); m.geometry.dispose(); delete extra[id];
    for (var i = list.length - 1; i >= 0; i--) if (list[i].id === id) list.splice(i, 1);
  }

  // A new run: sensors whole and quiet, chains still
  function reset() {
    lastFloor = null;
    puffs.forEach(function (m) { m.visible = false; });
    power = true;
    sensors.forEach(function (s) { s.st = { inBeam: false, alarmT: 0, pingT: 0, broken: false }; s.trips = 0; s.beam.visible = true; s.eyeMat.color.setHex(0xff2a1a); s.boxMat.color.setHex(0x2b2e30); });
    chains.forEach(function (c) { c.bars.forEach(function (b) { b.amp = 0; b.pivot.rotation.set(0, 0, 0); }); });
  }

  // The loudest floor hazard under the player's feet (null when off it, or standing on a prop above it)
  function floorUnder(p) { return HazardRules.floorAt(list, p.x, p.z, H(), p.y || 0); } // shallow water counts up to its surface (R574)

  // ctx: { player, onNoise(kind, radius, at), hurtPlayer(hp), pods: [Astropod], nearFloor(pod), hurtPod(pod, hp), dt is the step }
  function update(dt, ctx) {
    douseT = Math.max(0, douseT - dt);
    updateDrips(dt, ctx.player);
    puffs.forEach(function (m) { if (!m.visible) return; m.userData.t += dt; var t = m.userData.t; m.position.y += dt * 0.6; m.scale.setScalar(0.6 + t * 1.4); m.material.opacity = Math.max(0, 0.35 * (1 - t / 1.2)); if (t > 1.2) m.visible = false; });
    var C = H(), p = ctx.player, r = CONFIG.player.radius, speed = Math.sqrt(p.vx * p.vx + p.vz * p.vz);
    var top = p.y + CONFIG.player.eyeHeight + CONFIG.player.headClearance - (CONFIG.player.eyeHeight - CONFIG.player.crouchEyeHeight) * p.crouchAmt;
    // Stepping onto a floor hazard is a step at once, so a stride can't skip over a narrow strip (CLAUDE); the
    // footstep timer restarts so the next step follows at the normal pace
    var fh = floorUnder(p), fid = fh ? fh.id : null;
    if (fid && fid !== lastFloor && p.onGround && speed >= 0.5) {
      p.stepTimer = 0;
      ctx.onNoise(p.crouchAmt >= 0.5 ? 'crouchStep' : p.sprinting ? 'sprintStep' : 'walkStep', 1);
    }
    lastFloor = fid;
    // Chains: walking or sprinting through them standing rattles them (R235); they sway when brushed
    chains.forEach(function (c) {
      c.t -= dt;
      if (c.t <= 0 && HazardRules.rattles(C, c.def, p.x, p.z, r, p.crouchAmt, speed)) {
        c.t = C.chains.every; Sfx.rattle(1); ctx.onNoise('chains', C.chains.noise);
        c.bars.forEach(function (b) { var dx = b.pivot.position.x - p.x, dz = b.pivot.position.z - p.z; if (dx * dx + dz * dz < 1.2) b.amp = Math.min(0.35, b.amp + 0.25); });
      }
      (ctx.others || []).forEach(function (o) { // R353: Pirates walking or sprinting through rattle them too (from where they are)
        if (c.t > 0 || !HazardRules.rattles(C, c.def, o.x, o.z, o.r, o.crouch, o.speed)) return;
        c.t = C.chains.every; Sfx.from(o.at, 30).rattle(vol(o.at, p, 30)); ctx.onNoise('chains', C.chains.noise, o.at);
        c.bars.forEach(function (b) { var dx = b.pivot.position.x - o.x, dz = b.pivot.position.z - o.z; if (dx * dx + dz * dz < 1.2) b.amp = Math.min(0.35, b.amp + 0.25); });
      });
      c.bars.forEach(function (b) { if (b.amp > 0.002) { b.phase += dt * 7; b.pivot.rotation.x = Math.sin(b.phase) * b.amp; b.pivot.rotation.z = Math.cos(b.phase * 0.8) * b.amp * 0.6; b.amp *= Math.exp(-dt * 1.6); } });
    });
    // Motion sensors (R237): breaking the beam sounds a 5 s alarm that lures Astropods within 30 m; every new trip re-trips
    sensors.forEach(function (s) {
      if (!pw(s.def.ax)) return; // F2: that floor's fusebox is off
      var inBeam = HazardRules.beamHit(s.def, p.x, p.z, r, p.y, top, C.sensor.beamY + (s.def.base || 0)); // base: on a raised floor (2026-11-19)
      (ctx.others || []).forEach(function (o) { if (HazardRules.beamHit(s.def, o.x, o.z, o.r, 0, o.top, C.sensor.beamY + (s.def.base || 0))) inBeam = true; }); // R353: Pirates trip sensors too
      var wasOn = s.st.alarmT > 0, before = s.st.inBeam;
      var pings = HazardRules.sensorStep(s.st, C, inBeam, dt);
      if (inBeam && !before && !s.st.broken) s.trips++;
      var mid = { x: (s.def.ax + s.def.bx) / 2, z: (s.def.az + s.def.bz) / 2 }, sp = LevelGraph.spaceAt(LEVEL, mid.x, mid.z);
      for (var i = 0; i < pings; i++) {
        Sfx.from(mid).alarm(vol(mid, p, 40)); // R280: from the sensor
        ctx.onNoise('alarm', C.sensor.alarmNoise, { x: mid.x, z: mid.z, spaces: [sp ? sp.id : null], lure: true });
      }
      if (!s.st.broken) {
        var flash = s.st.alarmT > 0 && Math.floor(s.st.alarmT * 6) % 2 === 0;
        s.boxMat.color.setHex(flash ? 0x8a1208 : 0x2b2e30);
        s.beam.material.opacity = 0.4 + Math.random() * 0.25;
      }
      if (wasOn && s.st.alarmT <= 0) s.boxMat.color.setHex(0x2b2e30);
    });
    // Live cables (R238): hurt the player and Astropods on the floor touching them or in their puddle; the crackle is the
    // player's only: Astropods never hear it
    cables.forEach(function (c) {
      if (!pw(c.def.x)) return; // F2: that floor's fusebox is off
      var K = C.cable;
      c.light.intensity = Math.random() < 0.35 ? K.light.intensity * (0.4 + Math.random()) : K.light.intensity * 0.12;
      c.sparks.forEach(function (s) {
        s.visible = Math.random() < 0.3;
        if (s.visible) { s.position.set(c.def.x + (Math.random() - 0.5) * 0.25, 0.04 + Math.random() * 0.25, c.def.z + (Math.random() - 0.5) * 0.25); s.rotation.set(Math.random() * 3, Math.random() * 3, 0); }
      });
      c.crackleT -= dt;
      if (c.crackleT <= 0) { c.crackleT = 0.12 + Math.random() * 0.45; var v = vol(c.def, p, K.crackleRange); if (v > 0) Sfx.from(c.def).zap(v); }
    });
    if (cables.length && (power || powerFn)) {
      if (pw(p.x) && HazardRules.liveAt(list, C, p.x, p.z, r * 0.5, p.y)) ctx.hurtPlayer(C.cable.dps * dt); // feet height: a puddle needs feet on the floor, shallow water up to its surface
      (ctx.pods || []).forEach(function (pod) {
        if (pod.hp > 0 && pw(pod.x) && ctx.nearFloor(pod) && HazardRules.liveAt(list, C, pod.x, pod.z, 0)) ctx.hurtPod(pod, C.cable.podDps * dt);
      });
      // R576: electricity in shallow water hits everyone in it: Centipedes on the floor too (the cable's Astropod rate)
      (ctx.centis || []).forEach(function (o) { if (pw(o.x) && HazardRules.floodLive(list, HazardRules.floodAt(list, o.x, o.z, 0))) ctx.hurtCenti(o.c, C.cable.podDps * dt); });
    }
  }

  // Volume 0..1 by distance (placeholder falloff)
  function vol(at, p, range) { var dx = at.x - p.x, dz = at.z - p.z, d = Math.sqrt(dx * dx + dz * dz); return d >= range ? 0 : Math.pow(1 - d / range, 1.5); }

  // Shootable sensor boxes, in the weapons' target format (no pod: fires, flares and shoves skip them)
  function targets() {
    var out = [];
    sensors.forEach(function (s) {
      if (s.st.broken) return;
      s.ends.forEach(function (e, i) { out.push({ id: 'sensor-' + s.def.id + '-' + i, sensor: s, spheres: [{ x: e.x, y: e.y, z: e.z, r: CONFIG.hazards.sensor.hitRadius, part: 'body' }] }); });
    });
    return out;
  }
  function breakSensor(s) {
    if (s.st.broken) return;
    s.st.broken = true; s.st.alarmT = 0; s.beam.visible = false;
    s.eyeMat.color.setHex(0x1a0605); s.boxMat.color.setHex(0x111111);
    Sfx.from({ x: (s.def.ax + s.def.bx) / 2, z: (s.def.az + s.def.bz) / 2 }, 30).sensorBreak();
  }

  function setDebug(on) { debugOn = !!on; debugMeshes.forEach(function (m) { m.visible = debugOn; }); }

  return {
    init: init, reset: reset, addGlass: addGlass, removeGlass: removeGlass, waterBlocksFire: waterBlocksFire, floodAt: floodAt, floodUnder: floodUnder,
    floods: function () { return list.filter(function (h) { return h.type === 'flood'; }); }, floodLook: function () { return floodMaterials(); }, floodLive: function (f) { return (f ? pw(f.x) : power) && HazardRules.floodLive(list, f); }, puddleAt: puddleAt, puddleRay: puddleRay, inPuddle: inPuddle, update: update, floorUnder: floorUnder, targets: targets, breakSensor: breakSensor, setDebug: setDebug, setPower: setPower,
    // Debug / tests
    state: function () {
      return { drips: drips.map(function (k) { return { x: +k.x.toFixed(2), z: +k.z.toFixed(2), top: +k.top.toFixed(2), falling: k.falling, y: +k.y.toFixed(2), ring: k.ringT >= 0 }; }),
        sensors: sensors.map(function (s) { return { id: s.def.id, broken: s.st.broken, alarmT: +s.st.alarmT.toFixed(2), inBeam: s.st.inBeam, trips: s.trips }; }),
        list: list.map(function (h) { return h.id + ' ' + h.type; }) };
    }
  };
})();
