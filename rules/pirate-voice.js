// Pirate voicelines (2026-11-20, Laurent), pure logic, no audio. Numbers and lines: CONFIG.pirates.voice. The runtime (pirates.js) tells
// it each frame whether the Pirate spots you now; this says when a line plays and which one. Sfx.pirateVoice plays it.
//   PirateVoice.lineFor(VC, type, leader, friendly) -> { key, text, file, style } | null    (the Rat: null)
//   PirateVoice.step(st, dt, spots, VC) -> true on the frame a line should play
//     st: the Pirate's own memory ({} at first); spots: it spots you this frame. A line plays the first frame it spots you, then not
//     again until it has gone VC.rearm s without spotting you.
//   PirateVoice.free(G, now, VC, squad) -> 'ok' | 'squad' | 'gap': may a line play now? (G: shared memory: last line time, per Raider group)
//   PirateVoice.mark(G, now, squad): a line just played
//   PirateVoice.answerer(caller, mates) -> the squadmate that answers a Raider call (R944), or null. mates: [{ id, leader, ok }]
//     (ok: alive and free to speak). The leader's call: the first free follower; a follower's call: the leader, else another follower.
var PirateVoice = (function () {
  function lineFor(VC, type, leader, friendly) {
    var tbl = friendly ? VC.friendly : VC.hostile;
    var k = type === 'raider' && leader ? (tbl.raiderLeader !== undefined ? tbl.raiderLeader : tbl.raider) : tbl[type];
    if (!k || !VC.lines[k]) return null;
    var L = VC.lines[k];
    return { key: k, text: L.text, file: L.file, style: L.style };
  }
  function step(st, dt, spots, VC) {
    if (st.armed === undefined) { st.armed = true; st.away = 0; }
    if (spots) { st.away = 0; if (st.armed) { st.armed = false; return true; } return false; }
    st.away += dt;
    if (!st.armed && st.away >= VC.rearm) st.armed = true;
    return false;
  }
  function free(G, now, VC, squad) { // 'ok' | 'squad' (its Raider group spoke within squadGap s) | 'gap' (any line within gap s)
    if (squad && G.squads && G.squads[squad] != null && now - G.squads[squad] < VC.squadGap) return 'squad';
    if (G.last != null && now - G.last < VC.gap) return 'gap';
    return 'ok';
  }
  function mark(G, now, squad) { G.last = now; if (squad) { G.squads = G.squads || {}; G.squads[squad] = now; } }
  function answerer(caller, mates) {
    var free = mates.filter(function (m) { return m.ok && m.id !== caller.id; });
    if (!free.length) return null;
    if (!caller.leader) { var ld = free.filter(function (m) { return m.leader; })[0]; if (ld) return ld; }
    return free.filter(function (m) { return !m.leader; })[0] || free[0];
  }
  return { lineFor: lineFor, step: step, free: free, mark: mark, answerer: answerer };
})();
