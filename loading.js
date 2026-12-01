// The raid loading screen (2026-11-22, Laurent: "a loading screen based off of the space map ... keep the cyber brutalism UI").
// START RAID on the space map takes a picture of the zoomed-in map (the station hologram), shows this screen over the HUB, then the
// page reloads into the raid map. The new page shows the same screen at once (this file runs first in <body>) and Loading.done()
// (game.js, after the raid starts) fills the bar, says READY and fades it out.
// The page's own loading blocks scripts, so everything that moves here is a CSS animation (runs while the page is busy), and the bar is
// timed from how long the last load took. Settings: CONFIG.hub.loading. Debug: Loading.show({ name: 'The RIG', file: 'test-map' }).
var Loading = (function () {
  var KEY = 'dto.loading', MS = 'dto.loadMs', el = null, t0 = 0, info = null, gone = 0, wasHidden = false; // MS: { map file: ms } of the last good load
  var D = { estMs: 6000, fadeIn: 0.35, readyHold: 0.45, fadeOut: 0.6, maxWait: 40, shotQuality: 0.82, turnTime: 12, boot: true, saveMinMs: 900 };
  // 2026-11-23 (Laurent): the same screen for the game's first load in the browser (boot), a save picked on the main menu (save) and the
  // ship loading from the HUB menu's SHIP button or after a raid (ship). The words on each are placeholders to change.
  var KINDS = {
    raid: { top: 'RAID TRANSIT', kicker: 'DESTINATION', hint: 'PLEASE STAND BY', steps: function (o) { return ['CODE', 'MAP FILE ' + up(o.file), 'GEOMETRY', 'DOORS AND POWER', 'LOOT AND SPAWNS', 'AUDIO']; } },
    boot: { top: 'SYSTEM START', kicker: 'STARTING', hint: 'PLEASE STAND BY', title: 'DESPITE THE ODDS', logo: 'logo/dto-logo-worn3-crop.png', steps: function (o) { return ['CODE', 'MODELS', 'SOUNDS', 'MAP FILE ' + up(o.map), 'SAVES', 'MENU']; } },
    save: { top: 'SAVE LINK', kicker: 'LOADING SAVE', hint: 'PLEASE STAND BY', steps: function (o) { return ['SAVE FILE', 'CHARACTER', 'STASH', 'TRADERS', o.to || 'HUB']; } },
    ship: { top: 'RETURN TRANSIT', kicker: 'DESTINATION', hint: 'PLEASE STAND BY', title: 'SHIP', steps: function (o) { return ['CODE', 'MAP FILE ' + up(o.file), 'GEOMETRY', 'TRADERS', 'YOUR QUARTERS', 'AUDIO']; } }
  };
  function up(s) { return String(s || '').toUpperCase(); }
  function cfg() { var c = typeof CONFIG !== 'undefined' && CONFIG.hub && CONFIG.hub.loading; var o = {}; for (var k in D) o[k] = c && c[k] != null ? c[k] : D[k]; return o; }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function times() { try { var t = JSON.parse(localStorage.getItem(MS) || '{}'); return t && typeof t === 'object' ? t : {}; } catch (e) { return {}; } }
  function lastMs(file) { var v = +times()[file || '?']; return v > 500 && v < 60000 ? v : 0; }
  if (typeof document !== 'undefined') document.addEventListener('visibilitychange', function () { if (document.hidden) wasHidden = true; });

  // the radar ring on the right: rings, ticks, a turning sweep (SVG, turned by CSS)
  function radar() {
    var t = '', i, a, r0, r1;
    for (i = 0; i < 72; i++) { a = i / 72 * Math.PI * 2; r0 = i % 6 ? 92 : 86; r1 = 96; t += '<line x1="' + (100 + Math.cos(a) * r0).toFixed(1) + '" y1="' + (100 + Math.sin(a) * r0).toFixed(1) + '" x2="' + (100 + Math.cos(a) * r1).toFixed(1) + '" y2="' + (100 + Math.sin(a) * r1).toFixed(1) + '"/>'; }
    return '<svg class="ldRadar" viewBox="0 0 200 200" aria-hidden="true">' +
      '<defs><linearGradient id="ldSw" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="rgb(var(--uiR))" stop-opacity="0"/><stop offset="1" stop-color="rgb(var(--uiR))" stop-opacity="0.35"/></linearGradient></defs>' +
      '<g class="ldTicks">' + t + '</g>' +
      '<circle cx="100" cy="100" r="80" class="ldR1"/><circle cx="100" cy="100" r="58" class="ldR2"/><circle cx="100" cy="100" r="34" class="ldR2"/>' +
      '<line x1="4" y1="100" x2="196" y2="100" class="ldR2"/><line x1="100" y1="4" x2="100" y2="196" class="ldR2"/>' +
      '<g class="ldSweep"><path d="M100 100 L180 100 A80 80 0 0 0 156.6 43.4 Z" fill="url(#ldSw)"/><line x1="100" y1="100" x2="180" y2="100" class="ldEdge"/></g>' +
      '<g class="ldSpin"><circle cx="100" cy="100" r="68" class="ldDash"/></g>' +
      '<rect x="94" y="94" width="12" height="12" class="ldCore" transform="rotate(45 100 100)"/></svg>';
  }
  // the station model turning (SpaceMap.turntable's grid of angles): Y steps down the rows, X steps along a row, both CSS transforms
  function model(m) {
    var T = cfg().turnTime;
    return '<div class="ldModel" aria-hidden="true" style="--ldRows:' + m.rows + ';--ldCols:' + m.cols + ';--ldTurn:' + T + 's;--ldRow:' + (T / m.rows).toFixed(3) + 's">' +
      '<div class="ldModelY"><div class="ldModelX" style="background-image:url(' + m.url + ')"></div></div><div class="ldModelScan"></div></div>';
  }
  function build(o, est) {
    var C = cfg(), s = est / 1000, K = KINDS[o.kind] || KINDS.raid, name = (o.name || K.title || o.file || 'RAID').toUpperCase();
    var steps = K.steps(o);
    var log = steps.map(function (st, i) {
      return '<div class="ldLine" style="animation-delay:calc(' + (s * i / steps.length).toFixed(2) + 's + var(--ldSkip, 0s))"><span class="ldOk">[ OK ]</span> ' + esc(st) + '</div>';
    }).join('');
    var d = document.createElement('div'); d.id = 'loadScreen'; d.className = 'ld-' + (o.kind || 'raid'); d.setAttribute('role', 'status'); d.setAttribute('aria-label', 'Loading ' + name);
    if (o.hx != null) { d.style.setProperty('--ldHx', (Math.max(0.15, Math.min(0.6, o.hx)) * 100).toFixed(1) + '%'); d.style.setProperty('--ldHy', (Math.max(0.25, Math.min(0.75, o.hy)) * 100).toFixed(1) + '%'); } // the ring round the hologram
    d.style.setProperty('--ldEst', s.toFixed(2) + 's'); d.style.setProperty('--ldIn', C.fadeIn + 's');
    d.innerHTML =
      (o.shot ? '<div class="ldShot" style="background-image:url(' + o.shot + ')"></div>' : '<div class="ldShot ldNoShot"></div>') +
      '<div class="ldVeil"></div><div class="crossGrid"></div><div class="ldScan"></div>' +
      '<i class="ldCorner tl"></i><i class="ldCorner tr"></i><i class="ldCorner bl"></i><i class="ldCorner br"></i>' +
      '<div class="ldTop"><span>' + K.top + '</span><span class="ldTopMid">//////////</span><span>LINK ' + esc(up(o.kind === 'save' ? 'save' : o.file || o.map || 'map')) + '</span></div>' +
      (o.model && o.model.url ? model(o.model) : radar()) +
      '<div class="ldMain">' +
        '<div class="ldKicker">' + K.kicker + '</div>' +
        (K.logo && !o.name ? '<div class="ldTitle ldLogo"><img src="' + K.logo + '" alt="' + esc(name) + '"></div>' : '<div class="ldTitle">' + esc(name) + '</div>') + // 2026-12-01 (Laurent): the logo on the boot screen (worn)
        '<div class="ldWord"><span class="ldTxt">LOADING</span><span class="ldDots"><b>.</b><b>.</b><b>.</b></span><span class="ldCursor"></span></div>' +
        '<div class="ldBar"><div class="ldFill"></div><div class="ldSegs"></div></div>' +
        '<div class="ldBarRow"><span class="ldState">RECEIVING</span><span class="ldReady">READY</span></div>' +
        '<div class="ldLog">' + log + '</div>' +
      '</div>' +
      '<div class="ldHints"><span>' + K.hint + '</span><span>' + esc(name) + '</span></div>';
    return d;
  }
  // show the screen now. o: { name, file, shot (data URL), model ({ url, cols, rows }), est (ms) }
  function show(o) {
    o = o || {}; info = o; gone = 0; wasHidden = !!document.hidden;
    if (el) el.remove();
    el = build(o, o.est || lastMs(o.file) || cfg().estMs);
    (document.body || document.documentElement).appendChild(el);
    void el.offsetWidth; el.classList.add('on');
    t0 = Date.now();
    var w = cfg().maxWait, mine = el; setTimeout(function () { if (el === mine && !gone) done(); }, w * 1000); // never stuck on screen (2026-11-23: only this screen; an old timer took down the next one)
    return el;
  }
  // before the page leaves for the raid map: remember what to show on the new page
  function arm(o) {
    o = o || {}; o.est = lastMs(o.file) || cfg().estMs; o.armed = Date.now();
    try { sessionStorage.setItem(KEY, JSON.stringify(o)); }
    catch (e) { try { delete o.shot; sessionStorage.setItem(KEY, JSON.stringify(o)); } catch (e2) { try { delete o.model; sessionStorage.setItem(KEY, JSON.stringify(o)); } catch (e3) {} } } // too big: no picture, then no model
    return o;
  }
  // first thing on every page: if a raid was armed, the screen is up before anything else loads
  function boot() {
    // 2026-11-26: a new save's intro (intro.js) carries on across this reload: black over everything at once, before the loading screen
    // shows; intro.js (later in the loader list) takes this element over and puts the welcome line on it
    try { if (sessionStorage.getItem('dto.intro')) { var ib = document.createElement('div'); ib.id = 'introBlack'; ib.style.cssText = 'position:fixed;inset:0;z-index:9600;background:#000'; (document.body || document.documentElement).appendChild(ib); } } catch (e) {}
    var raw = null; try { raw = sessionStorage.getItem(KEY); sessionStorage.removeItem(KEY); } catch (e) {}
    var o = null; try { o = raw && JSON.parse(raw); } catch (e) {}
    if (!o || Date.now() - (o.armed || 0) > 60000) { bootScreen(); return; } // nothing armed (or an old one, a tab put back days later): the boot screen
    show(o); wasHidden = !!document.hidden; el.classList.add('instant'); t0 = o.armed || t0; // the bar keeps going from where the old page left it
    el.style.setProperty('--ldSkip', '-' + ((Date.now() - t0) / 1000).toFixed(2) + 's');
  }
  // 2026-11-23: the game opened in the browser (or refreshed): the boot screen, up at once (no fade in), the bar timed per map
  function bootScreen() {
    if (!cfg().boot || typeof document === 'undefined') return;
    var q = /[?&]map=([\w.-]+)/.exec(location.search || ''), m = q ? q[1] : 'default';
    show({ kind: 'boot', file: 'boot:' + m, map: m }); el.classList.add('instant');
  }
  // the raid is up: bar to the end, READY, fade out. Remembers how long it took for the next bar.
  function done() {
    try { sessionStorage.removeItem(KEY); } catch (e) {} // the same-map raid (no reload) leaves nothing armed
    if (!el || gone) return;
    var wait = info && info.minMs ? info.minMs - (Date.now() - t0) : 0; // 2026-11-23: a screen with nothing to wait for (a save picked, no reload) stays this long
    if (wait > 0) { var me0 = el; setTimeout(function () { if (el === me0) done(); }, wait); return; }
    gone = 1;
    var C = cfg(), ms = Date.now() - t0, me = el;
    if (ms > 500 && ms < 60000 && !wasHidden && !document.hidden && info && info.file && !info.minMs) try { var tt = times(); tt[info.file] = ms; localStorage.setItem(MS, JSON.stringify(tt)); } catch (e) {} // a load in a hidden tab is slow for no reason: not kept
    var fin = 0, finish = function () { if (fin) return; fin = 1; // 2026-11-23: also by timer, so a tab with frames paused (hidden) still clears it
      me.classList.add('done');
      setTimeout(function () { me.style.transitionDuration = C.fadeOut + 's'; me.classList.remove('on'); me.classList.add('out'); setTimeout(function () { me.remove(); if (el === me) el = null; }, C.fadeOut * 1000 + 50); }, C.readyHold * 1000);
    };
    requestAnimationFrame(function () { requestAnimationFrame(finish); }); setTimeout(finish, 400); // the raid's first frame is drawn under it
  }
  function shown() { return !!(el && !gone); }
  return { show: show, arm: arm, boot: boot, done: done, shown: shown, info: function () { return info; } };
})();
Loading.boot();
