// Egg Cluster model (milestone E1, 2026-11-19). Design: brief v2.13 section 4, Centipedes, Egg Clusters (R829 to R846);
// plan egg-cluster-build-plan.md. Numbers and colours in CONFIG.eggClusters.cluster (placeholders until Laurent picks).
//
// EggClusterModel.make(look, { place: 'floor' | 'ceiling', state: 'whole' | 'burst' | 'burnt', seed, mats }) -> THREE.Group
//   Origin on the surface it is stuck to. Floor: the cluster rises along +y. Ceiling: it hangs down along -y (the
//   group is built "out from the surface" and turned over), longer and narrower, with strands of glue under it.
//   One mesh per material (3 to 5 draw calls), named by its key (egg, eggInside, glue, case, goo, char, ember).
//   userData: { look, place, state, tris, draws, across, height (metres out from the surface), meshes }
// Looks (Claude's options for Laurent to pick, R839; no reference given):
//   A Clutch:      a mound of round eggs packed in rings on a pad of dark glue.
//   B Pod bundle:  long capsule eggs standing in a tight bundle, splayed out, glued at the foot by a collar.
//   C Ootheca:     a ridged leathery case with rows of egg bumps pushing through it.
// States: whole; burst (the eggs torn open, empty, a slick of goo and shell bits around); burnt (shrivelled and
// charred, a few embers, nothing hatched: R830).
var EggClusterModel = (function () {
  var KEYS = ['egg', 'eggInside', 'glue', 'case', 'goo', 'char', 'ember'];
  var OPTIONS = [
    { id: 'A', name: 'Clutch' },
    { id: 'B', name: 'Pod bundle' },
    { id: 'C', name: 'Ootheca' }
  ];
  var V = function (x, y, z) { return new THREE.Vector3(x, y, z); };
  var UP = V(0, 1, 0);

  function rng(seed) { // mulberry32: the same seed gives the same cluster
    var a = (seed >>> 0) || 1;
    return function () { a |= 0; a = a + 0x6D2B79F5 | 0; var t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  }

  function mats() {
    var c = CONFIG.eggClusters.cluster.colours, out = {};
    out.egg = new THREE.MeshPhongMaterial({ color: c.egg, shininess: 38, specular: 0x2e2e28 });             // wet, smooth
    out.eggInside = new THREE.MeshPhongMaterial({ color: c.eggInside, shininess: 40, specular: 0x302820, side: THREE.BackSide });
    out.glue = new THREE.MeshPhongMaterial({ color: c.glue, shininess: 90, specular: 0x4a4a46 });
    out['case'] = new THREE.MeshPhongMaterial({ color: c['case'], shininess: 14, specular: 0x1e1e1e, flatShading: true });
    out.goo = new THREE.MeshPhongMaterial({ color: c.goo, shininess: 80, specular: 0x3a3a30, transparent: true, opacity: 0.78, depthWrite: false });
    out['char'] = new THREE.MeshPhongMaterial({ color: c['char'], shininess: 4, specular: 0x0a0a0a, flatShading: true });
    out.ember = new THREE.MeshBasicMaterial({ color: c.ember });
    KEYS.forEach(function (k) { out[k].name = 'egg-cluster-' + k; });
    return out;
  }

  // ---- Geometry helpers ----
  // An ellipsoid with half sizes (rx, ry, rz) about its own axes, its +y turned to dir, centred at c. Smooth normals.
  // open > 0: the top cap is missing (a torn egg), open = the angle from the tip left open (radians).
  function egg(c, rx, ry, rz, dir, ws, hs, open, jitter, rand) {
    var g = open > 0 ? new THREE.SphereGeometry(1, ws, hs, 0, Math.PI * 2, open, Math.PI - open) : new THREE.SphereGeometry(1, ws, hs);
    if (open > 0) tear(g, open, rand);
    g.scale(rx, ry, rz);
    if (jitter) wrinkle(g, jitter, rand);
    g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(UP, dir.clone().normalize()));
    g.translate(c.x, c.y, c.z);
    g.computeVertexNormals();
    return g.toNonIndexed();
  }
  // Ragged rim on a torn egg: the top ring of vertices pushed up and down at random
  function tear(g, open, rand) {
    var p = g.attributes.position, v = V(0, 0, 0), rimY = Math.cos(open);
    for (var i = 0; i < p.count; i++) {
      v.fromBufferAttribute(p, i);
      if (v.y > rimY - 0.02) { var k = 1 + (rand() - 0.5) * 0.5; p.setXYZ(i, v.x * (0.9 + rand() * 0.2), v.y * k, v.z * (0.9 + rand() * 0.2)); }
    }
  }
  // Shrivel: every vertex moved in or out a little (burnt eggs)
  function wrinkle(g, amt, rand) {
    var p = g.attributes.position, seen = {}, v = V(0, 0, 0);
    for (var i = 0; i < p.count; i++) {
      v.fromBufferAttribute(p, i);
      var key = Math.round(v.x * 1e4) + ',' + Math.round(v.y * 1e4) + ',' + Math.round(v.z * 1e4); // same point, same push (no cracks)
      var k = seen[key] !== undefined ? seen[key] : (seen[key] = 1 - amt * rand());
      p.setXYZ(i, v.x * k, v.y * k, v.z * k);
    }
  }
  function blob(c, r, sc, detail, rand, lumpy) {
    var g = new THREE.IcosahedronGeometry(r, detail);
    if (lumpy) wrinkle(g, lumpy, rand);
    g.scale(sc[0], sc[1], sc[2]); g.translate(c.x, c.y, c.z);
    g.computeVertexNormals();
    return g.toNonIndexed();
  }
  function rod(a, b, r0, r1, sides) { // a tapered strand from a to b
    var d = new THREE.Vector3().subVectors(b, a), len = d.length();
    var g = new THREE.CylinderGeometry(r1, r0, len, sides || 4, 1, true);
    g.translate(0, len / 2, 0);
    g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(UP, d.normalize()));
    g.translate(a.x, a.y, a.z);
    g.computeVertexNormals();
    return g.toNonIndexed();
  }
  function knob(c, r) { var g = new THREE.OctahedronGeometry(r, 0); g.translate(c.x, c.y, c.z); g.computeVertexNormals(); return g.toNonIndexed(); }
  function shard(c, s, rand) { // a curved bit of torn shell lying on the surface
    var g = new THREE.SphereGeometry(s, 3, 2, rand() * 6, 1.2, 0.3, 0.9);
    g.rotateX((rand() - 0.5) * 2.4); g.rotateY(rand() * 6.3); g.translate(c.x, c.y + 0.004, c.z);
    g.computeVertexNormals();
    return g.toNonIndexed();
  }
  function puddle(r, rand, y, ring) { // a flat, ragged slick of goo
    var n = 18, pts = [V(0, y, 0)], k = [];
    for (var i = 0; i < n; i++) k.push(ring ? 1 : 0.45 + rand() * 0.75);
    for (var j0 = 0; j0 <= n; j0++) {
      if (j0 === n) { pts.push(pts[1].clone()); break; }
      var a = j0 / n * Math.PI * 2, rr = r * (k[j0] * 0.6 + (k[(j0 + 1) % n] + k[(j0 + n - 1) % n]) * 0.2); // ragged, not spiky
      pts.push(V(Math.cos(a) * rr, y, Math.sin(a) * rr));
    }
    var pos = [];
    for (var j = 1; j < pts.length - 1; j++) pos.push(pts[0].x, y, pts[0].z, pts[j + 1].x, y, pts[j + 1].z, pts[j].x, y, pts[j].z);
    var g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.computeVertexNormals();
    return g;
  }
  // A lathe about +y: profile [[r, h], ...] from the surface out. ridges: bumps per unit of h; open: a slit on the
  // +z side (radians), for the torn case
  function lathe(profile, sides, ridges, ridgeAmt, open) {
    var pts = [];
    profile.forEach(function (p) { var r = p[0] * (1 + (ridges ? ridgeAmt * Math.abs(Math.sin(p[1] * ridges * Math.PI)) : 0)); pts.push(new THREE.Vector2(Math.max(0.001, r), p[1])); });
    var g = open ? new THREE.LatheGeometry(pts, sides, open / 2 + Math.PI / 2, Math.PI * 2 - open) : new THREE.LatheGeometry(pts, sides);
    g.computeVertexNormals();
    return g.toNonIndexed();
  }
  function merge(geos) {
    var out = new THREE.BufferGeometry(), pos = [], nor = [];
    geos.forEach(function (g) { pos.push.apply(pos, g.attributes.position.array); nor.push.apply(nor, g.attributes.normal.array); });
    out.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    out.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
    return out;
  }

  // ---- Looks. Each fills parts[key] with geometry "out from the surface" (+y). hang: built for a ceiling ----
  // A Clutch: rings of round eggs on a glue pad; on a ceiling the mound sags into a hanging bunch
  function clutch(P, o) {
    var C = o.C, R = C.across / 2, H = C.height, rand = o.rand, hang = o.hang, burst = o.state === 'burst', burnt = o.state === 'burnt';
    var rings = [{ n: 8, r: 0.72, h: 0.18 }, { n: 5, r: 0.4, h: 0.5 }, { n: 3, r: 0.13, h: 0.78 }];
    var er = 0.05, eggs = [];
    rings.forEach(function (rg, ri) {
      for (var i = 0; i < rg.n; i++) {
        var a = (i + (ri % 2) * 0.5) / rg.n * Math.PI * 2 + (rand() - 0.5) * 0.3;
        var rr = rg.r * R * (hang ? 0.8 : 1) * (0.92 + rand() * 0.16), h = rg.h * H * (hang ? 1.25 : 1) * (0.9 + rand() * 0.2);
        var c = V(Math.cos(a) * rr, h, Math.sin(a) * rr);
        var dir = V(c.x, (hang ? 1.6 : 0.8) * c.y + 0.03, c.z).normalize();         // long axis out from the mound's centre
        eggs.push({ c: c, dir: dir, s: 0.9 + rand() * 0.25 });
      }
    });
    eggs.forEach(function (e) {
      var rx = er * e.s, ry = er * 1.3 * e.s;
      if (burst) { P.egg.push(egg(e.c, rx, ry, rx, e.dir, 7, 5, 0.95 + rand() * 0.5, 0, rand)); P.eggInside.push(egg(e.c, rx * 0.98, ry * 0.98, rx * 0.98, e.dir, 7, 5, 1.1, 0, rand)); }
      else if (burnt) P['char'].push(egg(e.c, rx * 0.82, ry * 0.75, rx * 0.82, e.dir, 6, 4, 0, 0.18, rand));
      else P.egg.push(egg(e.c, rx, ry, rx, e.dir, 7, 5, 0, 0, rand));
    });
    var glueKey = burnt ? 'char' : 'glue';
    P[glueKey].push(blob(V(0, 0.01, 0), R * 0.85, [1, H * 0.55 / (R * 0.85), 1], 1, rand, 0.15));   // the pad
    P[glueKey].push(blob(V(0, H * 0.4, 0), R * 0.45, [1, 1.1, 1], 1, rand, 0.2));                   // the core between the eggs
    extras(P, o, R, H * (hang ? 1.25 : 1));
  }
  // B Pod bundle: capsules standing in two rings, splayed out, a collar of glue round their feet
  function bundle(P, o) {
    var C = o.C, R = C.across / 2, H = C.height, rand = o.rand, hang = o.hang, burst = o.state === 'burst', burnt = o.state === 'burnt';
    var rings = [{ n: 4, r: 0.08, tilt: 0.12 }, { n: 10, r: 0.2, tilt: hang ? 0.3 : 0.5 }];
    rings.forEach(function (rg, ri) {
      for (var i = 0; i < rg.n; i++) {
        var a = (i + ri * 0.5) / rg.n * Math.PI * 2 + (rand() - 0.5) * 0.25, t = rg.tilt * (0.85 + rand() * 0.3);
        var dir = V(Math.cos(a) * Math.sin(t), Math.cos(t), Math.sin(a) * Math.sin(t));
        var len = H * (hang ? 0.62 : 0.5) * (ri ? 0.85 + rand() * 0.2 : 1.05 + rand() * 0.1), rx = 0.028 * (0.9 + rand() * 0.2);
        var foot = V(Math.cos(a) * rg.r * R * (hang ? 0.8 : 1), 0.03, Math.sin(a) * rg.r * R * (hang ? 0.8 : 1));
        var c = foot.clone().addScaledVector(dir, len);
        if (burst) { P.egg.push(egg(c, rx, len, rx, dir, 6, 6, 0.8 + rand() * 0.4, 0, rand)); P.eggInside.push(egg(c, rx * 0.97, len * 0.97, rx * 0.97, dir, 6, 6, 0.9, 0, rand)); }
        else if (burnt) P['char'].push(egg(c, rx * 0.8, len * 0.85, rx * 0.8, dir, 5, 5, 0, 0.2, rand));
        else P.egg.push(egg(c, rx, len, rx, dir, 6, 6, 0, 0, rand));
      }
    });
    var glueKey = burnt ? 'char' : 'glue';
    P[glueKey].push(lathe([[R * 0.55, 0], [R * 0.5, 0.03], [R * 0.36, H * 0.2], [R * 0.2, H * 0.32], [R * 0.05, H * 0.36]], 9, 0, 0, 0)); // the collar
    P[glueKey].push(blob(V(0, 0.005, 0), R * 0.62, [1, 0.08, 1], 1, rand, 0.25));                     // glue smeared round it
    extras(P, o, R * 0.8, H * (hang ? 1.25 : 1));
  }
  // C Ootheca: a ridged case. Floor: a long low lump lying on its side. Ceiling: a teardrop hanging straight down.
  function ootheca(P, o) {
    var C = o.C, R = C.across / 2, H = C.height, rand = o.rand, hang = o.hang, burst = o.state === 'burst', burnt = o.state === 'burnt';
    var caseKey = burnt ? 'char' : 'case', g, bumps = [];
    var nb = (C.eggs && C.eggs.C) || 12;
    if (hang) {
      var L = H * 1.3, prof = [];
      for (var i = 0; i <= 10; i++) { var t = i / 10; prof.push([R * 0.42 * Math.sin(Math.PI * Math.pow(t, 0.75)) * (t < 0.08 ? 0.8 : 1), t * L]); }
      g = lathe(prof, 9, 4.5 / L, 0.1, burst ? 1.4 : 0);
      for (var b = 0; b < nb; b++) {
        var tt = 0.25 + 0.6 * ((b % 4) / 3), a = Math.floor(b / 4) / Math.ceil(nb / 4) * Math.PI * 2 + (b % 2) * 0.4;
        var rr = R * 0.42 * Math.sin(Math.PI * Math.pow(tt, 0.75)), c = V(Math.cos(a) * rr * 0.92, tt * L, Math.sin(a) * rr * 0.92);
        bumps.push({ c: c, dir: V(Math.cos(a), 0, Math.sin(a)) });
      }
    } else {
      var LL = R * 1.9, prof2 = [];
      for (var j = 0; j <= 10; j++) { var u = j / 10; prof2.push([H * 0.62 * Math.pow(Math.sin(Math.PI * u), 0.6), u * LL - LL / 2]); }
      g = lathe(prof2, 9, 5 / LL, 0.09, burst ? 1.6 : 0);
      g.rotateZ(-Math.PI / 2);                   // lying along x
      if (burst) g.rotateX(Math.PI);             // the slit to the top
      g.scale(1, 0.85, 0.8); g.translate(0, H * 0.4, 0);
      g.computeVertexNormals();
      for (var k = 0; k < nb; k++) {
        var side = k % 2 ? 1 : -1, x = ((Math.floor(k / 2) + 0.5) / Math.ceil(nb / 2) - 0.5) * LL * 0.8;
        var rad = H * 0.62 * Math.pow(Math.sin(Math.PI * (x / LL + 0.5)), 0.6), ang = side * 0.75;
        var c2 = V(x, H * 0.4 + Math.cos(ang) * rad * 0.85 * 0.95, Math.sin(ang) * rad * 0.8 * 0.95);
        bumps.push({ c: c2, dir: V(0, Math.cos(ang), Math.sin(ang)) });
      }
    }
    P[caseKey].push(g);
    if (burst) P.eggInside.push(g.clone());   // its inside, dark, through the slit
    bumps.forEach(function (e) {
      var r = 0.034 * (0.9 + rand() * 0.2);
      if (burst) { P.egg.push(egg(e.c, r, r * 1.1, r, e.dir, 6, 4, 1.0 + rand() * 0.4, 0, rand)); P.eggInside.push(egg(e.c, r * 0.97, r * 1.07, r * 0.97, e.dir, 6, 4, 1.1, 0, rand)); }
      else if (burnt) P['char'].push(egg(e.c, r * 0.8, r * 0.7, r * 0.8, e.dir, 5, 3, 0, 0.2, rand));
      else P.egg.push(egg(e.c, r, r * 1.1, r, e.dir, 6, 4, 0, 0, rand));
    });
    P[burnt ? 'char' : 'glue'].push(blob(V(0, 0.005, 0), R * (hang ? 0.35 : 0.75), [1, 0.08, hang ? 1 : 0.6], 1, rand, 0.25)); // glue where it is stuck
    extras(P, o, R * 0.75, hang ? H * 1.3 : H);
  }
  // Strands on a ceiling, goo and shell bits round a burst one, embers on a burnt one
  function extras(P, o, R, H) {
    var rand = o.rand, n;
    if (o.hang && o.state !== 'burnt') {
      for (n = 0; n < 4; n++) {
        var a = rand() * Math.PI * 2, r = R * (0.2 + rand() * 0.5), top = V(Math.cos(a) * r, H * (0.3 + rand() * 0.3), Math.sin(a) * r);
        var len = (o.state === 'burst' ? 0.25 : 0.1) + rand() * 0.15, end = top.clone().add(V((rand() - 0.5) * 0.03, len, (rand() - 0.5) * 0.03));
        P.goo.push(rod(top, end, 0.006, 0.002, 4));
        P.goo.push(knob(end, 0.009));
      }
    }
    if (o.state === 'burst') {
      if (!o.hang) P.goo.push(puddle(R * 1.05, rand, 0.003));
      for (n = 0; n < 9; n++) { var b = rand() * Math.PI * 2, d = R * (0.9 + rand() * 0.9); P.egg.push(shard(V(Math.cos(b) * d, 0, Math.sin(b) * d), 0.03 + rand() * 0.02, rand)); }
    }
    if (o.state === 'burnt') {
      for (n = 0; n < 6; n++) { var e = rand() * Math.PI * 2, f = R * rand() * 0.8; P.ember.push(knob(V(Math.cos(e) * f, H * (0.2 + rand() * 0.6), Math.sin(e) * f), 0.008 + rand() * 0.006)); }
      P['char'].push(puddle(R * 0.95, rand, 0.002));   // a scorch on the surface
    }
  }

  function make(look, opts) {
    opts = opts || {};
    var C = CONFIG.eggClusters.cluster;
    look = look === 'B' || look === 'C' ? look : look === 'A' ? 'A' : C.look;
    var place = opts.place === 'ceiling' ? 'ceiling' : 'floor', state = opts.state === 'burst' || opts.state === 'burnt' ? opts.state : 'whole';
    var M = opts.mats || mats(), P = {};
    KEYS.forEach(function (k) { P[k] = []; });
    var o = { C: C, rand: rng(opts.seed || 7), hang: place === 'ceiling', state: state };
    (look === 'A' ? clutch : look === 'B' ? bundle : ootheca)(P, o);
    var root = new THREE.Group(); root.name = 'egg-cluster-' + look + '-' + place + '-' + state;
    var body = new THREE.Group(); body.name = 'body'; root.add(body);
    if (place === 'ceiling') body.rotation.x = Math.PI;   // out from the surface = down
    var meshes = {}, tris = 0, bb = new THREE.Box3();
    KEYS.forEach(function (k) {
      if (!P[k].length) return;
      var geo = merge(P[k]), mesh = new THREE.Mesh(geo, M[k]);
      mesh.name = k; mesh.userData.part = k; mesh.castShadow = k !== 'goo' && k !== 'ember' && k !== 'eggInside'; mesh.receiveShadow = k !== 'eggInside' && k !== 'goo' && k !== 'ember'; // insides: no shadow acne
      body.add(mesh); meshes[k] = mesh; tris += geo.attributes.position.count / 3;
      geo.computeBoundingBox(); bb.union(geo.boundingBox);
    });
    root.userData = {
      look: look, place: place, state: state, tris: tris, draws: Object.keys(meshes).length, meshes: meshes, body: body,
      across: Math.max(bb.max.x - bb.min.x, bb.max.z - bb.min.z), height: bb.max.y
    };
    return root;
  }

  return { make: make, mats: mats, options: OPTIONS, keys: KEYS };
})();
