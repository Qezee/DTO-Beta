// Gargantuan Larva model (2026-11-27). Design: brief section 4 "Gargantuan Larva" (v3.72, R1704 to R1710): Depot Floor 1,
// after Laurent's reference (sketches/depot/gargantuan-larva-reference-2026-11-27.png): a colossal ringed worm in coils, the
// front end raised, a flared hood around a round open mouth with rings of inward teeth and a faint glow in the throat.
// Numbers in CONFIG.gargantuan (path, radius, three looks, colours, breathing and sway).
//
// GargantuanModel.make(look) -> THREE.Mesh   one mesh, one draw call, smooth shaded, vertex colours.
//   Built in deck coordinates (x east, z south, y up from the deck floor); place it at the deck's north-west floor corner.
//   userData.tris, userData.update(t) (t seconds: breathing and head sway run in the vertex shader, nothing per vertex on the CPU).
// GargantuanModel.options() -> [{ id, name }]
var GargantuanModel = (function () {
  var V = function (x, y, z) { return new THREE.Vector3(x, y, z); };
  var PI = Math.PI;
  function smooth(e0, e1, x) { var t = Math.max(0, Math.min(1, (x - e0) / (e1 - e0))); return t * t * (3 - 2 * t); }
  function options() { var L = CONFIG.gargantuan.looks; return Object.keys(L).map(function (k) { return { id: k, name: L[k].name }; }); }

  // Indexed builder: position, colour, aT (0 tail .. 1 head: breathing and sway weights), aGlow (throat emissive).
  function Builder() { this.p = []; this.c = []; this.t = []; this.g = []; this.i = []; }
  Builder.prototype.v = function (pos, col, t, glow) {
    this.p.push(pos.x, pos.y, pos.z); this.c.push(col.r, col.g, col.b); this.t.push(t); this.g.push(glow || 0);
    return this.p.length / 3 - 1;
  };
  // rows of (cols) vertices, quads between neighbouring rows
  Builder.prototype.grid = function (rows, cols, flip) {
    for (var r = 0; r + 1 < rows.length; r++) for (var k = 0; k < cols; k++) {
      var a = rows[r][k], b = rows[r][k + 1], c = rows[r + 1][k + 1], d = rows[r + 1][k];
      if (flip) this.i.push(a, c, b, a, d, c); else this.i.push(a, b, c, a, c, d);
    }
  };
  Builder.prototype.geometry = function () {
    var g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3));
    g.setAttribute('aT', new THREE.Float32BufferAttribute(this.t, 1));
    g.setAttribute('aGlow', new THREE.Float32BufferAttribute(this.g, 1));
    // every face above was wound inward (the ring frame is left-handed): flip them all so they face out
    for (var f = 0; f < this.i.length; f += 3) { var sw = this.i[f + 1]; this.i[f + 1] = this.i[f + 2]; this.i[f + 2] = sw; }
    g.setIndex(this.i); g.computeVertexNormals(); g.computeBoundingSphere();
    return g;
  };

  // Ring profile along the body: u = position inside one ridge (0..1). Returns { r: radius factor, g: groove shade 0..1 }.
  function ridge(kind, u, depth) {
    if (kind === 'plate') { var e = Math.pow(u, 1.6); return { r: 1 - depth + depth * 2 * e, g: 1 - e }; }      // overlapping plates, lip toward the tail
    if (kind === 'hose') { var h = 0.5 - 0.5 * Math.cos(2 * PI * u); return { r: 1 - depth * h, g: h * h }; }   // rounded corrugation
    var q = Math.exp(-Math.pow((u - 0.5) / 0.11, 2)); return { r: 1 - depth * q, g: q };                        // 'groove': thin deep rings
  }
  // Hood outline around the mouth: a = angle (0 = side, PI/2 = up). Returns { r: radius factor, a: extra reach forward (m) }.
  function hoodShape(h, a) {
    if (h.shape === 'petal') { var p = Math.pow(Math.max(0, Math.cos(h.petals * (a - PI / 2))), 2); return { r: 1 - h.amt * 0.6 + h.amt * p, a: 1.2 * p }; }
    if (h.shape === 'round') return { r: 1 + h.amt * Math.cos(8 * a), a: 0 };
    // 'heart': wide at the sides, a high crown and a point underneath, the sides reaching forward (after the reference)
    var s = Math.sin(a), c2 = Math.cos(2 * a);
    return { r: 1 + h.amt * (0.55 * c2 - 0.45 * s), a: 0.9 * c2 + 0.5 * Math.max(0, s) };
  }

  function make(lookId) {
    var G = CONFIG.gargantuan, L = G.looks[lookId || G.look] || G.looks.A, C = G.colours;
    var col = function (hex) { return new THREE.Color(hex); };
    var skin = col(C.skin), groove = col(C.groove), inner = col(C.hoodInner), throat = col(C.throat), toothC = col(C.teeth);
    var R = G.radius, sides = G.sides, b = new Builder();
    var curve = new THREE.CatmullRomCurve3(G.path.map(function (q) { return V(q[0], q[1], q[2]); }), false, 'centripetal');
    var len = curve.getLength(), step = L.ridgeLen / L.ringsPerRidge, n = Math.ceil(len / step);
    var up = V(0, 1, 0), rows = [], last = null;

    function frame(t) {
      var T = curve.getTangentAt(t).normalize(), S = new THREE.Vector3().crossVectors(T, up);
      if (S.lengthSq() < 1e-4) S.set(1, 0, 0); S.normalize();
      return { T: T, S: S, U: new THREE.Vector3().crossVectors(S, T).normalize() };
    }
    function radiusAt(t) {
      var r = t < G.tailLen ? G.tailTip + (1 - G.tailTip) * smooth(0, 1, t / G.tailLen) : 1;
      return R * r * (1 - (1 - G.neck) * smooth(0.86, 0.97, t));
    }
    // ---- Body: rings along the curve, seam on the underside ----
    for (var i = 0; i <= n; i++) {
      var t = i / n, s = t * len, c = curve.getPointAt(t), F = frame(t), rr = radiusAt(t);
      var rd = ridge(L.ridge, (s / L.ridgeLen) % 1, L.ridgeDepth * smooth(0, 0.05, t) * (1 - smooth(0.95, 1, t)));
      var lying = 1 - smooth(rr, rr + 4, c.y + rr * (1 - G.belly)), belly = 1 - (1 - G.belly) * lying;
      var shade = new THREE.Color().copy(skin).lerp(groove, rd.g * 0.85), row = [];
      for (var k = 0; k <= sides; k++) {
        var a = -PI / 2 + k / sides * 2 * PI, ca = Math.cos(a), sa = Math.sin(a);
        var y = sa < 0 ? sa * belly : sa, m = 1 + 0.035 * Math.sin(i * 2.3 + k * 1.7) * Math.sin(i * 0.37); // faint unevenness
        var p = c.clone().addScaledVector(F.S, ca * rr * rd.r * m).addScaledVector(F.U, y * rr * rd.r * m);
        if (p.y < 0.02) p.y = 0.02;
        var sc = shade.clone().multiplyScalar(0.93 + 0.07 * sa + 0.03 * Math.sin(i * 0.9 + k * 2.1));
        row.push(b.v(p, sc, t));
      }
      rows.push(row); last = { c: c, F: F, r: rr };
    }
    b.grid(rows, sides);
    // tail cap
    var tip = curve.getPointAt(0).addScaledVector(frame(0).T, -radiusAt(0) * 0.8), tipI = b.v(tip, skin, 0);
    for (var k2 = 0; k2 < sides; k2++) b.i.push(tipI, rows[0][k2 + 1], rows[0][k2]);

    // ---- Hood and throat: a lathe around the head's tangent, outline in (radius, reach) ----
    var H = L.hood, Rn = last.r, Mo = L.mouth, F = last.F, O = last.c;
    var prof = [ // [radius, reach forward (m), part 0 outer .. 1 lip .. 2 inner .. 3 throat, glow]
      [Rn, 0, 0], [Rn * 1.04, H.len * 0.25, 0], [Rn + (H.r - Rn) * 0.55, H.len * 0.62, 0], [H.r * 0.96, H.len * 0.92, 0.5],
      [H.r, H.len, 1], [H.r * 0.93, H.len * 1.02, 1.2], [H.r * 0.78, H.len * 0.82, 2], [Mo + (H.r - Mo) * 0.35, H.len * 0.5, 2],
      [Mo * 1.08, H.len * 0.28, 2.4], [Mo, 0.4, 2.8], [Mo * 0.92, -2.5, 3, 0.15], [Mo * 0.7, -6, 3, 0.55], [Mo * 0.35, -8.5, 3, 1], [0.05, -9.3, 3, 1]];
    var hoodRows = [];
    function flare(rad) { return Math.max(0, Math.min(1, (rad - Mo * 1.1) / (H.r - Mo * 1.1))); }
    function hoodPoint(rad, reach, a, w) {
      var hs = hoodShape(H, a), f = w === undefined ? flare(rad) : w;
      var rf = rad * (1 + (hs.r - 1) * f), fw = reach + hs.a * f;
      // squash: the hood flattened top to bottom (wide, not tall), growing from the neck's radius out to the lip; the neck ring, mouth and throat stay round
      var sq = 1 - (1 - (H.squash || 1)) * Math.max(0, Math.min(1, (rad - Rn) / (H.r - Rn)));
      return O.clone().addScaledVector(F.T, fw).addScaledVector(F.S, Math.cos(a) * rf).addScaledVector(F.U, Math.sin(a) * rf * sq);
    }
    prof.forEach(function (q, j) {
      var part = q[2], c0 = part < 1 ? skin : part < 2 ? new THREE.Color().copy(skin).lerp(inner, part - 1) : part < 3 ? inner : new THREE.Color().copy(inner).lerp(throat, Math.min(1, -q[1] / 6));
      var row = [];
      for (var k = 0; k <= sides; k++) {
        var a = -PI / 2 + k / sides * 2 * PI;
        var cc = new THREE.Color().copy(c0).multiplyScalar(part >= 2 && part < 3 ? 0.9 + 0.1 * Math.cos(a * 6) : 1);
        row.push(b.v(hoodPoint(q[0], q[1], a), cc, 1, q[3] || 0));
      }
      hoodRows.push(row);
    });
    b.grid(hoodRows, sides);
    // join the body's last ring to the hood's first (they sit on the same circle; stitch to close any ridge gap)
    b.grid([rows[rows.length - 1], hoodRows[0]], sides);

    // ---- Teeth: rings on the inner wall, pointing in toward the axis and back down the throat ----
    function innerRadius(reach) { // radius of the inner wall (parts >= 2) at a reach
      var inn = prof.filter(function (q) { return q[2] >= 2; });
      for (var j = 0; j + 1 < inn.length; j++) {
        var A = inn[j], B = inn[j + 1];
        if ((reach <= A[1] && reach >= B[1])) { var u = (A[1] - reach) / (A[1] - B[1]); return A[0] + (B[0] - A[0]) * u; }
      }
      return Mo;
    }
    L.teeth.forEach(function (ring, ri) {
      var rad = innerRadius(ring.at);
      for (var k = 0; k < ring.n; k++) {
        var a = (k + (ri % 2) * 0.5) / ring.n * 2 * PI, base = hoodPoint(rad * 1.02, ring.at, a, flare(rad));
        var axis = base.clone().sub(O).addScaledVector(F.T, -F.T.dot(base.clone().sub(O))).normalize(); // outward, across the mouth
        var dir = axis.clone().multiplyScalar(-0.72).addScaledVector(F.T, -0.6).normalize();
        var ln = ring.len * (0.85 + 0.3 * ((k * 7 + ri * 3) % 5) / 4), br = ln * 0.32, tipP = base.clone().addScaledVector(dir, ln);
        var side = new THREE.Vector3().crossVectors(dir, F.T).normalize(), up2 = new THREE.Vector3().crossVectors(side, dir).normalize();
        var ids = [];
        for (var e = 0; e < 4; e++) {
          var ang = e / 4 * 2 * PI, pt = base.clone().addScaledVector(side, Math.cos(ang) * br).addScaledVector(up2, Math.sin(ang) * br * 0.7);
          ids.push(b.v(pt, toothC.clone().multiplyScalar(0.8), 1));
        }
        var ti = b.v(tipP, toothC, 1);
        for (var e2 = 0; e2 < 4; e2++) b.i.push(ids[e2], ids[(e2 + 1) % 4], ti);
      }
    });

    var geo = b.geometry();
    var mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: G.finish.roughness, metalness: G.finish.metalness,
                                               emissive: col(C.glow), emissiveIntensity: G.finish.glow });
    // Breathing (rings swell along the normal, a slow wave from the head down) and head sway, in the vertex shader.
    var pivot = curve.getPointAt(G.sway.from);
    var U = { uTime: { value: 0 }, uBreath: { value: 0 }, uAmp: { value: G.breath.amp }, uWave: { value: G.breath.wave },
              uYaw: { value: 0 }, uNod: { value: 0 }, uPivot: { value: pivot }, uFrom: { value: G.sway.from } };
    mat.onBeforeCompile = function (sh) {
      Object.keys(U).forEach(function (k) { sh.uniforms[k] = U[k]; });
      sh.vertexShader = 'attribute float aT;\nattribute float aGlow;\nvarying float vGlow;\nuniform float uBreath, uAmp, uWave, uYaw, uNod, uFrom;\nuniform vec3 uPivot;\n' +
        sh.vertexShader.replace('#include <begin_vertex>', [
          '#include <begin_vertex>',
          'vGlow = aGlow;',
          'float env = smoothstep(0.0, 0.15, aT);',
          'float br = 0.5 + 0.5 * sin(uBreath - aT * uWave * 6.2832);',
          'transformed += normal * uAmp * env * br;',
          'float w = smoothstep(uFrom, 1.0, aT);',
          'vec3 q = transformed - uPivot;',
          'float cy = cos(uYaw * w), sy = sin(uYaw * w);',
          'q = vec3(cy * q.x + sy * q.z, q.y, -sy * q.x + cy * q.z);',
          'float cn = cos(uNod * w), sn = sin(uNod * w);',
          'q = vec3(q.x, cn * q.y - sn * q.z, sn * q.y + cn * q.z);',
          'transformed = q + uPivot;'].join('\n'));
      sh.fragmentShader = 'varying float vGlow;\n' + sh.fragmentShader.replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance *= vGlow;');
    };
    mat.customProgramCacheKey = function () { return 'gargantuan'; };
    var mesh = new THREE.Mesh(geo, mat);
    mesh.name = 'gargantuanLarva';
    mesh.castShadow = true; mesh.receiveShadow = true;
    mesh.frustumCulled = false; // the shader moves the head a little past the bounding sphere
    // breath phase advances at a rate that drifts between the two periods, so breaths are 6 to 8 s apart
    var phase = 0, lastT = null;
    mesh.userData = {
      tris: geo.index.count / 3, look: lookId, length: len,
      update: function (t) {
        var dt = lastT === null ? 0 : Math.min(0.1, Math.max(0, t - lastT)); lastT = t;
        var P = G.breath.period, per = P[0] + (P[1] - P[0]) * (0.5 + 0.5 * Math.sin(t * 0.071));
        var w = 2 * PI / per; phase += dt * w; U.uBreath.value = phase; U.uTime.value = t;
        // the head's swell (aT 1 in the shader) for the breath sound: 0 settled .. 1 full, and how fast it moves per s
        var hp = phase - G.breath.wave * 2 * PI; this.breath = 0.5 + 0.5 * Math.sin(hp); this.breathRate = 0.5 * Math.cos(hp) * w;
        U.uYaw.value = G.sway.yaw * Math.sin(t * 2 * PI / G.sway.period);
        U.uNod.value = G.sway.nod * Math.sin(t * 2 * PI / (G.sway.period * 1.37) + 1.1);
      }
    };
    return mesh;
  }
  return { make: make, options: options };
})();
