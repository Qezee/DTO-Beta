// Leech motion (milestone L1, 2026-11-17): procedural, built on CentipedeAnim. Numbers in CONFIG.leeches.anim.
// The Leech swims just under the shallow water's surface and wraps round a leg (Laurent 2026-11-17). Its paths are laid
// out by the body's CENTRE LINE (not a surface point), because a coil round a thin shin has its "surface" inside the leg:
//   LeechAnim.place(model, path, sHead)        every segment on the centre-line path, the head at arc length sHead
//   LeechAnim.swimPath(from, dir, len, y, size) an S along dir at centre height y
//   LeechAnim.wrapPath(axis, o)                a straight run in, then a helix up round a vertical leg (see below)
//   LeechAnim.limbs(model, o)                  legs (CentipedeAnim's wave), plus the Leech's scythes and fangs:
//     o.scythe: 'hold' (out in front, the water bug pose), 'raise' (up and open, about to strike), 'grip' (closed in round
//     the leg); o.bite 0..1 fangs; o.tuck 0..1 legs folded along the body (wrapped)
//   LeechAnim.centreHeight(model, surface)     centre height that puts the top of its back CONFIG.leeches.anim.backDepth under
var LeechAnim = (function () {
  var V = function (x, y, z) { return new THREE.Vector3(x, y, z); };
  var DS = 0.02, up = V(0, 1, 0);
  function sm(k) { k = Math.max(0, Math.min(1, k)); return k * k * (3 - 2 * k); }

  function place(model, path, sHead) {
    var U = model.userData, yc = U.yc;
    U.yc = 0; CentipedeAnim.place(model, path, sHead); U.yc = yc;
  }

  // Frames from a centre-line curve c(s) (s in metres along it, roughly) with up vector upAt(s, c, f)
  function curve(c, s1, upAt) {
    var frames = [], n = Math.max(2, Math.ceil(s1 / DS));
    for (var i = 0; i <= n; i++) {
      var s = s1 * i / n, p = c(s), q = c(Math.min(s1, s + DS * 0.5)), q0 = c(Math.max(0, s - DS * 0.5));
      var f = q.clone().sub(q0).normalize(), u = upAt(s, p, f).clone();
      u.addScaledVector(f, -u.dot(f)).normalize();
      frames.push({ p: p, f: f, u: u });
    }
    return CentipedeAnim.sampler(frames);
  }

  // S along dir (horizontal) from `from`, at centre height y. sz = the model's scale / the 'quarter' scale.
  function swimPath(from, dir, len, y, sz, sway) {
    var A = CONFIG.leeches.anim, d = dir.clone().setY(0).normalize(), side = V(d.z, 0, -d.x);
    var amp = (sway === undefined ? A.sway : sway) * sz, W = A.wave * sz;
    return curve(function (s) { return from.clone().addScaledVector(d, s).addScaledVector(side, amp * Math.sin(2 * Math.PI * s / W)).setY(y); }, len, function () { return up; });
  }

  // Round a vertical leg at axis (x, z): a run in of length o.runIn at centre height o.y, arriving on the tangent, then
  // o.turns turns of a helix of centre radius o.r rising o.pitch per turn. o.hand +1 / -1: which way round (seen from
  // above, +1 counter-clockwise). o.at: angle (rad, from +x toward +z) where the coil starts. The back turns from up
  // to facing out from the leg over the first quarter turn. Returns { path, coilFrom (arc length where the coil starts) }.
  function wrapPath(axis, o) {
    var h = o.hand || 1, th0 = o.at || 0, Rc = o.r, P = o.pitch, T = o.turns, y0 = o.y;
    var r0 = V(Math.cos(th0), 0, Math.sin(th0)), t0 = V(-Math.sin(th0), 0, Math.cos(th0)).multiplyScalar(h);
    var c0 = V(axis.x, y0, axis.z).addScaledVector(r0, Rc);
    var runIn = o.runIn, helixLen = 2 * Math.PI * T * Math.sqrt(Rc * Rc + Math.pow(P / (2 * Math.PI), 2)), phiPerM = 2 * Math.PI * T / helixLen;
    function c(s) {
      if (s <= runIn) return c0.clone().addScaledVector(t0, s - runIn);
      var phi = (s - runIn) * phiPerM, th = th0 + h * phi;
      return V(axis.x + Math.cos(th) * Rc, y0 + P * phi / (2 * Math.PI), axis.z + Math.sin(th) * Rc);
    }
    function upAt(s, p) {
      if (s <= runIn) return up;
      var phi = (s - runIn) * phiPerM, rad = V(p.x - axis.x, 0, p.z - axis.z).normalize();
      return up.clone().lerp(rad, sm(phi / (Math.PI / 2)));
    }
    return { path: curve(c, runIn + helixLen, upAt), coilFrom: runIn, coilLen: helixLen };
  }

  // Centre height for swimming: the top of the back plates (spikes and antennae aside) backDepth under the surface
  function centreHeight(model, surface) {
    var U = model.userData, g = U.meshes.carapace.geometry;
    if (!g.boundingBox) g.computeBoundingBox();
    return surface - CONFIG.leeches.anim.backDepth - (g.boundingBox.max.y - U.yc);
  }
  // The wrap's sizes for a model on a shin of radius `shin`: centre radius (belly on the skin) and the pitch (its width)
  function wrapFit(model, shin) {
    var U = model.userData;
    return { r: shin + 0.36 * U.yc, pitch: U.bodyWidth * 1.08 };
  }

  function limbs(model, o) {
    var lim = { t: o.t, dist: o.dist || 0, scythe: 0, fang: 0, still: o.still || 0, raised: 0 };
    CentipedeAnim.limbs(model, lim);
    var U = model.userData, t = o.t || 0, tuck = o.tuck || 0;
    if (tuck > 0) U.legs.forEach(function (l) {   // wrapped: legs swept back along the body and pressed in to the leg
      var s = l.side, w = 0.08 * Math.sin(t * 9 + l.k * 1.7);
      l.hip.rotation.set(l.hip.rotation.x, l.hip.rotation.y * (1 - tuck) + s * (0.85 + w) * tuck, l.hip.rotation.z * (1 - tuck) - s * 0.55 * tuck);
      l.knee.rotation.set(0, 0, l.knee.rotation.z * (1 - tuck) - s * 0.4 * tuck);
    });
    var mode = o.scythe || 'hold', k = o.amt === undefined ? 1 : o.amt;
    U.scythes.forEach(function (c) {
      var s = c.side, idle = 0.04 * Math.sin(t * 1.3 + s);
      var sx = idle, sy = 0, ey = 0, ex = 0;
      if (mode === 'raise') { sx = -0.5 * k; sy = s * 0.15 * k; ey = s * 0.55 * k; }        // up and open
      else if (mode === 'grip') { sx = 0.25 * k; sy = -s * 0.25 * k; ey = -s * 0.5 * k; ex = 0.2 * k; } // down and closed in
      c.shoulder.rotation.set(sx, sy, 0);
      c.elbow.rotation.set(ex, ey, 0);
    });
    var b = o.bite || 0;
    U.fangs.forEach(function (f) { f.bone.rotation.set(0, f.side * (0.55 * b - 0.05), 0); });
  }

  return { place: place, swimPath: swimPath, wrapPath: wrapPath, centreHeight: centreHeight, wrapFit: wrapFit, limbs: limbs, curve: curve };
})();
