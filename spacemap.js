// The RAID tab's space map (2026-11-22, Laurent; raid-map-plan.md, R1197 to R1204). Settings: CONFIG.hub.spaceMap. Rules: rules/spacemap.js.
// A tilted amber grid disc round the ice planet Bastion (its moon, the sun at the edge, the asteroid belt the RIG sits in), one dot per
// place. Clicking a dot flies the camera in and a low poly hologram of the station rises out of it, with START RAID and BACK TO MAP.
// Placeholder dots (no map file) show NO SIGNAL and can't be clicked.
// One WebGL canvas for the page's life: mount(host, opts) moves it into the RAID tab after each HUB render and keeps its state
// (zoomed in or not); the loop stops by itself while the canvas is off the page or hidden.
// opts: { onStart(place) } called by START RAID; save (2026-11-26): the save whose quests unlock places (R1539). Debug: SpaceMap.state().
var SpaceMap = (function () {
  var SM = null, wrap = null, canvas = null, labels = null, panel = null, renderer = null, scene = null, cam = null;
  var running = false, last = 0, t = 0, opts = {};
  var view = { mode: 'map', place: null, k: 0, from: null, to: null, holo: null, rise: 0 }; // mode: map | in | out
  var dots = {}, moon = null, belt = null, sweep = null, home = null, glowTex = null;
  var COL = new THREE.Color(0xf0b43c), HI = new THREE.Color(0xf2f2f2), ICE = new THREE.Color();

  // ---------- colours from the HUB palette (ui-look.css --uiR, --uiHiR) ----------
  function cssRgb(name, fb) {
    var v = getComputedStyle(document.body).getPropertyValue(name).trim().split(',').map(Number);
    return v.length === 3 && v.every(function (n) { return !isNaN(n); }) ? new THREE.Color(v[0] / 255, v[1] / 255, v[2] / 255) : fb;
  }
  function lineMat(op, c) { return new THREE.LineBasicMaterial({ color: c || COL, transparent: true, opacity: op, depthWrite: false }); }
  function fillMat(op, c) { return new THREE.MeshBasicMaterial({ color: c || COL, transparent: true, opacity: op, depthWrite: false, side: THREE.DoubleSide }); }
  function circlePts(r, n, y) { var p = []; for (var i = 0; i <= n; i++) { var a = i / n * Math.PI * 2; p.push(new THREE.Vector3(Math.cos(a) * r, y || 0, Math.sin(a) * r)); } return p; }
  function circle(r, op, y, c) { return new THREE.Line(new THREE.BufferGeometry().setFromPoints(circlePts(r, Math.max(24, Math.round(r * 4)), y)), lineMat(op, c)); }
  function segs(pts, op, c) { return new THREE.LineSegments(new THREE.BufferGeometry().setFromPoints(pts), lineMat(op, c)); }
  function glow() {
    if (glowTex) return glowTex;
    var c = document.createElement('canvas'); c.width = c.height = 64; var g = c.getContext('2d'), gr = g.createRadialGradient(32, 32, 0, 32, 32, 32);
    gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.25, 'rgba(255,255,255,0.45)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = gr; g.fillRect(0, 0, 64, 64); glowTex = new THREE.CanvasTexture(c); return glowTex;
  }
  function sprite(size, op, c) {
    var s = new THREE.Sprite(new THREE.SpriteMaterial({ map: glow(), color: c || COL, transparent: true, opacity: op, depthWrite: false, blending: THREE.AdditiveBlending }));
    s.scale.set(size, size, 1); return s;
  }
  function rand(seed) { var s = seed >>> 0 || 1; return function () { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; }

  // ---------- the map ----------
  function buildGrid() {
    var g = new THREE.Group(), R = 100;
    [20, 40, 60, 80].forEach(function (r) { g.add(circle(r, 0.22)); });
    g.add(circle(R, 0.75)); g.add(circle(R + 4, 0.35)); g.add(circle(R + 7, 0.18));
    var sq = [];
    for (var x = -90; x <= 90; x += 10) { var h = Math.sqrt(R * R - x * x); sq.push(new THREE.Vector3(x, 0, -h), new THREE.Vector3(x, 0, h), new THREE.Vector3(-h, 0, x), new THREE.Vector3(h, 0, x)); }
    g.add(segs(sq, 0.09));
    var tk = [];
    for (var i = 0; i < 144; i++) { var a = i / 144 * Math.PI * 2, l = i % 6 === 0 ? 4 : 1.6, c = Math.cos(a), s = Math.sin(a); tk.push(new THREE.Vector3(c * R, 0, s * R), new THREE.Vector3(c * (R + l), 0, s * (R + l))); }
    g.add(segs(tk, 0.55));
    var band = new THREE.Mesh(new THREE.RingGeometry(R, R + 4, 96), fillMat(0.06)); band.rotation.x = -Math.PI / 2; g.add(band);
    var disc = new THREE.Mesh(new THREE.CircleGeometry(R, 96), fillMat(0.035)); disc.rotation.x = -Math.PI / 2; disc.position.y = -0.05; g.add(disc);
    // the sweep: a fading wedge with a bright leading edge
    sweep = new THREE.Group();
    for (var w = 0; w < 6; w++) {
      var m = new THREE.Mesh(new THREE.CircleGeometry(R, 12, -(w + 1) * 0.09, 0.09), fillMat(0.11 - w * 0.017)); m.material.blending = THREE.AdditiveBlending;
      m.rotation.x = -Math.PI / 2; sweep.add(m);
    }
    sweep.add(segs([new THREE.Vector3(0, 0.05, 0), new THREE.Vector3(R, 0.05, 0)], 0.6));
    g.add(sweep);
    return g;
  }
  function wireSphere(r, c, op) { // latitude and longitude lines, like the globe of the second reference
    var g = new THREE.Group(), pts = [];
    for (var la = 1; la < 8; la++) { var ph = la / 8 * Math.PI, rr = Math.sin(ph) * r, y = Math.cos(ph) * r, cp = circlePts(rr, 32, y); for (var i = 0; i < 32; i++) pts.push(cp[i], cp[i + 1]); }
    for (var lo = 0; lo < 12; lo++) { var th = lo / 12 * Math.PI * 2; for (var j = 0; j < 16; j++) { var a0 = j / 16 * Math.PI, a1 = (j + 1) / 16 * Math.PI; pts.push(new THREE.Vector3(Math.sin(a0) * Math.cos(th) * r, Math.cos(a0) * r, Math.sin(a0) * Math.sin(th) * r), new THREE.Vector3(Math.sin(a1) * Math.cos(th) * r, Math.cos(a1) * r, Math.sin(a1) * Math.sin(th) * r)); } }
    g.add(segs(pts, op, c));
    g.add(new THREE.Mesh(new THREE.SphereGeometry(r * 0.98, 24, 16), fillMat(0.12, c)));
    return g;
  }
  function buildBodies() {
    var g = new THREE.Group(), P = SM.planet, M = SM.moon, S = SM.sun, B = SM.belt;
    ICE.copy(COL).lerp(HI, 0.55); // Bastion: an ice planet, paler than the amber
    var pl = wireSphere(P.r, ICE, 0.55); pl.position.y = P.r * 0.4; pl.rotation.z = 0.35; g.add(pl);
    var pg = sprite(P.r * 4.5, 0.35, ICE); pg.position.copy(pl.position); g.add(pg);
    g.add(segs([new THREE.Vector3(0, 0, 0), new THREE.Vector3(0, pl.position.y - P.r, 0)], 0.4));
    var ob = circle(M.orbit, 0.35, pl.position.y); ob.material = new THREE.LineDashedMaterial({ color: COL, transparent: true, opacity: 0.45, dashSize: 1.2, gapSize: 1, depthWrite: false }); ob.computeLineDistances(); g.add(ob);
    moon = wireSphere(M.r, ICE, 0.6); moon.userData.y = pl.position.y; g.add(moon);
    var sun = new THREE.Mesh(new THREE.IcosahedronGeometry(S.r, 2), fillMat(0.9)); sun.position.set(S.x, S.r * 0.6, S.z); g.add(sun);
    var sg = sprite(S.r * 7, 0.75); sg.position.copy(sun.position); g.add(sg);
    var sg2 = sprite(S.r * 16, 0.18); sg2.position.copy(sun.position); g.add(sg2);
    g.add(circle(Math.sqrt(S.x * S.x + S.z * S.z), 0.12)); // the line the sun sits on, as on an orbit chart
    // the belt: low poly rocks in a band round Bastion
    belt = new THREE.Group(); var rk = new THREE.IcosahedronGeometry(1, 0), rnd = rand(1204), dummy = new THREE.Object3D();
    var inst = new THREE.InstancedMesh(rk, fillMat(0.35), B.rocks), edges = [];
    for (var i = 0; i < B.rocks; i++) {
      var a = rnd() * Math.PI * 2, r = B.r0 + (rnd() + rnd()) / 2 * (B.r1 - B.r0), s = 0.25 + rnd() * rnd() * 1.4;
      dummy.position.set(Math.cos(a) * r, (rnd() - 0.5) * 2.4, Math.sin(a) * r); dummy.rotation.set(rnd() * 3, rnd() * 3, rnd() * 3); dummy.scale.set(s * (0.8 + rnd() * 0.6), s * (0.6 + rnd() * 0.4), s); dummy.updateMatrix();
      inst.setMatrixAt(i, dummy.matrix);
      if (s > 0.8) edges.push(dummy.position.clone());
    }
    belt.add(inst); belt.add(circle(B.r0, 0.12)); belt.add(circle(B.r1, 0.12));
    g.add(belt);
    return g;
  }
  function buildDot(p) {
    var g = new THREE.Group(), on = SpaceMapRules.clickable(p), c = on ? COL : new THREE.Color(0x8a8a8a);
    g.position.set(p.x, 0, p.z);
    g.add(segs([new THREE.Vector3(0, 0, 0), new THREE.Vector3(0, p.y, 0)], on ? 0.55 : 0.25, c));
    var base = circle(2.6, on ? 0.6 : 0.25, 0.05, c); g.add(base);
    var core = new THREE.Group(); core.position.y = p.y;
    var oct = new THREE.OctahedronGeometry(1.9, 0);
    core.add(new THREE.Mesh(oct, fillMat(on ? 0.45 : 0.15, c)));
    core.add(new THREE.LineSegments(new THREE.EdgesGeometry(oct), lineMat(on ? 0.95 : 0.4, c)));
    var ring = circle(3.6, on ? 0.7 : 0.2, 0, c); core.add(ring);
    var gl = sprite(on ? 11 : 4, on ? 0.35 : 0.08, c); core.add(gl);
    g.add(core);
    dots[p.id] = { group: g, core: core, ring: ring, glow: gl, place: p, on: on };
    return g;
  }
  function buildScene() {
    scene = new THREE.Scene();
    cam = new THREE.PerspectiveCamera(38, 2, 0.1, 2000);
    home = { pos: new THREE.Vector3(0, 128, 196), look: new THREE.Vector3(0, -4, 14) };
    cam.position.copy(home.pos); cam.lookAt(home.look); cam.userData.look = home.look.clone();
    scene.add(buildGrid()); scene.add(buildBodies());
    var ring = SpaceMapRules.place(SM, 'ring');
    if (ring) { // Ring Station set apart (R1204): a long dashed line out to it from Bastion
      var l = new THREE.Line(new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(0, 0.1, 0), new THREE.Vector3(ring.x, 0.1, ring.z)]), new THREE.LineDashedMaterial({ color: COL, transparent: true, opacity: 0.35, dashSize: 2.5, gapSize: 2, depthWrite: false }));
      l.computeLineDistances(); scene.add(l);
    }
    SM.places.forEach(function (p) { scene.add(buildDot(p)); });
  }

  // ---------- station holograms (low poly, from Laurent's descriptions, R1201) ----------
  function holoPart(group, geom, x, y, z, ry, op) {
    var m = new THREE.Mesh(geom, fillMat(op == null ? 0.1 : op)); m.material.blending = THREE.AdditiveBlending;
    var e = new THREE.LineSegments(new THREE.EdgesGeometry(geom, 25), lineMat(0.85));
    [m, e].forEach(function (o) { o.position.set(x || 0, y || 0, z || 0); o.rotation.y = ry || 0; group.add(o); });
    return m;
  }
  function box(w, h, d) { return new THREE.BoxGeometry(w, h, d); }
  function cyl(r0, r1, h, n) { return new THREE.CylinderGeometry(r0, r1, h, n || 8); }
  function annulus(r0, r1, h, n) {
    var s = new THREE.Shape(); s.absarc(0, 0, r1, 0, Math.PI * 2, false); var hole = new THREE.Path(); hole.absarc(0, 0, r0, 0, Math.PI * 2, true); s.holes.push(hole);
    var g = new THREE.ExtrudeGeometry(s, { depth: h, bevelEnabled: false, curveSegments: n || 36 }); g.rotateX(-Math.PI / 2); g.translate(0, -h / 2, 0); return g;
  }
  // The RIG: a maintenance outpost sitting on a huge asteroid
  function modelRig() {
    var g = new THREE.Group(), rock = new THREE.IcosahedronGeometry(5.6, 1), pos = rock.attributes.position, v = new THREE.Vector3();
    for (var i = 0; i < pos.count; i++) {
      v.fromBufferAttribute(pos, i);
      var k = Math.sin(Math.round(v.x * 10) * 12.9898 + Math.round(v.y * 10) * 78.233 + Math.round(v.z * 10) * 37.719) * 43758.5453, n = (k - Math.floor(k)) - 0.5; // same corner, same push: no torn faces
      v.multiplyScalar(1 + n * 0.32); v.x *= 1.35; v.y *= 0.72; if (v.y > 2.3) v.y = 2.3; // flattened top for the outpost
      pos.setXYZ(i, v.x, v.y, v.z);
    }
    rock.computeVertexNormals();
    holoPart(g, rock, 0, 0, 0, 0, 0.12);
    var top = 2.3;
    holoPart(g, box(3.2, 1.5, 2.2), 0.6, top + 0.75, 0.1);
    holoPart(g, box(1.7, 1.1, 1.7), -2.1, top + 0.55, 0.9, 0.3);
    holoPart(g, box(1.2, 0.8, 1.2), 2.9, top + 0.4, 1.4, -0.2);
    holoPart(g, cyl(0.32, 0.55, 4.6, 4), 2.4, top + 2.3, -1.1, Math.PI / 4); // the lattice tower
    holoPart(g, box(3.4, 0.22, 0.22), 1.2, top + 4.4, -1.1, 0.4);           // crane arm off the tower
    holoPart(g, cyl(0.05, 0.05, 1.6, 4), 1.2, top + 3.6, -0.6, 0.4);        // its hook line
    holoPart(g, cyl(1.4, 1.4, 0.16, 8), -1.6, top + 0.08, -1.5);            // landing pad
    holoPart(g, cyl(0.06, 0.06, 2.4, 4), 0.2, top + 2.7, 0.5);              // mast
    var dish = cyl(0.75, 0.12, 0.35, 8); dish.rotateZ(0.7); holoPart(g, dish, 0.2, top + 3.9, 0.5);
    var pipe = cyl(0.16, 0.16, 4.2, 6); pipe.rotateZ(Math.PI / 2); holoPart(g, pipe, -0.8, top + 0.2, 1.6, 0.15);
    var drill = cyl(0.5, 0.05, 2.2, 6); drill.rotateX(Math.PI); holoPart(g, drill, -3.6, top - 0.2, -0.6); // a drill head bitten into the rock
    return g;
  }
  // Ring Station: like its blueprint (sketches/ring-station): two rings, a spine through the hub, engine pods north and south,
  // and two prongs (north-east and south-west) out to the hangars, two at the end of each
  function modelRing() {
    var g = new THREE.Group();
    holoPart(g, annulus(6.3, 7.0, 0.7, 48), 0, 0, 0, 0, 0.08);
    holoPart(g, annulus(3.6, 4.3, 1.0, 40), 0, 0, 0, 0, 0.12);
    holoPart(g, cyl(1.0, 1.0, 1.3, 12), 0, 0, 0);
    holoPart(g, box(0.6, 0.6, 7.2), 0, 0, 0);
    holoPart(g, cyl(1.2, 1.2, 1.2, 10), 0.3, 0, -5.4); holoPart(g, cyl(1.2, 1.2, 1.2, 10), -0.3, 0, 5.4);
    holoPart(g, box(2.6, 1.3, 2.6), 5.5, 0, 1.0);    // the Research Facility block on the east
    holoPart(g, box(1.8, 1.1, 3.0), -5.1, 0, -1.4);  // water, oxygen and waste processing on the west
    [1, -1].forEach(function (sg) { // sg 1: north-east prong, -1: south-west
      var a = -sg * Math.PI / 4; // along the diagonal
      holoPart(g, box(0.8, 0.8, 4.4), sg * 3.9, 0, -sg * 3.9, a);
      [[6.1, -7.6], [7.6, -6.1]].forEach(function (h) {
        var hx = sg * h[0], hz = sg * h[1];
        holoPart(g, box(0.45, 0.45, 2.4), (sg * 5.5 + hx) / 2, 0, (-sg * 5.5 + hz) / 2, Math.atan2(hx - sg * 5.5, hz + sg * 5.5));
        holoPart(g, box(1.7, 1.1, 1.7), hx, 0, hz, Math.PI / 4);
      });
    });
    g.rotation.x = 0.5; // tipped toward the camera so the rings read
    return g;
  }
  // Asclepius: a large blocky station with a large open bay that lets the shuttles in
  function modelAsclepius() {
    var g = new THREE.Group(), H = 5, W = 11, BW = 5.6, BH = 3.4, SW = (W - BW) / 2; // hull height and width; bay width and height; side width
    holoPart(g, box(W, H, 3), 0, 0, -2);                          // the back of the hull
    holoPart(g, box(SW, H, 4.4), -(BW + SW) / 2, 0, 1.7);         // the bay's left side
    holoPart(g, box(SW, H, 4.4), (BW + SW) / 2, 0, 1.7);          // the bay's right side
    holoPart(g, box(BW, H - BH, 4.4), 0, BH / 2, 1.7);            // over the bay
    holoPart(g, box(7, 1.6, 4.6), 0, H / 2 + 0.8, -1.2);          // upper decks
    holoPart(g, box(3.4, 1.2, 2.8), -0.8, H / 2 + 2.2, -1.6);
    holoPart(g, box(2, 2.8, 3.4), -W / 2 - 1, -0.6, -1.2); holoPart(g, box(2, 2.8, 3.4), W / 2 + 1, -0.6, -1.2); // side pods
    holoPart(g, box(W, 0.8, 0.8), 0, -H / 2 - 0.4, -2);
    holoPart(g, cyl(0.06, 0.06, 3, 4), 2, H / 2 + 3.0, -2); holoPart(g, cyl(0.06, 0.06, 2, 4), -2.6, H / 2 + 2.6, -0.6);
    // the open bay, drawn brighter: its mouth, its back wall, and approach lines out of it
    var w = BW / 2, top = -H / 2 + BH, bot = -H / 2, z0 = 3.9, z1 = -0.5;
    function rect(z) { return [new THREE.Vector3(-w, bot, z), new THREE.Vector3(w, bot, z), new THREE.Vector3(w, bot, z), new THREE.Vector3(w, top, z), new THREE.Vector3(w, top, z), new THREE.Vector3(-w, top, z), new THREE.Vector3(-w, top, z), new THREE.Vector3(-w, bot, z)]; }
    g.add(segs(rect(z0), 1)); g.add(segs(rect(z1), 0.6));
    var guide = []; for (var i = 1; i <= 5; i++) guide.push(new THREE.Vector3(-w + 0.4, bot, z0 + i * 1.2), new THREE.Vector3(w - 0.4, bot, z0 + i * 1.2));
    g.add(segs(guide, 0.45));
    return g;
  }
  var MODELS = { rig: modelRig, ring: modelRing, asclepius: modelAsclepius };
  function buildHolo(p) {
    var outer = new THREE.Group(), g = (MODELS[p.model] || modelRig)(), size = new THREE.Box3().setFromObject(g).getSize(new THREE.Vector3());
    var s = 11 / Math.max(size.x, size.y, size.z); g.scale.setScalar(s);
    var bb = new THREE.Box3().setFromObject(g); g.position.y -= bb.min.y; // stands on the projector
    var spin = new THREE.Group(); spin.add(g); outer.add(spin); outer.userData.spin = spin; outer.userData.h = bb.max.y - bb.min.y;
    outer.add(circle(5.5, 0.5, 0)); outer.add(circle(6.6, 0.25, 0)); // the projector rings under it
    var scan = circle(6.2, 0.5, 0); outer.add(scan); outer.userData.scan = scan;
    outer.position.set(p.x, p.y - 2, p.z);
    return outer;
  }
  function dropHolo() {
    if (!view.holo) return;
    scene.remove(view.holo);
    view.holo.traverse(function (o) { if (o.geometry) o.geometry.dispose(); if (o.material) o.material.dispose(); });
    view.holo = null;
  }

  // ---------- DOM ----------
  function el(tag, cls, html) { var e = document.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; return e; }
  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function buildDom() {
    wrap = el('div', 'smWrap'); canvas = el('canvas', 'smCanvas'); labels = el('div', 'smLabels');
    panel = el('div', 'smPanel', '<div class="smKicker">DESTINATION</div><div class="smTitle"></div>' +
      '<div class="smBtns"><button type="button" class="big smStart">START RAID</button><button type="button" class="smBack">BACK TO MAP</button></div>');
    wrap.appendChild(canvas); wrap.appendChild(labels); wrap.appendChild(panel);
    SM.places.forEach(function (p) {
      var on = SpaceMapRules.clickable(p), b = el('button', 'smDot' + (on ? '' : ' off'), '<span class="smPip"></span><span class="smName">' + esc(p.name.toUpperCase()) + '<small>' + SpaceMapRules.tag(p) + '</small></span>');
      b.type = 'button'; b.dataset.place = p.id; if (!on) { b.disabled = true; b.title = p.name + ': no signal'; } else b.title = p.name;
      b.onmouseenter = function () { hover(p.id); }; b.onmouseleave = function () { hover(null); }; b.onfocus = b.onmouseenter; b.onblur = b.onmouseleave;
      b.onclick = function () { if (on && !SpaceMapRules.locked(p, opts.save)) zoomIn(p.id); };
      labels.appendChild(b); dots[p.id].label = b;
    });
    var bl = el('div', 'smBody', esc((SM.planet.name || '').toUpperCase())); labels.appendChild(bl); home.planetLabel = bl;
    panel.querySelector('.smBack').onclick = zoomOut;
    panel.querySelector('.smStart').onclick = function () { if (view.mode === 'in' && view.k >= 1 && opts.onStart) opts.onStart(view.place); };
    wrap.addEventListener('keydown', function (e) { if (e.key === 'Escape' && view.mode !== 'map') { e.stopPropagation(); zoomOut(); } });
  }
  var hovered = null;
  function hover(id) { hovered = id; }

  // ---------- zoom ----------
  function ease(k) { return k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2; }
  function camFor(p) {
    var look = new THREE.Vector3(p.x, p.y + 3.2, p.z), dir = home.pos.clone().sub(home.look).normalize();
    return { pos: look.clone().add(dir.multiplyScalar(25)).add(new THREE.Vector3(-4, 0, 0)), look: look.add(new THREE.Vector3(-3.5, 0, 0)) };
  }
  function zoomIn(id) {
    var p = SpaceMapRules.place(SM, id); if (!SpaceMapRules.clickable(p) || SpaceMapRules.locked(p, opts.save) || view.mode !== 'map') return;
    view.place = p; view.mode = 'in'; view.k = 0; view.rise = 0;
    view.from = { pos: cam.position.clone(), look: cam.userData.look.clone() }; view.to = camFor(p);
    dropHolo(); view.holo = buildHolo(p); view.holo.scale.set(1, 0.001, 1); scene.add(view.holo);
    panel.querySelector('.smTitle').textContent = p.name.toUpperCase();
    wrap.classList.add('zoomed'); hover(null);
    if (window.Sfx && Sfx.mapZoom) Sfx.mapZoom(SM.zoomTime, SM.holoRise); // 2026-11-22 (Laurent): the zoom-in sound (CONFIG.audio.foley.mapZoom)
  }
  function zoomOut() {
    if (view.mode !== 'in') return;
    var padOn = typeof UI !== 'undefined' && UI.padEl && UI.padEl() && wrap.contains(UI.padEl()), back = view.place && dots[view.place.id];
    view.mode = 'out'; view.k = 0; view.from = { pos: cam.position.clone(), look: cam.userData.look.clone() }; view.to = home;
    wrap.classList.remove('zoomed', 'ready');
    if (padOn && back) UI.padTo(back.label); // the pad highlight goes back to the dot it came from
  }
  function pipAt(btn) { var r = btn.querySelector('.smPip').getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; }
  function stepDot(from, dir) {
    var c = pipAt(from), vx = dir === 'right' ? 1 : dir === 'left' ? -1 : 0, vy = dir === 'down' ? 1 : dir === 'up' ? -1 : 0, best = null, bestS = Infinity;
    Object.keys(dots).forEach(function (id) {
      var b = dots[id].label; if (b === from || b.style.visibility === 'hidden') return;
      var q = pipAt(b), dx = q.x - c.x, dy = q.y - c.y, along = dx * vx + dy * vy, side = Math.abs(dx * vy - dy * vx);
      if (along <= 4 || side > along * 2.5) return; // roughly that way
      var sc = along + side * 1.5; if (sc < bestS) { bestS = sc; best = b; }
    });
    return best;
  }
  // Gamepad (2026-11-22): UI.padNav steps the dots and the panel buttons like any HUB button (A picks); here only B = BACK TO MAP.
  // Called from game.js before the HUB's own pad handling; true = used.
  function pad(u) {
    if (!u || !wrap || !wrap.isConnected || wrap.offsetParent === null) return false;
    if (view.mode === 'in' && u.bPressed) { zoomOut(); return true; }
    var f = UI.padEl && UI.padEl(), free = !f || !f.isConnected || f.offsetParent === null;
    if (!free && u.nav && view.mode === 'map' && f.classList.contains('smDot')) { // dot to dot by where the dots are on screen
      var next = stepDot(f, u.nav);
      if (next) { UI.padTo(next); return true; }
      return u.nav === 'left' || u.nav === 'right'; // no dot that way: left and right stay put, up and down leave the map (tabs, TEST MAPS)
    }
    if (free && (u.nav || u.a)) { // the first touch on the RAID tab lands on a dot (the map loaded now, else The RIG), or on START RAID when zoomed in
      if (view.mode === 'map') { var p = SpaceMapRules.byFile(SM, typeof MapPick !== 'undefined' && MapPick.current()) || SpaceMapRules.place(SM, 'rig') || SM.places.filter(SpaceMapRules.clickable)[0]; if (p && dots[p.id]) { UI.padTo(dots[p.id].label); return true; } }
      else if (wrap.classList.contains('ready')) { UI.padTo(panel.querySelector('.smStart')); return true; }
    }
    return false;
  }

  // ---------- loop ----------
  var v3 = new THREE.Vector3();
  function size() {
    var w = wrap.clientWidth, h = wrap.clientHeight; if (!w || !h) return;
    if (canvas.width !== Math.round(w * renderer.getPixelRatio()) || canvas.height !== Math.round(h * renderer.getPixelRatio())) { renderer.setSize(w, h, false); cam.aspect = w / h; cam.updateProjectionMatrix(); }
  }
  function place2d(obj, pos, w, h) {
    v3.copy(pos).project(cam);
    obj.style.transform = 'translate(' + ((v3.x * 0.5 + 0.5) * w).toFixed(1) + 'px,' + ((-v3.y * 0.5 + 0.5) * h).toFixed(1) + 'px)';
    obj.style.visibility = v3.z < 1 ? '' : 'hidden';
  }
  function frame(now) {
    if (!wrap || !wrap.isConnected || wrap.offsetParent === null) { running = false; return; }
    requestAnimationFrame(frame);
    var dt = Math.min(0.05, last ? (now - last) / 1000 : 0); last = now; t += dt;
    size();
    sweep.rotation.y -= SM.sweep * dt; belt.rotation.y += SM.belt.turn * dt;
    var ma = t * SM.moon.turn; moon.position.set(Math.cos(ma) * SM.moon.orbit, moon.userData.y, Math.sin(ma) * SM.moon.orbit); moon.rotation.y = t * 0.2;
    Object.keys(dots).forEach(function (id) {
      var d = dots[id], h = id === hovered || (view.mode === 'map' && d.label && d.label.classList.contains('padFocus')), pk = view.place && view.place.id === id && view.mode !== 'map';
      d.core.rotation.y += dt * (h ? 2.2 : 0.7);
      var pulse = d.on ? 1 + Math.sin(t * 2.4 + d.place.x) * 0.12 : 1;
      d.core.scale.setScalar((h ? 1.45 : 1) * (pk ? Math.max(0.001, 1 - view.k * 1.4) : 1));
      d.ring.scale.setScalar(pulse * (h ? 1.25 : 1));
      d.glow.material.opacity = d.on ? (h ? 0.7 : 0.35) : 0.08;
    });
    if (view.mode !== 'map') {
      view.k = Math.min(1, view.k + dt / SM.zoomTime); var e = ease(view.k);
      cam.position.lerpVectors(view.from.pos, view.to.pos, e); cam.userData.look.lerpVectors(view.from.look, view.to.look, e);
      if (view.mode === 'in') {
        if (view.k > 0.45) view.rise = Math.min(1, view.rise + dt / SM.holoRise);
        if (view.k >= 1 && view.rise >= 1 && !wrap.classList.contains('ready')) {
          wrap.classList.add('ready');
          var f = typeof UI !== 'undefined' && UI.padEl && UI.padEl(); if (f && wrap.contains(f)) UI.padTo(panel.querySelector('.smStart')); // a pad pick lands on START RAID
        }
      } else {
        view.rise = Math.max(0, view.rise - dt / (SM.holoRise * 0.5));
        if (view.k >= 1) { view.mode = 'map'; view.place = null; dropHolo(); }
      }
      if (view.holo) {
        var r = ease(view.rise); view.holo.scale.set(1, Math.max(0.001, r), 1); view.holo.userData.spin.rotation.y += SM.holoTurn * dt;
        view.holo.traverse(function (o) { if (o.material && o.material.userData.op == null) o.material.userData.op = o.material.opacity; if (o.material) o.material.opacity = o.material.userData.op * (0.25 + 0.75 * r) * (0.92 + Math.sin(t * 23) * 0.04 + (Math.random() < 0.015 ? -0.3 : 0)); });
        var sc = view.holo.userData.scan; sc.position.y = (0.5 + 0.5 * Math.sin(t * 1.6)) * view.holo.userData.h;
      }
    }
    cam.lookAt(cam.userData.look);
    var w = wrap.clientWidth, hh = wrap.clientHeight;
    Object.keys(dots).forEach(function (id) { var d = dots[id]; v3.set(d.place.x, d.place.y, d.place.z); place2d(d.label, v3, w, hh); });
    place2d(home.planetLabel, v3.set(0, 0, SM.planet.r + 4), w, hh); // under the planet, on the grid
    renderer.render(scene, cam);
  }

  // ---------- public ----------
  function init() {
    if (renderer) return true;
    if (typeof THREE === 'undefined') return false;
    SM = CONFIG.hub.spaceMap; COL = cssRgb('--uiR', COL); HI = cssRgb('--uiHiR', HI);
    buildScene(); buildDom();
    try { renderer = new THREE.WebGLRenderer({ canvas: canvas, antialias: true, alpha: true }); } catch (e) { console.warn('SpaceMap: no WebGL', e); renderer = null; return false; }
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2)); renderer.setClearColor(0x000000, 0);
    return true;
  }
  function mount(host, o) {
    if (!host) return;
    opts = o || {};
    if (!init()) { host.innerHTML = '<div class="hubNote">The space map needs WebGL.</div>'; return; }
    host.appendChild(wrap);
    locks();
    if (!running) { running = true; last = 0; requestAnimationFrame(frame); }
  }
  // 2026-11-26 (R1539): each dot's LOCKED state from the save given to mount (opts.save); a locked dot reads like a NO SIGNAL one
  function locks() {
    SM.places.forEach(function (p) {
      var b = dots[p.id] && dots[p.id].label; if (!b || !SpaceMapRules.clickable(p)) return;
      var shut = SpaceMapRules.locked(p, opts.save), sm = b.querySelector('small');
      b.classList.toggle('off', shut); b.disabled = shut; b.title = p.name + (shut ? ': locked' : '');
      if (sm) sm.textContent = SpaceMapRules.tagFor(p, opts.save);
    });
    if (view.mode !== 'map' && view.place && SpaceMapRules.locked(view.place, opts.save)) reset();
  }
  function reset() { // back to the overview at once (after a raid)
    if (!renderer) return;
    dropHolo(); view.mode = 'map'; view.place = null; view.k = 0; view.rise = 0; cam.position.copy(home.pos); cam.userData.look = home.look.clone();
    wrap.classList.remove('zoomed', 'ready');
  }
  // 2026-11-22: a picture of the map as it is now (the hologram, zoomed in) for the loading screen; null without WebGL
  // Drawn at the window's shape (the map panel is wider than the screen); x, y = where the hologram's middle is, 0 to 1 across and down.
  function snapshot(q) {
    if (!renderer || !scene) return null;
    var ow = wrap.clientWidth, oh = wrap.clientHeight, W = window.innerWidth || 1280, H = window.innerHeight || 720, k = Math.min(1, 1600 / W), out = null;
    try {
      renderer.setSize(Math.round(W * k), Math.round(H * k), false); cam.aspect = W / H; cam.updateProjectionMatrix(); cam.lookAt(cam.userData.look);
      if (view.holo) view.holo.visible = false; // the loading screen turns its own copy of the model (turntable); not twice
      renderer.render(scene, cam);
      if (view.holo) view.holo.visible = true;
      out = { url: canvas.toDataURL('image/jpeg', q || 0.82), x: 0.5, y: 0.5 };
      if (view.holo) { v3.copy(view.holo.position); v3.y += view.holo.userData.h * 0.5; v3.project(cam); out.x = +(v3.x * 0.5 + 0.5).toFixed(3); out.y = +(-v3.y * 0.5 + 0.5).toFixed(3); }
    } catch (e) { out = null; }
    if (ow && oh) { renderer.setSize(ow, oh, false); cam.aspect = ow / oh; cam.updateProjectionMatrix(); renderer.render(scene, cam); }
    return out;
  }
  // 2026-11-22 (Laurent): the station hologram from the zoomed-in view, drawn at `frames` angles into one picture (a grid, `cols`
  // across, each `size` px, on black) for the loading screen to turn with CSS while the next page loads. null for a place without a model.
  function turntable(id, o) {
    o = o || {}; if (!init()) return null;
    var p = SpaceMapRules.place(SM, id); if (!p || !MODELS[p.model]) return null;
    var N = o.frames || 128, cols = o.cols || 16, rows = Math.ceil(N / cols), S = o.size || 360, out = null;
    var holo = buildHolo(p); holo.position.set(0, 0, 0); holo.remove(holo.userData.scan);
    var sc = new THREE.Scene(); sc.add(holo);
    var sph = new THREE.Box3().setFromObject(holo).getBoundingSphere(new THREE.Sphere());
    var c = new THREE.PerspectiveCamera(30, 1, 0.1, 1000), dir = home.pos.clone().sub(home.look).normalize(); // the same angle as the zoomed-in view
    c.position.copy(sph.center).add(dir.multiplyScalar(sph.radius / Math.sin(15 * Math.PI / 180) * 0.94)); c.lookAt(sph.center);
    var ow = canvas.width, oh = canvas.height, pr = renderer.getPixelRatio();
    try {
      var sheet = document.createElement('canvas'); sheet.width = cols * S; sheet.height = rows * S;
      var g = sheet.getContext('2d'); g.fillStyle = '#000'; g.fillRect(0, 0, sheet.width, sheet.height);
      renderer.setPixelRatio(1); renderer.setSize(S, S, false);
      for (var i = 0; i < N; i++) {
        holo.userData.spin.rotation.y = -i / N * Math.PI * 2; // same way round as on the map
        renderer.render(sc, c); g.drawImage(canvas, (i % cols) * S, Math.floor(i / cols) * S);
      }
      out = { url: sheet.toDataURL('image/jpeg', o.quality || 0.8), frames: N, cols: cols, rows: rows };
    } catch (e) { out = null; }
    renderer.setPixelRatio(pr); if (ow && oh) renderer.setSize(ow / pr, oh / pr, false);
    holo.traverse(function (m) { if (m.geometry) m.geometry.dispose(); if (m.material) m.material.dispose(); });
    return out;
  }
  function state() { return { mode: view.mode, place: view.place && view.place.id, k: +view.k.toFixed(2), rise: +view.rise.toFixed(2), running: running, ready: !!(wrap && wrap.classList.contains('ready')), calls: renderer ? renderer.info.render.calls : 0, tris: renderer ? renderer.info.render.triangles : 0 }; }
  return { mount: mount, reset: reset, snapshot: snapshot, turntable: turntable, zoomIn: zoomIn, zoomOut: zoomOut, pad: pad, state: state };
})();
