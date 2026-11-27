// Centipede motion (milestone C1, 2026-11-17): procedural, no clips. Numbers in CONFIG.centipedes.anim.
// The body follows its head along a path, so it bends round floor, wall and ceiling edges and through doorways:
//   var path = CentipedeAnim.path(start, fwd, up).fwd(3).pitch(Math.PI / 2, 0.4).fwd(2).build();
//   CentipedeAnim.place(model, path, sHead)    lays every segment on the path, the head at arc length sHead
//   CentipedeAnim.limbs(model, o)              legs, scythes, fangs and antennae:
//     o = { t, dist (metres crawled, drives the leg wave), scythe 0..1 (open), fang 0..1 (open), raised (metres of body
//          behind the head off the surface: those legs claw the air), still (0..1 idle amount) }
// A path frame is { p: surface point, f: forward, u: up (the back) }. pitch(+a) turns the nose toward the back
// (floor -> wall -> ceiling); yaw(+a) turns toward the model's +x side.
var CentipedeAnim = (function () {
  var V = function (x, y, z) { return new THREE.Vector3(x, y, z); };
  var DS = 0.04;

  function Path(p, f, u) {
    this.p = p.clone(); this.f = f.clone().normalize(); this.u = u.clone().normalize();
    this.frames = [{ p: this.p.clone(), f: this.f.clone(), u: this.u.clone() }];
  }
  Path.prototype.push = function () { this.frames.push({ p: this.p.clone(), f: this.f.clone(), u: this.u.clone() }); };
  Path.prototype.fwd = function (len) {
    var n = Math.max(1, Math.round(len / DS)), ds = len / n;
    for (var i = 0; i < n; i++) { this.p.addScaledVector(this.f, ds); this.push(); }
    return this;
  };
  // Arc: turn by angle a over radius r (pitch: toward the back; yaw: sideways)
  Path.prototype.turn = function (a, r, kind) {
    var len = Math.abs(a) * Math.max(0.01, r), n = Math.max(2, Math.round(len / DS)), ds = len / n, da = a / n;
    for (var i = 0; i < n; i++) {
      this.p.addScaledVector(this.f, ds / 2);
      var c = Math.cos(da), s = Math.sin(da), f = this.f.clone(), u = this.u.clone();
      if (kind === 'pitch') { this.f = f.clone().multiplyScalar(c).addScaledVector(u, s); this.u = u.multiplyScalar(c).addScaledVector(f, -s); }
      else { var side = new THREE.Vector3().crossVectors(u, f); this.f = f.multiplyScalar(c).addScaledVector(side, s); }
      this.f.normalize(); this.u.normalize();
      this.p.addScaledVector(this.f, ds / 2);
      this.push();
    }
    return this;
  };
  Path.prototype.pitch = function (a, r) { return this.turn(a, r, 'pitch'); };
  // Cross an edge on any slant (R515): rotate the heading and the back about the edge's direction (a world axis) by a,
  // turning at radius r measured across the edge. Floor to wall to ceiling: fold(edge, +PI/2, r) with the edge
  // direction chosen so the nose turns up.
  Path.prototype.fold = function (axis, a, r) {
    var ax = axis.clone().normalize(), q = new THREE.Quaternion(), done = 0, sgn = a < 0 ? -1 : 1, guard = 0;
    while (done < Math.abs(a) && guard++ < 2000) {
      var across = Math.max(0.2, new THREE.Vector3().crossVectors(this.f, ax).length());
      var da = Math.min(Math.abs(a) - done, DS * across / Math.max(0.01, r));
      this.p.addScaledVector(this.f, DS / 2);
      q.setFromAxisAngle(ax, sgn * da); this.f.applyQuaternion(q).normalize(); this.u.applyQuaternion(q).normalize();
      this.p.addScaledVector(this.f, DS / 2);
      this.push(); done += da;
    }
    return this;
  };
  // Go straight until test(p) is true (or max metres)
  Path.prototype.fwdUntil = function (test, max) {
    var n = 0, lim = Math.round((max || 50) / DS);
    while (!test(this.p) && n++ < lim) { this.p.addScaledVector(this.f, DS); this.push(); }
    return this;
  };
  // S: n half-waves of amplitude-ish angle a at radius r (alternating sides, ends on the same heading)
  Path.prototype.wiggle = function (n, a, r) {
    this.yaw(a / 2, r);
    for (var i = 0; i < n - 1; i++) this.yaw((i % 2 ? 1 : -1) * a, r);
    return this.yaw((n % 2 ? -1 : 1) * a / 2, r);
  };
  Path.prototype.yaw = function (a, r) { return this.turn(a, r, 'yaw'); };
  Path.prototype.build = function () { return sampler(this.frames); };

  // Sampler over frames spaced by arc length; beyond either end it carries on straight
  function sampler(frames) {
    var acc = [0];
    for (var i = 1; i < frames.length; i++) acc.push(acc[i - 1] + frames[i].p.distanceTo(frames[i - 1].p));
    var len = acc[acc.length - 1];
    function at(s, out) {
      out = out || { p: V(0, 0, 0), f: V(0, 0, 1), u: V(0, 1, 0) };
      var last = frames.length - 1;
      if (s <= 0) { var a = frames[0]; out.p.copy(a.p).addScaledVector(a.f, s); out.f.copy(a.f); out.u.copy(a.u); return out; }
      if (s >= len) { var b = frames[last]; out.p.copy(b.p).addScaledVector(b.f, s - len); out.f.copy(b.f); out.u.copy(b.u); return out; }
      var lo = 0, hi = last;
      while (hi - lo > 1) { var mid = (lo + hi) >> 1; if (acc[mid] <= s) lo = mid; else hi = mid; }
      var k = (s - acc[lo]) / Math.max(1e-6, acc[hi] - acc[lo]), A = frames[lo], B = frames[hi];
      out.p.copy(A.p).lerp(B.p, k); out.f.copy(A.f).lerp(B.f, k).normalize(); out.u.copy(A.u).lerp(B.u, k);
      out.u.addScaledVector(out.f, -out.u.dot(out.f)).normalize();
      return out;
    }
    // A copy moved by matrix m (rigid): for falls and flips
    function moved(m) {
      var r = new THREE.Matrix3().setFromMatrix4(m);
      return sampler(frames.map(function (fr) { return { p: fr.p.clone().applyMatrix4(m), f: fr.f.clone().applyMatrix3(r).normalize(), u: fr.u.clone().applyMatrix3(r).normalize() }; }));
    }
    return { len: len, at: at, frames: frames, moved: moved };
  }

  var mB = new THREE.Matrix4(), tmp = { p: V(0, 0, 0), f: V(0, 0, 1), u: V(0, 1, 0) }, side = V(0, 0, 0);
  // Bones sit on the body's centre line, yc above the surface along the up vector. A bend toward the back (pitch +,
  // a concave edge such as floor to wall) needs a radius above yc or the body folds over itself.
  // roll (optional): radians the body turns about its own centre line at that point (the corkscrew fall, R522)
  var rq = new THREE.Quaternion();
  function setBone(b, fr, yc, roll) {
    b.position.copy(fr.p).addScaledVector(fr.u, yc);
    if (roll) { rq.setFromAxisAngle(fr.f, roll); fr.u.applyQuaternion(rq); }
    side.crossVectors(fr.u, fr.f).normalize();
    mB.makeBasis(side, fr.u, fr.f);
    b.quaternion.setFromRotationMatrix(mB);
  }
  // rollAt(d) (optional): roll for the point d metres behind the head
  function place(model, path, sHead, rollAt) {
    var U = model.userData;
    setBone(U.head, path.at(sHead, tmp), U.yc, rollAt ? rollAt(0) : 0);
    U.segs.forEach(function (sg) { setBone(sg.bone, path.at(sHead - sg.d, tmp), U.yc, rollAt ? rollAt(sg.d) : 0); });
  }

  // Legs, scythes, fangs, antennae
  function limbs(model, o) {
    var U = model.userData, A = CONFIG.centipedes.anim, K = U.scale, t = o.t || 0;
    var stride = A.stride * K, still = o.still || 0, raised = o.raised || 0;
    // 2026-11-21 (Laurent: "a bit more terrifying"): the Centipede twitches (not Leeches or hatchlings): legs shiver in
    // bursts, antennae flick, fangs chatter. CONFIG.centipedes.anim.twitch
    var TW = U.variant === 'centipede' && A.twitch && A.twitch.on ? A.twitch : null;
    var burst = TW ? Math.pow(Math.max(0, Math.sin(t * TW.burstRate + 1.3) * Math.sin(t * TW.burstRate * 0.37)), 2) : 0;
    U.legs.forEach(function (l) {
      var sg = U.segs[l.k], s = l.side, sw, lf, kn;
      if (raised > 0 && sg.d < raised) {          // off the surface: claw the air (C's pose)
        var w = Math.sin(t * 5 + l.k * 1.3 + (s > 0 ? 0 : 1.7));
        sw = 0.45 + 0.25 * w; lf = 0.55 + 0.25 * Math.sin(t * 4 + l.k); kn = 0.35 + 0.2 * w;
      } else {
        var ph = 2 * Math.PI * ((o.dist || 0) / stride) + l.k * 2 * Math.PI / A.wave + (s > 0 ? 0 : Math.PI);
        sw = -A.swing * Math.cos(ph); lf = A.lift * Math.max(0, Math.sin(ph)); kn = 0.5 * lf;
        if (still) { var idle = 0.05 * Math.sin(t * 1.6 + l.k * 0.9 + s); sw = sw * (1 - still) + idle * still; lf *= 1 - still; kn *= 1 - still; }
      }
      if (TW) { var tw = TW.legs * (0.35 + burst) * Math.sin(t * TW.hz * 2 * Math.PI + l.k * 2.1 + s * 0.7); sw += tw; lf += 0.5 * Math.abs(tw); }
      l.hip.rotation.set(0, -s * sw, s * lf);
      l.knee.rotation.set(0, 0, s * kn);
    });
    var so = o.scythe || 0;
    U.scythes.forEach(function (c) {
      c.shoulder.rotation.set(-1.25 * so, -c.side * 0.25 * so, c.side * 0.3 * so);
      c.elbow.rotation.set(1.9 * so, 0, 0);
    });
    var fo = o.fang || 0;
    if (TW) fo += TW.fangs * (0.3 + burst) * Math.max(0, Math.sin(t * TW.hz * 1.3 * 2 * Math.PI));
    U.fangs.forEach(function (f) { f.bone.rotation.set(0, f.side * (0.55 * fo - 0.05), 0); });
    U.antennae.forEach(function (a) {
      var s = a.side;
      a.a1.rotation.set(0.12 * Math.sin(t * 1.3 + s), 0.1 * Math.sin(t * 0.8 + s * 2), 0);
      a.a2.rotation.set(0.1 * Math.sin(t * 1.1 + 1 + s), 0.15 * Math.sin(t * 0.9 + s * 2), 0);
      a.a3.rotation.set(0.12 * Math.sin(t * 1.7 + 2), 0.12 * Math.sin(t * 1.2 + s), 0);
      if (TW) { var fl = TW.antennae * (0.4 + burst); a.a2.rotation.x += fl * Math.sin(t * TW.hz * 0.9 * 2 * Math.PI + s); a.a3.rotation.y += fl * Math.sin(t * TW.hz * 1.1 * 2 * Math.PI + s * 2); }
    });
  }

  // Snatch (R549): bend the front of the body (the head and every segment closer than len behind it) out toward
  // target, turning about the segment len behind the head. amt 0..1; the turn grows toward the head, so the neck curves.
  // Call after place(). maxAngle: the most the head turns out (rad).
  var qF = new THREE.Quaternion(), qW = new THREE.Quaternion(), qI = new THREE.Quaternion(), vA = V(0, 0, 0), vB = V(0, 0, 0), piv = V(0, 0, 0);
  function reach(model, target, amt, len, maxAngle) {
    var U = model.userData; if (!(amt > 0)) return;
    var pv = null;
    U.segs.forEach(function (sg) { if (!pv || Math.abs(sg.d - len) < Math.abs(pv.d - len)) pv = sg; });
    if (!pv || !(pv.d > 0)) return;
    piv.copy(pv.bone.position);
    vA.copy(U.head.position).sub(piv); vB.copy(target).sub(piv);
    if (vA.lengthSq() < 1e-8 || vB.lengthSq() < 1e-8) return;
    qF.setFromUnitVectors(vA.normalize(), vB.normalize());
    var ang = 2 * Math.acos(Math.min(1, Math.abs(qF.w)));
    if (ang > maxAngle) { qW.copy(qF); qF.copy(qI).slerp(qW, maxAngle / ang); }   // capped (slerpQuaternions into qF would read qF after overwriting it)
    function bend(b, d) {
      var w = amt * (1 - d / pv.d); if (w <= 0) return;
      qW.slerpQuaternions(qI, qF, w);
      b.position.sub(piv).applyQuaternion(qW).add(piv);
      b.quaternion.premultiply(qW);
    }
    bend(U.head, 0);
    U.segs.forEach(function (sg) { if (sg.d < pv.d) bend(sg.bone, sg.d); });
  }

  // ---- Snatch a Moth (R549): shared by the game (Centipedes) and the Centipede viewer. S = CONFIG.centipedes.game.snatch ----
  // jaw(model, out): where a caught Moth is held, just ahead of the fangs (call after place / reach)
  var jA = V(0, 0, 0), jB = V(0, 0, 0), jF = V(0, 0, 0);
  function jaw(model, out) {
    var U = model.userData;
    U.head.updateMatrixWorld(true);
    U.fangs[0].bone.getWorldPosition(jA); U.fangs[1].bone.getWorldPosition(jB);
    jF.set(0, 0, 1).applyQuaternion(U.head.quaternion);
    return out.copy(jA).add(jB).multiplyScalar(0.5).addScaledVector(jF, 0.12 * U.scale);
  }
  // snatchPlan(model, at, S, placeAt): placeAt(slide) lays the body unbent with its head slide metres further along its
  // path (straight on past the head). Tries the lunge for real: for each slide (0, back to -S.maxBack, out to S.maxSlide) and each bend
  // length (S.len up to S.maxLen, x size), aims (corrected twice for where the jaws actually land) and keeps the
  // first whose jaws come within S.fit of the Moth, else the closest. Leaves the body placed at slide 0.
  // Returns { at, aim, len, slide, miss, reach, back, dist }.
  var jP = V(0, 0, 0), aimT = V(0, 0, 0);
  function snatchPlan(model, at, S, placeAt) {
    var U = model.userData, K = U.scale;
    placeAt(0);
    var dist = U.head.position.distanceTo(at);
    var lens = U.segs.map(function (sg) { return sg.d; }).filter(function (d) { return d >= S.len * K - 1e-6 && d <= S.maxLen * K + 1e-6; }).sort(function (a, b) { return a - b; });
    if (!lens.length) lens = [S.len * K];
    // slides tried in order: none, drawing back (a Moth close in), then lunging forward (a Moth far out)
    var slides = [0], st = 0.25 * K;
    for (var b0 = st; b0 <= S.maxBack * K + 1e-6; b0 += st) slides.push(-b0);
    for (var f0 = st; f0 <= S.maxSlide * K + 1e-6; f0 += st) slides.push(f0);
    var best = null;
    for (var si = 0; si < slides.length && !(best && best.miss <= S.fit * K); si++) {
      var slide = slides[si];
      for (var li = 0; li < lens.length; li++) {
        var len = lens[li]; aimT.copy(at);
        var miss = 0;
        for (var k = 0; k < 3; k++) {
          placeAt(slide); reach(model, aimT, 1, len, S.maxAngle); jaw(model, jP);
          miss = jP.distanceTo(at);
          if (k < 2) aimT.add(V(at.x - jP.x, at.y - jP.y, at.z - jP.z));
        }
        if (!best || miss < best.miss - 1e-3) best = { aim: aimT.clone(), len: len, slide: slide, miss: miss };
        if (miss <= S.fit * K) break;
      }
    }
    placeAt(0);
    var far = Math.max(0, dist - 1);
    return { at: at.clone(), aim: best.aim, len: best.len, slide: best.slide, miss: best.miss, reach: S.reach + S.reachPerM * far, back: S.back + S.backPerM * far, dist: dist };
  }
  // How far out the lunge is at time t (0..1): the bend and the slide follow it. Place the body at its head arc length
  // + P.slide * snatchAmt(P, t) before snatchPose.
  function snatchAmt(P, t) { return t < 0 ? 0 : t < P.reach ? sm(t / P.reach) : 1 - sm((t - P.reach) / P.back); }
  // snatchPose(model, plan, t, S, lim): bends the front out (t = s since the snatch began) and sets the scythes and
  // fangs in lim (the limbs() options). Returns { caught, amt }.
  function snatchPose(model, P, t, S, lim) {
    var amt = snatchAmt(P, t);
    reach(model, P.aim, amt, P.len, S.maxAngle);
    if (t < P.reach * 0.6) { lim.scythe = sm(t / (P.reach * 0.6)); lim.fang = 0.9; }
    else if (t < P.reach) { lim.scythe = 1 - (1 - S.holdScythe) * sm((t - P.reach * 0.6) / (P.reach * 0.4)); lim.fang = 0.9; }
    else {
      var ct = t - P.reach, end = Math.max(0, Math.min(1, (S.chew - ct) / 0.25));
      lim.scythe = S.holdScythe * end;
      lim.fang = 0.15 + 0.5 * Math.abs(Math.sin(Math.PI * S.chewHz * ct)) * end;
    }
    lim.still = 1;
    return { caught: t >= P.reach, amt: amt };
  }
  // How far the Moth is pulled toward the jaws (0..1) and how much of it is left (1..0) at time t
  function snatchMoth(P, t, S) {
    var ct = t - P.reach;
    return { pull: t < P.reach ? sm(t / P.reach) : 1, left: t < P.reach ? 1 : 1 - Math.max(0, Math.min(1, (ct - 0.6 * S.chew) / (0.4 * S.chew))) };
  }
  function sm(k) { k = Math.max(0, Math.min(1, k)); return k * k * (3 - 2 * k); }

  function path(p, f, u) { return new Path(p, f, u); }
  return { path: path, place: place, limbs: limbs, sampler: sampler, reach: reach, jaw: jaw, snatchPlan: snatchPlan, snatchPose: snatchPose, snatchMoth: snatchMoth, snatchAmt: snatchAmt };
})();
