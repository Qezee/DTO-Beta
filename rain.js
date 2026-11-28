// Rain indoors (2026-11-27, brief v3.73, R1787: Depot Floor 1, "build it now"): water falling from the ceiling (under the
// pool's basin) over a room, streaks that show where the floodlights reach, small splashes where they land.
// Numbers: CONFIG.rain. Plain script, one global (Rain), Three.js r149. The game and the Larva viewer both use it.
//
// Rain.create(opts) -> { group, update(dt, eye), setLights(list), info() }
//   opts: { x0, x1, z0, z1 (the room, world m), top (where drops start, world y), ground(x, z) -> world y where a drop lands,
//           lights: [{ x, y, z, dx, dy, dz (unit, the beam), cos (cos of the half angle), range, power }] }
//   Drops are recycled: each falls from top to its ground and starts again somewhere else. Streak brightness = a faint base
//   plus each light's beam on that spot (in the cone, falling off with distance), so the rain shows in the beams.
var Rain = (function () {
  function create(opts) {
    var C = CONFIG.rain, n = C.drops, group = new THREE.Group(); group.name = 'rain';
    var lights = opts.lights || [], col = new THREE.Color(C.colour);
    var P = new Float32Array(n * 6), K = new Float32Array(n * 6);
    var drops = [];
    var gS = new THREE.BufferGeometry();
    gS.setAttribute('position', new THREE.BufferAttribute(P, 3)); gS.setAttribute('color', new THREE.BufferAttribute(K, 3));
    var streaks = new THREE.LineSegments(gS, new THREE.LineBasicMaterial({ vertexColors: true, transparent: true, opacity: 1, blending: THREE.AdditiveBlending, depthWrite: false, fog: true }));
    streaks.frustumCulled = false; group.add(streaks);
    // splashes: a fixed pool of dots that flash and fade where drops land
    var SP = C.splash, m = SP.pool, sP = new Float32Array(m * 3), sK = new Float32Array(m * 3), sLife = new Float32Array(m), sB = new Float32Array(m), sI = 0;
    var gP = new THREE.BufferGeometry();
    gP.setAttribute('position', new THREE.BufferAttribute(sP, 3)); gP.setAttribute('color', new THREE.BufferAttribute(sK, 3));
    var splashes = new THREE.Points(gP, new THREE.PointsMaterial({ size: SP.size, vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, sizeAttenuation: true, fog: true }));
    splashes.frustumCulled = false; group.add(splashes);
    for (var q = 0; q < m; q++) sP[q * 3 + 1] = -1e4;

    function rnd(a, b) { return a + Math.random() * (b - a); }
    function spawn(d, anywhere) {
      d.x = rnd(opts.x0, opts.x1); d.z = rnd(opts.z0, opts.z1);
      d.g = opts.ground(d.x, d.z);
      d.y = anywhere ? rnd(d.g, opts.top) : opts.top + rnd(0, 2);
      d.v = rnd(C.speed[0], C.speed[1]); d.len = rnd(C.len[0], C.len[1]);
      d.vx = C.drift * rnd(-1, 1); d.vz = C.drift * rnd(-1, 1);
    }
    for (var i = 0; i < n; i++) { var d = {}; spawn(d, true); drops.push(d); }
    // how lit a spot is: base + every light whose cone holds it
    function lit(x, y, z) {
      var b = C.base;
      for (var j = 0; j < lights.length; j++) {
        var L = lights[j], dx = x - L.x, dy = y - L.y, dz = z - L.z, dist = Math.sqrt(dx * dx + dy * dy + dz * dz);
        if (dist < 0.01 || dist > L.range) continue;
        var c = (dx * L.dx + dy * L.dy + dz * L.dz) / dist; if (c < L.cos) continue;
        var edge = Math.min(1, (c - L.cos) / Math.max(1e-3, 1 - L.cos) * 3), fall = 1 - dist / L.range;
        b += C.lit * L.power * edge * fall * fall;
      }
      return Math.min(1.5, b);
    }
    function splash(x, y, z, b) {
      var k = sI; sI = (sI + 1) % m;
      sP[k * 3] = x; sP[k * 3 + 1] = y + 0.03; sP[k * 3 + 2] = z; sLife[k] = SP.life; sB[k] = b * SP.bright;
    }
    var st = { splashes: 0 };
    function update(dt, eye) {
      dt = Math.min(dt, 0.05);
      for (var i = 0; i < n; i++) {
        var d = drops[i];
        d.y -= d.v * dt; d.x += d.vx * dt; d.z += d.vz * dt;
        if (d.y <= d.g) {
          var b0 = lit(d.x, d.g, d.z);
          if (Math.random() < SP.chance && (!eye || Math.abs(d.x - eye.x) + Math.abs(d.z - eye.z) < SP.near)) { splash(d.x, d.g, d.z, b0); st.splashes++; }
          spawn(d, false);
        }
        var y1 = Math.min(opts.top, d.y + d.len), b = lit(d.x, d.y, d.z), o = i * 6;
        P[o] = d.x; P[o + 1] = d.y; P[o + 2] = d.z; P[o + 3] = d.x - d.vx * 0.05; P[o + 4] = y1; P[o + 5] = d.z - d.vz * 0.05;
        K[o] = col.r * b; K[o + 1] = col.g * b; K[o + 2] = col.b * b; K[o + 3] = K[o + 4] = K[o + 5] = 0; // the tail fades to nothing
      }
      gS.attributes.position.needsUpdate = true; gS.attributes.color.needsUpdate = true;
      for (var k = 0; k < m; k++) {
        if (sLife[k] <= 0) continue;
        sLife[k] -= dt; var a = Math.max(0, sLife[k] / SP.life) * sB[k];
        sK[k * 3] = col.r * a; sK[k * 3 + 1] = col.g * a; sK[k * 3 + 2] = col.b * a;
        if (sLife[k] <= 0) sP[k * 3 + 1] = -1e4;
      }
      gP.attributes.position.needsUpdate = true; gP.attributes.color.needsUpdate = true;
    }
    return {
      group: group, update: update,
      setLights: function (list) { lights = list || []; },
      info: function () { return { drops: n, splashes: st.splashes, lights: lights.length }; }
    };
  }
  return { create: create };
})();
