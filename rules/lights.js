// Lamp rules (Rounds 30 and 32), no graphics: where lamps go, which are off or faulty each run,
// how a faulty lamp crackles, and which lamps get one of the real lights this frame.
var LightRules = (function () {

  // Ceiling lamps: one per space, two along the long side of big rooms and long corridors (the grey-box rule).
  // Wall lamps (R135): rooms get one on each long wall, corridors over 8 m get one; never the airlock or junction.
  // A wall lamp keeps clear of doors and is only put where no other space lies within its reach behind the wall.
  // 2026-11-20 (The RIG: the Office on a raised floor, its entrance a stairwell, the Crew Quarters sunk): the floor a wall lamp
  // hangs over, the highest raised floor or step at (x, z), else the room's floor (below 0 in a sunk room)
  function floorUnder(level, sp, x, z) {
    var y = -(sp.sink || 0);
    (level.platforms || []).concat(level.steps || []).forEach(function (b) { if (x >= b.x0 && x <= b.x1 && z >= b.z0 && z <= b.z1 && b.top > y) y = b.top; });
    return y;
  }
  // 2026-11-23: under a sloped ceiling (SpaceShape.ceilAt) a ceiling lamp hangs from the ceiling over its spot
  function ceilY(sp, x, z) { return typeof SpaceShape !== 'undefined' && SpaceShape.ceilAt ? SpaceShape.ceilAt(sp, x, z) : sp.h; }
  // 2026-11-23 (Laurent, HUB: "make the lights inside the HUB dimmer and come from real light sources, so wall fixtures and
  // standing lamps, mostly"): a map's own lamps (map.lamps). Each: { id, kind: 'wall' | 'stand', x, z, h (m above the floor under
  // it), facing ('n' | 's' | 'e' | 'w', where a wall fixture shines: x, z on the wall line) }. A standing lamp is a point light at
  // (x, h, z) with no fixture drawn (its floorLamp or surgicalLamp prop is the fixture); it shares the wall lamps' light pool.
  var FACING = { n: [0, -1], s: [0, 1], e: [1, 0], w: [-1, 0] };
  function mapLamps(level, C, wallT) {
    var byId = {}; level.spaces.forEach(function (sp) { byId[sp.id] = sp; });
    return (level.lamps || []).map(function (L, i) {
      var f = FACING[L.facing] || [0, 0], stand = L.kind === 'stand';
      var x = stand ? L.x : L.x + f[0] * wallT, z = stand ? L.z : L.z + f[1] * wallT;
      var sp = LevelGraph.spaceAt(level, x + f[0] * 0.3, z + f[1] * 0.3) || LevelGraph.spaceAt(level, x, z); if (!sp) return null;
      var h = L.h != null ? L.h : C.wall.height;
      return { id: L.id || ('lamp' + i), space: sp.id, kind: 'wall', stand: stand, x: x, y: h + floorUnder(level, sp, x + f[0] * 0.6, z + f[1] * 0.6), z: z, nx: f[0], nz: f[1] };
    }).filter(Boolean);
  }
  function place(level, C, doorWidth, wallT) {
    var out = mapLamps(level, C, wallT);
    if (level.mapLamps) return out;
    // 2026-11-27 (Laurent, R1791, Depot Floor 1: "only from the lights on the bridge and walkway, the larva is mostly in the dark"):
    // map rule railLamps { spaces: [space id or group], every (m) }: those spaces get no ceiling or wall lamps; a small lamp sits on
    // their railings instead (level railings only, not the stairs'), one about every `every` m, just over the top rail
    var RL = level.railLamps, railLit = function (sp) { return !!(RL && sp && (RL.spaces || []).some(function (id) { return sp.id === id || sp.group === id; })); };
    if (RL) railLamps(level, RL, C, railLit).forEach(function (d) { out.push(d); });
    level.spaces.forEach(function (sp) {
      if (railLit(sp)) return;
      var w = sp.x1 - sp.x0, d = sp.z1 - sp.z0, cx = (sp.x0 + sp.x1) / 2, cz = (sp.z0 + sp.z1) / 2;
      var corr = sp.kind === 'corridor', spots;
      if (sp.poly) { // 2026-11-18: a slanted piece gets its ceiling lamps along its longest wall, through its middle, and no wall lamps
        var c0 = SpaceShape.centre(sp), ld = SpaceShape.longDir(sp), ch = SpaceShape.chord(sp, c0.x, c0.z, ld.dx, ld.dz, 0.6), L = ch ? ch.t1 - ch.t0 : 0;
        var at = function (f) { var t = ch.t0 + L * f; return [c0.x + ld.dx * t, c0.z + ld.dz * t]; };
        spots = !ch ? [[c0.x, c0.z]] : (sp.kind === 'room' && L >= 12) ? [at(0.3), at(0.7)] : (corr && L > 8) ? [at(0.3), at(0.75)] : [at(0.5)];
        if (SpaceShape.area(sp) < 3 && corr) spots = [];
        spots.forEach(function (s, i) { out.push({ id: sp.id + '-c' + i, space: sp.id, kind: 'ceiling', x: s[0], y: ceilY(sp, s[0], s[1]) - 0.14, z: s[1] }); });
        return;
      }
      // 2026-11-22 (R1164, Laurent "yes": Asclepius rooms run to 108 x 46 m, and two lamps left them dark): with the map rule
      // lampGrid (true, or { step, minArea }), a room of minArea m2 or more gets a ceiling lamp about every `step` m both ways.
      // Other maps keep the two lamps. Defaults CONFIG.look.lights.grid.
      var G = level.lampGrid && sp.kind === 'room' ? gridOf(level.lampGrid, C) : null;
      if (G && w * d >= G.minArea) {
        var gx = Math.max(2, Math.round(w / G.step)), gz = Math.max(1, Math.round(d / G.step)); spots = [];
        for (var gi = 0; gi < gx; gi++) for (var gj = 0; gj < gz; gj++) spots.push([sp.x0 + w * (gi + 0.5) / gx, sp.z0 + d * (gj + 0.5) / gz]);
      }
      else if (sp.kind === 'room' && w >= 12) spots = [[sp.x0 + w * 0.3, cz], [sp.x0 + w * 0.7, cz]];
      else if (corr && Math.max(w, d) > 8) spots = w > d ? [[sp.x0 + w * 0.3, cz], [sp.x0 + w * 0.75, cz]] : [[cx, sp.z0 + d * 0.3], [cx, sp.z0 + d * 0.75]];
      else spots = [[cx, cz]];
      spots.forEach(function (s, i) { out.push({ id: sp.id + '-c' + i, space: sp.id, kind: 'ceiling', x: s[0], y: ceilY(sp, s[0], s[1]) - 0.14, z: s[1] }); });

      var want = sp.kind === 'room' ? 2 : (corr && Math.max(w, d) > C.wallCorridorMin ? 1 : 0);
      if (!want) return;
      // the long walls, each as { fixed axis, at, from, to, inward normal }
      var walls = w >= d
        ? [{ f: 'z', at: sp.z0, a: sp.x0, b: sp.x1, nx: 0, nz: 1 }, { f: 'z', at: sp.z1, a: sp.x0, b: sp.x1, nx: 0, nz: -1 }]
        : [{ f: 'x', at: sp.x0, a: sp.z0, b: sp.z1, nx: 1, nz: 0 }, { f: 'x', at: sp.x1, a: sp.z0, b: sp.z1, nx: -1, nz: 0 }];
      var placed = 0;
      walls.forEach(function (e) {
        if (placed >= want) return;
        var doorsHere = level.doors.filter(function (dr) {
          return dr.axis === e.f && Math.abs((e.f === 'x' ? dr.x : dr.z) - e.at) < 1e-6 && (dr.a === sp.id || dr.b === sp.id);
        });
        for (var k = 0; k < C.wallTry.length; k++) {
          var c = e.a + (e.b - e.a) * C.wallTry[k];
          var clear = doorsHere.every(function (dr) { return Math.abs((e.f === 'x' ? dr.z : dr.x) - c) >= (dr.w || doorWidth) / 2 + C.wallDoorGap; });
          if (!clear) continue;
          var x = e.f === 'x' ? e.at + e.nx * wallT : c, z = e.f === 'x' ? c : e.at + e.nz * wallT;
          if (behindClear(level, sp, x, z, e.nx, e.nz, C.wallLeakReach)) {
            out.push({ id: sp.id + '-w' + placed, space: sp.id, kind: 'wall', x: x, y: C.wall.height + floorUnder(level, sp, x + e.nx * 0.6, z + e.nz * 0.6), z: z, nx: e.nx, nz: e.nz }); // 2026-11-20: from the floor in front of it
            placed++;
            return;
          }
        }
      });
    });
    return out;
  }

  function railLamps(level, RL, C, railLit) {
    var out = [], every = RL.every || 10, n = 0;
    (level.rails || []).forEach(function (r) {
      if (Math.abs((r.y1 || 0) - (r.y0 || 0)) > 0.05) return; // a stair's rail
      var L = Math.hypot(r.bx - r.ax, r.bz - r.az); if (L < 2) return;
      var mx = (r.ax + r.bx) / 2, mz = (r.az + r.bz) / 2;
      if (!railLit(LevelGraph.spaceAt(level, mx, mz))) return;
      var k = Math.max(1, Math.round(L / every));
      for (var i = 0; i < k; i++) {
        var f = (i + 0.5) / k, x = r.ax + (r.bx - r.ax) * f, z = r.az + (r.bz - r.az) * f, sp = LevelGraph.spaceAt(level, x, z);
        if (!sp) continue;
        out.push({ id: 'rail' + (n++), space: sp.id, kind: 'wall', stand: true, rail: true, x: x, y: (r.y0 || 0) + (r.h || 1) + 0.12, z: z, nx: 0, nz: 0 });
      }
    });
    return out;
  }
  function gridOf(rule, C) {
    var D = C.grid || { step: 10, minArea: 650 };
    return { step: (rule && rule.step) || D.step, minArea: (rule && rule.minArea) || D.minArea };
  }

  // True when no other space is inside the light's reach on the far side of the wall
  function behindClear(level, sp, x, z, nx, nz, reach) {
    for (var dep = 0.3; dep < reach; dep += 0.5) {
      for (var lat = -reach; lat <= reach; lat += 0.5) {
        if (dep * dep + lat * lat > reach * reach) continue;
        var px = x - nx * dep + nz * lat, pz = z - nz * dep + nx * lat;
        var s = LevelGraph.spaceAt(level, px, pz);
        if (s && s.id !== sp.id && !inside(sp, px, pz)) return false;
      }
    }
    return true;
  }
  function inside(sp, x, z) { return x >= sp.x0 && x <= sp.x1 && z >= sp.z0 && z <= sp.z1; }

  // Each run (R125, R126): every lamp rolls off; lamps that are on roll faulty. Always 2 draws per lamp.
  function roll(lamps, spacesById, C, rand) {
    return lamps.map(function (lp) {
      var never = C.neverOffKinds.indexOf(spacesById[lp.space].kind) >= 0;
      var r1 = rand(), r2 = rand();
      if (spacesById[lp.space].moth) return { on: false, faulty: false };   // Moth zones keep their lamps, always off (R559)
      var on = never || r1 >= C.offChance;
      return { on: on, faulty: on && r2 < C.faultyChance };
    });
  }

  // A faulty lamp: steady for a while, then a fit of quick random dropouts and surges.
  function crackleStart(rand, CR) { return { mode: 'calm', t: rand() * CR.calmMax, fit: 0, level: 1 }; }
  function crackle(st, dt, CR, rand) {
    st.t -= dt;
    if (st.mode === 'calm') {
      st.level = 1;
      if (st.t <= 0) { st.mode = 'fit'; st.fit = CR.fitMin + rand() * (CR.fitMax - CR.fitMin); st.t = 0; }
    } else {
      st.fit -= dt;
      if (st.t <= 0) {
        st.level = rand() < 0.55 ? CR.dimLevel * rand() : 0.5 + rand() * 0.6;
        st.t = CR.stepMin + rand() * (CR.stepMax - CR.stepMin);
      }
      if (st.fit <= 0) { st.mode = 'calm'; st.level = 1; st.t = CR.calmMin + rand() * (CR.calmMax - CR.calmMin); }
    }
    return st.level;
  }

  // The k lamps nearest to (x, z) that pass ok(i), nearest first
  // 2026-11-28 stutter fix: the k nearest kept in a short list as the lamps are read (Asclepius has 1,825 lamps and k is the
  // light pool's size, a handful): no array of every lamp and no full sort each frame. Same answer as nearestSorted below
  // (a stable sort: equal distances keep the lower index first, so a lamp goes after the ones as near as it).
  var selI = [], selD = [];
  function nearest(lamps, x, z, k, ok) {
    var n = 0;
    for (var i = 0; i < lamps.length; i++) {
      if (ok && !ok(i)) continue;
      var L = lamps[i], d = (L.x - x) * (L.x - x) + (L.z - z) * (L.z - z) + (L.pen || 0);
      if (n === k && !(d < selD[n - 1])) continue;
      var p = n < k ? n++ : n - 1;
      while (p > 0 && selD[p - 1] > d) { selD[p] = selD[p - 1]; selI[p] = selI[p - 1]; p--; }
      selD[p] = d; selI[p] = i;
    }
    return selI.slice(0, n);
  }
  // The old full sort, kept for the rule test that compares the two
  function nearestSorted(lamps, x, z, k, ok) {
    var idx = [];
    for (var i = 0; i < lamps.length; i++) if (!ok || ok(i)) idx.push(i);
    idx.sort(function (a, b) {
      var da = (lamps[a].x - x) * (lamps[a].x - x) + (lamps[a].z - z) * (lamps[a].z - z) + (lamps[a].pen || 0); // pen: F3, extra squared m
      var db = (lamps[b].x - x) * (lamps[b].x - x) + (lamps[b].z - z) * (lamps[b].z - z) + (lamps[b].pen || 0);
      return da - db;
    });
    return idx.slice(0, k);
  }

  return { place: place, behindClear: behindClear, roll: roll, crackleStart: crackleStart, crackle: crackle, nearest: nearest, nearestSorted: nearestSorted };
})();
