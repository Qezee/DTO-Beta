// BigScreen (2026-11-30, Laurent: "a tool called BigScreen where I can launch The Circle matches with up to date rules and settings
// and spectate the bots playing"). The launcher is tools/bigscreen.html; it opens the game page with ?bigscreen=<settings>. The match
// is the real one (rules/circle.js, circle-bot.js, pirates.js, CONFIG.circle), started with o.spectate: no seat for you, bots in every
// seat. This file is only the watching camera and the overlay; game.js asks it where the camera is (cam) and where the bodiless you
// stands (anchor), and how many match steps to run a frame (speed). Numbers: CONFIG.circle.bigScreen [CLAUDE].
//
// BigScreen.init(h)  h = { start(o), camera(), los(ax, ay, az, bx, by, bz), match(), playing() }. Does nothing without ?bigscreen.
// BigScreen.begin(m) a watched match started.   BigScreen.leave()  it ended (back to the launcher: circle.js leave, st.back).
// BigScreen.cam()    { x, y, z, yaw, pitch } this frame.   anchor()  { x, z, y, yaw } for the bodiless you.   speed()  1, 2 or 4.
//
// Keys: V camera (FOLLOW, EYES, FREE), [ and ] the previous / next bot, 1 to 9 a bot, P the auto camera, - and = the speed,
// B brighter view, H hide the panels, Tab the scoreboard (circle.js). FREE: W A S D move, Q / E down / up, Shift faster, drag the mouse to look.
var BigScreen = (function () {
  function $(id) { return document.getElementById(id); }
  var h = null, set = null, on = false, m = null;
  var mode = 'follow', targetId = null, auto = true, spd = 1, hideUi = false, bright = false;
  var cur = null, look = null, snap = true, lastT = 0, holdT = 0, deadT = 0, feedSeen = 0, camOut = null;
  var fly = { x: 0, y: 1.7, z: 0, yaw: 0, pitch: 0 }, keys = {}, drag = false;
  var tagT = 0, listT = 0, hidden = null; // hidden: the watched bot's body while looking through its eyes
  var MODES = ['follow', 'eyes', 'free'], MODE_NAME = { follow: 'FOLLOW', eyes: 'EYES', free: 'FREE' };

  function B() { return (CONFIG.circle && CONFIG.circle.bigScreen) || {}; }
  function esc(t) { return String(t == null ? '' : t).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function param() {
    var q = /[?&]bigscreen=([^&#]*)/.exec(location.search || ''); if (!q) return null;
    try { return JSON.parse(decodeURIComponent(q[1]) || '{}') || {}; } catch (e) { return {}; }
  }
  function launcherUrl() { try { return new URL('tools/bigscreen.html', location.href).href; } catch (e) { return 'tools/bigscreen.html'; } }
  function bots() { return typeof Pirates !== 'undefined' && Pirates.circleBots ? Pirates.circleBots() : []; }
  function botOf(id) { var l = bots(); for (var i = 0; i < l.length; i++) if (l[i].cb && l[i].cb.id === id && l[i].hp > 0) return l[i]; return null; }
  function bodyOf(id) { var l = bots(); for (var i = 0; i < l.length; i++) if (l[i].cb && l[i].cb.id === id) return l[i]; return null; }
  function seats() { return m ? m.players.filter(function (p) { return p.bot; }) : []; }
  function clsName(id) { var c = (CONFIG.circle.classes || []).filter(function (k) { return k.id === id; })[0]; return c ? c.name : ''; }
  function teamCol(t) { return t && CONFIG.circle.teams[t] ? CONFIG.circle.teams[t].colour : '#e8e2d0'; }
  // What a bot is doing, as its brain says it ('fight p6', 'chase p4'), with the other bot's name for its Pirate id
  function whyText(b) {
    var w = b && b.cb && b.cb.why ? String(b.cb.why) : ''; if (!w) return '';
    return w.replace(/\bp(\d+)\b/g, function (all, n) { var q = bots().filter(function (x) { return String(x.id) === n; })[0]; return q && q.cb ? q.cb.name : all; }).toUpperCase();
  }
  function setBright(v) {
    bright = !!v; var c = document.querySelector('canvas'); if (!c) return;
    var base = (typeof Settings !== 'undefined' && Settings.get && Settings.get('brightness')) || 1, k = bright ? base * ((B().bright) || 1.8) : base;
    c.style.filter = Math.abs(k - 1) < 0.005 ? '' : 'brightness(' + k + ')';
  }
  function eyeH() { return (CONFIG.pirates && CONFIG.pirates.eyeHeight) || 1.6; }
  function lerpA(a, b, k) { var d = Math.atan2(Math.sin(b - a), Math.cos(b - a)); return a + d * k; }

  // ---- the overlay ----
  function build() {
    var css = document.createElement('style');
    css.textContent = [
      'body.bigscreen #hud, body.bigscreen #crosshair { display: none !important; }',
      '#bsStart { position: fixed; inset: 0; z-index: 40; display: flex; align-items: center; justify-content: center; background: rgba(5,7,8,0.82); cursor: pointer; }',
      '#bsStart .card { text-align: center; padding: 26px 40px; border: 1px solid var(--amber-dim, #6b5a2e); background: rgba(8,10,12,0.9); color: #e8e2d0; letter-spacing: 0.1em; }',
      '#bsStart h1 { color: var(--amber, #f0b030); margin: 0 0 6px; letter-spacing: 0.25em; } #bsStart .s { opacity: 0.75; font-size: 13px; line-height: 1.6; }',
      '#bsStart .go { display: inline-block; margin-top: 16px; padding: 8px 22px; border: 1px solid var(--amber, #f0b030); color: var(--amber, #f0b030); }',
      '#bsList { position: fixed; left: 12px; top: 52px; z-index: 6; min-width: 250px; background: rgba(8,10,12,0.72); border: 1px solid rgba(240,176,48,0.25); color: #e8e2d0; font-size: 12px; letter-spacing: 0.04em; }',
      '#bsList .r { display: grid; grid-template-columns: 16px 1fr auto; gap: 2px 8px; padding: 4px 8px; cursor: pointer; border-left: 3px solid transparent; }',
      '#bsList .r:hover { background: rgba(240,176,48,0.08); } #bsList .r.cur { border-left-color: var(--amber, #f0b030); background: rgba(240,176,48,0.14); }',
      '#bsList .r.dead { opacity: 0.5; } #bsList .k { opacity: 0.55; } #bsList .n { font-weight: 700; } #bsList .kd { text-align: right; }',
      '#bsList .d { grid-column: 2 / 4; opacity: 0.6; font-size: 11px; }',
      '#bsBar { position: fixed; left: 50%; bottom: 12px; transform: translateX(-50%); z-index: 6; display: flex; gap: 14px; align-items: center; background: rgba(8,10,12,0.78); border: 1px solid rgba(240,176,48,0.25); padding: 6px 12px; color: #e8e2d0; font-size: 12px; letter-spacing: 0.06em; white-space: nowrap; }',
      '#bsBar .g { display: flex; gap: 4px; align-items: center; } #bsBar .g > span { opacity: 0.55; margin-right: 4px; }',
      '#bsBar button { font: inherit; font-size: 11px; background: transparent; color: var(--amber, #f0b030); border: 1px solid rgba(240,176,48,0.35); padding: 3px 8px; cursor: pointer; letter-spacing: 0.06em; }',
      '#bsBar button.on { background: var(--amber, #f0b030); color: #111; }',
      '#bsWho { position: fixed; left: 50%; bottom: 62px; transform: translateX(-50%); z-index: 6; color: #e8e2d0; font-size: 15px; letter-spacing: 0.12em; text-shadow: 0 1px 3px #000; pointer-events: none; white-space: nowrap; }',
      '#bsWho b { color: var(--amber, #f0b030); } #bsWho .w { opacity: 0.7; font-size: 12px; margin-left: 10px; }',
      '#bsList .keys { padding: 6px 8px; border-top: 1px solid rgba(240,176,48,0.2); font-size: 10px; opacity: 0.55; line-height: 1.6; }',
      '#bsTags { position: fixed; inset: 0; z-index: 5; pointer-events: none; overflow: hidden; }',
      '#bsTags div { position: absolute; transform: translate(-50%, -100%); font-size: 11px; letter-spacing: 0.06em; padding: 1px 5px; background: rgba(8,10,12,0.55); white-space: nowrap; }',
      'body.bsHide #bsList, body.bsHide #bsBar, body.bsHide #bsTags { display: none; }'
    ].join('\n');
    document.head.appendChild(css);
    function el(id, html) { var e = document.createElement('div'); e.id = id; if (html) e.innerHTML = html; e.style.display = 'none'; document.body.appendChild(e); return e; }
    el('bsList'); el('bsWho'); el('bsTags');
    var bar = el('bsBar');
    bar.addEventListener('click', function (e) {
      var b = e.target.closest('button'); if (!b) return;
      if (b.dataset.cam) setMode(b.dataset.cam);
      else if (b.dataset.spd) spd = +b.dataset.spd;
      else if (b.dataset.auto) auto = !auto;
      else if (b.dataset.bright) setBright(!bright);
      else if (b.dataset.prev) step(-1);
      else if (b.dataset.next) step(1);
      renderBar(); b.blur();
    });
    $('bsList').addEventListener('click', function (e) { var r = e.target.closest('[data-id]'); if (!r) return; pick(r.dataset.id, true); });
    window.addEventListener('keydown', onKey, true);
    window.addEventListener('keyup', function (e) { keys[e.code] = false; }, true);
    window.addEventListener('blur', function () { keys = {}; drag = false; });
    window.addEventListener('mousedown', function (e) { if (on && mode === 'free' && e.target.tagName === 'CANVAS') drag = true; });
    window.addEventListener('mouseup', function () { drag = false; });
    window.addEventListener('mousemove', function (e) {
      if (!on || mode !== 'free' || !drag) return;
      var L = (B().free || {}).look || 0.004;
      fly.yaw -= e.movementX * L; fly.pitch = Math.max(-1.45, Math.min(1.45, fly.pitch - e.movementY * L));
    });
  }
  function show(id, yes) { var e = $(id); if (e) e.style.display = yes ? '' : 'none'; }
  function renderBar() {
    var S = B().speeds || [1, 2, 4];
    $('bsBar').innerHTML =
      '<div class="g"><span>CAMERA</span>' + MODES.map(function (k) { return '<button data-cam="' + k + '"' + (mode === k ? ' class="on"' : '') + '>' + MODE_NAME[k] + '</button>'; }).join('') + '</div>' +
      '<div class="g"><span>BOT</span><button data-prev="1">[</button><button data-next="1">]</button><button data-auto="1"' + (auto ? ' class="on"' : '') + '>AUTO</button></div>' +
      '<div class="g"><span>SPEED</span>' + S.map(function (v) { return '<button data-spd="' + v + '"' + (spd === v ? ' class="on"' : '') + '>' + v + 'x</button>'; }).join('') + '</div>' +
      '<div class="g"><button data-bright="1"' + (bright ? ' class="on"' : '') + '>BRIGHT</button></div>';
  }
  function renderList() {
    if (!m) return;
    var rows = seats().slice().sort(function (a, b) { return (a.team || '') < (b.team || '') ? -1 : (a.team || '') > (b.team || '') ? 1 : b.kills - a.kills || a.deaths - b.deaths; });
    var html = rows.map(function (p) {
      var i = seats().indexOf(p) + 1, body = botOf(p.id), why = !p.alive ? 'DEAD, BACK IN ' + Math.ceil(p.respawnT) : whyText(body);
      return '<div class="r' + (p.id === targetId ? ' cur' : '') + (p.alive ? '' : ' dead') + '" data-id="' + esc(p.id) + '"><span class="k">' + (i <= 9 ? i : '') + '</span>' +
        '<span><span class="n" style="color:' + teamCol(p.team) + '">' + esc(p.name) + '</span> <span class="k">' + esc(clsName(p.cls)) + '</span></span>' +
        '<span class="kd">' + p.kills + ' / ' + p.deaths + '</span><span class="d">' + esc(why) + '</span></div>';
    }).join('');
    $('bsList').innerHTML = '<div class="r" style="cursor:default"><span></span><span class="k">PLAYER  CLASS</span><span class="k kd">K / D</span></div>' + html +
      '<div class="keys">V camera &nbsp; [ ] bot &nbsp; 1-9 pick &nbsp; P auto<br>- = speed &nbsp; B bright &nbsp; H hide &nbsp; Tab scores<br>FREE: W A S D, Q E down / up, Shift fast, drag to look</div>';
    var s = m.players.filter(function (q) { return q.id === targetId; })[0], b = botOf(targetId);
    $('bsWho').innerHTML = s ? (MODE_NAME[mode] + ' <b style="color:' + teamCol(s.team) + '">' + esc(s.name) + '</b> ' + esc(clsName(s.cls)) +
      (whyText(b) ? '<span class="w">' + esc(whyText(b)) + '</span>' : !s.alive ? '<span class="w">DEAD</span>' : '')) + (auto ? '<span class="w">AUTO</span>' : '') : 'FREE CAMERA';
    if (mode === 'free') $('bsWho').innerHTML = 'FREE CAMERA' + (spd > 1 ? '<span class="w">' + spd + 'x</span>' : '');
  }

  // ---- who is watched ----
  function pick(id, byHand) {
    if (id === targetId) return;
    targetId = id; snap = true; holdT = 0; deadT = 0;
    if (byHand) { auto = false; if (mode === 'free') mode = 'follow'; renderBar(); }
    renderList();
  }
  function step(d) {
    var l = seats(); if (!l.length) return;
    var i = l.map(function (p) { return p.id; }).indexOf(targetId), n = l.length;
    for (var k = 1; k <= n; k++) { var q = l[((i + d * k) % n + n) % n]; if (q.alive) { pick(q.id, true); return; } }
  }
  function setMode(k) {
    if (MODES.indexOf(k) < 0) return;
    if (k === 'free' && cur) { fly.x = cur.x; fly.y = cur.y; fly.z = cur.z; fly.yaw = cur.yaw; fly.pitch = cur.pitch; } // the free camera starts where the view was
    mode = k; snap = true; renderBar(); renderList();
  }
  function fighting(id) { var b = botOf(id); return !!(b && b.mode === 'alerted' && b.target); }
  function director(dt) {
    var A = B().auto || {}, l = seats();
    holdT += dt;
    // the watched bot died: stay on the body a moment, then its killer (or anyone alive)
    var s = l.filter(function (p) { return p.id === targetId; })[0];
    if (!s || !s.alive) {
      deadT += dt; if (deadT < 1.5 && s) return;
      var line = m.feed.slice().reverse().filter(function (f) { return f.victim === targetId; })[0], k = line && line.killer && botOf(line.killer) ? line.killer : null;
      var next = k || (l.filter(function (p) { return p.alive; }).sort(function (a, b) { return b.kills - a.kills; })[0] || {}).id;
      if (next) { var keep = auto; pick(next, false); auto = keep; }
      return;
    }
    if (!auto || holdT < (A.hold || 6)) return;
    // a kill just happened: its killer, else a bot in a fight when yours is not
    if (m.feed.length > feedSeen) {
      var last = m.feed[m.feed.length - 1]; feedSeen = m.feed.length;
      if (last.killer && last.killer !== targetId && botOf(last.killer)) { pick(last.killer, false); holdT = (A.hold || 6) - (A.killerHold || 4); return; }
    }
    if (fighting(targetId)) return;
    var f = l.filter(function (p) { return p.alive && p.id !== targetId && fighting(p.id); });
    if (f.length) pick(f[Math.floor(Math.random() * f.length)].id, false);
  }

  // ---- the camera ----
  function compute(dt) {
    var F = B().follow || {}, E = B().eyes || {}, cam = h.camera();
    if (mode === 'free') {
      var V = B().free || {}, sp = (V.speed || 6) * (keys.ShiftLeft || keys.ShiftRight ? (V.fast || 3) : 1) * dt;
      var fx = -Math.sin(fly.yaw) * Math.cos(fly.pitch), fy = Math.sin(fly.pitch), fz = -Math.cos(fly.yaw) * Math.cos(fly.pitch), rx = Math.cos(fly.yaw), rz = -Math.sin(fly.yaw);
      var mf = (keys.KeyW || keys.ArrowUp ? 1 : 0) - (keys.KeyS || keys.ArrowDown ? 1 : 0), mr = (keys.KeyD || keys.ArrowRight ? 1 : 0) - (keys.KeyA || keys.ArrowLeft ? 1 : 0), mu = (keys.KeyE ? 1 : 0) - (keys.KeyQ ? 1 : 0);
      fly.x += (fx * mf + rx * mr) * sp; fly.y += (fy * mf + mu) * sp; fly.z += (fz * mf + rz * mr) * sp;
      cur = { x: fly.x, y: fly.y, z: fly.z, yaw: fly.yaw, pitch: fly.pitch };
      return cur;
    }
    var p = botOf(targetId) || bodyOf(targetId);
    if (!p) return cur || { x: fly.x, y: fly.y, z: fly.z, yaw: fly.yaw, pitch: fly.pitch };
    var hy = (p.y || 0) + eyeH(), fwx = Math.sin(p.yaw || 0), fwz = Math.cos(p.yaw || 0), want, at, k;
    if (mode === 'eyes') {
      var tgt = p.target && p.hp > 0 ? aimPoint(p) : null;
      want = { x: p.x + fwx * (E.forward || 0.3), y: hy, z: p.z + fwz * (E.forward || 0.3) };
      at = tgt || { x: want.x + fwx * 5, y: hy - 0.15, z: want.z + fwz * 5 };
      k = snap ? 1 : 1 - Math.exp(-(E.smooth || 14) * dt);
    } else {
      var back = F.back || 3.2, side = F.side || 0.45, up = F.up || 0.75, minB = F.minBack || 0.6, rx2 = -fwz, rz2 = fwx;
      var d = back;
      for (; d > minB; d -= 0.25) { var s2 = d / back, tx = p.x - fwx * d + rx2 * side * s2, ty = hy + up * s2, tz = p.z - fwz * d + rz2 * side * s2; if (!h.los || h.los(p.x, hy, p.z, tx, ty, tz)) break; }
      var s3 = Math.max(minB, d) / back;
      want = { x: p.x - fwx * Math.max(minB, d) + rx2 * side * s3, y: hy + up * s3, z: p.z - fwz * Math.max(minB, d) + rz2 * side * s3 };
      at = { x: p.x + fwx * (F.ahead || 3), y: hy - 0.35, z: p.z + fwz * (F.ahead || 3) };
      k = snap ? 1 : 1 - Math.exp(-(F.smooth || 7) * dt);
    }
    if (!cur || snap) { cur = { x: want.x, y: want.y, z: want.z }; look = { x: at.x, y: at.y, z: at.z }; }
    else { cur.x += (want.x - cur.x) * k; cur.y += (want.y - cur.y) * k; cur.z += (want.z - cur.z) * k; look.x += (at.x - look.x) * k; look.y += (at.y - look.y) * k; look.z += (at.z - look.z) * k; }
    snap = false;
    var dx = look.x - cur.x, dy = look.y - cur.y, dz = look.z - cur.z;
    cur.yaw = Math.atan2(-dx, -dz); cur.pitch = Math.atan2(dy, Math.sqrt(dx * dx + dz * dz));
    return cur;
  }
  function aimPoint(p) { // where an eyes view looks: the bot's enemy's chest, while it fights
    var l = bots(); for (var i = 0; i < l.length; i++) { var q = l[i]; if (q.hp > 0 && q.cb && ('p' + q.id) === p.target) return { x: q.x, y: (q.y || 0) + eyeH() - 0.35, z: q.z }; }
    return null;
  }
  function tags() {
    var T = B().tags || {}, box = $('bsTags'), cam = h.camera(); if (!T.on || !cam || typeof THREE === 'undefined') { box.innerHTML = ''; return; }
    var W = window.innerWidth, H = window.innerHeight, v = new THREE.Vector3(), html = '';
    cam.updateMatrixWorld();
    bots().forEach(function (p) {
      if (!(p.hp > 0) || !p.cb || (mode === 'eyes' && p.cb.id === targetId)) return;
      var hy = (p.y || 0) + eyeH() + 0.55; v.set(p.x, hy, p.z).project(cam);
      if (v.z > 1 || v.x < -1.1 || v.x > 1.1 || v.y < -1.1 || v.y > 1.1) return;
      if (h.los && !h.los(cam.position.x, cam.position.y, cam.position.z, p.x, hy - 0.4, p.z)) return;
      var s = m && m.players.filter(function (q) { return q.id === p.cb.id; })[0];
      html += '<div style="left:' + ((v.x + 1) / 2 * W).toFixed(0) + 'px;top:' + ((1 - v.y) / 2 * H).toFixed(0) + 'px;color:' + teamCol(s && s.team) + (p.cb.id === targetId ? ';outline:1px solid var(--amber, #f0b030)' : '') + '">' + esc(p.cb.name) + '</div>';
    });
    box.innerHTML = html;
  }

  function onKey(e) {
    if (!on) return;
    keys[e.code] = true;
    if (e.repeat) return;
    var c = e.code, S = B().speeds || [1, 2, 4], i;
    if (c === 'KeyV') setMode(MODES[(MODES.indexOf(mode) + 1) % MODES.length]);
    else if (c === 'BracketLeft') step(-1);
    else if (c === 'BracketRight') step(1);
    else if (c === 'KeyP') { auto = !auto; holdT = 99; renderBar(); }
    else if (c === 'Minus') { i = S.indexOf(spd); spd = S[Math.max(0, i - 1)]; renderBar(); }
    else if (c === 'Equal') { i = S.indexOf(spd); spd = S[Math.min(S.length - 1, i + 1)]; renderBar(); }
    else if (c === 'KeyB') { setBright(!bright); renderBar(); }
    else if (c === 'KeyH') { hideUi = !hideUi; document.body.classList.toggle('bsHide', hideUi); }
    else if (/^Digit[1-9]$/.test(c)) { var q = seats()[+c.slice(5) - 1]; if (q) pick(q.id, true); }
    else return;
    renderList();
  }

  // ---- the game's side ----
  function init(handlers) {
    set = param(); if (!set) return;
    h = handlers; build();
    mode = MODES.indexOf(set.cam) >= 0 ? set.cam : 'follow'; auto = set.auto !== false; spd = +set.speed || 1; bright = !!set.bright;
    var want = set.map || (CONFIG.circle.maps[0] || {}).file;
    if (typeof MapPick !== 'undefined' && MapPick.current() !== want) { MapPick.load(want); return; }
    var C = CONFIG.circle, M = C.modes[set.mode] || C.modes.ffa;
    var start = document.createElement('div'); start.id = 'bsStart';
    start.innerHTML = '<div class="card"><h1>BIGSCREEN</h1><div class="s">' + esc(M.name) + ' on ' + esc((C.maps.filter(function (q) { return q.file === want; })[0] || C.maps[0]).name) + '<br>' +
      M.players + ' bots, ' + esc(String(set.difficulty || C.difficulty).toUpperCase()) + ', first ' + (M.teams ? 'team ' : '') + 'to ' + M.killsToWin + '</div><div class="go">CLICK TO WATCH</div></div>';
    document.body.appendChild(start);
    start.addEventListener('click', function () {
      start.remove();
      try { var st = JSON.parse(sessionStorage.getItem('dto.circle') || 'null') || {}; st.back = launcherUrl(); delete st.open; sessionStorage.setItem('dto.circle', JSON.stringify(st)); } catch (e) {} // the end screen's MAIN MENU: back to the launcher
      h.start({ mode: C.modes[set.mode] ? set.mode : 'ffa', bots: true, difficulty: set.difficulty || C.difficulty, friendlyFire: !!set.friendlyFire, teamMarks: set.teamMarks !== false, cls: C.startClass });
    });
  }
  function begin(match) {
    m = match; on = true; cur = null; look = null; snap = true; lastT = 0; holdT = 0; deadT = 0; feedSeen = m.feed.length;
    var first = seats().filter(function (p) { return p.alive; })[0]; targetId = first ? first.id : null;
    var b = botOf(targetId); if (b) { fly.x = b.x; fly.y = (b.y || 0) + 2.5; fly.z = b.z; fly.yaw = (b.yaw || 0) + Math.PI; fly.pitch = -0.3; }
    document.body.classList.add('bigscreen');
    ['bsList', 'bsBar', 'bsWho', 'bsTags'].forEach(function (id) { show(id, true); });
    setBright(bright);
    var mb = $('circleEndMenu'); if (mb) mb.textContent = 'BACK TO BIGSCREEN';
    var db = $('circleAgain'); if (db) db.textContent = 'WATCH AGAIN';
    renderBar(); renderList();
  }
  function leave() {
    if (hidden && hidden.model) hidden.model.visible = true; hidden = null;
    on = false; m = null; document.body.classList.remove('bigscreen');
    ['bsList', 'bsBar', 'bsWho', 'bsTags'].forEach(function (id) { show(id, false); });
    setBright(false);
  }
  function cam() {
    if (!on) return null;
    var now = performance.now() / 1000, dt = lastT ? Math.min(0.1, now - lastT) : 0; lastT = now;
    var live = !h.playing || h.playing();
    if (live && m && !m.over) { director(dt * spd); }
    camOut = compute(dt);
    var own = mode === 'eyes' ? botOf(targetId) || bodyOf(targetId) : null; // EYES: its own head would fill the view
    if (hidden && hidden !== own) { if (hidden.model) hidden.model.visible = true; hidden = null; }
    if (own && own.model) { own.model.visible = false; hidden = own; }
    listT -= dt; if (listT <= 0) { listT = 0.25; renderList(); }
    tagT -= dt; if (tagT <= 0) { tagT = (B().tags || {}).every || 0.1; tags(); }
    return camOut;
  }
  function anchor() {
    if (!on) return null;
    if (mode !== 'free') { var p = botOf(targetId) || bodyOf(targetId); if (p) return { x: p.x, z: p.z, y: p.y || 0, yaw: cur ? cur.yaw : (p.yaw || 0) + Math.PI }; }
    var c = cur || fly; return { x: c.x, z: c.z, y: null, yaw: c.yaw || 0 };
  }
  function speed() { return on ? spd : 1; }

  return { init: init, begin: begin, leave: leave, cam: cam, anchor: anchor, speed: speed, active: function () { return on; }, match: function () { return m; } }; // match: for checks in the console
})();
