// Centipede rules (milestone C2), pure logic: no Three.js, no DOM. Design: brief v1.29 section 4 (R487 to R522).
// Numbers: CONFIG.centipedes (pass it as C). The game (C3) measures the world and feeds each step an input:
//   inp = { seesPlayer, seesPrey: { id, size } | null, lookedAt, playerLit, playerStill (s without moving),
//           above (right above its target), hurt (damaged this step), burning, landed, onCeiling, playerDead,
//           targetGone }
// and reads back s.state, s.target, s.canMove (may it move this step: never while you look its way, R492),
// s.hunting, s.holding (the player is held: no walking, R519, R521), s.biting (apply C.dps to the player).
// States:
//   idle      on a ceiling or wall, still; every 4 to 5 min it moves for at most 15 s and settles (v1.28)
//   spot      it sees a target; locks on after C.sight.lockOn s of unbroken sight, else lets it go (R489)
//   stalk     follows across ceilings and walls; a 3 to 4 min countdown, faster in the dark (R487, R500);
//             loses the target after C.sight.loseAfter s unseen (R490)
//   approach  the countdown is over: gets right above the target
//   coil      curls up above it, C.stalk.coilTime s while unwatched (R517)
//   fall      drops in a loop round the target (R517, R522); the game reports `landed`
//   constrict holds and bites the player until it dies, the player dies, or it burns (R519, R521)
//   flee      burnt: lets go, heads up the nearest wall (R521); `onCeiling` -> burrowed
//   climb     after killing its prey: back up to the ceiling; `onCeiling` -> idle
//   burrowed  gone C.burrow.awayMin..awayMax s, then 'return' (back in another zone, damage kept, target lost) (R495, R504)
//   dead
var CentipedeRules = (function () {
  var ON_SURFACE = { idle: 1, spot: 1, stalk: 1, approach: 1, coil: 1 };
  var HUNTING = { spot: 1, stalk: 1, approach: 1, coil: 1, fall: 1, constrict: 1 };
  function rnd(rng, a, b) { return a + (b - a) * (rng || Math.random)(); }

  // ---- Perception ----
  // Sees a target at dist, cosAng = cosine of the angle off its head's heading, clear = nothing in between. Any light (R489).
  function sees(C, dist, cosAng, clear) { return !!clear && dist <= C.sight.range && cosAng >= Math.cos(C.sight.coneDeg / 2 * Math.PI / 180); }
  // Is the player looking its way? cosAng = cosine of the angle between the view direction and the line to it (R501)
  function lookedAt(C, cosAng, clear) { return !!clear && cosAng >= Math.cos(C.stalk.lookedAtDeg * Math.PI / 180); }
  // Countdown speed: x1 when you are lit (a lamp or your own flashlight), x2 in the dark, x6 standing still in the dark (R500)
  function rate(C, lit, still) { return lit ? 1 : (still >= C.stalk.stillAfter ? C.stalk.stillDarkMul : C.stalk.darkMul); }
  // Prey: the player, or an Astropod of size 1.0 and up (R496)
  function isPrey(C, kind, size) { return kind === 'player' || (kind === 'astropod' && size >= C.preyMinSize); }

  // ---- Brain ----
  function create(C, rng) {
    return { state: 'idle', target: null, lock: 0, wait: 0, lost: 0, coil: 0, away: 0,
      idleT: rnd(rng, C.idle.moveEveryMin, C.idle.moveEveryMax), moving: 0, hp: C.hp,
      canMove: false, hunting: false, holding: false, biting: false };
  }
  function go(s, st, ev, extra) { s.state = st; var e = { type: st }; for (var k in extra) e[k] = extra[k]; ev.push(e); }
  function toBurrow(s, C, rng, ev, why) {
    s.away = rnd(rng, C.burrow.awayMin, C.burrow.awayMax); s.target = null; s.lock = 0; s.coil = 0;
    go(s, 'burrowed', ev, { why: why });
  }
  function toIdle(s, C, rng) { s.target = null; s.lock = 0; s.coil = 0; s.lost = 0; s.moving = 0; s.idleT = rnd(rng, C.idle.moveEveryMin, C.idle.moveEveryMax); s.state = 'idle'; }
  function startSpot(s, target, ev) { s.target = target; s.lock = 0; go(s, 'spot', ev, { target: target }); }

  function step(s, C, dt, inp, rng) {
    var ev = [], i = inp || {};
    s.biting = false; s.holding = false; s.canMove = false;
    if (s.state === 'dead') return ev;
    // A hit (or fire) while it is up on a ceiling or wall: it burrows away (R495)
    if (ON_SURFACE[s.state] && (i.hurt || i.burning)) { toBurrow(s, C, rng, ev, i.burning ? 'fire' : 'hit'); s.hunting = false; return ev; }
    // The player always comes first once noticed, even mid-hunt on an Astropod (R496)
    if (s.target && s.target !== 'player' && i.seesPlayer && (s.state === 'spot' || s.state === 'stalk' || s.state === 'approach' || s.state === 'coil')) {
      startSpot(s, 'player', ev);
    }
    var seesTarget = s.target === 'player' ? !!i.seesPlayer : !!(i.seesPrey && s.target && i.seesPrey.id === s.target.id);
    switch (s.state) {
      case 'idle':
        if (i.seesPlayer) { startSpot(s, 'player', ev); break; }
        if (i.seesPrey && isPrey(C, 'astropod', i.seesPrey.size)) { startSpot(s, { id: i.seesPrey.id, size: i.seesPrey.size }, ev); break; }
        if (s.moving > 0) {
          s.moving -= dt; s.canMove = !i.lookedAt;
          if (s.moving <= 0 || i.settled) { s.moving = 0; s.idleT = rnd(rng, C.idle.moveEveryMin, C.idle.moveEveryMax); ev.push({ type: 'settle' }); }
        } else {
          s.idleT -= dt;
          if (s.idleT <= 0) { s.moving = C.idle.moveMax; ev.push({ type: 'wander' }); s.canMove = !i.lookedAt; }
        }
        break;
      case 'spot':
        if (!seesTarget) { toIdle(s, C, rng); ev.push({ type: 'letGo' }); break; }   // line broken before the lock (R489)
        s.lock += dt;
        if (s.lock >= C.sight.lockOn) { s.wait = rnd(rng, C.stalk.waitMin, C.stalk.waitMax); s.lost = 0; go(s, 'stalk', ev, { wait: s.wait }); }
        break;
      case 'stalk':
      case 'approach':
        s.lost = seesTarget ? 0 : s.lost + dt;
        if (s.lost >= C.sight.loseAfter || i.targetGone) { toIdle(s, C, rng); ev.push({ type: 'lost' }); break; }
        s.canMove = !i.lookedAt;
        if (s.state === 'stalk') {
          s.wait -= dt * (s.target === 'player' ? rate(C, i.playerLit, i.playerStill || 0) : 1);
          if (s.wait <= 0) { s.wait = 0; go(s, 'approach', ev); }
        }
        if (s.state === 'approach' && i.above) { s.coil = 0; go(s, 'coil', ev); }
        break;
      case 'coil':
        if (i.targetGone) { toIdle(s, C, rng); ev.push({ type: 'lost' }); break; }
        if (!i.above) { s.coil = 0; go(s, 'approach', ev); break; }      // the target moved out from under it
        if (!i.lookedAt) s.coil += dt;                                  // coils only while unwatched (R517)
        if (s.coil >= C.stalk.coilTime) go(s, 'fall', ev, { target: s.target });
        break;
      case 'fall':
        if (i.landed) {
          if (s.target === 'player') go(s, 'constrict', ev);
          else { ev.push({ type: 'killPrey', id: s.target && s.target.id }); s.target = null; go(s, 'climb', ev); }  // dies at once (R503, R520)
        }
        break;
      case 'constrict':
        if (i.burning) { go(s, 'flee', ev); break; }                    // fire frees you (R519, R521)
        if (i.playerDead) { s.target = null; go(s, 'climb', ev); break; }
        s.holding = true; s.biting = true;
        break;
      case 'flee':
        s.canMove = true;
        if (i.onCeiling) toBurrow(s, C, rng, ev, 'fire');
        break;
      case 'climb':
        s.canMove = true;
        if (i.onCeiling) { toIdle(s, C, rng); ev.push({ type: 'settle' }); }
        break;
      case 'burrowed':
        s.away -= dt;
        if (s.away <= 0) { toIdle(s, C, rng); ev.push({ type: 'return' }); }   // back in another zone, hurt as it was (R504)
        break;
    }
    s.hunting = !!HUNTING[s.state];
    return ev;
  }

  // Damage after armour (the game works out amount, part and penetration with Combat). Returns true when it dies.
  function damage(s, amount, ev) {
    if (s.state === 'dead' || s.state === 'burrowed') return false;
    s.hp -= amount;
    if (s.hp <= 0) { s.hp = 0; s.state = 'dead'; s.canMove = false; s.holding = false; s.biting = false; s.hunting = false; if (ev) ev.push({ type: 'dead' }); return true; }
    return false;
  }

  // ---- Spawning ----
  // How many may be alive at Director Stakes 0..1 (rises with intensity, never above the cap of 3) (R488, R512)
  function allowed(C, stakes) {
    var n = 0, A = C.spawn.allowedAt;
    for (var i = 0; i < A.length; i++) if (stakes >= A[i][0]) n = A[i][1];
    return Math.min(n, C.spawn.cap);
  }
  // One spawn check: alive now, Director Stakes and phase, roll 0..1. Mostly in Suspicious silence and Release (R502)
  function shouldSpawn(C, alive, stakes, phase, roll) {
    if (alive >= allowed(C, stakes)) return false;
    var ch = C.spawn.phaseChance[phase]; if (ch === undefined) ch = 0;
    return roll < ch;
  }
  function nextCheck(C, rng) { return rnd(rng, C.spawn.checkMin, C.spawn.checkMax); }
  // Pick a spot: spots = [{ x, z, zone, visible }] on the ceilings of Centipede zone spaces (R499); not in your sight,
  // at least C.spawn.minDist away; avoidZone (on a return, R504) is skipped when another zone has a spot. null if none.
  function pickSpot(C, spots, px, pz, avoidZone, rng) {
    var ok = spots.filter(function (p) { var dx = p.x - px, dz = p.z - pz; return !p.visible && dx * dx + dz * dz >= C.spawn.minDist * C.spawn.minDist; });
    if (avoidZone != null) { var other = ok.filter(function (p) { return p.zone !== avoidZone; }); if (other.length) ok = other; }
    if (!ok.length) return null;
    return ok[Math.min(ok.length - 1, Math.floor((rng || Math.random)() * ok.length))];
  }
  // What it adds to the Director's threat count: like a Raider group (R496)
  function threat(C, alive) { return alive * C.spawn.threatCount; }

  return { sees: sees, lookedAt: lookedAt, rate: rate, isPrey: isPrey, create: create, step: step, damage: damage,
    allowed: allowed, shouldSpawn: shouldSpawn, nextCheck: nextCheck, pickSpot: pickSpot, threat: threat };
})();
