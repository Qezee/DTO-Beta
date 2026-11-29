// Player settings (Feedback Round 01 #4): mouse sensitivity and controller look speed, as multipliers on
// CONFIG.player.mouseSensitivity and gamepadLookSpeed. Kept in this browser's localStorage (best effort);
// the pause screen's sliders and - / + buttons change them (the buttons work with the gamepad highlight).
// R377 (2026-11-16): SCREEN KICK, a multiplier on the Weapon Overhaul's screen shake (CONFIG.gunFeel.shake); its own range.
// 2026-11-18 (Laurent): LEAN (hold / toggle) and LEAN KEYS (Q left E right / swapped), two-way options stored as 0 / 1;
// the pause screen's .optRow buttons flip them.
var Settings = (function () {
  var S = CONFIG.player.sensitivity, vals = { mouse: 1, pad: 1, kick: 1, leanToggle: 0, leanSwap: 0, watchToggle: 0, aimToggle: 0, crouchToggle: 0, willMode: 0 }; // watchToggle (2026-11-18, R742): 0 hold Z / View, 1 tap to toggle
  vals.fov = (S.ranges && S.ranges.fov && S.ranges.fov.def) || 75; vals.brightness = (S.ranges && S.ranges.brightness && S.ranges.brightness.def) || 1; // 2026-11-25: FIELD OF VIEW, BRIGHTNESS (game.js applies them)
  vals.adsFov = (S.ranges && S.ranges.adsFov && S.ranges.adsFov.def) || 55; // 2026-11-28 (Laurent): ADS FIELD OF VIEW (game.js applies it)
  vals.ambient = S.ranges && S.ranges.ambient && S.ranges.ambient.def != null ? S.ranges.ambient.def : 1; // 2026-11-26: AMBIENT HUM (sfx.js applies it through on('ambient', fn))
  vals.pixelCap = (S.ranges && S.ranges.pixelCap && S.ranges.pixelCap.def) || 1.5; // 2026-11-24: PIXEL RATIO CAP (game.js applies it through on('pixelCap', fn))
  function R(k) { return (S.ranges && S.ranges[k]) || S; } // a key's own min / max / step, or the sensitivity ones
  try { var v = JSON.parse(localStorage.getItem(S.storageKey) || '{}'); Object.keys(vals).forEach(function (k) { if (typeof v[k] === 'number') vals[k] = clamp(v[k], k); }); } catch (e) {}
  function clamp(x, k) { var r = R(k); return Math.min(r.max, Math.max(r.min, Math.round(x / r.step) * r.step)); }
  function save() { try { localStorage.setItem(S.storageKey, JSON.stringify(vals)); } catch (e) {} }
  function get(k) { return vals[k]; }
  var watchers = {}; // 2026-11-24: on(k, fn) calls fn(value) each time k changes (the pixel ratio cap is applied at once)
  function on(k, fn) { (watchers[k] = watchers[k] || []).push(fn); }
  function set(k, x) { var was = vals[k]; vals[k] = +clamp(x, k).toFixed(2); save(); if (vals[k] !== was) (watchers[k] || []).forEach(function (f) { f(vals[k]); }); return vals[k]; }

  var shows = [];
  function refresh() { shows.forEach(function (f) { f(); }); } // the pause screen calls this each time it opens
  // Wires the pause screen's .sensRow elements
  function bind() {
    shows = [];
    Array.prototype.slice.call(document.querySelectorAll('.sensRow[data-sens]:not(.optRow)')).forEach(function (row) {
      var k = row.getAttribute('data-sens'), r = row.querySelector('.sensRange'), out = row.querySelector('.sensVal'), rg = R(k);
      r.min = rg.min; r.max = rg.max; r.step = rg.step;
      function show() { r.value = vals[k]; out.textContent = rg.unit === 'deg' ? Math.round(vals[k]) + '\u00b0' : rg.unit === 'pct' ? Math.round(vals[k] * 100) + '%' : vals[k].toFixed(2) + 'x'; }
      r.oninput = function () { set(k, +r.value); show(); };
      row.querySelector('.sensDown').onclick = function () { set(k, vals[k] - rg.padStep); show(); };
      row.querySelector('.sensUp').onclick = function () { set(k, vals[k] + rg.padStep); show(); };
      shows.push(show); show();
    });
    Array.prototype.slice.call(document.querySelectorAll('.optRow')).forEach(function (row) {
      var k = row.getAttribute('data-opt'), b = row.querySelector('.optBtn'), names = row.getAttribute('data-names').split('|');
      function show() { b.textContent = names[vals[k] ? 1 : 0]; }
      b.onclick = function () { set(k, vals[k] ? 0 : 1); show(); };
      shows.push(show); show();
    });
    diffRow();
  }
  // 2026-11-28 (Laurent, R1884, R1885): DIFFICULTY switches the save in use between Easy and Hard (CONFIG.hub.modeSwitch), in the
  // HUB only. Not a browser setting: it is written into the save. Greyed out in a raid, in a Test run (no save) and on Lethal saves.
  function diffRow() {
    var b = document.getElementById('diffBtn'), note = document.getElementById('diffNote'); if (!b) return;
    var H = CONFIG.hub, M = H.modeSwitch || [];
    function show() {
      var s = typeof Save !== 'undefined' && Save.live() ? Save.current() : null, can = !!(s && !s.inRaid && M.indexOf(s.mode) >= 0);
      b.textContent = s ? (H.modeNames[s.mode] || s.mode).toUpperCase() : '-';
      b.disabled = !can;
      note.textContent = !s ? 'NO SAVE' : M.indexOf(s.mode) < 0 ? 'LOCKED' : s.inRaid ? 'CHANGE IN THE HUB' : '';
    }
    b.onclick = function () {
      var s = typeof Save !== 'undefined' && Save.live() ? Save.current() : null;
      if (!s || s.inRaid || M.indexOf(s.mode) < 0) return;
      s.mode = M[(M.indexOf(s.mode) + 1) % M.length]; Save.write(); show();
    };
    shows.push(show); show();
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', bind); else bind();
  return { get: get, set: set, on: on, bind: bind, refresh: refresh };
})();
