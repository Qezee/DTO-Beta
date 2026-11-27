// The Matron's market (no graphics). 2026-11-23 (Laurent; hub-credit-market-plan.md, R1402 to R1409). C = CONFIG.hub.market.
// The market lives in the save (save.market) and moves only at a restock (R1402): sales to the Matron are counted in `sold`,
// then restock() steps every line once and keeps a history point for the MARKET chart.
//   save.market = { lines: { id: { level (supply), craze, base, ramp, dry (craze), mult } }, sold: { id: units }, events: [{ line, mult, left }],
//                   wait: restocks to the next spike/dip, history: [{ id: mult }] (oldest first) }
var MarketRules = (function () {
  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
  function r2(v) { return Math.round(v * 1000) / 1000; }
  function between(rand, ab) { return ab[0] + Math.floor(rand() * (ab[1] - ab[0] + 1)); }

  // The line an item key belongs to, or null
  function lineOf(C, key) { return (C && C.lines || []).filter(function (l) { return (l.items || []).indexOf(key) >= 0; })[0] || null; }

  // The multiplier a supply level gives: 0 = hotMax, 0.5 = 1, 1 = floor
  function supplyMult(l, level) {
    return level <= 0.5 ? l.hotMax + (1 - l.hotMax) * (level / 0.5) : 1 + (l.floor - 1) * ((level - 0.5) / 0.5);
  }

  function fresh(C, rand) {
    var m = { lines: {}, sold: {}, events: [], wait: between(rand || Math.random, (C.events && C.events.every) || [3, 3]), history: [] };
    (C.lines || []).forEach(function (l) { m.lines[l.id] = { level: l.kind === 'supply' ? l.start : 0, craze: 0, base: 0, ramp: 0, dry: 0, mult: 1 }; });
    m.history.push(mults(m));
    return m;
  }
  function mults(m) { var o = {}; Object.keys(m.lines).forEach(function (id) { o[id] = m.lines[id].mult; }); return o; }
  // An old save, or lines added to the config since: fill in what is missing
  function check(C, m, rand) {
    if (!m || typeof m !== 'object' || !m.lines) return fresh(C, rand);
    var f = fresh(C, rand);
    Object.keys(f.lines).forEach(function (id) { if (!m.lines[id]) m.lines[id] = f.lines[id]; });
    ['sold', 'events', 'history'].forEach(function (k) { if (!m[k]) m[k] = f[k]; });
    if (typeof m.wait !== 'number') m.wait = f.wait;
    return m;
  }

  // The multiplier on an item's price now (1 for an item in no line)
  function mult(C, m, key) { var l = lineOf(C, key); return l && m && m.lines[l.id] ? m.lines[l.id].mult : 1; }
  function hot(C, m, key) { return mult(C, m, key) >= C.hot; }
  function hotLine(C, m, id) { return !!(m && m.lines[id] && m.lines[id].mult >= C.hot); }

  // n units of an item were sold to the Matron
  function sold(C, m, key, n) { var l = lineOf(C, key); if (!l) return; m.sold[l.id] = (m.sold[l.id] || 0) + (n || 1); }

  // One restock: every line steps once, then the history gets a point
  function restock(C, m, rand) {
    rand = rand || Math.random;
    var E = C.events || {};
    // spikes and dips: the ones running count down; every `every` restocks one spike line spikes and another dips (R1407)
    m.events.forEach(function (e) { e.left--; });
    m.events = m.events.filter(function (e) { return e.left > 0; });
    m.wait--;
    if (m.wait <= 0) {
      m.wait = between(rand, E.every || [3, 3]);
      var free = (C.lines || []).filter(function (l) { return l.kind === 'spike' && !m.events.some(function (e) { return e.line === l.id; }); });
      [E.spike || 2, E.dip || 0.5].forEach(function (x) {
        if (!free.length) return;
        var l = free.splice(Math.floor(rand() * free.length), 1)[0];
        m.events.push({ line: l.id, mult: x, left: between(rand, E.last || [2, 3]) });
      });
    }
    (C.lines || []).forEach(function (l) {
      var s = m.lines[l.id], n = m.sold[l.id] || 0;
      if (l.kind === 'supply') {
        s.level = clamp(s.level + n * l.perSale - l.use, 0, 1);
        s.mult = supplyMult(l, s.level);
      } else if (l.kind === 'craze') {
        // base: the level selling ramps from; ramp: items sold since then; dry: restocks in a row with none sold (CONFIG.hub.market craze)
        if (typeof s.base !== 'number') { s.base = s.craze || 0; s.ramp = 0; s.dry = 0; }
        if (n > 0) {
          s.dry = 0; s.ramp += n;
          var x = Math.min(1, s.ramp / l.plateau);
          s.craze = Math.min(l.max, s.base + l.ramp * (1 - (1 - x) * (1 - x))); // eases off, flat after `plateau` items
        } else if (s.craze > 0) {
          s.dry++;
          if (s.dry === l.riseAfter && s.ramp > 0) { s.craze = Math.min(l.max, s.craze + l.rise); s.base = s.craze; s.ramp = 0; } // the second increase
          else if (s.dry > l.riseAfter + l.crashAfter - 1) {                                    // not supplied: plummets to base
            var left = l.riseAfter + l.crashAfter + l.crashSteps - 1 - s.dry;
            s.craze = left > 0 ? s.craze * left / (left + 1) : 0;
            if (s.craze <= 0) { s.craze = 0; s.base = 0; s.ramp = 0; s.dry = 0; }
            else s.base = s.craze;
          }
        }
        s.craze = clamp(s.craze, 0, l.max);
        s.mult = 1 + s.craze;
      } else {
        var e = m.events.filter(function (x) { return x.line === l.id; })[0];
        s.mult = e ? e.mult : 1;
      }
      s.level = r2(s.level); s.craze = r2(s.craze); if (typeof s.base === 'number') s.base = r2(s.base); s.mult = r2(s.mult);
    });
    m.sold = {};
    m.history.push(mults(m));
    while (m.history.length > (C.history || 12)) m.history.shift();
    return m;
  }

  return { lineOf: lineOf, supplyMult: supplyMult, fresh: fresh, check: check, mult: mult, hot: hot, hotLine: hotLine, sold: sold, restock: restock };
})();
