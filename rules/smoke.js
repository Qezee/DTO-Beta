// Smoking rules (2026-11-16, Laurent; R422 to R432), pure logic: no Three.js, no DOM. Numbers: CONFIG.smoking.
// The player's cigarette runs through states:
//   unlit (held in the right hand, not lit; 2026-11-16 R433) --lighter pressed--> toMouth (the hand puts it in your mouth)
//   -> light (the lighter lights it) -> hold (lit, in the right hand)
//   hold --Fire pressed--> drag (to the lips; the drag time counts from the press)
//   drag --Fire released--> exhale --> hold            drag --held past the tolerance--> cough --> hold
//   (after an exhale or a cough with no paper left) --> flick (thrown away) --> done
// Paper (R435, 2026-11-16): s.paper 1..0 is what is left to burn. It burns slowly while lit (burnTime) and fast during a drag
// (dragBurn), so the cigarette shortens while you draw on it, not after. An average drag (dragAvg s) uses 1 / dragsPerCig.
// step() returns events: { type: 'toMouth' | 'spark' | 'lit' | 'dragStart' | 'exhale' | 'cough' | 'flick' | 'done', len (drag s), smoked (cigarettes' worth), hurt (cough HP) }
// 2026-11-25 (Laurent): Smoke Sensitive mode, a candy bar (create(C, id, true), s.candy; numbers C.candy). Same states and mechanics:
//   unlit --lighter pressed--> open (the wrapper torn; events 'open', 'tear', then 'lit' = opened) -> hold
//   drag = the bar at your mouth: a 'bite' every C.candy.biteEvery s from biteFirst, each eating its share of the bar (no burn while
//   held); exhale = munching ('munch' events, then 'swallow'); cough at the same tolerance; flick = the empty wrapper thrown
var SmokeRules = (function () {
  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
  function between(r, rand) { return r[0] + (r[1] - r[0]) * rand(); }

  // R426, R427: the longest drag before a cough, from the secret stat (cigarettes' worth smoked so far)
  // 2026-11-16 (Laurent): cigarette kinds (CONFIG.smoking.kinds). coughMul scales the tolerance (Contrabands are coarser), statMul the
  // secret stat each drag adds (Contrabands x2), healPerS heals while you drag and coughDamage hurts on a cough (Spring Sticks).
  // 2026-11-17 (Laurent): boostTime / boostMul: a PER4M smoked to the end makes stamina costs x boostMul for boostTime s (game.js)
  var KIND0 = { coughMul: 1, statMul: 1, healPerS: 0, coughDamage: 0, boostTime: 0, boostMul: 1 };
  function kind(C, id) { var k = (C.kinds && C.kinds[id]) || {}, o = {}; for (var f in KIND0) o[f] = k[f] != null ? k[f] : KIND0[f]; return o; }
  function tolerance(C, smoked, id) { return (C.dragMin + (C.dragMax - C.dragMin) * clamp((smoked || 0) / C.toleranceCigs, 0, 1)) * kind(C, id).coughMul; }
  function exhaleTime(C, len) { return C.exhaleBase + C.exhalePerS * len; }

  function create(C, id, candy) { return { kind: id || C.item, state: 'unlit', t: 0, lit: false, paper: 1, drags: 0, dragT: 0, dragUsed: 0, lastLen: 0, ready: false, sparks: 0, candy: !!candy, bites: 0, dragBites: 0, munches: 0, swallowed: false }; }
  // 2026-11-25: a candy bar's bite eats this much of it (the paper an average drag would burn in biteEvery s)
  function biteUse(C) { return dragBurn(C) * C.candy.biteEvery; }
  // paper used per second of drag: an average drag (dragAvg s) uses one dragsPerCig-th of the cigarette
  function dragBurn(C) { return 1 / (C.dragsPerCig * C.dragAvg); }
  function lit(s) { return !!s && s.lit && s.state !== 'done'; }
  // HP healed per second right now (Spring Sticks: only while you drag)
  function healRate(C, s) { return s && s.state === 'drag' ? kind(C, s.kind).healPerS : 0; }

  // One step. fireHeld: Fire is down; smoked: the secret stat now (for the tolerance); lighter: the lighter button was pressed
  function step(s, C, dt, fireHeld, smoked, lighter) {
    var ev = [], prevT = s.t;
    s.t += dt;
    if (!fireHeld) s.ready = true; // a new drag needs a new press
    if (s.lit && !s.candy && s.state !== 'flick' && s.state !== 'done') { // a candy bar is only eaten by bites (below)
      var use = Math.min(s.paper, dt * (s.state === 'drag' ? dragBurn(C) : 1 / C.burnTime));
      s.paper -= use; if (s.state === 'drag') s.dragUsed += use;
    }
    function to(st) { s.state = st; s.t = 0; }
    function endDrag(len) {
      s.drags += 1; s.lastLen = len; s.lastBites = s.dragBites; s.munches = 0; s.swallowed = false;
      var a = s.dragUsed * kind(C, s.kind).statMul; s.dragUsed = 0; return a; // the secret stat counts the paper you drew on (x statMul)
    }
    function afterPuff() { to(s.paper <= 0 ? 'flick' : 'hold'); if (s.state === 'flick') ev.push({ type: 'flick' }); }
    switch (s.state) {
      case 'unlit': // R433: held, not lit; the lighter button lights it (Fire does nothing yet)
        if (lighter && s.candy) { to('open'); ev.push({ type: 'open' }); } // 2026-11-25: the same button opens a candy bar
        else if (lighter) { to('toMouth'); ev.push({ type: 'toMouth' }); }
        break;
      case 'open': // 2026-11-25 candy bar: the wrapper is torn open, then it is held like a lit cigarette
        if (prevT < C.candy.tearAt && s.t >= C.candy.tearAt) ev.push({ type: 'tear' });
        if (s.t >= C.candy.openTime) { s.lit = true; ev.push({ type: 'lit' }); to('hold'); s.ready = !fireHeld; }
        break;
      case 'toMouth':
        if (s.t >= C.toMouthTime) to('light');
        break;
      case 'light':
        C.sparkAt.forEach(function (at) { if (prevT < at && s.t >= at) { s.sparks++; ev.push({ type: 'spark' }); } });
        if (!s.lit && s.t >= C.litAt) { s.lit = true; ev.push({ type: 'lit' }); }
        if (s.t >= C.lightTime) { to('hold'); s.ready = !fireHeld; }
        break;
      case 'hold':
        if (s.paper <= 0) { to('flick'); ev.push({ type: 'flick' }); break; }
        if (fireHeld && s.ready) { to('drag'); s.dragT = 0; s.dragBites = 0; s.ready = false; ev.push({ type: 'dragStart' }); }
        break;
      case 'drag':
        var pd = s.dragT; s.dragT += dt;
        if (s.candy) { // 2026-11-25: bites at biteFirst, then every biteEvery s, while the bar lasts
          var B = C.candy;
          for (var n = 0; n < 64; n++) {
            var at = B.biteFirst + n * B.biteEvery; if (at > s.dragT) break;
            if (at > pd || (n === 0 && pd === 0 && at === 0)) {
              if (s.paper <= 0) break;
              var bu = Math.min(s.paper, biteUse(C)); s.paper -= bu; s.dragUsed += bu; s.bites++; s.dragBites++;
              ev.push({ type: 'bite', left: s.paper });
            }
          }
        }
        if (s.dragT >= tolerance(C, smoked, s.kind)) { var a = endDrag(s.dragT); to('cough'); ev.push({ type: 'cough', len: s.lastLen, smoked: a, hurt: kind(C, s.kind).coughDamage }); }
        else if (!fireHeld || s.paper <= 0) { var b = endDrag(s.dragT); to('exhale'); ev.push({ type: 'exhale', len: s.lastLen, smoked: b, bites: s.lastBites }); } // burnt down to the filter: you stop
        break;
      case 'exhale':
        if (s.candy && s.lastBites > 0) { // 2026-11-25: munching what was bitten, then the swallow before it ends
          var et = exhaleTime(C, s.lastLen), sw = Math.max(0, et - C.candy.swallowLead);
          for (var k = 0; k < 64; k++) { var mt = k * C.candy.munchEvery; if (mt >= sw || mt > s.t) break; if (mt > prevT || (k === 0 && prevT === 0 && s.munches === 0)) { s.munches++; ev.push({ type: 'munch' }); } }
          if (!s.swallowed && s.t >= sw) { s.swallowed = true; ev.push({ type: 'swallow' }); }
        }
        if (s.t >= exhaleTime(C, s.lastLen)) afterPuff();
        break;
      case 'cough':
        if (s.t >= C.coughTime) afterPuff();
        break;
      case 'flick':
        if (s.t >= C.flickTime) { to('done'); ev.push({ type: 'done' }); }
        break;
    }
    return ev;
  }

  // ---- Pirates (R428 to R430) ----
  // A Pirate notices you smoking when it sees you by its own rules: a clear line in its cone (seen), and close enough or lit enough
  function noticed(D, seen, dist, light) { return !!seen && (dist <= D.closeRange || light >= D.lightMin); }

  // A Pirate's cigarette: the hand brings it to the lips (lift), then drag and exhale alternate with gaps until it burns down
  function pirateCreate(PC, candy) { return { state: 'lift', t: 0, dur: PC.liftTime, burn: PC.burnTime, onLips: false, candy: !!candy }; }
  function pirateStep(s, PC, dt, rand) {
    var ev = [];
    s.t += dt;
    if (s.state !== 'lift' && s.state !== 'done') s.burn -= dt;
    if (s.state === 'lift' && s.t >= s.dur * 0.55) s.onLips = true;
    if (s.t < s.dur || s.state === 'done') return ev;
    s.t = 0;
    if (s.state === 'lift' || s.state === 'wait') {
      if (s.burn <= 0) { s.state = 'done'; s.onLips = false; ev.push({ type: 'done' }); }
      else { s.state = 'drag'; s.dur = between(PC.dragTime, rand); ev.push({ type: 'dragStart' }); } // 2026-11-25: a candy bar's bite
    } else if (s.state === 'drag') { s.state = 'exhale'; s.dur = PC.exhaleTime; ev.push({ type: 'exhale' }); }
    else if (s.state === 'exhale') { s.state = 'wait'; s.dur = between(PC.gap, rand); }
    return ev;
  }
  // 0..1: how far up the hand is (a rise and fall during the lift)
  // 2026-11-25 candy bar (s.candy, H = CONFIG.smoking.candy.pirateHand): the hand comes up for each bite and goes down to munch
  function pirateHand(s, H) {
    if (!s) return 0;
    if (s.candy && H) {
      if (s.state === 'lift') return Math.sin(Math.PI * clamp(s.t / s.dur, 0, 1));
      if (s.state === 'drag') return clamp(s.t / H.up, 0, 1);
      if (s.state === 'exhale') return 1 - clamp(s.t / H.down, 0, 1);
      return 0;
    }
    return s.state === 'lift' ? Math.sin(Math.PI * clamp(s.t / s.dur, 0, 1)) : 0;
  }

  // ---- The smoke field (2026-11-20, Laurent; R930 to R938) ----
  // The circles one smoker makes right now: [{ type: 'repel' | 'pull', x, z, r }]. (x, z) = the smoker, (fx, fz) = its flat facing.
  // A lit cigarette in hand (not while it is being flicked away, R933) repels at the kind's `repel` m round the smoker; while breathing
  // out (not a cough) at `repelExhale` m round a point `exhaleAhead` m in front; a kind with `pull` (PER4M) pulls at `pull` m instead.
  function circles(C, kindId, exhaling, x, z, fx, fz) {
    var k = (C.kinds && C.kinds[kindId]) || {}, F = C.field || {};
    if (k.pull > 0) return [{ type: 'pull', x: x, z: z, r: k.pull }];
    if (!(k.repel > 0)) return [];
    if (exhaling && k.repelExhale > 0) { var a = F.exhaleAhead || 0, l = Math.hypot(fx || 0, fz || 0) || 1; return [{ type: 'repel', x: x + (fx || 0) / l * a, z: z + (fz || 0) / l * a, r: k.repelExhale }]; }
    return [{ type: 'repel', x: x, z: z, r: k.repel }];
  }
  // The player's cigarette s (SmokeRules.create): lit and caught, not flicked or done
  function fields(C, s, x, z, fx, fz) {
    if (!s || !s.lit || s.state === 'flick' || s.state === 'done') return [];
    return circles(C, s.kind, s.state === 'exhale', x, z, fx, fz);
  }
  // A Pirate's cigarette s (pirateCreate): on its lips (R936); Pirates smoke C.pirate.item (Contraband)
  function pirateFields(C, s, x, z, fx, fz) {
    if (!s || !s.onLips || s.state === 'done' || s.state === 'lift') return [];
    return circles(C, (C.pirate && C.pirate.item) || C.item, s.state === 'exhale', x, z, fx, fz);
  }
  // The repel circle (x, z) is inside, nearest its centre relative to its size, or null. clear(f): optional line check (walls, R934)
  function repelAt(list, x, z, margin, clear) {
    var best = null, bk = Infinity;
    for (var i = 0; i < (list || []).length; i++) {
      var f = list[i]; if (f.type !== 'repel') continue;
      var d = Math.hypot(x - f.x, z - f.z), k = d / f.r;
      if (d < f.r + (margin || 0) && k < bk && (!clear || clear(f))) { best = f; bk = k; }
    }
    return best;
  }
  // The pull circle (x, z) is inside (the nearest), or null; through walls (R934)
  function pullAt(list, x, z) {
    var best = null, bd = Infinity;
    for (var i = 0; i < (list || []).length; i++) {
      var f = list[i]; if (f.type !== 'pull') continue;
      var d = Math.hypot(x - f.x, z - f.z);
      if (d <= f.r && d < bd) { best = f; bd = d; }
    }
    return best;
  }

  return { circles: circles, fields: fields, pirateFields: pirateFields, repelAt: repelAt, pullAt: pullAt,
    kind: kind, healRate: healRate, biteUse: biteUse, tolerance: tolerance, exhaleTime: exhaleTime, dragBurn: dragBurn, create: create, lit: lit, step: step,
    noticed: noticed, pirateCreate: pirateCreate, pirateStep: pirateStep, pirateHand: pirateHand };
})();
