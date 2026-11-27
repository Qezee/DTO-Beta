// 2026-11-23 (Laurent: "add noises when a Pirate is in a room adjacent to the player, to help the player feel like there are people
// doing things around them"; R1356: any room but yours, by distance). Pure rules (no Three.js, no audio): which rooms are next to each other, and which noise a Pirate makes.
// Settings: CONFIG.pirates.nearby. pirates.js plays the noises (Sfx clatter / bump / reloadAway / pirateVoice).
var PirateNearby = (function () {
  'use strict';

  // Pieces of one room (joined by seams) count as one room: space id -> the room's first piece. Kept on the level.
  function roots(level) {
    if (level._nearRoots) return level._nearRoots;
    var up = {};
    function find(a) { while (up[a] && up[a] !== a) a = up[a]; return a; }
    (level.spaces || []).forEach(function (s) { up[s.id] = s.id; });
    (level.doors || []).forEach(function (d) { if (d.seam && d.a && d.b && up[d.a] && up[d.b]) { var ra = find(d.a), rb = find(d.b); if (ra !== rb) up[rb] = ra; } });
    var out = {}; Object.keys(up).forEach(function (k) { out[k] = find(k); });
    return (level._nearRoots = out);
  }
  function roomOf(level, id) { return id == null ? null : (roots(level)[id] || id); }
  // Room pairs that share a door (any door that is not a seam), as 'a|b' both ways. Kept on the level.
  function pairs(level) {
    if (level._nearPairs) return level._nearPairs;
    var out = {};
    (level.doors || []).forEach(function (d) {
      if (d.seam || !d.a || !d.b) return;
      var a = roomOf(level, d.a), b = roomOf(level, d.b); if (a === b) return;
      out[a + '|' + b] = true; out[b + '|' + a] = true;
    });
    return (level._nearPairs = out);
  }
  // Is space b in a room next to space a's (a door between them)? The same room is not "next to".
  function adjacent(level, a, b) {
    if (a == null || b == null) return false;
    var ra = roomOf(level, a), rb = roomOf(level, b);
    return ra !== rb && !!pairs(level)[ra + '|' + rb];
  }

  // Weighted pick among the kinds allowed for this mode. ok(kind) false leaves a kind out (no mutter recordings yet).
  function pick(N, mode, rng, ok) {
    var W = N.weights[mode] || N.weights.wander, keys = Object.keys(W).filter(function (k) { return W[k] > 0 && (!ok || ok(k)); });
    var sum = keys.reduce(function (s, k) { return s + W[k]; }, 0); if (sum <= 0) return null;
    var x = rng() * sum;
    for (var i = 0; i < keys.length; i++) { x -= W[keys[i]]; if (x < 0) return keys[i]; }
    return keys[keys.length - 1];
  }
  function between(range, rng) { return range[0] + rng() * (range[1] - range[0]); }

  // One Pirate's clock. st: its own state ({ t }); g: shared ({ last }); next: is it next door and calm now?
  // Returns true when it should make a noise now (and sets the next time).
  function step(st, g, now, nextDoor, N, rng) {
    if (!nextDoor) { st.t = null; return false; }
    if (st.t == null) { st.t = now + between(N.firstIn, rng); return false; }
    if (now < st.t) return false;
    if (g.last != null && now - g.last < N.gap) { st.t = g.last + N.gap + rng() * 0.5; return false; }
    st.t = now + between(N.every, rng); g.last = now;
    return true;
  }

  // R1356 (Laurent: "distance based, not room adjacent based ... pirates that are not directly in the player's room"): is space b in
  // another room than space a's? (The distance is checked by the caller.) Unknown spaces count as another room only when both are known.
  function otherRoom(level, a, b) { return a != null && b != null && roomOf(level, a) !== roomOf(level, b); }
  // A mutter clip: one phrase of clips ([from, to] s), at most maxLen s long, started at a random point inside a longer phrase
  function clip(clips, maxLen, rng) {
    if (!clips || !clips.length) return null;
    var c = clips[Math.floor(rng() * clips.length) % clips.length], len = c[1] - c[0];
    if (len <= maxLen) return { from: c[0], len: len };
    return { from: c[0] + rng() * (len - maxLen), len: maxLen };
  }

  return { adjacent: adjacent, otherRoom: otherRoom, roomOf: roomOf, pick: pick, step: step, clip: clip };
})();
