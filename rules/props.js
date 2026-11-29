// Standing on and bumping into solid boxes (props, containers, walls, doors): pure logic, no graphics.
// A solid is { minX, maxX, minZ, maxZ, top, active? }. A box with no top (or active === false) is
// treated as never standable; active === false boxes are ignored entirely.
// The player is a circle of radius r at (x, z) with feet at height feetY.
var PropRules = (function () {
  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }

  // Does the circle overlap the box's footprint? (touching exactly does not count)
  function overlaps(s, x, z, r) {
    var cx = clamp(x, s.minX, s.maxX), cz = clamp(z, s.minZ, s.maxZ);
    var dx = x - cx, dz = z - cz;
    return dx * dx + dz * dz < r * r;
  }

  // Does this box stop sideways movement for feet at feetY? Only when the feet are below its top
  // by more than the step tolerance (no automatic step-up).
  // A box with stepUp (stairs and ramps, 2026-11-16) lets the feet up that much higher without a jump.
  // F3 (v1.67): a box with a bottom hangs from above (a shaft's walls under the floor above): your body (BODY m tall) passes under it.
  var BODY = 1.75;
  // ai (2026-11-18): a Pirate or an Astropod, which also steps up a box marked aiStepUp (a sunk room's lip and walkway)
  function blocks(s, feetY, step, ai) {
    if (s.active === false) return false;
    if (typeof s.bottom === 'number' && feetY + BODY <= s.bottom) return false;
    if (typeof s.feetFrom === 'number' && feetY < s.feetFrom) return false; // 2026-11-28: the wall over a doorway (world.js walkLintels): only feet this high or higher
    if (typeof s.top !== 'number') return true;
    var up = s.stepUp > step ? s.stepUp : step;
    if (ai && s.aiStepUp > up) up = s.aiStepUp;
    return feetY < s.top - up;
  }
  // 2026-11-18: the ground under a Pirate (centre r): a sunk room's floor (hole with sink), or the top of a box it steps up
  // onto (aiStepUp) within reach of its feet; else 0. Other boxes are never stood on (Pirates walk round them).
  // S5 (2026-11-18): boxes marked aiFree (the shuttle's ramp steps and bay floor) are stepped onto anywhere, not only from a sunk room.
  function aiGround(solids, x, z, r, feetY) {
    var g = 0, i;
    for (i = 0; i < solids.length; i++) { var hs = solids[i]; if (hs.sink && x > hs.minX && x < hs.maxX && z > hs.minZ && z < hs.maxZ && hs.floor < g) g = hs.floor; }
    var sunk = g < 0;
    for (i = 0; i < solids.length; i++) { var s = solids[i]; if (s.aiStepUp && (sunk || s.aiFree) && s.top > g && s.top <= feetY + s.aiStepUp + 1e-3 && overlaps(s, x, z, r)) g = s.top; }
    return g;
  }

  // Ring Station S5 (2026-11-18, R713 B): the landed shuttle's collision boxes in model space (built at the origin, ramp at the
  // front +z, nose at the back, W wide on x, D long on z, H tall), as PropLook solids { x, z, w, d, h } plus flags:
  // walk (a floor you stand on), stepUp (the ramp: you walk up it like the map's ramps), aiStepUp and aiFree (Pirates walk
  // up the ramp onto the bay floor). S = CONFIG.propModels.shuttle; stepUp = CONFIG.walls.stepUp.
  // Boxes: the nose, the two hull walls along the bay, the engine pods outside them, the bay floor, the seat bench (left
  // wall) and the gear rack (right wall), and the ramp as rising steps, each running to the top end (solid underneath).
  // The bay and ramp as one rectangle in model space, the way in (a point on the floor just past the ramp's foot) and the
  // mouth (the ramp's foot and the floor in front of it, overlapping the rectangle): Astropods with their goal on the other
  // side of the hull head for the door first, and go straight from the mouth (astropods.js bayWay). foot: the whole footprint
  // (a goal anywhere in it, the nose included, is reached through the bay).
  function shuttleBay(S, W, D) {
    var hi = S.hullW / 2 - S.wallT;
    return { x0: -hi, x1: hi, z0: -D / 2 + S.noseLen, z1: D / 2, door: { x: 0, z: D / 2 + 0.7 }, mouth: { x0: -hi, x1: hi, z0: D / 2 - 0.5, z1: D / 2 + 1.2 }, foot: { x0: -W / 2, x1: W / 2, z0: -D / 2, z1: D / 2 } };
  }
  function shuttleSolids(S, W, D, H, stepUp) {
    var ho = S.hullW / 2, hi = ho - S.wallT, zN = -D / 2 + S.noseLen, zH = D / 2 - S.rampLen, out = [];
    out.push({ part: 'nose', x: 0, z: (-D / 2 + zN) / 2, w: S.hullW, d: S.noseLen, h: S.roofY });
    [-1, 1].forEach(function (s) {
      out.push({ part: 'wall', x: s * (ho - S.wallT / 2), z: (zN + zH) / 2, w: S.wallT, d: zH - zN, h: H });
      var pz1 = D / 2 - S.podBack, pw = W / 2 - ho;
      if (pw > 0.05) out.push({ part: 'pod', x: s * (ho + pw / 2), z: (S.podZ0 + pz1) / 2, w: pw, d: pz1 - S.podZ0, h: S.podTop });
    });
    var ai = { aiStepUp: S.aiStepUp, aiFree: true };
    function walk(o, step) { o.walk = true; o.aiStepUp = ai.aiStepUp; o.aiFree = true; if (step) o.stepUp = stepUp; return o; }
    out.push(walk({ part: 'floor', x: 0, z: (zN + zH) / 2, w: 2 * hi, d: zH - zN, h: S.floorY }));
    var s0 = zN + 0.3, s1 = zH - 0.4;
    out.push({ part: 'seats', x: -hi + S.seatD / 2, z: (s0 + s1) / 2, w: S.seatD, d: s1 - s0, h: S.floorY + S.seatH });
    out.push({ part: 'rack', x: hi - S.rackD / 2, z: (s0 + s1) / 2, w: S.rackD, d: s1 - s0, h: S.roofY - 0.15 });
    var n = Math.max(1, Math.ceil(S.floorY / S.rampStep - 1e-9)), L = S.rampLen;
    for (var i = 0; i < n; i++) {
      var a = i * L / n, z1 = D / 2 - a;
      out.push(walk({ part: 'ramp', x: 0, z: (zH + z1) / 2, w: 2 * hi, d: z1 - zH, h: (i + 1) * S.floorY / n }, true));
    }
    return out;
  }

  // Height of the ground under the circle: the highest top the feet are at or above (within step), else 0.
  // F3 (v1.67): a hole ({ hole: true, active: false, floor }, the top of a shaft) has no floor: over it the ground is `floor`.
  function groundAt(solids, x, z, r, feetY, step) {
    var g = 0, i;
    for (i = 0; i < solids.length; i++) {
      var hs = solids[i];
      if (hs.hole && x > hs.minX && x < hs.maxX && z > hs.minZ && z < hs.maxZ && hs.floor < g) g = hs.floor;
    }
    for (i = 0; i < solids.length; i++) {
      var s = solids[i];
      if (s.active === false || typeof s.top !== 'number') continue;
      if (s.top > g && s.top <= feetY + (s.stepUp > step ? s.stepUp : step) && overlaps(s, x, z, r)) g = s.top;
    }
    return g;
  }

  // Would a circle at (x, z) with feet at feetY overlap any box that blocks it?
  function blockedAt(solids, x, z, r, feetY, step) {
    for (var i = 0; i < solids.length; i++)
      if (blocks(solids[i], feetY, step) && overlaps(solids[i], x, z, r)) return true;
    return false;
  }

  // Props from level data as solids
  function fromProps(props) {
    return props.map(function (p) { return { minX: p.x - p.w / 2, maxX: p.x + p.w / 2, minZ: p.z - p.d / 2, maxZ: p.z + p.d / 2, top: p.h }; });
  }

  // 2026-11-20 (Pirate speed-up): a grid of boxes for nearby lookups. Each box goes in every cell (cell m square) it covers; a box
  // covering more than maxCells cells goes in a short list that every lookup returns. near() fills `out` with the boxes whose
  // extent meets the rectangle [x0, x1] x [z0, z1], each once.
  var gridStamp = 0;
  function boxGrid(boxes, cell, maxCells) {
    var g = { cell: cell, cells: new Map(), big: [], n: boxes.length };
    for (var k = 0; k < boxes.length; k++) {
      var b = boxes[k], i0 = Math.floor(b.minX / cell), i1 = Math.floor(b.maxX / cell), j0 = Math.floor(b.minZ / cell), j1 = Math.floor(b.maxZ / cell);
      if ((i1 - i0 + 1) * (j1 - j0 + 1) > (maxCells || 400)) { g.big.push(b); continue; }
      for (var i = i0; i <= i1; i++) for (var j = j0; j <= j1; j++) {
        var key = (i + 32768) * 65536 + (j + 32768), a = g.cells.get(key);
        if (a) a.push(b); else g.cells.set(key, [b]);
      }
    }
    return g;
  }
  function boxesNear(g, x0, z0, x1, z1, out) {
    out.length = 0;
    var st = ++gridStamp, c = g.cell, i0 = Math.floor(x0 / c), i1 = Math.floor(x1 / c), j0 = Math.floor(z0 / c), j1 = Math.floor(z1 / c), k, b;
    for (k = 0; k < g.big.length; k++) { b = g.big[k]; if (b.maxX >= x0 && b.minX <= x1 && b.maxZ >= z0 && b.minZ <= z1) out.push(b); }
    for (var i = i0; i <= i1; i++) for (var j = j0; j <= j1; j++) {
      var a = g.cells.get((i + 32768) * 65536 + (j + 32768)); if (!a) continue;
      for (k = 0; k < a.length; k++) { b = a[k]; if (b._gs === st) continue; b._gs = st; if (b.maxX >= x0 && b.minX <= x1 && b.maxZ >= z0 && b.minZ <= z1) out.push(b); }
    }
    return out;
  }

  return { BODY: BODY, overlaps: overlaps, boxGrid: boxGrid, boxesNear: boxesNear, blocks: blocks, aiGround: aiGround, shuttleSolids: shuttleSolids, shuttleBay: shuttleBay, groundAt: groundAt, blockedAt: blockedAt, fromProps: fromProps };
})();
