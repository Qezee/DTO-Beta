// Hazard rules (brief v0.52, R233 to R240). No Three.js: tested in tests/hazards.test.js.
// H is CONFIG.hazards; list is LEVEL.hazards.
// HazardRules.inside(h, x, z)                    is the point on this floor hazard (ellipse for water / glass, rectangle otherwise)
// HazardRules.floorAt(list, x, z)                 the loudest floor hazard (water, glass, grating) under the point, or null
// HazardRules.stepNoise(H, type, kind)            noise radius of a step on that hazard: same walking and crouched (R233);
//                                                 kind 'sprintStep' x H.sprintMul, 'land' x H.landMul
// HazardRules.rattles(H, ch, x, z, r, crouchAmt, speed)  moving through chains while not crouched (R235)
// HazardRules.beamHit(s, x, z, r, feetY, topY, beamY)    does the body (circle r, feet to top) cross the sensor beam
// HazardRules.sensorStep(st, H, inBeam, dt)       advances a sensor { inBeam, alarmT, pingT, broken }; returns the number of
//                                                 alarm pings this step (each one is a lure sound). Every new entry re-trips (R237).
// HazardRules.joinedFloods(list, start, doors, root)  2026-11-29 (R2014): the flooded room `start` and every flooded room joined to it
//                                                 by an open door, in turn. doors: [{ a, b, open }]; root(id): a space id to its room's id
// HazardRules.waterTouches(list, x, z, r)       does a floor circle (a fire patch) touch any water puddle (2026-11-12)
// HazardRules.liveAt(list, H, x, z, r, feetY)     is the point touching a live cable or standing in the puddle one lies in (R238),
//                                                 or wading in shallow water that has a live cable in it (R576)
// Shallow water (2026-11-17, R574 to R577): type 'flood' = { parts: [rects], dry: [rects], depth, floorY, x, z } (map-loader.js
// buildFloods). Its rules take feetY (the feet's height): you are in it while feetY < depth, off the dry rects. depth is the
// surface's height and floorY the floor's (2026-11-18: a sunk room's floor is below 0, its surface just under the corridor's
// floor). feetY left out (null or undefined) = feet on that floor.
// HazardRules.floodAt(list, x, z, feetY)          the flood the point (with feet at feetY) wades in, or null
// HazardRules.floodLive(list, f)                  does a live cable lie in this flood (the whole body is live)
var HazardRules = (function () {
  var FLOOR = { water: true, glass: true, grating: true, flood: true };

  function inRect(r, x, z) { return x >= r.x0 && x <= r.x1 && z >= r.z0 && z <= r.z1; }
  function inside(h, x, z) {
    if (h.type === 'flood') return (h.parts || []).some(function (r) { return inRect(r, x, z); }) && !(h.dry || []).some(function (r) { return inRect(r, x, z); });
    if (h.rx !== undefined) { var u = (x - h.x) / h.rx, v = (z - h.z) / h.rz; return u * u + v * v <= 1; }
    return inRect(h, x, z);
  }
  // feetY high enough to be out of this floor hazard: above a flood's surface, or off the floor for the others
  function above(h, feetY, H) {
    if (h.type === 'flood') return (feetY == null ? (h.floorY || 0) : feetY) >= h.depth;
    return (feetY || 0) > ((H && H.feetMaxY) || 0.05);
  }

  function floodAt(list, x, z, feetY) {
    var out = null;
    (list || []).forEach(function (h) { if (!out && h.type === 'flood' && (feetY == null ? (h.floorY || 0) : feetY) < h.depth && inside(h, x, z)) out = h; });
    return out;
  }
  function floodLive(list, f) {
    return !!f && (list || []).some(function (c) { return c.type === 'cable' && inside(f, c.x, c.z); });
  }

  function floorAt(list, x, z, H, feetY) {
    var best = null, bestN = -1;
    (list || []).forEach(function (h) {
      if (!FLOOR[h.type] || above(h, feetY, H) || !inside(h, x, z)) return;
      var n = H ? H.floor[h.type] : 0;
      if (!best || n > bestN) { best = h; bestN = n; }
    });
    return best;
  }

  function stepNoise(H, type, kind) {
    var n = H.floor[type] || 0;
    if (kind === 'sprintStep') return n * H.sprintMul;
    if (kind === 'land') return n * H.landMul;
    return n; // walkStep and crouchStep alike: crouching doesn't help on a hazard
  }

  // Circle (x, z, r) against a rectangle
  function circleRect(h, x, z, r) {
    var cx = Math.max(h.x0, Math.min(x, h.x1)), cz = Math.max(h.z0, Math.min(z, h.z1));
    var dx = x - cx, dz = z - cz; return dx * dx + dz * dz <= r * r;
  }

  function rattles(H, ch, x, z, r, crouchAmt, speed) {
    var C = H.chains;
    return crouchAmt < C.crouchPass && speed >= C.minSpeed && circleRect(ch, x, z, r);
  }

  // Distance from a point to the segment a-b (top-down)
  function segDist(ax, az, bx, bz, x, z) {
    var dx = bx - ax, dz = bz - az, l2 = dx * dx + dz * dz;
    var t = l2 > 0 ? Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / l2)) : 0;
    var px = ax + dx * t - x, pz = az + dz * t - z; return Math.sqrt(px * px + pz * pz);
  }

  function beamHit(s, x, z, r, feetY, topY, beamY) {
    return feetY < beamY && topY > beamY && segDist(s.ax, s.az, s.bx, s.bz, x, z) <= r;
  }

  function sensorStep(st, H, inBeam, dt) {
    var S = H.sensor, pings = 0;
    if (st.broken) { st.alarmT = 0; st.inBeam = inBeam; return 0; }
    if (inBeam && !st.inBeam) { st.alarmT = S.alarmTime; st.pingT = 0; } // a new trip restarts the alarm
    st.inBeam = inBeam;
    if (st.alarmT > 1e-9) {
      if (st.pingT <= 1e-9) { pings++; st.pingT += S.alarmEvery; } // a ping at the trip, then one every alarmEvery s
      st.pingT -= dt; st.alarmT -= dt;
      if (st.alarmT < 1e-9) st.alarmT = 0;
    }
    return pings;
  }

  // y (optional): the fire's height. Left out = on the floor (puddles and shallow water); given = only shallow water whose
  // surface is above it (a flare low in a flooded room goes out, one on the wall above the water keeps burning)
  function waterTouches(list, x, z, r, y) {
    return (list || []).some(function (h) {
      if (h.type === 'flood') return (y === undefined || y < h.depth) && touchesPuddle(h, x, z, r);
      if (h.type !== 'water' || y !== undefined) return false;
      var u = (x - h.x) / (h.rx + r), v = (z - h.z) / (h.rz + r); return u * u + v * v <= 1;
    });
  }

  // Arc Pistol on water (2026-11-12): the puddle a floor circle touches (or null), the puddle a ray reaches on the floor, and
  // whether a circle touches one given puddle
  // A flood counts as touched where the circle reaches one of its parts (dry rects: only the centre point is checked)
  function touchesPuddle(h, x, z, r) {
    r = r || 0;
    if (h.type === 'flood') return (h.parts || []).some(function (p) { return circleRect(p, x, z, r); }) && !(h.dry || []).some(function (p) { return inRect(p, x, z); });
    var u = (x - h.x) / (h.rx + r), v = (z - h.z) / (h.rz + r); return u * u + v * v <= 1;
  }
  function puddleAt(list, x, z, r) {
    var out = null;
    (list || []).forEach(function (h) { if (!out && (h.type === 'water' || h.type === 'flood') && touchesPuddle(h, x, z, r || 0)) out = h; });
    return out;
  }
  // Ray from o along d (unit): where it meets the floor plane (y = floorY) inside a puddle, or a flood's surface inside the
  // flood, within maxDist -> { puddle, dist } (the nearest)
  function rayPuddle(list, o, d, maxDist, floorY) {
    if (d.y >= -1e-6) return null;
    var best = null;
    function at(y, test) {
      var t = (o.y - y) / -d.y;
      if (t < 0 || t > maxDist || (best && t >= best.dist)) return;
      var p = test(o.x + d.x * t, o.z + d.z * t);
      if (p) best = { puddle: p, dist: t };
    }
    at(floorY, function (x, z) { var p = null; (list || []).forEach(function (h) { if (!p && h.type === 'water' && touchesPuddle(h, x, z, 0)) p = h; }); return p; });
    (list || []).forEach(function (h) { if (h.type === 'flood') at(h.depth, function (x, z) { return inside(h, x, z) ? h : null; }); });
    return best;
  }

  function liveAt(list, H, x, z, r, feetY) {
    var reach = H.cable.reach + (r || 0), live = false, fy = feetY || 0;
    if (floodLive(list, floodAt(list, x, z, feetY))) return true; // R576: wading in a flood with a live cable in it
    if (fy > H.feetMaxY) return false;
    (list || []).forEach(function (c) {
      if (live || c.type !== 'cable') return;
      var dx = x - c.x, dz = z - c.z;
      if (dx * dx + dz * dz <= reach * reach) { live = true; return; }
      if (c.puddle) {
        var p = (list || []).filter(function (h) { return h.id === c.puddle; })[0];
        if (p && inside(p, x, z)) live = true;
      }
    });
    return live;
  }

  function joinedFloods(list, start, doors, root) {
    if (!start || start.type !== 'flood') return start ? [start] : [];
    var fl = (list || []).filter(function (h) { return h.type === 'flood'; }), out = [start], q = [start];
    var rt = root || function (id) { return id; };
    while (q.length) {
      var h = q.shift();
      (doors || []).forEach(function (d) {
        if (!d.open) return;
        var a = rt(d.a), b = rt(d.b), other = a === h.space ? b : b === h.space ? a : null;
        if (other == null) return;
        fl.forEach(function (o) { if (o.space === other && out.indexOf(o) < 0) { out.push(o); q.push(o); } });
      });
    }
    return out;
  }
  return { joinedFloods: joinedFloods, inside: inside, floorAt: floorAt, stepNoise: stepNoise, rattles: rattles, segDist: segDist,
    beamHit: beamHit, sensorStep: sensorStep, liveAt: liveAt, waterTouches: waterTouches,
    touchesPuddle: touchesPuddle, puddleAt: puddleAt, rayPuddle: rayPuddle, floodAt: floodAt, floodLive: floodLive };
})();
