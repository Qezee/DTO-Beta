// Astropod procedural animator (Round 43). Phase 1 ported the old motion; Phase 4 (this file) adds the real
// insect motion for the new models (R177, R178): planted feet with two-bone IK, a gait for any number of legs,
// coil and uncoil round surface changes, a midair coil on ceiling drops, a curl-up on its side when it dies,
// the mandible snap on a click, the rear-and-strike bite, scrabbling legs, a flinch and idle life.
//
// AstropodAnim.animate(model, state, t, dt, opts) -> events [{ type: 'footfall', feet } | { type: 'click' } |
//                                                           { type: 'bite' } | { type: 'land' }]
//   model: AstropodModel.make() (new contract, astropod-rework-plan.md s7) or Astropod.make() (old model: the Phase 1
//          port of Astropod.animate, unchanged; it ignores everything below except opts.speed, opts.size, opts.moving).
//   state: still | wander | investigate | search | chase | contact | waitDoor | emerge | burrow | dead | drop |
//          flinch | click | eat (and the old base modes skitter, reared).
//   t: seconds (absolute), dt: seconds this frame. Call it after the game has placed the model for this frame
//          (astropods.js pose()): the animator reads the model's world transform to plant the feet.
//   opts (all optional):
//     feel:       'twitchy' | 'heavy' (CONFIG.anim.astropod.feels); default CONFIG.anim.astropod.feel.
//     size:       size factor; default model.scale.x.
//     transition: { progress: 0..1, kind: 'concave' | 'convex' } while the game turns it round a 90 degree edge
//                 (astropods.js: progress = 1 - p.transT / p.transDur; floor, wall and ceiling edges in rooms are
//                 'concave', the top edge of a prop 'convex'). The body coils as the head takes the new surface and
//                 uncoils after. Omit (or null) when not turning.
//     airborne:   { progress: 0..1 } while it falls from the ceiling (or a wall); omit to time the drop state on
//                 its own (CONFIG drop.time). The 'land' event fires when airborne ends or the state leaves 'drop'.
//     treadmill:  true = the model stays in place and the ground moves under it at opts.speed m/s (viewer only).
//     speed:      m/s, only with treadmill. In the game the walking speed is measured from the model's own motion.
//     floorY:     world height of the floor (game): no foot target goes below it (R182).
//     teleport:   true = this frame's position jump is not walking: the feet are put down where they belong.
// AstropodAnim.trigger(model, 'click' | 'flinch'): one-shots over whatever state is playing.
// AstropodAnim.reset(model): back to rest and forget the feet (the viewer's scrub bar replays from t = 0).
// AstropodAnim.states(): the state names.
// Everything tunable is in CONFIG.anim.astropod. Frame-rate independent (dt-based easing, phase-timed steps).
var AstropodAnim = (function () {
  function cfg() { return CONFIG.anim.astropod; }
  function clamp(x, a, b) { return x < a ? a : x > b ? b : x; }
  function frac(x) { return x - Math.floor(x); }
  function smooth(x) { x = clamp(x, 0, 1); return x * x * (3 - 2 * x); }
  function ease(k, s) { k = clamp(k, 0, 1); var a = Math.pow(k, s), b = Math.pow(1 - k, s); return a / (a + b); }
  function approach(cur, target, rate, dt) { return cur + (target - cur) * (1 - Math.exp(-rate * dt)); }
  function rnd(a) { a.seed = (Math.imul(a.seed, 1664525) + 1013904223) >>> 0; return a.seed / 4294967296; }

  var T = null; // scratch vectors (THREE is loaded after this file in some pages, so built on first use)
  function tmp() {
    if (T) return T;
    T = { v1: new THREE.Vector3(), v2: new THREE.Vector3(), v3: new THREE.Vector3(), v4: new THREE.Vector3(),
          q1: new THREE.Quaternion(), m1: new THREE.Matrix4(), box: new THREE.Box3(), mb: new THREE.Box3(), ax: { x: new THREE.Vector3(1, 0, 0), y: new THREE.Vector3(0, 1, 0), z: new THREE.Vector3(0, 0, 1) } };
    return T;
  }

  // ---- Per-model memory ----
  function mem(model) {
    var u = model.userData;
    if (u._anim) return u._anim;
    var a = u._anim = { state: null, stateT: 0, clickT: -1, prevLift: [], prevChew: 0, isNew: !!(u.spine && u.spine.length) };
    if (u.rearAmt === undefined) u.rearAmt = 0;
    if (a.isNew) setupNew(model, a);
    return a;
  }
  function r0(o) { return o.userData._r0; }

  // Rest data for the new contract, measured once at rest (every pivot has zero rotation at rest, per Agent M)
  function setupNew(model, a) {
    var u = model.userData, V = THREE.Vector3;
    function keep(o) { if (o && !o.userData._r0) { o.userData._r0 = o.rotation.clone(); o.userData._p0 = o.position.clone(); } }
    u.spine.forEach(keep); keep(u.front); keep(u.head);
    (u.legs || []).forEach(function (l) { keep(l.hip); keep(l.knee); });
    (u.antennae || []).forEach(function (n) { keep(n.base); keep(n.seg2); keep(n.seg3); });
    (u.mandibles || []).forEach(keep);
    u.spine[0].rotation.order = 'ZYX'; // the dead roll turns the whole curled body about its length
    a.seed = 0;
    for (var i = 0; i < model.uuid.length; i++) a.seed = (Math.imul(a.seed, 31) + model.uuid.charCodeAt(i)) >>> 0;
    // Spine joints' places along the body, 0 at the tail joint to 1 at the neck (segments differ in length)
    var z = [], acc = 0;
    u.spine.forEach(function (j, k) { acc += k ? j.position.z : 0; z.push(acc); });
    var zHead = acc + (u.head ? u.head.position.z : 0.4);
    a.along = z.map(function (v) { return v / (zHead || 1); });
    a.frontIndex = u.spine.indexOf(u.front);
    // Legs: bones and the foot's rest place in its hip's parent space and in model space
    var pairs = Math.max(1, (u.legs || []).length / 2), maxIdx = 0;
    (u.legs || []).forEach(function (l) { maxIdx = Math.max(maxIdx, l.index); });
    a.pairs = pairs;
    a.legs = (u.legs || []).map(function (l) {
      var up = l.knee.position.clone(), lo = l.foot.position.clone();
      var restLocal = l.hip.position.clone().add(up).add(lo);
      var restModel = restLocal.clone(), o = l.hip.parent;
      while (o && o !== model) { restModel.applyMatrix4(new THREE.Matrix4().compose(o.position, o.quaternion, o.scale)); o = o.parent; }
      var axis = tmp().ax[l.kneeAxis || 'z'].clone();
      return { l: l, up: up, lo: lo, a: up.length(), b: lo.length(), axis: axis, restLocal: restLocal, restModel: restModel,
               front: l.index === maxIdx, pair: l.index, theta: 0, anchor: new V(), lastW: new V(), from: new V(),
               step: null, prevG: 1, offset: new V(), override: 0, twitch: 0 };
    });
    a.inited = false; a.phase = 0; a.vel = new V(); a.yawRate = 0; a.prevPos = null; a.prevFwd = null;
    a.coil = u.spine.map(function () { return 0; }); a.drop = 0; a.dropP = 0; a.wasAir = false; a.squashT = -1;
    a.nextShift = 0; a.deadLift = 0; a.deadSide = rnd(a) < 0.5 ? -1 : 1; a.twitches = []; a.flinchT = -1; a.biteP = 0;
    a.bitePrev = 0; a.headYaw = 0;
    a.erratic = !!u.mangler; a.jolt = 0; a.joltSide = 1; a.seed0 = a.seed % 13; // 2026-11-22 Manglers: the stumbling gait (CONFIG.anim.astropod.mangler)
    a.legs.forEach(function (g) { g.jit = 0; });
  }

  function reset(model) {
    var u = model.userData;
    u.rearAmt = 0;
    if (u._anim && u._anim.isNew) {
      var all = [].concat(u.spine, [u.front, u.head], (u.legs || []).reduce(function (s, l) { return s.concat([l.hip, l.knee]); }, []),
        (u.antennae || []).reduce(function (s, n) { return s.concat([n.base, n.seg2, n.seg3]); }, []), u.mandibles || []);
      all.forEach(function (o) { if (o && r0(o)) { o.rotation.copy(r0(o)); o.position.copy(o.userData._p0); } });
    }
    // Old model only (no spine): its rear bobs from y 0. On a new model rear = spine[0], whose rest y is the hip height
    if (u.rear && !u.spine) u.rear.position.y = 0;
    delete u._anim;
  }

  function trigger(model, what) {
    var a = mem(model);
    if (what === 'click') a.clickT = 0;
    if (what === 'flinch') a.flinchT = 0;
  }

  // Click snap (R178): open, then snap shut, hold, relax. Returns the close amount (-open .. +1)
  function snapAmount(k, C) {
    var o = C.click.openTime, s = C.click.snapTime, h = C.click.holdTime, r = C.click.relaxTime;
    if (k < o) return -C.click.open * (k / o);
    if (k < o + s) return -C.click.open + (1 + C.click.open) * ((k - o) / s);
    if (k < o + s + h) return 1;
    if (k < o + s + h + r) return 1 - (k - o - s - h) / r;
    return 0;
  }

  function animate(model, state, t, dt, opts) {
    opts = opts || {};
    dt = dt || 0.016;
    var C = cfg(), u = model.userData, a = mem(model), events = [];
    var map = C.states[state] || state; // base mode (old model)
    var prevState = a.state;
    if (state !== a.state) {
      if (a.state === 'drop' && !a.isNew && state !== 'dead') events.push({ type: 'land' });
      a.state = state; a.stateT = 0;
      if (state === 'click') a.clickT = 0;
      if (state === 'flinch') a.flinchT = 0;
    } else a.stateT += dt;

    // Mandible close amount from the click snap (one-shot) or the looping 'click' preview state
    var snap = 0;
    if (a.clickT >= 0) {
      var k0 = a.clickT; a.clickT += dt;
      var snapAt = C.click.openTime + C.click.snapTime;
      if (k0 < snapAt && a.clickT >= snapAt) events.push({ type: 'click' });
      snap = snapAmount(a.clickT, C);
      var total = snapAt + C.click.holdTime + C.click.relaxTime;
      if (a.clickT > total) a.clickT = state === 'click' && a.clickT > total + C.click.repeatPause ? 0 : (state === 'click' ? a.clickT : -1);
    }

    if (a.isNew) return animateNew(model, state, prevState, t, dt, opts, a, C, snap, events);

    // ---- Old model (src/astropod.js): exactly Astropod.animate (Phase 1 port), plus the snap and a dead fold ----
    var mode = map === 'skitter' && opts.moving === false ? 'still' : map;
    var target = mode === 'reared' ? 1 : 0;
    u.rearAmt += (target - u.rearAmt) * Math.min(1, dt * C.rearEase);
    var moving = mode === 'skitter';
    var speed = !moving ? 0 : opts.speed > 0 ? Math.min(C.strideMax, opts.speed * C.stridePerMps / (opts.size || 1)) : C.stride;
    if (opts.speed > 0) { a.phase = (a.phase || 0) + speed * dt; } else a.phase = t * speed;
    var phase = a.phase;
    var dead = state === 'dead' ? Math.min(1, a.stateT / C.dead.time) : 0;
    dead = dead * dead * (3 - 2 * dead);
    u.front.rotation.x = -0.42 * u.rearAmt;
    u.head.rotation.x = 0.25 * u.rearAmt;
    var lift = [];
    u.legs.forEach(function (l, i) {
      var ph = phase + l.index * 0.75 + (l.side > 0 ? Math.PI : 0);
      l.hip.rotation.y = moving ? Math.sin(ph) * 0.35 * l.side : 0;
      l.hip.rotation.z = moving ? Math.max(0, Math.cos(ph)) * 0.22 * l.side : 0;
      if (u.rearAmt > 0.5 && l.index >= 5) l.hip.rotation.z = (0.5 + 0.3 * Math.sin(t * 9 + l.index)) * l.side;
      if (dead) l.hip.rotation.z = C.dead.legFold * dead * l.side;
      lift[i] = moving ? Math.cos(ph) : -1;
    });
    footfalls(a, lift, events);
    u.rear.position.y = moving ? Math.abs(Math.sin(t * 14)) * 0.025 : 0;
    u.antennae.forEach(function (n) {
      var tw = mode === 'reared' ? 1.6 : moving ? 0.6 : 0.4;
      n.base.rotation.x = Math.sin(t * 2.3 * tw + n.side) * 0.18 - (mode === 'reared' ? 0.35 : 0);
      n.base.rotation.y = Math.sin(t * 1.7 * tw + n.side * 2) * 0.2;
      n.seg2.rotation.x = Math.sin(t * 3.1 * tw + n.side) * 0.15;
      n.seg3.rotation.x = Math.sin(t * 4.0 * tw) * 0.2;
    });
    var chew = mode === 'reared' ? Math.sin(t * 12) : 0;
    u.mandibles.forEach(function (m, i) {
      var base = mode === 'reared' ? Math.sin(t * 12) * 0.25 : Math.sin(t * 2) * 0.05;
      if (snap) base = snap * C.click.oldAngle;
      m.rotation.y = base * (i ? -1 : 1);
    });
    if (mode === 'reared' && a.prevChew > 0 && chew <= 0) events.push({ type: 'bite' });
    a.prevChew = chew;
    return events;
  }

  // One 'footfall' event per frame when any foot touches down (old model: lift phase crosses from up to down)
  function footfalls(a, lift, events) {
    var n = 0;
    for (var i = 0; i < lift.length; i++) {
      var prev = a.prevLift[i];
      if (prev !== undefined && prev > 0 && lift[i] <= 0) n++;
      a.prevLift[i] = lift[i];
    }
    if (n) events.push({ type: 'footfall', feet: n });
  }

  // ---- New contract ----
  var WALK = { wander: 1, investigate: 1, search: 1, chase: 1, skitter: 1, still: 1, waitDoor: 1, click: 1, flinch: 1, contact: 1, eat: 1 };

  function animateNew(model, state, prevState, t, dt, opts, a, C, snap, events) {
    var u = model.userData, S = u.spine, n = S.length, X = tmp();
    var F = C.feels[opts.feel || C.feel] || C.feels.twitchy;
    var size = opts.size || model.scale.x || 1;

    // World frame of the model this frame (placed by the game or the viewer)
    model.updateMatrixWorld(true);
    var me = model.matrixWorld.elements;
    var pos = X.v1.set(me[12], me[13], me[14]).clone();
    var up = new THREE.Vector3(me[4], me[5], me[6]).normalize();
    var fwd = new THREE.Vector3(me[8], me[9], me[10]).normalize();

    // ---- What the state asks for ----
    var dig = state === 'emerge' || state === 'burrow';
    var dead = state === 'dead' ? smooth(a.stateT / C.dead.time) : 0;
    var trans = opts.transition && opts.transition.progress != null ? opts.transition : null;
    var air = null;
    if (opts.airborne && opts.airborne.progress != null) air = clamp(opts.airborne.progress, 0, 1);
    else if (state === 'drop' && !opts.airborne) air = clamp(a.stateT / C.drop.time, 0, 1);
    if (state === 'dead') air = null;
    if (a.wasAir && air === null) { events.push({ type: 'land' }); a.squashT = 0; a.inited = false; }
    a.wasAir = air !== null;

    // ---- Walking speed: measured from the model's motion (or the viewer's treadmill) ----
    var vNow = new THREE.Vector3(), yaw = 0, jump = false;
    if (a.prevPos && dt > 0) {
      vNow.subVectors(pos, a.prevPos).multiplyScalar(1 / dt);
      if (opts.teleport || vNow.length() * dt > C.feet.snap * size) { jump = true; vNow.set(0, 0, 0); }
      var pf = a.prevFwd.clone().addScaledVector(up, -a.prevFwd.dot(up)).normalize();
      var cf = fwd.clone().addScaledVector(up, -fwd.dot(up)).normalize();
      yaw = Math.atan2(pf.clone().cross(cf).dot(up), clamp(pf.dot(cf), -1, 1)) / dt;
      if (trans) { vNow.set(0, 0, 0); yaw = 0; } // the edge turn is not walking: feet re-step instead
    }
    var tread = opts.treadmill && opts.speed > 0 && !dead && air === null ? opts.speed : 0;
    if (dig && !dead) tread = Math.max(tread, C.dig.speed * size);
    if (tread) vNow.addScaledVector(fwd, tread);
    vNow.addScaledVector(up, -vNow.dot(up));
    a.vel.lerp(vNow, 1 - Math.exp(-12 * dt));
    a.yawRate = approach(a.yawRate, yaw, 12, dt);
    a.prevPos = pos.clone(); a.prevFwd = fwd.clone();
    var speed = a.vel.length();
    var moving = !trans && air === null && !dead && (speed > 0.08 * size || Math.abs(a.yawRate) > 0.35);
    var cadence = 0;
    if (moving) {
      cadence = speed / (F.strideLen * size * (a.erratic && C.mangler.strideMul ? C.mangler.strideMul : 1));
      if (Math.abs(a.yawRate) > 0.35) cadence = Math.max(cadence, F.turnCadence);
      cadence = clamp(cadence, F.cadenceMin, F.cadenceMax * (dig ? 1.3 : 1));
    }
    var E = a.erratic ? C.mangler : null;
    if (E && moving) cadence *= 1 + E.cadenceJitter * Math.sin(t * 2.1 + (a.seed0 || 0)) * Math.sin(t * 3.3 + 1.7);
    if (E) a.jolt *= Math.exp(-E.joltDecay * dt);
    a.phase += 0.5 * (cadence + (a.prevCad || 0)) * dt; // trapezoid: the same phase at 30 and 144 fps while speeding up
    a.prevCad = cadence;
    var gaitAmt = moving ? clamp(speed / (1.0 * size), 0, 1) : 0;

    // ---- Rear-up, bite, flinch, coil, drop, dead amounts ----
    var rearT = 0, strike = 0;
    if (state === 'contact') {
      var bp = frac(a.stateT / C.bite.period), sa = C.bite.strikeAt, st = C.bite.strikeTime / C.bite.period;
      rearT = 1;
      strike = bp >= sa && bp < sa + st * 2.5 ? Math.sin(clamp((bp - sa) / (st * 2.5), 0, 1) * Math.PI) : 0;
      if (a.biteP < sa && bp >= sa) events.push({ type: 'bite' });
      a.biteP = bp;
    } else if (state === 'eat' && C.eat) { // 2026-11-17: eating another Astropod: barely reared, head low, quick tearing strikes
      var ep = frac(a.stateT / C.eat.period), est = C.eat.strikeTime / C.eat.period * 2.5;
      rearT = C.eat.rear;
      strike = ep < est ? Math.sin(ep / est * Math.PI) : 0;
      a.biteP = 0;
    } else a.biteP = 0;
    var headDown = state === 'eat' && C.eat ? C.eat.headDown : C.bite.headDown;
    if (state === 'waitDoor') rearT = 0.35;
    u.rearAmt = approach(u.rearAmt, dead || air !== null ? 0 : rearT, C.rearEase, dt);
    var fl = 0;
    if (a.flinchT >= 0) { a.flinchT += dt; var fk = a.flinchT / C.flinch.time; fl = fk < 1 ? Math.sin(Math.min(1, fk * 3) * Math.PI / 2) * (1 - fk) : 0; if (fk >= 1) a.flinchT = -1; }
    // Drop: coil in fast, hold, uncoil before landing
    var dropAmt = 0;
    if (air !== null) {
      var D = C.drop;
      dropAmt = air < D.coilIn ? smooth(air / D.coilIn) : air < D.uncoilAt ? 1 : 1 - smooth((air - D.uncoilAt) / (1 - D.uncoilAt - 0.05));
    }
    a.drop = approach(a.drop, dropAmt, 25, dt);
    var squash = 0;
    if (a.squashT >= 0) { a.squashT += dt; var sk = a.squashT / C.drop.squashTime; squash = sk < 1 ? Math.sin(sk * Math.PI) * (1 - sk * 0.5) : 0; if (sk >= 1) a.squashT = -1; }

    // Coil round an edge: segment k's bend relative to the model is +-A for those already round the edge (front)
    // and -+A for those still on the old surface, with the boundary running from head (progress 0) to tail (1)
    var coilTarget = S.map(function () { return 0; });
    if (trans) {
      var p = clamp(trans.progress, 0, 1), sign = trans.kind === 'convex' ? 1 : -1, amp = C.coil.amount * Math.sin(p * Math.PI);
      var c = 1 - p, w = C.coil.width, prevTheta = 0;
      for (var k = 0; k < n; k++) {
        var th = sign * amp * (smooth((a.along[k] - c) / w + 0.5) - 0.5);
        coilTarget[k] = th - prevTheta; prevTheta = th;
      }
    }
    for (var k2 = 0; k2 < n; k2++) a.coil[k2] = trans ? approach(a.coil[k2], coilTarget[k2], 40, dt) : approach(a.coil[k2], 0, C.coil.settle, dt);

    // ---- Spine and head ----
    var breathe = C.idle.breathe * Math.sin(t * C.idle.breatheRate * Math.PI * 2);
    var curlPer = (C.dead.curl * dead + C.drop.curl * a.drop) / Math.max(1, n - 1);
    S.forEach(function (j, k) {
      var r = r0(j), rx = r.x + a.coil[k];
      if (k > 0) rx += curlPer + breathe / n;
      else rx -= curlPer * (n - 1) * 0.5; // centre the curl: both ends bend in (a ball, not a nod)
      if (moving && k > 0) rx += F.ripple * gaitAmt * Math.sin(a.phase * Math.PI * 4 - a.along[k] * Math.PI * 2);
      if (k === a.frontIndex) rx += -C.rear.angle * u.rearAmt + C.bite.strikeDrop * strike - C.flinch.recoil * fl;
      j.rotation.x = rx;
      j.rotation.y = r.y;
      j.rotation.z = r.z + (k === 0 ? a.deadSide * C.dead.roll * dead + (moving ? F.sway * gaitAmt * Math.sin(a.phase * Math.PI * 2) : 0) : 0);
    });
    var bob = moving ? F.bob * gaitAmt * Math.abs(Math.sin(a.phase * Math.PI * 2 * (a.pairs <= 3 ? 1 : 1))) : 0;
    if (E && a.jolt > 0.001) { S[0].rotation.z += a.joltSide * E.joltRoll * a.jolt; S[0].rotation.x += E.joltPitch * a.jolt; bob -= E.joltDrop * a.jolt; }
    S[0].position.y = S[0].userData._p0.y + bob - C.drop.squash * squash + a.deadLift;
    if (u.head && S.indexOf(u.head) < 0) {
      var hr = r0(u.head);
      var look = state === 'search' ? Math.sin(a.stateT * 2.2) * C.idle.searchSweep : (!moving && !dead ? Math.sin(t * 0.7 + a.seed % 7) * C.idle.headLook * 0.5 : 0);
      a.headYaw = approach(a.headYaw, look, 6, dt);
      var jerk = snap > 0 ? C.click.headJerk * snap : 0;
      u.head.rotation.set(hr.x + C.rear.head * u.rearAmt + headDown * strike + C.flinch.head * fl * -1 - jerk + curlPer * 1.2,
                          hr.y + a.headYaw * (1 - dead), hr.z);
    }
    model.updateMatrixWorld(true);
    // Floor guard for the body (R182): rearing tips the plate behind the front joint down; lift the body by what is
    // missing before the legs are solved, so the feet stay planted (head and legs left out: handled on their own)
    if (!dead && air === null) {
      lowestLocal(model, S[0], GL, 'leg', u.head);
      if (GL.y < C.guard.clear * size * 0.5) { S[0].position.y += (C.guard.clear * size * 0.5 - GL.y) / size; model.updateMatrixWorld(true); }
    }

    // ---- Legs ----
    var Lg = a.legs, L = Lg.length, home = [], i;
    for (i = 0; i < L; i++) home.push(Lg[i].restModel.clone().add(Lg[i].offset).applyMatrix4(model.matrixWorld));
    if (!a.inited || jump) {
      for (i = 0; i < L; i++) { Lg[i].anchor.copy(home[i]); Lg[i].step = null; Lg[i].lastW.copy(home[i]); }
      a.inited = true; a.nextShift = t + 1;
    }
    // Treadmill: the ground slides back under standing feet
    if (tread) for (i = 0; i < L; i++) if (!Lg[i].step) Lg[i].anchor.addScaledVector(fwd, -tread * dt);
    // Overrides: legs tucked in the air, folded when dead, front legs clawing when reared
    // (tuck only while airborne: once down, what is left of it would fold the legs into the floor, R182)
    var tuck = Math.max(air !== null ? a.drop * C.drop.tuck : 0, dead);
    var landed = 0, stepping = 0;
    for (i = 0; i < L; i++) if (Lg[i].step) stepping++;
    var duty = F.duty, swing = 1 - duty, wave = a.pairs <= 3 ? 0.5 : F.wave;

    // Idle and re-step logic (standing, turning round edges): legs furthest from home step first, a few at a time
    if (!moving && air === null && !dead) {
      var thresh = (trans ? C.feet.transStep : C.feet.idleStep) * size, maxN = trans ? 4 : C.feet.maxIdleSteppers;
      var order = Lg.map(function (g, j) { return j; }).sort(function (x, y) {
        return trans ? Lg[y].pair - Lg[x].pair : Lg[y].anchor.distanceTo(home[y]) - Lg[x].anchor.distanceTo(home[x]);
      });
      // Idle foot shifts now and then (a random leg settles a little differently)
      if (!trans && t >= a.nextShift && WALK[state]) {
        var pick = Lg[Math.floor(rnd(a) * L) % L];
        if (!pick.step) {
          var ang = rnd(a) * Math.PI * 2, rr = 0.1 * rnd(a);
          pick.offset.set(Math.cos(ang) * rr, 0, Math.sin(ang) * rr);
          var hp = pick.restModel.clone().add(pick.offset).applyMatrix4(model.matrixWorld);
          home[Lg.indexOf(pick)] = hp;
          startStep(pick, hp, C.feet.idleStepTime * Math.sqrt(size), true);
          stepping++;
        }
        a.nextShift = t + F.idleShift[0] + rnd(a) * (F.idleShift[1] - F.idleShift[0]);
      }
      for (var oi = 0; oi < L && stepping < maxN; oi++) {
        var j3 = order[oi], g3 = Lg[j3];
        if (g3.step || g3.anchor.distanceTo(home[j3]) <= thresh) continue;
        if (neighbourStepping(Lg, g3)) continue;
        startStep(g3, home[j3], C.feet.idleStepTime * Math.sqrt(size) * (trans ? 0.8 : 1), true);
        stepping++;
      }
    }
    if (moving) for (i = 0; i < L; i++) Lg[i].offset.set(0, 0, 0);

    var omega = up.clone().multiplyScalar(a.yawRate);
    var stepH = (dig ? C.dig.stepHeight : F.stepHeight) * size;
    for (i = 0; i < L; i++) {
      var g = Lg[i], l = g.l;
      // Gait: each leg's swing window in the cycle; back-to-front wave, the two sides half a cycle apart
      var off = frac(-g.pair * wave + (l.side > 0 ? 0.5 : 0) + (g.jit || 0));
      var gp = frac(a.phase + off);
      if (moving && !g.step && gp < swing && (g.prevG >= swing || gp < g.prevG)) {
        // Back-date the start to when the window opened (frame-rate independent at 30 to 144 fps)
        startStep(g, null, swing / cadence, false);
        g.step.t = Math.min(gp / cadence, g.step.dur * 0.5);
        if (E) { // Mangler: this step's time and height rolled; now and then a trip (lands short, the body lurches)
          g.step.dur *= E.durMin + (E.durMax - E.durMin) * rnd(a);
          g.step.h = E.hMin + (E.hMax - E.hMin) * rnd(a);
          if (rnd(a) < E.tripChance) g.step.trip = true;
        }
      }
      g.prevG = moving ? gp : 1;
      var target = new THREE.Vector3();
      if (g.step) {
        var s = g.step; s.t += dt;
        var k3 = clamp(s.t / s.dur, 0, 1);
        if (s.fixed) target.copy(s.to);
        else {
          // Land where home will be halfway through the next stance: lead by the body's velocity and turn
          var lead = (s.dur - s.t) + duty / Math.max(cadence, 0.01) * 0.5;
          var rel = home[i].clone().sub(pos);
          target.copy(home[i]).addScaledVector(a.vel, lead).addScaledVector(omega.clone().cross(rel), lead);
          if (tread) target.addScaledVector(fwd, -tread * (s.dur - s.t)); // the landing spot slides back meanwhile
          if (s.trip) target.copy(s.from.clone().lerp(target, E.tripShort));
        }
        var e = ease(k3, F.swingSharp);
        var w = s.from.clone().lerp(target, e).addScaledVector(up, (s.fixed ? 0.6 : 1) * stepH * (s.h || 1) * Math.sin(k3 * Math.PI));
        g.lastW.copy(w);
        if (k3 >= 1) {
          g.anchor.copy(target); g.step = null; landed++; g.lastW.copy(target);
          if (E && !s.fixed) {
            if (s.trip) { a.jolt = 1; a.joltSide = l.side; }
            g.jit = (rnd(a) * 2 - 1) * E.phaseJitter; // drift off the beat for the next step
            g.prevG = frac(a.phase + frac(-g.pair * wave + (l.side > 0 ? 0.5 : 0) + g.jit));
          }
        }
      } else {
        if (g.anchor.distanceTo(home[i]) > C.feet.snap * size) g.anchor.copy(home[i]);
        g.lastW.copy(g.anchor);
      }
      // World floor (R182): no foot goes below it, also while the body swings round an edge (homes in the turning
      // body's frame can fall under the floor then)
      if (opts.floorY != null) {
        if (g.lastW.y < opts.floorY) g.lastW.y = opts.floorY;
        if (g.anchor.y < opts.floorY) g.anchor.y = opts.floorY;
      }
      // Local overrides (in the hip's parent space): tuck, dead fold and twitches, front-leg claw
      var hipP = l.hip.position, free = air !== null || dead > 0;
      var wantLocal = free ? g.restLocal.clone() : l.hip.parent.worldToLocal(g.lastW.clone());
      if (free) { g.step = null; g.anchor.copy(l.hip.parent.localToWorld(g.restLocal.clone())); }
      var ov = 0, ovLocal = null;
      if (g.front && u.rearAmt > 0.05 && tuck < 0.001) {
        var osc = Math.sin(t * 9 + l.side * 1.3) * 0.08;
        ovLocal = g.restLocal.clone().add(new THREE.Vector3(-l.side * 0.1, C.rear.clawLift + osc, C.rear.clawReach + osc * 0.5));
        ov = u.rearAmt;
      }
      if (ovLocal) {
        wantLocal.lerp(ovLocal, ov);
        // the claw pose is in the body's frame: when the front dips, keep it above the floor too (R182)
        if (opts.floorY != null) {
          KW.copy(wantLocal); l.hip.parent.localToWorld(KW);
          if (KW.y < opts.floorY) { KW.y = opts.floorY; wantLocal.copy(l.hip.parent.worldToLocal(KW)); }
        }
      }
      if (ov > 0.95) { g.anchor.copy(l.hip.parent.localToWorld(wantLocal.clone())); g.step = null; }
      solveLeg(g, wantLocal);
      // R182: a knee never folds through the floor. If it would (a foot left far from a shoved hip), turn the leg's
      // plane half a turn about the hip-to-foot line: the foot stays put and the knee comes up on the other side
      if (opts.floorY != null && !free) {
        l.hip.updateMatrixWorld(true);
        l.knee.getWorldPosition(KW);
        if (KW.y < opts.floorY) {
          KA.copy(wantLocal).sub(l.hip.position).normalize();
          KQ.setFromAxisAngle(KA, Math.PI);
          l.hip.quaternion.premultiply(KQ);
        }
        // A target nearer the hip than the folded leg reaches pushes the foot past it, under the floor: aim instead
        // at the floor point the leg can reach in the same direction, then solve again
        l.hip.updateMatrixWorld(true);
        l.foot.getWorldPosition(KW);
        if (KW.y < opts.floorY - 0.005) floorFoot(g, l, wantLocal, opts.floorY, size);
      }
      // Folded legs (in the air, dead): swing the leg down under the belly at the hip and fold the knee in,
      // blended over the IK pose by the tuck amount; dead legs twitch now and then
      if (tuck > 0.001) {
        var hipA = C.drop.foldHip * (1 - dead) + C.dead.legFold * dead, kneeA = C.drop.foldKnee * (1 - dead) + C.dead.kneeFold * dead;
        if (dead) a.twitches.forEach(function (tw) { if (tw.leg === i) { var kk = (a.stateT - tw.at) / 0.16; if (kk > 0 && kk < 1) hipA -= C.dead.twitchAmp * 3 * Math.sin(kk * Math.PI); } });
        var fh = new THREE.Quaternion().setFromAxisAngle(X.ax[l.hipLiftAxis || 'z'], -(l.hipLiftSign || l.side) * hipA);
        var fk = new THREE.Quaternion().setFromAxisAngle(g.axis, (l.kneeSign != null ? l.kneeSign : l.side) * kneeA);
        l.hip.quaternion.slerp(fh, tuck); l.knee.quaternion.slerp(fk, tuck);
      }
    }
    if (landed) events.push({ type: 'footfall', feet: landed });

    // Dead: schedule twitches once, and keep the body resting on the floor (on its side the body is wider than high)
    if (state === 'dead') {
      if (prevState !== 'dead') {
        a.twitches = [];
        for (var q = 0; q < C.dead.twitches; q++) a.twitches.push({ leg: Math.floor(rnd(a) * L) % Math.max(1, L), at: C.dead.time * 0.8 + rnd(a) * C.dead.twitchTime });
      }
    } else a.deadLift = approach(a.deadLift, 0, 10, dt);

    // ---- Antennae ----
    (u.antennae || []).forEach(function (qn) {
      var tw = (state === 'chase' || state === 'contact' ? 1.6 : moving ? 0.9 : 0.5) * F.antenna, b = r0(qn.base);
      var probe = state === 'waitDoor' || state === 'investigate' ? C.idle.doorProbe : 0;
      var back = 0.5 * a.drop + 0.4 * fl;
      var limp = dead * 0.5;
      qn.base.rotation.set(b.x + Math.sin(t * 2.3 * tw + qn.side) * 0.18 * (1 - dead) - 0.35 * u.rearAmt - probe + back + limp,
                           b.y + Math.sin(t * 1.7 * tw + qn.side * 2) * 0.2 * (1 - dead) + back * 0.4 * qn.side, b.z);
      if (qn.seg2) qn.seg2.rotation.x = r0(qn.seg2).x + Math.sin(t * 3.1 * tw + qn.side) * 0.15 * (1 - dead) + limp * 0.6;
      if (qn.seg3) qn.seg3.rotation.x = r0(qn.seg3).x + Math.sin(t * 4.0 * tw) * 0.2 * (1 - dead) + limp * 0.6;
    });

    // ---- Mandibles: chatter when reared, close on the strike, snap on a click, slow work at rest ----
    (u.mandibles || []).forEach(function (m) {
      var md = m.userData, axis = md.closeAxis || 'y', sign = md.closeSign || 1, rr = r0(m), full = md.closeAngle || C.click.angle;
      var amt = state === 'contact' || state === 'eat' ? Math.sin(t * (state === 'eat' ? 18 : 12)) * 0.25 * (1 - strike) + strike * 1 : Math.sin(t * 2) * 0.05;
      if (dead) amt = 0.3 * dead;
      if (snap) amt = snap;
      m.rotation.copy(rr);
      m.rotation[axis] = rr[axis] + sign * amt * full;
    });

    // ---- Floor guard (R182): on its surface, the head, mandibles and antennae never dip below it. The body and legs
    // are kept up by the gait itself; the head hangs low on these models, so it tilts up just enough. ----
    // Dead (R184): it curls up on its side and, as it dies, settles so about a third of its shell's height is under
    // the floor; the two thirds left show while it fades (legs and antennae may go further under). Dying is the only
    // time any of it may go below the floor. Runs last, after antennae and mandibles are posed.
    if (state === 'dead') {
      if (up.y > 0.9) {
        for (var gp = 0; gp < C.guard.passes; gp++) {
          model.updateMatrixWorld(true);
          // The shell (legs and antennae left out, so it never hovers on legs pushed through the floor), from its
          // exact vertices: the sink is a share of its real height
          X.box.makeEmpty();
          model.traverse(function (o) {
            if (!o.isMesh || o.userData.part === 'leg' || o.userData.part === 'antenna') return;
            X.box.union(X.mb.setFromObject(o, true));
          });
          if (X.box.isEmpty()) break;
          var H = X.box.max.y - X.box.min.y, want = pos.y - C.dead.sink * H * Math.min(1, dead * C.dead.sinkLead); // full sink by part way through the curl, so a big one never reaches a corridor ceiling
          var need = (want - X.box.min.y) / size;
          if (Math.abs(need) < 0.002) break;
          a.deadLift += need;
          S[0].position.y = S[0].userData._p0.y + a.deadLift;
        }
        model.updateMatrixWorld(true);
      }
    }
    if (!dead && air === null && u.head) headGuard(model, u.head, C.guard.clear * size, C.guard.passes);
    return events;
  }

  var KW = new THREE.Vector3(), KA = new THREE.Vector3(), KQ = new THREE.Quaternion();
  var FH = new THREE.Vector3(), FT = new THREE.Vector3(), FD = new THREE.Vector3();
  function floorFoot(g, l, wantLocal, floorY, size) {
    l.hip.getWorldPosition(FH);
    FT.copy(wantLocal); l.hip.parent.localToWorld(FT);
    var dMin = ((g.dMin || Math.abs(g.a - g.b)) + 0.01) * size, dMax = (g.dMax || (g.a + g.b)) * 0.995 * size, hy = FH.y - floorY;
    var D = clamp(FH.distanceTo(FT), dMin, dMax);
    FD.set(FT.x - FH.x, 0, FT.z - FH.z);
    if (FD.lengthSq() < 1e-6) FD.set(l.side, 0, 0).applyQuaternion(l.hip.parent.getWorldQuaternion(KQ)).setY(0);
    FD.normalize();
    if (hy >= D) FT.set(FH.x, FH.y - D, FH.z); // can't reach the floor from here: hang straight down, above it
    else FT.copy(FH).addScaledVector(FD, Math.sqrt(D * D - hy * hy)).setY(floorY);
    wantLocal.copy(l.hip.parent.worldToLocal(FT));
    solveLeg(g, wantLocal);
    l.hip.updateMatrixWorld(true);
    l.knee.getWorldPosition(KW);
    if (KW.y < floorY) { KA.copy(wantLocal).sub(l.hip.position).normalize(); KQ.setFromAxisAngle(KA, Math.PI); l.hip.quaternion.premultiply(KQ); }
  }
  // Lowest point of a subtree in the model's own space (y = 0 is its surface), from geometry box corners
  var GI = new THREE.Matrix4(), GM = new THREE.Matrix4(), GC = new THREE.Vector3();
  function lowestLocal(model, node, out, skip, prune) {
    GI.copy(model.matrixWorld).invert();
    out.y = Infinity;
    walk(node, prune, function (o) {
      if (!o.isMesh || (skip && (o.userData.part === skip || (skip === 'leg' && o.userData.limb)))) return;
      if (!o.geometry.boundingBox) o.geometry.computeBoundingBox();
      var b = o.geometry.boundingBox;
      GM.multiplyMatrices(GI, o.matrixWorld);
      for (var i = 0; i < 8; i++) {
        GC.set(i & 1 ? b.max.x : b.min.x, i & 2 ? b.max.y : b.min.y, i & 4 ? b.max.z : b.min.z).applyMatrix4(GM);
        if (GC.y < out.y) { out.y = GC.y; out.z = GC.z; }
      }
    });
    return out;
  }
  function walk(o, prune, fn) { if (o === prune) return; fn(o); for (var i = 0; i < o.children.length; i++) walk(o.children[i], prune, fn); }
  var GL = { y: 0, z: 0 }, GP = new THREE.Vector3();
  function headGuard(model, head, clear, passes, skip) {
    for (var p = 0; p < passes; p++) {
      head.updateMatrixWorld(true);
      lowestLocal(model, head, GL, skip);
      if (GL.y >= clear) return;
      // Pivot in model space; turning about x by -d/arm lifts a point that far in front of it by about d
      GP.setFromMatrixPosition(head.matrixWorld).applyMatrix4(GI);
      var arm = Math.max(0.15, GL.z - GP.z);
      head.rotation.x -= (clear - GL.y) / arm;
    }
    head.updateMatrixWorld(true);
  }

  function neighbourStepping(Lg, g) {
    for (var i = 0; i < Lg.length; i++) {
      var o = Lg[i];
      if (o === g || !o.step) continue;
      if (o.pair === g.pair || (o.l.side === g.l.side && Math.abs(o.pair - g.pair) === 1)) return true;
    }
    return false;
  }
  function startStep(g, to, dur, fixed) {
    g.step = { t: 0, dur: dur, from: g.anchor.clone(), to: to ? to.clone() : null, fixed: !!fixed };
    g.from = g.step.from;
  }

  // Two-bone IK in the hip's parent space: knee angle about its own axis from the reach, then the hip turns the
  // leg's plane so the foot meets the target (shortest turn from the bent leg's own foot direction)
  function solveLeg(g, want) {
    var l = g.l, P = want.clone().sub(l.hip.position), a = g.a, b = g.b, d = P.length();
    var k = g.axis, uu = g.up, lv = g.lo;
    var ku = k.dot(uu), kl = k.dot(lv);
    var A = uu.dot(lv) - ku * kl, B = uu.dot(k.clone().cross(lv)), Cc = ku * kl;
    // The reach this knee can really give: its axis is slanted, so it folds less than |a - b| and opens less
    // than a + b. Clamping to the real range keeps the foot on the line to the target (R182: no overshoot
    // through the floor when the target is too near or too far)
    var Rr = Math.sqrt(A * A + B * B);
    g.dMin = Math.sqrt(Math.max(0, a * a + b * b + 2 * (Cc - Rr))) + 0.01;
    g.dMax = Math.sqrt(Math.max(0, a * a + b * b + 2 * (Cc + Rr))) * 0.999;
    d = clamp(d, g.dMin, g.dMax);
    var K = (d * d - a * a - b * b) / 2 - Cc, R = Math.sqrt(A * A + B * B), th = g.theta;
    if (R > 1e-6) {
      var base = Math.atan2(B, A), ac = Math.acos(clamp(K / R, -1, 1));
      var t1 = wrap(base + ac), t2 = wrap(base - ac);
      th = Math.abs(t1 - g.theta) < Math.abs(t2 - g.theta) ? t1 : t2;
      // Prefer the bend the model was built with (near 0) when both are reachable
      if (Math.abs(t1) < Math.abs(t2) && Math.abs(t2 - g.theta) > 0.6) th = t1;
      else if (Math.abs(t2) < Math.abs(t1) && Math.abs(t1 - g.theta) > 0.6) th = t2;
    }
    g.theta = th;
    l.knee.quaternion.setFromAxisAngle(k, th);
    var Fv = lv.clone().applyAxisAngle(k, th).add(uu);
    var q = new THREE.Quaternion().setFromUnitVectors(Fv.normalize(), P.normalize());
    l.hip.quaternion.copy(q);
  }
  // World box of a mesh (its geometry box's 8 corners)
  function boxW(o) {
    var b = o.geometry.boundingBox, out = new THREE.Box3(), c = new THREE.Vector3();
    for (var i = 0; i < 8; i++) { c.set(i & 1 ? b.max.x : b.min.x, i & 2 ? b.max.y : b.min.y, i & 4 ? b.max.z : b.min.z).applyMatrix4(o.matrixWorld); out.expandByPoint(c); }
    return out;
  }
  function wrap(x) { while (x > Math.PI) x -= Math.PI * 2; while (x < -Math.PI) x += Math.PI * 2; return x; }

  function stateNames() { return Object.keys(cfg().states); }

  // 2026-11-22 Manglers: the death swell before the blast (R1233). k 0..1 over CONFIG.anim.astropod.mangler.swell.time;
  // the body (spine root: plates, legs and head with it) swells and shivers. k = 0 puts it back.
  function swell(model, k, t) {
    var u = model.userData, W = cfg().mangler.swell, root = u.spine && u.spine[0];
    if (!root) return;
    var e = k <= 0 ? 0 : Math.pow(clamp(k, 0, 1), 0.7), sh = e * W.shiver * Math.sin(t * W.rate * Math.PI * 2);
    root.scale.set(1 + W.amount * e + sh, 1 + W.amount * e * 1.15 - sh, 1 + W.amount * e * 0.8 + sh * 0.5);
  }

  return { animate: animate, trigger: trigger, reset: reset, states: stateNames, swell: swell };
})();
