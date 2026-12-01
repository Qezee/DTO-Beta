// The Circle's screens and HUD (2026-11-30, the-circle-build-plan.md C1, brief v4.83 section 4). The match itself is
// rules/circle.js; game.js runs it (circleCreate, circleDie, circleRespawn...). This file only draws and takes clicks.
//
// Circle.init(h)   h = { start(o), respawn(), menu(), again() }. Adds THE CIRCLE to the title menu and builds the screens.
// Circle.begin(m)  a match started: the HUD on.      Circle.hud(m)  each frame.      Circle.feed(line, m)  a kill feed line.
// Circle.dead(m, line, wait) / deadTick(left)        the death screen and its countdown (R2074).      Circle.alive()  back in.
// Circle.attachFor(clsId)  the attachments you set for a class: { weaponId: attach } (C3, R2071, R2085; its own save key, never the raid save)
// h.cls(id)                 called when you pick another class on the death screen: the next respawn uses it (C3)
// Circle.end(m)    the end table.                    Circle.leave() back to the map and menu you came from.
// C5: the scoreboard while the inventory key (Tab) is held in a match or on the death screen (the inventory is not used in The Circle);
// Circle.boardToggle() for the pad's View button. The kill feed (top right) draws CircleRules.feedLive each frame: weapon, fading lines.
//
// The setup screen needs RIG-Circle loaded: START on another map stores the settings (sessionStorage 'dto.circle'), loads
// the map (a page load, as the map selector does) and opens the setup screen again there, where START begins the match.
var Circle = (function () {
  function $(id) { return document.getElementById(id); }
  var KEY = 'dto.circle', h = null, set = null, hudKey = '', feedKey = '', curM = null, boardOn = false, boardKey = '';
  // C3 (2026-11-30): the attachments you set per class and per weapon, in this browser (localStorage), never the raid save (R2078)
  var AKEY = 'dto.circle.attach', deadM = null, deadCls = null;
  var DIFF = { easy: 'EASY', normal: 'NORMAL', hard: 'HARD' };

  function C() { return CONFIG.circle; }
  function store() { try { return JSON.parse(sessionStorage.getItem(KEY) || 'null') || {}; } catch (e) { return {}; } }
  function save(o) { try { sessionStorage.setItem(KEY, JSON.stringify(o)); } catch (e) {} }
  function esc(t) { return String(t == null ? '' : t).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function fmt(s) { s = Math.max(0, Math.ceil(s)); var m = Math.floor(s / 60), r = s % 60; return (m < 10 ? '0' : '') + m + ':' + (r < 10 ? '0' : '') + r; }
  function mapFile() { return C().maps[0].file; }
  function onMap() { return typeof MapPick !== 'undefined' && MapPick.current() === mapFile(); }
  function nameOf(m, id) { var p = CircleRules.get(m, id); return p ? p.name : '?'; }
  function teamCol(t) { return t && C().teams[t] ? C().teams[t].colour : '#e8e2d0'; }

  // ---- C3: the class inventory (R2071): two weapons with their attachments, the gear and the healing items ----
  function attachAll() { try { return JSON.parse(localStorage.getItem(AKEY) || 'null') || {}; } catch (e) { return {}; } }
  function attachFor(clsId) { return attachAll()[clsId] || {}; }
  function attachSet(clsId, wid, at) {
    var all = attachAll(); all[clsId] = all[clsId] || {};
    if (at && Object.keys(at).length) all[clsId][wid] = at; else delete all[clsId][wid];
    try { localStorage.setItem(AKEY, JSON.stringify(all)); } catch (e) {}
  }
  function clsById(id) { return C().classes.filter(function (k) { return k.id === id; })[0] || null; }
  function classesFor(mode, team) { return C().classes.filter(function (k) { return mode !== 'boarding' || k.side === team; }); } // Boarding Party: your side's five (R2095)
  function views() { return (CONFIG.weaponModels || {}).views; }
  function wName(id) { var d = typeof CombatRules !== 'undefined' ? CombatRules.weaponDef(CONFIG.weapons, id) : CONFIG.weapons[id]; return d && d.name ? d.name : String(id).toUpperCase(); }
  function itemName(key) {
    var q = String(key).split(':'), md = q[0] === 'med' && CONFIG.meds[q[1]] && CONFIG.meds[q[1]][q[2]]; if (md && md.name) return md.name.toUpperCase(); // Combat Kit, Combat Injector, Tourniquet
    var it = null; try { it = LootRules.pickItem(CONFIG.loot, key, null, Math.random, CONFIG.meds, CONFIG.weapons); } catch (e) {}
    return it && it.name ? String(it.name).toUpperCase() : key.split(':').pop();
  }
  function attName(id) {
    var A = CONFIG.attachments, d = A.items[id] || {}, l = ((CONFIG.loot.items || {})[d.cat || 'attachment'] || []).filter(function (e) { return e.id === id; })[0];
    return l && l.name ? String(l.name).toUpperCase() : id;
  }
  // Every attachment that fits a gun in a slot (R2085: any that fit, no limit)
  function fitting(wid, slot) {
    var A = CONFIG.attachments, I = A.items, out = [];
    for (var k in I) if (I[k].slot === slot && AttachRules.fits(A, views(), wid, k)) out.push(k);
    return out.sort(function (a, b) { return attName(a) < attName(b) ? -1 : 1; });
  }
  function weaponBlock(cls, wid, label) {
    var A = CONFIG.attachments, at = attachFor(cls.id)[wid] || {}, rows = '';
    if (AttachRules.hasSlots(A, wid)) A.slots.forEach(function (slot) {
      var ids = fitting(wid, slot); if (!ids.length) return;
      rows += '<label class="circleSlot"><span>' + esc(A.slotNames[slot] || slot) + '</span><select data-cw="' + esc(wid) + '" data-cs="' + slot + '"><option value="">NONE</option>' +
        ids.map(function (k) { return '<option value="' + esc(k) + '"' + (at[slot] === k ? ' selected' : '') + ' title="' + esc(AttachRules.summary(A, k)) + '">' + esc(attName(k)) + '</option>'; }).join('') + '</select></label>';
    });
    return '<div class="circleGun"><div class="circleGunName"><span>' + label + '</span>' + esc(wName(wid)) + '</div>' + (rows ? '<div class="circleSlots">' + rows + '</div>' : '<div class="circleNone">No attachment slots</div>') + '</div>';
  }
  function kitHtml(cls) {
    var gear = [];
    if (cls.armour) gear.push(itemName('armour:' + cls.armour));
    if (cls.helmet) gear.push(itemName('helmet:' + cls.helmet) + (cls.mask ? ' + ' + itemName('helmet:' + cls.mask) : ''));
    else gear.push('NO HELMET');
    if (cls.light) gear.push(itemName('light:' + cls.light));
    var use = (cls.grenades || []).map(function (g) { return (g[1] > 1 ? g[1] + ' x ' : '') + itemName('grenade:' + g[0]); })
      .concat((cls.heals || []).map(function (q) { return (q[1] > 1 ? q[1] + ' x ' : '') + itemName(q[0]); }));
    return weaponBlock(cls, cls.weapon, 'WEAPON') + (cls.sidearm ? weaponBlock(cls, cls.sidearm, 'SIDEARM') : '') +
      '<div class="circleGear"><span>GEAR</span>' + esc(gear.join('  /  ')) + '</div><div class="circleGear"><span>ITEMS</span>' + esc(use.join('  /  ')) + '</div>';
  }
  function onSlot(e) { // an attachment picked or taken off: saved at once for that class and weapon
    var sel = e.target.closest('select[data-cw]'); if (!sel) return;
    var box = sel.closest('[data-cls]'), clsId = box && box.dataset.cls; if (!clsId) return;
    var A = CONFIG.attachments, wid = sel.dataset.cw, slot = sel.dataset.cs, at = attachFor(clsId)[wid] || {}, r;
    if (sel.value) { r = AttachRules.put(A, views(), wid, at, sel.value, 1); if (!r.ok) return; at = r.attach; }
    else at = AttachRules.take(at, slot, A).attach;
    attachSet(clsId, wid, at);
    if (window.Sfx && Sfx.menuClick) Sfx.menuClick();
  }

  function defaults() {
    var c = C();
    return { mode: 'ffa', bots: c.bots, difficulty: c.difficulty, friendlyFire: c.friendlyFire, teamMarks: !!(c.teamMark && c.teamMark.on), team: 'marines', cls: c.startClass };
  }

  function el(tag, attrs, html) { var e = document.createElement(tag); for (var k in attrs || {}) e.setAttribute(k, attrs[k]); if (html != null) e.innerHTML = html; return e; }
  function build() {
    var css = el('style', {}, [
      '#circleHud { position: fixed; top: 10px; left: 50%; transform: translateX(-50%); z-index: 6; font: 600 14px/1.3 inherit; letter-spacing: 0.08em; color: #e8e2d0; background: rgba(8,10,12,0.72); border: 1px solid var(--amber-dim, #6b5a2e); padding: 6px 14px; white-space: nowrap; pointer-events: none; }',
      '#circleHud b { color: var(--amber, #f0b030); font-weight: 700; } #circleHud .sep { opacity: 0.45; margin: 0 8px; }',
      '#circleFeed { position: fixed; top: 52px; right: 14px; z-index: 6; text-align: right; font-size: 13px; letter-spacing: 0.05em; pointer-events: none; }',
      '#circleFeed div { background: rgba(8,10,12,0.72); padding: 3px 10px; margin-bottom: 3px; color: #e8e2d0; } #circleFeed div.me { border-right: 3px solid var(--amber, #f0b030); }',
      '#circleFeed .w { opacity: 0.75; margin: 0 6px; font-size: 12px; letter-spacing: 0.06em; }',
      '#circleBoard { position: fixed; top: 50%; left: 50%; transform: translate(-50%, -50%); z-index: 7; min-width: 460px; max-width: 92vw; padding: 14px 20px; background: rgba(8,10,12,0.88); border: 1px solid var(--amber-dim, #6b5a2e); color: #e8e2d0; pointer-events: none; }',
      '#circleBoard .bh { display: flex; justify-content: space-between; gap: 24px; letter-spacing: 0.1em; font-size: 13px; opacity: 0.85; } #circleBoard .bh b { color: var(--amber, #f0b030); }',
      '.circleGroups { display: flex; gap: 22px; } .circleGroups > div { flex: 1; min-width: 300px; } .circleTeamH { display: flex; justify-content: space-between; margin-top: 12px; letter-spacing: 0.1em; font-weight: 700; }',
      '.circleTable tr.dead td { opacity: 0.5; } .circleTable td.c { font-size: 12px; opacity: 0.7; letter-spacing: 0.05em; }',
      '.circleRow { display: flex; align-items: center; justify-content: space-between; gap: 12px; margin: 8px 0; text-align: left; }',
      '.circleRow > span { letter-spacing: 0.08em; opacity: 0.85; } .circleRow .opts { display: flex; gap: 6px; flex-wrap: wrap; justify-content: flex-end; }',
      '.circleRow button.on { background: var(--amber, #f0b030); color: #111; }',
      '.circleNote { font-size: 12px; opacity: 0.7; margin: 10px 0 0; text-align: left; }',
      '#circleDead .big, #circleEnd .big { display: inline-block; margin: 10px 8px; }',
      '#circleDead { background: rgba(5,7,8,0.55); }',
      '.circleTable { width: 100%; border-collapse: collapse; margin: 14px 0; font-size: 14px; } .circleTable td, .circleTable th { padding: 4px 8px; text-align: left; border-bottom: 1px solid rgba(255,255,255,0.08); }',
      '.circleTable td.n, .circleTable th.n { text-align: right; } .circleTable tr.me td { color: var(--amber, #f0b030); }',
      '#circleBtn { margin-top: 6px; }',
      '#circleSetup .panel, #circleDead .panel { max-width: 820px; max-height: calc(100vh - 24px); overflow-y: auto; }',
      '.circleKit { text-align: left; margin: 6px 0 10px; padding: 8px 10px; border: 1px solid rgba(255,255,255,0.08); background: rgba(0,0,0,0.25); font-size: 13px; }',
      '.circleGun { margin: 4px 0 8px; } .circleGunName { letter-spacing: 0.08em; color: var(--amber, #f0b030); margin-bottom: 4px; } .circleGunName span, .circleGear span { display: inline-block; width: 74px; opacity: 0.6; color: #e8e2d0; }',
      '.circleSlots { display: flex; flex-wrap: wrap; gap: 4px 12px; padding-left: 74px; } .circleSlot { display: flex; gap: 6px; align-items: center; font-size: 12px; } .circleSlot span { opacity: 0.7; width: 62px; }',
      '.circleSlot select { background: #15181a; color: #e8e2d0; border: 1px solid var(--amber-dim, #6b5a2e); font: inherit; font-size: 12px; padding: 2px 4px; max-width: 170px; }',
      '.circleNone { padding-left: 74px; opacity: 0.5; font-size: 12px; } .circleGear { margin: 3px 0; letter-spacing: 0.04em; }',
      '#circleDeadClasses .circleRow { margin: 4px 0; }'
    ].join('\n'));
    document.head.appendChild(css);
    var setup = el('div', { id: 'circleSetup', 'class': 'screen hidden' }, '<div class="panel kBev"><h1>THE CIRCLE</h1><div class="sub">MULTIPLAYER (BOTS FOR NOW)</div><div id="circleRows"></div>' +
      '<button id="circleGo" class="big">START</button><button id="circleBack">BACK</button><p class="circleNote" id="circleNote"></p></div>');
    var dead = el('div', { id: 'circleDead', 'class': 'screen hidden' }, '<div class="panel kBev"><h1 id="circleDeadT">YOU DIED</h1><div class="sub" id="circleDeadBy"></div>' +
      '<div id="circleDeadScore"></div><div id="circleDeadClasses"></div><button id="circleRespawn" class="big">RESPAWN</button><button id="circleDeadMenu" class="big">MAIN MENU</button></div>');
    var end = el('div', { id: 'circleEnd', 'class': 'screen hidden' }, '<div class="panel kBev"><h1 id="circleEndT"></h1><div class="sub" id="circleEndSub"></div><div id="circleEndTable"></div>' +
      '<button id="circleAgain" class="big">PLAY AGAIN</button><button id="circleEndMenu" class="big">MAIN MENU</button></div>');
    var hud = el('div', { id: 'circleHud', 'class': 'hidden' }), feed = el('div', { id: 'circleFeed', 'class': 'hidden' }), board = el('div', { id: 'circleBoard', 'class': 'hidden' });
    [setup, dead, end, hud, feed, board].forEach(function (e) { document.body.appendChild(e); });
    [].forEach.call(document.querySelectorAll('#circleSetup button, #circleDead button, #circleEnd button'), tick);
    $('circleRows').addEventListener('click', onRow);
    $('circleRows').addEventListener('change', onSlot);
    $('circleDeadClasses').addEventListener('click', onDeadCls);
    $('circleDeadClasses').addEventListener('change', onSlot);
    $('circleGo').onclick = go;
    $('circleBack').onclick = function () { hide('circleSetup'); UI.show('menu'); };
    $('circleRespawn').onclick = function () { h.respawn(); };
    $('circleDeadMenu').onclick = function () { h.menu(); };
    $('circleAgain').onclick = function () { hide('circleEnd'); h.again(); };
    $('circleEndMenu').onclick = function () { h.menu(); };
    // C5: the scoreboard while the inventory key is held, in a match or on the death screen; the game never sees the key then
    function boardKeyOf(e) { var codes = typeof Keybinds !== 'undefined' && Keybinds.codes ? Keybinds.codes('inventory') : ['Tab'], c = typeof KeyRules !== 'undefined' && KeyRules.norm ? KeyRules.norm(e.code) : e.code; return codes.indexOf(c) >= 0 || (!codes.length && e.code === 'Tab'); }
    function inMatch() { return !!curM && !curM.over && (!$('circleHud').classList.contains('hidden') || !$('circleDead').classList.contains('hidden')); }
    window.addEventListener('keydown', function (e) { if (!inMatch() || !boardKeyOf(e)) return; e.preventDefault(); e.stopImmediatePropagation(); if (!e.repeat) boardShow(true); }, true);
    window.addEventListener('keyup', function (e) { if (!boardKeyOf(e) || !boardOn) return; e.preventDefault(); e.stopImmediatePropagation(); boardShow(false); }, true);
    window.addEventListener('blur', function () { if (boardOn) boardShow(false); });
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && !$('circleSetup').classList.contains('hidden')) { e.preventDefault(); e.stopImmediatePropagation(); $('circleBack').onclick(); } }, true);
  }
  function tick(b) { b.addEventListener('mouseenter', function () { if (window.Sfx && Sfx.menuHover) Sfx.menuHover(); }); b.addEventListener('click', function () { if (window.Sfx && Sfx.menuClick) Sfx.menuClick(); }); }
  function show(id) { $(id).classList.remove('hidden'); }
  function hide(id) { $(id).classList.add('hidden'); }

  // ---- setup screen ----
  function row(label, key, list) {
    return '<div class="circleRow"><span>' + label + '</span><div class="opts">' + list.map(function (q) {
      return '<button data-ck="' + key + '" data-cv="' + esc(String(q.v)) + '"' + (String(set[key]) === String(q.v) ? ' class="on"' : '') + '>' + esc(q.t) + '</button>';
    }).join('') + '</div></div>';
  }
  function renderSetup() {
    var c = C(), html = '';
    set.map = c.maps[0].file;
    html += row('MODE', 'mode', Object.keys(c.modes).map(function (k) { return { v: k, t: c.modes[k].name }; }));
    html += row('MAP', 'map', c.maps.map(function (mp) { return { v: mp.file, t: mp.name }; }));
    html += row('FILL THE LOBBY WITH BOTS', 'bots', [{ v: true, t: 'ON' }, { v: false, t: 'OFF' }]);
    if (set.bots) html += row('BOT DIFFICULTY', 'difficulty', c.difficulties.map(function (d) { return { v: d, t: DIFF[d] || d.toUpperCase() }; }));
    if (set.mode === 'boarding') {
      html += row('YOUR TEAM', 'team', c.modes.boarding.teams.map(function (t) { return { v: t, t: c.teams[t].short }; }));
      html += row('FRIENDLY FIRE', 'friendlyFire', [{ v: false, t: 'OFF' }, { v: true, t: 'ON' }]);
      html += row('TEAM MARKS', 'teamMarks', [{ v: true, t: 'ON' }, { v: false, t: 'OFF' }]); // R2103: the mark over your teammates' heads
    }
    var cl = classesFor(set.mode, set.team); // Boarding Party: your side's five
    if (!cl.some(function (k) { return k.id === set.cls; })) set.cls = cl[0].id;
    html += row('CLASS', 'cls', cl.map(function (k) { return { v: k.id, t: k.name }; }));
    html += '<div class="circleKit" data-cls="' + esc(set.cls) + '">' + kitHtml(clsById(set.cls)) + '</div>'; // C3: the class inventory, attachments set here
    $('circleRows').innerHTML = html;
    [].forEach.call($('circleRows').querySelectorAll('button'), tick);
    var M = c.modes[set.mode], notes = [M.name + ': first ' + (M.teams ? 'team ' : '') + 'to ' + M.killsToWin + ' kills, ' + (c.timeLimit / 60) + ' min limit, ' + M.players + ' players.'];
    if (!set.bots) notes.push('Bots off: you are alone.'); else notes.push((M.players - 1) + ' bots, each with a random class' + (set.mode === 'boarding' ? ' of its side: ' + (M.players / 2) + ' ' + c.teams.marines.short + ' against ' + (M.players / 2) + ' ' + c.teams.raiders.short + (set.teamMarks === false ? '.' : ', your teammates marked over their heads.') : '.'));
    notes.push('Spawn shield: ' + c.spawn.shield + ' s after each spawn, ended by your first shot or throw.');
    if (onMap()) notes.push((LEVEL.circleSpawns || []).length ? (LEVEL.circleSpawns.length + ' Circle spawns on ' + c.maps[0].name + '.') : 'No Circle spawns placed on ' + c.maps[0].name + ' yet: ' + c.spawn.tempCount + ' temporary ones in the biggest rooms.');
    else notes.push('START loads ' + c.maps[0].name + ' first (a moment), then press START again.');
    notes.push('Attachments are saved per class in this browser; change class on the death screen.');
    $('circleNote').innerHTML = notes.map(esc).join('<br>');
    $('circleGo').textContent = onMap() ? 'START' : 'LOAD ' + c.maps[0].name;
  }
  function onRow(e) {
    var b = e.target.closest('button[data-ck]'); if (!b) return;
    var k = b.dataset.ck, v = b.dataset.cv;
    set[k] = v === 'true' ? true : v === 'false' ? false : v;
    var st = store(); st.set = set; save(st);
    renderSetup();
  }
  function openSetup() {
    set = Object.assign(defaults(), store().set || {});
    UI.show(null); hide('menu'); $('hud').classList.add('hidden');
    renderSetup(); show('circleSetup');
  }
  function go() {
    var st = store(); st.set = set;
    if (!onMap()) { // the map first: a page load; the setup screen opens again there
      st.open = true; if (!st.back) st.back = location.href;
      save(st); MapPick.load(mapFile()); return;
    }
    save(st);
    hide('circleSetup');
    h.start(Object.assign({}, set));
  }

  // ---- in the match ----
  function begin(m) {
    curM = m; hudKey = feedKey = boardKey = ''; boardShow(false);
    hide('circleSetup'); hide('circleDead'); hide('circleEnd');
    show('circleHud'); show('circleFeed'); $('circleFeed').innerHTML = '';
    hud(m);
  }
  function scoreText(m) {
    var c = C(), M = c.modes[m.mode], me = CircleRules.get(m, 'you');
    if (M.teams) return M.teams.map(function (t) { return '<span style="color:' + teamCol(t) + '">' + (me && me.team === t ? '&#9662; ' : '') + esc(c.teams[t].short) + ' ' + CircleRules.teamScore(m, t) + '</span>'; }).join('<span class="sep">|</span>') + '<span class="sep">/</span>' + M.killsToWin; // C4: the mark on your team
    var top = CircleRules.standings(m)[0];
    if (!me) return 'LEAD <b>' + esc(top.name) + ' ' + top.kills + '</b><span class="sep">/</span>' + M.killsToWin; // BigScreen: no you in the match
    return 'YOU <b>' + me.kills + '</b><span class="sep">|</span>' + (top.id === 'you' ? 'LEADING' : 'LEAD ' + esc(top.name) + ' ' + top.kills) + '<span class="sep">/</span>' + M.killsToWin;
  }
  function hud(m) {
    curM = m; renderFeed(m); if (boardOn) renderBoard(m);
    var c = C(), left = c.timeLimit - m.time, me = CircleRules.get(m, 'you'), sh = me && CircleRules.shielded(m, 'you') ? Math.ceil(me.shieldT) : 0;
    var k = Math.ceil(left) + '|' + sh + '|' + m.players.map(function (p) { return p.kills; }).join(',');
    if (k === hudKey) return; hudKey = k;
    $('circleHud').innerHTML = esc(c.modes[m.mode].name) + '<span class="sep">|</span>' + fmt(left) + '<span class="sep">|</span>' + scoreText(m) +
      (sh ? '<span class="sep">|</span><b>SPAWN SHIELD ' + sh + '</b>' : ''); // R2104
  }
  // C5: what killed, by name: a weapon, a grenade, or how (the 'how' keys of pirates.js circleHow and game.js circleDie)
  var HOW = { fire: 'FIRE', bleed: 'BLEEDING', fall: 'FALL', shock: 'SHOCK', drowned: 'DROWNED', thrown: 'THROWN', grenade: 'GRENADE' };
  function howName(how) {
    if (!how) return '';
    if (HOW[how]) return HOW[how];
    if (/^grenade:/.test(how)) return itemName(how);
    return CONFIG.weapons[how] ? wName(how).toUpperCase() : String(how).toUpperCase();
  }
  function feedText(line, m) {
    var by = line.self ? null : CircleRules.get(m, line.killer), v = CircleRules.get(m, line.victim), w = howName(line.weapon);
    function who(p) { return '<span style="color:' + teamCol(p && p.team) + '">' + esc(p ? p.name : '?') + '</span>'; }
    var mid = w ? '<span class="w">[' + esc(w) + ']</span>' : ' &#9656; ';
    if (line.self) return who(v) + (w ? mid : ' ') + (line.victim === 'you' ? 'killed yourself' : 'killed themselves') + ' (' + C().selfKillScore + ')';
    return who(by) + mid + who(v) + (line.team ? ' (teammate, ' + C().teamKillScore + ')' : '');
  }
  function renderFeed(m) {
    var live = CircleRules.feedLive(m, C()), k = live.map(function (l) { return l.t; }).join(',');
    if (k === feedKey) return; feedKey = k;
    $('circleFeed').innerHTML = live.map(function (l) { return '<div' + (l.victim === 'you' || l.killer === 'you' ? ' class="me"' : '') + '>' + feedText(l, m) + '</div>'; }).join('');
  }
  function feed(line, m) { if (line) { curM = m; renderFeed(m); } }

  // C5: the scoreboard (Tab) and the end table: one table in Free-For-All, one per team with its score in Boarding Party
  function tableHtml(m, rows, live) {
    return '<table class="circleTable"><tr><th class="n">#</th><th>PLAYER</th><th>CLASS</th><th class="n">KILLS</th><th class="n">DEATHS</th>' + (live ? '<th></th>' : '') + '</tr>' + rows.map(function (p, i) {
      var cl = clsById(p.cls), st = live ? (p.alive ? '' : 'DEAD') : '';
      return '<tr class="' + (p.id === 'you' ? 'me' : '') + (live && !p.alive ? ' dead' : '') + '"><td class="n">' + (i + 1) + '</td><td><span style="color:' + teamCol(p.team) + '">' + esc(p.name) + '</span></td>' +
        '<td class="c">' + esc(cl ? cl.name : '') + '</td><td class="n">' + p.kills + '</td><td class="n">' + p.deaths + '</td>' + (live ? '<td class="c">' + st + '</td>' : '') + '</tr>';
    }).join('') + '</table>';
  }
  function groupsHtml(m, live) {
    var c = C(), b = CircleRules.board(m, c);
    if (!b.groups[0].team) return tableHtml(m, b.groups[0].rows, live);
    return '<div class="circleGroups">' + b.groups.map(function (g) {
      return '<div><div class="circleTeamH" style="color:' + teamCol(g.team) + '"><span>' + esc(c.teams[g.team].name) + '</span><span>' + g.score + '</span></div>' + tableHtml(m, g.rows, live) + '</div>';
    }).join('') + '</div>';
  }
  function renderBoard(m) {
    var c = C(), M = c.modes[m.mode];
    var k = Math.ceil(c.timeLimit - m.time) + '|' + m.players.map(function (p) { return p.kills + ':' + p.deaths + ':' + (p.alive ? 1 : 0) + ':' + p.cls; }).join(',');
    if (k === boardKey) return; boardKey = k;
    $('circleBoard').innerHTML = '<div class="bh"><span><b>' + esc(M.name) + '</b>  ' + esc(c.maps[0].name) + '</span><span>' + fmt(c.timeLimit - m.time) + '</span><span>FIRST TO ' + M.killsToWin + '</span></div>' + groupsHtml(m, true);
  }
  function boardShow(on) {
    boardOn = !!on && !!curM; boardKey = '';
    if (boardOn) { renderBoard(curM); show('circleBoard'); } else hide('circleBoard');
  }
  function boardToggle() { boardShow(!boardOn); }
  // C3: the class switch on the death screen (R2071: "change class at any time during the death screen"); the next respawn uses it
  function renderDeadCls() {
    var m = deadM, me = CircleRules.get(m, 'you'), team = me && me.team, list = classesFor(m.mode, team), cur = deadCls;
    $('circleDeadClasses').innerHTML = '<div class="circleRow"><span>CLASS</span><div class="opts">' + list.map(function (k) {
      return '<button data-dcls="' + esc(k.id) + '"' + (k.id === cur ? ' class="on"' : '') + '>' + esc(k.name) + '</button>'; }).join('') + '</div></div>' +
      '<div class="circleKit" data-cls="' + esc(cur) + '">' + kitHtml(clsById(cur)) + '</div>';
    [].forEach.call($('circleDeadClasses').querySelectorAll('button'), tick);
  }
  function onDeadCls(e) {
    var b = e.target.closest('button[data-dcls]'); if (!b || !deadM) return;
    deadCls = b.dataset.dcls; renderDeadCls();
    var st = store(); if (st.set) { st.set.cls = deadCls; save(st); } // PLAY AGAIN and the next match start with it too
    if (h.cls) h.cls(deadCls);
  }
  function dead(m, line, wait) {
    var me = CircleRules.get(m, 'you');
    deadM = m; deadCls = me && me.cls || C().startClass; renderDeadCls();
    $('circleDeadBy').innerHTML = line ? (line.self ? 'YOU KILLED YOURSELF: ' + C().selfKillScore + ' KILL' : 'KILLED BY ' + esc(nameOf(m, line.killer))) : '';
    $('circleDeadScore').textContent = 'KILLS ' + me.kills + '   DEATHS ' + me.deaths;
    deadTick(wait);
    show('circleDead'); $('hud').classList.add('hidden');
  }
  function deadTick(left) {
    var b = $('circleRespawn'), ready = left <= 0;
    b.disabled = !ready; b.textContent = ready ? 'RESPAWN' : 'RESPAWN IN ' + Math.ceil(left);
  }
  function alive() { hide('circleDead'); }
  function end(m) {
    var c = C(), M = c.modes[m.mode], w = m.winner;
    hide('circleDead'); hide('circleHud');
    var title = m.draw ? 'DRAW' : M.teams ? c.teams[w].name + ' WIN' : (w === 'you' ? 'YOU WIN' : nameOf(m, w) + ' WINS');
    $('circleEndT').textContent = title;
    $('circleEndSub').textContent = M.name + (m.time >= c.timeLimit ? ': TIME' : ': ' + M.killsToWin + ' KILLS');
    boardShow(false); hide('circleFeed');
    $('circleEndTable').innerHTML = groupsHtml(m, false); // C5: the final table, per team in Boarding Party
    $('hud').classList.add('hidden');
    show('circleEnd');
  }
  function leave() {
    ['circleSetup', 'circleDead', 'circleEnd', 'circleHud', 'circleFeed', 'circleBoard'].forEach(hide); curM = null; boardOn = false;
    var st = store(), back = st.back; delete st.back; delete st.open; save(st);
    if (back && back !== location.href) { location.href = back; return; }
    UI.show('menu');
  }

  function init(handlers) {
    h = handlers;
    build();
    setTimeout(function () { // after the HUB's save slots are put in (Hub.init), so THE CIRCLE sits below them
      var start = $('startBtn'); if (!start) return;
      var b = el('button', { id: 'circleBtn', 'class': 'big devOnly', title: 'The Circle: Free-For-All and Boarding Party with bots (the-circle-build-plan.md)' }, 'THE CIRCLE');
      if (CONFIG.build && CONFIG.build.demo) b.style.display = 'none'; // not in the demo until it is finished [CLAUDE]
      start.parentNode.insertBefore(b, start); tick(b);
      b.onclick = openSetup;
      var st = store();
      if (st.open && onMap()) { delete st.open; save(st); openSetup(); } // came back from loading RIG-Circle
    }, 0);
  }

  return { attachFor: attachFor, init: init, begin: begin, hud: hud, feed: feed, dead: dead, deadTick: deadTick, alive: alive, end: end, leave: leave, open: openSetup, boardToggle: boardToggle, boardOn: function () { return boardOn; } };
})();
