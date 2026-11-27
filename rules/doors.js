// Door rules — pure logic, no graphics. Runs in the browser and in the test runner.
// States: closed → opening → open → closing → closed.
// t goes 0 → 1 while opening. The first `unlockFraction` of t is the unlock beat (panels don't move yet).
var DoorRules = (function () {
  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }

  // Door types (brief v0.35, R201): 'locked' opens with a key of its level, 'disabled' with the Cutting Torch,
  // 'blocked' with either. type: null (an ordinary door), one of those, or true (old tests: 'disabled').
  // `locked` stays true while the door is shut by its type. level: the key level a Locked or Blocked door needs.
  // unique: a unique key's name instead of a level (none in the prototype, R207).
  function create(def, type, level, unique) {
    if (type === true) type = 'disabled';
    if (def.exit || !type) type = null;
    return {
      id: def.id,
      exit: !!def.exit,
      jammed: !!def.jammed, // R236: grinds open slowly (cfg.jammedOpenTime) and loudly (CONFIG.noise.doorJammed)
      openTime: def.openTime || 0, closeTime: def.closeTime || 0, // F4: an elevator's doors have their own times (0 = cfg's)
      type: type,
      level: type && type !== 'disabled' ? (unique ? 0 : level || 1) : 0,
      unique: type && type !== 'disabled' && unique ? unique : null,
      locked: !!type,
      cut: false,         // opened by cutting the lock: stays open for the rest of the run
      keyed: false,       // opened with a key: a normal door from then on (R206)

      state: 'closed',
      t: 0,
      openedFrom: null,   // 'a' or 'b': the side the player opened it from
      autoTimer: 0,
      wantClose: false
    };
  }

  // How far the panels have slid apart, 0 (shut) to 1 (fully open).
  function panelOpen(door, cfg) {
    var u = cfg.unlockFraction;
    return Math.max(clamp((door.t - u) / (1 - u), 0, 1), door.pryOpen || 0); // pryOpen: panels forced apart by a Crowbar
  }

  function isPassable(door, cfg) {
    return panelOpen(door, cfg) >= cfg.passableAt;
  }

  // Player pressed interact on this door. playerSide: 'a', 'b' or null.
  // Returns what happened: 'extract', 'open', 'close' or 'busy'.
  // Also 'locked' (shut by its type: a key or the Cutting Torch) and 'stuck' (a cut door can't be closed).
  function interact(door, playerSide) {
    if (door.exit) return 'extract';
    door.pry = 0; door.pryOpen = 0; // power back on a half-pried door: it is an ordinary door again
    if (door.locked) return 'locked';
    if (door.cut) return door.state === 'open' ? 'stuck' : 'busy';
    if (door.state === 'closed' || door.state === 'closing') {
      door.state = 'opening';
      door.openedFrom = playerSide || door.openedFrom;
      door.wantClose = false;
      door.autoTimer = 0;
      return 'open';
    }
    if (door.state === 'open') {
      door.wantClose = true;
      return 'close';
    }
    return 'busy';
  }

  // What a door needs: 'key', 'torch', 'either' (Blocked) or null (nothing: not shut by a type)
  function needs(door) {
    if (!door.locked) return null;
    return door.type === 'locked' ? 'key' : door.type === 'disabled' ? 'torch' : 'either';
  }
  function canCut(door) { return door.locked && (door.type === 'disabled' || door.type === 'blocked'); }
  // key: a key item { level } or { unique }. A Level key opens only doors of exactly its level (R201)
  function keyFits(door, key) {
    if (!door.locked || !key || (door.type !== 'locked' && door.type !== 'blocked')) return false;
    // 2026-11-22 keycards (plan point 3): a key opens only its own map's doors (door.map set by doors.js; no map = any)
    if (door.unique) return key.unique === door.unique && (!key.map || !door.map || String(key.map) === String(door.map));
    return !key.unique && (key.level || 1) === door.level;
  }
  // A key has turned in the lock: the door opens and is an ordinary door from now on (R206). The key is kept (R204).
  function unlock(door, key, playerSide) {
    if (!keyFits(door, key)) return false;
    door.locked = false; door.keyed = true;
    door.state = 'opening'; door.openedFrom = playerSide || null; door.wantClose = false; door.autoTimer = 0;
    return true;
  }

  // The Cutting Torch has burned through the lock: the door opens and stays open for the rest of the run.
  function cut(door, playerSide) {
    if (!canCut(door)) return false;
    door.locked = false;
    door.cut = true;
    door.state = 'opening';
    door.openedFrom = playerSide || null;
    door.wantClose = false;
    return true;
  }

  // 2026-11-20 (Laurent): the Cutting Torch Disables a closed ordinary door (not shut by a type, not cut open, not the exit).
  // It is then a Disabled door like any other: shut until cut open with the Torch (stays open), or pried with the power off.
  function canDisable(door) {
    return !door.exit && !door.locked && !door.cut && door.state === 'closed' && !(door.pryOpen > 0);
  }
  function disable(door) {
    if (!canDisable(door)) return false;
    door.type = 'disabled'; door.locked = true; door.level = 0; door.unique = null; door.keyed = false;
    door.torched = true; // Disabled by the player's Torch this run (not rolled)
    door.wantClose = false; door.autoTimer = 0; door.openedFrom = null;
    return true;
  }

  // Pick which doors are locked this run (R23): each door rolls its own `chance`.
  // defs: the level's doors; never: ids that are never locked; rand: () -> [0, 1).
  // The exit door is never locked.
  function pickLocked(defs, chance, never, rand) {
    return defs.filter(function (d) {
      return !d.exit && !d.fake && (never || []).indexOf(d.id) < 0 && rand() < chance;
    }).map(function (d) { return d.id; });
  }

  // Round 53 (R202): each door (not the exit or `never`) rolls `chance`; a door that rolls under it gets a type
  // picked by the `split` weights { locked, disabled, blocked }. Returns [{ id, type }].
  function pickTypes(defs, chance, never, rand, split) {
    var w = split || { locked: 1, disabled: 1, blocked: 1 }, names = ['locked', 'disabled', 'blocked'];
    var total = names.reduce(function (a, n) { return a + (w[n] || 0); }, 0);
    var out = [];
    defs.forEach(function (d) {
      if (d.exit || d.fake || (never || []).indexOf(d.id) >= 0 || rand() >= chance) return; // 2026-11-23: a fake airlock door is never locked
      var r = rand() * total, type = names[names.length - 1];
      for (var i = 0; i < names.length; i++) { r -= w[names[i]] || 0; if (r < 0) { type = names[i]; break; } }
      out.push({ id: d.id, type: type });
    });
    return out;
  }

  // 2026-11-11 (Laurent): Locked and Blocked doors are fixed in the level (def.lock { type, level, unique }), the same
  // every run; only Disabled doors are rolled. Returns [{ id, type, level, unique }]: the fixed doors, then every other
  // door (not the exit or `never`) rolling `chance` to be Disabled.
  function runTypes(defs, chance, never, rand) {
    var fixed = defs.filter(function (d) { return d.lock && !d.exit; }).map(function (d) {
      return { id: d.id, type: d.lock.type, level: d.lock.level || 1, unique: d.lock.unique || null };
    });
    var rolled = pickTypes(defs.filter(function (d) { return !d.lock; }), chance, never, rand, { disabled: 1 });
    return fixed.concat(rolled);
  }

  // Advance one step. ctx = { cfg, blocked: something in the doorway, playerSide: 'a' | 'b' | null }
  // Returns a list of events for sound and visuals.
  function step(door, dt, ctx) {
    var cfg = ctx.cfg, ev = [];
    if (door.exit) return ev;
    var u = cfg.unlockFraction;

    if (door.state === 'opening') {
      var before = door.t;
      door.t = Math.min(1, door.t + dt / (door.jammed && cfg.jammedOpenTime ? cfg.jammedOpenTime : door.openTime || cfg.openTime));
      if (before < u && door.t >= u) ev.push('slide');
      if (door.t >= 1) { door.state = 'open'; door.autoTimer = 0; ev.push('opened'); }
    } else if (door.state === 'open') {
      if (door.wantClose) {
        if (!ctx.blocked) { door.state = 'closing'; door.wantClose = false; ev.push('closing'); }
      } else if (cfg.autoClose && !door.cut && door.openedFrom && ctx.playerSide && ctx.playerSide !== door.openedFrom && !ctx.blocked) {
        // Optional (off since R18): the player has passed through, so close after a short delay.
        door.autoTimer += dt;
        if (door.autoTimer >= cfg.autoCloseDelay) { door.state = 'closing'; ev.push('closing'); }
      } else {
        door.autoTimer = 0;
      }
    } else if (door.state === 'closing') {
      if (ctx.blocked) {
        // Never close on anything in the doorway (D10): slide back open.
        door.state = 'opening';
        ev.push('reopen');
      } else {
        door.t -= dt * (1 - u) / (door.closeTime || cfg.closeTime);
        if (door.t <= u) {
          door.t = 0; door.state = 'closed'; door.openedFrom = null; door.autoTimer = 0;
          ev.push('closed');
        }
      }
    }
    return ev;
  }

  // ---- Prying with the Crowbar (2026-11-17, Laurent). cfg = CONFIG.doors (cfg.pry). Only while the door's power is off
  // (the caller checks that). airlock: the door is the exit or touches an airlock space (never pried).
  // Can be pried: a door that isn't passable yet, whose type is in cfg.pry.types (null = an ordinary door), never 'locked'.
  function canPry(door, cfg, airlock) {
    var P = cfg.pry; if (!P || door.exit || airlock) return false;
    if (door.state === 'open' || (isPassable(door, cfg) && !door.pry)) return false; // a pry under way finishes even once the panels are passable
    var ty = door.locked ? door.type : null;
    return ty !== 'locked' && P.types.indexOf(ty) >= 0;
  }
  // One step of prying (dt s). Progress lives on the door (door.pry s), so a pry stopped half way resumes where it was.
  // The panels creep apart (door.pryOpen): a crack up to cfg.pry.crack until openFrom, then fully open at the end.
  // Returns the progress 0..1; at 1 the door is open: a Blocked or Disabled door stays open for the run (cut), an
  // ordinary one is an ordinary open door.
  function pryStep(door, dt, cfg, side) {
    var P = cfg.pry; door.pry = (door.pry || 0) + dt;
    var k = clamp(door.pry / P.time, 0, 1), f = P.openFrom, crack = P.crack || 0;
    var o = k < f ? crack * k / f : crack + (1 - crack) * smooth((k - f) / (1 - f));
    door.pryOpen = Math.max(door.pryOpen || 0, o);
    if (k >= 1) {
      if (door.locked) { door.locked = false; door.cut = true; }
      door.state = 'open'; door.t = 1; door.openedFrom = side || door.openedFrom; door.wantClose = false; door.autoTimer = 0;
      door.pry = 0; door.pryOpen = 0; door.pried = true;
    }
    return k;
  }
  function smooth(x) { x = clamp(x, 0, 1); return x * x * (3 - 2 * x); }

  return { canPry: canPry, pryStep: pryStep, create: create, panelOpen: panelOpen, isPassable: isPassable, interact: interact, step: step, cut: cut, pickLocked: pickLocked,
    pickTypes: pickTypes, runTypes: runTypes, needs: needs, canCut: canCut, canDisable: canDisable, disable: disable, keyFits: keyFits, unlock: unlock };
})();
