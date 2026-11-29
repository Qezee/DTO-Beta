// Flea motion (2026-11-29; AstropodDesign round 1, viewer only). Procedural. The states follow Laurent's words: it claws out of the floor, a wall
// or the ceiling ("burrowing out of the ground, the walls, or the ceilings"), crawls slowly ("relatively slow") with stillness between bursts,
// whistles, then leaps at the player ("They attack by whistling, then leaping at the player"), and dies. Timings are placeholders until the rules
// are set (R1956). Each leg is solved hip-knee-tip to a point, so the feet stay planted while the body moves over them.
// Per look: A's jaws quiver while it whistles and gape in the leap; B's jump legs shiver against its sides while it whistles and snap straight
// in the leap, its hooks open; C's belly pumps while it whistles, its needle comes level and every leg reaches in the leap.
// Numbers in CONFIG.fleas.anim.
//
// FleaAnim.pose(model, s)   s: { t (s), dt (s), mode: 'idle' | 'crawl' | 'emerge' | 'whistle' | 'leap' | 'dead', speed (m/s),
//                           k (0..1 through a one-shot: emerge (the climb out), whistle, leap (crouch then flight), dead), lookYaw, lookPitch (rad),
//                           miss (leap: it lands on the floor where your legs were), swim: the mode 'swim' floats it half under the surface at y 0 }
// 2026-11-29 (Laurent, R1956): the leap reaches 2 m and aims at your legs; 'swim': "a swimming animation with very slow swimming speed at the water's surface".
var FleaAnim = (function () {
  var PI = Math.PI, V = null;
  function A() { return CONFIG.fleas.anim; }
  function cl(k) { return Math.max(0, Math.min(1, k)); }
  function sm(k) { k = cl(k); return k * k * (3 - 2 * k); }
  function lerp(a, b, k) { return a + (b - a) * k; }
  function hash(n) { var x = Math.sin(n * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); }
  function burst(t, every, len, seed) { // 0..1..0 for len s once in every `every` s, at a varying moment
    var n = Math.floor(t / every + seed), u = t - (n - seed) * every, st = hash(n * 3.1 + seed) * Math.max(0, every - len);
    return u > st && u < st + len ? Math.sin(PI * (u - st) / len) : 0;
  }

  function pose(model, s) {
    if (!V) V = new THREE.Vector3();
    var ud = model.userData, sp = ud.spec, An = A(), t = s.t || 0, dt = s.dt || 0, mode = s.mode || 'idle', k = cl(s.k || 0), sc = ud.length;
    var st = ud.st || (ud.st = { ph: 0, seed: Math.random() * 10 });
    var rig = ud.rig, body = ud.body, look = ud.look, seed = st.seed;
    var by = sp.hipY, pitch = 0, roll = 0, bx = 0, bz = 0, open = sp.idleOpen || 0.08, headYaw = 0, headPitch = 0, pump = 0;
    var rx = 0, ry = 0, rz = 0, rpitch = 0, rroll = 0, scrabble = 0, rubK = 0, raise = 0, flyK = 0, crouchK = 0, curl = 0;
    var strideU = An.stride * 1, liftU = An.lift, speedU = (s.speed || 0) / sc;

    // ---- the gait: tripods, the feet planted in stance ----
    st.ph += dt * speedU * An.stance / strideU;
    var twitch = burst(t, An.twitch.every, An.twitch.burst, seed) * Math.sin(t * An.twitch.hz * PI * 2);
    var breathe = Math.sin(t * 1.6 + seed) * 0.006;
    by += breathe; open += twitch * An.twitch.amp * 1.5;
    headYaw = Math.max(-0.6, Math.min(0.6, s.lookYaw || 0)) * 0.8; headPitch = Math.max(-0.4, Math.min(0.4, s.lookPitch || 0)) * 0.6;

    if (mode === 'emerge') { // claws out of the surface nose first, scrabbling, then settles
      var ko = sm(k);
      ry = -(1 - ko) * 1.05 / ud.unit; rz = -(1 - ko) * 0.35 / ud.unit; rpitch = -0.95 * (1 - sm(k / 0.85)); scrabble = 1 - sm((k - 0.7) / 0.3);
      open = 0.2 + 0.35 * Math.max(0, Math.sin(t * 9 + seed)) * scrabble;
    } else if (mode === 'whistle') { // rises tall on its legs, the front up toward the player, the whole body shuddering
      var W = An.whistle, env = sm(k / 0.18) * (1 - sm((k - 0.88) / 0.12));
      by *= 1 + 0.32 * env; pitch = -W.rise * env; raise = env;
      bx = Math.sin(t * W.shudder * PI * 2) * W.amp * 0.4 * env; roll = Math.sin(t * W.shudder * PI * 2 + 1) * 0.06 * env;
      open = (sp.idleOpen || 0.08) + 0.3 * env + (look === 'A' ? 0.18 * Math.sin(t * 34) * env : 0);
      if (look === 'B') rubK = env; if (look === 'C') pump = env;
    } else if (mode === 'leap') { // a crouch, then the flight: an arc that ends at the player's face, every weapon open
      var L = An.leap, kc = L.crouch / (L.crouch + L.flight), u = k < kc ? k / kc : 1, f = k < kc ? 0 : (k - kc) / (1 - kc);
      crouchK = sm(u) * (1 - sm(f / 0.12)); by *= 1 - 0.45 * crouchK; pitch = -0.12 * crouchK; open = 0.02 * (1 - f);
      if (f > 0) {
        flyK = sm(f / 0.15);
        var distU = L.dist / sc, y1 = s.miss ? 0 : L.hitY / sc - sp.hipY, pk = L.peak / sc; // a miss lands on the floor where your legs were
        rz = f * distU; ry = lerp(0, y1, f) + pk * 4 * f * (1 - f);
        rpitch = -Math.atan2(y1 + pk * 4 * (1 - 2 * f), distU) * 0.85 * flyK; ry += Math.abs(rpitch) * 0.45; open = sm(f / 0.55); // pitched about its middle, not its feet (T22)
      }
    } else if (mode === 'swim') { // floats with the surface across its middle, paddling: legs row in pairs, the feelers slap forward, the belly bobs
      var SW = An.swim, ph = t * SW.hz * PI * 2;
      ry = -by - 0.14; rpitch = -0.12 + Math.sin(ph * 0.5 + seed) * 0.05; rroll = Math.sin(ph * 0.5) * 0.06; by += Math.sin(ph) * SW.bob / sc; open = 0.1;
      st.swimPh = ph;
    } else if (mode === 'dead') { // flips onto its back, the legs curl in, a last twitch
      var D = An.dead, tot = D.flip + D.curl, kf = sm(k * tot / D.flip), kcu = sm((k * tot - D.flip * 0.5) / D.curl);
      rroll = PI * kf; ry = ud.topY * kf + Math.sin(PI * kf) * ud.legReach * 0.62; // lifted mid-roll so the legs swing over the floor curl = kcu; open = 0.45 * kcu; headYaw = 0; headPitch = 0;
    }

    // ---- the floor guard (T22: no part under the floor): the belly stays over it, except while it rolls over dead ----
    if (mode !== 'dead' && mode !== 'emerge' && mode !== 'swim') by = Math.max(by, -ud.bottomY + 0.03);
    // ---- apply the body ----
    rig.position.set(rx, ry, rz); rig.rotation.set(rpitch, 0, rroll);
    body.position.set(bx, by, bz); body.rotation.set(pitch, 0, roll); body.updateMatrix();
    ud.head.rotation.y = headYaw * (1 - flyK); ud.head.rotation.x = (ud.headRestX || 0) - headPitch * (1 - flyK);
    ud.jaws.forEach(function (j) { j.g.rotation[j.ax] = lerp(j.rest, j.open, cl(open)); });
    if (ud.abd) { var pp = 1 + 0.07 * Math.sin(t * 13) * pump; ud.abd.scale.set(pp, pp, 1 + (pp - 1) * 0.5); ud.abd.rotation.y = Math.sin(t * 0.9 + seed) * 0.04; }

    // ---- the legs ----
    var deadTw = mode === 'dead' && k > 0.95 ? burst(t, 1.6, 0.25, seed + 3) : 0;
    ud.legs.forEach(function (lg, i) {
      V.set(lg.hip0[0], lg.hip0[1], lg.hip0[2]).applyMatrix4(body.matrix); lg.hip.position.copy(V);
      var fx = lg.foot[0], fy = lg.foot[1], fz = lg.foot[2], s1 = lg.s, x = fx, y = 0, z = fz;
      var walker = lg.kind === 'walk' || lg.kind === 'jump';
      if (walker) { y = An.toe; // the hooked tip hangs below the foot point
        var big = lg.kind === 'jump' ? 0.55 : 1, p = ((st.ph + ((lg.pair + (s1 > 0 ? 1 : 0)) % 2) * 0.5) % 1 + 1) % 1;
        if (p < An.stance) z += strideU * big * (0.5 - p / An.stance);
        else { var w = (p - An.stance) / (1 - An.stance); z += strideU * big * (-0.5 + w); y += Math.sin(PI * w) * liftU * big; }
        if (twitch && i === (Math.floor(t / An.twitch.every + seed) % ud.legs.length)) y += Math.abs(twitch) * 0.04;
      } else { // raised legs (B's hooks, C's feelers): held up in front, feeling the air, turning with the head
        var Q = An.quest, wv = Math.sin(t * Q.hz * PI * 2 + (s1 > 0 ? 0 : 1.9) + seed);
        y = body.position.y + fy + (lg.kind === 'quest' ? wv * 0.06 * Q.amp / 0.35 : wv * 0.015) + raise * 0.12;
        x = fx + headYaw * 0.15 + (lg.kind === 'arm' ? 0 : wv * 0.03); z = fz + raise * 0.08 + (lg.kind === 'arm' ? Math.abs(twitch) * 0.04 : 0);
      }
      if (mode === 'swim') { var sp2 = st.swimPh + (s1 > 0 ? PI : 0) + lg.pair * 0.7, row = Math.sin(sp2);
        if (walker) { x = fx * 1.15; y = body.position.y + 0.06 + Math.max(0, Math.cos(sp2)) * 0.05; z = fz + row * An.swim.stroke; } // spread wide and flat at the surface, rowing
        else { x = fx * 1.1; y = body.position.y + 0.12 + Math.max(0, Math.sin(sp2 * 0.5)) * 0.1; z = fz + 0.1 + row * 0.06; } }
      if (scrabble) { var sw = Math.sin(t * 15 + i * 1.7); y = Math.max(y, body.position.y * 0.3 + Math.max(0, sw) * 0.25 * scrabble); z += sw * 0.18 * scrabble; }
      if (rubK && lg.kind === 'jump') { z += Math.sin(t * 46) * 0.03 * rubK; }
      if (crouchK) { if (lg.kind === 'jump') z += 0.08 * crouchK; if (!walker) { y = lerp(y, body.position.y + 0.02, crouchK * 0.7); x *= 1 - 0.35 * crouchK; } }
      if (flyK) { // in the air: B's spring legs straight out behind, its hooks open; A's and C's legs reach for the face
        var ty, tz, tx;
        if (lg.kind === 'jump') { tx = s1 * 0.3; ty = by - 0.4; tz = -1.0; }
        else if (lg.kind === 'arm') { tx = s1 * 0.42; ty = by + 0.3; tz = 0.5; } // loop 2: spread wider, the hooks open round your face
        else if (look === 'B') { tx = s1 * 0.32; ty = by - 0.18; tz = fz * 0.4 + 0.08; }
        else if (lg.pair === 0) { tx = s1 * (look === 'A' ? 0.34 : 0.22); ty = by + (look === 'A' ? 0.12 : 0.18); tz = look === 'A' ? 0.62 : 0.7; }
        else { tx = fx * 0.85; ty = by - 0.08 + lg.pair * 0.02; tz = fz * 0.35 + 0.22; }
        x = lerp(x, tx, flyK); y = lerp(y, ty, flyK); z = lerp(z, tz, flyK);
      }
      if (curl) { var hp = lg.hip.position; x = lerp(x, hp.x * 1.15, curl); y = lerp(y, hp.y - 0.12, curl); z = lerp(z, hp.z + (lg.pair - 1) * 0.06, curl);
        if (deadTw && i % 3 === 1) { y -= deadTw * 0.12; x += s1 * deadTw * 0.08; } }
      lg.kneeDown = mode === 'dead' && rroll > PI / 2;
      FleaModel.ik(lg, x, y, z);
      if (rubK && lg.kind === 'jump') lg.hip.rotation.z = Math.sin(t * 46) * 0.05 * rubK; else lg.hip.rotation.z = 0;
    });
  }
  return { pose: pose };
})();
