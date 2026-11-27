// UI look (Laurent 2026-11-18, R720 to R731; look sheet tools/ui-look-sheet.html; styles in ui-look.css; numbers in CONFIG.ui).
// - seg7 / seg: seven-segment digits (SVG), the unlit segments faintly showing (clock, ammo, pause clock)
// - the CRT layer #crt (noise, scanlines, rolling band, vignette) over the menus, pause, death, extracted and the inventory;
//   the HUD boxes get their own half-strength scanlines in CSS (R728)
// - the minimal HUD (R729): #hud.minimal unless CONFIG.ui.fullHud (debug panel "Full HUD")
// - the death screen's warning pop-ups, one uiClack each (R730)
// - pause screen rows: one highlighted row (mouse, arrow keys, the gamepad highlight); left / right change a value, Enter presses
var UiLook = (function () {
  function $(id) { return document.getElementById(id); }
  var U = CONFIG.ui, C = U.crt;

  // ---------- seven-segment digits ----------
  var SEGS = { '0': 'abcdef', '1': 'bc', '2': 'abged', '3': 'abgcd', '4': 'fgbc', '5': 'afgcd', '6': 'afgedc', '7': 'abc', '8': 'abcdefg', '9': 'abcdfg', '-': 'g', ' ': '' };
  // 2026-11-21 (Laurent: "Remove the alarm clock looking font, it can be seen in places like the Ammo count"): numbers are plain
  // IBM Plex Mono now. seg7(str, h) keeps its name and size argument (h = the old digit height) so every caller stays as it is;
  // the SVG seven-segment drawing is kept below as segSvg, unused.
  function seg7(str, h) { return '<span class="seg7" style="font-size:' + Math.round(h * 0.82) + 'px">' + String(str).replace(/&/g, '&amp;').replace(/</g, '&lt;') + '</span>'; }
  function segSvg(str, h) {
    var w = h * 0.56, t = Math.max(3, h * 0.14), gap = h * 0.16, x = 0, out = '', a = t * 0.5;
    function poly(on, pts) { out += '<polygon class="' + (on ? 'on' : 'off') + '" points="' + pts.map(function (p) { return (p[0] + x).toFixed(1) + ',' + p[1].toFixed(1); }).join(' ') + '"/>'; }
    function hz(y, on) { poly(on, [[a + 1, y], [a + t * 0.5 + 1, y - a], [w - a - t * 0.5 - 1, y - a], [w - a - 1, y], [w - a - t * 0.5 - 1, y + a], [a + t * 0.5 + 1, y + a]]); }
    function vt(xx, y0, y1, on) { poly(on, [[xx, y0 + 1], [xx + a, y0 + a + 1], [xx + a, y1 - a - 1], [xx, y1 - 1], [xx - a, y1 - a - 1], [xx - a, y0 + a + 1]]); }
    for (var i = 0; i < str.length; i++) {
      var c = str[i];
      if (c === ':') { var r = t * 0.55; out += '<rect class="on" x="' + (x + r * 0.2) + '" y="' + (h * 0.3 - r) + '" width="' + (r * 2) + '" height="' + (r * 2) + '"/><rect class="on" x="' + (x + r * 0.2) + '" y="' + (h * 0.7 - r) + '" width="' + (r * 2) + '" height="' + (r * 2) + '"/>'; x += r * 2.6 + gap * 0.5; continue; }
      var s = SEGS[c] != null ? SEGS[c] : '';
      hz(a, s.indexOf('a') >= 0); hz(h / 2, s.indexOf('g') >= 0); hz(h - a, s.indexOf('d') >= 0);
      vt(a, a, h / 2, s.indexOf('f') >= 0); vt(w - a, a, h / 2, s.indexOf('b') >= 0);
      vt(a, h / 2, h - a, s.indexOf('e') >= 0); vt(w - a, h / 2, h - a, s.indexOf('c') >= 0);
      x += w + gap;
    }
    var W = Math.max(1, x - gap);
    return '<svg class="seg7" width="' + W.toFixed(0) + '" height="' + h + '" viewBox="0 0 ' + W.toFixed(1) + ' ' + h + '">' + out + '</svg>';
  }
  function seg(el, str, h) { // writes only when the text changes (the HUD calls this every frame)
    if (!el) return; str = String(str);
    if (el._seg === str + '|' + h) return;
    el._seg = str + '|' + h; el.innerHTML = str === '' ? '' : seg7(str, h);
  }

  // ---------- the CRT layer ----------
  var crt = null, cv = null, noiseT = 0, crtOn = false, invUp = false;
  function buildCrt() {
    crt = document.createElement('div'); crt.id = 'crt';
    crt.innerHTML = '<canvas width="320" height="180"></canvas><div class="scan"></div><div class="roll"></div><div class="vig"></div>';
    document.body.appendChild(crt); cv = crt.querySelector('canvas'); cv.style.opacity = C.noise;
    if (!C.roll) crt.classList.add('noRoll');
  }
  function drawNoise() {
    var g = cv.getContext('2d'), d = g.createImageData(cv.width, cv.height), p = d.data;
    for (var i = 0; i < p.length; i += 4) { var v = Math.random() * 255 | 0; p[i] = v; p[i + 1] = v * 0.8; p[i + 2] = v * 0.5; p[i + 3] = 255; }
    g.putImageData(d, 0, 0);
  }
  function shown(id) { var e = $(id); return e && !e.classList.contains('hidden'); }
  function menuUp() { return shown('menu') || shown('pause') || shown('dead') || shown('extracted') || shown('inv') || shown('hub'); } // hub: 2026-11-22 (Laurent), the CRT layer on every HUB tab (before, only STASH had it, through #inv)

  // ---------- minimal HUD ----------
  function setFullHud(on) { U.fullHud = !!on; $('hud').classList.toggle('minimal', !U.fullHud); if ($('dbgFullHud')) $('dbgFullHud').checked = U.fullHud; }

  // ---------- pause rows ----------
  var hlRow = null, lastPad = null, hudSt = { place: '', time: 0 };
  function rows() { return Array.prototype.slice.call(document.querySelectorAll('#pauseMain > button, #pauseMain > .sensRow')).filter(function (r) { return r.offsetParent !== null; }); }
  function setHl(r) {
    if (hlRow === r) return;
    if (hlRow) hlRow.classList.remove('hl');
    hlRow = r; if (hlRow) hlRow.classList.add('hl');
  }
  function rowOf(el) { while (el && el.parentNode && el.parentNode.id !== 'pauseMain') el = el.parentNode; return el && el.parentNode ? el : null; }
  function pauseKey(e) {
    if (!shown('pause') || !shown('pauseMain')) return;
    var list = rows(); if (!list.length) return;
    var i = list.indexOf(hlRow);
    if (e.key === 'ArrowUp' || e.key === 'ArrowDown') { setHl(list[(i < 0 ? 0 : i + (e.key === 'ArrowUp' ? list.length - 1 : 1)) % list.length]); e.preventDefault(); return; }
    if (!hlRow) return;
    if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
      var b = hlRow.querySelector(e.key === 'ArrowLeft' ? '.sensDown' : '.sensUp') || hlRow.querySelector('.optBtn');
      if (b) { b.click(); e.preventDefault(); }
    } else if (e.key === 'Enter') {
      var m = hlRow.tagName === 'BUTTON' ? hlRow : hlRow.querySelector('.optBtn');
      if (m) { m.click(); e.preventDefault(); }
    }
  }

  // ---------- death screen ----------
  var popT = [];
  function fitDead() {
    var st = document.querySelector('#dead .deadStage'); if (!st) return;
    var k = Math.min(window.innerWidth / 1280, window.innerHeight / 720);
    st.style.transform = 'translate(-50%, -50%) scale(' + k + ')';
  }
  function deadPlay() {
    popT.forEach(clearTimeout); popT = [];
    fitDead();
    var pops = Array.prototype.slice.call(document.querySelectorAll('#dead .warn'));
    var list = $('deadList');
    if (list) list.innerHTML = pops.map(function (p) { return '<div><span>' + p.querySelector('.wh').textContent + '</span><span>' + p.querySelector('.wb span').innerText.replace(/\s*\n\s*/g, ', ') + '</span></div>'; }).join('');
    var tm = $('dTime'); if (tm && /^[0-9:]+$/.test(tm.textContent)) tm.innerHTML = seg7(tm.textContent, 64); // UI revamp (R1021 B): time in ship in seven segments
    pops.forEach(function (p, i) {
      p.classList.remove('in');
      popT.push(setTimeout(function () { if (!shown('dead')) return; p.classList.add('in'); if (typeof Sfx !== 'undefined' && Sfx.uiClack) Sfx.uiClack(); }, (U.deadPopFirst + i * U.deadPopGap) * 1000));
    });
  }

  // ---------- each frame-ish (a light timer, so no game-loop hook is needed) ----------
  function tick() {
    var up = menuUp() && C.on;
    if (up !== crtOn) { crtOn = up; crt.classList.toggle('on', up); }
    var inv = shown('inv'); if (inv !== invUp) { invUp = inv; document.body.classList.toggle('invUp', inv); } // R737: the health bar over the inventory
    if (up && Date.now() - noiseT >= C.noiseMs) { noiseT = Date.now(); drawNoise(); }
    if (shown('pause')) {
      // the gamepad highlight (UI.padNav) moves the row highlight too
      var pf = document.querySelector('#pauseMain .padFocus');
      if (pf !== lastPad) { lastPad = pf; if (pf) setHl(rowOf(pf)); }
      // the range inputs' filled share (for the segmented gauge)
      Array.prototype.forEach.call(document.querySelectorAll('#pauseMain input[type=range]'), function (r) { var p = (r.value - r.min) / ((r.max - r.min) || 1) * 100; r.style.setProperty('--p', p.toFixed(1) + '%'); });
      if ($('pausePlace')) $('pausePlace').textContent = hudSt.place || '';
      seg($('pauseClock'), fmt(hudSt.time), 22);
    }
  }
  function fmt(s) { s = s || 0; var m = Math.floor(s / 60), r = Math.floor(s % 60); return (m < 10 ? '0' : '') + m + ':' + (r < 10 ? '0' : '') + r; }

  // UI palettes (2026-11-21, CONFIG.ui.palettes): the player's sets the :root defaults; each trader's is a rule used while
  // body[data-ui-pal] names it and the HUB shows (hub.js sets it on the TRADERS page)
  // 2026-11-23 (Laurent: "all three of these things, the inventory, the raid screen in the HUB, and the watch's face colour palette is
  // determined by the same customization setting"): the player's UI colour is one palette key (CONFIG.ui.palettes), kept in the save
  // as wardrobe.uiColour (an old save's wardrobe.watchColour counts), else CONFIG.ui.colour ('player' = the base Amber). It colours
  // the inventory and every player screen (:root below), the watch face (watch.js facePalette) and the HUB's Raid screen
  // (hub-walk.js raidScreen). Traders' own pages keep their palettes. setColour(k) is the one call a picker will use.
  // R1390 (Laurent 2026-11-23, "yes"): a trader's colour is only offered, and only used, once that trader is unlocked in the save
  function open(sv, k) { return k === 'player' || !sv || typeof HubRules === 'undefined' || !HubRules.isOpen || !sv.unlocked || HubRules.isOpen(sv, k); }
  function colourKey() {
    var P = U.palettes || {}, sv = typeof Save !== 'undefined' && Save.current && Save.current(), w = sv && sv.wardrobe;
    var k = w && (w.uiColour || w.watchColour);
    if (k && P[k] && open(sv, k)) return k;
    return P[U.colour] && open(sv, U.colour) ? U.colour : 'player';
  }
  function colourOpen(k) { return !!(U.palettes || {})[k] && open(typeof Save !== 'undefined' && Save.current && Save.current(), k); }
  function colour() { return (U.palettes || {})[colourKey()]; }
  function setColour(k) {
    var sv = typeof Save !== 'undefined' && Save.current && Save.current(); if (!sv || (k && !colourOpen(k))) return false;
    sv.wardrobe = sv.wardrobe || {}; sv.wardrobe.uiColour = k || null; delete sv.wardrobe.watchColour;
    if (Save.write) Save.write();
    applyColour(); return true;
  }
  var listeners = [];
  function onColour(fn) { listeners.push(fn); }
  function applyColour() {
    palettes();
    if (window.Watch && Watch.redraw) Watch.redraw();
    listeners.forEach(function (fn) { try { fn(colour(), colourKey()); } catch (e) { console.error(e); } });
  }
  function palettes() {
    var P = U.palettes; if (!P) return;
    var rgb = function (h) { return [1, 3, 5].map(function (i) { return parseInt(h.substr(i, 2), 16); }); };
    var vars = function (p) { var m = rgb(p.main), f = function (k, a) { return 'rgba(' + m.map(function (c) { return Math.round(c * k); }).join(',') + ',' + a + ')'; };
      return '--uiR:' + m.join(',') + ';--uiHiR:' + rgb(p.third).join(',') + ';--uiAccR:' + rgb(p.second).join(',') + ';--red:' + p.warn + ';' +
        '--kFill:linear-gradient(' + f(0.1, 0.94) + ',' + f(0.04, 0.96) + ');--panel:' + f(0.06, 0.9) + ';'; };
    var mine = colourKey(), pm = P[mine]; // the player's UI colour (colourKey); the base Amber keeps the stylesheet's own panels and red
    var css = !pm ? '' : mine === 'player' ? ':root{--uiR:' + rgb(pm.main).join(',') + ';--uiHiR:' + rgb(pm.third).join(',') + ';--uiAccR:' + rgb(pm.second).join(',') + '}\n' : ':root{' + vars(pm) + '}\n';
    Object.keys(P).forEach(function (id) { if (id !== 'player') css += 'html body[data-ui-pal="' + id + '"]:has(#hub:not(.hidden)){' + vars(P[id]) + '}\n'; });
    var el = document.getElementById('uiPalettes') || document.head.appendChild(document.createElement('style')); el.id = 'uiPalettes'; el.textContent = css;
  }
  // Experimental palettes (2026-11-21, Laurent): CONFIG.ui.palettesTry swapped in for those traders while on; the approved
  // values are kept in U._approved and put back when off. Everything that reads CONFIG.ui.palettes (the watch too) follows.
  // name: a key of CONFIG.ui.palettesTry (each set names its trader); '' / false = every trader back on the approved palette
  function tryPalettes(name) {
    if (!U.palettesTry || !U.palettes) return;
    U._approved = U._approved || JSON.parse(JSON.stringify(U.palettes));
    Object.keys(U._approved).forEach(function (k) { U.palettes[k] = U._approved[k]; });
    var set = name && U.palettesTry[name];
    if (set) U.palettes[set.trader] = set;
    U.tryPalettes = set ? name : '';
    palettes();
    if (window.Watch && Watch.redraw) Watch.redraw();
    var n = document.getElementById('dbgPalTryNow'); if (n) n.textContent = set ? 'now ' + name : 'now off (approved)';
  }
  function init() {
    var R = document.documentElement.style, k = C.hudScale;
    R.setProperty('--scan', C.scan); R.setProperty('--scanHud', (C.scan * k).toFixed(3));
    R.setProperty('--glowHud', '0 0 ' + (4 * k + 1).toFixed(1) + 'px rgba(240,180,60,' + (0.65 * k).toFixed(2) + '), 0 0 ' + (12 * k).toFixed(1) + 'px rgba(240,180,60,' + (0.28 * k).toFixed(2) + ')');
    document.body.classList.toggle('crtFlicker', !!(C.on && C.flicker));
    palettes();
    if (U.tryPalettes) tryPalettes(U.tryPalettes);
    var tb = document.getElementById('dbgPalTryBtns');
    if (tb && U.palettesTry) {
      tb.innerHTML = Object.keys(U.palettesTry).map(function (k) { return '<button data-try="' + k + '">' + k + '</button>'; }).join('') + '<button data-try="">Off</button>';
      Array.prototype.forEach.call(tb.querySelectorAll('button'), function (b) { b.onclick = function () { tryPalettes(b.getAttribute('data-try')); }; });
    }
    buildCrt();
    setFullHud(U.fullHud);
    if ($('dbgFullHud')) $('dbgFullHud').onchange = function () { setFullHud(this.checked); };
    var ver = CONFIG.build && CONFIG.build.demo ? CONFIG.build.demoVersion : CONFIG.version; // 2026-11-26: the demo's own line everywhere
    if ($('pauseVersion')) $('pauseVersion').textContent = ver;
    if ($('deadVer')) $('deadVer').textContent = ver;
    rows().forEach(function (r) { r.addEventListener('mouseenter', function () { setHl(r); }); });
    document.addEventListener('keydown', pauseKey);
    window.addEventListener('resize', fitDead);
    setInterval(tick, 30);
  }
  function onShow(screen) { // UI.show calls this
    if (screen === 'pause') { setHl(rows()[0] || null); lastPad = null; }
    if (screen === 'dead') deadPlay();
    if (screen === 'extracted') { var tb = $('exTimeBig'), tx = $('exTime'); if (tb && tx) tb.innerHTML = /^[0-9:]+$/.test(tx.textContent) ? seg7(tx.textContent, 64) : tx.textContent; } // R1025
  }
  function hud(st) { hudSt.place = st.place; hudSt.time = st.time; }

  return { colourKey: colourKey, colourOpen: colourOpen, colour: colour, setColour: setColour, onColour: onColour, applyColour: applyColour, init: init, seg7: seg7, seg: seg, onShow: onShow, hud: hud, setFullHud: setFullHud, deadPlay: deadPlay, tryPalettes: tryPalettes, fullHud: function () { return U.fullHud; } };
})();
