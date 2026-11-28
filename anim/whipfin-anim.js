// Whipfin motion (2026-11-27, Depot; whipfin-build-plan.md F1; second round: armoured looks D, E, F). Procedural: the plated tail
// beats up and down like a shrimp's, the whips trail and sway, the raptorial claws stay folded under the head while it idles, half
// open while it hunts, and snap open and shut while it holds you (mantis strikes); F's mouth hooks work in and out. Dead: belly up.
// Numbers in CONFIG.whipfins.anim.
//
// 2026-11-27 look I: the side grabbers (c.grab) fold at rest, spread hunting, shut on the grab ('clamp', s.clampK) and squeeze holding.
// 2026-11-27 look J (Laurent: a big mouth that "opens during the lunge animations and clamps down with the side grabbers"; "its head leads
// the motion ... the body follows, undulating as it swims and snakes and curls to follow the head's lead"): the jaws (ud.jaw) open as it
// closes on you (s.mouth), stay wide into the grab, then shut with the grabbers and gnash while it holds you; the tail (ud.snake) follows
// the head's path: each plate takes the heading the head had when it was where that plate is now, with a side-to-side wave on top.
// Numbers in CONFIG.whipfins.anim.jaws and .snake. K (2026-11-27): drool strands stretch between the jaws (strands()).
//
// WhipfinAnim.pose(model, s)   s: { t (s), mode: 'idle' | 'hunt' | 'peek' | 'clamp' | 'hold' | 'dead' ('lunge': the old looks' face
//                               lunge, viewer only), pitch (rad), deadK 0..1, roll (rad, the peek), clampK 0..1 (how far the grab has
//                               shut), mouth 0..1 (optional: how open the mandibles or jaws are), yaw (rad, its heading; J's tail follows
//                               it), speed (m/s, how fast it goes, for the follow), lunge 0..1 (the last rush at you: the grabbers open) }. Mode 'rise': the peek's swim up (2026-11-27), swum
//                               harder than idle
var WhipfinAnim = (function () {
  function A() { return CONFIG.whipfins.anim; }
  function lerp(a, b, k) { return a + (b - a) * k; }
  function pose(model, s) {
    var ud = model.userData, t = s.t || 0, mode = s.mode || 'idle';
    var lunge = mode === 'lunge' || mode === 'clamp', fast = mode === 'hunt', still = mode === 'dead', hold = mode === 'hold' || lunge;
    var freq = still ? 0.15 : fast ? A().hunt : hold ? A().hunt * 0.8 : mode === 'peek' ? A().swim * 0.5 : A().swim;
    var amp = A().amp * (still ? 0.25 : fast ? 1.15 : hold ? 1.3 : 1), ph = t * Math.PI * 2 * freq;
    if (ud.snake) snake(ud, s, t, mode);
    else ud.tail.forEach(function (j, i) { // the tail beats up and down, curled a little under
      var k = (i + 1) / ud.tail.length, v = amp * Math.sin(ph - i * 0.85) * (0.4 + k);
      if (ud.tailAxis === 'x') { j.rotation.x = v * 0.45 - 0.05; j.rotation.y = 0; } else { j.rotation.y = v; j.rotation.x = 0; }
    });
    ud.whips.forEach(function (w, n) {
      w.forEach(function (j, i) {
        j.rotation.y = 0.16 * Math.sin(t * A().whip * Math.PI * 2 * (fast ? 1.6 : 1) - i * 0.7 + n * 1.3) * (still ? 0.3 : 1);
        j.rotation.x = 0.06 * Math.sin(ph * 0.5 - i * 0.5 + n);
      });
    });
    ud.claws.forEach(function (c, n) {
      if (c.grab) { // I to K: side grabbers. Folded at rest, while hunting and dead, open on the lunge (s.lunge), shut on you on the grab (s.clampK 0..1), squeezing while it holds you
        var G = A().grab || {}, sq = G.squeeze || 0;
        if (mode === 'clamp') { var q = Math.max(0, Math.min(1, s.clampK || 0)); q = q * q * (3 - 2 * q); c.arm.rotation.x = lerp(c.open[0], c.grab[0], q); c.fold.rotation.x = lerp(c.open[1], c.grab[1], q); return; }
        if (mode === 'hold') { var w2 = Math.pow(0.5 + 0.5 * Math.sin(t * A().strike * Math.PI * 2 + n * Math.PI), 2); c.arm.rotation.x = c.grab[0] + sq * 0.4 * w2; c.fold.rotation.x = c.grab[1] - sq * w2; return; }
        // folded at rest, while it swims fast and when dead; open only on the lunge (s.lunge 0..1 as it closes the last few metres, 2026-11-27)
        var lu = Math.max(0, Math.min(1, s.lunge || 0)), k2 = still ? ((A().grabbers || {}).dead || 0) : fast ? lu * lu * (3 - 2 * lu) * (0.95 + 0.05 * Math.sin(ph + n)) : 0.04 * (1 + Math.sin(ph * 0.4 + n));
        c.arm.rotation.x = lerp(c.rest[0], c.open[0], k2); c.fold.rotation.x = lerp(c.rest[1], c.open[1], k2);
        return;
      }
      // D to H: folded at rest, half open hunting, snapping while it holds you
      var k = still ? 0.6 : lunge ? 1 : hold ? Math.pow(0.5 + 0.5 * Math.sin(t * A().strike * Math.PI * 2 + n * Math.PI), 3) : fast ? 0.45 + 0.1 * Math.sin(ph + n) : 0.04 * (1 + Math.sin(ph * 0.4 + n));
      c.arm.rotation.x = lerp(c.rest[0], c.open[0], k); c.fold.rotation.x = lerp(c.rest[1], c.open[1], k);
    });
    // the mouth (G, H): side mandibles spread wide on the lunge, gnash while it holds you, half open hunting; s.mouth overrides
    var mk = s.mouth != null ? s.mouth : lunge ? 1 : hold ? 0.35 + 0.65 * Math.pow(0.5 + 0.5 * Math.sin(t * A().strike * 2.2 * Math.PI * 2), 2) : fast ? 0.55 : still ? 0.7 : 0.08 + 0.05 * Math.sin(ph * 0.3);
    if (ud.jaw) jaws(ud, s, t, mode);
    if (ud.mouth) ud.mouth.mands.forEach(function (m) { m.g.rotation.y = lerp(m.rest, m.open, mk); });
    if (ud.mouth) ud.mouth.teeth.forEach(function (q) { q.g.scale.setScalar(0.85 + 0.3 * mk); });
    (ud.arms || []).forEach(function (a, n) { // F: the mouth hooks
      var k = lunge ? 1 : hold ? 0.5 + 0.5 * Math.sin(t * A().strike * 1.7 * Math.PI * 2 + n) : fast ? 0.5 : 0.1 + 0.1 * Math.sin(ph * 0.6 + n);
      a.g.rotation.x = lerp(a.rest, a.open, k);
    });
    model.rotation.x = -(s.pitch || 0);
    ud.body.rotation.z = Math.PI * Math.max(0, Math.min(1, s.deadK || 0)) + (s.roll || 0); // belly up as it dies; rolled to one side to peek one eye (R1693)
  }
  function sm(k) { k = Math.max(0, Math.min(1, k)); return k * k * (3 - 2 * k); }
  function wrap(d) { while (d > Math.PI) d -= Math.PI * 2; while (d < -Math.PI) d += Math.PI * 2; return d; }
  // J's jaws: 0 shut, 1 wide (ud.jaw.open [upper lift, lower drop] rad)
  function jaws(ud, s, t, mode) {
    var J = A().jaws, k;
    if (mode === 'clamp') { var c = Math.max(0, Math.min(1, s.clampK || 0)); k = c < J.shutFrom ? 1 : 1 - sm((c - J.shutFrom) / (1 - J.shutFrom)); } // wide, then shut with the grabbers
    else if (mode === 'hold') k = J.gnash * Math.pow(0.5 + 0.5 * Math.sin(t * J.gnashRate * Math.PI * 2), 3);
    else if (mode === 'lunge') k = 1;
    else if (mode === 'dead') k = J.dead;
    else if (s.mouth != null) k = s.mouth;
    else k = mode === 'hunt' ? J.hunt : J.idle * (1 + Math.sin(t * 0.9));
    ud.jaw.up.rotation.x = ud.jaw.open[0] * k; ud.jaw.lo.rotation.x = ud.jaw.open[1] * k;
    if (ud.strands) strands(ud, s);
  }
  // K's drool: each strand runs from a point on the upper jaw to one on the lower, thinning as it stretches; gone when shut or dead
  var UPV = null;
  function strands(ud, s) {
    if (!UPV) UPV = new THREE.Vector3(0, 1, 0);
    var h = ud.jaw.up.position, au = ud.jaw.up.rotation.x, al = ud.jaw.lo.rotation.x, dead = (s.deadK || 0) > 0;
    function at(p, a) { var c = Math.cos(a), sn = Math.sin(a); return [h.x + p[0], h.y + p[1] * c - p[2] * sn, h.z + p[1] * sn + p[2] * c]; }
    ud.strands.forEach(function (st) {
      var a = at(st.u, au), b = at(st.l, al), dx = b[0] - a[0], dy = b[1] - a[1], dz = b[2] - a[2], len = Math.sqrt(dx * dx + dy * dy + dz * dz);
      st.mesh.visible = !dead && len > 0.012;
      if (!st.mesh.visible) return;
      if (!st.dir) st.dir = new THREE.Vector3();
      st.dir.set(dx / len, dy / len, dz / len); st.mesh.quaternion.setFromUnitVectors(UPV, st.dir);
      var r = st.r * Math.max(0.35, 1 - len * 5); st.mesh.position.set(a[0], a[1], a[2]); st.mesh.scale.set(r, len, r);
    });
  }
  // J's swim: follow the leader down the tail, then the wave. ud.hist keeps the head's heading over the last few seconds (yaw unwrapped)
  function snake(ud, s, t, mode) {
    var S = A().snake, L = CONFIG.whipfins.length, h = ud.hist, yaw = s.yaw || 0, pit = s.pitch || 0, last = h && h[h.length - 1];
    if (!last || t < last.t - 1e-6 || t - last.t > 1) { h = ud.hist = []; last = null; }
    var uy = last ? last.y + wrap(yaw - last.wy) : yaw;
    if (!last || t > last.t + 1e-6) h.push({ t: t, y: uy, wy: yaw, p: pit });
    while (h.length > 2 && h[1].t < t - 4) h.shift();
    function at(tt) { // the head's heading at time tt
      if (tt <= h[0].t) return h[0];
      for (var i = h.length - 1; i > 0; i--) if (h[i - 1].t <= tt) { var a = h[i - 1], b = h[i], k = (tt - a.t) / Math.max(1e-6, b.t - a.t); return { y: a.y + (b.y - a.y) * k, p: a.p + (b.p - a.p) * k }; }
      return h[h.length - 1];
    }
    var v = Math.max(S.followMin, s.speed || 0), n = ud.tail.length, prevY = uy, prevP = pit;
    var hz = S.hz[mode] || (mode === 'clamp' ? S.hz.hold : S.hz.idle), amp = S.amp * (mode === 'hold' || mode === 'clamp' ? S.holdAmp : mode === 'dead' ? 0.4 : mode === 'rise' ? (S.riseAmp || 1) : 1); // rise: the peek's swim up
    var ph = t * Math.PI * 2 * hz;
    ud.tail.forEach(function (j, i) {
      var back = (ud.snake.at + i * ud.snake.seg) * L, past = at(t - back / v);
      var dy = Math.max(-S.maxBend, Math.min(S.maxBend, past.y - prevY)), dp = Math.max(-S.maxBend, Math.min(S.maxBend, past.p - prevP));
      prevY += dy; prevP += dp;
      var k = (i + 1) / n, wave = amp * (0.25 + 0.75 * k) * Math.sin(ph - i * S.wave);
      j.rotation.order = 'YXZ'; j.rotation.y = dy + wave; j.rotation.x = -dp + S.rise * amp * 0.3 * Math.sin(ph * 0.5 - i * 0.5);
    });
    ud.body.rotation.y = -S.headSway * amp * Math.sin(ph + 0.6); // the head sways a little against the tail
  }
  return { pose: pose };
})();
