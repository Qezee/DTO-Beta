// The Matron's market (no graphics). 2026-11-23 (Laurent; hub-credit-market-plan.md, R1402 to R1409). C = CONFIG.hub.market.
// The market lives in the save (save.market) and moves only at a restock (R1402): sales to the Matron are counted in `sold`,
// then restock() steps every line once and keeps a history point for the MARKET chart.
//   save.market = { lines: { id: { level (supply), craze, base, ramp, dry (craze), mult } }, sold: { id: units }, events: [{ line, mult, left }],
//                   wait: restocks to the next spike/dip, history: [{ id: mult }] (oldest first) }
// 2026-11-28 (Laurent: "Build with defaults"; market-demand-plan.md, R1891 to R1907), also in save.market:
//   next: [{ line, mult, dir }] the spike and dip rolled one restock early (7, rumours); lines[id].link: lifted by a HOT line (6);
//   wanted: [{ key, left, mult }] (1); taken: { id: units } sold this restock, for her limit (8); bought: { id: units } bought from
//   her this restock (9); order: { state 'offer' | 'open', key, need, got, price, left } or null, cooldown: restocks with no offer (4)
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
    var m = { lines: {}, sold: {}, events: [], wait: between(rand || Math.random, (C.events && C.events.every) || [3, 3]), history: [],
      next: null, wanted: [], taken: {}, bought: {}, order: null, cooldown: 0 };
    (C.lines || []).forEach(function (l) { m.lines[l.id] = { level: l.kind === 'supply' ? l.start : 0, craze: 0, base: 0, ramp: 0, dry: 0, mult: 1, link: false }; });
    m.history.push(mults(m));
    return m;
  }
  function mults(m) { var o = {}; Object.keys(m.lines).forEach(function (id) { o[id] = m.lines[id].mult; }); return o; }
  // An old save, or lines added to the config since: fill in what is missing
  function check(C, m, rand) {
    if (!m || typeof m !== 'object' || !m.lines) return fresh(C, rand);
    var f = fresh(C, rand);
    Object.keys(f.lines).forEach(function (id) { if (!m.lines[id]) m.lines[id] = f.lines[id]; });
    ['sold', 'events', 'history', 'wanted', 'taken', 'bought'].forEach(function (k) { if (!m[k]) m[k] = f[k]; });
    if (typeof m.wait !== 'number') m.wait = f.wait;
    if (m.next === undefined) m.next = null;
    if (m.order === undefined) m.order = null;
    if (typeof m.cooldown !== 'number') m.cooldown = 0;
    return m;
  }

  // The multiplier on an item's price now (1 for an item in no line)
  function mult(C, m, key) { var l = lineOf(C, key); return l && m && m.lines[l.id] ? m.lines[l.id].mult : 1; }
  function hot(C, m, key) { return mult(C, m, key) >= C.hot; }
  function hotLine(C, m, id) { return !!(m && m.lines[id] && m.lines[id].mult >= C.hot); }

  // n units of an item were sold to the Matron: counted for the line at the next restock, for her limit now (8), off the Wanted list (1)
  function sold(C, m, key, n) {
    var l = lineOf(C, key); if (!l) return; n = n || 1;
    m.sold[l.id] = (m.sold[l.id] || 0) + n;
    m.taken = m.taken || {}; m.taken[l.id] = (m.taken[l.id] || 0) + n;
    var w = wantedOf(m, key); if (w) w.left = Math.max(0, w.left - n);
  }
  // n units of an item were bought from her (9): a supply line counts them as minus sales at the next restock
  function bought(C, m, key, n) { var l = lineOf(C, key); if (!l) return; m.bought = m.bought || {}; m.bought[l.id] = (m.bought[l.id] || 0) + (n || 1); }

  // 1. The Wanted entry of an item, while it has units left
  function wantedOf(m, key) { return ((m && m.wanted) || []).filter(function (w) { return w.key === key && w.left > 0; })[0] || null; }
  // 8. Units of the item's line she still takes at the full price this restock (null: in no line, no limit)
  function limitLeft(C, m, key) {
    var l = lineOf(C, key), L = C.limit; if (!l || !L) return null;
    return Math.max(0, L.units - ((m && m.taken && m.taken[l.id]) || 0));
  }
  // What one unit is worth now, as a multiplier on her STOCKroom price. mode 'line': the line alone (the vending machine, pre-order
  // prices); 'ref': with the Wanted premium (the Scrapper, her selling spread); missing: her next unit, her limit included.
  function payMult(C, m, key, mode) {
    var x = mult(C, m, key); if (mode === 'line') return x;
    var w = wantedOf(m, key); if (w) x *= w.mult;
    if (mode !== 'ref') { var left = limitLeft(C, m, key); if (left === 0) x *= C.limit.past; }
    return x;
  }
  // The multipliers of n units sold now, added up: the Wanted units first, then the units past her limit at `past` (8). A part
  // unit (an ammo share) counts for its part.
  function quote(C, m, key, n) {
    var l = lineOf(C, key); if (!l) return n;
    var base = mult(C, m, key), w = wantedOf(m, key), wl = w ? w.left : 0, left = limitLeft(C, m, key), past = C.limit ? C.limit.past : 1, t = 0;
    for (var i = 0; i < n; i++) {
      var part = Math.min(1, n - i), x = base * (i < wl ? w.mult : 1) * (left !== null && i >= left ? past : 1);
      t += x * part;
    }
    return t;
  }

  // 7. The rumours: the spike and dip coming at the next restock (always true), with their lines
  function rumours(C, m) {
    var R = C.rumours || {};
    return ((m && m.next) || []).map(function (n) { var l = (C.lines || []).filter(function (x) { return x.id === n.line; })[0]; return { line: n.line, name: l ? l.name : n.line, dir: n.dir, text: (R[n.line] || {})[n.dir] || 'TODO_RUMOUR' }; });
  }

  // 4. Pre-orders. accept: the offer becomes the order, at the locked price per unit (HubRules works out the price); deliver: n
  // units handed in (the order closes when full). Returns the order, or null when it closed.
  function accept(C, m, price) {
    var o = m && m.order; if (!o || o.state !== 'offer') return null;
    o.state = 'open'; o.price = price; o.left = (C.preorder && C.preorder.restocks) || 3; o.got = 0;
    return o;
  }
  function decline(m) { if (m && m.order && m.order.state === 'offer') m.order = null; }
  function deliver(m, n) {
    var o = m && m.order; if (!o || o.state !== 'open') return null;
    o.got += n; if (o.got >= o.need) { m.order = null; return null; }
    return o;
  }

  // The spike and dip to come: one spike line spikes, another dips (R1407). ahead: picked a restock early, so a line whose event ends
  // at that restock counts as free.
  function pickEvents(C, m, rand, ahead) {
    var E = C.events || {}, out = [];
    var free = (C.lines || []).filter(function (l) { return l.kind === 'spike' && !m.events.some(function (e) { return e.line === l.id && (!ahead || e.left > 1); }); });
    [[E.spike || 2, 'up'], [E.dip || 0.5, 'down']].forEach(function (x) {
      if (!free.length) return;
      var l = free.splice(Math.floor(rand() * free.length), 1)[0];
      out.push({ line: l.id, mult: x[0], dir: x[1] });
    });
    return out;
  }
  // The highest a line's multiplier goes (the cap for a link's lift)
  function top(C, l) { return l.kind === 'supply' ? l.hotMax : l.kind === 'craze' ? 1 + l.max : Math.max(1, (C.events && C.events.spike) || 2); }

  // One restock: every line steps once, then the history gets a point
  function restock(C, m, rand) {
    rand = rand || Math.random;
    var E = C.events || {};
    // spikes and dips: the ones running count down; every `every` restocks one spike line spikes and another dips (R1407). 2026-11-28
    // (7, rumours): they are rolled one restock early (m.next), so a rumour is always about what comes.
    m.events.forEach(function (e) { e.left--; });
    m.events = m.events.filter(function (e) { return e.left > 0; });
    m.wait--;
    if (m.wait <= 0) {
      m.wait = between(rand, E.every || [3, 3]);
      var plan = m.next || pickEvents(C, m, rand, false); // an old save with no `next` rolls at once, as before
      m.next = null;
      plan.forEach(function (p) { if (!m.events.some(function (e) { return e.line === p.line; })) m.events.push({ line: p.line, mult: p.mult, left: between(rand, E.last || [2, 3]) }); });
    }
    if (m.wait === 1 && !m.next) m.next = pickEvents(C, m, rand, true);
    // supply lines: what you bought from her this restock counts as minus sales (9)
    var bought = m.bought || {};
    (C.lines || []).forEach(function (l) {
      var s = m.lines[l.id], n = m.sold[l.id] || 0;
      if (l.kind === 'supply') {
        s.level = clamp(s.level + (n - (bought[l.id] || 0)) * l.perSale - l.use, 0, 1);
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
    // 6. Linked lines: a line HOT now lifts the lines it links to, never above their own top (not kept: only while it is HOT)
    var hotNow = {}; (C.lines || []).forEach(function (l) { m.lines[l.id].link = false; if (m.lines[l.id].mult >= C.hot) hotNow[l.id] = true; });
    (C.links || []).forEach(function (k) {
      var to = (C.lines || []).filter(function (l) { return l.id === k.to; })[0], s = to && m.lines[k.to];
      if (!s || !hotNow[k.from]) return;
      s.mult = r2(Math.min(top(C, to), s.mult + k.lift)); s.link = true;
    });
    m.sold = {}; m.taken = {}; m.bought = {};
    // 1. The Wanted list: new each restock, never an item that is HOT now
    var W = C.wanted;
    m.wanted = [];
    if (W) {
      var pool = []; (C.lines || []).forEach(function (l) { if (m.lines[l.id].mult < C.hot) pool = pool.concat(l.items || []); });
      for (var wi = 0; wi < W.count && pool.length; wi++) m.wanted.push({ key: pool.splice(Math.floor(rand() * pool.length), 1)[0], left: W.units, mult: W.mult });
    }
    // 4. Pre-orders: an offer not taken goes; an open one counts down and closes at its deadline (cooldown); then maybe a new offer
    var P = C.preorder;
    if (P) {
      var o = m.order, failed = false;
      if (o && o.state === 'offer') m.order = null;
      else if (o && o.state === 'open') { o.left--; if (o.left <= 0) { m.order = null; m.cooldown = P.cooldown; failed = true; } }
      if (!m.order && !failed) {
        if (m.cooldown > 0) m.cooldown--;
        else if (rand() < P.chance) {
          var all = []; (C.lines || []).forEach(function (l) { all = all.concat(l.items || []); });
          if (all.length) m.order = { state: 'offer', key: all[Math.floor(rand() * all.length)], need: between(rand, P.need), got: 0, price: 0, left: P.restocks };
        }
      }
    }
    m.history.push(mults(m));
    while (m.history.length > (C.history || 12)) m.history.shift();
    return m;
  }

  return { lineOf: lineOf, supplyMult: supplyMult, fresh: fresh, check: check, mult: mult, hot: hot, hotLine: hotLine, sold: sold, restock: restock,
    bought: bought, wantedOf: wantedOf, limitLeft: limitLeft, payMult: payMult, quote: quote, rumours: rumours, accept: accept, decline: decline, deliver: deliver };
})();
