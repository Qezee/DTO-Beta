// A new save's onboarding through the Prologue quest (2026-11-27, Laurent, R1812 to R1815). Rules: rules/onboarding.js; numbers and
// words: CONFIG.hub.onboarding; the quest: CONFIG.hub.quests.list 'prologue'. What this file draws:
//   #obBox   the small box on the right: "Find the Old Man", then each next Prologue goal (on the ship, in the menu, in the raid)
//   #obDim   the forced steps: the screen dimmed round one lit control, the only one that works (Enter, Space or pad A press it;
//            every other key is swallowed): the Old Man's QUESTS tab, ACCEPT on the Prologue, the RAID tab, START RAID on The RIG;
//            after the extract (handIn): the TRADERS tab, his QUESTS tab, COMPLETE on the Prologue
//   #obTip   the battery tip the first time a flashlight is worn during the Prologue, outside a raid (one button: CONTINUE)
//   #obReload the reload reminder, once, in the Prologue's raid when the player is fully in (2026-11-28, Laurent; O.reloadTip)
// It ticks the Prologue's 'equip' goal (the loadout check) itself; 'stash' (Hub, the STASH tab) and 'raid' (game.js startRun) are
// ticked by their callers through Onboarding.step. game.js calls Onboarding.init({ loadout, where }); hub.js asks forced() / want().
// Debug: DTO.prologue (game.js), ?prologue=1 in the address (a save with no Prologue state starts it from "Find the Old Man").
var Onboarding = (function () {
  var O = null, h = null, box = null, dim = null, ring = null, panes = [], tip = null, target = null, area = null, blockAll = false, noTargetT = 0;
  var lastLogic = 0, lastStage = '', reloadEl = null, reloadReadyT = 0, reloadHideT = 0;
  function cfg() { return (O = O || (CONFIG.hub && CONFIG.hub.onboarding) || null); }
  function defs() { return (CONFIG.hub.quests && CONFIG.hub.quests.list) || []; }
  function keyOf() { return typeof HubRules !== 'undefined' ? HubRules.keyOf : function () { return ''; }; }
  function save() { return typeof Save !== 'undefined' && Save.live && Save.live() ? Save.current() : null; }
  function stage() { var s = save(); return s && cfg() && typeof OnboardRules !== 'undefined' ? OnboardRules.stage(O, s, defs(), keyOf()) : 'off'; } // no rules loaded: no onboarding, the HUB still opens
  function forced() { var st = stage(); return st === 'find' || st === 'questsTab' || st === 'accept'; }
  // hub.js: is the trader screen to be held on this step? ('questsTab': STOCK showing, 'accept': the Prologue picked on QUESTS)
  function want(st) { return stage() === st; }
  function questId() { return cfg() ? O.quest : 'prologue'; }

  function el(id, cls, parent) { var e = document.createElement('div'); e.id = id || ''; if (cls) e.className = cls; (parent || document.body).appendChild(e); return e; }
  function build() {
    if (box) return;
    box = el('obBox'); box.innerHTML = '<small></small><span></span>';
    dim = el('obDim'); for (var i = 0; i < 4; i++) panes.push(el('', 'obPane', dim));
    ring = el('', 'obRing', dim);
    dim.addEventListener('mousedown', swallow, true); dim.addEventListener('click', swallow, true); dim.addEventListener('contextmenu', swallow, true);
    tip = el('obTip'); tip.innerHTML = '<div class="box2 obTipBox"><div class="obTipText"></div><button class="big lit" id="obTipBtn"></button></div>';
    tip.querySelector('#obTipBtn').onclick = closeTip;
    reloadEl = el('obReload');
  }
  // ---- the reload reminder (2026-11-28, Laurent): once, in the raid the Prologue sends you on, when you are fully in ----
  function reloadText() { var T = O.reloadTip || {}, k = typeof Keybinds !== 'undefined' && Keybinds.name ? Keybinds.name('reload') : 'R'; return String(T.text || 'TODO_RELOAD_TIP').replace('{key}', k); }
  function reloadTick(now, st, w, loading) {
    var T = O.reloadTip, s = save();
    if (reloadHideT && now > reloadHideT) { reloadHideT = 0; reloadEl.classList.remove('on'); }
    if (reloadHideT && w !== 'raid') { reloadHideT = 0; reloadEl.classList.remove('on'); } // paused, died, extracted: gone
    if (!T || !s || !s.onboard || s.onboard.reloadTip || st !== 'extract') { reloadReadyT = 0; return; }
    var inNow = w === 'raid' && !loading && !!document.pointerLockElement; // fully in: playing, no loading screen, the mouse taken
    if (!inNow) { reloadReadyT = 0; return; }
    if (!reloadReadyT) { reloadReadyT = now; return; }
    if (now - reloadReadyT < (T.delay || 0) * 1000) return;
    s.onboard.reloadTip = true; Save.write(); reloadReadyT = 0;
    reloadEl.textContent = reloadText().toUpperCase(); reloadEl.classList.add('on');
    reloadHideT = now + (T.secs || 6) * 1000;
  }
  function swallow(e) { e.preventDefault(); e.stopPropagation(); }

  // ---- the battery tip ----
  function tipUp() { return !!(tip && tip.classList.contains('on')); }
  function openTip() {
    var T = O.lightTip || {};
    tip.querySelector('.obTipText').textContent = T.text || 'TODO_TIP';
    tip.querySelector('#obTipBtn').textContent = String(T.button || 'CONTINUE').toUpperCase();
    tip.classList.add('on');
    if (document.pointerLockElement) document.exitPointerLock();
    if (window.Sfx && Sfx.menuClick) Sfx.menuClick();
  }
  function closeTip() {
    var s = save(); if (s && s.onboard) { s.onboard.lightTip = true; Save.write(); }
    tip.classList.remove('on');
    if (window.Sfx && Sfx.menuClick) Sfx.menuClick();
    if (h && h.closedTip) h.closedTip();
  }

  // ---- what the lit rectangle sits on ----
  function visible(e) { if (!e || !e.isConnected) return null; var r = e.getBoundingClientRect(); return r.width > 2 && r.height > 2 && r.right > 0 && r.left < innerWidth ? e : null; }
  function first(sel) { var l = document.querySelectorAll(sel); for (var i = 0; i < l.length; i++) if (visible(l[i])) return l[i]; return null; }
  // A top tab: the STASH tab's own bar (#hubStashBar, drawn over #hub) when it is up, else the menu's row
  function tabBtn(id) { var b = document.getElementById('hubStashBar'); return (b && !b.classList.contains('hidden') && first('#hubStashBar .tbRail button[data-tab="' + id + '"]')) || first('#hub .tbRail button[data-tab="' + id + '"]'); }
  function hubOpen() { return typeof Hub !== 'undefined' && Hub.shown && Hub.shown(); }
  function popUp() { return !!(document.getElementById('questPop') || document.getElementById('tradePop') || document.getElementById('invSplitAsk')); }
  function dossierUp() { return typeof Dossier !== 'undefined' && Dossier.shown(); }
  // 2026-11-27 (the new QUESTS layout): ACCEPT and COMPLETE light the whole quest description with the button, so its words can be
  // read and scrolled and its item grids right-clicked (Dossier); the ring stays on the button. Returns the button.
  function withDetails(b) { var d = first('#hub .tqDet'); if (d) area = [d, b]; return b; }
  // The control to light for this stage, or null (blockAll: dim the whole screen while it gets there, e.g. the map flying in)
  function pick(st) {
    blockAll = false; area = null;
    if (!hubOpen() || popUp() || tipUp()) return null;
    // 2026-11-27: an item's Dossier opened from the quest's item grids: only its panel is lit (its X, or Esc, closes it), then the step goes on
    if (dossierUp() && ['questsTab', 'accept', 'handIn', 'raid'].indexOf(st) >= 0) { var de = document.getElementById('dossier'); if (de && visible(de)) area = [de]; else blockAll = true; return null; }
    var hi = Hub.obInfo ? Hub.obInfo() : {};
    if (st === 'questsTab' || st === 'accept') {
      if (hi.tab !== 'traders' || hi.who !== 'oldMan') { Hub.obGo('traders', 'oldMan'); blockAll = true; return null; }
      if (st === 'questsTab') return first('#hub button[data-left="quests"]');
      var b = first('#hub #tqBtn[data-qdo="accept"]');
      if (!b || hi.quest !== questId()) { Hub.obGo('traders', 'oldMan'); blockAll = true; return null; } // held on the Prologue (hub.js traders)
      return withDetails(b);
    }
    if (st === 'handIn') { // 2026-11-27 (Laurent): the Prologue handed in at the Old Man: TRADERS, his QUESTS tab, COMPLETE
      if (hi.tab !== 'traders') return tabBtn('traders');
      if (hi.who !== 'oldMan') { Hub.obGo('traders', 'oldMan'); blockAll = true; return null; }
      if (hi.left !== 'quests') return first('#hub button[data-left="quests"]');
      var c = first('#hub #tqBtn[data-qdo="complete"]');
      if (!c || hi.quest !== questId()) { Hub.obGo('traders', 'oldMan'); blockAll = true; return null; } // picked by hub.js traders
      return withDetails(c);
    }
    if (st === 'raid') {
      if (hi.tab !== 'raid') return tabBtn('raid');
      if (typeof SpaceMap === 'undefined') return null;
      var sm = SpaceMap.state(), pl = typeof SpaceMapRules !== 'undefined' ? SpaceMapRules.byFile(CONFIG.hub.spaceMap, O.raidMap) : null;
      blockAll = true;
      if (!pl) return null;
      if (sm.mode === 'in' && sm.place !== pl.id) { SpaceMap.zoomOut(); return null; }
      if (sm.mode === 'map') { SpaceMap.zoomIn(pl.id); return null; }
      if (sm.mode === 'in' && sm.ready) { blockAll = false; return first('.smStart'); } // ready: flown in and the station risen
      return null;
    }
    return null;
  }
  function place(t) {
    var P = cfg().pad || 6, W = innerWidth, H = innerHeight;
    if (!t && !area) { panes[0].style.cssText = 'left:0;top:0;width:' + W + 'px;height:' + H + 'px'; for (var i = 1; i < 4; i++) panes[i].style.cssText = 'display:none'; ring.style.display = 'none'; return; }
    // the hole: the lit area (the elements in `area`, joined) or the control alone; the ring: round the control (none for an area alone)
    var hole = null; (area || [t]).forEach(function (e) { var q = e.getBoundingClientRect(); hole = hole ? { left: Math.min(hole.left, q.left), top: Math.min(hole.top, q.top), right: Math.max(hole.right, q.right), bottom: Math.max(hole.bottom, q.bottom) } : { left: q.left, top: q.top, right: q.right, bottom: q.bottom }; });
    var x0 = Math.max(0, hole.left - P), y0 = Math.max(0, hole.top - P), x1 = Math.min(W, hole.right + P), y1 = Math.min(H, hole.bottom + P);
    panes[0].style.cssText = 'left:0;top:0;width:' + W + 'px;height:' + y0 + 'px';
    panes[1].style.cssText = 'left:0;top:' + y1 + 'px;width:' + W + 'px;height:' + (H - y1) + 'px';
    panes[2].style.cssText = 'left:0;top:' + y0 + 'px;width:' + x0 + 'px;height:' + (y1 - y0) + 'px';
    panes[3].style.cssText = 'left:' + x1 + 'px;top:' + y0 + 'px;width:' + (W - x1) + 'px;height:' + (y1 - y0) + 'px';
    if (!t) { ring.style.display = 'none'; return; }
    var r = t.getBoundingClientRect(), rx0 = Math.max(0, r.left - P), ry0 = Math.max(0, r.top - P);
    ring.style.cssText = 'left:' + rx0 + 'px;top:' + ry0 + 'px;width:' + (Math.min(W, r.right + P) - rx0) + 'px;height:' + (Math.min(H, r.bottom + P) - ry0) + 'px';
  }
  function blocking() { return tipUp() || !!(dim && dim.classList.contains('on')); }
  function press() {
    if (tipUp()) { closeTip(); return; }
    if (target && target.isConnected) { if (window.Sfx && Sfx.menuClick && target.dataset && target.dataset.tab) Sfx.menuClick(); target.click(); }
  }

  // ---- every frame: the box, the overlay; every 0.15 s: the stage, the equip goal, the tip ----
  function where() { return h && h.where ? h.where() : ''; } // game.js: 'walk', 'hub', 'raid', or '' (main menu, a death or extract screen, paused)
  function logic(now) {
    var s = save(); if (!s || !cfg() || !O.on) return 'off';
    var st = OnboardRules.stage(O, s, defs(), keyOf()), w = where();
    if (st === 'find' && hubOpen()) { var hi = Hub.obInfo ? Hub.obInfo() : {}; if (hi.tab === 'traders' && hi.who === 'oldMan') { OnboardRules.advance(s, 'find', 'questsTab'); Save.write(); st = 'questsTab'; } }
    if (st === 'questsTab' && hubOpen()) { var h2 = Hub.obInfo ? Hub.obInfo() : {}; if (h2.tab === 'traders' && h2.who === 'oldMan' && h2.left === 'quests') { OnboardRules.advance(s, 'questsTab', 'accept'); Save.write(); st = 'accept'; } }
    var q = (s.quests || {})[O.quest], lo = (st === 'equip' || st === 'stash' || (q && q.state === 'active')) && h && h.loadout && (w === 'walk' || w === 'hub') ? h.loadout() : null;
    var isLight = function (id) { return typeof AttachRules !== 'undefined' && AttachRules.isLight(CONFIG.attachments, id); };
    if (lo && q && q.state === 'active' && !s.onboard.lightTip && !tipUp() && OnboardRules.lightWorn(lo, isLight)) openTip();
    if (st === 'equip' && lo && OnboardRules.equipOk(O.equip, lo, isLight)) { step('equip'); st = OnboardRules.stage(O, s, defs(), keyOf()); }
    return st;
  }
  function frame() {
    requestAnimationFrame(frame);
    if (!cfg() || !box) return;
    var now = performance.now();
    if (now - lastLogic > 150) { lastLogic = now; try { lastStage = logic(now); } catch (e) { lastStage = 'off'; if (window.console) console.error(e); } }
    var st = lastStage, w = where(), loading = (typeof Loading !== 'undefined' && Loading.shown()) || (typeof Intro !== 'undefined' && Intro.on());
    // the overlay
    // 2026-11-28: off or loading clears the last lit area too (pick sets it); the COMPLETE area kept the dim up after the hand-in
    if (st === 'off' || loading) { blockAll = false; area = null; }
    target = st !== 'off' && !loading ? pick(st) : null;
    if (blockAll && !target) noTargetT = noTargetT || now; else noTargetT = 0;
    if (noTargetT && now - noTargetT > 5000) blockAll = false; // never lock the player out if the control never shows
    var on = !!(target || blockAll || area);
    dim.classList.toggle('on', on);
    if (on) { dim.style.setProperty('--obDim', String(O.dim == null ? 0.72 : O.dim)); place(target); }
    // the box (handIn: "Find the Old Man" on the ship only; shown over the dim too, z above it, so a lit control comes with its goal)
    var s = save(), txt = '', head = '';
    if (s && st !== 'off' && !(st === 'handIn' && w !== 'walk') && !tipUp() && !loading && w) { txt = OnboardRules.boxText(O, s, defs(), keyOf()); head = st === 'find' || st === 'handIn' ? '' : ((QuestRules.find(defs(), O.quest) || {}).name || ''); }
    if (txt) { box.querySelector('small').textContent = head ? String(head).toUpperCase() : ''; box.querySelector('span').textContent = String(txt).toUpperCase(); }
    box.classList.toggle('on', !!txt);
    box.classList.toggle('inHub', w === 'hub');
    reloadTick(now, st, w, loading);
  }
  // A Step goal done by the game: ticks it, saves, and plays the quest nod
  function step(id) {
    var s = save(); if (!s) return false;
    var t = QuestRules.step(defs(), s, id, keyOf());
    if (!t.length) return false;
    Save.write();
    if (window.Sfx && Sfx.questNod) Sfx.questNod();
    lastLogic = 0;
    return true;
  }
  // A quest handed in (hub.js questDo): the Prologue ends the onboarding (written with the save right after)
  function finished(id) { var s = save(); if (s && s.onboard && id === questId()) s.onboard.done = true; }

  function keys(e) {
    if (!blocking()) return;
    var k = e.code || e.key;
    e.preventDefault(); e.stopImmediatePropagation();
    if (e.type === 'keydown' && k === 'Escape' && dossierUp()) { Dossier.hide(); return; } // closes the Dossier only, never the menu
    if (e.type === 'keydown' && !e.repeat && (k === 'Enter' || k === 'NumpadEnter' || k === 'Space')) press();
  }
  // Registered when this file loads (before invui.js, hub.js, player.js add theirs), so it is the first to see a key
  window.addEventListener('keydown', keys, true);
  window.addEventListener('keyup', function (e) { if (blocking()) { e.preventDefault(); e.stopImmediatePropagation(); } }, true);

  function init(handlers) {
    h = handlers || {};
    build();
    // ?prologue=1: a save with no Prologue state, or a finished or skipped one, starts it again from the top (tests)
    if (/[?&]prologue=1\b/.test(location.search)) { var s = typeof Save !== 'undefined' && Save.current(); if (s) { s.onboard = { step: 'find' }; if (s.quests) delete s.quests[questId()]; Save.write(); } }
    requestAnimationFrame(frame);
  }
  // The pad (game.js tick): while blocking, A presses the lit control and nothing else gets the pad
  function pad(u) { if (!blocking()) return false; if (u && u.a) press(); return true; }

  return { init: init, stage: stage, forced: forced, want: want, step: step, finished: finished, blocking: blocking, pad: pad, press: press,
    tipUp: tipUp, target: function () { return target; }, quest: questId,
    debug: function () { return { where: where(), stage: lastStage, loadout: h && h.loadout ? h.loadout() : null }; } };
})();
