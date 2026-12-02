// HTML screens, HUD and debug panel.
var UI = (function () {
  function $(id) { return document.getElementById(id); }
  var hpTagKey = '', bars = [], extraBars = [], armourBars = [], stamBars = [], hitT = null, toastT = null, slotKey = '', sliders = [], report = { text: '' };

  function init(h) {
    $('versionText').textContent = CONFIG.build && CONFIG.build.demo ? CONFIG.build.demoVersion : CONFIG.version; // 2026-11-26: the demo's own title line
    if (CONFIG.build && CONFIG.build.demo) [].forEach.call(document.querySelectorAll('.devOnly'), function (r) { r.style.display = 'none'; }); // 2026-11-26: test rows gone in the demo
    if (CONFIG.build && CONFIG.build.demo) document.body.classList.add('demo'); // 2026-11-26 (Laurent, R1574): style.css hides the test run, the map selector, the notes and TEST MAPS
    // Sound pass 3: menu buttons tick on hover and click when pressed (debug panel buttons stay silent)
    [].forEach.call(document.querySelectorAll('.screen button'), function (b) {
      b.addEventListener('mouseenter', function () { Sfx.menuHover(); });
      b.addEventListener('click', function () { Sfx.menuClick(); });
    });
    $('startBtn').onclick = h.start;
    $('resumeBtn').onclick = h.resume;
    $('quitBtn').onclick = h.quit;
    // 2026-11-16 (Laurent): the inventory instructions live in the pause menu
    $('invHowBtn').onclick = function () { howPage(true); };
    $('invHowBack').onclick = function () { howPage(false); };
    $('keysBtn').onclick = function () { keysPage(true); }; // 2026-11-25: KEY BINDINGS
    $('keysBack').onclick = function () { keysPage(false); };
    $('menuBtn').onclick = h.menu;
    $('deadMenuBtn').onclick = h.deadMenu;

    gaugeInit(); // 2026-11-20: the speed gauge
    var hp = $('hp');
    for (var i = 0; i < CONFIG.player.hpBars; i++) {
      var b = document.createElement('div'); b.className = 'bar';
      var e = document.createElement('div'); e.className = 'empty'; e.style.height = '0%';
      b.appendChild(e); hp.appendChild(b); bars.push(e);
    }
    // 2026-11-16 (R413): the worn armour's layer, after the health bars in its own colour (CONFIG.armour.hudColour)
    var maxBars = Math.ceil(Math.max.apply(null, Object.keys(CONFIG.armour.stats).map(function (k) { return CONFIG.armour.stats[k].hp; })) / (CONFIG.player.maxHp / CONFIG.player.hpBars)); // 2026-11-16: stats in HP
    for (var a = 0; a < maxBars; a++) {
      var ab = document.createElement('div'); ab.className = 'bar armour hidden'; ab.style.background = CONFIG.armour.hudColour;
      var ae = document.createElement('div'); ae.className = 'empty'; ab.appendChild(ae); hp.appendChild(ab); armourBars.push(ab);
    }
    // Bars above max (Epic meds): shown after the 10, in blue
    for (var k = 0; k < 4; k++) {
      var xb = document.createElement('div'); xb.className = 'bar extra hidden';
      var xe = document.createElement('div'); xe.className = 'empty'; xb.appendChild(xe); hp.appendChild(xb); extraBars.push(xb);
    }
    // Stamina: 10 segments like the health bars, partial ones drain from the right
    var stam = $('stam');
    for (var si = 0; si < CONFIG.player.hpBars; si++) {
      var sb = document.createElement('div'); sb.className = 'seg';
      var sf = document.createElement('div'); sf.className = 'fill'; sb.appendChild(sf); stam.appendChild(sb); stamBars.push(sf);
    }

    // Debug sliders
    function slider(id, obj, key, fmt) {
      var el = $(id), val = $(id + 'Val');
      el.value = obj[key];
      var show = function () { val.textContent = fmt(obj[key]); };
      el.oninput = function () { obj[key] = parseFloat(el.value); show(); };
      show();
      sliders.push(function () { el.value = obj[key]; show(); });
    }
    slider('dbgOpen', CONFIG.doors, 'openTime', function (v) { return v.toFixed(1) + ' s'; });
    $('dbgAutoOn').checked = CONFIG.doors.autoClose;
    $('dbgAutoOn').onchange = function () { CONFIG.doors.autoClose = this.checked; };
    slider('dbgWalk', CONFIG.player, 'walkSpeed', function (v) { return v.toFixed(2) + ' m/s'; });
    slider('dbgCrouch', CONFIG.player, 'crouchSpeed', function (v) { return v.toFixed(1) + ' m/s'; });
    // M5: spawn ramp, hearing and Astropod sliders
    var sec = function (v) { return v.toFixed(0) + ' s'; }, m = function (v) { return v.toFixed(1) + ' m'; };
    slider('dbgFirst', CONFIG.spawn, 'firstAt', sec);
    slider('dbgBase', CONFIG.spawn, 'baseInterval', sec);
    slider('dbgShrink', CONFIG.spawn, 'shrinkPerMinute', function (v) { return Math.round(v * 100) + '%'; });
    slider('dbgMin', CONFIG.spawn, 'minInterval', sec);
    slider('dbgNWalk', CONFIG.noise, 'walk', m);
    slider('dbgNSprint', CONFIG.noise, 'sprint', m);
    slider('dbgNDoor', CONFIG.noise, 'door', m);
    slider('dbgNGun', CONFIG.noise, 'gunshot', m);
    slider('dbgClose', CONFIG.astropods, 'closeHearRange', m);
    slider('dbgClick', CONFIG.astropods, 'clickRange', m);
    slider('dbgChase', CONFIG.astropods, 'chaseSpeed', function (v) { return v.toFixed(2) + ' m/s'; });
    slider('dbgBurrow', CONFIG.astropods, 'burrowAfter', sec);
    slider('dbgBite', CONFIG.astropods, 'contactDamagePerSec', function (v) { return v.toFixed(0) + ' HP/s'; });
    $('dbgCopyTune').onclick = function () {
      Playtest.copy(Playtest.changesText(), function (ok) { toast(ok ? 'TUNING COPIED' : 'COPY FAILED: SEE CONSOLE'); if (!ok) console.log(Playtest.changesText()); });
    };
    $('dbgResetTune').onclick = function () {
      Playtest.changes().forEach(function (c) {
        var parts = c.path.split('.'), o = CONFIG;
        for (var i = 0; i < parts.length - 1; i++) o = o[parts[i]];
        o[parts[parts.length - 1]] = c.from;
      });
      sliders.forEach(function (f) { f(); });
      $('dbgAutoOn').checked = CONFIG.doors.autoClose;
      toast('SLIDERS BACK TO CONFIG.JS');
    };
    // Run report buttons (Extracted and death screens)
    Array.prototype.forEach.call(document.querySelectorAll('.copyReport'), function (b) {
      b.onclick = function () { copyTo(b, report.text); };
    });
    Array.prototype.forEach.call(document.querySelectorAll('.copyLog'), function (b) {
      b.onclick = function () { copyTo(b, Playtest.log().join('\n\n')); };
    });
    $('dbgMute').onchange = function () { Sfx.setMuted(this.checked); };
    $('dbgGod').onchange = function () { h.god(this.checked); };
    $('dbgHit').onchange = function () { h.hitboxes(this.checked); };
    $('dbgSpawn').onclick = function () { h.spawn(); };
    $('dbgSpawnNow').onclick = function () { h.spawnNow(); };
    $('dbgHear').onchange = function () { h.hearing(this.checked); };
    $('dbgLoot').onchange = function () { h.looting(this.checked); };
    $('dbgNoSpawn').onchange = function () { h.noSpawn(this.checked); };
    $('dbgClear').onclick = function () { h.clearPods(); };
    Array.prototype.forEach.call(document.querySelectorAll('[data-pirate]'), function (b) { b.onclick = function () { h.pirate(b.getAttribute('data-pirate')); }; });
    Array.prototype.forEach.call(document.querySelectorAll('[data-blackout]'), function (b) { b.onclick = function () { h.blackout(b.getAttribute('data-blackout')); }; }); // 2026-11-30 Moondocks blackouts
    Array.prototype.forEach.call(document.querySelectorAll('[data-phase]'), function (b) { b.onclick = function () { h.directorPhase(b.getAttribute('data-phase')); }; });
    $('dbgDirLog').onclick = function () { h.directorCopy(); };
    $('dbgPirateClear').onclick = function () { h.clearPirates(); };
    $('dbgCentiSpawn').onclick = function () { h.centipede(); };     // C3 Centipedes
    $('dbgCentiClear').onclick = function () { h.clearCentipedes(); };
    $('dbgCentiSkip').onclick = function () { h.centipedeSkip(); };
    $('dbgCentiLog').onchange = function () { h.centipedeDebug(this.checked); };
    $('dbgLeechSpawn').onclick = function () { h.leech(); };          // Leech L3
    if ($('dbgStalkPack')) { // 2026-11-30 Stalkers
      $('dbgStalkPack').onclick = function () { h.stalkerPack(); }; $('dbgStalkGate').onclick = function () { h.stalkerGate(); };
      $('dbgStalkRage').onclick = function () { h.stalkerEnrage(); }; $('dbgStalkExits').onclick = function () { h.stalkerExits(); };
      $('dbgStalkClear').onclick = function () { h.stalkerClear(); }; $('dbgStalkLog').onchange = function () { h.stalkerDebug(this.checked); };
    }
    if ($('dbgWhipSpawn')) { // 2026-11-27 Whipfins
      $('dbgWhipSpawn').onclick = function () { h.whipfin(); }; $('dbgWhipGrab').onclick = function () { h.whipfinGrab(); };
      $('dbgWhipPeek').onclick = function () { h.whipfinPeek(); }; $('dbgWhipClear').onclick = function () { h.whipfinClear(); };
      $('dbgWhipLog').onchange = function () { h.whipfinDebug(this.checked); };
    }
    $('dbgEggFront').onclick = function () { h.eggFront(); };         // Egg Clusters E3
    $('dbgEggBurst').onclick = function () { h.eggBurst(); };
    $('dbgEggOnYou').onclick = function () { h.eggOnYou(); };
    $('dbgEggClear').onclick = function () { h.clearEggs(); };
    $('dbgEggMarkers').onchange = function () { h.eggMarkers(this.checked); };
    $('dbgSmokeRings').onchange = function () { CONFIG.smoking.field.debugRings = this.checked; }; // 2026-11-20 the smoke field
    $('dbgEggLog').onchange = function () { h.eggDebug(this.checked); };
    $('dbgLeechLeg').onclick = function () { h.leechOnLeg(); };
    $('dbgLeechRoll').onclick = function () { h.leechRoll(); };
    $('dbgLeechClear').onclick = function () { h.clearLeeches(); };
    $('dbgLeechLog').onchange = function () { h.leechDebug(this.checked); };
    if ($('dbgManglerSpawn')) { $('dbgManglerSpawn').onclick = function () { h.mangler(); }; $('dbgManglerDoor').onclick = function () { h.manglersDoor(); }; } // Manglers M3
    if ($('dbgLarvaSpawn')) { $('dbgLarvaSpawn').onclick = function () { h.larvae(); }; $('dbgMaggotSpawn').onclick = function () { h.maggots(); }; $('dbgLarvaClear').onclick = function () { h.clearLarvae(); }; $('dbgLarvaLog').onchange = function () { h.larvaDebug(this.checked); }; } // Larvae V3
    if ($('dbgRoachSpawn')) { $('dbgRoachSpawn').onclick = function () { h.roach(); }; $('dbgRoachClear').onclick = function () { h.clearRoaches(); }; $('dbgRoachLog').onchange = function () { h.roachDebug(this.checked); }; } // Roach R3
    $('dbgMothSwarm').onclick = function () { h.mothSwarm(); };          // Moth M3
    $('dbgMothClear').onclick = function () { h.clearMoths(); };
    $('dbgMothLog').onchange = function () { h.mothDebug(this.checked); };
    if ($('dbgLedges')) $('dbgLedges').onchange = function () { h.climbEdges(this.checked); };   // v1.67 Climbing
    if ($('dbgFallLog')) $('dbgFallLog').onchange = function () { h.fallLog(this.checked); };
    if ($('dbgOtherFloor')) $('dbgOtherFloor').onclick = function () { h.otherFloor(); };          // F2 Floors
    if ($('dbgShaftBottom')) $('dbgShaftBottom').onclick = function () { h.toShaftBottom(); };      // F3 Floors
    if ($('dbgElevOut')) $('dbgElevOut').onclick = function () { h.toElevOut(); };
    if ($('dbgCull')) { // room culling C2 (2026-11-19): off draws everything, to compare (also ?cull=0)
      $('dbgCull').checked = !(window.DTO && DTO.cull && !DTO.cull());
      $('dbgCull').onchange = function () { if (window.DTO && DTO.cull) DTO.cull(this.checked); };
    }
    if ($('dbgFrameTimes')) { // 2026-11-24 performance part 5: the frame-time readout (game.js frameTimes)
      $('dbgFrameTimes').checked = !!(window.DTO && DTO.frameTimes && DTO.frameTimes().on);
      $('dbgFrameTimes').onchange = function () { if (window.DTO && DTO.frameTimes) DTO.frameTimes(this.checked); };
    }
    if ($('dbgDrawStats')) $('dbgDrawStats').onclick = function () { // room culling C0 (2026-11-19)
      var r = window.DTO && DTO.drawStats ? DTO.drawStats({ rays: [40, 25] }) : null, o = $('dbgDrawOut'); if (!r || !o) return;
      var cs = DTO.cullStats ? DTO.cullStats() : null;
      o.textContent = r.total + ' draw calls now' + (cs && cs.on ? ' (room culling on: ' + cs.rooms + ' rooms drawn, ' + cs.margin + ' as margin, ' + cs.hidden + ' things skipped)' : ' (room culling off)') + ', ' + r.best + ' with a perfect room cull. In sight: ' + r.seen.join(', ') + '. ' + Object.keys(r.byKind).map(function (k) { return k + ' ' + r.byKind[k] + (r.cullableByKind[k] ? ' (' + r.cullableByKind[k] + ' hidden)' : ''); }).join(', ') + '; shadow pass ' + r.shadowEtc + '.';
    };                  // F4 Floors
    if ($('dbgElevIn')) $('dbgElevIn').onclick = function () { h.toElevIn(); };
    if ($('dbgElevUnlock')) $('dbgElevUnlock').onclick = function () { h.elevUnlock(); };
    if ($('dbgShaftTop')) $('dbgShaftTop').onclick = function () { h.toShaftTop(); };
    $('dbgPirateShow').onchange = function () { h.pirateDebug(this.checked); };
    $('dbgRefill').onclick = function () { h.refill(); };
    $('dbgKey').onclick = function () { h.giveKey(); };
    if ($('dbgLight')) $('dbgLight').onclick = function () { h.giveLight(); };
    if ($('dbgStorage')) $('dbgStorage').onclick = function () { h.giveStorage(); }; // R403
    $('dbgStashKey').onclick = function () { h.giveStashKey(); };
    $('dbgMaxSpawn').onchange = function () { h.maxSpawn(this.checked); };
    $('dbgStamina').onchange = function () { h.infiniteStamina(this.checked); };
    $('dbgBuffer').checked = !!CONFIG.melee.buffer;
    $('dbgBuffer').onchange = function () { h.meleeBuffer(this.checked); };
    // A BluuPrints map (?map=) has its own rooms: one teleport button per room, airlock and junction
    if (typeof MapLoader !== 'undefined' && MapLoader.loaded() && $('dbgTeleport')) {
      $('dbgTeleport').innerHTML = 'Teleport: ' + LEVEL.spaces.filter(function (s) { return s.kind !== 'corridor' && (!s.group || s.group === s.id); }).map(function (s) {
        var fl = LEVEL.floors && LEVEL.floors.length > 1 ? 'F' + s.floor + ' ' : ''; // F2: which floor, on two-floor maps
        return '<button data-tp="' + s.id + '">' + fl + String(s.label || s.id).replace(/[<>&"]/g, '') + '</button>';
      }).join('');
    }
    Array.prototype.forEach.call(document.querySelectorAll('[data-tp]'), function (b) {
      b.onclick = function () { h.teleport(b.getAttribute('data-tp')); };
    });
    UiLook.init(); // 2026-11-18: the UI look (CRT layer, minimal HUD, pause rows, death pop-ups)
  }

  function howPage(on) { $('pauseMain').classList.toggle('hidden', on); $('invHow').classList.toggle('hidden', !on); $('keysPage').classList.add('hidden'); if (window.Keybinds) Keybinds.leave(); setFocus(null); }
  function keysPage(on) { $('pauseMain').classList.toggle('hidden', on); $('keysPage').classList.toggle('hidden', !on); $('invHow').classList.add('hidden'); if (window.Keybinds) Keybinds.leave(); setFocus(null); }
  function show(screen) {
    ['menu', 'hub', 'pause', 'extracted', 'dead'].forEach(function (s) { $(s).classList.toggle('hidden', s !== screen); });
    var wp = $('walkPrompt'); if (wp && screen) wp.classList.remove('on'); // 2026-11-26 (Laurent): the ship's prompt ("[F] Open door") never over a menu
    howPage(false); // the pause menu always opens on its main page
    setFocus(null);
    $('hud').classList.toggle('hidden', screen === 'menu' || screen === 'hub' || screen === 'extracted' || screen === 'dead');
    UiLook.onShow(screen); // 2026-11-18: pause row highlight, death pop-ups
  }

  function fmtTime(s) {
    var m = Math.floor(s / 60), r = Math.floor(s % 60);
    return (m < 10 ? '0' : '') + m + ':' + (r < 10 ? '0' : '') + r;
  }

  // 2026-11-20 (Laurent): the speed gauge. A faint grey line on the left edge with a short dot per tick (top = full walk,
  // bottom = crouch speed) and a mark on the level you are at; brighter for a moment after a wheel step. CONFIG.ui.speedGauge
  // places it ('middle' or 'bottom'); with the health bar showing, the CSS puts it at the bottom beside the bar.
  var gaugeMark = null, gaugeLevel = -1, gaugeLit = null;
  function gaugeSetPos(pos) {
    var U = CONFIG.ui.speedGauge; if (!U) return;
    U.pos = pos === 'bottom' ? 'bottom' : 'middle';
    var g = $('speedGauge'); if (g) { g.classList.toggle('bot', U.pos === 'bottom'); g.classList.toggle('mid', U.pos !== 'bottom'); }
    if ($('dbgGaugeNow')) $('dbgGaugeNow').textContent = 'now: ' + U.pos;
  }
  function gaugeInit() {
    var g = $('speedGauge'), G = CONFIG.player.speedGauge, U = CONFIG.ui.speedGauge;
    if (!g) return;
    if (!G || !G.on || !U) { g.style.display = 'none'; return; }
    var n = G.ticks, h = (n - 1) * U.gap;
    g.style.height = h + 'px'; g.style.setProperty('--gLeft', U.left + 'px'); g.style.setProperty('--gFade', U.fade + 's');
    var html = '<i class="gLine"></i>';
    for (var t = 0; t < n; t++) html += '<i class="gTick' + ((n - 1 - t) % 5 === 0 ? ' big' : '') + '" style="top:' + (t * U.gap) + 'px"></i>'; // UI revamp U5: every fifth tick from the bottom longer
    html += '<i class="gCap"></i>';
    g.innerHTML = html + '<i class="gMark"></i>';
    gaugeMark = g.querySelector('.gMark');
    gaugeSetPos(U.pos);
    if ($('dbgGaugeMid')) $('dbgGaugeMid').onclick = function () { gaugeSetPos('middle'); };
    if ($('dbgGaugeBot')) $('dbgGaugeBot').onclick = function () { gaugeSetPos('bottom'); };
  }
  function gaugeDraw(st) {
    if (!gaugeMark || typeof st.gait !== 'number') return;
    var G = CONFIG.player.speedGauge, U = CONFIG.ui.speedGauge;
    if (st.gait !== gaugeLevel) { gaugeLevel = st.gait; gaugeMark.style.top = ((G.ticks - st.gait) * U.gap) + 'px'; }
    var lit = st.gaitT < U.show; // R950: shown only after a wheel step, then fades out
    if (lit !== gaugeLit) { gaugeLit = lit; $('speedGauge').classList.toggle('lit', lit); }
  }

  // 2026-11-22 (Laurent): the three hurt edges, coloured from CONFIG.player.hitTint (red hit, orange fire, light blue shock)
  var tintsSet = false;
  function tintHurt() {
    var T = CONFIG.player.hitTint; tintsSet = true;
    [['hurt', T.hit], ['hurtFire', T.fire], ['hurtShock', T.shock]].forEach(function (p) {
      var el = $(p[0]); if (el && p[1]) el.style.background = 'radial-gradient(ellipse at center, rgba(0,0,0,0) ' + Math.round(p[1].inner * 100) + '%, ' + p[1].colour + ' 100%)';
    });
  }
  // 2026-11-28 (Laurent: "Have the quick slots shown on the bottom right of the player's screen with the keys associated to their
  // uses. Make them relatively small"): #quickHud, one small tile per quick slot (CONFIG.ui.quickHud): its key (the binding in use,
  // Keybinds), the item's picture (ItemLook) or its short name, a stack count; the one in your hand is lit, an empty slot is dim.
  var quickKey = null;
  function quickHud(st) {
    var el = $('quickHud'), Q = st.quick, QH = CONFIG.ui.quickHud || {}; if (!el || !Q) return;
    el.classList.toggle('hidden', QH.on === false);
    var keys = Q.map(function (x, i) { var n = typeof Keybinds !== 'undefined' && Keybinds.name ? Keybinds.name('quick' + (i + 1)) : CONFIG.inventory.quick.labels[i]; return n === '?' && st.quickLabels ? st.quickLabels[i] : n; }); // The Circle's slots 5 and 6 have no binding: their labels (R2105)
    var pics = Q.map(function (it) { return it && typeof ItemLook !== 'undefined' ? ItemLook.picture(it, 1, 1) : null; }); // cached by ItemLook; null until its model is drawn
    var k = keys.join() + '|' + st.quickHeld + '|' + Q.map(function (it, i) { return it ? (it.item || it.med || it.kind) + (it.count || '') + (pics[i] ? 'p' : '') : '-'; }).join();
    if (k === quickKey) return; quickKey = k;
    el.innerHTML = Q.map(function (it, i) {
      var pic = pics[i], nm = it ? String(quickItemName(it)) : '';
      return '<div class="qs' + (it ? '' : ' empty') + (it && st.quickHeld === i ? ' on' : '') + '">' +
        (pic ? '<i style="background-image:url(' + pic + ')"></i>' : it ? '<em>' + esc(nm.slice(0, QH.nameLetters || 6).toUpperCase()) + '</em>' : '') +
        (it && it.count > 1 ? '<s>' + it.count + '</s>' : '') + '<b>' + esc(keys[i] || '?') + '</b></div>';
    }).join('');
  }
  function quickItemName(it) { return it.kind === 'med' ? ((CONFIG.meds[it.rarity] || {})[it.med] || {}).name || 'MED' : it.name || it.kind; }
  function esc(t) { return String(t).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function hud(st) {
    gaugeDraw(st);
    quickHud(st);
    if (window.Watch) Watch.draw(st); // 2026-11-18 (R744): the wrist watch's face
    UiLook.seg($('clock'), fmtTime(st.time), 22); UiLook.hud(st); // 2026-11-18 (R724): seven-segment digits
    $('clock').classList.toggle('closing', !!st.airlockSoon); // R395: red for the last minutes before the airlock closes
    $('place').textContent = st.place || '';
    // Health bars (partial bars drain from the top)
    var per = CONFIG.player.maxHp / CONFIG.player.hpBars;
    for (var i = 0; i < bars.length; i++) {
      var fill = Math.max(0, Math.min(1, (st.hp - i * per) / per));
      bars[i].style.height = ((1 - fill) * 100) + '%';
    }
    $('hp').classList.toggle('low', st.hp <= per * 3);
    var ar = st.armour || 0; // R413: the armour layer, partial bars drain from the top like health
    for (var ai = 0; ai < armourBars.length; ai++) {
      var af = Math.max(0, Math.min(1, (ar - ai * per) / per));
      armourBars[ai].classList.toggle('hidden', af <= 0);
      armourBars[ai].firstChild.style.height = ((1 - af) * 100) + '%';
    }
    var ex = st.extra || 0;
    for (var j = 0; j < extraBars.length; j++) {
      var xf = Math.max(0, Math.min(1, (ex - j * per) / per));
      extraBars[j].classList.toggle('hidden', xf <= 0);
      extraBars[j].firstChild.style.height = ((1 - xf) * 100) + '%';
    }
    if (typeof st.stamina === 'number') {
      var sper = st.staminaMax / stamBars.length;
      for (var s2 = 0; s2 < stamBars.length; s2++) stamBars[s2].style.height = Math.max(0, Math.min(1, (st.stamina - s2 * sper) / sper)) * 100 + '%';
      $('stam').classList.toggle('empty', !!st.staminaEmpty);
    }
    var tags = []; // 2026-11-18 (R737): one row each beside the health bar (inventory screen, Full HUD); good = bonus, bad = affliction (none since R738)
    if (st.shield > 0) tags.push(['good', 'NO CONTACT DAMAGE ' + st.shield.toFixed(1) + ' s']);
    if (st.healing) tags.push(['good', 'HEALING']);
    if (st.slowResist > 0) tags.push(['good', 'SLOW RESIST ' + Math.ceil(st.slowResist) + ' s']); // 2026-11-17: the Injector
    if (st.regen) tags.push(['good', 'REGEN']);
    if (st.bleed > 0) tags.push(['bad', CONFIG.bleed.hud.label + ' x' + st.bleed]); // 2026-11-28 Bleeds (R1926)
    if (st.bleedImmune > 0) tags.push(['good', 'NO NEW BLEED ' + Math.ceil(st.bleedImmune) + ' s']); // the Coagulant
    var bm = $('bleedMark'); if (bm) { var bk = st.bleed > 0 ? String(st.bleed) : ''; if (bm.dataset.n !== bk) { bm.dataset.n = bk; bm.classList.toggle('on', !!bk); $('bleedN').textContent = bk; } }
    if (st.staminaBoost > 0) tags.push(['good', 'PER4M ' + Math.floor(st.staminaBoost / 60) + ':' + ('0' + Math.floor(st.staminaBoost % 60)).slice(-2)]); // 2026-11-17: stamina boost left
    var tk = tags.join('|');
    if (tk !== hpTagKey) { hpTagKey = tk; $('hpStatus').innerHTML = tags.map(function (t) { return '<div class="st ' + t[0] + '">' + t[1] + '</div>'; }).join(''); }
    $('useBar').classList.toggle('on', st.use >= 0);
    $('useFill').style.width = Math.max(0, st.use) * 100 + '%';
    // Noise meter (D12): radius of the last sound you made, scaled to a gunshot
    var pct = Math.min(1, st.noise / CONFIG.noise.gunshot) * 100;
    $('noiseFill').style.width = pct + '%';
    $('noiseText').textContent = st.noise > 0.2 ? Math.round(st.noise) + ' m' : 'silent';
    // Weapon: rounds in the magazine / spare rounds
    $('weaponName').textContent = st.weapon;
    UiLook.seg($('ammoMag'), st.melee ? '' : (st.mag < 10 ? '0' : '') + st.mag, 34); // R724: seven-segment
    $('ammoRes').textContent = st.melee ? 'MELEE' : '/ ' + st.reserve + ' ' + (st.unit || '');
    if (st.slots) {
      var key = st.slots.map(function (x) { return x.key + x.family + x.active; }).join();
      if (key !== slotKey) {
        slotKey = key;
        $('slots').innerHTML = st.slots.length < 2 ? '' : st.slots.map(function (x) {
          return '<span class="slot ' + x.family + (x.active ? ' on' : '') + '">' + x.key + '</span>';
        }).join('');
      }
    }
    var ch = st.charge; // Coil charge
    $('chargeBar').classList.toggle('on', ch >= 0);
    $('chargeFill').style.width = Math.max(0, ch) * 100 + '%';
    // Hammer charge gauge next to the crosshair: fills over the charge time, shows the damage multiplier
    var g = st.gauge;
    $('meleeGauge').classList.toggle('on', !!g);
    if (g) {
      $('meleeGaugeFill').style.height = g.frac * 100 + '%';
      $('meleeGauge').classList.toggle('full', g.frac >= 1);
      $('meleeGaugeText').textContent = 'x' + g.mul.toFixed(1);
    }
    $('chargeFill').classList.toggle('full', st.charge >= 1);
    $('ammoBox').classList.toggle('low', !st.melee && st.mag <= Math.floor(st.magSize / 4));
    $('ammoNote').textContent = st.melee ? (st.gauge ? 'CHARGING' : '') : st.reload >= 0 ? 'RELOADING' : st.mag === 0 && st.reserve === 0 ? 'NO AMMO' : st.mag === 0 && reloadNote() ? 'RELOAD [R]' : '';
    $('reloadBar').classList.toggle('on', st.reload >= 0);
    $('reloadFill').style.width = Math.max(0, st.reload) * 100 + '%';
    $('hurt').style.opacity = st.hurt; // 2026-11-22: red hit, orange burn, light blue shock (CONFIG.player.hitTint)
    if (!tintsSet) tintHurt();
    $('hurtFire').style.opacity = st.hurtFire || 0; $('hurtShock').style.opacity = st.hurtShock || 0;
    $('godTag').classList.toggle('hidden', !st.god);
    // Interaction prompt
    var pr = $('prompt');
    if (st.prompt) {
      pr.classList.remove('hidden');
      var pe = $('promptText'); if (pe._t !== st.prompt) { pe._t = st.prompt; var pt = String(st.prompt).replace(/&/g, '&amp;').replace(/</g, '&lt;'); pe.innerHTML = pt.replace(/^\[([^\]]{1,5})\] /, '<span class="pKey">$1</span>'); } // UI revamp U5: the key as a chip (written only when the text changes)
      $('holdBar').classList.toggle('on', st.hold > 0);
      $('holdFill').style.width = (st.hold * 100) + '%';
    } else pr.classList.add('hidden');
  }

  // R999 (Laurent 2026-11-20): the kill count with every type of enemy, one line per type
  var KILL_TYPES = [['astropod', 'Astropod', 'Astropods'], ['mangler', 'Mangler', 'Manglers'], ['pirate', 'Pirate', 'Pirates'], ['boss', 'Boss', 'Bosses'], ['centipede', 'Centipede', 'Centipedes'], ['hatchling', 'Tiny Centipede', 'Tiny Centipedes'],
    ['leech', 'Leech', 'Leeches'], ['roach', 'Roach', 'Roaches'], ['moth', 'Moth', 'Moths'], ['egg', 'Egg Cluster', 'Egg Clusters']];
  function killText(r) {
    var by = r.killsBy || {}, parts = KILL_TYPES.filter(function (k) { return by[k[0]]; }).map(function (k) { return by[k[0]] + ' ' + (by[k[0]] === 1 ? k[1] : k[2]); });
    if (!parts.length) return String(r.kills);
    return r.kills + (r.oneLine ? ' <small class="killTypes">(' + parts.join(', ') + ')</small>' : '<br><small class="killTypes">' + parts.join('<br>') + '</small>');
  }
  function extracted(r) {
    $('exTime').textContent = fmtTime(r.time);
    $('exKills').innerHTML = killText(r);
    var R = r.rarity || {}, parts = CONFIG.loot.rarities.concat(['unique']).filter(function (k) { return R[k]; }).map(function (k) {
      return '<span style="color:' + CONFIG.loot.rarityColour[k] + '">' + R[k] + ' ' + k + '</span>';
    });
    $('exItems').textContent = r.items;
    $('exRarity').innerHTML = parts.length ? parts.join('<br>') : '-';
    $('exCells').textContent = (r.cells || 0) + ' / ' + CONFIG.inventory.cols * CONFIG.inventory.rows;
    $('exMeds').textContent = r.medsUsed || 0;
    $('exDist').textContent = Math.round(r.distance) + ' m';
    $('exHp').textContent = (r.hp / (CONFIG.player.maxHp / CONFIG.player.hpBars)).toFixed(1) + ' / ' + CONFIG.player.hpBars + ' bars';
    $('exShots').textContent = r.shots;
    $('exLost').textContent = r.lost;
    $('exFound').textContent = r.ammoFound + ' (all families)';
  }

  function died(r) {
    $('deadTitle').textContent = r.airlockClosed ? 'AIRLOCK CLOSED' : 'YOU DIED'; // 2026-11-16: the extraction window ran out [placeholder wording]
    var cn = r.cause && ((CONFIG.death && CONFIG.death.causes) || {})[r.cause], ce = $('deadCause'); // 2026-11-26 (Laurent, R1573): what killed you
    if (ce) { ce.textContent = cn ? 'KILLED BY: ' + cn : ''; ce.classList.toggle('hidden', !cn); }
    $('dTime').textContent = fmtTime(r.time); $('dKills').innerHTML = killText({ kills: r.kills, killsBy: r.killsBy, oneLine: true }); // one line: the pop-up sits above the banner
    $('dDamage').textContent = Math.round(r.damageTaken || 0) + ' HP';
    $('dMeds').textContent = r.medsUsed || 0;
    $('dShots').textContent = r.shots || 0;
    $('dLost').textContent = r.lost || 0;
    $('dFound').textContent = (r.ammoFound || 0) + ' (all families)';
  }
  // HUB H3 (2026-11-20): the end of a HUB raid. r = null (a Test run: nothing kept) or { died, mode, xp: ProgressRules.raidXp,
  // levelBefore, level, levelsUp, xpNow, need } on extract, { died, mode, lost, kept, reset } on death. Made here (no index.html change).
  var KILL_NAMES = { astropod: 'Astropods', mangler: 'Manglers', pirate: 'Pirates', boss: 'Bosses', centipede: 'Centipedes', leech: 'Leeches', whipfin: 'Whipfins', roach: 'Roaches', hatchling: 'Tiny Centipedes', moth: 'Moths', egg: 'Egg Clusters' };
  function modeName(m) { var N = CONFIG.hub.modeNames; return String((N && N[m]) || m).toUpperCase(); } // 2026-11-27 (Laurent): Easy, Hard, Lethal
  function hubEnd(r) {
    var ex = $('extracted'), box = $('exHub');
    if (!box) { box = document.createElement('div'); box.id = 'exHub'; var tb = ex.querySelector('table.stats'); tb.parentNode.insertBefore(box, tb); }
    box.classList.toggle('hidden', !r || r.died);
    var btn = r ? 'BACK TO HUB' : 'MAIN MENU';
    if ($('menuBtn')) $('menuBtn').textContent = btn;
    if ($('deadMenuBtn')) $('deadMenuBtn').textContent = btn;
    var inner = document.querySelector('#dead .banner .inner');
    if (inner) {
      if (!r) inner.textContent = 'Everything you carried is lost.';
      else if (r.mode === 'easy') inner.textContent = modeName(r.mode) + ': you keep your weapons, keys, armour and flashlight. ' + r.lost + (r.lost === 1 ? ' item' : ' items') + ' lost.';
      else inner.textContent = modeName(r.mode) + ': everything you carried is lost (' + r.lost + (r.lost === 1 ? ' item' : ' items') + ')' + (r.reset ? ', and your level, XP and stat points.' : '.');
    }
    if (!r || r.died) return;
    var x = r.xp, rows = [];
    function row(a, b, c) { rows.push('<tr><td>' + a + '</td><td>' + b + '</td><td class="xpNum">+' + (Math.round(c * 10) / 10) + '</td></tr>'); }
    row('Raid time', fmtTime(x.minutes * 60) + (x.time ? '' : ' (XP from ' + CONFIG.hub.xp.timeMin + ' min)'), x.time);
    Object.keys(x.killParts).forEach(function (k) { row(KILL_NAMES[k] || k, x.killParts[k].count, x.killParts[k].xp); });
    var R = CONFIG.loot.rarities.concat(['unique', 'quest']);
    R.forEach(function (k) { var p = x.itemParts[k]; if (p) row('<span style="color:' + (CONFIG.loot.rarityColour[k] || '#ccc') + '">Found: ' + k + '</span>', p.count, p.xp); });
    var pct = Math.min(100, 100 * r.xpNow / r.need);
    box.innerHTML = '<div class="exXpHead">XP <b>+' + x.total + '</b>' + (r.levelsUp ? ' <span class="lvUp">LEVEL UP' + (r.levelsUp > 1 ? ' x' + r.levelsUp : '') + '</span>' : '') + '</div>' +
      '<table class="stats xpTable">' + rows.join('') + '</table>' +
      '<div class="xpLine">LEVEL ' + r.level + ' &nbsp;/&nbsp; XP ' + r.xpNow + ' / ' + r.need + (r.levelsUp ? ' &nbsp;/&nbsp; ' + r.levelsUp + (r.levelsUp > 1 ? ' stat points' : ' stat point') + ' to spend' : '') + '</div>' +
      '<div class="xpBar"><div style="width:0%"></div></div>' +
      '<div class="hubNote">Only items you found in this raid give XP. What you carried out stays on you for the next raid.</div>';
    var bar = box.querySelector('.xpBar div');
    setTimeout(function () { bar.style.width = pct.toFixed(1) + '%'; }, 60); // fills up
  }
  // M5: the text report of the run that just ended (playtest.js); the buttons copy it
  function setReport(text) {
    report.text = text;
    Array.prototype.forEach.call(document.querySelectorAll('.copyMsg'), function (m) { m.textContent = ''; });
    console.log(text);
  }
  function copyTo(btn, text) {
    var msg = btn.parentNode.querySelector('.copyMsg');
    Playtest.copy(text, function (ok) { msg.textContent = ok ? 'Copied. Paste it into feedback/round-01.md' : 'Copy failed: the report is in the browser console'; });
  }
  function lastRun(r) {
    $('lastRun').textContent = r && r.died ? (r.airlockClosed ? 'Last run: the airlock closed on you after ' : 'Last run: you died after ') + fmtTime(r.time) + ' with ' + r.kills + (r.kills === 1 ? ' kill.' : ' kills.') : '';
  }
  function hitmarker(h) {
    var el = $('hitmarker');
    el.className = (h.head ? 'head ' : '') + (h.kill ? 'kill' : '');
    el.style.opacity = 1;
    clearTimeout(hitT); hitT = setTimeout(function () { el.style.opacity = 0; }, h.kill ? 260 : 140);
  }
  // 2026-11-18 (R747): the ammo check's word in the corner (magazine and shell guns)
  var wordT = null;
  function ammoWord(text, secs) {
    var el = $('ammoWord'); if (!el) return;
    el.textContent = text; el.classList.toggle('empty', /EMPTY/.test(text)); el.classList.add('on');
    clearTimeout(wordT); wordT = setTimeout(function () { el.classList.remove('on'); }, (secs || 2) * 1000);
  }
  // 2026-11-28 (Laurent): the empty-magazine RELOAD note only on CONFIG.hub.reloadNoteModes (not Hardcore); no save: shown
  function reloadNote() { var M = CONFIG.hub && CONFIG.hub.reloadNoteModes, s = typeof Save !== 'undefined' && Save.live && Save.live() ? Save.current() : null; return !M || !s || M.indexOf(s.mode) >= 0; }
  // free: shown even where the HUD is hidden (the walkable HUB), on its own element outside #hud (2026-12-01, Laurent: the HUB's
  // face-covered refusal was never seen)
  function toast(text, secs, free) { // secs: how long it stays (default 1.4 s)
    var el = $('toast');
    if (free && $('hud').classList.contains('hidden')) {
      el = $('freeToast');
      if (!el) { el = document.createElement('div'); el.id = 'freeToast'; document.body.appendChild(el); }
    }
    el.textContent = text; el.classList.add('on');
    clearTimeout(el._t); el._t = setTimeout(function () { el.classList.remove('on'); }, (secs || 1.4) * 1000); // one timer per element
  }

  // 2026-11-26 (Laurent): the quest nod, a small tick and the quest's name near the top right (CONFIG.hub.quests.nod).
  // kind 'step' (an outlined tick), 'goal' or 'quest' (a filled one); stays CONFIG.hub.quests.nod.show[kind] s, then fades
  var nodT = null;
  function questNod(kind, name) {
    var el = $('questNod'); if (!el) return;
    var N = CONFIG.hub.quests.nod || {}, secs = (N.show && N.show[kind]) || 2;
    el.querySelector('span').textContent = name || '';
    el.className = kind; void el.offsetWidth; el.classList.add('on'); // restarts the fade-in when one nod follows another
    clearTimeout(nodT); nodT = setTimeout(function () { el.classList.remove('on'); }, secs * 1000);
  }

  function setMaxSpawn(on) { $('dbgMaxSpawn').checked = on; $('maxSpawnTag').classList.toggle('hidden', !on); }
  function setNoSpawn(on) { $('dbgNoSpawn').checked = on; }

  // Round 24: on menu screens the right stick (or D-pad) moves between buttons and A presses the highlighted one
  var focus = null;
  function setFocus(b) {
    if (focus) focus.classList.remove('padFocus');
    focus = b; if (focus) focus.classList.add('padFocus');
  }
  function screenButtons() {
    var scr = ['menu', 'hub', 'pause', 'extracted', 'dead'].map($).filter(function (e) { return !e.classList.contains('hidden'); })[0];
    return scr ? Array.prototype.slice.call(scr.querySelectorAll('button')).filter(function (b) {
      if (b.offsetParent === null) return false;
      var cs = getComputedStyle(b); return cs.pointerEvents !== 'none' && cs.visibility !== 'hidden'; // 2026-11-22 space map: faded-out dots and a hidden panel are skipped
    }) : [];
  }
  function padNav(u) {
    var list = screenButtons();
    if (!list.length) { setFocus(null); return; }
    if (!focus || list.indexOf(focus) < 0) {
      if (!u.nav && !u.a) return;  // the highlight appears on the first touch of the stick; A alone presses the main button
      setFocus(list.filter(function (b) { return b.classList.contains('big'); })[0] || list[0]);
      if (u.a) focus.click();
      return;
    }
    if (u.nav) {
      var r = focus.getBoundingClientRect(), cx = r.left + r.width / 2, cy = r.top + r.height / 2, best = null, bestS = Infinity;
      var vx = u.nav === 'right' ? 1 : u.nav === 'left' ? -1 : 0, vy = u.nav === 'down' ? 1 : u.nav === 'up' ? -1 : 0;
      list.forEach(function (b) {
        if (b === focus) return;
        var q = b.getBoundingClientRect(), dx = q.left + q.width / 2 - cx, dy = q.top + q.height / 2 - cy;
        var along = dx * vx + dy * vy, side = Math.abs(dx * vy - dy * vx);
        if (along <= 2) return;
        var sc = along + side * 2;
        if (sc < bestS) { bestS = sc; best = b; }
      });
      if (best) setFocus(best);
    }
    if (u.a && focus) focus.click();
  }

  function toggleDebug() { var d = $('debug'); d.classList.toggle('hidden'); return !d.classList.contains('hidden'); }
  function debugInfo(text) { $('dbgInfo').textContent = text; }

  return { gaugePos: gaugeSetPos, setMaxSpawn: setMaxSpawn, setNoSpawn: setNoSpawn, init: init, show: show, hud: hud, extracted: extracted, died: died, hubEnd: hubEnd, lastRun: lastRun, hitmarker: hitmarker, toast: toast, questNod: questNod, ammoWord: ammoWord, report: setReport, padNav: padNav, padFocus: function () { return focus ? focus.id || focus.textContent : null; }, padTo: function (b) { setFocus(b || null); }, padEl: function () { return focus; }, toggleDebug: toggleDebug, debugInfo: debugInfo };
})();
