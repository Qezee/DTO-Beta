// Grenade rules (2026-11-17, Laurent; R446 to R454). No Three.js: tested in tests/grenade.test.js. Numbers: CONFIG.grenades.
// GrenadeRules.kind(G, it)            -> the grenade type id of a held / floor item (e.g. 'nailGrenade'), or null
// GrenadeRules.isFuelCell(it)         -> true for a Fuel Cell ammo item (a shot one goes up as a Flame Grenade)
// GrenadeRules.leaks(F, it)           -> true for an item in CONFIG.fuelSpill.items that has not leaked yet (a shot one spills gas)
// GrenadeRules.damageAt(t, d)         -> blast damage at d m for type t: Nail 100 x e^(-falloff d) under its radius (below
//                                        minDamage = 0); others flat damage inside radius
// GrenadeRules.hand()                 -> the held grenade's state { armed, fuse (s left, null = not ticking) }
// GrenadeRules.handStep(s, G, dt, aim)-> events [{ type: 'arm' | 'fuse' | 'blast' }]. Aim pressed: the pin comes out (armed).
//                                        While Aim is held the fuse doesn't start; letting go starts it; once started it runs.
// GrenadeRules.putAway(s, G)          -> 'safe' (not armed, or armed with the fuse not started: the pin goes back) or 'live'
// GrenadeRules.thrown(s, G)           -> the fuse (s) the thrown grenade flies with (started now if it hadn't)
// GrenadeRules.onHit(t, kind)         -> 'blast' (Flame on anything) or 'bounce' (Nail, Noise off surfaces and enemies, 2026-11-17)
// GrenadeRules.bounce(p, n, G)        -> reflects the velocity of p off a surface with normal n { x, y, z }, keeping G.bounce of
//                                        the speed into it and G.floorFriction of the slide on a floor; returns true when at rest
var GrenadeRules = (function () {
  function kind(G, it) { return it && it.kind === 'loot' && G.types[it.item] ? it.item : null; }
  function isFuelCell(it) { return !!it && it.kind === 'ammo' && it.family === 'fuel'; }
  // 2026-11-25: an item that leaks gas when shot (CONFIG.fuelSpill.items: the Small Fuel Canister) and has not leaked yet
  function leaks(F, it) { return !!(F && F.on && it && !it.leaked && (F.items || []).indexOf(it.cat + ':' + it.item) >= 0); }
  function damageAt(t, d) {
    if (!t || !t.damage || d > t.radius) return 0;
    if (!t.falloff) return t.damage;
    var v = t.damage * Math.exp(-t.falloff * Math.max(0, d));
    return v < (t.minDamage || 0) ? 0 : v;
  }
  function hand() { return { armed: false, fuse: null, aimWas: false }; }
  function handStep(s, G, dt, aim) {
    var ev = [];
    if (aim && !s.aimWas && !s.armed) { s.armed = true; ev.push({ type: 'arm' }); }
    if (!aim && s.armed && s.fuse === null) { s.fuse = G.fuse; ev.push({ type: 'fuse' }); }
    else if (s.fuse !== null) {
      s.fuse -= dt;
      if (s.fuse <= 0) { s.fuse = 0; ev.push({ type: 'blast' }); }
    }
    s.aimWas = !!aim;
    return ev;
  }
  function putAway(s, G) {
    if (!s.armed) return 'safe';
    if (s.fuse === null && G.keepOnUnarm) { s.armed = false; return 'safe'; }
    return 'live';
  }
  function thrown(s, G) { if (s.fuse === null) s.fuse = G.fuse; return s.fuse; }
  function onHit(t, hitKind) { return t.contact ? 'blast' : 'bounce'; } // hitKind kept for callers; Laurent 2026-11-17: Nail and Noise bounce off enemies too
  function bounce(p, n, G) {
    var dot = p.vx * n.x + p.vy * n.y + p.vz * n.z;
    if (dot < 0) { // moving into the surface: take the part into it off, give back G.bounce of it
      p.vx -= (1 + G.bounce) * dot * n.x; p.vy -= (1 + G.bounce) * dot * n.y; p.vz -= (1 + G.bounce) * dot * n.z;
    }
    if (n.y > 0.5) { p.vx *= G.floorFriction; p.vz *= G.floorFriction; } // a floor or a prop top slows the slide
    var sp = Math.sqrt(p.vx * p.vx + p.vy * p.vy + p.vz * p.vz);
    if (n.y > 0.5 && sp < G.restSpeed) { p.vx = p.vy = p.vz = 0; return true; }
    return false;
  }
  return { kind: kind, isFuelCell: isFuelCell, leaks: leaks, damageAt: damageAt, hand: hand, handStep: handStep, putAway: putAway, thrown: thrown, onHit: onHit, bounce: bounce };
})();
