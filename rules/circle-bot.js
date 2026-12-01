// The Circle's deathmatch bot brain (2026-11-30, the-circle-build-plan.md C2, R2068: every Circle bot shares this one brain; the
// Pirate type is its look only). Pure: no DOM, no Three.js. pirates.js builds the view (who it sees, what it heard, where it may roam)
// and carries out what this returns with the Pirate body (door routes, props, firing, aim).
//
// CircleBot.create(rand)                  a bot's brain state
// CircleBot.step(s, V, B, D, dt, rand)    one think. B = CONFIG.circle.bot, D = B.difficulty[level].
//   V = { me: { x, z, hp, maxHp, melee, fireRange, arrived, goalFail },
//         cands: [{ key, x, z, dist, seen }]   every enemy in the match (seen: in sight now)
//         heard: [{ x, z, d, gun }]            noises heard since the last think (d: path distance)
//         roam:  [{ x, z }]                    places to roam to (room centres) }
//   Returns { mode: 'fight' | 'chase' | 'listen' | 'roam' | 'heal', target: key | null, wantFire, goal: { x, z } | null, newGoal, gait, face,
//             throwAt: { x, z } | null, heal: 'kit' | 'injector' | 'tourniquet' | null, arm: 'main' | 'side' }
//   gait: 'walk' | 'sprint' | 'stand'. face: true = it keeps facing its target while it moves (strafing).
//   C3 (2026-11-30, R2092): V.me also carries grenades (how many it has), heals { kit, injector, tourniquet } (counts), bleeding
//   (stacks), using (a heal in progress), arm ('main' | 'side'), mainEmpty (its main gun's magazine is out), side: null (no usable
//   sidearm) or { range, empty }. throwAt: lob a grenade there now (the body checks the line and throws). heal: start that item now.
//   arm: the gun it wants in its hands (the body swaps when it differs).
// CircleBot.healPick(me, B)                 the healing item it would use now, or null (pure, tested)
// CircleBot.pickTarget(cands, current, B)  the enemy it fights: the nearest seen one; the current one kept unless another is
//                                          B.switchMargin m nearer
// CircleBot.pickRoam(roam, me, recent, B, rand)  a place to go: B.roamDist away by preference, not one of the last few
var CircleBot = (function () {
  function create(rand) {
    rand = rand || Math.random;
    return { target: null, seeT: 0, reactNeed: 0, lost: null, noise: null, goal: null, kind: null, goalT: 0,
      strafeT: 0, strafeDir: rand() < 0.5 ? -1 : 1, strafeStand: false, recent: [], why: '' };
  }

  function pickTarget(cands, current, B) {
    var seen = (cands || []).filter(function (c) { return c.seen; });
    if (!seen.length) return null;
    var best = seen.reduce(function (a, b) { return b.dist < a.dist ? b : a; });
    var cur = current ? seen.filter(function (c) { return c.key === current; })[0] : null;
    if (cur && cur.dist <= best.dist + B.switchMargin) return cur;
    return best;
  }

  function pickRoam(roam, me, recent, B, rand) {
    if (!roam || !roam.length) return null;
    var tot = 0, w = roam.map(function (r, i) {
      var d = Math.hypot(r.x - me.x, r.z - me.z), k = d >= B.roamDist[0] && d <= B.roamDist[1] ? 1 : d < 3 ? 0.02 : 0.25;
      if ((recent || []).indexOf(i) >= 0) k *= 0.05;
      tot += k; return k;
    });
    var x = rand() * tot;
    for (var i = 0; i < roam.length; i++) { x -= w[i]; if (x <= 0) return { i: i, x: roam[i].x, z: roam[i].z }; }
    return { i: roam.length - 1, x: roam[roam.length - 1].x, z: roam[roam.length - 1].z };
  }

  // C3: which item heals it now. A bleed first (the Combat Kit patches 2, the Tourniquet 3), then low health (the Combat Kit, then the
  // Injector over time). B.heal: { below: share of max HP it heals under, bleedAt: bleed stacks it patches from }
  function healPick(me, B) {
    var H = B.heal, h = me.heals || {};
    if (!H || me.using) return null;
    if ((me.bleeding || 0) >= H.bleedAt) { if (h.kit > 0) return 'kit'; if (h.tourniquet > 0) return 'tourniquet'; }
    if (me.hp < me.maxHp * H.below) { if (h.kit > 0) return 'kit'; if (h.injector > 0 && !me.regen) return 'injector'; }
    return null;
  }

  function go(s, out, x, z, kind) {
    var same = s.goal && s.kind === kind && Math.hypot(s.goal.x - x, s.goal.z - z) < 0.75;
    if (!same) { s.goal = { x: x, z: z }; s.kind = kind; s.goalT = 0; out.newGoal = true; }
    out.goal = s.goal;
  }

  function step(s, V, B, D, dt, rand) {
    rand = rand || Math.random;
    var me = V.me, out = { mode: 'roam', target: null, wantFire: false, goal: null, newGoal: false, gait: 'walk', face: false, throwAt: null, heal: null, arm: me.arm || 'main' };
    s.goalT += dt;
    // ---- an enemy in sight: fight it
    var t = pickTarget(V.cands, s.target, B);
    s.sideT = (s.sideT || 0) + dt;
    if (t) {
      s.sideT = 0;
      // C3 (R2092): the main gun ran dry with the enemy close: the sidearm is quicker than a reload (a gun in its range, a melee one
      // at arm's length); back to the main gun when the sidearm is empty
      var SD = me.side;
      if (out.arm === 'main' && me.mainEmpty && SD && !SD.empty && t.dist <= SD.range * B.sideRangeShare) out.arm = 'side';
      else if (out.arm === 'side' && (!SD || SD.empty)) out.arm = 'main';
      if (t.key !== s.target) { s.target = t.key; s.seeT = 0; s.reactNeed = D.react * (0.8 + 0.4 * rand()); }
      s.seeT += dt;
      s.lost = { key: t.key, x: t.x, z: t.z, t: 0 }; s.noise = null;
      out.mode = 'fight'; out.target = t.key; out.face = true;
      out.wantFire = s.seeT >= s.reactNeed && t.dist <= me.fireRange;
      if (me.melee || t.dist > me.fireRange * B.closeShare) { // too far for its gun (or a Cutting Torch): close in
        go(s, out, t.x, t.z, 'fight');
        out.gait = me.melee || t.dist > me.fireRange ? 'sprint' : 'walk';
        out.face = !me.melee && t.dist <= me.fireRange;
      } else { // in range: strafe across its line, or plant its feet a moment (a steadier aim)
        s.strafeT -= dt;
        if (s.strafeT <= 0) {
          s.strafeT = B.strafeTime[0] + rand() * (B.strafeTime[1] - B.strafeTime[0]);
          s.strafeDir = rand() < B.strafeFlip ? -s.strafeDir : s.strafeDir;
          s.strafeStand = rand() < D.standChance;
        }
        if (s.strafeStand) { out.gait = 'stand'; s.goal = null; s.kind = null; }
        else {
          var dx = t.x - me.x, dz = t.z - me.z, d = Math.hypot(dx, dz) || 1, px = -dz / d * s.strafeDir, pz = dx / d * s.strafeDir;
          var back = t.dist < B.keepAway ? -1 : 0; // too close: it backs off as it strafes
          go(s, out, me.x + (px + back * dx / d) * B.strafeDist, me.z + (pz + back * dz / d) * B.strafeDist, 'strafe');
          if (me.goalFail || me.arrived) { s.strafeDir = -s.strafeDir; s.strafeT = Math.min(s.strafeT, 0.3); }
        }
      }
      s.why = 'fight ' + t.key;
      return out;
    }
    s.target = null; s.seeT = 0;
    if (out.arm === 'side' && s.sideT >= B.sideBack) out.arm = 'main'; // C3: the fight is over: the main gun again
    // ---- C3 (R2092): heal when no enemy is in sight (a bleed first, then low health); it stands while the item is used
    if (me.using) { out.mode = 'heal'; out.gait = 'stand'; s.goal = null; s.kind = null; s.why = 'heal'; return out; }
    var hp = healPick(me, B);
    if (hp) { out.heal = hp; out.mode = 'heal'; out.gait = 'stand'; s.goal = null; s.kind = null; s.why = 'heal ' + hp; return out; }
    // ---- lost sight of it: go where it was seen, quickly
    if (s.lost) {
      s.lost.t += dt;
      // C3 (R2092): a grenade onto where it was last seen, once per lost enemy, a moment after losing it (B.grenade)
      var G = B.grenade;
      if (G && !s.lost.rolled && (me.grenades || 0) > 0 && s.lost.t >= G.after) {
        s.lost.rolled = true;
        var gd = Math.hypot(s.lost.x - me.x, s.lost.z - me.z);
        if (gd >= G.range[0] && gd <= G.range[1] && rand() < G.chance) out.throwAt = { x: s.lost.x, z: s.lost.z };
      }
      if (s.lost.t > B.chaseTime || (s.kind === 'chase' && (me.arrived || me.goalFail))) s.lost = null;
      else { go(s, out, s.lost.x, s.lost.z, 'chase'); out.mode = 'chase'; out.gait = out.throwAt ? 'stand' : 'sprint'; s.why = out.throwAt ? 'grenade' : 'chase ' + s.lost.key; return out; }
    }
    // ---- gunfire heard: go to it (the nearest; a nearer new one replaces the old)
    (V.heard || []).forEach(function (h) {
      if (!h.gun) return;
      if (!s.noise || h.d < s.noise.d) s.noise = { x: h.x, z: h.z, d: h.d, t: 0 };
    });
    if (s.noise) {
      s.noise.t += dt;
      if (s.noise.t > B.listenTime || (s.kind === 'listen' && (me.arrived || me.goalFail))) s.noise = null;
      else { go(s, out, s.noise.x, s.noise.z, 'listen'); out.mode = 'listen'; out.gait = 'sprint'; s.why = 'listen'; return out; }
    }
    // ---- nothing: roam the map, room to room
    if (s.kind !== 'roam' || !s.goal || me.arrived || me.goalFail || s.goalT > B.roamTimeout) {
      var r = pickRoam(V.roam, me, s.recent, B, rand);
      if (r) {
        s.recent.push(r.i); if (s.recent.length > B.roamRecent) s.recent.shift();
        s.goal = { x: r.x, z: r.z }; s.kind = 'roam'; s.goalT = 0; out.newGoal = true;
        s.roamGait = rand() < B.roamSprint ? 'sprint' : 'walk';
      }
    }
    out.goal = s.kind === 'roam' ? s.goal : null; out.gait = s.roamGait || 'walk'; s.why = 'roam';
    return out;
  }

  return { create: create, step: step, pickTarget: pickTarget, pickRoam: pickRoam, healPick: healPick };
})();
if (typeof module !== 'undefined') module.exports = CircleBot;
