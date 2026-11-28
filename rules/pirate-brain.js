// Pirate brain (R249 to R268, R342 to R350), pure logic, no graphics. One state machine for all five types; CONFIG.pirates.types
// holds the differences. The runtime (pirates.js) senses, moves and acts; this decides.
//
//   wander --> loot (a trip to a container, free loot or a Pirate Stash) --> wander
//   wander / loot --hears a sound--> investigate --> wander        (not the Rat)
//   any --meter full (seen, heard, or shot)--> alerted (attack)    (Rat: farther than 4 m --> hide instead)
//   alerted --target lost for loseTime--> search --> return --> wander      (Seeker, Bandit, Raider: R348)
//                                              \--> hunt                     (Hunter: keeps hunting by sound, R268)
//   Erratic (2026-11-17, R552 to R557): p.erratic = 'rampage' | 'flee' | 'cower', set by the runtime (rollErratic), for life.
//     rampage: the normal fight, but anything it sees fills the meter at once, it never hides and always rushes (cands: everything, the runtime)
//     flee --> 'flee' mode: sprint to V.pick.exit(p), never fires;  cower --> 'cower' mode: crouch at V.pick.cower(p), never fires
//   Rat: hide (backs away to a far corner, crouched) --time out--> wander;  cornered within 4 m --> alerted
//   Raider followers: follow the leader; one Raider alerted = the group is alerted (R346: never against each other)
//
//   Tactics (2026-11-14): on first alert a Pirate rolls p.tactic. 'rush' (close in: Torch to flame range) | 'hold' (Torch: wait out of sight at a
//   corner or door, spring when you come close) | 'cover' (gun: behind a prop, duck / peek / fire). Sub-states in p.sub: move, duck, peek, return, wait.
//   Rat and Bandit (T.reckless) always rush; a Raider group rolls once (V.groupTactic): all rush, or all retreat (hold / cover in one room).
//   More View: V.groupTactic(rand) -> 'rush'|'retreat' (squads only);  V.pick.cover(p, threat) -> { stand, peek, key, over } | null;  V.pick.ambush(p, threat) -> { x, z } | null
//   2026-11-19 (Laurent: "pirates should know to hide behind cover"): p.coverCrouch = it crouches low behind its cover (duck, and back
//   from a peek); cover.over = low cover it fires OVER: the peek is standing up where it is (no step out), then it ducks again.
//   2026-11-20 (R942 "sometimes only a look"): a duck may end in sub 'look' instead of 'peek' (TC.coverMoves.lookOnly, never twice in a
//   row): over low cover it raises its head over the top where it is (p.coverLook 'over'); at tall cover it crouch-walks to cover.look
//   (just short of the edge) and leans its head out (p.coverLook 'side'). p.lookIn = up or out (it sees, and its head can be hit). It
//   never fires on a look, a look is not a miss; then duck again (over) or crouch-walk back to the stand spot (side). Low-cover peeks
//   now stand up for coverMoves.rise s before firing (the rise animation).
//   2026-11-20 (Laurent): a look over low cover leans to one side on coverMoves.overLean of looks: p.lookLean -1 | 0 | 1 (+ = its left).
// A Pirate is a plain object (see create). View V per step:
//   V.cands  [{ key, kind: 'player'|'astropod'|'pirate', x, z, dist, seen, light, crouched }]  what it could target this frame
//   V.leader the leader's state (followers) or null;  V.squadAlert a cand a squadmate is fighting, or null
//   V.pick   { wander(p), loot(p), hide(p, from), search(p, centre, radius), rogue(p), rogueFound(p) }  each returns { x, z } or null
var PirateBrain = (function () {
  function between(range, rand) { return range[0] + rand() * (range[1] - range[0]); }

  // The hostility table. A, B: { kind: 'player'|'pirate'|'astropod', type, id, provoked }. provoked: the Astropod is attacking A.
  // A.mood (Mercenaries only, 2026-11-17 R561 to R569): 'hostile' | 'neutral' | 'help', from mercMood (the Trust Factor and its grudge).
  // 2026-11-22: a Mercenary-faction type (the Mercenary, the Ex-Marine: CONFIG.pirates.types[type].faction)
  function isMerc(C, type) { if (type === 'mercenary') return true; var T = C && C.types && C.types[type]; return !!(T && T.faction === 'mercenary'); }
  function isRogue(C, type) { var T = C && C.types && C.types[type]; return !!(T && T.rogue); }
  function hostile(C, A, B) {
    if (A.kind === 'astropod') return B.kind === 'player' || B.kind === 'pirate';  // R249: Astropods treat Pirates like the player (Mercenaries too, R564)
    if (A.kind === 'player') return B.kind === 'pirate';
    if (B.kind === 'player') return !isMerc(C, A.type) || A.mood === 'hostile'; // a Mercenary only when the Trust Factor or a grudge says so
    if (B.kind === 'astropod') return !!B.provoked;                                 // only Astropods that turn on it
    if (B.kind === 'pirate') {
      if (A.id !== undefined && A.id === B.id) return false;
      if (isMerc(C, A.type) || isMerc(C, B.type)) return isMerc(C, A.type) !== isMerc(C, B.type); // R564: Mercenaries and Pirates always fight; never Mercenary against Mercenary
      if (A.type === 'raider' && B.type === 'raider') return false;                 // R346
      if (isRogue(C, A.type) && isRogue(C, B.type)) return false;                   // 2026-11-24 (Laurent): Rogues never attack one another
      return !!C.ffa;                                                               // R256
    }
    return false;
  }

  function create(type, id, x, z, yaw) {
    return { id: id, type: type, squad: null, squadIndex: 0, leader: true, x: x, z: z, yaw: yaw || 0, hp: 1,
      mode: 'wander', modeT: 0, t: 0, meter: 0, target: null, lastSeen: null, loseT: 0, reactT: 0, reactNeed: 0.5, targetDist: 99,
      tactic: 'rush', sub: null, subT: 0, cover: null, ambush: null, misses: 0, holdT: 0, holdFor: 0, melee: false, retreat: false, goal: null, gait: 'stand', wantFire: false, fireRange: 18, interest: null, noisePos: null, noiseT: 99, hunting: false, hitBy: null, heard: [],
      arrived: false, goalFail: false, lootDone: false, waitT: 0, goalT: 0, hideT: 0, home: null, hideFrom: null };
  }

  function setMode(p, m) { if (p.mode !== m) { p.mode = m; p.modeT = 0; p.arrived = false; p.goalFail = false; p.waitT = 0; p.goalT = 0; } }
  function setGoal(p, g) { p.goal = g; p.arrived = false; p.goalFail = false; p.goalT = 0; }

  function step(p, dt, V, C, rand) {
    if (p.mode === 'dead') return;
    var T = C.types[p.type], D = C.detect, i, best = null, SQ = !!(T.squad || p.squad); // SQ (2026-11-22): a squad member (a Raider, or an Ex-Marine in a Squad)
    var hunts = (T.hunts && (!SQ || p.leader)) || !!(T.squadHunts && p.squad && p.leader); // D5: only a squad's leader hunts; the rest follow it
    var rampage = p.erratic === 'rampage', hides = T.hides && !rampage; // 2026-11-17 erratic: a rampaging Rat stops hiding
    p.t += dt; p.modeT += dt; p.noiseT += dt; p.wantFire = false; p.crouchHold = false; // crouchHold: crouched while standing still (hiding)
    // 2026-11-17: the Rogue keeps you out of the usual meter (it never fights you on sight) except while it strikes; a Mercenary
    // leaves a far Raider out of it too (it hides instead, avoidStep)
    var R = T.rogue && !T.guard && !p.erratic ? roguePre(p, V, C) : null; // T.guard (2026-11-26): a guard Rogue fights from the normal meter
    if (T.avoids && !rampage) avoidPre(p, V, T);
    var gotHit = !!p.hitBy;

    // ---- perception: sight fills the meter, noises add to it, being shot fills it at once (R251)
    for (i = 0; i < V.cands.length; i++) if (V.cands[i].seen && (!best || V.cands[i].dist < best.dist)) best = V.cands[i];
    var fill = 0, perceiving = false;
    if (best) {
      fill = best.kind === 'astropod' || rampage ? 99 : PirateSense.sightFill(D, best.dist, best.light, T.fillMul, best.crouched);
      perceiving = fill > 0;
    }
    var add = 0, shot = null, GR = !rampage && C.gunshot && C.gunshot.react[p.type];
    p.heard.forEach(function (n) {
      if (GR && n.gun && (!shot || n.d < shot.d)) shot = n; // R1283: the nearest gunshot heard this step
      if (n.hostile) {
        var f = n.fill != null ? n.fill * T.fillMul : PirateSense.hearFill(D, n.d, n.r, T.fillMul); // fill: a radio callout (2026-11-24) sets its own
        if (f > 0) { add += f; perceiving = true; p.noisePos = { x: n.x, z: n.z }; p.noiseT = 0; p.noiseKey = n.key; }
        if (hunts) p.hunting = true;
      }
      if (T.investigate && !n.own) p.interest = { x: n.x, z: n.z };
    });
    p.heard = [];
    p.meter = PirateSense.step(Math.min(1, p.meter + add), fill, dt, perceiving, D);
    if (p.hitBy) { p.meter = 1; p.target = p.hitBy.key; p.lastSeen = { x: p.hitBy.x, z: p.hitBy.z }; p.loseT = 0; p.hitBy = null; }
    if (V.squadAlert && SQ && p.meter < 1) { p.meter = 1; p.target = V.squadAlert.key; p.lastSeen = { x: V.squadAlert.x, z: V.squadAlert.z }; p.loseT = 0; }
    if (best && perceiving) { p.target = best.key; p.lastSeen = { x: best.x, z: best.z }; p.loseT = 0; }
    else p.loseT += dt;
    if (p.lastSeen) p.targetDist = Math.sqrt((p.lastSeen.x - p.x) * (p.lastSeen.x - p.x) + (p.lastSeen.z - p.z) * (p.lastSeen.z - p.z));
    var alerted = p.meter >= 1, seenNow = !!(best && perceiving);

    var TC = C.tactics;
    function rollTactic() {
      p.sub = null; p.cover = null; p.ambush = null; p.misses = 0; p.holdT = 0; p.holdFor = between(TC.holdTime, rand); p.retreat = false; p.coverCrouch = false; p.coverLook = null; p.lookIn = false; p.lookedLast = false;
      if (hides || T.reckless || rampage) { p.tactic = 'rush'; return; }
      if (SQ && V.groupTactic) {
        var g = V.groupTactic(rand); p.retreat = g === 'retreat';
        p.tactic = !p.retreat ? 'rush' : p.melee ? 'hold' : 'cover'; return;
      }
      p.tactic = p.melee ? (rand() < TC.holdChance ? 'hold' : 'rush') : 'cover';
    }
    // m it closes to before it stops and stands: a Torch goes into flame range; a rushing Raider gun a short way; otherwise the type's number
    function engageDist() { return p.melee ? TC.torchEngage : (p.tactic === 'rush' && SQ) ? TC.rushEngage : T.engageRange; }
    function giveUpTactic() { p.tactic = 'rush'; p.sub = null; p.cover = null; p.ambush = null; p.coverCrouch = false; p.coverLook = null; p.lookIn = false; }
    // Cover and hold. Returns true when it handled this frame (goal, gait and wantFire are set); false: fall through to rushing / standing fire.
    function tacticStep(thr, d, hit) {
      p.holdT += dt; p.subT += dt;
      if (!thr) { giveUpTactic(); return false; }
      if (p.holdT > p.holdFor + (p.tactic === 'cover' && !p.retreat ? 20 : 0) && !seenNow) { giveUpTactic(); return false; } // waited long enough: go and look
      if (!p.melee && seenNow && d < TC.panicDist) { giveUpTactic(); return false; }            // too close for cover: fight standing
      if (p.tactic === 'hold') {
        if (!p.sub) {
          p.ambush = V.pick.ambush ? V.pick.ambush(p, thr) : null;
          if (!p.ambush) { giveUpTactic(); return false; }
          p.sub = 'move'; p.subT = 0; setGoal(p, p.ambush);
        }
        if (p.sub === 'move') { p.gait = T.combatGait || 'walk'; if (p.arrived || p.goalFail) { p.sub = 'wait'; p.subT = 0; setGoal(p, null); p.gait = 'stand'; } return true; }
        // wait: out of sight, still; spring when you are close
        p.gait = 'stand'; setGoal(p, null);
        if (seenNow && d <= TC.ambushTrigger) { giveUpTactic(); return false; }
        return true;
      }
      // cover (a gun)
      if (p.cover && (hit || (p.coverThreat && Math.abs(p.coverThreat.x - thr.x) + Math.abs(p.coverThreat.z - thr.z) > TC.repickDist))) { p.cover = null; p.sub = null; p.coverCrouch = false; p.coverLook = null; p.lookIn = false; }
      if (!p.cover) {
        p.cover = V.pick.cover ? V.pick.cover(p, thr) : null;
        if (!p.cover) { giveUpTactic(); return false; }
        p.coverThreat = { x: thr.x, z: thr.z }; p.sub = 'move'; p.subT = 0; setGoal(p, p.cover.stand);
      }
      var inFire = seenNow && best.dist <= Math.min(p.fireRange, T.attackRange);
      var over = !!p.cover.over; // low cover: it rises and fires over the top instead of stepping out (2026-11-19)
      if (p.sub === 'move') {
        p.gait = T.combatGait || 'walk'; p.coverCrouch = false;
        if (p.arrived || p.goalFail) { p.sub = 'duck'; p.subT = 0; p.duckFor = between(TC.duck, rand); setGoal(p, null); p.coverCrouch = true; }
      } else if (p.sub === 'duck') {
        p.gait = 'stand'; setGoal(p, null); p.coverCrouch = true;
        // a retreating group waits for a reason to look: a noise of yours, or a timer; otherwise it peeks as soon as the duck is over
        var ready = p.subT >= p.duckFor && (!p.retreat || p.noiseT < TC.peekNoise || p.subT >= TC.retreatPeekEvery);
        var CM = TC.coverMoves || {}, canLook = over || !!p.cover.look;
        if (ready && canLook && !p.lookedLast && rand() < (CM.lookOnly || 0)) { // 2026-11-20 (R942): only a look this time
          p.sub = 'look'; p.subT = 0; p.lookFor = between(CM.look || [0.6, 1.0], rand); p.lookIn = false; p.lookedLast = true;
          p.coverLook = over ? 'over' : 'side'; p.gait = over ? 'stand' : 'crouch'; setGoal(p, over ? null : p.cover.look);
          p.lookLean = over && rand() < (CM.overLean || 0) ? (rand() < 0.5 ? 1 : -1) : 0; // 2026-11-20: over low cover, sometimes leaned left or right (+ = its left)
        } else if (ready) { p.lookedLast = false; p.sub = 'peek'; p.subT = 0; p.peekFor = between(TC.peek, rand); p.shot = false; p.peekIn = false; p.coverCrouch = false; setGoal(p, over ? null : p.cover.peek); }
      } else if (p.sub === 'peek') {
        p.coverCrouch = false;
        if (!p.peekIn) {
          if (over) { p.gait = 'stand'; if (p.subT >= ((TC.coverMoves || {}).rise || 0) && (p.crouchAmt || 0) < 0.5) { p.peekIn = true; p.subT = 0; p.reactT = Math.max(p.reactT, p.reactNeed * 0.7); } } // stood up (the rise, 2026-11-20): its eyes clear the top
          else { p.gait = 'walk'; if (p.arrived || p.goalFail) { p.peekIn = true; p.subT = 0; setGoal(p, null); p.gait = 'stand'; p.reactT = Math.max(p.reactT, p.reactNeed * 0.7); } } // it already reacted: only a short beat to aim
        } else {
          p.gait = 'stand';
          p.wantFire = inFire && p.reactT >= p.reactNeed; if (p.wantFire) p.shot = true;
          if (p.subT >= p.peekFor) {
            if (over) { p.sub = 'duck'; p.subT = 0; p.duckFor = between(TC.duck, rand); p.coverCrouch = true; }
            else { p.sub = 'return'; p.subT = 0; setGoal(p, p.cover.stand); }
            if (!p.shot && !p.retreat && ++p.misses >= TC.maxMisses) { giveUpTactic(); return false; }
          }
        }
      } else if (p.sub === 'look') { // 2026-11-20 (R942): head up over the top, or leaned out past the edge; no firing
        p.coverCrouch = true; p.wantFire = false;
        if (!p.lookIn) {
          if (p.coverLook === 'over') { p.gait = 'stand'; p.lookIn = true; p.subT = 0; }
          else { p.gait = 'crouch'; if (p.arrived || p.goalFail) { p.lookIn = true; p.subT = 0; setGoal(p, null); p.gait = 'stand'; } }
        } else {
          p.gait = 'stand';
          if (p.subT >= p.lookFor) {
            p.lookIn = false;
            if (p.coverLook === 'over') { p.sub = 'duck'; p.subT = 0; p.duckFor = between(TC.duck, rand); }
            else { p.sub = 'return'; p.subT = 0; setGoal(p, p.cover.stand); }
          }
        }
      } else if (p.sub === 'return') {
        p.gait = p.coverLook === 'side' && p.lookedLast ? 'crouch' : 'walk'; if (p.gait === 'crouch') p.coverCrouch = true; // back from a side look: low
        if (p.arrived || p.goalFail) { p.sub = 'duck'; p.subT = 0; p.duckFor = between(TC.duck, rand); setGoal(p, null); p.coverCrouch = true; }
      }
      return true;
    }

    function engage() {
      if (p.mode !== 'alerted' && p.mode !== 'hide') { p.home = { x: p.x, z: p.z }; rollTactic(); }
      p.reactNeed = between(C.shooting.reaction, rand); p.reactT = 0;
      var d = seenNow ? best.dist : p.targetDist;
      if (hides && d > T.attackRange) { setMode(p, 'hide'); p.hideT = between(C.hide.time, rand); p.hideFrom = p.lastSeen; setGoal(p, V.pick.hide(p, p.lastSeen)); }
      else setMode(p, 'alerted');
    }

    // 2026-11-17 erratic flee / cower: their own modes, nothing else (no fight, no loot, no following)
    if (p.erratic === 'flee' || p.erratic === 'cower') { p.meter = 0; p.target = null; erraticStep(p, dt, V, T); return; }
    // 2026-11-17 (R564): a Mercenary hides from a Raider it sees; the Rogue stalks you and strikes when you are busy
    if (T.avoids && avoidStep(p, dt, V, C, T, rand)) return;
    if (R && rogueStep(p, dt, V, C, T, R, rand)) return;
    if (shot) gunStep(shot); // R1283: sets the mode and goal; the switch below runs it

    // R1283 (CONFIG.pirates.gunshot): a gunshot heard sends a Hunter hunting its source, a Bandit running to it, a Rat away from it.
    // Not while fighting (alerted).
    function gunStep(n) {
      if (alerted || p.mode === 'alerted') return;
      var src = { x: n.x, z: n.z };
      if (GR === 'hunt') { p.hunting = true; p.noisePos = src; p.noiseT = 0; if (p.mode !== 'hunt') { setMode(p, 'hunt'); setGoal(p, null); } return; }
      if (GR === 'rush') { setMode(p, 'investigate'); setGoal(p, src); p.interest = null; p.rushTo = true; return; }
      if (GR === 'flee') {
        p.hideT = between(C.hide.time, rand); p.hideFrom = src;
        if (p.mode !== 'hide' || p.arrived || p.goalFail || !p.goal) { setMode(p, 'hide'); setGoal(p, (V.pick.away && V.pick.away(p, src)) || V.pick.hide(p, src)); }
        p.gait = 'walk';
      }
    }

    switch (p.mode) {
      case 'wander':
        if (alerted) { engage(); break; }
        if (p.interest && T.investigate) { setMode(p, 'investigate'); setGoal(p, p.interest); p.interest = null; p.rushTo = false; break; }
        if (hunts && p.hunting && p.noisePos) { setMode(p, 'hunt'); break; }
        if (SQ && !p.leader && V.leader) { setMode(p, 'follow'); break; }
        p.interest = null;
        if (p.goal && !p.arrived && !p.goalFail) { p.goalT += dt; if (p.goalT > C.wander.goalTimeout) setGoal(p, null); else { p.gait = T.wanderGait; break; } }
        if (p.arrived || p.goalFail) { setGoal(p, null); p.waitT = between(T.guard && C.guards ? C.guards.patrol.pause : C.wander.pause, rand); }
        if (p.waitT > 0) { p.waitT -= dt; p.gait = 'stand'; break; }
        // 2026-11-20 (Laurent, R912): a Rogue that found a Pirate Stash at a spot goes and loots it first
        // 2026-11-26 (Laurent): a guard (T.guard, CONFIG.pirates.guards) never loots: it walks its patrol loop
        if (T.guard && V.pick.patrol) { var pg = V.pick.patrol(p); if (pg) { setGoal(p, pg); p.gait = T.wanderGait; } else { p.waitT = 1; p.gait = 'stand'; } break; }
        var rf = T.rogue && V.pick.rogueFound ? V.pick.rogueFound(p) : null;
        if (rf) { setMode(p, 'loot'); setGoal(p, rf); p.lootDone = false; p.gait = T.wanderGait; break; }
        var lg = V.pick.loot && rand() < C.loot.chance ? V.pick.loot(p) : null;
        if (lg) { setMode(p, 'loot'); setGoal(p, lg); p.lootDone = false; p.gait = T.wanderGait; break; }
        // 2026-11-20 (R912, R913): the Rogue's trips (stash spots, then Storage, Security and Admin rooms) before wandering at random
        var wg = (T.rogue && V.pick.rogue ? V.pick.rogue(p) : null) || V.pick.wander(p);
        if (wg) { setGoal(p, wg); p.gait = T.wanderGait; } else { p.waitT = 1; p.gait = 'stand'; }
        break;

      case 'loot':
        if (alerted) { engage(); break; }
        p.gait = T.wanderGait;
        // 2026-11-20: a loot trip that never arrives is dropped after wander.goalTimeout, like a wander goal, and that target skipped
        if (!p.arrived && p.goal) { p.goalT += dt; if (p.goalT > C.wander.goalTimeout) { if (p.lootRef && p.lootSkip) p.lootSkip[p.lootRef.id] = true; p.lootRef = null; p.goalFail = true; } }
        if (p.lootDone || p.goalFail) { p.lootDone = false; setMode(p, 'wander'); setGoal(p, null); p.waitT = between(C.wander.pause, rand); }
        break;

      case 'investigate':
        if (alerted) { engage(); break; }
        if (p.interest && !p.rushTo) { setGoal(p, p.interest); p.waitT = 0; } // R1283: running to a gunshot, only another gunshot changes where
        p.interest = null;
        p.gait = p.rushTo ? 'sprint' : 'walk'; // R1283: a Bandit runs to a gunshot
        if (p.arrived) { p.waitT += dt; p.gait = 'stand'; if (p.waitT >= D.investigateWait) { setMode(p, 'wander'); setGoal(p, null); } }
        else if (p.goalFail) { setMode(p, 'wander'); setGoal(p, null); }
        break;

      case 'alerted': {
        if (seenNow) { p.reactT += dt; } else p.reactT = Math.max(0, p.reactT - dt);
        if (hides && ((seenNow && best.dist > T.attackRange * 1.25) || (!seenNow && p.loseT > 0.5))) { setMode(p, 'hide'); p.hideT = between(C.hide.time, rand); p.hideFrom = p.lastSeen; setGoal(p, V.pick.hide(p, p.lastSeen)); break; }
        if (p.tactic !== 'rush' && tacticStep(seenNow ? { x: best.x, z: best.z } : p.lastSeen, seenNow ? best.dist : p.targetDist, gotHit)) break;
        if (seenNow) {
          var inFire = best.dist <= Math.min(p.fireRange, T.attackRange);
          p.wantFire = inFire && p.reactT >= p.reactNeed;
          if (best.dist <= engageDist()) { setGoal(p, null); p.gait = 'stand'; }
          else { setGoal(p, { x: best.x, z: best.z }); p.gait = T.combatGait || 'walk'; }
        } else {
          setGoal(p, p.lastSeen); p.gait = T.combatGait || 'walk';
          if (p.loseT >= D.loseTime && (p.arrived || p.goalFail || p.loseT >= D.loseTime + 5)) {
            p.meter = Math.min(p.meter, 0.5);
            setMode(p, 'search'); setGoal(p, V.pick.search(p, p.lastSeen, D.searchRadius));
          }
        }
        break;
      }

      case 'search':
        if (alerted || (seenNow && p.meter >= 0.5)) { p.meter = 1; engage(); break; }
        p.gait = 'walk';
        if (p.arrived || p.goalFail) { p.waitT += dt; p.gait = 'stand'; if (p.waitT >= 1) { setGoal(p, V.pick.search(p, p.lastSeen, D.searchRadius)); p.waitT = 0; } }
        if (p.modeT >= D.searchTime) {
          if (hunts) { setMode(p, 'hunt'); setGoal(p, null); }
          else { setMode(p, 'return'); setGoal(p, p.home); }
        }
        break;

      case 'return':
        if (alerted) { engage(); break; }
        p.gait = 'walk';
        if (!p.goal && p.home) setGoal(p, p.home);
        if (p.arrived || p.goalFail || !p.home || p.modeT > C.wander.goalTimeout) { setMode(p, 'wander'); setGoal(p, null); }
        break;

      case 'hide':
        if (best && seenNow && best.dist <= T.attackRange) { p.reactNeed = between(C.shooting.reaction, rand); p.reactT = 0; setMode(p, 'alerted'); break; } // cornered
        if (p.arrived || p.goalFail || !p.goal) { p.gait = 'stand'; p.hideT -= dt; if (p.hideT <= 0 && p.meter < 0.3) { setMode(p, 'wander'); setGoal(p, null); } }
        else p.gait = 'walk';
        break;

      case 'hunt':
        if (alerted) { engage(); break; }
        if (p.noiseT < C.hunt.sprintFor && p.noisePos) { p.gait = 'sprint'; if (!p.goal || p.noiseT === 0 || Math.abs(p.goal.x - p.noisePos.x) + Math.abs(p.goal.z - p.noisePos.z) > 0.1) setGoal(p, p.noisePos); }
        else {
          p.gait = 'walk';
          if (!p.goal || p.arrived || p.goalFail) {
            if (p.arrived || p.goalFail) { p.waitT += dt; p.gait = 'stand'; if (p.waitT < 1) break; }
            var centre = p.noisePos || p.lastSeen || { x: p.x, z: p.z };
            setGoal(p, V.pick.search(p, centre, C.hunt.radius));
          }
        }
        break;

      case 'follow':
        if (alerted) { engage(); break; }
        if (!V.leader || p.leader) { setMode(p, 'wander'); setGoal(p, null); break; }
        var S = C.squad, L = V.leader, ld = Math.sqrt((L.x - p.x) * (L.x - p.x) + (L.z - p.z) * (L.z - p.z));
        if (ld > S.followMax) { // fallen behind: head for a spot in a ring round the leader (sprint when far behind)
          var a = (p.squadIndex / 3) * Math.PI * 2 + 1;
          setGoal(p, { x: L.x + Math.cos(a) * S.spread, z: L.z + Math.sin(a) * S.spread });
          p.gait = ld > S.followMax * 1.5 ? 'sprint' : 'walk';
        } else if (p.goal && !p.arrived && !p.goalFail) p.gait = 'walk';
        else p.gait = ld < S.followMin ? 'stand' : 'walk';
        break;
    }
  }

  // ---- Mercenary: hiding from Raiders (2026-11-17, R564) ----
  // A Raider it sees farther than T.avoidFight is taken out of its targets: it walks to a hiding spot out of the Raider's line of
  // sight (V.pick.hide), crouches there, and waits until no Raider has been seen for T.avoidHold s. A Raider that comes within
  // T.avoidFight is fought as usual. Cands carry `type` for Pirates.
  function avoidPre(p, V, T) {
    var near = null;
    V.cands = V.cands.filter(function (c) {
      if (c.kind !== 'pirate' || T.avoids.indexOf(c.type) < 0 || c.dist <= T.avoidFight) return true;
      if (c.seen && (!near || c.dist < near.dist)) near = c;
      return false;
    });
    if (near) { p.avoidFrom = { x: near.x, z: near.z }; p.avoidSeenT = 0; p.avoidFresh = true; }
  }
  function avoidStep(p, dt, V, C, T, rand) {
    if (p.avoidFrom === undefined || p.avoidFrom === null) return false;
    p.avoidSeenT = (p.avoidSeenT || 0) + dt;
    if (p.avoidSeenT > T.avoidHold) { p.avoidFrom = null; if (p.mode === 'avoid') { setMode(p, 'wander'); setGoal(p, null); } return false; }
    if (p.mode === 'alerted' && p.meter >= 1 && p.target && p.targetDist <= T.avoidFight) return false; // already in a close fight
    if (p.mode !== 'avoid') { setMode(p, 'avoid'); setGoal(p, V.pick.hide(p, p.avoidFrom)); p.hideKey = p.avoidFrom; }
    else if (p.avoidFresh && p.hideKey && Math.abs(p.hideKey.x - p.avoidFrom.x) + Math.abs(p.hideKey.z - p.avoidFrom.z) > 6) { setGoal(p, V.pick.hide(p, p.avoidFrom)); p.hideKey = p.avoidFrom; } // the group moved a lot: a new spot
    p.avoidFresh = false; p.meter = Math.min(p.meter, 0.9); p.wantFire = false;
    if (p.goal && !p.arrived && !p.goalFail) p.gait = 'walk';
    else { p.gait = 'stand'; p.crouchHold = true; setGoal(p, null); }
    return true;
  }

  // ---- Rogue (2026-11-17, R567, CONFIG.pirates.rogue) ----
  // No flashlight; it never fights you on sight. It hunts you by sound: it walks to a waiting spot near your last noise, out of that
  // spot's line of sight (V.pick.stalk), crouches and listens. When it hears you search a container, fire, or start a med (the cues),
  // it comes round to a point beside or behind where you face (V.pick.flank) and strikes: the usual fight (rush). It breaks off and
  // hides again (evade) when you face it and fire, or after T.breakHits hits; then it goes back to stalking. Seen up close (cornered),
  // it fights at once; seen from farther while you look straight at it, it slips away. Phases in p.rPhase:
  //   idle (the usual wander, crouched) -> stalk -> lurk -> flank -> strike -> evade -> stalk ...
  // V.cands' player entry carries `facing` (cos of the angle between where you look and the Rogue); heard noises carry `kind`.
  function roguePre(p, V, C) {
    var RC = C.rogue, pc = null, strike = p.rPhase === 'strike', cosBreak = Math.cos(RC.breakFacing * Math.PI / 180);
    V.cands = V.cands.filter(function (c) { if (c.key === 'player') { pc = c; return strike; } return true; });
    var R = { pc: pc, cue: null, brk: false };
    p.heard.forEach(function (n) {
      if (n.key !== 'player') return;
      p.rNoise = { x: n.x, z: n.z }; p.rNoiseT = 0;
      if (n.door) { n.hostile = false; n.own = true; return; } // M5: heard through a closed door: only where to stalk, never a strike
      if (RC.cues.indexOf(n.kind) >= 0 && n.d <= RC.strikeReach) R.cue = { x: n.x, z: n.z };
      if (strike && n.kind === 'gunshot' && pc && pc.facing > cosBreak) { R.brk = true; R.why = R.why || 'fired at'; }
      if (!strike) { n.hostile = false; n.own = true; } // not a reason to fight now, nor a place to wander to
    });
    if (p.hitBy && p.hitBy.key === 'player') {
      if (strike) { p.rHits = (p.rHits || 0) + 1; if (p.rHits >= RC.breakHits || (pc && pc.facing > cosBreak)) { R.brk = true; R.why = 'hit'; } }
      else if (pc && pc.dist <= RC.cornered) R.corner = true;
      else { R.brk = true; R.why = 'hit'; p.rFrom = { x: p.hitBy.x, z: p.hitBy.z }; }
      if (R.brk) p.hitBy = null;
    }
    if (p.truceT > 0) { R.brk = false; R.cue = null; if (strike) R.endStrike = true; } // the smoking truce: no strike
    return R;
  }
  function rogueStep(p, dt, V, C, T, R, rand) {
    var RC = C.rogue, D = C.detect, pc = R.pc;
    p.rNoiseT = (p.rNoiseT || 0) + dt; p.rT = (p.rT || 0) + dt; p.crouchHold = false;
    if (!p.rPhase) p.rPhase = 'idle';
    function phase(ph) { p.rPhase = ph; p.rT = 0; }
    function visible() { return !!(pc && pc.seen && PirateSense.sightFill(D, pc.dist, pc.light, T.fillMul, pc.crouched) > 0); }
    function strike(at) {
      phase('strike'); p.rHits = 0; p.meter = 1; p.target = 'player'; p.lastSeen = { x: at.x, z: at.z }; p.loseT = 0;
      p.tactic = 'rush'; p.sub = null; p.cover = null; p.ambush = null; p.home = { x: p.x, z: p.z };
      p.reactNeed = between(C.shooting.reaction, rand); p.reactT = 0; setMode(p, 'alerted');
    }
    function evade(from, why) {
      p.rBreak = why || 'other'; // 2026-11-18: why it broke off, counted in the run report (pirates.js)
      phase('evade'); p.evadeFor = between(RC.evadeTime, rand); p.meter = 0; p.wantFire = false;
      if (p.target === 'player') { p.target = null; }
      p.rFrom = from || p.rFrom || p.lastSeen || { x: p.x, z: p.z };
      setMode(p, 'evade'); setGoal(p, V.pick.hide(p, p.rFrom)); p.gait = p.goal ? 'sprint' : 'stand';
    }
    if (R.endStrike) { phase('stalk'); p.meter = 0; p.target = null; setMode(p, 'wander'); setGoal(p, null); return false; }
    if (p.rPhase === 'strike') {
      if (R.brk) { evade(pc ? { x: pc.x, z: pc.z } : p.lastSeen, R.why || 'hit'); return true; }
      if (p.loseT >= D.loseTime && p.mode !== 'alerted' || p.loseT >= D.loseTime + RC.loseExtra) { // it lost you: back to listening
        if (p.lastSeen) { p.rNoise = { x: p.lastSeen.x, z: p.lastSeen.z }; p.rNoiseT = 0; }
        p.meter = 0; p.target = null; phase('stalk'); setMode(p, 'stalk'); setGoal(p, null);
      } else { if (p.mode !== 'alerted') setMode(p, 'alerted'); p.tactic = 'rush'; return false; } // the usual fight drives it
    }
    // Fighting something else (an Astropod, a Pirate, a Mercenary): the usual fight, then back to what it was doing
    if (p.meter >= 1 && p.target && p.target !== 'player') return false;
    if (p.mode === 'alerted' || p.mode === 'search' || p.mode === 'return') { if (p.rPhase === 'idle') return false; }
    var seen = visible(), cosSpot = Math.cos(RC.spottedFacing * Math.PI / 180);
    if (R.corner || (seen && pc.dist <= RC.cornered)) { strike(pc || p.lastSeen); return true; }
    if (R.brk) { evade(p.rFrom, R.why || 'hit'); return true; }
    if (seen && pc.facing > cosSpot && p.rPhase !== 'evade' && p.rPhase !== 'flank') { evade({ x: pc.x, z: pc.z }, 'looked at'); return true; } // you look straight at it: it slips away
    if (R.cue && p.rPhase !== 'evade' && p.rPhase !== 'flank') { // you are busy: come round your side and strike
      p.rCue = R.cue; phase('flank'); setMode(p, 'flank'); setGoal(p, V.pick.flank ? V.pick.flank(p, R.cue) : null);
      if (!p.goal) { strike(R.cue); return true; }
    }
    switch (p.rPhase) {
      case 'flank':
        if (seen && pc.dist <= RC.flankSpring) { strike(pc); return true; }
        if (p.arrived || p.goalFail || !p.goal || p.rT >= RC.flankTimeout) { strike(seen ? pc : p.rCue); return true; }
        p.gait = p.goal && Math.sqrt((p.goal.x - p.x) * (p.goal.x - p.x) + (p.goal.z - p.z) * (p.goal.z - p.z)) <= RC.quietDist ? 'crouch' : 'walk';
        return true;
      case 'evade':
        if (p.goal && !p.arrived && !p.goalFail) { p.gait = 'sprint'; return true; }
        p.gait = 'stand'; p.crouchHold = true; setGoal(p, null);
        if (p.rT >= p.evadeFor) { phase(p.rNoise ? 'stalk' : 'idle'); setMode(p, p.rNoise ? 'stalk' : 'wander'); }
        return true;
      case 'idle':
        if (!p.rNoise || p.rNoiseT > RC.holdMax) return false; // the usual wander and looting, crouched
        phase('stalk'); setMode(p, 'stalk'); setGoal(p, null); // fall through
      case 'stalk':
        if (p.rNoiseT > RC.holdMax) { phase('idle'); p.rNoise = null; setMode(p, 'wander'); setGoal(p, null); return false; }
        if (!p.goal || !p.stalkKey || Math.abs(p.stalkKey.x - p.rNoise.x) + Math.abs(p.stalkKey.z - p.rNoise.z) > RC.repickDist) {
          p.stalkKey = { x: p.rNoise.x, z: p.rNoise.z }; setMode(p, 'stalk'); setGoal(p, V.pick.stalk ? V.pick.stalk(p, p.rNoise) : null);
          if (!p.goal) { phase('lurk'); setMode(p, 'lurk'); return true; }
        }
        if (p.arrived || p.goalFail) { phase('lurk'); setMode(p, 'lurk'); setGoal(p, null); p.gait = 'stand'; p.crouchHold = true; return true; }
        p.gait = p.goal && Math.sqrt((p.goal.x - p.x) * (p.goal.x - p.x) + (p.goal.z - p.z) * (p.goal.z - p.z)) <= RC.quietDist ? 'crouch' : 'walk';
        return true;
      case 'lurk':
        if (p.rNoiseT > RC.holdMax) { phase('idle'); p.rNoise = null; setMode(p, 'wander'); return false; }
        if (p.stalkKey && Math.abs(p.stalkKey.x - p.rNoise.x) + Math.abs(p.stalkKey.z - p.rNoise.z) > RC.repickDist) { phase('stalk'); setMode(p, 'stalk'); setGoal(p, null); return true; }
        p.gait = 'stand'; p.crouchHold = true; p.wantFire = false;
        return true;
    }
    return false;
  }

  // ---- Trust Factor (2026-11-17, Laurent; R561 to R569; numbers in CONFIG.trust). A secret number kept between raids. ----
  // How Mercenaries treat you: 'help' at helpAt or more (never hostile, even after a hit), 'hostile' at hostileAt or less, or with a
  // grudge (you hurt it or a Mercenary it saw, this raid, R562), else 'neutral'.
  function mercMood(TC, trust, grudge) { return trust >= TC.helpAt ? 'help' : trust <= TC.hostileAt || grudge ? 'hostile' : 'neutral'; }
  // One shot that hurt a Mercenary: shot; that shot killed it: kill (counted once per shot: a kill after the shot's own -1 tops it up to kill)
  // 2026-11-28 (Laurent): the Trust Factor stays within TC.min..TC.max (every change below is clamped)
  function clampTrust(TC, t) { var lo = typeof TC.min === 'number' ? TC.min : -Infinity, hi = typeof TC.max === 'number' ? TC.max : Infinity; return Math.max(lo, Math.min(hi, t)); }
  function trustShot(TC, t) { return clampTrust(TC, t + TC.shot); }
  function trustKill(TC, t, shotCounted) { return clampTrust(TC, t + TC.kill - (shotCounted ? TC.shot : 0)); }
  // At the Extract: +extractBonus when the raid lasted at least extractMinMinutes and you hurt no Mercenary in it (R569: even when none spawned)
  function trustExtract(TC, t, runTime, hurtMerc) { return clampTrust(TC, !hurtMerc && runTime >= TC.extractMinMinutes * 60 ? t + TC.extractBonus : t); }

  // 2026-11-28 (Laurent): the low-ready standoff. A Mercenary-faction Pirate that is hostile to you (the Trust Factor) leaves you alone
  // while your gun is in low ready, unless you attacked a Mercenary this raid. When it spots you out of low ready it calls its line
  // ("You there!") and holds its fire; you have exactly LG.grace s to go to low ready, then it stands down; else it fights as usual.
  //   st: its own memory ({} at first): phase '' (watching) | 'warn' (the grace window) | 'aggro' (fighting as usual), t: s in warn
  //   i: { eligible: hostile by trust, not attacked this raid, not rampaging; low: you are in low ready; spots: it spots you now
  //        (meter full, sees you); gaveUp: it is back to its business (meter empty, not fighting or searching) }
  //   -> { spared: treat it as calm now, hold: it may not fire at you, warned: the window starts this frame, stoodDown: you made it }
  function lowReadyStep(st, dt, LG, i) {
    var out = { spared: false, hold: false, warned: false, stoodDown: false };
    if (!LG || !LG.on || !i.eligible) { st.phase = ''; st.t = 0; return out; }
    if (st.phase === 'warn') {
      st.t += dt;
      if (i.low) { st.phase = ''; st.t = 0; out.stoodDown = true; }
      else if (st.t >= LG.grace) st.phase = 'aggro';
    } else if (st.phase === 'aggro') {
      if (i.gaveUp) st.phase = '';
    } else if (!i.low && i.spots) { st.phase = 'warn'; st.t = 0; out.warned = true; }
    else st.phase = '';
    out.spared = st.phase === '' && i.low;
    out.hold = st.phase !== 'aggro';
    return out;
  }

  // Flee: sprint for the Extract (V.pick.exit -> { x, z } or null); the runtime takes it off the map when it gets there.
  // Cower: walk crouched to the far corner of its room (V.pick.cower -> { x, z, face }), then stay crouched there facing the door.
  function erraticStep(p, dt, V, T) {
    if (p.erratic === 'flee') {
      setMode(p, 'flee'); p.gait = 'sprint';
      if (!p.goal || p.goalFail) { p.waitT += dt; if (!p.goal || p.waitT > 1) { p.waitT = 0; setGoal(p, V.pick.exit ? V.pick.exit(p) : null); } }
      if (!p.goal) p.gait = 'stand';
      return;
    }
    setMode(p, 'cower');
    if (!p.cowerPicked) { p.cowerPicked = true; var c = V.pick.cower ? V.pick.cower(p) : null; setGoal(p, c); p.cowerFace = c && c.face; }
    p.gait = p.arrived || p.goalFail || !p.goal ? 'stand' : 'crouch';
  }

  // Which erratic reaction (R552): one of the type's list (CONFIG.pirates.erratic.byType), equal odds
  function erraticKind(C, type, rand) { var l = (C.erratic.byType || {})[type] || ['rampage', 'flee', 'cower']; return l[Math.min(l.length - 1, Math.floor(rand() * l.length))]; }
  // Does an Epic or Prime item make it erratic? Rolled once per item (R557): ids already rolled are in p.erraticRolled. Returns the kind or null.
  function rollErratic(p, C, item, rand) {
    var E = C.erratic; if (p.erratic || !item || E.rarities.indexOf(item.rarity) < 0) return null;
    var key = item.uid !== undefined ? item.uid : item; p.erraticRolled = p.erraticRolled || {};
    if (p.erraticRolled[key]) return null;
    p.erraticRolled[key] = true;
    return rand() < E.chance ? erraticKind(C, p.type, rand) : null;
  }
  // Locked in (R558): from `space`, the spaces it can walk to through doors that let it pass now (passable(doorId)), and the ones joined by
  // seams only (seam(doorId): no door, inside one shaped room). Locked in = it can't get anywhere beyond its own room.
  function reach(level, space, passable) {
    var seen = {}, q = [space]; seen[space] = true;
    while (q.length) { var c = q.shift(); (level.doors || []).forEach(function (d) { if (!d.a || !d.b) return; var n = d.a === c ? d.b : d.b === c ? d.a : null; if (n && !seen[n] && passable(d.id)) { seen[n] = true; q.push(n); } }); }
    return seen;
  }
  function lockedIn(level, space, passable, seam) {
    if (!space) return false;
    var all = reach(level, space, passable), room = reach(level, space, seam);
    for (var k in all) if (!room[k]) return false;
    return true;
  }

  return { hostile: hostile, isMerc: isMerc, isRogue: isRogue, create: create, step: step, setMode: setMode, setGoal: setGoal, erraticKind: erraticKind, rollErratic: rollErratic, reach: reach, lockedIn: lockedIn,
    mercMood: mercMood, lowReadyStep: lowReadyStep, clampTrust: clampTrust, trustShot: trustShot, trustKill: trustKill, trustExtract: trustExtract };
})();
