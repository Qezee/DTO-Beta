// M5 playtest helpers: what you changed with the debug sliders, and a text report per run that you can
// paste into feedback/round-NN.md. Runs this browser has seen are kept in localStorage (best effort).
var Playtest = (function () {
  var base = JSON.parse(JSON.stringify(CONFIG)); // config.js as loaded, before any slider moved
  var LOG_KEY = 'dto-playtest-log', LOG_MAX = 50;

  // Every number or switch that differs from config.js, as "path: old -> new"
  function changes() {
    var out = [];
    (function walk(a, b, path) {
      if (a === null || typeof a !== 'object') {
        if (a !== b && typeof a !== 'function') out.push({ path: path, from: b, to: a });
        return;
      }
      for (var k in a) if (Object.prototype.hasOwnProperty.call(a, k)) walk(a[k], b ? b[k] : undefined, path ? path + '.' + k : k);
    })(CONFIG, base, '');
    return out;
  }
  function changesText() {
    var c = changes();
    if (!c.length) return 'Tuning: config.js as is (no slider moved)';
    return 'Tuning changed from config.js:\n' + c.map(function (x) { return '  CONFIG.' + x.path + ': ' + fmt(x.from) + ' -> ' + fmt(x.to); }).join('\n');
  }
  function fmt(v) { return typeof v === 'number' ? String(+v.toFixed(3)) : String(v); }
  function clock(t) { t = Math.floor(t); var m = Math.floor(t / 60), s = t % 60; return m + ':' + (s < 10 ? '0' : '') + s; }

  // ---- Per-run tracking (game.js calls these) ----
  var cur = null;
  function start() {
    cur = { flags: {}, started: new Date(), spaces: {}, order: [], peakAlive: 0, minutes: [], bitten: 0, lowestHp: null, doorsUsed: 0, nextMinute: 60 };
  }
  // Called every playing frame
  function sample(dt, t, spaceId, alive, touching, hp) {
    if (!cur) return;
    if (spaceId && !cur.spaces[spaceId]) { cur.spaces[spaceId] = clock(t); cur.order.push(spaceId); }
    if (alive > cur.peakAlive) cur.peakAlive = alive;
    if (touching > 0) cur.bitten += dt;
    if (cur.lowestHp === null || hp < cur.lowestHp) cur.lowestHp = hp;
    if (t >= cur.nextMinute) { cur.minutes.push(alive); cur.nextMinute += 60; }
  }
  function door() { if (cur) cur.doorsUsed++; }
  // Debug help used during the run (god mode, max spawns...), so a report never passes for a normal run
  function flag(name) { if (cur) cur.flags[name] = 1; }

  // 2026-11-18 (Rogue playtest): Pirates in the run, your hits on them, what their plates soaked, Rogue break-offs by reason
  function pirateLine(P) {
    var Y = P.you || { hits: 0, head: 0, dmg: 0, soaked: 0, broke: 0 }, T = P.byType || {}, RB = P.rogueBreaks || {};
    var types = Object.keys(T).map(function (k) { return k + ' ' + T[k]; }).join(', ');
    var rb = Object.keys(RB).map(function (k) { return k + ' ' + RB[k]; }).join(', ');
    return 'Pirates: spawned ' + (P.spawned || 0) + (types ? ' (' + types + ')' : '') + ' · died ' + (P.deaths || 0) +
      ' · your hits ' + Y.hits + ' (head ' + Y.head + ') · damage to health ' + Math.round(Y.dmg) + ' HP · soaked by plates ' + Math.round(Y.soaked) +
      ' HP · plates shot through ' + Y.broke + ' · their hits on you: shots ' + (P.shotHits || 0) + ', blows ' + (P.contactHits || 0) + ', ' + Math.round(P.dmgToYou || 0) + ' HP' + (rb ? ' · Rogue break-offs: ' + rb : '');
  }
  // r: the end-of-run numbers from game.js
  function finish(r) {
    if (!cur) start();
    var bar = CONFIG.player.maxHp / CONFIG.player.hpBars;
    var L = [];
    L.push('RUN ' + (r.died ? 'DIED' : 'EXTRACTED') + ' · ' + (CONFIG.build && CONFIG.build.demo ? CONFIG.build.demoVersion : CONFIG.version) + ' · ' + cur.started.toISOString().slice(0, 16).replace('T', ' '));
    L.push('Time in ship ' + clock(r.time) + ' · kills ' + r.kills + ' · spawned ' + r.spawned + ' · burrowed away ' + r.burrowed + ' · most alive at once ' + cur.peakAlive);
    L.push('Alive at each full minute: ' + (cur.minutes.length ? cur.minutes.join(' ') : '(under a minute)'));
    L.push('Health: lowest ' + (cur.lowestHp === null ? '-' : (cur.lowestHp / bar).toFixed(1)) + ' bars · left ' + (Math.max(0, r.hp) / bar).toFixed(1) +
      ' bars · damage taken ' + Math.round(r.damageTaken) + ' HP · bitten for ' + cur.bitten.toFixed(1) + ' s · meds used ' + r.medsUsed);
    L.push('Ammo: shots ' + r.shots + ' · rounds thrown away on reload ' + r.lost + ' · found ' + r.ammoFound +
      ' · left at the end: ' + Object.keys(r.ammoLeft).map(function (f) { return f + ' ' + r.ammoLeft[f]; }).join(', '));
    L.push('Weapons in hand at the end: ' + (r.weapons.join(', ') || '-'));
    L.push('Loot: ' + r.items + ' items carried, ' + r.cells + ' grid cells, containers fully searched ' + r.searched + ' of ' + r.containers);
    L.push('Doors opened or closed: ' + cur.doorsUsed + ' · locked this run: ' + (r.locked.join(', ') || 'none') + ' · distance ' + Math.round(r.distance) + ' m');
    L.push('Places, first visit: ' + cur.order.map(function (id) { return id + ' ' + cur.spaces[id]; }).join(', '));
    if (r.pirates) L.push(pirateLine(r.pirates));
    if (r.director) L.push(r.director);
    var fl = Object.keys(cur.flags);
    L.push('Debug used: ' + (fl.length ? fl.join(', ') : 'none'));
    L.push(changesText());
    var text = L.join('\n');
    var log = readLog(); log.push(text); if (log.length > LOG_MAX) log = log.slice(log.length - LOG_MAX);
    try { localStorage.setItem(LOG_KEY, JSON.stringify(log)); } catch (e) {}
    session.push(text);
    cur = null;
    return text;
  }

  var session = []; // runs since the page loaded (kept even if localStorage is blocked)
  function readLog() {
    try { var v = JSON.parse(localStorage.getItem(LOG_KEY) || '[]'); return Array.isArray(v) ? v : []; } catch (e) { return session.slice(); }
  }
  function clearLog() { session = []; try { localStorage.removeItem(LOG_KEY); } catch (e) {} }

  // Clipboard with a fallback for file:// pages
  function copy(text, done) {
    function fallback() {
      var ta = document.createElement('textarea'); ta.value = text; ta.style.position = 'fixed'; ta.style.opacity = '0';
      document.body.appendChild(ta); ta.select();
      var ok = false; try { ok = document.execCommand('copy'); } catch (e) {}
      document.body.removeChild(ta); done(ok);
    }
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(text).then(function () { done(true); }, fallback);
      else fallback();
    } catch (e) { fallback(); }
  }

  return { changes: changes, changesText: changesText, start: start, sample: sample, door: door, flag: flag, finish: finish,
    log: readLog, clearLog: clearLog, copy: copy, current: function () { return cur; } };
})();
